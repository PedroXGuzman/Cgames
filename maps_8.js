// Packet 8 of the map catalog (CONTRACT3_MAPS 12): hive, river_market, game_ladders, library, jelly, seed.
// Each map is plain data plus art(a). Art never collides, and the painter drops any box that would sit in a way.
// hive, game_ladders, library, jelly and seed stand on solid land (terrain.js); river_market stays a treetop.
// Every gate stands in the only way between two parts of its map: no walk, drop, jump, ride or climb goes round it.
// A new way up must start and end on the same side of each gate (zips and slides may only lead back down).
import { surfacesAt } from './layers.js';

const PI = Math.PI, TAU = PI * 2;
const hash = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
const tone = (c, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

/* ================= pieces, and the named ways between them ================= */
// `walks` names every link so it can be walked end to end by a test
function plan() {
  const pieces = [], walks = {};
  const add = p => (pieces.push(p), p);
  const lerp = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  return {
    pieces, walks, add,
    deck: (x, y, z, w, d, o) => add({ k: 'deck', x, y, z, w, d, ...o }),
    disc: (x, y, z, r, o) => add({ k: 'disc', x, y, z, r, ...o }),
    room: (x, y, z, w, d, o) => add({ k: 'room', x, y, z, w, d, ...o }),
    block: (x, y0, z, w, h, d, o) => add({ k: 'block', x, z, y0, y1: y0 + h, w, d, ...o }),
    st(name, pts, w = 3, o) { walks[name] = { kind: 'walk', pts }; return add({ k: 'stairs', pts, w, ...o }); },
    path(name, pts, w = 3, o) { walks[name] = { kind: 'walk', pts }; return add({ k: 'path', pts, w, ...o }); },
    br(name, a, b, w = 3, o = {}) {
      const m = lerp(a, b, .5); m[1] -= o.sag ?? .4;
      walks[name] = { kind: 'walk', pts: [a, m, b] };
      return add({ k: 'bridge', a, b, w, ...o });
    },
    hx(name, x, z, r, w, y0, y1, a0, sweep, o = {}) {
      const flat = o.flat ?? .25, n = Math.ceil(Math.abs(sweep) * r / 1.3), pts = [];
      for (let i = 0; i <= n; i++) {
        const f = sweep * i / n, k = Math.max(0, Math.min(1, (Math.abs(f) - flat) / (Math.abs(sweep) - 2 * flat)));
        pts.push([x + Math.sin(a0 + f) * r, y0 + (y1 - y0) * k, z + Math.cos(a0 + f) * r]);
      }
      walks[name] = { kind: 'walk', pts };
      return add({ k: 'helix', x, z, r, w, y0, y1, a0, sweep, ...o });
    },
    lad(name, x, z, y0, y1, yaw, o) { walks[name] = { kind: 'ladder', x, z, y0, y1, yaw }; return add({ k: 'ladder', x, z, y0, y1, yaw, ...o }); },
    zip(name, a, b, o) { walks[name] = { kind: 'zip', a, b }; return add({ k: 'zip', a, b, speed: 13, ...o }); },
    lift(name, x, y, z, to, o = {}) {
      walks[name] = { kind: o.mode === 'pair' ? 'basket' : 'lift', x, y, z, to, id: o.id, pair: o.pair, mode: o.mode ?? 'rider' };
      return add({ k: 'lift', x, y, z, w: 3, d: 3, to, speed: 5, mode: 'rider', ...o });
    },
    pad(name, at, to, o) { walks[name] = { kind: 'pad', at, to }; return add({ k: 'pad', x: at[0], y: at[1], z: at[2], to, ...o }); },
    // something solid standing on a floor: you bump into it (the art draws it with K.on)
    bump: (x, y, z, w = 1.1, h = 1.3, d = w) => add({ k: 'block', x, z, y0: y, y1: y + h, w, d, hide: true }),
    // a one-way slide: flights with a belt that runs downhill faster than a goblin walks
    slide(name, pts, w = 3, o = {}) {
      walks[name] = { kind: 'slide', pts };
      const speed = o.speed ?? 6.5;
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz);
        const belt = { v: [dx / L * speed, dz / L * speed], ...(o.flip ? { flip: o.flip } : {}) };
        add({ k: 'ramp', a, b, w, belt, skin: o.skin, flatA: i ? 1.6 : 0, flatB: i + 2 < pts.length ? 1.6 : 0, shortcut: o.shortcut });
        if (i) add({ k: 'disc', x: a[0], y: a[1], z: a[2], r: w / 2, belt, skin: o.skin, shortcut: o.shortcut });
      }
    }
  };
}

// solid ground on the 1.5 u grid: flat blocks by their corners, winding trails (named, so a test can walk them), caves
function ground(P, o) {
  const ops = [], rc = (x0, z0, x1, z1) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0] });
  return {
    lv: (x0, z0, x1, z1, y) => ops.push({ op: 'level', shape: rc(x0, z0, x1, z1), y }),
    up: (x0, z0, x1, z1, y) => ops.push({ op: 'raise', shape: rc(x0, z0, x1, z1), y }),
    knob: (x, z, r, y) => ops.push({ op: 'raise', shape: { at: [x, z], r, rough: .5 }, y }),
    trail(name, pts, w = 4.5, q) { ops.push({ op: 'trail', pts, w, ...q }); if (name) P.walks[name] = { kind: 'walk', pts }; },
    cave(name, pts, w = 6, h = 6, q) { ops.push({ op: 'cave', pts, w, h, ...q }); if (name) P.walks[name] = { kind: 'walk', pts }; },
    hole: (x0, z0, x1, z1, y, h) => ops.push({ op: 'cave', shape: rc(x0, z0, x1, z1), y, h }),
    roof: (x0, z0, x1, z1, y, thick = 2, under = 'stalactite') => ops.push({ op: 'roof', shape: rc(x0, z0, x1, z1), y, thick, under }),
    paint: (x0, z0, x1, z1, y, q) => ops.push({ op: 'paint', shape: rc(x0, z0, x1, z1), y, ...q }),
    void: (x0, z0, x1, z1) => ops.push({ op: 'void', shape: rc(x0, z0, x1, z1) }),
    land: { cell: 1.5, box: [-45, -45, 45, 45], seed: 8, ...o, ops }
  };
}
// a wide climbing face on a cliff, and a lift that follows a winding way
function ways(P) {
  P.climb = (name, a, b, y0, y1, yaw, style = 'rock') => { P.walks[name] = { kind: 'climb', a, b, y0, y1, yaw }; return P.add({ k: 'climb', a, b, y0, y1, yaw, style }); };
  P.ride = (name, from, pts, o = {}) => { P.walks[name] = { kind: 'ride', from, to: pts[pts.length - 1] }; return P.add({ k: 'lift', x: from[0], y: from[1], z: from[2], w: 3, d: 3, pts, speed: 6, mode: 'rider', ...o }); };
  return P;
}

const site = (x, y, z, w, d) => ({ x, y, z, w, d });
// marks (story ids), terraces (old campaign steps), the gateways and the empty old hazard, all from the sites
function finish(map, gateIn, gateOut) {
  const S = map.sites, marks = {};
  for (const [k, q] of Object.entries(S)) marks['q_' + k] = [q.x, q.y, q.z];
  marks.gate_in = gateIn.slice(0, 3); marks.gate_out = gateOut.slice(0, 3); marks.centre = marks.q_lm;
  map.marks = marks;
  map.portals = { in: { x: gateIn[0], y: gateIn[1], z: gateIn[2], yaw: gateIn[3] }, out: { x: gateOut[0], y: gateOut[1], z: gateOut[2], yaw: gateOut[3] } };
  map.terraces = ['a', 'b', 'c'].map((k, i) => ({ id: 't' + (i + 1), x: S[k].x, y: S[k].y, z: S[k].z, w: S[k].w, d: S[k].d }));
  map.hazard = null;
  map.arrive = { style: 'walk', name: map.arriveName, prop() {} };
  map.leave = { style: 'walk', name: 'The home gate', hint: map.homeHint, prop() {} };
  delete map.homeHint; delete map.arriveName;
  return map;
}

/* ================================== drawing ================================== */
// A drawing kit that never puts scenery inside the space over a floor, or in a lift, ladder, zip or throw.
function painter(map, a) {
  const memo = new Map();
  const heights = (x, z) => {                       // asked once per square unit
    const i = Math.round(x), j = Math.round(z), k = i * 4096 + j;
    let v = memo.get(k);
    if (!v) memo.set(k, v = Math.abs(i) > 47 || Math.abs(j) > 47 ? [] : surfacesAt(map, i, j).map(s => s.y));
    return v;
  };
  let floorLo = Infinity, floorHi = -Infinity;        // nothing outside this band can be in anyone's way
  for (const p of map.pieces) for (const y of [p.y, p.y0, p.y1, p.a?.[1], p.b?.[1], ...(p.pts?.map(q => q[1]) ?? [])]) if (Number.isFinite(y)) { floorLo = Math.min(floorLo, y - (p.to ? Math.abs(p.to[1]) : 0)); floorHi = Math.max(floorHi, y + (p.to ? Math.abs(p.to[1]) : 0)); }
  if (map.land) { floorLo = map.land.base; floorHi = 36; }
  const keep = [];                                    // [x, y, z] points that must stay free, radius 1.7
  const line = (p, q, lift = 1) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); for (let i = 0; i <= n; i++) keep.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n + lift, p[2] + (q[2] - p[2]) * i / n]); };
  for (const p of map.pieces) {
    if (p.k === 'lift' && p.pts) { let q = [p.x, p.y, p.z]; for (const r of p.pts) { line(q, r); line([q[0], q[1] + 2, q[2]], [r[0], r[1] + 2, r[2]]); q = r; } }
    else if (p.k === 'lift') { line([p.x, p.y, p.z], [p.x + p.to[0], p.y + p.to[1], p.z + p.to[2]]); line([p.x, p.y + 2, p.z], [p.x + p.to[0], p.y + p.to[1] + 2, p.z + p.to[2]]); }
    else if (p.k === 'zip') line(p.a, p.b, -.2);
    else if (p.k === 'climb') { const nx = Math.sin(p.yaw) * .7, nz = Math.cos(p.yaw) * .7; for (let u = 0; u <= 1; u += .25) { const x = p.a[0] + (p.b[0] - p.a[0]) * u + nx, z = p.a[1] + (p.b[1] - p.a[1]) * u + nz; line([x, p.y0, z], [x, p.y1, z]); } }
    else if (p.k === 'ladder') line([p.x + Math.sin(p.yaw) * .5, p.y0, p.z + Math.cos(p.yaw) * .5], [p.x + Math.sin(p.yaw) * .5, p.y1, p.z + Math.cos(p.yaw) * .5]);
    else if (p.k === 'pad') { const top = Math.max(p.y, p.to[1]) + 3, m = [(p.x + p.to[0]) / 2, top, (p.z + p.to[2]) / 2]; line([p.x, p.y, p.z], m); line(m, p.to); }
  }
  const blocked = (x, y, z, w, h, d, ry) => {
    const lo = y - h / 2, hi = y + h / 2, c = Math.cos(ry), s = Math.sin(ry);
    const W = w + .6, D = d + .6, nx = Math.max(1, Math.min(10, Math.ceil(W))), nz = Math.max(1, Math.min(10, Math.ceil(D)));
    if (hi > floorLo && lo < floorHi + 2.9) for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const lx = -W / 2 + W * i / nx, lz = -D / 2 + D * j / nz;
      for (const f of heights(x + lx * c + lz * s, z - lx * s + lz * c)) if (lo < f + 2.9 && hi > f + .08) return true;
    }
    for (const q of keep) {
      if (hi < q[1] - 1.4 || lo > q[1] + 1.2) continue;
      const dx = q[0] - x, dz = q[2] - z;
      if (Math.abs(dx * c - dz * s) < w / 2 + 1.2 && Math.abs(dx * s + dz * c) < d / 2 + 1.2) return true;
    }
    return false;
  };
  const K = {
    R: a.R, rr: a.rr, pick: a.pick, a, free: false,
    // draw things that stand on a floor and have their own collision
    on(f) { K.free = true; f(); K.free = false; },
    box(x, y, z, w, h, d, col, ry = 0, kind = 'plain', rx = 0, rz = 0) {
      const t = rx || rz;
      if (!K.free && blocked(x, y, z, t ? Math.max(w, h, d) : w, t ? Math.max(w, h, d) * .8 : h, t ? Math.max(w, h, d) : d, t ? 0 : ry)) return false;
      a.box(x, y, z, w, h, d, col, kind, rx, ry, rz); return true;
    },
    glow(x, y, z, w, h, d, col, ry = 0, rx = 0, rz = 0) { if (!K.free && blocked(x, y, z, w, h, d, ry)) return false; a.glow(x, y, z, w, h, d, col, rx, ry, rz); return true; },
    // paving and paint: part of the floor it lies on
    decal(x, y, z, w, d, col, ry = 0, up = 0, kind = 'plain') { a.box(x, y + .008 + up, z, w, .012, d, col, kind, 0, ry, 0); },
    lit(x, y, z, w, d, col, ry = 0, up = 0) { a.glow(x, y + .008 + up, z, w, .012, d, col, 0, ry, 0); },
    // a hexagon lying on a floor
    hex(x, y, z, r, col, up = 0, turn = 0) { for (let k = 0; k < 3; k++) K.decal(x, y, z, r * 1.732, r, col, k * PI / 3 + turn, up + k * .0015); },
    ringD(x, y, z, r, col, n = 24, w = .22, up = 0, glow = false) { for (let i = 0; i < n; i++) { const t = i / n * TAU; (glow ? K.lit : K.decal)(x + Math.sin(t) * r, y, z + Math.cos(t) * r, TAU * r / n * .9, w, col, t, up + (i % 2) * .002); } },
    // a twelve-sided drum between two heights
    drum(x, y0, z, y1, r, col, kind = 'stone', turn = 0) {
      const side = 2 * r * Math.tan(PI / 12);
      let ok = false;
      for (let k = 0; k < 6; k++) ok = K.box(x, (y0 + y1) / 2 - k * .004, z, side, y1 - y0, r * 2, col, turn + k * PI / 6, kind) || ok;
      return ok;
    },
    // a lump: two crossed boxes and a cap
    ball(x, y, z, r, col, kind = 'plain', glow = false) {
      const f = glow ? (p, q, s, w, h, d, c, ry) => K.glow(p, q, s, w, h, d, c, ry) : (p, q, s, w, h, d, c, ry) => K.box(p, q, s, w, h, d, c, ry, kind);
      f(x, y, z, r * 1.7, r * 1.35, r * 1.7, col, 0); f(x, y, z, r * 1.7, r * 1.3, r * 1.7, col, PI / 4); f(x, y, z, r * 1.2, r * 1.9, r * 1.2, col, PI / 8);
    },
    // a thick bar from p to q, cut into short lengths
    beam(p, q, t, col, kind = 'bark', step = 2.4, glow = false) {
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
      for (let i = 0; i < n; i++) {
        const u = i / n, v = (i + 1) / n, m = [0, 1, 2].map(k => p[k] + (q[k] - p[k]) * u), e = [0, 1, 2].map(k => p[k] + (q[k] - p[k]) * v);
        const dx = e[0] - m[0], dy = e[1] - m[1], dz = e[2] - m[2], l = Math.hypot(dx, dy, dz), pitch = -Math.asin(dy / l), yaw = Math.atan2(dx, dz);
        const x = (m[0] + e[0]) / 2, y = (m[1] + e[1]) / 2, z = (m[2] + e[2]) / 2;
        // tested as its true slanted slab, not as a cube round it
        if (blocked(x, y, z, t, Math.abs(dy) + t, Math.hypot(dx, dz) + t, yaw)) continue;
        if (glow) a.glow(x, y, z, t, t, l + t * .5, col, pitch, yaw, 0); else a.box(x, y, z, t, t, l + t * .5, col, kind, pitch, yaw, 0);
      }
    },
    // a sagging rope; returns points along it for hanging things from
    cord(p, q, col, sag = 1, t = .08, step = 1.6, kind = 'cloth') {
      const n = Math.max(2, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
      const at = u => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - Math.sin(u * PI) * sag, p[2] + (q[2] - p[2]) * u];
      const pts = [];
      for (let i = 0; i < n; i++) { K.beam(at(i / n), at((i + 1) / n), t, col, kind, step + 1); if (i) pts.push(at(i / n)); }
      return pts;
    },
    // a support running down out of sight, in bands, so nothing floats
    stem(x, z, top, r, tones, bottom = map.floorY - 1, kind = 'stone', taper = .05) {
      let y = top, i = 0;
      while (y > bottom && i < 16) {
        const h = i ? 3.2 + hash(x, z, i) * 1.6 : 1.4, q = Math.max(r * .5, r * (1 - i * taper));
        K.drum(x + (hash(i, x) - .5) * .25, y - h - .03, z + (hash(z, i) - .5) * .25, y, q * (.93 + hash(i, z) * .14), tones[i % tones.length], kind, i * .4);
        y -= h; i++;
      }
    },
    // a little moving thing: its own group, so it can bob or turn
    mover(x, y, z, build, step) {
      const g = a.group(x, y, z, build);
      if (step) a.anim((dt, t) => step(g, t, dt));
      return g;
    }
  };
  return K;
}

/* =====================================================================================================
   8. hive: one great hollow of comb. Honey floor below, wax terraces rising out of it, cell tunnels
   clean through the middle mass, web faces to climb and a fat bee to ride. The queen sits up north.
   ===================================================================================================== */
