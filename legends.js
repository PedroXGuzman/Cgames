// The sixteen new legendaries (CONTRACT3_LOOT.md section 7). Each has a trick nothing else has.
// Model box: [colour, w, h, d, x, y, z, glow]. Rig parts may add [.., pattern, rx, ry, rz].
// use(P, atk) runs after the windup. Only the owner's device deals damage (arsenal sees to that).

const TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos, hypot = Math.hypot, atan = Math.atan2, min = Math.min, max = Math.max, abs = Math.abs;
const idOf = f => f.id ?? f.ref;
const ahead = (p, face, d) => ({ x: p.x + sin(face) * d, z: p.z + cos(face) * d });
const find = (P, id) => P.foes().find(f => idOf(f) === id);
const off = (a, b) => abs(atan(sin(a - b), cos(a - b)));
function near(P, x, z, reach = 8, skip) {
  let best = null, bd = reach;
  for (const f of P.foes()) { const d = hypot(f.x - x, f.z - z); if (d < bd && !skip?.has(idOf(f))) { bd = d; best = f; } }
  return best;
}
function front(P, g, face, range, half = .8) {
  let best = null, bd = range;
  for (const f of P.foes()) { const d = hypot(f.x - g.x, f.z - g.z); if (d < bd && (d < .8 || off(atan(f.x - g.x, f.z - g.z), face) < half)) { bd = d; best = f; } }
  return best;
}
const solid = (P, x, z) => P.ctx.solid?.(x, z) ?? false;
function reach(P, from, face, len) {                 // how far a line runs before a wall
  let d = 0;
  while (d < len && !solid(P, from.x + sin(face) * (d + .35), from.z + cos(face) * (d + .35))) d += .35;
  return min(d, len);
}
function chord(P, notes, secs = .25, wave = 'triangle', vol = .07, gap = .06) { notes.forEach((f, i) => P.tone(f, f * .995, secs, wave, vol, i * gap)); }
const quake = (P, v) => P.ctx.shake?.(v);
// the shared bubble and pillar add up to white at full size, so they are kept small here
const puff = (P, x, y, z, c, r, t) => P.fx.shock(x, y, z, c, r * .48, t * .8);
const shaft = (P, x, y, z, c, r, h, t) => P.fx.pillar(x, y, z, c, r * .34, h * .85, t);

/* ---------- rigs ---------- */
// joints: [{at:[x,y,z], in: index of parent joint, parts}]
function rigger(kit, joints) {
  const R = kit.rig(), made = [];
  for (const j of joints) {
    const k = R.joint(j.in === undefined ? R.root : made[j.in], ...(j.at ?? [0, 0, 0]));
    for (const [c, w, h, d, x, y, z, glow, pat = 'plain', rx = 0, ry = 0, rz = 0] of j.parts) k[glow ? 'glow' : 'add']([[x, y, z, w, h, d, c, pat, rx, ry, rz]]);
    made.push(k);
  }
  R.done();
  return { root: R.root, meshes: R.meshes, j: made.map(k => k.g), flash: R.flash };
}
// make some of a rig's meshes see-through, keeping the kit's pixel texture
const faded = new WeakMap();
function fade(meshes, opacity) {
  for (const m of meshes) {
    const src = m.material;
    let by = faded.get(src);
    if (!by) faded.set(src, by = new Map());
    let mat = by.get(opacity);
    if (!mat) {
      mat = src.clone(); mat.onBeforeCompile = src.onBeforeCompile; mat.customProgramCacheKey = src.customProgramCacheKey;
      mat.transparent = true; mat.opacity = opacity; mat.depthWrite = false; by.set(opacity, mat);
    }
    m.material = mat; m.userData.base = mat; m.castShadow = false;
  }
}
// a see-through mesh of our own
function sheer(THREE, geo, color, opacity, add = false) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.userData.own = true;
  return m;
}
const free = root => root.traverse(o => { o.geometry?.dispose(); if (o.userData.own) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); });
// put something of ours in the world; it cleans up after itself
function prop(P, rig, o) {
  return P.actor({ ...o, rig, onEnd: s => { o.onEnd?.(s); free(rig.root); } });
}

/* ---------- hand model: `core` is also the icon and ground model ---------- */
function held(core, extra = [], pose) {
  return kit => {
    const r = rigger(kit, [{ parts: [...core.filter((_, i) => !(pose?.hide ?? []).includes(i)), ...(pose?.base ?? [])] }, ...extra]);
    pose?.built?.(r);
    return { root: r.root, meshes: r.meshes, pose: (s = {}, t = s.time ?? 0) => pose?.pose?.(r.j, s, t) };
  };
}
const sideOn = (list, mid) => list.map(([c, w, h, d, x, y, z, glow]) => [c, d, h, w, z - mid, y, mid - x, glow]);
/* how it is carried. Seen from behind and above, a thing held straight forward hides behind the goblin, so at rest
   it is drawn big, tipped up and swung out past the shoulder; a swing straightens it. Legendaries also get three
   circling motes. Exported so the same carry can dress any catalog weapon: showInHand(make, {model, color, hold, rar}) */
const WRIST = { plain: 0, shoulder: -2.1, low: .2, daggers: .4, gun: -.05, staff: -1.5 };       // arm + wrist pitch of each carry (anim.js)
export function showInHand(make, o) {
  return kit => {
    const w = make(kit), hold = o.hold ?? 'plain', epic = (o.rar ?? 4) >= 4, big = o.show ?? (epic ? (o.dual ?? hold === 'daggers' ? 1.55 : 1.8) : 1.45);
    const up = min(0, -.95 - WRIST[hold]), mid = o.model.reduce((a, b) => a + b[6], 0) / o.model.length;
    const R = kit.rig(), ring = R.joint(R.root, 0, 0, mid);
    for (let i = 0; epic && i < 3; i++) { const a = i * TAU / 3, d = i ? .045 : .065; ring.glow([[sin(a) * .27, cos(a) * .27, (i - 1) * .1, d, d, d, i ? o.color : '#ffffff', 'plain', 0, 0, 0]]); }
    R.done();
    w.root.add(R.root);
    const pose = (s = {}, t = s.time ?? 0) => {
      w.pose(s, t);
      const rest = 1 - min(1, max(s.wind ?? 0, s.strike ?? 0) * 1.6), side = (w.root.parent?.parent?.position.x ?? 0) < 0 ? -1 : 1;
      w.root.scale.setScalar(big);
      w.root.rotation.set(up * rest, side * .62 * rest, 0, 'YXZ');
      w.root.position.set(side * .2 * rest, .1 * rest, .06);
      ring.rotation.z = t * 2.4;
    };
    pose();
    return { root: w.root, meshes: [...w.meshes, ...R.meshes], pose, flash: on => { w.flash?.(on); R.flash(on); } };
  };
}
const legend = o => { const d = { rar: 4, knock: 8, recover: .2, ...o }; d.make = showInHand(o.make ?? held(o.model), d); return d; };

/* ====================================================================== 1. Doorstep Daggers */
const doorCore = [['#4a2c1c', .08, .08, .24, 0, 0, -.02], ['#d8a83a', .13, .13, .05, 0, 0, -.16], ['#ffd86a', .12, .045, .045, 0, -.1, -.17, 1],
  ['#c8bca8', .36, .1, .08, 0, 0, .13], ['#2fb89c', .07, .3, .5, 0, 0, .43], ['#146a5c', .085, .2, .15, 0, 0, .31], ['#146a5c', .085, .2, .15, 0, 0, .52],
  ['#ffe86a', .13, .06, .06, 0, -.05, .62, 1], ['#e8eef4', .06, .22, .1, 0, 0, .73], ['#e8eef4', .05, .12, .09, 0, 0, .82], ['#ffffff', .045, .05, .07, 0, 0, .89],
  ['#ffd890', .05, .045, .52, 0, -.175, .43, 1], ['#d8ccb0', .09, .05, .52, 0, .175, .43]];
function doorway(P, x, z, face, life, o = {}) {
  const rig = rigger(P.kit, [
    { parts: [['#c8503a', .9, .05, .46, 0, .03, .34, 0, 'cloth'], ['#f4d8a0', .5, .06, .12, 0, .035, .34], ['#b8ac98', .17, 1.3, .24, -.46, .65, 0, 0, 'brick'], ['#b8ac98', .17, 1.3, .24, .46, .65, 0, 0, 'brick'],
      ['#d8ccb0', 1.16, .17, .28, 0, 1.38, 0, 0, 'stone'], ['#d8ccb0', .74, .12, .24, 0, 1.52, 0, 0, 'stone'], ['#ffe8b0', .78, 1.28, .04, 0, .66, -.07, 1], ['#ffffff', .34, .9, .045, .1, .5, -.065, 1]] },
    { at: [-.37, 0, 0], parts: [['#2fb89c', .72, 1.26, .08, .37, .65, 0, 0, 'wood'], ['#146a5c', .5, .42, .1, .37, .94, 0], ['#146a5c', .5, .5, .1, .37, .36, 0], ['#ffd23d', .1, .1, .16, .62, .66, 0, 1]] }
  ]);
  return prop(P, rig, { x, z, face, life, onEnd: o.onEnd, update(s, dt, t) {
    const grow = min(1, t * 9);
    rig.root.scale.set(1, grow, 1);
    rig.j[1].rotation.y = -(o.open ?? (.5 + sin(t * 5) * .18)) * min(1, t * 3);
    if (Math.random() < dt * 14) P.emit(s.x + (Math.random() - .5) * .7, s.y + .2 + Math.random(), s.z + (Math.random() - .5) * .3, ['#ffe86a', '#ffffff'], { n: 1, speed: .2, up: 1, g: -.5, life: .5, size: .09 });
  } });
}
const DOORSTEP = legend({
  key: 'leg_doorstep', name: 'Doorstep Daggers', line: 'Knock once. Then let yourself in.', color: '#ffd86a', verb: 'shown the door',
  hold: 'daggers', style: 'throw', windup: .08, recover: .14, cool: .5, pep: 9, damage: 34, range: 8, aim: 9, sfx: [900, 1500, .08, 'triangle'],
  model: doorCore,
  make: held(doorCore, [{ at: [0, -.06, -.17], parts: [['#c8503a', .05, .15, .1, 0, -.12, 0], ['#d8a83a', .04, .06, .04, 0, -.04, 0]] }], {
    pose: (j, s, t) => { j[1].rotation.x = sin(t * 4) * .35 + (s.moving ? .5 : 0); } }),
  use(P, atk) {
    const st = P.state;
    if (atk.mv >= 10) {                                    // step through
      const from = { ...P.goblin() };
      st.door?.end(); st.door = null;
      doorway(P, from.x, from.z, atk.face + Math.PI, .4, { open: 1.9 });
      if (!solid(P, atk.x, atk.z)) P.ctx.place?.(atk.x, atk.z);
      P.buff({ secs: .8, invuln: true });
      const y = P.heightAt(atk.x, atk.z);
      doorway(P, atk.x + sin(atk.face) * .6, atk.z + cos(atk.face) * .6, atk.face + Math.PI, .75, { open: 2 });
      P.circle(atk.x, atk.z, 2.4, { dmg: 80, knock: 15 });
      P.ring(atk.x, y, atk.z, '#ffe86a', 2.4, .4); P.ring(atk.x, y, atk.z, '#2fb89c', 1.4, .28); puff(P, atk.x, y + .7, atk.z, '#ffe8a0', 2.2, .3);
      shaft(P, atk.x, y, atk.z, '#ffd86a', .9, 5, .4); P.fx.sparks(from.x, from.y + .8, from.z, ['#ffe86a', '#ffffff'], 20, 7, 4);
      P.emit(atk.x, y + .8, atk.z, ['#2fb89c', '#ffd86a', '#ffffff'], { n: 34, speed: 6, up: 4, size: .18 });
      chord(P, [988, 784], .3, 'sine', .12, .16); P.tone(140, 50, .22, 'sawtooth', .09); quake(P, .2);
      return;
    }
    const g = P.goblin();
    let x = g.x + sin(atk.face) * .5, z = g.z + cos(atk.face) * .5, gone = .5;
    const rig = rigger(P.kit, [{ parts: doorCore.map(b => [...b]) }]), y = g.y + .85;
    rig.root.scale.setScalar(1.25);
    const land = (lx, lz) => {
      st.door?.end();
      st.door = doorway(P, lx, lz, atk.face + Math.PI, 3.1);
      P.again(3, { x: lx, z: lz });
      P.ring(lx, P.heightAt(lx, lz), lz, '#ffe86a', 1.1, .3); P.tone(220, 180, .07, 'square', .09); P.tone(220, 180, .07, 'square', .09, .11);
    };
    prop(P, rig, { x, z, y, face: atk.face, life: 1, update(s, dt) {
      for (let n = 0; n < 3; n++) {
        const h = 20 * dt / 3, nx = s.x + sin(atk.face) * h, nz = s.z + cos(atk.face) * h;
        if (solid(P, nx, nz)) { land(s.x, s.z); return false; }
        s.x = nx; s.z = nz; gone += h;
        const f = P.foes().find(v => hypot(v.x - s.x, v.z - s.z) < (v.r ?? .4) + .3);
        if (f) { P.hit(f, 34, { knock: 4 }); land(f.x - sin(atk.face) * .45, f.z - cos(atk.face) * .45); return false; }
        if (gone >= 8) { land(s.x, s.z); return false; }
      }
      rig.root.rotation.z += dt * 24;
      P.emit(s.x, s.y, s.z, ['#ffd86a', '#2fb89c'], { n: 2, speed: .3, up: 0, g: 0, life: .22, size: .12 });
    } });
  }
});

/* ====================================================================== 2. The Understudy */
const cardCore = [['#8a8e9a', .09, .09, .26, 0, 0, -.04], ['#d0d4dc', .11, .11, .05, 0, 0, -.1], ['#d0d4dc', .11, .11, .05, 0, 0, .04], ['#b88a50', .06, .14, .14, 0, .02, .15],
  ['#d0a870', .06, .46, .6, 0, .12, .5], ['#e8f0f8', .075, .08, .62, 0, -.13, .51], ['#8a6434', .07, .04, .6, 0, .33, .5], ['#d0a870', .06, .34, .11, 0, .15, .855],
  ['#ff4a4a', .085, .17, .06, 0, .1, .5, 1], ['#ffd23d', .085, .06, .17, 0, .1, .5, 1], ['#241a3c', .07, .08, .08, 0, .25, .72]];
function cardboardGoblin(P) {
  const E = '#b88a50', G = '#7ac84a', flat = (c, w, h, x, y, glow = 0, rz = 0) => [c, w, h, .045, x, y, .052, glow, 'plain', 0, 0, rz];
  return rigger(P.kit, [
    { parts: [['#8a6434', .08, .9, .07, 0, .45, -.14, 0, 'wood', -.28], ['#c8ccd8', .5, .1, .03, 0, 1.12, -.045, 0, 'plain', 0, 0, .5], ['#c8ccd8', .5, .1, .03, 0, 1.12, -.046, 0, 'plain', 0, 0, -.5],
      ['#e8483a', .08, .3, .03, 0, .48, -.045], ['#e8483a', .08, .18, .03, -.07, .62, -.046, 0, 'plain', 0, 0, -.7], ['#e8483a', .08, .18, .03, .07, .62, -.047, 0, 'plain', 0, 0, .7], ['#c8a066', .9, .08, .3, 0, .04, 0],
      [E, .68, .52, .06, 0, .5, 0], [E, .76, .66, .06, 0, 1.1, 0], [E, .28, .15, .06, -.5, 1.18, 0, 0, 'plain', 0, 0, .25], [E, .28, .15, .06, .5, 1.18, 0, 0, 'plain', 0, 0, -.25],
      [E, .18, .26, .06, -.17, .2, 0], [E, .18, .26, .06, .17, .2, 0],
      flat(G, .66, .56, 0, 1.11), flat(G, .22, .09, -.49, 1.18, 0, .25), flat(G, .22, .09, .49, 1.18, 0, -.25), flat('#d8483a', .58, .4, 0, .5),
      flat('#fff6c8', .19, .17, -.16, 1.17, 1), flat('#fff6c8', .19, .17, .16, 1.17, 1), ['#201828', .07, .08, .05, -.14, 1.16, .075], ['#201828', .07, .08, .05, .18, 1.19, .075],
      ['#201828', .34, .05, .05, 0, .95, .075], ['#ffffff', .06, .08, .05, -.08, .92, .08], ['#ffffff', .06, .08, .05, .1, .92, .08],
      ['#ff8ab0', .12, .07, .05, -.25, 1.01, .075], ['#ff8ab0', .12, .07, .05, .25, 1.01, .075], flat('#ffd23d', .16, .16, 0, .52, 1, .785)] },
    { at: [.38, .66, .07], parts: [[G, .14, .36, .06, .05, -.1, 0, 0, 'plain', 0, 0, .35], ['#8a8e9a', .08, .08, .2, .14, -.25, .05], ['#d0a870', .06, .44, .5, .15, -.14, .4],
      ['#e8f0f8', .075, .08, .5, .15, -.38, .4], ['#ff4a4a', .08, .12, .12, .15, -.12, .4, 1]] }
  ]);
}
const UNDERSTUDY = legend({
  key: 'leg_understudy', name: 'The Understudy', line: 'It has been rehearsing being you.', color: '#ff6a8a', verb: 'upstaged',
  hold: 'shoulder', style: 'back', windup: .2, recover: .24, cool: .7, pep: 16, damage: 40, range: 2.6, sfx: [240, 90, .14, 'sawtooth'],
  model: cardCore,
  make: held(cardCore, [{ at: [0, -.02, -.18], parts: [['#fff4e0', .2, .22, .07, 0, -.15, 0], ['#241a3c', .055, .045, .085, -.045, -.11, 0], ['#241a3c', .055, .045, .085, .045, -.11, 0],
    ['#c8281e', .11, .035, .085, 0, -.2, 0], ['#c8281e', .035, .05, .085, -.06, -.18, 0], ['#c8281e', .035, .05, .085, .06, -.18, 0], ['#ffd23d', .04, .08, .04, 0, -.02, 0, 1]] }], {
    pose: (j, s, t) => { j[1].rotation.z = sin(t * 3.2) * .3; j[1].rotation.x = s.moving ? sin(t * 11) * .4 : 0; } }),
  use(P, atk) {
    const g = P.goblin(), st = P.state;
    P.cone(g.x, g.z, atk.face, 2.6, 1.15, { dmg: 40, knock: 10 });
    P.fx.slash(g.x + sin(atk.face) * .3, g.y + .8, g.z + cos(atk.face) * .3, atk.face, '#ff6a8a', 2.3, { arc: 2.5, flip: -1 });
    P.fx.slash(g.x + sin(atk.face) * .3, g.y + .95, g.z + cos(atk.face) * .3, atk.face, '#d0a870', 1.8, { arc: 2.1, flip: -1 });
    if (st.double && !st.double.done) return;
    const spot = ahead(g, atk.face + 1.35, 1.25), at = solid(P, spot.x, spot.z) ? g : spot;
    const rig = cardboardGoblin(P), THREE = P.THREE;
    const spotCone = sheer(THREE, new THREE.ConeGeometry(.85, 3.4, 12, 1, true), '#fff0b0', .1, true); spotCone.position.y = 1.7; rig.root.add(spotCone);
    const pool = sheer(THREE, new THREE.CircleGeometry(.85, 14), '#fff0b0', .22); pool.rotation.x = -Math.PI / 2; pool.position.y = .06; rig.root.add(pool);
    let swing = .35, swung = 1, lure = 0;
    shaft(P, at.x, g.y, at.z, '#fff0b0', .7, 7, .5);
    P.floatText(at.x, g.y + 2.1, at.z, 'ta-da!', '#fff0b0');
    chord(P, [523, 659, 784, 1046], .16, 'square', .06, .07);
    P.emit(at.x, g.y + 1, at.z, ['#ff5a8a', '#ffd23d', '#5affea', '#ffffff'], { n: 24, speed: 4, up: 4 });
    st.double = prop(P, rig, { x: at.x, z: at.z, face: atk.face, life: 8, onEnd: () => { st.double = null; }, update(s, dt, t) {
      const f = near(P, s.x, s.z, 7), goal = f ?? ahead(P.goblin(), P.goblin().face + 1.35, 1.25);
      const dx = goal.x - s.x, dz = goal.z - s.z, d = hypot(dx, dz), stop = f ? (f.r ?? .4) + .75 : .2, moving = d > stop;
      if (moving) { const v = min(d - stop, 3.6 * dt), nx = s.x + dx / d * v, nz = s.z + dz / d * v; if (!solid(P, nx, nz)) { s.x = nx; s.z = nz; } }
      s.face = f ? atan(dx, dz) : P.goblin().face;
      s.y = P.heightAt(s.x, s.z) + (moving ? abs(sin(t * 11)) * .22 : 0);
      rig.root.rotation.z = moving ? sin(t * 11) * .14 : sin(t * 2.5) * .03;
      rig.root.scale.y = min(1, t * 6);
      swing -= dt; swung += dt;
      if (f && d <= stop + .4 && swing <= 0) {
        swing = .6; swung = 0;
        P.hit(f, 30, { dx, dz, knock: 6 });
        P.fx.slash(s.x + sin(s.face) * .2, s.y + .8, s.z + cos(s.face) * .2, s.face, '#d0a870', 1.7, { arc: 2.2 });
        P.tone(300, 140, .08, 'square', .05);
      }
      rig.j[1].rotation.x = swung < .12 ? -2.2 + swung / .12 * 3 : swung < .4 ? .8 - (swung - .12) * 3 : swing < .18 ? -2.2 : 0;
      lure -= dt;
      if (lure <= 0) { lure = .5; P.ctx.decoy?.(s.x, s.z, .7); P.ring(s.x, P.heightAt(s.x, s.z), s.z, '#ff6a8a', 1.3, .45); }
      if (t >= 7.8) {                                       // final bow
        const y = P.heightAt(s.x, s.z);
        P.circle(s.x, s.z, 2.3, { dmg: 60, knock: 13 });
        P.ring(s.x, y, s.z, '#ff6a8a', 2.3, .4); puff(P, s.x, y + .8, s.z, '#fff0b0', 2, .3);
        P.emit(s.x, y + 1, s.z, ['#ff5a8a', '#ffd23d', '#5affea', '#8aff8a', '#ffffff'], { n: 70, speed: 7, up: 6, g: 8, life: 1.1, size: .17 });
        P.emit(s.x, y + .7, s.z, ['#d0a870', '#7ac84a'], { n: 18, speed: 4, up: 3, size: .28 });
        P.floatText(s.x, y + 1.8, s.z, 'bravo!', '#ffd23d'); chord(P, [784, 659, 1046], .2, 'square', .07, .08); quake(P, .14);
        return false;
      }
    } });
  }
});

