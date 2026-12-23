// Mordax, the Hollow Crown: the last king of the old table, gorged on stolen chairs until his empty crown
// rings the crater. The end of Act IV, and the hardest of the titans.
// The way in is a ride: he bowls giant coins of his own hoard into the arena. HOP ON one (walk into it) and it
// carries you off, fast: steer with the stick and RAM the crown jewel that hangs swinging in front of him. After two
// or three rams it swings back into his crown, the jewel drops to the floor and the window is open. His attacks still
// come while you ride, and a hit spins you out.
//   THE THRONE      learn to ride: steer, hop with a Roll, hit the jewel at speed.
//   THE GOLD TIDE   the hoard floods the floor: ride the dunes; on foot, standing still sinks you; dunes are cover.
//   TWO TABLES      the crater splits into Ember and Hollow, every Roll changes table, coin and all: flip past the
//                   walls and rifts, and reach the jewel at the table whose colour it wears.
//   CHAIRS! COME HOME!   the stolen chairs march: ride one into the crown.
// Every pose, telegraph and danger comes from the few numbers in state(), so guests draw exactly what the host plays
// and each device judges only its own goblin. The camera must use custom.camera(b), and custom.shot(b, camera)
// for the entrance and the death. Optional ctx extras, all safe to leave out: status(key, {dur}), drop(), say.
// Riding and ramming are read from party positions alone, so nothing else is needed from the engine.

