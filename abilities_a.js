// Signature abilities for the crawl's own creatures, the base mobs and the five crawl bosses (CONTRACT3 COMBAT 9a/9b).
// A catalog: imports nothing. Everything comes through the A object the engine (abilities.js) hands each hook.
// Each move = engine primitives + its own look (wind-up and release), a pose cue on the creature's rig and a sound.

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hashPeer = peer => { let h = 0x811c9dc5; for (const c of String(peer)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h.toString(36).slice(-3).padStart(3, '0'); };

/* ====================================================================================================================
   pose cues: the rig's own pose() is wrapped once; a cue is added on top and taken off again before the next pose
   ==================================================================================================================== */
function partsOf(rig) {
  const all = [];
  const walk = (node, x, y) => { for (const c of node.children) if (!c.isMesh && !c.isSprite) { const p = { g: c, x: x + c.position.x, y: y + c.position.y }; all.push(p); walk(c, p.x, p.y); } };
  walk(rig.root, 0, 0);
  const body = rig.root.children.filter(c => !c.isMesh && !c.isSprite);
  const mid = all.filter(p => Math.abs(p.x) < .13).sort((a, b) => b.y - a.y);
  const side = all.filter(p => Math.abs(p.x) >= .08).sort((a, b) => b.y - a.y);
  const pair = list => { const a = list[0]; if (!a) return []; const b = list.find(p => p !== a && p.x * a.x < 0); return b ? [a.g, b.g] : [a.g]; };
  const head = mid.length ? [mid[0].g] : body.slice(0, 1), arms = pair(side), legs = pair([...side].reverse());
  return { root: [rig.root], body: body.length ? body : [rig.root], head: head.length ? head : [rig.root], arms: arms.length ? arms : head, legs: legs.length ? legs : body };
}
const PROP = { r: 'rotation', p: 'position', s: 'scale' };
function addCue(st, ops, k, t) {
  for (const [part, what, amp, freq = 0] of ops) {
    if (st.world && part === 'root') continue;
    const list = st.parts[part] ?? st.parts.root;
    list.forEach((g, i) => {
      const wave = freq ? Math.sin(t * freq + i * Math.PI) : 1;
      const mirror = (what === 'ry' || what === 'rz' || what === 'px') && list.length > 1 && g.position.x < 0 ? -1 : 1;
      const v = amp * k * wave * mirror;
      for (const axis of what.length === 1 ? ['x', 'y', 'z'] : [what[1]]) {
        const vec = g[PROP[what[0]]], before = vec[axis];
        vec[axis] = what[0] === 's' ? before * Math.max(.05, 1 + v) : before + v;
        st.undo.push(vec, axis, before, vec[axis]);
      }
    });
  }
}
function takeOff(st) {                                  // only what is still ours: the engine may have set it afresh
  const u = st.undo;
  for (let i = u.length - 4; i >= 0; i -= 4) if (Math.abs(u[i][u[i + 1]] - u[i + 3]) < 1e-6) u[i][u[i + 1]] = u[i + 2];
  u.length = 0;
}
const rigOf = m => m?.rig ?? m?.ref?.rig ?? null;
function rigState(A, m) {
  const rig = rigOf(m);
  if (!rig?.pose || !rig.root) return null;
  if (rig.cueState) return rig.cueState;
  const st = rig.cueState = { parts: partsOf(rig), world: !!rig.world, undo: [], cue: null, watch: new Map(), last: null };
  const base = rig.pose;
  rig.pose = (o, t) => {
    takeOff(st);
    base.call(rig, o, t);
    const dt = st.last === null ? 0 : clamp(t - st.last, 0, .1);
    st.last = t;
    for (const [id, fn] of st.watch) { try { if (fn(o, dt, t) === false) st.watch.delete(id); } catch (e) { console.warn('ability watch', id, e); st.watch.delete(id); } }
    const c = st.cue;
    if (!c) return;
    c.age += dt;
    const k = c.age <= .12 ? c.k : c.k * (1 - (c.age - .12) / c.hold);
    if (k <= 0) st.cue = null; else addCue(st, c.ops, k, t);
  };
  return st;
}
const watch = (A, m, id, fn) => rigState(A, m)?.watch.set(id, fn);
const cue = (A, m, ops, k, hold = .4) => { const st = ops && rigState(A, m); if (st) st.cue = { ops, k, age: 0, hold }; };
const back = ops => ops.map(([part, what, amp, freq]) => [part, what, what[0] === 's' ? -amp * .5 : -amp * .7, freq]);

/* ====================================================================================================================
   looks: little block models placed around the move
   { at: 'over'|'body'|'front'|'lane'|'cone'|'circle'|'target'|'wave'|'shot'|'zone', m: [[color,w,h,d,x,y,z,alpha?]],
     n, r, h, d, spin, bob, grow, fly, inward, self, tall }
   ==================================================================================================================== */
const where = (A, ev) => { const m = A.mob(ev.mob); return m ? [m.x, m.y ?? A.heightAt(m.x, m.z), m.z, m] : [ev.x, A.heightAt(ev.x, ev.z), ev.z, null]; };
function fill(A, g, boxes) { for (const [c, w, h, d, x = 0, y = 0, z = 0, alpha] of boxes) A.box(g, c, w, h, d, x, y, z, alpha); }
const COUNT = { lane: 6, cone: 7, circle: 8, wave: 10 };
function buildLook(A, ev, spec) {
  const items = [];
  if (spec.at === 'shot') { for (const g of ev.shots ?? []) { g.clear(); fill(A, g, spec.m); } return null; }
  if (spec.at === 'zone') {
    for (const z of ev.zones ?? []) if (z.g) for (let i = 0, n = spec.n ?? 1; i < n; i++) {
      const g = new A.THREE.Group(), a = i / n * TAU + .6, d = n > 1 ? z.r * (spec.r ?? .6) : 0;
      g.position.set(Math.sin(a) * d, spec.h ?? 0, Math.cos(a) * d); g.rotation.y = a; fill(A, g, spec.m); z.g.add(g);
    }
    return null;
  }
  if (spec.at === 'wave' && !ev.front) return null;
  const root = spec.at === 'wave' ? ev.front : A.own(ev, new A.THREE.Group());
  for (let i = 0, n = spec.n ?? COUNT[spec.at] ?? 1; i < n; i++) { const g = new A.THREE.Group(); fill(A, g, spec.m); root.add(g); items.push(g); }
  return { spec, root, items };
}
function placeLook(A, ev, look, k, t, after) {
  const { spec, root, items } = look, n = items.length;
  const [mx, my, mz, m] = where(A, ev), p = ev.move.p ?? {}, spin = (spec.spin ?? 0) * t, grow = spec.grow ? .25 + .75 * k : 1;
  const fly = after >= 0 ? (spec.fly ?? 0) * after : 0, bob = spec.bob ? Math.sin(t * spec.bob) * .12 : 0;
  const tall = m?.target?.height ?? m?.d?.height ?? 1.6;
  if (spec.at === 'wave') {
    const R = Math.max(.2, ev.front.scale.x);
    items.forEach((g, i) => { const a = i / n * TAU + spin; g.position.set(Math.sin(a), spec.h ?? .2, Math.cos(a)); g.rotation.y = a; g.scale.set(1 / R, 1, 1 / R); });
    return;
  }
  if (spec.at === 'over' || spec.at === 'body') {
    const y = spec.at === 'over' ? tall + (spec.h ?? .35) : spec.h ?? 0, R = spec.r ?? .7;
    root.position.set(mx, my + y + bob, mz); root.rotation.y = spec.at === 'body' ? ev.dir : 0; root.scale.setScalar(grow);
    items.forEach((g, i) => { const a = i / n * TAU + spin; if (n > 1) g.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); g.rotation.y = n > 1 ? a : spin; });
    return;
  }
  if (spec.at === 'front') {
    const d = (spec.d ?? .9) + fly;
    root.position.set(mx + Math.sin(ev.dir) * d, my + (spec.h ?? .8) + bob, mz + Math.cos(ev.dir) * d); root.rotation.y = ev.dir;
    items.forEach((g, i) => { const s = n > 1 ? (i / (n - 1) - .5) * 2 : 0, gap = (spec.r ?? .5) * (spec.inward && after < 0 ? .4 + k : spec.inward ? Math.max(0, .5 - after * 4) : 1); g.position.set(s * gap, 0, 0); g.rotation.y = s * (spec.spin ?? 0); g.scale.setScalar(grow); });
    return;
  }
  if (spec.at === 'target') { root.position.set(ev.x2, A.heightAt(ev.x2, ev.z2) + (spec.h ?? .1) + bob, ev.z2); root.rotation.y = spin; root.scale.setScalar(grow); return; }
  root.position.set(0, 0, 0);
  items.forEach((g, i) => {
    let x, z, ang, seen = true;
    if (spec.at === 'lane') {
      const len = p.len ?? (ev.run || 6), d = (i + .5) / n * len;
      x = ev.x + Math.sin(ev.dir) * d; z = ev.z + Math.cos(ev.dir) * d; ang = ev.dir; seen = after >= 0 || k >= i / n;
    } else if (spec.at === 'cone') {
      const R = p.r ?? 3, arc = Math.min(3.1, p.arc ?? .7);
      ang = ev.dir - arc + 2 * arc * (i + .5) / n;
      const d = R * (after >= 0 ? Math.min(1, .35 + after * 4) : .2 + .15 * k);
      x = ev.x + Math.sin(ang) * d; z = ev.z + Math.cos(ang) * d;
    } else {
      const R = (spec.r ?? p.r ?? 1.5) * (spec.inward ? 1 - .65 * (after >= 0 ? 1 : (k + t * .3) % 1) : 1) + fly;
      const cx = spec.self ? mx : ev.x2, cz = spec.self ? mz : ev.z2;
      ang = i / n * TAU + spin; x = cx + Math.sin(ang) * R; z = cz + Math.cos(ang) * R;
    }
    g.visible = seen; g.position.set(x, A.heightAt(x, z) + (spec.h ?? .25) + bob, z); g.rotation.y = ang; g.scale.setScalar(grow);
  });
}

/* ====================================================================================================================
   one move: the engine's fields, plus our look (w = winding up, f = released), pose (c = wind, s = strike), sound (sfx)
   and whatever the primitives cannot say (fired, live, hosted, winding)
   ==================================================================================================================== */
const list = v => v ? (Array.isArray(v) ? v : [v]) : [];
const ZONES = ['puddle', 'trail', 'cloud', 'trap', 'wall', 'field', 'disguise', 'mimic'];
// how long the body is on the move. The event must outlast it, or the engine never gets to set the monster back down
function travel(def, ev) {
  const p = def.p ?? {};
  if (def.use.includes('charge')) return (ev.run || 0) / (p.speed ?? 9);
  if (def.use.includes('leap')) return p.time ?? .55;
  if (def.use.includes('burrow')) return p.time ?? .9;
  return def.use.includes('vanish') ? p.life ?? 1.4 : 0;
}
function move(def, x = {}) {
  const usesZone = def.use.some(u => ZONES.includes(u));
  def.show = (A, ev, dt) => {
    const d = ev.data, m = A.mob(ev.mob);
    if (A.stash?.size) for (const [id, q] of A.stash) if (q.floor !== (A.env.floor?.() ?? 1)) repay(A, id);
    rigState(A, m);
    if (!ev.fired) {
      if (!d.w) {
        d.w = list(x.w).map(spec => buildLook(A, ev, spec)).filter(Boolean);
        if (x.sfx && !d.said && Math.hypot(A.me.x - ev.x, A.me.z - ev.z) < 14) A.tone(x.sfx[0], x.sfx[1], Math.min(.7, ev.wind), x.sfx[2] ?? 'square', .07);
        d.said = true;
      }
      const k = clamp((ev.t + dt) / ev.wind);
      for (const look of d.w) placeLook(A, ev, look, k, ev.t, -1);
      cue(A, m, x.c, k * k * (3 - 2 * k), x.hold ?? .35);
    } else for (const look of d.f ?? []) placeLook(A, ev, look, 1, ev.t, ev.t - ev.wind);
    x.winding?.(A, ev, m, dt);
  };
  def.fire = (A, ev) => {
    const d = ev.data, m = A.mob(ev.mob);
    if (!usesZone) ev.end = Math.max(ev.end, ev.wind + Math.max(x.linger ?? .45, travel(def, ev) + .3));      // long enough to see it, and to land
    d.f = list(x.f).map(spec => buildLook(A, ev, spec)).filter(Boolean);
    for (const look of d.f) placeLook(A, ev, look, 1, ev.t, 0);
    const strike = x.s ?? (x.c ? back(x.c) : null);
    cue(A, m, strike, 1, x.hold ?? .35);
    if (x.burst && m) A.emit(m.x, (m.y ?? 0) + .8, m.z, x.burst, { n: 18, speed: 4, up: 3 });
    x.fired?.(A, ev, m);
  };
  if (x.live) def.tick = (A, ev, dt) => x.live(A, ev, A.mob(ev.mob), dt);
  if (x.hosted) def.host = (A, m, ev) => x.hosted(A, m, ev);
  return def;
}
const kit = (name, tip, moves, basic = true) => ({ name, tip, basic, moves });

/* ====================================================================================================================
   shared escapes and helpers (all read only what every device can see)
   ==================================================================================================================== */
const statuses = (A, q, i) => i === 0 ? Object.values(A.S.current()).filter(Boolean) : A.S.read(typeof q.zs === 'string' ? q.zs : typeof q.z === 'string' ? q.z : '');
const holding = (A, key, src) => A.party().filter((q, i) => statuses(A, q, i).some(s => s.key === key && s.src === src));
const mine = (A, key, src) => Object.values(A.S.current()).some(s => s && s.key === key && s.src === src);
const struck = ev => ev.done.has('hit');
const once = (ev, name) => ev.data[name] ? false : (ev.data[name] = true);
// hit the one who did it n times (mates count: we watch its health) and my status ends
function freeOnHit(A, ev, key, hits = 1, after, share = 0) {
  const m = A.mob(ev.mob);
  if (!struck(ev) || !m || !once(ev, 'free:' + key)) return;
  let hp = m.hp, n = 0, gone = 0;
  watch(A, m, 'free:' + key, (o, dt) => {
    if (o.hp < hp - Math.max(.5, share * (o.max ?? 0))) n++;          // share: ignore trickles smaller than this part of its health
    hp = o.hp;
    const on = mine(A, key, ev.mob);
    if (n >= hits) { if (on) A.S.clear(key); after?.(); return false; }
    gone = on ? 0 : gone + dt;
    return gone < .25;
  });
}
// a goblin that is stuck to a thing hacks at it n times
function hackFree(A, ev, keys, need, gate) {
  const m = A.mob(ev.mob);
  if (!struck(ev) || !m || !once(ev, 'hack')) return;
  let n = 0, was = A.me.attackT >= 0;
  watch(A, m, 'hack:' + keys[0], o => {
    const now = A.me.attackT >= 0;
    if (now && !was && (!gate || gate(o))) n++;
    was = now;
    const on = keys.filter(k => mine(A, k, ev.mob));
    if (n >= need) { for (const k of keys) if (mine(A, k, ev.mob)) A.S.clear(k); return false; }    // in order: clearing one may start the next
    return on.length > 0;
  });
}
const flying = (A, ev, t) => ev.t - ev.wind < t;
const headAt = (A, ev, i = 0) => ev.shots?.[i]?.visible ? ev.shots[i].position : null;
// money a ratkin has stashed, returned when it is beaten, when its pile is touched, or when the floor changes
const stash = A => A.stash ??= new Map();
function repay(A, id) {
  const s = stash(A).get(id);
  if (!s) return;
  stash(A).delete(id);
  A.me.coins = (A.me.coins ?? 0) + s.n;
  A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, '+' + s.n + ' coins back', '#ffd23d');
  A.tone(700, 1400, .16, 'square', .08);
}
// a wall piece between two points (ice to hide behind)
function sheltered(A, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz || 1;
  return A.events.some(e => e.fired && e.zones?.some(z => { if (z.kind !== 'wall') return false; const t = clamp(((z.x - x0) * dx + (z.z - z0) * dz) / l2, 0, .92); return Math.hypot(z.x - x0 - dx * t, z.z - z0 - dz * t) < z.r + .3; }));
}
const wallBetween = (A, ev) => {
  if (!A.env.solid) return false;
  const dx = A.me.x - ev.x, dz = A.me.z - ev.z, n = Math.ceil(Math.hypot(dx, dz) / .3);
  for (let k = 1; k < n; k++) if (A.env.solid(A.env.toCell(ev.x + dx * k / n), A.env.toCell(ev.z + dz * k / n))) return true;
  return false;
};
// p.when only knows one thing at a time: these switch a whole event off for as long as my goblin is safe from it
function shelter(ev, safe) {
  if (safe) { if (!ev.done.has('hit')) { ev.done.add('hit'); ev.data.hid = true; } }
  else if (ev.data.hid) { ev.done.delete('hit'); ev.data.hid = false; }
}

/* ====================================================================================================================
   model parts
   ==================================================================================================================== */
