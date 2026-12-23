// Signature abilities for the extra creatures of places 1 to 18 (critters_c.js and critters_d.js): CONTRACT3 COMBAT 9d.
// Each entry: the move the engine runs (primitives from PRIMS), its own wind-up prop and voice (tell), its own effect
// (boom), a pose cue on the creature's rig, and, where the primitives cannot say it, hooks. Imports nothing.

const TAU = Math.PI * 2, PI = Math.PI;
const sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, hyp = Math.hypot;
const clamp = (v, a, b) => max(a, min(b, v));
const reborn = new WeakSet();                                  // candles and cheeses that already came back once

/* ---------- small helpers ---------- */
const mine = (A, ev, key) => Object.values(A.S.current()).some(h => h && h.key === key && h.src === ev.mob);
const linger = (ev, secs) => { ev.end = max(ev.end, ev.wind + secs); };            // keep the event ticking after it fires
const since = ev => ev.t - ev.wind;
const alive = m => !!m && !m.dead && !(m.hp <= 0);
const toMe = (A, x, z) => hyp(A.me.x - x, A.me.z - z);
const voice = (A, v, delay) => v && A.tone(v[0], v[1], v[2], v[3] ?? 'square', v[4] ?? .07, delay);
const audible = (A, ev) => toMe(A, ev.x, ev.z) < 14;
function speedNow(A, ev, dt) {                                 // my own speed, measured by this event
  const d = ev.data, v = d.px === undefined || !dt ? 0 : hyp(A.me.x - d.px, A.me.z - d.pz) / dt;
  d.px = A.me.x; d.pz = A.me.z;
  return v;
}
function swung(A, ev) {                                        // true on the frame my goblin starts a swing
  const now = A.me.attackT >= 0 || A.me.castT >= 0, was = ev.data.swinging;
  ev.data.swinging = now;
  return now && !was;
}
const mateSwings = (A, r) => A.party().slice(1).some(q => q.busy && toMe(A, q.x, q.z) < r);
function mobHurt(A, ev, frac = .08) {                          // has the monster lost that share of its health since it got me?
  const m = A.mob(ev.mob);
  if (!m) return false;
  ev.data.hp0 ??= m.hp;
  return ev.data.hp0 - m.hp >= (m.max || 1) * frac || (m.stun > .4);
}
function has(A, q, i, key, src) {                              // does goblin i of the party carry this status from that mob?
  const list = i === 0 ? Object.values(A.S.current()).filter(Boolean) : A.S.read(q.zs ?? (typeof q.z === 'string' ? q.z : ''));
  return list.some(s => s.key === key && s.src === src);
}
const victim = (A, ev, key) => A.party().find((q, i) => has(A, q, i, key, ev.mob));
const inhale = (A, x, z, from, to, pace, dt) => {              // a gentle pull, weaker than walking, during a wind-up
  const dx = x - A.me.x, dz = z - A.me.z, d = hyp(dx, dz);
  if (A.me.dodgeT > 0 || A.me.dead > 0 || d < from || d > to) return;
  A.moveMe(dx / d * pace * dt, dz / d * pace * dt);
};
const orbit = (A, x, z, pace, dt) => {                         // swing my goblin round a point, never off safe ground
  const dx = A.me.x - x, dz = A.me.z - z, d = hyp(dx, dz) || 1, a = Math.atan2(dx, dz) + pace * dt / d;
  A.moveMe(x + sin(a) * d - A.me.x, z + cos(a) * d - A.me.z);
};
const unmark = (A, ev) => { for (const w of ev.warns) if (A.env.unwarn) A.env.unwarn(w); else w.t = w.time; ev.warns.length = 0; };
function remark(A, ev, list) {                                 // replace the engine's floor marks with our own
  unmark(A, ev);
  for (const o of list) { const w = A.warn({ color: ev.color, knock: 0, time: max(.1, ev.wind - ev.t), ...o }); if (w) ev.warns.push(w); }
}
const spawnCopy = (A, type, x, z) => {                         // host: one small copy that never copies itself again
  if (A.mobs().filter(alive).length >= A.TUNE.mobCap) return null;
  if (!A.footing(x, z)) return null;
  const o = A.env.spawn?.(type, x, z, { small: true });
  if (o) { o.awake = true; reborn.add(o); (A.reborn ??= new Set()).add(o.id); }
  return o;
};
function isCopy(A, ev, m) {                                    // host decides and tells guests through the event's target field
  if (A.env.isHost?.() && (m ? m.small || reborn.has(m) : A.reborn?.has(ev.mob))) ev.tgt = '-';
  return ev.tgt === '-' || !!m?.small;
}

/* ---------- props: boxes are [color, w, h, d, x, y, z] ---------- */
function prop(A, ev, boxes, x, y, z) {
  const g = A.own(ev, new A.THREE.Group());
  for (const b of boxes) A.box(g, ...b);
  g.position.set(x, y, z);
  return g;
}
const around = (n, r, y, color, w, h, d) => Array.from({ length: n }, (_, k) => [color, w, h, d, sin(k / n * TAU) * r, y, cos(k / n * TAU) * r]);
const stack = (n, dy, color, w, h, d, y = 0, dx = 0) => Array.from({ length: n }, (_, k) => [color, w, h, d, dx * (k % 2 ? 1 : -1), y + k * dy, 0]);
const PIPS = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] };

/* ---------- pose cues: applied after the rig's own pose, so rigs stay as they are ---------- */
const SLOT = r => [r.position.x, r.position.y, r.position.z, r.rotation.x, r.rotation.y, r.rotation.z, r.scale.x, r.scale.y, r.scale.z];
const put = (r, v) => { r.position.set(v[0], v[1], v[2]); r.rotation.x = v[3]; r.rotation.y = v[4]; r.rotation.z = v[5]; r.scale.set(v[6], v[7], v[8]); };
function cue(A, ev, m, pose, drive) {
  const rig = m?.rig;
  if (!rig?.pose || !rig.root) return null;
  let c = rig.cue;
  if (!c) {
    c = rig.cue = { ttl: 0, was: null, left: null, hist: null };
    const base = rig.pose;
    rig.pose = (mm, t) => {
      const r = rig.root;
      if (c.left && SLOT(r).every((v, i) => v === c.left[i])) put(r, c.was);     // nobody reset the root: undo our last cue
      c.left = null;
      let as = mm;
      if (c.ttl > 0 && c.drive) { as = Object.create(mm); as.wind = c.s < 0 ? c.k : 0; as.strike = c.s < 0 ? 0 : max(0, 1 - c.s * 3); }
      base(as, t);
      if (c.hist) { c.hist.push([t, mm.x, mm.z, mm.hp]); while (c.hist.length && c.hist[0][0] < t - 2.6) c.hist.shift(); }
      if (c.ttl <= 0) return;
      c.ttl--;
      c.was = SLOT(r); c.pose(r, c.k, c.s, t, mm); c.left = SLOT(r);
    };
  }
  c.ttl = 3; c.pose = pose; c.drive = drive;
  c.k = clamp(ev.t / ev.wind, 0, 1); c.s = ev.fired ? since(ev) : -1;
  return c;
}
const kick = (s, len = .45) => s >= 0 && s < len ? sin(s / len * PI) : 0;     // the bump that follows the blow
const wound = (k, s) => s < 0 ? k : 0;                                        // grows during the wind-up only
const grow = (r, x, y, z = x) => { r.scale.x *= x; r.scale.y *= y; r.scale.z *= z; };

/* ---------- one move: the art and any hooks folded into show / fire / tick ---------- */
function M(spec) {
  const { art, onShow, onFire, onTick, ...move } = spec;
  const headY = m => (m?.target?.height ?? 1.6 * (m?.scale ?? 1)) + .3;
  move.show = (A, ev, dt) => {
    const m = A.mob(ev.mob), d = ev.data;
    if (!d.begun) {
      d.begun = true;
      if (audible(A, ev)) voice(A, art.sound);
      onShow?.begin?.(A, ev, m);
    }
    cue(A, ev, m, art.pose, move.on === 'hurt');
    if (ev.fired) return;
    const k = clamp(ev.t / ev.wind, 0, 1);
    if (!d.tell && art.tell) d.tell = prop(A, ev, art.tell.boxes, 0, 0, 0);
    if (d.tell) {
      const at = art.tell.at ?? 'head', x = at === 'spot' ? ev.x2 : at === 'self' ? ev.x : m?.x ?? ev.x, z = at === 'spot' ? ev.z2 : at === 'self' ? ev.z : m?.z ?? ev.z;
      const front = at === 'front' ? .7 : 0, y = A.heightAt(x, z) + (art.tell.y ?? (at === 'head' ? headY(m) : .7));
      d.tell.position.set(x + sin(ev.dir) * front, y, z + cos(ev.dir) * front);
      d.tell.rotation.set(0, ev.dir, 0); d.tell.scale.setScalar(.45 + .55 * k);
      art.tell.move?.(d.tell, k, ev.t);
    }
    onShow?.(A, ev, dt, m, k);
  };
  move.fire = (A, ev) => {
    const m = A.mob(ev.mob), d = ev.data;
    d.tell = null;                                             // the engine cleared the wind-up meshes
    const moved = ev.use.some(u => u === 'leap' || u === 'burrow' || u === 'blink' || u === 'vanish' || u === 'trap');
    const x = moved ? ev.x2 : m?.x ?? ev.x, z = moved ? ev.z2 : m?.z ?? ev.z, y = A.heightAt(x, z);
    d.bx = x; d.bz = z; d.by = y; d.hp0 = m?.hp;
    A.emit(x, y + .8, z, art.hue, { n: art.n ?? 22, speed: art.speed ?? 4, up: art.up ?? 2, g: art.g ?? 8 });
    voice(A, art.boom);
    const travel = ev.use.find(u => u === 'leap' || u === 'burrow' || u === 'vanish');
    if (travel) {
      const w = A.warn({ x: ev.x2, z: ev.z2, r: A.val(ev, travel, 'r'), color: ev.color, knock: 0, time: A.val(ev, travel, travel === 'vanish' ? 'life' : 'time') });
      if (w) ev.warns.push(w);
    }
    if (art.after) { d.after = prop(A, ev, art.after.boxes, x, y + (art.after.y ?? .1), z); d.after.rotation.y = ev.dir; linger(ev, max(.6, art.after.life ?? .6)); }
    onFire?.(A, ev, m);
  };
  move.tick = (A, ev, dt) => {
    const d = ev.data, s = since(ev);
    if (d.after) {
      const life = art.after.life ?? .6;
      if (s > life) d.after.visible = false; else art.after.move?.(d.after, s / life, s);
    }
    onTick?.(A, ev, dt, s, A.mob(ev.mob));
  };
  return move;
}
const C = (name, tip, ...moves) => ({ name, tip, basic: true, moves });

/* ================= critters_c: places 1 to 9 ================= */
const sheepBoxes = [['#fbf8ff', .5, .36, .56, 0, 0, 0], ['#46305c', .26, .26, .2, 0, .06, .36], ['#ffbe3a', .08, .12, .08, -.18, .18, .3], ['#ffbe3a', .08, .12, .08, .18, .18, .3]];
const tallies = [-1.5, -.5, .5, 1.5].map(k => ['#fff070', .07, .34, .07, k * .17, 0, 0]);

