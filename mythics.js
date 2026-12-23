// The ten mythics (CONTRACT3_LOOT.md section 6): each with its own rig, moveset, passive, aura and ultimate.
// Pictures and numbers only: every hit, heal and step goes through the arsenal's primitives (P).

const { sin, cos, abs, min, max, atan2, hypot, sqrt, PI, random } = Math;
const TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };

/* ---------- block helpers. Rig lists are [x,y,z,w,h,d,color,pattern,rx,ry,rz] ---------- */
const box = (x, y, z, w, h, d, c, kind = 'plain', rx = 0, ry = 0, rz = 0) => [x, y, z, w, h, d, c, kind, rx, ry, rz];
// n goes of fn, which may give back one block or a list of them
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).flatMap(v => Array.isArray(v[0]) ? v : [v]);
// n blocks round a circle: flat on the ground (y), across the weapon (z) or along its side (x)
function hoop(n, r, w, h, d, c, y = 0, z = 0, plane = 'y', a0 = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + i / n * TAU;
    out.push(plane === 'y' ? box(sin(a) * r, y, z + cos(a) * r, w, h, d, c, 'plain', 0, a, 0)
      : plane === 'z' ? box(sin(a) * r, y + cos(a) * r, z, w, h, d, c, 'plain', 0, 0, -a)
        : box(0, y + cos(a) * r, z + sin(a) * r, h, d, w, c, 'plain', a, 0, 0));
  }
  return out;
}
const lump = (x, y, z, d, c, kind = 'plain') => [box(x, y, z, d, d * .72, d * .72, c, kind), box(x, y, z, d * .72, d, d * .72, c, kind), box(x, y, z, d * .72, d * .72, d, c, kind)];
// a hollow ball of cubes, for the very big round things
function ball(r, s, color) {
  const out = [], n = Math.ceil(r / s);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) {
    const x = i * s, y = j * s, z = k * s, d = hypot(x, y, z);
    if (d <= r && d > r - s * 1.25) out.push(box(x, y, z, s, s, s, color(x / d, y / d, z / d, i, j, k)));
  }
  return out;
}
// a bar from one point to another
function bar(a, b, w, c, kind = 'plain') {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = hypot(dx, dz);
  return box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, w, hypot(flat, dy) + w * .5, c, kind, -atan2(dy, flat), atan2(dx, dz), 0);
}
// a little goblin, feet at y, for the shapes that carry or replace the body
function figure(x, y, z, s, skin, cloth, eye = '#fff6c8', leg = '#4a3525') {
  const b = (px, py, pz, w, h, d, c) => box(x + px * s, y + py * s, z + pz * s, w * s, h * s, d * s, c);
  return [b(-.15, .2, 0, .2, .4, .24, leg), b(.15, .2, 0, .2, .4, .24, leg), b(0, .63, 0, .56, .46, .36, cloth), b(0, 1.12, 0, .6, .5, .52, skin),
    b(-.44, 1.18, 0, .28, .12, .09, skin), b(.44, 1.18, 0, .28, .12, .09, skin), b(-.13, 1.17, .27, .13, .11, .03, eye), b(.13, 1.17, .27, .13, .11, .03, eye),
    b(-.38, .66, .04, .16, .4, .18, skin), b(.38, .66, .04, .16, .4, .18, skin)];
}
// pips of a die face of half-size h, on the side that looks along +y, turned to any of the six sides
const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]];
function die(x, y, z, s, body, pip) {
  const h = s / 2 + s * .03, o = s * .27, d = s * .17, out = [box(x, y, z, s, s, s, body)];
  const sides = [[1, (u, v) => [u, h, v], [d, s * .05, d]], [6, (u, v) => [u, -h, v], [d, s * .05, d]], [2, (u, v) => [u, v, h], [d, d, s * .05]], [5, (u, v) => [u, v, -h], [d, d, s * .05]], [3, (u, v) => [h, u, v], [s * .05, d, d]], [4, (u, v) => [-h, u, v], [s * .05, d, d]]];
  for (const [n, at, size] of sides) for (const [u, v] of PIPS[n]) { const p = at(u * o, v * o); out.push(box(x + p[0], y + p[1], z + p[2], ...size, pip)); }
  return out;
}
const UP = [null, [0, 0, 0], [-PI / 2, 0, 0], [0, 0, PI / 2], [0, 0, -PI / 2], [PI / 2, 0, 0], [PI, 0, 0]];     // which turn puts face n on top

/* ---------- pieces in the world ---------- */
// see-through light (add) or shade laid into a joint; the material is its own
function veil(kit, joint, list, opacity = .4, add = true) {
  const b = kit.builder();
  for (const v of list) b.box(...v);
  const m = b.mesh(joint.g ?? joint, new kit.MATS.glow.constructor({ vertexColors: true, transparent: true, opacity, depthWrite: false, blending: add ? 2 : 1 }));
  if (m) m.userData.own = true;
  return m;
}
const trash = root => root.traverse(o => { o.geometry?.dispose(); if (o.userData.own) o.material.dispose(); });
const shown = (root, k) => { root.visible = k > .001; if (root.visible) root.scale.setScalar(k); };
// a thing built on the spot and moved by tick(self, t, h, dt); returning false ends it
function thing(P, o, make, tick) {
  if (!P.kit) return null;
  const R = P.kit.rig(), h = make(R, P.kit) ?? {};
  R.done();
  return P.actor({ life: 1, ...o, rig: { root: R.root }, update: (self, dt, t) => tick?.(self, t, h, dt), onEnd: self => { trash(R.root); o.onEnd?.(self); } });
}
// the shape an ultimate puts on the goblin. The script that follows poses it through F.t
let made = null;
function shape(kit, o, build, pose) {
  if (!kit) { made = { t: 0 }; return null; }            // a game with no screen still runs the rules
  const R = kit.rig(), h = build(R, kit);
  R.done();
  return made = { root: R.root, meshes: R.meshes, t: 0, mark: -9, height: o.height ?? 2, shadow: o.shadow ?? 2, worn: !!o.worn, flash: on => R.flash(on), pose(p) { pose(h, p, this); } };
}
// events at set times, a tick every frame, then done
function script(secs, events, tick) {
  let t = 0, i = 0;
  const F = made;                                     // the shape that goes with this ultimate
  events.sort((a, b) => a[0] - b[0]);
  return { update(dt) { t += dt; while (i < events.length && t >= events[i][0]) events[i++][1](t); tick?.(t, dt); return t < secs; },
    dispose() { F?.root?.traverse(o => o.userData.own && o.material.dispose()); } };
}
// the permanent aura: a small rig that stays with the goblin while the weapon is held
function aura(P, dt, make, tick) {
  const S = P.state;
  S.alive = .25; S.clock = (S.clock ?? 0) + dt; S.ulting = max(0, (S.ulting ?? 0) - dt);
  const g = P.goblin();
  if (S.aura || !g || !P.kit) return;
  S.aura = thing(P, { x: g.x, y: g.y, z: g.z, face: 0, life: 7.9, onEnd: () => S.aura = null }, make, (self, t, h, step) => {
    const at = P.goblin();
    if (!at || (S.alive -= step) < 0) return false;
    self.x = at.x; self.y = at.y; self.z = at.z; self.root.visible = !S.ulting;
    tick?.(S.clock, h, at, step);
  });
}
// a huge echo of the blade swinging round the goblin
function sweep(P, atk, list, { from, to, secs = .2, hold = .14, y = .85, opacity = .7, tilt = 0, edge = [] }) {
  thing(P, { x: atk.x, y: atk.y + y, z: atk.z, face: atk.face + from, life: secs + hold }, (R, kit) => { const j = R.joint(); veil(kit, j, list, opacity, false); j.glow(edge); j.rotation.z = tilt; }, (self, t) => {
    const g = P.goblin();
    if (g) { self.x = g.x; self.z = g.z; self.y = g.y + y; }
    self.face = atk.face + from + (to - from) * ease(t / secs);
  });
}
const spot = (atk, fwd, side = 0) => ({ x: atk.x + atk.dx * fwd + atk.dz * side, z: atk.z + atk.dz * fwd - atk.dx * side });
const around = (P, x, z, r) => P.foes().filter(f => hypot(f.x - x, f.z - z) <= r + (f.r ?? .4));
// lightning from one point to another
function zigzag(P, a, b, color, w = .14, life = .16) {
  const n = max(3, hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 1.4 | 0), pts = [a];
  for (let i = 1; i < n; i++) pts.push([0, 1, 2].map(k => a[k] + (b[k] - a[k]) * i / n + (random() - .5) * .7));
  pts.push(b);
  thing(P, { x: 0, y: 0, z: 0, face: 0, life }, (R, kit) => {
    const j = R.joint();
    j.glow(pts.slice(1).map((p, i) => bar(pts[i], p, w * .45, '#ffffff')));
    veil(kit, j, pts.slice(1).map((p, i) => bar(pts[i], p, w * 1.6, color)), .34);
  });
}
const chord = (P, notes, secs, wave = 'square', vol = .07, gap = 0) => notes.forEach((f, i) => P.tone(f, f * .99, secs, wave, vol, i * gap));

/* ================================================================ Nightfall, the Void Scythe */
const VOID = '#2a1d42', VIOLET = '#9a5cff', HEX = '#ff5ae8';
const curve = s => [.02 - 1.18 * s ** 1.25, 1.84 + .18 * sin(PI * s * .8) - 1.0 * s ** 1.7];       // [y, z] along the blade
function crescentPart(a, b) {
  const lit = [], glow = [], halo = [];
  for (let i = 0; i < 3; i++) {
    const s0 = a + (b - a) * i / 3, s1 = a + (b - a) * (i + 1) / 3, [y0, z0] = curve(s0), [y1, z1] = curve(s1), s = (s0 + s1) / 2;
    const y = (y0 + y1) / 2, z = (z0 + z1) / 2, rx = atan2(y0 - y1, z1 - z0), len = hypot(y1 - y0, z1 - z0) + .04, w = .4 * (1 - s) + .08, uy = cos(rx), uz = sin(rx);
    lit.push(box(0, y, z, .1, w, len, VOID, 'metal', rx));
    glow.push(box(0, y - uy * w * .55, z - uz * w * .55, .06, .09, len, VIOLET, 'plain', rx), box(0, y - uy * w * .68, z - uz * w * .68, .04, .03, len, '#f0e0ff', 'plain', rx));
    halo.push(box(0, y - uy * w * .2, z - uz * w * .2, .2, w * 1.8, len, VIOLET, 'plain', rx));
  }
  return { lit, glow, halo };
}
// the ghost blade that sweeps: a dark crescent with a lit inner edge, tip curling the way it swings
function reaperArc(flip, r) {
  const body = [bar([0, 0, .5], [0, 0, r], .11, VOID)], edge = [];
  for (let i = 0; i < 10; i++) {
    const s = i / 9, a = flip * s * .95, d = r - s * s * r * .22, w = .85 * (1 - s) + .14;
    body.push(box(sin(a) * d, 0, cos(a) * d, r * .13, .05, w, i % 2 ? '#3c1878' : '#4c2296', 'plain', 0, a));
    edge.push(box(sin(a) * (d - w * .5), 0, cos(a) * (d - w * .5), r * .12, .06, .09, i > 7 ? '#ffffff' : VIOLET, 'plain', 0, a));
  }
  return { body, edge };
}
function reap(P, atk, flip) {
  const { x, y, z, face } = atk, ghost = reaperArc(flip, 3.6);
  P.cone(x, z, face, 3.6, 2.36, { dmg: atk.damage, knock: -10 });
  sweep(P, atk, ghost.body, { from: -2.2 * flip, to: 2.2 * flip, edge: ghost.edge, hold: .18 });
  sweep(P, atk, ghost.body, { from: -2.9 * flip, to: 1.3 * flip, opacity: .28, y: .75, hold: .12 });
  for (let i = -5; i <= 5; i++) P.emit(x + sin(face + i * .4) * 3, y + .5, z + cos(face + i * .4) * 3, ['#3a1c66', '#1a0c30', VIOLET], { n: 4, speed: .8, up: 1.6, g: -1, life: .7, size: .24 });
  P.tone(flip > 0 ? 340 : 300, 60, .28, 'sawtooth', .09); P.tone(900, 180, .14, 'triangle', .05); P.shake(.1);
}
function nightThrow(P, atk) {
  const R = 3.5, T = .75, c = spot(atk, R);
  const blade = P.kit && P.model([[VOID, .9, .08, .3, 0, 0, .1], [VOID, .34, .08, .34, .55, 0, -.1], [VOID, .34, .08, .34, -.55, 0, -.1], [VIOLET, 1.1, .1, .09, 0, 0, .3, 1], [VIOLET, .3, .1, .09, .72, 0, .1, 1], [VIOLET, .3, .1, .09, -.72, 0, .1, 1], ['#f0e0ff', .18, .1, .18, .95, 0, -.14, 1], ['#f0e0ff', .18, .1, .18, -.95, 0, -.14, 1], [HEX, .2, .2, .2, 0, 0, 0, 1]], 2.1);
  P.shot({ mesh: blade || undefined, x: atk.x, z: atk.z, y: atk.y + .8, life: T, over: true, pierce: true, r: 1.1, dmg: atk.damage, knock: -6,
    path: t => { const q = t / T * TAU, along = R - cos(q) * R, side = sin(q) * 1.35; return { x: atk.x + atk.dx * along + atk.dz * side, z: atk.z + atk.dz * along - atk.dx * side, y: atk.y + .85 }; },
    tick: (k, t) => { if (blade) blade.rotation.y = t * 24; P.emit(k.x, k.y, k.z, [VIOLET, HEX, '#1a0c30'], { n: 3, speed: .4, up: .2, g: 0, life: .35, size: .2 }); } });
  // the rift it leaves behind
  thing(P, { x: c.x, y: atk.y, z: c.z, face: 0, life: 1.5 }, (R2, kit) => {
    const spin = R2.joint(), tear = R2.joint();
    spin.glow(hoop(14, 2.1, .5, .05, .1, VIOLET, .08)); spin.glow(hoop(9, 1.3, .4, .05, .09, HEX, .1));
    veil(kit, spin, hoop(12, 1.0, .6, .03, 1.6, '#120624', .05), .75, false);
    tear.glow([box(0, 1.0, 0, .07, 1.9, .07, '#f0e0ff')]); veil(kit, tear, [box(0, 1, 0, .55, 2.1, .2, VIOLET), box(0, 1, 0, .2, 2.5, .5, HEX)], .45);
    return { spin, tear };
  }, (self, t, h) => { const k = min(1, t * 4) * clamp((1.5 - t) * 3); shown(self.root, k); h.spin.rotation.y = -t * 7; h.tear.rotation.y = t * 11; h.tear.scale.x = 1 + sin(t * 30) * .3; });
  P.zone({ x: c.x, z: c.z, r: 2.2, life: .8, delay: .35, every: .3, onTick: (a, list) => { for (const f of list) P.hit(f, 20, { knock: -7, dx: f.x - a.x, dz: f.z - a.z }); P.tone(120, 50, .18, 'sine', .08); } });
  P.tone(200, 700, .35, 'sawtooth', .07); P.tone(700, 150, .4, 'sawtooth', .06, .35);
}
const NIGHTFALL = {
  key: 'myth_nightfall', legacy: 26, name: 'Nightfall, the Void Scythe', line: 'The sun asked for it back. No.', rar: 5, color: VIOLET, verb: 'reaped', hold: 'staff', range: 3.6, sfx: [220, 60, .25, 'sawtooth'], aura: [VIOLET, HEX],
  model: [['#5a447a', .11, .11, 2.1, 0, 0, .45], [HEX, .17, .17, .1, 0, 0, -.25, 1], [VIOLET, .17, .17, .1, 0, 0, .85, 1], ['#7a50c0', .34, .38, .36, 0, 0, 1.6], [HEX, .38, .16, .18, 0, 0, 1.6, 1], ['#7a50c0', .1, .4, .36, 0, -.26, 1.76], ['#7a50c0', .09, .4, .36, 0, -.56, 1.56], ['#7a50c0', .08, .36, .36, 0, -.82, 1.28], ['#7a50c0', .07, .28, .32, 0, -1.02, 1.0], ['#c89cff', .12, .4, .11, 0, -.34, 1.52, 1], ['#c89cff', .12, .4, .11, 0, -.63, 1.32, 1], ['#c89cff', .12, .34, .11, 0, -.88, 1.06, 1], ['#f0e0ff', .1, .14, .28, 0, -1.14, .74, 1], ['#7a50c0', .1, .24, .22, 0, .28, 1.52], ['#c89cff', .08, .24, .1, 0, .46, 1.4, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([box(0, 0, .66, .1, .1, 1.9, '#1b1426', 'wood'), box(0, 0, -.28, .16, .16, .12, VOID, 'bone'), box(0, -.02, -.36, .07, .07, .08, VOID, 'bone'),
      box(0, .25, 1.56, .08, .24, .18, VOID, 'bone', -.5), box(0, .46, 1.42, .06, .24, .1, VOID, 'bone', -.9), box(0, .2, 1.32, .06, .18, .1, VOID, 'bone', -.7), ...lump(0, 0, 1.66, .4, VOID, 'bone')]);
    base.glow([...[-.18, .1, .5, 1.0, 1.35].map(z => box(0, 0, z, .13, .13, .07, VIOLET)), box(0, 0, 1.66, .43, .2, .2, HEX), box(0, 0, 1.66, .45, .05, .11, '#12061c'), box(0, .2, 1.66, .16, .03, .16, HEX)]);
    const lids = [1, -1].map(s => { const j = R.joint(); j.position.z = 1.66; j.add([box(.225, 0, 0, .04, .11, .26, '#3c2a5c', 'bone'), box(-.225, 0, 0, .04, .11, .26, '#3c2a5c', 'bone')]); return { j, s }; });
    const segs = [[.05, .34], [.38, .66], [.7, 1]].map(([a, b]) => { const j = R.joint(), p = crescentPart(a, b); j.add(p.lit).glow(p.glow); veil(kit, j, p.halo, .16); return j; });
    R.done();
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      const full = s.charge >= 1, open = full ? 1 : clamp(.12 + s.strike);
      for (const { j, s: k } of lids) j.position.y = k * (.055 + open * .14);
      segs.forEach((j, k) => { const gap = sin(t * 2.6 + k * 1.5); j.position.set(sin(t * 3.1 + k * 2) * .02, -gap * .035 - k * .02 - s.strike * .09 * k, sin(t * 2.1 + k) * .03 + s.strike * .05 * k); j.scale.x = 1 + (full ? sin(t * 9 + k) * .4 + .4 : 0); });
      R.root.scale.setScalar(1 + s.strike * .2 + s.wind * .08); R.root.rotation.z = -1.4 * (1 - s.strike);
    };
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'slash', windup: .14, recover: .16, cool: .52, pep: 10, damage: 60, use: (P, atk) => reap(P, atk, 1) },
    { style: 'back', windup: .14, recover: .16, cool: .52, pep: 10, damage: 60, use: (P, atk) => reap(P, atk, -1) },
    { style: 'throw', windup: .18, recover: .24, cool: .9, pep: 16, damage: 80, use: nightThrow }
  ],
  passive(P, dt) {
    aura(P, dt, (R, kit) => {
      const orbit = R.joint();
      for (const s of [1, -1]) { orbit.glow([box(s * .85, .9, 0, .08, .11, .08, HEX)]); veil(kit, orbit, [box(s * .85, .9, 0, .2, .24, .2, '#3c1878'), box(s * .82, .86, -s * .2, .13, .15, .2, '#3c1878'), box(s * .74, .82, -s * .38, .08, .09, .15, VIOLET)], .8, false); }
      veil(kit, R.joint(), hoop(10, .75, .42, .02, .34, '#1a0830', .04), .55, false);
      return { orbit };
    }, (t, h, g, step) => { h.orbit.rotation.y = t * 2.4; h.orbit.position.y = sin(t * 3) * .12; if (random() < step * 14) P.emit(g.x + (random() - .5) * .9, g.y + .15, g.z + (random() - .5) * .9, ['#3a1c66', '#1a0c30', '#6a3ab0'], { n: 1, speed: .3, up: 1.2, g: -1.2, life: .9, size: .24 }); });
  },
  // every kill lets a soul go looking for the next one
  onKill(P, foe) {
    const { x, z } = foe, y = (foe.y ?? 0) + 1.1;
    P.later(.08, () => {
      const wisp = P.kit && P.model([['#f0e0ff', .22, .22, .22, 0, 0, 0, 1], [VIOLET, .34, .14, .14, 0, 0, -.1, 1], [VIOLET, .14, .34, .14, 0, 0, -.1, 1], [HEX, .12, .12, .3, 0, 0, -.3, 1]], 1.2);
      P.shot({ mesh: wisp || undefined, x, z, y, face: P.rng() * TAU, speed: 9, life: 1.3, home: true, homeRange: 12, turn: 10, over: true, dmg: 40, r: .4, tick: k => P.emit(k.x, k.y, k.z, [VIOLET, '#f0e0ff'], { n: 1, speed: .2, up: .4, g: -1, life: .35, size: .16 }) });
      P.tone(520, 1400, .3, 'sine', .06);
    });
  },
  ult: {
    name: 'Event Horizon', secs: 5.3, sky: ['#0a0018', '#2a0850'], tint: ['#3a0a66', .2],
    form: kit => shape(kit, { height: 3.2, shadow: 2.6 }, (R, kit) => {
      const robe = '#34205a', fold = '#4c3080', bone = '#e8e0fa';
      const body = R.joint(), head = R.joint(body, 0, 2.45, 0), tail = R.joint(body, 0, .95, 0), arm = R.joint(body, .72, 1.95, .1);
      body.add([box(0, 1.2, 0, 1.0, .55, .66, robe, 'cloth'), box(0, 1.65, 0, .86, .45, .6, fold, 'cloth'), box(0, 2.03, -.02, 1.36, .36, .72, robe, 'cloth'), box(-.74, 2.18, 0, .34, .24, .5, fold, 'cloth', 0, 0, .4), box(.74, 2.18, 0, .34, .24, .5, fold, 'cloth', 0, 0, -.4),
        box(0, 1.5, -.42, .9, 1.3, .14, fold, 'cloth', -.12), box(-.72, 1.55, .12, .22, .7, .26, robe, 'cloth'), box(-.76, 1.1, .22, .18, .3, .2, bone, 'bone')]);
      body.glow([box(0, 1.9, .39, .1, .5, .04, HEX), box(0, 1.66, -.52, .09, .95, .03, HEX), box(0, 1.9, -.53, .5, .08, .03, HEX), box(0, 1.55, -.53, .34, .07, .03, VIOLET), box(0, 2.22, -.34, 1.2, .05, .1, VIOLET), box(-.9, 2.3, 0, .09, .09, .46, HEX, 'plain', 0, 0, .4), box(.9, 2.3, 0, .09, .09, .46, HEX, 'plain', 0, 0, -.4),
        ...[-.46, .46].map(x => box(x, 1.5, -.5, .05, 1.15, .03, VIOLET, 'plain', -.12)), box(0, .9, -.4, 1.06, .06, .06, HEX)]);
      tail.add(times(7, i => box((i - 3) * .17, -.28 - (i % 3) * .14, (i % 2) * .16 - .08, .19, .7 + (i % 3) * .26, .34, i % 2 ? robe : fold, 'cloth')));
      tail.glow(times(7, i => box((i - 3) * .17, -.66 - (i % 3) * .28, -.16 + (i % 2) * .16 - .08, .11, .12, .1, i % 2 ? VIOLET : HEX)));
      head.add([...lump(0, 0, -.06, .92, robe, 'cloth'), box(0, .46, -.2, .5, .26, .5, fold, 'cloth', -.5), box(0, .62, -.42, .24, .2, .34, fold, 'cloth', -.9), box(0, -.04, .34, .6, .5, .12, '#050008')]);
      head.glow([box(-.17, .02, .42, .19, .13, .06, HEX), box(.17, .02, .42, .19, .13, .06, HEX), box(-.17, .02, .46, .08, .08, .03, '#ffffff'), box(.17, .02, .46, .08, .08, .03, '#ffffff'),
        // the eyes burn so hard that the flames stream out past the hood
        ...[-1, 1].flatMap(s => [box(s * .48, .1, .12, .16, .1, .4, HEX), box(s * .6, .22, -.16, .1, .09, .34, VIOLET), box(s * .66, .36, -.42, .06, .07, .24, VIOLET)])]);
      arm.add([box(0, -.34, 0, .24, .74, .28, robe, 'cloth'), box(0, -.76, .06, .18, .2, .2, bone, 'bone'), bar([.06, -1.7, -.3], [.06, 1.25, .2], .11, '#120a1e', 'wood')]);
      arm.glow([bar([.06, 1.25, .2], [-.6, 1.5, .25], .15, VIOLET), bar([-.6, 1.5, .25], [-1.35, 1.36, .25], .13, VIOLET), bar([-1.35, 1.36, .25], [-1.85, .9, .25], .08, '#f0e0ff'), bar([-.3, 1.55, .25], [-1.3, 1.52, .25], .05, '#f0e0ff'), box(.06, 1.28, .2, .24, .24, .24, HEX)]);
      veil(kit, arm, [bar([.06, 1.2, .2], [-.8, 1.45, .25], .42, VIOLET), bar([-.8, 1.45, .25], [-1.8, .95, .25], .3, VIOLET)], .28);
      veil(kit, tail, times(9, i => { const a = i / 9 * TAU; return box(sin(a) * .7, -.55 - (i % 3) * .2, cos(a) * .55, .16, .5 + (i % 2) * .3, .16, '#6a2ac8', 'plain', 0, a); }), .4);
      return { body, head, tail, arm };
    }, (h, p, F) => {
      const t = F.t, s = clamp(1 - (t - F.mark) / .5) * (t >= F.mark ? 1 : 0), side = F.side ?? 1;
      h.body.position.y = .45 + sin(t * 2.2) * .18 + ease(t * 2.5) * .25; h.body.rotation.y = s * side * (2.2 * ease(1 - s) - 1.1); h.body.rotation.x = p.run * .25;
      h.head.rotation.x = sin(t * 1.4) * .06; h.tail.rotation.x = -.25 - p.run * .5 + sin(t * 3) * .12; h.arm.rotation.set(-s * 1.1 - p.strike * .8, 0, sin(t * 2) * .06 + s * side * .8);
    }),
    use(P, atk) {
      const F = made, S = P.state, sun = spot(atk, 6), y = atk.y;
      S.ulting = 5.3;
      const star = thing(P, { x: sun.x, y: y + 2.9, z: sun.z, face: atk.face, life: 5.2 }, (R, kit) => {
        const core = R.joint(), disc = R.joint(), inner = R.joint(), fallA = R.joint(), fallB = R.joint(), ground = R.joint();
        core.add(ball(1.45, .34, (x, yy, z, i, j, k) => (i + j + k) % 5 === 0 ? '#1a0630' : '#040008'));
        const halo = R.joint(); veil(kit, halo, hoop(28, 1.75, .42, .3, .05, VIOLET, 0, 0, 'z'), .75); veil(kit, halo, hoop(28, 2.15, .52, .5, .04, '#5a18b8', 0, 0, 'z'), .34); halo.glow(hoop(28, 1.57, .36, .05, .05, '#f0e0ff', 0, -.06, 'z'));
        disc.glow(hoop(26, 2.5, .5, .09, .16, HEX, 0)); veil(kit, disc, [...hoop(22, 2.9, .72, .04, .5, VIOLET, 0), ...hoop(22, 2.5, .6, .14, .14, HEX, 0)], .34);
        inner.glow(hoop(20, 1.85, .46, .1, .12, '#f0e0ff', 0, 0, 'z'));
        for (const [j, ph] of [[fallA, 0], [fallB, .2]]) j.glow(times(22, i => { const a = i * 2.4 + ph * 9, r = 3.4 + (i % 5) * .7; return box(sin(a) * r, ((i * 7) % 9 - 4) * .32, cos(a) * r, .14, .14, .5, i % 3 ? VIOLET : HEX, 'plain', 0, a); }));
        ground.position.y = -2.8; veil(kit, ground, [...hoop(20, 2.2, .75, .02, 2.2, '#0a0014', .06)], .7, false); ground.glow(hoop(30, 3.4, .5, .04, .09, VIOLET, .09)); ground.glow(hoop(22, 1.2, .3, .04, .09, HEX, .1));
        return { core, disc, inner, falls: [fallA, fallB], ground };
      }, (self, t, h) => {
        const gone = clamp((t - 4.2) / .35);
        shown(self.root, ease(t / .7) * (1 - gone * .96));
        h.core.rotation.y = t * 1.5; h.disc.rotation.set(.34, t * 3.2, .1); h.inner.rotation.set(t * 1.1, t * 2.3, 0); h.ground.rotation.y = -t * 2.5;
        h.falls.forEach((j, i) => { const k = (t * 1.1 + i * .5) % 1; j.scale.setScalar(1.45 - k * 1.2); j.rotation.y = t * 2 + k * k * 4; });
      });
      const reapAll = (n, flip) => {
        const g = P.goblin(), a = atk.face + (n === 1 ? 0 : flip * .5);
        F.mark = F.t; F.side = flip;
        const ghost = reaperArc(flip, 7.8);
        P.cone(g.x, g.z, atk.face, 8, PI * .55, { dmg: 90, knock: 6 });
        sweep(P, { ...atk, face: a }, ghost.body, { from: -1.9 * flip, to: 1.9 * flip, secs: .26, hold: .26, y: 1.0, opacity: .72, edge: ghost.edge });
        P.fx.slash(g.x, g.y + 1.2, g.z, a, VIOLET, 7.8, { arc: 3.4, flip, time: .3, tilt: .15 * flip });
        P.tone(400, 40, .5, 'sawtooth', .12); P.tone(1300, 200, .22, 'square', .06); P.shake(.25);
      };
      const tug = () => { for (const f of around(P, sun.x, sun.z, 10).slice(0, 5)) P.hit(f, 0, { knock: -11, dx: f.x - sun.x, dz: f.z - sun.z }); P.tone(52, 46, .7, 'sawtooth', .07); };
      return script(5.3, [
        ...[.1, .65, 1.35, 2.35, 3.35].map(t => [t, tug]),
        [.9, () => reapAll(0, 1)], [1.9, () => reapAll(1, -1)], [2.9, () => reapAll(2, 1)],
        [4.2, () => { P.tone(80, 1500, .4, 'sawtooth', .11); }],
        [4.6, () => {
          P.circle(sun.x, sun.z, 10, { dmg: 200, knock: 20 }); P.flash('#e8d0ff'); P.shake(.7);
          P.fx.shock(sun.x, y + 2.5, sun.z, VIOLET, 9, .55); P.fx.shock(sun.x, y + 1, sun.z, '#ffffff', 3, .24); P.fx.pillar(sun.x, y, sun.z, VIOLET, 2.6, 16, .7); P.fx.scorch(sun.x, y, sun.z, 6, VIOLET, 2.5);
          for (const r of [4, 7, 10]) P.ring(sun.x, y, sun.z, r % 2 ? HEX : VIOLET, r, .55);
          P.fx.sparks(sun.x, y + 3, sun.z, [VIOLET, HEX, '#ffffff'], 120, 18, 10, .8, .13);
          P.tone(160, 30, .9, 'sawtooth', .16); P.tone(2000, 90, .5, 'square', .08);
          if (star) star.end();
        }]
      ], (t, dt) => {
        F.t = t; if (random() < dt * 30 && t < 4.4) { const a = random() * TAU, r = 3 + random() * 6; P.emit(sun.x + sin(a) * r, y + .2, sun.z + cos(a) * r, [VIOLET, HEX, '#1a0c30'], { n: 1, speed: .2, up: 3, g: -4, life: .8, size: .18 }); }
      });
    }
  }
};