const hive = (() => {
  const P = ways(plan());
  const wax = { kind: 'sticky', period: 18, on: 8 };                 // wax that softens to honey and sets again
  const bee = (b, l) => {
    b.box(0, -1.5, -.2, 2.4, .5, 2.4, '#4a2a18', 'fur'); for (const e of [-1, 1]) { b.box(e * 2.6, -.5, -.3, 2.6, .1, 1.6, '#e8f6ff'); b.box(e * .55, .0, 1.9, .14, 1, .14, '#3a2008'); } l.box(0, -1.85, -1.6, .3, .3, .5, '#fff2a0');
  };
  const G = ground(P, { base: -8, y: 0, skin: 'floor', rock: 'comb' });
  // the walls of the hollow: ragged comb, low on the south side where the camera looks over it
  G.up(-45, -45, 45, -43.5, 30);
  [[-41, -37, 9, 26], [-28, -43, 9, 34], [-12, -44, 8, 24], [20, -45, 9, 30], [39, -40, 9, 34], [-45, -20, 6, 24], [-45, 36, 7, 10]]
    .forEach(([x, z, r, y]) => G.knob(x, z, r, y));
  // wax terraces: nursery (and its spur to the web), wax works, pollen store and piper shelf
  G.lv(-22.5, 0, -3, 22.5, 4); G.up(-22.5, -18, -7.5, 0, 4);      // (to z -18: no slot to fall into behind it)
  G.lv(9, 9, 28.5, 27, 12);
  G.lv(-42, -15, -22.5, 3, 12); G.up(-45, -28.5, -19.5, -15, 12);
  G.up(-45, -43.5, -24, -28.5, 12);                  // the old comb behind the piper shelf
  // the royal hall, high in the middle, and the two ledges before its two doors
  G.lv(-4.5, -22.5, 16.5, -1.5, 20);
  G.lv(-15, -21, -7.5, -3, 20); G.up(-12, -28.5, -7.5, -21, 20);                    // west ledge: the web door
  G.lv(19.5, -16.5, 30, -4.5, 20);                   // east ledge: the comb door
  G.lv(28.5, -18, 43.5, 4.5, 20);                    // the drone massif
  // THE TWO COMB WALLS: the hall is shut in on both sides, and only the two doors go through
  G.up(-7.5, -28.5, -4.5, 1.5, 30);
  G.up(16.5, -24, 19.5, 1.5, 30);
  // above the hall
  G.lv(-24, -33, -12, -21, 28);                      // the crown vent (top)
  G.lv(21, -39, 31.5, -28.5, 24);                    // the honey balcony (the way home)
  G.lv(-1.5, -42, 7.5, -37.5, 20);                   // the ledge behind the queen
  G.knob(-8, 31.5, 3.6, 5);                          // a heap of old comb on the honey floor: the way bends round it
  // each storey has its own wax, so the eye can tell them apart
  for (const [x0, z0, x1, z1, y, skin] of [[-22.5, 0, -3, 22.5, 4, 'nursery'], [9, 9, 28.5, 27, 12, 'works'], [-4.5, -22.5, 16.5, -1.5, 20, 'royal'], [-42, -15, -22.5, 3, 12, 'pollen'], [-24, -33, -12, -21, 28, 'glass']]) G.paint(x0, z0, x1, z1, y, { skin });
  const ramp = { skin: 'ramp' };
  // broad wax ramps
  G.trail('S-A', [[-28, 0, 27], [-25, 4, 17], [-21, 4, 15]], 4.5, ramp);
  G.trail('S-Q', [[-37, 0, 30], [-40, 6, 17], [-38, 12, 4], [-34, 12, 1]], 4.5, ramp);
  G.trail('Q-F', [[-23, 12, -13], [-19, 16, -20.5], [-16, 16, -20.5], [-10.5, 20, -13.5]], 4.5, ramp);
  G.trail('B-F', [[21.75, 12, 10.5], [21.75, 16, 2], [21.75, 20, -6]], 4.5, ramp);
  G.trail('B-H', [[27, 12, 16], [39, 8, 14], [39, 4, 2]], 4.5, ramp);
  // inside the hall's reach: up to the crown vent, out to the balcony, back behind the queen
  G.trail('C-T', [[-1.5, 20, -21], [-3, 22.5, -28], [-9, 25.5, -30], [-14, 28, -28]], 4.5, ramp);
  G.trail('C-X', [[12, 20, -21], [13, 21, -29], [23, 24, -31]], 4.5, ramp);
  G.trail('X-back', [[22, 24, -37], [13, 20, -41], [6, 20, -40]], 4.5, ramp);
  // the two doors, cut as tunnels through the comb walls
  G.cave('west-door', [[-9, 20, -9], [-3, 20, -9]], 6, 6.5);
  G.cave('east-door', [[15, 20, -10.5], [21, 20, -10.5]], 6, 6.5);
  // the drone loft is a cell cut into the massif, open to the south and west
  G.hole(30, -13.5, 40.5, 0, 4, 6);
  G.cave('H-door', [[39, 4, 0], [37, 4, -5]], 5, 6);
  // the cell tunnels: clean through the comb under the royal hall, dead ends full of old cells
  G.cave('tunnel', [[-10, 0, -6], [2, 0, -12], [12, 0, -8], [20, 0, -15]], 6, 7);
  G.cave('tunnel-n', [[4, 0, -12], [2, 0, -27]], 5, 6);
  // roofs overhead: the royal ceiling, the works' comb canopy, the nursery overhang, two dripping galleries
  G.roof(-4.5, -22.5, 16.5, -4.5, 28, 2.5);
  G.roof(9, 15, 28.5, 27, 19, 2);
  G.roof(-22.5, 4.5, -12, 10.5, 12, 2);
  G.roof(36, 18, 45, 33, 9, 2);
  // honey on the floor glues you
  for (const [x, y, z, w, d] of [[-6, 4, 7, 4, 4], [-18.5, 4, 17.5, 3.4, 3.4], [23.5, 12, 23, 5, 4], [11.5, 12, 14, 3, 5], [-31, 0, 14, 6, 5], [2, 0, 34, 7, 4], [-3, 0, -9, 5, 4]]) P.deck(x, y + .02, z, w, d, { surf: 'sticky', hide: true });
  P.deck(-30, 12, -6.5, 14, 11, { skin: 'pollen', hide: true });
  P.room(-30, 12, -6.5, 14, 11, { h: 5, floor: false, roof: 'flat', skin: 'pollen', doors: [
    { side: 's', at: -3, w: 4 }, { side: 'n', at: -1, w: 4 }, { side: 'e', at: 0, w: 3.6 }, { side: 'w', at: 0, w: 2.6, h: 3, when: { flag: 'wax' } }] });   // Q pollen store
  // the narrow one: a wax plank over the syrup drop
  P.st('A-B', [[-3.2, 4, 13], [9.2, 12, 20]], 3, { skin: 'comb' });
  // ways up that are not ramps: a rope ladder, the great web, the vine up the massif, a spring of pollen and two bees
  P.lad('A-Q', -22.5, 1.5, 4, 12, PI / 2, { style: 'rope' });
  P.climb('A-F', [-13, -3], [-8, -3], 4, 20, 0, 'web');
  P.climb('H-C', [31.5, 4.5], [36, 4.5], 0, 20, 0, 'vine');
  P.pad('floor-B', [14, 0, 33], [14, 12, 24], { kind: 'mushroom' });
  P.ride('B-F2', [13.5, 12, 11], [[18, 24, 9], [26, 25, 0], [26, 20, -8]], { look: 'creature', color: '#ffc61a', draw: bee });
  P.ride('C-T2', [1, 20, -3], [[-2, 32, 0], [-10, 35, -8], [-17, 34, -18], [-19, 28, -25]], { look: 'creature', color: '#ffc61a', draw: bee });
  P.zip('T-S', [-21, 28, -21.8], [-27, 0, 31], { shortcut: true });
  // the drip nook over soft-hard wax stones
  [[-7.6, 4, 21.8], [-3.6, 4, 25], [.2, 4, 28]].forEach(([x, y, z], i) => P.disc(x, y, z, 1.35, { skin: 'soft', open: true, hold: 'none', surf: { ...wax, phase: i * 3 } }));
  P.disc(4.4, 4, 30.5, 2.6, { skin: 'nursery', open: true });

  const drones = [[-16, 4, 1.4, PI / 4], [-4.6, 4, 1.4, -PI / 3], [-12, 4, 21.6, PI]];
  const slabStacks = [[10.4, 12, 11.2, 5, .2], [12.4, 12, 11, 3, -.3], [26, 12, 25, 4, .5], [10.4, 12, 24.6, 3, 1.2], [25.8, 12, 17, 2, .1]];
  const pots = [[-1.7, 20, -20, 1.3], [13.6, 20, -19.6, 1.3], [-1.8, 20, -4.4, 1.3], [13.8, 20, -4.4, 1.3], [-27, 12, -10.6, 1], [-42.4, 12, -8, 1.2]];
  for (const [x, y, z] of drones) P.bump(x, y, z, 1.3);
  for (const [x, y, z] of slabStacks) P.bump(x, y, z, 1.6, 2);
  for (const [x, y, z, k] of pots) P.bump(x, y, z, k * .9, k * 1.3);
  for (const x of [13.5, 20.5]) P.bump(x, 12, 26.3, .8, 6, .7);
  for (const [x, z] of [[-35.6, -2.6], [-24.4, -2.4], [-24.4, -10.6]]) P.bump(x, 12, z, 1.1, 1.3);
  for (const [x, z] of [[36.6, -10.5], [31.6, -3]]) P.bump(x, 4, z, 1.1, 1.3);
  const pillars = [[-19, 36, 5, 1.5], [-14.5, 39, 3, 1.1], [20.5, 34, 6, 1.6], [24, 38, 4, 1.3], [33, 36, 7, 1.7], [-10, 26, 2, 1], [6, -4, 14, 1.5], [-16, 27.5, 8, 1.4]];
  for (const [x, z, h, r] of pillars) P.bump(x, 0, z, r * 1.6, h);
  const sites = {
    a: site(-12, 4, 12, 18, 16), b: site(18, 12, 18, 18, 16), c: site(6, 20, -12, 18, 18), top: site(-18, 28, -26, 8, 8),
    lm: site(5, 20, -19.5, 3, 3), hide: site(34, 4, -6, 8, 8), npc: site(-26, 0, 28, 2, 2), s0: site(-3.2, 4, 13, 1, 1), s1: site(9.2, 12, 20, 1, 1)
  };
  const map = {
    id: 'hive', name: 'The Honey Throne', line: 'The nursery comb is bitten open. Climb through the hive.', cast: 'hive', arriveName: 'The dripping hex frame', homeHint: 'Step through the comb frame',
    theme: { sky: ['#120608', '#4a1c14'], fog: [44, 130], sun: '#ffd488', light: [1, .88, .66], air: ['#ffd23a', '#fff2b0', '#ff9a2a'], abyss: { type: 'dark', colors: ['#120608', '#3a1408', '#ffb83a'] } },
    floorY: -18, feel: 'enclosed', land: G.land,
    palette: { top: '#e8a830', side: '#b8721a', under: '#6a3a10', trim: '#ffe49a', pattern: 'sand' },
    skins: {
      ramp: { top: '#efcf7a', side: '#a86a20', under: '#5a3208', trim: '#fff0b0', pattern: 'sand' },
      floor: { top: '#96500e', side: '#6a3410', under: '#3a1c08', trim: '#ffb830', pattern: 'sand' },
      board: { top: '#c98e56', side: '#8a5a30', under: '#54341c', trim: '#ffe0a0', pattern: 'wood' },
      nursery: { top: '#f6dfa4', side: '#cf9a3a', under: '#86581a', trim: '#fff6d0', pattern: 'sand' },
      works: { top: '#f2b84a', side: '#9a5a14', under: '#5a320c', trim: '#ffe49a', pattern: 'sand' },
      royal: { top: '#8a3a78', side: '#5a2058', under: '#341038', trim: '#ffd23a', pattern: 'cloth' },
      glass: { top: '#ffcf5a', side: '#e89a1a', under: '#a86a08', trim: '#fff8d0', pattern: 'plain' },
      pollen: { top: '#e8c23a', side: '#a8761a', under: '#6a480c', trim: '#fff08a', pattern: 'sand', wall: '#c8902a', roof: '#8a4a18' },
      drone: { top: '#7a5a8a', side: '#c88a2a', under: '#6a4410', trim: '#ffd86a', pattern: 'sand', wall: '#b87a20' },
      comb: { top: '#eab040', side: '#6e3428', under: '#3a1a14', trim: '#ffe070', pattern: 'sand' },
      wax: { top: '#f4e2b4', side: '#c8a060', under: '#8a6a34', trim: '#fff8e0', pattern: 'wood' },
      soft: { top: '#f0b020', side: '#b87808', under: '#7a4c04', trim: '#fff0a0', pattern: 'plain' }
    },
    pieces: P.pieces, walks: P.walks,
    start: [-30, 0, 31], exit: [26, 24, -34],
    checkpoints: [[-30, 0, 31], [-12, 4, 12], [18, 12, 18], [6, 20, -12], [-18, 28, -26], [26, 24, -34], [-30, 12, -6.5], [34, 4, -6], [-10.5, 20, -9], [24, 20, -8], [2, 0, -12]],
    sites, graph: 'b+a > c > top',
    flags: ['wax'],
    switches: [{ flag: 'wax', k: 'plate', at: [-33.5, 12, -9.5], mode: 'hold' }],
    gates: [{ id: 'g1', x: -6, y: 20, z: -9, w: 6, yaw: PI / 2, needs: ['a', 'b'] }, { id: 'g2', x: 18, y: 20, z: -10.5, w: 6, yaw: PI / 2, needs: ['a', 'b'] }],
    zones: [{ x: -10.5, y: 20, z: -9, w: 6, d: 10, h: 6, yaw: -PI / 2, pitch: .42, dist: 7 }, { x: 24, y: 20, z: -10.5, w: 8, d: 10, h: 6, yaw: PI / 2, pitch: .42, dist: 7 }],
    volumes: [{ k: 'dark', x: 0, y: -8, z: 0, w: 90, h: 42, d: 90, ambient: .74 }],
    lights: [{ at: [-28, 4, 29], r: 15 }, { at: [-12, 9, 12], r: 15 }, { at: [18, 17, 19], r: 15 }, { at: [6, 26, -12], r: 17 }, { at: [-6, 24, -9], r: 9 }, { at: [18, 24, -10], r: 9 },
      { at: [-30, 16, -7], r: 11 }, { at: [2, 4, -12], r: 12 }, { at: [34, 8, -7], r: 9 }, { at: [-18, 33, -26], r: 11 }, { at: [26, 29, -34], r: 10 }, { at: [3, 24, -40], r: 9 }],
    secrets: [[1, 20, -40.5], [4.4, 4, 30.5], [-42, 12, -5]],
    chests: [[-1, 20, -39.5], [5.4, 4, 31.4], [-41.5, 12, -8], [32, 4, -8]],
    nooks: [[-1, 20, -39.5], [5.4, 4, 31.4], [-41.5, 12, -8], [32, 4, -8], [2, 0, -26], [19, 0, -14]],
    props: ['sleeping drone guards', 'wax slab stacks', 'royal jelly pots', 'silk ropes', 'pollen puff'],
    mechanic: { id: 'sticky_honey', family: 'sticky' },
    find: { id: 'humming_cell', name: 'The Humming Cell', at: [36, 4, -4], r: 2.2, v: 'HOLD', p: { pads: [{ x: 35.6, y: 4, z: -4 }], latch: true, secs: 4 } }
  };
  finish(map, [-30, 0, 34.2, PI], [26, 24, -37.6, 0]);

  map.art = art => {
    const K = painter(map, art), R = art.R;
    const AMBER = '#d8881a', DEEP = '#7a3a1a', PALE = '#ffe498', HONEY = '#ffb414', DARK = '#3a2008';
    // a hanging column of wax cells under a floor, dripping into the lake
    const comb = (x, z, top, r, bottom = -19) => {
      let y = top, i = 0;
      while (y > bottom && i < 9) {
        const h = i ? 4.6 + hash(x, i) * 2.4 : 1.1, q = Math.max(.9, r * (1 - i * .17));
        for (let k = 0; k < 3; k++) K.box(x, y - h / 2 - k * .006, z, q * 1.732, h - .12, q, i % 2 ? AMBER : DEEP, k * PI / 3 + (i % 2) * .2, 'sand');
        for (let k = 0; k < 3; k++) K.box(x, y - .1 - k * .004, z, q * 1.9, .2, q * 1.1, PALE, k * PI / 3 + (i % 2) * .2);
        if (i % 3 === 1) K.glow(x, y - h * .5, z + q * .9, q * .6, h * .5, .16, HONEY);
        y -= h; i++;
      }
      if (hash(x, z) > .45) art.drip(x, top - 1.4, z + r, ['#ffb414', '#ffd86a']);
    };
    comb(4.4, 30.5, 3.3, 2); for (const [x, z] of [[-7.6, 21.8], [-3.6, 25], [.2, 28]]) comb(x, z, 3.3, 1.2);
    // hexagon paving on the site floors
    const pave = (x0, z0, w, d, y, r, cols) => {
      const dx = r * 1.732 + .12, dz = r * 1.5 + .1;
      for (let j = 0; z0 + j * dz <= z0 + d - r; j++) for (let i = 0; x0 + i * dx <= x0 + w - r; i++) {
        const x = x0 + i * dx + (j % 2) * dx / 2, z = z0 + j * dz;
        if (x > x0 + w - r * .9) continue;
        const h = hash(x, z, y);
        if (h > .46) K.hex(x, y, z, r, cols[h > .86 ? 2 : h > .66 ? 1 : 0], .004);
      }
    };
    pave(-20, 5.5, 16, 14, 4, 1.05, ['#f0cf80', '#e8b850', '#fff0c0']);
    pave(10.5, 11.5, 15, 14, 12, 1.05, ['#e09a30', '#ffd070', '#c87a20']);
    pave(-2, -19.6, 15, 15, 20, 1.15, ['#9a4688', '#7a3068', '#aa5a98']);
    pave(-22, -30, 8, 8, 28, .9, ['#ffdc7a', '#f0b83a', '#fff4c8']);
    // the royal carpet up to the windows
    for (let z = -18.6; z < -4; z += .9) { K.decal(5, 20, z, 3.4, .86, z % 1.8 > .9 ? '#c8283c' : '#b01c34', 0, .02, 'cloth'); for (const e of [-1, 1]) K.decal(5 + e * 1.85, 20, z, .24, .86, '#ffd23a', 0, .022); }
    K.ringD(6, 20, -12, 7.4, '#ffd23a', 40, .18, .03);
    // sun patches, where the wax goes soft
    for (const [x, y, z, r] of [[-16, 4, 7.5, 1.8], [-6.5, 4, 17.8, 1.6], [14, 12, 23, 1.7], [23, 12, 13, 1.5]]) { K.lit(x, y, z, r * 1.6, r * 1.6, '#fff0a0', PI / 4, .012); K.lit(x, y, z, r * 1.2, r * 1.2, '#ffe25a', 0, .016); K.ringD(x, y, z, r, '#ffb02a', 14, .14, .02, true); }
    // the pools shine while they are honey
    for (const [x, y, z, w, d] of [[-6, 4, 7, 4, 4], [-18.5, 4, 17.5, 3.4, 3.4], [23.5, 12, 23, 5, 4], [11.5, 12, 14, 3, 5], [-31, 0, 14, 6, 5], [2, 0, 34, 7, 4], [-12, 0, -24, 5, 4]]) {
      K.decal(x, y, z, w, d, '#d88a08', 0, .03); K.decal(x, y, z, w * .8, d * 1.1, '#e89a10', PI / 9, .034); K.lit(x - w * .15, y, z - d * .18, w * .35, .16, '#fff0a0', .3, .045); K.lit(x + w * .2, y, z + d * .2, .5, .2, '#ffe070', .3, .047);
    }
    [[-7.6, 4, 21.8], [-3.6, 4, 25], [.2, 4, 28]].forEach(([x, y, z], i) => {
      const g = art.group(x, y, z, (b, l) => { for (let k = 0; k < 3; k++) l.box(0, .035 + k * .002, 0, 2.1, .02, 1.2, '#ff8a08', 'plain', 0, k * PI / 3); l.box(-.3, .06, -.3, .5, .02, .18, '#fff2a0'); });
      art.anim((dt, t) => { const q = (((t + i * 3) % 18) + 18) % 18; g.visible = q < 8 || (q > 16.6 && Math.floor(t * 6) % 2 === 0); });
    });

    // THE COMB WALL: hex cells set into the faces of the great wax masses
    const cell = (x, y, z, r, kind, yaw = 0) => {
      const t = .26, ax = Math.cos(yaw), az = -Math.sin(yaw);
      for (let k = 0; k < 6; k++) {
        const an = k * PI / 3, u = Math.sin(an) * r * .866, cy = y + Math.cos(an) * r * .866;
        art.box(x + ax * u, cy, z + az * u, r * 1.06, t, .5, k % 3 ? AMBER : PALE, 'sand', 0, yaw, -an);
      }
      const nx = Math.sin(yaw), nz = Math.cos(yaw);
      if (kind === 1) { art.glow(x + nx * .08, y, z + nz * .08, r * 1.2, r * 1.1, .12, '#e88a08', 0, yaw, 0); art.glow(x + nx * .16 - ax * r * .25, y + r * .25, z + nz * .16 - az * r * .25, r * .3, r * .24, .08, '#ffe070', 0, yaw, 0); }
      else if (kind === 2) { for (const rz of [0, PI / 3, -PI / 3]) art.box(x + nx * (.06 + rz * .02), y, z + nz * (.06 + rz * .02), r * 1.5, r * .86, .2, '#f4dca0', 'sand', 0, yaw, rz); }
    };
    // a field of cells on one face: from (x, z), `len` along the face that looks toward yaw
    const face = (x, z, yaw, len, y0, y1, r, skip) => {
      const ax = Math.cos(yaw), az = -Math.sin(yaw);
      for (let col = 0; col * r * 1.5 <= len; col++) for (let y = y0 + (col % 2) * r * .866; y < y1; y += r * 1.732) {
        const u = col * r * 1.5, px = x + ax * u, pz = z + az * u, h = hash(px, y, pz);
        if (h < .2 || skip?.(px, y, pz)) continue;
        cell(px, y, pz, r, h > .82 ? 1 : h > .66 ? 2 : 0, yaw);
      }
    };
    face(-3.4, -1.3, 0, 18.4, 1.4, 19, 1.7);                          // the hall's south face
    face(-22.3, 2.6, -PI / 2, 17, 13, 19.4, 1.1);
    face(-21.2, 22.7, 0, 18.6, 1, 3, .9);
    face(8.8, 27.2, 0, 18.4, 1.2, 11, 1.6, (x, y) => Math.abs(x - 14) < 2.4);
    face(-41, -43.2, 0, 82, 4, 28, 3.6, (x, y) => hash(x, y) > .45);
    for (let i = 0; i < 9; i++) art.drip(-3 + i * 2.2, 19.6, -1.1, ['#ffb414']);
    for (const [x, z, y] of [[-10, -4.5, 6.4], [0, -9, 5.8], [8, -11, 6], [16, -10, 6.2]]) { K.glow(x, y, z, .5, .36, .5, '#ffd23a', PI / 4); K.box(x, y + .3, z, .2, .3, .2, '#8a4a18'); }
    // comb stalactites under the overhangs
    for (let i = 0; i < 22; i++) { const x = -21 + hash(i, 1) * 8.6, z = 4 + hash(i, 2) * 6; K.box(x, 13.5 - hash(i) * .5, z, .5, 1 + hash(i), .5, i % 2 ? AMBER : PALE, PI / 4, 'sand'); }
    for (let i = 0; i < 14; i++) { const x = -41 + hash(i, 3) * 7, z = -14 + hash(i, 4) * 7; K.box(x, 21.5 - hash(i) * .6, z, .5, 1.2 + hash(i), .5, i % 2 ? AMBER : PALE, PI / 4, 'sand'); }
    // the queen's screen at the back of the hall: a comb wall with three great hex windows
    const windows = [[-1.2, 24.4], [5, 26], [11.2, 24.4]], R1 = 1.05;
    for (let col = 0; col < 11; col++) {
      const x = -2.8 + col * R1 * 1.5;
      for (let y = 15 + (col % 2) * R1 * .866; y < 21.4; y += R1 * 1.732) {
        if (windows.some(([wx, wy]) => Math.hypot(x - wx, y - wy) < 3)) continue;
        cell(x, y, -23, R1, hash(col, y) > .72 ? 1 : 2);
      }
    }
    for (const [wx, wy] of windows) for (let k = 0; k < 6; k++) {
      const an = k * PI / 3;
      K.box(wx + Math.sin(an) * 2.9, wy + Math.cos(an) * 2.9, -23, 3.5, .5, 1.5, k % 2 ? '#ffd23a' : '#e8a818', 0, 'metal', 0, -an);
      K.glow(wx + Math.sin(an) * 2.58, wy + Math.cos(an) * 2.58, -22.3, 2.9, .12, .1, '#fff2a0', 0, 0, -an);
    }
    // THE QUEEN on her golden throne
    const qx = 5, qz = -30;
    for (let k = 0; k < 3; k++) K.drum(qx, 19 - k * .8, qz, 19.8 - k * .8, 5.4 - k * 1.1, k % 2 ? '#c89018' : '#ffc832', 'metal', k * .3);
    comb(qx, qz, 17.4, 3.6);
    K.box(qx, 26, qz - 3.4, 7, 13, .9, '#e8a818', 0, 'metal'); K.box(qx, 26.4, qz - 2.85, 5.4, 11, .3, '#8a1c58', 0, 'cloth');
    for (const e of [-1, 1]) { K.box(qx + e * 3.9, 27, qz - 3.4, 1, 14.5, 1.1, '#ffc832', 0, 'metal'); K.ball(qx + e * 3.9, 34.8, qz - 3.4, .8, '#ffe070', 'metal'); K.box(qx + e * 3.7, 21.4, qz - .8, 1.1, 2.4, 4, '#c89018', 0, 'metal'); }
    for (let i = -2; i <= 2; i++) K.glow(qx + i * 1.3, 33 + (2 - Math.abs(i)) * .7, qz - 3.3, .55, 1.1, .4, '#fff2a0', 0, 0, PI / 4);
    const stripes = [[20.6, 4.6, '#ffc61a'], [21.6, 5.2, '#4a2a18'], [22.6, 5.4, '#ffc61a'], [23.6, 5, '#4a2a18'], [24.5, 4.2, '#ffd23a']];
    for (const [y, w, c] of stripes) { K.box(qx, y, qz + .2, w, 1.02, w * .72, c, 0, 'fur'); K.box(qx, y - .008, qz + .2, w * .76, 1, w * .92, c, 0, 'fur'); }
    K.box(qx, 25.6, qz + .4, 3.6, 1.4, 2.8, '#fff0c0', 0, 'fur');
    K.mover(qx, 27.6, qz + .6, (b, l) => {
      b.box(0, 0, 0, 3, 2.6, 2.4, '#ffd23a', 'fur'); b.box(0, -.55, 1.24, 1.1, .5, .1, '#8a4a18');
      for (const e of [-1, 1]) { b.box(e * .78, .2, 1.22, .95, 1.1, .14, '#2a1438'); l.box(e * .62, .48, 1.31, .26, .3, .04, '#ffffff'); b.box(e * .7, 1.9, 0, .16, 1.3, .16, '#3a2008', 'plain', 0, 0, -e * .4); b.box(e * .98, 2.55, 0, .42, .42, .42, '#3a2008'); }
      b.box(0, 1.55, .2, 1.8, .42, 1.6, '#ffc832', 'metal'); for (let i = -2; i <= 2; i++) b.box(i * .42, 1.95 + (i % 2 ? 0 : .22), .2, .22, .55, .22, '#ffc832', 'metal'); l.box(0, 1.55, 1.03, .3, .26, .04, '#ff4a7a');
    }, (g, t) => { g.position.y = 27.6 + Math.sin(t * .9) * .18; g.rotation.y = Math.sin(t * .45) * .16; });
    for (const e of [-1, 1]) K.mover(qx + e * 2.2, 25.8, qz - 1.4, (b, l) => { b.box(e * 2.1, .9, 0, 4, 1.7, .1, '#e8f6ff', 'cloth', 0, 0, e * .35); b.box(e * 2.6, 1.1, .08, 2.4, .1, .04, '#9ac8e8', 'plain', 0, 0, e * .35); b.box(e * 1.7, -.3, -.1, 3, 1.1, .08, '#d8ecff', 'cloth', 0, 0, -e * .1); }, (g, t) => { g.rotation.y = e * Math.sin(t * 2.2) * .2; });
    art.sparkle(qx, 29, qz + 2, 4, ['#ffe070', '#ffffff'], 7);
    for (const e of [-1, 1]) { K.stem(qx + e * 6.6, qz + 2, 27, .9, ['#c89018', '#e8b830'], -19, 'metal'); art.fire(qx + e * 6.6, 27.1, qz + 2, ['#ffb02e', '#ffe070'], 1.6); }

    // sleeping drone guards
    const drone = (x, y, z, yaw, small = false) => {
      const k = small ? .7 : 1, s = Math.sin(yaw), c = Math.cos(yaw), at = (lx, ly, lz) => [x + lx * c * k + lz * s * k, y + ly * k, z - lx * s * k + lz * c * k];
      const put = (lx, ly, lz, w, h, d, col, kind) => { const q = at(lx, ly, lz); return K.box(q[0], q[1], q[2], w * k, h * k, d * k, col, yaw, kind); };
      if (!put(0, .55, -.3, 1, .9, 1.2, '#ffc61a', 'fur')) return;
      put(0, .56, -.55, 1.04, .94, .28, '#4a2a18'); put(0, .55, -.05, 1.04, .92, .22, '#4a2a18'); put(0, .95, .55, .76, .7, .66, '#ffd23a', 'fur');
      put(-.18, .98, .9, .24, .06, .04, '#2a1408'); put(.18, .98, .9, .24, .06, .04, '#2a1408'); put(0, 1.36, .55, .9, .16, .8, '#8a2a3a', 'cloth');
      put(-.62, 1.0, -.3, .5, .08, 1.1, '#e8f6ff'); put(.62, 1.0, -.3, .5, .08, 1.1, '#e8f6ff'); put(-.3, .08, .4, .28, .16, .4, '#4a2a18'); put(.3, .08, .4, .28, .16, .4, '#4a2a18');
      art.smoke(x, y + 1.7 * k, z, ['#fff8e0', '#e8e0ff'], .5);
    };
    K.on(() => { for (const [x, y, z, yaw] of drones) drone(x, y, z, yaw); drone(36.6, 4, -10.5, -PI / 3, true); drone(31.6, 4, -3, PI / 2, true); });
    // wax slab stacks in the works
    const slabs = (x, y, z, n, yaw) => { for (let i = 0; i < n; i++) { const yy = y + .2 + i * .38; K.box(x, yy, z, 1.7, .34, 1.1, i % 2 ? '#f8e4ae' : '#e8c474', yaw + (hash(x, i) - .5) * .35, 'sand'); } K.box(x, y + .42 * n, z, .5, .08, .4, '#fff8d8', yaw); };
    K.on(() => { for (const q of slabStacks) slabs(...q); });
    // the works' great wax press, standing at the back edge
    K.on(() => { for (const x of [13.5, 20.5]) K.box(x, 15, 26.3, .7, 6, .7, '#7a4a20', 0, 'wood'); });
    K.box(17, 18.2, 26.6, 8.4, .8, 1, '#7a4a20', 0, 'wood'); K.box(17, 16.4, 26.6, .5, 3, .5, '#c8a050', 0, 'metal'); K.box(17, 14.7, 27.4, 3.4, .5, 1.6, '#c8a050', 0, 'metal'); K.glow(17, 14.3, 27.4, 2.6, .2, 1.2, HONEY);
    // royal jelly pots
    const pot = (x, y, z, s) => { K.box(x, y + .5 * s, z, .9 * s, s, .9 * s, '#f6f0ff', 0, 'plain'); K.box(x, y + .5 * s, z, 1.06 * s, .7 * s, 1.06 * s, '#d8b0e8', PI / 4); K.glow(x, y + 1.06 * s, z, .7 * s, .14 * s, .7 * s, '#ffe0f8'); K.box(x, y + 1.2 * s, z, .6 * s, .14 * s, .6 * s, '#ffc832', 0, 'metal'); };
    K.on(() => { for (const [x, y, z, k] of pots) { pot(x, y, z, k); art.sparkle(x, y + 1.8, z, .5, ['#ffd0f0', '#ffffff'], .8); } });
    // pollen store: sacks of yellow and a heap of puffs
    K.on(() => { for (const [x, z, s] of [[-35.6, -2.6, .8], [-24.4, -2.4, .7], [-24.4, -10.6, .8]]) { K.ball(x, 12 + .7 * s, z, .8 * s, '#e8d24a', 'fur'); K.box(x, 12 + 1.5 * s, z, .5 * s, .4 * s, .5 * s, '#a8761a', 0, 'cloth'); } });
    // the pollen puff, tied with silk ropes on the way to the balcony
    K.ball(-9, 29.5, -31, 2, '#ffe25a', 'fur'); K.ball(-9, 29.5, -31, 1.5, '#fff08a', 'fur'); art.sparkle(-9, 30, -31, 2.4, ['#fff2a0', '#ffd23a'], 6);
    for (const [p, q] of [[[-9, 30.6, -31], [-4, 33, -36]], [[-9, 29, -31], [-12, 22, -33]]]) K.cord(p, q, '#fff6e8', .8, .12);
    // silk ropes strung across the hive with paper lanterns of wax
    for (const [p, q] of [[[-22, 9, 20.8], [-3, 9, 20.8]], [[9, 17, 27], [27, 17, 27]], [[-37, 17.6, -12.6], [-23, 17.6, -12.6]]]) {
      for (const [i, pt] of K.cord(p, q, '#fff0d8', .8, .1, 3).entries()) { K.glow(pt[0], pt[1] - .42, pt[2], .34, .46, .34, i % 2 ? '#ffd23a' : '#ff9ac0'); K.box(pt[0], pt[1] - .1, pt[2], .26, .1, .26, '#8a4a18'); }
      K.stem(p[0], p[2], p[1] + .2, .24, [DARK, DEEP], p[1] - 3.6, 'wood'); K.stem(q[0], q[2], q[1] + .2, .24, [DARK, DEEP], q[1] - 3.6, 'wood');
    }
    // the bitten nursery: a hole chewed out of the comb, cold blue beyond, and the grubs beside it
    for (let i = 0; i < 9; i++) { const u = i / 8, x = -22.6 - Math.sin(u * PI) * .8, z = 6 + u * 12; K.box(x, 6 - Math.abs(u - .5) * 3, z, .9, 4 + hash(i) * 2, 1.2, i % 2 ? PALE : AMBER, hash(i, 1), 'sand'); if (i > 1 && i < 7) K.glow(x + .1, 5.4, z, .1, 1 + hash(i, 2), .9, '#9ad8ff'); }
    for (const [x, z] of [[-22.2, 9], [-22, 11.2], [-22.4, 13.4]]) { K.box(x, 4.2, z, 1.3, .35, 1.4, '#e8b040', 0, 'sand'); K.ball(x, 4.75, z, .5, '#fffbe8'); K.box(x + .48, 4.9, z - .16, .05, .12, .12, '#2a1438'); K.box(x + .48, 4.9, z + .16, .05, .12, .12, '#2a1438'); K.box(x, 5.15, z, .6, .24, .6, '#8ac8ff', 0, 'cloth'); }
    // signs on the landing board: a honey dipper and a hex frame
    for (const x of [-35, -25]) { K.box(x, 1.5, 34.2, .3, 3, .3, '#7a4a20', 0, 'wood'); for (let k = 0; k < 4; k++) K.box(x, 3 + k * .3, 34.2, .9 - (k % 2) * .3, .24, .9 - (k % 2) * .3, '#e8a818', 0, 'sand'); art.drip(x, 2.9, 34.2, ['#ffb414']); }
    // worker bees going about their business
    for (const [cx, cy, cz, r, sp] of [[2, 16, 8, 6, .5], [-14, 24, -6, 5, -.7], [28, 22, 2, 4, .9], [-26, 8, 20, 3, 1.1], [14, 33, -28, 5, .6]]) {
      K.mover(cx, cy, cz, (b, l) => { b.box(r, 0, 0, .7, .6, .9, '#ffc61a', 'fur'); b.box(r, 0, -.1, .74, .64, .2, '#4a2a18'); b.box(r, .05, .55, .5, .46, .34, '#ffd23a'); l.box(r - .14, .12, .73, .12, .12, .03, '#fff'); l.box(r + .14, .12, .73, .12, .12, .03, '#fff'); b.box(r - .5, .36, 0, .6, .06, .5, '#e8f6ff'); b.box(r + .5, .36, 0, .6, .06, .5, '#e8f6ff'); },
        (g, t) => { g.rotation.y = t * sp; g.position.y = cy + Math.sin(t * 2.3 + cx) * .6; });
    }
    // far combs out in the warm haze
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU + .2, r = 66 + hash(i) * 14, x = Math.sin(a) * r, z = Math.cos(a) * r, y = -4 + hash(i, 1) * 26;
      if (z > 30 && Math.abs(x) < 44) continue;
      for (let c = 0; c < 6; c++) {
        const an = c * PI / 3, ox = c ? Math.sin(an) * 7.2 : 0, oy = c ? Math.cos(an) * 7.2 : 0;
        for (let k = 0; k < 3; k++) art.far(x + Math.cos(a) * ox, y + oy, z - Math.sin(a) * ox, 7, 4, 2 - k * .1, hash(i, c) > .6 ? '#8a4a24' : '#4a2018', 'plain', 0, a, k * PI / 3);
      }
    }
    // wax columns grown up from the honey floor, banded and dripping
    K.on(() => { for (const [x, z, h, r] of pillars) { for (let y = 0, i = 0; y < h; y += 1.4, i++) { const q = r * (i % 2 ? .82 : .98) * (1 - y / h * .25), hh = Math.min(1.4, h - y); for (let k = 0; k < 3; k++) K.box(x, y + hh / 2 - k * .004, z, q * 1.7, hh, q, i % 2 ? AMBER : DEEP, k * PI / 3, 'sand'); } K.glow(x, h + .06, z, r * .8, .12, r * .8, '#ffd23a', PI / 4); K.glow(x + r * .8, h * .5, z + r * .3, .14, h * .45, .14, HONEY); } });
    // honey lying in pools that shine in the dark
    for (const [x, z, r] of [[-22, 39, 2.6], [-3, 40, 2], [20, 30, 2.2], [40, 40, 2.8], [28, 34, 1.4], [-18, 30, 1.6], [2, 24, 1.3], [10, -3, 1.6], [-14, -6, 1.4], [40, 26, 2.2], [-42, 40, 1.8], [2, -24, 1.6], [13, -9, 1.2]]) { K.hex(x, 0, z, r, '#c87808', .02); K.hex(x + r * .7, 0, z + r * .35, r * .55, '#c87808', .024, .4); K.lit(x - r * .25, 0, z - r * .2, r * .8, .2, '#ffe070', .4, .05); K.lit(x + r * .3, 0, z + r * .25, r * .35, .14, '#fff2a0', .4, .052); }
    // what the dead ends hold: clutches of amber eggs glowing in the tunnels and behind the loft
    for (const [x, y, z, n] of [[2, 0, -26.6, 9], [20.6, 0, -15.4, 6], [-10.6, 0, -5, 5], [39, 4, -12, 6], [-42.6, 12, -27, 7], [-41, 0, 40, 4]]) { for (let i = 0; i < n; i++) { const ex = x + Math.sin(i * 2.4) * (.3 + i * .13), ez = z + Math.cos(i * 2.4) * (.3 + i * .11), q = .22 + hash(i, x) * .22; art.box(ex, y + q * .6, ez, q * 1.5, q * 1.2, q * 1.5, '#d88a18', 'sand', 0, i, 0); art.glow(ex, y + q * 1.3, ez, q, q * .5, q, i % 2 ? '#ffd23a' : '#fff0a0', 0, i, 0); } art.sparkle(x, y + 1.2, z, 1, ['#ffe070', '#ffffff'], 1.4); }
    // the old floor shows its cells
    for (let i = 0; i < 40; i++) { const x = -40 + hash(i, 11) * 82, z = -2 + hash(i, 12) * 44; if (surfacesAt(map, x, z).some(q => q.y > .5)) continue; K.hex(x, 0, z, .7 + hash(i, 13) * .7, i % 3 ? '#a85a12' : '#7a3a0c', .006 + (i % 4) * .001); }
    // comb on the two dividing walls, so each door stands in a face of cells
    face(-7.62, 0, PI / 2, 27, 21.4, 29.6, 1.75, (x, y, z) => z > -13 && z < -5 && y < 27.5);
    face(19.62, -28, -PI / 2, 29, 21.4, 29.6, 1.75, (x, y, z) => z > -14.5 && z < -6.5 && y < 27.5);
    face(-4.38, -28, -PI / 2 + PI, 23, 21.4, 27, 1.6, (x, y, z) => z > -13 && z < -5);
        face(-7.3, 1.65, 0, 3, 3, 29, 1.4); face(16.7, 1.65, 0, 3, 2, 29, 1.4);
    face(31.6, 4.66, 0, 12, 1.4, 4, 1.2, x => x > 31 && x < 36.6); face(37.5, 4.66, 0, 6, 4, 19, 1.9);
    // wax teeth hanging under every ceiling, a drop of light in some
    for (const [x0, z0, x1, z1, y] of [[-4, -22, 16, -5, 28], [9.5, 15.5, 28, 26.5, 19], [-22, 5, -12.5, 10, 12]]) for (let i = 0; i < (x1 - x0) * (z1 - z0) / 14; i++) { const x = x0 + hash(i, x0, 2) * (x1 - x0), z = z0 + hash(i, z0, 3) * (z1 - z0), l = .35 + hash(i, y) * .8; art.box(x, y - l / 2, z, .4, l, .4, i % 2 ? AMBER : PALE, 'sand', 0, PI / 4, 0); if (i % 3 === 0) art.glow(x, y - l - .14, z, .2, .26, .2, '#ffc22a'); }
    art.sparkle(-12, 9, 12, 8, ['#fff2a0', '#ffd23a'], 4); art.sparkle(6, 24, -12, 8, ['#fff2a0'], 4); art.sparkle(18, 16, 18, 8, ['#ffd23a'], 3);
  };
  return map;
})();
/* =====================================================================================================
   18. river_market: stalls on four floors of three great trees, rope walks, basket lifts and a root cellar
   ===================================================================================================== */