/* ====================================================================== 3. Chalk of the Circle-Maker */
const chalkCore = [['#e0aa3a', .07, .07, .2, 0, 0, -.05], ['#ffe08a', .12, .12, .05, 0, 0, -.18, 1], ['#e0aa3a', .16, .16, .12, 0, 0, .1],
  ['#c8983a', .07, .07, .3, 0, .08, .29], ['#c8983a', .07, .07, .26, 0, .15, .53], ['#4a7ae0', .14, .14, .2, 0, .19, .72], ['#ffffff', .11, .11, .26, 0, .19, .94, 1], ['#bff2ff', .07, .07, .08, 0, .19, 1.1, 1],
  ['#c8983a', .07, .07, .3, 0, -.08, .29], ['#c8983a', .06, .06, .26, 0, -.15, .53], ['#e8eef4', .045, .045, .34, 0, -.19, .82]];
function inPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
function crosses(a, b, c, d) {
  const s = (p, q, r) => Math.sign((q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x));
  return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0;
}
function areaOf(poly) { let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j].x + poly[i].x) * (poly[j].z - poly[i].z); return abs(a / 2); }
const SEG = 90;
function chalkLine(P, st) {
  const THREE = P.THREE, geo = new THREE.BufferGeometry(), pos = new Float32Array(SEG * 18);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mesh = sheer(THREE, geo, '#eaf8ff', .85, false); mesh.frustumCulled = false; mesh.renderOrder = 2;
  const root = new THREE.Group(); root.add(mesh);
  return prop(P, { root }, { x: 0, y: 0, z: 0, face: 0, life: 8, onEnd: () => { st.line = null; }, update(s) {
    s.face = 0;
    const pts = st.pts, n = pts.length;
    let v = 0;
    for (let i = max(1, n - SEG); i < n; i++) {
      const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz) || 1;
      if (d > 1.6) continue;
      const fresh = max(0, 1 - (st.clock - b.t) / 4), w = (.05 + .09 * fresh) * (.8 + ((i * 37) % 7) / 14), px = -dz / d * w, pz = dx / d * w;
      const y0 = a.y + .09, y1 = b.y + .09;
      for (const [x, y, z] of [[a.x + px, y0, a.z + pz], [a.x - px, y0, a.z - pz], [b.x + px, y1, b.z + pz], [b.x + px, y1, b.z + pz], [a.x - px, y0, a.z - pz], [b.x - px, y1, b.z - pz]]) { pos[v++] = x; pos[v++] = y; pos[v++] = z; }
    }
    geo.setDrawRange(0, v / 3); geo.attributes.position.needsUpdate = true;
  } });
}
function erupt(P, poly) {
  const THREE = P.THREE;
  let cx = 0, cz = 0;
  for (const p of poly) { cx += p.x / poly.length; cz += p.z / poly.length; }
  const y = P.heightAt(cx, cz);
  for (const f of P.foes()) {
    const r = (f.r ?? .4) * .8;
    if ([[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([ox, oz]) => inPoly(poly, f.x + ox, f.z + oz))) {
      P.hit(f, 150, { st: ['stun'], knock: 2, dx: f.x - cx, dz: f.z - cz });
      shaft(P, f.x, f.y ?? y, f.z, '#5ab8ff', .6, 6, .55); P.emit(f.x, (f.y ?? y) + 1, f.z, ['#ffffff', '#bfeaff'], { n: 16, speed: 3, up: 6 });
    }
  }
  const tris = THREE.ShapeUtils.triangulateShape(poly.map(p => new THREE.Vector2(p.x, p.z)), []);
  const geo = new THREE.BufferGeometry(), arr = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => t.forEach((k, j) => arr.set([poly[k].x, y + .12, poly[k].z], i * 9 + j * 3)));
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const fill = sheer(THREE, geo, '#4ab0ff', .62);
  const curtain = new THREE.BufferGeometry(), wall = new Float32Array(poly.length * 18);
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; wall.set([a.x, y, a.z, b.x, y, b.z, a.x, y + 1, a.z, a.x, y + 1, a.z, b.x, y, b.z, b.x, y + 1, b.z], i * 18); });
  curtain.setAttribute('position', new THREE.BufferAttribute(wall, 3));
  const sides = sheer(THREE, curtain, '#bfeaff', .42);
  const root = new THREE.Group(); root.add(fill, sides);
  prop(P, { root }, { x: 0, y: 0, z: 0, face: 0, life: .75, update(s, dt, t) {
    s.face = 0; const k = t / .75;
    fill.material.opacity = .62 * (1 - k); sides.material.opacity = .42 * (1 - k); sides.scale.y = 1 + min(1, k * 3) * 1.6; sides.position.y = -y * (sides.scale.y - 1);
  } });
  for (let i = 0; i < poly.length; i += max(1, poly.length / 9 | 0)) { const p = poly[i]; shaft(P, p.x, y, p.z, '#5ab8ff', .22, 3.4, .5); P.emit(p.x, y + .2, p.z, ['#ffffff', '#bfeaff'], { n: 8, speed: 2, up: 5 }); }
  P.ring(cx, y, cz, '#5ab8ff', 3, .45); P.floatText(cx, y + 2.6, cz, 'SEALED!', '#eaf8ff');
  chord(P, [392, 587, 784, 1175], .45, 'triangle', .09, .035); P.tone(90, 40, .3, 'sawtooth', .1); quake(P, .22);
}
const CHALK = legend({
  key: 'leg_circlechalk', name: 'Chalk of the Circle-Maker', line: 'Draw it shut. Whatever is inside is yours.', color: '#bfeaff', verb: 'encircled',
  hold: 'plain', style: 'slash', windup: .12, recover: .14, cool: .45, pep: 8, loopPep: 14, damage: 30, range: 2.5, sfx: [1800, 900, .07, 'triangle'],
  model: chalkCore,
  make: held(chalkCore, [
    { at: [0, 0, .1], parts: [['#c8983a', .07, .07, .52, 0, 0, .3, 0, 'metal'], ['#4a7ae0', .14, .14, .2, 0, 0, .63], ['#ffffff', .11, .11, .26, 0, 0, .84, 1], ['#bff2ff', .07, .07, .08, 0, 0, 1, 1], ['#ffffff', .045, .045, .045, .1, .06, 1.02, 1], ['#ffffff', .04, .04, .04, -.09, -.05, .94, 1]] },
    { at: [0, 0, .1], parts: [['#c8983a', .065, .065, .52, 0, 0, .3, 0, 'metal'], ['#8a6a2a', .09, .09, .08, 0, 0, .56], ['#e8eef4', .045, .045, .36, 0, 0, .76]] }
  ], { hide: [3, 4, 5, 6, 7, 8, 9, 10], pose: (j, s, t) => { const open = .26 + (s.strike ?? 0) * .35 + sin(t * 2.4) * .04; j[1].rotation.x = -open; j[2].rotation.x = open; } }),
  passive(P, dt) {
    const st = P.state, g = P.goblin();
    st.clock = (st.clock ?? 0) + dt; st.pts ??= [];
    while (st.pts.length && st.clock - st.pts[0].t > 4) st.pts.shift();
    if (!st.line) st.line = chalkLine(P, st);
    const last = st.pts.at(-1);
    if (last && hypot(g.x - last.x, g.z - last.z) < .24) return;
    if (last && hypot(g.x - last.x, g.z - last.z) > 1.6) st.pts.length = 0;          // blinked away: the line breaks
    const p = { x: g.x, y: g.y, z: g.z, t: st.clock }, pts = st.pts, prev = pts.at(-1);
    pts.push(p);
    if (Math.random() < .5) P.emit(g.x, g.y + .1, g.z, ['#ffffff', '#bfeaff'], { n: 1, speed: .4, up: 1, life: .4, size: .09 });
    if (!prev || st.clock < (st.next ?? 0)) return;
    for (let i = pts.length - 8; i >= 0; i--) {
      if (!(hypot(pts[i].x - p.x, pts[i].z - p.z) < .5 || (i < pts.length - 3 && crosses(prev, p, pts[i], pts[i + 1])))) continue;
      const poly = pts.slice(i + 1);
      if (poly.length < 5 || areaOf(poly) < 1.2) continue;
      st.next = st.clock + 2; st.pts = [];
      erupt(P, poly); P.ctx.pep?.(-14);
      break;
    }
  },
  use(P, atk) {
    const g = P.goblin();
    P.cone(g.x, g.z, atk.face, 2.5, 1.15, { dmg: 30, knock: 6 });
    P.fx.slash(g.x + sin(atk.face) * .3, g.y + .7, g.z + cos(atk.face) * .3, atk.face, '#bfeaff', 2.2, { arc: 2.6, flip: P.rng() < .5 ? -1 : 1 });
    for (let i = 0; i < 9; i++) { const a = atk.face - 1.1 + i * .27; P.emit(g.x + sin(a) * 1.9, g.y + .5, g.z + cos(a) * 1.9, ['#ffffff', '#bfeaff'], { n: 2, speed: .8, up: 1.2, life: .45, size: .11 }); }
  }
});

/* ====================================================================== 4. The Big Catch */
const rodCore = [['#d0a060', .1, .1, .34, 0, 0, -.02], ['#3a2a4a', .12, .12, .07, 0, 0, -.22], ['#d8a83a', .12, .24, .17, 0, -.15, .13], ['#ffe08a', .17, .08, .08, 0, -.15, .13, 1],
  ['#2a7a9a', .085, .085, .5, 0, 0, .4], ['#ffffff', .11, .11, .05, 0, 0, .66], ['#3aa0c0', .07, .07, .46, 0, .03, .9], ['#ffffff', .09, .09, .04, 0, .05, 1.13], ['#6ad0e8', .055, .055, .42, 0, .08, 1.33],
  ['#ffffff', .04, .34, .04, 0, -.08, 1.52], ['#ff3a3a', .18, .1, .18, 0, -.27, 1.52], ['#ffffff', .18, .09, .18, 0, -.36, 1.52], ['#ffd23d', .05, .13, .05, 0, -.47, 1.52, 1], ['#ffd23d', .05, .05, .12, 0, -.53, 1.47, 1]];
function lure(P) {
  return rigger(P.kit, [{ parts: [['#ff3a3a', .34, .18, .34, 0, .09, 0], ['#ffffff', .34, .16, .34, 0, -.08, 0], ['#ffffff', .08, .14, .08, 0, .24, 0], ['#ffd23d', .07, .28, .07, 0, -.28, 0, 1], ['#ffd23d', .07, .07, .2, 0, -.4, -.07, 1], ['#ffd23d', .07, .13, .07, 0, -.33, -.16, 1]] }]);
}
const strand = (THREE, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color })); m.userData.own = true; return m; };
function stretch(m, ax, ay, az, bx, by, bz, thick) {
  const len = hypot(bx - ax, by - ay, bz - az);
  m.visible = len > .05;
  m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); m.lookAt(bx, by, bz); m.scale.set(thick, thick, max(.01, len));
}
const BIGCATCH = legend({
  key: 'leg_bigcatch', name: 'The Big Catch', line: 'You should have seen the one that got swung.', color: '#6ad0e8', verb: 'reeled in',
  hold: 'staff', style: 'throw', windup: .18, recover: .22, cool: 2.2, pep: 20, damage: 120, power: 2.5, range: 9, aim: 9.5, sfx: [600, 1400, .14, 'triangle'],
  model: rodCore,
  make: held(rodCore, [
    { at: [0, 0, .66], parts: [['#3aa0c0', .07, .07, .46, 0, .03, .24], ['#ffffff', .09, .09, .04, 0, .05, .47], ['#6ad0e8', .055, .055, .42, 0, .08, .67]] },
    { in: 1, at: [0, .08, .86], parts: [['#ffffff', .04, .34, .04, 0, -.17, 0], ['#ff3a3a', .18, .1, .18, 0, -.35, 0], ['#ffffff', .18, .09, .18, 0, -.44, 0], ['#ffd23d', .05, .13, .05, 0, -.55, 0, 1], ['#ffd23d', .05, .05, .12, 0, -.61, -.05, 1]] }
  ], { hide: [5, 6, 7, 8, 9, 10, 11, 12, 13], base: [['#ffffff', .11, .11, .05, 0, 0, .66]],
    pose: (j, s, t) => { j[1].rotation.x = (s.wind ?? 0) * -.55 + (s.strike ?? 0) * .6 + sin(t * 2) * .03; j[2].rotation.x = -j[1].rotation.x + sin(t * 3.4) * .2 + (s.moving ? .35 : 0); j[2].rotation.z = sin(t * 2.6) * .16; } }),
  use(P, atk) {
    const st = P.state, g = P.goblin();
    if (st.busy && !st.busy.done) return;
    const target = front(P, g, atk.face, 9, .7) ?? near(P, g.x, g.z, 5), end = target ?? ahead(g, atk.face, reach(P, g, atk.face, 7));
    const THREE = P.THREE, root = new THREE.Group(), line = strand(THREE, '#ffffff'), bob = lure(P).root;
    const water = sheer(THREE, new THREE.TorusGeometry(1.8, .15, 5, 26), '#2a9ae8', 0); water.rotation.x = Math.PI / 2;
    const foam = sheer(THREE, new THREE.TorusGeometry(1.8, .045, 4, 26, 4.4), '#e8faff', 0); foam.rotation.x = Math.PI / 2;
    root.add(line, bob, water, foam);
    const id = target && idOf(target), struck = new Map();
    let phase = 0, a = atk.face, refresh = 0, spun = 0;
    const tip = p => [p.x + sin(p.face) * .7, p.y + 1.5, p.z + cos(p.face) * .7];
    P.tone(1300, 500, .2, 'sine', .06);
    st.busy = prop(P, { root }, { x: 0, y: 0, z: 0, face: 0, life: 2.4, onEnd: () => { st.busy = null; }, update(s, dt, t) {
      s.face = 0;
      const p = P.goblin(), [hx, hy, hz] = tip(p);
      let f = id !== undefined && id !== null ? find(P, id) : null;
      if (phase === 0) {                                    // the cast
        const k = min(1, t / .18), to = f ?? end, x = hx + (to.x - hx) * k, z = hz + (to.z - hz) * k, y = hy + (P.heightAt(to.x, to.z) + .9 - hy) * k + sin(k * Math.PI) * 1.1;
        bob.position.set(x, y, z); stretch(line, hx, hy, hz, x, y, z, .05);
        if (k < 1) return true;
        puff(P, x, y, z, '#8ae8ff', 1.3, .25); P.emit(x, y, z, ['#ffffff', '#4ac8ff'], { n: 20, speed: 4, up: 4 });
        if (!f) { P.tone(500, 150, .15, 'sine', .07); return false; }
        if (f.boss) {                                        // too big to swing
          P.hit(f, 90, { knock: -16 });
          P.ring(f.x, P.heightAt(f.x, f.z), f.z, '#8ae8ff', 2.2, .4); P.floatText(f.x, (f.y ?? 0) + 3, f.z, 'YANK!', '#8ae8ff'); P.tone(180, 700, .2, 'square', .09); quake(P, .2);
          phase = 3; refresh = t; return true;
        }
        phase = 1; a = atk.face; spun = t; P.floatText(f.x, (f.y ?? 0) + 2, f.z, 'GOT ONE!', '#ffd23d'); chord(P, [660, 880, 1320], .1, 'square', .07);
      }
      if (phase === 3) {                                     // boss: the line holds a moment
        if (!f) return false;
        bob.position.set(f.x, (f.y ?? 0) + 1.2, f.z); stretch(line, hx, hy, hz, f.x, (f.y ?? 0) + 1.2, f.z, .07);
        return t - refresh < .3;
      }
      const u = t - spun;
      if (!f || u >= 1.5) {                                  // the fling
        if (f) {
          const face = P.goblin().face;
          P.hit(f, 120, { dx: sin(face), dz: cos(face), knock: 26 });
          for (let i = 0; i < 9; i++) P.emit(f.x + sin(face) * i * .55, p.y + .9, f.z + cos(face) * i * .55, ['#ffffff', '#4ac8ff', '#8ae8ff'], { n: 7, speed: 2, up: 2, size: .2 });
          P.fx.slash(f.x, p.y + .9, f.z, face, '#8ae8ff', 2.4, { arc: 2.2 }); P.ring(f.x, P.heightAt(f.x, f.z), f.z, '#4ac8ff', 2.4, .4);
          puff(P, f.x, p.y + .9, f.z, '#ffffff', 1.6, .25); P.floatText(f.x, p.y + 2.4, f.z, 'YEET!', '#ffd23d');
          P.tone(200, 900, .18, 'sawtooth', .09); P.tone(120, 40, .25, 'sawtooth', .1, .1); quake(P, .22);
        }
        return false;
      }
      a += (7 + u * 8) * dt;                                  // round and round, faster
      let x = p.x + sin(a) * 1.8, z = p.z + cos(a) * 1.8;
      if (hypot(f.x - p.x, f.z - p.z) < 2.6) { x = f.x; z = f.z; }              // the host has it pinned: follow it
      refresh -= dt;
      if (refresh <= 0) { refresh = .6; P.hit(f, 0, { st: ['held'], knock: 0 }); P.tone(300 + u * 300, 500 + u * 300, .12, 'sine', .05); }
      const y = p.y + .9 + sin(a * 2) * .15;
      bob.position.set(x, y + .7, z); bob.rotation.y = a; stretch(line, p.x, p.y + 1.5, p.z, x, y + .7, z, .06);
      water.position.set(p.x, p.y + .55, p.z); foam.position.set(p.x, p.y + .72, p.z); water.material.opacity = min(.55, u * 2); foam.material.opacity = min(.85, u * 3); water.rotation.z = -a * .7; foam.rotation.z = -a;
      P.emit(x, y, z, ['#ffffff', '#4ac8ff'], { n: 2, speed: 1.6, up: 2, life: .35, size: .13 });
      for (const o of P.foes()) {
        const k = idOf(o);
        if (k === id || hypot(o.x - x, o.z - z) > (o.r ?? .4) + .75 || u - (struck.get(k) ?? -1) < .25) continue;
        struck.set(k, u); P.hit(o, 35, { dx: o.x - p.x, dz: o.z - p.z, knock: 10 }); P.tone(220, 90, .08, 'square', .06);
      }
    } });
  }
});

