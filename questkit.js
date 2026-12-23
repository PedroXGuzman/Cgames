// Saga quests (CONTRACT3_STORY 4.2-4.4): verb primitives, map sites, the quest director, NPC talk and babble, and a
// mock world so packet builders can run a quest headless. Host decides; guests draw from state numbers alone.
import { surfacesAt } from './layers.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const r2 = v => Math.round(v * 100) / 100;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const near = (a, b, r, h = 2.6) => dist(a, b) <= r && Math.abs((a.y ?? 0) - (b.y ?? 0)) <= h;
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const lcg = s => { let a = (s >>> 0) || 1; return () => (a = (Math.imul(a, 48271) >>> 0) % 2147483647 || 1) / 2147483647; };
const pid = q => hash(q?.peer ?? '?') % 999983 + 1;           // a goblin as a state number
const shuffled = (n, R) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const EMOTES = [null, 'DANCE', 'HELLO', 'HA-HA', 'GRRR'];

/* ---------- pixel icons, readable at 240px ---------- */
const BITS = {
  dance: '..####. ..#..#. ..#..#. ..#..#. ###.### ###.### .......', hello: '.#.#.#. .#.#.#. .#####. #######.######. .####.. .####..',
  laugh: '.#####. #.###.# ####### #.....# ##...## .#####. .......', grrr: '#.....# ##...## .#...#. ....... .#####. #.#.#.# .......',
  still: '..###.. ..###.. ...#... .#####. ...#... ..#.#.. .##.##.', attack: '.....## ....##. ...##.. #.##... .##.... ##.#... #......',
  roll: '..###.. .#...#. #....## #...### #...... .#...#. ..###..', star: '...#... ...#... ####### .#####. ..###.. .##.##. .#...#.',
  heart: '.##.##. ####### ####### .#####. ..###.. ...#... .......', skull: '.#####. ####### #.###.# ####### .#####. .#.#.#. .......',
  crown: '....... #..#..# ##.#.## ####### ####### ####### .......', moon: '..###.. .##.... ##..... ##..... ##..... .##.... ..###..',
  sun: '#..#..# .#...#. ..###.. #.###.# ..###.. .#...#. #..#..#', drop: '...#... ..###.. ..###.. .#####. .#####. .#####. ..###..',
  flame: '...#... ..##... ..###.. .####.. .##.##. .#...#. ..###..', leaf: '....##. ..####. .#####. #####.. ####... .##.... #......',
  fork: '#.#.#.. #.#.#.. #####.. .###... ..#.... ..#.... ..#....', bowl: '....... ....... ####### #.....# .#####. ..###.. .......',
  chair: '##..... ##..... ##..... ##..... ####### ##...## ##...##', bell: '...#... ..###.. .#####. .#####. .#####. ####### ...#...',
  eye: '....... ..###.. .#...#. #..#..# .#...#. ..###.. .......', key: '.###... .#.#... .###... ..#.... ..##... ..#.... ..##...',
  fish: '....... ..##..# .####.# #.##### .####.# ..##..# .......', note: '...###. ...#..# ...#... ...#... .###... ####... .##....',
  ghost: '..###.. .#####. #.#.### ####### ####### ####### #.#.#.#', cake: '...#... ...#... .#####. ####### #.#.#.# ####### .......',
  check: '....... ......# .....## #...##. ##.##.. .###... ..#....', cross: '#.....# .#...#. ..#.#.. ...#... ..#.#.. .#...#. #.....#'
};
// draw icon `name` centred at (x,y,z) on the xy plane, s wide, on kit builder l
export function icon(l, name, x, y, z, s, color) {
  const rows = (BITS[name] ?? BITS.star).replace(/\s+/g, '').match(/.{7}/g) ?? [];
  const c = s / 7;
  rows.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] === '#') l.box(x + (i - 3) * c, y + (3 - j) * c, z, c, c, .05, color); });
}
const EMOTE_ICON = ['still', 'dance', 'hello', 'laugh', 'grrr'];

/* ---------- small figures (NPC fallback, camp guests) ---------- */
export function folk(THREE, kit, { color = '#c8a8ff', skin = '#86e055', hat = 0 } = {}) {
  const rig = kit.rig(), body = rig.joint(undefined, 0, .6, 0), legs = [-.15, .15].map(x => rig.joint(body, x, -.2, 0));
  for (const l of legs) l.add([[0, -.17, 0, .2, .34, .23, '#4a3525', 'cloth'], [0, -.36, .04, .25, .1, .34, '#2e2018']]);
  body.add([[0, .03, 0, .56, .46, .36, color, 'cloth'], [0, -.18, 0, .59, .09, .38, '#3a2a1c'], [0, .26, 0, .48, .08, .4, '#fff0d8', 'cloth']]);
  const head = rig.joint(body, 0, .52, 0);
  head.add([[0, 0, 0, .6, .5, .52, skin], [0, -.07, .29, .14, .12, .12, '#4a8a34'], [-.14, .05, .265, .16, .15, .04, '#fff6c8'], [.14, .05, .265, .16, .15, .04, '#fff6c8'],
    [-.12, .04, .285, .08, .1, .03, '#1a0f0f'], [.12, .04, .285, .08, .1, .03, '#1a0f0f'], [0, -.17, .262, .24, .035, .02, '#3a1a1a'], [-.4, .03, 0, .26, .13, .08, skin], [.4, .03, 0, .26, .13, .08, skin]]);
  const hats = [[[0, .34, 0, .44, .2, .42, color, 'cloth'], [0, .48, 0, .26, .12, .26, color]], [[0, .29, 0, .78, .07, .72, '#c8a060', 'wood'], [0, .39, 0, .38, .18, .36, '#c8a060', 'wood']],
    [[0, .31, 0, .66, .12, .58, color], [-.26, .46, 0, .1, .22, .1, '#ffd23d'], [.26, .46, 0, .1, .22, .1, '#ffd23d'], [0, .46, 0, .1, .22, .1, '#ffd23d']], [[0, .34, 0, .5, .18, .48, '#f4f4f4'], [0, .52, 0, .58, .22, .56, '#ffffff', 'cloth']]];
  head.add(hats[((hat % 4) + 4) % 4]);
  const arms = [-.36, .36].map(x => rig.joint(body, x, .2, 0));
  for (const a of arms) a.add([[0, -.1, 0, .18, .24, .2, color, 'cloth'], [0, -.3, 0, .15, .2, .17, skin]]);
  rig.done();
  return { root: rig.root, rig, pose(t, mood = 'idle') {
    const b = Math.sin(t * 9);
    let y = .6 + Math.sin(t * 2.4) * .02, al = 0, ar = 0, zl = -.08, zr = .08, nod = 0, lean = 0, sw = 0;
    if (mood === 'talk') { al = -.7 + Math.sin(t * 7) * .35; zl = -.3; nod = b * .12; }
    else if (mood === 'cheer') { al = ar = -2.8; zl = -.4 - b * .25; zr = .4 + b * .25; y += Math.abs(Math.sin(t * 8)) * .28; nod = -.2; }
    else if (mood === 'sad') { nod = .35; lean = .16; al = ar = .1; y -= .05; }
    else if (mood === 'wave') { zr = 2.4 + Math.sin(t * 10) * .45; }
    else if (mood === 'walk') { sw = Math.sin(t * 10) * .8; al = -sw; ar = sw; y += Math.abs(Math.cos(t * 10)) * .07; lean = .1; }
    else if (mood === 'sit') { y = .46; al = ar = -.55; }
    body.position.y = y; body.rotation.x = lean; head.rotation.x = nod; head.rotation.z = Math.sin(t * .8) * .05;
    legs[0].rotation.x = mood === 'sit' ? -1.5 : sw; legs[1].rotation.x = mood === 'sit' ? -1.5 : -sw;
    arms[0].rotation.set(al, 0, zl); arms[1].rotation.set(ar, 0, zr);
  } };
}

/* ---------- places ---------- */
function floorAt(env, x, z, y) {
  const L = env.L;
  if (L?.active) return L.ground(x, z, y + 1.4)?.y ?? y;
  const h = env.ctx.heightAt?.(x, z);
  return Number.isFinite(h) ? h : y;
}
// 'a' | ['a', dx, dz, dy?] | {at:'a', dx, dz, dy} | {x, y, z}
function spot(env, s, dflt = 'a') {
  s ??= dflt;
  let name = s, dx = 0, dz = 0, dy = 0;
  if (Array.isArray(s)) [name, dx = 0, dz = 0, dy = 0] = s;
  else if (typeof s === 'object') {
    if (s.at === undefined) return { x: s.x, y: s.y ?? floorAt(env, s.x, s.z, 0), z: s.z };
    ({ at: name, dx = 0, dz = 0, dy = 0 } = s);
  }
  const b = env.site(name), x = b.x + dx, z = b.z + dz;
  return { x, y: (dx || dz ? floorAt(env, x, z, b.y) : b.y) + dy, z };
}
const isList = s => Array.isArray(s) && typeof s[1] !== 'number';
// n places: the ones given, then a tidy ring round the first
function spread(env, s, n, r = 3, dflt = 'a', turn = 0) {
  const out = (s == null ? [] : isList(s) ? s : [s]).map(v => spot(env, v, dflt));
  if (!out.length) out.push(spot(env, dflt));
  if (out.length >= n) return out;
  const c = out.length === 1 ? out.pop() : out[0];
  const want = n - out.length;
  for (let i = 0; i < want; i++) {
    const a = turn + i / want * TAU;
    let k = r, p;
    do { p = { x: c.x + Math.sin(a) * k, z: c.z + Math.cos(a) * k }; p.y = floorAt(env, p.x, p.z, c.y); k *= .7; } while (Math.abs(p.y - c.y) > 1.5 && k > .5);
    out.push(p);
  }
  return out;
}

/* ================= the frame every verb shares =================
   S[0] done, S[1] progress, S[2] fails, the rest belongs to the verb. */
function verb(env, p, size, build) {
  const { THREE, kit, ctx } = env;
  const S = new Array(size).fill(0), group = new THREE.Group(), color = p.color ?? '#ffd23d';
  const seen = { prog: 0, fails: 0, done: 0, first: true };
  const track = new Map();
  let swings = [], party = [], clock = 0, V = null;
  const host = () => ctx.isHost();
  const M = {
    S, group, color, env, p,
    n: () => Math.max(1, ctx.party().length),
    solo: () => ctx.party().length < 2,
    easy: () => S[2] >= 2,
    goblins: () => party,
    swings: () => swings,
    time: () => ctx.time?.() ?? clock,
    me: () => ctx.me,
    mine: () => pid(ctx.party()[0]),
    byPid: id => party.find(q => q.id === id),
    tone: (...a) => ctx.tone?.(...a),
    emit: (at, c, o) => ctx.emit?.(at.x, at.y, at.z, c, o),
    burst(at, c = color, n = 24) { ctx.emit?.(at.x, at.y + .8, at.z, [c, '#ffffff'], { n, speed: 4, up: 4, g: 8, life: 1, size: .13 }); },
    fail(n = 1) { S[2] += n; },
    // a mesh pair built from kit boxes, placed in the world
    prop(fn, at = { x: 0, y: 0, z: 0 }, parent = group) {
      const g = new THREE.Group(); g.position.set(at.x, at.y, at.z); parent.add(g);
      const b = kit.builder(1.6), l = kit.builder(1.6);
      fn(b, l); b.mesh(g, kit.MATS.prop); l.mesh(g, kit.MATS.propGlow);
      return g;
    },
    thing(at, fallback, spec = p.thing) {
      return M.prop(spec?.build ? (b, l) => spec.build(b, l) : fallback, at);
    },
    // a floor ring that can be dim or lit
    ring(at, r = 1.2, c = color) {
      const g = new THREE.Group(); g.position.set(at.x, at.y, at.z); group.add(g);
      const seg = Math.max(10, Math.round(r * 9)), w = TAU * r / seg * .7;
      const half = (tint, hi) => M.prop((b, l) => { for (let i = 0; i < seg; i++) { const a = i / seg * TAU; l.box(Math.sin(a) * r, hi, Math.cos(a) * r, w, .06, .2, tint, 'plain', 0, a, 0); } }, { x: 0, y: 0, z: 0 }, g);
      const dim = half('#8a7a9a', .04), lit = half(c, .07);
      lit.visible = false;
      return { g, lit(v) { lit.visible = !!v; dim.visible = !v; }, move(q) { g.position.set(q.x, q.y, q.z); }, show(v) { g.visible = !!v; } };
    },
    // a bouncing arrow that says "here"
    beacon(c = color) {
      const g = M.prop((b, l) => { for (const s of [-1, 1]) l.box(s * .22, .1, 0, .62, .17, .17, c, 'plain', 0, 0, s * .75); l.box(0, .55, 0, .17, .55, .17, c); });
      return { g, at(q, h = 3.1) { g.visible = !!q; if (q) { g.position.set(q.x, q.y + h + Math.sin(clock * 4) * .18, q.z); g.rotation.y = clock * 2; } } };
    },
    // a sign that turns to face you, standing behind its spot
    board(at, w = 3, h = 1.4) {
      const g = M.prop(b => { for (const s of [-1, 1]) b.box(s * (w / 2 - .1), 1.2, 0, .18, 2.4, .18, '#6b4a2a', 'wood'); b.box(0, 2.9, -.06, w + .3, h + .3, .1, '#3a2448', 'wood'); }, at);
      let face = null, key = null;
      return { g, show(k, draw) {
        if (k !== key) { key = k; if (face) { g.remove(face); face.traverse(o => o.geometry?.dispose()); } face = M.prop((b, l) => draw(l, b), { x: 0, y: 2.9, z: .05 }, g); }
        const me = ctx.me; g.rotation.y = Math.atan2(me.x - at.x, me.z - at.z);
      } };
    }
  };

  function sense(dt) {
    swings = ctx.swings?.() ?? [];
    party = ctx.party().filter(q => q.alive !== false).map(q => {
      const id = pid(q);
      let m = track.get(id);
      if (!m) track.set(id, m = { x: q.x, z: q.z, v: 0, emote: q.emote || 0, dodge: !!q.dodge, swing: q.swing ?? 0 });
      const v = Math.min(12, Math.hypot(q.x - m.x, q.z - m.z) / Math.max(.001, dt));
      m.v = m.v * .5 + v * .5;
      const onset = q.emote && q.emote !== m.emote ? q.emote : 0, rolled = !!q.dodge && !m.dodge;
      // without ctx.swings, fall back on each goblin's attack counter
      if (!ctx.swings && q.swing !== m.swing) swings.push({ peer: q.peer, x: q.x, y: q.y, z: q.z, face: q.face ?? 0 });
      Object.assign(m, { x: q.x, z: q.z, emote: q.emote || 0, dodge: !!q.dodge, swing: q.swing ?? 0 });
      return { ...q, id, speed: m.v, still: m.v < .9, onset, rolled };
    });
  }

  const mission = {
    setup() { env.group.add(group); V = build(M); },
    update(dt) {
      clock += dt;
      sense(dt);
      if (host() && !S[0]) V.tick(dt);
      // feedback from state changes alone, so guests hear and see the same
      if (seen.first) { seen.prog = S[1]; seen.fails = S[2]; seen.done = S[0]; seen.first = false; }
      if (S[1] > seen.prog) { M.tone(660, 990, .14, 'square', .07); const at = V.target?.(); if (at) M.burst(at); }
      if (S[2] > seen.fails) { M.tone(200, 90, .3, 'sawtooth', .1); ctx.shake?.(.15); if (S[2] === 2) ctx.toast?.('Taking it easier now'); }
      if (S[0] && !seen.done) { [523, 659, 784, 1046].forEach((f, i) => M.tone(f, f, .16, 'triangle', .1, i * .08)); M.burst(V.target?.() ?? ctx.me, color, 50); }
      seen.prog = S[1]; seen.fails = S[2]; seen.done = S[0];
      V.draw?.(dt, clock);
    },
    state: () => S.map(v => Number.isFinite(v) ? r2(v) : 0),
    apply(a) { for (let i = 0; i < S.length && i < a.length; i++) S[i] = a[i]; },
    done: () => S[0] === 1,
    hud: () => V?.hud?.() ?? '',
    target: () => V?.target?.() ?? null,
    camera: () => V?.camera?.() ?? null,
    frozen: () => !!V?.frozen?.(),
    // what a test goblin should do now: { go, emote, attack, roll, still }
    bot: (i, n) => party.length ? V?.bot?.(i, n) ?? null : null,
    dispose() { env.group.remove(group); group.traverse(o => o.geometry?.dispose()); V?.dispose?.(); }
  };
  return mission;
}

