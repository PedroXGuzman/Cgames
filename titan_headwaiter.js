// The Headwaiter. The Clearers woke the Colossus, tied an apron on the sleeping god and told it supper was over,
// so it is clearing the world off the table, chairs first. Goblins beat him at his own job: he SERVES, they send it
// back. A golden dish flies across the table, bounces on a gold ring, and a BONK (or a Roll into it) returns it. He
// backhands it faster every time until he misses and takes it on the nose: face down, forehead keystone on the floor.
// Three courses: THE BANQUET (flat), THE CHAIR TOWER (three tiers and moving plank ramps) and THE GREAT CLEARING
// (a rally on the run down a mile of tables), then one last polite bonk.
// Same shape as finale2.js createFinale. Imports nothing. Every pose, prop and danger comes from state(), so guests draw
// exactly what the host plays; each device moves and judges only its own goblin.
// The rally needs nothing beyond party positions: while the dish bounces it IS b.target, so every weapon can return it
// (through damageIn when the engine calls it, or by the hp it took when it does not), a Roll into it returns it too,
// and ctx.swings() is only an extra.

export function createTitan(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS;
  const CZ = 1.5, RAD = 13.5, BZ = -18, TAU = Math.PI * 2, PI = Math.PI, DEATH = 5.4, TRANS = 3.8, _ = null;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a, b) => a + Math.random() * (b - a), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, mod = (a, n) => ((a % n) + n) % n;
  const rnd = (a, b = 0) => { let h = Math.imul((a | 0) + 1, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const inside = (x, z, r) => { const dz = z - CZ, d = Math.hypot(x, dz); return d > r ? [x * r / d, CZ + dz * r / d] : [x, z]; };
  const stageOf = () => typeof ctx.scene?.add === 'function' ? ctx.scene : ctx.stage;

  const BASALT = '#9494ac', BASALT_D = '#74748c', BASALT_DD = '#50505f', BASALT_L = '#b4b4ca', APRON = '#14121a', APRON_L = '#2e2a44', SILVER = '#cfd8ea', SILVER_D = '#8a94b4', PALE = '#d8e0ee', WHITE = '#f4f7ff', FROST = '#9fe4ff', GOLD = '#ffc83d', GOLD_D = '#b8801c';
  const WARM = ['#e2603a', '#e8a23a', '#c8404a', '#d8749a', '#b8703a', '#d9a441'];
  const DMG = { L: 12, M: 18, H: 26, B: 32 };
  const WARN = { L: [1, .9, .8], M: [1.2, 1.05, .95], H: [1.4, 1.25, 1.15], B: [1.7, 1.7, 1.7] };
  const REST = [.6, .45, .3, .3], PACE = [1, 1.1, 1.2, 1.2], SCALE = [1, 1, 1, .95, .9];
  const NONE = 99;                                  // no second goblin to copy an aimed attack onto

  /* ---------- the few numbers that are the whole fight ---------- */
  const S = { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: NONE, bz: 0, win: 0, allow: 0, open: 0, seed: 1, pt: 0, serve: 0, ball: 0, rally: 0, bt: 0, tx: 0, tz: 4, down: 0, clear: 0, ramps: 0, scroll: 0 };
  const L = {};                                     // this device only
  let G = null;                                     // everything built for the fight

  /* ================= the shape of the game: pure questions, shared by drawing, judging and tests ================= */
  const goblins = () => clamp(ctx.party().length, 1, 4);
  const sorted = () => [...ctx.party()].sort((a, b) => String(a.peer) < String(b.peer) ? -1 : 1);
  /* ----- the rally ----- */
  // ball: 1 his serve on its way and bouncing, 2 flying back to him, 3 past his tray and into his face
  const HANG = .75, BACK = .45, SMASH = .55, GRACE = .4, BALL_R = .9;
  const HAND = [[-7.6, 6.4, -10.8], [7.6, 6.4, -10.8]];             // where the tray meets it, left and right
  const need = () => clamp([3, 3, 4, 4, 4][S.phase] + (goblins() > 2 ? 1 : 0), 3, 5);
  const flight = (n = S.rally) => Math.max(.6, (1.1 - .12 * n) / PACE[clamp(S.phase, 1, 3) - 1]) + (S.phase === 2 ? .2 : 0);
  const sideOfHim = () => (S.serve + S.rally) & 1;
  const hittable = (slack = 0) => S.ball === 1 && S.bt >= flight() - .12 && S.bt <= flight() + HANG + slack;
  function ballAt(t = S.bt) {                        // where the dish is: [x, y, z]
    const fy = floorAt(S.tx, S.tz), from = HAND[sideOfHim()];
    if (S.ball === 2) { const k = clamp(t / BACK, 0, 1), to = HAND[sideOfHim()], was = [S.tx, fy + 1, S.tz]; return [lerp(was[0], to[0], k), lerp(was[1], to[1], k) + Math.sin(k * PI) * 1.6, lerp(was[2], to[2], k)]; }
    if (S.ball === 3) {                              // back past the tray and square into his face
      const k = clamp(t / SMASH, 0, 1), hit = .72, face = [0, S.phase === 2 ? 14 : 12, -11.6];
      if (k < hit) { const u = k / hit; return [lerp(S.tx, face[0], u), lerp(fy + 1, face[1], u) + Math.sin(u * PI) * 1.5, lerp(S.tz, face[2], u)]; }
      const u = (k - hit) / (1 - hit); return [face[0] + u * 3.5, face[1] - u * u * 5, face[2] + u * 3];
    }
    const F = flight();
    if (t < F) { const k = clamp(t / F, 0, 1); return [lerp(from[0], S.tx, k), lerp(from[1], fy + .85, k) + Math.sin(k * PI) * 2.8, lerp(from[2], S.tz, k)]; }
    return [S.tx, fy + .85 + Math.abs(Math.sin(clamp((t - F) / HANG, 0, 1) * PI)) * 1.15, S.tz];
  }

  /* ----- his waiters: they walk seeded paths down the table, a pure function of the phase clock ----- */
  const WALK = 8;
  const staff = () => S.phase < 3 ? Math.min(3, goblins()) : 0;
  const period = () => goblins() >= 3 ? 9.5 : 11;
  function clearer(j, pt = S.pt) {                   // { x, y, z, wave, k } or null while he is off the floor
    const t = pt - 5 - j * 3.3;
    if (t < 0 || j >= staff()) return null;
    const wave = Math.floor(t / period()), k = (t - wave * period()) / WALK;
    if (k > 1) return null;
    const x0 = (rnd(S.seed + j * 71, wave) - .5) * 16, x1 = (rnd(S.seed + j * 131 + 3, wave) - .5) * 14;
    const x = lerp(x0, x1, k) + Math.sin(k * 9 + j * 2) * 1.6, z = lerp(-9.5, 12.5, k);
    return { x, y: floorAt(x, z), z, wave, k, j };
  }
  const knocked = c => Math.floor(S.clear / 101 ** c.j) % 101 === c.wave % 100 + 1;
  const clearersNow = (pt = S.pt) => { const list = []; for (let j = 0; j < 3; j++) { const c = clearer(j, pt); if (c && !knocked(c)) list.push(c); } return list; };
  const softer = () => SCALE[goblins()];

  /* ----- the chair tower: r > 9 floor, 5..9 one tier up, under 5 the top ----- */
  const rampCache = { key: '', list: [] };
  function rampsOf(i) {
    const key = S.seed + ':' + i;
    if (rampCache.key !== key) {
      const a = rnd(S.seed, i) < .5 ? -1 : 1, at = k => rnd(S.seed + 17 * k, i);
      rampCache.key = key;
      rampCache.list = [
        // short enough that there is always a way round past the foot of every plank
        { a: a * (.2 + at(1) * .6), top: 9, foot: 11.8, lo: 0, hi: 2.5 }, { a: -a * (1.45 + at(2) * .6), top: 9, foot: 11.8, lo: 0, hi: 2.5 },
        { a: -a * (.35 + at(3) * .6), top: 5, foot: 7.8, lo: 2.5, hi: 5 }, { a: a * (1.4 + at(4) * .6), top: 5, foot: 7.8, lo: 2.5, hi: 5 }
      ];
    }
    return rampCache.list;
  }
  const RAMP_W = 1.7;
  const tierH = r => r < 5 ? 5 : r < 9 ? 2.5 : 0;
  function surf(x, z) {
    let h = tierH(Math.hypot(x, z - CZ));
    for (const p of rampsOf(Math.floor(S.ramps))) {
      const s = Math.sin(p.a), c = Math.cos(p.a), u = x * s + (z - CZ) * c, v = x * c - (z - CZ) * s;
      if (Math.abs(v) < RAMP_W && u > p.top - .35 && u < p.foot) h = Math.max(h, p.lo + (p.hi - p.lo) * clamp((p.foot - u) / (p.foot - p.top), 0, 1));
    }
    return h;
  }
  const towered = () => S.phase === 2 && !(S.trans > TRANS - .5);
  const rise = () => S.phase !== 2 ? (S.phase === 3 && S.trans > 0 ? 1 - ramp(TRANS - S.trans, .25, 1.7) : 0) : (S.trans > 0 ? ramp(TRANS - S.trans, .7, 2.9) : 1);
  const floorAt = (x, z) => rise() > 0 ? surf(x, z) * rise() : 0;

  /* ----- the great clearing: tables, gaps, things sliding at you ----- */
  const SEG = 14, NSEG = 5, GAP = 1.7, NOB = 6, CATCH = 13;
  const gapZ = (k, sc) => mod(sc + k * SEG + 4, SEG * NSEG) - 40;
  const onStool = (x, z) => STOOLS.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 2);
  const inGap = (z, sc, pad = 0) => { for (let k = 0; k < NSEG; k++) if (Math.abs(z - gapZ(k, sc)) < GAP / 2 + pad) return true; return false; };
  function obstacle(j, sc) {
    const run = sc * 1.7 + j * 9.7 + 3, c = Math.floor(run / 58);
    return { x: (rnd(S.seed + j * 31, c) - .5) * 19, z: mod(run, 58) - 33, kind: j % 2 };
  }
  // where every chair is when the chase makes everyone stop for the last orders: never more than 4 u from anywhere
  const STOOLS = [];
  for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) {
    const x = i * 6.1 + (Math.abs(j) % 2 ? 3.05 : 0), z = CZ + j * 5.4;
    if (Math.hypot(x, z - CZ) <= 13.6) STOOLS.push([x, z]);
  }

  /* ----- moves: each is a short list of strikes, fixed the moment the wind-up starts ----- */
  const KEYS = [null, 'tray', 'napkin', 'stomp', 'cloches', 'stare', 'scraper', 'restack', 'orders', 'scraper+napkin', 'scraper+cloches', 'manners'];
  const ID = Object.fromEntries(KEYS.map((k, i) => [k, i]));
  const DECKS = [null,
    ['napkin', 'tray', 'stomp', 'cloches', 'stare', 'scraper', 'napkin', 'stomp', 'tray', 'cloches'],
    ['tray', 'restack', 'napkin', 'stomp', 'stare', 'restack', 'scraper', 'napkin', 'stomp'],
    ['cloches', 'scraper+napkin', 'stare', 'orders', 'napkin', 'scraper+cloches', 'tray', 'orders', 'napkin']
  ];
  const lane = (x, z, dir, len, width, on, hit, tier, extra) => ({ kind: 'lane', x: r1(x), z: r1(z), dir: r2(dir), len, width, on, hit, tier, ...extra });
  const NAPKIN = [[-6.5, -11.5], [6.5, -11.5]];
  const stompAt = (ax, az) => {                    // his heel lands six paces north of whoever he is looking at
    let dx = -ax, dz = -7 - az, d = Math.hypot(dx, dz);
    if (d < 1.5) { dx = 1; dz = 0; d = 1; }
    return [r1(ax + dx / d * 6), r1(az + dz / d * 6)];
  };
  function strikesFor(move, phase) {
    const key = KEYS[move], out = [];
    if (!key) return out;
    const p = clamp(phase, 1, 3) - 1, pace = PACE[p], W = WARN, { ax, az, bx, bz, seq } = S, two = bx !== NONE;
    const napkin = (on, warn) => {
      const aimed = two ? [[ax, az], [bx, bz]] : [[ax, az]];
      aimed.forEach(([x, z], n) => { const [ox, oz] = NAPKIN[two ? n : (seq % 2)]; out.push(lane(ox, oz, Math.atan2(x - ox, z - oz), 28, 2.6, on, on + warn, 'M', { fx: 'hw-snap', from: two ? n : seq % 2 })); });
    };
    const scraper = on => {
      const side = rnd(S.seed + 77, seq) < .5 ? -1 : 1;
      let gx = ax + side * (3 + rnd(S.seed + 78, seq) * 2.5);
      if (Math.abs(gx) > 8) gx = ax - side * 4;
      out.push({ kind: 'frontZ', on, hit: on + W.H[p], tier: 'H', gx: clamp(gx, -8.5, 8.5), gw: 4.4, speed: 10 });
    };
    const cloches = (on, few) => {
      const s = ax < 0 ? 1 : -1, xs = few ? [ax, ax + s * 8] : [ax, ax + s * 6, ax + s * 12];
      if (two && xs.every(x => Math.abs(x - bx) > 2.6)) xs.push(bx);
      xs.forEach((x, n) => out.push(lane(x, -12.5, 0, 28, 2.6, on + n * .14 / pace, on + n * .14 / pace + W.M[p], 'M', { fx: 'hw-cloche', n })));
    };
    if (key === 'tray') out.push({ kind: 'frontX', on: .2 / pace, hit: .2 / pace + W.H[p], tier: 'H', dir: seq % 2 ? 1 : -1, speed: 15 });
    if (key === 'napkin') napkin(.25 / pace, W.M[p]);
    if (key === 'stomp') { const [x, z] = stompAt(ax, az); out.push({ kind: 'ring', x, z, r: phase === 2 ? 7.5 : 9, inner: 3, on: .25 / pace, hit: .25 / pace + W.M[p], tier: 'M' }); }
    if (key === 'cloches') cloches(.25 / pace);
    if (key === 'stare') {
      const on = .3 / pace, hit = on + W.M[p];
      (two ? [[ax, az], [bx, bz]] : [[ax, az]]).forEach(([x, z]) => {
        const d = Math.atan2(x, z + 13), s = Math.sin(d), c = Math.cos(d);
        for (const [from, w] of [[0, 2.2], [9, 3.6], [17, 5]]) out.push(lane(s * from, -13 + c * from, d, 29 - from, w, on, hit, 'M', { fx: 'hw-frost' }));
      });
    }
    if (key === 'scraper') scraper(.2 / pace);
    if (key === 'scraper+napkin') { scraper(.2 / pace); napkin(.8 / pace, W.M[p]); }
    if (key === 'scraper+cloches') { scraper(.2 / pace); cloches(.7 / pace, true); }
    if (key === 'restack') {                        // that half of that tier tips: the bit is in bx (which tier) and bz (which side)
      out.push({ kind: 'half', on: .15, hit: .15 + 1.7, tier: 'L', step: ax > 0 ? 1 : -1, level: az > .5 ? 5 : 2.5 });
    }
    if (key === 'orders') out.push({ kind: 'stools', on: .3, hit: .3 + W.B[p], tier: 'B' });
    if (key === 'manners') napkin(.5, W.M[p] / .4);
    return out;
  }
  const moveLength = list => list.reduce((m, q) => Math.max(m, q.kind === 'frontX' ? q.hit + 30 / q.speed : q.kind === 'frontZ' ? q.hit + 30 / q.speed : q.hit), 0) + .75;
  // the light side dish that overlaps everything from the second course: faceless waiters dashing two rows
  function sideFor(k, phase) {
    const period = (phase >= 3 ? 3.8 : 5) * (goblins() >= 3 ? .8 : 1), on = 3 + k * period, warn = WARN.L[clamp(phase, 1, 3) - 1];
    const dir = rnd(S.seed + 7, k + phase * 100) < .5 ? 1 : -1, z = -5 + rnd(S.seed + 9, k + phase * 100) * 6;
    return { k, on, hit: on + warn, rows: [r1(z), r1(z + 7)].map(rz => lane(-dir * 14, rz, dir * PI / 2, 28, 2.2, on, on + warn, 'L', { fx: 'hw-rush', from: dir })) };
  }
  const calm = () => S.win > 0 || S.open > 0 || S.down > 0 || S.ball === 3 || S.trans > 0;   // nothing else while he is down
  function sideNow(t) {
    if (S.phase < 2 || S.phase > 3 || calm() || KEYS[S.move] === 'orders') return null;
    const period = (S.phase >= 3 ? 3.8 : 5) * (goblins() >= 3 ? .8 : 1), k = Math.floor((t - 3) / period);
    return k >= 0 ? sideFor(k, S.phase) : null;
  }
  // does this shape cover (x, z) at move time t? (instant strikes: asked at their hit time)
  function covers(q, x, z, t, y) {
    if (q.kind === 'lane') { const dx = x - q.x, dz = z - q.z, u = dx * Math.sin(q.dir) + dz * Math.cos(q.dir), v = dx * Math.cos(q.dir) - dz * Math.sin(q.dir); return u > -.3 && u < q.len && Math.abs(v) < q.width / 2 + .35; }
    if (q.kind === 'ring') { const d = Math.hypot(x - q.x, z - q.z); return d < q.r + .3 && d > q.inner; }
    if (q.kind === 'frontX') return t >= q.hit && t <= q.hit + 30 / q.speed && Math.abs(x - q.dir * (-15 + q.speed * (t - q.hit))) < .75;
    if (q.kind === 'frontZ') return t >= q.hit && t <= q.hit + 30 / q.speed && Math.abs(z - (-14 + q.speed * (t - q.hit))) < .75 && Math.abs(x - q.gx) > q.gw / 2 - .25;
    if (q.kind === 'half') { const r = Math.hypot(x, z - CZ), h = y ?? floorAt(x, z); return Math.abs(h - q.level) < .6 && r < (q.level > 4 ? 5 : 9) && x * q.step > .15; }
    if (q.kind === 'stools') return !onStool(x, z);
    return false;
  }
  const isFront = q => q.kind === 'frontX' || q.kind === 'frontZ';
  // on the flat, lanes and rings are the game's own warning markers; everything else (and the whole tower) is ours
  const marked = q => S.phase !== 2 && (q.kind === 'lane' || q.kind === 'ring');

  /* ================= building ================= */
  const hero = { value: new THREE.Vector4() };      // hole round this device's goblin, so he never hides it
  function holed(mat) {
    kit.seeThrough(mat);
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer); shader.uniforms.hwHero = hero;
      shader.fragmentShader = 'uniform vec4 hwHero;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        if (hwHero.w > 0.0) {
          vec3 to = (viewMatrix * vec4(hwHero.xyz, 1.0)).xyz, at = (viewMatrix * vec4(vSeeAt, 1.0)).xyz;
          float len = length(to), along = dot(at, to) / len;
          if (along < len + 0.5) {
            float off = length(at - to / len * along) * len / max(along, 0.5);
            vec2 px = mod(floor(gl_FragCoord.xy), 4.0);
            float dither = mod(px.x * 2.0 + px.y * 3.0, 4.0) * 0.25 + mod(px.x + px.y * 2.0, 4.0) * 0.0625 + 0.03;
            if (1.0 - smoothstep(hwHero.w * 0.7, hwHero.w, off) > dither) discard;
          }
        }`);
    };
    mat.customProgramCacheKey = () => key() + '|hwhero';
    G.own.push(mat);
    return mat;
  }
  function own(m) { G.own.push(m); return m; }
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  function model(parent, build, { x = 0, y = 0, z = 0, mat = 'body', dense = 1, shade = false } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l);
    const lit = b.mesh(g, mat === 'world' ? M.world : mat === 'holed' ? G.lit : M.body), glow = l.mesh(g, mat === 'world' ? M.worldGlow : mat === 'holed' ? G.glow : M.glow);
    if (lit) { G.boxes += b.size; lit.castShadow = shade; }
    if (glow) G.boxes += l.size;
    return g;
  }
  // the same merged model drawn many times: one draw call for the lit boxes, one for the glowing ones
  function many(parent, count, build, { mat = 'body', dense = 1, shade = false } = {}) {
    const temp = model(null, build, { mat, dense }), list = temp.children.map(m => {
      const im = new THREE.InstancedMesh(m.geometry, m.material, count);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = shade && m === temp.children[0];
      for (let i = 0; i < count; i++) im.setMatrixAt(i, nothing);
      parent.add(im); G.inst.push(im); return im;
    });
    G.boxes += temp.children.reduce((n, m) => n + m.geometry.attributes.position.count / 36, 0) * (count - 1);
    const d = new THREE.Object3D(), shown = new Uint8Array(count); d.rotation.order = 'YXZ';
    let off = false;
    const sync = () => { const any = !off && shown.includes(1); for (const im of list) im.visible = any; };
    sync();                                          // nothing shown, nothing drawn
    return {
      list, count,
      set(i, x, y, z, ry = 0, rx = 0, rz = 0, s = 1, sy = s) { d.position.set(x, y, z); d.rotation.set(rx, ry, rz); d.scale.set(s, sy, s); d.updateMatrix(); shown[i] = 1; for (const im of list) im.setMatrixAt(i, d.matrix); },
      hide(i) { shown[i] = 0; for (const im of list) im.setMatrixAt(i, nothing); },
      tint(i, c) { colorTmp.set(c); for (const im of list) im.setColorAt(i, colorTmp); },
      done() { for (const im of list) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } sync(); },
      set visible(v) { off = !v; sync(); }
    };
  }
  const colorTmp = new THREE.Color(), nothing = new THREE.Matrix4().makeScale(0, 0, 0);
  const soft = (color, opacity, add = true) => own(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  function mesh(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  // many flat rings and discs welded into one mesh, each its own colour: [inner, outer, height, colour]
  function bands(parent, list, mat) {
    const pos = [], col = [];
    for (const [a, b, y, c] of list) {
      const src = (a > 0 ? new THREE.RingGeometry(a, b, 48) : new THREE.CircleGeometry(b, 48)), flat = src.toNonIndexed(), p = flat.attributes.position;
      colorTmp.set(c);
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), y, -p.getY(i)); col.push(colorTmp.r, colorTmp.g, colorTmp.b); }
      src.dispose(); flat.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    return mesh(parent, geo, mat);
  }
  const ball = (b, x, y, z, r, c, kind = 'plain') => { b.box(x, y, z, r * 2, r * 1.3, r * 1.3, c, kind); b.box(x, y, z, r * 1.3, r * 2, r * 1.3, c, kind); b.box(x, y, z, r * 1.3, r * 1.3, r * 2, c, kind); };

  const chairBoxes = (b, l) => {                    // one dining chair, seat at .5, tinted per instance
    for (const [x, z] of [[-.46, -.46], [.46, -.46], [-.46, .46], [.46, .46]]) b.box(x, .22, z, .16, .46, .16, '#b8a89a', 'wood');
    b.box(0, .48, 0, 1.14, .14, 1.14, '#ffffff', 'wood'); b.box(0, .57, 0, .86, .06, .86, '#f4e0d0', 'cloth');
    for (const x of [-.46, .46]) { b.box(x, 1.15, .5, .17, 1.3, .15, '#e8dcd0', 'wood'); b.box(x, 1.87, .5, .25, .18, .22, '#ffffff', 'metal'); }
    b.box(0, 1.6, .5, .82, .3, .1, '#ffffff', 'wood'); b.box(0, 1.12, .5, .82, .16, .08, '#e8dcd0', 'wood');
  };
  const stoolBoxes = (b) => {                        // the same chair in fewer boxes, for where there are dozens
    for (const x of [-.46, .46]) { b.box(x, .22, -.46, .17, .46, .17, '#b8a89a', 'wood'); b.box(x, .9, .5, .18, 1.8, .17, '#e8dcd0', 'wood'); }
    b.box(0, .48, 0, 1.16, .16, 1.16, '#ffffff', 'wood'); b.box(0, .59, 0, .84, .06, .84, '#f4e0d0', 'cloth');
    b.box(0, 1.65, .5, .86, .34, .11, '#ffffff', 'wood'); b.box(0, 1.14, .5, .86, .18, .09, '#e8dcd0', 'wood');
  };
  const clearerBoxes = (b, l) => {                  // a faceless waiter, goblin sized
    for (const x of [-.14, .14]) b.box(x, .16, 0, .17, .34, .2, APRON, 'cloth');
    b.box(0, .58, 0, .52, .56, .32, APRON_L, 'cloth'); b.box(0, .66, .17, .2, .36, .02, WHITE, 'cloth'); b.box(0, .83, .19, .2, .08, .03, APRON);
    b.box(0, 1.12, 0, .44, .46, .42, PALE, 'plain'); b.box(0, 1.37, 0, .36, .08, .34, PALE);
    for (const x of [-.35, .35]) { b.box(x, .66, .02, .14, .42, .18, APRON_L, 'cloth'); l.box(x, .42, .04, .16, .14, .2, WHITE); }
    l.box(0, 1.1, .215, .3, .03, .01, '#8a94b4');
  };

  /* ---------- the banquet field, the bitten country and the white sky ---------- */
  function buildArena() {
    const root = G.root, field = G.field = group(root);
    // flat unlit bands so the floor keeps its colour and the warnings glow on it
    model(field, (b, l) => {
      const tile = 1.5;
      for (let i = -10; i <= 9; i++) for (let j = -10; j <= 9; j++) {
        const x = (i + .5) * tile, z = CZ + (j + .5) * tile, d = Math.hypot(x, z - CZ);
        if (d > 14.2) continue;
        const runner = Math.abs(x) < 3.1, odd = (i + j) & 1;
        l.box(x, -.02, z, tile, .08, tile, runner ? (odd ? '#57365a' : '#4e3152') : odd ? '#444760' : '#3c3f57', 'cloth');
      }
      for (const s of [-1, 1]) for (let j = -8; j <= 8; j++) { const z = CZ + j * 1.5 + .75; l.box(s * 3.2, .025, z, .18, .02, 1.3, '#a88a50'); if (j % 2) l.box(s * 2.75, .025, z, .34, .02, .34, '#8a7444', 'plain', 0, .785); }
      for (const [x, z] of [[-7.5, -5], [7.5, -5], [-9.5, 2.5], [9.5, 2.5], [-7, 10], [7, 10]]) {          // places laid along the banquet
        l.box(x, .03, z, 2.1, .02, 2.1, '#5c6078'); l.box(x, .03, z, 2.1, .02, 2.1, '#5c6078', 'plain', 0, .785); l.box(x, .04, z, 1.4, .02, 1.4, '#727690'); l.box(x, .04, z, 1.4, .02, 1.4, '#727690', 'plain', 0, .785);
        l.box(x - 1.75, .03, z, .16, .02, 1.7, SILVER_D, 'metal'); for (const k of [-.18, 0, .18]) l.box(x - 1.75 + k, .035, z - 1.1, .07, .02, .5, SILVER_D, 'metal');
        l.box(x + 1.75, .03, z + .3, .16, .02, 1.3, SILVER_D, 'metal'); l.box(x + 1.82, .035, z - .7, .28, .02, .8, SILVER_D, 'metal');
      }
    }, { dense: .7 });
    model(root, (b, l) => {                         // the hem of the cloth, and the grey land round it, bitten at the edge
      for (let k = 0; k < 96; k++) {
        const a = k / 96 * TAU, s = Math.sin(a), c = Math.cos(a);
        b.box(s * 14.45, -.12, CZ + c * 14.45, 1.02, .3, .9, k % 2 ? '#b9c0d2' : '#a9b0c4', 'cloth', 0, a);
        b.box(s * 14.95, -.55, CZ + c * 14.95, 1.04, 1, .34, k % 2 ? '#8a90a8' : '#7c829a', 'cloth', 0, a);
        if (k % 4 === 0) l.box(s * 15.15, -.9, CZ + c * 15.15, .3, .4, .2, GOLD_D, 'cloth', 0, a);
      }
    }, { dense: .8 });
    // ground: a coarse field of slabs with scalloped holes where the world has been eaten
    const bites = [[-27, 6, 6.5], [25, -6, 7], [29, 15, 6], [-23, -17, 6], [17, 27, 7], [-15, 29, 6], [36, -27, 9], [-38, -30, 9]];
    model(root, (b) => {
      for (let i = -14; i <= 13; i++) for (let j = -15; j <= 11; j++) {
        const x = (i + .5) * 3, z = CZ + (j + .5) * 3, d = Math.hypot(x, z - CZ);
        if (d < 14 || d > 41) continue;
        if (bites.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r)) continue;
        const h = rnd(i + 50, j + 50);
        b.box(x, -2.4 + h * .35, z, 3.04, 3, 3.04, h < .33 ? '#6b7082' : h < .66 ? '#5f6476' : '#777c8e', h < .5 ? 'stone' : 'crack');
        if (h > .9) b.box(x, -.6 + h * .3, z, .9, .7, .9, BASALT_L, 'stone', 0, h * 9);
      }
      for (const [bx, bz, r] of bites) for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, x = bx + Math.sin(a) * r, z = bz + Math.cos(a) * r; if (Math.hypot(x, z - CZ) > 15.5) b.box(x, -2.1, z, r * .34, 2.1, r * .34, '#4a4e60', 'stone', 0, a + .785); }
    }, { dense: .35 });
    // toppled chairs out on the dead ground: he has been at this a while
    const strewn = G.strewn = many(root, 14, chairBoxes, { dense: 1 });
    for (let k = 0; k < 14; k++) {
      const a = .7 + k * .36 + (k > 6 ? 1.1 : 0), r = 16 + rnd(k, 3) * 5;
      strewn.set(k, Math.sin(a) * r, -.3, CZ + Math.cos(a) * r, rnd(k, 4) * TAU, k % 2 ? 1.5 : 0, rnd(k, 5) - .5, 1.1);
      strewn.tint(k, WARM[k % 6]);
    }
    strewn.done();
    // the dark under everything, so nothing is ever see-through
    const under = mesh(root, G.geo.disc, own(new THREE.MeshBasicMaterial({ color: '#2a2838' })), 0, -9, -8); under.rotation.x = -PI / 2; under.scale.setScalar(120);
    const catcher = own(new THREE.ShadowMaterial({ opacity: .34, depthWrite: false }));
    const shade = G.shadow = mesh(root, G.geo.disc, catcher, 0, .06, CZ); shade.rotation.x = -PI / 2; shade.scale.setScalar(14); shade.receiveShadow = true;
  }

  function buildSky() {
    const sky = group(G.root);
    // great dark bites out of a white sky, with crumbs of it adrift
    const dark = own(new THREE.MeshBasicMaterial({ vertexColors: true, map: kit.atlas, fog: false }));
    dark.onBeforeCompile = M.glow.onBeforeCompile; dark.customProgramCacheKey = M.glow.customProgramCacheKey;
    const b = kit.builder(.3);
    for (const [bx, by, bz, r] of [[-35, 25, -66, 7], [29, 33, -70, 9], [47, 9, -58, 6], [-55, 8, -44, 7], [-9, 42, -74, 6], [60, 26, -22, 7], [-60, 30, -10, 6]]) {
      const turn = Math.atan2(-bx, -bz), cs = Math.cos(turn), sn = Math.sin(turn);
      const dot = (u, v, w, c, d = 0) => { for (const rz of [0, .785]) b.box(bx + cs * u + sn * d, by + v, bz - sn * u + cs * d, w, w, .6, c, 'plain', 0, turn, rz); };
      dot(0, 0, r * 1.25, '#5a5478', -1); dot(0, 0, r * 1.1, '#17132a');
      // the bite itself: a ring of small round tooth marks
      for (let k = 0; k < 13; k++) { const a = k / 13 * TAU, u = Math.cos(a) * r * .72, v = Math.sin(a) * r * .72; dot(u * 1.06, v * 1.06, r * .44, '#5a5478', -.8); dot(u, v, r * .4, '#17132a', .3); }
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .4, rr = r * (1.3 + rnd(k, r) * .5); dot(Math.cos(a) * rr, Math.sin(a) * rr, .4 + rnd(k, r + 1) * .9, '#6a6488', 1); }
    }
    b.mesh(sky, dark); G.boxes += b.size;
    model(sky, (b2) => {                            // far ridges and the legs of far tables
      for (const [x, n, r] of [[-46, 6, 8], [-31, 4, 6], [33, 7, 7], [49, 5, 9], [-4, 3, 10]]) for (let k = 0; k < n; k++) b2.box(x + Math.sin(k * 2.3 + x) * 1.6, -6 + k * 1.5, -64, r * 2 * (1 - k / (n + 2)), 1.6, 5, k % 2 ? '#a9b0c6' : '#9aa1ba', 'stone');
      for (const x of [-22, 21, 40]) { b2.box(x, 3, -60, 1.2, 14, 1.2, '#8a8fa8', 'wood'); b2.box(x, 10, -60, 7, .8, 3, '#b9c0d2', 'cloth'); }
    }, { dense: .2 });
  }

  /* ---------- the chair tower ---------- */
  function buildTower() {
    const tower = G.tower = group(G.root, 0, 0, CZ);
    const wall = (r, h) => mesh(tower, new THREE.CylinderGeometry(r - .04, r - .04, h, 48, 1, true), G.wallMat, 0, h / 2, 0);
    wall(9, 2.5); wall(5, 5);
    bands(tower, [[5, 9, 2.52, '#454964'], [8.66, 9, 2.54, '#b9874a'], [8.25, 8.38, 2.545, '#8a7444'], [0, 5, 5.02, '#553a5c'], [4.66, 5, 5.04, '#d9a441'], [4.25, 4.38, 5.045, '#8a7444']], own(new THREE.MeshBasicMaterial({ vertexColors: true })));
    bands(tower, [[5, 9, 2.56, '#000000'], [0, 5, 5.06, '#000000']], G.shadow.material).receiveShadow = true;
    // chairs stacked round both walls, crooked, two courses of them
    const spots = [];
    for (const [r, y, n, o] of [[9.02, 0, 34, 0], [9.0, 1.2, 34, .5], [5.02, 2.5, 19, .25], [5.0, 3.72, 19, .75]]) for (let k = 0; k < n; k++) spots.push([r, y, (k + o) / n * TAU, spots.length]);
    G.stack = many(G.root, spots.length, stoolBoxes, { mat: 'world', dense: 1 });
    G.stackSpots = spots;
    spots.forEach((s, i) => G.stack.tint(i, WARM[(i * 5 + (i >> 3)) % 6]));
    // plank ramps with glowing rails
    G.rampMeshes = [0, 1, 2, 3].map(() => {
      const g = group(G.root);
      const len = Math.hypot(2.8, 2.5), tip = Math.atan2(2.5, 2.8);
      const plank = model(g, (b, l) => {
        for (let k = 0; k < 8; k++) b.box(0, -.1, -len / 2 + (k + .5) * len / 8, RAMP_W * 2 - .1, .2, len / 8 - .05, k % 2 ? '#c89058' : '#b47c46', 'wood');
        for (const s of [-1, 1]) { b.box(s * (RAMP_W - .1), .02, 0, .22, .18, len, '#6a4224', 'wood'); l.box(s * (RAMP_W - .1), .14, 0, .1, .05, len, '#ffd86a'); }
        for (let k = 0; k < 3; k++) for (const s of [-1, 1]) l.box(s * .28, .02, -len / 2 + .7 + k * 1.1, .66, .03, .18, '#ffe7a0', 'plain', 0, s * .6);
        for (const s of [-1, 1]) b.box(s * 1.3, -.9, len * .2, .24, 1.3, .24, '#6a4224', 'wood');
      }, { mat: 'world' });
      plank.rotation.x = tip;                      // local +z points down the slope (outward)
      g.visible = false;
      return { g, plank };
    });
  }

  /* ---------- the mile of tables ---------- */
  function buildTables() {
    const field = G.chase = group(G.root);
    G.tables = many(field, NSEG, (b, l) => {        // one length of table, from the far edge of its gap (z 0) to the next
      const len = SEG - GAP, w = 28.6;
      for (let i = -5; i <= 5; i++) for (let j = 0; j < 5; j++) {
        const zz = (j + .5) * len / 5, odd = (i + j) & 1;
        l.box(i * w / 11, 0, zz, w / 11 + .02, .05, len / 5 + .02, !i ? (odd ? '#57365a' : '#4e3152') : odd ? '#444760' : '#3c3f57', 'cloth');
      }
      // bright lips either side of every gap, so it is read from far off
      l.box(0, .03, .2, w, .03, .4, '#f4f7ff', 'cloth'); l.box(0, .035, .58, w, .02, .14, '#ffb02e'); l.box(0, .03, len - .2, w, .03, .4, '#cfd8ea', 'cloth'); l.box(0, .035, len - .58, w, .02, .14, '#ffb02e');
      for (const s of [-1, 1]) {
        l.box(s * 3.1, .032, len / 2, .18, .02, len - 1.4, '#a88a50');
        for (const [x, z] of [[s * 7.2, len * .3], [s * 11, len * .72]]) { l.box(x, .035, z, 2, .02, 2, '#656a84'); l.box(x, .035, z, 2, .02, 2, '#656a84', 'plain', 0, .785); l.box(x, .04, z, 1.2, .02, 1.2, '#7c8098', 'plain', 0, .785); l.box(x - s * 1.7, .035, z, .15, .02, 1.5, SILVER_D, 'metal'); }
        b.box(s * 14.3, -1.5, len / 2, .4, 3, len, '#7c829a', 'cloth'); for (let k = 0; k < 6; k++) l.box(s * 14.55, -3.1, (k + .5) * len / 6, .2, .5, .3, GOLD_D, 'cloth');
      }
    }, { dense: .7 });
    // the insides of the gaps: a dark drop, with the thickness of the far table showing
    G.pits = many(field, NSEG, (b, l) => {
      l.box(0, 0, 0, 28.6, .04, GAP, '#0b0910');
      l.box(0, .015, -GAP / 2 + .33, 28.6, .03, .66, '#6a4632', 'wood'); l.box(0, .02, -GAP / 2 + .82, 28.6, .02, .32, '#2a1c1e');
      for (let k = -6; k <= 6; k++) l.box(k * 2.2 + .4, .03, -GAP / 2 + .33, .34, .02, .7, '#9a6a44', 'wood');
    });
    // the last bonk: cloth laid across every drop, so nobody strolls over thin air
    G.bridges = many(field, NSEG, (b, l) => {
      for (let i = -5; i <= 5; i++) l.box(i * 28.6 / 11, 0, 0, 28.6 / 11 + .02, .05, GAP + .06, !i ? '#57365a' : i & 1 ? '#444760' : '#3c3f57', 'cloth');
      for (const x of [-3.1, 3.1]) l.box(x, .032, 0, .18, .02, GAP, '#a88a50');
    });
    // what slides at you
    G.sticks = many(field, NOB / 2, (b, l) => {     // candlesticks
      b.box(0, .14, 0, 1.6, .28, 1.6, GOLD_D, 'metal'); b.box(0, .42, 0, 1.1, .3, 1.1, GOLD, 'metal'); b.box(0, 1.35, 0, .34, 1.7, .34, GOLD, 'metal'); b.box(0, 1.2, 0, .6, .24, .6, GOLD_D, 'metal');
      b.box(0, 2.25, 0, 1.3, .2, .34, GOLD, 'metal');
      for (const x of [-.55, 0, .55]) { b.box(x, 2.6 + (x ? 0 : .22), 0, .24, .6, .24, WHITE, 'cloth'); l.box(x, 3.04 + (x ? 0 : .22), 0, .2, .34, .2, '#ff9a2e', 'plain', 0, .785); l.box(x, 3.27 + (x ? 0 : .22), 0, .1, .2, .1, '#ffe08a', 'plain', 0, .785); }
    });
    G.boats = many(field, NOB / 2, (b, l) => {      // gravy boats
      b.box(0, .2, 0, .8, .4, 1, SILVER_D, 'metal'); b.box(0, .68, 0, 1.5, .6, 1.8, SILVER, 'metal'); b.box(0, .78, 1.1, .8, .34, .6, SILVER, 'metal'); b.box(0, .92, 1.5, .4, .2, .4, SILVER, 'metal');
      b.box(0, 1.0, -1.05, .22, .2, .5, SILVER_D, 'metal'); b.box(0, .72, -1.3, .22, .5, .2, SILVER_D, 'metal'); l.box(0, 1.0, 0, 1.2, .06, 1.5, '#b06030'); l.box(.2, 1.05, .4, .3, .05, .3, '#e8a050');
    });
    G.lands = many(field, NSEG, (b) => {            // the country going by underneath, either side of the tables
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
        const x = s * (16 + i * 4), z = j * SEG / 4 + SEG / 8, h = rnd(i * s + 9, j);
        if (h < .18 && i > 0) continue;
        b.box(x, -6 + h * 1.2, z, 4.05, 2, SEG / 4 + .05, h < .5 ? '#62687a' : '#777c8e', 'stone');
        if (h > .86) { b.box(x, -4.4, z, 1.3, .2, 1.3, WARM[(i + j) % 6], 'wood', .2, h * 7, .3); b.box(x + .5, -3.8, z, .25, 1.4, 1.2, WARM[(i + j) % 6], 'wood', .2, h * 7, .3); }
      }
    }, { dense: .35 });
    // Clearers lined up where the table runs out
    G.catchers = many(field, 13, clearerBoxes);
    mesh(field, G.geo.box, G.catchMat, 0, .08, CATCH + .35).scale.set(27, .03, .22);
    field.visible = false;
  }

  /* ---------- the Headwaiter ---------- */
  const PIVOT = 4.5;                                  // his waist
  function buildTitan() {
    const root = G.titan = group(G.root);
    // legs, separate so he can stamp and walk
    G.legs = [-1, 1].map(s => {
      const leg = group(root);
      model(leg, (b) => {
        b.box(0, -1.3, 0, 3.3, 3.2, 3.6, BASALT_D, 'stone'); b.box(0, -3.5, .2, 2.8, 2.4, 3, BASALT, 'crack'); b.box(0, -2.55, 1.7, 2.2, 1, .8, BASALT_L, 'stone');
        b.box(0, -5, .9, 3.6, 1.5, 5, BASALT_DD, 'stone'); b.box(0, -4.55, 3.1, 3, .8, 1.2, APRON, 'metal'); b.box(0, -5.6, .9, 3.9, .34, 5.3, APRON, 'plain');
        b.box(0, -.5, 0, 3.5, 1, 3.8, APRON_L, 'cloth'); b.box(s * .2, -2, 1.85, .2, 2.6, .1, '#8a94b4', 'plain');
      }, { mat: 'holed' });
      return { leg, s };
    });
    const torso = G.torso = group(root); torso.rotation.order = 'YXZ';
    model(torso, (b, l) => {                        // cracked basalt: belly, great chest, boulder shoulders
      b.box(0, .7, -.2, 9, 2.6, 5.6, BASALT_D, 'stone'); b.box(0, 2.6, -.2, 9.6, 2.2, 5.8, BASALT, 'crack'); b.box(0, 4.8, -.4, 11.8, 2.8, 6.2, BASALT, 'stone'); b.box(0, 6.7, -.7, 13, 1.7, 5.4, BASALT_D, 'crack'); b.box(0, 7.7, -1, 9, 1, 4, BASALT_DD, 'stone');
      for (const s of [-1, 1]) {
        ball(b, s * 6.6, 6.2, -.5, 2, BASALT, 'stone'); b.box(s * 6.9, 8.2, -.8, 2, 1.1, 2.4, BASALT_L, 'stone', 0, s * .4, -s * .3); b.box(s * 7.9, 7.1, .6, 1.2, 1.4, 1.2, BASALT_D, 'crack', .3, s * .5, s * .2);
        b.box(s * 3.4, 4.8, 2.8, 4, 2.4, .6, BASALT_L, 'stone', 0, 0, s * .07); b.box(s * 5.4, 2.2, .4, 1.4, 3.6, 4, BASALT_L, 'crack', 0, 0, -s * .12);
        // the waistcoat he was never asked about
        b.box(s * 3.55, 3.6, 3.02, 2.4, 5, .25, APRON_L, 'cloth', 0, 0, -s * .1); for (let k = 0; k < 4; k++) l.box(s * 2.5, 1.8 + k * 1.05, 3.24, .34, .34, .1, SILVER, 'metal', 0, 0, .785);
        // shirt collar points
        b.box(s * 1.35, 7.35, 3.05, 1.9, .9, .5, WHITE, 'cloth', 0, 0, s * .45);
      }
      // old cracks that show the cold light inside
      const zig = (x, y, z, s, n) => { for (let k = 0; k < n; k++) l.box(x + s * (k * .34 + (k % 2) * .22), y - k * .46, z, .17, .62, .12, k % 3 ? '#9fc8ff' : '#e8f4ff', 'plain', 0, 0, s * (k % 2 ? .9 : .15)); };
      zig(-5.6, 6.6, 2.75, .5, 6); zig(5.7, 5.8, 2.75, -.6, 5); zig(-4.9, 3.4, 2.75, -.3, 4); zig(4.6, 2.2, 2.75, .25, 4);
      b.box(0, -.3, .1, 9.4, .7, 6, APRON_L, 'cloth');
    }, { mat: 'holed', dense: .8 });
    G.bibs = model(torso, (b, l) => {               // shirt front, apron bib, straps and pocket
      b.box(0, 5.2, 3.12, 3.6, 2.6, .2, WHITE, 'cloth'); for (let k = 0; k < 2; k++) l.box(0, 4.9 - k * .7, 3.25, .2, .2, .06, SILVER_D);
      b.box(0, 2.4, 3.3, 5.4, 3, .3, '#1f1b30', 'cloth'); b.box(0, .3, 3.35, 7.2, 1.8, .32, '#1f1b30', 'cloth');
      for (const x of [-2.2, -.9, 2.2]) l.box(x, 2.4, 3.47, .09, 3, .04, '#5a5678', 'cloth');
      l.box(0, .85, 3.54, 7.2, .3, .06, SILVER, 'cloth');
      for (const s of [-1, 1]) { b.box(s * 2.9, 5.6, 3.2, .55, 4, .25, APRON, 'cloth', 0, 0, s * .3); l.box(s * 2.45, 3.9, 3.5, .5, .5, .12, SILVER, 'metal', 0, 0, .785); }
      l.box(0, 3.94, 3.48, 5.4, .24, .08, SILVER_D, 'cloth');
      b.box(1.3, 1.6, 3.55, 2.4, 1.7, .3, APRON_L, 'cloth'); l.box(1.3, 2.45, 3.72, 2.5, .2, .1, SILVER_D, 'cloth');
      l.box(.7, 2.9, 3.6, .2, 1.3, .12, SILVER, 'metal'); l.box(1.5, 2.8, 3.6, .46, 1, .12, SILVER, 'metal', 0, 0, .14);
      // a Clearer peeking out of the pocket
      b.box(2, 2.8, 3.62, .7, .7, .5, PALE); b.box(2, 2.4, 3.8, .9, .2, .3, PALE);
      // the great knot at his back
      for (const s of [-1, 1]) { b.box(s * 2, .1, -3.3, 2.6, 1.3, .5, APRON, 'cloth', 0, 0, s * .35); b.box(s * .8, -1.8, -3.35, .9, 3, .35, APRON, 'cloth', 0, 0, s * .2); }
      b.box(0, -.1, -3.4, 1.1, 1, .7, APRON_L, 'cloth');
    }, { mat: 'holed' });
    // a stack of stolen chairs on his back, every one a different warm colour
    model(torso, (b, l) => {
      const places2 = [[-4.6, 8.3, -2.6, .3, .2, -.25], [-2, 9.1, -3, -.4, -.15, .12], [1, 8.8, -2.9, .2, .1, -.1], [3.8, 8.5, -2.7, -.25, .25, .3], [-6.5, 7.4, -3.2, .9, .3, -.5], [6.2, 7.6, -3.1, -.8, .2, .55], [-3.4, 11.3, -3.3, .6, .1, -.3], [.1, 11.9, -3.6, -.5, -.2, .2], [3.1, 11, -3.4, .9, .15, .42], [-1.5, 13.8, -4, -.2, .2, -.15], [1.8, 14, -4.1, .5, -.1, .34]];
      places2.forEach(([x, y, z, ry, rx, rz], k) => {
        const col = WARM[k % 6], s = 1.75, cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
        const put = (px, py, pz, w, h, d, c) => {                        // a chair turned as a whole
          const qx = px * cz - py * sz, qy = px * sz + py * cz;
          b.box(x + (qx * cy + pz * sy) * s, y + qy * s, z + (-qx * sy + pz * cy) * s, w * s, h * s, d * s, c, 'wood', 0, ry, rz);
        };
        put(0, 0, 0, 1.1, .16, 1.1, col); for (const [px, pz] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]]) put(px, -.35, pz, .15, .6, .15, col);
        for (const px of [-.45, .45]) put(px, .65, -.48, .16, 1.2, .14, col); put(0, 1.05, -.48, .8, .3, .1, col); put(0, .6, -.48, .8, .15, .08, col);
      });
      for (const [x, y] of [[-2.6, 8.4], [2.3, 8.2], [0, 10]]) b.box(x, y, -2.8, .25, 4, .25, '#d8c8a0', 'cloth', 0, 0, x * .25);      // rope
    }, { mat: 'holed' });
    // the bow tie
    G.tie = model(torso, (b, l) => {
      for (const s of [-1, 1]) { b.box(s * 1.35, 0, 0, 1.8, 1.4, .5, APRON, 'cloth', 0, 0, s * .1); b.box(s * 2.35, 0, 0, .5, 1.8, .45, APRON, 'cloth'); l.box(s * 1.4, .72, .27, 1.8, .18, .05, '#d8344a'); l.box(s * 1.4, -.72, .27, 1.8, .18, .05, '#d8344a'); l.box(s * 2.62, 0, .27, .16, 1.9, .05, '#d8344a'); }
      b.box(0, 0, .15, .9, .9, .6, APRON_L, 'cloth'); l.box(0, 0, .48, .44, .44, .08, '#ff5a6a', 'metal', 0, 0, .785);
    }, { y: 5.9, z: 3.85, mat: 'holed' });
    // Clearers crawling over him like ants
    G.ants = many(torso, 16, clearerBoxes, { mat: 'body' });
    // the apron skirt, hung from his waist: pinstripes and a silver hem so it reads against the stone
    G.skirt = model(root, (b, l) => {
      for (let k = 0; k < 3; k++) b.box(0, -.7 - k * 1.15, 3.25 + k * .08, 7.4 + k * .45, 1.18, .35, '#1f1b30', 'cloth');
      for (const x of [-2.7, -1.35, 0, 1.35, 2.7]) l.box(x, -1.9, 3.62, .09, 3.4, .04, '#5a5678', 'cloth');
      for (const s of [-1, 1]) b.box(s * 4.2, -1.9, 1.9, .35, 3.6, 2.4, APRON, 'cloth', 0, -s * .25, s * .09);
      l.box(0, -3.65, 3.62, 8.4, .24, .1, PALE, 'cloth'); for (let k = -5; k <= 5; k++) l.box(k * .76, -3.95, 3.62, .34, .34, .1, SILVER, 'cloth', 0, 0, .785);
      b.box(-1.9, -2.1, 3.62, 1.6, 1.5, .08, '#4a4470', 'cloth', 0, 0, .15); for (const [x, y] of [[-2.8, -2.1], [-1, -2]]) l.box(x, y, 3.69, .14, .5, .04, SILVER, 'plain', 0, 0, .5);
    }, { mat: 'holed' });
    G.neck = model(root, b => { b.box(0, 0, .5, 3.2, 2.8, 1, BASALT_D, 'stone'); b.box(0, .5, .5, 2.4, 2.4, 1.02, BASALT_DD, 'crack'); }, { mat: 'holed' });
    buildHead(); buildArms();
  }

  function buildHead() {
    const head = G.head = group(G.titan); head.rotation.order = 'YXZ';
    model(head, (b, l) => {                         // a carved stone head: heavy brow, slab hair with a parting, waiter's moustache
      b.box(0, .2, -.2, 5.4, 3.8, 4.4, BASALT, 'stone'); b.box(0, 2.3, -.4, 5, .9, 4, BASALT_D, 'crack'); b.box(0, -.9, -.4, 5.8, 1.6, 3.6, BASALT_D, 'stone');
      for (const s of [-1, 1]) {
        b.box(s * 2.85, -.3, .4, .6, 2.6, 2.6, BASALT_L, 'stone', 0, 0, s * .05);
        b.box(s * 3.2, .2, -.5, .7, 1.7, 1.2, BASALT_D, 'stone'); l.box(s * 3.58, .2, -.5, .1, .8, .5, '#1a1822');
        b.box(s * 1.45, 1.35, 2.2, 2.45, .8, .9, BASALT_L, 'stone', 0, 0, s * .13);
        b.box(s * 1.35, .42, 2.02, 2.0, .95, .2, BASALT_DD);
        b.box(s * 1.9, -.6, 2.15, 1.5, .9, .5, BASALT, 'stone');
        // handlebar moustache, chiselled and waxed
        l.box(s * .85, -1.05, 2.8, 1.6, .55, .6, '#e4e8f6', 'fur', 0, 0, -s * .12); l.box(s * 2.05, -1.0, 2.65, 1.1, .4, .5, '#d4d8ea', 'fur', 0, 0, s * .22); l.box(s * 2.8, -.62, 2.5, .4, .75, .4, '#e4e8f6', 'fur', 0, 0, -s * .3);
        // slicked hair
        for (let k = 0; k < 4; k++) b.box(s * (.5 + k * .72), 2.95 - k * .17, -.35 - k * .12, .66, .42, 4.3, k % 2 ? '#56516c' : '#64607a', 'bark', -.06, 0, -s * k * .06);
        b.box(s * 2.85, 1.7, -.6, .4, 1.5, 3, '#4a4660', 'bark');
      }
      b.box(0, .1, 2.45, 1.1, 1.9, .9, BASALT_L, 'stone'); b.box(0, -.6, 2.75, 1.5, .7, .8, BASALT_L, 'stone');
      b.box(0, -1.75, 1.9, 2.8, .25, .6, '#14121a'); b.box(0, 2.95, .3, .16, .2, 3.6, '#c8d0e8');
      // tooth marks and cracks
      for (const [x, y, s] of [[-2.2, 2.1, .3], [2.4, -.9, -.4], [-2.5, -1.2, .2]]) for (let k = 0; k < 4; k++) l.box(x + k * s * .6, y - k * .38, 2.03, .12, .46, .1, '#9fc8ff', 'plain', 0, 0, s);
    }, { mat: 'holed', dense: 1 });
    G.jaw = group(head, 0, -1.9, -.6);
    model(G.jaw, (b, l) => { b.box(0, -.45, 1.1, 4.2, 1.2, 3.2, BASALT_D, 'stone'); b.box(0, -1.15, 1.7, 2.8, .7, 1.8, BASALT, 'crack'); b.box(0, .12, 2.35, 3, .22, .4, BASALT_L, 'stone'); l.box(0, .2, 1.4, 2.4, .06, 1.8, '#6a8ab8'); }, { mat: 'holed' });
    G.eyes = [-1, 1].map(s => {
      const eye = group(head, s * 1.35, .42, 2.18);
      model(eye, (b, l) => { l.box(0, 0, 0, 1.7, .42, .12, '#d8f4ff'); l.box(0, 0, .03, .6, .5, .1, '#ffffff'); l.box(s * -.95, .1, 0, .3, .24, .1, '#7ac8ff'); }, { mat: 'holed' });
      const pupil = model(eye, (b, l) => { l.box(0, 0, .1, .28, .42, .06, '#1a2038'); }, { mat: 'holed' });
      return { eye, pupil };
    });
    // the keystone in his forehead: what a bow puts on the floor
    G.key = group(head, 0, 2.05, 2.05);
    model(G.key, (b, l) => {
      b.box(0, .1, 0, 1.7, 1.5, .5, PALE, 'stone'); b.box(0, .7, -.02, 2.05, .4, .46, SILVER, 'stone'); b.box(0, -.6, 0, 1.2, .3, .5, SILVER, 'stone');
      l.box(0, .92, 0, 1.6, .08, .34, '#ffd23d'); l.box(0, .97, 0, .5, .08, .22, '#fff6c8');
      l.box(0, .1, .28, .22, 1, .08, '#ffd23d'); l.box(0, .32, .28, .8, .2, .08, '#ffd23d'); l.box(0, -.2, .28, .5, .2, .08, '#ffd23d'); l.box(0, .1, .3, .34, .34, .08, '#fff6c8', 'plain', 0, 0, .785);
    }, { mat: 'holed' });
  }

  function buildArms() {
    G.arms = [-1, 1].map(s => {
      const upper = model(G.titan, b => { b.box(0, 0, .5, 2.7, 2.7, 1, BASALT, 'stone'); b.box(0, .8, .5, 3, 1.3, .8, BASALT_D, 'crack'); }, { mat: 'holed' });
      const fore = model(G.titan, b => { b.box(0, 0, .5, 2.2, 2.2, 1, BASALT_D, 'stone'); b.box(0, 0, .42, 2.5, 2.5, .34, BASALT, 'crack'); b.box(0, 0, .8, 2.75, 2.75, .2, WHITE, 'cloth'); b.box(0, 0, .91, 2.9, 2.9, .05, SILVER_D, 'metal'); }, { mat: 'holed' });
      const elbow = model(G.titan, b => ball(b, 0, 0, 0, 1.35, BASALT_DD, 'stone'), { mat: 'holed' });
      const hand = group(G.titan); hand.rotation.order = 'YXZ';
      model(hand, (b) => {
        b.box(0, 0, -.2, 3.2, 1.3, 2.8, BASALT, 'stone'); b.box(0, .15, -1.5, 2.6, 1.5, .8, BASALT_D, 'crack');
        b.box(-s * 1.95, -.1, .2, .9, .9, 1.9, BASALT_L, 'stone', 0, -s * .5);
      }, { mat: 'holed' });
      const fingers = group(hand, 0, 0, 1.2);
      model(fingers, (b) => { for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .82; b.box(x, 0, .6, .7, .85, 1.35, BASALT, 'stone'); b.box(x, -.2, 1.55, .62, .68, .8, BASALT_L, 'stone', .3); } }, { mat: 'holed' });
      return { s, upper, fore, elbow, hand, fingers, shoulder: new THREE.Vector3() };
    });
    // the silver tray the size of a barn
    const tray = G.tray = group(G.titan); tray.rotation.order = 'YXZ';
    model(tray, (b, l) => {
      b.box(0, 0, 0, 9, .5, 6.4, SILVER, 'metal'); b.box(0, 0, 0, 7.6, .5, 8, SILVER, 'metal'); b.box(0, .02, 0, 8.4, .52, 7.2, SILVER_D, 'metal');
      for (let k = 0; k < 28; k++) { const a = k / 28 * TAU; b.box(Math.sin(a) * 4.45, .38, Math.cos(a) * 3.85, 1.05, .4, .4, SILVER, 'metal', 0, a); }
      l.box(0, .3, 0, 6, .04, .2, '#ffffff', 'plain', 0, .5); l.box(1.6, .3, 1.4, 2.4, .04, .14, '#ffffff', 'plain', 0, .5);
      for (const s of [-1, 1]) { b.box(s * 4.95, .5, 0, .5, .4, 2.4, GOLD, 'metal'); b.box(s * 5.3, .5, 0, .3, .4, 1.6, GOLD_D, 'metal'); }
    }, { mat: 'holed' });
    G.china = model(tray, (b, l) => {               // still set for somebody's tea
      b.box(-1.8, 1.3, -.6, 2.2, 1.9, 2.2, WHITE, 'snow'); b.box(-1.8, 2.45, -.6, 1.5, .4, 1.5, PALE); ball(b, -1.8, 2.9, -.6, .28, GOLD); b.box(-.4, 1.4, -.6, 1, .36, .4, WHITE, 'snow', 0, 0, .7); b.box(-3.1, 1.3, -.6, .3, 1.2, .3, WHITE); l.box(-1.8, 1.3, .52, 2.24, .3, .02, '#5a82d8');
      for (const [x, z] of [[1.5, 1.6], [2.9, .3]]) { b.box(x, .5, z, 1.7, .14, 1.7, PALE); b.box(x, 1.05, z, .95, .9, .95, WHITE, 'snow'); b.box(x + .6, 1.1, z, .22, .5, .16, WHITE); l.box(x, 1.52, z, .7, .04, .7, '#8a4a2a'); }
      b.box(1.7, .8, -2.1, 2.6, .8, 2.6, SILVER, 'metal'); b.box(1.7, 1.5, -2.1, 2, .7, 2, SILVER, 'metal'); b.box(1.7, 2, -2.1, 1.2, .5, 1.2, SILVER, 'metal'); ball(b, 1.7, 2.45, -2.1, .24, GOLD);
      for (let k = 0; k < 5; k++) b.box(-2.3 + (k % 2) * .1, .45 + k * .26, 2, 2, .2, 2, k % 2 ? WHITE : PALE, 'snow');
    }, { mat: 'holed' });
    // the napkin over his arm: a string of cloth that hangs, shakes and cracks like a whip
    G.napkin = many(G.titan, 10, (b) => { b.box(0, 0, .5, 1, .14, 1.04, WHITE, 'cloth'); b.box(-.38, .08, .5, .1, .04, 1.04, '#d8344a', 'cloth'); b.box(.38, .08, .5, .1, .04, 1.04, '#d8344a', 'cloth'); });
  }

  /* ---------- props: chairs, settings, clearers, the attacks' tools ---------- */
  function buildProps() {
    G.draggers = many(G.root, 3, clearerBoxes, { shade: true });
    G.draggerTrays = many(G.root, 3, (b, l) => { b.box(0, 0, 0, 1.25, .09, .8, SILVER, 'metal'); b.box(.2, .2, 0, .34, .32, .34, WHITE, 'snow'); l.box(0, -.06, .42, 1.25, .05, .04, '#ff4d5a'); });
    // the golden dish he serves: a covered pudding big enough to read across the table
    G.dish = model(G.root, (b, l) => {
      b.box(0, -.42, 0, 1.5, .14, 1.5, SILVER, 'metal'); b.box(0, -.42, 0, 1.5, .14, 1.5, SILVER, 'metal', 0, .785);
      for (const [r, y, h, c] of [[.62, -.2, .34, GOLD_D], [.56, .08, .3, GOLD], [.44, .34, .26, GOLD], [.28, .56, .2, '#ffdf6a']]) { l.box(0, y, 0, r * 2, h, r * 1.5, c); l.box(0, y, 0, r * 1.5, h, r * 2, c); }
      l.box(0, .8, 0, .3, .3, .3, '#ff4d5a', 'plain', 0, .785); l.box(-.22, .2, .6, .16, .4, .1, '#fff6c8');
    });
    G.dish.visible = false;
    G.halo = mesh(G.root, G.geo.hoop, soft('#ffe14d', .85)); G.halo.visible = false;
    const spot = G.spot = group(G.root);
    G.spotRing = mesh(spot, G.geo.hoop, soft('#ffc83d', .95), 0, .1, 0); G.spotRing.rotation.x = -PI / 2; G.spotRing.scale.setScalar(1.5);
    G.spotFill = mesh(spot, G.geo.disc, soft('#ffc83d', .34), 0, .08, 0); G.spotFill.rotation.x = -PI / 2;
    G.spotClock = mesh(spot, G.geo.hoop, soft('#ffffff', .8), 0, .13, 0); G.spotClock.rotation.x = -PI / 2;
    G.spotArrow = model(spot, (b, l) => {
      for (const [y, w, h] of [[1.05, .34, .7], [.55, 1.1, .28], [.28, .76, .28], [.02, .4, .28]]) { l.box(0, y, 0, w, h, .3, '#ffe14d'); l.box(0, y - .04, -.04, w + .16, h + .06, .24, '#7a3a00'); }
    });
    spot.visible = false;
    G.rushers = many(G.root, 8, clearerBoxes);
    G.lids = many(G.root, 4, (b, l) => {            // silver cloches, rolling on their rims
      for (const [r, y, h] of [[1.3, 0, .34], [1.16, .3, .36], [.92, .62, .34], [.56, .9, .3]]) { b.box(0, y, 0, r * 2, h, r * 1.45, SILVER, 'metal'); b.box(0, y, 0, r * 1.45, h, r * 2, SILVER, 'metal'); }
      b.box(0, -.22, 0, 2.8, .14, 2.1, SILVER_D, 'metal'); b.box(0, -.22, 0, 2.1, .14, 2.8, SILVER_D, 'metal'); b.box(0, 1.25, 0, .4, .5, .4, GOLD, 'metal'); l.box(-.6, .7, 1.0, .18, .6, .05, '#ffffff', 'plain', 0, 0, .5);
    }, { mat: 'body' });
    G.blade = many(G.root, 26, (b, l) => {          // one length of a sweeping edge: tray rim or crumb scraper
      b.box(0, .42, 0, .34, .84, 1.08, SILVER, 'metal'); b.box(0, .92, 0, .5, .18, 1.08, SILVER_D, 'metal'); l.box(.19, .14, 0, .05, .16, 1.08, '#ff5a3a'); l.box(-.19, .14, 0, .05, .16, 1.08, '#ff5a3a'); l.box(0, 1.04, 0, .2, .06, 1.08, '#ffffff');
    });
    G.stools = many(G.root, STOOLS.length, stoolBoxes, { mat: 'world' });
    STOOLS.forEach((s, i) => G.stools.tint(i, '#ffd23d'));
    G.stoolGlow = many(G.root, STOOLS.length, (b, l) => { for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; l.box(Math.sin(a) * 1.85, 0, Math.cos(a) * 1.85, .76, .05, .2, '#5cff8a', 'plain', 0, a); } });
    // the floor telegraph: a fine grid of tiles that follows whatever the ground is doing
    const spots = [];
    for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const x = i * .96, z = CZ + j * .96; if (Math.hypot(x, z - CZ) < 13.6) spots.push([x, z]); }
    const geo = new THREE.PlaneGeometry(.86, .86); geo.rotateX(-PI / 2);
    const tmat = own(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending }));
    const tiles = new THREE.InstancedMesh(geo, tmat, spots.length);
    tiles.instanceMatrix.setUsage(THREE.DynamicDrawUsage); tiles.frustumCulled = false; tiles.renderOrder = 2;
    spots.forEach((s, i) => { tiles.setMatrixAt(i, dummy.matrix); tiles.setColorAt(i, colorTmp.set('#000')); });
    G.root.add(tiles); G.inst.push(tiles); G.tiles = tiles; G.tileSpots = spots; G.tileGeo = geo;
    // the golden marker over the keystone
    const mark = G.mark = group(G.root);
    G.markArrow = model(mark, (b, l) => {
      for (const [y, w, h] of [[1.55, .7, 1.2], [.75, 2.1, .42], [.33, 1.5, .42], [-.09, .9, .42], [-.5, .34, .4]]) { l.box(0, y, 0, w, h, .5, '#ffe14d'); l.box(0, y - .06, -.06, w + .26, h + .06, .4, '#7a3a00'); }
      l.box(-.16, 1.6, .28, .2, .9, .06, '#ffffff');
    });
    G.markRing = mesh(mark, G.geo.hoop, soft('#ffe14d', .95), 0, .16, 0); G.markRing.rotation.x = -PI / 2;
    G.markFill = mesh(mark, G.geo.disc, soft('#ffc83d', .2), 0, .12, 0); G.markFill.rotation.x = -PI / 2;
    mark.visible = false;
    // eye frost
    G.frost = many(G.root, 14, (b, l) => { l.box(0, 0, 0, 1, .1, 1, '#bfeaff', 'snow', 0, .785); l.box(0, .12, 0, .5, .2, .5, '#ffffff', 'snow'); });
    // entrance: the crags that make him look like a mountain
    G.crags = many(G.root, 34, (b) => { b.box(0, 0, 0, 3.2, 2.4, 2.8, '#62657a', 'stone'); b.box(.6, 1, .3, 1.8, 1.4, 1.7, '#777a90', 'crack', .2, .5, .3); b.box(-.4, 1.5, -.2, 1.4, .5, 1.2, PALE, 'snow'); });
    // the goodbye: the biggest chair, rubble, the apron floating off and a small stone lad
    G.throne = model(G.root, (b, l) => {
      for (const [x, z] of [[-5.6, -4], [5.6, -4], [-5.6, 4], [5.6, 4]]) { b.box(x, 2.1, z, 1.5, 4.2, 1.5, '#8a4a28', 'wood'); b.box(x, .35, z, 1.9, .7, 1.9, GOLD_D, 'metal'); }
      b.box(0, 4.6, 0, 13.4, 1.1, 10, '#a85c30', 'wood'); b.box(0, 5.25, .3, 10.6, .4, 7.6, '#c8404a', 'cloth');
      for (const x of [-5.8, 5.8]) { b.box(x, 11, -4.4, 1.5, 12, 1.2, '#8a4a28', 'wood'); ball(b, x, 17.6, -4.4, 1, GOLD, 'metal'); }
      b.box(0, 15.6, -4.4, 10.4, 2.4, .9, '#a85c30', 'wood'); b.box(0, 11.4, -4.4, 10.4, 1.2, .7, '#a85c30', 'wood'); for (const x of [-3, 0, 3]) b.box(x, 13.2, -4.45, 1, 3, .5, '#8a4a28', 'wood');
      l.box(0, 15.6, -3.9, 1.3, 1.3, .2, '#ffc83d', 'plain', 0, 0, .785);
    }, { mat: 'holed' });
    G.throne.visible = false;
    G.rubble = many(G.root, 70, (b) => { b.box(0, 0, 0, 1.6, 1.3, 1.5, BASALT, 'stone'); b.box(.4, .5, .2, .9, .8, .9, BASALT_D, 'crack', .3, .7, .2); });
    G.splinters = many(G.root, 24, (b) => { b.box(0, 0, 0, .7, .5, 3.4, '#ffffff', 'wood'); });
    for (let i = 0; i < 24; i++) G.splinters.tint(i, i % 3 ? '#a85c30' : '#c8404a');
    G.flyApron = model(G.root, (b, l) => {
      b.box(0, 0, 0, 5.4, 4.2, .2, APRON, 'cloth'); b.box(0, -3, 0, 8.6, 2, .2, APRON, 'cloth'); for (const s of [-1, 1]) { b.box(s * 2.2, 3.1, 0, .45, 2.4, .2, APRON, 'cloth', 0, 0, s * .35); b.box(s * 5.2, -2.1, 0, 2.4, .4, .2, APRON_L, 'cloth', 0, 0, s * .3); }
      l.box(0, -3.9, .12, 8.4, .3, .04, PALE); l.box(0, 2, .12, 5.4, .24, .04, PALE); for (const s of [-1, 1]) { l.box(s * 2.66, 0, .12, .2, 4.2, .04, PALE); l.box(s * 4.2, -3, .12, .2, 2, .04, PALE); }
      for (const x of [-1.5, 0, 1.5]) l.box(x, -1, .12, .1, 5.4, .04, '#5a5678'); b.box(1, -.4, .14, 2, 1.6, .06, APRON_L, 'cloth');
    });
    G.flyApron.visible = false;
    const lad = G.lad = group(G.root);
    model(lad, (b, l) => {
      for (const s of [-1, 1]) { b.box(s * .24, .18, .1, .3, .36, .4, BASALT_D, 'stone'); b.box(s * .52, .72, .05, .2, .5, .24, BASALT, 'stone', 0, 0, s * .2); l.box(s * .17, 1.33, .36, .18, .09, .03, '#d8f4ff'); b.box(s * .42, 1.3, 0, .14, .2, .2, BASALT_D, 'stone'); }
      b.box(0, .66, 0, .76, .66, .52, BASALT, 'stone'); b.box(0, 1.3, 0, .72, .62, .62, BASALT_L, 'stone'); b.box(0, 1.66, 0, .58, .14, .5, '#32303e', 'bark');
      b.box(0, 1.06, .34, .3, .08, .06, BASALT_DD); b.box(0, 1.54, .33, .22, .2, .05, PALE); l.box(0, 1.54, .37, .06, .14, .02, '#ffd23d');
    });
    model(lad, (b, l) => { b.box(0, .4, -.55, 1, .1, .2, '#a85c30', 'wood'); for (const s of [-1, 1]) b.box(s * .45, .65, -.55, .12, 1.3, .12, '#a85c30', 'wood'); b.box(0, 1.25, -.55, .9, .22, .1, '#c8704a', 'wood'); b.box(1.15, .34, .35, 1.1, .1, .9, '#c89058', 'wood'); for (const [x, z] of [[.75, .05], [1.55, .05], [.75, .65], [1.55, .65]]) b.box(x, .15, z, .1, .3, .1, '#8a5a3a', 'wood'); b.box(1.15, .5, .35, .5, .22, .5, WHITE, 'snow'); l.box(1.15, .63, .35, .34, .03, .34, '#c8803a'); });
    lad.visible = false;
  }

  /* ================= small shared things ================= */
  const dummy = new THREE.Object3D();
  const tone = (...a) => ctx.tone?.(...a);
  const say = (who, text, color) => ctx.say?.(who, text, color);
  const status = (key, dur) => ctx.status?.(key, { dur });
  const float = (x, y, z, text, color) => ctx.floatText?.(x, y, z, text, color);
  const once = key => L.said[key] ? false : (L.said[key] = true);
  function thud(x, y, z, power = .6) {
    ctx.shake?.(power); ctx.ring?.(x, y + .05, z, '#ffffff', 4 * power + 1.5, .35); ctx.ring?.(x, y + .05, z, SILVER, 7 * power + 1, .55);
    ctx.emit?.(x, y + .3, z, ['#f4f7ff', '#a9b0c4', BASALT_L], { n: 36, speed: 8, up: 4, size: .3 });
    ctx.fx?.shock?.(x, y + .5, z, '#d8e0ee', 2.6 * power + 1);
    tone(90, 28, .5, 'sawtooth', .22); tone(55, 30, .7, 'square', .13);
  }
  const vulnerable = me => !(me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0);
  function hurtLocal(tier, tag, dx = 0, dz = 1, knock = 6) {          // one hit per source per beat, and a Roll still saves
    const me = ctx.me;
    if (!vulnerable(me) || L.clock < (L.tick[tag] ?? 0)) return false;
    L.tick[tag] = L.clock + .9;
    ctx.strike?.(Math.round(DMG[tier] * softer()), dx, dz, knock);
    return true;
  }
  function markedMe(w) {                            // would this marker catch my own goblin?
    const me = ctx.me; if (!vulnerable(me)) return false;
    return covers({ kind: 'lane', x: w.x, z: w.z, dir: w.dir, len: w.len, width: w.width }, me.x, me.z, 0);
  }

  // riders only add to the game's own markers: a sound, a status, the waiters' shove
  function rider(name, after) {
    ctx.warningFx?.(name, w => {
      let last = (w.t ?? 0) / w.time;
      return { step(f) { last = f; }, end(hit) { if (G && hit !== false && last >= .8 && !L.gone) after(w); } };
    });
  }
  rider('hw-snap', () => tone(1900, 200, .14, 'square', .08));
  rider('hw-cloche', () => tone(500, 140, .3, 'triangle', .08));
  rider('hw-frost', w => { if (markedMe(w)) status('ice', 2); });
  rider('hw-rush', w => { if (markedMe(w)) ctx.me.kz += 27; tone(300, 900, .2, 'square', .07); });

  /* ================= the host: chairs, manners, windows, moves and phases ================= */
  function freshHost() {
    Object.assign(L, { cool: 1.1, deck: [], due: 0, opened: S.win > 0, sent: S.t, sideSent: -1, lost: 0, alive: new Map(), pending: false, rampAt: 20, blow: false, turn: 0 });
    const side = sideNow(S.pt); if (side && S.pt >= side.on) L.sideSent = side.k;
    L.rampAt = (Math.floor(S.pt / 20) + 1) * 20;
  }
  // where the next serve bounces: well to one side of the goblin it is meant for, so it has to be run for
  function spotFor(q) {
    const D = clamp(4.3 * (flight() + .2), 3.1, 4.2), first = (S.serve + S.rally) & 1 ? 1 : -1;
    // on the run the table carries everyone south, so those serves land level or a little behind, never up the hill
    const tries = S.phase === 3 ? [[first, .2], [first * .85, .5], [-first, .2], [-first * .85, .5], [first, 0], [-first, 0]]
      : [[first, 0], [first * .8, -.6], [-first, 0], [first * .8, .6], [-first * .8, -.6], [-first * .8, .6], [0, -1], [0, 1]];
    if (S.phase === 2) {                            // same tier as the goblin, never up a plank, the north side if it can be
      const at = Math.hypot(q.x, q.z - CZ), h = tierH(at), r = clamp(at, h > 4 ? 1.5 : h > 2 ? 6.1 : 10.3, h > 4 ? 4.2 : h > 2 ? 7.8 : 12);
      const a = Math.atan2(q.x, q.z - CZ), turn = Math.abs(wrap(a + .5 - PI)) < Math.abs(wrap(a - .5 - PI)) ? 1 : -1;     // towards him
      const da = clamp(D / Math.max(2.4, r), .25, 1.5), way = Math.abs(wrap(a - PI)) > 1.3 ? turn : first;
      for (const [k, dr] of [[way, 0], [-way, 0], [way * .75, 0], [way, .9], [-way, .9], [way * 1.4, .9], [-way * 1.4, .9], [way, 1.8], [way * .6, 1.8], [way, -.9]]) {
        const rr = clamp(r + dr, h > 4 ? 1.2 : h > 2 ? 5.9 : 10, h > 4 ? 4.3 : h > 2 ? 8 : 12.4), na = a + k * da;
        const x = Math.sin(na) * rr, z = CZ + Math.cos(na) * rr;
        // and a straight run to it, without a wall or a drop in the way
        if (Math.abs(surf(x, z) - h) < .05 && Math.hypot(x - q.x, z - q.z) > 2.7 && [.2, .4, .6, .8].every(u => Math.abs(surf(lerp(q.x, x, u), lerp(q.z, z, u)) - h) < .6)) return [x, z];
      }
      return [q.x * .6, CZ + (q.z - CZ) * .6 - (h > 4 ? 1 : 0)];
    }
    let pick = null;
    for (const [dx, dz] of tries) {
      let x = q.x + dx * D, z = q.z + dz * D;
      if (S.phase === 3) { x = clamp(x, -8.5, 8.5); z = clamp(z, -1, 8.5); }
      else { z = clamp(z, -6.5, 12); [x, z] = inside(x, z, 11.8); }
      const far = Math.hypot(x - q.x, z - q.z) > 2.9;
      const F = flight(), solid = S.phase !== 3 || ![F, F + .4, F + HANG].some(t => inGap(z, S.scroll + 2.6 * t * .9, .9));
      if (far && solid) return [x, z];
      if (!pick || (solid && !pick.solid)) pick = { x, z, solid };
    }
    return [pick.x, pick.z];
  }
  function serveTo() {                              // the serve goes round the team, one goblin after another
    const up = sorted().filter(q => q.alive); if (!up.length) return false;
    const q = up[L.turn++ % up.length], [x, z] = spotFor(q);
    S.ball = 1; S.bt = 0; S.tx = r1(x); S.tz = r1(z); L.blow = false;
    return true;
  }
  // did anybody send it back this frame?
  function returnedBy(party, swings) {
    if (!hittable(GRACE)) return false;
    if (L.blow) return true;
    const y = floorAt(S.tx, S.tz), near = (q, reach) => Math.hypot(q.x - S.tx, q.z - S.tz) < reach && Math.abs((q.y ?? y) - y) < 1.4;
    if (swings.some(s => near(s, 2.9) && (near(s, 1.4) || Math.abs(wrap(Math.atan2(S.tx - s.x, S.tz - s.z) - (s.face ?? 0))) < 1.4))) return true;
    // a Roll carries you through it: this device's own, or anybody moving faster than legs go
    const me = ctx.me;
    if (me.dodgeT > 0 && near({ x: me.x, y: me.y, z: me.z }, 1.7)) return true;
    return party.some(q => q.alive && (q.dodge || ((L.raw.get(q.peer) ?? 0) > 7.6 && L.raw.get(q.peer) < 14)) && near(q, 1.7));
  }
  function flattened() {                            // the dish is in his face: down he goes, keystone first
    S.ball = 0; S.rally = 0; S.down = 1; S.move = 0; S.t = 0; L.mannered = false;
    let kx, kz;
    if (S.phase === 2) {                            // onto the same tier the last return was made from
      const h = tierH(Math.hypot(S.tx, S.tz - CZ)), r = h > 4 ? 2.6 : h > 2 ? 7 : 10.4, a = Math.atan2(S.tx, S.tz - CZ);
      for (const step of [2.4, 1.6, 3.2, .8, -1.2, 0, -2.4]) {       // never on a plank: a short walk round the tier
        const na = a + (wrap(PI - a) < 0 ? -1 : 1) * step / r;
        kx = Math.sin(na) * r; kz = CZ + Math.cos(na) * r;
        if (Math.abs(surf(kx, kz) - h) < .05) break;
      }
    } else if (S.phase === 3) {
      // no gap between the goblins and his forehead: north of the last return if that way is clear, else south
      const clear = to => { for (let u = 0; u <= 1; u += .1) if (inGap(lerp(S.tz, to, u), S.scroll, .5)) return false; return !inGap(to, S.scroll, 1.6); };
      kx = S.tx * .5; kz = [-3.6, -2.8, -4.6, -5.4, -2.2, 3.2, 2.6, 4.2].map(d => clamp(S.tz + d, -7, 9)).find(clear) ?? clamp(S.tz - 3.6, -7, 9);
    } else { kx = S.tx * .6; kz = clamp(S.tz - 3.2, -7, 9); }
    S.ax = r1(kx); S.az = r1(kz); S.bx = NONE; S.bz = 0;
  }
  function hostBall(party, swings) {
    if (!S.ball) return;
    if (S.ball === 1) {
      if (returnedBy(party, swings)) { S.rally++; S.ball = S.rally >= need() ? 3 : 2; S.bt = 0; }
      else if (S.bt > flight() + HANG + GRACE) { S.ball = 0; S.rally = 0; L.cool = .7; L.due = 1; }      // smashed: dodge one, then he serves again
    } else if (S.ball === 2) { if (S.bt >= BACK && !serveTo()) { S.ball = 0; S.rally = 0; } }
    else if (S.bt >= SMASH) flattened();
    L.blow = false;
  }
  // his waiters go down to anything: a swing, a Roll, or the dish ploughing home through them
  function hostClearers(party, swings) {
    if (!staff() || S.trans) return;
    const dish = S.ball === 2 || S.ball === 3 ? ballAt() : null, me = ctx.me;
    for (const c of clearersNow()) {
      const by = (q, reach) => Math.hypot(q.x - c.x, q.z - c.z) < reach && Math.abs((q.y ?? c.y) - c.y) < 1.8;
      const hit = (dish && Math.hypot(dish[0] - c.x, dish[2] - c.z) < 1.9 && dish[1] - c.y < 4)
        || swings.some(s => by(s, 2.5) && (by(s, 1.1) || Math.abs(wrap(Math.atan2(c.x - s.x, c.z - s.z) - (s.face ?? 0))) < 1.3))
        || (me.dead <= 0 && me.dodgeT > 0 && by(me, 1.5))
        || (me.dead <= 0 && me.attackT >= 0 && me.attackT < .4 && by(me, 2.4) && Math.abs(wrap(Math.atan2(c.x - me.x, c.z - me.z) - (me.face ?? 0))) < 1.4)
        || party.some(q => q.alive && (q.dodge || ((L.raw.get(q.peer) ?? 0) > 7.6 && L.raw.get(q.peer) < 14)) && by(q, 1.5));
      if (hit) { const w = 101 ** c.j, old = Math.floor(S.clear / w) % 101; S.clear += (c.wave % 100 + 1 - old) * w; }
    }
  }

  function pickAim() {
    const who = ctx.party().filter(q => q.alive), list = who.length ? who : [{ x: 0, z: 6 }];
    const a = list[S.seq % list.length], b = list.length > 1 ? list[(S.seq + 1) % list.length] : null;
    [S.ax, S.az] = inside(a.x, a.z, 12).map(r1);
    if (b) [S.bx, S.bz] = inside(b.x, b.z, 12).map(r1); else { S.bx = NONE; S.bz = 0; }
    return a;
  }
  function begin(key) {
    S.seq = (S.seq + 1) % 1000; S.move = ID[key]; S.t = 0; L.sent = -1;
    const keep = [S.ax, S.az];                     // during a bow ax,az is the keystone, so the aim goes in bx,bz
    const a = pickAim();
    if (key === 'manners') { const [x, z] = [S.ax, S.az]; [S.ax, S.az] = keep; S.bx = x; S.bz = z; }
    if (key === 'restack') {                        // ax: which half, az: which tier
      const h = floorAt(a.x, a.z); S.ax = a.x >= 0 ? 1 : -1; S.az = h > 4 ? 1 : 0; S.bx = NONE; S.bz = 0;
    }
  }
  // the window attack aims from bx,bz (ax,az is where his forehead is)
  const strikes = () => {
    if (KEYS[S.move] !== 'manners') return strikesFor(S.move, S.phase);
    const save = [S.ax, S.az, S.bx];
    S.ax = S.bx; S.az = S.bz; S.bx = NONE;
    const list = strikesFor(S.move, S.phase);
    [S.ax, S.az, S.bx] = save;
    return list;
  };
  const warnOf = q => {
    const color = q.fx === 'hw-frost' ? '#6ad8ff' : q.fx === 'hw-rush' ? '#ffb02e' : '#ff4438';
    const o = { color, time: r2(q.hit - q.on), dmg: Math.round(DMG[q.tier] * softer()), knock: q.fx === 'hw-rush' ? 0 : 8 };
    if (q.kind === 'ring') return { ...o, x: q.x, z: q.z, r: q.r, width: q.inner, fx: 'wave' };
    return { ...o, x: q.x, z: q.z, dir: q.dir, len: q.len, width: q.width, fx: q.fx };
  };

  function hostTurn(b, dt, swings) {
    const party = sorted();
    // who is up, for the "two lives lost" mercy
    for (const q of party) { if (L.alive.get(q.peer) && !q.alive) L.lost++; L.alive.set(q.peer, q.alive); }
    if (S.phase === 4) { S.move = 0; return; }
    if (S.trans > 0) return;
    hostBall(party, swings);
    hostClearers(party, swings);
    // flat on his face, the window, and getting up again
    if (S.down) {
      if (S.open < 1) S.open = Math.min(1, S.open + dt / .6);
      else if (S.win <= 0 && !L.opened) {
        L.opened = true;
        S.win = Math.min(10, 7 + .5 * (goblins() - 1) + (L.lost >= 2 ? 1 : 0));
        S.allow = .12;
      }
    } else if (S.open > 0) S.open = Math.max(0, S.open - dt / 1);
    if (L.opened && S.win <= 0) { L.opened = false; S.down = 0; L.cool = .9; L.due = 2; }        // he gets up and roars
    if (!S.open && !S.down && !S.ball && b.hp <= (S.phase < 3 ? b.max * (1 - S.phase / 3) : 1) + .5) L.pending = true;
    // phase changes wait until nothing warned is still on its way
    if (L.pending && !S.move && !S.open && !S.ball && L.clock > L.dangerUntil + .2) {
      L.pending = false; L.lost = 0;
      S.phase++; S.win = 0; S.down = 0; S.clear = 0; S.rally = 0; S.pt = 0; L.deck = []; L.due = 1; L.sideSent = -1; L.rampAt = 20;
      if (S.phase < 4) {
        S.trans = TRANS; L.cool = .8;
        const n = Math.min(4, goblins()), who = ctx.party();
        for (let k = 0; k < n; k++) ctx.drop?.(who[k % who.length].x, who[k % who.length].z, [40]);
      } else { [S.ax, S.az] = [0, -3]; }
      return;
    }
    if (S.phase === 2 && !S.open && !S.ball) {      // every twenty seconds the ramps wobble, then move
      if (L.rampAt - S.pt <= 0 && !(S.ramps % 1)) L.rampAt = S.pt + 1.5;          // never move without the wobble
      const left = L.rampAt - S.pt;
      if (left <= 1.5 && left > 0) S.ramps = Math.floor(S.ramps) + r2(clamp((1.5 - left) / 1.5, .01, .99));
      else if (left <= 0) { S.ramps = Math.floor(S.ramps) + 1; L.rampAt = S.pt + 20; }
    }
    // the side dish, as warning markers on the flat
    if (S.phase === 3) {
      const side = sideNow(S.pt);
      if (side && S.pt >= side.on && side.k > L.sideSent && !L.pending) {
        L.sideSent = side.k;
        if (S.pt < side.on + .3) { for (const q of side.rows) ctx.warn?.(warnOf(q)); L.dangerUntil = Math.max(L.dangerUntil, L.clock + side.hit - side.on); }
      }
    }
    if (S.move) return;
    if (S.open >= 1 && S.win > 0) {                 // never free: one slow snap while he is down
      if (!L.mannered) { L.mannered = true; begin('manners'); }
      return;
    }
    if (S.open > 0 || S.down || S.ball) return;     // while the dish is in play, the rally is the fight
    L.mannered = false;
    if (L.pending) return;
    L.cool -= dt;
    if (L.cool > 0 || !party.some(q => q.alive)) return;
    if (L.due <= 0 && L.clock > L.dangerUntil) { S.serve = (S.serve + 1) % 1000; S.rally = 0; serveTo(); return; }
    if (L.due <= 0) return;
    L.due--;
    if (!L.deck.length) L.deck = [...DECKS[S.phase]];
    begin(L.deck.shift());
  }

  function hostMove(dt) {                           // send the markers as each wind-up starts, and finish the move
    if (!S.move) return;
    const list = strikes();
    for (const q of list) {
      if (L.sent < q.on && S.t >= q.on && marked(q)) { ctx.warn?.(warnOf(q)); }
      if (L.sent < q.on && S.t >= q.on) L.dangerUntil = Math.max(L.dangerUntil, L.clock + (isFront(q) ? moveLength([q]) - S.t : q.hit - S.t));
    }
    L.sent = Math.max(L.sent, S.t);
    if (S.t >= moveLength(list)) { S.move = 0; S.t = 0; L.cool = REST[S.phase - 1] + (L.lost >= 2 ? .2 : 0); }
  }

  /* ================= this device's own goblin ================= */
  function localStep(b, dt) {
    const me = ctx.me;
    if (me.dead > 0) { L.wasDead = true; L.px = null; return; }
    const sc = S.phase === 3 && !S.trans;
    if (L.wasDead) {                                // back up: somewhere safe
      L.wasDead = false; me.shieldT = Math.max(me.shieldT ?? 0, 1.4);
      if (towered()) { me.x = clamp(me.x, -4, 4); me.z = CZ + 11.4; me.y = 0; }
      else if (S.phase === 3) midTable(me);
      L.px = null; L.y = me.y;
    }
    if (L.px !== null && Math.hypot(me.x - L.px, me.z - L.pz) > 4) L.px = null;              // moved by the game
    if (L.px === null) { L.px = me.x; L.pz = me.z; L.y = floorAt(me.x, me.z); }
    const rolling = me.dodgeT > 0;
    if (S.phase === 3 && !S.trans) {
      if (!L.onTable) { L.onTable = true; if (inGap(me.z, S.scroll, .9)) me.z -= 2.4; me.shieldT = Math.max(me.shieldT ?? 0, 1); }
      me.z += L.sf * 2.6 * dt;
      [me.x, me.z] = inside(me.x, me.z, 13.1);
      // carried off the end of the table
      if (me.z > CATCH && L.sf > 0) { float(me.x, 2.4, CATCH, 'CLEARED!', '#ffffff'); tone(700, 90, .4, 'sawtooth', .14); ctx.emit?.(me.x, .4, me.z, [PALE, APRON], { n: 24, speed: 5, up: 6 }); hurtLocal('M', 'catch', 0, 0, 0); midTable(me); }
      // down a gap: only a Roll (or a chair) carries you over
      else if (!rolling && !(me.y > .2) && !(me.shieldT > 0) && inGap(me.z, S.scroll, -.3) && !(KEYS[S.move] === 'orders' && onStool(me.x, me.z))) {
        float(me.x, 1.8, me.z, 'MIND THE GAP!', '#ffffff'); tone(600, 60, .5, 'sawtooth', .16); ctx.emit?.(me.x, .2, me.z, ['#0b0910', PALE], { n: 24, speed: 4, up: 7 });
        hurtLocal('M', 'gap', 0, 0, 0); midTable(me);
      }
      // a little hop over the gap when rolling it
      if (rolling && inGap(me.z, S.scroll, 1.1)) { me.y = .55; me.vy = 0; L.hop = true; }
      else if (L.hop) { L.hop = false; me.y = 0; me.vy = 0; }
      // things sliding down the table
      if (L.sf > 0) for (let j = 0; j < NOB; j++) {
        const o = obstacle(j, S.scroll);
        if (Math.abs(me.x - o.x) < 1.15 && Math.abs(me.z - o.z) < 1.15 && me.y < .4) {
          const away = me.x >= o.x ? 1 : -1;
          if (hurtLocal('M', 'slide' + j, away * .5, 1, 9)) float(me.x, 2.2, me.z, o.kind ? 'GRAVY!' : 'BONK!', '#ffd23d');
        }
      }
    }
    // the tower: walls stop you, edges drop you, ramps carry you
    const up = rise();
    if (up > 0) {
      if (S.trans > 0) { me.y = floorAt(me.x, me.z); me.vy = 0; L.y = me.y; }
      else {
        // a plank restacked right under you (or a late packet) carries you up: it never walls you in
        if (surf(L.px, L.pz) > L.y + 1) L.y = surf(L.px, L.pz);
        let h = surf(me.x, me.z);
        if (h > L.y + 1) {                        // a wall of chairs: slide along it
          if (surf(me.x, L.pz) <= L.y + 1) me.z = L.pz; else if (surf(L.px, me.z) <= L.y + 1) me.x = L.px; else { me.x = L.px; me.z = L.pz; }
          h = surf(me.x, me.z);
          if (h > L.y + 1) h = L.y;
        }
        if (h < L.y - 1) { L.fall = (L.fall ?? 0) + 30 * dt; L.y = Math.max(h, L.y - L.fall * dt); if (L.y === h) { ctx.emit?.(me.x, h + .1, me.z, [PALE, '#8a8fa8'], { n: 10, speed: 3, up: 2 }); tone(120, 60, .15, 'square', .1); } }
        else { L.y = h; L.fall = 0; }
        me.y = L.y; me.vy = 0;
      }
    } else if (L.towerY > 0) { me.y = 0; me.vy = 0; L.y = 0; }
    L.towerY = up;
    L.px = me.x; L.pz = me.z;
  }
  function midTable(me) {                           // set down where there is nothing underfoot to worry about
    me.x = clamp(me.x, -8, 8); me.z = 3;
    for (let k = 0; k < 8 && (inGap(me.z, S.scroll, 1.2) || [0, 1, 2, 3, 4, 5].some(j => { const o = obstacle(j, S.scroll); return Math.abs(o.x - me.x) < 1.6 && me.z - o.z > -1.6 && me.z - o.z < 4; })); k++) { me.z = 3 + (k % 3) - 1.5 * (k > 3); me.x = clamp(me.x + (me.x > 0 ? -2.3 : 2.3), -8, 8); }
    me.kx = me.kz = me.vx = me.vz = 0; me.y = 0; me.vy = 0; me.shieldT = Math.max(me.shieldT ?? 0, 1.2); L.px = me.x; L.pz = me.z;
  }
  // the waiters' trays catch whoever does not get out of the way or knock them flat
  function judgeClearers() {
    const me = ctx.me;
    if (me.dead > 0 || S.trans || calm()) return;
    for (const c of clearersNow()) {
      if (Math.hypot(me.x - c.x, me.z - c.z) > .85 || Math.abs(me.y - c.y) > 1.2 || (me.attackT >= 0 && me.attackT < .4)) continue;
      const dx = me.x - c.x, dz = me.z - c.z, d = Math.hypot(dx, dz) || 1;
      if (hurtLocal('L', 'clearer' + c.j, dx / d, dz / d + .4, 11)) float(me.x, 2.3, me.z, 'TIDIED AWAY!', '#ff8a7a');
    }
  }

  // judge the strikes this device draws itself (the flat lanes and rings are the game's markers)
  function judge(prev, t) {
    const me = ctx.me;
    if (me.dead > 0) return;
    for (const q of strikes()) {
      if (marked(q)) continue;
      if (isFront(q)) {
        if (!covers(q, me.x, me.z, t)) continue;
        if (q.kind === 'frontX') hurtLocal(q.tier, 'front', q.dir, 0, 9); else hurtLocal(q.tier, 'front', 0, 1, 9);
      } else if (prev < q.hit && t >= q.hit && covers(q, me.x, me.z, t, me.y)) {
        if (q.kind === 'half') { if (hurtLocal(q.tier, 'half', q.step, 0, 2)) { const r = Math.hypot(me.x, me.z - CZ) || 1, out = (q.level > 4 ? 5 : 9) + 1; me.x *= out / r; me.z = CZ + (me.z - CZ) * out / r; L.px = me.x; L.pz = me.z; } continue; }
        const dx = me.x - (q.x ?? 0), dz = me.z - (q.z ?? CZ), d = Math.hypot(dx, dz) || 1;
        if (hurtLocal(q.tier, 'own', dx / d, dz / d, q.kind === 'stools' ? 2 : 7) && q.fx === 'hw-frost') status('ice', 2);
      }
    }
    const side = S.phase === 2 ? sideNow(S.pt) : null;
    if (side && L.pt < side.hit && S.pt >= side.hit) for (const q of side.rows) if (covers(q, me.x, me.z, 0) && hurtLocal('L', 'rush', 0, 1, 0)) me.kz += 27;
  }

  /* ================= drawing ================= */
  const V = () => new THREE.Vector3();
  const v1 = V(), v2 = V(), v3 = V();

  const kneelAt = () => S.phase === 4 ? [0, -3, 0] : [S.ax, S.az, S.phase === 2 ? floorAt(S.ax, S.az) : 0];
  function basePose(t) {
    const p3 = S.phase === 3, p2 = S.phase === 2;
    return {
      bx: Math.sin(t * .5) * .35, by: Math.sin(t * 1.4) * .12, bz: p2 ? -15.6 : p3 ? -17 : BZ, lean: .09 + Math.sin(t * .9) * .015, twist: Math.sin(t * .4) * .05,
      hx: Math.sin(t * .5) * .5, hy: (p2 ? 15.6 : 13.8) + Math.sin(t * 1.4) * .22, hz: p2 ? -13.2 : p3 ? -14.4 : -15.2, pitch: .12, yaw: 0, roll: Math.sin(t * .7) * .035, jaw: .05, brow: 0,
      l: { x: -8.4, y: p2 ? 9 : 6.2, z: p2 ? -11.4 : -12.4 }, r: { x: 11.6, y: (p2 ? 10 : 9) + Math.sin(t * 1.4) * .25, z: -14.4 }, lyaw: .7, ryaw: .1, lpitch: .1, rpitch: 0,
      trayLift: 1, trayEdge: 0, legL: 0, legR: 0, crouch: 0, eyes: 1
    };
  }
  const reach = (h, x, y, z, k) => { h.x = lerp(h.x, x, k); h.y = lerp(h.y, y, k); h.z = lerp(h.z, z, k); };
  function movePose(P, list, t) {
    const key = KEYS[S.move], end = moveLength(list), out = 1 - ramp(t, end - .55, end);
    const first = list[0]; if (!first) return;
    const wind = ramp(t, 0, first.hit * .75) * out, go = ramp(t, first.hit - .14, first.hit + .06) * out;
    if (key === 'tray') {                           // tray drawn back to one side, then run across the table on its edge
      const d = first.dir, fx = clamp(d * (-15 + first.speed * (t - first.hit)), -15, 15), h = t < first.hit ? -d * 15 : fx;
      reach(P.r, h, S.phase === 2 ? 7.4 : 2.6, -12.6, wind); P.trayEdge = wind; P.twist += -d * .3 * wind * (1 - go) + d * .3 * go * ramp(t, first.hit, first.hit + 2); P.lean += .2 * wind; P.hx += h * .25 * wind; P.pitch += .1 * wind; P.brow = wind;
      P.hy -= 2 * wind; P.hz += 1.5 * wind;
    } else if (key === 'napkin' || key === 'manners') {
      const side = (first.from ?? 0) === 0, h = side ? P.l : P.r, s = side ? -1 : 1, spin = t < first.hit ? t * 14 : 0, back = 1 - go;
      if (S.open <= 0) {
        reach(h, s * (10 + Math.cos(spin) * 1.6 * back), 11 + Math.sin(spin) * 1.8 * back, -13, wind * (1 - go));
        reach(h, s * 5.5, 5.5, -10.5, go); P.lean += .14 * go - .06 * wind * back; P.twist += s * -.22 * wind * back + s * .14 * go; P.brow = wind; P.hz += 1.2 * go;
      }
    } else if (key === 'stomp') {
      const lift = ramp(t, 0, first.hit - .2) * (1 - ramp(t, first.hit - .14, first.hit)), side = first.x < 0;
      if (side) P.legL = lift * 4.2; else P.legR = lift * 4.2;
      P.bx += (side ? 1 : -1) * lift * 1.1; P.hx += (side ? 1 : -1) * lift; P.lean += .12 * go - .06 * lift; P.by += lift * .7 - go * (1 - ramp(t, first.hit, first.hit + .5)) * 1.1; P.brow = wind;
      reach(P.l, -10.5, 9, -14, lift);
    } else if (key === 'cloches') {
      const k = wind;
      reach(P.l, -7 + Math.sin(t * 9) * .4 * (1 - go), 4.6 - 2 * go, -12.4, k); P.lpitch += .5 * go; P.lean += .18 * k; P.hz += 1.8 * k; P.hy -= 2.2 * k; P.pitch += .18 * k; P.brow = k;
    } else if (key === 'stare') {
      const k = wind;
      P.hz += 3.6 * k; P.hy -= 3 * k; P.hx = lerp(P.hx, clamp(S.ax * .35, -4, 4), k); P.yaw = Math.atan2(S.ax, S.az + 14) * .8 * k; P.pitch += .06 * k; P.lean += .16 * k; P.brow = k; P.eyes = 1 + .9 * k + (t > first.hit - .3 ? Math.sin(t * 40) * .25 : 0);
      reach(P.l, -9.5, 6, -12, k);
    } else if (key === 'scraper' || key.startsWith('scraper+')) {
      const q = list.find(q => q.kind === 'frontZ'), w = ramp(t, 0, q.hit) * out, push = ramp(t, q.hit, q.hit + .5);
      reach(P.l, q.gx - 6.5, S.phase === 2 ? 8 : 3.4 - 1.4 * w, -12.8 + 1.6 * push, w); reach(P.r, q.gx + 6.5, S.phase === 2 ? 8 : 3.4 - 1.4 * w, -12.8 + 1.6 * push, w); P.trayLift = 1 - w;
      P.lean += .3 * w; P.hz += 2.6 * w; P.hy -= 3.4 * w; P.hx += q.gx * .3 * w; P.pitch += .22 * w; P.brow = w;
      if (key === 'scraper+napkin') { P.jaw += .4 * go; }
    } else if (key === 'restack') {
      const k = ramp(t, 0, .5) * out, sh = t < first.hit ? Math.sin(t * 34) * .35 : 0, s = first.step;
      const h = s < 0 ? P.l : P.r;
      reach(h, s * (first.level > 4 ? 4.6 : 8), first.level + 1 + sh + 3 * go, -5.5, k); P.lean += .24 * k; P.hx += s * 1.6 * k; P.hz += 2 * k; P.hy -= 1.6 * k; P.pitch += .2 * k; P.yaw = s * .25 * k; P.brow = k;
      if (s > 0) P.trayLift = 1 - k;
    } else if (key === 'orders') {                  // one clap, then silence
      const wide = ramp(t, 0, .45), clap = ramp(t, .5, .62), k = out;
      reach(P.l, -15, 13, -13, wide * k); reach(P.r, 15, 13, -13, wide * k); reach(P.l, -1.7, 10, -10.5, clap * k); reach(P.r, 1.7, 10, -10.5, clap * k);
      P.trayLift = 1 - wide * k; P.lyaw = lerp(P.lyaw, 1.4, clap); P.ryaw = lerp(P.ryaw, -1.4, clap); P.lean -= .1 * wide * k; P.hy += 1.6 * wide * k; P.pitch += .2 * clap * k; P.jaw += .5 * clap * k; P.brow = k; P.eyes = 1 + clap * .6;
    }
  }
  function bowPose(P, k, t) {                       // manners: down he goes, forehead on the floor, laying your place
    const [kx, kz, ky] = kneelAt(), far = kz - (-18);
    P.lean = lerp(P.lean, .98, k); P.twist = lerp(P.twist, kx * .03, k); P.crouch = k * (ky ? 0 : 2.6);
    P.by -= k * (ky ? 0 : 1.2); P.bz = lerp(P.bz, clamp(kz - 13.5, -19, -12.5), k); P.bx = lerp(P.bx, kx * .45, k);
    P.hx = lerp(P.hx, kx, k); P.hy = lerp(P.hy, ky + 2.3, k) + Math.sin(k * PI) * 3.5 + Math.sin(t * 2.4) * .1 * k; P.hz = lerp(P.hz, kz - 4.2, k);
    P.pitch = lerp(P.pitch, .6, k); P.yaw = lerp(P.yaw, 0, k); P.roll = lerp(P.roll, Math.sin(t * 1.7) * .03, k); P.jaw = .04; P.brow = 0; P.eyes = lerp(P.eyes, .35, k);
    reach(P.l, kx - 6.2, ky + 1.1 + Math.abs(Math.sin(t * 3)) * .2, kz - 1.4, k); P.lyaw = lerp(P.lyaw, .55, k); P.lpitch = lerp(P.lpitch, .15, k);
    reach(P.r, kx + 12, ky + 8.5, kz - 7 - far * .1, k);
    P.trayLift = 1; P.trayEdge = 0;
  }
  // the tray is his racket: back for the serve, round to meet the return, then a hopeless swipe at the last one
  function rallyPose(P, t) {
    if (!S.ball) return;
    const s = sideOfHim() ? 1 : -1, H = HAND[sideOfHim()], up = S.phase === 2 ? 2.5 : 0;
    P.brow = 1; P.eyes = 1.25; P.lpitch = .2;
    if (S.ball === 1) {                             // a great swing through, then he crouches ready, watching it
      const go = ramp(S.bt, 0, .28), rest = ramp(S.bt, .3, .7);
      reach(P.r, lerp(H[0], -s * 2.5, go), H[1] + up + Math.sin(go * PI) * 2, H[2] - 1 + Math.sin(go * PI) * 2.5, 1 - rest);
      P.trayEdge = 1 - rest; P.twist += (s * .34 - s * .6 * go) * (1 - rest); P.lean += .12 + .1 * go; P.hz += 1.2; P.yaw = clamp(S.tx * .045, -.5, .5); P.pitch += .14;
    } else if (S.ball === 2) {                      // round it comes
      const k = ramp(S.bt, 0, BACK * .8);
      reach(P.r, H[0], H[1] + up, H[2] - .6, k); P.trayEdge = k; P.twist += s * .4 * k; P.lean += .16 * k; P.hx += s * 1.4 * k; P.yaw = s * .3 * k;
    } else {                                        // too fast: the tray goes wide and the dish does not
      const k = ramp(S.bt, 0, .28), hit = ramp(S.bt, SMASH * .7, SMASH);
      reach(P.r, -s * 14, 5 + up, -12, k); P.trayEdge = 1 - hit; P.twist += -s * .42 * k; P.hz += 2 * (1 - hit) - 1.6 * hit;
      P.pitch -= .55 * hit; P.hy += 1.2 * hit; P.jaw += .8 * hit; P.eyes = lerp(1.6, .1, hit); P.roll += .18 * hit;
    }
  }
  function walkPose(P, t) {                         // he backs away down the table, sweeping
    const s = Math.sin(L.stride * 2.1), c = Math.cos(L.stride * 2.1);
    P.legL = Math.max(0, s) * 2.2; P.legR = Math.max(0, -s) * 2.2; P.by += Math.abs(c) * .5 - .2; P.bx += s * .6; P.twist += s * .07; P.hx += s * .5; P.roll += s * .04;
    if (!S.move) { reach(P.l, -4 + Math.sin(L.stride * 2.1) * 6.5, 2.4 + Math.abs(c) * .5, -11.8, 1); P.lpitch = .3; P.lean += .12; }
  }
  function introPose(P, k) {                        // k 0..1: a mountain straightens up, shakes out a napkin, and bows
    const up_ = ramp(k, .24, .56), shake = ramp(k, .55, .62) * (1 - ramp(k, .74, .8)), bow = ramp(k, .77, .88) * (1 - ramp(k, .93, 1));
    P.by += -5.2 * (1 - up_); P.lean = lerp(.95, P.lean, up_) + bow * .55; P.crouch = 0;
    P.hy = lerp(5.6, P.hy, up_) - bow * 2.6; P.hz = lerp(-14.5, P.hz, up_) + bow * 3; P.pitch = lerp(.75, P.pitch, up_) + bow * .4; P.eyes = k < .24 ? .001 : P.eyes * ramp(k, .24, .34);
    reach(P.l, -7, 2.4, -14, 1 - up_); reach(P.r, 8, 2.8, -14, 1 - up_); P.trayLift = up_;
    reach(P.l, -10.5 + Math.sin(k * 90) * .9, 14 + Math.sin(k * 90) * 2.6, -13.5, shake);
    reach(P.l, -3, 8, -12.5, bow); P.jaw += shake * .15; P.brow = shake;
  }
  function transitionPose(P, t) {
    if (S.phase === 2) {                            // scooping up every chair in the world
      const gather = ramp(t, 0, .7) * (1 - ramp(t, 2.6, 3.4)), stir = t * 4.4, roar = ramp(t, 2.7, 3.1) * (1 - ramp(t, 3.3, 3.8));
      reach(P.l, -8 + Math.cos(stir) * 5, 4.5 + Math.sin(stir) * 2, -9 + Math.sin(stir) * 2, gather); reach(P.r, 8 - Math.cos(stir) * 5, 4.5 - Math.sin(stir) * 2, -9 - Math.sin(stir) * 2, gather);
      P.trayLift = 1 - gather; P.lean += .32 * gather; P.hz += 2.4 * gather; P.hy -= 2.6 * gather; P.pitch += .25 * gather; P.brow = 1; P.jaw += .8 * roar; P.pitch -= .3 * roar; P.hx += Math.sin(t * 40) * .15 * roar;
    } else {                                        // a great backhand: the tower goes, and so does he
      const wind = ramp(t, 0, .35) * (1 - ramp(t, .5, .8)), swing = ramp(t, .45, .85) * (1 - ramp(t, 1.8, 2.6)), roar = ramp(t, 2, 2.5) * (1 - ramp(t, 3.2, 3.8));
      reach(P.l, -15, 9, -13, wind); reach(P.l, 8, 5, -9, swing); P.twist += -.4 * wind + .45 * swing; P.lean += .2 * swing;
      P.jaw += .85 * roar; P.pitch -= .32 * roar; P.hy += 1.5 * roar; P.brow = 1; P.hx += Math.sin(t * 40) * .15 * roar; P.eyes = 1 + roar * .5;
      const step = ramp(t, .8, 3.4); P.legL = Math.max(0, Math.sin(step * PI * 3)) * 2; P.legR = Math.max(0, -Math.sin(step * PI * 3)) * 2;
    }
  }
  function deathPose(P, d) {
    const k = ramp(d, 0, .8), back = ramp(d, .9, 1.9), sit = ramp(d, 1.9, 2.6);
    P.lean = lerp(.09, -.02, k) + Math.sin(d * 21) * .03 * (1 - back) + -.14 * sit; P.hx = Math.sin(d * 9) * .7 * (1 - sit); P.roll = Math.sin(d * 7) * .12 * (1 - sit); P.jaw = .1 + Math.abs(Math.sin(d * 8)) * .35 * (1 - sit); P.eyes = lerp(1, .15, ramp(d, 2.6, 3.2)); P.brow = 0;
    P.bz = lerp(-17, -21.5, back); P.hz = P.bz + 2.4 - 1.4 * sit; P.hy = 13.6 - 1.4 * sit + Math.sin(d * 30) * .12 * ramp(d, 3.05, 3.5);
    const step = back * (1 - sit); P.legL = Math.max(0, Math.sin(d * 9)) * 2.4 * step; P.legR = Math.max(0, -Math.sin(d * 9)) * 2.4 * step;
    P.by = -.9 * sit + Math.sin(d * 46) * .12 * ramp(d, 3.05, 3.6);
    reach(P.l, -7, 5.5, P.bz + 4, sit); reach(P.r, 9, 6.5, P.bz + 4, sit); P.trayLift = 1 - sit; P.trayEdge = 0;
    P.sit = sit;
  }

  // two bones from shoulder to hand, elbow bowed out; they stretch as far as they must
  function solveArm(a, h) {
    const sh = a.shoulder;
    v1.set(h.x, h.y, h.z);
    const d = sh.distanceTo(v1), bow = clamp(6.5 - d * .2, 1.4, 6);
    a.elbow.position.copy(sh).lerp(v1, .48); a.elbow.position.y -= bow * .35; a.elbow.position.x += a.s * (1.4 + bow * .7); a.elbow.position.z -= bow * .2;
    a.upper.position.copy(sh); a.upper.lookAt(a.elbow.position); a.upper.scale.set(1, 1, sh.distanceTo(a.elbow.position));
    a.fore.position.copy(a.elbow.position); a.fore.lookAt(v1); a.fore.scale.set(1, 1, a.elbow.position.distanceTo(v1));
  }
  const PKEYS = ['bx', 'by', 'bz', 'lean', 'twist', 'hx', 'hy', 'hz', 'pitch', 'yaw', 'roll', 'jaw', 'brow', 'lyaw', 'ryaw', 'lpitch', 'rpitch', 'trayLift', 'trayEdge', 'legL', 'legR', 'crouch', 'eyes'];
  function applyPose(P, dt) {
    const t = L.clock, k = G.snap ? 1 : 1 - Math.exp(-16 * dt), q = G.cur;
    for (const key of PKEYS) q[key] = G.snap || q[key] === undefined ? P[key] : q[key] + (P[key] - q[key]) * k;
    for (const name of ['l', 'r']) { const h = P[name]; const c = q[name] ??= { x: h.x, y: h.y, z: h.z }; const kk = G.snap ? 1 : 1 - Math.exp(-18 * dt); c.x += (h.x - c.x) * kk; c.y += (h.y - c.y) * kk; c.z += (h.z - c.z) * kk; }
    G.snap = false;
    const torso = G.torso;
    torso.position.set(q.bx, PIVOT + q.by - q.crouch, q.bz); torso.rotation.set(q.lean, q.twist, 0);
    torso.updateMatrixWorld(true);
    G.skirt.position.set(q.bx, PIVOT + q.by - q.crouch - .2, q.bz); G.skirt.rotation.set(Math.sin(t * 1.3) * .025 - (q.legL + q.legR) * .03, q.twist * .6, Math.sin(t * 1.1) * .02);
    for (const l of G.legs) { const lift = l.s < 0 ? q.legL : q.legR; l.leg.position.set(q.bx * .4 + l.s * 3.5, PIVOT + Math.min(q.by, 0) * .5 - q.crouch * .45 + lift, q.bz - .5 + lift * .45); l.leg.rotation.set(-lift * .1, l.s * .16, 0); l.leg.scale.y = clamp(1 + (q.by - q.crouch * .5) * .05, .7, 1); }
    // head, neck, face
    const head = G.head;
    head.position.set(q.hx, q.hy, q.hz); head.rotation.set(q.pitch, q.yaw, q.roll); head.scale.setScalar(1.28);
    v2.set(0, 7, .3); torso.localToWorld(v2);
    v1.set(q.hx, q.hy - 1.2, q.hz - 1);
    G.neck.position.copy(v2); G.neck.lookAt(v1); G.neck.scale.set(1, 1, Math.max(.4, v2.distanceTo(v1)));
    G.jaw.rotation.x = clamp(q.jaw, 0, .9);
    const blink = Math.sin(t * .8) > .986 ? .15 : 1, me = ctx.me;
    for (const e of G.eyes) {
      e.eye.scale.set(1 + Math.max(0, q.eyes - 1) * .25, Math.max(.05, q.eyes * blink * (1 - q.brow * .25)), 1);
      e.pupil.position.set(clamp((me.x - q.hx) * .045, -.45, .45), 0, 0);
    }
    const bowed = L.gone ? (G.dead?.phase === 4 ? 1 - ramp(L.deadT, 0, .7) : 0) : S.phase === 4 ? ramp(L.p4 ?? 0, 0, 1.1) : S.open;
    // bowed right over, the keystone comes to rest on the floor itself, tipped up to face the table
    G.key.position.set(0, 2.05, 2.05); G.key.scale.setScalar(1 + bowed * .55 + (bowed > .9 ? Math.sin(t * 8) * .05 : 0)); G.key.rotation.x = 0;
    if (bowed > .01) {
      const [kx, kz, ky] = kneelAt();
      head.updateMatrixWorld(true); v3.set(kx, ky + 1.25, kz - .5); head.worldToLocal(v3);
      G.key.position.lerp(v3, ease(bowed)); G.key.rotation.x = -(q.pitch + .55) * ease(bowed);
    }
    // arms
    for (const a of G.arms) {
      const h = a.s < 0 ? q.l : q.r;
      v2.set(a.s * 7.2, 6.4, -.2); torso.localToWorld(v2); a.shoulder.copy(v2);
      solveArm(a, h);
      a.hand.position.set(h.x, h.y, h.z); a.hand.rotation.set(a.s < 0 ? q.lpitch : q.rpitch, a.s < 0 ? q.lyaw : q.ryaw, 0);
      a.fingers.rotation.x = a.s > 0 ? -.12 * q.trayLift : .15 + Math.max(0, Math.sin(t * 2.2)) * .18;
    }
    // the tray rides on his right hand, level, or stands on its edge to sweep
    const h = q.r, lift = q.trayLift;
    G.tray.visible = lift > .03 || q.trayEdge > .03;
    G.tray.position.set(h.x + .4 * (1 - q.trayEdge), h.y + 1 * (1 - q.trayEdge) + .2, h.z + q.trayEdge * .2);
    G.tray.rotation.set(Math.sin(t * 1.9) * .03 * (1 - q.trayEdge), q.trayEdge * PI / 2, q.trayEdge * PI / 2 + Math.sin(t * 2.3) * .035 * (1 - q.trayEdge));
    G.tray.scale.setScalar(Math.max(.01, Math.max(lift, q.trayEdge)) * (1 - q.trayEdge * .28));
    G.china.visible = q.trayEdge < .35;
    // ants
    for (let i = 0; i < 16; i++) {
      const front = i % 3 !== 0, u = rnd(i, 3), w = L.clock * (.35 + u * .3) + i * 2.4;
      const x = (i < 8 ? -1 : 1) * (2.6 + u * 3) + Math.sin(w) * 1.1, y = 1.4 + rnd(i, 5) * 4.8 + Math.sin(w * .7) * .8;
      const flee = S.open > 0 ? S.open : 0;
      if (i < 3) G.ants.set(i, -5.8 + i * 5.6 + Math.sin(w) * .8, 7.55 - (i === 1 ? -.7 : 0), .4, Math.cos(w) * 2, 0, 0, .75);
      else G.ants.set(i, x * (1 + flee * .1), y, front ? 3.0 + (Math.abs(x) < 3 ? .35 : 0) : -3.1, front ? 0 : PI, 0, Math.cos(w) * 1.4, .72);
    }
    G.ants.done();
  }
  // the napkin: a chain of cloth from his hand, draped, shaken or cracked out along a lane
  function drawNapkin(list, t) {
    const q = G.cur, key = KEYS[S.move];
    const snap = (key === 'napkin' || key === 'manners' || key === 'scraper+napkin') && !S.trans ? list.find(s => s.fx === 'hw-snap') : null;
    const side = snap?.from === 1 ? q.r : q.l;
    let out = 0;
    if (snap) out = ramp(t, snap.hit - .12, snap.hit) * (1 - ramp(t, snap.hit + .15, snap.hit + .55));
    let px = side.x + .2, py = side.y + .9, pz = side.z + .5;
    for (let i = 0; i < 10; i++) {
      const u = (i + 1) / 10, sway = Math.sin(L.clock * (S.trans || L.intro ? 9 : 2.2) - i * .7) * (.08 + u * .2);
      // hanging: over the wrist and down
      let x = side.x + .2 + sway, y = side.y + .9 - Math.max(0, i - 1) * .55, z = side.z + 1.7 + Math.min(i, 2) * .2;
      if (out > 0 && snap) {
        const [ox, oz] = [snap.x, snap.z], d = Math.min(snap.len - 3, 24) * u, tx = ox + Math.sin(snap.dir) * d, tz = oz + Math.cos(snap.dir) * d;
        const ty = .5 + Math.sin(u * PI) * 1.6 * (1 - out) + Math.sin(u * 14 - L.clock * 30) * .3 * (1 - out);
        x = lerp(x, tx, out); y = lerp(y, ty, out); z = lerp(z, tz, out);
      }
      y = Math.max(y, .25);
      v1.set(x - px, y - py, z - pz);
      const len = v1.length() || .01, width = lerp(3 - u * .7, snap ? snap.width * .85 : 2.2, out);
      dummy.position.set(px, py, pz); dummy.lookAt(x, y, z); dummy.scale.set(width, 1, len * 1.04); dummy.updateMatrix();
      for (const im of G.napkin.list) im.setMatrixAt(i, dummy.matrix);
      px = x; py = y; pz = z;
    }
    G.napkin.done();
  }

  /* ---------- the dish, its gold ring, and the waiters ---------- */
  function drawProps(dt) {
    const t = L.clock, live = S.ball && !L.gone && !S.trans && !L.intro;
    G.dish.visible = G.halo.visible = !!live && !(S.ball === 3 && S.bt > SMASH - .02);
    G.spot.visible = !!live && S.ball === 1;
    if (live) {
      const [x, y, z] = ballAt();
      G.dish.position.set(x, y, z); G.dish.rotation.set(Math.sin(t * 14) * (S.ball === 1 && S.bt > flight() ? .12 : .4), t * (S.ball === 1 ? 4 : 11), 0);    // gold side up
      // god sized at his end of the table, goblin sized at yours
      const size = S.ball === 1 ? lerp(3, 1.35, ramp(S.bt, 0, flight())) : S.ball === 2 ? lerp(1.35, 3, ramp(S.bt, 0, BACK)) : lerp(1.8, 4.6, ramp(S.bt, 0, SMASH * .7));
      G.dish.scale.setScalar(size);
      G.halo.position.set(x, y, z); G.halo.rotation.set(0, 0, t * 6); G.halo.scale.setScalar(size * (1.08 + Math.sin(t * 16) * .08)); G.halo.visible = G.dish.visible && (hittable(.1) || S.ball !== 1);
      if (Math.random() < dt * 34) ctx.emit?.(x, y, z, ['#ffe14d', '#ffffff'], { n: 1, speed: .6, up: .4, g: 0, life: .35, size: .2 + S.rally * .04 });
      if (S.ball === 1) {
        const fy = floorAt(S.tx, S.tz), F = flight(), left = clamp((F - S.bt) / F, 0, 1), now = hittable(.1);
        G.spot.position.set(S.tx, fy, S.tz);
        G.spotClock.scale.setScalar(1.5 + left * 3.2); G.spotClock.visible = !now;
        G.spotFill.scale.setScalar(now ? 1.5 : 1.5 * (1 - left)); G.spotFill.material.color.set(now ? '#5cff8a' : '#ffc83d'); G.spotRing.material.color.set(now ? '#ffffff' : '#ffc83d');
        G.spotRing.scale.setScalar(1.5 * (now ? 1.08 + Math.sin(t * 20) * .06 : 1));
        G.spotArrow.position.y = 2.8 + Math.abs(Math.sin(t * 6)) * .5; G.spotArrow.rotation.y = Math.sin(t * 3) * .5;
      }
    }
    // the waiters
    for (let j = 0; j < 3; j++) {
      const c = !L.gone && !L.intro && !S.trans && S.phase < 3 ? clearer(j) : null, down = c && knocked(c);
      const gone = c && calm();
      const key = c ? c.wave + 1 : 0;
      if (c && down && L.downSeen[j] !== key) {
        L.downSeen[j] = key;
        if (L.stood[j] === key) { float(c.x, c.y + 2.2, c.z, 'BOWLED OVER!', '#ffffff'); ctx.emit?.(c.x, c.y + .8, c.z, [PALE, APRON, '#ffffff'], { n: 24, speed: 6, up: 6 }); tone(900, 200, .15, 'square', .1); }
      }
      if (!c || down || gone) { G.draggers.hide(j); G.draggerTrays.hide(j); continue; }
      L.stood[j] = key;
      const next = clearer(j, S.pt + .1), face = next ? Math.atan2(next.x - c.x, next.z - c.z) : 0;
      const pop = Math.min(1, c.k * 12, (1 - c.k) * 12), bob = Math.abs(Math.sin(t * 9 + j)) * .14;
      G.draggers.set(j, c.x, c.y + bob, c.z, face, .12, Math.sin(t * 9 + j) * .1, 1.2 * pop);
      G.draggerTrays.set(j, c.x + Math.sin(face) * .5, c.y + .95 * pop + bob, c.z + Math.cos(face) * .5, face, 0, Math.sin(t * 7 + j) * .12, pop);
    }
    G.draggers.done(); G.draggerTrays.done();
  }

  /* ---------- the attacks' tools and the floor telegraph ---------- */
  function drawAttacks(list, t, dt) {
    const key = KEYS[S.move], live = S.move && !S.trans && !L.gone;
    // sweeping edges
    let used = 0;
    if (live) for (const q of list) {
      if (!isFront(q) || t < q.on || t > q.hit + 30 / q.speed) continue;
      const drop = 1 - ramp(t, q.on, q.on + .45);
      if (q.kind === 'frontX') {
        const x = q.dir * (-15 + q.speed * Math.max(0, t - q.hit));
        for (let k = 0; k < 26 && used < 26; k++) { const z = -11.5 + k * 1.05; if (Math.hypot(x, z - CZ) > 15.6) continue; G.blade.set(used++, x, floorAt(x, z) + drop * 5 + .05, z, 0, 0, 0, 1); }
      } else {
        const z = -14 + q.speed * Math.max(0, t - q.hit);
        for (let k = 0; k < 26 && used < 26; k++) { const x = -13.2 + k * 1.056; if (Math.abs(x - q.gx) < q.gw / 2 + .1 || Math.hypot(x, z - CZ) > 15.6) continue; G.blade.set(used++, x, floorAt(x, z) + drop * 5 + .05, z, PI / 2, 0, 0, 1); }
      }
      if (t > q.hit && Math.random() < dt * 40) { const x = q.kind === 'frontX' ? q.dir * (-15 + q.speed * (t - q.hit)) : rand(-12, 12), z = q.kind === 'frontX' ? rand(-9, 13) : -14 + q.speed * (t - q.hit); ctx.emit?.(x, floorAt(x, z) + .4, z, ['#ffffff', SILVER], { n: 3, speed: 3, up: 3, size: .2 }); }
    }
    for (let i = used; i < 26; i++) G.blade.hide(i);
    G.blade.done();
    // cloches tip up at the far end and roll
    let lid = 0;
    if (live) for (const q of list) {
      if (q.fx !== 'hw-cloche' || lid > 3 || t < q.on - .25 || t > q.hit + .7) continue;
      const tip = ramp(t, q.on - .2, q.on + .3), d = t < q.hit - .1 ? 0 : (t - q.hit + .1) * 46;
      const z = q.z + Math.min(q.len, d), y = floorAt(q.x, z);
      G.lids.set(lid++, q.x, y + 1.4 * tip + .2, z, 0, PI / 2 - (1 - tip) * PI / 2 + (d ? d * .75 : Math.sin(t * 16) * .1), 0, .96);
    }
    for (let i = lid; i < 4; i++) G.lids.hide(i);
    G.lids.done();
    // waiters rush their rows
    const side = !S.trans && !L.gone ? sideNow(S.pt) : null;
    let r = 0;
    if (side && S.pt >= side.on && S.pt < side.hit + .55) for (const q of side.rows) {
      const dir = q.from, wait = S.pt < side.hit - .12, u = (S.pt - side.hit + .12) * 46;
      for (let k = 0; k < 4 && r < 8; k++) {
        const x = wait ? -dir * (13.4 + k * .9) : -dir * 13.4 + dir * (u - k * 2.2), zz = q.z + (k % 2 - .5) * .9;
        if (Math.abs(x) > 15.5) { G.rushers.hide(r++); continue; }
        G.rushers.set(r++, x, floorAt(x, zz) + (wait ? 0 : Math.abs(Math.sin(u + k)) * .3), zz, dir * PI / 2, wait ? ramp(S.pt, side.on, side.on + .4) * .7 : .25, 0, 1.15);
      }
    }
    for (let i = r; i < 8; i++) G.rushers.hide(i);
    G.rushers.done();
    // frost down the cone
    const frost = live && key === 'stare' ? list[0] : null;
    for (let i = 0; i < 14; i++) {
      const q = frost ? list[(Math.floor(i / 7) * 3) % list.length] : null;
      if (!q || t < q.hit - .1 || t > q.hit + .6) { G.frost.hide(i); continue; }
      const d = 3 + (i % 7) * 3.6, wob = (rnd(i, 7) - .5) * (1 + d * .12), x = Math.sin(q.dir) * d + Math.cos(q.dir) * wob, z = -13 + Math.cos(q.dir) * d - Math.sin(q.dir) * wob;
      G.frost.set(i, x, floorAt(x, z) + .15, z, i, 0, 0, (1 - ramp(t, q.hit + .2, q.hit + .6)) * (.8 + rnd(i) * .8) * ramp(t, q.hit - .1 + (i % 7) * .015, q.hit + (i % 7) * .015));
      if (t < q.hit + .2 && Math.random() < dt * 10) ctx.emit?.(x, floorAt(x, z) + .6, z, ['#ffffff', FROST], { n: 3, speed: 2, up: 2, g: 1, life: .6, size: .2 });
    }
    G.frost.done();
    drawStools(list, t);
    drawTiles(list, t, side);
  }
  function drawStools(list, t) {
    const q = KEYS[S.move] === 'orders' && !S.trans && !L.gone ? list[0] : null;
    const k = q ? ramp(t, q.on, q.on + .25) * (1 - ramp(t, q.hit + .25, q.hit + .6)) : 0;
    STOOLS.forEach(([x, z], i) => {
      if (k <= .01) { G.stools.hide(i); G.stoolGlow.hide(i); return; }
      const y = floorAt(x, z);
      G.stools.set(i, x, y - (1 - k) * 2, z, 0, 0, 0, 1.05); G.stoolGlow.set(i, x, y + .14, z, L.clock, 0, 0, k);
    });
    G.stools.done(); G.stoolGlow.done();
    L.dim = q ? k : Math.max(0, L.dim - .05);
  }
  function drawTiles(list, t, side) {
    const shows = [];
    if (S.move && !S.trans && !L.gone) for (const q of list) {
      if (t < q.on) continue;
      if (isFront(q)) { if (t < q.hit + 30 / q.speed) shows.push(q); }
      else if (t < q.hit + .18 && !marked(q)) shows.push(q);
    }
    if (side && S.phase === 2 && !S.trans && S.pt >= side.on && S.pt < side.hit + .18) for (const q of side.rows) shows.push({ ...q, hit: q.hit, on: q.on, side: true });
    const wobble = S.phase === 2 && S.ramps % 1 > 0 ? rampsOf(Math.floor(S.ramps)) : null;
    G.tiles.visible = shows.length > 0 || !!wobble;
    if (!G.tiles.visible) return;
    const blink = Math.sin(L.clock * 26) > 0;
    for (let i = 0; i < G.tileSpots.length; i++) {
      const [x, z] = G.tileSpots[i];
      let red = 0, green = 0, amber = 0, cold = 0;
      for (const q of shows) {
        const T = q.side ? S.pt : t;
        if (q.kind === 'frontX') {
          if (T < q.hit) { const run = mod(x * q.dir - T * 13, 5); red = Math.max(red, run < 1.3 ? .16 + .24 * ramp(T, q.on, q.hit) : .03); if (-x * q.dir > 11) red = Math.max(red, blink ? .85 : .5); }
          else { const front = q.dir * (-15 + q.speed * (T - q.hit)), d = (x - front) * q.dir; if (d > -.6 && d < 3) red = Math.max(red, d < .9 ? .95 : .35); }
        } else if (q.kind === 'frontZ') {
          const gap = Math.abs(x - q.gx) < q.gw / 2 - .2, front = T < q.hit ? -14 : -14 + q.speed * (T - q.hit);
          if (z < front - .5) continue;
          if (gap) green = Math.max(green, mod(z - T * 7, 4) < 1.2 ? .65 : .3);
          else if (T < q.hit) red = Math.max(red, mod(z - T * 10, 5) < 1.3 ? .16 + .22 * ramp(T, q.on, q.hit) : .03);
          else if (z - front < 3) red = Math.max(red, z - front < .9 ? .95 : .35);
        } else if (q.kind === 'stools') {
          if (covers(q, x, z, T)) red = Math.max(red, .14 + .3 * ramp(T, q.on, q.hit) + (T > q.hit - .45 && blink ? .2 : 0)); else green = Math.max(green, .5);
        } else if (q.kind === 'half') {
          if (covers(q, x, z, T, floorAt(x, z))) { const f = .25 + .5 * ramp(T, q.on, q.hit) + (T > q.hit - .5 && blink ? .2 : 0); amber = Math.max(amber, f); }
        } else if (covers(q, x, z, T)) {
          const prog = clamp((T - q.on) / (q.hit - q.on), 0, 1), f = .22 + .45 * prog + (prog > .75 && blink ? .2 : 0);
          if (q.fx === 'hw-frost') cold = Math.max(cold, f); else if (q.fx === 'hw-rush') amber = Math.max(amber, f); else red = Math.max(red, f);
        }
      }
      if (wobble) for (const p of wobble) { const u = x * Math.sin(p.a) + (z - CZ) * Math.cos(p.a), v = x * Math.cos(p.a) - (z - CZ) * Math.sin(p.a); if (Math.abs(v) < RAMP_W && u > p.top && u < p.foot) amber = Math.max(amber, blink ? .5 : .2); }
      const any = red || green || amber || cold;
      if (any) colorTmp.setRGB(Math.min(1, red + amber + cold * .15), Math.min(1, red * .14 + green + amber * .55 + cold * .75), Math.min(1, red * .08 + green * .4 + cold));
      else colorTmp.setRGB(0, 0, 0);
      dummy.position.set(x, floorAt(x, z) + .09, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(any ? 1 : .001); dummy.updateMatrix();
      G.tiles.setMatrixAt(i, dummy.matrix); G.tiles.setColorAt(i, colorTmp);
    }
    G.tiles.instanceMatrix.needsUpdate = true; G.tiles.instanceColor.needsUpdate = true;
  }

  /* ---------- the tower and the tables ---------- */
  function drawArena(dt) {
    const t = L.clock, up_ = rise();
    const clearT = S.phase === 3 && S.trans > 0 ? TRANS - S.trans : -1;
    G.tower.visible = up_ > .01; G.tower.scale.y = Math.max(.001, up_);
    // the chairs fly in to build it, and fly apart when he knocks it down
    const gather = S.phase === 2 ? (S.trans > 0 ? ramp(TRANS - S.trans, .35, 2.7) : 1) : 0, scatter = clearT >= 0 ? ramp(clearT, .45, 1.9) : 0;
    const showStack = (S.phase === 2 && gather > 0) || (clearT >= 0 && scatter < 1);
    G.stack.visible = showStack;
    if (showStack) {
      const shud = KEYS[S.move] === 'restack' && !S.trans ? strikes()[0] : null;
      G.stackSpots.forEach(([r, y, a, i]) => {
        let x = Math.sin(a) * r, z = CZ + Math.cos(a) * r, yy = y, ry = a, rz = (rnd(i, 2) - .5) * .25, rx = (rnd(i, 3) - .5) * .18, s = 1.08;
        if (S.phase === 2) {
          const k = ramp(gather, rnd(i, 4) * .4, .6 + rnd(i, 4) * .4), from = 17 + rnd(i, 5) * 9, fa = a + 2.6;
          x = lerp(Math.sin(fa) * from, x, k); z = lerp(CZ + Math.cos(fa) * from, z, k); yy = lerp(-.3, yy, k) + Math.sin(k * PI) * (7 + rnd(i, 6) * 5); rx += (1 - k) * 7; rz += (1 - k) * 4;
          if (shud && x * shud.step > 0 && Math.abs(r - (shud.level > 4 ? 5 : 9)) < .2) {
            const sh = S.t < shud.hit ? Math.sin(t * 40 + i) * .09 * ramp(S.t, 0, .5) : 0, tip = ramp(S.t, shud.hit - .1, shud.hit + .12) * (1 - ramp(S.t, shud.hit + .3, shud.hit + .7));
            x *= 1 + tip * .14 + sh * .1; yy += sh - tip * .7; rz += tip * shud.step * .9 + sh;
          }
        } else {
          const k = scatter, out = 1 + k * (1.4 + rnd(i, 7));
          x *= out; z = CZ + (z - CZ) * out; yy = yy + Math.sin(k * PI) * (4 + rnd(i, 8) * 6) - k * k * 3; rx += k * 8; rz += k * 5; s *= 1 - ramp(k, .75, 1);
        }
        G.stack.set(i, x, yy, z, ry, rx, rz, s);
      });
      G.stack.done();
    }
    // ramps
    const ramps = rampsOf(Math.floor(S.ramps)), wob = S.ramps % 1;
    G.rampMeshes.forEach((m, i) => {
      const p = ramps[i];
      m.g.visible = up_ > .5;
      if (!m.g.visible) return;
      const mid = (p.top + p.foot) / 2, slide = up_;
      m.g.position.set(Math.sin(p.a) * mid, (p.lo + p.hi) / 2 * slide + (wob ? Math.sin(t * 30 + i * 2) * .16 : 0), CZ + Math.cos(p.a) * mid);
      m.g.rotation.set(0, p.a, wob ? Math.sin(t * 23 + i) * .08 : 0);
    });
    if (L.rampSeen !== Math.floor(S.ramps)) {
      if (L.rampSeen !== undefined && S.phase === 2 && !S.trans) { tone(200, 600, .25, 'square', .12); for (const p of ramps) { const mid = (p.top + p.foot) / 2; ctx.emit?.(Math.sin(p.a) * mid, p.hi, CZ + Math.cos(p.a) * mid, ['#c89058', '#ffd86a'], { n: 14, speed: 4, up: 4 }); } }
      L.rampSeen = Math.floor(S.ramps);
    }
    // the mile of tables, sliding in under everything
    const chase = S.phase >= 3 && (clearT < 0 || clearT > 1.7);
    const slideIn = clearT >= 0 ? (1 - ramp(clearT, 1.7, 2.8)) : 0;
    G.chase.visible = chase; G.field.visible = !chase || slideIn > 0; G.strewn.visible = !chase;
    if (!chase) return;
    G.chase.position.z = -slideIn * 40; G.chase.position.y = .012;
    const sc = S.scroll;
    for (let k = 0; k < NSEG; k++) {
      const g = gapZ(k, sc);
      G.tables.set(k, 0, 0, g + GAP / 2); G.pits.set(k, 0, .012, g); G.lands.set(k, 0, 0, g);
      const laid = S.phase === 4 ? ramp(L.p4 ?? 0, .1 + k * .1, .7 + k * .1) : 0;
      if (laid > 0) G.bridges.set(k, 0, .02 - (1 - laid) * 2, g); else G.bridges.hide(k);
    }
    for (let j = 0; j < NOB; j++) {
      const o = obstacle(j, sc), set = o.kind ? G.boats : G.sticks, i = j >> 1, hop = inGap(o.z, sc, .9) ? .5 : 0;
      if (S.phase === 4 || L.gone || (S.trans > 0)) set.hide(i);
      else set.set(i, o.x, hop, o.z, o.kind ? Math.sin(j) * .5 : j, L.sf > 0 ? Math.sin(t * 11 + j) * .05 : 0, L.sf > 0 ? Math.sin(t * 13 + j) * .06 : 0, 1);
      if (L.sf > 0 && o.z > -12 && o.z < 12 && Math.random() < dt * 10) ctx.emit?.(o.x, .15, o.z - 1.1, ['#cfd8ea', '#8a8fa8'], { n: 2, speed: 1.4, up: 1.2, g: 3, life: .4, size: .18 });
    }
    for (let k = 0; k < 13; k++) G.catchers.set(k, (k - 6) * 2.15, 0, CATCH + 1.5 + Math.abs(k - 6) * -.14 + (L.sf > 0 ? Math.sin(t * 7 + k) * .1 : 0), PI, .22 + Math.sin(t * 3 + k) * .12, 0, 1.2);
    G.tables.done(); G.pits.done(); G.bridges.done(); G.lands.done(); G.sticks.done(); G.boats.done(); G.catchers.done();
  }

  /* ---------- what can be hit ---------- */
  function setWeak(b) {
    const tg = b.target, live = !b.dead && b.intro <= 0, open = live && ((S.win > 0 && S.open >= .99) || S.phase === 4);
    if (!open && live && !S.trans && hittable(ctx.isHost() ? GRACE : .1)) {   // the dish itself is what gets hit
      tg.visible = true; tg.x = S.tx; tg.y = floorAt(S.tx, S.tz); tg.z = S.tz; tg.r = BALL_R; tg.height = 1.8;
      G.mark.visible = false; L.weakOn = false; flashKey(false);
      return;
    }
    if (!open) {
      tg.visible = false; tg.x = 0; tg.y = -60; tg.z = BZ; tg.r = .1; G.mark.visible = false; L.weakOn = false; flashKey(false);
      return;
    }
    const [x, z, y] = kneelAt();
    tg.visible = true; tg.x = x; tg.y = y; tg.z = z; tg.r = 2.2; tg.height = 3;
    if (!L.weakOn) {
      L.weakOn = true; tone(880, 1320, .12, 'triangle', .12); tone(1175, 1760, .14, 'triangle', .12, .1);
      float(x, y + 7.5, z, 'HIT THE KEYSTONE!', '#ffe14d');
      if (once('hit')) say('Nib', 'His forehead is on the floor! BONK THE KEYSTONE!', '#7dff8a');
    }
    G.mark.visible = true; G.mark.position.set(x, y, z);
    if (tg.flashT > (L.flashT ?? 0) + .02) { L.flashEnd = L.clock + .09; ctx.emit?.(x, y + 1.6, z, ['#ffe14d', '#ffffff', FROST], { n: 12, speed: 6, up: 5, size: .2 }); }
    L.flashT = tg.flashT;
    const hurt = L.clock < (L.flashEnd ?? 0);
    G.markArrow.position.y = 6.6 + Math.abs(Math.sin(L.clock * 5)) * .7; G.markArrow.rotation.y = Math.sin(L.clock * 2) * .5; G.markArrow.scale.setScalar(hurt ? 1.3 : 1);
    G.markRing.scale.setScalar(2.2 * (hurt ? 1.16 : 1 + Math.sin(L.clock * 7) * .06)); G.markFill.scale.setScalar(2.2);
    if (S.win > 0 && S.win < 2) G.markRing.visible = Math.sin(L.clock * 18) > -.4; else G.markRing.visible = true;
    flashKey(hurt);
  }
  function flashKey(on) {
    if (on === L.flashing) return;
    L.flashing = on;
    G.key.traverse(o => { if (o.isMesh) { o.userData.base ??= o.material; o.material = on ? G.flashMat : o.userData.base; } });
  }

  /* ---------- words, banners and noises at each turn of the fight (every device) ---------- */
  function cues(b, dt) {
    if (S.phase !== L.phaseSeen) {
      L.phaseSeen = S.phase; L.transCue = 0; L.tick = {};
      if (S.phase === 2) { ctx.banner?.('THE CHAIR TOWER', 'Higher serves. Longer rally', '#e8a23a'); say('Nib', 'He is stacking EVERY chair. Keep sending it back!', '#7dff8a'); tone(60, 240, 1.4, 'sawtooth', .22); }
      if (S.phase === 3) { ctx.banner?.('THE GREAT CLEARING', 'Run north. Rally on the move', '#cfd8ea'); say('Digger Mags', 'He is clearing the whole table! Run AND serve it back!', '#ffc83d'); tone(300, 60, 1.6, 'sawtooth', .22); }
      if (S.phase === 4) { ctx.banner?.('ONE LAST BONK', 'He is worn right out', '#ffc83d'); say('Nib', 'He cannot get up. One more bonk. Gently.', '#7dff8a'); thud(0, 0, -3, .9); }
    }
    if (S.trans > 0) {
      const t = TRANS - S.trans, hit = at => L.transCue < at && t >= at;
      if (S.phase === 2) {
        if (hit(.45)) tone(100, 500, 1.6, 'sawtooth', .16);
        if (hit(.8) || hit(1.5) || hit(2.2)) { ctx.shake?.(.5); tone(140, 60, .3, 'square', .16); for (const s of [-1, 1]) ctx.emit?.(s * 9, .4, CZ + rand(-6, 8), [...WARM.slice(0, 3)], { n: 24, speed: 6, up: 8, size: .3 }); }
        if (hit(2.85)) { thud(0, 5, CZ + 4, .9); ctx.flash?.('#ffffff'); }
      } else if (S.phase === 3) {
        if (hit(.55)) { ctx.shake?.(1.2); ctx.flash?.('#ffffff'); tone(90, 30, 1, 'sawtooth', .28); for (let k = 0; k < 18; k++) ctx.emit?.(rand(-9, 9), rand(1, 5), CZ + rand(-9, 9), WARM, { n: 8, speed: 10, up: 9, size: .42 }); }
        if (hit(1.75)) { thud(0, 0, CZ, .8); tone(60, 30, 1.4, 'square', .16); }
      }
      L.transCue = t;
    }
    // the rally, heard and felt: every device works it out from the ball's own numbers
    const was = L.ballSeen, turn = S.ball + ':' + S.serve + ':' + S.rally;
    if (turn !== L.turnSeen) {
      L.turnSeen = turn; L.ringing = false;
      const [hx, hy, hz] = HAND[sideOfHim()];
      if (S.ball === 1) {                           // he hits it
        thud(S.rally ? hx : hx * .8, 0, -11, .25); tone(220 + S.rally * 90, 520 + S.rally * 120, .14, 'square', .16);
        ctx.emit?.(hx, hy, hz, ['#ffffff', SILVER, '#ffe14d'], { n: 18, speed: 6, up: 3 });
        float(hx * .6, hy + 1.5, hz, S.rally ? 'CLANG!' : 'SERVICE!', '#ffffff');
        if (once('serve')) say('Nib', 'He is SERVING! BONK it back at him!', '#7dff8a');
      } else if (S.ball === 2 || S.ball === 3) {    // somebody sent it back
        tone(500 + S.rally * 140, 900 + S.rally * 200, .12, 'triangle', .18); ctx.shake?.(.2 + S.rally * .06);
        float(S.tx, floorAt(S.tx, S.tz) + 2.4, S.tz, S.ball === 3 ? 'SMASH!' : `RALLY ${S.rally}!`, '#ffe14d');
        ctx.emit?.(S.tx, floorAt(S.tx, S.tz) + .9, S.tz, ['#ffffff', '#ffe14d', GOLD], { n: 26, speed: 8, up: 4 });
        ctx.ring?.(S.tx, floorAt(S.tx, S.tz) + .2, S.tz, '#ffe14d', 2.6, .3);
        if (S.ball === 3) say('Digger Mags', 'He cannot keep up!', '#ffc83d');
      }
    }
    if (S.ball === 1 && !L.ringing && hittable()) { L.ringing = true; tone(1320, 1760, .1, 'triangle', .12); }
    if (was === 1 && !S.ball && !S.down && !b.dead && !S.trans && S.phase < 4 && L.btSeen > L.hangEnd - .2) {       // nobody got it: it bursts
      const y = floorAt(L.tx, L.tz);
      thud(L.tx, y, L.tz, .5); float(L.tx, y + 2.2, L.tz, 'SPLAT!', '#ff8a5a'); ctx.emit?.(L.tx, y + .4, L.tz, [GOLD, '#b06030', '#fff6c8'], { n: 44, speed: 8, up: 6, size: .32 }); ctx.ring?.(L.tx, y + .1, L.tz, '#ff8a3a', 2.4, .4);
      if (Math.hypot(ctx.me.x - L.tx, ctx.me.z - L.tz) < 2.2 && Math.abs(ctx.me.y - y) < 1.4) hurtLocal('M', 'splat', (ctx.me.x - L.tx) / 2, (ctx.me.z - L.tz) / 2, 7);
      if (once('splat')) say('Nib', 'Do not let it land! Meet it on the gold ring!', '#7dff8a');
    }
    if (was === 3 && S.down) {                       // right on the nose
      thud(0, 8, -11, 1); ctx.flash?.('#ffffff'); tone(120, 40, .8, 'sawtooth', .24);
      float(0, 13, -9, 'OOF!', '#ffffff'); ctx.emit?.(0, 12, -11, ['#ffe14d', GOLD, '#fff6c8', '#b06030'], { n: 90, speed: 11, up: 6, size: .45 });
      if (once('flat')) say('Nib', 'Right on the nose! Down he comes!', '#7dff8a');
    }
    L.ballSeen = S.ball; L.btSeen = S.bt; L.tx = S.tx; L.tz = S.tz; L.hangEnd = flight() + HANG;
    if (L.wasWin && !(S.win > 0) && S.phase < 4 && !b.dead) { tone(70, 160, .9, 'sawtooth', .22); ctx.shake?.(.6); ctx.ring?.(0, .1, -10, SILVER, 9, .6); }
    L.wasWin = S.win > 0;
    // the moves' own noises
    if (S.move && !S.trans) {
      const key = KEYS[S.move], list = strikes(), prev = L.cueT;
      if (L.cueSeq !== S.seq) { L.cueSeq = S.seq; L.cueT = -1; if (key === 'orders') { ctx.callout?.('LAST ORDERS!'); tone(1600, 1600, .12, 'square', .18); tone(1600, 1600, .12, 'square', .18, .16); if (once('orders')) say('Nib', 'Last orders! Stand ON a lit chair!', '#7dff8a'); } }
      for (const q of list) {
        if (L.cueT < q.on && S.t >= q.on) tone(150, 320, .25, 'triangle', .08);
        if (L.cueT < q.hit && S.t >= q.hit) {
          if (q.kind === 'ring') { thud(q.x, floorAt(q.x, q.z), q.z, .8); ctx.ring?.(q.x, .1, q.z, '#9fc8ff', q.r, .45); }
          else if (q.kind === 'frontX' || q.kind === 'frontZ') tone(900, 120, 1.1, 'sawtooth', .13);
          else if (q.kind === 'stools') { thud(0, 0, -6, 1); ctx.flash?.('#ffffff'); }
          else if (q.kind === 'half') { ctx.shake?.(.6); tone(200, 60, .4, 'square', .18); }
        }
      }
      if (key === 'orders' && L.cueT < .55 && S.t >= .55) thud(0, 8, -10, .7);
      L.cueT = S.t;
    }
    // swinging at him while he is up does nothing
    if (L.swings.length && !(S.win > 0 && S.open >= .99) && !S.ball && S.phase < 4 && !b.dead && L.clock > (L.clang ?? 0)) {
      const s = L.swings.find(s => s.z < -6.5 && Math.cos(s.face ?? 0) < -.3);
      if (s) { L.clang = L.clock + 1; float(s.x, (s.y ?? 0) + 2.6, s.z - 1.5, 'CLANG', '#cfd8ea'); tone(1800, 900, .08, 'square', .1); }
    }
  }

  /* ---------- the entrance's crags and the goodbye ---------- */
  function drawCrags(k) {
    const show = k >= 0 && k < .62;
    G.crags.visible = show;
    if (!show) return;
    for (let i = 0; i < 34; i++) {
      const a = rnd(i, 11) * TAU, u = rnd(i, 12), x = Math.sin(a) * (2 + u * 9), y = 1 + (1 - u) * 11 * (.6 + rnd(i, 13) * .5), z = -18 + Math.cos(a) * (2 + u * 4);
      const f = clamp((k - .25 - rnd(i, 14) * .08) / .3, 0, 1);
      G.crags.set(i, x * (1 + f * .9), y * (1 - f * f) - f * f * 3, z + f * (z > -18 ? 2 : -3), a + f * 3, f * 4, f * 2, (1.2 + rnd(i, 15) * .7) * (1 - ramp(f, .7, 1)));
    }
    G.crags.done();
  }
  function deathScene(b, dt) {
    const d = b.dead, broke = d > 3.65;
    G.throne.visible = d > .7 && !broke;
    if (G.throne.visible) { const k = ramp(d, .7, 1.4); G.throne.position.set(0, -.3 - (1 - k) * 16, -23.5); G.throne.rotation.z = Math.sin(d * 44) * .018 * ramp(d, 3.05, 3.6); G.throne.scale.y = 1 - ramp(d, 3.45, 3.65) * .06; }
    for (const o of [G.torso, G.skirt, G.head, G.neck, G.tray, ...G.legs.map(l => l.leg), ...G.arms.flatMap(a => [a.upper, a.fore, a.elbow, a.hand])]) o.visible = !broke;
    G.napkin.visible = !broke; G.ants.visible = !broke && d < 2.5;
    G.skirt.visible = G.bibs.visible = d < 2.9 && !broke;
    // the apron comes loose and sails away
    G.flyApron.visible = d > 2.9;
    if (G.flyApron.visible) { const u = d - 2.9; G.flyApron.position.set(u * u * 3 + Math.sin(u * 3) * 1.2, 7 + u * 4.6, -17); G.flyApron.rotation.set(Math.sin(u * 2.6) * .25, Math.sin(u * 2.1) * .45, -u * .22 + Math.sin(u * 3.4) * .18); G.flyApron.scale.setScalar(.9 * (1 - ramp(u, 1.7, 2.5))); }
    for (let i = 0; i < 70; i++) {
      if (!broke) { G.rubble.hide(i); continue; }
      const u = d - 3.65, x0 = (rnd(i, 21) - .5) * 13, y0 = 1 + rnd(i, 22) * 14, z0 = -21 + (rnd(i, 23) - .5) * 7;
      const fall = Math.max(.4 + rnd(i, 24) * 1.6, y0 - 15 * u * u);
      G.rubble.set(i, x0 * (1 + Math.min(u, .8) * .7), fall, z0 + Math.min(u, .9) * (rnd(i, 25) * 5), i + Math.min(u, .9) * 3, Math.min(u, 1) * rnd(i, 26) * 3, 0, .8 + rnd(i, 27) * 1.4);
    }
    for (let i = 0; i < 24; i++) {
      if (!broke) { G.splinters.hide(i); continue; }
      const u = d - 3.65, a = i / 24 * TAU, sp = 4 + rnd(i, 31) * 7;
      G.splinters.set(i, Math.sin(a) * (3 + sp * Math.min(u, 1)), Math.max(.25, 6 + rnd(i, 32) * 9 + 6 * u - 16 * u * u), -23 + Math.cos(a) * (2 + sp * Math.min(u, 1) * .6), a + u * 4, u < .9 ? u * 5 : 0, u < .9 ? u * 3 : 0, 1);
    }
    G.rubble.done(); G.splinters.done();
    G.lad.visible = d > 3.75;
    if (G.lad.visible) { const k = ramp(d, 3.75, 4.15); G.lad.position.set(L.ladX, (1 - k) * 5 + Math.max(0, Math.sin((d - 4.15) * 9)) * .12 * (d > 4.15 ? 1 : 0), L.ladZ); G.lad.scale.setScalar(1.25); G.lad.rotation.y = Math.sin(d * 2) * .12; }
  }
  function deathCues(b, prev, d) {
    const hit = at => prev < at && d >= at;
    if (hit(.02)) { ctx.banner?.('SUPPER IS SERVED', 'Somebody pull him out a chair', '#ffc83d'); ctx.shake?.(.8); tone(300, 60, 1, 'sawtooth', .22); }
    if (hit(.9)) { say('Nib', 'He is looking for a seat. Give him the BIG one!', '#7dff8a'); tone(80, 300, .8, 'triangle', .16); }
    for (const at of [1.2, 1.55]) if (hit(at)) thud(0, 0, -20, .5);
    if (hit(2.55)) { thud(0, 4, -20, 1); }
    if (hit(3.0)) { float(0, 8, -14, 'creak...', '#ffffff'); tone(200, 260, .5, 'sawtooth', .12); }
    if (hit(3.45)) { float(2, 9, -14, 'CRACK', '#ffffff'); tone(1200, 90, .25, 'square', .2); }
    if (hit(3.65)) {
      ctx.flash?.('#ffffff'); ctx.shake?.(1.5); thud(0, 0, -20, 1.2); tone(60, 20, 1.8, 'sawtooth', .34);
      for (let k = 0; k < 8; k++) ctx.emit?.(rand(-7, 7), rand(1, 8), -20 + rand(-3, 4), ['#d8e0ee', '#8a8fa8', '#5a5a68', GOLD], { n: 40, speed: 9, up: 6, g: 4, life: 1.5, size: .55 });
    }
    if (hit(4.2)) { say('Little Stone', 'Morning. ...What is for breakfast?', PALE); tone(520, 780, .18, 'triangle', .16); tone(660, 990, .2, 'triangle', .14, .18); float(L.ladX, 3, L.ladZ, '?', '#ffffff'); }
    if (hit(4.75)) say('Mordax', 'Such a long table. How many chairs can you spare?', '#b06bff');
  }

  /* ================= every frame ================= */
  function frame(b, dt, isHost) {
    if (!G) return;
    L.clock += dt;
    L.swings = ctx.swings?.() ?? [];
    const party = ctx.party();
    for (const q of party) {                        // how fast everyone is moving, and which way they face
      const was = L.pos.get(q.peer);
      if (was && dt > 0) L.raw.set(q.peer, Math.hypot(q.x - was[0], q.z - was[1]) / dt);
      L.pos.set(q.peer, [q.x, q.z]);
    }
    if (isHost && !L.wasHost) { freshHost(); ctx.me.shieldT = Math.max(ctx.me.shieldT ?? 0, 1.2); }
    L.wasHost = isHost;
    const intro = b.intro > 0, dead = b.dead > 0;
    if (dead && !L.gone) {                          // nothing queued survives him
      L.gone = true; S.move = 0; S.t = 0; S.win = 0; S.open = 0; S.down = 0; S.ball = 0; S.rally = 0; S.clear = 0; S.trans = 0; L.deadT = 0; L.dim = 0;
      G.dead = { phase: S.phase };
      const me0 = ctx.me;
      // he wakes up just ahead of this device's goblin and a little to one side, so the last shot holds them both
      L.ladX = clamp(me0.x + (me0.x > 0 ? -1.9 : 1.9), -8, 8); L.ladZ = clamp(me0.z - 3.6, -6, 6);
      const me = ctx.me; if (L.towerY > 0 || S.phase === 2) { me.y = 0; me.vy = 0; L.towerY = 0; }
      if (S.phase === 2) S.phase = 1;               // the tower goes with him: the party is set down on the banquet floor
      L.phaseSeen = S.phase;
    }
    const sfWant = !dead && !intro && S.phase === 3 && !S.trans && !S.open && !S.down && S.ball !== 3 && !(S.win > 0) && !(KEYS[S.move] === 'orders' && S.t < strikes()[0]?.hit) ? 1 : 0;
    L.sf = sfWant ? Math.min(1, L.sf + dt * 1.6) : Math.max(0, L.sf - dt * 5);
    // host decides
    if (!dead && !intro) {
      if (S.ball && !S.trans) S.bt += dt;
      if (isHost) {
        // an engine that does not ask damageIn has already taken the blow: give it back and judge it properly
        if (b.hp < L.hpSeen - .01) { const raw = L.hpSeen - b.hp; b.hp = L.hpSeen; b.hp -= damageIn(b, raw); }
        hostTurn(b, dt, L.swings);
      }
      L.hpSeen = b.hp;
      if (S.trans > 0) S.trans = Math.max(0, S.trans - dt);
      else S.pt += dt;
      if (S.win > 0) S.win = Math.max(0, S.win - dt);
      if (S.phase === 3 && !S.trans) S.scroll += 2.6 * L.sf * dt;
      const prev = L.t ?? 0;
      if (S.move && !S.trans) {
        if (L.seq !== S.seq) { L.seq = S.seq; L.t = -1; }
        S.t += dt;
        judge(L.t, S.t);
        L.t = S.t;
      } else if (S.phase === 2 && !S.trans) judge(1e9, 1e9);
      if (isHost) hostMove(dt);
      localStep(b, dt);
      judgeClearers();
      L.pt = S.pt;
      cues(b, dt);
      b.invuln = S.phase === 4 || (S.win > 0 && S.open >= .99) || (!S.trans && hittable(isHost ? GRACE : .1)) ? 0 : 1;
    } else b.invuln = 0;
    // walking distance for his legs
    L.stride += dt * L.sf * 1.9;

    /* the pose */
    const P = basePose(L.clock), list = S.move ? strikes() : [];
    if (dead) deathPose(P, b.dead);
    else if (intro) {
      const k = clamp((3.4 - b.intro) / 3.4, 0, 1);
      introPose(P, k); G.snap = G.snap || k < .02;
      if (once('in1')) { say('Digger Mags', 'Somebody woke a god without breakfast.', '#ffc83d'); tone(40, 60, 2.2, 'sawtooth', .2); }
      if (k > .25 && once('crag')) { ctx.shake?.(1); tone(60, 30, 1.6, 'sawtooth', .28); for (let i = 0; i < 10; i++) ctx.emit?.(rand(-10, 10), rand(1, 9), rand(-19, -14), ['#a9b0c4', '#62657a', '#ffffff'], { n: 14, speed: 6, up: 5, size: .5 }); }
      if (k > .6 && once('nap')) { tone(1400, 200, .2, 'square', .14); tone(1500, 200, .2, 'square', .14, .2); ctx.shake?.(.35); }
      if (k > .62 && once('in2')) say('Nib', 'And gave him an APRON.', '#7dff8a');
      if (k > .8 && once('bow')) { tone(200, 90, .9, 'triangle', .18); ctx.ring?.(0, .1, -11, SILVER, 9, .7); }
      G.intro = k;
    } else {
      if (L.intro) L.intro = false;
      if (S.phase === 3 && !S.trans && !S.open) walkPose(P, L.clock);
      if (S.trans > 0) transitionPose(P, TRANS - S.trans);
      else if (S.move) movePose(P, list, S.t);
      else rallyPose(P, L.clock);
      if (S.phase === 4) bowPose(P, ramp(L.p4 = (L.p4 ?? 0) + dt, 0, 1.1), L.clock * .4);
      else if (S.open > 0) bowPose(P, ease(S.open), L.clock);
      if (S.win <= 0 && S.open > 0 && !S.down) P.jaw = Math.sin(S.open * PI) * .7;
    }
    if (dead && G.dead?.phase === 4) { const k = 1 - ramp(b.dead, 0, .7); if (k > 0) bowPose(P, k, 0); }
    applyPose(P, dt);
    drawNapkin(list, S.t);
    drawCrags(intro ? clamp((3.4 - b.intro) / 3.4, 0, 1) : -1);
    drawArena(dt);
    drawProps(dt);
    drawAttacks(list, S.t, dt);
    setWeak(b);
    if (dead) { deathCues(b, L.deadT, b.dead); L.deadT = b.dead; deathScene(b, dt); }
    // the hole in him follows this device's goblin
    const me = ctx.me, big = me.formT > 0 || me.giant > 0;
    hero.value.set(me.x, me.y + (big ? 1.2 : .75), me.z, intro || dead || me.dead > 0 ? 0 : big ? 2.4 : 1.7);
    // a white sky, gone dim for last orders
    const stage = stageOf();
    skyTmp.set(SKY).lerp(skyDim, L.dim * .8);
    if (stage.background?.isColor) stage.background.copy(skyTmp);
    stage.fog?.color.copy(skyTmp);
    // embers of cold light drifting off the edge of the world
    if (!dead && Math.random() < dt * 10) { const a = rand(0, TAU), d = rand(15, 24); ctx.emit?.(Math.sin(a) * d, -1, CZ + Math.cos(a) * d, ['#ffffff', '#cfd8ea'], { n: 1, speed: .3, up: 3, g: -.6, life: 2.2, size: .2 }); }
  }
  const SKY = '#dfe5f1', skyTmp = new THREE.Color(), skyDim = new THREE.Color('#2a2740');

  /* ================= the framework hooks ================= */
  function start(b) {
    dispose();
    const stage = stageOf();
    G = { root: new THREE.Group(), own: [], inst: [], boxes: 0, geo: { box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CircleGeometry(1, 48), hoop: new THREE.RingGeometry(.86, 1, 40) }, cur: {}, snap: true, intro: 0 };
    stage.add(G.root);
    const flats = new Map();
    G.flat = color => { if (!flats.has(color)) flats.set(color, own(new THREE.MeshBasicMaterial({ color, map: null }))); return flats.get(color); };
    const clearCopy = (base, Type) => { const mat = new Type({ vertexColors: true, map: kit.atlas }); mat.onBeforeCompile = base.onBeforeCompile; mat.customProgramCacheKey = base.customProgramCacheKey; return holed(mat); };
    G.lit = clearCopy(M.body, THREE.MeshLambertMaterial); G.glow = clearCopy(M.glow, THREE.MeshBasicMaterial);
    G.flashMat = holed(new THREE.MeshBasicMaterial({ color: '#ffe9a0' }));
    G.wallMat = kit.seeThrough(own(new THREE.MeshLambertMaterial({ color: '#4a3428', side: THREE.DoubleSide })), 1.02);
    G.catchMat = own(new THREE.MeshBasicMaterial({ color: '#ff5a4a' }));
    Object.assign(S, { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: NONE, bz: 0, win: 0, allow: 0, open: 0, seed: 1 + (Math.random() * 9000 | 0), pt: 0, serve: 0, ball: 0, rally: 0, bt: 0, tx: 0, tz: 4, down: 0, clear: 0, ramps: 0, scroll: 0 });
    for (const k of Object.keys(L)) delete L[k];
    Object.assign(L, { clock: 0, swings: [], wasHost: false, said: {}, tick: {}, pos: new Map(), raw: new Map(), downSeen: [0, 0, 0], stood: [0, 0, 0], turnSeen: '0:0:0', ballSeen: 0, btSeen: 0, tx: 0, tz: 0, hangEnd: 9, hpSeen: b.hp, ringing: false, px: null, pz: 0, y: 0, towerY: 0, sf: 0, stride: 0, dim: 0, intro: true, gone: false, deadT: 0, dangerUntil: 0, phaseSeen: 1, transCue: 0, cueSeq: -1, cueT: 0, t: 0, seq: -1, pt: 0 });
    buildArena(); buildSky(); buildTower(); buildTables(); buildTitan(); buildProps();
    freshHost(); L.wasHost = ctx.isHost();
    b.x = 0; b.y = 0; b.z = BZ; b.invuln = 0;
    Object.assign(b.target, { visible: false, x: 0, y: -60, z: BZ, r: .1 });
    if (stage.fog) { G.fog = [stage.fog.near, stage.fog.far, stage.fog.color.getHex()]; stage.fog.near = 50; stage.fog.far = 118; }
    if (stage.background?.isColor) G.bg = stage.background.clone();
    const before = stage.onBeforeRender;
    G.before = before;
    stage.onBeforeRender = (renderer, s, camera, target) => { before?.call(stage, renderer, s, camera, target); if (!camera.isPerspectiveCamera) return; L.wide = camera.aspect > 1.7; L.tall = camera.aspect < 1; if (camera.far < 170) { camera.far = 170; camera.updateProjectionMatrix(); } };
    frame(b, 0, ctx.isHost());
  }

  function damageIn(b, dmg) {                       // host: what a blow is really allowed to take
    if (b.dead || b.intro > 0 || S.trans > 0 || !(dmg > 0)) return 0;
    if (S.phase === 4) return b.hp;                 // any blow at all finishes it
    if (!(S.win > 0) || S.open < .99) { if (hittable(GRACE)) L.blow = true; return 0; }     // a blow on the dish sends it back
    const gate = S.phase < 3 ? b.max * (1 - S.phase / 3) : 1;
    let d = clamp(dmg, .0085 * b.max, .04 * b.max);   // three windows fill a course, even with a spoon
    d = Math.max(0, Math.min(d, S.allow * b.max, b.hp - gate));
    if (d > 0 && b.hp - d - gate < .025 * b.max) d = b.hp - gate;    // a last sliver goes with the blow, not into a window of its own
    S.allow = Math.max(0, S.allow - d / b.max);
    if (S.allow <= .001 || b.hp - d <= gate + .5) {
      if (S.win > .5) { const [x, z, y] = kneelAt(); float(x, y + 4, z, 'HE PULLS BACK', '#ffffff'); tone(160, 70, .5, 'sawtooth', .14); }
      S.win = Math.min(S.win, .5);
    }
    L.hpSeen = b.hp - d;                             // the caller takes this much next
    return d;
  }

  const state = () => [S.phase, r2(S.trans), S.move, r2(S.t), S.seq, S.ax, S.az, S.bx, S.bz, r2(S.win), Math.round(S.allow * 1000) / 1000, r2(S.open), S.seed, r2(S.pt), S.serve, S.ball, S.rally, r2(S.bt), S.tx, S.tz, S.down, S.clear, r2(S.ramps), r2(S.scroll)];
  function apply(b, n) {
    if (!Array.isArray(n) || n.length < 24 || !n.every(Number.isFinite)) return;
    const [phase, trans, move, t, seq, ax, az, bx, bz, win, allow, open, seed, pt, serve, ball, rally, bt, tx, tz, down, clear, ramps, scroll] = n;
    const p = clamp(phase | 0, 1, 4);
    if (p !== S.phase) { S.phase = p; S.trans = clamp(trans, 0, TRANS); S.pt = pt; S.scroll = scroll; L.transCue = trans ? Math.max(0, TRANS - trans - .2) : 99; }
    else {
      if (Math.abs(trans - S.trans) > .3) S.trans = clamp(trans, 0, TRANS);
      if (Math.abs(pt - S.pt) > .3) S.pt = pt;
      if (Math.abs(scroll - S.scroll) > .8) S.scroll = scroll; else S.scroll += (scroll - S.scroll) * .1;
    }
    const m = KEYS[move] ? move | 0 : 0;
    if (seq !== S.seq || m !== S.move) {
      // a move that has all but finished here is not restarted by a late packet
      S.move = m; S.t = t; S.seq = seq | 0; L.seq = seq | 0; L.t = t; L.sent = t;
    } else if (Math.abs(t - S.t) > .3) S.t = t;
    if (Math.abs(win - S.win) > .3 || !win) S.win = Math.max(0, win);
    if ((ball | 0) !== S.ball || (serve | 0) !== S.serve || (rally | 0) !== S.rally || Math.abs(bt - S.bt) > .3) S.bt = Math.max(0, bt);
    Object.assign(S, { ax, az, bx, bz, allow: clamp(allow, 0, .12), open: clamp(open, 0, 1), seed: seed | 0, serve: serve | 0, ball: clamp(ball | 0, 0, 3), rally: clamp(rally | 0, 0, 5), tx, tz, down: down ? 1 : 0, clear: Math.max(0, clear), ramps: Math.max(0, ramps) });
  }

  function dispose() {
    if (!G) return;
    const stage = stageOf(), me = ctx.me;
    if (me && (L.towerY > 0 || L.hop || S.phase === 2)) { me.y = 0; me.vy = 0; }
    stage.remove(G.root);
    G.root.traverse(o => o.geometry?.dispose());
    for (const im of G.inst) im.dispose?.();
    Object.values(G.geo).forEach(g => g.dispose());
    G.own.forEach(m => m.dispose());
    if (G.fog && stage.fog) { stage.fog.near = G.fog[0]; stage.fog.far = G.fog[1]; stage.fog.color.setHex(G.fog[2]); }
    if (G.bg && stage.background?.isColor) stage.background.copy(G.bg);
    stage.onBeforeRender = G.before ?? (() => {});
    hero.value.set(0, 0, 0, 0);
    G = null;
  }

  function hud(b) {
    if (b.dead || b.intro > 0) return '';
    if (S.phase === 4) return 'ONE LAST BONK!';
    if (S.trans > 0) return S.phase === 2 ? 'RIDE THE TOWER UP!' : 'HOLD ON!';
    if (S.win > 0 && S.open >= .99) return 'BONK HIS KEYSTONE!';
    if (S.down || S.ball === 3) return 'RIGHT ON THE NOSE!';
    if (S.ball === 2) return `NICE! RALLY ${S.rally} OF ${need()}`;
    if (S.ball === 1) return `${hittable(.1) ? 'BONK IT BACK!' : 'GET TO THE GOLD RING!'} ${S.rally + 1}/${need()}`;
    if (KEYS[S.move] === 'orders') return 'STAND ON A LIT CHAIR!';
    return S.phase === 3 ? 'RUN NORTH! HE SERVES SOON' : 'DODGE! HE SERVES SOON';
  }
  // where the opener wants this device's goblin next (tests and bots)
  function goal() {
    if (!G) return null;
    if (S.down || (S.win > 0 && S.open >= .99) || S.phase === 4) { const [x, z, y] = kneelAt(); return { x, z, y, what: 'key' }; }
    if (S.ball === 1) return { x: S.tx, z: S.tz, y: floorAt(S.tx, S.tz), what: 'ball', in: flight() - S.bt, hit: hittable(), rally: S.rally };
    return null;
  }

  return {
    id: 'headwaiter', gate: 'colossus', setPiece: true, name: 'The Headwaiter', title: 'Supper is over. Chairs first.', color: '#cfd8ea',
    hp: 3600, radius: 3, height: 17, speed: 0, final: false, moves: [], deathTime: DEATH, outcomes: ['down'],
    make: () => ({ root: new THREE.Group(), world: true, pose() {} }),
    custom: {
      layout(N) {
        const at = i => (i - (N - 1) / 2) * 1.5, cell = v => Math.floor(v / 1.5 + (N - 1) / 2 + .5);
        return { open: (i, j) => Math.hypot(at(i), at(j) - CZ) <= RAD, start: [cell(0), cell(11)], boss: [cell(0), cell(BZ)] };
      },
      theme: { sky: SKY, brick: [92, 92, 108], floor: [68, 70, 92], flame: ['#cfd8ea', '#ffffff'], light: [.86, .9, 1], base: [.72, .74, .82], air: ['#ffffff', '#cfd8ea', '#9fc8ff'], pattern: 'tiles', wallH: 0, noTorch: true, noOuter: true },
      song: { bpm: 138, wave: 'square', lead: [0, 0, _, 0, 3, _, 2, _, 0, 0, _, 0, 6, _, 5, _], bass: [-12, _, -12, _, -13, _, -13, -6] },
      start,
      update: (b, dt, isHost) => frame(b, dt, isHost),
      state, apply, dispose, damageIn, hud,
      outcome: () => 'down',
      // for tests and bots: would standing here be a mistake `ahead` seconds from now?
      danger(x, z, ahead = 0, y) {
        if (!G || L.gone || S.trans > 0 || S.phase === 4) return false;
        const h = y ?? floorAt(x, z);
        if (S.move) {
          const T = S.t + ahead;
          for (const q of strikes()) {
            if (isFront(q)) { if (covers(q, x, z, T) || covers(q, x, z, T - .06) || covers(q, x, z, T + .06)) return true; }
            else if (Math.abs(q.hit - T) <= .14 && covers(q, x, z, T, h)) return true;
          }
        }
        if (!calm()) for (const c of clearersNow(S.pt + ahead)) if (Math.hypot(x - c.x, z - c.z) < .95 && Math.abs(h - c.y) < 1.2) return true;
        const side = sideNow(S.pt + ahead);
        if (side && Math.abs(side.hit - S.pt - ahead) <= .14) for (const q of side.rows) if (covers(q, x, z, 0)) return true;
        if (S.phase === 3) {
          const sc = S.scroll + 2.6 * L.sf * ahead;
          if (L.sf > 0 && (z + 2.6 * ahead > CATCH && ahead < .05 || z > CATCH)) return true;
          if (inGap(z, sc, -.25) && !(KEYS[S.move] === 'orders' && onStool(x, z))) return true;
          if (L.sf > 0) for (let j = 0; j < NOB; j++) { const o = obstacle(j, sc); if (Math.abs(x - o.x) < 1.2 && Math.abs(z - o.z) < 1.2) return true; }
        }
        return false;
      },
      info: () => ({ phase: S.phase, move: KEYS[S.move] ?? null, win: S.win, open: S.open, step: S.down ? 3 : S.ball, ball: S.ball, rally: S.rally, need: need(), bt: S.bt, flight: flight(), serve: S.serve, moveT: S.t, trans: S.trans, pt: S.pt, goal: goal(), boxes: G?.boxes ?? 0, ramps: rampsOf(Math.floor(S.ramps)), draggers: clearersNow().map(c => ({ x: c.x, y: c.y, z: c.z, i: c.j })) }),
      // behind the goblin, tipped so he towers over the far rim
      camera(b) {
        const tall = L.tall ? 7 : 0, wide = L.wide ? 2 : 0;
        let c;
        if (S.phase === 2) c = { dist: 21, pitch: .7, lift: 5 };       // high enough to see over the top tier
        else if (S.phase === 3) c = { dist: 20, pitch: .54, lift: 5 };
        else if (S.phase === 4) c = { dist: 15, pitch: .55, lift: 2 };
        else c = { dist: 15, pitch: .41, lift: 3.6 };
        if (S.phase === 1 && S.open > 0) c = { dist: 16, pitch: .55, lift: 2 };
        // on a tall screen the boss bar and speech sit across the top: look higher, so his face comes down below them
        return { dist: c.dist + tall + wide, pitch: c.pitch + (L.tall ? .08 : 0), lift: c.lift + (L.tall ? 3.2 : 0), yaw: 0, track: 0 };
      },
      // the entrance and the goodbye have their own camera; returns false the rest of the time
      shot(b, camera) {
        const tall = camera.aspect < 1 ? 1.4 : 1;
        if (b.dead > 0) {
          const d = b.dead, a = ramp(d, .6, 1.8), end = ramp(d, 4.0, 4.7);
          const mx = ((L.ladX ?? 0) + ctx.me.x) / 2, lz = L.ladZ ?? -3;
          camera.position.set(lerp(lerp(-11, 0, a), mx, end), lerp(lerp(8, 10.5, a), 3.6, end), lerp(lerp(12, 20 * tall, a), lz + 4 + 5.5 * tall, end));
          camera.lookAt(lerp(0, mx, end), lerp(lerp(9, 8.5, a), 1, end), lerp(-18, lz + 1.2, end));
          return true;
        }
        if (b.intro > .5) {
          const k = clamp((3.4 - b.intro) / 2.9, 0, 1), e = ramp(k, .62, 1), pan = ramp(k, .22, .66), me = ctx.me;
          const gx = me.x, gz = me.z, d = 15.5 + (L.tall ? 7 : 0) + (L.wide ? 2 : 0);
          camera.position.set(lerp(lerp(-10, 1, pan), gx, e), lerp(lerp(5, 7, pan), 1.25 + Math.sin(.41) * d, e), lerp(lerp(gz + 12, gz + 17 * tall, pan), gz + Math.cos(.41) * d, e));
          camera.lookAt(lerp(0, gx, e), lerp(lerp(3.5, 7, pan), 4.6, e), lerp(-16, gz - 2.6, e));
          return true;
        }
        return false;
      }
    }
  };
}