/* ====================================================================== 5. The Gobble Sack */
const sackCore = [['#8a6a3a', .11, .11, .16, 0, 0, .01], ['#c09a64', .58, .46, .42, 0, -.02, .37], ['#c09a64', .46, .56, .32, 0, -.03, .35], ['#9a7444', .38, .38, .1, 0, -.02, .11],
  ['#e8c88a', .62, .1, .1, 0, .2, .62], ['#e8c88a', .58, .1, .1, 0, -.25, .62], ['#e8c88a', .09, .36, .1, -.28, -.02, .62], ['#e8c88a', .09, .36, .1, .28, -.02, .62],
  ['#5a1030', .46, .36, .06, 0, -.02, .58], ['#fff8e8', .09, .1, .06, -.14, .11, .65], ['#fff8e8', .09, .1, .06, .14, .11, .65], ['#fff8e8', .09, .1, .06, 0, -.16, .65],
  ['#ffffff', .15, .15, .08, -.14, .34, .53, 1], ['#ffffff', .15, .15, .08, .14, .34, .53, 1], ['#14101c', .06, .07, .06, -.12, .33, .575], ['#14101c', .06, .07, .06, .12, .36, .575], ['#6a9a4a', .05, .17, .17, .295, -.04, .35]];
function creatureBall(P, color, s = 1) {
  return rigger(P.kit, [{ parts: [[color, .5 * s, .36 * s, .36 * s, 0, 0, 0, 0, 'fur'], [color, .36 * s, .5 * s, .36 * s, 0, 0, 0, 0, 'fur'], [color, .36 * s, .36 * s, .5 * s, 0, 0, 0, 0, 'fur'],
    ['#ffffff', .14 * s, .14 * s, .06 * s, -.1 * s, .08 * s, .25 * s, 1], ['#ffffff', .11 * s, .11 * s, .06 * s, .11 * s, .1 * s, .25 * s, 1], ['#14101c', .06 * s, .06 * s, .06 * s, -.08 * s, .08 * s, .28 * s], ['#14101c', .05 * s, .05 * s, .06 * s, .1 * s, .09 * s, .28 * s],
    ['#5a1030', .2 * s, .08 * s, .06 * s, 0, -.1 * s, .25 * s], ['#c09a64', .54 * s, .07 * s, .07 * s, 0, -.02 * s, 0]] }]);
}
const SACK = legend({
  key: 'leg_gobblesack', show: 1.65, name: 'The Gobble Sack', line: 'In they go. Some of them come back fast.', color: '#ff7ab8', verb: 'gobbled',
  hold: 'gun', style: 'cast', windup: .12, recover: .26, cool: .9, pep: 12, damage: 100, range: 4.5, aim: 8, againCool: .6, sfx: [180, 420, .22, 'sawtooth'],
  model: [...sideOn(sackCore, .35), ['#8a6a3a', .05, .3, .05, -.36, -.36, 0], ['#e8c88a', .1, .1, .1, -.36, -.54, 0]],
  make: held(sackCore, [
    { at: [0, .17, .56], parts: [['#e8c88a', .62, .1, .1, 0, .03, .06], ['#fff8e8', .09, .1, .06, -.14, -.06, .09], ['#fff8e8', .09, .1, .06, .14, -.06, .09], ['#ffffff', .15, .15, .08, -.14, .17, -.03, 1], ['#ffffff', .15, .15, .08, .14, .17, -.03, 1], ['#14101c', .06, .07, .06, -.12, .16, .015], ['#14101c', .06, .07, .06, .12, .19, .015]] },
    { at: [-.27, -.14, .3], parts: [['#8a6a3a', .045, .28, .045, -.03, -.12, 0], ['#8a6a3a', .09, .09, .09, -.03, -.28, 0]] }
  ], { hide: [4, 9, 10, 12, 13, 14, 15], pose: (j, s, t) => { j[1].rotation.x = -(.12 + (s.wind ?? 0) * .9 + (s.strike ?? 0) * .7 + max(0, sin(t * 1.7)) * .12); j[2].rotation.z = sin(t * 3) * .25; j[0].scale.setScalar(1 + sin(t * 3.1) * .025 + (s.strike ?? 0) * .12); } }),
  again(P) {
    if (!P.state.cargo?.length) return null;
    const g = P.goblin();
    return front(P, g, g.face, 9, .8) ?? ahead(g, g.face, 6);
  },
  passive(P) {
    const st = P.state;
    if (!st.cargo?.length || st.show) return;
    const root = new P.THREE.Group(), balls = st.cargo.map(c => creatureBall(P, c, .66).root);
    root.add(...balls);
    let n = balls.length;
    st.show = prop(P, { root }, { x: 0, y: 0, z: 0, face: 0, life: 8, onEnd: () => { st.show = null; }, update(s, dt, t) {
      s.face = 0;
      if ((st.cargo?.length ?? 0) !== n) return false;
      const g = P.goblin();
      balls.forEach((b, i) => { const a = t * 2.4 + i * TAU / 3; b.position.set(g.x + sin(a) * .62, g.y + 1.75 + sin(t * 5 + i * 2) * .07, g.z + cos(a) * .62); b.rotation.y = a + 1.57; b.rotation.z = sin(t * 8 + i) * .3; });
    } });
  },
  use(P, atk) {
    const st = P.state, g = P.goblin();
    st.cargo ??= [];
    const mouth = () => { const p = P.goblin(); return { x: p.x + sin(p.face) * .9, y: p.y + .75, z: p.z + cos(p.face) * .9 }; };
    if (atk.mv >= 10) {                                      // spit one out
      const color = st.cargo.shift() ?? '#c86a6a', m = mouth(), rig = creatureBall(P, color, 1.3);
      const tx = atk.x, tz = atk.z, dur = max(.18, min(.45, hypot(tx - m.x, tz - m.z) / 18));
      P.tone(500, 80, .2, 'square', .11); puff(P, m.x, m.y, m.z, '#ff7ab8', 1.1, .2); quake(P, .1);
      prop(P, rig, { x: m.x, y: m.y, z: m.z, face: atk.face, life: 1, update(s, dt, t) {
        const k = min(1, t / dur);
        s.x = m.x + (tx - m.x) * k; s.z = m.z + (tz - m.z) * k; s.y = m.y + (P.heightAt(tx, tz) + .5 - m.y) * k + sin(k * Math.PI) * .9;
        rig.root.rotation.x += dt * 17;
        P.emit(s.x, s.y, s.z, [color, '#ff7ab8'], { n: 2, speed: .5, up: 0, g: 0, life: .25, size: .2 });
        if (k < 1 && !P.foes().some(f => t > .06 && hypot(f.x - s.x, f.z - s.z) < (f.r ?? .4) + .35)) return true;
        const y = P.heightAt(s.x, s.z);
        P.circle(s.x, s.z, 2.5, { dmg: 110, knock: 17 });
        P.ring(s.x, y, s.z, '#ff7ab8', 2.5, .4); P.ring(s.x, y, s.z, '#c8407a', 1.6, .3); puff(P, s.x, y + .6, s.z, color, 2.3, .3); P.fx.scorch(s.x, y, s.z, 1.5, '#ff7ab8', 1.4);
        P.emit(s.x, y + .7, s.z, [color, '#ff7ab8', '#ffffff'], { n: 46, speed: 8, up: 5, size: .26 });
        P.floatText(s.x, y + 2, s.z, 'SPLAT!', '#ff7ab8'); P.tone(120, 35, .35, 'sawtooth', .13); quake(P, .28);
        return false;
      } });
      return;
    }
    const m = mouth();
    P.circle(m.x + sin(atk.face) * 1.8, m.z + cos(atk.face) * 1.8, 2.3, { dmg: 0, knock: -11 });
    const THREE = P.THREE, funnel = sheer(THREE, new THREE.ConeGeometry(1.9, 4.2, 14, 1, true), '#ff9ac8', .2);
    const rings = [0, 1, 2].map(i => sheer(THREE, new THREE.TorusGeometry(1, .05, 4, 18), i % 2 ? '#ffffff' : '#ff9ac8', .7));
    const root = new THREE.Group(); root.add(funnel, ...rings); funnel.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 4; i++) P.tone(140 + i * 90, 240 + i * 120, .12, 'sawtooth', .05, i * .08);
    let done = false;
    prop(P, { root }, { x: m.x, y: m.y, z: m.z, face: atk.face, life: .55, update(s, dt, t) {
      const p = mouth(); s.x = p.x; s.y = p.y; s.z = p.z; s.face = P.goblin().face;
      funnel.position.z = 2.1; funnel.material.opacity = .2 * (1 - t / .55);
      rings.forEach((r, i) => { const k = 1 - ((t * 2.6 + i / 3) % 1); r.position.z = .2 + k * 3.6; r.scale.setScalar(.2 + k * 1.5); r.material.opacity = .75 * (1 - k * .6); });
      for (let i = 0; i < 4; i++) { const d = 1 + Math.random() * 3.4, a = s.face + (Math.random() - .5) * 1.1; P.emit(p.x + sin(a) * d, p.y - .4 + Math.random(), p.z + cos(a) * d, ['#ffffff', '#ff9ac8'], { n: 1, speed: .1, up: 0, g: 0, life: .15, size: .13 }); }
      if (!done && t >= .28) {
        done = true;
        const caught = P.foes().filter(f => { const d = hypot(f.x - p.x, f.z - p.z); return d < 4.6 && !f.boss && !f.elite && f.hp < 90 && (d < 1.2 || off(atan(f.x - p.x, f.z - p.z), s.face) < .65); }).slice(0, 3 - st.cargo.length);
        for (const f of caught) {
          const color = f.color ?? '#c86a6a', from = { x: f.x, y: (f.y ?? 0) + .7, z: f.z }, rig = creatureBall(P, color);
          P.hit(f, f.hp * 3 + 100, { knock: 0 });
          st.cargo.push(color);
          prop(P, rig, { ...from, face: s.face + Math.PI, life: .22, update(b, dt, u) { const k = min(1, u / .2), to = mouth(); b.x = from.x + (to.x - from.x) * k; b.y = from.y + (to.y - from.y) * k; b.z = from.z + (to.z - from.z) * k; rig.root.scale.setScalar(1.3 - k); rig.root.rotation.z = u * 30; } });
        }
        if (caught.length) { st.show?.end(); P.floatText(p.x, p.y + 1.4, p.z, caught.length > 1 ? 'GULP x' + caught.length : 'GULP!', '#ff7ab8'); P.tone(520, 90, .25, 'sine', .13, .18); }
        else if (!st.cargo.length) {                          // nothing small enough: thump
          const q = P.goblin();
          P.cone(q.x, q.z, q.face, 3.2, .85, { dmg: 100, knock: 16 });
          P.fx.slash(q.x, q.y + .6, q.z, q.face, '#ffd0e8', 2.8, { arc: 1.9 }); P.ring(p.x, q.y, p.z, '#ff7ab8', 1.8, .3); P.floatText(p.x, q.y + 1.8, p.z, 'FWUMP', '#ffd0e8'); P.tone(110, 40, .2, 'sine', .13); quake(P, .1);
        }
      }
    } });
  }
});

/* ====================================================================== 6. The Needle of Fates */
const needleCore = [['#ffd23d', .05, .07, .3, 0, .08, -.1, 1], ['#ffd23d', .05, .07, .3, 0, -.08, -.1, 1], ['#ffd23d', .05, .22, .07, 0, 0, -.27, 1],
  ['#ffe48a', .085, .085, .5, 0, 0, .3], ['#ffe48a', .07, .07, .46, 0, 0, .76], ['#fff2c0', .057, .057, .36, 0, 0, 1.14, 1], ['#ffffff', .042, .042, .26, 0, 0, 1.45, 1],
  ['#d8304a', .16, .16, .1, 0, 0, .09], ['#ff5a7a', .13, .13, .05, 0, 0, .19], ['#ff5a7a', .045, .045, .22, .05, 0, -.1], ['#ff5a7a', .045, .3, .045, .05, -.16, -.17]];
function threads(P, st) {
  const THREE = P.THREE, root = new THREE.Group();
  const lines = Array.from({ length: 6 }, () => strand(THREE, '#ffd23d'));
  const knots = Array.from({ length: 4 }, () => rigger(P.kit, [{ parts: [['#ffd23d', .2, .2, .2, 0, 0, 0, 1], ['#ff5a7a', .26, .07, .07, 0, 0, 0, 1], ['#ff5a7a', .07, .26, .07, 0, 0, 0, 1]] }]).root);
  root.add(...lines, ...knots);
  return prop(P, { root }, { x: 0, y: 0, z: 0, face: 0, life: 6.2, onEnd: s => { if (st.web === s) st.web = null; }, update(s, dt, t) {
    s.face = 0;
    const live = [];
    for (const [id, until] of st.sewn) { const f = find(P, id); if (!f || until <= st.clock) st.sewn.delete(id); else live.push(f); }
    if (!live.length) return false;
    const top = f => (f.y ?? 0) + .95;
    let n = 0;
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) if (j === i + 1 || (i === 0 && j === live.length - 1 && live.length > 2)) {
      const a = live[i], b = live[j], tug = st.tug > 0 ? .12 : .06;
      stretch(lines[n++], a.x, top(a), a.z, b.x, top(b), b.z, tug);
    }
    for (let i = n; i < lines.length; i++) lines[i].visible = false;
    knots.forEach((k, i) => { const f = live[i]; k.visible = !!f; if (!f) return; k.position.set(f.x, (f.y ?? 0) + 1.9 + sin(t * 5 + i) * .08, f.z); k.rotation.set(0, t * 3, .785); });
    st.tug = max(0, (st.tug ?? 0) - dt);
    if (Math.random() < dt * 20 && live.length > 1) { const i = Math.random() * (live.length - 1) | 0, k = Math.random(), a = live[i], b = live[i + 1]; P.emit(a.x + (b.x - a.x) * k, top(a), a.z + (b.z - a.z) * k, ['#ffffff', '#ffd23d'], { n: 1, speed: .2, up: .6, g: 0, life: .35, size: .1 }); }
  } });
}
const NEEDLE = legend({
  key: 'leg_fates', show: 1.5, name: 'The Needle of Fates', line: 'Hurt one. The others find out.', color: '#ffd23d', verb: 'stitched up',
  hold: 'low', style: 'thrust', windup: .12, recover: .2, cool: .5, pep: 9, damage: 56, range: 4.2, aim: 6, sfx: [1200, 2400, .09, 'sine'],
  model: needleCore,
  make: held(needleCore, [
    { at: [.05, -.3, -.17], parts: [['#ff5a7a', .04, .2, .04, 0, -.08, 0], ['#ff5a7a', .04, .04, .18, 0, -.18, -.07], ['#ff5a7a', .04, .14, .04, 0, -.24, -.15]] },
    { at: [0, 0, .12], parts: [['#d8304a', .2, .08, .08, 0, 0, 0], ['#d8304a', .08, .2, .08, 0, 0, 0], ['#ffffff', .05, .05, .05, .09, .09, .02, 1]] }
  ], { pose: (j, s, t) => { j[1].rotation.x = sin(t * 3.3) * .35 + (s.moving ? .5 : 0); j[1].rotation.z = sin(t * 2.1) * .2; j[2].rotation.z = t * 2 + (s.strike ?? 0) * 9; } }),
  passive(P, dt) { P.state.clock = (P.state.clock ?? 0) + dt; },
  onHit(P, foe, dmg) {
    const st = P.state, id = idOf(foe);
    if (!(st.sewn?.get(id) > st.clock)) return;
    for (const [other, until] of st.sewn) {
      if (other === id || until <= st.clock) continue;
      const f = find(P, other);
      if (!f) continue;
      st.tug = .15; P.hit(f, dmg * .35, { knock: 0, raw: true });
      P.fx.sparks(f.x, (f.y ?? 0) + 1, f.z, ['#ffd23d', '#ffffff'], 6, 4, 2);
    }
  },
  use(P, atk) {
    const st = P.state, g = P.goblin();
    st.clock ??= 0; st.sewn ??= new Map();
    const len = 4.2, sx = sin(atk.face), sz = cos(atk.face);
    const pierced = P.foes().filter(f => { const dx = f.x - g.x, dz = f.z - g.z, along = dx * sx + dz * sz, side = abs(dx * sz - dz * sx), r = f.r ?? .4; return along > -r && along < len + r && side < .55 + r; });
    pierced.sort((a, b) => hypot(a.x - g.x, a.z - g.z) - hypot(b.x - g.x, b.z - g.z));
    const chosen = pierced.slice(0, 4), taken = new Set(chosen.map(idOf));
    while (chosen.length && chosen.length < 4) {             // the thread leaps to whoever stands close
      let next = null;
      for (const c of chosen) { next = near(P, c.x, c.z, 3.2, taken); if (next) break; }
      if (!next) break;
      chosen.push(next); taken.add(idOf(next));
    }
    for (const f of chosen) st.sewn.set(idOf(f), st.clock + 6);
    while (st.sewn.size > 4) st.sewn.delete(st.sewn.keys().next().value);
    if (st.sewn.size && !st.web) st.web = threads(P, st);
    else if (st.web) st.web.t0 = st.clock;
    if (st.web && chosen.length && st.clock - (st.wove ?? -9) > 3) { st.web.end(); st.web = threads(P, st); st.wove = st.clock; }
    for (const f of pierced) P.hit(f, 56, { knock: 3 });
    const y = g.y + .8;
    for (let i = 1; i <= 10; i++) P.emit(g.x + sx * len * i / 10, y, g.z + sz * len * i / 10, i > 7 ? ['#ffffff'] : ['#ffd23d', '#fff2c0'], { n: 2, speed: .5, up: .4, g: 0, life: .22, size: .14 });
    P.fx.slash(g.x + sx * 1.6, y, g.z + sz * 1.6, atk.face, '#ffd23d', 2.2, { arc: .35, time: .14 });
    P.fx.sparks(g.x + sx * len, y, g.z + sz * len, ['#ffd23d', '#ffffff'], 10, 6, 2);
    if (chosen.length > 1) chord(P, [880, 1108, 1320, 1760].slice(0, chosen.length), .22, 'sine', .06, .045);
  }
});

