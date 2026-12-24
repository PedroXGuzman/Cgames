// Weapon behaviour: the power budget and the primitives every catalog weapon is built from (CONTRACT3_LOOT.md 3-6).
// Only the local goblin (owner === null) computes hits, heals, moves and coins. Remote owners are pictures.

export const DPS   = [48, 60, 76, 96, 140, 220];   // area-weighted budget by rarity C U R E L M (the spoon does 24)
export const MIN   = [25, 29, 35, 43];             // no weapon below this single-target DPS
export const DRAIN = [8, 10, 13, 16, 19, 21];      // Pep per second of constant use (regen while attacking is 8/s)
// act: [class, windup, recover, period, range, size, H hits on one foe per period, A area factor, cooldown, pepSeconds]
const S = (cls, wu, rec, per, range, size, H, A, cool = per, pep = per) => ({ cls, windup: wu, recover: rec, period: per, range, size, hits: H, area: A, cool, pepSecs: pep });
export const SHAPES = {
  swing: S('melee', .22, .20, .52, 2.4, 1.2, 1, 1.15), cleave: S('melee', .28, .30, .68, 2.7, 2.4, 1, 1.4), thrust: S('melee', .20, .22, .52, 3.4, .45, 1, 1.15),
  slam: S('melee', .32, .40, .82, 2.2, 1.8, 1, 1.4), spin: S('melee', .26, .38, .74, 2.4, 3.2, 1, 1.6), combo: S('melee', .18, .16, .44, 2.4, 1.3, 1, 1.2),
  flurry: S('melee', .12, .30, .60, 2.0, .9, 5, 1.0), dash: S('melee', .18, .34, .72, 2.6, .9, 1, 1.3), leap: S('melee', .34, .40, .95, 5.0, 1.8, 1, 1.45),
  whip: S('melee', .24, .28, .62, 4.6, .3, 1, 1.15), flail: S('melee', .20, .25, .55, 2.6, 3.2, 1, 1.4),
  bolt: S('shot', 0, 0, .55, 11, 0, 1, 1.0), pellets: S('shot', 0, 0, .65, 8, 0, 2.5, 1.0), lance: S('shot', 0, 0, .75, 13, 0, 1, 1.25), lob: S('shot', 0, 0, .95, 9, 1.8, 1, 1.45),
  boomer: S('shot', 0, 0, .90, 8, 0, 1.4, 1.35), ricochet: S('shot', 0, 0, .65, 12, 0, 1, 1.15), seek: S('shot', 0, 0, .80, 12, 0, 1, 1.0), stream: S('shot', 0, 0, .50, 4.5, .35, 4, 1.15),
  burst: S('shot', 0, 0, .75, 11, 0, 3, 1.0), orbit: S('shot', 0, 0, .75, 1.8, 0, 1, 1.2, 1.5, 3), cluster: S('shot', 0, 0, .85, 10, 1.6, 1, 1.2), roll: S('shot', 0, 0, 1.0, 9, 0, 1, 1.45),
  hook: S('shot', 0, 0, .90, 7, 0, 1, 1.0),
  strike: S('zone', 0, 0, 1.1, 10, 1.6, 1, 1.35), rain: S('zone', 0, 0, 1.4, 10, 2.8, 1.6, 1.45), beam: S('zone', 0, 0, 1.2, 14, .7, 1, 1.45), arc: S('zone', 0, 0, .9, 9, 3.5, 1, 1.4),
  nova: S('zone', 0, 0, 1.0, 0, 3.0, 1, 1.6), cone: S('zone', 0, 0, .80, 4, .6, 1, 1.45), mine: S('zone', 0, 0, 1.0, 0, 1.6, 1, 1.35), turret: S('zone', 0, 0, .8, 8, 0, 1, 1.1, 2.0, 4),
  pet: S('zone', 0, 0, .9, 10, 0, 1, 1.1, 2.0, 4), vortex: S('zone', 0, 0, 2.2, 8, 3.0, 3, 1.5), wall: S('zone', 0, 0, 2.0, 5, 2.0, 2, 1.35), wake: S('zone', 0, 0, 1.0, 4, .8, 2, 1.2),
  pool: S('zone', 0, 0, 1.8, 8, 2.0, 4, 1.4), wave: S('zone', 0, 0, 1.0, 9, 1.2, 1, 1.4)
};
const RANGE = { melee: 1, shot: .85, zone: .9 };
// no common..epic may out-damage this on one foe once its damage bonuses are counted (legendaries do 100+)
export const CEIL = [42, 50, 58, 68];
const BOOST = { grow: 1.6, crit: 1.4, echo: 1.35, third: 1.33, moving: 1.3, still: 1.25, trail: 1.25, split: 1.25, quake: 1.2, back: 1.2, dodge: 1.2, execute: 1.15, coop: 1.15 };
// utility price of each modifier: damage is divided by (1 + sum)
export const MODS = {
  burn: .25, venom: .25, bleed: .2, chill: .2, freeze: .4, stun: .35, root: .25, sleep: .25, fear: .2, charm: .45, mark: .25, weaken: .15, launch: .25,
  knock: .1, pull: .15, gust: .1, leech: .3, heal: .2, coop: .15, coin: .05, pep: .15, haste: .1, guard: .2, reflect: .2, taunt: .1,
  crit: .3, back: .2, execute: .2, first: .15, grow: .25, moving: .15, still: .1, dodge: .15, shatter: .15, feast: .15,
  boom: .2, chain: .3, split: .25, echo: .35, pierce: .25, bounce: .15, homing: .2, trail: .25, third: .2, giant: .2, quake: .2, random: .25
};
export function budget(d) {                    // d = {rar, act, mods}: catalogs never write these numbers by hand
  const s = SHAPES[d.act], U = d.mods.reduce((a, m) => a + MODS[m], 0);
  const raw = DPS[d.rar] * s.period * RANGE[s.cls] / (s.hits * s.area * (1 + U));
  let damage = Math.max(1, Math.round(Math.max(raw, (MIN[d.rar] ?? 0) * s.period / s.hits)));
  const boost = d.mods.reduce((a, m) => a * (m === 'back' && d.act === 'dash' ? 1.5 : m === 'split' && d.act === 'beam' ? 2 : BOOST[m] ?? 1), 1);   // a dash ends up behind them
  const top = (CEIL[d.rar] ?? Infinity) * s.period / (s.hits * boost);
  if (damage > top) damage = Math.floor(top * 10) / 10;
  return { ...s, damage, pep: Math.max(2, Math.min(40, Math.round(s.pepSecs * DRAIN[d.rar]))) };
}

// monster status codes (goblin statuses are the combat module's business)
export const FOE_STATUS = { burn: 1, venom: 2, bleed: 3, chill: 4, freeze: 5, stun: 6, root: 7, sleep: 8, fear: 9, charm: 10, shrink: 11, mark: 12, weaken: 13, launch: 14, taunt: 15, timestop: 16, held: 17 };
const HARD_CC = new Set([5, 6, 8, 9, 10]);               // at most once per 4 s on one foe
const BOSS_MUL = [1, 1, 1, .85, .65, .5];
const STYLE = { swing: 'slash', combo: 'slash', whip: 'slash', cleave: 'back', flail: 'back', slam: 'slam', leap: 'slam', spin: 'spin', thrust: 'thrust', dash: 'thrust', flurry: 'punch', lob: 'throw', cluster: 'throw', nova: 'slam' };
const HOLD = { cleave: 'shoulder', slam: 'shoulder', turret: 'staff', pet: 'staff' };
const KNOCK = { melee: 8, shot: 4, zone: 5 };
const custom = d => !!(d.use || d.moves);

// catalog entry -> a WEAPONS table row. Never sets shot, zone or wave (those drive the old code).
export function cook(def) {
  const head = { name: def.name, verb: def.verb, rarity: def.rar, act: def.act, mods: def.mods ?? [], key: def.key, color: def.color, uses: 20, bossMul: BOSS_MUL[def.rar] ?? 1 };
  if (custom(def)) {
    const m = def.moves?.[0] ?? def;
    const style = def.style ?? m.style ?? 'slash', melee = !['shot', 'cast', 'throw', 'bow'].includes(style);
    const windup = m.windup ?? 0, recover = m.recover ?? .2, cool = m.cool ?? Math.max(.3, windup + recover), range = def.range ?? (melee ? 3 : 9);
    return { ...head, style, hold: def.hold ?? 'plain', dual: def.dual ?? def.hold === 'daggers', custom: true, trail: melee ? def.color : undefined,
      damage: (m.damage ?? 0) * (def.power ?? 1), knock: def.knock ?? 8, windup, recover, period: cool, interval: cool, aim: def.aim ?? Math.max(range, 7), range, arc: melee ? 1.6 : undefined, pep: m.pep ?? 0,
      moves: def.moves?.map(v => ({ style: v.style ?? style, windup: v.windup ?? 0, recover: v.recover ?? .2, cool: v.cool, pep: v.pep, damage: v.damage })) };
  }
  const b = budget(def), melee = b.cls === 'melee';
  const knock = head.mods.includes('knock') ? 14 : head.mods.includes('pull') ? -12 : KNOCK[b.cls];
  return { ...head, style: STYLE[def.act] ?? (b.cls === 'shot' ? 'shot' : b.cls === 'zone' ? 'cast' : 'slash'),
    hold: HOLD[def.act] ?? (b.cls === 'shot' ? 'gun' : b.cls === 'zone' ? 'staff' : 'plain'), dual: def.dual ?? false, custom: false,
    trail: melee ? def.color : undefined, damage: b.damage, knock, windup: b.windup, recover: b.recover, period: b.period, interval: b.cool,
    aim: b.range, range: b.range, arc: melee ? b.size : undefined, pep: b.pep };
}