const SLEEPER = {
  'sleeper:sheep': C('Count Me', 'Three sheep close by puts you out. Break the flock',
    M({ on: 'cd', cd: 10, first: 4, range: [0, 8], wind: .9, use: ['summon'], dmg: 0, p: { n: 1, color: '#c8d4ff' },
      art: { hue: ['#fbf8ff', '#c8d4ff'], sound: [520, 360, .3, 'triangle'], boom: [660, 880, .15, 'triangle'],
        tell: { boxes: sheepBoxes, move: (g, k, t) => { g.position.y += abs(sin(t * 9)) * .35; } },
        pose: (r, k, s) => { r.position.y += abs(sin(k * PI * 3)) * .3 * wound(1, s) + kick(s) * .4; } } }),
    M({ on: 'aura', cd: 5.6, first: 2, range: [0, 3.5], wind: .9, use: ['field'], dmg: 0, p: { r: 2.4, life: 5, dwell: 1e9, color: '#c8d4ff' },
      art: { hue: ['#fff070', '#ffffff'], sound: [440, 330, .5, 'sine'], boom: [330, 300, .2, 'sine'], n: 6,
        tell: { boxes: tallies },
        pose: (r, k, s, t) => { r.rotation.z += sin(t * 3) * .08; } },
      onTick: (A, ev, dt, s, m) => {
        if (!alive(m)) return;
        const near = A.mobs().filter(o => o.type === m.type && alive(o) && toMe(A, o.x, o.z) < 2.8).length, d = ev.data;
        d.count = near >= 3 && A.me.dodgeT <= 0 && toMe(A, m.x, m.z) < 2.8 ? (d.count ?? 0) + dt : 0;
        const n = Math.floor((d.count ?? 0) / .66) + (d.count > 0 ? 1 : 0);
        if (n > (d.said ?? 0) && n <= 3) { A.floatText(A.me.x, (A.me.y ?? 0) + 2.1, A.me.z, n + ' sheep...', '#c8d4ff'); A.tone(500 - n * 70, 400 - n * 70, .2, 'sine', .08); }
        d.said = n;
        if (d.count >= 2) A.hit(ev, { status: 'sleep' });
      } })),

  'sleeper:walker': C('Wrong Bed', 'Mash free, or hit him to wake him. Do not doze off',
    M({ on: 'cd', cd: 10, first: 3, range: [0, 1.8], wind: 1, use: ['grab', 'carry', 'flee'], status: 'carry+sleep', dur: 2.4, dmg: 6, p: { r: 1.7, life: 1.2 },
      art: { hue: ['#d8e4ff', '#ffffff'], sound: [260, 180, .7, 'sine'], boom: [200, 420, .2, 'triangle'],
        tell: { boxes: [['#ffffff', .46, .12, .3, 0, 0, 0], ['#5a7ae0', .46, .06, .2, 0, .08, -.06], ['#fff6a8', .14, .14, .06, .36, .2, 0], ['#fff6a8', .1, .1, .06, .52, .36, 0]] },
        after: { life: .5, boxes: [['#d8e4ff', .9, .06, .9, 0, 0, 0]], move: (g, k) => g.scale.setScalar(1 + k) },
        pose: (r, k, s, t) => { r.rotation.z += sin(t * 2.4) * .2; r.rotation.x += s < 0 ? -.3 * k : .2; } },
      onFire: (A, ev) => linger(ev, 9),
      onTick: (A, ev, dt) => {
        const d = ev.data, hold = A.S.current().hold;
        if (hold?.key === 'sleep' && hold.src === ev.mob && (d.nap = (d.nap ?? 0) + dt) > 1.4) A.S.clear('sleep');   // a short nap, not a second lock
        if (hold?.key === 'carry' && hold.src === ev.mob) { d.had = true; d.left = hold.left; if (mobHurt(A, ev, .08)) d.woke = true; return; }
        if (!d.had) return;
        d.had = false;
        if (d.left > .08) d.woke = true;                          // got out early (mashed free): no nap
        if (d.woke && mine(A, ev, 'sleep')) { A.S.clear('sleep'); A.floatText(A.me.x, (A.me.y ?? 0) + 2.1, A.me.z, 'He woke up!', '#d8e4ff'); }
      } })),

  'sleeper:bubble': C('Snore Bubble', 'Roll clear of the pop. Swing or Roll to burst out',
    M({ on: 'death', wind: .9, use: ['cloud'], status: 'balloon', dmg: 6, p: { r: 1.7, life: 1.6, color: '#8ad8ff' },
      art: { hue: ['#ffffff', '#8ad8ff', '#d8a8ff'], sound: [240, 900, .8, 'sine'], boom: [900, 120, .18, 'sine', .14], n: 30, speed: 6,
        tell: { at: 'self', y: 1, boxes: [['#8ad8ff', .9, .6, .6, 0, 0, 0, .4], ['#d8a8ff', .6, .9, .6, 0, 0, 0, .3], ['#ffffff', .14, .14, .05, -.2, .25, .35]], move: (g, k, t) => { g.scale.setScalar(.6 + k * 1.3 + sin(t * 22) * .05 * k); } },
        after: { life: .5, y: 1, boxes: around(10, .5, 0, '#bfe8ff', .18, .18, .18), move: (g, k) => g.scale.setScalar(1 + k * 3) },
        pose: (r, k) => grow(r, 1 + k * .2, 1 + k * .2) },
      onFire: (A, ev) => linger(ev, 5),
      onTick: (A, ev, dt, s) => {
        if (s > 1.6) for (const z of ev.zones ?? []) { z.x = 1e6; if (z.g) z.g.visible = false; }    // the cloud is gone
        const first = swung(A, ev);
        if (first && s > .4 && mine(A, ev, 'balloon')) A.S.clear('balloon');
      } }))
};

const BIRTHDAY = {
  'birthday:candle': C('Relight', 'Hit the smoking stub twice or it relights',
    M({ on: 'death', wind: 1.9, use: ['none'], dmg: 0, p: { color: '#ffb02e' },
      art: { hue: ['#ffd23d', '#ff6a1f'], sound: [1200, 300, .5, 'sawtooth', .05], boom: [220, 880, .45, 'triangle', .08], up: 4,
        tell: { at: 'self', y: .15, boxes: [['#fffaf0', .34, .24, .34, 0, 0, 0], ['#17121f', .05, .14, .05, 0, .18, 0], ['#8a8a96', .12, .12, .12, .05, .36, 0, .7], ['#c8c8d0', .16, .16, .16, -.06, .6, 0, .5]],
          move: (g, k, t) => { g.scale.set(1, 1 + sin(t * 8) * .06, 1); g.children[2].position.x = sin(t * 3) * .12; g.children[3].position.x = -sin(t * 2.4) * .18; if (k > .6) g.children[1].scale.x = .05 + (k - .6) * .5; } },
        pose: () => {} },
      onShow: Object.assign((A, ev) => {                         // two swings beside the stub snuff it
        const d = ev.data, list = A.party();
        d.was ??= new Set();
        list.forEach((q, i) => {
          const busy = i === 0 ? A.me.attackT >= 0 || A.me.castT >= 0 : !!q.busy, key = i === 0 ? 'me' : q.peer;
          if (busy && !d.was.has(key) && ev.t > .35 && hyp((i === 0 ? A.me.x : q.x) - ev.x, (i === 0 ? A.me.z : q.z) - ev.z) < 1.9) {
            d.blows = (d.blows ?? 0) + 1; A.tone(500, 200, .08, 'square', .08); A.emit(ev.x, A.heightAt(ev.x, ev.z) + .5, ev.z, ['#c8c8d0'], { n: 6, speed: 2 });
          }
          if (busy) d.was.add(key); else d.was.delete(key);
        });
        if (d.blows >= 2 && d.tell) d.tell.visible = false;
      }, { begin: (A, ev, m) => { ev.data.small = isCopy(A, ev, m); if (ev.data.small) unmark(A, ev); } }),
      onFire: (A, ev) => { if (A.env.isHost?.() && !(ev.data.blows >= 2) && !ev.data.small) spawnCopy(A, 'birthday:candle', ev.x, ev.z); } }),
    M({ on: 'aura', cd: 4.5, first: 2, range: [0, 2.2], wind: .6, use: ['field'], status: 'burn', dmg: 6, p: { r: 1.2, life: 2.6, dwell: .25, color: '#ff6a1f' },
      art: { hue: ['#ff6a1f', '#fff2a0'], sound: [200, 520, .3, 'sawtooth', .05], boom: [520, 260, .2, 'sawtooth', .06],
        tell: { boxes: [['#ff6a1f', .2, .42, .2, 0, 0, 0], ['#fff2a0', .1, .22, .22, 0, -.04, .02]], move: (g, k, t) => { g.scale.y = 1 + sin(t * 31) * .2; } },
        pose: (r, k, s, t) => { grow(r, 1 + wound(k, s) * .15, 1 - wound(k, s) * .15); r.rotation.z += sin(t * 17) * .05; } } })),

  'birthday:blowout': C('Party Horn', 'Step off the lane. Hit him to chop the tongue',
    M({ on: 'cd', cd: 8, first: 2.5, range: [0, 5.5], wind: .9, use: ['lane', 'pull'], status: 'goo', dmg: 7, p: { len: 5.5, width: 1, dist: 3, color: '#ff4a8a' },
      art: { hue: ['#ff4a8a', '#ffd23d', '#5ad8ff', '#8aff8a'], sound: [330, 620, .7, 'sawtooth'], boom: [620, 260, .4, 'sawtooth', .09],
        tell: { at: 'front', y: 1.1, boxes: around(8, .26, 0, '#ff4a8a', .16, .16, .16), move: (g, k, t) => { g.rotation.z = -t * (4 + k * 10); } },
        pose: (r, k, s) => { r.rotation.x += s < 0 ? -.35 * k : .3 * kick(s, .6); grow(r, 1 + wound(k, s) * .2, 1); } },
      onFire: (A, ev) => {                                      // the paper tongue unrolls down the lane
        const g = prop(A, ev, Array.from({ length: 11 }, (_, i) => [i % 2 ? '#ffffff' : '#ff4a8a', .34 - i * .012, .08, .52, 0, 0, i * .5 + .3]), ev.x, A.heightAt(ev.x, ev.z) + .7, ev.z);
        g.rotation.y = ev.dir; ev.data.tongue = g; linger(ev, 2.6);
      },
      onTick: (A, ev, dt, s) => {
        const g = ev.data.tongue;
        if (g) g.scale.z = mine(A, ev, 'goo') ? clamp(toMe(A, ev.x, ev.z) / 5.5, .15, 1) : clamp(1 - (s - .3) * 3, .001, 1);
        if (mine(A, ev, 'goo') && mobHurt(A, ev, .08)) { A.S.clear('goo'); A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, 'Snip!', '#ffffff'); }
      } })),

  'birthday:balloon': C('Twist Animal', 'Roll the pounce. A mate\'s swing pops you back',
    M({ on: 'cd', cd: 8, first: 2, range: [0, 4.5], wind: .8, use: ['leap', 'grab'], status: 'balloon', dmg: 8, p: { r: 1.1, color: '#ff3a6a' },
      art: { hue: ['#ff3a6a', '#3ad0c0', '#ffb02e'], sound: [900, 1500, .5, 'square', .05], boom: [1500, 500, .2, 'square', .08],
        tell: { boxes: [['#ff3a6a', .5, .14, .14, 0, 0, 0], ['#3ad0c0', .14, .5, .14, .18, 0, 0], ['#ffb02e', .14, .14, .5, -.16, .1, 0]], move: (g, k, t) => { g.rotation.set(t * 7, t * 5, 0); } },
        after: { life: .6, y: .8, boxes: around(9, .4, 0, '#ffd23d', .1, .1, .1), move: (g, k) => { g.scale.setScalar(1 + k * 2.5); g.rotation.y = k * 3; } },
        pose: (r, k, s, t) => { r.rotation.y += sin(t * 24) * .5 * wound(k, s); grow(r, 1 - wound(k, s) * .2, 1 + wound(k, s) * .25); } } }))
};

const CLOCK = {
  'clock:cog': C('Gear Caught', 'Leave the lane, or it rolls you round and flat',
    M({ on: 'cd', cd: 8, first: 3, range: [0, 6.5], wind: .9, use: ['charge', 'carry'], status: 'flat', dmg: 11, p: { len: 7, speed: 8, r: .85, color: '#ffd27a' },
      art: { hue: ['#ffd27a', '#c8a060', '#ffffff'], sound: [120, 700, .8, 'sawtooth'], boom: [1500, 300, .3, 'square', .08],
        tell: { at: 'front', y: .9, boxes: around(8, .45, 0, '#d89a3a', .14, .14, .1), move: (g, k, t) => { g.rotation.set(t * (3 + k * 14), g.rotation.y, 0); } },
        pose: (r, k, s, t) => { r.rotation.z += s < 0 ? sin(t * 40) * .1 * k : (s < 1 ? s * TAU * 2 : 0); } },
      onTick: (A, ev, dt, s, m) => {                             // once round its teeth
        if (!ev.done.has('hit') || !m) return;
        ev.data.spun = (ev.data.spun ?? 0) + dt;
        if (ev.data.spun < .55) orbit(A, m.x, m.z, 7, dt);
        linger(ev, 1.6);
      } })),

  'clock:metronome': C('Keep Time', 'Keep moving on the tick. Standing still gets you',
    M({ on: 'cd', cd: 10, first: 2.5, range: [0, 4], wind: 1, use: ['field'], status: 'dance+lag', dur: 1.2, dmg: 5, p: { r: 3, life: 4, dwell: 1e9, color: '#ffd27a' },
      art: { hue: ['#ffcf4a', '#ffffff'], sound: [1400, 1350, .06], boom: [1400, 1350, .06],
        tell: { boxes: [['#d8dce8', .07, .9, .07, 0, .45, 0], ['#ffcf4a', .28, .28, .12, 0, .85, 0]], move: (g, k, t) => { g.rotation.z = sin(t * PI) * .7; } },
        pose: (r, k, s, t) => { const u = s < 0 ? t : s; r.rotation.z += sin(u * PI) * .4; } },
      onFire: (A, ev) => { const g = prop(A, ev, [['#d8dce8', .08, 1.1, .08, 0, .55, 0], ['#ffcf4a', .32, .32, .14, 0, 1, 0]], ev.x, A.heightAt(ev.x, ev.z) + 1.8, ev.z); ev.data.arm = g; },
      onTick: (A, ev, dt, s, m) => {
        const d = ev.data, v = speedNow(A, ev, dt), z = ev.zones?.[0];
        if (d.arm) { d.arm.position.x = m?.x ?? ev.x; d.arm.position.z = m?.z ?? ev.z; d.arm.rotation.z = sin(s * PI) * .9; }
        const beat = Math.floor(s + .1);
        if (!z || beat < 1 || beat === d.beat) return;
        d.beat = beat;
        if (toMe(A, z.x, z.z) < 14) A.tone(beat % 2 ? 1400 : 750, beat % 2 ? 1350 : 700, .07, 'square', .08);
        A.ring(z.x, A.heightAt(z.x, z.z), z.z, '#ffcf4a', z.r, .25);
        if (toMe(A, z.x, z.z) < z.r && v < .4) A.hit(ev);
      } }))
};