const river_market = (() => {
  const P = plan();
  P.deck(0, 0, 36, 12, 8, { skin: 'dock' });                          // S ferry stage
  P.deck(-22, 4, 16, 18, 14, { skin: 'noodle' });                     // A noodle deck
  P.deck(22, 12, 8, 16, 16, { skin: 'lantern' });                     // B lantern deck
  P.room(-18, 20, -17, 16, 16, { h: 5.2, roof: 'gable', skin: 'spice', doors: [
    { side: 'e', at: -2, w: 3.4, h: 4 }, { side: 'n', at: 4, w: 3.4 }] });   // C spice loft: in by the east door (the gate), on by the north one
  P.deck(10, 28, -28, 10, 10, { skin: 'drum' });                      // T drum tower stage
  P.room(0, -5, 4, 9, 9, { h: 4, roof: 'cave', skin: 'root', doors: [{ side: 's', at: 0, w: 3.4 }, { side: 'e', at: -2.5, w: 3.2 }] });   // H root pantry
  P.deck(0, 12, -6, 9, 9, { skin: 'trunk' });                         // D trunk landing
  P.deck(-16, 20, -1, 10, 10, { skin: 'nest' });                      // X crow nest
  P.deck(-16, 20, -7.5, 4, 3, { skin: 'trunk' });
  P.deck(-21.5, 20, -1.5, 2, 3, { skin: 'trunk' });                    // a plank from the nest ledge to the crow nest
  // THE TWO LANDINGS, each with one narrow way on: every other walk, basket and bridge stops here
  P.deck(-7, 20, -19, 6, 6, { skin: 'trunk' });                        // before the spice loft
  P.deck(-1, 28, -29, 4, 5, { skin: 'trunk' });                        // before the drum stage
  P.path('neck', [[1, 28, -29], [5.2, 28, -29]], 3, { skin: 'drum', look: 'plank' });
  P.st('S-A', [[-5.8, 0, 35], [-16, 2, 32], [-22, 4, 23.2]], 3, { skin: 'trunk' });
  P.path('S-deck', [[5.8, 0, 33.6], [14, 0, 31]], 3, { skin: 'trunk', look: 'plank' });
  P.hx('S-B', 20, 30, 6, 3.2, 0, 12, -PI / 2, PI * 3, { skin: 'trunk', look: 'stairs' });
  P.path('B-porch', [[26, 12, 30], [25, 12, 20], [23, 12, 15.8]], 3, { skin: 'trunk', look: 'plank' });
  P.br('A-mid', [-13, 4, 14], [-2.4, 8, 16.8], 2.6, { skin: 'rope', sag: .5, look: 'rope', sway: { amp: .18, period: 4.5 } });
  P.disc(0, 8, 17.5, 2.6, { skin: 'trunk' });
  P.br('mid-B', [2.35, 8, 16.5], [14.2, 12, 11], 2.6, { skin: 'rope', sag: .5, look: 'rope', sway: { amp: .18, period: 5, phase: 2 } });
  P.st('A-D', [[-13.2, 4, 11], [-5.5, 8, 7], [-3, 12, -1.7]], 3, { skin: 'trunk' });
  P.br('D-B', [4.3, 12, -6], [14.2, 12, 1], 3, { skin: 'rope', sag: .3, look: 'plank' });
  P.st('D-C', [[-1, 12, -10.3], [-.5, 12, -11.5], [9.2, 16, -12], [7.5, 16, -17], [-4, 20, -19]], 3, { skin: 'trunk' });
  P.st('C-T', [[-14, 20, -24], [-14, 20, -27], [-10, 24, -36], [-2.8, 28, -29]], 3, { skin: 'trunk' });
  P.path('X-F', [[-12, 20, -3], [-7, 20, -8], [-7, 20, -16.5]], 3, { skin: 'trunk', look: 'plank' });
  P.st('B-X', [[14.2, 12, 5], [7, 14.7, 11], [-1, 17.3, 3.5], [-11.2, 20, 0]], 3, { skin: 'trunk' });
  P.st('A-H', [[-13.2, 4, 19], [-3, 0, 20], [0, -5, 8.7]], 3, { skin: 'root' });
  // H up to the trunk landing: a little rider basket
  P.lift('H-D', 6, -5, 1.5, [0, 17, 0], { skin: 'basket' });
  P.deck(6, 12, -1.75, 3, 3.5, { skin: 'trunk' });
  // the paternosters: two roped baskets each, one always waiting at the bottom
  P.deck(-25, 4, 6, 6, 6, { skin: 'noodle' });
  P.deck(-25, 20, -4.55, 6, 8.9, { skin: 'nest' });
  P.lift('A-C', -26.6, 4, 1.4, [0, 16, 0], { id: 'bkA1', mode: 'pair', pair: 'bkA2', speed: 4.5, skin: 'basket' });
  P.lift('A-C2', -23.4, 20, 1.4, [0, -16, 0], { id: 'bkA2', mode: 'pair', pair: 'bkA1', speed: 4.5, skin: 'basket' });
  P.deck(22, 20, -10, 8, 14, { skin: 'drum' });
  P.path('jetty-C', [[20, 20, -15], [12, 20, -22], [1, 20, -23], [-5.5, 20, -20.5]], 3, { skin: 'drum', look: 'plank' });
  P.lift('B-T', 20.4, 12, -1.5, [0, 8, 0], { id: 'bkB1', mode: 'pair', pair: 'bkB2', speed: 4.5, skin: 'basket' });
  P.lift('B-T2', 23.6, 20, -1.5, [0, -8, 0], { id: 'bkB2', mode: 'pair', pair: 'bkB1', speed: 4.5, skin: 'basket' });
  P.zip('X-S', [-16, 20, 3], [-3, 0, 33.5], { shortcut: true });
  // a high larder only a friend can send you to, and two quiet ledges
  P.deck(32.5, 12, 13, 5, 3, { skin: 'trunk' });
  P.lift('B-loft', 36.5, 12, 13, [0, 9, 0], { speed: 4, skin: 'basket' });
  P.deck(36.5, 21, 8.5, 5, 6, { skin: 'nest' });
  P.deck(15.6, 28, -36, 4.6, 6, { skin: 'drum' });                     // the ledge behind the tower

  const stalls = [[-29.4, 4, 11.2, 0], [-29.4, 4, 20.4, 0], [15, 12, .9, 1], [29.2, 12, 4, 2], [6.4, 28, -24.4, 3], [13.8, 28, -31.6, 4]];
  for (const [x, y, z] of stalls) P.bump(x, y, z, 1.8, 1.2, 2.4);
  const bits = [[-14.4, 4, 21.4], [-31, 4, 22], [29, 12, 15], [-24.4, 20, -23.6], [-11.6, 20, -23.6], [-24.4, 20, -10.4]];
  for (const [x, y, z] of bits) P.bump(x, y, z, 1.2, 1.2);

  P.bump(-25.05, 20, -17, .6, 1.5, 13);                               // the loft's jar shelves
  const sites = {
    a: site(-21, 4, 16, 16, 14), b: site(22, 12, 8, 16, 16), c: site(-18, 20, -17, 15, 15), top: site(10, 28, -28, 8, 8),
    lm: site(10, 28, -31.5, 3, 3), hide: site(0, -5, 4, 7, 7), npc: site(4, 0, 34, 2, 2), s0: site(-13, 4, 14, 1, 1), s1: site(14.2, 12, 11, 1, 1)
  };
  const map = {
    id: 'river_market', name: 'The Treetop Night Market', line: 'Lanterns out and stalls raided. Climb the three trees.', cast: 'shrine', arriveName: 'The lantern and washing-line arch', homeHint: 'Duck under the washing to go home',
    theme: { sky: ['#07102e', '#2a6478'], fog: [48, 140], sun: '#ffd9a0', light: [.88, .84, 1], air: ['#ffd27a', '#ff8a6a', '#8affea'], abyss: { type: 'water', colors: ['#06202e', '#0e3a4a', '#ffb45a'] } },
    floorY: -18, feel: 'open', style: 'walkways',
    palette: { top: '#a8703e', side: '#6e4426', under: '#402818', trim: '#ffd890', pattern: 'wood' },
    skins: {
      dock: { top: '#7a8a9a', side: '#4a5868', under: '#2a3440', trim: '#d8e8f0', pattern: 'wood' },
      noodle: { top: '#c8503a', side: '#8a2c22', under: '#541a14', trim: '#ffd27a', pattern: 'wood' },
      lantern: { top: '#2e8a80', side: '#1c5a5a', under: '#10383a', trim: '#ffc85a', pattern: 'wood' },
      spice: { top: '#d89838', side: '#9a6220', under: '#5c3a12', trim: '#ffe8a0', pattern: 'wood', wall: '#8a4a5a', roof: '#3a3a78' },
      drum: { top: '#b83a5a', side: '#7a2040', under: '#48122a', trim: '#ffd23a', pattern: 'cloth' },
      root: { top: '#6a5040', side: '#4a3428', under: '#2a1c16', trim: '#a8d878', pattern: 'wood', wall: '#5a3a2a', roof: '#3a2a1e' },
      trunk: { top: '#b08050', side: '#70482a', under: '#3e2816', trim: '#f0c880', pattern: 'wood' },
      rope: { top: '#c8a870', side: '#8a6a40', under: '#584228', trim: '#ffe8b0', pattern: 'wood' },
      nest: { top: '#8a9a48', side: '#5c6a2c', under: '#38421a', trim: '#e8f0a0', pattern: 'wood' },
      basket: { top: '#e8b860', side: '#a87830', under: '#6a4818', trim: '#fff0b0', pattern: 'cloth' }
    },
    pieces: P.pieces, walks: P.walks,
    start: [0, 0, 36], exit: [-18, 20, -1],
    checkpoints: [[0, 0, 36], [-22, 4, 16], [22, 12, 8], [-18, 20, -17], [10, 28, -28], [-16, 20, -1], [0, 12, -6], [0, -5, 4], [0, 8, 17.5], [22, 20, -10], [-7, 20, -19], [-1, 28, -29]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: -10.2, y: 20, z: -19, w: 3.4, yaw: PI / 2, needs: ['a', 'b'], any: true }, { id: 'g2', x: 3, y: 28, z: -29, w: 3, yaw: PI / 2, needs: ['c'] }],
    zones: [{ x: 0, y: 8, z: 17.5, r: 4, yaw: 0, pitch: .56, dist: 8.6 }, { x: 10, y: 28, z: -28, r: 5, yaw: 0, pitch: .32, dist: 9.6 }, { x: 0, y: 0, z: 36, r: 5, yaw: 0, pitch: .5, dist: 8.6 }],
    secrets: [[16.4, 28, -37.6], [36.5, 21, 8.5], [-25, 20, -7]],
    chests: [[17.4, 28, -36], [36.5, 21, 7], [-2.8, -5, 1.4], [-20, 20, -3]],
    props: ['noodle steam pots', 'washing lines', 'fruit pyramids', 'sign-painter rig', 'pie tins'],
    mechanic: { id: 'paternoster', family: 'counterweight' },
    find: { id: 'emote_stall', name: 'The Stall That Takes Manners', at: [-12, 20, -13], r: 2.2, v: 'POSE', p: { at: { x: -12, y: 20, z: -13 }, seq: [2, 3, 1] } }
  };
  finish(map, [0, 0, 39.4, PI], [-18, 20, 3.2, PI]);

  map.art = art => {
    const K = painter(map, art), R = art.R;
    const BARK = ['#5a3a2a', '#6a4630', '#4a2e22'], LEAF = ['#1e6a58', '#2a8a62', '#15504e', '#3aa070'], WARM = ['#ffd27a', '#ff8a5a', '#ff6a8a', '#8affd8', '#ffe86a'];
    // a lantern: cord, cap, glowing paper, tassel
    const lantern = (x, y, z, col, s = 1) => { if (!K.glow(x, y - .42 * s, z, .42 * s, .52 * s, .42 * s, col)) return; K.glow(x, y - .42 * s, z, .54 * s, .26 * s, .3 * s, col, PI / 4); K.box(x, y - .1 * s, z, .3 * s, .1 * s, .3 * s, '#2a1a14'); K.box(x, y - .76 * s, z, .08, .22 * s, .08, '#d8483a', 0, 'cloth'); };
    const garland = (p, q, sag, step = 2.6, s = 1) => { for (const [i, pt] of K.cord(p, q, '#2a1a14', sag, .07, step).entries()) lantern(pt[0], pt[1], pt[2], WARM[(i + Math.round(p[0])) % WARM.length | 0] ?? WARM[0], s); };
    // THE THREE GREAT TREES
    const tree = (x, z, r, top, seed, leafY) => {
      let y = map.floorY - 1, i = 0;
      while (y < top) {
        const h = 4.4 + hash(seed, i) * 1.6, q = r * (1.28 - Math.min(.5, (y + 18) / 110)) * (i % 2 ? .95 : 1.03);
        K.drum(x + Math.sin(i * .7 + seed) * .35, y, z + Math.cos(i * .5 + seed) * .35, Math.min(top, y + h) - .03, q, BARK[i % 3], 'bark', i * .21);
        for (let k = 0; k < 3; k++) { const an = hash(seed, i, k) * TAU; K.box(x + Math.sin(an) * q * .96, y + h * .5, z + Math.cos(an) * q * .96, .5, h * .8, .6, BARK[2], an, 'bark'); }
        if (i % 3 === 1) { const an = hash(i, seed) * TAU; K.box(x + Math.sin(an) * q, y + 2, z + Math.cos(an) * q, 1.1, 1.5, .5, '#22140e', an); K.glow(x + Math.sin(an) * (q + .2), y + 2, z + Math.cos(an) * (q + .2), .6, .9, .14, '#ffc86a', an); }
        y += h; i++;
      }
      for (let k = 0; k < 7; k++) { const an = k / 7 * TAU + seed, e = [x + Math.sin(an) * (r + 3), map.floorY + .3, z + Math.cos(an) * (r + 3)]; K.beam([x + Math.sin(an) * r * .8, map.floorY + 5, z + Math.cos(an) * r * .8], e, 1.3, BARK[k % 3]); }
      // canopy, high and to the back
      for (let k = 0; k < 11; k++) {
        const an = k / 11 * TAU + seed * 2, d = 3 + hash(seed, k) * 6, cx = x + Math.sin(an) * d, cz = z + Math.cos(an) * d * .8 - 2, cy = leafY + hash(k, seed) * 6;
        K.beam([x, cy - 4, z], [cx, cy - .8, cz], .8, BARK[0], 'bark', 3);
        K.ball(cx, cy, cz, 2 + hash(k, 3) * 1.4, LEAF[k % 4], 'leaf');
        if (k % 2) lantern(cx, cy - 2.6 - hash(k) * 2, cz, WARM[k % 5], 1.3);
      }
    };
    tree(-36.5, 4, 3.8, 33, 1, 33); tree(37.5, -5, 4, 36, 2, 35); tree(-1, -29, 2.6, 38, 3, 41);
    // branches that carry each floor, from the nearest trunk
    const under = (x, y, z, tx, tz) => { K.beam([tx, y - 9, tz], [x, y - 1.3, z], 1.5, BARK[1]); K.beam([x, y - 1.2, z - 3], [x, y - 1.2, z + 3], .8, BARK[0]); K.beam([x - 3, y - 1.25, z], [x + 3, y - 1.25, z], .8, BARK[0]); };
    under(-22, 4, 16, -36.5, 4); under(22, 12, 8, 37.5, -5); under(-18, 20, -17, -36.5, 4); under(10, 28, -28, -1, -29); under(0, 12, -6, -1, -29); under(-16, 20, -1, -36.5, 4); under(22, 20, -10, 37.5, -5); under(-7, 20, -19, -1, -29); under(-1, 28, -29, -1, -29); under(36.5, 21, 8.5, 37.5, -5); under(16, 28, -36, -1, -29);
    for (const [x, z, top] of [[0, 36, -.7], [-4.5, 39, -.7], [4.5, 39, -.7], [-27, 20, 3.3], [-17, 20, 3.3], [17, 14, 11.3], [27, 14, 11.3], [0, 17.5, 7.3], [-2.2, -13, 23.3], [20, 29.5, -.5]]) K.stem(x, z, top, .6, BARK, -19, 'bark', .02);
    // THE LANDMARK: the braided drum tower hung with lanterns, and the great drum on top
    const dx = 10, dz = -40.5;
    for (let i = 0; i < 12; i++) {
      const y = -18 + i * 4.4, r = 2.5 + (i % 2) * .15;
      K.drum(dx, y, dz, y + 4.35, r, i % 2 ? '#7a2040' : '#8a2a48', 'wood', i * .1);
      K.drum(dx, y + 4.1, dz, y + 4.55, r + .35, '#ffc23a', 'metal');
      for (let k = 0; k < 10; k++) { const an = k / 10 * TAU + i * .35; K.box(dx + Math.sin(an) * (r + .12), y + 2.2, dz + Math.cos(an) * (r + .12), .34, 4.7, .34, k % 2 ? '#e8b868' : '#c88a40', an, 'cloth', 0, k % 2 ? .42 : -.42); }
    }
    for (const [y, r] of [[30, 4.2], [33.6, 4.8], [37.2, 4.1]]) K.drum(dx, y, dz, y + 3.5, r, '#c8303a', 'cloth');
    for (const y of [30, 33.6, 37.2, 40.6]) { K.drum(dx, y - .25, dz, y + .2, y === 33.6 || y === 37.2 ? 5.1 : 4.5, '#ffd23a', 'metal'); for (let k = 0; k < 18; k++) { const an = k / 18 * TAU; K.glow(dx + Math.sin(an) * 5.15, y, dz + Math.cos(an) * 5.15, .2, .2, .2, '#fff2b0', an); } }
    K.drum(dx, 40.8, dz, 42, 2.8, '#2e8a80', 'cloth'); K.drum(dx, 42, dz, 43.6, 1.3, '#ffd23a', 'metal');
    for (let ring = 0; ring < 7; ring++) for (let k = 0; k < 14; k++) { const an = k / 14 * TAU + ring * .23, r = ring > 4 ? 6 : 3.6; if (Math.cos(an) < -.35) continue; lantern(dx + Math.sin(an) * r, 8 + ring * 4.6 + (k % 2) * .7, dz + Math.cos(an) * r, WARM[(k + ring) % 5], ring > 4 ? 1.2 : 1); }
    for (const e of [-1, 1]) { garland([dx, 42, dz], [dx + e * 17, 33, dz + 17], 3, 2, 1.1); garland([dx, 37, dz], [dx + e * 24, 24, dz + 4], 3.5, 2.2); }
    art.sparkle(dx, 36, dz + 6, 6, ['#ffd27a', '#ff8a5a'], 5);
    // garlands strung over and between the floors
    garland([-31, 10.6, 9.5], [-13, 10.6, 9.5], .9); garland([-31, 10.6, 23], [-13, 10.6, 23], .9);
    garland([14.2, 18.4, .2], [30, 18.4, .2], .9); garland([14.2, 18.4, 16], [30, 18.4, 16], .9);
    garland([5.2, 33.6, -33], [13, 33.6, -33], .5, 1.8); garland([-6, 6.2, 40.4], [6, 6.2, 40.4], .5, 2);
    garland([-37, 26, 4], [-13, 29, -28], 3, 3); garland([37, 28, -5], [15, 34, -38], 3, 3); garland([-35, 16, 8], [-31, 9, 24], 2, 2.4); garland([37, 20, -2], [28, 7, 26], 3, 2.6);
    for (const [x, y, z] of [[-31, 4, 9.5], [-13.2, 4, 23], [-31, 4, 23], [30, 12, .2], [30, 12, 16], [14.2, 12, 16], [-6, 0, 40.4], [6, 0, 40.4]]) K.on(() => { const h = y ? 6.8 : 6.4; K.box(x, y + h / 2, z, .24, h, .24, '#5a3a22', 0, 'wood'); });
    // stalls: counter, posts, striped awning, the goods
    const stall = (x, y, z, kind) => K.on(() => {
      const cloth = ['#e8483a', '#f0a828', '#3aa0d8', '#c84a9a', '#5ac878'][kind], face = x < -20 || x === 6.4 ? 1 : -1;
      K.box(x, y + .5, z, 1.5, 1, 2.5, '#8a5a32', 0, 'wood'); K.box(x, y + 1.06, z, 1.8, .14, 2.7, '#e8c890', 0, 'wood');
      for (const e of [-1, 1]) K.box(x - face * .7, y + 1.9, z + e * 1.3, .16, 2.6, .16, '#4a2c1a', 0, 'wood');
      for (let i = 0; i < 6; i++) { const w = z - 1.25 + i * .5; K.box(x - face * .2, y + 3.25 - .003 * i, w, 1.6, .14, .49, i % 2 ? cloth : '#fff2d8', 0, 'cloth', 0, -face * .22); K.box(x + face * .6, y + 2.92, w, .08, .34, .4, i % 2 ? cloth : '#fff2d8', 0, 'cloth'); }
      lantern(x + face * .55, y + 2.75, z - 1.5, WARM[kind], .8);
      if (kind === 0) { for (const e of [-.6, .6]) { K.box(x, y + 1.4, z + e, .8, .55, .8, '#4a4458', 0, 'metal'); K.box(x, y + 1.7, z + e, .66, .08, .66, '#ffe8b0'); art.smoke(x, y + 1.9, z + e, ['#f8f0e8', '#d8d0d8'], 1.1); } }
      else if (kind === 1 || kind === 4) { for (const [e, c] of [[-.6, '#ff6a3a'], [.6, '#ffd23a']]) for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) K.box(x, y + 1.27 + l * .26, z + e + (i - (2 - l) / 2) * .27, .28, .28, .28, l === 2 ? '#9aff6a' : c, l * .4); }
      else if (kind === 2) { for (let i = 0; i < 5; i++) K.box(x, y + 1.2 + (i % 2) * .05, z - .9 + i * .45, .5, .2, .34, i % 2 ? '#d8d8e8' : '#b8b8c8', i * .5, 'metal'); K.box(x, y + 1.4, z + .2, .7, .3, .7, '#d8a050', .3); K.glow(x, y + 1.58, z + .2, .5, .08, .5, '#c8303a'); }
      else { for (let i = 0; i < 4; i++) { K.box(x, y + 1.36, z - .9 + i * .6, .46, .46, .46, '#c8b89a', 0, 'cloth'); K.glow(x, y + 1.62, z - .9 + i * .6, .36, .1, .36, ['#ff5a2a', '#ffd23a', '#5ac83a', '#d83a8a'][i]); } }
    });
    for (const q of stalls) stall(q[0], q[1], q[2], q[3]);
    // barrels, sacks and pie tins the knight left behind
    K.on(() => bits.forEach(([x, y, z], i) => {
      if (i % 2) { K.box(x, y + .6, z, 1, 1.2, 1, '#8a5a32', 0, 'wood'); K.box(x, y + .59, z, .98, 1.2, 1.04, '#7a4c2a', PI / 4, 'wood'); K.box(x, y + .35, z, 1.14, .12, 1.14, '#4a4658', 0, 'metal'); K.box(x, y + .9, z, 1.14, .12, 1.14, '#4a4658', 0, 'metal'); }
      else for (let k = 0; k < 4; k++) { K.box(x + (hash(i, k) - .5) * .3, y + .09 + k * .19, z + (hash(k, i) - .5) * .3, 1, .14, 1, '#c8ccd8', k * .7, 'metal'); K.box(x, y + .18 + k * .19, z, .62, .05, .62, '#c87830', k); }
    }));
    // washing lines with clothes
    for (const [p, q] of [[[-35, 12, 9], [-31, 9, 23]], [[31, 19, 1], [36, 18, 18]], [[-9, 26.6, -26.4], [-27, 27, -27]], [[-12, 6.4, 31], [-22, 8, 26.5]]]) {
      for (const [i, pt] of K.cord(p, q, '#d8d0c0', .7, .06, 1.6).entries()) { const c = ['#e86a5a', '#f0d868', '#8ac8e8', '#f0f0f0', '#a878d8'][i % 5], yaw = Math.atan2(q[0] - p[0], q[2] - p[2]); K.box(pt[0], pt[1] - .55, pt[2], .08, 1, .7, c, yaw, 'cloth'); if (i % 2) K.box(pt[0], pt[1] - .2, pt[2], .09, .26, 1.1, c, yaw, 'cloth'); }
    }
    // the sign painter's rig on the lantern deck's back corner, and shop signs
    for (const [x, y, z, col] of [[-29.6, 4, 16, '#ffd27a'], [29.4, 12, 10, '#8affd8'], [-1, 28, -24, '#ff8a5a']]) { K.box(x, y + 4.4, z, .2, 1.5, 2.6, '#3a2414', 0, 'wood'); K.glow(x + (x < 0 ? .12 : -.12), y + 4.4, z, .06, 1.1, 2.2, '#5a2030'); for (let i = 0; i < 4; i++) K.glow(x + (x < 0 ? .18 : -.18), y + 4.4 + (i % 2) * .15, z - .75 + i * .5, .06, .55 - (i % 3) * .1, .3, col); }
    K.beam([31.4, 12.5, 2], [31.4, 17.5, 2], .2, '#7a4a2a', 'wood'); K.beam([31.4, 12.5, 6], [31.4, 17.5, 6], .2, '#7a4a2a', 'wood'); K.box(31.4, 15, 4, .3, .2, 4.6, '#c8a060', 0, 'wood'); K.box(31.3, 16.4, 4.4, .14, 1.4, 2, '#f8ecd0'); for (const [c, o] of [['#e8483a', -.5], ['#3aa0d8', .3], ['#5ac878', .6]]) K.box(31.2, 16.4 + o * .5, 4.4 + o, .06, .4, .4, c);
    // paved runners and rings on the floors
    for (const [x, y, z, r, c] of [[-22, 4, 16, 6, '#ffd27a'], [22, 12, 8, 6.5, '#ffc85a'], [10, 28, -28, 3.4, '#ffd23a'], [0, 12, -6, 3.2, '#ffd890']]) { K.ringD(x, y, z, r, c, 32, .2, .004); K.ringD(x, y, z, r - .5, '#4a2414', 30, .14, .008); }
    for (let i = 0; i < 8; i++) K.decal(10, 28, -28, .3, 6, '#ffd23a', i * PI / 8, .012 + i * .001);
    for (let z = -23; z < -11; z += 1.5) for (let x = -24; x < -12; x += 1.5) if ((Math.round(x + z) / 1.5 | 0) % 2) K.decal(x, 20, z, 1.3, 1.3, '#b87828', 0, .004);
    // inside the spice loft: shelves of jars round the walls, hanging bunches
    K.on(() => { for (const x of [-25, -10.9]) for (let y = 21.6; y < 24; y += 1.1) { const z0 = x < -20 ? -23.5 : -16; if (x > -20) continue; K.box(x, y - .34, -17, .5, .1, 13, '#6a4020', 0, 'wood'); for (let z = z0; z < -11; z += .9) K.box(x, y, z, .4, .55, .4, WARM[Math.abs(z * 7 + y) % 5 | 0], 0, 'plain'); } for (let x = -24; x < -11; x += 1.1) { K.box(x, 22.9, -24.1, .5, .7, .3, ['#8a3a2a', '#5a8a3a', '#c89a2a'][Math.abs(x | 0) % 3], 0, 'leaf'); K.box(x, 23.5, -24.1, .08, .6, .08, '#d8c8a0'); } });
    lantern(-22.5, 25.4, -23, '#ffd27a', 1.3);
    // the root pantry: jars on shelves, roots through the walls
    K.on(() => { for (let z = 1; z < 8; z += 1.1) for (const y of [-4.1, -2.9]) { K.box(-3.7, y - .34, z, .5, .1, 1.05, '#6a4020', 0, 'wood'); K.box(-3.7, y, z, .42, .55, .5, WARM[Math.abs(z * 3 + y) % 5 | 0]); K.box(-3.7, y + .32, z, .3, .1, .34, '#e8d8b0'); } });
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; K.beam([Math.sin(an) * 5.4, -1, 4 + Math.cos(an) * 5.4], [Math.sin(an) * 9, -19, 4 + Math.cos(an) * 9], .7, BARK[i % 3]); }
    K.glow(0, -1.5, 4, .5, .7, .5, '#ffc86a');
    // the ferry below the stage, and reeds of light on the river
    K.mover(9.5, -13, 42, (b, l) => { b.box(0, 0, 0, 3.4, 1, 7, '#7a4a2a', 'wood'); for (const e of [-1, 1]) b.box(e * 1.8, .7, 0, .3, .6, 7, '#9a6a3a', 'wood'); b.box(0, .5, 3.9, 2.4, 1.2, 1, '#9a6a3a', 'wood'); b.box(0, 3, -.6, .24, 5.6, .24, '#5a3a22', 'wood'); b.box(1.1, 3.6, -.6, 2, 3.4, .12, '#d8c8a0', 'cloth'); l.box(0, 1.2, 3.2, .5, .6, .5, '#ffd27a'); },
      (g, t) => { g.position.y = -16.6 + Math.sin(t * .9) * .2; g.rotation.z = Math.sin(t * .7) * .03; });
    for (let i = 0; i < 40; i++) { const x = (hash(i, 1) - .5) * 100, z = (hash(i, 2) - .5) * 100; art.glow(x, -17.9, z, .2 + hash(i) * .2, .06, 1.6, WARM[i % 5]); }
    // baskets' ropes and pulley wheels
    for (const [x, z, top] of [[-28.3, 1.4, 27], [-21.7, 1.4, 27], [18.7, -1.5, 27], [25.3, -1.5, 27]]) { K.beam([x, -4, z], [x, top, z], .1, '#d8b878', 'cloth', 4); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; K.box(x, top + Math.cos(an) * .7, z + Math.sin(an) * .7, .2, .3, .56, '#c89a4a', 0, 'metal', an); } }
    for (const [x0, x1, y, z] of [[-28.3, -21.7, 27.8, 1.4], [18.7, 25.3, 27.8, -1.5]]) K.beam([x0, y, z], [x1, y, z], .4, BARK[0], 'wood');
    art.sparkle(-22, 8, 16, 9, ['#ffd27a'], 3); art.sparkle(22, 16, 8, 9, ['#8affd8'], 3); art.sparkle(0, 20, -8, 12, ['#ffe86a'], 4); art.sparkle(-2, -8, 24, 20, ['#ffd27a'], 4);
  };
  return map;
})();