const TAU = Math.PI * 2;
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = v => [...String(v)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
const keyOf = f => f.id ?? f.ref;
const stList = v => (v == null ? [] : [].concat(v)).map(s => FOE_STATUS[s] ?? s);
const hasStatus = (f, code) => Array.isArray(f.st) ? f.st.includes(code) : !!((f.st | 0) & (1 << code));   // bit = code

export function createArsenal(THREE, ctx) {
  const defs = new Map();
  let now = 0, serial = 0, charge = 0, shotMeshes = 0;
  const ents = new Set(), owners = new Map(), rows = new Map();
  const rowOf = def => { let r = rows.get(def); if (!r) rows.set(def, r = cook(def)); return r; };
  let hooking = false;                                   // a hook that hits must not call itself again
  const hooked = fn => { if (hooking) return; hooking = true; try { fn(); } finally { hooking = false; } };
  // world calls, all optional
  const say = name => (...a) => ctx[name]?.(...a);
  const emit = say('emit'), ring = say('ring'), tone = say('tone'), shake = say('shake'), flash = say('flash'), floatText = say('floatText');
  const fx = { sparks: (...a) => ctx.fx?.sparks?.(...a), slash: (...a) => ctx.fx?.slash?.(...a), scorch: (...a) => ctx.fx?.scorch?.(...a), pillar: (...a) => ctx.fx?.pillar?.(...a), shock: (...a) => ctx.fx?.shock?.(...a) };
  const ground = (x, z) => ctx.heightAt?.(x, z) ?? 0;
  const blockedAt = (x, z, y) => ctx.shotBlocked?.(x, z, y) ?? false;
  let who = null;                                        // whose effect is running: in the arena everyone else is a foe to it
  const foes = () => ctx.foes?.(who) ?? [];
  const me = () => ctx.me?.() ?? { x: 0, y: 0, z: 0, face: 0, moving: false, rolledAgo: 99, hp: 100 };
  const goblinOf = owner => owner === null ? me() : ctx.goblin?.(owner) ?? null;

  function own(owner) {
    const k = owner ?? '';
    let o = owners.get(k);
    if (!o) owners.set(k, o = { combo: -1, comboAt: -9, uses: {}, buffs: [], hurtHooks: [], killHooks: [], hitHooks: [], guards: [], shields: [], store: new Map(), armed: null, ult: null, equipped: null, haste: 0, guard: 0, reflect: 0, caps: {}, summonAt: 0 });
    return o;
  }
  // the local goblin's running tallies
  const local = { grow: 0, growAt: -9, still: 0, feast: false, heals: 0, healed: [], pepped: [], proc: new Map(), thirds: new Map() };

  /* ---------- entities ---------- */
  function add(owner, step, end) {
    const e = { owner, t: 0, step, end, dead: false };
    ents.add(e);
    return e;
  }
  function drop(e) { if (e.dead) return; e.dead = true; ents.delete(e); e.end?.(); }
  const later = (owner, secs, fn) => {
    if (secs <= 0) return void fn();
    const e = add(owner, () => { if (e.t < secs) return true; fn(); return false; });
    return e;
  };
  // one of a kind per owner (or `max`): the oldest goes
  function cap(owner, kind, e, max = 1) {
    const list = (own(owner).caps[kind] ??= []).filter(v => !v.dead);
    list.push(e);
    while (list.length > max) drop(list.shift());
    own(owner).caps[kind] = list;
    return e;
  }

  /* ---------- meshes: every box list becomes one or two merged meshes ---------- */
  const geos = new Map(), unit = new THREE.BoxGeometry(1, 1, 1), disc = new THREE.CircleGeometry(1, 24);
  function merged(key, list) {
    let g = geos.get(key);
    if (g) return g;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const b of list) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], b[4 + a] - b[1 + a] / 2); hi[a] = Math.max(hi[a], b[4 + a] + b[1 + a] / 2); }
    const mid = lo.map((v, a) => (v + hi[a]) / 2), centred = list.map(([c, w, h, d, x, y, z, glow]) => [c, w, h, d, x - mid[0], y - mid[1], z - mid[2], glow]);
    g = { list: centred, parts: [] };
    if (ctx.kit?.builder) {
      const tmp = new THREE.Group(), made = [ctx.kit.builder(2.4), ctx.kit.builder(2.4)];
      for (const [c, w, h, d, x, y, z, glow] of centred) made[glow ? 1 : 0].box(x, y, z, w, h, d, c);
      made.forEach((b, k) => { const m = b.mesh(tmp, ctx.kit.MATS[k ? 'glow' : 'body']); if (m) g.parts.push([m.geometry, m.material]); });
    }
    geos.set(key, g);
    return g;
  }
  function boxes(key, list, scale = 1) {                // a new copy to put in the world
    const g = merged(key, list);
    let out;
    if (g.parts.length) { out = new THREE.Group(); for (const [geo, mat] of g.parts) out.add(new THREE.Mesh(geo, mat)); }
    else out = ctx.blocks?.(g.list) ?? new THREE.Group();
    out.scale.setScalar(scale);
    return out;
  }
  const weaponMesh = (def, mul = 1) => boxes('w:' + def.key, def.shot ?? def.model ?? [[def.color ?? '#ffffff', .2, .2, .2, 0, 0, 0, 1]], (def.shot ? 1 : .6) * mul);
  const inScene = obj => { ctx.scene?.add(obj); return obj; };
  const remove = obj => { if (obj) ctx.scene?.remove(obj); };
  function glowMesh(geo, color, opacity) {
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  }
  const removeGlow = m => { remove(m); m.material.dispose(); };

  /* ---------- hits: merged, rate limited, then handed to the game ---------- */
  const queue = new Map(), sentAt = new Map(), calls = [], watch = new Map();
  function enqueue(c, foe, dmg, knock, dx, dz, st) {
    const k = keyOf(foe) + '|' + c.def.key + (c.ult ? '|u' : '');
    let q = queue.get(k);
    if (!q) queue.set(k, q = { id: keyOf(foe), dmg: 0, knock: 0, dx, dz, st: new Set(), def: c.def, c });
    q.dmg += dmg; if (Math.abs(knock) >= Math.abs(q.knock)) { q.knock = knock; q.dx = dx; q.dz = dz; }
    for (const s of st) q.st.add(s);
  }
  function flush() {
    if (!queue.size) return;
    while (calls.length && now - calls[0] >= 1) calls.shift();
    let list = null;
    for (const [k, q] of queue) {
      if (calls.length >= 8) break;
      if (now - (sentAt.get(k) ?? -9) < .2) continue;
      list ??= ctx.foes?.(null) ?? [];       // my hits: my foes, even when someone else's delayed effect is flushing
      const foe = list.find(f => keyOf(f) === q.id);
      queue.delete(k);
      if (!foe) continue;
      let dmg = q.dmg;
      if (q.c.ult && foe.boss) {            // an ultimate takes at most 12% of a boss (after the game's bossMul)
        const dealt = q.c.ult.boss, room = Math.max(0, .12 * foe.max / (BOSS_MUL[q.def.rar] ?? 1) - (dealt.get(q.id) ?? 0));
        dmg = Math.min(dmg, room); dealt.set(q.id, (dealt.get(q.id) ?? 0) + dmg);
        if (dmg <= 0 && !q.st.size) continue;
      }
      dmg = dmg > 0 ? Math.max(1, Math.round(dmg)) : 0;
      calls.push(now); sentAt.set(k, now);
      const d = Math.hypot(q.dx, q.dz) || 1;
      watch.set(q.id, { at: now, hp: foe.hp, dmg, x: foe.x, y: foe.y, z: foe.z, foe, c: q.c });
      if (q.def.ult && !q.c.ult) charge = Math.min(100, charge + dmg / 40);
      ctx.hit?.(foe, { dmg, knock: q.knock, dx: q.dx / d, dz: q.dz / d, st: [...q.st], def: q.def, ult: !!q.c.ult });
    }
  }
  function kills() {
    if (!watch.size) return;
    const alive = new Set(foes().map(keyOf));
    for (const [id, w] of watch) {
      if (alive.has(id)) { if (now - w.at > .7) watch.delete(id); continue; }
      watch.delete(id);
      if (now - w.at <= .7 && w.hp - w.dmg * 3.5 <= 0) killed(w);
    }
  }
  function killed({ c, x, y, z, foe, dmg }) {
    const has = m => c.mods.includes(m);
    if (c.def.ult && !c.ult) charge = Math.min(100, charge + 4);
    if (own(null).ult && c.def.rar === 5) ctx.pep?.(6);
    if (has('coin') && Math.random() < .08) ctx.coin?.(x, z);
    if (has('feast')) { ctx.pep?.(10); local.feast = true; }
    if (has('boom') && !c.noBoom) {
      const b = { ...c, mods: c.mods.filter(m => m !== 'boom'), noBoom: true };
      fx.shock(x, y + .5, z, c.color, 2); ring(x, y, z, c.color, 2.2, .3); emit(x, y + .5, z, [c.color, '#fff'], { n: 22, speed: 6, up: 3 }); tone(160, 50, .18, 'sawtooth', .08);
      for (const f of circle(x, y, z, 2)) damage(b, f, dmg * .6, { dx: f.x - x, dz: f.z - z, noChain: true });
    }
    hooked(() => { c.def.onKill?.(primitives(c), foe); for (const h of own(null).killHooks) h.fn(foe); });
  }

  // one raw hit from the local goblin: modifiers, statuses, leech and the rest
  function damage(c, foe, base, o = {}) {
    if (!c.mine || !foe) return;
    const has = m => c.mods.includes(m), g = me(), id = keyOf(foe);
    let dmg = o.raw ? base : base * c.mult, dx = o.dx ?? c.dx, dz = o.dz ?? c.dz, knock = o.knock ?? c.knock;
    const st = new Set(stList(o.st));
    if (dmg > 0) {
      const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      if (has('coop') && (ctx.mates?.() ?? []).some(p => { const d = Math.hypot(p.x - g.x, p.z - g.z); return d > .05 && d < 5; })) dmg *= 1.3;
      if (has('crit') && Math.random() < .2) { dmg *= 3; emit(foe.x, foe.y + 1.2, foe.z, ['#ff8c32', '#fff'], { n: 14, speed: 5 }); }
      if (has('back') && Math.sin(foe.face ?? 0) * dx + Math.cos(foe.face ?? 0) * dz > .35) dmg *= 1.6;
      if (has('execute') && foe.hp < foe.max * .3) dmg *= 2;
      if (has('first') && foe.hp >= foe.max) dmg *= 1.6;
      if (has('grow')) dmg *= 1 + Math.min(.6, local.grow * .12);
      if (has('moving') && g.moving) dmg *= 1.3;
      if (has('still') && local.still >= .5) dmg *= 1.3;
      if (has('dodge') && (g.rolledAgo ?? 99) < 1.5) dmg *= 1.6;
      if (has('shatter') && (foe.stunned || hasStatus(foe, 5) || hasStatus(foe, 6))) dmg *= 1.6;
      if (has('feast') && (local.feast || c.feasting) && !c.noFeast) { dmg *= 1.5; c.feasting = true; local.feast = false; }
      for (const m of c.mods) if (FOE_STATUS[m]) st.add(FOE_STATUS[m]);
      if (has('random')) st.add([1, 4, 6, 9, 2][Math.random() * 5 | 0]);
    }
    for (const code of st) {
      if (!HARD_CC.has(code)) continue;
      const k = id + ':' + code, p = local.proc.get(k) ?? { at: -9, n: 0 };
      p.n++; local.proc.set(k, p);
      if (now - p.at < 4 || (c.fast && p.n % 3)) st.delete(code); else p.at = now;
    }
    if (has('gust') && dmg > 0) {
      const side = (foe.x - g.x) * dz - (foe.z - g.z) * dx < 0 ? -1 : 1, sx = dz * side, sz = -dx * side;
      let n = 0;
      for (const f of circle(foe.x, foe.y, foe.z, 2)) if (keyOf(f) !== id && n++ < 2) enqueue(c, f, 0, 10, sx, sz, []);
      dx = sx; dz = sz; knock = Math.max(10, Math.abs(knock));
    }
    enqueue(c, foe, dmg, knock, dx, dz, st);
    if (dmg <= 0) return;
    if (has('grow') && !c.landed) { local.grow++; local.growAt = now; }
    c.landed = true;
    hooked(() => { for (const h of own(null).hitHooks) h.fn(foe, dmg, c); c.def.onHit?.(primitives(c), foe, dmg); });
    fx.sparks(foe.x, foe.y + .9, foe.z, ['#ffffff', c.color], 8, 8, 3);
    const window = list => { while (list.length && now - list[0] >= 1) list.shift(); return list; };
    if (has('leech') && window(local.healed).length < 4) { local.healed.push(now); ctx.heal?.(2); }
    if (has('heal') && ++local.heals % 6 === 0) { ctx.heal?.(5); emit(g.x, g.y + 1, g.z, '#7dff8a', { n: 10, up: 3, g: -1 }); }
    if (has('pep') && window(local.pepped).length < 3) { local.pepped.push(now); ctx.pep?.(2); }
    if (has('haste')) own(null).haste = now + 2;
    if (has('chain') && !o.noChain) {
      const next = foes().filter(f => keyOf(f) !== id && Math.hypot(f.x - foe.x, f.z - foe.z) < 4.5).sort((a, b) => Math.hypot(a.x - foe.x, a.z - foe.z) - Math.hypot(b.x - foe.x, b.z - foe.z)).slice(0, 2);
      for (const f of next) { zap(foe, f, c.color); damage(c, f, base * .4, { noChain: true, dx: f.x - foe.x, dz: f.z - foe.z }); }
    }
  }
  function zap(a, b, color) {
    const n = Math.max(4, Math.hypot(b.x - a.x, b.z - a.z) * 3 | 0);
    for (let k = 0; k <= n; k++) emit(a.x + (b.x - a.x) * k / n + (Math.random() - .5) * .3, a.y + .9 + (Math.random() - .5) * .4, a.z + (b.z - a.z) * k / n + (Math.random() - .5) * .3, [color, '#ffffff'], { n: 1, speed: .2, up: 0, g: 0, life: .18, size: .1 });
  }

  /* ---------- who is inside a shape ---------- */
  const level = (f, y) => Math.abs((f.y ?? 0) - y) < 1.8;
  const circle = (x, y, z, r, inner = 0) => foes().filter(f => { const d = Math.hypot(f.x - x, f.z - z); return level(f, y) && d <= r + (f.r ?? .4) && d >= inner - (f.r ?? .4); });
  const sector = (x, y, z, face, range, half) => foes().filter(f => {
    const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz), r = f.r ?? .4;
    return level(f, y) && d <= range + r && (d <= .6 + r || Math.abs(angleDiff(Math.atan2(dx, dz), face)) <= half);
  });
  const corridor = (x, y, z, face, len, width) => foes().filter(f => {
    const dx = f.x - x, dz = f.z - z, sx = Math.sin(face), sz = Math.cos(face), along = dx * sx + dz * sz, off = Math.abs(dx * sz - dz * sx), r = f.r ?? .4;
    return level(f, y) && along >= -r && along <= len + r && off <= width / 2 + r;
  });
  const nearest = (x, z, max, skip) => {
    let best = null, bd = max;
    for (const f of foes()) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd && !f.hidden && !skip?.has(keyOf(f))) { bd = d; best = f; } }
    return best;
  };
  const hitAll = (c, list, dmg, x, z, o = {}) => { for (const f of list) damage(c, f, dmg, { dx: f.x - x, dz: f.z - z, ...o }); return list; };

  /* ---------- projectiles ---------- */
  // another goblin's wall, shield or circling motes stop a shot (arena only)
  const walled = (owner, x, y, z) => { for (const e of ents) if (e.blocks && e.owner !== owner && e.blocks(x, y, z)) return true; return false; };
  // o: {x,y,z,dx,dz,speed,range,life,r,dmg,knock,st,pierce,bounce,home,turn,mesh,scale,spin,path,onHit,onEnd,once,split}
  function projectile(c, o) {
    const k = { x: o.x, y: o.y ?? ground(o.x, o.z) + .75, z: o.z, dx: o.dx, dz: o.dz, gone: 0, hit: new Set(), bounces: o.bounce ?? 0 };
    const speed = o.speed ?? 13, life = o.life ?? (o.range ?? 11) / speed, r = o.r ?? .28;
    let mesh = null;
    if (shotMeshes < 60 && o.mesh !== false) { mesh = o.mesh ?? weaponMesh(c.def, o.scale ?? 1); shotMeshes++; mesh.position.set(k.x, k.y, k.z); mesh.rotation.y = Math.atan2(k.dx, k.dz); inScene(mesh); }
    if (blockedAt(k.x, k.z, k.y)) { const g = goblinOf(c.owner); if (g) { k.x = g.x; k.z = g.z; } }
    const e = add(c.owner, dt => {
      if (e.t >= life) return false;
      if (o.home) {
        const f = nearest(k.x + k.dx * 2, k.z + k.dz * 2, o.homeRange ?? 7, k.hit);
        if (f) {
          const want = Math.atan2(f.x - k.x, f.z - k.z), at = Math.atan2(k.dx, k.dz), turn = (o.turn ?? 4) * dt, a = at + Math.max(-turn, Math.min(turn, angleDiff(want, at)));
          k.dx = Math.sin(a); k.dz = Math.cos(a);
        }
      }
      const steps = Math.max(1, Math.ceil(speed * dt / .3)), h = dt / steps;
      for (let s = 0; s < steps; s++) {
        let nx, nz, ny = k.y;
        if (o.path) { const p = o.path(e.t - dt + h * (s + 1), k); if (!p) return false; nx = p.x; nz = p.z; ny = p.y ?? k.y; }
        else { nx = k.x + k.dx * speed * h; nz = k.z + k.dz * speed * h; }
        if (!o.over && blockedAt(nx, nz, ny)) {
          if (k.bounces <= 0) return false;
          k.bounces--;
          if (blockedAt(nx, k.z, ny)) { k.dx = -k.dx; nx = k.x; }
          if (blockedAt(k.x, nz, ny)) { k.dz = -k.dz; nz = k.z; }
          tone(900, 500, .05, 'square', .04);
        }
        if (!o.over && ctx.versus?.() && walled(c.owner, nx, ny, nz)) return false;
        k.x = nx; k.y = ny; k.z = nz;
        if (o.noHit) continue;
        for (const f of foes()) {
          const id = keyOf(f);
          if (k.hit.has(id) || Math.hypot(f.x - k.x, f.z - k.z) > r + (f.r ?? .4) || Math.abs((f.y ?? 0) + .7 - k.y) > 1.5) continue;
          k.hit.add(id);
          const before = o.once?.get(id) ?? 0;
          if (!o.once || before < o.cap) {
            o.once?.set(id, before + 1);
            damage(c, f, (o.dmg ?? c.dmg) * (o.once && before === o.cap - 1 ? .5 : 1) * (k.weak ?? 1), { dx: k.dx, dz: k.dz, knock: o.knock, st: o.st });
            o.onHit?.(f, k);
            emit(k.x, k.y, k.z, [c.color, '#fff'], { n: 6, speed: 3, life: .25 });
          }
          if (o.split && !k.forked) {
            k.forked = true;
            for (const a of [-.7, .7]) {
              const face = Math.atan2(k.dx, k.dz) + a;
              const kid = projectile(c, { ...o, x: k.x, y: k.y, z: k.z, dx: Math.sin(face), dz: Math.cos(face), dmg: (o.dmg ?? c.dmg) * .5, split: false, range: undefined, life: .3, scale: (o.scale ?? 1) * .7, mesh: undefined });
              kid.k.hit.add(id);
            }
          }
          if (!o.pierce) return false;
        }
      }
      if (mesh) {
        mesh.position.set(k.x, k.y, k.z);
        if (o.spin) mesh.rotation.y += o.spin * dt; else mesh.rotation.y = Math.atan2(k.dx, k.dz);
      }
      o.tick?.(k, e.t, dt);
      if (Math.random() < dt * 30) emit(k.x, k.y, k.z, c.color, { n: 1, speed: .3, up: 0, g: 0, life: .2, size: .09 });
      return true;
    }, () => { if (mesh) { remove(mesh); shotMeshes--; } o.onEnd?.(k); });
    e.k = k;
    return e;
  }

  // a lingering strip: the listed points tick each foe at most `max` times
  function strip(c, points, { dmg, r = .7, secs = 1.5, every = .5, max = 2 }) {
    const hits = new Map();
    let next = .15;
    const e = add(c.owner, () => {
      if (Math.random() < .5 && points.length) { const p = points[Math.random() * points.length | 0]; emit(p.x + Math.random() * r - r / 2, ground(p.x, p.z) + .15, p.z + Math.random() * r - r / 2, [c.color, '#fff'], { n: 2, speed: .4, up: 1.4, g: -1, life: .5, size: .12 }); }
      if (e.t >= next && c.mine) {
        next = e.t + every;
        for (const f of foes()) {
          const id = keyOf(f), n = hits.get(id) ?? 0;
          if (n >= max || !points.some(p => Math.hypot(f.x - p.x, f.z - p.z) <= r + (f.r ?? .4))) continue;
          hits.set(id, n + 1); damage(c, f, dmg, { knock: 1 });
        }
      }
      return e.t < secs;
    });
    return e;
  }

  /* ---------- the 38 shapes ---------- */
  function swingFx(c, g, range, half, flip = 1) {
    fx.slash(g.x + c.dx * .3, g.y + .75, g.z + c.dz * .3, Math.atan2(c.dx, c.dz), c.color, range * .85, { arc: Math.min(6, half * 2), flip, tilt: .12, time: .2 });
  }
  const meleeAt = (c, fn) => later(c.owner, c.row.windup, () => { const g = goblinOf(c.owner); if (g) fn(g); });
  const face = c => Math.atan2(c.dx, c.dz);
  function sweep(c, half, flip, mul = 1) {
    meleeAt(c, g => {
      const range = c.shape.range * c.size;
      swingFx(c, g, range, half, flip);
      hitAll(c, sector(g.x, g.y, g.z, face(c), range, half), c.dmg * mul, g.x, g.z);
    });
  }
  function blast(c, x, y, z, r, big = 1) {
    ring(x, y, z, c.color, r, .3); fx.shock(x, y + .2, z, c.color, r * .6, .22); emit(x, y + .2, z, [c.color, '#fff'], { n: 14 * big | 0, speed: 5, up: 3 });
  }
  const zoneAt = (c, secs, step, end) => add(c.owner, dt => c.zoneStep(dt, secs, step), end);
  function beamMesh(x, y, z, dir, len, wide, color, secs, owner) {
    const m = glowMesh(unit, color, .7), core = glowMesh(unit, '#ffffff', .9);
    m.scale.set(wide, wide * .7, len); core.scale.set(.3, .3, 1); m.add(core);
    m.position.set(x + Math.sin(dir) * len / 2, y, z + Math.cos(dir) * len / 2); m.rotation.y = dir; inScene(m);
    const e = add(owner, () => { const k = e.t / secs; m.material.opacity = .7 * (1 - k); core.material.opacity = .9 * (1 - k); m.scale.x = wide * (1 - k * .6); return k < 1; }, () => { core.material.dispose(); removeGlow(m); });
  }

  const SHAPE = {
    swing: c => sweep(c, c.shape.size, 1),
    cleave: c => sweep(c, c.shape.size, -1),
    combo(c) { sweep(c, c.shape.size, c.mv % 3 === 1 ? -1 : 1, c.mv % 3 === 2 ? 9 / 7 : 6 / 7); if (c.mv % 3 === 2) meleeAt(c, g => blast(c, g.x + c.dx * 1.2, g.y, g.z + c.dz * 1.2, 1.3 * c.size)); },
    spin(c) {
      meleeAt(c, g => {
        const r = c.shape.range * c.size;
        for (const a of [0, 3.14]) fx.slash(g.x, g.y + .7, g.z, face(c) + a, c.color, r * .9, { arc: 3.3, time: .26 });
        ring(g.x, g.y, g.z, c.color, r, .3);
        hitAll(c, circle(g.x, g.y, g.z, r), c.dmg, g.x, g.z);
      });
    },
    thrust(c) {
      meleeAt(c, g => {
        const len = c.shape.range * c.size, w = c.shape.size * 2 * c.size;
        beamMesh(g.x + c.dx * .4, g.y + .8, g.z + c.dz * .4, face(c), len - .4, .22 * c.size, c.color, .16, c.owner);
        emit(g.x + c.dx * len, g.y + .8, g.z + c.dz * len, [c.color, '#fff'], { n: 8, speed: 3, life: .25 });
        hitAll(c, corridor(g.x, g.y, g.z, face(c), len, w), c.dmg, g.x, g.z);
      });
    },
    slam(c) {
      meleeAt(c, g => {
        const x = g.x + c.dx * 1.4, z = g.z + c.dz * 1.4, r = c.shape.size * c.size, y = ground(x, z);
        blast(c, x, y, z, r, 1.6); fx.scorch(x, y, z, r * .8, c.color, 1); shake(.14);
        hitAll(c, circle(x, g.y, z, r), c.dmg, x, z);
      });
    },
    flurry(c) {
      for (let i = 0; i < 5; i++) later(c.owner, c.row.windup + i * .06, () => {
        const g = goblinOf(c.owner); if (!g) return;
        const range = c.shape.range * c.size, a = face(c) + (c.rng() - .5) * c.shape.size;
        beamMesh(g.x + Math.sin(a) * .5, g.y + .55 + c.rng() * .6, g.z + Math.cos(a) * .5, a, range - .7, .14, c.color, .1, c.owner);
        hitAll(c, sector(g.x, g.y, g.z, face(c), range, c.shape.size), c.dmg, g.x, g.z, { knock: i === 4 ? c.knock : 1 });
      });
    },
    dash(c) {
      const start = { x: c.x, y: c.y, z: c.z };
      if (c.mine) ctx.lunge?.(c.dx * 36, c.dz * 36);             // decays at e^-9t: about 4 u
      for (let i = 1; i < 5; i++) later(c.owner, i * .04, () => emit(start.x + c.dx * i, start.y + .6, start.z + c.dz * i, [c.color, '#fff'], { n: 6, speed: 1, up: .5, g: 0, life: .3 }));
      later(c.owner, c.row.windup, () => {
        const len = 5 * c.size;
        beamMesh(start.x, start.y + .7, start.z, face(c), len, .5 * c.size, c.color, .2, c.owner);
        hitAll(c, corridor(start.x, start.y, start.z, face(c), len, c.shape.size * 2 * c.size), c.dmg, start.x, start.z);
      });
    },
    leap(c) {
      if (c.mine) {
        const f = c.target && Math.hypot(c.target.x - c.x, c.target.z - c.z), d = Math.max(0, Math.min(c.shape.range, f ?? 2.5) - 1);
        ctx.hop?.(3.1); ctx.lunge?.(c.dx * d * 9.4, c.dz * d * 9.4);
      }
      meleeAt(c, g => {
        const x = g.x + c.dx * .6, z = g.z + c.dz * .6, r = c.shape.size * c.size, y = ground(x, z);
        blast(c, x, y, z, r, 2); fx.scorch(x, y, z, r * .7, c.color, .9); shake(.18); tone(120, 40, .18, 'sawtooth', .1);
        hitAll(c, circle(x, y, z, r), c.dmg, x, z);
      });
    },
    whip(c) {
      meleeAt(c, g => {
        const len = c.shape.range * c.size, a = face(c);
        for (let i = 1; i <= 16; i++) later(c.owner, i * .008, () => { const t = i / 16, side = Math.sin(t * Math.PI) * .9 * (1 - t); emit(g.x + c.dx * len * t + c.dz * side, g.y + .8 + Math.sin(t * 6) * .15, g.z + c.dz * len * t - c.dx * side, i > 13 ? '#ffffff' : c.color, { n: 2, speed: .2, up: 0, g: 0, life: .2, size: .13 }); });
        hitAll(c, corridor(g.x, g.y, g.z, a, len, c.shape.size * 2 * c.size), c.dmg, g.x, g.z);
      });
    },
    flail(c) {
      meleeAt(c, g => {
        const r = c.shape.range * c.size, head = weaponMesh(c.def, 1.3 * c.size), a0 = face(c) - 2.4;
        inScene(head); ring(g.x, g.y, g.z, c.color, r, .3);
        const e = add(c.owner, () => { const p = goblinOf(c.owner), a = a0 + e.t / .22 * TAU; head.position.set(p.x + Math.sin(a) * r * .8, p.y + .8, p.z + Math.cos(a) * r * .8); head.rotation.y = a + 1.57; emit(head.position.x, head.position.y, head.position.z, c.color, { n: 2, speed: .4, up: 0, g: 0, life: .2 }); return e.t < .22; }, () => remove(head));
        hitAll(c, circle(g.x, g.y, g.z, r), c.dmg, g.x, g.z);
      });
    },

    bolt: c => projectile(c, c.aimed({ speed: 13 })),
    lance: c => projectile(c, c.aimed({ speed: 22, r: .45, scale: 1.5 })),
    seek: c => projectile(c, c.aimed({ speed: 10, home: true, turn: 7, range: 14 })),
    ricochet: c => projectile(c, c.aimed({ speed: 14, bounce: 3 + c.bounce, spin: 20 })),
    pellets(c) {
      const once = new Map();
      for (let i = -2; i <= 2; i++) { const a = face(c) + i * .09; projectile(c, c.aimed({ speed: 14, dx: Math.sin(a), dz: Math.cos(a), r: .22, scale: .6, once, cap: 3 })); }
    },
    burst(c) { for (let i = 0; i < 3; i++) later(c.owner, i * .09, () => { const g = goblinOf(c.owner); if (g) projectile(c, c.aimed({ speed: 15, x: g.x + c.dx * .6, z: g.z + c.dz * .6, scale: .75 })); }); },
    boomer(c) {
      const range = c.shape.range * c.size, out = range / 11;
      let back = false;
      projectile(c, c.aimed({ speed: 11, life: out * 2.6, pierce: true, r: c.mods.includes('pierce') ? .65 : .45, spin: 18, scale: 1.1, path(t, k) {
        if (t <= out) return { x: k.x + k.dx * 11 * (1 / 60), z: k.z + k.dz * 11 * (1 / 60) };
        const g = goblinOf(c.owner); if (!g) return null;
        if (!back) { back = true; k.hit.clear(); k.weak = .4; }
        const dx = g.x - k.x, dz = g.z - k.z, d = Math.hypot(dx, dz);
        if (d < .6) return null;
        k.dx = dx / d; k.dz = dz / d;
        return { x: k.x + k.dx * 13 / 60, z: k.z + k.dz * 13 / 60 };
      }, over: true }));
    },
    roll(c) {
      projectile(c, c.aimed({ speed: 8, pierce: true, r: .7, scale: 1.4, range: c.shape.range * c.size, tick(k, t) { k.y = ground(k.x, k.z) + .4; if (Math.random() < .3) emit(k.x, k.y - .3, k.z, ['#c8b8a0', c.color], { n: 2, speed: 1.5, up: 1, life: .35 }); } }));
    },
    hook(c) {
      projectile(c, c.aimed({ speed: 16, r: .4, knock: -14, tick(k) { const g = goblinOf(c.owner); if (!g) return; for (let i = 1; i < 5; i++) emit(g.x + (k.x - g.x) * i / 5, g.y + .75, g.z + (k.z - g.z) * i / 5, c.color, { n: 1, speed: 0, up: 0, g: 0, life: .06, size: .09 }); } }));
    },
    lob(c) { arcShot(c, .55, 2.2, (x, y, z, hit) => { const r = c.shape.size * c.size; blast(c, x, y, z, r, 2); fx.scorch(x, y, z, r * .6, c.color, .8); tone(150, 50, .15, 'sawtooth', .07); for (const f of circle(x, y, z, r)) if (!hit.has(keyOf(f))) { hit.add(keyOf(f)); damage(c, f, c.dmg, { dx: f.x - x, dz: f.z - z }); } }); },
    cluster(c) {
      arcShot(c, .45, 1.2, (x, y, z) => {
        const r = c.shape.size * c.size;
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * TAU + c.rng(), bit = weaponMesh(c.def, .5);
          bit.position.set(x, y + .3, z); inScene(bit);
          const e = add(c.owner, () => { const k = e.t / .3; bit.position.set(x + Math.sin(a) * r * .8 * k, y + .2 + Math.sin(k * Math.PI), z + Math.cos(a) * r * .8 * k); bit.rotation.y = e.t * 20; if (k < 1) return true; blast(c, bit.position.x, y, bit.position.z, .6, .4); return false; }, () => remove(bit));
        }
        tone(500, 100, .12, 'square', .07); ring(x, y, z, c.color, r, .3);
        later(c.owner, .2, () => hitAll(c, circle(x, y, z, r), c.dmg, x, z));
      });
    },
    stream(c) {
      for (let i = 0; i < 4; i++) later(c.owner, i * .125, () => {
        const g = goblinOf(c.owner); if (!g) return;
        const range = c.shape.range * c.size, a = face(c), half = c.shape.size;
        for (let k = 0; k < 7; k++) { const d = a + (Math.random() - .5) * half * 2, sp = range * 2.4; particleRay(g.x + c.dx * .7, g.y + .75, g.z + c.dz * .7, Math.sin(d) * sp, Math.cos(d) * sp, c.color, .28, c.owner); }
        hitAll(c, sector(g.x, g.y, g.z, a, range, half), c.dmg, g.x, g.z, { knock: 1 });
      });
    },
    orbit(c) {
      const motes = [0, 1, 2].map(() => inScene(weaponMesh(c.def, .8 * c.size))), last = new Map(), r = c.shape.range * c.size;
      const at = i => { const g = goblinOf(c.owner), a = i * TAU / 3 + e.t * 5; return { x: g.x + Math.sin(a) * r, y: g.y + .8, z: g.z + Math.cos(a) * r, a }; };
      const e = add(c.owner, () => {
        motes.forEach((m, i) => {
          const p = at(i); m.position.set(p.x, p.y, p.z); m.rotation.y = p.a + 1.57;
          if (Math.random() < .3) emit(p.x, p.y, p.z, c.color, { n: 1, speed: .2, up: 0, g: 0, life: .25 });
          for (const f of circle(p.x, p.y - .8, p.z, .45)) { const id = keyOf(f); if (now - (last.get(id) ?? -9) < .75) continue; last.set(id, now); const g = goblinOf(c.owner); damage(c, f, c.dmg, { dx: f.x - g.x, dz: f.z - g.z }); }
        });
        return e.t < 4;
      }, () => motes.forEach(remove));
      e.blocks = (x, y, z) => motes.some(m => Math.hypot(m.position.x - x, m.position.z - z) < .55);
      cap(c.owner, 'orbit', e);
    },

    strike(c) {
      const { x, z } = c.at, y = ground(x, z), r = c.shape.size * c.size, fall = weaponMesh(c.def, 2.6 * c.size);
      ring(x, y, z, c.color, r, .35); fall.rotation.x = 1.57; inScene(fall);
      const e = add(c.owner, () => {
        const k = e.t / .35; fall.position.set(x, y + .5 + 6 * Math.max(0, 1 - k * k), z);
        if (k < 1) return true;
        blast(c, x, y, z, r, 2); fx.pillar(x, y, z, c.color, r * .5, 4, .25); fx.scorch(x, y, z, r * .7, c.color, .9); shake(.14); tone(100, 40, .16, 'sawtooth', .09);
        hitAll(c, circle(x, y, z, r), c.dmg, x, z);
        return false;
      }, () => remove(fall));
    },
    rain(c) {
      const { x, z } = c.at, y = ground(x, z), r = c.shape.size * c.size, hits = new Map();
      ring(x, y, z, c.color, r, .5);
      for (let i = 0; i < 8; i++) {
        const a = c.rng() * TAU, d = i % 4 === 0 ? c.rng() * .25 : Math.sqrt(c.rng()) * r, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
        later(c.owner, .1 + i * .11, () => {
          const m = weaponMesh(c.def, .8 * c.size); m.rotation.x = 1.57; inScene(m);
          const e = add(c.owner, () => {
            const k = e.t / .18; m.position.set(px, ground(px, pz) + .2 + 4 * Math.max(0, 1 - k), pz);
            if (k < 1) return true;
            blast(c, px, ground(px, pz), pz, 1, .5);
            for (const f of circle(px, ground(px, pz), pz, 1 * c.size)) { const id = keyOf(f), n = hits.get(id) ?? 0; if (n < 2) { hits.set(id, n + 1); damage(c, f, c.dmg * (n ? .6 : 1), { dx: f.x - px, dz: f.z - pz, knock: 2 }); } }
            return false;
          }, () => remove(m));
        });
      }
    },
    beam(c) {
      later(c.owner, .08, () => {
        const g = goblinOf(c.owner); if (!g) return;
        const a = face(c), max = c.shape.range * c.size, wide = c.shape.size * c.size;
        let len = 1; while (len < max && !blockedAt(g.x + c.dx * len, g.z + c.dz * len, g.y + .8)) len += .4;
        const fire = (dir, dmg) => { beamMesh(g.x + Math.sin(dir) * .6, g.y + .8, g.z + Math.cos(dir) * .6, dir, len - .6, wide * .8, c.color, .3, c.owner); hitAll(c, corridor(g.x, g.y, g.z, dir, len, wide), dmg, g.x, g.z); };
        fire(a, c.dmg); tone(1200, 200, .2, 'sawtooth', .08);
        if (c.mods.includes('split')) for (const d of [-.45, .45]) fire(a + d, c.dmg * .5);
        if (c.mods.includes('trail')) strip(c, Array.from({ length: len | 0 }, (_, i) => ({ x: g.x + c.dx * (i + 1), z: g.z + c.dz * (i + 1) })), { dmg: c.dmg * .15, secs: 1.5 });
      });
    },
    arc(c) {
      const g = goblinOf(c.owner); if (!g) return;
      const seen = new Set(), first = c.target ?? nearest(c.at.x, c.at.z, c.shape.size);
      let from = { x: g.x, y: g.y, z: g.z }, f = first;
      if (!f) { zap(from, { x: c.at.x, z: c.at.z }, c.color); return; }
      for (let i = 0; i < 3 && f; i++) {
        seen.add(keyOf(f)); zap(from, f, c.color); fx.shock(f.x, f.y + .9, f.z, c.color, .8, .18);
        damage(c, f, c.dmg, { dx: f.x - from.x, dz: f.z - from.z });
        from = f; f = nearest(from.x, from.z, c.shape.size * c.size, seen);
      }
      tone(1500, 120, .15, 'sawtooth', .08);
    },
    nova(c) {
      later(c.owner, .12, () => {
        const g = goblinOf(c.owner); if (!g) return;
        const r = c.shape.size * c.size;
        ring(g.x, g.y, g.z, c.color, r, .4); ring(g.x, g.y, g.z, '#ffffff', r * .6, .25); fx.shock(g.x, g.y + .6, g.z, c.color, r * .8, .28);
        for (let i = 0; i < 24; i++) emit(g.x + Math.sin(i / 24 * TAU) * r * .7, g.y + .4, g.z + Math.cos(i / 24 * TAU) * r * .7, c.color, { n: 1, speed: 2, up: 1.5 });
        hitAll(c, circle(g.x, g.y, g.z, r), c.dmg, g.x, g.z);
      });
    },
    cone(c) {
      later(c.owner, .1, () => {
        const g = goblinOf(c.owner); if (!g) return;
        const range = c.shape.range * c.size, half = c.shape.size, a = face(c);
        for (let k = 0; k < 26; k++) { const d = a + (Math.random() - .5) * half * 2, sp = range * (2 + Math.random() * 1.6); particleRay(g.x + c.dx * .7, g.y + .8, g.z + c.dz * .7, Math.sin(d) * sp, Math.cos(d) * sp, k % 4 ? c.color : '#ffffff', .25, c.owner); }
        hitAll(c, sector(g.x, g.y, g.z, a, range, half), c.dmg, g.x, g.z);
      });
    },
    mine(c) {
      const { x, z } = c.at, y = ground(x, z), r = c.shape.size * c.size, m = inScene(weaponMesh(c.def, c.size));
      const e = add(c.owner, () => {
        m.position.set(x, y + .22, z); m.rotation.y = e.t * 1.5;
        if (e.t % .8 < .02) ring(x, y, z, c.color, .6, .3);
        if (e.t < .35) return true;
        if (!circle(x, y, z, r).length) return e.t < 7.9;
        blast(c, x, y, z, r, 2); fx.scorch(x, y, z, r * .6, c.color, .9); tone(180, 60, .16, 'sawtooth', .09);
        hitAll(c, circle(x, y, z, r), c.dmg, x, z);
        return false;
      }, () => remove(m));
      cap(c.owner, 'mine', e, 3);
    },
    turret(c) {
      const { x, z } = c.at, y = ground(x, z), m = inScene(weaponMesh(c.def, 1.4 * c.size)), base = inScene(new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ color: '#3a3346' })));
      base.scale.set(.3, .5, .3); base.position.set(x, y + .25, z); blast(c, x, y, z, .9, .6);
      const o = own(c.owner);
      const e = add(c.owner, () => {
        const f = nearest(x, z, c.shape.range);
        const a = f ? Math.atan2(f.x - x, f.z - z) : e.t * 1.2;
        m.position.set(x, y + .72, z); m.rotation.y = a;
        if (f && e.t >= .25 && now >= o.summonAt) { o.summonAt = now + c.row.period - 1e-3; projectile(c, { x, y: y + .75, z, dx: Math.sin(a), dz: Math.cos(a), speed: 14, range: c.shape.range + 1, scale: .6, home: true, turn: 3 }); tone(700, 300, .06, 'square', .04); }
        return e.t < 6;
      }, () => { remove(m); remove(base); base.material.dispose(); });
      cap(c.owner, 'turret', e);
    },
    pet(c) {
      let { x, z } = c.at;
      const o = own(c.owner);
      const m = inScene(weaponMesh(c.def, 1.5 * c.size));
      blast(c, x, ground(x, z), z, .9, .6);
      const e = add(c.owner, dt => {
        const g = goblinOf(c.owner), f = nearest(g.x, g.z, c.shape.range);
        const goal = f ?? { x: g.x + 1, z: g.z + .4 }, dx = goal.x - x, dz = goal.z - z, d = Math.hypot(dx, dz), stop = f ? .5 + (f.r ?? .4) : .4;
        if (d > stop) { const s = Math.min(d - stop, 4.8 * dt); x += dx / d * s; z += dz / d * s; }
        m.position.set(x, ground(x, z) + .35 + Math.abs(Math.sin(e.t * 9)) * .22, z); m.rotation.y = Math.atan2(dx, dz);
        if (f && d <= stop + .35 && e.t >= .2 && now >= o.summonAt) { o.summonAt = now + c.row.period - 1e-3; damage(c, f, c.dmg, { dx, dz }); emit(f.x, f.y + .7, f.z, [c.color, '#fff'], { n: 8, speed: 3 }); tone(300, 120, .08, 'square', .05); }
        return e.t < 6;
      }, () => remove(m));
      cap(c.owner, 'turret', e);
    },
    vortex(c) {
      const { x, z } = c.at, y = ground(x, z), r = c.shape.size * c.size, m = glowMesh(disc, c.color, .25);
      m.rotation.x = -Math.PI / 2; m.position.set(x, y + .06, z); m.scale.setScalar(r); inScene(m);
      let beat = 0;
      const marks = [.3, .8, 1.2, 1.45, 1.7];
      const e = add(c.owner, () => {
        for (let i = 0; i < 2; i++) { const a = e.t * 7 + i * 3.14 + Math.random(), d = r * (1 - e.t * 2 % 1); emit(x + Math.sin(a) * d, y + .3 + Math.random(), z + Math.cos(a) * d, [c.color, '#fff'], { n: 1, speed: .3, up: 0, g: 0, life: .25 }); }
        m.material.opacity = .25 + Math.sin(e.t * 12) * .08;
        if (beat < marks.length && e.t >= marks[beat]) {
          for (const f of circle(x, y, z, r)) {
            const d = Math.hypot(f.x - x, f.z - z), o = { dx: x - f.x, dz: z - f.z, knock: Math.min(12, d * 6) };
            if (beat < 2) { if (c.mine && d > .2) enqueue(c, f, 0, o.knock, o.dx, o.dz, []); }
            else damage(c, f, c.dmg, { ...o, knock: Math.min(3, d * 3) });
          }
          if (beat >= 2) ring(x, y, z, c.color, r * .7, .22);
          beat++;
        }
        return e.t < 1.85;
      }, () => removeGlow(m));
    },
    wall(c) {
      const g = goblinOf(c.owner); if (!g) return;
      const x = c.at.x, z = c.at.z, y = ground(x, z), len = c.shape.size * 1.8 * c.size, ax = c.dz, az = -c.dx;
      const list = c.def.shot ?? c.def.model, group = new THREE.Group();
      for (let i = -2; i <= 2; i++) { const m = boxes('w:' + c.def.key, list, 1.3 * c.size); m.position.set(ax * i * len / 5, .55, az * i * len / 5); m.rotation.set(-1.35, face(c), 0, 'YXZ'); group.add(m); }
      const sheet = glowMesh(unit, c.color, .16); sheet.scale.set(len, 1.1, .2); sheet.position.y = .55; sheet.rotation.y = face(c); group.add(sheet);
      group.position.set(x, y, z); inScene(group); tone(120, 300, .2, 'triangle', .08);
      const touch = new Map();
      const e = add(c.owner, () => {
        group.scale.y = Math.min(1, e.t * 8);
        for (const f of foes()) {
          const dx = f.x - x, dz = f.z - z, along = dx * ax + dz * az, off = dx * c.dx + dz * c.dz, rad = f.r ?? .4;
          if (Math.abs(along) > len / 2 + rad || Math.abs(off) > .35 + rad) continue;
          const t = touch.get(keyOf(f)) ?? { at: -9, n: 0 };
          if (t.n >= 2 || now - t.at < .6) continue;
          t.at = now; t.n++; touch.set(keyOf(f), t);
          damage(c, f, c.dmg, { dx: c.dx * (off < 0 ? -1 : 1), dz: c.dz * (off < 0 ? -1 : 1), knock: 9 });
        }
        return e.t < 3;
      }, () => { remove(group); sheet.material.dispose(); });
      e.blocks = (bx, by, bz) => { const dx = bx - x, dz = bz - z; return Math.abs(dx * ax + dz * az) < len / 2 + .1 && Math.abs(dx * c.dx + dz * c.dz) < .45; };
      cap(c.owner, 'wall', e);
    },
    wake(c) {
      const g = goblinOf(c.owner); if (!g) return;
      const points = [], r = c.shape.size * c.size;
      for (let d = .9; d <= c.shape.range * c.size; d += .8) points.push({ x: g.x + c.dx * d, z: g.z + c.dz * d });
      let last = { x: g.x, z: g.z };
      const s = strip(c, points, { dmg: c.dmg, r, every: .45, max: 2, secs: 2 }), run = s.step;
      s.step = dt => { const p = goblinOf(c.owner); if (Math.hypot(p.x - last.x, p.z - last.z) > .6) { last = { x: p.x, z: p.z }; points.push(last); if (points.length > 14) points.shift(); } return run(dt); };
    },
    pool(c) {
      const { x, z } = c.at, y = ground(x, z), r = c.shape.size * c.size, m = glowMesh(disc, c.color, .4);
      m.rotation.x = -Math.PI / 2; m.position.set(x, y + .07, z); inScene(m); blast(c, x, y, z, r);
      let beat = 0;
      const e = add(c.owner, () => {
        m.scale.setScalar(r * Math.min(1, .3 + e.t * 4)); m.material.opacity = e.t > 2 ? (2.4 - e.t) : .4 + Math.sin(e.t * 8) * .06;
        if (Math.random() < .4) { const a = Math.random() * TAU, d = Math.random() * r; emit(x + Math.sin(a) * d, y + .1, z + Math.cos(a) * d, [c.color, '#fff'], { n: 1, speed: .2, up: 1.6, g: -.5, life: .5 }); }
        if (beat < 4 && e.t >= .1 + beat * .5) { beat++; hitAll(c, circle(x, y, z, r), c.dmg, x, z, { knock: 0 }); }
        return e.t < 2.4;
      }, () => removeGlow(m));
      cap(c.owner, 'pool', e);
    },
    wave(c) {
      const g = goblinOf(c.owner); if (!g) return;
      const a = face(c), range = c.shape.range * c.size, wide = c.shape.size * 2 * c.size, hit = new Set(), start = { x: g.x, z: g.z };
      const list = [-2, -1, 0, 1, 2].flatMap(i => [[c.color, wide / 5, .7 - Math.abs(i) * .12, .3, i * wide / 5, (.7 - Math.abs(i) * .12) / 2, -Math.abs(i) * .15, 1], ['#ffffff', wide / 5, .1, .3, i * wide / 5, .75 - Math.abs(i) * .12, -Math.abs(i) * .15, 1]]);
      const m = inScene(boxes('wave:' + c.color + wide.toFixed(1), list)); m.rotation.y = a;
      const e = add(c.owner, () => {
        const d = .6 + e.t * 10, x = start.x + c.dx * d, z = start.z + c.dz * d, y = ground(x, z);
        m.position.set(x, y + .4, z);
        emit(x + c.dz * (Math.random() - .5) * wide, y + .2, z - c.dx * (Math.random() - .5) * wide, [c.color, '#fff'], { n: 1, speed: .5, up: 1.5, life: .3 });
        for (const f of foes()) {
          const dx = f.x - start.x, dz = f.z - start.z, along = dx * c.dx + dz * c.dz, off = Math.abs(dx * c.dz - dz * c.dx), rad = f.r ?? .4;
          if (hit.has(keyOf(f)) || Math.abs(along - d) > .5 + rad || off > wide / 2 + rad) continue;
          hit.add(keyOf(f)); damage(c, f, c.dmg, { dx: c.dx, dz: c.dz });
        }
        return d < range && !blockedAt(x, z, y + .6);
      }, () => remove(m));
    }
  };

  // lobbed things: up, over, land; `bounce` sends them on twice more
  function arcShot(c, secs, high, land) {
    const g = goblinOf(c.owner); if (!g) return;
    const reach = c.shape.range * c.size, t = c.target ?? c.at, hit = new Set();
    const d0 = Math.max(1.5, Math.min(reach, c.target ? Math.hypot(t.x - c.x, t.z - c.z) : reach / 2));
    const hop = (x0, z0, x1, z1, time, up, left) => {
      const m = inScene(weaponMesh(c.def, 1.1 * c.size));
      const e = add(c.owner, () => {
        const k = Math.min(1, e.t / time), x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k;
        m.position.set(x, ground(x1, z1) * k + ground(x0, z0) * (1 - k) + .75 * (1 - k) + .15 + Math.sin(k * Math.PI) * up, z); m.rotation.set(e.t * 9, face(c), 0);
        if (Math.random() < .3) emit(x, m.position.y, z, c.color, { n: 1, speed: .2, up: 0, g: 0, life: .2 });
        if (k < 1) return true;
        land(x1, ground(x1, z1), z1, hit);
        if (left > 0) hop(x1, z1, x1 + c.dx * 2, z1 + c.dz * 2, .3, up * .5, left - 1);
        return false;
      }, () => remove(m));
    };
    const x = c.x + c.dx * d0, z = c.z + c.dz * d0;
    hop(c.x, c.z, x, z, secs, high, c.bounce);
  }
  function particleRay(x, y, z, vx, vz, color, secs, owner) {
    const e = add(owner, () => { emit(x + vx * e.t, y - e.t, z + vz * e.t, color, { n: 1, speed: .3, up: 0, g: 0, life: .12, size: .15 }); return e.t < secs * .6; });
  }

  /* ---------- one use of a catalog weapon ---------- */
  function cast(owner, def, row) {
    const mine = owner === null, cooked = rowOf(def);
    const dx = row.dx ?? 0, dz = row.dz ?? 1, mv = row.mv ?? row.extra ?? 0, rng = mulberry(hash(row.id ?? ++serial));
    const g = goblinOf(owner);
    const zone = !custom(def) && SHAPES[def.act]?.cls === 'zone';
    const c = { owner, mine, def, row: cooked, id: row.id, mv, rng, dx, dz, mods: def.mods ?? [], color: def.color ?? '#ffffff', mult: custom(def) ? def.power ?? 1 : 1, size: 1, knock: cooked.knock, shape: SHAPES[def.act] };
    c.x = zone ? g?.x ?? row.x : row.x; c.y = zone ? g?.y ?? row.y : row.y; c.z = zone ? g?.z ?? row.z : row.z;
    c.at = { x: row.x, y: row.y, z: row.z };
    c.dmg = custom(def) ? cooked.damage / c.mult : cooked.damage;       // `power` is applied once, in damage()
    c.bounce = c.mods.includes('bounce') ? 2 : 0;
    c.fast = c.shape && c.shape.cls === 'shot' && c.shape.period / c.shape.hits < .3;
    return c;
  }
  function fire(owner, defOrKey, row) {
    const def = typeof defOrKey === 'string' ? defs.get(defOrKey) : defOrKey;
    if (!def || !row) return;
    const o = own(owner), mv = row.mv ?? row.extra ?? 0, age = Math.max(0, (row.age ?? 0) / 1000);       // age: ms, as in the packet
    if (!goblinOf(owner) || age > 4) return;
    const c = cast(owner, def, row);
    o.equipped = def;
    who = owner;
    const before = new Set(ents);
    const [f0, f1, secs, wave] = def.sfx ?? [420, 180, .1, 'square'];
    tone(f0, f1, secs, wave, c.mine ? .07 : .035);
    if (c.mine) {
      if (mv < 3) { o.combo = mv; o.comboAt = now; }
      o.uses[def.key] = (o.uses[def.key] ?? 0) + 1;
      if (c.mods.includes('guard')) o.guard = now + 1;
      if (c.mods.includes('reflect')) o.reflect = now + Math.max(.45, c.row.period);
      if (now - local.growAt > 2) local.grow = 0;
    }
    if (custom(def)) customUse(c, row);
    else {
      c.target = c.shape.cls === 'zone' ? nearest(c.at.x, c.at.z, 1.2) : frontFoe(c, c.row.aim);
      if (c.mods.includes('homing') && ['lob', 'cluster', 'stream'].includes(def.act)) {        // no projectile to steer: aim the whole thing
        const f = c.target ?? nearest(c.x, c.z, c.shape.range);
        if (f) { const a = Math.atan2(f.x - c.x, f.z - c.z); c.target = f; c.dx = Math.sin(a); c.dz = Math.cos(a); }
      }
      c.aimed = extra => ({ x: c.x + c.dx * .6, z: c.z + c.dz * .6, y: c.y + .75, dx: c.dx, dz: c.dz, range: c.shape.range * c.size, scale: c.size, bounce: c.bounce,
        pierce: c.mods.includes('pierce'), home: c.mods.includes('homing'), split: c.mods.includes('split'), r: .28 * c.size, ...extra });
      if (mv === 4 && c.mods.includes('third')) { c.mult *= 2; c.size *= 1.35; fx.pillar(c.x, c.y, c.z, c.color, .7, 3, .25); }
      if (c.mods.includes('giant') && c.rng() < .2) { c.size *= 1.5; fx.shock(c.x, c.y + .8, c.z, c.color, 1.6, .25); tone(90, 260, .2, 'square', .08); }
      SHAPE[def.act]?.(c);
      if (c.mine && c.shape.cls === 'melee' && def.act !== 'dash' && def.act !== 'leap') ctx.lunge?.(c.dx * 3, c.dz * 3);   // the small step into a swing
      if (c.mods.includes('trail') && def.act !== 'beam') {
        const g = goblinOf(owner), n = Math.max(2, Math.min(8, (c.shape.cls === 'zone' ? Math.hypot(c.at.x - g.x, c.at.z - g.z) : c.shape.range) | 0));
        later(owner, c.row.windup + .1, () => strip(c, Array.from({ length: n }, (_, i) => ({ x: g.x + c.dx * (i + 1), z: g.z + c.dz * (i + 1) })), { dmg: c.dmg * c.shape.hits * .13, secs: 1.5, max: 2 }));
      }
      if (c.mods.includes('quake')) later(owner, c.row.windup + .25, () => {
        const g = goblinOf(owner); if (!g) return;
        const x = g.x + c.dx * 1.4, z = g.z + c.dz * 1.4, y = ground(x, z);
        ring(x, y, z, c.color, 3, .4); ring(x, y, z, '#c8a878', 2.2, .3); shake(.12);
        hitAll(c, circle(x, y, z, 3 * c.size), c.dmg * .2, x, z);
      });
      if (c.mods.includes('echo')) later(owner, .6, () => {
        const g = goblinOf(owner); if (!g) return;
        const b = { ...c, mult: c.mult * .35, x: g.x, y: g.y, z: g.z, noFeast: true };
        b.aimed = extra => ({ ...c.aimed(extra), x: g.x + c.dx * .6, z: g.z + c.dz * .6 });
        ring(g.x, g.y, g.z, c.color, 1.2, .25); SHAPE[def.act]?.(b);
      });
    }
    if (age > 0) {                                 // catch a late packet up
      const made = () => [...ents].filter(e => !before.has(e));
      for (let t = 0; t + 1 / 60 <= Math.min(age, 1); t += 1 / 60) for (const e of made()) step(e, 1 / 60);
    }
    who = null;
    flush();
  }
  // the foe an attack is meant for: nearest in the front cone, else one right beside us
  function frontFoe(c, range) {
    let best = null, bd = range + .5, a = Math.atan2(c.dx, c.dz);
    for (const f of foes()) {
      const dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz);
      if (d < bd && !f.hidden && level(f, c.y) && Math.abs(angleDiff(Math.atan2(dx, dz), a)) < .75) { bd = d; best = f; }
    }
    return best;
  }

  /* ---------- legendaries, mythics and their primitives (P) ---------- */
  function primitives(c) {
    const o = own(c.owner), owner = c.owner, mine = c.mine;
    const spec = v => typeof v === 'number' ? { dmg: v } : v ?? {};
    const give = (list, x, z, v) => { const s = spec(v); for (const f of list) damage(c, f, s.dmg ?? s.damage ?? c.dmg, { dx: s.dx ?? f.x - x, dz: s.dz ?? f.z - z, knock: s.knock, st: s.st, noChain: s.noChain }); return list; };
    const P = {
      mine, THREE, fx: ctx.fx ?? fx, emit, ring, tone, shake, flash, floatText, kit: ctx.kit, color: c.color, def: c.def, atk: c.atk,
      // remote owners cannot heal, move or pay out, even by mistake
      ctx: mine ? ctx : { ...ctx, hit() {}, heal() {}, pep() {}, move() {}, lunge() {}, hop() {}, coin() {}, decoy() {}, place() {}, sky() {}, tint() {}, flash() {}, shake() {} },
      get state() { let s = o.store.get(c.def.key); if (!s) o.store.set(c.def.key, s = {}); return s; },
      foes, me, goblin: () => goblinOf(owner), rng: c.rng, heightAt: ground,
      hit(foe, dmg, opts = {}) { damage(c, foe, dmg ?? c.dmg, { ...opts, dx: opts.dx ?? foe.x - (goblinOf(owner)?.x ?? foe.x), dz: opts.dz ?? foe.z - (goblinOf(owner)?.z ?? foe.z) }); return foe; },
      cone(x, z, dir, r, half, opts) { return give(sector(x, goblinOf(owner)?.y ?? ground(x, z), z, dir, r, half), x, z, opts); },
      circle(x, z, r, opts, inner = 0) { return give(circle(x, ground(x, z), z, r, inner), x, z, opts); },
      lane(x, z, dir, len, width, opts) { return give(corridor(x, goblinOf(owner)?.y ?? ground(x, z), z, dir, len, width), x, z, opts); },
      shot(s = {}) {
        const g = goblinOf(owner) ?? c.at, dir = s.face ?? (s.dx !== undefined ? Math.atan2(s.dx, s.dz) : Math.atan2(c.dx, c.dz));
        const mesh = s.rig?.root ?? s.mesh ?? (s.boxes ? boxes('s:' + c.def.key + ':' + JSON.stringify(s.boxes).length + s.boxes[0][0], s.boxes, s.scale ?? 1) : undefined);
        const k = projectile(c, { ...s, x: s.x ?? g.x + Math.sin(dir) * .6, z: s.z ?? g.z + Math.cos(dir) * .6, dx: Math.sin(dir), dz: Math.cos(dir), mesh, dmg: s.dmg ?? s.damage ?? c.dmg,
          onHit: s.onHit, onEnd: s.onEnd });
        k.k.end = () => drop(k);
        return k.k;
      },
      zone(z) {
        const area = { x: z.x, z: z.z, r: z.r ?? 2, t: 0, end() { area.done = true; } };
        const life = Math.min(8, z.life ?? 1), dmg = z.dmg ?? z.damage;
        let next = z.delay ?? 0;
        const inside = () => circle(area.x, ground(area.x, area.z), area.z, area.r);
        const e = add(owner, dt => {
          area.t = e.t;
          if (e.t >= next && !area.done) {
            next += z.every ?? life + 1;
            const list = inside();
            if (z.onTick) z.onTick(area, list); else if (dmg) give(list, area.x, area.z, z);
          }
          z.update?.(area, dt);
          return !area.done && e.t < life + (z.delay ?? 0);
        }, () => z.onEnd?.(area, inside()));
        return area;
      },
      actor(a) {
        const root = a.rig?.root ?? (a.boxes ? boxes('a:' + c.def.key + ':' + JSON.stringify(a.boxes).length + a.boxes[0][0], a.boxes, a.scale ?? 1) : new THREE.Group());
        const self = { x: a.x, y: a.y ?? ground(a.x, a.z), z: a.z, face: a.face ?? Math.atan2(c.dx, c.dz), t: 0, root, rig: a.rig, end() { self.done = true; } };
        root.position.set(self.x, self.y, self.z); inScene(root);
        const e = add(owner, dt => {
          self.t = e.t;
          const alive = a.update?.(self, dt, e.t);
          root.position.set(self.x, self.y, self.z); root.rotation.y = self.face;
          return alive !== false && !self.done && e.t < Math.min(8, a.life ?? 8);
        }, () => { remove(root); a.onEnd?.(self); });
        return self;
      },
      later: (secs, fn) => later(owner, secs, fn),
      model: (boxList, scale = 1) => boxes('m:' + c.def.key + ':' + JSON.stringify(boxList), boxList, scale),
      weaponMesh: scale => weaponMesh(c.def, scale),
      // a ride or a new shape: {secs, speed, armor, invuln, hide, moveless, rig|form, worn, cool, attack(P, atk), tick(P, dt), end(P)}
      form(f) { return P.buff({ ...f, secs: f.secs ?? 5, shape: f.rig ?? f.form ?? null, hide: f.hide ?? !!(f.rig ?? f.form) }); },
      // timed effects on the goblin: {secs, speed, armor, invuln, hide, moveless, block(dmg), attack, tick, end}
      buff(b) {
        const entry = { ...b, def: c.def, end() { drop(e); } };
        const e = add(owner, dt => { b.tick?.(P, dt); return e.t < Math.min(10, b.secs ?? 1) && entry.on; }, () => { entry.on = false; o.buffs = o.buffs.filter(v => v !== entry); if (entry.shape?.root) { entry.shape.root.parent?.remove(entry.shape.root); ctx.kit?.dispose?.(entry.shape.root); } b.end?.(P); });
        e.long = true; entry.on = true; o.buffs.push(entry);
        return entry;
      },
      // stops hostile bolts: {secs, x, z, r}; without x,z it follows the goblin
      shield(s) {
        const e = add(owner, () => e.t < (s.secs ?? 1) && !s.done);
        e.blocks = (x, y, z) => { const at = s.x === undefined ? goblinOf(owner) : s; if (!at || Math.hypot(x - at.x, z - at.z) > (s.r ?? 1.3)) return false; s.onBlock?.(x, y, z); return true; };
        return s;
      },
      onHurt(secs, fn) { return hook(o.hurtHooks, secs, fn); },
      onKill(secs, fn) { return hook(o.killHooks, secs, fn); },
      onHit(secs, fn) { return hook(o.hitHooks, secs, fn); },
      // arm a second press: for `secs` the next attack sends mv 10 aimed at point (an {x,z} or a function giving one)
      again(secs, point) { if (mine) o.armed = secs > 0 ? { def: c.def, until: now + secs, point } : null; },
      armed: () => !!o.armed && o.armed.def === c.def && now < o.armed.until
    };
    return P;
  }
  function hook(list, secs, fn) {
    const h = { fn, until: now + secs, off() { h.until = 0; } };
    list.push(h);
    return h;
  }

  function customUse(c, row) {
    const def = c.def, o = own(c.owner), mv = c.mv;
    if (mv === 9) return startUlt(c);
    const form = [...o.buffs].reverse().find(b => b.attack && b.def === def);
    const move = def.moves ? def.moves[mv % def.moves.length] : def;
    const atk = { id: row.id, x: row.x, y: row.y, z: row.z, dx: c.dx, dz: c.dz, face: Math.atan2(c.dx, c.dz), mv, age: row.age ?? 0, damage: move.damage, def, move, owner: c.owner, mine: c.mine, again: mv >= 10 };
    c.atk = atk; c.dmg = move.damage ?? c.dmg; c.knock = move.knock ?? c.knock;
    if (mv === 4 && o.ult?.def === def && def.ult?.attack) { c.ult = o.ult; atk.damage = c.dmg = def.ult.damage ?? def.moves?.[0].damage ?? c.dmg; return void def.ult.attack(primitives(c), atk); }
    if (mv === 4 && form) return void form.attack(primitives(c), atk);
    if (c.mine && mv >= 10) o.armed = null;
    const g0 = goblinOf(c.owner);
    later(c.owner, mv >= 10 ? 0 : move.windup ?? 0, () => {
      const g = goblinOf(c.owner); if (!g) return;
      if (mv < 10) { atk.x += g.x - g0.x; atk.z += g.z - g0.z; atk.y = g.y; }
      move.use?.(primitives(c), atk);
      flush();
    });
  }
  function startUlt(c) {
    const u = c.def.ult, o = own(c.owner), g = goblinOf(c.owner);
    if (!u || !g) return;
    endUlt(c.owner);
    const run = o.ult = { def: c.def, boss: new Map(), form: null, inst: null, secs: Math.min(8, u.secs ?? 5) };
    c.ult = run;
    // the wind-up everybody sees
    ctx.banner ? ctx.banner(u.name, c.color) : floatText(g.x, g.y + 2.4, g.z, u.name.toUpperCase() + '!', c.color);
    fx.pillar(g.x, g.y, g.z, c.color, 1.2, 10, .7); ring(g.x, g.y, g.z, c.color, 3, .6); tone(110, 990, .6, 'sawtooth', .1);
    const atk = { id: c.id, x: c.at.x, y: c.at.y, z: c.at.z, dx: c.dx, dz: c.dz, face: Math.atan2(c.dx, c.dz), mv: 9, damage: c.dmg, def: c.def, owner: c.owner, mine: c.mine };
    c.atk = atk;
    let t = 0, begun = false;
    const e = add(c.owner, dt => {
      t += dt;
      if (!begun && t >= .6) {
        begun = true;
        const p = goblinOf(c.owner);
        atk.x = p.x; atk.y = p.y; atk.z = p.z;
        if (u.sky) ctx.sky?.(u.sky[0], u.sky[1], run.secs);          // everyone's sky turns; only the caster's screen tints
        if (c.mine && u.tint) ctx.tint?.(u.tint[0], u.tint[1], run.secs);
        run.form = u.form?.(ctx.kit) ?? null;
        run.inst = u.use?.(primitives(c), atk) ?? null;
      }
      if (!begun) return true;
      const alive = run.inst?.update ? run.inst.update(dt) !== false : true;
      return alive && t < run.secs + (run.inst?.update ? 1.5 : .6);
    }, () => {
      run.inst?.dispose?.();
      if (run.form?.root) { run.form.root.parent?.remove(run.form.root); ctx.kit?.dispose?.(run.form.root); }
      if (o.ult === run) o.ult = null;
    });
    e.long = true; run.ent = e;
  }
  function endUlt(owner) { const u = own(owner).ult; if (u) drop(u.ent); }

  /* ---------- public ---------- */
  function plan(defOrKey) {
    const def = typeof defOrKey === 'string' ? defs.get(defOrKey) : defOrKey;
    const row = rowOf(def), g = me(), o = own(null), shape = SHAPES[def.act];
    let target = null, bd = (def.act === 'dash' ? 4.5 : row.aim) + .5;
    for (const f of foes()) {
      const dx = f.x - g.x, dz = f.z - g.z, d = Math.hypot(dx, dz);
      if (d < bd && !f.hidden && level(f, g.y) && Math.abs(angleDiff(Math.atan2(dx, dz), g.face)) < .75 && (ctx.inSight?.(g.x, g.z, f.x, f.z) ?? true)) { bd = d; target = f; }
    }
    const dir = target ? Math.atan2(target.x - g.x, target.z - g.z) : g.face, dx = Math.sin(dir), dz = Math.cos(dir);
    const out = { x: g.x, y: g.y, z: g.z, dx, dz, mv: 0, cool: row.interval, face: dir, lunge: 0, style: row.style, windup: row.windup, recover: row.recover, pep: row.pep };
    const to = (d, x = g.x + dx * d, z = g.z + dz * d) => { out.x = x; out.z = z; out.y = ground(x, z); };
    const fresh = now - o.comboAt < row.interval + .6;
    if (custom(def)) {
      if (o.ult?.def === def && def.ult?.attack) return { ...out, mv: 4, cool: def.ult.cool ?? .4, pep: 0 };
      const form = o.buffs.find(b => b.attack && b.def === def);
      if (form) return { ...out, mv: 4, cool: form.cool ?? .3, pep: 0 };
      const armed = o.armed?.def === def && now < o.armed.until ? (typeof o.armed.point === 'function' ? o.armed.point() : o.armed.point) ?? { x: g.x, z: g.z } : def.again?.(primitives(cast(null, def, { ...out, id: 'again' })));
      if (armed) { to(0, armed.x, armed.z); return { ...out, mv: 10, cool: def.againCool ?? Math.min(row.interval, .5), pep: 0, windup: 0 }; }
      if (def.moves) {
        out.mv = fresh && o.equipped === def ? (o.combo + 1) % def.moves.length : 0;
        const m = def.moves[out.mv];
        Object.assign(out, { cool: m.cool ?? Math.max(.3, (m.windup ?? 0) + (m.recover ?? .2)), style: m.style ?? row.style, windup: m.windup ?? 0, recover: m.recover ?? .2, pep: m.pep ?? row.pep });
      }
      return out;
    }
    if (def.act === 'combo') { out.mv = fresh && o.equipped === def ? (o.combo + 1) % 3 : 0; if (out.mv === 1) out.style = 'back'; if (out.mv === 2) { out.style = 'slam'; out.cool = row.interval + .06; } }
    else if (def.mods.includes('third') && (o.uses[def.key] ?? 0) % 3 === 2) out.mv = 4;
    if (def.act === 'dash') out.lunge = 4;
    else if (def.act === 'leap') out.lunge = target ? Math.max(0, Math.min(shape.range, bd) - 1) : 1.5;
    else if (shape.cls === 'melee') out.lunge = .35;
    if (shape.cls === 'zone') {
      const far = target ? bd : shape.range / 2;
      if (def.act === 'nova' || def.act === 'mine') to(0);
      else if (def.act === 'wall') to(1.4);
      else if (def.act === 'turret') to(1.3);
      else if (def.act === 'pet') to(1);
      else if (target) to(0, target.x, target.z);
      else to(far || 3);
    }
    return out;
  }

  function step(e, dt) {
    if (e.dead) return;
    e.t += dt;
    const was = who; who = e.owner;
    if (!goblinOf(e.owner) || (!e.long && e.t > 8.2) || !e.step(dt)) drop(e);
    who = was;
  }
  function update(dt) {
    now += dt;
    const g = me(), o = own(null);
    local.still = g.moving ? 0 : local.still + dt;
    for (const e of [...ents]) step(e, dt);
    for (const s of owners.values()) for (const k of ['hurtHooks', 'killHooks', 'hitHooks']) if (s[k].length) s[k] = s[k].filter(h => h.until > now);
    const def = o.equipped;
    if (def?.passive && goblinOf(null)) def.passive(primitives(cast(null, def, { id: 'passive' + (now | 0), x: g.x, y: g.y, z: g.z, dx: Math.sin(g.face), dz: Math.cos(g.face) })), dt);
    for (const [owner, s] of owners) if (owner !== '' && s.equipped?.passive) {
      const p = goblinOf(owner);
      if (p) { who = owner; s.equipped.passive(primitives(cast(owner, s.equipped, { id: 'passive' + (now | 0), x: p.x, y: p.y, z: p.z, dx: Math.sin(p.face), dz: Math.cos(p.face) })), dt); who = null; }
    }
    kills();
    flush();
    if (sentAt.size > 300) for (const [k, t] of sentAt) if (now - t > 1) sentAt.delete(k);
    if (local.proc.size > 300) for (const [k, p] of local.proc) if (now - p.at > 6) local.proc.delete(k);
  }

  return {
    register(list) { for (const d of list) defs.set(d.key, d); },
    def: key => defs.get(key),
    plan, fire, update,
    // what an owner has in hand (null for the local goblin): passives run for it
    equip(defOrKey, owner = null) { own(owner).equipped = (typeof defOrKey === 'string' ? defs.get(defOrKey) : defOrKey) ?? null; },
    incoming(dmg, soft) {
      if (!(dmg > 0)) return dmg;
      const o = own(null);
      let out = dmg;
      for (const b of o.buffs) {
        if (b.invuln) { if (!soft) return 0; out *= .35; continue; }
        if (b.block) { b.block(dmg); return 0; }
        if (b.armor !== undefined) out *= b.armor;
      }
      if (now < o.guard) out *= .65;
      if (o.ult) out *= soft ? .6 : .3;
      return Math.max(1, Math.round(out));
    },
    parry(x, y, z) {
      const o = own(null), g = me();
      if (now < o.reflect && Math.hypot(x - g.x, z - g.z) < 1.4) { fx.sparks(x, y, z, ['#fff', '#8fd8ff'], 14, 9, 3); tone(1800, 900, .07, 'square', .07); return true; }
      for (const e of ents) if (e.owner === null && e.blocks?.(x, y, z)) { fx.sparks(x, y, z, ['#fff', '#8fd8ff'], 10, 7, 3); return true; }
      return false;
    },
    onHurt(dmg) { for (const h of own(null).hurtHooks) h.fn(dmg); own(null).equipped?.onHurt?.(dmg, primitives(cast(null, own(null).equipped, { id: 'hurt', ...me(), dx: 0, dz: 1 }))); },
    charge: () => charge / 100,
    setCharge(v) { charge = Math.max(0, Math.min(100, v * 100)); },      // a new run starts at 0
    ult(defOrKey) {
      const def = typeof defOrKey === 'string' ? defs.get(defOrKey) : defOrKey, o = own(null);
      if (!def?.ult || charge < 100 || o.ult) return null;
      charge = 0;
      const g = me(), row = rowOf(def);
      return { x: g.x, y: g.y, z: g.z, dx: Math.sin(g.face), dz: Math.cos(g.face), mv: 9, cool: .6, face: g.face, lunge: 0, style: row.style, windup: .6, recover: .2, pep: 0 };
    },
    state(owner = null) {
      const o = own(owner);
      let speed = owner === null && now < o.haste ? 1.2 : 1, invuln = !!o.ult, moveless = false, hide = false, form = o.ult?.form ?? null;
      if (form) hide = !form.worn;
      for (const b of o.buffs) { speed *= b.speed ?? 1; invuln ||= !!b.invuln; moveless ||= !!b.moveless; hide ||= !!b.hide; if (b.shape && !form) form = b.shape; }
      return { hide, speed, invuln, form, moveless };
    },
    // floor change, death, leaving: every effect and summon goes; the ultimate charge stays
    clear(owner) {
      for (const e of [...ents]) if (owner === undefined || e.owner === owner) drop(e);
      for (const [k, v] of [...owners]) if (owner === undefined || k === (owner ?? '')) { owners.delete(k); if (v.equipped) own(k || null).equipped = v.equipped; }
      if (owner === undefined || owner === null) { Object.assign(local, { grow: 0, still: 0, feast: false, heals: 0 }); queue.clear(); watch.clear(); sentAt.clear(); local.proc.clear(); }
    },
    // for harnesses and tests
    stats: () => ({ entities: ents.size, projectileMeshes: shotMeshes, queued: queue.size })
  };
}