const WHITE = '#ffffff', DARK = '#1a1026', BONE = '#e8dfc4', IRON = '#8a8ea0', GOLD = '#ffd23d', PINK = '#ff7ab4', RED = '#e8303a', WOOD = '#8a5a2b', GREEN = '#6ad84a';
const eyePair = (y, z, gap, s = .14) => [[WHITE, s, s, .05, -gap, y, z], [WHITE, s, s, .05, gap, y, z], [DARK, s * .45, s * .5, .03, -gap, y, z + .04], [DARK, s * .45, s * .5, .03, gap, y, z + .04]];
const chainLink = c => [[c, .1, .1, .26, 0, 0, 0], [c, .24, .06, .08, 0, 0, .16]];
const note = c => [[c, .14, .1, .08, 0, 0, 0], [c, .05, .34, .05, .06, .16, 0], [c, .16, .08, .05, .12, .32, 0]];
const spark = c => [[c, .26, .06, .06], [c, .06, .26, .06], [WHITE, .11, .11, .11]];
const flame = [['#ff6a1f', .26, .32, .26, 0, .1, 0], ['#ffd23d', .15, .24, .3, 0, .06, 0], ['#ff3d1f', .12, .24, .12, 0, .34, 0]];
const feather = c => [[c, .1, .03, .34], [IRON, .02, .04, .38]];

/* ====================================================================================================================
   built-in crawl creatures (bestiary rigs)
   ==================================================================================================================== */
const slime = kit('Gulp Hug', 'Roll twice to peel off the goo, or a friend bumps you', [
  move({ on: 'cd', cd: 6, first: 2, range: [1, 4.5], wind: .8, use: ['leap', 'grab'], status: 'goo', dmg: 7, p: { r: 1.1 } }, {
    sfx: [140, 420, 'sine'], w: { at: 'over', h: .25, grow: true, bob: 14, m: [['#7ee860', .8, .14, .6, 0, .28, 0], ['#3f9e30', .7, .12, .5, 0, -.06, 0], ['#ff8fa3', .4, .08, .3, 0, .04, .1], ...eyePair(.42, .2, .2)] },
    f: { at: 'circle', n: 9, r: .5, fly: 2.4, h: .2, m: [['#7ee860', .24, .2, .24]] },
    c: [['root', 'sy', -.4], ['root', 'sx', .3], ['root', 'sz', .3]], s: [['root', 'sy', .5], ['root', 'sx', -.2], ['root', 'sz', -.2]], burst: ['#7ee860', WHITE]
  })
]);

const skeleton = kit('Borrowed Arm', 'Hit the thief twice to get your weapon back', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 2.1], wind: .8, use: ['steal'], status: 'disarm', dmg: 6, p: { r: 2.1, arc: .8 } }, {
    sfx: [900, 260, 'square'], w: { at: 'front', h: 1, d: .5, grow: true, bob: 22, m: [[BONE, .1, .1, .7, 0, 0, 0], [BONE, .26, .18, .14, 0, 0, .42], [BONE, .05, .05, .2, -.11, 0, .56], [BONE, .05, .05, .2, 0, 0, .58], [BONE, .05, .05, .2, .11, 0, .56]] },
    f: { at: 'front', h: 1, d: .7, fly: 5, m: [[BONE, .12, .12, 1, 0, 0, 0], [BONE, .34, .22, .18, 0, 0, .56], [BONE, .06, .06, .24, -.14, .04, .74], [BONE, .06, .06, .24, .14, .04, .74]] },
    c: [['arms', 'rx', -1.5], ['body', 'ry', -.5]], s: [['arms', 'rx', -1.6], ['body', 'ry', .7]]
  })
]);

const bat = kit('Hair Tangle', 'Roll, or a friend swings it off your head', [
  move({ on: 'cd', cd: 8, first: 2, range: [1, 4.2], wind: .8, use: ['leap', 'ride'], status: 'dizzy', dmg: 6, p: { r: .9 } }, {
    sfx: [1600, 2400, 'triangle'], w: { at: 'over', n: 6, r: .45, spin: 9, h: .1, m: [['#2a1a14', .04, .04, .34], ['#5a3a2a', .04, .22, .04, 0, -.08, .14]] },
    f: { at: 'circle', self: true, n: 10, r: .7, spin: 8, h: 1.4, m: [['#5a3a2a', .05, .05, .3], ['#2a1a14', .3, .03, .03]] },
    c: [['arms', 'rz', 1.1, 34], ['root', 'py', .5]], s: [['arms', 'rz', 1.4, 44]], hold: .8
  })
]);

const archer = kit('Nailed Cloak', 'Step out of the lane, or Roll the arrow', [
  move({ on: 'cd', cd: 7, first: 2, range: [2.5, 10], wind: .8, use: ['shot'], status: 'goo', dur: 1.5, dmg: 8, p: { speed: 11, len: 11, r: .35 } }, {
    sfx: [260, 900, 'sawtooth'], w: { at: 'front', d: .7, h: 1.5, grow: true, m: [['#e8c890', .07, .07, .9], ['#e8ecf8', .2, .2, .2, 0, 0, .5], [RED, .03, .28, .2, 0, 0, -.42], [RED, .28, .03, .2, 0, 0, -.42]] },
    f: { at: 'shot', m: [['#e8c890', .09, .09, 1], [IRON, .26, .26, .2, 0, 0, .55], [RED, .03, .34, .26, 0, 0, -.45], [RED, .34, .03, .26, 0, 0, -.45]] },
    c: [['body', 'rx', -.35], ['head', 'rz', .3]], s: [['body', 'rx', .3]]
  })
]);

const boar = kit('Tusk Ride', 'Mash to jump off, or let it hit a wall', [
  move({ on: 'cd', cd: 3.6, first: 1.5, range: [0, 9], wind: 1, use: ['charge', 'carry'], status: 'carry', dmg: 12, p: { len: 10, speed: 9, r: .9, knock: 0 } }, {
    sfx: [70, 150, 'sawtooth'], w: [{ at: 'front', d: 1, h: .55, grow: true, n: 2, r: .42, m: [['#fff3d0', .14, .14, .6, 0, 0, 0], ['#fff3d0', .12, .34, .12, 0, .2, .3]] }, { at: 'lane', n: 7, h: .12, m: [['#c8b8a0', .3, .1, .18]] }],
    f: { at: 'body', h: .6, m: [['#fff3d0', .16, .16, .8, -.45, 0, .9], ['#fff3d0', .16, .16, .8, .45, 0, .9], ['#fff3d0', .14, .4, .14, -.45, .24, 1.3], ['#fff3d0', .14, .4, .14, .45, .24, 1.3], ['#c8b8a0', 1, .2, .4, 0, -.45, -.8, .6]] },
    linger: 1.15, c: [['head', 'rx', .7], ['legs', 'rx', .7, 16], ['body', 'rx', .12]], s: [['head', 'rx', -.5]]
  })
], false);

const mage = kit('Ribbit Bolt', 'A friend\'s kiss (bump) turns you back', [
  move({ on: 'basic', cd: 3.2, first: 1, range: [0, 11], wind: .9, use: ['shot'], status: 'frog', dmg: 9, p: { speed: 6, len: 12, r: .4 } }, {
    sfx: [220, 700, 'triangle'], w: { at: 'over', n: 5, r: .6, spin: 6, h: 0, grow: true, m: [[PINK, .18, .18, .04], [GREEN, .08, .08, .06]] },
    f: { at: 'shot', m: [[PINK, .42, .36, .42], [WHITE, .16, .16, .06, -.14, .24, .14], [WHITE, .16, .16, .06, .14, .24, .14], [DARK, .07, .08, .03, -.14, .24, .18], [DARK, .07, .08, .03, .14, .24, .18], ['#a82a62', .26, .04, .05, 0, -.06, .22]] },
    live: (A, ev) => { for (const g of ev.shots ?? []) g.rotation.z = 0; },
    c: [['arms', 'rx', -2.1], ['head', 'rx', -.35], ['root', 'py', .25]], s: [['arms', 'rx', -.9], ['head', 'rx', .25]]
  })
], false);

const knight = kit('Shield Bash', 'Shield up: flank it. Bash coming: leave the cone', [
  move({ on: 'cd', cd: 11, first: 3, range: [2.4, 10], wind: .4, use: ['reflect'], p: { color: '#cfe0ff' } }, {
    sfx: [500, 1500, 'triangle'], w: { at: 'front', d: .75, h: 1.1, grow: true, m: [[IRON, .9, 1.1, .1], ['#cfe0ff', .72, .9, .04, 0, 0, .07], [GOLD, .16, .16, .08, 0, 0, .1]] },
    f: { at: 'front', d: .8, h: 1.1, m: [['#e8fbff', 1.1, 1.3, .05, 0, 0, 0, .55]] },
    c: [['arms', 'rx', -1.2], ['body', 'ry', .45]], linger: 1.2
  }),
  move({ on: 'cd', cd: 7, first: 2, range: [0, 2.4], wind: .9, use: ['cone', 'push'], status: 'flat', dmg: 10, p: { r: 2.5, arc: .8, dist: 4, knock: 5 } }, {
    sfx: [180, 90, 'sawtooth'], w: { at: 'front', d: .55, h: 1, grow: true, m: [[IRON, 1, 1, .14], [GOLD, .2, .2, .12, 0, 0, .1], [IRON, .16, .16, .16, -.36, .36, .1], [IRON, .16, .16, .16, .36, .36, .1], [IRON, .16, .16, .16, -.36, -.36, .1], [IRON, .16, .16, .16, .36, -.36, .1]] },
    f: { at: 'cone', n: 6, h: .5, m: [['#cfe0ff', .34, .5, .08]] },
    c: [['body', 'rx', -.35], ['arms', 'rx', -.7], ['body', 'pz', -.2]], s: [['body', 'rx', .5], ['arms', 'rx', -1.5], ['body', 'pz', .5]]
  })
]);

const spider = kit('Silk Cocoon', 'Mash to unwind; a friend can swing it off', [
  move({ on: 'cd', cd: 9, first: 2, range: [1.5, 6], wind: .9, use: ['lane', 'grab', 'pull'], status: 'wrap', dmg: 6, p: { len: 6.5, width: .8, dist: 3 } }, {
    sfx: [1200, 300, 'triangle'], w: { at: 'lane', n: 8, h: .6, m: [[WHITE, .07, .07, .2], ['#e4d3a4', .18, .03, .03]] },
    f: { at: 'lane', n: 14, h: .6, m: [[WHITE, .08, .08, .5], ['#fbf4dc', .24, .04, .06]] },
    c: [['body', 'rx', .5], ['root', 'py', .2], ['legs', 'rz', .5, 26]], s: [['body', 'rx', -.4]]
  })
]);

const wisp = kit('Will-o-Way', 'Hold the stick AWAY from the light, or swat it', [
  move({ on: 'cd', cd: 9, first: 1.5, range: [2.3, 5], wind: 1, use: ['lure'], status: 'lure', dmg: 0, p: { r: 5 } }, {
    sfx: [500, 1500, 'sine'], w: { at: 'circle', self: true, inward: true, n: 10, r: 4.6, spin: 1.4, h: .9, bob: 5, m: [['#bfe9ff', .14, .14, .14], [WHITE, .06, .06, .28]] },
    f: { at: 'circle', self: true, n: 8, r: .9, spin: 5, h: 1.3, m: [['#ff9ad0', .14, .14, .08, -.06, .05, 0], ['#ff9ad0', .14, .14, .08, .06, .05, 0], ['#ff9ad0', .16, .12, .08, 0, -.05, 0]] },
    c: [['root', 's', .45, 14]], s: [['root', 's', .6]], linger: .8
  })
]);

const necro = kit('Second Job', 'Hit the necromancer twice and its ghosts fade', [
  move({ on: 'cd', cd: 10, first: 3, range: [0, 10], wind: 1, use: ['revive'], p: { color: '#b8c0d4' } }, {
    sfx: [90, 360, 'sawtooth'], w: [{ at: 'over', h: .3, grow: true, bob: 6, m: [['#b8c0d4', .4, .32, .36], [DARK, .1, .1, .04, -.1, .02, .19], [DARK, .1, .1, .04, .1, .02, .19], ['#b8c0d4', .24, .12, .24, 0, -.2, .02]] }, { at: 'circle', self: true, n: 4, r: 1.6, h: .35, m: [['#6a6e82', .34, .6, .14], ['#8a8ea0', .34, .1, .18, 0, .34, 0]] }],
    f: { at: 'circle', self: true, n: 10, r: 1.2, fly: 1.5, spin: 2, h: .7, bob: 9, m: [['#c8d0e0', .14, .4, .14, 0, 0, 0, .55]] },
    c: [['arms', 'rx', -2.5], ['head', 'rx', -.45]],
    fired: (A, ev) => { ev.data.before = new Set(A.mobs()); },
    hosted: (A, m, ev) => {
      for (const o of A.mobs()) if (!ev.data.before.has(o)) o.ghostOf = m.id;
      let hp = m.hp, hits = 0;                                   // two hits on him and the night shift goes home
      watch(A, m, 'ghosts', o => {
        if (o.hp < hp - .5) hits++;
        hp = o.hp;
        if (hits < 2) return true;
        for (const g of A.mobs().filter(q => q.ghostOf === o.id && !q.dead && q.hp > 0)) { g.tag = 'decoy'; A.emit(g.x, (g.y ?? 0) + .8, g.z, ['#c8d0e0', WHITE], { n: 20, speed: 3 }); A.env.kill?.(g, null); }
        return false;
      });
    }
  })
]);

const brute = kit('Belly Bounce', 'Roll through the ring; if you float, Roll to let air out', [
  move({ on: 'cd', cd: 8, first: 2.5, range: [0, 5], wind: 1, use: ['ring'], status: 'balloon', dmg: 12, p: { r: 5, inner: 1.2, life: .7 } }, {
    sfx: [60, 200, 'sine'], w: { at: 'front', d: 1.3, h: 1.6, grow: true, bob: 17, m: [['#ffb0a0', 1.3, 1.1, .3], ['#e88878', .2, .2, .1, 0, 0, .2], [RED, 1.4, .1, .32, 0, -.62, 0]] },
    f: { at: 'wave', n: 14, h: .25, m: [['#e8d8c0', .4, .42, .4]] },
    c: [['body', 'sx', .4], ['body', 'sz', .5], ['root', 'py', .9], ['arms', 'rz', 1]], s: [['root', 'sy', -.3], ['body', 'sx', .5]], linger: .8, burst: ['#e8d8c0', WHITE]
  })
]);

const yolk = on => move({ on, cd: on === 'hurt' ? 6 : 6.5, first: 3, range: [0, 6], wind: .7, use: ['puddle'], status: 'goo', dmg: 6, p: { at: 'self', r: 2.2, life: 4, dwell: .15 } }, {
  sfx: [200, 90, 'sine'], w: { at: 'over', h: .2, grow: true, bob: 26, m: [['#fff6d8', .5, .66, .5], ['#ffd23d', .24, .24, .54]] },
  f: { at: 'zone', n: 9, r: .7, m: [['#ffd23d', .32, .1, .32, 0, .12, 0], ['#fff6b8', .12, .08, .12, .06, .18, 0], [WHITE, .5, .03, .5, 0, .09, 0]] },
  c: [['root', 's', .2, 24]], s: [['root', 'sy', -.3]], burst: ['#ffd23d', WHITE]
});
const nest = kit('Sticky Hatch', 'Stay out of the yolk, or Roll twice to get unstuck', [yolk('hurt'), yolk('cd')]);

const cage = kit('Prisoner', 'Break the cage for a grateful cheer', [
  move({ on: 'death', wind: .5, use: ['none'], p: { color: '#8affea' } }, {
    linger: 3,
    fired: (A, ev) => {
      if (ev.tgt !== hashPeer(A.env.myPeer?.() ?? A.party()[0]?.peer ?? 'me')) return;
      ev.data.last = [A.me.x, A.me.z];
      A.floatText(A.me.x, (A.me.y ?? 0) + 2.2, A.me.z, 'CHEERED! SPEED UP', '#8affea');
      [520, 660, 880].forEach((f, i) => A.tone(f, f, .1, 'square', .07, i * .09));
    },
    live: (A, ev, m, dt) => {
      const last = ev.data.last;
      if (!last) return;
      const dx = A.me.x - last[0], dz = A.me.z - last[1];
      if (Math.hypot(dx, dz) < .6 && !(A.me.dead > 0)) { A.moveMe(dx * .3, dz * .3); if (Math.random() < dt * 12) A.emit(A.me.x, (A.me.y ?? 0) + .3, A.me.z, ['#8affea', WHITE], { n: 1, speed: .4 }); }
      ev.data.last = [A.me.x, A.me.z];
    }
  })
]);

const mudFlick = on => move({ on, cd: on === 'hurt' ? 5 : 7, first: 3, range: [0, 3], wind: .6, use: ['cone'], status: 'ink', dmg: 0, p: { r: 3, arc: .9 } }, {
  sfx: [300, 120, 'square'], w: { at: 'front', d: .7, h: .5, grow: true, bob: 20, m: [['#5a3a22', .4, .28, .3], ['#7a5232', .2, .2, .2, .2, .14, 0]] },
  f: { at: 'cone', n: 9, h: .7, m: [['#3a2416', .22, .2, .22], ['#5a3a22', .1, .1, .1, .14, .12, .1]] },
  c: [['root', 'sy', -.5], ['body', 'rx', -.6]], s: [['body', 'rx', .9]]
});
const mole = kit('Dirt Flick', 'Roll to wipe the mud off your screen', [mudFlick('hurt'), mudFlick('cd')]);

/* ====================================================================================================================
   base_a: beast folk
   ==================================================================================================================== */
const orc = kit('Skull Clonk', 'Any hit on the orc shrinks your head back', [
  move({ on: 'cd', cd: 8, first: 2, range: [0, 2.2], wind: .8, use: ['cone'], status: 'bighead', dmg: 10, p: { r: 2.3, arc: .7 } }, {
    sfx: [220, 110, 'square'], w: { at: 'over', n: 3, r: .45, spin: 7, h: 0, grow: true, m: spark(GOLD) },
    f: { at: 'front', d: 1.4, h: 1.1, m: [[GOLD, 1, .14, .1], [GOLD, .14, 1, .1], ['#ff6a5a', .5, .5, .14], [WHITE, .2, .2, .2]] },
    c: [['body', 'rx', -.55], ['head', 'rx', -.45]], s: [['body', 'rx', .8], ['head', 'rx', .7]],
    live: (A, ev) => freeOnHit(A, ev, 'bighead', 1)
  })
]);