/* ====================================================================== 7. Queen's Gambit */
const gambitCore = [['#3a2a4a', .09, .09, .24, 0, 0, -.04], ['#f4ecd8', .15, .15, .1, 0, 0, -.21], ['#e8b83a', .44, .1, .1, 0, 0, .11],
  ['#ffd23d', .06, .14, .06, -.19, .11, .11, 1], ['#ffd23d', .06, .14, .06, .19, .11, .11, 1], ['#ffd23d', .08, .2, .06, 0, .13, .11, 1],
  ['#f8f2e0', .075, .24, .18, 0, 0, .25], ['#2c2240', .08, .24, .18, 0, 0, .43], ['#f8f2e0', .075, .24, .18, 0, 0, .61], ['#2c2240', .08, .23, .18, 0, 0, .79], ['#f8f2e0', .075, .22, .18, 0, 0, .97],
  ['#2c2240', .065, .13, .1, 0, 0, 1.11], ['#ffd23d', .05, .06, .08, 0, 0, 1.2, 1], ['#b89aff', .045, .045, .9, 0, -.14, .61, 1]];
function queen(P) {
  const W = '#f8f2e0', gold = '#ffd23d';
  return rigger(P.kit, [{ parts: [[W, 1.5, .24, 1.5, 0, .12, 0, 0, 'stone'], [gold, 1.34, .12, 1.34, 0, .3, 0], [W, 1.1, .2, 1.1, 0, .46, 0], [W, .72, .8, .72, 0, .95, 0, 0, 'stone'], [W, .52, .6, .52, 0, 1.6, 0], [gold, .94, .12, .94, 0, 1.92, 0], [W, .7, .34, .7, 0, 2.15, 0], [W, .9, .2, .9, 0, 2.4, 0],
    [gold, .16, .42, .16, -.36, 2.66, -.36, 1], [gold, .16, .42, .16, .36, 2.66, -.36, 1], [gold, .16, .42, .16, -.36, 2.66, .36, 1], [gold, .16, .42, .16, .36, 2.66, .36, 1], ['#ff4a6a', .34, .34, .34, 0, 2.78, 0, 1],
    ['#b89aff', .16, .1, .05, -.15, 1.66, .28, 1], ['#b89aff', .16, .1, .05, .15, 1.66, .28, 1]] }]);
}
function tiles(P, x, z, face, len) {
  const n = max(2, Math.round(len)), rig = rigger(P.kit, Array.from({ length: n }, (_, i) => ({ at: [0, 0, len * (i + .5) / n],
    parts: [[i % 2 ? '#241c34' : '#f8f2e0', .62, .14, len / n * .94, -.33, .08, 0, 0, 'stone'], [i % 2 ? '#f8f2e0' : '#241c34', .62, .14, len / n * .94, .33, .08, 0, 0, 'stone'], ['#b89aff', 1.34, .045, .05, 0, .02, len / n * .47, 1]] })));
  let popped = false;
  prop(P, rig, { x, z, face, life: .7, update(s, dt, t) {
    rig.j.forEach((j, i) => {
      const u = t - i * .025, boom = t - .26;
      j.visible = u > 0;
      j.position.y = boom < 0 ? max(0, .25 - u * 2) : sin(min(1, boom / .3) * Math.PI) * (.5 + i * .06);
      j.rotation.z = boom < 0 ? 0 : boom * (i % 2 ? 3 : -3);
      j.scale.setScalar(boom < .18 ? 1 : max(.01, 1 - (boom - .18) / .25));
    });
    if (!popped && t >= .26) {
      popped = true;
      P.lane(s.x, s.z, face, len + .4, 1.7, { dmg: 28, knock: 11 });
      for (let i = 0; i < n; i++) { const p = ahead(s, face, len * (i + .5) / n); shaft(P, p.x, s.y, p.z, i % 2 ? '#b89aff' : '#fff6e0', .5, 2.6, .3); P.emit(p.x, s.y + .3, p.z, ['#f8f2e0', '#3a2a5a', '#b89aff'], { n: 9, speed: 4, up: 5, size: .2 }); }
      P.tone(160, 60, .2, 'square', .1); P.tone(900, 300, .12, 'triangle', .07); quake(P, .14);
    }
  } });
}
const GAMBIT = legend({
  key: 'leg_gambit', name: 'Queen’s Gambit', line: 'Three moves. Then she takes the board.', color: '#b89aff', verb: 'checkmated',
  hold: 'plain', style: 'thrust', windup: .06, recover: .2, cool: .5, pep: 9, damage: 28, range: 5, aim: 6.5, sfx: [700, 1400, .09, 'square'],
  model: gambitCore,
  make: held(gambitCore, [{ at: [0, .34, .11], parts: [['#ffd23d', .26, .06, .14, 0, 0, 0, 1], ['#ffd23d', .05, .11, .06, -.1, .07, 0, 1], ['#ffd23d', .05, .14, .06, 0, .09, 0, 1], ['#ffd23d', .05, .11, .06, .1, .07, 0, 1], ['#ff4a6a', .06, .06, .06, 0, .19, 0, 1]] }],
    { pose: (j, s, t) => { j[1].rotation.y = t * 1.6; j[1].position.y = .34 + sin(t * 2.6) * .035 + (s.wind ?? 0) * .1; } }),
  use(P, atk) {
    const st = P.state, g = P.goblin(), face = Math.round(atk.face / (TAU / 8)) * TAU / 8;
    const from = { x: g.x, y: g.y, z: g.z }, len = max(.8, reach(P, from, face, 5));
    P.ctx.lunge?.(sin(face) * len * 9, cos(face) * len * 9);
    tiles(P, from.x, from.z, face, len);
    for (let i = 0; i < 5; i++) P.emit(from.x + sin(face) * i, from.y + .7, from.z + cos(face) * i, ['#b89aff', '#ffffff'], { n: 5, speed: 1, up: .4, g: 0, life: .28, size: .16 });
    const run = st.run = (st.run ?? 0) + 1;
    st.moves = (st.moves ?? 0) + 1;
    P.later(2, () => { if (st.run === run) st.moves = 0; });
    if (st.moves < 3) {
      const y = from.y + 2;
      P.floatText(from.x, y, from.z, st.moves === 1 ? 'move' : 'CHECK', st.moves === 1 ? '#d8c8ff' : '#ffd23d');
      return;
    }
    st.moves = 0;
    const end = ahead(from, face, len), y = P.heightAt(end.x, end.z), rig = queen(P);
    P.ring(end.x, y, end.z, '#ffd23d', 3, .5);
    const shadow = sheer(P.THREE, new P.THREE.CircleGeometry(1, 20), '#10081c', .5, false); shadow.rotation.x = -Math.PI / 2; rig.root.add(shadow);
    let landed = false;
    P.tone(300, 1600, .34, 'sine', .08);
    prop(P, rig, { x: end.x, z: end.z, face: face + Math.PI, life: 1.3, update(s, dt, t) {
      const k = min(1, t / .42);
      s.y = y + 9 * (1 - k * k);
      shadow.position.y = y + .08 - s.y; shadow.scale.setScalar(.4 + k * .8);
      if (t > .95) rig.root.scale.setScalar(max(.01, 1 - (t - .95) / .35));
      if (!landed && k >= 1) {
        landed = true;
        P.circle(s.x, s.z, 3, { dmg: 100, knock: 18, st: ['stun'] });
        P.ring(s.x, y, s.z, '#ffd23d', 3, .45); P.ring(s.x, y, s.z, '#7a5ae0', 2, .35); puff(P, s.x, y + .5, s.z, '#b89aff', 3, .35);
        P.fx.scorch(s.x, y, s.z, 2.4, '#b89aff', 1.6); shaft(P, s.x, y, s.z, '#ffd23d', 1.4, 8, .5);
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; P.emit(s.x + sin(a) * 2.2, y + .2, s.z + cos(a) * 2.2, i % 2 ? '#241c34' : '#f8f2e0', { n: 4, speed: 1.5, up: 6, size: .32 }); }
        P.floatText(s.x, y + 3.6, s.z, 'CHECKMATE!', '#ffd23d');
        P.tone(70, 28, .6, 'sawtooth', .16); chord(P, [523, 659, 784, 1046], .5, 'square', .06, .05); quake(P, .4);
      }
    } });
  }
});

/* ====================================================================== 8. Swarm Sceptre */
const swarmCore = [['#a86a1c', .085, .085, .8, 0, 0, .25], ['#241a10', .11, .11, .08, 0, 0, .1], ['#241a10', .11, .11, .08, 0, 0, .45], ['#241a10', .05, .05, .15, 0, 0, -.21],
  ['#ffc21a', .32, .4, .32, 0, 0, .84], ['#ffd84a', .46, .22, .24, 0, 0, .84], ['#a86a10', .48, .07, .08, 0, 0, .84], ['#fff0a0', .14, .14, .36, 0, 0, .84, 1],
  ['#ffe86a', .08, .16, .08, 0, .27, .84, 1], ['#ffe86a', .06, .11, .06, -.11, .24, .84, 1], ['#ffe86a', .06, .11, .06, .11, .24, .84, 1],
  ['#e8f8ff', .28, .045, .2, -.34, .13, .74, 1], ['#e8f8ff', .28, .045, .2, .34, .13, .74, 1]];
const beeParts = [[0, 0, 0, .18, .16, .24, '#ffd23d'], [0, 0, -.02, .19, .17, .06, '#2a1c10'], [0, 0, -.13, .13, .12, .06, '#2a1c10'], [0, 0, .15, .12, .11, .09, '#2a1c10'], [-.11, .11, -.01, .12, .035, .1, '#cfe4ff'], [.11, .11, -.01, .12, .035, .1, '#cfe4ff']];
function swarmMesh(P) {
  const THREE = P.THREE, b = P.kit.builder(2.4), tmp = new THREE.Group();
  for (const q of beeParts) b.box(...q);
  const geo = b.mesh(tmp, P.kit.MATS.glow).geometry, mesh = new THREE.InstancedMesh(geo, P.kit.MATS.glow, 16);
  mesh.frustumCulled = false; mesh.count = 0;
  const root = new THREE.Group(); root.add(mesh);
  return { root, mesh };
}
const COURT = 4;                                            // bees it starts with
const beeCount = P => P.mine ? P.state.bees ?? COURT : 6;
const SWARM = legend({
  key: 'leg_swarmcrown', show: 1.55, name: 'Swarm Sceptre', line: 'Long live whoever is holding it.', color: '#ffd23d', verb: 'swarmed',
  hold: 'staff', style: 'cast', windup: .12, recover: .2, cool: .6, pep: 8, damage: 66, range: 9, aim: 9, sfx: [240, 320, .2, 'sawtooth'],
  model: swarmCore,
  make: held(swarmCore, [
    { at: [0, .13, .74], parts: [['#e8f8ff', .3, .04, .2, -.34, 0, 0, 1], ['#e8f8ff', .3, .04, .2, .34, 0, 0, 1]] },
    { at: [0, 0, .84], parts: [0, 1, 2].flatMap(i => { const a = i * TAU / 3, x = sin(a) * .36, y = cos(a) * .36; return [['#ffd23d', .09, .08, .12, x, y, 0, 1], ['#2a1c10', .1, .09, .035, x, y, 0], ['#f4ffff', .14, .025, .07, x, y + .06, 0, 1]]; }) }
  ], { hide: [11, 12], pose: (j, s, t) => { j[1].rotation.z = 0; j[1].scale.x = 1 - abs(sin(t * 26)) * .14; j[1].position.y = .13 + sin(t * 30) * .012; j[2].rotation.z = t * (3 + (s.wind ?? 0) * 9); } }),
  onKill(P, foe) {
    const st = P.state;
    if ((st.bees ?? COURT) >= 12) return;
    const i = st.bees = (st.bees ?? COURT) + 1;
    (st.fly ??= [])[i - 1] = { mode: 2, x: foe.x, y: (foe.y ?? 0) + .8, z: foe.z };
    P.emit(foe.x, (foe.y ?? 0) + 1, foe.z, ['#ffd23d', '#fff'], { n: 14, speed: 2.5, up: 4 });
    P.floatText(foe.x, (foe.y ?? 0) + 2, foe.z, '+bee', '#ffd23d'); P.tone(500, 900, .1, 'sawtooth', .05);
  },
  passive(P, dt) {
    const st = P.state;
    st.clock = (st.clock ?? 0) + dt; st.fly ??= [];
    if (!st.swarm) {
      const sw = swarmMesh(P), m = new P.THREE.Object3D();
      st.swarm = prop(P, sw, { x: 0, y: 0, z: 0, face: 0, life: 8, onEnd: () => { st.swarm = null; }, update(s, dt) {
        s.face = 0;
        const g = P.goblin(), n = beeCount(P), T = st.clock;
        sw.mesh.count = n;
        for (let i = 0; i < n; i++) {
          const b = st.fly[i] ??= { mode: 0, x: g.x, y: g.y + 1, z: g.z };
          const a = i * TAU / max(1, n) + T * 2.4, r = 1 + (i % 2) * .34;
          const home = { x: g.x + sin(a) * r, y: g.y + .95 + sin(T * 7 + i * 1.7) * .14 + (i % 3) * .18, z: g.z + cos(a) * r };
          let tx = home.x, ty = home.y, tz = home.z, face = a + 1.57;
          if (b.mode === 1) {
            const f = find(P, b.id);
            tx = f ? f.x : b.tx; ty = (f ? (f.y ?? 0) : g.y) + .85; tz = f ? f.z : b.tz;
          }
          if (b.mode === 0) { b.x = tx; b.y = ty; b.z = tz; }
          else {
            const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, d = hypot(dx, dy, dz) || .001, v = 15 * dt;
            face = atan(dx, dz);
            if (d <= v + .25) {
              if (b.mode === 1) {
                const f = find(P, b.id);
                if (f) { P.hit(f, 30, { knock: 2, dx, dz }); for (const v of P.foes()) if (idOf(v) !== b.id && hypot(v.x - f.x, v.z - f.z) < 1.6) P.hit(v, 20, { knock: 2 }); P.ring(f.x, P.heightAt(f.x, f.z), f.z, '#ffd23d', 1.6, .2); P.tone(900, 400, .05, 'square', .035); P.emit(b.x, b.y, b.z, ['#ffd23d', '#fff'], { n: 5, speed: 2 }); }
                b.mode = 2;
              } else b.mode = 0;
            } else { b.x += dx / d * v; b.y += dy / d * v; b.z += dz / d * v; if (Math.random() < .5) P.emit(b.x, b.y, b.z, '#ffd23d', { n: 1, speed: .1, up: 0, g: 0, life: .18, size: .08 }); }
          }
          m.position.set(b.x, b.y + sin(T * 31 + i) * .025, b.z); m.rotation.set(0, face, sin(T * 40 + i) * .25); m.scale.setScalar(1.35); m.updateMatrix();
          sw.mesh.setMatrixAt(i, m.matrix);
        }
        sw.mesh.instanceMatrix.needsUpdate = true;
      } });
    }
    const home = st.fly.filter((b, i) => i < beeCount(P) && b?.mode === 0).length;
    if (P.mine && home && (!st.guard || st.clock - st.guardAt > 7)) {      // one bee gives itself for each bolt
      st.guardAt = st.clock;
      const guard = st.guard = P.shield({ secs: 7.5, r: 1.3, onBlock(x, y, z) {
        st.bees = max(0, (st.bees ?? COURT) - 1); st.fly.splice(st.bees, 1);
        P.emit(x, y, z, ['#ffd23d', '#2a1c10', '#fff'], { n: 14, speed: 4, up: 3 }); P.tone(800, 200, .1, 'sawtooth', .07);
        if (!st.bees) { guard.done = true; st.guard = null; }
      } });
    }
    if (st.guard && !home) { st.guard.done = true; st.guard = null; }
  },
  use(P, atk) {
    const st = P.state, g = P.goblin(), n = beeCount(P), y = g.y + 1;
    if (!n) {                                                // no subjects yet: a sting
      const sx = sin(atk.face), sz = cos(atk.face);
      P.lane(g.x, g.z, atk.face, 2.7, .7, { dmg: 66, knock: 5 });
      for (let i = 1; i < 8; i++) P.emit(g.x + sx * i * .37, y - .2, g.z + sz * i * .37, i > 5 ? '#fff' : '#ffd23d', { n: 2, speed: .4, up: 0, g: 0, life: .2, size: .13 });
      P.fx.sparks(g.x + sx * 2.6, y - .2, g.z + sz * 2.6, ['#ffd23d', '#fff'], 10, 5, 2);
      return;
    }
    const ready = [];
    for (let i = 0; i < n; i++) if (st.fly?.[i]?.mode === 0) ready.push(st.fly[i]);
    const send = ready.slice(0, Math.ceil(n / 3));
    const foes = P.foes().filter(f => hypot(f.x - g.x, f.z - g.z) < 9)
      .sort((a, b) => hypot(a.x - g.x, a.z - g.z) + off(atan(a.x - g.x, a.z - g.z), atk.face) * 2 - hypot(b.x - g.x, b.z - g.z) - off(atan(b.x - g.x, b.z - g.z), atk.face) * 2).slice(0, 3);
    send.forEach((b, i) => {
      const f = foes[i % max(1, foes.length)], far = ahead(g, atk.face + (i - send.length / 2) * .25, 5);
      Object.assign(b, { mode: 1, id: f ? idOf(f) : null, tx: far.x, tz: far.z });
    });
    P.ring(g.x, g.y, g.z, '#ffd23d', 1.8, .3);
    chord(P, [220, 233, 247], .18, 'sawtooth', .04, .03);
  }
});

