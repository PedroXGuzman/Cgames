// Solid land for layered maps. `map.land` compiles to a grid of cells, each holding up to three solid layers
// [bottom, top] with four corner heights, so slopes are smooth and cliffs are straight. layers.js collides with
// the cells and draws what meshLand() builds. Land never moves. Everything here is a pure function of the map,
// seeded by `land.seed`, so every device gets the same ground.
//
// map.land = { cell: 1 | 1.5, box: [x0, z0, x1, z1], base: -10, y: 0 (null = no ground), seed, skin, rock,
//              bands: [{above, skin}], ops: [...], lantern?: [near, far] }        maps without it are unchanged
// shape    = {at:[x,z], r} | {rect:[cx,cz,w,d], yaw?} | {poly:[[x,z],..]} | {line:[[x,z],..], w}, each with rough?: 0..1
// ops, applied in order (later ones win), at most 48:
//   {op:'level', shape, y} | {op:'level', site:'a', margin}   top is exactly y, straight edges
//   {op:'raise' | 'dig', shape, y, edge:'cliff' | 'slope', run}
//   {op:'hill', at, r, y, r1, rough}            walkable: rise <= .55 * (r - r1)
//   {op:'mount', at, r, y, r1:3, crag:.6, rough}      steep rock
//   {op:'ridge', pts:[[x,y,z],..], w, side:'cliff' | 'slope', run}
//   {op:'trail', pts:[[x,y,z],..], w >= 3, skin?, surf?}   rise/run <= .5; reach the height of a plateau before
//                                                          its edge, or list the trail after its `level`
//   {op:'steps', shape, y0, y1, n}              concentric terraces
//   {op:'gorge', pts:[[x,z] | [x,y,z],..], w, y, wall:'cliff' | 'slope', run, rough}
//   {op:'cave', pts:[[x,y,z],..], w, h, rough, under?, skin?} | {op:'cave', shape, y, h, dome}
//                                               floor at y; roofed where >= 1 u of rock stays above, else a cutting
//   {op:'roof', shape, y, thick, under:'flat' | 'stalactite' | 'ribs'}
//   {op:'bumps', shape, amp <= .35, freq}
//   {op:'paint', shape, skin?, surf?: 'ice' | 'slow' | 'sticky' | 'squeak' | 'slide', walk?: false, y?}
//   {op:'heights', at, step, unit, rows:['..2344..',..]}      {op:'void', shape}   only inside map.bottomless
// A cell is walked if its slope is <= .6, else it is rock. A step <= .45 is walked, <= 1 hopped. Off a land ledge
// you may walk or drop when there is ground (or swim water) within 6 u below; otherwise there is a kerb.
//
// Other fields this engine reads (layers.js, mechanics.js):
//   pieces  {k:'climb', a:[x,z], b:[x,z], y0, y1, yaw (out of the rock), style:'rock'|'vine'|'web'|'ice'|'bone'|'cloth', when?}
//           {k:'vineswing', pivot, a, b, dur, style:'vine'|'rope'|'tongue'|'chain', when?}
//           {k:'pad', ..., kind:'geyser'|'mushroom'|'cannon'|'catapult', r, every?, phase?}
//           {k:'lift', x,y,z, w,d, pts:[[x,y,z],..], look:'creature'|'basket'|'cart'|'balloon', color?, saddle?, draw?(lit, glow)}
//           {k:'zip', ..., winch:true}   (may run uphill)        surf:'slide' on any piece
//   switches {flag, k:'boulder', at}  + pieces when:{flag, to, secs} (use blocks with top:true for hop ledges)
//   volumes  water deep:'swim' (kind:'cave' is dark water), {k:'veil', x,y,z,w,h,d} unexplored until entered
//   map      clocks:[{flag, period, on, phase}], feel:'open'|'enclosed'|'wacky', style:'walkways' (skips T checks),
//            bottomless:[shapes], nooks:[[x,y,z],..], lantern, zones with {w,d,h} and fog:{near,far,color}
// The game must use L.cameraClip(head, wanted) -> 0..1 instead of clamping the camera to heightAt, apply the fog
// L.camera returns, call L.release on Roll (ladders, zips, climbs), and may read L.swimming(body).

const WALK = .6, WELD = .45, MAXL = 3;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const mix4 = (a, f) => [f(a[0], 0), f(a[1], 1), f(a[2], 2), f(a[3], 3)];
const mean = a => (a[0] + a[1] + a[2] + a[3]) / 4;
const four = v => [v, v, v, v];

export const LAND_OPS = ['level', 'raise', 'dig', 'hill', 'mount', 'ridge', 'trail', 'steps', 'gorge', 'cave', 'roof', 'bumps', 'paint', 'heights', 'void'];

// integer hashing: the same on every device (Math.sin is not)
export function hash(a, b = 0, c = 0) {
  let h = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, z, seed = 0) {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(x - i), v = smooth(z - j);
  const a = hash(i, j, seed), b = hash(i + 1, j, seed), c = hash(i, j + 1, seed), d = hash(i + 1, j + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/* ---------- shapes: a signed distance (negative inside) and a bounding box ---------- */
const segDist = (x, z, ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, u = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); return Math.hypot(x - ax - ex * u, z - az - ez * u); };

/** nearest point of a polyline of [x, z] or [x, y, z]: {d, y, i, u} */
export function nearestOn(pts, x, z) {
  let best = { d: Infinity, y: 0, i: 0, u: 0 };
  for (let i = 0; i + 1 < pts.length || (i === 0 && pts.length === 1); i++) {
    const a = pts[i], b = pts[i + 1] ?? a, three = a.length === 3, ax = a[0], az = a[three ? 2 : 1], bx = b[0], bz = b[three ? 2 : 1];
    const ex = bx - ax, ez = bz - az, u = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), d = Math.hypot(x - ax - ex * u, z - az - ez * u);
    if (d < best.d) best = { d, y: three ? a[1] + (b[1] - a[1]) * u : 0, i, u };
  }
  return best;
}