/* ================================================================ Kingsblade, the Crown Unbroken */
const GOLD = '#ffc93a', DEEP = '#c8861c', PALE = '#fff3b0', RED = '#e8303c';
// a greatsword pointing +z, flat, from hilt at z0
const blade = (z0, len, w, c, y = 0, x = 0) => [box(x, y, z0 + .04, w * 1.9, .1, w * .38, c), box(x, y, z0 + len * .44, w, .08, len * .72, c), box(x, y, z0 + len * .83, w * .7, .08, len * .12, c), box(x, y, z0 + len * .93, w * .38, .08, len * .1, c), box(x, y, z0 - w * .6, w * .3, .1, w, c)];
function crownArc(r, c) {
  const out = [];
  for (let i = -8; i <= 8; i++) { const a = i * .095, k = 1 - abs(i) / 9; out.push(box(sin(a) * r, 0, cos(a) * r - .25 * (1 - k), r * .12, .12 + k * .16, .3 + k * .65, abs(i) < 3 ? PALE : c, 'plain', 0, a)); }
  return out;
}
const ghostSword = () => blade(.7, 2.8, .46, DEEP), swordEdge = () => [box(-.24, 0, 2.0, .07, .1, 1.9, PALE), box(.24, 0, 2.0, .07, .1, 1.9, PALE), box(0, 0, 3.4, .12, .1, .24, '#ffffff'), box(0, 0, 2.0, .1, .11, 1.9, GOLD)];
function kingSlash(P, atk, flip) {
  const { x, y, z, face } = atk;
  P.cone(x, z, face, 3.5, 1.75, { dmg: atk.damage, knock: 10 });
  sweep(P, atk, ghostSword(), { from: -1.75 * flip, to: 1.75 * flip, opacity: .85, tilt: .12 * flip, edge: swordEdge() });
  P.fx.slash(x, y + .8, z, face, GOLD, 3.5, { arc: 3.6, flip, time: .28, tilt: .2 * flip });
  for (let i = -4; i <= 4; i++) P.emit(x + sin(face + i * .4) * 2.8, y + .8, z + cos(face + i * .4) * 2.8, [GOLD, PALE, '#ffffff'], { n: 2, speed: 1.6, up: 2, life: .5, size: .12 });
  chord(P, flip > 0 ? [523, 784] : [587, 880], .16, 'square', .05, .02); P.tone(220, 80, .16, 'sawtooth', .07); P.shake(.1);
}
function kingOverhead(P, atk) {
  P.lane(atk.x, atk.z, atk.face, 8.4, 2, { dmg: atk.damage, knock: 8 });
  thing(P, { x: atk.x, y: atk.y, z: atk.z, face: atk.face, life: .95 }, (R, kit) => ({
    rise: Array.from({ length: 7 }, (_, i) => {
      const j = R.joint(); j.position.z = 1.3 + i * 1.15;
      const s = 1 + i * .09;
      j.glow([box(0, .9 * s, 0, .3 * s, 1.5 * s, .1, GOLD), box(0, 1.76 * s, 0, .17 * s, .28 * s, .1, PALE), box(0, .9 * s, 0, .08, 1.5 * s, .13, '#ffffff'), box(0, .2, 0, .8 * s, .16, .18, DEEP), ...hoop(8, .55 * s, .3, .06, .1, GOLD, .06)]);
      veil(kit, j, [box(0, 1.1 * s, .06, .62 * s, 2.2 * s, .06, DEEP)], .5, false);
      j.scale.set(1, .001, 1);
      return j;
    })
  }), (self, t, h) => h.rise.forEach((j, i) => { const k = t - i * .045; j.visible = k > 0 && k < .55; j.scale.set(1, max(.001, ease(k * 9) * clamp((.55 - k) * 4)), 1); }));
  for (let i = 0; i < 7; i++) P.later(i * .045, () => { const p = spot(atk, 1.3 + i * 1.15); if (i % 3 === 0) P.fx.pillar(p.x, atk.y, p.z, GOLD, .25, 4, .22); P.emit(p.x, atk.y + .2, p.z, [GOLD, PALE, DEEP], { n: 8, speed: 4, up: 4, size: .15 }); P.tone(330 + i * 90, 300 + i * 90, .16, 'square', .05); });
  P.tone(140, 45, .35, 'sawtooth', .11); P.shake(.25);
}
// a spectral blade drops on whoever was just struck
function skyBlade(P, foe, dmg = 20) {
  const { x, z } = foe, y = foe.y ?? 0;
  thing(P, { x, y: y + 4.5, z, face: P.rng() * TAU, life: .42 }, (R, kit) => {
    const j = R.joint();
    j.glow([box(0, .65, 0, .24, .9, .08, PALE), box(0, .12, 0, .13, .22, .08, '#ffffff'), box(0, 1.14, 0, .7, .12, .12, GOLD), box(0, 1.34, 0, .1, .3, .1, DEEP)]);
    veil(kit, j, [box(0, .7, 0, .55, 1.3, .25, GOLD), box(0, 1.9, 0, .2, 1.4, .2, GOLD)], .35);
  }, (self, t) => { self.y = y + .3 + max(0, 1 - t / .18) ** 2 * 4.2; });
  P.later(.18, () => { const S = P.state; S.blading = true; P.hit(foe, dmg, { knock: 2 }); S.blading = false; P.ring(x, y, z, GOLD, 1.1, .2); P.tone(1500, 700, .08, 'triangle', .04); });
}
const CROWN = {
  key: 'myth_crown', legacy: 29, name: 'Kingsblade, the Crown Unbroken', line: 'It already knows your name. Sire.', rar: 5, color: GOLD, verb: 'knighted', hold: 'staff', range: 3.5, sfx: [392, 660, .14, 'square'], aura: [GOLD, PALE],
  model: [['#7a1f30', .1, .1, .42, 0, 0, -.08], [GOLD, .17, .17, .12, 0, 0, -.34], [RED, .19, .08, .08, 0, 0, -.34, 1], [GOLD, .74, .13, .15, 0, 0, .18], [DEEP, .14, .14, .2, -.4, 0, .26], [DEEP, .14, .14, .2, .4, 0, .26], [GOLD, .36, .09, 1.5, 0, 0, 1.0], [PALE, .1, .11, 1.45, 0, 0, 1.0, 1], [GOLD, .26, .09, .22, 0, 0, 1.84], [PALE, .13, .09, .2, 0, 0, 2.02, 1], [GOLD, .62, .08, .12, 0, .28, .5, 1], [GOLD, .62, .08, .12, 0, -.28, .5, 1], [GOLD, .08, .5, .12, -.31, 0, .5, 1], [GOLD, .08, .5, .12, .31, 0, .5, 1], [PALE, .08, .08, .22, 0, .3, .66, 1], [PALE, .08, .08, .22, -.3, .12, .66, 1], [PALE, .08, .08, .22, .3, .12, .66, 1], [RED, .12, .12, .05, 0, .07, .18, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([box(0, 0, -.1, .1, .1, .46, '#7a1f30', 'cloth'), ...lump(0, 0, -.35, .19, GOLD, 'metal'), box(0, 0, .18, .56, .14, .16, GOLD, 'metal'), box(0, 0, .29, .46, .13, .1, DEEP, 'metal'),
      box(0, 0, 1.0, .38, .09, 1.5, GOLD, 'metal'), box(0, 0, 1.83, .28, .09, .2, GOLD, 'metal'), box(0, 0, 1.98, .17, .09, .14, GOLD, 'metal')]);
    base.glow([box(0, 0, -.38, .24, .07, .07, RED), box(0, .08, .18, .14, .05, .12, RED), box(0, -.08, .18, .14, .05, .12, RED), box(-.205, 0, 1.0, .04, .1, 1.5, PALE), box(.205, 0, 1.0, .04, .1, 1.5, PALE), box(0, 0, 1.0, .09, .11, 1.4, PALE), box(0, 0, 2.09, .09, .09, .1, '#ffffff'),
      ...[.6, .95, 1.3].map(z => box(0, .062, z, .13, .02, .13, '#ffffff', 'plain', 0, PI / 4))]);
    const wings = [-1, 1].map(s => {
      const j = R.joint(); j.position.set(s * .27, 0, .18);
      j.add([box(s * .16, 0, .03, .34, .11, .13, GOLD, 'metal', 0, -s * .35), box(s * .34, 0, .16, .13, .09, .3, DEEP, 'metal', 0, s * .3), box(s * .24, 0, -.08, .26, .07, .09, DEEP, 'metal', 0, s * .2)]);
      j.glow([box(s * .39, 0, .34, .08, .08, .14, PALE)]);
      return { j, s };
    });
    const crown = R.joint(); crown.position.z = .56;
    crown.glow([...hoop(10, .4, .26, .08, .16, GOLD, 0, 0, 'z'), ...times(5, i => { const a = i / 5 * TAU; return [box(sin(a) * .41, cos(a) * .41, .15, .1, .1, .18, GOLD, 'plain', 0, 0, -a), box(sin(a) * .41, cos(a) * .41, .28, .07, .07, .09, PALE, 'plain', 0, 0, -a)]; }),
      ...times(5, i => { const a = (i + .5) / 5 * TAU; return box(sin(a) * .45, cos(a) * .45, 0, .08, .07, .08, i % 2 ? '#4ad8ff' : RED, 'plain', 0, 0, -a); })]);
    const halo = R.joint(); halo.position.z = 1.45;
    veil(kit, halo, [...hoop(12, .34, .14, .05, .05, PALE, 0, 0, 'z')], .7);
    veil(kit, base, [box(-.3, 0, 1.1, .12, .06, 1.7, GOLD), box(.3, 0, 1.1, .12, .06, 1.7, GOLD)], .3);
    R.done();
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      crown.rotation.z = t * 2.2 + s.strike * 6; crown.position.z = .56 + sin(t * 2) * .05 + s.wind * .3;
      halo.rotation.z = -t * 1.3; halo.position.z = .9 + (t * .5 % 1) * 1.0; halo.scale.setScalar(1 - (t * .5 % 1) * .45);
      for (const w of wings) { w.j.rotation.y = -w.s * (s.strike * .7 + sin(t * 1.8) * .08 + s.charge * .2); w.j.rotation.z = w.s * s.wind * .3; }
      R.root.scale.setScalar(1 + s.strike * .22 + s.wind * .1);
    };
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'slash', windup: .15, recover: .18, cool: .56, pep: 10, damage: 65, use: (P, atk) => kingSlash(P, atk, 1) },
    { style: 'back', windup: .15, recover: .18, cool: .56, pep: 10, damage: 65, use: (P, atk) => kingSlash(P, atk, -1) },
    { style: 'slam', windup: .26, recover: .3, cool: 1.0, pep: 16, damage: 110, use: kingOverhead }
  ],
  passive(P, dt) {
    aura(P, dt, (R, kit) => {
      const ring = R.joint(), motes = R.joint();
      ring.glow(hoop(16, 1.0, .26, .03, .06, GOLD, .05)); ring.glow(times(5, i => { const a = i / 5 * TAU; return box(sin(a) * 1.12, .06, cos(a) * 1.12, .12, .03, .28, PALE, 'plain', 0, a); }));
      veil(kit, ring, hoop(12, .8, .45, .02, .4, DEEP, .03), .3);
      motes.glow(times(9, i => { const a = i * 2.4; return box(sin(a) * (.6 + i % 3 * .2), .3 + (i * 5 % 9) * .2, cos(a) * (.6 + i % 3 * .2), .06, .1, .06, i % 2 ? GOLD : PALE); }));
      return { ring, motes };
    }, (t, h) => { h.ring.rotation.y = t * .9; h.motes.rotation.y = -t * 1.4; h.motes.position.y = (t * .5 % 1) * .35; });
  },
  // every hit calls a blade down from above, four a second at most
  onHit(P, foe) {
    const S = P.state;
    if (S.blading || S.ulting) return;
    S.calls = (S.calls ?? []).filter(t => (S.clock ?? 0) - t < 1);
    if (S.calls.length >= 4) return;
    S.calls.push(S.clock ?? 0);
    P.later(.06, () => skyBlade(P, foe));
  },
  ult: {
    name: 'Coronation', secs: 6, sky: ['#3a1c08', '#c8801c'], tint: ['#ffb02e', .12], cool: 1.8, damage: 90,
    form: kit => shape(kit, { height: 3.4, shadow: 2.8 }, (R, kit) => {
      const k = 2.2, legs = [-1, 1].map(s => { const j = R.joint(R.root, s * .34, .9, 0); j.add([box(0, -.42, 0, .46, .9, .54, DEEP, 'metal'), box(0, -.82, .08, .54, .2, .7, GOLD, 'metal')]); return j; });
      const body = R.joint(), head = R.joint(body, 0, 2.46, 0), arm = R.joint(body, .92, 1.85, .05), cape = R.joint(body, 0, 2.0, -.42);
      body.add([box(0, 1.4, 0, .56 * k, .46 * k, .36 * k, GOLD, 'metal'), box(0, 1.0, 0, 1.3, .24, .86, DEEP, 'metal'), box(0, 1.55, .43, .5, .56, .1, PALE, 'metal'),
        ...[-1, 1].flatMap(s => [...lump(s * .78, 1.92, 0, .56, GOLD, 'metal'), box(s * .86, 2.26, 0, .16, .3, .16, PALE, 'metal', 0, 0, -s * .4)]), box(-.9, 1.3, .06, .34, .9, .4, '#6ac848'), box(-.9, .82, .1, .4, .26, .44, GOLD, 'metal')]);
      body.glow([box(0, 1.56, .5, .2, .24, .04, RED), box(0, 1.56, .52, .08, .1, .02, '#ffffff')]);
      head.add([box(0, 0, 0, .6 * 1.7, .5 * 1.7, .52 * 1.7, '#6ac848'), box(-.72, .08, 0, .46, .2, .14, '#6ac848'), box(.72, .08, 0, .46, .2, .14, '#6ac848'), box(0, -.3, .3, .8, .3, .36, '#f4f0e8', 'fur'), box(0, -.55, .3, .46, .34, .28, '#f4f0e8', 'fur')]);
      head.glow([box(-.22, .08, .46, .22, .18, .04, '#fff6c8'), box(.22, .08, .46, .22, .18, .04, '#fff6c8')]);
      head.glow([...hoop(12, .62, .34, .2, .12, GOLD, .82), ...times(6, i => { const a = i / 6 * TAU; return [box(sin(a) * .62, 1.06, cos(a) * .62, .17, .34, .1, GOLD, 'plain', 0, a), box(sin(a) * .62, 1.28, cos(a) * .62, .1, .1, .08, i % 2 ? RED : PALE, 'plain', 0, a)]; })]);
      cape.add([box(0, -.62, -.1, 1.5, 1.3, .12, RED, 'cloth', .16), box(0, -1.5, -.34, 1.8, .7, .1, '#b01828', 'cloth', .3), box(0, -1.86, -.48, 1.86, .18, .14, '#f4f0e8', 'fur', .3), box(0, 0, 0, 1.4, .24, .24, '#f4f0e8', 'fur')]);
      arm.add([box(0, -.36, 0, .36, .8, .42, '#6ac848'), box(0, -.8, .06, .44, .34, .48, GOLD, 'metal'), box(0, -.8, .1, .16, .16, .6, '#7a1f30', 'cloth'), box(0, -.8, .5, 1.0, .22, .2, DEEP, 'metal'), box(0, -.8, 1.7, .5, .12, 2.2, GOLD, 'metal'), box(0, -.8, 2.9, .3, .12, .3, GOLD, 'metal')]);
      arm.glow([box(0, -.8, 1.7, .14, .15, 2.2, PALE), box(-.27, -.8, 1.7, .05, .13, 2.2, '#ffffff'), box(.27, -.8, 1.7, .05, .13, 2.2, '#ffffff'), box(0, -.8, 3.1, .12, .12, .2, '#ffffff')]);
      veil(kit, arm, [box(0, -.8, 1.9, .9, .3, 2.6, GOLD)], .2);
      veil(kit, body, hoop(14, 1.3, .5, 1.2, .05, GOLD, .7), .14);
      return { legs, body, head, arm, cape };
    }, (h, p, F) => {
      const t = F.t, swing = p.strike, wind = p.wind;
      shown(F.root, .5 + .5 * ease(t * 3));
      h.legs.forEach((j, i) => j.rotation.x = sin(p.phase * .8 + i * PI) * .6 * p.run);
      h.body.position.y = abs(sin(p.phase * .8)) * .12 * p.run + sin(t * 2.4) * .03;
      h.body.rotation.y = -wind * .7 + swing * (.9 - 1.8 * (1 - swing)) * .7;
      h.arm.rotation.set(-1.15 - wind * 1.1 + swing * 1.2, -swing * 1.4 * (1 - swing * .5), 0);
      h.cape.rotation.x = .1 + p.run * .6 + sin(t * 4) * .08; h.head.rotation.y = sin(t * .9) * .15;
    }),
    attack(P, atk) {
      const list = [];
      for (let k = -6; k <= 6; k++) { const a = k * .13; list.push([GOLD, .52, .14, .34 + (6 - abs(k)) * .1, sin(a) * 2.6, 0, cos(a) * 2.6 - 2.4, 1], [PALE, .46, .18, .14, sin(a) * 2.9, 0, cos(a) * 2.9 - 2.4, 1]); }
      const wave = P.kit && P.model(list, 1);
      P.shot({ mesh: wave || undefined, speed: 22, range: 12, pierce: true, r: 2.0, over: true, dmg: atk.damage, knock: 10, y: atk.y + .9, tick: k => P.emit(k.x, k.y, k.z, [GOLD, PALE], { n: 4, speed: 4, up: 1, life: .35, size: .16 }) });
      P.fx.slash(atk.x, atk.y + 1.4, atk.z, atk.face, GOLD, 4.2, { arc: 3.2, flip: random() < .5 ? 1 : -1, time: .3 });
      chord(P, [262, 392, 523], .3, 'sawtooth', .06); P.shake(.2);
    },
    use(P, atk) {
      const F = made, S = P.state, g0 = { x: atk.x, z: atk.z };
      S.ulting = 6;
      // banners rise down both sides of the field
      thing(P, { x: g0.x, y: atk.y, z: g0.z, face: atk.face, life: 6 }, (R, kit) => {
        const rows = [R.joint(), R.joint()];
        rows.forEach((j, n) => { const s = n ? 1 : -1; for (const z of [.5, 3.7, 6.9, 10.1]) { const x = s * 6; j.add([box(x, 1.9, z, .16, 3.8, .16, DEEP, 'metal'), box(x, 3.6, z, .12, .12, 1.3, DEEP, 'metal'), box(x, 2.6, z, .1, 1.9, 1.15, RED, 'cloth'), box(x, 1.55, z - .4, .1, .4, .34, RED, 'cloth'), box(x, 1.55, z + .4, .1, .4, .34, RED, 'cloth')]); j.glow([...lump(x, 3.95, z, .3, PALE), box(x - s * .07, 2.55, z, .03, .3, .7, GOLD), ...[-.26, 0, .26].map(o => box(x - s * .07, 2.86, z + o, .03, .36, .13, GOLD)), box(x, 3.56, z, .14, .08, 1.3, GOLD)]); } });
        return { rows };
      }, (self, t, h) => h.rows.forEach((j, i) => { j.position.y = -4.2 * (1 - ease((t - i * .1) / .7)) - 4.2 * ease((t - 5.4) / .5); j.rotation.y = 0; }));
      // twelve knights ride through
      const knights = (dmg) => () => {
        const g = P.goblin(), from = spot({ ...atk, x: g.x, z: g.z }, -5), seen = new Set();
        thing(P, { x: from.x, y: atk.y, z: from.z, face: atk.face, life: 1.7 }, (R, kit) => ({
          files: [0, 1, 2].map(n => {
            const j = R.joint(), list = [], hot = [];
            for (let i = 0; i < 4; i++) {
              const x = (n * 4 + i - 5.5) * 1.18, z = -((i + n) % 3) * .7;
              list.push(box(x, .75, z, .42, .5, 1.1, GOLD), box(x, 1.14, z + .6, .3, .5, .32, GOLD), box(x, 1.36, z + .84, .24, .24, .4, GOLD), box(x, .3, z - .4, .14, .6, .16, DEEP), box(x, .3, z + .4, .14, .6, .16, DEEP), box(x, .9, z - .68, .14, .14, .36, PALE),
                box(x, 1.36, z - .05, .4, .56, .34, GOLD), box(x, 1.8, z - .02, .34, .34, .36, PALE), box(x, 2.08, z - .1, .09, .3, .36, RED), box(x + .3, 1.34, z + .7, .09, .09, 1.6, PALE), box(x + .3, 1.34, z + 1.55, .15, .15, .2, '#ffffff'), box(x - .28, 1.36, z + .1, .09, .5, .44, DEEP));
              hot.push(box(x, 1.82, z + .17, .24, .07, .03, '#ffffff'), box(x, .06, z - .9, .3, .05, 1.2, GOLD));
            }
            j.glow(hot); veil(kit, j, list, .72, false);
            return j;
          })
        }), (self, t, h) => {
          const gone = -.1 + t * 13;
          self.x = from.x + atk.dx * gone; self.z = from.z + atk.dz * gone;
          h.files.forEach((j, i) => { j.position.y = abs(sin(t * 13 + i * 2)) * .28; j.rotation.x = sin(t * 13 + i * 2) * .06; });
          self.root.scale.set(1, max(.001, ease(t * 6) * clamp((1.7 - t) * 3)), 1);
          for (const f of P.foes()) {
            const dx = f.x - from.x, dz = f.z - from.z, along = dx * atk.dx + dz * atk.dz, side = abs(dx * atk.dz - dz * atk.dx);
            if (!seen.has(f.id) && along <= gone + 1 && along > -1 && side < 7.2) { seen.add(f.id); P.hit(f, dmg, { knock: 16, dx: atk.dx, dz: atk.dz, st: ['launch'] }); P.ring(f.x, f.y ?? 0, f.z, GOLD, 1.6, .25); }
          }
          if (random() < .6) P.emit(self.x + atk.dz * (random() - .5) * 13, atk.y + .1, self.z - atk.dx * (random() - .5) * 13, ['#e8c878', GOLD], { n: 4, speed: 2, up: 2, life: .5, size: .2 });
        });
        for (let i = 0; i < 16; i++) P.tone(i % 2 ? 150 : 110, 60, .07, 'square', .07, i * .085);
        chord(P, [392, 523, 659, 784], .5, 'sawtooth', .05, .09); P.shake(.35);
      };
      return script(6, [
        [.02, () => { P.fx.shock(atk.x, atk.y + 1.5, atk.z, GOLD, 4, .4); for (const r of [2, 4, 6]) P.ring(atk.x, atk.y, atk.z, GOLD, r, .5); P.circle(atk.x, atk.z, 3.5, { dmg: 0, knock: 14 }); chord(P, [392, 392, 523, 392, 523, 659], .22, 'square', .07, .11); P.shake(.4); }],
        [.9, knights(200)], [3.4, knights(0)],
        [5.5, () => { const g = P.goblin(); P.fx.pillar(g.x, g.y, g.z, GOLD, 2, 14, .6); P.ring(g.x, g.y, g.z, PALE, 8, .5); P.fx.sparks(g.x, g.y + 2, g.z, [GOLD, PALE, '#ffffff'], 90, 14, 8, .8, .12); chord(P, [523, 659, 784, 1047], .7, 'square', .06); }]
      ], (t, dt) => {
        F.t = t; const g = P.goblin();
        if (random() < dt * 18) P.emit(g.x + (random() - .5) * 10, atk.y + 3 + random() * 2, g.z + (random() - .5) * 10, [GOLD, PALE, RED], { n: 1, speed: .5, up: 0, g: 1.4, life: 1.4, size: .14 });
      });
    }
  }
};
/* ================================================================ Skysplitter, the Storm's Spear */
const STORM = '#7ff6ff', SKY = '#3a8cff', HAFT = '#3a4a72';
const strike = (P, x, y, z, w = .24) => { zigzag(P, [x + (random() - .5) * 2, y + 9, z + (random() - .5) * 2], [x, y, z], STORM, w, .16); P.fx.pillar(x, y, z, STORM, .2, 5, .18); P.ring(x, y, z, STORM, 1.6, .25); P.emit(x, y + .2, z, [STORM, '#ffffff'], { n: 12, speed: 6, up: 4 }); };
// lightning leaps from each struck foe to two more
function arcs(P, from, dmg) {
  const done = new Set(from.map(f => f.id));
  for (const a of from.slice(0, 3)) {
    const next = P.foes().filter(f => !done.has(f.id) && hypot(f.x - a.x, f.z - a.z) < 5.5).sort((p, q) => hypot(p.x - a.x, p.z - a.z) - hypot(q.x - a.x, q.z - a.z)).slice(0, 2);
    for (const f of next) { done.add(f.id); zigzag(P, [a.x, (a.y ?? 0) + .9, a.z], [f.x, (f.y ?? 0) + .9, f.z], STORM, .12); P.hit(f, dmg, { knock: 3 }); }
  }
  if (from.length) P.tone(2400, 300, .14, 'sawtooth', .05);
}
const spent = P => { const S = P.state; if (!S.charged) return false; S.charged = false; S.walk = 0; return true; };
function stormThrust(P, atk) {
  const hit = P.lane(atk.x, atk.z, atk.face, 4.8, 1.2, { dmg: atk.damage, knock: 8 }), tip = spot(atk, 4.8), from = spot(atk, .8);
  zigzag(P, [from.x, atk.y + .95, from.z], [tip.x, atk.y + .95, tip.z], STORM, .22);
  thing(P, { x: atk.x, y: atk.y + .95, z: atk.z, face: atk.face, life: .22 }, (R, kit) => { const j = R.joint(); j.glow([box(0, 0, 2.6, .12, .12, 3.6, '#ffffff'), box(0, 0, 4.6, .22, .22, .6, STORM)]); veil(kit, j, [box(0, 0, 2.6, .5, .3, 3.8, SKY), box(0, 0, 4.5, .9, .14, .9, STORM), box(0, 0, 4.9, .5, .12, .6, STORM)], .55); }, (self, t) => { self.root.scale.set(1 - t * 3, 1, .6 + ease(t * 14) * .4); });
  const charged = spent(P);
  arcs(P, hit, atk.damage * (charged ? 1 : .55));
  if (charged) for (const f of hit) strike(P, f.x, f.y ?? 0, f.z);
  P.tone(1400, 200, .1, 'sawtooth', .08); P.tone(90, 40, .12, 'square', .07); P.shake(.08);
}
function stormSpin(P, atk) {
  const hit = P.circle(atk.x, atk.z, 3.2, { dmg: atk.damage, knock: 10 });
  sweep(P, atk, [bar([0, 0, .5], [0, 0, 3.1], .09, STORM), box(0, 0, 2.7, .42, .06, .9, '#ffffff'), bar([0, 0, -.5], [0, 0, -3.1], .09, SKY), box(0, 0, -2.7, .42, .06, .9, SKY), ...hoop(20, 3.0, .45, .05, .14, STORM).filter((v, i) => i % 10 < 6)], { from: 0, to: TAU, secs: .24, hold: .08, opacity: .7 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; zigzag(P, [atk.x + sin(a) * 1.2, atk.y + .8, atk.z + cos(a) * 1.2], [atk.x + sin(a + .5) * 3.2, atk.y + .5, atk.z + cos(a + .5) * 3.2], STORM, .08); }
  P.ring(atk.x, atk.y, atk.z, STORM, 3.3, .3);
  if (spent(P)) arcs(P, hit, atk.damage);
  P.tone(300, 1500, .2, 'sawtooth', .07);
}
function stormVault(P, atk) {
  P.ctx.hop(4.2); P.ctx.lunge(atk.dx * 40, atk.dz * 40);
  P.tone(200, 1200, .3, 'triangle', .08);
  P.fx.pillar(atk.x, atk.y, atk.z, STORM, .4, 3, .2);
  P.later(.4, () => {
    const g = P.goblin();
    if (!g) return;
    const y = P.heightAt(g.x, g.z), x = g.x + atk.dx * .6, z = g.z + atk.dz * .6;
    const hit = P.circle(x, z, 2.7, { dmg: atk.damage, knock: 14, st: ['stun'] });
    strike(P, x, y, z, .42);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; zigzag(P, [x, y + .3, z], [x + sin(a) * 2.9, y + .2, z + cos(a) * 2.9], STORM, .1, .24); }
    P.fx.scorch(x, y, z, 2.2, SKY, 1.2); P.fx.shock(x, y + .4, z, STORM, 2.6, .3); P.shake(.3); P.flash('#cfefff');
    P.tone(120, 30, .45, 'sawtooth', .14); P.tone(2000, 100, .2, 'square', .06);
    if (spent(P)) arcs(P, hit, atk.damage * .6);
  });
}
const SKYSPLITTER = {
  key: 'myth_skysplitter', name: "Skysplitter, the Storm's Spear", line: 'Point it up only if you mean it.', rar: 5, color: STORM, verb: 'struck down', hold: 'staff', range: 4.8, sfx: [900, 300, .12, 'sawtooth'], aura: [STORM, SKY],
  model: [[HAFT, .09, .09, 1.55, 0, 0, .3], [STORM, .13, .13, .08, 0, 0, -.2, 1], [STORM, .13, .13, .08, 0, 0, .35, 1], ['#c8d8ff', .18, .18, .14, 0, 0, 1.1], [SKY, .34, .08, .3, 0, 0, 1.35, 1], [STORM, .24, .08, .36, 0, 0, 1.68, 1], ['#ffffff', .11, .08, .28, 0, 0, 1.98, 1], [STORM, .46, .05, .08, 0, .38, 1.5, 1], [STORM, .46, .05, .08, 0, -.38, 1.5, 1], [STORM, .05, .46, .08, -.38, 0, 1.5, 1], [STORM, .05, .46, .08, .38, 0, 1.5, 1], ['#ffffff', .08, .2, .1, 0, .2, 1.16, 1], ['#ffffff', .08, .2, .1, 0, -.2, 1.16, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([box(0, 0, .4, .09, .09, 1.4, HAFT, 'metal'), box(0, 0, -.32, .15, .15, .1, '#c8d8ff', 'metal'), box(0, 0, 1.1, .2, .2, .14, '#c8d8ff', 'metal'), box(0, .15, 1.14, .08, .24, .09, '#c8d8ff', 'metal', .5), box(0, -.15, 1.14, .08, .24, .09, '#c8d8ff', 'metal', -.5), box(.15, 0, 1.14, .24, .08, .09, '#c8d8ff', 'metal', 0, .5), box(-.15, 0, 1.14, .24, .08, .09, '#c8d8ff', 'metal', 0, -.5)]);
    base.glow([...[-.18, -.04, .1, .6, .9].map(z => box(0, 0, z, .12, .12, .05, STORM)), box(0, 0, 1.12, .23, .07, .07, '#ffffff'), box(0, 0, -.39, .08, .08, .07, STORM)]);
    const shard = (z, w, len, c, core) => {
      const j = R.joint(); j.position.z = z;
      j.glow([box(0, 0, 0, w, .09, len * .55, c), box(0, 0, len * .36, w * .6, .08, len * .26, c), box(0, 0, -len * .34, w * .6, .08, len * .22, c), box(0, 0, 0, w * .25, .11, len * .9, core), box(0, 0, 0, w * .9, .06, w * .9, c, 'plain', 0, PI / 4)]);
      veil(kit, j, [box(0, 0, 0, w * 2.1, .2, len * 1.05, SKY)], .3);
      return j;
    };
    const shards = [shard(1.38, .34, .34, SKY, STORM), shard(1.7, .25, .38, STORM, '#ffffff'), shard(1.99, .15, .3, '#ffffff', '#ffffff')];
    const rings = [[.48, 1.5, 12, .2], [.34, 1.82, 10, .15]].map(([r, z, n, w]) => { const j = R.joint(); j.position.z = z; j.glow(hoop(n, r, w, .045, .07, STORM, 0, 0, 'z').filter((v, i) => i % (n / 2) < n / 2 - 1)); veil(kit, j, hoop(n, r, w * 1.5, .16, .12, SKY, 0, 0, 'z').filter((v, i) => i % (n / 2) < n / 2 - 1), .35); return j; });
    R.done();
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      const rush = 1 + s.charge * 1.5 + s.strike * 3;
      shards.forEach((j, k) => { j.position.set(sin(t * 7 + k * 2) * .012, sin(t * 3 - k * 1.3) * .03, [1.38, 1.7, 1.99][k] + sin(t * 2.4 + k) * .025 + s.strike * .14 * k - s.wind * .06 * k); j.rotation.z = sin(t * 1.7 + k) * .25 * rush; });
      rings.forEach((j, k) => { j.rotation.set(sin(t * 2 + k * 2) * .5, cos(t * 1.6 + k) * .35, t * (k ? -4 : 2.6) * (1 + s.charge)); j.scale.setScalar(1 + s.strike * .5 + s.charge * .15); });
      R.root.scale.setScalar(1 + s.strike * .14);
    };
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'thrust', windup: .1, recover: .16, cool: .38, pep: 10, damage: 55, use: stormThrust },
    { style: 'spin', windup: .14, recover: .2, cool: .44, pep: 10, damage: 50, use: stormSpin },
    { style: 'slam', windup: .14, recover: .4, cool: .74, pep: 16, damage: 100, use: stormVault }
  ],
  // walking winds up the next hit
  passive(P, dt) {
    const S = P.state;
    aura(P, dt, (R, kit) => {
      const cage = R.joint();
      for (let k = 0; k < 3; k++) { const a = k * TAU / 3, pts = [0, 1, 2, 3, 4].map(i => [sin(a + i * .35) * (.75 + (i % 2) * .2), .1 + i * .34, cos(a + i * .35) * (.75 + (i % 2) * .2)]); cage.glow(pts.slice(1).map((p, i) => bar(pts[i], p, .035, i % 2 ? '#ffffff' : STORM))); }
      veil(kit, R.joint(), hoop(12, .9, .48, .02, .14, SKY, .05), .5);
      return { cage };
    }, (t, h, g, step) => { h.cage.visible = !!S.charged || (t * 6 | 0) % 4 === 0; h.cage.rotation.y = (t * 6 | 0) * 2.1; h.cage.scale.setScalar(S.charged ? 1.12 : .9); if (random() < step * (S.charged ? 30 : 6)) P.emit(g.x + (random() - .5) * 1.2, g.y + random() * 1.4, g.z + (random() - .5) * 1.2, [STORM, '#ffffff'], { n: 2, speed: 2.4, up: 1, g: 0, life: .14, size: .08 }); });
    const g = P.goblin();
    if (!g) return;
    if (S.at) S.walk = (S.walk ?? 0) + min(.5, hypot(g.x - S.at.x, g.z - S.at.z));
    S.at = { x: g.x, z: g.z };
    if (!S.charged && S.walk >= 5) { S.charged = true; P.ring(g.x, g.y, g.z, STORM, 1.6, .3); P.tone(600, 1800, .25, 'sawtooth', .05); }
  },
  ult: {
    name: 'The Sky Comes Down', secs: 5, sky: ['#2a3448', '#5a6a80'], tint: ['#3a5a9a', .14],
    form: kit => shape(kit, { height: 4.4, shadow: 1.4 }, (R, kit) => {
      const body = R.joint(), lance = R.joint(body, .62, 1.0, .1);
      body.add(figure(0, 0, 0, 1.6, '#8ad8f8', '#eef8ff', '#ffffff', '#2a4a9a'));
      body.add([box(-.5, 1.34, 0, .34, .2, .5, BRASS2, 'metal', 0, 0, .35), box(.5, 1.34, 0, .34, .2, .5, BRASS2, 'metal', 0, 0, -.35), box(0, .8, 0, .96, .14, .62, BRASS2, 'metal')]);
      body.glow([box(-.2, 1.88, .44, .2, .1, .03, '#ffffff'), box(.2, 1.88, .44, .2, .1, .03, '#ffffff'), box(0, 1.02, -.3, .14, .5, .03, STORM), ...hoop(10, .56, .28, .09, .09, '#ffe85a', 2.45), ...times(5, i => box((i - 2) * .22, 2.66 - abs(i - 2) * .06, -.1, .08, .34 - abs(i - 2) * .06, .08, '#ffe85a'))]);
      lance.add([bar([0, -.9, -.2], [0, 1.6, .3], .13, HAFT, 'metal')]);
      lance.glow([bar([0, 1.6, .3], [0, 2.3, .44], .3, STORM), bar([0, 2.3, .44], [0, 2.8, .54], .13, '#ffffff'), ...hoop(10, .46, .25, .07, .08, '#ffffff', 1.8, .34)]);
      // wings of the storm: solid feathers, longest on top, each with a white-hot tip
      const wings = [-1, 1].map(s => {
        const j = R.joint(body, s * .34, 1.25, -.34);
        [[.62, 2.3, STORM], [.3, 2.5, SKY], [0, 2.3, STORM], [-.3, 1.95, SKY], [-.58, 1.55, '#3a8cff'], [-.84, 1.15, '#3a8cff']].forEach(([a, len, c], n) => {
          const at = d => [s * cos(a) * d, sin(a) * d, -n * .025], mid = at(len * .5), tip = at(len * .93);
          j.glow([box(mid[0], mid[1], mid[2], len, .3, .06, c, 'plain', 0, 0, s * a), box(tip[0], tip[1], tip[2] - .012, len * .3, .18, .07, '#ffffff', 'plain', 0, 0, s * a)]);
        });
        j.glow([bar([0, 0, 0], [s * 1.5, 1.05, -.02], .14, '#ffffff')]);
        return { j, s };
      });
      return { body, lance, wings };
    }, (h, p, F) => {
      const t = F.t;
      h.body.position.y = ease(t * 2) * 1.7 + sin(t * 3) * .18; h.body.rotation.x = p.run * .3;
      for (const w of h.wings) { w.j.rotation.y = w.s * (sin(t * 4) * .34 + .12); w.j.rotation.z = w.s * sin(t * 4 - 1) * .12; w.j.scale.setScalar(.6 + .4 * ease(t * 2.4) + ((t * 14 | 0) % 3) * .03); }
      h.lance.rotation.set(-p.strike * .9 + p.wind * .6 + sin(t * 2) * .06, 0, -.12);
    }),
    use(P, atk) {
      const F = made, S = P.state, y = atk.y;
      S.ulting = 5;
      thing(P, { x: atk.x, y, z: atk.z, face: 0, life: 5.1 }, (R, kit) => ({
        coils: [0, 1, 2, 3, 4].map(k => {
          const j = R.joint(), r = 3.4 + k * 1.05, puffs = [];
          for (let i = 0; i < 9 + k * 2; i++) { const a = i / (9 + k * 2) * TAU; if ((i + k) % 4 === 3) continue; const x = sin(a) * r, y = k * .8 + .2 + sin(a * 3) * .25, z = cos(a) * r; puffs.push(...lump(x, y, z, .62 + (i % 3) * .14, i % 2 ? '#3a486c' : '#56688c'), ...lump(x + cos(a) * .45, y - .08, z - sin(a) * .45, .42, '#2c3858')); }
          veil(kit, j, puffs, .55, false);
          j.glow(times(4, i => { const a = i * 1.57 + k; return box(sin(a) * r, k * .8 + .35, cos(a) * r, 1.1, .07, .07, STORM, 'plain', 0, a); }));
          return j;
        })
      }), (self, t, h) => { const g = P.goblin(); if (g) { self.x = g.x; self.z = g.z; } h.coils.forEach((j, k) => { j.rotation.y = t * (4.2 - k * .5); j.scale.setScalar(max(.001, ease((t - k * .12) * 2) * (1 - ease((t - 4.6) * 2.4)))); }); });
      const volley = n => () => {
        const g = P.goblin(), list = around(P, g.x, g.z, 14);
        for (const f of list) { strike(P, f.x, f.y ?? 0, f.z); P.hit(f, 55, { knock: 3, st: ['stun'] }); P.fx.scorch(f.x, f.y ?? 0, f.z, .9, SKY, .6); }
        for (let i = 0; i < 2; i++) { const a = P.rng() * TAU, r = 2 + P.rng() * 7; strike(P, g.x + sin(a) * r, y, g.z + cos(a) * r, .2); }
        F.mark = F.t; P.shake(.18); if (n % 2 === 0) P.flash('#bfe8ff');
        P.tone(110 + n * 8, 30, .4, 'sawtooth', .12); P.tone(1900, 120, .14, 'square', .05);
      };
      return script(5, [
        [.02, () => { for (let i = 0; i < 6; i++) strike(P, atk.x + sin(i / 6 * TAU) * 3.5, y, atk.z + cos(i / 6 * TAU) * 3.5); P.flash('#ffffff'); P.shake(.35); P.tone(60, 40, 1.2, 'sawtooth', .12); }],
        ...[0, 1, 2, 3, 4, 5, 6, 7].map(n => [.4 + n * .5, volley(n)]),
        [4.55, () => { const g = P.goblin(), p = spot({ ...atk, x: g.x, z: g.z }, 4); for (let i = 0; i < 5; i++) zigzag(P, [p.x + (i - 2) * 1.4, y + 13, p.z], [p.x, y, p.z], STORM, .5, .3); P.fx.pillar(p.x, y, p.z, STORM, 2.2, 16, .5); P.fx.shock(p.x, y + 1, p.z, '#ffffff', 5, .35); P.ring(p.x, y, p.z, STORM, 8, .5); P.flash('#ffffff'); P.shake(.6); P.tone(90, 25, .9, 'sawtooth', .16); }]
      ], (t, dt) => {
        F.t = t; const g = P.goblin();
        for (let i = 0; i < 3; i++) if (random() < dt * 40) P.emit(g.x + (random() - .5) * 16, y + 6.5, g.z + (random() - .5) * 16, ['#9ad8ff', '#dff4ff'], { n: 1, speed: .2, up: 0, g: 22, life: .75, size: .11 });
      });
    }
  }
};