/* ====================================================================== 9. The Shaken Snowglobe */
const globeCore = [['#7a3a20', .42, .06, .42, 0, -.22, .3], ['#a85a30', .34, .12, .34, 0, -.14, .3], ['#e8b83a', .4, .05, .4, 0, -.06, .3], ['#ffffff', .36, .05, .36, 0, -.02, .3, 1],
  ['#e0483a', .14, .12, .13, -.07, .06, .3], ['#3a5ad8', .18, .07, .17, -.07, .15, .3], ['#ffe86a', .045, .05, .14, -.07, .055, .3, 1], ['#2a9a5a', .1, .14, .1, .1, .07, .32], ['#2a9a5a', .06, .09, .06, .1, .18, .32],
  ['#bfeaff', .2, .045, .24, 0, .43, .3, 1], ['#bfeaff', .045, .3, .045, 0, .17, .08, 1], ['#bfeaff', .045, .3, .045, 0, .17, .52, 1], ['#bfeaff', .045, .09, .09, 0, .36, .13, 1], ['#bfeaff', .045, .09, .09, 0, .36, .47, 1],
  ['#3a78c8', .045, .36, .38, -.19, .2, .3], ['#ffffff', .045, .045, .045, .09, .3, .39, 1], ['#ffffff', .045, .045, .045, .08, .26, .2, 1], ['#ffd23d', .06, .18, .06, 0, .54, .3, 1]];
function snowDome(P, st, x, z) {
  const THREE = P.THREE, R = 3.5, y = P.heightAt(x, z), root = new THREE.Group(), dome = new THREE.Group();
  const glass = sheer(THREE, new THREE.SphereGeometry(R, 18, 8, 0, TAU, 0, Math.PI / 2), '#7ac8ff', .17);
  const facets = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.SphereGeometry(R * 1.003, 10, 5, 0, TAU, 0, Math.PI / 2), 1), new THREE.LineBasicMaterial({ color: '#d8f4ff', transparent: true, opacity: .55 }));
  facets.userData.own = true;
  const floor = sheer(THREE, new THREE.CircleGeometry(R, 28), '#e8f8ff', .2); floor.rotation.x = -Math.PI / 2; floor.position.y = .06;
  const shine = sheer(THREE, new THREE.SphereGeometry(R * .97, 8, 5, 2.2, .5, .35, .7), '#ffffff', .3);
  dome.add(glass, facets, shine);
  const base = rigger(P.kit, [{ parts: Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return [i % 2 ? '#a85a30' : '#e8b83a', 1.14, .22, .24, sin(a) * (R + .08), .11, cos(a) * (R + .08), 0, 'wood', 0, a]; }) }]);
  root.add(dome, floor, base.root);
  const flakes = Array.from({ length: 30 }, (_, i) => { const a = P.rng() * TAU, d = Math.sqrt(P.rng()) * R * .92; return { x: sin(a) * d, z: cos(a) * d, y: P.rng() * 3, v: .5 + P.rng() * .6 }; });
  const flake = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .1, .1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), flakes.length), m = new THREE.Object3D();
  flake.userData.own = true; flake.frustumCulled = false; root.add(flake);
  let shake = 0;
  const actor = prop(P, { root }, { x, y, z, face: 0, life: 6, onEnd: () => { if (st.dome === actor) st.dome = null; }, update(s, dt, t) {
    s.face = 0;
    shake = max(0, shake - dt);
    const grow = min(1, t * 6), fadeOut = min(1, (6 - t) * 2), j = shake * .2;
    dome.scale.setScalar(grow); dome.position.set((Math.random() - .5) * j, 0, (Math.random() - .5) * j); dome.rotation.z = sin(t * 40) * shake * .08;
    glass.material.opacity = (.17 + shake * .25) * fadeOut; facets.material.opacity = .55 * fadeOut;
    flakes.forEach((f, i) => {
      f.y -= f.v * dt * (1 + shake * 4); if (f.y < .05) f.y += Math.min(2.8, Math.sqrt(max(.2, R * R - f.x * f.x - f.z * f.z)));
      const a = shake * 9, c = cos(a), sn = sin(a);
      m.position.set((f.x * c - f.z * sn) * grow, f.y * grow, (f.x * sn + f.z * c) * grow); m.scale.setScalar(1 + shake); m.updateMatrix(); flake.setMatrixAt(i, m.matrix);
    });
    flake.instanceMatrix.needsUpdate = true;
  } });
  actor.rattle = () => { shake = .9; };
  return actor;
}
const GLOBE = legend({
  key: 'leg_snowglobe', name: 'The Shaken Snowglobe', line: 'Lovely little village. Do not shake it.', color: '#9ad8ff', verb: 'snowed in',
  hold: 'gun', style: 'throw', windup: .2, recover: .24, cool: 1, pep: 30, againPep: 10, damage: 26, range: 8, aim: 8, againCool: .5, sfx: [1600, 900, .18, 'sine'],
  model: globeCore,
  make: held(globeCore, [
    { at: [0, .2, .3], parts: [['#bfeaff', .5, .34, .34, 0, 0, 0, 1], ['#bfeaff', .34, .46, .34, 0, 0, 0, 1], ['#bfeaff', .34, .34, .5, 0, 0, 0, 1]] },
    { at: [0, .2, .3], parts: [['#ffffff', .045, .045, .045, .15, .06, .05, 1], ['#ffffff', .045, .045, .045, -.14, -.03, -.09, 1], ['#ffffff', .045, .045, .045, .04, .13, -.14, 1], ['#ffffff', .045, .045, .045, -.08, .09, .14, 1]] }
  ], { hide: [14], built: r => fade(r.meshes.filter(m => m.parent === r.j[1]), .2), pose: (j, s, t) => { j[2].rotation.y = t * (1.2 + (s.wind ?? 0) * 12 + (s.strike ?? 0) * 14); j[0].rotation.z = sin(t * 30) * (s.wind ?? 0) * .12; } }),
  use(P, atk) {
    const st = P.state, g = P.goblin();
    if (atk.mv >= 10) {                                      // shake it
      const d = st.dome;
      if (!d || d.done) return;
      P.ctx.pep?.(-10);
      d.rattle();
      for (let i = 0; i < 40; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 3.3; P.emit(d.x + sin(a) * r, d.y + .3 + Math.random() * 2, d.z + cos(a) * r, ['#ffffff', '#bfeaff'], { n: 3, speed: 4, up: 1, g: 1, life: .8, size: .16 }); }
      P.circle(d.x, d.z, 3.5, { dmg: 45, st: ['freeze'], knock: 0 });
      for (const f of P.foes()) if (hypot(f.x - d.x, f.z - d.z) < 3.5 + (f.r ?? .4)) { iceBlock(P, f); }
      P.ring(d.x, d.y, d.z, '#5ab8ff', 3.5, .45); P.floatText(d.x, d.y + 3.8, d.z, 'SHAKE!', '#d8f4ff');
      for (let i = 0; i < 7; i++) P.tone(1400 + (i % 3) * 300, 900, .09, 'sine', .07, i * .055);
      quake(P, .2);
      return;
    }
    const t0 = front(P, g, atk.face, 8, .8), aim = t0 ? { x: t0.x, z: t0.z } : ahead(g, atk.face, max(1.5, reach(P, g, atk.face, 4.5)));
    const ball = rigger(P.kit, [{ parts: globeCore.filter((_, i) => i !== 14).map(b => [b[0], b[1], b[2], b[3], b[4], b[5] - .1, b[6] - .3, b[7]]) }]);
    const from = { x: g.x, y: g.y + 1.2, z: g.z };
    P.again(6.3, aim);
    prop(P, ball, { ...from, face: atk.face, life: .5, update(s, dt, t) {
      const k = min(1, t / .34);
      s.x = from.x + (aim.x - from.x) * k; s.z = from.z + (aim.z - from.z) * k; s.y = from.y + (P.heightAt(aim.x, aim.z) + .5 - from.y) * k + sin(k * Math.PI) * 2;
      ball.root.scale.setScalar(1 + k); ball.root.rotation.x += dt * 9;
      if (k < 1) return true;
      st.dome?.end();
      st.dome = snowDome(P, st, aim.x, aim.z);
      const y = P.heightAt(aim.x, aim.z), inside = f => hypot(f.x - aim.x, f.z - aim.z) < 3.5 + (f.r ?? .4) * .5;
      P.ring(aim.x, y, aim.z, '#9ad8ff', 3.5, .5); shaft(P, aim.x, y, aim.z, '#d8f4ff', 1.2, 5, .4);
      chord(P, [1046, 1318, 1568, 2093], .5, 'sine', .07, .08);
      const dome = st.dome;
      P.zone({ x: aim.x, z: aim.z, r: 3.5, life: 6, every: .5, delay: .1, onTick(area, list) {
        if (dome.done) return void area.end();
        for (const f of list) if (inside(f)) { P.hit(f, 26, { st: ['chill'], knock: 0 }); P.emit(f.x, (f.y ?? 0) + 1.7, f.z, ['#ffffff', '#9ad8ff'], { n: 5, speed: 1.6, up: 0, g: 6, life: .4 }); }
      } });
      const glass = P.shield({ secs: 6, x: aim.x, z: aim.z, r: 3.5, onBlock(x, by, z) { P.emit(x, by, z, ['#ffffff', '#9ad8ff'], { n: 10, speed: 3 }); P.tone(2200, 1800, .08, 'sine', .07); } });
      st.hook?.off();
      st.hook = P.onHit(6, (foe, dmg) => { if (!dome.done && inside(foe)) P.hit(foe, dmg * .4, { knock: 0, raw: true }); else if (dome.done) glass.done = true; });
      return false;
    } });
  }
});
// a frozen foe is shut in a block of ice for a moment
function iceBlock(P, f) {
  const THREE = P.THREE, r = (f.r ?? .4) + .12, h = r * 3, root = new THREE.Group();
  const block = sheer(THREE, new THREE.BoxGeometry(r * 2, h, r * 2), '#8ad8ff', .42, false);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(block.geometry), new THREE.LineBasicMaterial({ color: '#ffffff' })); edges.userData.own = true;
  block.position.y = edges.position.y = h / 2; root.add(block, edges);
  const id = idOf(f);
  prop(P, { root }, { x: f.x, z: f.z, face: .4, life: 1.2, update(s, dt, t) { const q = find(P, id); if (!q) return false; s.x = q.x; s.z = q.z; root.scale.setScalar(min(1, t * 10)); }, onEnd: s => P.emit(s.x, s.y + 1, s.z, ['#ffffff', '#8ad8ff'], { n: 12, speed: 4, up: 3, size: .2 }) });
}

/* ====================================================================== 10. Siege Teapot */
const potCore = [['#3a62c8', .07, .07, .22, 0, .16, .11], ['#3a62c8', .07, .32, .07, 0, 0, 0], ['#3a62c8', .07, .07, .22, 0, -.16, .11],
  ['#f8f4ee', .48, .36, .42, 0, 0, .43], ['#f8f4ee', .38, .46, .34, 0, 0, .43], ['#3a62c8', .5, .08, .44, 0, -.07, .43], ['#c8903a', .42, .06, .4, 0, .24, .43],
  ['#f8f4ee', .13, .13, .16, 0, -.02, .71], ['#f8f4ee', .12, .12, .12, 0, .07, .81], ['#c8903a', .14, .14, .08, 0, .15, .89],
  ['#c8903a', .09, .12, .09, -.14, .32, .31], ['#c8903a', .09, .12, .09, .14, .32, .31], ['#c8903a', .09, .12, .09, -.14, .32, .55], ['#c8903a', .09, .12, .09, .14, .32, .55],
  ['#ffd23d', .09, .13, .09, 0, .36, .43, 1], ['#3a62c8', .18, .14, .46, 0, .08, .43]];
function siegePot(P) {
  const W = '#f8f4ee', blue = '#3a62c8', bronze = '#c8903a', G = '#7ac84a';
  const leg = (x, z) => ({ at: [x, .46, z], parts: [[W, .22, .26, .22, 0, -.14, 0], [bronze, .3, .16, .38, 0, -.36, .05, 0, 'metal']] });
  const r = rigger(P.kit, [
    { parts: [] },
    { at: [0, .98, 0], parts: [[W, 1.3, .8, 1.14, 0, 0, 0], [W, 1.1, 1.02, .94, 0, 0, 0], [W, .94, .8, 1.34, 0, 0, 0], [blue, 1.34, .14, 1.18, 0, -.14, 0], [blue, .98, .14, 1.38, 0, -.14, 0],
      [blue, .24, .24, .05, 0, .16, .68], [blue, .1, .1, .05, -.28, .1, .68], [blue, .1, .1, .05, .28, .1, .68], [bronze, 1.0, .12, .9, 0, .54, 0, 0, 'metal'], ['#3a2418', .76, .06, .66, 0, .6, 0],
      ...[-.42, 0, .42].flatMap(x => [[bronze, .17, .2, .14, x, .68, -.4, 0, 'brick'], [bronze, .17, .2, .14, x, .68, .4, 0, 'brick']]), [bronze, .14, .2, .17, -.46, .68, 0, 0, 'brick'], [bronze, .14, .2, .17, .46, .68, 0, 0, 'brick'],
      [blue, .16, .14, .42, 0, .3, -.82], [blue, .16, .66, .14, 0, 0, -1], [blue, .16, .14, .38, 0, -.3, -.8]] },
    { in: 1, at: [0, -.04, .62], parts: [[W, .32, .32, .34, 0, .02, .14], [W, .26, .26, .3, 0, .18, .34], [W, .22, .22, .26, 0, .34, .5], [bronze, .3, .3, .12, 0, .45, .63, 0, 'metal'], ['#8a4a1a', .16, .16, .04, 0, .47, .7, 1]] },
    { in: 1, at: [0, .62, -.04], parts: [[G, .46, .4, .4, 0, .24, 0], [G, .24, .1, .06, -.34, .3, 0], [G, .24, .1, .06, .34, .3, 0], ['#fff6c8', .12, .1, .04, -.11, .29, .21, 1], ['#fff6c8', .12, .1, .04, .11, .29, .21, 1],
      ['#c8903a', .5, .12, .44, 0, .47, 0, 0, 'metal'], ['#ffd23d', .1, .16, .1, 0, .6, 0, 1]] },
    leg(-.42, .34), leg(.42, .34), leg(-.42, -.34), leg(.42, -.34)
  ]);
  return { root: r.root, meshes: r.meshes, pose(p = {}) {
    const run = p.run ?? 0, ph = (p.phase ?? 0) * .9, t = p.time ?? 0, pour = max(0, 1 - (t - (r.poured ?? -9)) * 3);
    for (let i = 0; i < 4; i++) { const q = ph + (i === 0 || i === 3 ? 0 : Math.PI); r.j[4 + i].rotation.x = sin(q) * .7 * run; r.j[4 + i].position.y = .46 + max(0, cos(q)) * .14 * run; }
    r.j[1].position.y = .98 + abs(sin(ph)) * .1 * run + sin(t * 4) * .025; r.j[1].rotation.set(pour * .2 + sin(ph * 2) * .03 * run, 0, sin(ph) * .1 * run);
    r.j[3].rotation.y = sin(t * 2) * .35 * (1 - pour); r.j[3].position.y = .62 + abs(sin(ph * 2)) * .06 * run;
    r.j[2].scale.setScalar(1 + pour * .12);
  }, pour(t) { r.poured = t; } };
}
function rideAgain(P, key = 'cd') { const g = P.goblin(); return P.state[key] > 0 ? ahead(g, g.face, 2) : null; }
function swat(P, atk, color, dmg = 30) {
  const g = P.goblin();
  P.cone(g.x, g.z, atk.face, 2.4, 1, { dmg, knock: 9 });
  P.fx.slash(g.x + sin(atk.face) * .3, g.y + .7, g.z + cos(atk.face) * .3, atk.face, color, 2, { arc: 2.2 });
}
function spray(P, atk) {
  const g = P.goblin(), a = atk.face, st = P.state, nx = g.x + sin(a) * 1.4, nz = g.z + cos(a) * 1.4;
  st.pot?.pour(st.clock ?? 0);
  P.cone(g.x, g.z, a, 4.4, .75, { dmg: 28, st: ['burn'], knock: 3 });
  for (let i = 0; i < 20; i++) {
    const d = a + (Math.random() - .5) * .7, sp = 6 + Math.random() * 7;
    P.emit(nx, g.y + 1.45, nz, i % 5 === 0 ? '#ffffff' : ['#e8902a', '#c8641a', '#ffc85a'], { n: 1, speed: 0, up: 0, g: 0, life: .06, size: .16 });
    const k = Math.random() * 2.8;
    P.emit(nx + sin(d) * k, g.y + 1.45 - k * k * .14, nz + cos(d) * k, ['#e8902a', '#c8641a', '#ffc85a'], { n: 1, speed: sp * .12, up: .5, g: 7, life: .32, size: .2 });
  }
  P.emit(g.x + sin(a) * 3.6, g.y + .4, g.z + cos(a) * 3.6, ['#ffffff', '#f0e4d8'], { n: 4, speed: 1.2, up: 2.4, g: -2, life: .6, size: .24 });
  P.tone(2400, 1200, .14, 'sawtooth', .03);
}
const TEAPOT = legend({
  key: 'leg_teapot', name: 'Siege Teapot', line: 'Short, stout, and here for your walls.', color: '#ffb44a', verb: 'steeped',
  hold: 'gun', style: 'cast', windup: .1, recover: .2, cool: .6, pep: 40, rideCool: 10, damage: 30, range: 4.4, againCool: .7, sfx: [420, 880, .2, 'square'],
  model: potCore,
  make: held(potCore, [{ at: [0, .24, .92], parts: [['#ffffff', .09, .09, .09, 0, .06, .02, 1], ['#ffffff', .12, .12, .12, .03, .2, .05, 1], ['#f0f0f8', .08, .08, .08, -.04, .33, 0, 1]] }],
    { pose: (j, s, t) => { j[1].position.y = .24 + (t * .5 % .22); j[1].scale.setScalar(.7 + (t * 2.2 % 1) * .5); j[1].rotation.y = t * 2; } }),
  again: P => rideAgain(P),
  passive(P, dt) { const st = P.state; st.clock = (st.clock ?? 0) + dt; if (st.cd > 0) st.cd -= dt; },
  use(P, atk) {
    const st = P.state, g = P.goblin();
    if (atk.mv >= 10) {                                      // still cooling: clonk them with it
      swat(P, atk, '#ffb44a'); P.emit(g.x + sin(atk.face), g.y + .8, g.z + cos(atk.face), ['#e8902a', '#ffc85a'], { n: 12, speed: 3, up: 3 }); P.tone(700, 500, .1, 'triangle', .08);
      return;
    }
    if (atk.mv === 4) return;                                // a late ride attack with no ride left
    st.cd = 10; st.clock ??= 0;
    const pot = st.pot = siegePot(P);
    P.ring(g.x, g.y, g.z, '#ffb44a', 2.2, .4);
    P.emit(g.x, g.y + 1, g.z, ['#ffffff', '#f0e4d8'], { n: 34, speed: 4, up: 3, g: -1, size: .3 });
    P.tone(500, 2200, .55, 'square', .06); chord(P, [392, 523, 659], .18, 'square', .06, .09);
    P.floatText(g.x, g.y + 3, g.z, 'TEA TIME!', '#ffb44a');
    let t = 0, steam = 0, step = 0;
    const ride = P.form({ secs: 6, speed: 1.2, armor: .4, rig: pot, cool: .2, attack: spray, tick(Q, dt) {
      const p = Q.goblin();
      t += dt; steam -= dt; step -= dt;
      if (steam <= 0) { steam = .1; Q.emit(p.x - sin(p.face) * .1, p.y + 2.35, p.z - cos(p.face) * .1, ['#ffffff', '#e8e8f4'], { n: 1, speed: .5, up: 1.6, g: -1.6, life: .7, size: .2 }); }
      if (step <= 0) { step = .28; if (Q.me().moving) { Q.ring(p.x, p.y, p.z, '#c8b098', 1.2, .25); Q.tone(90, 60, .06, 'square', .05); quake(Q, .03); } }
      if (t >= 5.9) {                                          // the big boil-over
        Q.circle(p.x, p.z, 3.4, { dmg: 90, knock: 18, st: ['burn'] });
        Q.ring(p.x, p.y, p.z, '#ffb44a', 3.4, .45); Q.ring(p.x, p.y, p.z, '#c8641a', 2.4, .35); puff(Q, p.x, p.y + 1, p.z, '#ffffff', 3.2, .35); shaft(Q, p.x, p.y, p.z, '#ffd8a0', 1.2, 7, .5); Q.fx.scorch(p.x, p.y, p.z, 2.6, '#c8641a', 1.8);
        Q.emit(p.x, p.y + 1, p.z, ['#f8f4ee', '#f8f4ee', '#3a62c8', '#c8903a'], { n: 46, speed: 9, up: 6, size: .34, life: 1 });
        Q.emit(p.x, p.y + .8, p.z, ['#e8902a', '#ffc85a'], { n: 40, speed: 7, up: 5, size: .2 });
        Q.tone(180, 30, .5, 'sawtooth', .15); Q.tone(2000, 500, .3, 'square', .05); quake(Q, .4);
        ride.end();
      }
    } });
  }
});