/* =====================================================================================================
   28. game_ladders: one great mountain of game boards on a felt table. Ladders, a die bounce and a winding
   back path go up; the three snakes are real slides down its flanks.
   ===================================================================================================== */
const game_ladders = (() => {
  const P = ways(plan());
  const G = ground(P, { base: -8, y: 0, skin: 'felt', rock: 'boxside' });
  G.lv(-45, -45, 45, -43.5, 5); G.lv(-45, -43.5, -43.5, 45, 3); G.lv(43.5, -43.5, 45, 45, 3);   // the table's wooden lip
  G.lv(-37.5, -25.5, -22.5, -10.5, 10);              // pipers' rock
  G.lv(-24, 10.5, -4.5, 25.5, 4); G.lv(-15, 4.5, -7.5, 10.5, 4);   // lower squares, and the foot of the first great ladder
  G.up(-4.5, 10.5, 6, 18, 4);                         // the landing under the counting square
  G.lv(10.5, 3, 30, 22.5, 10); G.lv(6, 4.5, 10.5, 18, 10); G.up(6, 18, 12, 28.5, 10);         // serpent ledge, and the foot of the second
  G.lv(-7.5, 4.5, 6, 10.5, 18);                      // the counting square, high between them
  G.lv(-4.5, -1.5, 1.5, 4.5, 18);                    // the narrow cut to the high squares
  G.up(-7.5, -3, -4.5, 4.5, 27); G.up(1.5, -3, 4.5, 4.5, 27);      // two stacked boxes make its door frame
  G.lv(-18, -19.5, 1.5, -1.5, 18); G.lv(-9, -24, -1.5, -19.5, 18); G.up(-19.5, -33, -9, -19.5, 18);  // high squares, and the foot of the last ladder
  G.lv(-9, -33, -1.5, -24, 28);                      // the ninety-ninth square
  G.lv(-1.5, -31.5, 4.5, -27, 28);                   // the last step
  G.up(-1.5, -34.5, 4.5, -31.5, 36); G.up(-1.5, -27, 4.5, -22.5, 36);
  G.lv(4.5, -34.5, 15, -22.5, 28);                   // square one hundred
  G.lv(-6, 18, 6, 28.5, 16);                       // counter jetty
  G.lv(-28.5, 36, -22.5, 42, 12);                    // square seventy-seven
  G.up(16.5, -43.5, 30, -36, 14); G.up(-37.5, -40.5, -28.5, -33, 9); G.up(30, -30, 37.5, -21, 6);   // spare box lids piled behind
  const q = skin => ({ skin });
  G.trail('S-A', [[-30, 0, 29], [-23, 4, 23]], 4.5, q('plank'));
  G.trail('S-P', [[-38, 0, 28], [-41, 5, 14], [-36, 10, -11]], 4.5, q('plank'));
  G.trail('A-B', [[-5, 4, 20], [3, 7, 15.5], [11, 10, 15]], 4.5, q('stone'));
  G.trail('B-X', [[14, 10, 22.2], [14, 13, 29], [11, 13, 32], [5, 16, 26.5]], 4.5, q('stone'));
  G.trail('back', [[-15, 18, -18], [-22, 22, -27], [-16, 26, -35], [-7.5, 28, -31.5]], 4.5, q('spiral'));
  // THE SNAKES: land that carries you down and will not let you walk back up. Each ends in a drop.
  for (const [name, skin, pts] of [['C-A', 'green', [[-17, 18, -4], [-30, 13, -2], [-30.5, 8, 9], [-30.5, 5.5, 15]]],
    ['T-B', 'red', [[14, 28, -27], [24, 23, -30], [24, 18, -16], [22, 14, -4], [22, 12.8, 1.5]]], ['B-H', 'violet', [[28, 10, 11], [40, 5, 6], [37, 0, -4]]]]) {
    G.trail(name, pts, 4.5, { skin, surf: 'slide' }); P.walks[name].kind = 'slide';
  }
  G.lv(19.5, 3, 25.5, 6, 10);                        // (the red snake spits you out here)
  G.cave('H-A', [[27, 0, -10], [12, 0, -12], [2, 0, -4], [-6, 4, 11]], 5, 5.5, { skin: 'plank', rough: .15 });   // the felt passage to the dice cup
  for (const [x0, z0, x1, z1, y, skin] of [[-24, 10.5, -4.5, 25.5, 4, 'low'], [10.5, 3, 30, 22.5, 10, 'serpent'], [-18, -19.5, 1.5, -1.5, 18, 'high'], [4.5, -34.5, 15, -22.5, 28, 'hundred'], [-37.5, -25.5, -22.5, -10.5, 10, 'piper'], [-6, 18, 6, 28.5, 16, 'jetty'], [-7.5, 4.5, 6, 10.5, 18, 'jetty']]) G.paint(x0, z0, x1, z1, y, { skin });
  // THE GREAT LADDERS: broad enough for the whole party abreast, up the sides of the box stacks
  P.climb('L-A', [-7.5, 5.5], [-7.5, 9.5], 4, 18, -PI / 2, 'rock');
  P.climb('L-B', [6, 6], [6, 10], 10, 18, PI / 2, 'rock');
  P.climb('C-T', [-7.5, -24], [-3, -24], 18, 28, 0, 'bone');
  P.pad('die', [-22, 0, 4], [-4.5, 18, 7.5], { kind: 'spring' });
  // the square nobody landed on: its one slide runs uphill while a friend stands on the plate
  P.slide('Q-A', [[-22.6, 12, 38.6], [-8, 4, 24.8]], 3, { skin: 'gold', flip: 'backslide' });
  P.zip('X-S', [-4.4, 16, 25.6], [-30.6, 0, 34.6], { shortcut: true });
  // THE SPINNER: a board game's arrow wheel, big enough to ride
  P.disc(-12, .4, 35, 4.2, { skin: 'spinner', spin: { period: 14 } });

  // solid game pieces standing about
  const counters = [[-38, 0, 35.6, 0], [-21.6, 4, 23.6, 1], [-21.4, 4, 12.4, 2], [27.6, 10, 20.4, 3], [-15.4, 18, -16.4, 0], [-35.8, 10, -13, 1], [3.6, 16, 25.6, 2], [-3.3, 18, -2.8, 0]];
  for (const [x, y, z] of counters) P.bump(x, y, z, 1.6, 1);
  P.bump(-34, 10, -22, 4, 4);                                          // the shed-sized die
  P.bump(-28.2, 10, -23, 1.6, 3);                                      // sand timer
  for (const [x, z] of [[-35, -16], [-34.6, -18]]) P.bump(x, 10, z, .9, 1.6);

  P.bump(34.6, 0, -12.4, 1.1, 1.2);
  P.bump(-36.6, 10, -11.4, .3, 3);
  const sites = {
    a: site(-14, 4, 18, 18, 14), b: site(20, 10, 14, 18, 16), c: site(-8, 18, -10, 18, 16), top: site(10, 28, -28, 9, 9),
    lm: site(10, 28, -31.5, 3, 3), hide: site(32, 0, -10, 8, 8), npc: site(-31, 0, 30, 2, 2), s0: site(14, 10, 21.8, 1, 1), s1: site(4.8, 16, 26, 1, 1)
  };
  const map = {
    id: 'game_ladders', name: 'Mount Ladders', line: 'Up the ladders. Do not ask what the snakes are for.', cast: 'toybox', arriveName: 'The leaning ladder and the blinking snake', homeHint: 'Walk between ladder and snake',
    theme: { sky: ['#241a58', '#f2a86a'], fog: [52, 150], sun: '#ffe2b0', light: [1, .93, .82], air: ['#ffe08a', '#9aff8a', '#ff8a7a'], abyss: { type: 'dark', colors: ['#0c3426', '#12503a', '#46b478'] } },
    floorY: -18, feel: 'wacky', land: G.land,
    palette: { top: '#e8dcc0', side: '#a8784a', under: '#5c3e24', trim: '#fff0c8', pattern: 'wood' },
    skins: {
      felt: { top: '#2e8a5a', side: '#1a5436', under: '#0c2c1c', trim: '#f4e8cc', pattern: 'cloth' },
      boxside: { top: '#b88a58', side: '#8a5a9a', under: '#3a2448', trim: '#ffe08a', pattern: 'wood' },
      one: { top: '#f0e4c4', side: '#c83a3a', under: '#701c24', trim: '#fff6d8', pattern: 'wood' },
      low: { top: '#f4e8c8', side: '#2e7ab8', under: '#1a3e68', trim: '#ffd23a', pattern: 'wood' },
      serpent: { top: '#d8ecc0', side: '#3a9a4a', under: '#1c5226', trim: '#ffd23a', pattern: 'wood' },
      high: { top: '#f8ddc8', side: '#c8503a', under: '#6c2418', trim: '#ffd23a', pattern: 'wood' },
      hundred: { top: '#ffd85a', side: '#c88a18', under: '#70480a', trim: '#fffadc', pattern: 'plain' },
      piper: { top: '#c8c0d8', side: '#6a5a8a', under: '#3a2e54', trim: '#f0e8ff', pattern: 'stone' },
      spinner: { top: '#f4e8c8', side: '#a81c28', under: '#500c14', trim: '#ffd23a', pattern: 'wood' },
      jetty: { top: '#e8d0a0', side: '#8a5a2a', under: '#4a2e14', trim: '#ff8a5a', pattern: 'wood' },
      cup: { top: '#7a2a38', side: '#5a1a28', under: '#300c14', trim: '#ffd23a', pattern: 'cloth', wall: '#8a4a28', roof: '#6a3018' },
      plank: { top: '#d0985a', side: '#8a5a30', under: '#4e3018', trim: '#ffe0a0', pattern: 'wood' },
      stone: { top: '#c8b8a0', side: '#8a7458', under: '#4c3c2a', trim: '#f4e8cc', pattern: 'stone' },
      spiral: { top: '#a888d0', side: '#6a4a98', under: '#3c2860', trim: '#ffe08a', pattern: 'stone' },
      green: { top: '#4ab84a', side: '#2a7a34', under: '#16461c', trim: '#d8ff6a', pattern: 'cloth' },
      red: { top: '#e05040', side: '#9a2a24', under: '#58120e', trim: '#ffd23a', pattern: 'cloth' },
      violet: { top: '#9a5ac8', side: '#64308a', under: '#381650', trim: '#ff9ae0', pattern: 'cloth' },
      gold: { top: '#f0b828', side: '#a87408', under: '#604000', trim: '#fff2a0', pattern: 'cloth' }
    },
    pieces: P.pieces, walks: P.walks,
    start: [-34, 0, 33], exit: [0, 16, 25],
    checkpoints: [[-34, 0, 33], [-14, 4, 18], [20, 10, 14], [-8, 18, -10], [10, 28, -28], [0, 16, 25], [-30, 10, -18], [32, 0, -10], [-1.5, 18, 7.5], [-6, 28, -29]],
    sites, graph: 'a|b > c > top',
    flags: ['backslide'],
    switches: [{ flag: 'backslide', k: 'plate', at: [-7.5, 4, 22.4], mode: 'hold' }],
    gates: [{ id: 'g1', x: -1.5, y: 18, z: 1.5, w: 6, yaw: 0, needs: ['a', 'b'], any: true }, { id: 'g2', x: 1.5, y: 28, z: -29.25, w: 4.5, yaw: PI / 2, needs: ['c'] },
      // across the green snake: its rider would otherwise roll all the way up it, round g1
      { id: 'g3', x: -26.5, y: 14.3, z: -2.55, w: 8.4, yaw: -1.42, needs: ['a', 'b'], any: true }],
    zones: [{ x: 10, y: 28, z: -28, r: 6, yaw: 0, pitch: .4, dist: 9.4 }, { x: -1.5, y: 18, z: 7.5, w: 12, d: 7, h: 6, yaw: 0, pitch: .5, dist: 8.6 }, { x: -34, y: 0, z: 32, r: 5, yaw: -.5, pitch: .5, dist: 8.6 }],
    secrets: [[-26, 12, 40], [29, 0, -13], [-36.6, 10, -23.6]],
    nooks: [[-25.5, 12, 37.6], [33.4, 0, -12.8], [-37.4, 0, 27.8], [-37, 10, -23], [-33, 9, -36], [34, 6, -26]],
    chests: [[-25.5, 12, 37.6], [33.4, 0, -12.8], [-37.4, 0, 27.8], [13.8, 28, -24.6]],
    props: ['a shed-sized die', 'chalk number tiles', 'snake pipes', 'giant counters', 'a sand timer'],
    mechanic: { id: 'chutes', family: 'downhill' },
    find: { id: 'lost_square', name: 'The Square Nobody Landed On', at: [-25, 12, 39], r: 2.2, v: 'BEAT', p: { at: { x: -25, y: 12, z: 39 }, hits: 4, act: 'roll' } }
  };
  finish(map, [-34, 0, 36.4, PI], [0, 16, 27.4, PI]);

  map.art = art => {
    const K = painter(map, art), R = art.R;
    const SQ = ['#e8483a', '#f8ecd0', '#2e8ac8', '#ffc828', '#3aa85a', '#f8ecd0'];
    // seven-segment digits lying flat: chalk numbers
    const SEG = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
    const digit = (x, y, z, n, s, col, up = .012) => {
      const bar = { a: [0, -1, 1, 0], b: [.5, -.5, 0, 1], c: [.5, .5, 0, 1], d: [0, 1, 1, 0], e: [-.5, .5, 0, 1], f: [-.5, -.5, 0, 1], g: [0, 0, 1, 0] };
      for (const k of SEG[n]) { const [ox, oz, h] = bar[k]; K.decal(x + ox * s, y, z + oz * s, h ? s * 1.15 : s * .24, h ? s * .24 : s * 1.15, col, 0, up + (h ? .002 : 0)); }
    };
    const number = (x, y, z, n, s, col) => { const d = String(n).split(''); d.forEach((c, i) => digit(x + (i - (d.length - 1) / 2) * s * 1.8, y, z, +c, s, col, .03)); };
    // checker squares over a floor, some numbered
    const board = (x, y, z, w, d, tile, first) => {
      const nx = Math.round(w / tile), nz = Math.round(d / tile), tw = w / nx, td = d / nz;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const cx = x - w / 2 + (i + .5) * tw, cz = z - d / 2 + (j + .5) * td, c = SQ[(i + j * 3) % 6];
        if ((i + j) % 2) K.decal(cx, y, cz, tw - .2, td - .2, c, 0, .004);
        const n = first + (nz - 1 - j) * nx + ((nz - 1 - j) % 2 ? nx - 1 - i : i);
        if ((i + j) % 2 === 0) number(cx, y, cz, n, .46, '#8a5a3a');
      }
    };
    board(-14, 4, 18, 17.4, 13.4, 3.4, 4); board(20, 10, 14, 17.4, 15.4, 3.5, 31); board(-8, 18, -10, 17.4, 15.4, 3.5, 62); board(-34, 0, 32, 9.4, 9.4, 3.1, 1); board(-30, 10, -18, 13.4, 13.4, 3.4, 16);
    number(10, 28, -28, 100, 1.1, '#a81c28'); K.ringD(10, 28, -28, 3.8, '#a81c28', 28, .3, .01);
    number(-25, 12, 39, 77, .8, '#701c24');
    // THE MOUNTAIN's faces are painted like the sides of stacked game boxes
    const bands = (x0, x1, z, y0, y1, seed, skip) => {
      for (let y = y0 + .2, j = 0; y + 1.5 <= y1; y += 2.6, j++) for (let x = x0, i = 0; x + 2.9 <= x1 + .01; x += 3, i++) {
        if (skip?.(x + 1.5, y)) continue;
        art.box(x + 1.5, y + .7, z + .05, 2.8, 1.4, .08, SQ[(seed + i + j * 2) % 6], 'wood');
        if ((i + j) % 3 === 0) art.box(x + 1.5, y + .7, z + .11, .5, .5, .06, '#fff6d8', 'plain', 0, 0, PI / 4);
      }
    };
    bands(-24, -4.5, 25.5, 0, 4, 0); bands(10.5, 30, 22.5, 0, 10, 2, x => Math.abs(x - 14) < 4); bands(-18, -6, -1.5, 0, 18, 3);
    bands(-37.5, -22.5, -10.5, 0, 10, 1); bands(-6, 6, 28.5, 0, 16, 5); bands(4.5, 15, -22.5, 0, 28, 4); bands(-6, 6, 10.5, 0, 18, 1); bands(-9, -1.5, -33.05, 0, 0, 0);
    bands(-7.5, -4.5, 4.5, 18, 27, 2); bands(1.5, 4.5, 4.5, 18, 27, 4); bands(-1.5, 4.5, -22.5, 0, 36, 3);
    // THE PEAK and THE GREAT SNAKE coiled three times round it
    const px = 10, pz = -29;
    for (let y = 29, i = 9; y < 29; y += 3.2, i++) { const r = 6.2 - i * .28; K.drum(px, y, pz, Math.min(27.3, y + 3.15), Math.max(2.6, r), i % 2 ? '#8a6ab8' : '#6a4a98', 'stone', i * .26); if (y + 2.9 < 27.2) K.drum(px, y + 2.9, pz, Math.min(27.35, y + 3.2), Math.max(2.9, r + .35), '#ffe08a', 'stone', i * .26); }
    const coil = u => { const a = u * TAU * 3 + 2.2, r = 9.2 - u * 3.6; return [px + Math.sin(a) * r, 1 + u * 26.5, pz + Math.cos(a) * r]; };
    for (let i = 0; i < 150; i++) {
      const u = i / 150, p = coil(u), q = coil((i + 1) / 150), t = .9 + Math.min(1, u * 5) * 1.15;
      K.beam(p, q, t, i % 6 < 3 ? '#2ea85a' : '#1e8a48', 'cloth', 8);
      if (i % 6 === 0) K.ball(q[0], q[1], q[2], t * .62, '#ffd23a', 'cloth');
    }
    // its head rears up beside the summit and looks in
    const neck = [coil(1), [17.5, 30, -33], [18.5, 33.5, -33], [17, 36, -32]];
    for (let i = 0; i < 3; i++) K.beam(neck[i], neck[i + 1], 2.2 - i * .1, i % 2 ? '#1e8a48' : '#2ea85a', 'cloth', 1.6);
    K.mover(16.4, 36.8, -31.6, (b, l) => {
      b.box(0, 0, .6, 3.6, 2.2, 4, '#2ea85a', 'cloth'); b.box(0, -.9, 1.2, 3, .5, 3.4, '#d8e86a', 'cloth'); b.box(0, 1.2, .2, 2.6, .5, 2.4, '#1e8a48', 'cloth');
      for (const e of [-1, 1]) { b.box(e * 1.3, 1, 2, 1.1, 1.1, .9, '#1e8a48'); l.box(e * 1.3, 1.05, 2.48, .75, .75, .08, '#ffe23a'); l.box(e * 1.3, 1.05, 2.54, .18, .66, .04, '#1a0a08'); b.box(e * .5, .35, 2.62, .24, .2, .06, '#0e3a1e'); }
    }, (g, t) => { g.position.y = 36.8 + Math.sin(t * .8) * .3; g.rotation.y = -.55 + Math.sin(t * .35) * .3; });
    K.mover(16.4, 35.9, -31.6, (b) => { b.box(0, 0, 2.8, .4, .12, 1.8, '#ff3a5a'); for (const e of [-1, 1]) b.box(e * .36, 0, 4, .24, .1, .9, '#ff3a5a', 'plain', 0, e * .4, 0); }, (g, t) => { g.rotation.y = -.55 + Math.sin(t * .35) * .3; g.visible = (t % 2.6) < .7; g.position.y = 35.9 + Math.sin(t * .8) * .3; });
    art.sparkle(10, 33, -28, 5, ['#ffe08a', '#ffffff'], 6);
    // the slides dressed as snakes: a head at the top, scales down the back, fat coils along the sides, a rattle tail
    const snake = (pts, body, belly, spot, wide = 2.6, lift = .12) => {
      const headAt = pts[0], tail = pts[pts.length - 1];
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), sx = dz / L, sz = -dx / L, n = Math.round(L / 1.3), pitch = -Math.atan2(b[1] - a[1], L);
        for (let k = 0; k < n; k++) {
          const u = (k + .5) / n, x = a[0] + dx * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + dz * u;
          if (k % 2 === 0) for (const r of [PI / 4, -PI / 4]) art.box(x, y + .04 + (r > 0 ? .002 : 0), z, .85, .016, .85, spot, 'plain', pitch, yaw + r, 0);
          art.glow(x + dx / L * .42, y + .055, z + dz / L * .42, .5, .016, .12, belly, pitch, yaw, 0);
          for (const e of [-1, 1]) K.box(x + sx * e * wide, y + lift, z + sz * e * wide, .75, .75, L / n + .3, k % 2 ? body : belly, yaw, 'cloth', pitch);
          if (wide > 2) art.box(x, y + .022 + (k % 2) * .002, z, 4.1, .02, L / n / Math.cos(pitch) + .06, k % 4 < 2 ? body : tone(body, 1.28), 'cloth', pitch, yaw, 0);
          if (wide < 2) K.box(x, y - 1.05, z, 2.4, .7, L / n + .3, body, yaw, 'cloth', pitch);
        }
      }
      const a = pts[0], b = pts[1], d = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / d, uz = (b[2] - a[2]) / d, yaw = Math.atan2(ux, uz);
      for (const e of [-1, 1]) {                        // two great heads of jaw either side of the mouth you slide into
        const hx = headAt[0] + uz * e * 2.6, hz = headAt[2] - ux * e * 2.6;
        if (K.box(hx, headAt[1] + .9, hz, 1.2, 2, 1.8, body, yaw, 'cloth')) { art.glow(hx - ux * .92, headAt[1] + 1.4, hz - uz * .92, .6, .6, .08, '#ffe23a', 0, yaw, 0); art.glow(hx - ux * .98, headAt[1] + 1.4, hz - uz * .98, .14, .52, .04, '#1a0a08', 0, yaw, 0); art.box(hx - uz * e * .5, headAt[1] + .1, hz + ux * e * .5, .26, .8, .26, '#fff8e8', 'bone', 0, yaw, 0); }
      }
      for (let k = 0; k < 4; k++) K.box(tail[0] + (k % 2 ? .25 : -.25), tail[1] - 1.5 - k * .6, tail[2], 1 - k * .2, .55, 1 - k * .2, k % 2 ? '#e8c85a' : body, k * .5, 'cloth');
    };
    snake(map.walks['C-A'].pts, '#2a8a34', '#d8ff6a', '#1c6a2a');
    snake(map.walks['T-B'].pts, '#b8342a', '#ffd23a', '#8a1c1a');
    snake(map.walks['B-H'].pts, '#7a3aa8', '#ff9ae0', '#4a1c70');
    snake(map.walks['Q-A'].pts, '#c88a08', '#fff2a0', '#9a6400', 1.92, -.42);
    // lamps in the passages through the mountain
    for (const [x, y, z] of [[20, 4.4, -11], [12, 4.4, -12], [3, 4.6, -5], [-2, 6.4, 4]]) { art.glow(x, y, z, .5, .4, .5, '#ffe08a', 0, PI / 4, 0); art.box(x, y + .3, z, .24, .3, .24, '#8a5a30', 'wood'); }
    // snake pipes: the pipers' stumps and their pipes
    K.on(() => { for (const [x, z] of [[-35, -16], [-34.6, -18]]) { K.drum(x, 10, z, 11.2, .42, '#8a5a30', 'bark'); K.box(x, 11.9, z, .22, 1.4, .22, '#e8c878', 0, 'wood', .25); K.box(x + .05, 12.62, z + .18, .44, .3, .44, '#c8483a'); } });
    // giant counters
    K.on(() => counters.forEach(([x, y, z, c]) => { const col = ['#e8483a', '#2e8ac8', '#ffc828', '#3aa85a'][c]; K.drum(x, y, z, y + .45, .82, col, 'plain'); K.drum(x, y + .45, z, y + .9, .72, tone(col, 1.2), 'plain', .2); K.drum(x, y + .9, z, y + 1.02, .4, '#fff6d8', 'plain'); }));
    // THE DIE, as big as a shed
    K.on(() => {
      K.box(-34, 12, -22, 3.9, 3.9, 3.9, '#fff6e4', 0, 'plain');
      const pip = (x, y, z, w, h, d) => K.box(x, y, z, w, h, d, '#a81c28');
      for (const [a, b] of [[-1, -1], [1, 1], [0, 0], [-1, 1], [1, -1]]) pip(-34 + a * 1.1, 13.98, -22 + b * 1.1, .6, .08, .6);
      for (const [a, b] of [[-1, -1], [0, 0], [1, 1]]) pip(-34 + a * 1.1, 12 + b * 1.1, -20.02, .6, .6, .08);
      for (const [a, b] of [[-1, -1], [1, 1]]) pip(-32.02, 12 + b * 1.1, -22 + a * 1.1, .08, .6, .6);
    });
    // the sand timer
    K.on(() => { const x = -28.2, z = -23; K.drum(x, 10, z, 10.3, .9, '#8a5a30', 'wood'); K.drum(x, 12.7, z, 13, .9, '#8a5a30', 'wood'); for (const e of [-1, 1]) K.box(x + e * .78, 11.5, z, .14, 2.4, .14, '#c8904a', 0, 'wood'); K.box(x, 10.62, z, 1, .6, 1, '#e8c060', 0, 'sand'); K.box(x, 11.1, z, .5, .4, .5, '#e8c060', 0, 'sand'); K.glow(x, 11.55, z, .1, .6, .1, '#ffe08a'); K.box(x, 12.2, z, .76, .3, .76, '#e8c060', 0, 'sand'); });
    // the dice cup: stitched rim, a die abandoned inside, little lamps
    K.on(() => { K.box(34.6, .6, -12.4, 1.1, 1.1, 1.1, '#fff6e4', .5); K.box(34.6, 1.19, -12.4, .24, .08, .24, '#a81c28', .5); });
    for (let i = 0; i < 16; i++) { const an = i / 16 * TAU; K.box(32 + Math.sin(an) * 5.4, 5.6, -10 + Math.cos(an) * 5.4, 2.1, .5, .5, i % 2 ? '#ffd23a' : '#a85a28', an, 'cloth'); }
    art.fire(29, 2.6, -13.2, ['#ffb02e'], .8); art.fire(35, 2.6, -7, ['#ffb02e'], .8);
    // giant ladders leaning on the mountain
    const big = (p, q, w, col) => {
      const dx = q[0] - p[0], dz = q[2] - p[2], L = Math.hypot(dx, dz) || 1, sx = dz / L * w / 2, sz = -dx / L * w / 2;
      for (const e of [-1, 1]) K.beam([p[0] + sx * e, p[1], p[2] + sz * e], [q[0] + sx * e, q[1], q[2] + sz * e], .7, col, 'wood', 3);
      const n = Math.floor(Math.hypot(dx, q[1] - p[1], dz) / 1.6);
      for (let i = 1; i < n; i++) K.box(p[0] + dx * i / n, p[1] + (q[1] - p[1]) * i / n, p[2] + dz * i / n, w, .34, .34, i % 2 ? '#e8b868' : '#d09848', Math.atan2(sz, sx) * -1, 'wood');
    };
    // the great ladders themselves: rails far above the top, fat rungs
    const tall = (ax, az, bx, bz, y0, y1, nx, nz) => {
      for (const [x, z] of [[ax, az], [bx, bz]]) for (let y = y0; y < y1 + 3; y += 2.6) K.on(() => K.box(x + nx * .34, Math.min(y + 1.3, y1 + 3.2), z + nz * .34, .46, 2.6, .46, Math.round(y) % 2 ? '#a86a30' : '#c88a48', 0, 'wood'));
      for (let y = y0 + .8; y < y1; y += 1.1) K.on(() => K.box((ax + bx) / 2 + nx * .3, y, (az + bz) / 2 + nz * .3, Math.abs(bx - ax) + .24, .24, Math.abs(bz - az) + .24, '#e8b868', 0, 'wood'));
      for (const [x, z] of [[ax, az], [bx, bz]]) K.on(() => K.glow(x + nx * .34, y1 + 3.4, z + nz * .34, .5, .5, .5, '#ffe08a', PI / 4));
    };
    tall(-7.5, 5.2, -7.5, 9.8, 4, 18, -1, 0); tall(6, 5.8, 6, 10.2, 10, 18, 1, 0); tall(-7.8, -24, -2.8, -24, 18, 28, 0, 1);
    // the spinner's face turns with it: six coloured wedges and a great arrow
    K.mover(-12, .41, 35, (b, l) => {
      for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; for (let r = .8; r < 3.8; r += .72) b.box(Math.sin(an) * r, .004 * i, Math.cos(an) * r, r * .9, .02, .74, SQ[i % 5], 'plain', 0, an, 0); l.box(Math.sin(an + PI / 6) * 3.9, .06, Math.cos(an + PI / 6) * 3.9, .3, .1, .3, '#fff6d8'); }
      b.box(0, .2, .9, .4, .12, 3.6, '#3a2448'); l.box(0, .2, 3, .9, .14, .9, '#ff3a5a', 'plain', 0, PI / 4, 0); b.box(0, .3, 0, .9, .4, .9, '#ffd23a', 'metal');
    }, (g, t) => { g.rotation.y = TAU * ((t / 14) % 1); });
    // above it all another board hangs upside down, its pieces still standing on it
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) art.far(-39 + i * 4.6, 37, -34 + j * 4.6, 4.5, .8, 4.5, SQ[(i + j) % 2 ? 1 : (i + j * 3) % 5], 'wood', 0, 0, 0);
    for (const [x, z, c, k] of [[-34, -29, 0, 1], [-25, -34, 2, 0], [-20, -25, 3, 1], [-39, -20, 4, 0], [-29, -22, 0, 0]]) { const col = SQ[c]; art.far(x, 36.1, z, 2.4, 1, 2.4, col, 'plain', 0, 0, 0); art.far(x, 34.6, z, 1.3, 2.2, 1.3, col, 'plain', 0, 0, 0); art.far(x, 33, z, 1.9, 1.2, 1.9, col, 'plain', 0, PI / 4 * k, 0); if (k) art.far(x, 31.9, z, .9, 1, .9, '#fff6d8', 'plain', 0, PI / 4, 0); }
    // and two dice that never stop falling
    for (const [x, y, z, s2, sp] of [[-44, 24, 12, 3.4, .5], [42, 30, -12, 4.2, -.35]]) K.mover(x, y, z, (b) => { b.box(0, 0, 0, s2, s2, s2, '#fff6e4'); for (const [a, c] of [[-1, -1], [0, 0], [1, 1]]) { b.box(a * s2 * .28, c * s2 * .28, s2 / 2 + .02, s2 * .16, s2 * .16, .06, '#a81c28'); b.box(a * s2 * .28, s2 / 2 + .02, c * s2 * .28, s2 * .16, .06, s2 * .16, '#a81c28'); b.box(s2 / 2 + .02, a * s2 * .28, c * s2 * .28, .06, s2 * .16, s2 * .16, '#a81c28'); } }, (g, t) => { g.rotation.set(t * sp, t * sp * .7, t * sp * .3); g.position.y = y + Math.sin(t * .4 + x) * 2; });
    big([-44, 0, -2], [-38, 11, -12], 3.4, '#a86a30'); big([39, 0, -34], [31, 14, -38], 3.4, '#a86a30'); big([-16, 0, -44], [-9, 9.5, -31], 3, '#8a5424');
    big([37, 0, 27], [30.8, 10, 19], 3, '#a86a30');
    // the way in: a ladder and a snake stood by square one
    big([-40, 0, 40], [-39.4, 7, 37], 1.6, '#a86a30');
    // flags and bunting up the climb
    for (const [x, y, z, c] of [[-22.6, 4, 11.4, '#ffd23a'], [28.6, 10, 6.4, '#e8483a'], [-16.6, 18, -17.6, '#2e8ac8'], [14.6, 28, -32.6, '#e8483a'], [-36.6, 10, -11.4, '#3aa85a']]) K.on(() => { K.box(x, y + 1.6, z, .14, 3.2, .14, '#e8e0d0', 0, 'wood'); K.box(x + .6, y + 2.8, z, 1.1, .7, .06, c, 0, 'cloth'); });
    for (const [p, q] of [[[-38.8, 6, 27], [-23, 9, 11]], [[29, 15, 6], [15, 33, -23]]]) for (const [i, pt] of K.cord(p, q, '#e8e0d0', 1.6, .08, 1.7).entries()) K.box(pt[0], pt[1] - .4, pt[2], .55, .6, .06, SQ[i % 5], Math.atan2(q[2] - p[2], q[0] - p[0]) * -1, 'cloth');
    // spare pieces tumbled far below on the felt, and the edge of the table
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + .3, r = 52 + hash(i) * 20, x = Math.sin(a) * r, z = Math.cos(a) * r, s = 3 + hash(i, 2) * 5; if (i % 2) art.far(x, -8 + s / 2, z, s, s, s, SQ[i % 5], 'plain', 0, hash(i, 3) * 3, 0); else { art.far(x, -6, z, s, 3, s, SQ[(i / 2) % 5 | 0], 'plain', 0, 0, 0); art.far(x, -2.5, z, s * .5, 5, s * .5, SQ[(i / 2) % 5 | 0], 'plain', 0, .4, 0); art.far(x, 1.5, z, s * .8, 3, s * .8, SQ[(i / 2) % 5 | 0], 'plain', 0, 0, 0); } }
  };
  return map;
})();