const troll = kit('Regrowing Grab', 'Mash, or friends hit the troll hard to free you', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 1.9], wind: 1, use: ['cone', 'grab', 'carry'], status: 'carry', dmg: 9, p: { r: 2, arc: .9, knock: 0 } }, {
    sfx: [100, 240, 'sawtooth'], w: { at: 'front', n: 2, r: 1, d: 1.2, h: 1.2, inward: true, grow: true, m: [['#6a9a5a', .4, .5, .26], ['#4a7a40', .12, .12, .4, 0, .2, .2], ['#4a7a40', .12, .12, .4, 0, -.2, .2]] },
    f: { at: 'front', d: 1.1, h: 1.2, m: [['#6a9a5a', 1.1, .34, .34], [WHITE, 1.3, .06, .06, 0, .3, 0]] },
    c: [['arms', 'rx', -1.4], ['arms', 'rz', .8], ['body', 'rx', .25]], s: [['arms', 'rz', -.6], ['arms', 'rx', -2]]
  }),
  move({ on: 'hold', cd: 1.2, range: [0, 3], wind: .4, use: ['heal'], p: { amt: .05, r: .1, color: '#7be05a' } }, {
    w: { at: 'over', n: 3, r: .5, spin: 4, h: -.2, m: [['#7dff8a', .08, .26, .08], ['#7dff8a', .26, .08, .08]] },
    c: [['body', 's', .12]], s: [['body', 's', .18]]
  })
]);

const gnoll = kit('Contagious Cackle', 'Walk out of the laugh, or use the Grrr emote', [
  move({ on: 'aura', cd: 3.6, range: [0, 7], use: ['field'], status: 'giggle', p: { r: 3, life: 3, dwell: .5 } }, {
    sfx: [700, 950, 'triangle'], w: { at: 'over', n: 4, r: .55, spin: 3, h: .1, bob: 16, m: [['#fff36b', .06, .24, .06, -.08, 0, 0], ['#fff36b', .06, .24, .06, .08, 0, 0], ['#fff36b', .16, .05, .06]] },
    f: { at: 'circle', self: true, n: 7, r: 2.4, spin: .9, h: 1, bob: 13, m: [['#ff9ad8', .06, .26, .06, -.09, 0, 0], ['#ff9ad8', .06, .26, .06, .09, 0, 0], ['#ff9ad8', .18, .06, .06]] },
    c: [['head', 'rx', -.45, 24], ['body', 'py', .12, 24], ['arms', 'rz', .5, 12]], hold: 1.4
  })
]);

const keg = [[WOOD, .52, .6, .52], [IRON, .56, .08, .56, 0, .18, 0], [IRON, .56, .08, .56, 0, -.18, 0], [BONE, .05, .24, .05, .1, .42, 0], ['#ffd23d', .14, .14, .14, .14, .56, 0]];
const sapper = kit('Keg Hug', 'Roll apart to snap the rope before the fuse ends', [
  move({ on: 'cd', cd: 4, first: 1.5, range: [0, 8], wind: 1, use: ['charge', 'tether', 'link'], status: 'tether', dmg: 10, p: { len: 7.5, speed: 8, r: .9 } }, {
    sfx: [300, 1100, 'square'], w: { at: 'over', h: .2, grow: true, bob: 30, m: keg },
    f: { at: 'body', h: 1.6, m: keg }, linger: 1,
    c: [['arms', 'rx', -2.6], ['body', 'rx', .2]], s: [['arms', 'rx', -1.2]],
    live: (A, ev, m) => {
      if (!struck(ev) || !m || !mine(A, 'tether', ev.mob) || !once(ev, 'fuse')) return;
      let fuse = 4, beat = 0;
      watch(A, m, 'fuse', (o, dt) => {
        if (!mine(A, 'tether', ev.mob)) return false;
        fuse -= dt;
        if ((beat -= dt) <= 0) { beat = Math.max(.12, fuse / 6); A.tone(1400, 1400, .04, 'square', .06); A.emit(A.me.x, (A.me.y ?? 0) + 1.4, A.me.z, ['#ffd23d', '#ff6a1f'], { n: 3, speed: 1.5 }); }
        if (fuse > 0) return true;
        if (!(A.me.dodgeT > 0)) A.env.strike?.(8, 0, 1, 6);
        A.ring(A.me.x, A.me.y ?? 0, A.me.z, '#ff6a1f', 1.8, .35);
        A.S.clear('tether');
        return false;
      });
    }
  })
], false);

const minotaur = kit('Maze Spin', 'Stand still a second to stop your head spinning', [
  move({ on: 'cd', cd: 7, first: 2, range: [1.5, 8], wind: 1, use: ['charge', 'grab'], status: 'dizzy', dmg: 12, p: { len: 8, speed: 9, r: 1, knock: 7 } }, {
    sfx: [110, 260, 'sawtooth'], w: [{ at: 'over', n: 8, r: .8, spin: 5, h: .1, grow: true, m: [[GOLD, .14, .08, .26]] }, { at: 'front', n: 2, r: .55, d: .8, h: 1.7, grow: true, m: [[BONE, .16, .16, .5], [BONE, .12, .36, .12, 0, .2, .22]] }],
    f: { at: 'body', n: 6, r: 1, spin: 14, h: 1, m: [[GOLD, .3, .08, .1], ['#ffffff', .1, .1, .1]] }, linger: .9,
    c: [['head', 'rx', .75], ['body', 'rx', .25], ['legs', 'rx', .5, 18]], s: [['root', 'ry', 6.283]], hold: .7
  })
]);

const cyclops = kit('Stare Down', 'Turn your back on the eye, or get behind him', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 5.5], wind: 1.2, use: ['cone'], status: 'stone', dmg: 8, p: { r: 5.5, arc: .45, when: 'facing', knock: 0 } }, {
    sfx: [180, 1200, 'sine'], w: { at: 'over', h: .35, grow: true, m: [[WHITE, .9, .56, .2], ['#ff8c32', .36, .4, .1, 0, 0, .12], [DARK, .16, .2, .08, 0, 0, .18], [GOLD, 1.1, .08, .14, 0, .34, 0]] },
    f: { at: 'cone', n: 9, h: 1.2, m: [['#fff36b', .1, .1, .9, 0, 0, .3], [WHITE, .2, .2, .2, 0, 0, .8]] },
    c: [['head', 's', .5], ['head', 'rx', -.25]], s: [['head', 's', .25], ['head', 'rx', .35]]
  }),
  move({ on: 'basic', cd: 2.6, range: [0, 2.2], wind: .7, use: ['cone'], dmg: 13, p: { r: 2.3, arc: 1 } }, {
    w: { at: 'over', h: .3, grow: true, m: [[WOOD, .2, .9, .2, 0, .2, 0], [WOOD, .44, .5, .44, 0, .8, 0], [IRON, .5, .08, .5, 0, .8, 0]] },
    f: { at: 'front', d: 1.3, h: .25, m: [[WOOD, .5, .4, .8], ['#c8b8a0', 1, .1, 1]] },
    c: [['arms', 'rx', -2.7], ['body', 'rx', -.3]], s: [['arms', 'rx', -.6], ['body', 'rx', .5]]
  })
], false);

const rope = ['#e8c27a', '#a9783a'];
const centaur = kit('Lasso', 'Swing toward him to cut the rope, or Roll it taut', [
  move({ on: 'cd', cd: 9, first: 2, range: [2, 7], wind: .9, use: ['lane', 'pull', 'flee'], status: 'tether', dmg: 6, p: { len: 7.5, width: .9, dist: 2 } }, {
    sfx: [400, 800, 'triangle'], w: { at: 'over', n: 12, r: .75, spin: 11, h: .25, m: [[rope[0], .12, .08, .4]] },
    f: [{ at: 'lane', n: 12, h: .9, m: [[rope[0], .09, .09, .34], [rope[1], .11, .11, .2, 0, 0, .24]] }, { at: 'target', h: .9, m: [[rope[0], .9, .08, .08, 0, 0, .42], [rope[0], .9, .08, .08, 0, 0, -.42], [rope[0], .08, .08, .9, .42, 0, 0], [rope[0], .08, .08, .9, -.42, 0, 0]] }],
    c: [['arms', 'rx', -2.6], ['body', 'ry', .5, 11]], s: [['arms', 'rx', -1.4], ['body', 'rx', -.3]],
    live: (A, ev) => hackFree(A, ev, ['tether'], 1, o => Math.abs(Math.atan2(Math.sin(Math.atan2(o.x - A.me.x, o.z - A.me.z) - (A.me.face ?? 0)), Math.cos(Math.atan2(o.x - A.me.x, o.z - A.me.z) - (A.me.face ?? 0)))) < .9)
  })
]);

const satyr = kit('Jig Tune', 'Hit the piper, or a friend dances with you', [
  move({ on: 'cd', cd: 10, first: 2.5, range: [0, 4.5], wind: 1, use: ['ring'], status: 'dance', dmg: 6, p: { r: 4.8, inner: .8, life: .9 } }, {
    sfx: [520, 880, 'triangle'], w: [{ at: 'front', d: .55, h: 1.25, m: [[WOOD, .06, .06, .5, -.12, 0, .1], ['#c8a060', .06, .06, .62, 0, 0, .16], [WOOD, .06, .06, .42, .12, 0, .06]] }, { at: 'over', n: 3, r: .6, spin: 4, bob: 12, m: note(PINK) }],
    f: { at: 'wave', n: 12, h: .7, m: note('#ff5ef0') },
    c: [['body', 'rz', .35, 10], ['legs', 'rx', .7, 10], ['root', 'py', .2]], hold: .9, linger: .9,
    live: (A, ev) => freeOnHit(A, ev, 'dance', 1)
  })
]);

const harpy = kit('Lift-Off', 'Mash to drop, or friends clip her wing', [
  move({ on: 'cd', cd: 3.6, first: 1.5, range: [0, 6], wind: .9, use: ['leap', 'carry'], status: 'carry', dmg: 10, p: { r: 1 } }, {
    sfx: [1300, 600, 'sawtooth'], w: [{ at: 'over', n: 7, r: .8, spin: 5, h: -.5, m: feather(WHITE) }, { at: 'target', h: .15, spin: 3, grow: true, m: [['#b06bff', .1, .08, .7, -.3, 0, 0], ['#b06bff', .1, .08, .7, 0, 0, .1], ['#b06bff', .1, .08, .7, .3, 0, 0]] }],
    f: { at: 'circle', self: true, n: 10, r: .8, fly: 2, spin: 6, h: 1, m: feather('#e8d8ff') },
    c: [['arms', 'rz', 1.3, 22], ['root', 'py', .7]], s: [['arms', 'rz', 1.2, 18], ['root', 'py', .4]], hold: 1.2
  })
], false);

const werewolf = kit('Howl Fright', 'Roll back TOWARD the howl to shake off the fright', [
  move({ on: 'cd', cd: 11, first: 2, range: [0, 4], wind: 1, use: ['ring'], status: 'spooked', dmg: 6, p: { r: 4.4, inner: .7, life: .5 } }, {
    sfx: [240, 760, 'sawtooth'], w: { at: 'over', h: .7, grow: true, m: [['#fff6c8', .2, .7, .08, -.18, 0, 0], ['#fff6c8', .36, .18, .08, 0, .34, 0], ['#fff6c8', .36, .18, .08, 0, -.34, 0]] },
    f: { at: 'wave', n: 16, h: .6, m: [[WHITE, .1, .6, .1], ['#cdd8ff', .3, .08, .08]] },
    c: [['head', 'rx', -1], ['body', 'rx', -.35], ['arms', 'rz', .9]], s: [['head', 'rx', -.8, 30], ['body', 'rx', -.4]], hold: .7, linger: .7,
    hosted: (A, m) => { if (m._ab) m._ab.cd[1] = .35; }          // then he goes for where you ran
  }),
  move({ on: 'cd', cd: 6, first: 3, range: [1.5, 7], wind: .9, use: ['leap'], dmg: 12, p: { r: 1.2 } }, {
    sfx: [150, 420, 'square'], w: { at: 'front', d: .7, h: .5, n: 3, r: .24, m: [[WHITE, .06, .3, .06]] },
    f: { at: 'target', h: .3, m: [[WHITE, .08, .08, 1.2, -.3, 0, 0], [WHITE, .08, .08, 1.3, 0, 0, 0], [WHITE, .08, .08, 1.2, .3, 0, 0]] },
    c: [['root', 'sy', -.3], ['body', 'rx', .35]], s: [['arms', 'rx', -2.2], ['body', 'rx', .55]]
  })
]);

const ogre = kit('Hex Poultry', 'Hit the ogre twice to stop being a chicken', [
  move({ on: 'cd', cd: 9, first: 2, range: [2, 9], wind: .9, use: ['shot'], status: 'chicken', dmg: 7, p: { speed: 6, len: 10, r: .4 } }, {
    sfx: [800, 1200, 'square'], w: { at: 'over', n: 6, r: .7, spin: 5, h: .1, grow: true, m: feather(WHITE) },
    f: { at: 'shot', m: [[WHITE, .42, .38, .46], ['#ffb02e', .16, .1, .18, 0, -.02, .3], [RED, .08, .18, .22, 0, .26, .04], [DARK, .06, .06, .03, -.12, .08, .24], [DARK, .06, .06, .03, .12, .08, .24], [WHITE, .5, .04, .2, 0, 0, -.2]] },
    live: (A, ev) => { for (const g of ev.shots ?? []) g.rotation.z = Math.sin(ev.t * 20) * .5; freeOnHit(A, ev, 'chicken', 2); },
    c: [['arms', 'rz', 1.3, 17], ['head', 'rz', .35, 9]], s: [['arms', 'rz', 1.7]]
  })
]);

const hat = [[RED, .56, .09, .5], [RED, .36, .24, .34, 0, .15, 0], [WHITE, .11, .11, .11, 0, .32, 0]];
const bandit = kit('Pickpocket', 'Knock him once: your hat back, plus 2 coins', [
  move({ on: 'cd', cd: 8, first: 1.5, range: [0, 1.9], wind: .7, use: ['steal'], status: 'hatless', dmg: 6, p: { r: 1.9, arc: .9 } }, {
    sfx: [1100, 1700, 'triangle'], w: { at: 'front', d: .8, h: 1.3, grow: true, bob: 24, m: [['#c89a6a', .24, .18, .22], ['#c89a6a', .06, .06, .26, -.08, .05, .2], ['#c89a6a', .06, .06, .26, .08, .05, .2], [GOLD, .1, .1, .1, 0, .2, .2]] },
    f: { at: 'front', d: 1.2, h: 1.5, fly: -2, m: hat },
    c: [['body', 'rx', .5], ['head', 'rz', .35]], s: [['body', 'rx', -.3], ['arms', 'rx', -2]],
    live: (A, ev) => freeOnHit(A, ev, 'hatless', 1, () => { A.me.coins = (A.me.coins ?? 0) + 2; A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, 'HAT BACK +2', GOLD); })
  })
]);

const hobgoblin = kit('Pike Wall', 'Go round the pikes; two swings break them', [
  move({ on: 'cd', cd: 7, first: 2, range: [1, 4.5], wind: .9, use: ['wall'], dmg: 8, p: { dist: 1.6, n: 5, life: 4, knock: 7 } }, {
    sfx: [600, 200, 'square'], w: { at: 'front', n: 5, r: 1.7, d: 1.6, h: .2, grow: true, m: [[WOOD, .1, .3, .1], [IRON, .14, .18, .14, 0, .22, 0]] },
    f: { at: 'zone', m: [[WOOD, .16, .9, .16, 0, 1.4, 0], [IRON, .24, .24, .24, 0, 1.95, 0], ['#e8ecf8', .1, .34, .1, 0, 2.2, 0], [RED, .34, .22, .04, .2, 1.6, 0]] },
    c: [['arms', 'rx', -2.4], ['body', 'rx', -.25]], s: [['arms', 'rx', -.5], ['body', 'rx', .6]], burst: ['#c8b8a0', WHITE]
  }),
  move({ on: 'basic', cd: 2.4, range: [0, 2.8], wind: .7, use: ['lane'], dmg: 12, p: { len: 2.9, width: .7 } }, {
    w: { at: 'front', d: .4, h: 1, m: [[WOOD, .1, .1, 1.4], ['#e8ecf8', .16, .16, .34, 0, 0, .85]] },
    f: { at: 'front', d: 1.6, h: 1, m: [[WOOD, .12, .12, 1.9], ['#e8ecf8', .22, .22, .5, 0, 0, 1.1], [RED, .3, .2, .06, 0, 0, .6]] },
    c: [['body', 'pz', -.35], ['body', 'ry', -.4]], s: [['body', 'pz', .55], ['body', 'ry', .4]]
  })
], false);