/* ================================================================ Elderbloom, Staff of the World Seed */
const BARK = '#7a5232', LEAF = '#4ac85a', LIME = '#b8f060', PINK = '#ff8ac8', BLUSH = '#ffd0e8', SUN = '#ffe85a';
const petals = (P, x, y, z, n, speed = 2) => P.emit(x, y, z, [PINK, BLUSH, '#ffffff', LIME], { n, speed, up: 2, g: 1.6, life: 1.1, size: .13 });
const flower = (x, y, z, s, c) => [box(x, y * .5, z, .04 * s, y, .04 * s, LEAF), box(x, y, z, .26 * s, .06, .1 * s, c), box(x, y, z, .1 * s, .06, .26 * s, c), box(x, y + .05, z, .09 * s, .06, .09 * s, SUN)];
function vineLash(P, atk) {
  const hit = P.lane(atk.x, atk.z, atk.face, 5.2, 1.4, { dmg: atk.damage, knock: 4, st: ['root'] });
  thing(P, { x: atk.x, y: atk.y, z: atk.z, face: atk.face, life: .5 }, (R, kit) => ({
    links: Array.from({ length: 11 }, (_, i) => {
      const j = R.joint(), w = .34 - i * .02, z = .7 + i * .46;
      j.add([bar([sin((i - 1) * .9) * .42, .55, z - .46], [sin(i * .9) * .42, .55, z], w, i % 2 ? '#3a8a3a' : LEAF, 'bark'), box(sin(i * .9) * .42 + (i % 2 ? .24 : -.24), .72, z, .3, .06, .18, LIME, 'leaf', 0, i, .4), box(sin(i * .9) * .42, .8, z - .1, .07, .24, .07, '#f0e8c0', 'bone', .5)]);
      if (i % 3 === 2) j.glow(flower(sin(i * .9) * .42, .82, z, .9, PINK));
      if (i === 10) { j.glow([...lump(sin(9) * .42, .55, z + .2, .5, PINK), box(sin(9) * .42, .55, z + .46, .2, .2, .12, SUN)]); veil(kit, j, lump(sin(9) * .42, .55, z + .2, .9, PINK), .3); }
      j.visible = false;
      return j;
    })
  }), (self, t, h) => h.links.forEach((j, i) => { j.visible = t > i * .012 && t < .5 - (10 - i) * .012; j.position.x = sin(t * 26 + i * .7) * .14 * clamp(1 - t * 3); }));
  for (const f of hit) { P.ring(f.x, f.y ?? 0, f.z, LEAF, 1, .3); petals(P, f.x, (f.y ?? 0) + .6, f.z, 8); }
  const tip = spot(atk, 5); petals(P, tip.x, atk.y + .6, tip.z, 14, 3);
  P.tone(220, 660, .18, 'triangle', .09); P.tone(90, 50, .14, 'square', .06, .1);
}
function thornFan(P, atk) {
  P.cone(atk.x, atk.z, atk.face, 4.4, .9, { dmg: atk.damage, knock: 6, st: ['bleed'] });
  const thorn = () => P.kit && P.model([['#3a8a3a', .14, .14, .5, 0, 0, -.1], ['#f0e8c0', .09, .09, .26, 0, 0, .28], [LIME, .26, .05, .14, 0, 0, -.3, 1], [LIME, .05, .26, .14, 0, 0, -.3, 1]], 1.5);
  for (let i = -4; i <= 4; i++) P.shot({ mesh: thorn() || undefined, face: atk.face + i * .2, speed: 16, range: 4.6, noHit: true, over: true, y: atk.y + .7 + (i % 2) * .2 });
  P.fx.slash(atk.x, atk.y + .7, atk.z, atk.face, LEAF, 3.2, { arc: 1.9, time: .24 });
  petals(P, atk.x + atk.dx, atk.y + .9, atk.z + atk.dz, 18, 5);
  for (let i = 0; i < 4; i++) P.tone(700 + i * 160, 300, .07, 'square', .05, i * .02);
}
// a thorn sapling that spits for five seconds; two at most
function plantSapling(P, atk) {
  const S = P.state, at = spot(atk, 1.7, (S.side = -(S.side ?? 1)) * 1.1), y = P.heightAt(at.x, at.z);
  P.circle(at.x, at.z, 1.6, { dmg: atk.damage, knock: 8, st: ['root'] });
  let next = .3;
  const self = thing(P, { x: at.x, y, z: at.z, face: atk.face, life: 5 }, (R, kit) => {
    const trunk = R.joint(), head = R.joint(trunk, 0, 1.05, 0), jaw = R.joint(head, 0, -.05, .05);
    trunk.add([box(0, .4, 0, .24, .8, .24, BARK, 'bark'), box(.06, .9, 0, .18, .4, .18, BARK, 'bark', 0, 0, -.2), ...[0, 1, 2, 3].map(i => box(sin(i * 1.57) * .28, .07, cos(i * 1.57) * .28, .12, .12, .5, BARK, 'bark', .2, i * 1.57)), box(-.3, .66, 0, .4, .07, .24, LEAF, 'leaf', 0, 0, .5), box(.32, .5, 0, .4, .07, .24, LIME, 'leaf', 0, 0, -.5)]);
    head.add([...lump(0, .22, 0, .66, PINK), box(0, .5, -.1, .2, .2, .2, LEAF, 'leaf'), ...[-1, 1].map(s => box(s * .4, .28, -.08, .34, .1, .4, LEAF, 'leaf', 0, s * .5, -s * .4))]);
    head.glow([box(-.17, .36, .34, .13, .13, .04, SUN), box(.17, .36, .34, .13, .13, .04, SUN), ...times(4, i => box((i - 1.5) * .12, .14, .36, .06, .11, .06, '#ffffff'))]);
    jaw.add([box(0, -.04, .2, .48, .16, .36, '#c84a8a', 'leaf'), ...times(3, i => box((i - 1) * .15, .06, .34, .06, .1, .06, '#f0e8c0'))]);
    veil(kit, trunk, hoop(10, .6, .34, .03, .16, LIME, .05), .5);
    return { trunk, head, jaw, spit: 0 };
  }, (me, t, h) => {
    const k = ease(t * 5) * clamp((5 - t) * 3);
    me.root.scale.set(k, max(.001, k * (1 + sin(min(1, t * 2.5) * PI) * .35)), k);
    h.spit = max(0, h.spit - .06); h.jaw.rotation.x = .2 + h.spit * .8 + sin(t * 5) * .08; h.head.rotation.z = sin(t * 2.3) * .12;
    if (t < next) return;
    next += .6;
    const f = P.foes().filter(f => hypot(f.x - me.x, f.z - me.z) < 8).sort((a, b) => hypot(a.x - me.x, a.z - me.z) - hypot(b.x - me.x, b.z - me.z))[0];
    if (!f) return;
    me.face = atan2(f.x - me.x, f.z - me.z); h.spit = 1;
    zigzagVine(P, [me.x, y + 1.3, me.z], [f.x, (f.y ?? 0) + .8, f.z]);
    P.hit(f, 25, { knock: 3, dx: f.x - me.x, dz: f.z - me.z });
    P.tone(520, 180, .09, 'square', .05);
  });
  if (self) { (S.saps ??= []).push(self); while (S.saps.filter(v => !v.done).length > 2) S.saps.shift().end(); }
  petals(P, at.x, y + .8, at.z, 16, 3); P.emit(at.x, y + .1, at.z, ['#8a6a3a', BARK], { n: 14, speed: 3, up: 3, size: .18 });
  P.tone(130, 390, .35, 'triangle', .1);
}
const zigzagVine = (P, a, b) => thing(P, { x: 0, y: 0, z: 0, face: 0, life: .16 }, (R, kit) => { const j = R.joint(); j.glow([bar(a, b, .07, LIME), bar([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b, .15, '#f0e8c0')]); veil(kit, j, [bar(a, b, .24, LEAF)], .4); });
const ELDERBLOOM = {
  key: 'myth_elderbloom', name: 'Elderbloom, Staff of the World Seed', line: 'Plant your feet. Something will grow.', rar: 5, color: LIME, verb: 'overgrew', hold: 'staff', range: 5, sfx: [330, 660, .16, 'triangle'], aura: [LIME, PINK],
  model: [[BARK, .13, .13, .62, 0, 0, -.14], [BARK, .12, .12, .62, .04, .03, .42], [BARK, .12, .12, .56, 0, .05, .96], [BARK, .2, .2, .2, 0, .02, 1.3], [LEAF, .34, .06, .2, .26, .05, .7], [LEAF, .32, .06, .2, -.24, .06, 1.1], [SUN, .24, .24, .2, 0, 0, 1.52, 1], [PINK, .3, .09, .36, 0, .3, 1.6], [PINK, .3, .09, .36, 0, -.3, 1.6], [PINK, .09, .3, .36, .3, 0, 1.6], [PINK, .09, .3, .36, -.3, 0, 1.6], [BLUSH, .2, .07, .2, 0, .44, 1.82, 1], [BLUSH, .2, .07, .2, 0, -.44, 1.82, 1], [BLUSH, .07, .2, .2, .44, 0, 1.82, 1], [BLUSH, .07, .2, .2, -.44, 0, 1.82, 1], [LIME, .14, .14, .06, 0, 0, .1, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([bar([0, 0, -.32], [.05, .02, .1], .14, BARK, 'bark'), bar([.05, .02, .1], [-.05, .07, .65], .12, BARK, 'bark'), bar([-.05, .07, .65], [.04, .02, 1.15], .12, BARK, 'bark'), bar([.04, .02, 1.15], [0, 0, 1.45], .13, BARK, 'bark'),
      bar([.05, .02, -.12], [.2, -.08, -.36], .07, BARK, 'bark'), bar([0, 0, -.2], [-.14, .1, -.38], .06, BARK, 'bark'), bar([-.05, .07, .65], [-.3, .26, .86], .06, BARK, 'bark'), bar([.04, .03, 1.1], [.3, -.14, 1.3], .06, BARK, 'bark'), ...lump(0, 0, 1.46, .26, BARK, 'bark')]);
    base.glow([...[0, 1, 2, 3, 4, 5].map(i => box(sin(i * 2) * .09, cos(i * 2) * .09 + .02, -.1 + i * .24, .06, .06, .12, LIME)), ...lump(-.32, .3, .9, .14, PINK), ...lump(.32, -.17, 1.33, .12, BLUSH)]);
    const sprout = R.joint(); sprout.position.z = .7;
    sprout.add([box(.24, .1, .02, .34, .05, .2, LEAF, 'leaf', 0, .5, .4), box(-.26, -.02, .3, .34, .05, .2, LIME, 'leaf', 0, -.6, -.3), box(-.14, .24, -.2, .2, .05, .3, LEAF, 'leaf', -.5, -.3), box(.18, .2, .44, .22, .05, .3, LIME, 'leaf', -.4, .4), box(0, -.2, .56, .18, .05, .28, LEAF, 'leaf', .5)]);
    sprout.glow([box(.42, .16, .06, .07, .07, .07, SUN), box(-.44, -.06, .34, .07, .07, .07, SUN)]);
    const blooms = [0, 1, 2, 3].map(k => {
      const j = R.joint(); j.position.z = 1.52; j.g.rotation.order = 'ZXY'; j.rotation.z = k * PI / 2 + PI / 4;
      j.add([box(0, .09, .14, .3, .07, .28, PINK, 'leaf'), box(0, .11, .34, .38, .06, .2, PINK, 'leaf')]).glow([box(0, .12, .48, .24, .05, .14, BLUSH), box(0, .12, .57, .1, .05, .08, '#ffffff'), box(0, .15, .26, .06, .03, .3, BLUSH)]);
      return j;
    });
    base.glow([...lump(0, 0, 1.64, .24, SUN), ...[0, 1, 2].map(i => box(sin(i * 2.1) * .06, cos(i * 2.1) * .06, 1.84, .035, .035, .2, SUN)), ...[0, 1, 2].map(i => box(sin(i * 2.1) * .08, cos(i * 2.1) * .08, 1.95, .08, .08, .07, '#ffffff'))]);
    veil(kit, base, hoop(10, .42, .16, .05, .05, PINK, 0, 1.6, 'z'), .5);
    R.done();
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      const open = .34 + s.charge * .65 + s.strike * .5 + s.wind * .2 + sin(t * 2) * .09;
      blooms.forEach((j, k) => j.rotation.x = -open - sin(t * 3 + k) * .04);
      sprout.scale.setScalar(.6 + s.charge * .7 + s.strike * .3 + sin(t * 2.6) * .05); sprout.rotation.z = sin(t * 1.4) * .3;
      R.root.scale.setScalar(1 + s.strike * .15);
    };
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'slash', windup: .15, recover: .2, cool: .55, pep: 10, damage: 50, use: vineLash },
    { style: 'thrust', windup: .12, recover: .2, cool: .55, pep: 10, damage: 60, use: thornFan },
    { style: 'cast', windup: .18, recover: .24, cool: .8, pep: 16, damage: 30, use: plantSapling }
  ],
  passive(P, dt) {
    const S = P.state;
    aura(P, dt, (R, kit) => {
      const ring = R.joint(), moths = R.joint();
      ring.add(times(9, i => { const a = i / 9 * TAU; return flower(sin(a) * 1.0, .1 + (i % 3) * .05, cos(a) * 1.0, .9, i % 2 ? PINK : '#ffffff'); }));
      ring.add(times(14, i => { const a = (i + .5) / 14 * TAU; return box(sin(a) * .85, .08, cos(a) * .85, .06, .16, .06, LEAF, 'leaf', 0, a); }));
      moths.glow(times(8, i => { const a = i * 2.4; return box(sin(a) * (.7 + i % 2 * .25), .35 + i * .17, cos(a) * (.7 + i % 2 * .25), .11, .025, .07, i % 3 ? PINK : BLUSH, 'plain', 0, a, .5); }));
      return { ring, moths };
    }, (t, h, g) => { h.ring.scale.set(1, S.still > .5 ? 1.7 : 1, 1); h.ring.rotation.y = t * .3; h.moths.rotation.y = t * 1.5; h.moths.position.y = sin(t * 2.4) * .15; });
    // standing still, the ground looks after you
    const g = P.goblin();
    if (!g) return;
    S.still = g.moving === false || (S.at && hypot(g.x - S.at.x, g.z - S.at.z) < dt * .5) ? (S.still ?? 0) + dt : 0;
    S.at = { x: g.x, z: g.z };
    if (S.still > (S.heal ?? 1)) { S.heal = S.still + 1; P.ctx.heal(2); P.emit(g.x, g.y + .2, g.z, [LIME, '#ffffff'], { n: 8, speed: .8, up: 2.4, g: -1, life: .7 }); }
    if (S.still === 0) S.heal = 1;
  },
  ult: {
    name: 'Spring Everywhere', secs: 6, sky: ['#ff9a6a', '#ffd8b0'], tint: ['#ffb0a0', .1],
    form: kit => shape(kit, { worn: true, height: 2.8, shadow: 1.6 }, (R, kit) => {
      const antlers = R.joint(R.root, 0, 1.36, 0), mantle = R.joint(R.root, 0, .96, 0), cape = R.joint(mantle, 0, 0, -.24);
      for (const s of [-1, 1]) {
        antlers.add([bar([s * .2, .05, 0], [s * .55, .5, -.04], .15, '#e8d0a0', 'bone'), bar([s * .55, .5, -.04], [s * .62, 1.05, 0], .12, '#e8d0a0', 'bone'), bar([s * .55, .5, -.04], [s * 1.05, .72, 0], .11, '#e8d0a0', 'bone'), bar([s * .62, 1.05, 0], [s * .42, 1.36, .08], .09, '#e8d0a0', 'bone'), bar([s * 1.05, .72, 0], [s * 1.18, 1.14, 0], .08, '#e8d0a0', 'bone'), bar([s * .62, .84, 0], [s * .9, 1.12, .05], .08, '#e8d0a0', 'bone')]);
        antlers.glow([box(s * .42, 1.46, .08, .34, .06, .13, PINK), box(s * .42, 1.46, .08, .13, .06, .34, PINK), box(s * .42, 1.5, .08, .11, .07, .11, SUN), ...lump(s * 1.2, 1.18, 0, .2, PINK), ...lump(s * .92, 1.16, .05, .16, BLUSH), ...lump(s * .72, .62, .03, .13, SUN)]);
      }
      mantle.add(times(12, i => { const a = i / 12 * TAU; return box(sin(a) * .46, -.02 - (i % 2) * .09, cos(a) * .36, .36, .12, .3, i % 3 === 0 ? LIME : i % 3 === 1 ? LEAF : '#3a8a3a', 'leaf', .35, a); }));
      cape.add(times(4, r => Array.from({ length: 4 + r }, (_, i) => box((i - (3 + r) / 2) * .3, -.2 - r * .2, -.1 - r * .13, .34, .28, .08, (i + r) % 2 ? LEAF : '#3a8a3a', 'leaf', .5))));
      cape.glow(times(6, i => box((i % 3 - 1) * .42, -.3 - (i > 2 ? .34 : 0), -.26 - (i > 2 ? .2 : 0), .11, .11, .05, i % 2 ? PINK : BLUSH)));
      return { antlers, mantle, cape };
    }, (h, p, F) => { const t = F.t, k = ease(t * 2.6); h.antlers.scale.setScalar(max(.001, k + sin(k * PI) * .4)); h.mantle.scale.setScalar(max(.001, k)); h.cape.rotation.x = p.run * .7 + sin(t * 3) * .1; h.mantle.position.y = .96 + abs(sin(p.phase)) * .05 * p.run; }),
    use(P, atk) {
      const F = made, S = P.state, y = atk.y, cx = atk.x, cz = atk.z;
      S.ulting = 6;
      // the meadow floods outward
      thing(P, { x: cx, y, z: cz, face: 0, life: 6.4 }, (R, kit) => ({
        rings: [1.6, 3.4, 5.2, 7, 8.8, 10.8, 12.6].map((r, k) => {
          const j = R.joint(), list = [], glow = [], n = Math.round(r * 4.4);
          for (let i = 0; i < n; i++) {
            const a = i / n * TAU + k * .7, d = r + ((i * 7) % 5 - 2) * .26, x = sin(a) * d, z = cos(a) * d;
            list.push(box(x, .14, z, .07, .28 + (i % 3) * .08, .07, i % 2 ? LEAF : LIME, 'leaf', 0, a, .25), box(x + .14, .1, z + .08, .06, .2, .06, '#3a8a3a', 'leaf', 0, a, -.3));
            if (i % 3 === 0) glow.push(...flower(x + .3, .26 + (i % 2) * .12, z - .2, 1.2, [PINK, '#ffffff', SUN, '#b88aff'][(i / 3 + k) % 4 | 0]));
          }
          j.add(list).glow(glow);
          veil(kit, j, hoop(Math.round(r * 2.6), r, TAU * r / Math.round(r * 2.6) * 1.04, .02, 1.95, k % 2 ? '#3ab84a' : '#4cc852', .04 + k * .002), .5, false);
          j.scale.set(1, .001, 1);
          return j;
        })
      }), (self, t, h) => h.rings.forEach((j, k) => { const q = t - k * .13, up = ease(q * 5) * (1 - ease((t - 5.6 - k * .05) * 2.4)); j.visible = q > 0; j.scale.set(.9 + .1 * ease(q * 4), max(.001, up + sin(clamp(q * 4) * PI) * .6), .9 + .1 * ease(q * 4)); }));
      // the world tree, out ahead where all can see it
      const root = spot(atk, 8.5);
      thing(P, { x: root.x, y, z: root.z, face: atk.face, life: 6.4 }, (R, kit) => {
        const trunk = R.joint(), crown = R.joint(trunk, 0, 2.5, 0);
        trunk.add([box(0, .6, 0, 1.6, 1.2, 1.3, BARK, 'bark'), box(0, 1.6, 0, 1.15, 1.2, 1.0, '#8a6038', 'bark'), box(0, 2.4, 0, .9, .8, .8, BARK, 'bark'), ...[-1, 1].flatMap(s => [bar([s * .5, .7, 0], [s * 2.4, .05, -.5], .5, BARK, 'bark'), bar([s * .4, .6, -.4], [s * 1.2, .05, -1.8], .36, BARK, 'bark'), bar([s * .3, 1.9, 0], [s * 2.6, 2.7, 0], .42, '#8a6038', 'bark')])]);
        trunk.glow([box(0, 1.0, -.67, .46, .8, .05, SUN), box(0, 1.0, -.7, .22, .42, .03, '#ffffff'), box(.3, 1.8, -.52, .1, .7, .04, LIME), box(-.4, .5, -.67, .1, .7, .04, LIME)]);
        const clumps = [[0, .9, 0, 2.3], [-2.2, .3, 0, 1.9], [2.2, .35, 0, 1.9], [-3.7, -.3, .2, 1.3], [3.7, -.2, .2, 1.3], [-1.2, 1.2, .5, 1.7], [1.3, 1.25, .5, 1.7]];
        crown.add(clumps.flatMap(([x, yy, z, d], i) => lump(x, yy, z, d, [LEAF, '#ff9ac8', LIME, '#ffb8d8'][i % 4], 'leaf')));
        crown.glow(clumps.flatMap(([x, yy, z, d], i) => [0, 1, 2, 3, 4].map(k => box(x + sin(k * 1.9 + i) * d * .42, yy + cos(k * 2.3 + i) * d * .42, z - d * .52, .2, .2, .08, k % 2 ? '#ffffff' : k ? PINK : SUN))));
        return { crown };
      }, (self, t, h) => { const up = ease((t - .25) * 1.4) * (1 - ease((t - 5.7) * 2)); self.y = y - 5.5 * (1 - up); h.crown.scale.setScalar(.3 + .7 * ease((t - .9) * 1.6) + sin(t * 2) * .02); h.crown.rotation.z = sin(t * 1.3) * .03; });
      P.shake(.3);
      const spears = n => () => {
        const list = around(P, cx, cz, 13);
        const g = P.goblin(), points = list.length ? list : [0, 1, 2, 3, 4].map(i => ({ x: g.x + sin(i * 1.3 + n) * (3 + i), z: g.z + cos(i * 1.3 + n) * (3 + i), y }));
        for (const f of points) {
          const fy = f.y ?? y;
          thing(P, { x: f.x, y: fy, z: f.z, face: P.rng() * TAU, life: .65 }, (R, kit) => {
            const j = R.joint();
            j.add([bar([-.5, 0, -.2], [-.05, 2.0, 0], .3, BARK, 'bark'), bar([.55, 0, .1], [.1, 1.6, 0], .24, '#8a6038', 'bark'), bar([0, 0, .5], [0, 1.1, .1], .2, BARK, 'bark'), box(-.05, 2.2, 0, .14, .5, .14, '#f0e8c0', 'bone'), box(.1, 1.8, 0, .1, .4, .1, '#f0e8c0', 'bone')]);
            j.glow([...flower(.4, 1.2, .2, 1.6, PINK).slice(1), box(-.3, 1.0, .18, .34, .06, .2, LIME)]);
            veil(kit, j, hoop(9, .8, .5, .1, .14, LIME, .08), .6);
          }, (self, t) => self.root.scale.set(1, max(.001, ease(t * 12) * clamp((.65 - t) * 5)), 1));
          if (list.length) P.hit(f, 75, { knock: 2, st: ['root'] });
          petals(P, f.x, fy + 1, f.z, 10, 3);
        }
        P.ctx.heal(7); P.shake(.16); P.tone(80 + n * 12, 40, .25, 'sawtooth', .09); chord(P, [[523, 659, 784], [587, 740, 880], [659, 784, 988]][n % 3], .35, 'triangle', .06, .05);
      };
      return script(6, [
        [.02, () => { P.ring(cx, y, cz, LIME, 12, 1); P.ring(cx, y, cz, PINK, 8, .8); P.circle(cx, cz, 4, { dmg: 10, knock: 12 }); chord(P, [262, 330, 392, 523, 659, 784], .5, 'triangle', .07, .12); }],
        ...[0, 1, 2, 3, 4, 5].map(n => [.9 + n * .78, spears(n)]),
        [5.5, () => { const g = P.goblin(); P.ctx.heal(5); P.fx.shock(g.x, y + 1, g.z, PINK, 6, .5); for (const r of [3, 6, 10]) P.ring(g.x, y, g.z, r % 2 ? PINK : LIME, r, .6); petals(P, g.x, y + 1.5, g.z, 70, 10); chord(P, [523, 659, 784, 1047], .8, 'triangle', .06); }]
      ], (t, dt) => {
        F.t = t; const g = P.goblin();
        if (random() < dt * 26) petals(P, g.x + (random() - .5) * 14, y + 3.5 + random(), g.z + (random() - .5) * 14, 2, .6);
      });
    }
  }
};