/* =====================================================================================================
   38. library: a closed library. Aisles in shelf canyons, tunnels through drifts of books, a binding cellar
   under the floor, galleries cut at two heights, and boards that squeak loud enough to wake the lamps.
   ===================================================================================================== */
const library = (() => {
  const P = ways(plan());
  const G = ground(P, { base: -12, y: 0, skin: 'aisle', rock: 'bound' });
  // the walls of the great room
  G.lv(-45, -45, -42, 30, 28); G.lv(42, -45, 45, 30, 25); G.lv(-45, -45, 45, -43.5, 30); G.lv(-45, 30, -42, 45, 8); G.lv(42, 30, 45, 45, 8);
  G.lv(16.5, -3, 31.5, 15, 8);                        // east gallery
  G.lv(-31.5, -22.5, -16.5, -4.5, 16);                // west gallery
  G.lv(-3, -36, 12, -24, 24);                         // under the reading dome
  G.lv(-1.5, -15, 9, -4.5, 8);                        // map room
  G.lv(25.5, -37.5, 36, -27, 16);                     // the restricted gate
  G.lv(1.5, -42, 6, -36, 24);                         // the nook behind the great book
  G.lv(-40.5, -21, -31.5, -16.5, 16);                 // the shelf the matching spines guard
  G.lv(31.5, 3, 39, 9, 8);                            // the shelf behind the shuffling one
  // THE TWO DOORS. A reading landing before the west gallery, one before the dome, each with a doorway between stacks
  G.lv(-12, -15, -4.5, -7.5, 16); G.lv(-16.5, -13.5, -12, -9, 16);
  G.up(-16.5, -16.5, -12, -13.5, 23); G.up(-16.5, -9, -12, -6, 23);
  G.lv(-15, -34.5, -6, -27, 24); G.lv(-6, -33, -3, -28.5, 24);
  G.up(-6, -36, -3, -33, 32); G.up(-6, -28.5, -3, -24, 32);
  G.lv(-19.5, -27, -9, -22.5, 16); G.up(-19.5, -34.5, -15, -27, 16);  // a shelf-top off the west gallery, under the dome landing
  // shelf canyons standing on the floor, and drifts of books with tunnels through them
  G.lv(-33, 3, -30, 22.5, 9); G.lv(10.5, 16.5, 13.5, 25.5, 9); G.lv(-9, -4.5, -6, 4.5, 6);
  G.up(-36, 24, -24, 36, 6); G.up(27, 22.5, 37.5, 33, 6);
  G.up(-7.5, 19.5, -3, 25.5, 7);                       // a fallen stack in the hall
  G.cave('drift-w', [[-37.5, 0, 30], [-22.5, 0, 30]], 4.5, 4);
  G.cave('drift-e', [[25.5, 0, 27], [39, 0, 27]], 4.5, 4);
  const q = { skin: 'books' };
  G.trail('S-B', [[5, 0, 35], [20, 4, 31], [24, 8, 15]], 4.5, q);
  G.trail('A-M', [[-8.5, 0, 11], [-9.5, 4, 2], [-1, 8, -3]], 4.5, q);
  G.trail('B-X', [[29, 8, -3], [34.6, 12, -9.6], [31, 16, -27]], 4.5, q);
  G.trail('C-T', [[-21, 16, -21], [-21, 20, -31], [-19.5, 20, -34.5], [-11, 24, -32]], 4.5, { skin: 'spiral' });
  // the binding cellar, its tunnel from the cookery aisles, and the ladder shaft
  G.hole(0, -4.5, 9, 9, -8, 6.5);                   // (no slot between the cellar wall and the pit)
  G.hole(1.5, -4.5, 6, -1.5, -8, 9.5);
  G.cave('A-H', [[-11, 0, 18], [-2, -4, 15.5], [4, -8, 7]], 4.5, 4.5);
  for (const [x0, z0, x1, z1, y, skin] of [[16.5, -3, 31.5, 15, 8, 'east'], [-31.5, -22.5, -16.5, -4.5, 16, 'west'], [-1.5, -15, 9, -4.5, 8, 'map'], [-19.5, 4.5, -10.5, 24, 0, 'cookery'], [-12, -15, -4.5, -7.5, 16, 'ledge']]) G.paint(x0, z0, x1, z1, y, { skin });
  // the ceilings: ribbed vaults close over the aisles and galleries
  G.roof(-30, 6, -15, 22.5, 9, 1.5, 'ribs'); G.roof(16.5, -3, 31.5, 15, 16, 1.5, 'ribs'); G.roof(-31.5, -22.5, -19.5, -6, 23.5, 1.5, 'ribs');
  G.roof(-1.5, -15, 9, -4.5, 15, 1.5, 'ribs'); G.roof(-12, 28.5, 4.5, 45, 9, 1.5, 'ribs');
  P.room(4, 24, -30, 14, 12, { h: 5, floor: false, roof: 'dome', skin: 'dome', doors: [
    { side: 'w', at: -1, w: 3.6 }, { side: 'e', at: 0, w: 3.6 }, { side: 'n', at: 0, w: 2.4, h: 2.8 }] });   // T reading dome, with a little back door behind the great book
  P.room(4, -8, 2, 9, 13, { h: 4, walls: 'sew', floor: false, skin: 'cellar', doors: [{ side: 's', at: 0, w: 3.6 }] });   // H binding cellar
  P.br('B-M', [17.2, 8, -1], [8.8, 8, -8], 3, { skin: 'ladderway', sag: .2, look: 'plank' });
  // ways up: climb the shelves, ride the page draught, or knock the books loose into steps
  P.climb('A-C', [-11.8, -7.5], [-9, -7.5], 0, 16, 0, 'cloth').shortcut = true;
  P.lad('H-M', 4, -4.5, -8, 8, 0);
  P.pad('page', [11.5, 0, 7], [19.5, 8, 6], { kind: 'gust' });
  P.disc(1, 12, 9, 2.6, { skin: 'ladderway' });                    // the hanging lamp platform
  P.br('B-mid', [17.2, 8, 11.4], [3.4, 12, 9.4], 2.6, { skin: 'ladderway', sag: .4, look: 'rope' });
  P.br('mid-C', [-1.2, 12, 7], [-6.2, 16, -7.8], 2.6, { skin: 'ladderway', sag: .3, look: 'rope' });
  for (let i = 0; i < 8; i++) P.block(-3.1, 11, -4.6 - i * 1.5, 3, 10 + i, 1.5, { id: 'loose' + i, top: true, open: true, skin: i % 2 ? 'books' : 'spiral', when: { flag: 'tumble', to: [0, -12, 0], secs: 1.2 + i * .12 } });
  P.walks['M-F'] = { kind: 'walk', pts: [[0, 8, -4.6], ...Array.from({ length: 8 }, (_, i) => [-3.2, 9 + i, -4.6 - i * 1.5]), [-6, 16, -13]] };
  P.climb('C-T2', [-14, -27], [-10, -27], 16, 24, 0, 'rock');
  P.zip('T-X', [5, 24, -40], [28, 16, -34], { shortcut: true });
  P.zip('C-S', [-18, 16, -5.5], [-8, 0, 34], { shortcut: true });
  // a shelf only the shuffle opens
  P.block(32.6, 8, 6, 3.6, 2.6, .8, { skin: 'spines', yaw: PI / 2, when: { flag: 'shuffle', to: [0, 0, -5.6], secs: 1.6 } });

  // shelves: walls you bump into; some slide when the lamps wake
  const shelves = [[-6.4, 0, 29, 6, 0], [-14.6, 0, 26.6, 5, 0], [-27.6, 0, 12.6, 6, 1], [-27.6, 0, 20.4, 4, 1], [-10, 0, 9.2, 5, 1], [-26, 0, 6.4, 3, 0], [18.4, 8, 13.4, 3.4, 0], [-2.5, 0, 10, 4.5, 1], [3.5, 0, 6.4, 4.5, 1], [27.2, 8, -.6, 4.5, 0], [30.2, 8, -.4, 4, 1], [-30.8, 16, -9, 5, 1], [-20, 16, -6.2, 3.4, 0]];
  for (const [x, y, z, len, turn] of shelves) P.bump(x, y, z, turn ? .9 : len, 2.6, turn ? len : .9);
  const sliding = [[-16.5, 0, 31.4, 3.4, .9, [5.2, 0, 0], false], [-10.2, 0, 24.4, .9, 3, [0, 0, 4.4], false], [-12, 0, 21.4, 3.6, .9, [4, 0, 0], true]];
  for (const [x, y, z, w, d, to, not] of sliding) P.block(x, y, z, w, 2.4, d, { skin: 'spines', when: { flag: 'shuffle', to, secs: 1.6, not } });
  // squeaky boards
  const squeaks = [[-7, 0, 26, 4, 3], [-15, 0, 29.4, 3, 4], [-19, 0, 6.6, 4, 2.6], [-26.6, 0, 16.6, 2.6, 5], [20, 8, 13, 5, 2.4], [-30, 16, -14, 2.6, 6]];
  for (const [x, y, z, w, d] of squeaks) P.deck(x, y + .02, z, w, d, { surf: 'squeak', hide: true });

  P.bump(4, 0, 38.2, 1.7, 1.5, 3);
  for (const [x, y, z] of [[-28.3, 0, 22.4], [30.6, 8, 14.4], [-17.8, 0, 32.4]]) P.bump(x, y, z, 1, 3);                               // the returns desk
  for (const [x, y, z] of [[-28.2, 0, 8], [29.6, 8, 14.2], [-31, 16, -6.4]]) P.bump(x, y, z, 1.4, 1.1);
  for (const [x, z] of [[-1.8, -34.8], [9.8, -34.8], [-1.8, -25.2], [9.8, -25.2]]) P.bump(x, 24, z, .5, 2);
  for (const z of [-35.6, -28.4]) P.bump(34.6, 16, z, .8, 3.4, 2);      // the restricted rails
  const sites = {
    a: site(-19, 0, 14, 16, 14), b: site(23, 8, 6, 14, 16), c: site(-24, 16, -14, 15, 16), top: site(4, 24, -30, 9, 9),
    lm: site(4, 24, -34, 3, 3), hide: site(4, -8, 2, 8, 8), npc: site(3.4, 0, 33.6, 2, 2), s0: site(17.2, 8, 11.4, 1, 1), s1: site(-16.2, 16, -9, 1, 1)
  };
  const map = {
    id: 'library', name: 'The Library That Bites', line: 'The cookery shelf ran away. Tread softly on the boards.', cast: 'library', arriveName: 'The standing open book', homeHint: 'Walk into the pages',
    theme: { sky: ['#0b0620', '#33215c'], fog: [44, 128], sun: '#ffe0b8', light: [.9, .84, 1], air: ['#c8a8ff', '#ffd88a', '#ffffff'], abyss: { type: 'dark', colors: ['#0c0718', '#1c1038', '#8a6ad8'] } },
    floorY: -18, feel: 'enclosed', land: G.land,
    palette: { top: '#a8784a', side: '#6a4426', under: '#3a2414', trim: '#e8c078', pattern: 'wood' },
    skins: {
      bound: { top: '#5a2e4a', side: '#3a2038', under: '#1c0f20', trim: '#e8c078', pattern: 'wood' },
      desk: { top: '#8a5a38', side: '#5a3820', under: '#34200f', trim: '#ffd27a', pattern: 'wood' },
      aisle: { top: '#6a4a5a', side: '#44303c', under: '#261a22', trim: '#c89a78', pattern: 'wood' },
      cookery: { top: '#b8884e', side: '#8a3a2a', under: '#4a1c14', trim: '#ffd890', pattern: 'wood' },
      east: { top: '#3a6a5a', side: '#24463c', under: '#122a22', trim: '#d8c078', pattern: 'wood' },
      west: { top: '#46508a', side: '#2c345c', under: '#161c38', trim: '#e8c878', pattern: 'wood' },
      map: { top: '#d8c498', side: '#8a7048', under: '#4a3a22', trim: '#8a2a2a', pattern: 'sand' },
      dome: { top: '#e8d8b8', side: '#8a5a78', under: '#4a2a44', trim: '#ffd23a', pattern: 'stone', wall: '#6a3a6a', roof: '#2a5a6a' },
      cellar: { top: '#4a3a2e', side: '#2e2218', under: '#1a120c', trim: '#a87848', pattern: 'stone', wall: '#4a2e22' },
      gate: { top: '#5a2a38', side: '#3a1824', under: '#200a12', trim: '#e8b83a', pattern: 'stone' },
      books: { top: '#a83a3a', side: '#d8c8a0', under: '#5a1a1a', trim: '#ffd27a', pattern: 'cloth' },
      spiral: { top: '#2e6a8a', side: '#d8c8a0', under: '#143448', trim: '#ffd27a', pattern: 'cloth' },
      ladderway: { top: '#c89a62', side: '#8a6238', under: '#4a3018', trim: '#ffe8b0', pattern: 'wood' },
      ledge: { top: '#7a3a6a', side: '#d8c8a0', under: '#3a1434', trim: '#ffd23a', pattern: 'cloth' },
      spines: { top: '#c8a058', side: '#8a2a4a', under: '#4a1428', trim: '#ffd86a', pattern: 'wood' }
    },
    pieces: P.pieces, walks: P.walks,
    start: [0, 0, 37], exit: [31, 16, -32],
    checkpoints: [[0, 0, 37], [-19, 0, 14], [24, 8, 6], [-24, 16, -14], [4, 24, -30], [30, 16, -32], [4, 8, -10], [4, -8, 4], [1, 12, 9], [-8, 16, -11], [-10, 24, -31]],
    sites, graph: 'a+b > c > top',
    flags: ['shuffle', 'tumble'],
    switches: [{ flag: 'shuffle', k: 'bell', at: [19.4, 8, -1.6] }, { flag: 'tumble', k: 'boulder', at: [1.5, 8, -5.8] }],
    volumes: [
      { k: 'wind', x: -8.5, y: 0, z: -2.5, w: 3, h: 17, d: 3, v: [0, 9, 0] },
      { k: 'dark', x: 0, y: -12, z: 0, w: 90, h: 46, d: 90, ambient: .8 },
      { k: 'watch', x: -19, y: 0, z: 14, w: 20, h: 4, d: 18, cycle: { open: 2.4, closed: 11 }, noise: true, back: 4, flag: 'shuffle' },
      { k: 'watch', x: -11, y: 0, z: 28, w: 16, h: 4, d: 10, cycle: { open: 2.4, closed: 11, phase: 5 }, noise: true, back: 4, flag: 'shuffle' },
      { k: 'watch', x: 24, y: 8, z: 6, w: 14, h: 4, d: 18, cycle: { open: 2.4, closed: 12, phase: 8 }, noise: true, back: 4, flag: 'shuffle' }
    ],
    gates: [{ id: 'g1', x: -14.25, y: 16, z: -11.25, w: 4.5, yaw: PI / 2, needs: ['a', 'b'] }, { id: 'g2', x: -4.5, y: 24, z: -30.75, w: 4.5, yaw: PI / 2, needs: ['c'] }],
    lights: [{ at: [0, 6, 36], r: 13 }, { at: [-19, 6, 14], r: 15 }, { at: [24, 13, 6], r: 14 }, { at: [-24, 21, -14], r: 15 }, { at: [4, 28, -30], r: 14 }, { at: [4, 13, -9], r: 10 }, { at: [1, 16, 9], r: 11 },
      { at: [-8, 20, -11], r: 9 }, { at: [-10, 28, -31], r: 9 }, { at: [4, -5, 4], r: 9 }, { at: [30, 21, -32], r: 10 }, { at: [-30, 4, 30], r: 9 }, { at: [32, 4, 27], r: 9 }, { at: [-38, 20, -19], r: 7 }],
    zones: [{ x: -8, y: 16, z: -11, w: 8, d: 8, h: 6, yaw: PI / 2, pitch: .46, dist: 7.6 }, { x: 4, y: 24, z: -30, r: 7, yaw: 0, pitch: .5, dist: 8 }, { x: 1, y: 12, z: 9, r: 4, yaw: 0, pitch: .6, dist: 9 }, { x: 0, y: 0, z: 37, r: 5, yaw: 0, pitch: .42, dist: 8.6 }],
    secrets: [[4, 24, -40.5], [36.8, 8, 6], [-38.5, 16, -19]],
    chests: [[5.4, 24, -41], [37.6, 8, 4.6], [-38.8, 16, -20.6], [1.4, -8, -2]],
    props: ['snapping dictionaries', 'rolling stepladders', 'lamp-head watchers', 'ink blots', 'book stair stacks'],
    mechanic: { id: 'squeak_watch', family: 'stealth sight' },
    find: { id: 'book_door', name: 'The Book That Is A Door', at: [-30.6, 16, -18], r: 2.4, v: 'HIT', p: { targets: [{ x: -30.8, y: 16, z: -22 }, { x: -30.8, y: 16, z: -18 }, { x: -30.8, y: 16, z: -14 }], order: true } }
  };
  finish(map, [0, 0, 39.3, PI], [33.6, 16, -32, -PI / 2]);

  map.art = art => {
    const K = painter(map, art), R = art.R;
    const SPINE = ['#8a2a3a', '#2a5a7a', '#3a6a3a', '#a86a24', '#5a3a7a', '#7a3a24', '#2a6a68', '#b0485a'], PAGE = '#efe2c0', WOOD = '#4a2c1a', GOLD = '#d8a838';
    // a row of books along x or z, spines toward `face`
    const row = (x, y, z, len, along, seed, hmax = 2, face = 1, check = true) => {
      let u = -len / 2, i = 0;
      while (u < len / 2 - .3) {
        const w = Math.min(len / 2 - u, .45 + hash(seed, i) * .9), h = hmax * (.68 + hash(i, seed) * .32), c = SPINE[(hash(seed, i, 3) * SPINE.length) | 0], lean = hash(i, 7, seed) > .93 ? .16 : 0;
        const cx = along ? x : x + u + w / 2, cz = along ? z + u + w / 2 : z, bw = along ? .7 : w - .05, bd = along ? w - .05 : .7;
        const put = check ? (a, b, c2, d, e, f, g) => K.box(a, b, c2, d, e, f, g, 0, 'cloth', along ? lean : 0, along ? 0 : lean) : (a, b, c2, d, e, f, g) => { art.box(a, b, c2, d, e, f, g, 'cloth', along ? lean : 0, 0, along ? 0 : lean); return true; };
        if (put(cx, y + h / 2, cz, bw, h, bd, c) && i % 3 === 0) put(along ? cx + face * .36 : cx, y + h * .72, along ? cz : cz + face * .36, along ? .03 : bw * .7, .14, along ? bd * .7 : .03, GOLD);
        u += w; i++;
      }
    };
    // THE CANYON: walls of shelves climbing out of the dark on three sides
    const wallOfShelves = (x, z, len, along, face, seed, top, shade_) => {
      for (let y = 0; y < top - 2; y += 4.6) {
        const lvl = Math.round(y / 4.6);
        for (let s = 0; s < len; s += 8.4) {
          const u = -len / 2 + s + 4.2, cx = along ? x : x + u, cz = along ? z + u : z, h = hash(seed, s, lvl);
          if (y > top - 12 && h > .72) continue;                                    // ragged skyline
          art.far(along ? cx - face * .6 : cx, y + 2.3, along ? cz : cz - face * .6, along ? .4 : 8.3, 4.6, along ? 8.3 : .4, tone('#2a1826', shade_), 'wood');
          art.far(cx, y + .12, cz, along ? 1.5 : 8.4, .3, along ? 8.4 : 1.5, tone(WOOD, shade_), 'wood');
          let v = -4; let i = 0;
          while (v < 3.6) {
            const w = Math.min(4 - v, .9 + hash(seed, s, i + lvl * 9) * 1.9), bh = 2.4 + hash(i, lvl, s) * 1.7, c = tone(SPINE[(hash(s, i, lvl) * SPINE.length) | 0], shade_);
            art.far(along ? cx : cx + v + w / 2, y + .25 + bh / 2, along ? cz + v + w / 2 : cz, along ? 1 : w - .12, bh, along ? w - .12 : 1, c, 'cloth');
            if (i % 4 === 0) art.far(along ? cx + face * .52 : cx + v + w / 2, y + bh * .8, along ? cz + v + w / 2 : cz + face * .52, along ? .04 : w * .6, .18, along ? w * .6 : .04, tone(GOLD, shade_));
            v += w; i++;
          }
        }
      }
      for (let s = 0; s <= len; s += 8.4) art.far(along ? x + face * .4 : x - len / 2 + s, top / 2, along ? z - len / 2 + s : z + face * .4, .8, top, .8, tone(WOOD, shade_ * 1.2), 'wood');
    };
    wallOfShelves(-41.4, -7.5, 75, true, 1, 1, 28, 1);
    wallOfShelves(41.4, -7.5, 75, true, -1, 2, 25, .9);
    wallOfShelves(0, -42.9, 83, false, 1, 3, 30, .72);
    // the faces of the galleries are shelves too: rows of spines, board above board
    const spines = (x, z, len, along, y0, y1, face, seed, skip) => {
      for (let y = y0; y + 1.7 <= y1; y += 2.2) {
        for (let u = 0, i = 0; u < len - .5; i++) {
          const w = Math.min(len - u, .4 + hash(seed + y, i) * .8), h = 1.2 + hash(i, seed, y) * .5, px = along ? x + face * .08 : x + u + w / 2, pz = along ? z + u + w / 2 : z + face * .08;
          if (!skip?.(px, y, pz)) art.box(px, y + h / 2 + .12, pz, along ? .12 : w - .06, h, along ? w - .06 : .12, SPINE[(hash(seed, i, y) * SPINE.length) | 0], 'cloth');
          u += w;
        }
        art.box(along ? x + face * .1 : x + len / 2, y + .05, along ? z + len / 2 : z + face * .1, along ? .24 : len, .14, along ? len : .24, WOOD, 'wood');
      }
    };
    spines(16.5, 15, 15, false, 0, 8, 1, 5, x => Math.abs(x - 24) < 3); spines(16.5, -3, 12, true, 0, 8, -1, 6, (x, y, z) => Math.abs(z - 7) < 2.5);
    spines(-31.5, -4.5, 15, false, 0, 16, 1, 7); spines(-16.5, -22.5, 6, true, 0, 16, 1, 8);
    spines(-12, -7.5, 7.5, false, 0, 16, 1, 21, x => x > -11.7 && x < -5.4); spines(-4.5, -15, 7.5, true, 0, 16, 1, 22); spines(-16.5, -6, 4.5, false, 0, 23, 1, 23); spines(-12, -9, 3, true, 16.2, 23, 1, 24);
    spines(-15, -27, 9, false, 16, 24, 1, 25, x => x > -14.3 && x < -9.7); spines(-6, -24, 3, false, 16, 32, 1, 26); spines(-6, -28.5, 4.5, true, 24.2, 32, -1, 27);
    spines(-1.5, -4.5, 10.5, false, 0, 8, 1, 9, x => Math.abs(x - 4) < 2.4); spines(-3, -24, 15, false, 9, 24, 1, 10, x => Math.abs(x - 4) < 1.6);
    spines(-30, 3, 19.5, true, 0, 9, 1, 11); spines(10.5, 16.5, 9, true, 0, 9, -1, 12); spines(25.5, -27, 10.5, false, 0, 16, 1, 13, x => x > 28);
    // the fallen stacks and drifts are all spines too, every side you can see
    for (const [x0, z0, x1, z1, h] of [[-36, 24, -24, 36, 6], [27, 22.5, 37.5, 33, 6], [-7.5, 19.5, -3, 25.5, 7], [-9, -4.5, -6, 4.5, 6], [10.5, 16.5, 13.5, 25.5, 9], [-33, 3, -30, 22.5, 9]]) {
      spines(x0, z1, x1 - x0, false, 0, h, 1, x0 + 40, (x, y, z) => y < 4.2 && Math.abs(z0 - 30 + 6) < 7 && (x < x0 + .4 || x > x1 - .4));
      spines(x1, z0, z1 - z0, true, 0, h, 1, z0 + 50, (x, y, z) => y < 4.2 && Math.abs(z - 30) < 2.6 || y < 4.2 && Math.abs(z - 27) < 2.6);
      spines(x0, z0, z1 - z0, true, 0, h, -1, z1 + 60, (x, y, z) => y < 4.2 && Math.abs(z - 30) < 2.6 || y < 4.2 && Math.abs(z - 27) < 2.6);
      for (let u = x0 + 1; u < x1 - .5; u += 2.2) art.box(u, h + .1, z0 + 1 + hash(u, h) * (z1 - z0 - 2), 1.1, .2, 1.5, SPINE[(u * 7 & 7)], 'cloth', 0, hash(u) * 2, 0);
    }
    // candles set along the walls
    for (let i = 0; i < 16; i++) { const e = i % 2 ? 1 : -1, z = -40 + i * 5, y = [2, 11, 20][i % 3] - .4, x = e * 41.2; art.box(x, y, z, .5, 1.1, .5, PAGE); art.glow(x, y + .9, z, .24, .5, .24, '#ffc860'); art.glow(x, y + .8, z, .7, .14, .7, '#a8702a'); }
    // shelves in the aisles
    K.on(() => shelves.forEach(([x, y, z, len, turn], n) => {
      const w = turn ? .9 : len, d = turn ? len : .9;
      for (const s of [-1, 1]) K.box(turn ? x : x + s * (len / 2 - .08), y + 1.35, turn ? z + s * (len / 2 - .08) : z, turn ? .92 : .16, 2.7, turn ? .16 : .92, WOOD, 0, 'wood');
      for (const s of [.08, 1.32, 2.62]) K.box(x, y + s, z, w, .16, d, '#6a4228', 0, 'wood');
      row(x, y + .16, z, len - .4, turn, n + 3, 1.08, 1, false); row(x, y + 1.4, z, len - .4, turn, n + 17, 1.14, 1, false);
    }));
    // rugs and runners
    const rug = (x, y, z, w, d, c, e) => { K.decal(x, y, z, w, d, c, 0, .006, 'cloth'); for (const s of [-1, 1]) { K.decal(x + s * (w / 2 - .25), y, z, .22, d - .1, e, 0, .012); K.decal(x, y, z + s * (d / 2 - .25), w - .1, .22, e, 0, .016); } K.decal(x, y, z, Math.min(w, d) * .28, Math.min(w, d) * .28, e, PI / 4, .02); K.decal(x, y, z, Math.min(w, d) * .18, Math.min(w, d) * .18, c, PI / 4, .024); };
    rug(-19, 0, 14, 11, 11, '#8a2030', '#e8b848'); rug(24, 8, 6, 9, 11, '#1e4a6a', '#d8c078'); rug(-24, 16, -14, 10, 11, '#6a2a5a', '#e8c878'); rug(4, 24, -30, 8, 7, '#2a5a48', '#ffd23a'); rug(0, 0, 34.5, 3, 6, '#7a2a2a', '#e8b848'); rug(4, 8, -10, 7, 7, '#e8d8a8', '#8a2a2a');
    for (let i = 0; i < 9; i++) K.decal(4 + Math.sin(i * 2.3) * 2.4, 8, -10 + Math.cos(i * 1.7) * 2.4, .8, .5, ['#6a9a5a', '#8a6a3a', '#4a8ab0'][i % 3], i, .03);
    // the floor is strewn with what fell: open books face up, loose pages, and pools of lamplight under the vaults
    for (let i = 0; i < 150; i++) {
      const x = -40 + hash(i, 61) * 80, z = -41 + hash(i, 62) * 82, turn = hash(i, 63) * TAU;
      if (surfacesAt(map, x, z).some(q => q.y > .4 || q.y < -.4)) continue;
      if (i % 3) { K.decal(x, 0, z, 1.9, 1.3, SPINE[i % 8], turn, .008); K.decal(x, 0, z, 1.7, 1.12, PAGE, turn, .016); K.decal(x, 0, z, .09, 1.12, '#8a6a7a', turn, .022); }
      else K.decal(x, 0, z, .6, .8, PAGE, turn, .012 + (i % 5) * .001);
    }

    // the binding cellar: glue pots that glow, stacked spines, a chalk star under the chest
    for (const [x, z] of [[.3, -3], [7.8, -3.4], [7.6, 8.6], [.4, 8.4]]) { art.box(x, -7.6, z, .8, .8, .8, '#3a2838', 'metal'); art.glow(x, -7.15, z, .56, .14, .56, '#9affc8', 0, PI / 4, 0); for (let i = 0; i < 4; i++) art.box(x + (x < 4 ? .2 : -.2), -7.86 + i * .24, z + (z < 2 ? 1.1 : -1.1), 1, .22, .8, SPINE[(i * 3 + 1) % 8], 'cloth', 0, i * .4, 0); }
    for (let i = 0; i < 3; i++) K.lit(1.4, -8, -2, 2.2, .14, '#c8a8ff', i * PI / 3, .02 + i * .002);
    // squeaky boards: pale, warped, nail heads proud
    for (const [x, y, z, w, d] of squeaks) { const along = w > d; for (let i = 0; i < Math.floor((along ? d : w) / .55); i++) { const o = -(along ? d : w) / 2 + .3 + i * .55; K.decal(along ? x : x + o, y, along ? z + o : z, along ? w - .1 : .46, along ? .46 : d - .1, i % 2 ? '#e8c080' : '#c89a60', 0, .02, 'wood'); for (const s of [-1, 1]) K.decal(along ? x + s * (w / 2 - .25) : x + o, y, along ? z + o : z + s * (d / 2 - .25), .12, .12, '#3a2414', 0, .034); } }
    // ink blots you can see through
    for (const [x, y, z, r] of [[-27, 0, 21, 1.1], [29, 8, 13, 1.2], [-18, 16, -21.4, 1], [-3.6, 0, 31, .8]]) { K.hex(x, y, z, r, '#140a2c', .03); K.hex(x + r * .8, y, z + r * .4, r * .45, '#140a2c', .034, .4); K.hex(x - r * .6, y, z - r * .8, r * .3, '#140a2c', .036, .2); K.lit(x - .2, y, z, r * .5, .14, '#8a7aff', .5, .05); }
    // THE LAMP-HEAD WATCHERS over the aisles: they nod and their beams sweep
    const lamp = (x, y, z, yaw, seed) => {
      K.on(() => { K.drum(x, y, z, y + .5, .6, '#3a3448', 'metal'); K.box(x, y + 2.6, z, .28, 4.4, .28, '#c8a048', 0, 'metal'); });
      K.mover(x, y + 5, z, (b, l) => { b.box(0, .1, .4, .2, .2, 1.1, '#c8a048', 'metal'); b.box(0, -.1, 1.1, 1.3, .8, 1.2, '#2e7a5a', 'metal'); b.box(0, .4, 1.1, .9, .3, .8, '#24604a', 'metal'); l.box(0, -.52, 1.1, 1, .06, .9, '#fff2b0'); for (const e of [-1, 1]) { l.box(e * .3, -.05, 1.72, .3, .3, .04, '#ffe25a'); l.box(e * .3, -.05, 1.75, .08, .26, .02, '#2a0a1a'); } },
        (g, t) => { g.rotation.y = yaw + Math.sin(t * .5 + seed) * .45; g.rotation.x = Math.sin(t * .8 + seed) * .08; });
    };
    lamp(-28.3, 0, 22.4, PI * .75, 0); lamp(30.6, 8, 14.4, -PI * .7, 2); lamp(-17.8, 0, 32.4, PI * .8, 4);
    // snapping dictionaries stacked by the aisles
    const biter = (x, y, z, yaw, c, seed) => {
      K.box(x, y + .28, z, 1.2, .56, 1.5, c, yaw, 'cloth'); K.box(x, y + .28, z, 1.04, .42, 1.56, PAGE, yaw);
      K.mover(x, y + .62, z, (b, l) => { b.box(0, .12, 0, 1.2, .2, 1.5, c, 'cloth'); b.box(0, 0, .02, 1.04, .1, 1.4, PAGE); for (let i = -2; i <= 2; i++) b.box(i * .22, -.12, .74, .12, .2, .06, '#ffffff', 'bone'); for (const e of [-1, 1]) l.box(e * .28, .26, .6, .18, .06, .18, '#ffe25a'); },
        (g, t) => { g.rotation.y = yaw; g.rotation.x = -Math.max(0, Math.sin(t * 2.1 + seed)) * .55; });
    };
    K.on(() => { biter(-28.2, 0, 8, .5, '#8a2a3a', 0); biter(29.6, 8, 14.2, -.6, '#2a5a7a', 2); biter(-31, 16, -6.4, .3, '#3a6a3a', 4); });
    // rolling stepladders propped on the canyon walls, and ladders laid as bridges
    const step = (x, y, z, e) => { for (const s of [-.6, .6]) K.beam([x, y, z + s], [x + e * 2.4, y + 9, z + s], .22, '#a87848', 'wood', 3); for (let i = 1; i < 9; i++) K.box(x + e * 2.4 * i / 9, y + i, z, .26, .14, 1.35, '#c89a62', 0, 'wood'); K.box(x, y - .15, z, .5, .3, 1.6, '#3a3448', 0, 'metal'); };
    step(-41.5, 6, 6, -1); step(41.5, 12, -18, 1); step(-41.5, 18, -30, -1); step(41.5, -4, 22, 1);
    // bunches of books: little stacks on the floors (art of the collider shelves' corners)
    // THE LANDMARK: a giant open book above the reading dome, turning its own pages
    const bz = -43.4;
    K.box(4, 25, bz - .4, 4, 2, 1.6, WOOD, 0, 'wood');
    for (const e of [-1, 1]) {
      art.box(4 + e * 5.2, 31.5, bz - .1, 10.6, 12.4, .6, '#8a2038', 'cloth', 0, -e * .2, 0);
      art.box(4 + e * 4.9, 31.5, bz + .45, 9.6, 11.4, .5, PAGE, 'plain', 0, -e * .2, 0);
      for (let i = 0; i < 9; i++) art.box(4 + e * 4.9 + e * (hash(i, e) - .5), 36 - i * 1.15, bz + .75 + 4.9 * .2 * 0, 7 - (i % 3) * 1.2, .26, .08, '#6a4a6a', 'plain', 0, -e * .2, 0);
      art.glow(4 + e * 8.6, 37.4, bz + 1.7, 1, 1, .1, '#ffd23a', 0, -e * .2, PI / 4);
      art.box(4 + e * 10.4, 31.5, bz + 1.6, .5, 12.6, .9, GOLD, 'metal', 0, -e * .2, 0);
    }
    for (let k = 0; k < 3; k++) K.mover(4, 31.5, bz + 1.1, (b) => { b.box(4.2, 0, 0, 8.4, 10.8, .08, k % 2 ? '#f8f0d8' : '#e8dcbc'); for (let i = 0; i < 6; i++) b.box(4.2, 4 - i * 1.4, .06, 6 - (i % 2), .24, .02, '#8a6a7a'); },
      (g, t) => { const u = ((t * .22 + k / 3) % 1 + 1) % 1; g.rotation.y = -u * PI; });
    for (const half of [0, 1]) K.mover(4, 40, bz + 5, (b) => { for (let i = half; i < 14; i += 2) b.box((hash(i, 1) - .5) * 18, -4 + hash(i, 2) * 9, -2 + hash(i, 3) * 5, .9, .04, 1.2, PAGE, 'plain', Math.sin(i) * .5, i, Math.cos(i) * .4); }, (g, t) => { g.position.y = 40 + Math.sin(t * .7 + half * 3) * 1.1; g.rotation.y = Math.sin(t * .2 + half * 2) * .12; });
    art.sparkle(4, 34, bz + 4, 7, ['#c8a8ff', '#ffffff', '#ffd88a'], 8);
    // the dome inside: a lectern lamp, a ring of candles round the walls
    for (const [x, z] of [[-1.8, -34.8], [9.8, -34.8], [-1.8, -25.2], [9.8, -25.2]]) K.on(() => { K.box(x, 24.9, z, .36, 1.8, .36, GOLD, 0, 'metal'); K.glow(x, 26.05, z, .22, .45, .22, '#ffd27a'); K.glow(x, 25.85, z, .6, .08, .6, '#a8702a'); });
    // inside the dome: an open book hung over the back wall, leaves adrift above the reading rug
    for (const e of [-1, 1]) { art.box(4 + e * 1.6, 27.6, -35.2, 3.1, 2.4, .2, '#8a2038', 'cloth', 0, -e * .3, 0); art.box(4 + e * 1.5, 27.6, -35.03, 2.8, 2.1, .16, PAGE, 'plain', 0, -e * .3, 0); for (let i = 0; i < 4; i++) art.box(4 + e * 1.5, 28.3 - i * .46, -34.9, 2 - (i % 2) * .5, .1, .04, '#6a4a6a', 'plain', 0, -e * .3, 0); }
    K.mover(4, 27.8, -30, (b) => { for (let i = 0; i < 7; i++) b.box(Math.sin(i * .9) * (3.6 + (i % 3) * .5), (i % 3) * .45, Math.cos(i * .9) * (3.6 + (i % 3) * .5), .5, .03, .7, PAGE, 'plain', 0, i * .9, 0); }, (g, t) => { g.rotation.y = t * .5; g.position.y = 27.8 + Math.sin(t) * .25; });
    // the restricted gate: iron rails, a chain and a great seal
    K.on(() => { for (let z = -36.4; z <= -27.6; z += 1.1) if (Math.abs(z + 32) > 3) { K.box(34.6, 17.6, z, .16, 3.2, .16, '#2a2030', 0, 'metal'); K.box(34.6, 19.35, z, .3, .3, .3, GOLD, PI / 4, 'metal'); } for (const z of [-35.2, -28.8]) { K.box(34.5, 18, z, .8, 4, .8, '#3a2838', 0, 'stone'); K.glow(34.5, 20.3, z, .5, .5, .5, '#c8a8ff', PI / 4); } });
    K.glow(34.6, 20.6, -32, .2, 1.4, 1.4, '#ff5a6a', 0, PI / 4, 0);
    // the desk you arrive at, with its bell and stamp
    K.on(() => { K.box(4, .6, 38.2, 1.6, 1.2, 3, '#6a3a20', 0, 'wood'); K.box(4, 1.27, 38.2, 1.9, .14, 3.3, '#d8a858', 0, 'wood'); K.box(4, 1.5, 39, .5, .3, .5, GOLD, 0, 'metal'); K.box(4, 1.75, 39, .14, .2, .14, GOLD, 0, 'metal'); K.box(4, 1.55, 37.4, .9, .4, 1.1, '#2a5a7a', .3, 'cloth'); K.glow(4, 1.8, 38.2, .14, .4, .14, '#ffd27a'); });
    // the hanging lamp over the middle platform, on chains from the dark
    for (const e of [-1, 1]) K.beam([1 + e * 1.2, 12.6, 9 - e * 2.6], [1 + e * .4, 30, 9], .12, '#c8a048', 'metal', 4);
    K.glow(1, 17.5, 9, 1.4, 1, 1.4, '#ffd27a'); K.box(1, 18.3, 9, 2.2, .5, 2.2, '#2e7a5a', 0, 'metal'); K.box(1, 18.8, 9, 1.2, .5, 1.2, '#24604a', 0, 'metal');
    for (const [x, y, z, s] of [[-19, 7, 14, 9], [24, 14, 6, 8], [-24, 22, -14, 8], [0, 20, -6, 14], [4, 28, -30, 6]]) art.sparkle(x, y, z, s, ['#c8a8ff', '#ffd88a'], 2.5);
    // the teetering stack that starts the book-fall, and the shelf the loose books sleep on
    K.on(() => { for (let i = 0; i < 6; i++) K.box(1.5 + Math.sin(i * 2) * .18, 8.18 + i * .34, -5.8, 1.1, .32, .9, SPINE[i], i * .5, 'cloth'); }); art.glow(1.5, 10.5, -5.8, .3, .3, .3, '#ffd88a', 0, PI / 4, 0);
    for (let i = 0; i < 9; i++) art.box(-1.9, 24.6, -3.8 - i * 1.5, .16, .2, 1.5, WOOD, 'wood');
    for (const z of [-4, -10, -16]) art.box(-1.9, 29, z, .14, 9, .14, '#c8a048', 'metal');
    // the page draught: loose leaves spinning up out of a floor grate
    K.ringD(-8.5, 0, -2.5, 1.6, '#c8a8ff', 16, .24, .02, true); K.ringD(-8.5, 0, -2.5, .9, '#ffffff', 10, .18, .03, true);
    K.mover(-8.5, 1, -2.5, (b) => { for (let i = 0; i < 14; i++) b.box(Math.sin(i * 2.4) * (.6 + (i % 3) * .35), i * 1.2, Math.cos(i * 2.4) * (.6 + (i % 3) * .35), .55, .04, .75, PAGE, 'plain', Math.sin(i) * .5, i, Math.cos(i) * .5); }, (g, t) => { g.rotation.y = t * 2.4; g.position.y = .6 + (t * 1.6) % 1.2; });
    // candles down the aisles, and lamps hung under the vaults
    for (const [x, y, z] of [[-27, 9, 12], [-22, 9, 19], [-18, 9, 9], [22, 16, 1], [27, 16, 10], [-28, 23.5, -10], [-22, 23.5, -18], [2, 15, -12], [6, 15, -7], [-6, 9, 33], [0, 9, 41]]) { art.box(x, y - .45, z, .06, .9, .06, '#c8a048', 'metal'); art.glow(x, y - 1.05, z, .46, .46, .46, '#ffd27a', 0, PI / 4, 0); art.box(x, y - .76, z, .7, .12, .7, '#2e7a5a', 'metal'); }
    // gilt runners that lead the eye to the two doors
    for (const [x, y, z, w, d] of [[-8.2, 16, -11.25, 7.4, 1.6], [-10.5, 24, -30.75, 8.6, 1.6]]) { K.decal(x, y, z, w, d, '#8a2030', 0, .03, 'cloth'); for (const e of [-1, 1]) K.lit(x, y, z + e * (d / 2 - .1), w, .14, '#ffd27a', 0, .04); }
    art.smoke(4, -5, -2, ['#8a7aa8', '#6a5a88'], .8);
  };
  return map;
})();

