// The last fight. Old Bottomless woke up hungry, pulled a chair up to the world and brought his own spoon.
// Five courses on his dinner plate, and between them four set pieces that take the fight somewhere else:
// DOWN THE HATCH (inside him), THE TABLECLOTH (spinning), HE SERVES THE TABLE (saucers) and BOTTOMS UP (tipped plate).
// Every pose and danger comes from a few numbers (state()), so guests draw exactly what the host plays.
// The camera must use custom.camera(b) during the fight and custom.shot(b, camera) for entrance and death.
// Optional ctx extras, all safe to leave out: status(key, {dur}), allies() -> saga.allies().
// Optional call for the integrator: custom.damageIn(b, dmg) -> dmg, on the host, before the boss loses hp.

export function createFinale(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS;
  const CZ = 1.5, RAD = 13.5, BZ = -21, TAU = Math.PI * 2, TR = [0, 0, 4, 5], DEATH = 5.4;
  // hp where each set piece begins; pace of each course; most one golden-arrow window may take; pause between moves
  const GATES = [1, .8, .6, .4, .2, 0], PACE = [1.05, 1.12, 1.18, 1.25, 1.34], CAP = .06, REST = [.6, .5, .35, .3, .15], SIDE = [0, 5.2, 4.6, 4, 3.2];
  const SKIN = '#3f9a8c', SKIN_D = '#27666a', SKIN_L = '#7cc6a8', GOLD = '#ffc83d', GOLD_D = '#b8801c', SILVER = '#cfd8ea', SILVER_D = '#8a94b4', BONE = '#fff0cc', CLOTH = '#f4ead4', RED = '#c8303c', DARK = '#1c0a20';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a, b) => a + Math.random() * (b - a), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const seeded = s => { s = (Math.abs(s * 9301 + 49297) | 0) % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
  const inside = (x, z, r) => { const dz = z - CZ, d = Math.hypot(x, dz); return d > r ? [x * r / d, CZ + dz * r / d] : [x, z]; };
  const stageOf = () => typeof ctx.scene?.add === 'function' ? ctx.scene : ctx.stage;

  let G = null;                                   // everything built for the fight
  const S = { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: 4, bz: 6, flip: 1, chapter: 0, act: 0, at: 0, seed: 1, step: 0, hits: 0, need: 1, end: 0, spent: 0 };
  const L = { fired: 0, sent: 0, cool: 1, deck: [], clock: 0, wasHost: false, said: {}, dead: 0, weakOn: false, wide: false };

  /* ---------- a way to see yourself: the goblins can walk right into his face ---------- */
  // he wears his own copies of the shared materials, with a clear hole round this device's goblin
  const hero = { value: new THREE.Vector4() };     // goblin's middle, hole radius (0 = no hole)
  function holed(mat) {
    kit.seeThrough(mat);                            // also provides vSeeAt, the world position
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer); shader.uniforms.finHero = hero;
      shader.fragmentShader = 'uniform vec4 finHero;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        if (finHero.w > 0.0) {
          vec3 to = (viewMatrix * vec4(finHero.xyz, 1.0)).xyz, at = (viewMatrix * vec4(vSeeAt, 1.0)).xyz;
          float len = length(to), along = dot(at, to) / len;
          if (along < len + 0.5) {
            float off = length(at - to / len * along) * len / max(along, 0.5);
            vec2 px = mod(floor(gl_FragCoord.xy), 4.0);
            float dither = mod(px.x * 2.0 + px.y * 3.0, 4.0) * 0.25 + mod(px.x + px.y * 2.0, 4.0) * 0.0625 + 0.03;
            if (1.0 - smoothstep(finHero.w * 0.7, finHero.w, off) > dither) discard;
          }
        }`);
    };
    mat.customProgramCacheKey = () => key() + '|hero';
    G.own.push(mat);
    return mat;
  }
  function clearCopy(base, Type) {
    const mat = new Type({ vertexColors: true, map: kit.atlas });
    mat.onBeforeCompile = base.onBeforeCompile; mat.customProgramCacheKey = base.customProgramCacheKey;
    return holed(mat);
  }
  function seeHim(parts) {
    const lit = clearCopy(M.body, THREE.MeshLambertMaterial), glow = clearCopy(M.glow, THREE.MeshBasicMaterial);
    const swap = new Map([[M.body, lit], [M.world, lit], [M.glow, glow], [M.worldGlow, glow]]);
    for (const p of parts) p.traverse(o => { const mat = o.isMesh && swap.get(o.material); if (!mat) return; if (mat === lit) o.castShadow = true; o.material = mat; });
    G.flashMat = holed(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  }

  /* ---------- little model helpers ---------- */
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  // a merged blocky model; `see` pieces dissolve when they come between the camera and the goblin
  function model(parent, build, { x = 0, y = 0, z = 0, see = false, dense = 1 } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l);
    b.mesh(g, see ? M.world : M.body); l.mesh(g, see ? M.worldGlow : M.glow);
    return g;
  }
  function soft(color, opacity, add = true) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    G.own.push(m); return m;
  }
  function mesh(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  const geos = () => ({ box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CircleGeometry(1, 48), hoop: new THREE.RingGeometry(.86, 1, 48), cone: new THREE.CylinderGeometry(.5, 1, 1, 16, 1, true) });
  const ball = (b, x, y, z, r, c, kind = 'plain') => { b.box(x, y, z, r * 2, r * 1.25, r * 1.25, c, kind); b.box(x, y, z, r * 1.25, r * 2, r * 1.25, c, kind); b.box(x, y, z, r * 1.25, r * 1.25, r * 2, c, kind); b.box(x, y, z, r * 1.66, r * 1.66, r * 1.66, c, kind); };

  /* ---------- tableware and food ---------- */
  const FOOD = [
    b => { ball(b, 0, 0, 0, .7, '#b0602c', 'fur'); b.box(.95, .1, 0, 1, .34, .34, BONE, 'bone'); ball(b, 1.5, .28, 0, .22, BONE); ball(b, 1.5, -.08, 0, .22, BONE); },
    b => { ball(b, 0, 0, 0, .75, '#7a3a24', 'stone'); b.box(.2, .7, .1, .5, .2, .4, '#c8502a'); },
    b => { for (let k = 0; k < 5; k++) b.box(0, k * .42 - .8, 0, .25 + k * .16, .46, .25 + k * .16, k % 2 ? '#ff8c22' : '#ff9d38'); for (let k = -1; k <= 1; k++) b.box(k * .25, 1.35, 0, .16, .7, .16, '#4ab04a', 'leaf', 0, 0, -k * .4); },
    b => { b.box(0, 0, 0, 1.5, .8, 1.1, '#ffd23d'); b.box(.5, .1, 0, .8, .55, 1.16, '#ffdf6a'); for (const [x, y] of [[-.4, .1], [.1, -.15], [.45, .15]]) b.box(x, y, .57, .24, .24, .08, '#c89018'); },
    b => { b.box(0, -.4, 0, 1.1, .7, 1.1, '#c8884a', 'wood'); b.box(0, .1, 0, 1.45, .45, 1.45, '#ff8ab8', 'snow'); b.box(0, .5, 0, .9, .4, .9, '#ffa8c8', 'snow'); ball(b, 0, .95, 0, .24, '#e0263f'); },
    b => { ball(b, 0, 0, 0, .45, '#6ac84a'); b.box(-.12, .14, .44, .14, .14, .04, '#e8ffd0'); }
  ];
  function forkModel(parent, len, see = false) {           // handle runs back from the origin, tines forward along +z
    return model(parent, (b, l) => {
      b.box(0, 0, len * .22, .62, .44, len * .66, SILVER, 'metal'); b.box(0, 0, -len * .12, .95, .62, len * .08, GOLD, 'metal'); b.box(0, 0, len * .56, 1.5, .4, len * .06, SILVER_D, 'metal'); b.box(0, 0, len * .62, 2.5, .42, len * .1, SILVER, 'metal');
      for (let k = 0; k < 4; k++) { const x = (k - 1.5) * .68; b.box(x, 0, len * .82, .34, .34, len * .32, SILVER, 'metal'); b.box(x, 0, len * .995, .18, .2, len * .05, '#ffffff', 'metal'); }
      l.box(0, .24, len * .2, .12, .04, len * .5, '#ffffff');
    }, { see });
  }
  function spoonModel(parent) {                             // the Very Big Spoon: bowl ahead along +z, soup on its underside
    return model(parent, (b, l) => {
      b.box(0, 0, 2.4, .85, .55, 9.6, SILVER, 'metal'); l.box(0, .3, 2.4, .14, .04, 8.4, '#ffffff'); ball(b, 0, 0, -2.7, .75, GOLD, 'metal'); l.box(0, 0, -3.5, .42, .42, .2, '#ff4d5a', 0, 0, .785);
      for (const z of [-.9, .9]) b.box(0, 0, z, 1.3, .9, .35, GOLD, 'metal');
      b.box(0, 0, 9.4, 3.8, .7, 5.4, SILVER, 'metal'); b.box(0, 0, 9.4, 5, .6, 4, SILVER, 'metal'); b.box(0, .35, 9.4, 3.2, .4, 3.8, SILVER_D, 'metal'); b.box(0, 0, 6.6, 2.2, .6, .8, SILVER_D, 'metal'); b.box(0, 0, 12.3, 2.4, .5, .5, SILVER, 'metal');
      l.box(0, -.4, 9.4, 3.4, .12, 3.6, '#ff8a1f'); l.box(0, -.44, 9.4, 4.2, .08, 2.4, '#ff8a1f'); for (const [x, z, s] of [[-.8, 8.6, .7], [.9, 10.2, .55], [.2, 9.2, .9]]) l.box(x, -.52, z, s, .1, s, '#ffd23d');
    }, { see: true });
  }

  /* ---------- the arena: his dinner plate on the table at the end of the world ---------- */
  function buildArena() {
    const root = G.root;
    // the plate: deep glazed porcelain with painted rings, clean in the middle and dark so the dangers glow
    const plate = G.plate = group(root, 0, 0, CZ);
    // painted as side-by-side bands, so nothing overlaps and flickers
    const bands = [1.1, 3.25, 3.5, 11.2, 11.4, 13.5, 13.75, 14.2, 16.1], paint = ['#2e335e', '#39406f', '#8a7444', '#2e335e', '#8a7444', '#343a6a', '#a8843c', '#e8ddc4', '#cfc4b4'];
    bands.forEach((r, k) => {
      const geo = k ? new THREE.RingGeometry(bands[k - 1], r, 72) : new THREE.CircleGeometry(r, 24);
      mesh(plate, geo, G.flatMat(paint[k]), 0, .02, 0).rotation.x = -Math.PI / 2;
    });
    // the painted plate is unlit, so a clear sheet on top catches the goblins' shadows
    const catcher = new THREE.ShadowMaterial({ opacity: .35, depthWrite: false }); G.own.push(catcher);
    const shade = mesh(plate, G.geo.disc, catcher, 0, .05, 0); shade.rotation.x = -Math.PI / 2; shade.scale.setScalar(14.2); shade.receiveShadow = true;
    model(plate, (b, l) => {
      for (let k = 0; k < 96; k++) {                            // the raised lip
        const a = k / 96 * TAU, s = Math.sin(a), c = Math.cos(a);
        b.box(s * 14.95, -.08, c * 14.95, 1.04, .44, 1.5, k % 2 ? '#efe6d2' : '#e6dcc6', 'plain', 0, a);
        b.box(s * 15.95, -.3, c * 15.95, 1.08, .5, .6, '#d8cbb0', 'plain', 0, a);
        b.box(s * 16.25, -.16, c * 16.25, 1.1, .24, .24, GOLD, 'metal', 0, a);
      }
      for (let k = 0; k < 24; k++) {                            // blue painted flowers and leaves on the lip
        const a = k / 24 * TAU, at = (r, da, w, d, col, turn = 0) => b.box(Math.sin(a + da) * r, .15, Math.cos(a + da) * r, w, .03, d, col, 'plain', 0, a + da + turn);
        at(15, 0, .7, .7, '#3558b8'); at(15, 0, .7, .7, '#3558b8', .785); at(15, 0, .26, .26, GOLD); for (const s of [-1, 1]) at(14.9, s * .055, .65, .22, '#5a82d8', s * .5); at(15, .131, .3, .3, '#3558b8', .785);
      }
      for (let k = 0; k < 40; k++) { const a = (k + .5) / 40 * TAU; b.box(Math.sin(a) * 12.45, .03, Math.cos(a) * 12.45, .95, .02, .16, '#6a7cc0', 'plain', 0, a); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; b.box(Math.sin(a) * 2.2, .04, Math.cos(a) * 2.2, .42, .02, .42, '#8a7444', 'plain', 0, a + .785); }
    }, { see: true });
    // the table, in slabs so it can all fall away later
    G.slabs = [];
    const R = seeded(5), TILE = 3.2;
    for (let cx = -3; cx <= 2; cx++) for (let cz = 0; cz < 4; cz++) {
      const x0 = cx * TILE * 3, z0 = -17 + cz * TILE * 4, w = TILE * 3, d = TILE * 4;
      const slab = model(root, (b) => {
        for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
          const gx = cx * 3 + i, gz = cz * 4 + j;
          b.box((i - 1) * TILE, 0, (j - 1.5) * TILE, TILE + .02, .5, TILE + .02, (gx + gz & 1) ? '#8c2234' : '#a83442', 'cloth');
        }
        if (!cz) for (let i = 0; i < 8; i++) { const x = -w / 2 + .6 + i * 1.2; b.box(x, -1.7 - (i % 2) * .25, -d / 2 - .15, 1.22, 3 + (i % 2) * .5, .4, i % 2 ? '#8c2234' : '#a83442', 'cloth'); b.box(x, -3.45 - (i % 2) * .5, -d / 2 - .15, .34, .55, .34, GOLD, 'cloth'); }
      }, { x: x0 + w / 2, y: -.85, z: z0 + d / 2, see: true, dense: .7 });
      G.slabs.push({ g: slab, x: slab.position.x, y: slab.position.y, z: slab.position.z, delay: R() * .9 + (3 - cz) * .12, spin: [R() - .5, R() - .5, R() - .5] });
    }
    const prop = (g, delay) => { G.slabs.push({ g, x: g.position.x, y: g.position.y, z: g.position.z, delay, spin: [R() - .5, (R() - .5) * .5, R() - .5] }); return g; };
    // cutlery laid either side of the plate, candles at the far corners, a goblet
    const bigFork = forkModel(root, 17, true); bigFork.position.set(-19.2, -.3, -5); prop(bigFork, .4);
    const knife = model(root, (b, l) => { b.box(0, 0, -4.5, 1.1, .6, 7, GOLD, 'metal'); b.box(0, 0, -.8, 1.5, .7, .7, GOLD_D, 'metal'); b.box(0, 0, 4.5, 1.7, .3, 10, SILVER, 'metal'); b.box(.2, 0, 10, 1.1, .28, 1.4, SILVER, 'metal'); b.box(-.7, .02, 5, .25, .32, 10, SILVER_D, 'metal'); l.box(.35, .18, 4.5, .12, .02, 8, '#ffffff'); }, { x: 19.2, y: -.3, z: 1, see: true });
    prop(knife, .5);
    G.flames = [];
    for (const s of [-1, 1]) {
      const c = model(root, (b) => {
        b.box(0, .2, 0, 4, .7, 4, GOLD_D, 'metal'); b.box(0, .8, 0, 2.6, .6, 2.6, GOLD, 'metal'); b.box(0, 5, 0, .8, 8.4, .8, GOLD, 'metal'); for (const y of [2.4, 5.4, 8.6]) b.box(0, y, 0, 1.5, .45, 1.5, GOLD_D, 'metal');
        b.box(0, 8, 0, 5.6, .45, .55, GOLD, 'metal');
        for (const [x, h] of [[-2.6, 0], [0, 1.6], [2.6, 0]]) { b.box(x, 8.6 + h, 0, 1.25, .4, 1.25, GOLD, 'metal'); b.box(x, 9.7 + h, 0, .7, 2, .7, CLOTH, 'cloth'); b.box(x + .34, 9.9 + h, .2, .2, 1, .2, CLOTH); b.box(x, 10.8 + h, 0, .12, .3, .12, '#2a1a10'); }
      }, { x: s * 19, y: -.6, z: -13.5, see: true });
      for (const [x, h] of [[-2.6, 0], [0, 1.6], [2.6, 0]]) {
        const f = group(c, x, 11.3 + h, 0);
        model(f, (b, l) => { l.box(0, 0, 0, .5, .75, .5, '#ff8a1f', 'plain', 0, .785); l.box(0, .5, 0, .28, .55, .28, '#ffc83d', 'plain', 0, .785); l.box(0, -.1, .1, .24, .36, .24, '#fff6c8'); });
        mesh(f, G.geo.hoop, G.haloMat, 0, .2, -.3).scale.setScalar(1.5);
        G.flames.push(f);
      }
      prop(c, s > 0 ? .8 : .65);
    }
    const goblet = model(root, (b, l) => { b.box(0, .2, 0, 3.6, .5, 3.6, GOLD, 'metal'); b.box(0, 2, 0, .8, 3.4, .8, GOLD, 'metal'); ball(b, 0, 2.2, 0, .7, GOLD_D, 'metal'); b.box(0, 4.2, 0, 2.6, .9, 2.6, GOLD, 'metal'); b.box(0, 5.8, 0, 3.8, 2.6, 3.8, GOLD, 'metal'); b.box(0, 7.2, 0, 4.2, .45, 4.2, GOLD_D, 'metal'); l.box(0, 7.46, 0, 3.4, .1, 3.4, '#8a1a5a'); l.box(0, 5.8, 1.93, .9, .9, .06, '#ff4d8a', 'plain', 0, 0, .785); }, { x: -21, y: -.6, z: 8, see: true });
    prop(goblet, .3);
    // the salt shaker: he picks it up to season the goblins
    G.shaker = model(root, (b, l) => {
      b.box(0, 1.5, 0, 2.6, 3, 2.6, '#dfeaff', 'snow'); b.box(0, 1.5, 0, 2.9, 2.6, 1.9, '#c8d8f8'); b.box(0, 1.5, 0, 1.9, 2.6, 2.9, '#c8d8f8'); b.box(0, 3.3, 0, 2.4, .5, 2.4, SILVER, 'metal'); b.box(0, 3.75, 0, 1.8, .5, 1.8, SILVER, 'metal'); for (const [x, z] of [[-.4, -.3], [.4, -.3], [0, .4]]) l.box(x, 4.02, z, .24, .06, .24, DARK);
      l.box(0, 1.6, 1.5, .26, 1.3, .05, '#3558b8'); l.box(0, 2.15, 1.5, 1, .26, .05, '#3558b8'); l.box(0, 1.05, 1.5, 1, .26, .05, '#3558b8'); l.box(0, 1.6, 1.5, 1, .26, .05, '#3558b8');
    }, { x: 17.6, y: -.6, z: -9.5, see: true });
    prop(G.shaker, .55);
    // his chair: a tall carved back that frames him against the sky
    const chair = model(root, (b, l) => {
      for (const s of [-1, 1]) { b.box(s * 12.5, 7, 0, 2.4, 30, 2.2, '#4a2418', 'wood'); for (const y of [4, 11, 18]) b.box(s * 12.5, y, 0, 2.9, .7, 2.7, GOLD_D, 'metal'); ball(b, s * 12.5, 23.3, 0, 1.6, GOLD, 'metal'); b.box(s * 12.5, 25.4, 0, .7, 1.6, .7, GOLD, 'metal'); }
      for (let x = -9; x <= 9; x += 4.5) b.box(x, 8, -.5, 1.5, 20, .7, '#5a2c1c', 'wood');
      b.box(0, 18.6, -.3, 23, 2.4, 1.4, '#4a2418', 'wood'); b.box(0, 20.6, -.3, 15, 1.8, 1.3, '#5a2c1c', 'wood'); b.box(0, 22.2, -.3, 8, 1.5, 1.2, '#4a2418', 'wood'); b.box(0, 17.2, .2, 23, .4, 1.2, GOLD_D, 'metal');
      l.box(0, 20.8, .5, 2, 2, .2, '#ff4d5a', 'plain', 0, 0, .785); l.box(0, 20.8, .65, .9, .9, .1, '#ffb0b8', 'plain', 0, 0, .785);
    }, { x: 0, y: 0, z: BZ - 6, dense: .5 });
    prop(chair, .2);
  }

  function buildSky() {
    const sky = group(G.root), R = seeded(11);
    // a fat moon, and stars that hang behind everything
    const moon = group(sky, -30, 25, -52);
    model(moon, (b, l) => { ball(l, 0, 0, 0, 5.4, '#ffe6b0'); for (const [x, y, s] of [[-2, 1.6, 1.7], [1.8, -1, 1.2], [.4, 2.6, .9], [-.8, -2.6, 1]]) l.box(x, y, 5.45, s, s, .2, '#eec880'); });
    G.haloMoon = soft('#ff9a5a', .16); mesh(moon, G.geo.disc, G.haloMoon, 0, 0, -1).scale.setScalar(9.5);
    const star = new THREE.InstancedMesh(G.geo.box, G.starMat, 220), d = new THREE.Object3D();
    for (let k = 0; k < 220; k++) {
      const a = (R() - .5) * 3.6, y = -12 + R() * R() * 62, far = 56 + R() * 12;
      d.position.set(Math.sin(a) * far, y, -Math.cos(a) * far + 2); d.scale.setScalar(.14 + R() * R() * .42); d.rotation.set(0, 0, .785); d.updateMatrix(); star.setMatrixAt(k, d.matrix);
    }
    star.frustumCulled = false; sky.add(star); G.stars = star;
    // far mountains of dirty dishes on the horizon
    model(sky, (b) => {
      for (const [x, n, r] of [[-44, 9, 7], [-31, 5, 5], [36, 11, 6], [50, 7, 8], [27, 4, 4]]) for (let k = 0; k < n; k++) { const y = -6 + k * 1.25, ox = Math.sin(k * 2.3 + x) * 1.3; b.box(x + ox, y, -52, r * 2, .55, r * 1.2, '#4a2c5a'); b.box(x + ox, y + .45, -52, r * 2.3, .35, r * 1.4, '#6a4478'); }
    }, { dense: .3 });
    // the stew at the bottom of everything, seen once the table goes
    const stew = G.stew = group(G.root, 0, -17, -6);
    G.swirls = [];
    [['#3a0c3a', 62], ['#7a1c3a', 46], ['#c0402a', 32], ['#ff7a1f', 19], ['#ffd23d', 8]].forEach(([c, r], k) => {
      const g = group(stew, 0, k * .12, 0), m = mesh(g, G.geo.disc, G.flatMat(c, false), 0, 0, 0); m.rotation.x = -Math.PI / 2; m.scale.setScalar(r);
      model(g, (b, l) => { const R2 = seeded(k + 3); for (let q = 0; q < 34; q++) { const a = q / 34 * TAU * 2.6 + k, rr = r * (.25 + .7 * q / 34), s = .8 + R2() * 1.8; l.box(Math.sin(a) * rr, .1, Math.cos(a) * rr, s * 1.8, .1, s * .6, ['#ff5a1f', '#ffb02e', '#c8404a', '#8a2a6a'][(q + k) % 4], 'plain', 0, a + 1.57); if (q % 9 === 0) ball(l, Math.sin(a + 2) * rr * .8, .3, Math.cos(a + 2) * rr * .8, .7, ['#6ac84a', '#ff8c22', '#ffd23d'][q % 3]); } });
      G.swirls.push(g);
    });
    stew.visible = false;
    G.funnel = [[13, -1.4, '#ff7a1f', '#ffd23d'], [19, -2.8, '#e8486a', '#ff8a1f'], [26, -4.6, '#8a3ac0', '#ff5ad8'], [34, -7, '#3a2a9a', '#7a5aff']].map(([r, y, c, d], k) => {
      const g = model(G.root, (b, l) => { for (let q = 0; q < 48; q++) { const a = q / 48 * TAU, w = 1 + (q % 6) * .34; l.box(Math.sin(a) * r, Math.sin(a * 3 + k) * .8, Math.cos(a) * r, r * .12, w * .7, w, q % 6 < 3 ? c : d, 'plain', 0, a); } }, { x: 0, y, z: BZ });
      g.visible = false; return g;
    });
    G.galaxy = model(G.root, (b, l) => {
      const R2 = seeded(23);
      for (let arm = 0; arm < 4; arm++) for (let q = 0; q < 46; q++) { const a = arm / 4 * TAU + q * .13, r = 4 + q * .62, s = 1.9 - q * .03; l.box(Math.cos(a) * r + (R2() - .5) * 2, Math.sin(a) * r + (R2() - .5) * 2, R2() * 1.5, s, s * .55, .3, ['#ff5ad8', '#b06bff', '#6a5aff', '#5ad8ff'][(arm + (q >> 4)) % 4], 'plain', 0, 0, a + 1.57); if (q % 5 === 0) l.box(Math.cos(a + .4) * r, Math.sin(a + .4) * r, 1, .5, .5, .3, '#ffffff', 'plain', 0, 0, .785); }
      for (const [w, c] of [[6.4, '#5a1a6a'], [4.4, '#c83aa0'], [2.4, '#ffc8f0']]) { l.box(0, 0, 0, w, w, .2, c); l.box(0, 0, 0, w, w, .2, c, 'plain', 0, 0, .785); }
    }, { x: 0, y: 13, z: BZ - 30 });
    G.galaxy.visible = false;
    // dinner in orbit, for the last course
    G.orbit = [];
    for (let k = 0; k < 14; k++) { const g = model(G.root, b => FOOD[k % 6](b), {}); g.scale.setScalar(1.5 + (k % 3) * .35); g.visible = false; G.orbit.push(g); }
  }

  /* ---------- Old Bottomless ---------- */
  function buildBoss() {
    const body = G.body = group(G.root, 0, 0, BZ);
    // belly, chest, humped shoulders, patched trousers that go all the way down
    model(body, (b, l) => {
      b.box(0, 1.6, 0, 12, 4.4, 7.2, SKIN, 'scale'); b.box(0, 1.4, .2, 10.4, 5.2, 7.8, SKIN, 'scale'); b.box(0, 1.6, 0, 13.2, 2.8, 5.6, SKIN, 'scale');
      b.box(0, 5.4, -.4, 14.2, 3.4, 6.2, SKIN, 'scale'); b.box(0, 6.9, -1, 11.6, 1.7, 5.2, SKIN_D, 'scale'); for (const s of [-1, 1]) { b.box(s * 3.6, 5.6, 2.8, 5.6, 2.6, 1, SKIN_L, 'scale', 0, 0, s * .08); ball(b, s * 7.4, 6.1, -.4, 2.2, SKIN, 'scale'); }
      for (let k = -3; k <= 3; k++) { const h = 2.8 - Math.abs(k) * .35; b.box(k * 1.9, 7.6 + h / 2 - Math.abs(k) * .12, -2.4, 1, h, 1, BONE, 'bone', -.35, 0, -k * .09); b.box(k * 1.9, 7.6 + h - Math.abs(k) * .12, -2.75, .6, .7, .6, BONE, 'bone', -.4, 0, -k * .09); }
      b.box(0, -.7, 0, 12.8, 1, 8, '#6a3a1c', 'wood'); b.box(0, -.7, 4.1, 3.4, 2.2, .5, GOLD, 'metal'); b.box(0, -.7, 4.4, 2.2, 1.2, .2, GOLD_D, 'metal'); l.box(0, -.7, 4.55, 1.2, .5, .06, '#ff4d5a');
      b.box(0, -3.2, -.2, 11.8, 4.4, 7, '#5a3a5a', 'cloth'); b.box(0, -6.8, -.4, 9, 3.4, 5.6, '#4a2e50', 'cloth'); b.box(0, -9.8, -.6, 6, 3, 4, '#3a2244', 'cloth'); b.box(0, -12.4, -.8, 3, 2.6, 2.4, '#2a1634', 'cloth');
      b.box(-3.4, -3, 3.4, 2.6, 2.4, .3, '#c8803a', 'cloth', 0, 0, .2); b.box(3, -4.2, 3.4, 2, 2, .3, '#3a78a8', 'cloth', 0, 0, -.3); for (const [x, y] of [[-4.6, -2], [-2.2, -1.9], [-4.4, -4.1], [-2, -4]]) b.box(x, y, 3.6, .25, .55, .15, DARK, 'plain', 0, 0, .7);
      for (const [x, y] of [[-5.6, 3], [5.4, 1], [-4.8, 0], [4.9, 4.6], [6.4, 6]]) { b.box(x, y, 3.3, .8, .8, .7, SKIN_D); b.box(x + .1, y + .1, 3.75, .36, .36, .2, SKIN_L); }
      for (const s of [-1, 1]) b.box(s * 4.9, 1.6, 3.6, 1.6, 4, .5, SKIN_D, 'scale', 0, 0, s * .12);
    }, { dense: .8 });
    // the napkin bib, tucked under his chin
    G.bib = model(body, (b, l) => {
      b.box(0, -.4, 0, 7.6, 2.8, .3, CLOTH, 'cloth'); b.box(0, -2.4, .05, 6, 1.4, .3, CLOTH, 'cloth'); b.box(0, -3.6, .1, 3.8, 1.1, .3, CLOTH, 'cloth'); b.box(0, -4.5, .15, 1.6, .8, .3, CLOTH, 'cloth');
      for (const x of [-3, -1.5, 1.5, 3]) b.box(x, -1.2, .12, .34, 4 - Math.abs(x) * .5, .12, RED, 'cloth'); for (const y of [.55, -1.9]) b.box(0, y, .14, 7.4, .3, .1, RED, 'cloth');
      b.box(-.8, -1, .22, 1.7, 1.1, .08, '#c8762a'); b.box(-.1, -1.7, .23, .7, 1.2, .08, '#c8762a'); b.box(1.9, -2.6, .22, .9, .8, .08, '#8a3a8a'); b.box(1.2, -.4, .22, .5, .5, .08, '#5a9a3a');
      for (const s of [-1, 1]) { b.box(s * 4.1, 1.2, -.3, 1.7, .7, .7, CLOTH, 'cloth', 0, 0, s * .6); b.box(s * 4.9, 2.1, -.5, 1.4, .6, .6, CLOTH, 'cloth', 0, 0, s * .9); }
    }, { x: 0, y: 5.6, z: 4.35 });
    G.veins = model(body, (b, l) => {
      const zig = (x, y, z, s) => { for (let k = 0; k < 6; k++) l.box(x + s * (k * .55 + (k % 2) * .25), y - k * .62, z, .24, .85, .1, k % 2 ? '#ff8a1f' : '#ffd23d', 'plain', 0, 0, s * (k % 2 ? 1 : .2)); };
      zig(-6.2, 6.6, 3, -.1); zig(6.2, 6.6, 3, .1); zig(-4.6, 3.6, 4.15, -.7); zig(4.6, 3.6, 4.15, .7); zig(-5.8, 2.4, 3.8, .2); zig(5.8, 2.4, 3.8, -.2);
    });
    G.veins.visible = false;
    // the second mouth in his belly, shut until the last course
    G.maw = model(body, (b, l) => {
      b.box(0, 0, 0, 8.4, 3.8, .4, '#2a0014'); l.box(0, -.1, .24, 5.6, 2.2, .06, '#a8202a'); l.box(0, -.2, .3, 3.6, 1.4, .06, '#ff7a1f'); l.box(0, -.2, .36, 1.6, .8, .06, '#ffd23d');
      for (let k = -4; k <= 4; k++) { const h = 1 + (k & 1) * .5; b.box(k * .92, 1.9 - h / 2, .5, .72, h, .55, BONE, 'bone'); b.box(k * .92, 1.9 - h - .2, .5, .36, .5, .4, BONE, 'bone'); b.box(k * .92 + .46, -1.9 + h * .4, .5, .7, h * .8, .55, BONE, 'bone'); }
      b.box(0, 2.15, .3, 9.2, .65, .9, '#8a3a5a'); b.box(0, -2.15, .3, 9.2, .65, .9, '#8a3a5a'); for (const s of [-1, 1]) b.box(s * 4.5, 0, .3, .65, 3.8, .9, '#8a3a5a');
    }, { x: 0, y: 1.5, z: 4.15 });
    G.maw.visible = false;
    // the neck stretches, so his face can come right down to the plate
    G.neck = model(G.root, b => { b.box(0, 0, .5, 4.2, 3.6, 1, SKIN, 'scale'); b.box(0, -.4, .5, 3, 3.6, 1.02, SKIN_D, 'scale'); }, { see: true });
    buildHead(); buildArms(); buildHeart();
  }

  function buildHead() {
    const head = G.head = group(G.root); head.rotation.order = 'YXZ';
    const skull = model(head, (b, l) => {
      b.box(0, 1.1, -.4, 6.8, 3.4, 5, SKIN, 'scale'); b.box(0, 3, -.6, 5.6, 1.2, 4.4, SKIN, 'scale'); b.box(0, 3.75, -.8, 3.8, .6, 3, SKIN_D, 'scale'); b.box(0, 1.2, -.6, 7.4, 2.4, 3.8, SKIN, 'scale');
      for (const s of [-1, 1]) {
        b.box(s * 2.95, -.2, .9, 1.7, 2.2, 3, SKIN, 'scale'); b.box(s * 3.35, -.3, 1.6, 1, 1.2, 1.6, '#c86a7a');
        b.box(s * 1.75, 2.35, 2.35, 3.1, .85, 1, SKIN_D, 'stone', 0, 0, s * .24); b.box(s * 3.2, 2.95, 2.2, 1, .5, .8, '#e8e0f0', 'fur', 0, 0, s * .5); b.box(s * 2.2, 2.85, 2.45, 2, .45, .7, '#e8e0f0', 'fur', 0, 0, s * .26);
        b.box(s * 1.65, 1.05, 2.12, 2.3, 1.7, .25, DARK);
        b.box(s * 4.5, 1.2, -.6, 2.8, 1.7, .6, SKIN, 'plain', 0, -s * .25, s * .3); b.box(s * 6.2, 1.95, -.85, 1.6, 1, .5, SKIN, 'plain', 0, -s * .25, s * .48); b.box(s * 7.25, 2.55, -.95, .9, .55, .4, SKIN_D, 'plain', 0, -s * .25, s * .6); b.box(s * 4.6, 1.15, -.22, 2, .9, .2, '#c86a7a', 'plain', 0, -s * .25, s * .3);
        b.box(s * 2.9, 1.3, -3, 1.6, 2.6, 1, '#e8e0f0', 'fur', 0, 0, s * .2);
      }
      for (const [x, y, w, h] of [[-5.55, .1, .24, 1.1], [-6.35, .1, .24, 1.1], [-5.95, -.45, 1.05, .24]]) b.box(x, y, -.6, w, h, .24, GOLD, 'metal');
      b.box(0, .25, 2.75, 1.7, 1.7, 1.6, SKIN_L); b.box(0, -.2, 3.45, 2.5, 1, .9, SKIN_L); b.box(0, 1.3, 2.4, 1.2, 1, .8, SKIN);
      for (const s of [-1, 1]) b.box(s * .62, -.45, 3.93, .55, .34, .08, DARK);
      b.box(.75, .5, 3.6, .34, .34, .3, SKIN_D);
      b.box(0, -.95, 2.25, 5.8, .65, 1.3, SKIN_D); b.box(0, -1.15, .4, 5, .2, 3.4, '#4a0a20'); b.box(0, -2.1, -1.2, 5.2, 2.4, .6, '#3a061a');
      l.box(0, -1.9, -.86, 3, 1.5, .1, '#e8581a'); l.box(0, -2, -.78, 1.4, .8, .1, '#ffc83d');
      for (let k = -4; k <= 4; k++) b.box(k * .6, -1.5 - (k & 1) * .1, 2.65, .46, .55 + (k & 1) * .25, .4, k === -1 ? GOLD : BONE, 'bone');
      for (let k = -2; k <= 2; k++) b.box(k * .5, 4.05 + (2 - Math.abs(k)) * .2, .9, .34, 1.1, .34, '#e8e0f0', 'fur', .5, 0, -k * .25);
    }, { see: true });
    G.skull = skull;
    // eyes with pupils that follow the goblins
    G.eyes = [-1, 1].map(s => {
      const eye = group(head, s * 1.65, 1.05, 2.32);
      const white = model(eye, (b, l) => { l.box(0, 0, 0, 1.9, 1.15, .18, '#ffe84d'); l.box(0, .66, -.02, 1.4, .2, .14, '#ffb02e'); l.box(0, -.66, -.02, 1.4, .2, .14, '#ffb02e'); });
      const red = model(eye, (b, l) => { l.box(0, 0, 0, 1.95, 1.2, .2, '#ff3a2a'); l.box(0, 0, .02, 1.3, 1.45, .18, '#ff5a2a'); });
      red.visible = false;
      const pupil = model(eye, (b, l) => { l.box(0, 0, .15, .34, 1.02, .1, DARK); l.box(.22, .28, .2, .2, .2, .06, '#ffffff'); });
      return { eye, white, red, pupil };
    });
    const jaw = G.jaw = group(head, 0, -1.05, -.9);
    model(jaw, (b, l) => {
      b.box(0, -1.35, 1.9, 6.2, 1.3, 4.6, SKIN, 'scale'); b.box(0, -2.1, 2.7, 4.6, .8, 3, SKIN_D, 'scale'); b.box(0, -.65, 4, 5.8, .5, .55, '#8a3a5a'); b.box(0, -.72, 1.8, 5.2, .16, 3.8, '#6a1028');
      for (let k = -3; k <= 3; k++) b.box(k * .55, -.25 + (k & 1) * .08, 3.95, .4, .5 + (k & 1) * .2, .38, BONE, 'bone');
      for (const s of [-1, 1]) { b.box(s * 2.45, .2, 3.85, .85, 1.9, .85, BONE, 'bone', 0, 0, -s * .12); b.box(s * 2.62, 1.45, 3.85, .5, .8, .5, BONE, 'bone', 0, 0, -s * .2); b.box(s * 2.4, -.55, 3.85, 1.15, .45, 1.1, GOLD, 'metal'); }
      for (let k = -2; k <= 2; k++) b.box(k * .7, -2.8 - (2 - Math.abs(k)) * .35, 2.9, .5, 1 + (2 - Math.abs(k)) * .5, .5, '#e8e0f0', 'fur', 0, 0, -k * .1);
    }, { see: true });
    G.tongue = group(jaw, 0, -.3, .6);
    model(G.tongue, (b) => { b.box(0, 0, .5, 3, .42, 1, '#e8527a', 'fur'); b.box(0, .03, .5, .4, .44, .96, '#b0305a'); b.box(0, -.02, 1.02, 2.2, .38, .12, '#ff7a9a', 'fur'); }, { see: true });
    // the crown of forks
    const crown = G.crown = group(head, 0, 3.9, -.7);
    model(crown, (b, l) => {
      for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; b.box(Math.sin(a) * 2.35, .35, Math.cos(a) * 1.9, 1.05, .85, .4, k % 2 ? GOLD : GOLD_D, 'metal', 0, a); }
      l.box(0, .4, 2.15, .9, .9, .16, '#ff3a5a', 'plain', 0, 0, .785); l.box(0, .4, 2.26, .34, .34, .06, '#ffb0c0', 'plain', 0, 0, .785); for (const s of [-1, 1]) l.box(s * 1.45, .4, 1.62, .45, .45, .12, '#5ad8ff', 'plain', 0, s * .7, .785);
    }, { see: true });
    G.prongs = [-2, -1, 0, 1, 2].map(k => {
      const g = group(crown, k * 1.3, .6, .9 - Math.abs(k) * .7);
      g.scale.setScalar(1.15);
      model(g, (b, l) => {
        const h = 2.9 - Math.abs(k) * .45;
        b.box(0, h * .3, 0, .42, h * .65, .34, GOLD, 'metal'); l.box(0, h * .68, 0, 1.2, .36, .36, '#ffd86a');
        for (const x of [-.48, -.16, .16, .48]) { l.box(x, h * .68 + .65, 0, .2, 1.1, .2, '#ffe9a0'); l.box(x, h * .68 + 1.28, 0, .16, .22, .16, '#ffffff'); }
      }, { see: true });
      g.rotation.z = -k * .2;
      return { g, k, x: g.position.x, y: g.position.y, z: g.position.z };
    });
  }

  function buildArms() {
    G.arms = [-1, 1].map(s => {
      const upper = model(G.root, b => { b.box(0, 0, .5, 2.7, 2.7, 1, SKIN, 'scale'); b.box(0, .6, .3, 3.1, 1.9, .42, SKIN_D, 'scale'); }, { see: true });
      const fore = model(G.root, b => { b.box(0, 0, .5, 2.3, 2.3, 1, SKIN, 'scale'); b.box(0, 0, .72, 2.9, 2.9, .36, SKIN, 'scale'); b.box(0, 0, .9, 3.3, 3.3, .09, GOLD, 'metal'); b.box(0, 0, .84, 3.1, 3.1, .025, GOLD_D, 'metal'); }, { see: true });
      const elbow = model(G.root, b => { ball(b, 0, 0, 0, 1.55, SKIN_D, 'scale'); b.box(0, 1.4, 0, .9, 1.2, .9, BONE, 'bone'); }, { see: true });
      const armour = model(G.root, (b, l) => {                 // a pot lid for a shoulder pad
        b.box(0, 0, 0, 5, .6, 5, SILVER_D, 'metal'); b.box(0, .45, 0, 3.8, .5, 3.8, SILVER, 'metal'); b.box(0, .85, 0, 2.4, .4, 2.4, SILVER, 'metal'); b.box(0, 1.35, 0, 1.1, .7, 1.1, '#3a2030', 'wood');
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; l.box(Math.sin(a) * 2.2, .34, Math.cos(a) * 2.2, .3, .12, .3, GOLD); }
      }, { see: true });
      const hand = group(G.root); hand.rotation.order = 'YXZ';
      const fingers = group(hand, 0, 0, 1.6);
      model(hand, (b) => {
        b.box(0, 0, 0, 4.2, 1.6, 3.6, SKIN, 'scale'); b.box(0, .5, -.2, 3.4, 1, 2.8, SKIN, 'scale'); b.box(0, 0, -2, 3, 1.9, 1, GOLD, 'metal'); b.box(0, .1, -2.55, 2.5, 1.7, .3, GOLD_D, 'metal');
        b.box(-s * 2.5, -.2, .3, 1.3, 1.2, 2.4, SKIN, 'scale', 0, -s * .6); b.box(-s * 3.2, -.3, 1.6, .8, .8, 1.1, '#2a1c30', 'bone', 0, -s * .5);
        for (let k = 0; k < 4; k++) b.box((k - 1.5) * 1.05, .9, 1.5, .75, .5, .7, SKIN_D);
      }, { see: true });
      model(fingers, (b) => { for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 1.08; b.box(x, 0, .8, .92, 1.1, 1.8, SKIN, 'scale'); b.box(x, -.25, 2, .8, .85, 1, SKIN_D, 'scale', .35); b.box(x, -.6, 2.8, .45, .5, .9, '#2a1c30', 'bone', .55); } }, { see: true });
      const gem = group(hand, 0, 1.35, -.2);
      model(gem, (b, l) => { l.box(0, 0, 0, 1.3, .7, 1.3, GOLD, 'plain', 0, .785); l.box(0, .45, 0, .7, .5, .7, '#fff6c8', 'plain', 0, .785); }, { see: true });
      gem.visible = false;
      return { s, upper, fore, elbow, armour, hand, fingers, gem };
    });
    G.spoon = spoonModel(G.root);
    G.fork = forkModel(G.root, 11, true); G.fork.visible = false;
  }

  function buildHeart() {
    const heart = G.heart = group(G.root);
    G.heartSpin = model(heart, (b, l) => {
      ball(l, 0, 0, 0, 1.25, '#ff8a1f'); l.box(0, 0, 0, 1.9, 1.9, 1.9, '#ffc83d', 'plain', .785, .785); l.box(0, 0, 0, 1, 3.6, 1, '#fff0a0', 'plain', 0, .785);
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; b.box(Math.sin(a) * 2, Math.sin(k * 2) * .5, Math.cos(a) * 2, .5, 1.3, .5, BONE, 'bone', Math.cos(a) * .5, 0, -Math.sin(a) * .5); }
    }, { see: true });
    mesh(heart, G.geo.disc, soft('#ff8a1f', .22), 0, 0, -.4).scale.setScalar(3.2);
    heart.visible = false;
  }

  /* ---------- the course menu: each move is a short timeline ---------- */
  // at(S) -> danger markers [seconds, warn options]; pose(P, t) bends the idle pose; weak(t) says what can be hit
  const lane = (x, z, dir, len, width, time, dmg, knock, color, fx) => ({ x: r1(x), z: r1(z), dir: r2(dir), len: r1(len), width, time, dmg, knock, color, fx });
  const spot = (x, z, r, time, dmg, knock, color, fx) => ({ x: r1(x), z: r1(z), r, time, dmg, knock, color, fx });
  const mouthGate = -11;                          // shots and lanes start at the north rim
  const rake = () => {                            // the fork's path from the north rim through the target
    const sx = S.bx, sz = mouthGate + .5, dir = Math.atan2(S.ax - sx, S.az - sz), len = clamp(Math.hypot(S.ax - sx, S.az - sz) + 3, 11, 20);
    const [ex, ez] = inside(sx + Math.sin(dir) * len, sz + Math.cos(dir) * len, 12.5);
    return { sx, sz, dir, len: Math.hypot(ex - sx, ez - sz), ex, ez };
  };
  const chin = (P, x, z, k) => { P.hx = lerp(P.hx, x, k); P.hy = lerp(P.hy, 3.45, k); P.hz = lerp(P.hz, z - 3.2, k); P.pitch = lerp(P.pitch, 0, k); P.yaw = lerp(P.yaw, 0, k); P.roll = lerp(P.roll, .07, k); };
  const reach = (h, x, y, z, k) => { h.x = lerp(h.x, x, k); h.y = lerp(h.y, y, k); h.z = lerp(h.z, z, k); };
  const aim = (v, x, y, z, k) => { v.x = lerp(v.x, x, k); v.y = lerp(v.y, y, k); v.z = lerp(v.z, z, k); };
  const tremble = (t, a) => Math.sin(t * 47) * a;
  // while he attacks from afar one hand leans on the far side of the plate, there for the bonking
  const restAt = () => ({ x: 7.2 * (S.ax > 0 ? -1 : 1), z: -7.8 });
  const lean = (P, t, from, to, hand) => {
    const q = restAt(), k = ramp(t, from, from + .7) * (1 - ramp(t, to - .6, to)), h = hand ?? (q.x < 0 ? P.l : P.r);
    reach(h, q.x, 1.3, q.z, k);
    if (h === P.r) aim(P.spoon, .9, .45, -.2, k); else aim(P.spoon, .35, 1, -.3, k);
  };
  const leaning = (t, from, to) => t > from + .65 && t < to - .5 ? { ...restAt(), r: 2.5, y: 4.4, arm: restAt().x < 0 ? 0 : 1 } : null;

  const MOVES = [null,
    { key: 'slam', dur: 5.4,                       // the spoon comes down, ripples, and his knuckles stay planted
      at: () => [[0, spot(S.ax, S.az, 3.6, 1.35, 18, 14, '#ff3b4f', 'boom')], [1.36, { ...spot(S.ax, S.az, 8, .95, 10, 9, '#ffb02e', 'wave'), width: 4.6 }]],
      pose(P, t) {
        const up = ramp(t, 0, .95), down = clamp((t - 1.15) / .2, 0, 1) ** 2, back = ramp(t, 4.5, 5.4), gx = S.ax + 1.6 * S.flip, gz = S.az - 5.8;
        reach(P.r, lerp(9, S.ax, .5), 12 + tremble(t, t > .9 && t < 1.15 ? .25 : 0), S.az - 9, up); aim(P.spoon, .1, 1, -.55, up);
        reach(P.r, gx, 1.5, gz, down); aim(P.spoon, S.ax - gx, -.95, S.az - gz, down);
        P.lean += .14 * down * (1 - back); P.twist += .16 * up * (1 - down); P.hx += S.ax * .25 * up * (1 - back); P.hy -= 1.2 * down * (1 - back); P.hz += 2 * down * (1 - back); P.jaw += .35 * up * (1 - back);
        P.lookX = S.ax; P.lookZ = S.az;
        if (back) { reach(P.r, P.ir.x, P.ir.y, P.ir.z, back); aim(P.spoon, .1, 1, .1, back); }
      },
      cues: [[1.3, () => { thud(S.ax, S.az, .7); }]],
      weak: t => t > 1.55 && t < 4.5 ? { x: S.ax + 1.6 * S.flip, z: S.az - 5.8, r: 2.6, y: 4.6, arm: 1 } : null },

    { key: 'fork', dur: 5.3,                       // a giant fork rakes the plate, then sticks
      at: () => { const q = rake(); return [[0, lane(q.sx, q.sz, q.dir, q.len + 1.5, 3.4, 1.35, 17, 13, '#bfe4ff', 'fin-rake')]]; },
      pose(P, t) {
        const q = rake(), up = ramp(t, 0, 1), drag = clamp((t - 1.3) / .3, 0, 1) ** 1.6, back = ramp(t, 4.4, 5.3), s = Math.sin(q.dir), c = Math.cos(q.dir);
        const d = lerp(-3, q.len - 6, drag), hx = q.sx + s * d, hz = q.sz + c * d;
        reach(P.l, q.sx - s * 3, 9 + tremble(t, t > 1 && t < 1.3 ? .2 : 0), q.sz - c * 3, up); aim(P.fork, s * .2, 1, c * .2, up);
        const hit = ramp(t, 1.15, 1.32); reach(P.l, hx, 1.3, hz, hit); aim(P.fork, s, -.12, c, hit);
        P.forkOn = t < 4.9; P.lean += .1 * hit * (1 - back); P.hx += q.ex * .25 * (1 - back) * up; P.jaw += .25 * up * (1 - back); P.lookX = q.ex; P.lookZ = q.ez;
        if (back) reach(P.l, P.il.x, P.il.y, P.il.z, back);
      },
      cues: [[1.32, () => { const q = rake(); ctx.shake(.45); tone(1500, 200, .45, 'sawtooth', .12); for (let d = 1; d < q.len; d += 1.6) ctx.fx?.sparks?.(q.sx + Math.sin(q.dir) * d, .3, q.sz + Math.cos(q.dir) * d, ['#fff', '#bfe4ff', GOLD], 10, 9, 4); }]],
      weak: t => { if (t < 1.75 || t > 4.4) return null; const q = rake(); return { x: q.sx + Math.sin(q.dir) * (q.len - 6), z: q.sz + Math.cos(q.dir) * (q.len - 6), r: 2.6, y: 4.4, arm: 0 }; } },

    { key: 'salt', dur: 4.6,                       // he flicks salt across the plate in stripes, from the side
      at: () => {
        const rows = [S.az, S.az > 3 ? S.az - 5.6 : S.az + 5.6, S.bz, S.az > 3 ? S.az - 11 : S.az + 11].map(z => clamp(z, -7, 12));
        return rows.map((z, k) => [.5 + k * .5, lane(-13.2, z, Math.PI / 2, 26.4, 2.7, 1.15, 11, 6, '#e8f4ff', 'fin-salt')]);
      },
      pose(P, t) {
        const up = ramp(t, 0, .8), back = ramp(t, 3.4, 4.5), k = up * (1 - back), sh = t > .8 && t < 3.2 ? Math.sin(t * 17) : 0;
        reach(P.l, -6 + Math.sin(t * 1.9) * 4, 12 + sh * .8, -8, k); P.lpitch += .5 * k; P.salt = k; P.shake = sh;
        lean(P, t, .3, 4.3, P.r);
        P.hy += .6 * k; P.pitch += .1 * k; P.jaw += .2 * k + (sh > 0 ? .08 : 0); P.roll += .12 * k; P.brow = k;
      },
      cues: [[.8, () => { tone(900, 1300, .1, 'square', .08); tone(900, 1300, .1, 'square', .08, .16); tone(900, 1300, .1, 'square', .08, .32); }]],
      weak: t => t > .95 && t < 3.8 ? { x: 7.2, z: -7.8, r: 2.5, y: 4.4, arm: 1 } : null },

    { key: 'sniff', dur: 6,                        // he smells goblin and lays his face on the plate
      at: () => [[0, spot(S.ax, S.az - .6, 3.3, 1.15, 14, 15, '#ff8ab8', 'ring')]],
      pose(P, t) {
        const k = ramp(t, .15, 1.15) * (1 - ramp(t, 5, 6));
        chin(P, S.ax, S.az, k); P.jaw = lerp(P.jaw, .42, k); P.tongue = ramp(t, 1.35, 1.9) * (1 - ramp(t, 4.8, 5.2)); P.dizzy = t > 1.6 && t < 4.9 ? 1 : 0;
        reach(P.l, S.ax - 9, 1, S.az - 4, k); reach(P.r, S.ax + 10, 2.4, S.az - 5, k); aim(P.spoon, .5, .8, -.2, k);
        P.lookX = S.ax; P.lookZ = S.az + 6;
      },
      cues: [[1.15, () => { thud(S.ax, S.az - .6, .55, false); tone(160, 60, .7, 'sawtooth', .16); for (const s of [-1, 1]) ctx.emit(S.ax + s * .7, 2.8, S.az + .9, ['#ffffff', '#cdefff'], { n: 24, speed: 6, up: .5, g: 0, life: .7, size: .3 }); }]],
      weak: t => t > 1.5 && t < 4.95 ? { x: S.ax, z: S.az + 2.2, r: 2.8, y: 7, head: 1 } : null },

    { key: 'breath', dur: 4.6,                     // boiling soup, swept across the plate
      at: () => [-.82, -.41, 0, .41, .82].map((a, k) => [.15 + k * .45, lane(0, mouthGate, a * S.flip, 25, 3.3, 1.1, 14, 10, '#ff8a1f', 'fin-soup')]),
      pose(P, t) {
        const k = ramp(t, 0, .9) * (1 - ramp(t, 3.7, 4.6)), blow = ramp(t, 1.05, 1.25) * (1 - ramp(t, 3.2, 3.5)), a = lerp(-.82, .82, clamp((t - 1.25) / 1.8, 0, 1)) * S.flip;
        P.hy = lerp(P.hy, lerp(12.4, 7.2, blow), k); P.hz = lerp(P.hz, lerp(-20, -14, blow), k); P.pitch = lerp(P.pitch, lerp(-.32, .3, blow), k); P.yaw = lerp(P.yaw, a * .8 * blow, k); P.jaw = lerp(P.jaw, lerp(.12, .85, blow), k);
        P.puff = k * (1 - blow); P.lean += (-.1 + .2 * blow) * k; P.brow = k; reach(P.l, -11, 3, -14, k); P.lookX = Math.sin(a) * 10; P.lookZ = mouthGate + Math.cos(a) * 10;
      },
      cues: [[.1, () => tone(90, 500, 1, 'sine', .2)], [1.2, () => { ctx.shake(.3); tone(300, 80, 2, 'sawtooth', .16); }]],
      weak: () => null },

    { key: 'flood', dur: 5.2,                      // the stew rises: get on a crouton!
      at: () => [[.2, { x: r1(S.ax), z: r1(S.az), dir: r1(S.bx), len: r1(S.bz), r: 2.9, time: 2.9, dmg: 22, knock: 8, color: '#5cff8a', fx: 'safe' }]],
      pose(P, t) {
        const k = ramp(t, 0, .8) * (1 - ramp(t, 4.3, 5.2)), stir = t * 4.2;
        reach(P.r, 6 + Math.sin(stir) * 3, 9, -12 + Math.cos(stir) * 2.5, k); aim(P.spoon, Math.sin(stir) * .3, -.75, .7, k);
        reach(P.l, -10, 7, -13, k); P.hy += 1.2 * k; P.pitch += .14 * k; P.jaw += .3 * k; P.brow = k;
      },
      cues: [[.25, () => { ctx.callout('GET ON A CROUTON!'); tone(500, 900, .3, 'square', .1); tone(500, 900, .3, 'square', .1, .35); }], [3.1, () => { ctx.shake(.5); tone(120, 40, 1.1, 'sawtooth', .22); for (let k = 0; k < 26; k++) { const a = k / 26 * TAU; ctx.emit(Math.sin(a) * 13, .3, CZ + Math.cos(a) * 13, ['#ff8a1f', '#ffd23d', '#c8502a'], { n: 6, speed: 3, up: 8, size: .34 }); } }]],
      weak: () => null },

    { key: 'slurp', dur: 9.2,                      // the big inhale, the chomp, then he chokes on it
      at: () => [[.8, spot(0, -9.2, 4.6, 2.8, 24, 18, '#b06bff', 'ring')]],
      pose(P, t) {
        const open = ramp(t, 0, .8) * (1 - ramp(t, 3.3, 3.6)), bite = ramp(t, 3.3, 3.6) * (1 - ramp(t, 4, 4.5)), flop = ramp(t, 4.3, 5) * (1 - ramp(t, 8.2, 9.2));
        P.hy = lerp(P.hy, 5.6 + tremble(t, .08), open); P.hz = lerp(P.hz, -14.5, open); P.jaw = lerp(P.jaw, 1.05, open); P.pitch = lerp(P.pitch, .06, open);
        P.hy = lerp(P.hy, 3.6, bite); P.hz = lerp(P.hz, -12, bite); P.jaw = lerp(P.jaw, 0, bite); P.puff = bite;
        chin(P, S.ax, S.az, flop); P.jaw = lerp(P.jaw, .45, flop); P.tongue = ramp(t, 5, 5.5) * (1 - ramp(t, 8, 8.4)); P.dizzy = t > 4.6 && t < 8.3 ? 1 : 0;
        reach(P.l, -10.5, 1, -10, Math.max(open, bite)); reach(P.r, 11, 3, -10, Math.max(open, bite)); reach(P.l, S.ax - 8.5, .9, S.az - 3, flop); reach(P.r, S.ax + 9.5, 2.2, S.az - 3, flop);
        P.lean += .16 * open; P.brow = open;
        if (t > 4 && t < 4.5) P.hy += Math.abs(Math.sin(t * 22)) * 1.4;
      },
      pull: t => t > .9 && t < 3.4 ? { x: 0, z: -10, power: 24 * ramp(t, .9, 1.5) } : null,
      cues: [[.75, () => { ctx.callout('SLUUUURP!'); tone(60, 800, 2.6, 'sawtooth', .18); }], [3.55, () => { thud(0, -9.2, .8, false); tone(200, 40, .3, 'square', .2); }], [4.05, () => { tone(400, 90, .2, 'square', .18); tone(500, 100, .2, 'square', .18, .22); ctx.floatText(0, 8, -9, 'COUGH!', '#ffffff'); }], [4.95, () => thud(S.ax, S.az, .4, false)]],
      weak: t => t > 5.1 && t < 8.3 ? { x: S.ax, z: S.az + 2.2, r: 2.8, y: 7, head: 1 } : null },

    { key: 'meatballs', dur: 4.4,                  // meatballs, bowled down the plate
      at: () => [[S.ax, S.az], [S.bx, S.bz], [-S.ax * .8 - 3 * S.flip, S.az + 3], [S.ax + 6.5 * S.flip, S.az]].map(([x, z], k) => { const sx = (k - 1.5) * 2.2 * S.flip; return [.2 + k * .5, lane(sx, mouthGate, Math.atan2(x - sx, z - mouthGate), 25, 2.8, 1.25, 15, 14, '#ff5a3a', 'fin-ball')]; }),
      pose(P, t) {
        const k = ramp(t, 0, .5) * (1 - ramp(t, 3.4, 4.3)), swing = Math.sin((t - .2) * TAU / 1);
        reach(P.l, -7 + swing * 2, 6 + Math.max(0, swing) * 5, -13 + Math.max(0, -swing) * 3, k); P.lpitch -= swing * .5 * k; P.twist += swing * .12 * k; P.jaw += .35 * k; P.hx += swing * k; P.brow = k;
        const down = ramp(t, .2, .9) * (1 - ramp(t, 3.7, 4.3)); reach(P.r, 7.2, 1.3, -7.8, down); aim(P.spoon, .9, .45, -.2, down);
      },
      cues: [[.2, () => tone(100, 220, .4, 'square', .12)]],
      weak: t => t > .9 && t < 3.8 ? { x: 7.2, z: -7.8, r: 2.5, y: 4.4, arm: 1 } : null },

    { key: 'clap', dur: 5.3,                       // both hands swat the middle, and he stuns his own fingers
      at: () => [[0, lane(S.ax - 13, S.az, Math.PI / 2, 26, 4.6, 1.5, 20, 16, '#ff3b4f', 'fin-clap')]],
      pose(P, t) {
        const up = ramp(t, 0, 1), snap = clamp((t - 1.28) / .2, 0, 1) ** 2, back = ramp(t, 4.4, 5.3), ouch = t > 1.6 && t < 4.4 ? Math.sin(t * 9) * .12 : 0;
        for (const [h, s] of [[P.l, -1], [P.r, 1]]) { reach(h, S.ax + s * (13.5 + tremble(t, t > 1 && t < 1.28 ? .2 : 0)), 3.4, S.az, up); reach(h, S.ax + s * 2.3, 1.2 + ouch, S.az, snap); if (back) reach(h, s < 0 ? P.il.x : P.ir.x, s < 0 ? P.il.y : P.ir.y, s < 0 ? P.il.z : P.ir.z, back); }
        const k = up * (1 - back); P.lyaw = lerp(P.lyaw, Math.PI / 2, k); P.ryaw = lerp(P.ryaw, -Math.PI / 2, k); aim(P.spoon, .95, .5, -.25, k);
        P.lean += .13 * snap * (1 - back); P.hz += 2.6 * snap * (1 - back); P.hy -= 1.6 * snap * (1 - back); P.jaw += .4 * k; P.dizzy = t > 1.6 && t < 4.4 ? 1 : 0; P.lookX = S.ax; P.lookZ = S.az;
      },
      cues: [[1.47, () => { thud(S.ax, S.az, .8); ctx.floatText(S.ax, 3.5, S.az, 'CLAP!', '#ffffff'); tone(2000, 100, .25, 'square', .14); }]],
      weak: t => t > 1.7 && t < 4.4 ? { x: S.ax, z: S.az, r: 3.4, y: 5, arm: 2 } : null },

    { key: 'belch', dur: 3.6,                      // pips and bones spat in fans
      at: () => [1.1, 1.62, 2.14].map((at, n) => [at, { shots: Array.from({ length: n === 1 ? 8 : 9 }, (_, k) => ({ x: r1((k - 4) * .25), z: mouthGate + .3, dir: r2((k - (n === 1 ? 3.5 : 4)) * .21) })) }]),
      pose(P, t) {
        const k = ramp(t, 0, .9) * (1 - ramp(t, 2.7, 3.6)), pop = [1.1, 1.62, 2.14].reduce((v, at) => Math.max(v, t >= at ? 1 - (t - at) * 3 : 0), 0);
        P.hy = lerp(P.hy, 5.4 - pop * .5, k); P.hz = lerp(P.hz, -14 + pop * 1.2, k); P.jaw = lerp(P.jaw, .25 + pop * .75, k); P.puff = k * (1 - pop) * ramp(t, .4, 1); P.pitch = lerp(P.pitch, .05, k);
        lean(P, t, .1, 3.5); P.brow = k;
      },
      cues: [1.1, 1.62, 2.14].map(at => [at, () => { ctx.shake(.3); tone(240, 50, .35, 'sawtooth', .2); ctx.emit(0, 3, -10.5, ['#c8ff7a', '#e8ffb0', '#8ad84a'], { n: 30, speed: 6, up: 1, g: 2, life: .5, size: .3 }); }]),
      weak: t => leaning(t, .1, 3.5) },

    { key: 'storm', dur: 5.2,                      // he throws his crown: forks spin out along the floor, and come BACK
      at: () => {
        const dirs = [Math.atan2(S.ax, S.az - mouthGate), Math.atan2(S.bx, S.bz - mouthGate)];
        dirs.push(clamp(dirs[0] + .55 * S.flip, -1.2, 1.2), clamp(dirs[0] - .55 * S.flip, -1.2, 1.2));
        return [...dirs.map((d, k) => [.3 + k * .25, lane(0, mouthGate, d, 25, 2.3, 1.15, 13, 9, '#ffd86a', 'fin-crown')]),
          ...dirs.map((d, k) => [2.1 + k * .25, lane(0, mouthGate, d, 25, 2.3, 1, 11, 7, '#ff9a5a', 'fin-crown:back')])];
      },
      pose(P, t) {
        const k = ramp(t, 0, .8) * (1 - ramp(t, 4.2, 5.2));
        P.hy += 1.2 * k; P.pitch -= .2 * k; P.jaw += .55 * k; P.spin = k; reach(P.l, -11, 12 + Math.sin(t * 5) * .5, -14, k); lean(P, t, .5, 5, P.r);
      },
      cues: [[.2, () => { tone(400, 1800, 1, 'sawtooth', .1); ctx.shake(.3); }]],
      weak: t => leaning(t, .5, 5) },

    { key: 'gulp', dur: 4.8,                       // the belly mouth drinks the world: rings roll out from the middle
      at: () => [[5, 1.2], [9, 2.05], [13, 2.9]].map(([r, hit]) => [hit - 1, { ...spot(0, CZ, r, 1, 12, 12, '#b06bff', 'wave'), width: r - 2.5 }]),
      pose(P, t) {
        const k = ramp(t, 0, .7) * (1 - ramp(t, 3.8, 4.8));
        reach(P.l, -15, 9, -11, k); reach(P.r, 15, 9, -11, k); aim(P.spoon, .6, .8, 0, k); P.hy += 2 * k; P.pitch -= .3 * k; P.jaw += .7 * k; P.lean -= .16 * k; P.gape = 1.35 * k;
      },
      pull: t => t > .6 && t < 3.4 ? { x: 0, z: CZ - 3, power: 15 } : null,
      cues: [[.3, () => { ctx.callout('GRAND GULP!'); tone(40, 600, 3, 'sawtooth', .18); }], ...[[5, 1.2], [9, 2.05], [13, 2.9]].map(([r, at]) => [at, () => { ctx.ring(0, .1, CZ, '#b06bff', r, .45); ctx.shake(.35); tone(200 - r * 8, 50, .4, 'square', .14); }])],
      weak: () => null },

    { key: 'sweep', dur: 4.8,                      // the spoon sweeps the whole plate: one wedge is skipped
      at: () => { const gap = 2 + (S.seq % 3); return [0, 1, 2, 3, 4, 5, 6, 7].filter(k => k !== gap).map(k => [.25 + k * .3, lane(0, mouthGate - 1.5, (k - 3.5) * .31 * S.flip, 27.5, 4.1, 1.15, 16, 15, '#ffd23d')]); },
      pose(P, t) {
        const k = ramp(t, 0, .9) * (1 - ramp(t, 3.8, 4.8)), a = lerp(-1.15, 1.15, clamp((t - 1.3) / 2.25, 0, 1)) * S.flip;
        reach(P.r, Math.sin(a) * 4, 2.2, mouthGate - 3.5 + Math.cos(a) * 3, k); aim(P.spoon, Math.sin(a), -.08, Math.cos(a), k); P.long = 1 + 1.25 * k;
        P.twist += a * .25 * k; P.yaw += a * .5 * k; P.hy -= 1.5 * k; P.hz += 2 * k; P.jaw += .4 * k; P.brow = k; reach(P.l, -12, 8, -16, k); P.lookX = Math.sin(a) * 12; P.lookZ = -11 + Math.cos(a) * 12;
      },
      cues: [[1.35, () => { tone(600, 60, 2.2, 'sawtooth', .18); ctx.shake(.3); }]],
      weak: () => null },

    { key: 'heart', dur: 7.2,                      // out of breath: the stew core drops onto the plate
      at: () => [[0, spot(S.ax, S.az, 3.4, 1.3, 16, 16, '#ff8a1f', 'ring')]],
      pose(P, t) {
        const k = ramp(t, .1, 1.3) * (1 - ramp(t, 6.2, 7.2));
        P.heart = ramp(t, .2, 1.3) * (1 - ramp(t, 6, 6.8)); P.lean += .2 * k; P.bz += 2 * k; P.gape = .9 * ramp(t, 0, .4) * (1 - ramp(t, 6.6, 7.2));
        reach(P.l, -10.5, 1, -6, k); reach(P.r, 10.5, 1.4, -6, k); aim(P.spoon, .9, .12, .3, k); P.hy = lerp(P.hy, 9.4 + Math.sin(t * 3) * .5, k); P.hz = lerp(P.hz, -15, k); P.pitch = lerp(P.pitch, .34, k); P.jaw = lerp(P.jaw, .55 + Math.sin(t * 6) * .12, k); P.tongue = .35 * k; P.dizzy = k > .9 ? 1 : 0;
      },
      cues: [[1.3, () => { thud(S.ax, S.az, .6, false); tone(700, 1400, .5, 'triangle', .16); }]],
      weak: t => t > 1.4 && t < 6 ? { x: S.ax, z: S.az, r: 3, y: 5.2, heart: 1 } : null },

    { key: 'twin', dur: 5.4,                       // two fists, two ripples
      at: () => [[0, spot(S.ax, S.az, 3.2, 1.45, 18, 14, '#ff3b4f', 'boom')], [.25, spot(S.bx, S.bz, 3.2, 1.45, 18, 14, '#ff3b4f', 'boom')], [1.46, { ...spot(S.ax, S.az, 7, .95, 10, 9, '#ffb02e', 'wave'), width: 4.4 }]],
      pose(P, t) {
        const up = ramp(t, 0, 1.05), back = ramp(t, 4.5, 5.4);
        for (const [h, x, z, s, hit, rest] of [[S.ax <= S.bx ? P.l : P.r, S.ax, S.az, S.ax <= S.bx ? -1 : 1, 1.45, P], [S.ax <= S.bx ? P.r : P.l, S.bx, S.bz, S.ax <= S.bx ? 1 : -1, 1.7, P]]) {
          const down = clamp((t - (hit - .2)) / .2, 0, 1) ** 2, idle = h === rest.l ? rest.il : rest.ir;
          reach(h, x + s * 4, 12 + tremble(t, t > 1 && t < hit - .2 ? .22 : 0), z - 5, up); reach(h, x, 1.3, z, down); if (back) reach(h, idle.x, idle.y, idle.z, back);
        }
        aim(P.spoon, .5, .5, -.7, up * (1 - back)); P.lean += .12 * ramp(t, 1.2, 1.5) * (1 - back); P.hz += 2.5 * ramp(t, 1.2, 1.5) * (1 - back); P.jaw += .5 * up * (1 - back); P.brow = up * (1 - back); P.lookX = S.ax; P.lookZ = S.az;
      },
      cues: [[1.45, () => thud(S.ax, S.az, .7)], [1.7, () => thud(S.bx, S.bz, .7)]],
      weak: t => t > 1.9 && t < 4.5 ? { x: S.ax, z: S.az, r: 2.6, y: 4.6, arm: S.ax <= S.bx ? 0 : 1 } : null }
  ];
  const ID = Object.fromEntries(MOVES.map((m, i) => [m?.key, i]));
  const COURSES = [
    ['slam', 'salt', 'fork', 'sniff', 'twin', 'clap', 'salt', 'sniff'],
    ['breath', 'clap', 'meatballs', 'slurp', 'flood', 'storm', 'belch', 'fork', 'twin'],
    ['sweep', 'twin', 'gulp', 'meatballs', 'heart', 'storm', 'slurp', 'slam', 'salt'],
    ['storm', 'clap', 'flood', 'sweep', 'heart', 'breath', 'twin', 'gulp', 'fork', 'slurp'],
    ['storm', 'twin', 'sweep', 'heart', 'flood', 'clap', 'gulp', 'heart', 'meatballs', 'breath']
  ];

  /* ---------- choosing where a move lands (host) ---------- */
  function begin(key) {
    const party = ctx.party().filter(q => q.alive), who = party.length ? party : [{ x: 0, z: 4 }];
    S.seq = (S.seq + 1) % 100000; S.move = ID[key]; S.t = 0; L.fired = -1; L.sent = -1;
    const a = who[S.seq % who.length], b = who[(S.seq + 1) % who.length];
    S.flip = Math.random() < .5 ? -1 : 1;
    let [ax, az] = inside(a.x, a.z, 11), [bx, bz] = inside(b.x, b.z, 11);
    if (who.length < 2) [bx, bz] = inside(ax + (ax > 0 ? -7 : 7), az + rand(-3, 3), 11);
    if (key === 'slam') [ax, az] = inside(ax, Math.max(-2.5, az), 9.5);
    if (key === 'fork') bx = clamp(ax * .3 + rand(-3, 3), -6, 6);
    if (key === 'sniff') { [ax, az] = [clamp(ax, -7, 7), clamp(az - 2.5, -6, 4)]; }
    if (key === 'slurp') { ax = clamp(ax, -5, 5); az = clamp(az, -4, 1); }
    if (key === 'clap') { ax = clamp(ax * .5, -4, 4); az = clamp(az, -4, 7); }
    if (key === 'heart') { ax = clamp(ax * .5, -4.5, 4.5); az = clamp(az - 4, -7, -3.5); }
    if (key === 'twin') { [ax, az] = inside(ax, Math.max(-6, az), 10.5); if (Math.hypot(ax - bx, az - bz) < 6) bx = ax + (ax > 0 ? -7.5 : 7.5); [bx, bz] = inside(bx, Math.max(-6, bz), 10.5); }
    if (key === 'flood') {                          // two croutons, one close to somebody, always reachable
      const side = ax > 0 ? -1 : 1; [ax, az] = inside(ax + side * rand(3.5, 5.5), az + rand(-3, 3), 10);
      [bx, bz] = inside(-ax + rand(-2, 2), clamp(CZ * 2 - az + rand(-2, 2), -5, 9), 10);
      if (Math.hypot(ax - bx, az - bz) < 8) [bx, bz] = inside(ax + (ax > 0 ? -10 : 10), az, 10);
    }
    Object.assign(S, { ax: r1(ax), az: r1(az), bx: r1(bx), bz: r1(bz) });
  }

  /* ---------- sounds, thumps and speech ---------- */
  const tone = (...a) => ctx.tone?.(...a);
  function thud(x, z, power = .6, boom = true) {
    ctx.shake(power); ctx.ring(x, .05, z, '#ffffff', 5 * power + 1.5, .35); ctx.ring(x, .05, z, GOLD, 8 * power + 1, .55);
    ctx.emit(x, .3, z, ['#fff6e0', '#e6dcc6', '#c8b898'], { n: 40, speed: 9, up: 4, size: .3 });
    ctx.fx?.sparks?.(x, .5, z, ['#fff', GOLD, '#ff8a1f'], 30, 14, 6);
    if (boom) { ctx.fx?.shock?.(x, .5, z, '#ffd9a0', 3.2); ctx.fx?.scorch?.(x, 0, z, 2.6, '#ff8a1f', 1.6); }
    tone(90, 28, .5, 'sawtooth', .24); tone(55, 30, .7, 'square', .14);
  }
  function talk(key, who, text, color) { if (!L.said[key]) { L.said[key] = 1; ctx.say?.(who, text, color); } }

  /* ---------- visuals riding on danger markers (every device) ---------- */
  // build(w, g) -> { step(f, dt), hit(), linger, after(k) }
  function rider(name, build) {
    ctx.warningFx?.(name, w => {
      if (!G) return { step() {}, end() {} };
      const stage = G, g = group(stage.root, w.x, 0, w.z), v = build(w, g, String(w.fx).split(':')[1]);
      let done = false, last = (w.t ?? 0) / w.time; v.step(last);
      return {
        step(f) { last = f; if (!done && G === stage) v.step(f); },
        end() {
          if (done || G !== stage) return; done = true;
          if (!v.hit) return stage.root.remove(g);
          if (L.called || last < .8) return dropGroup(g);
          if (v.status && marked(w)) status(v.status, 2);
          v.hit(); if (v.linger) G.fade.push({ g, t: 0, time: v.linger, after: v.after }); else dropGroup(g);
        }
      };
    });
  }
  function marked(w) {                             // would this marker catch my own goblin?
    const me = ctx.me; if (me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0) return false;
    if (w.r) return Math.hypot(me.x - w.x, me.z - w.z) < w.r + .3;
    const dx = me.x - w.x, dz = me.z - w.z, u = dx * Math.sin(w.dir) + dz * Math.cos(w.dir), v = dx * Math.cos(w.dir) - dz * Math.sin(w.dir);
    return u > -.3 && u < w.len && Math.abs(v) < w.width / 2 + .35;
  }
  const dropGroup = g => { g.parent?.remove(g); g.traverse(o => o.geometry && !o.userData.shared && o.geometry.dispose()); };
  const flatPiece = (g, mat, sx, sz, x = 0, y = .05, z = 0) => { const m = mesh(g, G.geo.box, mat, x, y, z); m.userData.shared = true; m.scale.set(sx, .06, sz); return m; };

  function riders() {
    rider('fin-salt', (w, g) => {
      const wave = model(g, (b, l) => { for (let k = 0; k < 26; k++) { const x = -(k % 7) * .45, z = (rnd(k) - .5) * 2.6, s = .2 + rnd(k, 1) * .45; l.box(x, .3 + rnd(k, 2) * 1.2, z, s, s, s, k % 3 ? '#f4faff' : '#bfe0ff', 'plain', .785, .5, .785); } }, { see: true });
      wave.rotation.y = w.dir - Math.PI / 2; wave.visible = false;
      return {
        status: 'ink',
        step() {},
        hit() { wave.visible = true; tone(rand(1400, 2200), 500, .15, 'square', .05); },
        linger: .5, after(k) { const d = k * w.len; wave.position.set(Math.sin(w.dir) * d, 0, Math.cos(w.dir) * d); }
      };
    });
    rider('fin-crown', (w, g, arg) => {
      const fork = group(g, 0, .9, 0), back = arg === 'back';
      forkModel(fork, 3.6, true).position.z = -1; fork.visible = false;
      const at = d => fork.position.set(Math.sin(w.dir) * d, .9, Math.cos(w.dir) * d);
      return {
        status: back ? 'sneeze' : null,
        step(f) { fork.visible = f > .5; at(back ? w.len : 0); fork.rotation.y += .5; },
        hit() { tone(back ? 900 : 1500, 300, .2, 'triangle', .08); },
        linger: .4, after(k) { at((back ? 1 - k : k) * w.len); fork.rotation.y += .9; }
      };
    });
    rider('fin-fork', (w, g) => {
      const fork = forkModel(g, 8, true); fork.rotation.x = Math.PI / 2; fork.rotation.z = rand(-.5, .5);
      return {
        step(f) { const k = clamp((f - .45) / .55, 0, 1) ** 2; fork.position.y = 24 - k * 16.8; fork.visible = f > .2; },
        hit() { fork.position.y = 7.2; ctx.shake(.22); ctx.ring(w.x, .05, w.z, '#bfe4ff', 2.6, .3); ctx.fx?.sparks?.(w.x, .4, w.z, ['#fff', '#bfe4ff'], 16, 10, 5); tone(1600, 300, .18, 'triangle', .09); },
        linger: 1.1, after(k) { fork.rotation.z += Math.sin(k * 40) * .012 * (1 - k); if (k > .6) fork.position.y = 7.2 - (k - .6) * 26; }
      };
    });
    rider('fin-soup', (w, g) => {
      const s = Math.sin(w.dir), c = Math.cos(w.dir), splash = group(g);
      splash.rotation.y = w.dir; splash.visible = false;
      const wide = soft('#e8581a', .8, false), hot = soft('#ffb02e', .7, false);
      flatPiece(splash, wide, w.width, w.len, 0, .1, w.len / 2); flatPiece(splash, hot, w.width * .45, w.len, 0, .14, w.len / 2);
      for (let k = 0; k < 14; k++) flatPiece(splash, k % 2 ? hot : wide, rand(.5, 1.2), rand(.5, 1.2), rand(-.7, .7) * w.width / 2, rand(.2, .7), rand(1, w.len - 1)).scale.y = rand(.2, .6);
      return {
        status: 'burn',
        step() {},
        hit() { splash.visible = true; for (let d = 1; d < w.len; d += 2.6) ctx.emit(w.x + s * d, .3, w.z + c * d, ['#ff8a1f', '#ffd23d', '#fff0a0'], { n: 7, speed: 3, up: 5, size: .32 }); tone(rand(150, 260), 60, .3, 'sawtooth', .1); },
        linger: .9, after(k) { wide.opacity = .8 * (1 - k); hot.opacity = .7 * Math.max(0, 1 - k * 1.6); splash.scale.x = 1 + k * .25; }
      };
    });
    rider('fin-ball', (w, g) => {
      const s = Math.sin(w.dir), c = Math.cos(w.dir), roll = group(g), ball3 = model(roll, (b, l) => { ball(b, 0, 0, 0, 1.55, '#c0663a', 'stone'); for (const [x, y, z, col] of [[1, 1, .6, '#e8602a'], [-1.15, .7, .8, '#ffc070'], [.3, -.9, 1.25, '#7ac84a'], [-.6, .2, -1.5, '#e8602a'], [1.5, -.3, -.3, '#ffc070']]) b.box(x, y, z, .7, .7, .7, col, 'stone'); l.box(0, 1.66, 0, .7, .1, .7, '#ffb02e'); l.box(.2, .3, 1.66, .5, .5, .08, '#ff8a3a'); }, { see: true });
      return {
        status: 'flat',
        step(f) { roll.position.set(0, 1.4 + Math.abs(Math.sin(f * 9)) * (1 - f) * 3 + (1 - clamp(f * 1.8, 0, 1)) * 7, 0); ball3.rotation.x = f * 3; },
        hit() { tone(80, 200, .45, 'square', .14); ctx.shake(.3); },
        linger: .55, after(k) { const d = k * Math.min(w.len, 24); roll.position.set(s * d, 1.4, c * d); ball3.rotation.x += .5; if (Math.random() < .7) ctx.emit(w.x + s * d, .2, w.z + c * d, ['#ff8a3a', '#c8502a'], { n: 3, speed: 3, up: 3 }); }
      };
    });
    rider('fin-rake', () => ({ status: 'dizzy', step() {}, hit() {} }));
    rider('fin-clap', () => ({ status: 'flat', step() {}, hit() {} }));
  }

  /* ---------- extra staging that belongs to one move ---------- */
  function buildProps() {
    G.croutons = [0, 1].map(() => {
      const g = group(G.root);
      model(g, (b, l) => {
        b.box(0, .14, 0, 4.2, .3, 3.2, '#e8b060', 'sand'); b.box(0, .12, 0, 3.2, .34, 4.2, '#e8b060', 'sand'); b.box(0, .3, 0, 3, .12, 3, '#ffd890', 'sand');
        for (const [x, z] of [[-.8, -.6], [.9, .4], [-.2, 1], [.6, -1]]) b.box(x, .38, z, .34, .06, .2, '#5a9a3a', 'leaf', 0, x);
      });
      const hoop = mesh(g, G.geo.hoop, soft('#5cff8a', .9), 0, .4, 0); hoop.rotation.x = -Math.PI / 2; hoop.scale.setScalar(2.9);
      const arrow = model(g, (b, l) => { l.box(0, .7, 0, .5, 1.2, .5, '#5cff8a'); l.box(0, -.1, 0, 1.3, .4, .4, '#5cff8a'); l.box(0, -.45, 0, .8, .35, .4, '#5cff8a'); l.box(0, -.75, 0, .35, .3, .4, '#5cff8a'); });
      g.visible = false;
      return { g, hoop, arrow };
    });
    const tide = G.tide = group(G.root, 0, 0, CZ);
    G.tideMat = soft('#e8641c', .62, false); const tideHot = soft('#ffc83d', .28);
    const sea = mesh(tide, G.geo.disc, G.tideMat); sea.rotation.x = -Math.PI / 2; sea.scale.setScalar(15.9);
    G.tideRings = [0, 1, 2, 3].map(k => { const m = mesh(tide, G.geo.hoop, tideHot, 0, .05 + k * .01, 0); m.rotation.x = -Math.PI / 2; return m; });
    tide.visible = false;
    // the golden marker over whatever can be hit right now
    const mark = G.mark = group(G.root);
    G.markArrow = group(mark);
    model(G.markArrow, (b, l) => {
      for (const [y, w, h] of [[1.55, .7, 1.2], [.75, 2.1, .42], [.33, 1.5, .42], [-.09, .9, .42], [-.5, .34, .4]]) { l.box(0, y, 0, w, h, .5, '#ffe14d'); l.box(0, y - .06, -.06, w + .26, h + .06, .4, '#7a3a00'); }
      l.box(-.16, 1.6, .28, .2, .9, .06, '#ffffff');
    });
    G.markRing = mesh(mark, G.geo.hoop, soft('#ffe14d', .95), 0, .14, 0); G.markRing.rotation.x = -Math.PI / 2;
    G.markFill = mesh(mark, G.geo.disc, soft('#ffc83d', .2), 0, .1, 0); G.markFill.rotation.x = -Math.PI / 2;
    mark.visible = false;
    // streaks of wind rushing into a mouth
    const windMat = soft('#e8dcff', .55);
    G.wind = Array.from({ length: 30 }, (_, k) => { const s = mesh(G.root, G.geo.box, windMat); s.userData.shared = true; s.visible = false; return { s, a: (k * 2.4) % TAU, u: (k * .618) % 1 }; });
    // stars that circle a dizzy head
    G.dizzy = [0, 1, 2, 3, 4].map(() => { const s = model(G.root, (b, l) => { l.box(0, 0, 0, .9, .26, .2, '#ffe14d'); l.box(0, 0, 0, .26, .9, .2, '#ffe14d'); l.box(0, 0, 0, .45, .45, .26, '#fff6c8', 0, 0, .785); }); s.visible = false; return s; });
    // the hot stream from his mouth
    G.stream = Array.from({ length: 26 }, (_, k) => { const s = model(G.root, (b, l) => { l.box(0, 0, 0, 1, 1, 1, ['#ff8a1f', '#ffd23d', '#ff5a1f'][k % 3]); l.box(.4, .3, .2, .5, .5, .5, '#fff0a0'); }, { see: true }); s.visible = false; return s; });
    // rays that split him open at the end
    G.rays = group(G.root); G.rayMat = soft('#fff0a0', .5);
    for (let k = 0; k < 18; k++) { const a = group(G.rays), m = mesh(a, G.geo.box, G.rayMat, 0, 0, 13); m.userData.shared = true; m.scale.set(k % 3 ? .35 : .9, k % 3 ? .35 : .9, 24); a.rotation.set((k * 2.4) % TAU, k * 1.13, 0, 'YXZ'); a.visible = false; }
    // the food that bursts out, and the small gobbler left behind
    G.confetti = Array.from({ length: 90 }, (_, k) => { const g = model(G.root, b => FOOD[k % 6](b)); g.visible = false; return { g, vx: 0, vy: 0, vz: 0, spin: rand(-6, 6), on: false }; });
    const tiny = G.tiny = group(G.root, 0, 0, -1.5);
    model(tiny, (b, l) => {
      ball(b, 0, .75, 0, .72, SKIN, 'scale'); b.box(0, .6, .66, .9, .7, .12, CLOTH, 'cloth'); b.box(0, 1.75, .05, 1.35, 1, 1.05, SKIN, 'scale'); for (const s of [-1, 1]) { b.box(s * .95, 1.95, 0, .8, .4, .2, SKIN, 'plain', 0, 0, s * .4); l.box(s * .3, 1.92, .6, .34, .26, .06, '#ffe84d'); l.box(s * .3, 1.92, .64, .1, .22, .04, DARK); b.box(s * .35, 1.45, .62, .16, .34, .14, BONE); b.box(s * .55, .12, .45, .42, .24, .6, SKIN_D); b.box(s * .85, .85, .25, .28, .28, .7, SKIN, 'scale', 0, s * .3); }
      b.box(0, 1.62, .66, .4, .34, .3, SKIN_L); b.box(1, 1.35, .7, .14, 1.3, .1, SILVER, 'metal'); b.box(1, 2.1, .7, .44, .5, .16, SILVER, 'metal');
    });
    tiny.visible = false;
    const seat = G.seat = group(G.root), bowl = G.bowl = group(seat.parent);
    model(seat, b => { for (const [x, z] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]]) b.box(x, .5, z, .24, 1, .24, '#5a2c1c', 'wood'); b.box(0, 1.05, 0, 1.8, .24, 1.8, '#8a4a2a', 'wood'); b.box(-.78, 2.1, 0, .24, 2, 1.8, '#5a2c1c', 'wood'); });
    model(bowl, (b, l) => { b.box(0, .2, 0, .9, .4, .9, '#8a5a3a', 'wood'); b.box(0, .55, 0, 1.5, .4, 1.5, '#b07a4a', 'wood'); l.box(0, .78, 0, 1.15, .06, 1.15, '#ffc83d'); b.box(.3, .55, .77, .1, .45, .05, DARK, 'plain', 0, 0, .6); });
    seat.visible = false;
    const fallen = G.fallenCrown = group(G.root);
    model(fallen, (b, l) => { for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; b.box(Math.sin(a) * 1.5, .3, Math.cos(a) * 1.5, .85, .7, .3, k % 2 ? GOLD : GOLD_D, 'metal', 0, a); if (k % 2) { b.box(Math.sin(a) * 1.55, 1, Math.cos(a) * 1.55, .16, .9, .16, SILVER, 'metal'); b.box(Math.sin(a) * 1.55, 1.5, Math.cos(a) * 1.55, .55, .18, .2, SILVER, 'metal', 0, a); for (const d of [-.2, 0, .2]) b.box(Math.sin(a) * 1.55 + Math.cos(a) * d, 1.8, Math.cos(a) * 1.55 - Math.sin(a) * d, .08, .5, .08, SILVER, 'metal'); } } l.box(0, .35, 1.68, .55, .55, .1, '#ff3a5a', 'plain', 0, 0, .785); });
    fallen.visible = false;
  }

  /* ---------- the four set pieces: the fight leaves the dinner plate ----------
     Each is a pure function of (act time, seed, step), so every device draws the same thing, moves and judges only its
     own goblin, and the packet stays a handful of numbers. t = seconds of play (after the entrance), negative before. */
  const rnd = (a, b = 0) => { let h = Math.imul((a | 0) + 1, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const status = (key, dur) => ctx.status?.(key, { dur });
  const goblins = () => Math.max(1, ctx.party().length);
  const relief = () => 1 - .1 * (goblins() - 1);   // lives are shared, so a bigger party is hit a little softer
  const playing = () => !!S.act && !S.end && S.at >= ACTS[S.act].intro;
  const playT = () => S.at - ACTS[S.act].intro;
  const put = (x, z, grace = 1) => { const me = ctx.me; me.x = x; me.z = z; me.vx = me.vz = me.kx = me.kz = 0; me.shieldT = Math.max(me.shieldT ?? 0, grace); };
  const keepIn = r => { const me = ctx.me, [x, z] = inside(me.x, me.z, r); me.x = x; me.z = z; };
  const hurtBy = (d, tag = d.tag) => {             // one hit per source per beat, and the roll still saves you
    const me = ctx.me;
    if (me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0 || L.clock < (L.tick[tag] ?? 0)) return false;
    L.tick[tag] = L.clock + .9; ctx.strike(Math.round(d.dmg * relief()), d.dx ?? 0, d.dz ?? 1, d.knock ?? 4); if (d.st) status(d.st, 2.2);
    return true;
  };
  const flatBox = (parent, color, opacity, add = false) => { const m = mesh(parent, G.geo.box, soft(color, opacity, add)); m.userData.shared = true; m.visible = false; return m; };
  const lay = (m, x, y, z, w, d, turn = 0) => { m.position.set(x, y, z); m.scale.set(w, .06, d); m.rotation.y = turn; m.visible = true; };

  /* 1. DOWN THE HATCH ------------------------------------------------ */
  // three tummy knots, the door bowl he swallowed long ago, then the dangly bit that makes him spit
  const KNOTS = [[-7.5, -1, 5, 'A TUMMY KNOT'], [7.5, 0, 5, 'ANOTHER KNOT'], [0, -6, 5, 'THE LAST KNOT'], [-4.5, 5, 4, 'THE DOOR BOWL'], [2.5, -6.5, 6, 'THE DANGLY BIT']];
  const BCYC = 5;
  const tide = t => { const c = Math.floor(t / BCYC); return { c, u: t - c * BCYC, side: Math.floor(rnd(S.seed, c) * 4) }; };
  const inSide = (side, x, z) => side === 0 ? x < -.5 : side === 1 ? x > .5 : side === 2 ? z < CZ - .5 : z > CZ + .5;
  const roller = t => { const { c, u } = tide(t); if (c % 2) return null; const v = u - 2.6; return v < -1.4 || v > 1.7 ? null : { z: CZ - 5 + rnd(S.seed + 3, c) * 10, dir: rnd(S.seed + 4, c) < .5 ? -1 : 1, v, get x() { return this.dir * (-12 + Math.max(0, v) * 15); } }; };
  const squeeze = t => { const { c, u } = tide(t); if (!(c % 2)) return null; const v = u - 3; return v < -1.3 || v > 1.8 ? null : { v, r: 11.6 * (1 - Math.max(0, v) / 1.8) }; };

  function buildBelly() {
    const g = group(G.act, 0, 0, 0), floor = group(g, 0, 0, CZ);
    [[0, 3, '#a8324e'], [3, 3.3, '#c85a70'], [3.3, 7.4, '#8e2644'], [7.4, 7.7, '#b84a62'], [7.7, 11.3, '#7a1e3a'], [11.3, 12, '#e8b0a0'], [12, 22, '#56661a']].forEach(([a, b, c]) => mesh(floor, a ? new THREE.RingGeometry(a, b, 56) : new THREE.CircleGeometry(b, 32), G.flatMat(c), 0, .02, 0).rotation.x = -Math.PI / 2);
    model(g, (b, l) => {
      for (let k = 0; k < 60; k++) { const a = k / 60 * TAU + rnd(k) * .1, r = 12.6 + rnd(k, 1) * 6; l.box(Math.sin(a) * r, .1, CZ + Math.cos(a) * r, .5 + rnd(k, 2), .2, .5 + rnd(k, 3), k % 3 ? '#c8d83a' : '#e8f26a'); }
      for (let k = 0; k < 24; k++) { const a = rnd(k, 4) * TAU, r = 3 + rnd(k, 5) * 8; b.box(Math.sin(a) * r, .05, CZ + Math.cos(a) * r, 1.4, .08, .5, '#62162e', 'scale', 0, a * 3); }
    });
    model(g, b => {                                 // ribs round the far half, and the dark gullet behind
      for (let k = -5; k <= 5; k++) { if (!k) continue; const a = Math.PI + k * .3, x = Math.sin(a) * 14, z = CZ + Math.cos(a) * 14; for (let s = 0; s < 8; s++) { const in_ = 1 - s * s * .006; b.box(x * in_, .8 + s * 1.3 - Math.max(0, s - 5) * .5, CZ + (z - CZ) * in_, 1.35 - s * .11, 1.6, 1.25 - s * .1, s % 2 ? '#fff4e8' : '#ffe2d0', 'bone', 0, a); } }
      for (let k = -7; k <= 7; k++) b.box(k * 3, 4, CZ - 19 + Math.abs(k) * .7, 3.1, 14, 1, k % 2 ? '#3a0820' : '#4a0e28', 'fur');
    }, { see: true, dense: .5 });
    G.knots = KNOTS.map(([x, z], k) => {
      const n = group(g, x, 0, z);
      model(n, (b, l) => {
        if (k < 3) { ball(b, 0, 1.3, 0, 1.25, '#c84a9a', 'fur'); ball(l, 0, 2.55, 0, .5, '#ffe9a0'); l.box(0, 1.4, 1.27, .5, 1.3, .08, '#ff9ad8'); l.box(.7, 1.1, 1.1, .2, .8, .1, '#ff9ad8', 'plain', 0, .4); for (let q = 0; q < 5; q++) { const a = q / 5 * TAU; b.box(Math.sin(a) * 1.5, .3, Math.cos(a) * 1.5, .4, .5, 1.6, '#c8506a', 'fur', -.4, a); } }
        else if (k === 3) { b.box(0, .25, 0, 1.6, .5, 1.6, '#8a5a3a', 'wood'); b.box(0, .8, 0, 2.6, .7, 2.6, '#b07a4a', 'wood'); b.box(0, 1.2, 0, 3, .3, 3, '#c89060', 'wood'); l.box(0, 1.37, 0, 2.3, .06, 2.3, '#ffc83d'); b.box(.5, .85, 1.33, .14, 1, .06, DARK, 'plain', 0, 0, .6); b.box(.9, .7, 1.33, .12, .6, .06, DARK, 'plain', 0, 0, -.7); }
        else { for (let q = 0; q < 6; q++) b.box(0, 3.6 + q * 1.5, -q * .35, .9 - q * .02, 1.6, .9, '#e8527a', 'fur'); ball(b, 0, 2, 0, 1.3, '#ff5a7a', 'fur'); l.box(.4, 2.5, 1.1, .4, .6, .1, '#ffd0d8'); }
      }, { see: true });
      n.visible = false; return n;
    });
    G.tidePlane = flatBox(g, '#c8e83a', .55); G.tideWarn = flatBox(g, '#eaff6a', .3, true);
    G.rollWarn = flatBox(g, '#ff5a3a', .4, true);
    G.rollBall = model(g, (b, l) => { ball(b, 0, 0, 0, 1.3, '#c0663a', 'stone'); for (const [x, y, z] of [[.9, .9, .4], [-1, .5, .7], [.2, -.6, 1.15]]) b.box(x, y, z, .6, .6, .6, '#ffc070', 'stone'); l.box(0, 1.4, 0, .6, .1, .6, '#ffb02e'); }, { see: true });
    G.squeeze = mesh(g, G.geo.hoop, soft('#ff9ab0', .9), 0, .2, CZ); G.squeeze.rotation.x = -Math.PI / 2;
    g.visible = false; return g;
  }

  /* 2. THE TABLECLOTH ------------------------------------------------- */
  // the cloth spins and carries everybody into his fork fences; the gap in each fence is lit green
  const SEG = 13, PASS = 6, GAPS = [5, 8, 11];
  const spinW = t => { if (t < 0) return 0; const seg = Math.floor(t / SEG), u = t - seg * SEG; return (seg % 2 ? -1 : 1) * (t > 55 ? .74 : .6) * clamp(Math.min(u, SEG - u) / 1.5, 0, 1); };
  const fenceAt = t => t > 55 ? [Math.PI / 2, Math.PI * 1.5, 0] : [Math.PI / 2, Math.PI * 1.5];
  const gapOf = (k, pass) => GAPS[Math.floor(rnd(S.seed + 11 * k + 5, pass) * 3)];
  const HAND = [0, CZ - 11.4];

  function buildSpin() {
    const cloth = G.spinner = group(G.plate, 0, .06, 0);
    for (let k = 0; k < 16; k++) mesh(cloth, new THREE.RingGeometry(3, 13.4, 3, 1, k / 16 * TAU, TAU / 16), G.flatMat(k % 2 ? '#8c2234' : '#c85a5a'), 0, 0, 0).rotation.x = -Math.PI / 2;
    model(cloth, (b, l) => { for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; l.box(Math.sin(a) * 12.6, .03, Math.cos(a) * 12.6, .8, .03, .8, GOLD, 'plain', 0, a + .785); b.box(Math.sin(a + .2) * 9, .04, Math.cos(a + .2) * 9, 1, .04, 1, CLOTH, 'cloth', 0, a); } });
    cloth.visible = false;
    const g = group(G.act);
    model(g, (b, l) => {                            // the birthday candle stand in the middle: hot, keep off
      b.box(0, .4, CZ, 4, .8, 4, GOLD_D, 'metal'); b.box(0, .4, CZ, 4, .8, 4, GOLD_D, 'metal', 0, .785); b.box(0, 1.2, CZ, 1.4, 1, 1.4, GOLD, 'metal');
      for (const [x, z] of [[-1.3, 0], [1.3, 0], [0, -1.3], [0, 1.3]]) { b.box(x, 1.5, CZ + z, .45, 1.4, .45, CLOTH, 'cloth'); l.box(x, 2.5, CZ + z, .4, .7, .4, '#ff8a1f', 'plain', 0, .785); }
    }, { see: true });
    G.fences = [0, 1, 2].map(k => {
      const f = group(g, 0, 0, CZ);
      const posts = Array.from({ length: 10 }, (_, i) => {
        const p = model(f, (b, l) => { b.box(0, .5, 0, .3, 1, .3, SILVER, 'metal'); b.box(0, 1.1, 0, .9, .22, .26, SILVER_D, 'metal'); for (const x of [-.34, 0, .34]) { b.box(x, 1.6, 0, .18, .9, .2, SILVER, 'metal'); l.box(x, 2.1, 0, .12, .16, .12, '#ffffff'); } }, { z: 3.4 + i, see: true });
        p.rotation.y = Math.PI / 2; p.scale.set(1.15, 1.55, 1.3); return p;
      });
      const bad = flatBox(f, '#ff2a3a', .5), good = flatBox(f, '#2ee85a', .85), next = flatBox(f, '#8affa0', .5);
      return { f, posts, bad, good, next };
    });
    G.flipArrow = model(g, (b, l) => { for (const x of [-1.6, 0, 1.6]) for (const s of [-1, 1]) l.box(x, 0, s * .45, 1.3, .12, .4, '#ffe14d', 'plain', 0, s * .7); }, { x: 0, y: .3, z: CZ + 6 });
    g.visible = false; return g;
  }

  // the game still draws a flat floor under the arena, so when the table leaves it, a lake of stew covers that up
  function buildLake() {
    const g = G.lake = group(G.act.parent);
    [[0, 3, '#ffb02e'], [3, 6.5, '#e8701a'], [6.5, 10.5, '#a83022'], [10.5, 14.5, '#6a1630'], [14.5, 30, '#2a0a34']].forEach(([a, b, c]) => mesh(g, a ? new THREE.RingGeometry(a, b, 56) : new THREE.CircleGeometry(b, 32), G.flatMat(c), 0, .12, CZ).rotation.x = -Math.PI / 2);
    G.lakeSwirl = model(g, (b, l) => { for (let q = 0; q < 70; q++) { const a = q / 70 * TAU * 3, r = 2 + q * .19, c = q < 25 ? '#ffd23d' : q < 48 ? '#ff6a1f' : '#8a2a5a'; l.box(Math.sin(a) * r, .14, Math.cos(a) * r, 1 + rnd(q) * 1.6, .02, .4, c, 'plain', 0, a + 1.57); } }, { x: 0, z: CZ });
    g.visible = false;
  }
  const liftOf = () => {                           // how high the floor of the current set piece is held
    if (S.act !== 3 && S.act !== 4) return 0;
    const up = S.act === 3 ? ramp(S.at, 2.5, 3.5) : ramp(S.at, 1.3, 2.8);
    return 2.3 * up * (S.end ? 1 - ramp(S.at - S.end, .1, S.act === 3 ? .8 : 1.4) : 1);
  };
  const standOn = y => { const me = ctx.me; if (me.dead > 0 || y < .03 || (me.vy > .1 && me.y > y)) return; me.y = y; me.vy = 0; };

  /* 3. HE SERVES THE TABLE ------------------------------------------- */
  // the plate breaks into saucers; he picks them up and eats them, so keep hopping
  const DISC = [[0, CZ], ...[0, 1, 2, 3, 4, 5].map(k => [Math.sin(k / 6 * TAU) * 7.6, CZ + Math.cos(k / 6 * TAU) * 7.6])], DR = 3.15, SCYC = 5.4;
  const LINKS = [...[1, 2, 3, 4, 5, 6].map(k => [0, k, k]), ...[1, 2, 3, 4, 5, 6].map(k => [k, k % 6 + 1, k + 1])];
  const cyc = t => { const c = Math.floor(t / SCYC); return { c, u: t - c * SCYC }; };
  const order = c => [0, 1, 2, 3, 4, 5, 6].map(k => [rnd(S.seed + c * 13, k), k]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const grabbed = c => c < 0 ? [] : order(c).slice(0, c < 3 ? 2 : 3);
  const gone = (k, t) => { if (t < 0) return false; const { c, u } = cyc(t); return u >= 2.2 && u < 4.8 && grabbed(c).includes(k); };
  const linked = (i, t) => { const [a, b, p] = LINKS[i], c = t < 0 ? 0 : cyc(t).c; return (p + c) % 2 === 0 && !gone(a, t) && !gone(b, t); };
  const handDisc = c => { const g = grabbed(c), list = [4, 3, 5, 2, 6, 0, 1].filter(k => !g.includes(k)); return list[c % 3 % list.length]; };
  const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k); };
  const discUnder = (x, z) => DISC.findIndex(([dx, dz]) => Math.hypot(x - dx, z - dz) < DR + .15);
  const supported = (x, z, t) => { const d = discUnder(x, z); if (d >= 0 && !gone(d, t)) return true; return LINKS.some((l, i) => linked(i, t) && segDist(x, z, DISC[l[0]], DISC[l[1]]) < 1.05); };
  const nearestDisc = (x, z, t) => DISC.map((p, k) => [Math.hypot(x - p[0], z - p[1]), k]).filter(([, k]) => !gone(k, t) && !(t >= 0 && cyc(t).u < 2.2 && grabbed(cyc(t).c).includes(k))).sort((a, b) => a[0] - b[0])[0]?.[1] ?? 0;

  function buildSaucers() {
    const g = group(G.act);
    G.saucers = DISC.map(([x, z]) => {
      const s = group(g, x, 0, z);
      [[0, 1.2, '#39406f'], [1.2, 1.45, GOLD_D], [1.45, 2.7, '#2e335e'], [2.7, DR, '#e8ddc4']].forEach(([a, b, c]) => mesh(s, a ? new THREE.RingGeometry(a, b, 36) : new THREE.CircleGeometry(b, 24), G.flatMat(c), 0, .03, 0).rotation.x = -Math.PI / 2);
      model(s, b => { for (let q = 0; q < 24; q++) { const a = q / 24 * TAU; b.box(Math.sin(a) * (DR - .1), -.4, Math.cos(a) * (DR - .1), .86, .8, .4, q % 2 ? '#efe6d2' : '#cfc4b4', 'plain', 0, a); } b.box(0, -.7, 0, 3.6, .5, 3.6, '#b8ab98', 'stone'); }, { see: true });
      const red = mesh(s, G.geo.disc, soft('#ff2a3a', .45, false), 0, .09, 0); red.rotation.x = -Math.PI / 2; red.scale.setScalar(DR - .1); red.visible = false;
      return { s, red, x, z };
    });
    G.links = LINKS.map(([a, b]) => {
      const [ax, az] = DISC[a], [bx, bz] = DISC[b], len = Math.hypot(bx - ax, bz - az) - DR * 2 + .9;
      return model(g, (bd, l) => { bd.box(0, -.12, 0, 1.9, .24, len, SILVER, 'metal'); l.box(0, .02, 0, .2, .03, len, '#ffffff'); for (const s of [-1, 1]) bd.box(s * .95, .02, 0, .18, .2, len, GOLD, 'metal'); }, { x: (ax + bx) / 2, z: (az + bz) / 2, see: true });
    });
    G.links.forEach((m, i) => { const [a, b] = LINKS[i]; m.rotation.y = Math.atan2(DISC[b][0] - DISC[a][0], DISC[b][1] - DISC[a][1]); });
    g.visible = false; return g;
  }

  /* 4. BOTTOMS UP ----------------------------------------------------- */
  // he lifts the plate and tips it; sugar cubes come down the slope; climb to the thumb that is doing the tipping
  const TCYC = 7, TDIR = [[-1, 0], [1, 0], [0, 1]], TH = 4, PEGS = [[-6, -2.5], [6, -2.5], [0, 1.5], [-6.5, 6], [6.5, 6]];
  const dirAt = c => { let i = Math.floor(rnd(S.seed, 99) * 3); for (let j = 1; j <= c; j++) i = (i + 1 + Math.floor(rnd(S.seed + 2, j) * 2)) % 3; return TDIR[i]; };
  const tiltAt = t => { if (t < 0) return [0, 0]; const c = Math.floor(t / TCYC), k = ease((t - c * TCYC) / 1.4), a = c ? dirAt(c - 1) : [0, 0], b = dirAt(c); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; };
  const tiltY = (x, z, v) => liftOf() + TH * Math.max(0, RAD * Math.hypot(v[0], v[1]) - x * v[0] - (z - CZ) * v[1]) / (2 * RAD);
  const cube = t => { const j = Math.floor((t - 2.5) / 3.2); if (j < 0) return null; const u = t - 2.5 - j * 3.2, d = dirAt(Math.floor((2.5 + j * 3.2 + 1.3) / TCYC)); return u > 2.9 ? null : { u, d, s: (rnd(S.seed + 5, j) - .5) * 17, at: -12 + Math.max(0, u - 1.3) * 15, live: u >= 1.3 }; };

  function buildTip() {
    const g = group(G.act);
    G.pegs = PEGS.map(([x, z], k) => model(g, (b, l) => {
      if (k === 2) { b.box(0, .5, 0, 2, 1, 2, '#ffd23d'); for (const [px, py] of [[-.5, .6], [.4, .4]]) b.box(px, py, 1.02, .34, .34, .06, '#c89018'); }
      else if (k < 2) { b.box(0, .9, 0, .5, 1.8, .4, SILVER, 'metal'); b.box(0, 1.8, 0, 1.9, .3, .4, SILVER_D, 'metal'); for (const px of [-.75, -.25, .25, .75]) b.box(px, 2.3, 0, .22, .9, .25, SILVER, 'metal'); l.box(0, .06, 0, 2, .08, 2, '#5cff8a'); }
      else { ball(b, 0, .8, 0, .9, '#b0602c', 'stone'); l.box(0, .06, 0, 2, .08, 2, '#5cff8a'); }
    }, { x, z, see: true }));
    G.cubeBox = model(g, (b, l) => { b.box(0, .9, 0, 2.2, 1.8, 2.2, '#ffffff', 'snow'); l.box(0, 1.82, 0, 1.4, .05, 1.4, '#dff0ff'); for (const s of [-1, 1]) l.box(s * .45, 1.1, 1.12, .3, .3, .05, '#3a2a4a'); }, { see: true });
    G.cubeWarn = flatBox(g, '#ff5a3a', .45, true);
    G.slope = model(g, (b, l) => { for (const [z, w] of [[0, 1.5], [1.6, 1.1], [3.2, .8]]) for (const s of [-1, 1]) l.box(s * w * .45, 0, z - s * 0 - .4, w, .12, .45, '#ffe14d', 'plain', 0, s * .75); });
    g.visible = false; return g;
  }

  /* what each set piece does. danger() is a pure question so it can be drawn, judged and tested the same way */
  const ACTS = [null,
    { key: 'belly', title: 'DOWN THE HATCH', sub: 'Break his tummy knots', sky: '#2a0414', intro: 3.6, steps: KNOTS.length, cam: { dist: 17, pitch: .92, lift: .2 },
      need: k => KNOTS[k]?.[2] ?? 1,
      say: ['nib-a1', 'Nib', 'We are INSIDE him. Bonk the lumpy bits till he coughs!', '#7dff8a'],
      target: (t, k) => ({ x: KNOTS[k][0], z: KNOTS[k][1], r: 2.3, y: 4.4 }),
      danger(x, z, t) {
        const { c, u, side } = tide(t);
        if (u >= 1.8 && u < 3.4 && inSide(side, x, z)) return { dmg: 11, tag: 'acid', st: 'burn', knock: 0 };
        const r = roller(t); if (r && r.v >= 0 && Math.abs(z - r.z) < 1.4 && Math.abs(x - r.x) < 1.5) return { dmg: 15, tag: 'roll', st: 'flat', dx: r.dir, dz: 0, knock: 10 };
        const q = squeeze(t); if (q && q.v >= 0 && q.r > .6 && Math.abs(Math.hypot(x, z - CZ) - q.r) < .65) return { dmg: 13, tag: 'ring', st: 'goo' };
        if (t > 55 && t % 2.4 < .3) return { dmg: 9, tag: 'gut', knock: 0 };    // he is digesting you now: hurry
        return null;
      },
      drift(dt) {
        const me = ctx.me, at = S.at;
        if (me.dead > 0) return;
        if (!S.end && at < 1.6) { const dx = -me.x, dz = -9 - me.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d, ramp(at, .2, 1.5) * 11 * dt); me.x += dx / d * v; me.z += dz / d * v; }
        else if (!S.end || S.at - S.end < .3) keepIn(11.1);
      },
      enter() { put(clamp(ctx.me.x, -5, 5), 8.5, 1.5); },
      leave() { put(clamp(ctx.me.x, -7, 7), 8.5, 1.8); ctx.me.vy = 8; ctx.me.y += .05; },
      pose(P, at) {
        if (S.end) { const k = 1 - ramp(at - S.end, 1.2, 1.8); P.hy = lerp(P.hy, 5.5, k); P.hz = lerp(P.hz, -12, k); P.jaw = lerp(P.jaw, 1.05, k); P.dizzy = 1; return; }
        const k = ramp(at, 0, .8); P.hy = lerp(P.hy, 5.2, k); P.hz = lerp(P.hz, -12.5, k); P.jaw = lerp(P.jaw, 1.12, k); P.pitch = lerp(P.pitch, .04, k); P.brow = k;
        reach(P.l, -10.5, 1, -9, k); reach(P.r, 11, 3, -9, k);
      },
      frame(dt, t) {
        G.knots.forEach((n, k) => {
          n.visible = k >= S.step && !(k >= 3 && S.step < k);
          n.scale.setScalar(k === S.step ? 1 + Math.sin(L.clock * 6) * .06 : .8);
        });
        const on = t > -1 && !S.end, T = tide(Math.max(0, t)), r = on && t >= 0 ? roller(t) : null, q = on && t >= 0 ? squeeze(t) : null;
        G.tidePlane.visible = G.tideWarn.visible = G.rollWarn.visible = G.rollBall.visible = G.squeeze.visible = false;
        if (on && t >= 0 && T.u < 3.4) {
          const [x, z, w, d] = [[-6.2, CZ, 11.4, 23], [6.2, CZ, 11.4, 23], [0, CZ - 6.2, 23, 11.4], [0, CZ + 6.2, 23, 11.4]][T.side];
          if (T.u >= 1.8) lay(G.tidePlane, x, .12 + Math.sin(L.clock * 8) * .03, z, w, d);
          else if (T.u > .2) { lay(G.tideWarn, x, .1, z, w, d); G.tideWarn.material.opacity = .12 + T.u * .1 + Math.sin(L.clock * 14) * .08; }
        }
        if (r) { if (r.v < 0) { lay(G.rollWarn, 0, .14, r.z, 23, 2.8); G.rollWarn.material.opacity = .25 + (r.v + 1.4) * .25; } else { G.rollBall.visible = true; G.rollBall.position.set(r.x, 1.3, r.z); G.rollBall.rotation.z -= dt * r.dir * 10; } }
        if (q) { G.squeeze.visible = true; G.squeeze.scale.setScalar(Math.max(.4, q.r)); G.squeeze.material.opacity = q.v < 0 ? .25 + .3 * Math.abs(Math.sin(L.clock * 10)) : .95; }
        if (on && Math.random() < dt * 9) { const a = rand(0, TAU), d = rand(11.5, 16); ctx.emit(Math.sin(a) * d, .2, CZ + Math.cos(a) * d, ['#eaff6a', '#c8d83a'], { n: 3, speed: .5, up: 4, g: 2, life: .8, size: .26 }); }
      } },

    { key: 'spin', title: 'THE TABLECLOTH', sub: 'Bonk his hand as you go by', sky: '#4a1038', intro: 3.2, steps: 3, cam: { dist: 17, pitch: 1, lift: 0 },
      need: () => 5,
      say: ['nib-a2', 'Nib', 'He is SPINNING us! Steer for the green gaps!', '#7dff8a'],
      target: t => t - L.brokeAt < 5 ? null : { x: HAND[0], z: HAND[1], r: 2.3, y: 4.4, arm: 0 },
      danger(x, z, t) {
        const r = Math.hypot(x, z - CZ), a = Math.atan2(x, z - CZ);
        if (r < 2.9) return { dmg: 9, tag: 'candle', st: 'burn', dx: x / (r || 1), dz: (z - CZ) / (r || 1), knock: 12 };
        if (t > 1.5) { const list = fenceAt(t); for (let k = 0; k < list.length; k++) if (Math.abs(wrap(a - list[k])) * r < .55 && Math.abs(r - gapOf(k, Math.floor(t / PASS))) > 2.1) return { dmg: 14, tag: 'fence' + k, dx: x / r, dz: (z - CZ) / r, knock: 5 }; }
        return null;
      },
      drift(dt, t) {
        const me = ctx.me; if (me.dead > 0 || t < 0 || S.end) return;
        const w = spinW(t), x = me.x, z = me.z - CZ;
        let r = Math.hypot(x, z), a = Math.atan2(x, z) + w * dt;
        const against = (me.vx * Math.cos(a) - me.vz * Math.sin(a)) * Math.sign(w);   // you cannot out-run a moving cloth
        if (against < 0 && Math.abs(w) > .2 && me.dodgeT <= 0) a -= against * .65 * dt / Math.max(3, r) * Math.sign(w);
        r += Math.abs(w) * .9 * dt;                 // flung slowly outward
        if (r > 12.6) { hurtBy({ dmg: 14, tag: 'fling' }); ctx.floatText(me.x, 2, me.z, 'FLUNG!', '#ffffff'); r = 6; a += .5; }
        me.x = Math.sin(a) * r; me.z = CZ + Math.cos(a) * r;
        const seg = Math.floor(t / SEG); if (seg && seg !== L.seg) { L.seg = seg; status('butter', 2.2); }
      },
      enter() {}, leave() {},
      pose(P, at) {
        const k = S.end ? 1 - ramp(at - S.end, 0, 1.2) : ramp(at, 0, 1.4), yank = ramp(at, 2.2, 2.5) * (1 - ramp(at, 2.8, 3.2));
        reach(P.l, HAND[0] - 1.4 * yank, 1.3, HAND[1] - .8, k); reach(P.r, 10 + Math.sin(L.clock * 4) * 1.5, 8 + 5 * yank, -13, k); aim(P.spoon, .5, .8, -.1, k);
        P.lyaw = lerp(P.lyaw, .1, k); P.hy += 2.4 * k; P.pitch += .22 * k; P.jaw += .25 * k + Math.max(0, Math.sin(L.clock * 7)) * .15 * k; P.brow = k; P.lean += .08 * k;
      },
      frame(dt, t) {
        const on = t >= 0 && !S.end, w = on ? spinW(t) : 0;
        L.theta += w * dt; G.plate.rotation.y = L.theta; G.spinner.visible = S.at > 2.2 && !(S.end && S.at - S.end > 1);
        const list = on ? fenceAt(t) : [], pass = Math.floor(Math.max(0, t) / PASS), left = PASS - (t - pass * PASS);
        G.fences.forEach((q, k) => {
          q.f.visible = k < list.length;
          if (!q.f.visible) return;
          q.f.rotation.y = list[k];
          const g = gapOf(k, pass), n = gapOf(k, pass + 1), rise = ramp(t, 0, 1.4);
          q.posts.forEach((p, i) => { const open = Math.abs(3.4 + i - g) < 2.1; p.position.y += ((open ? -3.5 : (rise - 1) * 3.5) - p.position.y) * Math.min(1, dt * 14); });
          lay(q.bad, 0, .2, 8.1, 1.2, 10.4); lay(q.good, 0, .24, g, 2, 3.8); q.next.visible = false;
          if (left < 1.8 && n !== g) { lay(q.next, 0, .28, n, 3.8 - left, 3.8); q.next.material.opacity = .35 + .35 * Math.abs(Math.sin(L.clock * 12)); }
        });
        const flip = on && (SEG - t % SEG) < 2;
        G.flipArrow.visible = flip && Math.sin(L.clock * 12) > -.3;
        G.flipArrow.rotation.y = (Math.floor(t / SEG) + 1) % 2 ? Math.PI : 0;
        if (flip && L.flipSaid !== Math.floor(t / SEG)) { L.flipSaid = Math.floor(t / SEG); ctx.callout('OTHER WAY!'); tone(300, 900, .5, 'square', .14); }
        if (on && Math.random() < dt * 20) { const a = rand(0, TAU); ctx.emit(Math.sin(a) * 13.4, .3, CZ + Math.cos(a) * 13.4, ['#ffffff', CLOTH], { n: 2, speed: 2, up: 1, g: 0, life: .4, size: .2 }); }
      } },

    { key: 'saucers', title: 'HE SERVES THE TABLE', sub: 'Red saucers get eaten. Roll the gaps', sky: '#10062a', intro: 3.4, steps: 3, cam: { dist: 18, pitch: .95, lift: 0 },
      need: () => 4,
      say: ['nib-a3', 'Nib', 'He is EATING THE FLOOR! Get off the red ones!', '#7dff8a'],
      target(t) { if (t < 0) return null; const { c, u } = cyc(t); if (u < 2.3 || u > 5.3 || c === cyc(Math.max(0, L.brokeAt)).c && L.brokeAt >= 0) return null; const [x, z] = DISC[handDisc(c)]; return { x, z: z - 1.1, r: 2.1, y: 4.4, arm: 0, gy: liftOf() }; },
      danger(x, z, t) {
        if (!supported(x, z, t)) return { dmg: 15, tag: 'fall', fall: true };
        return null;
      },
      soon: (x, z, t) => { const d = discUnder(x, z); if (d < 0) return false; const { c, u } = cyc(t); return u < 2.2 && grabbed(c).includes(d); },
      drift(dt, t) {
        const me = ctx.me; if (me.dead > 0 || t < 0 || S.end) { L.air = 0; return; }
        const d = discUnder(me.x, me.z), over = supported(me.x, me.z, t);
        L.air = over || me.dodgeT > 0 || me.y > liftOf() + .4 ? 0 : L.air + dt;
        const eaten = d >= 0 && gone(d, t) && !over && me.y < liftOf() + 1;
        if (eaten || L.air > .14) {
          const k = nearestDisc(me.x, me.z, t), snatch = eaten && cyc(t).u < 2.6;
          ctx.emit(me.x, .2, me.z, ['#ff8a1f', '#ffd23d'], { n: 24, speed: 4, up: 9, size: .3 }); ctx.floatText(me.x, 2, me.z, snatch ? 'CHOMP!' : 'SPLASH!', '#ffffff'); tone(500, 70, .4, 'sawtooth', .16);
          hurtBy({ dmg: snatch ? 24 : 15, tag: 'fall', knock: 0 });
          put(DISC[k][0], DISC[k][1], 1); me.vy = 5; me.y = liftOf() + .05; L.air = 0;
        }
      },
      after() { if (L.entered) standOn(liftOf()); },
      enter() { const me = ctx.me; if (discUnder(me.x, me.z) < 0) { const k = nearestDisc(me.x, me.z, -1); put(DISC[k][0], DISC[k][1], 1.2); } },
      leave() {},
      pose(P, at) {
        const t = at - this.intro, k = S.end ? 1 - ramp(at - S.end, 0, 1.2) : ramp(at, 0, 1);
        if (t < 0) { const up = ramp(at, .3, 1.6), down = clamp((at - 2.3) / .2, 0, 1); for (const [h, s] of [[P.l, -1], [P.r, 1]]) { reach(h, s * 8, 13, -8, up); reach(h, s * 5, 1.3, -4, down); } P.jaw += .6 * up; P.brow = up; return; }
        const { c, u } = cyc(t), [x, z] = DISC[handDisc(c)], on = ramp(u, 1.5, 2.3) * (1 - ramp(u, 5.1, 5.4)) * k, chew = u > 2.3 && u < 4.8 ? Math.abs(Math.sin(u * 9)) : 0;
        reach(P.l, x, liftOf() + 1.4 + (1 - ramp(u, 1.8, 2.3)) * 6, z - 1.8, on); reach(P.r, 9, 11, -12, k); aim(P.spoon, .3, 1, -.2, k);
        P.hy += .6 * k; P.jaw += chew * .7 * k; P.pitch += .1 * k; P.brow = k;
      },
      frame(dt, t) {
        const out = S.end && S.at - S.end > .9, broken = S.at > 2.45 && !out;
        G.act.children[2].visible = broken; G.plate.visible = !broken; 
        if (!broken) return;
        const T = S.end ? -1 : t, { c, u } = cyc(Math.max(0, T)), mine = T >= 0 ? grabbed(c) : [];
        G.head.updateMatrixWorld(true); v1.set(0, -1, 3); G.head.localToWorld(v1);
        G.saucers.forEach((q, k) => {
          const hit = mine.includes(k), lift = hit ? ramp(u, 2.2, 3.1) * (1 - ramp(u, 4.3, 4.8)) : 0;
          q.s.position.set(lerp(q.x, v1.x, lift), lerp(liftOf(), v1.y, lift) + (hit && u < 2.2 ? Math.sin(L.clock * 45) * .07 : 0), lerp(q.z, v1.z, lift));
          q.s.scale.setScalar(1 - lift * .55); q.s.rotation.z = lift * (q.x < 0 ? .7 : -.7);
          q.red.visible = hit && u < 2.2; if (q.red.visible) q.red.material.opacity = .42 + .3 * Math.sin(L.clock * (8 + u * 6));
        });
        G.links.forEach((m, i) => {
          const now = linked(i, T), leaving = now && u > SCYC - 1.4 && !linked(i, T + 1.5);
          m.visible = now && !(leaving && Math.sin(L.clock * 22) < 0); m.position.y = liftOf();
        });
      } },

    { key: 'tip', title: 'BOTTOMS UP', sub: 'Climb to the thumb. Forks hold you', sky: '#2a0838', intro: 3, steps: 1, cam: { dist: 18, pitch: .9, lift: 0 },
      need: () => 9,
      say: ['nib-a4', 'Nib', 'He is tipping us in! Hide above the forks, then climb!', '#7dff8a'],
      target(t) { if (t < 0) return null; const c = Math.floor(t / TCYC), u = t - c * TCYC; if (u < 1.5 || u > TCYC - .3) return null; const d = dirAt(c), x = -d[0] * 10.4, z = CZ - d[1] * 10.4; return { x, z, r: 2.5, y: 4.4, arm: d[0] < 0 ? 1 : 0, gy: tiltY(x, z, tiltAt(t)) }; },
      danger(x, z, t) {
        const q = cube(t);
        if (q && q.live && Math.abs(-x * q.d[1] + (z - CZ) * q.d[0] - q.s) < 1.45 && Math.abs(x * q.d[0] + (z - CZ) * q.d[1] - q.at) < 1.35) return { dmg: 16, tag: 'cube', st: 'flat', dx: q.d[0], dz: q.d[1], knock: 12 };
        const v = tiltAt(t), m = Math.hypot(v[0], v[1]);
        if (m > .7 && (x * v[0] + (z - CZ) * v[1]) / m > 11.7) return { dmg: 22, tag: 'brim', rim: true };
        return null;
      },
      drift(dt, t) {
        const me = ctx.me; if (me.dead > 0 || t < 0 || S.end) return;
        const v = tiltAt(t);
        me.x += v[0] * 2.5 * dt; me.z += v[1] * 2.5 * dt;
        for (const [px, pz] of PEGS) { const dx = me.x - px, dz = me.z - pz, d = Math.hypot(dx, dz); if (d < 1.25 && me.dodgeT <= 0) { me.x = px + dx / (d || 1) * 1.25; me.z = pz + dz / (d || 1) * 1.25; } }
        keepIn(13);
        const m = Math.hypot(v[0], v[1]);
        if (m > .7 && (me.x * v[0] + (me.z - CZ) * v[1]) / m > 11.7) {
          hurtBy({ dmg: 22, tag: 'brim', knock: 0 });
          ctx.floatText(me.x, 2, me.z, 'OVER THE BRIM!', '#ffffff'); tone(600, 80, .5, 'sawtooth', .16);
          put(-v[0] / m * 6 + rand(-2, 2) * Math.abs(v[1]), CZ - v[1] / m * 6 + rand(-2, 2) * Math.abs(v[0]), 1.2); me.vy = 5; me.y = tiltY(me.x, me.z, v) + .05;
        }
      },
      after() { standOn(tiltY(ctx.me.x, ctx.me.z, S.end ? [0, 0] : tiltAt(playT()))); },   // the floor under it is flat
      enter() {}, leave() {},
      pose(P, at) {
        const t = at - this.intro, v = S.end ? [0, 0] : tiltAt(t), k = S.end ? 1 - ramp(at - S.end, 0, 1.2) : ramp(at, 0, 1.4);
        const d = dirAt(Math.max(0, Math.floor(t / TCYC))), side = d[0] < 0 ? P.r : P.l, other = side === P.r ? P.l : P.r;
        const hx = -d[0] * 11.6, hz = d[1] ? CZ - 11.6 : CZ - .8;
        reach(side, hx, .9 + tiltY(hx, hz, v), hz, k); reach(other, other === P.l ? -17 : 17, 9, -16, k); aim(P.spoon, .8, .6, -.1, k);
        P.hy += 1.5 * k; P.hz += 1.5 * k; P.jaw += .7 * k; P.pitch += .18 * k; P.brow = k; P.roll += (v[0]) * .25 * k;
      },
      frame(dt, t) {
        const on = t >= 0 && !S.end, v = on ? tiltAt(t) : [0, 0], p = G.plate;
        v2.set(v[0] * TH / (2 * RAD), 1, v[1] * TH / (2 * RAD)).normalize(); p.quaternion.setFromUnitVectors(yAxis, v2); p.position.y = liftOf() + TH * Math.hypot(v[0], v[1]) / 2;
        G.pegs.forEach((m, k) => { const [x, z] = PEGS[k]; m.position.y = tiltY(x, z, v) - (1 - ramp(S.at, 1.4, 2.4)) * 3; });
        const q = on ? cube(t) : null;
        G.cubeBox.visible = !!(q && q.live); G.cubeWarn.visible = false; G.slope.visible = false;
        if (q) {
          const side = [-q.d[1], q.d[0]], along = a => [side[0] * q.s + q.d[0] * a, CZ + side[1] * q.s + q.d[1] * a];
          if (!q.live) {
            const [x, z] = along(0); lay(G.cubeWarn, x, 0, z, 2.8, 24, Math.atan2(q.d[0], q.d[1])); G.cubeWarn.position.y = tiltY(x, z, v) + .12;
            G.cubeWarn.rotation.order = 'YXZ'; G.cubeWarn.rotation.x = Math.atan(TH * (v[0] * q.d[0] + v[1] * q.d[1]) / (2 * RAD)); G.cubeWarn.material.opacity = .2 + q.u * .25;
          } else { const [x, z] = along(q.at); G.cubeBox.position.set(x, tiltY(x, z, v), z); G.cubeBox.rotation.y = Math.atan2(q.d[0], q.d[1]); G.cubeBox.visible = q.at < 12.5; }
        }
        if (on) {                                    // chevrons say which way the floor is about to go
          const c = Math.floor(t / TCYC), left = TCYC - (t - c * TCYC), d = left < 2 ? dirAt(c + 1) : null;
          if (d && Math.sin(L.clock * 12) > -.3) { G.slope.visible = true; G.slope.position.set(d[0] * 3, tiltY(d[0] * 3, CZ + d[1] * 3, v) + .25, CZ + d[1] * 3); G.slope.rotation.y = Math.atan2(d[0], d[1]); }
        }
      } }
  ];
  const needFor = (a, k) => Math.round(ACTS[a].need(k) * (1 + .38 * (goblins() - 1)));

  function buildActs() {
    G.act = group(G.root.parent);                 // outside G.root, so the world can vanish while we are inside him
    buildBelly(); buildSpin(); buildSaucers(); buildTip(); buildLake();
    G.root.parent.add(G.mark);
  }

  function startAct(b, k) {                       // host
    S.act = k; S.at = 0; S.end = 0; S.step = 0; S.hits = 0; S.move = 0; S.t = 0; S.seq = (S.seq + 1) % 100000; S.spent = 0;
    S.seed = 1 + (Math.random() * 9999 | 0);
    if (k === 1 && L.allies.tongue) S.step = 1;
    S.need = needFor(k, S.step); L.actHp = b.hp;
  }
  function countHit() {                           // host: blows, not damage, so no weapon can skip a set piece
    if (!playing() || !ACTS[S.act].target(playT(), S.step)) return;
    const n = goblins();                          // a small bucket: mates may strike together, a very fast weapon gains nothing
    L.bucket = Math.min(n + 1, (L.bucket ?? 1) + (L.clock - (L.bucketAt ?? 0)) * 2.8 * n); L.bucketAt = L.clock;
    if (L.bucket < 1) return;
    L.bucket--; S.hits++;
    if (S.hits < S.need) return;
    S.hits = 0; S.step++;
    if (S.step >= ACTS[S.act].steps) { S.step = ACTS[S.act].steps - 1; S.end = S.at; } else S.need = needFor(S.act, S.step);
  }
  function endAct(b) {                            // host: back to the table, a bowl of soup each, and the next course
    const done = S.act;
    S.act = 0; S.at = 0; S.end = 0; S.step = 0; S.hits = 0; S.chapter = done; S.seq = (S.seq + 1) % 100000; L.deck = []; L.cool = 1.6; L.winFloor = null;
    ctx.drop?.(0, 5, Array(goblins() > 1 ? Math.min(6, goblins() + 2) : 1).fill(40));
    const phase = done >= 2 ? 3 : 2;
    if (phase > S.phase) { S.phase = phase; S.trans = TR[phase]; L.lastT = 0; }
  }

  // every device: the set piece itself, after the pose, so meshes agree with the head
  function stepAct(b, dt) {
    const a = S.act, A = ACTS[a] ?? null;
    if (a !== L.act) {                            // entering or leaving, however we got there
      if (L.act) { ACTS[L.act].leave(); resetArena(); }
      L.act = a; L.entered = false; L.brokeAt = -99; L.seg = 0; L.theta = 0; L.air = 0; L.ended = false; L.flipSaid = 0; L.stepSeen = S.step; L.hitsSeen = S.hits;
      if (a) { ctx.banner(A.title, A.sub, '#ffc83d'); talk(...A.say); tone(60, 240, 1.4, 'sawtooth', .22); ctx.shake(.7); if (S.at > A.intro) L.entered = true; }
    }
    if (!a) return;
    const t = playT(), me = ctx.me;
    const k = A.key, swap = k === 'belly' ? 1.6 : A.intro - .9;
    if (!L.entered && S.at >= swap) { L.entered = true; A.enter(); ctx.flash(k === 'belly' ? '#3a0414' : '#ffffff'); ctx.shake(1); thud(me.x, me.z, .5, false); }
    A.drift(dt, t);
    if (playing()) { const d = A.danger(me.x, me.z, t); if (d && !d.fall && !d.rim) hurtBy(d); }
    A.after?.();
    if (k === 'belly') {
      const within = S.at >= 1.6 && !(S.end && S.at - S.end > .3);
      G.act.children[0].visible = within; G.root.visible = !within;
      const stage = stageOf(); if (within) { if (stage.background?.isColor) stage.background.set(A.sky); stage.fog?.color.set(A.sky); }
    }
    if (k === 'spin') G.act.children[1].visible = S.at > 2.2 && !S.end;
    if (k === 'tip') G.act.children[3].visible = S.at > 1.4 && !S.end;
    A.frame(dt, t);
    G.lake.visible = (k === 'saucers' && S.at > 2.45 && !(S.end && S.at - S.end > .9)) || (k === 'tip' && S.at > 1.3 && !(S.end && S.at - S.end > 1.4));
    if (G.lake.visible) G.lakeSwirl.rotation.y = L.clock * .25;
    if (S.step !== L.stepSeen) {                  // something just burst
      L.brokeAt = t;
      if (k !== 'belly') ctx.floatText(k === 'spin' ? HAND[0] : me.x, 4, k === 'spin' ? HAND[1] : me.z, k === 'spin' ? 'A FINGER SLIPS!' : 'HE LOSES HIS GRIP!', '#ffffff');
      const [x, z] = k === 'belly' ? KNOTS[L.stepSeen] ?? [0, 0] : k === 'spin' ? HAND : [0, CZ];
      ctx.emit(x, 1.5, z, ['#eaff6a', '#ff8ab8', '#ffffff'], { n: 60, speed: 9, up: 8, size: .34 }); thud(x, z, .5, false); tone(700, 120, .4, 'square', .16);
      if (k === 'belly' && L.stepSeen === 3) talk('bowl', 'Nib', 'The door bowl. Cracked, and he kept it all this time.', '#7dff8a');
      if (k === 'belly' && S.step < 5) ctx.floatText(KNOTS[S.step][0], 4, KNOTS[S.step][1], KNOTS[S.step][3], '#ffe14d');
      L.stepSeen = S.step;
    }
    if (S.hits !== L.hitsSeen) {
      L.hitsSeen = S.hits;
      if (k === 'spin' && S.hits % 3 === 2) talk('chair' + S.hits, 'Grandma Gristle', ['Hang on! Chef Crumb has got one corner!', 'That is Farmer Posy on the hem! Pull!', 'Both armies are sitting on it! HA!'][(S.hits / 3 | 0) % 3], '#ffc83d');
      const tg = A.target(t, S.step); if (tg) ctx.floatText(tg.x, (tg.gy ?? 0) + 3.4, tg.z, Math.max(0, S.need - S.hits) + ' MORE!', '#ffe14d');
    }
    if (S.end && !L.ended) { L.ended = true; ctx.flash('#ffffff'); ctx.shake(1.2); tone(120, 500, .5, 'sawtooth', .24); ctx.callout(['', 'PTOOIE!', 'HE LET GO!', 'HE DROPPED IT!', 'DOWN IT GOES!'][a]); }
  }
  function resetArena() {
    G.root.visible = true; G.lake.visible = false; G.act.children.forEach(c => c.visible = false);
    G.plate.visible = true; G.plate.position.set(0, 0, CZ); G.plate.quaternion.identity(); G.spinner.visible = false; L.theta = 0;
  }

  /* ---------- the pose ---------- */
  const V = () => new THREE.Vector3();
  const v1 = V(), v2 = V(), v3 = V(), zAxis = new THREE.Vector3(0, 0, 1), yAxis = new THREE.Vector3(0, 1, 0);
  function idlePose(t, rise) {
    const near = ctx.party().filter(q => q.alive).reduce((b, q) => !b || q.z < b.z ? q : b, null) ?? { x: 0, z: 6 };
    const P = {
      bx: 0, by: 0, bz: BZ, lean: Math.sin(t * .9) * .02, twist: Math.sin(t * .45) * .05, size: 1.1 + rise * .12, rise,
      hx: Math.sin(t * .55) * .7, hy: 9.3 + rise * 2.7 + Math.sin(t * 1.5) * .25, hz: -16.6, pitch: .16, yaw: 0, roll: Math.sin(t * .7) * .04, jaw: .14 + Math.max(0, Math.sin(t * 1.5)) * .07, tongue: 0, puff: 0, brow: 0,
      l: { x: -10.6 - rise, y: 1 + rise * 4 + Math.max(0, Math.sin(t * 2.6)) * (Math.sin(t * .5) > .6 ? .7 : 0), z: -15 }, r: { x: 11.2 + rise, y: 3.8 + rise * 3.5 + Math.sin(t * 1.1) * .4, z: -15.5 },
      lyaw: .25, ryaw: -.25, lpitch: 0, rpitch: 0, spoon: new THREE.Vector3(.16 + Math.sin(t * .8) * .06, 1, .14), fork: new THREE.Vector3(0, 1, .2), forkOn: false, long: 1,
      salt: 0, shake: 0, spin: 0, gape: rise * .55, heart: 0, dizzy: 0, lookX: near.x, lookZ: near.z
    };
    P.il = { ...P.l }; P.ir = { ...P.r };
    return P;
  }

  function transitionPose(P, t) {
    if (S.phase === 2) {                           // SECONDS! fists on the table, then a roar
      const up = ramp(t, 0, .6), slam = ramp(t, .7, .85), roar = ramp(t, 1.2, 1.7) * (1 - ramp(t, 3.3, 4));
      for (const [h, s] of [[P.l, -1], [P.r, 1]]) { h.y += 9 * up * (1 - slam); h.x -= s * 2 * up * (1 - ramp(t, 3, 4)); h.z += 2 * slam * (1 - ramp(t, 3, 4)); }
      P.hy += 2.2 * roar - 1.5 * slam * (1 - ramp(t, 1, 1.4)); P.hz += 1.5 * roar; P.pitch -= .34 * roar; P.jaw += .9 * roar; P.lean -= .12 * roar; P.brow = ramp(t, .5, 1.2); P.hx += tremble(t, .18 * roar); aim(P.spoon, .3, 1, .5, roar);
    } else {                                       // the table flip
      const grab = ramp(t, 0, .9), flip = ramp(t, 1.1, 1.6), roar = ramp(t, 2.4, 3) * (1 - ramp(t, 4.3, 5));
      for (const [h, s] of [[P.l, -1], [P.r, 1]]) { reach(h, s * 9, -.5 + tremble(t, grab * (1 - flip) * .25), -12, grab * (1 - flip)); reach(h, s * 14, 17, -13, flip * (1 - ramp(t, 3, 4.4))); }
      P.lean += .16 * grab * (1 - flip) - .14 * flip * (1 - ramp(t, 3, 4)); P.hy -= 2 * grab * (1 - flip); P.hy += 1.6 * roar; P.jaw += .35 * grab * (1 - roar) + 1 * roar; P.pitch -= .3 * roar; P.brow = 1; P.hx += tremble(t, .2 * roar); aim(P.spoon, .8, .6, 0, flip * (1 - ramp(t, 3.4, 4.4))); P.gape = lerp(0, P.gape, ramp(t, 2.2, 3)) + .6 * roar;
    }
  }

  function introPose(P, k) {                        // k 0..1: hands seize the table, then he heaves up into view
    const grab = ease(k / .34), up = ease((k - .28) / .42), roar = ramp(k, .7, .82) * (1 - ramp(k, .95, 1));
    P.by = lerp(-22, P.by, up); P.hy = lerp(-9, P.hy, ease((k - .34) / .42)); P.hz = lerp(-20, P.hz, up);
    for (const [h, s] of [[P.l, -1], [P.r, 1]]) { const y = h.y, x = h.x; h.y = lerp(-8, lerp(8, 1, ease((k - .24) / .12)), grab); h.x = lerp(x * 1.25, x, up); if (s > 0) { h.y = lerp(h.y, y, up); h.y += 7 * roar; } h.z += 1.5 * (1 - up); }
    P.jaw += .85 * roar; P.pitch += -.3 * roar + .2 * (1 - up); P.brow = roar; P.hx += tremble(L.clock, .2 * roar); aim(P.spoon, -.25, 1, .5, roar);
  }

  function deathPose(P, d) {
    const k = ramp(d, 0, .7), swell = ramp(d, 1.2, 2.7);
    P.hy = lerp(P.hy, 12 + P.rise * 2, k) + Math.sin(d * 34) * .3; P.hx = Math.sin(d * 21) * .9 * k; P.hz = -15; P.pitch = lerp(P.pitch, -.3, swell); P.jaw = .25 + Math.abs(Math.sin(d * 11)) * .5 * (1 - swell) + swell * .9; P.puff = ramp(d, .2, 1.2) * (1 - swell); P.dizzy = d < 1.6 ? 1 : 0; P.tongue = .5 * (1 - swell); P.brow = 0;
    reach(P.l, -4, 7 + Math.sin(d * 25), -13, ramp(d, 0, .5) * (1 - swell)); reach(P.r, 4, 7 - Math.sin(d * 25), -13, ramp(d, 0, .5) * (1 - swell)); reach(P.l, -18, 16, -16, swell); reach(P.r, 18, 16, -16, swell); aim(P.spoon, .7, .7, 0, swell);
    P.size *= 1 + swell * .16; P.gape = Math.max(P.gape, swell * 1.3); P.lean = -.12 * swell + Math.sin(d * 30) * .03;
  }

  // two bones from shoulder to hand, elbow bowed up and out; the bones stretch as far as they must
  function solveArm(a, shoulder, h, size) {
    a.armour.position.copy(shoulder).add(v3.set(a.s * .5, 2 * size, .2)); a.armour.rotation.set(.12, 0, -a.s * .34); a.armour.scale.setScalar(size);
    v1.set(h.x, h.y, h.z);
    const d = shoulder.distanceTo(v1), bow = clamp(9 - d * .2, 3, 7);
    a.elbow.position.copy(shoulder).lerp(v1, .48); a.elbow.position.y += bow; a.elbow.position.x += a.s * (2 + bow * .4); a.elbow.scale.setScalar(size);
    a.upper.position.copy(shoulder); a.upper.lookAt(a.elbow.position); a.upper.scale.set(size, size, shoulder.distanceTo(a.elbow.position));
    a.fore.position.copy(a.elbow.position); a.fore.lookAt(v1); a.fore.scale.set(size, size, a.elbow.position.distanceTo(v1));
  }

  function applyPose(P, b, dt) {
    const t = L.clock, k = G.snap ? 1 : 1 - Math.exp(-22 * dt), q = G.cur;
    for (const key of ['bx', 'by', 'bz', 'lean', 'twist', 'size', 'hx', 'hy', 'hz', 'pitch', 'yaw', 'roll', 'jaw', 'tongue', 'puff', 'brow', 'lyaw', 'ryaw', 'lpitch', 'rpitch', 'long', 'gape', 'heart']) q[key] = G.snap || q[key] === undefined ? P[key] : q[key] + (P[key] - q[key]) * k;
    for (const [name, v] of [['l', P.l], ['r', P.r], ['spoon', P.spoon], ['fork', P.fork]]) { q[name] ??= { x: v.x, y: v.y, z: v.z }; q[name].x += (v.x - q[name].x) * k; q[name].y += (v.y - q[name].y) * k; q[name].z += (v.z - q[name].z) * k; }
    G.snap = false;
    const body = G.body, size = q.size;
    body.position.set(q.bx, q.by + P.rise * 1.7 - 1, q.bz); body.rotation.set(q.lean, q.twist, 0); body.scale.setScalar(size * (1 + q.puff * .02));
    body.updateMatrixWorld(true);
    G.bib.rotation.x = -.04 + Math.sin(t * 1.5) * .02 - q.lean * .5;
    const maw = q.gape; G.maw.visible = maw > .04; G.maw.scale.set(.85 + maw * .2, clamp(maw * (1 + Math.sin(t * 5) * .05), .05, 1.4), 1);
    G.bib.visible = maw < .3;
    // head and neck
    const head = G.head;
    head.position.set(q.hx, q.hy, q.hz); head.scale.set(size * (1.1 + q.puff * .1), size * (1.1 - q.puff * .03), size * 1.08);
    const look = P.dizzy ? 0 : Math.atan2(P.lookX - q.hx, P.lookZ - q.hz + 8);
    q.gazeYaw = (q.gazeYaw ?? 0) + (look - (q.gazeYaw ?? 0)) * Math.min(1, dt * 3);
    head.rotation.set(q.pitch, q.yaw + clamp(q.gazeYaw * .45, -.4, .4), q.roll);
    v2.set(0, 6.6, -.3); body.localToWorld(v2);
    v1.set(q.hx, q.hy - .6 * size, q.hz - 1.6 * size);
    G.neck.position.copy(v2); G.neck.lookAt(v1); G.neck.scale.set(size, size, v2.distanceTo(v1));
    G.jaw.rotation.x = clamp(q.jaw, 0, 1.15);
    G.tongue.scale.set(1 + q.tongue * .12, 1, 2.4 + q.tongue * 2.8); G.tongue.rotation.x = q.tongue * (.2 + Math.sin(t * 5) * .03) - clamp(q.jaw, 0, 1.15) * Math.min(1, q.tongue * 2.5);
    const angry = S.phase >= 2 && !(S.phase === 2 && S.trans > TR[2] - 1);
    const blink = Math.sin(t * .9) > .985 ? .12 : 1;
    for (const e of G.eyes) {
      e.white.visible = !angry; e.red.visible = angry;
      e.eye.scale.set(1 + (P.dizzy ? .1 : 0), P.dizzy ? .75 + Math.sin(t * 7 + e.eye.position.x) * .25 : blink * (1 - q.brow * .28), 1);
      e.pupil.position.set(P.dizzy ? Math.sin(t * 9) * .5 : clamp((P.lookX - q.hx) * .05, -.5, .5), P.dizzy ? Math.cos(t * 9) * .2 : clamp(-(q.hy - 6) * .03, -.14, .14), 0);
    }
    // crown forks jingle, then leave his head to orbit in the last course
    for (const p of G.prongs) {
      const a = t * (1.1 + P.spin * 4) + p.k * 1.256, lift = Math.max(P.rise * .85, P.spin);
      p.g.position.set(lerp(p.x, Math.sin(a) * 6.4, lift), lerp(p.y, -.4 + Math.sin(t * 2 + p.k) * .5, lift), lerp(p.z, Math.cos(a) * 3.8, lift));
      p.g.rotation.set(0, 0, -p.k * .2 * (1 - lift) + Math.sin(t * 2.3 + p.k * 2) * .05 + lift * Math.sin(a) * .5);
    }
    // arms
    const armed = S.act ? (playing() ? ACTS[S.act].target(playT(), S.step) : null) : S.move && !S.trans && !S.spent ? MOVES[S.move].weak(S.t) : null;
    for (const a of G.arms) {
      const h = a.s < 0 ? q.l : q.r, yaw = a.s < 0 ? q.lyaw : q.ryaw, pitch = a.s < 0 ? q.lpitch : q.rpitch;
      v2.set(a.s * 7.7, 6.3, -.3); body.localToWorld(v2);
      const shoulder = a.shoulder ??= V(); shoulder.copy(v2);
      solveArm(a, shoulder, h, size);
      a.hand.position.set(h.x, h.y, h.z); a.hand.rotation.set(pitch, yaw, 0); a.hand.scale.setScalar(size);
      a.fingers.rotation.x = a.s > 0 || P.forkOn ? .75 : .08 + Math.max(0, Math.sin(t * 2.6 + a.s)) * .14 + (P.salt ? .7 : 0);
      const lit = armed && (armed.arm === 2 || armed.arm === (a.s < 0 ? 0 : 1));
      a.gem.visible = !!lit; if (lit) { a.gem.rotation.y = t * 3; a.gem.scale.setScalar(1.3 + Math.sin(t * 9) * .2); }
    }
    G.spoon.position.set(q.r.x, q.r.y, q.r.z); v1.set(q.spoon.x, q.spoon.y, q.spoon.z).normalize(); G.spoon.quaternion.setFromUnitVectors(zAxis, v1); G.spoon.scale.set(size, size, size * q.long);
    G.fork.visible = P.forkOn; G.fork.position.set(q.l.x, q.l.y, q.l.z); v1.set(q.fork.x, q.fork.y, q.fork.z).normalize(); G.fork.quaternion.setFromUnitVectors(zAxis, v1);
    // the salt shaker leaves the table when he wants it
    const slot = G.slabs.find(s => s.g === G.shaker);
    if (P.rise === 0 && P.salt > 0) {
      G.shaker.position.set(lerp(slot.x, q.l.x, P.salt), lerp(slot.y, q.l.y - 1.2, P.salt), lerp(slot.z, q.l.z + 1.4, P.salt));
      G.shaker.rotation.set(2.5 * P.salt + P.shake * .25 * P.salt, 0, P.shake * .2 * P.salt); G.shaker.userData.held = true;
      if (P.shake > .6 && Math.random() < dt * 40) ctx.emit(G.shaker.position.x, G.shaker.position.y - 2, G.shaker.position.z + 1, ['#ffffff', '#dfeaff'], { n: 3, speed: 3, up: 0, g: 9, life: 1.1, size: .2 });
    } else if (G.shaker.userData.held && P.rise === 0) { G.shaker.userData.held = false; G.shaker.position.set(slot.x, slot.y, slot.z); G.shaker.rotation.set(0, 0, 0); }
    // the stew core
    const heart = G.heart; heart.visible = q.heart > .02;
    if (heart.visible) {
      v2.set(0, 1.5, 5); body.localToWorld(v2);
      heart.position.set(lerp(v2.x, S.ax, q.heart), lerp(v2.y, 1.9 + Math.sin(t * 3) * .25, q.heart) + Math.sin(q.heart * Math.PI) * 4, lerp(v2.z, S.az, q.heart));
      heart.scale.setScalar(.7 + q.heart * .4 + Math.pow(Math.abs(Math.sin(t * 4)), 6) * .18); G.heartSpin.rotation.y = t * 1.6;
    }
    // stars round a dizzy head
    G.dizzy.forEach((s, i) => {
      s.visible = !!P.dizzy;
      if (s.visible) { const a = t * 4 + i * TAU / 5; s.position.set(q.hx + Math.sin(a) * 5, q.hy + 5 + Math.sin(a * 2) * .5, q.hz + Math.cos(a) * 3); s.rotation.z = t * 5 + i; }
    });
  }

  /* ---------- sky, table, croutons, stream, orbit ---------- */
  const SKIES = ['', '#2a1244', '#571431', '#12062c'].map(c => c && new THREE.Color(c)), skyTmp = new THREE.Color();
  const soupAim = () => { const a = lerp(-.82, .82, clamp((S.t - 1.25) / 1.8, 0, 1)) * S.flip; return [Math.sin(a) * 9, mouthGate + Math.cos(a) * 9]; };
  function scenery(dt, b, rise, fall) {
    const t = L.clock, stage = stageOf();
    const mixTo = S.trans && S.phase > 1 ? ramp(TR[S.phase] - S.trans, .6, 2.6) : 1;
    skyTmp.copy(SKIES[Math.max(1, S.phase - (mixTo < 1 ? 1 : 0))]); if (mixTo < 1) skyTmp.lerp(SKIES[S.phase], mixTo);
    if (stage.background?.isColor) stage.background.copy(skyTmp);
    stage.fog?.color.copy(skyTmp);
    G.starMat.color.set(S.phase === 3 ? '#ffb8f0' : '#fff0d0');
    G.stars.rotation.y = Math.sin(t * .05) * .1; G.stars.rotation.z = S.phase === 3 ? Math.sin(t * .15) * .12 : 0;
    G.haloMoon.color.set(S.phase === 1 ? '#ff9a5a' : S.phase === 2 ? '#ff3a3a' : '#b06bff');
    const hot = S.phase >= 2;
    for (let i = 0; i < G.flames.length; i++) { const f = G.flames[i], s = (hot ? 1.7 : 1) + Math.sin(t * 11 + i * 2.1) * .14 + Math.sin(t * 23 + i) * .08; f.scale.set(s * (1 - Math.sin(t * 17 + i) * .08), s * (1 + Math.sin(t * 13 + i * 3) * .2), s); f.rotation.z = Math.sin(t * 5 + i) * .08; }
    G.haloMat.color.set(hot ? '#ff3a1f' : '#ff9a2e');
    G.veins.visible = hot && (S.phase === 3 || S.trans < TR[2] - 1.2) && Math.sin(t * 6) > -.75;
    // the table falls away
    for (const s of G.slabs) {
      const f = Math.max(0, fall * 2.4 - s.delay);
      if (f <= 0) { if (s.moved) { s.moved = false; s.g.position.set(s.x, s.y, s.z); s.g.rotation.set(0, 0, 0); s.g.visible = true; } continue; }
      s.moved = true;
      s.g.visible = f < 1.6;
      s.g.position.set(s.x * (1 + f * .25), s.y - f * f * 16 + Math.sin(Math.min(1, f * 2) * Math.PI) * 2.5, s.z + (s.z > 6 ? f * 4 : -f * 6));
      s.g.rotation.set(s.spin[0] * f * 4, s.spin[1] * f * 3, s.spin[2] * f * 4);
    }
    G.stew.visible = fall > 0 || S.phase === 3;
    G.funnel.forEach((g, i) => { g.visible = fall > i * .15; g.rotation.y = t * (.9 - i * .17) * (i % 2 ? -1 : 1); g.scale.setScalar(.3 + ramp(fall, i * .15, .7 + i * .1) * .7); });
    G.galaxy.visible = fall > .3; G.galaxy.rotation.z = -t * .12; G.galaxy.scale.setScalar(Math.max(.01, ramp(fall, .3, 1) * 1.45) * (b.dead > 1.2 ? 1 + ramp(b.dead, 1.2, 2.7) * .5 : 1));
    G.swirls.forEach((g, i) => { g.rotation.y = t * (.08 + i * .07); });
    if (S.phase === 3 && Math.random() < dt * 14) { const a = rand(0, TAU), d = rand(17, 27); ctx.emit(Math.sin(a) * d, -12, -6 + Math.cos(a) * d, ['#ff8a1f', '#ffd23d', '#ff5ad8'], { n: 2, speed: .6, up: 9, g: -3, life: 2, size: .34 }); }
    G.orbit.forEach((g, i) => {
      g.visible = rise > .05 && !(b.dead > 2.7);
      if (!g.visible) return;
      const a = t * (.24 + (i % 3) * .05) + i * TAU / 14, rr = (16 + (i % 4) * 2.2) * (b.dead ? 1 - ramp(b.dead, .8, 2.6) * .8 : 1);
      g.position.set(Math.sin(a) * rr, 7 + (i % 5) * 2.6 + Math.sin(t * 1.3 + i) * .8 - (1 - rise) * 22, -20 + Math.cos(a) * rr * .36);
      g.rotation.set(t * .7 + i, t * .5, i);
    });
    // embers or stew bubbles rising round the table edge
    if (S.phase === 2 && Math.random() < dt * 20) { const s = Math.random() < .5 ? -1 : 1; ctx.emit(s * rand(14, 24), -1, rand(-17, 4), ['#ff5a1f', '#ffb02e', '#ffe08a'], { n: 2, speed: .5, up: 7, g: -2, life: 1.4, size: .24 }); }
    // croutons and the rising stew
    const flood = S.move === ID.flood && !S.trans && !b.dead;
    G.croutons.forEach((c, i) => {
      c.g.visible = flood && S.t > .15 && S.t < 4.6;
      if (!c.g.visible) return;
      const up = ramp(S.t, .15, .45), float = ramp(S.t, 2.9, 3.2) * (1 - ramp(S.t, 3.9, 4.3));
      c.g.position.set(i ? S.bx : S.ax, (1 - up) * 7 + float * .22 + Math.sin(t * 6 + i * 2) * .05 * float, i ? S.bz : S.az); c.g.rotation.y = Math.sin(t * 2 + i) * .06 * float;
      c.hoop.scale.setScalar(2.9 + Math.sin(t * 8) * .14); c.arrow.visible = S.t < 3; c.arrow.position.y = 3.4 + Math.abs(Math.sin(t * 5)) * .9; c.arrow.rotation.y = t * 2;
    });
    G.tide.visible = flood && S.t > 2.75 && S.t < 4.5;
    if (G.tide.visible) {
      const h = ramp(S.t, 2.9, 3.12) * (1 - ramp(S.t, 3.8, 4.45));
      G.tide.position.y = .04 + h * .24; G.tideMat.opacity = .68 * Math.max(.15, h);
      G.tideRings.forEach((m, i) => m.scale.setScalar(2 + ((t * 7 + i * 3.6) % 14)));
    }
    // the soup stream
    const blow = S.move === ID.breath && !S.trans && !b.dead && S.t > 1.18 && S.t < 3.2;
    if (blow) {
      const [tx, tz] = soupAim(); G.head.updateMatrixWorld(true); v2.set(0, -1.8, 2.6); G.head.localToWorld(v2);
      G.stream.forEach((s, i) => {
        const u = (i / G.stream.length + t * 1.7) % 1, w = .5 + u * 1.8;
        s.visible = true; s.position.set(lerp(v2.x, tx, u) + Math.sin(t * 20 + i * 4) * u * .8, lerp(v2.y, .6, u * u), lerp(v2.z, tz, u)); s.scale.setScalar(w); s.rotation.set(t * 8 + i, t * 6, i);
      });
    } else for (const s of G.stream) s.visible = false;
    // wind into his mouth
    const move = !S.trans && !b.dead ? MOVES[S.move] : null, pull = move?.pull?.(S.t);
    for (const w of G.wind) {
      w.s.visible = !!pull;
      if (!pull) continue;
      w.u += dt * (.9 + (w.a % 1) * .5);
      if (w.u >= 1) { w.u -= 1; w.a = rand(0, TAU); }
      const x = pull.x, z = pull.z, far = 15 * (1 - w.u) + .8, fan = Math.sin(w.a) * 1.35, px = x + Math.sin(fan) * far, pz = z + Math.cos(fan) * far;
      w.s.position.set(px, .4 + (1 - w.u) * (1 + Math.cos(w.a * 3)) * 2 + w.u * (S.move === ID.slurp ? 2.5 : .2), pz);
      w.s.rotation.set(0, fan, 0); w.s.scale.set(.09, .09, 1 + w.u * 2.6);
    }
    if (pull) {
      const me = ctx.me;                           // every device drags its own goblin
      if (me.dead <= 0 && !(me.dodgeT > 0)) { const dx = pull.x - me.x, dz = pull.z - me.z, d = Math.hypot(dx, dz) || 1; if (d > 1) { me.kx += dx / d * pull.power * dt; me.kz += dz / d * pull.power * dt; } }
    }
    for (let i = G.fade.length - 1; i >= 0; i--) {
      const f = G.fade[i]; f.t += dt;
      if (f.t >= f.time) { dropGroup(f.g); G.fade.splice(i, 1); } else f.after?.(f.t / f.time, f.g);
    }
  }

  /* ---------- what can be hit ---------- */
  function setWeak(b, dt) {
    const tg = b.target, live = !b.dead && b.intro <= 0;
    const open = !live ? null : S.act ? (playing() ? ACTS[S.act].target(playT(), S.step) : null) : S.move && !S.trans && !S.spent ? MOVES[S.move].weak(S.t) : null;
    if (!open) { tg.visible = false; tg.x = 0; tg.y = -60; tg.z = BZ; tg.r = .1; G.mark.visible = false; L.weakOn = false; flash([], false); return; }
    const [x, z] = inside(open.x, open.z, RAD - .6), y = open.gy ?? 0;
    tg.visible = true; tg.x = x; tg.y = y; tg.z = z; tg.r = open.r; tg.height = open.arm !== undefined ? 3 : 4;
    if (!L.weakOn) {
      L.weakOn = true; tone(880, 1320, .12, 'triangle', .12); tone(1175, 1760, .14, 'triangle', .12, .1);
      ctx.floatText(x, y + 3.2, z, 'HIT IT!', '#ffe14d');
      if (!L.said.hit) { L.said.hit = 1; ctx.toast('Hit whatever the golden arrow points at!'); talk('nib-hit', 'Nib', 'The gold arrow! Bonk whatever it points at!', '#7dff8a'); }
    }
    G.mark.visible = true; G.mark.position.set(x, y, z);
    if (tg.flashT > (L.flashT ?? 0) + .02) L.flashEnd = L.clock + .09;
    L.flashT = tg.flashT;
    const hurt = L.clock < (L.flashEnd ?? 0);
    G.markArrow.position.y = open.y + Math.abs(Math.sin(L.clock * 5)) * .8; G.markArrow.rotation.y = Math.sin(L.clock * 2) * .5; G.markArrow.scale.setScalar(hurt ? 1.35 : 1);
    G.markRing.scale.setScalar(open.r * (hurt ? 1.14 : 1 + Math.sin(L.clock * 7) * .06)); G.markFill.scale.setScalar(open.r);
    if (Math.random() < dt * 14) { const a = rand(0, TAU); ctx.emit(x + Math.sin(a) * open.r, y + .2, z + Math.cos(a) * open.r, ['#ffe14d', '#fff6c8'], { n: 1, speed: .1, up: 3, g: -1, life: .7, size: .16 }); }
    // the struck part flashes white
    const parts = S.act === 1 ? [G.knots[S.step]] : open.heart ? [G.heart] : open.head ? [G.tongue] : G.arms.filter(a => open.arm === 2 || open.arm === (a.s < 0 ? 0 : 1)).map(a => a.hand);
    flash(parts, hurt);
  }
  function flash(parts, on) {
    if (!on && !G.flashed) return;
    if (G.flashed) { for (const [m, mat] of G.flashed) m.material = mat; G.flashed = null; }
    if (!on) return;
    G.flashed = [];
    for (const p of parts) p.traverse(o => { if (o.isMesh && o.material !== G.flashMat) { G.flashed.push([o, o.material]); o.material = G.flashMat; } });
  }

  /* ---------- phase changes ---------- */
  function transitionCues(prev, t) {
    const hit = at => prev < at && t >= at;
    if (S.phase === 2) {
      if (hit(.02)) { ctx.banner('SECONDS!', 'He is still hungry', '#ff5a3a'); tone(70, 200, 1.2, 'sawtooth', .22); talk('p2-nib', 'Nib', 'He wants SECONDS. We are the seconds!', '#7dff8a'); }
      if (hit(.82)) { thud(-9, -10, .8, false); thud(9, -10, .8, false); }
      if (hit(1.45)) { ctx.flash('#ff3a2a'); ctx.shake(.9); tone(120, 45, 1.8, 'sawtooth', .26); tone(180, 70, 1.8, 'square', .14, .1); for (let k = 0; k < 4; k++) ctx.ring(0, .1, -10, '#ff3a2a', 5 + k * 5, .4 + k * .18); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) ctx.fx?.pillar?.(s * (15 + k * 2), -1, -15 + k * 6, '#ff5a1f', 1.2, 14, 1.4); }
    } else if (S.phase === 3) {
      if (hit(.02)) { ctx.banner('BOTTOMLESS', 'He flipped the table', '#c85aff'); tone(200, 40, 1.4, 'sawtooth', .2); talk('p3-nib', 'Nib', 'Oh no. He is doing the table thing. HOLD ON!', '#7dff8a'); }
      if (hit(1.25)) { ctx.flash('#ffffff'); ctx.shake(1.2); tone(90, 25, 1.5, 'sawtooth', .3); tone(1600, 200, .7, 'square', .12); for (let k = 0; k < 30; k++) { const x = rand(-24, 24), z = rand(-16, 14); if (Math.hypot(x, z - CZ) > 16) ctx.emit(x, 0, z, ['#a83442', CLOTH, GOLD], { n: 8, speed: 6, up: 12, size: .42 }); } }
      if (hit(3.05)) { ctx.shake(1); ctx.flash('#b06bff'); tone(100, 40, 2, 'sawtooth', .28); for (let k = 0; k < 5; k++) ctx.ring(0, .1, -11, k % 2 ? '#ff5ad8' : '#b06bff', 4 + k * 5, .5 + k * .18); ctx.fx?.pillar?.(0, -14, BZ, '#c85aff', 9, 46, 1.6); }
      if (hit(3.8)) talk('p3-gran', 'Grandma Gristle', 'Nobody eats before the family does. LADLES UP!', '#ffc83d');
    }
  }

  /* ---------- the goodbye: he eats one bite too many ---------- */
  function deathCues(b, prev, d) {
    const hit = at => prev < at && d >= at;
    if (hit(.02)) { ctx.banner('HE ATE TOO MUCH', 'Stand well back', '#ffc83d'); ctx.shake(.8); tone(300, 60, 1, 'sawtooth', .22); talk('d-nib', 'Nib', 'He is going a funny colour. Everybody DUCK!', '#7dff8a'); }
    for (const [at, f] of [[.35, 400], [.75, 480], [1.1, 580]]) if (hit(at)) { tone(f, f * .4, .22, 'square', .2); ctx.shake(.5); ctx.floatText(rand(-4, 4), rand(6, 9), -10, at > 1 ? 'HHRRK!' : 'HIC!', '#ffffff'); ctx.emit(G.cur.hx ?? 0, G.cur.hy ?? 10, -13, ['#c8ff7a', '#fff'], { n: 40, speed: 9, up: 3, size: .36 }); }
    if (d > 1.2 && d < 2.7) {
      if (Math.random() < .5) { const x = rand(-7, 7), y = rand(1, 15), z = -16 + rand(-1, 4); ctx.fx?.shock?.(x, y, z, Math.random() < .5 ? '#fff0a0' : '#ff8a1f', rand(1.2, 2.6), .25); ctx.emit(x, y, z, ['#fff', GOLD, '#ff5a1f'], { n: 14, speed: 10, up: 5, size: .34 }); }
      ctx.shake(.3 + (d - 1.2) * .35);
    }
    if (hit(1.25)) tone(80, 900, 1.5, 'sawtooth', .22);
    if (hit(2.72)) {
      ctx.flash('#ffffff'); ctx.shake(1.5); tone(60, 20, 2, 'sawtooth', .34); tone(1200, 80, .8, 'square', .16); tone(523, 1046, .6, 'triangle', .14, .3);
      ctx.fx?.pillar?.(0, -4, BZ, '#fff0a0', 4.5, 60, 1.6); ctx.fx?.shock?.(0, 9, -17, '#ffd23d', 12, .7);
      for (let k = 0; k < 6; k++) ctx.ring(0, .2 + k * .2, -12, ['#ffffff', GOLD, '#ff5ad8'][k % 3], 7 + k * 5, .5 + k * .16);
      for (let k = 0; k < 8; k++) ctx.emit(rand(-6, 6), rand(3, 14), -16, [GOLD, '#fff', '#ff5ad8', '#7ef9ff'], { n: 40, speed: 14, up: 10, life: 2, size: .4 });
      for (const c of G.confetti) {
        c.on = true; c.g.visible = true; c.g.position.set(rand(-5, 5), rand(3, 13), BZ + rand(2, 6)); c.g.scale.setScalar(rand(.5, 1.25));
        c.vx = rand(-11, 11); c.vy = rand(6, 26); c.vz = rand(1, 17);
      }
    }
    if (hit(3.25)) { thud(0, -1.5, .5, false); tone(500, 900, .12, 'square', .12); }
    if (hit(3.55)) { ctx.floatText(0, 3.8, -1.5, 'hic.', '#ffffff'); tone(700, 1100, .1, 'square', .16); }
    if (hit(3.9)) talk('d-gran', 'Grandma Gristle', 'Pudding. Supper. Your bowl is inside now, love.', '#ffc83d');
    if (hit(4.5)) { talk('d-nib2', 'Nib', 'Budge up, everyone. I kept you a chair.', '#7dff8a'); tone(300, 200, .3, 'square', .1); }
    if (hit(4.3)) { ctx.floatText(0, 3.8, -1.5, 'burp', '#c8ff7a'); tone(160, 60, .4, 'sawtooth', .16); for (let k = 0; k < 3; k++) tone([523, 659, 784][k], [523, 659, 784][k], .5, 'triangle', .1, k * .12); }
  }
  function deathScene(b, dt) {
    const d = b.dead, burst = d > 2.72, rays = d > 1.3 && d < 3.5;
    const chest = v3.set(0, S.phase === 3 ? 7.5 : 5.5, BZ + 2);
    G.rays.children.forEach((a, i) => {
      a.visible = rays && i < (d - 1.3) * 16;
      if (a.visible) { a.position.copy(chest); a.rotation.z = d * (i % 2 ? 1.3 : -1); const s = d < 2.72 ? 1 : 1 + (d - 2.72) * 2.4; a.scale.setScalar(s); }
    });
    G.rayMat.opacity = .55 * (1 - ramp(d, 2.8, 3.5));
    if (burst) for (const o of [G.body, G.head, G.neck, G.spoon, G.fork, G.heart, ...G.dizzy, ...G.arms.flatMap(a => [a.upper, a.fore, a.elbow, a.armour, a.hand])]) o.visible = false;
    for (const c of G.confetti) {
      if (!c.on) continue;
      const p = c.g.position;
      c.vy -= 17 * dt; p.x += c.vx * dt; p.y += c.vy * dt; p.z += c.vz * dt;
      c.g.rotation.x += c.spin * dt; c.g.rotation.z += c.spin * .6 * dt;
      const table = Math.hypot(p.x, p.z - CZ) < 17 || d < 0;
      if (p.y < .5 && table) { p.y = .5; if (Math.abs(c.vy) < 3) { c.vy = 0; c.vx *= .8; c.vz *= .8; c.spin *= .7; } else { c.vy *= -.42; c.vx *= .6; c.vz *= .6; } }
      else if (p.y < -20) { c.on = false; c.g.visible = false; }
    }
    const landed = ramp(d, 2.9, 3.3);
    G.tiny.visible = d > 2.9; G.fallenCrown.visible = d > 2.9;
    G.seat.visible = d > 3.9;
    if (G.seat.visible) { const k = ramp(d, 4.3, 4.9); G.seat.position.set(lerp(-5.5, -2.6, k), 0, -1.5); G.bowl.position.set(lerp(-2, 1.9, ramp(d, 3.9, 4.4)), 0, lerp(2.5, .6, ramp(d, 3.9, 4.4))); }
    if (G.tiny.visible) {
      const hic = [3.55, 4.3].reduce((v, at) => Math.max(v, d >= at ? Math.sin(Math.min(1, (d - at) * 4) * Math.PI) : 0), 0);
      G.tiny.position.set(0, (1 - landed) ** 2 * 14 + hic * .7, -1.5); G.tiny.scale.set(1.5 * (1 + (d > 3.3 && d < 3.5 ? .25 : 0)), 1.5 * (1 - (d > 3.3 && d < 3.5 ? .25 : 0) + hic * .1), 1.5);
      const drop = clamp((d - 3) / .9, 0, 1);
      G.fallenCrown.position.set(3.6, (1 - drop) ** 2 * 16 + Math.abs(Math.sin(drop * Math.PI * 3)) * (1 - drop) * 2, -.5); G.fallenCrown.rotation.set((1 - drop) * 5, d * (1 - drop) * 6 + .4, .12 * drop);
    }
  }

  /* ---------- the framework hooks ---------- */
  function start(b) {
    dispose();
    const stage = stageOf();
    G = { root: new THREE.Group(), own: [], geo: geos(), fade: [], cur: {}, snap: true, flashed: null };
    stage.add(G.root);
    const flats = new Map();
    G.flatMat = (color, fog = true) => { const key = color + fog; if (!flats.has(key)) { const m = new THREE.MeshBasicMaterial({ color, fog }); G.own.push(m); flats.set(key, m); } return flats.get(key); };
    G.starMat = new THREE.MeshBasicMaterial({ color: '#fff0d0', fog: false }); G.own.push(G.starMat);
    G.haloMat = soft('#ff9a2e', .2);
    buildArena(); buildSky(); buildBoss(); buildProps(); buildActs();
    seeHim([G.body, G.head, G.neck, G.spoon, G.fork, G.heart, G.markArrow, ...G.dizzy, ...G.stream, ...G.arms.flatMap(a => [a.upper, a.fore, a.elbow, a.armour, a.hand])]);
    Object.assign(S, { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: 4, bz: 6, flip: 1, chapter: 0, act: 0, at: 0, seed: 1, step: 0, hits: 0, need: 1, end: 0, spent: 0 });
    Object.assign(L, { fired: -1, sent: -1, cool: .9, deck: [], clock: 0, said: {}, dead: 0, weakOn: false, wasHost: ctx.isHost(), lastT: 0, intro: true, called: false, flashT: 0, flashEnd: 0, act: 0, tick: {}, theta: 0, air: 0, seg: 0, bucket: 1, bucketAt: 0, brokeAt: -99, winFloor: null, actHp: null, dangerUntil: 0, side: 6, spentSeq: -1, allies: {}, used: {} });
    L.allies = ctx.allies?.() ?? {};
    b.x = 0; b.y = 0; b.z = BZ; b.invuln = 0;
    Object.assign(b.target, { visible: false, x: 0, y: -60, z: BZ, r: .1 });
    // room to see all of him: longer sight lines and softer fog than a dungeon floor
    if (stage.fog) { G.fog = [stage.fog.near, stage.fog.far]; stage.fog.near = 52; stage.fog.far = 130; }
    const before = stage.onBeforeRender;
    G.before = before;
    stage.onBeforeRender = (renderer, s, camera, target) => { before?.call(stage, renderer, s, camera, target); if (!camera.isPerspectiveCamera) return; L.wide = camera.aspect > 1.7; L.tall = camera.aspect < 1; if (camera.far < 160) { camera.far = 160; camera.updateProjectionMatrix(); } };
    frame(b, 0, false);
  }

  const windowFloor = b => Math.max(S.chapter < 4 ? GATES[S.chapter + 1] * b.max : 0, b.hp - b.max * (CAP + (L.allies.light ? .008 : 0)));

  function damageIn(b, dmg) {                      // host: what a blow is really allowed to take
    if (b.dead || b.intro > 0) return 0;
    if (S.act) { countHit(); L.counted = L.clock; return 0; }
    if (S.spent) return 0;
    L.winFloor ??= windowFloor(b);
    return dmg > 0 ? Math.max(0, Math.min(Math.max(dmg, Math.round(b.max * .005)), b.hp - L.winFloor)) : 0;      // even a spoon gets there
  }

  // host: the courses, the gates between them and the side dish that keeps you moving
  function hostTurn(b, dt) {
    const gate = GATES[S.chapter + 1] * b.max;
    if (S.act) {
      S.spent = 0;
      if (L.actHp === null) L.actHp = b.hp;
      if (b.hp < L.actHp - .5) { if (L.clock - (L.counted ?? -9) > .05) countHit(); }
      b.hp = L.actHp;                             // inside a set piece he loses nothing: the blows are counted instead
      if (S.end && S.at - S.end > 1.8) endAct(b);
      return;
    }
    L.actHp = null;
    if (L.winFloor !== null && b.hp < L.winFloor) b.hp = L.winFloor;       // a huge weapon cannot skip the show
    if (S.move && L.winFloor !== null && b.hp <= L.winFloor + .5 && !S.spent) { S.spent = 1; ctx.floatText(0, 9, -12, S.chapter < 4 && b.hp <= gate + .5 ? 'ENOUGH!' : 'HE PULLS BACK', '#ffffff'); tone(160, 70, .5, 'sawtooth', .14); }
    if (S.chapter < 4 && b.hp <= gate + .5) {
      S.spent = 1;
      if (!S.move && !S.trans && L.clock > L.dangerUntil + .25) startAct(b, S.chapter + 1);
      return;
    }
    if (S.trans || S.chapter < 1 || !S.move || ['flood', 'sweep', 'gulp', 'slurp'].includes(MOVES[S.move].key)) return;
    if ((L.side -= dt) > 0) return;
    L.side = SIDE[S.chapter] * rand(.85, 1.15);
    const who = ctx.party().filter(q => q.alive); if (!who.length) return;
    const q = who[Math.random() * who.length | 0], sx = rand(-6, 6);
    send(lane(sx, mouthGate, Math.atan2(q.x - sx, q.z - mouthGate), 25, 2.3, 1.2 * PACE[S.chapter], 12, 8, '#ffd86a', 'fin-crown'));
  }

  function frame(b, dt, isHost) {
    if (!G) return;
    L.clock += dt;
    if (isHost && !L.wasHost) { L.sent = S.t; L.cool = 1; L.winFloor = null; L.actHp = null; }           // taking over: never repeat markers already sent
    L.wasHost = isHost;
    const intro = b.intro > 0, dead = b.dead > 0;
    if (dead) {
      if (!L.dead) { L.called = true; L.dead = .0001; S.move = 0; S.trans = 0; S.act = 0; L.act = 0; resetArena(); flash([], false); b.x = 0; b.z = CZ - 3; G.snapHome = true; }
      b.invuln = 0;
    } else if (!intro) {
      if (isHost) hostTurn(b, dt);
      if (S.act) { S.at += dt; b.invuln = playing() ? 0 : .2; }
      else if (S.trans) {
        const t0 = TR[S.phase] - S.trans;
        S.trans = Math.max(0, S.trans - dt); b.invuln = S.trans;
        transitionCues(L.lastT, TR[S.phase] - S.trans); L.lastT = TR[S.phase] - S.trans;
        if (!S.trans) b.invuln = 0;
        if (t0 < .2) flash([], false);
      } else {
        b.invuln = 0;
        if (S.move) {
          const move = MOVES[S.move];
          S.t += dt * PACE[S.chapter];
          for (const [at, f] of move.cues) if (L.fired < at && S.t >= at) f();
          L.fired = Math.max(L.fired, S.t);
          if (isHost) {
            for (const [at, o] of move.at()) if (L.sent < at && S.t >= at) send(o);
            L.sent = Math.max(L.sent, S.t);
          }
          if (S.t >= move.dur) { S.move = 0; S.t = 0; if (isHost) L.cool = REST[S.chapter]; }
        } else if (isHost && !(S.chapter < 4 && b.hp <= GATES[S.chapter + 1] * b.max + .5)) {
          L.cool -= dt;
          if (L.cool <= 0 && ctx.party().some(q => q.alive)) {
            if (!L.deck.length) L.deck = [...COURSES[S.chapter]];
            let key = L.deck.shift();
            if (L.allies.fork && !L.used.fork) { L.used.fork = 1; key = 'heart'; }               // Brisket trips him once
            if (key === 'clap' && L.allies.reroll && !L.used.reroll) { L.used.reroll = 1; key = L.deck.shift() ?? 'slam'; }
            S.spent = 0; L.winFloor = windowFloor(b);
            begin(key);
            for (const [at, o] of MOVES[S.move].at()) if (at <= 0) send(o);
            L.sent = 0;
          }
        }
      }
      if (S.phase === 1 && !S.act) talk('p1-gran', 'Grandma Gristle', 'Nobody swings in anger. He is hungry, not wicked. Feed him a beating.', '#ffc83d');
    }
    // the pose: idle, then whatever the move, the course change, the entrance or the end adds
    const rise = S.phase === 3 ? (S.trans ? ramp(TR[3] - S.trans, 2.2, 3.6) : 1) : 0, fall = S.phase === 3 ? (S.trans ? ramp(TR[3] - S.trans, 1.2, 3.6) : 1) : 0;
    const P = idlePose(L.clock, rise);
    if (dead) deathPose(P, b.dead);
    else if (intro) {
      const k = clamp((3.4 - b.intro) / 3.4, 0, 1);
      introPose(P, k); G.snap = true;
      if (L.fired < .3 && k >= .3) { thud(-10, -13, .7, false); thud(10, -13, .7, false); L.fired = .3; }
      if (L.fired < .55 && k >= .55) { tone(45, 90, 2, 'sawtooth', .24); ctx.shake(.5); L.fired = .55; }
      if (L.fired < .72 && k >= .72) { ctx.shake(1); tone(130, 40, 1.6, 'sawtooth', .28); tone(196, 70, 1.6, 'square', .12, .08); for (let i = 0; i < 4; i++) ctx.ring(0, .1, -11, GOLD, 4 + i * 5, .4 + i * .2); L.fired = .72; }
      if (k > .28 && k < .8 && Math.random() < dt * 24) ctx.emit(rand(-10, 10), -2, rand(-18, -13), ['#e6dcc6', '#a83442', GOLD], { n: 3, speed: 3, up: 11, size: .36 });
    } else {
      if (L.intro) { L.intro = false; L.fired = -1; }
      if (S.trans) transitionPose(P, TR[S.phase] - S.trans);
      else if (S.act) ACTS[S.act].pose(P, S.at);
      else if (S.move) MOVES[S.move].pose(P, S.t);
    }
    applyPose(P, b, dt);
    const me = ctx.me, big = me.formT > 0 || me.giant > 0;          // the hole follows this device's goblin during play
    hero.value.set(me.x, me.y + (big ? 1.2 : .75), me.z, intro || dead || me.dead > 0 ? 0 : big ? 2.4 : 1.6);
    scenery(dt, b, rise, fall);
    if (!dead) stepAct(b, dt);
    setWeak(b, dt);
    if (dead) { deathCues(b, L.dead, b.dead); L.dead = b.dead; deathScene(b, dt); }
  }
  function send(o) {
    const k = PACE[S.chapter];
    if (o.shots) { for (const s of o.shots) ctx.bolt(s.x, .9, s.z, s.dir, 8.5 * k, '#c8ff7a', Math.round(10 * relief()), .55); L.dangerUntil = Math.max(L.dangerUntil, L.clock + 2.7); return; }
    let dmg = Math.round(o.dmg * 1.15 * relief());
    if (o.fx === 'safe' && L.allies.rain && !L.used.rain) { L.used.rain = 1; dmg = 0; talk('rain', 'Baron Brumble', 'One winter of rain, on that stew. Itemised.', '#cdefff'); }
    L.dangerUntil = Math.max(L.dangerUntil, L.clock + o.time / k);
    ctx.warn({ ...o, time: r2(o.time / k), dmg });
  }

  const state = () => [S.phase, r2(S.trans), S.move, r2(S.t), S.seq, S.ax, S.az, S.bx, S.bz, S.flip, S.chapter, S.act, r2(S.at), S.seed, S.step, S.hits, S.need, r2(S.end), S.spent];
  function apply(b, n) {
    if (!Array.isArray(n) || n.length < 19 || !n.every(Number.isFinite)) return;
    const [phase, trans, move, t, seq, ax, az, bx, bz, flip, chapter, act, at, seed, step, hits, need, end, spent] = n;
    if (phase !== S.phase) { S.phase = clamp(phase | 0, 1, 3); S.trans = clamp(trans, 0, TR[S.phase]); L.lastT = !trans ? 9 : TR[S.phase] - S.trans < .7 ? 0 : TR[S.phase] - S.trans; }
    else if (Math.abs(trans - S.trans) > .3) S.trans = clamp(trans, 0, TR[S.phase]);
    if (seq !== S.seq || move !== S.move) {
      if (!(move === 0 && S.move && seq === S.seq && S.t > MOVES[S.move].dur - .4)) { S.move = MOVES[move] ? move : 0; S.t = t; L.fired = t < .6 ? -1 : t; L.sent = t; }
    } else if (Math.abs(t - S.t) > .3) S.t = t;
    const a = ACTS[act] ? act | 0 : 0;
    if (a !== S.act || Math.abs(at - S.at) > .25) S.at = at;
    Object.assign(S, { seq, ax, az, bx, bz, flip, chapter: clamp(chapter | 0, 0, 4), act: a, seed: seed | 0, step: a ? clamp(step | 0, 0, ACTS[a].steps - 1) : 0, hits: hits | 0, need: need | 0, end, spent: spent ? 1 : 0 });
  }

  function dispose() {
    if (!G) return;
    const stage = stageOf();
    flash([], false);
    stage.remove(G.root); stage.remove(G.mark, G.act, G.lake);
    G.lake.traverse(o => o.geometry?.dispose()); G.act.traverse(o => o.geometry?.dispose()); G.mark.traverse(o => o.geometry?.dispose());
    G.root.traverse(o => o.geometry?.dispose());
    Object.values(G.geo).forEach(g => g.dispose());
    G.own.forEach(m => m.dispose());
    if (G.fog && stage.fog) [stage.fog.near, stage.fog.far] = G.fog;
    stage.onBeforeRender = G.before ?? (() => {});
    G = null;
  }

  riders();

  return {
    name: 'Old Bottomless', title: 'He brought his own spoon', color: '#5ae0b8', hp: 3200, radius: 3, speed: 0, height: 12, final: true, moves: [],
    deathTime: DEATH,
    make: () => ({ root: new THREE.Group(), world: true, pose() {} }),
    custom: {
      layout(N) {
        const at = i => (i - (N - 1) / 2) * 1.5, cell = v => Math.floor(v / 1.5 + (N - 1) / 2 + .5);
        return { open: (i, j) => Math.hypot(at(i), at(j) - CZ) <= RAD, start: [cell(0), cell(12)], boss: [cell(0), cell(BZ)] };
      },
      theme: { sky: '#2a1244', brick: [120, 40, 56], floor: [220, 208, 188], flame: ['#ff8a1e', '#fff0a0'], light: [1, .72, .45], base: [.8, .72, .7], air: ['#ffd27a', '#ff8a5a', '#d8b8ff'], pattern: 'tiles', wallH: 0, noTorch: true, noOuter: true, leaf: true },
      start,
      update: (b, dt, isHost) => frame(b, dt, isHost),
      state, apply, dispose, damageIn,
      // for tests and bots: would standing at x,z be a mistake `ahead` seconds from now? (set pieces only)
      danger(x, z, ahead = 0) { if (!S.act || S.end) return false; const t = playT() + ahead; return t >= 0 && !!(ACTS[S.act].danger(x, z, t) || ahead && ACTS[S.act].soon?.(x, z, t - ahead)); },
      info: () => ({ chapter: S.chapter, act: S.act, t: S.act ? playT() : S.t, step: S.step, hits: S.hits, need: S.need, move: MOVES[S.move]?.key ?? null }),
      // behind the goblin, low enough and tipped up enough that he towers over the far rim
      camera(b) {
        if (S.act && S.at > (S.act === 1 ? 1.6 : 1) && !(S.end && S.at - S.end > 1)) { const c = ACTS[S.act].cam; return { dist: c.dist + (L.wide ? 1.5 : 0) + (L.tall ? 7 : 0), pitch: c.pitch, lift: c.lift, yaw: 0, track: 0 }; }
        const big = S.phase === 3 ? (S.trans ? ramp(TR[3] - S.trans, 2, 4) : 1) : 0;
        return { dist: 14 + big * 2.6 + (L.wide ? 2.8 : 0), pitch: .42, lift: 3.3 + big * .9, yaw: 0, track: 0 };
      },
      // the entrance and the goodbye have their own camera; returns false the rest of the time
      shot(b, camera) {
        const tall = camera.aspect < 1 ? 1.35 : 1;
        if (b.dead > 0) {
          const k = ramp(b.dead, 0, 1), end = ramp(b.dead, 3, 4.2);
          const back = Math.max(18, ctx.me.z + 8.5);
          camera.position.set(Math.sin(b.dead * .5) * 6 * (1 - end), lerp(lerp(8, 10, k), 9.5, end), lerp(lerp(24, 22 * tall, k), back * tall, end));
          camera.lookAt(0, lerp(9, 1.4, end), lerp(-16, -1, end));
          return true;
        }
        if (b.intro > .5) {
          const k = clamp((3.4 - b.intro) / 2.9, 0, 1), e = ease(k), fly = ramp(k, .55, 1);
          camera.position.set(lerp(-13, 0, e), lerp(2.4, 9.5, ramp(k, .3, .85)), lerp(3, 25 * tall, e));
          // first on the great hand gripping the table, then up to the face that follows it
          const pan = ramp(k, .2, .55);
          camera.lookAt(lerp(-9, 0, pan), lerp(lerp(2.5, 9, ramp(k, .3, .7)), 5.5, fly), lerp(-14, -15, pan) + fly * 2);
          return true;
        }
        return false;
      }
    }
  };
}