const tongue = [[PINK, .3, .12, .5], ['#c83a72', .1, .14, .5]];
const croaker = kit('Tongue Snatch', "Mash; one friendly hit pops the croaker's sac", [
  move({ on: 'cd', cd: 10, first: 2, range: [1.5, 6], wind: 1, use: ['lane', 'grab', 'pull', 'swallow'], status: 'swallow', dmg: 8, p: { len: 6.5, width: .8, dist: 3 } }, {
    sfx: [200, 70, 'sine'], w: { at: 'front', d: .7, h: .9, grow: true, bob: 19, m: [['#d8f0a0', .9, .7, .5], [PINK, .5, .12, .2, 0, .2, .3]] },
    f: { at: 'lane', n: 13, h: .7, m: tongue },
    c: [['head', 'rx', -.55], ['head', 'sy', .35], ['body', 's', .12]], s: [['head', 'rx', .4], ['head', 'sy', -.2]],
    live: (A, ev) => freeOnHit(A, ev, 'swallow', 1),
    hosted: (A, m) => {                                        // hop, hop: the sac goes for a walk
      let life = 6, t = 0, dir = (m.face ?? 0) + Math.PI, full = false;
      watch(A, m, 'hops', (o, dt) => {
        life -= dt;
        if (!holding(A, 'swallow', m.id).length) { o.air = 0; return !full && life > 4.5; }
        full = true;
        t += dt;
        const k = (t % .7) / .7;
        if (k < .55 && !(o.stun > 0) && !A.moveMob(o, o.x + Math.sin(dir) * 3 * dt, o.z + Math.cos(dir) * 3 * dt)) dir += 2.1;
        o.air = k < .55 ? Math.sin(k / .55 * Math.PI) * .7 : 0;
        if (life <= 0) o.air = 0;
        return life > 0;
      });
    }
  })
]);

const coin = [[GOLD, .16, .05, .16], ['#fff6b8', .08, .02, .08, 0, .04, 0]];
const ratkin = kit('Sticky Paws', 'Beat it, or stand on its little pile, to get coins back', [
  move({ on: 'cd', cd: 8, first: 1.5, range: [0, 1.9], wind: .6, use: ['cone', 'steal', 'flee'], dmg: 6, p: { r: 1.9, arc: .9, coins: 0, color: '#ffd23d' } }, {
    sfx: [1500, 900, 'square'], w: { at: 'front', d: .7, h: .9, n: 2, r: .3, bob: 30, m: [['#d8a0a0', .16, .1, .2], [WHITE, .03, .03, .1, -.05, 0, .12], [WHITE, .03, .03, .1, .05, 0, .12]] },
    f: { at: 'front', d: 1, h: 1, n: 4, r: .6, fly: -1.5, m: coin },
    c: [['body', 'rx', .55], ['arms', 'rx', -1.6, 30]], s: [['body', 'rx', -.2]],
    live: (A, ev, m) => {
      if (!struck(ev) || !m || !once(ev, 'took')) return;
      const n = Math.min(A.me.coins ?? 0, 5);
      if (n <= 0) return;
      A.me.coins -= n;
      A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, '-' + n + ' coins', GOLD);
      const floor = A.env.floor?.() ?? 1, s = stash(A).get(ev.mob) ?? { n: 0 };
      stash(A).set(ev.mob, Object.assign(s, { n: s.n + n, floor, age: 0 }));
      watch(A, m, 'pile', (o, dt, t) => {
        const q = stash(A).get(ev.mob);
        if (!q) return false;
        if ((A.env.floor?.() ?? 1) !== q.floor) { repay(A, ev.mob); return false; }
        q.age += dt;
        if (q.age > 2.5 && q.x === undefined) { q.x = o.x; q.z = o.z; }
        if (q.x === undefined) return true;
        if (Math.floor(t * 7) !== Math.floor((t - dt) * 7)) A.emit(q.x, A.heightAt(q.x, q.z) + .2, q.z, [GOLD, '#fff6b8'], { n: 3, speed: .5, up: 1.2, life: .5 });
        if (Math.hypot(A.me.x - q.x, A.me.z - q.z) < .9) { repay(A, ev.mob); return false; }
        return true;
      });
    }
  }),
  move({ on: 'death', wind: .5, use: ['none'], p: { color: '#ffd23d' } }, { fired: (A, ev) => repay(A, ev.mob) })
]);

const yeti = kit('Snow Hug', 'Mash to thaw; a friend can swing you out', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 1.9], wind: 1, use: ['cone', 'grab'], status: 'ice', dmg: 8, p: { r: 2.1, arc: .9, knock: 0 } }, {
    sfx: [1400, 500, 'sine'], w: { at: 'front', n: 2, r: 1.1, d: 1.1, h: 1.2, inward: true, grow: true, m: [['#e8f4ff', .42, .7, .42], ['#a9dcff', .2, .2, .5, 0, .2, .1]] },
    f: { at: 'circle', self: true, n: 12, r: 1, fly: 2.2, h: .8, m: [['#ffffff', .16, .16, .16], ['#a9dcff', .08, .08, .3]] },
    c: [['arms', 'rz', 1.5], ['arms', 'rx', -.9]], s: [['arms', 'rz', -.7], ['arms', 'rx', -1.6], ['body', 'rx', .3]], burst: [WHITE, '#a9dcff']
  })
]);

const digger = kit('Trapdoor', 'Watch the loose soil; Roll over it', [
  move({ on: 'cd', cd: 8, first: 2, range: [1.5, 7], wind: .8, use: ['burrow', 'trap'], status: 'goo', dmg: 6, p: { r: .8, n: 3, life: 7 } }, {
    sfx: [90, 200, 'sawtooth'], w: { at: 'body', n: 8, r: .7, spin: 9, h: .2, bob: 18, m: [['#8a6a48', .24, .2, .24]] },
    f: { at: 'zone', n: 5, r: .55, m: [['#8a6a48', .28, .16, .24, 0, .1, 0], ['#5a4228', .14, .08, .14, .12, .2, 0]] },
    c: [['body', 'rx', .7], ['root', 'py', -.35], ['arms', 'rx', -1.2, 24]], s: [['body', 'rx', -.4]], burst: ['#8a6a48', '#c8b8a0']
  })
]);

const fan = [[RED, .12, .7, .06, 0, .35, 0], [RED, .12, .62, .06, -.2, .3, 0], [RED, .12, .62, .06, .2, .3, 0], [GOLD, .5, .1, .08, 0, .5, .01], [WOOD, .08, .3, .08, 0, -.1, 0]];
const gust = [[WHITE, .06, .06, .5], ['#cdeeff', .04, .04, .3, .16, .12, -.2]];
const tengu = kit('Fan Switcheroo', 'Out of the fan cone; hurt him to fix your stick', [
  move({ on: 'cd', cd: 10, first: 3, range: [1, 4], wind: .9, use: ['cone', 'swap'], status: 'reverse', dmg: 7, p: { r: 4.2, arc: .6, knock: 0 } }, {
    sfx: [300, 1300, 'triangle'], w: { at: 'front', d: .8, h: 1.2, grow: true, spin: 0, bob: 9, m: fan },
    f: [{ at: 'cone', n: 9, h: 1, m: gust }, { at: 'target', h: .8, spin: 12, m: [['#d88aff', .8, .08, .08], ['#d88aff', .08, .08, .8]] }],
    c: [['body', 'ry', -1], ['arms', 'rx', -2]], s: [['body', 'ry', 1.1], ['root', 'py', .5]]
  }),
  move({ on: 'basic', cd: 2.8, range: [0, 3.2], wind: .7, use: ['cone', 'push'], dmg: 11, p: { r: 3.4, arc: .6, dist: 1.8, knock: 3 } }, {
    w: { at: 'front', d: .65, h: 1.1, grow: true, m: fan },
    f: { at: 'cone', n: 6, h: .7, m: gust },
    c: [['arms', 'ry', 1.1], ['body', 'ry', -.45]], s: [['arms', 'ry', -1.2], ['body', 'ry', .55]]
  })
], false);

const lizardfolk = kit('Tail Sweep', 'Time a Roll over the low tail', [
  move({ on: 'cd', cd: 7, first: 1.5, range: [0, 2.8], wind: .8, use: ['ring'], status: 'flat', dmg: 10, p: { r: 3, inner: .4, life: .4, knock: 4 } }, {
    sfx: [500, 160, 'sawtooth'], w: { at: 'body', h: .25, grow: true, m: [['#4a9a5a', .34, .26, .8, 0, 0, -.7], ['#3a7a48', .24, .2, .8, .14, 0, -1.4], ['#e8d890', .14, .3, .14, .2, .1, -1.8]] },
    f: { at: 'wave', n: 14, h: .2, m: [['#4a9a5a', .34, .2, .2], ['#e8d890', .1, .14, .1, 0, .16, 0]] },
    c: [['root', 'ry', -1.1], ['root', 'sy', -.2], ['body', 'rx', .25]], s: [['root', 'ry', 6.283]], hold: .5
  })
]);

const ham = [['#d8606a', .46, .4, .34], ['#ffd8c0', .2, .2, .36], [BONE, .12, .12, .3, 0, .26, 0]];
const butcher = kit('Meat Hook', 'Attack until the ham falls off', [
  move({ on: 'cd', cd: 9, first: 2, range: [2, 7], wind: .9, use: ['lane', 'pull'], status: 'heavy', dmg: 10, p: { len: 7.5, width: .8, dist: 3.5 } }, {
    sfx: [1800, 500, 'square'], w: { at: 'over', n: 6, r: .7, spin: 12, h: .2, m: chainLink(IRON) },
    f: [{ at: 'lane', n: 14, h: .8, m: chainLink('#b8c0d4') }, { at: 'target', h: .8, m: [['#e8ecf8', .1, .5, .1, 0, .1, 0], ['#e8ecf8', .4, .1, .1, .16, -.14, 0], ['#e8ecf8', .1, .24, .1, .34, -.04, 0], ...ham.map(([c, w, h, d, x = 0, y = 0, z = 0]) => [c, w, h, d, x, y + .55, z])] }],
    c: [['arms', 'rx', -2.7], ['body', 'ry', .7]], s: [['arms', 'rx', -.8], ['body', 'ry', -.7]]
  })
]);

/* ====================================================================================================================
   base_b: undead and magic
   ==================================================================================================================== */
const bonehound = kit('Fetch', 'Chase it and touch it to tug your weapon back', [
  move({ on: 'cd', cd: 9, first: 1.5, range: [0, 2.2], wind: .7, use: ['steal', 'flee'], status: 'disarm', dur: 6, dmg: 6, p: { r: 2.2, arc: 1 } }, {
    sfx: [350, 700, 'square'], w: { at: 'over', h: .25, bob: 14, m: [[BONE, .7, .1, .1], [BONE, .18, .22, .14, -.38, 0, 0], [BONE, .18, .22, .14, .38, 0, 0]] },
    f: { at: 'front', d: .8, h: .8, n: 3, r: .3, m: [[WHITE, .06, .24, .06]] },
    c: [['body', 'rx', .5], ['root', 'py', .2, 18], ['head', 'rz', .4]], s: [['head', 'rz', .7, 26], ['body', 'rx', -.2]], hold: 1,
    live: (A, ev, m) => {
      if (!struck(ev) || !m || !mine(A, 'disarm', ev.mob) || !once(ev, 'fetch')) return;
      let age = 0, beat = 0;
      watch(A, m, 'fetch', (o, dt) => {
        if (!mine(A, 'disarm', ev.mob)) return false;
        age += dt;
        if ((beat -= dt) <= 0) { beat = .25; A.emit(o.x + Math.sin(o.face ?? 0) * .6, (o.y ?? 0) + .9, o.z + Math.cos(o.face ?? 0) * .6, [GOLD, '#fff6b8'], { n: 3, speed: .6, life: .4 }); }   // what it has in its mouth
        if (age < .9 || A.me.dead > 0 || Math.hypot(A.me.x - o.x, A.me.z - o.z) > 1.1) return true;
        A.S.clear('disarm');
        A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, 'TUGGED BACK', GOLD);
        A.tone(500, 900, .12, 'square', .09);
        return false;
      });
    }
  })
]);

const gargoyle = kit('Stone Perch', 'A friend can chip it off; or attack to shake it', [
  move({ on: 'cd', cd: 10, first: 2, range: [1.5, 4.8], wind: 1, use: ['leap', 'ride'], status: 'heavy', dmg: 8, p: { r: 1 } }, {
    sfx: [200, 60, 'square'], w: [{ at: 'over', n: 6, r: .7, spin: 2, h: -.4, bob: 8, m: [['#8d8a99', .2, .18, .2]] }, { at: 'target', h: .1, grow: true, m: [['#6a6775', .9, .08, .2], ['#6a6775', .2, .08, .9]] }],
    f: { at: 'circle', self: true, n: 10, r: .5, fly: 2.5, h: .3, m: [['#a9a6b4', .18, .16, .18]] },
    c: [['arms', 'rz', 1.5], ['body', 'rx', -.3], ['root', 'py', .4]], s: [['root', 'sy', -.25], ['arms', 'rz', .5]], hold: .8, burst: ['#8d8a99', WHITE]
  })
]);

const wraith = kit('Chain Gang', 'Stretch far apart and Roll to snap; or hit the wraith', [
  move({ on: 'cd', cd: 11, first: 2, range: [0, 4], wind: 1, use: ['link'], status: 'tether', dmg: 6, p: { r: 4.2, knock: 0 } }, {
    sfx: [1000, 250, 'square'], w: { at: 'circle', self: true, n: 14, r: 4.2, spin: -1.2, h: .7, m: chainLink('#4affd0') },
    f: { at: 'circle', self: true, n: 18, r: 1.4, fly: 5, spin: 2, h: 1, m: chainLink('#b8c0d4') },
    c: [['arms', 'rx', -1.6], ['arms', 'rz', 1.1], ['root', 'py', .3]], s: [['arms', 'rz', -.3], ['arms', 'rx', -1.8]]
  })
]);

const banshee = kit('Scream Flip', 'Roll through the wail, or put a wall between you', [
  move({ on: 'cd', cd: 11, first: 2, range: [0, 4.2], wind: 1, use: ['ring'], status: 'upside', dmg: 7, p: { r: 4.5, inner: .9, life: .7 } }, {
    sfx: [700, 2400, 'sawtooth'], w: { at: 'front', d: .6, h: 1.5, grow: true, bob: 34, m: [['#cdfcff', .5, .08, .06, 0, .22, 0], ['#cdfcff', .5, .08, .06, 0, -.22, 0], ['#cdfcff', .08, .44, .06, -.25, 0, 0], ['#cdfcff', .08, .44, .06, .25, 0, 0]] },
    f: { at: 'wave', n: 16, h: 1, m: [['#cdfcff', .26, .07, .07], ['#cdfcff', .07, .5, .07, .12, 0, 0]] },
    c: [['head', 'rx', -.8], ['arms', 'rz', 1.6], ['root', 'py', .4]], s: [['head', 'rx', -.6, 40], ['body', 's', .15, 40]], hold: .8, linger: .8,
    fired: (A, ev) => shelter(ev, wallBetween(A, ev)),
    live: (A, ev) => shelter(ev, wallBetween(A, ev))
  })
]);

const soulHat = [['#5cff9a', .4, .07, .36], ['#5cff9a', .24, .2, .22, 0, .12, 0], [WHITE, .08, .08, .08, 0, .28, 0]];
const lich = kit('Soul Swap', 'Walk back to your soul (the green sparks) to grow', [
  move({ on: 'cd', cd: 10, first: 2, range: [2, 9], wind: .9, use: ['shot'], status: 'shrink', dmg: 8, p: { speed: 6, len: 10, r: .4 } }, {
    sfx: [130, 650, 'triangle'], w: { at: 'over', h: .3, grow: true, spin: 6, m: soulHat },
    f: { at: 'shot', m: [['#5cff9a', .42, .34, .36], [DARK, .1, .11, .04, -.11, .02, .2], [DARK, .1, .11, .04, .11, .02, .2], ['#5cff9a', .26, .12, .24, 0, -.22, .02], [WHITE, .1, .1, .1, 0, .24, -.2]] },
    live: (A, ev, m) => {
      for (const g of ev.shots ?? []) g.rotation.z = 0;
      if (!struck(ev) || !m || !mine(A, 'shrink', ev.mob) || !once(ev, 'soul')) return;
      // the soul lands a few steps off, back toward the lich
      const d = Math.hypot(m.x - A.me.x, m.z - A.me.z) || 1, k = Math.min(3, d * .7) / d;
      let x = A.me.x + (m.x - A.me.x) * k, z = A.me.z + (m.z - A.me.z) * k;
      if (!A.footing(x, z)) { x = m.x; z = m.z; }
      let age = 0, beat = 0;
      watch(A, m, 'soul', (o, dt) => {
        if (!mine(A, 'shrink', ev.mob)) return false;
        age += dt;
        if ((beat -= dt) <= 0) { beat = .2; A.emit(x, A.heightAt(x, z) + .5, z, ['#5cff9a', WHITE], { n: 4, speed: .6, up: 2, life: .5 }); A.ring(x, A.heightAt(x, z), z, '#5cff9a', .6, .25); }
        if (age > .5 && Math.hypot(A.me.x - x, A.me.z - z) < .8) { A.S.clear('shrink'); return false; }
        return true;
      });
    },
    hosted: (A, m) => {
      let beat = 1, life = 6.5;
      watch(A, m, 'feed', (o, dt) => {
        life -= dt;
        if ((beat -= dt) <= 0) { beat = 1; if (holding(A, 'shrink', m.id).length) A.env.heal?.(o, Math.max(1, Math.round(o.max * .04))); }
        return life > 0;
      });
    },
    c: [['arms', 'rx', -2], ['head', 'rx', -.3], ['root', 'py', .3]], s: [['arms', 'rx', -1.3], ['body', 'rx', .25]]
  })
]);

