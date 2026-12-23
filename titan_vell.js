// Vell, the Night Filing: the moth magistrate at the end of the shadow road. His wings are the night.
// P1 the court (stand between lamp and wall and cast a hawk), P2 the court folds flat into a shadow-puppet platformer,
// P3 the floor only exists where lantern light falls, then a finisher with three endings: ghost, con or riot.
// Same shape as createFinale: every pose, platform, pool and danger comes from the few numbers in state(),
// so guests draw exactly what the host plays and each device moves and judges only its own goblin.
// The camera must use custom.camera(b) during the fight and custom.shot(b, camera) for entrance and death.
// The host must call custom.damageIn(b, dmg) -> dmg before the boss loses hp.
// Optional ctx extras, all safe to leave out: status, has, say, banner, drop, warningFx, fx.*

export function createTitan(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS;
  const TAU = Math.PI * 2, CZ = 1.5, RAD = 13.5, BZ = -21, DEATH = 5.4, TR = [0, 0, 3.6, 3.6, 3], PACE = [1, 1, 1.1, 1.2, 1], REST = [0, .6, .45, .3, .6];
  const NIGHT = '#201848', NIGHT_B = '#2a2060', VEIN = '#4a3884', VIOLET = '#c8a0ff', CREAM = '#f0e0b8', AMBER = '#ffcc55', RED = '#d8404a', INK = '#140e26', PLUM = '#3a2a5c';
  const GOLD = '#ffc83d', GOLD_D = '#b8801c', WOOD = '#8a4a34', WOOD_D = '#5e3028', FUR = '#a48cd0', FUR_D = '#7a62a8', ROBE = '#a02c50', ROBE_D = '#701a3a', WIG = '#eee8f6', WIG_D = '#c4bcd8';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a, b) => a + Math.random() * (b - a), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const rnd = (a, b = 0) => { let h = Math.imul((a | 0) + 1, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const inside = (x, z, r) => { const dz = z - CZ, d = Math.hypot(x, dz); return d > r ? [x * r / d, CZ + dz * r / d] : [x, z]; };
  const stageOf = () => ctx.scene?.isScene ? ctx.scene : ctx.stage?.isScene ? ctx.stage : ctx.scene ?? ctx.stage;      // the real THREE scene: it owns fog

  let G = null;                                   // everything built for the fight
  const S = { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: 4, bz: 6, win: 0, allow: 0, open: 0, seed: 1, pt: 0, spots: 0, jars: 0, pick: 0 };
  const L = {};
  const tone = (...a) => ctx.tone?.(...a), shake = a => ctx.shake?.(a);
  const banner = (...a) => ctx.banner?.(...a), floatAt = (x, y, z, t, c) => ctx.floatText?.(x, y, z, t, c);
  const emit = (...a) => ctx.emit?.(...a), ring = (...a) => ctx.ring?.(...a);
  const talk = (key, who, text, color) => { if (!L.said[key]) { L.said[key] = 1; ctx.say?.(who, text, color); } };
  const vellSays = (key, text) => talk(key, 'Magistrate Vell', text, VIOLET), nibSays = (key, text) => talk(key, 'Nib', text, '#7dff8a');
  const goblins = () => Math.max(1, ctx.party().length);
  const relief = () => [1, 1, .95, .9][Math.min(3, goblins() - 1)];

  /* ================================================ the shape of the fight ================================================
     Everything here is a pure function of state, so the same question gives the same answer on every device. */

  // P2: the paper screen. Screen-down is +z. `feet` is where a goblin's shoes are: me.z + FEET.
  const FEET = .5, ROWS = [9.5, 6.9, 4.3, 1.7, -.9, -3.5, -6.1], FALL = 10.9, SIDE_X = 9.2;
  // [home x, surface z, half width, slide, furniture]
  const LEDGES = [[0, 9.5, 6.5, 0, 'bench'], [-6, 6.9, 2.2, 1.1, 'chair'], [6, 6.9, 2.2, 1.1, 'desk'], [0, 4.3, 2.6, 2.2, 'books'], [-5.6, 1.7, 2.4, 1.3, 'clock'],
    [5.6, 1.7, 2.4, 1.3, 'table'], [0, -.9, 2.8, 1.8, 'shelf'], [-5.2, -3.5, 2.2, 1.2, 'stool'], [5.2, -3.5, 2.2, 1.2, 'trunk'], [0, -6.1, 3.2, 0, 'mantel']];
  const ledgeX = (k, pt) => LEDGES[k][0] + LEDGES[k][3] * Math.sin(pt * .55 + rnd(S.seed, k) * TAU);
  const RIBBONS = [[-3.3, 9.5, 4.3], [3.3, 4.3, -.9], [-2.4, -.9, -6.1]];
  const rowOf = feet => ROWS.reduce((a, b) => Math.abs(b - feet) < Math.abs(a - feet) ? b : a);

  // P3: a small dais that never goes out, and three pools that wander
  const POOL = 3.8, DAIS = 2.8;
  const snuffAt = pt => { if (pt < 8) return null; const c = Math.floor((pt - 8) / 9), u = pt - 8 - c * 9; return u < 5.5 ? { c, u, k: Math.floor(rnd(S.seed + 9, c) * 3) } : null; };
  const poolHome = (k, pt) => {
    const a = k / 3 * TAU + rnd(S.seed, 30 + k) * .7 + pt * .16 * (k === 1 ? -1 : 1), r = 5.3 + 1.4 * Math.sin(pt * .31 + k * 2.1);
    return [Math.sin(a) * r, CZ + Math.cos(a) * r];
  };
  const poolAt = (k, pt) => { const [x, z] = poolHome(k, pt), s = snuffAt(pt); return { x, z, r: s && s.k === k && s.u >= 1.5 ? 0 : POOL, blink: !!(s && s.k === k && s.u < 1.5) }; };
  const litAt = (x, z, pt, win = S.win) => {
    if (Math.hypot(x, z - CZ) < (win > 0 ? 7 : DAIS)) return true;
    for (let k = 0; k < 3; k++) { const p = poolAt(k, pt); if (p.r && Math.hypot(x - p.x, z - p.z) < p.r) return true; }
    return false;
  };

  // the opener: paw spots to stand on (P1 between the floor lamp and the wall, P3 riding in the pools)
  const LAMP = [0, 7.2], SCREEN_Z = -12.2;
  const spotCount = () => S.phase === 3 ? Math.min(3, Math.max(2, goblins())) : Math.min(4, Math.max(2, goblins()));
  const spotAt = (k, pt = S.pt) => {
    if (S.phase === 3) { const [x, z] = poolHome(k, pt); return [x, z - 1.2]; }
    const flip = rnd(S.seed, 50 + S.jars) < .5 ? -1 : 1, o = [[-2.6, 3.6], [3.2, 1.4], [-4.4, -.8], [4.8, 4.2]][k];
    return [o[0] * flip + (rnd(S.seed + k, 60 + S.jars) - .5) * 1.6, o[1] + (rnd(S.seed + k, 70 + S.jars) - .5) * 1.2];
  };
  const hawkRow = () => ROWS[1 + Math.floor(rnd(S.seed, 80 + S.jars) * 3)];
  const hawkLedge = () => { const r = hawkRow(), list = LEDGES.map((l, k) => k).filter(k => LEDGES[k][1] === r); return list[Math.floor(rnd(S.seed, 90 + S.jars) * list.length)]; };
  const hawkAt = (pt = S.pt) => { const k = hawkLedge(); return { x: clamp(ledgeX(k, pt), -7.2, 7.2), s: LEDGES[k][1] }; };
  const onHawk = (x, feet, pt = S.pt) => { const h = hawkAt(pt); return Math.abs(x - h.x) < 2.2 && feet <= h.s + .2 && feet > h.s - 2; };

  // the finisher
  const doorZ = () => ctx.has?.('moth_cloak') ? 8.4 : 13.3, LEDGER = [-7.6, 3.6];

  /* ---------- the attacks: each is a short list of strikes, computed from state ---------- */
  // warn times per tier and phase; never less than it takes to walk out of the mark
  const WARN = { L: [1, .9, .8], M: [1.2, 1.05, .95], H: [1.4, 1.25, 1.15], B: [1.7, 1.7, 1.7] }, DMG = { L: 12, M: 18, H: 26, B: 32 };
  const warnFor = (tier, half) => Math.max(WARN[tier][clamp(S.phase - 1, 0, 2)], .25 + (half + .38) / 4.3);
  const lane = (at, x, z, dir, len, width, tier, knock, color, fx, tag) => ({ kind: 'lane', at, x: r1(x), z: r1(z), dir: r2(dir), len, width, W: r2(warnFor(tier, width / 2)), dmg: DMG[tier], knock, color, fx, tag });
  const own = (kind, at, tier, o) => ({ kind, at, W: WARN[tier][clamp(S.phase - 1, 0, 2)], dmg: DMG[tier], knock: 6, travel: 0, ...o });
  const flip = () => rnd(S.seed, S.seq) < .5 ? -1 : 1;
  const two = () => goblins() > 1;
  // a second row on the paper: the other goblin's if it is far enough off, else two rows away
  const apart = (row, other) => two() && Math.abs(other - row) > 4 ? other : rowOf(row > 2 ? row - 5.2 : row + 5.2);

  const MOVES = [null,
    { key: 'gust', recover: .9,                   // wings draw back, dust points: two lanes that shove
      strikes() {
        const f = flip();
        if (S.phase === 2) return [S.az, apart(S.az, S.bz)].map((row, k) => own('front', k * .5, 'L', { row, side: k ? -f : f, speed: 9, travel: 2.4, tag: 'gust', knock: 14 }));
        const sx = 9 * f, other = two() ? [S.bx, S.bz] : [S.ax + (S.ax > 0 ? -8.5 : 8.5), S.az];      // both land together: one Roll covers them
        return [[sx, S.ax, S.az], [-sx, ...other]].map(([x, tx, tz]) => lane(0, x, -12.3, Math.atan2(tx - x, tz + 12.3), 27, 4, 'L', 15, '#cdb8ff', 'vell-gust', 'gust'));
      } },
    { key: 'whip', recover: .8,                   // one antenna coils, then a curved front lashes across: Roll through it
      strikes() {
        const f = flip();
        if (S.phase === 2) return [own('arc', 0, 'M', { x: 22 * f, z: S.az - .8, dir: Math.atan2(-f, 0), half: .2, r0: 12, r1: 33, speed: 11, travel: 1.9, tag: 'whip' })];
        const one = (at, sx, tx, tz) => own('arc', at, 'M', { x: sx, z: -12, dir: r2(Math.atan2(tx - sx, tz + 12)), half: .72, r0: 1.5, r1: 29, speed: 11, travel: 2.5, tag: 'whip' });
        return two() && S.phase > 1 ? [one(0, 7 * f, S.ax, S.az), one(1.8, -7 * f, S.bx, S.bz)] : [one(0, 7 * f, S.ax, S.az)];      // the second comes once the Roll is ready again
      } },
    { key: 'hands', recover: 1,                   // the jars rattle and finger shadows reach along the floor
      strikes() {
        const f = flip();
        if (S.phase === 2) {                     // never two rows next to each other: a jump always lands somewhere safe
          const rows = [S.az], extra = [apart(S.az, S.bz), S.az - 5.2, S.az + 5.2, S.az - 10.4, S.az + 10.4];
          for (const r of extra) if (rows.length < 3 && r <= 9.6 && r >= -6.2 && rows.every(q => Math.abs(q - r) > 4)) rows.push(rowOf(r));
          return rows.map((row, k) => own('row', k * .35, 'M', { row, side: k % 2 ? -f : f, travel: .12, tag: 'hand' }));
        }
        const aim = (x, tx, tz) => Math.atan2(tx - x, tz + 12.3);
        const a = aim(-3.5 * f, S.ax, S.az), b = two() ? aim(3.5 * f, S.bx, S.bz) : a + .42 * f;
        return [lane(0, -3.5 * f, -12.3, a, 27, 2.4, 'M', 8, '#8a5ad8', 'vell-hand', 'h1'), lane(.25, 3.5 * f, -12.3, b, 27, 2.4, 'M', 8, '#8a5ad8', 'vell-hand', 'h2'), lane(.5, 0, -12.3, aim(0, S.ax, S.az) - .4 * f, 27, 2.4, 'M', 8, '#8a5ad8', 'vell-hand', 'h3')];
      } },
    { key: 'scissor', recover: 1,                 // the monocles flash and two beams close like scissors: safe between them
      strikes() {
        const f = flip(), base = Math.atan2(S.ax, S.az + 12.5), mid = clamp(base + .29 * f, -.8, .8);
        return [-1, 1].map(s => own('beam', 0, 'H', { x: s * .4, z: -12.5, from: r2(mid + s * 1.15), to: r2(mid + s * .18), travel: 1.7, len: 30, tag: 'beam' + s }));
      } },
    { key: 'jars', recover: .9,                   // jars wobble at one edge, then roll down their lanes
      strikes() {
        const f = flip();
        if (S.phase === 2) return [S.az, apart(S.az, S.bz)].map((row, k) => own('jar', k * .7, 'M', { row, side: k ? -f : f, speed: 8, travel: 2.9, tag: 'jar' + k }));
        const z1 = clamp(S.az, -7, 11.5), z2 = two() && Math.abs(S.bz - z1) > 3.4 ? clamp(S.bz, -7, 11.5) : (z1 > 2 ? z1 - 5.6 : z1 + 5.6), z3 = z1 > 2 ? z1 - 10.4 : z1 + 10.4;
        return [z1, z2, z3].filter(z => z > -10 && z < 13.6).map((z, k) => { const s = k % 2 ? -f : f; return lane(k * .45, 14 * s, z, -s * Math.PI / 2, 28, 2.3, 'M', 11, '#ff9a5a', 'vell-jar', 'j' + k); });
      } },
    { key: 'comb', recover: .7,                   // a comb shadow slides in: its teeth sweep the screen, one tooth is missing
      strikes() {
        const i = ROWS.indexOf(rowOf(S.az)), gap = ROWS[i <= 0 ? 1 : i >= ROWS.length - 1 ? i - 1 : i + (flip() > 0 ? 1 : -1)];
        return [own('comb', 0, 'H', { gap, side: flip(), speed: 8, travel: 2.7, tag: 'comb' })];
      } },
    { key: 'contempt', recover: 1,                // both eyes wide: everything outside one ring goes dim
      strikes() {
        return [{ kind: 'safe', at: 0, x: S.bx, z: S.bz, r: 4, W: r2(Math.max(1.9, .25 + (Math.max(...ctx.party().filter(q => q.alive).map(q => Math.hypot(q.x - S.bx, q.z - S.bz)), 4) - 4 + .38) / 4.3)), dmg: DMG.B, knock: 4, color: '#ffd86a', fx: 'safe', tag: 'contempt' }];
      } }
  ];
  const ID = Object.fromEntries(MOVES.map((m, i) => [m?.key, i]));
  const DECK = [null,
    ['hands', 'gust', 'whip', 'jars', 'scissor', 'hands', 'jars', 'whip', 'gust', 'scissor'],
    ['comb', 'jars', 'whip', 'hands', 'comb', 'gust', 'jars', 'hands'],
    ['scissor', 'hands', 'contempt', 'whip', 'gust', 'scissor', 'hands', 'contempt', 'whip']];

  const pace = () => S.win > 0 ? .4 : PACE[S.phase];
  function strikes() {                            // the strikes of the move in play, worked out once per move
    if (!S.move) return [];
    const key = S.move + ':' + S.seq + ':' + S.phase + ':' + S.ax + ':' + S.az + ':' + S.bx + ':' + S.bz + ':' + goblins();
    if (L.strikeKey !== key) { L.strikeKey = key; L.strikes = MOVES[S.move].strikes(); }
    return L.strikes;
  }
  const landsAt = s => s.at + s.W * pace();       // on the move clock
  const moveEnd = () => strikes().reduce((v, s) => Math.max(v, landsAt(s) + (s.travel ?? 0) * pace()), 0);

  const tooth = (feet, gap) => ROWS.some(r => r !== gap && feet > r - 1.2 && feet <= r + .2);     // the comb bites at every ledge but one

  // would strike s catch a goblin at (x, z) when the move clock reads tc? z is the goblin's own z.
  function caught(s, x, z, tc, pad = 0) {
    const k = pace(), u = (tc - landsAt(s)) / k;       // seconds since it landed
    if (s.kind === 'lane' || s.kind === 'safe') {
      if (u < -.09 || u > .09) return false;
      if (s.kind === 'safe') return Math.hypot(x - s.x, z - s.z) > s.r - pad;
      const dx = x - s.x, dz = z - s.z, a = dx * Math.sin(s.dir) + dz * Math.cos(s.dir), v = dx * Math.cos(s.dir) - dz * Math.sin(s.dir);
      return a > -.3 && a < s.len && Math.abs(v) < s.width / 2 + .35 + pad;
    }
    if (u < 0 || u > s.travel + .02) return false;
    const feet = z + FEET;
    if (s.kind === 'row') return feet <= s.row + .25 && feet > s.row - 1.1;
    if (s.kind === 'front') return Math.abs(x - s.side * (10.5 - s.speed * u)) < .45 + pad && feet <= s.row + .25 && feet > s.row - 1.5;
    if (s.kind === 'jar') return Math.abs(x - s.side * (10.8 - s.speed * u)) < .75 + pad && feet <= s.row + .25 && feet > s.row - 1.15;
    if (s.kind === 'comb') return Math.abs(x - s.side * (10.5 - s.speed * u)) < .45 + pad && tooth(feet, s.gap);
    if (s.kind === 'arc') { const dx = x - s.x, dz = z - s.z, r = Math.min(s.r1, s.r0 + s.speed * u); return Math.abs(Math.hypot(dx, dz) - r) < .42 + pad && Math.abs(wrap(Math.atan2(dx, dz) - s.dir)) < s.half; }
    if (s.kind === 'beam') {
      const a = lerp(s.from, s.to, ease(u / s.travel)), dx = x - s.x, dz = z - s.z, along = dx * Math.sin(a) + dz * Math.cos(a);
      return along > 0 && along < s.len && Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < .45 + pad;
    }
    return false;
  }

  /* ================================================ models ================================================ */
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  function note(b) { G.boxes += b.size; }
  // a merged blocky model; `see` pieces dissolve when they come between the camera and the goblin
  function model(parent, build, { x = 0, y = 0, z = 0, see = false, dense = 1, lit: lm, glow: gm } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l); note(b); note(l);
    const a = b.mesh(g, lm ?? (see ? M.world : M.body)), c = l.mesh(g, gm ?? (see ? M.worldGlow : M.glow));
    for (const m of [a, c]) if (m) m.userData.noShadow = true;
    return g;
  }
  // our own copy of an engine material, so it can be darkened when the lamps go out
  function tintable(base) {
    const mat = new base.constructor({ vertexColors: true, map: kit.atlas });
    mat.onBeforeCompile = base.onBeforeCompile; mat.customProgramCacheKey = base.customProgramCacheKey;
    G.own.push(mat); return mat;
  }
  function flat(color, o = {}) { const m = new THREE.MeshBasicMaterial({ color, ...o }); G.own.push(m); return m; }
  const soft = (color, opacity, add = true) => flat(color, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
  function mesh(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  const ball = (b, x, y, z, r, c, kind = 'plain') => { b.box(x, y, z, r * 2, r * 1.2, r * 1.2, c, kind); b.box(x, y, z, r * 1.2, r * 2, r * 1.2, c, kind); b.box(x, y, z, r * 1.2, r * 1.2, r * 2, c, kind); b.box(x, y, z, r * 1.62, r * 1.62, r * 1.62, c, kind); };
  function instanced(parent, build, count, mat) {          // one merged shape, many copies
    const b = kit.builder(1); build(b); G.boxes += b.size * count;
    const tmp = new THREE.Group(), src = b.mesh(tmp, mat), m = new THREE.InstancedMesh(src.geometry, mat, count);
    m.frustumCulled = false; m.userData.noShadow = true; parent.add(m); return m;
  }
  const D = new THREE.Object3D(), C = new THREE.Color(), V = new THREE.Vector3(), W = new THREE.Vector3();
  function place(im, i, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rz = 0, rx = 0) { D.position.set(x, y, z); D.scale.set(sx, sy, sz); D.rotation.set(rx, ry, rz); D.updateMatrix(); im.setMatrixAt(i, D.matrix); }

  // flat shapes drawn fresh every frame (telegraphs, puppets, shadows): three instanced boxes, nothing allocated
  function batch(parent, cap, mat) {
    const im = new THREE.InstancedMesh(G.geo.box, mat, cap); im.frustumCulled = false; im.userData.shared = true; im.userData.noShadow = true;
    for (let i = 0; i < cap; i++) { place(im, i, 0, -50, 0, .01); im.setColorAt(i, C.set('#000000')); }
    im.count = 0; parent.add(im);
    return { im, cap, n: 0 };
  }
  function put(B, x, y, z, sx, sy, sz, color, ry = 0, rz = 0) {
    if (B.n >= B.cap) return;
    place(B.im, B.n, x, y, z, sx, sy, sz, ry, rz); B.im.setColorAt(B.n, C.set(color)); B.n++;
  }
  // a flat line on the floor from a to b
  const stroke = (B, ax, az, bx, bz, w, color, y = .19) => put(B, (ax + bx) / 2, y, (az + bz) / 2, w, .03, Math.hypot(bx - ax, bz - az), color, Math.atan2(bx - ax, bz - az));
  const flush = B => { B.im.count = B.n; B.im.instanceMatrix.needsUpdate = true; if (B.im.instanceColor) B.im.instanceColor.needsUpdate = true; B.n = 0; };

  /* ---------- the Court of Small Shadows ---------- */
  function buildArena() {
    const court = G.court = group(G.root), set = G.set = group(G.root), ground = group(G.root);
    // parquet in rings of wedges; neighbours sit a hair apart so nothing flickers
    const floor = group(ground, 0, 0, CZ), b = kit.builder(.7), l = kit.builder(.7);
    b.box(0, -.06, 0, 3.4, .1, 3.4, '#b07c4c', 'wood', 0, .785);
    for (let r = 1.4, row = 0; r < RAD - .1; r += 1.52, row++) {
      const out = Math.min(RAD, r + 1.56), n = Math.round(TAU * out / 1.7);
      for (let k = 0; k < n; k++) {
        const a = (k + row * .5) / n * TAU, mid = (r + out) / 2, w = TAU * out / n + .04;
        b.box(Math.sin(a) * mid, -.05 + (k % 2) * .004 + row * .001, Math.cos(a) * mid, w, .1, out - r, ['#a06e44', '#8a5836', '#b27e4e', '#7c4c30'][(row % 2) * 2 + (k % 2)], 'wood', 0, a);
      }
    }
    // the court's seal: a lamp and its two little scales, inlaid in the middle
    for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; l.box(Math.sin(a) * 2.7, .005, Math.cos(a) * 2.7, .46, .02, .14, '#d8a84a', 'plain', 0, a); }
    l.box(0, .012, .1, .2, .02, 2.6, '#d8a84a'); l.box(0, .012, -.9, 3, .02, .18, '#d8a84a'); l.box(0, .016, 1.4, 1.3, .02, .3, '#d8a84a');
    for (const s of [-1, 1]) { l.box(s * 1.4, .014, -.45, .08, .02, .9, '#d8a84a', 'plain', 0, s * .4); l.box(s * 1.4, .014, -.45, .08, .02, .9, '#d8a84a', 'plain', 0, -s * .4); l.box(s * 1.4, .018, 0, 1, .02, .24, '#e8c068'); }
    l.box(0, .022, -1.4, .5, .02, .5, '#fff0b0', 'plain', 0, .785);
    note(b); note(l);
    const fm = b.mesh(floor, M.body); fm.receiveShadow = true; fm.userData.noShadow = true; fm.position.y = .03;
    const lm = l.mesh(floor, M.glow); lm.userData.noShadow = true; lm.position.y = .036;
    // boards out past the rim, the brass edge of the court, so there is never a gap to see through
    G.wallLit = tintable(M.body); G.wallGlow = tintable(M.glow);
    model(ground, (b, l) => {
      for (let r = RAD, row = 0; r < 44; r += 2.9, row++) {
        const n = Math.round(TAU * (r + 2.9) / 3.4);
        for (let k = 0; k < n; k++) { const a = (k + row * .37) / n * TAU; b.box(Math.sin(a) * (r + 1.45), -.05 + (k % 2) * .004 + row * .001, Math.cos(a) * (r + 1.45), TAU * (r + 2.9) / n + .05, .1, 2.96, ['#4c2c3a', '#402434', '#543240'][(k + row) % 3], 'wood', 0, a); }
      }
      for (let k = 0; k < 72; k++) { const a = k / 72 * TAU; l.box(Math.sin(a) * (RAD + .12), .075, Math.cos(a) * (RAD + .12), 1.24, .05, .3, k % 2 ? '#e8b850' : '#c89434', 'plain', 0, a); b.box(Math.sin(a) * (RAD + .55), .08, Math.cos(a) * (RAD + .55), 1.3, .14, .52, WOOD_D, 'wood', 0, a); }
    }, { y: .016, z: CZ, dense: .4, lit: G.wallLit, glow: G.wallGlow });      // a hair above the game's own tiles
    // four great lanterns
    for (const [a, h] of [[.93, 7.4], [-.93, 7.4], [2.25, 3.8], [-2.25, 3.8]]) {
      model(set, (b, l) => {
        b.box(0, .2, 0, 2, .45, 2, WOOD_D, 'wood'); b.box(0, .6, 0, 1.3, .4, 1.3, GOLD_D, 'metal'); b.box(0, h / 2, 0, .36, h, .36, GOLD_D, 'metal'); b.box(0, h * .55, 0, .62, .24, .62, GOLD, 'metal');
        b.box(0, h + .1, 0, 1.7, .24, 1.7, GOLD, 'metal'); b.box(0, h + 2.05, 0, 2, .26, 2, GOLD, 'metal'); b.box(0, h + 2.35, 0, 1.3, .34, 1.3, GOLD_D, 'metal'); b.box(0, h + 2.7, 0, .36, .4, .36, GOLD, 'metal');
        for (const x of [-.72, .72]) for (const z of [-.72, .72]) b.box(x, h + 1.08, z, .18, 1.74, .18, GOLD_D, 'metal');
        l.box(0, h + 1.08, 0, 1.3, 1.72, 1.3, '#ffc45a'); l.box(0, h + 1.02, 0, .7, 1, 1.45, '#fff0b0'); l.box(0, h + 1.02, 0, 1.45, 1, .7, '#fff0b0');
      }, { x: Math.sin(a) * (h > 5 ? 15.6 : 16.8), z: CZ - Math.cos(a) * (h > 5 ? 15.6 : 16.8), see: true });
    }
    // the judge's bench: he looms over it, and it hides everything below his robe
    model(set, (b, l) => {
      b.box(0, 1.5, 0, 27, 3, 2.4, WOOD, 'wood'); b.box(0, 3.15, .1, 28, .34, 3, WOOD_D, 'wood'); b.box(0, .2, .2, 27.6, .4, 2.8, WOOD_D, 'wood');
      b.box(0, 2, 1.05, 8.6, 4, .7, WOOD, 'wood'); b.box(0, 4.15, 1.05, 9.4, .36, 1.2, WOOD_D, 'wood');
      for (let k = -5; k <= 5; k++) if (Math.abs(k) > 1) { const x = k * 2.45; b.box(x, 1.6, 1.25, 1.8, 2, .14, '#a45c3c', 'wood'); b.box(x, 1.6, 1.34, 1.2, 1.35, .08, '#743a2a', 'wood'); l.box(x, 1.6, 1.4, .3, .3, .04, AMBER, 'plain', 0, 0, .785); }
      for (const x of [-13.6, -4.6, 4.6, 13.6]) { b.box(x, 2.1, 1.3, .6, 4.2, .6, WOOD_D, 'wood'); ball(b, x, 4.55, 1.3, .38, GOLD, 'metal'); }
      for (const y of [.55, 2.95]) l.box(0, y, 1.45, 27, .09, .06, '#c89434');
      // a lamp eating a moth: the court crest
      l.box(0, 2.1, 1.46, 2.3, 2.3, .05, '#c89434', 'plain', 0, 0, .785); l.box(0, 2.1, 1.5, 1.7, 1.7, .05, '#3a1830', 'plain', 0, 0, .785); l.box(0, 2.35, 1.54, .6, .9, .04, '#fff0b0'); l.box(0, 1.75, 1.54, 1.2, .2, .04, AMBER); l.box(0, 1.45, 1.54, .3, .5, .04, AMBER);
      for (const s of [-1, 1]) { b.box(s * 9, 3.55, .3, 1.7, .4, 1.2, '#e8dcc0', 'cloth'); b.box(s * 9, 3.82, .3, 1.5, .14, 1.05, RED, 'cloth'); b.box(s * 11.3, 3.6, .2, .6, .6, .6, INK, 'metal'); l.box(s * 11.6, 4.3, .2, .1, 1.1, .1, CREAM, 'plain', 0, 0, -s * .5); }
    }, { z: -14.4, see: true });
    // shelves of jars curving round the back, up into the dark
    const jarAt = [];
    model(set, (b) => {
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
        const a = s * (.98 + i * .19), x = Math.sin(a) * 24, z = CZ - Math.cos(a) * 24, ry = -a, c = Math.cos(ry), sn = Math.sin(ry);
        const box = (u, y, w, wd, h, d, col) => b.box(x + u * c + wd * sn, y, z - u * sn + wd * c, w, h, d, col, 'wood', 0, ry);
        box(0, 7.5, 4.9, -.7, 15, .3, '#2c1826');
        for (const u of [-2.4, 2.4]) box(u, 7.5, .34, 0, 15.4, 1.3, '#6a3a34');
        for (let row = 0; row < 5; row++) { box(0, .5 + row * 3.1, 4.8, 0, .28, 1.3, '#7c4638'); if (row < 4) for (let j = 0; j < 3; j++) jarAt.push([x + (j - 1) * 1.45 * c, .64 + row * 3.1, z - (j - 1) * 1.45 * sn, ry, row, jarAt.length]); }
        box(0, 15.4, 5.3, 0, .5, 1.7, '#8a5444');
      }
    }, { see: true, dense: .5, lit: G.wallLit });
    const n = jarAt.length;
    G.shelfGlow = instanced(set, b => { b.box(0, .62, 0, .8, 1.05, .8, '#ffffff'); b.box(0, .62, 0, .96, .8, .6, '#ffffff'); }, n, tintable(M.glow));
    G.shelfCork = instanced(set, b => { b.box(0, 1.22, 0, .66, .18, .66, '#d8d0e8', 'metal'); b.box(0, 1.42, 0, .44, .26, .44, '#c89058', 'wood'); b.box(-.14, .66, .43, .12, .12, .04, '#1a1030'); b.box(.14, .66, .43, .12, .12, .04, '#1a1030'); }, n, G.wallLit);
    jarAt.forEach(([x, y, z, ry, row, i]) => {
      const s = .8 + rnd(i, 3) * .45;
      place(G.shelfGlow, i, x, y, z, s, s, s, ry); place(G.shelfCork, i, x, y, z, s, s, s, ry);
      G.shelfGlow.setColorAt(i, C.set(['#8a6ad8', '#5a8ac8', '#a86ab0', '#6a58b0'][Math.floor(rnd(i, 4) * 4)]).multiplyScalar(1 - row * .16));
    });
    // the wallpaper at the back of the world (and what his wings hide against)
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
    const g2 = cv.getContext('2d'), px = (x, y, w, h, c) => { g2.fillStyle = c; g2.fillRect(x, y, w, h); };
    px(0, 0, 64, 128, '#4a2a52');
    for (let x = 0; x < 64; x += 16) { px(x, 0, 6, 128, '#53305a'); px(x + 2, 0, 1, 128, '#6a4068'); }
    for (let y = 8; y < 128; y += 24) for (let x = 8 + (y % 48 > 8 ? 16 : 0); x < 72; x += 32) {   // medallions that look a little like eyes
      px(x - 7, y - 3, 14, 6, '#62385e'); px(x - 4, y - 6, 8, 12, '#62385e'); px(x - 3, y - 2, 6, 4, '#8a5a6a'); px(x - 1, y - 1, 2, 2, '#c89a5a'); px(x - 1, y + 8, 2, 3, '#7a4a62');
    }
    const fade = g2.createLinearGradient(0, 0, 0, 128); fade.addColorStop(0, 'rgba(16,10,30,1)'); fade.addColorStop(.45, 'rgba(16,10,30,.55)'); fade.addColorStop(1, 'rgba(16,10,30,0)');
    g2.fillStyle = fade; g2.fillRect(0, 0, 64, 128);
    const tex = G.tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(5, 1);
    G.paperWall = flat('#ffffff', { map: tex, fog: false });
    const wall = mesh(set, G.wallGeo = new THREE.PlaneGeometry(130, 52), G.paperWall, 0, 25, BZ - 11); wall.userData.noShadow = true;
    // stars high in the dark
    G.stars = new THREE.InstancedMesh(G.geo.box, flat('#fff0d0', { fog: false }), 90); G.stars.userData.shared = true; G.stars.userData.noShadow = true; G.stars.frustumCulled = false; set.add(G.stars);
    for (let k = 0; k < 90; k++) place(G.stars, k, (rnd(k, 1) - .5) * 90, 17 + rnd(k, 2) * 26, BZ - 10.7, .12 + rnd(k, 3) ** 3 * .34, .12 + rnd(k, 3) ** 3 * .34, .1, 0, .785);
    // the floor lamp of the first opener
    G.lamp = group(court, LAMP[0], 0, LAMP[1]);
    model(G.lamp, (b, l) => {
      b.box(0, .12, 0, 1.1, .24, 1.1, GOLD_D, 'metal'); b.box(0, .9, 0, .16, 1.4, .16, GOLD_D, 'metal');
      b.box(0, 2.05, .5, 1.3, .9, .16, '#7a3050', 'cloth'); for (const s of [-1, 1]) b.box(s * .6, 2.05, .1, .16, .9, .9, '#7a3050', 'cloth'); b.box(0, 2.55, .12, 1.4, .14, 1, GOLD, 'metal');
      l.box(0, 2, -.05, .7, .7, .5, '#fff0b0'); l.box(0, 2, -.35, .5, .5, .12, '#ffffff');
    }, { see: true });
    G.lampCone = mesh(G.lamp, G.geo.cone, soft('#ffb84a', .07), 0, 1.5, -5.4); G.lampCone.rotation.x = -Math.PI / 2; G.lampCone.scale.set(3.4, 10, .9); G.lampCone.userData.shared = true;
    // the witness screen that rises from the bench, and the shadows on it
    const sc = G.screen = group(court, 0, 0, SCREEN_Z);
    model(sc, (b, l) => {
      l.box(0, 0, -.12, 13.4, 6, .12, '#f2dca8'); l.box(0, 0, -.14, 14, 5.4, .1, '#e4c890');
      b.box(0, 3.15, 0, 14.6, .42, .45, WOOD_D, 'wood'); b.box(0, -3.15, 0, 14.6, .42, .45, WOOD_D, 'wood'); for (const s of [-1, 1]) { b.box(s * 7.15, 0, 0, .42, 6.6, .45, WOOD_D, 'wood'); ball(b, s * 7.15, 3.55, 0, .35, GOLD, 'metal'); }
    }, { see: true });
    G.screenDraw = batch(sc, 220, flat('#ffffff'));
  }

  // a hawk, seen from below, as rows of pixels
  const HAWK = [
    '##........................##', '####....................####', '.#####................#####.', '..#######....##....#######..', '...########.####.########...', '....####################....',
    '......################......', '.........##########.........', '..........########..........', '..........########..........', '.........##########.........', '........####.##.####........', '........##...##...##........'];
  const HAWK_RUNS = [], HAWK_EDGE = [];
  HAWK.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '#') continue;
      let e = i; while (row[e + 1] === '#') e++;
      HAWK_RUNS.push([(i + e + 1) / 2 - row.length / 2, HAWK.length / 2 - j - .5, e - i + 1]);
      i = e;
    }
    for (let i = 0; i < row.length; i++) if (row[i] === '#' && (row[i - 1] !== '#' || row[i + 1] !== '#' || HAWK[j - 1]?.[i] !== '#' || HAWK[j + 1]?.[i] !== '#')) HAWK_EDGE.push([i + .5 - row.length / 2, HAWK.length / 2 - j - .5]);
  });

  function goblinShadow(B, x, y0, h, color, pose) {           // a goblin's silhouette on the upright screen, feet at y0
    const u = h / 10, at = (dx, dy, w, hh, rz = 0) => put(B, x + dx * u, y0 + dy * u, .02 + pose * .002, w * u, hh * u, .04, color, 0, rz);
    at(-1.1, 1.2, 1.3, 2.4); at(1.1, 1.2, 1.3, 2.4); at(0, 3.9, 3.6, 3.2); at(0, 7.2, 4, 3.4); at(0, 9.2, 2.4, .9);
    at(-2.9, 7.6, 2.4, 1, .45); at(2.9, 7.6, 2.4, 1, -.45); at(-2.5, 4.6, .9, 2.8, -.7); at(2.5, 4.6, .9, 2.8, .7);
  }

  /* ---------- P2: the paper screen ---------- */
  function buildPaper() {
    const g = G.paper = group(G.root); g.visible = false;
    // strips that flip over from floorboards to paper, one after another
    const STRIPS = G.stripN = 12;
    G.strips = instanced(g, b => {
      for (let i = 0; i < 11; i++) { const x = -10 + i * 2; b.box(x, .03, 0, 2.02, .06, 1.99, ['#e2c28a', '#dcba82', '#d8b47c'][i % 3], 'cloth'); b.box(x, -.04, 0, 2.02, .07, 1.99, i % 2 ? '#6a4230' : '#7a4c36', 'wood'); }
    }, STRIPS, flat('#ffffff', { vertexColors: true, map: kit.atlas }));
    G.strips.material.onBeforeCompile = M.glow.onBeforeCompile; G.strips.material.customProgramCacheKey = M.glow.customProgramCacheKey;
    const deco = G.paperDeco = group(g);
    // the toy theatre round it: posts, footlights and drawn-back curtains
    model(deco, (b, l) => {
      for (const s of [-1, 1]) {
        b.box(s * 11.4, .5, 1.6, .8, 1, 24, WOOD_D, 'wood'); l.box(s * 10.98, .2, 1.6, .06, .06, 23.6, AMBER);
        for (let k = 0; k < 12; k++) b.box(s * (12.2 + (k % 2) * .25), .45 + (k % 2) * .2, -9.5 + k * 2, 1.2, .9, 2.05, k % 2 ? '#a82c44' : '#841e38', 'cloth');
        for (const z of [-10.4, 13.6]) ball(b, s * 11.4, 1.3, z, .55, GOLD, 'metal');
      }
      b.box(0, .5, -10.5, 23.6, 1, .7, WOOD_D, 'wood'); b.box(0, .4, 13.7, 23.6, .8, .7, WOOD_D, 'wood');
      for (let x = -10; x <= 10; x += 2.5) l.box(x, .86, 13.7, .5, .24, .4, '#fff0b0');
      for (let x = -10; x <= 10.1; x += 1.25) b.box(x, 1.05, -10.3, 1.27, .3, .9 - (Math.abs(x / 1.25) % 2) * .35, '#a82c44', 'cloth');
    }, { dense: .6 });
    // Vell's great shadow on the paper, watching
    model(deco, (b, l) => {
      const c = '#bf9a66', d = '#b08a5a';
      for (const s of [-1, 1]) {
        for (let k = 0; k < 9; k++) l.box(s * (1.1 + k * .98), .005 + k * .001, -2.6 - k * .42 + Math.max(0, k - 6) * .5, 1, .01, 6.6 - Math.abs(k - 4) * .8, k % 2 ? c : '#c4a06c');
        for (let k = 0; k < 6; k++) l.box(s * (1.1 + k * .95), .012, 2.4 + k * .28, .98, .01, 4.6 - k * .62, d);
        for (let k = 0; k < 7; k++) l.box(s * (.8 + k * .52), .018, -6 - k * .34, .46, .01, .3 + (k % 2) * .2, d);
        l.box(s * 6.2, .02, -3.9, 2.2, .01, 2.2, '#a87c4c', 'plain', 0, .785);
      }
      l.box(0, .02, .2, 2.2, .01, 8, d); l.box(0, .025, -4.6, 3.4, .01, 2.8, d);
    }, { y: .08 });
    G.paperEyes = [-1, 1].map(s => { const e = group(deco, s * 1.05, .12, -4.7); model(e, (b, l) => { l.box(0, 0, 0, 1.1, .02, .8, '#ffd86a'); l.box(0, .015, 0, .4, .02, .66, '#3a1a20'); }); return e; });
    // furniture silhouettes; the pale top edge is where you can stand
    G.ledges = LEDGES.map(([, s, hw, , kind]) => {
      const f = group(deco, 0, .11, s);
      model(f, (b, l) => {
        const c = '#2c1836', c2 = '#40244c', box = (x, z, w, d, col = c) => l.box(x, 0, z, w, .06, d, col);
        box(0, .22, hw * 2, .44); l.box(0, .045, .05, hw * 2 + .1, .02, .16, '#fff0c0');
        if (kind === 'bench') { for (const x of [-hw + .4, -hw / 3, hw / 3, hw - .4]) { box(x, .95, .5, 1); box(x, 1.45, .9, .18); } box(0, .8, hw * 2 - 1, .2, c2); }
        else if (kind === 'chair') { for (const x of [-1.7, 1.7]) box(x, 1.05, .26, 1.3); box(0, .7, 3.4, .16, c2); box(-1.95, -.7, .26, 1.5); box(-1.95, -1.55, .5, .3); }
        else if (kind === 'desk') { for (const x of [-1.6, 1.6]) box(x, .95, .9, 1.1); box(0, .65, 2.4, .3, c2); for (const x of [-1.6, 1.6]) l.box(x, .045, .9, .2, .02, .2, AMBER); box(1.5, -.45, .5, .5); box(1.65, -.95, .1, .6); }
        else if (kind === 'books') { for (let k = 0; k < 9; k++) { const h = .7 + rnd(k, 8) * .6; box(-hw + .35 + k * .56, .4 + h / 2, .46, h, k % 2 ? c : c2); l.box(-hw + .35 + k * .56, .045, .7, .26, .02, .08, '#c89434'); } }
        else if (kind === 'clock') { box(0, 1.1, 2, 1.5); box(0, 1.1, 2.4, .9); l.box(0, .045, 1.1, 1.2, .02, 1.2, '#d8b070'); l.box(0, .06, .9, .12, .02, .5, c); l.box(.2, .06, 1.1, .4, .02, .1, c); box(0, 1.95, .3, .5); }
        else if (kind === 'table') { box(0, 1.1, .4, 1.4); box(0, 1.85, 2, .24); box(-1.4, -.35, .9, .7, c2); box(-1.95, -.5, .3, .16, c2); box(-1.4, -.8, .4, .24, c2); }
        else if (kind === 'shelf') { box(-hw + .3, .8, .3, .9); box(hw - .3, .8, .3, .9); box(0, 1.25, hw * 2 - .4, .2); for (let k = 0; k < 5; k++) { box(-1.8 + k * .9, .85, .5, .6, c2); l.box(-1.8 + k * .9, .045, .85, .18, .02, .14, '#fff0b0'); } }
        else if (kind === 'stool') { box(0, .65, 3.2, .4, c2); for (const x of [-1.3, 0, 1.3]) box(x, 1.2, .24, 1.1); }
        else if (kind === 'trunk') { box(0, .85, 4, .9, c2); for (const x of [-1.3, 1.3]) l.box(x, .045, .8, .24, .02, 1.1, '#c89434'); l.box(0, .045, .7, .5, .02, .4, AMBER); }
        else { box(0, .62, hw * 2 - .8, .35, c2); for (const x of [-2.2, 0, 2.2]) { box(x, -.35, .2, .6); l.box(x, .045, -.8, .34, .02, .34, '#ffb02e', 'plain', 0, .785); } }
      }, { dense: .6 });
      return f;
    });
    // ribbons to climb, with the brass weights that hold them still
    G.ribbons = RIBBONS.map(([x, from, to]) => {
      const r = group(deco, x, .1, 0), len = from - to;
      model(r, (b, l) => {
        for (let k = 0; k < len / .5; k++) l.box((k % 4 === 1 ? .07 : k % 4 === 3 ? -.07 : 0), 0, to - .2 + k * .5, .56, .04, .5, k % 2 ? '#d8404a' : '#b82c44');
        for (let k = 1; k < len; k++) l.box(0, .03, to + k, .4, .02, .1, '#ff9a8a');
        ball(l, 0, 0, to - .35, .24, AMBER);
      });
      model(r, (b, l) => { l.box(0, .02, from - .15, .9, .08, .5, '#c89434'); l.box(0, .03, from - .48, .4, .08, .24, '#e8c060'); });
      return r;
    });
  }

  /* ---------- P3: ink, and the lanterns that hold it back ---------- */
  function buildDark() {
    const uni = G.ink = { pools: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, rise: { value: 0 }, time: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: uni, fog: false,
      vertexShader: 'varying vec2 at; void main() { vec4 w = modelMatrix * vec4(position, 1.0); at = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 pools[4]; uniform float rise; uniform float time; varying vec2 at;
        void main() {
          vec2 cell = floor(at * 8.0);
          float dither = mod(cell.x * 2.0 + cell.y * 3.0, 4.0) * 0.25 + mod(cell.x + cell.y * 2.0, 4.0) * 0.0625 + 0.03;
          float d = 99.0;
          for (int i = 0; i < 4; i++) if (pools[i].z > 0.0) d = min(d, length((cell + 0.5) / 8.0 - pools[i].xy) - pools[i].z);
          if (d < 0.0) discard;
          if (rise < dither) discard;
          float wave = sin(at.x * 0.9 + time * 1.3 + sin(at.y * 0.7 - time)) * sin(at.y * 1.1 - time * 0.9);
          vec3 c = vec3(0.045, 0.030, 0.100);
          if (wave > 0.72) c = vec3(0.110, 0.075, 0.215);
          if (d < 0.34) c = vec3(1.0, 0.80, 0.34);
          else if (d < 0.9 && dither > (d - 0.34) * 1.8) c = vec3(0.36, 0.23, 0.30);
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    G.own.push(mat);
    const ink = G.inkMesh = mesh(G.root, G.geo.disc, mat, 0, .072, CZ); ink.rotation.x = -Math.PI / 2; ink.scale.setScalar(44); ink.visible = false; ink.userData.noShadow = true;
    const cone = soft('#ffc860', .075);
    G.poolLamps = [0, 1, 2].map(() => {
      const g = group(G.root);
      model(g, (b, l) => {
        b.box(0, 14, 0, .09, 12, .09, '#8a8098', 'metal'); b.box(0, 8.05, 0, 1.3, .2, 1.3, GOLD, 'metal'); b.box(0, 6.5, 0, 1.1, .18, 1.1, GOLD_D, 'metal');
        for (const x of [-.5, .5]) for (const z of [-.5, .5]) b.box(x, 7.3, z, .12, 1.5, .12, GOLD_D, 'metal');
        l.box(0, 7.3, 0, .84, 1.4, .84, '#ffd878'); l.box(0, 7.3, 0, .46, .8, .95, '#fff6c8'); l.box(0, 7.3, 0, .95, .8, .46, '#fff6c8');
      }, { see: true });
      const c = mesh(g, G.geo.cone, cone, 0, 3.3, 0); c.userData.shared = true; c.scale.set(POOL, 6.4, POOL);
      g.visible = false; return { g, cone: c };
    });
  }

  /* ---------- Vell ---------- */
  // wings are pixel art: an outline, veins from the root, a cream band, stars, and eyes
  const FORE = [[0, -.4], [2.6, 4.6], [7, 9.6], [13.5, 12.8], [19.6, 13.4], [21, 10.4], [19, 8.2], [19.6, 5.6], [16, 4], [16.2, 1.6], [11, .4], [8, -1.8], [3, -1.8]];
  const HIND = [[0, .8], [5, 1.6], [11.5, .4], [14.4, -2.4], [12.4, -4], [12.8, -6.6], [9.6, -7], [10, -10.6], [8, -10.4], [6.6, -7.6], [3, -6.6], [0, -2]];
  const within = (poly, x, y) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) on = !on; } return on; };
  const edgeDist = (poly, x, y) => poly.reduce((v, [ax, ay], i) => {
    const [bx, by] = poly[(i + 1) % poly.length], dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return i === poly.length - 1 && Math.abs(ax) < .1 && Math.abs(bx) < .1 ? v : Math.min(v, Math.hypot(x - ax - dx * k, y - ay - dy * k));
  }, 99);

  function wingPiece(poly, u0, u1, seed, spots) {              // the cells of one hinged piece, merged into runs
    const c = .62, b = kit.builder(.55);
    const ys = poly.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys);
    for (let j = 0, y = lo + c / 2; y < hi; y += c, j++) {
      let run = null;
      const close = () => { if (run) b.box((run.a + run.b) / 2 - u0, y, run.z, run.b - run.a + .03, c + .03, run.d, run.c); run = null; };
      for (let i = Math.round(u0 / c), x = i * c + c / 2; x < u1; i++, x = i * c + c / 2) {
        if (!within(poly, x, y)) { close(); continue; }
        const e = edgeDist(poly, x, y), rr = Math.hypot(x, y + .5), an = Math.atan2(y + .5, x);
        let col = Math.floor(rr / 2.3 + Math.sin(an * 7) * .35) % 2 ? NIGHT : NIGHT_B;
        if (rr > 2 && Math.abs(wrap((an - seed) * 8.5)) < .55 / Math.sqrt(rr / 4)) col = VEIN;
        const scallop = (i + j) % 4 < 2;
        if (e < .5) col = scallop ? '#e6ccff' : '#a878e8';
        else if (e < 1.05) col = scallop ? '#6a48a8' : '#2a1e58';
        else if (e < 1.7) col = Math.sin(an * 22) > -.55 ? CREAM : '#b8a070';
        else if (e < 2.3) col = (i + j) % 2 ? '#7a4a8a' : '#56386e';
        else if (rnd(i + seed * 100 | 0, j + u0 * 7 | 0) < .03) col = '#fff6d8';
        for (const [sx, sy, sr] of spots) { const d = Math.hypot(x - sx, y - sy) / sr; if (d < 1.5) col = d < 1.12 ? PLUM : d < 1.32 ? '#b8a070' : '#56386e'; }
        const z = 0, d = .34;
        if (run && run.c === col) run.b += c; else { close(); run = { a: x - c / 2, b: x + c / 2, c: col, z, d }; }
      }
      close();
    }
    note(b);
    const tmp = new THREE.Group();
    return b.mesh(tmp, G.wingMat).geometry;
  }
  function eyeSpot(parent, x, y, r) {                          // a painted eye that can open
    const g = group(parent, x, y, .22);
    model(g, (b, l) => {
      const c = .36;
      for (let j = -Math.ceil(r / c); j <= r / c; j++) for (let i = -Math.ceil(r / c); i <= r / c; i++) {
        const d = Math.hypot(i * c, j * c) / r;
        if (d > 1.06) continue;
        const col = d > .84 ? CREAM : d > .66 ? RED : d > .42 ? AMBER : d > .3 ? '#ff8a2a' : INK;
        l.box(i * c, j * c, d < .42 ? .08 : 0, c + .02, c + .02, .1, col);
      }
      l.box(r * .18, r * .2, .18, r * .2, r * .2, .06, '#ffffff'); l.box(-r * .14, -r * .16, .18, r * .09, r * .09, .06, '#ffffff');
    }, { glow: G.wingMat });
    return g;
  }
  function buildWings() {
    const eyes = G.wingEyes = [], wings = G.wings = [];
    const make = (poly, cuts, spots, seed, y, z) => {
      const pieces = cuts.slice(0, -1).map((u0, i) => wingPiece(poly, u0, cuts[i + 1], seed, spots.filter(s => s[0] + s[2] * 1.4 >= u0 && s[0] - s[2] * 1.4 < cuts[i + 1])));
      for (const s of [-1, 1]) {
        const side = group(G.vell, s * 1.6, y, z); side.scale.x = s;
        const root = group(side); root.rotation.order = 'YZX';
        const chain = [root];
        pieces.forEach((geo, i) => {
          const seg = i ? group(chain[i - 1], cuts[i] - cuts[i - 1], 0, 0) : root;
          if (i) { seg.rotation.order = 'YZX'; chain.push(seg); }
          const m = mesh(seg, geo, G.wingMat); m.userData.noShadow = true;
          for (const [sx, sy, sr] of spots) if (sx >= cuts[i] && sx < cuts[i + 1]) eyes.push({ g: eyeSpot(seg, sx - cuts[i], sy, sr), order: eyes.length });
        });
        wings.push({ s, side, chain, hind: poly === HIND, y, z });
      }
    };
    make(HIND, [0, 7.44, 15], [[8.4, -3.4, 2.1]], .13, 6.4, -1.9);
    make(FORE, [0, 6.82, 13.64, 22], [[10.4, 6, 2.5], [16.6, 9.8, 1.7]], .31, 7.8, -1.4);
  }

  function buildBody() {
    const body = G.body = group(G.vell);
    model(body, (b, l) => {
      // the striped, furry abdomen, mostly behind the bench
      [[0, 5.6, '#8a70b8'], [-1.3, 5.2, '#4a3670'], [-2.6, 4.4, '#8a70b8'], [-3.9, 3.4, '#4a3670']].forEach(([y, w, c]) => { b.box(0, 2.6 + y, -.4, w, 1.36, w * .72, c, 'fur'); b.box(0, 2.6 + y, -.4, w * .72, 1.36, w, c, 'fur'); });
      // the magistrate's robe, gold trim, ermine collar and white bands
      b.box(0, 4.4, .2, 7.6, 2.4, 4.6, ROBE_D, 'cloth'); b.box(0, 6.2, .2, 8.6, 2, 4.4, ROBE, 'cloth'); b.box(0, 7.9, .1, 9.8, 1.7, 3.8, ROBE, 'cloth');
      for (const s of [-1, 1]) {
        ball(b, s * 4.6, 7.9, .3, 1.35, ROBE, 'cloth');
        b.box(s * 2.5, 6, 2.62, .5, 5.4, .14, GOLD, 'metal', 0, 0, s * .1); b.box(s * 4.1, 3.6, 2.3, 1.7, 1.2, .5, ROBE_D, 'cloth', 0, 0, -s * .25);
        for (let k = 0; k < 6; k++) l.box(s * 2.5 + s * (k * .1 - .25), 8.3 - k * .9, 2.74, .2, .2, .05, '#ffe08a', 'plain', 0, 0, .785);
        b.box(s * .62, 7.3, 2.9, .95, 2.3, .2, '#f6f2e8', 'cloth', 0, 0, s * .09); b.box(s * .76, 5.95, 2.92, .9, .5, .18, '#f6f2e8', 'cloth', 0, 0, s * .12);
      }
      for (let k = -9; k <= 9; k++) { const x = k * .56, y = 8.9 - (1 - (k / 9) ** 2) * .9; b.box(x, y, 2.35 - Math.abs(k) * .07, .6, 1, .8, CREAM, 'fur'); if (k % 3 === 0) b.box(x, y - .1, 2.78 - Math.abs(k) * .07, .18, .42, .06, INK); }
      // the great ruff round his neck
      for (let k = 0; k < 26; k++) { const a = k / 26 * TAU; for (let r = 0; r < 2; r++) ball(b, Math.sin(a) * (2.7 - r * .8), 9.3 + r * .7 + (k % 2) * .25, .5 + Math.cos(a) * (2.2 - r * .7), .55 - r * .08, (k + r) % 2 ? '#e8d8b8' : '#f6ecd4', 'fur'); }
      // the chain his jars hang from
      for (let k = 0; k <= 30; k++) { const u = k / 15 - 1; l.box(u * 4.9, 8.6 - (1 - u * u) * 2.3, 2.5 + (1 - u * u) * 1.4, .32, .3, .24, k % 2 ? AMBER : '#c89434'); }
    }, { dense: .9 });
    // jars on the chain, each with a small shadow looking out
    const n = G.jarN = 9;
    G.neckGlow = instanced(body, b => { b.box(0, -.75, 0, .92, 1.1, .8, '#ffffff'); b.box(0, -.75, 0, .76, 1.1, .96, '#ffffff'); }, n, G.wingMat);
    G.neckCork = instanced(body, b => {
      b.box(0, -.1, 0, .8, .22, .8, '#e8d8a0', 'metal'); b.box(0, .14, 0, .5, .3, .5, '#c89058', 'wood'); b.box(0, -1.36, 0, .8, .16, .8, '#e8d8a0', 'metal');
      b.box(0, -.95, .46, .46, .5, .08, '#241440'); b.box(0, -.6, .47, .34, .3, .08, '#241440');
      for (const s of [-1, 1]) b.box(s * .1, -.58, .53, .1, .1, .03, '#fff8d0');
    }, n, M.glow);
    // thin arms: a gavel in one, a rubber stamp in the other
    const limb = () => model(G.vell, b => { b.box(0, 0, .5, .66, .66, 1, FUR_D, 'fur'); b.box(0, 0, .5, .9, .9, .5, ROBE, 'cloth'); }, { see: true });
    const fore = () => model(G.vell, b => { b.box(0, 0, .5, .5, .5, 1, '#3a2a5c', 'scale'); b.box(0, 0, .9, .86, .86, .14, CREAM, 'fur'); }, { see: true });
    G.arms = [-1, 1].map(s => {
      const upper = limb(), lower = fore(), hand = group(G.vell);
      model(hand, (b, l) => {
        for (let k = -1; k <= 1; k++) { b.box(k * .34, -.2, .45, .24, .26, .9, '#4a3670', 'scale'); b.box(k * .34, -.45, .85, .2, .4, .24, '#4a3670', 'scale'); }
        b.box(0, 0, 0, 1.1, .6, .9, '#4a3670', 'scale');
        if (s > 0) { b.box(0, .9, .3, .34, 2.6, .34, '#b07040', 'wood'); b.box(0, 2.3, .3, 2.5, 1.2, 1.2, '#8a4a30', 'wood'); for (const x of [-1.3, 1.3]) b.box(x, 2.3, .3, .34, 1.45, 1.45, GOLD, 'metal'); }
        else { b.box(0, .5, .3, .5, 1.3, .5, '#b07040', 'wood'); ball(b, 0, 1.35, .3, .42, '#b07040', 'wood'); b.box(0, -.35, .3, 1.7, .5, 1.4, WOOD_D, 'wood'); l.box(0, -.66, .3, 1.5, .14, 1.2, RED); }
      }, { see: true });
      return { s, upper, lower, hand };
    });
    G.neck = model(G.vell, b => { b.box(0, 0, .5, 1.7, 1.7, 1, FUR_D, 'fur'); b.box(0, 0, .3, 2.3, 2.3, .12, '#e8d8b8', 'fur'); b.box(0, 0, .62, 2.1, 2.1, .1, '#e8d8b8', 'fur'); }, { see: true });
  }

  function buildHead() {
    const head = G.head = group(G.vell); head.rotation.order = 'YXZ';
    G.headModel = model(head, (b, l) => {
      b.box(0, 0, -.2, 5.4, 3.8, 3.4, FUR, 'fur'); b.box(0, .2, -.3, 4.4, 4.8, 3, FUR, 'fur'); b.box(0, -.3, -.1, 6, 2.6, 2.8, FUR_D, 'fur');
      b.box(0, -.9, 1.55, 3.2, 1.9, .7, '#c8b4e8', 'fur'); b.box(0, -.25, 1.75, .7, 2, .6, '#c8b4e8', 'fur');
      for (const s of [-1, 1]) {
        b.box(s * 1.72, .3, 1.55, 3, 2.9, .3, '#2a1c4a'); b.box(s * 1.72, 2.05, 1.95, 3, .5, .75, FUR_D, 'fur', 0, 0, -s * .14);
        b.box(s * 1.2, -1.75, 2.05, 2, .5, .5, WIG, 'fur', 0, 0, -s * .3); b.box(s * 2.35, -2.2, 1.9, .8, .4, .4, WIG, 'fur', 0, 0, -s * .65);
        // the compound eyes: domed facets
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
          const d = Math.hypot(i, j); if (d > 3.4) continue;
          l.box(s * 1.72 + i * .39, .3 + j * .39, 1.75 + (3.4 - d) * .16, .37, .37, .2, ['#ffcc55', '#ffb02e', '#ffdd7a', '#f0982a'][(i + 9 + j * 2 + 20) % 4]);
        }
        // a monocle for each, gold rim and hanging chain
        for (let k = 0; k < 22; k++) { const a = k / 22 * TAU; l.box(s * 1.72 + Math.sin(a) * 1.55, .3 + Math.cos(a) * 1.55, 2.66, .48, .24, .2, k % 4 === 1 ? '#fff4c0' : '#d8a838', 'plain', 0, 0, -a); }
        l.box(s * 2.45, 1.05, 2.82, .14, .7, .04, '#ffffff', 'plain', 0, 0, s * .75); l.box(s * 2.62, .62, 2.82, .12, .24, .04, '#ffffff', 'plain', 0, 0, s * .75);
        for (let k = 0; k < 9; k++) l.box(s * (2.9 + Math.sin(k * .5) * .5), -1 - k * .36, 2.4 - k * .08, .16, .24, .12, k % 2 ? '#d8a838' : '#a87c24');
        // wig: a stack of curls down each side
        for (let k = 0; k < 4; k++) { const y = .9 - k * 1.05, x = s * (3.25 + k * .12); b.box(x, y, -.1, 1.25, .86, 2.3 - k * .12, k % 2 ? WIG_D : WIG, 'fur'); b.box(x, y, -.1, 1.55, .56, 1.7, k % 2 ? WIG_D : WIG, 'fur'); l.box(s * (3.9 + k * .12), y, .5, .08, .4, .5, '#8a80a8'); }
        for (let k = 0; k < 11; k++) l.box(s * (3.5 - k * .2), 1.5 + k * .24 + Math.sin(k) * .1, 1.3 - k * .08, .3, .05, .05, '#e8e4ff', 'plain', 0, 0, -s * .8);
        for (let k = 0; k < 7; k++) l.box(s * (3.95 + k * .05), -2.7 - k * .25, .2, .05, .3, .05, '#cfc8e8', 'plain', 0, 0, s * .2);
      }
      for (let k = -4; k <= 4; k++) for (let r = 0; r < 2; r++) { const x = k * .72, y = 2.55 + r * .55 - (k * k) * .045; if (r && Math.abs(k) > 3) continue; ball(b, x, y, .5 - r * .9, .46, (k + r) % 2 ? WIG : WIG_D, 'fur'); }
      for (let k = 0; k < 5; k++) b.box((k - 2) * 1.1, 2.1, -1.75, 1.15, 2 - Math.abs(k - 2) * .3, .5, WIG_D, 'fur');
    }, { see: true, dense: .9 });
    G.pupils = [-1, 1].map(s => { const g = group(head, s * 1.72, .3, 2.5); model(g, (b, l) => { l.box(0, 0, 0, .72, .98, .12, INK); l.box(0, 0, 0, .98, .62, .11, INK); l.box(.2, .24, .08, .24, .24, .06, '#ffffff'); l.box(-.18, -.22, .08, .12, .12, .06, '#ffffff'); }); return g; });
    G.lids = [-1, 1].map(s => { const g = group(head, s * 1.72, 1.72, 2.74); model(g, b => { b.box(0, -.5, 0, 2.7, 1, .22, FUR_D, 'fur'); b.box(0, -1.02, .02, 2.4, .14, .24, '#2a1c4a'); }, { see: true }); return g; });
    // the curled tongue of a moth
    G.prob = group(head, 0, -1.55, 1.9);
    model(G.prob, b => { for (let k = 0; k < 17; k++) { const a = k * .52, r = 1.05 - k * .052; b.box(0, -1.05 + Math.cos(a) * r, .2 + Math.sin(a) * r, .34 - k * .008, .34, .34, k % 2 ? '#e8a84a' : '#c8803a', 'scale', a); } });
    // feather antennae in three joints
    G.ants = [-1, 1].map(s => {
      const segs = [];
      for (let i = 0; i < 3; i++) {
        const seg = i ? group(segs[i - 1], 0, 2.7, 0) : group(head, s * 1.25, 2.7, .2);
        model(seg, (b, l) => {
          b.box(0, 1.4, 0, .32 - i * .06, 2.9, .32 - i * .06, '#c8a868', 'bone');
          for (let k = 0; k < 6; k++) for (const d of [-1, 1]) {
            const len = 1.35 - (i * 6 + k) * .055;
            l.box(d * len * .46, .45 + k * .46 + len * .2, 0, len, .2, .16, k % 2 ? CREAM : '#e0c890', 'plain', 0, 0, d * .48);
          }
          if (i === 2) ball(l, 0, 2.9, 0, .22, AMBER);
        });
        segs.push(seg);
      }
      return { s, segs };
    });
  }

  // small things: the little moth at the end, the jar, door and ledger of the finisher, and the golden marker
  function buildProps() {
    const little = G.little = group(G.root, 0, 0, -1.5); little.visible = false;
    model(little, (b, l) => {
      b.box(0, .7, 0, .7, 1.1, .5, ROBE, 'cloth'); b.box(0, .8, .27, .24, .6, .04, '#f6f2e8'); for (const s of [-1, 1]) { b.box(s * .18, .1, .05, .2, .2, .3, '#3a2a5c'); b.box(s * .52, .85, .15, .18, .6, .18, '#4a3670'); }
      b.box(0, 1.6, 0, .9, .7, .7, FUR, 'fur'); b.box(0, 1.32, 0, .96, .2, .76, CREAM, 'fur');
      for (const s of [-1, 1]) { l.box(s * .24, 1.66, .37, .32, .32, .06, AMBER); l.box(s * .24, 1.66, .41, .12, .18, .02, INK); b.box(s * .55, 1.75, -.05, .24, .6, .5, WIG, 'fur'); b.box(s * .25, 2.25, 0, .08, .55, .08, '#e0c890', 'bone', 0, 0, -s * .5); l.box(s * .46, 2.55, 0, .24, .12, .08, CREAM, 'plain', 0, 0, -s * .5); }
      b.box(0, 2.02, 0, .8, .22, .66, WIG, 'fur');
      for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; l.box(.24 + Math.sin(a) * .2, 1.66 + Math.cos(a) * .2, .45, .08, .06, .04, '#d8a838', 'plain', 0, 0, -a); }
    });
    G.littleWings = [-1, 1].map(s => { const w = group(little, s * .3, 1, -.3); model(w, (b, l) => { b.box(s * .6, .3, 0, 1.1, 1.1, .1, NIGHT_B); b.box(s * .5, -.4, 0, .8, .6, .1, NIGHT); l.box(s * .7, .35, .07, .42, .42, .04, AMBER); l.box(s * .7, .35, .1, .18, .18, .04, INK); l.box(s * 1.17, .3, 0, .08, 1.1, .12, VIOLET); }, { see: true }); return { s, w }; });
    // the last jar
    const jar = G.jar = group(G.root);
    model(jar, (b, l) => {
      b.box(0, .12, 0, 1.7, .24, 1.7, '#e8d8a0', 'metal'); b.box(0, 2.15, 0, 1.6, .24, 1.6, '#e8d8a0', 'metal'); b.box(0, 2.45, 0, 1, .4, 1, '#c89058', 'wood');
      for (const x of [-.68, .68]) for (const z of [-.68, .68]) l.box(x, 1.14, z, .14, 1.9, .14, '#d8f0ff');
      b.box(0, .8, 0, .9, 1.1, .5, '#241440'); b.box(0, 1.55, 0, .8, .66, .55, '#241440'); for (const s of [-1, 1]) l.box(s * .18, 1.6, .29, .18, .2, .04, '#fff8d0'); l.box(0, 1.9, .29, .1, .06, .02, '#fff8d0');
    });
    mesh(jar, G.geo.disc, soft(VIOLET, .3), 0, .09, 0).rotation.x = -Math.PI / 2; jar.children.at(-1).scale.setScalar(1.6); jar.children.at(-1).userData.shared = true;
    G.crack = model(jar, (b, l) => { for (let k = 0; k < 8; k++) l.box(-.5 + k * .14 + (k % 2) * .16, 1.8 - k * .2, .74, .1, .32, .04, '#ffffff', 'plain', 0, 0, k % 2 ? .6 : -.3); }, { see: true });
    const door = G.door = group(G.root);
    model(door, (b, l) => {
      for (const s of [-1, 1]) b.box(s * 1.5, 1.8, 0, .5, 3.6, .7, WOOD_D, 'wood'); b.box(0, 3.85, 0, 3.7, .5, .8, WOOD_D, 'wood'); b.box(2.2, 1.7, -.9, .24, 3.3, 1.9, WOOD, 'wood', 0, -.5); ball(l, 1.75, 1.6, -1.4, .14, GOLD);
      l.box(0, .09, -.5, 2.5, .05, 1.6, '#fff4c8'); l.box(0, 4.35, 0, 1.2, .5, .1, '#5cff9a');
    }, { see: true });
    G.doorGlow = mesh(door, G.geo.box, soft('#fff0b0', .28), 0, 1.8, 0); G.doorGlow.scale.set(2.5, 3.5, .1); G.doorGlow.userData.shared = true;
    const desk = G.desk = group(G.root, LEDGER[0], 0, LEDGER[1]);
    model(desk, (b, l) => {
      b.box(0, .5, 0, 1.2, 1, .9, WOOD_D, 'wood'); b.box(0, 1.1, 0, 2.4, .2, 1.7, WOOD, 'wood', .2);
      for (const s of [-1, 1]) { b.box(s * .55, 1.28, 0, 1.06, .16, 1.4, '#f6f0dc', 'cloth', .2); for (let k = 0; k < 4; k++) b.box(s * .55, 1.45 - (k - 1.5) * .065, (k - 1.5) * .3, .75, .03, .06, '#4a3670', 'plain', .2); }
      b.box(0, 1.34, 0, .1, .14, 1.44, RED, 'cloth', .2); l.box(1.4, 1.5, -.3, .12, 1.1, .12, CREAM, 'plain', 0, 0, -.5);
    }, { see: true });
    G.stampMark = model(desk, (b, l) => { l.box(0, 0, 0, 1.5, .03, .9, RED); l.box(0, .02, 0, 1.2, .03, .62, '#f6f0dc'); l.box(0, .04, 0, .9, .03, .2, RED); }, { y: 1.5 });
    G.stampMark.rotation.set(.2, .3, 0);
    G.ringDraw = batch(G.root, 130, flat('#ffffff', { transparent: true, opacity: .85, depthWrite: false }));
    // the golden marker over whatever can be hit right now
    const mark = G.mark = group(G.root);
    G.markArrow = group(mark);
    model(G.markArrow, (b, l) => {
      for (const [y, w, h] of [[1.55, .7, 1.2], [.75, 2.1, .42], [.33, 1.5, .42], [-.09, .9, .42], [-.5, .34, .4]]) { l.box(0, y, 0, w, h, .5, '#ffe14d'); l.box(0, y - .06, -.06, w + .26, h + .06, .4, '#7a3a00'); }
      l.box(-.16, 1.6, .28, .2, .9, .06, '#ffffff');
    });
    G.markRing = mesh(mark, G.geo.hoop, soft('#ffe14d', .95), 0, .18, 0); G.markRing.rotation.x = -Math.PI / 2;
    G.markFill = mesh(mark, G.geo.disc, soft('#ffc83d', .24), 0, .15, 0); G.markFill.rotation.x = -Math.PI / 2;
    G.markRing.userData.shared = G.markFill.userData.shared = true;
    mark.visible = false;
    // shadow scraps for the big moments
    G.scrapN = 110;
    G.scraps = new THREE.InstancedMesh(G.geo.box, flat('#ffffff'), G.scrapN); G.scraps.userData.shared = true; G.scraps.userData.noShadow = true; G.scraps.frustumCulled = false; G.scraps.visible = false;
    for (let k = 0; k < G.scrapN; k++) G.scraps.setColorAt(k, C.set([NIGHT_B, NIGHT, VEIN, VIOLET, CREAM, AMBER][k % 7 % 6]));
    G.root.add(G.scraps);
    G.tele = batch(G.root, 520, flat('#ffffff'));
    G.teleGlow = batch(G.root, 260, soft('#ffffff', .55));
    G.puppets = batch(G.root, 90, flat('#ffffff'));
    G.hawkFlat = batch(G.root, 300, flat('#ffffff', { transparent: true, opacity: .92, depthWrite: false }));
  }

  /* ================================================ posing ================================================ */
  const vec = (x, y, z) => ({ x, y, z });
  function idlePose(t) {
    const live = ctx.party().filter(q => q.alive), look = live[Math.floor(t / 4) % Math.max(1, live.length)] ?? { x: 0, z: 6 };
    return {
      flat: 0, rise: 0, lean: Math.sin(t * .8) * .015, head: vec(Math.sin(t * .5) * .5, 12.6 + Math.sin(t * 1.4) * .2, 2.6), pitch: .12, yaw: clamp(look.x * .016, -.25, .25), roll: Math.sin(t * .63) * .05, size: 1,
      lid: Math.max(0, Math.sin(t * .9) - .985) * 66, wide: 0, dizzy: 0, lookX: look.x, lookZ: look.z, prob: 1, coil: [0, 0], antZ: [0, 0],
      flap: 1, spread: 1, back: 0, droop: 0, spotsOpen: 1, rattle: 0, small: 0,
      arm: [vec(-7.4, 5.1 + Math.sin(t * 1.3) * .2, 6.4), vec(7.4, 5 + Math.sin(t * 1.7) * .2, 6.4)], hand: [0, -.5]
    };
  }
  const reach = (v, x, y, z, k) => { v.x = lerp(v.x, x, k); v.y = lerp(v.y, y, k); v.z = lerp(v.z, z, k); };

  const POSE = {
    gust(P, t) { const up = ramp(t, 0, .9), go = ramp(t, 1.05, 1.3), k = up * (1 - ramp(t, 2.2, 3)); P.back = lerp(k, -.7 * k, go); P.lean -= .08 * k * (1 - go) - .14 * go * k; P.head.z += 1.4 * go * k; P.flap += .5 * k; },
    whip(P, t) { const i = flip() > 0 ? 1 : 0, k = ramp(t, 0, 1) * (1 - ramp(t, 2.6, 3.4)), go = ramp(t, 1.15, 1.5); P.coil[i] = k * (1 - go) * 1.3; P.antZ[i] = (i ? -1 : 1) * go * k * 1.5; P.head.x += (i ? 1 : -1) * k * (1 - go * 2) * 1.2; P.roll += (i ? -.2 : .2) * k * (1 - go * 2); },
    hands(P, t) { const k = ramp(t, 0, .6) * (1 - ramp(t, 2.3, 3)); P.rattle = k; P.pitch += .14 * k; P.lid = Math.max(P.lid, .35 * k); for (let i = 0; i < 2; i++) reach(P.arm[i], (i ? 1 : -1) * 3, 7.2 + Math.sin(t * 16 + i * 2) * .3, 5, k); },
    scissor(P, t) { const k = ramp(t, 0, .8) * (1 - ramp(t, 3, 3.8)); P.head.y -= 1.6 * k; P.head.z += 2 * k; P.pitch += .16 * k; P.wide = k; P.yaw *= 1 - k; P.spotsOpen = 1; for (let i = 0; i < 2; i++) reach(P.arm[i], (i ? 1 : -1) * 9, 9, 3, k); },
    jars(P, t) { const k = ramp(t, 0, .6) * (1 - ramp(t, 2.6, 3.4)), tap = t > .6 && t < 2.4 ? Math.abs(Math.sin(t * 7)) : 0; reach(P.arm[1], 9.5, 4.5 + tap * 2.5, 6, k); P.hand[1] = lerp(P.hand[1], -1.4 + tap, k); P.yaw += .18 * k * flip(); P.lid = Math.max(P.lid, .4 * k); },
    comb(P, t) { const k = ramp(t, 0, .9) * (1 - ramp(t, 3.2, 4)), f = flip(), i = f > 0 ? 1 : 0; reach(P.arm[i], f * 13, 8 - ramp(t, 1.4, 3.2) * 3, 4, k); reach(P.arm[1 - i], -f * 4, 10, 4, k); P.roll -= .12 * f * k; P.wide = k * .5; },
    contempt(P, t) { const k = ramp(t, 0, 1) * (1 - ramp(t, 2.5, 3.2)); P.head.y += 1.6 * k; P.pitch += .1 * k; P.wide = k; P.back = -.4 * k; P.rise = 1.2 * k; P.spotsOpen = 1 + .35 * k; for (let i = 0; i < 2; i++) reach(P.arm[i], (i ? 1 : -1) * 10, 12, 4, k); }
  };
  const worldToVell = (x, y, z, out) => { G.vell.updateMatrixWorld(); return G.vell.worldToLocal(out.set(x, y, z)); };
  function headDown(P, x, y, z, k) {              // bring his face to a spot in the world
    worldToVell(x, y, z, V); reach(P.head, V.x, V.y, V.z, k);
  }

  function composePose(b, t) {
    const P = idlePose(t), intro = b.intro > 0, k = clamp((3.4 - b.intro) / 3.4, 0, 1);
    if (S.phase === 2) P.flat = S.trans ? ramp(TR[2] - S.trans, .5, 2.6) : 1;
    else if (S.phase === 3 && S.trans) P.flat = 1 - ramp(TR[3] - S.trans, .3, 2.2);
    if (b.dead > 0) {
      const d = b.dead, s = ramp(d, 0, 1.2);
      P.flat = 0; P.lid = d > 1.6 ? .5 : 0; P.wide = 1 - ramp(d, 1, 2); P.head.x += Math.sin(d * 34) * .35 * s; P.head.y += 1.6 * ramp(d, 1.2, 2.6); P.pitch = -.2 * s; P.flap = 1 + 3 * s; P.rattle = s * 2; P.coil = [s, s]; P.size = 1 - .9 * ramp(d, 2.3, 2.9);
      return P;
    }
    if (intro) {
      const peel = ramp(k, .48, .8);
      P.spread = peel; P.flap = .2 + .8 * peel; P.spotsOpen = ramp(k, .2, .5);
      P.head.y = lerp(-3, P.head.y, ramp(k, .55, .82)); P.head.z = lerp(-3, P.head.z, ramp(k, .55, .82)); P.lid = 1 - ramp(k, .78, .86); P.coil = [1 - ramp(k, .78, .95), 1 - ramp(k, .82, .98)]; P.wide = ramp(k, .84, .9) * (1 - ramp(k, .96, 1));
      return P;
    }
    if (S.trans) {
      const u = TR[S.phase] - S.trans, w = ramp(u, 0, .6) * (1 - ramp(u, TR[S.phase] - .8, TR[S.phase]));
      P.wide = w; P.back = -.6 * w; P.flap += 1.4 * w; for (let i = 0; i < 2; i++) reach(P.arm[i], (i ? 1 : -1) * 11, 11 + Math.sin(u * 8) * 2, 5, w);
      if (S.phase === 4) { const down = ramp(u, .8, 2.4); headDown(P, 0, 3.4, -10.6, down); P.droop = down; P.dizzy = down; P.lid = .45 * down; P.coil = [down, down]; }
      return P;
    }
    if (S.phase === 2) headDown(P, clamp(ctx.me.x * .35, -3, 3) + Math.sin(t * .7) * 1.2, 2.3 + Math.sin(t * 1.4) * .15, -8.4, 1);
    if (S.phase === 3) { P.head.y = 7.9 + Math.sin(t * 1.4) * .25; P.head.z = 7.6; P.pitch += .16; P.spotsOpen *= .7 + .3 * Math.sin(t * 1.7); P.flap *= .7; }
    if (S.move) POSE[MOVES[S.move].key]?.(P, S.t);
    if (S.win > 0) {                               // he panics and falls into the lamp glow
      const full = 6 + .5 * (goblins() - 1), in_ = Math.min(ramp(full - S.win, 0, .55), ramp(S.win, 0, .6)), struck = b.target.flashT > 0 ? 1 : 0;
      headDown(P, S.ax + Math.sin(t * 2.2) * .25, (S.phase === 2 ? 2.2 : 2.1) - struck * .5, S.az - (S.phase === 2 ? 3.3 : 3.9), in_);
      P.pitch = lerp(P.pitch, -.06, in_); P.yaw *= 1 - in_; P.roll += (Math.sin(t * 3) * .14 + (struck ? Math.sin(t * 50) * .12 : 0)) * in_;
      P.dizzy = in_; P.lid = Math.max(P.lid * (1 - in_), .42 * in_); P.droop = .7 * in_; P.coil = [.55 * in_, .55 * in_]; P.small = in_; P.flap = lerp(P.flap, 2.2, in_); P.prob = lerp(1, 2.2, in_); P.rattle = in_ * .4;
      if (S.phase !== 2) for (let i = 0; i < 2; i++) { worldToVell(S.ax + (i ? 6.4 : -6.4), 2.2, S.az - 5, V); reach(P.arm[i], V.x, V.y, V.z, in_); }
    } else if (S.phase === 4) {                    // slumped over his bench
      headDown(P, 0, 3.4 + Math.sin(t * 1.6) * .2, -10.6, 1); P.droop = 1; P.lid = .45; P.dizzy = 1; P.flap = .35; P.coil = [1, 1]; P.pitch = .05; P.prob = 1.8;
    } else if (S.open > 0) {                       // the shadow is getting big: he does not like it
      const f = S.open; P.wide = f; P.head.x += Math.sin(t * 40) * .12 * f; P.head.z -= 1.4 * f; P.pitch -= .14 * f; P.back = Math.max(P.back, .5 * f); P.coil = [f * .5, f * .5]; P.lookX = 0; P.lookZ = SCREEN_Z;
    }
    return P;
  }

  const POSE_KEYS = ['flat', 'rise', 'lean', 'pitch', 'yaw', 'roll', 'size', 'lid', 'wide', 'dizzy', 'prob', 'flap', 'spread', 'back', 'droop', 'spotsOpen', 'rattle', 'small'];
  function applyPose(P, b, dt) {
    const t = L.clock, k = G.snap ? 1 : 1 - Math.exp(-14 * dt), q = G.cur;
    for (const key of POSE_KEYS) q[key] = G.snap || q[key] === undefined ? P[key] : q[key] + (P[key] - q[key]) * k;
    const smooth = (name, v) => { const c = q[name] ??= { x: v.x, y: v.y, z: v.z }; if (G.snap) { c.x = v.x; c.y = v.y; c.z = v.z; } else reach(c, v.x, v.y, v.z, k); return c; };
    const head = smooth('head', P.head), al = smooth('al', P.arm[0]), ar = smooth('ar', P.arm[1]);
    G.snap = false;
    // the whole of him lies back flat above the paper screen in the second act
    const f = q.flat;
    G.vell.position.set(0, lerp(0, 1.6, f) + q.rise, lerp(BZ, -6.6, f)); G.vell.rotation.x = -Math.PI / 2 * f; G.vell.scale.setScalar(lerp(1, .6, f) * q.size);
    G.body.rotation.set(q.lean, Math.sin(t * .4) * .03, 0); G.body.position.y = Math.sin(t * 1.4) * .14 - q.droop * .9 - (1 - q.spread) * 11;
    G.neck.visible = q.spread > .2; for (const a of G.arms) a.upper.visible = a.lower.visible = a.hand.visible = q.spread > .35;
    G.head.position.set(head.x, head.y, head.z); G.head.rotation.set(q.pitch, q.yaw, q.roll); G.head.scale.setScalar(1.28 - q.small * .32); G.head.updateMatrixWorld(true);
    // neck: from his ruff to wherever the face went
    V.set(0, 9.4, .6); const to = W.set(head.x, head.y - .6, head.z - .9), len = V.distanceTo(to);
    G.neck.position.copy(V); G.vell.updateMatrixWorld(); G.neck.lookAt(G.vell.localToWorld(to)); G.neck.scale.set(1, 1, Math.max(.2, len));
    // eyes
    const lx = clamp((q.dizzy > .3 ? Math.sin(t * 7) * 8 : P.lookX) * .03, -.45, .45), ly = q.dizzy > .3 ? Math.cos(t * 7) * .3 : clamp((8 - P.lookZ) * .012, -.3, .2);
    G.pupils.forEach((p, i) => { p.position.set((i ? 1 : -1) * 1.72 + lx * (q.dizzy > .3 && !i ? -1 : 1), .3 + ly, 2.52 + .1); p.scale.setScalar(lerp(1, .55, q.wide)); });
    G.lids.forEach(l => { l.visible = q.lid > .03; l.scale.y = Math.max(.01, q.lid * 2.8); });
    G.prob.scale.set(1, q.prob, 1);
    G.ants.forEach(({ s, segs }) => {
      const i = s > 0 ? 1 : 0, coil = P.coil[i], swing = P.antZ[i];
      segs.forEach((seg, j) => {
        const wave = Math.sin(t * 1.9 - j * .8 + i) * .08 * (1 + q.flap * .3);
        seg.rotation.z = lerp(seg.rotation.z, -s * (j ? .28 : .42) - s * coil * (j ? .85 : .1) + wave * s + swing * (j ? .45 : .8), k);
        seg.rotation.x = lerp(seg.rotation.x, (j ? .14 : .05) - coil * .25 * j - q.droop * .55 + wave * .5, k);
      });
    });
    // wings
    G.wings.forEach(w => {
      const sp = q.spread, flap = q.flap, ph = t * (1.15 + flap * .5) - (w.hind ? .7 : 0), amp = .05 * flap, [a, b1, c] = w.chain;
      w.side.position.set(w.s * 1.6, w.y - q.droop * (w.hind ? .5 : 1.6), lerp(-9.6, w.z, sp) - q.back * .8);
      a.rotation.y = sp * (-.16 - Math.sin(ph) * amp * 1.6 + q.back * .34);
      a.rotation.z = sp * ((w.hind ? -.04 : .02) + Math.sin(ph + .6) * amp * .8 - q.droop * (w.hind ? .18 : .42) + q.back * .08);
      b1.rotation.y = sp * (-.16 - Math.sin(ph - .7) * amp * 2 + q.back * .2); b1.rotation.z = sp * (Math.sin(ph - .3) * amp * .7 - q.droop * .12);
      if (c) { c.rotation.y = sp * (-.2 - Math.sin(ph - 1.4) * amp * 2.4 + q.back * .2); c.rotation.z = sp * (Math.sin(ph - 1) * amp - q.droop * .14); }
    });
    G.wingEyes.forEach((e, i) => {
      const open = b.intro > 0 ? clamp(ramp((3.4 - b.intro) / 3.4, .18 + (i % 6) * .05, .26 + (i % 6) * .05), 0, 1) : q.spotsOpen;
      const blink = Math.max(0, Math.sin(t * .7 + i * 2.3) - .97) * 30;
      e.g.scale.set(Math.max(1, open), Math.max(.09, open * (1 - blink * .9)), 1);
    });
    // arms
    G.arms.forEach((arm, i) => {
      const target = i ? ar : al, s = arm.s, sx = s * 4.6, sy = 7.8 - q.droop * .9, sz = 1.2;
      const ex = (sx + target.x) / 2 + s * 2.2, ey = (sy + target.y) / 2 + 1.2, ez = (sz + target.z) / 2 - .4;
      const seg = (m, ax, ay, az, bx, by, bz) => { m.position.set(ax, ay, az); m.lookAt(G.vell.localToWorld(W.set(bx, by, bz))); m.scale.z = Math.hypot(bx - ax, by - ay, bz - az); };
      seg(arm.upper, sx, sy, sz, ex, ey, ez); seg(arm.lower, ex, ey, ez, target.x, target.y, target.z);
      arm.hand.position.set(target.x, target.y, target.z); arm.hand.rotation.set(P.hand[i], -s * .25, s * .2 * q.dizzy);
    });
    // the jars on his chain: one goes dark and drops off for every window he has given you
    for (let i = 0; i < G.jarN; i++) {
      const u = (i + .5) / G.jarN * 2 - 1, sway = Math.sin(t * 1.7 + i * 1.3) * .1 + Math.sin(t * 31 + i * 2) * .16 * q.rattle;
      const freed = [4, 3, 5, 2, 6, 1, 7, 0, 8].indexOf(i) < Math.min(S.phase === 4 || b.dead ? 9 : S.jars, 9);
      const hide = b.dead > 1.4 || freed, size = hide ? .001 : 1;
      place(G.neckGlow, i, u * 4.7, 8.5 - (1 - u * u) * 2.3 + Math.abs(sway) * q.rattle, 2.75 + (1 - u * u) * 1.4, size, size, size, 0, sway);
      place(G.neckCork, i, u * 4.7, 8.5 - (1 - u * u) * 2.3 + Math.abs(sway) * q.rattle, 2.75 + (1 - u * u) * 1.4, size, size, size, 0, sway);
      G.neckGlow.setColorAt(i, C.set(['#b890ff', '#8ab8ff', '#ff9ad0'][i % 3]).multiplyScalar(.8 + .2 * Math.sin(t * 3 + i)));
    }
    G.neckGlow.instanceMatrix.needsUpdate = G.neckCork.instanceMatrix.needsUpdate = true; G.neckGlow.instanceColor.needsUpdate = true;
  }

  /* ================================================ this device's goblin ================================================ */
  const hurt = (dmg, tag, dx = 0, dz = 1, knock = 4) => {        // one hit per source per beat, and the Roll still saves you
    const me = ctx.me;
    if (me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0 || L.clock < (L.tick[tag] ?? 0)) return false;
    L.tick[tag] = L.clock + .9; ctx.strike?.(Math.round(dmg * relief()), dx, dz, knock);
    return true;
  };
  const settle = (x, z, grace = 1.2) => { const me = ctx.me; me.x = x; me.z = z; me.y = 0; me.vx = me.vz = me.kx = me.kz = 0; me.vy = 0; me.shieldT = Math.max(me.shieldT ?? 0, grace); L.px = x; L.pz = z; };

  // side view on the paper: left and right walk, Roll jumps, up climbs a ribbon, down drops through
  function platform(dt) {
    const me = ctx.me, p = L.plat;
    if (me.dead > 0) { p.live = false; return; }
    if (!p.live) { p.live = true; p.x = clamp(me.x, -4, 4); p.feet = 9.5; p.vz = 0; p.on = 0; settle(p.x, p.feet - FEET); }
    if (dt <= 0) return;
    const roll = me.dodgeT > 0 && !(p.dodge > 0); p.dodge = me.dodgeT;
    let wx = clamp((me.x - L.px) / (dt * 4.3), -1.15, 1.15), wz = clamp((me.z - L.pz) / (dt * 4.3), -1.15, 1.15);
    if (roll) p.carry = Math.abs(p.run) > .25 ? Math.sign(p.run) : 0;
    if (me.dodgeT > 0) { wx = p.carry; wz = 0; } else p.run = wx;      // the Roll itself lunges: on paper it is a jump
    if (p.on >= 0) p.x += ledgeX(p.on, S.pt) - ledgeX(p.on, S.pt - dt);
    p.x += wx * 5.2 * dt;
    const rib = RIBBONS.findIndex(([, from, to], i) => Math.abs(p.x - G.ribbons[i].position.x) < .8 && p.feet <= from + .1 && p.feet >= to - .1);
    if (rib >= 0 && wz < -.35) p.climb = true;
    if (rib < 0 || roll) p.climb = false;
    p.coyote = p.on >= 0 || p.climb ? .12 : Math.max(0, p.coyote - dt);
    if (roll && p.coyote > 0) { p.vz = -11.6; p.on = -1; p.coyote = 0; p.climb = false; tone(300, 620, .16, 'square', .08); }
    p.drop = Math.max(0, p.drop - dt);
    if (wz > .7 && p.on > 0) { p.drop = .28; p.on = -1; }
    const before = p.feet;
    if (p.climb) { p.vz = 0; p.on = -1; p.feet += wz * 4.2 * dt; if (p.feet <= RIBBONS[rib][2]) { p.feet = RIBBONS[rib][2] - .05; p.vz = -6; p.climb = false; } if (p.feet > RIBBONS[rib][1]) { p.feet = RIBBONS[rib][1]; p.climb = false; } }
    else {
      p.vz = Math.min(12, p.vz + 22 * dt); p.feet += p.vz * dt;
      p.on = -1;
      if (p.vz >= 0) for (let k = 0; k < LEDGES.length; k++) {
        const [, s, hw] = LEDGES[k];
        if (before <= s + .06 && p.feet >= s && Math.abs(p.x - ledgeX(k, S.pt)) <= hw + .25 && !(p.drop > 0 && k)) { p.feet = s; p.vz = 0; p.on = k; break; }
      }
    }
    p.feet = Math.max(-8, p.feet);
    // the theatre's top corners lie past the round floor: stay well inside, or the game's walls would pin the goblin
    const side = Math.min(SIDE_X, Math.sqrt(Math.max(1, RAD * RAD - (p.feet - FEET - CZ) ** 2)) - 1.7);
    p.x = clamp(p.x, -side, side);
    if (p.feet > FALL) {                           // off the bottom: back to the lowest ledge
      if (!(me.shieldT > 0)) ctx.strike?.(Math.round(DMG.M * relief()), 0, 0, 0);
      p.feet = 9.5; p.x = 0; p.vz = 0; p.on = 0; settle(0, 9, 1.2); floatAt(0, 1.6, 9, 'BACK YOU GO', '#ffd86a'); tone(500, 120, .3, 'sawtooth', .12);
      return;
    }
    me.x = p.x; me.z = p.feet - FEET; me.y = 0; me.vy = 0; me.kz = 0;
    if (Math.abs(wx) > .15) me.face = wx > 0 ? Math.PI / 2 : -Math.PI / 2;
    L.px = me.x; L.pz = me.z;
  }

  // in the dark there is no floor: more than a moment out of the light and the ink has you
  function inkFloor(dt) {
    const me = ctx.me;
    if (me.dead > 0) { L.wasDead = true; return; }
    if (L.wasDead) { L.wasDead = false; settle(0, CZ, 1.2); }      // back on the dais, which never goes out
    if (litAt(me.x, me.z, S.pt)) { L.dark = 0; if (me.y < 0) me.y = 0; return; }
    if (me.dodgeT > 0) { L.dark = Math.min(L.dark, .15); return; }      // a Roll carries you over a gap
    L.dark += dt; me.y = -Math.min(.7, L.dark * 1.1); me.vy = 0;
    if (Math.random() < dt * 24) emit(me.x, .1, me.z, ['#6a4aa8', '#140e26'], { n: 2, speed: 1.4, up: 2, size: .22 });
    if (L.dark <= .6) return;
    let best = [0, CZ], far = Math.hypot(me.x, me.z - CZ);
    for (let k = 0; k < 3; k++) { const p = poolAt(k, S.pt), d = Math.hypot(me.x - p.x, me.z - p.z); if (p.r && d < far) { far = d; best = [p.x, p.z]; } }
    emit(me.x, .2, me.z, ['#6a4aa8', '#140e26', '#c8a0ff'], { n: 30, speed: 4, up: 5 }); tone(300, 60, .4, 'sawtooth', .16);
    if (!(me.shieldT > 0)) ctx.strike?.(Math.round(DMG.M * relief()), 0, 0, 0);
    L.dark = 0; settle(best[0], best[1], 1);
  }

  function judge() {                              // the strikes that are not floor markers: only ever against my own goblin
    if (!S.move || S.trans) return;
    const me = ctx.me;
    for (const s of strikes()) {
      if (s.kind === 'lane' || s.kind === 'safe') continue;
      if (!caught(s, me.x, me.z, S.t)) continue;
      const side = s.side ? -s.side : Math.sign(me.x - (s.x ?? 0)) || 1;
      if (hurt(s.dmg, s.tag + S.seq, side, 0, s.kind === 'front' ? 16 : 6)) emit(me.x, .8, me.z, ['#fff', VIOLET], { n: 16, speed: 5 });
    }
  }

  /* ================================================ drawing what moves ================================================ */
  const paper = () => S.phase === 2 && (!S.trans || TR[2] - S.trans > 1.5) || S.phase === 3 && S.trans && TR[3] - S.trans < 1.2;

  function drawStrikes() {
    if (!S.move || S.trans) return;
    const B = G.tele, G2 = G.teleGlow, k = pace(), sheet = S.phase === 2, t = L.clock;
    for (const s of strikes()) {
      if (s.kind === 'lane' || s.kind === 'safe') continue;
      const u = (S.t - landsAt(s)) / k, w = clamp(1 + u / s.W, 0, 1), live = u >= 0 && u <= s.travel;
      if (S.t < s.at || u > s.travel + .1) continue;
      const blink = w > .72 && Math.sin(t * 34) > 0, warn = blink ? '#ffe0e0' : '#d8203a';
      if (s.kind === 'front' || s.kind === 'jar') {
        const h = s.kind === 'front' ? 1.5 : 1.15, z = s.row - h / 2, x = s.side * ((s.kind === 'front' ? 10.5 : 10.8) - s.speed * Math.max(0, u));
        if (u < 0) {                               // the row it will cross, filling up
          for (let i = 0; i < 20; i++) { put(B, -9.5 + i, .19, s.row + .02, .55, .03, .12, warn); put(B, -9.5 + i, .19, s.row - h, .55, .03, .12, warn); }
          for (let i = 0; i < w * 6; i++) put(B, s.side * (9.6 - i * 1.5), .15, z, .16, .03, .9, warn, .6 * s.side), put(B, s.side * (9.6 - i * 1.5), .15, z, .16, .03, .9, warn, -.6 * s.side);
        }
        if (s.kind === 'jar') {
          const wob = u < 0 ? Math.sin(t * 22) * .25 * w : -s.side * u * s.speed * -1.7;
          for (const [dx, dz, sx, sz, c] of [[0, 0, 1.5, 1.1, '#7a4aa0'], [0, 0, 1.1, 1.3, '#7a4aa0'], [.74, 0, .22, .72, '#e8b850'], [-.74, 0, .22, .72, '#e8b850'], [0, 0, .6, .7, '#241440'], [.12, -.12, .16, .14, '#fff8d0'], [-.12, -.12, .16, .14, '#fff8d0']]) {
            const c_ = Math.cos(wob), s_ = Math.sin(wob);
            put(B, x + dx * c_ - dz * s_, .2 + (c === '#7a4aa0' ? 0 : c === '#fff8d0' ? .06 : .03), z + dx * s_ + dz * c_, sx, .05, sz, c, -wob);
          }
        } else if (live || w > .5) {
          for (let i = 0; i < 5; i++) put(B, x + s.side * (i % 2) * .5 + s.side * i * .28, .22, s.row - .2 - i * .28, 1.5 - i * .1, .04, .14, i % 2 ? '#ffffff' : '#6a4aa8');
        }
      } else if (s.kind === 'row') {
        // a hand of shadow reaching along the row: fingers first, then it grabs
        const reachTo = u >= 0 ? 1 : w * w, z = s.row - .5, from = s.side * 10.6, tip = from - s.side * 20.6 * reachTo, c = u >= 0 ? '#1a0a2a' : '#6a3a8a';
        for (let i = 0; i < 20; i++) put(B, -9.5 + i, .19, s.row + .02, .55, .03, .12, warn);
        for (let i = 0; i < 20; i += 2) put(B, -9.5 + i, .19, s.row - 1.1, .55, .03, .1, warn);
        if (Math.abs(tip - from) > 3) stroke(B, from, z, tip + s.side * 2.4, z + Math.sin(t * 9) * .08, u >= 0 ? .95 : .5, c, .17);
        for (let i = -1; i <= 1; i++) { stroke(B, tip + s.side * 2.4, z + i * .1, tip + s.side * 1.1, z + i * .42, u >= 0 ? .3 : .2, c, .18); stroke(B, tip + s.side * 1.1, z + i * .42, tip, z + i * (u >= 0 ? .1 : .5), u >= 0 ? .24 : .14, c, .19); }
      } else if (s.kind === 'comb') {
        const x = s.side * (10.5 - s.speed * Math.max(0, u));
        // the gap, lit green, where the broken tooth is
        if (u < s.travel) { for (let i = 0; i < 20; i++) { put(B, -9.5 + i, .19, s.gap + .3, .7, .02, .16, '#1a9a4a'); put(B, -9.5 + i, .19, s.gap - 1.3, .7, .02, .16, '#1a9a4a'); } for (let i = 0; i < 5; i++) put(B, -8 + i * 4, .19, s.gap - .55, .3 + Math.sin(t * 8) * .08, .02, 1.1, '#2ab85a'); }
        const at = u < 0 ? s.side * (11.6 - 1.1 * ramp(w, 0, .5)) : x;
        put(B, at + s.side * .55, .24, .8, .6, .08, 19.6, '#241030');
        for (let feet = -7.4; feet < 10.2; feet += .3) {
          if (!tooth(feet, s.gap)) continue;
          put(B, at, .22, feet - .15, .7, .06, .32, u < 0 && blink ? '#8a2040' : '#241030'); put(B, at - s.side * .42, .23, feet - .15, .12, .05, .3, '#e8405a');
        }
      } else if (s.kind === 'arc') {
        const rr = Math.min(s.r1, s.r0 + s.speed * Math.max(0, u));
        if (u < 0) {                               // the path, dashed, with the lash coiled at its start
          for (let q = 1; q <= 6; q++) { const r = lerp(s.r0, Math.min(s.r1, sheet ? s.r1 : 25), q / 6.3); const n = Math.ceil(r * s.half * 1.1); for (let i = 0; i <= n; i++) { const a = s.dir - s.half + i / n * s.half * 2; if (q > w * 6 + 1) continue; put(B, s.x + Math.sin(a) * r, sheet ? .19 : .13, s.z + Math.cos(a) * r, .7, .03, .24, warn, a); } }
          for (const d of [-1, 1]) stroke(B, s.x + Math.sin(s.dir + d * s.half) * s.r0, s.z + Math.cos(s.dir + d * s.half) * s.r0, s.x + Math.sin(s.dir + d * s.half) * (sheet ? s.r1 : 25), s.z + Math.cos(s.dir + d * s.half) * (sheet ? s.r1 : 25), .2, warn);
        }
        const n = Math.ceil(rr * s.half * 2.4);
        for (let i = 0; i <= n; i++) {
          const a = s.dir - s.half + i / n * s.half * 2, taper = 1 - ((i / n) * 2 - 1) ** 2 * .6, x = s.x + Math.sin(a) * rr, z = s.z + Math.cos(a) * rr;
          if (Math.hypot(x, z - CZ) > 15.5) continue;
          put(B, x, u < 0 ? .2 : .65, z, .55, u < 0 ? .04 : .3 * taper, .42 * taper * (u < 0 ? w : 1), u < 0 ? '#c8a860' : '#fff0c8', a);
          if (!(i % 2)) put(G2, x - Math.sin(a) * .55, u < 0 ? .15 : .4, z - Math.cos(a) * .55, .3, .1, .9 * taper, '#c8a0ff', a);
        }
      } else if (s.kind === 'beam') {
        const a = lerp(s.from, s.to, ease(Math.max(0, u) / s.travel)), sn = Math.sin(a), cs = Math.cos(a);
        if (u < 0) {
          stroke(G2, s.x, s.z, s.x + sn * s.len, s.z + cs * s.len, .2 + w * .2, blink ? '#ffffff' : '#ffb02e', .14);
          // where it will stop (green: the safe side of it), and sparks running toward that
          const e = s.to, safe = e + Math.sign(e - s.from) * .085; for (let d = 4; d < s.len; d += 1.5) { put(B, s.x + Math.sin(e) * d, .13, s.z + Math.cos(e) * d, .18, .03, .9, '#fff0a0', e); put(B, s.x + Math.sin(safe) * d, .13, s.z + Math.cos(safe) * d, .2 + d * .022, .03, 1.1, '#2ee87a', safe); }
          for (let d = 10; d < 24; d += 5) { const m = lerp(s.from, s.to, (t * .9 + d * .13) % 1); put(G2, s.x + Math.sin(m) * d, .15, s.z + Math.cos(m) * d, .34, .05, .34, '#ffcc55', m + .785); }
        } else if (live) {
          put(G2, s.x + sn * s.len / 2, .7, s.z + cs * s.len / 2, .9, .5, s.len, '#ffb83a', a);
          put(B, s.x + sn * s.len / 2, .7, s.z + cs * s.len / 2, .24, .2, s.len, '#fffbe0', a);
          put(G2, s.x + sn * s.len / 2, .12, s.z + cs * s.len / 2, 1, .04, s.len, '#ff8a2a', a);
        }
      }
    }
  }

  function drawPuppets(dt) {
    if (!paper()) return;
    const B = G.puppets, party = ctx.party(), k = S.trans ? ramp(S.phase === 2 ? TR[2] - S.trans : 3, 1.5, 2.6) : 1;
    party.forEach((q, i) => {
      if (!q.alive || i > 3) return;
      const mine = i === 0 || q.peer === party[0].peer, x = mine ? ctx.me.x : q.x, z = mine ? ctx.me.z : q.z;
      const a = L.walk[q.peer ?? i] ??= { x, z, step: 0, face: 1 };
      const dx = x - a.x, dz = z - a.z; a.x = x; a.z = z;
      if (Math.abs(dx) > .012) a.face = dx > 0 ? 1 : -1;
      a.step += Math.min(.4, Math.abs(dx)) * 3.4;
      const air = Math.abs(dz) > .02, f = a.face, sw = air ? .8 : Math.abs(dx) > .008 ? Math.sin(a.step) * .7 : 0, c = '#24102e', tint = ['#6aff7a', '#ff6a7a', '#5ac8ff', '#ffd23d'][i];
      const floor = z + FEET;
      // a side-view shadow twice your size, thrown on the paper behind you, feet on your ledge
      const at = (du, dv, w, h, col = c, rz = 0, y = .19) => put(B, x + f * du * k, y, floor - dv * k, w * k, .03, h * k, col, -f * rz);
      at(-.28 + sw * .34, .34, .32, .72, c, sw * .7); at(.24 - sw * .34, .34, .32, .72, c, -sw * .7);
      at(-.04, 1.06, .9, .92); at(.06, 2.02, 1.12, .98, c, 0, .195); at(.72, 1.88, .42, .3, c, 0, .197); at(.95, 1.78, .2, .18, c, 0, .198);
      at(-.66, 2.36, .8, .32, c, .5, .2); at(-1.12, 2.58, .4, .18, c, .6, .201); at(.1, 2.6, .5, .26);
      at(.42 - sw * .2, 1.1, .24, .8, '#3a1a48', .8 + sw, .205);
      at(.34, 2.16, .24, .2, tint, 0, .215); at(.42, 2.15, .08, .12, '#140e26', 0, .225);
      at(-.04, 1.42, .92, .16, tint, 0, .21);
      put(B, x, .14, floor + .14, 1.2, .02, .12, tint);
    });
  }

  function drawOpener() {
    const lit = !!(S.spots & 16) && !S.trans && S.phase < 4 && !(S.win > 0), t = L.clock, B = G.ringDraw;
    // the witness screen rises with the light
    L.screenUp = clamp((L.screenUp ?? 0) + (lit && S.phase !== 2 ? .03 : -.04), 0, 1);
    const up = ease(L.screenUp);
    G.screen.visible = up > .01 && S.phase === 1 && !S.trans;
    G.screen.position.set(0, lerp(1.2, 6.4, up), SCREEN_Z);
    const sd = G.screenDraw, pulse = .5 + .5 * Math.sin(t * 5), H = .46;
    if (G.screen.visible) {
      // the hawk's outline, then the hawk itself as the shadows stack up
      for (const [x, y] of HAWK_EDGE) if (((x + y * 3 + t * 6) % 6 + 6) % 6 > 1) put(sd, x * H, y * H, .04, H * .8, H * .8, .04, pulse > .5 ? '#c8303c' : '#8a1a48');
      for (const [x, y, n] of HAWK_RUNS) { const frac = clamp(S.open * HAWK.length - (y + HAWK.length / 2 - .5), 0, 1); if (frac > 0) put(sd, x * H, (y - (1 - frac) * .5) * H, .03, n * H, H * frac + .01, .04, '#1c0c28'); }
      const lz = LAMP[1], lx = LAMP[0];
      ctx.party().forEach((q, i) => {                      // every goblin throws a shadow; nearer the lamp, bigger
        if (!q.alive || i > 3) return;
        if (q.z > lz - .6 || q.z < SCREEN_Z) return;
        const sc = (lz - SCREEN_Z) / (lz - q.z), x = clamp(lx + (q.x - lx) * sc * .55, -6, 6), h = clamp(1.25 * sc * .62, 1.2, 5.6);
        goblinShadow(sd, x, -2.9, h, S.open > .02 ? '#2c1438' : '#8a6a5a', i);
      });
    }
    flush(sd);
    G.lamp.visible = !L.dead && (S.phase === 1 || S.phase === 4); G.lampCone.visible = lit && S.phase === 1;
    if (!lit) return;
    if (S.phase === 3) {
      const u = .42, cz = -7.4;                  // no depth writes here, so the back is painted first: body, filling, outline
      for (const [x, y, n] of HAWK_RUNS) put(G.hawkFlat, x * u, .17, cz - y * u, n * u, .02, u * 1.02, '#2c1a34');
      for (const [x, y, n] of HAWK_RUNS) if (y + HAWK.length / 2 - .5 < S.open * HAWK.length) put(G.hawkFlat, x * u, .19, cz - y * u, n * u, .02, u * 1.02, '#fff0b8');
      for (const [x, y] of HAWK_EDGE) put(G.hawkFlat, x * u, .21, cz - y * u, u * .72, .03, u * .72, ((x + y * 3 + t * 8) % 9 + 9) % 9 < 2 ? '#fff0b8' : pulse > .5 ? '#ffb83a' : '#d88030');
    }
    if (S.phase === 2) {                           // the dashed hawk on a ledge: stand in it
      const h = hawkAt(), u = .17, cy = h.s - 1.05;
      for (const [x, y, n] of HAWK_RUNS) if (y + HAWK.length / 2 - .5 < S.open * HAWK.length) put(G.hawkFlat, h.x + x * u, .18, cy - y * u, n * u, .02, u * 1.02, '#4a1458');
      for (const [x, y] of HAWK_EDGE) if (((x + y * 2 + t * 7) % 3 + 3) % 3 > 1) put(G.hawkFlat, h.x + x * u, .19, cy - y * u, u * .9, .03, u * .9, pulse > .5 ? '#b01838' : '#5a1050');
      for (let i = 0; i < 30; i++) { const e = (i / 30 * 4 + t * .5) % 4, px = e < 1 ? -2.4 + 4.8 * e : e < 2 ? 2.4 : e < 3 ? 2.4 - 4.8 * (e - 2) : -2.4, pz = e < 1 ? -1.05 : e < 2 ? -1.05 + 2.1 * (e - 1) : e < 3 ? 1.05 : 1.05 - 2.1 * (e - 2); put(G.hawkFlat, h.x + px, .19, cy + pz, .2, .03, .2, '#d8203a', .785); }
      return;
    }
    for (let i = 0; i < spotCount(); i++) {        // pawprints to stand on
      const [x, z] = spotAt(i), on = !!(S.spots >> i & 1), c = on ? '#7dff8a' : pulse > .5 ? '#fff0a0' : '#ffb83a';
      for (let a = 0; a < 16; a++) { const an = a / 16 * TAU + t; put(B, x + Math.sin(an) * 1.1, .2, z + Math.cos(an) * 1.1, .34, .04, .14, c, an); }
      put(B, x, .19, z + .24, .7, .03, .5, c); put(B, x, .19, z + .24, .5, .03, .68, c);
      for (const [dx, dz] of [[-.5, -.2], [-.2, -.52], [.2, -.52], [.5, -.2]]) put(B, x + dx, .19, z + dz, .24, .03, .3, c, dx);
      if (!on) for (let a = 0; a < 3; a++) put(B, x, 1.9 + a * .24 + Math.sin(t * 5) * .2, z, .2 + a * .28, .2, .2, '#ffe14d');
      else for (let a = 0; a < 8; a++) if (a / 8 < S.open) { const an = a / 8 * TAU; put(B, x + Math.sin(an) * .75, .24, z + Math.cos(an) * .75, .4, .05, .2, '#ffffff', an); }
    }
  }

  /* ---------- the set: what the court is doing now ---------- */
  function scenery(dt, b) {
    const t = L.clock, u = S.trans ? TR[S.phase] - S.trans : 9;
    // P1 <-> P2: the floor folds over, board by board
    const sheet = paper(), folding = S.phase === 2 && S.trans > 0, unfolding = S.phase === 3 && S.trans > 0 && u < 2.2;
    G.paper.visible = S.phase === 2 || unfolding;
    if (G.paper.visible) {
      for (let i = 0; i < G.stripN; i++) {
        const z = -9.6 + i * 1.98;
        const k = folding ? ramp(u, .25 + i * .1, .9 + i * .1) : unfolding ? 1 - ramp(u, .2 + (G.stripN - 1 - i) * .08, 1 + (G.stripN - 1 - i) * .08) : 1;
        place(G.strips, i, 0, k <= 0 ? -1 : .035 + Math.sin(k * Math.PI) * 1.6, z, 1, 1, 1, 0, 0, Math.PI * (1 - k));
      }
      G.strips.instanceMatrix.needsUpdate = true;
      const deco = folding ? ramp(u, 1.5, 2.8) : unfolding ? 1 - ramp(u, 0, .8) : 1;
      G.paperDeco.visible = deco > .01; G.paperDeco.position.y = (1 - deco) * -1.6; G.paperDeco.scale.y = Math.max(.05, deco);
      G.ledges.forEach((f, k) => { f.position.x = ledgeX(k, S.pt); });
      G.ribbons.forEach((r, k) => {
        const [x, from] = RIBBONS[k], held = ctx.party().some(q => q.alive && Math.abs(q.x - x) < 1.1 && Math.abs(q.z + FEET - from) < .6);
        r.position.x = lerp(r.position.x, x + (held ? 0 : Math.sin(S.pt * 1.1 + k * 2) * .55), Math.min(1, dt * 6));
      });
      G.paperEyes.forEach((e, i) => { e.position.x = (i ? 1.05 : -1.05) + clamp(ctx.me.x * .02, -.2, .2); e.position.z = -4.7 + clamp(ctx.me.z * .015, -.2, .2); e.scale.z = Math.max(.1, 1 - Math.max(0, Math.sin(t * .8) - .97) * 30) * (S.win > 0 ? .25 : 1); });
    }
    const flatNow = S.phase === 2 && (!S.trans || u > 2.6);   // only the boards stay under the paper
    G.court.visible = !flatNow; G.set.visible = !flatNow;
    // P3: lights out
    const dark = S.phase === 3 ? (S.trans ? ramp(u, 1, 2.8) : 1) : S.phase === 4 && S.trans ? 1 - ramp(u, 0, 1.6) : 0;
    G.ink.rise.value = dark; G.ink.time.value = t; G.inkMesh.visible = dark > 0;
    const dim = 1 - dark * .62;
    G.wallLit.color.setScalar(dim); G.wallGlow.color.setScalar(dim); G.shelfGlow.material.color.setScalar(1 - dark * .35); G.paperWall.color.setRGB(dim * .8 + .2 * (1 - dark), dim * .75 + .25 * (1 - dark), dim * .9 + .1 * (1 - dark));
    const woke = b.intro > 0 ? ramp((3.4 - b.intro) / 3.4, .22, .7) : 1;      // wallpaper brown until he stirs
    G.wingMat.color.setRGB(lerp(.4, 1 - dark * .25, woke), lerp(.3, 1 - dark * .28, woke), lerp(.42, 1 - dark * .1, woke));
    const uni = G.ink.pools.value;
    uni[3].set(0, CZ, S.win > 0 ? 7 : DAIS);
    for (let k = 0; k < 3; k++) {
      const p = poolAt(k, S.pt), lamp = G.poolLamps[k], flick = p.blink && Math.sin(t * 30) > 0;
      uni[k].set(p.x, p.z, p.r * (flick ? .93 : 1) * (dark < 1 ? dark : 1));
      lamp.g.visible = S.phase === 3 && dark > .05;
      if (!lamp.g.visible) continue;
      lamp.g.position.set(p.x, (1 - dark) * 8, p.z); lamp.g.rotation.z = Math.sin(t * 1.3 + k) * .03 + (p.blink ? Math.sin(t * 26) * .12 : 0);
      lamp.cone.visible = p.r > 0 && !flick;
      if (S.phase === 3 && !S.trans && !(S.win > 0)) {         // where it is going next, dotted on the dark
        for (let q = 1; q <= 5; q++) { const [ax, az] = poolHome(k, S.pt + q * .3); const [bx, bz] = poolHome(k, S.pt + q * .3 + .1); const d = Math.hypot(bx - ax, bz - az) || 1; put(G.tele, ax + (bx - ax) / d * p.r, .12, az + (bz - az) / d * p.r, .24 - q * .02, .03, .24 - q * .02, '#c89a4a', .785); }
      }
    }
    if (dark > 0 && Math.random() < dt * 6) { const a = rand(0, TAU), d = rand(3, 12); emit(Math.sin(a) * d, .1, CZ + Math.cos(a) * d, ['#6a4aa8', '#c8a0ff'], { n: 1, speed: .2, up: 1, g: -.3, life: 1.6, size: .12 }); }
    G.stars.visible = !flatNow;
    // the finisher's things
    const fin = S.phase === 4 && (!S.trans || u > .9) && !(b.dead > 0), rise = S.phase === 4 && S.trans ? ramp(u, 1, 2.6) : 1;
    G.jar.visible = G.door.visible = G.desk.visible = fin;
    G.stampMark.visible = S.pick === 2;
    if (fin) {
      const sorted = [...ctx.party()].sort((a, c) => String(a.peer).localeCompare(String(c.peer)));
      const holder = S.jars > 0 ? sorted[S.jars - 1] : null, mine = holder && holder.peer === ctx.party()[0]?.peer;
      const dz = doorZ();
      G.door.position.set(0, (rise - 1) * 4.6, dz); G.door.rotation.y = 0; G.doorGlow.material.opacity = .2 + .12 * Math.sin(t * 4) + (S.pick === 1 ? .35 : 0);
      G.desk.position.y = (rise - 1) * 2;
      if (holder) G.jar.position.set(mine ? ctx.me.x : holder.x, 1.75 + Math.sin(t * 9) * .08, mine ? ctx.me.z : holder.z), G.jar.scale.setScalar(.75);
      else if (S.jars < 0) G.jar.position.set(0, 0, dz - .2), G.jar.scale.setScalar(.7);
      else G.jar.position.set(S.ax, (1 - rise) * 9, S.az), G.jar.scale.setScalar(1);
      G.crack.visible = S.open > .25 && S.pick !== 1;
      const B = G.ringDraw, c = .5 + .5 * Math.sin(t * 5) > .5;
      const circle = (x, z, r, col, frac = 1) => { for (let a = 0; a < 20; a++) if (a / 20 < frac) { const an = a / 20 * TAU; put(B, x + Math.sin(an) * r, .2, z + Math.cos(an) * r, r * .26, .04, .16, col, an); } };
      if (!S.pick) {
        circle(LEDGER[0], LEDGER[1], 1.7, c ? '#ff8ab0' : '#d8507a');
        if (L.ledger > 0) circle(LEDGER[0], LEDGER[1], 1.3, '#ffffff', L.ledger / 1.5);
        circle(0, dz - .2, 1.6, c ? '#8affb0' : '#3ad87a');
        if (S.jars === 0) circle(S.ax, S.az, 1.3, '#c8a0ff');
        if (S.jars > 0) for (let z = ctx.me.z + 1.4; z < dz - 1.4; z += 1) put(B, G.jar.position.x * (1 - (z - G.jar.position.z) / Math.max(1, dz - G.jar.position.z)), .18, z, .22, .04, .4, '#8affb0');
      }
    }
  }

  /* ---------- what can be hit ---------- */
  function weakSpot(b) {
    if (b.dead > 0 || b.intro > 0 || S.trans) return null;
    if (S.phase === 4) {
      if (S.pt < TR[4] + 1.6) return null;
      if (S.pick === 1 || S.pick === 2) return { x: 0, z: -8.4, r: 2.6, y: 4.6, head: 1 };
      return S.jars === 0 ? { x: S.ax, z: S.az, r: 1.5, y: 3.6, jar: 1 } : null;
    }
    return S.win > 0 ? { x: S.ax, z: S.az, r: 2.8, y: S.phase === 2 ? 4.2 : 5, head: 1 } : null;
  }
  function setWeak(b, dt) {
    const tg = b.target, open = weakSpot(b);
    if (!open) { tg.visible = false; tg.x = 0; tg.y = -60; tg.z = BZ; tg.r = .1; G.mark.visible = false; L.weakOn = false; flash(null, false); return; }
    tg.visible = true; tg.x = open.x; tg.y = 0; tg.z = open.z; tg.r = open.r; tg.height = open.jar ? 2.4 : 4;
    if (!L.weakOn) {
      L.weakOn = true; tone(880, 1320, .12, 'triangle', .12); tone(1175, 1760, .14, 'triangle', .12, .1);
      floatAt(open.x, 3.4, open.z, open.jar ? 'THE BIG JAR' : 'HIT HIM!', '#ffe14d');
      if (!L.said.hit && !open.jar) { nibSays('hit', 'The gold arrow! Bonk his big fluffy nose!'); ctx.toast?.('Hit whatever the golden arrow points at!'); L.said.hit = 1; }
    }
    G.mark.visible = true; G.mark.position.set(open.x, .06, open.z);
    if (tg.flashT > (L.flashT ?? 0) + .02) L.flashEnd = L.clock + .09;
    L.flashT = tg.flashT;
    const struck = L.clock < (L.flashEnd ?? 0);
    G.markArrow.position.set(0, open.y + Math.abs(Math.sin(L.clock * 5)) * .7, open.jar ? 0 : S.phase === 2 ? -1.3 : .6); G.markArrow.rotation.y = Math.sin(L.clock * 2) * .5; G.markArrow.scale.setScalar(struck ? 1.3 : open.jar ? .7 : 1);
    G.markArrow.rotation.x = S.phase === 2 ? -Math.PI / 2 : 0;
    G.markRing.scale.setScalar(open.r * (struck ? 1.14 : 1 + Math.sin(L.clock * 7) * .06)); G.markFill.scale.setScalar(open.r);
    if (S.phase === 2) for (let a = 0; a < 28; a++) { const an = a / 28 * TAU; put(G.tele, open.x + Math.sin(an) * (open.r + .18), .17, open.z + Math.cos(an) * (open.r + .18), .5, .03, .2, '#7a2a00', an); }
    if (Math.random() < dt * 14) { const a = rand(0, TAU); emit(open.x + Math.sin(a) * open.r, .2, open.z + Math.cos(a) * open.r, ['#ffe14d', '#fff6c8'], { n: 1, speed: .1, up: 3, g: -1, life: .7, size: .16 }); }
    flash(open.jar ? G.jar : G.head, struck);
  }
  function flash(part, on) {
    if (!on && !G.flashed) return;
    if (G.flashed) { for (const [m, mat] of G.flashed) m.material = mat; G.flashed = null; }
    if (!on || !part) return;
    G.flashed = [];
    part.traverse(o => { if (o.isMesh && !o.material.transparent) { G.flashed.push([o, o.material]); o.material = G.flashMat; } });
  }

  /* ---------- moments: intro, phase changes, the goodbye ---------- */
  function introCues(k, prev, dt) {
    const hit = at => prev < at && k >= at;
    if (hit(.02)) tone(1046, 1040, .7, 'triangle', .1);
    for (let i = 0; i < 6; i++) if (hit(.2 + i * .05)) { tone(520 + i * 90, 900 + i * 90, .12, 'triangle', .11); shake(.1); }
    if (hit(.5)) { tone(60, 140, 1.4, 'sawtooth', .22); shake(.5); ring(0, .1, -11, VIOLET, 12, .8); }
    if (hit(.55)) vellSays('in', 'Every shadow is filed. What is filed cannot be eaten.');
    if (hit(.82)) { nibSays('in2', 'Nobody asked the shadows.'); tone(140, 60, .5, 'square', .18); shake(.6); ring(0, .1, -11, AMBER, 16, .7); emit(0, 9, -16, [CREAM, VIOLET, AMBER], { n: 60, speed: 10, up: 4, size: .34 }); }
    if (k > .5 && k < .85 && Math.random() < dt * 20) emit(rand(-22, 22), rand(6, 18), -27, ['#62385e', '#8a5a6a', CREAM], { n: 3, speed: 3, up: 2, g: 5, life: 1.2, size: .3 });
  }
  function transCues(prev, u) {
    const hit = at => prev < at && u >= at;
    if (S.phase === 2) {
      if (hit(.02)) { banner('FOLDED FLAT', 'Roll to jump, up to climb', VIOLET); tone(300, 70, 1, 'sawtooth', .2); vellSays('p2', 'Flatten the court! Evidence goes between pages.'); }
      for (let i = 0; i < 6; i++) if (hit(.4 + i * .2)) { tone(700 - i * 60, 300, .1, 'square', .09); shake(.25); }
      if (hit(1.9)) nibSays('p2n', 'We are shadow puppets! Roll to JUMP. Push up on ribbons!');
      if (hit(2.8)) { tone(523, 1046, .4, 'triangle', .12); ctx.flash?.('#fff0c0'); }
    } else if (S.phase === 3) {
      if (hit(.02)) { banner('LIGHTS OUT', 'Only the light is real', AMBER); tone(900, 50, 1.6, 'sawtooth', .18); vellSays('p3', 'Lamps out. What is not lit is not on file.'); }
      if (hit(1.1)) { ctx.flash?.('#000000'); shake(.8); tone(80, 30, 1.2, 'sawtooth', .28); }
      if (hit(2.2)) nibSays('p3n', 'No floor in the dark! Stay in the lantern light!');
      for (let i = 0; i < 3; i++) if (hit(1.6 + i * .3)) { tone(660 + i * 120, 660 + i * 120, .25, 'triangle', .12); const p = poolAt(i, S.pt); ring(p.x, .1, p.z, AMBER, POOL, .5); }
    } else if (S.phase === 4) {
      if (hit(.02)) { banner('CASE CLOSED?', 'Jar, door or ledger', CREAM); tone(400, 80, 1.6, 'sawtooth', .2); shake(.9); ring(0, .1, -10, '#ffffff', 16, .8); }
      if (hit(1.2)) { shake(.8); tone(90, 30, .8, 'square', .2); emit(0, 3, -11, ['#e8d8a0', VIOLET], { n: 50, speed: 8, up: 6, size: .3 }); vellSays('p4', 'The court... rests its head. Only one jar is left.'); }
      if (hit(2.4)) nibSays('p4n', 'Smash it, sneak it out the door, or fix the ledger!');
    }
  }
  function deathScene(b, prev) {
    const d = b.dead, hit = at => prev < at && d >= at, pick = S.pick || 3;
    if (hit(.02)) { banner(['THE QUIET WAY OUT', 'RECORD AMENDED', 'JAIL BREAK'][pick - 1], 'The night is un-filed', CREAM); shake(.8); tone(400, 60, 1.2, 'sawtooth', .22); }
    for (let i = 0; i < 5; i++) if (hit(.3 + i * .28)) { tone(1400 + i * 200, 300, .2, 'square', .1); shake(.3); emit(rand(-5, 5), rand(5, 9), -17, [VIOLET, '#e8f4ff', AMBER], { n: 26, speed: 8, up: 3, size: .3 }); ctx.fx?.shock?.(rand(-5, 5), rand(5, 9), -16.5, VIOLET, 2, .3); }
    if (hit(2.5)) { ctx.flash?.('#ffffff'); shake(1.3); tone(60, 24, 1.6, 'sawtooth', .32); tone(523, 1046, .7, 'triangle', .14, .2); ctx.fx?.pillar?.(0, 0, -16, CREAM, 4, 34, 1.4); for (let k = 0; k < 5; k++) ring(0, .2, -10, [CREAM, VIOLET, AMBER][k % 3], 6 + k * 4, .5 + k * .14); }
    if (hit(3.1)) { tone(700, 1100, .12, 'square', .14); ring(0, .1, -1.5, VIOLET, 3, .5); emit(0, 1, -1.5, [VIOLET, CREAM], { n: 30, speed: 4, up: 4 }); }
    if (hit(3.7)) vellSays('out', 'I will attend. I will sit in the dark bit.');
    if (hit(4.4)) { floatAt(0, 3.2, -1.5, pick === 1 ? 'shhh' : pick === 2 ? '*stamp*' : 'FREE!', VIOLET); for (let k = 0; k < 3; k++) tone([523, 659, 784][k], [523, 659, 784][k], .5, 'triangle', .1, k * .14); }
    // the night comes apart into scraps; the shadows go home their own way
    G.scraps.visible = d > .5;
    for (let i = 0; i < G.scrapN; i++) {
      const a = rnd(i, 1), c = rnd(i, 2), u = d - .5 - rnd(i, 3) * 2;
      let x = (a - .5) * 40, y = 6 + c * 14, z = BZ - .5, s = .001;
      if (i < 24 && d > 2.8) {                     // little shadows, freed
        const j = i % 8, part = Math.floor(i / 8), v = clamp((d - 2.9 - j * .12) / 1.8, 0, 1), side = j % 2 ? 1 : -1;
        const sx = pick === 1 ? lerp(side * (3 + j * .5), side * .5, v) : pick === 2 ? side * (3 + j * .9) : side * (2 + j * 1.1) * (1 + v);
        const sz = pick === 1 ? lerp(-6, 12, v) : -5 + Math.sin(j * 2.3) * 3;
        const hop = pick === 3 ? Math.abs(Math.sin(v * 9 + j)) * 2.4 : pick === 2 ? v * v * 9 : Math.abs(Math.sin(v * 22)) * .2;
        const show = v > 0 && v < .98 ? 1 : .001;
        place(G.scraps, i, sx, hop + [.45, 1.05, 1.05][part], sz, [.6, .7, .18][part] * show, [.7, .5, .18][part] * show, .3 * show);
        if (part === 2) place(G.scraps, i, sx + .15, hop + 1.1, sz + .2, .14 * show, .14 * show, .06 * show);
        G.scraps.setColorAt(i, C.set(part === 2 ? '#fff8d0' : '#2c1c50'));
        continue;
      }
      if (u > 0) {
        const fade = Math.max(.001, 1 - u / 2.6);
        x += (a - .5) * 14 * u; y += (3 + c * 7) * u - 3.4 * u * u; z += (rnd(i, 4) * 12) * u; s = (.5 + rnd(i, 5) * 1) * fade;
      }
      place(G.scraps, i, x, Math.max(.2, y), z, s, s * .7, s * .16, u * 5 * (a - .5), u * 7 * (c - .5));
    }
    G.scraps.instanceMatrix.needsUpdate = true; if (G.scraps.instanceColor) G.scraps.instanceColor.needsUpdate = true;
    G.vell.visible = d < 2.62;
    const small = d > 3;
    G.little.visible = small;
    if (small) {
      const land = ramp(d, 3, 3.6), bow = d > 4.2 ? Math.sin(Math.min(1, (d - 4.2) / .9) * Math.PI) : 0;
      G.little.position.set(0, (1 - land) * 7 + Math.sin(d * 9) * .08 * (1 - land), -1.5); G.little.scale.setScalar(1.3); G.little.rotation.x = bow * .45;
      for (const { s, w } of G.littleWings) w.rotation.y = s * (Math.sin(d * (d < 3.6 ? 22 : 3)) * (d < 3.6 ? .7 : .12));
    }
  }

  /* ================================================ the host runs the court ================================================ */
  const gateOf = b => S.phase === 1 ? b.max * 2 / 3 : S.phase === 2 ? b.max / 3 : 1;
  const aliveList = () => ctx.party().filter(q => q.alive);

  function begin(key) {
    const who = aliveList(), list = who.length ? who : [{ x: 0, z: 4 }];
    S.seq = (S.seq + 1) % 100000; S.move = ID[key]; S.t = 0; L.fired = -1; L.sent = -1;
    const a = list[S.seq % list.length], c = list[(S.seq + 1) % list.length];
    if (S.phase === 2) {
      S.ax = r1(clamp(a.x, -9, 9)); S.az = rowOf(a.z + FEET); S.bx = r1(clamp(c.x, -9, 9)); S.bz = rowOf(c.z + FEET);
    } else {
      const [ax, az] = inside(a.x, a.z, 12); let [bx, bz] = inside(c.x, c.z, 12);
      if (list.length < 2) [bx, bz] = inside(ax + (ax > 0 ? -6 : 6), az + rand(-3, 3), 11);
      S.ax = r1(ax); S.az = r1(az); S.bx = r1(bx); S.bz = r1(bz);
    }
    if (key === 'contempt') {                      // the ring goes where the light will still be, and everyone can get to it
      const spots = [[0, CZ]];
      for (let k = 0; k < 3; k++) { const p = poolAt(k, S.pt + 2.4); if (p.r) spots.push([p.x, p.z]); }
      const worst = ([x, z]) => Math.max(...list.map(q => Math.hypot(q.x - x, q.z - z)));
      const fair = spots.filter(p => worst(p) <= 10.5).sort((p, q) => Math.abs(worst(p) - 7) - Math.abs(worst(q) - 7));
      const best = fair[0] ?? spots.sort((p, q) => worst(p) - worst(q))[0];
      S.bx = r1(best[0]); S.bz = r1(best[1]);
      floatAt(S.bx, 2.4, S.bz, 'CONTEMPT!', '#ffd86a');
    }
    L.strikeKey = null;
  }

  function send(s) {                              // floor markers go through the game, so guests see them too
    const time = s.W;
    L.pendingUntil = Math.max(L.pendingUntil, L.clock + time);
    const base = { time: r2(time), dmg: Math.round(s.dmg * relief()), knock: s.knock, color: s.color, fx: s.fx };
    if (s.kind === 'safe') ctx.warn({ ...base, x: s.x, z: s.z, r: s.r, dir: s.x, len: s.z });
    else ctx.warn({ ...base, x: s.x, z: s.z, dir: s.dir, len: s.len, width: s.width });
  }

  function flurry() {                             // the light side dish: his wig puffs and moths fly out
    const who = aliveList(); if (!who.length) return;
    const q = who[Math.random() * who.length | 0], from = [r1(rand(-3, 3)), S.phase === 2 ? -10 : -11.5];
    const dir = Math.atan2(q.x - from[0], q.z - from[1]);
    for (let k = -2; k <= 2; k++) ctx.bolt?.(from[0], .9, from[1], r2(dir + k * .21), 7.2, k % 2 ? CREAM : VIOLET, Math.round(DMG.L * relief()), .5, 4);
    emit(from[0], 5, from[1] - 3, [WIG, CREAM], { n: 30, speed: 6, up: 1, g: 3, life: .6, size: .3 }); tone(900, 1600, .2, 'triangle', .08);
  }

  function openWindow() {
    S.win = 6 + .5 * (goblins() - 1) + (L.downs >= 2 ? 1 : 0); S.allow = .12; S.open = 0; S.spots = 0; S.move = 0; S.t = 0; S.jars = Math.min(9, S.jars + 1);
    if (S.phase === 1) { S.ax = r1(rand(-3, 3)); S.az = r1(rand(-6, -4)); }
    else if (S.phase === 2) { S.ax = r1(rand(-3, 3)); S.az = 9; }
    else { S.ax = r1(rand(-1, 1)); S.az = r1(CZ); }
    L.winAttack = 1.6; L.pulled = false;
  }

  function nextPhase(n) {
    S.phase = n; S.trans = TR[n]; S.pt = 0; S.move = 0; S.t = 0; S.spots = 0; S.open = 0; S.win = 0; S.allow = 0; L.lastU = 0;
    L.litT = 6; L.cool = .8; L.side = 4; L.downs = 0; L.deck = []; L.strikeKey = null;
    if (n === 4) { S.ax = 0; S.az = 3; S.jars = 0; S.pick = 0; L.ledger = 0; L.carry = 0; }
    const g = Math.min(4, goblins());
    if (n < 4) ctx.drop?.(0, CZ + (n === 2 ? 7.5 : 0), Array(g).fill(40));
  }

  function hostOpener(dt, party) {
    if (!(S.spots & 16)) {
      L.litT -= dt;
      if (L.litT <= 0) { S.spots = 16; S.open = 0; }
      return;
    }
    let mask = 0, n = 0, weight = 0;
    if (S.phase === 2) { for (const q of party) if (q.alive && onHawk(q.x, q.z + FEET)) { n++; } }
    else for (let k = 0; k < spotCount(); k++) {
      const [x, z] = spotAt(k);
      const q = party.find(q => q.alive && Math.hypot(q.x - x, q.z - z) < 1.15 && (S.phase === 3 || (L.speed[q.peer] ?? 0) < 1.6));
      if (q) { mask |= 1 << k; n++; weight += S.phase === 1 ? clamp((LAMP[1] - z) / 14, 0, .2) : 0; }
    }
    S.spots = 16 | mask;
    S.open = r2(clamp(S.open + (n ? dt * (1 + .5 * (n - 1) + (n === 1 ? .12 - weight * .6 : 0)) / 1.6 : -dt * .6), 0, 1));
    if (n && S.open >= 1) openWindow();
  }

  function hostFinisher(dt, party) {
    if (S.pt < TR[4] + .6) return;
    const sorted = [...party].sort((a, b) => String(a.peer).localeCompare(String(b.peer)));
    if (S.pick) return;
    if (S.jars > 0) {                              // somebody is tiptoeing it to the door
      const q = sorted[S.jars - 1];
      if (!q || !q.alive || (L.speed[q.peer] ?? 0) > 7) {
        const [x, z] = inside(q?.x ?? 0, q?.z ?? 3, 11);
        S.jars = 0; S.ax = r1(x); S.az = r1(z); L.carry = -1.5; floatAt(x, 2.6, z, q?.alive ? 'CLINK! TIPTOE!' : 'CLINK!', '#ffffff'); tone(1800, 700, .25, 'square', .12);
        return;
      }
      if (Math.hypot(q.x, q.z - (doorZ() - .4)) < 1.7) { S.jars = -1; S.pick = 1; floatAt(0, 3, doorZ() - 1, 'SHHH. OUT YOU GO.', '#8affb0'); tone(784, 1046, .5, 'triangle', .14); }
      return;
    }
    // stand on the ledger to swap it
    if (party.some(q => q.alive && Math.hypot(q.x - LEDGER[0], q.z - LEDGER[1]) < 1.6)) { L.ledger += dt; if (L.ledger >= 1.5) { S.pick = 2; floatAt(LEDGER[0], 3, LEDGER[1], 'SWAPPED!', '#ff8ab0'); tone(200, 90, .2, 'square', .2); } }
    else L.ledger = Math.max(0, L.ledger - dt);
    // lean against the jar, without swinging, to pick it up (after the arrow has had time to show)
    if (S.pt < TR[4] + 3.2) return;
    let near = -1;
    sorted.forEach((q, i) => { if (q.alive && Math.hypot(q.x - S.ax, q.z - S.az) < 1.25 && (L.speed[q.peer] ?? 0) < 2.5) near = i; });
    L.carry = near >= 0 ? L.carry + dt : Math.min(0, L.carry + dt);
    if (L.carry >= .8 && !S.pick) { S.jars = near + 1; L.carry = 0; floatAt(S.ax, 3, S.az, 'GENTLY...', '#c8a0ff'); tone(523, 784, .2, 'triangle', .1); }
  }

  function hostTurn(b, dt) {
    const party = ctx.party();
    for (const q of party) {
      const key = q.peer, last = L.last[key];
      if (last && dt > 0) L.speed[key] = lerp(L.speed[key] ?? 0, Math.hypot(q.x - last.x, q.z - last.z) / dt, .35);
      if (last?.alive && !q.alive) L.downs++;
      L.last[key] = { x: q.x, z: q.z, alive: q.alive };
    }
    if (S.trans) return;
    if (S.phase === 4) return hostFinisher(dt, party);
    if (S.win > 0) {
      if ((L.winAttack -= dt) <= 0 && L.winAttack > -9 && !S.move) { L.winAttack = -10; begin('hands'); }
      return;
    }
    if (b.hp <= gateOf(b) + .5 && L.clock > L.pendingUntil + .25 && !(S.move && S.t < moveEnd())) return nextPhase(S.phase + 1);
    if (b.hp <= gateOf(b) + .5) return;
    hostOpener(dt, party);
    if (S.win > 0) return;
    if (!S.move && (L.cool -= dt) <= 0 && aliveList().length) {
      if (!L.deck.length) L.deck = [...DECK[S.phase]];
      begin(L.deck.shift());
    }
    if (S.phase >= 2 && (L.side -= dt) <= 0) { L.side = (S.phase === 2 ? 5 : 3.8) * (goblins() >= 3 ? .8 : 1) * rand(.9, 1.15); if (S.move !== ID.contempt && S.move !== ID.comb) flurry(); }
  }

  /* ================================================ each frame ================================================ */
  function frame(b, dt, isHost) {
    if (!G) return;
    L.clock += dt;
    if (isHost && !L.wasHost) { L.sent = S.t; L.cool = 1; L.litT = Math.min(L.litT, 3); L.side = 4; L.pendingUntil = L.clock + 1; }   // taking over: never repeat markers already sent
    L.wasHost = isHost;
    const intro = b.intro > 0, dead = b.dead > 0, me = ctx.me;
    if (dead) {
      if (!L.dead) { L.dead = .0001; S.move = 0; S.trans = 0; S.win = 0; flash(null, false); if (me.y < 0) me.y = 0; G.snap = true; }
      b.invuln = 0;
    } else if (!intro) {
      S.pt += dt;
      if (S.trans > 0) {
        const u = TR[S.phase] - S.trans;
        transCues(L.lastU, u + dt); L.lastU = u + dt;
        S.trans = Math.max(0, S.trans - dt);
      } else if (S.win > 0) {
        S.win = Math.max(0, S.win - dt);
        if (!S.win) { S.move = 0; L.cool = 1.5; L.litT = 6.5; floatAt(S.ax, 4, S.az, 'ORDER! ORDER!', '#ffffff'); tone(120, 60, .35, 'square', .2); tone(120, 60, .35, 'square', .2, .25); shake(.6); }
      }
      if (S.move && !S.trans) {
        S.t += dt * pace();
        const list = strikes(), name = MOVES[S.move].key;
        list.forEach((s, i) => {
          if (isHost && (s.kind === 'lane' || s.kind === 'safe') && L.sent < s.at && S.t >= s.at) send(s);
          const at = landsAt(s);
          if (L.fired < at && S.t >= at) {
            L.pendingUntil = Math.max(L.pendingUntil, L.clock + (s.travel ?? 0));
            if (s.kind === 'arc') { tone(1400, 250, .3, 'sawtooth', .1); shake(.2); }
            if (s.kind === 'beam' && !i) { tone(300, 1500, .9, 'sawtooth', .1); ctx.flash?.('#fff4c0'); shake(.25); }
            if (s.kind === 'row') { tone(200, 60, .25, 'square', .14); shake(.2); }
            if (s.kind === 'front' || s.kind === 'comb' || s.kind === 'jar') tone(500, 140, .4, 'sawtooth', .09);
          }
        });
        if (L.fired < .1 && S.t >= .1) {          // the wind-up is heard as well as seen
          const f = { gust: [180, 420], whip: [300, 900], hands: [110, 90], scissor: [900, 1800], jars: [240, 200], comb: [500, 1100], contempt: [70, 500] }[name];
          tone(f[0], f[1], .5, name === 'hands' ? 'square' : 'triangle', .11); if (name === 'jars' || name === 'hands') tone(1700, 1500, .08, 'square', .06, .2);
        }
        L.sent = Math.max(L.sent, S.t); L.fired = Math.max(L.fired, S.t);
        if (S.t >= moveEnd() + MOVES[S.move].recover) { S.move = 0; S.t = 0; L.cool = REST[S.phase] + (L.downs >= 2 ? .2 : 0); }
      }
      if (isHost) hostTurn(b, dt);
      b.invuln = S.win > 0 || S.phase === 4 && !S.trans ? 0 : .2;
      if (S.phase === 1 && !S.trans && S.spots & 16) nibSays('hawk', 'Moths fear hawks! Stand on a paw between lamp and wall!');
      if (S.phase === 2 && !S.trans && S.spots & 16) nibSays('hawk2', 'Get inside the dashed hawk, all together if you can!');
    }
    // this device's own goblin
    if (!intro && !dead) {
      if (S.phase === 2 && (!S.trans || TR[2] - S.trans > 2.4)) platform(dt);
      else if (S.phase === 2) { const u = ramp(TR[2] - S.trans, .2, 2.4); if (me.dead <= 0) { L.from ??= { x: me.x, z: me.z }; me.x = lerp(L.from.x, clamp(L.from.x, -4, 4), u); me.z = lerp(L.from.z, 9, u); me.y = 0; me.shieldT = Math.max(me.shieldT ?? 0, .5); L.px = me.x; L.pz = me.z; } L.plat.live = false; }
      else if (S.phase === 3 && S.trans) { if (me.dead <= 0) { const u = ramp(TR[3] - S.trans, .4, 2.6); L.from3 ??= { x: me.x, z: me.z }; const [tx, tz] = inside(L.from3.x * .25, L.from3.z, DAIS - .8); me.x = lerp(L.from3.x, tx, u); me.z = lerp(L.from3.z, tz, u); me.y = 0; me.vy = 0; me.shieldT = Math.max(me.shieldT ?? 0, .8); } L.dark = 0; }
      else if (S.phase === 3) inkFloor(dt);
      else if (me.y < 0) me.y = 0;
      judge();
      if (!isHost) L.ledger = S.phase === 4 && !S.pick && ctx.party().some(q => q.alive && Math.hypot(q.x - LEDGER[0], q.z - LEDGER[1]) < 1.6) ? Math.min(1.5, L.ledger + dt) : 0;      // only to draw the ring
    }
    L.camZ = L.camZ === undefined ? me.z : L.camZ + (me.z - L.camZ) * Math.min(1, dt * 3);
    // pose and draw
    const P = composePose(b, L.clock);
    if (intro) { const k = clamp((3.4 - b.intro) / 3.4, 0, 1); introCues(k, L.introK, dt); L.introK = k; G.snap = true; }
    applyPose(P, b, dt);
    scenery(dt, b);
    setWeak(b, dt);
    drawStrikes();
    drawOpener();
    drawPuppets(dt);
    if (dead) { deathScene(b, L.dead); L.dead = b.dead; }
    for (const B of [G.tele, G.teleGlow, G.puppets, G.hawkFlat, G.ringDraw]) flush(B);
  }

  /* ---------- visuals riding on floor markers (every device) ---------- */
  function rider(name, build) {
    ctx.warningFx?.(name, w => {
      if (!G) return { step() {}, end() {} };
      const stage = G, g = group(stage.root, w.x, 0, w.z), v = build(w, g);
      let done = false, last = (w.t ?? 0) / w.time; v.step(last);
      return {
        step(f) { last = f; if (!done && G === stage) v.step(f); },
        end(hit = true) {
          if (done || G !== stage) return; done = true;
          if (!hit || L.dead || last < .8) return drop(g);
          v.hit?.(); if (v.linger) G.fade.push({ g, t: 0, time: v.linger, after: v.after }); else drop(g);
        }
      };
    });
  }
  const drop = g => { g.parent?.remove(g); g.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); };
  const piece = (g, mat, sx, sy, sz, x = 0, y = 0, z = 0) => { const m = mesh(g, G.geo.box, mat, x, y, z); m.userData.shared = true; m.userData.noShadow = true; m.scale.set(sx, sy, sz); return m; };
  function riders() {
    rider('vell-gust', (w, g) => {
      g.rotation.y = w.dir;
      const waves = [0, 1].map(() => { const m = mesh(g, G.gustGeo, G.dust); m.userData.shared = true; m.userData.noShadow = true; m.scale.set(w.width, 1, w.len / 2); return m; });
      const at = k => waves.forEach((m, i) => { m.position.z = ((i * .5 + k) % 1) * w.len * .5; });
      return { step(f) { at(f * f * .7); for (const m of waves) m.scale.y = .4 + f; }, hit() { tone(200, 700, .3, 'sawtooth', .1); shake(.2); }, linger: .35, after(k) { at(.7 + k * 2); for (const m of waves) m.scale.y = 1.4 * (1 - k); } };
    });
    rider('vell-hand', (w, g) => {                 // a black hand with long fingers creeping down the lane
      g.rotation.y = w.dir;
      const hand = group(g, 0, .13, 0);
      const arm = piece(hand, G.shade, w.width * .34, .04, 1, 0, 0, 0);
      const palm = group(hand);
      model(palm, (b, l) => {
        l.box(0, .01, 0, 1.7, .04, 1.2, '#1a0a2e');
        for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .46, a = (i - 1.5) * .16; l.box(x, .012 + i * .001, 1.05, .3, .04, 1.2, '#1a0a2e', 'plain', 0, a); l.box(x + a * 1.2, .014 + i * .001, 2, .2, .04, 1, '#1a0a2e', 'plain', 0, a * 1.6); l.box(x + a * 1.9, .03, 2.55, .12, .05, .34, '#c8a0ff', 'plain', 0, a * 1.6); }
      });
      const to = f => { const d = 2 + f * (w.len - 5); palm.position.z = d; arm.scale.z = d; arm.position.z = d / 2; };
      return { step(f) { to(f * f); hand.scale.x = .8 + f * .25; }, hit() { to(1); hand.position.y = .9; palm.scale.set(1.1, 14, 1); tone(150, 50, .3, 'square', .16); shake(.2); for (let d = 3; d < w.len; d += 3.5) emit(w.x + Math.sin(w.dir) * d, .3, w.z + Math.cos(w.dir) * d, ['#1a0a2e', '#8a5ad8'], { n: 6, speed: 2, up: 4, size: .26 }); }, linger: .3, after(k) { hand.position.y = .9 * (1 - k); hand.scale.x = 1 - k; } };
    });
    rider('vell-jar', (w, g) => {
      const roll = group(g), jar = group(roll);
      model(jar, (b, l) => {
        b.box(0, 0, 0, 1.3, 1.7, 1.3, '#7a5aa8'); b.box(0, 0, 0, 1.7, 1.3, 1.3, '#7a5aa8'); for (const y of [-.95, .95]) b.box(0, y, 0, 1.1, .3, 1.1, '#e8c060', 'metal'); b.box(0, 1.25, 0, .7, .4, .7, '#c89058', 'wood');
        l.box(0, -.1, .7, .8, .9, .08, '#241440'); for (const s of [-1, 1]) l.box(s * .2, .15, .76, .18, .2, .04, '#fff8d0'); l.box(-.5, .5, .68, .16, .5, .04, '#e8f4ff');
      }, { see: true });
      jar.rotation.z = Math.PI / 2;
      const s = Math.sin(w.dir), c = Math.cos(w.dir); roll.rotation.y = w.dir;
      const at = d => roll.position.set(s * d, 1.05, c * d);
      return { step(f) { at(.8); jar.rotation.x = Math.sin(f * 34) * .35 * f; roll.position.y = 1.05 + Math.abs(Math.sin(f * 17)) * .3 * f; }, hit() { tone(90, 220, .5, 'square', .14); shake(.3); }, linger: .7, after(k) { at(.8 + k * w.len); jar.rotation.x += .55; if (Math.random() < .6) emit(roll.position.x + g.position.x, .2, roll.position.z + g.position.z, ['#c8a0ff', '#e8c060'], { n: 3, speed: 3, up: 3 }); } };
    });
  }

  /* ================================================ lifecycle ================================================ */
  function start(b) {
    dispose();
    const stage = stageOf();
    G = { root: new THREE.Group(), own: [], fade: [], cur: {}, snap: true, flashed: null, boxes: 0 };
    stage.add(G.root);
    G.geo = { box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CircleGeometry(1, 48), hoop: new THREE.RingGeometry(.86, 1, 48), cone: new THREE.CylinderGeometry(.18, 1, 1, 20, 1, true) };
    G.wingMat = tintable(M.glow);
    G.flashMat = flat('#ffffff'); G.dust = soft('#e8dcff', .6); G.shade = flat('#1a0a2e');
    Object.assign(S, { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: 4, bz: 6, win: 0, allow: 0, open: 0, seed: 1 + Math.floor(Math.random() * 9000), pt: 0, spots: 0, jars: 0, pick: 0 });
    for (const k of Object.keys(L)) delete L[k];
    Object.assign(L, { clock: 0, said: {}, tick: {}, dead: 0, fired: -1, sent: -1, cool: 1.2, litT: 6, side: 4, deck: [], downs: 0, last: {}, speed: {}, walk: {}, plat: { live: false, dodge: 0, run: 0, carry: 0, coyote: 0, drop: 0, on: 0, vz: 0, x: 0, feet: 9.5 }, px: ctx.me.x, pz: ctx.me.z, dark: 0, ledger: 0, carry: 0, pendingUntil: 0, lastU: 0, introK: 0, winAttack: -10, wasHost: ctx.isHost() });
    G.vell = group(G.root, 0, 0, BZ);
    { const b2 = kit.builder(1); for (let i = 0; i < 9; i++) b2.box((rnd(i, 5) - .5), .35 + rnd(i, 6), rnd(i, 7), .03, .07, .16 + rnd(i, 8) * .12, '#ffffff'); G.boxes += b2.size; G.gustGeo = b2.mesh(new THREE.Group(), M.glow).geometry; }
    buildArena(); buildPaper(); buildDark(); buildWings(); buildBody(); buildHead(); buildProps();
    b.x = 0; b.y = 0; b.z = BZ; b.invuln = 0;
    Object.assign(b.target, { visible: false, x: 0, y: -60, z: BZ, r: .1 });
    // room to see all of him: longer sight lines and softer fog than a dungeon floor
    if (stage.fog) { G.fog = [stage.fog.near, stage.fog.far]; stage.fog.near = 60; stage.fog.far = 150; }
    const before = stage.onBeforeRender;
    G.before = before;
    stage.onBeforeRender = (renderer, s, camera, target) => { before?.call(stage, renderer, s, camera, target); if (!camera.isPerspectiveCamera) return; L.wide = camera.aspect > 1.7; L.tall = camera.aspect < 1; if (camera.far < 160) { camera.far = 160; camera.updateProjectionMatrix(); } };
    frame(b, 0, false);
    L.wasHost = ctx.isHost();
  }

  function update(b, dt, isHost) {
    frame(b, dt, isHost);
    if (!G) return;
    for (let i = G.fade.length - 1; i >= 0; i--) {
      const f = G.fade[i]; f.t += dt;
      if (f.t >= f.time) { drop(f.g); G.fade.splice(i, 1); } else f.after?.(f.t / f.time);
    }
  }

  function damageIn(b, dmg) {                     // host: what a blow is really allowed to take
    if (b.dead || b.intro > 0 || S.trans || !(dmg > 0)) return 0;
    if (S.phase === 4) {
      if (!weakSpot(b)) return 0;
      if (!S.pick) {                               // bonking the big jar: once to crack it, once to burst it
        if (S.open < .5) { S.open = .5; L.cracked = L.clock; floatAt(S.ax, 3.4, S.az, 'CRACK! AGAIN!', '#ffffff'); tone(2200, 600, .2, 'square', .14); shake(.3); return 0; }
        if (L.clock - (L.cracked ?? 0) < .3) return 0;
        S.pick = 3;
      }
      return b.hp;
    }
    if (!(S.win > 0)) {
      if (L.clock - (L.clang ?? -9) > 1) { L.clang = L.clock; floatAt(0, 6, -10, 'CLANG', '#c8ccd8'); tone(1600, 900, .08, 'square', .08); }
      return 0;
    }
    const gate = gateOf(b);
    let d = clamp(dmg, .007 * b.max, .04 * b.max);
    d = Math.max(0, Math.min(d, S.allow * b.max, b.hp - gate));
    S.allow = Math.max(0, S.allow - d / b.max);
    if (S.allow <= .001 || b.hp - d <= gate + .5) {
      if (!L.pulled) { L.pulled = true; floatAt(S.ax, 4.4, S.az, 'HE PULLS BACK', '#ffffff'); tone(160, 70, .5, 'sawtooth', .14); }
      S.win = Math.min(S.win, .5);
    }
    return d;
  }

  const state = () => [S.phase, r2(S.trans), S.move, r2(S.t), S.seq, r1(S.ax), r1(S.az), r1(S.bx), r1(S.bz), r2(S.win), Math.round(S.allow * 1000) / 1000, r2(S.open), S.seed, r2(S.pt), S.spots, S.jars, S.pick];
  function apply(b, n) {
    if (!Array.isArray(n) || n.length < 17 || !n.every(Number.isFinite)) return;
    const [phase, trans, move, t, seq, ax, az, bx, bz, win, allow, open, seed, pt, spots, jars, pick] = n;
    const p = clamp(phase | 0, 1, 4);
    if (p !== S.phase) { S.phase = p; S.trans = clamp(trans, 0, TR[p]); L.lastU = S.trans && TR[p] - S.trans < .7 ? 0 : TR[p] - S.trans; L.plat.live = false; L.from = L.from3 = null; L.strikeKey = null; S.pt = pt; }
    else if (Math.abs(trans - S.trans) > .3) S.trans = clamp(trans, 0, TR[p]);
    if (seq !== S.seq || move !== S.move) {
      if (!(move === 0 && S.move && seq === S.seq && S.t > moveEnd())) { S.move = MOVES[move] ? move : 0; S.t = t; L.fired = t < .5 ? -1 : t; L.sent = t; L.strikeKey = null; }
    } else if (Math.abs(t - S.t) > .3) S.t = t;
    if (Math.abs(pt - S.pt) > .3) S.pt = pt;
    if (win > 0 !== S.win > 0 || Math.abs(win - S.win) > .3) S.win = clamp(win, 0, 12);
    Object.assign(S, { seq, ax, az, bx, bz, allow, open: clamp(open, 0, 1), seed: seed | 0, spots: spots | 0, jars: jars | 0, pick: clamp(pick | 0, 0, 3) });
  }

  function dispose() {
    if (!G) return;
    const stage = stageOf();
    flash(null, false);
    stage.remove(G.root);
    G.root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); });
    Object.values(G.geo).forEach(g => g.dispose());
    G.wallGeo?.dispose(); G.gustGeo?.dispose(); G.tex?.dispose();
    G.own.forEach(m => m.dispose());
    if (G.fog && stage.fog) [stage.fog.near, stage.fog.far] = G.fog;
    stage.onBeforeRender = G.before ?? (() => {});
    if (ctx.me.y < 0) ctx.me.y = 0;
    G = null;
  }

  riders();

  // the warning he would give, for tests and bots: would standing at x,z be a mistake `ahead` seconds from now?
  function danger(x, z, ahead = 0) {
    if (!G || S.trans) return false;
    const pt = S.pt + ahead;
    if (S.phase === 2 && z + FEET > FALL) return true;
    if (S.phase === 3 && !litAt(x, z, pt, S.win - ahead)) return true;
    if (!S.move) return false;
    const tc = S.t + ahead * pace();
    return strikes().some(s => tc >= s.at && caught(s, x, z, tc));
  }

  const HUD = { gap: 'Dodge until the hawk lights up', 1: 'Stand on a paw: cast a HAWK!', 2: 'Get into the dashed HAWK!', 3: 'Ride a paw in the lantern light' };

  return {
    id: 'vell', gate: 'vell', setPiece: true, name: 'Vell, the Night Filing', title: 'His wings are the night', color: VIOLET, hp: 3000, radius: 3, height: 14, speed: 0, final: false, moves: [],
    deathTime: DEATH, outcomes: ['ghost', 'con', 'riot'],
    make: () => ({ root: new THREE.Group(), world: true, pose() {} }),
    custom: {
      layout(N) {
        const at = i => (i - (N - 1) / 2) * 1.5, cell = v => Math.floor(v / 1.5 + (N - 1) / 2 + .5);
        return { open: (i, j) => Math.hypot(at(i), at(j) - CZ) <= RAD, start: [cell(0), cell(12)], boss: [cell(0), cell(BZ)] };
      },
      theme: { sky: '#160e28', brick: [58, 34, 56], floor: [140, 96, 68], flame: ['#ff9a2e', '#fff0a0'], light: [1, .76, .5], base: [.8, .72, .7], air: ['#c8a0ff', '#f0e0b8', '#ffcc55'], pattern: 'tiles', wallH: 0, noTorch: true, noOuter: true, leaf: true },
      song: { bpm: 122, wave: 'triangle', lead: [12, null, 19, null, 15, null, 14, null, 12, null, 18, null, 17, null, null, null, 8, null, 15, null, 12, null, 11, null], bass: [-12, null, null, null, -13, null, null, null, -16, null, -17, null] },
      start, update, state, apply, dispose, damageIn, danger,
      info: () => ({ phase: S.phase, move: MOVES[S.move]?.key ?? null, win: S.win, open: S.open, step: S.phase === 4 ? S.jars : S.spots, t: S.t, pt: S.pt, pick: S.pick, lit: !!(S.spots & 16), boxes: G?.boxes ?? 0 }),
      // where to go to work the opener or finisher (tests, bots and hints)
      goals() {
        if (S.phase === 4) return { jar: [S.ax, S.az], door: [0, doorZ() - .4], ledger: LEDGER.slice() };
        if (S.phase === 2) { const h = hawkAt(); return { spots: [[h.x, h.s - FEET]] }; }
        return { spots: Array.from({ length: spotCount() }, (_, k) => spotAt(k)) };
      },
      outcome: () => ['ghost', 'con', 'riot'][S.pick - 1] ?? 'riot',
      hud(b) {
        if (b.dead > 0 || b.intro > 0) return '';
        if (S.trans) return ['', '', 'Hold on: the court is folding!', 'The lamps are going out!', 'He is out of order!'][S.phase];
        if (S.phase === 4) return S.pick ? 'One last bonk on his nose!' : S.jars > 0 ? 'Tiptoe to the door. No Roll!' : 'Bonk jar, door, or swap ledger';
        if (S.win > 0) return 'Hit the golden arrow!';
        return S.spots & 16 ? HUD[S.phase] : S.phase === 2 ? 'Roll jumps. Up climbs ribbons' : S.phase === 3 ? 'Stay in the light!' : HUD.gap;
      },
      camera(b) {
        const tall = L.tall ? 7 : 0, wide = L.wide ? 1 : 0;
        const u = S.trans ? TR[S.phase] - S.trans : 9;
        if (S.phase === 2 && u > 1.2 || S.phase === 3 && u < 1.2) {      // straight down, aimed so the whole theatre stays in view
          const dist = 21 + tall * 1.5 + wide * .5, off = clamp(.6 - (L.camZ ?? 6) * .78, -8.4, -1.9);
          return { dist, pitch: 1.52, lift: clamp(dist - (dist + 1.25) * 2.83 / (1.14 - off), 0, 15), yaw: 0, track: 0 };
        }
        if (S.phase === 3) return { dist: 16.5 + tall + wide, pitch: .64, lift: 1.8, yaw: 0, track: 0 };
        if (S.phase === 4) return { dist: 15.5 + tall + wide, pitch: .74, lift: .8, yaw: 0, track: 0 };
        return { dist: 14.5 + tall + wide * 3, pitch: .42, lift: 3.4 + wide * 1.1, yaw: 0, track: 0 };
      },
      // the entrance and the goodbye have their own camera; returns false the rest of the time
      shot(b, camera) {
        const tall = camera.aspect < 1 ? 1.45 : 1;
        if (b.dead > 0) {
          const end = ramp(b.dead, 2.8, 3.9), me = ctx.me;
          camera.position.set(Math.sin(b.dead * .5) * 5 * (1 - end), lerp(9, 4.6, end), lerp(24 * tall, Math.max(9 * tall, me.z + 7), end));
          camera.lookAt(0, lerp(8.5, 2, end), lerp(-17, -1.5, end));
          return true;
        }
        if (b.intro > .5) {                       // low and behind the goblins: the wallpaper fills the view, then wakes up
          const k = clamp((3.4 - b.intro) / 2.9, 0, 1), far = ramp(k, .5, 1);
          camera.position.set(lerp(-6, 0, ease(k)), lerp(5.2, 8.2, far), lerp(23, 25, far) * tall);
          camera.lookAt(lerp(-6, 0, ease(k)), lerp(13, 8, far), lerp(-30, -19, far));
          return true;
        }
        return false;
      }
    }
  };
}