/* ---------- walking things along real floors ---------- */
function stepTo(env, m, to, speed, dt) {
  const L = env.L, d = dist(m, to);
  if (d < .05) return true;
  if (L?.active && L.walk) {
    let aim = to;
    if (m.path?.length) { if (dist(m, m.path[0]) < .5) m.path.shift(); aim = m.path[0] ?? to; }
    const x = m.x, z = m.z;
    L.walk(m, aim.x, aim.z, speed, dt);
    m.stuck = Math.hypot(m.x - x, m.z - z) < speed * dt * .25 ? (m.stuck ?? 0) + dt : 0;
    if (m.stuck > 1.2 && !m.path?.length) m.path = L.route({ x: m.x, y: m.y, z: m.z }, to) ?? [];
    return m.stuck < 6;
  }
  const k = Math.min(1, speed * dt / d);
  m.x += (to.x - m.x) * k; m.z += (to.z - m.z) * k; m.y = floorAt(env, m.x, m.z, m.y);
  return true;
}
// a polyline along the floor through the given places
function way(env, pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = out[out.length - 1], b = pts[i];
    const r = env.L?.active ? env.L.route(a, b, 16) : null;
    if (r?.length && dist(r[r.length - 1], b) < 2.5) out.push(...r.slice(0, -1));
    out.push(b);
  }
  const len = [0];
  for (let i = 1; i < out.length; i++) len.push(len[i - 1] + Math.max(.001, Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y, out[i].z - out[i - 1].z)));
  const total = len[len.length - 1];
  return { pts: out, total, at(s) {
    s = clamp(s, 0, total);
    let i = 1; while (i < out.length - 1 && len[i] < s) i++;
    const a = out[i - 1], b = out[i], k = (s - len[i - 1]) / (len[i] - len[i - 1]), dx = b.x - a.x, dz = b.z - a.z, h = Math.hypot(dx, dz) || 1;
    return { x: a.x + dx * k, y: a.y + (b.y - a.y) * k, z: a.z + dz * k, tx: dx / h, tz: dz / h, yaw: Math.atan2(dx, dz) };
  } };
}
const beam = (THREE, kit, parent, color, w = .12) => {
  const g = new THREE.Group(), b = kit.builder(1); b.box(0, 0, .5, w, w, 1, color); b.mesh(g, kit.MATS.glow); parent.add(g);
  return (a, c) => { g.visible = !!a; if (!a) return; const dx = c.x - a.x, dy = c.y - a.y, dz = c.z - a.z, h = Math.hypot(dx, dz); g.position.set(a.x, a.y, a.z); g.rotation.set(-Math.atan2(dy, h), Math.atan2(dx, dz), 0, 'YXZ'); g.scale.set(1, 1, Math.hypot(h, dy)); };
};
const up = (q, h) => ({ x: q.x, y: q.y + h, z: q.z });
const inFront = (s, t, r = 2.3) => { const d = dist(s, t); if (d > r || Math.abs((s.y ?? 0) - t.y) > 2.5) return false; if (d < 1.2 || s.face === undefined) return true; let a = Math.atan2(t.x - s.x, t.z - s.z) - s.face; a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) < 1.9; };