const mist = [['#8a5ad8', .4, .34, .4, 0, 0, 0, .45]];
const vampire = kit('Mist Kiss', 'Get off the mark before it turns solid', [
  move({ on: 'cd', cd: 10, first: 2, range: [2, 7], wind: .9, use: ['vanish', 'grab'], status: 'lag', dmg: 10, p: { life: 1, r: 1.1, knock: 0 } }, {
    sfx: [900, 180, 'sine'], w: { at: 'body', n: 9, r: .8, spin: 6, h: .8, bob: 9, m: mist },
    f: { at: 'target', h: .6, spin: 5, grow: true, m: [...mist, ['#c83a62', .5, .06, .06, 0, .3, 0], [WHITE, .06, .2, .04, -.1, .7, 0], [WHITE, .06, .2, .04, .1, .7, 0]] },
    linger: 1.25, c: [['arms', 'rz', 1.8], ['body', 'sx', .3]], s: [['arms', 'rz', .6], ['body', 'rx', .5], ['head', 'rz', .4]], hold: 1.6, burst: ['#8a5ad8', DARK],
    hosted: (A, m) => {
      let life = 2.2, had = holding(A, 'lag', m.id).length;
      watch(A, m, 'drink', (o, dt) => {
        if (holding(A, 'lag', m.id).length > had) { A.env.heal?.(o, Math.max(1, Math.round(o.max * .1))); return false; }
        return (life -= dt) > 0;
      });
    }
  })
]);

const bandage = [['#fbf4dc', .6, .06, .4], ['#e4d3a4', .62, .02, .08, 0, .04, .1]];
const mummy = kit('Bandage Roll', 'Sidestep, then hit: unwrapped it takes double damage', [
  move({ on: 'cd', cd: 10, first: 2, range: [1.5, 6], wind: 1, use: ['lane', 'grab'], status: 'wrap', dmg: 7, p: { len: 6.5, width: .9, knock: 0 } }, {
    sfx: [250, 500, 'triangle'], w: [{ at: 'lane', n: 10, h: .13, m: bandage }, { at: 'front', d: .7, h: 1, spin: 0, grow: true, bob: 16, m: [['#fbf4dc', .5, .4, .4], ['#c2ac78', .52, .06, .42]] }],
    f: { at: 'lane', n: 12, h: .5, m: [['#fbf4dc', .5, .5, .5], ['#e4d3a4', .54, .1, .54]] },
    c: [['arms', 'rx', -1.7], ['body', 'ry', -1.2]], s: [['body', 'ry', 6.283], ['arms', 'rz', 1]], hold: .7,
    hosted: (A, m) => {
      let hp = m.hp, left = 4.5;
      watch(A, m, 'stripped', (o, dt) => {
        if (o.hp < hp) { o.hp = Math.max(1, o.hp - (hp - o.hp)); A.emit(o.x, (o.y ?? 0) + 1.2, o.z, ['#fbf4dc', RED], { n: 6, speed: 3 }); }
        hp = o.hp;
        return (left -= dt) > 0;
      });
    }
  })
]);

const straw = ['#e8c850', '#c9a24a'];
const shed = (A, m) => {
  if (!m || m.tag === 'decoy' || rigState(A, m)?.watch.has('straw')) return;
  let beat = 0;
  watch(A, m, 'straw', (o, dt) => {
    if ((beat -= dt) <= 0) { beat = .45; A.emit(o.x, (o.y ?? 0) + 1.1, o.z, straw, { n: 2, speed: .5, up: .2, g: 6, life: .7 }); }
    return true;
  });
};
const scarecrow = kit('Stand-In', 'The real one drops straw', [
  move({ on: 'cd', cd: 14, first: 2, range: [2.5, 9], wind: .8, use: ['decoy'], p: { n: 1, color: '#c9a24a' } }, {
    sfx: [420, 210, 'triangle'], w: [{ at: 'over', h: .25, grow: true, spin: 8, m: hat }, { at: 'target', h: .8, grow: true, m: [[WOOD, .12, 1.4, .12], [WOOD, 1, .1, .1, 0, .3, 0], [straw[0], .3, .14, .2, -.55, .3, 0], [straw[0], .3, .14, .2, .55, .3, 0]] }],
    f: { at: 'circle', self: true, n: 12, r: .6, fly: 2, h: 1, m: [[straw[0], .04, .04, .3]] },
    c: [['arms', 'rz', 1.55], ['head', 'rz', .4]], hold: 1, burst: straw,
    winding: (A, ev, m) => shed(A, m),
    fired: (A, ev) => { ev.data.before = new Set(A.mobs()); },
    hosted: (A, m, ev) => { for (const o of A.mobs()) if (!ev.data.before.has(o)) o.stun = 20; }
  }),
  move({ on: 'basic', cd: 3, range: [0, 2.2], wind: .7, use: ['steal'], status: 'hatless', dmg: 10, p: { r: 2.2, arc: 1.1 } }, {
    w: { at: 'front', d: .8, h: 1.2, n: 2, r: .5, inward: true, m: [[straw[1], .4, .12, .14], [straw[0], .05, .05, .3, .2, 0, .14]] },
    f: { at: 'cone', n: 7, h: .9, m: [[straw[0], .05, .05, .4]] },
    c: [['body', 'ry', -.9], ['arms', 'rz', 1.3]], s: [['body', 'ry', 1.3], ['arms', 'rz', 1.3]],
    winding: (A, ev, m) => shed(A, m)
  })
], false);

const mimic = kit('Free Loot', 'A chest with a tongue keyhole? Attack it first', [
  move({ on: 'cd', cd: 20, wind: .4, use: ['disguise'], p: { look: 'chest', r: 1.9, life: 30 } }, {
    f: { at: 'body', h: 0, m: [[PINK, .1, .1, .08, 0, .56, .43], [PINK, .08, .16, .05, 0, .46, .44]] },
    linger: 30,
    winding: (A, ev) => { if (ev.fired) for (const look of ev.data.f ?? []) { look.root.position.set(ev.x, A.heightAt(ev.x, ev.z), ev.z); look.root.rotation.y = 0; look.items[0].position.y = Math.sin(ev.t * 2.2) > .7 ? -.05 : 0; } }
  }),
  move({ on: 'cd', cd: 3.6, range: [0, 2.2], wind: .9, use: ['cone', 'grab', 'swallow'], status: 'swallow', dmg: 10, p: { r: 2.3, arc: .9, knock: 0 } }, {
    sfx: [120, 480, 'sawtooth'], w: [{ at: 'over', h: .1, grow: true, m: [['#a9702f', 1, .2, .7, 0, .3, -.1], [GOLD, 1.02, .06, .72, 0, .2, -.1], [WHITE, .12, .2, .08, -.36, .1, .26], [WHITE, .12, .2, .08, 0, .08, .28], [WHITE, .12, .2, .08, .36, .1, .26]] }, { at: 'front', d: .7, h: .4, bob: 22, m: [[PINK, .3, .1, .8]] }],
    f: { at: 'front', d: 1.3, h: .6, fly: -2, m: [[PINK, .5, .14, 1.4], ['#c83a72', .14, .16, 1.4]] },
    c: [['body', 'rx', -.6], ['root', 'py', .3], ['body', 's', .2]], s: [['body', 'rx', .7], ['body', 's', .1]]
  })
], false);

const shell = [[IRON, .24, 1.2, .5], ['#b8c0d4', .1, 1.1, .4, .14, 0, .04], [GOLD, .06, .2, .2, .2, .2, .1], [DARK, .06, .08, .3, .2, .45, .06]];
const armor = kit('Try It On', 'Roll twice to burst out of the suit', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 2], wind: 1, use: ['cone', 'grab'], status: 'box', dmg: 8, p: { r: 2.1, arc: .9, knock: 0 } }, {
    sfx: [1700, 400, 'square'], w: { at: 'front', n: 2, r: .9, d: 1.1, h: .9, inward: true, m: shell },
    f: { at: 'front', d: 1.1, h: .9, m: [[IRON, .9, 1.3, .6], [DARK, .5, .1, .06, 0, .35, .32], [GOLD, .08, 1.3, .62], [WHITE, 1.1, .05, .7, 0, .7, 0]] },
    c: [['arms', 'rz', 1.5], ['body', 'sx', .45]], s: [['arms', 'rz', -.5], ['body', 'sx', -.15], ['body', 'rx', .3]], burst: ['#b8c0d4', WHITE]
  }),
  move({ on: 'basic', cd: 2.8, range: [0, 2.4], wind: .9, use: ['cone'], dmg: 14, p: { r: 2.4, arc: .9, knock: 8 } }, {
    w: { at: 'over', h: .4, grow: true, m: [[IRON, .34, .34, .34], ['#b8c0d4', .2, .2, .46], ['#b8c0d4', .46, .2, .2]] },
    f: { at: 'cone', n: 7, h: .15, m: [['#b8c0d4', .2, .24, .5]] },
    c: [['arms', 'rx', -2.8], ['body', 'rx', -.35]], s: [['arms', 'rx', -.7], ['body', 'rx', .55]]
  })
], false);

const imp = kit('Hot Foot', 'Keep moving (or Roll twice) to put your pants out', [
  move({ on: 'cd', cd: 7, first: 1.5, range: [2, 8], wind: .7, use: ['shot'], status: 'burn', dmg: 7, p: { speed: 9, len: 9, r: .3 } }, {
    sfx: [600, 1500, 'sawtooth'], w: { at: 'over', h: .1, grow: true, bob: 26, m: flame },
    f: { at: 'shot', m: [['#ffd23d', .22, .22, .3], ['#ff6a1f', .34, .12, .12], ['#ff6a1f', .12, .34, .12], ['#ff3d1f', .12, .12, .4, 0, 0, -.3]] },
    c: [['root', 'py', .5, 15], ['arms', 'rz', .8]], s: [['root', 'ry', 6.283]]
  })
]);

const lamp = [[GOLD, .5, .24, .3], [GOLD, .22, .1, .14, .34, .06, 0], [GOLD, .08, .2, .08, -.32, .04, 0], [GOLD, .2, .08, .18, 0, .18, 0], ['#8adfff', .14, .22, .14, .44, .24, 0, .6]];
const djinn = kit('Bad Wish', 'Rub the lamp (hit the djinn) to weigh something again', [
  move({ on: 'cd', cd: 10, first: 2, range: [0, 5.5], wind: .9, use: ['field'], status: 'feather', dmg: 6, p: { r: 3.5, life: 2.5, dwell: .25 } }, {
    sfx: [440, 1320, 'sine'], w: { at: 'over', h: .5, grow: true, spin: 4, bob: 8, m: lamp },
    f: { at: 'circle', self: true, n: 9, r: 2.6, spin: 1.8, h: .9, bob: 7, m: [...spark(GOLD)] },
    live: (A, ev) => freeOnHit(A, ev, 'feather', 1),
    c: [['arms', 'rz', 2], ['head', 'rx', -.4], ['root', 'py', .5]], s: [['arms', 'rx', -1.8], ['arms', 'rz', -.4]], hold: .7, burst: [GOLD, WHITE]
  })
]);

const doll = [[GREEN, .26, .24, .2], [GREEN, .34, .28, .26, 0, .28, 0], ['#8a6ad8', .28, .08, .22, 0, -.14, 0], [DARK, .05, .05, .02, -.08, .3, .14], [DARK, .05, .05, .02, .08, .3, .14], [IRON, .03, .03, .5, .1, .06, .24], [RED, .09, .09, .09, .1, .06, .52], [IRON, .5, .03, .03, -.3, .3, 0], [GOLD, .09, .09, .09, -.56, .3, 0]];
const poppet = kit('Voodoo Pins', 'Hit it and you sneeze: Roll as the doll pops up', [
  move({ on: 'cd', cd: 9, first: 2.5, range: [1.2, 4], wind: .8, use: ['mimic'], dmg: 8, p: { life: 3, r: 1.3 } }, {
    sfx: [990, 660, 'triangle'], w: { at: 'front', d: .8, h: 1.2, grow: true, bob: 10, m: doll },
    f: { at: 'body', n: 4, r: .8, spin: 3, h: .8, m: [[IRON, .04, .04, .4], [RED, .1, .1, .1, 0, 0, .22]] }, linger: 3,
    c: [['arms', 'rz', 1.2], ['head', 'rz', .5]], s: [['arms', 'rz', .9, 9], ['body', 'rz', .25, 9]], hold: 3
  }),
  move({ on: 'hurt', cd: 8, wind: .7, use: ['none'], status: 'sneeze', dmg: 0 }, {
    sfx: [1300, 1900, 'square'], w: { at: 'over', h: .35, grow: true, spin: 9, m: doll },
    fired: (A, ev) => { if (ev.tgt === hashPeer(A.env.myPeer?.() ?? A.party()[0]?.peer ?? 'me') && !(A.me.dodgeT > 0 || A.me.dead > 0) && A.afflict(ev)) { ev.done.add('hit'); A.emit(A.me.x, (A.me.y ?? 0) + 1.2, A.me.z, [IRON, RED], { n: 10, speed: 3 }); } },
    c: [['head', 'rx', -.6], ['body', 'rz', .4]]
  })
]);

const anchor = [[IRON, .14, .9, .14, 0, .5, 0], [IRON, .5, .1, .1, 0, .82, 0], [IRON, .8, .14, .16, 0, .12, 0], [IRON, .14, .3, .16, -.38, .28, 0], [IRON, .14, .3, .16, .38, .28, 0], [IRON, .24, .06, .06, 0, 1.02, 0]];
const diver = kit('Anchor Line', 'Attack three times to break the chain', [
  move({ on: 'cd', cd: 11, first: 2, range: [2, 6.5], wind: 1, use: ['lane', 'trap'], status: 'heavy+tether', dmg: 9, p: { len: 6.5, width: .9, r: .8, n: 1, arm: .1, knock: 0 } }, {
    sfx: [160, 80, 'square'], w: { at: 'over', h: -.2, grow: true, spin: 9, m: anchor },
    f: [{ at: 'zone', m: anchor }, { at: 'lane', n: 12, h: .2, m: chainLink(IRON) }],
    live: (A, ev) => hackFree(A, ev, ['heavy', 'tether'], 3),
    c: [['arms', 'rx', -2.7], ['body', 'rx', -.3]], s: [['arms', 'rx', -.9], ['body', 'rx', .55]], burst: ['#4affd8', WHITE]
  })
]);

const knightHead = [[IRON, .46, .42, .46], [GOLD, .48, .07, .48, 0, .24, 0], [DARK, .36, .09, .04, 0, .02, .23], ['#4aff6a', .09, .06, .03, -.1, .02, .26], ['#4aff6a', .09, .06, .03, .1, .02, .26], [RED, .12, .26, .34, 0, .38, -.1]];
const dullahan = kit('Head Toss', 'Dodge it going AND coming back; bonk the head for a coin', [
  move({ on: 'basic', cd: 3.4, first: 1.5, range: [0, 6.5], wind: .9, use: ['boomerang'], status: 'upside', dmg: 11, p: { speed: 8, len: 6, r: .45 } }, {
    sfx: [380, 760, 'square'], w: { at: 'front', d: .5, h: 1.4, grow: true, spin: 0, bob: 18, m: knightHead },
    f: { at: 'shot', m: knightHead },
    live: (A, ev) => {
      const at = headAt(A, ev);
      if (at && A.me.attackT >= 0 && Math.hypot(at.x - A.me.x, at.z - A.me.z) < 1.5 && once(ev, 'bonk')) { A.me.coins = (A.me.coins ?? 0) + 1; A.floatText(at.x, at.y + .6, at.z, 'BONK +1', GOLD); A.tone(1200, 300, .12, 'square', .1); }
    },
    c: [['arms', 'rx', -1.9], ['body', 'ry', -.9]], s: [['body', 'ry', .9], ['arms', 'rx', -.8]]
  }),
  move({ on: 'cd', cd: 8, first: 4, range: [3, 8], wind: .9, use: ['charge'], dmg: 11, p: { len: 8, speed: 10, r: .8 } }, {
    w: { at: 'lane', n: 6, h: .15, m: [['#4aff6a', .12, .1, .5]] },
    f: { at: 'body', h: 1.1, m: [[IRON, .12, .12, 1.8, .45, 0, .8], ['#e8ecf8', .22, .22, .4, .45, 0, 1.8], ['#4aff6a', .5, .5, .06, 0, 0, -.6, .5]] }, linger: .8,
    c: [['body', 'rx', .5], ['arms', 'rx', -1.3]], s: [['body', 'rx', .35]]
  })
], false);

const waxwick = kit('Wax Seal', 'Keep moving out of wax: linger and you set', [
  move({ on: 'cd', cd: 10, first: 2, range: [0, 5], wind: .8, use: ['puddle'], status: 'stone', dmg: 6, p: { r: 1.1, n: 3, life: 6, dwell: 1, at: 'tgt' } }, {
    sfx: [330, 165, 'sine'], w: [{ at: 'over', h: .1, m: flame }, { at: 'target', h: .1, grow: true, m: [['#f4e2bc', .9, .05, .5], ['#f4e2bc', .5, .05, .9], ['#fff6e0', .2, .14, .2]] }],
    f: { at: 'zone', n: 4, r: .55, m: [['#f4e2bc', .34, .08, .34, 0, .1, 0], ['#fff6e0', .12, .24, .12, .08, .2, 0]] },
    c: [['body', 'sy', -.3], ['body', 'sx', .25], ['head', 'rx', .5]], s: [['body', 'sy', .3], ['head', 'rx', -.4]], burst: ['#f4e2bc', '#ffb02e']
  })
]);

const soot = [['#1c1822', .4, .34, .4, 0, 0, 0, .75], ['#5a5068', .22, .22, .22, .2, .14, 0, .75]];
const lantern = kit('Snuff', 'Hit the lantern to relight the room', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 3.2], wind: .8, use: ['cone'], status: 'fog', dmg: 6, p: { r: 3.4, arc: .7 } }, {
    sfx: [500, 100, 'sine'], w: { at: 'front', d: .6, h: 1, grow: true, bob: 14, m: soot },
    f: { at: 'cone', n: 9, h: .9, bob: 8, m: soot }, linger: .8,
    live: (A, ev) => freeOnHit(A, ev, 'fog', 1),
    c: [['root', 's', .4], ['body', 'rx', -.5]], s: [['root', 's', -.25], ['body', 'rx', .6]]
  })
]);

