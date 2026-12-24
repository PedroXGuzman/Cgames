// Signature abilities (CONTRACT3 COMBAT 4..6): the primitives, the event engine and the difficulty table.
// The host picks moves and drives monsters; every device gets the same event, draws it and judges ONLY its own goblin.
// Catalog entry:
//   { name, tip, basic, moves: [{ on: 'cd'|'basic'|'hurt'|'half'|'death'|'aura'|'hold', cd, first, range: [min, max], wind,
//     use: [primitive names], status, dur, dmg, p }], host(A, m, ev), fire(A, ev), tick(A, ev, dt), show(A, ev, dt) }
// A move may also carry host/fire/tick/show of its own. p takes the names listed in PRIMS below (r, len, width, arc, speed,
// life, n ...) plus: at 'self'|'tgt', knock, when 'facing'|'moving'|'still'|'attacking', dwell, color, type, look, dist.
import { STATUSES, peerHash } from './statuses.js';

const TAU = Math.PI * 2;
const HARD = new Set(STATUSES.filter(s => s.hard).map(s => s.key));
const FAMILY = Object.fromEntries(STATUSES.map(s => [s.key, s.family]));
const COLOR = { grab: '#b06bff', theft: '#ffd23d', pink: '#ff7ad1', slow: '#7be05a', view: '#f4f4ff', damage: '#ff4a4a' };
const at = (list, floor) => list[Math.max(1, Math.min(list.length, floor | 0 || 1)) - 1];
const byTeam = (list, n) => list[Math.max(1, Math.min(4, n | 0 || 1)) - 1];

/* ---------- difficulty (section 6): the integrator replaces crawl's formulas with these ---------- */
export const TUNE = {
  floor: {
    hp: [1, 1.25, 1.6, 2.15, 2.5, 2.9, 3.3, 3.75, 4.25], dmg: [.85, 1, 1.25, 1.6, 1.75, 1.9, 2.05, 2.2, 2.4],
    pack: [3, 4, 5, 6, 7, 7, 8, 8, 9], tokens: [1, 2, 3, 4, 4, 5, 5, 5, 6], elites: [0, 0, 0, 1, 1, 2, 2, 2, 3], cd: [1.6, 1.35, 1.15, 1, .95, .9, .9, .85, .8],
    first: [2.2, 1.2, .5, 0, 0, 0, 0, 0, 0],                    // extra seconds before a creature's first trick
    hard: [.7, .85, 1, 1, 1, 1, 1, 1, 1],                       // how long the helpless statuses last
    champion: [.85, 1.5, 2.4, 4, 5, 6, 7, 8, 9]                 // champion health, times championHp
  },
  past9: { hp: .5, dmg: .15 },
  team: { hp: [1, 1.6, 2.2, 2.8], dmg: [1, 1.05, 1.1, 1.15], pack: [0, 3, 5, 7], tokens: [0, 1, 2, 2], boss: [1, 1.8, 2.6, 3.4] },
  elite: { hp: 3, cd: .75 }, championHp: 420, bossHp: 1.5, bottomlessHp: 1.8, mobCap: 30,
  levelHeal: 35, levelDamage: .04, soupChance: .06, lives: 3,
  cooldown: floor => at(TUNE.floor.cd, floor),
  tokens: (floor, goblins) => at(TUNE.floor.tokens, floor) + byTeam(TUNE.team.tokens, goblins),
  mobHp: (floor, goblins) => (at(TUNE.floor.hp, floor) + Math.max(0, floor - 9) * TUNE.past9.hp) * byTeam(TUNE.team.hp, goblins),
  damage: (floor, goblins) => (at(TUNE.floor.dmg, floor) + Math.max(0, floor - 9) * TUNE.past9.dmg) * byTeam(TUNE.team.dmg, goblins),
  pack: (floor, goblins) => at(TUNE.floor.pack, floor) + byTeam(TUNE.team.pack, goblins),
  elites: floor => at(TUNE.floor.elites, floor),
  bossHpMult: goblins => byTeam(TUNE.team.boss, goblins),
  champion: (floor, goblins) => Math.round(TUNE.championHp * (at(TUNE.floor.champion, floor) + Math.max(0, floor - 9)) * byTeam(TUNE.team.boss, goblins)),
  firstDelay: floor => at(TUNE.floor.first, floor),
  hardTime: floor => at(TUNE.floor.hard, floor)
};

/* ---------- primitives: what each word in `use` means, with its defaults ---------- */
const P = (group, d = {}) => ({ group, d });
export const PRIMS = {
  cone: P('shape', { r: 3, arc: .7, life: .15 }),        // arc is the half angle, radians
  burst: P('shape', { r: 1.8, life: .15 }),              // at the spot fixed when the wind-up starts (p.at 'self': around the monster)
  ring: P('shape', { r: 4, inner: .8, life: .6 }),       // a front that travels outward: Roll through it or stand inside `inner`
  lane: P('shape', { len: 7, width: 1, life: .15 }),
  sweep: P('shape', { r: 5, arc: 1.4, life: 1.2 }),      // a gaze that turns from one side to the other
  shot: P('shot', { speed: 7, len: 10, r: .35 }),
  spread: P('shot', { speed: 6, len: 8, r: .3, n: 3, arc: .5 }),
  bounce: P('shot', { speed: 6, life: 3, r: .35, n: 1, arc: .5 }),
  boomerang: P('shot', { speed: 7, len: 6, r: .45 }),
  charge: P('motion', { speed: 9, len: 7, r: .95 }),
  leap: P('motion', { time: .55, r: 1.25 }),
  burrow: P('motion', { time: .9, r: 1.3 }),
  blink: P('motion', { time: .1, r: 1.3 }),
  spin: P('motion', { life: 1.4, r: 1.25, speed: 1.6 }),
  flee: P('motion', { life: 3, speed: 3.5 }),
  vanish: P('motion', { life: 1.4, r: 1.3 }),
  grab: P('hold', { r: 1.6, arc: 1.1 }),
  carry: P('hold', { r: 1.6, arc: 1.1, speed: 1.8 }),
  ride: P('hold', { r: 1.6, arc: 1.1 }),
  swallow: P('hold', { r: 1.6, arc: 1.1 }),
  puddle: P('zone', { r: 1.3, life: 6, n: 1 }),
  trail: P('zone', { r: .55, life: 3.5 }),
  cloud: P('zone', { r: 2, life: 4 }),
  trap: P('zone', { r: .7, life: 8, n: 3, arm: .7 }),
  wall: P('zone', { r: .45, life: 4, n: 5, dist: 2.5 }),     // p.shape 'ring' closes it round the target; two swings beside it break it
  field: P('zone', { r: 3.5, life: 3 }),
  pull: P('force', { r: 6, arc: 3.2, dist: 3 }),
  push: P('force', { r: 3, arc: 3.2, dist: 3 }),
  lure: P('force', { r: 6, arc: 3.2 }),
  tether: P('force', { r: 6, arc: 3.2 }),
  link: P('force', { r: 8, arc: 3.2 }),
  steal: P('theft', { r: 1.6, arc: 1.1, coins: 5 }),
  disguise: P('copy', { r: 1.6, life: 30 }),             // p.look 'chest'|'rock'|'box'|'present'|'lamp'
  decoy: P('copy', { n: 2 }),
  mimic: P('copy', { life: 4, r: .85 }),
  rewind: P('copy', { r: 20, arc: 3.2, back: 3 }),
  swap: P('copy', { r: 8, arc: 3.2 }),
  shield: P('ally', { r: 4, amt: .3, life: 6 }),
  heal: P('ally', { r: 4, amt: .2 }),
  buff: P('ally', { r: 5, life: 5 }),
  summon: P('ally', { n: 2 }),
  split: P('ally', { n: 2 }),
  merge: P('ally', { r: 3 }),
  revive: P('ally', { n: 1 }),
  reflect: P('ally', { life: 2.5 }),
  none: P('none')
};
const BIT = { hidden: 1, reflect: 2, shield: 4, disguise: 8, holding: 16, grown: 32, loot: 64, buffed: 128 };
const n36 = (v, k = 1) => Math.round(v * k).toString(36);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const hashNum = (eid, k) => { let h = Math.imul((eid | 0) + 0x9e37 * (k + 1), 2654435761) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };

export function createAbilities(env) {
  const { THREE, scene, kit, me, S } = env;
  const events = new Map(), gone = new Set(), cancelled = [], looks = new Map(), stolen = new Map(), rides = [], shoves = [], history = [], dead = [], held = new Map();
  const mats = new Map(), cubeGeo = new THREE.BoxGeometry(1, 1, 1), discGeo = new THREE.CircleGeometry(1, 28), rimGeo = new THREE.RingGeometry(.88, 1, 28);
  let kits = {}, types = [], bosses = [], seq = 1 + Math.floor(Math.random() * 40000) * 100, clock = 0, boss = null, busySwing = new Map(), mySwing = false;

  /* ---------- the world ---------- */
  const party = () => env.party?.() ?? [];                                   // me first
  const myHash = () => peerHash(env.myPeer?.() ?? party()[0]?.peer ?? 'me');
  const statusesOf = (q, i) => i === 0 ? Object.values(S.current()).filter(Boolean) : S.read(typeof q.zs === 'string' ? q.zs : typeof q.z === 'string' ? q.z : '');
  const goblins = () => Math.max(1, party().length);
  const floorNo = () => env.floor?.() ?? 1;
  const footing = (x, z) => env.footing ? !!env.footing(x, z) : true;
  const heightAt = (x, z) => env.heightAt?.(x, z) || 0;
  const solid = (x, z) => env.solid ? !!env.solid(env.toCell(x), env.toCell(z)) : false;
  const mobs = () => env.mobs?.() ?? [];
  const mob = id => id === 0 ? env.mob?.(0) ?? boss : env.mob?.(id) ?? null;              // 0 is the floor's boss
  const alive = m => !!m && !m.dead && !(m.hp <= 0);
  const dist = (x, z) => Math.hypot(me.x - x, me.z - z);
  const stepOk = (x0, z0, x, z, fly) => (fly ? !solid(x, z) : footing(x, z)) && (fly || Math.abs(heightAt(x, z) - heightAt(x0, z0)) <= .5);
  function moveMob(m, x, z, fly) {
    if (stepOk(m.x, m.z, x, z, fly)) { m.x = x; m.z = z; return true; }
    if (stepOk(m.x, m.z, x, m.z, fly)) { m.x = x; return true; }
    if (stepOk(m.x, m.z, m.x, z, fly)) { m.z = z; return true; }
    return false;
  }
  function moveMe(dx, dz) {                       // never into a wall, lava or over a ledge
    const ok = (a, b) => stepOk(me.x, me.z, me.x + a, me.z + b);
    if (!ok(dx, dz)) { if (dx && ok(dx, 0)) dz = 0; else if (dz && ok(0, dz)) dx = 0; else return false; }
    if (env.move) env.move(dx, dz); else { me.x += dx; me.z += dz; }
    return true;
  }
  function placeMe(x, z) { if (!footing(x, z)) return false; me.x = x; me.z = z; me.y = heightAt(x, z); me.kx = me.kz = me.vx = me.vz = 0; return true; }
  function clearRun(x, z, dir, len, fly) { let d = 0; while (d < len) { const s = Math.min(.35, len - d), nx = x + Math.sin(dir) * (d + s), nz = z + Math.cos(dir) * (d + s); if (fly ? solid(nx, nz) : !footing(nx, nz)) break; d += s; } return d; }

  /* ---------- reading a move ---------- */
  const usesOf = move => (move.use ?? ['none']).flatMap(u => String(u).split(/[>+]/)).map(u => u.trim()).filter(u => PRIMS[u]);
  const ALIAS = { r: ['radius'], len: ['range', 'length'], width: ['w'], arc: ['angle'], n: ['count'], life: ['time'] };
  function val(ev, prim, name) {
    const p = ev.move.p ?? {};
    let v = p[name];
    for (const a of ALIAS[name] ?? []) if (v === undefined && typeof p[a] === 'number') v = p[a];
    if (v === undefined) return PRIMS[prim]?.d[name];
    return name === 'arc' && v > 3.3 ? v * Math.PI / 360 : v;             // degrees (full angle) are accepted
  }
  const has = (ev, ...names) => ev.use.find(u => names.includes(u));
  const groupOf = (ev, group) => ev.use.filter(u => PRIMS[u].group === group);
  const statusList = move => [].concat(move.status ?? []).flatMap(s => String(s).split('+')).filter(s => FAMILY[s]);
  const isHard = move => statusList(move).some(s => HARD.has(s));
  const colorOf = move => move.p?.color ?? COLOR[usesOf(move).includes('steal') && !move.status ? 'theft' : FAMILY[statusList(move)[0]] ?? 'damage'];
  const sceneOf = key => String(key).split(':')[0];
  const isChampion = m => m.type === 'brute' && typeof m.d?.sig === 'string';
  function kitOf(m) { return m.kit ?? (isChampion(m) ? kits['champ:' + sceneOf(m.d.sig)] ?? kits[m.type] : kits[m.type]); }
  const bossKit = key => kits['boss:' + key] ?? kits[key];
  function lookup(type, slot) {                   // event type + slot -> kit and move, the same on every device
    if (type < 0) { const key = bosses[-1 - type]; return { key, kit: bossKit(key) }; }
    let key = types[type];
    if (slot >= 4 && key) key = 'champ:' + sceneOf(key);
    return { key, kit: kits[key] };
  }
  const call = (ev, name, ...args) => { for (const hook of [ev.kit?.[name], ev.move?.[name]]) if (hook) try { hook(A, ...args); } catch (e) { console.warn('ability', ev.key, name, e); } };

  /* ---------- little bits of scenery ---------- */
  const mat = (color, opacity = 1) => {
    const k = color + opacity;
    if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide }));
    return mats.get(k);
  };
  function box(parent, color, w, h, d, x, y, z, opacity) { const m = new THREE.Mesh(cubeGeo, mat(color, opacity)); m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m); return m; }
  function flatMesh(parent, geo, color, opacity, r, x, y, z) { const m = new THREE.Mesh(geo, mat(color, opacity)); m.rotation.x = -Math.PI / 2; m.scale.set(r, r, 1); m.position.set(x, y, z); parent.add(m); return m; }
  const sectors = new Map();
  const sectorGeo = arc => { const k = arc.toFixed(2); if (!sectors.has(k)) sectors.set(k, new THREE.CircleGeometry(1, 20, -Math.PI / 2 - arc, arc * 2)); return sectors.get(k); };
  function own(ev, g) { scene.add(g); ev.meshes.push(g); return g; }
  function sector(ev, x, z, dir, r, arc, opacity) {
    const g = own(ev, new THREE.Group()); g.position.set(x, heightAt(x, z) + .11, z); g.rotation.y = dir;
    flatMesh(g, sectorGeo(arc), ev.color, opacity, r, 0, 0, 0);
    return g;
  }
  function mark(ev, o) {                          // a floor warning through crawl's own marker: local, harmless in itself
    const w = env.warn?.({ ...o, color: ev.color, dmg: 0, knock: 0, local: true });
    if (w) ev.warns.push(w);
  }
  const clearMeshes = ev => { for (const g of ev.meshes) scene.remove(g); ev.meshes.length = 0; };

  /* ---------- where everything is, worked out from the event alone ---------- */
  function motionPos(ev, t) {                     // monster position t seconds after it fires
    const u = has(ev, 'charge', 'leap', 'burrow', 'blink', 'spin', 'vanish');
    if (!u) return null;
    if (u === 'charge') { const d = clamp(val(ev, u, 'speed') * t, 0, ev.run); return [ev.x + Math.sin(ev.dir) * d, ev.z + Math.cos(ev.dir) * d, 0]; }
    if (u === 'leap') { const k = clamp(t / val(ev, u, 'time'), 0, 1); return [ev.x + (ev.x2 - ev.x) * k, ev.z + (ev.z2 - ev.z) * k, Math.sin(k * Math.PI) * 1.8]; }
    if (u === 'spin') { const d = Math.hypot(ev.x2 - ev.x, ev.z2 - ev.z), k = d ? clamp(val(ev, u, 'speed') * t / d, 0, 1) : 0; return [ev.x + (ev.x2 - ev.x) * k, ev.z + (ev.z2 - ev.z) * k, 0]; }
    const done = t >= motionTime(ev);
    return done ? [ev.x2, ev.z2, 0] : [ev.x, ev.z, 0];
  }
  function motionTime(ev) {
    const u = has(ev, 'charge', 'leap', 'burrow', 'blink', 'spin', 'vanish');
    if (!u) return 0;
    if (u === 'charge') return ev.run / val(ev, u, 'speed');
    return u === 'spin' || u === 'vanish' ? val(ev, u, 'life') : val(ev, u, 'time');
  }
  function shotPaths(ev) {                        // every shot's path as points 1/50 s apart (walls end or bounce them)
    if (ev.paths) return ev.paths;
    const list = [];
    for (const u of groupOf(ev, 'shot')) {
      const n = Math.max(1, val(ev, u, 'n') ?? 1) | 0, arc = val(ev, u, 'arc') ?? 0, speed = val(ev, u, 'speed'), r = val(ev, u, 'r');
      for (let i = 0; i < n; i++) {
        let dir = ev.dir + (n > 1 ? (i / (n - 1) - .5) * 2 * arc : 0), x = ev.x, z = ev.z;
        const pts = [[x, z]], step = .02;
        if (u === 'boomerang') {
          const len = val(ev, u, 'len');
          for (let d = speed * step; d <= len * 2; d += speed * step) { const out = d > len ? 2 * len - d : d; pts.push([ev.x + Math.sin(dir) * out, ev.z + Math.cos(dir) * out]); }
        } else {
          const life = u === 'bounce' ? val(ev, u, 'life') : val(ev, u, 'len') / speed;
          for (let t = step; t <= life; t += step) {
            let dx = Math.sin(dir) * speed * step, dz = Math.cos(dir) * speed * step;
            if (solid(x + dx, z + dz)) {
              if (u !== 'bounce') break;
              if (solid(x + dx, z)) dx = -dx;
              if (solid(x, z + dz)) dz = -dz;
              dir = Math.atan2(dx, dz);
            }
            x += dx; z += dz; pts.push([x, z]);
          }
        }
        list.push({ pts, r, back: u === 'boomerang' });
      }
    }
    return (ev.paths = list);
  }
  function zonesOf(ev) {                          // [{x, z, r, kind}] for this moment; fields follow their monster
    if (ev.zones) { for (const z of ev.zones) if (z.kind === 'field' && !ev.deathly) { const m = mob(ev.mob); if (m) { z.x = m.x; z.z = m.z; } } return ev.zones; }
    const out = [];
    for (const u of groupOf(ev, 'zone')) {
      const p = ev.move.p ?? {}, big = u === 'wall' && val(ev, u, 'r') > .8, r = big ? PRIMS.wall.d.r : val(ev, u, 'r');
      const spot = p.at === 'tgt' || (has(ev, 'lane', 'shot') && !p.at) ? [ev.x2, ev.z2] : [ev.x, ev.z];
      if (u === 'trail') continue;                 // laid as the monster moves
      if (u === 'wall') {
        const n = Math.max(1, typeof p.len === 'number' ? Math.ceil(p.len / (r * 2.1)) : val(ev, u, 'n')) | 0;
        if (p.shape === 'ring') { const R = p.ring ?? (big ? val(ev, u, 'r') : 1.5), c = p.at === 'self' ? [ev.x, ev.z] : [ev.x2, ev.z2], k = Math.ceil(TAU * R / (r * 2)); for (let i = 0; i < k; i++) out.push({ x: c[0] + Math.sin(i / k * TAU) * R, z: c[1] + Math.cos(i / k * TAU) * R, r, kind: u }); }
        else { const d = val(ev, u, 'dist'), cx = ev.x + Math.sin(ev.dir) * d, cz = ev.z + Math.cos(ev.dir) * d; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * r * 2.1; out.push({ x: cx + Math.cos(ev.dir) * o, z: cz - Math.sin(ev.dir) * o, r, kind: u }); } }
      } else {
        const n = Math.max(1, val(ev, u, 'n') ?? 1) | 0;
        for (let i = 0; i < n; i++) {
          const a = hashNum(ev.eid, i * 2) * TAU, d = i ? r * 1.4 + hashNum(ev.eid, i * 2 + 1) * r * 1.6 : 0;
          const x = spot[0] + Math.sin(a) * d, z = spot[1] + Math.cos(a) * d;
          if (footing(x, z) || !i) out.push({ x, z, r, kind: u });
        }
      }
    }
    return (ev.zones = out);
  }

  /* ---------- an event is born: the same on every device ---------- */
  function make(f) {
    const found = lookup(f.type, f.slot), move = found.kit?.moves?.[f.slot & 3];
    if (!move) return null;
    const ev = { ...f, kit: found.kit, key: found.key, move, champ: f.slot >= 4, use: usesOf(move), meshes: [], warns: [], done: new Set(), data: {}, points: [], shown: false, fired: false, inside: 0 };
    ev.hard = isHard(move); ev.deathly = move.on === 'death'; ev.color = colorOf(move);
    const least = ev.deathly || move.on === 'hurt' ? (move.status ? .6 : .5) : ev.hard ? .8 : move.status ? .6 : .35;
    ev.wind = Math.max(least, move.wind ?? (move.on === 'aura' ? .6 : .9));
    ev.run = has(ev, 'charge') ? clearRun(ev.x, ev.z, ev.dir, val(ev, 'charge', 'len'), mob(ev.mob)?.d?.fly) : 0;
    let active = Math.max(.12, motionTime(ev));
    for (const u of ev.use) {
      if (PRIMS[u].group === 'shape') active = Math.max(active, val(ev, u, 'life'));
      if (PRIMS[u].group === 'zone' || u === 'disguise' || u === 'mimic') active = Math.max(active, u === 'wall' ? Math.min(4, val(ev, u, 'life')) : val(ev, u, 'life'));
      if (u === 'flee') active = Math.max(active, val(ev, u, 'life'));
    }
    if (groupOf(ev, 'shot').length) active = Math.max(active, ...shotPaths(ev).map(s => (s.pts.length - 1) * .02));
    ev.active = active;
    ev.lasting = !!(groupOf(ev, 'zone').length || has(ev, 'disguise'));
    ev.end = ev.wind + active + .15;
    events.set(ev.eid, ev);
    telegraph(ev);
    return ev;
  }
  function telegraph(ev) {
    const left = ev.wind - ev.t;
    if (left <= .03 || has(ev, 'disguise')) return;             // a disguise must not mark itself
    const u = ev.use, x = ev.x, z = ev.z;
    let drew = false;
    const lane = (dir, len, width, ox = x, oz = z) => { mark(ev, { x: ox, z: oz, dir, len, width, time: left }); drew = true; };
    const circle = (cx, cz, r) => { mark(ev, { x: cx, z: cz, r, time: left }); drew = true; };
    const cone = (r, arc) => { if (arc >= 3) circle(x, z, r); else { sector(ev, x, z, ev.dir, r, arc, .22); ev.fill = sector(ev, x, z, ev.dir, r, arc, .4); ev.fillR = r; drew = true; } };
    for (const name of u) {
      const g = PRIMS[name].group;
      if (name === 'cone') cone(val(ev, name, 'r'), val(ev, name, 'arc'));
      else if (name === 'sweep') cone(val(ev, name, 'r'), Math.min(2.9, val(ev, name, 'arc')));
      else if (name === 'lane') lane(ev.dir, val(ev, name, 'len'), val(ev, name, 'width'));
      else if (name === 'burst') { const self = ev.move.p?.at === 'self'; circle(self ? x : ev.x2, self ? z : ev.z2, val(ev, name, 'r')); }
      else if (name === 'ring') { mark(ev, { x, z, r: val(ev, name, 'r'), width: val(ev, name, 'inner'), time: left, fx: 'wave' }); drew = true; }
      else if (name === 'charge') lane(ev.dir, ev.run + .5, val(ev, name, 'r') * 2);
      else if (name === 'leap' || name === 'burrow' || name === 'blink' || name === 'vanish') circle(ev.x2, ev.z2, val(ev, name, 'r'));
      else if (name === 'spin') circle(ev.x2, ev.z2, val(ev, name, 'r'));
    }
    for (const s of groupOf(ev, 'shot').length ? shotPaths(ev) : []) { const end = s.back ? s.pts[s.pts.length >> 1] : s.pts.at(-1); lane(Math.atan2(end[0] - x, end[1] - z), Math.hypot(end[0] - x, end[1] - z), Math.max(.3, s.r * 1.4)); }
    if (groupOf(ev, 'zone').length && !drew) for (const p of zonesOf(ev)) circle(p.x, p.z, p.r);
    if (has(ev, 'trail') && !drew) circle(x, z, .9);
    if (!drew) {                                   // grabs, pulls, thefts: the reach itself
      const n = u.find(n => ['hold', 'force', 'theft'].includes(PRIMS[n].group) || n === 'swap' || n === 'rewind');
      if (n) cone(Math.min(9, val(ev, n, 'r')), val(ev, n, 'arc')); else circle(x, z, .9);
    }
    if (has(ev, 'rewind')) { const old = past(val(ev, 'rewind', 'back')); if (old) { const g = own(ev, new THREE.Group()); g.position.set(old[0], heightAt(old[0], old[1]), old[1]); box(g, ev.color, .5, .5, .34, 0, .63, 0, .35); box(g, ev.color, .6, .5, .5, 0, 1.12, 0, .35); flatMesh(g, rimGeo, ev.color, .8, .6, 0, .12, 0); } }
    if (dist(x, z) < 14) { const f = FAMILY[statusList(ev.move)[0]] ?? 'damage', tune = { grab: [160, 320], theft: [1200, 700], pink: [400, 900], slow: [260, 160], view: [600, 1200], damage: [200, 420] }[f]; env.tone?.(tune[0], tune[1], Math.min(.6, left), 'triangle', .08); }
  }
  const past = back => { let best = null; for (const h of history) if (h[0] <= clock - back) best = h; best ??= history[0]; return best ? [best[1], best[2]] : null; };

  /* ---------- hitting my goblin ---------- */
  function passes(ev) {                           // p.when: only bites goblins doing that
    const when = ev.move.p?.when;
    if (!when) return true;
    const speed = history.length > 1 ? Math.hypot(history.at(-1)[1] - history.at(-2)[1], history.at(-1)[2] - history.at(-2)[2]) / Math.max(.01, history.at(-1)[0] - history.at(-2)[0]) : 0;
    const m = mob(ev.mob), from = m ?? ev;
    if (when === 'facing') return Math.abs(turn(Math.atan2(from.x - me.x, from.z - me.z), me.face ?? 0)) < 1.2;
    if (when === 'moving') return speed > .6;
    if (when === 'still') return speed < .4;
    return when === 'attacking' ? me.attackT >= 0 || me.castT >= 0 : true;
  }
  function hit(ev, o = {}) {
    const key = o.key ?? 'hit';
    if (ev.orphan || ev.done.has(key) || me.dead > 0 || me.ghost > 0 || me.dodgeT > 0 || !passes(ev)) return false;
    ev.done.add(key);
    const m = mob(ev.mob), from = o.from ?? (alive(m) ? m : ev), dx = me.x - from.x, dz = me.z - from.z, d = Math.hypot(dx, dz), dir = d > .01 ? [dx / d, dz / d] : [0, 1];
    const dmg = o.dmg ?? ev.move.dmg ?? 0, move = ev.move;
    if (dmg > 0) env.strike?.(dmg, dir[0], dir[1], move.p?.knock ?? (has(ev, 'grab', 'carry', 'swallow', 'ride', 'pull', 'tether') ? 0 : 6));
    for (const u of ev.use) {
      if (u === 'pull' || u === 'push') { const k = u === 'pull' ? -1 : 1, far = u === 'pull' ? Math.min(val(ev, u, 'dist'), Math.max(0, d - 1.2)) : val(ev, u, 'dist'); shoves.push({ x: dir[0] * k * far / .3, z: dir[1] * k * far / .3, t: .3 }); }
      else if (u === 'swap') placeMe(ev.x, ev.z);
      else if (u === 'rewind') { const old = past(val(ev, u, 'back')); if (old) placeMe(old[0], old[1]); env.emit?.(me.x, (me.y ?? 0) + .8, me.z, [ev.color, '#ffffff'], { n: 20, speed: 4 }); }
      else if (u === 'steal' && !statusList(move).length) {
        const n = Math.min(me.coins ?? 0, val(ev, u, 'coins'));
        if (n > 0) { me.coins -= n; stolen.set(ev.mob, (stolen.get(ev.mob) ?? 0) + n); env.floatText?.(me.x, (me.y ?? 0) + 2, me.z, '-' + n + ' coins', '#ffd23d'); }
      }
    }
    afflict(ev, o.status);
    return true;
  }
  function afflict(ev, chosen) {
    if (ev.orphan) return false;
    const move = ev.move;
    let s = chosen ?? move.status;
    if (Array.isArray(s)) s = s[Math.floor(hashNum(ev.eid, 7) * s.length)];
    s = String(s ?? '').split('+').filter(k => FAMILY[k]).join('+');
    if (!s) return false;
    const m = mob(ev.mob), o = { src: ev.deathly ? null : ev.mob, dur: move.dur, arg: move.p?.arg ?? 0 };
    if (ev.mob === 0) o.holder = () => mob(0);
    const keys = s.split('+');
    if (keys.includes('tether') || keys.includes('magnet')) {
      const others = party().slice(1).filter(q => q.alive !== false).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
      if (has(ev, 'link') && others[0]) o.partner = peerHash(others[0].peer);
      else if (has(ev, 'trap') || has(ev, 'link') && !m) { o.x = ev.x2; o.z = ev.z2; }
    }
    if (keys.includes('giggle')) { const z = zonesOf(ev)[0]; o.radius = z?.r ?? val(ev, ev.use[0], 'r') ?? 3.5; o.x = z?.x ?? ev.x; o.z = z?.z ?? ev.z; }
    if ((!m || ev.deathly) && o.x === undefined && (keys.includes('lure') || keys.includes('spooked'))) { o.x = ev.x; o.z = ev.z; }
    if (!S.apply(s, o)) return false;
    if (has(ev, 'ride')) rides.push({ mob: ev.mob, key: keys[0], at: clock, hp: m?.hp ?? 0, max: m?.max ?? 1, lost: 0 });
    return true;
  }
  const inCircle = (x, z, r) => dist(x, z) < r + .25;
  const inCone = (x, z, dir, r, arc) => { const d = dist(x, z); return d < r + .3 && (d < .5 || arc >= 3 || Math.abs(turn(Math.atan2(me.x - x, me.z - z), dir)) <= arc); };
  const inLane = (x, z, dir, len, width) => { const dx = me.x - x, dz = me.z - z, along = dx * Math.sin(dir) + dz * Math.cos(dir), across = dx * Math.cos(dir) - dz * Math.sin(dir); return along > -.3 && along < len + .3 && Math.abs(across) < width / 2 + .25; };

  /* ---------- firing and lasting, on every device ---------- */
  function fire(ev) {
    ev.fired = true; ev.warns.length = 0; clearMeshes(ev); ev.fill = null;
    const color = ev.color, m = mob(ev.mob);
    for (const u of ev.use) {
      const g = PRIMS[u].group;
      if (g === 'shape') {
        if (u === 'cone' || u === 'sweep') { ev.wave = sector(ev, ev.x, ev.z, ev.dir, val(ev, u, 'r'), u === 'cone' ? Math.min(3.14, val(ev, u, 'arc')) : .16, .55); }
        else if (u === 'burst') { const self = ev.move.p?.at === 'self', x = self ? ev.x : ev.x2, z = self ? ev.z : ev.z2; env.ring?.(x, heightAt(x, z), z, color, val(ev, u, 'r') + .5, .4); env.emit?.(x, heightAt(x, z) + .5, z, [color, '#ffffff'], { n: 24, speed: 6, up: 4 }); }
        else if (u === 'ring') { const g = own(ev, new THREE.Group()); g.position.set(ev.x, heightAt(ev.x, ev.z) + .14, ev.z); flatMesh(g, rimGeo, color, .95, 1, 0, 0, 0); flatMesh(g, rimGeo, '#ffffff', .8, .94, 0, .03, 0); g.scale.setScalar(val(ev, u, 'inner')); ev.front = g; }
        else if (u === 'lane') { const len = val(ev, u, 'len'); for (let d = .5; d < len; d += .6) env.emit?.(ev.x + Math.sin(ev.dir) * d, heightAt(ev.x, ev.z) + .6, ev.z + Math.cos(ev.dir) * d, [color, '#ffffff'], { n: 3, speed: 1.5, life: .35 }); }
      }
      if (g === 'hold' && m) env.emit?.(m.x + Math.sin(ev.dir), (m.y ?? 0) + .8, m.z + Math.cos(ev.dir), [color, '#ffffff'], { n: 10, speed: 3 });
    }
    if (groupOf(ev, 'shot').length) for (const s of shotPaths(ev)) { const g = own(ev, new THREE.Group()); box(g, color, s.r * 1.4, s.r * 1.4, s.r * 2, 0, 0, 0); box(g, '#ffffff', s.r * .7, s.r * .7, s.r * 2.3, 0, 0, 0); (ev.shots ??= []).push(g); }
    for (const z of zonesOf(ev)) zoneMesh(ev, z);
    env.tone?.(520, 110, .16, 'square', .08);
    call(ev, 'fire', ev);
    if (env.isHost?.()) hostFire(ev);
  }
  function zoneMesh(ev, z) {
    const g = own(ev, new THREE.Group()), color = ev.color; g.position.set(z.x, heightAt(z.x, z.z), z.z); z.g = g;
    if (z.kind === 'wall') { box(g, color, z.r * 1.7, 1.2, z.r * 1.7, 0, .6, 0); box(g, '#ffffff', z.r * 1.2, .14, z.r * 1.2, 0, 1.24, 0); box(g, '#2a1b38', z.r * 1.8, .12, z.r * 1.8, 0, .4, 0); return; }
    if (z.kind === 'trap') { flatMesh(g, rimGeo, color, .75, z.r, 0, .07, 0); for (let i = 0; i < 6; i++) box(g, color, .12, .2, .12, Math.sin(i) * z.r * .55, .1, Math.cos(i) * z.r * .55); return; }
    flatMesh(g, discGeo, color, z.kind === 'field' ? .16 : z.kind === 'cloud' ? .2 : .42, z.r, 0, .06 + hashNum(ev.eid, 9) * .02, 0);
    flatMesh(g, rimGeo, color, .8, z.r, 0, .09, 0);
    if (z.kind === 'cloud') for (let i = 0; i < 9; i++) { const a = i * 2.4, d = z.r * (.2 + (i % 3) * .3); box(g, i % 2 ? color : '#ffffff', .5, .4, .5, Math.sin(a) * d, .7 + (i % 3) * .2, Math.cos(a) * d, .34); }
    else if (z.kind !== 'field') for (let i = 0; i < 5; i++) { const a = i * 2.4 + ev.eid; box(g, color, .18, .1, .18, Math.sin(a) * z.r * .6, .11, Math.cos(a) * z.r * .6); }
  }
  function live(ev, t, dt) {                       // t: seconds since it fired
    const m = mob(ev.mob);
    for (const u of ev.use) {
      const g = PRIMS[u].group;
      if (g === 'shape') {
        const life = val(ev, u, 'life');
        if (t > life + .03) continue;
        if (u === 'cone' && inCone(ev.x, ev.z, ev.dir, val(ev, u, 'r'), val(ev, u, 'arc'))) hit(ev);
        else if (u === 'lane' && inLane(ev.x, ev.z, ev.dir, val(ev, u, 'len'), val(ev, u, 'width'))) hit(ev);
        else if (u === 'burst') { const self = ev.move.p?.at === 'self'; if (inCircle(self ? ev.x : ev.x2, self ? ev.z : ev.z2, val(ev, u, 'r'))) hit(ev); }
        else if (u === 'ring') {
          const inner = val(ev, u, 'inner'), front = inner + (val(ev, u, 'r') - inner) * clamp(t / life, 0, 1), d = dist(ev.x, ev.z);
          ev.front?.scale.set(front, 1, front);
          if (d >= inner && Math.abs(d - front) < .45 + dt * (val(ev, u, 'r') - inner) / life) hit(ev);
        } else if (u === 'sweep') {
          const arc = val(ev, u, 'arc'), a = ev.dir - arc + 2 * arc * clamp(t / life, 0, 1), d = dist(ev.x, ev.z);
          if (ev.wave) ev.wave.rotation.y = a;
          if (d < val(ev, u, 'r') && Math.abs(turn(Math.atan2(me.x - ev.x, me.z - ev.z), a)) < .2 + .35 / Math.max(.5, d)) hit(ev);
        }
      }
    }
    if (ev.front && t > val(ev, 'ring', 'life')) ev.front.visible = false;
    if (ev.wave && t > .25 && !has(ev, 'sweep')) { scene.remove(ev.wave); ev.meshes.splice(ev.meshes.indexOf(ev.wave), 1); ev.wave = null; }
    if (ev.shots) shotPaths(ev).forEach((s, i) => {
      const g = ev.shots[i], n = Math.floor(t / .02), from = ev.last === undefined ? 0 : ev.last;
      g.visible = n < s.pts.length && !(ev.done.has('hit') && !s.back);
      if (!g.visible) return;
      const [x, z] = s.pts[n], next = s.pts[Math.min(n + 1, s.pts.length - 1)];
      g.position.set(x, heightAt(x, z) + .7, z); g.rotation.set(0, Math.atan2(next[0] - x, next[1] - z), t * 9);
      for (let k = from; k <= n; k++) if (inCircle(s.pts[k][0], s.pts[k][1], s.r)) { hit(ev, { from: { x: s.pts[Math.max(0, k - 3)][0], z: s.pts[Math.max(0, k - 3)][1] } }); break; }
    });
    ev.last = Math.floor(t / .02);
    const u = has(ev, 'charge', 'leap', 'burrow', 'blink', 'spin', 'vanish');
    if (u) {
      const p = motionPos(ev, t), contact = u === 'charge' || u === 'spin' ? t <= motionTime(ev) + .05 : t >= motionTime(ev) - .02 && t <= motionTime(ev) + .2;
      if (contact && inCircle(p[0], p[1], val(ev, u, 'r'))) hit(ev, { from: { x: p[0] - Math.sin(ev.dir) * .5, z: p[1] - Math.cos(ev.dir) * .5 } });
    }
    // grabs, pulls and thefts with nothing else to aim them: their own reach, at the moment they fire
    if (!u && !ev.shots && !groupOf(ev, 'shape').length && !groupOf(ev, 'zone').length && t <= .15) {
      const n = ev.use.find(n => ['hold', 'force', 'theft'].includes(PRIMS[n].group) || n === 'swap' || n === 'rewind');
      const chosen = n === 'swap' ? ev.tgt === myHash() : n ? inCone(ev.x, ev.z, ev.dir, val(ev, n, 'r'), val(ev, n, 'arc')) || (has(ev, 'link') && ev.tgt === myHash() && inCircle(ev.x, ev.z, val(ev, 'link', 'r')))
        : (ev.move.dmg > 0 || ev.move.status) && !has(ev, 'disguise', 'mimic') && groupOf(ev, 'ally').length === 0 && !has(ev, 'none', 'decoy', 'flee') && inCircle(ev.x, ev.z, ev.move.p?.r ?? 2);
      if (chosen) hit(ev);
    }
    if (has(ev, 'disguise', 'mimic') && m) { const r = val(ev, has(ev, 'disguise', 'mimic'), 'r'); if (inCircle(m.x, m.z, r)) hit(ev); }
    zoneStep(ev, t, dt, m);
    call(ev, 'tick', ev, dt);
  }
  function zoneStep(ev, t, dt, m) {
    if (!groupOf(ev, 'zone').length) return;
    const zones = zonesOf(ev);
    if (has(ev, 'trail') && alive(m) && t < ev.active - .1) {
      const last = ev.points.at(-1);
      if (!last || (t - last.born > .18 && Math.hypot(m.x - last.x, m.z - last.z) > .4)) {
        const z = { x: m.x, z: m.z, r: val(ev, 'trail', 'r'), kind: 'trail', born: t };
        ev.points.push(z); zoneMesh(ev, z);
      }
    }
    const life = has(ev, 'trail') ? val(ev, 'trail', 'life') : 0;
    while (ev.points.length && t - ev.points[0].born > life) { const z = ev.points.shift(); scene.remove(z.g); ev.meshes.splice(ev.meshes.indexOf(z.g), 1); }
    let inside = false;
    for (const z of [...zones, ...ev.points]) {
      if (z.g) { z.g.position.set(z.x, heightAt(z.x, z.z), z.z); if (z.kind === 'cloud') z.g.rotation.y += dt * .5; }
      const d = dist(z.x, z.z);
      if (z.kind === 'trap' && (t < val(ev, 'trap', 'arm') || z.sprung)) continue;
      if (z.kind === 'wall') {
        if (d >= z.r + .38) continue;
        if (d > .01) moveMe((me.x - z.x) / d * (z.r + .4 - d), (me.z - z.z) / d * (z.r + .4 - d));
        inside = true;
      } else if (d < z.r + .2 && (z.kind !== 'trail' || t - z.born > .3)) {
        inside = true;
        if (z.kind === 'trap') { z.sprung = true; if (z.g) z.g.scale.set(1.3, .4, 1.3); }
      }
    }
    if (inside && me.dodgeT <= 0) { ev.inside += dt; if (ev.inside >= (ev.move.p?.dwell ?? 0)) hit(ev, groupOf(ev, 'shape').length ? { key: 'zone', dmg: 0 } : {}); }
    else ev.inside = Math.max(0, ev.inside - dt);
  }

  /* ---------- host only: what the monsters and their friends do ---------- */
  const state = m => m._ab ??= { cd: [], idle: [], ev: 0, last: -1, hard: false, stun: 0, first: 1.5 + Math.random() * 1.5 + TUNE.firstDelay(floorNo()), shield: 0, shieldT: 0, reflectT: 0, buffT: 0, grown: false, fleeT: 0, halved: false, hurtCd: 0, mimic: null };
  const near = (m, r) => mobs().filter(o => o !== m && alive(o) && Math.hypot(o.x - m.x, o.z - m.z) < r);
  function summonAt(m, type, x, z, weak) {
    const st = state(m);
    if ((st.kin ?? 0) >= 4 || mobs().filter(alive).length >= TUNE.mobCap) return null;
    if (!footing(x, z)) { x = m.x; z = m.z; }
    const o = env.spawn?.(type, x, z, { small: true, tag: weak ? 'decoy' : undefined });
    if (o) { st.kin = (st.kin ?? 0) + 1; o.awake = true; state(o).kin = 9; if (weak) o.hp = o.max = 1; }
    return o;
  }
  function hostFire(ev) {
    const m = mob(ev.mob);
    if (!m) return;
    const st = state(m), own_ = m.type === 'brute' && m.d?.sig ? m.d.sig : m.type, type = ev.move.p?.type ?? own_;
    for (const u of ev.use) {
      if (PRIMS[u].group === 'ally' && u !== 'reflect' && u !== 'summon' && u !== 'split' && u !== 'revive') env.ring?.(m.x, heightAt(m.x, m.z), m.z, ev.color, val(ev, u, 'r'), .5);
      if (u === 'shield') for (const o of [m, ...near(m, val(ev, u, 'r'))]) { const s = state(o); s.shield = Math.round(o.max * val(ev, u, 'amt')); s.shieldT = val(ev, u, 'life'); }
      else if (u === 'heal') for (const o of [m, ...near(m, val(ev, u, 'r'))]) env.heal?.(o, Math.max(1, Math.round(o.max * Math.min(.35, val(ev, u, 'amt')))));
      else if (u === 'buff') for (const o of [m, ...near(m, val(ev, u, 'r'))]) state(o).buffT = val(ev, u, 'life');
      else if (u === 'summon' || u === 'decoy') { const n = val(ev, u, 'n') | 0, c = u === 'decoy' ? [ev.x2, ev.z2] : [m.x, m.z]; for (let i = 0; i < n; i++) { const a = i / n * TAU + hashNum(ev.eid, 3) * TAU; summonAt(m, type, c[0] + Math.sin(a) * 1.6, c[1] + Math.cos(a) * 1.6, u === 'decoy'); } }
      else if (u === 'split') for (const k of [-1, 1]) summonAt(m, type, ev.x + Math.cos(ev.dir) * k * .9, ev.z - Math.sin(ev.dir) * k * .9);
      else if (u === 'revive') { const body = dead.pop(); if (body) summonAt(m, body.type, body.x, body.z); }
      else if (u === 'merge') {
        const o = near(m, val(ev, u, 'r')).find(o => o.type === m.type && !state(o).grown);
        if (o && !st.grown) { st.grown = true; m.max = Math.round(m.max * 1.5); m.hp = Math.min(m.max, m.hp + o.hp); o.tag = undefined; env.kill?.(o, null); }
      } else if (u === 'reflect') st.reflectT = val(ev, u, 'life');
      else if (u === 'swap') { if (footing(ev.x2, ev.z2)) { env.emit?.(m.x, (m.y ?? 0) + .8, m.z, [ev.color, '#ffffff'], { n: 18, speed: 4 }); m.x = ev.x2; m.z = ev.z2; } }
      else if (u === 'flee') st.fleeT = val(ev, u, 'life');
      else if (u === 'mimic') { const q = party().find(q => peerHash(q.peer) === ev.tgt); st.mimic = q ? { hash: ev.tgt, x: q.x, z: q.z, t: val(ev, u, 'life') } : null; }
    }
    call(ev, 'host', m, ev);
  }
  function begin(m, kit_, i, prey, extra = {}) {   // host: a monster starts move i
    const move = kit_.moves[i], champ = isChampion(m), isBoss = m === boss;
    const type = isBoss ? -1 - bosses.indexOf(m.key) : types.indexOf(champ && kit_ === kits['champ:' + sceneOf(m.d.sig)] ? m.d.sig : m.type);
    if (type === -1 && !isBoss) return null;
    const p = move.p ?? {}, q = prey ?? { x: m.x + Math.sin(m.face ?? 0) * 2, z: m.z + Math.cos(m.face ?? 0) * 2, peer: '' };
    const dir = Math.atan2(q.x - m.x, q.z - m.z), d = Math.hypot(q.x - m.x, q.z - m.z);
    let x2 = q.x, z2 = q.z;
    const use = usesOf(move);
    if (use.includes('leap')) { const k = d > .7 ? (d - .6) / d : 0; x2 = m.x + (q.x - m.x) * k; z2 = m.z + (q.z - m.z) * k; }
    else if (use.includes('blink') || use.includes('vanish') || use.includes('burrow')) { x2 = q.x - Math.sin(dir) * .9; z2 = q.z - Math.cos(dir) * .9; }
    else if (use.includes('lane')) { const len = p.len ?? PRIMS.lane.d.len, k = clearRun(m.x, m.z, dir, Math.min(len, d + .5), true); x2 = m.x + Math.sin(dir) * k; z2 = m.z + Math.cos(dir) * k; }
    if (!footing(x2, z2)) { const k = clearRun(m.x, m.z, dir, d); x2 = m.x + Math.sin(dir) * k; z2 = m.z + Math.cos(dir) * k; }
    m.face = dir;
    return make({ eid: ++seq, type, slot: i + (champ && !isBoss ? 4 : 0), mob: isBoss ? 0 : m.id, x: m.x, z: m.z, y: m.y ?? heightAt(m.x, m.z), dir, x2, z2, tgt: q.peer ? peerHash(q.peer) : '', t: 0, mine: true, ...extra });
  }
  function cancel(ev) {
    for (const w of ev.warns) if (env.unwarn) env.unwarn(w); else w.t = w.time;
    if (env.isHost?.()) cancelled.push({ eid: ev.eid, ev, until: clock + .8 });
    remove(ev);
  }
  function remove(ev) {
    if (!events.delete(ev.eid)) return;
    if (ev.lifted) { const m = mob(ev.mob); if (m) { m.leap = 0; m.air = 0; } }     // never leave one stuck in mid-pounce
    gone.add(ev.eid); if (gone.size > 300) gone.delete(gone.values().next().value);
    clearMeshes(ev);
  }
  const winding = () => [...events.values()].filter(e => !e.fired && e.mob !== undefined);
  function allowed(m, st, move, prey, idle = 0) {
    const d = Math.hypot(prey.x - m.x, prey.z - m.z), range = move.range ?? [0, 6];
    if ((d < range[0] && idle < 2.5) || d > Math.min(14, range[1])) return false;
    const now = winding();
    if (now.length >= TUNE.tokens(floorNo(), goblins())) return false;
    return hardOk(move) && !(isHard(move) && isChampion(m) && st.hard);
  }
  function hardOk(move) {                          // one hard wind-up at a time, and never more than half the team stuck
    if (!isHard(move)) return true;
    if (winding().some(e => e.hard)) return false;
    const list = party(), up = list.filter(q => q.alive !== false).length;
    return list.filter((q, i) => statusesOf(q, i).some(s => HARD.has(s.key))).length < Math.max(1, Math.floor(up / 2));
  }
  const cooldown = (m, st, move) => (move.cd ?? (move.on === 'basic' ? 2.5 : move.on === 'aura' ? (move.p?.life ?? 3) : 7)) * TUNE.cooldown(floorNo()) * (m.elite ? TUNE.elite.cd : 1) * (st.buffT > 0 ? .7 : 1) * (move.on === 'aura' ? 1 : .8 + Math.random() * .4);
  function choose(m, st, kit_, prey, ons) {
    const moves = kit_.moves ?? [];
    let order = moves.map((mv, i) => i).filter(i => ons.includes(moves[i].on ?? 'cd') && (st.cd[i] ?? 0) <= 0 && !usesOf(moves[i]).includes('disguise'));    // step() springs disguises itself
    if (isChampion(m) && order.length > 1) order.sort((a, b) => (a === st.last) - (b === st.last));        // champions take turns
    for (const i of order) {
      if (!allowed(m, st, moves[i], prey, st.idle[i])) continue;
      const ev = begin(m, kit_, i, prey);
      if (!ev) continue;
      st.cd[i] = cooldown(m, st, moves[i]); st.idle[i] = 0; st.last = i; st.hard = ev.hard;
      return ev;
    }
    return null;
  }
  function captive(m) {                            // who is this monster holding (or wearing)?
    const list = party();
    for (let i = 0; i < list.length; i++) for (const s of statusesOf(list[i], i)) if (s.src === m.id && (s.key === 'carry' || s.key === 'swallow')) return { q: list[i], i, key: s.key };
    return null;
  }
  const robbed = m => party().some((q, i) => statusesOf(q, i).some(s => s.src === m.id && (s.key === 'disarm' || s.key === 'hatless')));
  function step(m, dt, prey) {
    const kit_ = kitOf(m);
    if (!kit_?.moves || !m.awake || !alive(m)) return 'free';
    const st = state(m);
    if (st.riding) { m.leap = 0; return 'busy'; }
    st.cd = kit_.moves.map((mv, i) => Math.max(0, (st.cd[i] ?? Math.max(st.first, mv.first ?? 0)) - dt));
    st.idle = kit_.moves.map((mv, i) => st.cd[i] <= 0 ? (st.idle[i] ?? 0) + dt : 0);
    st.shieldT -= dt; if (st.shieldT <= 0) st.shield = 0;
    st.reflectT -= dt; st.buffT -= dt; st.hurtCd -= dt; st.fleeT -= dt;
    st.stun = m.stun > 0 ? st.stun + dt : 0;                                 // a light flinch does not break a wind-up
    let ev = events.get(st.ev);
    if (!ev && st.wound) { st.wound = false; m.wind = 0; }              // its trick was called off mid wind-up: no free basic attack out of it
    if (ev && !ev.fired && (m.stun > .2 && st.stun > .1)) { cancel(ev); ev = null; m.wind = 0; st.wound = false; }
    if (ev) {
      const t = ev.t - ev.wind;
      if (!ev.fired) { m.wind = clamp(ev.t / ev.wind, .001, 1); m.face = ev.dir; st.wound = true; return 'busy'; }
      if (!ev.data.struck) { ev.data.struck = true; m.strike = 1; m.wind = 0; st.wound = false; }
      const p = motionPos(ev, t), dur = motionTime(ev);
      if (p && t <= dur + .1) {
        m.x = p[0]; m.z = p[1]; m.air = p[2];
        m.leap = has(ev, 'leap') && t < dur ? dur - t : 0; ev.lifted = true;
        if (has(ev, 'spin')) m.face += dt * 17;
        if (has(ev, 'charge') && t >= dur && ev.run < val(ev, 'charge', 'len') - .3 && !ev.data.wall) { ev.data.wall = true; m.stun = 1.2; }     // ran into something
        return 'busy';
      }
      m.air = 0; m.leap = 0;
      if (has(ev, 'disguise')) {                 // sprung: stays a beat so every device sees itself caught
        if (ev.data.sprung === undefined && Math.hypot(prey.x - m.x, prey.z - m.z) < val(ev, 'disguise', 'r')) ev.data.sprung = ev.t;
        if (ev.data.sprung !== undefined && ev.t - ev.data.sprung > .25) { cancel(ev); st.ev = 0; }
        return 'busy';
      }
      if (st.mimic && st.mimic.t > 0) {
        st.mimic.t -= dt;
        const q = party().find(q => peerHash(q.peer) === st.mimic.hash);
        if (q) { moveMob(m, m.x - (q.x - st.mimic.x), m.z + (q.z - st.mimic.z)); m.face = Math.atan2(q.x - m.x, q.z - m.z); st.mimic.x = q.x; st.mimic.z = q.z; return 'busy'; }
      }
      if (t < dur + .35 && !ev.lasting) return 'busy';
      st.ev = 0;
    }
    const hold = captive(m);
    if (hold) {
      held.set(peerHash(hold.q.peer), m.id);
      if (hold.key === 'carry') { st.around = (st.around ?? m.face ?? 0) + dt * 1.1; moveMob(m, m.x + Math.sin(st.around) * 1.8 * dt, m.z + Math.cos(st.around) * 1.8 * dt); m.face = st.around; }
      const mv = choose(m, st, kit_, hold.q, ['hold']); if (mv) st.ev = mv.eid;
      return 'busy';
    }
    if (st.fleeT > 0 || (prey.alive && robbed(m))) {                          // the thief runs for it
      const away = Math.atan2(m.x - prey.x, m.z - prey.z), speed = Math.min(3.4, (m.d?.speed || 3) * 1.1) * dt;
      for (const a of [0, .9, -.9, 1.8, -1.8]) if (moveMob(m, m.x + Math.sin(away + a) * speed, m.z + Math.cos(away + a) * speed, m.d?.fly)) { m.face = away + a; break; }
      m.moving = 1; m.gait = (m.gait ?? 0) + dt * 9;
      return 'busy';
    }
    if (m.stun > 0 || !prey.alive || m.wind > 0 || m.charging > 0 || m.leap > 0) return 'free';
    if (!st.halved && m.hp <= m.max * .5) { const i = kit_.moves.findIndex(mv => mv.on === 'half'); if (i >= 0 && hardOk(kit_.moves[i]) && (ev = begin(m, kit_, i, prey))) { st.halved = true; st.ev = ev.eid; return 'busy'; } }
    const disguise = kit_.moves.findIndex(mv => usesOf(mv).includes('disguise'));
    if (disguise >= 0 && !st.hid && hardOk(kit_.moves[disguise]) && Math.hypot(prey.x - m.x, prey.z - m.z) > 3.5) { if ((ev = begin(m, kit_, disguise, prey))) { st.hid = true; st.ev = ev.eid; return 'busy'; } }
    ev = choose(m, st, kit_, prey, ['cd', 'basic', 'aura']);
    if (!ev) return 'free';
    if (kit_.moves[ev.slot & 3].on === 'aura' && !ev.move.wind) return 'free';
    st.ev = ev.eid;
    return 'busy';
  }
  function hurt(m, dmg, dx, dz, by) {              // host
    if (!m) return dmg;
    const st = state(m), kit_ = kitOf(m);
    const front = dx * Math.sin(m.face ?? 0) + dz * Math.cos(m.face ?? 0) < -.2 || (!dx && !dz);
    if (st.reflectT > 0 && front && dmg > 0) {
      env.emit?.(m.x + Math.sin(m.face) * .6, (m.y ?? 0) + 1, m.z + Math.cos(m.face) * .6, ['#ffffff', '#bfe9ff'], { n: 12, speed: 5 });
      const q = party().find(q => q.peer === by);
      const i = kit_?.moves?.findIndex(mv => usesOf(mv).includes('reflect'));
      if (q && i >= 0 && st.hurtCd <= 0) { st.hurtCd = 1; const mv = kit_.moves[i]; if (usesOf(mv).some(u => PRIMS[u].group === 'shot')) begin(m, kit_, i, q); }
      return 0;
    }
    if (st.shield > 0 && dmg > 0) { const soak = Math.min(st.shield, dmg); st.shield -= soak; dmg -= soak; env.tone?.(1500, 700, .07, 'square', .08); }
    const ev = events.get(st.ev);
    if (ev && has(ev, 'disguise')) { cancel(ev); st.ev = 0; }
    if (kit_?.moves && dmg > 0 && m.hp - dmg > 0 && st.hurtCd <= 0) {
      const i = kit_.moves.findIndex(mv => mv.on === 'hurt');
      const q = party().find(q => q.peer === by) ?? party()[0];
      if (i >= 0 && q && hardOk(kit_.moves[i]) && begin(m, kit_, i, q)) st.hurtCd = cooldown(m, st, { cd: kit_.moves[i].cd ?? 4, on: 'hurt' });
    }
    return dmg;
  }
  function death(m, by) {                          // host: last tricks
    for (const ev of [...events.values()]) if (ev.mob === m.id && !ev.fired && !ev.deathly) cancel(ev);
    if (m.tag !== 'decoy') { dead.push({ type: m.type, x: m.x, z: m.z }); if (dead.length > 6) dead.shift(); }
    const kit_ = kitOf(m), i = kit_?.moves?.findIndex(mv => mv.on === 'death');
    if (!(i >= 0) || m.tag === 'decoy' || (m.small && usesOf(kit_.moves[i]).includes('split'))) return;
    const q = party().find(q => q.peer === by) ?? party()[0];
    begin(m, kit_, i, q);
  }
  function bossStep(b, dt) {                       // host: a crawl boss's extra moves, between its own
    const kit_ = bossKit(b.key);
    if (!kit_?.moves) return;
    const live = env.mob?.(0);
    if (live) boss = live;
    else { boss ??= { id: 0, type: 'boss' }; Object.assign(boss, { key: b.key, x: b.x, y: b.y, z: b.z, face: b.face, hp: b.hp, max: b.max, stun: 0, dead: b.dead ? 1 : 0, d: b.def ?? {}, awake: true, ref: b }); }
    if (b.dead || b.intro > 0 || b.invuln > 0) { for (const ev of [...events.values()]) if (ev.mob === 0 && !ev.fired) cancel(ev); return; }
    const st = state(boss);
    st.cd = kit_.moves.map((mv, i) => Math.max(0, (st.cd[i] ?? Math.max(4, mv.first ?? 0)) - dt));
    const ev = events.get(st.ev);
    if (ev) {
      const t = ev.t - ev.wind, p = ev.fired && motionPos(ev, t);
      if (p && t <= motionTime(ev)) { b.x = p[0]; b.z = p[1]; }
      return !ev.fired || (p && t <= motionTime(ev)) ? 'busy' : 'free';
    }
    if (b.wind > 0 || b.casting > 0 || b.breathing > 0 || b.charging > 0 || b.air > 0 || b.fist) return;
    const list = party().filter(q => q.alive !== false);
    const prey = list.sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z))[0];
    if (!prey) return;
    const half = !st.halved && b.hp <= b.max * .5 ? kit_.moves.findIndex(mv => mv.on === 'half') : -1;
    const started = half >= 0 ? (st.halved = true, begin(boss, kit_, half, prey)) : choose(boss, st, kit_, prey, ['cd', 'basic', 'aura']);
    if (started) { st.ev = started.eid; return 'busy'; }
  }

  /* ---------- every frame, every device ---------- */
  function update(dt) {
    clock += dt;
    history.push([clock, me.x, me.z]); while (history.length && history[0][0] < clock - 6) history.shift();
    for (const ev of [...events.values()]) {
      ev.t += dt;
      const m = mob(ev.mob);
      if (m) ev.seen = true;
      // a guest may not have the monster yet, so only one it has seen counts as gone
      const beaten = !ev.deathly && !ev.orphan && (ev.mob === 0 ? !!m && !!m.dead : !alive(m) && (!!m || env.isHost?.() || ev.seen));
      if (beaten) {
        if (!ev.fired) { cancel(ev); continue; }
        ev.orphan = true; ev.end = ev.t + .2;            // its hooks get a few frames to give back what they hold
        for (const w of ev.warns) if (env.unwarn) env.unwarn(w); else w.t = w.time;
        ev.warns.length = 0; clearMeshes(ev); ev.zones = []; ev.points.length = 0; ev.front = ev.wave = ev.shots = null;
      }
      if (ev.orphan) { ev.end = Math.min(ev.end, ev.t + .2); call(ev, 'tick', ev, dt); if (ev.t >= ev.end) remove(ev); continue; }
      call(ev, 'show', ev, dt);
      if (!ev.fired) {
        if (ev.fill) ev.fill.scale.setScalar(Math.max(.05, ev.t / ev.wind));
        if (ev.t >= ev.wind) fire(ev);
      }
      if (ev.fired) live(ev, ev.t - ev.wind, dt);
      if (ev.fired && m && ev.mob !== 0 && !env.isHost?.()) { const p = motionPos(ev, ev.t - ev.wind); if (p) m.air = ev.t - ev.wind < motionTime(ev) ? p[2] : 0; }
      if (ev.t >= ev.end) { if (m && ev.mob !== 0 && !env.isHost?.() && ev.fired && motionTime(ev)) m.air = 0; remove(ev); }
    }
    walls();
    for (let i = shoves.length - 1; i >= 0; i--) { const s = shoves[i], k = Math.min(dt, s.t); s.t -= dt; moveMe(s.x * k, s.z * k); if (s.t <= 0) shoves.splice(i, 1); }
    for (let i = rides.length - 1; i >= 0; i--) {                // a rider is shaken off by a Roll, a friend's swing or enough damage
      const r = rides[i], m = mob(r.mob);
      if (!S.has(r.key)) { rides.splice(i, 1); continue; }
      if (m) { r.lost += Math.max(0, r.hp - m.hp); r.hp = m.hp; }
      const old = clock - r.at > .6;
      if (!alive(m) || r.lost >= r.max * .15 || (old && (me.dodgeT > 0 || party().slice(1).some(q => q.busy && Math.hypot(q.x - me.x, q.z - me.z) < 2)))) { S.clear(r.key); rides.splice(i, 1); }
    }
    if (env.isHost?.()) for (const m of mobs()) if (alive(m) && kitOf(m)?.moves?.some(mv => usesOf(mv).includes('ride'))) {
      const list = party(), k = list.findIndex((q, i) => statusesOf(q, i).some(s => s.src === m.id));
      if (k >= 0) { m.x = list[k].x; m.z = list[k].z; m.air = 1.3; state(m).riding = true; } else if (state(m).riding) { state(m).riding = false; m.air = 0; moveMob(m, m.x + .9, m.z + .4); }
    }
    for (const [id, n] of stolen) if (!alive(mob(id))) { me.coins = (me.coins ?? 0) + n; env.floatText?.(me.x, (me.y ?? 0) + 2, me.z, '+' + n + ' coins back', '#ffd23d'); stolen.delete(id); }
  }
  function walls() {                               // host: two swings beside a wall break it
    if (!env.isHost?.()) return;
    const swings = [];
    party().forEach((q, i) => {
      const busy = i === 0 ? me.attackT >= 0 || me.castT >= 0 : !!q.busy, was = i === 0 ? mySwing : busySwing.get(q.peer);
      if (busy && !was) swings.push(i === 0 ? me : q);
      if (i === 0) mySwing = busy; else busySwing.set(q.peer, busy);
    });
    if (!swings.length) return;
    for (const ev of [...events.values()]) {
      if (!ev.fired || !has(ev, 'wall')) continue;
      for (const q of swings) if (zonesOf(ev).some(z => z.kind === 'wall' && Math.hypot(z.x - q.x, z.z - q.z) < 1.8)) ev.data.broken = (ev.data.broken ?? 0) + 1;
      if (ev.data.broken >= 2) { for (const z of zonesOf(ev)) env.emit?.(z.x, heightAt(z.x, z.z) + .6, z.z, [ev.color, '#ffffff'], { n: 8, speed: 4 }); env.tone?.(200, 60, .25, 'sawtooth', .12); cancel(ev); }
    }
  }

  /* ---------- the network: c.ab rows ---------- */
  const row = (ev, age) => [ev.eid.toString(36), n36(ev.type), n36(ev.slot), n36(ev.mob), n36(ev.x, 10), n36(ev.z, 10), n36(ev.y, 10), n36(ev.dir, 100), n36(ev.x2, 10), n36(ev.z2, 10), ev.tgt, age < 0 ? '-1' : n36(age, 100)].join('|');
  function pack() {
    while (cancelled.length && cancelled[0].until < clock) cancelled.shift();
    const waiting = [], zones = [];
    for (const ev of events.values()) {
      if (ev.t < ev.wind + .4) waiting.push(ev);
      else if (ev.lasting && ev.t < ev.end) zones.push(ev);
    }
    const rows_ = [...cancelled.slice(-4).map(c => row(c.ev, -1)), ...waiting.slice(-12).map(ev => row(ev, ev.t)), ...zones.slice(-8).map(ev => row(ev, ev.t))].slice(0, 16);
    let out = rows_.join(';');
    while (out.length > 700) { rows_.pop(); out = rows_.join(';'); }
    return out;
  }
  function apply(s) {                              // guests: copy the host's events
    if (typeof s !== 'string' || !s) return;
    for (const text of s.split(';', 16)) {
      const f = text.split('|');
      if (f.length !== 12) continue;
      const num = (i, k = 1) => parseInt(f[i], 36) / k, eid = num(0), age = f[11] === '-1' ? -1 : num(11, 100);
      if (!Number.isFinite(eid)) continue;
      const have = events.get(eid);
      if (age < 0) { if (have) cancel(have); gone.add(eid); continue; }
      if (have || gone.has(eid)) continue;
      const data = { eid, type: num(1), slot: num(2), mob: num(3), x: num(4, 10), z: num(5, 10), y: num(6, 10), dir: num(7, 100), x2: num(8, 10), z2: num(9, 10), tgt: f[10], t: age };
      if (![data.type, data.slot, data.mob, data.x, data.z, data.y, data.dir, data.x2, data.z2, data.t].every(Number.isFinite)) continue;
      const found = lookup(data.type, data.slot), move = found.kit?.moves?.[data.slot & 3];
      if (!move) continue;
      const lasting = usesOf(move).some(u => PRIMS[u].group === 'zone' || u === 'disguise');
      if (!lasting && data.t > (move.wind ?? .9) + .45) { gone.add(eid); continue; }        // joined too late to see it
      if (data.mob === 0 && !mob(0)) boss = { id: 0, type: 'boss', x: data.x, y: data.y, z: data.z, hp: 1, max: 1, dead: 0, d: {} };
      make(data);                                // update() fires it if its wind-up is already over
    }
  }

  /* ---------- how a monster looks while it is up to something ---------- */
  function bits(m) {
    if (!m) return 0;
    const st = m._ab, ev = st && events.get(st.ev);
    let b = 0;
    if (ev?.fired && ((has(ev, 'burrow', 'vanish') && ev.t - ev.wind < motionTime(ev)))) b |= BIT.hidden;
    if (ev?.fired && has(ev, 'disguise')) b |= BIT.disguise;
    if (st?.reflectT > 0) b |= BIT.reflect;
    if (st?.shield > 0) b |= BIT.shield;
    if (captive(m)) b |= BIT.holding;
    if (st?.grown) b |= BIT.grown;
    if (stolen.has(m.id) || robbed(m)) b |= BIT.loot;
    if (st?.buffT > 0) b |= BIT.buffed;
    return b;
  }
  const PROPS = {
    chest: [[0, .34, 0, 1.0, .6, .7, '#8a5a2b', 'wood'], [0, .74, 0, 1.06, .26, .76, '#a9702f', 'wood'], [0, .6, .37, .18, .24, .06, '#ffd23d', 'metal'], [-.42, .45, 0, .1, .8, .74, '#ffd23d', 'metal'], [.42, .45, 0, .1, .8, .74, '#ffd23d', 'metal']],
    rock: [[0, .35, 0, 1.1, .7, .9, '#7d7a88', 'stone'], [.2, .78, -.1, .6, .34, .5, '#8d8a99', 'stone'], [-.5, .2, .3, .4, .4, .4, '#6a6775', 'stone']],
    box: [[0, .45, 0, .9, .9, .8, '#c8975a', 'wood'], [0, .92, 0, .2, .04, .82, '#f4e0a0']],
    present: [[0, .4, 0, .85, .8, .85, '#d8202f', 'cloth'], [0, .4, 0, .87, .82, .2, '#ffd23d'], [0, .4, 0, .2, .82, .87, '#ffd23d'], [-.16, .92, 0, .24, .18, .14, '#ffd23d'], [.16, .92, 0, .24, .18, .14, '#ffd23d']],
    lamp: [[0, .6, 0, .14, 1.2, .14, '#2c2a33', 'metal'], [0, 1.35, 0, .44, .4, .44, '#fff2a8'], [0, 1.6, 0, .56, .12, .56, '#2c2a33', 'metal']]
  };
  function drop(id) {
    const l = looks.get(id); if (!l) return;
    scene.remove(l.g); l.prop?.traverse(o => o.isMesh && o.geometry.dispose());
    if (l.rig) l.rig.visible = true;
    looks.delete(id);
  }
  function show(m, b, dt) {
    let l = looks.get(m.id);
    if (!b && !m.air) { if (l) drop(m.id); return; }
    if (!l) { l = { g: new THREE.Group(), rig: m.rig?.root, t: 0, m }; scene.add(l.g); looks.set(m.id, l); }
    l.t += dt; l.m = m;
    const h = m.target?.height ?? 1.6 * (m.scale ?? 1), y = m.y ?? heightAt(m.x, m.z), rig = m.rig?.root;
    if (l.bits !== b) {
      l.bits = b;
      for (const c of [...l.g.children]) { c.traverse(o => o.isMesh && o.geometry !== cubeGeo && o.geometry !== rimGeo && o.geometry.dispose()); l.g.remove(c); }
      l.prop = l.spin = l.sack = null;
      if (b & BIT.disguise) {
        const p = kitOf(m)?.moves?.find(mv => usesOf(mv).includes('disguise'))?.p?.look, builder = kit?.builder(2.4);
        if (builder) { for (const e of PROPS[p] ?? PROPS.chest) builder.box(...e); l.prop = new THREE.Group(); builder.mesh(l.prop, kit.MATS.body); l.g.add(l.prop); }
      }
      if (b & (BIT.shield | BIT.reflect)) { l.spin = new THREE.Group(); const c = b & BIT.reflect ? '#e8fbff' : '#4aa8ff'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; box(l.spin, c, .34, .5, .06, Math.sin(a) * .8, 0, Math.cos(a) * .8, .55).rotation.y = a; } l.g.add(l.spin); }
      if (b & BIT.loot) { l.sack = new THREE.Group(); box(l.sack, '#a9783a', .42, .36, .42, 0, 0, 0); box(l.sack, '#8a5a2b', .2, .14, .2, 0, .24, 0); box(l.sack, '#ffd23d', .14, .14, .05, 0, 0, .23); l.g.add(l.sack); }
      if (b & (BIT.buffed | BIT.holding)) flatMesh(l.g, rimGeo, b & BIT.buffed ? '#ff4a4a' : '#b06bff', .9, .9 * (m.scale ?? 1), 0, .1, 0);
    }
    l.g.position.set(m.x, y, m.z);
    if (l.spin) { l.spin.position.y = h * .55; l.spin.rotation.y = l.t * 2.4; l.spin.scale.setScalar(m.scale ?? 1); }
    if (l.sack) l.sack.position.set(0, h + .35 + Math.sin(l.t * 6) * .08, 0);
    if (rig) {
      rig.visible = !(b & (BIT.hidden | BIT.disguise));
      if (b & BIT.grown) rig.scale.multiplyScalar(1.35);
      if (m.air) rig.position.y += m.air;
      if (b & BIT.holding) { const k = 1 + Math.sin(l.t * 7) * .06; rig.scale.x *= k; rig.scale.z *= k; }
    }
    if ((b & BIT.hidden) && Math.random() < dt * 14) env.emit?.(m.x, y + .2, m.z, ['#a9895a', '#7a6248'], { n: 3, speed: 2, up: 2 });
  }
  function interrupt(m) {                          // host: frightened or charmed monsters drop what they were winding up
    const st = m?._ab, ev = st && events.get(st.ev);
    if (ev && !ev.fired) { cancel(ev); st.ev = 0; m.wind = 0; st.wound = false; }
  }
  function reach(m) {                              // host: how close a ready trick wants its monster (Infinity: none waiting)
    const kit_ = kitOf(m), st = m?._ab;
    let best = Infinity;
    if (st && kit_?.moves) kit_.moves.forEach((mv, i) => { if ((mv.on ?? 'cd') === 'cd' && st.cd[i] <= 0) best = Math.min(best, mv.range?.[1] ?? 6); });
    return best;
  }
  function holds(hash) { const id = held.get(hash); const m = id === undefined ? null : mob(id); return alive(m) ? m : null; }
  function clear() {
    for (const ev of [...events.values()]) { for (const w of ev.warns) if (env.unwarn) env.unwarn(w); else w.t = w.time; remove(ev); }
    for (const id of [...looks.keys()]) drop(id);
    stolen.clear(); held.clear(); busySwing.clear(); rides.length = shoves.length = history.length = dead.length = cancelled.length = 0; gone.clear(); boss = null;
  }
  function register(typeKeys, kits_, bossKeys) { types = [...typeKeys]; kits = kits_ ?? {}; bosses = [...(bossKeys ?? [])]; }

  // R(eid): the same number on every device. Use it as a number, or call it for a sequence.
  const R = eid => { let i = 0; const next = () => hashNum(eid, ++i); next.valueOf = () => hashNum(eid, 0); return next; };
  const A = {
    register, step, hurt, death, boss: bossStep, update, pack, apply, bits, show, holds, clear, interrupt, kitOf, reach,
    // for the catalogs' own hooks
    R, THREE, kit, scene, me, S, env, PRIMS, TUNE, party, mob, mobs, footing, heightAt, moveMe, placeMe, moveMob,
    hit, afflict, inCircle, inCone, inLane, val, own, box, flatMesh, discGeo, rimGeo,
    emit: (...a) => env.emit?.(...a), ring: (...a) => env.ring?.(...a), tone: (...a) => env.tone?.(...a), floatText: (...a) => env.floatText?.(...a), warn: o => env.warn?.({ ...o, dmg: 0, local: true }), fx: env.fx,
    get events() { return [...events.values()]; }
  };
  return A;
}