/* ========== the verbs ========== */
export const VERBS = {
  // reach a place, by way of others, maybe against a clock
  GO: (p, env) => verb(env, p, 4, M => {
    const S = M.S, pts = [...(p.via ?? []).map(v => spot(env, v)), spot(env, p.to ?? p.at, 'b')];
    const rings = pts.map(q => M.ring(q, 1.4)), mark = M.beacon();
    M.prop((b, l) => { for (const s of [-1, 1]) b.box(s * 1.5, 1.4, 0, .22, 2.8, .22, '#6b4a2a', 'wood'); l.box(0, 2.7, 0, 3.1, .34, .06, M.color); }, pts[pts.length - 1]);
    const secs = () => (p.before ?? 0) * (M.solo() ? 1.5 : 1);
    S[3] = secs();
    return {
      tick(dt) {
        if (p.before && S[2] < 2 && S[1] > 0) { S[3] -= dt; if (S[3] <= 0) { M.fail(); S[1] = 0; S[3] = secs(); return; } }
        if (M.goblins().some(q => near(q, pts[S[1]], 1.7))) { S[1]++; if (S[1] >= pts.length) { S[1] = pts.length; S[0] = 1; } }
      },
      draw() { rings.forEach((r, i) => r.lit(i <= S[1])); mark.at(S[0] ? null : pts[S[1]]); },
      hud: () => `${p.label ?? 'Get there'}${p.before && S[2] < 2 && S[1] ? ` · ${Math.ceil(S[3])}s` : pts.length > 1 ? ` ${S[1]}/${pts.length}` : ''}`,
      target: () => pts[Math.min(S[1], pts.length - 1)],
      bot: () => ({ go: pts[Math.min(S[1], pts.length - 1)] })
    };
  }),

  // stand on every pad at once; pads stay down a while for a lone goblin
  HOLD: (p, env) => verb(env, p, 10, M => {
    const S = M.S, pads = spread(env, p.pads ?? p.at, p.n ?? clamp(M.n(), 2, 3), 2.6).slice(0, 6);
    const rings = pads.map(q => M.ring(q, 1.1)), mark = M.beacon(), secs = p.secs ?? 1.5;
    const caps = pads.map(q => M.prop((b, l) => { b.box(0, .06, 0, 1.3, .12, 1.3, '#5a4a6a', 'stone'); l.box(0, .13, 0, .7, .04, .7, M.color); }, q));
    const latch = () => p.latch || M.solo() ? (M.easy() ? 12 : 6) : .2;
    return {
      tick(dt) {
        let lit = 0;
        pads.forEach((q, i) => {
          if (M.goblins().some(g => near(g, q, 1.15))) S[4 + i] = latch(); else if (S[4 + i] > 0) { S[4 + i] -= dt; if (S[4 + i] <= 0 && M.solo() && S[3] === 0 && pads.length > 1) M.fail(); }
          if (S[4 + i] > 0) lit++;
        });
        S[1] = lit;
        S[3] = lit === pads.length ? S[3] + dt : Math.max(0, S[3] - dt * 2);
        if (S[3] >= secs) S[0] = 1;
      },
      draw() { pads.forEach((q, i) => { rings[i].lit(S[4 + i] > 0 || S[0]); caps[i].position.y = q.y - (S[4 + i] > 0 ? .07 : 0); }); const i = pads.findIndex((q, k) => S[4 + k] <= 0); mark.at(S[0] || i < 0 ? null : pads[i]); },
      hud: () => `${p.label ?? 'Stand on the pads'} ${S[1]}/${pads.length}`,
      target: () => pads[Math.max(0, pads.findIndex((q, k) => S[4 + k] <= 0))],
      bot: (i, n) => { if (n >= pads.length) return { go: pads[i % pads.length], still: false }; const k = pads.findIndex((q, k) => S[4 + k] < 2); return { go: pads[k < 0 ? i % pads.length : k] }; }
    };
  }),

  // one special thing: walk onto it, emote to put it down
  CARRY: (p, env) => verb(env, p, 8, M => {
    const S = M.S, from = spot(env, p.at, 'a'), to = spot(env, p.to, 'b'), n = p.n ?? 1;
    const obj = M.thing(from, (b, l) => { b.box(0, .35, 0, .7, .7, .7, '#8a5a2b', 'wood'); l.box(0, .75, 0, .5, .1, .5, M.color); });
    const goal = M.ring(to, 1.5), home = M.ring(from, .9), mark = M.beacon();
    const put = q => { S[4] = q.x; S[5] = q.y; S[6] = q.z; };
    put(from);
    let cool = 0, last = null, v = { x: 0, z: 0 };
    const at = () => ({ x: S[4], y: S[5], z: S[6] });
    return {
      tick(dt) {
        cool -= dt;
        const c = S[3] ? M.byPid(S[3]) : null;
        if (!c) {
          if (S[3]) S[3] = 0;
          const g = cool <= 0 && M.goblins().find(q => near(q, at(), 1.15));
          if (g) { S[3] = g.id; M.tone(400, 700, .12, 'triangle', .1); }
        } else {
          const helper = M.goblins().some(q => q.id !== c.id && near(q, at(), 2.2));
          const k = Math.min(1, (p.heavy && !helper ? 2.6 : 9) * dt / Math.max(.001, dist(at(), c)));
          S[4] += (c.x - S[4]) * k; S[6] += (c.z - S[6]) * k; S[5] = c.y;
          if (c.rolled && p.fragile && !M.easy()) { M.fail(); S[3] = 0; put(from); cool = 1.2; }
          else if (c.rolled || c.onset || dist(at(), c) > 5) { S[3] = 0; put({ x: S[4], y: floorAt(env, S[4], S[6], S[5]), z: S[6] }); cool = 1.4; }
        }
        if (near(at(), to, 1.5)) { S[1]++; S[3] = 0; cool = 1; if (S[1] >= n) { S[0] = 1; put(to); } else put(from); }
      },
      draw(dt, t) {
        const mine = S[3] && S[3] === M.mine(), c = S[3] && M.byPid(S[3]), me = M.me();
        obj.position.set(S[4], S[5] + (c && !p.heavy ? 1.75 : S[3] || S[0] ? .05 : Math.sin(t * 3) * .08 + .08), S[6]);
        obj.rotation.y = c ? Math.atan2(c.x - S[4], c.z - S[6]) : 0;
        goal.lit(S[3] || S[0]); home.lit(!S[3] && !S[0]);
        mark.at(S[0] ? null : S[3] ? to : at(), S[3] ? 3.1 : 2.2);
        // a heavy thing slows its carrier unless a friend takes the other end
        if (mine && p.heavy && !S[0] && last && !M.goblins().some(q => q.id !== S[3] && near(q, at(), 2.2))) {
          v.x = v.x * .7 + (me.x - last.x) / Math.max(.001, dt) * .3; v.z = v.z * .7 + (me.z - last.z) / Math.max(.001, dt) * .3;
          if (Math.hypot(v.x, v.z) < 8) env.ctx.push?.(-v.x * .55, -v.z * .55);
        }
        last = { x: me.x, z: me.z };
      },
      hud: () => `${p.label ?? 'Carry ' + (p.thing?.name ?? 'it')}${n > 1 ? ` ${S[1]}/${n}` : ''}${p.fragile && !M.easy() && S[3] ? ' · do not Roll' : ''}`,
      target: () => S[3] ? to : at(),
      bot: (i) => { const c = S[3] && M.byPid(S[3]); if (!c) return { go: i ? { x: S[4] + 2 * i, y: S[5], z: S[6] + 2 } : at() }; const me = M.goblins().find(q => q.id === S[3]); return { go: to, leader: S[3], slow: p.heavy && me && dist(me, at()) > 2.5 }; }
    };
  }),

  // put your body against it
  PUSH: (p, env) => verb(env, p, 7, M => {
    const S = M.S, path = (p.path ?? [p.at, p.to ?? 'b']).map((v, i) => spot(env, v, i ? 'b' : 'a')), n = p.n ?? 1;
    const obj = M.thing(path[0], (b, l) => { b.box(0, .7, 0, 1.4, 1.4, 1.4, '#a0785a', 'wood'); b.box(0, .7, 0, 1.5, .18, 1.5, '#6a4a2a', 'wood'); l.box(0, 1.42, 0, .6, .05, .6, M.color); });
    const goal = M.ring(path[path.length - 1], 1.5), mark = M.beacon(), dots = [];
    for (let i = 1; i < path.length; i++) for (let k = 1; k < 8; k++) dots.push({ x: lerp(path[i - 1].x, path[i].x, k / 8), y: lerp(path[i - 1].y, path[i].y, k / 8), z: lerp(path[i - 1].z, path[i].z, k / 8) });
    M.prop((b, l) => { for (const d of dots) l.box(d.x, d.y + .04, d.z, .2, .04, .2, '#c8a860'); });
    const put = q => { S[4] = q.x; S[5] = q.y; S[6] = q.z; };
    put(path[0]);
    const at = () => ({ x: S[4], y: S[5], z: S[6] });
    const ahead = () => path[Math.min(S[3] + 1, path.length - 1)];
    return {
      tick(dt) {
        const o = at(), t = ahead(), d = Math.hypot(t.x - o.x, t.z - o.z) || 1, dx = (t.x - o.x) / d, dz = (t.z - o.z) / d;
        const push = M.goblins().filter(g => near(g, o, 1.9) && (g.x - o.x) * dx + (g.z - o.z) * dz < .15).length;
        if (!push) return;
        const step = Math.min(d, 1.8 * (1 + .3 * (push - 1)) * dt);
        S[4] += dx * step; S[6] += dz * step; S[5] += (t.y - S[5]) * step / d;
        if (d - step < .15) {
          S[3]++;
          if (S[3] >= path.length - 1) { S[1]++; if (S[1] >= n) { S[0] = 1; S[3] = path.length - 2; } else { S[3] = 0; put(path[0]); } }
        }
      },
      draw() { const t = ahead(); obj.position.set(S[4], S[5], S[6]); obj.rotation.y = Math.atan2(t.x - S[4], t.z - S[6]) * (S[0] ? 0 : 1); goal.lit(S[0]); const d = Math.hypot(t.x - S[4], t.z - S[6]) || 1; mark.at(S[0] ? null : { x: S[4] - (t.x - S[4]) / d * 1.5, y: S[5], z: S[6] - (t.z - S[6]) / d * 1.5 }, 2.2); },
      hud: () => `${p.label ?? 'Push ' + (p.thing?.name ?? 'it')}${n > 1 ? ` ${S[1]}/${n}` : ` ${Math.round(100 * (S[0] ? 1 : S[3] / (path.length - 1)))}%`}`,
      target: at,
      bot: (i) => { const o = at(), t = ahead(), d = Math.hypot(t.x - o.x, t.z - o.z) || 1; return { go: { x: o.x - (t.x - o.x) / d * 1.25 + (t.z - o.z) / d * (i % 3 - 1) * .7 * (i ? 1 : 0), y: o.y, z: o.z - (t.z - o.z) / d * 1.25 - (t.x - o.x) / d * (i % 3 - 1) * .7 * (i ? 1 : 0) } }; }
    };
  }),

  // strike the targets, in any order or a shown one
  HIT: (p, env) => verb(env, p, 5, M => {
    const S = M.S, many = p.n ?? Math.max(3, M.n() + 1);
    const at = spread(env, p.targets ?? p.at, p.targets && isList(p.targets) ? p.targets.length : many, 3.2).slice(0, 12), n = at.length;
    const order = Array.isArray(p.order) ? p.order : p.order ? shuffled(n, env.R) : null, times = p.times ?? 1, goal = n * times;
    const TINT = ['#ff5a5a', '#5aa8ff', '#ffd23d', '#6ae86a', '#d880ff', '#ff9a3d', '#5ae8d8', '#ffffff'];
    const tint = i => order ? TINT[i % 8] : M.color;
    const things = at.map((q, i) => M.thing(q, (b, l) => { b.box(0, .6, 0, .35, 1.2, .35, '#7a6a8a', 'stone'); b.box(0, .05, 0, .8, .1, .8, '#5a4a6a', 'stone'); l.box(0, 1.35, 0, .45, .45, .45, tint(i)); }));
    const ticks = at.map(q => M.prop((b, l) => icon(l, 'check', 0, 0, 0, .7, '#8aff8a'), up(q, 2.1)));
    const rings = at.map((q, i) => M.ring(q, 1, tint(i))), mark = M.beacon(), wob = at.map(() => 0);
    let board = null;
    if (order) board = M.board({ x: at.reduce((s, q) => s + q.x, 0) / n, y: at[0].y, z: Math.min(...at.map(q => q.z)) - 2.5 }, Math.max(3, goal * .7), 1.1);
    const next = () => order ? order[S[1] % n] : at.findIndex((q, i) => !(S[3] >> i & 1));
    const hits = new Array(n).fill(0);
    let was = 0;
    return {
      tick() {
        for (const s of M.swings()) {
          const i = at.findIndex(q => inFront(s, q));
          if (i < 0 || S[3] >> i & 1) continue;
          if (order) {
            if (i !== order[S[1] % n]) { if (!M.easy()) { M.fail(); S[1] = 0; S[3] = 0; hits.fill(0); } continue; }
            S[1]++; if (times === 1) S[3] |= 1 << i; else if (++hits[i] >= times) S[3] |= 1 << i;
          } else { S[1]++; if (++hits[i] >= times) S[3] |= 1 << i; }
          if (S[1] >= goal) { S[0] = 1; break; }
        }
      },
      draw(dt, t) {
        for (let i = 0; i < n; i++) {
          const on = !!(S[3] >> i & 1);
          if (M.swings().some(s => inFront(s, at[i]))) wob[i] = .4;
          wob[i] = Math.max(0, wob[i] - dt);
          things[i].rotation.z = Math.sin(t * 40) * wob[i] * .5;
          rings[i].lit(on || (order && M.easy() && i === next())); ticks[i].visible = on; ticks[i].rotation.y = t;
        }
        was = S[3];
        board?.show('o' + S[1], l => { for (let k = 0; k < goal; k++) { const x = (k - (goal - 1) / 2) * .65; l.box(x, 0, 0, .5, .5, .05, TINT[order[k % n] % 8]); if (k < S[1]) icon(l, 'check', x, 0, .05, .4, '#101018'); } });
        const k = next(); mark.at(S[0] || k < 0 ? null : order && !M.easy() ? null : at[k]);
      },
      hud: () => `${p.label ?? (order ? 'Strike in the shown order' : 'Strike them')} ${S[1]}/${goal}`,
      target: () => at[Math.max(0, next())],
      bot: (i, m) => { const open = at.map((q, k) => k).filter(k => !(S[3] >> k & 1)); if (order) return i ? null : { go: at[next()], attack: true, reach: 1.6 }; const k = open[i % Math.max(1, open.length)] ?? 0; return { go: at[k], attack: true, reach: 1.6 }; }
    };
  }),

  // bat it back when it arrives
  VOLLEY: (p, env) => verb(env, p, 11, M => {
    const S = M.S, from = spot(env, p.from ?? p.at, 'a'), goal = spot(env, p.goal ?? p.to, 'b'), n = p.n ?? 3;
    const ball = M.thing(from, (b, l) => { l.box(0, 0, 0, .55, .55, .55, M.color); l.box(0, 0, 0, .7, .3, .3, '#ffffff'); l.box(0, 0, 0, .3, .7, .3, '#ffffff'); });
    M.prop(b => { b.box(0, .5, 0, .9, 1, .9, '#4a3a5a', 'metal'); b.box(0, 1.15, 0, 1.2, .3, 1.2, '#6a5a7a', 'metal'); }, from);
    const hoop = M.prop((b, l) => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; l.box(Math.sin(a) * 1.1, 1.6 + Math.cos(a) * 1.1, 0, .46, .2, .2, M.color, 'plain', 0, 0, -a); } b.box(0, .25, 0, .25, .5, .25, '#6b4a2a', 'wood'); }, goal);
    hoop.rotation.y = Math.atan2(from.x - goal.x, from.z - goal.z);
    const land = M.ring(from, 1.3);
    const dur = () => (M.solo() ? 2.8 : 2.2) + (M.easy() ? 1 : 0), win = () => M.easy() ? .65 : .4;
    const A = () => ({ x: S[5], y: S[6], z: S[7] }), B = () => ({ x: S[8], y: S[9], z: S[10] });
    const fly = (a, b) => { S[5] = a.x; S[6] = a.y; S[7] = a.z; S[8] = b.x; S[9] = b.y; S[10] = b.z; };
    fly(from, from);
    return {
      tick(dt) {
        S[4] += dt;
        const near_ = M.goblins().filter(g => dist(g, from) < 26);
        if (S[3] === 0) {
          if (S[4] > 1.2 && near_.length) { const g = near_[S[1] % near_.length]; fly(up(from, 1.4), { x: g.x, y: g.y + .8, z: g.z }); S[3] = 1; S[4] = 0; M.tone(300, 600, .15, 'triangle', .1); }
        } else if (S[3] === 1) {
          const late = S[4] - dur();
          if (late > -win() && M.swings().some(s => dist(s, B()) < 2.6)) { fly(B(), up(goal, 1.6)); S[3] = 2; S[4] = 0; M.tone(500, 1200, .12, 'square', .09); }
          else if (late > win()) { M.fail(); S[3] = 0; S[4] = 0; }
        } else if (S[4] >= 1.1) { S[1]++; S[3] = 0; S[4] = .4; if (S[1] >= n) S[0] = 1; }
      },
      draw(dt, t) {
        ball.visible = S[3] > 0 && !S[0];
        const u = clamp(S[4] / (S[3] === 1 ? dur() : 1.1), 0, 1.1), a = A(), b = B();
        ball.position.set(lerp(a.x, b.x, u), lerp(a.y, b.y, u) + Math.max(-.4, Math.sin(u * Math.PI)) * (S[3] === 1 ? 3.4 : 2), lerp(a.z, b.z, u));
        ball.rotation.set(t * 7, t * 5, 0);
        land.show(S[3] === 1); if (S[3] === 1) { land.move({ x: b.x, y: b.y - .8, z: b.z }); land.lit(S[4] > dur() - win()); }
      },
      hud: () => `${p.label ?? 'Bat it back'} ${S[1]}/${n}`,
      target: () => S[3] === 1 ? { x: S[8], y: S[9] - .8, z: S[10] } : from,
      bot: () => S[3] === 1 ? { go: { x: S[8], y: S[9] - .8, z: S[10] }, attack: S[4] > dur() - .25, reach: 9 } : { go: { x: from.x, y: from.y, z: from.z + 4 } }
    };
  }),

  // it follows you, flees you or mirrors you
  LEAD: (p, env) => verb(env, p, 3 + 4 * 4, M => {
    const S = M.S, mode = p.mode ?? 'follow', n = Math.min(4, p.n ?? 1), cue = p.cue ?? 2;
    const start = spread(env, p.from ?? p.at, n, 1.8), to = spot(env, p.to, 'b');
    const actors = start.map((q, i) => ({ x: q.x, y: q.y, z: q.z, r: .35, fresh: 0, last: null,
      g: M.thing(q, (b, l) => { b.box(0, .5, 0, .7, .55, .9, p.actorColor ?? '#f4f0e8', 'fur'); b.box(0, .85, .5, .45, .42, .4, '#3a2a3a'); for (const x of [-.22, .22]) for (const z of [-.28, .28]) b.box(x, .12, z, .14, .26, .14, '#3a2a3a'); for (const s of [-1, 1]) l.box(s * .1, .9, .71, .09, .09, .03, '#fff2a8'); }, p.actor ?? p.thing), }));
    const goal = M.ring(to, 1.7), mark = M.beacon(), cues = actors.map(a => M.prop((b, l) => icon(l, EMOTE_ICON[cue], 0, 0, 0, .7, M.color), up(a, 1.9)));
    actors.forEach((a, i) => { S[3 + i * 4] = a.x; S[4 + i * 4] = a.y; S[5 + i * 4] = a.z; });
    const wait = new Array(n).fill(0);
    const lead = i => S[6 + i * 4];
    return {
      tick(dt) {
        actors.forEach((a, i) => {
          if (lead(i) === -1) return;
          let moved = true;
          if (mode === 'follow') {
            let c = lead(i) ? M.byPid(lead(i)) : null;
            const caller = M.goblins().find(g => near(g, a, 5) && g.onset === cue) ?? (cue === 2 ? M.goblins().find(g => near(g, a, 1.7) && g.still) : null);
            wait[i] = caller && !c ? wait[i] + dt : 0;
            if (caller && !c && (caller.onset === cue || wait[i] > .8)) { c = caller; S[6 + i * 4] = c.id; a.fresh = 0; M.tone(500, 800, .12, 'sine', .1); }
            if (c) {
              a.fresh += dt;
              if (cue !== 2) { if (M.goblins().some(g => g.id === c.id && (g.onset === cue || g.emote === cue))) a.fresh = 0; if (a.fresh > (M.easy() ? 14 : 7)) { S[6 + i * 4] = 0; M.fail(); return; } }
              const d = dist(a, c);
              if (d > 1.1 + i * .25 && (d < 10 || M.easy())) moved = stepTo(env, a, c, 3.8, dt);
            } else if (lead(i)) S[6 + i * 4] = 0;
          } else if (mode === 'flee') {
            const g = M.goblins().reduce((b, g) => !b || dist(g, a) < dist(b, a) ? g : b, null);
            if (g && dist(g, a) < 4.5) { const d = dist(g, a) || 1, k = M.easy() ? .6 : 0, ex = (a.x - g.x) / d * (1 - k) + (to.x - a.x) / (dist(a, to) || 1) * k, ez = (a.z - g.z) / d * (1 - k) + (to.z - a.z) / (dist(a, to) || 1) * k; stepTo(env, a, { x: a.x + ex * 2, y: a.y, z: a.z + ez * 2 }, M.easy() ? 2.4 : 3, dt); a.path = null; }
          } else {
            const g = M.goblins()[i % Math.max(1, M.goblins().length)];
            if (g && a.last) { const dx = -(g.x - a.last.x), dz = g.z - a.last.z, d = Math.hypot(dx, dz); if (d > 1e-4 && d < 1.5) stepTo(env, a, { x: a.x + dx, y: a.y, z: a.z + dz }, d / dt, dt); }
            a.last = g ? { x: g.x, z: g.z } : null;
          }
          if (!moved) { const c = M.byPid(lead(i)); if (c) { M.burst(a); a.x = c.x; a.y = c.y; a.z = c.z; a.stuck = 0; a.path = null; } }
          S[3 + i * 4] = a.x; S[4 + i * 4] = a.y; S[5 + i * 4] = a.z;
          if (near(a, to, M.easy() ? 3 : 2.3)) { S[6 + i * 4] = -1; S[1]++; if (S[1] >= n) S[0] = 1; }
        });
      },
      draw(dt, t) {
        actors.forEach((a, i) => {
          if (!env.ctx.isHost()) { const k = Math.min(1, dt * 12); a.x += (S[3 + i * 4] - a.x) * k; a.y = S[4 + i * 4]; a.z += (S[5 + i * 4] - a.z) * k; }
          const dx = a.x - a.g.position.x, dz = a.z - a.g.position.z, moving = Math.hypot(dx, dz) > .004;
          if (moving) a.g.rotation.y = Math.atan2(dx, dz);
          a.g.position.set(a.x, a.y + (moving ? Math.abs(Math.sin(t * 11)) * .12 : 0), a.z);
          cues[i].visible = mode === 'follow' && !lead(i) && !S[0]; cues[i].position.set(a.x, a.y + 2 + Math.sin(t * 4) * .1, a.z); cues[i].rotation.y = Math.atan2(M.me().x - a.x, M.me().z - a.z);
        });
        goal.lit(S[0]); mark.at(S[0] ? null : to);
      },
      hud: () => `${p.label ?? (mode === 'flee' ? 'Herd it home' : mode === 'mirror' ? 'It copies you, mirrored' : cue === 2 ? 'Say HELLO and lead' : EMOTES[cue] + ' to lead')} ${S[1]}/${n}`,
      target: () => { const i = actors.findIndex((a, k) => !lead(k)); return mode === 'follow' && i >= 0 ? actors[i] : to; },
      bot: (i) => {
        const k = actors.findIndex((a, j) => lead(j) !== -1); if (k < 0) return null;
        const a = actors[k], me = M.goblins()[i] ?? M.goblins()[0];
        if (mode === 'flee') { const d = dist(a, to) || 1, side = i ? (i % 2 ? 1.6 : -1.6) : 0; return { go: { x: a.x + (a.x - to.x) / d * 2.6 - (a.z - to.z) / d * side, y: a.y, z: a.z + (a.z - to.z) / d * 2.6 + (a.x - to.x) / d * side } }; }
        if (mode === 'mirror') return { go: { x: me.x - (to.x - a.x), y: me.y, z: me.z + (to.z - a.z) }, direct: true };
        if (i) return null;
        const free = actors.findIndex((a, j) => !lead(j));
        if (free >= 0) return dist(me, actors[free]) < 2.5 ? { go: actors[free], emote: cue, pulse: true } : { go: actors[free], reach: 2 };
        return { go: to, emote: cue !== 2 ? cue : 0, pulse: true, slow: dist(me, a) > 6 };
      }
    };
  }),

  // move only while they are not looking
  SNEAK: (p, env) => verb(env, p, 6, M => {
    const S = M.S, to = spot(env, p.to, 'b'), home = spot(env, p.from ?? p.at, 'a');
    const eyes = spread(env, p.watchers ?? [{ x: to.x, y: to.y, z: to.z - 2.5 }], p.watchers ? 1 : 1, 0);
    const [watch, blind] = p.cycle ?? [2.4, 3.2];
    const bl = () => blind * (M.solo() ? 1.3 : 1) * (M.easy() ? 1.5 : 1);
    const guards = eyes.map(q => {
      const g = M.thing(q, b => { b.box(0, 1, 0, 1.1, 2, .9, '#5a4a6a', 'stone'); b.box(0, 2.45, 0, 1.4, .9, 1.1, '#6a5a7a', 'stone'); }, p.watcher);
      const lids = ['#4a3a5a', '#ffd23d', '#ff3a3a'].map((c, k) => M.prop((b, l) => { if (!k) l.box(0, 0, 0, 1, .1, .05, '#a898c8'); else { l.box(0, 0, 0, 1, k === 1 ? .2 : .56, .05, '#fff6e0'); l.box(0, 0, .04, .3, k === 1 ? .18 : .4, .03, c); } }, { x: 0, y: 2.45, z: .6 }, g));
      return { g, lids, q };
    });
    const safe = M.ring(home, 2.6, '#7ae8ff'), goal = M.ring(to, 1.6), mark = M.beacon(), sweep = guards.map(g => beam(env.THREE, env.kit, M.group, '#ff5a5a', .22));
    let caughtSeen = 0;
    return {
      tick(dt) {
        S[3] += dt;
        const phase = S[1];
        if (phase === 0 && S[3] > bl() - .9) S[1] = 1;
        else if (phase === 1 && S[3] > bl()) { S[1] = 2; S[3] = 0; }
        else if (phase === 2 && S[3] > watch) { S[1] = 0; S[3] = 0; }
        if (S[1] === 2 && S[3] > (M.easy() ? .65 : .4)) {
          const g = M.goblins().find(g => !g.still && dist(g, home) > 2.7 && eyes.some(e => dist(g, e) < (p.range ?? 34)) && !(p.safe ?? []).some(s => near(g, spot(env, s), 1.6)));
          if (g && (g.id !== S[4] || S[3] - (guards.last ?? 0) > .7 || S[3] < guards.last)) { guards.last = S[3]; S[4] = g.id; S[5]++; M.fail(); }
        }
        if (M.goblins().some(g => near(g, to, 1.8))) S[0] = 1;
      },
      draw(dt, t) {
        for (let k = 0; k < guards.length; k++) {
          const G = guards[k]; G.g.rotation.y = Math.atan2(home.x - G.q.x, home.z - G.q.z);
          G.lids.forEach((l, i) => l.visible = i === S[1]);
          sweep[k](S[1] === 2 && !S[0] ? up(G.q, 2.45) : null, up(home, .4));
        }
        if (S[5] > caughtSeen) { caughtSeen = S[5]; if (S[4] === M.mine()) { env.ctx.place?.(home.x, home.y, home.z, Math.atan2(to.x - home.x, to.z - home.z)); env.ctx.hold?.(.7); env.ctx.toast?.('Seen! Back you go'); } }
        safe.lit(S[1] > 0); goal.lit(S[0]); mark.at(S[0] ? null : to);
        if (S[1] === 1 && M.lastPhase !== 1) M.tone(880, 880, .12, 'square', .08);
        M.lastPhase = S[1];
      },
      hud: () => `${p.label ?? 'Sneak across'} · ${S[1] === 2 ? 'FREEZE' : S[1] === 1 ? 'about to look...' : 'go'}`,
      target: () => to,
      bot: () => S[1] || S[3] > bl() - 1.2 ? { still: true } : { go: to }
    };
  }),

  // ride the mount; where you stand steers it
  RIDE: (p, env) => verb(env, p, 9, M => {
    const S = M.S, ends = (p.path ?? [p.at, p.to ?? 'b']).map((v, i) => spot(env, v, i ? 'b' : 'a')), road = way(env, ends);
    const mount = M.thing(ends[0], (b, l) => { b.box(0, .14, 0, 2.6, .26, 2.8, '#b8864a', 'wood'); for (const s of [-1, 1]) b.box(s * 1.35, .3, 0, .2, .34, 2.8, '#6a4a2a', 'wood'); l.box(0, .3, 1.35, 2.4, .08, .12, M.color); }, p.mount ?? p.thing);
    const choose = p.steer === 'choose', k = p.n ?? (choose ? 2 : 4);
    const rings = [...Array(k).keys()].map(i => ({ s: road.total * (i + 1) / (k + 1), lat: env.R() < .5 ? -1.1 : 1.1 }));
    const marks = rings.map(r => { const q = road.at(r.s), x = q.x + q.tz * r.lat, z = q.z - q.tx * r.lat; return M.prop((b, l) => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; l.box(Math.sin(a) * .7, 1.3 + Math.cos(a) * .7, 0, .42, .14, .12, M.color, 'plain', 0, 0, -a); } b.box(0, .3, 0, .12, .6, .12, '#6b4a2a', 'wood'); }, { x, y: q.y, z }); });
    marks.forEach((m, i) => m.rotation.y = road.at(rings[i].s).yaw);
    const goal = M.ring(ends[ends.length - 1], 1.8), mark = M.beacon();
    const pos = () => { const q = road.at(S[3]); return { ...q, x: q.x + q.tz * S[4], z: q.z - q.tx * S[4] }; };
    const put = () => { const q = pos(); S[5] = q.x; S[6] = q.y; S[7] = q.z; };
    put();
    let prev = null;
    return {
      tick(dt) {
        const o = pos(), riders = M.goblins().filter(g => near(g, o, 2.1, 2));
        if (riders.length) {
          const lean = riders.reduce((s, g) => s + (g.x - o.x) * o.tz - (g.z - o.z) * o.tx + S[4], 0) / riders.length;
          S[4] += (clamp(lean * 1.5, -1.4, 1.4) - S[4]) * Math.min(1, dt * 1.6);
          const before = S[3];
          S[3] = Math.min(road.total, S[3] + 2.4 * dt);
          rings.forEach((r, i) => {
            if (before < r.s && S[3] >= r.s) {
              const hit = Math.abs(S[4] - r.lat) < (M.easy() ? 1.6 : 1);
              if (hit) { S[8] = S[8] | 1 << i; S[1]++; } else if (choose && !M.easy()) { S[3] = Math.max(0, r.s - 5); M.fail(); }
            }
          });
        }
        put();
        if (S[3] >= road.total) S[0] = 1;
      },
      draw(dt, t) {
        const q = road.at(S[3]);
        mount.position.set(S[5], S[6] + Math.sin(t * 5) * .03, S[7]); mount.rotation.set(0, q.yaw, -S[4] * .05, 'YXZ');
        rings.forEach((r, i) => marks[i].visible = S[3] < r.s + .5 && !(S[8] >> i & 1));
        // riders drift with it on their own device
        const me = M.me();
        if (prev && !S[0] && Math.hypot(me.x - S[5], me.z - S[7]) < 2.1 && Math.abs(me.y - S[6]) < 2) {
          const vx = (S[5] - prev.x) / Math.max(.001, dt), vz = (S[7] - prev.z) / Math.max(.001, dt);
          if (Math.hypot(vx, vz) < 9) env.ctx.push?.(vx, vz);
        }
        prev = { x: S[5], z: S[7] };
        goal.lit(S[0]); mark.at(S[0] || Math.hypot(me.x - S[5], me.z - S[7]) < 2 ? null : { x: S[5], y: S[6], z: S[7] });
      },
      hud: () => `${p.label ?? (choose ? 'Ride: stand on the lantern side' : 'Ride: stand left or right to steer')} ${Math.round(100 * S[3] / road.total)}%`,
      target: () => ({ x: S[5], y: S[6], z: S[7] }),
      camera: () => ({ dist: 8.5, pitch: .8 }),
      bot: (i) => { const q = pos(), r = rings.find(r => r.s > S[3]); const lat = r ? r.lat : 0; return { go: { x: q.x + q.tz * (lat - S[4]) * .8 + q.tx * .4, y: q.y, z: q.z - q.tx * (lat - S[4]) * .8 + q.tz * .4 }, ride: true }; }
    };
  }),

  // shift your weight to tip the deck toward the flag
  LEAN: (p, env) => verb(env, p, 8, M => {
    const S = M.S, c = spot(env, p.deck && typeof p.deck !== 'function' ? p.deck : p.at, 'a'), n = p.n ?? 3, R = p.radius ?? 3.2;
    const deck = M.thing(c, (b, l) => { b.box(0, .05, 0, R * 1.7, .1, R * 1.7, '#a87a4a', 'wood'); b.box(0, .045, 0, R * 1.9, .08, R * .9, '#8a5a3a', 'wood'); b.box(0, .04, 0, R * .9, .07, R * 1.9, '#8a5a3a', 'wood'); }, p.build ? { build: p.build } : p.thing);
    const goals = []; let a0 = env.R() * TAU;
    for (let i = 0; i < n; i++) { a0 += 1.7 + env.R() * 2.6; goals.push({ x: Math.sin(a0), z: Math.cos(a0) }); }
    const flag = M.prop((b, l) => { b.box(0, .8, 0, .14, 1.6, .14, '#6b4a2a', 'wood'); l.box(.4, 1.4, 0, .7, .45, .06, M.color); }, c);
    const ball = M.prop((b, l) => { l.box(0, .4, 0, .5, .5, .5, '#7ae8ff'); }, c), rim = M.ring(c, R);
    const g = () => goals[Math.min(n - 1, S[1])];
    return {
      tick(dt) {
        const on = M.goblins().filter(q => near(q, c, R + .2));
        const tx = on.reduce((s, q) => s + (q.x - c.x), 0) / Math.max(1, on.length) / (R * .6), tz = on.reduce((s, q) => s + (q.z - c.z), 0) / Math.max(1, on.length) / (R * .6);
        const k = Math.min(1, dt * 4); S[3] += (clamp(tx, -1, 1) - S[3]) * k; S[4] += (clamp(tz, -1, 1) - S[4]) * k;
        const good = on.length && Math.hypot(S[3] - g().x * .7, S[4] - g().z * .7) < (M.easy() ? .7 : .45);
        S[5] = good ? S[5] + dt : Math.max(0, S[5] - dt);
        S[6] += on.length && !good ? dt : 0;
        if (S[6] > 14) { S[6] = 0; M.fail(); }
        if (S[5] >= (p.secs ?? .9)) { S[5] = 0; S[6] = 0; S[1]++; if (S[1] >= n) S[0] = 1; }
      },
      draw(dt, t) {
        deck.rotation.set(S[4] * .06, 0, -S[3] * .06);
        const G = g(); flag.position.set(c.x + G.x * R * .9, c.y + Math.sin(t * 5) * .1, c.z + G.z * R * .9);
        ball.position.set(c.x + S[3] * R * .75, c.y, c.z + S[4] * R * .75); ball.scale.setScalar(1 + S[5] * .5);
        flag.visible = !S[0]; rim.lit(S[5] > 0 || S[0]);
      },
      hud: () => `${p.label ?? 'Lean toward the flag'} ${S[1]}/${n}`,
      target: () => ({ x: c.x + g().x * R * .6, y: c.y, z: c.z + g().z * R * .6 }),
      bot: (i) => ({ go: { x: c.x + g().x * R * .48 + (i % 2) * .3, y: c.y, z: c.z + g().z * R * .48 }, reach: .3 })
    };
  }),

  // up and up: waymarks along a climb, or a riser where the floor is flat
  CLIMB: (p, env) => verb(env, p, 6, M => {
    const S = M.S;
    let pts = p.route ? p.route.map(v => spot(env, v)) : [spot(env, p.at, 'a'), ...(p.to ? [spot(env, p.to)] : [])];
    if (p.riser || pts.length < 2) {
      const c = pts[0], steps = p.n ?? 3, H = 1.5;
      const pad = M.thing(c, (b, l) => { b.box(0, -.1, 0, 2.4, .2, 2.4, '#6ac84a', 'leaf'); l.box(0, .02, 0, .8, .03, .8, M.color); }, p.riser && p.riser.build ? p.riser : p.thing);
      const vine = M.prop(b => { b.box(0, .5, 0, .3, 1, .3, '#3a8a34', 'bark'); }, { x: c.x, y: c.y, z: c.z - 1.3 });
      M.prop((b, l) => { for (let i = 1; i <= steps; i++) { b.box(-1.7, i * H, 0, .9, .16, 1.2, '#8a5a2b', 'wood'); icon(l, 'roll', -1.7, i * H + .55, .05, .6, M.color); } b.box(-2.2, steps * H / 2, -.3, .22, steps * H + .4, .22, '#6b4a2a', 'bark'); }, c);
      const mark = M.beacon();
      let waited = 0;
      return {
        tick(dt) {
          const on = M.goblins().filter(g => dist(g, c) < 1.6 && g.y > c.y + S[3] - 1.2 && g.y < c.y + S[3] + 1.4);
          if (!on.length) { S[3] = Math.max(0, S[3] - dt * 2); return; }
          const ledge = Math.min(steps, S[1] + 1) * H;
          if (S[3] < ledge) S[3] = Math.min(ledge, S[3] + dt * 1.2);
          else { waited += dt; if (on.some(g => g.rolled || M.swings().length) || waited > (M.easy() ? 1.5 : 30)) { waited = 0; S[1]++; if (S[1] >= steps) S[0] = 1; } }
        },
        draw() {
          pad.position.set(c.x, c.y + S[3], c.z); vine.scale.set(1, Math.max(.1, S[3]), 1);
          const me = M.me();
          if (dist(me, c) < 1.5 && me.y > c.y + S[3] - 1.2 && me.y < c.y + S[3] + 1.4 && (S[3] > .05 || S[0])) env.ctx.pin?.({ x: me.x, y: c.y + S[3] + .02, z: me.z, face: me.face });
          mark.at(S[0] ? null : { x: c.x, y: c.y + S[3], z: c.z });
        },
        hud: () => `${p.label ?? (S[3] >= Math.min(steps, S[1] + 1) * H ? 'Roll to grab the ledge' : 'Ride the riser up')} ${S[1]}/${steps}`,
        target: () => ({ x: c.x, y: c.y + S[3], z: c.z }),
        bot: () => ({ go: { x: c.x, y: c.y + S[3], z: c.z }, reach: .8, roll: S[3] >= Math.min(steps, S[1] + 1) * H - .01, pulse: true, ride: true })
      };
    }
    const flags = pts.slice(1).map(q => M.prop((b, l) => { b.box(0, .9, 0, .14, 1.8, .14, '#6b4a2a', 'wood'); l.box(.45, 1.55, 0, .8, .5, .06, M.color); }, q));
    const rings = pts.slice(1).map(q => M.ring(q, 1.4)), mark = M.beacon();
    S[1] = 0;
    return {
      tick() { if (M.goblins().some(g => near(g, pts[S[1] + 1], 1.8, 1.4))) { S[1]++; if (S[1] >= pts.length - 1) S[0] = 1; } },
      draw(dt, t) { rings.forEach((r, i) => r.lit(i < S[1])); flags.forEach((f, i) => f.rotation.y = i < S[1] ? t * 3 : 0); mark.at(S[0] ? null : pts[S[1] + 1]); },
      hud: () => `${p.label ?? 'Climb'} ${S[1]}/${pts.length - 1}`,
      target: () => pts[Math.min(S[1] + 1, pts.length - 1)],
      bot: () => ({ go: pts[Math.min(S[1] + 1, pts.length - 1)] })
    };
  }),

  // act on the beat
  BEAT: (p, env) => verb(env, p, 6, M => {
    const S = M.S, c = spot(env, p.at, 'a'), act = p.act ?? 'attack', goal = p.hits ?? p.n ?? 4;
    const per = () => 60 / (p.bpm ?? (act === 'stand' ? 36 : 48));
    const pads = act === 'stand' ? [{ ...c, x: c.x - 1.1 }, { ...c, x: c.x + 1.1 }] : [c];
    M.thing(c, (b, l) => { b.box(0, .7, -1.6, 1.8, 1.4, .9, '#8a3a5a', 'cloth'); b.box(0, 1.45, -1.6, 1.9, .12, 1, '#f4ecd8', 'cloth'); for (const s of [-1, 1]) b.box(s * .95, .7, -1.6, .14, 1.5, 1, '#c8a85a', 'metal'); }, p.thing);
    const rings = pads.map(q => M.ring(q, 1.1)), pulse = M.ring(c, 1.1, '#ffffff'), board = M.board({ x: c.x, y: c.y, z: c.z - 2.6 }, 1.8, 1.4);
    pulse.lit(true);
    const win = () => M.easy() ? .48 : .32;
    let ticked = null;
    S[4] = -1; S[5] = -1;
    return {
      tick() {
        const T = per(), t = M.time(), k = Math.round(t / T), err = t - k * T;
        const close = M.goblins().filter(g => near(g, c, 4.5));
        if (Math.abs(err) <= win() && S[4] !== k) {
          const ok = act === 'attack' ? M.swings().some(s => dist(s, c) < 4.5) : act === 'roll' ? close.some(g => g.rolled) : close.some(g => dist(g, pads[((k % 2) + 2) % 2]) < 1);
          if (ok) { S[4] = k; S[1]++; S[3] = 0; if (S[1] >= goal) S[0] = 1; }
        }
        const gone = err > win() ? k : k - 1;
        if (S[5] !== gone) { if (S[5] >= 0 && close.length && S[4] !== gone && ++S[3] >= 4) { S[3] = 0; M.fail(); } S[5] = gone; }
      },
      draw() {
        const T = per(), t = M.time(), k = Math.floor(t / T), f = t / T - k, on = Math.min(f, 1 - f) * T <= win(), next = (k + 1) % 2;
        pulse.g.scale.setScalar(1 + (1 - f) * 1.7); pulse.move(pads[act === 'stand' ? next : 0]); pulse.show(!S[0]);
        rings.forEach((r, i) => r.lit(S[0] || (on && (act !== 'stand' || i === Math.round(t / T) % 2))));
        if (k !== ticked) { ticked = k; if (!S[0] && dist(M.me(), c) < 12) { M.tone(k % 4 ? 520 : 780, 500, .07, 'square', .07); M.emit(up(c, 1.7), M.color, { n: 3, speed: 1, up: 2, life: .5, size: .1 }); } }
        board.show('b' + act, l => icon(l, act === 'stand' ? 'still' : act, 0, 0, 0, 1.2, M.color));
      },
      hud: () => `${p.label ?? (act === 'attack' ? 'Strike on the beat' : act === 'roll' ? 'Roll on the beat' : 'Step on the lit pad on the beat')} ${S[1]}/${goal}`,
      target: () => c,
      bot: (i) => {
        const T = per(), t = M.time(), k = Math.round(t / T), err = t - k * T, coming = err > .2 ? k + 1 : k;
        const at = act === 'stand' ? pads[coming % 2] : { x: c.x + i * .5, y: c.y, z: c.z + .5 };
        return { go: at, attack: act === 'attack' && !i && Math.abs(err) < .2, roll: act === 'roll' && !i && Math.abs(err) < .2, reach: act === 'stand' ? .25 : 1 };
      }
    };
  }),

  // answer with emotes, never against a clock
  POSE: (p, env) => verb(env, p, 5, M => {
    const S = M.S, c = spot(env, p.at, 'a');
    const seq = p.seq ?? [0, 1, 2].map(() => 1 + (env.R() * 4 | 0));
    const ring = M.ring(c, 2.6), board = M.board({ x: c.x, y: c.y, z: c.z - 2.8 }, seq.length * 1.05 + .2, 1.2), mark = M.beacon();
    let hold = 0;
    return {
      tick(dt) {
        const on = M.goblins().filter(g => near(g, c, 2.8));
        const want = seq[S[1]];
        if (want === 0) { hold = on.length && on.every(g => g.still && !g.emote) ? hold + dt : 0; if (hold > 2) { hold = 0; S[1]++; } }
        else {
          const g = on.find(g => g.onset);
          if (g) { if (on.some(g => g.onset === want)) S[1]++; else { M.fail(); if (p.mirror && !M.easy()) S[1] = 0; } }
        }
        if (S[1] >= seq.length) { S[1] = seq.length; S[0] = 1; }
      },
      draw(dt, t) {
        ring.lit(S[0] || M.goblins().some(g => near(g, c, 2.8)));
        board.show('p' + S[1], l => seq.forEach((e, i) => { const x = (i - (seq.length - 1) / 2) * 1.05; icon(l, EMOTE_ICON[e], x, 0, 0, i === S[1] ? .95 : .7, i < S[1] ? '#8aff8a' : i === S[1] ? M.color : '#8a7aa8'); }));
        mark.at(S[0] || dist(M.me(), c) < 3 ? null : c);
      },
      hud: () => `${p.label ?? 'Answer'}: ${S[0] ? 'yes!' : seq[S[1]] ? 'emote ' + EMOTES[seq[S[1]]] : 'bow (stand still)'} ${S[1]}/${seq.length}`,
      target: () => c,
      bot: (i) => ({ go: { x: c.x + i * .7, y: c.y, z: c.z + .6 }, emote: i ? 0 : seq[Math.min(S[1], seq.length - 1)], pulse: true, reach: .8, still: seq[S[1]] === 0 })
    };
  }),

  // stand on your answer
  PICK: (p, env) => verb(env, p, 6, M => {
    const S = M.S, c = spot(env, p.at, 'a');
    const sets = Array.isArray(p.rounds) ? p.rounds : Array(p.rounds ?? 1).fill(p.options ?? [{ icon: 'star', right: true }, { icon: 'skull' }, { icon: 'moon' }]);
    const orders = sets.map(o => shuffled(o.length, env.R)), m = Math.max(...sets.map(o => o.length));
    const pads = [...Array(m).keys()].map(i => { const x = c.x + (i - (m - 1) / 2) * 2.6; return { x, y: floorAt(env, x, c.z, c.y), z: c.z }; });
    const rings = pads.map(q => M.ring(q, 1.05)), board = p.prompt ? M.board({ x: c.x, y: c.y, z: c.z - 3 }, 1.8, 1.4) : null;
    let shown = [], key = -1, stepped = true;
    const opt = i => sets[Math.min(sets.length - 1, S[1])][orders[Math.min(sets.length - 1, S[1])][i]];
    const rightPad = () => { const o = sets[Math.min(sets.length - 1, S[1])]; return pads[orders[Math.min(sets.length - 1, S[1])].findIndex(k => o[k].right)]; };
    S[3] = -1;
    return {
      tick(dt) {
        const i = pads.findIndex((q, i) => i < sets[S[1]].length && M.goblins().some(g => near(g, q, 1.1) && g.still));
        if (S[5] === 1) { if (!M.goblins().some(g => pads.some(q => near(g, q, 1.1)))) S[5] = 0; return; }
        if (i !== S[3]) { S[3] = i; S[4] = 0; return; }
        if (i < 0) return;
        S[4] += dt;
        if (S[4] < 1.5) return;
        S[4] = 0; S[5] = 1;
        if (opt(i).right) { S[1]++; if (S[1] >= sets.length) { S[0] = 1; S[1] = sets.length; } } else M.fail();
      },
      draw(dt, t) {
        if (key !== S[1] + 100 * (M.easy() ? 1 : 0)) {
          key = S[1] + 100 * (M.easy() ? 1 : 0);
          for (const g of shown) { M.group.remove(g); g.traverse(o => o.geometry?.dispose()); }
          shown = sets[Math.min(sets.length - 1, S[1])].map((_, i) => {
            const o = opt(i), dim = M.easy() && !o.right;
            return M.prop((b, l) => { b.box(0, .6, 0, .16, 1.2, .16, '#6b4a2a', 'wood'); b.box(0, 1.9, -.06, 1.4, 1.4, .1, '#3a2448', 'wood'); if (typeof o.icon === 'function') o.icon(b, l); else icon(l, o.icon ?? 'star', 0, 1.9, .03, 1.1, dim ? '#5a4a68' : o.color ?? M.color); }, { x: pads[i].x, y: pads[i].y, z: pads[i].z - 1.3 });
          });
        }
        rings.forEach((r, i) => { r.lit(S[3] === i || S[0]); r.g.scale.setScalar(S[3] === i ? 1 - S[4] / 1.5 * .35 : 1); });
        board?.show('q' + S[1], (l, b) => { const q = Array.isArray(p.prompt) ? p.prompt[Math.min(S[1], p.prompt.length - 1)] : p.prompt; if (typeof q === 'function') q(b, l); else icon(l, q, 0, 0, 0, 1.2, '#ffffff'); });
      },
      hud: () => `${p.label ?? 'Stand on your answer'}${sets.length > 1 ? ` ${S[1]}/${sets.length}` : ''}`,
      target: () => c,
      bot: (i) => S[5] === 1 ? { go: { x: c.x, y: c.y, z: c.z + 3 }, reach: .5 } : i ? { go: { x: c.x + i, y: c.y, z: c.z + 3 } } : { go: rightPad(), reach: .3 }
    };
  }),

  // turn mirrors, pipes or horns until the line reaches the end
  AIM: (p, env) => verb(env, p, 11, M => {
    const S = M.S, from = spot(env, p.from, p.at ?? 'a'), to = spot(env, p.to, 'b');
    const list = p.mirrors ?? [{ at: ['a', 4, -2] }, { at: ['b', -4, 2] }];
    const mirrors = list.slice(0, 8).map(m => ({ q: spot(env, m.at ?? m), steps: m.steps ?? 4 }));
    mirrors.forEach(m => { m.right = env.R() * m.steps | 0; m.start = (m.right + 1 + (env.R() * (m.steps - 1) | 0)) % m.steps; });
    mirrors.forEach((m, i) => S[3 + i] = m.start);
    const nodes = [from, ...mirrors.map(m => m.q), to];
    const views = mirrors.map(m => M.thing(m.q, (b, l) => { b.box(0, .5, 0, .3, 1, .3, '#8a7452', 'metal'); b.box(0, 1.4, -.08, 1.2, 1.2, .14, '#c8a85a', 'metal'); l.box(0, 1.4, .02, .95, .95, .06, '#cdefff'); l.box(0, 1.4, .5, .12, .12, .9, M.color); }));
    M.prop((b, l) => { b.box(0, .6, 0, .7, 1.2, .7, '#6a5a7a', 'stone'); l.box(0, 1.4, 0, .45, .45, .45, M.color); }, from);
    const orb = M.prop((b, l) => { l.box(0, 1.4, 0, .9, .9, .9, '#8a7aa8'); }, to), lit = M.prop((b, l) => { l.box(0, 1.4, 0, 1, 1, 1, M.color); l.box(0, 1.4, 0, 1.4, .3, .3, '#ffffff'); l.box(0, 1.4, 0, .3, 1.4, .3, '#ffffff'); }, to);
    const rays = nodes.slice(1).map(() => beam(env.THREE, env.kit, M.group, M.color, .14)), rings = mirrors.map(m => M.ring(m.q, 1.1)), mark = M.beacon();
    const ang = (i, notch) => Math.atan2(nodes[i + 2].x - nodes[i + 1].x, nodes[i + 2].z - nodes[i + 1].z) + (notch - mirrors[i].right) * TAU / mirrors[i].steps;
    let hold = 0, turned = 0;
    return {
      tick(dt) {
        for (const s of M.swings()) {
          const i = mirrors.findIndex(m => inFront(s, m.q));
          if (i < 0) continue;
          if (S[3 + i] === mirrors[i].right && ++turned > 1) M.fail();
          S[3 + i] = (S[3 + i] + 1) % mirrors[i].steps; M.tone(700, 900, .06, 'square', .07);
        }
        S[1] = mirrors.filter((m, i) => S[3 + i] === m.right).length;
        hold = S[1] === mirrors.length ? hold + dt : 0;
        if (hold > .5) S[0] = 1;
      },
      draw(dt, t) {
        let go = true;
        rays[0](up(from, 1.4), up(nodes[1], 1.4));
        mirrors.forEach((m, i) => {
          const a = ang(i, S[3 + i]), good = S[3 + i] === m.right;
          views[i].rotation.y = a;
          const end = good ? up(nodes[i + 2], 1.4) : { x: m.q.x + Math.sin(a) * 4, y: m.q.y + 1.4, z: m.q.z + Math.cos(a) * 4 };
          rays[i + 1](go ? up(m.q, 1.4) : null, end);
          go = go && good; rings[i].lit(good);
        });
        lit.visible = go; orb.visible = !go; lit.rotation.y = t * 2;
        const i = mirrors.findIndex((m, k) => S[3 + k] !== m.right); mark.at(S[0] || i < 0 ? null : mirrors[i].q);
      },
      hud: () => `${p.label ?? 'Strike to turn: send the light across'} ${S[1]}/${mirrors.length}`,
      target: () => mirrors[Math.max(0, mirrors.findIndex((m, k) => S[3 + k] !== m.right))].q,
      bot: (i) => { if (i) return null; const k = mirrors.findIndex((m, j) => S[3 + j] !== m.right); return k < 0 ? null : { go: mirrors[k].q, attack: true, pulse: true, reach: 1.5, every: .5 }; }
    };
  }),

  // walk a line round the posts in order
  WIND: (p, env) => verb(env, p, 3, M => {
    const S = M.S, posts = spread(env, p.posts ?? p.at, p.posts && isList(p.posts) ? p.posts.length : p.n ?? 3, 3.5), k = posts.length, goal = k * (p.loops ?? 1) + 1;
    const views = posts.map(q => M.thing(q, (b, l) => { b.box(0, .8, 0, .34, 1.6, .34, '#6b4a2a', 'wood'); b.box(0, 1.65, 0, .5, .14, .5, '#8a6a3a', 'wood'); }));
    const nums = posts.map((q, i) => M.prop((b, l) => { for (let n = 0; n <= i; n++) l.box((n - i / 2) * .24, 0, 0, .16, .16, .16, M.color); }, up(q, 2)));
    const lines = [...Array(goal).keys()].map(() => beam(env.THREE, env.kit, M.group, p.rope ?? '#ff5a7a', .12)), mark = M.beacon();
    const post = i => posts[i % k];
    return {
      tick() { if (M.goblins().some(g => near(g, post(S[1]), 1.6))) { S[1]++; if (S[1] >= goal) S[0] = 1; } },
      draw() {
        for (let i = 0; i < goal; i++) {
          if (i < S[1] - 1) lines[i](up(post(i), 1.1 + i * .02), up(post(i + 1), 1.1 + i * .02));
          else if (i === S[1] - 1 && !S[0]) { const g = M.goblins().reduce((b, g) => !b || dist(g, post(i)) < dist(b, post(i)) ? g : b, null); lines[i](g ? up(post(i), 1.1) : null, g ? up(g, .7) : null); }
          else lines[i](null);
        }
        mark.at(S[0] ? null : post(S[1]), 2.7);
      },
      hud: () => `${p.label ?? 'Wind the line round the posts'} ${S[1]}/${goal}`,
      target: () => post(S[1]),
      bot: (i) => i ? null : { go: post(S[1]), reach: 1.3 }
    };
  }),

  // walk a shape until it is all painted
  TRACE: (p, env) => verb(env, p, 6, M => {
    const S = M.S, c = spot(env, p.at, 'a'), shape = p.shape ?? [[-4, 3], [0, -4], [4, 3], [-5, -1], [5, -1], [-4, 3]];
    let pts = [];
    for (let i = 1; i < shape.length; i++) { const [ax, az] = shape[i - 1], [bx, bz] = shape[i], d = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(d / 1.1)); for (let j = i > 1 ? 1 : 0; j <= k; j++) pts.push([ax + (bx - ax) * j / k, az + (bz - az) * j / k]); }
    if (pts.length > 60) pts = pts.filter((_, i) => i % Math.ceil(pts.length / 60) === 0);
    pts = pts.map(([x, z]) => ({ x: c.x + x, y: floorAt(env, c.x + x, c.z + z, c.y), z: c.z + z }));
    const { THREE } = env, n = pts.length, need = Math.ceil(n * .92);
    const geo = new THREE.BoxGeometry(.55, .05, .55), mat = new THREE.MeshBasicMaterial({ color: '#ffffff' }), mesh = new THREE.InstancedMesh(geo, mat, n), dummy = new THREE.Object3D(), col = new THREE.Color();
    mesh.frustumCulled = false; M.group.add(mesh);
    const got = i => (S[3 + (i / 30 | 0)] >>> (i % 30)) & 1;
    const paint = () => { pts.forEach((q, i) => { dummy.position.set(q.x, q.y + .05 + (i % 3) * .004, q.z); const s = got(i) ? 1.25 : .7; dummy.scale.set(s, 1, s); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, col.set(got(i) ? M.color : '#8a7a9a')); }); mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; };
    paint();
    const mark = M.beacon();
    let shown = -1;
    const first = () => pts[Math.max(0, pts.findIndex((q, i) => !got(i)))];
    return {
      tick() {
        const w = M.easy() ? 1.8 : 1.15;
        for (const g of M.goblins()) pts.forEach((q, i) => { if (!got(i) && near(g, q, w)) { S[3 + (i / 30 | 0)] = (S[3 + (i / 30 | 0)] | 1 << (i % 30)) >>> 0; S[5]++; } });
        S[1] = Math.floor(S[5] / 5);
        if (S[5] >= need) S[0] = 1;
      },
      draw() { const k = S[3] + S[4] * 7; if (k !== shown) { shown = k; paint(); } mark.at(S[0] ? null : first(), 2.2); },
      hud: () => `${p.label ?? 'Walk the line'} ${Math.min(100, Math.round(100 * S[5] / need))}%`,
      target: first,
      bot: (i) => { if (!i) return { go: first(), reach: .4 }; const rest = pts.filter((q, j) => !got(j)); return rest.length ? { go: rest[rest.length - 1 - (i - 1) * 3] ?? rest[0], reach: .4 } : null; },
      dispose() { geo.dispose(); mat.dispose(); }
    };
  }),

  // follow signs, one after another
  TRACK: (p, env) => verb(env, p, 3, M => {
    const S = M.S;
    let pts;
    if (p.trail) pts = p.trail.map(v => spot(env, v));
    else {
      const a = spot(env, p.at, 'a'), b = spot(env, p.to, 'b'), k = p.n ?? 5, d = dist(a, b) || 1;
      pts = [...Array(k).keys()].map(i => { const u = (i + 1) / k, side = i === k - 1 ? 0 : (i % 2 ? 1 : -1) * (1.5 + env.R() * 2), x = lerp(a.x, b.x, u) - (b.z - a.z) / d * side, z = lerp(a.z, b.z, u) + (b.x - a.x) / d * side; return { x, y: floorAt(env, x, z, lerp(a.y, b.y, u)), z }; });
    }
    const sign = (q, i) => M.prop(p.print ? (b, l) => p.print(b, l) : (b, l) => { for (const [x, z] of [[-.2, .25], [.2, -.25]]) { l.box(x, .05, z, .24, .04, .34, M.color); for (let t = -1; t <= 1; t++) l.box(x + t * .1, .05, z + .26, .07, .04, .09, M.color); } }, q);
    const signs = pts.map(sign);
    pts.forEach((q, i) => { const prev = i ? pts[i - 1] : spot(env, p.at, 'a'); signs[i].rotation.y = Math.atan2(q.x - prev.x, q.z - prev.z); });
    let beat = 0;
    return {
      tick() { if (M.goblins().some(g => near(g, pts[S[1]], 1.6))) { S[1]++; if (S[1] >= pts.length) { S[1] = pts.length; S[0] = 1; } } },
      draw(dt, t) {
        signs.forEach((s, i) => { s.visible = i <= S[1]; s.scale.setScalar(i === S[1] ? 1.3 + Math.sin(t * 6) * .25 : .8); });
        const q = pts[S[1]];
        if (q && !S[0]) { beat -= dt; const d = dist(M.me(), q); if (beat <= 0 && d < 30) { beat = .25 + d * .07; M.tone(500 + Math.max(0, 20 - d) * 35, 500, .06, 'sine', .08); M.emit(up(q, .3), M.color, { n: 2, speed: .4, up: 2.5, g: -1, life: .8, size: .09 }); } }
      },
      hud: () => `${p.label ?? 'Follow the signs'} ${S[1]}/${pts.length}`,
      target: () => pts[Math.min(S[1], pts.length - 1)],
      bot: (i) => i ? null : { go: pts[Math.min(S[1], pts.length - 1)], reach: 1.2 }
    };
  }),

  // be in a hiding spot, still, whenever it looks
  HIDE: (p, env) => verb(env, p, 7, M => {
    const S = M.S, c = spot(env, p.at, 'a'), seeker = spot(env, p.seeker, [p.at ?? 'a', 0, -5]);
    const spots = spread(env, p.spots, p.spots && isList(p.spots) ? p.spots.length : Math.max(3, M.n()), 3.4, p.at ?? 'a', .9), rounds = p.rounds ?? 3;
    const [look, away] = p.cycle ?? [2.6, 4.2];
    const views = spots.map(q => M.thing(q, b => { for (const s of [-1, 1]) b.box(s * .95, .45, 0, .2, .9, 1.4, '#8a5a3a', 'wood'); b.box(0, .45, -.75, 2.1, .9, .2, '#8a5a3a', 'wood'); }, p.cover));
    const rings = spots.map(q => M.ring(q, 1.1));
    const eye = M.thing(seeker, b => { b.box(0, 1.4, 0, .5, 2.8, .5, '#5a4a6a', 'stone'); b.box(0, 3.2, 0, 1.6, 1.1, 1.1, '#6a5a7a', 'stone'); }, p.thing);
    const lamps = ['#4a3a5a', '#ffd23d', '#ff3a3a'].map((col, k) => M.prop((b, l) => { l.box(0, 0, 0, 1.2, k ? k * .28 : .1, .05, k ? '#fff6e0' : '#a898c8'); if (k) l.box(0, 0, .04, .3, k * .24, .03, col); }, { x: 0, y: 3.2, z: .6 }, eye));
    const secs = () => S[3] === 0 ? away * (M.solo() ? 1.3 : 1) * (M.easy() ? 1.4 : 1) : S[3] === 1 ? 1 : look * (M.easy() ? .7 : 1);
    const hidden = g => spots.some(q => near(g, q, 1.25));
    let catches = 0;
    return {
      tick(dt) {
        S[4] += dt;
        if (S[3] === 2 && S[4] > .4) {
          const g = M.goblins().find(g => dist(g, c) < 16 && (!hidden(g) || !g.still));
          if (g && !S[5]) { S[5] = g.id; S[6]++; M.fail(); }
        }
        if (S[4] < secs()) return;
        if (S[3] === 2) { if (!S[5] && M.goblins().some(g => dist(g, c) < 16 && hidden(g))) { S[1]++; if (S[1] >= rounds) S[0] = 1; } S[5] = 0; }
        S[3] = (S[3] + 1) % 3; S[4] = 0;
      },
      draw(dt, t) {
        eye.rotation.y = S[3] === 0 ? Math.PI + Math.sin(t) * .4 : Math.atan2(c.x - seeker.x, c.z - seeker.z) + (S[3] === 2 ? Math.sin(t * 2.4) * .5 : 0);
        lamps.forEach((l, i) => l.visible = i === S[3]);
        rings.forEach(r => r.lit(S[3] > 0));
        if (S[6] > catches) { catches = S[6]; if (S[5] === M.mine()) { env.ctx.toast?.('Spotted!'); env.ctx.hold?.(.6); } }
      },
      hud: () => `${p.label ?? 'Hide'} ${S[1]}/${rounds} · ${S[3] === 2 ? 'STAY STILL' : S[3] === 1 ? 'it is turning...' : 'find cover'}`,
      target: () => spots[0],
      bot: (i) => ({ go: spots[i % spots.length], reach: .3, still: S[3] === 2 })
    };
  }),

  // carry it level: stop when it tips
  BALANCE: (p, env) => verb(env, p, 8, M => {
    const S = M.S, from = spot(env, p.at, 'a'), to = spot(env, p.to, 'b'), total = dist(from, to) || 1;
    const obj = M.thing(from, (b, l) => { b.box(0, .05, 0, 1.1, .1, 1.1, '#c8a85a', 'metal'); for (let i = 0; i < 4; i++) b.box(0, .25 + i * .34, 0, .6 - i * .08, .3, .6 - i * .08, i % 2 ? '#f4ecd8' : '#8a4a2a'); l.box(0, 1.6, 0, .25, .25, .25, M.color); });
    const goal = M.ring(to, 1.5), mark = M.beacon(), bar = beam(env.THREE, env.kit, M.group, '#ff8a3a', .2);
    const put = q => { S[4] = q.x; S[5] = q.y; S[6] = q.z; };
    put(from);
    const at = () => ({ x: S[4], y: S[5], z: S[6] });
    let cool = 0, check = from;
    return {
      tick(dt) {
        cool -= dt;
        const c = S[3] ? M.byPid(S[3]) : null;
        if (!c) { S[3] = 0; S[7] = 0; const g = cool <= 0 && M.goblins().find(q => near(q, at(), 1.15)); if (g) S[3] = g.id; return; }
        S[4] = c.x; S[5] = c.y; S[6] = c.z;
        const help = M.goblins().some(q => q.id !== c.id && near(q, c, 2));
        if (!c.still) S[7] += dt * .42 * (p.sway ?? 1) * (c.speed / 4.3) * (M.easy() ? .55 : 1) * (help ? .6 : 1); else S[7] = Math.max(0, S[7] - dt * .8);
        if (c.rolled) S[7] = 1.01;
        if (S[7] >= 1) { M.fail(); S[3] = 0; S[7] = 0; cool = 1.4; put(check); return; }
        const u = 1 - dist(c, to) / total;
        if (u > .5 && check === from && S[7] < .2) check = at();
        S[1] = clamp(Math.floor(u * 4), 0, 3);
        if (near(c, to, 1.5)) { S[0] = 1; S[3] = 0; put(to); S[7] = 0; }
      },
      draw(dt, t) {
        const held = !!S[3];
        obj.position.set(S[4], S[5] + (held ? 1.6 : .05), S[6]); obj.rotation.z = Math.sin(t * 7) * S[7] * .5; obj.rotation.x = Math.cos(t * 6) * S[7] * .25; obj.scale.setScalar(held ? .75 : 1);
        bar(held ? { x: S[4] - .8, y: S[5] + 3.2, z: S[6] } : null, { x: S[4] - .8 + 1.6 * clamp(S[7], .02, 1), y: S[5] + 3.2, z: S[6] });
        goal.lit(held || S[0]); mark.at(S[0] ? null : held ? to : at(), held ? 3.6 : 2.4);
      },
      hud: () => `${p.label ?? 'Carry it level'} · ${S[7] > .65 ? 'STOP, it is tipping' : S[3] ? 'stop to steady' : 'pick it up'}`,
      target: () => S[3] ? to : at(),
      bot: (i) => { if (i) return null; if (!S[3]) return { go: at() }; if (S[7] > .6) M.rest = true; if (S[7] < .12) M.rest = false; return M.rest ? { still: true } : { go: to }; }
    };
  }),

  // step on the pad and fly
  LAUNCH: (p, env) => verb(env, p, 3, M => {
    const S = M.S, list = (p.pads ?? [{ from: p.at ?? 'a', to: p.to ?? 'b' }]).map(d => ({ from: spot(env, d.from), to: spot(env, d.to, 'b') }));
    const views = list.map(d => M.thing(d.from, (b, l) => { b.box(0, .08, 0, 1.6, .16, 1.6, '#5a4a6a', 'metal'); b.box(0, .24, 0, 1.2, .16, 1.2, '#ff5a6a', 'cloth'); icon(l, 'star', 0, .34, 0, .1, '#ffd23d'); l.box(0, .33, 0, .6, .03, .6, M.color); }));
    const lands = list.map(d => M.ring(d.to, 1.6)), mark = M.beacon(), on = new Map();
    let flight = null, cool = 0;
    return {
      tick(dt) {
        for (const g of M.goblins()) { if (near(g, list[S[1]].from, 1.2)) on.set(g.id, 3); else if (on.has(g.id)) on.set(g.id, on.get(g.id) - dt); }
        if (M.goblins().some(g => (on.get(g.id) ?? 0) > 0 && near(g, list[S[1]].to, 2.4, 1.5) && !near(g, list[S[1]].from, 1.2))) { on.clear(); S[1]++; if (S[1] >= list.length) { S[1] = list.length; S[0] = 1; } }
      },
      draw(dt, t) {
        const me = M.me(); cool -= dt;
        if (!flight && cool <= 0) { const d = list.find(d => near(me, d.from, 1.1, 1)); if (d) { flight = { d, t: 0 }; M.tone(200, 900, .3, 'square', .1); M.burst(d.from); } }
        if (flight) {
          flight.t += dt;
          const u = Math.min(1, flight.t / 1.2), { from, to } = flight.d;
          env.ctx.pin?.({ x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, u) + Math.sin(u * Math.PI) * (p.h ?? 3.5), z: lerp(from.z, to.z, u), face: Math.atan2(to.x - from.x, to.z - from.z) });
          if (u >= 1) { flight = null; cool = .8; }
        }
        views.forEach((v, i) => v.scale.y = 1 + Math.abs(Math.sin(t * 4 + i)) * .2);
        lands.forEach((r, i) => r.lit(i < S[1])); mark.at(S[0] ? null : list[S[1]].from, 2.4);
      },
      hud: () => `${p.label ?? 'Step on the pad and fly'} ${S[1]}/${list.length}`,
      target: () => list[Math.min(S[1], list.length - 1)].from,
      bot: (i) => i ? null : { go: list[Math.min(S[1], list.length - 1)].from, reach: .5, ride: true }
    };
  }),

  // flip the world between two states
  SWITCH: (p, env) => verb(env, p, 5, M => {
    const S = M.S, c = spot(env, p.at, 'a'), lever = spot(env, p.lever, [p.at ?? 'a', 0, 2.5]);
    const a = [p.a ?? []].flat().filter(v => typeof v === 'string'), b_ = [p.b ?? []].flat().filter(v => typeof v === 'string');
    const to = p.to ? spot(env, p.to) : null;
    const motes = to ? [] : spread(env, p.motes ?? c, (p.n ?? 4) + 1, 4, p.at ?? 'a').slice(-(p.n ?? 4));
    const stick = M.thing(lever, b => { b.box(0, .25, 0, .8, .5, .8, '#5a4a6a', 'stone'); }), arm = M.prop((b, l) => { b.box(0, .5, 0, .14, 1, .14, '#c8c8d8', 'metal'); l.box(0, 1.05, 0, .34, .34, .34, M.color); }, up(lever, .4));
    const TINT = ['#ffd23d', '#7ab0ff'], sky = [0, 1].map(k => M.prop((bb, l) => { if (k) icon(l, 'moon', 0, 0, 0, 1.1, TINT[1]); else icon(l, 'sun', 0, 0, 0, 1.1, TINT[0]); }, up(lever, 2.6)));
    const views = motes.map((q, i) => [M.prop((bb, l) => { l.box(0, 0, 0, .5, .5, .5, TINT[i % 2], 'plain', .6, .7, .4); }, up(q, 1)), M.ring(q, .9, TINT[i % 2])]);
    const goal = to ? M.ring(to, 1.6) : null, mark = M.beacon();
    let applied = -1;
    const open = i => S[3] === i % 2 && !(S[4] >> i & 1);
    return {
      tick() {
        if (M.swings().some(s => inFront(s, lever))) { S[3] = 1 - S[3]; M.tone(300, 150, .2, 'square', .1); }
        motes.forEach((q, i) => { if (open(i) && M.goblins().some(g => near(g, q, 1.2))) { S[4] |= 1 << i; S[1]++; } });
        if (to ? M.goblins().some(g => near(g, to, 1.8)) : S[1] >= motes.length) S[0] = 1;
      },
      draw(dt, t) {
        if (applied !== S[3]) { applied = S[3]; for (const id of a) env.L?.set?.(id, { on: !S[3] }); for (const id of b_) env.L?.set?.(id, { on: !!S[3] }); env.ctx.flash?.(S[3] ? '#40508a' : '#ffe0a0'); }
        arm.rotation.z = S[3] ? .7 : -.7; sky.forEach((s, k) => { s.visible = k === S[3]; s.rotation.y = Math.atan2(M.me().x - lever.x, M.me().z - lever.z); });
        views.forEach(([m, r], i) => { m.visible = !(S[4] >> i & 1); const on = open(i); m.scale.setScalar(on ? 1 + Math.sin(t * 5) * .12 : .45); m.rotation.y = on ? t * 2 : 0; r.lit(on); });
        goal?.lit(S[0]);
        const i = motes.findIndex((q, k) => open(k)); mark.at(S[0] ? null : to && S[3] ? to : i >= 0 ? motes[i] : lever, 2.4);
      },
      hud: () => `${p.label ?? 'Strike the lever to swap'}${to ? '' : ` ${S[1]}/${motes.length}`}`,
      target: () => motes.find((q, k) => open(k)) ?? lever,
      bot: (i) => { if (i) return null; if (to) return S[3] ? { go: to } : { go: lever, attack: true, reach: 1.5, pulse: true, every: .8 }; const k = motes.findIndex((q, k) => open(k)); return k >= 0 ? { go: motes[k], reach: .8 } : { go: lever, attack: true, reach: 1.5, pulse: true, every: .8 }; }
    };
  }),

  // command a little crew with emotes
  CALL: (p, env) => verb(env, p, 12, M => {
    const S = M.S, n = Math.min(4, p.crew?.n ?? p.n ?? 3), start = spread(env, p.from ?? p.at, n, 1.6), to = spot(env, p.to, 'b');
    const cmds = p.cmds ?? { 2: 'come', 4: 'stop', 3: 'go' };
    const goalOf = i => ({ x: to.x + (i - (n - 1) / 2) * 1.2, y: to.y, z: to.z });
    const crew = start.map((q, i) => ({ x: q.x, y: q.y, z: q.z, r: .3, g: M.thing(q, (b, l) => { b.box(0, .45, 0, .5, .55, .35, '#c83a3a', 'metal'); b.box(0, .9, 0, .4, .36, .36, '#f4d0a0'); b.box(0, 1.2, 0, .44, .3, .4, '#2a2a3a', 'cloth'); for (const x of [-.13, .13]) b.box(x, .1, 0, .16, .22, .2, '#2a2a3a'); for (const x of [-.09, .09]) l.box(x, .93, .19, .07, .07, .02, '#101018'); }, p.crew?.build ? p.crew : p.thing) }));
    const goal = M.ring(to, 2.4), mark = M.beacon(), cap = M.board(up({ ...start[0], z: start[0].z - 2.4 }, 0), Object.keys(cmds).length * 1.1, 1.2);
    crew.forEach((c, i) => { S[4 + i * 2] = c.x; S[5 + i * 2] = c.z; });
    let caller = 0;
    return {
      tick(dt) {
        const g = M.goblins().find(g => g.onset && cmds[g.onset] && crew.some(c => dist(c, g) < 12));
        if (g) { S[3] = g.onset; caller = g.id; M.tone(600, 900, .15, 'square', .09); }
        const cmd = cmds[S[3]];
        let home = 0;
        crew.forEach((c, i) => {
          const goal = goalOf(i);
          if (near(c, goal, 1.3)) { home++; return; }
          if (cmd === 'go') stepTo(env, c, goal, 2.4, dt);
          else if (cmd === 'come') { const who = M.byPid(caller); if (who && dist(c, who) > 1.6 + i * .5) stepTo(env, c, who, 2.8, dt); }
          S[4 + i * 2] = c.x; S[5 + i * 2] = c.z;
        });
        S[1] = home; if (home === n) S[0] = 1;
      },
      draw(dt, t) {
        crew.forEach((c, i) => {
          if (!env.ctx.isHost()) { const k = Math.min(1, dt * 12); c.x += (S[4 + i * 2] - c.x) * k; c.z += (S[5 + i * 2] - c.z) * k; c.y = floorAt(env, c.x, c.z, c.y); }
          const dx = c.x - c.g.position.x, dz = c.z - c.g.position.z, moving = Math.hypot(dx, dz) > .004;
          if (moving) c.g.rotation.y = Math.atan2(dx, dz);
          c.g.position.set(c.x, c.y + (moving ? Math.abs(Math.sin(t * 10 + i)) * .14 : 0), c.z);
        });
        cap.show('c' + S[3], l => Object.entries(cmds).forEach(([e, what], i, all) => { const x = (i - (all.length - 1) / 2) * 1.05; icon(l, EMOTE_ICON[e], x, .12, 0, .75, +e === S[3] ? '#8aff8a' : M.color); icon(l, what === 'stop' ? 'cross' : what === 'go' ? 'fork' : 'heart', x, -.45, 0, .35, '#ffffff'); }));
        goal.lit(S[0]); mark.at(S[0] ? null : to);
      },
      hud: () => `${p.label ?? Object.entries(cmds).map(([e, w]) => `${EMOTES[e]} ${w}`).join(' · ')} ${S[1]}/${n}`,
      target: () => cmds[S[3]] === 'go' ? to : crew[0],
      bot: (i) => { if (i) return null; const go = +Object.keys(cmds).find(e => cmds[e] === 'go'); return S[3] === go ? { still: true } : { go: crew[0], reach: 4, emote: go, pulse: true }; }
    };
  }),

  // keep the little foes off it
  GUARD: (p, env) => verb(env, p, 17, M => {
    const S = M.S, c = spot(env, p.at, 'a'), secs = p.secs ?? 20;
    M.thing(c, (b, l) => { b.box(0, .5, 0, 1.2, 1, 1.2, '#4a4658', 'metal'); b.box(0, 1.1, 0, 1.5, .25, 1.5, '#8d8a99', 'metal'); l.box(0, 1.35, 0, .6, .4, .6, '#ffb347'); });
    const max = 6, foes = [...Array(max).keys()].map(() => M.prop(p.foe?.build ? (b, l) => p.foe.build(b, l) : (b, l) => { b.box(0, .4, 0, .7, .55, .8, '#8a8a9a', 'fur'); b.box(0, .65, .4, .45, .4, .35, '#8a8a9a', 'fur'); b.box(0, .25, -.6, .12, .12, .6, '#e8a0a0'); for (const s of [-1, 1]) { b.box(s * .18, .92, .4, .16, .2, .06, '#e8a0a0'); l.box(s * .12, .7, .59, .09, .09, .03, '#ff3a3a'); } }, c));
    const rim = M.ring(c, 1.8, '#ff6a6a'), hearts = M.prop(() => {}, up(c, 2.4));
    let pips = -1;
    S[3] = 3; S[1] = 0; for (let i = 0; i < max; i++) S[5 + i * 2] = 999;
    let spawn = 1;
    const free = i => S[5 + i * 2] > 900;
    return {
      tick(dt) {
        S[1] += dt;
        spawn -= dt;
        const cap = Math.min(max, 1 + M.n());
        if (spawn <= 0) {
          spawn = (M.solo() ? 2.6 : 2.4 / (1 + .25 * (M.n() - 1))) * (M.easy() ? 1.4 : 1);
          const i = [...Array(cap).keys()].find(free);
          if (i !== undefined) { const a = S[4] * 2.4 + 1; S[4]++; S[5 + i * 2] = c.x + Math.sin(a) * 9; S[6 + i * 2] = c.z + Math.cos(a) * 9; }
        }
        for (let i = 0; i < max; i++) {
          if (free(i)) continue;
          const f = { x: S[5 + i * 2], y: c.y, z: S[6 + i * 2] }, d = dist(f, c) || 1;
          if (M.swings().some(s => inFront(s, f, 2.5))) { S[5 + i * 2] = 999; M.tone(500, 100, .14, 'square', .09); continue; }
          S[5 + i * 2] += (c.x - f.x) / d * 1.5 * dt; S[6 + i * 2] += (c.z - f.z) / d * 1.5 * dt;
          if (d < 1.2) { S[5 + i * 2] = 999; S[3]--; }
        }
        if (S[3] <= 0) { M.fail(); S[1] = 0; S[3] = M.easy() ? 5 : 3; for (let i = 0; i < max; i++) S[5 + i * 2] = 999; spawn = 2.5; }
        if (S[1] >= secs) { S[0] = 1; for (let i = 0; i < max; i++) S[5 + i * 2] = 999; }
      },
      draw(dt, t) {
        foes.forEach((f, i) => {
          const was = f.visible; f.visible = !free(i);
          if (was && !f.visible) M.burst(f.position, '#c8c8d8', 14);
          if (f.visible) { const x = S[5 + i * 2], z = S[6 + i * 2]; f.position.set(x, floorAt(env, x, z, c.y) + Math.abs(Math.sin(t * 9 + i)) * .12, z); f.rotation.y = Math.atan2(c.x - x, c.z - z); }
        });
        if (pips !== S[3]) { pips = S[3]; hearts.clear(); M.prop((b, l) => { for (let k = 0; k < S[3]; k++) icon(l, 'heart', (k - (S[3] - 1) / 2) * .55, 0, 0, .45, '#ff5a7a'); }, { x: 0, y: 0, z: 0 }, hearts); }
        rim.lit(!S[0]);
      },
      hud: () => `${p.label ?? 'Keep them off'} · ${Math.max(0, Math.ceil(secs - S[1]))}s`,
      target: () => c,
      bot: (i) => {
        const list = [...Array(max).keys()].filter(k => !free(k)).map(k => ({ x: S[5 + k * 2], y: c.y, z: S[6 + k * 2] })).sort((a, b) => dist(a, c) - dist(b, c));
        const f = list[i % Math.max(1, list.length)];
        return f ? { go: f, attack: true, reach: 1.7 } : { go: { x: c.x + 2, y: c.y, z: c.z + 2 + i } };
      }
    };
  }),

  // walk ahead with the rope and drag it round the bends
  TOW: (p, env) => verb(env, p, 8, M => {
    const S = M.S, ends = (p.path ?? [p.at, p.to ?? 'b']).map((v, i) => spot(env, v, i ? 'b' : 'a')), road = way(env, ends);
    const load = M.thing(ends[0], (b, l) => { b.box(0, .7, 0, 1.3, .9, 1.6, '#f4e8a0', 'fur'); b.box(0, .2, 0, 1.6, .2, 1.9, '#8a5a2b', 'wood'); for (const x of [-.8, .8]) for (const z of [-.6, .6]) b.box(x, .2, z, .14, .4, .4, '#3a2a1a', 'wood'); }, p.load?.build ? p.load : p.thing);
    const rope = beam(env.THREE, env.kit, M.group, '#c8a060', .1), handle = M.ring(ends[0], .8), goal = M.ring(ends[ends.length - 1], 1.6), mark = M.beacon();
    // the rope point may run on past the end, so the load can be dragged all the way in
    const lead = s => { const q = road.at(s), more = Math.max(0, s - road.total); return more ? { ...q, x: q.x + q.tx * more, z: q.z + q.tz * more } : q; };
    const grip = () => lead(S[3] + 2.6);
    const put = () => { const q = road.at(S[3]); S[5] = q.x; S[6] = q.y; S[7] = q.z; };
    put();
    return {
      tick(dt) {
        const o = road.at(S[3]), h = grip();
        let g = M.byPid(S[4]);
        if (!g || dist(g, o) > 6) { g = M.goblins().find(q => near(q, h, 1.6)) ?? null; S[4] = g ? g.id : 0; }
        if (g) {
          const ahead = lead(S[3] + 3.5);
          if (dist(g, o) > 1.9 && dist(g, ahead) < dist(o, ahead)) {
            const n = M.goblins().filter(q => near(q, o, 5)).length;
            S[3] = Math.min(road.total, S[3] + Math.min(dist(g, o) - 1.8, (2.2 + .4 * (n - 1)) * dt));
          }
        }
        put(); S[1] = Math.floor(S[3] / road.total * 4);
        if (S[3] >= road.total - .05) S[0] = 1;
      },
      draw() {
        const q = road.at(S[3]), g = S[4] && M.byPid(S[4]);
        load.position.set(S[5], S[6], S[7]); load.rotation.y = q.yaw;
        rope(S[0] ? null : up(q, .6), g ? up(g, .7) : up(grip(), .15));
        handle.show(!g && !S[0]); handle.move(grip()); handle.lit(true); goal.lit(S[0]); mark.at(S[0] || g ? null : grip(), 2);
      },
      hud: () => `${p.label ?? 'Take the rope and pull'} ${Math.round(100 * S[3] / road.total)}%`,
      target: () => S[4] ? ends[ends.length - 1] : grip(),
      bot: (i) => i ? null : { go: S[4] ? lead(S[3] + 3.4) : grip(), reach: .4 }
    };
  }),

  // a slippery foe: pull the trick on it, then hit it
  FIGHT: (p, env) => verb(env, p, 9, M => {
    const S = M.S, c = spot(env, p.at, 'a'), n = p.hits ?? p.n ?? 3, knot = spot(env, p.trick?.at ?? p.knot, [p.at ?? 'a', -4, 1]);
    const spots = spread(env, c, 6, 4.2, p.at ?? 'a').slice(1);
    const foe = M.thing(spots[0], (b, l) => { b.box(0, .9, 0, .7, 1.1, .45, '#2a2438', 'cloth'); b.box(0, .85, .24, .5, .8, .05, '#101018', 'cloth'); b.box(0, 1.75, 0, .5, .5, .45, '#8a82a0'); b.box(.6, 1.15, .2, .8, .08, .6, '#c8c8d8', 'metal'); for (const x of [-.18, .18]) b.box(x, .2, 0, .18, .4, .24, '#181424'); }, p.foe?.build ? p.foe : p.thing);
    const peg = M.thing(knot, (b, l) => { b.box(0, .4, 0, .4, .8, .4, '#8a5a2b', 'wood'); l.box(0, .95, 0, .5, .3, .5, M.color); }, p.trick?.build ? p.trick : null);
    const trip = beam(env.THREE, env.kit, M.group, M.color, .14), stars = M.prop((b, l) => { for (let i = 0; i < 3; i++) icon(l, 'star', Math.sin(i * 2.1) * .7, 0, Math.cos(i * 2.1) * .7, .4, '#fff2a8'); }, c);
    S[4] = spots[0].x; S[5] = spots[0].y; S[6] = spots[0].z;
    const at = () => ({ x: S[4], y: S[5], z: S[6] });
    let hopped = 0, pos = { ...spots[0] };
    return {
      tick(dt) {
        S[3] = Math.max(0, S[3] - dt); hopped -= dt;
        if (M.swings().some(s => inFront(s, knot))) { S[3] = M.easy() ? 9 : 5.5; M.tone(150, 600, .25, 'sawtooth', .1); }
        const hit = M.swings().find(s => inFront(s, at(), 2.5));
        const close = M.goblins().some(g => near(g, at(), 2.4));
        if (S[3] > 0) { if (hit && hopped <= 0) { S[1]++; hopped = .35; if (S[1] >= n) S[0] = 1; } }
        else if ((close || hit) && hopped <= 0) {
          S[7] = (S[7] + 2) % spots.length; hopped = 1.6; const q = spots[S[7]]; S[4] = q.x; S[5] = q.y; S[6] = q.z;
          S[8]++; if (S[8] % 8 === 0) M.fail();
        }
      },
      draw(dt, t) {
        const q = at(), k = Math.min(1, dt * 10), was = pos.x;
        if (Math.hypot(q.x - pos.x, q.z - pos.z) > .1) { pos.x += (q.x - pos.x) * k; pos.z += (q.z - pos.z) * k; pos.y = q.y; }
        foe.position.set(pos.x, pos.y + Math.min(1.2, Math.hypot(q.x - pos.x, q.z - pos.z) * .4), pos.z);
        foe.rotation.set(S[3] > 0 ? -1.2 : 0, Math.atan2(M.me().x - pos.x, M.me().z - pos.z), 0, 'YXZ');
        stars.visible = S[3] > 0 && !S[0]; stars.position.set(pos.x, pos.y + 1.6, pos.z); stars.rotation.y = t * 5;
        trip(S[3] > 0 ? up(knot, .25) : null, up(pos, .25));
        peg.rotation.z = S[3] > 0 ? .6 : 0; if (S[0]) foe.visible = false;
      },
      hud: () => `${p.label ?? (S[3] > 0 ? 'It is down! Hit it' : 'Strike the knot to trip it')} ${S[1]}/${n}`,
      target: () => S[3] > 0 ? at() : knot,
      bot: (i) => S[3] > 0 ? { go: at(), attack: true, reach: 1.7, every: .45 } : i ? { go: { x: knot.x + i, y: knot.y, z: knot.z + 2 } } : { go: knot, attack: true, reach: 1.6, every: .8 }
    };
  })
};