const LEVIATHAN = {
  'leviathan:whitecell': C('Antibody', 'Dodge the sticky Y. Wait out its shields',
    M({ on: 'cd', cd: 11, first: 4, range: [0, 9], wind: .9, use: ['shield'], dmg: 0, p: { r: 4, amt: .25, life: 5, color: '#b8d8ff' },
      art: { hue: ['#ffffff', '#b8d8ff'], sound: [260, 520, .6, 'sine'], boom: [520, 780, .3, 'sine', .1],
        tell: { boxes: [['#4aa8ff', .4, .44, .08, 0, 0, 0, .8], ['#ffffff', .1, .3, .1, 0, 0, 0], ['#ffffff', .24, .1, .1, 0, .03, 0]], move: (g, k, t) => { g.rotation.y = t * 6; } },
        after: { life: .5, boxes: around(12, 1, 0, '#bfe0ff', .14, .14, .14), move: (g, k) => { g.scale.set(1 + k * 3, 1, 1 + k * 3); g.position.y += .01; } },
        pose: (r, k, s) => grow(r, 1 + wound(k, s) * .22 + kick(s) * .1, 1 + wound(k, s) * .22) } }),
    M({ on: 'cd', cd: 7, first: 2, range: [0, 6], wind: .8, use: ['shot'], status: 'goo', dmg: 7, p: { speed: 6, len: 7, r: .35, color: '#c8a8ff' },
      art: { hue: ['#c8a8ff', '#ffffff'], sound: [300, 600, .3, 'sine'], boom: [600, 200, .2, 'sine', .1],
        tell: { at: 'front', y: 1, boxes: [['#c8a8ff', .1, .28, .1, 0, -.1, 0], ['#c8a8ff', .1, .24, .1, -.11, .12, 0], ['#c8a8ff', .1, .24, .1, .11, .12, 0]] },
        pose: (r, k, s) => { r.rotation.x += s < 0 ? -.2 * k : .3 * kick(s); } },
      onFire: (A, ev) => { const g = ev.shots?.[0]; if (g) for (const side of [-1, 1]) A.box(g, '#ffffff', .12, .12, .4, side * .24, .1, .25); } })),

  'leviathan:bladder': C('Big Burp', 'Walk out of the cone while it breathes in',
    M({ on: 'cd', cd: 8.5, first: 2.5, range: [0, 3.8], wind: 1.2, use: ['cone', 'push'], status: 'sneeze', dmg: 8, p: { r: 4, arc: .6, dist: 2.5, knock: 4, color: '#c8ff7a' },
      art: { hue: ['#d8ff7a', '#e8ffd0', '#8ab83a'], sound: [110, 340, 1.1, 'sine', .1], boom: [150, 50, .5, 'sawtooth', .13], n: 40, speed: 7, g: 1,
        tell: { at: 'front', y: .9, boxes: around(7, 1.2, 0, '#d8ff9a', .1, .1, .3), move: (g, k, t) => { const u = 1 - (t * 1.6) % 1; g.scale.setScalar(.2 + u); g.rotation.z = t * 3; } },
        after: { life: .6, y: .8, boxes: [['#d8ff7a', .3, .3, .3, 0, 0, .8], ['#d8ff7a', .22, .22, .22, -.4, .2, 1.6], ['#d8ff7a', .26, .26, .26, .4, -.1, 2.3], ['#d8ff7a', .18, .18, .18, 0, .3, 3]], move: (g, k) => { g.scale.setScalar(1 + k * .5); } },
        pose: (r, k, s) => { grow(r, 1 + wound(k, s) * .45 - kick(s) * .2, 1 + wound(k, s) * .35 - kick(s) * .15); r.rotation.x += .3 * kick(s); } },
      onShow: (A, ev, dt, m, k) => {
        const d = A.me, dx = d.x - ev.x, dz = d.z - ev.z, dist = hyp(dx, dz);
        if (k > .2 && dist < 4 && abs(Math.atan2(sin(Math.atan2(dx, dz) - ev.dir), cos(Math.atan2(dx, dz) - ev.dir))) < .6) inhale(A, ev.x, ev.z, 1.1, 4, 1.3, dt);
      } })),

  'leviathan:dinghy': C('Man Overboard', 'Leave the lane. Scooped up? Mash to jump off',
    M({ on: 'cd', cd: 10, first: 3, range: [0, 6.5], wind: 1, use: ['charge', 'carry'], status: 'carry', dur: 3, dmg: 9, p: { len: 7, speed: 7, r: .95, color: '#5ad8ff' },
      art: { hue: ['#5ad8ff', '#ffffff', '#3a8a9a'], sound: [180, 140, .8, 'sawtooth', .1], boom: [300, 90, .4, 'sawtooth', .1], g: 12,
        tell: { boxes: [['#e8e0c8', .44, .3, .04, .2, .2, 0], ['#7a4a28', .06, .6, .06, 0, 0, 0], ['#ffd27a', .12, .12, .12, 0, .38, 0]], move: (g, k, t) => { g.rotation.z = sin(t * 8) * .25; } },
        pose: (r, k, s, t) => { r.rotation.x += s < 0 ? -.3 * k : sin(t * 7) * .15; r.rotation.z += sin(t * 5) * .2; } },
      onTick: (A, ev, dt, s, m) => { if (m && s < 1 && (ev.data.wake = (ev.data.wake ?? 0) - dt) <= 0) { ev.data.wake = .08; A.emit(m.x, A.heightAt(m.x, m.z) + .2, m.z, ['#bfe8ff', '#ffffff'], { n: 6, speed: 2, up: 2 }); } } }))
};

const CATHEDRAL = {
  'cathedral:organ': C('Eight Stops', 'Stand between the three jets. Roll wipes ink',
    M({ on: 'cd', cd: 7.5, first: 2.5, range: [0, 6.5], wind: 1, use: ['spread'], status: 'ink', dmg: 8, p: { n: 3, arc: .45, speed: 6.5, len: 7, r: .3, color: '#3a2a8a' },
      art: { hue: ['#8affea', '#ffd23d', '#ff8ae8'], sound: [196, 196, .9, 'triangle', .1], boom: [392, 392, .4, 'square', .09],
        tell: { boxes: [['#e0b848', .14, .5, .14, -.3, .1, 0], ['#5ab89a', .14, .8, .14, 0, .25, 0], ['#e0b848', .14, .6, .14, .3, .15, 0]], move: (g, k, t) => { g.children.forEach((c, i) => { c.scale.y = [.5, .8, .6][i] * (1 + abs(sin(t * 9 + i * 2)) * .4 * k); }); } },
        after: { life: .6, y: 1.6, boxes: [['#8affea', .16, .12, .06, -.4, 0, 0], ['#ffd23d', .16, .12, .06, 0, .25, 0], ['#ff8ae8', .16, .12, .06, .4, .05, 0]], move: (g, k) => { g.position.y += .02; g.rotation.y += .1; } },
        pose: (r, k, s, t) => { grow(r, 1 + kick(s) * .2, 1 + wound(k, s) * .2 - kick(s) * .2); r.rotation.z += sin(t * 6) * .04; } },
      onFire: (A) => { A.tone(247, 247, .5, 'triangle', .07); A.tone(294, 294, .5, 'triangle', .06); } })),

  'cathedral:ray': C('Stained View', 'Sidestep the glide. Keep moving to clear the glass',
    M({ on: 'cd', cd: 8.5, first: 2, range: [0, 6], wind: .9, use: ['charge', 'trail'], status: 'fog', dmg: 7, p: { len: 6.5, speed: 7, r: .75, life: 2.5, color: '#6a5aff' },
      art: { hue: ['#ff5a8a', '#ffd23d', '#5ad8ff', '#8aff8a'], sound: [900, 2400, .7, 'sine', .06], boom: [2400, 900, .25, 'square', .06],
        tell: { boxes: [['#ff5a8a', .3, .3, .05, -.3, 0, 0, .8], ['#ffd23d', .3, .3, .05, 0, .2, 0, .8], ['#5ad8ff', .3, .3, .05, .3, 0, 0, .8]], move: (g, k, t) => { g.rotation.y = t * 5; } },
        pose: (r, k, s, t) => { r.rotation.z += s < 0 ? sin(t * 14) * .3 * k : sin(t * 8) * .5; r.position.y += wound(k, s) * .4; } },
      onFire: (A, ev) => linger(ev, 4.5),
      onTick: (A, ev, dt) => {
        for (const z of ev.points) if (z.g && !z.glass) { z.glass = true; const n = ev.data.n = (ev.data.n ?? 0) + 1; A.box(z.g, ['#ff5a8a', '#ffd23d', '#5ad8ff', '#8aff8a'][n % 4], .6, .05, .6, 0, .12, 0, .6); }
        const v = speedNow(A, ev, dt);
        if (!mine(A, ev, 'fog')) return;
        ev.data.walk = (ev.data.walk ?? 0) + (v > 2 ? dt : 0);
        if (ev.data.walk > 2) A.S.clear('fog');
      } }))
};

const RAVE = {
  'rave:bass': C('Bass Drop', 'Stand close in the hole, or Roll through the ring',
    M({ on: 'cd', cd: 8, first: 2.5, range: [0, 4], wind: 1.1, use: ['ring'], status: 'heavy', dmg: 9, p: { r: 3.9, inner: 1.4, life: .7, color: '#5affea' },
      art: { hue: ['#5affea', '#ff5ad8', '#ffe86a'], sound: [90, 60, .8, 'square', .12], boom: [70, 32, .5, 'sine', .22], speed: 6,
        tell: { boxes: [['#ff5ad8', .12, .3, .08, -.24, 0, 0], ['#ffe86a', .12, .5, .08, 0, 0, 0], ['#5affea', .12, .4, .08, .24, 0, 0]], move: (g, k, t) => { g.children.forEach((c, i) => { c.scale.y = .15 + abs(sin(t * 13 + i * 2)) * (.3 + k * .4); }); } },
        pose: (r, k, s, t) => { const beat = abs(sin(t * 8)) ** 4 * wound(k, s); grow(r, 1 + beat * .18 + kick(s) * .25, 1 - beat * .14 - kick(s) * .3); } } })),

  'rave:conga': C('Join the Line', 'Mash free. A friend can dance or hit the grub',
    M({ on: 'cd', cd: 10, first: 3, range: [0, 1.8], wind: .9, use: ['grab'], status: 'dance', dur: 2.5, dmg: 6, p: { r: 1.7, color: '#ff5ad8' },
      art: { hue: ['#ff5ad8', '#5affea', '#ffe86a'], sound: [520, 700, .6, 'square', .06], boom: [700, 520, .3, 'square', .08],
        tell: { boxes: [['#ffd23d', .22, .22, .22, -.3, 0, 0], ['#ff5ad8', .2, .2, .2, 0, 0, 0], ['#5ad8ff', .18, .18, .18, .28, 0, 0]], move: (g, k, t) => { g.children.forEach((c, i) => { c.position.y = abs(sin(t * 9 - i)) * .3; }); } },
        pose: (r, k, s, t) => { r.position.x += sin(t * 7) * .18; r.rotation.z += sin(t * 7) * .2; } },
      onFire: (A, ev) => linger(ev, 3),
      onTick: (A, ev, dt, s, m) => {
        if (!mine(A, ev, 'dance')) return;
        if (!alive(m) || mobHurt(A, ev, .08)) { A.S.clear('dance'); return; }
        const tx = m.x - sin(m.face ?? 0) * 1.4, tz = m.z - cos(m.face ?? 0) * 1.4, dx = tx - A.me.x, dz = tz - A.me.z, d = hyp(dx, dz);
        if (d > .1 && d < 6) A.moveMe(dx / d * min(d, 2.6 * dt), dz / d * min(d, 2.6 * dt));
      } })),

  'rave:mirror': C('Glitterball', 'Dodge the light spots. Three touches dizzy you',
    M({ on: 'cd', cd: 10, first: 2, range: [0, 5], wind: .9, use: ['field'], dmg: 5, p: { r: 3.4, life: 5, dwell: 1e9, color: '#dfe8ff' },
      art: { hue: ['#ff5ad8', '#5affea', '#ffffff'], sound: [500, 1500, .8, 'sine', .07], boom: [1500, 900, .15, 'square', .05],
        tell: { boxes: [['#c8d0e8', .34, .34, .34, 0, 0, 0], ['#ffffff', .5, .08, .08, 0, 0, 0], ['#ff5ad8', .08, .08, .5, 0, 0, 0]], move: (g, k, t) => { g.rotation.set(t * 4, t * 7, 0); } },
        pose: (r, k, s, t) => { r.rotation.y += (s < 0 ? t * 14 * k : t * 4) % TAU; } },
      onFire: (A, ev) => {
        ev.data.dots = ['#ff5ad8', '#5affea', '#ffe86a'].map(c => { const g = prop(A, ev, [], ev.x, 0, ev.z); A.flatMesh(g, A.discGeo, c, .7, .6, 0, .13, 0); return g; });
        ev.data.again = [0, 0, 0];
      },
      onTick: (A, ev, dt, s) => {
        const d = ev.data, z = ev.zones?.[0];
        if (!z || !d.dots) return;
        d.dots.forEach((g, i) => {
          const a = s * (2.3 - i * .35) * (i % 2 ? -1 : 1) + i * 2.1, far = 1.8 + sin(s * 2.2 + i * 2.1) * 1.3, x = z.x + sin(a) * far, zz = z.z + cos(a) * far;
          g.position.set(x, A.heightAt(x, zz), zz);
          if (s > .5 && s > d.again[i] && toMe(A, x, zz) < .7 && A.me.dodgeT <= 0) {
            d.again[i] = s + 1; d.seen = (d.seen ?? []).filter(t => t > s - 4); d.seen.push(s);
            A.tone(900 + d.seen.length * 300, 1400, .08, 'triangle', .09); A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, d.seen.length + ' of 3', '#dfe8ff');
            if (d.seen.length >= 3) A.hit(ev, { status: 'dizzy' });
          }
        });
      } }))
};