/* ================================================================ Tidemother, the Whale-Bell Trident */
const SEA = '#2aa8c8', FOAM = '#dffcff', TEAL = '#1f7a8a', BRASS = '#d8a832', CORAL = '#ff7a6a', WHALE = '#3a66a8';
const splash = (P, x, y, z, n, speed = 5) => P.emit(x, y, z, [SEA, FOAM, '#6ad8f0', '#ffffff'], { n, speed, up: 5, g: 12, life: .8, size: .17 });
const ghostTrident = [bar([0, 0, -1.4], [0, 0, 1.6], .14, SEA), box(0, 0, 1.6, 1.2, .1, .16, FOAM), bar([0, 0, 1.6], [0, 0, 2.9], .13, FOAM), bar([-.54, 0, 1.6], [-.54, 0, 2.5], .11, FOAM), bar([.54, 0, 1.6], [.54, 0, 2.5], .11, FOAM), box(0, 0, 2.9, .3, .1, .3, '#ffffff', 'plain', 0, PI / 4)];
function tideJab(P, atk) {
  const hit = P.lane(atk.x, atk.z, atk.face, 4.6, 1.5, { dmg: atk.damage, knock: -13 });
  thing(P, { x: atk.x, y: atk.y + .9, z: atk.z, face: atk.face, life: .34 }, (R, kit) => { const j = R.joint(), rings = R.joint(); veil(kit, j, ghostTrident, .7); veil(kit, rings, [1.6, 2.6, 3.6].flatMap((z, i) => hoop(12, .7 - i * .12, .3, .08, .12, SEA, 0, z, 'z')), .5); return { j, rings }; },
    (self, t, h) => { h.j.position.z = t < .12 ? ease(t / .12) * 1.7 : 1.7 - ease((t - .12) / .22) * 1.2; h.rings.rotation.z = -t * 18; h.rings.scale.setScalar(1 - t); });
  for (let i = 1; i < 5; i++) P.emit(atk.x + atk.dx * i, atk.y + .9, atk.z + atk.dz * i, [FOAM, SEA], { n: 5, speed: 1.6, up: 1.4, g: 4, life: .5, size: .12 });
  for (const f of hit) splash(P, f.x, (f.y ?? 0) + .8, f.z, 8, 3);
  P.tone(300, 900, .12, 'sine', .1); P.tone(700, 250, .16, 'triangle', .06, .1);
}
function tideSweep(P, atk) {
  P.cone(atk.x, atk.z, atk.face, 3.5, 2.2, { dmg: atk.damage, knock: 17 });
  const wall = [];
  for (let i = 0; i < 10; i++) { const s = i / 9, a = -s * 1.5, h = 1.3 * (1 - s) + .2; wall.push(box(sin(a) * 2.9, h / 2 - .5, cos(a) * 2.9, .66, h, .5, SEA, 'plain', 0, a), box(sin(a) * 3.1, h - .42, cos(a) * 3.1, .6, .22, .4, FOAM, 'plain', 0, a), box(sin(a) * 2.2, -.35, cos(a) * 2.2, .5, .3, 1.0, TEAL, 'plain', 0, a)); }
  sweep(P, atk, wall, { from: -1.9, to: 2.2, secs: .28, hold: .12, y: .55, opacity: .72 });
  P.fx.slash(atk.x, atk.y + .5, atk.z, atk.face, SEA, 3.5, { arc: 4.4, time: .32 });
  for (let i = -4; i <= 4; i++) splash(P, atk.x + sin(atk.face + i * .48) * 3, atk.y + .3, atk.z + cos(atk.face + i * .48) * 3, 4, 2.4);
  P.tone(150, 500, .26, 'sawtooth', .07); P.tone(900, 200, .3, 'sine', .05, .1); P.shake(.12);
}
const bellBoxes = (s, x = 0, y = 0, z = 0) => [box(x, y + .42 * s, z, .2 * s, .18 * s, .2 * s, BRASS, 'metal'), box(x, y + .2 * s, z, .52 * s, .3 * s, .52 * s, BRASS, 'metal'), box(x, y - .12 * s, z, .66 * s, .36 * s, .66 * s, BRASS, 'metal'), box(x, y - .38 * s, z, .92 * s, .18 * s, .92 * s, '#f0c850', 'metal'), box(x, y - .56 * s, z, .2 * s, .22 * s, .2 * s, '#8a6418', 'metal'), box(x, y - .02 * s, z, .7 * s, .06 * s, .7 * s, '#8a6418', 'metal')];
function bellToll(P, atk) {
  P.circle(atk.x, atk.z, 4, { dmg: atk.damage, knock: 9, st: ['weaken'] });
  thing(P, { x: atk.x, y: atk.y + 3.3, z: atk.z, face: atk.face, life: .8 }, (R, kit) => {
    const bell = R.joint(), pivot = R.joint(bell, 0, .9, 0), waves = R.joint();
    pivot.position.y = .9; pivot.add(bellBoxes(1.7, 0, -.9, 0)); veil(kit, pivot, bellBoxes(2.1, 0, -.9, 0), .2);
    waves.position.y = -3.2; veil(kit, waves, [...hoop(22, 1, .3, .5, .08, FOAM, .25), ...hoop(22, .72, .22, .28, .08, SEA, .14)], .6);
    return { bell, pivot, waves };
  }, (self, t, h) => { const g = P.goblin(); if (g) { self.x = g.x; self.z = g.z; } h.bell.scale.setScalar(ease(t * 10) * clamp((.8 - t) * 4) + .001); h.pivot.rotation.z = sin(t * 17) * .55 * (1 - t); h.waves.scale.set(1 + t * 5.2, max(.05, 1.3 - t * 1.6), 1 + t * 5.2); });
  for (let i = 0; i < 3; i++) P.later(i * .1, () => { P.ring(atk.x, atk.y, atk.z, i % 2 ? FOAM : BRASS, 4.2 - i * .5, .45); P.tone(196, 190, .9, 'sine', .12 - i * .03); P.tone(523, 515, .5, 'sine', .06); });
  splash(P, atk.x, atk.y + .2, atk.z, 36, 7); P.shake(.2);
}
// the fifth hit brings the sea with it
function tideWave(P, from, face, len = 9) {
  const dx = sin(face), dz = cos(face), seen = new Set();
  thing(P, { x: from.x, y: from.y, z: from.z, face, life: len / 14 }, (R, kit) => {
    const j = R.joint();
    for (let i = -4; i <= 4; i++) { const h = 1.7 - abs(i) * .24, x = i * .5, z = -i * i * .045; veil(kit, j, [box(x, h / 2, z, .52, h, .42, SEA), box(x, h * .3, z - .5, .5, h * .6, .7, TEAL)], .75, false); j.glow([box(x, h, z + .18, .5, .2, .4, FOAM), box(x, h - .16, z + .4, .4, .18, .2, '#ffffff')]); }
    return { j };
  }, (self, t) => {
    self.x = from.x + dx * t * 14; self.z = from.z + dz * t * 14;
    self.root.scale.set(1, ease(t * 9) * clamp((len / 14 - t) * 6) + .001, 1);
    for (const f of P.foes()) { const a = (f.x - self.x) * dx + (f.z - self.z) * dz, s = abs((f.x - self.x) * dz - (f.z - self.z) * dx); if (!seen.has(f.id) && abs(a) < .9 && s < 2.4) { seen.add(f.id); const S = P.state; S.waving = true; P.hit(f, 60, { knock: 15, dx, dz }); S.waving = false; splash(P, f.x, (f.y ?? 0) + .5, f.z, 10, 4); } }
    splash(P, self.x + (random() - .5) * 3 * dz, self.y + 1.2, self.z - (random() - .5) * 3 * dx, 2, 1.5);
  });
  P.tone(90, 300, .5, 'sawtooth', .08);
}
const TIDEMOTHER = {
  key: 'myth_tidemother', name: 'Tidemother, the Whale-Bell Trident', line: 'Ring it and something very big answers.', rar: 5, color: SEA, verb: 'washed away', hold: 'staff', range: 4.4, sfx: [260, 520, .18, 'sine'], aura: [SEA, FOAM],
  model: [[TEAL, .11, .11, 1.6, 0, 0, .32], [BRASS, .16, .16, .1, 0, 0, -.4], [BRASS, .72, .11, .14, 0, 0, 1.2], [BRASS, .12, .1, .5, -.32, 0, 1.45], [BRASS, .12, .1, .5, .32, 0, 1.45], [BRASS, .12, .1, .7, 0, 0, 1.58], [FOAM, .2, .09, .2, -.32, 0, 1.76, 1], [FOAM, .2, .09, .2, .32, 0, 1.76, 1], [FOAM, .24, .09, .24, 0, 0, 2.0, 1], [BRASS, .24, .2, .24, 0, -.2, .95], [BRASS, .38, .14, .38, 0, -.36, .95], [SEA, .34, .05, .42, -.24, .04, .72, 1], [SEA, .34, .05, .42, .24, .04, .72, 1], [CORAL, .15, .15, .08, 0, 0, .55], ['#ffffff', .15, .15, .15, 0, .1, 1.2, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([box(0, 0, .46, .11, .11, 1.34, TEAL, 'scale'), box(0, 0, -.26, .18, .18, .1, BRASS, 'metal'), box(0, 0, -.35, .1, .1, .08, CORAL), box(0, 0, 1.2, .76, .12, .14, BRASS, 'metal'), box(0, 0, 1.08, .3, .15, .12, BRASS, 'metal'),
      box(-.33, 0, 1.44, .12, .1, .42, BRASS, 'metal'), box(.33, 0, 1.44, .12, .1, .42, BRASS, 'metal'), box(0, 0, 1.56, .12, .11, .66, BRASS, 'metal'), box(-.42, 0, 1.56, .12, .07, .08, BRASS, 'metal', 0, .5), box(.42, 0, 1.56, .12, .07, .08, BRASS, 'metal', 0, -.5),
      ...[-.08, .2].flatMap(z => [box(.08, .04, z, .09, .09, .12, CORAL), box(-.07, -.06, z + .2, .07, .07, .09, CORAL)])]);
    base.glow([...[-1, 1].flatMap(s => [box(s * .33, 0, 1.73, .2, .09, .14, FOAM), box(s * .33, 0, 1.84, .09, .08, .1, '#ffffff')]), box(0, 0, 1.96, .26, .1, .16, FOAM), box(0, 0, 2.08, .12, .08, .1, '#ffffff'), ...lump(0, .12, 1.2, .18, '#ffffff'), box(0, 0, .5, .13, .13, .05, SEA), box(0, 0, .72, .13, .13, .05, SEA)]);
    const bell = R.joint(); bell.position.set(0, -.04, .92);
    bell.add([box(0, -.06, 0, .07, .12, .07, '#8a6418', 'metal'), ...bellBoxes(.56, 0, -.34, 0)]); bell.glow([box(0, -.33, .2, .14, .14, .02, SEA)]);
    const fins = [-1, 1].map(s => { const j = R.joint(); j.position.set(s * .06, 0, .7); j.glow([bar([0, 0, 0], [s * .52, .16, -.16], .045, FOAM), bar([0, 0, .1], [s * .46, .04, .14], .04, FOAM), bar([0, 0, -.1], [s * .42, -.04, -.42], .04, FOAM)]); veil(kit, j, [box(s * .22, .06, 0, .4, .03, .5, SEA), box(s * .42, .1, -.14, .2, .03, .42, '#6ad8f0')], .65); return { j, s }; });
    veil(kit, base, hoop(12, .48, .2, .05, .06, SEA, 0, 1.6, 'z'), .45);
    R.done();
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      bell.rotation.set(sin(t * 3) * (s.moving ? .35 : .12) + s.strike * sin(s.strike * 14) * .8, 0, sin(t * 2.2) * .1);
      const breathe = sin(t * 2.6) * .28 + s.charge * .25 + s.strike * .55;
      for (const f of fins) { f.j.rotation.set(0, -f.s * breathe, f.s * (breathe * .6 - .1)); f.j.scale.setScalar(1 + s.charge * .3 + sin(t * 2.6) * .06); }
      R.root.scale.setScalar(1 + s.strike * .17 + s.wind * .06);
    };
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'thrust', windup: .12, recover: .18, cool: .48, pep: 10, damage: 60, use: tideJab },
    { style: 'slash', windup: .16, recover: .22, cool: .56, pep: 10, damage: 60, use: tideSweep },
    { style: 'cast', windup: .22, recover: .3, cool: .9, pep: 16, damage: 90, use: bellToll }
  ],
  passive(P, dt) {
    aura(P, dt, (R, kit) => {
      const tide = R.joint(), bubbles = R.joint();
      veil(kit, tide, [...hoop(18, 1.05, .34, .09, .1, SEA, .06), ...hoop(14, .72, .3, .05, .1, FOAM, .04)], .65);
      tide.glow(times(6, i => { const a = i / 6 * TAU; return box(sin(a) * 1.05, .16, cos(a) * 1.05, .22, .09, .09, FOAM, 'plain', 0, a); }));
      veil(kit, bubbles, times(8, i => { const a = i * 2.4; return box(sin(a) * (.65 + i % 3 * .15), .25 + i * .2, cos(a) * (.65 + i % 3 * .15), .13 + i % 2 * .07, .13 + i % 2 * .07, .13 + i % 2 * .07, '#8ae8ff'); }), .6);
      return { tide, bubbles };
    }, (t, h) => { h.tide.rotation.y = t * 1.1; h.tide.scale.set(1 + sin(t * 3) * .08, 1, 1 + sin(t * 3) * .08); h.bubbles.rotation.y = -t * .7; h.bubbles.position.y = (t * .45 % 1) * .4; });
  },
  onHit(P, foe) {
    const S = P.state;
    if (S.waving || S.wait) return;
    S.n = (S.n ?? 0) + 1;
    if (S.n % 5) return;
    const g = P.goblin();
    S.wait = true;
    P.later(.12, () => { S.wait = false; if (g) tideWave(P, { x: g.x, y: g.y, z: g.z }, atan2(foe.x - g.x, foe.z - g.z)); });
  },
  ult: {
    name: 'Breach', secs: 5, sky: ['#04325a', '#1a80b0'], tint: ['#0a60c0', .22],
    form: kit => shape(kit, { height: 4.6, shadow: 5 }, (R, kit) => {
      const all = R.joint(), body = R.joint(all, 0, 1.0, 0), tail = R.joint(body, 0, .1, -1.8), fluke = R.joint(tail, 0, .2, -1.3), fins = [-1, 1].map(s => R.joint(body, s * 1.2, -.35, .5));
      const belly = '#d8ecff', dark = '#2a4a80';
      body.add([box(0, 0, 0, 2.3, 1.8, 2.6, WHALE, 'scale'), box(0, -.05, 1.7, 2.1, 1.66, 1.0, WHALE, 'scale'), box(0, -.14, 2.4, 1.76, 1.3, .5, WHALE, 'scale'), box(0, .1, -1.5, 1.8, 1.4, .8, dark, 'scale'), box(0, 1.0, .2, 1.7, .26, 2.4, dark, 'scale'),
        box(0, -.86, .5, 2.0, .36, 3.6, belly), ...[-.7, -.35, 0, .35, .7].map(x => box(x, -1.06, 1.3, .12, .08, 2.0, '#9ab8d8')), box(0, -.48, 2.45, 1.9, .14, .56, dark), box(-.4, 1.18, -.2, .4, .12, .3, '#e8e0d0', 'stone'), box(.5, 1.16, .5, .3, .14, .3, '#e8e0d0', 'stone')]);
      body.glow([...[-1, 1].flatMap(s => [box(s * 1.17, .06, 1.5, .06, .34, .4, '#ffffff'), box(s * 1.2, .06, 1.56, .04, .2, .22, '#04122a'), box(s * 1.17, .4, 1.4, .06, .08, .6, FOAM)])]);
      tail.add([box(0, .06, -.4, 1.2, .9, 1.0, WHALE, 'scale'), box(0, .16, -1.05, .74, .56, .8, dark, 'scale'), box(0, -.3, -.4, 1.0, .24, .9, belly)]);
      fluke.add([box(0, 0, -.2, .6, .3, .6, dark), box(-.95, .06, -.5, 1.4, .2, .8, WHALE, 'scale', 0, -.4), box(.95, .06, -.5, 1.4, .2, .8, WHALE, 'scale', 0, .4), box(-1.7, .1, -.85, .5, .14, .5, dark, 'scale', 0, -.6), box(1.7, .1, -.85, .5, .14, .5, dark, 'scale', 0, .6)]);
      fins.forEach((j, i) => { const s = i ? 1 : -1; j.add([box(s * .5, -.1, -.1, 1.1, .2, .7, WHALE, 'scale', 0, s * .3, -s * .25), box(s * 1.15, -.32, -.36, .6, .16, .46, dark, 'scale', 0, s * .5, -s * .4)]); });
      // the rider, and the reins of foam
      body.add(figure(0, 1.1, .7, 1.0, '#7ae0c0', TEAL));
      body.glow([bar([.45, 1.5, .8], [.45, 3.0, 1.2], .09, BRASS), box(.45, 2.95, 1.2, .5, .07, .09, BRASS), box(.45, 3.2, 1.25, .08, .5, .09, FOAM), box(.24, 3.12, 1.22, .07, .36, .08, FOAM), box(.66, 3.12, 1.22, .07, .36, .08, FOAM), bar([-.25, 1.75, 1.0], [-.7, .9, 2.2], .05, FOAM), bar([.25, 1.75, 1.0], [.7, .9, 2.2], .05, FOAM)]);
      veil(kit, body, [box(0, -1.2, 0, 2.6, .5, 3.6, FOAM), box(0, -1.5, -.4, 3.2, .4, 3.0, SEA)], .3);
      return { all, body, tail, fluke, fins };
    }, (h, p, F) => {
      const t = F.t, n = clamp(Math.floor((t - .3) / 1.35), 0, 2), u = clamp((t - .3 - n * 1.35) / 1.35), air = t > .3 && t < 4.35;
      const hop = air ? 4 * u * (1 - u) : 0, rise = ease(t / .3), out = ease((t - 4.5) * 2);
      h.all.position.y = hop * 2.3 - (1 - rise) * 2.4 - out * 3.5 - .25;
      h.body.rotation.x = air ? (u - .5) * 1.15 : sin(t * 4) * .05;
      h.tail.rotation.x = sin(t * 7) * .24 - (air ? (u - .5) * .6 : 0); h.fluke.rotation.x = sin(t * 7 - 1.2) * .4;
      h.fins.forEach((j, i) => j.rotation.z = (i ? 1 : -1) * (sin(t * 5) * .3 + hop * .35));
      shown(F.root, .82 * rise);
    }),
    use(P, atk) {
      const F = made, S = P.state, y = atk.y;
      S.ulting = 5;
      // the sea comes up all round
      thing(P, { x: atk.x, y: y - .5, z: atk.z, face: atk.face, life: 5.4 }, (R, kit) => ({
        swells: [0, 1].map(n => {
          const j = R.joint(), list = [], foam = [];
          for (let i = -6; i <= 6; i++) { const z = i * 1.9 + n * .95; list.push(box(0, -.06 - n * .08, z, 28, .14, 1.86, n ? TEAL : i % 2 ? SEA : '#2090b8')); for (let x = -5; x <= 5; x++) if ((x * 3 + i * 5 + n) % 4 === 0) foam.push(box(x * 2.3 + (i % 2), .07, z, .9, .09, .24, FOAM)); }
          veil(kit, j, list, .28, false); veil(kit, j, foam, .7);
          return j;
        })
      }), (self, t, h) => {
        const g = P.goblin(); if (g) { self.x = g.x; self.z = g.z; }
        self.y = y - .5 + ease(t * 1.3) * .82 - ease((t - 4.6) * 1.6) * .9;
        h.swells.forEach((j, n) => { j.position.set(sin(t * 1.6 + n * 3) * .7, sin(t * 3 + n * PI) * .09, (t * (n ? 1.1 : 1.7) % 1.9) - .9); });
      });
      const crash = n => () => {
        const g = P.goblin(), x = g.x + atk.dx * .8, z = g.z + atk.dz * .8;
        P.circle(x, z, 5, { dmg: 160, knock: 17, st: ['launch'] });
        thing(P, { x, y, z, face: 0, life: .75 }, (R, kit) => {
          const j = R.joint();
          for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, h = 1.8 + (i % 3) * .7; veil(kit, j, [box(sin(a) * 2.6, h / 2, cos(a) * 2.6, .6, h, .3, SEA, 'plain', 0, a, 0), box(sin(a) * 2.9, h, cos(a) * 2.9, .5, .34, .34, FOAM, 'plain', 0, a)], .42); }
          return { j };
        }, (self, t) => { const k = ease(t * 7); self.root.scale.set(.5 + k * 1.3, max(.001, sin(clamp(t / .75) * PI) * 1.3), .5 + k * 1.3); });
        splash(P, x, y + .4, z, 110, 11); P.ring(x, y, z, FOAM, 6, .55); P.ring(x, y, z, SEA, 4, .4); P.fx.shock(x, y + .3, z, SEA, 4.5, .4);
        P.shake(.5); P.flash('#bfeeff'); P.tone(120, 30, .7, 'sawtooth', .15); P.tone(1200, 100, .6, 'sine', .07);
        if (n === 2) { for (let i = 0; i < 3; i++) tideWave(P, { x: g.x, y, z: g.z }, atk.face + (i - 1) * .8, 10); }
      };
      return script(5, [
        [.02, () => { splash(P, atk.x, y + .3, atk.z, 60, 8); P.ring(atk.x, y, atk.z, FOAM, 6, .6); P.tone(70, 210, 1.1, 'sine', .14); P.tone(140, 420, 1.1, 'sine', .08, .1); }],
        ...[0, 1, 2].flatMap(n => [[.3 + n * 1.35, () => { const g = P.goblin(); splash(P, g.x, y + .2, g.z, 40, 6); P.tone(110, 500, .5, 'sine', .11); }], [.3 + (n + 1) * 1.35, crash(n)]])
      ], (t, dt) => {
        F.t = t;
        if (t > .3 && t < 4.35) P.ctx.move(atk.dx * 1.5 * dt, atk.dz * 1.5 * dt);
        const g = P.goblin(), u = ((t - .3) % 1.35) / 1.35;
        if (t > .3 && t < 4.35 && random() < dt * 40) splash(P, g.x - atk.dx * 1.4, y + 1 + 4 * u * (1 - u) * 2, g.z - atk.dz * 1.4, 3, 2);
      });
    }
  }
};

