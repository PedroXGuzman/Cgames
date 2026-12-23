// Baron Brumble, Overdrawn: the sky's landlord, swollen with every drop he ever hoarded. A thunderhead in a
// waistcoat, taller than his own penthouse, at the end of the sky road.
// THE RENT (his roof), FREEFALL (he whips the roof away and falls face up below you), KITE STRINGS (side on, you
// swing under kites tied to his hat), then THE BILL IS DUE: the team chooses pay, forge or evict.
// The opener is one verb all the way through: get the giant serving fork into his own lightning, and he goes soggy.
// Every pose, telegraph and danger comes from a few numbers (state()), so guests draw exactly what the host plays.
// The camera must use custom.camera(b) during the fight and custom.shot(b, camera) for entrance and death.
// custom.damageIn(b, dmg) is REQUIRED: the host must pass every blow through it before the boss loses hp.
// Optional ctx extras, all safe to leave out: has(item), party() entries with dodge (bool), fx.*, say, drop.

export function createTitan(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS;
  const CZ = 1.5, RAD = 13.5, BZ = -20, TAU = Math.PI * 2, DEATH = 5.2, PIVOT = 13.5, ANCHORS = [-7.2, -2.4, 2.4, 7.2], FALL_Y = 10;
  const NAME = 'Baron Brumble, Overdrawn', TITLE = 'Landlord of every last drop', COLOR = '#8a9cff';
  const PACE = [1, 1.1, 1.2], REST = [.6, .45, .3], RELIEF = [1, 1, .95, .9];
  const TIER = { L: { dmg: 12, warn: [1, .9, .8] }, M: { dmg: 18, warn: [1.2, 1.05, .95] }, H: { dmg: 26, warn: [1.4, 1.25, 1.15] }, B: { dmg: 32, warn: [1.7, 1.7, 1.7] } };
  // cloud, cloth and brass. The dangers own hot pink and lightning yellow; safe is green; hit-me is gold.
  const STORM = '#3b3a6c', MID = '#565a90', LIGHT = '#7b81b4', PALE = '#aab4dc', RIM = '#dfe6ff', DEEP = '#282752', NIGHT = '#1c2148';
  const PLUM = '#642c62', PLUM_D = '#45204c', PLUM_L = '#8a447e', BRASS = '#e8b45a', BRASS_D = '#a8782e', BOLT = '#fff27a', RAIN = '#5ac8ff';
  const WOOD = '#7a5238', WOOD_D = '#4e3228', SKIN = '#a6acd8', ROSE = '#b77fb4', PAPER = '#f2ecd6', INK = '#1a1230';
  const DANGER = '#ff3b6a', SAFE = '#4cff9a', GOLD = '#ffe14d';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a, b) => a + Math.random() * (b - a), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const rnd = (a, b = 0) => { let h = Math.imul((a | 0) + 1, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const inside = (x, z, r) => { const dz = z - CZ, d = Math.hypot(x, dz); return d > r ? [x * r / d, CZ + dz * r / d] : [x, z]; };
  const tone = (...a) => ctx.tone?.(...a);

  let G = null;                                   // everything built for the fight
  // the host's numbers; state() sends them in this order
  const S = { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 4, bx: 3, bz: 5, win: 0, allow: 0, open: 0, seed: 1, pt: 0, fork: 0, gx: 0, gz: -3.5, pick: 0, charge: 1 };
  const L = {};                                   // this device's own bookkeeping

  /* ---------- who is here ---------- */
  const goblins = () => Math.max(1, ctx.party().length);
  const crew = () => [...ctx.party()].sort((a, b) => a.peer < b.peer ? -1 : a.peer > b.peer ? 1 : 0);
  const myPeer = () => ctx.party()[0]?.peer;
  const carrier = () => S.fork > 0 ? crew()[S.fork - 1] ?? null : null;
  const iCarry = () => S.fork > 0 && carrier()?.peer === myPeer();
  const relief = () => RELIEF[Math.min(3, goblins() - 1)];
  const idx = () => clamp(S.phase, 1, 3) - 1;                // which column of the tables we are in
  const pace = () => S.win > 0 ? .4 : PACE[idx()];           // a soggy landlord still swings, slowly
  // where the goblins are held: on a floor, falling, or swinging from his kites
  const mode = () => {
    if (G?.dead) return 'flat';
    if (S.phase === 2) return S.trans > 2.5 ? 'flat' : 'fall';
    if (S.phase === 3) return S.trans > 2 ? 'fall' : S.win > 0 ? 'flat' : 'kite';
    if (S.phase === 4) return S.trans > 2.6 ? 'kite' : 'flat';
    return 'flat';
  };

  /* ---------- little model helpers ---------- */
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  function model(parent, build, { x = 0, y = 0, z = 0, see = false, dense = 1, cast = false } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l);
    const lit = b.mesh(g, see ? M.world : M.body); l.mesh(g, see ? M.worldGlow : M.glow);
    G.boxes += b.size + l.size;
    if (lit && cast) lit.castShadow = true;
    return g;
  }
  function soft(color, opacity, add = false) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    G.own.push(m); return m;
  }
  const flat = (color, fog = true) => { const key = color + fog; if (!G.flats.has(key)) { const m = new THREE.MeshBasicMaterial({ color, fog }); G.own.push(m); G.flats.set(key, m); } return G.flats.get(key); };
  function mesh(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.shared = true; parent.add(m); return m; }
  // a blocky ball of cloud: no seams, a pale cap where the moon catches it and a dark belly
  const ball = (b, x, y, z, r, c, kind = 'plain') => { b.box(x, y, z, r * 2, r * 1.25, r * 1.25, c, kind); b.box(x, y, z, r * 1.25, r * 2, r * 1.25, c, kind); b.box(x, y, z, r * 1.25, r * 1.25, r * 2, c, kind); b.box(x, y, z, r * 1.66, r * 1.66, r * 1.66, c, kind); };
  const puff = (b, x, y, z, r, c, hi, lo) => {
    ball(b, x, y, z, r, c, 'snow');
    if (hi) { b.box(x - r * .1, y + r * .93, z + r * .05, r * 1.15, r * .2, r * 1.15, hi, 'snow'); b.box(x - r * .25, y + r * 1.07, z, r * .6, r * .14, r * .6, hi, 'snow'); }
    if (lo) b.box(x, y - r * .92, z, r * 1.18, r * .22, r * 1.18, lo, 'fur');
  };
  // tiny block lettering for the stamps and the bill
  const FONT = { F: '111100110100100', O: '111101101101111', R: '110101110101101', W: '1000110001101011010101010', I: '111010010010111', N: '110101101101101', T: '111010010010010', E: '111100110100111', P: '111101111100100', A: '010101111101101', D: '110101101101110', U: '101101101101111' };
  function letters(b, text, x, y, z, s, color) {
    const wide = ch => (FONT[ch]?.length ?? 15) / 5, w = [...text].reduce((v, ch) => v + wide(ch) + 1, -1) * s;
    let cx = x - w / 2;
    for (const ch of text) {
      const f = FONT[ch] ?? '', n = wide(ch);
      for (let k = 0; k < f.length; k++) if (f[k] === '1') b.box(cx + (k % n) * s + s / 2, y - (k / n | 0) * s + 2 * s, z, s * 1.04, s * 1.04, s * .5, color);
      cx += (n + 1) * s;
    }
  }

  /* ---------- a way to see yourself: goblins walk right under his belly ---------- */
  const hero = { value: new THREE.Vector4() };
  function holed(mat) {
    kit.seeThrough(mat);
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer); shader.uniforms.baronHero = hero;
      shader.fragmentShader = 'uniform vec4 baronHero;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        if (baronHero.w > 0.0) {
          vec3 to = (viewMatrix * vec4(baronHero.xyz, 1.0)).xyz, at = (viewMatrix * vec4(vSeeAt, 1.0)).xyz;
          float len = length(to), along = dot(at, to) / len;
          if (along < len - 0.2) {
            float off = length(at - to / len * along) * len / max(along, 0.5);
            vec2 px = mod(floor(gl_FragCoord.xy), 4.0);
            float dither = mod(px.x * 2.0 + px.y * 3.0, 4.0) * 0.25 + mod(px.x + px.y * 2.0, 4.0) * 0.0625 + 0.03;
            if (1.0 - smoothstep(baronHero.w * 0.7, baronHero.w, off) > dither) discard;
          }
        }`);
    };
    mat.customProgramCacheKey = () => key() + '|baron';
    G.own.push(mat);
    return mat;
  }
  // he wears his own copies of the shared materials (so he can turn soggy), with the see-hole
  function seeHim(root) {
    const copy = (base, Type) => { const mat = new Type({ vertexColors: true, map: kit.atlas }); mat.onBeforeCompile = base.onBeforeCompile; mat.customProgramCacheKey = base.customProgramCacheKey; return holed(mat); };
    G.lit = copy(M.body, THREE.MeshLambertMaterial); G.lamp = copy(M.glow, THREE.MeshBasicMaterial);
    G.lit.emissive = new THREE.Color('#14122c');              // storm clouds keep a little light of their own at night
    root.traverse(o => { if (!o.isMesh) return; if (o.material === M.body) o.material = G.lit; else if (o.material === M.glow) o.material = G.lamp; });
    G.flashMat = holed(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  }

  /* ---------- the penthouse roof ---------- */
  function buildRoof() {
    const roof = G.roof = group(G.root);
    // the deck in twelve wedges, so he can whip it away
    const SEG = 12;
    const wedge = (b, s, cx, cz) => {
        for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
          const x = i * 1.4, z = j * 1.4, d = Math.hypot(x, z);
          if (d > RAD + .5 || Math.floor(((Math.atan2(x, z) + TAU) % TAU) / TAU * SEG) !== s) continue;
          const v = rnd(i + 20, j + 40), band = d > 4.1 && d < 5.4, edge = d > 12.3;
          const c = edge ? (v > .5 ? '#59608c' : '#50577f') : band ? '#6a5a7e' : ['#353d66', '#3b446e', '#414a75', '#323a60'][v * 4 | 0];
          b.box(x - cx, -.25 + (v * .012), z + CZ - cz, 1.42, .56, 1.42, c, edge ? 'stone' : v > .8 ? 'crack' : 'stone');
        }
        for (let k = 0; k < 8; k++) {                             // brass compass inlay and coin studs
          const a = (s + k / 8) / SEG * TAU;
          b.box(Math.sin(a) * 4.75 - cx, .045, Math.cos(a) * 4.75 + CZ - cz, .55, .03, .16, BRASS_D, 'plain', 0, a);
          b.box(Math.sin(a) * 12.15 - cx, .045, Math.cos(a) * 12.15 + CZ - cz, .64, .03, .13, BRASS_D, 'plain', 0, a);
        }
        // the brass rail round the edge
        for (let k = 0; k < 4; k++) {
          const a = (s + (k + .5) / 4) / SEG * TAU, X = Math.sin(a) * 14.15 - cx, Z = Math.cos(a) * 14.15 + CZ - cz;
          b.box(X, .55, Z, .2, 1.1, .2, BRASS_D, 'metal', 0, a); b.box(X, 1.14, Z, .34, .22, .34, BRASS, 'metal', 0, a);
          b.box(X, .98, Z, 1.95, .13, .13, BRASS, 'metal', 0, a); b.box(X, .55, Z, 1.95, .08, .08, BRASS_D, 'metal', 0, a);
          b.box(Math.sin(a) * 14.1 - cx, -.3, Math.cos(a) * 14.1 + CZ - cz, 1.95, .7, 1, '#6a6f9a', 'brick', 0, a);
        }
    };
    G.deck = model(roof, b => { for (let s = 0; s < SEG; s++) wedge(b, s, 0, 0); }, { see: true, dense: .9 });
    G.wedges = Array.from({ length: SEG }, (_, s) => {
      const mid = (s + .5) / SEG * TAU, cx = Math.sin(mid) * 8.5, cz = CZ + Math.cos(mid) * 8.5;
      const g = model(roof, b => wedge(b, s, cx, cz), { x: cx, z: cz, see: true, dense: .9 });
      g.visible = false;
      return { g, x: cx, z: cz, delay: rnd(s, 3) * .35, spin: [rnd(s, 4) - .5, rnd(s, 5) - .5, rnd(s, 6) - .5] };
    });
    // the building under the deck, and everything standing on it outside the rail
    G.building = model(roof, (b, l) => {
      for (let k = 0; k < 44; k++) {
        const a = k / 44 * TAU, X = Math.sin(a) * 13.9, Z = CZ + Math.cos(a) * 13.9;
        b.box(X, -3.6, Z, 2.1, 6, 1, k % 2 ? '#4a4874' : '#545282', 'brick', 0, a); b.box(Math.sin(a) * 14.15, -6.7, CZ + Math.cos(a) * 14.15, 2.15, .5, 1.3, BRASS_D, 'metal', 0, a);
        if (k % 2) { l.box(Math.sin(a) * 14.43, -3.2, CZ + Math.cos(a) * 14.43, .75, 1.3, .06, k % 5 ? '#ffd27a' : '#5a5a90', 'plain', 0, a); b.box(Math.sin(a) * 14.46, -3.2, CZ + Math.cos(a) * 14.46, .1, 1.3, .05, INK, 'plain', 0, a); }
      }
    }, { see: true, dense: .6 });
    const barrel = (b, x, z, stamp) => {
      b.box(x, .0, z, 4.2, .4, 4.2, '#4a4874', 'brick');
      b.box(x, 1.9, z, 2.5, 3.5, 2.5, WOOD, 'wood'); b.box(x, 1.9, z, 2.9, 3.3, 1.7, WOOD, 'wood'); b.box(x, 1.9, z, 1.7, 3.3, 2.9, WOOD, 'wood');
      for (const y of [.6, 1.9, 3.3]) { b.box(x, y, z, 3.05, .24, 1.85, BRASS_D, 'metal'); b.box(x, y, z, 1.85, .24, 3.05, BRASS_D, 'metal'); }
      b.box(x, 3.72, z, 2.3, .2, 2.3, WOOD_D, 'wood');
      if (stamp) { b.box(x, 2.1, z + 1.5, 3.7, 2.5, .08, PAPER, 'cloth'); letters(b, 'FOR', x, 2.65, z + 1.57, .2, '#b8243a'); letters(b, 'WINTER', x, 1.45, z + 1.57, .132, '#b8243a'); }
    };
    const ledgers = (b, x, z, n, R) => { let y = 0; for (let k = 0; k < n; k++) { const h = .34 + rnd(k, R) * .22, c = ['#8a2a3a', '#2a6a52', '#2a4a8a', '#8a5a2a'][(k + R) % 4], turn = (rnd(k, R + 1) - .5) * .5; b.box(x, y + h / 2, z, 1.9, h, 1.35, c, 'cloth', 0, turn); b.box(x + .06, y + h / 2, z + .05, 1.82, h * .66, 1.34, PAPER, 'plain', 0, turn); y += h; } };
    G.props = model(roof, (b, l) => {
      barrel(b, -16.4, -1.5, true); barrel(b, 16.4, -2.5, true); barrel(b, 16.6, 4.5, false); barrel(b, -16.6, 8.5, false);
      b.box(-16.6, -.05, 2.5, 3, .3, 2.4, '#4a4874', 'brick'); ledgers(b, -16.6, 2.5, 5, 1);
      b.box(16, -.05, 10, 3, .3, 2.4, '#4a4874', 'brick'); ledgers(b, 16, 10, 7, 2);
      // the penthouse: small, smug and dwarfed by its owner
      const px = -19.5, pz = -10;
      b.box(px, .1, pz, 8.4, .5, 7.4, '#4a4874', 'brick');
      b.box(px, 2.6, pz, 6.4, 4.6, 5.4, '#8a7298', 'brick'); b.box(px, 5.1, pz, 7.2, .45, 6.2, BRASS_D, 'metal');
      for (let k = 0; k < 4; k++) b.box(px, 5.55 + k * .5, pz, 6.6 - k * 1.5, .55, 5.8 - k * 1.2, k % 2 ? '#3a2c62' : '#46386a', 'roof');
      b.box(px + 2, 7.2, pz - 1, .9, 2.2, .9, '#6a4a5a', 'brick'); b.box(px + 2, 8.4, pz - 1, 1.2, .3, 1.2, INK);
      b.box(px, 1.55, pz + 2.73, 1.5, 2.5, .14, WOOD_D, 'wood'); l.box(px + .45, 1.5, pz + 2.83, .16, .16, .06, BRASS);
      for (const [wx, wy] of [[-2.1, 2.3], [2.1, 2.3], [-2.1, 4.1], [2.1, 4.1], [0, 4.1]]) { l.box(px + wx, wy, pz + 2.73, 1.1, 1, .08, '#ffd27a'); b.box(px + wx, wy, pz + 2.79, .12, 1, .05, WOOD_D); b.box(px + wx, wy, pz + 2.79, 1.1, .12, .05, WOOD_D); b.box(px + wx, wy - .62, pz + 2.85, 1.35, .18, .3, BRASS_D, 'metal'); }
      // weather vane shaped like a coin, and a sign
      b.box(19.5, 2.8, -9, .22, 5.6, .22, BRASS_D, 'metal'); b.box(19.5, 5.9, -9, 1.5, 1.5, .25, BRASS, 'metal'); l.box(19.5, 5.9, -8.85, .25, .85, .06, '#7a4a12'); b.box(19.5, 4.5, -9, 3, .14, .14, BRASS, 'metal'); b.box(19.5, .1, -9, 2.6, .5, 2.6, '#4a4874', 'brick');
      b.box(19.6, 2, .8, 4.2, 1.7, .3, WOOD_D, 'wood'); b.box(19.6, .5, .8, .3, 1.6, .3, WOOD_D, 'wood'); letters(l, 'NO RAIN', 19.6, 2, 1, .13, BOLT);
    }, { see: true, dense: .7 });
    // the brass grate under his belly (it also serves as the target while falling and on the chain)
    const grate = G.grate = group(G.root);
    G.grateDisc = model(grate, (b, l) => {
      for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; b.box(Math.sin(a) * 1.85, .07, Math.cos(a) * 1.85, .52, .12, .34, k % 2 ? BRASS : BRASS_D, 'metal', 0, a); }
      for (let x = -1.35; x <= 1.36; x += .45) b.box(x, .065, 0, .14, .09, 2 * Math.sqrt(3.2 - x * x), BRASS_D, 'metal');
      b.box(0, .085, 0, 3.6, .08, .16, BRASS, 'metal');
      l.box(0, .12, 0, .62, .05, .2, BOLT, 'plain', 0, .7); l.box(.14, .12, .32, .2, .05, .5, BOLT, 'plain', 0, -.5); l.box(-.14, .12, -.32, .2, .05, .5, BOLT, 'plain', 0, -.5);
    });
    G.grateRing = mesh(grate, G.geo.hoop, soft(BOLT, .9, true), 0, .2, 0); G.grateRing.rotation.x = -Math.PI / 2;
    G.grateGlow = mesh(grate, G.geo.disc, soft(BOLT, .12, true), 0, .15, 0); G.grateGlow.rotation.x = -Math.PI / 2;
    G.beamDown = mesh(G.root, G.geo.tube, soft(BOLT, .16, true)); G.beamDown.visible = false;
  }

  /* ---------- the sky, and the three places below him ---------- */
  function cloudGeo(c, hi, lo) {                  // one cloud, instanced wherever clouds are needed
    const b = kit.builder(.4);
    puff(b, 0, 0, 0, 1, c, hi, lo); puff(b, 1.2, -.2, .1, .72, c, hi, lo); puff(b, -1.25, -.25, -.1, .66, c, hi, lo); puff(b, .3, .15, .7, .6, c, hi, null);
    const tmp = new THREE.Group(), m = b.mesh(tmp);
    G.geos.push(m.geometry); return m.geometry;
  }
  function instances(parent, geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; parent.add(m); return m; }
  const dummy = new THREE.Object3D();
  function place(inst, k, x, y, z, sx, sy = sx, sz = sx, ry = 0, rz = 0) { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, rz); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); inst.setMatrixAt(k, dummy.matrix); }

  function buildSky() {
    const sky = G.sky = group(G.root);
    const stars = G.stars = instances(sky, G.geo.box, flat('#fff6d8', false), 150);
    for (let k = 0; k < 150; k++) { const a = (rnd(k) - .5) * 4.2, far = 74 + rnd(k, 1) * 14, s = .16 + rnd(k, 2) ** 3 * .55; place(stars, k, Math.sin(a) * far, -8 + rnd(k, 3) ** 1.5 * 62, -Math.cos(a) * far, s, s, s, 0, .785); }
    const moon = group(sky, 31, 27, -66);
    model(moon, (b, l) => { ball(l, 0, 0, 0, 4.6, '#fff0c8'); for (const [x, y, s] of [[-1.8, 1.4, 1.5], [1.6, -.9, 1], [.3, 2.3, .8], [-.7, -2.3, .9]]) l.box(x, y, 4.65, s, s, .2, '#e8d49c'); });
    G.halo = mesh(moon, G.geo.disc, soft('#8a9cff', .2, true), 0, 0, -1); G.halo.scale.setScalar(8.4);
    // far towers of thunderhead
    model(sky, (b) => {
      for (const [x, z, n, r] of [[-52, -62, 7, 6.5], [-36, -72, 4, 6], [40, -68, 9, 6], [58, -54, 5, 7], [-64, -40, 5, 7], [16, -78, 3, 7], [64, -30, 4, 6]]) for (let k = 0; k < n; k++) {
        const y = -10 + k * r * .9, wide = r * (1 - k * .06);
        puff(b, x + Math.sin(k * 2.1 + x) * 2.4, y, z, wide * (k % 2 ? .82 : 1), k % 2 ? '#2e2c5e' : '#343268', '#46447e', null);
      }
    }, { dense: .12 });
    // the sea of cloud under the roof
    G.seaGeo = cloudGeo('#4a4878', '#7a7cae', '#2c2a56');
    G.sea = instances(sky, G.seaGeo, M.body, 56);
    G.seaAt = Array.from({ length: 56 }, (_, k) => { const a = k / 56 * TAU * 2 + rnd(k) * .3, r = 22 + (k % 3) * 9 + rnd(k, 1) * 5; return [a, r, -10 - rnd(k, 2) * 4, 3.4 + rnd(k, 3) * 2.6]; });
    // a bolt that forks across the far sky now and then
    G.farBolt = model(sky, (b, l) => { let x = 0; for (let k = 0; k < 9; k++) { const nx = x + (rnd(k, 8) - .5) * 5; l.box((x + nx) / 2, 12 - k * 2.4, 0, .45, 2.9, .3, '#e8f0ff', 'plain', 0, 0, Math.atan2(nx - x, 2.4)); if (k === 3 || k === 6) l.box(nx + 1.6, 12 - k * 2.4 - 1.4, 0, .3, 3.6, .2, '#b8c8ff', 'plain', 0, 0, .9); x = nx; } }, { z: -60, y: 12 });
    G.farBolt.visible = false;

    /* freefall: nothing under you but a long way down */
    const fall = G.fall = group(G.root);
    const land = mesh(fall, G.geo.wide, flat('#101634', false), 0, .12, CZ); land.rotation.x = -Math.PI / 2; land.scale.setScalar(70);
    [[24, 31, '#141d40'], [40, 46, '#17224a']].forEach(([a, b, c], k) => { const r = mesh(fall, new THREE.RingGeometry(a, b, 40), flat(c, false), 0, .14 + k * .005, CZ); r.rotation.x = -Math.PI / 2; r.userData.shared = false; });
    G.lights = instances(fall, G.geo.box, flat('#ffd27a', false), 130);
    G.rise = instances(fall, cloudGeo('#8a90c4', '#c8d2f4', '#5a5c90'), M.glow, 26);
    G.streaks = instances(fall, G.geo.box, soft('#c8dcff', .5, true), 56);
    fall.visible = false;

    /* the kite strings */
    const kites = G.kiteGroup = group(G.root);
    const bed = mesh(kites, G.geo.wide, flat('#313c6e', false), 0, -.45, CZ - 4); bed.rotation.x = -Math.PI / 2; bed.scale.setScalar(46);
    // a round bank of cloud between the swing and him, and low tufts that goblins can wade through
    G.floorClouds = instances(kites, cloudGeo('#434b80', '#7a84bc', '#2c315c'), M.glow, 44);
    for (let k = 0; k < 44; k++) {
      if (k < 26) {
        const x = (k - 12.5) * 1.75 + (rnd(k) - .5) * 1.4, s = 1.05 + rnd(k, 2) * .95;
        place(G.floorClouds, k, x, -.9 + rnd(k, 1) * .7, CZ - 9.6 - (k % 3) * .9, s, s * .92, s, (rnd(k, 3) - .5) * .7);
      } else {
        const x = ((k - 26) % 9 - 4) * 3.4 + (rnd(k) - .5) * 2.6, s = .55 + rnd(k, 2) * .6;
        place(G.floorClouds, k, x, -.55, CZ + (k < 35 ? -4.5 : 4) + (rnd(k, 1) - .5) * 3, s, s * .28, s * .8, (rnd(k, 3) - .5));
      }
    }
    G.kites = model(kites, (b, l) => {
      ANCHORS.forEach((x, i) => {
        const c = ['#ff6a8a', '#5ac8ff', '#ffd23d', '#7ae89a'][i];
        for (let q = -4; q <= 4; q++) { const w = 1.9 - Math.abs(q) * .42; if (w > 0) { b.box(x - w / 4, q * .3, 0, w / 2 + .02, .32, .14, c, 'cloth'); b.box(x + w / 4, q * .3, 0, w / 2, .32, .14, q > 0 ? PAPER : c, 'cloth'); } }
        l.box(x, 0, .1, .08, 2.6, .04, WOOD_D); l.box(x, .1, .1, 1.7, .08, .04, WOOD_D);
        for (let q = 1; q < 5; q++) b.box(x + Math.sin(q * 1.9 + i) * .35, -1.3 - q * .36, 0, .42, .16, .1, q % 2 ? BRASS : c, 'cloth', 0, 0, Math.sin(q * 2.2 + i) * .5);
      });
    }, { y: PIVOT + 1, z: CZ });
    // strings 0..3 kite to hat, 4..7 the free ends, 8..11 kite to hand; knots in the kite colours
    G.strings = instances(kites, G.geo.box, flat('#ffffff', false), 12);
    for (let k = 0; k < 12; k++) G.strings.setColorAt(k, tint.set(k < 4 ? '#d8c8a0' : k < 8 ? '#9a8a68' : '#fff6d8'));
    G.knots = instances(kites, G.geo.box, flat('#ffffff', false), 4);
    ['#ff6a8a', '#5ac8ff', '#ffd23d', '#7ae89a'].forEach((c, k) => G.knots.setColorAt(k, tint.set(c)));
    // his watch chain: the thing to take the fork to
    G.chainLinks = instances(kites, G.geo.box, flat(BRASS, false), 14);
    kites.visible = false;
  }
  // a thin box from one point to another
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), Z_AXIS = new THREE.Vector3(0, 0, 1), Y_AXIS = new THREE.Vector3(0, 1, 0);
  function stretch(m, x1, y1, z1, x2, y2, z2, w) {
    va.set(x1, y1, z1); vb.set(x2, y2, z2).sub(va); const len = vb.length() || .001;
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); m.quaternion.setFromUnitVectors(Z_AXIS, vb.multiplyScalar(1 / len)); m.scale.set(w, w, len);
  }

  /* ---------- the Baron ---------- */
  function buildBaron() {
    const boss = G.boss = group(G.root, 0, 0, BZ);
    const torso = G.torso = group(boss);
    // everything on him that never moves by itself is one mesh: the storm he sits in, his bulk, the waistcoat
    const body = [];
    // the storm he sits in: it narrows away below the roof
    body.push((b, l) => {
      for (const [x, y, z, r] of [[0, -1.2, -.4, 4.6], [-4.2, -.7, .2, 2.9], [4.3, -.9, 0, 3], [-1.8, -3.4, .9, 2.8], [2, -3.9, -.6, 2.8], [0, -5.6, 0, 2.6], [-1, -7.4, .2, 1.8], [.7, -8.9, 0, 1.3], [0, -10.2, 0, .8]]) puff(b, x, y, z, r, y < -3 ? DEEP : STORM, y > -2 ? MID : STORM, DEEP);
      for (const [x, y, s] of [[-2.6, -2.6, 1], [2.9, -4.6, -1], [.2, -6.8, 1]]) for (let k = 0; k < 4; k++) l.box(x + s * (k * .4 + (k % 2) * .3), y - k * .6, 3.6 - k * .5 - Math.abs(y) * .12, .24, .82, .18, k % 2 ? BOLT : '#ffd23d', 'plain', 0, 0, s * (k % 2 ? .9 : .1));
    });
    // belly, chest and shoulders of cloud behind the waistcoat
    body.push((b) => {
      b.box(0, 3, -.8, 10.6, 7, 6.6, STORM, 'snow'); b.box(0, 8, -1, 11.6, 4.6, 5.6, STORM, 'snow');
      for (const s of [-1, 1]) {
        puff(b, s * 5.2, 1.2, -.4, 2.7, MID, LIGHT, DEEP); puff(b, s * 5.9, 4.3, -1.1, 2.4, MID, LIGHT, null); puff(b, s * 5.3, 7, -1.2, 2.2, STORM, MID, null);
        puff(b, s * 6.6, 9.5, -.6, 2.7, LIGHT, PALE, STORM); puff(b, s * 4.2, 10.9, -1.4, 2.2, MID, LIGHT, null); puff(b, s * 8.2, 8.6, -.9, 1.6, MID, PALE, null);
        puff(b, s * 3, 4, -3.6, 2.6, STORM, MID, null); puff(b, s * 3.6, 9, -3.6, 2.5, STORM, MID, null);
      }
      puff(b, 0, 11, -2.6, 2.7, MID, LIGHT, null); puff(b, 0, 6, -4, 3, STORM, MID, null);
    });
    // the waistcoat: rows of pinstriped plum, open in a V over a storm-white shirt
    const front = y => y < 1 ? 4.1 : y < 2.3 ? 4.8 : y < 5 ? 5.1 : y < 6.2 ? 4.7 : y < 7.4 ? 4 : y < 8.6 ? 3.5 : 3.1;
    body.push((b, l) => {
      for (let row = 0; row < 9; row++) {
        const y = .5 + row * 1.1, zf = front(y), w = y < 1 ? 10.2 : y < 6 ? 11.4 - Math.abs(y - 3.5) * .28 : 10.6 - (y - 6) * .25, gap = y > 5.4 ? (y - 5.4) * 1.05 : 0;
        if (gap > 0) { b.box(0, y, zf / 2 - .2, gap + .5, 1.14, zf, RIM, 'cloth'); l.box(0, y + .25, zf - .15, .16, .16, .05, '#8a94c8'); }
        for (const s of [-1, 1]) {
          const half = w / 2 - gap / 2, cx = s * (gap / 2 + half / 2);
          b.box(cx, y, zf / 2 - .25, half, 1.14, zf - .5, PLUM, 'cloth'); b.box(cx, y, zf / 2, Math.max(.4, half - 1.1), 1.14, zf, PLUM, 'cloth');
          for (let x = gap / 2 + .75; x < w / 2 - 1; x += .95) b.box(s * x, y, zf + .02, .09, 1.14, .05, PLUM_L, 'cloth');
          if (gap > 0) { b.box(s * (gap / 2 + .4), y, zf + .12, .8, 1.2, .25, PLUM_D, 'cloth', 0, 0, -s * .72); b.box(s * (gap / 2 + .06), y, zf + .2, .14, 1.45, .14, BRASS, 'metal', 0, 0, -s * .76); }
        }
      }
      b.box(0, -.15, 1.9, 10, .5, 4.6, PLUM_D, 'cloth'); b.box(0, -.15, 4.28, 9.6, .22, .16, BRASS, 'metal');
      for (const y of [.75, 4.35, 5.35]) { b.box(0, y, front(y) + .15, .16, .9, .12, PLUM_D); b.box(.42, y, front(y) + .2, .62, .62, .26, BRASS, 'metal'); l.box(.34, y + .1, front(y) + .35, .16, .16, .04, '#fff6c8'); }
      for (const s of [-1, 1]) { b.box(s * 3.4, 1.1, front(1.1) + .1, 2.4, .34, .2, PLUM_D, 'cloth', 0, 0, s * .05); b.box(s * 3.4, 1.38, front(1.1) + .1, 2.4, .1, .24, BRASS_D, 'metal', 0, 0, s * .05); }
      // cravat in rain blue, and a collar
      for (const s of [-1, 1]) { b.box(s * 1.3, 9.8, 3.35, 2, 1.25, .5, RIM, 'cloth', 0, 0, s * .45); b.box(s * .95, 9.35, 3.6, 1.3, .9, .4, RAIN, 'cloth', 0, 0, s * .2); }
      b.box(0, 9.35, 3.8, .7, .8, .45, '#2a8ad8', 'cloth'); b.box(0, 8.4, 3.6, .9, 1.5, .25, RAIN, 'cloth'); l.box(0, 9.4, 4.06, .22, .22, .04, '#e8ffff', 'plain', 0, 0, .785);
    });
    // the fork he keeps in his pocket until he forgets himself
    G.pocket = model(torso, (b) => { b.box(0, 0, 0, .42, 2.4, .3, '#cfd8ea', 'metal'); b.box(0, 1.3, 0, .8, .5, .42, BRASS, 'metal'); b.box(0, -1.3, 0, 1.3, .3, .35, '#8a94b4', 'metal'); }, { x: -3.7, y: 7.2, z: 4.2 });
    // the drawer in his belly, where the rent goes
    body.push((b) => {
      b.box(0, 2.6, 4.9, 5, 2.5, .5, INK); b.box(0, 3.98, 5.1, 5.4, .3, .5, BRASS_D, 'metal'); b.box(0, 1.22, 5.1, 5.4, .3, .5, BRASS_D, 'metal');
      for (const s of [-1, 1]) b.box(s * 2.62, 2.6, 5.1, .3, 3.05, .5, BRASS_D, 'metal');
    });
    model(torso, (b, l) => { for (const part of body) part(b, l); }, { dense: .7 });
    G.drawer = model(torso, (b, l) => {
      b.box(0, 0, 0, 4.7, 2.2, .34, WOOD, 'wood'); b.box(0, 0, .2, 3.9, 1.6, .1, WOOD_D, 'wood'); b.box(0, 0, .34, 1.7, .32, .3, BRASS, 'metal');
      for (const s of [-1, 1]) { b.box(s * 2.25, -.2, -1.1, .2, 1.7, 2, WOOD_D, 'wood'); l.box(s * 1.3, .45, .28, .3, .3, .06, BOLT, 'plain', 0, 0, .785); }
      b.box(0, -1, -1.1, 4.6, .2, 2, WOOD_D, 'wood');
      for (const [x, y, z, t] of [[-1.3, .2, -.8, .3], [.3, .5, -1, -.25], [1.4, .1, -.6, .5], [-.4, -.2, -1.3, -.6]]) b.box(x, y, z, 1.2, 1.4, .1, PAPER, 'cloth', .2, 0, t);
      for (let k = 0; k < 14; k++) l.box((rnd(k, 31) - .5) * 4, -.7 + rnd(k, 32) * .5, -.4 - rnd(k, 33) * 1.2, .48, .48, .12, k % 3 ? '#ffd23d' : '#fff0a0', 'plain', rnd(k) * 2, rnd(k, 2) * 2);
    }, { x: 0, y: 2.6, z: 5.1 });
    buildHead(); buildArms(); buildWatch();
    seeHim(boss);
  }

  function buildHead() {
    const head = G.head = group(G.boss, 0, 12.9, 1); head.rotation.order = 'YXZ';
    model(head, (b, l) => {
      b.box(0, .2, -.3, 6.2, 4, 4.4, SKIN, 'snow'); b.box(0, 1, 0, 5.4, 2.8, 4.6, SKIN, 'snow');
      for (const s of [-1, 1]) {
        puff(b, s * 2.75, -.9, .9, 1.45, SKIN, PALE, MID); puff(b, s * 3.2, .8, -.8, 1.6, LIGHT, PALE, MID); puff(b, s * 2.2, 2, -.9, 1.5, LIGHT, RIM, null);
        b.box(s * 2.75, -.75, 2.45, 1.2, .8, .1, ROSE, 'plain');                                  // rosy cheeks
        b.box(s * 1.45, .75, 2.25, 1.85, 1.45, .2, '#4a3c70');                                      // eye sockets
        b.box(s * 4, -.1, .2, .9, 1.5, .8, SKIN, 'plain', 0, -s * .3, s * .2); b.box(s * 4.2, -.1, .5, .4, .8, .3, ROSE, 'plain', 0, -s * .3, s * .2);
      }
      puff(b, 0, 2.3, -1, 1.9, LIGHT, RIM, null); puff(b, 0, -.2, -2.2, 2.6, MID, LIGHT, DEEP);
      // nose like a ripe plum
      ball(b, 0, -.15, 2.75, .82, ROSE, 'snow'); b.box(0, .7, 2.6, .8, .9, .5, SKIN, 'snow'); l.box(-.3, .2, 3.56, .28, .28, .06, '#ffd8f0');
      // the dark of his mouth, with weather in it
      b.box(0, -2, 1.55, 3.6, 1.5, 1, INK); for (let k = 0; k < 5; k++) l.box(-.9 + k * .45, -1.9 - (k % 2) * .25, 2.08, .18, .75, .06, k % 2 ? BOLT : '#ffd23d', 'plain', 0, 0, k % 2 ? .7 : -.7);
      for (let k = -3; k <= 3; k++) b.box(k * .48, -1.42, 2.25, .4, .42 + (k & 1) * .16, .3, k === 2 ? BRASS : RIM, 'bone');
    }, { dense: .8 });
    const jaw = G.jaw = group(head, 0, -1.75, .2);
    model(jaw, (b) => {
      b.box(0, -.9, 1, 4.4, 1.1, 2.8, SKIN, 'snow'); b.box(0, -.34, 2.42, 3.8, .28, .34, ROSE);
      for (let k = -2; k <= 2; k++) b.box(k * .55, -.12, 2.2, .42, .36 + (k & 1) * .14, .28, RIM, 'bone');
      for (const s of [-1, 1]) puff(b, s * 1.6, -1.1, .9, .9, SKIN, null, MID);
      puff(b, 0, -1.75, 1.1, 1.15, PALE, null, LIGHT); puff(b, 0, -2.8, 1.3, .66, PALE, null, LIGHT); b.box(0, -3.6, 1.45, .4, .5, .4, RIM, 'fur');
    }, { dense: .8 });
    G.stache = model(head, (b) => { for (const s of [-1, 1]) {
      b.box(s * .75, 0, 0, 1.75, .68, .55, '#ffffff', 'fur'); b.box(s * 1.9, -.2, -.05, 1.05, .56, .48, '#ffffff', 'fur', 0, 0, -s * .35); b.box(s * 2.6, -.05, -.12, .6, .44, .4, RIM, 'fur', 0, 0, s * .6); b.box(s * 2.75, .38, -.16, .38, .38, .34, RIM, 'fur');
    } }, { x: 0, y: -1.02, z: 2.95 });
    G.brows = [-1, 1].map(s => model(head, (b) => {
      b.box(0, 0, 0, 2.1, .55, .6, RIM, 'fur'); b.box(s * 1, .3, -.05, .8, .42, .5, RIM, 'fur', 0, 0, s * .5); b.box(-s * .5, -.04, .1, .9, .5, .5, PALE, 'fur');
    }, { x: s * 1.5, y: 1.85, z: 2.55 }));
    G.eyes = group(head, 0, .75, 2.4);
    model(G.eyes, (b, l) => { for (const s of [-1, 1]) { l.box(s * 1.45, 0, 0, 1.55, 1.15, .12, '#fff8e8'); l.box(s * 1.45, .62, 0, 1.2, .16, .1, '#d8d0f0'); } });
    G.irisCalm = model(G.eyes, (b, l) => { for (const s of [-1, 1]) { l.box(s * 1.45, -.05, .09, .66, .74, .08, '#6a5ad8'); l.box(s * 1.45, -.05, .15, .34, .46, .06, INK); l.box(s * 1.45 + .14, .14, .2, .16, .16, .04, '#ffffff'); } });
    G.irisMad = model(G.eyes, (b, l) => { for (const s of [-1, 1]) { l.box(s * 1.45, 0, .09, .8, .9, .08, '#ffd23d'); l.box(s * 1.45, 0, .15, .2, .84, .06, INK); l.box(s * 1.45 + .18, .2, .2, .14, .14, .04, '#ffffff'); } });
    // the moon monocle
    const mono = G.monocle = group(head, 1.45, .75, 2.75);
    model(mono, (b, l) => {
      for (let k = 0; k < 20; k++) { const a = k / 20 * TAU; b.box(Math.sin(a) * 1.22, Math.cos(a) * 1.22, 0, .46, .3, .34, k % 2 ? BRASS : BRASS_D, 'metal', 0, 0, -a); }
      l.box(-.62, .58, .06, .5, .14, .05, '#ffffff', 'plain', 0, 0, .78); l.box(-.82, .26, .06, .2, .12, .05, '#ffffff', 'plain', 0, 0, .9);
      for (let k = 0; k < 9; k++) b.box(.95 + k * .14 + Math.sin(k) * .08, -1.2 - k * .42, -.1 - k * .02, .14, .34, .12, BRASS, 'metal', 0, 0, .34 - k * .04);
    });
    G.lens = mesh(mono, G.geo.disc, soft('#fff6c8', .16, true), 0, 0, .02); G.lens.scale.setScalar(1.1);
    G.flare = mesh(mono, G.geo.disc, soft('#fff6c8', .0, true), 0, 0, .4); G.flare.scale.setScalar(2.6);
    G.lid = model(head, (b) => { puff(b, 0, 0, 0, 1.25, LIGHT, PALE, MID); }, { x: 1.45, y: .75, z: 2.3 });    // a wisp over the glass until he wakes
    // the rain barrel he calls a hat
    const hat = G.hat = group(head, 0, 2.95, -.35);
    model(hat, (b, l) => {
      b.box(0, 0, 0, 8, .55, 5.6, WOOD_D, 'wood'); b.box(0, 0, 0, 5.8, .56, 7.6, WOOD_D, 'wood'); b.box(0, 0, 0, 7.2, .54, 6.8, WOOD_D, 'wood');
      b.box(0, 2.5, 0, 3.8, 4.5, 3.8, '#6a4632', 'wood');
      for (let k = 0; k < 16; k++) {
        const a = k / 16 * TAU, c = k % 2 ? WOOD : '#8a5e40';
        b.box(Math.sin(a) * 2.22, 2.45, Math.cos(a) * 2.22, .92, 4.4, .42, c, 'wood', 0, a);
        b.box(Math.sin(a) * 2.4, 2.45, Math.cos(a) * 2.4, .9, 2.3, .34, c, 'wood', 0, a);
        for (const [y, r] of [[.62, 2.5], [2.45, 2.66], [4.3, 2.5]]) b.box(Math.sin(a) * r, y, Math.cos(a) * r, TAU * r / 16 + .08, .34, .2, y === 2.45 ? BRASS : BRASS_D, 'metal', 0, a);
      }
      b.box(0, .55, 0, 5, .6, 5, '#ffd23d', 'cloth', 0, .39); b.box(0, .55, 0, 5, .58, 5, '#e8b45a', 'cloth', 0, 1.178);   // the hat band
      b.box(2.9, 1.5, .4, .9, .4, .4, BRASS, 'metal'); b.box(3.3, 1.2, .4, .34, .7, .34, BRASS, 'metal'); b.box(2.9, 1.95, .4, .24, .5, .24, BRASS_D, 'metal');      // the tap
      b.box(0, 1.6, 2.72, 2.5, 1.2, .1, PAPER, 'cloth', 0, 0, -.06); letters(b, 'FOR', .0, 1.78, 2.8, .1, '#b8243a'); letters(b, 'WINTER', 0, 1.24, 2.8, .086, '#b8243a');
    }, { dense: .7 });
    G.water = model(hat, (b, l) => { l.box(0, 0, 0, 3.7, .18, 3.7, '#3a9ae8'); l.box(0, .02, 0, 3.7, .18, 3.7, '#3a9ae8', 'plain', 0, .785); l.box(.6, .12, .4, 1.3, .06, .24, '#c8f0ff'); l.box(-.8, .12, -.5, .9, .06, .2, '#c8f0ff'); l.box(.2, .12, -1.1, .5, .06, .16, '#ffffff'); }, { y: 4.72 });
    G.crackle = model(hat, (b, l) => { for (const s of [-1, 1]) for (let k = 0; k < 4; k++) l.box(s * (2.8 + (k % 2) * .55), 1 + k * .95, .5, .2, 1.15, .2, k % 2 ? BOLT : '#ffffff', 'plain', 0, 0, (k % 2 ? 1 : -1) * s * .7); l.box(0, 5.6, 0, .22, 1.5, .22, BOLT, 'plain', 0, 0, .5); l.box(.4, 6.6, 0, .2, 1.2, .2, '#ffffff', 'plain', 0, 0, -.6); });
    G.crackle.visible = false;
  }

  function buildArms() {
    G.arms = [-1, 1].map(s => {
      const upper = model(G.boss, (b) => { b.box(0, 0, .5, 2.5, 2.5, 1, PLUM, 'cloth'); b.box(0, 0, .5, 2.9, 1.7, 1.01, PLUM, 'cloth'); b.box(0, 0, .5, 1.7, 2.9, 1.01, PLUM, 'cloth'); for (const x of [-.6, .6]) b.box(x, 0, .5, .1, 2.94, 1.02, PLUM_L, 'cloth'); });
      const fore = model(G.boss, (b) => { b.box(0, 0, .42, 2.1, 2.1, .84, PLUM, 'cloth'); b.box(0, 0, .42, 2.5, 1.4, .85, PLUM, 'cloth'); b.box(0, 0, .84, 2.7, 2.7, .1, RIM, 'cloth'); b.box(0, 0, .92, 2.4, 2.4, .08, PALE, 'cloth'); b.box(0, 1.36, .84, .5, .3, .06, BRASS, 'metal'); });
      const elbow = model(G.boss, (b) => { puff(b, 0, 0, 0, 1.45, PLUM_D); puff(b, s * .3, .9, -.3, .9, MID, LIGHT, null); });
      const hand = group(G.boss);
      model(hand, (b) => {
        puff(b, 0, 0, 0, 1.5, RIM, '#ffffff', PALE); b.box(0, 0, -1.25, 2.2, 2.2, .7, PALE, 'cloth');
        ball(b, -s * 1.5, .1, .5, .62, RIM, 'snow'); ball(b, -s * 2, .35, 1.1, .45, PALE, 'snow');
        for (let k = -1; k <= 1; k++) b.box(k * .72, 1.5, .1, .16, .1, 1.5, '#8a90b8');          // glove stitching
      }, { cast: true });
      const fingers = group(hand, 0, .1, 1.1);
      model(fingers, (b) => { for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .74; ball(b, x, 0, .45, .42, RIM, 'snow'); ball(b, x * 1.04, -.12, 1.15, .36, RIM, 'snow'); ball(b, x * 1.08, -.3, 1.7, .3, PALE, 'snow'); } }, { cast: true });
      return { s, upper, fore, elbow, hand, fingers, at: { x: s * 10, y: 4, z: 3 } };
    });
    // his cane is a bolt of lightning with a brass knob
    G.cane = group(G.boss);
    model(G.cane, (b, l) => {
      let x = 0;
      for (let k = 0; k < 9; k++) { const y0 = -4.6 + k * 1.2, nx = k === 8 ? 0 : (k % 2 ? -.5 : .5); l.box((x + nx) / 2, y0 + .6, 0, .42 - Math.max(0, 2 - k) * .08, 1.34, .42 - Math.max(0, 2 - k) * .08, k % 2 ? BOLT : '#ffe04a', 'plain', 0, 0, -Math.atan2(nx - x, 1.2)); x = nx; }
      ball(b, 0, 6.8, 0, .85, BRASS, 'metal'); b.box(0, 6.1, 0, 1.2, .3, 1.2, BRASS_D, 'metal'); l.box(0, 6.8, .86, .4, .4, .06, RAIN, 'plain', 0, 0, .785);
      l.box(0, -5.2, 0, .24, .8, .24, '#ffffff');
    }, { dense: .6 });
  }

  function buildWatch() {
    const watch = G.watch = group(G.boss, -3.6, 3.4, 6);
    model(watch, (b, l) => {
      for (const [w, h] of [[3, 1.9], [1.9, 3], [2.6, 2.6]]) b.box(0, 0, 0, w, h, .7, BRASS, 'metal');
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; l.box(Math.sin(a) * 1.82, Math.cos(a) * 1.82, -.05, .28, k % 2 ? .55 : .85, .2, k % 2 ? '#ff9a3a' : '#ffd23d', 'plain', 0, 0, -a); }       // rays: a brass sun
      for (const [w, h] of [[2.3, 1.5], [1.5, 2.3], [2, 2]]) l.box(0, 0, .38, w, h, .08, '#fff4d0');
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; l.box(Math.sin(a) * .88, Math.cos(a) * .88, .46, .1, k % 3 ? .14 : .26, .04, INK, 'plain', 0, 0, -a); }
      b.box(0, 1.75, 0, .7, .5, .5, BRASS_D, 'metal'); b.box(0, 2.1, 0, .4, .3, .4, BRASS, 'metal');
    }, { cast: true });
    G.handA = model(watch, (b, l) => { l.box(0, .3, 0, .18, .75, .05, INK); }, { z: .52 });
    G.handB = model(watch, (b, l) => { l.box(0, .42, 0, .12, 1, .05, '#b8243a'); l.box(0, 0, .02, .28, .28, .05, INK); }, { z: .55 });
    G.chain = instances(G.boss, G.geo.box, flat(BRASS), 12);
  }

  /* ---------- the fork, the golden marker, telegraphs and finisher props ---------- */
  function buildFork() {
    const fork = G.fork = group(G.root);
    G.forkBody = model(fork, (b, l) => {                        // tines up: a lightning rod you can carry
      b.box(0, -.35, 0, .3, 1.5, .26, '#cfd8ea', 'metal'); ball(b, 0, -1.2, 0, .24, BRASS, 'metal'); b.box(0, .42, 0, .5, .22, .36, BRASS, 'metal');
      b.box(0, .66, 0, .62, .34, .22, '#cfd8ea', 'metal'); b.box(0, .92, 0, 1.25, .26, .22, '#cfd8ea', 'metal');
      for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .34; b.box(x, 1.55, 0, .17, 1.05, .17, '#e8f0ff', 'metal'); l.box(x, 2.12, 0, .1, .16, .1, '#ffffff'); }
      l.box(0, -.3, .15, .07, 1.1, .03, '#ffffff'); l.box(0, .92, .13, 1.1, .06, .03, '#ffffff');
    });
    G.forkGlow = mesh(fork, G.geo.hoop, soft(BOLT, .9, true), 0, .08, 0); G.forkGlow.rotation.x = -Math.PI / 2;
    G.forkArrow = model(fork, (b, l) => { l.box(0, .5, 0, .36, .7, .2, '#ffffff'); l.box(0, 0, 0, .95, .26, .2, '#ffffff'); l.box(0, -.26, 0, .55, .26, .2, '#ffffff'); l.box(0, -.5, 0, .2, .24, .2, '#ffffff'); }, { y: 3.7 });
    // a dotted gold trail from the carrier to where the fork wants to go
    G.trail = instances(G.root, G.geo.box, soft(GOLD, .9, true), 8);
  }
  function buildMark() {
    const mark = G.mark = group(G.root);
    G.markArrow = model(mark, (b, l) => {
      for (const [y, w, h] of [[1.55, .7, 1.2], [.75, 2.1, .42], [.33, 1.5, .42], [-.09, .9, .42], [-.5, .34, .4]]) { l.box(0, y, 0, w, h, .5, GOLD); l.box(0, y - .06, -.06, w + .26, h + .06, .4, '#7a3a00'); }
      l.box(-.16, 1.6, .28, .2, .9, .06, '#ffffff');
    });
    G.markRing = mesh(mark, G.geo.hoop, soft(GOLD, .95, true), 0, .16, 0); G.markRing.rotation.x = -Math.PI / 2;
    G.markFill = mesh(mark, G.geo.disc, soft('#ffc83d', .24, true), 0, .12, 0); G.markFill.rotation.x = -Math.PI / 2;
    mark.visible = false;
  }
  function buildTele() {
    const t = G.tele = group(G.root);
    G.discs = Array.from({ length: 3 }, () => ({ ring: mesh(t, G.geo.hoop, soft(DANGER, .95)), fill: mesh(t, G.geo.disc, soft(DANGER, .35)) }));
    G.bars = Array.from({ length: 6 }, () => ({ back: mesh(t, G.geo.box, soft(DANGER, .25)), fill: mesh(t, G.geo.box, soft(DANGER, .45)), edge: [mesh(t, G.geo.box, soft(BOLT, .9, true)), mesh(t, G.geo.box, soft(BOLT, .9, true))] }));
    G.hole = { ring: mesh(t, G.geo.hoop, soft(SAFE, .95)), fill: mesh(t, G.geo.disc, soft(SAFE, .2, true)), cloud: mesh(t, new THREE.RingGeometry(3.2 / 11.8, 1, 48), soft('#a01a5a', .5)), arrow: model(t, (b, l) => { l.box(0, 0, .7, .45, .2, 1.1, SAFE); l.box(0, 0, -.05, 1.5, .2, .45, SAFE); l.box(0, 0, -.45, .9, .2, .4, SAFE); l.box(0, 0, -.8, .35, .2, .35, SAFE); }) };
    G.hole.cloud.userData.shared = false;
    G.wallPuffs = instances(t, cloudGeo('#7a3a86', '#e07ab8', '#3a1c52'), M.body, 34);
    // the sweeping front, a row of cane-shaped sparks
    G.front = instances(t, G.geo.box, soft(BOLT, .95, true), 26);
    G.frontGlow = instances(t, G.geo.box, soft(DANGER, .4), 26);
    G.ray = mesh(t, G.geo.box, soft('#fff6c8', .9, true)); G.rayWide = mesh(t, G.geo.box, soft(DANGER, .42));
    // hail receipts
    G.halos = ['#7dff8a', '#5ac8ff', '#ffd23d', '#e09bff'].map(c => mesh(G.root, G.geo.hoop, soft(c, .95), 0, 0, 0));
    for (const h of G.halos) h.visible = false;
    G.hail = instances(t, G.geo.box, flat('#fff8e0', false), 5); G.hailGlow = instances(t, G.geo.box, soft(RAIN, .7, true), 5);
    G.guides = instances(t, G.geo.box, soft('#c8ecff', .34, true), 5);
    hideTele();
  }
  function hideTele() {
    for (const d of G.discs) d.ring.visible = d.fill.visible = false;
    for (const b of G.bars) b.back.visible = b.fill.visible = b.edge[0].visible = b.edge[1].visible = false;
    G.hole.ring.visible = G.hole.fill.visible = G.hole.cloud.visible = G.hole.arrow.visible = false;
    G.wallPuffs.visible = G.front.visible = G.frontGlow.visible = G.ray.visible = G.rayWide.visible = G.hail.visible = G.hailGlow.visible = G.guides.visible = false;
  }

  // the three ways to settle the bill
  const SPOTS = [null, { x: -6.5, z: -1.5, name: 'COUCH COINS', id: 'pay' }, { x: 0, z: -.5, name: 'STAMP THE BILL', id: 'forge' }, { x: 6.5, z: -1.5, name: 'BREAK THE CHAIN', id: 'evict' }];
  function buildSpots() {
    G.spots = SPOTS.map((q, k) => {
      if (!q) return null;
      const g = group(G.root, q.x, 0, q.z);
      const prop = model(g, (b, l) => {
        if (k === 1) {                                          // a fat sofa with coins down the back of it
          b.box(0, .55, -1.3, 3.8, .7, 1.4, '#2a8a7a', 'cloth'); b.box(0, 1.5, -1.95, 3.8, 1.6, .55, '#247a6c', 'cloth');
          for (const s of [-1, 1]) { b.box(s * 2.05, 1.05, -1.4, .6, 1.2, 1.7, '#247a6c', 'cloth'); b.box(s * .92, 1.02, -1.15, 1.7, .34, 1.1, '#3aa894', 'cloth', 0, 0, s * .06); b.box(s * 1.7, .1, -1.3, .25, .3, 1.2, WOOD_D, 'wood'); }
          for (let c = 0; c < 16; c++) l.box((rnd(c, 71) - .5) * 3.2, 1.2 + rnd(c, 72) * .25, -1.1 - rnd(c, 73) * .5, .42, .14, .42, c % 3 ? '#ffd23d' : '#fff0a0', 'plain', rnd(c) - .5, rnd(c, 2) * 3);
        } else if (k === 2) {                                   // the bill, taller than a goblin, and the stamp
          b.box(0, 1.9, -1.6, 3.4, 3.6, .2, PAPER, 'cloth'); letters(b, 'RENT', 0, 3, -1.45, .17, INK); letters(b, 'DUE', 0, 2.05, -1.45, .15, '#b8243a');
          for (let c = 0; c < 4; c++) b.box(-.2 + rnd(c) * .3, 1.25 - c * .3, -1.47, 2.2 - rnd(c, 1), .09, .03, '#8a80a0');
          for (const s of [-1, 1]) b.box(s * 1.75, 1.9, -1.6, .18, 3.8, .34, WOOD, 'wood');
          b.box(2, .5, -.6, 1.1, .5, 1.1, '#b8243a', 'wood'); b.box(2, 1.05, -.6, .5, .7, .5, WOOD_D, 'wood'); ball(b, 2, 1.65, -.6, .38, BRASS, 'metal');
        } else {                                                // the last chain on the biggest barrel of all
          b.box(0, 1.7, -2, 2.8, 3.2, 2.2, WOOD, 'wood'); b.box(0, 1.7, -2, 3.2, 3, 1.5, WOOD, 'wood');
          for (const y of [.6, 2.9]) b.box(0, y, -2, 3.35, .28, 1.65, BRASS_D, 'metal');
          for (let c = -5; c <= 5; c++) b.box(c * .34, 1.75 + c * .12, -.72, c % 2 ? .46 : .22, c % 2 ? .24 : .46, .16, '#cfd8ea', 'metal', 0, 0, .34);
          b.box(0, 1.6, -.62, .8, .75, .3, BRASS, 'metal'); l.box(0, 1.55, -.45, .2, .34, .04, INK);
          for (let c = 0; c < 3; c++) l.box(1.45 - c * .1, 1.6 - c * .55, -.8, .16, .42, .12, RAIN);
        }
      });
      const ring = mesh(g, G.geo.hoop, soft(['', GOLD, '#ff7a8a', RAIN][k], .95, true), 0, .12, .1); ring.rotation.x = -Math.PI / 2; ring.scale.setScalar(1.6);
      const fill = mesh(g, G.geo.disc, soft(['', GOLD, '#ff7a8a', RAIN][k], .45, true), 0, .1, .1); fill.rotation.x = -Math.PI / 2;
      g.visible = false;
      return { g, prop, ring, fill };
    });
  }

  /* ---------- the goblin-sized landlord left at the end ---------- */
  function buildTiny() {
    const tiny = G.tiny = group(G.root);
    model(tiny, (b, l) => {
      puff(b, 0, .62, 0, .55, LIGHT, PALE, MID); puff(b, -.38, .5, 0, .34, MID, LIGHT, null); puff(b, .38, .5, 0, .34, MID, LIGHT, null); puff(b, 0, 1.22, .04, .46, SKIN, PALE, null);
      b.box(0, .62, .5, .7, .62, .12, PLUM, 'cloth'); b.box(0, .84, .58, .22, .28, .06, RAIN, 'cloth'); for (const y of [.45, .62]) b.box(.12, y, .58, .1, .1, .06, BRASS, 'metal');
      for (const s of [-1, 1]) { l.box(s * .19, 1.3, .52, .2, .18, .05, '#ffffff'); l.box(s * .19, 1.28, .55, .09, .11, .04, INK); b.box(s * .2, 1.48, .53, .3, .09, .07, RIM, 'fur'); b.box(s * .16, 1.07, .54, .3, .11, .09, RIM, 'fur', 0, 0, -s * .2); b.box(s * .28, .08, .15, .3, .18, .42, INK); }
      ball(b, 0, 1.14, .5, .11, ROSE);
      for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; l.box(.19 + Math.sin(a) * .18, 1.3 + Math.cos(a) * .18, .57, .09, .07, .04, BRASS, 'plain', 0, 0, -a); }
      b.box(0, 1.68, 0, .95, .1, .8, WOOD_D, 'wood'); b.box(0, 2.0, 0, .58, .6, .58, WOOD, 'wood'); for (const y of [1.82, 2.2]) b.box(0, y, 0, .66, .08, .66, BRASS, 'metal'); l.box(0, 2.31, 0, .44, .03, .44, RAIN);
    });
    tiny.visible = false;
    const stamp = G.stamp = group(G.root);
    model(stamp, (b, l) => { b.box(0, 0, 0, 7.4, .2, 3, '#b8243a'); l.box(0, .12, 0, 6.8, .04, 2.5, '#ffe8e8'); const t = kit.builder(1); letters(t, 'PAID', 0, 0, 0, .36, '#b8243a'); const g = new THREE.Group(); t.mesh(g, M.glow); g.rotation.x = -Math.PI / 2; g.position.y = .2; stamp.add(g); G.boxes += t.size; });
    stamp.visible = false;
    G.confetti = instances(G.root, G.geo.box, flat('#ffffff', false), 90);
    G.confettiAt = Array.from({ length: 90 }, (_, k) => [rnd(k, 90) * TAU, 2 + rnd(k, 91) * 11, 8 + rnd(k, 92) * 14, rnd(k, 93) * 6]);
    G.confetti.visible = false;
    for (let k = 0; k < 90; k++) G.confetti.setColorAt(k, tint.set('#ffd23d'));
  }
  const tint = new THREE.Color();

  /* =====================================================================================================
     The moves. Each is a list of danger shapes timed in move seconds, a pure function of the state, so the
     host can send them, every device can draw and judge them, and a bot can ask about the future.
     ===================================================================================================== */
  const KEYS = [null, 'clap', 'gust', 'fork', 'sweep', 'rent', 'wall', 'wallbeam', 'beam', 'fore', 'jab', 'zap'];
  const ID = Object.fromEntries(KEYS.map((k, i) => [k, i]));
  const DECKS = [
    ['clap', 'fork', 'sweep', 'gust', 'clap', 'rent', 'fork', 'sweep'],
    ['wall', 'clap', 'rent', 'gust', 'wallbeam', 'clap', 'wall', 'gust'],
    ['fork', 'beam', 'clap', 'fore', 'gust', 'fork', 'beam', 'clap']
  ];
  const warnOf = tier => TIER[tier].warn[idx()];
  const at = tier => warnOf(tier) * PACE[idx()];             // move time at which a tier's mark lands
  const DRAWER = [0, -9.6];                                  // where his belly drawer snaps on the floor
  const MONO_FLAT = [0, -9.5], MONO_KITE = [0, 13.2];

  function shapes() {
    const key = KEYS[S.move]; if (!key) return [];
    const m = mode(), p = PACE[idx()], two = goblins() >= 2, list = [];
    const dirTo = (x, z) => Math.atan2(x, z + 12);
    if (key === 'clap') {
      const t = at('H');
      list.push({ k: 'disc', t, x: S.ax, v: S.az, r: 2.6, tier: 'H', fx: 'baron-clap' });
      if (two && S.fork !== -1) list.push({ k: 'disc', t, x: S.bx, v: S.bz, r: 2.6, tier: 'H', fx: 'baron-clap' });
    } else if (key === 'gust') {
      const t = at('L');
      if (m === 'kite') list.push({ k: 'band', t, v: S.az, h: 1.8, tier: 'L', push: S.ax > 0 ? -1 : 1 });
      else {
        list.push({ k: 'lane', t, x: 0, z: -12, dir: dirTo(S.ax, S.az), len: 28, w: 4.4, tier: 'L', fx: 'baron-gust', knock: 45 });
        if (two) list.push({ k: 'lane', t: t + .5 * p, x: 0, z: -12, dir: dirTo(S.bx, S.bz), len: 28, w: 4.4, tier: 'L', fx: 'baron-gust', knock: 45 });
      }
    } else if (key === 'fork') {
      const t = at('M');
      if (m === 'kite') for (let k = -1; k <= 1; k++) list.push({ k: 'band', t, v: S.az + k * 3.4, h: .8, tier: 'M' });
      else for (let k = -1; k <= 1; k++) list.push({ k: 'lane', t, x: S.ax + k * 5.2, z: -12, dir: 0, len: 27, w: 2.6, tier: 'M', fx: 'baron-fork' });
    } else if (key === 'jab') {
      const t = at('M');
      list.push({ k: 'lane', t, x: 0, z: -12, dir: dirTo(S.ax, S.az), len: 27, w: 2.8, tier: 'M', fx: 'baron-fork' });
    } else if (key === 'sweep') {
      list.push({ k: 'front', t: at('H'), dir: S.bx >= 0 ? 1 : -1, tier: 'H' });
    } else if (key === 'rent') {
      const [x, v] = m === 'fall' ? [0, CZ - 4] : DRAWER;
      list.push({ k: 'pull', t: 1.6 * p, from: .2, x, v });
      list.push({ k: 'disc', t: Math.max(1.75, warnOf('H') + .35) * p, x, v, r: 3, tier: 'H', fx: 'baron-snap' });
    } else if (key === 'wall' || key === 'wallbeam') {
      list.push({ k: 'wall', t: 2.2 * p, x: S.bx, v: S.bz, r: 3.2, R: key === 'wall' ? 11.1 : 10.4, tier: 'M' });
      if (key === 'wallbeam') {
        const s = S.ax >= 0 ? 1 : -1, h = Math.atan2(S.bx - MONO_FLAT[0], S.bz - MONO_FLAT[1]);
        list.push({ k: 'beam', t: 1.35 * p, off: 3.35 * p, ox: MONO_FLAT[0], ov: MONO_FLAT[1], a0: h + s * .62, rate: s * .436 / p, tier: 'H' });
      }
    } else if (key === 'beam') {
      const s = S.ax >= 0 ? 1 : -1;
      list.push({ k: 'beam', t: 1.35 * p, off: 3.35 * p, ox: MONO_KITE[0], ov: MONO_KITE[1], a0: s * .95, rate: -s * .436 / p, tier: 'H' });
    } else if (key === 'fore') {
      const s = S.ax >= 0 ? 1 : -1;
      list.push({ k: 'half', t: 2.05 * p, side: s, tier: 'B' }, { k: 'half', t: 3.45 * p, side: -s, tier: 'B' });
    }
    return list;
  }
  const lastTime = () => shapes().reduce((v, s) => Math.max(v, s.off ?? (s.k === 'front' ? s.t + 30 / 11 * PACE[idx()] : s.t)), KEYS[S.move] === 'zap' ? .7 : .5);
  const frontX = (sh, t, v) => sh.dir * (-14.5 + 11 * (t - sh.t) / PACE[idx()] - (v - CZ) * (v - CZ) / 40);
  const rayAngle = (sh, t) => sh.a0 + sh.rate * clamp(t - sh.t, 0, sh.off - sh.t);
  // direction of the beam in the plane: on the floor it is (x, z); side on it is measured from straight down
  const rayDir = (sh, a) => sh.ov > 10 ? [Math.sin(a), -Math.cos(a)] : [Math.sin(a), Math.cos(a)];

  // is (x, v) inside this shape at move time t? `slack` widens the instant of a strike
  function hits(sh, x, v, t, slack) {
    if (sh.k === 'front') { if (t < sh.t) return false; return Math.abs(x - frontX(sh, t, v)) < .88; }
    if (sh.k === 'beam') {
      if (t < sh.t || t > sh.off) return false;
      const [dx, dv] = rayDir(sh, rayAngle(sh, t)), u = (x - sh.ox) * dx + (v - sh.ov) * dv;
      return u > 0 && Math.abs((x - sh.ox) * dv - (v - sh.ov) * dx) < .78;
    }
    if (sh.k === 'pull' || Math.abs(t - sh.t) > slack) return false;
    if (sh.k === 'disc') return Math.hypot(x - sh.x, v - sh.v) < sh.r + .3;
    if (sh.k === 'band') return Math.abs(v - sh.v) < sh.h + .38;
    if (sh.k === 'half') return sh.side < 0 ? x < 0 : x > 0;
    if (sh.k === 'wall') return Math.hypot(x - sh.x, v - sh.v) > sh.r - .2 && Math.hypot(x, v - CZ) < sh.R;
    const dx = x - sh.x, dz = v - sh.z, u = dx * Math.sin(sh.dir) + dz * Math.cos(sh.dir), w = dx * Math.cos(sh.dir) - dz * Math.sin(sh.dir);
    return u > -.3 && u < sh.len && Math.abs(w) < sh.w / 2 + .35;
  }

  /* ---------- the side dish: hail receipts, a fan with gaps, on a clock of its own ---------- */
  function hail(pt) {
    if (S.phase < 2 || S.phase > 3 || S.trans || S.win > 0 || G?.dead) return null;
    const gap = (S.phase === 2 ? 5 : 3.8) * (goblins() >= 3 ? .8 : 1), k = Math.floor(pt / gap); if (k < 1) return null;
    const u = pt - k * gap, warn = warnOf('L'), seed = S.phase * 100 + k, kite = S.phase === 3;
    const side = rnd(seed, 5) < .5 ? -1 : 1, ox = kite ? side * 13.8 : (rnd(seed, 6) - .5) * 8, ov = kite ? 4.5 + rnd(seed, 7) * 4 : -10.5;
    const centre = kite ? -side * Math.PI / 2 : (rnd(seed, 8) - .5) * .5;
    const go = (u - warn) * (kite ? 8 : 8.5);                  // slower and wider apart on the kites, where you cannot just step aside
    return { u, warn, go, ox, ov, dirs: [-2, -1, 0, 1, 2].map(i => { const a = centre + i * (kite ? .23 : .27); return [Math.sin(a), Math.cos(a)]; }) };
  }
  const hailHits = (h, x, v) => h && h.go > 0 && h.go < 30 && h.dirs.some(([dx, dv]) => Math.hypot(x - h.ox - dx * h.go, v - h.ov - dv * h.go) < .68);

  /* ---------- choosing what comes next (host) ---------- */
  function begin(key) {
    const party = crew().filter(q => q.alive), who = party.length ? party : [{ x: 0, y: 0, z: 4 }], m = mode();
    S.seq = (S.seq + 1) % 10000; S.move = ID[key]; S.t = 0; L.sent = -1;
    const c = carrier(), first = c?.alive ? c : who[S.seq % who.length], rest = who.filter(q => q !== first);
    const second = rest.length ? rest[S.seq % rest.length] : null;
    const spot = q => m === 'kite' ? [q.x, clamp(q.y + .7, 2, 11.5)] : inside(q.x, q.z, 11.5);
    let [ax, az] = spot(first), [bx, bz] = second ? spot(second) : [clamp(ax + (ax > 0 ? -6 : 6), -11, 11), az];
    if (key === 'clap' && S.fork === -1) [ax, az] = [S.gx, S.gz];
    if (key === 'gust' && m === 'kite') ax = Math.random() < .5 ? -1 : 1;
    if (key === 'fork' && m !== 'kite') ax = clamp(ax, -6, 6);
    if (key === 'sweep') bx = Math.random() < .5 ? -1 : 1;
    if (key === 'beam') ax = ax >= 0 ? 1 : -1;               // it starts out on their side and sweeps inward: cross over
    if (key === 'fore') ax = ax > 0 ? -1 : 1;                // the half they are not in shades first: then cross over
    if (key === 'wall' || key === 'wallbeam') {              // one hole, a short swim from the middle of the crowd
      const mx = who.reduce((v, q) => v + q.x, 0) / who.length, mz = who.reduce((v, q) => v + q.z, 0) / who.length;
      for (let n = 0; n < 12; n++) {
        const a = Math.random() * TAU, d = 4 + Math.random() * 1.8;
        [bx, bz] = inside(mx + Math.sin(a) * d, mz + Math.cos(a) * d, 7.5); bz = Math.max(bz, -1);
        if (who.every(q => Math.hypot(bx - q.x, bz - q.z) > 3.6) || (n > 7 && Math.hypot(bx - mx, bz - mz) > 3.6)) break;
      }
      ax = bx > 0 ? -1 : 1;
    }
    Object.assign(S, { ax: r1(ax), az: r1(az), bx: r1(bx), bz: r1(bz) });
    if (m === 'flat') send();
  }
  // on a floor the marks are the game's own (it draws and judges them on every device)
  function send() {
    const p = pace();
    for (const sh of shapes()) {
      const tier = TIER[sh.tier]; if (!tier) continue;
      const time = r2(sh.t / p), o = { time, dmg: Math.round(tier.dmg * relief()), knock: sh.knock ?? 9, color: DANGER, fx: sh.fx };
      if (sh.k === 'disc') ctx.warn({ ...o, x: r1(sh.x), y: 0, z: r1(sh.v), r: sh.r });
      else if (sh.k === 'lane') ctx.warn({ ...o, x: r1(sh.x), y: 0, z: r1(sh.z), dir: r2(sh.dir), len: sh.len, width: sh.w });
      else continue;
      L.dangerUntil = Math.max(L.dangerUntil, L.clock + time);
    }
  }

  /* ---------- the warn riders: what arrives when a floor mark goes off (every device) ---------- */
  function rider(name, land) {
    ctx.warningFx?.(name, w => {
      const stage = G;
      return { step() {}, end(hit) { if (hit && G && G === stage && !G.dead) land(w); } };
    });
  }
  // a jagged bolt made of glowing blocks, from high up to a point, kept for a moment
  function zap(x, y, z, fromX = x + 3, fromY = y + 16, fromZ = z - 3, width = .5) {
    if (!G) return;
    let slot = G.zaps.find(q => q.t <= 0) ?? G.zaps[0];
    slot.t = .34; slot.g.visible = true;
    let px = fromX, py = fromY, pz = fromZ;
    for (let k = 0; k < 9; k++) {
      const u = (k + 1) / 9, wob = k === 8 ? 0 : 1.1;
      const nx = lerp(fromX, x, u) + rand(-wob, wob), ny = lerp(fromY, y, u) + rand(-wob, wob) * .4, nz = lerp(fromZ, z, u) + rand(-wob, wob) * .5;
      stretch(dummy, px, py, pz, nx, ny, nz, width * (1.2 - u * .4)); dummy.updateMatrix(); slot.core.setMatrixAt(k, dummy.matrix);
      stretch(dummy, px, py, pz, nx, ny, nz, width * (3 - u)); dummy.updateMatrix(); slot.halo.setMatrixAt(k, dummy.matrix);
      px = nx; py = ny; pz = nz;
    }
    dummy.quaternion.identity();
    slot.core.instanceMatrix.needsUpdate = slot.halo.instanceMatrix.needsUpdate = true;
  }
  function buildZaps() {
    const core = flat('#ffffff', false), halo = soft('#ffe96a', .55, true);
    G.zaps = Array.from({ length: 4 }, () => { const g = group(G.root), a = instances(g, G.geo.box, core, 9), b = instances(g, G.geo.box, halo, 9); g.visible = false; return { g, core: a, halo: b, t: 0 }; });
  }
  function riders() {
    rider('baron-clap', w => {
      zap(w.x, .2, w.z, w.x * .3, 17, -13, .5);
      ctx.shake(.45); ctx.ring(w.x, .1, w.z, BOLT, 3.6, .35); ctx.emit(w.x, .4, w.z, ['#ffffff', BOLT, RAIN], { n: 40, speed: 9, up: 6, size: .26 });
      ctx.fx?.scorch?.(w.x, 0, w.z, 2.4, BOLT, 1.2); tone(1400, 90, .3, 'square', .14); tone(70, 30, .6, 'sawtooth', .2);
    });
    rider('baron-fork', w => {
      const s = Math.sin(w.dir), c = Math.cos(w.dir);
      zap(w.x + s * w.len * .72, .2, w.z + c * w.len * .72, w.x, 1.2, w.z, .42);
      for (let d = 2; d < w.len; d += 3) ctx.emit(w.x + s * d, .2, w.z + c * d, ['#ffffff', BOLT], { n: 8, speed: 4, up: 5, size: .22 });
      ctx.shake(.3); tone(1800, 200, .22, 'sawtooth', .1);
    });
    rider('baron-gust', w => {
      const s = Math.sin(w.dir), c = Math.cos(w.dir);
      for (let d = 2; d < w.len; d += 2.2) ctx.emit(w.x + s * d + rand(-1.6, 1.6) * c, rand(.4, 2.2), w.z + c * d - rand(-1.6, 1.6) * s, [PAPER, '#ffffff', PAPER, '#ff9ab0'], { n: 5, speed: 6, up: 2, g: 2, life: .6, size: .34 });
      tone(200, 900, .35, 'sine', .14);
    });
    rider('baron-snap', w => {
      ctx.shake(.6); ctx.ring(w.x, .1, w.z, BRASS, 4.2, .35); ctx.emit(w.x, .6, w.z, ['#ffd23d', '#fff0a0', PAPER], { n: 60, speed: 8, up: 10, size: .3 });
      tone(300, 40, .4, 'square', .2); tone(1600, 2200, .1, 'square', .08, .12);
    });
  }

  /* =====================================================================================================
     the goblin on this device: where it is held, how it is pushed, what catches it
     ===================================================================================================== */
  function hurt(tier, tag, dx = 0, dz = 1, knock = 4) {      // one hit per source per beat; the roll always saves you
    const me = ctx.me;
    if (me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0 || L.clock < (L.tick[tag] ?? 0)) return;
    L.tick[tag] = L.clock + .9;
    ctx.strike(Math.round(TIER[tier].dmg * relief()), dx, dz, knock);
  }
  const myPoint = () => { const me = ctx.me; return mode() === 'kite' ? [me.x, me.y + .7] : [me.x, me.z]; };

  function swing(dt, wx, wz, pressed) {                      // the pendulum
    const P = L.pend, me = ctx.me, carrying = iCarry();
    if (pressed && !(carrying && Math.hypot(me.x - S.gx, me.y + .7 - S.gz) < 2.3)) {      // leap to the next line
      const dir = Math.abs(wx) > .2 ? Math.sign(wx) : Math.sign(P.om) || (me.x > 0 ? -1 : 1), next = P.line + dir;
      if (next >= 0 && next < 4) {
        const ax = ANCHORS[next], y = PIVOT - P.len * Math.cos(P.th);
        const x = ANCHORS[P.line] + P.len * Math.sin(P.th);
        P.blend = { x, y, t: 0 };
        P.len = clamp(Math.hypot(x - ax, PIVOT - y), 5, 11); P.th = clamp(Math.atan2(x - ax, PIVOT - y), -1.1, 1.1); P.om = dir * 1.7; P.line = next;
        tone(500, 900, .1, 'square', .07);
      }
    }
    const steer = Math.abs(wx) > .15;
    let al = steer ? -7 * (P.th - wx * .95) - 2 * P.om : -(16 / P.len) * Math.sin(P.th) - .35 * P.om;
    if (steer && Math.sign(wx) === Math.sign(P.om)) al += wx * 1.4;       // pumping
    P.om += al * dt; P.th += P.om * dt;
    if (Math.abs(P.th) > 1.15) { P.th = Math.sign(P.th) * 1.15; P.om = 0; }
    P.len = clamp(P.len - wz * 3.6 * (carrying ? .85 : 1) * dt, 5, 11);    // forward climbs, back slides down
    let x = ANCHORS[P.line] + P.len * Math.sin(P.th);
    if (Math.abs(x) > 12.8) { x = Math.sign(x) * 12.8; P.th = Math.asin(clamp((x - ANCHORS[P.line]) / P.len, -1, 1)); P.om *= -.3; }
    let y = PIVOT - P.len * Math.cos(P.th);
    if (P.blend) { P.blend.t += dt; const k = ease(P.blend.t / .22); x = lerp(P.blend.x, x, k); y = lerp(P.blend.y, y, k); if (k >= 1) P.blend = null; }
    return [x, y];
  }
  function takeLine(x, y) {                                   // catch the nearest kite line
    let line = 0; ANCHORS.forEach((a, i) => { if (Math.abs(a - x) < Math.abs(ANCHORS[line] - x)) line = i; });
    const len = clamp(Math.hypot(x - ANCHORS[line], PIVOT - Math.max(3, y)), 5, 11);
    L.pend = { line, len, th: clamp(Math.atan2(x - ANCHORS[line], PIVOT - Math.max(3, y)), -.9, .9), om: 0, blend: null };
  }

  function steer(dt) {
    const me = ctx.me, m = mode();
    const rolling = me.dodgeT > 0, pressed = rolling && !L.wasDodge; L.wasDodge = rolling;
    const down = me.dead > 0;
    if (down) { L.wasDown = true; L.px = null; return; }
    const revived = L.wasDown; L.wasDown = false;
    if (L.px === null) { L.px = me.x; L.pz = me.z; }
    let dx = me.x - L.px, dz = me.z - L.pz;
    if (Math.hypot(dx, dz) > 3) dx = dz = 0;                  // moved by someone else: not the stick
    const wx = clamp(dx / (Math.max(dt, .001) * 4.3), -1, 1), wz = clamp(-dz / (Math.max(dt, .001) * 4.3), -1, 1);
    if (m !== L.mode) {                                       // the ground has changed under us
      if (m === 'kite') { takeLine(me.x, L.mode === 'flat' ? 4 : me.y - 3); L.rise = 0; L.from = { x: me.x, y: me.y, z: me.z }; me.shieldT = Math.max(me.shieldT ?? 0, 1.2); }
      if (m === 'fall') { L.rise = 0; L.from = { x: me.x, y: me.y, z: me.z }; me.shieldT = Math.max(me.shieldT ?? 0, 1.2); }
      L.mode = m;
    }
    if (revived) {
      me.shieldT = Math.max(me.shieldT ?? 0, 1.5);
      if (m !== 'flat') { if (m === 'fall') { me.x = 0; me.z = CZ + 4; } else takeLine(me.x, 5); L.rise = 1; }
    }
    const slow = iCarry() && !rolling ? .85 : 1;
    if (m === 'flat') {
      if (slow < 1) { me.x = L.px + dx * slow; me.z = L.pz + dz * slow; }
      if (L.air) {                                            // coming down from the sky
        me.y = Math.max(0, Math.min(me.y, L.air) - 16 * dt); me.vy = 0; L.air = me.y > 0 ? me.y : 0;
        if (!L.air) { ctx.emit(me.x, .2, me.z, ['#dfe6ff', '#aab4dc'], { n: 24, speed: 4, up: 3, size: .3 }); tone(160, 60, .2, 'square', .1); }
        const [cx, cz] = inside(me.x, me.z, 12.3); me.x = cx; me.z = cz;
      }
    } else {
      L.rise = Math.min(1, L.rise + dt * 1.1);
      const k = ease(L.rise);
      if (m === 'fall') {
        // a dive dash is longer than a roll on the ground
        let x = L.px + dx * slow * (rolling ? 1.75 : 1), z = L.pz + dz * slow * (rolling ? 1.75 : 1);
        if (L.shove.t > 0) { L.shove.t -= dt; x += L.shove.x * dt; z += L.shove.z * dt; }
        [x, z] = inside(x, z, 12.3);
        me.x = x; me.z = z; me.y = lerp(L.from.y, FALL_Y + Math.sin(L.clock * 2.2) * .22, k);
      } else {
        const [x, y] = swing(dt, wx, wz, pressed);
        me.x = lerp(L.from.x, x, k); me.y = lerp(L.from.y, y, k); me.z = lerp(L.from.z, CZ, k);
      }
      me.vy = 0; L.air = me.y;
    }
    L.px = me.x; L.pz = me.z;
  }

  // the dangers this device must judge itself (floor marks are judged by the game)
  function judge(dt, prevT) {
    const me = ctx.me, m = mode(), [x, v] = myPoint();
    if (me.dead > 0 || S.trans || G.dead) return;
    if (S.move) {
      for (const sh of shapes()) {
        if (m === 'flat' && (sh.k === 'disc' || sh.k === 'lane')) continue;
        if (sh.k === 'front' || sh.k === 'beam') {
          if (hits(sh, x, v, S.t, 0)) hurt(sh.tier, sh.k + S.seq, sh.k === 'front' ? sh.dir : 0, 0, m === 'kite' ? 0 : 6);
          continue;
        }
        if (sh.k === 'pull') {
          if (S.t > sh.from && S.t < sh.t && !(me.dodgeT > 0)) {
            const dx = sh.x - x, dz = sh.v - v, d = Math.hypot(dx, dz) || 1;
            if (d > 1) { if (m === 'flat') { me.kx += dx / d * 19 * dt; me.kz += dz / d * 19 * dt; } else { me.x += dx / d * 2.1 * dt; me.z += dz / d * 2.1 * dt; L.px = me.x; L.pz = me.z; } }
          }
          continue;
        }
        if (!(prevT < sh.t && S.t >= sh.t)) continue;
        if (sh.k === 'disc') { if (sh.fx === 'baron-clap' && m === 'fall') zap(sh.x, FALL_Y, sh.v, sh.x + 4, FALL_Y + 14, sh.v - 6, .3); }
        if (!hits(sh, x, v, sh.t, 0)) continue;
        const open = me.dodgeT <= 0 && me.shieldT <= 0;
        hurt(sh.tier, sh.k + S.seq + '/' + Math.round(sh.t * 10), x > (sh.x ?? 0) ? 1 : -1, v > (sh.v ?? sh.z ?? 0) ? 1 : -1, m === 'kite' ? 0 : 7);
        if (open && sh.k === 'lane' && sh.knock > 20 && m === 'fall') L.shove = { x: Math.sin(sh.dir) * 14, z: Math.cos(sh.dir) * 14, t: .36 };
        if (open && sh.k === 'band' && sh.push && L.pend) L.pend.om += sh.push * 2.4;
      }
    }
    const h = hail(S.pt);
    if (h && m !== 'flat' && hailHits(h, x, v)) hurt('L', 'hail', 0, 1, 0);
  }

  /* =====================================================================================================
     the host: the fork, the windows, the phases
     ===================================================================================================== */
  const gateOf = (b, phase) => phase === 1 ? b.max * 2 / 3 : phase === 2 ? b.max / 3 : 1;
  const forkHome = () => {
    const s = rnd(S.seed, 1) < .5 ? -1 : 1, m = mode();
    if (m === 'kite' || S.phase === 3) return [s * 7.2, 4.6];
    if (S.phase === 2) return [s * 6.5, CZ + 4.5];
    return [s * 5.5, 5.5];
  };
  function grateSpot() {
    const k = S.seed % 97;
    if (S.phase === 2) return [4.8 * Math.sin(S.pt * .37 + k), CZ + 3.4 * Math.sin(S.pt * .53 + k * 2)];
    if (S.phase === 3) return [5.6 * Math.sin(S.pt * .42 + k), 5.2 + 1.3 * Math.sin(S.pt * .71)];      // (x, height): his watch chain
    return [0, -3.2];
  }
  const gobAt = q => mode() === 'kite' ? [q.x, q.y + .7] : [q.x, q.z];
  const rolls = q => q.peer === myPeer() ? ctx.me.dodgeT > 0 : !!q.dodge;

  function carry(dt) {                                        // host
    const list = crew(), up = list.filter(q => q.alive), kite = mode() === 'kite';
    if (S.fork >= 0) { const [gx, gz] = grateSpot(); S.gx = r1(gx); S.gz = r1(gz); }
    L.passCool -= dt;
    if (S.charge > 0 || S.fork < 0) { S.open = 0; return; }
    if (S.fork === 0) {
      S.open = 0;
      const [hx, hv] = forkHome();
      const q = up.find(q => { const [x, v] = gobAt(q); return Math.hypot(x - hx, v - hv) < (kite ? 1.8 : 1.3); });
      if (q) { S.fork = list.indexOf(q) + 1; L.passCool = 1; }
      return;
    }
    const c = list[S.fork - 1];
    if (!c || !c.alive) { S.fork = 0; return; }
    const [x, v] = gobAt(c);
    if (L.passCool <= 0) {
      const mate = up.find(q => q !== c && Math.hypot(gobAt(q)[0] - x, gobAt(q)[1] - v) < (kite ? 1.6 : 1));
      if (mate) {
        S.fork = list.indexOf(mate) + 1; L.passCool = 1.5;
        if (mode() !== 'flat' && KEYS[S.move] === 'clap') { S.move = 0; S.t = 0; L.cool = .8; }         // the locked bolt is shaken off
        return;
      }
    }
    const near = Math.hypot(x - S.gx, v - S.gz) < (kite ? 2.1 : 2);
    L.dwell = near ? L.dwell + dt : 0;
    const need = kite ? 1.2 : .8;
    S.open = r2(clamp(L.dwell / need, 0, 1));
    if (near && (rolls(c) || L.dwell >= need)) {
      S.fork = -1; S.open = 1; L.dwell = 0;
      if (kite) { begin('zap'); }                             // straight up the chain: nobody waits for that
      else L.cool = Math.min(L.cool, .15);
    }
  }
  function openWindow() {                                     // host
    S.win = r2(6 + .5 * (goblins() - 1) + (L.lost >= 2 ? 1 : 0)); S.allow = .12; S.open = 1; L.jabbed = 0; S.move = 0; S.t = 0; L.cool = 2.2;
  }
  function closeWindow() {                                    // host
    S.win = 0; S.allow = 0; S.open = 0; S.fork = 0; S.charge = 2; S.move = 0; S.t = 0; S.seed = 1 + (Math.random() * 9999 | 0); L.cool = 1.3;
  }
  function startPhase(b, n) {                                 // host
    Object.assign(S, { phase: n, trans: 3.6, move: 0, t: 0, win: 0, allow: 0, open: 0, pt: 0, fork: 0, charge: 1, pick: 0 });
    S.seq = (S.seq + 1) % 10000; L.lost = 0; L.deck = []; L.cool = 1; L.owed = true; L.dwell = 0; L.choose = 0; L.chosen = 0;
  }
  function soups() {                                          // one soup each, put where they can actually be picked up
    if (!L.owed || mode() !== 'flat' || ctx.me.y > .5) return;
    L.owed = false;
    for (const q of crew().filter(q => q.alive).slice(0, 4)) ctx.drop?.(q.x, q.z, [40]);
  }
  function finisher(b, dt) {                                  // host: stand on a choice
    if (S.pick) return;
    L.choose += dt;
    let on = 0;
    for (let k = 1; k <= 3; k++) {
      if (k === 2 && !(ctx.has?.('paid_stamp'))) continue;
      if (crew().some(q => q.alive && Math.hypot(q.x - SPOTS[k].x, q.z - SPOTS[k].z) < 1.7)) { on = k; break; }
    }
    if (on && on === L.chosen) L.dwell += dt; else L.dwell = 0;
    L.chosen = on; S.open = r2(clamp(L.dwell / 1.5, 0, 1)); S.bx = on;
    if (L.dwell >= 1.5) S.pick = on;
    else if (L.choose >= 10 && !on) S.pick = 3;               // nobody decides: out he goes
    else if (L.choose >= 16) S.pick = 3;
  }

  function hostTurn(b, dt) {
    const party = ctx.party();
    for (const q of party) { if (L.alive[q.peer] && !q.alive) L.lost++; L.alive[q.peer] = q.alive; }
    soups();
    if (S.phase === 4) { if (b.hp > 1) b.hp = 1; finisher(b, dt); return; }
    const gate = gateOf(b, S.phase);
    if (b.hp < gate - .5) b.hp = gate;                        // no blow gets to skip a phase
    carry(dt);
    if (S.win > 0) {
      S.win = Math.max(0, S.win - dt);
      // he keeps one middling attack going, at a soggy 40 per cent of his pace, and only while there is time to finish it
      if (!S.move) {
        L.cool -= dt;
        const need = at('M') / .4 + .5;
        if (L.cool <= 0 && !L.jabbed && S.win > need) { begin('jab'); L.jabbed = S.win > need + 4 ? 0 : 1; L.cool = 1; }
      }
      if (S.win <= 0) { if (S.move && L.clock < L.dangerUntil) S.win = .05; else closeWindow(); }
      return;
    }
    if (b.hp <= gate + .5) {                                  // the phase is paid up: wait for the air to clear
      if (!S.move && L.clock > L.dangerUntil + .15) startPhase(b, S.phase + 1);
      return;
    }
    if (S.move) return;
    L.cool -= dt;
    if (L.cool > 0 || !party.some(q => q.alive)) return;
    if (S.fork === -1) { begin(mode() === 'kite' ? 'zap' : 'clap'); return; }
    if (!L.deck.length) L.deck = [...DECKS[idx()]];
    let key = L.deck.shift();
    if (mode() === 'flat' && S.phase === 3) key = 'jab';
    begin(key);
  }

  function damageIn(b, dmg) {                                 // host: what a blow is really allowed to take
    if (!G || b.dead || b.intro > 0 || S.trans || !(dmg > 0)) return 0;
    if (S.phase === 4) return S.pick ? b.hp : 0;               // the one last blow
    if (!(S.win > 0)) return 0;
    const max = b.max, gate = gateOf(b, S.phase);
    let d = clamp(dmg, .007 * max, .04 * max);
    d = Math.max(0, Math.min(d, S.allow * max, b.hp - gate));
    if (!d) return 0;
    S.allow = Math.max(0, S.allow - d / max);
    if (S.allow <= .001 || b.hp - d <= gate + .5) { if (S.win > .5) ctx.floatText(b.target.x, 5.5, b.target.z, 'HE PULLS BACK', '#ffffff'); S.win = Math.min(S.win, .5); }
    return d;
  }

  /* =====================================================================================================
     drawing: telegraphs, the fork, the sky, the Baron himself
     ===================================================================================================== */
  function drawTele() {
    hideTele();
    const m = mode(), kite = m === 'kite';
    if (S.trans || G.dead || S.phase > 3) return;
    const high = kite ? 0 : FALL_Y + .15, z = CZ + .35;
    // a flat bar lies in the floor plane when falling, and stands in the swing plane on the kites
    const bar = (mat, x, v, w, h, turn, lift = 0) => {
      mat.visible = true;
      if (kite) { mat.position.set(x, v, z + lift); mat.rotation.set(0, 0, -turn); mat.scale.set(w, h, .08); }
      else { mat.position.set(x, high + lift, v); mat.rotation.set(0, turn, 0); mat.scale.set(w, .06, h); }
    };
    const disc = (ring, fill, x, v, r, f) => {
      ring.visible = fill.visible = true;
      if (kite) { ring.position.set(x, v, z); fill.position.set(x, v, z - .05); ring.rotation.set(0, 0, 0); fill.rotation.set(0, 0, 0); }
      else { ring.position.set(x, high + .06, v); fill.position.set(x, high, v); ring.rotation.set(-Math.PI / 2, 0, 0); fill.rotation.set(-Math.PI / 2, 0, 0); }
      ring.scale.setScalar(r); fill.scale.setScalar(Math.max(.01, r * f));
    };
    let nd = 0, nb = 0;
    const flash = f => f >= 1 ? .85 : .3 + f * .25 + (f > .75 ? Math.sin(L.clock * 40) * .15 : 0);
    if (S.move) for (const sh of shapes()) {
      const f = clamp(S.t / (sh.t || 1), 0, 1), gone = S.t > sh.t + .18;
      if (m === 'flat' && (sh.k === 'disc' || sh.k === 'lane')) continue;
      if (sh.k === 'disc') { if (gone) continue; const d = G.discs[nd++]; if (!d) continue; disc(d.ring, d.fill, sh.x, sh.v, sh.r, f); d.fill.material.opacity = flash(f); }
      else if (sh.k === 'lane' || sh.k === 'band' || sh.k === 'half') {
        if (gone || (sh.k === 'half' && S.t < sh.t - 1.9 * PACE[idx()])) continue;
        const b = G.bars[nb++]; if (!b) continue;
        let x, v, w, h, turn = 0, ex = 0, ev = 0;
        if (sh.k === 'lane') { const s = Math.sin(sh.dir), c = Math.cos(sh.dir); x = sh.x + s * sh.len / 2; v = sh.z + c * sh.len / 2; w = sh.w; h = sh.len; turn = sh.dir; ex = c * sh.w / 2; ev = -s * sh.w / 2; }
        else if (sh.k === 'band') { x = 0; v = sh.v; w = 27; h = sh.h * 2; ev = sh.h; }
        else { x = sh.side * 7; v = 6.5; w = 14; h = 15; ex = -sh.side * 7; }
        const prog = sh.k === 'half' ? clamp(1 - (sh.t - S.t) / (1.9 * PACE[idx()]), 0, 1) : f;
        bar(b.back, x, v, w, h, turn); bar(b.fill, x, v, sh.k === 'band' ? w * prog : w * (sh.k === 'half' ? 1 : prog), sh.k === 'half' ? h * prog : h, turn, .04);
        b.back.material.opacity = sh.k === 'half' ? .16 : .22; b.fill.material.opacity = flash(prog) * (sh.k === 'half' ? .65 : 1);
        for (const [e, s] of [[b.edge[0], 1], [b.edge[1], -1]]) {
          if (sh.k === 'half') { if (s < 0) continue; bar(e, ex ? 0 : x, v, .3, h, 0, .1); }
          else if (sh.k === 'band') bar(e, x, v + s * sh.h, w, .16, 0, .1);
          else bar(e, x + ex * s, v + ev * s, .16, h, turn, .1);
        }
      } else if (sh.k === 'wall') {
        if (S.t > sh.t + .45) continue;
        const H = G.hole;
        disc(H.ring, H.fill, sh.x, sh.v, sh.r, 1); H.fill.material.opacity = .16 + Math.sin(L.clock * 9) * .07;
        H.cloud.visible = f < 1; H.cloud.position.set(sh.x, high - .1, sh.v); H.cloud.rotation.set(-Math.PI / 2, 0, 0); H.cloud.scale.setScalar(sh.R * lerp(1.25, 1, f)); H.cloud.material.opacity = .14 + f * .34;
        H.arrow.visible = f < 1; H.arrow.position.set(sh.x, high + .5, sh.v);
        const me = ctx.me; H.arrow.visible &&= Math.hypot(me.x - sh.x, me.z - sh.v) > sh.r;
        H.arrow.position.set(me.x, FALL_Y + .6, me.z); H.arrow.rotation.y = Math.atan2(sh.x - me.x, sh.v - me.z) + Math.PI;
        // the wall itself boils up from below and passes the goblins as it lands
        G.wallPuffs.visible = true;
        const y = S.t < sh.t ? lerp(1.5, FALL_Y - 1, f * f) : lerp(FALL_Y - 1, FALL_Y + 6, (S.t - sh.t) / .45);
        for (let k = 0; k < 34; k++) {
          const ring = k < 14 ? 0 : 1, a = ring ? (k - 14) / 20 * TAU + .15 : k / 14 * TAU, r = ring ? sh.r + 5.2 : sh.r + 1.75;
          let px = sh.x + Math.sin(a) * r, pz = sh.v + Math.cos(a) * r;
          const d = Math.hypot(px, pz - CZ), over = d > sh.R - 1.2 ? (sh.R - 1.2) / d : 1;
          px *= over; pz = CZ + (pz - CZ) * over;
          const clear = Math.hypot(px - sh.x, pz - sh.v) - sh.r, s = Math.max(0, Math.min(ring ? 1.3 : 1, clear / 1.7));
          place(G.wallPuffs, k, px, y + Math.sin(k * 2.3 + L.clock * 5) * .4, pz, s, s * .7, s, k + L.clock * .4);
        }
        G.wallPuffs.instanceMatrix.needsUpdate = true;
      } else if (sh.k === 'front') {
        if (S.t > sh.t + 2.75 * PACE[idx()]) continue;
        const shown = Math.max(S.t, sh.t);
        G.front.visible = G.frontGlow.visible = true;
        for (let k = 0; k < 26; k++) {
          const vz = CZ - 13.5 + k * 1.08, x = frontX(sh, shown, vz), on = Math.hypot(x, vz - CZ) < RAD + 1.6 || S.t < sh.t;
          const px = S.t < sh.t ? clamp(x, -13.6, 13.6) : x;
          place(G.front, k, px, .45 + Math.sin(L.clock * 30 + k * 2) * .12, vz, on ? .22 : 0, on ? .5 + (k % 2) * .25 : 0, on ? 1.15 : 0, Math.sin(L.clock * 24 + k * 3) * .4);
          place(G.frontGlow, k, px, .12, vz, on ? (S.t < sh.t ? 1.2 * f : 1) : 0, on ? .08 : 0, on ? 1.1 : 0);
        }
        G.front.instanceMatrix.needsUpdate = G.frontGlow.instanceMatrix.needsUpdate = true;
        G.front.material.opacity = S.t < sh.t ? .4 + .5 * Math.abs(Math.sin(L.clock * 12)) : .95;
        if (S.t < sh.t) {                                      // and a fat arrow says which way it will go
          const b = G.bars[5];
          const me = ctx.me, ax = clamp(me.x - sh.dir * 4, -11, 11), az = clamp(me.z, -6, 11);
          for (const [e, s] of [[b.edge[0], 1], [b.edge[1], -1]]) { e.visible = true; e.position.set(ax + Math.sin(L.clock * 9) * .25 * sh.dir, .2, az + s * .65); e.rotation.set(0, s * sh.dir * .75, 0); e.scale.set(2.2, .08, .5); }
        }
      } else if (sh.k === 'beam') {
        if (S.t > sh.off) continue;
        const a = rayAngle(sh, S.t), [dx, dv] = rayDir(sh, a), live = S.t >= sh.t, len = 27;
        const x = sh.ox + dx * len / 2, v = sh.ov + dv * len / 2, turn = kite ? Math.atan2(dx, dv) : Math.atan2(dx, dv);
        bar(G.ray, x, v, live ? .5 : .14, len, turn, .12); G.ray.material.opacity = live ? .95 : .6 + Math.sin(L.clock * 20) * .3;
        if (live) { bar(G.rayWide, x, v, 1.5 + Math.sin(L.clock * 30) * .2, len, turn, .05); }
        else {                                                 // the guide shows where it will travel
          const b = G.bars[4], end = sh.a0 + sh.rate * (sh.off - sh.t);
          [b.edge[0], b.edge[1]].forEach((e, i) => { const [ex, ev] = rayDir(sh, i ? end : lerp(sh.a0, end, .5)); bar(e, sh.ox + ex * len / 2, sh.ov + ev * len / 2, .08, len, Math.atan2(ex, ev), .05); });
        }
      } else if (sh.k === 'pull') {
        if (S.t < sh.from || S.t > sh.t) continue;
        const b = G.bars[3];
        for (let k = 0; k < 2; k++) {
          const a = k * 2.4 + L.clock * 2.2, u = 1 - (L.clock * 1.3 + k * .5) % 1, r = 2 + u * 9;
          bar(b.edge[k], sh.x + Math.sin(a) * r, sh.v + Math.cos(a) * r, .14, 1.6 + u * 2, a, .1);
        }
        if (Math.random() < .7) { const a = rand(-1.4, 1.4), r = rand(5, 11); ctx.emit(sh.x + Math.sin(a) * r, (m === 'fall' ? FALL_Y : 0) + rand(.3, 1.6), sh.v + Math.cos(a) * r, [PAPER, '#ffffff', '#ffd23d'], { n: 2, speed: 1, up: 1, g: 1, life: .5, size: .24 }); }
      }
    }
    // hail receipts, rattling in from the side dish
    const h = hail(S.pt);
    if (h && m !== 'flat' && h.u < h.warn + 3.8) {
      if (h.u < h.warn) {
        G.guides.visible = true;
        h.dirs.forEach(([dx, dv], k) => {
          const len = 9 + 14 * (h.u / h.warn), x = h.ox + dx * len / 2, v = h.ov + dv * len / 2;
          if (kite) place(G.guides, k, x, v, z, .1, len, .1, 0, -Math.atan2(dx, dv)); else place(G.guides, k, x, high, v, .12, .04, len, Math.atan2(dx, dv));
        });
        G.guides.instanceMatrix.needsUpdate = true;
      } else {
        G.hail.visible = G.hailGlow.visible = true;
        h.dirs.forEach(([dx, dv], k) => {
          const x = h.ox + dx * h.go, v = h.ov + dv * h.go, on = h.go < 30 ? 1 : 0, spin = L.clock * 9 + k;
          if (kite) { place(G.hail, k, x, v, z, .62 * on, .46 * on, .2, 0, spin); place(G.hailGlow, k, x, v, z - .15, 1.05 * on, 1.05 * on, .1, 0, -spin); }
          else { place(G.hail, k, x, high + .5, v, .62 * on, .2, .46 * on, spin); place(G.hailGlow, k, x, high + .3, v, 1.05 * on, .08, 1.05 * on, -spin); }
        });
        G.hail.instanceMatrix.needsUpdate = G.hailGlow.instanceMatrix.needsUpdate = true;
      }
    }
  }

  function drawFork(dt) {
    const fork = G.fork, m = mode(), show = !G.dead && !G.intro && S.phase < 4 && !S.trans && (S.fork !== 0 || S.charge <= 0);
    G.pocket.visible = !G.dead && S.fork === 0 && S.charge > 0 && S.phase < 4;
    fork.visible = show; G.trail.visible = false;
    if (!show) return;
    const c = carrier();
    let x, y, z, tilt = 0, glow = 0, arrow = false, scale = 1;
    if (S.fork > 0 && c) {
      x = c.x; y = c.y + 2.45; z = c.z; tilt = Math.sin(L.clock * 4) * .08; glow = .5 + S.open;
      if (c.peer === myPeer()) { y += .1; }
      // show the way to the rod's home
      const fx = c.x, fv = m === 'kite' ? c.y + .7 : c.z, d = Math.hypot(S.gx - fx, S.gz - fv);
      if (d > 2.2 && c.peer === myPeer()) {
        G.trail.visible = true;
        for (let k = 0; k < 8; k++) {
          const u = ((k / 8 + L.clock * .6) % 1), s = .3 * Math.sin(u * Math.PI) + .08;
          if (m === 'kite') place(G.trail, k, lerp(fx, S.gx, u), lerp(fv, S.gz, u), CZ + .3, s, s, s, 0, .785);
          else place(G.trail, k, lerp(fx, S.gx, u), c.y + .35, lerp(fv, S.gz, u), s, s, s, .785);
        }
        G.trail.instanceMatrix.needsUpdate = true;
      }
    } else if (S.fork === -1) {
      if (m === 'kite') { x = S.gx; y = S.gz; z = CZ + .2; } else { x = S.gx; y = (m === 'fall' ? FALL_Y : 0) + 1.35; z = S.gz; }
      scale = 1.35; glow = 1;
      if (Math.random() < dt * 30) ctx.emit(x + rand(-.5, .5), y + rand(.5, 2.4), z, ['#ffffff', BOLT], { n: 1, speed: 3, up: 2, life: .3, size: .18 });
    } else {
      const [hx, hv] = forkHome(), since = L.clock - L.forkOut;
      const drop = clamp(since / .6, 0, 1);                    // flicked out of his pocket onto the field
      if (m === 'kite') { x = hx; y = hv + Math.sin(L.clock * 2.4) * .18; z = CZ; tilt = Math.sin(L.clock * 1.7) * .3; }
      else { x = lerp(-3.7, hx, drop); z = lerp(BZ + 5, hv, drop); y = (m === 'fall' ? FALL_Y : 0) + 1.5 + Math.abs(Math.sin(L.clock * 3)) * .2 + Math.sin(drop * Math.PI) * 7; tilt = drop < 1 ? (1 - drop) * 6 : .1; }
      arrow = drop >= 1; scale = 1.25; glow = .5;
    }
    fork.position.set(x, y, z); G.forkBody.rotation.set(0, Math.sin(L.clock * 1.3) * .35, tilt); G.forkBody.scale.setScalar(scale);
    G.forkGlow.visible = glow > 0; G.forkGlow.scale.setScalar((1.25 + Math.sin(L.clock * 8) * .15) * scale); G.forkGlow.position.y = m === 'kite' ? 0 : -1.35;
    G.forkGlow.rotation.set(m === 'kite' ? 0 : -Math.PI / 2, 0, 0); G.forkGlow.material.opacity = Math.min(1, .45 + glow * .4);
    G.forkArrow.visible = arrow; G.forkArrow.position.y = 3.1 + Math.abs(Math.sin(L.clock * 5)) * .6;
  }

  function drawGrate(dt) {
    const g = G.grate, m = mode(), show = !G.dead && !G.intro && S.phase < 4 && !S.trans;
    g.visible = show; G.beamDown.visible = false; G.chainLinks.visible = false;
    if (!show) return;
    const planted = S.fork === -1, wanted = S.fork > 0;
    const pulse = wanted ? .65 + Math.sin(L.clock * 9) * .3 : planted ? 1 : .32;
    G.grateRing.material.opacity = pulse; G.grateRing.scale.setScalar(2.05 + (wanted ? Math.sin(L.clock * 7) * .14 : 0));
    G.grateGlow.scale.setScalar(2 * Math.max(.05, S.open || (wanted ? .4 : .01))); G.grateGlow.material.opacity = .1 + S.open * .45;
    if (L.gx === null || Math.hypot(S.gx - L.gx, S.gz - L.gz) > 3) { L.gx = S.gx; L.gz = S.gz; }
    const k = Math.min(1, dt * 9); L.gx += (S.gx - L.gx) * k; L.gz += (S.gz - L.gz) * k;
    if (m === 'kite') {
      g.position.set(L.gx, L.gz, CZ - .25); g.rotation.x = Math.PI / 2; G.chainLinks.visible = true; G.grateDisc.visible = true; G.grateDisc.scale.setScalar(.6);
      G.grateRing.visible = wanted || planted;
      for (let i = 0; i < 14; i++) {                            // the chain hangs from his hat brim down to the bob
        const u = i / 13, x = lerp(1.2, L.gx, u), y = lerp(17.2, L.gz, u) - Math.sin(u * Math.PI) * .8, z = lerp(-11, CZ, ease(u));
        place(G.chainLinks, i, x, y, z, i % 2 ? .5 : .2, .62, i % 2 ? .2 : .5, 0, Math.sin(L.clock * 2 + i) * .08);
      }
      G.chainLinks.instanceMatrix.needsUpdate = true;
    } else {
      g.rotation.x = 0; G.grateDisc.visible = true; G.grateDisc.scale.setScalar(1); G.grateRing.visible = true;
      g.position.set(L.gx, m === 'fall' ? FALL_Y - .1 : 0, L.gz);
      if (m === 'fall') { G.beamDown.visible = true; G.beamDown.position.set(L.gx, FALL_Y / 2 + 2, L.gz); G.beamDown.scale.set(.9 + Math.sin(L.clock * 6) * .12, FALL_Y - 4.5, .9); }
    }
  }

  function drawHalos() {
    const m = mode(), party = ctx.party(), me = ctx.me;
    G.halos.forEach((h, i) => {
      const p = party[i]; h.visible = m !== 'flat' && !!p?.alive;
      if (!h.visible) return;
      const q = i ? p : me;
      if (m === 'fall') { h.position.set(q.x, q.y + .12, q.z); h.rotation.set(-Math.PI / 2, 0, 0); h.scale.setScalar(.82 + (i ? 0 : Math.sin(L.clock * 6) * .08)); }
      else { h.position.set(q.x, q.y + .75, q.z - .45); h.rotation.set(0, 0, 0); h.scale.setScalar(1.12 + (i ? 0 : Math.sin(L.clock * 6) * .1)); }
    });
  }
  function drawSpots() {
    const on = S.phase === 4 && !G.dead && S.trans < 1.6;
    for (let k = 1; k <= 3; k++) {
      const s = G.spots[k], can = k !== 2 || !!ctx.has?.('paid_stamp');
      s.g.visible = on && (!S.pick || S.pick === k) && can;
      if (!s.g.visible) continue;
      const rise = ramp(1.6 - S.trans, 0, 1.2);
      s.prop.position.y = (rise - 1) * 5;
      s.ring.scale.setScalar(1.6 + Math.sin(L.clock * 5 + k) * .1); s.ring.visible = !S.pick;
      const f = !S.pick && S.bx === k ? S.open : 0;
      s.fill.visible = f > 0; s.fill.scale.setScalar(Math.max(.01, f * 1.55));
    }
  }

  // The game lays its own floor plate at y = 0 under a titan's arena. Lift it away wherever there is meant to be
  // nothing underfoot (its big flat meshes only), and put it back.
  function plate(show) {
    if (show !== !!L.plate) return;
    if (show) { for (const m of L.plate) m.visible = true; L.plate = null; return; }
    L.plate = [];
    for (const top of G.stage.children ?? []) if (top !== G.root) top.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.visible) return;
      const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox;
      if (b.max.y - b.min.y < .05 && Math.abs(b.max.y) < .1 && b.max.x - b.min.x > 20 && b.max.z - b.min.z > 20) { o.visible = false; L.plate.push(o); }
    });
  }

  /* ---------- the sky ---------- */
  const SKIES = ['#1c2148', '#1c2148', '#28407a', '#1f4a62', '#46386a'].map(c => new THREE.Color(c)), skyNow = new THREE.Color(), WHITEISH = new THREE.Color('#8a94d8');
  function scenery(dt, b) {
    const t = L.clock, kind = mode();
    // which place is under us. The fall fades in as he whips the roof away
    const roofGone = S.phase === 2 ? S.trans < 2.2 : S.phase === 3 ? true : S.phase === 4 ? S.trans > 1.9 : false;
    const falling = !G.dead && (S.phase === 2 ? S.trans < 2.2 : S.phase === 3 && S.trans > 1.8);
    const kites = !G.dead && (S.phase === 3 ? S.trans <= 1.8 : S.phase === 4 && S.trans > 1.9);
    G.fall.visible = falling; G.kiteGroup.visible = kites; G.sky.visible = true; G.sea.visible = !falling && !kites;
    G.building.visible = G.props.visible = !roofGone;
    // the roof flies off, and flies back for the bill
    const fly = G.dead ? 0 : S.phase === 2 ? clamp((3.6 - S.trans - .9) / 1.5, 0, 1) : S.phase === 3 ? 1 : S.phase === 4 ? clamp((S.trans - .3) / 2, 0, 1) : 0;
    G.deck.visible = fly <= 0;
    plate(!(fly > 0 || roofGone));
    for (const w of G.wedges) {
      const f = clamp((fly - w.delay * .5) * 1.4, 0, 1);
      w.g.visible = fly > 0 && f < .97;
      if (f <= 0) { w.g.position.set(w.x, 0, w.z); w.g.rotation.set(0, 0, 0); continue; }
      const lift = Math.sin(Math.min(1, f * 1.3) * Math.PI / 2);
      w.g.position.set(w.x * (1 + f * f * 2.4), lift * 6 + f * f * 26, CZ + (w.z - CZ) * (1 + f * f * 2.4));
      w.g.rotation.set(w.spin[0] * f * 7, w.spin[1] * f * 4, w.spin[2] * f * 7);
    }
    const phase = S.phase, mix = S.trans && phase > 1 ? ramp(3.6 - S.trans, .8, 2.4) : 1;
    skyNow.copy(SKIES[mix < 1 ? phase - 1 : phase]); if (mix < 1) skyNow.lerp(SKIES[phase], mix);
    // lightning far off
    L.flashIn -= dt;
    if (L.flashIn <= 0) { L.flashIn = rand(2.5, 6); L.flashAt = t; G.farBolt.position.set(rand(-48, 48), rand(8, 20), -64); if (!G.intro && !G.dead) tone(60, 30, .5, 'sawtooth', .05); }
    const flashK = Math.max(0, 1 - (t - L.flashAt) / .28);
    G.farBolt.visible = flashK > 0 && !falling && Math.sin(flashK * 17) > -.3;
    if (flashK > 0) skyNow.lerp(WHITEISH, flashK * .28);
    if (G.dead) skyNow.lerp(SKIES[4], ramp(G.deadT, 2, 4));
    const stage = G.stage;
    if (stage.background?.isColor) stage.background.copy(skyNow);
    stage.fog?.color.copy(skyNow);
    G.halo.material.opacity = .16 + Math.sin(t * .8) * .05 + flashK * .2;
    if (G.sea.visible) {
      G.seaAt.forEach(([a, r, y, s], k) => { const an = a + t * .012 * (k % 3 + 1); place(G.sea, k, Math.sin(an) * r, y + Math.sin(t * .6 + k) * .5, CZ + Math.cos(an) * r, s, s * .62, s, an); });
      G.sea.instanceMatrix.needsUpdate = true;
    }
    if (falling) {
      for (let k = 0; k < 130; k++) {                          // towns far below, sliding outward as you drop
        const u = (rnd(k, 50) + t * .018 * (1 + rnd(k, 51))) % 1, a = rnd(k, 52) * TAU, r = 4 + u * u * 58, s = .12 + u * .38;
        place(G.lights, k, Math.sin(a) * r, .2, CZ + Math.cos(a) * r, s, .04, s);
      }
      G.lights.instanceMatrix.needsUpdate = true;
      for (let k = 0; k < 26; k++) {                           // clouds rushing up past you, never over the play space
        const u = (rnd(k, 60) + t * (.22 + rnd(k, 61) * .16)) % 1, a = rnd(k, 62) * TAU, r = 16.5 + rnd(k, 63) * 9, s = (.8 + rnd(k, 64) * 1.2) * Math.min(1, u * 5, (1 - u) * 5);
        place(G.rise, k, Math.sin(a) * r, .6 + u * 24, CZ + Math.cos(a) * r, s, s * .5, s, a);
      }
      for (let k = 0; k < 56; k++) {                           // speed lines
        const u = (rnd(k, 70) + t * (.9 + rnd(k, 71) * .5)) % 1, a = rnd(k, 72) * TAU, r = 8 + rnd(k, 73) * 12;
        place(G.streaks, k, Math.sin(a) * r, 1 + u * 19, CZ + Math.cos(a) * r, .07, 1.2 + rnd(k, 74) * 1.6, .07);
      }
      G.rise.instanceMatrix.needsUpdate = G.streaks.instanceMatrix.needsUpdate = true;
    }
    if (kites) drawKites();
    // rain: from his underside, and on everything once he pays up
    if (!G.intro && !G.dead && Math.random() < dt * (S.win > 0 ? 45 : 14)) {
      va.set(rand(-7, 7), rand(-1, 9), rand(2, 5)); G.boss.localToWorld(va);
      ctx.emit(va.x, va.y, va.z, [RAIN, '#c8f0ff'], { n: 1, speed: .3, up: -3, g: 14, life: .7, size: S.win > 0 ? .26 : .17 });
    }
  }
  function string(k, x1, y1, z1, x2, y2, z2, w) {
    stretch(dummy, x1, y1, z1, x2, y2, z2, w); if (!w) dummy.scale.setScalar(0);
    dummy.updateMatrix(); G.strings.setMatrixAt(k, dummy.matrix);
  }
  function drawKites() {
    const t = L.clock, party = ctx.party(), bob = Math.sin(t * 1.9) * .14;
    G.kites.position.y = PIVOT + 1 + bob;
    ANCHORS.forEach((x, i) => {
      string(i, x, PIVOT + bob, CZ, x * .25, 16.4, -10, .07);                  // kite up to the hat
      const free = !party.some(p => p.alive && lineOf(p) === i), sway = Math.sin(t * 1.4 + i * 2) * .5;
      string(4 + i, x, PIVOT + bob, CZ, x + sway, PIVOT - 8.6, CZ, free ? .08 : 0);      // a free line dangles, ready to be caught
      place(G.knots, i, x + sway, PIVOT - 8.8, CZ, free ? .42 : 0);
      const p = party[i];
      if (p?.alive) string(8 + i, ANCHORS[lineOf(p)], PIVOT, CZ, p.x, p.y + 1.35, p.z, i ? .07 : .12);
      else string(8 + i, 0, 0, 0, 0, 1, 0, 0);
    });
    dummy.quaternion.identity();
    G.strings.instanceMatrix.needsUpdate = G.knots.instanceMatrix.needsUpdate = true;
  }
  const lineOf = p => {
    if (p.peer === myPeer() && L.pend) return L.pend.line;
    let line = 0; ANCHORS.forEach((a, i) => { if (Math.abs(a - p.x) < Math.abs(ANCHORS[line] - p.x)) line = i; });
    return line;
  };

  /* ---------- the Baron: pose ---------- */
  const home = () => ({
    pos: [0, -2.4, BZ], rx: 0, rz: 0, scale: [.92, .92, .92], lean: .1, twist: 0, squash: 0,
    head: [0, 12.9, 1], hp: .14, hy: 0, hr: 0, jaw: .06, brow: 0, frown: 0, hat: 0, stache: 0, drawer: 0, mono: 0, flare: 0,
    l: [-10.6, 4.4, 3.4], r: [10.8, 6.4, 3.8], fingers: .15, cane: [.22, 1, .12], crackle: 0, droop: 0
  });
  const aimHand = (P, hand, x, y, z, k) => { const h = P[hand]; h[0] = lerp(h[0], x, k); h[1] = lerp(h[1], y, k); h[2] = lerp(h[2], z, k); };
  const local = (x, y, z) => { va.set(x, y, z); G.boss.updateMatrixWorld(true); return G.boss.worldToLocal(va); };

  function placeFor(P) {                                       // where he is in each phase
    if (S.phase === 2) {                                       // on his back far below, filling the sky's floor
      const k = S.trans ? ramp(3.6 - S.trans, 1.2, 2.9) : 1;
      P.pos = [Math.sin(S.pt * .37 + S.seed % 97) * 1.2 * k, lerp(-2.4, 3.7, k) + Math.sin(k * Math.PI) * 7, lerp(BZ, CZ + 6.6, k)];
      P.rx = -Math.PI / 2 * k; P.scale = [lerp(.92, .72, k), lerp(.92, .72, k), lerp(.92, .55, k)];
    } else if (S.phase === 3) {
      const k = S.trans ? ramp(3.6 - S.trans, .6, 2.6) : 1;
      if (k < 1) { P.pos = [0, lerp(3.7, -1.4, k), lerp(CZ + 6.6, -15, k)]; P.rx = -Math.PI / 2 * (1 - k); P.scale = [lerp(.72, .95, k), lerp(.72, .95, k), lerp(.55, .95, k)]; }
      else { P.pos = [0, -1.4, -15]; P.scale = [.95, .95, .95]; }
      P.lean = .02;
    } else if (S.phase === 4) {                                // slumped at the edge of what is left of his roof
      const k = S.trans ? ramp(3.6 - S.trans, 1, 3) : 1;
      P.pos = [0, lerp(-1.4, -3.4, k), lerp(-15, -19.5, k)]; P.scale = [.92, .92, .92];
    }
  }

  function idlePose(P, b) {
    const t = L.clock, me = ctx.party().find(q => q.alive) ?? ctx.me;
    P.head[1] += Math.sin(t * 1.4) * .22; P.head[0] += Math.sin(t * .55) * .35;
    P.hr += Math.sin(t * .7) * .035; P.hat = Math.sin(t * .9) * .03; P.stache = Math.sin(t * 2.1) * .05;
    P.jaw += Math.max(0, Math.sin(t * 1.4)) * .05;
    P.l[1] += Math.sin(t * 1.4 + .8) * .4; P.r[1] += Math.sin(t * 1.4 + 2) * .3; P.l[0] -= Math.sin(t * 1.4) * .15;
    P.fingers += Math.max(0, Math.sin(t * 3.1)) * (Math.sin(t * .45) > .5 ? .35 : .06);      // drumming: pay up
    P.squash = Math.sin(t * 1.4) * .012;
    if (S.phase !== 2) P.hy = clamp(Math.atan2(me.x - P.pos[0], me.z - P.pos[2] + 6) * .5, -.35, .35);
    else {                                                     // flailing as he falls
      P.l = [-12.5 + Math.sin(t * 3.3), 9 + Math.sin(t * 2.6) * 2.2, 1.5]; P.r = [12.5 + Math.cos(t * 2.9), 8 + Math.cos(t * 3.1) * 2.2, 1.5];
      P.cane = [.8, .7 + Math.sin(t * 2) * .2, .1]; P.hr += Math.sin(t * 1.8) * .07; P.hp = .05; P.fingers = -.2;
    }
    if (S.phase >= 2 && S.phase < 4) { P.brow = -.14; P.frown = .28; }
  }

  function movePose(P) {
    const key = KEYS[S.move]; if (!key || S.trans) return;
    const list = shapes(), t = S.t, p = PACE[idx()], last = list[list.length - 1];
    const dur = lastTime(), back = 1 - ramp(t, dur + .2, dur + .9), t0 = list.find(s => s.tier)?.t ?? .6;
    const up = ramp(t, 0, t0 * .7) * back, snap = ramp(t, t0 - .1, t0 + .08) * back;
    const hand = (name, x, y, z, k) => aimHand(P, name, x, y, z, k);
    if (key === 'clap' || key === 'zap') {                      // cane to the sky; the hat rumbles; then he points
      hand('r', 9, 19, 3, up); P.cane = [lerp(.22, -.1, up), lerp(1, .9, up), lerp(.12, .4, up)];
      P.crackle = key === 'clap' ? up * (t < t0 ? 1 : 0) : 0; P.hat += Math.sin(L.clock * 40) * .05 * P.crackle; P.head[0] += Math.sin(L.clock * 47) * .12 * P.crackle;
      P.hp -= .12 * up * (1 - snap); P.jaw += .5 * snap; P.brow += .3 * up;
      hand('r', 7, 8, 11, snap); P.cane = [lerp(P.cane[0], -.35, snap), lerp(P.cane[1], -.2, snap), lerp(P.cane[2], 1, snap)];
    } else if (key === 'gust') {                                // the drawer slides, cheeks fill, and he blows the invoices
      const blow = snap, side = Math.sign(S.ax) || 1;
      P.drawer = up * (1 - ramp(t, t0 + .5, t0 + 1.2)) * .8; P.squash += .05 * up * (1 - blow); P.hp += lerp(-.25 * up, .3, blow); P.jaw += blow * .75; P.hy += side * .12 * blow; P.stache += Math.sin(L.clock * 30) * .18 * blow;
      hand('l', -9, 9, 8, up); hand('r', 9, 9, 8, up); P.fingers = -.3 * up;
    } else if (key === 'fork' || key === 'jab') {               // the cane taps: once, twice, strike
      const tap = t < t0 ? Math.abs(Math.sin(clamp(t / t0, 0, 1) * Math.PI * 3)) : 0;
      hand('r', 7.5, 4 + tap * 4, 11, up); P.cane = [lerp(.22, .05, up), lerp(1, .9, up), lerp(.12, -.4, up)];
      P.lean += .06 * up; P.hp += .12 * up; P.jaw += .3 * snap; P.brow += .25 * up;
    } else if (key === 'sweep') {                               // both arms haul back to one side, then across
      const s = -(S.bx >= 0 ? 1 : -1), across = clamp((t - t0) / (2.3 * p), 0, 1);
      hand('r', lerp(11 * s + 2, -11 * s, across), 5, 9 + Math.sin(across * Math.PI) * 4, up);
      hand('l', lerp(11 * s - 3, -9 * s, across), 6, 7 + Math.sin(across * Math.PI) * 4, up);
      P.cane = [lerp(s, -s, across) * .9, .5, .4]; P.twist += lerp(s, -s, across) * .35 * up; P.hy += lerp(s, -s, across) * .3 * up; P.brow += .3 * up;
    } else if (key === 'rent') {                                // the belly drawer yawns and sucks it all in
      const open = ramp(t, 0, .5) * (1 - ramp(t, last.t - .12, last.t + .05));
      P.drawer = open + .06 * Math.sin(L.clock * 25) * open;
      hand('l', -8, 3, 9, open); hand('r', 8, 3, 9, open); P.hp += .3 * open; P.jaw += .2 * open; P.frown += .1 * open;
      P.squash -= .05 * ramp(t, last.t - .1, last.t) * (1 - ramp(t, last.t, last.t + .5));
    } else if (key === 'wall' || key === 'wallbeam') {          // cheeks out, arms wide, he breathes a whole wall of weather
      P.jaw += up * .6; P.squash += .06 * up; hand('l', -14, 12, 4, up); hand('r', 14, 12, 4, up);
      if (key === 'wallbeam') { P.flare = ramp(t, .2, 1) * back; P.mono = .25 * up; }
    } else if (key === 'beam') {                                // he polishes the moon and it looks back
      const s = S.ax >= 0 ? 1 : -1, sweep = clamp((t - 1.35 * p) / (2 * p), 0, 1), k = ramp(t, 0, .8) * back;
      P.flare = k; P.mono = .3 * k; P.hy += s * lerp(.32, -.32, sweep) * k; P.hr += s * lerp(.12, -.12, sweep) * k; P.hp += .1 * k;
      hand('l', 4.2, 12, 7, k * (t < 1.35 * p ? 1 : 0)); P.brow += .2 * k;
    } else if (key === 'fore') {                                // arms wide, then clap: one side, then the other
      const s = S.ax >= 0 ? 1 : -1, a = list[0], c = list[1];
      const spread = ramp(t, 0, 1.2) * back, hitA = ramp(t, a.t - .16, a.t + .02) * (1 - ramp(t, a.t + .35, a.t + .9)), hitB = ramp(t, c.t - .16, c.t + .02) * back;
      hand('l', -15, 11, 8, spread); hand('r', 15, 11, 8, spread); P.fingers = -.3;
      hand(s < 0 ? 'l' : 'r', s * 2, 6, 14, hitA); hand(s < 0 ? 'r' : 'l', -s * 2, 6, 14, hitB);
      P.jaw += .7 * spread; P.brow += .4 * spread; P.frown += .2; P.crackle = spread * (t < c.t ? 1 : 0);
    }
  }

  function windowPose(P) {                                     // soggy: everything hangs, and the watch drops
    const k = ramp(L.clock - L.winAt, 0, .45);
    P.droop = k;
    if (S.phase === 2) { P.l = [-9, 4, 1]; P.r = [9, 4, 1]; P.jaw += .5 * k; P.brow -= .25 * k; P.hat += .3 * k; P.hr += Math.sin(L.clock * 2) * .1; return; }
    P.head[1] -= 3.6 * k; P.head[2] += 2.4 * k; P.hp += .22 * k; P.hr += (.2 + Math.sin(L.clock * 2.3) * .08) * k; P.hat += .28 * k;
    P.brow -= .3 * k; P.frown -= .5 * k; P.jaw += .42 * k; P.lean += .08 * k; P.squash -= .03 * k; P.stache -= .25 * k;
    aimHand(P, 'l', -9.5, 1.2, 8, k); aimHand(P, 'r', 9.5, 1.2, 8, k); P.cane = [.9, .25, .3]; P.fingers = .7 * k;
  }

  function transitionPose(P, t) {
    if (S.phase === 2) {                                       // takes hold of his own roof and yanks
      const grab = ramp(t, 0, .7), yank = ramp(t, .9, 1.35), over = 1 - ramp(t, 1.4, 2.4);
      aimHand(P, 'l', -12, 1, 13, grab * over); aimHand(P, 'r', 12, 1, 13, grab * over);
      aimHand(P, 'l', -14, 19, 6, yank * over); aimHand(P, 'r', 14, 19, 6, yank * over);
      P.jaw += .9 * yank * over; P.brow += .4 * grab; P.frown += .35 * grab;
    } else if (S.phase === 3) {                                // one enormous breath in
      const k = ramp(t, .5, 1.6) * (1 - ramp(t, 2.8, 3.5));
      P.jaw += 1.1 * k; P.squash += .12 * k; P.hp -= .28 * k; P.stache += Math.sin(L.clock * 30) * .15 * k;
      aimHand(P, 'l', -11, 14, 4, k); aimHand(P, 'r', 11, 14, 4, k);
    } else {                                                   // overdrawn
      const k = ramp(t, .2, 2.4);
      P.droop = k * .7; P.head[1] -= 1.5 * k; P.hp += .2 * k; P.brow -= .35 * k; P.frown -= .6 * k; P.hat += .35 * k; P.jaw += .2 * k;
    }
  }
  function finisherPose(P) {
    P.droop = .7; P.head[1] -= 1.5; P.hp += .2; P.brow -= .35; P.frown -= .6; P.hat += .35; P.jaw += .12 + Math.abs(Math.sin(L.clock * 3)) * .08; P.hr += Math.sin(L.clock * 1.4) * .12;
    P.l = [-6, 5 + Math.sin(L.clock * 3) * .3, 9]; P.r = [11, 2, 6]; P.cane = [1, .15, .2];
  }
  function introPose(P, k) {                                    // a cloud bank behind the roof, which opens a monocle
    const wake = ramp(k, .38, .62), rise = ramp(k, .45, .85), roar = ramp(k, .72, .84) * (1 - ramp(k, .93, 1));
    P.pos = [0, lerp(-5.2, -2.4, rise), lerp(BZ + 4.5, BZ, rise)]; P.scale = [lerp(1.45, .92, rise), lerp(1.02, .92, rise), lerp(1.1, .92, rise)];
    P.head[1] = lerp(9.6, P.head[1], rise); P.hp = lerp(.34, P.hp, rise) - .25 * roar;
    for (const name of ['l', 'r']) { const s = name === 'l' ? -1 : 1, h = P[name]; h[0] = lerp(s * 5, h[0], ramp(k, .55, .85)); h[1] = lerp(-3, h[1], ramp(k, .55, .82)) + roar * 6; h[2] = lerp(-1, h[2], rise); }
    P.cane = [lerp(1, .22, rise), lerp(.1, 1, rise), .12];
    P.jaw += .9 * roar; P.brow += .35 * roar; P.frown += .2 * roar;
    P.mono = .45 * Math.sin(ramp(k, .3, .6) * Math.PI); P.flare = Math.max(0, Math.sin(ramp(k, .3, .55) * Math.PI));
    G.lid.scale.setScalar(Math.max(.001, 1 - ramp(k, .28, .4)));
    G.lid.position.x = 1.45 + ramp(k, .26, .42) * 2.5;
    return wake;
  }
  function deathPose(P, d) {
    const shake = ramp(d, .1, .5) * (1 - ramp(d, 2.6, 3)), swell = ramp(d, .4, 1.6), shrink = ramp(d, 1.7, 3);
    P.pos = [0, lerp(-2, 1, shrink), lerp(-16, -6, shrink)];
    const s = (1 + swell * .14) * (1 - shrink * .9);
    P.scale = [s * (1 + Math.sin(d * 24) * .05 * shake), s * (1 - Math.sin(d * 24) * .05 * shake), s];
    P.rz = shrink * shrink * 5; P.jaw = .4 + Math.abs(Math.sin(d * 9)) * .7 * shake; P.brow = -.2 + swell * .5; P.drawer = swell; P.droop = .3;
    P.head[0] += Math.sin(d * 31) * .4 * shake; P.hat = Math.sin(d * 17) * .2 * shake; P.hr = Math.sin(d * 13) * .2 * shake;
    P.l = [-13, 6 + Math.sin(d * 14) * 3, 6]; P.r = [13, 6 - Math.sin(d * 14) * 3, 6]; P.fingers = -.3; P.cane = [Math.sin(d * 8), Math.cos(d * 8), .2]; P.lean = -.1 * swell;
  }

  // two bones from shoulder to hand, elbow bowed out; the sleeves stretch as far as they must
  const vs = new THREE.Vector3(), vh = new THREE.Vector3();
  function solveArm(a, h) {
    vs.set(a.s * 7.4, 8.9, .2); vh.set(h[0], h[1], h[2]);
    const d = vs.distanceTo(vh), bow = clamp(7 - d * .35, 1.2, 4.4);
    a.elbow.position.copy(vs).lerp(vh, .5); a.elbow.position.x += a.s * bow * .75; a.elbow.position.y -= bow * .35; a.elbow.position.z += bow * .3;
    a.upper.position.copy(vs); va.copy(a.elbow.position).sub(vs); a.upper.scale.set(1, 1, va.length()); a.upper.quaternion.setFromUnitVectors(Z_AXIS, va.normalize());
    va.copy(vh).sub(a.elbow.position); const len = va.length();
    a.fore.position.copy(a.elbow.position); a.fore.quaternion.setFromUnitVectors(Z_AXIS, va.normalize()); a.fore.scale.set(1, 1, Math.max(.3, len - .9));
    a.hand.position.copy(vh); a.hand.quaternion.copy(a.fore.quaternion);
  }

  function applyPose(P, dt) {
    const k = G.snap ? 1 : 1 - Math.exp(-16 * dt), q = G.cur ??= structuredClone(P);
    for (const key in P) {
      if (Array.isArray(P[key])) for (let i = 0; i < P[key].length; i++) q[key][i] = G.snap ? P[key][i] : q[key][i] + (P[key][i] - q[key][i]) * k;
      else q[key] = G.snap ? P[key] : q[key] + (P[key] - q[key]) * k;
    }
    G.snap = false;
    const t = L.clock, boss = G.boss;
    boss.position.set(q.pos[0], q.pos[1] + (S.phase === 1 && !G.dead ? Math.sin(t * .8) * .2 : 0), q.pos[2]);
    boss.rotation.set(q.rx, 0, q.rz); boss.scale.set(q.scale[0] * (1 + q.squash * .5), q.scale[1] * (1 - q.squash), q.scale[2] * (1 + q.squash));
    G.torso.rotation.set(q.lean * .35, q.twist, 0);
    G.head.position.set(q.head[0] + q.twist * 3, q.head[1], q.head[2] + q.lean * 9);
    G.head.rotation.set(q.hp, q.hy + q.twist * .5, q.hr);
    G.head.scale.setScalar(1.04);
    G.jaw.rotation.x = clamp(q.jaw * .7, 0, .85); G.jaw.position.y = -1.75 - clamp(q.jaw, 0, 1.2) * .25;
    G.hat.rotation.set(-.06 - q.hp * .3, 0, q.hat);
    G.water.rotation.set(Math.sin(t * 2.3) * .05 - q.hat * .4, t * .2, Math.sin(t * 1.9) * .06 - q.hat * .6);
    G.crackle.visible = q.crackle > .2 && Math.sin(t * 38) > -.2; G.crackle.rotation.y = Math.floor(t * 14) * 1.3;
    const blink = Math.sin(t * .83) > .985 || (S.win > 0 && Math.sin(t * 2.6) > .5) ? .16 : 1;
    G.eyes.scale.y = blink * (1 - q.droop * .4) * (1 - Math.max(0, q.frown) * .3);
    const mad = S.phase >= 2 && S.phase < 4 && !S.win && !G.dead;
    G.irisMad.visible = mad; G.irisCalm.visible = !mad;
    const gazeX = S.win > 0 ? Math.sin(t * 6) * .16 : clamp((ctx.me.x - q.pos[0]) * .012, -.18, .18);
    for (const iris of [G.irisMad, G.irisCalm]) iris.position.set(gazeX, S.win > 0 ? Math.cos(t * 6) * .12 : -.08, 0);
    G.brows.forEach((m, i) => { const s = i ? 1 : -1; m.position.y = 1.85 + q.brow * 1.1 + (i && q.mono > .15 ? .5 : 0); m.rotation.z = s * q.frown * .7; });
    G.stache.position.y = -1.02 + q.stache * .9; G.stache.rotation.z = q.stache * .25;
    G.monocle.scale.setScalar(1 + q.mono); G.monocle.rotation.z = q.droop * -.35; G.monocle.position.y = .75 - q.droop * .7;
    G.lens.material.opacity = .14 + q.flare * .45 + Math.sin(t * 1.7) * .03;
    G.flare.visible = q.flare > .05; G.flare.material.opacity = q.flare * (.3 + Math.sin(t * 24) * .08); G.flare.scale.setScalar(1.3 + q.flare * (G.intro ? 2.4 : 1.6));
    G.drawer.position.set(0, 2.6 - q.droop * .2, 5.1 + q.drawer * 2.6);
    solveArm(G.arms[0], q.l); solveArm(G.arms[1], q.r);
    G.arms.forEach(a => a.fingers.rotation.x = a.s > 0 && !G.dead ? .75 : q.fingers);
    G.cane.position.copy(G.arms[1].hand.position); va.set(q.cane[0], q.cane[1], q.cane[2]).normalize(); G.cane.quaternion.setFromUnitVectors(Y_AXIS, va);
    // rain turns him a sodden blue
    G.wet += ((S.win > 0 && !G.dead ? 1 : 0) - G.wet) * Math.min(1, dt * 4);
    // on the kites he sits back in the murk, so the goblins and the dangers in front of him stand out
    G.shade += ((mode() === 'kite' ? 1 : 0) - G.shade) * Math.min(1, dt * 3);
    const w = G.wet, dim = 1 - G.shade * .28; G.lit.color.setRGB((1 - w * .34) * dim, (1 - w * .2) * dim, (1 + w * .08) * dim);
    G.lamp.color.setScalar(1 - G.shade * .2);
    // the watch swings on its chain; in a window it lands where it can be bonked
    boss.updateMatrixWorld(true);
    const tg = L.weak, drop = tg ? ramp(t - L.winAt, 0, .4) : 0;
    let wx = -3.6 + Math.sin(t * 1.9) * .4, wy = 3.4 + Math.cos(t * 3.8) * .12, wz = 6.2, scale = 1, rx = 0, rz = Math.sin(t * 1.9) * .16;
    if (drop > 0) {
      const p = local(tg.x, tg.y + (S.phase === 2 ? -1.1 : .45), tg.z);
      wx = lerp(wx, p.x, drop); wy = lerp(wy, p.y, drop) + Math.sin(drop * Math.PI) * 5; wz = lerp(wz, p.z, drop);
      scale = lerp(1, (tg.r / 1.9) / boss.scale.x, drop);
    }
    G.watch.position.set(wx, wy, wz); G.watch.scale.setScalar(scale);
    if (drop > 0) { boss.getWorldQuaternion(G.quat).invert(); G.watch.quaternion.copy(G.quat).multiply(dummy.quaternion.setFromAxisAngle(va.set(1, 0, 0), -Math.PI / 2 * .86 * drop)); dummy.quaternion.identity(); }
    else G.watch.rotation.set(rx, 0, rz);
    G.handA.rotation.z = -t * (S.win > 0 ? 9 : .6); G.handB.rotation.z = -t * (S.win > 0 ? -13 : 2.4);
    for (let i = 0; i < 12; i++) {                             // chain from his buttonhole to the watch
      const u = (i + .5) / 12;
      place(G.chain, i, lerp(.4, wx, u), lerp(5.4, wy + 2 * scale, u) - Math.sin(u * Math.PI) * 1.4 * (1 - drop * .8), lerp(5.6, wz, u), i % 2 ? .46 : .2, .34, i % 2 ? .2 : .46, 0, Math.atan2(wx - .4, 5.4 - wy) * .5);
    }
    G.chain.instanceMatrix.needsUpdate = true;
  }

  /* ---------- what can be hit ---------- */
  function weakSpot() {
    if (G.dead || G.intro || S.trans) return null;
    if (S.phase === 4) return S.pick ? { x: SPOTS[S.pick].x, y: 0, z: SPOTS[S.pick].z + .2, r: 2.2 } : null;
    if (!(S.win > 0)) return null;
    if (S.phase === 2) return { x: S.gx, y: FALL_Y, z: S.gz, r: 2.8 };
    return { x: 0, y: 0, z: S.phase === 3 ? CZ - 1 : -2.6, r: 2.9 };
  }
  function setWeak(b, dt) {
    const tg = b.target, open = b.dead ? null : weakSpot();
    L.weak = open;
    if (!open) {
      tg.visible = false; tg.x = 0; tg.y = -60; tg.z = BZ; tg.r = .1; G.mark.visible = false; L.weakOn = false;
      flashWatch(false); return;
    }
    // while the goblins are still dropping in, the marker waits for them
    tg.visible = true; tg.x = open.x; tg.y = open.y; tg.z = open.z; tg.r = open.r; tg.height = 3;
    if (!L.weakOn) {
      L.weakOn = true; tone(880, 1320, .12, 'triangle', .12); tone(1175, 1760, .14, 'triangle', .12, .1);
      ctx.floatText(open.x, open.y + 3.6, open.z, S.phase === 4 ? 'ONE LAST BONK' : 'SOGGY! BONK!', GOLD);
    }
    G.mark.visible = true; G.mark.position.set(open.x, open.y, open.z);
    if (tg.flashT > L.flashSeen + .02) L.flashEnd = L.clock + .09;
    L.flashSeen = tg.flashT;
    const hurting = L.clock < L.flashEnd;
    G.markArrow.position.y = 4 + Math.abs(Math.sin(L.clock * 5)) * .7; G.markArrow.rotation.y = Math.sin(L.clock * 2) * .5; G.markArrow.scale.setScalar(hurting ? 1.3 : .95);
    G.markRing.scale.setScalar(open.r * (hurting ? 1.16 : 1 + Math.sin(L.clock * 7) * .06));
    G.markFill.scale.setScalar(open.r * (S.phase < 4 ? clamp(S.win / 6, .2, 1) : 1));
    if (Math.random() < dt * 16) { const a = rand(0, TAU); ctx.emit(open.x + Math.sin(a) * open.r, open.y + .2, open.z + Math.cos(a) * open.r, [GOLD, '#fff6c8', RAIN], { n: 1, speed: .1, up: 3, g: -1, life: .7, size: .18 }); }
    flashWatch(hurting);
  }
  function flashWatch(on) {
    if (on === G.flashed) return;
    G.flashed = on;
    G.watch.traverse(o => { if (!o.isMesh) return; o.userData.base ??= o.material; o.material = on ? G.flashMat : o.userData.base; });
  }

  /* =====================================================================================================
     what every device notices by watching the numbers: lines, banners, sounds
     ===================================================================================================== */
  function talk(key, who, text, color) { if (!L.said[key]) { L.said[key] = 1; ctx.say?.(who, text, color); } }
  const baron = (key, text) => talk(key, 'Baron', text, '#b48aff'), nib = (key, text) => talk(key, 'Nib', text, '#7dff8a');

  function events() {
    if (G.dead || G.intro) return;
    if (S.phase !== L.phase) {
      L.phase = S.phase;
      const [title, sub] = [[], [], ['FREEFALL', 'He whipped the roof away'], ['KITE STRINGS', 'Grab a line from his hat'], ['THE BILL IS DUE', 'Stand on how to settle it']][S.phase] ?? [];
      if (title && S.trans > 1) { ctx.banner(title, sub, COLOR); tone(70, 200, 1.2, 'sawtooth', .2); ctx.shake(.8); }
      if (S.phase === 2) baron('p2', 'Consider the roof REPOSSESSED!');
      if (S.phase === 3) baron('p3', 'Deep breath. EVERYBODY IN.');
      if (S.phase === 4) baron('p4', 'Overdrawn. I am terribly, terribly overdrawn.');
    }
    if (S.trans && S.trans < 1.4 && L.told !== S.phase) {
      L.told = S.phase;
      if (S.phase === 2) nib('n2', 'No floor! Steer to stay over him. Roll to dive!');
      if (S.phase === 3) nib('n3', 'Swing left and right, push up to climb, Roll to leap!');
      if (S.phase === 4) nib('n4', 'Choose how this bill gets settled.');
    }
    const fork = S.charge > 0 && S.fork === 0 ? -9 : S.fork;
    if (fork !== L.fork) {
      const c = carrier();
      if (fork === 0 && L.fork === -9) { L.forkOut = L.clock; tone(600, 1500, .3, 'triangle', .12); ctx.callout('THE FORK IS OUT!'); if (S.phase === 1) nib('f0', 'His giant fork! Carry it to the brass grate!'); }
      if (fork > 0 && c) { ctx.floatText(c.x, c.y + 3.6, c.z, 'GOT THE FORK!', '#ffffff'); tone(900, 1700, .14, 'triangle', .14); if (S.phase === 1) nib('f1', 'He aims at whoever holds it. Plant it and get OUT!'); if (S.phase === 3) nib('f3', 'Take it to his watch chain, then Roll to let go!'); }
      if (fork === -1) { ctx.floatText(S.gx, (mode() === 'fall' ? FALL_Y : mode() === 'kite' ? S.gz : 0) + 3.6, mode() === 'kite' ? CZ : S.gz, 'PLANTED!', BOLT); tone(300, 1200, .5, 'square', .1); ctx.ring(S.gx, mode() === 'fall' ? FALL_Y : .1, mode() === 'kite' ? CZ : S.gz, BOLT, 3, .5); }
      L.fork = fork;
    }
    const open = S.win > 0;
    if (open !== L.open) {
      L.open = open;
      if (open) {                                              // his own bolt runs up the fork
        L.winAt = L.clock; L.windows++;
        const x = S.gx, y = mode() === 'kite' || S.phase === 3 ? S.gz : mode() === 'fall' ? FALL_Y + 1.5 : 1.5, z = S.phase === 3 ? CZ : S.gz;
        G.boss.updateMatrixWorld(true); va.set(0, 17, 4); G.head.localToWorld(va);
        const hx = va.x, hy = va.y, hz = va.z;
        zap(x, y, z, x + 5, y + 15, z - 4, .55); zap(hx, hy - 6, hz, x, y, z, .7); zap(hx, hy - 6, hz, x + rand(-3, 3), y + 8, z - 6, .4);
        ctx.flash('#fff6c8'); ctx.shake(1.1); tone(2000, 60, .7, 'square', .18); tone(55, 25, 1.2, 'sawtooth', .28);
        for (let k = 0; k < 4; k++) ctx.emit(hx + rand(-4, 4), hy - rand(2, 8), hz + rand(1, 4), ['#ffffff', BOLT, RAIN], { n: 40, speed: 11, up: 5, size: .36 });
        baron('w1', 'MY WAISTCOAT! That was dry clean only!');
        if (L.windows === 3) nib('w3', 'He is leaking! Keep him soggy!');
      } else if (!S.trans && S.phase < 4) { tone(90, 50, .8, 'sawtooth', .18); ctx.shake(.5); ctx.floatText(0, 9, -8, 'HARRUMPH!', '#ffffff'); }
    }
    if (S.pick && S.pick !== L.pick) { L.pick = S.pick; tone(523, 1046, .5, 'triangle', .14); ctx.callout(['', 'COUCH COINS!', 'FORGE THE STAMP!', 'EVICT HIM!'][S.pick]); }
    const key = KEYS[S.move], tag = S.move ? S.seq + ':' + S.move : '';
    if (tag !== L.moveTag) {                                   // one sound per tell
      L.moveTag = tag;
      if (key === 'clap') { tone(80, 160, .9, 'sawtooth', .12); tone(1200, 1800, .2, 'square', .05, .3); }
      if (key === 'gust') tone(120, 700, 1, 'sine', .14);
      if (key === 'fork' || key === 'jab') for (let i = 0; i < 3; i++) tone(1300, 900, .07, 'square', .09, i * .28);
      if (key === 'sweep') { tone(300, 1100, 1.2, 'triangle', .1); ctx.callout('ROLL THROUGH IT!'); }
      if (key === 'rent') { tone(700, 90, 1.6, 'sawtooth', .12); ctx.floatText(0, 6, -10, 'RENT!', '#ffd23d'); }
      if (key === 'wall' || key === 'wallbeam') { tone(50, 200, 1.6, 'sawtooth', .16); ctx.callout('OVER THE HOLE!'); }
      if (key === 'beam') tone(500, 2000, 1.3, 'sine', .14);
      if (key === 'fore') { ctx.callout('FORECLOSURE!'); tone(400, 400, .4, 'square', .14); tone(400, 400, .4, 'square', .14, .55); }
    }
  }

  /* ---------- the goodbye: everything he hoarded comes down at once ---------- */
  function deathScene(b, dt) {
    const d = G.deadT, pick = S.pick || 3, prev = L.lastDead; L.lastDead = d;
    const cross = at => prev < at && d >= at;
    hideTele(); G.fork.visible = G.grate.visible = G.beamDown.visible = G.trail.visible = G.chainLinks.visible = false;
    for (let k = 1; k <= 3; k++) G.spots[k].g.visible = false;
    if (cross(.02)) { ctx.banner(['', 'PAID IN FULL', 'STAMPED', 'EVICTED'][pick], 'Stand by for weather', BOLT); ctx.shake(.8); tone(300, 60, 1.2, 'sawtooth', .2); }
    if (pick === 2) {                                           // the forged stamp slams down on him
      G.stamp.visible = d > .4 && d < 3.2;
      const k = clamp((d - .4) / .45, 0, 1);
      G.stamp.position.set(0, lerp(34, 13, k * k) - ramp(d, 1.7, 3) * 11, -9 + ramp(d, 1.7, 3) * 3); G.stamp.rotation.set(1.25, 0, -.12); G.stamp.scale.setScalar((1.6 + (d > .85 && d < 1 ? .25 : 0)) * (1 - ramp(d, 2.5, 3.2)));
      if (cross(.85)) { ctx.shake(1.5); tone(80, 30, .6, 'square', .26); ctx.ring(0, .2, -8, '#ff5a7a', 14, .7); }
    }
    if (d > .5 && d < 3 && Math.random() < dt * 14) {
      const x = rand(-9, 9), y = rand(2, 14), z = -12 + rand(-2, 4);
      ctx.fx?.shock?.(x, y, z, pick === 3 ? RAIN : BOLT, rand(1.2, 2.6), .25);
      ctx.emit(x, y, z, pick === 1 ? ['#ffd23d', '#fff0a0'] : pick === 2 ? [PAPER, '#ff7a8a'] : [RAIN, '#c8f0ff'], { n: 16, speed: 10, up: 5, size: .36 });
      ctx.shake(.35);
    }
    if (cross(3)) {
      ctx.flash('#ffffff'); ctx.shake(1.4); tone(60, 22, 1.8, 'sawtooth', .3); tone(523, 1046, .7, 'triangle', .14, .2); tone(659, 1318, .7, 'triangle', .12, .35);
      ctx.fx?.pillar?.(0, -4, -6, '#c8f0ff', 3.4, 46, 1.3);
      for (let k = 0; k < 5; k++) ctx.ring(0, .2 + k * .2, -5, ['#ffffff', RAIN, BRASS][k % 3], 6 + k * 4, .5 + k * .15);
    }
    // the hoard bursts out: coins, papers or barrel water
    G.confetti.visible = d > 3 && d < 5.2;
    if (G.confetti.visible) {
      const u = d - 3, colors = pick === 1 ? ['#ffd23d', '#fff0a0', '#e8a21f'] : pick === 2 ? [PAPER, '#ffffff', '#ff7a8a'] : [RAIN, '#c8f0ff', '#3a8ae8'];
      G.confettiAt.forEach(([a, v, up, spin], k) => {
        const y = Math.max(.2, 4 + up * u - 13 * u * u);
        place(G.confetti, k, Math.sin(a) * v * u * .9, y, -6 + Math.cos(a) * v * u * .7, .45, pick === 2 ? .08 : .45, pick === 1 ? .14 : .45, spin + u * 6, spin + u * 4);
        G.confetti.setColorAt(k, tint.set(colors[k % 3]));
      });
      G.confetti.instanceMatrix.needsUpdate = true; G.confetti.instanceColor.needsUpdate = true;
    }
    G.boss.visible = d < 3;
    G.tiny.visible = d >= 3;
    if (G.tiny.visible) {
      const fall = clamp((d - 3) / .7, 0, 1), bounce = d > 3.7 && d < 4.2 ? Math.sin((d - 3.7) / .5 * Math.PI) * .7 : 0;
      G.tiny.position.set(0, (1 - fall * fall) * 8 + bounce, -1.5); G.tiny.scale.set(1.35, 1.35 * (d > 3.68 && d < 3.82 ? .72 : 1), 1.35);
      G.tiny.rotation.set(0, Math.sin(d * 3) * .12 * (1 - ramp(d, 4, 5)), (1 - fall) * 6);
      if (Math.random() < dt * 40) ctx.emit(rand(-12, 12), rand(8, 12), rand(-8, 9), [RAIN, '#c8f0ff'], { n: 2, speed: .2, up: -6, g: 14, life: .8, size: .15 });
    }
    if (cross(3.7)) { tone(500, 900, .12, 'square', .12); ctx.floatText(0, 3.4, -1.5, 'plop.', '#ffffff'); }
    if (cross(4.2)) talk('out', 'Baron', 'I shall bring rain. Itemised.', '#b48aff');
  }

  /* =====================================================================================================
     the framework hooks
     ===================================================================================================== */
  const freshL = () => ({ clock: 0, wasHost: false, said: {}, dead: false, lastDead: 0, weakOn: false, weak: null, flashSeen: 0, flashEnd: 0, tick: {}, deck: [], cool: .8, sent: -1, prevT: 0, lost: 0, alive: {}, dwell: 0, passCool: 0, jabbed: 0, choose: 0, chosen: 0, owed: false, dangerUntil: 0, px: null, pz: 0, wasDodge: false, wasDown: false, mode: 'flat', pend: null, rise: 0, from: null, air: 0, shove: { x: 0, z: 0, t: 0 }, gx: null, gz: 0, phase: 1, told: 1, fork: -9, forkOut: -9, open: false, winAt: 0, windows: 0, pick: 0, moveTag: '', introCue: 0, flashIn: 2, flashAt: -9 });

  function start(b) {
    dispose();
    const stage = [ctx.stage, ctx.scene].find(o => o?.isScene) ?? ctx.scene ?? ctx.stage;
    G = { stage, root: new THREE.Group(), own: [], geos: [], flats: new Map(), boxes: 0, snap: true, cur: null, flashed: false, dead: false, deadT: 0, intro: true, wet: 0, shade: 0, quat: new THREE.Quaternion() };
    G.geo = { box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CircleGeometry(1, 40), wide: new THREE.CircleGeometry(1, 56), hoop: new THREE.RingGeometry(.87, 1, 40), tube: new THREE.CylinderGeometry(.5, 1, 1, 14, 1, true) };
    stage.add(G.root);
    Object.assign(S, { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 4, bx: 3, bz: 5, win: 0, allow: 0, open: 0, seed: 1 + (Math.random() * 9999 | 0), pt: 0, fork: 0, gx: 0, gz: -3.2, pick: 0, charge: 1 });
    Object.keys(L).forEach(k => delete L[k]); Object.assign(L, freshL(), { wasHost: ctx.isHost() });
    buildRoof(); buildSky(); buildBaron(); buildFork(); buildMark(); buildTele(); buildZaps(); buildSpots(); buildTiny();
    G.root.traverse(o => { if (o.isMesh && !o.castShadow) o.userData.noShadow = true; });         // keeps the draw calls down
    b.x = 0; b.y = 0; b.z = BZ; b.invuln = 0;
    Object.assign(b.target, { visible: false, x: 0, y: -60, z: BZ, r: .1 });
    // long sight lines: he is a long way tall and the sky is bigger still
    if (stage.fog) { G.fog = [stage.fog.near, stage.fog.far, stage.fog.color.getHex()]; stage.fog.near = 60; stage.fog.far = 150; }
    if (stage.background?.isColor) G.bg = stage.background.getHex();
    G.before = stage.onBeforeRender;
    const before = G.before;
    stage.onBeforeRender = (renderer, s, camera, target) => { before?.call(stage, renderer, s, camera, target); if (!camera.isPerspectiveCamera) return; L.wide = camera.aspect > 1.7; L.tall = camera.aspect < 1; if (camera.far < 180) { camera.far = 180; camera.updateProjectionMatrix(); } };
    frame(b, 0, false);
  }

  function frame(b, dt, isHost) {
    if (!G) return;
    L.clock += dt;
    if (isHost && !L.wasHost) { L.cool = 1; L.deck = []; L.dwell = 0; L.sent = S.t; L.prevT = S.t; L.alive = {}; }         // taking over: never send old marks again
    L.wasHost = isHost;
    const dead = b.dead > 0, intro = !dead && b.intro > 0;
    G.intro = intro;
    if (dead) {
      if (!G.dead) { G.dead = true; L.deadAt = b.dead; S.move = 0; S.trans = 0; S.win = 0; L.lastDead = 0; flashWatch(false); }
      G.deadT = b.dead; b.invuln = 0;
    } else if (!intro) {
      const prev = S.t;
      if (S.trans) {
        S.trans = Math.max(0, S.trans - dt); b.invuln = S.trans || 0;
        if (isHost) soups();
      } else {
        b.invuln = S.phase === 4 ? (S.pick ? 0 : .2) : 0;
        S.pt += dt;
        if (!isHost && S.win > 0) S.win = Math.max(.01, S.win - dt);
        if (S.move) {
          S.t += dt * pace();
          if (S.t >= lastTime() + .15) {
            const zapped = S.fork === -1 && (KEYS[S.move] === 'zap' || KEYS[S.move] === 'clap');
            S.move = 0; S.t = 0;
            if (isHost) { L.cool = REST[idx()] + (L.lost >= 2 ? .2 : 0); if (S.charge > 0 && !S.win) S.charge--; if (zapped && !(S.win > 0)) L.cool = .1; }
          }
        }
        // the bolt finds the fork
        if (isHost && S.move && S.fork === -1 && !(S.win > 0)) {
          const key = KEYS[S.move], when = key === 'zap' ? .55 : key === 'clap' ? at('H') : 0;
          if (when && S.t >= when && (key === 'zap' || Math.hypot(S.ax - S.gx, S.az - S.gz) < 2.6)) {
            judge(dt, prev); openWindow();
          }
        }
        if (isHost) hostTurn(b, dt);
      }
    }
    if (!dead) {
      events();
      steer(dt || .001);
      if (!intro) judge(dt, L.prevT);
      L.prevT = S.move ? S.t : 0;
    }
    // the pose: idle, then whatever the move, the window, the phase, the entrance or the end adds
    const P = home();
    if (dead) deathPose(P, b.dead);
    else {
      placeFor(P); idlePose(P, b);
      if (intro) {
        const k = clamp((3.4 - b.intro) / 3.4, 0, 1);
        introPose(P, k); G.snap = true;
        if (L.introCue < 1 && k >= .3) { L.introCue = 1; tone(1800, 2400, .25, 'sine', .12); ctx.shake(.2); }
        if (L.introCue < 2 && k >= .55) { L.introCue = 2; ctx.banner(NAME, TITLE, COLOR); tone(45, 95, 1.8, 'sawtooth', .24); ctx.shake(.6); baron('in1', 'No rain, no soup. SOMEBODY must keep a reserve.'); }
        if (L.introCue < 3 && k >= .8) { L.introCue = 3; ctx.shake(1); tone(130, 40, 1.4, 'sawtooth', .26); ctx.flash('#c8d8ff'); zap(-11, 0, -13, -3, 24, -18, .5); zap(11, 0, -13, 3, 24, -18, .5); nib('in2', 'You are keeping ALL of it.'); }
      } else {
        if (G.lid.scale.x > .002) G.lid.scale.setScalar(.001);
        if (S.phase === 4) finisherPose(P);
        if (S.trans) transitionPose(P, 3.6 - S.trans);
        else if (S.win > 0) windowPose(P);
        movePose(P);
      }
    }
    setWeak(b, dt);
    scenery(dt, b);
    applyPose(P, dt);
    if (!dead) { drawGrate(dt); drawFork(dt); drawSpots(); drawTele(); drawHalos(); } else { for (const h of G.halos) h.visible = false; deathScene(b, dt); }
    for (const z of G.zaps) { if (z.t > 0) z.t -= dt; z.g.visible = z.t > 0 && (z.t > .2 || Math.sin(z.t * 90) > 0); }
    // the see-hole follows this device's goblin while it walks under him
    const me = ctx.me, big = me.formT > 0 || me.giant > 0;
    hero.value.set(me.x, me.y + (big ? 1.2 : .75), me.z, intro || dead || me.dead > 0 ? 0 : big ? 2.6 : 1.7);
  }

  const state = () => [S.phase, r2(S.trans), S.move, r2(S.t), S.seq, S.ax, S.az, S.bx, S.bz, r2(S.win), Math.round(S.allow * 1000) / 1000, r2(S.open), S.seed, r1(S.pt), S.fork, S.gx, S.gz, S.pick, S.charge];
  function apply(b, n) {
    if (!G || !Array.isArray(n) || n.length < 19 || !n.every(Number.isFinite)) return;
    const [phase, trans, move, t, seq, ax, az, bx, bz, win, allow, open, seed, pt, fork, gx, gz, pick, charge] = n;
    const ph = clamp(phase | 0, 1, 4);
    if (ph !== S.phase) { S.phase = ph; S.trans = clamp(trans, 0, 3.6); S.pt = pt; }
    else if (Math.abs(trans - S.trans) > .3 || (!trans && S.trans < .3)) S.trans = clamp(trans, 0, 3.6);
    if (seq !== S.seq || move !== S.move) {
      if (!(move === 0 && S.move && seq === S.seq && S.t > lastTime() - .3)) { S.move = KEYS[move] ? move | 0 : 0; S.t = t; L.prevT = t < .5 ? 0 : t; }
    } else if (Math.abs(t - S.t) > .3) { S.t = t; L.prevT = t; }
    if (!(win > 0) || !(S.win > 0) || Math.abs(win - S.win) > .3) S.win = clamp(win, 0, 20);
    if (Math.abs(pt - S.pt) > .3) S.pt = pt;
    Object.assign(S, { seq: seq | 0, ax, az, bx, bz, allow: clamp(allow, 0, 1), open: clamp(open, 0, 1), seed: seed | 0, fork: clamp(fork | 0, -1, 8), gx, gz, pick: clamp(pick | 0, 0, 3), charge: clamp(charge | 0, 0, 9) });
  }

  function dispose() {
    if (!G) return;
    const stage = G.stage;
    flashWatch(false);
    plate(true);
    stage.remove(G.root);
    G.root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); });
    G.geos.forEach(g => g.dispose());
    Object.values(G.geo).forEach(g => g.dispose());
    G.own.forEach(m => m.dispose());
    if (G.fog && stage.fog) { [stage.fog.near, stage.fog.far] = G.fog; stage.fog.color.setHex(G.fog[2]); }
    if (G.bg !== undefined && stage.background?.isColor) stage.background.setHex(G.bg);
    stage.onBeforeRender = G.before ?? (() => {});
    hero.value.set(0, 0, 0, 0);
    if (L.air) { ctx.me.y = 0; ctx.me.vy = 0; L.air = 0; }     // never leave a goblin hanging in the sky
    G = null;
  }

  // for tests and bots: would a goblin at (x, z), or at height y on the kites, be hit `ahead` seconds from now?
  function danger(x, z, ahead = 0, y) {
    if (!G || S.trans || G.dead || S.phase > 3) return false;
    const kite = mode() === 'kite', v = kite ? (y ?? ctx.me.y) + .7 : z, p = pace();
    if (S.move) for (const sh of shapes()) if (hits(sh, x, v, S.t + ahead * p, .12 * p)) return true;
    const h = mode() === 'flat' ? null : hail(S.pt + ahead);
    return !!hailHits(h, x, v);
  }

  function hud() {
    if (!G || G.dead) return '';
    if (S.phase === 4) return S.pick ? 'ONE LAST BONK' : 'STAND ON HOW TO SETTLE IT';
    if (S.trans) return S.phase === 2 ? 'HOLD ON TO YOUR HAT' : S.phase === 3 ? 'GRAB A KITE LINE' : 'HE IS SPENT';
    if (S.win > 0) return 'BONK THE WATCH!';
    const m = mode();
    if (S.fork === -1) return m === 'kite' ? 'HERE COMES HIS BOLT!' : 'GET OFF THE GRATE!';
    if (S.fork > 0) {
      if (!iCarry()) return 'COVER THE FORK CARRIER';
      const near = Math.hypot(ctx.me.x - S.gx, (m === 'kite' ? ctx.me.y + .7 : ctx.me.z) - S.gz) < 2.1;
      if (near) return 'ROLL TO PLANT IT!';
      return m === 'kite' ? 'SWING TO THE CHAIN, THEN ROLL' : m === 'fall' ? 'STEER IT ONTO HIS BELLY' : 'PLANT IT ON THE BRASS GRATE';
    }
    if (S.charge <= 0) return 'GRAB THE GIANT FORK';
    return m === 'fall' ? 'STAY IN THE CLEAR, FORK SOON' : m === 'kite' ? 'SWING CLEAR, FORK SOON' : 'DODGE! HIS FORK SLIPS SOON';
  }

  riders();

  return {
    id: 'baron', gate: 'baron', setPiece: true,
    name: NAME, title: TITLE, color: COLOR, hp: 2800, radius: 3, speed: 0, height: 20, final: false, moves: [], deathTime: DEATH,
    outcomes: ['pay', 'forge', 'evict'],
    make: () => ({ root: new THREE.Group(), world: true, pose() {} }),
    custom: {
      layout(N) {
        const at_ = i => (i - (N - 1) / 2) * 1.5, cell = v => Math.floor(v / 1.5 + (N - 1) / 2 + .5);
        return { open: (i, j) => Math.hypot(at_(i), at_(j) - CZ) <= RAD, start: [cell(0), cell(12)], boss: [cell(0), cell(BZ)] };
      },
      theme: { sky: NIGHT, brick: [74, 72, 116], floor: [86, 94, 138], flame: ['#5ac8ff', '#e8f8ff'], light: [.66, .74, 1], base: [.66, .66, .86], air: ['#5ac8ff', '#c8d8ff', '#fff27a'], pattern: 'tiles', wallH: 0, noTorch: true, noOuter: true, leaf: true },
      // a stormy waltz, in threes
      song: { bpm: 156, wave: 'square', lead: [0, null, 3, 7, null, 3, 8, null, 7, 5, null, 3, 2, null, 5, 8, null, 5, 11, null, 8, 7, null, null], bass: [-12, -5, -5, -14, -7, -7, -16, -9, -9, -17, -10, -10] },
      start,
      update: (b, dt, isHost) => frame(b, dt, isHost),
      state, apply, dispose, damageIn, danger, hud,
      outcome: () => SPOTS[S.pick]?.id ?? 'evict',
      info: () => ({ phase: S.phase, move: KEYS[S.move] ?? null, win: S.win, open: S.open, step: L.windows ?? 0, t: S.t, fork: S.fork, grate: [S.gx, S.gz], home: G ? forkHome() : [0, 0], charge: S.charge, pick: S.pick, mode: G ? mode() : 'flat', trans: S.trans, boxes: G?.boxes ?? 0 }),
      camera(b) {
        const m = mode(), tall = L.tall ? 7 : 0, wide = L.wide ? 1 : 0;
        if (m === 'fall') return { dist: 17 + tall + wide, pitch: 1.45, lift: 0, yaw: 0, track: 0 };
        if (m === 'kite') return { dist: 15.5 + tall * .8 + wide, pitch: .12, lift: L.tall ? 3 : 2.6, yaw: 0, track: 0 };
        if (S.win > 0 || S.phase === 4) return { dist: 16 + tall + wide * 1.5, pitch: .5, lift: 3, yaw: 0, track: 0 };
        return { dist: 16 + tall + wide * 2, pitch: .44, lift: 4.1, yaw: 0, track: 0 };
      },
      // the entrance and the goodbye have their own camera; returns false the rest of the time
      shot(b, camera) {
        const tall = camera.aspect < 1 ? 1.45 : 1;
        if (b.dead > 0) {
          const k = ramp(b.dead, 0, 1), end = ramp(b.dead, 3, 4.3);
          camera.position.set(lerp(Math.sin(b.dead * .5) * 6, 0, end), lerp(lerp(9, 12, k), 4.4, end), lerp(lerp(19, 24 * tall, k), 9 + 2 * (tall - 1), end));
          camera.lookAt(0, lerp(lerp(8, 9, k), 1.6, end), lerp(-14, -2.5, end));
          return true;
        }
        if (b.intro > .5) {
          const k = clamp((3.4 - b.intro) / 2.9, 0, 1), e = ease(ramp(k, 0, .85));
          // low behind the rail, staring at the odd cloud, then drawing back and up as all of him stands
          camera.position.set(lerp(-7, 0, e), lerp(5, 6.5, e), lerp(16, 32 + 6 * (tall - 1), e));
          camera.lookAt(lerp(1, 0, e), lerp(9, 7.5, e), -18);
          return true;
        }
        return false;
      }
    }
  };
}