const CHESS = {
  'chess:pawn': C('En Passant', 'Do not brush past it. Beat it before the crown',
    M({ on: 'aura', cd: 6.5, first: 2, range: [0, 2.6], wind: .7, use: ['field'], status: 'shrink', dmg: 6, p: { r: 1.15, life: 2.5, dwell: .12, color: '#c8a0ff' },
      art: { hue: ['#c8a0ff', '#ffffff'], sound: [700, 1100, .3, 'triangle'], boom: [1100, 500, .2, 'triangle', .07],
        tell: { boxes: [['#ece4d0', .2, .3, .2, 0, 0, 0], ['#ece4d0', .28, .2, .28, 0, .24, 0]], move: (g, k) => { g.scale.setScalar(1.3 - k * .8); } },
        pose: (r, k, s) => { r.rotation.y += wound(k, s) * TAU; r.position.y += kick(s) * .25; } } }),
    M({ on: 'cd', cd: 999, first: 14, range: [0, 14], wind: 1.2, use: ['none'], dmg: 0, p: { color: '#ffd23d' },
      art: { hue: ['#ffd23d', '#ffffff'], sound: [523, 784, 1, 'square', .08], boom: [784, 1046, .5, 'square', .1], n: 36, up: 4,
        tell: { boxes: [['#e0ac3c', .44, .12, .44, 0, 0, 0], ['#ffd23d', .1, .22, .1, -.18, .14, 0], ['#ffd23d', .1, .28, .1, 0, .16, 0], ['#ffd23d', .1, .22, .1, .18, .14, 0]], move: (g, k, t) => { g.rotation.y = t * 4; } },
        pose: (r, k, s) => { r.position.y += wound(k, s) * .5; grow(r, 1 + kick(s) * .25, 1 + kick(s) * .25); } },
      onFire: (A, ev, m) => {
        const st = m?._ab;
        if (!A.env.isHost?.() || !alive(m) || !st || st.grown) return;
        st.grown = true; m.max = Math.round(m.max * 1.5); m.hp = m.max;
      } })),

  'chess:rook': C('Wall In', 'Leave the lane. Two swings break the cracked brick',
    M({ on: 'cd', cd: 11, first: 3, range: [0, 6], wind: 1.1, use: ['wall', 'lane'], dmg: 8, p: { len: 5.5, width: 1.2, r: .4, life: 4, color: '#c8a878' },
      art: { hue: ['#d8ccb4', '#ffc85a'], sound: [120, 90, .6, 'square', .1], boom: [90, 45, .4, 'sawtooth', .14], g: 12,
        tell: { boxes: [['#d8ccb4', .6, .3, .3, 0, 0, 0], ['#d8ccb4', .16, .18, .3, -.22, .24, 0], ['#d8ccb4', .16, .18, .3, .22, .24, 0]] },
        pose: (r, k, s) => { r.position.y += wound(k, s) * .5; grow(r, 1 + kick(s) * .2, 1 - kick(s) * .25); } },
      onShow: Object.assign(() => {}, { begin: (A, ev) => {      // two battlements, open at both ends
        const blocks = [], sx = sin(ev.dir), cz = cos(ev.dir);
        for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
          const along = 1.4 + i * .85, x = ev.x + sx * along + cz * side * 1.1, z = ev.z + cz * along - sx * side * 1.1;
          if (A.footing(x, z)) blocks.push({ x, z, r: .4, kind: 'wall' });
        }
        ev.zones = blocks;
        const w = A.val(ev, 'lane', 'width'), len = A.val(ev, 'lane', 'len');
        remark(A, ev, [{ x: ev.x, z: ev.z, dir: ev.dir, len, width: w }, ...blocks.map(b => ({ x: b.x, z: b.z, r: b.r }))]);
      } }),
      onFire: (A, ev) => {
        const list = ev.zones ?? [], z = list[Math.floor(A.R(ev.eid)() * list.length)];
        if (z?.g) { A.box(z.g, '#17121f', .72, .08, .72, 0, .8, 0); A.box(z.g, '#ff8a3a', .1, .7, .74, .1, .7, 0); }
      } })),

  'chess:bishop': C('Sidelong Glance', 'It only dashes on diagonals. Step off them',
    M({ on: 'cd', cd: 7, first: 2, range: [0, 6], wind: .9, use: ['charge'], status: 'reverse', dmg: 10, p: { len: 6, speed: 11, r: .75, color: '#c8a0ff' },
      art: { hue: ['#c8a0ff', '#ffffff', '#8a34d8'], sound: [300, 700, .6, 'triangle'], boom: [900, 300, .15, 'square', .08],
        tell: { boxes: [['#c8a0ff', .7, .08, .08, 0, 0, 0], ['#c8a0ff', .08, .7, .08, 0, 0, 0]], move: (g) => { g.rotation.z = PI / 4; } },
        pose: (r, k, s) => { r.rotation.z += wound(k, s) * .35 - kick(s) * .5; r.rotation.x += kick(s) * .35; } },
      onShow: Object.assign(() => {}, { begin: (A, ev) => {
        ev.dir = Math.round((ev.dir - PI / 4) / (PI / 2)) * (PI / 2) + PI / 4;
        let d = 0;
        const len = A.val(ev, 'charge', 'len');
        while (d < len && A.footing(ev.x + sin(ev.dir) * (d + .35), ev.z + cos(ev.dir) * (d + .35))) d += .35;
        ev.run = d; ev.x2 = ev.x + sin(ev.dir) * d; ev.z2 = ev.z + cos(ev.dir) * d;
        ev.active = max(.12, d / A.val(ev, 'charge', 'speed')); ev.end = ev.wind + ev.active;
        remark(A, ev, [{ x: ev.x, z: ev.z, dir: ev.dir, len: d + .5, width: 1.5 }]);
      } }) })),

  'chess:die': C('Roll For It', 'Step off the square. The number picks the curse',
    M({ on: 'cd', cd: 8.5, first: 2, range: [0, 6], wind: .9, use: ['trap'], status: ['frog', 'chicken', 'bighead'], dmg: 7, p: { at: 'tgt', n: 1, r: .85, life: 4, arm: .7, color: '#ff7ad1' },
      art: { hue: ['#fff6dc', '#ff7ad1'], sound: [500, 900, .6, 'square', .05], boom: [300, 600, .2, 'square', .09],
        tell: { boxes: [['#f4ecd8', .46, .46, .46, 0, 0, 0]], move: (g, k, t) => { const spin = (1 - k) * 12; g.rotation.set(spin, spin * .7, 0); } },
        after: { life: 4.6, y: .1, boxes: [], move: (g, k, s) => { g.children[0] && (g.position.y = g.base + .06 * sin(s * 5)); } },
        pose: (r, k, s) => { r.rotation.x += wound(k, s) * TAU * 2; r.position.y += wound(k * (1 - k) * 4, s) * .5; } },
      onFire: (A, ev) => {                                       // the shown number is the curse the engine will pick
        const next = A.R(ev.eid);
        let h = 0;
        for (let i = 0; i < 7; i++) h = next();
        const pick = Math.floor(h * 3), n = pick * 2 + (next() < .5 ? 1 : 2), g = ev.data.after;
        ev.data.number = n;
        g.position.y += 2.1; g.base = g.position.y; g.rotation.y = 0;
        A.box(g, '#f4ecd8', .6, .6, .1, 0, 0, 0);
        for (const [x, y] of PIPS[n]) A.box(g, '#2a2038', .11, .11, .04, x * .17, y * .17, .07);
        A.floatText(ev.x2, A.heightAt(ev.x2, ev.z2) + 2, ev.z2, n + ['  frog', '  chicken', '  big head'][pick], '#fff6dc');
      },
      onTick: (A, ev, dt, s, m) => {                             // nobody stepped on it: the die rolls its own six
        const z = ev.zones?.[0], d = ev.data;
        if (!z) return;
        if (s > .7 && !d.used && A.party().some((q, i) => toMe(A, z.x, z.z) < 1.05 && i === 0 || i > 0 && hyp(q.x - z.x, q.z - z.z) < 1.05)) d.used = true;
        if (s > 3.8 && !d.used && !d.self && alive(m)) {
          d.self = true;
          if (A.env.isHost?.()) m.stun = max(m.stun ?? 0, 1.5);
          A.floatText(m.x, (m.y ?? 0) + 2, m.z, 'Oh no. Six.', '#ffd23d');
          d.head = prop(A, ev, [['#f4ecd8', 1, 1, 1, 0, 0, 0]], m.x, (m.y ?? 0) + 1.7, m.z); linger(ev, s + 1.5);
        }
        if (d.head && m) d.head.position.set(m.x, (m.y ?? 0) + 1.7, m.z);
      } }))
};

const TOYBOX = {
  'toybox:blocks': C('Building Blocks', 'Back off as it topples. Attack to shake the block',
    M({ on: 'death', wind: .9, use: ['burst', 'wall'], status: 'heavy', dmg: 8, p: { at: 'self', r: 1.5, n: 3, dist: 1.6, color: '#e8b82a' },
      art: { hue: ['#3a78d8', '#e8b82a', '#e8403a'], sound: [200, 120, .7, 'square', .09], boom: [300, 90, .35, 'square', .11], g: 14,
        tell: { at: 'self', y: .3, boxes: [['#e8403a', .5, .5, .5, 0, 0, 0], ['#3a78d8', .44, .44, .44, 0, .47, 0], ['#e8b82a', .38, .38, .38, 0, .88, 0]], move: (g, k, t) => { g.children.forEach((c, i) => { c.position.x = sin(t * 15 + i * 2) * .14 * k * i; }); } },
        pose: () => {} },
      onFire: (A, ev) => linger(ev, 4.4),
      onTick: (A, ev) => {
        const d = ev.data;
        if (mine(A, ev, 'heavy')) {
          d.hat ??= prop(A, ev, [['#3a78d8', .46, .46, .46, 0, 0, 0], ['#fff6dc', .3, .3, .02, 0, 0, .24]], 0, 0, 0);
          d.hat.visible = true; d.hat.position.set(A.me.x, (A.me.y ?? 0) + 1.75, A.me.z); linger(ev, since(ev) + .5);
        } else if (d.hat) d.hat.visible = false;
      } })),

  'toybox:spring': C('Boing Boots', 'Roll the hop. Bounce into a wall to stop',
    M({ on: 'cd', cd: 9, first: 2, range: [0, 4.5], wind: .8, use: ['leap', 'grab'], status: 'spring', dmg: 6, p: { r: 1.05, color: '#8ad83a' },
      art: { hue: ['#ff5a8a', '#4ab8ff', '#8ad83a'], sound: [150, 600, .6, 'sine', .1], boom: [200, 800, .2, 'sine', .12],
        tell: { boxes: stack(5, .11, '#d8dce8', .36, .05, .36, 0, .03), move: (g, k) => { g.scale.y = 1.3 - k; } },
        pose: (r, k, s) => { grow(r, 1 + wound(k, s) * .25, 1 - wound(k, s) * .45 + kick(s) * .35); } },
      onFire: (A, ev) => linger(ev, 4.5),
      onTick: (A, ev, dt, s) => {                                 // bouncing boots stomp whatever is under them
        const d = ev.data;
        if (!A.env.isHost?.() || (d.stomp = (d.stomp ?? .48) - dt) > 0) return;
        d.stomp = .48;
        A.party().forEach((q, i) => {
          if (!has(A, q, i, 'spring', ev.mob)) return;
          const x = i === 0 ? A.me.x : q.x, z = i === 0 ? A.me.z : q.z;
          for (const o of A.mobs()) if (o.id !== ev.mob && alive(o) && hyp(o.x - x, o.z - z) < 1.1) { o.stun = max(o.stun ?? 0, .35); A.ring(o.x, o.y ?? 0, o.z, '#8ad83a', 1, .2); }
        });
      } })),

  'toybox:chimp': C('Clash!', 'Stay right beside him, or walk out of the noise',
    M({ on: 'cd', cd: 8, first: 2.5, range: [0, 2.8], wind: .9, use: ['ring', 'push'], status: 'giggle', dur: 1.5, dmg: 7, p: { r: 3, inner: .8, life: .45, dist: .8, color: '#ffd23d' },
      art: { hue: ['#ffd23d', '#fff4b0'], sound: [700, 1100, .5, 'triangle'], boom: [1800, 900, .3, 'square', .1], speed: 6,
        tell: { boxes: [['#ffd23d', .08, .5, .5, -.45, 0, 0], ['#ffd23d', .08, .5, .5, .45, 0, 0]], move: (g, k) => { g.children[0].position.x = -.2 - k * .6; g.children[1].position.x = .2 + k * .6; } },
        after: { life: .4, y: 1, boxes: around(8, .7, 0, '#fff8c0', .06, .06, .36), move: (g, k) => g.scale.setScalar(1 + k * 2) },
        pose: (r, k, s, t) => { r.rotation.z += sin(t * 42) * .08 * wound(k, s); grow(r, 1 + wound(k, s) * .15 - kick(s, .3) * .25, 1 + kick(s, .3) * .15); } } })),

  'toybox:top': C('Tag Along', 'Sidestep the spin. Stand still to stop your head',
    M({ on: 'cd', cd: 7.5, first: 2, range: [0, 5.5], wind: .8, use: ['charge'], status: 'dizzy', dmg: 8, p: { len: 5.5, speed: 7, r: .8, color: '#d848c0' },
      art: { hue: ['#d848c0', '#ffffff', '#ffe23a'], sound: [200, 900, .8, 'sine', .08], boom: [900, 400, .3, 'sine', .1],
        tell: { y: .6, at: 'mob', boxes: around(6, .8, 0, '#ffffff', .3, .05, .05), move: (g, k, t) => { g.rotation.y = t * (8 + k * 20); } },
        pose: (r, k, s, t) => { r.rotation.y += (t * (10 + wound(k, s) * 20)) % TAU; r.rotation.z += sin(t * 9) * .2; } },
      onTick: (A, ev, dt) => {
        if (!ev.done.has('hit')) return;
        linger(ev, 1.6); ev.data.drift = (ev.data.drift ?? 0) + dt;
        if (ev.data.drift < .7) A.moveMe(sin(ev.dir) * 2.4 * dt, cos(ev.dir) * 2.4 * dt);
      } }))
};