const face = (bg, mouth) => [[bg, .72, .72, .1], [WHITE, .18, .2, .04, -.18, .12, .07], [WHITE, .18, .2, .04, .18, .12, .07], [DARK, .08, .1, .03, -.18, .12, .1], [DARK, .08, .1, .03, .18, .12, .1], ...mouth];
const FACES = {
  red: face('#e8303a', [[DARK, .44, .14, .04, 0, -.18, .07], [WHITE, .4, .05, .02, 0, -.15, .1]]),
  blue: face('#3a7ae8', [[DARK, .4, .06, .04, 0, -.18, .07], [DARK, .06, .14, .04, .2, -.14, .07], [DARK, .06, .14, .04, -.2, -.22, .07]]),
  yellow: face('#ffd23d', [[DARK, .18, .2, .04, 0, -.18, .07]])
};
const FACE_C = { red: '#ff4a4a', blue: '#4a9aff', yellow: '#ffd23d' };
const faceOf = (A, ev) => { if (!ev.move.status) return 'red'; const r = A.R(ev.eid); for (let i = 0; i < 6; i++) r(); return Math.floor(r() * 2) ? 'yellow' : 'blue'; };   // the engine's own pick
const orbShot = c => [[c, .34, .34, .34], [WHITE, .16, .16, .44], [c, .5, .1, .1], [c, .1, .5, .1]];
const totemMove = (def, extra) => move(def, {
  ...extra,
  winding: (A, ev, m) => {
    if (ev.fired) return;
    if (!ev.data.face) { const g = A.own(ev, new A.THREE.Group()); fill(A, g, FACES[faceOf(A, ev)]); ev.data.face = g; }
    const [x, y, z] = where(A, ev), g = ev.data.face, spinning = Math.max(0, .5 - ev.t / ev.wind) * 14;
    g.position.set(x + Math.sin(ev.dir + spinning) * .6, y + 1.2, z + Math.cos(ev.dir + spinning) * .6); g.rotation.y = ev.dir + spinning;
  },
  fired: (A, ev) => { const c = FACE_C[faceOf(A, ev)]; for (const g of ev.shots ?? []) { g.clear(); fill(A, g, orbShot(c)); } }
});
const totem = kit('Three Faces', 'Red shoves, blue mirrors, yellow hiccups', [
  totemMove({ on: 'basic', cd: 3.4, first: 1, range: [0, 7.5], wind: .9, use: ['spread', 'push'], dmg: 10, p: { speed: 6, len: 8, r: .3, n: 3, arc: .45, dist: 2, color: '#ff4a4a' } },
    { sfx: [200, 160, 'square'], c: [['head', 'ry', 6.283], ['root', 'sy', .15]], s: [['body', 'rx', .35]] }),
  totemMove({ on: 'cd', cd: 8, first: 3, range: [0, 7.5], wind: 1, use: ['spread'], status: ['reverse', 'hiccup'], dmg: 6, p: { speed: 6, len: 8, r: .3, n: 3, arc: .45 } },
    { sfx: [700, 1050, 'square'], c: [['head', 'ry', -6.283], ['body', 'rz', .2, 12]], s: [['body', 'rx', .35]] })
], false);

/* ====================================================================================================================
   base_c: monsters and elementals
   ==================================================================================================================== */
const puff = c => [[c, .38, .34, .38, 0, 0, 0, .7], [WHITE, .18, .18, .18, .1, .16, .06, .7]];
const drake = kit('Smoke Ring', 'Stand inside the hole, or Roll through the smoke', [
  move({ on: 'basic', cd: 3.6, first: 1, range: [0, 4.6], wind: .9, use: ['ring'], status: 'sneeze', dmg: 9, p: { r: 4.8, inner: 1.2, life: .9 } }, {
    sfx: [120, 360, 'sine'], w: { at: 'front', d: 1, h: 1.1, grow: true, n: 2, r: .25, m: puff('#8a8098') },
    f: { at: 'wave', n: 18, h: .55, m: puff('#a8a0b8') }, linger: .9,
    c: [['body', 's', .18], ['head', 'rx', -.6]], s: [['head', 'rx', .35], ['body', 's', -.1]]
  }),
  move({ on: 'cd', cd: 5, first: 3, range: [0, 2.2], wind: .7, use: ['cone'], dmg: 12, p: { r: 2.4, arc: .8 } }, {
    w: { at: 'front', d: 1.1, h: .9, n: 2, r: .3, inward: true, m: [[WHITE, .08, .3, .08]] },
    f: { at: 'cone', n: 6, h: .9, m: flame },
    c: [['head', 'rx', -.3], ['body', 'pz', -.3]], s: [['body', 'pz', .6], ['head', 'rx', .3]]
  })
], false);

const talons = [[GOLD, .12, .5, .12, -.24, 0, 0], [GOLD, .12, .5, .12, .24, 0, 0], [DARK, .1, .16, .28, -.24, -.3, .08], [DARK, .1, .16, .28, .24, -.3, .08], [GOLD, .6, .1, .1, 0, .28, 0]];
const griffin = kit('Talon Hoist', 'Mash, or friends hit it mid-flight', [
  move({ on: 'cd', cd: 10, first: 2, range: [2, 7], wind: 1, use: ['leap', 'carry'], status: 'carry', dmg: 9, p: { r: 1.1 } }, {
    sfx: [900, 1500, 'sawtooth'], w: [{ at: 'front', d: .7, h: .5, grow: true, bob: 9, m: talons }, { at: 'target', h: .1, grow: true, spin: 2, m: [['#6a4428', .14, .06, .8, -.3, 0, 0], ['#6a4428', .14, .06, .9, 0, 0, .1], ['#6a4428', .14, .06, .8, .3, 0, 0]] }, { at: 'over', n: 6, r: .9, spin: 4, h: -.3, m: feather('#e8c890') }],
    f: { at: 'circle', self: true, n: 12, r: .9, fly: 2.4, spin: 3, h: .8, m: feather(WHITE) },
    c: [['arms', 'rz', 1.4, 14], ['body', 'rx', -.45], ['root', 'py', .5]], s: [['arms', 'rz', 1.2, 14], ['root', 'py', .5]], hold: 1.5,
    hosted: (A, m) => {
      let left = 6;
      watch(A, m, 'deliver', (o, dt) => {
        left -= dt;
        if (holding(A, 'carry', m.id).length) {                // toward the chicks
          const pack = A.mobs().filter(q => q !== o && !q.dead && q.hp > 0 && !q.d?.still).sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0];
          const d = pack ? Math.hypot(pack.x - o.x, pack.z - o.z) : 0;
          if (d > 1.6) A.moveMob(o, o.x + (pack.x - o.x) / d * 3 * dt, o.z + (pack.z - o.z) / d * 3 * dt);
        }
        return left > 0;
      });
    }
  })
]);

const basiliskFacing = (A, ev) => { const a = Math.atan2(ev.x - A.me.x, ev.z - A.me.z) - (A.me.face ?? 0); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.2; };
const basilisk = kit('Creeping Glare', 'While the gaze is on you, do not attack toward it', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 5.5], wind: 1, use: ['sweep'], status: 'stone', dmg: 7, p: { r: 6, arc: 1, life: 2, when: 'attacking', knock: 0 } }, {
    sfx: [90, 540, 'sine'], w: { at: 'over', h: .2, grow: true, m: [['#d8ff4a', .7, .36, .14], [DARK, .1, .34, .06, 0, 0, .09], ['#3a7a48', .82, .1, .18, 0, .24, 0]] },
    fired: (A, ev) => {
      const g = A.own(ev, new A.THREE.Group()); g.position.set(ev.x, A.heightAt(ev.x, ev.z), ev.z);
      for (let d = 1; d < 6; d += .7) A.box(g, '#f0ff80', .14 + d * .03, .14 + d * .03, .44, 0, .9, d, .7);
      ev.data.beam = g; shelter(ev, !basiliskFacing(A, ev));
    },
    live: (A, ev) => { if (ev.data.beam && ev.wave) ev.data.beam.rotation.y = ev.wave.rotation.y; if (flying(A, ev, 2)) shelter(ev, !basiliskFacing(A, ev)); else if (ev.data.beam) ev.data.beam.visible = false; },
    linger: 2.05, c: [['head', 'ry', -.9], ['head', 's', .25]], s: [['head', 'ry', .9, 1.6]], hold: 2
  }),
  move({ on: 'basic', cd: 2.6, range: [0, 2.2], wind: .7, use: ['cone'], dmg: 13, p: { r: 2.3, arc: .9 } }, {
    w: { at: 'front', d: 1, h: .9, n: 2, r: .34, m: [[WHITE, .08, .26, .08]] },
    f: { at: 'front', d: 1.3, h: .7, n: 2, r: .2, inward: true, m: [[WHITE, .1, .5, .1], [WHITE, .5, .06, .06]] },
    c: [['body', 'pz', -.35], ['head', 'rx', -.4]], s: [['body', 'pz', .6], ['head', 'rx', .4]]
  })
], false);

const hydra = kit('Many Mouths', 'Lop the little heads; the big one gulps just once', [
  move({ on: 'hurt', cd: 7, wind: .7, use: ['split'], p: { color: '#7be05a' } }, {
    sfx: [500, 250, 'square'], w: { at: 'over', n: 2, r: .7, h: -.3, grow: true, bob: 20, m: [['#4ab86a', .28, .24, .34], ['#ffd23d', .06, .06, .03, -.08, .04, .18], ['#ffd23d', .06, .06, .03, .08, .04, .18], [PINK, .05, .03, .2, 0, -.08, .24]] },
    f: { at: 'circle', self: true, n: 10, r: .5, fly: 3, h: .8, m: [['#4ab86a', .2, .2, .2]] },
    c: [['head', 'sx', .5], ['body', 'rz', .3, 18]], burst: ['#7be05a', WHITE]
  }),
  move({ on: 'cd', cd: 6, first: 3, range: [0, 2.2], wind: 1, use: ['cone', 'grab', 'swallow'], status: 'swallow', dmg: 9, p: { r: 2.4, arc: 1, knock: 0 } }, {
    sfx: [200, 60, 'sawtooth'], w: { at: 'front', d: 1.2, h: 1.1, grow: true, m: [['#4ab86a', .8, .24, .6, 0, .34, 0], ['#3a9a56', .8, .2, .6, 0, -.3, 0], [WHITE, .1, .2, .1, -.28, .16, .24], [WHITE, .1, .2, .1, .28, .16, .24], [WHITE, .1, .16, .1, 0, -.14, .26], [PINK, .5, .1, .4, 0, -.14, 0]] },
    f: { at: 'front', d: 1.4, h: 1.1, fly: -2.5, m: [['#4ab86a', .9, .6, .6], [WHITE, .7, .08, .1, 0, 0, .32]] },
    c: [['body', 'rx', -.5], ['head', 'rx', -.6]], s: [['body', 'rx', .7], ['head', 'rx', .5]],
    fired: (A, ev, m) => { if (m?.small) ev.move = { ...ev.move, status: undefined, dmg: 5 }; },
    hosted: (A, m) => { if (m._ab) m._ab.cd[1] = 1e9; }           // one gulp per body
  })
]);

const root = [['#6e4a2c', .34, 1, .34, 0, 1.2, 0], ['#8a623c', .2, .5, .2, .12, 1.8, 0], ['#72c846', .3, .14, .3, .2, 2.05, 0]];
const treant = kit('Root Cage', 'Hack a root twice to break the whole ring', [
  move({ on: 'cd', cd: 10, first: 2, range: [1, 6.5], wind: 1, use: ['burst', 'wall'], status: 'goo', dmg: 7, p: { r: 1.5, shape: 'ring', ring: 1.7, knock: 0 } }, {
    sfx: [70, 130, 'sawtooth'], w: { at: 'circle', n: 11, r: 1.7, h: .05, grow: true, bob: 24, m: [['#6e4a2c', .2, .3, .2], ['#72c846', .14, .08, .14, 0, .2, 0]] },
    f: { at: 'zone', m: root },
    c: [['arms', 'rx', -2.5], ['body', 'rx', -.25]], s: [['arms', 'rx', -.3], ['body', 'rx', .5]], burst: ['#8a623c', '#72c846']
  })
]);

const blossom = [['#ff8ab8', .26, .26, .1, -.2, 0, 0], ['#ff8ab8', .26, .26, .1, .2, 0, 0], ['#ffd0e6', .26, .26, .1, 0, .2, 0], ['#ffd0e6', .26, .26, .1, 0, -.2, 0], [GOLD, .2, .2, .16]];
const dryad = kit('Flower Crown', 'Dodge the pollen; a friend\'s bump wakes you', [
  move({ on: 'cd', cd: 11, first: 2.5, range: [2, 8], wind: 1, use: ['shot'], status: 'sleep', dmg: 6, p: { speed: 5, len: 9, r: .5, knock: 0 } }, {
    sfx: [660, 990, 'sine'], w: { at: 'over', n: 8, r: .5, spin: 3, h: -.1, grow: true, m: [['#ff8ab8', .16, .1, .16], [GOLD, .07, .14, .07]] },
    f: { at: 'shot', m: blossom },
    c: [['arms', 'rz', 1.5], ['body', 'rz', .25, 5]], s: [['arms', 'rx', -1.7], ['head', 'rx', .35]]
  })
]);

const shroom = [['#fff4dc', .14, .26, .14, 0, .18, 0], ['#d8508a', .42, .18, .42, 0, .38, 0], [WHITE, .1, .06, .1, .1, .48, .06]];
const sporecap = kit('Head Shroom', 'Back out of its spores, also after it pops', [
  move({ on: 'death', wind: .7, use: ['cloud'], status: 'bighead', dmg: 0, p: { r: 1.9, life: 4, dwell: .3 } }, {
    sfx: [300, 900, 'sine'], w: { at: 'body', n: 6, r: .8, spin: 5, h: .5, grow: true, m: shroom },
    f: { at: 'zone', n: 5, r: .6, m: shroom },
    fired: (A, ev) => { ev.mob = -1; A.emit(ev.x, A.heightAt(ev.x, ev.z) + .8, ev.z, ['#d8508a', '#fff4dc'], { n: 40, speed: 4, up: 4 }); }     // the spores outlive it
  }),
  move({ on: 'hurt', cd: 6, wind: .7, use: ['cloud'], status: 'dizzy', dmg: 0, p: { r: 1.3, life: 1.6, dwell: .6, color: '#d8a0c8' } }, {
    sfx: [700, 350, 'sine'],
    w: { at: 'over', h: .1, grow: true, m: shroom },
    c: [['head', 's', .4], ['body', 'sy', -.25]], s: [['head', 's', -.2], ['body', 'sy', .2]]
  })
]);

const flamekin = kit('Ember Trail', 'Do not cross the fire; keep moving if you catch', [
  move({ on: 'cd', cd: 8, first: 1.5, range: [1.5, 7], wind: .9, use: ['charge', 'trail'], status: 'burn', dmg: 6, p: { len: 7, speed: 6, r: .55, life: 3.5, knock: 3 } }, {
    sfx: [200, 1000, 'sawtooth'], w: [{ at: 'over', n: 5, r: .5, spin: 8, h: -.3, grow: true, m: flame }, { at: 'lane', n: 8, h: .1, m: [['#ff6a1f', .2, .06, .2]] }],
    live: (A, ev) => { for (const z of ev.points) if (!z.lit && z.g) { z.lit = true; const g = new A.THREE.Group(); fill(A, g, flame); z.g.add(g); } },
    c: [['body', 'sy', .5], ['body', 'sx', -.2], ['arms', 'rz', 1]], s: [['body', 'rx', .6]], hold: 1.2
  }),
  move({ on: 'cd', cd: 12, first: 6, range: [0, 12], wind: .8, use: ['merge'], p: { r: 3, color: '#ffb02e' } }, {
    sfx: [300, 600, 'triangle'], w: { at: 'circle', self: true, inward: true, n: 8, r: 2.6, spin: 3, h: .5, m: flame },
    c: [['root', 's', .25, 18]], burst: ['#ffd23d', '#ff6a1f']
  })
]);

const water = [['#4ab6ff', .34, .24, .34, 0, 0, 0, .7], [WHITE, .12, .12, .12, .14, .14, 0]];
const tidekin = kit('Washing Machine', 'Mash, or friends hit it while you spin', [
  move({ on: 'cd', cd: 11, first: 2, range: [0, 1.9], wind: 1, use: ['cone', 'grab', 'swallow'], status: 'swallow+dizzy', dmg: 8, p: { r: 2, arc: 1, knock: 0 } }, {
    sfx: [250, 750, 'sine'], w: { at: 'circle', self: true, n: 10, r: 1.3, spin: 7, h: .7, bob: 10, m: water },
    f: { at: 'circle', self: true, n: 12, r: 1, spin: 11, h: 1, m: water },
    c: [['body', 'sx', .5], ['body', 'sz', .5], ['root', 'ry', 1.5, 9]], s: [['root', 'ry', 12.566]], hold: 2.2,
    live: (A, ev, m) => {
      if (!struck(ev) || !m || !once(ev, 'wash')) return;
      watch(A, m, 'wash', (o, dt, t) => { if (!mine(A, 'swallow', ev.mob)) return false; o.rig.root.rotation.y = t * 9; return true; });
    }
  })
]);