export function shapeOf(sh, seed = 0) {
  const rough = sh.rough ?? 0;
  const wob = (x, z, size) => rough ? (vnoise(x * .3, z * .3, seed + 11) - .5) * 2 * rough * size : 0;
  if (sh.at) {
    const [cx, cz] = sh.at, r = sh.r, pad = rough * r * .4;
    return { x0: cx - r - pad, z0: cz - r - pad, x1: cx + r + pad, z1: cz + r + pad, deep: r, sd: (x, z) => Math.hypot(x - cx, z - cz) - r - wob(x, z, r * .4) };
  }
  if (sh.rect) {
    const [cx, cz, w, d] = sh.rect, yaw = sh.yaw ?? 0, c = Math.cos(yaw), s = Math.sin(yaw), R = Math.hypot(w, d) / 2 + rough * 2;
    const ax = yaw ? R : w / 2 + rough * 2, az = yaw ? R : d / 2 + rough * 2;
    return { x0: cx - ax, z0: cz - az, x1: cx + ax, z1: cz + az, deep: Math.min(w, d) / 2, sd: (x, z) => {
      const dx = x - cx, dz = z - cz, qx = Math.abs(dx * c - dz * s) - w / 2, qz = Math.abs(dx * s + dz * c) - d / 2;
      return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - wob(x, z, 1.8);
    } };
  }
  if (sh.line) {
    const P = sh.line, hw = (sh.w ?? 4) / 2, xs = P.map(q => q[0]), zs = P.map(q => q[q.length - 1]), pad = hw + rough * 2;
    return { x0: Math.min(...xs) - pad, z0: Math.min(...zs) - pad, x1: Math.max(...xs) + pad, z1: Math.max(...zs) + pad, deep: hw, sd: (x, z) => nearestOn(P, x, z).d - hw - wob(x, z, 1.8) };
  }
  const P = sh.poly ?? [], xs = P.map(q => q[0]), zs = P.map(q => q[1]), pad = rough * 2;
  const sd = (x, z) => {
    let inside = false, best = Infinity;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, az] = P[i], [bx, bz] = P[j];
      if ((az > z) !== (bz > z) && x < ax + (z - az) / (bz - az) * (bx - ax)) inside = !inside;
      best = Math.min(best, segDist(x, z, ax, az, bx, bz));
    }
    return (inside ? -best : best) - wob(x, z, 1.8);
  };
  const x0 = Math.min(...xs) - pad, z0 = Math.min(...zs) - pad, x1 = Math.max(...xs) + pad, z1 = Math.max(...zs) + pad;
  let deep = .5;
  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) deep = Math.max(deep, -sd(x0 + (x1 - x0) * i / 12, z0 + (z1 - z0) * j / 12));
  return { x0, z0, x1, z1, deep, sd };
}