/* ================= sites ================= */
const SITE_KEYS = ['npc', 'a', 'b', 'c', 'top', 'lm', 'hide', 's0', 's1'];
export function sitesOf(map, layout, { toWorld, heightAt } = {}) {
  const P = v => Array.isArray(v) ? { x: v[0], y: v[1], z: v[2] } : v ? { x: v.x, y: v.y ?? 0, z: v.z } : null;
  const N = layout?.N ?? 61, tw = toWorld ?? (i => (i - (N - 1) / 2) * 1.5);
  const hz = heightAt ?? layout?.terrain ?? (() => 0);
  const cell = c => { if (!c) return null; const x = tw(c[0]), z = tw(c[1]); return { x, y: hz(x, z) || 0, z }; };
  const marks = map?.marks ?? {}, T = map?.terraces ?? [];
  const start = P(map?.start) ?? cell(layout?.start) ?? { x: 0, y: 0, z: 0 };
  const exit = P(map?.exit) ?? cell(layout?.exit) ?? { x: start.x, y: start.y, z: start.z - 20 };
  const out = { start, exit };
  for (const k of SITE_KEYS) { const m = marks['q_' + k] ?? map?.sites?.[k]; if (m) out[k] = P(m); }
  const area = i => P(T[i]) ?? cell(layout?.areas?.[i]?.middle);
  out.a ??= area(0) ?? { x: start.x, y: start.y, z: start.z - 9 };
  out.b ??= area(1) ?? { x: out.a.x + 10, y: out.a.y, z: out.a.z - 9 };
  out.c ??= area(2) ?? { x: out.a.x - 8, y: out.a.y, z: out.b.z - 9 };
  out.hide ??= P(map?.secrets?.[0]) ?? cell(layout?.spots?.[0]) ?? { x: out.a.x + 8, y: out.a.y, z: out.a.z };
  out.lm ??= P(marks.centre) ?? P(Object.values(marks).find(Array.isArray)) ?? out.b;
  out.top ??= [...T.map(P), ...(map?.secrets ?? []).map(P), out.c].reduce((h, q) => !h || q.y > h.y ? q : h, null);
  if (!out.s0 || !out.s1) {
    const g = map?.gates?.[0], l = layout?.gates?.[0];
    const at = g ? P(g) : l ? { x: l.x, y: hz(l.x, l.z) || 0, z: l.z } : { x: (out.a.x + out.b.x) / 2, y: out.a.y, z: (out.a.z + out.b.z) / 2 };
    const yaw = g?.yaw ?? 0, dx = Math.sin(yaw) * 4.5, dz = Math.cos(yaw) * 4.5, sign = (out.a.x - at.x) * dx + (out.a.z - at.z) * dz >= 0 ? 1 : -1;
    out.s0 ??= { x: at.x + dx * sign, y: at.y, z: at.z + dz * sign };
    out.s1 ??= { x: at.x - dx * sign, y: at.y, z: at.z - dz * sign };
  }
  out.npc ??= { x: start.x + 1.6, y: start.y, z: start.z - 4 };
  return out;
}

