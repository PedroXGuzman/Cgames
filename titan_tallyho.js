// Tallyho, the Endless Game: the game mistress grown to the size of the room. While her game runs, nobody clears the
// table and nobody sleeps. The goblins tip a giant die until it shows her losing number and she misses a turn.
// P1 HOUSE RULES (flat felt board). P2 BACK IN THE BOX (she shuts them in and rolls it: walls become floors).
// P3 SLIDE RULES (walking is against the rules: straight lines only). Then THE LAST TURN: fair, cheat or teach.
// Every pose, prop and danger comes from the numbers in state(), so guests draw exactly what the host plays.
// The camera must use custom.camera(b) during the fight and custom.shot(b, camera) for entrance and death.
// Integrator: call custom.damageIn(b, dmg) on the host before the boss loses hp. Plain module, imports nothing.

export function createTitan(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS;
  const TAU = Math.PI * 2, HALF = Math.PI / 2;
  const CZ = 1.5, H = 9.4, C = 2.4, BZ = -21, LIMIT = H - .4;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a, b) => a + Math.random() * (b - a), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const rnd = (a, b = 0) => { let h = Math.imul((a | 0) + 1, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const stageOf = () => typeof ctx.scene?.add === 'function' ? ctx.scene : ctx.stage;

  /* ---------- colours ---------- */
  const FELT = '#1f6a4a', FELT_D = '#19573d', PORC = '#f4ecd8', PORC_D = '#d9cdb6', CREAM = '#fff6e4', RED = '#d8344a', RED_D = '#9c2036';
  const GOLD = '#ffd23d', GOLD_D = '#b8861c', BLUE = '#2a4a9a', BLUE_D = '#1c3270', INK = '#1a1020', HAIR = '#2b1a3a', ROUGE = '#f27a8a';
  const WOOD = '#7a4426', WOOD_D = '#512a18', WHITE = '#ffffff', SEAM = '#c4cbe0', PLUM = '#4a2062', TEAL = '#14545c';

  /* ---------- the numbers ---------- */
  const PACE = [1, 1.1, 1.2, 1], REST = [.6, .45, .3, .3], SIDE = [0, 5, 3.8, 0], RELIEF = [1, 1, .95, .9];
  const DMG = { L: 12, M: 18, H: 26, B: 32 };
  const WARN = { L: [1, .9, .8], M: [1.2, 1.05, .95], H: [1.4, 1.25, 1.15], Q: [1.45, 1.35, 1.25] };   // Q: the wide square
  const SWEEP = 2.5;                             // the one brutal move: long enough to slide to a gold square
  const ARROW = 1.5, ROLL = 1.4, SLIDE = 9, THUMP = 8.5, MARCH = 6.5, TR = [0, 0, 3.8, 3.8, 2.6], DEATH = 5.4;
  const ALLOW = .12, TURN_EVERY = 14;

  /* ---------- the die: 24 ways it can sit ---------- */
  // local faces: +y 1, -y 6, +x 3, -x 4, +z 5, -z 2. Tips: 0 east, 1 west, 2 south, 3 north
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const FACES = [[1, 0, 1, 0], [6, 0, -1, 0], [3, 1, 0, 0], [4, -1, 0, 0], [5, 0, 0, 1], [2, 0, 0, -1]];
  const ORI = (() => {
    const rolls = [[[0, 0, 1], -HALF], [[0, 0, 1], HALF], [[1, 0, 0], HALF], [[1, 0, 0], -HALF]]
      .map(([a, ang]) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...a), ang));
    const v = new THREE.Vector3(), keyOf = q => FACES.map(([, x, y, z]) => { v.set(x, y, z).applyQuaternion(q); return Math.round(v.x) + ',' + Math.round(v.y) + ',' + Math.round(v.z); }).join(';');
    const topOf = q => FACES.find(([, x, y, z]) => v.set(x, y, z).applyQuaternion(q).y > .9)[0];
    const quats = [new THREE.Quaternion()], keys = [keyOf(quats[0])], next = [];
    for (let k = 0; k < quats.length; k++) {
      next[k] = rolls.map(r => {
        const q = r.clone().multiply(quats[k]).normalize(), key = keyOf(q);
        let at = keys.indexOf(key);
        if (at < 0) { at = quats.push(q) - 1; keys.push(key); }
        return at;
      });
    }
    return { quats, next, top: quats.map(topOf), rolls };
  })();

  /* ---------- the board: a 7 x 7 grid, cell 2.4 ---------- */
  const cellX = i => (i - 3) * C, cellZ = j => CZ + (j - 3) * C;
  const colOf = x => clamp(Math.round(x / C) + 3, 0, 6), rowOf = z => clamp(Math.round((z - CZ) / C) + 3, 0, 6);
  const at = (i, j) => i + j * 7, onGrid = (i, j) => i >= 0 && j >= 0 && i < 7 && j < 7;
  // cells that must stay clear: under her slumped head, her chin, and where the die starts
  const KEEP = new Set([...[0, 1, 2, 4, 5, 6].flatMap(i => [at(i, 0), at(i, 1)]), at(3, 3), at(3, 4), at(1, 2), at(5, 2)]);
  const scatter = (seed, n, avoid = new Set()) => {
    const out = [], near = k => out.some(o => Math.abs(o % 7 - k % 7) <= 1 && Math.abs((o / 7 | 0) - (k / 7 | 0)) <= 1);
    for (let t = 0; out.length < n && t < 400; t++) { const k = Math.floor(rnd(seed, t) * 49); if (!KEEP.has(k) && !avoid.has(k) && !near(k)) out.push(k); }
    return out;
  };
  const obstacleCache = new Map();
  function obstacles(seed) {                      // every face of the box has its own pits and posts; rule three has pegs
    let o = obstacleCache.get(seed);
    if (!o) {
      const faces = [0, 1, 2, 3].map(f => { const pits = scatter(seed * 7 + f * 131, 3); const posts = scatter(seed * 11 + f * 151 + 3, 3, new Set(pits)); return { pits: new Set(pits), posts: new Set(posts) }; });
      o = { faces, pegs: new Set(scatter(seed * 13 + 991, 6)) };
      if (obstacleCache.size > 8) obstacleCache.clear();
      obstacleCache.set(seed, o);
    }
    return o;
  }
  const turnDir = (seed, k) => rnd(seed + 71, k) < .5 ? -1 : 1;           // +1: the left wall becomes the floor
  const turnSum = (seed, n) => { let s = 0; for (let k = 0; k < n; k++) s += turnDir(seed, k); return s; };
  const floorFace = (seed, n) => ((-turnSum(seed, n)) % 4 + 4) % 4;

  // fewest tips from here to each number; returns { dist[1..6], first[1..6] }
  function search(i, j, f, blocked, slide) {
    const dist = [99, 99, 99, 99, 99, 99, 99], first = [], seen = new Set([at(i, j) * 24 + f]);
    let ring = [[i, j, f, -1]];
    dist[ORI.top[f]] = 0;
    for (let n = 1; ring.length && n < 12; n++) {
      const later = [];
      for (const [ci, cj, cf, start] of ring) for (let d = 0; d < 4; d++) {
        const [di, dj] = DIRS[d], ni = ci + di, nj = cj + dj, bi = ci - di, bj = cj - dj;
        if (!onGrid(ni, nj) || blocked(ni, nj)) continue;
        if (onGrid(bi, bj) ? blocked(bi, bj) : slide) continue;          // somebody must be able to stand behind it
        const nf = ORI.next[cf][d], key = at(ni, nj) * 24 + nf;
        if (seen.has(key)) continue;
        seen.add(key);
        const s = start < 0 ? d : start;
        if (dist[ORI.top[nf]] === 99) { dist[ORI.top[nf]] = n; first[ORI.top[nf]] = s; }
        later.push([ni, nj, nf, s]);
      }
      ring = later;
    }
    return { dist, first };
  }
  // the die rides the tumbling box: up to two squares downhill
  function tumbleDie(i, j, f, dir, face, seed) {
    const o = obstacles(seed).faces[face], free = (a, b) => onGrid(a, b) && !o.pits.has(at(a, b)) && !o.posts.has(at(a, b));
    let n = 0;
    while (n < 2 && free(i - dir * (n + 1), j)) n++;
    let ni = i - dir * n, nf = f;
    for (let k = 0; k < n; k++) nf = ORI.next[nf][dir > 0 ? 1 : 0];
    if (!free(ni, j)) ni = [0, 1, -1, 2, -2, 3, -3].map(d => ni + d).find(a => free(a, j)) ?? ni;
    return [ni, j, nf, n];
  }

  /* ---------- the fight's numbers ---------- */
  // state(): phase, trans, move, moveT, seq, ax, az, bx, bz, win, allow, open, seed, pt, dieI, dieJ, dieFace, want, faceNo, pick
  const S = { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: 4, bz: 6, win: 0, allow: 0, open: 0, seed: 1, pt: 0, di: 3, dj: 3, df: 0, want: 3, faceNo: 0, pick: 0 };
  const L = {};                                   // this device only
  const MOVE = { flick: 1, clap: 2, hop: 3, cards: 4, stand: 5, thump: 6, march: 7, turn: 8, sweep: 9, recover: 10 };
  const NAMES = ['', ...Object.keys(MOVE)];
  const DECKS = [
    ['flick', 'hop', 'clap', 'thump', 'cards', 'stand', 'march', 'flick', 'hop', 'stand', 'clap', 'march', 'thump'],
    ['flick', 'stand', 'thump', 'march', 'flick', 'march', 'stand', 'thump'],
    ['flick', 'clap', 'march', 'stand', 'sweep', 'flick', 'clap', 'stand', 'march', 'sweep']
  ];
  const goblins = () => clamp(ctx.party().length, 1, 4);
  const ph = () => clamp(S.phase, 1, 3) - 1;
  const sliding = () => S.phase === 3 && (!S.trans || TR[3] - S.trans > 3.3);
  const boxed = () => S.phase === 2;
  const turning = () => S.move === MOVE.turn;
  const turnsNow = () => S.faceNo + (turning() && S.t >= ARROW + ROLL ? 1 : 0);
  const faceNow = () => floorFace(S.seed, turnsNow());
  const dieX = () => cellX(S.di), dieZ = () => cellZ(S.dj);
  // she lands on the die's side, close to whoever just tipped it, unless the die itself is in the way up there
  const weakSide = () => { const side = dieX() < 0 ? -1 : 1; return S.dj <= 2 && Math.abs(S.di - (3 + side * 2)) <= 1 ? -side : side; };
  const weakAt = () => [weakSide() * C * 2, cellZ(1)];
  const headAt = () => [weakSide() * C * 2, cellZ(0) - .3];
  const slumped = () => S.win > 0 || S.phase === 4;
  // what is solid on the board right now (grid cells)
  function solidCell(i, j) {
    const o = obstacles(S.seed);
    if (slumped() && sliding() && j === 0 && Math.abs(i - (weakSide() * 2 + 3)) <= 1) return true;
    if (boxed()) { const f = o.faces[faceNow()]; return f.pits.has(at(i, j)) || f.posts.has(at(i, j)); }
    if (S.phase === 3) return o.pegs.has(at(i, j));
    return false;
  }
  const solidAt = (i, j) => !onGrid(i, j) || solidCell(i, j);
  // under rule three nobody can walk round behind it, so the die keeps off the edge squares
  const dieStop = (i, j) => solidAt(i, j) || S.phase === 3 && (i < 1 || i > 5 || j < 1 || j > 5);
  const wantSteps = () => search(S.di, S.dj, S.df, dieStop, S.phase === 3).dist[S.want];
  function pickWant(again) {                      // two or three tips away, and truly reachable
    const s = search(S.di, S.dj, S.df, dieStop, S.phase === 3), top = ORI.top[S.df];
    const all = [1, 2, 3, 4, 5, 6].filter(n => n !== top && s.dist[n] < 99);
    const good = all.filter(n => s.dist[n] >= 2 && s.dist[n] <= 3);
    const list = good.length ? good : all.sort((a, b) => s.dist[a] - s.dist[b]).slice(0, 1);
    if (!list.length && !again) { S.di = 3; S.dj = 3; return pickWant(true); }
    return list.length ? list[Math.floor(Math.random() * list.length)] : top % 6 + 1;
  }

  /* ---------- moves that are judged from the clock alone ---------- */
  const thumpAt = () => [clamp(S.ax * .5, -4, 4), CZ - 5];
  const marchWind = () => WARN.H[ph()] + (S.phase === 3 ? .55 : 0);     // hopping a square at a time takes longer
  const wind = () => S.move === MOVE.thump ? WARN.M[ph()] : S.move === MOVE.march ? marchWind() : SWEEP;
  const marchAxis = () => S.bz > .5 ? 1 : 0;      // 0: they march south, 1: they march east
  const marchFront = t => -H - .4 + (t - wind()) * MARCH;
  function sweepBlocks() {                        // four gold patches, one in each corner
    return [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b], k) => { const o = rnd(S.seq + S.seed, k) < .5 ? 0 : 1, p = rnd(S.seq + S.seed, k + 9) < .5 ? 0 : 1; return [a ? 5 - o : o, b ? 5 - p : p]; });
  }
  const sweepSafe = (x, z) => sweepBlocks().some(([i, j]) => x > cellX(i) - 1.25 && x < cellX(i + 1) + 1.25 && z > cellZ(j) - 1.25 && z < cellZ(j + 1) + 1.25);
  function timed(x, z, t) {                       // thin fronts and the sweep
    if (S.move === MOVE.thump) {
      const r = (t - wind()) * THUMP, [cx, cz] = thumpAt();
      if (r > .6 && r < 24 && Math.abs(Math.hypot(x - cx, z - cz) - r) < .55) return { dmg: DMG.M, tag: 'thump', st: 'dizzy' };
    } else if (S.move === MOVE.march) {
      const f = marchFront(t), along = marchAxis() ? x : z - CZ, across = marchAxis() ? z - CZ : x;
      if (t > wind() && f < H + .8 && Math.abs(along - f) < .75 && Math.abs(across - S.bx) > C - .25) return { dmg: DMG.H, tag: 'march', st: 'flat' };
    }
    return null;
  }
  const pitAt = (x, z) => { if (!boxed()) return false; const i = colOf(x), j = rowOf(z); return obstacles(S.seed).faces[faceNow()].pits.has(at(i, j)) && Math.abs(x - cellX(i)) < .9 && Math.abs(z - cellZ(j)) < .9; };

  /* ---------- the box as a drum ---------- */
  function drumFloor(x, th) {                     // height of the box's underside at x while it is tipped by th radians
    const c = Math.cos(th), s = Math.sin(th), lift = H * (Math.abs(c) + Math.abs(s));
    const pts = [[-H, -H], [H, -H], [H, H], [-H, H]].map(([a, b]) => [a * c - b * s, a * s + b * c + lift]);
    const lo = Math.min(...pts.map(p => p[0])), hi = Math.max(...pts.map(p => p[0]));
    x = clamp(x, lo + .001, hi - .001);
    let y = 99;
    for (let k = 0; k < 4; k++) {
      const a = pts[k], b = pts[(k + 1) % 4];
      if (Math.abs(b[0] - a[0]) > .01 && x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0])) y = Math.min(y, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]));
    }
    return y > 98 ? 0 : y < .002 ? 0 : y;
  }
  const rollNow = () => turning() ? clamp((S.t - ARROW) / ROLL, 0, 1) : 0;
  const drumAngle = () => (turnSum(S.seed, S.faceNo) + (turning() ? turnDir(S.seed, S.faceNo) * ease(rollNow()) : 0)) * HALF;
  const tumbleTilt = () => turning() ? turnDir(S.seed, S.faceNo) * ease(rollNow()) * HALF : 0;
  const tumbleRows = () => {                       // three strips: one where somebody is, two well apart from it
    const a = S.az - CZ, b = ((a + 8.4 + 4.6 + rnd(S.seed, S.seq) * 1.6) % 16.8) - 8.4, c = ((a + 8.4 + 10.6 + rnd(S.seed + 1, S.seq) * 1.6) % 16.8) - 8.4;
    return [a, b, c].map(v => CZ + v);
  };

  /* =====================================================================
     building
     ===================================================================== */
  let G = null;
  const hero = { value: new THREE.Vector4() };    // this device's goblin: she wears a hole round it
  const V = () => new THREE.Vector3();
  const v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler();
  const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), m3 = new THREE.Matrix4(), zAxis = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
  const tint = new THREE.Color();

  function holed(mat, gone) {                     // dithers away round the goblin (and entirely, when gone = 1)
    kit.seeThrough(mat);
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat), fade = gone ?? { value: 0 };
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer); shader.uniforms.tlyHero = hero; shader.uniforms.tlyGone = fade;
      shader.fragmentShader = 'uniform vec4 tlyHero; uniform float tlyGone;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        {
          vec2 px = mod(floor(gl_FragCoord.xy), 4.0);
          float dither = mod(px.x * 2.0 + px.y * 3.0, 4.0) * 0.25 + mod(px.x + px.y * 2.0, 4.0) * 0.0625 + 0.03;
          if (tlyGone > dither) discard;
          if (tlyHero.w > 0.0) {
            vec3 to = (viewMatrix * vec4(tlyHero.xyz, 1.0)).xyz, atp = (viewMatrix * vec4(vSeeAt, 1.0)).xyz;
            float len = length(to), along = dot(atp, to) / len;
            if (along < len - 0.6) {
              float off = length(atp - to / len * along) * len / max(along, 0.5);
              if (1.0 - smoothstep(tlyHero.w * 0.7, tlyHero.w, off) > dither) discard;
            }
          }
        }`);
    };
    mat.customProgramCacheKey = () => key() + '|tly';
    G.own.push(mat);
    return mat;
  }
  function copy(base, Type, gone) {
    const mat = new Type({ vertexColors: true, map: kit.atlas });
    mat.onBeforeCompile = base.onBeforeCompile; mat.customProgramCacheKey = base.customProgramCacheKey;
    return holed(mat, gone);
  }
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  // a merged blocky model. lit and lamp pick the materials
  function model(parent, build, { x = 0, y = 0, z = 0, lit = G.lit, lamp = G.lamp, dense = 1, shadow = false } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l);
    G.boxes += b.size + l.size;
    const a = b.mesh(g, lit); l.mesh(g, lamp);
    if (a && shadow) a.castShadow = true;
    return g;
  }
  // the same, drawn n times in one call
  function many(parent, n, build, { mat = G.lit, dense = 1, shadow = false } = {}) {
    const tmp = new THREE.Group(), b = kit.builder(dense);
    build(b);
    const m = b.mesh(tmp, mat), inst = new THREE.InstancedMesh(m.geometry, mat, n);
    G.boxes += b.size;
    inst.frustumCulled = false; inst.castShadow = shadow; inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let k = 0; k < n; k++) inst.setMatrixAt(k, m1.makeScale(0, 0, 0));
    parent.add(inst);
    return inst;
  }
  function put(inst, k, x, y, z, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) {
    q1.setFromEuler(e1.set(rx, ry, rz, 'YXZ'));
    inst.setMatrixAt(k, m1.compose(v4.set(x, y, z), q1, v3.set(s, sy, sz)));
    inst.instanceMatrix.needsUpdate = true;
  }
  const hide = (inst, k) => { inst.setMatrixAt(k, m1.makeScale(0, 0, 0)); inst.instanceMatrix.needsUpdate = true; };
  const hideAll = inst => { for (let k = 0; k < inst.count; k++) hide(inst, k); };
  function soft(color, opacity, add = true) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    G.own.push(m); return m;
  }
  function mesh(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  const ball = (b, x, y, z, r, c, kind = 'plain') => { b.box(x, y, z, r * 2, r * 1.3, r * 1.3, c, kind); b.box(x, y, z, r * 1.3, r * 2, r * 1.3, c, kind); b.box(x, y, z, r * 1.3, r * 1.3, r * 2, c, kind); b.box(x, y, z, r * 1.65, r * 1.65, r * 1.65, c, kind); };
  // where the pips go on a die face, in units of a third of the face
  const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
  function diceModel(b, s, body = CREAM, edge = PORC_D, pip = INK, one_ = RED) {
    const h = s / 2;
    b.box(0, 0, 0, s, s * .84, s * .84, body, 'plain'); b.box(0, 0, 0, s * .84, s, s * .84, body, 'plain'); b.box(0, 0, 0, s * .84, s * .84, s, body, 'plain');
    b.box(0, 0, 0, s * .93, s * .93, s * .93, edge, 'plain');
    for (const [n, x, y, z] of FACES) for (const [u, v] of PIPS[n]) {
      const size = n === 1 ? s * .27 : s * .17, a = u * s * .24, c = v * s * .24, col = n === 1 ? one_ : pip;
      if (y) b.box(a, y * h, c, size, s * .03, size, col); else if (x) b.box(x * h, c, a, s * .03, size, size, col); else b.box(a, c, z * h, size, size, s * .03, col);
    }
  }
  const pawnModel = (b, body, trim) => {
    b.box(0, .2, 0, 1.6, .4, 1.6, trim, 'metal'); b.box(0, .55, 0, 1.3, .35, 1.3, body); b.box(0, 1.2, 0, .8, 1.1, .8, body); b.box(0, 1.85, 0, 1.15, .22, 1.15, trim, 'metal'); ball(b, 0, 2.45, 0, .55, body);
  };

  /* ---------- one face of the box ---------- */
  // built lying flat: top at y = 0, spanning -H..H both ways
  const LOOKS = [
    { a: FELT, b: FELT_D, line: GOLD_D, track: [RED_D, GOLD_D, BLUE, PORC_D], kind: 'cloth' },
    { a: '#243a7c', b: '#1d2f66', line: '#6a86d8', track: [RED_D, PORC_D, '#2c7a54', GOLD_D], kind: 'plain' },
    { a: PLUM, b: '#3c1950', line: '#a86ac8', track: [GOLD_D, TEAL, RED_D, PORC_D], kind: 'plain' },
    { a: TEAL, b: '#10444c', line: '#5ab8b0', track: [PORC_D, RED_D, GOLD_D, BLUE], kind: 'cloth' }
  ];
  function dressFace(face, f) {
    const { g, lit, lamp } = face;
    for (const old of [face.base, face.hazards]) if (old) { g.remove(old); old.traverse(o => o.geometry?.dispose()); }
    face.base = model(g, (b, l) => { drawFace(b, l, f); if (f) drawHazards(b, l, f, S.seed); }, { lit, lamp, dense: .6 });
    face.hazards = f ? null : model(g, (b, l) => drawHazards(b, l, f, S.seed), { lit, lamp });
  }
  function drawFace(b, l, f) {
    const look = LOOKS[f], E = 8.4;
      b.box(0, -.55, 0, H * 2, .6, H * 2, WOOD_D, 'wood');                                        // the card of the box
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) l.box(cellX(i), -.13, (j - 3) * C, C + .02, .26, C + .02, (i + j) & 1 ? look.b : look.a, look.kind);
      for (let k = 0; k <= 7; k++) { const u = -E + k * C; l.box(u, .012, 0, .07, .02, E * 2, look.line); l.box(0, .016, u, E * 2, .02, .07, look.line); }
      // the track round the edge, square by square
      for (let k = 0; k < 8; k++) {
        const u = -E + 1.05 + k * 2.1, col = look.track[(k + f) % 4], col2 = look.track[(k + f + 2) % 4];
        l.box(u, -.11, -H + .5, 2.12, .24, 1, col); l.box(u, -.11, H - .5, 2.12, .24, 1, col2); l.box(-H + .5, -.11, u, 1, .24, 2.12, col2); l.box(H - .5, -.11, u, 1, .24, 2.12, col);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { l.box(sx * (H - .5), -.1, sz * (H - .5), 1, .25, 1, GOLD_D); l.box(sx * (H - .5), .03, sz * (H - .5), .45, .02, .45, GOLD, 'plain', 0, HALF / 2); }
      // each wall has its own painted art in the middle, faint enough not to fight the warnings
      if (f === 0) { for (let k = 0; k < 8; k++) l.box(Math.sin(k / 8 * TAU) * .62, .022, Math.cos(k / 8 * TAU) * .62, .34, .01, .34, '#4a8a5a', 'plain', 0, k / 8 * TAU); l.box(0, .024, 0, .7, .01, .7, '#8a7438', 'plain', 0, HALF / 2); }
      if (f === 1) for (let k = 0; k < 9; k++) { const x = (rnd(k, 3) - .5) * 14, z = (rnd(k, 4) - .5) * 14; l.box(x, .024, z, .6, .01, .16, '#8aa0e8'); l.box(x, .026, z, .16, .01, .6, '#8aa0e8'); }
      if (f === 2) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) l.box(i * 3.6, .024, j * 3.6, .7, .01, .7, '#7a4a9a', 'plain', 0, HALF / 2);
      if (f === 3) for (let k = 0; k < 6; k++) { l.box(-6 + k * 2.4, .024, -6 + k * 2.4, .5, .01, 1.6, '#2a8a86', 'plain', 0, .785); l.box(6 - k * 2.4, .026, -6 + k * 2.4, .5, .01, 1.6, '#2a8a86', 'plain', 0, -.785); }
  }
  function drawHazards(b, l, f, seed) {
    const o = obstacles(seed).faces[f];
      for (const k of o.pits) {                                   // a dark square: the bottom of the box has worn through
        const x = cellX(k % 7), z = (Math.floor(k / 7) - 3) * C;
        l.box(x, .03, z, 2.1, .02, 2.1, '#ff5a3a'); l.box(x, .045, z, 1.86, .02, 1.86, '#000000'); l.box(x, .06, z, 1.1, .02, 1.1, '#14040c');
        for (const s of [-1, 1]) { b.box(x + s * .93, .07, z, .12, .08, 1.9, '#ff8a5a'); b.box(x, .07, z + s * .93, 1.9, .08, .12, '#ff8a5a'); }
      }
      for (const k of o.posts) {                                  // a wooden peg as tall as two goblins
        const x = cellX(k % 7), z = (Math.floor(k / 7) - 3) * C;
        b.box(x, .15, z, 1.8, .3, 1.8, GOLD_D, 'metal'); b.box(x, 1.2, z, 1.15, 1.9, 1.15, WOOD, 'wood'); b.box(x, 1.2, z, 1.4, 1.9, .7, WOOD, 'wood'); b.box(x, 1.2, z, .7, 1.9, 1.4, WOOD, 'wood'); b.box(x, 2.3, z, 1.7, .35, 1.7, GOLD_D, 'metal'); ball(b, x, 2.85, z, .5, RED);
      }
  }

  function buildArena() {
    const root = G.root;
    // the table the box sits on: it hides the dungeon floor completely
    model(root, (b, l) => {
      for (let k = -8; k <= 8; k++) { const x = k * 2.3, w = Math.sqrt(Math.max(0, 19.5 * 19.5 - x * x)) * 2; l.box(x, -.3, 0, 2.32, .6, w, k & 1 ? '#3a1c22' : '#43222a', 'wood'); }
      for (let k = 0; k < 64; k++) { const a = k / 64 * TAU; b.box(Math.sin(a) * 19.4, -.35, Math.cos(a) * 19.4, 1.96, .8, .9, GOLD_D, 'metal', 0, a); }
    }, { z: CZ, y: .012, lit: G.plain, lamp: G.plainGlow, dense: .5 });
    const catcher = new THREE.ShadowMaterial({ opacity: .32, depthWrite: false }); G.own.push(catcher);
    const shade = mesh(root, G.geo.plane, catcher, 0, .055, CZ); shade.rotation.x = -HALF; shade.scale.set(H * 2, H * 2, 1); shade.receiveShadow = true; G.shade = shade;

    // the box itself: a drum of four faces that turns about the north-south line
    G.drum = group(root, 0, H, CZ);
    G.faces = [0, 1, 2, 3].map(f => {
      const hinge = group(G.drum); hinge.rotation.z = f * HALF;
      const fade = { value: 0 }, lit = copy(M.body, THREE.MeshLambertMaterial, fade), lamp = copy(M.glow, THREE.MeshBasicMaterial, fade);
      const g = group(hinge, 0, -H + .035, 0);
      const face = { hinge, g, fade, lit, lamp };
      dressFace(face, f);
      return face;
    });
    // edge beams and end frames: the corners of the box never show a gap
    G.frame = model(G.drum, (b, l) => {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        b.box(sx * (H + .2), sy * (H + .2), 0, .85, .85, H * 2 + 1.1, WOOD, 'wood');
        for (const sz of [-1, 1]) { b.box(sx * (H + .2), sy * (H + .2), sz * (H + .2), 1.35, 1.35, 1.35, GOLD_D, 'metal'); l.box(sx * (H + .2), sy * (H + .2), sz * (H + .91), .5, .5, .1, GOLD, 'plain', 0, 0, .785); }
        for (let k = -3; k <= 3; k++) b.box(sx * (H + .2), sy * (H + .2), k * 2.6, 1.05, 1.05, .4, GOLD, 'metal');
      }
      for (const sz of [-1, 1]) { for (const sy of [-1, 1]) b.box(0, sy * (H + .2), sz * (H + .2), H * 2 - .4, .55, .55, WOOD, 'wood'); for (const sx of [-1, 1]) b.box(sx * (H + .2), 0, sz * (H + .2), .55, H * 2 - .4, .55, WOOD, 'wood'); }
    }, { dense: .7 });
    // the low rim of the open box
    G.rim = model(root, (b, l) => {
      for (const s of [-1, 1]) {
        b.box(s * (H + .45), .35, 0, .9, .9, H * 2 + 1.8, WOOD, 'wood'); b.box(s * (H + .45), .86, 0, .55, .16, H * 2 + 1.5, GOLD_D, 'metal');
        b.box(0, .25, s * (H + .45), H * 2, .7, .9, WOOD, 'wood'); b.box(0, .64, s * (H + .45), H * 2, .12, .55, GOLD_D, 'metal');
        for (const sz of [-1, 1]) { b.box(s * (H + .45), .7, sz * (H + .45), 1.4, 1.6, 1.4, RED_D, 'cloth'); ball(b, s * (H + .45), 1.85, sz * (H + .45), .45, GOLD, 'metal'); }
        for (let k = -3; k <= 3; k++) l.box(s * (H + .91), .42, k * 2.6, .06, .3, .9, [RED, GOLD, BLUE, PORC][(k + 4) % 4]);
      }
    }, { z: CZ, dense: .7 });
    // the lid, standing open far behind her
    G.lid = group(root, 0, -5, -33);
    model(G.lid, (b, l) => {
      b.box(0, 13, -.6, 45, 27, .8, BLUE_D, 'cloth');
      for (let i = -5; i <= 5; i++) for (let j = 0; j < 6; j++) if ((i + j) & 1) l.box(i * 3.9, 2.2 + j * 4.2, -.1, 2.6, 2.6, .1, '#24408a', 'plain', 0, 0, .785);
      for (const s of [-1, 1]) { b.box(s * 22.6, 13, 0, 1.5, 28.4, 1.4, GOLD_D, 'metal'); b.box(0, s > 0 ? 26.8 : -.6, 0, 46.4, 1.4, 1.4, GOLD_D, 'metal'); b.box(s * 22.6, 27, .4, 3, 3, 1.4, RED, 'cloth', 0, 0, .785); }
      for (let k = -9; k <= 9; k++) l.box(k * 2.3, 26.8, .8, .7, .7, .2, k & 1 ? GOLD : CREAM, 'plain', 0, 0, .785);
      // the score she has been keeping: chalk boards either side
      for (const s of [-1, 1]) { b.box(s * 15.5, 14, .1, 9.6, 12, .5, '#14101c', 'stone'); for (const sy of [-1, 1]) b.box(s * 15.5, 14 + sy * 6.2, .3, 10.4, .6, .7, WOOD, 'wood'); for (const sx of [-1, 1]) b.box(s * 15.5 + sx * 5, 14, .3, .6, 12.4, .7, WOOD, 'wood'); }
    }, { lit: G.plain, lamp: G.plainGlow, dense: .35 });
    G.tally = many(G.lid, 80, b => b.box(0, 0, 0, .22, 1.5, .1, '#fff8e0', 'plain'), { mat: G.plainGlow });

    // stars, and the pieces of other games drifting out there
    const star = new THREE.InstancedMesh(G.geo.box, G.starMat, 200), d = new THREE.Object3D();
    for (let k = 0; k < 200; k++) {
      const a = rnd(k, 1) * TAU, far = 46 + rnd(k, 2) * 20, y = -16 + rnd(k, 3) * rnd(k, 4) * 70;
      d.position.set(Math.sin(a) * far, y, Math.cos(a) * far - 6); d.scale.setScalar(.14 + rnd(k, 5) * rnd(k, 6) * .5); d.rotation.set(0, a, .785); d.updateMatrix(); star.setMatrixAt(k, d.matrix);
    }
    star.frustumCulled = false; G.sky = star; root.add(star); G.boxes += 200;
    G.drift = many(root, 10, b => diceModel(b, 2.2, PORC, PORC_D, BLUE_D), { mat: G.plain });
    G.drift2 = many(root, 8, b => pawnModel(b, BLUE, GOLD_D), { mat: G.plain });
    // glass, for rule three
    const glass = G.glass = group(root, 0, 0, CZ);
    G.glassSheet = mesh(glass, G.geo.plane, soft('#7adcf0', .2, false), 0, .066, 0); G.glassSheet.rotation.x = -HALF; G.glassSheet.scale.set(C * 7, C * 7, 1);
    G.glassLines = many(glass, 16, b => b.box(0, 0, 0, 1, 1, 1, '#c8f8ff'), { mat: G.plainGlow });
    G.shine = many(glass, 6, b => b.box(0, 0, 0, 1, 1, 1, '#eaffff'), { mat: G.plainGlow });
    glass.visible = false;
    G.pegs = many(root, 8, b => {
      b.box(0, .12, 0, 1.9, .24, 1.9, GOLD_D, 'metal'); b.box(0, .7, 0, 1.3, 1, 1.3, RED, 'plain'); b.box(0, 1.3, 0, 1.6, .22, 1.6, GOLD, 'metal'); b.box(0, 1.65, 0, .9, .55, .9, CREAM); ball(b, 0, 2.25, 0, .38, GOLD, 'metal');
    }, { shadow: true });
  }

  /* ---------- the die and what it would show ---------- */
  function buildDie() {
    G.die = model(G.root, b => diceModel(b, C - .04), { shadow: true });
    G.dieGlow = mesh(G.root, G.geo.hoop, soft('#ffd23d', .9), 0, .12, 0); G.dieGlow.rotation.x = -HALF; G.dieGlow.visible = false;
    G.ghostPads = many(G.root, 4, b => b.box(0, 0, 0, 1.8, .012, 1.8, '#ffffff'), { mat: soft('#f4ecd8', .34, false) });
    G.ghostGold = many(G.root, 4, b => { for (const s of [-1, 1]) { b.box(s * 1.06, 0, 0, .2, .03, 2.32, '#ffd23d'); b.box(0, 0, s * 1.06, 2.32, .03, .2, '#ffd23d'); } }, { mat: G.plainGlow });
    G.ghostPips = many(G.root, 24, b => b.box(0, 0, 0, .36, .02, .36, '#ffffff'), { mat: G.plainGlow });
    for (let k = 0; k < 24; k++) G.ghostPips.setColorAt(k, tint.set(WHITE));
    // her losing number: a card over the die and another over her head
    G.signs = [1, 2].map(k => {
      const sign = group(G.root);
      model(sign, (b, l) => {
        l.box(0, 0, -.06, 2.35, 2.35, .1, RED); l.box(0, 0, 0, 2, 2, .1, CREAM);
        for (const s of [-1, 1]) l.box(s * 1.3, -1.3, 0, .3, .3, .12, GOLD, 'plain', 0, 0, .785);
        l.box(0, -1.55, -.04, .7, .4, .1, RED); l.box(0, -1.85, -.04, .3, .3, .1, RED);
      }, { lit: G.plain, lamp: G.plainGlow });
      sign.pips = many(sign, 6, b => b.box(0, 0, 0, .38, .38, .12, INK), { mat: G.plainGlow });
      sign.scale.setScalar(k === 1 ? .72 : 1.35);
      return sign;
    });
  }

  /* ---------- Tallyho ---------- */
  function buildGown() {
    const body = G.body = group(G.root, 0, 0, BZ);
    // the folding board gown: hinged leaves round her, chequered in front and behind
    const leaf = (b, a, c, trim) => {
      for (let j = 0; j < 4; j++) { const w = 2.1 + j * .55, y = -.95 - j * 1.9; for (let i = 0; i < 2; i++) b.box((i - .5) * w / 2 + (i - .5) * .02, y, 0, w / 2 + .03, 1.92, .34, (i + j) & 1 ? a : c, 'cloth'); }
      b.box(0, -7.75, .05, 4.1, .35, .5, trim, 'metal'); b.box(0, -.05, .1, 2.2, .3, .5, trim, 'metal'); for (const x of [-1.4, 0, 1.4]) ball(b, x, -8.15, .05, .22, trim, 'metal');
    };
    G.leafA = many(body, 6, b => leaf(b, FELT, PORC, GOLD), { mat: G.lit });
    G.leafB = many(body, 6, b => leaf(b, RED, BLUE, GOLD_D), { mat: G.lit });
    model(body, b => { b.box(0, 1.5, -.4, 6.4, 8, 5, RED_D, 'cloth'); b.box(0, -1.5, -.4, 8.4, 3, 6, '#6a1830', 'cloth'); }, { dense: .6 });   // nothing to see through the pleats
    // bodice: red velvet, porcelain front, dice-pip buttons, a gold girdle
    G.torso = group(body, 0, 5.4, 0);
    model(G.torso, (b, l) => {
      b.box(0, .2, 0, 5.4, .9, 3.8, GOLD_D, 'metal'); l.box(0, .2, 1.95, 1.3, .7, .12, GOLD); l.box(0, .2, 2.03, .5, .4, .06, RED);
      b.box(0, 1.3, 0, 4.4, 1.4, 3.2, RED, 'cloth'); b.box(0, 2.6, 0, 5.2, 1.4, 3.5, RED, 'cloth'); b.box(0, 3.6, -.1, 6, .9, 3.2, RED_D, 'cloth');
      b.box(0, 2.1, 1.7, 2.2, 3, .3, PORC, 'plain'); b.box(0, 3.75, 1.55, 3, .5, .3, PORC);
      for (const s of [-1, 1]) { b.box(s * 1.35, 2.1, 1.75, .3, 3.1, .3, GOLD, 'metal'); b.box(s * 3.35, 3.4, 0, 1.7, 1.5, 2.6, RED, 'cloth'); b.box(s * 3.4, 4.2, 0, 1.9, .4, 2.8, GOLD_D, 'metal'); b.box(s * 3.1, 1.9, -.2, 1.2, 1.1, 2.2, BLUE, 'cloth'); b.box(s * 2.7, .9, -.2, 1, 1, 2, BLUE, 'cloth'); }
      for (let k = 0; k < 3; k++) ball(b, 0, 1 + k * 1.05, 1.95, .26, INK);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) l.box(s * (.75), .9 + k * .75, 1.88, .16, .16, .05, RED);
      // a sash of little flags
      for (let k = 0; k < 9; k++) b.box(-2.4 + k * .6, -.55 - (k & 1) * .2, 1.95, .5, .75, .14, [GOLD, BLUE, FELT, PORC][k % 4], 'cloth', 0, 0, .785);
      // neck: porcelain rings
      b.box(0, 4.5, 0, 1.7, 1.2, 1.6, PORC, 'plain'); b.box(0, 4.3, 0, 2, .25, 1.9, INK); l.box(0, 4.3, .99, .45, .45, .08, GOLD, 'plain', 0, 0, .785); b.box(0, 5.2, 0, 1.5, .6, 1.4, PORC_D);
    });
    // a ruff of playing cards
    const card = (b, ink) => {
      b.box(0, 1.25, 0, 1.25, 2.1, .1, CREAM); b.box(0, 1.25, .07, .9, 1.75, .04, PORC);
      b.box(0, 1.55, .11, .42, .42, .04, ink, 'plain', 0, 0, .785); b.box(0, 1.55, .11, .2, .7, .04, ink); b.box(-.34, 2.05, .11, .2, .2, .04, ink); b.box(.34, .45, .11, .2, .2, .04, ink);
    };
    G.ruffR = many(G.torso, 7, b => card(b, RED));
    G.ruffK = many(G.torso, 6, b => card(b, INK));
  }

  function buildHead() {
    const head = G.head = group(G.root); head.rotation.order = 'YXZ';
    // two halves that open like a folding board
    G.halves = [-1, 1].map(s => {
      const half = group(head);
      model(half, (b, l) => {
        b.box(s * 1.45, .2, -.3, 2.95, 4.9, 3.3, PORC, 'plain');                     // the glazed face
        b.box(s * 1.2, 2.85, -.4, 2.4, .7, 3, PORC, 'plain'); b.box(s * 1.2, -2.45, -.2, 2.4, .7, 2.9, PORC, 'plain'); b.box(s * .6, -2.95, 0, 1.25, .5, 2.4, PORC);
        b.box(s * 3.05, .2, -.4, .45, 3.8, 2.9, PORC_D, 'plain');
        l.box(s * 1.45, .2, 1.36, 2.95, 4.9, .03, '#efe2ca'); l.box(s * 1.2, 2.85, 1.11, 2.4, .7, .03, '#f6ecd8'); l.box(s * 1.2, -2.45, 1.26, 2.4, .7, .03, '#d9cbb2');
        l.box(s * 2.25, -.85, 1.42, 1.05, .8, .06, ROUGE); l.box(s * 2.25, -.85, 1.44, .55, 1.1, .04, ROUGE);        // rouge
        l.box(s * 1.45, .75, 1.38, 2.0, 1.75, .06, '#dccbc0'); l.box(s * 1.45, 1.72, 1.45, 1.9, .2, .1, '#a888b8');     // sockets
        l.box(s * .24, .05, 1.55, .5, 1.6, .5, '#f8eeda'); l.box(s * .24, -.65, 1.75, .5, .4, .4, '#d9c8ae');        // nose
        l.box(s * .52, -1.45, 1.43, 1.05, .34, .22, RED); l.box(s * .28, -1.22, 1.45, .46, .2, .2, RED); l.box(s * 1.1, -1.38, 1.4, .3, .18, .16, RED_D);   // painted lips
        l.box(s * 2.4, 1.2, 1.37, .5, .12, .04, WHITE); l.box(s * 1.9, -.35, 1.37, .2, .2, .04, WHITE);        // glaze shine
        // hair piled high, with curls
        b.box(s * 1.7, 3.35, -.6, 3.4, .95, 3.6, HAIR, 'fur'); b.box(s * 1.35, 4.15, -.8, 2.7, .9, 3.1, HAIR, 'fur'); b.box(s * 3.35, 2.2, -.5, .9, 2.4, 3.2, HAIR, 'fur');
        b.box(s * 1.4, 1, -2.35, 3.2, 4.6, 1, HAIR, 'fur'); b.box(s * 1.1, -1.9, -2.1, 2.4, 1.5, 1, HAIR, 'fur');
        for (const [x, y, z, r] of [[3.75, .9, .3, .55], [3.9, -.35, -.1, .46], [3.55, -1.35, .15, .38], [.75, 2.95, 1.05, .42], [1.75, 3.05, .95, .48], [2.8, 2.7, .7, .5]]) ball(b, s * x, y, z, r, HAIR, 'fur');
        b.box(s * 3.2, .6, -.4, .5, 1.1, .9, PORC_D);                                 // ear
        const e = s * 1.45; l.box(e, .72, 1.46, 1.7, 1.2, .12, WHITE); l.box(e, 1.38, 1.46, 1.3, .14, .1, WHITE); l.box(e, .06, 1.46, 1.3, .14, .1, WHITE);
      }, { dense: .9 });
      return half;
    });
    model(head, b => { b.box(-2.55, -.25, 1.5, .24, .24, .06, INK); b.box(0, -.3, -1.7, 5.4, 5, 1, HAIR, 'fur'); });
    // eyes: one call each for both irises, lids, brows and dizzy crosses
    G.iris = many(head, 2, b => { b.box(0, 0, .1, .82, .98, .06, BLUE); b.box(0, 0, .13, .98, .72, .03, BLUE); b.box(0, 0, .17, .38, .5, .04, INK); b.box(.2, .26, .21, .22, .22, .03, WHITE); b.box(-.18, -.24, .21, .1, .1, .03, WHITE); }, { mat: G.lamp });
    G.lids = many(head, 2, b => { b.box(0, -.5, 0, 1.86, 1.0, .1, PORC_D); b.box(0, -1.0, .06, 1.9, .2, .14, INK); for (const x of [-.6, 0, .6]) b.box(x, -1.12, .06, .12, .3, .1, INK, 'plain', 0, 0, -x * .5); });
    G.brows = many(head, 2, b => { b.box(0, 0, 0, 1.55, .24, .2, HAIR); b.box(.9, -.1, -.05, .4, .18, .18, HAIR); });
    G.cross = many(head, 2, b => { for (const k of [-1, 1]) b.box(0, 0, 0, 1.5, .28, .06, INK, 'plain', 0, 0, k * .785); }, { mat: G.lamp });
    G.jaw = group(head, 0, -1.62, 1.38);
    model(G.jaw, (b, l) => { b.box(0, -.2, .05, 1.35, .3, .2, RED_D); b.box(0, -.42, .02, .8, .2, .18, RED); });
    G.mouth = model(head, (b, l) => { l.box(0, 0, 0, 1.5, 1, .06, '#3a0818'); l.box(0, -.22, .04, .8, .3, .04, '#e8527a'); }, { x: 0, y: -1.8, z: 1.46 });
    // cracks in the glaze, one set per rule she loses, gold light inside
    const crack = (l, pts) => { for (let k = 0; k < pts.length - 1; k++) { const [x, y] = pts[k], [u, v] = pts[k + 1]; l.box((x + u) / 2, (y + v) / 2, 1.5, Math.hypot(u - x, v - y) + .06, .11, .06, GOLD, 'plain', 0, 0, Math.atan2(v - y, u - x)); } };
    G.cracks = [
      [[[2.9, 2.6], [2.2, 2.0], [2.5, 1.7], [2.0, .1], [2.6, -.3]]],
      [[[-2.9, -1.3], [-2.0, -1.5], [-2.2, -2.1], [-1.1, -2.4]], [[-1.6, 3.1], [-.9, 2.4], [-1.2, 2.0]]],
      [[[2.6, -2.0], [1.6, -1.9], [1.5, -2.6], [.4, -2.7]], [[-2.9, 2.3], [-2.4, 1.5], [-2.85, .6]], [[.2, 3.1], [-.1, 2.3], [.3, 1.9]]]
    ].map(set => { const g = model(head, (b, l) => set.forEach(pts => crack(l, pts))); g.visible = false; return g; });
    // the crown of chess pieces
    const crown = G.crown = group(head, 0, 4.45, -.6);
    model(crown, (b, l) => {
      b.box(0, .15, 0, 5, .5, 2.9, GOLD_D, 'metal'); b.box(0, .45, 0, 4.7, .2, 2.6, GOLD, 'metal');
      for (let k = -3; k <= 3; k++) l.box(k * .7, .15, 1.47, .32, .32, .06, k & 1 ? RED : '#5ad8ff', 'plain', 0, 0, .785);
      const piece = (x, z, kind, col, trim) => {
        b.box(x, .65, z, .7, .2, .7, trim, 'metal'); b.box(x, .95, z, .55, .45, .55, col);
        if (kind === 'king') { b.box(x, 1.55, z, .42, .9, .42, col); b.box(x, 2.1, z, .75, .2, .75, trim, 'metal'); l.box(x, 2.55, z, .18, .7, .18, GOLD); l.box(x, 2.62, z, .55, .18, .18, GOLD); }
        else if (kind === 'queen') { b.box(x, 1.45, z, .4, .7, .4, col); b.box(x, 1.85, z, .7, .2, .7, trim, 'metal'); for (const s of [-1, 0, 1]) b.box(x + s * .27, 2.1, z, .14, .34, .14, col); ball(l, x, 2.4, z, .14, RED); }
        else if (kind === 'rook') { b.box(x, 1.35, z, .5, .5, .5, col); b.box(x, 1.68, z, .75, .2, .75, col); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(x + a * .27, 1.9, z + c * .27, .2, .26, .2, col); }
        else if (kind === 'knight') { b.box(x, 1.4, z, .42, .7, .4, col); b.box(x + Math.sign(x) * .16, 1.8, z + .1, .7, .42, .4, col); b.box(x - Math.sign(x) * .1, 2.1, z, .16, .3, .14, col); l.box(x + Math.sign(x) * .25, 1.88, z + .32, .1, .1, .04, RED); }
        else if (kind === 'bishop') { b.box(x, 1.4, z, .38, .7, .38, col); ball(b, x, 1.95, z, .3, col); b.box(x, 2.3, z, .12, .3, .12, trim); l.box(x, 2.02, z + .28, .08, .34, .04, INK, 'plain', 0, 0, .7); }
        else { ball(b, x, 1.4, z, .28, col); }
      };
      piece(0, .2, 'king', CREAM, GOLD); piece(-.95, .35, 'queen', INK, GOLD_D); piece(.95, .35, 'bishop', RED, GOLD); piece(-1.85, .1, 'knight', CREAM, GOLD_D); piece(1.85, .1, 'knight', INK, GOLD);
      piece(-1.4, -.9, 'rook', BLUE, GOLD); piece(1.4, -.9, 'rook', FELT, GOLD); piece(0, -.95, 'bishop', PLUM, GOLD); for (const x of [-.7, .7]) piece(x, 1.05, 'pawn', x < 0 ? RED : CREAM, GOLD_D);
    });
    // dice earrings on little chains
    G.ears = [-1, 1].map(s => {
      const ear = group(head, s * 3.55, -.1, -.2);
      model(ear, b => {
        for (let k = 0; k < 4; k++) b.box(0, -.3 - k * .34, 0, k & 1 ? .24 : .1, .3, k & 1 ? .1 : .24, GOLD, 'metal');
        const c = s < 0 ? CREAM : RED;
        b.box(0, -2.1, 0, 1.15, 1.15, 1.15, c); b.box(0, -1.45, 0, .3, .3, .3, GOLD, 'metal', .785, 0, .785);
        for (const [u, v] of PIPS[5]) b.box(u * .3, -2.1 + v * .3, .59, .2, .2, .03, s < 0 ? INK : CREAM);
        for (const [u, v] of PIPS[3]) b.box(s * .59, -2.1 + v * .3, u * .3, .03, .2, .2, s < 0 ? INK : CREAM);
      });
      return { ear, s };
    });
  }

  // six arms, each two bones, a cuff, and a glove of five two-jointed fingers: all instanced
  function buildArms() {
    const g = G.arms = group(G.root);
    G.upper = many(g, 6, b => { b.box(0, 0, .5, .85, .85, 1, PORC, 'plain'); b.box(0, 0, .28, 1.02, 1.02, .2, RED, 'cloth'); b.box(0, 0, .12, 1.15, 1.15, .06, GOLD, 'metal'); });
    G.fore = many(g, 6, b => { b.box(0, 0, .5, .72, .72, 1, PORC, 'plain'); b.box(0, 0, .72, .9, .9, .1, BLUE, 'cloth'); b.box(0, 0, .83, .86, .86, .04, GOLD, 'metal'); });
    G.knob = many(g, 12, b => ball(b, 0, 0, 0, .62, PORC_D));
    G.cuff = many(g, 6, b => { b.box(0, 0, -.45, 1.7, 1.15, .75, RED, 'cloth'); b.box(0, 0, -.85, 1.95, 1.35, .2, CREAM, 'cloth'); b.box(0, .62, -.45, .34, .2, .34, GOLD, 'metal'); b.box(0, 0, -.06, 1.8, 1.2, .1, GOLD_D, 'metal'); }, { shadow: false });
    G.palm = many(g, 6, b => {
      b.box(0, 0, .7, 2.3, .85, 1.55, WHITE, 'cloth'); b.box(0, 0, .65, 2.0, 1.05, 1.3, WHITE, 'cloth'); b.box(0, -.04, -.1, 1.5, .8, .4, WHITE, 'cloth');
      for (const x of [-.55, 0, .55]) b.box(x, .535, .7, .1, .04, 1.1, SEAM);
      b.box(0, -.54, .75, 1.5, .03, 1, '#e8ecf8', 'cloth');
    }, { shadow: true });
    G.digit = many(g, 30, b => { b.box(0, 0, .53, .44, .54, .98, WHITE, 'cloth'); b.box(0, .28, .53, .08, .03, .7, SEAM); b.box(0, 0, .04, .48, .58, .1, '#8a94c0'); }, { shadow: false });
    G.tip = many(g, 30, b => { b.box(0, 0, .42, .42, .48, .74, WHITE, 'cloth'); b.box(0, 0, .86, .3, .34, .18, WHITE); b.box(0, 0, .03, .46, .52, .1, '#8a94c0'); }, { shadow: false });
  }

  /* ---------- props the moves use ---------- */
  function buildProps() {
    const r = G.root;
    G.marbles = many(r, 8, b => { ball(b, 0, 0, 0, 1.05, '#5ab8ff'); b.box(0, 0, 0, 2.2, .35, .9, WHITE, 'plain', .5, .4, .3); b.box(0, 0, 0, .9, 2.2, .3, '#ff6aa8', 'plain', .3, .2, -.5); b.box(.5, .7, .7, .45, .45, .45, WHITE); }, { shadow: true });
    G.pawns = many(r, 7, b => { pawnModel(b, '#5a3a86', GOLD); b.box(.22, 2.55, .53, .16, .16, .06, '#ff5a3a'); b.box(-.22, 2.55, .53, .16, .16, .06, '#ff5a3a'); }, { shadow: true });
    G.tumblers = many(r, 9, b => { b.box(0, .25, 0, 1.5, .5, 1.5, GOLD_D, 'metal'); b.box(0, 1, 0, .85, 1.1, .85, CREAM); b.box(0, 1.8, .25, .8, .8, 1.3, CREAM); b.box(0, 2.35, -.15, .65, .5, .55, CREAM); for (const s of [-1, 1]) b.box(s * .22, 2.75, -.2, .16, .4, .14, CREAM); for (const s of [-1, 1]) b.box(s * .42, 2.0, .7, .05, .18, .18, RED); b.box(0, 1.55, -.45, .3, 1.5, .35, PORC_D, 'fur'); }, { shadow: true });
    // her token: a little top hat playing piece with a face
    G.token = model(r, (b, l) => {
      b.box(0, .25, 0, 2.6, .5, 2.6, GOLD_D, 'metal'); b.box(0, 1.2, 0, 1.8, 1.5, 1.8, RED, 'cloth'); b.box(0, 2.05, 0, 2.7, .28, 2.7, INK); b.box(0, 2.95, 0, 1.55, 1.6, 1.55, INK); b.box(0, 2.4, 0, 1.6, .35, 1.6, GOLD, 'metal');
      for (const s of [-1, 1]) { l.box(s * .4, 1.45, .93, .4, .45, .06, WHITE); l.box(s * .4, 1.4, .97, .18, .22, .04, INK); }
      l.box(0, .85, .93, .9, .18, .06, CREAM);
    }, { shadow: true });
    G.token.visible = false;
    // cards in the hand and cards in the air
    G.cards = many(r, 16, b => { b.box(0, 0, 0, 1, .08, 1.5, CREAM); b.box(0, .06, 0, .7, .03, 1.15, RED); b.box(0, .085, 0, .34, .03, .34, GOLD, 'plain', 0, .785); b.box(0, -.06, 0, .7, .03, 1.15, BLUE); }, { mat: G.plain });
    G.ring = new THREE.Mesh(G.geo.wall, soft('#ffb02e', .7)); G.ring.frustumCulled = false; r.add(G.ring); G.ring.visible = false;
    G.ringFoot = mesh(r, G.geo.hoop, soft('#ff5a3a', .9), 0, .13, 0); G.ringFoot.rotation.x = -HALF; G.ringFoot.visible = false;
    // flat telegraphs on the floor
    G.safe = many(r, 49, b => b.box(0, 0, 0, 1, 1, 1, WHITE), { mat: soft('#ffd23d', .55) });
    G.risk = many(r, 49, b => b.box(0, 0, 0, 1, 1, 1, WHITE), { mat: soft('#ff1f4a', .3) });
    // the arrow that says which way the box will go
    G.arrow = group(r);
    model(G.arrow, (b, l) => {
      for (let k = 0; k < 3; k++) for (const s of [-1, 1]) l.box(k * 1.7 - 1.7, s * .75, 0, 2.1, .65, .4, k === 1 ? CREAM : GOLD, 'plain', 0, 0, -s * .72);
    }, { lit: G.plain, lamp: G.plainGlow });
    G.arrow.visible = false;
    // the golden marker over whatever can be hit
    const mark = G.mark = group(r);
    G.markArrow = group(mark);
    model(G.markArrow, (b, l) => {
      for (const [y, w, h] of [[1.55, .7, 1.2], [.75, 2.1, .42], [.33, 1.5, .42], [-.09, .9, .42], [-.5, .34, .4]]) { l.box(0, y, 0, w, h, .5, '#ffe14d'); l.box(0, y - .06, -.06, w + .26, h + .06, .4, '#7a3a00'); }
      l.box(-.16, 1.6, .28, .2, .9, .06, WHITE);
    }, { lit: G.plain, lamp: G.plainGlow });
    G.markRing = mesh(mark, G.geo.hoop, soft('#ffe14d', .95), 0, .14, 0); G.markRing.rotation.x = -HALF;
    G.markFill = mesh(mark, G.geo.disc, soft('#ffc83d', .22), 0, .1, 0); G.markFill.rotation.x = -HALF;
    mark.visible = false;
    // her hidden card (the cheat) and the dancing ring (the lesson)
    G.secret = group(r);
    model(G.secret, (b, l) => { b.box(0, 0, 0, 1.5, .1, 2.1, BLUE, 'cloth'); b.box(0, .07, 0, 1.15, .03, 1.7, BLUE_D); l.box(0, .1, 0, .6, .03, .6, GOLD, 'plain', 0, .785); for (const s of [-1, 1]) b.box(0, .06, s * .95, 1.5, .05, .1, CREAM); });
    G.joker = model(G.secret, (b, l) => { l.box(0, .14, 0, 1.45, .04, 2.05, CREAM); for (const [x, c] of [[-.45, RED], [0, GOLD], [.45, BLUE]]) { l.box(x, .18, -.45, .34, .03, .7, c, 'plain', 0, -x); l.box(x * 1.4, .19, -.85, .2, .03, .2, GOLD_D); } l.box(0, .18, .2, .8, .03, .7, PORC_D); for (const s of [-1, 1]) l.box(s * .18, .2, .08, .14, .03, .16, INK); l.box(0, .2, .4, .4, .03, .12, RED); });
    G.secretRing = mesh(G.secret, G.geo.hoop, soft('#c86aff', .9), 0, .12, 0); G.secretRing.rotation.x = -HALF; G.secretRing.scale.setScalar(1.7);
    G.secret.visible = false;
    G.danceRing = mesh(r, G.geo.hoop, soft('#6affc0', .7), 0, .13, 0); G.danceRing.rotation.x = -HALF; G.danceRing.visible = false;
    G.notes = many(r, 8, b => { b.box(0, 0, 0, .34, .26, .18, WHITE); b.box(.14, .45, 0, .08, .75, .1, WHITE); b.box(.3, .76, 0, .34, .14, .1, WHITE); }, { mat: G.plainGlow });
    // bits for the end
    G.shards = many(r, 110, b => { b.box(0, 0, 0, .7, .7, .22, PORC, 'plain'); b.box(.1, .05, .12, .3, .3, .05, BLUE); }, { mat: G.plain });
    G.confetti = many(r, 90, b => b.box(0, 0, 0, .34, .06, .5, WHITE), { mat: G.plainGlow });
    for (let k = 0; k < 90; k++) G.confetti.setColorAt(k, tint.set([RED, GOLD, BLUE, '#6affc0', CREAM, '#ff6aa8'][k % 6]));
    // little Tallyho, goblin sized
    const tiny = G.tiny = group(r);
    model(tiny, (b, l) => {
      for (let k = 0; k < 6; k++) b.box((k - 2.5) * .19, .28, (k & 1) * .05, .19, .56, .7 - (k & 1) * .1, k & 1 ? FELT : PORC, 'cloth');
      b.box(0, .7, 0, .5, .4, .36, RED, 'cloth'); b.box(0, .93, 0, .66, .1, .5, CREAM); b.box(0, 1.33, 0, .72, .68, .58, PORC); b.box(0, 1.74, -.05, .8, .22, .66, HAIR, 'fur'); b.box(0, 1.33, -.3, .8, .7, .14, HAIR, 'fur');
      for (const s of [-1, 1]) { l.box(s * .16, 1.4, .3, .15, .2, .02, BLUE); b.box(s * .24, 1.2, .29, .13, .1, .02, ROUGE); b.box(s * .45, 1.05, 0, .16, .16, .14, s < 0 ? CREAM : RED); }
      b.box(0, 1.15, .3, .16, .08, .02, RED);
      b.box(0, 1.93, 0, .5, .12, .4, GOLD_D, 'metal'); b.box(0, 2.1, 0, .16, .3, .16, CREAM); l.box(0, 2.34, 0, .06, .2, .06, GOLD); for (const s of [-1, 1]) b.box(s * .18, 2.04, 0, .12, .2, .12, s < 0 ? INK : RED);
    }, { shadow: true });
    G.tinyHands = many(tiny, 6, b => { b.box(0, 0, 0, .2, .2, .2, WHITE, 'cloth'); b.box(0, .12, 0, .2, .08, .1, WHITE); b.box(0, -.12, 0, .18, .06, .18, RED); });
    tiny.visible = false;
  }

  /* =====================================================================
     posing her
     ===================================================================== */
  const HAND = () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, curl: .2, spread: .1, size: 1 });
  const P = { hands: [0, 1, 2, 3, 4, 5].map(HAND) }, Q = { hands: [0, 1, 2, 3, 4, 5].map(HAND) };
  const HKEYS = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'curl', 'spread', 'size'];
  const BKEYS = ['hx', 'hy', 'hz', 'pitch', 'yaw', 'roll', 'mouth', 'brow', 'lids', 'lean', 'sink', 'bz', 'fold'];
  function setHand(i, x, y, z, k, o) {
    const h = P.hands[i];
    h.x = lerp(h.x, x, k); h.y = lerp(h.y, y, k); h.z = lerp(h.z, z, k);
    if (o) for (const key in o) h[key] = lerp(h[key], o[key], k);
  }
  function idlePose(t) {
    const who = ctx.party().find(q => q.alive) ?? { x: 0, z: 6 };
    Object.assign(P, {
      hx: Math.sin(t * .6) * .7, hy: 9.3 + Math.sin(t * 1.4) * .22, hz: BZ + 2.6, pitch: .14 + Math.sin(t * .9) * .03, yaw: clamp(Math.atan2(who.x, who.z - BZ) * .55, -.35, .35), roll: Math.sin(t * .75) * .07,
      mouth: .08 + Math.max(0, Math.sin(t * 2.2)) * .06, brow: .2, lids: .1, lean: Math.sin(t * .8) * .025, sink: 0, bz: BZ, fold: 0, lookX: who.x, lookZ: who.z, shock: 0, dizzy: 0
    });
    const beat = Math.floor(t * 168 / 60);
    for (let i = 0; i < 6; i++) {
      const s = i & 1 ? 1 : -1, row = i >> 1, h = P.hands[i];
      if (row === 0) Object.assign(h, { x: s * (10.6 + Math.sin(t * 1.1 + i) * .5), y: 12.4 + Math.sin(t * 1.7 + i * 2) * .9, z: -17.5, yaw: -s * .35, pitch: -1.15 + Math.sin(t * 2 + i) * .12, roll: s * .25 + Math.sin(t * 1.3) * .2, curl: .15 + .1 * Math.sin(t * 3 + i), spread: .28, size: 1.25 });
      else if (row === 1) Object.assign(h, { x: s * 10.8, y: 5.4 + Math.sin(t * 2.3 + i) * .5, z: -12.5, yaw: -s * .55, pitch: -.15, roll: -s * .3, curl: .25 + ((beat + i) % 4 === 0 ? .5 : 0), spread: .16, size: 1.2 });
      else Object.assign(h, { x: s * 6.6, y: 1.75 + Math.max(0, Math.sin(t * 5.6 + i)) * (Math.sin(t * .7) > .5 ? .35 : 0), z: CZ - H - 1.6, yaw: -s * .12, pitch: .22, roll: -s * .06, curl: .42 + Math.max(0, Math.sin(t * 2.6 + i * 1.7)) * .12, spread: .3, size: 1.2 });
    }
  }
  function movePose(t) {
    const m = S.move;
    const windM = WARN.M[ph()];
    if (m === MOVE.flick) {                        // a finger cocks, then snaps
      const w = windM, i = S.ax > 0 ? 3 : 2, up = ramp(t, 0, w * .45), go = ramp(t, w - .08, w + .08), back = ramp(t, w + .45, w + .9), x = sliding() ? cellX(colOf(S.ax)) : S.ax * .35;
      setHand(i, x, 2.2, CZ - H - 1.2, up * (1 - back), { pitch: .08, yaw: sliding() ? 0 : Math.atan2(S.ax - x, S.az - (CZ - H)), roll: 0, curl: lerp(1.15, -.2, go), size: 1.45, spread: .12 });
      P.brow = lerp(P.brow, 1, up * (1 - back)); P.lookX = S.ax; P.lookZ = S.az;
    } else if (m === MOVE.clap) {                  // two gloves rise at the sides and slam together
      const w = WARN.H[ph()], up = ramp(t, 0, w * .5), go = clamp((t - w + .16) / .16, 0, 1) ** 2, back = ramp(t, w + .5, w + 1), z = sliding() ? cellZ(rowOf(S.az)) : S.az;
      for (const s of [-1, 1]) {
        const i = s < 0 ? 2 : 3;
        setHand(i, s * (H + 3.2 + Math.sin(t * 30) * .12 * up * (1 - go)), 3.4, z, up * (1 - back), { yaw: -s * HALF, pitch: .05, roll: s * .5, curl: .08, spread: .3, size: 1.5 });
        setHand(i, s * 4.3, 1.5, z, go * (1 - back), { roll: s * .2 });
      }
      P.brow = lerp(P.brow, 1, up * (1 - back)); P.mouth += .3 * up * (1 - back); P.lookX = 0; P.lookZ = z;
    } else if (m === MOVE.hop) {                   // she points her token along
      const up = ramp(t, 0, .5), back = ramp(t, windM + 1.3, windM + 1.8);
      setHand(1, S.ax * .7 + 3, 9, -9, up * (1 - back), { yaw: -.3, pitch: .45 + Math.sin(t * 11) * .25, roll: .4, curl: .75, size: 1.3 });
      P.mouth += .2 * up * (1 - back); P.lookX = S.ax; P.lookZ = S.az;
    } else if (m === MOVE.cards) {                 // she riffles and fans
      const up = ramp(t, 0, .6), go = ramp(t, .95, 1.15), back = ramp(t, 1.8, 2.4);
      setHand(2, -2.2, 5.2, CZ - H - 3.5, up * (1 - back), { yaw: .5 - go * .9, pitch: -.35, roll: -.5, curl: .55, spread: .3, size: 1.35 });
      setHand(3, 2.2 + Math.sin(t * 40) * .25 * (1 - go) - go * 3.5, 4.4, CZ - H - 3.2, up * (1 - back), { yaw: -.3, pitch: .1, roll: .2, curl: .3 + Math.sin(t * 34) * .25 * (1 - go), size: 1.3 });
      P.hy -= .7 * up * (1 - back); P.pitch += .12 * up * (1 - back); P.lookX = S.ax; P.lookZ = S.az;
    } else if (m === MOVE.stand) {                 // a rule card goes up
      const up = ramp(t, 0, .4), back = ramp(t, WARN.Q[ph()] + .35, WARN.Q[ph()] + .8);
      setHand(0, -6.5, 14 + Math.sin(t * 14) * .2, -13, up * (1 - back), { yaw: .2, pitch: -1.4, roll: 0, curl: .3, size: 1.35 });
      setHand(3, S.ax * .5 + 2, 6.5, S.az - 8, up * (1 - back), { yaw: -.2, pitch: .75, roll: 0, curl: .9, size: 1.35 });
      P.brow = lerp(P.brow, .9, up); P.mouth += (.35 + Math.sin(t * 18) * .15) * up * (1 - back); P.lookX = S.ax; P.lookZ = S.az;
    } else if (m === MOVE.thump) {                 // fist up, board rattles
      const w = windM, up = ramp(t, 0, w * .6), go = clamp((t - w + .14) / .14, 0, 1) ** 2, back = ramp(t, w + .9, w + 1.6), [cx, cz] = thumpAt(), i = cx > 0 ? 5 : 4;
      setHand(i, cx + Math.sin(t * 38) * .2 * up * (1 - go), 9.5, cz - 1.5, up * (1 - back), { yaw: 0, pitch: -.3, roll: 0, curl: 1.35, spread: 0, size: 1.75 });
      setHand(i, cx, 1.35, cz, go * (1 - back), { pitch: .2 });
      P.brow = 1; P.lean += .08 * go * (1 - back); P.mouth += .35 * up * (1 - back); P.lookX = cx; P.lookZ = cz;
    } else if (m === MOVE.march) {                 // she sends them off with two fingers
      const w = marchWind(), up = ramp(t, 0, w * .5), go = ramp(t, w - .1, w + .15), back = ramp(t, w + 1.2, w + 1.9);
      for (const s of [-1, 1]) { const i = s < 0 ? 0 : 1; setHand(i, s * 8, 11 - go * 6, -11 + go * 3, up * (1 - back), { pitch: -1.2 + go * 1.5, curl: go * .2, size: 1.3, yaw: 0 }); }
      P.brow = lerp(P.brow, .8, up); P.mouth += .4 * go * (1 - back); P.pitch -= .12 * up * (1 - go);
    } else if (m === MOVE.turn) {                  // two gloves take hold of the box and roll it
      const d = turnDir(S.seed, S.faceNo), up = ramp(t, 0, .8), back = ramp(t, ARROW + ROLL, ARROW + ROLL + .6), a = tumbleTilt(), c = Math.cos(a), s_ = Math.sin(a), liftY = H * (Math.abs(c) + Math.abs(s_));
      for (const s of [-1, 1]) {
        const i = s < 0 ? 2 : 3, px = s * (H + 1.1), py = (s * d > 0 ? -5 : 4) + Math.sin(t * 31) * .12 * (t < ARROW ? 1 : 0);
        setHand(i, px * c - py * s_, px * s_ + py * c + liftY, CZ - H - .2, up * (1 - back), { yaw: -s * .2, pitch: .05, roll: a - s * HALF, curl: .95, spread: .1, size: 1.8 });
      }
      P.brow = 1; P.mouth += .5 * ramp(t, ARROW, ARROW + .4) * (1 - back); P.roll += a * .22; P.hx += d * .9 * ramp(t, 0, 1) * (1 - ramp(t, ARROW, ARROW + ROLL)); P.lookX = -d * 6; P.lookZ = 4;
    } else if (m === MOVE.sweep) {                 // all six gloves spread, then sweep the board
      const up = ramp(t, 0, 1), go = ramp(t, SWEEP - .15, SWEEP + .3), back = ramp(t, SWEEP + .6, SWEEP + 1.2);
      for (let i = 0; i < 6; i++) {
        const s = i & 1 ? 1 : -1, row = i >> 1;
        setHand(i, s * (12.5 - row * 2.2), 14 - row * 4.2 + Math.sin(t * 25 + i) * .14 * up, -12 + row * 1.4, up * (1 - back), { pitch: -1.35, yaw: -s * .3, roll: s * .2, curl: -.1, spread: .42, size: 1.35 });
        setHand(i, -s * (2 + row * 1.5), 2.2, CZ - 4 + row * 4.6, go * (1 - back), { pitch: .15, yaw: -s * HALF, roll: 0, curl: .3 });
      }
      P.hy += 1.2 * up * (1 - back); P.mouth += .9 * up * (1 - back); P.brow = 1; P.pitch -= .18 * up * (1 - go);
    } else if (m === MOVE.recover) {               // back on her feet, and cross about it
      const up = ramp(t, 0, .5), roar = ramp(t, .6, .9) * (1 - ramp(t, 1.4, 1.8));
      P.hy += .8 * roar; P.mouth += .9 * roar; P.brow = lerp(P.brow, 1, up); P.roll += Math.sin(t * 30) * .09 * roar; P.pitch -= .2 * roar;
      for (let i = 0; i < 4; i++) { const h = P.hands[i]; h.y += 2.5 * roar; h.curl += roar; }
    }
  }
  function slumpPose(k, t) {                       // MISS A TURN: face down on the board
    const [wx, wz] = weakAt(), s = weakSide();
    P.hx = lerp(P.hx, wx + Math.sin(t * 2.4) * .15, k); P.hy = lerp(P.hy, 3.2, k); P.hz = lerp(P.hz, wz - 4.6, k); P.pitch = lerp(P.pitch, .12, k); P.yaw = lerp(P.yaw, -s * .2, k); P.roll = lerp(P.roll, s * .26 + Math.sin(t * 3) * .04, k);
    P.mouth = lerp(P.mouth, .65, k); P.brow = lerp(P.brow, -.9, k); P.lean = lerp(P.lean, .34, k); P.sink = lerp(P.sink, 1.4, k); P.bz = lerp(P.bz, BZ + 3.5, k); P.dizzy = k > .5 ? 1 : 0;
    for (let i = 2; i < 6; i++) {
      const side = i & 1 ? 1 : -1, row = (i >> 1) - 1;
      setHand(i, wx * .4 + side * (7.6 - row * 1), .75 + row * .1, CZ - H + (row ? -.8 : 1.6), k, { yaw: side * .5, pitch: 0, roll: 0, curl: .05 + Math.max(0, Math.sin(t * 4 + i)) * .15, spread: .35, size: 1.3 });
    }
    for (let i = 0; i < 2; i++) { const side = i ? 1 : -1; setHand(i, side * 10, 8 + Math.sin(t * 2 + i) * .4, -13, k, { pitch: .5, roll: side * .8, curl: .6 }); }
  }
  function transitionPose(t) {
    if (S.phase === 2) {                           // she shuts the lid
      const up = ramp(t, 0, .8), shut = ramp(t, 1.5, 2.3), rel = ramp(t, 3, 3.8);
      for (const s of [-1, 1]) { const i = s < 0 ? 2 : 3; setHand(i, s * (H + 1.5), lerp(1.5, H * 1.5, ramp(t, .6, 2.2)), CZ - H - .5, up * (1 - rel), { curl: .9, roll: -s * HALF, pitch: 0, size: 1.8 }); }
      setHand(0, -5, lerp(24, H * 2 + .8, shut), CZ - H - 1, up * (1 - rel), { pitch: .2, curl: .4, size: 1.7 }); setHand(1, 5, lerp(24, H * 2 + .8, shut), CZ - H - 1, up * (1 - rel), { pitch: .2, curl: .4, size: 1.7 });
      P.mouth += .8 * ramp(t, .3, .7) * (1 - ramp(t, 1.6, 2)); P.brow = 1;
    } else if (S.phase === 3) {                    // a new rule, with a flourish
      const up = ramp(t, 0, .7), snap = ramp(t, 1.9, 2.1), rel = ramp(t, 3, 3.8);
      for (let i = 0; i < 6; i++) { const s = i & 1 ? 1 : -1, row = i >> 1; setHand(i, s * (11 - row * 2), 13 - row * 4, -12, up * (1 - rel), { pitch: -1.35, curl: snap, spread: .4 * (1 - snap), size: 1.35 }); }
      P.mouth += .9 * ramp(t, .4, .8) * (1 - ramp(t, 2.4, 3)); P.brow = 1; P.roll += Math.sin(t * 6) * .12 * up * (1 - rel);
    }
  }
  function introPose(k, t) {                        // six gloves creep over the rim, then her face unfolds like a board
    const order = [4, 5, 2, 3, 0, 1];
    order.forEach((i, n) => {
      const h = P.hands[i], a = ramp(k, .03 + n * .07, .15 + n * .07), crawl = Math.sin(a * Math.PI), s = i & 1 ? 1 : -1;
      const x = h.x, y = h.y, z = h.z, set = ramp(k, .48, .7);
      h.x = lerp(s * (5.5 + n * .5), x, set); h.z = lerp(lerp(CZ - H - 5, CZ - H - .4, a), z, set); h.y = lerp(lerp(-9, 1.6, a) + crawl * 2.5, y, set);
      h.pitch = lerp(lerp(-.6, .45, a), h.pitch, set); h.curl = lerp(.9 - crawl * .9 + Math.sin(t * 9 + i) * .2, h.curl, set); h.roll *= set; h.yaw *= set;
    });
    const rise = ramp(k, .4, .62), open = ramp(k, .5, .76), roar = ramp(k, .78, .86) * (1 - ramp(k, .93, 1));
    P.hy = lerp(-8, P.hy, rise) + 1.2 * roar; P.fold = (1 - open) * 1.45; P.lids = lerp(1, P.lids, ramp(k, .76, .8)); P.sink = lerp(16, 0, ramp(k, .42, .7)); P.mouth += .85 * roar; P.brow = lerp(P.brow, 1, roar); P.roll *= open; P.yaw *= open; P.pitch = lerp(0, P.pitch, open) - .1 * roar;
  }
  function finisherPose(t) {
    if (S.pick === 2) {                            // she is dancing and cannot stop
      const beat = t * 168 / 60 * Math.PI;
      P.hx = Math.sin(beat / 2) * 2.6; P.hy = 11.2 + Math.abs(Math.sin(beat)) * .9; P.hz = BZ + 3; P.roll = Math.sin(beat / 2) * .26; P.mouth = .5; P.brow = .1; P.lids = .55; P.dizzy = 0; P.sink = 0; P.lean = Math.sin(beat / 2) * .1; P.bz = BZ;
      for (let i = 0; i < 6; i++) { const s = i & 1 ? 1 : -1, row = i >> 1, h = P.hands[i]; Object.assign(h, { x: s * (10 - row * 1.3) + Math.sin(beat / 2 + row) * 1.6, y: 13 - row * 4.4 + Math.sin(beat + row * 2 + (s > 0 ? Math.PI : 0)) * 1.4, z: -13 + row, pitch: -1.2, yaw: 0, roll: Math.sin(beat / 2 + i) * .5, curl: .2, spread: .35, size: 1.3 }); }
    } else if (S.pick === 1) { P.brow = -1; P.mouth = .7; P.hx += Math.sin(t * 28) * .2; P.lids = 0; P.shock = 1; }
  }

  function applyHand(i, q, t) {
    const s = i & 1 ? 1 : -1, row = i >> 1, size = q.size;
    // shoulder in the world (the torso leans and sways)
    v1.set(s * (3.7 - row * .45), 3.6 - row * 1.35, -.1 - row * .35); G.torso.localToWorld(v1);
    q1.setFromEuler(e1.set(q.pitch, q.yaw, q.roll, 'YXZ'));
    const wrist = v2.set(q.x, q.y, q.z), d = v1.distanceTo(wrist), bow = clamp(7.5 - d * .22, 2, 6);
    const elbow = v3.copy(v1).lerp(wrist, .5); elbow.x += s * bow * (row === 2 ? 1 : .8); elbow.y += bow * (row === 0 ? .7 : row === 1 ? .2 : .5); elbow.z += row === 2 ? -1 : 0;
    const wx = wrist.x, wy = wrist.y, wz = wrist.z, ex = elbow.x, ey = elbow.y, ez = elbow.z, sx = v1.x, sy = v1.y, sz = v1.z;
    const bone = (inst, ax, ay, az, bx, by, bz, thick) => {
      G.aim.position.set(ax, ay, az); G.aim.lookAt(bx, by, bz);
      inst.setMatrixAt(i, m1.compose(v4.set(ax, ay, az), G.aim.quaternion, v3.set(thick, thick, Math.hypot(bx - ax, by - ay, bz - az))));
    };
    bone(G.upper, sx, sy, sz, ex, ey, ez, 1);
    // the forearm stops at the cuff
    v4.set(0, 0, -.8 * size).applyQuaternion(q1);
    bone(G.fore, ex, ey, ez, wx + v4.x, wy + v4.y, wz + v4.z, 1);
    put(G.knob, i * 2, sx, sy, sz, 0, 0, 0, 1.1); put(G.knob, i * 2 + 1, ex, ey, ez, 0, 0, 0, .9);
    q1.setFromEuler(e1.set(q.pitch, q.yaw, q.roll, 'YXZ'));
    const palm = m2.compose(v4.set(wx, wy, wz), q1, v3.set(size, size, size));
    G.palm.setMatrixAt(i, palm); G.cuff.setMatrixAt(i, palm);
    for (let f = 0; f < 5; f++) {                  // four fingers and a thumb
      const thumb = f === 4, k = i * 5 + f, curl = q.curl * (i === 2 || i === 3 ? (S.move === MOVE.flick && f === 1 ? 1 : S.move === MOVE.flick ? .5 : 1) : 1) + (thumb ? 0 : Math.sin(t * 3 + k) * .05);
      if (thumb) m3.compose(v4.set(-s * 1.12, -.12, .35), q2.setFromEuler(e1.set(curl * .45, -s * (.85 + q.spread), 0, 'YXZ')), v3.set(1.1, 1.05, .9));
      else m3.compose(v4.set((f - 1.5) * .6, 0, 1.45), q2.setFromEuler(e1.set(curl * .85, (f - 1.5) * (q.spread * .5 + .09), 0, 'YXZ')), v3.set(1, 1, f === 0 ? .92 : f === 3 ? .82 : f === 1 ? 1.08 : 1.14));
      m3.premultiply(palm); G.digit.setMatrixAt(k, m3);
      m1.compose(v4.set(0, 0, 1), q2.setFromEuler(e1.set(curl * .95, 0, 0)), one);
      G.tip.setMatrixAt(k, m1.premultiply(m3));
    }
  }

  function applyPose(dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-16 * dt), t = L.clock;
    for (const key of BKEYS) Q[key] = snap || Q[key] === undefined ? P[key] : Q[key] + (P[key] - Q[key]) * k;
    P.hands.forEach((h, i) => { for (const key of HKEYS) Q.hands[i][key] = snap || !L.posed ? h[key] : Q.hands[i][key] + (h[key] - Q.hands[i][key]) * k; });
    L.posed = true;
    const head = G.head, size = L.flashed ? 1.07 : 1.02;                  // and her head jolts
    head.position.set(Q.hx, Q.hy, Q.hz); head.rotation.set(Q.pitch, Q.yaw, Q.roll); head.scale.setScalar(size);
    G.halves[0].rotation.y = -Q.fold; G.halves[1].rotation.y = Q.fold;
    G.body.position.set(Q.hx * .28, -1.35 - Q.sink, Q.bz);
    G.body.rotation.set(Q.lean, Q.hx * .025, -Q.hx * .012);
    G.torso.rotation.set(Q.lean * .5, 0, Math.sin(t * .9) * .02 - Q.hx * .01);
    G.body.updateMatrixWorld(true);
    // the head never leaves its neck: a stretchy one fills the gap
    v1.set(0, 4.9, 0); G.torso.localToWorld(v1); v2.set(0, -2.4, -.6).applyEuler(head.rotation).add(head.position);
    G.neck.position.copy(v1); G.neck.lookAt(v2); G.neck.scale.set(1, 1, Math.max(.1, v1.distanceTo(v2)));
    // gown leaves breathe
    for (let n = 0; n < 12; n++) {
      const a = -Math.PI + (n + .5) / 12 * TAU, sway = Math.sin(t * 2.2 + n * 1.3) * .04, flare = .2 + sway + (turning() ? .12 * Math.sin(Math.PI * rollNow()) : 0);
      put(n & 1 ? G.leafB : G.leafA, n >> 1, Math.sin(a) * 2.75, 5.35, Math.cos(a) * 2.1, -flare, a, 0, 1.05);
    }
    for (let n = 0; n < 13; n++) {
      const u = n / 12 - .5, a = u * 3.9, ripple = Math.sin(t * 4 + n * .9) * .06 + (S.move === MOVE.cards ? Math.sin(t * 30 + n) * .1 : 0);
      put(n & 1 ? G.ruffK : G.ruffR, n >> 1, Math.sin(u * 3) * 2.2, 3.75 - Math.abs(u) * .7, -.55 - Math.abs(u) * .8, -.28 + ripple, u * .7, -a * .62, 1.3);
    }
    // the face
    const lids = clamp(Math.max(Q.lids, Math.sin(t * 1.3) > .985 ? 1 : 0), 0, 1), open = Q.fold < .5;
    const lx = P.shock ? Math.sin(t * 40) * .1 : clamp((P.lookX - Q.hx) * .035, -.32, .32), ly = clamp((P.lookZ + 8) * .004 - .12, -.2, .1);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, ex = s * 1.45;
      if (open && !P.dizzy) put(G.iris, i, ex + lx, .72 + ly, 1.46, 0, 0, 0, P.shock ? .65 : 1); else hide(G.iris, i);
      if (open && !P.dizzy) put(G.lids, i, ex, .72 + .76, 1.7, 0, 0, 0, 1, .08 + lids * 1.3, 1); else hide(G.lids, i);
      if (open && P.dizzy) put(G.cross, i, ex, .72, 1.82, 0, 0, 0, 1); else hide(G.cross, i);
      put(G.brows, i, s * 1.5, 2.05 + (Q.brow < 0 ? .35 : 0) + Math.sin(t * 1.9 + s) * .05, 1.55, 0, s < 0 ? Math.PI : 0, Q.brow * (Q.brow > 0 ? .34 : .3), 1);
    }
    G.jaw.position.y = -1.62 - clamp(Q.mouth, 0, 1.1) * .75;
    G.mouth.scale.set(.75 + Math.min(.4, Q.mouth * .4), clamp(Q.mouth, .02, 1.1) * .95, 1); G.mouth.position.y = -1.62 - clamp(Q.mouth, 0, 1.1) * .34; G.mouth.visible = Q.mouth > .12;
    const hurt = S.phase >= 4 ? 3 : S.phase - 1;
    G.cracks.forEach((c, i) => { c.visible = i < hurt && !(S.trans && i === hurt - 1 && TR[S.phase] - S.trans < 1.4) && Q.fold < .1; });
    G.ears.forEach(e => { e.ear.rotation.z = -Q.roll + Math.sin(t * 3.1 + e.s) * .14; e.ear.rotation.x = -Q.pitch + Math.sin(t * 2.3 + e.s * 2) * .12; e.ear.rotation.y = Math.sin(t * .9 + e.s) * .5; });
    G.crown.rotation.z = Math.sin(t * 2.6) * .03 + (P.dizzy ? Math.sin(t * 4) * .12 : 0); G.crown.position.y = 4.45 + (P.dizzy ? .25 + Math.abs(Math.sin(t * 5)) * .25 : 0);
    for (let i = 0; i < 6; i++) applyHand(i, Q.hands[i], t);
    for (const inst of [G.upper, G.fore, G.palm, G.cuff, G.digit, G.tip]) inst.instanceMatrix.needsUpdate = true;
  }

  /* =====================================================================
     the set: box, die, props and telegraphs
     ===================================================================== */
  function tally(n) {
    for (let k = 0; k < 80; k++) {
      if (k >= n) { hide(G.tally, k); continue; }
      const s = k < 40 ? -1 : 1, j = k % 40, five = j % 5 === 4, gx = (j / 5 | 0) % 4, gy = (j / 5 | 0) / 4 | 0;
      const x = s * 15.5 - 3.4 + gx * 2.25 + (five ? -.75 : (j % 5) * .4 - .6), y = 18.2 - gy * 3.6;
      put(G.tally, k, x, y, .55, 0, 0, five ? 1.05 : (rnd(k) - .5) * .14, 1, five ? 1.35 : 1, 1);
    }
  }
  function placeBox() {
    const phase = S.phase, T = phase > 1 ? TR[phase] - S.trans : 9;
    let angle = 0, sides = 0, lidDown = 0, lift = 0, show = false, away = 0;
    if (phase === 2) {
      show = true; angle = drumAngle(); sides = ramp(T, .5, 2.1); lidDown = ramp(T, 1.4, 2.6);
      const a = tumbleTilt(); lift = H * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) - H;
      if (turning() && S.t < ARROW) { const shake = Math.sin(S.t * 34) * .012 * ramp(S.t, .5, ARROW); angle += shake; lift += H * Math.abs(Math.sin(shake)) + .02; }
    } else if (phase === 3 && S.trans && T < 2.6) {
      show = true; away = ramp(T, .9, 2.4); angle = turnSum(S.seed, S.faceNo) * HALF * (1 - ramp(T, 0, .9)); sides = 1 - away; lidDown = 1 - away;
    }
    G.drum.position.set(0, H + lift, CZ);
    G.drum.rotation.z = angle;
    const settled = phase === 2 && !S.trans;
    G.faces.forEach((f, i) => {
      const up = Math.cos(i * HALF + angle);        // 1: it is the floor, -1: it is the ceiling
      f.g.visible = show ? true : i === 0;
      if (f.hazards) f.hazards.visible = phase === 2 && (T > 2.6 || (S.trans && T > 2.2 && Math.sin(L.clock * 24) > -.3));
      f.fade.value = show ? clamp((-up - .55) / .4, 0, 1) * (settled || phase === 2 && T > 2.9 ? 1 : ramp(T, 2.4, 2.9)) : 0;
      // walls hinge up out of the table, the lid comes down
      const wall = i === 1 || i === 3, lid = i === 2;
      f.hinge.position.set(0, 0, 0);
      if (show && wall && sides < 1) { const s = i === 1 ? 1 : -1; f.g.position.set(s * H * (1 - sides) * .9, -H + .035 - (1 - sides) * 6, 0); f.g.visible = sides > .02; }
      else if (show && lid && lidDown < 1) { f.g.position.set(0, -H + .035 - (1 - lidDown) * 16, 0); f.g.visible = lidDown > .02; f.fade.value = ramp(lidDown, .7, 1); }
      else f.g.position.set(0, -H + .035, 0);
    });
    G.frame.visible = show && sides > .15;
    G.frame.scale.set(1, 1, 1); G.frame.position.y = -(1 - Math.min(sides, lidDown)) * 2;
    G.rim.visible = !show || sides < .5;
    G.lid.position.y = -5 + (phase === 2 ? -30 * ramp(T, .4, 2) : phase === 3 && S.trans ? -30 * (1 - ramp(T, 1.6, 3.2)) : 0);
    G.shade.position.y = .055 + lift; G.shade.visible = !turning();
  }
  function placeGlass() {
    const phase = S.phase, T = phase === 3 || phase === 4 ? TR[phase] - S.trans : 9;
    const k = phase === 3 ? ramp(T, 2.2, 3.2) : phase === 4 ? 1 - ramp(T, 0, 1.2) : 0, pegUp = phase === 3 ? ramp(T, 2.6, 3.5) : phase === 4 ? 1 - ramp(T, 0, .8) : 0;
    G.glass.visible = k > .01;
    if (G.glass.visible) {
      G.glassSheet.material.opacity = .24 * k;
      for (let n = 0; n <= 7; n++) { const u = -C * 3.5 + n * C; put(G.glassLines, n, u * 1, .074, -C * 3.5 * (1 - k), 0, 0, 0, .07, .015, C * 7 * k); put(G.glassLines, n + 8, -C * 3.5 * (1 - k), .078, u, 0, 0, 0, C * 7 * k, .015, .07); }
      for (let n = 0; n < 6; n++) { const u = ((L.clock * .12 + n / 6) % 1) * 2 - 1, off = (rnd(n) - .5) * 12; put(G.shine, n, u * 6 + off * .4, .082, -u * 4 + off, 0, .785, 0, .1 + rnd(n, 2) * .12, .01, (1 - Math.abs(u)) * 3.5 * k); }
    }
    const pegs = [...obstacles(S.seed).pegs];
    for (let n = 0; n < 8; n++) {
      if (n >= pegs.length || pegUp <= 0) { hide(G.pegs, n); continue; }
      put(G.pegs, n, cellX(pegs[n] % 7), (pegUp - 1) * 2.7, cellZ(pegs[n] / 7 | 0), 0, 0, 0, 1);
    }
  }

  function placeDie(dt) {
    const d = G.die, t = L.clock;
    // did it just tip? (works the same on every device)
    const now = [S.di, S.dj, S.df];
    if (L.die && (L.die[0] !== now[0] || L.die[1] !== now[1] || L.die[2] !== now[2])) {
      const [i, j, f] = L.die, dir = DIRS.findIndex(([a, b]) => i + a === now[0] && j + b === now[1]);
      if (dir >= 0 && ORI.next[f][dir] === now[2] && !L.wasTurning) { L.tip = { i, j, f, dir, t: 0 }; tone(180, 90, .12, 'square', .1); }
      else L.tip = null;
    }
    L.die = now; L.wasTurning = turning();
    let x = dieX(), y = (C - .04) / 2 + .06, z = dieZ(), lean = 0, leanDir = -1;
    d.quaternion.copy(ORI.quats[S.df]);
    if (L.tip) {                                    // roll about the bottom edge
      const a = L.tip, k = ease(a.t / .34), [ax, az] = DIRS[a.dir];
      a.t += dt;
      const px = cellX(a.i) + ax * C / 2, pz = cellZ(a.j) + az * C / 2, ang = k * HALF;
      q1.setFromAxisAngle(v1.set(az, 0, -ax), ang);
      v2.set(cellX(a.i) - px, y, cellZ(a.j) - pz).applyQuaternion(q1);
      x = px + v2.x; y = v2.y; z = pz + v2.z;
      d.quaternion.copy(q1).multiply(ORI.quats[a.f]);
      if (a.t >= .34) { L.tip = null; ctx.shake(.14); ctx.emit(dieX(), .2, dieZ(), ['#fff6e4', '#e8dcc0'], { n: 16, speed: 4, up: 2, size: .18 }); tone(90, 40, .18, 'square', .14); }
    } else if (turning()) {                         // it tumbles with the box
      const dir = turnDir(S.seed, S.faceNo), [ni, , , n] = tumbleDie(S.di, S.dj, S.df, dir, floorFace(S.seed, S.faceNo + 1), S.seed), k = rollNow(), e = ease(k);
      x = lerp(dieX(), cellX(ni), e); y += drumFloor(x, tumbleTilt()) + Math.sin(Math.PI * k) * 2.6;
      q1.setFromAxisAngle(zAxis, dir * n * HALF * e);
      d.quaternion.copy(q1).multiply(ORI.quats[S.df]);
    } else {                                        // it leans while somebody pushes
      let best = 0;
      for (let k = 0; k < 4; k++) if ((L.push?.[k] ?? 0) > best) { best = L.push[k]; leanDir = k; }
      lean = Math.min(1, best / .5) * .2;
      if (lean > 0 && leanDir >= 0 && !dieStop(S.di + DIRS[leanDir][0], S.dj + DIRS[leanDir][1])) {
        const [ax, az] = DIRS[leanDir], px = x + ax * C / 2, pz = z + az * C / 2;
        q1.setFromAxisAngle(v1.set(az, 0, -ax), lean);
        v2.set(x - px, y, z - pz).applyQuaternion(q1); x = px + v2.x; y = v2.y; z = pz + v2.z;
        d.quaternion.premultiply(q1);
      }
    }
    d.position.set(x, y, z);
    // what each tip would show
    const show = !S.trans && !S.win && S.phase < 4 && !turning() && S.move !== MOVE.recover && !L.tip && !L.dead;
    let used = 0, near = false;
    for (let k = 0; k < 4; k++) {
      const [ax, az] = DIRS[k], ni = S.di + ax, nj = S.dj + az, nf = ORI.next[S.df][k], n = ORI.top[nf];
      if (!show || dieStop(ni, nj)) { hide(G.ghostPads, k); hide(G.ghostGold, k); continue; }
      const gx = cellX(ni), gz = cellZ(nj), good = n === S.want;
      near ||= good;
      put(G.ghostPads, k, gx, .075, gz);
      if (good) put(G.ghostGold, k, gx, .105, gz, 0, 0, 0, 1 + Math.sin(t * 7) * .04); else hide(G.ghostGold, k);
      for (const [u, v] of PIPS[n]) { put(G.ghostPips, used, gx + u * .5, .1, gz + v * .5); G.ghostPips.setColorAt(used, tint.set(good ? '#ffd23d' : '#150d20')); used++; }
    }
    for (let k = used; k < 24; k++) hide(G.ghostPips, k);
    G.ghostPips.instanceColor.needsUpdate = true;
    G.dieGlow.visible = show && (near || ORI.top[S.df] === S.want);
    G.dieGlow.position.set(dieX(), .12, dieZ()); G.dieGlow.scale.setScalar(2.05 + Math.sin(t * 6) * .12);
    // her losing number, twice over
    const want = !L.dead && S.phase < 4 && !(S.trans > 0) && !L.intro && !S.win;
    G.signs.forEach((sign, n) => {
      sign.visible = want;
      if (!want) return;
      if (n === 0) sign.position.set(x, C + 2.3 + Math.sin(t * 3) * .12, z - .2);
      else sign.position.set(Q.hx + 7.3, Math.min(14.6, Q.hy + 3), Q.hz + 2.2);
      sign.rotation.set(-.45, 0, Math.sin(t * 2 + n) * .07);
      if (sign.shown !== S.want) {
        sign.shown = S.want;
        for (let k = 0; k < 6; k++) { const p = PIPS[S.want][k]; if (p) put(sign.pips, k, p[0] * .55, p[1] * .55, .08, 0, 0, 0, 1); else hide(sign.pips, k); }
      }
    });
  }

  // cards, marbles, pawns, the ring front, the sweep squares and the arrow: all from the move clock
  function placeProps() {
    const t = S.t, clock = L.clock, m = S.trans || L.dead || L.intro ? 0 : S.move;
    // her token, hopping
    G.token.visible = m === MOVE.hop;
    if (G.token.visible) {
      const w = WARN.M[ph()], pts = [[S.ax * .3, CZ - H - 1.5], [S.ax, S.az], [S.bx, S.bz], hopThird()], times = [0, w, w + .55, w + 1.1];
      let k = 0; while (k < 2 && t > times[k + 1]) k++;
      const u = clamp((t - Math.max(times[k], k ? 0 : w - .5)) / (times[k + 1] - Math.max(times[k], k ? 0 : w - .5)), 0, 1), a = pts[k], b = pts[k + 1];
      const squat = t < w - .5 ? ramp(t, 0, w - .5) * .3 : 0;
      G.token.position.set(lerp(a[0], b[0], u), Math.sin(Math.PI * u) * 3 + (k === 0 && u === 0 ? 0 : 0), lerp(a[1], b[1], u));
      G.token.scale.set(1 + squat, 1 - squat, 1 + squat);
      if (k === 2 && u >= 1) G.token.position.y = 0;
    }
    // cards fanned in her glove
    let used = 0;
    if (m === MOVE.cards && t < 1.05) {
      const h = Q.hands[2];
      for (let k = 0; k < 7; k++) { const a = (k - 3) * .28 * ramp(t, .1, .7); put(G.cards, used++, h.x + Math.sin(a) * 2.6, h.y + .9 + Math.cos(a) * .6 - .2, h.z + 2 + k * .03, 1.25, 0, -a, 1.25); }
    }
    for (const c of L.cards) {                       // the thrown ones ride along with their bolts
      const u = clock - c.born;
      if (used < 16 && u < c.life) put(G.cards, used++, c.x + Math.sin(c.dir) * c.speed * u, 1.02, c.z + Math.cos(c.dir) * c.speed * u, 0, c.dir + u * 9, .15, 1.05);
    }
    L.cards = L.cards.filter(c => clock - c.born < c.life);
    for (let k = used; k < 16; k++) hide(G.cards, k);
    // the pawns
    const marching = m === MOVE.march;
    for (let k = 0; k < 7; k++) {
      const across = cellX(k);
      if (!marching || Math.abs(across - S.bx) < C - .25) { hide(G.pawns, k); continue; }
      const f = t < wind() ? -H - .4 : marchFront(t), stand = ramp(t, 0, .45), hop = t > wind() ? Math.abs(Math.sin(t * 11 + k)) * .35 : Math.sin(Math.min(1, t / .5) * Math.PI) * .8;
      const fallen = ramp(f, H + .2, H + 2);
      const [x, z] = marchAxis() ? [f, CZ + across] : [across, CZ + f];
      put(G.pawns, k, x, hop + (stand - 1) * 2.5 - fallen * 4, z, t > wind() && !marchAxis() ? .14 : 0, marchAxis() ? HALF : 0, 0, 1 - fallen * .6);
    }
    // the ring rolling out from her fist
    const r = m === MOVE.thump ? (t - wind()) * THUMP : -1;
    G.ring.visible = G.ringFoot.visible = m === MOVE.thump && r > -99 && t < wind() + 2.6;
    if (G.ring.visible) {
      const [cx, cz] = thumpAt(), rr = Math.max(1.6, r);
      G.ring.position.set(cx, r > 0 ? .5 : .12, cz); G.ringFoot.position.set(cx, .13, cz);
      G.ring.scale.set(rr, r > 0 ? 1 : .2, rr); G.ringFoot.scale.setScalar(r > 0 ? rr + .5 : 1.6);
      G.ring.visible = r > 0; G.ringFoot.material.opacity = r > 0 ? .9 : .4 + .4 * Math.abs(Math.sin(t * 16));
      clipRing(G.ring);
    }
    // gold squares and red squares
    const sweeping = m === MOVE.sweep && t < SWEEP + .25, safe = sweeping ? sweepBlocks() : [];
    for (let k = 0; k < 49; k++) {
      const i = k % 7, j = k / 7 | 0, good = sweeping && safe.some(([a, b]) => i >= a && i <= a + 1 && j >= b && j <= b + 1);
      if (good) put(G.safe, k, cellX(i), .115, cellZ(j), 0, 0, 0, C - .12, .01, C - .12); else hide(G.safe, k);
      const s = sweeping && !good ? (t > SWEEP - .5 ? C - .1 : C * (.3 + .55 * ramp(t, 0, SWEEP - .5))) : 0;
      if (s) put(G.risk, k, cellX(i), .1, cellZ(j), 0, 0, 0, s, .01, s); else hide(G.risk, k);
    }
    if (marching && t < wind() + 2.8) {             // where the pawns are, and the green road through them
      const axis = marchAxis(), f = clamp(t < wind() ? -H + .5 : marchFront(t) + 1.1, -H + .5, H - .5);
      let gap = 0, bar = 0;
      for (let k = 0; k < 7; k++) {
        const across = cellX(k), inGap = Math.abs(across - S.bx) < C - .25;
        if (inGap) put(G.safe, gap++, axis ? 0 : across, .112, axis ? CZ + across : CZ, 0, 0, 0, axis ? H * 2 : C - .5, .01, axis ? C - .5 : H * 2);
        else put(G.risk, bar++, axis ? f : across, .108, axis ? CZ + across : CZ + f, 0, 0, 0, axis ? 1.3 : C - .25, .01, axis ? C - .25 : 1.3);
      }
      G.safe.material.opacity = t < wind() ? .34 + .16 * Math.sin(t * 9) : .2; G.risk.material.opacity = .5;
    }
    if (sweeping) { G.safe.material.opacity = .5 + .28 * Math.sin(clock * 8); G.risk.material.opacity = t > SWEEP ? .85 : .22 + ramp(t, 0, SWEEP) * .2 + (t > SWEEP - .5 ? .14 * Math.sin(clock * 30) : 0); }
    // which way the box will go
    G.arrow.visible = turning() && t < ARROW + .3;
    if (G.arrow.visible) {
      const d = turnDir(S.seed, S.faceNo);          // +1: everything goes left
      G.arrow.position.set(-d * (Math.sin(t * 8) * .5), 5.4, CZ - H + 1.2);
      G.arrow.rotation.set(-.35, d > 0 ? Math.PI : 0, 0); G.arrow.scale.setScalar(1 + .12 * Math.sin(t * 16));
      G.arrow.visible = Math.sin(t * 18) > -.6 || t > 1;
    }
    // the pieces teetering on the wall that is about to become the floor, and marbles rolling after
    let tum = 0, mar = 0;
    if (turning() && t < ARROW + ROLL + .1) {
      const d = turnDir(S.seed, S.faceNo), a = tumbleTilt();
      tumbleRows().forEach((row, n) => {
        for (let k = 0; k < 2; k++) {                // world position: a point on the incoming wall, turned with the box
          const u = d * (-2 + k * 4.5 + n), px = -d * (H - .1), py = -u * d - H * .25 + 2.5, c = Math.cos(a), s = Math.sin(a), lift = H * (Math.abs(c) + Math.abs(s));
          const x = px * c - py * s, y = px * s + py * c + lift, wob = Math.sin(t * 17 + n * 2 + k) * .2 * ramp(t, .2, ARROW);
          if (tum < 9) put(G.tumblers, tum++, x, y, row, 0, -d * HALF, -d * HALF + a + wob * d, .95);
        }
      });
    }
    for (const w of L.marks) {                       // once the lanes are lit they skid across
      if (w.done || w.kind !== 'tumble') continue;
      const d = Math.sin(w.dir), f = clamp(w.t / w.time, 0, 1), go = clamp((f - .55) / .45, 0, 1), x = w.x + d * (go * go * w.len * .9 + .8);
      if (w.row & 1) { if (mar < 8) put(G.marbles, mar++, x, 1.05, w.z, 0, 0, -go * 14 * d, 1); }
      else if (tum < 9) put(G.tumblers, tum++, x, go > 0 ? .1 : Math.abs(Math.sin(f * 14)) * .5, w.z, 0, d * HALF, go * .25 * -d, 1);
    }
    for (const w of L.marks) if (!w.done && w.kind === 'flick' && mar < 8) {
      const f = clamp(w.t / w.time, 0, 1), go = clamp((f - .7) / .3, 0, 1), along = go * go * w.len * .9 + .4;
      put(G.marbles, mar++, w.x + Math.sin(w.dir) * along, 1.05, w.z + Math.cos(w.dir) * along, go * 16, w.dir, 0, f < .12 ? f / .12 : 1);
    }
    for (let k = L.rolling.length - 1; k >= 0; k--) {
      const g = L.rolling[k], u = (clock - g.born) / .5;
      if (u >= 1) { L.rolling.splice(k, 1); continue; }
      if (g.kind === 'flick' && mar < 8) { const along = g.len * (.9 + u * .35); put(G.marbles, mar++, g.x + Math.sin(g.dir) * along, 1.05 - u * u * 4, g.z + Math.cos(g.dir) * along, u * 9, g.dir, 0, 1); }
      else if (g.row & 1) { if (mar < 8) put(G.marbles, mar++, g.x + Math.sin(g.dir) * g.len * (.9 + u * .35), 1.05 - u * u * 4, g.z, 0, 0, -u * 9, 1); }
      else if (tum < 9) put(G.tumblers, tum++, g.x + Math.sin(g.dir) * g.len * (.9 + u * .35), -u * u * 4, g.z, 0, Math.sin(g.dir) * HALF, u, 1);
    }
    for (let k = tum; k < 9; k++) hide(G.tumblers, k);
    for (let k = mar; k < 8; k++) hide(G.marbles, k);
  }
  // the ring front is a wall that stops at the edge of the board
  function clipRing(ring) {
    const p = ring.geometry.attributes.position, base = G.wallBase;
    for (let k = 0; k < p.count; k++) {
      let x = base[k * 3] * ring.scale.x + ring.position.x, z = base[k * 3 + 2] * ring.scale.z + ring.position.z, y = base[k * 3 + 1];
      const out = Math.abs(x) > H + .3 || Math.abs(z - CZ) > H + .3;
      x = clamp(x, -H - .3, H + .3); z = clamp(z, CZ - H - .3, CZ + H + .3);
      p.setXYZ(k, (x - ring.position.x) / ring.scale.x, out ? -.5 : y, (z - ring.position.z) / ring.scale.z);
    }
    p.needsUpdate = true;
  }
  const hopThird = () => [clamp(S.bx + (rnd(S.seq, 5) < .5 ? -5 : 5), -7, 7), clamp(S.bz + (S.bz > CZ ? -4 : 4), CZ - 7, CZ + 7)];

  /* ---------- sounds, thumps and speech ---------- */
  const tone = (...a) => ctx.tone?.(...a);
  const talk = (key, who, text, color) => { if (!L.said[key]) { L.said[key] = 1; ctx.say?.(who, text, color); } };
  const tly = (key, text) => talk(key, 'Tallyho', text, '#ff6aa8'), nib = (key, text) => talk(key, 'Nib', text, '#7dff8a');
  function thud(x, z, power = .6) {
    ctx.shake(power); ctx.ring(x, .1, z, WHITE, 5 * power + 1.5, .35); ctx.ring(x, .1, z, GOLD, 8 * power + 1, .55);
    ctx.emit(x, .3, z, [CREAM, '#e8dcc0', GOLD], { n: 34, speed: 9, up: 4, size: .28 });
    ctx.fx?.sparks?.(x, .5, z, [WHITE, GOLD], 24, 12, 5);
    tone(90, 28, .5, 'sawtooth', .22); tone(55, 30, .6, 'square', .12);
  }
  const at_ = (prev, t, when) => prev < when && t >= when;
  function moveCues(prev, t) {
    const m = S.move, hit = when => at_(prev, t, when);
    if (m === MOVE.flick) { if (hit(.05)) tone(300, 900, .3, 'square', .07); if (hit(WARN.M[ph()])) { tone(1400, 300, .12, 'square', .14); ctx.shake(.25); } }
    else if (m === MOVE.clap) { if (hit(.05)) tone(160, 500, .6, 'sawtooth', .09); if (hit(WARN.H[ph()])) { thud(0, sliding() ? cellZ(rowOf(S.az)) : S.az, .8); ctx.floatText(0, 3.5, S.az, 'CLAP!', WHITE); tone(2000, 120, .22, 'square', .14); } }
    else if (m === MOVE.hop) { const w = WARN.M[ph()]; [[S.ax, S.az], [S.bx, S.bz], hopThird()].forEach(([x, z], k) => { if (hit(w + k * .55)) thud(x, z, .4); }); if (hit(w - .5)) tone(200, 700, .25, 'triangle', .14); }
    else if (m === MOVE.cards) { if (hit(.1)) for (let k = 0; k < 8; k++) tone(1800, 1200, .03, 'square', .05, k * .07); if (hit(1)) tone(900, 200, .3, 'triangle', .12); }
    else if (m === MOVE.stand) { if (hit(.05)) { ctx.floatText(S.ax, 4, S.az, sliding() ? 'NO LINES!' : 'NO STANDING!', '#ff8a9a'); tone(700, 700, .14, 'square', .14); tone(700, 700, .14, 'square', .14, .2); } if (hit(WARN.Q[ph()])) { ctx.shake(.3); tone(1200, 80, .35, 'sawtooth', .18); } }
    else if (m === MOVE.thump) { if (hit(.05)) tone(60, 140, 1, 'sawtooth', .14); if (hit(wind())) { const [x, z] = thumpAt(); thud(x, z, .9); } else if (t < wind() && Math.floor(prev * 8) !== Math.floor(t * 8)) ctx.shake(.08); }
    else if (m === MOVE.march) { if (hit(.05)) { ctx.floatText(S.bx * (marchAxis() ? 0 : 1), 3.6, marchAxis() ? CZ + S.bx : CZ - H + 1, 'THE GAP!', '#ffe14d'); tone(440, 440, .1, 'square', .1); } if (t > wind() && Math.floor(prev * 4) !== Math.floor(t * 4)) tone(110, 70, .08, 'square', .1); }
    else if (m === MOVE.turn) {
      if (hit(.05)) { ctx.callout('SHE IS TURNING THE BOX!'); tone(120, 200, 1.2, 'sawtooth', .14); }
      if (hit(.75)) tone(500, 500, .1, 'square', .1);
      if (hit(ARROW)) { ctx.shake(.6); tone(70, 220, 1.3, 'sawtooth', .22); }
      if (hit(ARROW + ROLL)) thud(0, CZ, 1);
    } else if (m === MOVE.sweep) {
      if (hit(.05)) { ctx.callout('GET ON A GOLD SQUARE!'); tone(200, 1200, 1.6, 'sawtooth', .12); }
      if (hit(SWEEP - .9)) { tone(900, 900, .1, 'square', .12); tone(900, 900, .1, 'square', .12, .3); tone(1200, 1200, .1, 'square', .14, .6); }
      if (hit(SWEEP)) { ctx.flash('#ffd23d'); ctx.shake(1.2); thud(0, CZ, 1); tone(2400, 60, .7, 'sawtooth', .2); for (let k = 0; k < 20; k++) ctx.emit(rand(-H, H), .5, CZ + rand(-H, H), [WHITE, RED, GOLD], { n: 6, speed: 6, up: 6, size: .3 }); }
    } else if (m === MOVE.recover) { if (hit(.65)) { ctx.shake(.6); tone(300, 90, .9, 'sawtooth', .2); tone(452, 140, .9, 'square', .1); ctx.ring(0, .1, CZ - H, '#ff6aa8', 12, .7); } }
  }

  /* ---------- riders on the engine's danger markers ---------- */
  function rider(name) {
    ctx.warningFx?.('tallyho-' + name, (w, arg) => {
      if (!G) return { step() {}, end() {} };
      const mark = { kind: name, x: w.x, z: w.z, r: w.r, dir: w.dir, len: w.len, width: w.width, time: w.time, t: w.t ?? 0, row: Number(arg) || 0, done: false }, stage = G;
      L.marks.push(mark);
      return {
        step(f) { mark.t = f * mark.time; },
        end(hit) {
          if (mark.done) return;
          mark.done = true;
          if (!hit || G !== stage || L.dead) return;
          if (name === 'flick' || name === 'tumble') L.rolling.push({ ...mark, born: L.clock });
          if (name === 'stand') { const cx = w.x + Math.sin(w.dir) * w.len / 2, cz = w.z + Math.cos(w.dir) * w.len / 2; for (let k = 0; k < 14; k++) ctx.emit(cx + rand(-1, 1) * (w.dir ? w.len : w.width) / 2, .3, cz + rand(-1, 1) * (w.dir ? w.width : w.len) / 2, ['#ff4a5a', WHITE, '#ffd23d'], { n: 4, speed: 1.5, up: 9, g: 2, life: .35, size: .2 }); }
          if (name === 'clap' || name === 'flick' || name === 'stand') { if (hits(mark, ctx.me.x, ctx.me.z) && !(ctx.me.dead > 0 || ctx.me.dodgeT > 0 || ctx.me.shieldT > 0)) ctx.status?.(name === 'clap' ? 'flat' : 'dizzy', { dur: 1.2 }); }
        }
      };
    });
  }
  function hits(w, x, z) {                          // the same test the engine uses
    if (w.r) return Math.hypot(x - w.x, z - w.z) < w.r + .3;
    const dx = x - w.x, dz = z - w.z, u = dx * Math.sin(w.dir) + dz * Math.cos(w.dir), v = dx * Math.cos(w.dir) - dz * Math.sin(w.dir);
    return u > -.3 && u < w.len && Math.abs(v) < w.width / 2 + .35;
  }

  /* =====================================================================
     this device's goblin: height, solid things, sliding
     ===================================================================== */
  function place(x, z, grace = 1) { const me = ctx.me; me.x = x; me.z = z; me.vx = me.vz = me.kx = me.kz = 0; me.shieldT = Math.max(me.shieldT ?? 0, grace); L.sliding = false; }
  function hurt(d, tag = d.tag) {                   // one hit per source per .9 s, and the roll still saves you
    const me = ctx.me;
    if (me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0 || L.clock < (L.tick[tag] ?? 0)) return false;
    L.tick[tag] = L.clock + .9;
    ctx.strike(Math.round(d.dmg * RELIEF[goblins() - 1]), d.dx ?? 0, d.dz ?? 1, sliding() ? 0 : d.knock ?? 3);
    if (d.st) ctx.status?.(d.st, { dur: 1.4 });
    return true;
  }
  function pushOut(x, z) {                          // out of the die, the posts and her face
    if (!turning() && !L.dead) {
      const dx = x - dieX(), dz = z - dieZ(), lim = C / 2 + .36;
      if (Math.abs(dx) < lim && Math.abs(dz) < lim) { if (Math.abs(dx) > Math.abs(dz)) x = dieX() + Math.sign(dx || 1) * lim; else z = dieZ() + Math.sign(dz || 1) * lim; }
    }
    if (boxed() && !turning() && (!S.trans || TR[2] - S.trans > 2.6)) for (const k of obstacles(S.seed).faces[faceNow()].posts) {
      const px = cellX(k % 7), pz = cellZ(k / 7 | 0), dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
      if (d < 1.1) { x = px + (d > .01 ? dx / d : 1) * 1.1; z = pz + (d > .01 ? dz / d : 0) * 1.1; }
    }
    if (slumped() && !L.dead) {
      const [hx, hz] = headAt(), dx = x - hx, dz = z - hz, d = Math.hypot(dx / 1.5, dz);
      if (d < 1.9 && d > .01) { x = hx + dx * 1.9 / d; z = hz + dz * 1.9 / d; }
    }
    return [clamp(x, -LIMIT, LIMIT), clamp(z, CZ - LIMIT, CZ + LIMIT)];
  }
  const safeSpot = (x, z) => {                      // nearest square that is neither pit, post, peg nor die
    let best = null, far = 1e9;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
      if (solidCell(i, j) || i === S.di && j === S.dj) continue;
      const d = Math.hypot(cellX(i) - x, cellZ(j) - z);
      if (d < far) { far = d; best = [cellX(i), cellZ(j)]; }
    }
    return best ?? [0, CZ + 6];
  };
  function others() {                               // the cells other goblins stand on: in rule three they are pegs
    const me = ctx.me, list = ctx.party().filter(q => q.alive);
    let self = -1, near = 1.5;
    list.forEach((q, k) => { const d = Math.hypot(q.x - me.x, q.z - me.z); if (d < near) { near = d; self = k; } });
    return new Set(list.filter((q, k) => k !== self).map(q => at(colOf(q.x), rowOf(q.z))));
  }
  // rule three: push a direction and go in a straight line until something stops you.
  // L.sx, L.sz is where the goblin really is; L.px, L.pz is what was written last (with any lunge)
  function slide(dt) {
    const me = ctx.me;
    if (!L.sliding || Math.hypot(me.x - L.px, me.z - L.pz) > 4) {      // the rule has just begun, or something moved us
      const pegs = others();
      let x = me.x, z = me.z;
      if (solidCell(colOf(x), rowOf(z)) || colOf(x) === S.di && rowOf(z) === S.dj || pegs.has(at(colOf(x), rowOf(z)))) [x, z] = safeSpot(x, z);
      L.sliding = true; L.run = L.hop = L.bump = null; L.held = -1; L.wasDodge = me.dodgeT > 0;
      L.sx = x; L.sz = z; L.px = x; L.pz = z; me.x = x; me.z = z; me.shieldT = Math.max(me.shieldT ?? 0, 1.2);
      return;
    }
    // what the stick is asking for: read before the position is overwritten
    const wx = (me.x - L.px) / (Math.max(dt, .001) * 4.3), wz = (me.z - L.pz) / (Math.max(dt, .001) * 4.3), ax = Math.abs(wx), az = Math.abs(wz);
    let dir = -1;
    if (Math.max(ax, az) > .3) dir = ax >= az ? (wx > 0 ? 0 : 1) : (wz > 0 ? 2 : 3);
    const pegs = others(), blocked = (i, j) => solidAt(i, j) || i === S.di && j === S.dj || pegs.has(at(i, j));
    const bump = d => { L.bump = { d, t: 0 }; const [a, c] = DIRS[d]; if (colOf(L.sx) + a === S.di && rowOf(L.sz) + c === S.dj) tone(400, 200, .1, 'square', .12); else tone(120, 80, .08, 'square', .08); };
    const rolled = me.dodgeT > 0 && !L.wasDodge;
    L.wasDodge = me.dodgeT > 0;
    if (rolled) {                                   // exactly one square
      const dx = me.dodgeX ?? wx, dz = me.dodgeZ ?? wz;
      const d = dir >= 0 ? dir : Math.abs(dx) >= Math.abs(dz) ? (dx >= 0 ? 0 : 1) : (dz >= 0 ? 2 : 3);
      const i = colOf(L.sx), j = rowOf(L.sz), [a, c] = DIRS[d];
      L.run = null; L.bump = null; L.held = d;
      if (blocked(i + a, j + c)) { L.sx = cellX(i); L.sz = cellZ(j); bump(d); }
      else L.hop = { t: 0, x: L.sx, z: L.sz, tx: cellX(i + a), tz: cellZ(j + c) };
    } else if (!L.run && !L.hop && !L.bump) {
      if (dir < 0) L.held = -1;
      else if (dir !== L.held) {                    // a fresh push
        const i = colOf(L.sx), j = rowOf(L.sz), [a, c] = DIRS[dir];
        let n = 0; while (n < 7 && !blocked(i + a * (n + 1), j + c * (n + 1))) n++;
        L.held = dir;
        if (n) { L.run = { d: dir, tx: cellX(i + a * n), tz: cellZ(j + c * n) }; if (a) L.sz = cellZ(j); else L.sx = cellX(i); tone(500, 800, .15, 'sine', .08); }
        else bump(dir);
      }
    } else if (dir < 0) L.held = -1;
    const toward = (v, goal, step) => Math.abs(goal - v) <= step ? goal : v + Math.sign(goal - v) * step;
    let y = 0;
    if (L.hop) {
      const h = L.hop; h.t += dt;
      const k = clamp(h.t / .26, 0, 1); L.sx = lerp(h.x, h.tx, k); L.sz = lerp(h.z, h.tz, k); y = Math.sin(Math.PI * k) * .7;
      if (k >= 1) L.hop = null;
    } else if (L.run) {
      const r = L.run, [a, c] = DIRS[r.d], i = colOf(L.sx), j = rowOf(L.sz);
      if (blocked(i + a, j + c) && (a ? (cellX(i) - L.sx) * a : (cellZ(j) - L.sz) * c) >= -.02) { r.tx = cellX(i); r.tz = cellZ(j); }   // something moved into the way
      L.sx = toward(L.sx, r.tx, SLIDE * dt); L.sz = toward(L.sz, r.tz, SLIDE * dt);
      if (Math.random() < dt * 30) ctx.emit(L.sx, .15, L.sz, ['#c8f8ff', WHITE], { n: 1, speed: 1, up: 1, g: 0, life: .3, size: .14 });
      if (L.sx === r.tx && L.sz === r.tz) { L.run = null; if (blocked(colOf(L.sx) + a, rowOf(L.sz) + c)) bump(r.d); }
    } else { L.sx = toward(L.sx, cellX(colOf(L.sx)), 5 * dt); L.sz = toward(L.sz, cellZ(rowOf(L.sz)), 5 * dt); }
    let x = L.sx, z = L.sz;
    if (L.bump) {                                   // a little lunge: it is what tips the die
      const u = L.bump; u.t += dt;
      const [a, c] = DIRS[u.d], into = colOf(L.sx) + a === S.di && rowOf(L.sz) + c === S.dj, reach = (into ? .82 : .25) * Math.min(1, u.t / .07) * (1 - ramp(u.t, .24, .34));
      x += a * reach; z += c * reach;
      if (u.t > .34) L.bump = null;
    }
    me.x = x; me.z = z; me.vx = me.vz = 0; me.kx = me.kz = 0; me.y = y; me.vy = 0;
    L.px = x; L.pz = z;
  }

  function goblin(dt, live) {
    const me = ctx.me;
    if (me.dead > 0) { L.wasDead = true; L.sliding = false; return; }
    if (L.wasDead) { L.wasDead = false; const [x, z] = safeSpot(me.x, me.z); place(x, z, 1.4); me.y = 0; }
    if (!live) return;
    if (sliding()) { slide(dt); return; }
    L.sliding = false; L.run = L.hop = L.bump = null;
    if (turning() && S.t >= ARROW - .001) {         // the floor goes, the goblins go with it
      const d = turnDir(S.seed, S.faceNo), k = rollNow();
      if (k < 1) {
        const prev = L.tumbled ?? 0, e = ease(k);
        me.x = clamp(me.x - d * 4 * Math.max(0, e - prev), -LIMIT, LIMIT); me.z = clamp(me.z, CZ - LIMIT, CZ + LIMIT);
        L.tumbled = e;
        me.y = drumFloor(me.x, tumbleTilt()) + Math.sin(Math.PI * k) * 1.8; me.vy = 0; L.lifted = true;
        return;
      }
    }
    if (L.lifted) {                                 // landed: never in a pit, never inside a peg
      L.lifted = false; L.tumbled = 0; me.y = 0; me.vy = 0; me.kx = me.kz = 0;
      const o = obstacles(S.seed).faces[faceNow()], k = at(colOf(me.x), rowOf(me.z));
      if (o.pits.has(k) || o.posts.has(k)) { const [x, z] = safeSpot(me.x, me.z); place(x, z, .9); }
      else me.shieldT = Math.max(me.shieldT ?? 0, .5);
      thud(me.x, me.z, .3);
    }
    const [x, z] = pushOut(me.x, me.z);
    me.x = x; me.z = z;
    const age = S.trans ? TR[S.phase] - S.trans : 9;
    if (pitAt(x, z) && !turning()) {
      if (age < 3.4) { if (age > 2.6) { const [sx, sz] = safeSpot(x, z); place(sx, sz, 1); } }      // opening under your feet is not fair
      else if (me.dodgeT <= 0) {
        hurt({ dmg: DMG.L, tag: 'pit', knock: 0 });
        ctx.floatText(x, 2, z, 'INTO THE BOX!', WHITE); tone(500, 60, .4, 'sawtooth', .14);
        const [sx, sz] = safeSpot(...(L.safe ?? [x, z])); place(sx, sz, 1); me.vy = 5; me.y = .1;
      }
    } else if (boxed() && !obstacles(S.seed).faces[faceNow()].pits.has(at(colOf(x), rowOf(z)))) L.safe = [x, z];
  }

  /* =====================================================================
     the host: die, windows, moves, phases
     ===================================================================== */
  function watchDie(dt) {                           // who is leaning on it?
    const slideRules = sliding(), list = ctx.party().filter(q => q.alive);
    const push = [0, 0, 0, 0];
    const open = !S.trans && !S.win && S.phase < 4 && !turning() && S.move !== MOVE.recover && L.clock > L.dieRest;
    for (const q of list) {
      let touching = -1;
      for (let d = 0; d < 4; d++) {
        const [a, b] = DIRS[d], rx = q.x - dieX(), rz = q.z - dieZ(), away = -(rx * a + rz * b), side = Math.abs(rx * b - rz * a);
        if (away > 1.2 && away < (slideRules ? 1.92 : 1.95) && side < 1.02 && (q.y ?? 0) < 1) touching = d;
      }
      const key = q.peer ?? 'me';
      if (slideRules) {
        const far = Math.hypot(q.x - dieX(), q.z - dieZ()) > 2.15;
        if (far) L.armed[key] = true;
        if (touching >= 0 && L.armed[key] !== false && open) { L.armed[key] = false; if (tip(touching)) return; }
      } else if (touching >= 0) push[touching]++;
    }
    if (slideRules) return;
    for (let d = 0; d < 4; d++) {
      const free = open && !dieStop(S.di + DIRS[d][0], S.dj + DIRS[d][1]);
      L.hold[d] = push[d] && free ? L.hold[d] + dt * push[d] : 0;
      if (L.hold[d] >= .5) { L.hold.fill(0); tip(d); return; }
    }
  }
  function tip(d) {
    const ni = S.di + DIRS[d][0], nj = S.dj + DIRS[d][1];
    if (dieStop(ni, nj)) return false;
    S.di = ni; S.dj = nj; S.df = ORI.next[S.df][d]; L.dieRest = L.clock + .4;
    if (ORI.top[S.df] === S.want) openWindow();
    else if (wantSteps() > 3) { S.want = pickWant(); ctx.floatText(dieX(), 5, dieZ(), 'NEW NUMBER!', '#ffe14d'); }   // never a dead end
    return true;
  }
  // every device leans the die by what it can see, so the push reads before the tip
  function feelDie(dt) {
    L.push ??= [0, 0, 0, 0];
    const can = !sliding() && !S.trans && !S.win && S.phase < 4 && !turning() && S.move !== MOVE.recover;
    const n = [0, 0, 0, 0];
    if (can) for (const q of ctx.party()) if (q.alive) for (let d = 0; d < 4; d++) {
      const [a, b] = DIRS[d], rx = q.x - dieX(), rz = q.z - dieZ(), away = -(rx * a + rz * b);
      if (away > 1.2 && away < 1.95 && Math.abs(rx * b - rz * a) < 1.02) n[d]++;
    }
    for (let d = 0; d < 4; d++) L.push[d] = n[d] ? L.push[d] + dt * n[d] : 0;
  }
  function openWindow() {
    S.win = 6 + .5 * (goblins() - 1) + (L.lost >= 2 ? 1 : 0);
    S.allow = ALLOW; S.move = 0; S.t = 0; S.seq = (S.seq + 1) % 1000; L.cool = 1.1; L.sent = -1; L.fired = -1;
  }
  function closeWindow() { S.win = 0; S.allow = 0; begin('recover'); }

  function begin(key) {
    const list = ctx.party().filter(q => q.alive), who = list.length ? list : [{ x: 0, z: 6 }];
    S.seq = (S.seq + 1) % 1000; S.move = MOVE[key]; S.t = 0; L.fired = -1; L.sent = -1;
    const a = who[S.seq % who.length], b = who.length > 1 ? who[(S.seq + 1) % who.length] : null;
    const clampIn = v => clamp(v, -8.4, 8.4), clampZ = v => clamp(v, CZ - 8.4, CZ + 8.4);
    let ax = clampIn(a.x), az = clampZ(a.z), bx = b ? clampIn(b.x) : clampIn(ax + (ax > 0 ? -7 : 7)), bz = b ? clampZ(b.z) : clampZ(az > CZ ? az - 6 : az + 6);
    if (sliding()) { ax = cellX(colOf(ax)); az = cellZ(rowOf(az)); bx = cellX(colOf(bx)); bz = cellZ(rowOf(bz)); }
    if (key === 'hop') { bx = clampIn(ax + (ax > 0 ? -4.6 : 4.6)); bz = clampZ(az + (az > CZ ? -2.5 : 2.5)); }
    if (key === 'march') {                          // the gap is near somebody, never where they already stand
      const axis = S.phase === 3 && S.seq % 2 ? 1 : 0, mine = axis ? az - CZ : ax;
      const want = mine > 0 ? mine - 4 : mine + 4;   // the gap is two squares wide, so it sits on a grid line
      bx = clamp(Math.round((want - C / 2) / C) * C + C / 2, -6, 6); bz = axis;
    }
    Object.assign(S, { ax: r1(ax), az: r1(az), bx: r1(bx), bz: r1(bz) });
  }

  // send a marker: final damage, never homing
  function warn(o, dmg, kind, row = 0, color) {
    const d = Math.round(dmg * RELIEF[goblins() - 1]);
    L.pending = Math.max(L.pending, L.clock + o.time);
    ctx.warn({ x: r2(o.x), y: 0, z: r2(o.z), r: o.r, dir: o.dir === undefined ? undefined : r2(o.dir), len: o.len, width: o.width, time: r2(o.time), dmg: d, knock: sliding() ? 0 : 6, color, fx: 'tallyho-' + kind + ':' + row });
  }
  const two = () => goblins() > 1;
  function timeline(m) {                            // [when, what] for this move, on the host
    const p = ph(), slideRules = sliding(), out = [];
    if (m === MOVE.flick) {
      const time = WARN.M[p] / (S.win > 0 ? .4 : 1);
      const one_ = (x, z) => () => {
        if (slideRules) warn({ x: cellX(colOf(x)), z: CZ - H, dir: 0, len: H * 2, width: 2.3, time }, DMG.M, 'flick', 0, '#ff4a3a');
        else { const sx = x * .35, sz = CZ - H, dir = Math.atan2(x - sx, z - sz), len = Math.min((H * 2) / Math.max(.3, Math.cos(dir)), 22); warn({ x: sx, z: sz, dir, len: r1(len), width: 2.6, time }, DMG.M, 'flick', 0, '#ff4a3a'); }
      };
      out.push([0, one_(S.ax, S.az)]);
      if (two() && !S.win && Math.abs(S.ax - S.bx) > 2.5) out.push([0, one_(S.bx, S.bz)]);
    } else if (m === MOVE.clap) {
      const time = WARN.H[p], width = slideRules ? 2.3 : 3;
      // the two halves overlap, so there is no seam down the middle
      const row = z => () => { const r = slideRules ? cellZ(rowOf(z)) : z; warn({ x: -H, z: r, dir: HALF, len: H + .5, width, time }, DMG.H, 'clap', 0, '#ffd23d'); warn({ x: H, z: r, dir: -HALF, len: H + .5, width, time }, DMG.H, 'clap', 1, '#ffd23d'); };
      out.push([0, row(S.az)]);
      if (two() && Math.abs(S.az - S.bz) > 4.5) out.push([0, row(S.bz)]);
    } else if (m === MOVE.hop) {
      const time = WARN.M[p];
      [[S.ax, S.az], [S.bx, S.bz], hopThird()].forEach(([x, z], k) => out.push([k * .55, () => warn({ x, z, r: 2.6, time }, DMG.M, 'hop', k, '#ff5ac8')]));
    } else if (m === MOVE.cards) {
      out.push([1, () => fan(S.ax, S.az, 7)]);
      if (two()) out.push([1.45, () => fan(S.bx, S.bz, 5)]);
    } else if (m === MOVE.stand) {
      const time = WARN.Q[p];
      if (slideRules) {                              // whole rows and columns, two of them
        const cross = (x, z) => () => { warn({ x: cellX(colOf(x)), z: CZ - H, dir: 0, len: H * 2, width: 2.3, time }, DMG.M, 'stand', 0, '#ff2a5a'); warn({ x: -H, z: cellZ(rowOf(z)), dir: HALF, len: H * 2, width: 2.3, time }, DMG.M, 'stand', 1, '#ff2a5a'); };
        out.push([0, cross(S.ax, S.az)], [.7, () => warn({ x: cellX(colOf(S.bx)), z: CZ - H, dir: 0, len: H * 2, width: 2.3, time }, DMG.M, 'stand', 0, '#ff2a5a')]);
      } else {
        const block = (x, z) => () => warn({ x, z: z - 3.6, dir: 0, len: 7.2, width: 7.2, time }, DMG.M, 'stand', 0, '#ff2a5a');
        out.push([0, block(S.ax, S.az)]);
        if (two() && Math.hypot(S.ax - S.bx, S.az - S.bz) > 7.5) out.push([0, block(S.bx, S.bz)]);
      }
    } else if (m === MOVE.turn) {
      const d = turnDir(S.seed, S.faceNo);
      out.push([ARROW + ROLL, () => tumbleRows().forEach((z, n) => warn({ x: d * H, z, dir: -d * HALF, len: H * 2, width: 2.2, time: WARN.M[p] + .15 }, DMG.M, 'tumble', n, '#ff8a1f'))]);
    }
    return out;
  }
  function fan(x, z, n) {
    const sx = clamp(x * .25, -3, 3), sz = CZ - H - .4, dir = Math.atan2(x - sx, z - sz), speed = S.phase === 3 ? 7.5 : 8.5 * PACE[ph()];
    // under rule three a goblin moves a square at a time, so fewer cards, with room between them for one hop
    const gap = S.phase === 3 ? .42 : .2;
    if (S.phase === 3) n = Math.min(n, 3);
    for (let k = 0; k < n; k++) {
      const d = dir + (k - (n - 1) / 2) * gap;
      ctx.bolt(sx, .9, sz, d, speed, '#ffe6a0', Math.round(DMG.L * RELIEF[goblins() - 1]), .42);
      L.shots.push({ x: sx, z: sz, dir: d, speed, born: L.clock, life: 2.6 });
    }
    L.pending = Math.max(L.pending, L.clock + 2.2);
  }
  const durOf = m => {                            // the warning, then what is left of the move, which quickens with each rule
    const p = ph(), q = PACE[p];
    return m === MOVE.flick ? WARN.M[p] + .95 / q : m === MOVE.clap ? WARN.H[p] + 1.1 / q : m === MOVE.hop ? WARN.M[p] + 1.1 + .7 / q : m === MOVE.cards ? (two() ? 1.45 : 1) + 1.2 / q
      : m === MOVE.stand ? WARN.Q[p] + (S.phase === 3 ? .7 + .6 / q : .8 / q) : m === MOVE.thump ? WARN.M[p] + 2.6 : m === MOVE.march ? marchWind() + 3.3
        : m === MOVE.turn ? ARROW + ROLL + WARN.M[p] + .7 : m === MOVE.sweep ? SWEEP + 1.3 : 2.4;
  };

  function phaseUp(phase) {
    S.phase = phase; S.trans = TR[phase]; S.move = 0; S.t = 0; S.win = 0; S.allow = 0; S.pt = 0; S.open = 0; S.seq = (S.seq + 1) % 1000;
    L.lastT = 0; L.deck = []; L.cool = .8; L.lost = 0; L.nextTurn = 6; L.sideT = SIDE[Math.min(3, phase) - 1];
    if (phase === 2) S.faceNo = 0;                  // later the box keeps its angle, and unrolls from it
    if (phase < 4) {
      const who = ctx.party().filter(q => q.alive), x = who.length ? who.reduce((v, q) => v + q.x, 0) / who.length : 0;
      ctx.drop?.(clamp(x, -6, 6), CZ + 6.5, Array(Math.min(4, goblins())).fill(40));
    }
    // the die goes to a square that is free under the new rule
    if (phase === 3) { S.di = clamp(S.di, 1, 5); S.dj = clamp(S.dj, 1, 5); }
    if (solidCell(S.di, S.dj)) { const [x, z] = safeSpot(dieX(), dieZ()); S.di = clamp(colOf(x), 1, 5); S.dj = clamp(rowOf(z), 1, 5); }
    if (phase === 4) { S.di = 3; S.dj = 3; S.pick = 0; L.dance = 0; L.card = 0; }
    else S.want = pickWant();
  }

  function hostTurn(b, dt) {
    const max = b.max, gate = S.phase === 1 ? max * 2 / 3 : S.phase === 2 ? max / 3 : 1;
    // count lives lost in this phase
    for (const q of ctx.party()) { const key = q.peer ?? 'me'; if (L.alive[key] && !q.alive) L.lost++; L.alive[key] = q.alive; }
    if (S.trans > 0) return;
    S.pt = Math.min(999, S.pt + dt);
    if (S.phase === 4) { finisher(b, dt); return; }
    watchDie(dt);
    if (S.win > 0) {
      S.win = Math.max(0, S.win - dt);
      if (S.win <= 0) { closeWindow(); return; }
    }
    if (!S.win && S.phase < 4 && b.hp <= gate + .5) {
      // no warned strike is left hanging over a change of rules
      if (!S.move || S.move === MOVE.recover) { if (L.clock > L.pending + .2) phaseUp(S.phase + 1); return; }
    }
    if (S.move) {
      if (S.t >= durOf(S.move)) {
        const was = S.move;
        if (was === MOVE.turn) {
          const d = turnDir(S.seed, S.faceNo), [i, j, f] = tumbleDie(S.di, S.dj, S.df, d, floorFace(S.seed, S.faceNo + 1), S.seed);
          S.di = i; S.dj = j; S.df = f; S.faceNo++; L.die = [i, j, f]; L.tip = null;
        }
        S.move = 0; S.t = 0;
        L.cool = S.win > 0 ? .7 : REST[ph()] + (L.lost >= 2 ? .2 : 0);
        if (was === MOVE.recover || was === MOVE.turn && (ORI.top[S.df] === S.want || wantSteps() > 3)) S.want = pickWant();
      }
    } else {
      L.cool -= dt;
      const gated = b.hp <= gate + .5;
      if (L.cool <= 0 && ctx.party().some(q => q.alive) && !(gated && !S.win)) {
        if (S.win > 0) { if (S.win > 2.2) begin('flick'); }
        else if (S.phase === 2 && S.pt >= L.nextTurn) { L.nextTurn = S.pt + TURN_EVERY; begin('turn'); }
        else {
          if (!L.deck.length) L.deck = [...DECKS[ph()]];
          let key = L.deck.shift();
          if (key === 'clap' && L.allies.reroll && !L.used) { L.used = 1; nib('reroll', 'Tallyho re-rolled that one for us. Ha!'); key = L.deck.shift() ?? 'flick'; }
          begin(key);
        }
      }
    }
    // the side dish
    if (S.phase > 1 && !S.win && SIDE[ph()] && ![MOVE.turn, MOVE.sweep, MOVE.recover, MOVE.cards].includes(S.move) && !(b.hp <= gate + .5)) {
      L.sideT -= dt;
      if (L.sideT <= 0) {
        L.sideT = SIDE[ph()] * (goblins() > 2 ? .8 : 1);
        const who = ctx.party().filter(q => q.alive);
        if (who.length) { const q = who[Math.random() * who.length | 0]; fan(q.x, q.z, 5); }
      }
    }
  }

  const cardCell = () => [weakSide() > 0 ? 1 : 5, 5];
  const canCheat = () => !!(ctx.has?.('loaded_die') || ctx.has?.('joker_card'));
  function finisher(b, dt) {
    if (S.pick) return;
    const list = ctx.party().filter(q => q.alive), [ci, cj] = cardCell();
    const onCard = canCheat() && list.some(q => Math.abs(q.x - cellX(ci)) < 1.3 && Math.abs(q.z - cellZ(cj)) < 1.5);
    L.card = onCard ? L.card + dt : Math.max(0, L.card - dt * 2);
    const all = list.length > 0 && list.every(q => q.emote === 1 && Math.hypot(q.x - dieX(), q.z - dieZ()) < 6);
    if (all) { L.dance += dt; L.gap = 0; } else { L.gap = (L.gap ?? 0) + dt; if (L.gap > 1.2) L.dance = Math.max(0, L.dance - dt); }
    S.open = r2(clamp(Math.max(L.card / 1.5, L.dance / 3), 0, 1));
    if (L.card >= 1.5) { S.pick = 1; S.open = 1; }
    else if (L.dance >= 3) { S.pick = 2; S.open = 1; }
  }

  function damageIn(b, dmg) {                       // host: what a blow is really allowed to take
    if (!G || b.dead || b.intro > 0 || S.trans > 0 || dmg <= 0) return 0;
    if (S.phase === 4) return S.pt > 2 ? b.hp : 0;
    if (S.win <= 0) { clang(); return 0; }
    const max = b.max, gate = S.phase === 1 ? max * 2 / 3 : S.phase === 2 ? max / 3 : 1;
    let d = clamp(dmg, .007 * max, .04 * max);       // a spoon counts; one ultimate cannot take the window in a hit
    d = Math.max(0, Math.min(d, S.allow * max, b.hp - gate));
    if (d > 0 && b.hp - d - gate < .025 * max) d = b.hp - gate;      // a last sliver goes with the blow, not into a window of its own
    S.allow = Math.max(0, S.allow - d / max);
    if (S.allow <= .001 || b.hp - d <= gate + .5) {
      if (S.win > .5) { S.win = .5; ctx.floatText(weakAt()[0], 5.5, weakAt()[1], 'SHE PULLS BACK', WHITE); tone(160, 70, .5, 'sawtooth', .14); }
    }
    return d;
  }
  function clang(x, z) {
    if (L.clock < L.clangAt) return;
    L.clangAt = L.clock + 1;
    ctx.floatText(x ?? ctx.me.x, 2.6, z ?? ctx.me.z, 'CLANG', '#cfd8ea'); tone(1500, 600, .1, 'square', .08);
  }

  /* ---------- the golden marker ---------- */
  function setWeak(b, dt) {
    const tg = b.target, open = !b.dead && b.intro <= 0 && !S.trans && (S.win > 0 || S.phase === 4 && S.pt > 2);
    if (!open) { tg.visible = false; tg.x = 0; tg.y = -60; tg.z = BZ; tg.r = .1; G.mark.visible = false; if (L.weakOn) { L.weakOn = false; flash(false); } return; }
    const [x, z] = weakAt();
    tg.visible = true; tg.x = x; tg.y = 0; tg.z = z; tg.r = 2.5; tg.height = 4;
    if (!L.weakOn) {
      L.weakOn = true; L.hurtEnd = 0; L.flashT = tg.flashT;
      tone(880, 1320, .12, 'triangle', .12); tone(1175, 1760, .14, 'triangle', .12, .1);
      ctx.floatText(x, 5.2, z, S.phase === 4 ? 'YOUR TURN!' : 'MISS A TURN!', '#ffe14d');
      if (S.phase < 4) { ctx.banner('MISS A TURN!', 'Bonk her while she is down', '#ffd23d'); thud(x, z - 2, .8); tly('miss', 'MISS a turn? Me? ...Oh, bother.'); }
    }
    G.mark.visible = true; G.mark.position.set(x, 0, z);
    if (tg.flashT > (L.flashT ?? 0) + .02) L.hurtEnd = L.clock + .09;
    L.flashT = tg.flashT;
    const hurtNow = L.clock < (L.hurtEnd ?? 0);
    G.markArrow.position.set(0, 4.4 + Math.abs(Math.sin(L.clock * 5)) * .7, .9); G.markArrow.rotation.y = Math.sin(L.clock * 2) * .5; G.markArrow.scale.setScalar(hurtNow ? 1.35 : 1);
    G.markRing.scale.setScalar(tg.r * (hurtNow ? 1.14 : 1 + Math.sin(L.clock * 7) * .06)); G.markFill.scale.setScalar(tg.r);
    if (Math.random() < dt * 14) { const a = rand(0, TAU); ctx.emit(x + Math.sin(a) * tg.r, .2, z + Math.cos(a) * tg.r, ['#ffe14d', '#fff6c8'], { n: 1, speed: .1, up: 3, g: -1, life: .7, size: .16 }); }
    flash(hurtNow);
  }
  function flash(on) {                             // her crown blinks when struck (her whole head would be a blank blob)
    if (on === !!L.flashed) return;
    L.flashed = on;
    G.crown.traverse(o => { if (!o.isMesh) return; if (on) { o.userData.was = o.material; o.material = G.white; } else if (o.userData.was) o.material = o.userData.was; });
  }

  /* ---------- phase changes ---------- */
  function transitionCues(prev, t) {
    const hit = when => at_(prev, t, when);
    if (S.phase === 2) {
      if (hit(.02)) { ctx.banner('BACK IN THE BOX', 'Walls become floors', '#ff6aa8'); tone(70, 200, 1.2, 'sawtooth', .2); tly('p2', 'Back in the box, darlings. And shake WELL.'); }
      if (hit(1.2)) { ctx.shake(.6); tone(100, 60, .5, 'square', .16); }
      if (hit(2.5)) { ctx.flash('#ffffff'); ctx.shake(1.3); thud(0, CZ, 1); tone(60, 30, 1, 'sawtooth', .28); nib('p2n', 'She shut the lid! The walls are floors now. Hang on!'); }
    } else if (S.phase === 3) {
      if (hit(.02)) { ctx.banner('SLIDE RULES', 'Straight lines only', '#7adcf0'); tone(300, 1200, 1, 'triangle', .14); tly('p3', 'New rule! Walking is CHEATING. Slide, my little tokens!'); }
      if (hit(1)) ctx.shake(.8);
      if (hit(2.3)) { ctx.flash('#c8f8ff'); tone(1800, 300, .8, 'triangle', .12); for (let k = 0; k < 5; k++) ctx.ring(0, .12, CZ, '#c8f8ff', 3 + k * 3, .4 + k * .12); nib('p3n', 'One push, one straight line. Roll hops one square!'); }
      if (hit(3.3)) { ctx.shake(.5); tone(200, 90, .3, 'square', .14); }
    } else if (S.phase === 4) {
      if (hit(.02)) { ctx.banner('THE LAST TURN', 'Fair, cheat or teach', '#ffd23d'); tone(400, 100, 1.4, 'sawtooth', .16); tly('p4', '...My last turn? Nobody told me about last turns.'); }
      if (hit(1.4)) { thud(weakAt()[0], weakAt()[1] - 2, .8); nib('p4n', 'Bonk her. Or cheat her. Or let her win, and DANCE!'); }
    }
  }

  /* ---------- the end of the game ---------- */
  const BITS = Array.from({ length: 110 }, (_, k) => ({ a: rnd(k, 1) * TAU, u: rnd(k, 2), v: rnd(k, 3), w: rnd(k, 4) }));
  function deathPose(d, t) {
    const reel = ramp(d, 0, .5), swell = ramp(d, 1.6, 2.6);
    P.hy = 11.5 + Math.sin(d * 33) * .35 * reel; P.hx = Math.sin(d * 22) * 1.1 * reel; P.pitch = -.25 * swell; P.roll = Math.sin(d * 14) * .2 * reel; P.mouth = .35 + swell * .7; P.brow = -1; P.shock = 1; P.lids = 0; P.hz = BZ + 3;
    for (let i = 0; i < 6; i++) { const s = i & 1 ? 1 : -1, row = i >> 1; setHand(i, s * (9 + row) + Math.sin(d * 27 + i * 2) * 2, 13 - row * 4 + Math.cos(d * 23 + i) * 2, -13 + row, reel, { pitch: -1.2, curl: (Math.sin(d * 30 + i) + 1) * .5, spread: .4, roll: Math.sin(d * 18 + i), size: 1.3 }); }
  }
  function deathScene(b, dt) {
    const d = b.dead, burst = d > 2.6, hit = when => at_(L.dead, d, when), pick = S.pick || 3;
    if (hit(.02)) { ctx.banner('GAME OVER', pick === 1 ? 'By her own rules' : pick === 2 ? 'Everybody dances' : 'Fair and square', '#ffd23d'); ctx.shake(.8); tone(900, 100, 1, 'sawtooth', .2); }
    if (hit(.3)) { if (pick === 1) tly('c', 'That card was MINE. Oh... I never did read page nine.'); else if (pick === 2) tly('t', 'I am winning! I am WINNING! ...I cannot stop dancing.'); else tly('f', 'You won. On POINTS. Nobody has ever... oh.'); }
    for (let n = 0; n < 6; n++) if (hit(.75 + n * .24)) {          // the gloves go pop, one by one
      const h = Q.hands[[4, 5, 2, 3, 0, 1][n]];
      ctx.emit(h.x, h.y, h.z, [WHITE, CREAM, RED, GOLD], { n: 44, speed: 8, up: 4, size: .4 }); ctx.ring(h.x, h.y, h.z, WHITE, 3, .3); ctx.floatText(h.x, h.y + 1.5, h.z, 'POP!', WHITE); tone(300 + n * 90, 900 + n * 120, .12, 'square', .16);
    }
    if (hit(2.62)) {
      ctx.flash('#ffffff'); ctx.shake(1.5); tone(60, 20, 1.6, 'sawtooth', .3); tone(2200, 300, .7, 'square', .14); tone(523, 1046, .6, 'triangle', .14, .3);
      ctx.fx?.pillar?.(0, -2, Q.hz, '#fff0a0', 4, 40, 1.4); ctx.fx?.shock?.(0, 9, Q.hz, GOLD, 10, .6);
      for (let k = 0; k < 6; k++) ctx.ring(0, .2 + k * .2, -10, [WHITE, GOLD, '#ff6aa8'][k % 3], 7 + k * 4, .5 + k * .14);
      L.burstAt = [Q.hx, Q.hy, Q.hz];
    }
    const popped = n => d > .75 + n * .24;
    [4, 5, 2, 3, 0, 1].forEach((i, n) => {
      if (!popped(n)) return;
      hide(G.palm, i); hide(G.cuff, i); hide(G.upper, i); hide(G.fore, i); hide(G.knob, i * 2); hide(G.knob, i * 2 + 1);
      for (let f = 0; f < 5; f++) { hide(G.digit, i * 5 + f); hide(G.tip, i * 5 + f); }
    });
    for (const o of [G.head, G.body, G.neck]) o.visible = !burst;
    G.arms.visible = !burst;
    // porcelain everywhere, settling on the board
    const [bx, by, bz] = L.burstAt ?? [0, 11, BZ + 3], u = d - 2.62;
    for (let k = 0; k < 110; k++) {
      if (!burst) { hide(G.shards, k); continue; }
      const p = BITS[k], sp = 3 + p.u * 10, x = bx + Math.cos(p.a) * sp * Math.min(u, 2) * .8, z = bz + (p.v * 14 - 1) * Math.min(u, 1.8), fall = by + (p.w - .5) * 8 + (4 + p.v * 9) * u - 13 * u * u;
      const landed = fall < .2, y = landed ? .15 : fall, fade = 1 - ramp(d, 4.2, 5.2) * .7;
      put(G.shards, k, clamp(x, -17, 17), y, z, landed ? HALF : u * 6 * p.u, p.a, landed ? 0 : u * 5 * p.v, (.45 + p.w * .9) * fade);
    }
    // the confetti: cards for a cheat, streamers for a dance
    for (let k = 0; k < 90; k++) {
      if (!burst) { hide(G.confetti, k); continue; }
      const p = BITS[k + 10], y = 2 + p.u * 14 + u * 2 - u * u * (1 + p.v), swirl = pick === 2 ? u * 2.4 : u * .5;
      put(G.confetti, k, Math.cos(p.a + swirl) * (2 + p.v * 10), Math.max(.12, y), CZ + Math.min(1.5, Math.sin(p.a + swirl) * (2 + p.w * 9)), y > .12 ? u * 7 * p.w : 0, p.a + u * 3, y > .12 ? u * 4 * p.u : 0, pick === 1 ? 2 : 1);
    }
    // and there she is, goblin sized
    const tiny = G.tiny, show = d > 3.05;
    tiny.visible = show;
    if (show) {
      const k = ramp(d, 3.05, 3.7), bounce = d < 3.9 ? Math.abs(Math.sin((d - 3.05) * 8)) * (3.9 - d) * .6 : 0, dance = pick === 2 ? 1 : 0, spin = dance ? (d - 3) * 4 : 0;
      tiny.position.set(0, lerp(9, C + .06, k * k) + bounce + dance * Math.abs(Math.sin(d * 9)) * .25, CZ);
      tiny.rotation.set(0, Math.sin(spin) * .9, dance * Math.sin(d * 9) * .2);
      tiny.scale.set(1.35, 1.35 * (d > 3.75 && d < 3.95 ? .8 : 1), 1.35);
      for (let i = 0; i < 6; i++) {
        const s = i & 1 ? 1 : -1, row = i >> 1, wave = dance ? Math.sin(d * 11 + i) * .25 : pick === 1 && row === 1 ? .25 : Math.sin(d * 3 + i) * .05;
        put(G.tinyHands, i, s * (.62 + row * .06), 1.25 - row * .35 + wave, (row === 1 && pick === 1 ? .35 : .05), 0, 0, -s * .5);
      }
    }
    G.die.position.set(lerp(dieX(), 0, ramp(d, 2.4, 3)), (C - .04) / 2 + .06, lerp(dieZ(), CZ, ramp(d, 2.4, 3)));
    if (hit(3.7)) { tone(700, 1100, .12, 'square', .14); ctx.floatText(0, C + 3, CZ, pick === 2 ? 'wheee!' : 'oh.', WHITE); ctx.emit(0, C + 1, CZ, [GOLD, WHITE], { n: 30, speed: 4, up: 4, size: .2 }); }
    if (hit(4.3)) tly('out', 'I will come. Nobody ends anything without telling me.');
  }

  /* =====================================================================
     framework hooks
     ===================================================================== */
  function start(b) {
    dispose();
    const stage = stageOf();
    Object.assign(S, { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: 4, bz: 6, win: 0, allow: 0, open: 0, seed: 1 + (Math.random() * 9998 | 0), pt: 0, di: 3, dj: 3, df: 0, want: 6, faceNo: 0, pick: 0 });
    for (const k in L) delete L[k];
    Object.assign(L, { clock: 0, fired: -1, sent: -1, cool: 1, deck: [], said: {}, dead: 0, wasHost: ctx.isHost(), lastT: 0, intro: true, tick: {}, armed: {}, alive: {}, hold: [0, 0, 0, 0], marks: [], rolling: [], cards: [], shots: [], pending: 0, dieRest: 0, lost: 0, nextTurn: 6, sideT: 5, clangAt: 0, tallyN: 9, allies: ctx.allies?.() ?? {}, introAt: 0 });
    G = { root: new THREE.Group(), own: [], boxes: 0 };
    G.root.name = 'titan-tallyho';
    stage.add(G.root);
    G.geo = { box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1), disc: new THREE.CircleGeometry(1, 40), hoop: new THREE.RingGeometry(.86, 1, 40), wall: new THREE.CylinderGeometry(1, 1, 1, 64, 1, true) };
    G.wallBase = Float32Array.from(G.geo.wall.attributes.position.array);
    // she wears her own copies of the shared materials, with a clear hole round this goblin
    G.lit = copy(M.body, THREE.MeshLambertMaterial); G.lamp = copy(M.glow, THREE.MeshBasicMaterial);
    G.plain = M.body; G.plainGlow = M.glow;
    G.white = holed(new THREE.MeshBasicMaterial({ color: '#ffc4d8' }));
    G.starMat = new THREE.MeshBasicMaterial({ color: '#fff0d0', fog: false }); G.own.push(G.starMat);
    G.aim = new THREE.Object3D();
    S.want = pickWant();
    buildArena(); buildDie(); buildGown(); buildHead(); buildArms(); buildProps();
    G.neck = model(G.root, bb => { bb.box(0, 0, .5, 1.25, 1.25, 1, PORC, 'plain'); bb.box(0, 0, .5, 1.45, 1.45, .12, GOLD_D, 'metal'); });
    tally(L.tallyN);
    markShadows();
    b.x = 0; b.y = 0; b.z = BZ; b.invuln = 1;
    Object.assign(b.target, { visible: false, x: 0, y: -60, z: BZ, r: .1 });
    // room to see all of her
    if (stage.fog) { G.fog = [stage.fog.near, stage.fog.far, stage.fog.color.clone()]; stage.fog.near = 55; stage.fog.far = 135; }
    if (stage.background?.isColor) G.bg = stage.background.clone();
    const before = stage.onBeforeRender;
    G.before = before;
    stage.onBeforeRender = (renderer, s, camera, target) => { before?.call(stage, renderer, s, camera, target); if (!camera.isPerspectiveCamera) return; L.wide = camera.aspect > 1.7; L.tall = camera.aspect < 1; if (camera.far < 170) { camera.far = 170; camera.updateProjectionMatrix(); } };
    frame(b, 0, false);
  }

  function markShadows() { G.root.traverse(o => { if (o.isMesh && !o.castShadow) o.userData.noShadow = true; }); }

  function ambient(dt) {
    const stage = stageOf(), t = L.clock;
    const col = G.skyCol ??= new THREE.Color(), want = ['#1c1036', '#2a0c28', '#08203a', '#24123e'][S.phase - 1] ?? '#1c1036';
    col.set(want);
    if (stage.background?.isColor) stage.background.lerp(col, Math.min(1, dt * 1.5 || 1));
    stage.fog?.color.lerp(col, Math.min(1, dt * 1.5 || 1));
    G.sky.rotation.y = Math.sin(t * .04) * .12;
    G.starMat.color.set(S.phase === 3 ? '#c8f8ff' : '#fff0d0');
    for (let k = 0; k < 10; k++) { const s = k & 1 ? 1 : -1, y = 3 + (k % 5) * 4.6 + Math.sin(t * .7 + k) * .9; put(G.drift, k, s * (24 + (k % 3) * 5), y, -30 + (k >> 1) * 8, t * .3 + k, t * .22 + k * 2, k, .8 + (k % 3) * .3); }
    for (let k = 0; k < 8; k++) { const s = k & 1 ? 1 : -1; put(G.drift2, k, s * (20 + (k % 4) * 4), -6 + (k % 3) * 9 + Math.sin(t * .5 + k * 2) * 1.2, -44 + (k >> 1) * 11, Math.sin(t * .3 + k) * .5, t * .2 + k, s * .4 + Math.sin(t * .4 + k) * .3, 1.2); }
    if (!L.dead && Math.random() < dt * 5) ctx.emit(rand(-20, 20), -2, rand(-28, -10), [GOLD, '#ff6aa8', '#7adcf0'], { n: 1, speed: .3, up: 3, g: -.4, life: 2.4, size: .2 });
  }

  function frame(b, dt, isHost) {
    if (!G) return;
    L.clock += dt;
    if (isHost && !L.wasHost) {                      // taking over: never repeat markers already sent
      L.sent = S.t; L.cool = 1; L.pending = L.clock + 2.2; L.hold.fill(0); L.armed = {}; L.alive = {}; L.sideT = 3; L.deck = [];
      L.nextTurn = 6 + Math.ceil(Math.max(0, S.pt - 6) / TURN_EVERY) * TURN_EVERY; if (L.nextTurn <= S.pt) L.nextTurn = S.pt + TURN_EVERY; L.dance = S.open * 3 * (S.phase === 4 && !S.pick ? 1 : 0); L.card = 0; L.dieRest = L.clock + .4;
    }
    L.wasHost = isHost;
    const intro = b.intro > 0, dead = b.dead > 0;
    if (dead) {
      if (!L.dead) {
        L.dead = .0001; if (S.phase === 4 && !S.pick) S.pick = 3;
        S.move = 0; S.trans = 0; S.win = 0; G.mark.visible = false; flash(false); L.marks.length = 0; L.rolling.length = 0; L.cards.length = 0; L.shots.length = 0;
        if (ctx.me.dead <= 0 && Math.abs(ctx.me.z - CZ) < 3 && Math.abs(ctx.me.x) < 3) place(ctx.me.x, CZ + 4.5, 1);
        ctx.me.y = 0; L.lifted = false;
      }
      b.invuln = 0;
    } else if (!intro) {
      if (L.intro) { L.intro = false; L.fired = -1; }
      if (S.trans > 0) {
        const before = TR[S.phase] - S.trans;
        S.trans = Math.max(0, S.trans - dt);
        transitionCues(L.lastT, TR[S.phase] - S.trans); L.lastT = TR[S.phase] - S.trans;
        if (before < .2) flash(false);
      }
      if (S.move) {
        const prev = L.fired;
        S.t += dt * (S.win > 0 && S.move === MOVE.flick ? .4 : 1);
        moveCues(prev, S.t);
        L.fired = S.t;
        if (isHost) {
          for (const [when, f] of timeline(S.move)) if (L.sent < when && S.t >= when) f();
          L.sent = Math.max(L.sent, S.t);
        }
      }
      if (isHost) hostTurn(b, dt);
      else if (S.win > 0) S.win = Math.max(0, S.win - dt);
      b.invuln = !S.trans && (S.win > 0 || S.phase === 4 && S.pt > 2) ? 0 : 1;
      if (!isHost && !S.trans) S.pt = Math.min(999, S.pt + dt);
      if (S.phase === 1 && S.pt > 1.2) nib('h1', 'Lean on the big die: it tips AWAY from you!');
      if (S.phase === 1 && S.pt > 5) nib('h2', 'Land HER losing number and she misses a turn!');
    }
    // her pose: idle, then whatever the move, the change of rules, the entrance or the end adds
    idlePose(L.clock);
    const stoop = S.phase === 3 ? ramp(TR[3] - S.trans, 1, 3) : 0;
    if (stoop) { P.hy -= 4.4 * stoop; P.hz += 3 * stoop; P.sink += 3.4 * stoop; P.pitch += .1 * stoop; for (let i = 0; i < 4; i++) P.hands[i].y -= (i < 2 ? 4.6 : 1.6) * stoop; }
    let snap = false;
    if (dead) deathPose(b.dead, L.clock);
    else if (intro) {
      const k = clamp((3.4 - b.intro) / 3.4, 0, 1);
      introPose(k, L.clock); snap = true;
      for (let n = 0; n < 6; n++) if (at_(L.introAt, k, .12 + n * .07)) { thud((n & 1 ? 1 : -1) * (5.5 + n * .5), CZ - H - .4, .35); tone(180 + n * 60, 90, .15, 'square', .12); }
      if (at_(L.introAt, k, .55)) { tone(90, 400, .9, 'sawtooth', .18); ctx.shake(.5); }
      if (at_(L.introAt, k, .7)) { thud(0, CZ - H, .8); nib('in2', 'Then we are going to have to beat you.'); }
      if (at_(L.introAt, k, .32)) tly('in1', 'While a game is on, NOBODY clears the table. So ours never ends, darlings.');
      L.introAt = k;
    } else {
      if (S.trans > 0) transitionPose(TR[S.phase] - S.trans);
      if (S.move && !S.trans) movePose(S.t);
      if (S.win > 0 || S.phase === 4) {
        L.slump = Math.min(1, (L.slump ?? 0) + dt * (S.phase === 4 ? 1 : 3));
        if (S.pick !== 2) { const keep = S.move === MOVE.flick ? P.hands.map(h => ({ ...h })) : null; slumpPose(ease(L.slump), L.clock); if (keep) { const i = S.ax > 0 ? 3 : 2; Object.assign(P.hands[i], keep[i]); } }
        if (S.phase === 4) finisherPose(L.clock);
      } else if (L.slump > 0) { L.slump = Math.max(0, L.slump - dt * 2); slumpPose(ease(L.slump), L.clock); }
    }
    applyPose(dt, snap || dt === 0);
    // a tally mark for every move she makes
    if (S.move && S.seq !== L.tallySeq && S.move !== MOVE.recover) { L.tallySeq = S.seq; L.tallyN = Math.min(80, L.tallyN + 1); tally(L.tallyN); }
    const me = ctx.me, big = me.formT > 0 || me.giant > 0;
    hero.value.set(me.x, (me.y ?? 0) + (big ? 1.2 : .75), me.z, intro || dead || me.dead > 0 ? 0 : big ? 2.6 : 1.7);
    ambient(dt);
    placeBox();
    placeGlass();
    if (!dead && !intro) goblin(dt, dt > 0);
    feelDie(dt);
    placeDie(dt);
    placeProps();
    placeFinisher();
    if (!dead && !intro) {
      const d = timed(me.x, me.z, S.t);
      if (d && !S.trans) hurt(d);
      if (S.move === MOVE.sweep && at_(L.sweptT ?? -1, S.t, SWEEP) && !sweepSafe(me.x, me.z)) hurt({ dmg: DMG.B, tag: 'sweep', st: 'flat' });
      L.sweptT = S.move === MOVE.sweep ? S.t : -1;
    }
    setWeak(b, dt);
    // blows that land on nothing still ring
    const swings = ctx.swings?.() ?? [];
    if (!dead && !intro && !S.win && S.phase < 4) for (const s of swings) if (Math.hypot(s.x - dieX(), s.z - dieZ()) < 2.8 || s.z < CZ - H + 2.2) clang(s.x, s.z);
    L.shots = L.shots.filter(s => L.clock - s.born < s.life);
    if (L.marks.length > 24 || L.marks.some(m => m.done)) L.marks = L.marks.filter(m => !m.done && m.t < m.time + .2);
    if (dead) { deathScene(b, dt); L.dead = b.dead; }
    else { G.tiny.visible = false; hideAll(G.shards); hideAll(G.confetti); }
  }
  function placeFinisher() {
    const on = S.phase === 4 && !S.trans && !L.dead, t = L.clock;
    const [ci, cj] = cardCell();
    G.secret.visible = on && canCheat();
    if (G.secret.visible) {
      G.secret.position.set(cellX(ci), .12 + (S.pick === 1 ? 1.6 + Math.sin(t * 4) * .2 : S.open * .4), cellZ(cj));
      G.secret.rotation.set(S.pick === 1 ? .5 : 0, S.pick === 1 ? 0 : .35 + Math.sin(t * 9) * .03 * S.open, 0);
      G.joker.visible = S.pick === 1; G.secretRing.visible = !S.pick;
      if (!S.pick && Math.random() < .12) ctx.emit(cellX(ci) + rand(-.8, .8), .4, cellZ(cj) + rand(-1, 1), ['#c86aff', WHITE], { n: 1, speed: .3, up: 3, g: -1, life: .8, size: .18 });
    }
    G.danceRing.visible = on && S.pick !== 1;
    G.danceRing.position.set(dieX(), .13, dieZ()); G.danceRing.scale.setScalar(4.6 + Math.sin(t * 6) * .12 + (S.pick === 2 ? 1 : 0));
    const dancing = on && (S.pick === 2 || S.open > 0 && S.pick !== 1);
    for (let k = 0; k < 8; k++) {
      if (!on || S.pick === 1) { hide(G.notes, k); continue; }
      const a = k / 8 * TAU + t * (dancing ? 1.4 : .4), r = 4.4;
      put(G.notes, k, dieX() + Math.sin(a) * r, .9 + Math.abs(Math.sin(t * (dancing ? 9 : 3) + k)) * (dancing ? 1.1 : .25), dieZ() + Math.cos(a) * r, 0, 0, Math.sin(t * 6 + k) * .25, dancing ? 1.15 : .8);
    }
  }

  const code = () => [S.phase, r2(S.trans), S.move, r2(S.t), S.seq, S.ax, S.az, S.bx, S.bz, r2(S.win), Math.round(S.allow * 1000) / 1000, S.open, S.seed, r1(S.pt), S.di, S.dj, S.df, S.want, S.faceNo, S.pick];
  function apply(b, n) {
    if (!G || !Array.isArray(n) || n.length < 20 || !n.every(Number.isFinite)) return;
    const [phase, trans, move, t, seq, ax, az, bx, bz, win, allow, open, seed, pt, di, dj, df, want, faceNo, pick] = n;
    if ((seed | 0) !== S.seed) { S.seed = seed | 0; reseed(); }
    const p = clamp(phase | 0, 1, 4);
    if (p !== S.phase) { S.phase = p; S.trans = clamp(trans, 0, TR[p]); L.lastT = TR[p] - S.trans < .7 ? 0 : TR[p] - S.trans; L.slump = 0; }
    else if (Math.abs(trans - S.trans) > .3) S.trans = clamp(trans, 0, TR[p]);
    if ((seq | 0) !== S.seq || (move | 0) !== S.move) {
      // a move that is only just about to end here is left to end by itself
      if (!(move === 0 && S.move && (seq | 0) === S.seq && S.t > durOf(S.move) - .35)) { S.move = NAMES[move | 0] ? move | 0 : 0; S.t = t; L.fired = t < .5 ? -1 : t; L.sent = t; }
    } else if (Math.abs(t - S.t) > .3) S.t = t;
    if (Math.abs(win - S.win) > .3 || !win || !S.win) S.win = Math.max(0, win);
    if (Math.abs(pt - S.pt) > .3) S.pt = pt;
    Object.assign(S, { seq: seq | 0, ax, az, bx, bz, allow, open, di: clamp(di | 0, 0, 6), dj: clamp(dj | 0, 0, 6), df: clamp(df | 0, 0, 23), want: clamp(want | 0, 1, 6), faceNo: clamp(faceNo | 0, 0, 999), pick: clamp(pick | 0, 0, 3) });
  }
  function reseed() {                               // a guest learns the host's box: rebuild the pits and posts
    G.faces.forEach(dressFace);
    if (G.faces[0].hazards) G.faces[0].hazards.visible = false;
    markShadows();
  }

  function dispose() {
    if (!G) return;
    const stage = stageOf(), me = ctx.me;
    if (L.flashed) flash(false);
    stage.remove(G.root);
    G.root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); });
    Object.values(G.geo).forEach(g => g.dispose());
    G.own.forEach(m => m.dispose());
    if (G.fog && stage.fog) { stage.fog.near = G.fog[0]; stage.fog.far = G.fog[1]; stage.fog.color.copy(G.fog[2]); }
    if (G.bg && stage.background?.isColor) stage.background.copy(G.bg);
    stage.onBeforeRender = G.before ?? (() => {});
    if (me && (L.lifted || L.hop)) { me.y = 0; me.vy = 0; }
    L.lifted = false; L.marks = []; L.shots = []; L.cards = []; L.rolling = [];
    G = null;
  }

  function hud() {
    if (!G || L.dead) return '';
    if (L.intro) return '';
    if (S.phase === 4) return S.pick === 1 ? 'CHEAT PLAYED! NOW BONK HER' : S.pick === 2 ? 'SHE IS DANCING! ONE BONK' : 'BONK, CHEAT OR ALL DANCE';
    if (S.trans > 0) return S.phase === 2 ? 'SHE IS SHUTTING THE BOX!' : 'THE RULES ARE CHANGING!';
    if (S.win > 0) return 'BONK HER! SHE MISSES A TURN';
    if (turning()) return S.t < ARROW ? (turnDir(S.seed, S.faceNo) > 0 ? '<< THE BOX WILL ROLL LEFT' : 'THE BOX WILL ROLL RIGHT >>') : 'HANG ON!';
    if (S.move === MOVE.sweep) return 'GET ON A GOLD SQUARE!';
    if (S.move === MOVE.march) return 'FIND THE GAP IN THE PAWNS';
    if (S.move === MOVE.thump) return 'ROLL THROUGH THE RING';
    if (S.move === MOVE.recover) return 'SHE IS UP AGAIN';
    return S.phase === 3 ? `SLIDE INTO THE DIE: SHOW ${S.want}` : `LEAN ON THE DIE: SHOW ${S.want}`;
  }

  // would standing at x, z at any time in the next `ahead` seconds be a mistake?
  function danger(x, z, ahead = 0, y) {
    if (!G || L.dead || L.intro) return false;
    if (pitAt(x, z)) return true;
    for (const w of L.marks) if (!w.done && w.time - w.t <= ahead + .12 && hits(w, x, z)) return true;
    for (const s of L.shots) for (let u = 0; u <= ahead + .001; u += .05) {
      const age = L.clock + u - s.born; if (age > s.life) break;
      if (Math.hypot(s.x + Math.sin(s.dir) * s.speed * age - x, s.z + Math.cos(s.dir) * s.speed * age - z) < .7) return true;
    }
    if (S.move === MOVE.thump || S.move === MOVE.march) for (let u = 0; u <= ahead + .001; u += .05) if (timed(x, z, S.t + u)) return true;
    if (S.move === MOVE.sweep && S.t < SWEEP + .05 && SWEEP - S.t <= ahead + .12 && !sweepSafe(x, z)) return true;
    return false;
  }
  function info() {
    const s = G && S.phase < 4 ? search(S.di, S.dj, S.df, dieStop, S.phase === 3) : null, d = s ? s.first[S.want] : undefined;
    return {
      phase: S.phase, move: NAMES[S.move] || null, win: S.win, open: S.open, step: s ? s.dist[S.want] : 0,
      t: S.t, trans: S.trans, want: S.want, pick: S.pick, allow: S.allow,
      die: { x: dieX(), z: dieZ(), top: ORI.top[S.df] }, tip: d === undefined ? null : { x: DIRS[d][0], z: DIRS[d][1] },
      weak: S.win > 0 || S.phase === 4 ? { x: weakAt()[0], z: weakAt()[1] } : null,
      card: S.phase === 4 && canCheat() ? { x: cellX(cardCell()[0]), z: cellZ(cardCell()[1]) } : null,
      sliding: sliding(), boxes: G?.boxes ?? 0,
      blocks: [...Array(49).keys()].filter(k => G && solidCell(k % 7, k / 7 | 0)).map(k => ({ x: cellX(k % 7), z: cellZ(k / 7 | 0) }))
    };
  }

  ['flick', 'clap', 'hop', 'stand', 'tumble'].forEach(rider);

  const _ = null;
  return {
    id: 'tallyho', gate: 'tallyho', setPiece: true,
    name: 'Tallyho, the Endless Game', title: 'While the game is on, nobody sleeps', color: '#ff6aa8',
    hp: 3200, radius: 3, height: 15, speed: 0, final: false, moves: [], deathTime: DEATH,
    outcomes: ['fair', 'cheat', 'teach'],
    make: () => ({ root: new THREE.Group(), world: true, pose() {} }),
    custom: {
      layout(N) {
        const atc = i => (i - (N - 1) / 2) * 1.5, cell = v => Math.floor(v / 1.5 + (N - 1) / 2 + .5);
        return { open: (i, j) => Math.hypot(atc(i), atc(j) - CZ) <= 13.5, start: [cell(0), cell(9)], boss: [cell(0), cell(BZ)] };
      },
      theme: { sky: '#1c1036', brick: [70, 36, 30], floor: [60, 34, 38], flame: ['#ffd23d', '#fff0a0'], light: [1, .9, .82], base: [.8, .76, .8], air: ['#ffd23d', '#ff90c0', '#c8b0ff'], pattern: 'tiles', wallH: 0, noTorch: true, noOuter: true, leaf: true },
      song: { bpm: 168, wave: 'square', lead: [7, 11, 14, 12, 11, 9, 7, _, 9, 12, 16, 14, 12, 11, 9, _], bass: [-5, _, 2, _, -7, _, 0, _] },
      start,
      update: (b, dt, isHost) => frame(b, dt, isHost),
      state: code, apply, dispose, damageIn,
      hud: () => hud(),
      outcome: () => S.pick === 1 ? 'cheat' : S.pick === 2 ? 'teach' : 'fair',
      danger, info,
      // behind the goblin, high enough to read the squares, low enough that she towers over the rim
      camera(b) {
        const cams = [{ dist: 16, pitch: .5, lift: 3.6 }, { dist: 17, pitch: .6, lift: 3.6 }, { dist: 18.5, pitch: .74, lift: 3 }, { dist: 16, pitch: .52, lift: 3.4 }];
        let c = cams[S.phase - 1];
        if (S.trans > 0 && S.phase > 1) { const a = cams[S.phase - 2], k = ramp(TR[S.phase] - S.trans, .3, 2.5); c = { dist: lerp(a.dist, c.dist, k), pitch: lerp(a.pitch, c.pitch, k), lift: lerp(a.lift, c.lift, k) }; }
        const slump = S.win > 0 ? 1 : 0;
        return { dist: c.dist + (L.wide ? .8 : 0) + (L.tall ? 7 + slump * 3 : 0), pitch: c.pitch + (L.tall ? .06 : 0) - slump * .03, lift: c.lift + (L.tall ? 3.2 : 0) - slump * .2, yaw: 0, track: 0 };
      },
      // the entrance and the goodbye have their own camera; returns false the rest of the time
      shot(b, camera) {
        const tall = camera.aspect < 1 ? 1.45 : 1;
        if (b.dead > 0) {
          const k = ramp(b.dead, 0, .8), end = ramp(b.dead, 2.9, 4.4);
          camera.position.set(Math.sin(b.dead * .7) * 5 * (1 - end), lerp(lerp(10, 11.5, k), 6.2, end), lerp(lerp(19, 21 * tall, k), CZ + 9 * tall, end));
          camera.lookAt(0, lerp(9, tall > 1 ? 7.4 : 4.8, end), lerp(-14, CZ, end));   // she sits below the title and the buttons
          return true;
        }
        if (b.intro > .5) {
          const k = clamp((3.4 - b.intro) / 2.9, 0, 1), back = ramp(k, .3, .75);
          camera.position.set(lerp(-10, 0, ease(k / .7)), lerp(6.5, 9.5, back), lerp(20, 27 * tall, back));
          camera.lookAt(lerp(-4, 0, ramp(k, .1, .5)), lerp(2.5, 7.5, back), lerp(CZ - H, -16, back));
          return true;
        }
        return false;
      }
    }
  };
}