/* ====================================================================== 11. The Upside-Down Hammer */
const hammerCore = [['#6a449a', .095, .095, .86, 0, 0, .25], ['#2a1c40', .12, .12, .26, 0, 0, -.02], ['#d8a8ff', .14, .14, .09, 0, 0, -.2, 1],
  ['#9a94a8', .52, .3, .4, 0, .02, .86], ['#7a7488', .4, .2, .32, 0, .25, .86], ['#7a7488', .2, .15, .2, .05, .4, .88],
  ['#8a5430', .58, .09, .46, 0, -.17, .86], ['#6ad84a', .62, .08, .5, 0, -.25, .86], ['#6a4428', .055, .17, .055, .17, -.36, .86], ['#3aa83a', .18, .15, .18, .17, -.49, .86],
  ['#f8e4c4', .14, .11, .13, -.15, -.34, .86], ['#e0483a', .17, .07, .16, -.15, -.43, .86], ['#d8a8ff', .54, .045, .045, 0, .05, 1.07, 1], ['#d8a8ff', .045, .2, .045, 0, .05, 1.075, 1]];
const headParts = hammerCore.slice(3).map(b => [b[0], b[1], b[2], b[3], b[4], b[5], b[6] - .86, b[7]]);
const HAMMER = legend({
  key: 'leg_upsidedown', show: 1.4, name: 'The Upside-Down Hammer', line: 'Which way is down? Ask them in a second.', color: '#c88aff', verb: 'dropped upward',
  hold: 'shoulder', style: 'slam', windup: .28, recover: .34, cool: 1.6, pep: 24, damage: 180, range: 5, aim: 6, sfx: [90, 520, .34, 'sine'],
  model: hammerCore,
  make: held(hammerCore, [
    { at: [0, .1, .86], parts: [['#9a94a8', .1, .1, .1, -.36, .12, .08, 0, 'stone'], ['#7a7488', .08, .08, .08, .34, .3, -.12, 0, 'stone'], ['#9a94a8', .06, .06, .06, .12, .55, .16, 0, 'stone'], ['#d8a8ff', .045, .14, .045, -.2, .46, -.1, 1], ['#d8a8ff', .045, .1, .045, .26, .06, .22, 1]] }
  ], { pose: (j, s, t) => { j[1].position.y = .1 + (t * .35 % .2) + (s.wind ?? 0) * .2; j[1].rotation.y = t * .8; } }),
  use(P, atk) {
    const g = P.goblin(), f = front(P, g, atk.face, 5.5, .8), c = f ? { x: f.x, z: f.z } : ahead(g, atk.face, 2.6), y = P.heightAt(c.x, c.z);
    const THREE = P.THREE, R = 3.5;
    const lift = () => P.circle(c.x, c.z, R, { dmg: 0, knock: 0, st: ['launch'] });
    lift();
    const root = new THREE.Group();
    const well = sheer(THREE, new THREE.CylinderGeometry(R, R, 3.2, 24, 1, true), '#8a4aff', .22); well.position.y = 1.6;
    const floor = sheer(THREE, new THREE.CircleGeometry(R, 28), '#4a1a8a', .45, false); floor.rotation.x = -Math.PI / 2; floor.position.y = .07;
    const hoops = [0, 1, 2].map(() => { const h = sheer(THREE, new THREE.TorusGeometry(R, .06, 4, 32), '#d8a8ff', .8); h.rotation.x = Math.PI / 2; return h; });
    const head = rigger(P.kit, [{ parts: headParts }]).root; head.scale.setScalar(2.6); head.rotation.x = Math.PI;
    const rocks = rigger(P.kit, Array.from({ length: 10 }, (_, i) => ({ at: [0, 0, 0], parts: [[i % 3 ? '#8a849a' : '#8a5430', .34 - (i % 4) * .05, .28 - (i % 3) * .05, .3, 0, 0, 0, 0, 'stone'], ...(i % 3 ? [] : [['#6ad84a', .34, .07, .32, 0, -.16, 0]])] })));
    const spots = rocks.j.map((j, i) => { const a = i * 2.4 + P.rng(), d = .8 + P.rng() * (R - 1.1); return { x: sin(a) * d, z: cos(a) * d, v: .8 + P.rng() * .5 }; });
    root.add(well, floor, ...hoops, head, rocks.root);
    P.floatText(c.x, y + 3.2, c.z, 'UP you go', '#d8a8ff');
    P.ring(c.x, y, c.z, '#d8a8ff', R, .5); P.tone(80, 600, 1.1, 'sine', .09);
    let again = false, crashed = false;
    prop(P, { root }, { x: c.x, y, z: c.z, face: atk.face, life: 1.75, update(s, dt, t) {
      s.face = atk.face;
      const up = min(1, t / 1.2), fall = max(0, min(1, (t - 1.08) / .12));
      rocks.j.forEach((j, i) => { const q = spots[i]; j.position.set(q.x, (.15 + up * 2.4 * q.v) * (1 - fall) + .15, q.z); j.rotation.set(t * q.v * 2.4 * (1 - fall), i, t * 1.7 * (1 - fall)); });
      hoops.forEach((h, i) => { const k = (t * .9 + i / 3) % 1; h.position.y = .1 + k * 3; h.material.opacity = .8 * (1 - k) * (t < 1.2 ? 1 : 0); });
      well.material.opacity = t < 1.2 ? .14 + up * .14 : max(0, .28 - (t - 1.2) * .6);
      floor.material.opacity = t < 1.2 ? .45 : max(0, .45 - (t - 1.2) * .8);
      head.position.y = t < 1.08 ? 4 - min(1, t * 4) * .8 + sin(t * 9) * .08 : max(1.1, 3.2 - (t - 1.08) / .12 * 2.1);
      head.rotation.y = t * 2; head.visible = t < 1.55;
      if (t < 1.1 && Math.random() < .9) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R; P.emit(c.x + sin(a) * d, y + .2, c.z + cos(a) * d, ['#d8a8ff', '#ffffff', '#8a4aff'], { n: 2, speed: .2, up: 5, g: -5, life: .5, size: .14 }); }
      if (!again && t >= .55) { again = true; lift(); }
      if (!crashed && t >= 1.2) {
        crashed = true;
        for (const e of P.foes()) if (hypot(e.x - c.x, e.z - c.z) <= R + (e.r ?? .4)) {
          P.hit(e, 180, { dx: e.x - c.x, dz: e.z - c.z, knock: 9 });
          P.ring(e.x, P.heightAt(e.x, e.z), e.z, '#ffffff', 1.2, .25);
        }
        P.ring(c.x, y, c.z, '#d8a8ff', R + 1.4, .55); P.ring(c.x, y, c.z, '#7a4ae0', R, .35); P.ring(c.x, y, c.z, '#c8a878', R * .7, .3);
        puff(P, c.x, y + .4, c.z, '#b87aff', R, .35); P.fx.scorch(c.x, y, c.z, R * .8, '#c88aff', 2);
        for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; P.emit(c.x + sin(a) * R * .8, y + .2, c.z + cos(a) * R * .8, ['#8a849a', '#8a5430', '#c8a878'], { n: 4, speed: 4, up: 6, size: .28 }); }
        P.floatText(c.x, y + 3, c.z, 'KRAKOOM', '#ffffff');
        P.tone(65, 25, .7, 'sawtooth', .18); P.tone(320, 40, .3, 'square', .08); quake(P, .45);
      }
    } });
  }
});

/* ====================================================================== 12. Candle of Second Chances */
const candleCore = [['#a87a2a', .08, .08, .24, 0, 0, -.02], ['#e0aa3a', .05, .05, .2, 0, -.15, -.02], ['#e0aa3a', .05, .14, .05, 0, -.09, -.12], ['#d8a83a', .36, .36, .05, 0, 0, .12], ['#ffd86a', .28, .28, .08, 0, 0, .15],
  ['#f8f0d4', .16, .16, .62, 0, 0, .49], ['#fffaea', .2, .07, .09, 0, .06, .31], ['#fffaea', .05, .15, .08, .07, -.1, .57], ['#fffaea', .19, .19, .05, 0, 0, .79], ['#2a2030', .045, .045, .08, 0, 0, .85],
  ['#4ab8ff', .24, .24, .18, 0, .02, .98, 1], ['#bff2ff', .15, .15, .2, 0, .05, 1.11, 1], ['#ffffff', .08, .08, .17, 0, .07, 1.25, 1]];
function ghostFlame(P, st, x, z) {
  const THREE = P.THREE;
  const r = rigger(P.kit, [
    { parts: [['#f8f0d4', .5, .07, .5, 0, .04, 0], ['#f8f0d4', .2, .34, .2, 0, .2, 0], ['#d8a83a', .62, .04, .62, 0, .02, 0]] },
    { at: [0, .8, 0], parts: [['#2a8ae8', .5, .46, .5, 0, 0, 0, 1], ['#4ab8ff', .36, .7, .36, 0, .12, 0, 1], ['#bff2ff', .2, .5, .2, 0, .4, 0, 1], ['#ffffff', .1, .24, .1, 0, .72, 0, 1]] },
    { at: [0, .8, 0], parts: [['#0a2448', .1, .14, .06, -.11, .06, .27, 1], ['#0a2448', .1, .14, .06, .11, .06, .27, 1], ['#0a2448', .12, .06, .06, 0, -.11, .27, 1]] }
  ]);
  fade(r.meshes.filter(m => m.parent === r.j[1]), .72);
  const halo = sheer(THREE, new THREE.TorusGeometry(.75, .05, 4, 24), '#8ad8ff', .7); halo.rotation.x = Math.PI / 2; halo.position.y = .1; r.root.add(halo);
  let dot = 0;
  return prop(P, r, { x, z, face: 0, life: 6, onEnd: () => { if (st.ghost?.x === x && st.ghost?.z === z) st.ghost = null; }, update(s, dt, t) {
    const g = P.goblin(), d = hypot(g.x - s.x, g.z - s.z), ready = d > 3;
    s.face = atan(g.x - s.x, g.z - s.z);
    r.j[1].scale.set(1 + sin(t * 17) * .07, 1 + sin(t * 23) * .13 + (ready ? .15 : 0), 1 + cos(t * 19) * .07); r.j[1].rotation.y = sin(t * 3) * .5; r.j[2].position.y = .8 + sin(t * 3) * .05;
    const left = max(0, 1 - t / 6); halo.scale.setScalar(.35 + left * .9);
    if (Math.random() < dt * 14) P.emit(s.x, s.y + 1.4, s.z, ['#bff2ff', '#4ab8ff'], { n: 1, speed: .4, up: 1.4, g: -1.4, life: .7, size: .12 });
    dot -= dt;
    if (ready && dot <= 0) { dot = .12; const k = (t * 1.3) % 1; for (let i = 0; i < 3; i++) { const q = (k + i / 3) % 1; P.emit(g.x + (s.x - g.x) * q, g.y + .25, g.z + (s.z - g.z) * q, '#8ad8ff', { n: 1, speed: 0, up: 0, g: 0, life: .2, size: .13 }); } }
  } });
}
const CANDLE = legend({
  key: 'leg_secondwick', name: 'Candle of Second Chances', line: 'Go back and have another go.', color: '#8ad8ff', verb: 'snuffed',
  hold: 'plain', style: 'slash', windup: .14, recover: .18, cool: .5, pep: 9, damage: 36, range: 2.6, aim: 6, againCool: .55, sfx: [520, 180, .12, 'sawtooth'],
  model: candleCore,
  make: held(candleCore, [{ at: [0, .02, .9], parts: [['#4ab8ff', .24, .24, .18, 0, 0, .08, 1], ['#bff2ff', .15, .15, .2, 0, .03, .21, 1], ['#ffffff', .08, .08, .17, 0, .05, .35, 1], ['#4ab8ff', .06, .14, .06, 0, .17, .07, 1]] }],
    { hide: [10, 11, 12], pose: (j, s, t) => { const k = 1 + (s.strike ?? 0) * .8; j[1].scale.set(k + sin(t * 19) * .08, k + sin(t * 27) * .14, k + cos(t * 23) * .08); j[1].rotation.z = sin(t * 9) * .2; } }),
  again(P) {
    const q = P.state.ghost, g = P.goblin();
    return q && !q.actor.done && hypot(g.x - q.x, g.z - q.z) > 3 ? { x: q.x, z: q.z } : null;
  },
  onHurt(dmg, P) { const q = P.state.ghost; if (q && !q.actor.done) q.lost += dmg; },
  use(P, atk) {
    const st = P.state, g = P.goblin();
    if (atk.mv >= 10) {                                      // snap back
      const q = st.ghost, from = { x: g.x, y: g.y, z: g.z }, to = { x: atk.x, z: atk.z };
      const face = atan(to.x - from.x, to.z - from.z), len = hypot(to.x - from.x, to.z - from.z), y = P.heightAt(to.x, to.z);
      const lost = q?.lost ?? 0;
      q?.actor.end(); st.ghost = null;
      if (!solid(P, to.x, to.z)) P.ctx.place?.(to.x, to.z);
      P.lane(from.x, from.z, face, len + .6, 1.5, { dmg: 100, knock: 8, st: ['burn'] });
      if (lost > 0) P.ctx.heal?.(min(30, lost));
      const n = max(3, Math.ceil(len * 1.6)), flames = rigger(P.kit, Array.from({ length: n }, (_, i) => ({ at: [(i % 2 ? .16 : -.16), 0, len * (i + .5) / n],
        parts: [['#2a8ae8', .5, .4, .4, 0, .2, 0, 1], ['#4ab8ff', .3, .72, .28, 0, .38, 0, 1], ['#bff2ff', .15, .46, .15, 0, .6, 0, 1], ['#ffffff', .07, .2, .07, 0, .9, 0, 1]] })));
      fade(flames.meshes, .85);
      prop(P, flames, { x: from.x, y: from.y, z: from.z, face, life: 1.3, update(s, dt, t) {
        flames.j.forEach((j, i) => { const u = t - (n - 1 - i) * .012; const k = u < 0 ? .01 : min(1, u * 9) * max(.01, 1 - max(0, u - .7) / .55); j.scale.set(k, k * (1.1 + sin(t * 25 + i * 2.1) * .35), k); j.rotation.y = t * 4 + i; });
        if (Math.random() < .7) { const d = Math.random() * len; P.emit(from.x + sin(face) * d, from.y + .7, from.z + cos(face) * d, ['#bff2ff', '#4ab8ff'], { n: 2, speed: .6, up: 2.4, g: -2, life: .5 }); }
      } });
      for (let i = 0; i <= 3; i++) P.fx.scorch(from.x + sin(face) * len * i / 3, from.y, from.z + cos(face) * len * i / 3, .9, '#4ab8ff', 1.8);
      shaft(P, to.x, y, to.z, '#bff2ff', .9, 6, .45); P.ring(to.x, y, to.z, '#8ad8ff', 2, .4); P.ring(from.x, from.y, from.z, '#4ab8ff', 1.4, .35);
      P.floatText(to.x, y + 2.4, to.z, lost > 0 ? 'second chance!' : 'again!', '#bff2ff');
      chord(P, [1318, 988, 659, 988, 1318], .14, 'sine', .08, .045); P.tone(150, 500, .3, 'sawtooth', .07); quake(P, .2);
      return;
    }
    P.cone(g.x, g.z, atk.face, 2.6, 1.15, { dmg: 36, knock: 7 });
    P.fx.slash(g.x + sin(atk.face) * .3, g.y + .8, g.z + cos(atk.face) * .3, atk.face, '#4ab8ff', 2.3, { arc: 2.5 });
    for (let i = 0; i < 8; i++) { const a = atk.face - 1 + i * .28; P.emit(g.x + sin(a) * 1.8, g.y + .8, g.z + cos(a) * 1.8, ['#bff2ff', '#4ab8ff'], { n: 2, speed: .6, up: 2, g: -2, life: .4 }); }
    if (!st.ghost || st.ghost.actor.done) {
      st.ghost = { x: g.x, z: g.z, lost: 0 };
      st.ghost.actor = ghostFlame(P, st, g.x, g.z);
      P.ring(g.x, g.y, g.z, '#8ad8ff', 1.3, .4); P.tone(400, 1200, .25, 'sine', .07);
    }
  }
});