// what a map lacks for quests; [] is clean. Pass {castlePieces} for castle maps.
export function validateSites(map, { castlePieces } = {}) {
  const bad = [], marks = map?.marks ?? {};
  if (!map) return ['no map'];
  const full = castlePieces && map.castles ? { ...map, pieces: [...(map.pieces ?? []), ...map.castles.flatMap(({ part, ...o }) => castlePieces(part, o))], castles: [] } : map;
  const floor = (x, z, y, tol) => surfacesAt(full, x, z).some(s => Math.abs(s.y - y) <= tol);
  const flat = (m, size, step = 2) => { for (let x = -size / 2 + .3; x <= size / 2 - .29; x += Math.min(step, size - .6)) for (let z = -size / 2 + .3; z <= size / 2 - .29; z += Math.min(step, size - .6)) if (!floor(m[0] + x, m[2] + z, m[1], .2)) return false; return true; };
  for (const k of SITE_KEYS) {
    const m = marks['q_' + k];
    if (!m) { bad.push(`q_${k} missing`); continue; }
    if (!Array.isArray(m) || m.length < 3 || !m.every(Number.isFinite)) { bad.push(`q_${k} is not [x,y,z]`); continue; }
    if (!floor(m[0], m[2], m[1], .45)) bad.push(`q_${k} has no floor under it`);
    const size = 'abc'.includes(k) && k.length === 1 ? 12 : k === 'top' ? 4 : 0;
    if (size && !flat(m, size)) bad.push(`q_${k} is not a flat ${size}x${size}`);
  }
  const d = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), { q_a: a, q_b: b, q_c: c, q_npc: npc, q_s0: s0, q_s1: s1 } = marks;
  if (a && b && c && (d(a, b) < 8 && Math.abs(a[1] - b[1]) < 3 || d(a, c) < 8 && Math.abs(a[1] - c[1]) < 3 || d(b, c) < 8 && Math.abs(b[1] - c[1]) < 3)) bad.push('q_a, q_b, q_c must be different places');
  if (a && c && Math.abs(a[1] - c[1]) < 4) bad.push('q_c must be 4 u above or below q_a');
  if (npc && map.start && d(npc, map.start) > 8) bad.push('q_npc is more than 8 from start');
  if (s0 && s1 && Math.hypot(d(s0, s1), s0[1] - s1[1]) < 8) bad.push('q_s0 to q_s1 is shorter than 8');
  return bad;
}