function footprints(A, ev, dt) {                                // inked boots leave black prints for a while
  const d = ev.data, v = speedNow(A, ev, dt);
  if (!ev.done.has('hit')) return;
  d.inked ??= since(ev);
  if (since(ev) - d.inked > 3) return;
  linger(ev, d.inked + 3.2);
  if (v > 1 && (d.print = (d.print ?? 0) - dt) <= 0) {
    d.print = .25; d.foot = -(d.foot ?? 1);
    prop(A, ev, [['#0c0818', .16, .02, .24, d.foot * .14, 0, 0]], A.me.x, (A.me.y ?? 0) + .14, A.me.z).rotation.y = A.me.face ?? 0;
  }
}
const inkArt = { hue: ['#4a3ac8', '#2a1a6a', '#8a7aff'], sound: [300, 120, .5, 'sine', .1], boom: [180, 70, .4, 'sine', .12], g: 14, up: 4,
  tell: { at: 'self', y: .5, boxes: [['#4a3ac8', .3, .3, .3, 0, 0, 0], ['#2a1a6a', .18, .18, .18, -.34, -.2, .1], ['#8a7aff', .14, .14, .14, .3, .2, -.1]], move: (g, k, t) => { g.rotation.y = t * 8; g.scale.setScalar(.5 + k); } },
  pose: (r, k, s) => { grow(r, 1 + wound(k, s) * .4 + kick(s) * .3, 1 - wound(k, s) * .4 - kick(s) * .2); r.position.y += kick(s) * .4; } };

const LIBRARY = {
  'library:ink': C('Blot Out', 'Walk round the ink puddles. Roll wipes your eyes',
    M({ on: 'cd', cd: 6.5, first: 2, range: [0, 6], wind: .8, use: ['puddle'], status: 'ink', dmg: 6, p: { at: 'self', r: 1.05, life: 6, dwell: .15, color: '#4a3ac8' }, art: inkArt, onTick: footprints }),
    M({ on: 'death', wind: .9, use: ['puddle'], status: 'ink', dmg: 8, p: { at: 'self', r: 2, life: 4, dwell: .15, color: '#4a3ac8' }, art: inkArt, onTick: footprints })),

  'library:stamp': C('OVERDUE', 'Get out of the stamp. Roll three times to clear it',
    M({ on: 'cd', cd: 8, first: 2.5, range: [0, 2.4], wind: .9, use: ['cone'], status: 'mark', dmg: 11, p: { r: 2.6, arc: .6, color: '#e8283a' },
      art: { hue: ['#e8283a', '#fff6dc'], sound: [220, 440, .6, 'square', .09], boom: [160, 60, .2, 'square', .14],
        tell: { at: 'front', y: 1.5, boxes: [['#ff2c48', .7, .1, .44, 0, 0, 0], ['#8a4a24', .5, .2, .3, 0, .14, 0], ['#ffd04a', .16, .36, .16, 0, .4, 0]], move: (g, k, t) => { g.rotation.x = -.6 * k; } },
        after: { life: .9, y: .15, boxes: [['#e8283a', 1.1, .03, .12, 0, 0, 1.2], ['#e8283a', 1.1, .03, .12, 0, 0, 1.8], ['#e8283a', .12, .03, .72, -.55, 0, 1.5], ['#e8283a', .12, .03, .72, .55, 0, 1.5], ['#e8283a', .8, .03, .14, 0, 0, 1.5]] },
        pose: (r, k, s) => { r.position.y += wound(k, s) * .5; r.rotation.x += s < 0 ? -.4 * k : .5 * kick(s, .3); grow(r, 1 + kick(s, .3) * .35, 1 - kick(s, .3) * .35); } },
      onFire: (A, ev) => linger(ev, 7),
      onTick: (A, ev) => {                                       // snapping books circle a marked goblin
        const d = ev.data, on = mine(A, ev, 'mark');
        if (!on) { if (d.books) d.books.visible = false; return; }
        d.books ??= prop(A, ev, [['#6a2a3a', .26, .34, .1, -.8, 0, 0], ['#2f4a6a', .26, .34, .1, .8, 0, 0], ['#fff6dc', .22, .28, .12, -.8, 0, 0], ['#fff6dc', .22, .28, .12, .8, 0, 0]], 0, 0, 0);
        d.books.visible = true; d.books.position.set(A.me.x, (A.me.y ?? 0) + 1.3, A.me.z); d.books.rotation.y = since(ev) * 3; linger(ev, since(ev) + .5);
      } })),

  'library:catalogue': C('Misfiled', 'Dodge the card or you get filed somewhere else',
    M({ on: 'cd', cd: 10, first: 3, range: [0, 7], wind: 1, use: ['shot'], dmg: 8, p: { speed: 7, len: 8, r: .35, color: '#fff2c8' },
      art: { hue: ['#ffffff', '#fff2a8', '#ffc8d8'], sound: [800, 1200, .5, 'square', .05], boom: [1200, 500, .2, 'square', .08],
        tell: { boxes: [['#ffffff', .34, .24, .03, -.2, 0, 0], ['#fff2a8', .34, .24, .03, 0, .08, .03], ['#ffc8d8', .34, .24, .03, .2, 0, .06]], move: (g, k, t) => { g.children.forEach((c, i) => { c.position.y = sin(t * 14 + i * 2) * .14 * (1 + k); }); } },
        pose: (r, k, s, t) => { r.rotation.z += sin(t * 36) * .06 * wound(k, s); grow(r, 1 + kick(s) * .08, 1 - kick(s) * .1); } },
      onTick: (A, ev) => {                                       // filed with whoever (or whatever) is farthest away
        const d = ev.data;
        if (d.filed || !ev.done.has('hit')) return;
        d.filed = true;
        const ox = A.me.x, oz = A.me.z;
        const open = ([x, z]) => {                               // a straight walk there: never past a wall, gap or gate
          const n = Math.ceil(hyp(x - ox, z - oz) / .35);
          for (let i = 1, h = A.heightAt(ox, oz); i <= n; i++) {
            const px = ox + (x - ox) * i / n, pz = oz + (z - oz) * i / n, ph = A.heightAt(px, pz);
            if (!A.footing(px, pz) || abs(ph - h) > .5) return false;
            h = ph;
          }
          return true;
        };
        const tries = [...A.party().slice(1).filter(q => q.alive !== false), ...A.mobs().filter(o => alive(o) && o.id !== ev.mob)]
          .map(o => ({ o, d: toMe(A, o.x, o.z) })).filter(e => e.d > 2 && e.d < 12).sort((a, b) => b.d - a.d)
          .flatMap(({ o }) => [[o.x + 1.1, o.z], [o.x - 1.1, o.z], [o.x, o.z + 1.1], [o.x, o.z - 1.1]]);
        const turn = A.R(ev.eid)() * TAU;                        // nobody about: the back of the shelves
        for (const r of [6, 4.5, 3]) for (let k = 0; k < 8; k++) tries.push([ox + sin(turn + k * PI / 4) * r, oz + cos(turn + k * PI / 4) * r]);
        const to = tries.find(open);
        if (!to || !A.placeMe(to[0], to[1])) return;
        for (const [x, z] of [[ox, oz], [A.me.x, A.me.z]]) A.emit(x, A.heightAt(x, z) + 1, z, ['#ffffff', '#fff2a8'], { n: 20, speed: 4, up: 3 });
        A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, 'MISFILED', '#fff2c8'); A.tone(400, 1600, .2, 'square', .08);
      } }))
};

/* ================= critters_d: places 10 to 18 ================= */
const LIGHTHOUSE = {
  'lighthouse:gull': C('Snack Thief', 'Roll the swoop. Hit the gull to get your hat back',
    M({ on: 'cd', cd: 11, first: 3, range: [0, 4.5], wind: .8, use: ['leap', 'steal'], status: 'hatless', dmg: 7, p: { r: 1.15, color: '#ffd23d' },
      art: { hue: ['#ffffff', '#ffb02a'], sound: [1100, 700, .5, 'sawtooth', .08], boom: [1300, 1800, .25, 'sawtooth', .09],
        tell: { boxes: [['#ffffff', .5, .08, .22, -.36, 0, 0], ['#ffffff', .5, .08, .22, .36, 0, 0], ['#ffb02a', .14, .1, .24, 0, 0, .2]], move: (g, k, t) => { g.children[0].rotation.z = sin(t * 18) * .6; g.children[1].rotation.z = -sin(t * 18) * .6; } },
        pose: (r, k, s, t) => { r.rotation.x += s < 0 ? -.3 * k : .4 * kick(s); r.rotation.z += sin(t * 16) * .15 * kick(s, 1); } },
      onFire: (A, ev) => linger(ev, 12.5),
      onTick: (A, ev, dt, s, m) => {
        const d = ev.data;
        if (mine(A, ev, 'hatless') && m) {
          d.hat ??= prop(A, ev, [['#e8403a', .44, .06, .44, 0, 0, 0], ['#e8403a', .28, .2, .28, 0, .12, 0]], 0, 0, 0);
          d.hat.visible = true; d.hat.position.set(m.x, (m.y ?? 0) + 1.9 + sin(s * 6) * .08, m.z);
        } else if (d.hat) d.hat.visible = false;
      } })),

  'lighthouse:bottle': C('Cork Trap', 'Dodge the cork. Roll twice or bump a wall to break',
    M({ on: 'cd', cd: 10, first: 3, range: [0, 7], wind: 1, use: ['shot'], status: 'box', dmg: 7, p: { speed: 7, len: 7, r: .35, color: '#3aa878' },
      art: { hue: ['#bfffe8', '#c89a60', '#ffffff'], sound: [200, 1000, .9, 'sine', .08], boom: [1600, 200, .15, 'square', .12],
        tell: { at: 'front', y: .7, boxes: [['#c89a60', .26, .26, .24, 0, 0, .2], ['#bfffe8', .34, .34, .16, 0, 0, -.05, .6]], move: (g, k, t) => { g.children[0].position.z = .2 + k * .2 + sin(t * 30) * .03 * k; } },
        pose: (r, k, s, t) => { r.rotation.y += sin(t * 20) * .12 * wound(k, s); r.position.z -= cos(r.rotation.y) * kick(s) * .35; r.rotation.x -= kick(s) * .3; } },
      onFire: (A, ev) => linger(ev, 4.5),
      onTick: (A, ev, dt) => {
        const v = speedNow(A, ev, dt), d = ev.data;
        if (!mine(A, ev, 'box')) return;
        const wall = [[.55, 0], [-.55, 0], [0, .55], [0, -.55]].some(([x, z]) => !A.footing(A.me.x + x, A.me.z + z));
        d.bang = wall && v > 1 ? (d.bang ?? 0) + dt : 0;
        if (d.bang > .12) { A.S.clear('box'); A.emit(A.me.x, (A.me.y ?? 0) + .9, A.me.z, ['#bfffe8', '#ffffff'], { n: 26, speed: 6 }); A.tone(2000, 500, .2, 'square', .1); }
      } })),

  'lighthouse:buoy': C('Anchor Swing', 'Keep outside the swing. Hit him to drop the chain',
    M({ on: 'cd', cd: 9.5, first: 2.5, range: [0, 3.2], wind: .9, use: ['spin', 'pull'], status: 'tether', dmg: 9, p: { r: 1.7, life: 1.4, speed: 1.2, dist: 1.2, color: '#b06bff' },
      art: { hue: ['#e0383a', '#a8aec0', '#fff2a8'], sound: [400, 700, .8, 'square', .06], boom: [180, 90, .5, 'sawtooth', .11],
        tell: { y: 1, at: 'mob', boxes: [['#8a8ea0', 1, .07, .07, .6, 0, 0], ['#8a8ea0', .12, .4, .12, 1.2, -.1, 0], ['#8a8ea0', .4, .1, .1, 1.2, -.3, 0]], move: (g, k, t) => { g.rotation.y = t * (3 + k * 12); } },
        pose: (r, k, s, t) => { r.rotation.z += sin(t * 12) * .18; grow(r, 1 + wound(k, s) * .1, 1 - wound(k, s) * .12); } },
      onFire: (A, ev) => { ev.data.chain = prop(A, ev, around(5, .3, 0, '#8a8ea0', .14, .14, .14).map((b, i) => [b[0], b[1], b[2], b[3], .45 + i * .34, 0, 0]), ev.x, A.heightAt(ev.x, ev.z) + .9, ev.z); linger(ev, 3.2); },
      onTick: (A, ev, dt, s, m) => {
        const d = ev.data;
        if (!m) return;
        if (d.chain) { d.chain.position.set(m.x, (m.y ?? 0) + .9, m.z); d.chain.rotation.y = s * 9; d.chain.visible = s < 1.4; }
        if (s < 1.35) { if (mine(A, ev, 'tether')) orbit(A, m.x, m.z, 4.5, dt); }
        else if (!d.spent) {
          d.spent = true;
          if (A.env.isHost?.() && alive(m)) m.stun = max(m.stun ?? 0, 1.3);            // he has made himself dizzy
          A.floatText(m.x, (m.y ?? 0) + 2.2, m.z, 'woozy...', '#fff2a8');
        }
      } }))
};

