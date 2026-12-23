// Signature abilities for the 59 creatures of critters_e / critters_f (kites to volcano), CONTRACT3 COMBAT 9e.
// Data plus small hooks for abilities.js; imports nothing and touches THREE only through A.
// Every move has its own prop (wind-up and effect) and a pose cue laid over the creature's own rig.
// Host: picks and moves monsters. Every device: draws the event and judges ONLY its own goblin.
// Nothing here falls from above, and every target spot is fixed when the wind-up starts.
// A hook that acts while a status lasts must keep() its event alive that long, or it stops early.

const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const GOLD = '#ffd23d', WHITE = '#ffffff', DARK = '#2a1b38', RED = '#e0342e', PINK = '#ff7ad1', WOOD = '#8a5a2b', PAPER = '#fff4e0', IRON = '#8a8ea0',
  CYAN = '#7ae8ff', ICE = '#bfe8ff', LIME = '#7be05a', PURPLE = '#b06bff', HONEY = '#ffb000', FIRE = '#ff6a1f', BONE = '#e8dfc4', INK = '#3a1458', ZAP = '#fff36b', BREAD = '#eaaf5c';

/* ---------- pose cues: laid over the rig's own pose (crawl resets the root every frame, so nothing piles up) ----------
   k fills 0..1 during the wind-up, f drops 1..0 after the move goes off */
const step = (r, d) => { r.position.x += Math.sin(r.rotation.y) * d; r.position.z += Math.cos(r.rotation.y) * d; };
const size = (r, x, y, z = x) => { r.scale.x *= x; r.scale.y *= y; r.scale.z *= z; };
export const CUES = {
  rear: (r, k, f) => { r.rotation.x += -.4 * k + .55 * f; r.position.y += .16 * k; },
  nod: (r, k, f) => { r.rotation.x += -.22 * k + .85 * f; size(r, 1, 1 - .1 * f); },
  squash: (r, k, f) => size(r, 1 + .22 * k - .12 * f, 1 - .3 * k + .34 * f),
  puff: (r, k, f) => { const s = 1 + .26 * k + .28 * f; size(r, s, 1 + .16 * k + .1 * f, s); },
  tall: (r, k, f) => { size(r, 1 - .14 * k, 1 + .38 * k); r.position.y += Math.sin(f * PI) * .5; },
  whirl: (r, k, f) => { r.rotation.y += k * k * TAU * 2 + f * f * TAU; },
  rattle: (r, k, f, t) => { r.position.x += Math.sin(t * 50) * .09 * k; r.rotation.z += Math.sin(t * 37) * .16 * k + Math.sin(t * 21) * .2 * f; },
  lunge: (r, k, f) => { step(r, .7 * Math.sin(f * PI) - .32 * k); r.rotation.x += -.18 * k + .45 * f; },
  lean: (r, k, f) => { r.rotation.z += .4 * k - .5 * f; r.position.y += .1 * k; },
  sway: (r, k, f, t) => { r.rotation.z += Math.sin(t * 9) * .25 * Math.max(k, f); r.position.y += .08 * k; },
  hop: (r, k, f) => { r.position.y += .5 * k + Math.sin(f * PI) * .75; },
  dig: (r, k, f) => { r.position.y += -.45 * k + .4 * f; size(r, 1 + .1 * k, 1 - .18 * k); },
  flip: (r, k, f) => { r.rotation.x += TAU * f * f - .3 * k; r.position.y += .3 * k; },
  pump: (r, k, f, t) => { const b = Math.abs(Math.sin(t * 14)) * Math.max(k, f); size(r, 1 - .08 * b, 1 + .2 * b); },
  wobble: (r, k, f, t) => { const a = Math.max(k, f); r.rotation.x += Math.cos(t * 11) * .2 * a; r.rotation.z += Math.sin(t * 11) * .2 * a; }
};
function cue(A, ev, name, grow) {
  const rig = A.mob(ev.mob)?.rig, m = A.mob(ev.mob);
  if (!rig?.pose || !name) return;
  if (!rig.cuedD) {
    const pose = rig.pose;
    rig.cuedD = true;
    rig.pose = (mm, t) => {
      pose(mm, t);
      const c = mm.cueD;
      if (!c || c.left-- <= 0) return;
      CUES[c.name](rig.root, c.k, c.f, t);
      if (c.grow > 1) size(rig.root, c.grow, c.grow, c.grow);
    };
  }
  const t = ev.t - ev.wind;
  m.cueD = { name, k: ev.fired ? 0 : clamp(ev.t / ev.wind), f: ev.fired ? clamp(1 - t / .6) : 0, left: 2, grow };
}