/* ================= talk ================= */
export function pickQuest(seed, mapIndex, mask) {
  if ((mask & 3) === 1) return 1;
  if ((mask & 3) === 2) return 0;
  return hash(seed + ':' + mapIndex) >>> 7 & 1;
}
// gibberish in a character's voice: one blip per two or three letters
export function babble(tone, vo = [400, 10, 'square'], text = '') {
  const [base, rate, wave] = vo, n = Math.min(Math.ceil(String(text).replace(/[^a-z0-9?!]/gi, '').length / 2.5), Math.ceil(rate * 3)), ask = /\?\s*$/.test(text), ids = [];
  for (let i = 0; i < n; i++) ids.push(setTimeout(() => {
    const f = base * (.85 + Math.random() * .3) * (ask && i > n - 4 ? 1 + .14 * (i - n + 4) : 1);
    tone?.(f, f * (ask && i > n - 4 ? 1.2 : .86), Math.min(.09, .75 / rate), wave, .045);
  }, i * 1000 / rate));
  return () => { for (const id of ids) clearTimeout(id); ids.length = 0; };
}
export const VOICES = {
  Nib: { color: '#c4f04a', vo: [900, 11, 'square'] }, Gran: { color: '#ff9ad0', vo: [240, 8, 'triangle'] },
  Brisket: { color: '#ff7a4a', vo: [620, 13, 'sawtooth'] }, Mordax: { color: '#a870ff', vo: [90, 5, 'sawtooth'] }
};