/* ================================================================ The Midnight Hands */
const BRASS2 = '#e8b84a', OLD = '#8a6428', HOUR = '#9ad8ff', INK = '#2a2448';
// a clock hand pointing +z: tail ring behind, long body, a pierced spade near the tip
const handShape = (len, w, c, rim) => [box(0, 0, len * .42, w * .5, w * .16, len * .84, c), box(0, 0, len * .74, w * 1.5, w * .16, w * 1.5, rim, 'plain', 0, PI / 4), box(0, 0, len * .9, w * .34, w * .16, len * .2, rim), box(0, 0, -len * .08, w * 1.1, w * .16, w * 1.1, c, 'plain', 0, PI / 4)];
const tick = (P, i = 0, delay = 0) => { P.tone(i % 2 ? 1300 : 1900, 800, .035, 'square', .09, delay); P.tone(240, 120, .05, 'triangle', .07, delay); };
function twoTicks(P, atk) {
  const half = atk.damage / 2;
  const jab = side => {
    const g = P.goblin();
    if (!g) return;
    P.cone(g.x, g.z, atk.face, 3.4, .95, { dmg: half, knock: 4 });
    sweep(P, { ...atk, face: atk.face }, handShape(3.3, .34, BRASS2, BRASS2), { from: -1.0 * side, to: .65 * side, secs: .1, hold: .12, y: side > 0 ? 1.0 : .65, opacity: .85, edge: [box(0, .04, 2.0, .05, .05, 2.6, '#ffffff')] });
    for (let i = 0; i < 6; i++) P.emit(g.x + sin(atk.face + (i - 2.5) * .25 * side) * 2.8, g.y + .9, g.z + cos(atk.face + (i - 2.5) * .25 * side) * 2.8, [HOUR, BRASS2], { n: 2, speed: 1.4, up: 1, life: .35, size: .11 });
    tick(P, side > 0 ? 0 : 1);
  };
  jab(1);
  P.later(.12, () => jab(-1));
}
function tockSweep(P, atk) {
  P.cone(atk.x, atk.z, atk.face, 3.7, 2.35, { dmg: atk.damage, knock: 12 });
  sweep(P, atk, handShape(3.7, .55, INK, BRASS2), { from: -2.35, to: 2.35, secs: .24, hold: .16, opacity: .9, edge: [box(0, .06, 1.9, .07, .06, 3.2, HOUR)] });
  // the dial it swept, tick by tick
  thing(P, { x: atk.x, y: atk.y + .1, z: atk.z, face: atk.face, life: .55 }, (R, kit) => ({
    marks: Array.from({ length: 11 }, (_, i) => { const j = R.joint(), a = -2.35 + i * .47; j.glow([box(sin(a) * 3.6, .02, cos(a) * 3.6, .12, .06, i % 3 ? .4 : .75, i % 3 ? BRASS2 : HOUR, 'plain', 0, a)]); j.visible = false; return j; })
  }), (self, t, h) => h.marks.forEach((j, i) => j.visible = t > i * .022 && t < .3 + i * .022));
  for (let i = 0; i < 4; i++) tick(P, i, i * .06);
  P.tone(160, 70, .3, 'sawtooth', .09); P.shake(.14);
}
function twelveStab(P, atk) {
  thing(P, { x: atk.x, y: atk.y + .75, z: atk.z, face: atk.face, life: .5 }, (R, kit) => ({
    hands: Array.from({ length: 12 }, (_, i) => {
      const j = R.joint();
      j.rotation.y = i / 12 * TAU;
      const k = R.joint(j);
      veil(kit, k, handShape(2.1, .36, i % 3 ? BRASS2 : HOUR, i % 3 ? '#ffe8a0' : '#ffffff'), .95, false);
      k.glow([box(0, .05, 1.2, .045, .045, 1.5, '#ffffff')]);
      return { j, k };
    })
  }), (self, t, h) => h.hands.forEach(({ k }, i) => {
    const u = t - i * .008, out = u < .14 ? ease(u / .14) : 1;
    k.position.set(0, 0, .3 + out * 1.7 - ease((u - .24) / .2) * 1.2); k.scale.set(1, 1, u < 0 ? .001 : clamp((.46 - u) * 6, .001, 1));
  }));
  P.later(.08, () => {
    const g = P.goblin();
    if (!g) return;
    P.circle(g.x, g.z, 3.6, { dmg: atk.damage, knock: 9, st: ['bleed'] });
    P.ring(g.x, g.y, g.z, BRASS2, 3.6, .35); P.ring(g.x, g.y, g.z, HOUR, 2.4, .25); P.shake(.18);
    P.fx.sparks(g.x, g.y + .8, g.z, [BRASS2, HOUR, '#ffffff'], 50, 10, 4, .4, .09);
    chord(P, [880, 1175, 1760], .25, 'square', .05, .025);
  });
  for (let i = 0; i < 6; i++) tick(P, i, i * .018);
}
const MIDNIGHT = {
  key: 'myth_midnight', name: 'The Midnight Hands', line: 'One for the hour, one for the rest of you.', rar: 5, color: HOUR, verb: 'timed out', hold: 'plain', dual: true, range: 3.4, sfx: [1400, 700, .05, 'square'], aura: [BRASS2, HOUR],
  model: [[INK, .1, .12, .34, 0, 0, -.05], [BRASS2, .1, .3, .08, 0, .0, -.52], [BRASS2, .1, .08, .2, 0, .17, -.38], [BRASS2, .1, .08, .2, 0, -.17, -.38], [BRASS2, .42, .08, .1, 0, 0, .18], [BRASS2, .08, .42, .1, 0, 0, .18], [BRASS2, .09, .2, 1.05, 0, 0, .75], [HOUR, .11, .05, 1.0, 0, 0, .75, 1], [BRASS2, .09, .42, .2, 0, 0, 1.38], [BRASS2, .09, .24, .4, 0, 0, 1.38], [HOUR, .1, .14, .14, 0, 0, 1.38, 1], [BRASS2, .08, .14, .3, 0, 0, 1.68], [HOUR, .09, .06, .14, 0, 0, 1.86, 1], [HOUR, .1, .1, .06, 0, 0, -.05, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([box(0, 0, -.06, .09, .11, .34, INK, 'cloth'), ...hoop(8, .17, .15, .07, .08, BRASS2, 0, -.42, 'x').map(v => (v[7] = 'metal', v)), box(0, 0, .16, .11, .34, .08, OLD, 'metal'), box(0, 0, .16, .34, .09, .08, OLD, 'metal'),
      box(0, 0, .74, .09, .2, 1.1, BRASS2, 'metal'), box(0, 0, 1.36, .09, .3, .3, BRASS2, 'metal', PI / 4), box(0, .2, 1.3, .08, .12, .14, BRASS2, 'metal'), box(0, -.2, 1.3, .08, .12, .14, BRASS2, 'metal'), box(0, 0, 1.62, .08, .14, .28, BRASS2, 'metal'), box(0, 0, 1.78, .07, .07, .12, BRASS2, 'metal')]);
    base.glow([box(0, 0, .74, .105, .05, 1.06, HOUR), box(0, 0, 1.36, .11, .13, .13, HOUR, 'plain', PI / 4), box(0, 0, -.42, .11, .08, .08, HOUR), box(0, 0, 1.87, .05, .05, .09, '#ffffff'), box(0, 0, .16, .13, .11, .11, '#ffffff')]);
    veil(kit, base, [box(0, 0, 1.0, .03, .46, 1.7, HOUR)], .2);
    const gear = (z, r, n, c, lit) => { const j = R.joint(); j.position.z = z; j.add(hoop(n, r, r * .5, .07, .07, c, 0, 0, 'z').map(v => (v[7] = 'metal', v))); j.add(times(n, i => { const a = (i + .5) / n * TAU; return box(sin(a) * (r + .07), cos(a) * (r + .07), 0, .07, .1, .06, c, 'metal', 0, 0, -a); })); j.glow([box(0, r, .045, .05, .05, .02, lit)]); return j; };
    const gearA = gear(-.14, .22, 8, BRASS2, HOUR), gearB = gear(.3, .15, 6, OLD, '#ffffff');
    const dial = R.joint(); dial.position.z = 1.36;
    dial.glow(hoop(12, .36, .05, .1, .04, HOUR, 0, 0, 'x').filter((v, i) => i % 3 !== 2));
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      const step = Math.floor(t * 4) + ease((t * 4 % 1) * 3);       // moves like a second hand
      gearA.rotation.z = step * .4 + s.strike * 7; gearB.rotation.z = -step * .7 - s.strike * 11;
      dial.rotation.x = step * TAU / 12; dial.scale.setScalar(1 + s.charge * .35 + s.strike * .4);
      R.root.rotation.x = -.95 * (1 - s.strike) + s.wind * -.3;
      R.root.scale.setScalar(1 + s.strike * .18);
    };
    R.done();
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'dual', windup: .1, recover: .2, cool: .54, pep: 10, damage: 45, use: twoTicks },
    { style: 'back', windup: .14, recover: .22, cool: .62, pep: 10, damage: 70, use: tockSweep },
    { style: 'spin', windup: .16, recover: .3, cool: .9, pep: 16, damage: 95, use: twelveStab }
  ],
  passive(P, dt) {
    aura(P, dt, (R, kit) => {
      const dial = R.joint(), slow = R.joint();
      dial.glow(times(12, i => { const a = i / 12 * TAU; return box(sin(a) * 1.0, .05, cos(a) * 1.0, .07, .03, i % 3 ? .18 : .34, i % 3 ? BRASS2 : HOUR, 'plain', 0, a); }));
      slow.glow([box(0, .06, .36, .08, .03, .72, BRASS2), box(0, .06, .74, .2, .03, .2, BRASS2, 'plain', 0, PI / 4)]);
      veil(kit, dial, hoop(12, 1.14, .5, .02, .08, OLD, .04), .7);
      return { dial, slow };
    }, (t, h) => { const step = Math.floor(t * 2) + ease((t * 2 % 1) * 4); h.slow.rotation.y = step * TAU / 12; h.dial.rotation.y = -t * .25; });
  },
  // everything it does happens twice
  onHit(P, foe, dmg) {
    const S = P.state;
    if (S.echoing) return;
    P.later(.8, () => {
      S.echoing = true; P.hit(foe, dmg * .35, { knock: 1 }); S.echoing = false;
      P.ring(foe.x, foe.y ?? 0, foe.z, HOUR, .9, .2); P.emit(foe.x, (foe.y ?? 0) + 1, foe.z, [HOUR, '#ffffff'], { n: 5, speed: 2.4, up: 1, life: .25, size: .1 });
      P.tone(1500, 1000, .025, 'square', .03);
    });
  },
  ult: {
    name: 'Midnight', secs: 4.6, sky: ['#1a2240', '#5a5070'], tint: ['#3a5080', .26],
    form: kit => shape(kit, { worn: true, height: 2.4, shadow: 1.6 }, (R, kit) => {
      const halo = R.joint(R.root, 0, 2.3, -.2), mins = R.joint(halo), hrs = R.joint(halo), gears = [-1, 1].map(s => R.joint(R.root, s * .56, .94, 0));
      halo.add(hoop(18, .64, .24, .09, .08, BRASS2, 0, 0, 'z').map(v => (v[7] = 'metal', v)));
      halo.glow([...times(12, i => { const a = i / 12 * TAU; return box(sin(a) * .5, cos(a) * .5, 0, .05, i % 3 ? .08 : .16, .05, HOUR, 'plain', 0, 0, -a); })]);
      mins.glow([box(0, .24, .03, .07, .48, .04, '#ffffff'), box(0, .48, .03, .13, .13, .04, '#ffffff', 'plain', 0, 0, PI / 4)]);
      hrs.glow([box(0, .16, .05, .1, .32, .04, BRASS2), box(0, .32, .05, .15, .15, .04, BRASS2, 'plain', 0, 0, PI / 4)]);
      gears.forEach(j => { j.add(times(8, i => { const a = i / 8 * TAU; return box(sin(a) * .26, cos(a) * .26, 0, .14, .18, .14, i % 2 ? BRASS2 : OLD, 'metal', 0, 0, -a); })); j.glow([box(0, 0, 0, .14, .14, .2, HOUR)]); });
      veil(kit, halo, hoop(14, .8, .36, .07, .04, HOUR, 0, 0, 'z'), .3);
      // seven great hands spread behind the shoulders like a peacock's tail, and a pendulum below
      const fan = Array.from({ length: 7 }, (_, i) => {
        const j = R.joint(R.root, 0, 1.15, -.34), a = (i - 3) * .5, len = 2.05 - abs(i - 3) * .14, c = i % 2 ? BRASS2 : '#5a8ad8';
        j.glow([box(0, len * .55, 0, .08, len * .8, .05, c), box(0, len, 0, .25, .25, .06, c, 'plain', 0, 0, PI / 4), box(0, len * .78, 0, .28, .06, .05, c), box(0, len + .23, 0, .06, .22, .05, '#f4e8c8')]);
        return { j, a };
      });
      const bob = R.joint(R.root, 0, .95, .42);
      bob.add([box(0, -.3, 0, .06, .6, .05, BRASS2, 'metal')]);
      bob.glow([box(0, -.66, 0, .26, .26, .08, '#f4e8c8', 'plain', 0, 0, PI / 4)]);
      return { halo, mins, hrs, gears, fan, bob };
    }, (h, p, F) => { const t = F.t; h.halo.scale.setScalar(max(.001, ease(t * 3))); h.halo.rotation.z = sin(t) * .1; h.mins.rotation.z = -t * 9; h.hrs.rotation.z = -t * 2.25; h.gears.forEach((j, i) => { j.rotation.z = t * (i ? -4 : 4); j.scale.setScalar(max(.001, ease(t * 3))); }); h.fan.forEach(({ j, a }, i) => { j.rotation.z = a * ease(t * 2) + sin((t * 3 | 0) * 2.1 + i) * .05; j.scale.setScalar(max(.001, ease(t * 2.4 - i * .1))); }); h.bob.rotation.z = sin(t * 4) * .5; }),
    use(P, atk) {
      const F = made, S = P.state, y = atk.y, cx = atk.x, cz = atk.z, tally = new Map();
      S.ulting = 4.6;
      P.onHit(3.6, (foe, dmg) => tally.set(foe.id, min(300, (tally.get(foe.id) ?? 0) + dmg)));
      P.buff({ secs: 4.4, speed: 1.5 });
      const stop = () => { P.circle(cx, cz, 14, { dmg: 0, knock: 0, st: ['timestop'] }); };
      // the clock face that takes over the floor
      thing(P, { x: cx, y, z: cz, face: atk.face, life: 5 }, (R, kit) => {
        const face = R.joint(), mins = R.joint(), hrs = R.joint(), disc = [];
        for (let z = -8; z <= 8; z++) { const w = 2 * sqrt(70 - z * z); disc.push(box(0, .03, z, w, .02, 1.0, '#2c3a66')); }
        veil(kit, face, disc, .72, false);
        face.add([...hoop(44, 8.3, 1.2, .1, .34, BRASS2, .08), ...hoop(32, 6.0, .8, .05, .08, BRASS2, .07)]);
        face.glow(times(60, i => { const a = i / 60 * TAU; return i % 5 ? box(sin(a) * 7.6, .08, cos(a) * 7.6, .07, .03, .3, '#f4e8c8', 'plain', 0, a) : []; }).filter(v => v.length));
        face.glow(times(12, i => { const a = (i + 1) / 12 * TAU, n = [1, 2, 3, 2, 1, 2, 3, 4, 2, 1, 2, 3][i]; return times(n, k => box(sin(a) * 6.9 + cos(a) * (k - (n - 1) / 2) * .34, .09, cos(a) * 6.9 - sin(a) * (k - (n - 1) / 2) * .34, .18, .04, .95, '#f4e8c8', 'plain', 0, a)); }));
        mins.glow([box(0, .12, 2.6, .22, .04, 5.6, '#f4e8c8'), box(0, .12, 5.6, .7, .04, .7, '#f4e8c8', 'plain', 0, PI / 4), box(0, .12, -.9, .5, .04, 1.2, '#f4e8c8')]);
        hrs.add([box(0, .16, 1.6, .4, .04, 3.4, BRASS2), box(0, .16, 3.5, 1.0, .04, 1.0, BRASS2, 'plain', 0, PI / 4)]);
        hrs.glow([box(0, .2, 0, .7, .04, .7, BRASS2, 'plain', 0, PI / 4)]);
        const lit = Array.from({ length: 12 }, (_, i) => { const j = R.joint(), a = (i + 1) / 12 * TAU; j.glow([box(sin(a) * 5.4, .14, cos(a) * 5.4, .5, .05, .5, HOUR, 'plain', 0, a + PI / 4)]); veil(kit, j, [box(sin(a) * 6.9, .9, cos(a) * 6.9, .8, 1.7, .25, HOUR, 'plain', 0, a)], .4); j.visible = false; return j; });
        return { face, mins, hrs, lit };
      }, (self, t, h) => {
        const k = ease(t * 2.4) * (1 - ease((t - 4.4) * 2));
        shown(self.root, k);
        const beat = clamp((t - .25) / 3.08) * 12, at = Math.floor(beat) + ease((beat % 1) * 3);
        h.mins.rotation.y = -t * .4 + at * TAU / 12; h.hrs.rotation.y = TAU * (11 / 12) + at / 12 * TAU / 12;
        h.lit.forEach((j, i) => j.visible = t >= .25 + i * .28);
      });
      // a ghost of yourself left at every step
      let ghost = 0;
      const after = () => {
        const g = P.goblin();
        thing(P, { x: g.x, y: g.y, z: g.z, face: g.face ?? atk.face, life: .42 }, (R, kit) => { const j = R.joint(); veil(kit, j, figure(0, 0, 0, 1.04, HOUR, '#4a7ac8', '#ffffff', '#2a3a70'), .34); return { j }; }, (self, t) => self.root.scale.setScalar(1 - t * .8));
      };
      const chime = n => () => {
        P.tone(523, 515, 1.1, 'sine', .11); P.tone(1046, 1030, .6, 'sine', .05); P.tone(1570, 1550, .3, 'triangle', .03);
        const a = atk.face + (n + 1) / 12 * TAU;
        P.fx.pillar(cx + sin(a) * 6.9, y, cz + cos(a) * 6.9, HOUR, .35, 4, .4); F.mark = F.t;
      };
      return script(4.6, [
        [.02, () => { stop(); P.flash('#cfe0ff'); P.ring(cx, y, cz, HOUR, 12, .7); P.tone(1200, 90, .7, 'sawtooth', .08); }],
        [1.0, stop], [2.0, stop], [3.0, stop],
        ...Array.from({ length: 11 }, (_, i) => [.25 + i * .28, chime(i)]),
        [3.55, () => {
          chime(11)();
          for (const f of around(P, cx, cz, 14)) {
            P.hit(f, min(300, tally.get(f.id) ?? 0) + 200, { knock: 14 });
            const fy = f.y ?? y;
            P.fx.pillar(f.x, fy, f.z, BRASS2, .7, 9, .4); P.fx.sparks(f.x, fy + 1, f.z, [HOUR, BRASS2, '#ffffff'], 40, 13, 6, .6, .11); P.ring(f.x, fy, f.z, HOUR, 2, .35);
            thing(P, { x: f.x, y: fy + 1, z: f.z, face: atk.face, life: .5 }, (R, kit) => { const j = R.joint(); j.glow(times(8, i => { const q = i / 8 * TAU; return box(sin(q) * .7, cos(q) * .7, 0, .12, .7, .06, i % 2 ? '#ffffff' : HOUR, 'plain', 0, 0, -q); })); return { j }; }, (self, t, h) => { h.j.scale.setScalar(.5 + ease(t * 5) * 1.3); h.j.rotation.z = t * 3; self.root.visible = t < .42; });
          }
          P.flash('#ffffff'); P.shake(.7); P.ring(cx, y, cz, BRASS2, 9, .6);
          chord(P, [131, 196, 262, 392], 1.6, 'sine', .11); P.tone(2400, 100, .5, 'square', .07);
        }]
      ], (t, dt) => { F.t = t; if (t < 4.1 && (ghost += dt) > .1) { ghost = 0; after(); } });
    }
  }
};

/* ================================================================ Dragonheart, the Living Cannon */
const SCALE = '#d8382c', DARKRED = '#8a1c20', BELLY = '#ffb04a', FIRE = '#ff7a1a', HOT = '#ffd23d', HORN = '#f4e4c0';
const flames = (P, x, y, z, n, speed = 3, size = .2) => P.emit(x, y, z, [HOT, FIRE, '#ff3a1a', '#fff0b0'], { n, speed, up: 2, g: -2, life: .5, size });
const fireboxes = k => [[HOT, .4 * k, .4 * k, .4 * k, 0, 0, 0, 1], ['#fff6c0', .46 * k, .2 * k, .2 * k, 0, 0, .04, 1], [FIRE, .56 * k, .3 * k, .34 * k, 0, 0, -.1 * k, 1], [FIRE, .3 * k, .56 * k, .34 * k, 0, 0, -.1 * k, 1], ['#ff3a1a', .28 * k, .28 * k, .5 * k, 0, 0, -.42 * k, 1], ['#ff3a1a', .14 * k, .14 * k, .34 * k, 0, 0, -.78 * k, 1]];
function fireball(P, atk) {
  const S = P.state, big = !!S.hot, k = big ? 1.7 : 1.1;
  if (big) { S.hot = false; S.hits = 0; P.floatText(atk.x, atk.y + 2.4, atk.z, 'DOUBLE!', HOT); P.tone(200, 900, .2, 'sawtooth', .09); }
  const ball = P.kit && P.model(fireboxes(k), 1.2);
  P.shot({ mesh: ball || undefined, speed: 14, range: 9, r: .5 * k, dmg: 0, knock: 2, y: atk.y + .9,
    tick: (q, t) => { if (ball) ball.rotation.z = t * 14; flames(P, q.x, q.y, q.z, 3, 1, .22 * k); },
    onEnd: q => {
      const x = q.x, z = q.z, y = P.heightAt(x, z), r = big ? 3.2 : 2.4;
      P.circle(x, z, r, { dmg: atk.damage * (big ? 2 : 1), knock: 15, st: ['burn'] });
      P.fx.shock(x, y + .7, z, FIRE, r * .95, .34); P.fx.shock(x, y + .7, z, HOT, r * .55, .24); P.fx.scorch(x, y, z, r * .85, FIRE, 1.6); P.ring(x, y, z, HOT, r, .3);
      P.fx.sparks(x, y + .8, z, [HOT, FIRE, '#ffffff'], big ? 90 : 50, 13, 7, .6, .12); flames(P, x, y + .5, z, big ? 40 : 24, 6, .3);
      P.shake(big ? .4 : .2); P.tone(130, 30, .4, 'sawtooth', .13); P.tone(800, 60, .2, 'square', .06);
    } });
  P.fx.shock(atk.x + atk.dx, atk.y + .9, atk.z + atk.dz, HOT, .9, .18);
  P.tone(500, 120, .2, 'sawtooth', .08);
}
// tongues of fire from the mouth down to the ground, all in one piece: rays are [angle, length, width]
function fireTongue(P, x, y, z, face, rays, high, life = .34) {
  thing(P, { x, y, z, face, life }, (R, kit) => ({
    // three stretches, near to far, so it pours out and does not just appear
    seg: [0, 1, 2].map(part => {
      const j = R.joint(), body = [], core = [];
      for (const [turn, len, wide] of rays) for (let i = part * 2; i < part * 2 + (part === 2 ? 3 : 2); i++) {
        const u = (i + .5) / 7, w = (.3 + u * 1.5) * wide, yy = high * (1 - u) ** 1.6 + .35, px = sin(turn) * u * len, pz = cos(turn) * u * len, q = i * 1.7 + turn * 9;
        body.push(box(px, yy, pz, w, w * .7, len / 6, u < .6 ? FIRE : '#e83a1a', 'plain', 0, turn, q), box(px - w * .4, yy + w * .15, pz - .1, w * .28, w * .28, w * .28, '#ff3a1a', 'plain', q, q));
        core.push(box(px, yy + .03, pz, w * .5, w * .42, len / 7, HOT, 'plain', 0, turn, q + .7));
      }
      veil(kit, j, body, .55, false); veil(kit, j, core, .4);
      return j;
    })
  }), (self, t, h) => h.seg.forEach((j, i) => { j.visible = t > i * .045 && t < life - (2 - i) * .03; j.position.y = (random() - .5) * .16; j.position.x = (random() - .5) * .12; }));
}
function flameCone(P, atk) {
  for (let i = 0; i < 4; i++) P.later(i * .09, () => {
    const g = P.goblin();
    if (!g) return;
    P.cone(g.x, g.z, atk.face, 4.6, .55, { dmg: atk.damage, knock: 3, st: ['burn'] });
    fireTongue(P, g.x + atk.dx * .9, g.y, g.z + atk.dz * .9, atk.face + (i - 1.5) * .22, [[0, 4.2, 1.25]], .8, .3);
    flames(P, g.x + atk.dx * 3.6, g.y + .5, g.z + atk.dz * 3.6, 9, 4);
    P.tone(180 + i * 30, 90, .12, 'sawtooth', .07);
  });
  P.later(.3, () => { const g = P.goblin(); if (g) P.fx.scorch(g.x + atk.dx * 3, g.y, g.z + atk.dz * 3, 1.3, FIRE, 1.2); });
}
function jawLunge(P, atk) {
  P.ctx.lunge(atk.dx * 27, atk.dz * 27);
  const p = spot(atk, 2.9);
  thing(P, { x: p.x, y: atk.y + .9, z: p.z, face: atk.face + .75, life: .5 }, (R, kit) => {
    const top = R.joint(), low = R.joint();
    top.add([box(0, .1, -.2, 1.8, .6, 1.2, SCALE, 'scale'), box(0, 0, .7, 1.4, .42, .9, SCALE, 'scale'), box(0, .5, -.6, 1.4, .3, .6, DARKRED, 'scale'), bar([-.7, .4, -.4], [-1.2, 1.2, -1.5], .24, HORN, 'bone'), bar([.7, .4, -.4], [1.2, 1.2, -1.5], .24, HORN, 'bone')]);
    top.glow([box(-.92, .2, .1, .08, .3, .42, HOT), box(.92, .2, .1, .08, .3, .42, HOT), ...times(6, i => box((i - 2.5) * .24, -.34, 1.02 - abs(i - 2.5) * .05, .13, .34, .13, '#fff8e8')), ...[-1, 1].flatMap(s => [box(s * .66, -.34, .6, .13, .3, .13, '#fff8e8'), box(s * .74, -.34, .15, .13, .24, .13, '#fff8e8')])]);
    low.add([box(0, -.12, -.1, 1.5, .26, 1.3, DARKRED, 'scale'), box(0, -.14, .7, 1.1, .22, .7, DARKRED, 'scale'), box(0, .03, .1, .8, .08, 1.2, '#ff6a8a')]);
    low.glow(times(6, i => box((i - 2.5) * .2, .14, .96 - abs(i - 2.5) * .05, .11, .28, .11, '#fff8e8')));
    return { top, low };
  }, (self, t, h) => {
    const open = t < .2 ? ease(t / .12) : max(0, 1 - (t - .2) * 16);
    h.top.position.y = .1 + open * .95; h.top.rotation.x = -open * .5; h.low.position.y = -.1 - open * .5; h.low.rotation.x = open * .35;
    self.root.scale.setScalar(max(.001, ease(t * 10) * clamp((.5 - t) * 6)));
  });
  P.later(.2, () => {
    const g = P.goblin();
    if (!g) return;
    const hit = P.lane(atk.x, atk.z, atk.face, 5, 2.2, { dmg: atk.damage, knock: 6, st: ['bleed'] });
    if (hit.length) { P.ctx.heal(5); P.emit(g.x, g.y + 1, g.z, ['#7dff8a', '#ffffff'], { n: 10, speed: 1, up: 3, g: -1 }); }
    P.fx.sparks(p.x, atk.y + .9, p.z, ['#ffffff', HOT, SCALE], 40, 11, 5, .4, .12); P.ring(p.x, atk.y, p.z, SCALE, 2.2, .25); P.shake(.3);
    P.tone(90, 40, .2, 'square', .14); P.tone(1000, 120, .09, 'square', .08);
  });
  P.tone(150, 420, .2, 'sawtooth', .1);
}
const DRAGONHEART = {
  key: 'myth_dragonheart', name: 'Dragonheart, the Living Cannon', line: 'It is warm. It is awake. It likes you.', rar: 5, color: FIRE, verb: 'incinerated', hold: 'gun', range: 9, aim: 9, sfx: [160, 70, .18, 'sawtooth'], aura: [FIRE, HOT],
  model: [[DARKRED, .32, .32, .34, 0, 0, -.06], [SCALE, .56, .44, .46, 0, .1, .34], [SCALE, .4, .22, .56, 0, .12, .84], [DARKRED, .36, .13, .66, 0, -.26, .74], ['#fff8e8', .44, .16, .08, 0, -.06, 1.06], ['#fff8e8', .44, .14, .08, 0, -.05, .78], ['#fff8e8', .38, .14, .08, 0, -.15, 1.02], [HORN, .11, .14, .46, -.22, .46, .1], [HORN, .11, .14, .46, .22, .46, .1], [HORN, .09, .26, .12, -.22, .62, -.14], [HORN, .09, .26, .12, .22, .62, -.14], [HOT, .66, .16, .2, 0, .2, .46, 1], ['#3a0800', .68, .13, .06, 0, .2, .49], [FIRE, .24, .16, .3, 0, -.1, 1.26, 1], [HOT, .14, .1, .2, 0, -.1, 1.45, 1], ['#ff3a6a', .22, .22, .2, 0, .42, -.14, 1], [BELLY, .06, .46, .36, -.42, .24, -.04, 1], [BELLY, .06, .46, .36, .42, .24, -.04, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([box(0, 0, -.16, .34, .34, .28, DARKRED, 'scale'), box(0, 0, .08, .42, .4, .24, SCALE, 'scale'), box(0, .08, .48, .64, .48, .5, SCALE, 'scale'), box(0, .09, .94, .42, .24, .48, SCALE, 'scale'), box(0, .2, 1.18, .34, .1, .14, DARKRED, 'scale'),
      box(-.24, .34, .6, .2, .12, .34, DARKRED, 'scale', 0, .2, .3), box(.24, .34, .6, .2, .12, .34, DARKRED, 'scale', 0, -.2, -.3),
      ...[-1, 1].flatMap(s => [bar([s * .24, .3, .34], [s * .34, .52, -.02], .12, HORN, 'bone'), bar([s * .34, .52, -.02], [s * .34, .76, -.28], .08, HORN, 'bone'), bar([s * .3, .06, .36], [s * .52, .1, .06], .07, HORN, 'bone')]),
      box(0, .36, .3, .1, .14, .14, DARKRED, 'scale'), box(0, .25, -.02, .09, .12, .12, DARKRED, 'scale')]);
    base.glow([...[-1, 1].flatMap(s => [box(s * .325, .18, .62, .02, .13, .2, HOT), box(s * .335, .18, .65, .012, .11, .06, '#3a0800'), box(s * .1, .22, 1.2, .08, .06, .08, FIRE)]),
      ...times(4, i => box((i - 1.5) * .11, -.06, 1.15, .06, .11, .06, '#fff8e8')), box(0, -.02, .74, .34, .03, .7, '#ff5a1a'), box(0, .02, .2, .46, .06, .05, BELLY)]);
    const jaw = R.joint(); jaw.position.set(0, -.12, .44);
    jaw.add([box(0, -.08, .28, .44, .13, .6, DARKRED, 'scale'), box(0, -.16, .12, .3, .1, .34, BELLY, 'scale')]);
    jaw.glow([box(0, .0, .34, .3, .03, .44, HOT), ...times(3, i => box((i - 1) * .14, .03, .56, .06, .1, .06, '#fff8e8')), box(-.19, .02, .38, .05, .1, .05, '#fff8e8'), box(.19, .02, .38, .05, .1, .05, '#fff8e8')]);
    const heart = R.joint(); heart.position.set(0, .46, -.04);
    heart.glow([...lump(-.06, .03, 0, .17, '#ff2a5a'), ...lump(.065, .02, 0, .15, '#d81440'), box(0, -.08, 0, .12, .1, .12, '#a81030', 'plain', 0, PI / 4), box(-.07, .08, -.05, .045, .045, .045, '#ff9ab8'), box(.04, .18, .04, .06, .16, .06, '#8a1430', 'plain', 0, 0, -.5)]);
    veil(kit, heart, hoop(10, .23, .09, .03, .03, '#ff3a6a', 0, 0, 'z'), .5);
    const wings = [-1, 1].map(s => {
      const j = R.joint(); j.position.set(s * .3, .2, .2);
      j.add([bar([0, 0, 0], [s * .42, .36, -.1], .06, DARKRED, 'scale'), bar([s * .42, .36, -.1], [s * .66, .2, -.46], .045, DARKRED, 'scale')]);
      j.glow([box(s * .26, .14, -.14, .42, .035, .3, BELLY, 'plain', 0, s * .3, s * .7), box(s * .5, .2, -.32, .26, .03, .24, FIRE, 'plain', 0, s * .5, s * .1)]);
      return { j, s };
    });
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      const rate = 1.3 + s.charge * .7, beat = max(0, sin(t * PI * 2 * rate)) ** 8 + .5 * max(0, sin(t * PI * 2 * rate - 1.1)) ** 8;
      heart.scale.setScalar(1 + beat * .34 + s.charge * .2);
      jaw.rotation.x = .12 + abs(sin(t * 2.2)) * .08 + s.wind * .55 + s.strike * .7;
      for (const w of wings) { w.j.rotation.z = w.s * (sin(t * 3.4) * .25 + s.strike * .6 - .05); w.j.scale.setScalar(1 + s.charge * .25); }
      R.root.scale.setScalar(1.3 + s.strike * .16 + s.wind * .12); R.root.position.set(.26 * (1 - s.strike), .16 * (1 - s.strike), .12);
    };
    R.done();
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'shot', windup: .1, recover: .24, cool: .72, pep: 10, damage: 80, use: fireball },
    { style: 'shot', windup: .1, recover: .34, cool: .72, pep: 10, damage: 22, use: flameCone },
    { style: 'thrust', windup: .14, recover: .3, cool: .9, pep: 16, damage: 90, use: jawLunge }
  ],
  passive(P, dt) {
    const S = P.state;
    aura(P, dt, (R, kit) => {
      const beat = R.joint(), coals = R.joint();
      veil(kit, beat, hoop(16, 1.0, .42, .03, .12, '#ff4a1a', .05), .8);
      coals.glow(times(8, i => { const a = i * 2.4; return box(sin(a) * (.75 + i % 2 * .2), .12 + (i * 3 % 7) * .12, cos(a) * (.75 + i % 2 * .2), .09, .09, .09, i % 2 ? HOT : FIRE); }));
      return { beat, coals };
    }, (t, h, g, step) => {
      const k = t * 1.3 % 1; h.beat.scale.set(.6 + k * .8, 1, .6 + k * .8); h.beat.visible = k < .7; h.coals.rotation.y = t * 1.8; h.coals.position.y = sin(t * 2.2) * .12;
      if (random() < step * (S.hot ? 40 : 7)) flames(P, g.x + (random() - .5) * .8, g.y + (S.hot ? .9 : .2), g.z + (random() - .5) * .8, 1, .5, S.hot ? .2 : .12);
    });
  },
  // three hits and the next fireball is twice the size
  onHit(P) {
    const S = P.state, id = P.atk?.id;
    if (S.hot || id === undefined || S.lastHit === id) return;
    S.lastHit = id; S.hits = (S.hits ?? 0) + 1;
    if (S.hits >= 3) { S.hot = true; const g = P.goblin(); if (g) { P.ring(g.x, g.y, g.z, HOT, 1.8, .3); P.tone(120, 500, .3, 'sawtooth', .06); } }
  },
  ult: {
    name: 'Goblin Dragon', secs: 7, sky: ['#3a0a10', '#c84a18'], tint: ['#ff5a10', .1], cool: .3, damage: 24,
    form: kit => shape(kit, { height: 4, shadow: 3.6 }, (R, kit) => {
      const body = R.joint(), neck = R.joint(body, 0, .2, 1.0), head = R.joint(neck, 0, .7, .8), jaw = R.joint(head, 0, -.2, .1), wings = [-1, 1].map(s => R.joint(body, s * .5, .4, .3)), tail = R.joint(body, 0, 0, -1.1);
      body.add([box(0, 0, 0, 1.2, 1.0, 2.1, SCALE, 'scale'), box(0, -.48, .1, .86, .2, 1.9, BELLY, 'scale'), box(0, .1, 1.0, .96, .84, .5, SCALE, 'scale'), ...times(5, i => box(0, .66, .8 - i * .42, .14, .34, .26, HORN, 'bone', -.5)), ...[-1, 1].flatMap(s => [bar([s * .5, -.3, .6], [s * .8, -.9, .9], .3, SCALE, 'scale'), bar([s * .5, -.3, -.6], [s * .8, -.95, -.5], .34, SCALE, 'scale'), box(s * .82, -.98, 1.04, .34, .18, .4, DARKRED, 'scale'), box(s * .82, -1.04, -.36, .36, .18, .44, DARKRED, 'scale')])]);
      body.glow([box(0, .2, -1.06, .1, .1, .05, HOT)]);
      neck.add([bar([0, 0, 0], [0, .42, .42], .62, SCALE, 'scale'), bar([0, .42, .42], [0, .7, .8], .52, SCALE, 'scale'), bar([0, -.22, .2], [0, .36, .86], .28, BELLY, 'scale')]);
      head.add([box(0, .06, .24, .86, .62, .8, SCALE, 'scale'), box(0, .04, .9, .56, .34, .66, SCALE, 'scale'), box(-.6, .24, -.02, .5, .2, .12, '#6ac848'), box(.6, .24, -.02, .5, .2, .12, '#6ac848'), box(0, .42, .42, .9, .14, .3, DARKRED, 'scale'), ...[-1, 1].flatMap(s => [bar([s * .28, .36, .05], [s * .56, .76, -.5], .17, HORN, 'bone'), bar([s * .56, .76, -.5], [s * .56, 1.0, -.95], .11, HORN, 'bone')])]);
      head.glow([box(-.44, .18, .44, .05, .2, .28, HOT), box(.44, .18, .44, .05, .2, .28, HOT), box(-.18, .26, .6, .16, .12, .1, HOT), box(.18, .26, .6, .16, .12, .1, HOT), ...times(4, i => box((i - 1.5) * .14, -.18, 1.16, .08, .18, .08, '#fff8e8'))]);
      jaw.add([box(0, -.14, .42, .56, .16, .95, DARKRED, 'scale')]).glow([box(0, -.03, .48, .4, .05, .76, FIRE), ...times(4, i => box((i - 1.5) * .12, .02, .84, .08, .14, .08, '#fff8e8'))]);
      wings.forEach((j, i) => {
        const s = i ? 1 : -1;
        j.add([bar([0, 0, 0], [s * 1.5, .5, .2], .22, DARKRED, 'scale'), bar([s * 1.5, .5, .2], [s * 3.0, .25, -.3], .15, DARKRED, 'scale'), bar([s * 1.5, .5, .2], [s * 2.3, .1, -1.3], .1, DARKRED, 'scale'), bar([s * 1.5, .5, .2], [s * 1.2, 0, -1.3], .1, DARKRED, 'scale'), box(s * 1.55, .66, .24, .12, .3, .12, HORN, 'bone')]);
        j.add([box(s * .85, .2, -.35, 1.3, .06, 1.0, FIRE, 'scale', 0, 0, s * .28), box(s * 1.9, .3, -.55, 1.0, .06, 1.1, BELLY, 'scale', 0, s * .2, -s * .12), box(s * 2.55, .2, -.55, .7, .06, .7, FIRE, 'scale', 0, s * .4, -s * .14)]);
      });
      tail.add([box(0, 0, -.4, .66, .56, .9, SCALE, 'scale'), box(0, .02, -1.15, .44, .38, .8, SCALE, 'scale'), box(0, .06, -1.8, .28, .24, .66, DARKRED, 'scale'), box(0, .1, -2.3, .66, .12, .5, HORN, 'bone', 0, PI / 4), box(0, .4, -.5, .1, .24, .2, HORN, 'bone', -.5), box(0, .32, -1.2, .09, .2, .18, HORN, 'bone', -.5)]);
      return { body, neck, head, jaw, wings, tail };
    }, (h, p, F) => {
      const t = F.t, dive = clamp((t - 5.8) / .6), landed = t > 6.4, up = ease(t / .7);
      const y = landed ? .9 + ease((t - 6.5) * 2) * .5 : (.9 + up * 1.0) + sin(t * 5) * .2 + sin(dive * PI) * 1.2 - dive * dive * (up + .1);
      h.body.position.y = y; h.body.rotation.x = landed ? 0 : sin(dive * PI) * -.5 + dive * dive * .7 + p.run * .15;
      const flap = landed ? -.4 : dive > .3 ? .9 : sin(t * 7) * .55;
      h.wings.forEach((j, i) => { j.rotation.z = (i ? 1 : -1) * flap; j.rotation.y = (i ? 1 : -1) * dive * .7; });
      h.neck.rotation.x = -p.wind * .5 + p.strike * .45 + sin(t * 2.4) * .06; h.head.rotation.x = p.strike * .2;
      h.jaw.rotation.x = .1 + max(p.strike, p.wind) * .8 + (t < .8 ? sin(t / .8 * PI) * .8 : 0);
      h.tail.rotation.set(.1 + sin(t * 3) * .12, sin(t * 2.2) * .28, 0);
      shown(F.root, .8 * (.25 + .75 * ease(t * 2.5)));
    }),
    attack(P, atk) {
      P.lane(atk.x, atk.z, atk.face, 9, 2.8, { dmg: atk.damage, knock: 3, st: ['burn'] });
      fireTongue(P, atk.x + atk.dx * 2.1, atk.y, atk.z + atk.dz * 2.1, atk.face + (random() - .5) * .12, [[0, 7.2, 1.5], [-.17, 6.2, 1.1], [.17, 6.2, 1.1]], 1.6, .34);
      const p = spot(atk, 4 + random() * 4, (random() - .5) * 1.5);
      P.fx.scorch(p.x, atk.y, p.z, 1.1, FIRE, 1.1); flames(P, p.x, atk.y + .4, p.z, 10, 3, .28);
      P.tone(150 + random() * 60, 60, .22, 'sawtooth', .09); P.shake(.07);
    },
    use(P, atk) {
      const F = made, S = P.state, y = atk.y;
      S.ulting = 7;
      P.buff({ secs: 6.9, speed: 1.35 });
      return script(7, [
        [.05, () => { P.circle(atk.x, atk.z, 5, { dmg: 25, knock: 18, st: ['fear'] }); P.fx.shock(atk.x, y + 1, atk.z, FIRE, 5, .5); for (const r of [3, 5, 7]) P.ring(atk.x, y, atk.z, r % 2 ? HOT : FIRE, r, .55); flames(P, atk.x, y + .5, atk.z, 60, 9, .34); P.shake(.5); P.tone(70, 250, .9, 'sawtooth', .16); P.tone(110, 40, 1.1, 'square', .1); }],
        [5.8, () => { P.tone(1200, 100, .65, 'sawtooth', .11); }],
        [6.4, () => {
          const g = P.goblin(), p = spot({ ...atk, x: g.x, z: g.z }, 1.5);
          P.circle(p.x, p.z, 6, { dmg: 220, knock: 24, st: ['burn', 'launch'] });
          P.fx.shock(p.x, y + .5, p.z, '#8a2008', 4.5, .4); P.fx.scorch(p.x, y, p.z, 5.5, FIRE, 3); P.fx.pillar(p.x, y, p.z, HOT, 1.1, 10, .5);
          for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; P.fx.pillar(p.x + sin(a) * 4.4, y, p.z + cos(a) * 4.4, FIRE, .35, 4, .45); flames(P, p.x + sin(a) * 3, y + .4, p.z + cos(a) * 3, 12, 6, .34); }
          fireTongue(P, p.x, y, p.z, 0, Array.from({ length: 8 }, (_, i) => [i / 8 * TAU, 6, 1]), .2, .45);
          P.fx.sparks(p.x, y + 1, p.z, [HOT, FIRE, '#ffffff'], 80, 17, 9, .8, .11); for (const r of [3.5, 6, 8]) P.ring(p.x, y, p.z, r > 5 ? FIRE : HOT, r, .6);
          P.shake(.85); P.tone(70, 22, 1.2, 'sawtooth', .18); P.tone(1400, 60, .5, 'square', .09);
        }]
      ], (t, dt) => {
        F.t = t; const g = P.goblin();
        if (random() < dt * 22) flames(P, g.x + (random() - .5) * 6, g.y + .2, g.z + (random() - .5) * 6, 1, .6, .16);
      });
    }
  }
};