/* ================= building the grid ================= */
function rasterise(land, map) {
  const c = land.cell ?? 1, [bx0, bz0, bx1, bz1] = land.box, seed = land.seed ?? 1;
  const nx = clamp(Math.round((bx1 - bx0) / c), 1, 90), nz = clamp(Math.round((bz1 - bz0) / c), 1, 90);
  const base = land.base ?? -10, ground = land.y === undefined ? 0 : land.y;
  const cols = new Array(nx * nz);
  const span = (b, t, extra) => ({ b, t, pin: false, surf: null, skin: null, rock: false, ...extra });
  for (let k = 0; k < cols.length; k++) cols[k] = ground === null ? [] : [span(four(base), four(ground), { pin: true })];

  // cells whose centre lies in a box; f(spans, corner positions, centre x, centre z)
  const each = (x0, z0, x1, z1, f) => {
    const i0 = Math.max(0, Math.floor((x0 - bx0) / c - .5)), i1 = Math.min(nx - 1, Math.ceil((x1 - bx0) / c - .5));
    const j0 = Math.max(0, Math.floor((z0 - bz0) / c - .5)), j1 = Math.min(nz - 1, Math.ceil((z1 - bz0) / c - .5));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const x = bx0 + i * c, z = bz0 + j * c;
      f(cols[i * nz + j], [[x, z], [x + c, z], [x, z + c], [x + c, z + c]], x + c / 2, z + c / 2);
    }
  };
  const top = (spans, k) => spans.length ? spans[spans.length - 1].t[k] : base;
  const low = (spans, k) => spans.length ? spans[0].t[k] : base;            // the ground itself, under any roof
  // join layers that have grown into each other
  const tidy = spans => {
    for (let k = spans.length - 1; k >= 0; k--) { const s = spans[k]; if (mean(mix4(s.t, (v, q) => v - s.b[q])) < .05) spans.splice(k, 1); }
    spans.sort((a, b) => mean(a.b) - mean(b.b));
    for (let k = 0; k + 1 < spans.length; k++) {
      const a = spans[k], b = spans[k + 1];
      if (mean(b.b) > mean(a.t) + .05) continue;
      const upper = mean(b.t) >= mean(a.t);
      a.t = mix4(a.t, (v, q) => Math.max(v, b.t[q]));
      if (upper) { a.surf = b.surf; a.skin = b.skin; a.pin = b.pin; a.rock = b.rock; a.path = b.path; }
      spans.splice(k + 1, 1); k--;
    }
  };
  const dig = (spans, q) => {
    for (const s of spans) s.t = mix4(s.t, (v, k) => Math.min(v, Math.max(s.b[k], q[k])));
    tidy(spans);
  };
  // raise the layer under height q up to q (never fills a cave below it)
  const fill = (spans, q, pin) => {
    let i = spans.length - 1;
    while (i >= 0 && mean(spans[i].b) > mean(q) - .05) i--;
    if (i < 0) { if (mean(q) <= base + .05) return; spans.unshift(span(four(base), q.slice(), { pin })); }
    else {
      const s = spans[i], grew = q.some((v, k) => v > s.t[k] + 1e-6);
      s.t = mix4(s.t, (v, k) => Math.max(v, q[k]));
      if (grew || pin) { s.pin = pin; s.rock = false; }
    }
    tidy(spans);
  };
  const set = (spans, q, pin = false) => { dig(spans, q); fill(spans, q, pin); const s = spans[spans.length - 1]; if (s) { s.pin = pin; s.rock = false; } };
  const addSpan = (spans, b, t, extra) => { spans.push(span(b, t, extra)); tidy(spans); };
  // hollow out between floor f and ceiling ce; keep rock above only where at least 1 u of it stays
  const carve = (spans, f, ce, under, pin) => {
    const upper = [];
    for (const s of spans) {
      const b = mix4(s.b, (v, k) => Math.max(v, ce[k]));
      if (mean(mix4(s.t, (v, k) => v - b[k])) >= 1) upper.push({ ...s, b, t: s.t.slice(), under: under ?? s.under, hollow: true });
      s.t = mix4(s.t, (v, k) => Math.min(v, Math.max(s.b[k], f[k])));
    }
    tidy(spans);
    fill(spans, f, pin);
    const floor = spans[spans.length - 1];
    if (floor) { floor.pin = pin; floor.rock = false; }
    for (const u of upper) spans.push(u);
    tidy(spans);
  };

  for (const op of land.ops ?? []) {
    const k = op.op;
    if (k === 'level' || k === 'raise' || k === 'dig') {
      let sh = op.shape, y = op.y;
      if (op.site) { const q = map.sites[op.site], m = op.margin ?? 1; sh = { rect: [q.x, q.z, q.w + 2 * m, q.d + 2 * m] }; y ??= q.y; }
      const S = shapeOf(sh, seed), slope = op.edge === 'slope', run = slope ? op.run ?? 6 : 0;
      each(S.x0 - run, S.z0 - run, S.x1 + run, S.z1 + run, (spans, P, cx, cz) => {
        if (!slope) {
          if (S.sd(cx, cz) > 1e-6) return;
          if (k === 'level') set(spans, four(y), true);
          else if (k === 'raise') fill(spans, four(y), true);
          else dig(spans, four(y));
          return;
        }
        const d = P.map(p => Math.max(0, S.sd(p[0], p[1])));
        if (Math.min(...d) >= run) return;
        const q = mix4(d, (dd, n) => { const cur = low(spans, n); if (dd >= run) return cur; const v = y + (cur - y) * dd / run; return k === 'raise' ? Math.max(cur, v) : k === 'dig' ? Math.min(cur, v) : v; });
        const flat = d.every(v => v === 0);
        if (k === 'raise') fill(spans, q, flat); else if (k === 'dig') dig(spans, q); else set(spans, q, flat);
      });
    } else if (k === 'hill' || k === 'mount') {
      const [ax, az] = op.at, r = op.r, y = op.y, r1 = op.r1 ?? (k === 'hill' ? 0 : 3), crag = op.crag ?? (k === 'mount' ? .6 : 0), rough = op.rough ?? (k === 'mount' ? .5 : 0), s2 = seed + Math.round(ax * 7 + az * 13);
      const R = r * (1 + rough * .35);
      each(ax - R, az - R, ax + R, az + R, (spans, P, cx, cz) => {
        const edge = (x, z) => { const a = Math.atan2(x - ax, z - az); return r * (1 + rough * (vnoise(a * 2.2 + 9, 1.5, s2) - .5) * .7); };
        let any = false, peak = true;
        const q = mix4(P, ([x, z], n) => {
          const cur = low(spans, n), d = Math.hypot(x - ax, z - az), re = edge(x, z);
          if (d >= re) { peak = false; return cur; }
          any = true;
          if (d <= r1) return y;
          peak = false;
          const t = (re - d) / Math.max(.001, re - r1);
          let v = cur + (y - cur) * (k === 'mount' ? Math.pow(t, 1.25) : t);
          if (crag && y > cur) {                    // rocky shelves and knobs rather than a smooth cone
            v += (vnoise(x * .45, z * .45, s2 + 5) - .5) * 3.4 * crag * Math.min(1, t * 2) * (1 - t * t);
            const shelf = 1.9, snapped = Math.round(v / shelf) * shelf;
            v += (snapped - v) * crag * .75 * smooth((t - .08) / .2);       // the foot of the slope stays walkable
          }
          return Math.max(cur, Math.min(y, v));
        });
        if (any) { fill(spans, q, peak); if (peak && spans.length) spans[spans.length - 1].pin = true; }
      });
    } else if (k === 'ridge') {
      const P_ = op.pts, hw = (op.w ?? 4) / 2, run = op.side === 'slope' ? op.run ?? 6 : 0, xs = P_.map(p => p[0]), zs = P_.map(p => p[2]), m = hw + run;
      each(Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m, (spans, P, cx, cz) => {
        const at = nearestOn(P_, cx, cz);
        if (at.d > hw + run) return;
        if (!run) { if (at.d > hw) return; }
        const q = mix4(P, ([x, z], n) => {
          const p = nearestOn(P_, x, z), cur = low(spans, n), y = p.y;
          if (!run || p.d <= hw) return Math.max(cur, y);
          return Math.max(cur, y + (cur - y) * clamp((p.d - hw) / run, 0, 1));
        });
        fill(spans, q, false);
      });
    } else if (k === 'trail') {
      const P_ = op.pts, hw = (op.w ?? 4) / 2, xs = P_.map(p => p[0]), zs = P_.map(p => p[2]);
      each(Math.min(...xs) - hw, Math.min(...zs) - hw, Math.max(...xs) + hw, Math.max(...zs) + hw, (spans, P, cx, cz) => {
        const at = nearestOn(P_, cx, cz);
        if (at.d > hw + 1e-6) return;
        const a = P_[at.i], b = P_[at.i + 1] ?? a, ex = b[0] - a[0], ez = b[2] - a[2], L2 = ex * ex + ez * ez || 1;
        const mid = at.y;                              // a corner takes its nearest leg, so bends stay smooth
        const q = mix4(P, ([x, z]) => { const p = nearestOn(P_, x, z); return Math.abs(p.y - mid) <= .6 ? p.y : a[1] + (b[1] - a[1]) * clamp(((x - a[0]) * ex + (z - a[2]) * ez) / L2, 0, 1); });
        set(spans, q, Math.abs(a[1] - b[1]) < 1e-6);
        const s = spans[spans.length - 1];
        if (s) { s.path = true; if (op.skin) s.skin = op.skin; if (op.surf) s.surf = op.surf; }
      });
    } else if (k === 'steps') {
      const S = shapeOf(op.shape, seed), n = Math.max(2, op.n ?? 4), tread = op.tread ?? S.deep / n;
      each(S.x0, S.z0, S.x1, S.z1, (spans, P, cx, cz) => {
        const d = -S.sd(cx, cz);
        if (d < 0) return;
        const i = clamp(Math.floor(d / tread), 0, n - 1);
        set(spans, four(op.y0 + (op.y1 - op.y0) * i / (n - 1)), true);
      });
    } else if (k === 'gorge') {
      const P_ = op.pts, hw = (op.w ?? 6) / 2, run = op.wall === 'slope' ? op.run ?? 4 : 0, xs = P_.map(p => p[0]), zs = P_.map(p => p[p.length - 1]), m = hw + run + 1, rough = op.rough ?? .5;
      each(Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m, (spans, P, cx, cz) => {
        const wob = (x, z) => (vnoise(x * .3, z * .3, seed + 31) - .5) * 2 * rough;
        const floorAt = p => P_[0].length === 3 ? p.y : op.y;
        if (!run) { const at = nearestOn(P_, cx, cz); if (at.d > hw + wob(cx, cz)) return; set(spans, four(floorAt(at)), true); return; }
        const d = P.map(([x, z]) => nearestOn(P_, x, z));
        if (Math.min(...d.map(p => p.d)) >= hw + run) return;
        set(spans, mix4(d, (p, n) => { const y = floorAt(p), cur = low(spans, n); return p.d <= hw ? y : p.d >= hw + run ? cur : Math.min(cur, y + (cur - y) * (p.d - hw) / run); }), false);
      });
    } else if (k === 'cave') {
      const h = op.h ?? 5.5, rough = op.rough ?? .5, under = op.under;
      const ragged = (x, z) => (vnoise(x * .55, z * .55, seed + 57) - .35) * rough * 2.4;
      if (op.pts) {
        const P_ = op.pts, hw = (op.w ?? 5) / 2, xs = P_.map(p => p[0]), zs = P_.map(p => p[2]), m = hw + 1;
        each(Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m, (spans, P, cx, cz) => {
          const at = nearestOn(P_, cx, cz);
          if (at.d > hw + (vnoise(cx * .4, cz * .4, seed + 41) - .5) * rough) return;
          const a = P_[at.i], b = P_[at.i + 1] ?? a, ex = b[0] - a[0], ez = b[2] - a[2], L2 = ex * ex + ez * ez || 1;
          const f = mix4(P, ([x, z]) => a[1] + (b[1] - a[1]) * clamp(((x - a[0]) * ex + (z - a[2]) * ez) / L2, 0, 1));
          carve(spans, f, mix4(P, ([x, z], n) => f[n] + h + Math.max(0, ragged(x, z))), under, Math.abs(a[1] - b[1]) < 1e-6);
          const s = spans.find(q => Math.abs(mean(q.t) - mean(f)) < .06);
          if (s) { s.path = true; if (op.skin) s.skin = op.skin; }
        });
      } else {
        const S = shapeOf(op.shape, seed), dome = op.dome ?? 0, y = op.y;
        each(S.x0, S.z0, S.x1, S.z1, (spans, P, cx, cz) => {
          if (S.sd(cx, cz) > 1e-6) return;
          carve(spans, four(y), mix4(P, ([x, z]) => y + h + dome * smooth(-S.sd(x, z) / S.deep) + Math.max(0, ragged(x, z))), under, true);
          if (op.skin) { const s = spans.find(q => Math.abs(mean(q.t) - y) < .06); if (s) s.skin = op.skin; }
        });
      }
    } else if (k === 'roof') {
      const S = shapeOf(op.shape, seed), thick = op.thick ?? 2;
      each(S.x0, S.z0, S.x1, S.z1, (spans, P, cx, cz) => {
        if (S.sd(cx, cz) > 1e-6) return;
        addSpan(spans, four(op.y), four(op.y + thick), { under: op.under ?? 'flat', hollow: true, pin: true, skin: op.skin ?? null });
      });
    } else if (k === 'bumps') {
      const S = shapeOf(op.shape, seed), amp = Math.min(.35, op.amp ?? .2), freq = op.freq ?? .35;
      each(S.x0, S.z0, S.x1, S.z1, (spans, P, cx, cz) => {
        if (S.sd(cx, cz) > 1e-6 || !spans.length) return;
        const s = spans[0];
        s.t = mix4(s.t, (v, n) => v + (vnoise(P[n][0] * freq, P[n][1] * freq, seed + 71) - .5) * 2 * amp);
        s.pin = false;
      });
    } else if (k === 'paint') {
      const S = shapeOf(op.shape, seed);
      each(S.x0, S.z0, S.x1, S.z1, (spans, P, cx, cz) => {
        if (S.sd(cx, cz) > 1e-6 || !spans.length) return;
        const list = op.y === undefined ? spans : [spans.reduce((a, b) => Math.abs(mean(a.t) - op.y) <= Math.abs(mean(b.t) - op.y) ? a : b)];
        for (const s of list) { if (op.skin) s.skin = op.skin; if (op.surf) s.surf = op.surf; if (op.walk === false) s.rock = true; }
      });
    } else if (k === 'heights') {
      const [ax, az] = op.at, step = op.step ?? 3, unit = op.unit ?? 1, rows = op.rows, val = (i, j) => { const ch = rows[j]?.[i]; return ch === undefined || ch === '.' ? null : parseInt(ch, 36) * unit; };
      each(ax, az, ax + (rows[0].length - 1) * step, az + (rows.length - 1) * step, (spans, P, cx, cz) => {
        const i = Math.floor((cx - ax) / step), j = Math.floor((cz - az) / step);
        const a = val(i, j), b = val(i + 1, j), d = val(i, j + 1), e = val(i + 1, j + 1);
        if (a === null || b === null || d === null || e === null) return;
        set(spans, mix4(P, ([x, z]) => { const u = clamp((x - ax) / step - i, 0, 1), v = clamp((z - az) / step - j, 0, 1); return a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v; }), false);
      });
    } else if (k === 'void') {
      const S = shapeOf(op.shape, seed);
      each(S.x0, S.z0, S.x1, S.z1, (spans, P, cx, cz) => { if (S.sd(cx, cz) <= 1e-6) spans.length = 0; });
    }
  }
  return { cols, nx, nz, c, x0: bx0, z0: bz0, base, seed };
}