const rock = [['#8d877c', .36, .32, .36], ['#4affe0', .1, .1, .38]];
const cragback = kit('Boulder Passenger', 'Step off its line; it stuns itself on walls', [
  move({ on: 'cd', cd: 8, first: 2, range: [2, 9], wind: 1, use: ['charge', 'push'], status: 'flat', dmg: 12, p: { len: 9.5, speed: 8, r: 1, dist: 1, knock: 6 } }, {
    sfx: [60, 140, 'square'], w: [{ at: 'body', n: 7, r: .9, spin: 9, h: .4, grow: true, m: rock }, { at: 'lane', n: 7, h: .08, m: [['#8d877c', .6, .08, .14]] }],
    f: { at: 'body', n: 9, r: 1.1, spin: 16, h: .7, m: rock }, linger: 1.2,
    c: [['body', 's', -.2], ['head', 'rx', 1], ['body', 'rx', .4]], s: [['body', 'rx', 12.566]], hold: 1.2, burst: ['#8d877c', '#c8b8a0']
  })
]);

const zap = [['#fff36b', .05, .34, .05, -.06, .1, 0], ['#fff36b', .18, .05, .05], ['#7ef9ff', .05, .34, .05, .06, -.14, 0]];
const stormkin = kit('Static Cling', 'Roll to discharge when you snap together', [
  move({ on: 'cd', cd: 10, first: 2, range: [0, 4], wind: .8, use: ['field'], status: 'magnet', dmg: 6, p: { r: 3.2, life: 2.5, dwell: .3 } }, {
    sfx: [100, 2000, 'sawtooth'], w: { at: 'over', n: 6, r: .8, spin: 12, h: -.5, m: zap },
    f: { at: 'circle', self: true, n: 10, r: 2.4, spin: 6, h: .8, bob: 30, m: zap },
    c: [['arms', 'rz', 1.7], ['root', 'py', .3], ['body', 'rz', .15, 45]], s: [['body', 's', .3, 30]], hold: 1.4
  })
]);

const rimeguard = kit('Frost Shield', 'Flank the mirror shield; stand still to grip the ice', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 5], wind: .8, use: ['reflect', 'puddle'], status: 'butter', dmg: 0, p: { at: 'self', r: 2.4 } }, {
    sfx: [1600, 800, 'triangle'], w: { at: 'front', d: .8, h: 1.1, grow: true, m: [['#cdf0ff', .9, 1.2, .1, 0, 0, 0, .7], [WHITE, .1, 1.3, .14, -.45, 0, 0], [WHITE, .1, 1.3, .14, .45, 0, 0], [WHITE, .08, .7, .12, 0, 0, .04]] },
    f: { at: 'zone', n: 7, r: .7, m: [['#e8fbff', .16, .34, .16, 0, .14, 0], ['#a9dcff', .5, .04, .2, .2, .08, 0]] },
    c: [['body', 'rx', -.4], ['legs', 'rx', -1]], s: [['body', 'rx', .35], ['root', 'sy', -.15]], burst: [WHITE, '#a9dcff']
  }),
  move({ on: 'basic', cd: 2.7, range: [0, 2.4], wind: .9, use: ['cone'], dmg: 13, p: { r: 2.4, arc: .9 } }, {
    w: { at: 'over', h: .3, grow: true, m: [['#a9dcff', .4, .4, .4], [WHITE, .14, .7, .14], [WHITE, .7, .14, .14]] },
    f: { at: 'cone', n: 7, h: .2, m: [['#cdf0ff', .2, .5, .2]] },
    c: [['arms', 'rx', -2.6]], s: [['arms', 'rx', -.6], ['body', 'rx', .45]]
  })
], false);

const maw = [['#d8a868', .9, .08, .24, 0, .14, 0], [WHITE, .12, .3, .12, -.3, .24, 0], [WHITE, .12, .3, .12, 0, .24, 0], [WHITE, .12, .3, .12, .3, .24, 0]];
const sandworm = kit('Sinkhole', 'Walk out sideways, or Roll out of the funnel', [
  move({ on: 'cd', cd: 8, first: 1, range: [0, 8], wind: 1, use: ['puddle', 'pull'], status: 'goo', dmg: 9, p: { at: 'tgt', r: 2.3, life: 4, dwell: 1.1, dist: .8, knock: 0 } }, {
    sfx: [120, 40, 'sawtooth'], w: { at: 'circle', inward: true, n: 14, r: 2.3, spin: 3, h: .15, m: [['#d8b878', .22, .12, .3]] },
    f: { at: 'zone', n: 4, r: .28, m: maw },
    live: (A, ev, m, dt) => {
      for (const z of ev.zones ?? []) {
        if (z.g) z.g.rotation.y += dt * 2.4;
        const dx = z.x - A.me.x, dz = z.z - A.me.z, d = Math.hypot(dx, dz);
        if (d < z.r && d > .15 && !(A.me.dodgeT > 0 || A.me.dead > 0 || A.me.ghost > 0)) A.moveMe(dx / d * 1.5 * dt, dz / d * 1.5 * dt);
      }
    },
    c: [['root', 'py', -1.1], ['body', 'rx', .5]], s: [['root', 'py', .5]], burst: ['#d8b878', '#8a6a48']
  }),
  move({ on: 'basic', cd: 2.8, range: [0, 2.4], wind: .8, use: ['cone'], dmg: 12, p: { r: 2.4, arc: .8 } }, {
    w: { at: 'front', d: 1.1, h: 1.2, grow: true, n: 2, r: .5, inward: true, m: [[WHITE, .12, .4, .12], [WHITE, .12, .12, .4, 0, .24, .12]] },
    f: { at: 'cone', n: 6, h: .4, m: [['#d8b878', .22, .2, .22]] },
    c: [['body', 'rx', -.6], ['root', 'py', .4]], s: [['body', 'rx', .8]]
  })
], false);

const gazer = kit('Eye Swap', 'One hit closes the lid and ends the lag', [
  move({ on: 'cd', cd: 10, first: 2, range: [0, 5], wind: .9, use: ['field'], status: 'lag', dmg: 0, p: { r: 4.5, life: 3, dwell: .4 } }, {
    sfx: [800, 200, 'sine'], w: { at: 'over', h: .25, grow: true, m: [[WHITE, .7, .4, .14], ['#38d8ff', .26, .26, .08, 0, 0, .1], [DARK, .1, .12, .04, 0, 0, .15], ['#8a3a7a', .8, .14, .2, 0, .3, 0], ['#8a3a7a', .8, .14, .2, 0, -.3, 0]] },
    f: { at: 'circle', self: true, n: 8, r: 3.2, spin: .7, h: 1, bob: 5, m: [[WHITE, .24, .14, .06], ['#38d8ff', .08, .1, .08]] },
    live: (A, ev) => freeOnHit(A, ev, 'lag', 1),
    c: [['root', 'py', .5], ['head', 's', .35]], s: [['head', 's', .25, 12]], hold: 1.5
  }),
  move({ on: 'basic', cd: 3, range: [0, 7], wind: .9, use: ['lane'], dmg: 11, p: { len: 7.5, width: .6 } }, {
    w: { at: 'front', d: .7, h: 1, grow: true, spin: 0, m: [['#ff3a7a', .24, .24, .24], [WHITE, .1, .1, .34]] },
    f: { at: 'lane', n: 12, h: .9, m: [['#ff3a7a', .18, .18, .7], [WHITE, .08, .08, .72]] },
    c: [['body', 'pz', -.3], ['head', 's', .2]], s: [['body', 'pz', .35]]
  })
], false);

const tailSeg = [['#7a3a8a', .26, .26, .42], ['#5a2a6a', .3, .1, .1]];
const scorpion = kit('Stinger Hiccups', "Stand still by a wall, or a friend's Ha-ha cures", [
  move({ on: 'cd', cd: 8, first: 2, range: [0, 3], wind: .8, use: ['lane'], status: 'hiccup', dmg: 9, p: { len: 3.2, width: .8 } }, {
    sfx: [1400, 2100, 'square'], w: { at: 'over', h: .1, grow: true, bob: 24, m: [...tailSeg, ['#c8ff4a', .16, .34, .16, 0, -.3, .26]] },
    f: { at: 'lane', n: 7, h: .7, m: tailSeg },
    c: [['body', 'rx', .55], ['legs', 'rx', .4, 30], ['root', 'py', .2]], s: [['body', 'rx', -.5]]
  })
]);

const toad = kit('Bellyful', 'Mash! You come out like a cannonball', [
  move({ on: 'cd', cd: 9, first: 2, range: [1, 5], wind: 1, use: ['lane', 'grab', 'pull', 'swallow'], status: 'swallow', dmg: 7, p: { len: 5.5, width: .9, dist: 2.5 } }, {
    sfx: [150, 80, 'square'], w: { at: 'front', d: .8, h: .8, grow: true, bob: 15, m: [['#e8f0a0', 1, .8, .5], [PINK, .6, .14, .2, 0, .26, .3]] },
    f: { at: 'lane', n: 11, h: .6, m: tongue },
    c: [['body', 's', .25], ['head', 'rx', -.5]], s: [['head', 'rx', .45]],
    live: (A, ev, m) => {
      if (!struck(ev) || !m || !mine(A, 'swallow', ev.mob) || !once(ev, 'spit')) return;
      let out = 0;
      watch(A, m, 'spit', (o, dt) => {
        if (mine(A, 'swallow', ev.mob)) return true;
        if (!out) { out = .35; A.tone(90, 600, .25, 'sawtooth', .14); A.emit(A.me.x, (A.me.y ?? 0) + .8, A.me.z, ['#e8f0a0', WHITE], { n: 20, speed: 5 }); }
        out -= dt;
        A.moveMe(Math.sin(o.face ?? 0) * 9 * dt, Math.cos(o.face ?? 0) * 9 * dt);
        return out > 0;
      });
    },
    hosted: (A, m) => {                                        // the cannonball bowls over its friends
      let full = false, life = 8;
      watch(A, m, 'bowl', (o, dt) => {
        const now = holding(A, 'swallow', m.id).length > 0;
        if (full && !now) {
          for (const q of A.mobs()) if (q !== o && !q.dead && Math.hypot(q.x - o.x, q.z - o.z) < 3) { q.hp = Math.max(1, q.hp - Math.round(q.max * .2)); q.stun = Math.max(q.stun ?? 0, .5); A.emit(q.x, (q.y ?? 0) + 1, q.z, [WHITE, GOLD], { n: 10, speed: 4 }); }
          return false;
        }
        full = now;
        return (life -= dt) > 0;
      });
    }
  }),
  move({ on: 'basic', cd: 3.2, range: [0, 9], wind: .8, use: ['shot'], dmg: 12, p: { speed: 7, len: 10, r: .5 } }, {
    w: { at: 'front', d: .9, h: .9, grow: true, m: [['#8ac83a', .5, .5, .5, 0, 0, 0, .8]] },
    f: { at: 'shot', m: [['#8ac83a', .56, .5, .56], ['#d8f080', .24, .24, .66], ['#5a9a2a', .7, .14, .14]] },
    c: [['body', 's', .3], ['body', 'rx', -.3]], s: [['body', 's', -.15], ['body', 'rx', .4]]
  })
], false);

const moth = kit('Dust Wings', 'Roll to wipe the dust off', [
  move({ on: 'cd', cd: 9, first: 2, range: [1, 7], wind: .7, use: ['charge', 'trail'], status: 'ink', dmg: 6, p: { len: 5.5, speed: 5, r: .55, life: 3, knock: 2 } }, {
    sfx: [2000, 2600, 'triangle'], w: { at: 'body', n: 10, r: .9, spin: 4, h: .9, bob: 13, m: [['#c8a8e8', .08, .08, .08], ['#8a6ab8', .14, .03, .05]] },
    live: (A, ev) => { for (const z of ev.points) if (!z.lit && z.g) { z.lit = true; for (let i = 0; i < 4; i++) A.box(z.g, i % 2 ? '#c8a8e8' : '#8a6ab8', .1, .1, .1, Math.sin(i * 2.4) * .35, .3 + i * .16, Math.cos(i * 2.4) * .35, .8); } },
    c: [['arms', 'rz', 1.2, 38], ['root', 'px', .35, 11]], s: [['root', 'px', .6, 14], ['arms', 'rz', 1.2, 38]], hold: 1.1
  })
]);

const pebble = [['#7d7a88', 1, .6, .84, 0, .32, 0], ['#8d8a99', .56, .3, .46, .18, .72, -.08], ['#6a6775', .36, .36, .36, -.46, .18, .28]];
const lurker = kit('Shell Game', 'The real rock bubbles', [
  move({ on: 'cd', cd: 20, wind: .4, use: ['disguise'], p: { look: 'rock', r: 1.7, life: 30 } }, {
    linger: 30,
    fired: (A, ev) => {
      for (let i = 0; i < 2; i++) {                        // two honest rocks
        const a = ev.eid * 2.4 + i * 2.6, x = ev.x + Math.sin(a) * 2.4, z = ev.z + Math.cos(a) * 2.4;
        if (!A.footing(x, z)) continue;
        const g = A.own(ev, new A.THREE.Group()); g.position.set(x, A.heightAt(x, z), z); fill(A, g, pebble);
      }
    },
    live: (A, ev, m, dt) => { if ((ev.data.blub = (ev.data.blub ?? 0) - dt) <= 0) { ev.data.blub = .5; A.emit(ev.x, A.heightAt(ev.x, ev.z) + .9, ev.z, ['#cdf0ff', WHITE], { n: 2, speed: .3, up: 1.6, g: -1, life: .7 }); } }
  }),
  move({ on: 'cd', cd: 6, range: [0, 2.2], wind: .8, use: ['burst'], status: 'goo', dmg: 9, p: { at: 'self', r: 2.1, knock: 0 } }, {
    sfx: [110, 330, 'sine'], w: { at: 'circle', self: true, n: 8, r: 1.6, spin: -2, h: .1, bob: 26, m: [['#4a8a6a', .12, .24, .12], ['#cdf0ff', .08, .08, .08, 0, .24, 0]] },
    f: { at: 'circle', self: true, n: 8, r: 1.4, h: .3, m: [['#4a8a6a', .18, .6, .18], ['#4a8a6a', .34, .16, .18, 0, .34, .08]] },
    c: [['body', 'sy', -.45], ['arms', 'rz', 1.2]], s: [['arms', 'rx', -2], ['body', 'sy', .3]], burst: ['#cdf0ff', '#4a8a6a']
  })
]);

const poles = c => [[c, .14, .42, .14, -.18, .1, 0], [c, .14, .42, .14, .18, .1, 0], [c, .5, .14, .14, 0, .34, 0], ['#e8ecf4', .14, .14, .14, -.18, -.18, 0], ['#e8ecf4', .14, .14, .14, .18, -.18, 0]];
const lodestone = kit('Polarity', 'Roll through the pulse; Roll to unstick from magnets', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 4.5], wind: .9, use: ['ring', 'pull'], status: 'magnet', dmg: 6, p: { r: 4.6, inner: .6, life: .6, dist: 2.5 } }, {
    sfx: [900, 150, 'sine'], w: [{ at: 'over', h: .35, grow: true, m: poles('#e0303a') }, { at: 'circle', self: true, inward: true, n: 10, r: 4.4, h: .3, m: [['#ff5a6e', .1, .1, .34]] }],
    f: { at: 'wave', n: 14, h: .4, m: [['#ff5a6e', .24, .12, .24]] },
    c: [['arms', 'rz', 1.4], ['body', 's', -.15]], s: [['body', 's', .25], ['arms', 'rz', -.4]],
    hosted: (A, m) => { for (const o of A.mobs()) if (o !== m && !o.dead && !o.d?.still) { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d > 1.6 && d < 5) A.moveMob(o, o.x + (m.x - o.x) / d * 1.5, o.z + (m.z - o.z) / d * 1.5); } }
  }),
  move({ on: 'cd', cd: 9, first: 6, range: [0, 3.5], wind: .9, use: ['ring', 'push'], dmg: 9, p: { r: 4, inner: .6, life: .5, dist: 2.5, color: '#3a7ae8' } }, {
    sfx: [150, 900, 'sine'], w: { at: 'over', h: .35, grow: true, spin: 10, m: poles('#3a7ae8') },
    f: { at: 'wave', n: 14, h: .4, m: [['#7ef9ff', .24, .12, .24]] },
    c: [['body', 's', .2], ['arms', 'rz', .3]], s: [['body', 's', -.2], ['arms', 'rz', 1.6]]
  })
]);

const horn = [['#4a2a5a', .16, .5, .16, 0, .1, 0], [BONE, .12, .16, .4, 0, .38, .14], [BONE, .1, .1, .1, 0, .5, .34]];
const beetle = kit('Horn Flip', 'It lands belly up after flipping you: hit it then', [
  move({ on: 'cd', cd: 9, first: 2, range: [0, 2.2], wind: .8, use: ['cone'], status: 'balloon', dmg: 9, p: { r: 2.3, arc: .8 } }, {
    sfx: [260, 130, 'square'], w: { at: 'front', d: .9, h: .3, grow: true, m: horn },
    f: { at: 'front', d: 1.2, h: 1.4, m: [...horn, [WHITE, .9, .05, .05, 0, .2, 0], [WHITE, .7, .05, .05, 0, -.1, 0]] },
    c: [['head', 'rx', .8], ['body', 'rx', .25]], s: [['head', 'rx', -.9], ['body', 'rx', -.6]],
    fired: (A, ev, m) => {
      if (!m) return;
      let left = 2, age = 0;
      watch(A, m, 'belly', (o, dt) => { age += dt; if (age < .3) return true; const st = o.rig.cueState; st.cue = { ops: [['root', 'rz', 3.14], ['root', 'py', .9], ['legs', 'rx', .9, 22]], k: 1, age: 0, hold: .2 }; return (left -= dt) > 0; });
    },
    hosted: (A, m) => { m.stun = Math.max(m.stun ?? 0, 2); }
  })
]);