const MOON = {
  'moon:astrofish': C('Fishbowl', 'Roll the pounce. A mate\'s swing cracks the bowl',
    M({ on: 'cd', cd: 10, first: 3, range: [0, 4.5], wind: .9, use: ['leap', 'grab'], status: 'upside', dmg: 7, p: { r: 1.1, color: '#bfe8ff' },
      art: { hue: ['#5ad8ff', '#bfe8ff', '#ff9a2a'], sound: [600, 1200, .6, 'sine', .08], boom: [900, 200, .25, 'sine', .1],
        tell: { boxes: [['#bfe8ff', .5, .5, .5, 0, 0, 0, .35], ['#ff9a2a', .18, .14, .1, 0, 0, 0]], move: (g, k, t) => { g.children[1].position.x = sin(t * 8) * .12; g.scale.setScalar(.8 + k * .6); } },
        pose: (r, k, s) => { r.rotation.x += s < 0 ? .5 * k : -.3 * kick(s); grow(r, 1, 1 - wound(k, s) * .2); } },
      onFire: (A, ev) => linger(ev, 3.6),
      onTick: (A, ev) => {
        const d = ev.data, on = mine(A, ev, 'upside');
        if (!on) { if (d.bowl) d.bowl.visible = false; return; }
        d.bowl ??= prop(A, ev, [['#bfe8ff', .85, .8, .75, 0, 0, 0, .3], ['#c8ccd8', .9, .1, .8, 0, -.42, 0], ['#ffffff', .08, .28, .02, -.3, .14, .39]], 0, 0, 0);
        d.bowl.visible = true; d.bowl.position.set(A.me.x, (A.me.y ?? 0) + 1.25, A.me.z);
        if (since(ev) > .6 && mateSwings(A, 2)) { A.S.clear('upside'); A.tone(2400, 800, .2, 'square', .1); }
      } })),

  'moon:gulper': C('Low Gravity', 'Watch the dust ring and get off it',
    M({ on: 'cd', cd: 9, first: 3, range: [0, 6], wind: 1.1, use: ['burrow', 'swallow'], status: 'feather', dmg: 9, p: { time: .9, r: 1.2, color: '#d8c0ff' },
      art: { hue: ['#a4a2b8', '#c8c6d8', '#c8406a'], sound: [120, 60, 1, 'sawtooth', .1], boom: [160, 40, .5, 'sawtooth', .13], n: 34, speed: 5, up: 4, g: 4,
        tell: { at: 'spot', y: .1, boxes: around(10, 1, 0, '#8a82a0', .2, .14, .2), move: (g, k, t) => { g.rotation.y = t * 4; g.scale.set(1.2 - k * .3, 1 + abs(sin(t * 17)), 1.2 - k * .3); } },
        after: { life: .6, y: .2, boxes: around(10, 1, 0, '#c8c6d8', .24, .5, .24), move: (g, k) => g.scale.set(1 + k * .3, 1 - k, 1 + k * .3) },
        pose: (r, k, s) => { grow(r, 1 + kick(s) * .35, 1 - wound(k, s) * .4 + kick(s) * .5); } },
      onTick: (A, ev) => {                                       // spat out
        if (!ev.done.has('hit') || ev.data.spat) return;
        ev.data.spat = true;
        const dx = A.me.x - ev.x2, dz = A.me.z - ev.z2, d = hyp(dx, dz);
        for (let i = 0; i < 5; i++) A.moveMe((d > .05 ? dx / d : sin(ev.dir)) * .25, (d > .05 ? dz / d : cos(ev.dir)) * .25);
      } })),

  'moon:cheese': C('Stinky', 'Get clear when it splits. Roll back to stop fleeing',
    M({ on: 'death', wind: 1.1, use: ['cloud'], status: 'spooked', dmg: 6, p: { r: 1.9, life: 3, color: '#b8e06a' },
      art: { hue: ['#b8e06a', '#ffd23d', '#8ab83a'], sound: [180, 240, .9, 'sawtooth', .08], boom: [240, 90, .4, 'sawtooth', .12], n: 30, speed: 3, g: -1,
        tell: { at: 'self', y: .5, boxes: [['#ffd23d', .5, .34, .5, 0, 0, 0], ['#b8e06a', .12, .5, .12, -.3, .5, 0, .7], ['#b8e06a', .12, .6, .12, .1, .6, .2, .7], ['#b8e06a', .12, .44, .12, .32, .45, -.1, .7]], move: (g, k, t) => { g.children.forEach((c, i) => { if (i) c.position.x += sin(t * 6 + i * 2) * .006; }); g.scale.setScalar(.8 + k * .5); } },
        pose: () => {} },
      onShow: Object.assign(() => {}, { begin: (A, ev, m) => {
        ev.move = { ...ev.move, status: undefined };              // scared in onTick, with a spot to run from (the corpse goes)
        ev.data.small = isCopy(A, ev, m);
        if (ev.data.small) { unmark(A, ev); ev.done.add('hit'); }
      } }),
      onFire: (A, ev) => {                                       // small halves neither split again nor stink
        if (ev.data.small) { for (const z of ev.zones ?? []) if (z.g) z.g.visible = false; return; }
        if (A.env.isHost?.()) for (const side of [-1, 1]) spawnCopy(A, 'moon:cheese', ev.x + side * .9, ev.z);
      },
      onTick: (A, ev) => {
        const d = ev.data;
        if (d.small || d.scared || !ev.done.has('hit')) return;
        d.scared = true;
        A.S.apply('spooked', { src: ev.mob, x: ev.x, z: ev.z });
      } }))
};

const BLADES = {
  'blades:grinder': C('Sharpen', 'Back off the grab. Hit him twice for your weapon',
    M({ on: 'cd', cd: 11, first: 3, range: [0, 1.8], wind: .9, use: ['grab'], status: 'disarm', dur: 5, dmg: 8, p: { r: 1.7, color: '#ffd23d' },
      art: { hue: ['#ffd23d', '#fff6c8', '#948aa0'], sound: [1200, 1800, .7, 'sawtooth', .07], boom: [1800, 500, .3, 'sawtooth', .09], speed: 6, g: 12,
        tell: { at: 'front', y: .8, boxes: [['#c0b4d0', .5, .5, .14, 0, 0, 0], ['#ffd23d', .06, .06, .3, .2, -.2, -.3], ['#fff6c8', .05, .05, .24, -.1, -.26, -.4]], move: (g, k, t) => { g.children[0].rotation.z = t * 16; g.children[1].position.y = -.2 + abs(sin(t * 31)) * .2; g.children[2].position.y = -.26 + abs(sin(t * 41)) * .2; } },
        pose: (r, k, s, t) => { r.position.x += sin(t * 44) * .05 * wound(k, s); r.rotation.x += s < 0 ? -.25 * k : .35 * kick(s); } },
      onFire: (A, ev) => linger(ev, 5.6),
      onTick: (A, ev, dt, s, m) => {
        const d = ev.data;
        if (mine(A, ev, 'disarm')) {
          d.had = true;
          if (m && (d.spark = (d.spark ?? 0) - dt) <= 0) { d.spark = .3; A.emit(m.x, (m.y ?? 0) + .7, m.z, ['#ffd23d', '#fff6c8'], { n: 5, speed: 4, up: 3 }); A.tone(1500, 2100, .08, 'sawtooth', .04); }
        } else if (d.had) { d.had = false; A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, 'Sharpened!', '#ffd23d'); }
      } })),

  'blades:pike': C('Lightning Rod', 'Stay out of the charged circle. Roll breaks it',
    M({ on: 'cd', cd: 9.5, first: 2.5, range: [0, 4], wind: 1, use: ['field'], status: 'magnet', dmg: 9, p: { r: 2.8, life: 3, dwell: .5, color: '#8ac8ff' },
      art: { hue: ['#8ac8ff', '#ffffff'], sound: [200, 1600, .9, 'sawtooth', .07], boom: [1600, 100, .35, 'sawtooth', .12], speed: 6,
        tell: { y: 2.2, at: 'mob', boxes: [['#dce2ff', .08, .5, .08, 0, 0, 0], ['#8ac8ff', .06, .3, .06, .24, .1, 0], ['#8ac8ff', .06, .3, .06, -.24, .1, 0]], move: (g, k, t) => { g.rotation.y = Math.floor(t * 14) * 1.9; g.scale.setScalar(.5 + k); } },
        pose: (r, k, s, t) => { r.rotation.x = s < 0 ? r.rotation.x * (1 - k) : 0; r.position.y -= .2; r.rotation.z += sin(t * 50) * .03; } },
      onFire: (A, ev) => { ev.data.arcs = prop(A, ev, around(9, 1, 0, '#eef8ff', .05, .5, .05), ev.x, A.heightAt(ev.x, ev.z) + .5, ev.z); },
      onTick: (A, ev, dt, s, m) => {
        const d = ev.data, z = ev.zones?.[0];
        if (!z) return;
        if (d.arcs) { d.arcs.position.set(z.x, A.heightAt(z.x, z.z) + .5, z.z); d.arcs.rotation.y = Math.floor(s * 12) * 1.3; const u = 1 - (s * 1.4) % 1; d.arcs.scale.set(.3 + u * z.r * .8, 1, .3 + u * z.r * .8); }
        if (A.env.isHost?.() && m) for (const o of A.mobs()) {
          const dx = m.x - o.x, dz = m.z - o.z, q = hyp(dx, dz);
          if (o !== m && alive(o) && q > 1.1 && q < z.r) A.moveMob(o, o.x + dx / q * .9 * dt, o.z + dz / q * .9 * dt, o.d?.fly);
        }
      } }))
};

const TITANWALK = {
  'titanwalk:cairn': C('Pile On', 'Back off the restack. A friend knocks the top stone',
    M({ on: 'cd', cd: 11, first: 3, range: [0, 2.2], wind: 1.1, use: ['grab'], status: 'stone', dmg: 12, p: { r: 2.2, arc: .9, color: '#c8b08a' },
      art: { hue: ['#9a9488', '#c8b08a', '#4affd8'], sound: [90, 160, 1, 'sawtooth', .09], boom: [120, 40, .4, 'square', .14], g: 14,
        tell: { at: 'front', y: 1.9, boxes: [['#9a9488', .6, .26, .5, 0, 0, 0], ['#a89c88', .46, .22, .4, .05, .24, 0], ['#4affd8', .08, .14, .02, 0, 0, .26]], move: (g, k, t) => { g.rotation.z = sin(t * 13) * .12 * k; } },
        pose: (r, k, s) => { r.rotation.x += s < 0 ? -.35 * k : .9 * kick(s); grow(r, 1, 1 + wound(k, s) * .25 - kick(s) * .2); } },
      onFire: (A, ev) => linger(ev, 3.2),
      onTick: (A, ev) => {
        const d = ev.data, on = mine(A, ev, 'stone');
        if (!on) { if (d.pile) d.pile.visible = false; return; }
        d.pile ??= prop(A, ev, [['#9a9488', 1, .3, .8, 0, .15, 0, .75], ['#a89c88', .7, .28, .6, .08, 1.75, 0], ['#8a9a9c', .48, .22, .44, -.06, 2, 0]], 0, 0, 0);
        d.pile.visible = true; d.pile.position.set(A.me.x, A.me.y ?? 0, A.me.z);
        if (since(ev) > .6 && mateSwings(A, 2)) { A.S.clear('stone'); A.tone(300, 80, .25, 'square', .12); }
      } })),

  'titanwalk:stork': C('Special Delivery', 'Roll the swoop. Mash, or a friend cuts the sling',
    M({ on: 'cd', cd: 12, first: 4, range: [0, 5], wind: 1, use: ['leap', 'carry'], status: 'wrap', dmg: 7, p: { r: 1.2, color: '#7be05a' },
      art: { hue: ['#f4f2ea', '#ff7a4a', '#c8383a'], sound: [700, 1000, .5, 'square', .06], boom: [1000, 500, .3, 'square', .08],
        tell: { boxes: [['#f4f2ea', .4, .3, .3, 0, 0, 0], ['#c8383a', .06, .4, .06, 0, .3, 0], ['#ffc8d8', .18, .14, .1, 0, .1, .18]], move: (g, k, t) => { g.rotation.z = sin(t * 7) * .4; } },
        pose: (r, k, s) => { r.rotation.x += s < 0 ? -.25 * k : .5 * kick(s); r.position.y += wound(k, s) * .3; } },
      onFire: (A, ev) => linger(ev, 4),
      onTick: (A, ev, dt, s, m) => {
        if (!alive(m)) return;
        if (mine(A, ev, 'wrap')) inhale(A, m.x, m.z, .9, 7, 2.2, dt);
        if (!A.env.isHost?.() || !victim(A, ev, 'wrap')) return;
        const pack = A.mobs().filter(o => o !== m && o.awake && alive(o) && hyp(o.x - m.x, o.z - m.z) < 14);
        if (!pack.length) return;
        const x = pack.reduce((a, o) => a + o.x, 0) / pack.length, z = pack.reduce((a, o) => a + o.z, 0) / pack.length, d = hyp(x - m.x, z - m.z);
        if (d > 1.5) { A.moveMob(m, m.x + (x - m.x) / d * 1.6 * dt, m.z + (z - m.z) / d * 1.6 * dt); m.moving = 1; m.gait = (m.gait ?? 0) + dt * 6; }
      } })),

  'titanwalk:nester': C('Egg Sit', 'Back off when it rears. Hit it to un-chick you',
    M({ on: 'cd', cd: 11, first: 3, range: [0, 1.8], wind: 1, use: ['grab'], status: 'chicken', dmg: 6, p: { r: 1.7, color: '#ffe23d' },
      art: { hue: ['#ffe23d', '#ffffff', '#b88a50'], sound: [2200, 1500, .4, 'square', .05], boom: [300, 900, .3, 'square', .09],
        tell: { boxes: [['#fff6dc', .26, .34, .26, 0, 0, 0], ['#b88a50', .5, .08, .5, 0, -.18, 0]], move: (g, k, t) => { g.children[0].rotation.z = sin(t * 25) * .35 * k; } },
        after: { life: .6, y: .6, boxes: around(7, .4, 0, '#ffffff', .14, .1, .02), move: (g, k) => { g.scale.setScalar(1 + k * 2.5); g.position.y += .02; } },
        pose: (r, k, s) => { r.position.y += wound(k, s) * .35; r.rotation.x -= wound(k, s) * .4; grow(r, 1 + kick(s) * .2, 1 - kick(s) * .35); } },
      onFire: (A, ev) => linger(ev, 4.4),
      onTick: (A, ev, dt, s, m) => { if (alive(m) && mine(A, ev, 'chicken')) inhale(A, m.x, m.z, 2.2, 8, 1.2, dt); } }))
};