/* ================= the director ================= */
export function createQuestKit(ctx, packs) {
  const { THREE, kit } = ctx;
  const stage = ctx.stage?.add ? ctx.stage : ctx.scene;
  const Q = {};
  let w = null, stopVoice = null;
  const lines = [];
  let lineT = 0;

  const me = () => ctx.me;
  function say(text, who) {
    if (!text || !w) return;
    const name = who ?? w.pack.npc.name, v = name === w.pack.npc.name ? w.pack.npc : VOICES[name] ?? VOICES.Nib;
    lines.push({ name, text, color: v.color, vo: v.vo });
    while (lines.length > 2) lines.shift();        // two waiting at most
  }
  function talk(dt) {
    lineT -= dt;
    if (lineT > 0 || !lines.length) return;
    const l = lines.shift();
    ctx.say?.(l.name, l.text, l.color);
    stopVoice?.(); stopVoice = babble(ctx.tone, l.vo, l.text);
    lineT = l.text.length / 48 + 1.4 + l.text.length * .018;
  }
  Q.hush = () => { lines.length = 0; lineT = 0; stopVoice?.(); stopVoice = null; };
  Q.talking = () => lineT > 0 || lines.length > 0;

  function hop(to, instant) {
    const n = w.npc, L = w.L;
    let p = to;
    for (const [dx, dz] of [[2.8, -.5], [-2.8, -.5], [0, -3], [2.2, 2.2], [-2.2, 2.2]]) {
      const x = to.x + dx, z = to.z + dz, y = L?.active ? L.ground(x, z, to.y + .6)?.y : floorAt(w.env, x, z, to.y);
      if (y !== undefined && Math.abs(y - to.y) < .8) { p = { x, y, z }; break; }
    }
    const puff = q => ctx.emit?.(q.x, q.y + .7, q.z, ['#ffffff', w.pack.npc.color, '#d8d0f0'], { n: 20, speed: 2.6, up: 1.4, g: -.6, life: .7, size: .22 });
    if (!instant) { puff(n.at); puff(p); ctx.tone?.(300, 900, .16, 'sine', .07); }
    n.at = { x: p.x, y: p.y, z: p.z };
    n.root.position.set(p.x, p.y, p.z);
  }

  function clearQuest() {
    if (!w?.quest) return;
    w.mission?.dispose(); w.mission = null;
    w.quest.dispose?.(w.env);
    w.root.remove(w.env.group); w.env.group.traverse(o => o.geometry?.dispose());
    w.mark?.dispose(); w.mark = null;
    w.quest = null; w.step = -1;
  }

  Q.open = (mapId, mapData, layout, R) => {
    Q.dispose();
    const pack = packs[mapId];
    if (!pack) return false;
    const L = ctx.layers?.active ? ctx.layers : null, root = new THREE.Group();
    stage.add(root);
    const sites = sitesOf(mapData, layout, { toWorld: ctx.toWorld, heightAt: L ? null : ctx.heightAt });
    w = { mapId, pack, root, sites, L, map: mapData, seed: Math.floor((R?.() ?? .5) * 1e9), step: -1, mission: null, quest: null, changeT: 0, done: false, mood: 'idle', moodT: 0, t: 0 };
    const fig = pack.npc.rig?.(THREE, kit) ?? folk(THREE, kit, { color: pack.npc.color, hat: hash(pack.npc.name) % 4 });
    root.add(fig.root);
    w.npc = { fig, root: fig.root, at: { ...sites.npc }, mood: 'idle', moveTo: site => hop(typeof site === 'string' ? sites[site] : site) };
    fig.root.position.set(sites.npc.x, sites.npc.y, sites.npc.z);
    return true;
  };

  function makeEnv(k) {
    const group = new THREE.Group();
    w.root.add(group);
    const env = {
      ctx, THREE, kit, group, L: w.L, npc: w.npc, store: {}, map: w.map,
      R: lcg(w.seed + k * 7919),
      site: name => w.sites[name] ?? w.sites.a,
      say,
      prop(fn, at = 'a') {
        const q = spot(env, at), g = new THREE.Group(); g.position.set(q.x, q.y, q.z); group.add(g);
        const b = kit.builder(1.6), l = kit.builder(1.6); fn(b, l); b.mesh(g, kit.MATS.prop); l.mesh(g, kit.MATS.propGlow);
        return g;
      }
    };
    return env;
  }

  // gates in the way of a place are opened for good
  function openGate(k, instant) {
    if (ctx.openWay) ctx.openWay(k, instant); else w.L?.openGate(k, instant);
  }
  function clearWay(to) {
    const L = w.L;
    if (!L?.route || !w.map?.gates) return;
    for (let k = 0; k < w.map.gates.length; k++) {
      const r = L.route(w.sites.start, to, 64), end = r[r.length - 1];
      if (end && dist(end, to) < 3 && Math.abs(end.y - to.y) < 2) return;
      openGate(k, true);
    }
  }
  const firstSite = step => {
    const p = step.p ?? {}, s = step.at ?? p.at ?? p.from ?? (Array.isArray(p.path) ? p.path[0] : null) ?? (Array.isArray(p.route) ? p.route[0] : null)
      ?? (p.pads ? p.pads[0]?.from ?? p.pads[0] : null) ?? (p.targets ? p.targets[0] : null) ?? (p.posts ? p.posts[0] : null) ?? (p.trail ? p.trail[0] : null) ?? (p.mirrors ? p.mirrors[0]?.at ?? p.mirrors[0] : null) ?? p.to ?? 'a';
    return spot(w.env, s);
  };

  function approach() {
    const step = w.quest.steps[w.step], at = firstSite(step);
    w.at = at;
    clearWay(at);
    const g = new THREE.Group(), b = kit.builder(1);
    for (const s of [-1, 1]) b.box(s * .3, .1, 0, .8, .22, .22, '#ffd23d', 'plain', 0, 0, s * .75);
    b.box(0, .7, 0, .22, .7, .22, '#ffd23d'); b.mesh(g, kit.MATS.glow); w.root.add(g);
    w.mark?.dispose();
    w.mark = { g, dispose() { w.root.remove(g); g.traverse(o => o.geometry?.dispose()); } };
  }

  function activate(quiet) {
    const step = w.quest.steps[w.step];
    w.mark?.dispose(); w.mark = null;
    w.env.R = lcg(w.seed + (w.q * 31 + w.step + 1) * 104729);      // the same on a device that joins here
    w.mission = step.make ? step.make(w.env) : VERBS[step.v](step.p ?? {}, w.env);
    w.mission.setup();
    if (quiet) return;
    ctx.banner?.(step.title, step.hint ?? '', w.pack.npc.color);
    say(step.say);
  }

  function goStep(k, instant) {
    const q = w.quest, was = w.step;
    if (w.mission) { w.mission.dispose(); w.mission = null; }
    if (!instant && was >= 0 && was < q.steps.length && k === was + 1) {
      const s = q.steps[was];
      say(s.done);
      w.mood = 'cheer'; w.moodT = 1.6;
      ctx.emit?.(me().x, me().y + 1.6, me().z, ['#ff5a7a', '#ffd23d', '#6ae8ff', '#8aff6a'], { n: 34, speed: 5, up: 5, g: 8, life: 1.3, size: .13 });
      [523, 659, 784].forEach((f, i) => ctx.tone?.(f, f, .14, 'triangle', .1, i * .08));
    }
    w.step = k;
    for (let i = 0; i < k; i++) { const gate = q.steps[i].open ?? (i < 2 ? i : null); if (gate !== null) openGate(gate, instant || i < k - 1); }
    if (k < q.steps.length) {
      approach();
      if (k > 0) hop(w.at, instant);
    } else {
      w.mark?.dispose(); w.mark = null;
      w.changeT = instant ? .999 : 0;
      ctx.shake?.(instant ? 0 : .3);
    }
  }

  Q.start = (qIndex, resume = 0) => {
    if (!w) return false;
    clearQuest();
    const quest = w.pack.quests[qIndex];
    w.q = qIndex; w.quest = quest; w.done = false; w.changeT = 0;
    w.env = makeEnv(qIndex);
    quest.setup?.(w.env);
    Q.hush();
    w.leaving = 0; w.npc.at = { ...w.sites.npc }; w.npc.root.position.set(w.sites.npc.x, w.sites.npc.y, w.sites.npc.z);      // in frame on arrival
    if (!resume) { say(quest.ask); say(quest.why); w.mood = 'talk'; w.moodT = 5; }
    goStep(Math.min(resume, quest.steps.length), resume > 0);
    return true;
  };

  Q.update = dt => {
    if (!w) return;
    w.t += dt; w.moodT -= dt;
    talk(dt);
    const n = w.npc, p = n.at, m = me();
    n.mood = w.moodT > 0 ? w.mood : lines.length || lineT > 0 ? 'talk' : w.done ? 'cheer' : !w.quest ? (dist(m, p) < 5 ? 'wave' : 'idle') : dist(m, p) < 4 ? 'wave' : 'idle';
    if (w.leaving) {
      const t = w.sites.exit, d = dist(p, t);
      if (d > 2.5 && w.leaving > .1) { w.leaving -= dt; n.mood = 'walk'; p.x += (t.x - p.x) / d * 2.4 * dt; p.z += (t.z - p.z) / d * 2.4 * dt; p.y = floorAt(w.env, p.x, p.z, p.y); n.root.position.set(p.x, p.y, p.z); n.root.rotation.y = Math.atan2(t.x - p.x, t.z - p.z); }
      else { w.leaving = 0; hop(t); }
    } else if (dist(m, p) < 14) n.root.rotation.y = Math.atan2(m.x - p.x, m.z - p.z);
    n.fig.pose(w.t, n.mood);
    if (!w.quest) return;
    const q = w.quest;
    if (w.step < q.steps.length) {
      if (w.mark) { w.mark.g.position.set(w.at.x, w.at.y + 3 + Math.sin(w.t * 4) * .2, w.at.z); w.mark.g.rotation.y = w.t * 2; }
      if (!w.mission) {
        if (ctx.isHost() && ctx.party().some(g => g.alive !== false && dist(g, w.at) < 9 && Math.abs(g.y - w.at.y) < 4)) activate();
      } else {
        w.mission.update(dt);
        if (ctx.isHost() && w.mission.done()) goStep(w.step + 1);
      }
    } else {
      const was = w.changeT;
      w.changeT = Math.min(1, w.changeT + dt / 2.6);
      q.change?.(w.env, w.changeT);
      if (was < 1 && w.changeT >= 1 && !w.done) {
        w.done = true; say(q.done); w.mood = 'cheer'; w.moodT = 3; w.leaving = 12;
        [392, 523, 659, 784, 1046].forEach((f, i) => ctx.tone?.(f, f * 1.01, .3, 'triangle', .1, i * .1));
      }
    }
  };

  Q.state = () => !w?.quest ? [-1] : [w.step, ...(w.mission ? w.mission.state() : [])].slice(0, 25);
  Q.apply = a => {
    if (!w?.quest || !a?.length || a[0] < 0) return;
    const k = Math.min(a[0], w.quest.steps.length);
    if (k !== w.step) goStep(k, k !== w.step + 1);
    if (a.length > 1 && k < w.quest.steps.length) { if (!w.mission) activate(); w.mission.apply(a.slice(1)); }
  };
  Q.step = () => w?.quest ? w.step : -1;
  Q.done = () => !!w?.done;
  Q.quest = () => w?.quest ?? null;
  Q.mission = () => w?.mission ?? null;                        // for testers and bots
  Q.sites = () => w?.sites ?? null;
  Q.npcAt = () => w?.npc.at ?? null;
  Q.hud = () => {
    if (!w?.quest) return '';
    const s = w.quest.steps[w.step];
    return !s ? w.done ? 'Done! Take them home' : '' : w.mission ? w.mission.hud() || s.hint : `Go: ${s.title}`;
  };
  Q.hint = () => w?.quest?.steps[w.step]?.hint ?? '';
  Q.target = () => !w?.quest ? null : w.mission ? w.mission.target() : w.step < w.quest.steps.length ? w.at : w.sites.exit;
  Q.camera = () => {
    const c = w?.mission?.camera?.();
    if (c) return c;
    // wide screens put the speech panel at the bottom: look a little below your goblin so it rides above it
    // (tall screens put the panel up top, so the usual centred view is already clear of it)
    const tall = ctx.portrait?.() ?? globalThis.innerHeight > globalThis.innerWidth;
    if (w && Q.talking() && !tall) { const m = me(), yaw = ctx.yaw?.() ?? 0; return { dist: 7.4, pitch: .74, focus: { x: m.x + Math.sin(yaw) * 1.3, y: m.y, z: m.z + Math.cos(yaw) * 1.3 } }; }
    return null;
  };
  Q.frozen = () => !!w?.quest && (!!w.mission?.frozen?.() || (w.step === 0 && !w.mission && Q.talking()) || (w.step >= w.quest.steps.length && w.changeT < 1));
  Q.dispose = () => {
    Q.hush();
    if (!w) return;
    clearQuest();
    stage.remove(w.root); w.root.traverse(o => o.geometry?.dispose());
    w = null;
  };
  return Q;
}