export function createTitan(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS;
  const CZ = 1.5, RAD = 13.5, BZ = -22, TAU = Math.PI * 2, DEATH = 5.4;
  const ALLOW = [.112, .083, .083, .083];         // by goblins: the most of his health one window may take (a team swings faster)
  const TR = [0, 0, 3.6, 3.6, 3], CLOCK = [1, 1.1, 1.2], REST = [.4, .3, .2], SIDE = [4.4, 3.4, 2.8], SHARE = [1, 1, .95, .9];
  const WARN = { L: [1, .9, .8], M: [1.2, 1.05, .95], H: [1.4, 1.25, 1.15], B: [1.7, 1.7, 1.7] };
  const DMG = { L: 14, M: 22, H: 30, B: 38 };        // a notch over the other titans: he is the last of them
  const GOLD = '#ffc83d', GOLD_D = '#a86e14', GOLD_L = '#ffe48a', NIGHT = '#2a1052', NIGHT_L = '#47207e', NIGHT_D = '#170934', VOID = '#06010d', VIOLET = '#b06bff', LAVA = '#ff5a1f', EYE = '#ffd23d', STONE = '#3a2a34', STONE_L = '#53404a', CRIMSON = '#8a1c3a';
  const CHAIRS = ['#e08a48', '#d05038', '#e8b858', '#a8704a', '#e07080', '#70a868', '#5a90d0', '#b080d8'], NCHAIR = 24;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k, rand = (a, b) => a + Math.random() * (b - a);
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const seeded = s => { s = (Math.abs(s * 9301 + 49297) | 0) % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
  const inside = (x, z, r) => { const dz = z - CZ, d = Math.hypot(x, dz); return d > r ? [x * r / d, CZ + dz * r / d] : [x, z]; };
  const stageOf = () => typeof ctx.scene?.add === 'function' ? ctx.scene : ctx.stage;
  const tone = (...a) => ctx.tone?.(...a);

  let G = null;                                   // everything built for the fight
  // the whole fight, as state() sends it
  const S = {};
  const reset = () => Object.assign(S, { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 4, bx: 0, bz: 4, win: 0, allow: 0, open: 0, seed: 1, pt: 0, coin: 0, ct: 0, riders: 0, hand: 0, chairs: 0, sideT: -1, sideDir: 0, wc: 0 });
  reset();
  // what only this device needs to remember
  const L = {};

  /* =====================================================================================================
     PURE RULES: everything below this line and above the model code is a function of S alone
     ===================================================================================================== */
  const tier = () => clamp(S.phase - 1, 0, 2);
  const crew = () => [...ctx.party()].sort((a, b) => String(a.peer) < String(b.peer) ? -1 : String(a.peer) > String(b.peer) ? 1 : 0);
  const goblins = () => clamp(ctx.party().length, 1, 4);

  /* ---------- the gold tide: how high the hoard stands, and its three drifting dunes ---------- */
  function flood() {
    if (S.phase === 2) return S.trans ? ramp(TR[2] - S.trans, .9, 3.1) : 1;
    if (S.phase === 3 && S.trans) return 1 - ramp(TR[3] - S.trans, .1, 1.5);
    return 0;
  }
  const DUNE_R = 4.6, DUNE_H = [2.5, 2.3, 2.5];
  const duneAt = (k, pt) => { const a = S.seed * 1.7 + k * TAU / 3 + pt * .11; return [Math.sin(a) * 7.6, CZ + Math.cos(a) * 7.6]; };
  function duneH(x, z, pt) {
    let h = 0;
    for (let k = 0; k < 3; k++) {
      const [cx, cz] = duneAt(k, pt), d = Math.hypot(x - cx, z - cz);
      if (d < DUNE_R) h = Math.max(h, DUNE_H[k] * .5 * (1 + Math.cos(Math.PI * d / DUNE_R)));
    }
    return h;
  }
  const BASE = .9;                                // the depth of treasure lying over the whole floor
  const surf = (x, z, pt = S.pt) => { const f = flood(); return f > .001 ? f * (BASE + duneH(x, z, pt)) : 0; };
  // how far a look of his gets before a tall dune stops it (the crest of the first dune 1.6 or higher)
  function sight(ex, ez, dir, pt) {
    const f = flood(); if (f < .5) return 32;
    const s = Math.sin(dir), c = Math.cos(dir);
    for (let d = 1; d < 32; d += .35) {
      let h = duneH(ex + s * d, ez + c * d, pt) * f;
      if (h < 1.6) continue;
      while (d < 32) { const next = duneH(ex + s * (d + .25), ez + c * (d + .25), pt) * f; if (next < h) break; h = next; d += .25; }
      return d;
    }
    return 32;
  }

  /* ---------- where the jewel lands when it has smacked him ---------- */
  const DROPS = [[[0, 5], [-5.5, 2.5], [5.5, 2.5]], [[0, 2.5], [0, 4], [0, 1]], [[0, 5], [-4.5, 0], [4.5, 0]]];
  const jewelAt = () => DROPS[tier()][(S.seed + S.wc) % 3];
  const RAM = [0, -8.6], JEWEL_DOWN = [0, -5.5];           // where the crown is rammed, and where its jewel rolls

  /* ---------- THE RIDE: his own coins, bowled into the arena, and the jewel to ram with them ---------- */
  // S.coin = 1 (coins are out) + 2 * rams + 16 * bit.  bit: two tables, which one the jewel hangs in.
  // S.ct: seconds since he bowled them (below 0 while he winds up).  S.riders: which coin each goblin is on, base 8.
  const WIND = 1.1, OUT = 1, NCOIN = 4, RIDE_H = 1.45, TOP = 10, TURN = 4.2, LIFE = 20, JEWEL_Z = -7.6, RAM_R = 2.5;
  const coinsOut = () => S.coin % 2 === 1, ramsOf = () => Math.floor(S.coin / 2) % 8, bitOf = () => Math.floor(S.coin / 16) % 2;
  const need = () => (S.phase === 1 ? 2 : 3) + (goblins() >= 3 ? 1 : 0);
  const riderCoin = slot => slot >= 0 && slot < NCOIN && coinsOut() ? Math.floor(S.riders / 8 ** slot) % 8 - 1 : -1;
  const taken = k => [0, 1, 2, 3].some(slot => riderCoin(slot) === k);
  const coinCount = () => Math.max(2, goblins());
  // a coin nobody is on: out of his hand, then round and round the floor
  function coinAt(k, ct) {
    const dir = k % 2 ? -1 : 1, w = dir * (3.6 + tier() * .3) / 6, a0 = (S.seed % 7) * .9 + k * TAU / coinCount();
    const ring = t => { const a = a0 + w * t; return [Math.sin(a) * 6.2, 3.5 + Math.cos(a) * 6.2]; };
    const hand = [dir * 5.5, -9];
    if (ct < 0) return { x: hand[0], z: hand[1], up: 4.5 * ramp(-ct, 0, .5) + .5, face: 0, waiting: true };
    const k2 = ramp(ct, 0, OUT), [rx, rz] = ring(Math.max(0, ct - OUT));
    const x = lerp(hand[0], rx, k2), z = lerp(hand[1], rz, k2), a = a0 + w * Math.max(0, ct - OUT);
    return { x, z, up: (1 - k2) * 4.5, face: ct < OUT ? Math.atan2(rx - hand[0], rz - hand[1]) : a + dir * Math.PI / 2 };
  }
  // the jewel hangs low on its chain, swinging from side to side, waiting to be hit
  const jewelSwing = ct => [Math.sin(ct * (.6 + tier() * .1) + S.seed) * (4 + tier() * .7), JEWEL_Z];

  /* ---------- the chairs, once they break loose ---------- */
  function marchAt(k, pt) {
    const ringR = 5 + (k % 3) * 2.9, a = k * TAU / NCHAIR * 5 + (pt - 3) * (2.2 / ringR) * (k % 3 === 1 ? -1 : 1);
    return { x: Math.sin(a) * ringR, z: CZ + Math.cos(a) * ringR, face: a + (k % 3 === 1 ? -1 : 1) * Math.PI / 2 };
  }
  const riderChair = slot => Math.floor(S.chairs / 32 ** slot) % 32 - 1;       // chair ridden by the slot-th goblin, or -1

  /* ---------- the menu of attacks: each is a short timeline that fills a list of danger shapes ---------- */
  // shape: k 'disc' | 'ring' | 'arc' | 'seg' | 'slab' | 'all'; live = it hurts now; f = warning progress
  const warnOf = c => WARN[c][tier()];
  const push = (out, o) => { o.dmg ??= 0; o.knock ??= 8; o.world ??= null; out.push(o); return o; };
  const handWorld = () => S.phase === 3 ? S.hand : null;          // what his hands do reaches only one table
  const second = () => Math.hypot(S.ax - S.bx, S.az - S.bz) > .5;
  const MOVES = [null,
    { key: 'scythe', dur: () => warnOf('H') + 29 / (12 * CLOCK[tier()]) + .35,
      shapes(t, out) {
        const w = warnOf('H'), v = 12 * CLOCK[tier()], x = (S.seq % 2 ? 1 : -1) * 7, z = -14, base = { k: 'arc', x, z, a0: -1.42, a1: 1.42, dmg: DMG.H, knock: 12, world: handWorld(), src: 'scythe', id: 'sy' + S.seq };
        if (t < w) push(out, { ...base, r0: 4, r1: 4.75, live: false, f: t / w, travel: 1 });
        else { const r = 4 + (t - w) * v; if (r < 33) push(out, { ...base, r0: r, r1: r + .75, live: true, f: 1 }); }
      } },
    { key: 'grab', dur: () => Math.max(warnOf('M'), 1) + .95,
      shapes(t, out) {
        const w = Math.max(warnOf('M'), 1); if (t > w + .18) return;
        const at = [[S.ax, S.az], ...(second() ? [[S.bx, S.bz]] : [])];
        at.forEach(([x, z], n) => push(out, { k: 'disc', x, z, r: 2.8, live: t >= w, f: clamp(t / w, 0, 1), dmg: DMG.M, knock: 54, world: handWorld(), src: 'grab', id: 'gr' + S.seq + '.' + n }));
      } },
    { key: 'spikes', dur: () => warnOf('M') + 3 / CLOCK[tier()] + .3,
      shapes(t, out) {
        const w = warnOf('M'), end = w + 3 / CLOCK[tier()]; if (t > end) return;
        const th = (S.seq * .73) % (TAU / 6) + (S.seq % 2 ? 1 : -1) * .25 * Math.max(0, t - w), base = { live: t >= w, f: clamp(t / w, 0, 1), dmg: DMG.M, knock: 8, world: handWorld(), src: 'spikes', id: 'sp' + S.seq };
        for (let k = 0; k < 6; k++) push(out, { ...base, k: 'seg', x: 0, z: CZ, dir: th + k * TAU / 6, len: 14, hw: .45, from: 2, id: base.id + '.' + k });
        push(out, { ...base, k: 'disc', x: 0, z: CZ, r: 2.1, id: base.id + 'h' });
      } },
    { key: 'gaze', dur: () => warnOf('H') + 1.9 / CLOCK[tier()] + .35,
      shapes(t, out, pt) {
        const w = warnOf('H'), sweep = 1.9 / CLOCK[tier()]; if (t > w + sweep) return;
        for (const s of [-1, 1]) {
          const x = s * 2.5, z = -13, psi = Math.atan2(S.ax - x, S.az - z), k = clamp((t - w) / sweep, 0, 1), dir = psi + s * lerp(.72, -.55, k);
          push(out, { k: 'seg', x, z, dir, len: sight(x, z, dir, pt), hw: .32, beam: s, live: t >= w, f: clamp(t / w, 0, 1), from0: psi + s * .72, to: psi - s * .55, dmg: DMG.H, knock: 10, world: handWorld(), src: 'gaze', id: 'gz' + S.seq });
        }
      } },
    { key: 'eruption', dur: () => warnOf('M') + 16 / (8 * CLOCK[tier()]) + .2,
      shapes(t, out) {
        const w = warnOf('M'), v = 8 * CLOCK[tier()], base = { k: 'ring', x: 0, z: CZ, dmg: DMG.M, knock: 9, src: 'eruption', id: 'er' + S.seq };
        if (t < w) push(out, { ...base, r0: 13.2, r1: 14.1, live: false, f: t / w, travel: -1 });
        else { const r = 14.2 - (t - w) * v; if (r > -.5) push(out, { ...base, r0: r - .5, r1: r + .5, live: true, f: 1 }); }
      } },
    { key: 'coins', dur: () => 999, shapes() {} },          // the ride: his other attacks carry on underneath
    { key: 'wall', dur: () => warnOf('H') + 28.5 / (7 * CLOCK[tier()]) + .2,
      shapes(t, out) {
        const w = warnOf('H'), v = 7 * CLOCK[tier()], base = { k: 'slab', door: S.bx, dh: 1.75, dmg: DMG.H, knock: 10, world: S.hand, src: 'wall', id: 'wl' + S.seq };
        const z = -12.2 + Math.max(0, t - w) * v;
        if (z < 16) push(out, { ...base, z0: z - .45, z1: z + .45, live: t >= w, f: clamp(t / w, 0, 1) });
      } },
    { key: 'nobody', dur: () => WARN.B[0] + .8,
      shapes(t, out) {
        const w = WARN.B[0]; if (t > w + .2) return;
        push(out, { k: 'all', live: t >= w, f: clamp(t / w, 0, 1), dmg: DMG.B, knock: 6, world: S.hand, src: 'nobody', id: 'nb' + S.seq });
      } },
    { key: 'both', dur: () => MOVES[3].dur(),       // a grab while the spikes turn
      shapes(t, out) { MOVES[3].shapes(t, out); MOVES[2].shapes(t, out); } }
  ];
  const ID = Object.fromEntries(MOVES.map((m, i) => [m?.key, i]));
  const DECKS = [                                  // his attacks carry on under a ride, so one between rides is plenty
    ['coins', 'grab', 'coins', 'scythe', 'spikes', 'coins', 'eruption', 'coins', 'gaze', 'grab'],
    ['coins', 'both', 'coins', 'gaze', 'eruption', 'coins', 'scythe', 'coins', 'both', 'grab'],
    ['coins', 'nobody', 'coins', 'wall', 'gaze', 'coins', 'both', 'coins', 'scythe', 'nobody']
  ];

  /* ---------- the side dish: a fan of coins out of the crown, on its own clock ---------- */
  const COINS = 9, SPREAD = .19, COIN_V = 7.5, MOUTH_Z = -13;
  function coinShapes(pt, out) {
    if (!(S.sideT >= 0) || S.phase > 3) return;
    const w = warnOf('L'), u = pt - S.sideT; if (u < 0 || u > w + 4) return;
    for (let k = 0; k < COINS; k++) {
      const dir = S.sideDir + (k - (COINS - 1) / 2) * SPREAD;
      if (u < w) push(out, { k: 'path', x: 0, z: MOUTH_Z, dir, live: false, f: u / w });
      else { const d = (u - w) * COIN_V; push(out, { k: 'disc', x: Math.sin(dir) * d, z: MOUTH_Z + Math.cos(dir) * d, r: .35, live: true, f: 1, coin: 1, dmg: DMG.L, knock: 5, src: 'coin', id: 'co' + S.sideT + '.' + k }); }
    }
  }

  /* ---------- the two tables' own dangers: lava walls in Ember, rifts in the Hollow ---------- */
  // walls: [x, z, dir, len] ; rifts: [x, z]
  const PATTERNS = [
    { walls: [[-8.2, 3, 0, 5], [8.2, 3, 0, 5], [-3, -6.3, Math.PI / 2, 6]], rifts: [[-4, 8], [4, 8], [0, .2]] },
    { walls: [[-6.5, 7, Math.PI / 2, 4.5], [2.5, -5, Math.PI / 2, 4.5], [-8, -3, 0, 4.5]], rifts: [[8, 4], [1, 9], [-2.6, -4.6]] },
    { walls: [[2.6, 7.6, Math.PI / 2, 4.5], [-2.6, .2, 0, 3.6], [9, -4, 0, 4]], rifts: [[-7, 4.5], [7, 6], [0, -6.2]] }
  ];
  const CYCLE = 14;
  function terrain(pt) {                          // -> { live, next, f } pattern numbers, or null
    if (S.phase !== 3) return null;
    const tp = pt - TR[3]; if (tp < 0) return null;
    const c = Math.floor(tp / CYCLE), u = tp - c * CYCLE;
    return { live: c === 0 && u < 2.2 ? -1 : c % 3, next: c === 0 && u < 2.2 ? 0 : u > CYCLE - 2.2 ? (c + 1) % 3 : -1, f: c === 0 && u < 2.2 ? u / 2.2 : (u - CYCLE + 2.2) / 2.2, cycle: c };
  }
  function terrainShapes(pt, out) {
    const T = terrain(pt); if (!T) return;
    const add = (n, live) => {
      const p = PATTERNS[n];
      p.walls.forEach(([x, z, dir, len], k) => push(out, { k: 'seg', x: x - Math.sin(dir) * len / 2, z: z - Math.cos(dir) * len / 2, dir, len, hw: .4, live, f: live ? 1 : T.f, lava: 1, dmg: DMG.L, knock: 9, world: 0, src: 'lava', id: 'lv' + T.cycle + '.' + k }));
      p.rifts.forEach(([x, z], k) => push(out, { k: 'disc', x, z, r: 1.5, live, f: live ? 1 : T.f, rift: 1, dmg: DMG.L, knock: 9, world: 1, src: 'rift', id: 'rf' + T.cycle + '.' + k }));
    };
    if (T.live >= 0) add(T.live, true);
    if (T.next >= 0) add(T.next, false);
  }

  // every danger shape on the floor `ahead` seconds from now
  function shapes(ahead = 0, list = []) {
    if (S.trans || S.phase > 3) return list;
    const pt = S.pt + ahead, move = MOVES[S.move];
    if (move) move.shapes(S.t + ahead * pace(), list, pt);
    coinShapes(pt, list);
    terrainShapes(pt, list);
    return list;
  }
  const pace = () => S.phase < 4 && (S.win > 0 || S.open > 0) ? .4 : 1;       // one slow attack while the window is open
  const PAD = .3;
  function touches(h, x, z) {
    if (h.k === 'all') return true;
    if (h.k === 'disc') return Math.hypot(x - h.x, z - h.z) < h.r + PAD;
    if (h.k === 'slab') return z > h.z0 - PAD && z < h.z1 + PAD && Math.abs(x - h.door) > h.dh - PAD;
    if (h.k === 'seg') {
      const dx = x - h.x, dz = z - h.z, s = Math.sin(h.dir), c = Math.cos(h.dir), u = dx * s + dz * c, v = dx * c - dz * s;
      return u > (h.from ?? 0) - .2 && u < h.len + PAD && Math.abs(v) < h.hw + PAD;
    }
    if (h.k === 'ring' || h.k === 'arc') {
      const d = Math.hypot(x - h.x, z - h.z);
      if (d < h.r0 - PAD || d > h.r1 + PAD) return false;
      if (h.k === 'ring') return true;
      const a = Math.atan2(x - h.x, z - h.z);
      return a >= h.a0 && a <= h.a1;
    }
    return false;
  }
  const hurtsIn = (h, world) => h.live && h.dmg > 0 && (h.world === null || h.world === world);

  /* =====================================================================================================
     MODELS
     ===================================================================================================== */
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  // a merged blocky model (lit boxes and glowing boxes)
  function model(parent, build, { x = 0, y = 0, z = 0, dense = 1, cast = false } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l);
    for (const m of [b.mesh(g, M.body), l.mesh(g, M.glow)]) if (m) { m.userData.noShadow = !cast; m.castShadow = cast && m.material === M.body; }
    return g;
  }
  // the same, as geometry for an InstancedMesh
  function stamp(build, n, parent = G.root, glow = false) {
    const g = new THREE.Group(), b = kit.builder(1); build(b);
    const src = b.mesh(g, glow ? M.glow : M.body), m = new THREE.InstancedMesh(src.geometry, src.material, n);
    m.frustumCulled = false; m.userData.noShadow = true; m.count = 0; parent.add(m);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
    return m;
  }
  function own(m) { G.own.push(m); return m; }
  const soft = (color, opacity, add = true) => own(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  function mesh(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.noShadow = true; parent.add(m); return m; }
  const ball = (b, x, y, z, r, c, kind = 'plain') => { b.box(x, y, z, r * 2, r * 1.2, r * 1.2, c, kind); b.box(x, y, z, r * 1.2, r * 2, r * 1.2, c, kind); b.box(x, y, z, r * 1.2, r * 1.2, r * 2, c, kind); b.box(x, y, z, r * 1.64, r * 1.64, r * 1.64, c, kind); };

  /* ---------- the parts that can come between the camera and a goblin wear a see-through copy ---------- */
  const hero = { value: new THREE.Vector4() };     // goblin's middle, hole radius (0 = no hole)
  function holed(mat) {
    kit.seeThrough(mat);                            // also provides vSeeAt, the world position
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer); shader.uniforms.mxHero = hero;
      shader.fragmentShader = 'uniform vec4 mxHero;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        if (mxHero.w > 0.0) {
          vec3 to = (viewMatrix * vec4(mxHero.xyz, 1.0)).xyz, at = (viewMatrix * vec4(vSeeAt, 1.0)).xyz;
          float len = length(to), along = dot(at, to) / len;
          if (along < len - 0.2) {
            float off = length(at - to / len * along) * len / max(along, 0.5);
            vec2 px = mod(floor(gl_FragCoord.xy), 4.0);
            float dither = mod(px.x * 2.0 + px.y * 3.0, 4.0) * 0.25 + mod(px.x + px.y * 2.0, 4.0) * 0.0625 + 0.03;
            if (1.0 - smoothstep(mxHero.w * 0.7, mxHero.w, off) > dither) discard;
          }
        }`);
    };
    mat.customProgramCacheKey = () => key() + '|mxhero';
    return own(mat);
  }
  function seeHim(parts) {
    const copy = (base, Type) => { const m = new Type({ vertexColors: true, map: kit.atlas }); m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; return holed(m); };
    const lit = copy(M.body, THREE.MeshLambertMaterial), glow = copy(M.glow, THREE.MeshBasicMaterial);
    const swap = new Map([[M.body, lit], [M.glow, glow]]);
    for (const p of parts) p.traverse(o => { const m = o.isMesh && swap.get(o.material); if (m) o.material = m; });
    G.flashMat = own(new THREE.MeshBasicMaterial({ color: '#ffc4d8' }));
  }

  /* ---------- little textures painted here ---------- */
  function paintTex(size, draw, seed) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), seeded(seed));
    const t = new THREE.CanvasTexture(c);
    t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    G.tex.push(t);
    return t;
  }
  const lavaPaint = (g, R) => {
    g.fillStyle = '#7a1c0c'; g.fillRect(0, 0, 64, 64);
    const blob = (x, y, w, h, c) => { g.fillStyle = c; for (const dx of [-64, 0, 64]) for (const dy of [-64, 0, 64]) g.fillRect(x + dx, y + dy, w, h); };
    for (let k = 0; k < 40; k++) blob(R() * 64 | 0, R() * 64 | 0, 3 + R() * 9 | 0, 2 + R() * 6 | 0, '#c8340c');
    for (let k = 0; k < 24; k++) blob(R() * 64 | 0, R() * 64 | 0, 2 + R() * 7 | 0, 1 + R() * 3 | 0, k % 3 ? '#ff6a1a' : '#ffb02e');
    for (let k = 0; k < 16; k++) blob(R() * 64 | 0, R() * 64 | 0, 5 + R() * 9 | 0, 3 + R() * 6 | 0, '#2c0a0c');
    for (let k = 0; k < 8; k++) blob(R() * 64 | 0, R() * 64 | 0, 2, 2, '#ffe48a');
  };
  const coinPaint = (g, R) => {
    g.fillStyle = '#e4dccc'; g.fillRect(0, 0, 64, 64);
    for (let k = 0; k < 90; k++) {
      const x = R() * 60 | 0, y = R() * 60 | 0, v = 215 + R() * 40 | 0;
      g.fillStyle = '#8a8070'; g.fillRect(x, y + 1, 6, 3);
      g.fillStyle = `rgb(${v},${v},${v - 20})`; g.fillRect(x + 1, y, 4, 4); g.fillRect(x, y + 1, 6, 2);
      g.fillStyle = '#ffffff'; g.fillRect(x + 1, y + 1, 2, 1);
    }
  };

  /* ---------- the throne floor on the rim of the volcano, and the crater round it ---------- */
  function buildArena() {
    const root = G.root;
    // a solid pillar of rock carries the whole floor: nothing to see through, and it hides the cells underneath
    const rock = own(new THREE.MeshLambertMaterial({ color: '#2a1c28' }));
    mesh(root, G.geo.pillar, rock, 0, -6.988, CZ);
    // three floors laid over it, one shown at a time: the throne, the Ember table and the Hollow table
    const floor = (seed, stones, detail) => {
      const g = model(root, (b, l) => {
        const R = seeded(seed), T = 1.5;
        for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
          const x = i * T, z = j * T; if (Math.hypot(x, z) > 14.4) continue;
          b.box(x, .008, CZ + z, 1.43, .05, 1.43, stones[(i + j + 40) % 2 ? 0 : R() < .3 ? 2 : 1], 'stone');
        }
        detail(b, l, R);
      }, { dense: .9 });
      g.traverse(o => { if (o.isMesh && o.material === M.body) o.receiveShadow = true; });
      return g;
    };
    const band = (b, r, w, y, c, n, kind = 'metal') => { for (let k = 0; k < n; k++) { const a = k / n * TAU; b.box(Math.sin(a) * r, y, CZ + Math.cos(a) * r, TAU * r / n * .92, .02, w, c, kind, 0, a); } };
    G.floors = [
      floor(3, ['#4a3440', '#3c2a36', '#56404a'], (b, l) => {
        band(b, 4.2, .26, .04, GOLD_D, 34); band(b, 9.2, .22, .04, GOLD_D, 70); band(b, 13.4, .34, .04, GOLD, 96);
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .39; for (let r = 4.7; r < 8.8; r += .72) b.box(Math.sin(a) * r, .04, CZ + Math.cos(a) * r, .16, .02, .5, CRIMSON, 'cloth', 0, a); b.box(Math.sin(a) * 11.3, .045, CZ + Math.cos(a) * 11.3, .9, .02, .9, GOLD_D, 'metal', 0, a + .785); b.box(Math.sin(a) * 11.3, .056, CZ + Math.cos(a) * 11.3, .4, .02, .4, CRIMSON, 'cloth', 0, a + .785); }
        // the crown painted in the middle of the floor
        b.box(0, .042, CZ + .9, 3.6, .02, .5, GOLD, 'metal'); for (const [x, h] of [[-1.55, 1.7], [-.78, 1], [0, 2.3], [.78, 1], [1.55, 1.7]]) { b.box(x, .042, CZ + .65 - h / 2, .42, .02, h, GOLD, 'metal'); b.box(x, .05, CZ + .65 - h, .55, .02, .55, GOLD_D, 'metal', 0, .785); }
        l.box(0, .058, CZ + .9, .5, .01, .26, '#c8305a');
      }),
      floor(5, ['#5c2420', '#4a1c1c', '#6c2c22'], (b, l, R) => {
        band(b, 13.4, .34, .04, '#c85a24', 96);
        for (let k = 0; k < 34; k++) { let a = R() * TAU, r = 2 + R() * 11, x = Math.sin(a) * r, z = Math.cos(a) * r, d = R() * TAU; for (let s = 0; s < 4; s++) { l.box(x, .04, CZ + z, .09, .012, .7, s % 2 ? '#ff6a1a' : '#c8340c', 'plain', 0, d); x += Math.sin(d) * .62; z += Math.cos(d) * .62; d += (R() - .5) * 1.6; } }
        for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; l.box(Math.sin(a) * 6.4, .045, CZ + Math.cos(a) * 6.4, .7, .012, .7, '#ff8a1f', 'plain', 0, a + .785); }
      }),
      floor(7, ['#241a5a', '#1b1346', '#2e2270'], (b, l, R) => {
        band(b, 13.4, .34, .04, '#7a5ad8', 96);
        for (let k = 0; k < 110; k++) { const a = R() * TAU, r = Math.sqrt(R()) * 13, s = .05 + R() * R() * .14; l.box(Math.sin(a) * r, .04, CZ + Math.cos(a) * r, s, .012, s, ['#ffffff', '#8ae8ff', '#c8a0ff'][k % 3], 'plain', 0, .785); }
        for (const [r, n] of [[4.2, 26], [9.2, 56]]) for (let k = 0; k < n; k++) { const a = k / n * TAU; if (k % 4) l.box(Math.sin(a) * r, .04, CZ + Math.cos(a) * r, TAU * r / n * .7, .012, .1, '#8a4aff', 'plain', 0, a); }
      })
    ];
    G.floors[1].visible = G.floors[2].visible = false;
    // the low lip of the floor, wide enough to cover the flat cells under its edge
    model(root, (b, l) => {
      for (let k = 0; k < 80; k++) {
        const a = k / 80 * TAU, s = Math.sin(a), c = Math.cos(a), at = r => [s * r, CZ + c * r];
        let [x, z] = at(15.35); b.box(x, -.12, z, 1.3, .7 + (k % 2) * .08, 2.2, k % 2 ? STONE_L : STONE, 'brick', 0, a);
        [x, z] = at(14.35); b.box(x, .13, z, 1.15, .14, .24, k % 5 ? GOLD_D : GOLD, 'metal', 0, a);
        [x, z] = at(16.45); b.box(x, -.95, z, 1.34, 1.1, .5, '#241620', 'stone', 0, a);
        if (k % 8 === 4) { [x, z] = at(16.5); b.box(x, -2.6, z, .9, 2.6, .7, '#2a1a26', 'stone', 0, a); l.box(x + s * .37, -2, z + c * .37, .3, .5, .08, LAVA, 'plain', 0, a); }
      }
    }, { dense: .8 });
    // braziers at the rim (none straight south, where the camera sits)
    const fires = [[-2.45, 1.5], [-1.75, 1], [-.95, .8], [.95, .8], [1.75, 1], [2.45, 1.5]].map(([off, h]) => { const a = Math.PI + off; return [Math.sin(a) * 15.6, h, CZ + Math.cos(a) * 15.6]; });
    model(root, (b) => { for (const [x, h, z] of fires) { b.box(x, h / 2, z, .5, h, .5, STONE_L, 'stone'); b.box(x, h + .15, z, 1.2, .3, 1.2, GOLD_D, 'metal'); b.box(x, h + .42, z, 1.5, .24, 1.5, GOLD, 'metal'); b.box(x, .2, z, 1.1, .4, 1.1, STONE, 'stone'); } });
    G.fires = fires;
    G.flames = stamp(b => { b.box(0, 0, 0, 1, 1, 1, '#ffffff'); }, 36, root, true);
    // what is left of the long table, on two ledges of rock at the sides
    model(root, (b, l) => {
      for (const s of [-1, 1]) {
        const x = s * 23;
        b.box(x, -7, -2, 8, 9, 20, '#241620', 'stone'); b.box(x, -2.3, -2, 9, .7, 21, STONE, 'stone');
        for (const z of [-9, -2, 5]) for (const dx of [-1.6, 1.6]) b.box(x + dx, -1.1, z, .5, 1.8, .5, '#4a2418', 'wood');
        b.box(x, 0, -2, 4.4, .4, 17, '#6a3420', 'wood', 0, s * .05); b.box(x, .24, -2, 2.2, .1, 16.6, CRIMSON, 'cloth', 0, s * .05); b.box(x, .3, -2, 1.9, .02, 16.4, '#a82848', 'cloth', 0, s * .05);
        for (let k = 0; k < 5; k++) { const z = -9 + k * 3.4; b.box(x + s * .4, .38, z, 1.3, .12, 1.3, '#e8e0f0', 'bone'); b.box(x + s * .4, .46, z, .8, .06, .8, '#cfc4dc', 'bone'); b.box(x - s * 1.4, .7, z + 1.1, .36, .7, .36, GOLD, 'metal'); }
        for (const z of [-8, 3]) { b.box(x - s * .9, 1.2, z, .26, 1.8, .26, GOLD, 'metal'); b.box(x - s * .9, 1.9, z, 1.7, .18, .18, GOLD, 'metal'); for (const d of [-.75, 0, .75]) { b.box(x - s * .9 + d, 2.25, z, .2, .6, .2, '#f4ead4', 'cloth'); l.box(x - s * .9 + d, 2.72, z, .18, .32, .18, '#ffb02e'); } }
      }
    }, { dense: .7 });
    // heaps of coin all round the edges
    G.heaps = stamp(b => { b.box(0, 0, 0, 1, .28, 1, '#ffffff', 'metal'); b.box(0, .02, 0, .7, .34, .7, '#ffffff', 'metal', 0, .785); }, 150);
    const R = seeded(91), d = new THREE.Object3D(), col = new THREE.Color();
    for (let k = 0; k < 150; k++) {
      const s = k % 2 ? 1 : -1, heap = k % 6, cx = s * (19.6 + (heap % 3) * 2.6), cz = -10 + (heap >> 1) * 7.5, rr = R() * 2.2, a = R() * TAU;
      d.position.set(cx + Math.sin(a) * rr, -1.8 + (2.2 - rr) * R() * .7, cz + Math.cos(a) * rr); d.rotation.set(R() - .5, R() * 3, R() - .5); d.scale.setScalar(.5 + R() * .45); d.updateMatrix();
      G.heaps.setMatrixAt(k, d.matrix); G.heaps.setColorAt(k, col.set([GOLD, '#e8a020', GOLD_L][k % 3]));
    }
    G.heaps.count = 150;
  }

  function buildCrater() {
    const root = G.root;
    const tex = paintTex(64, lavaPaint, 17); tex.repeat.set(9, 9);
    G.lavaMat = own(new THREE.MeshBasicMaterial({ map: tex }));
    mesh(root, G.geo.lake, G.lavaMat, 0, -11, -10).rotation.x = -Math.PI / 2;
    G.lavaTex = tex;
    const fall = paintTex(64, lavaPaint, 23); fall.repeat.set(1, 4);
    G.fallMat = own(new THREE.MeshBasicMaterial({ map: fall }));
    G.fallTex = fall;
    const fallPos = [], fallUv = [];                 // all the falls in one mesh
    for (const [x, z, w] of [[-25, -55, 8], [22, -56, 9], [-9, -61, 6], [8, -62, 5], [-52, -30, 4], [50, -36, 5]]) {
      const ry = Math.atan2(-x, -z - 6), cx = Math.cos(ry) * w / 2, cz = -Math.sin(ry) * w / 2;
      for (const [sx, y, u, v] of [[-1, -12, 0, 0], [1, -12, 1, 0], [1, 16, 1, 1], [-1, -12, 0, 0], [1, 16, 1, 1], [-1, 16, 0, 1]]) { fallPos.push(x + cx * sx, y, z + cz * sx); fallUv.push(u, v); }
    }
    const falls = new THREE.BufferGeometry(); falls.setAttribute('position', new THREE.Float32BufferAttribute(fallPos, 3)); falls.setAttribute('uv', new THREE.Float32BufferAttribute(fallUv, 2));
    mesh(root, falls, G.fallMat);
    mesh(root, G.geo.disc, soft('#ff7a24', .24), 0, 5, BZ - 17).scale.set(24, 17, 1);
    // the crater wall: broken teeth of black rock, with the falls pouring out of notches in them
    model(root, (b, l) => {
      const R = seeded(31);
      for (let k = 0; k < 64; k++) {
        const a = k / 64 * TAU, south = Math.cos(a) > .55, r = 62 + R() * 9, w = 7 + R() * 5, h = (south ? 4 : 13) + R() * (south ? 5 : 15);
        const x = Math.sin(a) * r, z = -8 + Math.cos(a) * r;
        b.box(x, -12 + h / 2, z, w, h, w * .8, k % 3 ? '#3a222a' : '#4a2c30', 'stone', 0, a + R() * .3);
        b.box(x * .985, -12 + h + 1, z - Math.cos(a), w * .55, 2 + R() * 3, w * .5, '#2e1a22', 'stone', 0, a);
        if (k % 4 === 0) l.box(x * .93, -10.4, z * .93, w * .6, 1, .8, '#ff6a1a', 'plain', 0, a);
      }
      for (const [x, z, w] of [[-25, -56.5, 8], [22, -57.5, 9], [-9, -62.5, 6], [8, -63.5, 5], [-53.4, -30.8, 4], [51.4, -37, 5]]) { const ry = Math.atan2(-x, -z - 6); b.box(x, 17, z, w + 3, 2.4, 3, '#1a0c18', 'stone', 0, ry); for (const s of [-1, 1]) b.box(x + Math.cos(ry) * s * (w / 2 + 1), 3, z - Math.sin(ry) * s * (w / 2 + 1), 2.2, 30, 2.6, '#22121e', 'stone', 0, ry); }
      // rocks adrift in the lava
      for (let k = 0; k < 26; k++) { const a = R() * TAU, r = 22 + R() * 24, x = Math.sin(a) * r, z = -8 + Math.cos(a) * r; if (Math.abs(x) < 19 && z < -10) continue; b.box(x, -10.8, z, 2 + R() * 3, 1 + R(), 2 + R() * 3, '#2a1420', 'stone', 0, R() * 3); }
    }, { dense: .25 });
    // his throne, towering behind him
    model(root, (b, l) => {
      for (const s of [-1, 1]) { b.box(s * 15.5, 4, 0, 3, 32, 2.6, '#2c1c2c', 'stone'); for (const y of [-4, 6, 16]) b.box(s * 15.5, y, 0, 3.6, .9, 3.2, GOLD_D, 'metal'); ball(b, s * 15.5, 21.4, 0, 1.8, GOLD, 'metal'); b.box(s * 15.5, 23.8, 0, .7, 1.8, .7, GOLD, 'metal'); l.box(s * 15.5, 11, 1.34, 1, 2.4, .1, '#7a2ab0'); }
      for (let x = -11; x <= 11; x += 5.5) b.box(x, 5, -.8, 3, 28, 1, '#301a30', 'wood');
      b.box(0, 19.4, -.5, 29, 2.4, 1.6, '#3c2438', 'stone'); b.box(0, 17.9, -.2, 29, .6, 1.5, GOLD_D, 'metal'); b.box(0, 21.4, -.5, 18, 1.8, 1.5, '#2c1c2c', 'stone'); b.box(0, 23, -.5, 9, 1.6, 1.4, '#3c2438', 'stone'); l.box(0, 23, .25, 1.3, 1.3, .1, '#ff3a7a', 'plain', 0, 0, .785);
    }, { x: 0, y: 0, z: BZ - 13, dense: .4 });
    // banks of ash in the sky
    G.ash = stamp(b => { b.box(0, 0, 0, 1, .3, .6, '#ffffff'); b.box(-.25, .2, 0, .5, .3, .45, '#ffffff'); b.box(.2, .14, .1, .55, .24, .5, '#ffffff'); }, 16, root, true);
    const R = seeded(44), col = new THREE.Color();
    G.ashAt = Array.from({ length: 16 }, (_, k) => { G.ash.setColorAt(k, col.set(['#4a2c3a', '#5a3844', '#8a4c46'][k % 3])); return { x: -70 + R() * 140, y: 20 + R() * 24, z: -66 - R() * 12, s: 10 + R() * 18, v: .3 + R() * .6 }; });
    G.ash.count = 16;
  }

  /* ---------- Mordax: a robe of night, a hood with nothing in it but two gold eyes ---------- */
  function robeTier(b, l, R, rx, rz, y0, y1, n, stars = 0) {
    const h = y1 - y0, mid = (y0 + y1) / 2, wide = TAU * Math.max(rx, rz) / n * 1.18;
    b.box(0, mid, 0, rx * 1.42, h, rz * 1.42, NIGHT_D, 'cloth');
    b.box(0, y1 - .12, 0, rx * 1.75, .3, rz * 1.1, NIGHT, 'cloth'); b.box(0, y1 - .12, 0, rx * 1.1, .3, rz * 1.75, NIGHT, 'cloth');
    for (let k = 0; k < n; k++) {
      const a = k / n * TAU, fold = k % 2, x = Math.sin(a) * rx, z = Math.cos(a) * rz, ry = Math.atan2(x / (rx * rx), z / (rz * rz)), out = fold ? .34 : 0;
      const px = x + Math.sin(ry) * (out - .4), pz = z + Math.cos(ry) * (out - .4), front = Math.cos(a) > -.35;
      b.box(px, mid - (fold ? .1 : 0), pz, wide, h, 1, fold ? NIGHT_L : NIGHT, 'cloth', 0, ry);
      // a ragged hem hanging over the tier below
      const hang = .5 + R() * 1.5; b.box(px + Math.sin(ry) * .14, y0 - hang / 2 + .1, pz + Math.cos(ry) * .14, wide * (.35 + R() * .4), hang, .7, fold ? NIGHT : NIGHT_D, 'cloth', 0, ry);
      if (!front) continue;
      b.box(x + Math.sin(ry) * (out + .14), y0 + .22, z + Math.cos(ry) * (out + .14), wide * .82, .2, .1, fold ? GOLD : GOLD_D, 'metal', 0, ry);
      for (let q = 0; q < stars; q++) { const u = (R() - .5) * wide * .7, v = y0 + .6 + R() * (h - .9), s = .09 + R() * R() * .2; l.box(x + Math.sin(ry) * (out + .14) + Math.cos(ry) * u, v, z + Math.cos(ry) * (out + .14) - Math.sin(ry) * u, s, s, .06, ['#c8a0ff', '#ffffff', '#ffd23d', '#8a5aff'][R() * 4 | 0], 'plain', 0, ry, .785); }
    }
  }
  function buildMordax() {
    const mx = G.mx = group(G.root, 0, 0, BZ), R = seeded(63);
    model(mx, (b, l) => {
      robeTier(b, l, R, 11.4, 7.4, -13, -7.6, 30, 2);
      robeTier(b, l, R, 9.8, 6.4, -7.6, -3.2, 28, 3);
      robeTier(b, l, R, 8.3, 5.5, -3.2, .4, 26, 3);
      robeTier(b, l, R, 7, 4.6, .4, 3, 24, 2);
      // shoulders, and the pauldrons over them
      b.box(0, 3.4, 0, 14.6, 1.8, 6.4, NIGHT, 'cloth'); b.box(0, 4.45, -.3, 12, .8, 5.4, NIGHT_L, 'cloth');
      for (const s of [-1, 1]) {
        b.box(s * 7.9, 3.7, .2, 4.6, 1.7, 5.6, '#3a1c5c', 'scale', 0, 0, -s * .16); b.box(s * 8.5, 4.75, .2, 3.6, .8, 4.6, '#4a2470', 'scale', 0, 0, -s * .2); b.box(s * 8.8, 5.45, .2, 2.4, .6, 3.4, '#3a1c5c', 'scale', 0, 0, -s * .24);
        b.box(s * 8, 2.9, 3.05, 4.7, .4, .3, GOLD, 'metal', 0, 0, -s * .16); b.box(s * 8.6, 4.4, 2.55, 3.6, .3, .3, GOLD_D, 'metal', 0, 0, -s * .2);
        for (let k = 0; k < 3; k++) b.box(s * (7.4 + k * 1.25), 6 - k * .1 + k * .2, -.4, .7, 2.4 - k * .4, .7, GOLD, 'metal', 0, 0, -s * (.25 + k * .2));
        l.box(s * 8.1, 3.8, 3.06, 1, 1, .2, '#ff3a7a', 'plain', 0, 0, .785);
      }
      // the chain of office, hung with place cards he has taken
      for (let k = -8; k <= 8; k++) { const x = k * .68, y = 3.2 - (64 - k * k) * .032; b.box(x, y, 4.75 + (64 - k * k) * .006, .5, .36, .24, k % 2 ? GOLD : GOLD_D, 'metal', 0, 0, k * .08); if (k % 4 === 0) { b.box(x, y - .66, 4.9 + (64 - k * k) * .006, .95, .7, .12, '#f4ead4', 'cloth'); b.box(x, y - .66, 4.98 + (64 - k * k) * .006, .6, .1, .04, CRIMSON); } }
      ball(b, 0, .2, 5.35, .85, GOLD, 'metal'); l.box(0, .2, 6.2, .85, .85, .16, '#c8a0ff', 'plain', 0, 0, .785); l.box(0, .2, 6.32, .36, .36, .06, '#ffffff', 'plain', 0, 0, .785);
    }, { dense: .6 });
    // the hood: a deep hollow, solid black inside, edged in gold
    G.hood = model(mx, (b, l) => {
      b.box(0, 7.4, -2.6, 9, 6.6, 2.4, NIGHT, 'cloth'); b.box(0, 7.6, -3.9, 7, 5.4, 1, NIGHT_D, 'cloth');
      for (const s of [-1, 1]) { b.box(s * 4.5, 7.2, -.2, 1.5, 6.6, 5.6, NIGHT_L, 'cloth'); b.box(s * 5.3, 6.6, -.7, .9, 5, 4.4, NIGHT, 'cloth'); b.box(s * 4.1, 10.1, -.2, 1.5, 1.2, 5.8, NIGHT_L, 'cloth', 0, 0, s * .7); b.box(s * 3.65, 7.1, 2.85, .34, 5.4, .34, GOLD_D, 'metal'); b.box(s * 3.2, 9.95, 2.85, 1.3, .34, .34, GOLD_D, 'metal', 0, 0, -s * .62); }
      b.box(0, 10.45, -.3, 7.6, 1.2, 5.6, NIGHT_L, 'cloth'); b.box(0, 11.3, -.9, 5, .9, 4, NIGHT, 'cloth'); b.box(0, 11.9, -1.6, 2.6, .7, 2.6, NIGHT_D, 'cloth');
      b.box(0, 10.3, 2.85, 5.4, .34, .34, GOLD_D, 'metal'); b.box(0, 4.45, 2.3, 7.4, .9, 1.6, NIGHT, 'cloth'); b.box(0, 4.75, 3.15, 5.6, .3, .2, GOLD_D, 'metal');
      l.box(0, 7.4, .9, 7.8, 5.5, 2.8, VOID);
      // a few far stars inside the dark of him
      const R2 = seeded(8); for (let k = 0; k < 14; k++) { const x = (R2() - .5) * 6.4, y = 5.2 + R2() * 4.4; if (Math.abs(y - 7.5) < 1) continue; l.box(x, y, 2.33, .08, .08, .03, k % 2 ? '#5a3a8a' : '#8a70b0', 'plain', 0, 0, .785); }
      // the high collar, a fan of violet blades
      for (let k = -5; k <= 5; k++) { const h = 7.6 - Math.abs(k) * .72; b.box(k * 1.5, 4 + h / 2, -3.9 - Math.abs(k) * .1, .95, h, .5, k % 2 ? '#3a1c5c' : '#542a80', 'cloth', 0, 0, -k * .11); b.box(k * 1.5 + k * h * .056, 4.1 + h, -3.9 - Math.abs(k) * .1, .5, .6, .4, GOLD, 'metal', 0, 0, .785); }
    }, { dense: .7 });
    // two gold eyes, violet when his hands reach into the Hollow
    G.eyes = [-1, 1].map(s => {
      const eye = group(mx, s * 1.85, 7.55, 2.55);
      const gold = model(eye, (b, l) => { l.box(0, 0, 0, 2.3, .9, .18, EYE); l.box(s * .25, .55, -.03, 1.5, .3, .14, '#ffa81e'); l.box(-s * .25, -.55, -.03, 1.5, .26, .14, '#ffa81e'); l.box(0, .05, .08, 1.5, .46, .08, '#fff6c8'); });
      const violet = model(eye, (b, l) => { l.box(0, 0, 0, 2.3, .9, .18, VIOLET); l.box(s * .25, .55, -.03, 1.5, .3, .14, '#7a3ad8'); l.box(-s * .25, -.55, -.03, 1.5, .26, .14, '#7a3ad8'); l.box(0, .05, .08, 1.5, .46, .08, '#f4e4ff'); });
      violet.visible = false;
      const pupil = model(eye, (b, l) => { l.box(0, 0, .16, .34, .82, .08, '#2a0a20'); l.box(.18, .2, .22, .16, .16, .04, '#ffffff'); });
      return { s, eye, gold, violet, pupil };
    });
    G.glare = mesh(mx, G.geo.plane, soft('#ffb020', .2), 0, 7.55, 2.45); G.glare.scale.set(8.4, 2.6, 1);
    buildCrown(); buildHands(); buildChairs();
    G.rays = group(G.root); G.rayMat = soft('#fff0b0', .5);
    for (let k = 0; k < 14; k++) { const a = group(G.rays), m = mesh(a, G.geo.unit, G.rayMat, 0, 0, 13); m.scale.set(k % 3 ? .3 : .8, k % 3 ? .3 : .8, 24); a.rotation.set((k * 2.4) % TAU, k * 1.13, 0, 'YXZ'); }
    G.rays.visible = false;
  }

  /* ---------- the crown, wider than the crater ---------- */
  const CR = 12.4;
  function buildCrown() {
    G.crown = group(G.root, 0, 10.4, BZ);
    model(G.crown, (b, l) => {
      const n = 40, w = TAU * CR / n * 1.08;
      for (let k = 0; k < n; k++) {
        const a = k / n * TAU, s = Math.sin(a), c = Math.cos(a), at = (r, y, bw, h, d, col, kind = 'metal', glow = false, rz = 0) => (glow ? l : b).box(s * r, y, c * r, bw, h, d, col, kind, 0, a, rz);
        at(CR, 0, w, 1.45, .75, k % 2 ? GOLD : '#eeb632');
        at(CR, -.92, w, .42, 1.05, GOLD_D); at(CR, .9, w, .34, 1, GOLD_D);
        at(CR - .12, -.6, w * .98, .2, .85, '#6a4208');
        if (k % 2 === 0) at(CR + .42, 0, .55, .55, .14, k % 4 ? '#c8a0ff' : '#ff6a9a', 'plain', true, .785);
        else { at(CR + .42, .22, .22, .22, .1, GOLD_L); at(CR + .42, -.3, .22, .22, .1, GOLD_L); }
        at(CR, 1.3, w * .3, .5, .45, k % 2 ? GOLD : GOLD_L);
      }
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * TAU, s = Math.sin(a), c = Math.cos(a), tall = k % 2 === 0, h = tall ? 1 : .6;
        const at = (y, bw, bh, d, col, da = 0, rz = 0) => b.box(Math.sin(a + da) * CR, y, Math.cos(a + da) * CR, bw, bh, d, col, 'metal', 0, a + da, rz);
        at(1.75, 2, 1.4, .7, GOLD); at(1.75 + 1.1 * h + .1, 1.35, 1.6 * h, .6, GOLD); at(1.9 + 2.5 * h, .75, 1.6 * h, .5, GOLD_L); at(2 + 3.5 * h, .34, 1 * h, .34, GOLD_L);
        for (const e of [-1, 1]) { at(1.9, .5, 1.5 * h, .45, GOLD_D, e * .085, -e * .5); at(1.3, .9, .5, .5, GOLD_D, e * .13); }
        l.box(s * (CR + .4), 1.7, c * (CR + .4), .6, .9, .1, '#7a2ab0', 'plain', 0, a);
      }
    }, { dense: .8 });
    G.jewels = stamp(b => { b.box(0, 0, 0, .75, 1.05, .75, '#ffffff', 'plain', 0, .785); b.box(0, 0, 0, 1.05, .6, .6, '#ffffff', 'plain', 0, 0); b.box(0, 0, 0, .5, .7, 1.05, '#ffffff'); }, 12, G.crown, true);
    const d = new THREE.Object3D(), col = new THREE.Color();
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, h = k % 2 === 0 ? 1 : .6; d.position.set(Math.sin(a) * CR, 2.5 + 3.9 * h, Math.cos(a) * CR); d.updateMatrix(); G.jewels.setMatrixAt(k, d.matrix); G.jewels.setColorAt(k, col.set('#7a3ab0')); }
    G.jewels.count = 12;
    // the crown jewel, on a long chain from the front of the crown
    G.pendant = group(G.root);
    G.gem = model(G.pendant, (b, l) => {
      b.box(0, 1.25, 0, .5, .5, .5, GOLD_D, 'metal'); b.box(0, .95, 0, 1.3, .3, .9, GOLD, 'metal'); b.box(0, -.95, 0, .9, .26, .7, GOLD, 'metal');
      for (const s of [-1, 1]) { b.box(s * .88, 0, 0, .26, 1.7, .6, GOLD, 'metal'); b.box(s * .66, .7, 0, .4, .4, .66, GOLD_D, 'metal', 0, 0, .785); b.box(s * .66, -.7, 0, .4, .4, .66, GOLD_D, 'metal', 0, 0, .785); }
      l.box(0, 0, 0, 1.45, 1.45, .7, '#ff2a6a'); l.box(0, 0, 0, 1.05, 1.05, 1.02, '#ff5a8a', 'plain', 0, 0, .785); l.box(-.26, .28, .55, .4, .4, .04, '#ffd0e0', 'plain', 0, 0, .785); l.box(.2, -.2, .53, .16, .16, .03, '#ffffff');
    });
  }

  /* ---------- the ringed gauntlets ---------- */
  function buildHands() {
    G.hands = [-1, 1].map(s => {
      const sleeve = (b, w, trim) => {
        b.box(0, 0, .5, w, w, 1, NIGHT, 'cloth'); b.box(0, w * .28, .5, w * .66, w * .5, 1.002, NIGHT_L, 'cloth');
        for (const z of trim) { b.box(0, 0, z, w * 1.14, w * 1.14, .045, GOLD_D, 'metal'); }
      };
      const upper = model(G.root, b => sleeve(b, 3.5, [.5])), fore = model(G.root, b => sleeve(b, 2.8, [.55, .9, .97]));
      const elbow = model(G.root, b => { ball(b, 0, 0, 0, 1.9, NIGHT_L, 'cloth'); b.box(0, 1.7, 0, .7, 1.2, .7, GOLD, 'metal'); b.box(0, 2.5, 0, .36, .5, .36, GOLD_L, 'metal'); });
      const hand = group(G.root); hand.rotation.order = 'YXZ';
      model(hand, (b, l) => {
        b.box(0, 0, 0, 4.3, 1.5, 3.4, '#5a4464', 'metal'); b.box(0, .55, -.1, 3.7, .9, 2.8, '#6e5478', 'metal'); b.box(0, 1.05, -.45, 2.4, .34, 1.7, GOLD_D, 'metal'); b.box(0, 1.26, -.45, 1.7, .2, 1.2, GOLD, 'metal');
        l.box(0, 1.4, -.45, .75, .22, .75, '#ff3a7a', 'plain', 0, .785);
        b.box(0, 0, -1.95, 3.6, 2.2, .7, GOLD, 'metal'); b.box(0, 0, -2.45, 4, 2.6, .34, GOLD_D, 'metal'); b.box(0, 0, -2.75, 3.3, 2, .34, NIGHT_L, 'cloth'); for (const x of [-1.2, 0, 1.2]) l.box(x, 1.14, -1.95, .45, .12, .45, VIOLET, 'plain', 0, .785);
        for (let k = 0; k < 4; k++) b.box((k - 1.5) * 1.06, .7, 1.62, .84, .6, .55, '#7a5e86', 'metal');
        b.box(-s * 2.5, -.1, .2, 1.2, 1.2, 2, '#5a4464', 'metal', 0, -s * .55); b.box(-s * 3.15, -.2, 1.5, .9, .9, 1.4, '#6e5478', 'metal', 0, -s * .45); b.box(-s * 3.45, -.3, 2.45, .5, .5, .9, '#1a0830', 'bone', 0, -s * .3);
        b.box(-s * 2.95, -.15, 1.05, 1.15, 1.15, .42, GOLD, 'metal', 0, -s * .5);
      });
      const fingers = [0, 1, 2, 3].map(k => {
        const g = group(hand, (k - 1.5) * 1.06, .1, 1.7);
        const len = k === 0 || k === 3 ? .88 : 1;
        model(g, (b, l) => {
          b.box(0, 0, .7 * len, .86, .95, 1.5 * len, '#5a4464', 'metal'); b.box(0, .06, 1.5 * len, .96, 1.05, .34, '#7a5e86', 'metal');
          b.box(0, -.2, 2.15 * len, .76, .8, 1.1 * len, '#6e5478', 'metal', .3); b.box(0, -.55, 2.9 * len, .46, .5, .9 * len, '#1a0830', 'bone', .6);
          if (k % 2 === (s > 0 ? 0 : 1) || k === 1) { b.box(0, 0, .62 * len, 1.06, 1.18, .46, k === 1 ? GOLD : GOLD_L, 'metal'); b.box(0, .66, .62 * len, .42, .2, .42, ['#ff3a7a', '#5ad8ff', '#8aff7a', '#ffd23d'][(k + (s > 0 ? 2 : 0)) % 4], 'plain', 0, .785); }
        });
        return g;
      });
      return { s, upper, fore, elbow, hand, fingers, at: null };
    });
    // the void scythe he swings: a long haft and a crescent with a shining edge
    G.scythe = model(G.root, (b, l) => {
      b.box(0, 0, -1, .55, .55, 13, '#2a1438', 'wood'); for (const z of [-7, -3, 2, 5]) b.box(0, 0, z, .8, .8, .4, GOLD_D, 'metal');
      for (let k = 0; k < 11; k++) { const u = k / 10, x = u * 8.4, z = 5.4 - u * u * 4.6, w = 2 - u * 1.65; b.box(x, 0, z, 1.05, .3, w, '#3a1c5c', 'metal', 0, u * 1.0); l.box(x + .08 + u * .3, .02, z + w * .52, 1.05, .34, .24, k % 2 ? '#c8a0ff' : '#f4e4ff', 'plain', 0, u * 1.0); }
      ball(b, 0, 0, 5.6, .8, GOLD, 'metal'); l.box(0, .8, 5.6, .5, .3, .5, '#ff3a7a', 'plain', 0, .785);
    });
    G.scythe.visible = false;
  }

  /* ---------- the stolen chairs, and the chains that hold them ---------- */
  function buildChairs() {
    G.chairBody = stamp(b => {
      b.box(0, 0, 0, 1.3, .2, 1.2, '#f0e8e0', 'wood'); b.box(0, .14, .05, 1.05, .12, .95, '#ffffff', 'cloth');
      for (const s of [-1, 1]) { b.box(s * .56, .95, -.52, .18, 1.75, .18, '#d8d0c8', 'wood'); b.box(s * .56, 1.9, -.52, .28, .22, .28, '#ffffff', 'wood'); }
      b.box(0, 1.62, -.52, 1.1, .34, .14, '#f0e8e0', 'wood'); b.box(0, .7, -.52, 1.1, .14, .1, '#d8d0c8', 'wood');
      for (const x of [-.26, 0, .26]) b.box(x, 1.15, -.52, .13, .75, .08, '#c8c0b8', 'wood');
    }, NCHAIR);
    G.chairLeg = stamp(b => { b.box(0, -.45, 0, .18, .92, .18, '#d8d0c8', 'wood'); b.box(0, -.93, .03, .24, .14, .28, '#a89c94', 'wood'); }, NCHAIR * 4);
    const col = new THREE.Color();
    for (let k = 0; k < NCHAIR; k++) { G.chairBody.setColorAt(k, col.set(CHAIRS[k % CHAIRS.length])); for (let q = 0; q < 4; q++) G.chairLeg.setColorAt(k * 4 + q, col); }
    G.chairBody.count = NCHAIR; G.chairLeg.count = NCHAIR * 4;
    G.links = stamp(b => { b.box(0, 0, 0, .34, .5, .14, '#ffffff', 'metal'); b.box(0, 0, 0, .12, .36, .28, '#c8c8c8', 'metal'); }, 230);
  }

  /* ---------- the hoard: the flood, its dunes, and the coins lying on them ---------- */
  const NR = 30, NS = 76, EDGE = 14.3;
  function buildTide() {
    const verts = (NR + 1) * NS + NS, pos = new Float32Array(verts * 3), nor = new Float32Array(verts * 3), col = new Float32Array(verts * 3), uv = new Float32Array(verts * 2), idx = [];
    const R = seeded(71), grain = new Float32Array(verts);
    for (let i = 0; i <= NR; i++) for (let j = 0; j < NS; j++) {
      const k = i * NS + j, r = i / NR * EDGE, a = j / NS * TAU, x = Math.sin(a) * r, z = CZ + Math.cos(a) * r;
      pos[k * 3] = x; pos[k * 3 + 2] = z; nor[k * 3 + 1] = 1; uv[k * 2] = x / 5; uv[k * 2 + 1] = z / 5; grain[k] = .86 + R() * .24;
      if (i < NR) { const n = i * NS + (j + 1) % NS, up = k + NS, un = n + NS; idx.push(k, up, un, k, un, n); }
    }
    for (let j = 0; j < NS; j++) {              // a skirt round the edge, so the flood has no gap under it
      const top = NR * NS + j, k = (NR + 1) * NS + j, n = (j + 1) % NS, a = j / NS * TAU;
      pos[k * 3] = pos[top * 3]; pos[k * 3 + 1] = -.2; pos[k * 3 + 2] = pos[top * 3 + 2]; nor[k * 3] = Math.sin(a); nor[k * 3 + 2] = Math.cos(a); uv[k * 2] = j / 4; uv[k * 2 + 1] = 0; grain[k] = .6;
      idx.push(top, k, (NR + 1) * NS + n, top, (NR + 1) * NS + n, NR * NS + n);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mat = own(new THREE.MeshLambertMaterial({ vertexColors: true, map: paintTex(64, coinPaint, 5), side: THREE.DoubleSide }));
    const tide = G.tide = mesh(G.root, geo, mat); tide.frustumCulled = false; tide.receiveShadow = true; tide.visible = false;
    G.grain = grain;
    G.coins = stamp(b => { b.box(0, 0, 0, .34, .08, .34, '#ffffff', 'metal'); b.box(0, 0, 0, .26, .09, .26, '#ffffff', 'metal', 0, .785); }, 150);
    const col2 = new THREE.Color();
    G.coinAt = Array.from({ length: 150 }, (_, k) => { const a = R() * TAU, r = Math.sqrt(R()) * 13.6; G.coins.setColorAt(k, col2.set([GOLD, GOLD_L, '#c8881c', '#ffe9a0'][k % 4])); return { x: Math.sin(a) * r, z: CZ + Math.cos(a) * r, tx: (R() - .5) * .8, tz: (R() - .5) * .8, ry: R() * 3 }; });
  }
  const LOW = [.56, .36, .05], MID = [.98, .68, .12], HIGH = [1.18, .94, .38];
  function shapeTide(f) {
    const geo = G.tide.geometry, pos = geo.attributes.position.array, nor = geo.attributes.normal.array, col = geo.attributes.color.array;
    const centres = [0, 1, 2].map(k => duneAt(k, S.pt));
    for (let k = 0; k < (NR + 1) * NS; k++) {
      const x = pos[k * 3], z = pos[k * 3 + 2];
      let h = 0, gx = 0, gz = 0;
      for (let n = 0; n < 3; n++) {
        const dx = x - centres[n][0], dz = z - centres[n][1], d2 = dx * dx + dz * dz;
        if (d2 >= DUNE_R * DUNE_R) continue;
        const d = Math.sqrt(d2), v = DUNE_H[n] * .5 * (1 + Math.cos(Math.PI * d / DUNE_R));
        if (v > h) { h = v; const slope = d > .01 ? -DUNE_H[n] * .5 * Math.PI / DUNE_R * Math.sin(Math.PI * d / DUNE_R) / d : 0; gx = slope * dx; gz = slope * dz; }
      }
      const ripple = Math.sin(x * 2.2 + z * 1.1) * .03;
      pos[k * 3 + 1] = f * (BASE + h) + ripple * f - (1 - f) * .05;
      const len = 1 / Math.hypot(gx * f, 1, gz * f); nor[k * 3] = -gx * f * len; nor[k * 3 + 1] = len; nor[k * 3 + 2] = -gz * f * len;
      // darker in the troughs, bright on the crests; a tall dune (cover) wears a pale cap
      const u = clamp(h / 2.5, 0, 1), a = u < .5 ? LOW : MID, b = u < .5 ? MID : HIGH, t = u < .5 ? u * 2 : (u - .5) * 2, g = G.grain[k] * (h > 1.6 && h < 1.8 ? 1.3 : 1);
      col[k * 3] = (a[0] + (b[0] - a[0]) * t) * g; col[k * 3 + 1] = (a[1] + (b[1] - a[1]) * t) * g; col[k * 3 + 2] = (a[2] + (b[2] - a[2]) * t) * g;
    }
    for (let j = 0; j < NS; j++) { const top = NR * NS + j, k = (NR + 1) * NS + j; col[k * 3] = .42; col[k * 3 + 1] = .26; col[k * 3 + 2] = .04; col[top * 3] = .8; col[top * 3 + 1] = .52; col[top * 3 + 2] = .08; }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = geo.attributes.color.needsUpdate = true;
    const d = G.dummy;
    G.coinAt.forEach((c, k) => { d.position.set(c.x, f * (BASE + duneH(c.x, c.z, S.pt)) + .02, c.z); d.rotation.set(c.tx, c.ry, c.tz); d.scale.setScalar(1); d.updateMatrix(); G.coins.setMatrixAt(k, d.matrix); });
    G.coins.count = 150; G.coins.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < 40; k++) {                  // glints winking on the gold
      const c = G.coinAt[(k * 7) % 150], on = Math.sin(L.clock * 3 + k * 2.3) - .72;
      if (on > 0) { const y = f * (BASE + duneH(c.x + .3, c.z, S.pt)) + .14, z = on * 1.5; dot(G.edge, c.x + .3, y, c.z, z, .05, z * .22, '#fff8d0'); dot(G.edge, c.x + .3, y + .002, c.z, z * .22, .05, z, '#fff8d0'); }
    }
  }

  /* ---------- telegraphs, the golden marker and the little king ---------- */
  function buildProps() {
    // telegraphs: little pixel squares that lie on whatever the floor is doing
    const pool = (n, mat) => { const m = new THREE.InstancedMesh(G.geo.unit, mat, n); m.frustumCulled = false; m.userData.noShadow = true; m.count = 0; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); G.root.add(m); return { m, n: 0, max: n }; };
    const flatMat = (opacity, order) => own(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }));
    G.fill = pool(2200, flatMat(.6)); G.edge = pool(1500, flatMat(1)); G.ghost = pool(700, flatMat(.34));
    G.blocks = pool(360, own(new THREE.MeshBasicMaterial({ color: '#ffffff' })));
    G.rifts = stamp(b => { b.box(0, 0, 0, 2.5, .03, 1.5, '#ffffff'); b.box(0, .002, 0, 1.5, .03, 2.5, '#ffffff'); b.box(0, .004, 0, 2.12, .03, 2.12, '#ffffff'); }, 8, G.root, true);
    G.worldRings = pool(4 * 28, own(new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })));
    // the great coins you ride, standing on edge (one unit across, so they can be any size): bright, to be seen
    G.wheel = stamp(b => {
      for (let k = 0; k < 4; k++) b.box(0, 0, 0, .26 + k * .004, .9, .4, '#e8a41e', 'plain', k * Math.PI / 4);
      for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; b.box(0, Math.cos(a) * .47, Math.sin(a) * .47, .34, .11, .21, k % 2 ? '#ffd23d' : '#fff2a0', 'plain', a); }
      for (const s of [-1, 1]) { b.box(s * .15, 0, 0, .03, .5, .5, '#ffc83d', 'plain', .785); b.box(s * .17, .03, 0, .03, .1, .44, '#fff6c8'); for (const z of [-.16, 0, .16]) b.box(s * .17, .14, z, .03, z ? .18 : .26, .09, '#fff6c8'); b.box(s * .17, -.14, 0, .03, .1, .44, CRIMSON); }
    }, NCOIN, G.root, true);
    G.coinMesh = stamp(b => { b.box(0, 0, 0, .66, .66, .18, '#ffd23d'); b.box(0, 0, 0, .86, .4, .14, '#e89a10'); b.box(0, 0, 0, .4, .86, .14, '#e89a10'); b.box(0, 0, 0, .28, .28, .24, '#fff6c8'); }, COINS, G.root, true);
    // the golden arrow over whatever can be hit
    const mark = G.mark = group(G.root);
    G.markArrow = group(mark);
    model(G.markArrow, (b, l) => {
      for (const [y, wd, h] of [[1.55, .6, 1.1], [.8, 1.8, .36], [.44, 1.3, .36], [.08, .8, .36], [-.27, .32, .34]]) { l.box(0, y, 0, wd, h, .44, '#ffe14d'); l.box(0, y - .05, -.06, wd + .24, h + .06, .36, '#5a2a00'); }
      l.box(-.14, 1.6, .25, .17, .8, .05, '#ffffff');
    });
    G.markRing = mesh(mark, G.geo.hoop, soft('#ffe14d', .95), 0, .2, 0); G.markRing.rotation.x = -Math.PI / 2;
    G.markFill = mesh(mark, G.geo.disc, soft('#ffc83d', .22), 0, .17, 0); G.markFill.rotation.x = -Math.PI / 2;
    mark.visible = false;
    // beams out of his eyes
    G.beams = [-1, 1].map(() => { const g = group(G.root); const a = mesh(g, G.geo.unit, soft('#ff2d6a', .75), 0, 0, .5), c = mesh(g, G.geo.unit, soft('#fff0d0', .9), 0, 0, .5); a.scale.set(.42, .42, 1); c.scale.set(.16, .16, 1.002); g.visible = false; return g; });
    // what is left of him: a very small old king
    const k = G.king = group(G.root, 0, 0, -3.5);
    model(k, (b, l) => {
      b.box(0, .36, 0, .74, .72, .52, NIGHT_L, 'cloth'); b.box(0, .14, .06, .9, .28, .7, NIGHT, 'cloth'); b.box(0, .7, .02, .82, .14, .58, '#f4ead4', 'fur'); b.box(0, .42, .28, .1, .46, .03, GOLD);
      b.box(0, 1.04, 0, .56, .5, .46, '#c8b8d8'); b.box(0, .84, .2, .44, .24, .16, '#f4f4f8', 'fur'); b.box(0, 1.05, .27, .12, .14, .1, '#b0a0c0');
      for (const s of [-1, 1]) { l.box(s * .14, 1.14, .24, .12, .08, .02, EYE); b.box(s * .14, 1.24, .25, .18, .05, .03, '#f4f4f8', 'fur', 0, 0, -s * .3); b.box(s * .44, .48, .08, .16, .4, .18, NIGHT_L, 'cloth', -.4); b.box(s * .44, .3, .22, .16, .16, .16, '#c8b8d8'); }
      b.box(0, 1.36, 0, .42, .12, .38, GOLD, 'metal'); for (const x of [-.16, 0, .16]) b.box(x, 1.5, 0, .09, .18, .09, GOLD_L, 'metal'); l.box(0, 1.36, .2, .09, .09, .03, '#ff3a7a');
    }, { cast: true });
    k.visible = false;
  }

  /* =====================================================================================================
     RUNNING THE FIGHT (host)
     ===================================================================================================== */
  const worldOf = q => q.peer === L.myPeer ? L.world : q.y > .015 && q.y < .3 || q.y > RIDE_H + .015 && q.y < RIDE_H + .3 ? 1 : 0;
  function gateHp(b) { return S.phase === 1 ? b.max * 2 / 3 : S.phase === 2 ? b.max / 3 : 1; }
  const talk = (key, who, text, color) => { if (!L.said[key]) { L.said[key] = 1; ctx.say?.(who, text, color); } };
  const NIB = '#7dff8a', HIM = VIOLET;

  /* ---------- the ride (host) ---------- */
  function rollOut() {
    const list = crew(), q = list.find(q => q.alive);
    if (!q) return false;
    const bit = S.phase === 3 ? 1 - worldOf(q) : 0;                // the first jewel of Two Tables makes you Roll
    S.coin = 1 + 16 * bit; S.ct = -WIND; S.riders = 0; L.ramAt = -9; L.trail = {}; L.ramBy = null;
    return true;
  }
  function endRide() { S.coin = 0; S.ct = 0; S.riders = 0; }
  function hostRide(b, list) {
    for (let k = 0; k < list.length && k < 4; k++) {
      const q = list[k], coin = riderCoin(k);
      if (!q.alive) { if (coin >= 0) S.riders -= (coin + 1) * 8 ** k; continue; }
      if (coin < 0) {                                              // walk into a coin and it takes you with it
        if (S.ct < OUT * .5) continue;
        for (let c = 0; c < coinCount(); c++) {
          if (taken(c)) continue;
          const at = coinAt(c, S.ct); if (Math.hypot(q.x - at.x, q.z - at.z) > 1.5 || at.up > 1.2) continue;
          S.riders += (c + 1) * 8 ** k; tone(300, 900, .2, 'square', .14); break;
        }
        continue;
      }
      // how fast this rider has really been going over the last fifth of a second
      const trail = L.trail[q.peer] ??= [];
      trail.push([L.clock, q.x, q.z]); while (trail.length > 2 && L.clock - trail[1][0] > .2) trail.shift();
      const [t0, x0, z0] = trail[0], fast = L.clock - t0 > .05 && Math.hypot(q.x - x0, q.z - z0) / (L.clock - t0) > 5.6;
      const [jx, jz] = jewelSwing(S.ct);
      if (fast && ramsOf() < need() && L.clock - L.ramAt > 1.1 && Math.hypot(q.x - jx, q.z - jz) < RAM_R && (S.phase !== 3 || worldOf(q) === bitOf())) {
        L.ramAt = L.clock;
        const rams = ramsOf() + 1, bit = S.phase === 3 ? 1 - bitOf() : 0;
        S.coin = 1 + 2 * rams + 16 * bit;
      }
    }
    if (ramsOf() >= need()) {                                      // right in the crown, a beat after the last clang
      if (L.clock - L.ramAt > .35) { endRide(); if (S.move === ID.coins) S.move = 0; S.open = .001; }
      return;
    }
    if (S.ct > LIFE) { endRide(); if (S.move === ID.coins) { S.move = 0; S.t = 0; } L.cool = .8; }          // the coins topple over
  }

  function begin(b, key, list) {
    const alive = list.filter(q => q.alive);
    if (!alive.length) return false;
    if (key === 'coins') {
      if (coinsOut() || !rollOut()) return false;
      S.seq = (S.seq + 1) % 1000; S.move = ID.coins; S.t = 0; S.hand = 0;
      return true;
    }
    S.seq = (S.seq + 1) % 1000; S.move = ID[key]; S.t = 0;
    const a = alive[S.seq % alive.length];
    const other = alive.length > 1 ? alive[(alive.indexOf(a) + 1) % alive.length] : a;
    let [ax, az] = inside(a.x, a.z, 12.4), [bx, bz] = inside(other.x, other.z, 12.4);
    if (S.phase === 3) {
      const hollow = alive.filter(q => worldOf(q) === 1).length, ember = alive.length - hollow;
      S.hand = hollow > ember ? 1 : ember > hollow ? 0 : S.seq % 2;
    } else S.hand = 0;
    if (key === 'wall') { bx = clamp(ax + (S.seq % 2 ? 1 : -1) * (2.5 + (S.seq % 3)), -8, 8); bz = 0; }
    Object.assign(S, { ax: r1(ax), az: r1(az), bx: r1(bx), bz: r1(bz) });
    return true;
  }

  function startPhase(b, n) {
    S.phase = n; S.trans = TR[n]; S.pt = 0; S.move = 0; S.t = 0; S.win = 0; S.open = 0; S.allow = 0; S.coin = 0; S.ct = 0; S.riders = 0; S.sideT = -1; S.chairs = 0;
    L.winOpen = false; L.cool = .8; L.side = SIDE[Math.min(2, n - 1)]; L.deck = []; L.deaths = 0;
    if (n === 2) soup();                            // a bowl each, before the floor goes under
  }
  function soup() { for (const q of ctx.party().slice(0, 4)) if (q.alive) ctx.drop?.(q.x, q.z, [40]); }

  function closeWindow() {
    S.open = 0; S.win = 0; L.winOpen = false; S.wc = (S.wc + 1) % 60;
    L.cool = .9; L.deck = L.deck.filter((k, n) => n || k !== 'coins');        // he hits back before he bowls again
    ctx.floatText(jewelAt()[0], 3, jewelAt()[1], 'HE SNATCHES IT BACK', '#d8b8ff'); tone(80, 320, .7, 'sawtooth', .2); ctx.shake(.4);
  }

  function hostTurn(b, dt) {
    const list = crew();
    for (const q of list) { if (L.alive[q.peer] && !q.alive) L.deaths++; L.alive[q.peer] = q.alive; }
    if (S.trans) return;
    if (S.phase === 4) return hostMarch(b, dt, list);
    if (coinsOut()) hostRide(b, list);
    // the jewel is in his own face: it falls, and it can be hit
    if (S.open >= 1 && !L.winOpen) {
      L.winOpen = true;
      S.win = 6 + .5 * (goblins() - 1) + (L.deaths >= 2 ? 1 : 0);
      S.allow = ALLOW[goblins() - 1];
      begin(b, 'grab', list);
    }
    if (L.winOpen && S.win <= 0) closeWindow();
    const gated = b.hp <= gateHp(b) + .5, slam = S.open > 0 && !L.winOpen;
    // once the coins are rolling he goes on attacking: the bowling is over, the ride is not
    if (S.move === ID.coins && S.ct > OUT + .4) { S.move = 0; S.t = 0; L.cool = .5; }
    if (S.move && S.t >= MOVES[S.move].dur()) { S.move = 0; S.t = 0; L.cool = REST[tier()] + (L.deaths >= 2 ? .2 : 0); }
    const flying = S.sideT >= 0 && S.pt - S.sideT < warnOf('L') + 3.6;
    if (gated && !L.winOpen && !slam && S.open <= 0) {
      if (!S.move && !flying) startPhase(b, S.phase + 1);
      return;
    }
    if (slam || !list.some(q => q.alive)) return;
    if (!S.move) {
      L.cool -= dt;
      if (L.cool <= 0) {
        if (L.winOpen) { if (S.win > 1.5) begin(b, 'grab', list); }
        else {
          for (let n = 0; n < 4; n++) {
            if (!L.deck.length) L.deck = [...DECKS[tier()]];
            if (begin(b, L.deck.shift(), list)) break;
          }
        }
      }
    }
    if (S.open <= 0) {                                                  // the side dish keeps you moving
      L.side -= dt;
      if (L.side <= 0) {
        const alive = list.filter(q => q.alive), q = alive[(S.seq + S.wc) % alive.length];
        S.sideT = r1(S.pt); S.sideDir = r2(clamp(Math.atan2(q.x, q.z - MOUTH_Z), -1.3, 1.3));
        L.side = SIDE[tier()] * (goblins() >= 3 ? .8 : 1);
      }
    }
  }

  function hostMarch(b, dt, list) {
    if (S.open >= 1) { S.win = 9; S.allow = 1; return; }
    for (let k = 0; k < list.length && k < 4; k++) {                    // walk into a chair to ride it
      const q = list[k]; if (!q.alive || riderChair(k) >= 0 || S.pt < TR[4] - .4) continue;
      for (let c = 0; c < NCHAIR; c++) {
        const at = marchAt(c, S.pt); if (Math.hypot(q.x - at.x, q.z - at.z) > 1.25) continue;
        if ([0, 1, 2, 3].some(s => riderChair(s) === c)) continue;
        S.chairs += (c + 1) * 32 ** k; tone(300, 900, .2, 'square', .14); break;
      }
    }
    const rider = list.find((q, k) => q.alive && k < 4 && riderChair(k) >= 0 && Math.hypot(q.x - RAM[0], q.z - RAM[1]) < 2.7);
    if (rider || S.pt > TR[4] + 9.2) { S.open = 1; S.win = 9; S.allow = 1; }      // if nobody rides, a chair does it alone
  }

  /* =====================================================================================================
     THIS DEVICE'S OWN GOBLIN
     ===================================================================================================== */
  function localGoblin(b, dt) {
    const me = ctx.me, list = crew(), slot = list.findIndex(q => q.peer === L.myPeer);
    const rolled = me.dodgeT > 0 && !(L.dodge > 0); L.dodge = me.dodgeT;
    if (me.dead > 0) { L.wasDead = true; L.sink = 0; L.still = 0; L.lifted = false; L.px = me.x; L.pz = me.z; return; }
    if (L.wasDead) { L.wasDead = false; me.shieldT = Math.max(me.shieldT ?? 0, 1.2); L.world = 0; L.px = me.x; L.pz = me.z; }
    // every Roll changes table
    if (S.phase === 3 && !S.trans) {
      if (rolled) {
        L.world ^= 1;
        ctx.flash?.(L.world ? '#6a3ad8' : '#ff5a1f'); tone(L.world ? 500 : 900, L.world ? 1100 : 250, .22, 'triangle', .14);
        ctx.floatText(me.x, me.y + 2.4, me.z, L.world ? 'HOLLOW' : 'EMBER', L.world ? '#c8a0ff' : '#ff9a4a');
      }
    } else L.world = 0;
    const chair = S.phase === 4 && slot >= 0 && slot < 4 && S.open < 1 ? riderChair(slot) : -1;
    // a marching chair is quick
    const dx = me.x - L.px, dz = me.z - L.pz, step = Math.hypot(dx, dz);
    if (chair >= 0 && step < 1.2 && !(me.dodgeT > 0)) [me.x, me.z] = inside(L.px + dx * 1.6, L.pz + dz * 1.6, RAD);
    // on a coin: it goes where it is pointed, fast; the stick turns it, a Roll is a hop
    const coin = S.phase < 4 && !S.trans ? riderCoin(slot) : -1;
    if (coin >= 0) {
      if (!L.riding) { const at = coinAt(coin, S.ct); L.riding = true; L.h = step > .002 ? Math.atan2(dx, dz) : at.face; L.v = 5; L.rx = me.x; L.rz = me.z; L.hop = 0; L.idle = 0; }
      const held = step > .002 && step < 1.2 && !(me.dodgeT > 0);
      L.idle = held ? 0 : L.idle + dt;        // a Roll alone is a hop, not steering
      // let go of the stick and the coin goes back to rolling in its ring, well short of the jewel: a ram has to be aimed
      let want = held ? Math.atan2(dx, dz) : null;
      if (L.idle > .5) { const ox = L.rx, oz = L.rz - 3.5; want = Math.atan2(ox, oz) + Math.PI / 2 + clamp((Math.hypot(ox, oz) - 6.2) * .35, -1.2, 1.2); }
      if (want !== null) { const d = want - L.h; L.h += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -TURN * dt, TURN * dt); }
      if (rolled && S.phase !== 3) L.hop = .5;            // in Two Tables the height says which table you are at
      L.hop = Math.max(0, L.hop - dt);
      L.v = Math.min(TOP, L.v + 7 * dt);
      L.rx += Math.sin(L.h) * L.v * dt; L.rz += Math.cos(L.h) * L.v * dt;
      // off the rim like a marble, and off the jewel like a bell
      const bounce = (cx, cz, r, inward) => {
        const ox = L.rx - cx, oz = L.rz - cz, d = Math.hypot(ox, oz);
        if (inward ? d <= r : d >= r || d < .01) return false;
        const nx = ox / d * (inward ? -1 : 1), nz = oz / d * (inward ? -1 : 1), hx = Math.sin(L.h), hz = Math.cos(L.h), into = hx * nx + hz * nz;
        L.rx = cx + ox / d * r; L.rz = cz + oz / d * r;
        if (into < 0) L.h = Math.atan2(hx - 2 * into * nx, hz - 2 * into * nz);
        return true;
      };
      bounce(0, CZ, RAD - .7, true);
      const [jx, jz] = jewelSwing(S.ct);
      if (S.ct > 0 && (S.phase !== 3 || L.world === bitOf()) && bounce(jx, jz, RAM_R - .35, false)) { L.v = 7; ctx.shake(.3); }
      me.x = L.rx; me.z = L.rz; me.kx = 0; me.kz = 0; me.face = L.h;
      me.y = surf(me.x, me.z) + RIDE_H + Math.sin((1 - L.hop / .5) * Math.PI) * (L.hop > 0 ? 1.3 : 0) + (S.phase === 3 && L.world ? .03 : 0); me.vy = 18 * dt;
      L.px = me.x; L.pz = me.z; L.lifted = true; L.still = 0; L.sink = 0; L.buried = false;
      return;
    }
    if (L.riding) { L.riding = false; me.y = surf(me.x, me.z); me.vy = 0; }
    // the gold: stand still and it has you
    const f = flood(), calm = S.trans || S.win > 0 || S.open > 0 || b.intro > 0;
    if (L.buried) {
      if (rolled || S.phase !== 2 || S.trans) { L.buried = false; L.sink = 0; L.still = 0; }
      else {
        me.x = L.px; me.z = L.pz; me.kx = 0; me.kz = 0;
        L.choke -= dt;
        if (L.choke <= 0) { L.choke = 1; strike('buried', DMG.M, 0, 0, 0); ctx.floatText(me.x, surf(me.x, me.z) + 2, me.z, 'ROLL!', '#ffffff'); }
      }
    } else if (f >= 1 && !calm) {
      if (step < .9 * dt && !(me.dodgeT > 0)) {
        L.still += dt;
        if (L.still > .8) {
          if (L.sink === 0) { ctx.floatText(me.x, surf(me.x, me.z) + 2.1, me.z, 'SINKING!', '#ffd23d'); tone(300, 90, .5, 'sine', .16); talk('sink', 'Nib', 'Do not stand still! The gold is swallowing us!', NIB); }
          L.sink = Math.min(1, L.sink + dt);
          if (L.sink >= 1) { L.buried = true; L.choke = .5; }
        }
      } else { L.still = 0; L.sink = Math.max(0, L.sink - dt * 3); }
    } else { L.still = 0; L.sink = Math.max(0, L.sink - dt * 3); }
    L.px = me.x; L.pz = me.z;
    // footing
    if (f > .001) { me.y = surf(me.x, me.z) - L.sink * .85; me.vy = 0; L.lifted = true; }
    else if (chair >= 0) { me.y = .9; me.vy = 0; L.lifted = true; }
    else if (S.phase === 3 && L.world) { me.y = .03; me.vy = 18 * dt; L.lifted = true; }      // +.03 is how the others know which table you are at
    else if (L.lifted) { me.y = 0; me.vy = 0; L.lifted = false; }
  }

  const remember = id => { L.hit.add(id); if (L.hit.size > 80) L.hit.delete(L.hit.values().next().value); };
  function strike(src, dmg, dx, dz, knock) {
    L.srcAt[src] = L.clock;
    ctx.strike(Math.round(dmg * SHARE[goblins() - 1]), dx, dz, knock);
  }
  function judge(dt) {
    const me = ctx.me;
    if (me.dead > 0 || S.trans || S.phase > 3) return;
    // a Roll that meets a moving front is through it, whichever way it was rolling
    // (a front right on your heels counts: a Roll made just ahead of it is not punished)
    if (me.dodgeT > 0) { for (const ahead of [0, .1, .2]) for (const h of shapes(ahead)) if (h.live && h.k !== 'disc' && !h.lava && touches(h, me.x, me.z)) remember(h.id); return; }
    if (me.shieldT > 0) return;
    for (const h of shapes(0)) {
      if (!hurtsIn(h, L.world) || !touches(h, me.x, me.z)) continue;
      if (L.hit.has(h.id) || L.clock - (L.srcAt[h.src] ?? -9) < .9) continue;
      remember(h.id);
      let dx = me.x - (h.x ?? me.x), dz = me.z - (h.z ?? me.z - 1);
      if (h.k === 'slab') { dx = 0; dz = 1; }
      if (h.k === 'seg' && !h.from) { const s = Math.sin(h.dir), c = Math.cos(h.dir), v = dx * c - dz * s, side = v < 0 ? -1 : 1; dx = c * side; dz = -s * side; }
      const d = Math.hypot(dx, dz);
      strike(h.src, h.dmg, d > .05 ? dx / d : 0, d > .05 ? dz / d : 1, h.knock);
      if (L.riding) { L.v = 1.5; ctx.floatText(me.x, me.y + 2.4, me.z, 'SPIN OUT!', '#ffffff'); tone(700, 120, .4, 'sawtooth', .14); }
      if (h.lava) ctx.status?.('burn', { dur: 2 });
      ctx.fx?.sparks?.(me.x, me.y + .9, me.z, ['#ffffff', h.world === 1 ? VIOLET : LAVA], 18, 10, 4);
    }
  }

  /* =====================================================================================================
     DRAWING
     ===================================================================================================== */
  const colours = new Map();
  const col = hex => { let c = colours.get(hex); if (!c) colours.set(hex, c = new THREE.Color(hex)); return c; };
  function dot(p, x, y, z, sx, sy, sz, hex, yaw = 0) {
    if (p.n >= p.max) return;
    const i = p.n++, a = p.m.instanceMatrix.array, o = i * 16, c = col(hex), cs = Math.cos(yaw), sn = Math.sin(yaw), ic = p.m.instanceColor.array;
    a[o] = cs * sx; a[o + 1] = 0; a[o + 2] = -sn * sx; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = sn * sz; a[o + 9] = 0; a[o + 10] = cs * sz; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    ic[i * 3] = c.r; ic[i * 3 + 1] = c.g; ic[i * 3 + 2] = c.b;
  }
  const flushPool = p => { p.m.count = p.n; p.m.instanceMatrix.needsUpdate = true; p.m.instanceColor.needsUpdate = true; p.n = 0; };
  const floorY = (x, z) => { const f = flood(); return f > .001 ? surf(x, z) + .2 : .085; };
  const onFloor = (x, z) => x * x + (z - CZ) * (z - CZ) < 14.2 * 14.2;
  const square = (p, x, z, s, hex, lift = 0, yaw = 0) => { if (onFloor(x, z)) dot(p, x, floorY(x, z) + lift, z, s, .05, s, hex, yaw); };
  function arcDots(p, x, z, r, a0, a1, step, s, hex, lift) {
    const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) * r / step));
    for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; square(p, x + Math.sin(a) * r, z + Math.cos(a) * r, s, hex, lift, a); }
  }
  function discDots(p, x, z, r, step, s, hex) {
    for (let i = -Math.floor(r / step); i <= r / step; i++) for (let j = -Math.floor(r / step); j <= r / step; j++) if (i * i + j * j <= (r / step) * (r / step)) square(p, x + i * step, z + j * step, s, hex);
  }
  function segDots(p, h, from, to, hw, stepU, stepV, s, hex, lift = 0) {
    const sn = Math.sin(h.dir), cs = Math.cos(h.dir), n = Math.max(0, Math.round(hw / stepV));
    for (let u = from; u <= to; u += stepU) for (let v = -n; v <= n; v++) { const w = n ? v / n * hw : 0; square(p, h.x + sn * u + cs * w, h.z + cs * u - sn * w, s, hex, lift, h.dir); }
  }
  // what each shape looks like: pale outline and a fill that grows while it warns, solid while it hurts
  function drawShape(h) {
    const mine = h.world === null || h.world === L.world;
    const hollow = h.world === 1 || h.world === null && L.world === 1;
    const FILL = hollow ? '#9a3cff' : '#ff1f4a', EDGE_ = hollow ? '#e8fbff' : '#fff0c0', HOT = hollow ? '#d8a0ff' : '#ff6a3a';
    const beat = h.f > .7 && Math.sin(L.clock * 34) > 0, edge = beat ? '#ffffff' : EDGE_;
    if (!mine) {                                   // the other table's dangers: faint, so you can read before you flip
      const c = h.world ? '#b080ff' : '#ff8a4a', g = G.ghost;
      if (h.k === 'disc') arcDots(g, h.x, h.z, h.r, 0, TAU, .7, .24, c);
      else if (h.k === 'seg') for (const s of [-1, 1]) segDots(g, { ...h, x: h.x + Math.cos(h.dir) * h.hw * s, z: h.z - Math.sin(h.dir) * h.hw * s }, h.from ?? 0, h.len, 0, .75, 1, .22, c);
      else if (h.k === 'ring' || h.k === 'arc') arcDots(g, h.x, h.z, h.r1, h.a0 ?? 0, h.a1 ?? TAU, .9, .24, c);
      else if (h.k === 'slab') for (let x = -14; x <= 14; x += .9) { if (Math.abs(x - h.door) > h.dh) square(g, x, (h.z0 + h.z1) / 2, .3, c); }
      else if (h.k === 'all') for (const r of [13.6, 12.6]) for (let a = 0; a < TAU; a += .08) square(g, Math.sin(a) * r, CZ + Math.cos(a) * r, .46, c, 0, a);
      return;
    }
    const F = G.fill, E = G.edge;
    if (h.k === 'path') { for (let d = 2.4; d < 27; d += 1.5) square(G.ghost, h.x + Math.sin(h.dir) * d, h.z + Math.cos(h.dir) * d, .2 + h.f * .16, '#ffd23d'); return; }
    if (h.coin) { square(F, h.x, h.z, .8, '#8a1020'); return; }
    if (h.k === 'disc') {
      if (h.rift) { arcDots(E, h.x, h.z, h.r, 0, TAU, .42, .2, h.live ? '#c890ff' : edge, .03); if (!h.live) discDots(F, h.x, h.z, h.r * h.f, .5, .32, FILL); return; }
      arcDots(E, h.x, h.z, h.r, 0, TAU, .42, h.live ? .34 : .23, h.live ? '#ffffff' : edge, .02);
      if (h.live) discDots(F, h.x, h.z, h.r - .2, .5, .48, HOT);
      else { discDots(F, h.x, h.z, (h.r - .2) * h.f, .56, .42, FILL); arcDots(E, h.x, h.z, h.r * h.f, 0, TAU, .6, .14, FILL, .03); }
    } else if (h.k === 'seg') {
      const from = h.from ?? 0;
      if (h.beam) {
        if (!h.live) {                              // two guide lines: where each look starts, and where it is going
          segDots(F, { ...h, dir: h.from0 }, 1.5, Math.min(30, sight(h.x, h.z, h.from0, S.pt)), h.hw, .5, .32, .34 + h.f * .1, FILL);
          segDots(E, { ...h, dir: h.from0 }, 1.5, Math.min(30, sight(h.x, h.z, h.from0, S.pt)), 0, .55, 1, .2 + h.f * .14, edge, .03);
          segDots(F, { ...h, dir: h.to }, 1.5, 30, 0, .9, 1, .28, FILL);
          for (let k = 1; k < 5; k++) segDots(F, { ...h, dir: lerp(h.from0, h.to, k / 5) }, 7 + (k % 2), 7.6 + (k % 2), 0, 1, 1, .3 * h.f, FILL);
        } else { segDots(F, h, 1.5, h.len, h.hw, .42, .32, .44, HOT); segDots(E, h, 1.5, h.len, 0, .4, 1, .3, '#ffffff', .05); }
        return;
      }
      for (const s of [-1, 1]) segDots(E, { ...h, x: h.x + Math.cos(h.dir) * h.hw * s, z: h.z - Math.sin(h.dir) * h.hw * s }, from, h.len, 0, .48, 1, h.live ? .26 : .19, h.live ? '#ffffff' : edge, .02);
      segDots(F, h, from, h.live ? h.len : from + (h.len - from) * h.f, h.hw * .6, .5, .3, h.live ? .42 : .34, h.live ? HOT : FILL);
    } else if (h.k === 'ring' || h.k === 'arc') {
      const a0 = h.a0 ?? 0, a1 = h.a1 ?? TAU;
      if (h.live) {
        arcDots(E, h.x, h.z, h.r0, a0, a1, .45, .3, '#ffffff', .04); arcDots(E, h.x, h.z, h.r1, a0, a1, .5, .24, edge, .02); arcDots(F, h.x, h.z, (h.r0 + h.r1) / 2, a0, a1, .4, .56, HOT);
        if (h.r1 > 2) arcDots(F, h.x, h.z, h.travel < 0 || h.k === 'ring' ? h.r1 + .8 : h.r0 - .8, a0, a1, 1, .24, FILL);
      } else {
        arcDots(E, h.x, h.z, h.r1, a0, a1, .5, .22, edge, .02); arcDots(F, h.x, h.z, h.r0, a0, a1, .5, .4, FILL);
        // chevrons marching the way it will travel
        for (let n = 0; n < 4; n++) {
          const u = (L.clock * .8 + n / 4) % 1, r = h.k === 'ring' ? 13 - u * 8 : 5.5 + u * 16;
          arcDots(F, h.x, h.z, r, a0 + .1, a1 - .1, h.k === 'ring' ? 2.6 : 2.2, .28 * (1 - u * .5) * (.5 + h.f), FILL);
        }
      }
    } else if (h.k === 'slab') {
      const z = (h.z0 + h.z1) / 2;
      for (let x = -14; x <= 14; x += .42) if (Math.abs(x - h.door) > h.dh - .1) { square(E, x, h.z1 + .1, .3, h.live ? '#ffffff' : edge); if (!h.live && x % .84 < .42) square(F, x, h.z0 + .1 + h.f * .7, .34, FILL); }
      for (let d = -12; d < 15; d += .8) for (const s of [-1, 1]) square(E, h.door + s * (h.dh - .25), d, .2, '#5cff8a', .02);
      for (let d = -11 + (L.clock * 5) % 2.4; d < 15; d += 2.4) { square(E, h.door, d, .3, '#c8ffd8', .03, .785); for (const s of [-1, 1]) square(E, h.door + s * .34, d - .34, .24, '#5cff8a', .02, .785); }
    } else if (h.k === 'all') {
      if (h.live) discDots(F, 0, CZ, 13.8, .8, .76, HOT);
      else { discDots(F, 0, CZ, 13.8, 1.35, .2 + h.f * h.f * .6, FILL); arcDots(E, 0, CZ, 13.6, 0, TAU, .55, .36, edge, .02); arcDots(E, 0, CZ, 13.6 * (1 - h.f) + .2, 0, TAU, .6, .24, edge, .02); }
    }
  }

  function drawDangers() {
    const list = b0 ? shapes(0) : [];
    for (const h of list) drawShape(h);
    // walls of lava and void, standing up out of the floor
    for (const h of list) {
      if (h.k === 'slab') {
        const z = (h.z0 + h.z1) / 2, half = Math.sqrt(Math.max(0, 14.2 * 14.2 - (z - CZ) * (z - CZ))), mine = h.world === L.world;
        const rise = h.live ? 1 : .25 + .75 * h.f * h.f;
        for (let k = 0; k < 24; k++) {
          const x = -13.8 + k * 1.2; if (Math.abs(x) > half || Math.abs(x - h.door) < h.dh + .5) continue;
          const tall = (2.3 + Math.sin(k * 2.7 + L.clock * 11) * .45) * rise * (mine ? 1 : .12);
          dot(G.blocks, x, tall / 2, z, 1.14, tall, .8, h.world ? '#2a0c5a' : mine ? '#c8280a' : '#5a2014'); dot(G.blocks, x, tall + .12, z, .8, mine ? .26 : .08, .86, h.world ? mine ? '#c890ff' : '#5a3a9a' : mine ? '#ffd23d' : '#8a4a2a');
          if (mine) dot(G.blocks, x + Math.sin(k + L.clock * 3) * .3, tall * .45, z + .42, .34, .5, .06, h.world ? '#8a4aff' : '#ff8a1f');
        }
        for (const s of [-1, 1]) { const x = h.door + s * (h.dh + .18); if (Math.abs(x) < half) dot(G.blocks, x, 1.35 * (mine ? rise : .1), z, .36, 2.7 * (mine ? rise : .1), 1, '#5cff8a'); }
      } else if (h.lava) {
        const s = Math.sin(h.dir), c = Math.cos(h.dir), mine = L.world === 0, n = Math.round(h.len / .62);
        for (let k = 0; k < n; k++) {
          const u = (k + .5) * h.len / n, tall = (mine ? h.live ? 1.15 + Math.sin(k * 3.1 + L.clock * 9) * .3 : .22 : .06);
          dot(G.blocks, h.x + s * u, tall / 2 + .02, h.z + c * u, .66, tall, h.len / n * 1.06, mine ? '#e0380a' : '#5a2014', h.dir);
          if (mine && h.live) dot(G.blocks, h.x + s * u, tall + .1, h.z + c * u, .4, .2, h.len / n, k % 2 ? '#ffd23d' : '#ffa01e', h.dir);
        }
      }
    }
    // the rifts
    const d = G.dummy; let n = 0;
    for (const h of list) if (h.rift && h.live && n < 8) {
      const mine = L.world === 1;
      d.position.set(h.x, .06 + n * .001, h.z); d.rotation.set(0, L.clock * 1.3 + n, 0); d.scale.set(mine ? 1.1 : .5, 1, mine ? 1.1 : .5); d.updateMatrix(); G.rifts.setMatrixAt(n, d.matrix); G.rifts.setColorAt(n, col(mine ? '#05000e' : '#3a1c6a')); n++;
      if (mine) for (let k = 0; k < 10; k++) { const u = (L.clock * .6 + k / 10) % 1, a = k * 2.4 + L.clock * 2.4 + u * 4; dot(G.blocks, h.x + Math.sin(a) * 1.4 * (1 - u), .12 + u * .03, h.z + Math.cos(a) * 1.4 * (1 - u), .22, .08, .22, k % 2 ? '#8a4aff' : '#e8d0ff', a); }
    }
    G.rifts.count = n; G.rifts.instanceMatrix.needsUpdate = true; G.rifts.instanceColor.needsUpdate = true;
    // coins in flight
    n = 0;
    for (const h of list) if (h.coin && onFloor(h.x, h.z) && n < COINS) {
      d.position.set(h.x, (flood() ? surf(h.x, h.z) : 0) + .75, h.z); d.rotation.set(0, L.clock * 11 + n, 0); d.scale.setScalar(1.05); d.updateMatrix(); G.coinMesh.setMatrixAt(n++, d.matrix);
    }
    G.coinMesh.count = n; G.coinMesh.instanceMatrix.needsUpdate = true;
  }
  let b0 = true;                                   // false while nothing should be drawn on the floor

  const WORLD_HUE = ['#ff8a2a', '#b06bff'];
  // the coins, the goblins on them, and the jewel hanging there to be hit
  function drawRide(dt, list) {
    const me = ctx.me, d = G.dummy, out = coinsOut() && S.phase < 4 && !S.trans;
    let n = 0;
    G.gem.scale.setScalar(1);
    if (!out) { G.wheel.count = 0; return; }
    const wheel = (x, y, z, face, size, roll) => { if (n >= NCOIN) return; d.position.set(x, y, z); d.rotation.set(roll, face, 0, 'YXZ'); d.scale.setScalar(size); d.updateMatrix(); G.wheel.setMatrixAt(n++, d.matrix); };
    const ridden = {};
    list.forEach((q, slot) => {
      const c = riderCoin(slot); if (c < 0 || !q.alive) return;
      ridden[c] = 1;
      const mine = q.peer === L.myPeer, x = mine ? me.x : q.x, y = mine ? me.y : q.y, z = mine ? me.z : q.z, face = mine ? L.h ?? me.face : L.faces[q.peer] ?? 0;
      wheel(x, y - RIDE_H * .5, z, face, RIDE_H * 1.02, L.clock * 14);
      if (Math.random() < dt * 30) ctx.emit(x - Math.sin(face) * .8, y - RIDE_H + .2, z - Math.cos(face) * .8, ['#ffd23d', '#fff6c8'], { n: 2, speed: 2, up: 2, g: 6, life: .35, size: .18 });
      if (mine) { const fx = Math.sin(face), fz = Math.cos(face); for (let k = 1; k <= 4; k++) square(G.edge, x + fx * (1 + k * .8), z + fz * (1 + k * .8), .3 - k * .04, '#ffffff', .03, face + .785); }
    });
    for (let c = 0; c < coinCount(); c++) {
      if (ridden[c] || taken(c)) continue;
      const at = coinAt(c, S.ct), floor = surf(at.x, at.z), gone = ramp(S.ct, LIFE - 1.5, LIFE);
      wheel(at.x, floor + .9 * (1 - gone * .7) + at.up, at.z, at.face, 1.8, at.waiting ? L.clock * 3 : S.ct * 5);
      arcDots(G.edge, at.x, at.z, 1.3 + Math.sin(L.clock * 6 + c) * .08, 0, TAU, .45, .22, '#ffe14d', .02);
      if (S.ct > 0 && riderCoin(L.slot) < 0) { const y = floor + 2.7 + Math.abs(Math.sin(L.clock * 5 + c)) * .35; for (let k = -2; k <= 2; k++) dot(G.blocks, at.x + k * .22, y + Math.abs(k) * .2, at.z + k * .001, .22, .2, .16, '#ffe14d'); }
    }
    G.wheel.count = n; G.wheel.instanceMatrix.needsUpdate = true;
    // the jewel: low on its chain, ringed in the colour that counts; knocked up into his face by every ram
    const two = S.phase === 3, hue = two ? WORLD_HUE[bitOf()] : '#ffd23d', away = two && L.world !== bitOf();
    const [jx, jz] = jewelSwing(S.ct), down = ramp(S.ct, -WIND, .5), since = L.clock - (L.bellAt ?? -9), kicked = since < 1 ? Math.sin(since * Math.PI) : 0;
    const x = lerp(jx, 0, kicked * .7), z = lerp(jz, -11, kicked), y = lerp(10, surf(jx, jz) + 1.7, down) + kicked * 6;
    G.pendant.position.set(x, y, z); G.cur.gem = { x, y, z };
    G.gem.rotation.set(0, L.clock * (1.5 + kicked * 20), Math.sin(L.clock * 4) * .12); G.gem.scale.setScalar(away ? 1.1 : 1.6);
    const beat = Math.sin(L.clock * 8) * .15;
    arcDots(away ? G.ghost : G.edge, jx, jz, RAM_R + beat, 0, TAU, .45, .36, away ? hue : '#ffffff', .03);
    arcDots(away ? G.ghost : G.edge, jx, jz, RAM_R - .55 + beat, 0, TAU, .45, .26, hue, .04);
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + L.clock * 4; dot(G.blocks, x + Math.sin(a) * 2, y + Math.sin(a * 2 + L.clock * 6) * .4, z + Math.cos(a) * 2, .3, .3, .3, k % 2 ? '#ffffff' : hue, a); }
    for (let k = 0; k < need(); k++) dot(G.blocks, x + (k - (need() - 1) / 2) * .8, y + 2.9, z, .5, .5, .2, k < ramsOf() ? '#5cff8a' : '#3a2a44');        // rams so far
    for (let k = 0; k < 3; k++) { const u = (L.clock * 1.3 + k / 3) % 1; for (let s = -2; s <= 2; s++) square(G.ghost, jx + s * .34, jz + 6 - u * 3 + Math.abs(s) * .3, .34, hue, .02); }
    if (away && riderCoin(L.slot) >= 0 && !(flaring() && S.hand === bitOf())) {                        // chevrons over your own head: Roll to its table
      const y2 = me.y + 2.4 + Math.abs(Math.sin(L.clock * 7)) * .2;
      for (let s = -2; s <= 2; s++) for (const lift of [0, .75]) dot(G.blocks, me.x + s * .36, y2 + lift + Math.abs(s) * .3, me.z + s * .001, .36, .28, .2, hue);
    }
  }
  // what every device hears and sees of the ride
  function rideCues() {
    const out = coinsOut(), rams = out ? ramsOf() : 0, mine = riderCoin(L.slot) >= 0;
    if (out && !L.wasOut) {
      tone(90, 240, .7, 'square', .14); tone(1200, 1800, .25, 'triangle', .1, .2);
      ctx.callout?.('HOP ON!'); talk('ride', 'Nib', 'His own coins! Hop on one and RAM THE JEWEL!', NIB); if (S.phase === 3) talk('ride3', 'Nib', 'Roll flips the coin too! Match the jewel\'s colour!', NIB);
    }
    if (mine && !L.wasMine) { ctx.floatText(ctx.me.x, ctx.me.y + 2.6, ctx.me.z, 'WHEEE!', '#ffe14d'); tone(400, 1200, .3, 'square', .12); }
    if (rams > (L.wasRams ?? 0)) {
      const [x, z] = jewelSwing(S.ct), y = surf(x, z), f = 330 * Math.pow(1.26, rams);
      L.bellAt = L.clock; tone(f, f * .5, .6, 'square', .18); tone(f * 2, f, .9, 'triangle', .14); tone(70, 35, .5, 'sawtooth', .2); ctx.shake(.6 + rams * .12);
      ctx.floatText(x, y + 4.6, z, rams >= need() ? 'SMASH!' : `CLANG! ${rams}/${need()}`, '#ffe14d');
      ctx.ring(x, y + .1, z, '#ffffff', 4 + rams, .3); ctx.emit(x, y + 1.6, z, ['#ffffff', '#ffd23d', '#ff3a7a'], { n: 50, speed: 11, up: 7, size: .32 }); ctx.fx?.shock?.(x, y + 1.6, z, '#ffe14d', 3);
    }
    L.wasOut = out; L.wasRams = out ? rams : (S.open > 0 ? L.wasRams : 0); L.wasMine = mine;
  }

  /* ---------- the chairs: hanging from him, then marching home ---------- */
  const HANG = Array.from({ length: NCHAIR }, (_, k) => {
    if (k < 14) { const a = .62 + k * (TAU - 1.24) / 13; return { crown: true, a, len: 2.2 + (k * 7 % 5) * .75, s: 1.5 }; }
    const [x, y, z] = [[-9.3, .9, 3.4], [9.3, 1.2, 3.4], [-6.4, -.6, 5.2], [6.6, -.2, 5.2], [-10.6, -3.2, 3.6], [10.8, -3.6, 3.6], [-3.4, -2.6, 6.1], [3.6, -3, 6.1], [-7.6, -5.6, 5.2], [7.8, -5.2, 5.2]][k - 14];
    return { crown: false, x, y, z, s: 1.35 };
  });
  const legAt = [[-.5, .42], [.5, .42], [-.5, -.42], [.5, -.42]];
  function setChair(k, x, y, z, ry, rx, rz, s, swing) {
    const d = G.dummy, m = G.m1;
    d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.setScalar(s); d.updateMatrix(); G.chairBody.setMatrixAt(k, d.matrix); m.copy(d.matrix);
    legAt.forEach(([lx, lz], q) => {
      d.position.set(lx, 0, lz); d.rotation.set(swing * (q === 0 || q === 3 ? 1 : -1), 0, 0); d.scale.setScalar(1); d.updateMatrix(); d.matrix.premultiply(m); G.chairLeg.setMatrixAt(k * 4 + q, d.matrix);
    });
  }
  function drawChairs(b, list) {
    const t = L.clock, cp = G.crown.position, links = G.d2;
    let nl = 0;
    const link = (x, y, z, rx, ry, rz, s, hex) => { if (nl >= 230) return; links.position.set(x, y, z); links.rotation.set(rx, ry, rz); links.scale.setScalar(s); links.updateMatrix(); G.links.setMatrixAt(nl, links.matrix); G.links.setColorAt(nl, col(hex)); nl++; };
    const loose = S.phase === 4 || b.dead > 0;
    const riders = {};
    if (S.phase === 4 && S.open < 1) for (let slot = 0; slot < 4; slot++) { const c = riderChair(slot), q = list[slot]; if (c >= 0 && q && q.alive) riders[c] = q; }
    for (let k = 0; k < NCHAIR; k++) {
      const h = HANG[k], sway = Math.sin(t * 1.3 + k * 1.7) * .12;
      let hx, hy, hz, hry, top = null;
      if (h.crown) {
        const local = G.v1.set(Math.sin(h.a) * CR, -1, Math.cos(h.a) * CR).applyQuaternion(G.crown.quaternion).add(cp);
        top = [local.x, local.y, local.z];
        hx = local.x + sway * 1.6; hy = local.y - h.len - 2.6; hz = local.z; hry = h.a;
      } else {
        hx = h.x; hy = h.y + G.mx.position.y; hz = BZ + h.z; hry = Math.atan2(h.x, 6) * .7;
      }
      const gone = G.mx.position.y < -20;
      if (!loose) {
        setChair(k, hx, hy, hz, hry, h.crown ? sway * .7 : -.14, h.crown ? sway : (k % 2 ? .22 : -.2), gone ? 0 : h.s, sway * 2);
        if (top && !gone) { const n = Math.max(2, Math.round(h.len / .45)); for (let i = 0; i < n; i++) { const u = (i + .5) / n; link(lerp(top[0], hx - Math.sin(hry) * .7, u), lerp(top[1], hy + 2.5, u), lerp(top[2], hz - Math.cos(hry) * .7, u), 0, hry + (i % 2) * 1.57, sway * .5, 1, '#c8a040'); } }
        continue;
      }
      let x, y, z, ry, s = 1.05, swing = 0, rz = 0;
      if (b.dead > 0) {                                     // home: two long files walking off the south side
        const col_ = k % 2 ? 1 : -1, file = Math.floor(k / 2), start = L.deadChairs?.[k] ?? marchAt(k, S.pt), join = ramp(b.dead, .2 + file * .05, 1.8 + file * .05);
        const goalX = col_ * (3.2 + (file % 2) * .6), goalZ = -12 + file * 1.15 + Math.max(0, b.dead - 1.6) * 2.1;
        x = lerp(start.x, goalX, join); z = lerp(start.z, goalZ, join); ry = lerp(start.face % TAU, 0, join); swing = Math.sin(t * 11 + k) * .6; y = .96 + Math.abs(Math.sin(t * 11 + k)) * .2; rz = Math.sin(t * 11 + k) * .1;
        if (z > 15.5) s = 0;
        if (k === 0) {                                      // Nib's chair: it walks up beside him
          const come = ramp(b.dead, 3.9, 5);
          x = lerp(5.5, 1.55, come); z = lerp(-1.6, -3.4, come); ry = lerp(-1.6, -.45, come); s = b.dead > 3.7 ? 1.15 : 0; swing = come < 1 ? swing : 0; rz = come < 1 ? rz : 0; y = 1.06 + (come < 1 ? Math.abs(Math.sin(t * 11)) * .18 : 0);
        }
      } else {
        const at = marchAt(k, S.pt), drop = ramp(S.pt, .25 + (k % 12) * .1 + Math.floor(k / 12) * .05, 1.7 + (k % 12) * .1);
        const q = riders[k];
        if (q) {
          x = q.x; z = q.z; y = .92 + Math.abs(Math.sin(t * 13)) * .14; ry = q.peer === L.myPeer ? ctx.me.face ?? at.face : L.faces[q.peer] ?? at.face; swing = Math.sin(t * 17) * .8; s = 1.15;
        } else {
          x = lerp(hx, at.x, drop); z = lerp(hz, at.z, drop); y = lerp(hy, .96 + Math.abs(Math.sin(S.pt * 8 + k)) * .2, drop) + Math.sin(drop * Math.PI) * 5; ry = lerp(hry, at.face, drop); s = lerp(h.s, 1.05, drop); swing = drop >= 1 ? Math.sin(S.pt * 8 + k) * .55 : (1 - drop) * 2 * Math.sin(t * 9 + k); rz = drop >= 1 ? Math.sin(S.pt * 8 + k) * .09 : (1 - drop) * (k % 2 ? 1 : -1);
          if (k === 0 && S.open < 1) { const run = ramp(S.pt, TR[4] + 8, TR[4] + 9.2); x = lerp(x, RAM[0], run); z = lerp(z, RAM[1], run); y += run * Math.sin(run * Math.PI) * 2; }
        }
        if (!q && S.open >= 1) {                            // they draw back from the fallen jewel
          const dx = x - JEWEL_DOWN[0], dz = z - JEWEL_DOWN[1], far = Math.hypot(dx, dz) || 1, out = 4.2 - far;
          if (out > 0) { const u = ramp(L.sinceRam, 0, .6); x += dx / far * out * u; z += dz / far * out * u; }
        }
        (L.deadChairs ??= [])[k] = { x, z, face: ry };
        if (!q && drop >= 1 && S.open < 1) arcDots(G.edge, x, z, .95, 0, TAU, .6, .14, '#ffe14d', .01);
      }
      setChair(k, x, y, z, ry, 0, rz, s, swing);
    }
    // the chain of the crown jewel
    const top = G.v1.set(0, -1, CR).applyQuaternion(G.crown.quaternion).add(cp), gem = G.pendant.position;
    if (G.pendant.visible && !(S.phase === 4 && S.open >= 1)) {
      const len = top.distanceTo(gem), n = clamp(Math.round(len / .62), 2, 56), sag = Math.min(1.4, len * .06);
      const yaw = Math.atan2(top.x - gem.x, top.z - gem.z), pitch = Math.atan2(Math.hypot(top.x - gem.x, top.z - gem.z), top.y - (gem.y + 1.3));
      for (let i = 0; i < n; i++) { const u = (i + .5) / n; link(lerp(top.x, gem.x, u), lerp(top.y, gem.y + 1.5, u) - Math.sin(u * Math.PI) * sag, lerp(top.z, gem.z, u), pitch, yaw + (i % 2) * 1.57, 0, 1.25, '#ffc83d'); }
    }
    G.links.count = nl; G.links.instanceMatrix.needsUpdate = true; G.links.instanceColor.needsUpdate = true;
    G.chairBody.instanceMatrix.needsUpdate = G.chairLeg.instanceMatrix.needsUpdate = true;
  }

  /* ---------- how he holds himself ---------- */
  const V = (x, y, z) => ({ x, y, z });
  function solveArm(h, shoulder) {
    const hand = h.hand.position, wrist = G.v2.set(0, 0, -2.7).applyQuaternion(h.hand.quaternion).multiplyScalar(h.hand.scale.x).add(hand);
    const d = shoulder.distanceTo(wrist), bow = clamp(8 - d * .16, 2.2, 6);
    h.elbow.position.copy(shoulder).lerp(wrist, .5); h.elbow.position.x += h.s * (1.5 + bow * .6); h.elbow.position.y += bow;
    h.upper.position.copy(shoulder); h.upper.lookAt(h.elbow.position); h.upper.scale.set(1, 1, shoulder.distanceTo(h.elbow.position));
    h.fore.position.copy(h.elbow.position); h.fore.lookAt(wrist); h.fore.scale.set(1, 1, h.elbow.position.distanceTo(wrist));
  }

  // the pose the moment asks for: where the hands, crown, jewel and eyes should be
  function posing(b) {
    const t = L.clock, breath = Math.sin(t * 1.1);
    const P = {
      sink: 0, lean: breath * .015, crown: V(0, 10.4 + breath * .2, BZ), tiltX: -.1, tiltZ: Math.sin(t * .6) * .02,
      hands: [-1, 1].map(s => ({ x: s * 11.2, y: 1.6 + Math.sin(t * 1.3 + s) * .2, z: -14.6, pitch: .12, yaw: -s * .25, roll: 0, curl: .5, drum: 0, size: 1 })),
      gem: V(Math.sin(t * .9) * .4, 10.2, BZ + CR + .5), narrow: 1, lookX: ctx.me.x, lookZ: ctx.me.z, jewels: -1, glare: .2, scythe: false, angry: 0
    };
    const reach = (h, x, y, z, k) => { h.x = lerp(h.x, x, k); h.y = lerp(h.y, y, k); h.z = lerp(h.z, z, k); };
    const move = S.trans ? null : MOVES[S.move], mt = S.t, side = S.ax < 0 ? 0 : 1;
    const hy = (x, z) => surf(x, z);
    if (move && S.phase < 4) {
      const key = move.key;
      if (key === 'scythe') {
        const s = S.seq % 2 ? 1 : -1, w = warnOf('H'), up = ramp(mt, 0, w * .8), swing = ramp(mt, w - .1, w + .75 / CLOCK[tier()]), back = ramp(mt, move.dur() - .6, move.dur()), h = P.hands[s < 0 ? 0 : 1];
        reach(h, s * lerp(15, -7, swing), lerp(7.5, 3 + hy(0, -10), swing), lerp(-13, -10.5, Math.sin(swing * Math.PI)), up * (1 - back)); h.curl = 1.1; h.yaw = lerp(h.yaw, s * (.9 - swing * 2.2), up * (1 - back));
        P.scythe = up > .15 && back < .7 ? { s, swing, up } : false; P.tiltZ += -s * .05 * up * (1 - back); P.lookX = -s * 6 * swing + s * 6 * (1 - swing); P.narrow = .7;
      }
      if (key === 'grab' || key === 'both') {
        const w = key === 'grab' ? Math.max(warnOf('M'), 1) : warnOf('M'), up = ramp(mt, 0, .5), down = clamp((mt - (w - .16)) / .16, 0, 1) ** 2, back = ramp(mt, w + .45, w + .95);
        const spots = [[S.ax, S.az, side], ...(second() ? [[S.bx, S.bz, 1 - side]] : [])];
        for (const [x, z, n] of spots) {
          const h = P.hands[n];
          reach(h, x, hy(x, z) + (S.open > 0 ? 11 : 7.5) + Math.sin(t * 6) * .25, z - 2.4, up * (1 - back)); reach(h, x, hy(x, z) + 1, z - 1.2, down * (1 - back));
          h.pitch = lerp(h.pitch, lerp(.55, .06, down), up * (1 - back)); h.yaw = lerp(h.yaw, 0, up * (1 - back)); h.drum = (1 - down) * up; h.curl = lerp(h.curl, down ? .95 : .25, up); h.size = lerp(1, .95, up);
        }
        P.lookX = S.ax; P.lookZ = S.az; P.narrow = .6; P.angry = up;
      }
      if (key === 'spikes' || key === 'both') {
        const w = warnOf('M'), up = ramp(mt, 0, w) * (1 - ramp(mt, move.dur() - .6, move.dur()));
        P.jewels = mt < w ? Math.floor(mt / w * 12) : Math.floor(t * 12) % 12; P.allJewels = mt > w - .2;
        if (key === 'spikes') for (const h of P.hands) { const s = h.x < 0 ? -1 : 1; reach(h, s * 13, 9, -13, up); h.curl = lerp(h.curl, -.1, up); h.pitch = lerp(h.pitch, -.5, up); }
        P.crown.y += up * 1.2;
      }
      if (key === 'gaze') { const w = warnOf('H'), k = ramp(mt, 0, w); P.glare = .2 + k * .8; P.narrow = mt < w ? 1 - k * .45 : 1.35; P.lookX = S.ax; P.lookZ = S.az; P.angry = k; P.lean -= k * .03; }
      if (key === 'eruption') {
        const w = warnOf('M'), up = ramp(mt, 0, w), down = clamp((mt - w + .15) / .15, 0, 1), back = ramp(mt, w + .5, w + 1.2);
        for (const h of P.hands) { const s = h.x < 0 ? -1 : 1; reach(h, s * 12, 11, -15, up * (1 - back)); reach(h, s * 10, 1.4, -13, down * (1 - back)); h.curl = lerp(h.curl, 1.2, up); }
        P.erupt = up * (1 - back); P.glare = .2 + up * .5;
      }
      if (key === 'coins') {                                  // he hefts them up and bowls them out
        const lift = ramp(mt, 0, .7), fling = ramp(mt, WIND - .15, WIND + .25), back = ramp(mt, WIND + .7, WIND + 1.5);
        for (const h of P.hands) {
          const s = h.x < 0 ? -1 : 1;
          reach(h, s * 6, 8, -13, lift * (1 - fling)); reach(h, s * 5.5, 1.4, -8.8, fling * (1 - back));
          h.curl = lerp(h.curl, .2, lift * (1 - back)); h.pitch = lerp(h.pitch, -.6 + fling, lift * (1 - back));
        }
        P.lookX = 0; P.lookZ = 6; P.angry = lift; P.glare = .5;
      }
      if (key === 'wall') {
        const w = warnOf('H'), up = ramp(mt, 0, w), down = clamp((mt - w + .18) / .18, 0, 1) ** 2, back = ramp(mt, w + .6, w + 1.3);
        for (const h of P.hands) { const s = h.x < 0 ? -1 : 1; reach(h, s * 9, 10, -12, up * (1 - back)); reach(h, clamp(S.bx + s * 6, -12, 12), .9, -10.5, down * (1 - back)); h.curl = lerp(h.curl, 1.3, up * (1 - back)); h.yaw = lerp(h.yaw, 0, up); }
        P.angry = up;
      }
      if (key === 'nobody') {
        const k = ramp(mt, 0, WARN.B[0]) * (1 - ramp(mt, move.dur() - .45, move.dur()));
        P.crown.y += k * 4.5; P.tiltX -= k * .1; P.glare = .2 + k * .9; P.narrow = 1 + k * .7; P.angry = k; P.jewels = Math.floor(t * 20) % 12; P.allJewels = mt > 1;
        for (const h of P.hands) { const s = h.x < 0 ? -1 : 1; reach(h, s * 14, 13, -16, k); h.curl = lerp(h.curl, -.2, k); h.pitch = lerp(h.pitch, -1, k); }
      }
    }
    // his own jewel in his face: hands limp, crown knocked askew, and the jewel lying where you can reach it
    if (S.phase < 4 && S.open > 0) {
      const [jx, jz] = jewelAt(), k = ease(S.open), y = surf(jx, jz), tug = S.win > 0 ? Math.sin(t * 9) * .1 : 0;
      for (const h of P.hands) {
        const s = h.x < 0 ? -1 : 1;
        reach(h, s * 10.5, 1 + surf(s * 10.5, -8.5), -10.5, k); h.pitch = lerp(h.pitch, .1, k); h.yaw = lerp(h.yaw, -s * .7, k); h.curl = lerp(h.curl, .1, k); h.drum = 0;
      }
      P.gem.x = lerp(0, jx, k); P.gem.y = lerp(8, y + 2.05 + tug, k) + Math.sin(k * Math.PI) * 3; P.gem.z = lerp(-11, jz - .2, k);
      P.lean += .12 * k + Math.sin(t * 2.3) * .03 * k; P.crown.y -= 1.1 * k; P.tiltX += .11 * k; P.tiltZ += Math.sin(t * 3.1) * .09 * k;
      P.narrow = .3 + Math.abs(Math.sin(t * 11)) * .3; P.lookX = Math.sin(t * 4) * 12; P.lookZ = 6; P.stuck = k;
    }
    if (S.phase === 4) {
      const k = S.trans ? ramp(TR[4] - S.trans, .2, 2.6) : 1, hit = S.open >= 1;
      P.crown.y = lerp(10.4, 1.15, k) + (hit ? Math.sin(t * 2) * .05 : 0); P.tiltX = lerp(-.1, 0, k) - (hit ? .06 : 0); P.tiltZ = hit ? .07 : Math.sin(t * 7) * .012 * k;
      P.sink = 4 * k + (hit ? 1 : 0); P.lean += .1 * k; P.narrow = hit ? .25 + Math.abs(Math.sin(t * 17)) * .2 : .6; P.glare = .1;
      for (const h of P.hands) { const s = h.x < 0 ? -1 : 1; reach(h, s * 14.6, .7, -9.5, k); h.curl = lerp(h.curl, .15, k); h.yaw = lerp(h.yaw, -s * .5, k); }
      P.gem.x = 0; P.gem.y = lerp(10.2, 2.6, k); P.gem.z = lerp(BZ + CR + .3, BZ + CR + 1, k);
      if (hit) { const u = ramp(L.sinceRam, 0, .7); P.gem.x = lerp(0, JEWEL_DOWN[0], u); P.gem.y = lerp(2.6, 2.2, u) + Math.sin(u * Math.PI) * 4; P.gem.z = lerp(BZ + CR + 1, JEWEL_DOWN[1], u); }
    }
    if (S.trans) {                                                      // between phases he roars
      const at = TR[S.phase] - S.trans, k = ramp(at, 0, .6) * (1 - ramp(at, TR[S.phase] - .8, TR[S.phase]));
      if (S.phase < 4) {
        for (const h of P.hands) { const s = h.x < 0 ? -1 : 1; reach(h, s * 13, 12 + Math.sin(t * 20) * .3, -14, k); h.curl = lerp(h.curl, 1.4, k); h.pitch = lerp(h.pitch, -.7, k); }
        P.crown.y += k * 2.2; P.tiltZ += Math.sin(t * 25) * .025 * k;
      }
      P.glare = .2 + k * .8; P.narrow = 1 + k * .6; P.angry = k;
    }
    return P;
  }

  function applyPose(P, b, dt) {
    const t = L.clock, k = G.snap ? 1 : 1 - Math.exp(-14 * dt), C = G.cur;
    const go = (name, v) => { const c = C[name] ??= { x: v.x, y: v.y, z: v.z }; c.x += (v.x - c.x) * k; c.y += (v.y - c.y) * k; c.z += (v.z - c.z) * k; return c; };
    const num = (name, v) => C[name] = G.snap || C[name] === undefined ? v : C[name] + (v - C[name]) * k;
    G.mx.position.set(0, -num('sink', P.sink) + Math.sin(t * 1.1) * .18, BZ);
    G.mx.rotation.x = num('lean', P.lean);
    const crown = go('crown', P.crown);
    G.crown.position.set(crown.x, crown.y, crown.z); G.crown.rotation.set(num('tiltX', P.tiltX), P.crownSpin ?? 0, num('tiltZ', P.tiltZ));
    P.hands.forEach((p, i) => {
      const h = G.hands[i], c = go('h' + i, p);
      h.hand.position.set(c.x, c.y, c.z);
      h.hand.rotation.set(num('p' + i, p.pitch), num('y' + i, p.yaw), num('r' + i, p.roll));
      h.hand.scale.setScalar(num('s' + i, p.size) * 1.08);
      const curl = num('c' + i, p.curl);
      h.fingers.forEach((f, n) => { f.rotation.x = curl * .55 - (p.drum ? Math.max(0, Math.sin(t * 17 - n * 1.3)) * .6 * p.drum : 0) + Math.sin(t * 1.7 + n) * .04; });
      const shoulder = G.v3.set(h.s * 7.6, 3.4 + G.mx.position.y, BZ + 1.2);
      solveArm(h, shoulder);
    });
    const gem = go('gem', P.gem);
    G.pendant.position.set(gem.x, gem.y, gem.z);
    G.gem.rotation.y = Math.sin(t * 1.4) * .35;
    // eyes: they follow the local goblin, and take the colour of the table his hands are reaching into
    const violet = S.phase === 3 && S.hand === 1, blink = Math.sin(t * .83) > .985 ? .15 : 1, open = num('narrow', P.narrow) * blink;
    for (const e of G.eyes) {
      e.gold.visible = !violet; e.violet.visible = violet;
      e.eye.scale.y = clamp(open, .06, 1.7); e.eye.rotation.z = e.s * (.1 + (P.angry ?? 0) * .22);
      const dx = P.lookX - e.s * 1.85, dz = Math.max(6, P.lookZ - BZ);
      e.pupil.position.set(clamp(dx / dz * 1.3, -.8, .8), 0, 0);
    }
    G.glare.material.color.set(violet ? '#8a3aff' : '#ffb020'); G.glare.material.opacity = num('glare', P.glare) * .5;
    G.glare.scale.set(8.4 + G.cur.glare * 2, 2.2 + G.cur.glare * 1.6, 1);
    // crown jewels light in turn
    for (let n = 0; n < 12; n++) G.jewels.setColorAt(n, col(P.allJewels || P.jewels === n ? (violet ? '#f0c8ff' : '#fff0a0') : P.jewels > n ? '#ffb02e' : n % 2 ? '#7a3ab0' : '#a82a5a'));
    G.jewels.instanceColor.needsUpdate = true;
    // the scythe rides in whichever hand is swinging it
    G.scythe.visible = !!P.scythe;
    if (P.scythe) { const h = G.hands[P.scythe.s < 0 ? 0 : 1].hand; G.scythe.position.copy(h.position); G.scythe.rotation.set(.12, -P.scythe.s * (1.9 - P.scythe.swing * 3.4), 0); G.scythe.scale.set(-P.scythe.s * 1.6, 1.6, 1.6); }
    G.snap = false;
  }

  /* ---------- eyes' beams ---------- */
  function drawBeams() {
    const list = b0 && S.move === ID.gaze ? shapes(0).filter(h => h.beam) : [];
    G.beams.forEach((beam, i) => {
      const h = list[i], on = !!h && h.live && (h.world === null || h.world === L.world);
      beam.visible = on; if (!on) return;
      const eye = G.v1.set(h.beam * 1.85, 7.55 + G.mx.position.y, BZ + 3), d = Math.min(h.len, 29), hit = G.v2.set(h.x + Math.sin(h.dir) * d, 0, h.z + Math.cos(h.dir) * d);
      // the beam comes down to the floor and runs along it
      const near = G.v3.set(h.x + Math.sin(h.dir) * Math.min(7, d), 0, h.z + Math.cos(h.dir) * Math.min(7, d));
      near.y = surf(near.x, near.z) + .5; hit.y = surf(hit.x, hit.z) + .5;
      const end = d < 29 ? hit : near;
      beam.position.copy(eye); beam.lookAt(end); beam.scale.set(1 + Math.sin(L.clock * 40) * .12, 1, eye.distanceTo(end));
      if (Math.random() < .5) ctx.emit(hit.x, hit.y, hit.z, ['#ffffff', '#ff2d6a'], { n: 2, speed: 3, up: 3, size: .2 });
    });
  }

  /* ---------- sky, lava, fires, the two tables ---------- */
  const SKIES = ['#66404a', '#7a2c1c', '#22145a'];
  function scenery(dt, b, glow) {
    const t = L.clock;
    G.lavaTex.offset.set((t * .008) % 1, (t * .013) % 1); G.fallTex.offset.y = (t * .22) % 1;
    G.lavaMat.color.setScalar(glow); G.fallMat.color.setScalar(glow * (.9 + Math.sin(t * 6) * .1));
    const d = G.dummy; let n = 0;
    for (const [x, h, z] of G.fires) for (let k = 0; k < 6; k++) {
      const u = (t * 1.3 + k / 6 + x * .13) % 1, s = (1 - u) * .62 * (h < 1.2 ? .85 : 1.1) * glow;
      d.position.set(x + Math.sin(k * 2.3 + t * 3) * .22 * (1 - u), h + .65 + u * 1.5, z + Math.cos(k * 1.7 + t * 2) * .22 * (1 - u)); d.rotation.set(0, t + k, .2); d.scale.setScalar(Math.max(.001, s)); d.updateMatrix();
      G.flames.setMatrixAt(n, d.matrix); G.flames.setColorAt(n, col(u < .25 ? '#fff0a0' : u < .6 ? '#ffa01e' : '#e0380a')); n++;
    }
    G.flames.count = n; G.flames.instanceMatrix.needsUpdate = true; G.flames.instanceColor.needsUpdate = true;
    G.ashAt.forEach((a, k) => { const x = ((a.x + t * a.v + 70) % 140) - 70; d.position.set(x, a.y, a.z); d.rotation.set(0, 0, 0); d.scale.set(a.s, a.s * .5, a.s * .4); d.updateMatrix(); G.ash.setMatrixAt(k, d.matrix); });
    G.ash.instanceMatrix.needsUpdate = true;
    // which table this goblin stands at: the floor, the sky and the fog all change with it
    const two = S.phase === 3 && !(S.trans > TR[3] - 1.4), which = two ? L.world + 1 : 0;
    G.floors.forEach((f, k) => f.visible = k === which);
    const sky = col(SKIES[which]), stage = G.stage;
    const q = G.snapSky ? 1 : 1 - Math.exp(-14 * dt);
    stage.background?.isColor && stage.background.lerp(sky, q); stage.fog?.color.lerp(sky, q);
    G.snapSky = false;
    // embers on the wind
    L.ember += dt * 16;
    while (L.ember >= 1) { L.ember -= 1; ctx.emit(rand(-18, 18), rand(-1, 1), rand(-18, 14), which === 2 ? ['#c8a0ff', '#8ae8ff'] : ['#ff8a1f', '#ffd23d'], { n: 1, speed: .6, up: 2.4, g: -.6, life: 2.4, size: .12 }); }
  }

  /* ---------- the golden marker ---------- */
  function setWeak(b) {
    const tg = b.target, live = !b.dead && !(b.intro > 0) && !S.trans;
    const open = live && (S.phase < 4 ? S.win > 0 : S.open >= 1 && L.sinceRam > .7);
    if (!open) {
      G.mark.visible = false; L.weakOn = false;
      flashGem(false);
      tg.visible = false; tg.x = 0; tg.y = -60; tg.z = BZ; tg.r = .1;
      return;
    }
    const [x, z] = S.phase === 4 ? JEWEL_DOWN : jewelAt(), y = surf(x, z);
    tg.visible = true; tg.x = x; tg.y = y; tg.z = z; tg.r = 1.7; tg.height = 3;
    if (!L.weakOn) {
      L.weakOn = true; tone(880, 1320, .12, 'triangle', .12); tone(1175, 1760, .14, 'triangle', .12, .1);
      ctx.floatText(x, y + 4.4, z, 'HIT IT!', '#ffe14d');
      talk('jewel', 'Nib', 'He smacked himself silly! Bonk the fallen jewel!', NIB);
    }
    G.mark.visible = true; G.mark.position.set(x, y, z);
    if (tg.flashT > 0 && L.flashEnd < L.clock) L.flashEnd = L.clock + .09;
    const hurt = L.clock < (L.flashEnd ?? 0);
    G.markArrow.position.y = 4.4 + Math.abs(Math.sin(L.clock * 5)) * .6; G.markArrow.rotation.y = Math.sin(L.clock * 2) * .5; G.markArrow.scale.setScalar(hurt ? .95 : .66);
    G.markRing.scale.setScalar(tg.r * (hurt ? 1.14 : 1 + Math.sin(L.clock * 7) * .06)); G.markFill.scale.setScalar(tg.r);
    flashGem(hurt);
  }
  function flashGem(on) {
    if (!!G.flashed === on) return;
    if (!on) { for (const [m, mat] of G.flashed) m.material = mat; G.flashed = null; return; }
    G.flashed = [];
    G.gem.traverse(o => { if (o.isMesh) { G.flashed.push([o, o.material]); o.material = G.flashMat; } });
  }

  /* ---------- sounds, lines and set moments: every device plays its own from the state ---------- */
  function cues(b) {
    const key = S.move + ':' + S.seq;
    if (S.move && key !== L.cueKey) {
      L.cueKey = key; L.cueT = -1;
      const move = MOVES[S.move].key;
      if (move === 'scythe') tone(200, 900, .9, 'sawtooth', .1);
      if (move === 'grab' || move === 'both') for (let k = 0; k < 4; k++) tone(130, 90, .07, 'square', .12, k * .14);
      if (move === 'spikes' || move === 'both') for (let k = 0; k < 6; k++) tone(520 + k * 110, 520 + k * 110, .08, 'triangle', .09, k * .12);
      if (move === 'gaze') tone(90, 1400, 1.2, 'sine', .16);
      if (move === 'eruption') tone(50, 130, 1.1, 'sawtooth', .18);
      if (move === 'wall') { tone(300, 70, 1.3, 'square', .14); if (S.hand === L.world) ctx.callout?.('THE DOOR, OR ROLL!'); }
      if (move === 'nobody') { ctx.callout?.(S.hand === L.world ? 'NOBODY EATS! ROLL!' : 'NOBODY EATS! STAY PUT!'); for (let k = 0; k < 4; k++) tone(180 + k * 70, 160 + k * 70, .3, 'sawtooth', .18, k * .38); }
    }
    if (!S.move) return;
    const move = MOVES[S.move].key, t = S.t, prev = L.cueT; L.cueT = t;
    const at = v => prev < v && t >= v;
    const w = move === 'nobody' ? WARN.B[0] : move === 'gaze' || move === 'scythe' || move === 'wall' ? warnOf('H') : move === 'grab' ? Math.max(warnOf('M'), 1) : warnOf('M');
    if (move === 'coins' || !at(w)) return;
    if (move === 'grab' || move === 'both') for (const [x, z] of [[S.ax, S.az], ...(second() ? [[S.bx, S.bz]] : [])]) { const y = surf(x, z); ctx.shake(.45); ctx.ring(x, y + .05, z, '#ffffff', 3.6, .35); ctx.emit(x, y + .3, z, ['#ffd23d', '#c8a0ff', '#fff'], { n: 34, speed: 8, up: 5, size: .28 }); ctx.fx?.shock?.(x, y + .5, z, '#c8a0ff', 3); tone(90, 28, .45, 'sawtooth', .22); }
    if (move === 'scythe') { tone(1500, 90, .7, 'sawtooth', .18); ctx.shake(.25); }
    if (move === 'eruption') { ctx.shake(.6); tone(70, 30, 1.2, 'sawtooth', .24); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; ctx.emit(Math.sin(a) * 15, 0, CZ + Math.cos(a) * 15, ['#ff5a1f', '#ffd23d'], { n: 6, speed: 3, up: 11, size: .34 }); } }
    if (move === 'gaze') tone(1800, 200, 1.6, 'square', .1);
    if (move === 'wall') { ctx.shake(.5); tone(120, 40, 1.4, 'sawtooth', .22); }
    if (move === 'nobody') { ctx.shake(.9); ctx.flash?.(S.hand ? '#8a4aff' : '#ff5a1f'); tone(70, 22, 1.2, 'sawtooth', .3); }
  }

  const PHASE_LINES = [null, null,
    [['THE GOLD TIDE', 'His hoard floods the floor', '#ffd23d'], [.4, 'Mordax', 'Everything you could not carry. Swim in it.', HIM], [2.5, 'Nib', 'Keep moving or we sink! The tall dunes hide us from his eyes!', NIB]],
    [['TWO TABLES', 'Every Roll changes table', '#b06bff'], [.4, 'Mordax', 'One table for me. One for those who go without.', HIM], [2.4, 'Nib', 'Same table twice! ROLL to swap. Look before you flip!', NIB]],
    [['CHAIRS! COME HOME!', 'Ride one into the crown', '#ffe14d'], [.2, 'Nib', 'CHAIRS! Come HOME!', NIB], [1.8, 'Mordax', 'Sit down! SIT! You are MINE!', HIM]]
  ];
  function transition(b, isHost) {
    if (!S.trans) { L.transAt = 99; return; }
    const t = TR[S.phase] - S.trans, prev = L.transAt ?? -1; L.transAt = t;
    const at = v => prev < v && t >= v, lines = PHASE_LINES[S.phase];
    if (!lines) return;
    if (at(.02) && t < 1) { ctx.banner(...lines[0]); tone(60, 240, 1.3, 'sawtooth', .24); tone(90, 40, 1.6, 'square', .14, .15); ctx.shake(.8); }
    for (const [when, who, text, color] of lines.slice(1)) if (at(when) && t < when + .5) ctx.say?.(who, text, color);
    if (S.phase === 2 && at(.9)) { ctx.shake(1); ctx.flash?.('#ffd23d'); tone(1200, 200, 1.8, 'triangle', .14); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; ctx.emit(Math.sin(a) * 13, 0, CZ + Math.cos(a) * 13, ['#ffd23d', '#ffc83d', '#fff6c8'], { n: 14, speed: 5, up: 10, size: .34 }); } }
    if (S.phase === 3 && at(2.2)) { ctx.flash?.('#ffffff'); ctx.shake(1.1); tone(1600, 80, .9, 'square', .18); for (let k = 0; k < 4; k++) ctx.ring(0, .1, CZ, k % 2 ? '#ff5a1f' : '#b06bff', 4 + k * 3.4, .5 + k * .15); }
    if (S.phase === 4 && at(.6)) for (let k = 0; k < 5; k++) tone([330, 392, 440, 523, 659][k], [330, 392, 440, 523, 659][k], .3, 'square', .12, k * .16);
    if (isHost && (S.phase === 3 || S.phase === 4) && at(TR[S.phase] - .5)) soup();
  }

  /* ---------- the entrance and the goodbye ---------- */
  function entrance(b, dt) {
    const k = clamp((3.4 - b.intro) / 3.4, 0, 1), rise = ramp(k, .12, .68);
    const P = posing(b);
    const down = (1 - rise) * 30;
    P.sink = down; P.crown.y = lerp(-13, 10.4, ramp(k, .14, .66)); P.gem.y = P.crown.y - 1.6;
    P.hands.forEach((h, i) => { const up = ramp(k, .5 + i * .06, .82 + i * .06); h.y = lerp(-13, h.y, up) + Math.sin(up * Math.PI) * 6; h.curl = lerp(-.2, .5, ramp(k, .82, .92)); });
    P.narrow = k < .66 ? .04 : ramp(k, .66, .74) * (1 + Math.sin(ramp(k, .76, .94) * Math.PI) * .6);
    P.glare = ramp(k, .66, .72) * (1 - ramp(k, .72, .95)) + .2; P.lookX = 0; P.lookZ = 20;
    G.snap = true;
    applyPose(P, b, dt);
    const once = (name, when) => { if (k >= when && !L.said[name]) { L.said[name] = 1; return true; } return false; };
    if (once('i0', .03)) tone(160, 30, 1.6, 'sawtooth', .22);
    if (once('i1', .18)) { tone(40, 90, 2.4, 'sawtooth', .26); ctx.shake(.7); }
    if (once('i2', .3)) talk('in1', 'Mordax', 'Someone always goes without. Shall it be you?', HIM);
    if (once('i3', .66)) { ctx.shake(1); tone(130, 40, 1.8, 'sawtooth', .28); tone(196, 196, 1.2, 'square', .12); tone(233, 233, 1.2, 'square', .1); tone(277, 277, 1.2, 'square', .1); for (let n = 0; n < 4; n++) ctx.ring(0, .1, -12, GOLD, 4 + n * 4, .4 + n * .18); }
    if (once('i4', .82)) talk('in2', 'Nib', 'Not today. Not anybody.', NIB);
    if (k > .15 && k < .75 && Math.random() < dt * 28) ctx.emit(rand(-12, 12), rand(-6, -2), rand(-22, -16), ['#ff5a1f', '#ffd23d', '#2a1020'], { n: 3, speed: 3, up: 12, size: .42 });
    return lerp(1, .14, ramp(k, 0, .12)) + .86 * ramp(k, .66, .92);
  }

  function deathScene(b, dt) {
    const d = b.dead, prev = L.deadT ?? 0; L.deadT = d;
    const at = v => prev < v && d >= v;
    const P = posing(b), fall = ramp(d, 1.5, 2.55), shudder = Math.sin(d * 47) * .12 * (1 - fall);
    P.crown.x = shudder * 4; P.crown.y = lerp(lerp(P.crown.y, 13, ramp(d, 0, 1.2)), .6, fall * fall); P.crown.z = lerp(BZ, BZ + 2, fall); P.tiltZ = shudder + fall * .2; P.tiltX = -.11 + fall * .2; P.crownSpin = ramp(d, .2, 2.5) * .5;
    P.sink = fall * 15; P.lean += fall * .25;
    P.hands.forEach((h, i) => { const s = i ? 1 : -1; h.x = lerp(h.x, s * 13, ramp(d, 0, 1)); h.y = lerp(lerp(h.y, 9 + shudder * 8, ramp(d, 0, 1)), -8, fall); h.curl = 1.2 + shudder * 4; });
    P.gem.y = lerp(9, -9, fall); P.narrow = d < 1.5 ? .5 + Math.abs(Math.sin(d * 11)) : lerp(.6, .05, fall); P.glare = d < 1.5 ? .9 : .1; P.angry = 1 - fall;
    P.allJewels = d < 2 && Math.sin(d * 25) > 0;
    applyPose(P, b, dt);
    // rays out of the crown, then he comes apart into what he took
    G.rays.visible = d > .8 && d < 3.2;
    G.rays.position.set(0, lerp(8, 2, fall), BZ + 3);
    G.rays.children.forEach((a, i) => { a.visible = i < (d - .8) * 12; a.rotation.z = d * (i % 2 ? 1.2 : -.9); a.scale.setScalar(d < 2.6 ? 1 : 1 + (d - 2.6) * 2); });
    G.rayMat.opacity = .5 * (1 - ramp(d, 2.6, 3.2));
    const burst = d > 2.55;
    for (const o of [G.mx, G.crown, G.pendant, G.scythe, ...G.hands.flatMap(h => [h.upper, h.fore, h.elbow, h.hand])]) o.visible = !burst && o !== G.scythe;
    if (at(.05)) { ctx.banner('THE CROWN IS EMPTY', 'The chairs are going home', '#ffe14d'); tone(400, 50, 1.4, 'sawtooth', .24); ctx.shake(.9); }
    for (const [v, f] of [[.45, 300], [.95, 420], [1.45, 560]]) if (at(v)) { tone(f, f * .35, .3, 'square', .18); ctx.shake(.5); ctx.fx?.shock?.(rand(-6, 6), rand(5, 13), -13, '#fff0a0', 2.6); }
    if (at(2.55)) {
      ctx.flash?.('#ffffff'); ctx.shake(1.5); tone(60, 20, 2.2, 'sawtooth', .34); tone(523, 1046, .7, 'triangle', .14, .3);
      ctx.fx?.pillar?.(0, -6, BZ + 2, '#fff0a0', 4, 44, 1.4);
      for (let k = 0; k < 6; k++) ctx.ring(0, .2 + k * .2, -10, ['#ffffff', GOLD, VIOLET][k % 3], 6 + k * 4, .5 + k * .16);
      for (let k = 0; k < 8; k++) ctx.emit(rand(-10, 10), rand(2, 13), rand(-22, -12), [GOLD, '#fff', VIOLET, '#ffe48a'], { n: 34, speed: 13, up: 9, life: 2, size: .4 });
    }
    if (d > 2.55 && d < 4.6 && Math.random() < dt * 30) ctx.emit(rand(-12, 12), rand(9, 13), rand(-12, 8), [GOLD, GOLD_L], { n: 1, speed: .5, up: 0, g: 6, life: 1.6, size: .24 });
    G.king.visible = d > 2.55;
    if (G.king.visible) {
      const land = ramp(d, 2.55, 3.1);
      G.king.position.set(0, (1 - land) * 7, -3.5); G.king.scale.set(1.25, 1.25 * (1 - Math.sin(clamp((d - 3.1) * 4, 0, 1) * Math.PI) * .2), 1.25);
      G.king.rotation.y = Math.sin(clamp(d - 3.4, 0, 1) * 6) * .25;
    }
    if (at(3.15)) { tone(200, 80, .2, 'square', .14); ctx.emit(0, .3, -3.5, ['#e8d8c8', '#c8b0a0'], { n: 24, speed: 4, up: 2, size: .24 }); talk('out1', 'Mordax', 'Someone always goes without. I only choose who.', HIM); }
    if (at(4.25)) { talk('out2', 'Nib', 'Then budge up. You can have mine.', NIB); for (let k = 0; k < 3; k++) tone([523, 659, 784][k], [523, 659, 784][k], .6, 'triangle', .12, k * .14); }
  }

  /* =====================================================================================================
     ONE FRAME
     ===================================================================================================== */
  function frame(b, dt, isHost) {
    if (!G) return;
    L.clock += dt;
    const intro = b.intro > 0, dead = b.dead > 0;
    const list = crew();
    L.myPeer = ctx.party()[0]?.peer;
    L.slot = list.findIndex(q => q.peer === L.myPeer);
    for (const q of list) {                       // which way the others are walking, for the chairs they ride
      const was = L.seenAt[q.peer];
      if (was && Math.hypot(q.x - was[0], q.z - was[1]) > .02) { L.faces[q.peer] = Math.atan2(q.x - was[0], q.z - was[1]); L.seenAt[q.peer] = [q.x, q.z]; }
      else if (!was) L.seenAt[q.peer] = [q.x, q.z];
    }
    if (isHost && !L.wasHost) {                   // taking over mid-fight: pick up where the state says we are
      L.cool = .8; L.winOpen = S.open >= 1 && S.phase < 4; L.side = SIDE[tier()]; L.alive = {};
    }
    L.wasHost = isHost;
    const was = S.win;
    if (!dead && !intro) {
      S.pt = Math.min(999, S.pt + dt);
      if (S.trans) S.trans = Math.max(0, S.trans - dt);
      if (S.move) S.t += dt * pace();
      if (S.coin) S.ct += dt;
      if (S.phase < 4) {
        if (S.win > 0) S.win = Math.max(0, S.win - dt);
        else if (S.open > 0 && S.open < 1) S.open = Math.min(1, S.open + dt / .7);
      }
      if (isHost) hostTurn(b, dt);
    }
    // what follows is the same on every device, worked out from the state
    if (was > 0 && S.win <= 0 && S.phase < 4) L.lockShown = L.clock + 2.5;
    if (S.phase < 4 && S.open >= .5 && !L.slammed) {          // the jewel lands on the floor
      L.slammed = true;
      const [x, z] = jewelAt(), y = surf(x, z);
      ctx.shake(.9); ctx.flash?.('#fff0a0'); ctx.ring(x, y + .05, z, '#ffffff', 5, .35); ctx.ring(x, y + .05, z, GOLD, 8, .55); ctx.emit(x, y + .4, z, ['#ffd23d', '#fff6c8', '#ff3a7a'], { n: 60, speed: 9, up: 7, size: .3 }); ctx.emit(0, 9, -10, [GOLD, '#fff', '#ff3a7a'], { n: 80, speed: 11, up: 6, size: .34 }); ctx.fx?.shock?.(x, y + .6, z, '#ffd23d', 3.6); tone(80, 30, .6, 'sawtooth', .26); tone(1600, 90, .7, 'square', .16);
      ctx.callout?.('RIGHT IN THE CROWN!');
    }
    if (!(S.open > 0)) L.slammed = false;
    if (S.phase === 4 && S.open >= 1) {
      if (L.sinceRam === 0) {
        ctx.callout?.('CRACK!'); ctx.shake(1.3); ctx.flash?.('#fff0a0'); tone(1600, 100, .6, 'square', .2); tone(70, 25, 1.2, 'sawtooth', .28); ctx.ring(RAM[0], .2, RAM[1], '#ffffff', 5, .3); ctx.emit(RAM[0], 1.4, RAM[1], [GOLD, '#fff', '#ff3a7a'], { n: 90, speed: 11, up: 9, size: .34 }); ctx.fx?.shock?.(0, 2, RAM[1], '#ffd23d', 2.6);
        talk('rammed', 'Nib', 'It cracked! The jewel fell! One more bonk!', NIB);
      }
      L.sinceRam += dt;
    } else L.sinceRam = 0;
    b.invuln = dead ? 0 : S.trans ? S.trans : (S.phase < 4 ? S.win > 0 : S.open >= 1) ? 0 : .2;

    G.stage.fog && (G.stage.fog.near = 46, G.stage.fog.far = 150);
    b0 = !dead && !intro && !S.trans;
    let glow = 1;
    if (intro) glow = entrance(b, dt);
    else if (dead) {
      b.x = 0; b.z = CZ + 1;
      if (!L.dead) { L.dead = true; S.move = 0; S.trans = 0; S.win = 0; S.coin = 0; S.riders = 0; S.sideT = -1; G.mark.visible = false; L.buried = false; L.sink = 0; if (L.lifted) { ctx.me.y = 0; ctx.me.vy = 0; L.lifted = false; } S.phase = 4; S.open = 1; L.sinceRam = 9; G.snap = false; }
      deathScene(b, dt);
    } else {
      applyPose(posing(b), b, dt);
      localGoblin(b, dt);
      judge(dt);
      cues(b);
      rideCues();
      transition(b, isHost);
    }
    const me = ctx.me;
    hero.value.set(me.x, me.y + (me.giant > 0 || me.formT > 0 ? 1.2 : .75), me.z, intro || dead || me.dead > 0 ? 0 : me.giant > 0 || me.formT > 0 ? 3 : 2);

    // the flood
    const f = dead ? 0 : flood();
    G.tide.visible = G.coins.visible = f > .02;
    if (G.tide.visible) shapeTide(f);
    scenery(dt, b, glow);
    drawDangers();
    if (!intro && !dead) drawRide(dt, list); else { G.gem.scale.setScalar(1); G.wheel.count = 0; }
    drawChairs(b, list);
    drawBeams();
    // who stands at which table
    if (S.phase === 3 && !S.trans && !dead) list.forEach((q, k) => {
      if (!q.alive || k > 3) return;
      const mine = q.peer === L.myPeer, x = mine ? me.x : q.x, z = mine ? me.z : q.z, hex = (mine ? L.world : worldOf(q)) ? '#c890ff' : '#ff8a3a';
      for (let n = 0; n < 16; n++) { const a = n / 16 * TAU + L.clock * 1.5; dot(G.worldRings, x + Math.sin(a) * .72, .13, z + Math.cos(a) * .72, .22, .05, .12, hex, a); }
    });
    // on the gold a goblin can all but vanish (a gold one does): a dark and white ring marks each
    else if (flood() > .5 && !dead) list.forEach((q, k) => {
      if (!q.alive || k > 3) return;
      const mine = q.peer === L.myPeer, x = mine ? me.x : q.x, z = mine ? me.z : q.z;
      for (let n = 0; n < 14; n++) {
        const a = n / 14 * TAU + L.clock * 1.2;
        for (const [r, size, hex, lift] of [[.8, .34, '#24062e', .28], [.8, .2, mine ? '#ffffff' : '#8ae8ff', .31]]) { const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; dot(G.worldRings, px, surf(px, pz) + lift, pz, size, .05, size, hex, a); }
      }
    });
    // sinking: a dark pit closing round your own feet
    if (L.still > .45 && !dead && me.dead <= 0) {
      const k = clamp((L.still - .45) / .4 + L.sink, 0, 2) / 2, y = surf(me.x, me.z) + .22;
      for (let n = 0; n < 22; n++) { const a = n / 22 * TAU; dot(G.edge, me.x + Math.sin(a) * (1.5 - k * .8), y, me.z + Math.cos(a) * (1.5 - k * .8), .2 + k * .2, .08, .2 + k * .2, k > .5 && Math.sin(L.clock * 20) > 0 ? '#ffffff' : '#3a1c00', a); }
      if (L.buried) for (let n = 0; n < 3; n++) dot(G.blocks, me.x, me.y + 1.9 + n * .001, me.z, n ? .18 : .5, n ? .5 : .18, .18, '#ffffff', L.clock * 4 + n);
    }
    setWeak(b);
    for (const p of [G.fill, G.edge, G.ghost, G.blocks, G.worldRings]) flushPool(p);
    G.links.visible = G.links.count > 0;
  }

  /* =====================================================================================================
     THE FRAMEWORK'S HOOKS
     ===================================================================================================== */
  function start(b) {
    dispose();
    const stage = stageOf();
    G = { stage, root: new THREE.Group(), own: [], tex: [], cur: {}, snap: true, snapSky: true, flashed: null, dummy: new THREE.Object3D(), d2: new THREE.Object3D(), m1: new THREE.Matrix4(), v1: new THREE.Vector3(), v2: new THREE.Vector3(), v3: new THREE.Vector3() };
    G.geo = {
      unit: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CircleGeometry(1, 40), hoop: new THREE.RingGeometry(.88, 1, 48), plane: new THREE.PlaneGeometry(1, 1),
      pillar: new THREE.CylinderGeometry(16.3, 13.5, 14, 56), lake: new THREE.CircleGeometry(90, 40)
    };
    stage.add(G.root);
    reset();
    S.seed = 1 + Math.abs((b.aspect ?? 0) * 17 + Math.round(b.max ?? 0)) % 97;
    Object.assign(L, {
      clock: 0, myPeer: ctx.party()[0]?.peer, wasHost: ctx.isHost(), said: {}, cool: 1, side: SIDE[0], deck: [], deaths: 0, alive: {}, winOpen: false,
      world: 0, dodge: 0, wasDead: false, sink: 0, still: 0, buried: false, choke: 0, lifted: false, riding: false, h: 0, v: 0, rx: 0, rz: 0, hop: 0, slot: 0, trail: {}, ramAt: -9, bellAt: -9, wasOut: false, wasRams: 0, wasMine: false, px: ctx.me.x, pz: ctx.me.z, hit: new Set(), srcAt: {}, sinceRam: 0, weakOn: false, flashT: 0, flashEnd: 0,
      cueKey: '', cueT: 0, transAt: 99, slammed: false, lockShown: 0, deadT: 0, deadChairs: null, dead: false, ember: 0, faces: {}, seenAt: {}, tall: false, wide: false
    });
    G.me = { y: ctx.me.y, vy: ctx.me.vy };
    buildArena(); buildCrater(); buildMordax(); buildTide(); buildProps();
    seeHim([G.crown, G.scythe, ...G.hands.flatMap(h => [h.upper, h.fore, h.elbow, h.hand])]);
    b.x = 0; b.y = 0; b.z = BZ; b.invuln = 0;
    Object.assign(b.target, { visible: false, x: 0, y: -60, z: BZ, r: .1 });
    // longer sight lines: this is a crater, not a dungeon room
    if (stage.fog) { G.fog = [stage.fog.near, stage.fog.far, stage.fog.color.clone()]; stage.fog.near = 46; stage.fog.far = 150; }
    if (stage.background?.isColor) G.bg = stage.background.clone();
    const before = stage.onBeforeRender;
    G.before = before;
    stage.onBeforeRender = (renderer, s, camera, target) => { before?.call(stage, renderer, s, camera, target); if (!camera.isPerspectiveCamera) return; L.wide = camera.aspect > 1.7; L.tall = camera.aspect < 1; if (camera.far < 230) { camera.far = 230; camera.updateProjectionMatrix(); } };
    frame(b, 0, false);
  }

  function damageIn(b, dmg) {                      // host: what a blow is really allowed to take
    if (!b || b.dead || b.intro > 0 || S.trans || !(dmg > 0)) return 0;
    if (S.phase === 4) return S.open >= 1 ? b.hp : 0;
    if (!(S.win > 0)) {
      if (L.clock - (L.clang ?? -9) > 1) { L.clang = L.clock; ctx.floatText(0, 7, -9, 'CLANG', '#cfd8ea'); }
      return 0;
    }
    const gate = gateHp(b);
    let d = clamp(dmg, .0112 * b.max, .035 * b.max);
    d = Math.max(0, Math.min(d, S.allow * b.max, b.hp - gate));
    if (d > 0 && b.hp - d - gate < .025 * b.max) d = b.hp - gate;    // a last sliver goes with the blow, not into a window of its own
    S.allow = Math.max(0, S.allow - d / b.max);
    if (S.allow <= .001 || b.hp - d <= gate + .5) {
      if (S.win > .5) { S.win = .5; ctx.floatText(0, 7, -9, 'HE PULLS BACK', '#ffffff'); tone(160, 70, .5, 'sawtooth', .14); }
    }
    return d;
  }

  const state = () => [S.phase, r2(S.trans), S.move, r2(S.t), S.seq, S.ax, S.az, S.bx, S.bz, r2(S.win), r3(S.allow), r2(S.open), S.seed, r2(S.pt), S.coin, r2(S.ct), S.riders, S.hand, S.chairs, S.sideT, S.sideDir, S.wc];
  function apply(b, n) {
    if (!Array.isArray(n) || n.length < 22 || !n.every(Number.isFinite)) return;
    const [phase, trans, move, t, seq, ax, az, bx, bz, win, allow, open, seed, pt, coin, ct, riders, hand, chairs, sideT, sideDir, wc] = n;
    const changed = phase !== S.phase;
    if (changed) { S.phase = clamp(phase | 0, 1, 4); S.trans = clamp(trans, 0, TR[S.phase]); L.transAt = -1; S.pt = pt; }
    else {
      if (Math.abs(trans - S.trans) > .3 || !trans) S.trans = clamp(trans, 0, TR[S.phase]);
      if (Math.abs(pt - S.pt) > .3) S.pt = pt;
    }
    if (seq !== S.seq || move !== S.move || changed) { S.move = MOVES[move] ? move : 0; S.t = t; }
    else if (Math.abs(t - S.t) > .3) S.t = t;
    if (!win || Math.abs(win - S.win) > .3) S.win = win;
    if (!open || open >= 1 || Math.abs(open - S.open) > .3) S.open = clamp(open, 0, 1);
    if (!(coin % 2) || !(S.coin % 2) || Math.abs(ct - S.ct) > .2) S.ct = ct;
    Object.assign(S, { seq: seq | 0, ax, az, bx, bz, allow, seed: seed | 0, coin: coin | 0, riders: riders | 0, hand: hand ? 1 : 0, chairs: chairs | 0, sideT, sideDir, wc: wc | 0 });
  }

  function dispose() {
    if (!G) return;
    const stage = G.stage;
    flashGem(false);
    stage.remove(G.root);
    const seen = new Set();
    G.root.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    for (const g of Object.values(G.geo)) if (!seen.has(g)) g.dispose();
    G.own.forEach(m => m.dispose()); G.tex.forEach(t => t.dispose());
    if (G.fog && stage.fog) { stage.fog.near = G.fog[0]; stage.fog.far = G.fog[1]; stage.fog.color.copy(G.fog[2]); }
    if (G.bg && stage.background?.isColor) stage.background.copy(G.bg);
    stage.onBeforeRender = G.before ?? (() => {});
    if (L.lifted) { ctx.me.y = G.me.y; ctx.me.vy = G.me.vy; L.lifted = false; }
    G = null;
  }

  const flaring = () => S.phase === 3 && S.move === ID.nobody && S.t <= WARN.B[0] + .1;      // a whole table is about to be hit
  function hud(b) {
    if (b?.dead) return 'The chairs march home';
    if (b?.intro > 0) return 'Mordax rises...';
    const list = crew(), slot = list.findIndex(q => q.peer === L.myPeer), name = w => w ? 'HOLLOW' : 'EMBER';
    if (S.phase === 4) return S.trans ? 'The chairs break loose!' : S.open >= 1 ? 'BONK the fallen jewel!' : slot >= 0 && riderChair(slot) >= 0 ? 'RAM THE CROWN!' : 'Ride a chair into the crown!';
    if (S.trans) return S.phase === 2 ? 'The hoard is rising!' : 'The table splits in two!';
    if (L.buried) return 'BURIED! ROLL OUT!';
    if (S.win > 0) return 'BONK THE CROWN JEWEL!';
    if (S.open > 0) return 'Right in the crown!';
    // NOBODY EATS and the walls are usually cast while everyone is riding: they outrank the jewel
    if (flaring() && S.hand === L.world) return 'ROLL! Leave this table!';
    if (S.phase === 3 && S.move === ID.wall && S.hand === L.world && -12.2 + Math.max(0, S.t - warnOf('H')) * 7 * CLOCK[tier()] < ctx.me.z + 1) return 'WALL! Use the door, or Roll';
    if (coinsOut()) {
      if (riderCoin(slot) < 0) return S.ct < 0 ? 'He is bowling his coins...' : 'HOP ON a rolling coin!';
      if (S.phase === 3 && L.world !== bitOf()) return flaring() && S.hand === bitOf() ? `WAIT! ${name(bitOf())} is burning` : `ROLL: the jewel is in ${name(bitOf())}`;
      return `Steer! RAM THE JEWEL ${ramsOf()}/${need()}`;
    }
    if (flaring()) return 'Stay at this table!';
    if (S.phase === 2 && S.move === ID.gaze) return 'Get behind a tall dune!';
    if (S.phase === 2 && L.still > .5) return 'Keep moving or you sink!';
    if (L.clock < L.lockShown) return 'He reels the jewel back...';
    return 'Dodge! His coins come next';
  }

  return {
    id: 'mordax', gate: 'voidking', setPiece: true,
    name: 'Mordax, the Hollow Crown', title: 'Someone always goes without', color: VIOLET, hp: 4200, radius: 3, height: 22, speed: 0, final: false, moves: [],
    deathTime: DEATH, outcomes: ['down'],
    make: () => ({ root: new THREE.Group(), world: true, pose() {} }),
    custom: {
      layout(N) {
        const at = i => (i - (N - 1) / 2) * 1.5, cell = v => Math.floor(v / 1.5 + (N - 1) / 2 + .5);
        return { open: (i, j) => Math.hypot(at(i), at(j) - CZ) <= RAD, start: [cell(0), cell(12)], boss: [cell(0), cell(BZ)] };
      },
      theme: { sky: SKIES[0], brick: [90, 50, 62], floor: [96, 66, 76], flame: ['#ff5a1f', '#ffd23d'], light: [1, .7, .5], base: [.7, .55, .6], air: ['#ffb070', '#ff6a3a', '#b06bff'], pattern: 'tiles', wallH: 0, noTorch: true, noOuter: true, leaf: true },
      song: {                                       // a greedy organ
        bpm: 172, wave: 'sawtooth',
        lead: [0, null, 0, 1, 0, null, 8, null, 7, null, 6, null, 7, 8, 11, 12, 0, null, 0, 1, 0, null, 13, 12, 11, 8, 7, 6, 7, null, null, null],
        bass: [-24, -12, -24, -12, -23, -11, -23, -11, -18, -6, -19, -7, -16, -4, -13, -1]
      },
      start,
      update: (b, dt, isHost) => frame(b, dt, isHost),
      state, apply, dispose, damageIn,
      // for tests and bots: would standing at x,z (at height y, which tells the table) be a mistake `ahead` s from now?
      danger(x, z, ahead = 0, y) {
        if (!G) return false;
        const world = S.phase === 3 ? y === undefined ? L.world : y > .015 ? 1 : 0 : 0;
        return shapes(ahead).some(h => hurtsIn(h, world) && touches(h, x, z));
      },
      info: () => ({ phase: S.phase, move: MOVES[S.move]?.key ?? null, win: r2(S.win), open: r2(S.open), step: S.wc }),
      // where the things a player can see are, for tests and bots
      peek: () => ({
        ride: coinsOut() ? { t: S.ct, rams: ramsOf(), need: need(), bit: bitOf(), jewel: jewelSwing(S.ct), ahead: jewelSwing(S.ct + .5), riders: [0, 1, 2, 3].map(riderCoin), coins: Array.from({ length: coinCount() }, (_, k) => ({ ...coinAt(k, S.ct), taken: taken(k), next: coinAt(k, S.ct + .4) })), h: L.h, v: L.v } : null,
        jewel: { x: jewelAt()[0], z: jewelAt()[1] }, world: L.world, buried: !!L.buried, still: L.still, trans: S.trans,
        chairs: S.phase === 4 ? Array.from({ length: NCHAIR }, (_, k) => marchAt(k, S.pt)) : [], riding: [0, 1, 2, 3].map(riderChair), ram: { x: RAM[0], z: RAM[1] }, rammed: S.phase === 4 && S.open >= 1
      }),
      hud,
      outcome: () => 'down',
      // behind the goblin, high enough to read the floor and tipped up so the crown fills the sky
      camera(b) {
        const win = S.win > 0 || S.open > 0;
        const c = S.phase === 4 ? { dist: 15.5, pitch: .6, lift: 2.4 } : coinsOut() && riderCoin(L.slot) >= 0 ? { dist: 16.5, pitch: .68, lift: 1.8 } : win ? { dist: 13, pitch: .56, lift: 2.2 } : S.phase === 3 ? { dist: 14.5, pitch: .62, lift: 2.6 } : S.phase === 2 ? { dist: 15, pitch: .66, lift: 2.4 } : { dist: 14, pitch: .47, lift: 3.5 };
        return { dist: c.dist + (L.wide ? 1.5 : 0) + (L.tall ? 7 : 0), pitch: c.pitch, lift: c.lift, yaw: 0, track: 0 };
      },
      // the entrance and the goodbye have their own camera; returns false the rest of the time
      shot(b, camera) {
        const tall = camera.aspect < 1;
        if (b.dead > 0) {
          const end = ramp(b.dead, 3, 4.3), k = ramp(b.dead, 0, 1.2), back = tall ? 8.5 : 4.2;
          camera.position.set(lerp(Math.sin(b.dead * .6) * 4, 0, end), lerp(lerp(9, 11, k), tall ? 4.6 : 2.9, end), lerp(lerp(22, tall ? 34 : 24, k), -3.5 + back, end));
          camera.lookAt(0, lerp(lerp(9, 6, ramp(b.dead, 1.6, 2.6)), 1.1, end), lerp(-18, -3.5, end));
          return true;
        }
        if (b.intro > .5) {
          const k = clamp((3.4 - b.intro) / 2.9, 0, 1), e = ease(k);
          camera.position.set(lerp(-9, 0, e), lerp(7, 11, e), lerp(21, tall ? 36 : 26, e));
          // down into the dark lava first, then up with the crown, and in to the eyes
          camera.lookAt(0, lerp(lerp(1, 9.5, ramp(k, .15, .65)), 7, ramp(k, .8, 1)), lerp(-18, -16, e));
          return true;
        }
        return false;
      }
    }
  };
}