/* ================================================================ The Gamemaster's Gauntlet */
const GLOVE = '#d4cef0', CUFF = '#3a2060', DIE = '#fff8ea', PIP = '#c81a3a', CARD = '#fffaf0', FELT = '#7a1f9a';
const SUITS = [PIP, '#241a3c', '#ff5a3a', '#1f7a4a'];
const confetti = (P, x, y, z, n, speed = 5) => P.emit(x, y, z, ['#ff3d6e', '#ffd23d', '#3ad8ff', '#7dff8a', '#c87aff', '#ffffff'], { n, speed, up: 5, g: 8, life: 1, size: .13 });
// suit marks, flat in the x-y plane
function suit(n, x, y, z, s) {
  const c = SUITS[n], b = (px, py, w, h, rz = 0) => box(x + px * s, y + py * s, z, w * s, h * s, s * .16, c, 'plain', 0, 0, rz);
  return n === 0 ? [b(-.22, .14, .42, .42), b(.22, .14, .42, .42), b(0, -.08, .48, .48, PI / 4)]
    : n === 1 ? [b(0, .14, .5, .5, PI / 4), b(-.22, -.1, .4, .38), b(.22, -.1, .4, .38), b(0, -.36, .14, .34)]
      : n === 2 ? [b(0, 0, .56, .56, PI / 4)] : [b(0, .24, .38, .38), b(-.26, -.06, .38, .38), b(.26, -.06, .38, .38), b(0, -.36, .14, .36)];
}
const card = (x, y, z, w, n, ry = 0) => {
  const h = w * 1.45, out = [box(x, y, z, w, h, .05, CARD, 'plain', 0, ry), box(x, y, z, w * 1.12, h * 1.08, .03, '#d8a832', 'plain', 0, ry)];
  for (const side of [-1, 1]) for (const v of suit(n, 0, 0, 0, w * .62)) { const px = v[0]; out.push(box(x + cos(ry) * px + sin(ry) * side * .045, y + v[1], z - sin(ry) * px + cos(ry) * side * .045, v[3], v[4], .02, v[6], 'plain', 0, ry, v[10])); }
  return out;
};
// a giant gloved hand, palm down, fingers pointing +z
const bigGlove = (s, mirror = 1) => [box(0, 0, 0, 1.0 * s, .42 * s, .9 * s, GLOVE, 'cloth'), ...[-.37, -.12, .13, .38].flatMap(x => [box(x * s, .02 * s, .72 * s, .21 * s, .28 * s, .6 * s, GLOVE, 'cloth'), box(x * s, .02 * s, 1.08 * s, .19 * s, .24 * s, .16 * s, '#d8d0f0', 'cloth')]), box(.64 * s * mirror, -.04 * s, .14 * s, .3 * s, .28 * s, .62 * s, GLOVE, 'cloth', 0, .55 * mirror), box(0, 0, -.62 * s, .86 * s, .56 * s, .38 * s, CUFF, 'cloth'), box(0, 0, -.45 * s, .94 * s, .62 * s, .1 * s, '#ffd23d', 'metal'), ...[-.25, 0, .25].map(x => box(x * s, .23 * s, -.05 * s, .06 * s, .04 * s, .6 * s, '#b8b0d8'))];
function popDie(P, face) {
  thing(P, { x: 0, y: 0, z: 0, face: 0, life: 1.1 }, (R, kit) => { const j = R.joint(), k = R.joint(j); k.add(die(0, 0, 0, .62, DIE, PIP)); k.g.rotation.set(...UP[face]); veil(kit, j, hoop(10, .66, .3, .06, .06, '#ffd23d', -.42), .7); return { j, k }; }, (self, t, h) => {
    const g = P.goblin(); if (g) { self.x = g.x; self.z = g.z; self.y = g.y + 2.25; }
    h.j.rotation.set(-.55 * ease(t * 4), 0, 0); h.j.rotation.y = max(0, .35 - t) * 30; h.j.scale.setScalar(max(.001, ease(t * 8) * clamp((1.1 - t) * 6)));
  });
}
// every third trick a die decides on a little extra
function houseRule(P) {
  const S = P.state;
  S.uses = (S.uses ?? 0) + 1;
  if (S.uses % 3) return;
  const g = P.goblin(), face = 1 + (P.rng() * 6 | 0);
  popDie(P, face);
  chord(P, [523, 784, 1047], .12, 'square', .05, .05);
  if (face <= 2) { P.ctx.heal(4); P.floatText(g.x, g.y + 3, g.z, '+HP', '#7dff8a'); }
  else if (face <= 4) { P.ctx.pep(8); P.floatText(g.x, g.y + 3, g.z, '+PEP', '#3ad8ff'); }
  else { P.later(.2, () => { const p = P.goblin(); if (!p) return; P.circle(p.x, p.z, 3, { dmg: 25, knock: 14 }); P.ring(p.x, p.y, p.z, '#ffd23d', 3, .3); confetti(P, p.x, p.y + 1, p.z, 40, 7); }); }
}
function flickDie(P, atk) {
  houseRule(P);
  const d = P.kit && P.model([['#fff8ea', .58, .58, .58, 0, 0, 0], ...[[0, .3, 0], [.15, -.3, .15], [-.15, -.3, -.15]].map(([x, y, z]) => [PIP, .12, .04, .12, x, y, z, 1]), ...[[.3, .13, .13], [.3, -.13, -.13], [-.3, .13, -.13], [-.3, -.13, .13], [-.3, 0, 0]].map(([x, y, z]) => [PIP, .04, .12, .12, x, y, z, 1]), ...[[.13, .13], [-.13, -.13]].map(([x, y]) => [PIP, .12, .12, .04, x, y, .3, 1]), ...[[0, 0], [.15, .15], [-.15, -.15]].map(([x, y]) => [PIP, .12, .12, .04, x, y, -.3, 1])], 1.3);
  const x0 = atk.x + atk.dx * .8, z0 = atk.z + atk.dz * .8, life = .9;
  let last = 0;
  P.shot({ mesh: d || undefined, x: x0, z: z0, life, pierce: true, r: .6, dmg: atk.damage, knock: 9,
    path: t => ({ x: x0 + atk.dx * t * 10.5, z: z0 + atk.dz * t * 10.5, y: atk.y + .42 + abs(sin(t / life * PI * 3)) * 1.15 * (1 - t / life * .5) }),
    tick: (q, t) => {
      if (d) d.rotation.set(t * 15, t * 4, 0);
      const n = Math.floor(t / life * 3);
      if (n > last) { last = n; P.ring(q.x, atk.y, q.z, '#ffd23d', 1.3, .25); confetti(P, q.x, atk.y + .3, q.z, 10, 3); P.tone(300 + n * 150, 150, .07, 'square', .09); P.shake(.08); }
    },
    onEnd: q => { P.ring(q.x, atk.y, q.z, '#ffffff', 1.6, .3); confetti(P, q.x, atk.y + .6, q.z, 30, 6); P.tone(900, 1300, .09, 'square', .07); } });
  P.tone(1100, 500, .08, 'square', .08);
}
function cardWall(P, atk) {
  houseRule(P);
  const p = spot(atk, 2.4);
  thing(P, { x: p.x, y: atk.y, z: p.z, face: atk.face, life: 1.6 }, (R, kit) => ({
    cards: [0, 1, 2, 3, 4].map(i => { const j = R.joint(), x = (i - 2) * .86; j.position.set(x, 0, -abs(i - 2) * .16); j.add(card(0, .94, 0, .8, i % 4, 0)); veil(kit, j, [box(0, .94, 0, .98, 1.4, .14, '#ffd23d')], .2); return j; })
  }), (self, t, h) => h.cards.forEach((j, i) => { const k = ease((t - i * .03) * 9), out = ease((t - 1.35 - i * .02) * 6); j.scale.set(1, max(.001, k * (1 + sin(clamp((t - i * .03) * 5) * PI) * .25) * (1 - out)), 1); j.rotation.y = (1 - k) * 4 + out * 3; j.rotation.x = sin(t * 14 + i) * .03; }));
  P.shield({ secs: 1.5, x: p.x, z: p.z, r: 2.1 });
  P.lane(p.x - atk.dz * 2.3, p.z + atk.dx * 2.3, atk.face + PI / 2, 4.6, 1.8, { dmg: atk.damage, knock: 13, dx: atk.dx, dz: atk.dz });
  for (let i = 0; i < 5; i++) P.tone(500 + i * 130, 900 + i * 130, .05, 'square', .06, i * .03);
  P.ring(p.x, atk.y, p.z, '#ffd23d', 2.4, .3); confetti(P, p.x, atk.y + .4, p.z, 24, 5);
}
function giantSlap(P, atk) {
  houseRule(P);
  const p = spot(atk, 2.8);
  thing(P, { x: p.x, y: atk.y, z: p.z, face: atk.face, life: .8 }, (R, kit) => { const j = R.joint(), shade = R.joint(); j.add(bigGlove(2.1)); veil(kit, shade, hoop(14, 1.4, .66, .02, 2.8, '#100818', .06), .4, false); return { j, shade }; }, (self, t, h) => {
    const fall = clamp(t / .17) ** 2;
    h.j.position.set(0, 5.2 - fall * 4.75 + ease((t - .45) * 3) * 3, -.3); h.j.rotation.x = -.7 * (1 - fall);
    h.shade.scale.setScalar(.4 + fall * .6); h.shade.visible = t < .5;
    shown(h.j.g, clamp((.8 - t) * 5));
  });
  P.tone(900, 200, .16, 'triangle', .08);
  P.later(.17, () => {
    P.circle(p.x, p.z, 3.1, { dmg: atk.damage, knock: 11, st: ['shrink'] });
    P.fx.shock(p.x, atk.y + .2, p.z, '#ffffff', 3.2, .25); P.ring(p.x, atk.y, p.z, '#ffffff', 3.4, .3); P.ring(p.x, atk.y, p.z, '#c87aff', 2.4, .4); confetti(P, p.x, atk.y + .4, p.z, 45, 9);
    P.shake(.45); P.tone(110, 30, .3, 'square', .16); P.tone(2200, 300, .07, 'square', .09);
  });
}
// the three pieces that come down for a one or a two
const PIECES = [
  [box(0, .25, 0, 1.6, .5, 1.6, '#f4ecd8', 'stone'), box(0, .66, 0, 1.2, .34, 1.2, '#f4ecd8', 'stone'), box(0, 1.35, -.14, .84, 1.2, .8, '#f4ecd8', 'stone', -.14), box(0, 2.2, .12, .8, .72, 1.1, '#f4ecd8', 'stone'), box(0, 2.0, .86, .6, .46, .6, '#f4ecd8', 'stone', .35), box(-.26, 2.76, -.14, .22, .46, .26, '#f4ecd8'), box(.26, 2.76, -.14, .22, .46, .26, '#f4ecd8'), box(0, 2.2, -.52, .2, 1.3, .3, '#c8a850', 'plain', -.14), box(-.42, 2.36, .32, .05, .2, .24, '#c81a3a'), box(.42, 2.36, .32, .05, .2, .24, '#c81a3a'), box(0, .9, 0, 1.3, .14, 1.3, '#c8a850', 'metal')],
  [box(0, .25, 0, 1.7, .5, 1.7, '#3a2c5a', 'stone'), box(0, .68, 0, 1.36, .36, 1.36, '#3a2c5a', 'stone'), box(0, 1.6, 0, 1.06, 1.6, 1.06, '#3a2c5a', 'brick'), box(0, 2.6, 0, 1.6, .42, 1.6, '#3a2c5a', 'stone'), ...[[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6], [0, -.66], [0, .66], [-.66, 0], [.66, 0]].map(([x, z]) => box(x, 3.0, z, .38, .42, .38, '#4a3a70', 'stone')), box(0, .9, 0, 1.46, .14, 1.46, '#c8a850', 'metal'), box(0, 2.38, 0, 1.24, .12, 1.24, '#c8a850', 'metal'), box(0, 1.6, .54, .3, .6, .04, '#ffd23d')],
  [box(0, .25, 0, 1.6, .5, 1.6, '#f4ecd8', 'stone'), box(0, .7, 0, 1.2, .4, 1.2, '#f4ecd8', 'stone'), box(0, 1.5, 0, .76, 1.3, .76, '#f4ecd8', 'stone'), box(0, 2.3, 0, 1.06, .3, 1.06, '#c8a850', 'metal'), box(0, 2.7, 0, .74, .56, .74, '#f4ecd8', 'stone'), ...Array.from({ length: 8 }, (_, i) => box(sin(i * PI / 4) * .48, 3.16, cos(i * PI / 4) * .48, .2, .46, .2, '#c8a850', 'metal', 0, i * PI / 4)), box(0, 3.3, 0, .34, .34, .34, '#c81a3a', 'plain', 0, PI / 4), box(0, .94, 0, 1.3, .14, 1.3, '#c8a850', 'metal')]
];
const GAMEMASTER = {
  key: 'myth_gamemaster', name: "The Gamemaster's Gauntlet", line: 'New game. My rules. You first.', rar: 5, color: '#c87aff', verb: 'out-played', hold: 'plain', range: 8, sfx: [700, 1100, .07, 'square'], aura: ['#c87aff', '#ffd23d'],
  model: [[CUFF, .5, .46, .34, 0, 0, -.1], ['#ffd23d', .58, .54, .09, 0, 0, .09], [GLOVE, .74, .3, .46, 0, 0, .36], [GLOVE, .13, .2, .5, -.33, 0, .82], [GLOVE, .13, .2, .6, -.11, 0, .87], [GLOVE, .13, .2, .6, .11, 0, .87], [GLOVE, .13, .2, .46, .33, 0, .8], ['#f4f0ff', .16, .23, .16, -.33, 0, 1.12], ['#f4f0ff', .16, .23, .16, -.11, 0, 1.22], ['#f4f0ff', .16, .23, .16, .11, 0, 1.22], ['#f4f0ff', .16, .23, .16, .33, 0, 1.08], [GLOVE, .18, .18, .4, .52, -.02, .5], [DIE, .22, .22, .22, -.19, .25, .5], [DIE, .22, .22, .22, .13, .26, .5], [PIP, .09, .05, .09, -.19, .37, .5, 1], [PIP, .09, .05, .09, .13, .38, .5, 1], [PIP, .2, .06, .2, 0, .17, .2, 1], ['#3ad8ff', .3, .05, .1, 0, .24, -.1, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([box(0, 0, -.1, .48, .42, .32, CUFF, 'cloth'), box(0, 0, .09, .56, .5, .09, '#ffd23d', 'metal'), box(0, 0, -.27, .54, .48, .06, '#ffd23d', 'metal'), box(0, 0, .45, .72, .32, .58, GLOVE, 'cloth'),
      ...[-.33, -.11, .11, .33].flatMap((x, i) => { const long = i === 1 || i === 2 ? .08 : 0, lean = x * .16; return [box(x * 1.1, .02, .9 + long / 2, .16, .2, .36 + long, GLOVE, 'cloth', 0, lean), box(x * 1.34, .02, 1.15 + long, .18, .23, .18, '#f4f0ff', 'cloth', 0, lean)]; }),
      box(0, .165, .34, .05, .02, .36, '#6a5a98'), ...die(-.19, .29, .66, .26, DIE, PIP), ...die(.14, .3, .66, .26, DIE, '#241a3c')]);
    base.glow([box(0, .22, -.1, .18, .03, .18, '#3ad8ff', 'plain', 0, PI / 4), box(0, .175, .4, .22, .02, .22, PIP, 'plain', 0, PI / 4), box(0, -.175, .45, .3, .02, .3, '#ff3d6e', 'plain', 0, PI / 4)]);
    const thumb = R.joint(); thumb.position.set(.36, -.04, .36);
    thumb.add([box(.08, 0, .14, .18, .2, .38, GLOVE, 'cloth', 0, .45), box(.17, 0, .34, .15, .17, .18, '#ddd6f4', 'cloth', 0, .45)]);
    const rings = [[-.34, '#ffd23d', .4], [.3, '#3ad8ff', .5]].map(([z, c, r]) => { const j = R.joint(); j.position.z = z; j.glow(hoop(8, r, r * .45, .04, .06, c, 0, 0, 'z').filter((v, i) => i % 4 !== 3)); return j; });
    const suits = R.joint(); suits.position.z = .55;
    suits.glow([0, 1, 2, 3].flatMap(n => { const a = n * PI / 2 + PI / 4; return suit(n, sin(a) * .72, cos(a) * .72, 0, .2).map(v => (v[6] === '#241a3c' && (v[6] = '#8a7ac8'), v)); }));
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      rings[0].rotation.set(t * 2.4 + s.strike * 9, sin(t * 1.3) * .3, t); rings[1].rotation.set(sin(t * 1.7) * .3, t * 3 + s.strike * 7, -t);
      thumb.rotation.y = s.wind * .9 - s.strike * .7 + sin(t * 2) * .08;
      suits.rotation.z = t * 1.2; suits.scale.setScalar(1 + s.charge * .25 + s.strike * .45);
      R.root.rotation.x = -.95 * (1 - s.strike); R.root.scale.setScalar(1.38 + s.strike * .3 + s.wind * .15); R.root.position.set(.3 * (1 - s.strike), .08, 0);
    };
    R.done();
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'throw', windup: .14, recover: .2, cool: .46, pep: 10, damage: 70, use: flickDie },
    { style: 'cast', windup: .12, recover: .22, cool: .5, pep: 10, damage: 55, use: cardWall },
    { style: 'slam', windup: .2, recover: .32, cool: .8, pep: 16, damage: 100, use: giantSlap }
  ],
  passive(P, dt) {
    aura(P, dt, (R, kit) => {
      const cards = R.joint(), felt = R.joint();
      cards.add([0, 1, 2, 3].flatMap(n => { const a = n * PI / 2; return card(sin(a) * 1.15, .24 + (n % 2) * .12, cos(a) * 1.15, .24, n, a); }));
      veil(kit, felt, times(16, i => { const a = i / 16 * TAU; return box(sin(a) * .95, .04, cos(a) * .95, .37, .02, .37, i % 2 ? '#c87aff' : '#ffd23d', 'plain', 0, a); }), .55, false);
      return { cards, felt };
    }, (t, h, g, step) => { h.cards.rotation.y = t * 1.3; h.cards.position.y = sin(t * 2) * .1; h.felt.rotation.y = -t * .6; if (random() < step * 3) confetti(P, g.x, g.y + 1.7, g.z, 1, 1.5); });
  },
  ult: {
    name: 'New Rules', secs: 6.2, sky: ['#3a0a2a', '#9a1f4a'], tint: ['#7a1f9a', .1],
    form: kit => shape(kit, { worn: true, height: 2.9, shadow: 1.6 }, (R, kit) => {
      const hat = R.joint(R.root, 0, 1.56, 0), tie = R.joint(R.root, 0, .96, .24), tails = R.joint(R.root, 0, .66, -.22);
      hat.add([box(0, .04, 0, 1.06, .1, 1.06, '#241040', 'cloth'), box(0, .5, 0, .68, .86, .68, '#241040', 'cloth'), box(0, .93, 0, .76, .07, .76, '#3a2060', 'cloth'), box(0, .22, 0, .72, .18, .72, PIP, 'cloth')]);
      hat.glow([...card(.24, .34, -.38, .22, 0, -.3).map(v => (v[11] = 0, v)), box(0, .22, -.37, .2, .2, .04, '#ffd23d'), box(0, .22, .37, .2, .2, .04, '#ffd23d')]);
      tie.glow([box(-.16, 0, 0, .24, .2, .07, PIP), box(.16, 0, 0, .24, .2, .07, PIP), box(0, 0, .02, .11, .12, .08, '#ffd23d')]);
      tails.add([box(-.18, -.22, -.04, .3, .68, .08, CUFF, 'cloth', .22, 0, .08), box(.18, -.22, -.04, .3, .68, .08, CUFF, 'cloth', .22, 0, -.08), box(0, .14, 0, .72, .12, .1, '#ffd23d', 'metal')]);
      return { hat, tie, tails };
    }, (h, p, F) => { const t = F.t; h.hat.position.y = 1.56 + max(0, 1 - t * 2.6) * 2.5 + abs(sin(p.phase)) * .05 * p.run; h.hat.rotation.z = sin(t * 3) * .07; h.tie.scale.setScalar(max(.001, ease(t * 3)) * 1.1); h.tails.rotation.x = p.run * .7 + sin(t * 4) * .08; }),
    use(P, atk) {
      const F = made, S = P.state, y = atk.y, cx = atk.x, cz = atk.z, face = atk.face;
      const roll = 1 + (P.rng() * 6 | 0);
      S.ulting = 6.2;
      // the floor becomes a board, square by square
      thing(P, { x: cx, y, z: cz, face, life: 6.6 }, (R, kit) => ({
        rings: [0, 1, 2, 3, 4, 5].map(k => {
          const j = R.joint(), list = [];
          for (let i = -6; i <= 5; i++) for (let n = -5; n <= 7; n++) { const x = (i + .5) * 1.5, z = n * 1.5; if (Math.floor(hypot(x, z - 1.5) / 2) === k || (k === 5 && hypot(x, z - 1.5) >= 12)) list.push(box(x, .02, z, 1.46, .05, 1.46, (i + n) & 1 ? '#f4ecd8' : '#1c1030')); }
          j.add(list); j.visible = false;
          return j;
        })
      }), (self, t, h) => h.rings.forEach((j, k) => { const q = t - k * .09 - .05, out = ease((t - 6.1 - (5 - k) * .05) * 5); j.visible = q > 0 && out < 1; j.position.y = -(1 - ease(q * 6)) * .1 + sin(clamp(q * 5) * PI) * .5; j.scale.set(1 - out, 1, 1 - out); }));
      // curtains down both sides and across the back
      thing(P, { x: cx, y, z: cz, face, life: 6.6 }, (R, kit) => {
        const sides = [R.joint(), R.joint()], back = R.joint();
        sides.forEach((j, n) => { const s = n ? 1 : -1; for (let i = 0; i < 12; i++) { const z = -4 + i * 1.3; j.add([box(s * (10 + (i % 2) * .4), 1.7, z, .5, 3.4, 1.2, i % 2 ? '#a81438' : '#c81a3a', 'cloth')]); j.glow([box(s * (9.7 + (i % 2) * .4), .2, z, .1, .14, 1.2, '#ffd23d'), box(s * 9.6, 3.3 - (i % 2) * .3, z, .2, .4, 1.25, '#ffd23d')]); } });
        for (let i = -7; i <= 7; i++) { back.add([box(i * 1.4, 1.5, 11.6 + (abs(i) % 2) * .4, 1.3, 3.0, .5, i % 2 ? '#a81438' : '#c81a3a', 'cloth')]); back.glow([box(i * 1.4, 2.9 - (abs(i) % 2) * .3, 11.2, 1.36, .4, .2, '#ffd23d'), box(i * 1.4, .2, 11.4, 1.3, .12, .1, '#ffd23d')]); }
        return { sides, back };
      }, (self, t, h) => { const k = ease(t * 1.8) * (1 - ease((t - 6) * 2)); h.sides.forEach((j, n) => j.position.x = (n ? 1 : -1) * (1 - k) * 8); h.back.scale.y = max(.001, k); });
      // two enormous gloves keep the table
      for (const s of [-1, 1]) thing(P, { x: cx, y, z: cz, face, life: 6.3 }, (R, kit) => { const j = R.joint(); j.add(bigGlove(1.5, -s)); veil(kit, j, hoop(12, 1.0, .5, .1, .08, '#c87aff', 0, -.9, 'z'), .6); return { j }; }, (self, t, h) => {
        const g = P.goblin(), clap = max(0, sin((t - .2) * PI / .9)) ** 8 * (t > 2 ? 1 : 0), k = ease((t - .15) * 3) * clamp((6.2 - t) * 2);
        if (g) { self.x = g.x; self.z = g.z; self.y = g.y; }
        h.j.position.set(s * (4.6 - clap * 2.2), 1.9 + sin(t * 3 + s) * .3, 2.6 + sin(t * 1.7 + s) * .5);
        h.j.rotation.set(-.3 + sin(t * 2.4 + s) * .15, -s * .45, s * (.5 + sin(t * 4) * .12));
        shown(h.j.g, k);
      });
      // the die that decides it
      const land = spot(atk, 4.6);
      const dieT = thing(P, { x: land.x, y, z: land.z, face, life: 2.6 }, (R, kit) => { const j = R.joint(), k = R.joint(j), ring = R.joint(); k.add(die(0, 0, 0, 2.2, DIE, PIP)); veil(kit, ring, hoop(20, 2.3, .74, .08, .2, '#ffd23d', .1), .85); return { j, k, ring }; }, (self, t, h) => {
        const u = clamp((t - .1) / 1.1), rest = UP[roll];
        h.j.position.set((1 - u) * -3.5, 1.15 + abs(sin(u * PI * 2.5 + PI / 2)) * (1 - u) * 4.2, (1 - u) * -1.5);
        h.k.g.rotation.set(rest[0] + (1 - ease(u)) * 13, (1 - ease(u)) * 7, rest[2] + (1 - ease(u)) * 9);
        h.j.rotation.x = -.5 * ease((t - 1.1) * 4);
        h.ring.visible = t > 1.2; h.ring.scale.setScalar(.5 + ease((t - 1.2) * 4) * .6);
        shown(h.j.g, 1 - ease((t - 2.2) * 3));
      });
      const names = ['CHECKMATE', 'CHECKMATE', '52 PICK UP', '52 PICK UP', 'SMALL PRINT', 'SMALL PRINT'];
      const events = [
        [.02, () => { P.flash('#e0a0ff'); P.ring(cx, y, cz, '#c87aff', 11, .8); confetti(P, cx, y + 2, cz, 80, 10); chord(P, [262, 330, 392, 523], .5, 'square', .06, .08); }],
        [.2, () => { for (let i = 0; i < 9; i++) P.tone(200 + (i * 137) % 500, 100, .05, 'square', .08, i * .1); }],
        [1.3, () => {
          P.ctx.banner ? P.ctx.banner(roll + '  ' + names[roll - 1], '#ffd23d') : P.floatText(land.x, y + 3.6, land.z, roll + '  ' + names[roll - 1], '#ffd23d');
          P.circle(land.x, land.z, 3, { dmg: 20, knock: 14 }); P.ring(land.x, y, land.z, '#ffd23d', 4, .4); confetti(P, land.x, y + 1, land.z, 60, 9); P.shake(.35); chord(P, [523, 659, 784, 1047], .4, 'square', .07, .04);
        }]
      ];
      if (roll <= 2) for (let n = 0; n < 3; n++) events.push([2.1 + n * 1.15, () => {
        const g = P.goblin(), p = spot({ ...atk, x: g.x, z: g.z }, 4.5, [-3.4, 3.4, 0][n]);
        thing(P, { x: p.x, y, z: p.z, face: face + PI, life: 2.0 }, (R, kit) => { const j = R.joint(), shade = R.joint(); j.add(PIECES[n]); veil(kit, shade, hoop(14, 1.2, .6, .02, 2.4, '#08040f', .08), .45, false); return { j, shade }; }, (self, t, h) => {
          const fall = clamp(t / .42) ** 2;
          h.j.position.y = 8 * (1 - fall) + sin(clamp((t - .42) * 4) * PI) * .35; h.j.rotation.z = (1 - fall) * .3 * (n - 1);
          h.shade.visible = t < .42; h.shade.scale.setScalar(.3 + fall * .7);
          self.root.scale.set(1.15, max(.001, 1.15 * (1 - ease((t - 1.65) * 3))), 1.15);
        });
        P.tone(1200, 200, .42, 'triangle', .07);
        P.later(.42, () => {
          P.circle(p.x, p.z, 10, { dmg: 160, knock: 17, st: ['launch'] });
          P.fx.shock(p.x, y + .2, p.z, '#4a2a7a', 2.6, .25); for (const r of [2.5, 5, 9]) P.ring(p.x, y, p.z, r > 4 ? '#c87aff' : '#ffffff', r, .5); P.fx.scorch(p.x, y, p.z, 2.4, '#c87aff', 1.4); confetti(P, p.x, y + .4, p.z, 70, 10);
          P.shake(.7); P.tone(80, 24, .7, 'square', .17); P.tone(500, 40, .3, 'sawtooth', .1);
        });
      }]);
      else if (roll <= 4) {
        events.push([1.7, () => thing(P, { x: cx, y, z: cz, face, life: 4.4 }, (R, kit) => ({
          coils: [0, 1, 2, 3].map(k => { const j = R.joint(), r = 1.9 + k * 1.3, n = 5 + k * 2; j.add(Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return card(sin(a) * r, .7 + k * .5 + (i % 3) * .28, cos(a) * r, .62, (i + k) % 4, a); }).flat()); return j; })
        }), (self, t, h) => { const g = P.goblin(); if (g) { self.x = g.x; self.z = g.z; } h.coils.forEach((j, k) => { j.rotation.y = t * (5.2 - k * .8); j.position.y = sin(t * 4 + k) * .25; j.scale.setScalar(max(.001, ease((t - k * .1) * 2.5) * (1 - ease((t - 3.9) * 3)))); }); })]);
        for (let n = 0; n < 8; n++) events.push([1.95 + n * .48, () => {
          const g = P.goblin();
          P.circle(g.x, g.z, 10, { dmg: 60, knock: n % 2 ? -8 : 6, st: ['bleed'] });
          for (const f of around(P, g.x, g.z, 10)) { P.fx.sparks(f.x, (f.y ?? 0) + 1, f.z, ['#ffffff', PIP, '#ffd23d'], 9, 9, 3); }
          confetti(P, g.x + (random() - .5) * 8, y + 1.2, g.z + (random() - .5) * 8, 14, 5); P.tone(700 + n * 90, 400 + n * 90, .08, 'square', .08); P.shake(.14);
        }]);
      } else {
        events.push([1.7, () => { const g = P.goblin(); P.circle(g.x, g.z, 13, { dmg: 0, knock: 0, st: ['shrink', 'mark'] }); P.ring(g.x, y, g.z, '#c87aff', 10, .7); P.tone(1800, 150, .7, 'sine', .12); }]);
        for (let n = 0; n < 6; n++) events.push([2.3 + n * .6, () => {
          const g = P.goblin();
          for (const f of around(P, g.x, g.z, 13)) {
            const fy = f.y ?? y;
            P.hit(f, 80, { knock: 4 });
            thing(P, { x: f.x, y: fy + 2.1, z: f.z, face, life: .5 }, (R, kit) => { const j = R.joint(); j.glow(suit((n + 1) % 4, 0, 0, 0, 1.3).map(v => (v[6] === '#241a3c' && (v[6] = '#c87aff'), v))); veil(kit, j, hoop(10, .9, .4, .08, .06, '#ffd23d', 0, 0, 'z'), .7); return { j }; }, (self, t, h) => { self.y = fy + 2.1 - ease(t * 4) * .9; h.j.rotation.y = t * 9; h.j.scale.setScalar(max(.001, ease(t * 9) * clamp((.5 - t) * 6))); });
            confetti(P, f.x, fy + 1, f.z, 16, 6); P.ring(f.x, fy, f.z, '#ffd23d', 1.3, .2);
          }
          P.tone(400 + n * 140, 800 + n * 140, .12, 'square', .09); P.shake(.2);
        }]);
      }
      return script(6.2, events, t => F.t = t);
    }
  }
};