/* ---------- little helpers for the hooks ---------- */
// boxes: [x, y, z, w, h, d, color, opacity]
function prop(A, ev, boxes, s = 1) {
  const g = A.own(ev, new A.THREE.Group());
  for (const [x, y, z, w, h, d, c, o] of boxes) A.box(g, c, w * s, h * s, d * s, x * s, y * s, z * s, o);
  return g;
}
const ground = (A, x, z) => A.heightAt(x, z);
function put(A, g, x, z, y = 0, ry = 0) { g.position.set(x, ground(A, x, z) + y, z); g.rotation.y = ry; return g; }
const gap = (A, x, z) => Math.hypot(A.me.x - x, A.me.z - z);
const where = (A, ev) => {
  const m = A.mob(ev.mob);
  return m ? { x: m.x, z: m.z, y: m.y ?? ground(A, m.x, m.z), h: m.target?.height ?? 1.6 * (m.scale ?? 1), s: m.scale ?? 1, face: m.face ?? ev.dir } : { x: ev.x, z: ev.z, y: ev.y, h: 1.4, s: 1, face: ev.dir };
};
const statusesOn = (A, q, i) => i === 0 ? Object.values(A.S.current()).filter(Boolean) : A.S.read(typeof q.zs === 'string' ? q.zs : typeof q.z === 'string' ? q.z : '');
const mine = (A, ev, key) => Object.values(A.S.current()).find(s => s && s.key === key && (s.src || 0) === ev.mob);
const holders = (A, ev, keys) => A.party().map((q, i) => statusesOn(A, q, i).some(s => keys.includes(s.key) && (s.src || 0) === ev.mob) ? (i ? q : A.me) : null).filter(Boolean);
const hash = peer => { let h = 0x811c9dc5; for (const c of String(peer)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h.toString(36).slice(-3).padStart(3, '0'); };
const after = ev => ev.t - ev.wind;
const first = (ev, key) => ev.data[key] ? false : (ev.data[key] = true);
const keep = (ev, seconds) => { ev.end = Math.max(ev.end, ev.wind + seconds); };
const host = A => !!A.env.isHost?.();
const gone = m => !m || m.dead > 0 || m.hp <= 0;
const myTag = A => hash(A.env.myPeer?.() ?? A.party()[0]?.peer ?? 'me');
const alive = o => !!o && !o.dead && !(o.hp <= 0);
const near = (A, ev, x, z, r) => A.mobs().filter(o => o.id !== ev.mob && alive(o) && Math.hypot(o.x - x, o.z - z) < r);
const pick = (A, ev, n) => { const r = A.R(ev.eid); let v = 0; for (let i = 0; i < 7; i++) v = r(); return Math.floor(v * n); };   // the engine's choice from a status list
// is my goblin looking toward that point?
const watching = (me, x, z) => Math.abs(turn(Math.atan2(x - me.x, z - me.z), me.face ?? 0)) < 1.2;
// boxes laid along a floor segment
function strip(A, ev, x0, z0, x1, z1, color, w, y, opacity) {
  const len = Math.hypot(x1 - x0, z1 - z0), g = A.own(ev, new A.THREE.Group());
  put(A, g, x0, z0, y, Math.atan2(x1 - x0, z1 - z0));
  A.box(g, color, w, .05, len, 0, 0, len / 2, opacity);
  return g;
}
const segDist = (A, x0, z0, x1, z1) => {
  const ax = x1 - x0, az = z1 - z0, t = clamp(((A.me.x - x0) * ax + (A.me.z - z0) * az) / (ax * ax + az * az || 1));
  return Math.hypot(A.me.x - x0 - ax * t, A.me.z - z0 - az * t);
};
function circle(A, g, x, z, r, color, opacity = .28) {
  A.flatMesh(g, A.discGeo, color, opacity, r, x, ground(A, x, z) + .1, z);
  A.flatMesh(g, A.rimGeo, color, .9, r, x, ground(A, x, z) + .13, z);
}
// shoves my goblin along for a while (never off a ledge)
function slide(A, ev, dt, key, dir, speed) {
  if (mine(A, ev, key) && !(A.me.dead > 0)) A.moveMe(Math.sin(dir) * speed * dt, Math.cos(dir) * speed * dt);
}

/* ---------- the prop of a move ----------
   w: boxes that grow while it winds up, held at 'head' (default) | 'mouth' | 'orbit' | 'back' | 'spot'
   act: what `b` (default w) does once it fires (solo: shots hide the engine's plain box):
     fly · ring · burst · spot · mob · orbit · dust · shots · zones · hold (on a caught goblin) · rope · beam */
const HELD = ['hold', 'rope'];
function reach(A, ev) {
  if (ev.use.includes('lane')) return A.val(ev, 'lane', 'len');
  if (ev.use.includes('charge')) return ev.run;
  for (const u of ev.use) { const r = A.val(ev, u, 'r'); if (r) return r; }
  return 2;
}
function windShow(A, ev, o) {
  if (!o.w) return;
  const at = o.at ?? 'head', n = at === 'orbit' ? o.n ?? 4 : 1;
  if (!ev.data.wg?.[0].parent) ev.data.wg = Array.from({ length: n }, () => prop(A, ev, o.w, o.s));
  const m = where(A, ev), k = clamp(ev.t / ev.wind);
  ev.data.wg.forEach((g, i) => {
    let x = m.x, z = m.z, y = m.y + m.h + .35 + Math.sin(ev.t * 8) * .06;
    if (at === 'mouth') { x += Math.sin(ev.dir) * .7 * m.s; z += Math.cos(ev.dir) * .7 * m.s; y = m.y + m.h * .55; }
    else if (at === 'back') { x -= Math.sin(ev.dir) * .65 * m.s; z -= Math.cos(ev.dir) * .65 * m.s; y = m.y + m.h * .6; }
    else if (at === 'spot') { x = ev.x2; z = ev.z2; y = ground(A, x, z) + .08; }
    else if (at === 'orbit') { const a = i / n * TAU + ev.t * (2 + k * 5); x += Math.sin(a) * m.s; z += Math.cos(a) * m.s; y = m.y + m.h * (.2 + k * .7); }
    g.position.set(x, y, z); g.rotation.y = ev.dir + (at === 'head' ? ev.t * (o.turn ?? 0) : 0);
    g.scale.setScalar(.35 + .65 * k);
  });
}
function actBuild(A, ev, o) {
  const act = o.act;
  if (!act) return;
  const boxes = o.b ?? o.w;
  if (act === 'shots') { if (o.solo) for (const g of ev.shots ?? []) for (const c of g.children) c.visible = false; for (const g of ev.shots ?? []) for (const [x, y, z, w, h, d, c, op] of boxes) A.box(g, c, w, h, d, x, y, z, op); return; }
  if (act === 'zones') { ev.data.ag = (ev.zones ?? []).map(z => { const g = prop(A, ev, boxes, o.s); put(A, g, z.x, z.z); g.userData.zone = z; return g; }); return; }
  if (HELD.includes(act)) { ev.data.ag = []; return; }
  const n = act === 'ring' || act === 'burst' ? o.n ?? 8 : act === 'orbit' ? o.n ?? 4 : act === 'dust' ? 7 : act === 'beam' ? o.n ?? 9 : 1;
  ev.data.ag = Array.from({ length: n }, () => prop(A, ev, boxes, o.s));
  if (act === 'dust') for (const g of ev.data.ag) g.visible = false;
}
function actShow(A, ev, o) {
  const act = o.act, list = ev.data.ag, t = after(ev);
  if (!act || !list) return;
  const m = where(A, ev);
  if (HELD.includes(act)) {
    const who = holders(A, ev, o.keys ?? [].concat(ev.move.status).join('+').split('+'));
    const per = act === 'rope' ? 7 : 1;
    while (list.length < who.length * per) list.push(prop(A, ev, act === 'rope' ? [[0, 0, 0, .14, .14, .14, o.line ?? PAPER]] : o.b ?? o.w, o.s));
    list.forEach((g, i) => {
      const q = who[Math.floor(i / per)];
      g.visible = !!q;
      if (!q) return;
      const y = (q === A.me ? A.me.y : q.y) ?? ground(A, q.x, q.z);
      if (act === 'hold') { g.position.set(q.x, y + (o.y ?? 0), q.z); g.rotation.y = t * (o.turn ?? 0); return; }
      const u = (i % per + .5) / per;
      g.position.set(m.x + (q.x - m.x) * u, (m.y + m.h * .6) * (1 - u) + (y + .5) * u - Math.sin(u * PI) * .2, m.z + (q.z - m.z) * u);
    });
    return;
  }
  const moved = ev.use.some(u => u === 'leap' || u === 'burrow');
  const ox = moved ? ev.x2 : ev.move.p?.at === 'tgt' ? ev.x2 : m.x, oz = moved ? ev.z2 : ev.move.p?.at === 'tgt' ? ev.z2 : m.z;
  list.forEach((g, i) => {
    if (act === 'fly') {
      const d = reach(A, ev) * clamp(t / (o.time ?? .28));
      g.position.set(ev.x + Math.sin(ev.dir) * d, ev.y + (o.y ?? .8), ev.z + Math.cos(ev.dir) * d); g.rotation.y = ev.dir; g.scale.setScalar(1 + t * .5);
    } else if (act === 'beam') {
      const d = reach(A, ev) * (i + .5) / list.length;
      g.visible = t < (o.time ?? .4) && t * 30 >= d;
      g.position.set(ev.x + Math.sin(ev.dir) * d, ev.y + (o.y ?? .8) + Math.sin(t * 30 + i * 2) * .1, ev.z + Math.cos(ev.dir) * d); g.rotation.y = ev.dir;
    } else if (act === 'ring') {
      const a = i / list.length * TAU, r = .8 + (reach(A, ev) - .8) * clamp(t / (o.time ?? .6));
      put(A, g, ev.x + Math.sin(a) * r, ev.z + Math.cos(a) * r, o.y ?? .4, a);
    } else if (act === 'burst') {
      const a = i / list.length * TAU + i, r = .4 + t * 3;
      g.position.set(ox + Math.sin(a) * r, ground(A, ox, oz) + Math.max(.1, .5 + t * 3.5 - t * t * 8), oz + Math.cos(a) * r); g.rotation.set(t * 9 + i, a, 0);
    } else if (act === 'spot') {
      put(A, g, ox, oz, o.y ?? 0, ev.dir); g.scale.setScalar(.6 + .6 * Math.sin(clamp(t / .45) * PI * .75));
    } else if (act === 'mob') {
      g.position.set(m.x, m.y + (o.y ?? 0), m.z); g.rotation.y = m.face; g.scale.setScalar(m.s);
    } else if (act === 'orbit') {
      const a = i / list.length * TAU + t * 4;
      g.position.set(m.x + Math.sin(a) * 1.1 * m.s, m.y + m.h * .55 + Math.sin(a * 2 + t * 3) * .2, m.z + Math.cos(a) * 1.1 * m.s); g.rotation.y = a;
    } else if (act === 'dust') {
      if (i === Math.floor(t / .1) && !g.visible) { g.visible = true; put(A, g, m.x, m.z, .05, m.face); }
    }
  });
}
// a move: the fields abilities.js reads, plus its prop, cue and any hooks of its own
function move(f, look = {}, hooks = {}) {
  const parts = String(f.status ?? '').split('+').length;
  const linger = look.linger ?? (HELD.includes(look.act) ? (f.dur ?? 3) * parts + .5 : look.act ? .6 : 0);
  return {
    on: 'cd', ...f,
    show(A, ev, dt) {
      cue(A, ev, look.cue, hooks.grow?.(A, ev));
      if (!ev.fired) windShow(A, ev, look); else actShow(A, ev, look);
      hooks.show?.(A, ev, dt);
    },
    fire(A, ev) {
      // zones and mimics live exactly as long as the engine says; everything else may linger for its prop
      if (linger && !ev.use.some(u => ['puddle', 'trap', 'cloud', 'trail', 'wall', 'field', 'mimic'].includes(u))) keep(ev, linger);
      actBuild(A, ev, look);
      hooks.fire?.(A, ev);
    },
    ...(hooks.tick ? { tick: hooks.tick } : {}),
    ...(hooks.host ? { host: hooks.host } : {})
  };
}
const kit = (name, tip, ...moves) => ({ name, tip, basic: true, moves });

/* ---------- the longer tricks ---------- */
const unwind = {                                             // flagwyrm: run one full circle to spin the flags off
  tick(A, ev) {
    if (!mine(A, ev, 'wrap')) { ev.data.face = undefined; ev.data.spin = 0; return; }
    keep(ev, after(ev) + .3);
    const f = A.me.face ?? 0;
    if (ev.data.face !== undefined) ev.data.spin = (ev.data.spin ?? 0) + turn(f, ev.data.face);
    ev.data.face = f;
    if (Math.abs(ev.data.spin ?? 0) > TAU) { A.S.clear('wrap'); A.floatText(A.me.x, (A.me.y ?? 0) + 2.2, A.me.z, 'UNWOUND!', GOLD); }
  }
};
// lays wall or trap or puddle spots of our own choosing before the move fires (the engine then draws and judges them)
const lay = (make) => (A, ev) => { if (!ev.fired && !ev.zones) ev.zones = make(A, ev).filter(z => A.footing(z.x, z.z)); };
// what the floor is made of, over the family colour of the warning
const lower = ev => { for (const z of ev.zones ?? []) if (z.g) z.g.scale.y = .4; };
const coat = (A, ev, color) => { for (const z of ev.zones ?? []) if (z.g && !z.coated) { z.coated = true; A.flatMesh(z.g, A.discGeo, color, .6, z.r * .78, 0, .11, 0); } };
const river = lay((A, ev) => Array.from({ length: 5 }, (_, i) => ({ x: ev.x + Math.sin(ev.dir) * (1.3 + i * .9), z: ev.z + Math.cos(ev.dir) * (1.3 + i * .9), r: .42, kind: 'wall' })));
const crust = {
  show: river,
  tick(A, ev) {                                              // the river cools: grey crust forms on the step
    lower(ev);
    if (after(ev) < 1 || !first(ev, 'cold')) return;
    for (const z of ev.zones ?? []) put(A, prop(A, ev, [[0, .52, 0, .8, .14, .8, '#4a4450'], [.15, .62, -.1, .4, .1, .4, '#6a6470']]), z.x, z.z);
  }
};
const kernelDirs = ev => [-.5, 0, .5].map(a => ev.dir + a);
const kernels = {
  show: lay((A, ev) => kernelDirs(ev).map(a => {
    let d = 0;
    while (d < 6 && A.footing(ev.x + Math.sin(a) * (d + .3), ev.z + Math.cos(a) * (d + .3))) d += .3;
    return { x: ev.x + Math.sin(a) * d, z: ev.z + Math.cos(a) * d, r: .55, kind: 'trap' };
  })),
  tick(A, ev) { for (const g of ev.data.ag ?? []) g.visible = after(ev) > 1.45; for (const z of ev.zones ?? []) if (z.g) z.g.visible = after(ev) > 1.45 && !z.sprung; }
};
const honeyed = lay((A, ev) => [{ x: ev.x2, z: ev.z2, r: 1.3, kind: 'puddle' }, { x: (ev.x + ev.x2) / 2, z: (ev.z + ev.z2) / 2, r: .8, kind: 'puddle' }]);
const salted = lay((A, ev) => [{ x: ev.x + Math.sin(ev.dir) * 1.9, z: ev.z + Math.cos(ev.dir) * 1.9, r: 1.2, kind: 'puddle' }]);
const seasoning = {                                          // salt: with a pepper pot near it becomes a sneeze storm
  show: salted,
  fire(A, ev) {
    const m = where(A, ev);
    ev.data.storm = A.mobs().some(o => alive(o) && o.type === 'kitchen:pepper' && Math.hypot(o.x - m.x, o.z - m.z) < 6);
    if (ev.data.storm) { A.emit(ev.x2, ground(A, ev.x2, ev.z2) + 1, ev.z2, [WHITE, '#3a2a20'], { n: 28, speed: 4 }); A.floatText(ev.x, ev.y + 2, ev.z, 'SEASONING!', PAPER); }
  },
  tick(A, ev) {
    coat(A, ev, PAPER);
    if (ev.data.storm && (ev.done.has('hit') || ev.done.has('zone')) && first(ev, 'sneezed')) A.S.apply('sneeze', { src: ev.mob, dur: 3 });
  }
};
const holdYourNose = {                                       // pepper: hit him while he winds up and he swallows it
  show(A, ev) {
    const m = A.mob(ev.mob);
    if (!m || ev.fired || !host(A)) return;
    ev.data.hp ??= m.hp;
    if (m.hp < ev.data.hp) { m.stun = Math.max(m.stun ?? 0, .5); A.floatText(m.x, (m.y ?? 0) + 2, m.z, 'mmf!', PAPER); }
  }
};
const circuit = {                                            // eel: a live wire to the other eel (or to the spot it saw you)
  ends(A, ev) {
    if (ev.data.ends) return ev.data.ends;
    if (host(A)) {                                           // the host picks the far end and sends it in x2,z2
      const type = A.mob(ev.mob)?.type, gap2 = o => Math.hypot(o.x - ev.x, o.z - ev.z);
      const other = near(A, ev, ev.x, ev.z, 8).filter(o => o.type === type).sort((p, q) => gap2(p) - gap2(q))[0];
      if (other) { ev.x2 = other.x; ev.z2 = other.z; }
    }
    return (ev.data.ends = [ev.x, ev.z, ev.x2, ev.z2]);
  },
  show(A, ev) {
    const [x0, z0, x1, z1] = circuit.ends(A, ev);
    if (!ev.fired && !ev.data.floor?.parent) {
      ev.data.floor = strip(A, ev, x0, z0, x1, z1, ev.color, .8, .09, .35);
      for (const [x, z] of [[x0, z0], [x1, z1]]) put(A, prop(A, ev, [[0, .25, 0, .16, .5, .16, IRON], [0, .6, 0, .26, .22, .26, ZAP]]), x, z);
    }
  },
  fire(A, ev) {
    keep(ev, 1.2);
    const [x0, z0, x1, z1] = circuit.ends(A, ev), n = Math.max(3, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .45));
    ev.data.arc = Array.from({ length: n }, (_, i) => put(A, prop(A, ev, [[0, 0, 0, .14, .14, .4, ZAP], [0, .1, 0, .06, .06, .2, WHITE]]), x0 + (x1 - x0) * (i + .5) / n, z0 + (z1 - z0) * (i + .5) / n, .5, Math.atan2(x1 - x0, z1 - z0)));
    A.tone(150, 1400, .4, 'sawtooth', .07);
  },
  tick(A, ev) {
    const [x0, z0, x1, z1] = circuit.ends(A, ev), t = after(ev);
    ev.data.arc.forEach((g, i) => { g.position.y = ground(A, g.position.x, g.position.z) + .5 + Math.sin(i * 2.7 + Math.floor(t * 8) * 1.9) * .2; g.visible = t < 1.1; });
    if (t < 1.1 && segDist(A, x0, z0, x1, z1) < .45) A.hit(ev, { from: { x: x0, z: z0 } });
  }
};
const helmetSwap = {                                         // hermit: he wears your hat while you wear his helmet
  fire(A, ev) { keep(ev, 3.2); },
  show(A, ev) {
    if (!ev.fired) return;
    const m = where(A, ev);
    ev.data.hat ??= prop(A, ev, [[0, 0, 0, .46, .08, .46, RED], [0, .14, 0, .28, .22, .28, RED], [0, .08, 0, .3, .05, .3, GOLD]]);
    ev.data.hat.visible = holders(A, ev, ['box']).length > 0;
    ev.data.hat.position.set(m.x, m.y + m.h + .15, m.z);
  }
};
const strength = {                                           // striker: swing at him while the button is lit and the puck comes back
  show(A, ev) {
    const t = after(ev), open = ev.fired && t > .8 && t < 2.3, m = where(A, ev);
    if (!ev.data.button?.parent) ev.data.button = prop(A, ev, [[0, .12, 0, .5, .14, .5, RED], [0, .24, 0, .3, .1, .3, GOLD]]);
    ev.data.button.visible = open;
    ev.data.button.position.set(m.x + Math.sin(m.face) * .75 * m.s, m.y + .1 + Math.abs(Math.sin(t * 9)) * .1, m.z + Math.cos(m.face) * .75 * m.s);
  },
  fire(A, ev) { keep(ev, 2.4); },
  tick(A, ev) {
    const t = after(ev), m = A.mob(ev.mob);
    if (t < .8 || t > 2.3 || !m) return;
    const swung = A.party().some((q, i) => (i ? !!q.busy : A.me.attackT >= 0 || A.me.castT >= 0) && Math.hypot((i ? q.x : A.me.x) - m.x, (i ? q.z : A.me.z) - m.z) < 2.3);
    if (!swung || !first(ev, 'rung')) return;
    if (host(A)) m.stun = 1.8;
    A.emit(m.x, (m.y ?? 0) + 2.1, m.z, [GOLD, WHITE], { n: 30, speed: 5, up: 3 });
    A.floatText(m.x, (m.y ?? 0) + 2.4, m.z, 'DING!', GOLD); A.tone(1760, 1700, .6, 'triangle', .12);
  }
};
const slipperyClaw = {                                       // claw machine: more often than not it lets go
  tick(A, ev) {
    if (A.R(ev.eid) * 1 > .6 || !mine(A, ev, 'carry')) return;
    ev.data.gripped = ev.data.gripped ?? after(ev);
    if (after(ev) - ev.data.gripped < 1.1) return;
    A.S.clear('carry');
    A.floatText(A.me.x, (A.me.y ?? 0) + 2.2, A.me.z, 'IT DROPPED YOU!', PINK);
  }
};
const boo = {                                                // the prize: stare at it and it stays put
  show(A, ev) {
    if (ev.fired || ev.data.mark?.parent) return;
    ev.data.mark = A.own(ev, new A.THREE.Group());
    circle(A, ev.data.mark, ev.x2, ev.z2, 1.5, ev.color, .24);
    for (const s of [-1, 1]) A.box(ev.data.mark, DARK, .22, .06, .34, ev.x2 + s * .28, ground(A, ev.x2, ev.z2) + .16, ev.z2);
  },
  fire(A, ev) { keep(ev, .7); },
  host(A, m, ev) {
    const list = A.party(), i = list.findIndex((p, k) => (k ? hash(p.peer) : myTag(A)) === ev.tgt);
    if (i < 0) return;
    const who = i ? list[i] : A.me;
    if (who.face !== undefined && watching(who, m.x, m.z)) return;
    const d = Math.hypot(ev.x - ev.x2, ev.z - ev.z2) || 1, x = ev.x2 + (ev.x - ev.x2) / d * .8, z = ev.z2 + (ev.z - ev.z2) / d * .8;
    if (!A.footing(x, z)) return;
    m.x = x; m.z = z;
  },
  tick(A, ev) {
    if ((ev.tgt && ev.tgt !== myTag(A)) || after(ev) > .15 || watching(A.me, ev.x, ev.z) || gap(A, ev.x2, ev.z2) > 1.75 || !A.hit(ev, { from: { x: ev.x, z: ev.z } })) return;
    A.floatText(ev.x2, ground(A, ev.x2, ev.z2) + 2, ev.z2, 'BOO!', PINK); A.tone(300, 1400, .25, 'square', .14);
  }
};
const hatAway = {                                            // snips: the hat tumbles from you to him
  tick(A, ev) {
    if (!ev.done.has('hit')) return;
    const t = after(ev), m = where(A, ev), k = clamp(t / .7);
    ev.data.from ??= [A.me.x, A.me.z];
    ev.data.hat ??= prop(A, ev, [[0, 0, 0, .44, .08, .44, RED], [0, .13, 0, .26, .2, .26, RED]]);
    const [x, z] = ev.data.from;
    ev.data.hat.visible = k < 1;
    ev.data.hat.position.set(x + (m.x - x) * k, ground(A, x, z) + .3 + Math.sin(k * PI) * .9, z + (m.z - z) * k);
    ev.data.hat.rotation.set(t * 11, 0, t * 7);
  }
};
const PAINT_R = 2.2;
const paintRing = {                                          // brush: the middle of the circle is the clean spot
  show(A, ev) {
    if (ev.fired || ev.data.tele?.parent) return;
    const g = ev.data.tele = A.own(ev, new A.THREE.Group());
    for (const r of [PAINT_R - .4, PAINT_R + .4]) A.flatMesh(g, A.rimGeo, ev.color, .9, r, ev.x2, ground(A, ev.x2, ev.z2) + .12, ev.z2);
  },
  fire(A, ev) {
    keep(ev, 3.5);
    ev.data.wet = Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return put(A, prop(A, ev, [[0, 0, 0, .75, .06, .65, i % 4 ? INK : PURPLE]]), ev.x2 + Math.sin(a) * PAINT_R, ev.z2 + Math.cos(a) * PAINT_R, .1, a); });
  },
  tick(A, ev) {
    const t = after(ev);
    for (const g of ev.data.wet) g.visible = t < 3.3;
    if (t < 3.3 && Math.abs(gap(A, ev.x2, ev.z2) - PAINT_R) < .38) A.hit(ev, { from: { x: ev.x2, z: ev.z2 } });
  }
};
const passFrog = {                                           // frog kiss: bump a friend and they catch it
  tick(A, ev) {
    if (ev.done.has('hit') || ev.data.got) return;
    if (holders(A, ev, ['frog']).some(q => q !== A.me && gap(A, q.x, q.z) < 1.1)) ev.data.got = A.S.apply('frog', { src: ev.mob, dur: ev.move.dur });
  }
};
const TWIN = (ev) => [2 * ev.x - ev.x2, 2 * ev.z - ev.z2];
const twinWings = {                                          // swan: your spot and its reflection; caught goblins trade places
  show(A, ev) {
    if (ev.fired || ev.data.other?.parent) return;
    ev.data.other = A.own(ev, new A.THREE.Group());
    circle(A, ev.data.other, ...TWIN(ev), 1.3, PURPLE, .28);
  },
  fire(A, ev) {
    keep(ev, .8);
    const [x, z] = TWIN(ev);
    for (const [px, pz, c] of [[ev.x2, ev.z2, WHITE], [x, z, PURPLE]]) A.emit(px, ground(A, px, pz) + .6, pz, [c, '#43307a'], { n: 18, speed: 4 });
  },
  tick(A, ev) {
    if (after(ev) > .15) return;
    const [x, z] = TWIN(ev), here = gap(A, ev.x2, ev.z2) <= gap(A, x, z);
    if (gap(A, x, z) < 1.55) A.hit(ev);
    if (!ev.done.has('hit') || !first(ev, 'traded')) return;
    const [tx, tz] = here ? [x, z] : [ev.x2, ev.z2];
    if (A.footing(tx, tz)) A.placeMe(tx, tz);
  }
};
const suitcase = {                                           // lost luggage: off it walks, with you inside
  fire(A, ev) { keep(ev, 3.8); },
  tick(A, ev, dt) {
    const m = A.mob(ev.mob);
    if (!m || !host(A) || !holders(A, ev, ['swallow']).length) return;
    A.moveMob(m, m.x - Math.sin(ev.dir) * 1.5 * dt, m.z - Math.cos(ev.dir) * 1.5 * dt);
    m.face = ev.dir + PI; m.moving = 1; m.gait = (m.gait ?? 0) + dt * 9;
  }
};
const lampGreen = {                                          // phantom signal: green lets everyone go
  show(A, ev) {
    const m = where(A, ev), green = ev.fired && after(ev) > 2.4;
    if (!ev.data.red?.parent) { ev.data.red = prop(A, ev, [[0, 0, 0, .34, .34, .34, RED], [0, .24, 0, .46, .1, .46, DARK]]); ev.data.green = prop(A, ev, [[0, 0, 0, .34, .34, .34, LIME], [0, .24, 0, .46, .1, .46, DARK]]); }
    for (const [g, on] of [[ev.data.red, !green], [ev.data.green, green]]) { g.visible = on; g.position.set(m.x, m.y + m.h + .4, m.z); g.scale.setScalar(ev.fired ? 1.3 : .5 + clamp(ev.t / ev.wind) * .8); }
  },
  tick(A, ev) {
    planted(A, ev);
    if (after(ev) <= 2.4) return;
    ev.done.add('hit');                                      // nobody is caught once it shows green
    if (first(ev, 'green')) { if (mine(A, ev, 'stone')) A.S.clear('stone'); A.tone(880, 1320, .3, 'sine', .1); }
  }
};
const rails = {                                              // trackworm: once on the line you go where it goes
  tick(A, ev, dt) {
    const pts = ev.points;
    for (const z of pts) if (z.g && !z.tied) { z.tied = true; for (const s of [-1, 1]) A.box(z.g, IRON, .09, .09, .5, s * .22, .14, 0); A.box(z.g, WOOD, .7, .07, .16, 0, .09, 0); const i = pts.indexOf(z), p = pts[i - 1] ?? z; z.g.userData.turn = Math.atan2(z.x - p.x, z.z - p.z); }
    for (const z of pts) if (z.g) z.g.rotation.y = z.g.userData.turn ?? 0;
    if (!mine(A, ev, 'butter') || pts.length < 2 || A.me.dodgeT > 0) return;
    let best = -1, at = .9;
    pts.forEach((z, i) => { const d = gap(A, z.x, z.z); if (d < at) { at = d; best = i; } });
    if (best < 0) return;
    const a = pts[Math.min(best, pts.length - 2)], b = pts[Math.min(best, pts.length - 2) + 1], d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    A.moveMe((b.x - a.x) / d * 3 * dt, (b.z - a.z) / d * 3 * dt);
  }
};
const cardboard = {                                          // photographer: the flash, and the cut-out of whoever it caught
  fire(A, ev) { keep(ev, 1); },
  tick(A, ev) {
    const t = after(ev), q = t < .9 && !ev.data.you ? holders(A, ev, ['stone'])[0] : null;
    if (q) {
      const d = Math.hypot(ev.x - q.x, ev.z - q.z) || 1, x = q.x + (ev.x - q.x) / d * .8, z = q.z + (ev.z - q.z) / d * .8;
      ev.data.you = put(A, prop(A, ev, [[0, .5, 0, .5, .7, .04, PAPER], [0, 1.02, 0, .6, .44, .04, PAPER], [-.14, 1.06, .04, .08, .08, .02, DARK], [.14, 1.06, .04, .08, .08, .02, DARK], [0, .9, .04, .24, .05, .02, DARK], [0, .08, 0, .4, .1, .3, WOOD]]), x, z, 0, ev.dir + PI);
      ev.data.flash = put(A, prop(A, ev, [[0, 1, 0, 1.6, 2, 1.6, WHITE, .45]]), q.x, q.z);
      ev.data.at = t;
      keep(ev, t + 2.2);
    }
    if (ev.data.flash && t > ev.data.at + .2) ev.data.flash.visible = false;
  }
};
const bandit = {                                             // three reels above its head; they say which curse
  FACES: [                                                   // sword (disarm), frog, tiny goblin (shrink), gold cherries (jackpot)
    [[0, .06, .09, .08, .34, .04, IRON], [0, -.12, .09, .24, .06, .04, GOLD], [0, -.2, .09, .07, .1, .04, WOOD]],
    [[0, -.04, .09, .32, .24, .04, LIME], [-.1, .12, .09, .12, .12, .04, LIME], [.1, .12, .09, .12, .12, .04, LIME], [-.1, .13, .12, .04, .04, .02, DARK], [.1, .13, .12, .04, .04, .02, DARK]],
    [[0, -.06, .09, .12, .14, .04, PINK], [0, .06, .09, .16, .12, .04, PINK], [-.17, .18, .09, .12, .05, .04, DARK], [.17, .18, .09, .12, .05, .04, DARK], [-.17, -.2, .09, .12, .05, .04, DARK], [.17, -.2, .09, .12, .05, .04, DARK]],
    [[-.1, -.1, .09, .16, .16, .04, RED], [.11, -.05, .09, .16, .16, .04, RED], [-.04, .08, .09, .04, .2, .04, LIME], [.05, .1, .09, .04, .18, .04, LIME], [0, .2, .09, .3, .06, .04, GOLD]]
  ],
  show(A, ev) {
    const m = where(A, ev);
    if (!ev.data.reels?.[0].parent) {
      ev.data.reels = [-1, 0, 1].flatMap(() => bandit.FACES.map((face, i) => prop(A, ev, [[0, 0, 0, .5, .6, .12, i === 3 ? '#fff2a0' : PAPER], ...face])));
    }
    const chosen = pick(A, ev, 4), k = ev.fired ? 1 : clamp(ev.t / ev.wind);
    ev.data.reels.forEach((g, i) => {
      const reel = Math.floor(i / 4), face = i % 4, stopped = ev.fired || k > .4 + reel * .2;
      g.visible = face === (stopped ? chosen : Math.floor(ev.t * 9 + reel) % 4);
      g.position.set(m.x + Math.cos(ev.dir) * (reel - 1) * .56, m.y + m.h + .7, m.z - Math.sin(ev.dir) * (reel - 1) * .56); g.rotation.y = ev.dir;
    });
  },
  tick(A, ev) {
    planted(A, ev);
    if (pick(A, ev, 4) !== 3 || !ev.done.has('hit') || !first(ev, 'paid')) return;
    A.me.coins = (A.me.coins ?? 0) + 6;
    A.floatText(A.me.x, (A.me.y ?? 0) + 2.2, A.me.z, 'JACKPOT +6', GOLD); A.tone(880, 1760, .4, 'triangle', .1);
  }
};
const launched = {                                           // plunger: let go of the box like a pinball
  fire(A, ev) { keep(ev, 4.2); },
  tick(A, ev, dt) {
    const s = mine(A, ev, 'box');
    if (s) ev.data.boxed = s.left;
    else if (ev.data.boxed > 0 && first(ev, 'shot') && !(A.me.dead > 0)) { ev.data.fly = .4; A.floatText(A.me.x, (A.me.y ?? 0) + 2.2, A.me.z, 'LAUNCH!', CYAN); A.tone(300, 1500, .2, 'square', .12); }
    if (ev.data.fly > 0) {
      const k = Math.min(dt, ev.data.fly); ev.data.fly -= dt;
      A.moveMe(Math.sin(ev.dir) * 8 * k, Math.cos(ev.dir) * 8 * k);
      A.emit(A.me.x, (A.me.y ?? 0) + .6, A.me.z, [CYAN, WHITE], { n: 3, speed: 1, life: .3 });
    }
    if (!host(A)) return;                                    // whoever the ball runs into is knocked silly
    const who = holders(A, ev, ['box']);
    if (who.length) { ev.data.ball = who[0]; return; }
    const b = ev.data.ball;
    if (!b) return;
    ev.data.rolled = (ev.data.rolled ?? 0) + dt;
    const q = b === A.me ? A.me : A.party().find(p => p.peer === b.peer);
    if (ev.data.rolled < .6 && q) for (const o of near(A, ev, q.x, q.z, 1.2)) o.stun = Math.max(o.stun ?? 0, 1.2);
  }
};
const sliding = {                                             // fish slap: skate on until the ice melts or a wall stops you
  fire(A, ev) { keep(ev, (ev.move.dur ?? 2) + .2); },
  tick(A, ev, dt) { slide(A, ev, dt, 'ice', ev.dir, 2.2); }
};
const snowball = { tick(A, ev, dt) { if (after(ev) <= ev.run / 7) slide(A, ev, dt, 'ice', ev.dir, 7); } };   // packed in, you roll to the end of the run
const tumble = {
  tick(A, ev, dt) {
    if (!ev.done.has('hit') || A.me.dead > 0) return;
    if (first(ev, 'rolling')) keep(ev, after(ev) + 1.1);
    ev.data.roll = (ev.data.roll ?? 1) - dt;
    if (ev.data.roll > 0) A.moveMe(Math.sin(ev.dir) * 2.6 * dt, Math.cos(ev.dir) * 2.6 * dt);
  }
};
const retrace = {                                            // yesterday's guest: your own steps, a beat late
  show(A, ev) {
    ev.data.near ??= gap(A, ev.x, ev.z) < 8;                // no ghost for a goblin somewhere else
    if (!ev.data.near) return;
    ev.data.path ??= [];
    ev.data.path.push([ev.t, A.me.x, A.me.z]);
    if (ev.fired) return;
    if (!ev.data.start?.parent) {
      const [, x, z] = ev.data.path[0];
      ev.data.start = A.own(ev, new A.THREE.Group()); circle(A, ev.data.start, x, z, .7, ev.color, .3);
    }
  },
  fire(A, ev) {
    keep(ev, 3);
    ev.data.ghost = prop(A, ev, [[0, .45, 0, .42, .55, .3, '#c8b8ff', .55], [0, .96, 0, .54, .46, .44, '#c8b8ff', .55], [-.38, 1.04, 0, .22, .12, .06, '#c8b8ff', .55], [.38, 1.04, 0, .22, .12, .06, '#c8b8ff', .55], [-.12, 1, .24, .09, .07, .02, DARK], [.12, 1, .24, .09, .07, .02, DARK]]);
    ev.data.ghost.visible = false;
  },
  tick(A, ev) {
    const t = after(ev), g = ev.data.ghost, path = ev.data.path;
    if (!g || !path?.length) return;
    let at = path[0];
    for (const p of path) if (p[0] <= t) at = p; else break;
    g.visible = t < 2.8 && !ev.done.has('hit') && !gone(A.mob(ev.mob));
    put(A, g, at[1], at[2], .08);
    if (g.visible && gap(A, at[1], at[2]) < .55) A.hit(ev, { from: { x: at[1], z: at[2] } });
  }
};
const gorging = {                                            // munchworm: it grows while your weapon is inside
  grow: (A, ev) => ev.fired && holders(A, ev, ['disarm']).length ? 1.35 : 1
};
const firebreath = {                                         // hot mouth: your fiery breath singes monsters
  tick(A, ev, dt) {
    if (mine(A, ev, 'burn')) A.emit(A.me.x + Math.sin(A.me.face ?? 0) * .6, (A.me.y ?? 0) + 1, A.me.z + Math.cos(A.me.face ?? 0) * .6, [FIRE, GOLD], { n: 2, speed: 2, life: .3 });
    if (!host(A) || (ev.data.wait = (ev.data.wait ?? 0) - dt) > 0) return;
    ev.data.wait = .5;
    for (const q of holders(A, ev, ['burn'])) for (const o of near(A, ev, q.x, q.z, 1.6)) if (o.hp > 1) { o.hp = Math.max(1, o.hp - 4); A.floatText(o.x, (o.y ?? 0) + 1.6, o.z, '-4', FIRE); }
  }
};
const tail = {                                               // cinder newt: the tail stays behind, wriggling
  show(A, ev) {
    if (!ev.data.tail?.[0].parent) ev.data.tail = [0, 1, 2, 3].map(i => prop(A, ev, [[0, 0, 0, .28 - i * .05, .18 - i * .03, .34, i % 2 ? FIRE : '#c8382a'], [0, .14 - i * .02, 0, .1, .1, .1, GOLD]]));
    const a = ev.dir + PI / 2;
    ev.data.tail.forEach((g, i) => { const w = Math.sin(ev.t * 16 - i * 1.3) * .14 * (i + 1) * .6, d = i * .3; put(A, g, ev.x + Math.sin(a) * d + Math.sin(ev.dir) * w, ev.z + Math.cos(a) * d + Math.cos(ev.dir) * w, .14, a); });
    if (Math.random() < .2) A.emit(ev.x, ground(A, ev.x, ev.z) + .3, ev.z, [FIRE, GOLD], { n: 2, speed: 1, up: 2, life: .4 });
  },
  fire(A, ev) { keep(ev, 3); }
};