// neighbouring corners within .45 are one point; anything more is a face
const CORNER = [3, 1, 2, 0];                    // which corner of cells (i-1,j-1) (i-1,j) (i,j-1) (i,j) meets at (i, j)
function weld(G) {
  const { cols, nx, nz, base } = G, arr = [], at = [], val = [], pin = [], order = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    for (let under = 0; under < 2; under++) {
      let n = 0;
      for (let q = 0; q < 4; q++) {                     // the four cells that share this corner
        const ci = q < 2 ? i - 1 : i, cj = q === 0 || q === 2 ? j - 1 : j, k = CORNER[q];
        if (ci < 0 || cj < 0 || ci >= nx || cj >= nz) continue;
        const spans = cols[ci * nz + cj];
        for (let l = 0; l < spans.length; l++) {
          const s = spans[l];
          if (under && !(s.b[k] > base + .01)) continue;
          const list = under ? s.b : s.t, v = list[k];
          arr[n] = list; at[n] = k; val[n] = v; pin[n] = !under && s.pin;
          let p = n;                                    // insertion sort: there are only a handful
          while (p > 0 && val[order[p - 1]] > v) { order[p] = order[p - 1]; p--; }
          order[p] = n++;
        }
      }
      for (let from = 0, to; from < n; from = to) {
        const low = val[order[from]];
        for (to = from + 1; to < n && val[order[to]] - low <= WELD + 1e-6; to++);
        if (to - from < 2) continue;
        let sum = 0, count = 0, psum = 0, pcount = 0;
        for (let q = from; q < to; q++) { const e = order[q]; sum += val[e]; count++; if (pin[e]) { psum += val[e]; pcount++; } }
        const v = pcount ? psum / pcount : sum / count;
        for (let q = from; q < to; q++) { const e = order[q]; if (!pin[e]) arr[e][at[e]] = v; }
      }
    }
  }
}

const gradient = (t, c) => [((t[1] + t[3]) - (t[0] + t[2])) / (2 * c), ((t[2] + t[3]) - (t[0] + t[1])) / (2 * c)];

/* ================= the compiled land ================= */
const cache = new WeakMap();

/** the compiled land of a map (cached), or null */
export function landOf(map) {
  const land = map?.land;
  if (!land) return null;
  let L = cache.get(land);
  if (!L) cache.set(land, L = compileLand(land, map));
  return L;
}