/* ====================================================================== 13. The Echo Lute */
const luteCore = [['#c0703a', .46, .13, .3, 0, -.02, .08], ['#c0703a', .36, .13, .46, 0, -.02, .1], ['#e8a860', .34, .05, .34, 0, .05, .08], ['#241208', .14, .045, .14, 0, .07, .11], ['#3a2010', .22, .06, .045, 0, .075, -.05],
  ['#7a421c', .09, .07, .56, 0, 0, .58], ['#7a421c', .13, .1, .16, 0, -.04, .91], ['#f8f0dc', .22, .045, .045, 0, -.04, .88], ['#f8f0dc', .22, .045, .045, 0, -.04, .96],
  ['#5affea', .04, .04, .86, -.055, .09, .42, 1], ['#5affea', .04, .04, .86, .055, .09, .42, 1], ['#5affea', .045, .22, .045, -.29, .02, .1, 1], ['#5affea', .045, .22, .045, .29, .02, .1, 1], ['#ff8ae0', .045, .14, .045, -.37, .02, .1, 1], ['#ff8ae0', .045, .14, .045, .37, .02, .1, 1]];
const noteBoxes = c => [[c, .26, .2, .14, -.08, -.18, 0, 1], [c, .07, .48, .07, .02, .02, 0, 1], [c, .2, .1, .07, .12, .2, 0, 1], ['#ffffff', .09, .07, .15, -.1, -.16, 0, 1]];
function ghostPlayer(P, k) {
  const c = '#8afff0', d = '#3ac8d8';
  const tool = k === 0 ? [['#ff8ae0', .5, .36, .3, 0, .62, .34, 1], ['#ffffff', .52, .06, .32, 0, .8, .34, 1], ['#ffffff', .05, .4, .05, -.34, 1, .3, 1], ['#ffffff', .05, .4, .05, .34, 1, .3, 1]]
    : k === 1 ? [['#ffd86a', .1, .1, .6, .1, 1.05, .45, 1], ['#ffd86a', .3, .3, .14, .1, 1.05, .8, 1]]
    : [['#ffb45a', .34, .4, .12, -.05, .66, .28, 1], ['#ffb45a', .5, .08, .08, .3, .86, .28, 1, 'plain', 0, 0, .45]];
  return rigger(P.kit, [{ parts: [[d, .16, .34, .2, -.14, .18, 0, 1], [d, .16, .34, .2, .14, .18, 0, 1], [c, .52, .46, .32, 0, .6, 0, 1], [c, .58, .48, .5, 0, 1.1, 0, 1], [c, .26, .12, .08, -.4, 1.16, 0, 1], [c, .26, .12, .08, .4, 1.16, 0, 1],
    ['#0a2440', .12, .1, .05, -.13, 1.14, .26, 1], ['#0a2440', .12, .1, .05, .13, 1.14, .26, 1], ['#0a2440', .2, .07, .05, 0, .96, .26, 1], [c, .15, .36, .17, -.36, .66, .1, 1], [c, .15, .36, .17, .36, .66, .1, 1], ...tool] }]);
}
const LUTE = legend({
  key: 'leg_echolute', name: 'The Echo Lute', line: 'The band broke up. They still turn up.', color: '#5affea', verb: 'encored',
  hold: 'gun', style: 'shot', windup: .06, recover: .16, cool: .45, pep: 8, damage: 32, range: 10, aim: 10, againCool: .5, sfx: [392, 392, .12, 'triangle'],
  model: luteCore,
  make: held(luteCore, [{ at: [0, .02, .1], parts: [['#5affea', .045, .22, .045, -.29, 0, 0, 1], ['#5affea', .045, .22, .045, .29, 0, 0, 1], ['#ff8ae0', .045, .14, .045, -.38, 0, 0, 1], ['#ff8ae0', .045, .14, .045, .38, 0, 0, 1], ['#5affea', .2, .045, .045, 0, .3, 0, 1]] }],
    { hide: [11, 12, 13, 14], pose: (j, s, t) => { j[1].scale.setScalar(1 + abs(sin(t * 5)) * .1 + (s.strike ?? 0) * .5); j[1].rotation.y = sin(t * 2) * .2; } }),
  passive(P, dt) { P.state.clock = (P.state.clock ?? 0) + dt; },
  again(P) {
    if ((P.state.n ?? 0) < 7) return null;
    const g = P.goblin();
    return front(P, g, g.face, 10, .8) ?? ahead(g, g.face, 5);
  },
  onHit(P, foe, dmg) {
    const st = P.state;
    if (st.replaying) return;
    st.log = (st.log ?? []).filter(v => st.clock - v.t < 3);
    st.log.push({ t: st.clock, id: idOf(foe), dmg });
  },
  use(P, atk) {
    const st = P.state, g = P.goblin(), chorus = atk.mv >= 10;
    st.clock ??= 0;
    st.n = chorus ? 0 : (st.n ?? 0) + 1;
    const scale = [523, 587, 659, 784, 880, 1046, 880, 784], color = chorus ? '#ff8ae0' : st.n % 2 ? '#5affea' : '#8ab4ff';
    P.tone(scale[st.n % 8], scale[st.n % 8], .28, 'triangle', .08);
    P.shot({ face: atk.face, speed: 13, range: 10, pierce: true, r: .42, dmg: 32, knock: 4, y: g.y + .85, mesh: P.model(noteBoxes(color), chorus ? 1.8 : 1.2),
      tick(k, t, dt) { if (Math.random() < dt * 30) P.emit(k.x, k.y + sin(t * 18) * .25, k.z, [color, '#fff'], { n: 1, speed: .3, up: .3, g: 0, life: .35, size: .11 }); } });
    P.ring(g.x, g.y, g.z, color, .9, .22);
    if (!chorus) return;
    const sums = new Map();
    for (const v of st.log ?? []) if (st.clock - v.t < 3) sums.set(v.id, (sums.get(v.id) ?? 0) + v.dmg);
    st.log = [];
    const spots = [[-1.5, -.6], [0, -1.5], [1.5, -.6]].map(([side, back]) => ({ x: g.x + cos(atk.face) * side + sin(atk.face) * back, z: g.z - sin(atk.face) * side + cos(atk.face) * back }));
    spots.forEach((q, i) => {
      const rig = ghostPlayer(P, i); fade(rig.meshes, .6);
      shaft(P, q.x, g.y, q.z, '#5affea', .55, 5, .5);
      prop(P, rig, { x: q.x, z: q.z, face: atk.face, life: 1.6, update(s, dt, t) {
        const k = min(1, t * 5) * min(1, (1.6 - t) * 3);
        rig.root.scale.set(k, k * (1 + sin(t * 12 + i * 2) * .08), k); s.y = P.heightAt(s.x, s.z) + abs(sin(t * 6 + i)) * .25; rig.root.rotation.z = sin(t * 6 + i * 2) * .18;
        if (Math.random() < dt * 8) P.emit(s.x, s.y + 2, s.z, ['#5affea', '#ff8ae0', '#ffd86a'], { n: 2, speed: 1, up: 2.5, g: -1, life: .7, size: .14 });
      } });
    });
    P.floatText(g.x, g.y + 2.8, g.z, 'CHORUS!', '#ff8ae0');
    [[262, 330, 392], [294, 370, 440], [392, 494, 587], [523, 659, 784]].forEach((c, i) => c.forEach(f => P.tone(f, f, .26, 'square', .035, .1 + i * .17)));
    let n = 0;
    for (const [id, sum] of sums) {
      const from = spots[n % 3], rig = rigger(P.kit, [{ parts: noteBoxes(n % 2 ? '#ff8ae0' : '#ffd86a') }]), wait = .25 + (n % 3) * .12;
      n++;
      rig.root.scale.setScalar(1.7);
      prop(P, rig, { x: from.x, y: g.y + 1.6, z: from.z, face: atk.face, life: 1.2, update(s, dt, t) {
        const f = find(P, id);
        rig.root.visible = t > wait;
        if (!f) return false;
        const k = max(0, min(1, (t - wait) / .28));
        s.x = from.x + (f.x - from.x) * k; s.z = from.z + (f.z - from.z) * k; s.y = g.y + 1.6 + ((f.y ?? 0) + .9 - g.y - 1.6) * k + sin(k * Math.PI) * 1.6;
        s.face += dt * 9;
        if (k > 0 && Math.random() < .7) P.emit(s.x, s.y, s.z, ['#ff8ae0', '#5affea'], { n: 1, speed: .2, up: 0, g: 0, life: .3, size: .14 });
        if (k < 1) return true;
        st.replaying = true; P.hit(f, sum * .5, { knock: 6, raw: true }); st.replaying = false;
        P.ring(f.x, P.heightAt(f.x, f.z), f.z, '#ff8ae0', 1.6, .3); puff(P, f.x, s.y, f.z, '#5affea', 1.3, .25); P.tone(1046, 523, .16, 'square', .06);
        return false;
      } });
    }
  }
});

/* ====================================================================== 14. The Grudge Shield */
const grudgeCore = [['#4a3525', .09, .26, .1, 0, 0, .07], ['#525870', .66, .8, .1, 0, .04, .18], ['#525870', .46, .14, .1, 0, -.43, .18], ['#525870', .22, .11, .1, 0, -.55, .18],
  ['#aab0c8', .76, .09, .14, 0, .47, .18], ['#aab0c8', .08, .84, .14, -.36, .04, .18], ['#aab0c8', .08, .84, .14, .36, .04, .18],
  ['#14101c', .2, .075, .06, -.17, .26, .255], ['#14101c', .2, .075, .06, .17, .26, .255], ['#14101c', .09, .08, .065, -.065, .2, .257], ['#14101c', .09, .08, .065, .065, .2, .257],
  ['#ff2a2a', .13, .08, .06, -.17, .13, .25, 1], ['#ff2a2a', .13, .08, .06, .17, .13, .25, 1], ['#14101c', .4, .14, .05, 0, -.17, .25], ['#f4ecd8', .08, .07, .06, -.12, -.13, .26], ['#f4ecd8', .08, .07, .06, .12, -.13, .26], ['#f4ecd8', .06, .06, .06, 0, -.21, .26]];
const grudgeRig = [{ parts: [...grudgeCore.filter((_, i) => i < 7 || i > 12), ['#ffd86a', .09, .09, .15, -.36, .47, .18], ['#ffd86a', .09, .09, .15, .36, .47, .18], ['#8a3a3a', .04, .3, .04, .2, -.02, .24, 0, 'plain', 0, 0, .6],
  ['#7a4a2a', .6, .1, .05, 0, .2, .11], ['#7a4a2a', .6, .1, .05, 0, -.2, .11], ['#ff4a2a', .045, .34, .03, -.1, .05, .12, 1, 'plain', 0, 0, .5], ['#ff4a2a', .045, .26, .03, .08, -.08, .12, 1, 'plain', 0, 0, -.7]] },
  { at: [0, .2, .25], parts: [['#14101c', .28, .08, .07, -.17, .03, .01, 0, 'plain', 0, 0, -.42], ['#14101c', .28, .08, .07, .17, .03, .01, 0, 'plain', 0, 0, .42]] },
  { at: [0, .12, .255], parts: [['#ff2a2a', .13, .08, .06, -.17, 0, 0, 1], ['#ff2a2a', .13, .08, .06, .17, 0, 0, 1], ['#ffd8a0', .05, .045, .065, -.15, 0, .005, 1], ['#ffd8a0', .05, .045, .065, .15, 0, .005, 1]] }];
const GRUDGE = legend({
  key: 'leg_grudge', show: 1.65, name: 'The Grudge Shield', line: 'It remembers every single one.', color: '#ff4a3a', verb: 'paid back',
  hold: 'plain', style: 'thrust', windup: .1, recover: .2, cool: 2, pep: 18, damage: 90, range: 2.4, aim: 9, sfx: [160, 110, .18, 'square'],
  model: sideOn(grudgeCore, .18),
  make: kit => {
    const r = rigger(kit, grudgeRig);
    return { root: r.root, meshes: r.meshes, pose(s = {}, t = s.time ?? 0) { const k = max(s.wind ?? 0, s.strike ?? 0); r.j[2].scale.set(1 + k * .3, 1 + k * .9 + max(0, sin(t * 2.3) - .9) * 4, 1); r.j[1].position.y = .2 - k * .03 + sin(t * 2.3) * .006; } };
  },
  use(P, atk) {
    const st = P.state, g = P.goblin(), THREE = P.THREE;
    P.cone(g.x, g.z, atk.face, 2.4, .95, { dmg: 90, knock: 15 });
    P.fx.slash(g.x + sin(atk.face) * .4, g.y + .7, g.z + cos(atk.face) * .4, atk.face, '#aab0c8', 1.9, { arc: 1.8 });
    st.eaten = 0;
    let bites = 0;
    const bite = (amount, x, y, z) => {
      st.eaten += amount; bites++;
      const p = P.goblin();
      P.emit(x ?? p.x + sin(p.face), y ?? p.y + .9, z ?? p.z + cos(p.face), ['#ff4a3a', '#ffd8a0'], { n: 16, speed: 4, up: 3 });
      P.floatText(p.x, p.y + 2.4, p.z, 'GRR ' + Math.round(st.eaten), '#ff6a4a'); P.tone(90 + bites * 30, 60, .14, 'square', .12);
    };
    P.buff({ secs: 1.2, speed: .6, block: dmg => bite(dmg) });
    P.shield({ secs: 1.2, r: 1.4, onBlock: (x, y, z) => bite(12, x, y, z) });
    const big = rigger(P.kit, grudgeRig);
    const shell = sheer(THREE, new THREE.SphereGeometry(1.15, 10, 8, Math.PI * .15, Math.PI * .7, .35, 2.1), '#ff4a3a', .2); big.root.add(shell);
    const cage = new THREE.LineSegments(new THREE.EdgesGeometry(shell.geometry, 1), new THREE.LineBasicMaterial({ color: '#ffb0a0', transparent: true, opacity: .7 })); cage.userData.own = true; big.root.add(cage);
    P.tone(70, 140, 1.15, 'sawtooth', .06);
    prop(P, big, { x: g.x, z: g.z, face: atk.face, life: 1.28, update(s, dt, t) {
      const p = P.goblin(), k = min(1, (st.eaten ?? 0) / 50);
      s.x = p.x + sin(p.face) * .75; s.z = p.z + cos(p.face) * .75; s.y = p.y + .85; s.face = p.face;
      const grow = min(1, t * 9);
      big.root.scale.setScalar(grow * (1.25 + k * .45 + (t > 1 ? (t - 1) : 0)));
      big.j[2].scale.set(1 + k * .5, 1 + k * 1.3 + (t > .95 ? 1 : 0), 1);
      shell.material.opacity = .16 + k * .25 + (t > .95 ? .25 : 0);
      if (t > .8 && Math.random() < .8) { const a = Math.random() * TAU; P.emit(s.x + cos(a) * cos(p.face) * 1.4, s.y + sin(a) * 1.2, s.z - cos(a) * sin(p.face) * 1.4, ['#ff4a3a', '#ffd8a0'], { n: 1, speed: .2, up: 0, g: 0, life: .15 }); }
    } });
    P.later(1.2, () => {                                     // and pay it all back
      const p = P.goblin();
      if (!p) return;
      const eaten = st.eaten ?? 0, dmg = min(360, 120 + 5 * eaten), aim = front(P, p, p.face, 12, .5), face = aim ? atan(aim.x - p.x, aim.z - p.z) : p.face;
      let len = 1.5; while (len < 12 && !P.ctx.shotBlocked?.(p.x + sin(face) * len, p.z + cos(face) * len, p.y + .8)) len += .4;
      const power = (dmg - 120) / 240, w = 1.4 + power * 1.4;
      P.lane(p.x, p.z, face, len, w, { dmg, knock: 16 });
      const root = new THREE.Group(), tube = (r, color, op) => { const m = sheer(THREE, new THREE.CylinderGeometry(r, r * 1.15, len, 12, 1, true), color, op); m.rotation.x = Math.PI / 2; m.position.z = len / 2 + .6; root.add(m); return m; };
      const outer = tube(w * .55, '#c81a2a', .5), mid = tube(w * .32, '#ff5a1a', .85), core = tube(w * .13, '#fff0c0', .95);
      const coils = [0, 1, 2, 3, 4].map(() => { const c = sheer(THREE, new THREE.TorusGeometry(w * .65, .06, 4, 18), '#ff9a2a', .9); root.add(c); return c; });
      prop(P, { root }, { x: p.x, y: p.y + .85, z: p.z, face, life: .55, update(s, dt, t) {
        const k = max(.01, t < .08 ? t / .08 : 1 - (t - .2) / .35 < 1 ? max(0, 1 - (t - .2) / .35) : 1);
        for (const m of [outer, mid, core]) m.scale.set(k * (1 + sin(t * 60) * .08), 1, k * (1 + sin(t * 60) * .08));
        coils.forEach((c, i) => { c.position.z = .6 + ((t * 2.4 + i / 5) % 1) * len; c.scale.setScalar(k); });
      } });
      for (let i = 1; i < len; i += 1) { P.emit(p.x + sin(face) * i, p.y + .8, p.z + cos(face) * i, ['#ff4a3a', '#ffd8a0', '#ffffff'], { n: 8, speed: 4, up: 3 }); P.fx.scorch(p.x + sin(face) * i, p.y, p.z + cos(face) * i, w * .45, '#ff4a3a', 1.3); }
      puff(P, p.x + sin(face), p.y + .85, p.z + cos(face), '#ff8a4a', 1.6 + power, .3); P.ring(p.x, p.y, p.z, '#ff4a3a', 2.2, .35);
      P.ctx.flash?.('#ff4a3a');
      P.floatText(p.x, p.y + 2.8, p.z, eaten > 0 ? 'PAYBACK ' + Math.round(dmg) : 'HMPH!', '#ff6a4a');
      P.tone(880, 60, .5, 'sawtooth', .14); P.tone(110, 45, .5, 'square', .1); quake(P, .25 + power * .3);
      st.eaten = 0;
    });
  }
});