// applied without a source: a status tied to a monster that is already gone would end at once
const fluff = { tick(A, ev) { if (ev.done.has('hit') && first(ev, 'fluffed')) A.S.apply('feather+sneeze', { dur: 3 }); } };

const shuttle = {                                            // handcar: with you aboard it pumps up and down its line
  tick(A, ev, dt) {
    const m = A.mob(ev.mob);
    if (!m || !host(A) || after(ev) < ev.run / 7 + .4 || !holders(A, ev, ['carry']).length) { ev.data.car = null; return; }
    const car = ev.data.car ??= { x: m.x, z: m.z, way: -1 };
    const x = car.x + Math.sin(ev.dir) * 3.6 * car.way * dt, z = car.z + Math.cos(ev.dir) * 3.6 * car.way * dt;
    if (A.footing(x, z) && A.moveMob(m, x, z)) { car.x = m.x; car.z = m.z; } else { car.way *= -1; m.x = car.x; m.z = car.z; }
    m.face = ev.dir + (car.way < 0 ? PI : 0); m.moving = 1; m.gait = (m.gait ?? 0) + dt * 12;
  }
};
const accuse = {                                             // finger: while you are accused the other monsters come for you
  fire(A, ev) { keep(ev, 4.2); },
  tick(A, ev, dt) {
    const q = host(A) && holders(A, ev, ['mark'])[0];
    if (!q) return;
    for (const o of near(A, ev, q.x, q.z, 9)) {
      const d = Math.hypot(q.x - o.x, q.z - o.z);
      // never drag props, hidden or disguised monsters, carriers, or anyone mid-attack
      if (d < 1.3 || !(o.d?.speed > 0) || A.bits(o) & 25 || o.stun > 0 || o.wind > 0 || o.leap > 0 || o.charging > 0) continue;
      o.awake = true;
      A.moveMob(o, o.x + (q.x - o.x) / d * 1.8 * dt, o.z + (q.z - o.z) / d * 1.8 * dt);
    }
  }
};
// a monster that curses a patch of floor stands on it until the patch is gone, so the patch never chases anyone
function planted(A, ev) {
  const m = A.mob(ev.mob);
  if (m && host(A) && after(ev) < A.val(ev, 'field', 'life')) { m.x = ev.x; m.z = ev.z; m.moving = 0; }
}
// burrowers: the ring where they pop up stays on the floor while they are under it
const popMark = {
  fire(A, ev) { ev.data.pop = A.own(ev, new A.THREE.Group()); circle(A, ev.data.pop, ev.x2, ev.z2, A.val(ev, 'burrow', 'r'), ev.color, .3); },
  show(A, ev) { if (ev.data.pop) ev.data.pop.visible = after(ev) < A.val(ev, 'burrow', 'time') + .2; }
};