/* ================================================================ Encore, the Last Loud Guitar */
const BEAT = .6, NEON = '#ff2a9a', CYAN = '#2ae8ff', LIME2 = '#c8ff3a', CHROME = '#e8f4ff';
const onBeat = (P, atk) => { const q = (((P.state.clock ?? 0) - (atk.move.windup ?? 0)) % BEAT + BEAT) % BEAT; return q < .13 || q > BEAT - .13; };
// the reward for keeping time
function beat(P, atk) {
  if (!onBeat(P, atk)) return 1;
  P.floatText(atk.x, atk.y + 2.3, atk.z, 'ON BEAT!', LIME2); P.ring(atk.x, atk.y, atk.z, LIME2, 2, .25); P.tone(1568, 1560, .09, 'square', .07); P.tone(70, 40, .15, 'sine', .14);
  return 1.5;
}
const note = (c, s = 1) => [[c, .24 * s, .18 * s, .16 * s, 0, 0, 0, 1], [c, .06 * s, .56 * s, .06 * s, .1 * s, .26 * s, 0, 1], [c, .22 * s, .1 * s, .06 * s, .2 * s, .5 * s, 0, 1], ['#ffffff', .08 * s, .06 * s, .18 * s, -.02 * s, .02 * s, 0, 1]];
function powerChord(P, atk) {
  const m = beat(P, atk);
  P.cone(atk.x, atk.z, atk.face, 4.7, .8, { dmg: atk.damage * m, knock: 13 });
  for (let n = 0; n < 4; n++) thing(P, { x: atk.x, y: atk.y + .5, z: atk.z, face: atk.face, life: .42 + n * .06 }, (R, kit) => {
    const j = R.joint(), c = [NEON, CYAN, LIME2, NEON][n];
    j.glow(Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * .19; return box(sin(a), 0, cos(a), .2, .07, .05, c, 'plain', 0, a); }));
    veil(kit, j, Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * .19; return box(sin(a) * .97, 0, cos(a) * .97, .22, .42, .03, c, 'plain', 0, a); }), .45);
    return { j };
  }, (self, t, h) => { const u = t - n * .06, k = .5 + ease(u / .34) * 4.3; h.j.visible = u > 0 && u < .36; h.j.scale.set(k, 1 + u * 3, k); });
  for (let i = 0; i < 6; i++) P.emit(atk.x + atk.dx * (1 + i * .6), atk.y + 1, atk.z + atk.dz * (1 + i * .6), [NEON, CYAN, LIME2], { n: 3, speed: 2.4, up: 2, g: 1, life: .5, size: .13 });
  for (const f of [165, 247, 330, 494]) P.tone(f, f * .97, .42, 'sawtooth', .06);
  P.shake(.14);
}
function windmill(P, atk) {
  const m = beat(P, atk);
  P.circle(atk.x, atk.z, 2.8, { dmg: atk.damage * m, knock: 15 });
  const giant = [box(0, 0, 1.0, .1, .12, 2.0, '#5a2a10'), box(0, -.2, 2.5, .2, 1.1, 1.0, NEON), box(0, -.75, 2.8, .18, .4, .7, NEON), box(0, .35, 2.3, .18, .3, .6, CYAN), box(0, -1.0, 2.8, .12, .1, .7, CHROME), box(0, -.2, 3.04, .14, 1.2, .1, CHROME)];
  thing(P, { x: atk.x, y: atk.y + 1.0, z: atk.z, face: atk.face, life: .36 }, (R, kit) => {
    const j = R.joint(), trail = R.joint();
    j.add(giant);
    veil(kit, trail, Array.from({ length: 12 }, (_, i) => { const a = i * .34; return box(0, sin(a) * 2.6, cos(a) * 2.6, .09, .1, .85, i % 2 ? NEON : CYAN, 'plain', -a - PI / 2); }), .65);
    return { j, trail };
  }, (self, t, h) => { const a = -2.4 + ease(t / .24) * 8.3; h.j.rotation.x = -a; h.trail.rotation.x = -a + .2; self.root.scale.setScalar(clamp((.36 - t) * 9, .001, 1)); });
  P.later(.14, () => {
    const g = P.goblin();
    if (!g) return;
    const p = spot({ ...atk, x: g.x, z: g.z }, 1.6);
    P.ring(g.x, g.y, g.z, NEON, 2.9, .3); P.ring(g.x, g.y, g.z, CYAN, 2.0, .4); P.fx.shock(p.x, g.y + .2, p.z, NEON, 2, .25); P.fx.sparks(p.x, g.y + .3, p.z, [NEON, CYAN, '#ffffff'], 40, 10, 6, .4, .1); P.shake(.3);
    P.tone(98, 40, .3, 'square', .15); P.tone(330, 110, .25, 'sawtooth', .09);
  });
}
function fiveNotes(P, atk) {
  const m = beat(P, atk), scale = [392, 494, 587, 659, 784];
  for (let i = 0; i < 5; i++) P.later(i * .05, () => {
    const g = P.goblin();
    if (!g) return;
    const c = [NEON, CYAN, LIME2, '#ffd23d', '#c87aff'][i], mesh = P.kit && P.model(note(c, 1.5));
    P.shot({ mesh: mesh || undefined, face: atk.face + (i - 2) * .32, speed: 10, life: 1.3, home: true, homeRange: 9, turn: 10, over: true, dmg: atk.damage * m, r: .45, y: atk.y + 1,
      tick: (q, t) => { if (mesh) mesh.rotation.z = sin(t * 14 + i) * .4; P.emit(q.x, q.y, q.z, c, { n: 1, speed: .2, up: .2, g: 0, life: .3, size: .14 }); },
      onHit: f => P.ring(f.x, f.y ?? 0, f.z, c, 1.1, .2) });
    P.tone(scale[i], scale[i], .18, 'square', .07);
  });
}
const ENCORE = {
  key: 'myth_encore', name: 'Encore, the Last Loud Guitar', line: 'One more song. Nobody is allowed to leave.', rar: 5, color: NEON, verb: 'rocked', hold: 'staff', range: 4.5, sfx: [196, 185, .2, 'sawtooth'], aura: [NEON, CYAN],
  model: [['#5a2a10', .1, .14, 1.3, 0, 0, .42], ['#2a1830', .1, .24, .34, 0, 0, -.36], [CHROME, .16, .07, .07, 0, .15, -.44], [CHROME, .16, .07, .07, 0, -.15, -.3], [NEON, .17, .7, .56, 0, -.14, 1.34], [NEON, .15, .34, .34, 0, -.46, 1.62], [NEON, .15, .26, .34, 0, .24, 1.2], [CHROME, .11, .1, .62, 0, -.66, 1.6, 1], [CHROME, .12, .62, .09, 0, -.3, 1.82, 1], [CYAN, .19, .06, .56, 0, .14, 1.36, 1], ['#14101c', .2, .24, .1, 0, -.06, 1.24], ['#14101c', .2, .24, .1, 0, -.06, 1.5], [CHROME, .2, .05, 1.5, 0, 0, .62, 1], [LIME2, .2, .12, .12, 0, -.32, 1.22, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([box(0, 0, .42, .09, .14, 1.36, '#5a2a10', 'wood'), box(0, 0, -.36, .1, .22, .32, '#2a1830', 'wood'), ...[-.44, -.32].flatMap(z => [box(0, .16, z, .06, .1, .06, CHROME, 'metal'), box(0, -.16, z + .05, .06, .1, .06, CHROME, 'metal')]),
      box(0, -.13, 1.38, .16, .76, .66, '#c8146e'), box(0, -.54, 1.68, .15, .36, .44, '#c8146e'), box(0, -.66, 1.34, .14, .18, .32, '#c8146e'), box(0, .3, 1.17, .14, .28, .36, '#c8146e'), box(0, .46, 1.0, .12, .14, .22, '#c8146e'), box(0, .2, 1.72, .14, .2, .22, '#c8146e'),
      box(0, -.06, 1.24, .19, .24, .1, '#14101c', 'metal'), box(0, -.06, 1.48, .19, .24, .1, '#14101c', 'metal'), ...[0, 1, 2].map(i => box(0, -.34 - i * .07, 1.18 - i * .04, .2, .08, .08, CHROME, 'metal'))]);
    base.glow([box(0, -.77, 1.66, .11, .09, .66, CHROME), box(0, -.36, 1.93, .12, .76, .08, CHROME), box(0, -.72, 1.98, .1, .1, .16, '#ffffff'), ...times(6, i => box(0, .075, .06 + i * .18, .1, .015, .035, CHROME))]);
    const strings = R.joint();
    strings.glow([...[-1, 1].flatMap(s => [-.045, 0, .045].map(y => box(s * .098, y - .02, .66, .014, .016, 1.78, y ? CHROME : '#ffffff')))]);
    const amp = R.joint(); amp.position.set(0, -.34, -.14);
    amp.add([box(0, 0, 0, .34, .36, .3, '#1c1428', 'cloth'), box(0, .2, 0, .36, .05, .32, CHROME, 'metal')]);
    amp.glow([...[-1, 1].flatMap(s => [box(s * .178, -.02, 0, .014, .24, .22, NEON), box(s * .188, -.02, 0, .01, .12, .11, '#14101c'), box(s * .196, -.02, 0, .008, .05, .05, CHROME)]), box(0, -.02, -.155, .22, .22, .014, CYAN), box(0, -.02, -.165, .1, .1, .01, '#14101c')]);
    const neon = [NEON, CYAN].map((c, n) => { const j = R.joint(); j.glow([...[-1, 1].flatMap(s => [box(s * .09, .12 - n * .5, 1.38, .02, .05, .5, c), box(s * .09, -.2, 1.1 + n * .56, .02, .5, .045, c)])]); veil(kit, j, [box(0, -.84 - n * .08, 1.66, .1, .05, .6, c), box(0, .63 + n * .08, 1.1, .1, .05, .4, c)], .8); return j; });
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      const hum = sin(t * 57) * (.006 + s.strike * .03 + s.charge * .006), thump = max(0, sin(t * PI * 2 / BEAT)) ** 6;
      strings.position.set(hum, sin(t * 71) * (.003 + s.strike * .02), 0);
      amp.scale.setScalar(1 + thump * .18 + s.strike * .25);
      const which = Math.floor(t / BEAT) & 1; neon[0].visible = !which; neon[1].visible = !!which;
      R.root.rotation.z = -1.4 * (1 - s.strike); R.root.scale.setScalar(1 + s.strike * .2 + thump * .035);
    };
    R.done();
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'slash', windup: .1, recover: .2, cool: BEAT, pep: 10, damage: 65, use: powerChord },
    { style: 'spin', windup: .12, recover: .22, cool: BEAT, pep: 10, damage: 100, use: windmill },
    { style: 'thrust', windup: .12, recover: .28, cool: BEAT * 2, pep: 16, damage: 22, use: fiveNotes }
  ],
  // a ring closes on every beat
  passive(P, dt) {
    aura(P, dt, (R, kit) => {
      const home = R.joint(), pulse = R.joint(), hit = R.joint(), notes = R.joint();
      home.glow(hoop(16, .9, .22, .03, .06, CHROME, .05));
      veil(kit, pulse, hoop(18, .9, .34, .04, .11, NEON, .06), .85);
      veil(kit, hit, hoop(16, 1.0, .42, .08, .2, LIME2, .07), .7);
      for (let i = 0; i < 3; i++) { const a = i * TAU / 3; notes.glow(note([NEON, CYAN, LIME2][i], .6).map(v => box(sin(a) * .95 + v[4], 1.0 + v[5] + i * .2, cos(a) * .95 + v[6], v[1], v[2], v[3], v[0]))); }
      return { home, pulse, hit, notes };
    }, (t, h) => {
      const q = t % BEAT / BEAT;
      h.pulse.scale.set(1.85 - q * .85, 1, 1.85 - q * .85);
      h.hit.visible = q < .2 || q > .82; h.notes.rotation.y = t * 1.6; h.notes.position.y = abs(sin(t * PI / BEAT)) * .18;
    });
  },
  ult: {
    name: 'Encore', secs: 6.2, sky: ['#06000c', '#1a0430'], tint: ['#0a0018', .34],
    form: kit => shape(kit, { worn: true, height: 2.8, shadow: 1.6 }, (R, kit) => {
      const hair = R.joint(R.root, 0, 1.56, 0), shades = R.joint(R.root, 0, 1.18, .3), cape = R.joint(R.root, 0, 1.0, -.24);
      for (let i = 0; i < 7; i++) { const z = .24 - i * .11, h = .95 - abs(i - 2) * .11, c = [NEON, '#ff5a3a', '#ffd23d', LIME2, CYAN, '#8a6aff', NEON][i]; hair.add([box(0, h * .42, z - i * .012, .2, h, .13, c, 'fur', -i * .09)]); hair.glow([box(0, h * .88, z - i * .06, .14, .2, .09, c, 'plain', -i * .09)]); }
      hair.add([box(-.24, .02, -.1, .16, .34, .4, NEON, 'fur', 0, 0, .5), box(.24, .02, -.1, .16, .34, .4, CYAN, 'fur', 0, 0, -.5), box(0, -.2, -.3, .62, .5, .16, '#8a1a6a', 'fur')]);
      for (const s of [-1, 1]) shades.glow([...[0, 1, 2, 3, 4].map(k => { const a = k / 5 * TAU; return box(s * .19 + sin(a) * .1, cos(a) * .1, 0, .09, .19, .05, '#ffd23d', 'plain', 0, 0, -a); }), box(s * .19, 0, .03, .17, .15, .04, '#14101c'), box(s * .22, .04, .056, .05, .04, .01, '#ffffff')]);
      shades.glow([box(0, .02, 0, .12, .05, .04, '#ffd23d')]);
      cape.add([box(0, -.32, -.08, .82, .74, .08, '#14101c', 'cloth', .24), box(0, .06, 0, .74, .14, .14, '#14101c', 'cloth')]);
      cape.glow(times(6, i => box((i % 3 - 1) * .24, -.2 - (i > 2 ? .28 : 0), -.13 - (i > 2 ? .07 : 0), .07, .07, .04, CHROME)));
      return { hair, shades, cape };
    }, (h, p, F) => { const t = F.t, k = ease(t * 3), bang = max(0, sin((t - .4) * TAU / .65)) ** 3; h.hair.scale.set(1 + bang * .12, max(.001, k * (1 + bang * .22)), 1); h.hair.rotation.x = bang * .3; h.shades.scale.setScalar(max(.001, k * 1.25)); h.cape.rotation.x = p.run * .8 + bang * .25; }),
    use(P, atk) {
      const F = made, S = P.state, y = atk.y, cx = atk.x, cz = atk.z, face = atk.face;
      S.ulting = 6.2;
      // the stacks, the crowd and the lamps
      thing(P, { x: cx, y, z: cz, face, life: 6.5 }, (R, kit) => {
        const stacks = R.joint(), crowd = [R.joint(), R.joint()], cones = [R.joint(), R.joint()];
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) for (let n = 0; n < 2; n++) {
          const x = s * (6.3 + n * 1.3), yy = .65 + i * 1.3 - n * .2, z = 4.5 + n * 1.0, c = [NEON, CYAN, LIME2][(i + n) % 3];
          if (n && i === 2) continue;
          stacks.add([box(x, yy, z, 1.24, 1.24, .9, '#1a1226', 'cloth')]);
          stacks.glow([...hoop(8, .4, .34, .1, .04, c, yy, z - .47, 'z').map(v => (v[0] += x, v)), box(x, yy, z - .48, .26, .26, .05, CHROME), box(x, yy + .66, z, 1.26, .07, .92, c)]);
        }
        const heads = [];
        for (let i = -7; i <= 7; i++) heads.push([i * .95, 9.4 + (i & 1) * .9]);
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) heads.push([s * (8.4 + (i & 1) * .8), -2 + i * 1.7]);
        heads.forEach(([x, z], i) => { const j = crowd[i & 1]; j.add(figure(x, 0, z, 1.0, '#0c0616', '#140a22', '#0c0616', '#0c0616')); if (i % 3 === 0) j.glow([bar([x + .4, .8, z], [x + .55, 1.85, z], .09, '#1c1030'), box(x + .56, 1.98, z, .11, .26, .11, [NEON, CYAN, LIME2, '#ffd23d'][i % 4])]); });
        return { stacks, crowd, cones };
      }, (self, t, h) => {
        const up = ease(t * 1.6) * (1 - ease((t - 5.9) * 2));
        h.stacks.scale.y = max(.001, up); h.crowd.forEach((j, i) => j.position.y = -1.6 * (1 - up) + max(0, sin((t - .4) * TAU / 1.3 + i * PI)) * .4);
      });
      [[NEON, -3.6, 2.2], [CYAN, 3.6, 2.2], [LIME2, 0, 6.4]].forEach(([c, x, z], i) => thing(P, { x: cx, y, z: cz, face, life: 6.3 }, (R, kit) => {
        const lamp = R.joint(), pool = R.joint();
        veil(kit, lamp, [0, 1, 2, 3, 4].map(k => box(0, 4.7 - k * 1.05, 0, .3 + k * .3, 1.06, .3 + k * .3, c, 'plain', 0, PI / 4)), .14);
        lamp.glow([box(0, 5.35, 0, .6, .4, .6, '#1a1226'), box(0, 5.1, 0, .4, .12, .4, c)]);
        veil(kit, pool, hoop(12, .66, .4, .02, 1.3, c, .07 + i * .01), .42);
        return { lamp, pool };
      }, (self, t, h) => {
        const px = x + sin(t * 2.2 + i * 2.1) * 2.0, pz = z + cos(t * 1.7 + i) * 1.6, k = ease((t - .1 - i * .15) * 3) * clamp((6.2 - t) * 2);
        h.lamp.position.set(px, 0, pz); h.pool.position.set(px, 0, pz); shown(h.lamp.g, k); shown(h.pool.g, k);
      }));
      const beats = n => () => {
        const g = P.goblin(), c = [NEON, CYAN, LIME2, '#ffd23d'][n % 4], side = n % 2 ? 1 : -1;
        for (const f of around(P, g.x, g.z, 14)) {
          P.hit(f, 55, { knock: 9, dx: atk.dz * side, dz: -atk.dx * side, st: ['stun', 'root'] });
          P.ring(f.x, f.y ?? y, f.z, c, 1.5, .4);
          P.emit(f.x, (f.y ?? y) + 1.8, f.z, [c, '#ffffff'], { n: 6, speed: 1.4, up: 3, g: 3, life: .7, size: .15 });
        }
        thing(P, { x: g.x, y: y + .09, z: g.z, face, life: .6 }, (R, kit) => { const j = R.joint(); veil(kit, j, hoop(28, 1, .235, .02, .26, c, 0), .7); j.glow(hoop(8, 1.12, .12, .02, .05, '#ffffff')); return { j }; }, (self, t, h) => { const k = 1 + ease(t / .55) * 9; h.j.scale.set(k, 1, k); self.root.visible = t < .55; });
        const root = [110, 110, 147, 98, 110, 165, 147, 220][n];
        P.tone(120, 36, .24, 'sine', .2); for (const m of [1, 1.5, 2]) P.tone(root * m, root * m * .98, .5, 'sawtooth', .06); P.tone(3000, 2000, .04, 'square', .04, .32);
        P.shake(.2);
      };
      return script(6.2, [
        [.02, () => { P.circle(cx, cz, 4, { dmg: 15, knock: 14 }); for (let i = 0; i < 4; i++) P.tone(1500, 900, .05, 'square', .08, i * .09); P.ring(cx, y, cz, NEON, 11, .7); }],
        ...[0, 1, 2, 3, 4, 5, 6, 7].map(n => [.4 + n * .65, beats(n)]),
        [5.6, () => { const g = P.goblin(); confetti(P, g.x, y + 3, g.z, 90, 12); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; P.fx.pillar(g.x + sin(a) * 5, y, g.z + cos(a) * 5, i % 2 ? NEON : CYAN, .5, 8, .5); confetti(P, g.x + sin(a) * 5, y + 2, g.z + cos(a) * 5, 20, 6); } chord(P, [110, 165, 220, 330, 440], 1.0, 'sawtooth', .06); P.shake(.4); }]
      ], (t, dt) => { F.t = t; const g = P.goblin(); if (random() < dt * 24) confetti(P, g.x + (random() - .5) * 12, y + 3.5, g.z + (random() - .5) * 12, 1, .8); });
    }
  }
};

