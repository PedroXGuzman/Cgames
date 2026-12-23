// Signature abilities for the 35 places of critters_a / critters_b, and one bigger one for each place's champion
// (CONTRACT3 COMBAT 9c). Data plus small hooks for abilities.js; imports nothing and touches THREE only through A.
// Every move carries its own prop (wind-up and effect) and a pose cue laid over the creature's own rig.
// Host: picks and moves monsters. Every device: draws the event and judges ONLY its own goblin.

const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const has = (ev, ...n) => ev.use.some(u => n.includes(u));
const GOLD = '#ffd23d', WHITE = '#ffffff', DARK = '#2a1b38', RED = '#e0342e', PINK = '#ff7ad1', WOOD = '#8a5a2b', PAPER = '#fff4e0', IRON = '#8a8ea0', CYAN = '#7ae8ff', LIME = '#7be05a', PURPLE = '#b06bff';

/* ---------- pose cues: added after the rig's own pose (crawl resets the root every frame, so nothing piles up) ----------
   k fills 0..1 during the wind-up, f drops 1..0 after the move goes off */
const step = (r, d) => { r.position.x += Math.sin(r.rotation.y) * d; r.position.z += Math.cos(r.rotation.y) * d; };
const size = (r, x, y, z = x) => { r.scale.x *= x; r.scale.y *= y; r.scale.z *= z; };
export const CUES = {
  rear: (r, k, f) => { r.rotation.x += -.45 * k + .6 * f; r.position.y += .18 * k; },
  bow: (r, k, f) => { r.rotation.x += -.25 * k + .95 * f; size(r, 1, 1 - .12 * f); },
  crouch: (r, k, f) => size(r, 1 + .2 * k - .1 * f, 1 - .32 * k + .35 * f),
  swell: (r, k, f) => { const s = 1 + .28 * k + .3 * f; size(r, s, 1 + .18 * k + .12 * f, s); },
  stretch: (r, k, f) => { size(r, 1 - .14 * k, 1 + .4 * k); r.position.y += Math.sin(f * PI) * .55; },
  spin: (r, k, f) => { r.rotation.y += k * k * TAU * 2 + f * f * TAU; },
  shake: (r, k, f, t) => { r.position.x += Math.sin(t * 52) * .1 * k; r.rotation.z += Math.sin(t * 37) * .18 * k + Math.sin(t * 20) * .2 * f; },
  lunge: (r, k, f) => { step(r, .7 * Math.sin(f * PI) - .35 * k); r.rotation.x += -.2 * k + .5 * f; },
  tilt: (r, k, f) => { r.rotation.z += .42 * k - .5 * f; r.position.y += .1 * k; },
  sway: (r, k, f, t) => { r.rotation.z += Math.sin(t * 9) * .26 * Math.max(k, f); r.position.y += .08 * k; },
  hop: (r, k, f) => { r.position.y += .55 * k + Math.sin(f * PI) * .8; },
  sink: (r, k, f) => { r.position.y += -.5 * k + .45 * f; size(r, 1 + .1 * k, 1 - .2 * k); },
  flip: (r, k, f) => { const u = Math.max(clamp(k * 1.6), f); r.rotation.z += PI * u; r.position.y += 1.3 * u * r.scale.y; },
  clap: (r, k, f) => { size(r, 1 + .3 * f, 1 + .25 * k - .5 * f); r.rotation.x += -.3 * k; },
  beam: (r, k, f, t, c) => { r.rotation.y += c.turn; r.rotation.x -= .2 * k; },
  ell: (r, k, f, t, c) => { r.position.x += c.ox; r.position.z += c.oz; r.rotation.z += .25 * k; }
};
function cue(A, ev, name, extra) {
  const m = A.mob(ev.mob), rig = m?.rig;
  if (!rig?.pose || !name) return;
  if (!rig.cued) {
    const pose = rig.pose;
    rig.cued = true;
    rig.pose = (mm, t) => { pose(mm, t); const c = mm.sigCue; if (c && c.left-- > 0) CUES[c.name](rig.root, c.k, c.f, t, c); };
  }
  const t = ev.t - ev.wind;
  m.sigCue = { name, k: ev.fired ? 0 : clamp(ev.t / ev.wind), f: ev.fired ? clamp(1 - t / .6) : 0, left: 2, ...extra };
}