/* ---------- the catalog ---------- */
export const ABILITIES_D = {
  /* kite monastery */
  'kites:novice': kit('Head Bell', 'Helmeted! Roll twice, or a friend strikes the bell',
    move({ cd: 9, first: 2, range: [1.2, 4.5], wind: .95, use: ['leap', 'grab'], status: 'box', dur: 3, dmg: 8, p: { r: 1.15, time: .5, knock: 0 } },
      { w: [[0, 0, 0, .6, .34, .6, GOLD], [0, .24, 0, .4, .2, .4, GOLD], [0, -.2, 0, .7, .08, .7, '#b87c34']], cue: 'nod', act: 'hold', y: 1.4, b: [[0, 0, 0, .66, .18, .66, GOLD], [0, .15, 0, .36, .16, .36, GOLD], [0, .3, 0, .1, .1, .1, IRON]] },
      { fire(A, ev) { A.tone(196, 190, .9, 'triangle', .14); } })),
  'kites:koi': kit('Gale', 'Step out of the wind lane, or you go kite-light',
    move({ cd: 8, first: 2, range: [2, 8], wind: .9, use: ['lane', 'push'], status: 'feather', dur: 4, dmg: 7, p: { len: 9, width: 1.8, dist: 3, knock: 0 } },
      { w: [[0, 0, 0, .5, .5, .1, ICE, .5], [0, 0, .12, .3, .3, .1, WHITE, .6]], at: 'mouth', cue: 'puff', act: 'beam', n: 14, time: .7, y: .7, b: [[-.6, 0, 0, .07, .07, .9, WHITE, .7], [.5, .35, .2, .06, .06, .7, ICE, .7], [.1, -.3, -.2, .06, .06, .8, WHITE, .6]] })),
  'kites:flagwyrm': kit('Prayer Wrap', 'Wrapped in flags? Run a full circle, or mash',
    move({ cd: 9, first: 2, range: [2, 7], wind: .9, use: ['charge', 'trail'], status: 'wrap', dur: 3, dmg: 9, p: { len: 8, speed: 8, r: .65, life: 2.4, knock: 0 } },
      { w: [[0, 0, 0, .26, .34, .03, '#2a7aff'], [.3, -.03, 0, .26, .34, .03, '#ffc81a'], [-.3, -.03, 0, .26, .34, .03, RED], [0, .2, 0, .9, .04, .04, WOOD]], at: 'orbit', n: 3, cue: 'sway', act: 'dust', b: [[-.35, .5, 0, .3, .34, .03, '#2a7aff'], [0, .42, 0, .3, .34, .03, PAPER], [.35, .5, 0, .3, .34, .03, RED], [0, .7, 0, 1.1, .04, .04, WOOD]] },
      unwind)),

  /* boneyard of gods */
  'boneyard:finger': kit('J\'Accuse', 'Step off the pointing line, or every foe rushes you',
    move({ cd: 9, first: 2, range: [2, 9], wind: 1.1, use: ['lane'], status: 'mark', dur: 4, dmg: 7, p: { len: 10, width: .7, knock: 0 } },
      { w: [[0, 0, 0, .18, .18, .5, '#e8a880'], [0, 0, .34, .14, .14, .18, '#fff8f0']], cue: 'rear', act: 'beam', n: 16, time: .5, y: .9, b: [[0, 0, 0, .2, .2, .62, '#ffe08a'], [0, 0, 0, .08, .08, .66, WHITE]] },
      accuse)),
  'boneyard:halo': kit('Sainted', 'The halo lifts you: Roll to knock it off',
    move({ cd: 10, first: 2, range: [0, 2.4], wind: .9, use: ['ride'], status: 'balloon', dur: 3.5, dmg: 6, p: { r: 2.2, arc: 1.1 } },
      { w: [[-.34, 0, 0, .12, .08, .5, GOLD], [.34, 0, 0, .12, .08, .5, GOLD], [0, 0, -.34, .5, .08, .12, GOLD], [0, 0, .34, .5, .08, .12, GOLD]], turn: 7, cue: 'whirl', act: 'hold', y: 2.5, b: [[-.4, 0, 0, .12, .1, .6, GOLD], [.4, 0, 0, .12, .1, .6, GOLD], [0, 0, -.4, .6, .1, .12, GOLD], [0, 0, .4, .6, .1, .12, GOLD], [0, -.3, 0, .06, .4, .06, '#fff3b0', .6]] })),
  'boneyard:scarab': kit('Roll Up', 'Rolled into the ball! Mash, or friends crack it',
    move({ cd: 10, first: 2, range: [2, 6.5], wind: .95, use: ['charge', 'carry'], status: 'carry+dizzy', dur: 2.6, dmg: 10, p: { len: 7, speed: 7, r: .9, knock: 0 } },
      { w: [[0, 0, 0, .7, .7, .7, '#c8a272'], [0, 0, 0, .9, .3, .3, BONE], [0, 0, 0, .3, .9, .3, BONE]], at: 'mouth', cue: 'lunge', act: 'hold', keys: ['carry'], y: .6, turn: 7, b: [[-.62, 0, 0, .14, .9, .5, '#c8a272'], [.62, 0, 0, .14, .9, .5, '#c8a272'], [0, .66, 0, .8, .14, .4, BONE], [0, -.5, 0, .9, .14, .6, '#a8805a'], [0, 0, -.62, .5, .5, .14, BONE]] })),

  /* anvil of the world */
  'anvil:crucible': kit('Molten Pour', 'Leave the river: it burns, then cools into a wall',
    move({ cd: 11, first: 3, range: [1, 6], wind: 1.05, use: ['lane', 'wall'], status: 'burn', dur: 3, dmg: 11, p: { len: 6, width: 1.2, r: .42, life: 4 } },
      { w: [[0, 0, 0, .5, .3, .5, '#5c5260'], [0, .18, 0, .4, .1, .4, '#ffd84a'], [0, -.2, .3, .14, .3, .14, FIRE]], at: 'mouth', cue: 'nod', act: 'beam', n: 9, time: .6, y: .25, b: [[0, 0, 0, .9, .14, .7, FIRE], [0, .09, 0, .4, .08, .4, '#ffd84a']] },
      crust)),
  'anvil:nailback': kit('Hedgehog', 'It sheds hot tacks: Roll across, or go round',
    move({ on: 'death', wind: .75, use: ['trap'], status: 'goo', dmg: 6, p: { n: 6, r: .45, life: 6, arm: .7, knock: 0 } },
      { act: 'zones', b: [[-.2, .2, .1, .06, .36, .06, '#e8ecf8'], [.18, .2, -.14, .06, .36, .06, '#e8ecf8'], [.02, .16, .2, .06, .28, .06, '#c0c8dc'], [-.2, .42, .1, .08, .08, .08, FIRE], [.18, .42, -.14, .08, .08, .08, FIRE], [0, .04, 0, .5, .04, .5, '#5a5668']] })),
  'anvil:pogo': kit('Tent Peg', 'Move off the ring, or be hammered in like a peg',
    move({ cd: 8, first: 2, range: [1, 5.5], wind: .85, use: ['leap'], status: 'flat+goo', dur: 1.6, dmg: 10, p: { r: 1.15, time: .55, knock: 0 } },
      { w: [[0, 0, 0, .8, .36, .46, IRON], [-.45, 0, 0, .14, .44, .54, '#ffc23a'], [.45, 0, 0, .14, .44, .54, '#ffc23a'], [0, .4, 0, .12, .46, .12, RED]], cue: 'squash', act: 'spot', b: [[0, .06, 0, 1.5, .06, .16, DARK], [0, .06, 0, .16, .06, 1.5, DARK], [.6, .14, .6, .2, .16, .2, '#ffb02e'], [-.6, .14, -.6, .2, .16, .2, '#ffb02e'], [.6, .14, -.6, .2, .16, .2, '#ffb02e'], [-.6, .14, .6, .2, .16, .2, '#ffb02e']] },
      { tick(A, ev) { if (ev.done.has('hit') && first(ev, 'peg')) { const g = put(A, prop(A, ev, [[0, .14, 0, .8, .28, .8, '#7a6248'], [0, .32, 0, .5, .1, .5, DARK]]), A.me.x, A.me.z); ev.data.peg = g; } if (ev.data.peg) ev.data.peg.visible = !!(mine(A, ev, 'flat') || mine(A, ev, 'goo')); }, fire(A, ev) { keep(ev, 3.8); } })),

  /* jellyfish deep */
  'jelly:eel': kit('Circuit', 'Live wire! Get off the line or you get the hiccups',
    move({ cd: 8, first: 2.5, range: [0, 7], wind: 1, use: ['none'], status: 'hiccup', dur: 3, dmg: 8, p: { knock: 3 } },
      { w: [[0, 0, 0, .08, .4, .08, ZAP], [.1, -.2, 0, .24, .08, .08, ZAP]], at: 'orbit', n: 5, cue: 'rattle' },
      circuit)),
  'jelly:puffer': kit('Puff Cheeks', 'Hit it, then back off before it bursts',
    move({ on: 'hurt', cd: 6, wind: .85, use: ['burst'], status: 'bighead+balloon', dur: 3.5, dmg: 8, p: { at: 'self', r: 1.8, knock: 9 } },
      { w: [[0, 0, 0, .2, .2, .2, ICE, .6], [.12, .1, .1, .1, .1, .1, WHITE, .7]], at: 'orbit', n: 7, cue: 'puff', act: 'burst', b: [[0, 0, 0, .08, .08, .3, BONE], [0, 0, .18, .05, .05, .1, '#c84460']] })),
  'jelly:hermit': kit('Helmet Swap', 'His helmet, your hat: Roll twice to get out',
    move({ cd: 11, first: 3, range: [0, 1.9], wind: 1, use: ['steal'], status: 'box', dur: 3, dmg: 7, p: { r: 1.9, arc: .9, knock: 0 } },
      { w: [[0, 0, 0, .7, .5, .7, '#cc983a'], [0, 0, .37, .34, .34, .04, '#0b2c40'], [0, .3, 0, .2, .14, .2, GOLD]], cue: 'rear', act: 'fly', time: .2, y: 1.1, b: [[0, 0, 0, .6, .46, .6, '#cc983a'], [0, 0, .32, .3, .3, .04, '#0b2c40']] },
      helmetSwap)),
  'jelly:squid': kit('Ink Jet', 'Dodge the blot; each Roll wipes your eyes',
    move({ cd: 7, first: 1.5, range: [0, 8], wind: .75, use: ['shot', 'flee'], status: 'ink', dur: 4, dmg: 7, p: { speed: 7, len: 9, r: .4, life: 1.2 } },
      { w: [[0, 0, 0, .4, .4, .4, INK], [.14, .14, .1, .2, .2, .2, PURPLE]], at: 'mouth', cue: 'squash', act: 'shots', solo: true, b: [[0, 0, 0, .52, .48, .4, INK], [.2, .16, -.25, .18, .18, .18, INK], [-.18, -.12, -.35, .14, .14, .14, PURPLE]] })),

  /* carnival after midnight */
  'carnival:floss': kit('Candy Spin', 'Sugar webs stick: stay off the pink trail',
    move({ cd: 8, first: 2, range: [1, 5], wind: .8, use: ['charge', 'trail'], status: 'goo+dizzy', dur: 2.5, dmg: 6, p: { len: 5, speed: 7, r: .75, life: 3, knock: 0 } },
      { w: [[0, 0, 0, .3, .2, .3, '#ff8ac8', .8], [.1, .1, 0, .2, .2, .2, '#ffd0e8', .8]], at: 'orbit', n: 6, cue: 'whirl', act: 'dust', b: [[0, .06, 0, .9, .05, .1, '#ffd0e8'], [0, .08, 0, .1, .05, .9, '#ff8ac8'], [.2, .18, .2, .16, .16, .16, '#ff8ac8', .7]] }),
    move({ on: 'death', wind: .55, use: ['split'] },
      { w: [[-.4, -.6, 0, .3, .3, .3, '#ff8ac8'], [.4, -.6, 0, .3, .3, .3, '#8ad0ff']], cue: 'puff', act: 'burst', n: 12, b: [[0, 0, 0, .18, .16, .18, '#ffd0e8']] })),
  'carnival:popper': kit('Popcorn Feet', 'Hot kernels on the floor: they pop if you step',
    move({ cd: 9, first: 2, range: [1.5, 7.5], wind: .9, use: ['spread', 'trap'], status: 'spring', dur: 3, dmg: 7, p: { n: 3, arc: .5, speed: 4, len: 6, r: .32, life: 6, arm: 1.5, knock: 0 } },
      { w: [[0, 0, 0, .26, .22, .26, '#fff6d4'], [.2, .16, 0, .18, .18, .18, '#ffe58a'], [-.2, .1, .1, .2, .18, .18, WHITE]], cue: 'pump', act: 'shots', solo: true, b: [[0, -.5, 0, .26, .24, .26, '#fff6d4'], [.14, -.42, .1, .14, .14, .14, '#ffe58a'], [-.12, -.44, -.1, .14, .14, .14, WHITE]] },
      kernels)),
  'carnival:striker': kit('Strength Test', 'Roll the wave, then whack him while it is lit',
    move({ cd: 9, first: 2.5, range: [0, 4.5], wind: 1.1, use: ['ring'], status: 'flat', dur: 1.5, dmg: 12, p: { r: 4.6, inner: 1.3, life: .8 } },
      { w: [[0, 0, 0, .44, .3, .44, GOLD], [0, .22, 0, .2, .16, .2, GOLD], [0, -.4, 0, .16, .12, .12, RED]], cue: 'rear', act: 'ring', n: 14, time: .8, y: .2, b: [[0, 0, 0, .5, .2, .14, GOLD], [0, .16, 0, .2, .14, .1, '#fff3a0']] },
      strength)),
  'carnival:claw': kit('Grab a Prize', 'Dodge the claw; caught, mash and it may let go',
    move({ cd: 10, first: 2, range: [1, 4.8], wind: 1.05, use: ['lane', 'grab'], status: 'carry', dur: 2.8, dmg: 8, p: { len: 5, width: 1, knock: 0 } },
      { w: [[0, 0, 0, .3, .2, .3, '#d8dce8'], [-.24, -.2, 0, .08, .36, .08, '#d8dce8'], [.24, -.2, 0, .08, .36, .08, '#d8dce8'], [0, -.2, .24, .08, .36, .08, '#d8dce8']], at: 'mouth', cue: 'lean', act: 'rope', line: IRON },
      { fire(A, ev) { ev.data.claw = prop(A, ev, [[0, 1.55, 0, .3, .22, .3, '#d8dce8'], [-.42, 1.15, 0, .09, .8, .09, '#d8dce8'], [.42, 1.15, 0, .09, .8, .09, '#d8dce8'], [0, 1.15, -.42, .09, .8, .09, '#d8dce8'], [-.33, .74, 0, .2, .09, .09, GOLD], [.33, .74, 0, .2, .09, .09, GOLD]]); ev.data.claw.visible = false; },
        show(A, ev) { const g = ev.data.claw; if (!g) return; const q = holders(A, ev, ['carry'])[0], m = where(A, ev), k = clamp(after(ev) / .2), len = A.val(ev, 'lane', 'len'); g.visible = !!q || after(ev) < .45; if (q) g.position.set(q.x, (q.y ?? m.y), q.z); else g.position.set(ev.x + Math.sin(ev.dir) * len * k, ev.y - .2, ev.z + Math.cos(ev.dir) * len * k); },
        tick: slipperyClaw.tick })),
  'carnival:prize': kit('Look Away', 'Keep your eyes on it and it cannot jump you',
    move({ cd: 8, first: 2, range: [2, 6.5], wind: 1.1, use: ['none'], status: 'spooked', dur: 1.2, dmg: 8, p: { knock: 0 } },
      { w: [[-.2, 0, 0, .2, .2, .06, WHITE], [.2, 0, 0, .2, .2, .06, WHITE], [-.2, 0, .05, .08, .08, .03, RED], [.2, 0, .05, .08, .08, .03, RED]], cue: 'lean' },
      boo)),

  /* paper valley */
  'origami:snips': kit('Cut Loose', 'Hat snipped! Hit the snipper once to get it back',
    move({ cd: 12, first: 2.5, range: [0, 2.4], wind: .75, use: ['cone'], status: 'hatless', dmg: 9, p: { r: 2.3, arc: .7, knock: 0 } },
      { w: [[-.2, 0, 0, .08, .66, .05, '#e8ecff'], [.2, 0, 0, .08, .66, .05, '#e8ecff'], [-.2, -.4, 0, .2, .18, .08, RED], [.2, -.4, 0, .2, .18, .08, RED]], at: 'mouth', cue: 'lunge', act: 'spot', y: .9, b: [[-.5, 0, 1.3, .08, .05, 1.4, WHITE], [.5, 0, 1.3, .08, .05, 1.4, WHITE], [0, 0, 1.8, .9, .05, .08, '#dfe8ff']] },
      hatAway)),
  'origami:brush': kit('Paint Ring', 'Wet paint mirrors you: stay inside, or Roll over',
    move({ cd: 10, first: 2, range: [0, 7], wind: 1, use: ['none'], status: 'reverse', dur: 3.5, dmg: 7, p: { knock: 0 } },
      { w: [[0, 0, 0, .3, .24, .3, INK], [0, .24, 0, .16, .3, .16, '#c83c30'], [0, -.2, 0, .12, .16, .12, PURPLE]], cue: 'whirl' },
      paintRing)),
  'origami:frog': kit('Frog Kiss', 'Hop away! A frog can bump a friend to pass it on',
    move({ cd: 9, first: 1.5, range: [.8, 4], wind: .7, use: ['leap'], status: 'frog', dur: 3.5, dmg: 6, p: { r: 1, time: .45, knock: 0 } },
      { w: [[0, 0, 0, .34, .24, .08, PINK], [-.2, .12, 0, .22, .2, .08, PINK], [.2, .12, 0, .22, .2, .08, PINK], [0, -.18, 0, .18, .16, .08, PINK]], cue: 'squash', act: 'burst', n: 6, linger: 4.2, b: [[0, 0, 0, .2, .16, .04, LIME], [0, .08, 0, .1, .08, .05, PINK]] },
      passFrog)),
  'origami:dart': kit('Paper Cut', 'It flies straight: step aside or get the sneezes',
    move({ cd: 7, first: 1.5, range: [2, 8], wind: .75, use: ['charge'], status: 'sneeze', dur: 3.5, dmg: 9, p: { len: 8.5, speed: 11, r: .7 } },
      { w: [[-.5, 0, -.2, .06, .06, .8, WHITE], [.5, 0, -.2, .06, .06, .8, WHITE], [0, .2, 0, .3, .04, .5, PAPER]], at: 'back', cue: 'rear', act: 'dust', b: [[0, .6, 0, .5, .03, .12, PAPER, .8], [-.2, .4, -.1, .14, .03, .14, PAPER], [.22, .5, .1, .12, .03, .12, PAPER]] })),

  /* giant's kitchen */
  'kitchen:trap': kit('Snap!', 'Baited coins clamp your leg: Roll or a friend',
    move({ cd: 10, first: 2, range: [0, 6], wind: .85, use: ['trap'], status: 'goo+heavy', dur: 2.6, dmg: 9, p: { n: 3, r: .6, life: 7, arm: .8, knock: 0 } },
      { w: [[0, 0, 0, .34, .06, .34, GOLD], [-.24, .06, 0, .06, .2, .3, IRON], [.24, .06, 0, .06, .2, .3, IRON]], at: 'mouth', cue: 'rattle', act: 'zones', b: [[0, .12, 0, .3, .07, .3, GOLD], [0, .18, 0, .14, .06, .14, '#fff2a0'], [-.42, .1, 0, .08, .14, .7, IRON], [.42, .1, 0, .08, .14, .7, IRON], [-.34, .2, .2, .06, .1, .06, WHITE], [.34, .2, -.2, .06, .1, .06, WHITE]] })),
  'kitchen:toaster': kit('Pop Tart', 'Stay out of the slot, or pop out toasted',
    move({ cd: 9, first: 2, range: [0, 2.2], wind: .95, use: ['grab'], status: 'burn+flat', dur: 2, dmg: 10, p: { r: 2, arc: .9, knock: 0 } },
      { w: [[0, 0, 0, .7, .4, .44, '#c4ccdc'], [0, .22, .09, .46, .04, .09, FIRE], [0, .22, -.09, .46, .04, .09, FIRE]], at: 'mouth', cue: 'squash', act: 'burst', n: 4, b: [[0, 0, 0, .4, .4, .1, BREAD], [0, .24, 0, .46, .1, .11, '#8a5424']] },
      { fire(A, ev) { A.tone(1568, 1560, .6, 'triangle', .1); } })),
  'kitchen:salt': kit('Over-Seasoned', 'Slippery salt! Keep it away from the pepper',
    move({ cd: 9, first: 2, range: [0, 3.2], wind: .85, use: ['cone', 'puddle'], status: 'butter', dur: 3.5, dmg: 8, p: { r: 3.2, arc: .6, life: 4 } },
      { w: [[0, 0, 0, .09, .09, .09, WHITE], [.2, .12, 0, .07, .07, .07, WHITE], [-.18, .08, .1, .08, .08, .08, ICE], [0, .22, -.1, .06, .06, .06, WHITE]], at: 'orbit', n: 4, cue: 'wobble', act: 'beam', time: .35, y: .5, b: [[-.4, .1, 0, .1, .1, .1, WHITE], [0, -.1, .2, .12, .12, .12, WHITE], [.4, .15, -.1, .09, .09, .09, ICE]] },
      seasoning)),
  'kitchen:pepper': kit('Ah-choo', 'Hit him while he winds up and he holds his nose',
    move({ cd: 10, first: 2.5, range: [1, 7], wind: 1, use: ['cloud'], status: 'sneeze', dur: 3.5, dmg: 6, p: { at: 'tgt', r: 1.8, life: 4, knock: 0 } },
      { w: [[0, 0, 0, .14, .14, .14, '#8a5a34'], [.18, .1, 0, .1, .1, .1, '#e8c89a'], [-.16, .14, .05, .1, .1, .1, DARK]], at: 'mouth', cue: 'pump', act: 'zones', b: [[-.5, .5, .3, .12, .12, .12, '#8a5a34'], [.6, .9, -.2, .1, .1, .1, DARK], [0, 1.2, .5, .1, .1, .1, '#e8c89a'], [.3, .4, -.6, .12, .12, .12, DARK]] },
      holdYourNose)),

  /* mirror lake */
  'mirror:glass': kit('Glare', 'Step out of the glare, or your view flips over',
    move({ cd: 9, first: 2, range: [1, 5], wind: .95, use: ['cone'], status: 'upside', dur: 3, dmg: 8, p: { r: 5.2, arc: .42, knock: 0 } },
      { w: [[0, 0, 0, .1, 1, .05, WHITE], [0, 0, 0, .8, .1, .05, WHITE], [0, 0, 0, .34, .34, .04, '#c8e0ff']], at: 'mouth', cue: 'lean', act: 'beam', n: 8, time: .35, y: 1, b: [[0, 0, 0, .12, .7, .12, WHITE, .7], [0, 0, 0, .7, .12, .12, '#c8e0ff', .7]] }),
    move({ cd: 11, first: 6, range: [0, 7], wind: .7, use: ['reflect'], p: { life: 2.2 } },
      { w: [[0, 0, 0, .6, .8, .06, '#e8fbff', .6]], at: 'mouth', cue: 'whirl', act: 'mob', y: .9, linger: 2.2, b: [[0, 0, .8, .9, 1.3, .05, '#e8fbff', .35], [0, .68, .8, 1, .08, .08, GOLD], [0, -.68, .8, 1, .08, .08, GOLD]] })),
  'mirror:swan': kit('Twin Wings', 'Leave your spot and its mirror image',
    move({ cd: 8, first: 2, range: [1.2, 5.5], wind: 1.05, use: ['burst'], dmg: 10, p: { r: 1.3, knock: 0 } },
      { w: [[-.34, 0, 0, .4, .14, .2, WHITE], [.34, 0, 0, .4, .14, .2, '#43307a']], cue: 'puff', act: 'spot', y: .3, b: [[-.6, 0, 0, .7, .1, .4, WHITE], [.6, 0, 0, .7, .1, .4, '#43307a'], [-1, .14, 0, .3, .1, .3, WHITE], [1, .14, 0, .3, .1, .3, '#43307a']] },
      twinWings),
    move({ cd: 12, first: 6, range: [1.5, 6], wind: .7, use: ['mimic'], dmg: 7, p: { life: 2.5, r: .85 } },
      { w: [[0, 0, 0, .7, .06, .06, '#c8e0ff'], [0, -.2, 0, .5, .06, .06, PURPLE]], cue: 'sway', act: 'mob', y: .05, linger: 2.5, b: [[0, 0, 0, 1.2, .04, 1.2, '#d8e8ff', .3]] })),

  /* honey throne */
  'hive:bear': kit('Honey Squeeze', 'Honey floors: stop a moment to wipe your feet',
    move({ cd: 9, first: 2, range: [1.5, 8], wind: .9, use: ['shot', 'puddle'], status: 'butter', dur: 4, dmg: 7, p: { speed: 6, len: 8.5, r: .4, life: 5 } },
      { w: [[0, 0, 0, .26, .3, .26, HONEY], [0, .22, 0, .12, .16, .12, '#ffd04a']], cue: 'squash', act: 'shots', solo: true, b: [[0, 0, 0, .3, .28, .5, HONEY], [0, -.05, -.4, .18, .16, .26, '#ffd04a']] },
      { show: honeyed, tick(A, ev) { coat(A, ev, HONEY); } })),
  'hive:dipper': kit('Honey Dip', 'He pops up under the ring: move, or mash the wax',
    move({ cd: 10, first: 2.5, range: [1.5, 6], wind: .95, use: ['burrow', 'grab'], status: 'wrap', dur: 3, dmg: 9, p: { r: 1.2, time: .9, knock: 0 } },
      { w: [[0, 0, 0, .6, .06, .6, HONEY], [0, .05, 0, .34, .06, .34, '#ffd04a']], at: 'spot', cue: 'dig', act: 'hold', y: 0, b: [[0, .25, 0, .74, .14, .74, HONEY, .85], [0, .55, 0, .66, .14, .66, '#ffc83d', .85], [0, .85, 0, .72, .1, .72, HONEY, .7], [.3, .42, .3, .1, .2, .1, HONEY]] },
      popMark)),
  'hive:nurse': kit('Baby Food', 'Royal jelly shrinks you; hit her to grow back',
    move({ cd: 9, first: 4, range: [0, 9], wind: .8, use: ['heal'], p: { r: 5, amt: .2 } },
      { w: [[0, 0, 0, .26, .09, .09, '#7dff8a'], [0, 0, 0, .09, .26, .09, '#7dff8a']], cue: 'hop', act: 'orbit', n: 5, b: [[0, 0, 0, .18, .06, .06, '#fff6a0'], [0, 0, 0, .06, .18, .06, '#fff6a0']] }),
    move({ cd: 9, first: 1.8, range: [1, 6], wind: .85, use: ['shot'], status: 'shrink', dur: 4, dmg: 6, p: { speed: 6, len: 6.5, r: .4 } },
      { w: [[0, -.2, 0, .1, .4, .1, WOOD], [0, .08, 0, .28, .12, .28, '#b8783a'], [0, .18, 0, .2, .1, .2, '#fff6a0']], at: 'mouth', cue: 'nod', act: 'shots', solo: true, b: [[0, 0, 0, .32, .26, .34, '#fff6a0'], [0, .14, 0, .14, .1, .14, WHITE], [0, -.1, -.32, .14, .12, .14, HONEY]] })),

  /* ghost railway */
  'railway:luggage': kit('Pack It', 'Packed away! Mash, or friends burst the case',
    move({ cd: 11, first: 2.5, range: [0, 2], wind: 1.1, use: ['grab', 'flee'], status: 'swallow', dur: 2.8, dmg: 8, p: { r: 1.9, arc: .9, life: 1.2, knock: 0 } },
      { w: [[0, -.16, 0, .9, .14, .6, '#9a5a30'], [0, .26, -.26, .9, .6, .1, '#9a5a30'], [0, -.06, 0, .8, .04, .5, RED]], at: 'mouth', cue: 'tall', act: 'hold', keys: ['swallow'], y: .1, b: [[0, .1, 0, 1.1, .2, .8, '#9a5a30'], [-.3, .32, .4, .12, .24, .04, '#3a2418'], [.3, .32, .4, .12, .24, .04, '#3a2418'], [0, 1.6, -.3, 1.1, .14, .3, '#9a5a30'], [0, 1.74, -.3, .34, .14, .1, GOLD]] },
      suitcase)),
  'railway:signal': kit('Red Light', 'RED: stop moving! GREEN: off you go',
    move({ cd: 11, first: 2.5, range: [0, 5], wind: 1.2, use: ['field'], status: 'stone', dur: 2.4, dmg: 6, p: { r: 5, life: 3, when: 'moving', dwell: .2, knock: 0 } },
      { cue: 'tall' },
      lampGreen)),
  'railway:handcar': kit('Pump Ride', 'Scooped aboard! Mash to jump off the runaway handcar',
    move({ cd: 11, first: 2.5, range: [2, 7], wind: 1, use: ['charge', 'carry'], status: 'carry', dur: 2.6, dmg: 10, p: { len: 8, speed: 7, r: .95, knock: 0 } },
      { w: [[0, 0, 0, 1, .08, .1, WOOD], [-.45, .08, 0, .1, .2, .1, '#8affd8'], [.45, -.08, 0, .1, .2, .1, '#8affd8'], [0, -.16, 0, .14, .24, .14, IRON]], cue: 'pump', act: 'hold', keys: ['carry'], y: .05, b: [[0, .05, 0, 1.1, .12, .8, WOOD], [-.45, .1, .42, .3, .3, .08, IRON], [.45, .1, .42, .3, .3, .08, IRON], [-.45, .1, -.42, .3, .3, .08, IRON], [.45, .1, -.42, .3, .3, .08, IRON], [0, 1.5, -.3, 1, .08, .1, '#8affd8', .7]] },
      shuttle)),
  'railway:trackworm': kit('Lay Track', 'Its rails grab your feet: stand still to get off',
    move({ cd: 10, first: 1.5, range: [0, 8], wind: .7, use: ['trail'], status: 'butter', dur: 3.5, dmg: 5, p: { r: .55, life: 5, knock: 0 } },
      { w: [[-.2, 0, 0, .08, .08, .7, IRON], [.2, 0, 0, .08, .08, .7, IRON], [0, -.05, .2, .6, .07, .14, WOOD], [0, -.05, -.2, .6, .07, .14, WOOD]], at: 'mouth', cue: 'rear' },
      rails)),

  /* endless wedding */
  'wedding:photographer': kit('Say Cheese', 'Look away from the camera before the flash',
    move({ cd: 11, first: 2.5, range: [0, 5], wind: 1.2, use: ['cone'], status: 'stone', dur: 2.2, dmg: 6, p: { r: 5.2, arc: .55, when: 'facing', knock: 0 } },
      { w: [[0, 0, 0, .46, .34, .3, DARK], [0, 0, .19, .2, .2, .1, IRON], [0, 0, .25, .1, .1, .03, CYAN], [.3, .24, 0, .2, .2, .12, '#fff2a0']], cue: 'nod', act: 'spot', y: 1.2, b: [[0, 0, .6, .5, .5, .1, WHITE], [0, 0, .65, 1.4, .1, .05, '#fff2a0'], [0, 0, .65, .1, 1.4, .05, '#fff2a0']] },
      cardboard)),
  'wedding:ringhound': kit('Ball and Chain', 'Roll 3x with the chain tight, then hit the weight off',
    move({ cd: 12, first: 2.5, range: [1.5, 5.5], wind: .85, use: ['lane', 'tether'], status: 'tether+heavy', dur: 3.5, dmg: 7, p: { len: 6, width: .8, knock: 0 } },
      { w: [[-.18, 0, 0, .08, .4, .1, GOLD], [.18, 0, 0, .08, .4, .1, GOLD], [0, .18, 0, .4, .08, .1, GOLD], [0, -.18, 0, .4, .08, .1, GOLD], [0, .3, 0, .16, .16, .16, ICE]], at: 'mouth', cue: 'lunge', act: 'fly', time: .2, y: .4 })),
  'wedding:cake': kit('Slice of Me', 'Icing pool: walking in it swells your head',
    move({ cd: 9, first: 2, range: [1, 6.5], wind: .9, use: ['puddle'], status: 'bighead+butter', dur: 3, dmg: 6, p: { at: 'tgt', r: 1.5, life: 5, when: 'moving', dwell: .25, knock: 0 } },
      { w: [[0, 0, 0, .46, .24, .46, '#f8e8d8'], [0, .16, 0, .48, .08, .48, PINK], [0, .28, 0, .1, .14, .1, RED]], cue: 'wobble', act: 'zones', b: [[.4, .14, .3, .3, .2, .3, '#f8e8d8'], [.4, .28, .3, .32, .08, .32, PINK], [-.5, .12, -.2, .2, .14, .2, PINK], [-.1, .14, -.6, .1, .2, .1, RED]] })),
  'wedding:bouquet': kit('Allergies', 'Dodge the petals or sneeze, then hiccup',
    move({ cd: 9, first: 2, range: [.8, 4.5], wind: .75, use: ['leap'], status: 'sneeze+hiccup', dur: 2.6, dmg: 8, p: { r: 1.15, time: .5, knock: 0 } },
      { w: [[0, 0, 0, .16, .16, .16, GOLD], [-.2, 0, 0, .2, .12, .12, PINK], [.2, 0, 0, .2, .12, .12, PINK], [0, .2, 0, .12, .2, .12, PINK], [0, -.2, 0, .12, .2, .12, '#ff6aa0']], at: 'orbit', n: 3, cue: 'squash', act: 'burst', n: 12, b: [[0, 0, 0, .18, .04, .14, PINK], [.1, 0, .06, .1, .05, .1, WHITE]] })),
  'wedding:tincans': kit('Tie the Knot', 'Do not step on the can string it drags',
    move({ cd: 10, first: 1.5, range: [0, 8], wind: .7, use: ['trail'], status: 'tether', dur: 4, dmg: 4, p: { r: .45, life: 4, knock: 0 } },
      { w: [[-.3, 0, 0, .18, .24, .18, '#c8d0e0'], [0, -.1, 0, .18, .24, .18, IRON], [.3, 0, 0, .18, .24, .18, '#c8d0e0'], [0, .12, 0, .8, .03, .03, PAPER]], at: 'back', cue: 'rattle', act: 'rope', line: '#c8d0e0', linger: 4 },
      { fire(A, ev) { A.tone(1500, 900, .15, 'square', .08); }, tick(A, ev) { for (const z of ev.points) if (z.g && !z.can) { z.can = true; A.box(z.g, '#c8d0e0', .2, .18, .28, .1, .16, 0); A.box(z.g, PAPER, .04, .04, .7, 0, .12, 0); } } })),

  /* moon shrine */
  'shrine:chochin': kit('Big Lick', 'Licked into giggles: Rage emote, or walk away',
    move({ cd: 9, first: 2, range: [.8, 3.8], wind: .85, use: ['lane', 'grab'], status: 'giggle', dur: 2.5, dmg: 8, p: { len: 4.2, width: .9, knock: 0 } },
      { w: [[0, 0, 0, .3, .12, .3, '#ff6a8a'], [0, -.12, .18, .26, .1, .2, '#e8486a']], at: 'mouth', cue: 'tall', act: 'beam', n: 10, time: .4, y: .7, b: [[0, 0, 0, .34, .12, .46, '#ff6a8a'], [0, .07, 0, .1, .03, .46, '#c8284a']] })),
  'shrine:kasa': kit('Umbrella Lift', 'It spins you aloft: steer your way back down',
    move({ cd: 10, first: 2.5, range: [0, 3.5], wind: .9, use: ['spin', 'carry'], status: 'balloon', dur: 3.5, dmg: 7, p: { r: 1.25, life: 1.2, speed: 2.8, knock: 0 } },
      { w: [[0, 0, 0, 1.1, .08, .3, '#c85a8a'], [0, 0, 0, .3, .08, 1.1, '#8a5cb4'], [0, -.2, 0, .08, .4, .08, WOOD]], turn: 12, cue: 'whirl', act: 'hold', y: 2.1, b: [[0, 0, 0, 1.2, .1, .4, '#c85a8a'], [0, 0, 0, .4, .1, 1.2, '#c85a8a'], [0, .1, 0, .7, .1, .7, '#8a5cb4'], [0, -.36, 0, .06, .66, .06, WOOD]] })),
  'shrine:mortar': kit('Mochi Pound', 'Out of the bowl, or be pounded into slick mochi',
    move({ cd: 10, first: 2.5, range: [0, 2.4], wind: 1, use: ['grab', 'pull'], status: 'flat+butter', dur: 2.4, dmg: 12, p: { r: 2.3, arc: 1, dist: 1.2 } },
      { w: [[0, 0, 0, .5, .34, .34, WOOD], [0, .34, 0, .12, .4, .12, '#c89054']], cue: 'rear', act: 'hold', y: 0, b: [[0, .2, 0, .85, .4, .85, PAPER], [0, .46, 0, .66, .16, .66, WHITE], [-.14, .46, .36, .09, .09, .04, DARK], [.14, .46, .36, .09, .09, .04, DARK]] },
      { fire(A, ev) { A.tone(140, 50, .3, 'square', .14); } })),

  /* the great pinball machine */
  'pinball:plunger': kit('Ball Lock', 'Out of the chute, or be boxed and launched',
    move({ cd: 11, first: 2.5, range: [2, 7.5], wind: 1.1, use: ['lane', 'grab'], status: 'box', dur: 2.2, dmg: 9, p: { len: 8, width: .9, knock: 0 } },
      { w: [[0, 0, -.2, .3, .3, .5, RED], [0, 0, .14, .14, .14, .3, IRON], [0, 0, .36, .34, .34, .16, '#c8d0e8']], at: 'mouth', cue: 'lunge', act: 'beam', n: 10, time: .3, y: .5, b: [[-.5, 0, 0, .1, .3, .7, '#3affea'], [.5, 0, 0, .1, .3, .7, '#3affea']] },
      launched)),
  'pinball:bumper': kit('Bumper Aura', 'Give it room, or boing boing boing',
    move({ cd: 8, first: 2, range: [0, 2.2], wind: .8, use: ['push'], status: 'spring', dur: 3, dmg: 6, p: { r: 2.1, arc: 3.2, dist: 2.5, knock: 0 } },
      { w: [[0, 0, 0, .7, .16, .7, '#ffe83a'], [0, .14, 0, .4, .14, .4, RED]], cue: 'puff', act: 'ring', n: 12, time: .3, y: .4, b: [[0, 0, 0, .4, .14, .1, '#ffe83a'], [0, .16, 0, .2, .1, .08, RED]] },
      { fire(A, ev) { const g = A.own(ev, new A.THREE.Group()); circle(A, g, ev.x, ev.z, 2.1, '#ffe83a', .3); A.tone(600, 1200, .12, 'square', .1); } })),
  'pinball:bandit': kit('Three Cherries', 'Read the reels: three golds pay, the rest curse',
    move({ cd: 12, first: 3, range: [0, 3.2], wind: 1.2, use: ['field'], status: ['disarm', 'frog', 'shrink', ''], dur: 4, dmg: 0, p: { r: 3.2, life: .8 } },
      { cue: 'pump' },
      bandit)),

  /* mammoth glacier */
  'mammoth:snowroller': kit('Roll You Up', 'Sidestep the snowball; friends can smash it',
    move({ cd: 10, first: 2.5, range: [2, 7.5], wind: 1.1, use: ['charge', 'carry'], status: 'ice+dizzy', dur: 2.6, dmg: 10, p: { len: 8, speed: 7, r: 1, knock: 0 } },
      { w: [[0, 0, 0, 1, .7, .7, '#eef6ff'], [0, 0, 0, .7, 1, .7, '#eef6ff'], [0, 0, 0, .7, .7, 1, WHITE]], at: 'mouth', cue: 'lunge', act: 'hold', keys: ['ice'], y: .35, b: [[-.6, 0, 0, .3, .5, .6, WHITE], [.6, 0, 0, .3, .5, .6, WHITE], [0, -.2, -.6, .6, .4, .3, '#eef6ff'], [0, .9, 0, .5, .2, .5, '#eef6ff'], [-.35, -.3, .5, .34, .24, .2, WHITE]] },
      snowball)),
  'mammoth:icefish': kit('Slap', 'Slapped onto ice: you slide until a wall stops you',
    move({ cd: 9, first: 2, range: [0, 2.3], wind: .95, use: ['cone'], status: 'butter+ice', dur: 2, dmg: 9, p: { r: 2.3, arc: .8 } },
      { w: [[0, 0, 0, .14, .34, .7, '#6ab8d8'], [0, 0, -.46, .08, .44, .24, '#4a98b8'], [.09, .06, .24, .03, .08, .08, DARK]], at: 'mouth', cue: 'lean', act: 'spot', y: .6, b: [[-.6, 0, 1, .14, .34, .7, '#6ab8d8'], [-.6, 0, .55, .08, .44, .24, '#4a98b8'], [.2, 0, 1.6, .2, .1, .2, ICE], [.7, .1, 1.2, .14, .14, .14, WHITE]] },
      sliding)),
  'mammoth:halfsabre': kit('Cold Snap', 'Get off the ring before it pounces, or freeze',
    move({ cd: 10, first: 2.5, range: [1, 4.5], wind: 1, use: ['leap'], status: 'ice', dur: 2.2, dmg: 12, p: { r: 1.2, time: .45, knock: 0 } },
      { w: [[-.2, 0, 0, .08, .4, .08, WHITE], [.2, 0, 0, .08, .4, .08, WHITE], [0, .24, -.06, .6, .14, .2, ICE]], at: 'mouth', cue: 'rear', act: 'spot', y: .1, b: [[-.6, .2, .1, .16, .4, .16, ICE], [.55, .26, -.2, .18, .52, .18, ICE], [0, .14, .7, .14, .28, .14, WHITE], [.1, .16, -.7, .12, .32, .12, WHITE], [-.4, .2, -.5, .14, .4, .14, '#8ac8ff']] })),

  /* stairs to yesterday */
  'stairs:yesterself': kit('Retrace', 'Your steps come after you: keep on, never double back',
    move({ cd: 11, first: 2.5, range: [0, 7], wind: 1.2, use: ['none'], status: 'lag', dur: 2.6, dmg: 9, p: { knock: 3 } },
      { w: [[0, 0, 0, .5, .5, .05, '#c8a0ff', .7], [0, .12, .05, .05, .24, .03, DARK], [-.1, 0, .05, .2, .05, .03, DARK]], turn: -5, cue: 'sway' },
      retrace)),
  'stairs:tumblestair': kit('Downstairs', 'It tumbles straight: get off its line',
    move({ cd: 9, first: 2, range: [2, 6.5], wind: .9, use: ['charge', 'push'], status: 'dizzy', dur: 3, dmg: 11, p: { len: 7, speed: 7, r: 1, dist: 1.5 } },
      { w: [[0, -.2, .3, .7, .1, .3, '#c8a878'], [0, 0, 0, .7, .1, .3, '#c8a878'], [0, .2, -.3, .7, .1, .3, '#c8a878'], [0, -.14, .3, .24, .03, .32, RED]], cue: 'flip', act: 'dust', b: [[0, .1, 0, .7, .12, .3, '#c8a878'], [0, .18, 0, .24, .04, .32, RED]] },
      tumble)),
  'stairs:armchair': kit('Comfy', 'Do not sit! A friend can tip the chair to wake you',
    move({ cd: 12, first: 2.5, range: [0, 2.1], wind: 1.2, use: ['grab'], status: 'sleep', dur: 3, dmg: 6, p: { r: 2, arc: .9, knock: 0 } },
      { w: [[0, -.1, .1, .6, .14, .5, '#8a4a6a'], [0, .2, -.14, .6, .56, .12, '#8a4a6a'], [-.34, .06, .1, .1, .22, .5, WOOD], [.34, .06, .1, .1, .22, .5, WOOD]], at: 'mouth', cue: 'lean', act: 'hold', y: 0, b: [[0, .7, -.42, .9, 1.3, .14, '#8a4a6a'], [-.52, .45, -.05, .16, .5, .7, '#8a4a6a'], [.52, .45, -.05, .16, .5, .7, '#8a4a6a'], [0, .1, .1, .9, .2, .8, '#6a3450'], [-.4, 0, .46, .12, .24, .12, WOOD], [.4, 0, .46, .12, .24, .12, WOOD]] })),

  /* first seed */
  'seed:puffling': kit('Fluff', 'Pop it from a step away: the fluff floats and tickles',
    move({ on: 'death', wind: .7, use: ['cloud'], dmg: 6, p: { r: 1.8, life: 3, knock: 0, color: '#ff7ad1' } },
      { w: [[0, -.5, 0, .2, .2, .2, WHITE, .8], [.3, -.3, 0, .14, .14, .14, WHITE, .8], [-.3, -.4, .1, .14, .14, .14, '#f4f8e0']], at: 'orbit', n: 6, act: 'zones', b: [[-.8, .5, .2, .1, .1, .1, WHITE], [.6, .8, -.5, .08, .08, .08, WHITE], [.2, 1.2, .6, .1, .1, .1, '#f4f8e0'], [-.3, .9, -.7, .08, .08, .08, WHITE], [-.8, .42, .2, .02, .14, .02, '#c8d8a0']] },
      fluff)),
  'seed:mandrake': kit('Scream Pull', 'Hands over ears! Get clear of the scream ring',
    move({ cd: 11, first: 2, range: [0, 3.2], wind: 1, use: ['ring'], status: 'spooked', dur: 1.2, dmg: 7, p: { r: 3.5, inner: .8, life: .6, knock: 4 } },
      { w: [[-.34, 0, 0, .1, .34, .06, ZAP], [.34, 0, 0, .1, .34, .06, ZAP], [0, .24, 0, .1, .34, .06, ZAP]], cue: 'tall', act: 'ring', n: 10, y: .9, b: [[0, 0, 0, .34, .34, .08, PAPER, .7], [0, 0, 0, .14, .14, .09, DARK]] },
      { fire(A, ev) { A.tone(900, 1800, .5, 'sawtooth', .13); } }),
    move({ cd: 9, first: 5, range: [2, 7], wind: .8, use: ['burrow'], dmg: 8, p: { r: 1.1, time: .9 } },
      { w: [[0, 0, 0, .5, .1, .5, '#7a5a38'], [.24, .08, 0, .18, .12, .18, '#8f6c44'], [-.2, .06, .18, .16, .1, .16, '#8f6c44']], at: 'spot', cue: 'dig', act: 'burst', b: [[0, 0, 0, .2, .2, .2, '#7a5a38'], [0, .14, 0, .06, .1, .06, LIME]] },
      popMark)),
  'seed:munchworm': kit('Lunch Break', 'It ate your weapon: hit it twice to burp it back',
    move({ cd: 12, first: 3, range: [0, 1.9], wind: .85, use: ['grab'], status: 'disarm', dur: 8, dmg: 6, p: { r: 1.8, arc: .9, knock: 0 } },
      { w: [[0, .18, 0, .6, .12, .4, '#6aa83a'], [0, -.18, 0, .6, .12, .4, '#6aa83a'], [-.18, .08, .2, .08, .14, .06, WHITE], [.18, .08, .2, .08, .14, .06, WHITE], [0, -.08, .2, .08, .14, .06, WHITE]], at: 'mouth', cue: 'rear', act: 'mob', y: 1.3, linger: 8.5, b: [[0, 0, 0, .08, .4, .05, '#e8ecff'], [0, -.22, 0, .22, .06, .08, GOLD], [0, -.32, 0, .07, .14, .07, WOOD]] },
      { grow: gorging.grow, show(A, ev) { if (ev.fired) for (const g of ev.data.ag ?? []) g.visible = holders(A, ev, ['disarm']).length > 0; } })),

  /* living volcano */
  'volcano:pepper': kit('Hot Mouth', 'Spicy! Keep running: your breath singes monsters',
    move({ cd: 10, first: 2, range: [1, 7], wind: .9, use: ['shot'], status: 'burn+hiccup', dur: 3, dmg: 8, p: { speed: 7, len: 8, r: .4 } },
      { w: [[0, 0, 0, .18, .34, .18, RED], [0, .22, 0, .08, .14, .08, LIME], [0, -.2, 0, .1, .1, .1, FIRE]], at: 'mouth', cue: 'puff', act: 'shots', solo: true, linger: 3.6, b: [[0, 0, 0, .28, .28, .5, RED], [0, 0, -.4, .2, .2, .3, FIRE], [0, 0, -.65, .12, .12, .2, GOLD]] },
      firebreath)),
  'volcano:caldera': kit('Lava Dome', 'Hot ring! Swing twice at a wall to break out',
    move({ cd: 13, first: 3, range: [0, 3], wind: 1.05, use: ['wall'], status: 'burn', dur: 3, dmg: 9, p: { shape: 'ring', ring: 2.1, r: .42, life: 4, knock: 0 } },
      { w: [[0, 0, 0, .5, .3, .5, '#4a3438'], [0, .22, 0, .26, .2, .26, FIRE], [0, .42, 0, .12, .16, .12, GOLD]], cue: 'squash', act: 'zones', b: [[0, .55, 0, .5, .14, .5, FIRE], [.14, .72, -.1, .14, .2, .14, GOLD]] },
      { tick(A, ev) { lower(ev); } })),
  'volcano:lavalamp': kit('Groovy', 'Leave the glow before you go all slow and dizzy',
    move({ cd: 11, first: 2, range: [0, 5], wind: .9, use: ['field'], status: 'lag+dizzy', dur: 2.4, dmg: 4, p: { r: 3, life: 3.5, dwell: .6, knock: 0 } },
      { w: [[0, 0, 0, .26, .34, .26, PINK, .8], [.2, .24, 0, .16, .2, .16, FIRE, .8], [-.18, -.14, .06, .14, .14, .14, PURPLE, .8]], at: 'orbit', n: 4, cue: 'sway', act: 'orbit', n: 6, linger: 3.5, b: [[0, 0, 0, .34, .42, .34, PINK, .55], [0, .34, 0, .18, .2, .18, FIRE, .6]] })),
  'volcano:cindernewt': kit('Tail Drop', 'Its tail jigs on the floor: step on it and so will you',
    move({ on: 'hurt', cd: 9, wind: .85, use: ['puddle'], status: 'dance', dur: 2, dmg: 7, p: { r: 1.1, life: 3, knock: 0 } },
      { cue: 'hop', act: 'burst', n: 10, b: [[0, 0, 0, .12, .12, .12, FIRE], [0, .1, 0, .06, .06, .06, GOLD]] },
      tail))
};