const CHOCO = {
  'choco:gumball': C('Chew On This', 'Weave between gumballs and their sticky strands',
    M({ on: 'cd', cd: 7.5, first: 2, range: [0, 7], wind: .8, use: ['spread'], status: 'goo', dmg: 8, p: { n: 3, arc: .5, speed: 5.5, len: 6, r: .3, color: '#ff5a8a' },
      art: { hue: ['#ff5a8a', '#5ad8ff', '#ffd23d', '#6ae04a'], sound: [600, 1500, .35, 'square', .07], boom: [1500, 600, .2, 'square', .08],
        tell: { boxes: [['#ff5a8a', .18, .18, .18, -.22, 0, 0], ['#5ad8ff', .18, .18, .18, 0, .1, 0], ['#ffd23d', .18, .18, .18, .22, 0, 0]], move: (g, k, t) => { g.children.forEach((c, i) => { c.position.y = abs(sin(t * 19 + i * 2)) * .24 * k; }); } },
        pose: (r, k, s, t) => { r.position.x += sin(t * 49) * .05 * wound(k, s); r.rotation.x -= kick(s) * .3; } },
      onShow: Object.assign(() => {}, { begin: (A, ev) => { ev.data.ends = [-1, 0, 1].map(i => { const a = ev.dir + i * .5; let d = 0; while (d < 6 && A.footing(ev.x + sin(a) * (d + .35), ev.z + cos(a) * (d + .35))) d += .35; return { x: ev.x + sin(a) * d, z: ev.z + cos(a) * d, t: d / 5.5 }; }); } }),
      onFire: (A, ev) => linger(ev, 4.5),
      onTick: (A, ev, dt, s) => {                                 // where each one lands, a strand stays
        for (const e of ev.data.ends ?? []) {
          if (s < e.t) continue;
          e.g ??= prop(A, ev, [['#ff8ab0', .8, .07, .8, 0, 0, 0, .8], ['#ff5a8a', .24, .26, .24, 0, .12, 0], ['#ffc8dc', .06, .5, .06, .22, .2, .1]], e.x, A.heightAt(e.x, e.z) + .1, e.z);
          if (A.inCircle(e.x, e.z, .5) && A.me.dodgeT <= 0) A.hit(ev, { dmg: 0 });
        }
      } })),

  'choco:mallow': C('S\'more', 'Skirt the melted pool. Roll twice to pull free',
    M({ on: 'cd', cd: 8.5, first: 2.5, range: [0, 4], wind: .8, use: ['puddle'], status: 'goo', dmg: 6, p: { at: 'self', r: 1.25, life: 5, dwell: .2, color: '#e8c8a0' },
      art: { hue: ['#fff6ee', '#e8a840', '#8a4a26'], sound: [500, 200, .6, 'sine', .08], boom: [300, 80, .3, 'sine', .12], up: 3,
        tell: { boxes: [['#fff6ee', .34, .34, .34, 0, 0, 0], ['#8a4a26', .42, .1, .42, 0, .2, 0], ['#8a4a26', .08, .22, .08, .2, .05, .1]], move: (g, k) => { g.scale.set(1 + k * .5, 1 - k * .5, 1 + k * .5); } },
        pose: (r, k, s) => grow(r, 1 + wound(k, s) * .35 + kick(s) * .3, 1 - wound(k, s) * .4 - kick(s) * .2) },
      onShow: Object.assign(() => {}, { begin: (A, ev, m) => { ev.data.hot = !!m && m.hp < m.max * .42; } }),
      onTick: (A, ev) => {                                        // toasted or fire nearby: the pool catches
        const d = ev.data, z = ev.zones?.[0];
        if (!z) return;
        if (!d.lit && (d.hot || A.mobs().some(o => alive(o) && /flamekin|candle|lantern|imp/.test(o.type) && hyp(o.x - z.x, o.z - z.z) < z.r + .8))) {
          d.lit = true;
          if (z.g) for (let i = 0; i < 6; i++) A.box(z.g, i % 2 ? '#ff6a1f' : '#ffb02e', .14, .34, .14, sin(i) * z.r * .65, .24, cos(i) * z.r * .65);
        }
        if (d.lit && !d.burnt && ev.done.has('hit') && mine(A, ev, 'goo')) { d.burnt = true; A.S.apply('burn', { src: ev.mob }); }
      } })),

  'choco:taffy': C('Pull Me', 'Roll through the rope ring. Beating them snaps it',
    M({ on: 'cd', cd: 8.5, first: 2.5, range: [0, 3], wind: .9, use: ['ring', 'pull'], status: 'tether', dmg: 9, p: { r: 3, inner: .7, life: .6, dist: 1.4, color: '#ff8ab0' },
      art: { hue: ['#ff8ab0', '#ffffff', '#e8283a'], sound: [300, 700, .8, 'triangle', .08], boom: [700, 200, .35, 'triangle', .1],
        tell: { y: .7, at: 'mob', boxes: [['#ffc8dc', 1.6, .12, .12, 0, 0, 0], ['#e8283a', .34, .34, .2, -.9, 0, 0], ['#e8283a', .34, .34, .2, .9, 0, 0]], move: (g, k, t) => { g.scale.x = 1 + k * .8; g.rotation.y = t * (2 + k * 8); } },
        pose: (r, k, s, t) => { grow(r, 1 + wound(k, s) * .35 - kick(s) * .2, 1 - wound(k, s) * .1); r.rotation.y += s < 0 ? 0 : (s < .8 ? s / .8 * TAU : 0); } } })),

  'choco:kettle': C('Hot Cocoa', 'Leave the spill. Soaked? Roll before you nod off',
    M({ on: 'cd', cd: 11, first: 3, range: [0, 4.5], wind: 1.1, use: ['lane', 'puddle'], status: 'sleep', dmg: 7, p: { len: 4.5, width: 1.6, at: 'tgt', r: 1.1, dwell: .1, color: '#c87a40' },
      art: { hue: ['#e8a870', '#5a2a12', '#fff0e8'], sound: [900, 1500, 1, 'sine', .08], boom: [200, 90, .5, 'sawtooth', .08], g: 10,
        tell: { boxes: [['#fff0e8', .16, .16, .16, -.12, 0, 0], ['#fff0e8', .22, .22, .22, .08, .24, 0], ['#fff0e8', .28, .28, .28, -.04, .56, 0]], move: (g, k, t) => { g.children.forEach((c, i) => { c.position.x = sin(t * 6 + i * 2) * .14; }); } },
        after: { life: .5, y: .2, boxes: [1, 2, 3, 4].map(i => ['#8a4a20', 1.4 - i * .1, .08, 1.1, 0, 0, i - .2]), move: (g, k) => g.scale.set(1, 1 - k * .8, .3 + min(1, k * 3) * .7) },
        pose: (r, k, s) => { r.rotation.x += s < 0 ? -.45 * k : .75 * kick(s, .7); } },
      onShow: Object.assign(() => {}, { begin: (A, ev) => { ev.move = { ...ev.move, status: undefined }; } }),      // drowsy first, asleep later
      onTick: (A, ev, dt, s) => {
        const d = ev.data;
        if (!ev.done.has('hit') && !ev.done.has('zone')) return;
        if (d.soaked === undefined) { d.soaked = s; linger(ev, s + 2); A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, 'Drowsy... Roll!', '#e8a870'); A.tone(400, 200, .5, 'sine', .09); }
        if (d.done) return;
        if (A.me.dodgeT > 0) { d.done = true; A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, 'Awake!', '#ffffff'); }
        else if (s - d.soaked > 1.5) { d.done = true; A.S.apply('sleep', { src: ev.mob }); }
        else { d.mug ??= prop(A, ev, [['#e8a870', .2, .2, .2, 0, 0, 0]], 0, 0, 0); d.mug.position.set(A.me.x, (A.me.y ?? 0) + 1.8 + sin(s * 7) * .08, A.me.z); }
        if (d.done && d.mug) d.mug.visible = false;
      } }))
};

const CHARGE = {
  'charge:drum': C('March!', 'Mash to stop marching. A friend can hit the drum',
    M({ on: 'cd', cd: 11, first: 3, range: [0, 3], wind: 1.2, use: ['ring', 'buff'], status: 'dance', dmg: 7, p: { r: 3.4, inner: .9, color: '#bfe8ff' },
      art: { hue: ['#f0e2c0', '#ffd23d', '#bfe8ff'], sound: [90, 70, .2, 'square', .16], boom: [70, 40, .5, 'sine', .22], speed: 6,
        tell: { boxes: [['#f0e2c0', .2, .2, .2, -.3, .1, 0], ['#8a5a34', .06, .4, .06, -.3, -.14, 0], ['#f0e2c0', .2, .2, .2, .3, .1, 0], ['#8a5a34', .06, .4, .06, .3, -.14, 0]], move: (g, k, t) => { g.children[0].position.y = .1 + abs(sin(t * 7)) * .3; g.children[2].position.y = .1 + abs(cos(t * 7)) * .3; } },
        pose: (r, k, s, t) => { const beat = abs(sin(t * 7)) ** 6 * wound(1, s); grow(r, 1 + beat * .2 + kick(s) * .3, 1 - beat * .18 - kick(s) * .2); } },
      onShow: (A, ev) => { const b = Math.floor(ev.t / .4); if (b !== ev.data.b) { ev.data.b = b; if (audible(A, ev)) A.tone(90, 60, .12, 'square', .14); } },
      onFire: (A, ev) => linger(ev, 3.2),
      onTick: (A, ev, dt, s, m) => {
        if (!mine(A, ev, 'dance')) return;
        if (!alive(m) || mobHurt(A, ev, .08)) { A.S.clear('dance'); return; }
        const dx = A.me.x - m.x, dz = A.me.z - m.z, d = hyp(dx, dz) || 1;
        A.moveMe(dx / d * .9 * dt, dz / d * .9 * dt);
      } })),

  'charge:quarrel': C('Snowman', 'Run from the burst or end up a snowman',
    M({ on: 'death', wind: 1.2, use: ['cloud'], status: 'ice', dmg: 10, p: { r: 2.2, life: 1, color: '#bfe8ff' },
      art: { hue: ['#ffffff', '#c8e4ff', '#8ab4f0'], sound: [700, 1500, 1, 'square', .06], boom: [400, 100, .3, 'sawtooth', .12], n: 46, speed: 7, up: 4, g: 9,
        tell: { at: 'self', y: .5, boxes: [['#eef6ff', .7, .7, .7, 0, 0, 0], ['#eef6ff', .44, .44, .44, 0, .55, 0], ['#ff7a1a', .14, .14, .14, 0, .9, 0], ['#d8283a', .34, .1, .34, -.3, .7, 0], ['#2a54c8', .34, .1, .34, .3, .7, 0]], move: (g, k, t) => { g.position.x += sin(t * 52) * .07 * k; g.scale.setScalar(.8 + k * .6); g.children[2].scale.setScalar(.14 + abs(sin(t * 27)) * .12); } },
        after: { life: .8, y: .6, boxes: around(12, .6, 0, '#ffffff', .2, .2, .2), move: (g, k) => { g.scale.set(1 + k * 3, 1, 1 + k * 3); g.rotation.y = k * 4; } },
        pose: () => {} } })),

  'charge:icecube': C('Cold Shoulder', 'Hold your shots at the shell. Do not let it touch',
    M({ on: 'cd', cd: 10, first: 2, range: [0, 6], wind: .8, use: ['reflect'], dmg: 0, p: { life: 2.5, color: '#c8f0ff' },
      art: { hue: ['#c8f0ff', '#ffffff'], sound: [1500, 2400, .6, 'sine', .07], boom: [2400, 1800, .2, 'square', .06],
        tell: { y: .9, at: 'front', boxes: [['#c8f0ff', .9, 1.1, .08, 0, 0, 0, .55], ['#ffffff', .1, .5, .1, -.24, .1, .06]] },
        pose: (r, k, s, t) => { r.position.x += sin(t * 37) * .03; grow(r, 1 + wound(k, s) * .15, 1 + wound(k, s) * .1); } } }),
    M({ on: 'cd', cd: 9, first: 3, range: [0, 1.7], wind: .9, use: ['grab'], status: 'ice', dmg: 8, p: { r: 1.6, arc: 1.4, color: '#8ab4f0' },
      art: { hue: ['#c8f0ff', '#8ab4f0'], sound: [2000, 700, .7, 'sine', .08], boom: [2000, 400, .25, 'square', .1],
        tell: { at: 'front', y: .8, boxes: [['#c8f0ff', .14, .44, .14, -.34, 0, 0], ['#c8f0ff', .14, .6, .14, 0, .06, .1], ['#c8f0ff', .14, .44, .14, .34, 0, 0]], move: (g, k) => { g.scale.y = k; } },
        pose: (r, k, s) => { r.rotation.x += s < 0 ? -.3 * k : .55 * kick(s); r.position.y += kick(s) * .2; } } }))
};