/* ---------- little helpers for the hooks ---------- */
// boxes: [x, y, z, w, h, d, color, opacity]
function prop(A, ev, boxes, s = 1) {
  const g = A.own(ev, new A.THREE.Group());
  for (const [x, y, z, w, h, d, c, o] of boxes) A.box(g, c, w * s, h * s, d * s, x * s, y * s, z * s, o);
  return g;
}
const ground = (A, x, z) => A.heightAt(x, z);
const gap = (A, x, z) => Math.hypot(A.me.x - x, A.me.z - z);
const where = (A, ev) => { const m = A.mob(ev.mob); return m ? { x: m.x, z: m.z, y: m.y ?? ground(A, m.x, m.z), h: m.target?.height ?? 1.6 * (m.scale ?? 1), s: m.scale ?? 1, face: m.face ?? ev.dir } : { x: ev.x, z: ev.z, y: ev.y, h: 1.6, s: 1, face: ev.dir }; };
const statusesOn = (A, q, i) => i === 0 ? Object.values(A.S.current()).filter(Boolean) : A.S.read(typeof q.zs === 'string' ? q.zs : typeof q.z === 'string' ? q.z : '');
const mine = (A, ev, ...keys) => Object.values(A.S.current()).find(s => s && keys.includes(s.key) && (s.src || 0) === ev.mob);
const holders = (A, ev, keys) => A.party().map((q, i) => statusesOn(A, q, i).some(s => keys.includes(s.key) && (s.src || 0) === ev.mob) ? (i ? q : A.me) : null).filter(Boolean);
const mates = A => A.party().slice(1).filter(q => q.alive !== false);
const hash = peer => { let h = 0x811c9dc5; for (const c of String(peer)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h.toString(36).slice(-3).padStart(3, '0'); };
const attacking = A => A.me.attackT >= 0 || A.me.castT >= 0;
const after = ev => ev.t - ev.wind;
const first = (ev, key) => ev.data[key] ? false : (ev.data[key] = true);
const keep = (ev, seconds) => { ev.end = Math.max(ev.end, ev.wind + seconds); };
// how far a goblin could walk in a straight line: no gap, wall or ledge on the way
const runTo = (A, x, z, dir, len) => {
  let d = 0, y = ground(A, x, z);
  while (d < len) {
    const e = Math.min(len, d + .35), px = x + Math.sin(dir) * e, pz = z + Math.cos(dir) * e, py = ground(A, px, pz);
    if (!A.footing(px, pz) || Math.abs(py - y) > .5) break;
    d = e; y = py;
  }
  return d;
};
// the first safe spot at one of these distances, searching round from the angle given
function spotNear(A, x, z, angle, dists) {
  for (const d of dists) for (let i = 0; i < 8; i++) {
    const a = angle + i * TAU / 8;
    if (runTo(A, x, z, a, d) >= d - .01) return [x + Math.sin(a) * d, z + Math.cos(a) * d];
  }
  return null;
}
const circle = (A, g, x, z, r, color, opacity = .28) => { A.flatMesh(g, A.discGeo, color, opacity, r, x, ground(A, x, z) + .1, z); A.flatMesh(g, A.rimGeo, color, .9, r, x, ground(A, x, z) + .13, z); };
const goblinShape = (c, o) => [[0, .42, 0, .4, .5, .28, c, o], [0, .92, 0, .52, .44, .42, c, o], [-.36, 1, 0, .22, .12, .06, c, o], [.36, 1, 0, .22, .12, .06, c, o], [-.1, .08, 0, .14, .18, .18, c, o], [.1, .08, 0, .14, .18, .18, c, o]];
// runs `then` once, when the hold this monster put on my goblin ends (left = seconds it still had)
const onRelease = (key, then) => (A, ev, dt) => {
  const s = mine(A, ev, key);
  if (s) ev.data.held = s.left;
  else if (ev.data.held !== undefined && first(ev, 'freed') && !(A.me.dead > 0)) then(A, ev, ev.data.held);
};

/* ---------- the prop of a move ----------
   wind: boxes that grow while it winds up, held at 'head' (default) | 'mouth' | 'orbit' | 'back' | 'spot'
   act: what `b` (default wind) does once it fires:
     fly · ring · burst · spot · mob · orbit · dust (dropped behind a runner) · shots · zones · hold (on a caught goblin) · rope */
const HELD = ['hold', 'rope'];
function reach(A, ev) {
  if (has(ev, 'lane')) return A.val(ev, 'lane', 'len');
  if (has(ev, 'charge')) return ev.run;
  for (const u of ev.use) { const r = A.val(ev, u, 'r'); if (r) return r; }
  return 2;
}
function windShow(A, ev, o) {
  if (!o.wind) return;
  const at = o.at ?? 'head', n = at === 'orbit' ? o.n ?? 4 : 1;
  if (!ev.data.wg?.[0].parent) ev.data.wg = Array.from({ length: n }, () => prop(A, ev, o.wind, o.s));
  const m = where(A, ev), k = clamp(ev.t / ev.wind);
  ev.data.wg.forEach((g, i) => {
    let x = m.x, z = m.z, y = m.y + m.h + .35 + Math.sin(ev.t * 8) * .06;
    if (at === 'mouth') { x += Math.sin(ev.dir) * .7 * m.s; z += Math.cos(ev.dir) * .7 * m.s; y = m.y + m.h * .55; }
    else if (at === 'back') { x -= Math.sin(ev.dir) * .65 * m.s; z -= Math.cos(ev.dir) * .65 * m.s; y = m.y + m.h * .6; }
    else if (at === 'spot') { x = ev.x2; z = ev.z2; y = ground(A, x, z) + .08; }
    else if (at === 'orbit') { const a = i / n * TAU + ev.t * (2 + k * 5); x += Math.sin(a) * m.s; z += Math.cos(a) * m.s; y = m.y + m.h * (.2 + k * .7); }
    g.position.set(x, y, z); g.rotation.y = at === 'head' ? ev.dir + ev.t * (o.turn ?? 0) : ev.dir;
    g.scale.setScalar((.35 + .65 * k) * (o.wide ? m.s * .8 : Math.max(1, m.s * .55)));      // a champion's prop is bigger
  });
}
function actBuild(A, ev, o) {
  const act = o.act;
  if (!act) return;
  const boxes = o.b ?? o.wind;
  if (act === 'shots') {                                      // the creature's own missile in place of the plain block
    for (const g of ev.shots ?? []) { for (const c of g.children) c.visible = false; for (const [x, y, z, w, h, d, c, op] of boxes) A.box(g, c, w, h, d, x, y, z, op); }
    return;
  }
  if (act === 'zones') {                                      // one prop on each spot; `strip` keeps only that many of the plain marks
    for (const z of ev.zones ?? []) {
      z.g?.children.forEach((c, i) => { if (i >= (o.strip ?? 99)) c.visible = false; });
      prop(A, ev, boxes, o.s).position.set(z.x, ground(A, z.x, z.z), z.z);
    }
    return;
  }
  if (act === 'hold' || act === 'rope') { ev.data.ag = []; return; }
  const n = act === 'ring' || act === 'burst' ? o.n ?? 8 : act === 'orbit' ? o.n ?? 4 : act === 'dust' ? 7 : 1;
  ev.data.ag = Array.from({ length: n }, () => prop(A, ev, boxes, o.s));
  if (act === 'dust') for (const g of ev.data.ag) g.visible = false;
}
function actShow(A, ev, o) {
  const act = o.act, list = ev.data.ag, t = after(ev);
  if (!act || !list) return;
  const m = where(A, ev), big = o.wide ? m.s : 1;
  if (act === 'hold' || act === 'rope') {
    const who = holders(A, ev, o.keys ?? String(ev.move.status).split('+'));
    const per = act === 'rope' ? 7 : 1;
    while (list.length < who.length * per) list.push(prop(A, ev, act === 'rope' ? [[0, 0, 0, .12, .12, .12, o.line ?? PAPER]] : o.b ?? o.wind, o.s));
    list.forEach((g, i) => {
      const q = who[Math.floor(i / per)];
      g.visible = !!q;
      if (!q) return;
      const y = (q === A.me ? A.me.y : q.y) ?? ground(A, q.x, q.z);
      if (act === 'hold') { g.position.set(q.x, y + (o.y ?? 0), q.z); g.rotation.y = t * (o.turn ?? 0); return; }
      const u = (i % per + .5) / per;
      g.position.set(m.x + (q.x - m.x) * u, (m.y + m.h * .6) * (1 - u) + (y + .7) * u - Math.sin(u * PI) * .2, m.z + (q.z - m.z) * u);
    });
    return;
  }
  const leapt = has(ev, 'leap', 'blink', 'vanish', 'burrow');
  const ox = leapt ? ev.x2 : m.x, oz = leapt ? ev.z2 : m.z;
  list.forEach((g, i) => {
    if (act === 'fly') {
      const d = reach(A, ev) * clamp(t / (o.time ?? .28));
      g.position.set(ev.x + Math.sin(ev.dir) * d, ev.y + (o.y ?? .8), ev.z + Math.cos(ev.dir) * d); g.rotation.y = ev.dir; g.scale.setScalar((1 + t * .5) * big);
    } else if (act === 'ring') {
      const a = i / list.length * TAU, r = .8 + (reach(A, ev) - .8) * clamp(t / (o.time ?? .6));
      g.position.set(ev.x + Math.sin(a) * r, ground(A, ev.x, ev.z) + (o.y ?? .5), ev.z + Math.cos(a) * r); g.rotation.y = a;
    } else if (act === 'burst') {
      const a = i / list.length * TAU + i, r = .4 + t * 4;
      g.position.set(ox + Math.sin(a) * r, ground(A, ox, oz) + Math.max(.1, .7 + t * 4 - t * t * 9), oz + Math.cos(a) * r); g.rotation.set(t * 9 + i, a, 0);
    } else if (act === 'spot') {
      g.position.set(ox, ground(A, ox, oz) + (o.y ?? 0), oz); g.rotation.y = ev.dir; g.scale.setScalar((.6 + .6 * Math.sin(clamp(t / .45) * PI * .75)) * big);
    } else if (act === 'mob') {
      g.position.set(m.x, m.y + (o.y ?? 0), m.z); g.rotation.y = m.face; g.scale.setScalar(big);
    } else if (act === 'orbit') {
      const a = i / list.length * TAU + t * 4;
      g.position.set(m.x + Math.sin(a) * 1.1 * m.s, m.y + m.h * .55 + Math.sin(a * 2 + t * 3) * .2, m.z + Math.cos(a) * 1.1 * m.s); g.rotation.y = a;
    } else if (act === 'dust') {
      const every = .1, k = Math.floor(t / every);
      if (k < list.length && i === k && !g.visible) { g.visible = true; g.position.set(m.x, m.y + .05, m.z); g.rotation.y = m.face; }
    }
  });
}
// is the caster beaten? (a guest may not have met it yet, so only a monster once seen counts as gone)
function down(A, ev) {
  const m = A.mob(ev.mob);
  if (m) { ev.data.seen = true; return !!m.dead || m.hp <= 0; }
  return !!ev.data.seen;
}
// its zones, shots, chasers and late strikes all stop; hooks.gone gives back what it was holding on to
function callOff(A, ev, gone) {
  if (ev.data.off) return;
  ev.data.off = true; ev.end = ev.t; ev.zones = []; ev.done.add('hit');
  gone?.(A, ev);
}
// a lasting floor patch stops at its own life even while the event lives on for something else
const retire = ev => { for (const z of ev.zones ?? []) if (z.g) z.g.visible = false; ev.zones = []; };
// a filled wedge on the floor, the same shape the engine uses for a cone
const wedges = new WeakMap();
function wedge(A, g, x, z, dir, r, arc, color, opacity) {
  if (!wedges.has(A.THREE)) wedges.set(A.THREE, new Map());
  const list = wedges.get(A.THREE), key = arc.toFixed(2);
  if (!list.has(key)) list.set(key, new A.THREE.CircleGeometry(1, 20, -PI / 2 - arc, arc * 2));
  const w = new A.THREE.Group(); w.position.set(x, ground(A, x, z) + .1, z); w.rotation.y = dir; g.add(w);
  A.flatMesh(w, list.get(key), color, opacity, r, 0, 0, 0);
}
// a monster that is underground or nowhere: its landing circle stays on the floor until it comes up
function landing(A, ev) {
  const u = ev.use.find(n => n === 'burrow' || n === 'vanish');
  if (!u) return;
  const g = ev.data.land = A.own(ev, new A.THREE.Group());
  circle(A, g, ev.x2, ev.z2, A.val(ev, u, 'r'), ev.color, .3);
  ev.data.landFor = A.val(ev, u, u === 'vanish' ? 'life' : 'time');
}

// a move: the fields abilities.js reads, plus its prop, cue and any hooks of its own
function move(f, look = {}, hooks = {}) {
  const linger = look.linger ?? (HELD.includes(look.act) ? (f.dur ?? 3) + .5 : look.act ? .6 : 0);
  return {
    on: 'cd', ...f,
    show(A, ev, dt) {
      if (down(A, ev) && ev.fired) return callOff(A, ev, hooks.gone);
      if (ev.data.land) ev.data.land.visible = after(ev) < ev.data.landFor + .1;
      cue(A, ev, look.cue, hooks.cueData?.(A, ev));
      if (!ev.fired) windShow(A, ev, look); else actShow(A, ev, look);
      hooks.show?.(A, ev, dt);
    },
    fire(A, ev) {
      // zones, decoys and mimics live exactly as long as the engine says; everything else may linger for its prop
      if (linger && !has(ev, 'puddle', 'trap', 'cloud', 'trail', 'wall', 'field', 'mimic', 'disguise')) keep(ev, linger);
      actBuild(A, ev, look);
      landing(A, ev);
      hooks.fire?.(A, ev);
    },
    ...(hooks.tick ? { tick: (A, ev, dt) => { if (!ev.data.off) hooks.tick(A, ev, dt); } } : {}),
    ...(hooks.host ? { host: hooks.host } : {})
  };
}
const kit = (name, tip, ...moves) => ({ name, tip, basic: true, moves });

/* ---------- the longer tricks ---------- */
const nightmare = {                                          // champ:sleeper: your own bad dream walks at you
  fire(A, ev) {
    keep(ev, 5.5);
    if (gap(A, ev.x, ev.z) > 9) return;
    const s = spotNear(A, A.me.x, A.me.z, Math.atan2(A.me.x - ev.x, A.me.z - ev.z), [3.5, 2.8, 2]);
    if (s) ev.data.dream = { x: s[0], z: s[1], g: null };
  },
  tick(A, ev, dt) {
    if (after(ev) > 2.5) retire(ev);
    const d = ev.data.dream;
    if (!d) return;
    d.g ??= prop(A, ev, [...goblinShape('#3a2466', .8), [-.12, .96, .22, .1, .08, .02, '#ff3a5a'], [.12, .96, .22, .1, .08, .02, '#ff3a5a']]);
    const gx = A.me.x - d.x, gz = A.me.z - d.z, far = Math.hypot(gx, gz) || 1, t = after(ev);
    if (t > .5) { d.x += gx / far * 1.9 * dt; d.z += gz / far * 1.9 * dt; }
    d.g.position.set(d.x, ground(A, d.x, d.z), d.z); d.g.rotation.y = Math.atan2(gx, gz);
    const swatted = (far < 1.7 && attacking(A)) || mates(A).some(q => q.busy && Math.hypot(q.x - d.x, q.z - d.z) < 2);
    if (swatted || t > 5 || (far < .6 && A.hit(ev, { key: 'dream', dmg: 6, status: '', from: d }))) {
      A.emit(d.x, ground(A, d.x, d.z) + .8, d.z, ['#8a4ad8', WHITE], { n: 16, speed: 4 });
      d.g.visible = false; ev.data.dream = null;
    }
  }
};
const parcel = {                                             // champ:birthday: hand it to a friend, or give it back
  gone(A, ev) { if (mine(A, ev, 'tether', 'mark')) { A.S.clear('tether'); A.S.clear('mark'); } },
  tick(A, ev, dt) {
    const have = mine(A, ev, 'tether', 'mark'), m = A.mob(ev.mob);
    const drop = () => { A.S.clear('tether'); A.S.clear('mark'); A.floatText(A.me.x, (A.me.y ?? 0) + 2.2, A.me.z, 'PASSED IT!', GOLD); };
    if (have) {
      ev.data.had = (ev.data.had ?? 0) + dt;
      if (ev.data.had < .8) return;
      if (m && gap(A, m.x, m.z) < 1.3) drop();
      else if (ev.done.has('hit') && holders(A, ev, ['tether', 'mark']).some(q => q !== A.me && gap(A, q.x, q.z) < 1.6)) drop();
    } else if (!ev.done.has('hit') && !ev.data.got && holders(A, ev, ['tether', 'mark']).some(q => q !== A.me && gap(A, q.x, q.z) < 1.1)) {
      ev.data.got = A.S.apply('tether+mark', { src: ev.mob, dur: ev.move.dur });
    }
  }
};
const rewind = {                                             // champ:clock: the place you stood is where you go back to
  show(A, ev) {
    ev.data.spot ??= [A.me.x, A.me.z, gap(A, ev.x, ev.z) < 11];
    const [x, z, near] = ev.data.spot;
    if (!near || ev.data.yanked) { if (ev.data.ghost) ev.data.ghost.visible = false; return; }
    if (!ev.data.ghost?.parent) ev.data.ghost = prop(A, ev, [...goblinShape(CYAN, .4), [0, 1.65, 0, .5, .5, .05, PAPER, .8], [0, 1.74, .03, .05, .22, .03, DARK], [.09, 1.65, .03, .18, .05, .03, DARK]]);
    ev.data.ghost.position.set(x, ground(A, x, z), z); ev.data.ghost.rotation.y = ev.t * 3;
  },
  fire(A, ev) { keep(ev, 2.2); },
  tick(A, ev) {
    if (after(ev) < 1.6 || !first(ev, 'yanked')) return;
    const [x, z, near] = ev.data.spot;
    if (!near || !A.footing(x, z) || !A.hit(ev)) return;
    A.emit(A.me.x, (A.me.y ?? 0) + .8, A.me.z, [CYAN, WHITE], { n: 18, speed: 4 });
    A.placeMe(x, z);
    A.ring(x, ground(A, x, z), z, CYAN, 1.4, .4);
    A.tone(1400, 200, .3, 'triangle', .1);
  }
};
const circles = {                                            // leviathan: dragged round on the lamprey's own body
  tick(A, ev, dt) {
    if (!mine(A, ev, 'tether') || A.me.dodgeT > 0) return;
    const a = after(ev) * 2.6;
    A.moveMe(Math.cos(a) * 2 * dt, -Math.sin(a) * 2 * dt);
  }
};
const tractor = {                                            // moon: while you float, the beam reels you toward the saucer man
  fire(A, ev) { keep(ev, 5.5); ev.data.dots = Array.from({ length: 6 }, () => { const g = prop(A, ev, [[0, 0, 0, .34, .07, .34, '#8affc8', .75]]); g.visible = false; return g; }); },
  show(A, ev) {
    const q = ev.data.dots && holders(A, ev, ['balloon'])[0], m = where(A, ev);
    (ev.data.dots ?? []).forEach((g, i) => {
      g.visible = !!q;
      if (!q) return;
      const u = 1 - (i / 6 + ev.t * .8) % 1;                  // the rings run up the beam toward him
      g.position.set(m.x + (q.x - m.x) * u, m.y + m.h * .8 + ((q.y ?? ground(A, q.x, q.z)) + 1.6 - m.y - m.h * .8) * u, m.z + (q.z - m.z) * u);
    });
  },
  tick(A, ev, dt) {
    if (!mine(A, ev, 'balloon') || A.me.dodgeT > 0) return;
    const m = where(A, ev), dx = m.x - A.me.x, dz = m.z - A.me.z, d = Math.hypot(dx, dz);
    if (d > 1.6) A.moveMe(dx / d * 1.6 * dt, dz / d * 1.6 * dt);
  }
};
const swarm = {                                              // jelly: the little ones crowd whoever is in the bubble (only for show)
  show(A, ev) {
    const list = ev.data.fry;
    if (!list) return;
    const q = holders(A, ev, ['balloon'])[0];
    list.forEach((g, i) => {
      g.visible = !!q;
      if (!q) return;
      const a = i * TAU / list.length + ev.t * 3;
      g.position.set(q.x + Math.sin(a) * .8, (q.y ?? ground(A, q.x, q.z)) + 1 + Math.sin(a * 2 + ev.t * 4) * .3, q.z + Math.cos(a) * .8);
    });
  },
  fire(A, ev) { ev.data.fry = [0, 1, 2, 3].map(() => { const g = prop(A, ev, [[0, 0, 0, .26, .18, .26, PINK, .85], [0, -.16, 0, .05, .14, .05, '#8a6af0']]); g.visible = false; return g; }); }
};
const PEW = [[0, .35, 0, 1.6, .16, .4, WOOD], [0, .72, -.17, 1.6, .6, .1, WOOD], [-.72, .2, 0, .12, .4, .4, DARK], [.72, .2, 0, .12, .4, .4, DARK]];
const toll = {                                               // champ:cathedral: three rings, pews to hide behind
  pews(A, ev) {
    return [0, 1, 2].map(i => { const a = A.R(ev.eid) * 1 + i * TAU / 3; return { a, x: ev.x + Math.sin(a) * 2.8, z: ev.z + Math.cos(a) * 2.8 }; });
  },
  show(A, ev) {
    if (!ev.fired && !ev.data.reach?.parent) { ev.data.reach = A.own(ev, new A.THREE.Group()); for (const [geo, o] of [[A.discGeo, .08], [A.rimGeo, .35]]) A.flatMesh(ev.data.reach, geo, '#f4f4ff', o, 6.5, ev.x, ground(A, ev.x, ev.z) + .1, ev.z); }
    if (!ev.data.pg?.[0]?.parent) ev.data.pg = toll.pews(A, ev).filter(p => A.footing(p.x, p.z)).map(p => { const g = prop(A, ev, PEW); g.position.set(p.x, ground(A, p.x, p.z), p.z); g.rotation.y = p.a + PI; return g; });
  },
  fire(A, ev) {
    keep(ev, 3);
    ev.data.waves = [0, 1, 2].map(() => { const g = A.own(ev, new A.THREE.Group()); A.flatMesh(g, A.rimGeo, ev.color, .95, 1, 0, 0, 0); A.flatMesh(g, A.rimGeo, WHITE, .7, .93, 0, .02, 0); g.visible = false; return g; });
  },
  tick(A, ev, dt) {
    const t = after(ev), x = ev.x, z = ev.z, d = gap(A, x, z);
    const covered = toll.pews(A, ev).some(p => {
      const along = ((A.me.x - x) * Math.sin(p.a) + (A.me.z - z) * Math.cos(p.a)), across = Math.abs((A.me.x - x) * Math.cos(p.a) - (A.me.z - z) * Math.sin(p.a));
      return along > 2.9 && across < .9;
    });
    ev.data.waves.forEach((g, i) => {
      const s = t - i * .8, r = .8 + s * 5;
      g.visible = s > 0 && r < 6.5;
      if (!g.visible) return;
      if (first(ev, 'dong' + i)) A.tone(330 - i * 40, 300 - i * 40, .5, 'sine', .14);
      g.position.set(x, ground(A, x, z) + .16, z); g.scale.set(r, 1, r);
      if (!covered && d > .8 && Math.abs(d - r) < .4 + 5 * dt) A.hit(ev);
    });
  }
};
const quadGeos = new WeakMap();
const drop = {                                               // champ:rave: lit quarters, then the other quarters
  quad(A) { if (!quadGeos.has(A.THREE)) quadGeos.set(A.THREE, new A.THREE.CircleGeometry(1, 8, 0, PI / 2)); return quadGeos.get(A.THREE); },
  light(A, ev, beat) {
    const base = A.R(ev.eid) * TAU;
    return [beat, beat + 2].map(i => {
      const g = A.own(ev, new A.THREE.Group());
      A.flatMesh(g, drop.quad(A), beat ? CYAN : PINK, .34, 5, 0, 0, 0);
      g.position.set(ev.x, ground(A, ev.x, ev.z) + .12 + beat * .01, ev.z); g.rotation.y = base + i * PI / 2 - PI / 2;
      return g;
    });
  },
  judge(A, ev, beat) {
    const d = gap(A, ev.x, ev.z), rel = (Math.atan2(A.me.x - ev.x, A.me.z - ev.z) - A.R(ev.eid) * TAU + TAU * 4) % TAU;
    if (d < 5.2 && d > .3 && Math.floor(rel / (PI / 2)) % 2 === beat) A.hit(ev);
  },
  show(A, ev) { if (!ev.fired && !ev.data.lit?.[0].parent) ev.data.lit = drop.light(A, ev, 0); },
  fire(A, ev) { keep(ev, 1.8); ev.data.next = drop.light(A, ev, 1); },
  tick(A, ev) {
    const t = after(ev);
    if (first(ev, 'one')) { drop.judge(A, ev, 0); A.tone(90, 40, .3, 'square', .18); }
    for (const g of ev.data.next) g.visible = t < 1.3;
    if (t >= 1.2 && first(ev, 'two')) { drop.judge(A, ev, 1); A.tone(120, 50, .3, 'square', .18); }
  }
};
// chess: the L the knight will travel, and the same L traced by its body
const elbow = ev => Math.abs(ev.x2 - ev.x) > Math.abs(ev.z2 - ev.z) ? [ev.x2, ev.z] : [ev.x, ev.z2];
const ell = {
  show(A, ev) {
    if (ev.fired || ev.data.path?.parent) return;
    const [cx, cz] = elbow(ev), y = ground(A, ev.x, ev.z) + .09;
    const g = A.own(ev, new A.THREE.Group());
    for (const [ax, az, bx, bz] of [[ev.x, ev.z, cx, cz], [cx, cz, ev.x2, ev.z2]]) A.box(g, ev.color, Math.abs(bx - ax) + .4, .04, Math.abs(bz - az) + .4, (ax + bx) / 2, y, (az + bz) / 2, .42);
    ev.data.path = g;
  },
  cueData(A, ev) {
    const k = ev.fired ? clamp(after(ev) / .55) : 0, [cx, cz] = elbow(ev);
    const one = Math.hypot(cx - ev.x, cz - ev.z), two = Math.hypot(ev.x2 - cx, ev.z2 - cz), d = k * (one + two);
    const at = d < one ? [ev.x + (cx - ev.x) * d / (one || 1), ev.z + (cz - ev.z) * d / (one || 1)] : [cx + (ev.x2 - cx) * (d - one) / (two || 1), cz + (ev.z2 - cz) * (d - one) / (two || 1)];
    return { ox: k > 0 && k < 1 ? at[0] - (ev.x + (ev.x2 - ev.x) * k) : 0, oz: k > 0 && k < 1 ? at[1] - (ev.z + (ev.z2 - ev.z) * k) : 0 };
  }
};
const SQUARE = [[0, .05, 0, 1.1, .05, 1.1, PAPER, .8], [-.28, .09, -.28, .55, .03, .55, DARK, .8], [.28, .09, .28, .55, .03, .55, DARK, .8]];
const myHash = A => hash(A.env.myPeer?.() ?? A.party()[0]?.peer ?? 'me');
const castle = {                                             // champ:chess: the square under his pick lights and blinks faster: Roll
  show(A, ev) {
    if (ev.fired) return;
    const q = A.party().find((q, i) => hash(i ? q.peer : A.env.myPeer?.() ?? q.peer ?? 'me') === ev.tgt);
    const me = ev.tgt === myHash(A), who = me ? A.me : q;
    if (!who) return;
    if (!ev.data.mark?.parent) ev.data.mark = prop(A, ev, [[0, .04, 0, 1.5, .04, 1.5, GOLD, .5], [-.72, .09, 0, .1, .08, 1.54, WHITE], [.72, .09, 0, .1, .08, 1.54, WHITE], [0, .09, -.72, 1.54, .08, .1, WHITE], [0, .09, .72, 1.54, .08, .1, WHITE]]);
    const k = clamp(ev.t / ev.wind), beat = k < .55 ? 1 : 1 + .22 * Math.abs(Math.sin(ev.t * (8 + k * 12)));
    ev.data.mark.position.set(who.x, ground(A, who.x, who.z), who.z);
    ev.data.mark.scale.set(beat, 1, beat);
  },
  fire(A, ev) { for (const [x, z] of [[ev.x, ev.z], [ev.x2, ev.z2]]) { const g = prop(A, ev, SQUARE); g.position.set(x, ground(A, x, z), z); } keep(ev, .7); }
};
const sweepTurn = (A, ev) => {                               // the body turns with its own sweep
  const r = A.val(ev, 'sweep', 'arc'), life = A.val(ev, 'sweep', 'life'), t = after(ev);
  return { turn: ev.fired ? (t < life ? -r + 2 * r * clamp(t / life) : 0) : -r * clamp(ev.t / ev.wind) };
};
const pan = {                                                // champ:kitchen: the pan swings across the floor
  cueData: sweepTurn,
  fire(A, ev) { keep(ev, 3.6); ev.data.pan = prop(A, ev, [[0, 0, .9, .18, .14, 1.4, WOOD], [0, 0, 2.6, 1.6, .14, 1.6, DARK], [0, .12, 2.6, 1.8, .12, 1.8, IRON], [.3, .3, 2.9, .2, .3, .2, '#ff8a2a'], [-.35, .28, 2.3, .2, .24, .2, GOLD]]); },
  show(A, ev) {
    const g = ev.data.pan;
    if (!g?.parent) return;
    const r = A.val(ev, 'sweep', 'arc'), life = A.val(ev, 'sweep', 'life'), t = after(ev);
    g.visible = t <= life; g.position.set(ev.x, ground(A, ev.x, ev.z) + .45, ev.z); g.rotation.y = ev.dir - r + 2 * r * clamp(t / life);
  }
};
const ARMS = 1.4, ARMLEN = 5.6, CLOSE = .8;
const arms = {                                               // champ:jelly: two long arms close like a hug
  show(A, ev) {
    if (!ev.fired && !ev.data.floor?.parent) { ev.data.floor = A.own(ev, new A.THREE.Group()); wedge(A, ev.data.floor, ev.x, ev.z, ev.dir, ARMLEN, ARMS, ev.color, .24); }
    if (!ev.data.arm?.[0].parent) ev.data.arm = [-1, 1].map(() => prop(A, ev, Array.from({ length: 9 }, (_, i) => [0, 0, .7 + i * .6, .46 - i * .03, .4 - i * .025, .5, i % 2 ? PINK : '#8a6af0'])));
    const t = after(ev), k = ev.fired ? clamp(t / CLOSE) : 0;
    ev.data.arm.forEach((g, i) => {
      g.visible = t < CLOSE + .1;
      g.position.set(ev.x, ground(A, ev.x, ev.z) + .45 + Math.sin(ev.t * 9 + i * 2) * .08, ev.z);
      g.rotation.y = ev.dir + (i ? 1 : -1) * ARMS * (1 - k);
    });
  },
  fire(A, ev) { keep(ev, 3.6); },
  tick(A, ev, dt) {
    const t = after(ev), x = ev.x, z = ev.z, d = gap(A, x, z);
    if (t <= CLOSE && d > .5 && d < ARMLEN + .2) {
      const rel = Math.atan2(Math.sin(Math.atan2(A.me.x - x, A.me.z - z) - ev.dir), Math.cos(Math.atan2(A.me.x - x, A.me.z - z) - ev.dir));
      const now = ARMS * (1 - clamp(t / CLOSE)), was = ARMS * (1 - clamp((t - dt) / CLOSE));      // swept since the last frame
      const slack = .1 + .25 / d, off = Math.abs(rel);
      if (off <= was + slack && off >= now - slack) A.hit(ev);
    }
    ZAP(A, ev, dt);
  }
};
const beam = {
  fire(A, ev) { ev.data.lamp = prop(A, ev, [[0, 0, 3.2, .7, .12, 6.2, '#fff2a8', .34], [0, 0, 1, .3, .3, .5, GOLD]]); keep(ev, 1.4); },
  show(A, ev) {
    const g = ev.data.lamp;
    if (!g?.parent) return;
    const r = A.val(ev, 'sweep', 'arc'), life = A.val(ev, 'sweep', 'life'), t = after(ev);
    g.visible = t <= life; g.position.set(ev.x, ground(A, ev.x, ev.z) + .9, ev.z); g.rotation.y = ev.dir - r + 2 * r * clamp(t / life);
  }
};
const curse = {                                              // blades: it has you now, and it wants a fight
  fire(A, ev) { keep(ev, 3.4); },
  tick(A, ev, dt) {
    if (!ev.done.has('hit') || after(ev) > 3 || A.me.dead > 0) { if (ev.data.hand) ev.data.hand.visible = false; return; }
    ev.data.hand ??= prop(A, ev, [[0, .55, 0, .1, .7, .04, '#e8ecff'], [0, .17, 0, .34, .08, .1, GOLD], [0, .05, 0, .08, .2, .08, DARK], [0, .92, 0, .05, .1, .04, RED]]);
    const g = ev.data.hand, a = (A.me.face ?? 0) + PI / 2;
    g.position.set(A.me.x + Math.sin(a) * .5, (A.me.y ?? 0) + .5, A.me.z + Math.cos(a) * .5); g.rotation.z = Math.sin(after(ev) * 14) * .5;
    const foe = A.mobs().filter(o => !(o.dead || o.hp <= 0) && gap(A, o.x, o.z) < 8 && runTo(A, A.me.x, A.me.z, Math.atan2(o.x - A.me.x, o.z - A.me.z), 1) >= .99).sort((p, q) => gap(A, p.x, p.z) - gap(A, q.x, q.z))[0];
    if (!foe || A.me.dodgeT > 0) return;
    const d = gap(A, foe.x, foe.z);
    if (d > 1.3) A.moveMe((foe.x - A.me.x) / d * 1.5 * dt, (foe.z - A.me.z) / d * 1.5 * dt);
  }
};
const lance = {                                              // champ:charge: huddle with a friend or in his circle, or freeze
  show(A, ev) {
    if (ev.fired) return;
    if (!ev.data.ring?.parent) {
      ev.data.ring = A.own(ev, new A.THREE.Group());
      circle(A, ev.data.ring, ev.x, ev.z, 3, ev.color, .2);
      ev.data.pals = [];
    }
    const friends = mates(A);
    while (ev.data.pals.length < friends.length) { const g = A.own(ev, new A.THREE.Group()); A.flatMesh(g, A.rimGeo, ev.color, .9, 3.2, 0, 0, 0); ev.data.pals.push(g); }
    ev.data.pals.forEach((g, i) => { const q = friends[i]; g.visible = !!q; if (q) g.position.set(q.x, ground(A, q.x, q.z) + .13, q.z); });
  },
  tick(A, ev) {
    if (!first(ev, 'called')) return;
    const d = gap(A, ev.x, ev.z);
    if (d < 9 && d > 3.1 && !mates(A).some(q => gap(A, q.x, q.z) < 3.5)) A.hit(ev);
  }
};
const audit = {                                              // champ:hoard: your coins wait in a pile until you take them back
  gone(A, ev) {
    const p = ev.data.pile;
    if (!p) return;
    A.me.coins = (A.me.coins ?? 0) + p.n; ev.data.pile = null;
    A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, '+' + p.n + ' coins back', GOLD);
  },
  tick(A, ev) {
    if (!ev.done.has('hit')) return;
    if (first(ev, 'taken')) {
      const n = Math.min(A.me.coins ?? 0, 5), s = spotNear(A, ev.x, ev.z, ev.dir, [1.6, 2.2, 1]) ?? [ev.x, ev.z];
      if (!n) return;
      A.me.coins -= n; keep(ev, 6.5);
      const g = prop(A, ev, [[0, .08, 0, .6, .12, .6, GOLD], [.1, .2, -.05, .36, .12, .36, '#e0ac3c'], [-.05, .32, .05, .2, .12, .2, GOLD]]);
      g.position.set(s[0], ground(A, ...s), s[1]);
      ev.data.pile = { n, g, x: s[0], z: s[1] };
      A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, '-' + n + ' coins', GOLD);
    }
    const p = ev.data.pile;
    if (p && (gap(A, p.x, p.z) < .8 || after(ev) > 6)) {
      A.me.coins = (A.me.coins ?? 0) + p.n; p.g.visible = false; ev.data.pile = null;
      A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, '+' + p.n + ' coins back', GOLD);
    }
  }
};
const CRACK = [[0, .06, 0, 1.8, .05, .22, PURPLE], [.5, .07, .25, .7, .05, .14, DARK], [-.45, .07, -.22, .8, .05, .14, DARK], [0, .09, 0, 1.2, .05, .08, WHITE]];
const between = {                                            // champ:eyes: a friend's Grrr at the crack pulls you back
  tick(A, ev) { if (mine(A, ev, 'swallow') && mates(A).some(q => q.emote === 4 && gap(A, q.x, q.z) < 5)) A.S.clear('swallow'); }
};
const still = {                                              // champ:kites: move, or swing; never both
  show(A, ev) {
    if (!ev.data.zone?.parent) { ev.data.zone = A.own(ev, new A.THREE.Group()); circle(A, ev.data.zone, ev.x, ev.z, 4.5, '#f4f4ff', .14); }
  },
  fire(A, ev) { keep(ev, 3); },
  tick(A, ev, dt) {
    const last = ev.data.last, moving = last && Math.hypot(A.me.x - last[0], A.me.z - last[1]) / Math.max(.001, dt) > .8;
    ev.data.last = [A.me.x, A.me.z];
    if (after(ev) < 2.8 && moving && attacking(A) && gap(A, ev.x, ev.z) < 4.7) A.hit(ev);
  }
};
const MOUND = [[0, .1, 0, 1, .2, .8, '#7a5a38'], [0, .26, 0, .55, .16, .45, '#8f6c44'], [.12, .55, 0, .09, .46, .05, IRON], [.12, .8, 0, .3, .07, .09, GOLD], [.12, .92, 0, .07, .18, .07, WOOD]];
const grave = {                                              // champ:boneyard: your weapon is under that mound
  fire(A, ev) { keep(ev, 1.4); },
  gone(A, ev) { if (ev.data.mound) { ev.data.mound = null; A.S.clear('disarm'); } },
  tick(A, ev, dt) {
    if (ev.done.has('hit') && first(ev, 'robbed')) {
      const s = spotNear(A, ev.x2, ev.z2, A.R(ev.eid) * TAU, [3, 2.2, 1.4]);
      if (s && A.S.apply('disarm', { dur: 8 })) {
        const g = prop(A, ev, MOUND); g.position.set(s[0], ground(A, ...s), s[1]);
        ev.data.mound = { x: s[0], z: s[1], g, dig: 0 };
        keep(ev, 8.6);
      }
    }
    const m = ev.data.mound;
    if (!m) return;
    if (!A.S.has('disarm')) { m.g.visible = false; ev.data.mound = null; return; }
    m.dig = gap(A, m.x, m.z) < .9 ? m.dig + dt : 0;
    m.g.scale.y = 1 - clamp(m.dig) * .7;
    if (m.dig >= 1) { A.S.clear('disarm'); A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, 'DUG IT UP!', GOLD); }
  }
};
const roster = A => A.party().map((q, i) => ({ q, me: !i, h: hash(i ? q.peer : A.env.myPeer?.() ?? q.peer ?? 'me'), x: i ? q.x : A.me.x, z: i ? q.z : A.me.z })).sort((a, b) => a.h < b.h ? -1 : 1);
const volunteer = {                                          // champ:carnival: a chicken, or two goblins trade places
  show(A, ev) {
    // everyone is judged where they stood a blink before the saw came down, so the two who swap agree on it
    if (!ev.data.snap && ev.t >= ev.wind - .15) ev.data.snap = roster(A);
    if (ev.fired || ev.data.spot?.parent) return;
    ev.data.spot = A.own(ev, new A.THREE.Group());
    circle(A, ev.data.spot, ev.x2, ev.z2, 1.5, ev.color, .3);
  },
  tick(A, ev) {
    if (!first(ev, 'picked')) return;
    const all = ev.data.snap ?? roster(A);
    const target = all.find(e => e.h === ev.tgt), others = all.filter(e => e !== target && e.q.alive !== false && Math.hypot(e.x - ev.x, e.z - ev.z) < 10);
    if (!target || Math.hypot(target.x - ev.x2, target.z - ev.z2) >= 1.75) return;
    const roll = A.R(ev.eid);
    if (roll < .5 || !others.length) { if (target.me) A.hit(ev); return; }
    const partner = others[Math.floor((roll - .5) * 2 * others.length) % others.length];
    const to = target.me ? partner : partner.me ? target : null;
    if (!to || !A.footing(to.x, to.z) || !A.hit(ev, { key: 'trade', status: '', dmg: target.me ? ev.move.dmg : 0 })) return;
    A.emit(A.me.x, (A.me.y ?? 0) + .8, A.me.z, [PINK, GOLD], { n: 20, speed: 4 });
    A.placeMe(to.x, to.z);
  }
};
const TRAIN = [[0, .7, 0, 1.2, 1, 1.5, '#4ac8b0', .75], [0, 1.35, -.2, 1.3, .2, 1.2, '#2a8a8a', .8], [0, 1.5, .45, .28, .5, .28, DARK, .8], [0, .6, .8, .9, .7, .1, '#bfffe8', .8], [-.62, .2, .4, .12, .4, .4, DARK], [.62, .2, .4, .12, .4, .4, DARK], [-.62, .2, -.4, .12, .4, .4, DARK], [.62, .2, -.4, .12, .4, .4, DARK]];
const train = {                                              // champ:railway: a ghost train down the rails, riders welcome
  gone(A, ev) { const h = A.S.current().hold; if (ev.data.rode && h?.key === 'carry' && !h.src) A.S.clear('carry'); },
  show(A, ev) {
    if (ev.fired || ev.data.rails?.parent) return;
    const len = runTo(A, ev.x, ev.z, ev.dir, ev.move.p.len);
    const g = A.own(ev, new A.THREE.Group()); g.position.set(ev.x, ground(A, ev.x, ev.z) + .08, ev.z); g.rotation.y = ev.dir;
    A.box(g, ev.color, 1.5, .02, len, 0, 0, len / 2, .25);
    for (const s of [-1, 1]) A.box(g, IRON, .1, .08, len, s * .5, .03, len / 2);
    for (let d = .4; d < len; d += .9) A.box(g, WOOD, 1.3, .05, .2, 0, 0, d);
    ev.data.rails = g;
  },
  fire(A, ev) {
    keep(ev, (ev.move.dur ?? 2) + 1);
    ev.data.len = runTo(A, ev.x, ev.z, ev.dir, ev.move.p.len);
    ev.data.car = prop(A, ev, TRAIN);
    ev.data.seat = { x: ev.x, z: ev.z, hp: 1, max: 1, dead: 0 };
    A.tone(520, 500, .7, 'triangle', .14);
  },
  tick(A, ev) {
    const d = ev.data.len * clamp(after(ev) / 1.3), sx = Math.sin(ev.dir), sz = Math.cos(ev.dir), seat = ev.data.seat;
    seat.x = ev.x + sx * d; seat.z = ev.z + sz * d;
    ev.data.car.position.set(seat.x, ground(A, seat.x, seat.z), seat.z); ev.data.car.rotation.y = ev.dir; ev.data.car.visible = after(ev) < 1.6;
    if (after(ev) > 1.35 || ev.data.rode) return;
    const along = (A.me.x - ev.x) * sx + (A.me.z - ev.z) * sz, across = Math.abs((A.me.x - ev.x) * sz - (A.me.z - ev.z) * sx);
    if (across < .95 && Math.abs(along - d) < .8 && A.hit(ev, { status: '' })) { ev.data.rode = true; A.S.apply('carry', { dur: ev.move.dur, holder: () => seat }); }
  }
};
const tossed = {                                             // mammoth: thrown like a snowball, at a friend if there is one
  tick(A, ev, dt) {
    onRelease('carry', (A2, e, left) => {
      if (left > .25) return;                                // mashed free: no throw
      const m = where(A2, e), mate = mates(A2).filter(q => gap(A2, q.x, q.z) < 7).sort((p, q) => gap(A2, p.x, p.z) - gap(A2, q.x, q.z))[0];
      const dx = mate ? mate.x - A2.me.x : A2.me.x - m.x, dz = mate ? mate.z - A2.me.z : A2.me.z - m.z, d = Math.hypot(dx, dz) || 1, far = mate ? Math.max(0, d - 1) : 3;
      e.data.toss = { x: dx / d * far / .4, z: dz / d * far / .4, t: .4 };
    })(A, ev, dt);
    const s = ev.data.toss;
    if (s) {
      const k = Math.min(dt, s.t); s.t -= dt; A.moveMe(s.x * k, s.z * k);
      A.emit(A.me.x, (A.me.y ?? 0) + .5, A.me.z, [WHITE, '#cdefff'], { n: 2, speed: 1, life: .3 });
      if (s.t <= 0) { ev.data.toss = null; A.S.apply('dizzy', { src: ev.mob }); }
    }
    // the friend it lands beside
    const flying = holders(A, ev, ['carry']).filter(q => q !== A.me);
    if (flying.length) ev.data.flew = flying[0];
    else if (ev.data.flew) { const q = mates(A).find(o => o.peer === ev.data.flew.peer); if (q && gap(A, q.x, q.z) < 1.6 && !ev.done.has('hit') && first(ev, 'bonk')) A.S.apply('dizzy', { src: ev.mob }); }
  }
};
const sneezed = {
  tick(A, ev, dt) {
    onRelease('swallow', (A2, e) => {
      const m = where(A2, e), dx = A2.me.x - m.x, dz = A2.me.z - m.z, d = Math.hypot(dx, dz), a = d > .2 ? Math.atan2(dx, dz) : e.dir;
      e.data.shot = { x: Math.sin(a) * 9, z: Math.cos(a) * 9, t: .4 };
      A2.floatText(A2.me.x, (A2.me.y ?? 0) + 2.4, A2.me.z, 'AH-CHOO!', CYAN);
    })(A, ev, dt);
    const s = ev.data.shot;
    if (s && s.t > 0) { const k = Math.min(dt, s.t); s.t -= dt; A.moveMe(s.x * k, s.z * k); }
  }
};
const RIGHTED = onRelease('reverse', (A, ev, left) => { if (left > .3) A.S.clear('upside'); });
const glass = { fire(A, ev) { keep(ev, 6); }, tick(A, ev, dt) { if (after(ev) > 1.5) retire(ev); RIGHTED(A, ev, dt); } };
const HOTFOOT = onRelease('swallow', (A, ev) => A.S.apply('burn', { src: ev.mob }));
const PANCAKE = onRelease('carry', (A, ev) => A.S.apply('burn', { src: ev.mob }));
const ZAP = onRelease('carry', (A, ev) => A.S.apply('hiccup', { src: ev.mob }));
const DOOR = [[-.55, .9, 0, .2, 1.8, .2, '#5a3a8a'], [.55, .9, 0, .2, 1.8, .2, '#5a3a8a'], [0, 1.85, 0, 1.3, .2, .2, '#5a3a8a'], [0, .9, 0, .9, 1.7, .05, '#ffb0e0', .6], [.28, .9, .06, .1, .1, .06, GOLD]];
const wrongRoom = {                                          // stairs: in one door, out of another, facing the wrong way
  fire(A, ev) { keep(ev, 1.1); },
  tick(A, ev) {
    if (!ev.done.has('hit') || !first(ev, 'moved')) return;
    const s = spotNear(A, ev.x, ev.z, ev.dir + PI, [6, 4.5, 3.2]);
    if (!s || A.me.dead > 0) return;
    for (const [x, z] of [[A.me.x, A.me.z], s]) { const g = prop(A, ev, DOOR); g.position.set(x, ground(A, x, z), z); g.rotation.y = ev.dir; }
    A.placeMe(...s);
    A.me.face = Math.atan2(s[0] - ev.x, s[1] - ev.z);
    A.tone(200, 900, .2, 'square', .1);
  }
};
const glare = {                                              // champ:mirror: the ring you must not swing inside
  show(A, ev) {
    const life = A.val(ev, 'mimic', 'life'), m = where(A, ev);
    if (!ev.data.rim?.parent) { ev.data.rim = A.own(ev, new A.THREE.Group()); A.flatMesh(ev.data.rim, A.discGeo, ev.color, .16, A.val(ev, 'mimic', 'r'), 0, 0, 0); A.flatMesh(ev.data.rim, A.rimGeo, ev.color, .9, A.val(ev, 'mimic', 'r'), 0, .02, 0); }
    ev.data.rim.position.set(m.x, ground(A, m.x, m.z) + .11, m.z); ev.data.rim.visible = after(ev) < life;
  }
};
const yourself = {                                           // champ:stairs: stand still and let it walk back into you
  fire(A, ev) {
    keep(ev, 5.2);
    if (gap(A, ev.x, ev.z) > 10) return;
    const s = ev.data.from ?? [A.me.x, A.me.z];
    ev.data.self = { x: s[0], z: s[1], g: prop(A, ev, goblinShape('#c8b8ff', .55)) };
  },
  show(A, ev) { ev.data.from ??= [A.me.x, A.me.z]; },
  tick(A, ev, dt) {
    const s = ev.data.self;
    if (!s) return;
    const t = after(ev), dx = A.me.x - s.x, dz = A.me.z - s.z, d = Math.hypot(dx, dz), last = ev.data.last;
    const moving = last && Math.hypot(A.me.x - last[0], A.me.z - last[1]) / Math.max(.001, dt) > .5;
    ev.data.last = [A.me.x, A.me.z];
    if (t > .8 && d > .1) { s.x += dx / d * Math.min(d, 5.4 * dt); s.z += dz / d * Math.min(d, 5.4 * dt); }
    s.g.position.set(s.x, ground(A, s.x, s.z), s.z); s.g.rotation.y = Math.atan2(dx, dz);
    if (t > 4.5 || (t > .8 && d < .6)) {
      if (t <= 4.5 && moving && !A.hit(ev, { from: s })) return;             // rolled through: it keeps coming
      A.emit(s.x, ground(A, s.x, s.z) + .8, s.z, ['#c8b8ff', WHITE], { n: 16, speed: 3 });
      s.g.visible = false; ev.data.self = null;
    }
  }
};
const PEG = [[0, .45, 0, .26, .9, .26, IRON], [0, .95, 0, .4, .14, .4, RED]];
const tilt = {                                               // champ:pinball: the floor tips; hang on to a post
  posts(A, ev) { return [0, 1, 2, 3].map(i => { const a = A.R(ev.eid) * TAU + i * PI / 2; return [ev.x + Math.sin(a) * 3, ev.z + Math.cos(a) * 3]; }).filter(p => A.footing(...p)); },
  show(A, ev) { if (!ev.data.pg?.[0]?.parent) ev.data.pg = tilt.posts(A, ev).map(([x, z]) => { const g = prop(A, ev, PEG); g.position.set(x, ground(A, x, z), z); return g; }); },
  tick(A, ev, dt) {
    const t = after(ev), a = A.R(ev.eid) * TAU + (t > 1.5 ? PI : 0) + PI / 4;
    for (const g of ev.data.pg ?? []) g.rotation.z = Math.sin(a) * (t > 2.8 ? 0 : .2);
    if (t > 2.8 || A.me.dodgeT > 0 || A.me.dead > 0 || gap(A, ev.x, ev.z) > 6 || tilt.posts(A, ev).some(p => gap(A, ...p) < .9)) return;
    A.moveMe(Math.sin(a) * 1.7 * dt, Math.cos(a) * 1.7 * dt);
  }
};
const breeze = { tick(A, ev, dt) { if (mine(A, ev, 'flat')) A.moveMe(Math.sin(ev.dir) * 1.2 * dt, Math.cos(ev.dir) * 1.2 * dt); } };