/* ================================================================ Moonfall, the Moon on a Chain */
const MOON = '#c4d0f4', CRATER = '#454e88', SILVER = '#8c98bc', FROST = '#6ac0ff', LIT = '#e4ecff';
const frost = (P, x, y, z, n, speed = 3) => P.emit(x, y, z, [FROST, '#ffffff', MOON], { n, speed, up: 2.5, g: 2, life: .8, size: .13 });
// a moon of radius r as a shell of cubes, with craters
const moonBoxes = (r, s) => {
  const pits = [[.2, .5, -.84, .9], [-.75, .15, -.64, .93], [.82, -.3, -.48, .93], [-.2, -.66, -.72, .94], [.4, .86, .3, .92], [-.6, .7, .38, .94], [.9, .3, .3, .93], [-.3, -.2, .93, .9]];
  return ball(r, s, (x, y, z, i, j, k) => { for (const [a, b, c, t] of pits) { const d = x * a + y * b + z * c; if (d > t + .025) return CRATER; if (d > t - .03) return LIT; } const sun = y * .7 - x * .55 + ((i * 7 + j * 3 + k * 5) % 5 === 0 ? -.3 : 0); return sun > .4 ? '#fff2c8' : sun > -.2 ? '#c0ccf4' : '#8290c8'; });
};
const chainTo = (a, b, n, w = .09) => Array.from({ length: n }, (_, i) => { const u = (i + .5) / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u - sin(u * PI) * .25, z = a[2] + (b[2] - a[2]) * u, flat = i % 2; return box(x, y, z, flat ? w * 1.7 : w * .7, flat ? w * .7 : w * 1.7, w * 2.2, SILVER, 'metal', 0, atan2(b[0] - a[0], b[2] - a[2])); });
// the moon out on its chain, wherever tick puts it
function chained(P, atk, life, r, where) {
  thing(P, { x: atk.x, y: atk.y, z: atk.z, face: 0, life }, (R, kit) => {
    const head = R.joint(), links = R.joint(), chain = R.joint(links);
    head.glow(moonBoxes(r, r * .34)); veil(kit, head, hoop(16, r * 1.35, r * .5, .05, .05, FROST, 0, 0, 'z'), .5);
    chain.add(Array.from({ length: 12 }, (_, i) => box(0, 0, (i + .5) / 12, i % 2 ? .2 : .08, i % 2 ? .08 : .2, .1, SILVER, 'metal')));
    return { head, links, chain };
  }, (self, t, h) => {
    const g = P.goblin();
    if (!g) return false;
    const [x, y, z] = where(t, g);
    self.x = g.x; self.z = g.z; self.y = g.y;
    const dx = x - g.x, dy = y - (g.y + .8), dz = z - g.z, flat = hypot(dx, dz);
    h.head.position.set(dx, y - g.y, dz); h.head.rotation.set(t * 9, t * 7, 0);
    h.links.position.set(0, .8, 0); h.links.rotation.order = 'YXZ'; h.links.rotation.set(-atan2(dy, flat), atan2(dx, dz), 0); h.chain.scale.z = max(.01, hypot(flat, dy));
    frost(P, x, y, z, 1, 1);
  });
}
function moonCircle(P, atk) {
  const R = 2.5, T = .34;
  P.circle(atk.x, atk.z, 3.3, { dmg: atk.damage, knock: 12, st: ['chill'] });
  chained(P, atk, T, .55, (t, g) => { const a = atk.face - 2.2 + ease(t / T) * TAU * 1.1; return [g.x + sin(a) * R, g.y + .85, g.z + cos(a) * R]; });
  sweep(P, atk, hoop(24, 2.9, .5, .05, .5, '#3a5ac8').slice(12), { from: -2.2, to: -2.2 + TAU * 1.1, secs: .34, hold: .08, opacity: .55, edge: hoop(24, 3.15, .42, .05, .07, LIT).slice(16) });
  P.ring(atk.x, atk.y, atk.z, FROST, 3.3, .35);
  for (let i = 0; i < 8; i++) frost(P, atk.x + sin(i * PI / 4) * 2.6, atk.y + .4, atk.z + cos(i * PI / 4) * 2.6, 4, 2);
  P.tone(200, 500, .28, 'triangle', .09); P.tone(90, 60, .3, 'sine', .12); P.shake(.12);
}
function moonFling(P, atk) {
  const T = .7, len = 7;
  chained(P, atk, T, .6, (t, g) => { const d = .8 + sin(clamp(t / T) * PI) * (len - .8); return [g.x + atk.dx * d, g.y + .95, g.z + atk.dz * d]; });
  const x0 = atk.x, z0 = atk.z;
  P.shot({ mesh: false, life: T, over: true, pierce: true, r: 1.0, dmg: atk.damage, knock: -16, y: atk.y + .9,
    path: t => { const d = .8 + sin(clamp(t / T) * PI) * (len - .8), g = P.goblin(); return { x: (g?.x ?? x0) + atk.dx * d, z: (g?.z ?? z0) + atk.dz * d, y: atk.y + .9 }; },
    onHit: f => { P.ring(f.x, f.y ?? 0, f.z, FROST, 1.2, .25); frost(P, f.x, (f.y ?? 0) + 1, f.z, 8, 4); P.tone(140, 60, .12, 'square', .09); } });
  P.later(T * .5, () => { const p = spot(atk, len); P.fx.shock(p.x, atk.y + .9, p.z, '#2a4a9a', 1.4, .22); frost(P, p.x, atk.y + .9, p.z, 20, 5); P.tone(1000, 200, .3, 'sine', .09); });
  P.tone(150, 900, .35, 'sawtooth', .07);
}
function moonSlam(P, atk) {
  P.ctx.hop(3.6); P.ctx.lunge(atk.dx * 20, atk.dz * 20);
  P.tone(300, 1200, .28, 'sine', .09);
  const p = spot(atk, 3);
  thing(P, { x: p.x, y: atk.y, z: p.z, face: atk.face, life: .85 }, (R, kit) => {
    const m = R.joint(), shade = R.joint(), rim = R.joint();
    m.glow(moonBoxes(1.35, .36)); veil(kit, m, hoop(22, 1.8, .52, .08, .08, FROST, 0, 0, 'z'), .5);
    veil(kit, shade, hoop(16, 1.2, .5, .02, 2.4, '#040818', .06), .45, false);
    rim.add(hoop(16, 2.5, .8, .5, .6, CRATER, 0).map((v, i) => (v[1] = (i % 3) * .08, v[7] = 'stone', v)));
    return { m, shade, rim };
  }, (self, t, h) => {
    const fall = clamp((t - .05) / .3) ** 2;
    h.m.position.y = 6.5 - fall * 5.4 + ease((t - .55) * 3.4) * 2; h.m.rotation.set(t * 2, t * 3, 0); shown(h.m.g, clamp((.85 - t) * 4));
    h.shade.visible = t < .36; h.shade.scale.setScalar(.3 + fall * .9);
    h.rim.visible = t >= .35; h.rim.scale.set(.4 + ease((t - .35) * 8) * .9, clamp((.85 - t) * 3), .4 + ease((t - .35) * 8) * .9);
  });
  P.later(.35, () => {
    P.circle(p.x, p.z, 3.2, { dmg: atk.damage, knock: 16, st: ['chill'] });
    P.fx.shock(p.x, atk.y + .3, p.z, '#2a4a9a', 2.6, .3); P.fx.scorch(p.x, atk.y, p.z, 2.8, FROST, 1.8); P.ring(p.x, atk.y, p.z, FROST, 4, .4); P.ring(p.x, atk.y, p.z, LIT, 2.4, .3);
    frost(P, p.x, atk.y + .4, p.z, 50, 8); P.fx.sparks(p.x, atk.y + .6, p.z, [MOON, FROST, '#ffffff'], 40, 12, 6, .5, .11);
    P.shake(.5); P.tone(80, 28, .6, 'sawtooth', .16); P.tone(1600, 400, .25, 'sine', .07);
  });
}
const MOONFALL = {
  key: 'myth_moonfall', name: 'Moonfall, the Moon on a Chain', line: 'Do not look up. It is on the chain.', rar: 5, color: FROST, verb: 'eclipsed', hold: 'staff', range: 3.3, aim: 7, sfx: [240, 120, .24, 'triangle'], aura: [MOON, FROST],
  model: [['#4a5478', .12, .12, .36, 0, 0, -.06], [SILVER, .18, .18, .1, 0, 0, -.26], [SILVER, .18, .08, .22, 0, 0, .22], [SILVER, .08, .18, .22, 0, -.06, .42], [SILVER, .18, .08, .22, 0, -.08, .62], [SILVER, .08, .18, .22, 0, -.06, .82], [MOON, .9, .62, .62, 0, 0, 1.42], [MOON, .62, .9, .62, 0, 0, 1.42], [MOON, .62, .62, .9, 0, 0, 1.42], [CRATER, .07, .26, .26, -.44, .08, 1.52], [CRATER, .07, .14, .14, -.44, -.18, 1.26], [CRATER, .24, .07, .24, -.1, .44, 1.34], [CRATER, .12, .07, .12, .16, .44, 1.6], [CRATER, .26, .26, .07, .06, -.1, .98], [CRATER, .14, .14, .07, -.18, .16, .98], [CRATER, .07, .28, .28, .44, .06, 1.48], [CRATER, .07, .15, .15, .44, -.19, 1.24], [LIT, .08, .12, .12, .46, .2, 1.28, 1], [LIT, .1, .1, .1, .54, .34, 1.7, 1], [FROST, .09, .09, .09, -.5, .46, 1.14, 1]],
  make(kit) {
    const R = kit.rig(), base = R.joint();
    base.add([box(0, 0, 0, .1, .1, .34, '#4a5478', 'cloth'), ...lump(0, 0, -.2, .16, SILVER, 'metal'), box(0, 0, .18, .16, .16, .08, SILVER, 'metal')]);
    base.glow([box(0, 0, -.02, .115, .115, .05, FROST), box(0, 0, .1, .115, .115, .04, FROST), box(0, 0, -.3, .06, .06, .06, '#ffffff')]);
    const chain = R.joint(); chain.position.z = .2;
    chain.add(chainTo([0, 0, 0], [0, 0, .7], 5, .08));
    const moon = R.joint(chain, 0, 0, 1.1), globe = R.joint(moon);
    globe.glow([...lump(0, 0, 0, .9, '#dce4ff').map((v, i) => (v[6] = ['#fff2c8', '#c0ccf4', '#8c9ad0'][i], v)), box(.3, .2, -.42, .2, .2, .06, CRATER, 'stone'), box(-.3, -.22, -.42, .24, .14, .06, CRATER, 'stone'), box(.44, -.24, .2, .06, .16, .16, CRATER), box(.1, .44, -.05, .26, .04, .26, CRATER, 'stone'), box(-.18, .44, .14, .12, .05, .12, CRATER), box(-.44, -.06, .05, .04, .3, .3, CRATER, 'stone'), box(.44, .1, -.1, .04, .22, .22, CRATER, 'stone'), box(.08, -.08, -.44, .3, .3, .04, CRATER, 'stone'), box(-.2, .2, -.44, .12, .12, .05, CRATER), box(.1, -.44, .08, .24, .04, .24, CRATER, 'stone'), box(-.06, .1, .44, .26, .26, .04, CRATER, 'stone')]);
    globe.glow([box(.2, .22, -.405, .09, .09, .02, '#ffffff'), box(-.33, .33, .14, .05, .14, .2, '#ffffff')]);
    veil(kit, moon, hoop(16, .66, .2, .04, .04, FROST, 0, 0, 'z'), .6);
    const stars = R.joint(moon);
    stars.glow([0, 1, 2].flatMap(i => { const a = i * TAU / 3, x = sin(a) * .68, z = cos(a) * .68, y = (i - 1) * .24, s = 1 - i * .18; return [box(x, y, z, .2 * s, .05, .05, '#ffffff'), box(x, y, z, .05, .2 * s, .05, '#ffffff'), box(x, y, z, .05, .05, .2 * s, '#ffffff'), box(x, y, z, .09 * s, .09 * s, .09 * s, FROST)]; }));
    const pose = (s, t = 0) => {
      t = s.time ?? t;
      chain.rotation.set(sin(t * 2.1) * .12 + s.wind * -.5 + s.strike * .35, sin(t * 1.6) * (s.moving ? .28 : .14), 0);
      globe.rotation.y = t * .7 + s.strike * 5; globe.rotation.x = sin(t * .9) * .2;
      stars.rotation.y = t * 2.6 + s.strike * 8; stars.rotation.z = sin(t) * .3; stars.scale.setScalar(1 + s.charge * .4);
      moon.scale.setScalar(1 + s.strike * .35 + s.charge * .12);
    };
    R.done();
    pose({ wind: 0, strike: 0, charge: 0, moving: false });
    return { root: R.root, meshes: R.meshes, pose };
  },
  moves: [
    { style: 'spin', windup: .14, recover: .2, cool: .46, pep: 10, damage: 55, use: moonCircle },
    { style: 'throw', windup: .16, recover: .34, cool: .62, pep: 10, damage: 85, use: moonFling },
    { style: 'slam', windup: .16, recover: .4, cool: .82, pep: 16, damage: 110, use: moonSlam }
  ],
  passive(P, dt) {
    const S = P.state;
    aura(P, dt, (R, kit) => {
      const halo = R.joint(), motes = R.joint();
      veil(kit, halo, [...hoop(20, 1.05, .34, .03, .07, MOON, .05), ...hoop(14, .7, .2, .03, .05, FROST, .05)], .85);
      motes.glow(times(10, i => { const a = i * 2.4; return box(sin(a) * (.8 + i % 3 * .2), .1 + i * .19, cos(a) * (.8 + i % 3 * .2), .055, .055, .055, i % 2 ? '#ffffff' : FROST); }));
      return { halo, motes };
    }, (t, h) => { h.halo.rotation.y = -t * .5; h.motes.rotation.y = t * .8; h.motes.position.y = (t * .3 % 1) * .5; });
    const g = P.goblin();
    if (!g) return;
    // a roll carries further under its pull
    if ((g.rolledAgo ?? 99) < .12 && !S.rolling) P.ctx.lunge(sin(g.face) * 15, cos(g.face) * 15);
    S.rolling = (g.rolledAgo ?? 99) < .12;
    // and whatever is near drifts in
    S.pull = (S.pull ?? 0) + dt;
    if (S.pull < .8 || !P.mine) return;
    S.pull = 0;
    for (const f of P.foes().filter(f => { const d = hypot(f.x - g.x, f.z - g.z); return d < 5 && d > 1.6; }).slice(0, 3)) { P.hit(f, 0, { knock: -5, dx: f.x - g.x, dz: f.z - g.z }); P.emit(f.x, (f.y ?? 0) + .6, f.z, [FROST, MOON], { n: 3, speed: .4, up: 1, g: -1, life: .5, size: .09 }); }
  },
  ult: {
    name: 'Moonfall', secs: 5.4, sky: ['#02041a', '#141c50'], tint: ['#2a3a9a', .16],
    form: kit => shape(kit, { worn: true, height: 2.8, shadow: 1.4 }, (R, kit) => {
      const halo = R.joint(R.root, 0, 1.95, 0), shards = R.joint(R.root, 0, 1.0, 0), crest = R.joint(R.root, 0, 1.55, 0);
      halo.glow(hoop(22, .66, .2, .07, .09, '#ffffff'));
      veil(kit, halo, [...hoop(18, .82, .3, .03, .26, FROST), ...times(9, i => { const a = i / 9 * TAU; return box(sin(a) * 1.16, 0, cos(a) * 1.16, .09, .03, .42, MOON, 'plain', 0, a); })], .6);
      shards.glow(times(7, i => { const a = i / 7 * TAU; return box(sin(a) * 1.05, (i % 3) * .28 - .3, cos(a) * 1.05, .14, .3, .14, i % 2 ? MOON : FROST, 'plain', .4, a); }));
      crest.glow([...hoop(10, .4, .2, .07, .07, SILVER, 0), box(0, .16, .38, .12, .34, .06, '#ffffff'), box(-.24, .1, .31, .09, .24, .06, MOON), box(.24, .1, .31, .09, .24, .06, MOON)]);
      return { halo, shards, crest };
    }, (h, p, F) => { const t = F.t, k = max(.001, ease(t * 2.4)); h.halo.scale.setScalar(k); h.halo.rotation.y = t * .9; h.halo.position.y = 1.95 + sin(t * 2.6) * .07; h.shards.rotation.y = t * 2; h.shards.position.y = .9 + sin(t * 2.4) * .2; h.shards.scale.setScalar(k); h.crest.scale.setScalar(k); h.crest.position.y = 1.55 + sin(t * 3) * .05; }),
    use(P, atk) {
      const F = made, S = P.state, y = atk.y, cx = atk.x, cz = atk.z;
      S.ulting = 5.4;
      // night, stars, and everything that is not nailed down
      thing(P, { x: cx, y, z: cz, face: atk.face, life: 5.8 }, (R, kit) => {
        const stars = [R.joint(), R.joint()], rocks = [R.joint(), R.joint(), R.joint()];
        for (let i = 0; i < 90; i++) { const a = i * 2.39, r = 9 + (i * 7 % 13), s = .1 + (i % 4) * .045, x = sin(a) * r, z = cos(a) * r, yy = .15 + (i * 11 % 17) * .16; stars[i & 1].glow([box(x, yy, z, s * 2.6, s * .5, s * .5, '#ffffff'), box(x, yy, z, s * .5, s * 2.6, s * .5, i % 5 ? '#ffffff' : '#ffe8a0')]); }
        rocks.forEach((j, n) => { for (let i = 0; i < 12; i++) { const a = i * 2.39 + n * 2, r = 2.5 + (i * 5 % 11) * .6, s = .16 + (i % 4) * .08; j.add([box(sin(a) * r, 0, cos(a) * r, s, s * .8, s, i % 3 ? CRATER : '#5a6490', 'stone', i, a, i * .7)]); } });
        return { stars, rocks };
      }, (self, t, h) => {
        h.stars.forEach((j, i) => j.scale.setScalar(max(.001, ease((t - i * .2) * 1.6) * (1 - ease((t - 5.2) * 2.4)) * (1 + sin(t * 5 + i * PI) * .05))));
        h.rocks.forEach((j, i) => { j.position.y = ((t * (.5 + i * .18) + i * .7) % 2.8); j.rotation.y = t * (.3 - i * .25); j.visible = t > i * .2 && t < 5.2; });
      });
      // the moon itself
      const R0 = 2.1, reach = 13, hit = [new Set(), new Set()];
      const along = t => t < 1.3 ? 3.4 : t < 2.7 ? 3.4 + ease((t - 1.3) / 1.4) * (reach - 3.4) : t < 4.1 ? reach - ease((t - 2.7) / 1.4) * (reach - 3.4) : 3.4;
      const high = t => t < 1.3 ? R0 * .9 + (1 - ease(t / 1.3)) * 9 : R0 * .9 + (t > 2.5 && t < 3.3 ? sin((t - 2.5) / .8 * PI) * 2.6 : 0) + (t > 4.2 ? ease((t - 4.2) / .9) ** 2 * 10 : 0);
      thing(P, { x: cx, y, z: cz, face: atk.face, life: 5.3 }, (R, kit) => {
        const m = R.joint(), globe = R.joint(m), glow = R.joint(m), shade = R.joint();
        globe.glow(moonBoxes(R0, .38));
        veil(kit, glow, hoop(30, R0 * 1.34, .6, .1, .1, FROST, 0, 0, 'z'), .55);
        veil(kit, shade, hoop(20, R0 * .55, R0 * .34, .02, R0 * 1.1, '#02040f', .08), .5, false);
        return { m, globe, glow, shade };
      }, (self, t, h) => {
        const d = along(t);
        h.m.position.set(0, high(t), d); h.globe.rotation.x = d / R0 * 1.3; h.glow.rotation.z = t * .5;
        h.shade.position.z = d; h.shade.scale.setScalar(clamp(1 - (high(t) - R0) / 9, .2, 1)); h.shade.visible = t < 4.8;
        shown(h.m.g, clamp((5.25 - t) * 2.4) * ease(t * 3));
        if (t > 1.3 && t < 4.1) frost(P, cx + atk.dx * d + (random() - .5) * 4 * atk.dz, y + .3, cz + atk.dz * d - (random() - .5) * 4 * atk.dx, 3, 4);
      });
      const crush = () => {
        const t = F.t;
        if (t < 1.3 || t > 4.1) return;
        const back = t > 2.7 ? 1 : 0, d = along(t);
        for (const f of P.foes()) {
          const dx = f.x - cx, dz = f.z - cz, a = dx * atk.dx + dz * atk.dz, s = abs(dx * atk.dz - dz * atk.dx);
          if (hit[back].has(f.id) || s > 5.4 || a < -1 || a > reach + 2 || (back ? a < d - 2 : a > d + 2)) continue;
          hit[back].add(f.id);
          P.hit(f, back ? 150 : 350, { knock: 18, dx: atk.dx * (back ? -1 : 1), dz: atk.dz * (back ? -1 : 1), st: ['launch'] });
          P.fx.shock(f.x, (f.y ?? y) + .8, f.z, '#2a4a9a', 1.6, .3); frost(P, f.x, (f.y ?? y) + 1, f.z, 16, 7);
        }
      };
      const quake = (n, big) => () => { const d = along(F.t), x = cx + atk.dx * d, z = cz + atk.dz * d; for (const r of [3, 5, 7]) P.ring(x, y, z, r > 4 ? FROST : '#ffffff', r, .5); P.fx.scorch(x, y, z, 3, FROST, 1.6); P.fx.shock(x, y + .3, z, '#1c2c6a', big ? 5 : 3.5, .4); frost(P, x, y + .4, z, 60, 11); P.shake(big ? .8 : .45); P.tone(big ? 55 : 70, 22, .9, 'sawtooth', .17); P.tone(150, 40, .5, 'square', .09); };
      const lift = () => { P.circle(cx, cz, 14, { dmg: 0, knock: 0, st: ['launch'] }); };
      return script(5.4, [
        [.02, () => { chord(P, [196, 294, 392, 587], 1.6, 'sine', .08, .18); P.ring(cx, y, cz, MOON, 12, 1); lift(); }],
        [.7, lift], [1.25, quake(0, false)], [1.3, () => P.tone(60, 110, 1.4, 'sawtooth', .13)], [2.7, quake(1, true)], [2.75, () => P.tone(110, 60, 1.4, 'sawtooth', .12)], [3.3, quake(2, false)],
        [3.6, lift], [4.3, () => { P.tone(300, 1800, .9, 'sine', .08); P.flash('#cfe0ff'); }]
      ], (t, dt) => {
        F.t = t; crush();
        const g = P.goblin();
        if (random() < dt * 30) P.emit(g.x + (random() - .5) * 12, y + .1, g.z + (random() - .5) * 12, [FROST, MOON, '#ffffff'], { n: 1, speed: .1, up: 1.8, g: -1.6, life: 1.3, size: .1 });
      });
    }
  }
};

/* ---------- the verdict: every mythic's third blow also strikes everything on the field ---------- */
// how: 'fall' from the sky, 'rise' out of the floor, 'arc' thrown from the goblin
function verdict(P, atk, v) {
  P.later(.22, () => {
    const g = P.goblin();
    if (!g) return;
    const list = P.foes().filter(f => hypot(f.x - g.x, f.z - g.z) < 9 && abs((f.y ?? 0) - g.y) < 1.8).sort((a, b) => hypot(a.x - g.x, a.z - g.z) - hypot(b.x - g.x, b.z - g.z)).slice(0, 8);
    const spots = list.length ? list : [-.6, 0, .6].map(a => ({ x: g.x + sin(atk.face + a) * 4, y: g.y, z: g.z + cos(atk.face + a) * 4, none: true }));
    P.ring(g.x, g.y, g.z, v.color, 9, .45);
    P.shake(.3); P.tone(v.f0, v.f1, .45, 'sawtooth', .1); P.tone(v.f0 * 2, v.f1 * 2, .25, 'square', .05, .12);
    spots.forEach((f, i) => {
      const x = f.x, z = f.z, y = f.y ?? g.y, wait = i * .03, hit = .2;
      let done = false;
      const land = () => {
        if (done) return;
        done = true;
        if (!f.none) P.hit(f, f.boss ? v.dmg * .6 : v.dmg, { knock: 7, dx: x - g.x, dz: z - g.z, st: v.st });
        P.ring(x, y, z, v.color, 1.4, .3); P.fx.pillar(x, y, z, v.color, .22, 3.6, .25); P.fx.scorch(x, y, z, 1.1, v.color, 1.2);
        P.emit(x, y + .5, z, [v.color, v.color2, '#ffffff'], { n: 16, speed: 6, up: 5, size: .2 });
      };
      const t3 = thing(P, { x, y, z, face: atk.face + i, life: .75 + wait }, R => { const j = R.joint(); j.glow(v.boxes); j.g.visible = false; return { j }; }, (self, t, h) => {
        const u = t - wait, k = clamp(u / hit);
        h.j.g.visible = u > 0;
        if (v.how === 'fall') self.y = y + (1 - k * k) * 7;
        else if (v.how === 'rise') h.j.scale.set(1, max(.01, ease(k)), 1);
        else { self.x = g.x + (x - g.x) * k; self.z = g.z + (z - g.z) * k; self.y = y + sin(k * PI) * 3 + (1 - k); self.face += .3; }
        if (k >= 1) land();
        if (u > .45) h.j.scale.setScalar(max(.01, 1 - (u - .45) / .3));
      });
      if (!t3) P.later(wait + hit, land);                 // no screen: the rules still run
    });
  });
}
// boxes here are [x,y,z,w,h,d,colour]
const VERDICTS = {
  myth_nightfall: { how: 'rise', dmg: 70, color: '#9a5cff', color2: '#ff5ae8', f0: 300, f1: 40,
    boxes: [[0, .5, 0, .2, 1.0, .2, '#2a1d42'], [.1, 1.2, 0, .24, .6, .2, '#9a5cff'], [.34, 1.6, 0, .4, .3, .18, '#9a5cff'], [.66, 1.66, 0, .4, .2, .14, '#c89cff'], [.92, 1.5, 0, .2, .2, .1, '#f0e0ff'], [-.4, .3, .2, .14, .6, .14, '#ff5ae8'], [.4, .25, -.3, .12, .5, .12, '#ff5ae8']] },
  myth_crown: { how: 'fall', dmg: 95, color: '#ffc93a', color2: '#fff3b0', f0: 700, f1: 120,
    boxes: [[0, .9, 0, .34, 1.7, .12, '#fff3b0'], [0, .9, 0, .12, 1.7, .16, '#ffc93a'], [0, 1.82, 0, 1.0, .18, .24, '#c8861c'], [0, 2.14, 0, .14, .5, .14, '#e8303c'], [0, 2.46, 0, .3, .22, .3, '#ffc93a']] },
  myth_skysplitter: { how: 'fall', dmg: 85, color: '#7ff6ff', color2: '#3a8cff', f0: 1800, f1: 70, st: ['stun'],
    boxes: [[0, .5, 0, .2, 1.0, .2, '#ffffff'], [.25, 1.2, 0, .55, .2, .2, '#7ff6ff'], [.5, 1.75, 0, .2, 1.0, .2, '#ffffff'], [.2, 2.4, 0, .65, .2, .2, '#7ff6ff'], [-.1, 3.1, 0, .22, 1.3, .22, '#ffffff'], [-.1, 4.3, 0, .16, 1.2, .16, '#3a8cff']] },
  myth_elderbloom: { how: 'rise', dmg: 130, color: '#b8f060', color2: '#ff8ac8', f0: 200, f1: 660, st: ['root'],
    boxes: [[0, .7, 0, .24, 1.4, .24, '#7a5232'], [-.35, .5, .1, .14, 1.0, .14, '#4ac85a'], [.34, .4, -.15, .12, .8, .12, '#4ac85a'], [0, 1.5, 0, 1.0, .12, .4, '#ff8ac8'], [0, 1.52, 0, .4, .12, 1.0, '#ffd0e8'], [0, 1.66, 0, .34, .22, .34, '#ffe85a']] },
  myth_tidemother: { how: 'rise', dmg: 70, color: '#2aa8c8', color2: '#dffcff', f0: 120, f1: 520,
    boxes: [[0, .9, 0, .6, 1.8, .6, '#2aa8c8'], [0, 1.2, 0, .34, 2.4, .34, '#6ad8f0'], [0, 2.5, 0, 1.2, .24, 1.2, '#dffcff'], [-.6, 2.2, 0, .24, .3, .24, '#dffcff'], [.55, 2.15, .3, .2, .24, .2, '#dffcff'], [0, .1, 0, 1.4, .2, 1.4, '#1f7a8a']] },
  myth_midnight: { how: 'fall', dmg: 70, color: '#9ad8ff', color2: '#e8b84a', f0: 1500, f1: 90,
    boxes: [[0, .2, 0, 1.6, .06, .1, '#e8b84a'], [0, .2, 0, .1, .06, 1.6, '#e8b84a'], [0, 1.2, 0, .14, 2.0, .06, '#9ad8ff'], [0, 2.3, 0, .4, .4, .08, '#e8b84a'], [.42, 1.6, 0, .9, .12, .06, '#9ad8ff'], [.86, 1.6, 0, .24, .24, .08, '#e8b84a']] },
  myth_dragonheart: { how: 'arc', dmg: 80, color: '#ff7a1a', color2: '#ffd23d', f0: 260, f1: 40, st: ['burn'],
    boxes: [[0, .4, 0, .55, .55, .55, '#ffd23d'], [0, .4, 0, .75, .34, .34, '#ff7a1a'], [0, .4, 0, .34, .75, .34, '#ff7a1a'], [0, .4, -.5, .34, .34, .5, '#ff3a1a'], [0, .4, -.95, .18, .18, .4, '#ff3a1a']] },
  myth_gamemaster: { how: 'fall', dmg: 85, color: '#c87aff', color2: '#ffd23d', f0: 500, f1: 130,
    boxes: [[0, .14, 0, .9, .28, .9, '#fff8ea'], [0, .38, 0, .7, .2, .7, '#c87aff'], [0, .9, 0, .4, .9, .4, '#fff8ea'], [0, 1.4, 0, .66, .12, .66, '#ffd23d'], [0, 1.74, 0, .54, .54, .54, '#fff8ea'], [0, 1.74, .28, .14, .14, .04, '#c81a3a']] },
  myth_encore: { how: 'rise', dmg: 80, color: '#ff2a9a', color2: '#2ae8ff', f0: 110, f1: 440,
    boxes: [[-.6, .5, 0, .24, 1.0, .24, '#2ae8ff'], [-.3, .9, 0, .24, 1.8, .24, '#c8ff3a'], [0, 1.3, 0, .24, 2.6, .24, '#ff2a9a'], [.3, .7, 0, .24, 1.4, .24, '#c8ff3a'], [.6, .4, 0, .24, .8, .24, '#2ae8ff']] },
  myth_moonfall: { how: 'fall', dmg: 90, color: '#6ac0ff', color2: '#e4ecff', f0: 180, f1: 45, st: ['chill'],
    boxes: [[0, .5, 0, 1.0, .7, .7, '#a4b0d4'], [0, .5, 0, .7, 1.0, .7, '#a4b0d4'], [0, .5, 0, .7, .7, 1.0, '#8c98bc'], [.2, .65, .5, .24, .24, .05, '#4a5484'], [-.22, .3, .5, .16, .16, .05, '#4a5484'], [0, 1.3, 0, .14, .5, .14, '#6ac0ff'], [0, 1.85, 0, .08, .4, .08, '#e4ecff']] }
};

export const MYTHICS = [NIGHTFALL, CROWN, SKYSPLITTER, ELDERBLOOM, TIDEMOTHER, MIDNIGHT, DRAGONHEART, GAMEMASTER, ENCORE, MOONFALL];
for (const d of MYTHICS) {
  d.power = 1.2;
  d.moves[0].pep = d.moves[1].pep = 7; d.moves[2].pep = 11;       // a mythic should not leave you winded
  const last = d.moves[2], use = last.use, v = VERDICTS[d.key];
  last.use = (P, atk) => { use(P, atk); verdict(P, atk, v); };
}