const HOARD = {
  'hoard:cobra': C('Coin Trance', 'Push the stick away from the glitter, or hit it',
    M({ on: 'cd', cd: 10, first: 2.5, range: [0, 5], wind: 1, use: ['field'], status: 'lure', dmg: 6, p: { r: 4, life: 3.2, dwell: .8, color: '#ffd23d' },
      art: { hue: ['#f0b830', '#ffe890', '#ffffff'], sound: [1600, 2400, .9, 'sine', .07], boom: [2400, 1600, .4, 'sine', .08],
        tell: { y: 1.8, at: 'mob', boxes: around(5, .5, 0, '#ffc62e', .18, .18, .05), move: (g, k, t) => { g.rotation.y = t * 3; g.position.x += sin(t * 4) * .3; } },
        pose: (r, k, s, t) => { r.rotation.z += sin(t * 4) * .28; grow(r, 1, 1 + wound(k, s) * .2); } },
      onFire: (A, ev) => { ev.data.coins = prop(A, ev, around(7, .9, 0, '#ffc62e', .2, .2, .06), ev.x, A.heightAt(ev.x, ev.z) + 1.3, ev.z); },
      onTick: (A, ev, dt, s, m) => { const g = ev.data.coins; if (!g) return; g.position.set((m?.x ?? ev.x) + sin(s * 3) * .25, A.heightAt(ev.x, ev.z) + 1.3, m?.z ?? ev.z); g.rotation.y = s * 2.5; g.children.forEach((c, i) => { c.rotation.y = s * 6 + i; c.position.y = sin(s * 5 + i) * .2; }); } })),

  'hoard:piggy': C('Deposit', 'Back off the gulp. Mash or shake him to get out',
    M({ on: 'cd', cd: 13, first: 4, range: [0, 1.8], wind: 1, use: ['grab'], status: 'swallow', dur: 3, dmg: 6, p: { r: 1.7, color: '#ff8ab4' },
      art: { hue: ['#ff8ab4', '#f0b830', '#ffe890'], sound: [500, 250, .8, 'square', .08], boom: [200, 900, .3, 'square', .1],
        tell: { boxes: [['#f0b830', .34, .34, .08, 0, 0, 0], ['#8a5a14', .1, .24, .1, 0, 0, 0]], move: (g, k, t) => { g.rotation.y = t * 9; } },
        pose: (r, k, s) => { r.rotation.x += s < 0 ? -.45 * k : .4 * kick(s); grow(r, 1 + kick(s) * .25, 1 - kick(s) * .2); } },
      onFire: (A, ev) => linger(ev, 4),
      onTick: (A, ev, dt, s, m) => {
        const d = ev.data, hold = A.S.current().hold, inside = hold?.key === 'swallow' && hold.src === ev.mob;
        if (inside) d.left = hold.left;
        else if (d.in && d.left > .3 && !d.paid) { d.paid = true; A.me.coins = (A.me.coins ?? 0) + 2; A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, '+2 coins', '#ffd23d'); }
        d.in = inside;
        if (!A.env.isHost?.() || !alive(m) || !victim(A, ev, 'swallow') || (d.sip = (d.sip ?? 1) - dt) > 0) return;
        d.sip = 1;
        A.env.heal?.(m, Math.max(1, Math.round(m.max * .05)));
        A.emit(m.x, (m.y ?? 0) + 1.5, m.z, ['#7aff9a', '#ffe890'], { n: 6, speed: 1, up: 2 });
      } })),

  'hoard:mitt': C('Golden Touch', 'Roll the pounce. A friend bumps the gold off you',
    M({ on: 'cd', cd: 11, first: 3, range: [0, 4.5], wind: .9, use: ['leap', 'grab'], status: 'stone', dmg: 12, p: { r: 1.1, color: '#ffd03a' },
      art: { hue: ['#f4bc34', '#ffe890', '#ffffff'], sound: [900, 1800, .7, 'sine', .08], boom: [1900, 2600, .35, 'sine', .11], n: 30, up: 4,
        tell: { boxes: [['#ffd03a', .4, .1, .34, 0, 0, 0], ['#ffd03a', .08, .08, .26, -.15, 0, .28], ['#ffd03a', .08, .08, .3, -.04, 0, .3], ['#ffd03a', .08, .08, .28, .07, 0, .29], ['#ffd03a', .08, .08, .22, .17, 0, .26]], move: (g, k, t) => { g.rotation.y = t * 7; g.rotation.x = -k; } },
        pose: (r, k, s, t) => { r.rotation.y += sin(t * 18) * .2 * wound(k, s); grow(r, 1 + wound(k, s) * .2 + kick(s) * .2, 1 - wound(k, s) * .25); } },
      onFire: (A, ev) => linger(ev, 3.2),
      onTick: (A, ev) => {
        const d = ev.data, hold = A.S.current().hold, on = hold?.key === 'stone' && hold.src === ev.mob;
        if (on) {
          d.left = hold.left;
          d.gold ??= prop(A, ev, [['#ffd03a', .74, 1.3, .6, 0, .68, 0, .5], ['#fff6b8', .12, .12, .03, -.2, 1.15, .32], ['#fff6b8', .08, .08, .03, .24, .5, .32]], 0, 0, 0);
          d.gold.visible = true; d.gold.position.set(A.me.x, A.me.y ?? 0, A.me.z);
        } else {
          if (d.gold) d.gold.visible = false;
          if (d.on && d.left > .3 && A.party().slice(1).some(q => toMe(A, q.x, q.z) < 1.3)) { A.me.coins = (A.me.coins ?? 0) + 3; A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, '+3 coins', '#ffd23d'); }
        }
        d.on = on;
      } }))
};

const HOURGLASS = {
  'hourglass:shark': C('Quicksand', 'Walk off the whirl before the sand opens',
    M({ on: 'cd', cd: 8.5, first: 3, range: [0, 6.5], wind: 1, use: ['burrow', 'pull'], status: 'goo', dmg: 12, p: { r: 1.35, time: .9, dist: 1, color: '#e8c488' },
      art: { hue: ['#e8c488', '#fff0d0', '#8a6a9a'], sound: [110, 220, 1.1, 'sawtooth', .09], boom: [220, 60, .45, 'sawtooth', .13], n: 40, speed: 5, up: 5, g: 12,
        tell: { at: 'spot', y: .2, boxes: [['#8a6a9a', .1, .5, .36, 1.1, .15, 0], ['#e8c488', .3, .1, .3, -.9, -.1, 0], ['#e8c488', .24, .1, .24, 0, -.1, .9], ['#e8c488', .2, .1, .2, 0, -.1, -1]], move: (g, k, t) => { g.rotation.y = t * (3 + k * 5); g.scale.setScalar(1.15 - k * .35); } },
        after: { life: .5, y: .2, boxes: around(8, 1, 0, '#e8c488', .3, .3, .3), move: (g, k) => g.scale.set(1 + k, 1 - k, 1 + k) },
        pose: (r, k, s) => { r.position.y += kick(s, .6) * .7; r.rotation.x -= kick(s, .6) * .8; grow(r, 1, 1 - wound(k, s) * .5); } },
      onShow: (A, ev, dt, m, k) => { if (k > .2) inhale(A, ev.x2, ev.z2, .3, 2.3, 1.2, dt); } })),

  'hourglass:rewinder': C('Deja Vu', 'Hit, then step back before time hiccups',
    M({ on: 'hurt', cd: 6.5, wind: .7, use: ['burst'], status: 'hiccup', dmg: 7, p: { at: 'self', r: 2.2, color: '#8ae8ff' },
      art: { hue: ['#8ae8ff', '#ffffff'], sound: [1500, 200, .65, 'sine', .08], boom: [200, 1500, .3, 'sine', .1],
        tell: { y: 1.9, at: 'mob', boxes: [['#8ae8ff', .5, .05, .05, 0, .26, 0], ['#8ae8ff', .5, .05, .05, 0, -.26, 0], ['#8ae8ff', .05, .5, .05, .26, 0, 0], ['#8ae8ff', .05, .5, .05, -.26, 0, 0], ['#ffffff', .05, .24, .05, 0, .1, 0], ['#ffffff', .18, .05, .05, .08, 0, 0]], move: (g, k, t) => { g.children[4].rotation.z = t * 14; } },
        pose: (r, k, s, t) => { r.position.x += sin(t * 61) * .07 * wound(k, s); r.rotation.y += sin(t * 47) * .25 * wound(k, s); } },
      onShow: (A, ev, dt, m) => { if (m?.rig?.cue) m.rig.cue.hist ??= []; },
      onFire: (A, ev, m) => {                                     // host: it goes back to where it was two seconds ago
        if (!A.env.isHost?.() || !alive(m)) return;
        const then = m.rig?.cue?.hist?.[0];
        let x = then ? then[1] : m.x - sin(m.face ?? 0) * 2, z = then ? then[2] : m.z - cos(m.face ?? 0) * 2;
        if (!A.footing(x, z)) return;
        if (then?.[3] > m.hp) A.env.heal?.(m, Math.ceil((then[3] - m.hp) * .5));
        A.emit(m.x, (m.y ?? 0) + .9, m.z, ['#8ae8ff', '#ffffff'], { n: 18, speed: 2, g: 0 });
        m.x = x; m.z = z;
        A.emit(x, A.heightAt(x, z) + .9, z, ['#8ae8ff', '#ffffff'], { n: 18, speed: 2, g: 0 });
      } }))
};

const EYES = {
  'eyes:owl': C('Hoo\'s Behind', 'Leave the mark behind you, or your controls flip',
    M({ on: 'cd', cd: 9, first: 2.5, range: [0, 7], wind: .9, use: ['blink'], status: 'reverse', dmg: 9, p: { time: .15, r: 1.1, color: '#c8a8ff' },
      art: { hue: ['#7a5a94', '#fff0d8', '#ffe86a'], sound: [520, 360, .7, 'sine', .1], boom: [360, 720, .25, 'sine', .11], g: 3,
        tell: { at: 'spot', y: 1.3, boxes: [['#ffe86a', .24, .24, .05, -.17, 0, 0], ['#ffe86a', .24, .24, .05, .17, 0, 0], ['#17121f', .1, .1, .06, -.17, 0, .02], ['#17121f', .1, .1, .06, .17, 0, .02]], move: (g, k, t) => { g.rotation.z = k * TAU; } },
        pose: (r, k, s) => { r.rotation.y += s < 0 ? k * TAU : 0; grow(r, 1 + kick(s) * .2, 1 - kick(s) * .2); } },
      onShow: Object.assign(() => {}, { begin: (A, ev) => {      // it lands on the far side of you (guests get the host's spot)
        if (!A.env.isHost?.()) return;
        const x = ev.x2 + sin(ev.dir) * 1.8, z = ev.z2 + cos(ev.dir) * 1.8;
        if (!A.footing(x, z)) return;
        ev.x2 = x; ev.z2 = z;
        remark(A, ev, [{ x, z, r: A.val(ev, 'blink', 'r') }]);
      } }) })),

  'eyes:winkworm': C('Wink', 'Turn your back on the wink',
    M({ on: 'cd', cd: 11, first: 3, range: [0, 4], wind: 1.3, use: ['cone'], status: 'sleep', dmg: 6, p: { r: 4.2, arc: .6, when: 'facing', color: '#d8a8ff' },
      art: { hue: ['#d8a8ff', '#fff0c8', '#ff3a5a'], sound: [600, 300, 1.2, 'sine', .08], boom: [300, 150, .6, 'sine', .1], g: 0, speed: 6,
        tell: { boxes: [['#fff0c8', .8, .46, .08, 0, 0, 0], ['#ff3a5a', .28, .3, .03, 0, 0, .06], ['#17121f', .08, .28, .02, 0, 0, .08], ['#6a2a7a', .84, .26, .05, 0, .34, .1], ['#6a2a7a', .84, .26, .05, 0, -.34, .1]], move: (g, k) => { g.scale.setScalar(.8 + k * .5); g.children[3].position.y = .36 - clamp((k - .6) * 2.5, 0, 1) * .24; g.children[4].position.y = -g.children[3].position.y; } },
        after: { life: .5, y: .8, boxes: [1, 2, 3, 4].map(i => ['#d8a8ff', i * .7, .07, .07, 0, 0, i]), move: (g, k) => g.scale.set(1, 1 - k * .8, .6 + k * .5) },
        pose: (r, k, s) => { r.rotation.x -= wound(k, s) * .3; grow(r, 1 + kick(s) * .25, 1 - kick(s) * .25); } } })),

  'eyes:nobody': C('Not There', 'Look straight at it to get your face back',
    M({ on: 'cd', cd: 12, first: 4, range: [0, 7], wind: 1, use: ['vanish', 'steal'], status: 'hatless+fog', dmg: 11, p: { life: 1.3, r: 1.3, color: '#8affb0' },
      art: { hue: ['#3a3252', '#8affb0'], sound: [90, 60, 1, 'triangle', .12], boom: [60, 200, .5, 'triangle', .13], g: 0, speed: 2,
        tell: { at: 'spot', y: 1.5, boxes: [['#f4fff0', .1, .1, .03, -.13, .1, 0], ['#f4fff0', .1, .1, .03, .13, .1, 0], ['#f4fff0', .34, .07, .03, 0, -.14, 0]], move: (g, k, t) => { g.visible = sin(t * (8 + k * 20)) > -.4; } },
        pose: (r, k, s) => { grow(r, 1 - wound(k, s) * .6, 1 + wound(k, s) * .3); r.rotation.z += kick(s) * .25; } },
      onFire: (A, ev) => linger(ev, 8),
      onTick: (A, ev, dt, s, m) => {
        const d = ev.data, on = mine(A, ev, 'hatless') || mine(A, ev, 'fog');
        if (!alive(m)) return;
        const away = Math.atan2(m.x - A.me.x, m.z - A.me.z) - (A.me.face ?? 0), off = abs(Math.atan2(sin(away), cos(away)));
        const c = m.rig?.cue;                                    // thin as paper when you stare straight at it, between times
        if (c && s > A.val(ev, 'vanish', 'life') + .3) { c.ttl = 3; c.k = 0; c.s = s; c.pose = r => { if (off < .5) r.scale.x *= .3; }; c.drive = false; }
        if (d.mask) d.mask.visible = on;
        if (!on) { d.seen = 0; return; }
        d.mask ??= prop(A, ev, [['#f4f2ea', .46, .42, .04, 0, 0, 0]], 0, 0, 0);
        d.mask.position.set(A.me.x + sin(A.me.face ?? 0) * .34, (A.me.y ?? 0) + 1.15, A.me.z + cos(A.me.face ?? 0) * .34); d.mask.rotation.y = A.me.face ?? 0;
        d.seen = off < .45 && toMe(A, m.x, m.z) < 6 ? (d.seen ?? 0) + dt : 0;
        if (d.seen > .8) { for (const key of ['hatless', 'fog']) if (mine(A, ev, key)) A.S.clear(key); A.floatText(A.me.x, (A.me.y ?? 0) + 2, A.me.z, 'Seen you!', '#8affb0'); }
      } }))
};

export const ABILITIES_C = {
  ...SLEEPER, ...BIRTHDAY, ...CLOCK, ...LEVIATHAN, ...CATHEDRAL, ...RAVE, ...CHESS, ...TOYBOX, ...LIBRARY,
  ...LIGHTHOUSE, ...MOON, ...BLADES, ...TITANWALK, ...CHOCO, ...CHARGE, ...HOARD, ...HOURGLASS, ...EYES
};