export function compileLand(land, map) {
  const G = rasterise(land, map);
  const { cols, nx, nz, c, x0, z0, base } = G;
  for (const spans of cols) while (spans.length > MAXL) {           // keep the three that matter most
    let at = 0, gap = Infinity;
    for (let k = 0; k + 1 < spans.length; k++) { const g = mean(spans[k + 1].b) - mean(spans[k].t); if (g < gap) { gap = g; at = k; } }
    spans[at].t = spans[at + 1].t; spans.splice(at + 1, 1);
  }
  weld(G);
  // the land group stands in for a piece: layers.js collides with cells through it
  const group = { p: { k: 'land', id: 'land' }, id: undefined, n: -1, x: 0, y: 0, z: 0, yaw: 0, on: true, dyn: false, solids: [], sites: [] };
  const solids = [];
  const grid = new Array(nx * nz);
  let n = 0, hi = base;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const spans = cols[i * nz + j];
    if (!spans.length) continue;
    grid[i * nz + j] = spans.map((s, layer) => {
      const [gx, gz] = gradient(s.t, c), x = x0 + i * c, z = z0 + j * c;
      const q = {
        kind: 'cell', part: 'cell', g: group, n: -1000 - n++, i, j, layer, sz: c, x0: x, z0: z, x: x + c / 2, z: z + c / 2, y: Math.max(...s.t),
        t: s.t, b: s.b, gx, gz, walk: !s.rock && gx * gx + gz * gz <= WALK * WALK, rock: s.rock, open: false, w: 99, c: 1, s: 0, yaw: 0, off: false,
        surf: s.surf, skin: s.skin, under: s.under ?? null, hollow: !!s.hollow, path: !!s.path, base: s.b.every(v => v <= base + .01)
      };
      hi = Math.max(hi, q.y);
      solids.push(q);
      return q;
    });
  }
  // a lone slightly-too-steep cell in walkable ground is walked, not a snag
  const at = (i, j) => i < 0 || j < 0 || i >= nx || j >= nz ? null : grid[i * nz + j];
  for (const q of solids) {
    if (q.walk || q.rock || q.gx * q.gx + q.gz * q.gz > .72 * .72) continue;
    let good = 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(q.i + di, q.j + dj)?.some(o => o.walk && Math.abs(mean(o.t) - mean(q.t)) < .9)) good++;
    if (good >= 3) q.walk = true;
  }

  const L = { def: land, nx, nz, c, x0, z0, x1: x0 + nx * c, z1: z0 + nz * c, base, top: hi, grid, solids, group };
  L.col = (x, z) => { const i = Math.floor((x - x0) / c), j = Math.floor((z - z0) / c); return i >= 0 && j >= 0 && i < nx && j < nz ? grid[i * nz + j] : undefined; };
  /** call f(cell) for the cells within .9 of a point; stops if f returns true */
  L.near = (x, z, f) => {
    const i0 = Math.max(0, Math.floor((x - .9 - x0) / c)), i1 = Math.min(nx - 1, Math.floor((x + .9 - x0) / c));
    const j0 = Math.max(0, Math.floor((z - .9 - z0) / c)), j1 = Math.min(nz - 1, Math.floor((z + .9 - z0) / c));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const list = grid[i * nz + j];
      if (list) for (let k = 0; k < list.length; k++) if (f(list[k])) return true;
    }
    return false;
  };
  /** highest walkable top within [lo, hi] right over a point, or null: the cell */
  L.floor = (x, z, lo, hi_) => {
    const list = L.col(x, z);
    if (list) for (let k = list.length - 1; k >= 0; k--) { const s = list[k]; if (!s.walk) continue; const y = cellY(s, s.t, x, z); if (y >= lo && y <= hi_) return s; }
    return null;
  };
  /** the layer holding the point (x, y, z), or null */
  L.solidAt = (x, y, z) => {
    const list = L.col(x, z);
    if (list) for (let k = 0; k < list.length; k++) { const s = list[k]; if (y < cellY(s, s.t, x, z) - 1e-3 && y > cellY(s, s.b, x, z) + 1e-3) return s; }
    return null;
  };
  /** highest top over a point at or below y (walkable or rock), or -Infinity */
  L.topBelow = (x, z, y = Infinity) => {
    const list = L.col(x, z);
    if (list) for (let k = list.length - 1; k >= 0; k--) { const v = cellY(list[k], list[k].t, x, z); if (v <= y + 1e-3) return v; }
    return -Infinity;
  };
  /** lowest underside over a point at or above y, or Infinity */
  L.ceiling = (x, z, y) => {
    const list = L.col(x, z);
    if (list) for (let k = 0; k < list.length; k++) { const v = cellY(list[k], list[k].b, x, z); if (v >= y - 1e-3) return v; }
    return Infinity;
  };
  return L;
}

/** height of a cell's top (arr = s.t) or underside (arr = s.b) over a point, clamped to the cell */
export function cellY(s, arr, x, z) {
  const u = clamp((x - s.x0) / s.sz, 0, 1), v = clamp((z - s.z0) / s.sz, 0, 1);
  return arr[0] + (arr[1] - arr[0]) * u + (arr[2] - arr[0]) * v + (arr[0] - arr[1] - arr[2] + arr[3]) * u * v;
}

/** highest ground over (x, z), for art: trees, crystals and banners stand on it */
export const landAt = (map, x, z, under = Infinity) => landOf(map)?.topBelow(x, z, under) ?? -Infinity;

/* ================= checking the description ================= */
export function checkLand(map, err) {
  const land = map.land;
  if (!land) return;
  const c = land.cell ?? 1;
  if (c !== 1 && c !== 1.5) err('land: cell is 1 or 1.5');
  if (!(land.box?.length === 4 && land.box[2] > land.box[0] && land.box[3] > land.box[1])) { err('land: box is [x0, z0, x1, z1]'); return; }
  if (land.box.some(v => Math.abs(v) > 45)) err('land: box leaves +-45');
  if ((land.box[2] - land.box[0]) / c > 90 || (land.box[3] - land.box[1]) / c > 90) err('land: over 90 cells a side');
  const base = land.base ?? -10;
  if (Number.isFinite(map.floorY) && base < map.floorY + 3 - 1e-6) err(`land: base ${base} must be at least 3 over floorY ${map.floorY}`);
  if ((land.ops?.length ?? 0) > 48) err(`land: ${land.ops.length} ops (at most 48)`);
  for (const k of [land.skin, land.rock, ...(land.bands ?? []).map(b => b.skin)]) if (k && !map.skins?.[k]) err(`land: unknown skin '${k}'`);
  (land.ops ?? []).forEach((op, i) => {
    const name = `land op ${i} (${op.op})`;
    if (!LAND_OPS.includes(op.op)) { err(`${name}: unknown`); return; }
    if (['level', 'raise', 'dig'].includes(op.op)) {
      if (op.site && !map.sites?.[op.site]) err(`${name}: unknown site`);
      if (!op.site && !(op.shape && Number.isFinite(op.y))) err(`${name}: needs shape and y`);
    }
    if (['steps', 'bumps', 'paint', 'roof', 'void'].includes(op.op) && !op.shape) err(`${name}: needs a shape`);
    if (op.op === 'hill' && op.y - (land.y ?? 0) > .55 * (op.r - (op.r1 ?? 0)) + 1e-6) err(`${name}: too steep to walk (rise ${(op.y - (land.y ?? 0)).toFixed(1)} over ${(op.r - (op.r1 ?? 0)).toFixed(1)})`);
    if (op.op === 'trail') {
      if (!((op.w ?? 4) >= 3)) err(`${name}: width under 3`);
      for (let q = 0; q + 1 < op.pts.length; q++) {
        const a = op.pts[q], b = op.pts[q + 1], run = Math.hypot(b[0] - a[0], b[2] - a[2]);
        if (Math.abs(b[1] - a[1]) > .5 * run + 1e-6) err(`${name}: segment ${q} is steeper than .5`);
      }
    }
    if (op.op === 'void') {
      const S = shapeOf(op.shape, land.seed ?? 1), B = (map.bottomless ?? []).map(sh => shapeOf(sh, land.seed ?? 1));
      let out = 0;
      for (let x = S.x0 + .5; x < S.x1; x++) for (let z = S.z0 + .5; z < S.z1; z++) if (S.sd(x, z) <= 0 && !B.some(b => b.sd(x, z) <= .75)) out++;
      if (out) err(`${name}: removes ground outside map.bottomless`);
    }
  });
}