/* =====================================================================================================
   48. jelly: a black ocean trench. A sea bed walled by reef, coral shelves standing in it, and the mother
   bell: walk under her dome, then get onto its crown. Two sorts of pad still answer to the lamps.
   ===================================================================================================== */
const jelly = (() => {
  const P = ways(plan());
  const G = ground(P, { base: -14, y: -8, skin: 'seabed', rock: 'reef' });
  // the trench walls, ragged, with overhangs
  G.lv(-45, -45, 45, -43.5, 30);
  [[-38, -38, 9, 24], [-21, -45, 8, 30], [17, -45, 10, 30], [39, -37, 9, 22], [45, -15, 7, 20], [-45, -16, 6, 22], [-45, 45, 6, 8], [45, 45, 7, 2], [45, 15, 6, 8]].forEach(([x, z, r, y]) => G.knob(x, z, r, y));
  G.roof(-12, -43.5, 12, -39, 22, 3); G.roof(-45, -33, -39, -20, 12, 3);
  G.lv(-3, 10.5, 15, 30, -4);                        // black shelf
  G.lv(-33, 6, -16.5, 22.5, 8);                      // curtain gallery
  G.lv(-16.5, -1.5, -6, 7.5, 18);                       // the rising chain's rock
  G.lv(22.5, -9, 34.5, 4.5, 4);                      // wreck mast
  G.lv(25.5, 28.5, 36, 39, 6);                       // diving cradle
  G.knob(-24, -34, 5, 2); G.knob(38, -24, 4, 4);   // reef heads
  P.add({ k: 'block', x: 42, z: -24.75, w: 6, d: 10.5, y0: -9, y1: 4, top: true, skin: 'reef' });   // the sea bed behind the east reef head, filled: no way back out of it
  // the mother bell's doorstep, the throat that leads under her, and her own floor
  G.lv(-6, -7.5, 6, 1.5, 14); G.lv(-3, -12, 3, -7.5, 14);
  G.up(-6, -13.5, -3, -7.5, 22); G.up(3, -13.5, 6, -7.5, 22);
  G.lv(-15, -27, 6, -12, 14); G.lv(6, -19.5, 13.5, -12, 14);
  G.lv(7.5, -27, 13.5, -19.5, 26);                    // the reef head beside her crown
  G.roof(-10.5, -27, 3, -13.5, 24, 2, 'ribs'); G.paint(-10.5, -27, 3, -13.5, 26, { skin: 'crown' });   // the bell's crown
  G.roof(3, -25.5, 7.5, -21, 24, 2, 'flat');          // her lip: the one way from the reef head on to the crown
  G.roof(3, -27, 7.5, -25.5, 24, 8, 'flat'); G.roof(3, -21, 7.5, -19.5, 24, 8, 'flat');
  G.up(-19.5, -1.5, -16.5, 6, 8);                      // the curtain gallery reaches the foot of the chain rock
  const q = skin => ({ skin });
  G.trail('S-A', [[27, 6, 33], [13, 1, 37], [6, -4, 29]], 4.5, q('coral'));
  G.trail('D-A', [[23, 4, 0], [14, 0, 0], [9, -4, 11]], 4.5, q('coral'));
  G.trail('B-F', [[-22, 8, 6.5], [-20.5, 11, -5], [-11, 14, -3], [-5, 14, -3]], 4.5, q('coral'));
  G.trail('D-F', [[23, 4, -2], [17, 9, -11], [8, 14, -5], [4.5, 14, -4]], 4.5, q('coral'));
  G.trail('B-H', [[-31.5, 8, 13], [-42, 2, 5], [-41, -4, -8], [-34, -8, -13]], 4.5, q('coral'));
  G.lv(-43.5, -15, -37.5, -10.5, -8);                 // the foot of the west path
  // coral caves through the roots of the reef
  G.cave('coral-cave', [[11, -8, -10], [-9, -8, -10], [-22, -8, -10], [-30, -8, -12]], 5, 5.5);
  G.cave('coral-cave-e', [[-9, -8, -10], [0, -8, -16], [10, -8, -30], [24, -8, -32]], 5, 5.5);
  for (const [x0, z0, x1, z1, y, skin] of [[-3, 10.5, 15, 30, -4, 'shelf'], [-33, 6, -16.5, 22.5, 8, 'curtain'], [-15, -27, 13.5, -12, 14, 'under'], [-16.5, 0, -6, 7.5, 18, 'chain'], [22.5, -9, 34.5, 4.5, 4, 'wreck'], [-6, -12, 6, 1.5, 14, 'under']]) G.paint(x0, z0, x1, z1, y, { skin });
  // reef canopies hang over the low gardens
  G.roof(-3, 24, 15, 33, 3, 2); G.roof(-36, 15, -27, 25.5, 15, 2);
  P.room(-34, -8, -18, 9, 9, { h: 4, roof: 'dome', floor: false, skin: 'lamp', doors: [{ side: 's', at: 0, w: 3.6 }, { side: 'e', at: 0, w: 3.6 }] });   // H trench lamp
  P.br('S-mid', [31, 6, 29.2], [33.8, 5, 19], 2.6, { skin: 'chainway', sag: .3, look: 'rope', sway: { amp: .15, period: 5 } });
  P.disc(34.2, 5, 17, 2.4, { skin: 'coral' });
  P.br('mid-D', [33.6, 5, 15], [30, 4, 4.8], 2.6, { skin: 'chainway', sag: .3, look: 'rope', sway: { amp: .15, period: 5, phase: 2 } });
  // up: ride a jelly, ride a warm vent, bounce on the jellies, climb her chains
  P.ride('A-F', [0, -4, 9], [[0, 16, 8], [1.5, 17, 2], [1.5, 14, -4]], { look: 'balloon', color: '#e86ac8', speed: 7 });
  P.pad('A-B', [-1.4, -4, 13], [-19, 8, 19], { kind: 'mushroom' });
  P.pad('floor-D', [17, -8, 9], [26, 4, 1], { kind: 'mushroom' });
  P.pad('C-F', [10, 14, -15.5], [11, 26, -23.5], { kind: 'mushroom' });
  P.climb('C-T', [8, -19.5], [12.5, -19.5], 14, 26, 0, 'vine');
  P.lad('X-B', -16.5, 6.75, 8, 18, -PI / 2, { style: 'chain' });
  P.lad('F-X', -6, .75, 14, 18, PI / 2, { style: 'chain' });
  P.lift('H-up', -28, -8, -18, [0, 22, 0], { speed: 6, skin: 'basket' });
  P.deck(-28, 14, -22.5, 6, 6, { skin: 'curtain', open: true });       // a lamp-keeper's perch high on the trench wall
  P.zip('T-S', [0, 26, -14], [27.6, 6, 31.6], { shortcut: true });
  // THE TWO ROADS: glow pads hold while the lamps burn, shadow pads only while they are out
  const glow = [[23, 4.6, 29.8], [19.4, 2.6, 28.8], [17.6, .6, 25.8], [17.2, -1.8, 22.4]], dark = [[22, 2.6, 6.6], [19.6, .8, 9.6], [17.8, -1.2, 12.8], [17, -3, 16.2]];
  glow.forEach(([x, y, z], i) => P.disc(x, y, z, 1.5, { id: 'glow' + i, skin: 'glow', open: true, hold: 'none', when: { flag: 'dim', on: false } }));
  dark.forEach(([x, y, z], i) => P.disc(x, y, z, 1.5, { id: 'dark' + i, skin: 'shade', open: true, hold: 'none', when: { flag: 'dim', on: true } }));
  // a shelf off the gallery reached on glow pads, and a bell-shelf off the under-bell reached in the dark
  [[-34.6, 8, 16], [-37.6, 8, 19]].forEach(([x, y, z], i) => P.disc(x, y, z, 1.4, { id: 'glow' + (4 + i), skin: 'glow', open: true, hold: 'none', when: { flag: 'dim', on: false } }));
  P.deck(-40.6, 8, 23, 4.6, 4.6, { skin: 'curtain', open: true });
  [[-10.6, 14, -30.4], [-12.6, 14, -33.4]].forEach(([x, y, z], i) => P.disc(x, y, z, 1.4, { id: 'dark' + (4 + i), skin: 'shade', open: true, hold: 'none', when: { flag: 'dim', on: true } }));
  P.deck(-15.4, 14, -36.8, 4.6, 4.6, { skin: 'under', open: true });
  // where a story may light a second floor
  P.deck(-17.4, 14, -26, 4.6, 3, { id: 'q_swapA', skin: 'glow' });
  P.deck(-17.4, 14, -22, 4.6, 3, { id: 'q_swapB', skin: 'shade', on: false });
  P.deck(2.4, 14, -29.2, 3.6, 2.6, { skin: 'under', open: true });

  const posts = [[-1.6, -4, 27], [13.6, -4, 14], [-30.6, 8, 20.6], [32.4, 4, 3.4], [-14.6, 18, -1.6]];
  for (const [x, y, z] of posts) P.bump(x, y, z, 1.1, 2);
  const blocks = [[13.4, -4, 26.8], [-17, 8, 21.2], [24, 4, 3.6]];
  for (const [x, y, z] of blocks) P.bump(x, y, z, 1.6, 1.2);

  for (const [x, y, z, w] of [[34.2, 6, 37.8, 1.3], [34.4, 6, 30.4, .9], [-30.6, 8, 7, 1.1], [31.6, 4, -8, 1.1], [-37, -8, -15.4, 1.6], [33.2, 4, -6, .9]]) P.bump(x, y, z, w, 1.6);
  const sites = {
    a: site(6, -4, 20, 16, 16), b: site(-24, 8, 14, 15, 15), c: site(-4, 14, -20, 18, 14), top: site(-4, 26, -20, 8, 8),
    lm: site(-4, 14, -27, 3, 3), hide: site(-34, -8, -18, 8, 8), npc: site(27.4, 6, 32, 2, 2), s0: site(31, 6, 29.2, 1, 1), s1: site(30, 4, 4.8, 1, 1)
  };
  const map = {
    id: 'jelly', name: 'The Jellyfish Deep', line: 'Cold water is in and the mother bell is going out.', cast: 'jelly', arriveName: 'The ring of tentacle lights', homeHint: 'Ride the chain home',
    theme: { sky: ['#02030e', '#0c3a58'], fog: [42, 130], sun: '#a8e8ff', light: [.72, .82, 1], air: ['#8affff', '#c8a0ff', '#ffffff'], abyss: { type: 'water', colors: ['#02060f', '#061628', '#3ad8d0'] } },
    floorY: -20, feel: 'enclosed', land: G.land,
    palette: { top: '#2e5a7a', side: '#1c3a56', under: '#0c1c2e', trim: '#8af0e8', pattern: 'stone' },
    skins: {
      seabed: { top: '#2a6470', side: '#1a4652', under: '#081c24', trim: '#5ad8c8', pattern: 'sand' },
      reef: { top: '#4a5890', side: '#46407e', under: '#12122c', trim: '#8a6ae8', pattern: 'stone' },
      cradle: { top: '#c89850', side: '#8a5a20', under: '#4a2e0e', trim: '#ffe090', pattern: 'wood' },
      shelf: { top: '#3a3a5e', side: '#24243e', under: '#10101e', trim: '#c8a0ff', pattern: 'stone' },
      curtain: { top: '#8a3a6e', side: '#5a2048', under: '#2c0e24', trim: '#ff9ae0', pattern: 'stone' },
      under: { top: '#2a6a80', side: '#1a4458', under: '#0a222e', trim: '#9affff', pattern: 'stone' },
      crown: { top: '#a878e8', side: '#7048b8', under: '#3a2268', trim: '#ffe8ff', pattern: 'plain' },
      lamp: { top: '#4a5a48', side: '#2a362a', under: '#141c14', trim: '#d8ff8a', pattern: 'stone', wall: '#2e4a48', roof: '#3a5a50' },
      wreck: { top: '#7a5238', side: '#4a3020', under: '#26180e', trim: '#d8a868', pattern: 'wood' },
      chain: { top: '#5a7088', side: '#38485c', under: '#1c2430', trim: '#d8e8ff', pattern: 'stone' },
      coral: { top: '#d86a70', side: '#9a3a52', under: '#521a2c', trim: '#ffc0a8', pattern: 'stone' },
      chainway: { top: '#6a8098', side: '#425468', under: '#1e2a38', trim: '#c8e8ff', pattern: 'wood' },
      basket: { top: '#e8b050', side: '#a87020', under: '#5c3a0c', trim: '#fff0b0', pattern: 'wood' },
      glow: { top: '#7affe8', side: '#2ac8b8', under: '#107a70', trim: '#ffffff', pattern: 'plain' },
      shade: { top: '#6a3ab8', side: '#3c1c78', under: '#1c0a40', trim: '#e0a8ff', pattern: 'plain' }
    },
    pieces: P.pieces, walks: P.walks,
    start: [30, 6, 35], exit: [-11, 18, 2],
    checkpoints: [[30, 6, 35], [6, -4, 20], [-24, 8, 14], [-4, 14, -20], [-4, 26, -20], [-11, 18, 2], [28, 4, -2], [-34, -8, -18], [34.2, 5, 17], [0, 14, -3], [10.5, 26, -23]],
    sites, graph: 'a|b > c > top',
    flags: ['dim'],
    switches: [{ flag: 'dim', k: 'bell', at: [-12.4, 14, -14] }, { flag: 'dim', k: 'bell', at: [26, 6, 37.8] }, { flag: 'dim', k: 'bell', at: [32.4, 4, -3] }, { flag: 'dim', k: 'bell', at: [-30, 8, 8] }],
    volumes: [{ k: 'dark', x: 0, y: -12, z: 0, w: 90, h: 46, d: 90, ambient: .68 }, { k: 'wind', x: -1, y: -8, z: 4.5, w: 4, h: 22.5, d: 4, v: [0, 9, 0] }],
    lights: [
      { at: [6, 2, 20], r: 15 }, { at: [-24, 14, 14], r: 14 }, { at: [-4, 20, -20], r: 17 }, { at: [30, 12, 34], r: 11 }, { at: [28, 10, -2], r: 12 }, { at: [-34, -5, -18], r: 9 }, { at: [-11, 23, 2], r: 10 }, { at: [-4, 30, -20], r: 12 }, { at: [0, 18, -3], r: 11 }, { at: [10.5, 30, -23], r: 8 }, { at: [-28, 18, -22], r: 8 }, { at: [10, -4, -30], r: 9 }],
    gates: [{ id: 'g1', x: 0, y: 14, z: -9.75, w: 6, yaw: 0, needs: ['a', 'b'], any: true }, { id: 'g2', x: 5.25, y: 26, z: -23.25, w: 4.5, yaw: PI / 2, needs: ['c'] }],
    zones: [{ x: -4, y: 14, z: -20, r: 8, yaw: 0, pitch: .36, dist: 9.4 }, { x: -4, y: 26, z: -20, r: 5, yaw: 0, pitch: .75, dist: 8.6 }, { x: 30, y: 6, z: 34, r: 5, yaw: .6, pitch: .46, dist: 9 }],
    secrets: [[-15.4, 14, -37.6], [-41, 8, 23.6], [2.4, 14, -29.8]],
    nooks: [[-14.2, 14, -36], [-40, 8, 22], [-36.8, -8, -20.6], [28, 4, -7.4], [-28, 14, -22.5], [23, -8, -32]],
    chests: [[-14.2, 14, -36], [-40, 8, 22], [-36.8, -8, -20.6], [28, 4, -7.4]],
    props: ['bounce caps', 'glow shells', 'brass helmet posts', 'little knotted jellies', 'anchor blocks'],
    mechanic: { id: 'dark_pads', family: 'light solid' },
    find: { id: 'music_shell', name: 'The Sunken Music Shell', at: [-34.6, -8, -16.6], r: 2, v: 'POSE', p: { at: { x: -34.6, y: -8, z: -16.6 }, seq: [2, 2, 2] } }
  };
  finish(map, [30, 6, 38.6, PI], [-11, 18, 5.6, PI]);

  map.art = art => {
    const K = painter(map, art), R = art.R;
    const CORAL = ['#e8507a', '#ff8a4a', '#c860e8', '#4ad8c0', '#ffc04a'], ROCK = ['#34406a', '#44467c', '#28405c'], LINK = '#8a9ab8';
    // hanging chain: interlocking links from a floor's corner up into the black
    const chain = (x, y0, z, y1) => { for (let y = y0, i = 0; y < y1; y += .85, i++) K.box(x, y + .45, z, i % 2 ? .12 : .44, .9, i % 2 ? .44 : .12, i % 4 < 2 ? LINK : '#5a6a88', 0, 'metal'); };
    const chains = (x, y, z, w, d, to = 48) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) chain(x + sx * (w / 2 + .25), y - 1, z + sz * (d / 2 + .25), to); };
    chains(30, 6, 34, 10, 10); chains(-11, 18, 2, 10, 10); chains(-24, 8, 14, 16, 16, 30); chains(34.2, 5, 17, 3.6, 3.6, 30);
    // coral: a branching fan that glows at the tips
    const coral = (x, y, z, s, c, seed) => {
      K.box(x, y + s * .5, z, s * .35, s, s * .35, c, hash(seed) * 3, 'leaf');
      for (let k = 0; k < 4; k++) {
        const an = hash(seed, k) * TAU, l = s * (.5 + hash(k, seed) * .6), e = [x + Math.sin(an) * l, y + s * (.7 + k * .22), z + Math.cos(an) * l];
        K.beam([x, y + s * (.3 + k * .15), z], e, s * .2, tone(c, .9 + k * .08), 'leaf', 3);
        K.box(e[0], e[1] + s * .3, e[2], s * .16, s * .6, s * .16, c, an, 'leaf');
        K.glow(e[0], e[1] + s * .66, e[2], s * .2, s * .16, s * .2, tone(c, 1.35), an);
      }
    };
    // every shelf is the head of a coral-crusted rock column
    const reef = (x, y, z, w, d, seed, n = 2) => {
      for (let i = 0; i < 9; i++) {
        const an = i / 9 * TAU + seed, ex = x + Math.sin(an) * (w / 2 + .9), ez = z + Math.cos(an) * (d / 2 + .9), c = CORAL[(i + seed) % 5];
        coral(ex, y - 2.6 - hash(i, seed) * 2.4, ez, 1.1 + hash(seed, i) * .9, c, i + seed * 7);
      }
    };
    reef(0, 14, -3, 12, 9, 11, 1); reef(10.5, 26, -23, 6, 7, 12, 1); reef(6, -4, 20, 18, 18, 1, 3); reef(-24, 8, 14, 16, 16, 2, 2); reef(-4, 14, -20, 20, 16, 3, 3); reef(-34, -8, -18, 9, 9, 4, 1); reef(28, 4, -2, 12, 14, 5, 2); reef(-40.6, 8, 23, 4.6, 4.6, 6, 1); reef(-15.4, 14, -36.8, 4.6, 4.6, 7, 1); reef(30, 6, 34, 9, 9, 8, 1); reef(2, -4, 9.4, 3, 3.6, 9, 1); reef(-11, 18, 2, 9, 9, 10, 1);
    // each floor has its own glowing inlay: a shell spiral, curtain folds, the bell's eight-fold star, a compass
    for (let i = 0; i < 90; i++) { const t = i * .21, r = .5 + i * .074, c = i % 3 ? '#8a5aff' : '#c8a0ff'; K.lit(6 + Math.sin(t) * r, -4, 20 + Math.cos(t) * r, .34 + r * .06, .14, c, t, .004 + (i % 4) * .002); }
    for (let k = -3; k <= 3; k++) for (let i = 0; i < 22; i++) { const z = 8 + i * .58, x = -24 + k * 2 + Math.sin(i * .62 + k) * .55; K.lit(x, 8, z, .16, .52, k % 2 ? '#ff6ac8' : '#b84a98', Math.cos(i * .62 + k) * .5, .004 + (i % 2) * .002); }
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; for (let k = 1; k < 12; k++) { const r = k * .55, w = Math.sin(k / 12 * PI) * 1.5; K.lit(-4 + Math.sin(an) * r, 14, -20 + Math.cos(an) * r, w * .5 + .08, .5, i % 2 ? '#2ab8b0' : '#4affe8', an, .004 + i * .001); } }
    K.ringD(-4, 14, -20, 7, '#9affff', 40, .16, .014, true); K.ringD(-4, 26, -20, 3.4, '#ffffff', 28, .18, .004, true); K.ringD(-4, 26, -20, 1.6, '#ffc8f0', 14, .18, .008, true);
    for (let i = 0; i < 16; i++) { const an = i / 16 * TAU, l = i % 4 ? (i % 2 ? 1.4 : 2.4) : 4.4; K.decal(28 + Math.sin(an) * l / 2, 4, -2 + Math.cos(an) * l / 2, .26, l, i % 2 ? '#d8a868' : '#e8c890', an, .004 + i * .0008); }
    K.ringD(28, 4, -2, 4.6, '#ffb86a', 32, .18, .02, true);
    // stinging curtains drifting along the gallery's open sides
    for (const west of [true, false]) {
      const x0 = west ? -33.3 : -24, z0 = west ? 14 : 23.3;
      K.mover(x0, 14.5, z0, (b, l) => {
        for (let k = 0; k < 8; k++) {
          const dx = west ? 0 : -6 + k * 1.9, dz = west ? (k < 3 ? -7 + k * 1.3 : 6 + (k - 3) * .5) : 0;
          for (let j = 0; j < 9; j++) b.box(dx + Math.sin(j + k) * .16, -j * .7, dz, .2, .72, .2, j % 2 ? '#e86ac8' : '#a83a98');
          l.box(dx + Math.sin(9 + k) * .16, -6.4, dz, .28, .28, .28, '#ffd0f4'); l.box(dx, .5, dz, .5, .3, .5, '#ff9ae8');
        }
      }, (g, t) => { g.rotation[west ? 'z' : 'x'] = Math.sin(t * .9 + (west ? 0 : 2)) * .07; });
    }
    // THE MOTHER BELL: a vast violet dome over the under-bell, with the crown deck sitting on top of her
    const bx = -4, bz = -20;
    const RINGS = [[20.6, 11.6, '#5a2aa8'], [21.7, 11.3, '#6a34c0'], [22.8, 10.6, '#7a40d0'], [23.8, 9.4, '#8a4ee0'], [24.6, 7.8, '#9a62e8']];
    for (const [i, [y, r, c]] of RINGS.entries()) {
      const n = Math.round(r * 2.6);
      for (let k = 0; k < n; k++) {
        const an = k / n * TAU;
        K.box(bx + Math.sin(an) * r, y, bz + Math.cos(an) * r, TAU * r / n * (k % 3 === 0 ? .72 : 1.03), 1.15 - (k % 2) * .004, .5 + (k % 2) * .02, k % 3 === 0 ? tone(c, 1.28) : c, an, 'plain');
        if (k % 3 === 0) K.glow(bx + Math.sin(an) * (r + .3), y, bz + Math.cos(an) * (r + .3), .3, .8, .1, i % 2 ? '#ff9ae8' : '#8affff', an);
      }
    }
    for (let k = 0; k < 36; k++) { const an = k / 36 * TAU, x = bx + Math.sin(an) * 11.8, z = bz + Math.cos(an) * 11.8; K.glow(x, 19.75, z, .8, .5, .8, k % 2 ? '#ffb0f0' : '#ffe8ff', an); }
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.glow(bx + dx * 4.2, 25.15, bz + dz * 4.2, 2.2, .3, 2.2, '#d8a8ff', PI / 4);
    // her tentacles, swaying, and her four great ribbons
    K.mover(bx, 20.4, bz, (b, l) => {
      for (let k = 0; k < 16; k++) {
        const an = k / 16 * TAU + .1, x = Math.sin(an) * 10.6, z = Math.cos(an) * 10.6, len = Math.cos(an) > .3 ? 2 : 4 + (k % 3);
        for (let j = 0; j < len; j++) b.box(x + Math.sin(j * 1.3) * .2, -j * .62 - .3, z + Math.cos(j * 1.1) * .2, .26 - j * .02, .66, .26 - j * .02, j % 2 ? '#c07aff' : '#8a4ae0');
        l.box(x + Math.sin(len * 1.3) * .2, -len * .62 - .4, z, .3, .3, .3, k % 4 < 2 ? '#8affff' : '#ff9ae8');
      }
    }, (g, t) => { g.rotation.y = Math.sin(t * .5) * .09; g.position.y = 20.4 + Math.sin(t * 1.1) * .18; });
    for (const [dx, dz] of [[-12.6, -3], [12.8, -9], [-6, -12.8], [6, -12.8]]) for (let j = 0; j < 16; j++) { K.box(bx + dx + Math.sin(j * .7) * .7, 20.4 - j * 1.1, bz + dz + Math.cos(j * .5) * .4, 1.5 - j * .06, 1.14, .22, j % 2 ? '#e86ac8' : '#c84ab0'); if (j % 3 === 0) K.glow(bx + dx + Math.sin(j * .7) * .7, 20.4 - j * 1.1, bz + dz + Math.cos(j * .5) * .4 + .15, .3, .3, .06, '#ffe0f8'); }
    art.sparkle(bx, 19, bz, 9, ['#c8a0ff', '#ffffff', '#8affff'], 9); art.sparkle(bx, 27, bz, 6, ['#ff9ae8', '#ffffff'], 4);
    // bounce caps at the gust, glow shells, brass helmet posts, anchors
    for (const [x, y, z] of [[-1.4, -4, 13], [-19, 8, 19], [17, -8, 9], [10, 14, -15.5]]) { K.ringD(x, y, z, 1.35, '#ff9ae8', 14, .24, .02, true); K.ringD(x, y, z, .7, '#ffffff', 10, .18, .026, true); }
    K.on(() => posts.forEach(([x, y, z], i) => { K.box(x, y + .7, z, .4, 1.4, .4, '#8a5a18', 0, 'metal'); K.box(x, y + 1.7, z, .95, .8, .95, '#d8a030', 0, 'metal'); K.box(x, y + 2.15, z, .55, .16, .55, '#d8a030', 0, 'metal'); for (const [dx, dz] of [[0, .5], [.5, 0], [-.5, 0]]) { K.box(x + dx, y + 1.7, z + dz, dx ? .06 : .48, .48, dz ? .06 : .48, '#8a5a18', 0, 'metal'); K.glow(x + dx * 1.08, y + 1.7, z + dz * 1.08, dx ? .05 : .32, .32, dz ? .05 : .32, i % 2 ? '#8affff' : '#ffe08a'); } }));
    K.on(() => blocks.forEach(([x, y, z]) => { K.box(x, y + .3, z, 1.6, .6, 1.6, '#3a3a50', .2, 'stone'); K.box(x, y + .9, z, .24, 1.1, .24, '#7a7a98', 0, 'metal'); K.box(x, y + 1.32, z, 1.1, .2, .2, '#7a7a98', .2, 'metal'); for (const e of [-1, 1]) K.box(x + e * .52, y + .78, z - e * .1, .2, .5, .2, '#7a7a98', .2, 'metal', 0, e * .5); }));
    const shell = (x, y, z, s, c) => { for (let i = -3; i <= 3; i++) { K.box(x + Math.sin(i * .36) * s, y + Math.cos(i * .36) * s * .8, z, s * .34, s * .9, s * .2, i % 2 ? c : tone(c, 1.25), 0, 'bone', 0, -i * .36); K.glow(x + Math.sin(i * .36) * s * 1.5, y + Math.cos(i * .36) * s * 1.22, z, s * .16, s * .16, s * .16, '#ffffff'); } K.box(x, y - .1, z, s * .9, s * .34, s * .5, c, 0, 'bone'); };
    K.on(() => { shell(-37, -7, -15.4, 1.1, '#ff8ab0'); shell(-30.6, 8.6, 7, .6, '#ffd08a'); shell(31.6, 4.6, -8, .6, '#c89aff'); });
    art.sparkle(-37, -5.6, -15.4, 1, ['#ffd0e8', '#ffffff'], 3);
    // the doorstep and the throat under her: coral crowding both sides of the only way in, jelly lamps either hand
    for (const e of [-1, 1]) { for (let i = 0; i < 4; i++) coral(e * (4.4 + hash(i, e) * .8), 22, -8.4 - i * 1.5, 1 + hash(e, i) * .6, CORAL[(i + 2 + e) % 5], i * 9 + e); for (let j = 0; j < 4; j++) K.glow(e * 3.04, 15.4 + j * 1.5, -7.46, .3, .5, .08, j % 2 ? '#8affff' : '#ff9ae8'); }
    for (let k = -4; k <= 4; k++) K.glow(k * .8, 21.2 - Math.abs(k) * .12, -7.5, .5, .4, .5, k % 2 ? '#ff9ae8' : '#8affff', PI / 4);
    // the diving cradle is planked
    for (let i = 0; i < 12; i++) K.decal(30.75, 6, 29 + i * .84, 9.8, .78, i % 2 ? '#c89850' : '#a87a38', 0, .006, 'wood');
    // the vent: a ring of warm stones and a column of rising bubbles
    K.ringD(-1, -8, 4.5, 2, '#8affff', 18, .3, .02, true); K.ringD(-1, -8, 4.5, 1.1, '#ffffff', 12, .2, .03, true);
    K.mover(-1, -8, 4.5, (b, l) => { for (let i = 0; i < 16; i++) l.box(Math.sin(i * 2.4) * (.4 + (i % 4) * .3), i * 1.4, Math.cos(i * 2.4) * (.4 + (i % 4) * .3), .22, .22, .22, i % 2 ? '#d8ffff' : '#8ae8e8'); }, (g, t) => { g.position.y = -8 + (t * 4) % 1.4 * 1; g.rotation.y = t * .8; });
    // at the far ends of the coral caves: clumps that breathe light
    for (const [x, z, c] of [[22.8, -32, '#ff9ae8'], [-29.4, -12, '#8affff'], [10, -10, '#d8ff8a']]) { for (let i = 0; i < 9; i++) { const ex = x + Math.sin(i * 2.4) * (.5 + i * .16), ez = z + Math.cos(i * 2.4) * (.5 + i * .14), h = .2 + hash(i, x) * .7; art.box(ex, -8 + h / 2, ez, .16, h, .16, '#3a2a68', 'leaf'); art.glow(ex, -7.86 + h, ez, .34, .26, .34, i % 3 ? c : '#ffffff', 0, i, 0); } art.sparkle(x, -6.4, z, 1.2, [c, '#ffffff'], 2); }
    // the trench lamp
    K.glow(-34, -3.3, -18, .9, .9, .9, '#d8ff8a', PI / 4); art.fire(-37.4, -6.6, -21.4, ['#d8ff8a', '#8affc8'], 1); art.fire(-30.6, -6.6, -21.4, ['#d8ff8a', '#8affc8'], 1);
    // the wreck: broken mast, yard, torn sail, a crow's nest and the hull below
    K.on(() => { K.box(33.2, 11, -6, .8, 14, .8, '#5a3a24', 0, 'wood'); });
    K.box(30.2, 14.6, -8.6, 7, .4, .4, '#4a3020', .3, 'wood');
    for (let i = 0; i < 6; i++) K.box(27.4 + i * 1.1, 13 - (i % 3) * .5, -9 - i * .1, 1.08, 3 - (i % 3), .12, i % 2 ? '#c8c0a8' : '#a8a090', .3, 'cloth');
    K.drum(33.2, 17.6, -6, 18.4, 1.3, '#6a4228', 'wood'); K.glow(33.2, 19, -6, .4, .5, .4, '#ffb04a');
    // sea lamps crusted over the faces of the shelves and the trench
    const pocks = (x, z, len, along, y0, y1, face, seed) => {
      for (let i = 0; i < len * (y1 - y0) / 9; i++) {
        const u = .6 + hash(seed, i) * (len - 1.2), y = y0 + .5 + hash(i, seed) * (y1 - y0 - 1.2), s = .14 + hash(i, seed, 2) * .26, px = along ? x + face * .07 : x + u, pz = along ? z + u : z + face * .07, c = CORAL[(i + seed) % 5];
        art.glow(px, y, pz, along ? .08 : s, s, along ? s : .08, c);
        if (i % 3 === 0) art.box(px, y - s, pz, along ? .12 : s * .7, s * 1.6, along ? s * .7 : .12, tone(c, .6), 'leaf');
      }
    };
    pocks(-3, 30, 18, false, -8, -4, 1, 1); pocks(-33, 22.5, 16.5, false, -8, 8, 1, 2); pocks(-15, -12, 22, false, -8, 14, 1, 3);
    pocks(7.5, -28.5, 10, true, -8, 13, 1, 4); pocks(22.5, 4.5, 12, false, -8, 4, 1, 5); pocks(-16.5, 7.5, 10.5, false, -8, 18, 1, 6);
    pocks(25.5, 39, 10.5, false, -8, 6, 1, 7); pocks(-6, -3, 10.5, true, -8, 18, 1, 8); pocks(-45, -43.4, 90, false, -6, 26, 1, 9);
    // the diving cradle's winch and pipes, and the chains it hangs by
    K.on(() => { K.box(34.2, 7.2, 37.8, 1.2, 2.4, 1.2, '#8a5a18', 0, 'metal'); K.box(34.2, 8.7, 37.8, 1.6, .6, .9, '#d8a030', 0, 'metal'); K.box(34.4, 6.8, 30.4, .8, 1.6, .8, '#7a8aa8', 0, 'metal'); });
    for (const [x, z] of [[24.4, 39.4], [35.8, 39.4]]) { chain(x, 6, z, 30); K.glow(x, 12, z, .5, .7, .5, '#4ad8c0'); }
    // little jellies adrift in three shoals, some knotted together
    const drift = [[-14, 4, 26, 1.4], [14, 9, 6, 1], [20, -1, -18, 1.8], [-32, 2, -2, 1.2], [14, 20, -4, .9], [-22, 23, -8, 1.5], [42, 16, -12, 2], [-40, 14, -30, 2.4], [24, 31, -32, 1.6], [-30, 30, 6, 1.1]];
    K.mover(0, 0, 0, (b, l) => drift.forEach(([x, y, z, s], i) => {                              // one shoal mesh: fewer draw calls
      const c = CORAL[(i + 2) % 5];
      l.box(x, y, z, s, s * .5, s, c); l.box(x, y + s * .32, z, s * .66, s * .24, s * .66, tone(c, 1.2));
      for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) b.box(x + (k < 2 ? -1 : 1) * s * .3 + Math.sin(j + k) * .08, y - s * .35 - j * s * .34, z + (k % 2 ? -1 : 1) * s * .3, s * .1, s * .34, s * .1, tone(c, .75));
    }), (g, t) => { g.position.y = Math.sin(t * .8) * .8; g.position.x = Math.sin(t * .23) * 1.2; });
    // kelp climbing from the floor of the sea, and far reefs
    for (let i = 0; i < 46; i++) { const x = (hash(i, 1) - .5) * 92, z = (hash(i, 2) - .5) * 92, top = -5 + hash(i, 3) * 6; for (let y = -8, j = 0; y < top; y += 1.6, j++) K.box(x + Math.sin(j * .8 + i) * .5, y + .8, z, .5, 1.7, .2, j % 2 ? '#1a6a5a' : '#12503f', i, 'leaf'); art.glow(x + Math.sin((top + 8) / 2 + i) * .5, top + .6, z, .3, .3, .3, CORAL[i % 5]); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, r = 60 + hash(i) * 14, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 10 + hash(i, 4) * 22; art.far(x, -20 + h / 2, z, 4 + hash(i, 5) * 4, h, 4, '#123a5c', 'stone', 0, a, 0); art.far(x, -20 + h, z, 6, 3, 6, '#1a4c70', 'stone', 0, a + .7, 0); art.far(x + 2, -20 + h + 3, z, 1.2, 5, 1.2, '#1a4c70', 'stone', 0, a, .3); if (i % 2) art.glow(x * .95, -20 + h * .8, z * .95, .5, .5, .5, CORAL[i % 5]); }
  };
  return map;
})();