/* ---------- the catalog ---------- */
export const ABILITIES_B = {
  'sleeper:sig': kit('Tuck-In', 'A friend can bump you awake',
    move({ cd: 9, range: [1.2, 4.5], wind: .95, use: ['leap', 'grab'], status: 'sleep', dur: 3, dmg: 6, p: { r: 1.2, knock: 0 } },
      { cue: 'clap', wind: [[0, 0, 0, .9, .18, .6, '#6a5ad8'], [0, .14, -.18, .6, .14, .22, WHITE]], act: 'hold', y: .35, b: [[0, 0, 0, .8, .22, .7, '#6a5ad8'], [.2, .12, .1, .26, .03, .26, GOLD], [0, .14, -.42, .5, .2, .22, WHITE]] })),
  'champ:sleeper': kit('Nightmare Fuel', 'Swing at your own bad dream to pop it',
    move({ cd: 13, range: [0, 9], wind: 1.1, use: ['field'], status: 'fog', dur: 4, dmg: 6, p: { r: 4.5, life: 2.5, knock: 0 } },
      { cue: 'swell', wind: [[0, 0, 0, .7, .45, .5, '#4a2a8a', .85], [.4, -.05, 0, .4, .3, .35, '#4a2a8a', .85], [-.4, -.05, 0, .4, .3, .35, '#4a2a8a', .85], [-.14, 0, .28, .14, .1, .03, '#ff3a5a'], [.14, 0, .28, .14, .1, .03, '#ff3a5a']], at: 'head', wide: true, act: 'orbit', n: 3, b: [[0, 0, 0, .5, .3, .3, '#4a2a8a', .7], [0, .02, .16, .2, .07, .03, '#ff3a5a']] }, nightmare)),

  'birthday:sig': kit('Surprise!', 'That present is ticking. Step back when it shakes',
    move({ cd: 30, range: [3.5, 14], wind: .6, use: ['disguise'], p: { look: 'present', r: 2 } }),
    move({ cd: 8, first: .5, range: [0, 2.3], wind: .9, use: ['burst'], status: 'reverse', dur: 3, dmg: 9, p: { r: 2.3, at: 'self' } },
      { cue: 'swell', wind: [[0, 0, 0, .5, .12, .12, GOLD], [0, 0, 0, .12, .12, .5, RED], [0, .18, 0, .14, .22, .14, PINK]], turn: 9, act: 'burst', n: 10, b: [[0, 0, 0, .14, .14, .03, PINK], [.1, .1, 0, .09, .09, .03, CYAN]] })),
  'champ:birthday': kit('Pass the Parcel', 'Pass it: touch a friend, or give it back to him',
    move({ cd: 11, range: [1.2, 8], wind: 1, use: ['shot', 'tether'], status: 'tether+mark', dur: 3, dmg: 6, p: { speed: 6, len: 8, r: .5 } },
      { cue: 'rear', wind: [[0, 0, 0, .7, .6, .7, RED], [0, 0, 0, .73, .62, .16, GOLD], [0, 0, 0, .16, .62, .73, GOLD], [0, .42, 0, .34, .16, .12, GOLD]], wide: true, turn: 4, act: 'shots', b: [[0, 0, 0, .6, .55, .6, RED], [0, 0, 0, .63, .57, .14, GOLD], [0, .36, 0, .3, .14, .1, GOLD]], linger: 10 }, {
        fire(A, ev) { ev.data.tags = []; },
        show(A, ev) {
          if (!ev.data.tags) return;
          const who = holders(A, ev, ['tether', 'mark']);
          while (ev.data.tags.length < who.length) ev.data.tags.push(prop(A, ev, [[0, 0, 0, .4, .36, .4, RED], [0, 0, 0, .42, .38, .1, GOLD], [0, .24, 0, .2, .1, .08, GOLD]]));
          ev.data.tags.forEach((g, i) => { const q = who[i]; g.visible = !!q; if (q) g.position.set(q.x, (q.y ?? ground(A, q.x, q.z)) + 1.75 + Math.sin(ev.t * 14) * .05, q.z); });
        },
        tick: parcel.tick, gone: parcel.gone
      })),

  'clock:sig': kit('Cuckoo Call', 'Stand behind him when the doors open',
    move({ cd: 8, range: [0, 3], wind: .8, use: ['cone'], status: 'lag', dur: 3, dmg: 9, p: { r: 3.1, arc: .6 } },
      { cue: 'rear', wind: [[0, 0, 0, .5, .5, .1, PAPER], [0, .1, .07, .06, .22, .02, DARK], [.08, 0, .07, .18, .06, .02, DARK]], act: 'fly', y: 1, b: [[0, 0, 0, .32, .28, .34, GOLD], [0, .02, .24, .14, .1, .18, '#ff6a1f'], [-.2, .05, 0, .12, .16, .2, '#ff8a1a'], [.2, .05, 0, .12, .16, .2, '#ff8a1a'], [0, 0, -.45, .12, .12, .5, IRON]] })),
  'champ:clock': kit('Rewind', 'The ghost is where you go back to. Roll on the chime',
    move({ cd: 12, range: [0, 9], wind: 1.4, use: ['none'], dmg: 9, p: { color: '#7ae8ff', knock: 0 } },
      { cue: 'spin', wind: [[0, 0, 0, .9, .9, .1, PAPER], [0, .2, .08, .08, .42, .03, DARK], [.16, 0, .08, .34, .08, .03, DARK], [0, .55, 0, .14, .14, .14, GOLD]], wide: false, turn: -5 }, rewind)),

  'leviathan:sig': kit('Latch', 'Roll to shake the lamprey off',
    move({ cd: 10, range: [1.5, 7], wind: 1, use: ['burrow', 'ride'], status: 'tether', dur: 4, dmg: 8, p: { r: 1.2 } },
      { cue: 'sink', wind: [[0, 0, 0, .9, .06, .9, '#7a2458', .8], [0, .05, 0, .5, .08, .5, '#3a1030']], at: 'spot', act: 'hold', y: .9, keys: ['tether'], b: [[0, 0, 0, .66, .14, .1, '#f4a890'], [0, 0, -.36, .66, .14, .1, '#f4a890'], [-.33, 0, -.18, .1, .14, .46, '#f4a890'], [.33, 0, -.18, .1, .14, .46, '#f4a890']] }, circles)),
  'champ:leviathan': kit('Infestation', 'Roll to flick the parasites off',
    move({ cd: 10, range: [1, 7], wind: .9, use: ['spread'], status: 'magnet', dur: 4, dmg: 7, p: { n: 4, arc: .8, speed: 5, len: 7, r: .35 } },
      { cue: 'swell', wind: [[0, 0, 0, .4, .4, .4, '#f4a890'], [0, 0, .22, .2, .2, .06, '#c8143c']], at: 'mouth', wide: true, act: 'shots', b: [[0, 0, -.3, .2, .2, .3, '#f4a890'], [0, 0, -.55, .12, .12, .24, '#2c0c34']] }),
    move({ cd: 16, first: 6, range: [0, 10], wind: .8, use: ['summon'], p: { n: 1, color: '#b06bff' } },
      { cue: 'shake', wind: [[0, 0, 0, .3, .3, .3, '#f4a890', .8]], at: 'orbit', n: 5 })),

  'cathedral:sig': kit('Bell Jar', 'Roll twice, or a friend rings the bell off',
    move({ cd: 9, range: [0, 1.8], wind: .95, use: ['grab'], status: 'box', dur: 3, dmg: 8, p: { r: 1.8, knock: 0 } },
      { cue: 'bow', wind: [[0, 0, 0, .7, .5, .7, '#4f9e84'], [0, -.28, 0, .84, .1, .84, '#d8b04a'], [0, .34, 0, .3, .2, .3, '#78c4a4']], act: 'hold', y: 1.05, b: [[0, 0, 0, .86, .62, .86, '#4f9e84', .72], [0, -.34, 0, 1, .12, 1, '#d8b04a'], [0, .42, 0, .44, .22, .44, '#78c4a4'], [0, .6, 0, .16, .16, .1, '#d8b04a']] })),
  'champ:cathedral': kit('Toll', 'Hide behind a pew when the bell tolls',
    move({ cd: 13, range: [0, 7], wind: 1.2, use: ['none'], status: 'stone', dur: 2, dmg: 9, p: { knock: 0, color: '#f4f4ff' } },
      { cue: 'sway', wind: [[0, 0, 0, .8, .7, .8, '#4f9e84'], [0, -.4, 0, .98, .14, .98, '#d8b04a'], [0, -.55, 0, .16, .2, .16, DARK]], wide: false }, toll)),

  'rave:sig': kit('Head Spin', 'Stay off the spin, then hit him while he wobbles',
    move({ cd: 9, range: [0, 3], wind: .9, use: ['spin'], status: 'dance', dur: 2.2, dmg: 9, p: { r: 1.35, speed: 1.8, life: 1.2 } },
      { cue: 'flip', wind: [[0, 0, 0, .14, .14, .14, PINK], [.07, .2, 0, .05, .34, .05, PINK]], at: 'orbit', n: 4, act: 'orbit', b: [[0, 0, 0, .16, .12, .12, CYAN], [.07, .18, 0, .05, .3, .05, CYAN]] })),
  'champ:rave': kit('The Drop', 'Leave the lit floor before the beat drops',
    move({ cd: 13, range: [0, 6], wind: 1.3, use: ['none'], status: 'dance+dizzy', dur: 2, dmg: 9, p: { knock: 0, color: '#ff3ac0' } },
      { cue: 'hop', wind: [[0, 0, 0, .6, .6, .6, '#e8ecff'], [0, 0, 0, .66, .12, .66, PINK], [0, 0, 0, .12, .66, .66, CYAN]], turn: 6 }, drop)),

  'chess:sig': kit('L-Move', 'Watch the L on the floor and step off its end',
    move({ cd: 7, range: [2, 6], wind: .9, use: ['leap'], status: 'flat', dur: 1.5, dmg: 11, p: { r: 1.3 } },
      { cue: 'ell', wind: [[0, 0, 0, .26, .26, .26, PAPER], [0, .22, .06, .2, .2, .34, PAPER]], turn: 3, act: 'burst', n: 6, b: [[0, 0, 0, .24, .06, .24, PAPER], [0, .07, 0, .12, .03, .12, DARK]] }, ell)),
  'champ:chess': kit('He Cheats', 'Your square is lit: Roll as it throbs fast',
    move({ cd: 10, range: [2, 8], wind: .9, use: ['swap'], status: 'reverse', dur: 3, dmg: 7, p: { r: 1.2 } },
      { cue: 'tilt', wind: [[0, 0, 0, .7, .18, .7, GOLD], [-.26, .22, 0, .14, .28, .14, GOLD], [0, .28, 0, .14, .4, .14, GOLD], [.26, .22, 0, .14, .28, .14, GOLD]] }, castle)),

  'toybox:sig': kit('Chomp Collar', 'Mash to shake the teeth off, or friends hit him',
    move({ cd: 10, range: [2, 6], wind: .9, use: ['charge', 'grab'], status: 'carry', dur: 4, dmg: 9, p: { speed: 6.5, len: 6, r: .95 } },
      { cue: 'shake', wind: [[0, 0, 0, .1, .1, .3, IRON], [-.16, 0, -.2, .22, .34, .08, GOLD], [.16, 0, -.2, .22, .34, .08, GOLD]], at: 'back', act: 'hold', y: .5, b: [[0, .12, -.36, .5, .14, .24, RED], [0, -.12, -.36, .5, .14, .24, RED], [-.15, .02, -.45, .09, .1, .06, WHITE], [.05, -.02, -.45, .09, .1, .06, WHITE]] })),
  'champ:toybox': kit('Jack in the Box', 'Walk round the boxes. A swing opens yours',
    move({ cd: 10, range: [0, 8], wind: 1, use: ['trap'], status: 'box', dur: 2.6, dmg: 8, p: { at: 'tgt', n: 3, r: .8, life: 7, knock: 0 } },
      { cue: 'stretch', wind: [[0, 0, 0, .6, .6, .6, '#3478e0'], [0, .4, 0, .1, .3, .1, IRON], [0, .65, 0, .34, .3, .34, PAPER], [0, .66, .19, .1, .08, .05, RED], [.38, 0, 0, .22, .08, .08, GOLD]], wide: false, turn: 2, act: 'zones', strip: 1, b: [[0, .3, 0, .66, .56, .66, '#3478e0'], [0, .62, 0, .72, .1, .72, RED], [0, .3, .34, .3, .3, .03, GOLD], [.42, .3, 0, .18, .07, .07, IRON], [.52, .4, 0, .07, .24, .07, GOLD]] })),

  'library:sig': kit('Bookmark', 'Roll to flip the book off your head',
    move({ cd: 9, range: [1, 4.5], wind: .8, use: ['leap', 'ride'], status: 'ink', dur: 4, dmg: 8, p: { r: 1.2 } },
      { cue: 'clap', wind: [[-.24, 0, 0, .44, .06, .5, PAPER], [.24, 0, 0, .44, .06, .5, PAPER], [0, -.04, 0, .1, .1, .54, '#a82c40']], turn: 2, act: 'hold', y: 1.1, keys: ['ink'], b: [[.34, -.1, .1, .09, .46, .03, RED], [.34, -.36, .1, .14, .08, .03, RED], [-.3, .3, 0, .2, .26, .02, PAPER, .9]] })),
  'champ:library': kit('SHHH!', 'Stand still as the hush passes over you',
    move({ cd: 10, range: [0, 5], wind: 1, use: ['ring'], status: 'giggle', dur: 2.5, dmg: 8, p: { r: 5.5, inner: 1, life: .9, when: 'moving', knock: 3 } },
      { cue: 'lunge', wind: [[0, 0, 0, .2, .7, .2, '#e8c8a0'], [0, -.45, 0, .5, .26, .34, '#e8c8a0'], [0, .42, 0, .22, .08, .22, PINK]], wide: false, act: 'ring', n: 7, time: .9, b: [[0, 0, 0, .34, .08, .04, PAPER], [-.13, -.1, 0, .08, .14, .04, PAPER], [0, -.18, 0, .34, .08, .04, PAPER]] })),

  'lighthouse:sig': kit('Little Light', 'Push the stick away from the pretty light',
    move({ cd: 30, range: [3.5, 14], wind: .6, use: ['disguise'], p: { look: 'lamp', r: 2 } }),
    move({ cd: 9, first: .5, range: [1.2, 5], wind: 1, use: ['lure'], status: 'lure', dur: 2.5, dmg: 6, p: { r: 5, knock: 0 } },
      { cue: 'sway', wind: [[0, 0, 0, .34, .34, .34, '#fff2a8'], [0, 0, 0, .56, .56, .56, GOLD, .3], [0, -.3, -.14, .06, .34, .06, DARK]], at: 'mouth', act: 'mob', y: 1.7, b: [[0, 0, .5, .3, .3, .3, '#fff2a8'], [0, 0, .5, .6, .6, .6, GOLD, .28]], linger: 2.6 })),
  'champ:lighthouse': kit('The Signal', 'Get behind the Keeper, out of the beam',
    move({ cd: 9, range: [0, 6], wind: 1, use: ['sweep'], status: 'spooked', dur: 1.2, dmg: 9, p: { r: 6.5, arc: 1.3, life: 1.3 } },
      { cue: 'beam', wind: [[0, 0, 0, .7, .6, .7, '#fff2a8'], [0, .4, 0, .9, .16, .9, RED], [0, -.38, 0, .9, .12, .9, DARK]], wide: false, turn: 7 }, { ...beam, cueData: sweepTurn })),

  'moon:sig': kit('Tractor Beam', 'It reels you in while you float. Roll to drop',
    move({ cd: 9, range: [2, 8], wind: .85, use: ['shot'], status: 'balloon', dur: 3.5, dmg: 8, p: { speed: 5.5, len: 9, r: .45 } },
      { cue: 'tilt', wind: [[0, 0, 0, .7, .14, .7, '#c8d0e8'], [0, .1, 0, .34, .14, .34, '#8affc8', .8], [0, -.3, 0, .26, .5, .26, '#8affc8', .35]], turn: 8, act: 'shots', b: [[0, 0, 0, .8, .07, .8, '#8affc8', .55], [0, -.25, 0, .4, .06, .4, '#8affc8', .45]] }, tractor)),
  'champ:moon': kit('Eclipse', 'Leave the ring, or huddle to see further',
    move({ cd: 13, range: [0, 7], wind: 1.1, use: ['field'], status: 'fog', dur: 4, dmg: 7, p: { r: 6, life: 2, knock: 0 } },
      { cue: 'swell', wind: [[0, .2, 0, 1.3, .9, .1, DARK], [0, .2, 0, .9, 1.3, .12, DARK], [0, .2, -.06, 1.45, 1.05, .04, GOLD], [0, .2, -.07, 1.05, 1.45, .03, GOLD]], wide: false })),

  'blades:sig': kit('Wants an Owner', 'It drags you at foes. Roll to plant your feet',
    move({ cd: 9, range: [0, 1.8], wind: .85, use: ['grab'], dmg: 11, p: { r: 1.8, knock: 3, color: '#ff3a6a' } },
      { cue: 'spin', wind: [[0, .2, 0, .16, .9, .06, '#e8ecff'], [0, -.3, 0, .5, .1, .12, GOLD], [0, -.48, 0, .1, .26, .1, DARK]], turn: 10 }, curse)),
  'champ:blades': kit('Duel Me', 'Two swings break the ring. Touching it marks you',
    move({ cd: 12, range: [0, 7], wind: 1, use: ['wall'], status: 'mark', dur: 5, dmg: 8, p: { shape: 'ring', ring: 2, r: .8, life: 3.5, knock: 3, color: '#ff4a4a' } },
      { cue: 'rear', wind: [[0, 0, 0, .1, .9, .05, '#e8ecff'], [0, -.45, 0, .34, .08, .08, GOLD]], at: 'orbit', n: 6, act: 'zones', strip: 1, b: [[0, 1.7, 0, .14, .9, .05, '#e8ecff'], [0, 2.22, 0, .4, .12, .1, GOLD]] })),

  'titanwalk:sig': kit('Ram Toss', 'Step out of the lane and let him hit the wall',
    move({ cd: 9, range: [2, 7], wind: .9, use: ['charge', 'push'], status: 'balloon', dur: 3, dmg: 12, p: { speed: 8, len: 7, r: .95, dist: 1.5 } },
      { cue: 'bow', wind: [[-.34, 0, 0, .2, .2, .3, GOLD], [.34, 0, 0, .2, .2, .3, GOLD], [0, .1, 0, .16, .16, .16, WHITE]], at: 'mouth', act: 'dust', b: [[0, .14, 0, .8, .24, .3, '#c8b8a0', .6], [.2, .34, 0, .3, .2, .2, '#e4dccb', .5]] })),
  'champ:titanwalk': kit('Blood Sucker', 'Roll, or friends hit him, to pull him off',
    move({ cd: 12, range: [1.5, 6], wind: 1, use: ['leap', 'ride'], status: 'shrink', dur: 5, dmg: 10, p: { r: 1.8 } },
      { cue: 'swell', wind: [[0, 0, 0, .26, .34, .26, '#d8183a'], [0, .24, 0, .12, .18, .12, '#d8183a']], at: 'mouth', wide: true, act: 'hold', y: 1.3, b: [[0, 0, 0, .14, .2, .14, '#d8183a'], [.3, .3, .1, .1, .16, .1, '#d8183a'], [-.25, .55, -.1, .12, .18, .12, '#ff5a6a']] })),

  'choco:sig': kit('Sweet Ears', 'Do not tread on the chocolate crumbs',
    move({ cd: 9, range: [0, 6], wind: .7, use: ['trap'], status: 'shrink', dur: 4, dmg: 6, p: { at: 'tgt', n: 4, r: .45, life: 6, knock: 0 } },
      { cue: 'shake', wind: [[-.18, 0, 0, .18, .5, .1, '#6a3a1a'], [.18, 0, 0, .18, .5, .1, '#6a3a1a'], [.18, .28, 0, .2, .08, .12, PINK]], act: 'zones', strip: 1, b: [[0, .14, 0, .34, .22, .3, '#6a3a1a'], [.14, .28, .06, .16, .12, .16, '#8a5230']] })),
  'champ:choco': kit('Jawbreaker', 'Mash to crack the candy shell',
    move({ cd: 11, range: [0, 2.6], wind: 1.1, use: ['grab'], status: 'swallow', dur: 4, dmg: 10, p: { r: 2.7, knock: 0 } },
      { cue: 'rear', wind: [[0, 0, 0, .7, .7, .7, PINK], [0, 0, 0, .76, .24, .76, WHITE], [0, 0, 0, .24, .76, .76, CYAN]], at: 'mouth', wide: false, act: 'mob', y: 1.6, b: [[0, 0, 0, 1.9, .24, 1.9, PINK, .45], [0, .34, 0, 1.6, .2, 1.6, WHITE, .45], [0, -.34, 0, 1.6, .2, 1.6, CYAN, .45]], linger: 4.2 })),

  'charge:sig': kit('Couched Lance', 'Sidestep the lance, or mash off it',
    move({ cd: 10, range: [2, 7], wind: .95, use: ['charge', 'carry'], status: 'carry+ice', dur: 1.2, dmg: 11, p: { speed: 7.5, len: 7, r: .9 } },
      { cue: 'lunge', wind: [[0, 0, .2, .1, .1, 1.4, PAPER], [0, 0, .98, .18, .18, .2, IRON], [0, 0, -.4, .3, .3, .1, RED]], at: 'mouth', act: 'dust', b: [[-.22, .02, 0, .08, .03, .7, WHITE], [.22, .02, 0, .08, .03, .7, WHITE], [0, .1, -.2, .3, .14, .14, '#cdefff', .6]] })),
  'champ:charge': kit('Fall In!', 'Huddle with a friend, or stand in his circle',
    move({ cd: 13, range: [0, 8], wind: 1.2, use: ['buff'], status: 'ice', dur: 2.5, dmg: 8, p: { r: 6, life: 5, knock: 0, color: '#7ae8ff' } },
      { cue: 'rear', wind: [[0, .3, 0, .08, 1.4, .08, WOOD], [.3, .76, 0, .55, .4, .05, RED], [.3, .76, .04, .2, .2, .02, GOLD]], wide: false, act: 'ring', n: 8, b: [[0, 0, 0, .14, .5, .14, '#cdefff'], [0, .34, 0, .08, .2, .08, WHITE]] }, lance)),

  'hoard:sig': kit('Egg Cap', 'Step aside from the egg. Peck until you hatch out',
    move({ cd: 9, range: [2, 8], wind: .8, use: ['shot'], status: 'chicken', dur: 3.5, dmg: 7, p: { speed: 6, len: 8, r: .4 } },
      { cue: 'rear', wind: [[0, 0, 0, .34, .42, .34, PAPER], [0, .26, 0, .22, .14, .22, PAPER], [.12, .05, .18, .1, .1, .02, '#8a50e0']], at: 'mouth', act: 'shots', b: [[0, 0, 0, .44, .56, .44, PAPER], [0, .3, 0, .28, .16, .28, PAPER], [.14, .05, .23, .12, .12, .02, '#8a50e0']] })),
  'champ:hoard': kit('Tax Audit', 'Swing six times to shed the gold. Reclaim the pile',
    move({ cd: 12, range: [0, 5], wind: 1, use: ['cone', 'pull', 'steal'], status: 'heavy', dur: 4, dmg: 9, p: { r: 5, arc: .55, dist: 2.5 } },
      { cue: 'lunge', wind: [[0, 0, 0, .1, .1, 1, WOOD], [0, 0, .62, .6, .08, .4, IRON], [-.3, .12, .62, .08, .24, .4, RED], [.3, .12, .62, .08, .24, .4, '#3478e0']], at: 'mouth', wide: true, act: 'burst', n: 8, b: [[0, 0, 0, .2, .2, .05, GOLD]], linger: 1.2 }, audit)),

  'hourglass:sig': kit('Sting of Time', 'Step off the line of the tail',
    move({ cd: 8, range: [0, 3], wind: .75, use: ['lane'], status: 'lag', dur: 3, dmg: 10, p: { len: 3.3, width: .85 } },
      { cue: 'rear', wind: [[0, .1, 0, .26, .1, .26, GOLD], [0, -.04, 0, .16, .18, .16, CYAN, .7], [0, -.2, 0, .06, .16, .06, CYAN]], act: 'fly', y: .7, b: [[0, 0, 0, .16, .16, .6, CYAN, .8], [0, 0, .4, .07, .07, .28, WHITE], [0, 0, -.4, .3, .3, .1, GOLD]] })),
  'champ:hourglass': kit('Turn the Glass', 'Hit him to set the world the right way up',
    move({ cd: 13, range: [0, 6], wind: 1.2, use: ['field'], status: 'reverse+upside', dur: 2, dmg: 7, p: { r: 5, life: 1.5, knock: 0 } },
      { cue: 'flip', wind: [[0, .55, 0, .8, .1, .8, GOLD], [0, .34, 0, .5, .32, .5, CYAN, .55], [0, .08, 0, .14, .2, .14, GOLD], [0, -.18, 0, .5, .32, .5, CYAN, .55], [0, -.4, 0, .8, .1, .8, GOLD]], wide: false, turn: 5 }, glass)),

  'eyes:sig': kit('Blink Link', 'Roll three times with the nerve stretched tight',
    move({ cd: 10, range: [2, 8], wind: .85, use: ['blink', 'link'], status: 'tether', dur: 4.5, dmg: 7, p: { r: 1.2 } },
      { cue: 'shake', wind: [[0, 0, 0, .3, .3, .2, WHITE], [0, 0, .12, .13, .13, .03, '#ff3a5a']], at: 'spot', act: 'rope', line: '#ff5a8a' })),
  'champ:eyes': kit('Between', 'Step off the crack. A friend\'s Grrr pulls you out',
    move({ cd: 13, range: [1, 9], wind: 1.1, use: ['vanish', 'swallow'], status: 'swallow', dur: 3.5, dmg: 10, p: { r: 1.8, life: 1.3, knock: 0 } },
      { cue: 'sink', wind: CRACK, at: 'spot', act: 'spot', y: .02, b: CRACK, linger: 4 }, between)),

  'kites:sig': kit('Kite String', 'A friend\'s swing cuts the string',
    move({ cd: 10, range: [0, 5.5], wind: .85, use: ['lane', 'tether'], status: 'balloon', dur: 4, dmg: 7, p: { len: 5.6, width: 1 } },
      { cue: 'lunge', wind: [[0, .2, 0, .34, .34, .04, '#e8483a'], [0, -.08, 0, .2, .2, .04, GOLD], [0, -.36, 0, .04, .3, .03, PAPER]], turn: 4, act: 'rope', line: PAPER })),
  'champ:kites': kit('Still Mind', 'In the circle: move or swing, never both',
    move({ cd: 12, range: [0, 6], wind: 1.1, use: ['none'], status: 'stone', dur: 2, dmg: 7, p: { knock: 0, color: '#f4f4ff' } },
      { cue: 'hop', wind: [[0, 0, 0, .22, .22, .22, '#c8862c'], [0, 0, 0, .26, .06, .26, GOLD]], at: 'orbit', n: 8, act: 'orbit', b: [[0, 0, 0, .24, .24, .24, '#c8862c'], [0, 0, 0, .28, .07, .28, GOLD]] }, still)),

  'boneyard:sig': kit('Ring Toss', 'Mash to slip the ring; a friend can swing it off',
    move({ cd: 10, range: [1, 5.5], wind: .95, use: ['boomerang'], status: 'wrap', dur: 3, dmg: 9, p: { speed: 6.5, len: 5.5, r: .55 } },
      { cue: 'spin', wind: [[0, 0, -.34, .8, .1, .12, GOLD], [0, 0, .34, .8, .1, .12, GOLD], [-.34, 0, 0, .12, .1, .56, GOLD], [.34, 0, 0, .12, .1, .56, GOLD]], turn: 8, act: 'shots', b: [[0, 0, -.42, 1, .1, .14, GOLD], [0, 0, .42, 1, .1, .14, GOLD], [-.42, 0, 0, .14, .1, .7, GOLD], [.42, 0, 0, .14, .1, .7, GOLD]] })),
  'champ:boneyard': kit('Grave Goods', 'Stand on the mound to dig your weapon up',
    move({ cd: 15, range: [2, 9], wind: 1.2, use: ['burrow'], dmg: 11, p: { r: 1.9, color: '#ffd23d', time: 1 } },
      { cue: 'sink', wind: [[0, .06, 0, 1.6, .06, 1.6, '#7a5a38', .7], [.4, .14, .2, .3, .18, .3, '#8f6c44'], [-.35, .12, -.3, .26, .14, .26, '#8f6c44']], at: 'spot', act: 'burst', n: 8, b: [[0, 0, 0, .24, .2, .24, '#7a5a38']] }, grave)),

  'anvil:sig': kit('Forge Stamp', 'Get behind him before the head comes down',
    move({ cd: 9, range: [0, 2], wind: .9, use: ['cone'], status: 'heavy', dur: 4, dmg: 12, p: { r: 2.1, arc: .7 } },
      { cue: 'bow', wind: [[0, 0, 0, .5, .2, .34, IRON], [0, .18, 0, .62, .14, .4, '#6a6775'], [0, -.16, 0, .26, .14, .26, IRON]], turn: 2, act: 'spot', y: .08, b: [[0, 0, 1.2, .5, .08, .8, '#ff8a2a'], [0, .03, 1.35, .26, .08, .4, GOLD]] })),
  'champ:anvil': kit('Reforge', 'Back away from the anvil while he lifts',
    move({ cd: 12, range: [0, 2.7], wind: 1.2, use: ['grab'], status: 'bighead+heavy', dur: 2, dmg: 14, p: { r: 2.8 } },
      { cue: 'rear', wind: [[0, .3, 0, .9, .5, .5, '#6a6775'], [0, -.2, 0, .14, .8, .14, WOOD], [-.5, .3, 0, .14, .56, .56, IRON]], wide: false, act: 'spot', b: [[0, .1, 1.6, 1.3, .2, .8, DARK], [0, .34, 1.6, .7, .3, .5, IRON], [0, .56, 1.6, 1.5, .18, .7, '#6a6775'], [.9, .56, 1.6, .4, .12, .3, '#6a6775']], linger: .8 })),

  'jelly:sig': kit('Brood Bubble', 'Roll to vent the bubble, or a friend pops it',
    move({ cd: 12, range: [1.5, 7], wind: .85, use: ['shot'], status: 'balloon', dur: 3.5, dmg: 7, p: { speed: 4, len: 7, r: .5 } },
      { cue: 'swell', wind: [[0, 0, 0, .5, .5, .5, PINK, .5], [.1, .12, .24, .12, .12, .03, WHITE]], at: 'mouth', act: 'shots', b: [[0, 0, 0, .9, .9, .9, PINK, .35], [.2, .25, .46, .18, .18, .03, WHITE]], linger: 5 }, swarm)),
  'champ:jelly': kit('Mother\'s Arms', 'Get out from between her arms, or Roll past one',
    move({ cd: 12, range: [0, 5.2], wind: 1.1, use: ['none'], status: 'carry', dur: 2.5, dmg: 9, p: { knock: 0, color: '#b06bff' } },
      { cue: 'sway', wind: [[0, 0, 0, .18, .7, .18, PINK], [0, .42, .1, .16, .24, .16, '#8a6af0'], [0, -.42, 0, .22, .2, .22, '#ff9ad8']], at: 'orbit', n: 4 }, arms)),

  'carnival:sig': kit('Big Top', 'Step out of the ring before the music takes you',
    move({ cd: 11, range: [0, 6], wind: 1, use: ['puddle'], status: 'dance', dur: 2, dmg: 6, p: { at: 'tgt', r: 1.9, life: 3.5, dwell: .4, knock: 0 } },
      { cue: 'bow', wind: [[0, 0, 0, .08, .9, .08, DARK], [.1, .42, .2, .08, .08, .5, RED], [.1, .38, .5, .14, .14, .14, GOLD]], turn: 10, act: 'zones', strip: 2, b: [[-1.9, .5, 0, .16, 1, .16, WHITE], [1.9, .5, 0, .16, 1, .16, WHITE], [0, .5, -1.9, .16, 1, .16, WHITE], [0, .5, 1.9, .16, 1, .16, WHITE], [-1.9, 1.12, 0, .36, .26, .06, RED], [1.9, 1.12, 0, .36, .26, .06, GOLD], [0, 1.12, -1.9, .06, .26, .36, '#3478e0']] })),
  'champ:carnival': kit('Volunteer', 'Step out of the spotlight when he picks you',
    move({ cd: 11, range: [0, 8], wind: 1.1, use: ['none'], status: 'chicken', dur: 3.5, dmg: 7, p: { knock: 0 } },
      { cue: 'bow', wind: [[0, 0, 0, .9, .5, .6, WOOD], [0, 0, 0, .1, .54, .64, GOLD], [0, .42, 0, .7, .1, .04, IRON], [.42, .42, 0, .14, .22, .08, WOOD]], wide: false, act: 'spot', y: 1.4, b: [[0, 0, 0, .7, .7, .7, PINK, .35], [0, .5, 0, .3, .3, .3, GOLD]] }, volunteer)),

  'origami:sig': kit('Fortune Fold', 'Step back from the fold. A bump pops you flat no more',
    move({ cd: 8, range: [0, 1.7], wind: .8, use: ['grab'], status: 'flat', dur: 1.5, dmg: 10, p: { r: 1.8, knock: 0 } },
      { cue: 'clap', wind: [[-.2, 0, 0, .34, .34, .34, PAPER], [.2, 0, 0, .34, .34, .34, '#e85a4a'], [0, 0, .2, .2, .5, .2, '#4a9ad8']], turn: 7, act: 'hold', y: .9, keys: ['flat'], b: [[0, 0, 0, .7, .02, .5, PAPER, .9], [0, .02, 0, .04, .02, .5, '#c8a878']] }, breeze)),
  'champ:origami': kit('Refold', 'Step back from the creases. A friend\'s kiss cures',
    move({ cd: 12, range: [0, 2.7], wind: 1.1, use: ['grab', 'heal'], status: 'frog', dur: 3.5, dmg: 9, p: { r: 2.8, amt: .06 } },
      { cue: 'clap', wind: [[0, 0, 0, .8, .04, .8, PAPER], [-.3, .24, 0, .04, .5, .8, PAPER], [.3, .24, 0, .04, .5, .8, '#e85a4a']], wide: false, turn: 3, act: 'burst', n: 8, b: [[0, 0, 0, .3, .02, .22, PAPER], [0, .02, 0, .1, .02, .22, LIME]] })),

  'kitchen:sig': kit('Chop Chop', 'Hit the rat once to get your hat back',
    move({ cd: 10, range: [0, 1.8], wind: .75, use: ['cone', 'steal'], status: 'hatless', dur: 8, dmg: 11, p: { r: 1.9, arc: .8 } },
      { cue: 'rear', wind: [[0, .1, .12, .06, .42, .52, '#d8dce8'], [0, -.22, -.04, .1, .26, .1, WOOD], [.04, .22, .2, .02, .08, .08, DARK]], act: 'fly', y: 1.1, b: [[0, 0, 0, .7, .04, .14, WHITE, .8], [0, .14, -.1, .5, .04, .1, WHITE, .5]] })),
  'champ:kitchen': kit('Order Up', 'Roll as the pan swings by. Mash to leap out',
    move({ cd: 11, range: [0, 3.4], wind: 1.1, use: ['sweep', 'carry'], status: 'carry', dur: 2.2, dmg: 10, p: { r: 3.6, arc: 1.2, life: .9 } },
      { cue: 'beam', wind: [[0, 0, 0, .9, .12, .9, DARK], [0, .12, 0, 1.04, .1, 1.04, IRON], [0, .04, -.85, .16, .14, .8, WOOD]], at: 'mouth', wide: false, act: 'hold', y: .15, b: [[0, 0, 0, 1, .12, 1, DARK], [0, .1, 0, 1.14, .08, 1.14, IRON], [0, .02, -.9, .16, .12, .8, WOOD], [.3, .3, .2, .1, .2, .1, '#ff8a2a'], [-.3, .28, -.1, .1, .16, .1, GOLD]] }, { ...pan, tick: PANCAKE })),

  'mirror:sig': kit('Copycat', 'It copies you. Stand still, then swing',
    move({ cd: 11, range: [1.5, 6], wind: .75, use: ['mimic'], status: 'reverse', dur: 3, dmg: 8, p: { r: .9, life: 4, knock: 3 } },
      { cue: 'spin', wind: [[0, 0, 0, .3, .55, .05, '#cdefff', .8], [-.04, .1, .04, .06, .24, .02, WHITE]], at: 'orbit', n: 3, act: 'orbit', b: [[0, 0, 0, .22, .4, .04, '#cdefff', .6], [-.03, .08, .03, .05, .18, .02, WHITE]], linger: 4 })),
  'champ:mirror': kit('You, But Worse', 'Do not swing inside the red ring',
    move({ cd: 15, range: [0, 2.7], wind: 1, use: ['steal'], status: 'disarm', dur: 6, dmg: 8, p: { r: 2.8 } },
      { cue: 'lunge', wind: [[0, 0, 0, .8, 1.2, .06, '#cdefff', .7], [0, .66, 0, .94, .12, .12, GOLD], [0, -.66, 0, .94, .12, .12, GOLD]], at: 'mouth', wide: false, act: 'mob', y: 2.2, b: [[1.2, 0, 0, .14, .9, .06, '#cdefff'], [1.2, -.52, 0, .42, .1, .12, GOLD]], linger: 6 }),
    move({ cd: 10, first: 5, range: [0, 6], wind: .9, use: ['mimic'], dmg: 11, p: { r: 1.7, life: 4, when: 'attacking', knock: 6, color: '#ff4a4a' } },
      { cue: 'sway', wind: [[0, 0, 0, .12, .8, .05, '#cdefff'], [0, -.44, 0, .34, .08, .1, GOLD]], at: 'orbit', n: 2, act: 'orbit', b: [[0, 0, 0, .1, .6, .04, '#cdefff', .85], [0, -.34, 0, .26, .07, .08, RED]] }, glare)),

  'hive:sig': kit('Royal Sting', 'Roll three times to lose the royal scent',
    move({ cd: 9, range: [2, 7], wind: .85, use: ['charge'], status: 'mark', dur: 5, dmg: 11, p: { speed: 9, len: 7, r: .9 } },
      { cue: 'lunge', wind: [[0, 0, 0, .12, .12, .7, GOLD], [0, 0, .42, .07, .07, .2, DARK], [0, 0, -.3, .24, .24, .1, DARK]], at: 'mouth', act: 'dust', b: [[0, .9, 0, .16, .16, .16, '#ffc82a', .7], [.2, .6, .1, .1, .1, .1, '#ffe580', .7]] })),
  'champ:hive': kit('By Order', 'Mash out of the wax; a friend can swing it open',
    move({ cd: 14, range: [0, 6], wind: 1.1, use: ['lane', 'shield', 'summon'], status: 'wrap', dur: 3, dmg: 9, p: { len: 6.2, width: 1.2, n: 1, amt: .1 } },
      { cue: 'swell', wind: [[0, 0, 0, .7, .2, .7, GOLD], [-.24, .24, 0, .12, .28, .12, GOLD], [.24, .24, 0, .12, .28, .12, GOLD], [0, .3, 0, .12, .4, .12, GOLD]], wide: false, act: 'hold', y: .7, b: [[0, .55, 0, .9, .1, .9, '#ffc82a', .85], [-.44, 0, 0, .1, 1.1, .6, '#f0b01a', .45], [.44, 0, 0, .1, 1.1, .6, '#f0b01a', .45], [0, 0, -.44, .6, 1.1, .1, '#f0b01a', .45], [0, 0, .44, .6, 1.1, .1, '#f0b01a', .45]] })),

  'railway:sig': kit('Tickets Please', 'Mind both ways: the ticket comes back',
    move({ cd: 11, range: [1.5, 6], wind: .95, use: ['boomerang'], status: 'sleep', dur: 3, dmg: 7, p: { speed: 6, len: 6, r: .45 } },
      { cue: 'lunge', wind: [[0, 0, 0, .55, .32, .05, PAPER], [-.16, 0, .04, .06, .34, .02, '#2a8a8a'], [.08, .04, .04, .24, .05, .02, DARK], [.08, -.07, .04, .24, .05, .02, DARK]], at: 'mouth', act: 'shots', b: [[0, 0, 0, .8, .05, .46, '#bfffe8', .85], [-.22, .04, 0, .07, .03, .46, '#2a8a8a'], [.1, .04, 0, .36, .03, .08, DARK]] })),
  'champ:railway': kit('All Aboard', 'Get off the rails. Mash to jump from the train',
    move({ cd: 13, range: [0, 8], wind: 1.3, use: ['none'], status: 'carry', dur: 2, dmg: 10, p: { len: 8, knock: 0, color: '#b06bff' } },
      { cue: 'rear', wind: [[0, 0, 0, .3, .5, .3, DARK], [0, .34, 0, .44, .14, .44, DARK], [.1, .62, 0, .34, .26, .34, WHITE, .7], [-.12, .9, 0, .46, .3, .46, WHITE, .5]], wide: false }, train)),

  'wedding:sig': kit('Catch!', 'Do not catch it: push the stick away if you do',
    move({ cd: 10, range: [1.5, 5.5], wind: .85, use: ['boomerang'], status: 'lure', dur: 2.5, dmg: 7, p: { speed: 6, len: 5.5, r: .5 } },
      { cue: 'hop', wind: [[0, 0, 0, .26, .26, .26, PINK], [.2, .08, 0, .18, .18, .18, WHITE], [-.2, .06, 0, .18, .18, .18, '#c8385a'], [0, -.26, 0, .1, .3, .1, '#3a8a4a']], at: 'mouth', act: 'shots', b: [[0, 0, 0, .34, .34, .34, PINK], [.24, .1, 0, .2, .2, .2, WHITE], [-.24, .06, 0, .2, .2, .2, '#c8385a'], [0, -.3, 0, .12, .3, .12, '#3a8a4a']] })),
  'champ:wedding': kit('I Do', 'Roll three times taut, or a friend cuts the vow',
    move({ cd: 14, range: [0, 6], wind: 1, use: ['link', 'summon'], status: 'tether', dur: 5, dmg: 6, p: { r: 6, n: 1, type: 'skeleton', color: '#b06bff' } },
      { cue: 'sway', wind: [[0, .2, 0, .5, .08, .1, GOLD], [0, -.2, 0, .5, .08, .1, GOLD], [-.24, 0, 0, .08, .34, .1, GOLD], [.24, 0, 0, .08, .34, .1, GOLD], [0, .34, 0, .18, .18, .18, '#cdefff']], wide: false, turn: 4, act: 'rope', line: GOLD })),

  'shrine:sig': kit('Mochi Paws', 'Roll twice to kick your feet free',
    move({ cd: 9, range: [0, 1.8], wind: .7, use: ['cone', 'flee'], status: 'goo', dur: 2.5, dmg: 11, p: { r: 1.9, arc: .7, speed: 4 } },
      { cue: 'crouch', wind: [[-.22, 0, 0, .28, .24, .28, PAPER], [.22, 0, 0, .28, .24, .28, PAPER], [0, .22, 0, .2, .16, .2, '#ffb0c8']], at: 'mouth', act: 'spot', y: .1, b: [[0, 0, 1, .9, .16, .8, PAPER], [.3, .08, 1.3, .3, .16, .3, '#ffb0c8'], [-.3, .08, .8, .34, .16, .34, PAPER]] })),
  'champ:shrine': kit('Moon Draw', 'Step off the line, then punish the sheathing',
    move({ cd: 9, range: [0, 6], wind: 1.2, use: ['lane'], status: 'shrink', dur: 4, dmg: 13, p: { len: 6.5, width: .9 } },
      { cue: 'crouch', wind: [[0, 0, 0, .06, .06, 1.2, DARK], [0, 0, .72, .1, .1, .2, GOLD], [0, .3, -.3, .3, .3, .04, '#fff2a8']], at: 'mouth', wide: false, act: 'fly', y: 1, time: .12, b: [[0, 0, 0, 1.3, .05, .2, WHITE], [0, 0, -.4, .9, .05, .14, '#fff2a8', .7], [0, 0, -.9, .5, .05, .1, '#cdefff', .5]] })),

  'pinball:sig': kit('Multiball', 'Stand clear of the walls he bounces off',
    move({ cd: 9, range: [2, 6], wind: .85, use: ['charge', 'bounce'], status: 'flat', dur: 1.5, dmg: 10, p: { speed: 8, len: 6, r: .6, n: 1, life: 2.2 } },
      { cue: 'spin', wind: [[0, 0, 0, .34, .34, .34, '#d8dce8'], [0, 0, 0, .4, .1, .4, RED]], at: 'back', act: 'shots', b: [[0, 0, 0, .7, .7, .7, '#d8dce8'], [0, 0, 0, .74, .16, .74, RED]] })),
  'champ:pinball': kit('TILT', 'Hang on to a post while the floor tips',
    move({ cd: 12, range: [0, 6], wind: 1.2, use: ['field'], status: 'dizzy', dur: 3, dmg: 7, p: { r: 6, life: 3, knock: 0 } },
      { cue: 'tilt', wind: [[0, 0, 0, 1.2, .5, .08, DARK], [0, 0, .05, 1, .34, .02, RED], [-.3, 0, .07, .14, .22, .02, GOLD], [0, 0, .07, .14, .22, .02, GOLD], [.3, 0, .07, .14, .22, .02, GOLD]], wide: false }, tilt)),

  'mammoth:sig': kit('Trunk Scoop', 'Step back from the trunk; mash to wriggle free',
    move({ cd: 10, range: [0, 2], wind: .95, use: ['grab'], status: 'carry', dur: 1.6, dmg: 9, p: { r: 2.1, knock: 0 } },
      { cue: 'bow', wind: [[0, 0, 0, .3, .3, .3, WHITE], [.14, .14, 0, .2, .2, .2, '#cdefff']], at: 'mouth', act: 'hold', y: .3, b: [[0, 0, 0, .8, .7, .8, WHITE, .5], [.3, .3, .1, .3, .3, .3, '#cdefff', .6]] }, { ...tossed, fire(A, ev) { keep(ev, 2.6); } })),
  'champ:mammoth': kit('Deep Sniff', 'Run sideways out of the sniff',
    move({ cd: 13, range: [0, 6], wind: 1.4, use: ['cone', 'pull', 'swallow'], status: 'swallow', dur: 2.8, dmg: 10, p: { r: 6, arc: .5, dist: 4 } },
      { cue: 'swell', wind: [[0, 0, 0, .3, .1, .3, '#cdefff', .7], [0, .1, .4, .2, .06, .2, WHITE, .6]], at: 'mouth', wide: true, act: 'ring', n: 6, b: [[0, 0, 0, .12, .12, .5, '#cdefff', .7]] }, { ...sneezed, fire(A, ev) { keep(ev, 3.8); } })),

  'stairs:sig': kit('Wrong Room', 'Step back while the door swings open',
    move({ cd: 9, range: [0, 2], wind: .85, use: ['grab'], dmg: 8, p: { r: 2.1, knock: 0, color: '#b06bff' } },
      { cue: 'clap', wind: DOOR, at: 'mouth', s: .6 }, wrongRoom)),
  'champ:stairs': kit('You Already Lost', 'Stand still and your ghost walks back into you',
    move({ cd: 13, range: [0, 9], wind: 1.1, use: ['none'], status: 'lag', dur: 3, dmg: 10, p: { knock: 0 } },
      { cue: 'stretch', wind: DOOR, s: .7, turn: 3 }, yourself)),

  'seed:sig': kit('Blight Rot', 'Keep your feet on clean soil',
    move({ cd: 11, range: [1.5, 6], wind: 1, use: ['burrow', 'puddle'], status: 'bighead', dur: 4, dmg: 9, p: { at: 'tgt', r: 1.1, n: 3, life: 6 } },
      { cue: 'sink', wind: [[0, .05, 0, 1.1, .05, 1.1, '#5a2a5a', .7], [.2, .14, .1, .2, .2, .2, '#9a3a5a']], at: 'spot', act: 'zones', strip: 2, b: [[.4, .16, .2, .28, .3, .28, '#8a3a8a'], [-.35, .1, -.3, .2, .18, .2, '#c86ad8'], [-.2, .12, .4, .16, .24, .16, '#9a3a5a']] })),
  'champ:seed': kit('Take Root', 'Keep moving. A friend can bump the bark off',
    move({ cd: 13, range: [0, 6], wind: 1.1, use: ['field'], status: 'goo+stone', dur: 1, dmg: 6, p: { r: 4.5, life: 3, when: 'still', dwell: .6, knock: 0 } },
      { cue: 'sink', wind: [[0, 0, 0, .14, .5, .14, WOOD], [.1, .34, 0, .3, .1, .16, LIME]], at: 'orbit', n: 6, act: 'ring', time: 1.2, y: .25, b: [[0, 0, 0, .16, .5, .16, WOOD], [0, .3, .1, .1, .1, .3, '#6a4430'], [.1, .34, 0, .22, .08, .14, LIME]] })),

  'volcano:sig': kit('Lava Tongue', 'Sidestep the tongue; mash out of the belly',
    move({ cd: 11, range: [0, 4.5], wind: .95, use: ['lane', 'pull', 'swallow'], status: 'swallow', dur: 2.5, dmg: 10, p: { len: 4.6, width: 1, dist: 2.5 } },
      { cue: 'swell', wind: [[0, 0, 0, .34, .26, .26, '#ff5a3a'], [0, 0, .16, .2, .14, .1, GOLD]], at: 'mouth', act: 'fly', y: .7, time: .16, b: [[0, 0, -.6, .26, .14, 1.4, '#ff5a3a'], [0, 0, .2, .46, .24, .36, '#ff8a2a'], [0, .14, .2, .2, .08, .2, GOLD]] }, { tick: HOTFOOT, fire(A, ev) { keep(ev, 3.4); } })),
  'champ:volcano': kit('Kneel', 'Roll over the decree, or stand close to him',
    move({ cd: 10, range: [0, 6], wind: 1.2, use: ['ring', 'buff'], status: 'flat', dur: 1.5, dmg: 12, p: { r: 6, inner: 1.8, knock: 3 } },
      { cue: 'bow', wind: [[0, 0, 0, .9, .24, .9, GOLD], [-.34, .3, 0, .18, .36, .18, GOLD], [0, .38, 0, .18, .5, .18, GOLD], [.34, .3, 0, .18, .36, .18, GOLD], [0, .02, .47, .18, .14, .03, RED]], wide: false, act: 'ring', n: 10, time: .6, y: .4, b: [[0, 0, 0, .3, .3, .16, '#ff8a2a'], [0, .24, 0, .14, .22, .1, GOLD]] }))
};