/* ================= a pretend world for packet builders =================
   const M = createMockEnv(3);  const r = M.play(MAPS, 'birthday', 0);  // -> { ok, secs, steps, mirror, problems }
   Runs a host and a mirrored guest; each mission steers the goblins through its own bot(). No walls or floors:
   for those, open questlab.html. Pass {THREE} from 'three' to have real groups; a small stand-in is used otherwise. */
function standIn() {
  class V { constructor() { this.x = this.y = this.z = 0; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } setScalar(s) { return this.set(s, s, s); } copy(v) { return this.set(v.x, v.y, v.z); } }
  class O {
    constructor() { this.position = new V(); this.rotation = new V(); this.scale = new V().setScalar(1); this.children = []; this.visible = true; this.userData = {}; this.matrix = {}; this.instanceMatrix = {}; }
    add(...o) { this.children.push(...o); return this; } remove(o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); return this; } clear() { this.children.length = 0; return this; }
    traverse(f) { f(this); this.children.forEach(c => c.traverse?.(f)); } updateMatrix() {} setMatrixAt() {} setColorAt() {}
  }
  class M { constructor(o = {}) { Object.assign(this, o); this.color = { set() { return this; } }; } dispose() {} }
  class C { set() { return this; } multiplyScalar() { return this; } lerp() { return this; } getHexString() { return '888888'; } }
  return { Group: O, Object3D: O, Mesh: O, InstancedMesh: O, Color: C, Vector3: V, BoxGeometry: M, PlaneGeometry: M, MeshBasicMaterial: M, MeshLambertMaterial: M };
}
function standKit(THREE) {
  const builder = () => { let n = 0; return { get size() { return n; }, box() { n++; return this; }, mesh(parent) { if (!n) return null; const m = new THREE.Group(); parent.add(m); return m; } }; };
  const rig = () => {
    const root = new THREE.Group();
    return { root, meshes: [], flash() {}, joint(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); (parent?.g ?? parent ?? root).add(g); const j = { g, position: g.position, rotation: g.rotation, scale: g.scale, add: () => j, glow: () => j, set visible(v) { g.visible = v; } }; return j; }, done() { return this; } };
  };
  return { builder, rig, MATS: {}, dispose() {}, seeThrough: m => m, TILES: [] };
}
export function createMockEnv(n = 1, { THREE = standIn(), kit = null, map = null, seed = 7 } = {}) {
  kit ??= standKit(THREE);
  const marks = map?.marks ?? { q_npc: [2, 0, 26], q_a: [-16, 0, 14], q_b: [4, 0, -4], q_c: [20, 5, -20], q_top: [-4, 9, -30], q_lm: [-18, 0, -14], q_hide: [24, 0, 14], q_s0: [8, 0, 6], q_s1: [8, 0, -8] };
  const world = map ?? { start: [0, 0, 30], exit: [0, 0, -40], marks };
  let time = 0;
  const goblins = [...Array(n).keys()].map(i => ({ peer: 'g' + i, x: i * .8, y: 0, z: 30, face: 0, alive: true, emote: 0, dodge: false, swing: 0, emoteT: 0, holdT: 0, cool: 0, dead: 0 }));
  const said = [], swingLog = [[], []];
  const make = (dev) => {
    const self = () => goblins[Math.min(dev, n - 1)];
    return {
      THREE, kit, scene: new THREE.Group(), stage: new THREE.Group(), layers: null, me: self(),
      isHost: () => dev === 0, time: () => time,
      party: () => { const s = self(); return [s, ...goblins.filter(g => g !== s)].map(g => ({ peer: g.peer, x: g.x, y: g.y, z: g.z, face: g.face, alive: g.alive, emote: g.emote, dodge: g.dodge, swing: g.swing })); },
      swings: () => swingLog[dev].splice(0),
      say: (who, text) => { if (!dev) said.push([who, text]); },
      heightAt: () => self().y, push: (vx, vz) => { self().pushed = [vx, vz]; }, pin: q => { if (q) Object.assign(self(), { x: q.x, y: q.y, z: q.z }); },
      place: (x, y, z, face) => Object.assign(self(), { x, y, z, face }), hold: s => { self().holdT = s; }
    };
  };
  const ctx = make(0), guestCtx = make(1);
  function drive(bot, dt) {
    goblins.forEach((g, i) => {
      const b = bot?.(i, n);
      g.cool -= dt; g.holdT -= dt; g.dodge = false;
      if (g.pushed) { g.x += g.pushed[0] * dt; g.z += g.pushed[1] * dt; g.pushed = null; }
      g.emoteT -= dt; if (g.emoteT <= 0) g.emote = 0;
      if (!b) return;
      const t = b.go;
      if (t && !b.still && g.holdT <= 0) {
        const d = Math.hypot(t.x - g.x, t.z - g.z), reach = b.reach ?? .25, speed = 4.3 * (b.slow ? .4 : 1);
        if (d > reach) { const k = Math.min(1, speed * dt / d); g.face = Math.atan2(t.x - g.x, t.z - g.z); g.x += (t.x - g.x) * k; g.z += (t.z - g.z) * k; }
        // a test goblin keeps the floor of where it is heading
        if (t.y !== undefined && !b.ride) g.y += clamp(t.y - g.y, -8 * dt, 8 * dt);
      }
      const inReach = !t || Math.hypot(t.x - g.x, t.z - g.z) <= (b.reach ?? .25) + .5;
      if (b.emote && g.cool <= 0 && (inReach || !b.pulse || b.reach === undefined)) { g.emote = b.emote; g.emoteT = .35; g.cool = .9; }
      if ((b.attack || b.roll) && g.cool <= 0 && inReach) {
        g.cool = b.every ?? .4;
        if (t) g.face = Math.hypot(t.x - g.x, t.z - g.z) > .3 ? Math.atan2(t.x - g.x, t.z - g.z) : g.face;
        if (b.attack) { g.swing++; for (const log of swingLog) log.push({ peer: g.peer, x: g.x, y: g.y, z: g.z, face: g.face }); }
        else g.dodge = true;
      }
    });
  }
  const M = {
    ctx, guestCtx, goblins, said, map: world, THREE, kit,
    get time() { return time; },
    step(dt, bot) { time += dt; drive(bot, dt); },
    play(packs, mapId, qIndex = 0, { maxSecs = 420, dt = 1 / 30, onStep } = {}) {
      const host = createQuestKit(ctx, packs), guest = createQuestKit(guestCtx, packs), problems = [], steps = [];
      const quest = packs[mapId]?.quests?.[qIndex];
      if (!quest) return { ok: false, problems: [`no quest ${mapId}[${qIndex}]`], steps };
      for (const [k, v] of Object.entries({ ask: quest.ask, why: quest.why, done: quest.done })) if ((v?.length ?? 0) > 90) problems.push(`${k} is ${v.length} chars`);
      if (quest.steps.length < 3 || quest.steps.length > 5) problems.push(`${quest.steps.length} steps`);
      const verbs = quest.steps.map(s => s.v).filter(Boolean);
      if (new Set(verbs).size !== verbs.length) problems.push('two steps share a verb');
      for (const s of quest.steps) { if (s.v && !VERBS[s.v]) problems.push('unknown verb ' + s.v); if ((s.hint?.length ?? 0) > 60) problems.push(`hint over 60: ${s.title}`); if ((s.say?.length ?? 0) > 90 || (s.done?.length ?? 0) > 90) problems.push(`line over 90: ${s.title}`); }
      let mirrored = 0, begun = time, last = 0, size = 0, fails = 0;
      try {
        for (const q of [host, guest]) { q.open(mapId, world, null, lcg(seed)); q.start(qIndex); }
        while (time - begun < maxSecs && !(host.done() && guest.done())) {
          const m = host.mission(), step = quest.steps[host.step()];
          const bot = m?.bot ? (i, c) => m.bot(i, c) : step ? (i) => ({ go: host.target() ?? undefined, reach: 2 }) : null;
          M.step(dt, bot);
          host.update(dt);
          const st = host.state(); size = Math.max(size, st.length);
          fails = Math.max(fails, st[3] ?? 0);
          guest.apply(JSON.parse(JSON.stringify(st))); guest.update(dt);
          if (host.step() !== last) {
            const gm = guest.step();
            if (gm === host.step()) mirrored++;
            steps.push({ title: quest.steps[last]?.title, verb: quest.steps[last]?.v ?? 'CUSTOM', secs: r2(time - begun - steps.reduce((s, x) => s + x.secs, 0)), fails });
            onStep?.(last, host);
            last = host.step(); fails = 0;
          }
        }
      } catch (e) { problems.push(String(e.stack ?? e)); }
      const ok = host.done() && !problems.length;
      if (!host.done()) problems.push(`stuck on step ${host.step()} (${quest.steps[host.step()]?.title}): ${host.hud()}`);
      const out = { ok, secs: r2(time - begun), steps, state: size, mirror: { steps: mirrored, done: guest.done() }, problems };
      host.dispose(); guest.dispose();
      return out;
    }
  };
  return M;
}