/* ====================================================================================================================
   the five crawl bosses (9b). The old bottomless one belongs to finale.js.
   ==================================================================================================================== */
const gloopShot = [['#4ade6a', .5, .44, .5], ['#e8fff0', .16, .16, .16, -.14, .16, .2], ['#3fbf5c', .6, .16, .6]];
const slimeking = kit('Royal Digestion', 'Swallowed? Mash: that is you punching his core', [
  move({ on: 'cd', cd: 13, first: 5, range: [0, 9], wind: 1.2, use: ['leap', 'swallow'], status: 'swallow', dmg: 12, p: { r: 2.2, time: .8 } }, {
    sfx: [70, 300, 'sine'], w: [{ at: 'target', h: .1, grow: true, m: [[GOLD, .5, .12, .5], [GOLD, .12, .3, .12, -.2, .2, .2], [GOLD, .12, .3, .12, .2, .2, .2], [GOLD, .12, .3, .12, 0, .2, -.2]] }, { at: 'over', h: -.2, grow: true, bob: 12, m: [['#3fbf5c', 2.2, .3, 1.6, 0, .6, 0], ['#ff8fa3', 1.4, .16, 1, 0, .3, .1], [WHITE, .2, .34, .14, -.7, .36, .7], [WHITE, .2, .34, .14, .7, .36, .7]] }],
    f: { at: 'circle', n: 14, r: 1, fly: 3, h: .3, m: [['#6cf28a', .4, .34, .4]] }, linger: 5,
    c: [['body', 'sy', -.35], ['body', 'sx', .25], ['body', 'sz', .25]], s: [['body', 'sy', .35, 14]], hold: 1.2, burst: ['#6cf28a', WHITE],
    live: (A, ev, m, dt) => {
      freeOnHit(A, ev, 'swallow', 3, null, .002);            // the punching below trickles, and must not count as hits
      if (!A.env.isHost?.()) return;
      const inside = holding(A, 'swallow', 0).length, b = m?.ref ?? m;
      if (inside && b?.hp > 1) b.hp = Math.max(1, b.hp - b.max * .007 * inside * dt);        // goblins punching from inside
    }
  }),
  move({ on: 'cd', cd: 9, first: 9, range: [0, 12], wind: .8, use: ['spread'], status: 'goo', dmg: 8, p: { n: 5, arc: 1.3, speed: 5, len: 9, r: .4 } }, {
    sfx: [300, 150, 'square'], w: { at: 'circle', self: true, n: 10, r: 1.8, spin: 5, h: 1.2, m: gloopShot },
    f: { at: 'shot', m: gloopShot },
    c: [['body', 's', .15, 16]], s: [['body', 'sy', -.2]]
  })
]);

const rib = [['#ff3b4f', .34, .34, .34], ['#ffd23d', .18, .18, .44], [BONE, .8, .1, .1, 0, -.24, 0]];
const colossus = kit('Bone Puzzle', 'Hit him twice to pull your weapon off his glowing rib', [
  move({ on: 'cd', cd: 14, first: 6, range: [0, 3.8], wind: 1.1, use: ['cone', 'grab', 'steal'], status: 'disarm', dmg: 12, p: { r: 4, arc: .8, knock: 6 } }, {
    sfx: [110, 55, 'sawtooth'], w: { at: 'front', n: 2, r: 1.8, d: 2, h: 1.4, inward: true, grow: true, m: [[BONE, .5, .7, .3], [BONE, .14, .14, .6, 0, .3, .2], [BONE, .14, .14, .6, 0, 0, .24], [BONE, .14, .14, .6, 0, -.3, .2]] },
    f: { at: 'front', d: 1.4, h: 2.3, fly: -1.5, m: [[IRON, .14, .14, 1.4], [GOLD, .5, .14, .14, 0, 0, -.4]] },
    c: [['arms', 'rx', -1.6], ['arms', 'rz', .9]], s: [['arms', 'rz', -.5], ['arms', 'rx', -.9]],
    live: (A, ev, m) => {
      freeOnHit(A, ev, 'disarm', 2);                        // by watching his health, so guests can do it too
      if (!struck(ev) || !m || !once(ev, 'rib')) return;
      let beat = 0;
      watch(A, m, 'rib', (o, dt) => {
        if (!mine(A, 'disarm', 0)) return false;
        if ((beat -= dt) <= 0) { beat = .18; const x = o.x + Math.sin(o.face ?? 0) * 1.1, z = o.z + Math.cos(o.face ?? 0) * 1.1; A.emit(x, (o.y ?? 0) + 2.6, z, ['#ff3b4f', '#ffd23d'], { n: 4, speed: 1, life: .45 }); }
        return true;
      });
    },
    fired: (A, ev, m) => { if (!m) return; const g = A.own(ev, new A.THREE.Group()); fill(A, g, rib); g.position.set(m.x + Math.sin(ev.dir) * 1.1, (m.y ?? 0) + 2.6, m.z + Math.cos(ev.dir) * 1.1); }
  }),
  move({ on: 'cd', cd: 11, first: 10, range: [0, 5.5], wind: 1.1, use: ['ring'], status: 'flat', dmg: 12, p: { r: 6, inner: 1.6, life: .8, knock: 7 } }, {
    sfx: [400, 90, 'square'], w: { at: 'circle', self: true, n: 6, r: 2.6, spin: -7, h: 1.2, m: [[BONE, .3, .3, 1], [BONE, .5, .5, .26, 0, 0, .56]] },
    f: { at: 'wave', n: 18, h: .5, m: [[BONE, .3, .3, .6], [BONE, .44, .44, .16, 0, 0, .34]] },
    c: [['body', 'ry', -1.4], ['arms', 'rz', 1.2]], s: [['body', 'ry', 6.283], ['arms', 'rz', 1.4]], hold: .9, linger: .8
  })
]);

const BREATH = .85;                                    // half angle: wider than the ice walls, so their shade matters
const iceTip = [['#cdf0ff', .5, 1.1, .5, 0, 1.5, 0, .8], [WHITE, .2, .6, .2, .14, 2.2, 0], ['#8fd4ff', .34, .5, .34, -.3, 1.4, .1, .8]];
const iceChunk = [['#a9dcff', .8, .6, .8, 0, -.1, 0], [WHITE, .3, .9, .3, 0, .1, 0], [WHITE, .9, .2, .2, 0, -.1, 0]];
const wyrm = kit('Deep Freeze', 'Get behind an ice wall before the breath comes', [
  move({ on: 'cd', cd: 12, first: 5, range: [0, 9], wind: 1.1, use: ['wall'], status: 'ice', dmg: 10, p: { dist: 3.5, n: 4, life: 4, knock: 4 } }, {
    sfx: [1800, 300, 'sine'], w: { at: 'front', d: 1.5, h: 2, grow: true, bob: 20, m: [['#cdf0ff', .7, .7, .7, 0, 0, 0, .8], [WHITE, .3, .3, 1]] },
    c: [['head', 'sx', .3], ['head', 'sy', .3], ['head', 'sz', .3]], s: [['head', 's', .25, 30]], hold: 1.8,
    fired: (A, ev) => {
      ev.done.add('hit');                                     // the walls themselves only push
      ev.data.broken = -1e9;                                  // cover, not a target: two sword swings must not cancel the breath
      for (const z of ev.zones ?? []) if (z.g) fill(A, z.g, iceTip);
      const g = A.own(ev, new A.THREE.Group()); g.position.set(ev.x, A.heightAt(ev.x, ev.z) + .12, ev.z); g.rotation.y = ev.dir;
      A.wyrmFan ??= new A.THREE.CircleGeometry(1, 24, -Math.PI / 2 - BREATH, BREATH * 2);
      A.flatMesh(g, A.wyrmFan, '#f4f4ff', .28, 9.5, 0, 0, 0);
      ev.data.fan = g; ev.data.full = A.flatMesh(g, A.wyrmFan, '#8fd4ff', .45, .1, 0, .02, 0);
      A.tone(500, 1600, 1.2, 'sine', .08);
    },
    live: (A, ev) => {
      const t = ev.t - ev.wind;
      if (!ev.data.fan) return;
      if (t < 1.3) { ev.data.full.scale.setScalar(Math.max(.1, 9.5 * t / 1.3)); return; }
      if (once(ev, 'breathe')) {
        A.tone(2200, 120, .6, 'sawtooth', .13);
        for (let i = 0; i < 40; i++) { const a = ev.dir + (i % 9 - 4) * BREATH / 4, d = 1 + i % 8; A.emit(ev.x + Math.sin(a) * d, A.heightAt(ev.x, ev.z) + 1, ev.z + Math.cos(a) * d, ['#cdf0ff', WHITE], { n: 3, speed: 2, life: .5 }); }
        if (A.inCone(ev.x, ev.z, ev.dir, 9.5, BREATH) && !sheltered(A, ev.x, ev.z, A.me.x, A.me.z)) A.hit(ev, { key: 'breath' });
      }
      if (t > 1.6) ev.data.fan.visible = false;
    }
  }),
  move({ on: 'cd', cd: 9, first: 9, range: [0, 14], wind: 1, use: ['spread'], status: 'butter', dmg: 11, p: { n: 3, arc: .55, speed: 9, len: 14, r: .6 } }, {
    sfx: [250, 1000, 'square'], w: { at: 'circle', self: true, n: 6, r: 2, spin: 6, h: 2, grow: true, m: iceChunk },
    f: { at: 'shot', m: iceChunk },
    live: (A, ev) => {
      for (const g of ev.shots ?? []) { g.rotation.z = 0; g.position.y -= .3; if (g.visible && Math.random() < .3) A.emit(g.position.x, g.position.y, g.position.z, [WHITE, '#a9dcff'], { n: 1, speed: .3, life: .8 }); }
    },
    c: [['head', 'sy', -.25]], s: [['head', 'sy', .3]]
  })
]);

const fist = [['#3a2a30', 1.3, 1.1, 1.1], ['#ff6a1f', 1.34, .14, 1.14, 0, .14, 0], ['#ffd23d', .24, .24, .24, 0, .62, .4], ['#3a2a30', .3, .5, .5, .7, .1, .2], ['#ff6a1f', .5, .5, 1, 0, 0, -1]];
const seam = [['#3a2a30', 1, 1, .7, 0, 1.3, 0], ['#ff6a1f', 1.02, .12, .72, 0, 1.2, 0], ['#ffd23d', .24, .6, .24, 0, 2, 0]];
const titan = kit('Magma Belly', 'Held in his fist? Mash, or friends hit him three times', [
  move({ on: 'cd', cd: 13, first: 6, range: [0, 8], wind: 1.2, use: ['lane', 'grab', 'carry'], status: 'carry+burn', dmg: 12, p: { len: 8.5, width: 1.6, knock: 0 } }, {
    sfx: [50, 180, 'sawtooth'], w: [{ at: 'front', d: 1.2, h: 2, grow: true, bob: 30, m: fist }, { at: 'lane', n: 8, h: .15, m: [['#ff6a1f', 1.2, .08, .2]] }],
    f: { at: 'lane', n: 6, h: 1.1, m: fist },
    live: (A, ev) => freeOnHit(A, ev, 'carry', 3),
    c: [['body', 'ry', -.9], ['body', 'rx', -.3]], s: [['body', 'ry', .7], ['body', 'rx', .5]], burst: ['#ff6a1f', '#ffd23d']
  }),
  move({ on: 'cd', cd: 11, first: 10, range: [0, 9], wind: 1.2, use: ['wall'], dmg: 10, p: { dist: 3.5, n: 6, life: 4, knock: 9 } }, {
    sfx: [40, 90, 'square'], w: { at: 'front', n: 6, r: 2.7, d: 3.5, h: .1, grow: true, bob: 28, m: [['#ff6a1f', .9, .1, .24], ['#ffd23d', .4, .2, .14]] },
    f: { at: 'zone', m: seam },
    c: [['body', 'rx', -.45], ['body', 'py', .4]], s: [['body', 'rx', .6], ['body', 'py', -.3]], burst: ['#ff6a1f', '#3a2a30']
  })
]);

const gate = c => [[c, .14, 1.5, .14, -.55, .75, 0], [c, .14, 1.5, .14, .55, .75, 0], [c, 1.24, .14, .14, 0, 1.5, 0], [c, .96, 1.34, .04, 0, .74, 0, .35], [WHITE, .12, .12, .1, 0, .75, 0]];
const GATES = ['#b06bff', '#ff3bd4'];
const voidking = kit('Pocket Universe', 'Roll as the void pulls; portals pair by colour', [
  move({ on: 'cd', cd: 15, first: 7, range: [0, 6], wind: 1.2, use: ['burst', 'steal'], status: 'upside+hatless', dmg: 8, p: { at: 'self', r: 5.5, knock: 0 } }, {
    sfx: [1500, 80, 'sine'], w: { at: 'circle', self: true, inward: true, n: 14, r: 5.5, spin: 2.5, h: 1, m: [['#b06bff', .24, .24, .24], ['#ff3bd4', .08, .5, .08]] },
    f: { at: 'circle', self: true, n: 10, r: 2, fly: 6, spin: 4, h: 1.2, m: hat }, linger: .8,
    c: [['body', 'py', .9], ['arms', 'rz', .6], ['head', 'rx', -.5]], s: [['body', 'ry', 6.283], ['body', 'py', .4]], hold: .8, burst: ['#b06bff', '#ff3bd4'],
    live: (A, ev, m, dt) => {
      freeOnHit(A, ev, 'hatless', 1); freeOnHit(A, ev, 'upside', 3);
      if (ev.t - ev.wind < .06 || !once(ev, 'traded')) return;
      // everyone inside steps one goblin along; alone, you trade sides with him
      const me = A.me;
      if (me.dead > 0 || me.dodgeT > 0 || me.ghost > 0 || Math.hypot(me.x - ev.x, me.z - ev.z) > 5.8) return;
      const ring = A.party().filter(q => q.alive !== false && Math.hypot(q.x - ev.x, q.z - ev.z) < 5.8).map(q => ({ id: hashPeer(q.peer ?? A.env.myPeer?.()), x: q.x, z: q.z })).sort((a, b) => a.id < b.id ? -1 : 1);
      const at = ring.findIndex(q => q.id === hashPeer(A.env.myPeer?.() ?? A.party()[0]?.peer ?? 'me'));
      const to = ring.length > 1 && at >= 0 ? ring[(at + 1) % ring.length] : { x: ev.x * 2 - me.x, z: ev.z * 2 - me.z };
      A.emit(me.x, (me.y ?? 0) + .8, me.z, ['#b06bff', WHITE], { n: 16, speed: 4 });
      A.placeMe(to.x, to.z);
    }
  }),
  move({ on: 'cd', cd: 11, first: 11, range: [0, 14], wind: .9, use: ['none'], p: { color: '#b06bff' } }, {
    sfx: [200, 1400, 'triangle'], w: { at: 'circle', self: true, n: 4, r: 4, h: .1, grow: true, m: [['#b06bff', .9, .06, .2], ['#ff3bd4', .2, .06, .9]] },
    linger: 6,
    c: [['arms', 'rz', 1.2], ['body', 'ry', -.8]], s: [['body', 'ry', .9]],
    fired: (A, ev) => {
      ev.data.gates = [0, 1, 2, 3].map(i => { const g = A.own(ev, new A.THREE.Group()); fill(A, g, gate(GATES[i % 2])); return g; });
      ev.data.cool = .8;
    },
    live: (A, ev, m, dt) => {
      const t = ev.t - ev.wind, gates = ev.data.gates;
      if (!gates) return;
      gates.forEach((g, i) => {
        const a = i * Math.PI / 2 + t * .5, x = ev.x + Math.sin(a) * 4, z = ev.z + Math.cos(a) * 4;
        g.position.set(x, A.heightAt(x, z), z); g.rotation.y = a; g.visible = A.footing(x, z);
      });
      if ((ev.data.cool -= dt) > 0 || A.me.dead > 0 || A.me.dodgeT > 0) return;
      const i = gates.findIndex(g => g.visible && Math.hypot(g.position.x - A.me.x, g.position.z - A.me.z) < .7);
      if (i < 0) return;
      const out = gates[(i + 2) % 4];                         // same colour, far side
      if (!out.visible || !A.placeMe(out.position.x, out.position.z)) return;
      ev.data.cool = 1.4;
      A.tone(300, 1800, .18, 'sine', .11);
      A.emit(A.me.x, (A.me.y ?? 0) + .8, A.me.z, [GATES[i % 2], WHITE], { n: 18, speed: 4 });
    }
  })
]);

export const ABILITIES_A = {
  slime, skeleton, bat, archer, boar, mage, knight, spider, wisp, necro, brute, nest, cage, mole,
  orc, troll, gnoll, sapper, minotaur, cyclops, centaur, satyr, harpy, werewolf, ogre, bandit, hobgoblin, croaker, ratkin, yeti, digger, tengu, lizardfolk, butcher,
  bonehound, gargoyle, wraith, banshee, lich, vampire, mummy, scarecrow, mimic, armor, imp, djinn, poppet, diver, dullahan, waxwick, lantern, totem,
  drake, griffin, basilisk, hydra, treant, dryad, sporecap, flamekin, tidekin, cragback, stormkin, rimeguard, sandworm, gazer, scorpion, toad, moth, lurker, lodestone, beetle
};

export const BOSS_KITS = {
  'boss:slimeking': slimeking, 'boss:colossus': colossus, 'boss:wyrm': wyrm, 'boss:titan': titan, 'boss:voidking': voidking
};