/* ====================================================================== 15. The Paper Dragon */
const wyrmCore = [['#7a4a28', .065, .065, .5, 0, 0, .1], ['#ffd23d', .05, .17, .05, 0, -.11, -.13, 1], ['#fff8ee', .2, .2, .13, 0, .02, .41], ['#e83a3a', .19, .26, .1, 0, .08, .52], ['#fff8ee', .19, .21, .12, 0, .04, .63], ['#e83a3a', .21, .26, .1, 0, .11, .74],
  ['#e83a3a', .31, .25, .24, 0, .16, .92], ['#fff8ee', .21, .12, .18, 0, .13, 1.12], ['#fff8ee', .19, .065, .17, 0, .01, 1.09],
  ['#ffd23d', .055, .22, .055, -.1, .38, .86, 1], ['#ffd23d', .055, .22, .055, .1, .38, .86, 1], ['#5affea', .075, .075, .08, -.145, .21, 1.01, 1], ['#5affea', .075, .075, .08, .145, .21, 1.01, 1], ['#ffd23d', .05, .1, .13, 0, .33, .98, 1]];
function paperDragon(P) {
  const W = '#fff8ee', R = '#d82a34', G = '#ffc21a';
  const seg = i => ({ parts: [[R, .44 - i * .045, .38 - i * .038, .34, 0, 0, 0, 0, 'cloth'], [W, .36 - i * .045, .08, .36, 0, -.18 + i * .018, 0], [G, .06, .2 - i * .02, .2, 0, .24 - i * .03, 0, 1, 'plain', .6],
    ...(i === 5 ? [[W, .5, .04, .3, 0, 0, -.3, 0, 'plain', 0, .785], [R, .26, .05, .2, 0, .01, -.36, 0, 'plain', 0, .785]] : [])] });
  const wing = s => ({ in: 2, at: [s * .2, .1, 0], parts: [[W, .8, .05, .5, s * .42, 0, -.04], [R, .86, .07, .09, s * .44, .01, .22], [R, .06, .065, .5, s * .34, .006, -.08, 0, 'plain', 0, s * .35], [R, .06, .065, .42, s * .6, .006, -.1, 0, 'plain', 0, s * .5],
    [W, .34, .045, .28, s * .9, 0, -.18, 0, 'plain', 0, s * .5]] });
  return rigger(P.kit, [
    { parts: [[R, .62, .5, .5, 0, 0, 0, 0, 'cloth'], [R, .44, .24, .46, 0, .02, .44], [W, .3, .12, .16, 0, .1, .7], [W, .66, .1, .2, 0, .27, .14], ['#5affea', .17, .15, .1, -.21, .14, .26, 1], ['#5affea', .17, .15, .1, .21, .14, .26, 1], ['#14101c', .06, .08, .05, -.2, .13, .32], ['#14101c', .06, .08, .05, .2, .13, .32],
      [G, .09, .56, .09, -.22, .48, -.2, 1, 'plain', -.7], [G, .09, .56, .09, .22, .48, -.2, 1, 'plain', -.7], [G, .05, .05, .56, -.32, -.02, .66, 1, 'plain', 0, -.7], [G, .05, .05, .56, .32, -.02, .66, 1, 'plain', 0, .7], [W, .06, .09, .06, -.14, -.13, .58], [W, .06, .09, .06, .14, -.13, .58]] },
    { at: [0, -.19, .24], parts: [[R, .4, .09, .5, 0, -.04, .18], ['#ffd8a0', .24, .04, .32, 0, .02, .18, 1]] },
    ...[0, 1, 2, 3, 4, 5].map(seg),
    wing(-1), wing(1)
  ]);
}
const WYRM = legend({
  key: 'leg_paperwyrm', name: 'The Paper Dragon', line: 'Unfold with care. It bites along the creases.', color: '#ff8a4a', verb: 'papercut',
  hold: 'staff', style: 'cast', windup: .16, recover: .2, cool: .6, pep: 38, rideCool: 7, damage: 30, range: 6, aim: 7, againCool: .7, sfx: [800, 1600, .16, 'triangle'],
  model: wyrmCore,
  make: held(wyrmCore, [
    { at: [0, .02, .4], parts: [['#fff8ee', .2, .2, .13, 0, 0, .01], ['#e83a3a', .19, .26, .1, 0, .06, .12], ['#fff8ee', .19, .21, .12, 0, .02, .23], ['#e83a3a', .21, .26, .1, 0, .09, .34]] },
    { in: 1, at: [0, .12, .48], parts: [['#e83a3a', .31, .25, .24, 0, .02, .04], ['#fff8ee', .21, .12, .18, 0, -.01, .24], ['#fff8ee', .19, .065, .17, 0, -.13, .21],
      ['#ffd23d', .055, .22, .055, -.1, .24, -.02, 1], ['#ffd23d', .055, .22, .055, .1, .24, -.02, 1], ['#5affea', .075, .075, .08, -.145, .07, .13, 1], ['#5affea', .075, .075, .08, .145, .07, .13, 1], ['#ffd23d', .05, .1, .13, 0, .19, .1, 1]] }
  ], { hide: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], pose: (j, s, t) => { j[1].rotation.y = sin(t * 4) * .2; j[1].rotation.x = sin(t * 3) * .07 - (s.wind ?? 0) * .4; j[2].rotation.y = -sin(t * 4 - 1) * .35; } }),
  again: P => rideAgain(P),
  passive(P, dt) { const st = P.state; if (st.cd > 0) st.cd -= dt; },
  use(P, atk) {
    const st = P.state, g = P.goblin();
    if (atk.mv >= 10) {                                      // folded away: slap with the pleats
      swat(P, atk, '#ff8a4a'); P.emit(g.x + sin(atk.face), g.y + .9, g.z + cos(atk.face), ['#fff8ee', '#e83a3a'], { n: 14, speed: 3, up: 2, size: .2 }); P.tone(1500, 700, .08, 'triangle', .07);
      return;
    }
    st.cd = 7;
    const rig = paperDragon(P), head = rig.j[0], jaw = rig.j[1], segs = rig.j.slice(2, 8), wings = rig.j.slice(8), trail = [];
    rig.root.scale.setScalar(1);
    const start = { x: g.x, y: g.y + 1, z: g.z };
    let breath = .35, x = start.x, y = start.y, z = start.z, face = atk.face;
    P.emit(g.x, g.y + 1.2, g.z, ['#fff8ee', '#e83a3a', '#ffd23d'], { n: 40, speed: 5, up: 4, size: .24 }); puff(P, g.x, g.y + 1, g.z, '#ffd8a0', 2, .3);
    for (let i = 0; i < 5; i++) P.tone(600 + i * 180, 900 + i * 180, .08, 'triangle', .07, i * .06);
    prop(P, rig, { x: 0, y: 0, z: 0, face: 0, life: 5, update(s, dt, t) {
      s.face = 0;
      const p = P.goblin();
      let turn = atan(sin(p.face - face), cos(p.face - face));
      face += turn * min(1, dt * 7);
      let far = 2.5;
      while (far > .6 && solid(P, p.x + sin(face) * far, p.z + cos(face) * far)) far -= .4;
      const k = min(1, dt * 6);
      x += (p.x + sin(face) * far - x) * k; z += (p.z + cos(face) * far - z) * k; y += (p.y + 1.95 + sin(t * 4) * .22 - y) * k;
      head.position.set(x, y, z); head.rotation.set(sin(t * 4 + 1) * .08, face, -turn * .3); head.scale.setScalar(min(1.3, .2 + t * 4));
      wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (.15 + sin(t * 8) * .5); });
      trail.unshift({ x, y, z });
      if (trail.length > 90) trail.pop();
      segs.forEach((q, i) => {
        const back = .62 + i * .42, wig = sin(t * 9 - i * .9) * (.1 + i * .045), px = x - sin(face) * back + cos(face) * wig, pz = z - cos(face) * back - sin(face) * wig;
        const old = trail[min(trail.length - 1, (i + 1) * 4)];
        q.position.set((px + old.x - sin(face) * back * .3) / 2 + sin(face) * back * .15, y + sin(t * 7 - i * .9) * .18 - i * .05, (pz + old.z - cos(face) * back * .3) / 2 + cos(face) * back * .15);
        q.rotation.set(0, face + cos(t * 9 - i * .9) * .25, sin(t * 7 - i) * .2); q.scale.setScalar(min(1.25, max(.01, t * 5 - i * .3)));
      });
      breath -= dt;
      jaw.rotation.x = breath < .12 ? .6 : .2;
      if (breath <= 0) {
        breath = .2;
        const mx = x + sin(face) * .7, mz = z + cos(face) * .7;
        P.cone(x - sin(face) * .2, z - cos(face) * .2, face, 3.8, .8, { dmg: 24, knock: 3 });
        for (let i = 0; i < 14; i++) {
          const a = face + (Math.random() - .5) * .9, d = Math.random() * 2.8, h = y - .2 - d * .48;
          P.emit(mx + sin(a) * d, h, mz + cos(a) * d, i % 4 === 0 ? '#fff8ee' : ['#ff8a2a', '#ffd23d', '#e83a3a'], { n: 1, speed: 1.4, up: 1, g: -1, life: .3, size: .24 + d * .09 });
        }
        P.ring(p.x + sin(face) * 4.6, p.y, p.z + cos(face) * 4.6, '#ff8a4a', 1.2, .25);
        P.tone(260, 90, .12, 'sawtooth', .035);
      }
      if (t >= 4.9) {                                          // folds itself away
        P.emit(x, y, z, ['#fff8ee', '#e83a3a', '#ffd23d'], { n: 44, speed: 5, up: 3, size: .26, life: .9 });
        for (const q of segs) P.emit(q.position.x, q.position.y, q.position.z, ['#fff8ee', '#e83a3a'], { n: 6, speed: 3, up: 2, size: .2 });
        return false;
      }
    } });
  }
});

/* ====================================================================== 16. The Marble Heart */
const marbleCore = [['#a87a2a', .085, .085, .24, 0, 0, -.02], ['#e0aa3a', .2, .2, .07, 0, 0, .12], ['#e0aa3a', .05, .05, .26, -.22, 0, .27], ['#e0aa3a', .05, .05, .26, .22, 0, .27], ['#e0aa3a', .05, .05, .26, 0, -.22, .27], ['#e0aa3a', .05, .05, .26, 0, .22, .27],
  ['#ff2a5a', .12, .12, .12, -.065, .05, .41, 1], ['#ff2a5a', .12, .12, .12, .065, .05, .41, 1], ['#ff2a5a', .2, .09, .11, 0, -.025, .41, 1], ['#ff2a5a', .09, .09, .1, 0, -.105, .41, 1],
  ['#9ae8ff', .045, .045, .28, -.17, .17, .41, 1], ['#9ae8ff', .045, .045, .28, .17, -.17, .41, 1], ['#9ae8ff', .045, .045, .28, .17, .17, .41, 1], ['#9ae8ff', .045, .045, .28, -.17, -.17, .41, 1], ['#ffffff', .065, .065, .065, -.12, .14, .57, 1]];
const heartParts = s => [['#ff2a5a', .32 * s, .3 * s, .26 * s, -.17 * s, .12 * s, 0, 1], ['#ff2a5a', .32 * s, .3 * s, .26 * s, .17 * s, .12 * s, 0, 1], ['#ff2a5a', .52 * s, .22 * s, .26 * s, 0, -.07 * s, 0, 1], ['#ff2a5a', .26 * s, .2 * s, .24 * s, 0, -.25 * s, 0, 1], ['#ffd0dc', .1 * s, .1 * s, .27 * s, -.2 * s, .17 * s, 0, 1]];
function bigMarble(P) {
  const THREE = P.THREE, R = .85, root = new THREE.Group(), roll = new THREE.Group(); roll.position.y = R; root.add(roll);
  const glass = sheer(THREE, new THREE.SphereGeometry(R, 14, 10), '#9ae8ff', .3, false);
  const facets = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(R * 1.01, 1), 1), new THREE.LineBasicMaterial({ color: '#e8fcff', transparent: true, opacity: .5 })); facets.userData.own = true;
  const swirlA = sheer(THREE, new THREE.TorusGeometry(R * .66, .075, 4, 20, 4.2), '#5affea', .85, false), swirlB = sheer(THREE, new THREE.TorusGeometry(R * .66, .075, 4, 20, 4.2), '#ff8ab0', .85, false);
  swirlA.rotation.set(.7, 0, 0); swirlB.rotation.set(-.7, Math.PI, 1.2);
  const heart = rigger(P.kit, [{ parts: heartParts(1.05) }]).root;
  const shine = sheer(THREE, new THREE.SphereGeometry(R * .2, 6, 5), '#ffffff', .85); shine.position.set(-.34, R + .46, .46);
  roll.add(heart, swirlA, swirlB, glass, facets); root.add(shine);
  let spin = 0, last = 0;
  return { root, pose(p = {}) {
    const t = p.time ?? 0, dt = min(.1, max(0, t - last)); last = t;
    spin += dt * (2 + (p.run ?? 0) * 11);
    swirlA.parent.rotation.x = spin; heart.rotation.x = -spin;           // the glass rolls, the heart stays upright
    heart.scale.setScalar(1 + max(0, sin(t * 9)) * .14); heart.rotation.y = sin(t * 2) * .5;
    roll.position.y = R + abs(sin(t * 8)) * .05 * (p.run ?? 0);
  } };
}
const MARBLE = legend({
  key: 'leg_marble', name: 'The Marble Heart', line: 'Small, round, and nothing can touch it.', color: '#9ae8ff', verb: 'rolled flat',
  hold: 'plain', style: 'cast', windup: .1, recover: .2, cool: .6, pep: 40, rideCool: 9, damage: 30, range: 3, againCool: .7, sfx: [1100, 1800, .12, 'sine'],
  model: marbleCore,
  make: held(marbleCore, [
    { at: [0, 0, .41], parts: [['#bfefff', .46, .32, .32, 0, 0, 0, 1], ['#bfefff', .32, .46, .32, 0, 0, 0, 1], ['#bfefff', .32, .32, .46, 0, 0, 0, 1]] },
    { at: [0, 0, .41], parts: [['#ff2a5a', .12, .12, .12, -.065, .05, 0, 1], ['#ff2a5a', .12, .12, .12, .065, .05, 0, 1], ['#ff2a5a', .2, .09, .11, 0, -.025, 0, 1], ['#ff2a5a', .09, .09, .1, 0, -.105, 0, 1]] }
  ], { hide: [6, 7, 8, 9], built: r => fade(r.meshes.filter(m => m.parent === r.j[1]), .28), pose: (j, s, t) => { j[2].scale.setScalar(1 + max(0, sin(t * 7)) * .18 + (s.wind ?? 0) * .3); j[2].rotation.y = t * 1.3; } }),
  again: P => rideAgain(P),
  passive(P, dt) { if (P.state.cd > 0) P.state.cd -= dt; },
  use(P, atk) {
    const st = P.state, g = P.goblin();
    if (atk.mv >= 10) {                                      // cooling down: a little flick
      if (st.ride?.on) return;
      swat(P, atk, '#9ae8ff'); P.emit(g.x + sin(atk.face), g.y + .8, g.z + cos(atk.face), ['#9ae8ff', '#ff2a5a'], { n: 10, speed: 3 }); P.tone(1800, 1200, .06, 'sine', .08);
      return;
    }
    if (atk.mv === 4) return;
    st.cd = 9;
    const ball = bigMarble(P), struck = new Map();
    let t = 0;
    P.ring(g.x, g.y, g.z, '#9ae8ff', 2, .4); puff(P, g.x, g.y + .8, g.z, '#bfefff', 1.8, .3); P.emit(g.x, g.y + .8, g.z, ['#9ae8ff', '#ff8ab0', '#ffffff'], { n: 26, speed: 5, up: 3 });
    chord(P, [784, 988, 1318, 1760], .2, 'sine', .08, .06);
    st.ride = P.form({ secs: 4, speed: 1.6, invuln: true, rig: ball, cool: .6, end: () => free(ball.root),
      attack(Q, atk) { const p = Q.goblin(); Q.ctx.lunge?.(sin(atk.face) * 30, cos(atk.face) * 30); Q.ring(p.x, p.y, p.z, '#ff8ab0', 1.4, .25); Q.tone(300, 1200, .18, 'sine', .09); },
      tick(Q, dt) {
        const p = Q.goblin();
        t += dt;
        for (const f of Q.foes()) {
          const id = idOf(f);
          if (hypot(f.x - p.x, f.z - p.z) > .9 + (f.r ?? .4) || t - (struck.get(id) ?? -9) < .5) continue;
          struck.set(id, t);
          Q.hit(f, 70, { dx: f.x - p.x, dz: f.z - p.z, knock: 17 });
          puff(Q, f.x, (f.y ?? 0) + .8, f.z, '#bfefff', 1.1, .2); Q.floatText(f.x, (f.y ?? 0) + 2, f.z, 'clack!', '#bfefff'); Q.tone(1600, 700, .09, 'triangle', .1); quake(Q, .12);
        }
        Q.emit(p.x, p.y + .15, p.z, ['#9ae8ff', '#ff8ab0', '#ffffff'], { n: 1, speed: .8, up: 1, g: 2, life: .5, size: .17 });
        if (t >= 3.9) {                                        // shatter
          Q.circle(p.x, p.z, 3.1, { dmg: 90, knock: 18 });
          Q.ring(p.x, p.y, p.z, '#9ae8ff', 3.1, .45); Q.ring(p.x, p.y, p.z, '#ff2a5a', 2, .35); puff(Q, p.x, p.y + .8, p.z, '#ffffff', 2.8, .3); shaft(Q, p.x, p.y, p.z, '#ff6a8a', .9, 6, .45);
          Q.emit(p.x, p.y + .8, p.z, ['#bfefff', '#9ae8ff', '#ffffff'], { n: 50, speed: 10, up: 5, size: .26 });
          Q.emit(p.x, p.y + 1, p.z, ['#ff2a5a', '#ff8ab0'], { n: 20, speed: 4, up: 6, size: .22 });
          for (let i = 0; i < 6; i++) Q.tone(2600 - i * 280, 900, .12, 'triangle', .07, i * .028);
          quake(Q, .3);
          st.ride.end();
        }
      } });
  }
});

export const LEGENDS = [DOORSTEP, UNDERSTUDY, CHALK, BIGCATCH, SACK, NEEDLE, GAMBIT, SWARM, GLOBE, TEAPOT, HAMMER, CANDLE, LUTE, GRUDGE, WYRM, MARBLE];