/* =====================================================================================================
   58. seed: the root mound at the torn edge of the world. Hills of earth and root, hollows you walk into,
   the sapling's trunk to climb inside, grown vines, and past the tear: nothing at all.
   ===================================================================================================== */
const seed = (() => {
  const P = ways(plan());
  const G = ground(P, { base: -12, y: 0, skin: 'loam', rock: 'earth' });
  // the rim of old hills (low to the south), and the torn edge to the east
  [[-42, -42, 11, 14], [-24, -45, 8, 26], [-45, -12, 7, 12], [-45, 18, 6, 7], [-42, 42, 9, 4], [10, -45, 7, 8], [-10, 44, 6, 2]].forEach(([x, z, r, y]) => G.knob(x, z, r, y));
  G.lv(-34.5, 6, -18, 22.5, 10);                     // leaf funnel mound
  G.lv(-15, -22.5, 3, -6, 20);                       // first crown
  G.lv(15, -36, 25.5, -24, 32);                      // bud top
  G.lv(24, -15, 39, -1.5, 6);                        // the torn shelf
  G.lv(4.5, -21, 15, -12, 25);                      // the bite jetty
  G.lv(3, -16.5, 4.5, -12, 20);                      // the foot of its vine
  G.lv(4.5, -30, 9, -21, 25);                        // and the root shelf under the high bough
  G.lv(27, -22.5, 36, -16.5, 16);                    // a perch only the seed puffs reach
  G.lv(-40.5, -27, -27, -15, -5);                    // the grub pit, with room to walk round the nest
  G.up(-12, 15, -10.5, 16.5, 7);                     // a root-bound slot under the funnel mound, filled
  // THE TWO ROOT GATES: the sapling's landing below the crown, and the bough landing before the bud
  G.lv(-12, -1.5, 0, 4.5, 20); G.lv(-9, -7.5, -3, -1.5, 20);
  G.up(-12, -7.5, -9, -1.5, 27); G.up(-3, -7.5, 0, -1.5, 27);
  G.lv(3, -39, 9, -30, 32); G.lv(9, -36, 15, -31.5, 32);
  G.up(9, -39, 15, -36, 38); G.up(9, -31.5, 15, -27, 38);
  G.void(39, -45, 45, 45);                           // the tear
  G.lv(34.5, 1.5, 39, 21, -8);                         // the crack the vine bridge spans
  G.knob(-16, 33, 4.5, 4); G.knob(22, 36, 4, 3);      // root knuckles
  const q = { skin: 'root' };
  G.trail('S-A', [[29, 0, 26.6], [23, 0, 21], [16.6, 0, 23]], 4.5, q);
  G.trail('S-E', [[31, 0, 21], [27, 3, 10], [27, 6, -2]], 4.5, q);
  G.trail('A-B', [[-1, 0, 27], [-9, 4.5, 20.5], [-18.5, 10, 13]], 4.5, q);
  G.trail('B-F', [[-19, 10, 10], [-9, 15, 14], [-10, 20, 2]], 4.5, q);
  G.trail('A-E', [[14.6, 0, 16.2], [21.5, 3, 8], [26.5, 6, -2]], 4.5, q);
  G.trail('B-H', [[-33, 10, 7], [-42, 4, -3], [-41, -1, -14], [-33, -5, -15]], 4.5, q);
  // hollows under the roots
  G.cave('hollow-w', [[-37, 0, 15], [-26, 0, 13], [-16, 0, 5]], 5, 5.5);
  G.cave('hollow-c', [[-19, 0, -10], [-6, 0, -16], [6, 0, -12]], 5, 6);
  for (const [x0, z0, x1, z1, y, skin] of [[-34.5, 6, -18, 22.5, 10, 'leaf'], [-15, -22.5, 3, -6, 20, 'crown'], [15, -36, 25.5, -24, 32, 'bud'], [24, -15, 39, -1.5, 6, 'torn'], [4.5, -30, 15, -12, 25, 'jetty'], [-12, -7.5, 0, 4.5, 20, 'bark'], [3, -39, 15, -30, 32, 'bark']]) G.paint(x0, z0, x1, z1, y, { skin });
  P.room(8, 0, 24, 18, 16, { h: 6.5, roof: 'cave', floor: false, skin: 'hollow', doors: [
    { side: 'e', at: -1, w: 4, h: 4 }, { side: 'n', at: 6.6, w: 3.4, h: 4 }, { side: 'n', at: -6, w: 3.6, h: 4 }, { side: 'w', at: 3.4, w: 3.8, h: 4 }] });   // A root hollow
  P.room(-34, -5, -20.5, 9, 9, { h: 4, roof: 'dome', floor: false, skin: 'grub', doors: [{ side: 's', at: 0, w: 3.6 }, { side: 'e', at: 0, w: 3.6 }] });   // H grub nest
  // up: climb the sapling inside its hollow trunk, ride a seed puff, take the root way; on from the crown, the vine or the pod
  P.climb('A-F', [-5.5, 4.5], [-1.5, 4.5], 0, 20, 0, 'vine');
  P.pad('puff', [4, 0, 9], [-2.5, 20, 2], { kind: 'leaf' });
  P.lad('C-X', 4.5, -14, 20, 25, -PI / 2, { style: 'vine' });
  P.climb('X-F', [4.5, -30], [8.5, -30], 25, 32, 0, 'vine');
  P.climb('crack', [34.5, 10], [34.5, 14], -8, 0, PI / 2, 'vine');           // a root ladder out of the crack
  P.ride('C-F2', [0, 20, -20], [[0, 34, -20], [3, 35, -29], [6, 32, -33]], { look: 'balloon', color: '#c8f070', speed: 6 });
  P.zip('X-E', [14.5, 25, -13], [29, 6, -9], { shortcut: true });
  P.zip('T-S', [20, 32, -24.5], [33, 0, 24], { shortcut: true });
  P.zip('X-S', [12.6, 25, -13], [30.6, 0, 27], { shortcut: true });
  // LIVING PATHS: watered sprouts grow into bridges and ladders, and wilt again
  const grow = flag => ({ flag, on: true, secs: 2.5 });
  P.br('vine-E-S', [35.4, 6, -1.4], [37.6, 0, 21.4], 3, { id: 'vine_es', skin: 'vine', sag: .25, look: 'rope', when: grow('vineA'), shortcut: true });
  P.lad('vine-A-B', -1.4, 29, 0, 10, PI / 2, { style: 'vine', when: grow('vineB') });
  P.deck(-3.8, 10, 28.6, 3.2, 3, { id: 'vine_leaf', skin: 'vine', open: true });
  P.br('vine-B', [-5.2, 10, 28.4], [-18.2, 10, 20.5], 3, { id: 'vine_walk', skin: 'vine', sag: .2, look: 'rope', when: grow('vineB') });
  // two leaf pads to a nest only the green hand can reach
  [[-23, 20, -28], [-21, 20, -31.6]].forEach(([x, y, z], i) => P.disc(x, y, z, 1.5, { id: 'bud' + i, skin: 'vine', open: true, hold: 'none', when: grow('vineA') }));
  P.deck(-22, 20, -24.6, 3, 3.6, { skin: 'branch', open: true });
  P.path('to-leaf', [[-13.6, 20, -20.6], [-21, 20, -24]], 3, { skin: 'branch', look: 'plank' });
  P.deck(-18, 20, -35.4, 5, 5, { skin: 'leaf', open: true });
  P.deck(-4, 20, -36.5, 5, 4, { skin: 'leaf', open: true });
  P.path('to-seed', [[-7, 20, -21.4], [-13, 20, -29], [-6.4, 20, -36]], 3, { skin: 'branch', look: 'plank' });
  P.deck(38, 6, -15, 4.4, 4.4, { skin: 'torn', open: true });

  const cups = [[1.2, 0, 17.8], [15, 0, 30], [-33, 10, 8], [-20.8, 10, 6.8], [-13.8, 20, -7.6], [1.6, 20, -20.6], [34.6, 6, -12.6], [6.2, 25, -18]];
  for (const [x, y, z] of cups) P.bump(x, y, z, 1.2, 1.1);
  P.bump(36.2, 0, 29.4, 1.6, 1.6);                                     // the sleeping snail
  const roots = [[1, 0, 30.2], [15.2, 0, 18]];
  for (const [x, y, z] of roots) P.bump(x, y, z, 1.4, 2.4);

  for (const [x, z] of [[-.1, 17.1], [-.1, 20], [16, 17.2]]) P.bump(x, 0, z, .9, .7, 1.5);
  const sites = {
    a: site(8, 0, 24, 14, 13), b: site(-26, 10, 14, 15, 15), c: site(-6, 20, -14, 16, 14), top: site(20.2, 32, -30, 8, 8),
    lm: site(-4, 20, -21, 3, 3), hide: site(-34, -5, -20, 8, 8), npc: site(31, 0, 25, 2, 2), s0: site(-24, 10, 6.2, 1, 1), s1: site(-14.8, 20, -12, 1, 1)
  };
  const map = {
    id: 'seed', name: 'The Seed of the World', line: 'The seed will not sprout while everyone is frightened.', cast: 'seed', arriveName: 'The budding root arch', homeHint: 'Walk under the budding arch',
    theme: { sky: ['#14284e', '#f4c4a0'], fog: [50, 150], sun: '#fff0c8', light: [1, .97, .9], air: ['#d8ff8a', '#fff2b0', '#8affd8'], abyss: { type: 'cloud', colors: ['#4a7a6a', '#7aaa8a', '#d8ecc8'] } },
    floorY: -20, feel: 'open', land: G.land, bottomless: [{ rect: [42, 0, 6, 90] }],
    palette: { top: '#8a6a44', side: '#5c4028', under: '#342214', trim: '#c8e070', pattern: 'wood' },
    skins: {
      loam: { top: '#6a8a40', side: '#6a4428', under: '#322010', trim: '#b8e060', pattern: 'leaf' },
      earth: { top: '#7a5a38', side: '#6e4a30', under: '#2c1a0c', trim: '#c8e070', pattern: 'stone' },
      moss: { top: '#5a9a48', side: '#6a4a2c', under: '#3a2614', trim: '#b8e868', pattern: 'leaf' },
      hollow: { top: '#9a7048', side: '#5a3c24', under: '#321f10', trim: '#e8c078', pattern: 'wood', wall: '#6a4628', roof: '#3a6a34' },
      leaf: { top: '#3a8a52', side: '#24603a', under: '#123820', trim: '#c8f070', pattern: 'leaf' },
      crown: { top: '#78b850', side: '#4a7a30', under: '#2a4818', trim: '#f0ffa0', pattern: 'leaf' },
      bud: { top: '#f0c868', side: '#d86a80', under: '#8a3450', trim: '#fff2c8', pattern: 'leaf' },
      grub: { top: '#6a5a40', side: '#46382a', under: '#241c12', trim: '#d8b878', pattern: 'stone', wall: '#5a4430', roof: '#4a6a30' },
      torn: { top: '#a89878', side: '#5a4a68', under: '#1a1038', trim: '#d8a8ff', pattern: 'stone' },
      jetty: { top: '#c89a5c', side: '#8a6030', under: '#4a3014', trim: '#c8f070', pattern: 'wood' },
      root: { top: '#a87c50', side: '#70502e', under: '#402a14', trim: '#d8b070', pattern: 'wood' },
      bark: { top: '#8a5c38', side: '#5c3a20', under: '#36200e', trim: '#b8e060', pattern: 'wood' },
      branch: { top: '#b89060', side: '#7a5832', under: '#463018', trim: '#d0f078', pattern: 'wood' },
      pod: { top: '#d8e860', side: '#90a830', under: '#566818', trim: '#fffcc0', pattern: 'leaf' },
      vine: { top: '#7ae05a', side: '#2e9a40', under: '#145024', trim: '#ffb0d0', pattern: 'leaf' }
    },
    pieces: P.pieces, walks: P.walks,
    start: [34, 0, 28], exit: [10, 25, -14],
    checkpoints: [[34, 0, 28], [8, 0, 24], [-26, 10, 14], [-6, 20, -14], [20.2, 32, -30], [10, 25, -14], [30, 6, -8], [-34, -5, -20], [2, 0, 11], [-6, 20, 1], [6, 32, -35]],
    sites, graph: 'a|b > c > top',
    flags: ['vineA', 'vineB'],
    switches: [
      { flag: 'vineA', k: 'valve', at: [33, 6, -2.4], mode: 'timed', secs: 40 }, { flag: 'vineB', k: 'valve', at: [15, 0, 26.6], mode: 'timed', secs: 40 },
      { flag: 'vineB', k: 'valve', at: [-19.6, 10, 21], mode: 'timed', secs: 40 }, { flag: 'vineA', k: 'valve', at: [-13.4, 20, -18.2], mode: 'timed', secs: 40 }],
    gates: [{ id: 'g1', x: -6, y: 20, z: -4.5, w: 6, yaw: 0, needs: ['a', 'b'], any: true }, { id: 'g2', x: 12, y: 32, z: -33.75, w: 4.5, yaw: PI / 2, needs: ['c'] }],
    volumes: [{ k: 'wind', x: 31, y: 6, z: -13.5, w: 4, h: 11, d: 4, v: [0, 9, 0] }],
    zones: [{ x: -6, y: 20, z: -14, r: 7, yaw: 0, pitch: .34, dist: 9.4 }, { x: -6, y: 20, z: 1.5, w: 12, d: 6, h: 6, yaw: 0, pitch: .55, dist: 8.4 }, { x: 30, y: 6, z: -8, r: 6, yaw: -.7, pitch: .55, dist: 9.6 }, { x: 18, y: 32, z: -30, r: 5, yaw: 0, pitch: .7, dist: 8.6 }],
    secrets: [[-4, 20, -37], [-18, 20, -36], [39, 6, -16]],
    chests: [[-2.6, 20, -37.4], [-19.4, 20, -37], [39, 6, -13.6], [-36.6, -5, -22.6]],
    nooks: [[-2.6, 20, -37.4], [-19.4, 20, -37], [39, 6, -13.6], [-36.6, -5, -22.6], [31.5, 16, -20], [-6, 0, -16]],
    props: ['curled-leaf dew cups', 'soil balls', 'root threads', 'bread fruit', 'moss pillows'],
    mechanic: { id: 'vine_grow', family: 'growth' },
    find: { id: 'old_snail', name: 'The Snail Older Than The Tree', at: [34, 0, 29], r: 2.2, v: 'CARRY', p: { at: { x: 37, y: 0, z: 23 }, to: { x: 34.4, y: 0, z: 29 } } }
  };
  finish(map, [34, 0, 30.6, PI], [10, 25, -17.6, 0]);

  map.art = art => {
    const K = painter(map, art), R = art.R;
    const BARK = ['#7a5030', '#6a4428', '#8a5c38'], LEAF = ['#3a9a4a', '#58b848', '#2a7a44', '#8ad050', '#4aaa68'], BLOOM = ['#ffb0d0', '#fff2a0', '#ffffff', '#c8a8ff'];
    const leafBall = (x, y, z, r, seed) => { K.ball(x, y, z, r, LEAF[seed % 5], 'leaf'); if (seed % 3 === 0) K.glow(x + r * .5, y + r * .72, z + r * .5, .3, .3, .3, BLOOM[seed % 4]); };
    // a great root or branch: a bar that thins as it goes
    const limb = (pts, t0, t1, seed) => { for (let i = 0; i + 1 < pts.length; i++) K.beam(pts[i], pts[i + 1], t0 + (t1 - t0) * i / (pts.length - 1), BARK[(seed + i) % 3], 'bark', 2.2); };
    // roots crawling down the faces of the mounds
    for (const [x, z, yaw, top, foot, len] of [[-34, 22.6, 0, 10, 0, 16], [-15, -5.9, 0, 20, 0, 3], [0, -5.9, 0, 20, 0, 3], [-12, 4.6, 0, 27, 0, 4], [-4, 4.6, 0, 27, 0, 4], [24.5, -1.4, 0, 6, 0, 2], [32, -1.4, 0, 6, 0, 6], [27, -16.4, 0, 16, 6, 9], [9, -11.9, 0, 25, 20, 6], [15, -23.9, 0, 32, 0, 10], [9, -26.9, 0, 38, 32, 6]])
      for (let u = .5, i = 0; u < len; u += 1.7, i++) {
        let px = x + u, y = top;
        for (let k = 0; y > foot + .3; k++) { const h = Math.min(2.2, y - foot), nx = x + u + Math.sin(k * 1.3 + i) * .5; art.box((px + nx) / 2, y - h / 2, z + .12, .34 - Math.min(.18, k * .03), h + .2, .3, BARK[(i + k) % 3], 'bark', 0, 0, Math.atan2(nx - px, h)); px = nx; y -= h; }
        if (i % 3 === 0) art.glow(px, top - 1.2 - hash(i, x) * 3, z + .3, .2, .2, .1, BLOOM[i % 4]);
      }
    // THE SAPLING'S TRUNK, hollow: the far half stands open to you, and the stair winds up inside it
    const tx = -6, tz = 4;
    for (let y = 0, i = 0; y < 15; y += 3.4, i++) {
      for (let k = 0; k < 18; k++) {
        const a = k / 18 * TAU, south = Math.cos(a) > -.15;
        if (south || (k + i) % 7 === 3 || (y < 9 && Math.cos(a) < -.9)) continue;
        const r = 9.6 - Math.max(0, y) * .045 + (k % 2) * .3;
        K.box(tx + Math.sin(a) * r, y + 1.7, tz + Math.cos(a) * r, TAU * r / 18 * 1.04, 3.42, 1.1, BARK[(k + (i % 2)) % 3], a, 'bark');
        if (k % 3 === 0) K.box(tx + Math.sin(a) * (r + .62), y + 1.7, tz + Math.cos(a) * (r + .62), .5, 3.4, .4, '#54341c', a, 'bark');
      }
    }
    for (let k = 0; k < 8; k++) { const a = PI * .6 + k / 8 * PI * .8, x = tx + Math.sin(a) * 9.3, z = tz + Math.cos(a) * 9.3; K.glow(x, 3 + k % 3 * 5, z, .7, 1.1, .7, '#ffe08a', a); }
    // boughs out to the sides, well clear of the eye on the crowns above
    [PI * .46, PI * .62, -PI * .46, -PI * .66, PI * .3, -PI * .3].forEach((a, k) => {
      const r = 9.4, at = (d, y) => [tx + Math.sin(a) * d, y, tz + Math.cos(a) * d];
      limb([at(r * .9, 14), at(r + 5, 20 + (k % 3) * 2), at(r + 11, 23 + (k % 4) * 3)], 1.5, .6, k);
      const e = at(r + 11, 25 + (k % 4) * 3), m = at(r + 7, 24 + (k % 3) * 2);
      leafBall(e[0], e[1], e[2], 2.6 + hash(k) * 1.6, k); leafBall(m[0], m[1], m[2], 1.6, k + 2); leafBall(e[0] + 2, e[1] - 1, e[2] - 1.6, 1.5, k + 1);
    });
    // THE LANDMARK: the glowing seed in its cradle of roots, behind the first crown
    const sx = -3, sz = -30;
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; if (Math.cos(a) > .55) continue; limb([[sx + Math.sin(a) * 8, -10, sz + Math.cos(a) * 7], [sx + Math.sin(a) * 7, 10, sz + Math.cos(a) * 5.4], [sx + Math.sin(a) * 5.4, 25, sz + Math.cos(a) * 4], [sx + Math.sin(a) * 4, 30, sz + Math.cos(a) * 3], [sx + Math.sin(a) * 2.2, 35.6, sz + Math.cos(a) * 1.8]], 1.9, .6, i); }
    for (let i = 0; i < 4; i++) K.drum(sx, -6 + i * 3.5, sz, -2.5 + i * 3.5, 2.6 - i * .2, BARK[i % 3], 'bark', i * .3);
    K.drum(sx, 8, sz, 21.6, 1.5, BARK[1], 'bark');
    K.mover(sx, 27, sz, (b, l) => {
      for (const [y, r, c] of [[-4.6, 1.1, '#e89a20'], [-3.7, 2.1, '#f8b428'], [-2.4, 2.9, '#ffc838'], [-.9, 3.3, '#ffd848'], [.7, 3.1, '#ffe458'], [2.2, 2.5, '#fff070'], [3.4, 1.7, '#fff690'], [4.3, 1, '#fcffb0'], [5, .45, '#ffffff']]) for (const t of [0, PI / 4]) l.box(0, y + t * .02, 0, r * 1.7, 1.25, r * 1.7, c, 'plain', 0, t, 0);
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; l.box(Math.sin(a) * 3.05, -.6, Math.cos(a) * 3.05, .18, 4.4, .18, '#d8ff70', 'plain', 0, a, 0); }
    }, (g, t) => { const q = 1 + Math.sin(t * 1.6) * .035; g.scale.set(q, q, q); g.rotation.y = t * .12; g.position.y = 27 + Math.sin(t * .8) * .25; });
    art.sparkle(sx, 28, sz, 5.4, ['#fff2a0', '#d8ff8a', '#ffffff'], 14);
    for (let i = 0; i < 3; i++) K.box(sx + Math.sin(i * 2.1) * 3.4, 31.6 + i * .6, sz + Math.cos(i * 2.1) * 2.4 - 1, 2.6, .2, 1.2, LEAF[i + 1], i * 2.1, 'leaf', .2, .3);
    // root arches: the way in, and the ones you walk under on the paths
    const arch = (x, y, z, yaw, w, h, seed) => {
      const sxa = Math.cos(yaw) * w / 2, sza = -Math.sin(yaw) * w / 2;
      for (const e of [-1, 1]) limb([[x + sxa * e * 1.3, y - 4, z + sza * e * 1.3], [x + sxa * e, y + h * .55, z + sza * e], [x + sxa * e * .62, y + h * .92, z + sza * e * .62], [x, y + h + .3, z]], 1.1, .5, seed);
      for (let i = 0; i < 7; i++) { const u = i / 6 * 2 - 1; K.box(x + sxa * u * .8, y + h - Math.abs(u) * 1.1 - .2, z + sza * u * .8, .34, .5, .34, BLOOM[(i + seed) % 4], i, 'leaf'); }
      for (let i = 0; i < 4; i++) leafBall(x + sxa * (i / 1.5 - 1), y + h + .6 + (i % 2) * .4, z + sza * (i / 1.5 - 1), .7, seed + i);
    };
    arch(34, 0, 32.4, 0, 7, 6.4, 1); arch(23, 0, 21.2, PI / 2 - .2, 5, 4.6, 2); arch(2, 0, 12, 0, 5, 4.8, 3); arch(10, 25, -20, 0, 6, 5.6, 4);
    // seed puffs rising off the torn shelf to the high perch
    K.mover(31, 6, -13.5, (b, l) => { for (let i = 0; i < 12; i++) { const x = Math.sin(i * 2.4) * (.4 + (i % 3) * .5), z = Math.cos(i * 2.4) * (.4 + (i % 3) * .5); l.box(x, i * .95, z, .34, .34, .34, '#fffbe8', 'plain', 0, PI / 4, 0); b.box(x, i * .95 - .3, z, .05, .4, .05, '#8ad050'); } }, (g, t) => { g.position.y = 6.2 + (t * 2.2) % .95; g.rotation.y = t * .9; });
    K.ringD(31, 6, -13.5, 1.8, '#f0ffa0', 18, .26, .03, true);
    // root arches lace themselves over both gates
    for (const [x, y, z, yaw] of [[-6, 27, -4.5, 0], [12, 38, -33.75, PI / 2]]) { const ax = Math.cos(yaw), az = -Math.sin(yaw); for (let i = -3; i <= 3; i++) { leafBall(x + ax * i * 1.5, y + 1.4 - i * i * .14, z + az * i * 1.5, 1, i + 9); K.glow(x + ax * i * 1.1, y - .2 - (i % 2) * .4, z + az * i * 1.1, .3, .3, .3, BLOOM[(i + 4) % 4]); } }
    // toadstools and glow-moss in the root hollows and the grub nest
    for (const [x, y, z] of [[-6, 0, -17.8], [5.6, 0, -10.6], [-18, 0, -8.6], [-36, 0, 16.6], [-37, -5, -22.6], [-30.8, -5, -17.4], [34, 16, -21], [-17.4, 10, 21]]) { for (let i = 0; i < 6; i++) { const ex = x + Math.sin(i * 2.4) * (.3 + i * .14), ez = z + Math.cos(i * 2.4) * (.3 + i * .12), h = .18 + hash(i, x) * .4; art.box(ex, y + h / 2, ez, .14, h, .14, '#f0e8c8', 'bone'); art.glow(ex, y + h + .08, ez, .44, .18, .44, i % 2 ? '#8ae8ff' : '#d8ff8a', 0, i, 0); } }
    // inside the root hollow: hanging roots, fireflies, moss pillows round the walls
    for (let i = 0; i < 26; i++) { const x = .4 + hash(i, 5) * 15, z = 17 + hash(i, 6) * 14, l = .5 + hash(i, 7) * 1.4; if (Math.hypot(x - 8, z - 24) < 3) continue; K.box(x, 6.4 - l / 2, z, .16, l, .16, i % 3 ? '#8a6038' : '#4a8a40', i); if (i % 4 === 0) K.glow(x, 6.3 - l, z, .24, .24, .24, '#ffe88a'); }
    art.sparkle(8, 3, 24, 6, ['#fff2a0', '#d8ff8a'], 4);
    // the floor of the hollow is the old wood's own rings, with sap light in the oldest
    for (let i = 1; i <= 6; i++) K.ringD(8 + Math.sin(i) * .18, 0, 24 + Math.cos(i * 1.7) * .15, i * 1.02, i % 2 ? '#c89a64' : '#6a4426', 14 + i * 6, i % 2 ? .2 : .12, .004 + i * .001);
    K.ringD(8, 0, 24, .5, '#d8ff8a', 10, .18, .02, true);
    for (let i = 0; i < 5; i++) { const a = i * 1.31 + .4; K.decal(8 + Math.sin(a) * 4, 0, 24 + Math.cos(a) * 4, .14, 4.4, '#543420', a, .014 + i * .0008); }
    K.on(() => { for (const [x, z] of [[-.1, 17.1], [-.1, 20], [16, 17.2]]) { K.box(x, .28, z, .9, .5, 1.5, '#5aaa50', 0, 'leaf'); K.box(x, .58, z, .7, .2, 1.1, '#8ad060', 0, 'leaf'); } });
    K.on(() => roots.forEach(([x, y, z], i) => { K.box(x, y + 1.2, z, .8, 2.4, .8, '#6a4628', .4, 'bark'); K.box(x, y + .4, z, 1.4, .8, 1.4, '#5a3a20', .9, 'bark'); K.box(x, y + 2.6, z, 1.3, .5, 1.3, LEAF[i], .2, 'leaf'); }));
    // curled-leaf dew cups, soil balls and bread fruit
    K.on(() => cups.forEach(([x, y, z], i) => {
      if (i % 3 === 1) { K.ball(x, y + .55, z, .6, '#6a4228', 'sand'); K.box(x, y + 1.2, z, .12, .4, .12, '#58b848'); K.box(x + .2, y + 1.4, z, .4, .08, .24, '#8ad050', .3, 'leaf', 0, .4); }
      else if (i % 3 === 2) { K.ball(x, y + .5, z, .52, '#e8b060', 'sand'); K.box(x, y + 1, z, .44, .14, .44, '#fff0c0', .5); K.box(x + .1, y + 1.14, z, .1, .24, .1, '#4a8a30'); }
      else { K.box(x, y + .14, z, 1.3, .24, 1.3, '#3a8a44', .5, 'leaf'); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + .5; K.box(x + Math.sin(a) * .56, y + .55, z + Math.cos(a) * .56, 1, .8, .14, k % 2 ? '#58b848' : '#4aa850', a, 'leaf'); } K.glow(x, y + .5, z, .7, .16, .7, '#8ae8ff', .5); }
    }));
    // the sleeping snail older than the tree
    K.on(() => { K.box(36.2, .35, 29.4, 1, .6, 2.2, '#c8b890', .2, 'fur'); K.box(36, .9, 30.4, .7, .7, .6, '#d8c8a0', .2); for (const e of [-.2, .2]) K.box(36 + e, 1.45, 30.5, .1, .5, .1, '#d8c8a0'); for (const [r, c, o] of [[1.5, '#8a5a78', 0], [1.1, '#b87a98', .14], [.7, '#d8a0b8', .26], [.34, '#f0c8d8', .34]]) { K.box(36.3, 1.3, 29, .7 + o, r, r, c, .2, 'stone'); K.box(36.3, 1.3, 29, .66 + o, r * 1.2, r * .66, c, .2, 'stone'); } });
    art.sparkle(36.2, 2.6, 30, .8, ['#f8fff0', '#d8f0e0'], 1.2);
    // the watering sprouts beside each valve
    for (const s of map.switches) { const [x, y, z] = s.at; K.lit(x, y, z + .9, .7, .7, '#8ae8ff', PI / 4, .012); K.ringD(x, y, z, 1.05, s.flag === 'vineA' ? '#8aff6a' : '#ffb0d0', 14, .16, .014, true); }
    // where a living path will grow, faint runners mark the way
    for (const [p, q] of [[[35.4, 6, -1.4], [37.6, 0, 21.4]], [[-5.2, 10, 28.4], [-18.2, 10, 20.5]]]) for (const pt of K.cord(p, q, '#4a9a40', 1.4, .1, 2)) K.glow(pt[0], pt[1], pt[2], .24, .24, .24, '#d8ff8a');
    for (let y = .6; y < 10; y += .7) K.box(-1.7 + Math.sin(y * 2) * .15, y, 29, .12, .75, .12, '#3a8a44', y, 'leaf');
    // THE TORN EDGE: the bite out of the world, with the night showing through
    const bx = 41, bz = -10;
    for (let i = 0; i < 34; i++) {
      const a = PI * .05 + i / 33 * PI * .9 + PI * .0, r = 9 + (i % 2) * 1.2, x = bx - Math.sin(a) * 3 + 6, z = bz - Math.cos(a) * r - 6, y = 10 + Math.sin(a) * 9;
      K.box(x, y, z + 0, 1.3, 1.6 + (i % 3), 1.3, i % 2 ? '#6a9a48' : '#8a6a48', i, 'stone', .3, .4);
      if (i % 2) K.glow(x - .5, y - .6, z + .4, .34, .9, .34, '#d8a8ff', i);
    }
    for (let i = 0; i < 60; i++) { const x = 40 + hash(i, 1) * 9, y = -6 + hash(i, 2) * 24, z = -34 + hash(i, 3) * 38; art.glow(x, y, z, .16, .16, .16, i % 5 ? '#ffffff' : '#d8a8ff'); }
    for (let i = 0; i < 12; i++) { const x = 39 + hash(i, 4) * 8, y = 0 + hash(i, 5) * 16, z = -28 + hash(i, 6) * 28, s = .8 + hash(i, 7) * 1.8; K.mover(x, y, z, (b) => { b.box(0, 0, 0, s, s * .5, s, '#5a9a48', 'leaf', .2, 0, .15); b.box(0, -s * .5, 0, s * .8, s * .6, s * .8, '#6a4a2c', 'stone', .2, .4, .15); }, i % 3 === 0 ? (g, t) => { g.position.y = y + Math.sin(t * .5 + i) * .8; g.rotation.y = t * .1; } : undefined); }
    for (let i = 0; i < 16; i++) K.decal(35.4 + hash(i) * .4, 6, -14 + i * .82, .5 + hash(i, 2) * .6, .8, '#140a2c', hash(i, 3), .02 + (i % 2) * .002);
    // bread-fruit boughs over the crowns, to the back and sides
    for (const [p, q, r] of [[[-15, 14, -20], [-24, 32, -28], 3], [[3, 16, -23], [3, 34, -44], 3.4], [[-34, 4, 8], [-42, 20, 2], 3], [[24, 24, -36], [30, 44, -44], 3.6], [[-30, 4, 20], [-40, 18, 30], 2.4]]) {
      limb([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 2, (p[2] + q[2]) / 2], q], 1.4, .7, 2);
      for (let i = 0; i < 4; i++) leafBall(q[0] + Math.sin(i * 1.7) * r * .8, q[1] + (i % 2) * 1.4, q[2] + Math.cos(i * 1.7) * r * .6, r * (.6 + i * .08), i + Math.abs(q[0] | 0));
      for (let i = 0; i < 3; i++) { K.glow(q[0] + i * 1.3 - 1.3, q[1] - r - .4 - (i % 2) * .6, q[2] + 1, .7, .9, .7, '#ffc870', i); K.box(q[0] + i * 1.3 - 1.3, q[1] - r + .3, q[2] + 1, .1, .8, .1, '#4a7a30'); }
    }
    // little flowers and grass on the mossy floors
    for (const [x, y, z, w, d] of [[34, 0, 26, 9, 9], [-26, 10, 14, 15, 15], [-6, 20, -14, 17, 15], [20.2, 32, -30, 9, 9], [30, 6, -8, 8, 13]]) for (let i = 0; i < w * d / 7; i++) { const px = x + (hash(i, x) - .5) * w, pz = z + (hash(i, z) - .5) * d; K.decal(px, y, pz, .34, .34, LEAF[i % 5], i, .006 + (i % 3) * .001); if (i % 4 === 0) K.decal(px + .2, y, pz, .16, .16, BLOOM[i % 4], PI / 4, .02); }
    K.ringD(-6, 20, -14, 6, '#f0ffa0', 36, .2, .016); K.ringD(20.2, 32, -30, 3.4, '#fff2c8', 24, .2, .014); K.ringD(-26, 10, 14, 5.6, '#c8f070', 34, .2, .012);
  };
  return map;
})();
export const MAPS = { hive, river_market, game_ladders, library, jelly, seed };