/* ================= drawing ================= */
const SURF_LOOK = { ice: ['#bfe6ff', 'snow'], slide: ['#e4f4ff', 'snow'], sticky: ['#e8a828', 'plain'], slow: [null, 'sand'], squeak: ['#a8784a', 'wood'] };

/**
 * Faces for the land: [{ geo, roof }] chunks in the kit's atlas format. Only exposed faces are made;
 * walkable tops are bright and jittered, rock is darker, cliffs are layered, roofed places are shaded.
 */
export function meshLand(THREE, kit, map, L) {
  const def = L.def, base = L.base, c = L.c, seed = def.seed ?? 1, { nx, nz, grid } = L;
  const color = new THREE.Color(), cache = new Map();
  const rgb = hex => { let v = cache.get(hex); if (!v) { color.set(hex); cache.set(hex, v = [color.r, color.g, color.b]); } return v; };
  const palette = name => ({ top: '#8a93a8', side: '#5a6078', under: '#3c4054', trim: '#d8dcea', pattern: 'stone', ...map.palette, ...(name ? map.skins?.[name] : null) });
  const ground = palette(def.skin), rock = def.rock ? palette(def.rock) : null;
  const bands = [...(def.bands ?? [])].sort((a, b) => a.above - b.above).map(b => ({ above: b.above, ...palette(b.skin) }));
  const tiles = new Map(), tileOf = name => { let t = tiles.get(name); if (!t) { const k = Math.max(0, kit.TILES.indexOf(name)); tiles.set(name, t = [(k % 4) * .25, .75 - (k >> 2) * .25]); } return t; };
  const skinAt = (s, y) => { if (s?.skin) return palette(s.skin); let p = ground; for (const b of bands) if (y >= b.above) p = b; return p; };
  const rockAt = y => { let p = rock ?? { ...ground, top: ground.side, pattern: ground.pattern === 'brick' ? 'brick' : 'stone' }; for (const b of bands) if (y >= b.above + 2) p = { ...p, side: b.side, top: b.top }; return p; };

  const chunks = new Map();
  const chunk = (x, z, roof) => {
    const size = roof ? 48 : 32, key = (roof ? 'r' : 'g') + Math.floor((x + 48) / size) + ',' + Math.floor((z + 48) / size);
    let q = chunks.get(key);
    if (!q) chunks.set(key, q = { roof, n: 0, cap: 0, pos: null, nor: null, col: null, uv: null, tile: null });
    return q;
  };
  const D = .62;
  // vertices go straight into typed arrays that double as they fill
  const SIZES = [['pos', 3], ['nor', 3], ['col', 3], ['uv', 2], ['tile', 2]];
  const grow = q => {
    q.cap = q.cap ? q.cap * 2 : 1536;
    for (const [k, size] of SIZES) { const next = new Float32Array(q.cap * size); if (q[k]) next.set(q[k]); q[k] = next; }
  };
  let ux = 0, uy = 0, uz = 0, tu = 0, tv = 0;
  const vertex = (q, p, c) => {
    const v = q.n++, v3 = v * 3, v2 = v * 2;
    q.pos[v3] = p[0]; q.pos[v3 + 1] = p[1]; q.pos[v3 + 2] = p[2];
    q.nor[v3] = ux; q.nor[v3 + 1] = uy; q.nor[v3 + 2] = uz;
    q.col[v3] = c[0]; q.col[v3 + 1] = c[1]; q.col[v3 + 2] = c[2];
    q.tile[v2] = tu; q.tile[v2 + 1] = tv;
    if (uy > .5 || uy < -.5) { q.uv[v2] = p[0] * D; q.uv[v2 + 1] = p[2] * D; }
    else { q.uv[v2] = ((ux < 0 ? -ux : ux) > (uz < 0 ? -uz : uz) ? p[2] : p[0]) * D; q.uv[v2 + 1] = p[1] * D; }
  };
  // a flat polygon facing `face`; cols: one [r,g,b] or one per point
  function poly(q, pts, face, cols, pattern) {
    const t = tileOf(pattern), per = typeof cols[0] !== 'number';
    tu = t[0]; tv = t[1];
    for (let i = 1; i + 1 < pts.length; i++) {
      let ib = i, id = i + 1;
      const a = pts[0];
      let b = pts[ib], d = pts[id];
      let x = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), y = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), z = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
      const len = Math.sqrt(x * x + y * y + z * z);
      if (len < 1e-6) continue;
      x /= len; y /= len; z /= len;
      if (x * face[0] + y * face[1] + z * face[2] < 0) { const p = b; b = d; d = p; ib = i + 1; id = i; x = -x; y = -y; z = -z; }
      ux = x; uy = y; uz = z;
      if (q.n + 3 > q.cap) grow(q);
      vertex(q, a, per ? cols[0] : cols); vertex(q, b, per ? cols[ib] : cols); vertex(q, d, per ? cols[id] : cols);
    }
  }
  const scale = (v, f) => [v[0] * f, v[1] * f, v[2] * f];
  const box = (q, x, y, z, w, h, d, col, pattern) => {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - d / 2, z1 = z + d / 2;
    poly(q, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], col, pattern);
    poly(q, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], scale(col, .9), pattern);
    poly(q, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], scale(col, .82), pattern);
    poly(q, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], scale(col, .76), pattern);
    poly(q, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], scale(col, .76), pattern);
  };
  const column = (i, j) => i < 0 || j < 0 || i >= nx || j >= nz ? null : grid[i * nz + j];
  // is there rock overhead within 16 u of height y at this cell?
  const covered = (list, y) => list?.some(s => { const v = mean(s.b); return v > y + .5 && v < y + 16; }) ?? false;
  // how much darker a corner is for the walls standing round it
  const shadeAt = (i, j, y) => {
    let n = 0;
    for (const [di, dj] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) { const list = column(i + di, j + dj); if (list?.some(s => mean(s.t) > y + .55 && mean(s.b) < y + 1.5)) n++; }
    return 1 - n * .11;
  };

  // the four sides: neighbour offset, the two corners of this cell, the matching corners of the neighbour, outward normal
  const SIDES = [[1, 0, 1, 3, 0, 2], [-1, 0, 0, 2, 1, 3], [0, 1, 2, 3, 0, 1], [0, -1, 0, 1, 2, 3]];
  const CX = [0, 1, 0, 1], CZ = [0, 0, 1, 1];
  const BAND = [1.07, .9, 1, .84, 1.12, .93];
  const decor = [];

  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const list = grid[i * nz + j];
    if (!list) continue;
    const x = L.x0 + i * c, z = L.z0 + j * c, check = (i + j) & 1;
    for (const s of list) {
      const q = chunk(x, z, s.layer > 0), t = s.t, avg = mean(t), dark = covered(list, avg) ? .8 : 1;
      const P = k => [x + CX[k] * c, t[k], z + CZ[k] * c];
      const pal = skinAt(s, avg), rk = rockAt(avg);
      const noise = hash(i, j, seed + s.layer), soft = vnoise(x * .16, z * .16, seed + 3);
      let base_, pattern;
      if (s.walk) {
        base_ = rgb(pal.top); pattern = pal.pattern;
        const look = s.surf && SURF_LOOK[typeof s.surf === 'string' ? s.surf : s.surf.kind];
        if (look) { if (look[0]) base_ = rgb(look[0]); else base_ = scale(base_, .7); pattern = look[1]; }
        base_ = scale(base_, (check ? .955 : 1.03) * (.93 + noise * .1) * (.9 + soft * .22) * dark * (s.path && !s.skin ? 1.14 : 1));
      } else { base_ = scale(rgb(rk.side), (.74 + noise * .2) * dark); pattern = rk.pattern === 'brick' ? 'brick' : 'stone'; }
      // split along the diagonal that bends less
      const cols = [0, 1, 2, 3].map(k => scale(base_, shadeAt(i + CX[k], j + CZ[k], t[k])));
      if (Math.abs(t[0] - t[3]) <= Math.abs(t[1] - t[2])) { poly(q, [P(0), P(1), P(3)], [0, 1, 0], [cols[0], cols[1], cols[3]], pattern); poly(q, [P(0), P(3), P(2)], [0, 1, 0], [cols[0], cols[3], cols[2]], pattern); }
      else { poly(q, [P(1), P(0), P(2)], [0, 1, 0], [cols[1], cols[0], cols[2]], pattern); poly(q, [P(1), P(2), P(3)], [0, 1, 0], [cols[1], cols[2], cols[3]], pattern); }
      // the underside of an overhang or a cave roof
      if (!s.base) {
        const under = scale(rgb(rk.under ?? rk.side), .85 + noise * .25);
        const B = k => [x + CX[k] * c, s.b[k], z + CZ[k] * c];
        poly(q, [B(0), B(1), B(3), B(2)], [0, -1, 0], under, 'stone');
        if (s.hollow && s.under !== 'flat' && hash(i, j, seed + 17) < .12) {
          const b = mean(s.b), floor = list.filter(o => mean(o.t) <= b).map(o => mean(o.t)).pop(), room = floor === undefined ? 4 : b - floor;
          const h = Math.min(.35 + hash(i, j, seed + 19) * 1.3, room - 3.2);
          if (h > .25) { const w = .24 + hash(i, j, 23) * .3, ox = x + c * (.3 + hash(i, j, 29) * .4), oz = z + c * (.3 + hash(i, j, 31) * .4); box(q, ox, b - h * .3, oz, w * 1.5, h * .6, w * 1.5, scale(under, 1.25), 'stone'); box(q, ox, b - h * .75, oz, w * .7, h * .5, w * .7, scale(under, 1.45), 'stone'); }
        }
      }
      // faces down every side the neighbours leave open
      for (const [di, dj, a, b, na, nb] of SIDES) {
        const other = column(i + di, j + dj);
        let pieces = [[s.b[a], t[a], s.b[b], t[b]]];
        if (other) for (const o of other) {
          const next = [];
          for (const [la, ha, lb, hb] of pieces) {
            const under = [la, Math.min(ha, o.b[na]), lb, Math.min(hb, o.b[nb])], over = [Math.max(la, o.t[na]), ha, Math.max(lb, o.t[nb]), hb];
            for (const p of [under, over]) if (Math.max(p[1] - p[0], p[3] - p[2]) > .02) next.push([Math.min(p[0], p[1]), p[1], Math.min(p[2], p[3]), p[3]]);
          }
          pieces = next;
        }
        if (!pieces.length) continue;
        const out = [di, 0, dj];
        const at = (k, y) => [x + CX[k] * c, y, z + CZ[k] * c];
        const shade_ = (covered(other, avg - 3) || dark < 1 ? .8 : 1) * (di ? .86 : dj > 0 ? 1 : .9);
        for (const [la, ha, lb, hb] of pieces) {
          const top = Math.max(ha, hb), bottom = Math.min(la, lb);
          // layers of rock, finer near the ground the player sees
          let y = bottom;
          while (y < top - 1e-6) {
            const fine = y > top - 7 && y > base + 8, h = fine ? 1.5 : 6, band = Math.floor(y / h + 1e-6), y1 = Math.min(top, (band + 1) * h);
            let ring = [[0, la], [1, lb], [1, hb], [0, ha]];
            for (const [limit, keep] of [[y, 1], [y1, -1]]) {
              const next = [];
              for (let n = 0; n < ring.length; n++) {
                const p = ring[n], w = ring[(n + 1) % ring.length], dp = (p[1] - limit) * keep, dw = (w[1] - limit) * keep;
                if (dp >= -1e-9) next.push(p);
                if (dp * dw < -1e-12) { const u = dp / (dp - dw); next.push([p[0] + (w[0] - p[0]) * u, limit]); }
              }
              ring = next;
            }
            if (ring.length >= 3) {
              const r_ = rockAt(y1), f = BAND[((band % BAND.length) + BAND.length) % BAND.length] * (.93 + hash(i * 3 + di, band, j * 3 + dj + seed) * .14);
              const col = scale(rgb(r_.side), f * shade_), lowf = y1 <= base + 6 ? .7 : 1;
              const A = at(a, 0), B = at(b, 0);
              poly(q, ring.map(([u, yy]) => [A[0] + (B[0] - A[0]) * u, yy, A[2] + (B[2] - A[2]) * u]), out, scale(col, lowf), r_.pattern === 'brick' ? 'brick' : r_.pattern === 'wood' || r_.pattern === 'bark' ? 'bark' : 'stone');
            }
            y = y1;
          }
          // the lip: turf or trim hanging over any drop worth seeing
          const da = ha - la, db = hb - lb;
          if (s.walk && Math.max(da, db) > .8 && Math.abs(ha - t[a]) < 1e-3 && Math.abs(hb - t[b]) < 1e-3) {
            const lip = scale(rgb(pal.top), .84 * dark), trim = scale(rgb(pal.trim), .9 * dark), A = at(a, 0), B = at(b, 0), e = .045;
            const at2 = (u, yy, o) => [A[0] + (B[0] - A[0]) * u + di * o, ha + (hb - ha) * u + yy, A[2] + (B[2] - A[2]) * u + dj * o];
            poly(q, [at2(0, -.1, e), at2(1, -.1, e), at2(1, -.3, e), at2(0, -.3, e)], out, lip, pal.pattern);
            poly(q, [at2(0, .012, -.15), at2(1, .012, -.15), at2(1, -.1, e), at2(0, -.1, e)], [di * .5, 1, dj * .5], trim, 'plain');
            const n = hash(i * 2 + di, j * 2 + dj, seed + 5);
            if (n < .3) poly(q, [at2(n, -.3, e * .7), at2(n + .34, -.3, e * .7), at2(n + .34, -.42 - n * .5, e * .7), at2(n, -.42 - n * .5, e * .7)], out, scale(lip, .92), pal.pattern);
            // nowhere to land below: a dark kerb says stop
            const below = other?.some(o => o.walk && mean(o.t) <= Math.min(ha, hb) + .5 && mean(o.t) >= Math.max(ha, hb) - 6);
            if (!below && !s.noKerb) {
              const k = scale(rgb(pal.under ?? pal.side), .7);
              poly(q, [at2(0, .18, 0), at2(1, .18, 0), at2(1, .18, -.22), at2(0, .18, -.22)], [0, 1, 0], k, 'stone');
              poly(q, [at2(0, 0, -.22), at2(1, 0, -.22), at2(1, .18, -.22), at2(0, .18, -.22)], [-di, 0, -dj], scale(k, 1.2), 'stone');
            }
          }
        }
      }
      if (s.walk && !s.path) decor.push([q, s, i, j, pal, dark]);
    }
  }

  // small things underfoot and at the foot of walls, so no floor reads as a bare plate
  const budget = 44000;
  let used = 0;
  for (const q of chunks.values()) used += q.n / 3;
  const spare = Math.max(0, budget - used), chance = Math.min(.14, spare / 24 / Math.max(1, decor.length));
  for (const [q, s, i, j, pal, dark] of decor) {
    const n = hash(i, j, seed + 101), x = s.x0 + s.sz * (.2 + hash(i, j, 103) * .6), z = s.z0 + s.sz * (.2 + hash(i, j, 107) * .6), y = cellY(s, s.t, x, z);
    let foot = false;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (column(i + di, j + dj)?.some(o => mean(o.t) > y + 1.4 && mean(o.b) < y + .5)) foot = [di, dj];
    if (foot && n < .3) {
      const w = .28 + hash(i, j, 109) * .4;
      box(q, s.x + foot[0] * s.sz * .34, y + w * .25, s.z + foot[1] * s.sz * .34, w, w * .62, w * .9, scale(rgb(rockAt(y).side), (.95 + n) * dark), 'stone');
    } else if (n < chance) {
      const col = scale(rgb(pal.top), dark), m = hash(i, j, 113);
      if (pal.pattern === 'leaf') { box(q, x, y + .09, z, .09, .18, .09, scale(col, 1.25), 'leaf'); box(q, x + .14, y + .06, z + .08, .08, .12, .08, scale(col, .75), 'leaf'); if (m < .14) box(q, x - .12, y + .14, z - .06, .13, .09, .13, rgb(m < .07 ? '#fff0a0' : '#ffb8d0'), 'plain'); }
      else if (pal.pattern === 'snow') box(q, x, y + .04, z, .3 + m * .5, .09, .24 + m * .3, scale(col, 1.08), 'snow');
      else if (pal.pattern === 'sand') box(q, x, y + .025, z, .5 + m * .5, .05, .12, scale(col, m < .5 ? .84 : 1.14), 'sand');
      else box(q, x, y + .05, z, .14 + m * .22, .1, .14 + m * .2, scale(col, m < .5 ? .72 : 1.2), 'stone');
    }
  }

  const out = [];
  for (const q of chunks.values()) {
    if (!q.n) continue;
    const geo = new THREE.BufferGeometry();
    for (const [name, k, size] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['uv', 'uv', 2], ['tile', 'tile', 2]]) geo.setAttribute(name, new THREE.BufferAttribute(q[k].slice(0, q.n * size), size));
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    out.push({ geo, roof: q.roof, tris: q.n / 3 });
  }
  return out;
}

/**
 * The land's material: the world material (pixel atlas, see-through round the goblin) plus the dark and lamp
 * uniforms of layers.js, a dollhouse cut of rock over a goblin who is indoors, and dark cross-sections.
 */
export function landMaterial(THREE, kit, U, roof) {
  const base = kit.MATS.world, mat = base.clone();
  mat.side = THREE.DoubleSide;
  mat.shadowSide = THREE.BackSide;                  // or every slope would shadow itself in stripes
  mat.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, U);
    shader.vertexShader = 'varying vec3 vAtW;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vAtW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `varying vec3 vAtW; uniform vec4 uFocus;
      uniform int uDarkN; uniform vec4 uDarkBox[4]; uniform vec3 uDarkY[4]; uniform vec4 uLamp[8]; uniform vec3 uRing[4]; uniform vec2 uRingR;\n` + shader.fragmentShader.replace('void main() {', `void main() {
      if (uFocus.w > 0.5 && vAtW.y > uFocus.y + ${roof ? '2.6' : '4.6'} && cameraPosition.y > vAtW.y - 1.0) {
        float away = length(vAtW.xz - uFocus.xz);
        vec2 cell = mod(floor(gl_FragCoord.xy), 2.0);
        if (away < 7.0 || (away < 8.5 && cell.x == cell.y)) discard;
      }`).replace('#include <opaque_fragment>', `
      for (int i = 0; i < 4; i++) {
        if (i < uDarkN && vAtW.x > uDarkBox[i].x && vAtW.x < uDarkBox[i].z && vAtW.z > uDarkBox[i].y && vAtW.z < uDarkBox[i].w && vAtW.y > uDarkY[i].x && vAtW.y < uDarkY[i].y) {
          float lit = 0.0;                                   // a negative ambient is a veil: lamps do not reach in
          if (uDarkY[i].z >= 0.0) for (int j = 0; j < 8; j++) if (uLamp[j].w > 0.0) lit = max(lit, 1.0 - smoothstep(uLamp[j].w * 0.55, uLamp[j].w, distance(vAtW, uLamp[j].xyz)));
          for (int j = 0; j < 4; j++) lit = max(lit, 1.0 - smoothstep(uRingR.x, uRingR.y, distance(vAtW, uRing[j])));
          outgoingLight *= mix(abs(uDarkY[i].z), 1.0, floor(lit * 4.0 + 0.5) * 0.25);
        }
      }
      if (!gl_FrontFacing) outgoingLight = vec3(0.035, 0.026, 0.055);
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => (base.customProgramCacheKey?.() ?? '') + '|land' + (roof ? 'R' : '');
  mat.userData.shadow = true;
  return mat;
}
