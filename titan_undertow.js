// The Empty Tide: a catfish as wide as the river mouth, so hungry that the sea drains into him. Not wicked. Starving.
// FEED HIM: bat giant dumplings into his mouth until he yawns and a whisker root flops onto the floor. Three arenas:
// THE LANDING (flat), HIGH WATER (the sea pours in, you swim at your own depth with a breath meter) and LOG ROLL
// (you ride his rolling back upriver under rock arches). Then he is too tired to go on: lullaby, battle or early hatch.
// Every pose and danger comes from a few numbers (state()), so guests draw exactly what the host plays.
// The integrator drives this like the finale: custom.camera(b) during the fight, custom.shot(b, camera) for the
// entrance and the death, and custom.damageIn(b, dmg) before the boss loses hp.
// ctx extras that are safe to leave out: swings(), has(item), status(key, {dur}), say, banner, drop, warningFx.

export function createTitan(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS, TAU = Math.PI * 2;
  const CZ = 1.5, RAD = 13.5, HZ = -19, HP = 3000, DEATH = 5.4;
  const WATER = 6, LIFT = 2.6, EDGE = 4.8, RIDE_Z = [-8.6, 12];
  const TR = [0, 0, 3.8, 3.8, 2.6], PACE = [1, 1, 1.1, 1.2, 1], REST = [0, .6, .45, .3, 0], SIDE = [0, 0, 5, 3.8, 0];
  const DMG = { L: 12, M: 18, H: 26, B: 32 }, WARN = { L: [1, .9, .8], M: [1.2, 1.05, .95], H: [1.4, 1.25, 1.15], B: [1.7, 1.7, 1.7] };
  const ALLOW = .12, YAWN = 1.6, NONE = 99, AWAY = -40, EGG = [8, 4.6];
  const DEEP = '#0c2c40', TEAL = '#1d6a7a', SLATE = '#6072a8', SLATE_D = '#4a5a92', SLATE_L = '#8ea2d2', CREAM = '#e8dcc0', CREAM_D = '#c4b498';
  const CORAL = '#ff7a8a', CORAL_L = '#ffb0b4', AQUA = '#6affd8', BONE = '#fff0cc', MOUTH = '#3a0c26', ROOF = '#8a2a48', WOOD = '#6a4430', IRON = '#3a4258';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a, b) => a + Math.random() * (b - a), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const rnd = (a, b = 0) => { let h = Math.imul((a | 0) + 1, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const inside = (x, z, r) => { const dz = z - CZ, d = Math.hypot(x, dz); return d > r ? [x * r / d, CZ + dz * r / d] : [x, z]; };
  const stageOf = () => ctx.scene?.isScene ? ctx.scene : ctx.stage?.isScene ? ctx.stage : ctx.scene ?? ctx.stage;      // the real THREE scene: it owns fog
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const tone = (...a) => ctx.tone?.(...a), say = (who, text, color) => ctx.say?.(who, text, color), banner = (a, b, c) => ctx.banner?.(a, b, c);
  const float = (x, y, z, text, color) => ctx.floatText?.(x, y, z, text, color), emit = (...a) => ctx.emit?.(...a);
  const ring = (...a) => ctx.ring?.(...a), shake = p => ctx.shake?.(p), flashScreen = c => ctx.flash?.(c);
  const status = (key, dur) => ctx.status?.(key, { dur });
  const goblins = () => Math.max(1, ctx.party().length);
  const hurtScale = () => [1, 1, .95, .9][Math.min(4, goblins()) - 1];
  const nib = t => say('Nib', t, '#7dff8a'), big = t => say('Undertow', t, '#8ab8ff');

  let G = null;                                     // everything built for the fight
  const fresh = () => ({ phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 4, bx: NONE, bz: 6, win: 0, allow: 0, open: 1, seed: 1, pt: 0, fed: 0, roll: 0, pick: 0 });
  const S = fresh();
  const D = [0, 1, 2].map(() => ({ x: 0, z: AWAY, vx: 0, vz: 0, wait: 0, hover: 0 }));       // the dumplings
  const L = {};                                     // this device only

  /* ---------- a way to see yourself: his bulk dissolves in a round hole about this device's goblin ---------- */
  const hero = { value: new THREE.Vector4() };
  function holed(mat) {
    kit.seeThrough(mat);                            // also provides vSeeAt, the world position
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer); shader.uniforms.tideHero = hero;
      shader.fragmentShader = 'uniform vec4 tideHero;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        if (tideHero.w > 0.0) {
          vec3 to = (viewMatrix * vec4(tideHero.xyz, 1.0)).xyz, at = (viewMatrix * vec4(vSeeAt, 1.0)).xyz;
          float len = length(to), along = dot(at, to) / len;
          if (along < len - 0.6) {
            float off = length(at - to / len * along) * len / max(along, 0.5);
            vec2 px = mod(floor(gl_FragCoord.xy), 4.0);
            float dither = mod(px.x * 2.0 + px.y * 3.0, 4.0) * 0.25 + mod(px.x + px.y * 2.0, 4.0) * 0.0625 + 0.03;
            if (1.0 - smoothstep(tideHero.w * 0.7, tideHero.w, off) > dither) discard;
          }
        }`);
    };
    mat.customProgramCacheKey = () => key() + '|tidehero';
    return mat;
  }
  function ownCopy(base, Type) {
    const mat = new Type({ vertexColors: true, map: kit.atlas });
    mat.onBeforeCompile = base.onBeforeCompile; mat.customProgramCacheKey = base.customProgramCacheKey;
    G.own.push(mat);
    return holed(mat);
  }

  /* ---------- little model helpers ---------- */
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  // a merged blocky model. mats: 'fish' dissolves about the goblin, 'see' dissolves as scenery, else solid
  function model(parent, build, { x = 0, y = 0, z = 0, mats = 'solid', dense = .9, receive = false, cast = false } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l);
    G.boxes += b.size + l.size;
    const [lit, lamp] = mats === 'fish' ? [G.fishLit, G.fishGlow] : mats === 'see' ? [M.world, M.worldGlow] : [M.body, M.glow];
    const a = b.mesh(g, lit); l.mesh(g, lamp);
    if (a) { a.receiveShadow = receive; a.castShadow = cast; }
    return g;
  }
  // one blocky shape drawn many times
  function swarm(parent, build, count, mats = 'solid', dense = .9, glow = false) {
    const tmp = new THREE.Group(), b = kit.builder(dense);
    build(b);
    G.boxes += b.size * count;
    const mat = mats === 'fish' ? (glow ? G.fishGlow : G.fishLit) : mats === 'see' ? (glow ? M.worldGlow : M.world) : (glow ? M.glow : M.body);
    const src = b.mesh(tmp, mat), mesh = new THREE.InstancedMesh(src.geometry, mat, count);
    mesh.frustumCulled = false; parent.add(mesh);
    return mesh;
  }
  // many plain glowing bits with their own colours
  function motes(parent, count, colours, { opacity = 1, add = false, fog = true } = {}) {
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: opacity < 1 || add, opacity, depthWrite: opacity >= 1 && !add, fog, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    G.own.push(mat);
    const mesh = new THREE.InstancedMesh(G.geo.box, mat, count), c = new THREE.Color();
    for (let k = 0; k < count; k++) mesh.setColorAt(k, c.set(colours[k % colours.length]));
    mesh.frustumCulled = false; mesh.userData.shared = true; parent.add(mesh);
    return mesh;
  }
  const dummy = new THREE.Object3D();
  function put(mesh, k, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(rx, ry, rz); dummy.updateMatrix(); mesh.setMatrixAt(k, dummy.matrix);
  }
  function soft(color, opacity, add = false, side = THREE.DoubleSide) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    G.own.push(m); return m;
  }
  function flat(color, fog = true) {
    const key = color + fog;
    if (!G.flats.has(key)) { const m = new THREE.MeshBasicMaterial({ color, fog }); G.own.push(m); G.flats.set(key, m); }
    return G.flats.get(key);
  }
  function mesh(parent, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.shared = Object.values(G.geo).includes(geo); parent.add(m); return m; }
  // flat painted rings [inner, outer, colour], side by side in one mesh so nothing overlaps and flickers
  function bands(parent, list, y, fog = true, seg = 64) {
    const pos = [], col = [], c = new THREE.Color();
    for (const [a, b, hue] of list) {
      const geo = new THREE.RingGeometry(Math.max(.001, a), b, seg).toNonIndexed(), P = geo.attributes.position;
      c.set(hue);
      for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), 0, -P.getY(i)); col.push(c.r, c.g, c.b); }
      geo.dispose();
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog }); G.own.push(mat);
    const m = new THREE.Mesh(geo, mat); m.position.y = y; parent.add(m); return m;
  }
  const ball = (b, x, y, z, r, c, kind = 'plain') => { b.box(x, y, z, r * 2, r * 1.25, r * 1.25, c, kind); b.box(x, y, z, r * 1.25, r * 2, r * 1.25, c, kind); b.box(x, y, z, r * 1.25, r * 1.25, r * 2, c, kind); b.box(x, y, z, r * 1.66, r * 1.66, r * 1.66, c, kind); };

  /* ---------- the arena: the broken foot of the Coral Sea Stair ---------- */
  function coral(b, l, x, y, z, k, size = 1) {
    const col = ['#ff7a8a', '#ffa35a', '#b070d0', '#3ab8a8'][k % 4], tip = ['#ffd0d4', '#ffe0b0', '#f0c8ff', AQUA][k % 4];
    b.box(x, y + .7 * size, z, .55 * size, 1.5 * size, .55 * size, col, 'stone');
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + k, h = (.8 + rnd(k, i) * 1.1) * size, ex = x + Math.sin(a) * .75 * size, ez = z + Math.cos(a) * .75 * size;
      b.box((x + ex) / 2, y + (.8 + i * .22) * size, (z + ez) / 2, .35 * size, .35 * size, .9 * size, col, 'stone', 0, a);
      b.box(ex, y + (.8 + i * .22) * size + h / 2, ez, .34 * size, h, .34 * size, col, 'stone');
      l.box(ex, y + (.8 + i * .22) * size + h + .1, ez, .36 * size, .22 * size, .36 * size, tip);
    }
  }
  function buildArena() {
    const land = G.land = group(G.root, 0, 0, CZ);
    // flagstones in bands, warm and dim so every danger glows on top of them
    bands(land, [[0, 2.2, '#8a6e68'], [2.2, 2.6, '#c8886a'], [2.6, 6.4, '#7c646a'], [6.4, 6.7, '#3f8a8a'], [6.7, 10.6, '#85696a'], [10.6, 10.9, '#3f8a8a'], [10.9, 13.5, '#735c66'], [13.5, 14.1, '#d8c4a4'], [14.1, 16.9, '#62546a']], .02);
    const catcher = new THREE.ShadowMaterial({ opacity: .35, depthWrite: false }); G.own.push(catcher);
    const shade = mesh(land, G.geo.disc, catcher, 0, .05, 0); shade.rotation.x = -Math.PI / 2; shade.scale.setScalar(16); shade.receiveShadow = true;
    model(land, (b, l) => {
      for (let k = 0; k < 90; k++) {                              // the joints between flagstones, and the odd cracked one
        const band = k % 3, r = [4.4, 8.6, 12.2][band], a = k / 30 * TAU + band * .1;
        b.box(Math.sin(a) * r, .0, Math.cos(a) * r, .14, .07, [3.6, 3.6, 2.5][band], '#4e3f4a', 'plain', 0, a);
        if (k % 4 === 0) b.box(Math.sin(a + .1) * r, .0, Math.cos(a + .1) * r, 1.1, .066, .8, rnd(k) > .5 ? '#a08478' : '#6e5862', 'crack', 0, a + rnd(k, 1));
      }
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; l.box(Math.sin(a) * 6.55, .03, Math.cos(a) * 6.55, .5, .05, .5, AQUA, 'plain', 0, a + .785); }
      for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; b.box(Math.sin(a) * 1.55, .02, Math.cos(a) * 1.55, .3, .06, .7, '#d8c4a4', 'sand', 0, a); }
      // the edge of the landing and the cliff under it, all the way to the sea bed
      for (let k = 0; k < 72; k++) {
        const a = k / 72 * TAU, s = Math.sin(a), c = Math.cos(a), lump = rnd(k, 5);
        b.box(s * 16.55, -.33, c * 16.55, 1.5, .66, .9, k % 2 ? '#d8c4a4' : '#c0ac90', 'stone', 0, a);
        b.box(s * 16.2, -2.4, c * 16.2, 1.48, 3.7, 1.2 + lump * .5, k % 3 ? '#54486a' : '#62546a', 'brick', 0, a);
        b.box(s * 15.6, -6.3, c * 15.6, 1.5, 4.4, 2 + lump, k % 2 ? '#3a3458' : '#453c62', 'stone', 0, a);
        if (k % 3 === 0) l.box(s * 16.95, -1.2 - lump * 1.6, c * 16.95, .3, .3, .2, lump > .5 ? AQUA : CORAL, 'plain', 0, a);
      }
    }, { receive: true });
    // corals, pillars and lanterns round the rim, outside the fighting floor
    model(land, (b, l) => {
      [.9, 1.35, 1.9, 2.35, 3.9, 4.4, 4.9, 5.35].forEach((a, k) => {
        const r = 15.3 + rnd(k, 9) * .7; coral(b, l, Math.sin(a) * r, 0, Math.cos(a) * r, k, .75 + rnd(k, 2) * .35);
      });
      for (const [a, h] of [[1.62, 4.4], [-1.62, 3.2], [.62, 2.2], [-.62, 5], [2.22, 5.6], [-2.22, 3.4]]) {
        const x = Math.sin(a) * 15.7, z = Math.cos(a) * 15.7;
        b.box(x, .3, z, 1.9, .6, 1.9, '#62546a', 'stone'); b.box(x, h / 2, z, 1.15, h, 1.15, '#b8a48c', 'brick'); b.box(x, h + .2, z, 1.6, .4, 1.6, '#d8c4a4', 'stone');
        if (h > 3) { b.box(x, h + .75, z, .8, .7, .8, IRON, 'metal'); l.box(x, h + .75, z, .9, .42, .42, '#ffd88a'); l.box(x, h + .75, z, .42, .42, .9, '#ffd88a'); b.box(x, h + 1.25, z, 1.1, .3, 1.1, IRON, 'roof'); }
        else b.box(x + .2, h + .65, z, .8, .5, .9, '#b8a48c', 'crack', .2, .4, .3);
      }
    }, { mats: 'see' });
    // the stair itself: it wound down here once; now it stops in mid air
    model(land, (b, l) => {
      for (let k = 0; k < 17; k++) {
        const a = -.75 - k * .08, r = 19.5 + Math.sin(k * .7) * .4, x = Math.sin(a) * r, z = Math.cos(a) * r, y = -1 + k * .62;
        b.box(x, y, z, 3.4, .5, 1.9, k % 2 ? '#d8c4a4' : '#c0ac90', 'stone', 0, a);
        b.box(x, y - .8, z, 2.4, 1.2, 1.2, '#62546a', 'brick', 0, a);
        if (k % 3 === 0) { b.box(x, (y - 8) / 2 - .9, z, 1.1, y + 7, 1.1, '#54486a', 'brick', 0, a); coral(b, l, x + Math.sin(a) * 1.5, y - .2, z + Math.cos(a) * 1.5, k, .55); }
        if (k % 4 === 2) { b.box(x + Math.sin(a) * 1.5, y + .9, z + Math.cos(a) * 1.5, .25, 1.4, .25, CORAL, 'stone'); l.box(x + Math.sin(a) * 1.5, y + 1.75, z + Math.cos(a) * 1.5, .42, .42, .42, '#ffd88a', 'plain', 0, .785); }
      }
    });
    // the shell and the egg, on the east side
    const shell = group(G.root, EGG[0], 0, EGG[1]);
    G.shell = shell;
    model(shell, (b, l) => {
      for (let k = -4; k <= 4; k++) { const a = k * .25, len = 3 - Math.abs(k) * .14; b.box(Math.sin(a) * len * .55 + .5, .5 + len * .3, -Math.cos(a) * .5 - .5 + Math.abs(k) * .06, .52, len * .9, .28, k % 2 ? '#ff9aa4' : '#ffd8d0', 'plain', -.42, 0, -a); }
      b.box(.2, .14, .1, 2.6, .28, 2.2, '#ffd8d0', 'sand'); b.box(.2, .3, .1, 1.8, .2, 1.6, '#ff9aa4', 'cloth'); l.box(.2, .41, .1, 1.3, .06, 1.2, '#ffe0c0');
    }, { mats: 'see' });
    G.egg = model(shell, (b, l) => {
      ball(b, 0, .55, 0, .52, '#fff6ea'); b.box(0, 1.1, 0, .62, .4, .62, '#fff6ea');
      for (const [x, y, z] of [[.3, .7, .5], [-.4, .45, .42], [-.15, 1.15, .32], [.5, .35, -.2]]) l.box(x, y, z, .22, .22, .08, AQUA, 'plain', 0, 0, .785);
    }, { x: .2, y: .3, z: .2 });
    G.spirit = model(G.root, (b, l) => {
      ball(l, 0, 0, 0, .38, '#bff8ff'); l.box(0, .05, .42, .42, .4, .3, '#ffffff'); for (const s of [-1, 1]) { l.box(s * .13, .12, .59, .11, .13, .03, DEEP); l.box(s * .52, 0, -.05, .55, .07, .4, AQUA, 'plain', 0, s * .4, s * .25); l.box(s * .16, .48, .1, .08, .34, .08, CORAL, 'plain', 0, 0, -s * .3); }
      for (let k = 1; k < 4; k++) l.box(0, -k * .04, -.3 - k * .25, .34 - k * .07, .3 - k * .07, .28, k % 2 ? AQUA : '#ffb8e0', 'plain', 0, 0, .785);
    });
    G.spirit.visible = false;
  }

  /* ---------- sea, sea bed, sky ---------- */
  // The game lays its own floor plate at y = 0 under a titan's arena. Lift it away wherever there is meant to be
  // nothing underfoot (its big flat meshes only), and put it back.
  function plate(show) {
    if (show !== !!L.plate) return;
    if (show) { for (const m of L.plate) m.visible = true; L.plate = null; return; }
    L.plate = [];
    for (const top of stageOf().children ?? []) if (top !== G.root) top.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.visible) return;
      const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox;
      if (b.max.y - b.min.y < .05 && Math.abs(b.max.y) < .1 && b.max.x - b.min.x > 20 && b.max.z - b.min.z > 20) { o.visible = false; L.plate.push(o); }
    });
  }

  function buildSea() {
    const sea = G.sea = group(G.root, 0, -1.2, CZ);
    bands(sea, [[16.4, 20, TEAL], [20, 30, '#164f66'], [30, 150, DEEP]], 0);
    G.waves = motes(sea, 170, ['#3a9aa8', '#2a7a8c', '#8ad8d8']);
    G.under = group(sea); bands(G.under, [[0, 16.5, TEAL]], 0); G.under.visible = false;      // the water where the stair was
    const bed = G.bed = group(G.root, 0, -8.4, CZ);
    bands(bed, [[0, 27, '#b09a74'], [27, 38, '#8a765e'], [38, 150, '#2a2a4a']], 0);
    model(bed, (b, l) => {
      for (let k = 0; k < 70; k++) {
        const a = rnd(k, 11) * TAU, r = 18 + rnd(k, 12) * 18, x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (k % 5 === 0) coral(b, l, x, 0, z, k, .9);
        else if (k % 5 === 1) { for (let q = 0; q < 5; q++) b.box(x + Math.sin(q * 1.26) * .5, .12, z + Math.cos(q * 1.26) * .5, .3, .2, 1, '#ff9a5a', 'sand', 0, q * 1.26); }
        else b.box(x, .3, z, .8 + rnd(k) * 2, .6 + rnd(k, 1), .8 + rnd(k, 2) * 1.6, k % 2 ? '#6a6478' : '#48445c', 'stone', 0, rnd(k, 3) * 3);
      }
      // a wreck and an anchor he has not got round to yet
      for (let q = 0; q < 7; q++) b.box(-20 + q * 1.1, 1 + Math.abs(q - 3) * .28, -24, 1.15, 1.6 - Math.abs(q - 3) * .22, 3.6 - Math.abs(q - 3) * .5, q % 2 ? WOOD : '#7a5238', 'wood', 0, .3, .12);
      b.box(-19, 4.6, -24, .35, 6, .35, WOOD, 'wood', 0, 0, .3); b.box(-19.3, 6, -24, 2.6, 2, .12, CREAM_D, 'cloth', 0, .2, .3);
      b.box(21, 2.6, -22, .6, 5, .6, IRON, 'metal', 0, 0, -.3); b.box(21.6, .8, -22, 3.6, .6, .7, IRON, 'metal', 0, 0, -.3); b.box(20.4, 4.8, -22, 2.2, .5, .5, IRON, 'metal', 0, 0, -.3);
    });
    // sky: a low moon behind him, sea stacks, a lighthouse
    const sky = G.sky = group(G.root);
    const moon = group(sky, -26, 13, -74);
    model(moon, (b, l) => { ball(l, 0, 0, 0, 5, '#ffe8c0'); for (const [x, y, s] of [[-1.8, 1.4, 1.6], [1.6, -1.2, 1.2], [.3, 2.4, .8]]) l.box(x, y, 5.05, s, s, .2, '#f0cc98'); });
    mesh(moon, G.geo.disc, soft('#ffb890', .16, true), 0, 0, -1).scale.setScalar(9);
    G.moon = moon;
    model(sky, (b, l) => {
      for (const [x, z, h, w] of [[-44, -52, 14, 6], [-36, -64, 22, 5], [34, -58, 18, 7], [46, -48, 10, 6], [22, -76, 26, 4], [-16, -82, 12, 5], [52, -20, 16, 5], [-52, -18, 12, 6]])
        for (let k = 0; k < 4; k++) b.box(x + Math.sin(k * 2 + x) * .9, -8 + h * (k + .5) / 3, z, w * (1.5 - k * .28), h / 3 + .1, w * (1.4 - k * .25), k % 2 ? '#2a3a62' : '#34467a', 'stone', 0, k * .4);
      b.box(34, 11, -58, 2.6, 8, 2.6, CREAM, 'brick'); b.box(34, 12, -58, 2.7, 1.6, 2.7, CORAL, 'brick'); b.box(34, 15.6, -58, 3.4, .5, 3.4, IRON, 'metal'); l.box(34, 16.5, -58, 2, 1.3, 2, '#fff0a0'); b.box(34, 17.5, -58, 2.6, .7, 2.6, CORAL, 'roof');
    }, { dense: .3 });
    G.stars = motes(sky, 120, ['#fff4d8', '#bfe8ff'], { fog: false });
    for (let k = 0; k < 120; k++) { const a = (rnd(k, 21) - .5) * 3.4, far = 84 + rnd(k, 22) * 20; put(G.stars, k, Math.sin(a) * far, 8 + rnd(k, 23) ** 2 * 52, -Math.cos(a) * far, .25 + rnd(k, 24) * .35, .25 + rnd(k, 24) * .35, .2, 0, 0, .785); }
  }

  /* ---------- the Empty Tide ---------- */
  const HINGE = [0, 1.2, -4];                       // the upper head opens upward, the chin rests on the landing
  function buildHead() {
    const head = G.head = group(G.root, 0, 0, HZ); head.rotation.order = 'YXZ';
    const upper = G.upper = group(head, ...HINGE);
    // boxes for the upper head are written in head coordinates and shifted to the hinge
    const shifted = b => (x, y, z, ...rest) => b.box(x, y - HINGE[1], z - HINGE[2], ...rest);
    model(upper, (b0, l0) => {
      const b = shifted(b0), l = shifted(l0);
      b(0, 3.1, -.6, 16.4, 3.4, 9.6, SLATE, 'scale');
      for (const s of [-1, 1]) {
        b(s * 8.9, 2.85, -.9, 1.6, 2.8, 8, SLATE, 'scale'); b(s * 9.9, 2.55, -1.4, .8, 2, 5.6, SLATE_D, 'scale');
        b(s * 8.5, 2.45, 3.9, 2, 2.3, 2.2, SLATE, 'scale'); b(s * 8.8, 1.55, 3.7, 1.2, 1.05, 2.4, CORAL);
        b(s * 6.5, 4.75, 3.1, 4.2, 1.4, 3.5, SLATE, 'scale'); b(s * 6.5, 5.3, 2.2, 3.2, .7, 2.2, SLATE_L, 'scale');       // eye mounds
        b(s * 2.1, 4.6, 5.1, 1.15, .7, 1.1, SLATE_L, 'scale'); b(s * 2.1, 4.99, 5.3, .55, .1, .45, DEEP);                   // nostrils
        for (let k = 0; k < 5; k++) b(s * (9.2 - k * .05), 3.1 - k * .5, 2.6 - k * .35, .5, .22, 1.3, TEAL, 'scale', 0, s * .2);
        for (let k = 0; k < 3; k++) { const x = s * (6.7 + k * .75), z = 4.7 - k * .95; b(x, .55, z, .5, 1.3, .5, WOOD, 'wood'); b(x, .3, z, .6, .18, .6, IRON, 'metal'); }    // harbour-post teeth
      }
      b(0, 2.6, 4.7, 17, 2.4, 2.2, SLATE, 'scale'); b(0, 3.95, 4.1, 14.4, .8, 2.6, SLATE, 'scale'); b(0, 4.45, 3.2, 8, .5, 3, SLATE_L, 'scale');
      b(0, 5.05, -1.1, 13.4, .9, 8.2, SLATE_D, 'scale'); b(0, 5.75, -1.6, 10, .7, 6.4, SLATE_D, 'scale'); b(0, 6.3, -2.2, 6.4, .5, 4.4, '#34406c', 'scale');
      b(0, 6.62, -2.1, 1.3, .24, 4.6, TEAL, 'scale'); b(0, 5.85, 2.1, 1.3, .2, 2.2, TEAL, 'scale');
      for (let k = 0; k < 26; k++) { const x = (rnd(k, 31) - .5) * 15, z = -4.6 + rnd(k, 32) * 8, top = Math.abs(x) < 2.8 && z < -.2 && z > -4 ? 6.56 : Math.abs(x) < 4.8 && z < 1.4 ? 6.12 : Math.abs(x) < 6.6 && z < 2.8 ? 5.52 : 4.82; if (Math.abs(x) > 4.6 && z > 1.2) continue; b(x, top, z, .5 + rnd(k, 33) * 1.1, .12, .5 + rnd(k, 34) * .9, k % 3 ? '#34406c' : TEAL, 'scale', 0, rnd(k, 35)); }
      for (let k = -7; k <= 7; k += 2) { l(k * 1.02, 3.35 - Math.abs(k) * .02, 5.83, .34, .28, .1, AQUA, 'plain', 0, 0, .785); }
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) l(s * (10.34), 2.4 + Math.sin(k) * .35, 1 - k * .95, .1, .3, .3, AQUA, 'plain', .785);
      // the upper lip, coral, curving back at the corners, with little pearly teeth
      for (let i = -8; i <= 8; i++) { const c = (i / 8) ** 2, z = 6.05 - c * 1.5, y = 1.62 - c * .55; b(i * 1.07, y, z, 1.1, .95, 1.1, CORAL); b(i * 1.07, y + .52, z - .05, 1.08, .22, .95, CORAL_L); if (Math.abs(i) < 8) b(i * 1.07 + .5, y - .62, z + .1, .34, .48 + (i & 1) * .2, .3, BONE, 'bone'); }
      // the broad wet snout, with whisker pores and freckles
      b(0, 2.72, 5.82, 9.6, 1.1, .16, SLATE_L, 'scale'); b(0, 3.42, 5.76, 6.4, .34, .16, '#a8bce8', 'scale');
      for (let k = 0; k < 16; k++) { const x = (k % 8 - 3.5) * 1.15 + rnd(k, 36) * .5, y = 2.4 + (k >> 3) * .55 + rnd(k, 37) * .25; b(x, y, 5.93, .2, .2, .08, DEEP); }
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) b(s * (5.6 + rnd(k, 38) * 2.8), 2.2 + rnd(k, 39) * 1.7, 5.84, .5 + rnd(k, 40) * .5, .34, .08, k % 2 ? TEAL : '#34406c', 'scale');
      // the roof of his mouth
      b(0, 1.2, .5, 15.8, .45, 9.8, ROOF, 'cloth'); for (let k = 0; k < 5; k++) b(0, .93, -2.4 + k * 1.55, 12 - k, .14, .5, '#a83a5a', 'cloth');
      // barnacle reefs: white crusts, coral antlers and glowing anemones
      const reef = (x, y, z, n, r) => { for (let q = 0; q < n; q++) { const ax = x + (rnd(q, r) - .5) * 2.6, az = z + (rnd(q, r + 1) - .5) * 2.2, s = .28 + rnd(q, r + 2) * .42; b(ax, y + s * .4, az, s * 1.25, s * .8, s * 1.25, q % 2 ? CREAM : CREAM_D, 'bone'); b(ax, y + s * .9, az, s * .75, s * .35, s * .75, CREAM, 'stone'); b(ax, y + s * 1.09, az, s * .34, .05, s * .34, '#3a2a3a'); } };
      reef(-4.6, 5.5, .6, 11, 41); reef(4.4, 5.5, -2.8, 12, 51); reef(-2.6, 6.55, -3.6, 8, 61); reef(7.6, 4.3, -2.4, 6, 71); reef(-7.8, 4.3, -3.4, 7, 81); reef(.4, 4.6, 3.6, 4, 91);
      const branch = (x, y, z, h, c, tip) => { b(x, y + h / 2, z, .34, h, .34, c, 'stone'); for (const s of [-1, 1]) { b(x + s * .45, y + h * (.45 + s * .12), z, .7, .26, .26, c, 'stone'); b(x + s * .72, y + h * (.7 + s * .12), z, .26, h * .5, .26, c, 'stone'); l(x + s * .72, y + h * (.98 + s * .12), z, .34, .24, .34, tip); } l(x, y + h + .12, z, .42, .28, .42, tip); };
      branch(-6.4, 4.8, -2.4, 2.3, CORAL, CORAL_L); branch(-4.8, 5.5, -3.8, 1.6, '#ffa35a', '#ffe0b0'); branch(6.2, 5.2, -4, 2.6, '#b070d0', '#f0c8ff'); branch(2.8, 6.1, -4.4, 1.3, '#3ab8a8', AQUA);
      // a fishing boat that has been riding on him since spring
      for (let q = 0; q < 5; q++) b(-.4 + q * .1, 6.72 + Math.abs(q - 2) * .12, -3.6 + q * .72, 2 - Math.abs(q - 2) * .5, .6, .76, q % 2 ? WOOD : '#8a5a3a', 'wood', 0, .15, .2);
      b(-.3, 8, -2.4, .2, 2.4, .2, WOOD, 'wood', 0, 0, .2); b(-.1, 8.35, -2.4, 1.5, 1.1, .08, CREAM, 'cloth', 0, .2, .2); l(-.6, 9.3, -2.4, .3, .3, .3, '#ffd88a');
    }, { mats: 'fish' });
    // eyes: big, hungry, with lids and eyebrows that say how he feels
    G.eyes = [-1, 1].map(s => {
      const eye = group(upper, s * 6.5, 5.9 - HINGE[1], 3.9 - HINGE[2]);
      model(eye, (b, l) => { ball(l, 0, .1, 0, 1.5, '#fff2d0'); }, { mats: 'fish' });
      const red = model(eye, (b, l) => { ball(l, 0, .1, 0, 1.51, '#ffb0a0'); }, { mats: 'fish' }); red.visible = false;
      const pupil = model(eye, (b, l) => { l.box(0, 0, 0, 1.7, 1.7, .14, AQUA); l.box(0, 0, .08, 1.02, 1.36, .1, DEEP); l.box(.32, .4, .16, .4, .4, .06, '#ffffff'); l.box(-.3, -.32, .16, .18, .18, .06, '#ffffff'); }, { y: .1, z: 1.52, mats: 'fish' });
      const lid = group(eye, 0, .1, 0);
      model(lid, b => { b.box(0, 1.52, 0, 3.3, .6, 3.3, SLATE, 'scale'); b.box(0, 1.36, 1.48, 3.2, .62, .62, SLATE_D, 'scale'); b.box(0, 1, -.3, 3.45, .6, 2.4, SLATE, 'scale'); }, { mats: 'fish' });
      const brow = group(eye, 0, 2.3, 1);
      model(brow, b => { b.box(0, 0, 0, 3.4, .48, .9, '#e8dcc0', 'fur'); b.box(s * 1.5, .2, -.2, 1.1, .4, .8, '#e8dcc0', 'fur'); b.box(s * 2.15, .5, -.35, .5, .34, .6, '#e8dcc0', 'fur'); }, { mats: 'fish' });
      return { s, eye, red, pupil, lid, brow };
    });
    // the chin and lower jaw, resting on the landing, with the gullet behind
    const lower = G.lower = group(head);
    model(lower, (b, l) => {
      b.box(0, .2, .9, 15.6, 1, 10, ROOF, 'cloth');
      b.box(0, -.95, .5, 16.2, 1.5, 10.4, CREAM, 'scale'); b.box(0, -2.2, -.2, 14, 1.2, 9, CREAM_D, 'scale'); b.box(0, -3.4, -1.2, 11, 1.4, 7.4, CREAM_D, 'scale'); b.box(0, -4.8, -2.2, 8, 1.8, 5, SLATE_D, 'scale');
      for (const s of [-1, 1]) {
        b.box(s * 8.05, .55, .6, .9, 1.3, 9.8, SLATE, 'scale'); b.box(s * 8.45, -.6, -.6, .9, 1.4, 8, SLATE, 'scale'); b.box(s * 7.9, 1.05, 4.6, 1.3, 1, 2.2, CORAL);
        for (let k = 0; k < 3; k++) { const x = s * (7 + k * .5), z = 4.4 - k * 1.25; b.box(x, 1.35, z, .5, 1.3, .5, WOOD, 'wood'); b.box(x, 1.75, z, .6, .18, .6, IRON, 'metal'); }
      }
      for (let i = -8; i <= 8; i++) { const z = 7.1 - (i / 8) ** 2 * 2.4; b.box(i * 1.07, .42, z - (Math.abs(i) < 5 ? .1 : 0), 1.1, .95, 1.1, CORAL); b.box(i * 1.07, -.14, z - .5, 1.08, .55, 1, CREAM, 'scale'); if (Math.abs(i) > 3 && Math.abs(i) < 8) b.box(i * 1.07, 1.05, z - .4, .34, .5, .3, BONE, 'bone'); }
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { b.box(s * 9.55, 2.6, -3.2 - k * .95, .6, 2.4 - k * .3, .42, '#e8405a', 'cloth'); l.box(s * 9.9, 2.6, -3.2 - k * .95, .06, 1.5 - k * .25, .14, '#ff8a9a'); }   // gill frills
      // the back of the throat, and behind it the back of his head
      b.box(0, 1.6, -4.7, 15.8, 4.8, 1.2, MOUTH, 'cloth'); b.box(0, 1.1, -5.8, 17.2, 4.6, 1.4, SLATE, 'scale'); b.box(0, -.4, -6.6, 13, 3.6, 1, SLATE_D, 'scale');
      l.box(0, 1.35, -4.06, 6.4, 2.6, .08, '#6a1440'); l.box(0, 1.2, -3.99, 4, 1.7, .08, '#c8305a'); l.box(0, 1.05, -3.92, 2, .9, .08, '#ff7a6a');
    }, { mats: 'fish' });
    G.tongue = group(lower, 0, .72, -3);
    model(G.tongue, b => { b.box(0, 0, 3.6, 6.4, .5, 7, '#e8587a', 'fur'); b.box(0, .05, 7.2, 5, .4, 1, CORAL, 'fur'); b.box(0, .1, 7.8, 3, .3, .6, CORAL, 'fur'); b.box(0, .28, 3.6, .5, .08, 6.6, '#b83a5a', 'fur'); }, { mats: 'fish' });
    // cheeks: stretchy skin from the hinge to both lips, so his open mouth never shows daylight through the side
    const COLS = 5, geo = new THREE.BufferGeometry(), pos = new Float32Array(2 * (COLS - 1) * 6 * 3), col = new Float32Array(pos.length), c = new THREE.Color();
    for (let s = 0; s < 2; s++) for (let k = 0; k < COLS - 1; k++) { c.set(k % 2 ? '#b8486a' : '#a03a5e'); for (let v = 0; v < 6; v++) col.set([c.r, c.g, c.b], (s * (COLS - 1) + k) * 18 + v * 3); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const skin = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); G.own.push(skin); holed(skin);
    G.cheeks = new THREE.Mesh(geo, skin); G.cheeks.frustumCulled = false; G.cheeks.userData.cols = COLS; head.add(G.cheeks);
    // gills: flaps over red frills, flaring when he blows bubbles
    G.gills = [-1, 1].map(s => {
      const hinge = group(head, s * 10.05, 2.6, -2.7);
      model(hinge, b => { for (let k = 0; k < 3; k++) b.box(s * (.08 + k * .02), 0, -.45 - k * .98, .3, 2.7 - k * .3, .86, k % 2 ? SLATE : SLATE_L, 'scale'); }, { mats: 'fish' });
      return hinge;
    });
    // side fins, broad as sails
    G.fins = [-1, 1].map(s => {
      const f = group(head, s * 9.6, .2, -1.5);
      model(f, (b, l) => {
        for (let k = 0; k < 6; k++) { const a = -.75 + k * .3, len = 5.4 - Math.abs(k - 2) * .55; b.box(s * Math.cos(a) * len / 2, 0, Math.sin(a) * len / 2, len, .34, .34, SLATE_L, 'bone', 0, -s * a); b.box(s * Math.cos(a + .15) * len * .42, -.06, Math.sin(a + .15) * len * .42, len * .82, .16, 1.15, k % 2 ? TEAL : '#27808c', 'scale', 0, -s * (a + .15)); l.box(s * Math.cos(a) * len, 0, Math.sin(a) * len, .3, .3, .3, AQUA); }
      }, { mats: 'fish' });
      return f;
    });
    // the two great whiskers, long as bridges: planks, rails and all
    G.whisk = swarm(G.root, b => {
      b.box(0, 0, .5, .9, .7, 1.04, SLATE_L, 'scale'); b.box(0, -.4, .5, .66, .2, 1.02, CREAM_D, 'scale');
      for (const z of [.18, .5, .82]) b.box(0, .4, z, 1.12, .14, .22, CREAM, 'wood');
      for (const x of [-.54, .54]) { b.box(x, .66, .5, .09, .55, .09, WOOD, 'wood'); b.box(x, .94, .5, .06, .06, 1.02, CREAM_D, 'cloth'); }
    }, 34, 'fish', 1.2);
    G.bulbs = [0, 1].map(() => model(G.root, (b, l) => { ball(l, 0, 0, 0, .5, AQUA); l.box(0, 0, 0, .5, 1.5, .5, '#eafff8', 'plain', 0, .785); }, { mats: 'fish' }));
    G.pan = model(G.root, (b, l) => {
      b.box(0, -.9, 0, .12, 1.8, .12, IRON, 'metal'); b.box(0, -2, 0, 3, .34, 2.4, '#2e3244', 'metal'); b.box(0, -2, 0, 2.4, .34, 3, '#2e3244', 'metal'); b.box(0, -1.8, 0, 2.3, .14, 2.3, '#565a70', 'metal'); b.box(2.3, -2, 0, 1.8, .26, .46, WOOD, 'wood');
      for (const s of [-1, 1]) b.box(0, -1.78, s * 1.45, 2.3, .34, .18, IRON, 'metal'); l.box(-.3, -1.7, .2, 1, .06, 1, '#ffffff'); l.box(-.3, -1.66, .2, .46, .06, .46, '#ffc83d');
    }, { mats: 'fish' });
    G.barbels = swarm(G.root, b => { b.box(0, -.5, 0, 1, 1.1, 1, SLATE_L, 'scale'); }, 24, 'fish', 2);
    // the long back of him, going away into the sea
    G.body = swarm(G.root, b => {
      b.box(0, .16, .5, 1, .66, 1.08, SLATE, 'scale'); b.box(0, .52, .5, .62, .14, 1.04, SLATE_D, 'scale'); b.box(0, -.3, .5, .86, .34, 1.06, CREAM, 'scale');
      for (const s of [-1, 1]) { b.box(s * .5, .14, .35, .06, .28, .5, TEAL, 'scale'); b.box(s * .5, .3, .75, .07, .14, .18, AQUA); }
    }, 16, 'fish', .45);
    G.dorsal = swarm(G.root, b => { b.box(0, .5, .42, .12, 1, .5, TEAL, 'cloth'); b.box(0, .3, .76, .12, .6, .3, TEAL, 'cloth'); b.box(0, .62, .14, .2, 1.3, .12, SLATE_L, 'bone', -.25); }, 16, 'fish', .6);
    G.tail = group(G.root);
    model(G.tail, (b, l) => {
      b.box(0, 0, .6, 2.4, 2, 2.4, SLATE, 'scale');
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const y = s * (.9 + k * .82), len = 3.8 - Math.abs(k - 3) * .5; b.box(0, y, -.4 - k * .55, .5 - k * .04, .95, len, k % 2 ? TEAL : '#27808c', 'scale', s * .5); b.box(0, y + s * .2, .6 - k * .1, .62 - k * .06, .3, 1.4, SLATE_L, 'bone', s * .62); l.box(0, y, -1.6 - k * .7 - len / 4, .3, .3, .3, AQUA); }
    }, { mats: 'fish' });
  }

  /* ---------- the small one he turns into at the end ---------- */
  function buildTiny() {
    const t = G.tiny = group(G.root, 0, 0, -2);
    model(t, (b, l) => {
      ball(b, 0, .62, 0, .56, SLATE, 'scale'); b.box(0, .42, .3, .82, .42, .46, CREAM, 'scale'); b.box(0, .72, .55, .86, .14, .1, CORAL); b.box(0, .56, .55, .7, .2, .06, MOUTH);
      for (const s of [-1, 1]) { l.box(s * .28, 1, .5, .3, .32, .06, '#fff2d0'); l.box(s * .28, .99, .54, .13, .18, .04, DEEP); l.box(s * .31, 1.05, .57, .05, .05, .02, '#ffffff'); b.box(s * .82, .66, .45, .7, .06, .06, SLATE_L, 'plain', 0, s * .4, -s * .2); b.box(s * 1.2, .52, .3, .2, .06, .06, AQUA, 'plain', 0, s * .7); b.box(s * .65, .45, -.05, .5, .1, .5, TEAL, 'scale', 0, 0, -s * .4); }
      b.box(0, .5, -.66, .42, .4, .4, SLATE_D, 'scale'); b.box(0, .72, -1, .14, .7, .3, TEAL, 'cloth', .5);
      b.box(0, 1.35, -.05, .62, .2, .62, CREAM, 'cloth'); b.box(0, 1.62, -.05, .8, .36, .8, '#ffffff', 'cloth');          // a chef hat
      b.box(.92, .8, .25, .1, .8, .1, IRON, 'metal', 0, 0, -.5); b.box(1.16, 1.22, .25, .72, .1, .72, '#2e3244', 'metal', .5); l.box(1.16, 1.3, .25, .32, .05, .32, '#ffc83d', 'plain', .5);
    });
    t.visible = false;
  }

  /* ---------- dumplings, stones, markers and everything that says "here" ---------- */
  function buildProps() {
    G.dumps = D.map((_, k) => {
      const g = group(G.root), skin = group(g, 0, 1.1, 0);
      model(skin, (b, l) => {
        const tier = (y, w, h, c) => { l.box(0, y, 0, w, h, w * .74, c, 'snow'); l.box(0, y, 0, w * .74, h * .985, w, c, 'snow'); l.box(0, y, 0, w * .88, h * .97, w * .88, c, 'snow'); };
        tier(-.78, 1.7, .3, '#c89a5a'); tier(-.48, 2.15, .4, '#f0d498'); tier(-.05, 2.3, .52, '#fdebbe'); tier(.4, 2, .44, '#fff5d8'); tier(.76, 1.42, .34, '#fffbe8'); tier(1, .86, .2, '#fff5d8');
        for (let q = 0; q < 8; q++) { const a = q / 8 * TAU; l.box(Math.sin(a) * .44, 1.16, Math.cos(a) * .44, .17, .26, .6, q % 2 ? '#f0d498' : '#e4c27c', 'plain', -.55, a + .4); }
        l.box(0, 1.36, 0, .34, .34, .34, '#e4c27c', 'plain', 0, .785);
        for (let q = 0; q < 9; q++) { const a = q * 2.4, y = -.25 + rnd(q, k) * .5; l.box(Math.sin(a) * 1.14, y, Math.cos(a) * 1.14, .24, .14, .12, q % 3 ? '#4ab84a' : '#ff8a5a', 'plain', 0, a, .6); }
      });
      return { g, skin, x: 0, z: AWAY, spin: 0, pop: 0, shown: false };
    });
    const under = (geo, color, opacity) => {
      const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false }), 3), c = new THREE.Color(color);
      G.own.push(m.material); for (let k = 0; k < 3; k++) m.setColorAt(k, c); m.frustumCulled = false; G.root.add(m); return m;
    };
    G.shades = under(G.geo.disc, '#000000', .34); G.halos = under(G.geo.hoop, '#ffffff', .9); G.stems = under(G.geo.box, '#ffd86a', .55);
    // the golden marker over whatever can be hit right now
    const mark = G.mark = group(G.root);
    G.markArrow = group(mark);
    model(G.markArrow, (b, l) => {
      for (const [y, w, h] of [[1.55, .7, 1.2], [.75, 2.1, .42], [.33, 1.5, .42], [-.09, .9, .42], [-.5, .34, .4]]) { l.box(0, y, 0, w, h, .5, '#ffe14d'); l.box(0, y - .06, -.06, w + .26, h + .06, .4, '#7a3a00'); }
      l.box(-.16, 1.6, .28, .2, .9, .06, '#ffffff');
    });
    G.markRing = mesh(mark, G.geo.hoop, soft('#ffe14d', .95), 0, .16, 0); G.markRing.rotation.x = -Math.PI / 2;
    G.markFill = mesh(mark, G.geo.disc, soft('#ffc83d', .24), 0, .12, 0); G.markFill.rotation.x = -Math.PI / 2;
    mark.visible = false;
    // the mouth's welcome mat: where a dumpling has to go, and at what depth
    G.gate = group(G.root);
    const gm = soft('#ffd86a', .8);
    G.gateArrows = swarm(G.gate, b => { for (const s of [-1, 1]) b.box(s * .42, 0, 0, 1.05, .08, .34, '#ffd86a', 'plain', 0, s * .72); }, 6, 'solid', 1, true);
    G.gateRing = mesh(G.gate, G.geo.hoop, gm, 0, 0, 0);
    // the humming stones
    G.stones = [['#5ad8ff', -4, 0], ['#ff8ac8', 4, 0], ['#b8ff6a', 0, 5]].map(([hue, x, z], k) => {
      const g = group(G.root, x, 0, z);
      model(g, (b, l) => {
        b.box(0, .1, 0, 2.3, .2, 2.3, '#3c4468', 'stone'); b.box(0, .25, 0, 1.8, .14, 1.8, '#6a74a0', 'rune');
        for (let i = 0; i <= k; i++) l.box((i - k / 2) * .46, .34, .62, .26, .06, .26, hue, 'plain', 0, .785);
        l.box(0, .33, -.2, .85, .05, .85, hue, 'plain', 0, .785); l.box(0, .345, -.2, .4, .05, .4, '#ffffff', 'plain', 0, .785);
      });
      const beam = mesh(g, G.geo.box, soft(hue, .3, true), 0, 2.6, 0); beam.scale.set(.6, 4.8, .6);
      const hoop = mesh(g, G.geo.hoop, soft(hue, .9), 0, .4, 0); hoop.rotation.x = -Math.PI / 2; hoop.scale.setScalar(1.45);
      g.visible = false;
      return { g, beam, hoop, hue, x, z, lit: 0 };
    });
    G.eggRing = mesh(G.root, G.geo.hoop, soft('#ffd86a', .9), EGG[0] + .2, .12, EGG[1] + .2); G.eggRing.rotation.x = -Math.PI / 2; G.eggRing.visible = false;
    G.eggGems = motes(G.root, 9, ['#ffd86a', '#fff4c0']); G.eggGems.visible = false;
    G.zzz = swarm(G.root, b => { b.box(0, .5, 0, 1, .2, .16, '#ffffff'); b.box(0, -.5, 0, 1, .2, .16, '#ffffff'); b.box(0, 0, 0, .2, 1.2, .16, '#ffffff', 'plain', 0, 0, -.8); }, 4, 'solid', 1, true);
    G.zzz.visible = false;
    // warnings drawn by us, for wherever the floor is not flat
    const pool = (n, make) => Array.from({ length: n }, make);
    G.tdim = motes(G.root, 24, ['#ffffff'], { opacity: .27, fog: false }); G.thot = motes(G.root, 48, ['#ffffff'], { opacity: .72, fog: false }); G.tshade = motes(G.root, 24, ['#06101e'], { opacity: .34, fog: false });
    G.spots = pool(6, () => { const g = group(G.root), dim = soft('#ff4a5a', .28), hot = soft('#ff4a5a', .9); const back = mesh(g, G.geo.disc, dim), fill = mesh(g, G.geo.disc, dim), rim = mesh(g, G.geo.hoop, hot); for (const m of [back, fill, rim]) m.rotation.x = -Math.PI / 2; g.visible = false; return { g, back, fill, rim, dim, hot }; });
    G.front = motes(G.root, 56, ['#ffffff', '#bfe8ff', '#6ab8ff']); G.front.visible = false;
    // little tiles that hug the curve of his back, and the glowing sheet at the depth of a charge
    G.tiles = motes(G.root, 360, ['#ffffff'], { opacity: .82 }); G.tiles.visible = false;
    const layer = G.layer = group(G.root);
    G.sheet = mesh(layer, G.geo.disc, soft('#ff2a8a', .3), 0, 0, 0); G.sheet.rotation.x = -Math.PI / 2; G.sheet.scale.setScalar(14);
    G.sheetRim = mesh(layer, G.geo.hoop, soft('#ffd23d', .95), 0, .03, 0); G.sheetRim.rotation.x = -Math.PI / 2; G.sheetRim.scale.setScalar(14.6);
    G.posts = motes(layer, 14, ['#ffd23d', '#ff5aa8']); layer.visible = false;
    G.chevrons = swarm(G.root, b => { for (const s of [-1, 1]) b.box(0, 0, s * .34, 1.1, .08, .3, '#bff8ff', 'plain', 0, s * .75); }, 18, 'solid', 1, true);
    G.chevrons.visible = false;
    G.chevronBlue = G.chevrons.material; G.chevronRed = new THREE.MeshBasicMaterial({ color: '#ff5a5a', vertexColors: true, map: kit.atlas }); G.chevronRed.onBeforeCompile = M.glow.onBeforeCompile; G.chevronRed.customProgramCacheKey = M.glow.customProgramCacheKey; G.own.push(G.chevronRed);
    G.wind = motes(G.root, 34, ['#eafffc', '#9af4ff'], { opacity: .7 }); G.wind.visible = false;
    G.splats = [0, 1, 2, 3].map(() => { const m = motes(G.root, 14, ['#6a3e22', '#8a5a2a'], { opacity: .85 }); m.visible = false; return m; });
    G.teeth = motes(G.root, 14, [BONE, CORAL]); G.teeth.visible = false;
    // drops, spray and the things he spits back out
    G.spray = motes(G.root, 130, ['#8ad8ff', '#ffffff', '#3a9aa8', '#bff8ff']);
    G.treasure = motes(G.root, 60, ['#ffc83d', CORAL, AQUA, CREAM, '#ff9a5a', '#b070d0']);
    G.drops = Array.from({ length: 190 }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: .3, life: 0 }));
  }

  /* ---------- high water ---------- */
  const BUBBLES = [[-8.5, 4], [8, -1], [.5, 10.5]];
  function buildSwim() {
    const g = G.swim = group(G.root);
    const top = G.surface = group(g, 0, WATER, CZ);
    const sheen = mesh(top, G.geo.disc, soft('#7ae8f0', .12), 0, 0, 0); sheen.rotation.x = -Math.PI / 2; sheen.scale.setScalar(90);
    G.ripples = motes(top, 90, ['#eafffc', '#8ae8f0'], { opacity: .55 });
    G.wall = mesh(g, new THREE.CylinderGeometry(17.4, 17.4, 1, 48, 1, true), soft('#1a8a9a', .2, false, THREE.BackSide), 0, 0, CZ);
    G.caustics = motes(g, 56, ['#7af0e0'], { opacity: .24, add: true });
    G.bubbles = motes(g, 90, ['#eafffc', '#bff8ff', AQUA], { opacity: .75 });
    G.columns = swarm(g, b => { for (let q = 0; q < 24; q++) b.box(Math.sin(q / 24 * TAU) * 1.45, 0, Math.cos(q / 24 * TAU) * 1.45, .4, .08, .18, AQUA, 'plain', 0, q / 24 * TAU); }, 3, 'solid', 1, true);
    model(g, (b, l) => { for (const [x, z] of BUBBLES) { b.box(x, .14, z, 1.9, .26, 1.9, '#62546a', 'stone'); for (let q = 0; q < 6; q++) { const a = q * 1.05; b.box(x + Math.sin(a) * .65, .35, z + Math.cos(a) * .65, .4, .34, .4, CREAM_D, 'bone'); l.box(x + Math.sin(a) * .65, .56, z + Math.cos(a) * .65, .2, .08, .2, AQUA); } } });
    // the breath bar over this device's goblin
    const bar = G.bar = group(G.root);
    mesh(bar, G.geo.box, flat('#0a1a2a', false)).scale.set(1.62, .3, .06);
    G.barFill = mesh(bar, G.geo.box, soft('#6affd8', 1), 0, 0, .05);
    G.shadow = mesh(G.root, G.geo.hoop, soft('#ffffff', .7), 0, .11, 0); G.shadow.rotation.x = -Math.PI / 2; G.shadow.scale.setScalar(.6);
    g.visible = bar.visible = G.shadow.visible = false;
  }

  /* ---------- log roll: his back, the river, its banks and its arches ---------- */
  const CORNERS = [[-3.4, -9.3], [3.4, -9.3]], FIN = [-5.4, -1.2];
  const cyl = x => LIFT + Math.sqrt(36 - Math.min(34, x * x)) - 6;
  function buildRide() {
    const g = G.ride = group(G.root);
    const river = group(g, 0, .12, CZ);
    bands(river, [[0, 130, TEAL]], 0);
    model(river, b => { for (const x of [-13, 13]) b.box(x, -.03, 0, 5, .1, 150, '#174f68'); }, { dense: .1 });
    G.streaks = motes(g, 110, ['#9ae8e8', '#ffffff', '#4ab0b8']);
    const back = G.back = group(g, 0, LIFT - 6, 0);
    model(back, (b, l) => {
      const N = 36;
      for (let k = 0; k < N; k++) {                              // staves of the log, so the roll is easy to see
        const a = k / N * TAU, under = Math.cos(a) < -.3;
        b.box(Math.sin(a) * 5.66, Math.cos(a) * 5.66, 2, 1.04, .66, 25.6, under ? (k % 2 ? CREAM : CREAM_D) : [SLATE, SLATE, SLATE_D][k % 3], 'scale', 0, 0, -a);
      }
      for (let k = 0; k < 6; k++) b.box(0, 0, -9.6 + k * 4.6, 7.8, 7.8, .5, SLATE_D, 'plain', 0, 0, k * .26);   // closes the ends
      for (const z of [-10.6, 14.8]) { b.box(0, 0, z, 8.4, 8.4, .6, SLATE_D, 'scale'); b.box(0, 0, z, 8.4, 8.4, .62, SLATE_D, 'scale', 0, 0, .785); }
      for (let k = 0; k < 84; k++) {
        const a = rnd(k, 101) * TAU, z = -10 + rnd(k, 102) * 23.5, s = .4 + rnd(k, 103) * .9;
        const at = (r, w, h, d, c, kind, lamp) => (lamp ? l : b).box(Math.sin(a) * r, Math.cos(a) * r, z, w, h, d, c, kind, 0, 0, -a);
        if (k % 7 === 0) at(6.06, .34, .14, .9, AQUA, 'plain', true);
        else if (k % 5 === 0) { at(6, s, .2, s, CREAM, 'bone'); at(6.12, s * .55, .14, s * .55, CREAM_D, 'stone'); }
        else at(5.99, s, .07, s * 1.6, k % 2 ? TEAL : '#34406c', 'scale');
      }
      for (let k = 0; k < 12; k++) for (let q = 0; q < 2; q++) { const a = (k + q * .5) / 12 * TAU; b.box(Math.sin(a) * 6, Math.cos(a) * 6, -7 + q * 11, 1.2, .1, .5, CORAL, 'stone', 0, 0, -a); }
    }, { dense: .35, receive: true });
    model(g, (b, l) => {                                        // the tail end of him, sloping into the river
      for (let k = 0; k < 5; k++) b.box(0, LIFT - 3.2 - k * .55, 15.4 + k * 1.3, 8.4 - k * 1.3, 5 - k * .5, 1.4, k % 2 ? SLATE : SLATE_D, 'scale');
    }, { dense: .4 });
    G.fin = group(g, 0, LIFT - .1, (FIN[0] + FIN[1]) / 2);
    model(G.fin, (b, l) => {
      for (let k = 0; k < 7; k++) { const h = 2.3 - Math.abs(k - 2) * .24, z = -1.85 + k * .62; b.box(0, h / 2, z, .24, h, .64, k % 2 ? TEAL : '#27808c', 'cloth'); b.box(0, h + .1, z - .12, .34, .5, .24, CREAM, 'bone', -.3); }
      l.box(0, .12, 0, .5, .1, 4.4, AQUA);
    }, { mats: 'fish' });
    G.maws = CORNERS.map(([x, z]) => {
      const m = group(g, x, cyl(x) - .1, z);
      model(m, (b, l) => {
        b.box(0, .7, -.9, 3, 1.5, .8, MOUTH, 'cloth'); l.box(0, .6, -.46, 1.9, .9, .08, '#c8305a'); l.box(0, .5, -.4, 1, .5, .08, '#ff8a6a');
        b.box(0, 1.65, -.6, 3.4, .5, 1.2, CORAL); b.box(0, .1, -.1, 3.4, .3, 1.5, CORAL);
        for (const s of [-1, 1]) { b.box(s * 1.65, .8, -.65, .45, 1.8, 1.1, CORAL); b.box(s * .9, 1.3, -.2, .3, .55, .3, BONE, 'bone'); }
      }, { mats: 'fish' });
      const lip = model(m, b => { b.box(0, .75, -.35, 3, 1.3, .6, CORAL_L); b.box(0, .75, -.02, 2.4, .2, .08, '#c85a6a'); });
      const hoop = mesh(m, G.geo.hoop, soft('#ffd86a', .9), 0, .25, 1); hoop.rotation.x = -Math.PI / 2; hoop.scale.setScalar(1.5);
      return { m, lip, hoop };
    });
    // banks that slide past
    G.banks = swarm(g, b => {
      b.box(0, 1.4, 0, 7, 3.6, 12.4, '#5a4a6a', 'stone'); b.box(-.6, 3.5, -1, 5, 1.4, 9, '#3f7a5a', 'leaf'); b.box(-2.8, .9, 2.6, 2.4, 2.6, 4, '#4a3c5c', 'stone'); b.box(1, 5, 2, 3.4, 3, 4, '#6a5a7a', 'stone');
      for (const [x, z, h] of [[-1.4, -3.6, 3.4], [1.6, 1.4, 4.6], [-2, 4.4, 2.6]]) { b.box(x, 4 + h / 2, z, .45, h, .45, '#4a3040', 'bark'); b.box(x, 4 + h, z, 2.6, 1.3, 2.6, '#ff9ab8', 'leaf'); b.box(x, 4.7 + h, z, 1.7, .9, 1.7, '#ffc0d0', 'leaf'); }
      for (let q = 0; q < 6; q++) b.box(-3.4, .5 + rnd(q, 4) * 1.2, -5 + q * 2, .6, 1.2, .6, q % 2 ? CORAL : AQUA, 'stone');
    }, 14, 'solid', .3);
    // arches: two stone shoulders that slide apart to make the gap, and a span high over it
    G.arches = [0, 1].map(() => {
      const root = group(g), sides = [-1, 1].map(s => {
        const h = group(root);
        model(h, (b, l) => {
          for (let k = 0; k < 7; k++) { const x = s * (.7 + k * 2.25); b.box(x, 1.7, 0, 2.3, 4.2 + (k % 2) * .5, 1.3 + (k % 3) * .12, k % 2 ? '#d89a72' : '#c4845e', 'brick'); b.box(x, 4.2 + (k % 2) * .25, 0, 2.3, .5, 1.7, '#ffe0b8', 'stone'); }
          b.box(s * .45, 4.9, 0, 1.3, 1.1, 1.5, '#d89a72', 'brick'); b.box(s * -.05, 5.75, 0, 1.5, .8, 1.4, '#c4845e', 'brick');
          for (let k = 0; k < 4; k++) b.box(s * (1.5 + k * 3.4), 4.7, .2, 1.1, .7 + k % 2 * .5, 1, '#3f7a5a', 'leaf');
          l.box(s * .1, 2.1, .72, .3, 4.2, .1, '#5cff8a'); for (let k = 0; k < 7; k++) l.box(s * (1.3 + k * 2), 3, .74, .8, 1.3, .1, k % 2 ? '#ffd23d' : '#ff3a4a', 'plain', 0, 0, .6 * s); l.box(s * 7.9, 4.5, .9, 15.4, .26, .1, '#ff3a4a');
        }, { dense: .5 });
        return h;
      });
      const span = model(root, (b, l) => { b.box(0, 6.2, 0, 4.4, .8, 1.3, '#ffe0b8', 'brick'); l.box(0, 5.76, .5, 1, .12, .1, '#5cff8a'); });
      const lit = mesh(root, G.geo.box, soft('#5cff8a', .34, true));
      root.visible = false;
      return { root, sides, span, lit };
    });
    g.visible = false;
  }

  /* ---------- the moves. Each is pure: marks(state) says where and when, so every device and every bot agrees ---------- */
  const MOVES = [null, { key: 'lash', dur: 4 }, { key: 'tail', dur: 5 }, { key: 'mud', dur: 3.8 }, { key: 'gulp', dur: 4.8 }, { key: 'bubbles', dur: 2.8 }, { key: 'charge', dur: 4.8 }, { key: 'geyser', dur: 3.6 }, { key: 'arch', dur: 6.2 }, { key: 'yawn', dur: YAWN }, { key: 'roar', dur: 1.4 }];
  const ID = Object.fromEntries(MOVES.map((m, i) => [m?.key, i]));
  const DECKS = [null, ['lash', 'mud', 'tail', 'bubbles', 'lash', 'gulp', 'tail', 'mud'], ['lash', 'charge', 'mud', 'gulp', 'lash', 'bubbles', 'charge', 'mud'], ['geyser', 'arch', 'lash', 'gulp', 'arch', 'geyser', 'bubbles', 'arch'], []];
  const phaseIx = () => clamp(S.phase, 1, 3);
  const rate = () => PACE[phaseIx()] * (S.win > 0 ? .4 : 1);       // during a window he still swings, slowly
  const depthOf = seq => (seq % 10) * .6;                          // the depth a wind-up was aimed at travels inside seq
  const mouthDepth = pt => 2.4 + 1.5 * Math.sin(pt * .9 + S.seed);
  const sideOf = () => rnd(S.seed, S.seq) < .5 ? -1 : 1;
  const swimming = () => S.phase === 2;
  const flatFloor = () => S.phase === 1;
  function marks() {
    const m = MOVES[S.move]; if (!m) return [];
    const ph = phaseIx(), P = PACE[ph], lead = tier => WARN[tier][ph - 1] * P, d = depthOf(S.seq), two = S.bx < 50, out = [];
    const lane = (at, x, z, dir, len, tier, more) => out.push({ kind: 'lane', at, hit: at + lead(tier), x: r1(x), z: r1(z), dir: r2(dir), len: r1(len), w: 2.6, tier, y: d, src: m.key + out.length, ...more });
    const toward = (at, x, z, tx, tz, tier, more) => lane(at, x, z, Math.atan2(tx - x, tz - z), clamp(Math.hypot(tx - x, tz - z) + 4, 8, 27), tier, more);
    const spot = (at, x, z, r, tier, more) => out.push({ kind: 'spot', at, hit: at + lead(tier), x: r1(x), z: r1(z), r, tier, y: d, src: m.key + out.length, ...more });
    if (m.key === 'lash') {
      const s = S.ax < 0 ? -1 : 1;
      toward(.45, s * 7.2, -11.2, S.ax, S.az, 'M', { fx: 'undertow-whisk', color: '#ff4a6a', whisk: s });
      if (two) toward(S.phase === 3 ? 1.45 : 1.05, -s * 7.2, -11.2, S.bx, S.bz, 'M', { fx: 'undertow-whisk', color: '#ff4a6a', whisk: -s });
    } else if (m.key === 'mud') {
      const base = clamp(Math.atan2(S.ax, S.az + 13.5), -.6, .6);
      for (const k of [-1, 0, 1]) lane(.6 + (k + 1) * .12, k * 1.4, -13.5, base + k * .7, 27, 'M', { fx: 'undertow-mud', color: '#d8782a', st: 'ink' });
      if (two) toward(1.5, 0, -13.5, S.bx, S.bz, 'M', { fx: 'undertow-mud', color: '#d8782a', st: 'ink' });
    } else if (m.key === 'gulp') spot(2.2, 0, -10, 3.5, 'H', { fx: 'undertow-bite', color: '#ff3a8a', y: mouthDepth(S.pt), bite: true });
    else if (m.key === 'tail') out.push({ kind: 'front', at: .4, hit: .4 + lead('M') + .3, x: clamp(S.ax * .4, -5, 5), z: 21, r: 6, v: 11 / P, tier: 'M', src: 'tail' });
    else if (m.key === 'charge') out.push({ kind: 'sweep', at: .3, hit: .3 + lead('H') + .9, x: 17, v: 30 / P, y: d, tier: 'H', src: 'charge' });
    else if (m.key === 'geyser') {
      [0, -4.4, 4.4].forEach((dz, k) => spot(.3 + k * .35, S.ax, clamp(S.az + dz, -7.5, 11.5), 1.7, 'M', { fx: 'geyser', color: '#ffd23d' }));
      if (two) spot(.8, S.bx, clamp(S.bz, -7.5, 11.5), 1.7, 'M', { fx: 'geyser', color: '#ffd23d' });
    } else if (m.key === 'arch') out.push({ kind: 'arch', at: .3, hit: .3, x: S.ax, gap: 3.8, z: -40, v: 13 / P, tier: 'B', src: 'arch' });
    return out;
  }
  const frontR = (m, t) => m.r + Math.max(0, t - m.hit) * m.v;
  const sweepX = (m, t) => m.x - Math.max(0, t - m.hit) * m.v;
  const archZ = (m, t) => m.z + Math.max(0, t - m.at) * m.v;
  const inLane = (m, x, z) => { const dx = x - m.x, dz = z - m.z, u = dx * Math.sin(m.dir) + dz * Math.cos(m.dir), v = dx * Math.cos(m.dir) - dz * Math.sin(m.dir); return u > -.3 && u < m.len && Math.abs(v) < m.w / 2 + .35; };
  // would a goblin at x, y, z be caught by this mark as the move clock runs from a to b?
  function caught(m, x, y, z, a, b) {
    const depth = swimming() && S.win <= 0 ? y + .6 : m.y + 0;       // on a dry floor depth does not matter
    if (m.kind === 'lane') return a < m.hit && b >= m.hit && Math.abs(depth - m.y) < 1.25 && inLane(m, x, z);
    if (m.kind === 'spot') return a < m.hit && b >= m.hit && Math.abs(depth - m.y) < (m.bite ? 2.2 : 1.25) && Math.hypot(x - m.x, z - m.z) < m.r + .3;
    if (b < m.hit) return false;
    if (m.kind === 'front') { const d = Math.hypot(x - m.x, z - m.z); return d >= frontR(m, a) - .45 && d <= frontR(m, b) + .45 && frontR(m, a) < 36; }
    if (m.kind === 'sweep') return (swimming() ? Math.abs(y + .6 - m.y) < 1.3 : true) && x <= sweepX(m, a) + 1.6 && x >= sweepX(m, b) - 1.6;
    const z0 = archZ(m, a), z1 = archZ(m, b);
    return z >= z0 - .6 && z <= z1 + .6 && Math.abs(x - m.x) > m.gap / 2 - .35;
  }

  /* ---------- the current: a band of water that shoves sideways, added on top of another move ---------- */
  function current() {
    if (!swimming() || S.win > 0 || S.trans || ![ID.lash, ID.mud].includes(S.move) || Math.floor(S.seq / 10) % 3 !== 1 || S.t < .2 || S.t > 3.2) return null;
    return { z: clamp(S.az, -5, 9), half: 3.6, vx: sideOf() * 2.4 };
  }
  // how hard his back rolls: a new mind every few seconds, always readable a second early on the fin
  function rollAt(t) {
    if (t < 2) return 0;
    const seg = Math.floor((t - 2) / 3.6), u = (t - 2) - seg * 3.6;
    const want = k => k < 0 ? 0 : (rnd(S.seed + 9, k) < .5 ? -1 : 1) * (rnd(S.seed + 8, k) < .18 ? 0 : .55 + rnd(S.seed + 7, k) * .45);
    return lerp(want(seg - 1), want(seg), ease(u / .9));
  }

  /* ---------- the water: how high the sea stands round the stair ---------- */
  const waterGoal = () => !swimming() ? 0 : S.trans ? WATER * ramp(TR[2] - S.trans, 1, 3.2) : S.win > 0 || S.move === ID.yawn ? .1 : WATER;

  /* ---------- choosing where a move lands (host) ---------- */
  function begin(key, pace) {
    const party = ctx.party().filter(q => q.alive), who = party.length ? party : [{ x: 0, y: 0, z: 5 }];
    L.turn = (L.turn + 1) % 9999;
    const a = who[L.turn % who.length], b = who.length > 1 ? who[(L.turn + 1) % who.length] : null;
    const depth = clamp(Math.round((key === 'charge' ? clamp(a.y ?? 0, .8, 4.6) + .6 : (a.y ?? 0) + .6) / .6), 0, 9);
    let [ax, az] = inside(a.x, a.z, 12), [bx, bz] = b ? inside(b.x, b.z, 12) : [NONE, 0];
    if (S.phase === 3) { ax = clamp(a.x, -3.6, 3.6); az = clamp(a.z, -6, 10); if (b) { bx = clamp(b.x, -3.6, 3.6); bz = clamp(b.z, -6, 10); } }
    if (key === 'arch') { ax = clamp(a.x + rand(-2.4, 2.4), -2.9, 2.9); }
    S.move = ID[key]; S.t = 0; S.seq = L.turn * 10 + depth;
    Object.assign(S, { ax: r1(ax), az: r1(az), bx: r1(bx), bz: r1(bz) });
    newMove();
    L.sent = -1;
  }
  function newMove() { L.prevT = S.t; L.cued = S.t < .15 ? -1 : S.t; }

  // host: hand this move's marks to the floor warnings (flat landing only) and fire its bubbles
  function send() {
    const upTo = S.t, from = L.sent, P = PACE[phaseIx()];
    if (flatFloor()) for (const m of marks()) {
      if (m.at <= from || m.at > upTo || (m.kind !== 'lane' && m.kind !== 'spot')) continue;
      const o = { x: m.x, z: m.z, time: r2((m.hit - m.at) / rate()), dmg: Math.round(DMG[m.tier] * hurtScale()), knock: m.tier === 'H' ? 14 : 10, color: m.color, fx: m.fx };
      if (m.kind === 'lane') Object.assign(o, { dir: m.dir, len: m.len, width: m.w }); else o.r = m.r;
      ctx.warn(o);
      L.dangerUntil = Math.max(L.dangerUntil, L.clock + o.time);
    }
    if (S.move === ID.bubbles) for (const at of [.7, 1.7]) if (at > from && at <= upTo) bubbleRing(at > 1 ? -sideOf() : sideOf(), false, P);
    L.sent = upTo;
  }
  // a slow fan of bubbles from a gill, with two gaps
  function bubbleRing(side, light, P) {
    const who = ctx.party().filter(q => q.alive); if (!who.length) return;
    // they leave from inside the open floor: a bolt born over a wall cell dies at once
    const q = who[Math.random() * who.length | 0], x = side * 7, z = -9.4, aim = Math.atan2(q.x - x, q.z - z), n = light ? 7 : 11;
    const y = swimming() ? clamp(q.y + .7, .9, WATER) : S.phase === 3 ? cyl(q.x) + .8 : .9;
    for (let k = 0; k < n; k++) { if (k === (light ? 2 : 3) || k === (light ? 5 : 7)) continue; ctx.bolt(x, y, z, r2(aim + (k - (n - 1) / 2) * .2), 5.2 * P, '#9af4ff', Math.round(DMG.L * hurtScale()), .55, 5); }
    tone(500, 1100, .18, 'sine', .1); tone(700, 1400, .15, 'sine', .08, .08);
  }

  /* ---------- the dumplings (host) ---------- */
  const DEPTHS = [1, 2.4, 3.8];
  const depthK = k => DEPTHS[(k + Math.floor(rnd(S.seed, 77) * 3)) % 3];
  const need = () => goblins() > 2 ? 3 : 2;
  const corner = () => rnd(S.seed, 300 + S.fed) < .5 ? 0 : 1;          // which corner of his mouth is open, on his back
  function serve(k, pop = true) {
    const d = D[k], a = [-.9, .9, 0][k] + rand(-.35, .35);
    if (S.phase === 3) { d.x = [-2.4, 2.4, 0][k] + rand(-.6, .6); d.z = 11 - k * 1.2; d.vx = 0; d.vz = -1; }
    else { d.x = r1(Math.sin(a) * 6.5 + rand(-1, 1)); d.z = r1(-1.5 + Math.cos(a) * 4 + rand(-1, 1)); d.vx = d.vz = 0; }
    d.wait = 0; d.hover = 0;
    if (pop) { emit(d.x, 1, d.z, ['#ffffff', '#f4e2c0'], { n: 14, speed: 3, up: 3, size: .24 }); tone(300, 600, .15, 'triangle', .08); }
  }
  const serveAll = () => { for (let k = 0; k < 3; k++) serve(k, false); };
  const clearDumplings = () => { for (const d of D) { d.x = 0; d.z = AWAY; d.vx = d.vz = 0; d.wait = 0; } };
  function swallow(k) {
    const d = D[k];
    emit(d.x, 1.6, d.z - .8, ['#f4e2c0', '#ffffff', CORAL], { n: 30, speed: 6, up: 4, size: .3 });
    d.x = 0; d.z = AWAY; d.vx = d.vz = 0; d.wait = 1.4;
    S.fed++;
    if (S.fed < need()) { L.chomp = L.clock; }
  }
  function bonk(sw, k) {
    const d = D[k];
    let dx = d.x - sw.x, dz = d.z - sw.z; const dist = Math.hypot(dx, dz) || .01;
    const face = sw.face ?? Math.atan2(dx, dz);
    let dir = Math.atan2(dx / dist + Math.sin(face) * .8, dz / dist + Math.cos(face) * .8);
    // a kind nudge when the shot is already nearly on target
    const [gx, gz] = S.phase === 3 ? CORNERS[corner()] : [clamp(d.x, -2.5, 2.5), -11];
    const want = Math.atan2(gx - d.x, gz - d.z), off = wrap(want - dir);
    if (Math.abs(off) < .95) dir += off * .85;
    const speed = S.phase === 3 ? 10 : 14;
    d.vx = Math.sin(dir) * speed; d.vz = Math.cos(dir) * speed; d.hover = 0;
  }
  function stepDumplings(dt, swings) {
    if (S.win > 0 || S.trans || S.phase > 3 || S.move === ID.yawn) return;
    if (S.fed >= need()) return;
    for (let k = 0; k < 3; k++) {
      const d = D[k];
      if (d.z <= AWAY + 1) { if ((d.wait -= dt) <= 0) serve(k); continue; }
      for (const sw of swings) {
        const dx = d.x - sw.x, dz = d.z - sw.z, dist = Math.hypot(dx, dz);
        if (dist > 2.7 || (dist > 1.6 && Math.abs(wrap(Math.atan2(dx, dz) - (sw.face ?? 0))) > 1.6)) continue;
        if (swimming() && L.water > 1.5 && Math.abs((sw.y ?? 0) + .6 - depthK(k)) > 1.8) continue;
        bonk(sw, k);
      }
      if (!ctx.swings) for (const q of ctx.party()) { const dx = d.x - q.x, dz = d.z - q.z, dist = Math.hypot(dx, dz); if (q.alive && dist < 1.4) { d.vx = dx / (dist || 1) * 6; d.vz = dz / (dist || 1) * 6; } }
      d.x += d.vx * dt; d.z += d.vz * dt;
      for (let j = 0; j < 3; j++) { const o = D[j]; if (j === k || o.z <= AWAY + 1 || (swimming() && depthK(j) !== depthK(k))) continue; const dx = d.x - o.x, dz = d.z - o.z, dist = Math.hypot(dx, dz); if (dist > .01 && dist < 2.2) { d.x += dx / dist * (2.2 - dist) / 2; d.z += dz / dist * (2.2 - dist) / 2; d.vx += dx / dist * 2 * dt; } }
      if (S.phase === 3) {
        const relax = Math.min(1, dt * 1.6);
        d.vx += (S.roll * 1.6 - d.vx) * relax; d.vz += (-1.7 - d.vz) * relax;
        if (Math.abs(d.x) > 4.9) { emit(d.x, .3, d.z, ['#bff8ff', '#ffffff'], { n: 24, speed: 4, up: 7, size: .28 }); float(d.x, 2, d.z, 'SPLOOSH', '#bff8ff'); d.x = 0; d.z = AWAY; d.wait = 1.2; continue; }
        if (Math.abs(d.x) < 1 && d.z > FIN[0] - .8 && d.z < FIN[1] + .8) { const s = d.x < 0 ? -1 : 1; d.x = s; d.vx = s * Math.abs(d.vx) * .6 + s; }
        if (d.z > RIDE_Z[1]) { d.z = RIDE_Z[1]; d.vz = -Math.abs(d.vz); }
        if (d.z < -8.4) {
          const [cx] = CORNERS[corner()];
          if (Math.abs(d.x - cx) < 1.9 && S.open > .5) swallow(k);
          else { d.z = -8.4; d.vz = 3; emit(d.x, 3, d.z, ['#ffffff'], { n: 6, speed: 3, up: 2 }); }
        }
      } else {
        const drag = Math.exp(-.9 * dt); d.vx *= drag; d.vz *= drag;
        const mouthway = Math.abs(d.x) < 5.2 && d.z < -8.6;
        if (mouthway) {
          const level = !swimming() || L.water < 1.5 || Math.abs(depthK(k) - mouthDepth(S.pt)) < 1.5;
          if (d.z < -9.9) {
            if (S.open > .5 && level) swallow(k);
            else { d.z = -9.9; if (d.vz < -3) { d.vz = -d.vz * .3; tone(200, 120, .1, 'square', .08); } else d.vz = 0; d.vx *= .9; }
          }
        } else {
          const dz = d.z - CZ, r = Math.hypot(d.x, dz), max = RAD - 1.1;
          if (r > max) { const nx = d.x / r, nz = dz / r, vn = d.vx * nx + d.vz * nz; d.x = nx * max; d.z = CZ + nz * max; if (vn > 0) { d.vx -= nx * vn * 1.7; d.vz -= nz * vn * 1.7; } }
        }
      }
    }
  }
  // the blows that started since the last frame, however this device is able to hear of them
  function swingsNow() {
    if (ctx.swings) return ctx.swings() ?? [];
    const out = [];
    ctx.party().forEach((q, k) => { if (q.swing !== undefined && L.swung[k] !== undefined && q.swing !== L.swung[k]) out.push({ peer: q.peer, x: q.x, y: q.y, z: q.z, face: q.face }); L.swung[k] = q.swing; });
    return out;
  }

  /* ---------- the host's turn: feed, yawn, window, roar, and on to the next arena ---------- */
  const gate = b => S.phase === 1 ? b.max * 2 / 3 : S.phase === 2 ? b.max / 3 : 1;
  const strained = () => L.lost >= 2;
  function nextMove(b) {
    if (!L.deck.length) L.deck = [...DECKS[S.phase]];
    let key = L.deck.shift();
    if (S.phase === 2 && key === 'charge' && L.water < 3) key = 'lash';
    begin(key);
  }
  function hostTurn(b, dt, swings) {
    ctx.party().forEach((q, k) => { if (L.alive[k] && !q.alive) L.lost++; L.alive[k] = q.alive; });
    if (S.phase === 4) return finale(b, dt);
    const open = S.move === ID.charge ? 0 : S.move === ID.roar ? .2 : S.move === ID.gulp && S.t > 3 && S.t < 4.3 ? 0 : 1;
    S.open = r2(S.open + clamp(open - S.open, -dt * 4, dt * 4));
    S.roll = S.phase === 3 ? r2(S.win > 0 || S.move === ID.yawn ? 0 : rollAt(S.pt) * (S.move === ID.arch ? .43 : S.move === ID.lash || S.move === ID.geyser ? .25 : 1)) : 0;      // he steadies to strike
    stepDumplings(dt, swings);
    if (S.win > 0) {
      if (S.win <= dt) {                              // the window shuts: he shakes it off and roars
        S.win = 0; S.allow = 0; S.fed = 0;
        begin('roar');
      } else S.win -= dt;
      if (S.move && S.win > 0) send();
      return;
    }
    if (S.move) {
      send();
      if (S.t >= MOVES[S.move].dur) {
        const done = MOVES[S.move].key;
        S.move = 0; S.t = 0; L.cool = REST[S.phase] + (strained() ? .2 : 0);
        if (done === 'yawn') {                        // and there is the window
          S.win = r2(6 + .5 * (goblins() - 1) + (strained() ? 1 : 0)); S.allow = ALLOW; L.windows++;
          L.cool = REST[S.phase];
          begin(S.phase === 3 ? 'geyser' : S.phase === 2 ? 'lash' : 'mud');
        }
        if (done === 'roar') serveAll();
      }
      return;
    }
    const safe = L.clock > L.dangerUntil + .2;
    if (b.hp <= gate(b) + .5) { if (safe) advance(b); return; }
    if (S.fed >= need()) { if (safe) { clearDumplings(); begin('yawn'); } return; }
    if ((L.cool -= dt) <= 0 && ctx.party().some(q => q.alive)) nextMove(b);
    if (SIDE[S.phase] && S.move !== ID.arch && S.move !== ID.charge && (L.side -= dt) <= 0) {
      L.side = SIDE[S.phase] * (goblins() > 2 ? .8 : 1);
      bubbleRing(Math.random() < .5 ? -1 : 1, true, PACE[S.phase]);
    }
  }
  function advance(b) {
    S.phase++; S.trans = TR[S.phase]; S.pt = 0; S.fed = 0; S.move = 0; S.t = 0; S.win = 0; S.allow = 0; S.roll = 0;
    S.seed = 1 + (Math.random() * 9998 | 0);
    L.deck = []; L.cool = .8; L.side = SIDE[S.phase] || 9; L.lost = 0; L.lastTr = 0;
    clearDumplings();
    ctx.party().filter(q => q.alive).slice(0, 4).forEach(q => ctx.drop?.(r1(q.x), r1(q.z), [40]));
  }
  /* ---------- too tired to go on: hum him to sleep, hatch the egg, or just give him a tap ---------- */
  const modeOf = () => Math.floor(S.pick / 100), stonesDone = () => Math.floor(S.pick / 10) % 10;
  const order = () => [0, 1, 2].map(k => [rnd(S.seed + 41, k), k]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const hasStones = () => !!ctx.has?.('lullaby_stones');
  function finale(b, dt) {
    S.open = modeOf() === 1 ? 0 : .35; S.roll = 0;
    let mode = modeOf(), done = stonesDone();
    const party = ctx.party().filter(q => q.alive);
    if (!mode && hasStones()) {
      const on = G.stones.findIndex(s => party.some(q => Math.hypot(q.x - s.x, q.z - s.z) < 1.3));
      if (on < 0) { L.stoneAt = -1; L.stoneFor = 0; }
      else {
        if (on !== L.stoneAt) { L.stoneAt = on; L.stoneFor = 0; L.stoneUsed = false; }
        L.stoneFor += dt;
        if (L.stoneFor > .7 && !L.stoneUsed) {
          L.stoneUsed = true;
          if (on === order()[done]) done++;
          else if (!(done && on === order()[done - 1])) done = on === order()[0] ? 1 : 0;
          if (done >= 3) mode = 1;
        }
      }
    }
    if (!mode) {
      const dancing = party.some(q => q.emote === 1 && Math.hypot(q.x - EGG[0], q.z - EGG[1]) < 3.4);
      L.dance = clamp(L.dance + (dancing ? dt : -dt * .15), 0, 3);
      if (L.dance >= 3) mode = 2;
    }
    S.pick = mode * 100 + Math.min(3, done) * 10 + Math.min(9, Math.floor(L.dance * 3.01));
  }

  /* ---------- damage ---------- */
  function damageIn(b, dmg) {                      // host: what a blow is really allowed to take
    if (b.dead || b.intro > 0 || S.trans || !(dmg > 0)) return 0;
    if (S.phase === 4) return S.pt > 1.8 ? b.hp : 0;
    if (S.win <= 0) return 0;
    let d = clamp(dmg, .007 * b.max, .04 * b.max);
    d = Math.max(0, Math.min(d, S.allow * b.max, b.hp - gate(b)));
    S.allow = Math.max(0, S.allow - d / b.max);
    if ((S.allow <= .001 || b.hp - d <= gate(b) + .5) && S.win > .5) { S.win = .5; float(L.weak?.x ?? 0, 5, L.weak?.z ?? -8, 'HE PULLS BACK', '#ffffff'); tone(160, 70, .5, 'sawtooth', .14); }
    return d;
  }

  /* ---------- this device's own goblin: swim, ride, be shoved, be caught ---------- */
  function hurtBy(dmg, tag, dx = 0, dz = 1, knock = 8, st = null) {
    const me = ctx.me;
    if (me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0 || L.clock < (L.tick[tag] ?? 0)) return false;
    L.tick[tag] = L.clock + .9; ctx.strike(Math.round(dmg * hurtScale()), dx, dz, knock); if (st) status(st, 3);
    return true;
  }
  function place(x, z, grace = 1.2) { const me = ctx.me; me.x = x; me.z = z; me.vx = me.vz = me.kx = me.kz = 0; me.shieldT = Math.max(me.shieldT ?? 0, grace); }
  function goblin(dt) {
    const me = ctx.me;
    const rolled = me.dodgeT > 0 && !(L.dodge > 0); L.dodge = me.dodgeT;
    if (me.dead > 0) { L.down = true; L.held = false; return; }
    const revived = L.down; L.down = false;
    if (revived && (S.phase === 2 || S.phase === 3)) { L.breath = 12; L.y = swimming() ? Math.max(0, L.water - 1) : 0; place(S.phase === 3 ? 0 : me.x, S.phase === 3 ? 6 : me.z); }
    // ---- which floor are we on ----
    if (S.phase === 2) {
      const flooding = S.trans > 0;
      if (flooding) L.y = Math.max(L.y, Math.min(2.6, L.water - 1.4));
      else if (L.water < 1.5) L.y = Math.max(0, L.y - 9 * dt);
      else {
        if (rolled) { L.kick += 2.5; tone(400, 800, .12, 'sine', .08); emit(me.x, L.y + .2, me.z, ['#eafffc', '#9af4ff'], { n: 10, speed: 2, up: -2, g: -5, life: .6, size: .16 }); }
        const step = Math.min(L.kick, 10 * dt);
        L.kick -= step; L.y += step;
        if (!step) L.y -= 1.6 * dt;
        if (me.dodgeT > 0) { me.x -= (me.dodgeX ?? 0) * 6 * dt; me.z -= (me.dodgeZ ?? 0) * 6 * dt; }      // water takes most of a Roll's run: the kick goes up
      }
      L.y = clamp(L.y, 0, Math.max(0, Math.min(WATER - .6, L.water - .6)));
      me.y = L.y; me.vy = 0; L.held = true;
    } else if (S.phase === 3) {
      const up = S.trans ? ramp(TR[3] - S.trans, 1.5, 2.7) : 1;
      if (up > 0) {
        const k = S.trans ? Math.min(1, dt * 5) : 1;
        if (S.trans) { me.x = lerp(me.x, clamp(me.x, -3.8, 3.8), k); me.z = lerp(me.z, clamp(me.z, -5, 10), k); }
        else {
          if (S.win <= 0) me.x += S.roll * 2.8 * dt;
          me.z = clamp(me.z, RIDE_Z[0], RIDE_Z[1]);
          if (me.z > FIN[0] && me.z < FIN[1] && Math.abs(me.x) < .5 && me.dodgeT <= 0) me.x = (me.x < 0 ? -1 : 1) * .5;
          if (Math.abs(me.x) > EDGE) {
            emit(me.x, .3, me.z, ['#bff8ff', '#ffffff'], { n: 30, speed: 4, up: 8, size: .3 }); float(me.x, 2, me.z, 'SPLASH!', '#bff8ff'); tone(500, 80, .4, 'sawtooth', .14);
            hurtBy(DMG.M, 'splash', 0, 0, 0);
            place(0, clamp(me.z, -7, 10), 1.2);
          }
        }
        me.y = cyl(me.x) * up; me.vy = 0; L.held = true;
      } else { L.y = Math.max(0, L.y - 9 * dt); me.y = L.y; me.vy = 0; }
    } else if (L.held) {                             // back to a flat floor
      L.y = Math.max(0, me.y - 8 * dt); me.y = L.y; me.vy = 0; if (L.y <= 0) L.held = false;
    }
    // ---- breath ----
    if (S.phase === 2 && !S.trans && L.water > 4) {
      const col = BUBBLES.some(([x, z]) => Math.hypot(me.x - x, me.z - z) < 1.6), air = col || me.y >= L.water - 1;
      L.breath = clamp(L.breath + (air ? 8 : -1) * dt, 0, 12);
      if (L.breath <= 0 && me.shieldT <= 0 && (L.gasp -= dt) <= 0) { L.gasp = 1.5; ctx.strike(Math.round(DMG.L * hurtScale()), 0, 0, 0); float(me.x, me.y + 2.4, me.z, 'GLUB!', '#9af4ff'); }
      if (L.breath < 4 && !air && !L.warned) { L.warned = true; ctx.toast?.('Breath! ROLL to the top, or find a bubble column'); tone(880, 660, .2, 'square', .1); }
      if (air) L.warned = false;
    } else { L.breath = 12; L.gasp = .5; }
    // ---- shoves ----
    if (!S.trans && S.move === ID.gulp && S.t > .4 && S.t < 2.2 && me.dodgeT <= 0) {
      const dx = -me.x, dz = -10 - me.z, d = Math.hypot(dx, dz) || 1, power = (S.win > 0 ? 9 : 22) * ramp(S.t, .4, 1);
      if (d > 1) { me.kx += dx / d * power * dt; me.kz += dz / d * power * dt; }
      if (swimming() && L.water > 4) L.y += clamp(mouthDepth(S.pt) - .6 - L.y, -1, 1) * 1.2 * dt;
    }
    const cur = current();
    if (cur && Math.abs(me.z - cur.z) < cur.half) me.x = inside(me.x + cur.vx * dt, me.z, RAD - 1.2)[0];
    // ---- caught? ----
    if (!S.trans && S.move && L.prevSeq === S.seq) for (const m of marks()) {
      if (flatFloor() && (m.kind === 'lane' || m.kind === 'spot')) continue;     // the floor warnings judge those
      if (!caught(m, me.x, me.y, me.z, L.prevT, S.t)) continue;
      const push = m.kind === 'sweep' ? [-1, 0] : m.kind === 'front' ? [0, -1] : m.kind === 'arch' ? [0, 1] : [Math.sign(me.x - m.x) || 1, .3];
      if (hurtBy(DMG[m.tier], m.src, push[0], push[1], m.tier === 'B' ? 6 : 10, m.st) && m.kind === 'arch') place(m.x, me.z, 1);
    }
    L.prevT = S.t; L.prevSeq = S.seq;
  }

  /* ---------- extra looks riding on the floor warnings (flat landing, every device) ---------- */
  function rider(name, build) {
    ctx.warningFx?.(name, w => {
      if (!G) return { step() {}, end() {} };
      const stage = G, v = build(w);
      let done = false, last = (w.t ?? 0) / w.time;
      return {
        step(f) { last = f; if (!done && G === stage) v.step?.(f); },
        end() { if (done || G !== stage) return; done = true; if (!L.called && last >= .8) v.hit?.(); }
      };
    });
  }
  const marked = w => { const me = ctx.me; if (me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0) return false; return inLane({ x: w.x, z: w.z, dir: w.dir, len: w.len, w: w.width }, me.x, me.z); };
  function riders() {
    rider('undertow-whisk', w => ({
      hit() {
        const s = Math.sin(w.dir), c = Math.cos(w.dir);
        for (let d = 1; d < w.len; d += 2.4) emit(w.x + s * d, .2, w.z + c * d, ['#ffffff', '#c0ac90', '#ff9aa4'], { n: 6, speed: 3, up: 5, size: .26 });
        shake(.4); tone(120, 40, .35, 'sawtooth', .2); tone(1400, 200, .15, 'square', .08);
      }
    }));
    rider('undertow-mud', w => {
      const s = Math.sin(w.dir), c = Math.cos(w.dir), splat = G.splats[L.splat = (L.splat + 1) % G.splats.length];
      return {
        hit() {
          if (marked(w)) status('ink', 3);
          splat.visible = true; splat.material.opacity = .85; L.splatAt[L.splat] = L.clock;
          for (let k = 0; k < 14; k++) {
            const u = k ? 1 + rnd(k, 7) * (w.len - 2) : w.len / 2, v = k ? (rnd(k, 5) - .5) * w.width : 0;
            put(splat, k, w.x + s * u + c * v, .09 + (k ? rnd(k, 6) * .2 : 0), w.z + c * u - s * v, k ? .5 + rnd(k, 8) * .9 : w.width, k ? .2 + rnd(k, 9) * .4 : .05, k ? .5 + rnd(k, 10) * .9 : w.len, 0, w.dir, 0);
          }
          splat.instanceMatrix.needsUpdate = true;
          for (let d = 1; d < w.len; d += 3) emit(w.x + s * d, .2, w.z + c * d, ['#8a5a2a', '#5a3420', '#3a2418'], { n: 8, speed: 3, up: 5, size: .34 }); tone(150, 60, .3, 'sawtooth', .1);
        }
      };
    });
    rider('undertow-bite', w => {
      const teeth = gap => {
        G.teeth.visible = true;
        for (let i = 0; i < 14; i++) { const s = i < 7 ? -1 : 1, k = i % 7 - 3; put(G.teeth, i, w.x + k * .9, .5, w.z + s * gap, .6, 1.2 - Math.abs(k) * .1, .6); }
        G.teeth.instanceMatrix.needsUpdate = true;
      };
      return {
        step(f) { if (f > .5) teeth(3 - Math.max(0, f - .85) * 4); },
        hit() { teeth(.25); L.bitAt = L.clock; shake(.5); float(w.x, 3, w.z, 'CHOMP!', '#ffffff'); tone(300, 60, .25, 'square', .18); emit(w.x, .5, w.z, ['#ffffff', '#bff8ff'], { n: 40, speed: 7, up: 6, size: .28 }); }
      };
    });
  }

  /* ---------- sounds that go with each move, on every device ---------- */
  function cues() {
    const m = MOVES[S.move]; if (!m) return;
    const a = L.cued, b = S.t, hit = at => a < at && b >= at;
    if (m.key === 'lash' && hit(.05)) { tone(300, 700, .5, 'triangle', .1); }
    if (m.key === 'tail' && hit(.05)) { tone(60, 120, 1.2, 'sawtooth', .2); float(0, 3, 13, 'BEHIND YOU!', '#ffe14d'); }
    if (m.key === 'tail') for (const o of marks()) if (hit(o.hit)) { shake(.6); tone(80, 30, .6, 'sawtooth', .24); splash(o.x, 0, 15.5, 44, 9); }
    if (m.key === 'mud') { if (hit(.1)) tone(180, 90, .8, 'square', .1); for (const at of [.15, .5, .9, 1.3]) if (hit(at)) emit(rand(-3, 3), rand(1.5, 3), -11.6, ['#8a5a2a', '#5a3420', '#a8703a'], { n: 14, speed: 2.4, up: 2, g: -1, life: .9, size: .42 }); }
    if (m.key === 'gulp' && hit(.3)) { ctx.callout?.('THE GULP!'); tone(50, 500, 2, 'sawtooth', .18); }
    if (m.key === 'charge' && hit(.15)) { tone(40, 90, 2, 'sawtooth', .22); ctx.callout?.(swimming() ? 'DEEP CHARGE! SWIM!' : 'DEEP CHARGE!'); }
    if (m.key === 'charge') for (const o of marks()) if (hit(o.hit)) { shake(.6); tone(200, 50, .8, 'sawtooth', .2); }
    if (m.key === 'geyser' && hit(.2)) { tone(1200, 2000, .5, 'sine', .08); }
    if (m.key === 'arch' && hit(.35)) { tone(330, 330, .5, 'triangle', .14); tone(330, 330, .5, 'triangle', .14, .6); ctx.callout?.('LOW ARCH! INTO THE GAP!'); }
    if (m.key === 'yawn' && hit(.05)) { tone(220, 60, 1.8, 'sawtooth', .2); tone(330, 90, 1.6, 'triangle', .12, .2); float(0, 7, -10, 'YAAAWN', '#ffffff'); shake(.4); if (!L.said.yawn) { L.said.yawn = 1; big('So... full... just a little... lie down...'); } }
    if (m.key === 'roar' && hit(.05)) { tone(90, 40, 1.1, 'sawtooth', .28); tone(140, 60, 1.1, 'square', .1); shake(.8); for (let k = 0; k < 3; k++) ring(0, .2, -11, k % 2 ? CORAL : AQUA, 6 + k * 5, .4 + k * .18); if (!L.said.roar) { L.said.roar = 1; big('Still EMPTY! More! MORE!'); } }
    if (m.key === 'geyser' || S.move === ID.lash) for (const o of marks()) if (!flatFloor() && hit(o.hit)) { if (o.kind === 'spot') { splash(o.x, swimming() ? o.y : cyl(o.x), o.z, 14, 2.5); tone(600, 120, .3, 'sawtooth', .12); } else { shake(.35); tone(120, 40, .3, 'sawtooth', .16); } }
    L.cued = b;
  }
  function splash(x, y, z, n, speed) {
    for (let k = 0; k < n; k++) {
      const d = G.drops[L.drop = (L.drop + 1) % 130], a = rand(0, TAU), v = rand(.2, 1) * speed * .5;
      Object.assign(d, { on: true, x: x + Math.sin(a) * rand(0, 1), y, z: z + Math.cos(a) * rand(0, 1), vx: Math.sin(a) * v, vy: rand(.5, 1) * speed * 1.2, vz: Math.cos(a) * v, s: rand(.14, .4), life: rand(.6, 1.4) });
    }
  }
  function hoard(x, y, z, n) {                       // everything he has swallowed, coming back up
    for (let k = 0; k < n; k++) {
      const d = G.drops[130 + (k % 60)];
      Object.assign(d, { on: true, x: x + rand(-4, 4), y: y + rand(0, 2), z: z + rand(-1, 1), vx: rand(-7, 7), vy: rand(6, 17), vz: rand(2, 13), s: rand(.25, .7), life: rand(2.2, 3.4) });
    }
  }
  function stepDrops(dt) {
    G.drops.forEach((d, k) => {
      const m = k < 130 ? G.spray : G.treasure, i = k < 130 ? k : k - 130;
      if (d.on) { d.life -= dt; d.vy -= 18 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (k >= 130 && d.y < .25 && Math.hypot(d.x, d.z - CZ) < 16) { d.y = .25; d.vy *= -.4; d.vx *= .7; d.vz *= .7; } if (d.life <= 0 || d.y < -8) d.on = false; }
      const s = d.on ? d.s : .0001;
      put(m, i, d.x, d.on ? d.y : -30, d.z, s, k < 130 ? s * 1.6 : s, s, d.life * 4, d.life * 3, 0);
    });
    G.spray.instanceMatrix.needsUpdate = G.treasure.instanceMatrix.needsUpdate = true;
  }

  /* ---------- the pose ---------- */
  const V = () => new THREE.Vector3();
  const v1 = V(), v2 = V(), v3 = V(), UP = V().set(0, 1, 0), mat4 = new THREE.Matrix4();
  const ROOT = [-1, 1].map(() => V());
  const WH = [-1, 1].map(() => [V(), V(), V()]);      // two control points and the tip of each whisker
  const goalW = [V(), V(), V()];
  const hx = t => Math.sin(t * .43) * .5;
  function pose(b) {
    const t = L.clock, m = MOVES[S.move]?.key, u = S.t, intro = b.intro > 0, dead = b.dead > 0;
    const near = ctx.party().filter(q => q.alive)[0] ?? ctx.me;
    const P = {
      x: hx(t), y: Math.sin(t * 1.3) * .22, z: HZ, yaw: Math.sin(t * .31) * .025, pitch: 0, roll: Math.sin(t * .6) * .012,
      jaw: .06 + S.open * .25 + Math.max(0, Math.sin(t * 1.7)) * .025, lid: .12, brow: -.8, gill: .12 + Math.max(0, Math.sin(t * 1.1)) * .1, tongue: Math.sin(t * 2) * .02,
      lx: near.x, lz: near.z, angry: false, flap: Math.sin(t * 1.4) * .14, turn: 0, dizzy: false
    };
    const tr = S.trans ? TR[S.phase] - S.trans : 0;
    if (dead) {
      const d = b.dead, k = ramp(d, 0, .8), swell = ramp(d, 1, 2.2);
      P.x = Math.sin(d * 26) * .45 * k * (1 - swell); P.y = swell * 1.2 + Math.sin(d * 33) * .15; P.jaw = .12 + Math.abs(Math.sin(d * 9)) * .2 * (1 - swell) + swell * .5; P.lid = d < 1 ? 0 : .5; P.brow = -1; P.pitch = -.08 * swell; P.dizzy = d < 1.6;
    } else if (intro) {
      const k = clamp((3.4 - b.intro) / 3.4, 0, 1), eyes = ramp(k, .3, .52), heave = ramp(k, .55, .8), roar = ramp(k, .72, .84) * (1 - ramp(k, .94, 1));
      P.y = lerp(-15, -5.4, eyes); P.y = lerp(P.y, 0, heave); P.z = lerp(-33, HZ, heave); P.pitch = (1 - heave) * .08 - roar * .06; P.jaw = .02 + heave * .28 + roar * .26; P.lid = k < .44 ? 1 : 0; P.brow = heave > .5 ? .2 : -1; P.x += roar * Math.sin(t * 40) * .18;
    } else if (S.phase === 4) {
      const k = S.trans ? ramp(tr, .6, 2.2) : 1, sleep = modeOf() === 1 ? 1 : 0;
      P.y = -.5 * k + Math.sin(t * .9) * .15; P.z = HZ + .4 * k; P.jaw = sleep ? .05 + Math.max(0, Math.sin(t * 1.2)) * .05 : .14 + Math.max(0, Math.sin(t * 1.1)) * .07; P.lid = sleep ? 1 : .58 + (Math.sin(t * .7) > .93 ? .35 : 0); P.brow = -1; P.roll = sleep * .03; P.flap *= .4;
    } else if (S.phase === 3) {
      // under us now: he has turned his tail to us and is charging upriver
      const up = S.trans ? ramp(tr, 1.5, 2.8) : 1, dive = S.trans ? ramp(tr, .4, 1.3) * (1 - up) : 0;
      P.turn = up > 0 ? Math.PI : 0;
      P.y = up > 0 ? lerp(-13, LIFT - 4.7, up) + Math.sin(t * 5) * .12 : -13 * dive; P.z = up > 0 ? -17.4 : HZ; P.x = S.roll * .5; P.roll = -S.roll * .09 + Math.sin(t * 3) * .008; P.jaw = .12 + S.open * .1; P.pitch = up > 0 ? .02 : .1 * dive; P.brow = .5; P.angry = true; P.flap = Math.sin(t * 7) * .3; P.lid = .1;
      if (S.win > 0 || m === 'yawn') { P.angry = false; P.lid = m === 'yawn' ? .9 : .62; P.brow = -1; P.flap *= .2; }
    } else {
      if (swimming()) { P.y += (mouthDepth(S.pt) - 1.6) * ramp(L.water, 1, WATER) ; P.x += Math.sin(t * .8) * .7; P.flap = Math.sin(t * 3) * .3; }
      if (S.trans) {                                  // the sea pours in: he takes a great gulp of sky and lets the tide go
        const gulp = ramp(tr, 0, .8) * (1 - ramp(tr, 3, 3.7));
        P.jaw = .06 + gulp * .46; P.pitch = -.1 * gulp; P.y += gulp * 1.2; P.brow = 0; P.lid = .3 * gulp; P.x += Math.sin(t * 30) * .08 * gulp; P.lz = 30;
      }
      if (m === 'lash') { P.brow = .7; P.angry = true; }
      else if (m === 'mud') { const k = ramp(u, 0, .8) * (1 - ramp(u, 3, 3.6)), blow = ramp(u, 1.6, 1.9); P.z -= k * (1 - blow) * 1.6; P.z += blow * k * 1.4; P.jaw = lerp(P.jaw, lerp(.03, .5, blow), k); P.brow = k; P.gill = lerp(P.gill, 1, k * (1 - blow)); P.pitch = -.05 * k * (1 - blow); }
      else if (m === 'gulp') { const open = ramp(u, 0, .6) * (1 - ramp(u, 3.1, 3.4)), bite = ramp(u, 3.2, 3.45) * (1 - ramp(u, 4, 4.6)); P.jaw = lerp(P.jaw, .56, open); P.jaw = lerp(P.jaw, 0, bite); P.z += open * 1 + bite * 2; P.y += Math.sin(t * 40) * .08 * open; P.brow = 1; P.angry = true; P.gill = lerp(P.gill, 1, open); P.tongue = -.05 * open; }
      else if (m === 'tail') { P.brow = .4; P.y -= ramp(u, 0, 1) * (1 - ramp(u, 4, 5)) * .7; P.pitch = .05; }
      else if (m === 'bubbles') { P.gill = 1; P.jaw *= .5; P.brow = .2; P.x += Math.sin(u * 9) * .2; }
      else if (m === 'charge') { const k = ramp(u, 0, 1) * (1 - ramp(u, 4, 4.8)); P.y -= k * 6.5; P.z -= k * 6; P.jaw = lerp(P.jaw, 0, k); P.brow = 1; P.angry = true; }
      else if (m === 'yawn') { const k = ramp(u, 0, .8); P.jaw = lerp(P.jaw, .6, k); P.lid = lerp(P.lid, 1, ramp(u, .2, .8)); P.pitch = -.08 * k; P.brow = -1; P.tongue = .08 * k; P.y += k * .5; }
      else if (m === 'roar') { const k = ramp(u, 0, .25) * (1 - ramp(u, 1, 1.4)); P.jaw = lerp(P.jaw, .5, k); P.x += Math.sin(t * 45) * .35 * k; P.brow = 1; P.angry = true; P.lid = 0; P.gill = 1; }
      if (S.win > 0) { P.lid = .62 + Math.sin(t * 2) * .08; P.brow = -1; P.y -= .5; P.roll = .03; P.angry = false; P.jaw = .12 + Math.max(0, Math.sin(t * 2.2)) * .1; P.dizzy = true; }
      if (L.clock - (L.chomp ?? -9) < .7) { const c = (L.clock - L.chomp) / .7; P.jaw *= 1 - Math.sin(c * Math.PI) * .8; P.lid = .9; P.brow = -.2; P.y -= Math.abs(Math.sin(c * 12)) * .3; }
    }
    return P;
  }

  function applyPose(b, P, dt) {
    const t = L.clock, k = G.snap ? 1 : 1 - Math.exp(-13 * dt), q = G.cur;
    if (P.turn !== q.turn) { q.turn = P.turn; q.x = P.x; q.y = P.y; q.z = P.z; }
    for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'jaw', 'lid', 'brow', 'gill', 'tongue', 'flap']) q[key] = G.snap || q[key] === undefined ? P[key] : q[key] + (P[key] - q[key]) * k;
    const head = G.head;
    head.position.set(q.x, q.y, q.z); head.rotation.set(q.pitch, q.yaw + P.turn, q.roll);
    G.upper.rotation.x = -clamp(q.jaw, 0, .62);
    G.tongue.rotation.x = -clamp(q.jaw, 0, .6) * .12 + q.tongue; G.tongue.position.y = .72 + Math.sin(t * 2.3) * .04;
    // cheeks follow both lips
    const cheeks = G.cheeks, at = cheeks.geometry.attributes.position, cols = cheeks.userData.cols, a = clamp(q.jaw, 0, .62), cs = Math.cos(a), sn = Math.sin(a);
    for (let s = 0; s < 2; s++) {
      const x = s ? 8.2 : -8.2;
      for (let c = 0; c < cols - 1; c++) {
        const f0 = c / (cols - 1) * 8.4, f1 = (c + 1) / (cols - 1) * 8.4;
        const up = f => [x, HINGE[1] + .3 * cs + f * sn, HINGE[2] + f * cs - .3 * sn], low = f => [x, .7, HINGE[2] + f];
        const quad = [up(f0), low(f0), low(f1), up(f0), low(f1), up(f1)];
        quad.forEach((p, i) => at.setXYZ((s * (cols - 1) + c) * 6 + i, p[0] * (1 + (i % 2) * .001), p[1], p[2]));
      }
    }
    at.needsUpdate = true; cheeks.geometry.computeVertexNormals(); cheeks.visible = a > .015;
    // eyes, lids and brows
    const gaze = Math.atan2(P.lx - q.x, P.lz - q.z - 4);
    for (const e of G.eyes) {
      e.red.visible = P.angry;
      const lid = P.lid > .9 ? 1.5 : -.85 + q.lid * 2, blink = Math.sin(t * .83 + e.s) > .99 ? 1.45 : lid;
      e.lid.rotation.x = Math.max(lid, blink);
      e.brow.rotation.z = e.s * .34 * q.brow; e.brow.position.y = 2.35 - Math.max(0, q.lid - .3) * .6 + (q.brow < 0 ? .1 : -.3);
      e.pupil.visible = q.lid < .92;
      if (P.dizzy) { e.pupil.position.set(Math.sin(t * 6 + e.s) * .34, .1 + Math.cos(t * 6 + e.s) * .3, 1.52); e.pupil.scale.setScalar(.8); }
      else { e.pupil.position.set(clamp(gaze * .8, -.55, .55), .1 - clamp((P.lz - q.z) * .008, 0, .34), 1.52); e.pupil.scale.setScalar(P.angry ? .75 : 1 + .06 * Math.sin(t * 3)); }
      // when he swims north with us aboard he rolls his eyes back to watch us
      e.eye.position.z = (P.turn ? -3.6 : 3.9) - HINGE[2]; e.eye.position.y = (P.turn ? 6.8 : 5.9) - HINGE[1]; e.eye.position.x = e.s * (P.turn ? 5.4 : 6.5); e.eye.rotation.y = P.turn ? Math.PI : 0;
    }
    G.gills.forEach((f, i) => f.rotation.y = (i ? 1 : -1) * q.gill * (.42 + Math.sin(t * 5 + i) * .05));
    G.fins.forEach((f, i) => { const s = i ? 1 : -1; f.rotation.z = s * (q.flap - .05); f.rotation.y = -s * q.flap * .4; });
    head.updateMatrixWorld(true);
    whiskers(b, P, dt, k);
    bodyPose(b, P);
  }

  const MOUTHZ = -11;
  function whiskers(b, P, dt, k) {
    const t = L.clock, m = MOVES[S.move]?.key, dead = b.dead > 0, q = G.cur;
    const lash = m === 'lash' && !S.trans && !dead ? marks() : [];
    const side = S.phase === 4 || dead ? 0 : S.win > 0 || m === 'yawn' ? ((L.windows + (m === 'yawn' && S.win <= 0 ? 1 : 0)) % 2 ? 1 : -1) : 0;
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, root = ROOT[i], goal = goalW;
      root.set(s * 8.4, 2.5 - HINGE[1], 4.4 - HINGE[2]); G.upper.localToWorld(root);
      const wave = Math.sin(t * 1.3 + i * 2), wave2 = Math.sin(t * .9 + i);
      if (P.turn) {                                  // trailing back past us on both sides
        goal[0].set(s * 11, root.y + 2.5 + wave, -12); goal[1].set(s * (10.5 + wave), 1.6 + wave2, -2); goal[2].set(s * (10 + wave2 * 1.6), .8 + Math.abs(wave) * 1.6, 9);
      } else {
        goal[0].set(root.x + s * 5, root.y + 3 + wave * .6, root.z + 1.5); goal[1].set(s * (17 + wave), root.y + .6 + wave2, root.z + 6); goal[2].set(s * (15.6 + wave2 * 1.4), 1.4 + wave * .9, -2 + wave2 * 2);
      }
      const lane = lash.find(o => o.whisk === s);
      if (lane && S.t > lane.at - .45) {
        const lift = ramp(S.t, lane.at - .45, lane.at + .2), slam = clamp((S.t - lane.hit + .16) / .16, 0, 1) ** 2, back = ramp(S.t, lane.hit + .5, lane.hit + 1.3), up = lift * (1 - back);
        const sx = Math.sin(lane.dir), cz = Math.cos(lane.dir), y = (swimming() && L.water > 3 ? lane.y : .45), quiver = Math.sin(t * 45) * .25 * (1 - slam);
        v1.set(root.x + s * 2, root.y + 8, root.z + 1); goal[0].lerp(v1, up);
        v1.set(lerp(lane.x + sx * 3, lane.x + sx * lane.len * .36, slam), lerp(12 + quiver, y + .2, slam), lerp(lane.z + cz * 3, lane.z + cz * lane.len * .36, slam)); goal[1].lerp(v1, up);
        v1.set(lerp(lane.x + sx * 5 + quiver, lane.x + sx * lane.len, slam), lerp(14, y, slam), lerp(lane.z + cz * 2, lane.z + cz * lane.len, slam)); goal[2].lerp(v1, up);
      }
      if (side === s) {                              // the root flops down where you can reach it
        const yawning = m === 'yawn' && S.win <= 0, w = yawning ? ramp(S.t, .5, 1.6) : 1, w4 = weakSpot(yawning ? 1 : 0);
        if (S.phase === 3) { v1.set(s * 7, root.y + 1, -13); goal[0].lerp(v1, w); v1.set(w4.x + s * 1.4, cyl(w4.x) + .3, w4.z - .8); goal[1].lerp(v1, w); v1.set(w4.x - s * 2.6, cyl(1) + .4, w4.z + 1.2); goal[2].lerp(v1, w); }
        else { v1.set(s * 9.5, 3.5, -9); goal[0].lerp(v1, w); v1.set(w4.x + s * 1.6, .5, w4.z - 1); goal[1].lerp(v1, w); v1.set(w4.x - s * 2.6, .45, w4.z + 1.4 + Math.sin(t * 3) * .3); goal[2].lerp(v1, w); }
      }
      if (dead) { v1.set(s * 7, 6, -9); goal[0].lerp(v1, .5); v1.set(s * 13, .6, -4); goal[1].lerp(v1, .7); v1.set(s * 8, .5, 2); goal[2].lerp(v1, .7); }
      const fast = lane ? (G.snap ? 1 : 1 - Math.exp(-30 * dt)) : k;
      WH[i].forEach((p, n) => G.snap || q.snapW ? p.copy(goal[n]) : p.lerp(goal[n], fast));
      // lay the planks along the curve
      const bez = (u, out) => { const w = 1 - u, a = w * w * w, b2 = 3 * w * w * u, c = 3 * w * u * u, d = u * u * u; return out.set(root.x * a + WH[i][0].x * b2 + WH[i][1].x * c + WH[i][2].x * d, root.y * a + WH[i][0].y * b2 + WH[i][1].y * c + WH[i][2].y * d, root.z * a + WH[i][0].z * b2 + WH[i][1].z * c + WH[i][2].z * d); };
      for (let n = 0; n < 17; n++) {
        bez(n / 17, v1); bez((n + 1) / 17, v2);
        const len = v1.distanceTo(v2), w = 1.55 - n * .058;
        mat4.lookAt(v2, v1, UP); dummy.quaternion.setFromRotationMatrix(mat4); dummy.position.copy(v1); dummy.scale.set(w, w, len * 1.06); dummy.updateMatrix(); G.whisk.setMatrixAt(i * 17 + n, dummy.matrix);
        if (i === 1 && n === 8) { G.pan.position.copy(v1); G.pan.position.y -= .3; G.pan.rotation.set(Math.sin(t * 2.2) * .2, .6, Math.sin(t * 1.7) * .25); }
      }
      G.bulbs[i].position.copy(v2); G.bulbs[i].rotation.y = t * 2; G.bulbs[i].scale.setScalar(1 + Math.sin(t * 4 + i) * .1);
    }
    G.whisk.instanceMatrix.needsUpdate = true;
    q.snapW = false;
    // little barbels under the chin
    for (let c = 0; c < 4; c++) {
      v3.set([-5.6, -2.4, 2.4, 5.6][c], -.3, [5.4, 6.6, 6.6, 5.4][c]); G.lower.localToWorld(v3);
      let x = v3.x, y = v3.y, z = v3.z;
      for (let n = 0; n < 6; n++) {
        const w = .5 - n * .06, sway = Math.sin(t * 2 - n * .7 + c * 1.7) * .14 * n, len = .5;
        put(G.barbels, c * 6 + n, x, y, z, w, len, w, -.35 - sway * .3, 0, sway);
        x += sway * .4; y -= len * .86; z += .16 + Math.sin(t * 1.4 - n + c) * .04;
      }
    }
    G.barbels.instanceMatrix.needsUpdate = true;
  }

  // the long back of him: trailing away north, circling the stair when he swims, or sweeping straight through it
  const spine = V();
  function bodyPose(b, P) {
    const t = L.clock, q = G.cur, ride = !!P.turn;
    G.body.visible = G.dorsal.visible = !ride;
    const sweep = !ride && !S.trans && !b.dead && MOVES[S.move]?.key === 'charge' ? marks()[0] : null;
    const circling = swimming() ? ramp(L.water, 2, WATER) : 0;
    const pts = (i, out) => {
      if (sweep && S.t > .8) {                        // the deep charge: his whole tail ploughs across one layer of water
        const x = S.t < sweep.hit ? 23 - ramp(S.t, .8, sweep.hit) * 6 : sweepX(sweep, S.t);
        return out.set(x + Math.sin(i * .5 + t * 6) * .5, sweep.y - .6 + Math.sin(i * .8 - t * 9) * .18, -13.5 + i * 2);
      }
      const straight = [Math.sin(i * .34 + t * 1.1) * i * .3, q.y + 2.4 - i * .3 + Math.sin(i * .6 - t * 2) * .45, q.z - 4.4 - i * 1.75];
      if (!circling) return out.set(q.x * Math.max(0, 1 - i * .12) + straight[0], straight[1], straight[2]);
      const a = Math.PI + .25 + i * .155 + Math.sin(t * .35) * .25, r = 20.5 + Math.sin(i * .5 - t * 2.2) * .9 + Math.max(0, 4 - i);
      return out.set(lerp(straight[0], Math.sin(a) * r, circling), lerp(straight[1], q.y + 2.2 + Math.sin(i * .7 - t * 2.4) * .7 - i * .06, circling), lerp(straight[2], CZ + Math.cos(a) * r, circling));
    };
    for (let i = 0; i < 16; i++) {
      pts(i, spine); pts(i + 1, v3);
      const len = spine.distanceTo(v3), thick = sweep && S.t > .8;
      const w = thick ? 3.1 - i * .11 : 13 * (1 - i / 18) ** 1.3, h = thick ? 2.5 - i * .06 : 5 * (1 - i / 20);
      mat4.lookAt(v3, spine, UP); dummy.quaternion.setFromRotationMatrix(mat4); dummy.position.copy(spine); dummy.scale.set(w, h, len * 1.12); dummy.updateMatrix(); G.body.setMatrixAt(i, dummy.matrix);
      dummy.position.y += h * .56; const fin = thick ? .5 : 1.8 * (1 - i / 17) + .4; dummy.scale.set(fin, fin, len); dummy.updateMatrix(); G.dorsal.setMatrixAt(i, dummy.matrix);
    }
    G.body.instanceMatrix.needsUpdate = G.dorsal.instanceMatrix.needsUpdate = true;
    // the tail fin: at the end of his back, or wherever it is needed
    const tail = G.tail; tail.scale.setScalar(1);
    pts(16, spine); pts(15, v3);
    tail.position.copy(spine); tail.lookAt(v3); tail.rotation.z += Math.sin(t * 2.4) * .3;
    const front = !S.trans && !b.dead && MOVES[S.move]?.key === 'tail' ? marks()[0] : null;
    if (front) {
      const rise = ramp(S.t, 0, front.hit - .3), down = clamp((S.t - front.hit + .22) / .22, 0, 1) ** 2, sink = ramp(S.t, front.hit + .9, front.hit + 2);
      tail.position.set(front.x, lerp(-7, 9.5 + Math.sin(t * 30) * .2 * (1 - down), rise) * (1 - down) + down * .6 - sink * 9, 19.6 - down * 2.4);
      tail.rotation.set(lerp(-.15, -1.5, down), Math.PI, Math.PI / 2 * down);
      tail.scale.setScalar(1.25);
    } else if (ride) { tail.position.set(Math.sin(t * 4) * 2.4, .9 + Math.sin(t * 8) * .5, 23); tail.rotation.set(-.5, 0, Math.sin(t * 4) * .4); }
    else if (sweep && S.t > .8) { tail.position.set(spine.x, spine.y, spine.z); tail.rotation.set(0, 0, 0); tail.scale.setScalar(.55); }
  }

  /* ---------- the world round him: sea, sky, water, river ---------- */
  const SKIES = ['', '#2b5070', '#0d3650', '#7a4468', '#322f62'].map(c => c && new THREE.Color(c)), skyTmp = new THREE.Color();
  const FOG = [[0, 0], [48, 135], [30, 92], [46, 140], [48, 130]];
  function scenery(b, dt) {
    const t = L.clock, stage = stageOf(), me = ctx.me, intro = b.intro > 0, k = intro ? clamp((3.4 - b.intro) / 3.4, 0, 1) : 1;
    const tr = S.trans ? TR[S.phase] - S.trans : 9;
    // colour of the air
    const mix = S.trans && S.phase > 1 ? ramp(tr, .5, 2.4) : 1;
    skyTmp.copy(SKIES[Math.max(1, mix < 1 ? S.phase - 1 : S.phase)]); if (mix < 1) skyTmp.lerp(SKIES[S.phase], mix);
    if (stage.background?.isColor) stage.background.copy(skyTmp);
    if (stage.fog) { stage.fog.color.copy(skyTmp); [stage.fog.near, stage.fog.far] = FOG[clamp(S.phase, 1, 4)]; }
    // the river mouth: at the entrance the sea simply goes out, then comes rushing back
    const drain = intro ? ramp(k, .16, .34) * (1 - ramp(k, .72, .95)) : 0;
    G.sea.position.y = -1.2 - drain * 6.4 + Math.sin(t * .8) * .08;
    G.sea.scale.set(1 + drain * 1.5, 1, 1 + drain * 1.5);      // and pulls back off the sea bed, the way a tide does before something big
    if (intro && Math.random() < dt * 40 && drain > .05 && drain < .95) emit(rand(-12, 12), G.sea.position.y + .3, rand(-22, -15), ['#bff8ff', '#ffffff'], { n: 2, speed: 2, up: 3, size: .34 });
    for (let i = 0; i < 170; i++) {
      const a = rnd(i, 61) * TAU, r = 17.6 + rnd(i, 62) ** 2 * 34, bob = Math.sin(t * 1.6 + i);
      put(G.waves, i, Math.sin(a + t * .012) * r, .02 + Math.max(0, bob) * .14, Math.cos(a + t * .012) * r, (.6 + rnd(i, 63) * 1.8) * Math.max(.15, bob * .5 + .5), .09, .22, 0, a, 0);
    }
    G.waves.instanceMatrix.needsUpdate = true;
    // the stair stands on the landing until he carries us off, and comes back when we get home
    const riding = S.phase === 3 ? ramp(S.trans ? tr : 9, 1.4, 2.7) : S.phase === 4 ? 1 - ramp(S.trans ? tr : 9, .25, 1.3) : 0;
    G.land.visible = riding < .98; G.land.position.set(0, -riding * riding * 13, CZ + riding * 16); G.land.rotation.x = riding * .16;
    G.shell.visible = riding < .5; G.sea.visible = riding < .9; G.ride.visible = riding > .01;
    plate(!(riding > .02)); G.under.visible = riding > .02;          // nothing is left standing when he takes the stair away
    G.bed.visible = intro;                            // the sea bed only shows while the tide is out
    G.ride.position.y = S.phase === 3 && S.trans ? (1 - ramp(tr, 1.4, 2.7)) * -10 : S.phase === 4 ? -(1 - riding) * 11 : 0;
    // high water
    const water = L.water;
    G.swim.visible = water > .05 && S.phase === 2 && !b.dead;
    if (G.swim.visible) {
      G.surface.position.y = water + Math.sin(t * 1.7) * .08;
      G.wall.scale.y = Math.max(.05, water); G.wall.position.y = water / 2;
      for (let i = 0; i < 90; i++) { const x = (rnd(i, 71) - .5) * 40, z = (rnd(i, 72) - .5) * 40; put(G.ripples, i, x + Math.sin(t + i) * .6, .02, z + ((t * .7 + rnd(i, 73) * 8) % 8) - 4, 1 + rnd(i, 74) * 1.6, .03, .1, 0, Math.sin(i) * .4, 0); }
      G.ripples.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 56; i++) { const [x, z] = inside((rnd(i, 75) - .5) * 30 + Math.sin(t * .7 + i) * 1.2, CZ + (rnd(i, 76) - .5) * 30 + Math.cos(t * .6 + i * 2) * 1.2, 14.6); put(G.caustics, i, x, .1, z, .12, .02, 1.4 + Math.sin(t * 2 + i) * .7, 0, i * 1.3 + Math.sin(t * .5 + i) * .4, 0); }
      G.caustics.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 90; i++) {
        const col = i < 66 ? BUBBLES[i % 3] : null, y = ((t * (col ? 2.6 : 1) + rnd(i, 81) * 9) % Math.max(.5, water)), s = col ? .14 + rnd(i, 82) * .26 : .08 + rnd(i, 82) * .1;
        const x = col ? col[0] + Math.sin(t * 3 + i * 2) * .25 + (rnd(i, 83) - .5) * 1.7 : (rnd(i, 83) - .5) * 26, z = col ? col[1] + (rnd(i, 84) - .5) * 1.7 : CZ + (rnd(i, 84) - .5) * 26;
        put(G.bubbles, i, x, y, z, s, s, s, t + i, t * .7, .785);
      }
      G.bubbles.instanceMatrix.needsUpdate = true;
      BUBBLES.forEach(([x, z], i) => { const k = 1 + Math.sin(t * 4 + i) * .08; put(G.columns, i, x, .3, z, k, 1, k, 0, t * .6, 0); });
      G.columns.instanceMatrix.needsUpdate = true;
    }
    G.bar.visible = S.phase === 2 && !S.trans && water > 4 && me.dead <= 0 && !b.dead && !intro;
    if (G.bar.visible) {
      const f = L.breath / 12;
      G.bar.position.set(me.x, me.y + 2.25, me.z); if (L.camera) G.bar.quaternion.copy(L.camera.quaternion);
      G.barFill.scale.set(Math.max(.02, 1.5 * f), .2, .08); G.barFill.position.x = -.75 * (1 - f);
      G.barFill.material.color.set(f > .5 ? '#6affd8' : f > .25 ? '#ffd23d' : '#ff4a5a');
      G.bar.scale.setScalar(f < .25 ? 1.15 + Math.sin(t * 14) * .1 : 1);
    }
    G.shadow.visible = (swimming() && water > 2 || S.phase === 3 && !S.trans) && me.dead <= 0 && !b.dead;
    if (G.shadow.visible) G.shadow.position.set(me.x, S.phase === 3 ? cyl(me.x) + .12 : .12, me.z);
    // the river rushing by
    if (G.ride.visible) {
      for (let i = 0; i < 110; i++) {
        const s = i % 2 ? 1 : -1, x = s * (5.2 + rnd(i, 91) * 8.6), z = ((rnd(i, 92) * 70 + t * (15 + rnd(i, 93) * 6)) % 70) - 44;
        put(G.streaks, i, x, .16 + Math.sin(t * 6 + i) * .04, z, .12 + rnd(i, 94) * .16, .06, 1 + rnd(i, 95) * 2.4);
      }
      G.streaks.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 14; i++) { const s = i < 7 ? -1 : 1, z = ((i % 7) * 12.4 + t * 9) % 86.8 - 58; put(G.banks, i, s * (18.5 + Math.sin((i % 7) * 2.1) * 1.4), -.4, z, 1, .8 + rnd(i % 7, s + 3) * .5, 1, 0, s > 0 ? 0 : Math.PI, 0); }
      G.banks.instanceMatrix.needsUpdate = true;
      L.theta += S.roll * 2.8 / 6 * dt;
      G.back.rotation.z = -L.theta;
      const tip = S.win > 0 || S.move === ID.yawn ? 0 : rollAt(S.pt + 1);
      L.finTip += (tip - L.finTip) * Math.min(1, dt * 7);
      G.fin.rotation.z = -L.finTip * .65;
      G.maws.forEach((m, i) => {
        const open = !S.trans && S.win <= 0 && i === corner() && S.fed < need();
        m.lip.position.y += ((open ? -1.25 : 0) - m.lip.position.y) * Math.min(1, dt * 8); m.lip.visible = m.lip.position.y > -1.15;
        m.hoop.visible = open; m.hoop.scale.setScalar(1.45 + Math.sin(t * 7) * .12);
      });
      if (S.phase === 3 && Math.random() < dt * 26) { const s = Math.random() < .5 ? -1 : 1; emit(s * rand(4.8, 5.6), .3, rand(-11, 13), ['#ffffff', '#bff8ff'], { n: 1, speed: 1.5, up: 3.5, size: .26 }); }
    }
    // the dumplings
    G.dumps.forEach((v, i) => {
      const d = D[i], gone = d.z <= AWAY + 1 || intro || b.dead > 0 || S.phase > 3 || S.win > 0 || S.move === ID.yawn;
      v.g.visible = !gone;
      if (gone) { v.shown = false; put(G.shades, i, 0, -40, 0, .001, .001, .001); put(G.halos, i, 0, -40, 0, .001, .001, .001); put(G.stems, i, 0, -40, 0, .001, .001, .001); return; }
      if (!v.shown || Math.hypot(d.x - v.x, d.z - v.z) > 5) { v.x = d.x; v.z = d.z; v.pop = v.shown ? v.pop : 0; v.shown = true; }
      const f = Math.min(1, dt * 16), ox = v.x, oz = v.z;
      v.x += (d.x - v.x) * f; v.z += (d.z - v.z) * f; v.pop = Math.min(1, v.pop + dt * 3);
      const moved = Math.hypot(v.x - ox, v.z - oz);
      v.spin += moved * .9;
      const floor = S.phase === 3 ? cyl(v.x) : 0, swim = swimming() && water > .5, y = swim ? Math.max(0, Math.min(depthK(i), water - .4) - .6) + Math.sin(t * 2 + i * 2) * .12 : floor;
      v.g.position.set(v.x, 0, v.z);
      v.skin.position.y = y + 1.1 + (swim ? 0 : Math.abs(Math.sin(v.spin * 2)) * Math.min(.5, moved * 3));
      v.skin.rotation.set(moved > .01 ? Math.sin(v.spin * 2.6) * .3 : Math.sin(t * 2 + i) * .05, 0, Math.sin(t * 2.6 + i) * .06 + (moved > .01 ? Math.cos(v.spin * 2) * .2 : 0));      // wobbles, never lands upside down
      v.skin.scale.setScalar(ease(v.pop));
      put(G.shades, i, v.x, floor + .08, v.z, 1, 1, 1, -Math.PI / 2);
      const hoop = 1.42 + Math.sin(t * 5 + i) * .1;
      put(G.halos, i, v.x, floor + .11, v.z, hoop, hoop, hoop, -Math.PI / 2);
      // in deep water: a stick down to the floor, and the halo lights when it is level with his mouth
      if (swim && water > 2) put(G.stems, i, v.x, y / 2, v.z, .1, Math.max(.01, y), .1); else put(G.stems, i, 0, -40, 0, .001, .001, .001);
      G.halos.setColorAt(i, tint.set(swim && Math.abs(depthK(i) - mouthDepth(S.pt)) < 1.5 ? '#5cff8a' : '#ffd86a'));
      if (Math.random() < dt * 2.5) emit(v.x + rand(-.4, .4), y + 2.3, v.z, '#ffffff', { n: 1, speed: .2, up: 1.2, g: -.6, life: .9, size: .18 });
    });
    G.shades.instanceMatrix.needsUpdate = G.halos.instanceMatrix.needsUpdate = G.stems.instanceMatrix.needsUpdate = G.halos.instanceColor.needsUpdate = true;
    // where they go
    const feeding = !intro && !b.dead && !S.trans && S.phase < 3 && S.win <= 0 && S.move !== ID.yawn && S.open > .5;
    G.gate.visible = feeding;
    if (feeding) {
      const y = swimming() && water > 2 ? mouthDepth(S.pt) - .2 : .14;
      for (let i = 0; i < 6; i++) { const u = (t * .9 + i / 6) % 1, s = .9 + Math.sin(u * Math.PI) * .5; put(G.gateArrows, i, (i % 2 ? 1.7 : -1.7), .14, -5.8 - u * 4.2, s, 1, s); }
      G.gateArrows.instanceMatrix.needsUpdate = true;
      G.gateRing.visible = y > .5; G.gateRing.position.set(0, y, -10.2); G.gateRing.scale.setScalar(2.2 + Math.sin(t * 6) * .1);
    }
  }

  /* ---------- our own warnings, for wherever the floor is water or fish ---------- */
  const tint = new THREE.Color(), tintDim = new THREE.Color(), used = new Map();
  // one flat strip along a lane: `side` across it, `len` along it, at height y
  function strip(mesh, m, y, side, len, width, lift, colour) {
    const n = used.get(mesh) ?? 0; if (n >= mesh.count) return;
    const s = Math.sin(m.dir), c = Math.cos(m.dir);
    put(mesh, n, m.x + s * len / 2 + c * side, y + lift, m.z + c * len / 2 - s * side, width, .04, len, 0, m.dir, 0);
    mesh.setColorAt(n, tint.set(colour)); used.set(mesh, n + 1);
  }
  function telegraphs(b) {
    const t = L.clock, live = !b.dead && b.intro <= 0 && !S.trans && S.move;
    let spots = 0, front = null, arch = 0, tiles = 0, sheet = null;
    used.clear();
    const list = live ? marks() : [];
    for (const m of list) {
      const own = !flatFloor() || (m.kind !== 'lane' && m.kind !== 'spot');
      if (!own) continue;
      const f = clamp((S.t - m.at) / (m.hit - m.at), 0, 1), lit = S.t >= m.hit, gone = S.t < m.at || S.t > m.hit + .22;
      const colour = m.color ?? '#ff4a5a', deep = swimming() && L.water > 3 && S.win <= 0;
      if (S.phase === 3 && (m.kind === 'lane' || m.kind === 'spot') && !gone) tiles = drape(m, f, lit, colour, tiles);
      else if (m.kind === 'lane' && !gone) {
        // one strip on the floor (the shadow) and, in deep water, its twin at the depth it will strike
        const flicker = lit ? '#ffffff' : f > .75 && Math.sin(t * 34) > 0 ? '#ffd0d8' : colour;
        if (deep) strip(G.tshade, m, 0, 0, m.len, m.w, .08, '#06101e');
        strip(G.tdim, m, deep ? m.y : 0, 0, m.len, m.w, .1, colour);
        strip(G.thot, m, deep ? m.y : 0, 0, Math.max(.01, m.len * f), m.w * (.35 + f * .45), .14, flicker);
        for (const k of [-1, 1]) strip(G.thot, m, deep ? m.y : 0, k * m.w / 2, m.len, .16, .16, flicker);
      } else if (m.kind === 'spot' && !gone) {
        for (const y of deep ? [0, m.y] : [0]) {
          const v = G.spots[spots++]; if (!v) break;
          const shade = deep && !y;
          v.g.visible = true; v.dim.color.set(shade ? '#06101e' : colour); v.hot.color.set(shade ? '#06101e' : lit ? '#ffffff' : colour);
          v.dim.opacity = lit && !shade ? .8 : .24 + f * .2;
          v.g.position.set(m.x, y + .12, m.z);
          v.back.scale.setScalar(m.r); v.fill.scale.setScalar(Math.max(.01, m.r * f)); v.rim.scale.setScalar(m.r * (1 + (1 - f) * .25));
        }
      } else if (m.kind === 'front' && S.t > m.at && frontR(m, S.t) < 34) front = m;
      else if (m.kind === 'sweep' && S.t > m.at && S.t < m.hit + .9) {
        // the layer he is coming for: a glowing sheet at that depth, posts to read its height, a bar that fills
        sheet = m;
        // the bar runs in from the east, the side he is coming from
        const f2 = clamp((S.t - m.at) / (m.hit - m.at), 0, 1), bar = { x: 13.5, z: ctx.me.z, dir: -Math.PI / 2 }, y = deep ? m.y - .04 : .24;
        strip(G.tshade, bar, y, 0, 27, 1.2, .08, '#3a0a2a');
        strip(G.thot, bar, y, 0, Math.max(.01, 27 * f2), .7, .14, f2 >= 1 ? '#ffffff' : '#ffd23d');
        for (const k of [-.7, .7]) strip(G.thot, bar, y, k, 27, .12, .14, '#ffd23d');
        if (L.shouted !== S.seq && ctx.me.dead <= 0 && deep) { L.shouted = S.seq; const up = m.y - (ctx.me.y + .6) < 0; float(ctx.me.x, ctx.me.y + 3, ctx.me.z, up ? 'RISE ABOVE IT!' : m.y > 2.4 ? 'DIVE UNDER!' : 'RISE ABOVE IT!', '#ffd23d'); }
      } else if (m.kind === 'arch') {
        const v = G.arches[arch++], z = archZ(m, S.t);
        if (v && z < 19) {
          v.root.visible = true; v.root.position.set(0, 0, z);
          const under = z > ctx.me.z + 1.4 ? ramp(z, ctx.me.z + 1.4, ctx.me.z + 5) : 0;
          v.root.position.y = -under * 7;
          v.sides.forEach((s, i) => { s.position.x = m.x + (i ? 1 : -1) * m.gap / 2; });
          v.span.position.x = m.x;
          v.lit.position.set(m.x, cyl(m.x) + .14, (ctx.me.z - z) / 2); v.lit.scale.set(m.gap - .5, .05, Math.max(.01, ctx.me.z - z)); v.lit.visible = z < ctx.me.z; v.lit.material.opacity = .3 + Math.sin(t * 10) * .12;
        }
      }
    }
    for (const m of [G.tdim, G.thot, G.tshade]) {
      const n = used.get(m) ?? 0; m.visible = n > 0;
      if (!n) continue;
      for (let i = n; i < m.count; i++) put(m, i, 0, -40, 0, .001, .001, .001);
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
    G.spots.forEach((v, i) => { if (i >= spots) v.g.visible = false; });
    G.arches.forEach((v, i) => { if (i >= arch) v.root.visible = false; });
    G.tiles.visible = tiles > 0;
    if (tiles) { for (let i = tiles; i < 360; i++) put(G.tiles, i, 0, -40, 0, .001, .001, .001); G.tiles.instanceMatrix.needsUpdate = true; G.tiles.instanceColor.needsUpdate = true; }
    G.layer.visible = !!sheet;
    if (sheet) {
      const deep = swimming() && L.water > 3, y = deep ? sheet.y : .3, struck = S.t >= sheet.hit;
      G.layer.position.set(0, y, CZ); G.sheet.material.opacity = struck ? .46 : .2 + Math.sin(t * 12) * .08; G.sheet.material.color.set(struck ? '#ffffff' : '#ff2a8a');
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; put(G.posts, i, Math.sin(a) * 14.3, -y / 2, Math.cos(a) * 14.3, .22, Math.max(.1, y), .22); }
      G.posts.instanceMatrix.needsUpdate = true;
    }
    G.front.visible = !!front;
    if (front) {
      const r = frontR(front, S.t), moving = S.t >= front.hit;
      for (let i = 0; i < 56; i++) {
        const a = Math.PI + (i - 27.5) / 56 * 2.5, rr = moving ? r + Math.sin(i * 3 + t * 9) * .12 : 8 + Math.sin(i + t * 8) * .1;
        let x = front.x + Math.sin(a) * rr, z = front.z + Math.cos(a) * rr;
        const on = Math.hypot(x, z - CZ) < 15.2, h = moving ? .7 + Math.abs(Math.sin(i * 1.7 + t * 14)) * .7 : .14 + clamp((S.t - front.at) / (front.hit - front.at), 0, 1) * .3;
        put(G.front, i, x, on ? h / 2 : -30, z, .5, h, moving ? .6 : .34, 0, a, 0);
      }
      G.front.instanceMatrix.needsUpdate = true;
      G.front.material.color.set(moving ? '#ffffff' : '#ff6a6a');
    }
    const cur = !b.dead && b.intro <= 0 ? current() : null;
    const behind = front && ctx.me.z < front.z - frontR(front, S.t) - .6 && ctx.me.dead <= 0 ? front : null;
    G.chevrons.visible = !!cur || !!behind;
    if (behind) {                                    // red arrows running up past you: it is coming from the camera's side
      G.chevrons.material = G.chevronRed;
      for (let i = 0; i < 18; i++) {
        const u = (t * 1.6 + (i % 6) / 6) % 1, x = ctx.me.x + (Math.floor(i / 6) - 1) * 2.4;
        put(G.chevrons, i, x, .22, ctx.me.z + 6.5 - u * 5.5, 1.1, 1, 1.1, 0, -Math.PI / 2, 0);
      }
      G.chevrons.instanceMatrix.needsUpdate = true;
    } else if (cur) {
      G.chevrons.material = G.chevronBlue;
      for (let i = 0; i < 18; i++) {
        const row = i % 3, s = Math.sign(cur.vx), x = (((i / 18) * 26 + t * 5) % 26) - 13;
        put(G.chevrons, i, x * s, .3 + (swimming() ? (i % 2) * Math.max(0, L.water - 2) * .5 : 0), cur.z + (row - 1) * 2.2, 1, 1, 1, 0, s > 0 ? 0 : Math.PI, 0);
      }
      G.chevrons.instanceMatrix.needsUpdate = true;
    }
  }
  // lay a mark over the curve of his back in little tiles: dim all over, bright as far as the warning has run
  function drape(m, f, lit, colour, n) {
    const hot = tint.set(lit ? '#ffffff' : colour), dim = tintDim.set(colour).multiplyScalar(.75);
    const tile = (x, z, on, size) => {
      if (n >= 360 || Math.abs(x) > EDGE + .5 || z < -10 || z > 14) return;
      put(G.tiles, n, x, cyl(x) + (on ? .16 : .1), z, size, .07, size, 0, 0, -Math.asin(clamp(x / 6, -.95, .95)));
      G.tiles.setColorAt(n++, on ? hot : dim);
    };
    if (m.kind === 'lane') {
      const s = Math.sin(m.dir), c = Math.cos(m.dir);
      for (let u = .4; u < m.len; u += .72) for (let k = -1.5; k <= 1.5; k++) { const v = k * m.w / 4, x = m.x + s * u + c * v, z = m.z + c * u - s * v; tile(x, z, lit || u < m.len * f, .58); }
    } else for (let x = -m.r; x <= m.r; x += .56) for (let z = -m.r; z <= m.r; z += .56) { const d = Math.hypot(x, z); if (d <= m.r) tile(m.x + x, m.z + z, lit || d < m.r * f || d > m.r - .4, .46); }
    return n;
  }

  // everything rushing into his mouth while he gulps
  function windStreaks(b) {
    const on = !b.dead && b.intro <= 0 && !S.trans && S.move === ID.gulp && S.t > .15 && S.t < 2.4, t = L.clock;
    G.wind.visible = on;
    if (!on) return;
    const my = swimming() && L.water > 3 ? mouthDepth(S.pt) : 1.8;
    for (let i = 0; i < 34; i++) {
      const u = (rnd(i, 111) + t * (.8 + rnd(i, 112) * .5)) % 1, a = (rnd(i, 113) - .5) * 2.4, far = 17 * (1 - u) + 1.5;
      put(G.wind, i, Math.sin(a) * far, lerp(.3 + rnd(i, 114) * 5, my, u * u), -11 + Math.cos(a) * far, .1, .1, .5 + u * 2.4, 0, a, 0);
    }
    G.wind.instanceMatrix.needsUpdate = true;
  }

  /* ---------- what can be hit ---------- */
  function weakSpot(next = 0) {
    if (S.phase === 4) return { x: 0, z: -9.4, r: 2.6 };
    const s = (L.windows + next) % 2 ? 1 : -1;
    return S.phase === 3 ? { x: s * 1.5, z: -7.2, r: 2.4 } : { x: s * 3.4, z: -8.3, r: 2.6 };
  }
  function setWeak(b, dt) {
    const tg = b.target, live = !b.dead && b.intro <= 0 && !S.trans;
    const open = live && (S.win > 0 || (S.phase === 4 && S.pt > 1.8));
    if (!open) {
      tg.visible = false; tg.x = 0; tg.y = -60; tg.z = HZ; tg.r = .1; L.weakOn = false; L.weak = null; flashOn(false);
      // while he yawns the ring already shows where the root is coming down
      const soon = live && S.move === ID.yawn ? weakSpot(1) : null;
      G.mark.visible = !!soon; G.markArrow.visible = false;
      if (soon) { G.mark.position.set(soon.x, S.phase === 3 ? cyl(soon.x) : 0, soon.z); G.markRing.scale.setScalar(soon.r * (1.7 - .7 * ramp(S.t, 0, YAWN))); G.markFill.scale.setScalar(soon.r * ramp(S.t, 0, YAWN)); }
      return;
    }
    G.markArrow.visible = true;
    const w = L.weak = weakSpot(), y = S.phase === 3 ? cyl(w.x) : 0;
    tg.visible = true; tg.x = w.x; tg.y = y; tg.z = w.z; tg.r = w.r; tg.height = 3;
    if (!L.weakOn) {
      L.weakOn = true; tone(880, 1320, .12, 'triangle', .12); tone(1175, 1760, .14, 'triangle', .12, .1);
      float(w.x, y + 3.4, w.z, S.phase === 4 ? (modeOf() === 1 ? 'TAP HIM GOODNIGHT' : 'TAP HIS JAW') : 'HIT IT!', '#ffe14d');
      if (!L.said.hit && S.phase < 4) { L.said.hit = 1; ctx.toast?.('Hit what the golden arrow points at!'); nib('His whisker is on the floor! Bonk it, bonk it!'); }
    }
    G.mark.visible = true; G.mark.position.set(w.x, y, w.z);
    if (tg.flashT > (L.flashT ?? 0) + .02) L.flashEnd = L.clock + .09;
    L.flashT = tg.flashT;
    const hurt = L.clock < (L.flashEnd ?? 0);
    G.markArrow.position.y = 3.6 + Math.abs(Math.sin(L.clock * 5)) * .8; G.markArrow.rotation.y = Math.sin(L.clock * 2) * .5; G.markArrow.scale.setScalar(hurt ? 1.35 : 1);
    G.markRing.scale.setScalar(w.r * (hurt ? 1.14 : 1 + Math.sin(L.clock * 7) * .06)); G.markFill.scale.setScalar(w.r);
    if (Math.random() < dt * 14) { const a = rand(0, TAU); emit(w.x + Math.sin(a) * w.r, y + .2, w.z + Math.cos(a) * w.r, ['#ffe14d', '#fff6c8'], { n: 1, speed: .1, up: 3, g: -1, life: .7, size: .16 }); }
    flashOn(hurt);
  }
  function flashOn(on) {
    if (on === !!G.flashed) return;
    G.flashed = on;
    const parts = [G.whisk, ...(S.phase === 4 ? G.lower.children[0].children : [])];
    for (const o of parts) { if (on) { o.userData.was ??= o.material; o.material = G.white; } else if (o.userData.was) o.material = o.userData.was; }
  }

  /* ---------- the last part's furniture: stones, egg, sleep ---------- */
  function finaleProps(b) {
    const t = L.clock, on = S.phase === 4 && !b.dead && b.intro <= 0, rise = on ? ramp(S.trans ? TR[4] - S.trans : 9, 1.3, 2.4) : 0;
    const mode = modeOf(), done = stonesDone(), seq = order();
    const stones = on && hasStones() && rise > 0;
    // they hum their order over and over: one, two, three, rest
    const beat = Math.floor((S.pt % 4.8) / .9), hum = !mode && beat < 3 && (S.pt % .9) < .6 ? seq[beat] : -1;
    if (stones && hum >= 0 && L.hum !== hum) { const f = [262, 330, 392][hum]; tone(f, f, .5, 'triangle', .12); tone(f * 2, f * 2, .4, 'sine', .05); }
    L.hum = hum;
    G.stones.forEach((s, i) => {
      s.g.visible = stones;
      if (!stones) return;
      const kept = seq.slice(0, done).includes(i) || mode === 1;
      s.g.position.y = (1 - rise) * -1.5;
      s.beam.visible = hum === i || kept; s.beam.material.opacity = hum === i ? .42 : .12; s.beam.scale.x = s.beam.scale.z = hum === i ? .8 : .36;
      s.hoop.visible = !mode; s.hoop.scale.setScalar(hum === i ? 1.75 : 1.4 + Math.sin(t * 3 + i) * .06);
      if (hum === i && Math.random() < .3) emit(s.x + rand(-.6, .6), .6, s.z, s.hue, { n: 1, speed: .2, up: 2.5, g: -1, life: .8, size: .2 });
    });
    const eggOn = on && rise > .5 && !mode;
    G.eggRing.visible = eggOn; G.eggRing.scale.setScalar(3.4 + Math.sin(t * 4) * .12);
    const warm = (S.pick % 10) / 9;
    G.eggGems.visible = eggOn && warm > 0;
    if (G.eggGems.visible) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t; put(G.eggGems, i, EGG[0] + .2 + Math.sin(a) * 2, i < warm * 9 ? 2.6 + Math.sin(t * 4 + i) * .1 : -30, EGG[1] + .2 + Math.cos(a) * 2, .3, .46, .3, 0, .785, 0); } G.eggGems.instanceMatrix.needsUpdate = true; }
    G.egg.position.y = .3; G.egg.rotation.z = eggOn && warm > 0 ? Math.sin(t * 22) * .22 * warm : Math.sin(t * 1.1) * .03;
    G.egg.visible = mode !== 2;
    G.spirit.visible = mode === 2;
    if (mode === 2) {
      const k = b.dead > 0 ? 1 : ramp(t - (L.hatched ??= t), 0, 2);
      if (b.dead > 3) G.spirit.position.set(0, 2.2 + Math.sin(t * 5) * .1, -2);
      else G.spirit.position.set(lerp(EGG[0] + .2, 3.2, k) + Math.sin(t * 2.4) * .8, 2 + Math.sin(k * Math.PI) * 4 + Math.sin(t * 3) * .3, lerp(EGG[1] + .2, -8, k) + Math.cos(t * 2.4) * .8);
      G.spirit.rotation.y = k < .9 ? -2.5 : Math.sin(t) * .6;
    }
    const sleeping = mode === 1 && !(b.dead > 1.2 && b.dead < 3.4);
    G.zzz.visible = sleeping;
    if (sleeping) {
      const small = b.dead >= 3.4;
      for (let i = 0; i < 4; i++) { const u = (t * .35 + i / 4) % 1, s = (small ? .3 : 1) * (.4 + u * .9); put(G.zzz, i, (small ? .8 : 5) + u * (small ? 1.2 : 4), (small ? 2 : 6) + u * (small ? 1.6 : 4), small ? -2 : -13, s, s, s, 0, 0, Math.sin(t * 2 + i) * .2); }
      G.zzz.instanceMatrix.needsUpdate = true;
    }
  }

  /* ---------- phase changes ---------- */
  function transitionCues(prev, t) {
    const hit = at => prev < at && t >= at;
    if (S.phase === 2) {
      if (hit(.02)) { banner('HIGH WATER', 'ROLL to rise. Watch your breath', '#6affd8'); big('If you will not feed me, I will drink the SEA!'); tone(60, 220, 2.2, 'sawtooth', .22); shake(.6); }
      if (hit(1)) { flashScreen('#3ab8c8'); shake(1); tone(90, 30, 2, 'sawtooth', .26); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .7; splash(Math.sin(a) * 15, 0, CZ + Math.cos(a) * 15, 30, 9); } }
      if (hit(2.6)) nib('Swim! Kick up with ROLL. Bubbles are air!');
    } else if (S.phase === 3) {
      if (hit(.02)) { banner('LOG ROLL', 'Walk against him. Find the gaps', '#ff9ab8'); tone(200, 40, 1.4, 'sawtooth', .2); shake(.6); nib('He is going under us. UNDER US!'); }
      if (hit(1.45)) { flashScreen('#ffffff'); shake(1.4); tone(70, 25, 1.6, 'sawtooth', .3); tone(1600, 200, .6, 'square', .1); splash(0, 0, -8, 40, 11); splash(-7, 0, 6, 30, 9); splash(7, 0, 6, 30, 9); }
      if (hit(2.9)) nib('He is taking us upriver! Feed the corner of his mouth!');
    } else if (S.phase === 4) {
      if (hit(.02)) { banner('HE IS SO TIRED', 'Soothe him, or give him a tap', '#c8a8ff'); tone(330, 110, 1.8, 'triangle', .16); }
      if (hit(.9)) { flashScreen('#322f62'); splash(0, 0, -9, 50, 8); shake(.5); }
      if (hit(1.6)) big('So hungry... so sleepy... I cannot even chase an egg...');
      if (hit(2.4)) nib(hasStones() ? 'Stones in the order they hum. Or dance Pip awake!' : 'Dance by the egg to wake Pip, or tap his jaw.');
    }
  }

  /* ---------- the goodbye: the sea comes back ---------- */
  function deathCues(b, prev, d) {
    const hit = at => prev < at && d >= at;
    if (hit(.02)) { banner('THE TIDE TURNS', 'Stand back. He is bringing it up', '#6affd8'); shake(.7); tone(300, 60, 1, 'sawtooth', .2); }
    for (const [at, f] of [[.45, 380], [.95, 470]]) if (hit(at)) { tone(f, f * .4, .22, 'square', .18); shake(.5); float(rand(-3, 3), 8, -10, 'HIC!', '#ffffff'); splash(0, 2, -10, 24, 6); }
    if (hit(1.3)) { tone(60, 700, 1.4, 'sawtooth', .24); flashScreen('#6affd8'); }
    if (d > 1.4 && d < 2.8) {                        // out it all comes
      if (Math.random() < .8) splash(rand(-4, 4), 2.5, -9.5, 7, 12);
      shake(.3);
      if (!L.hoarded) { L.hoarded = true; hoard(0, 2, -10, 60); }
    }
    if (hit(2.9)) {
      flashScreen('#ffffff'); shake(1.3); tone(70, 25, 1.6, 'sawtooth', .3); tone(523, 1046, .6, 'triangle', .14, .2);
      splash(0, 1, -14, 130, 13); for (let k = 0; k < 5; k++) ring(0, .2 + k * .2, -11, [AQUA, '#ffffff', CORAL][k % 3], 6 + k * 4, .5 + k * .15);
    }
    if (hit(3.45)) { float(0, 2.6, -2, 'bloop', '#bff8ff'); tone(500, 900, .12, 'square', .12); splash(0, .3, -2, 20, 3); }
    if (hit(4)) { float(0, 2.8, -2, 'burp', '#c8ff7a'); tone(160, 60, .4, 'sawtooth', .16); for (let k = 0; k < 3; k++) tone([392, 494, 587][k], [392, 494, 587][k], .5, 'triangle', .1, k * .12); }
    if (hit(4.3)) { big('I bring the baby. And my own pan.'); }
  }
  function deathScene(b) {
    const d = b.dead, t = L.clock;
    // the giant deflates into the sea and leaves one small fish with a hat
    const shrink = ramp(d, 2.6, 2.95), gone = d > 2.95;
    G.head.visible = !gone; G.head.scale.setScalar(1 - shrink * .85);
    G.head.position.y += shrink * 2;
    for (const o of [G.whisk, G.barbels, G.body, G.dorsal, G.tail, G.pan, ...G.bulbs]) o.visible = !gone && shrink < .5;
    G.tiny.visible = gone;
    if (gone) {
      const hop = ramp(d, 2.95, 3.45), sleepy = modeOf() === 1;
      G.tiny.position.set(0, Math.sin(hop * Math.PI) * 3.4, lerp(-12, -2, hop));
      const squash = d > 3.45 && d < 3.65 ? .25 : 0;
      G.tiny.scale.set(1.7 * (1 + squash), 1.7 * (1 - squash + Math.sin(t * 3) * .03), 1.7);
      G.tiny.rotation.set(0, sleepy ? .5 : Math.sin(t * 2) * .25, sleepy && d > 4.4 ? .18 : 0);
    }
  }

  /* ---------- the framework hooks ---------- */
  function start(b) {
    dispose();
    const stage = stageOf();
    G = { root: new THREE.Group(), own: [], flats: new Map(), cur: {}, snap: true, flashed: false, boxes: 0 };
    G.geo = { box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CircleGeometry(1, 40), hoop: new THREE.RingGeometry(.84, 1, 40) };
    stage.add(G.root);
    G.fishLit = ownCopy(M.body, THREE.MeshLambertMaterial); G.fishGlow = ownCopy(M.glow, THREE.MeshBasicMaterial);
    G.fishLit.emissive.set('#161c3a');                  // his own faint sea-light, so he reads against the dusk
    G.white = holed(new THREE.MeshBasicMaterial({ color: '#c4d0ff' })); G.own.push(G.white);
    buildArena(); buildSea(); buildHead(); buildTiny(); buildProps(); buildSwim(); buildRide();
    Object.assign(S, fresh(), { seed: 1 + (Math.random() * 9998 | 0) });
    clearDumplings();
    for (const key in L) delete L[key];
    Object.assign(L, { clock: 0, sent: -1, cool: 1, deck: [], turn: 0, side: 5, dangerUntil: 0, windows: 0, lost: 0, alive: {}, swung: {}, said: {}, tick: {}, dead: 0, called: false, wasHost: ctx.isHost(), lastTr: 0, lastPhase: 1, water: 0, y: 0, kick: 0, breath: 12, gasp: .5, dodge: 0, prevT: 0, prevSeq: 0, cued: 0, drop: 0, theta: 0, finTip: 0, splat: 0, splatAt: [0, 0, 0, 0], dance: 0, stoneAt: -1, stoneFor: 0, clang: 0, held: false, weakOn: false, intro: 0 });
    b.x = 0; b.y = 0; b.z = HZ; b.invuln = 0;
    Object.assign(b.target, { visible: false, x: 0, y: -60, z: HZ, r: .1 });
    // longer sight lines than a dungeon floor, and room for all of him
    if (stage.fog) G.fog = [stage.fog.near, stage.fog.far];
    if (stage.background?.isColor) G.bg = stage.background.clone();
    if (stage.fog) G.fogColor = stage.fog.color.clone();
    const before = stage.onBeforeRender;
    G.before = before;
    stage.onBeforeRender = (renderer, s, camera, target) => {
      before?.call(stage, renderer, s, camera, target);
      if (!camera.isPerspectiveCamera) return;
      L.camera = camera; L.wide = camera.aspect > 1.7; L.tall = camera.aspect < 1;
      if (camera.far < 220) { G.cam ??= { camera, far: camera.far }; camera.far = 220; camera.updateProjectionMatrix(); }
    };
    banner('The Empty Tide', 'The river mouth is hungry', '#6affd8');
    frame(b, 0, false);
    G.snap = true;
  }

  function frame(b, dt, isHost) {
    if (!G) return;
    L.clock += dt;
    if (isHost && !L.wasHost) {                      // taking over: never repeat anything already sent
      L.sent = S.t; L.cool = 1; L.turn = Math.floor(S.seq / 10); for (const d of D) { d.vx = 0; d.vz = S.phase === 3 ? -1 : 0; }
      const me = ctx.me; if (me.dead <= 0 && (S.phase === 2 || S.phase === 3)) me.shieldT = Math.max(me.shieldT ?? 0, 1.2);
    }
    L.wasHost = isHost;
    const intro = b.intro > 0, dead = b.dead > 0;
    const swings = swingsNow();
    if (dead) {
      b.x = 0; b.z = -4;                               // whatever he leaves behind lands on the stair, not out at sea
      if (!L.dead) { L.called = true; L.dead = .0001; S.move = 0; S.trans = 0; S.win = 0; clearDumplings(); G.snap = false; if (S.phase < 4) { S.phase = 4; S.pt = 9; } }
      b.invuln = 0;
      const me = ctx.me;
      if (L.held && me.dead <= 0) { L.y = Math.max(0, me.y - 6 * dt); me.y = L.y; me.vy = 0; if (L.y <= 0) L.held = false; }
    } else if (!intro) {
      if (S.trans) {
        S.trans = Math.max(0, S.trans - dt);
        const t = TR[S.phase] - S.trans;
        transitionCues(L.lastTr, t); L.lastTr = t;
        if (!S.trans && S.phase < 4 && isHost) serveAll();
      } else {
        S.pt += dt;
        if (S.move) { S.t += dt * rate(); if (!isHost && S.t >= MOVES[S.move].dur) { S.move = 0; S.t = 0; } }
        if (!isHost && S.win > 0) S.win = Math.max(.001, S.win - dt);
        if (S.phase === 1 && S.pt > 1.2 && !L.said.feed) { L.said.feed = 1; nib('BONK the dumplings into his mouth! Gently. Hard.'); }
      }
      if (isHost && !S.trans) hostTurn(b, dt, swings);
      b.invuln = S.trans ? S.trans : S.win > 0 || (S.phase === 4 && S.pt > 1.8) ? 0 : .2;
      cues();
      // a blow on his face outside a window does nothing at all
      if (S.win <= 0 && S.phase < 4 && !S.trans && L.clock > L.clang && swings.some(s => s.z < -8 && Math.abs(s.x) < 10 && !D.some(d => d.z > AWAY + 1 && Math.hypot(d.x - s.x, d.z - s.z) < 3))) { L.clang = L.clock + 1; float(0, 4, -10.5, 'CLANG', '#c8d0e8'); tone(1800, 900, .08, 'square', .1); }
    }
    // the water, for every device
    const goal = dead || intro ? 0 : waterGoal();
    L.water += clamp(goal - L.water, -dt * (goal < 1 ? 9 : 3), dt * (S.trans ? 8 : 3.4));
    if (!intro && !dead) goblin(dt); else { L.dodge = ctx.me.dodgeT; }
    const P = pose(b);
    applyPose(b, P, dt);
    G.snap = false;
    const me = ctx.me, giant = me.formT > 0 || me.giant > 0;
    hero.value.set(me.x, me.y + (giant ? 1.2 : .75), me.z, intro || dead || me.dead > 0 ? 0 : giant ? 2.6 : 1.8);
    scenery(b, dt);
    telegraphs(b);
    finaleProps(b);
    windStreaks(b);
    setWeak(b, dt);
    stepDrops(dt);
    // mud dries up, jaws sink away
    G.splats.forEach((m, i) => { if (!m.visible) return; const age = L.clock - L.splatAt[i]; m.material.opacity = .85 * clamp(1.3 - age, 0, 1); m.visible = age < 1.3 && !dead; });
    if (G.teeth.visible && (dead || S.move !== ID.gulp && L.clock - (L.bitAt ?? 0) > .35)) G.teeth.visible = false;
    if (intro) {
      const k = clamp((3.4 - b.intro) / 3.4, 0, 1), hit = at => L.intro < at && k >= at;
      if (hit(.08)) { big('Just ONE little omelette. The sea has a bite in it. I am EMPTY.'); tone(80, 400, 1.4, 'sine', .16); }
      if (hit(.18)) { tone(500, 40, 1.2, 'sawtooth', .16); shake(.4); float(0, 3, -12, 'SLURRRP', '#bff8ff'); }
      if (hit(.34)) { tone(55, 80, 1.6, 'sawtooth', .22); }
      if (hit(.62)) { shake(1.1); tone(120, 40, 1.4, 'sawtooth', .26); splash(-9, -1, -16, 40, 12); splash(9, -1, -16, 40, 12); splash(0, -1, -13, 40, 10); }
      if (hit(.76)) { nib('He is not wicked. He is starving. Feed him!'); for (let i = 0; i < 4; i++) ring(0, .1, -10, i % 2 ? AQUA : '#ffffff', 5 + i * 4.5, .4 + i * .2); }
      L.intro = k;
    } else if (!dead && L.intro >= 0) { L.intro = -1; if (isHost) serveAll(); }
    if (dead) { deathCues(b, L.dead, b.dead); L.dead = b.dead; deathScene(b); }
  }

  const state = () => [S.phase, r2(S.trans), S.move, r2(S.t), S.seq, S.ax, S.az, S.bx, S.bz, r2(S.win), r3(S.allow), r2(S.open), S.seed, r1(S.pt), S.fed,
    ...D.flatMap(d => [r1(d.x), r1(d.z)]), r2(S.roll), S.pick];
  function apply(b, n) {
    if (!G || !Array.isArray(n) || n.length < 23 || !n.every(Number.isFinite)) return;
    const [phase, trans, move, t, seq, ax, az, bx, bz, win, allow, open, seed, pt, fed] = n, p = clamp(phase | 0, 1, 4);
    if (p !== S.phase) { S.phase = p; S.trans = clamp(trans, 0, TR[p]); L.lastTr = trans ? (TR[p] - S.trans < .7 ? 0 : TR[p] - S.trans) : 9; S.pt = pt; }
    else if (Math.abs(trans - S.trans) > .3) S.trans = clamp(trans, 0, TR[p]);
    if (win > 0 && S.win <= 0) L.windows++;
    const changed = seq !== S.seq || move !== S.move;
    Object.assign(S, { seq: seq | 0, ax, az, bx, bz, allow, open: clamp(open, 0, 1), seed: seed | 0, fed: fed | 0, roll: clamp(n[21], -1, 1), pick: n[22] | 0 });
    if (changed) {
      if (!(move === 0 && S.move && S.t > MOVES[S.move].dur - .4)) { S.move = MOVES[move] ? move | 0 : 0; S.t = Math.max(0, t); newMove(); L.prevSeq = S.seq; }
    } else if (Math.abs(t - S.t) > .3) { S.t = t; L.prevT = t; }
    if (Math.abs(win - S.win) > .3 || !win) S.win = Math.max(0, win);
    if (Math.abs(pt - S.pt) > .3) S.pt = pt;
    for (let k = 0; k < 3; k++) {
      const x = n[15 + k * 2], z = n[16 + k * 2], d = D[k];
      if (z <= AWAY + 1 && d.z > AWAY + 1 && d.z < -7) { L.chomp = L.clock; emit(d.x, 1.6, d.z - .8, ['#f4e2c0', '#ffffff', CORAL], { n: 24, speed: 5, up: 4, size: .3 }); }
      d.x = x; d.z = z; d.vx = d.vz = 0;
    }
  }

  function dispose() {
    if (!G) return;
    const stage = stageOf();
    plate(true);
    stage.remove(G.root);
    const shared = new Set(Object.values(G.geo));
    G.root.traverse(o => { if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    Object.values(G.geo).forEach(g => g.dispose());
    G.own.forEach(m => m.dispose());
    if (G.fog && stage.fog) [stage.fog.near, stage.fog.far] = G.fog;
    if (G.fogColor && stage.fog) stage.fog.color.copy(G.fogColor);
    if (G.bg && stage.background?.isColor) stage.background.copy(G.bg);
    stage.onBeforeRender = G.before ?? (() => {});
    if (G.cam) { G.cam.camera.far = G.cam.far; G.cam.camera.updateProjectionMatrix(); }
    const me = ctx.me;
    if (L.held && me.dead <= 0) { me.y = 0; me.vy = 0; }
    hero.value.set(0, 0, 0, 0);
    G = null;
  }

  riders();

  const custom = {
    layout(N) {
      const at = i => (i - (N - 1) / 2) * 1.5, cell = v => Math.floor(v / 1.5 + (N - 1) / 2 + .5);
      return { open: (i, j) => Math.hypot(at(i), at(j) - CZ) <= RAD, start: [cell(0), cell(11)], boss: [cell(0), cell(HZ)] };
    },
    theme: { sky: '#2b5070', brick: [50, 90, 120], floor: [150, 122, 118], flame: ['#6affd8', '#e8fff8'], light: [.95, .96, 1.08], base: [.76, .76, .86], air: ['#bff8ff', '#6affd8'], pattern: 'tiles', wallH: 0, noTorch: true, noOuter: true, leaf: true },
    // a heavy, slow shanty (null is a rest), played twice with a turn at the end
    song: {
      bpm: 100, wave: 'sawtooth',
      lead: [0, null, 0, 3, null, 5, 7, null, null, 5, 3, null, 0, null, -2, null, 0, null, 0, 3, null, 5, 7, null, 10, null, 7, 5, 3, null, 0, null],
      bass: [-24, null, null, -17, -19, null, null, -12]
    },
    start,
    update: (b, dt, isHost) => frame(b, dt, isHost),
    state, apply, dispose, damageIn,
    outcome: () => ['battle', 'lullaby', 'earlyhatch'][clamp(modeOf(), 0, 2)],
    hud(b) {
      if (b.dead) return 'The tide is coming home';
      if (S.trans) return ['', '', 'The sea is coming in!', 'He is under us. Hold on!', 'He is slowing down...'][S.phase];
      if (S.phase === 4) return modeOf() === 1 ? 'Tap him goodnight' : modeOf() === 2 ? 'Pip is out! Tap his jaw' : hasStones() && stonesDone() ? `Stones in order ${stonesDone()}/3` : hasStones() ? 'Stones, egg dance, or a tap' : 'Dance by the egg, or tap jaw';
      if (S.win > 0) return `HIT the whisker root! ${Math.ceil(S.win)}s`;
      if (S.move === ID.yawn || S.fed >= need()) return 'He is yawning...';
      if (S.move === ID.arch) return 'Get into the arch gap!';
      if (S.move === ID.tail && S.t < 2.6) return 'Tail from behind: ROLL it!';
      if (S.move === ID.charge) return 'Charge! Get off the pink depth';
      return `${['', 'Bat dumplings in', 'ROLL = rise. Feed him', 'Feed his mouth corner'][S.phase]} ${S.fed}/${need()}`;
    },
    // for tests and bots: would standing at x, z (at height y) be a mistake `ahead` seconds from now?
    danger(x, z, ahead = 0, y = ctx.me.y) {
      if (S.phase === 3 && !S.trans && Math.abs(x) > EDGE) return true;
      if (!S.move || S.trans) return false;
      const t = S.t + ahead * rate();
      return marks().some(m => t >= m.at && caught(m, x, y, z, t - .06 * rate(), t + .2 * rate()));
    },
    info: () => ({ phase: S.phase, move: MOVES[S.move]?.key ?? null, t: S.t, pt: S.pt, win: S.win, open: S.open, step: S.fed, need: need(), allow: S.allow, pick: S.pick, breath: L.breath, water: L.water, seq: S.seq, windows: L.windows, roll: S.roll, boxes: G?.boxes ?? 0, marks: G && S.move ? marks() : [], mouth: mouthDepth(S.pt), depths: [0, 1, 2].map(depthK), corner: corner(), order: order(), rate: rate(), trans: S.trans }),
    // behind the goblin, high enough to read the floor, low enough that he fills the far side of the screen
    camera(b) {
      const by = [null, { dist: 16, pitch: .57, lift: 3.4 }, { dist: 17.5, pitch: .4, lift: .9 }, { dist: 17, pitch: .68, lift: .6 }, { dist: 15.5, pitch: .56, lift: 2 }];
      const c = by[S.phase] ?? by[1];
      const tail = S.move === ID.tail && !S.trans && S.t < 3.2 ? 1 : 0;
      return { dist: c.dist + (L.tall ? 7 : L.wide ? .8 : 0) + tail * 3.5, pitch: c.pitch + tail * .16, lift: c.lift - tail * 1.4, yaw: 0, track: 0 };
    },
    // the entrance and the goodbye have their own camera; returns false the rest of the time
    shot(b, camera) {
      const tall = camera.aspect < 1 ? 1.45 : 1;
      if (b.dead > 0) {
        const near = ramp(b.dead, 3.2, 4.4), back = Math.max(15 * tall, ctx.me.z + 9);
        camera.position.set(Math.sin(b.dead * .6) * 5 * (1 - near), lerp(12, 5.6, near), lerp(22 * tall, lerp(back, 8 * tall, .5), near));
        camera.lookAt(0, lerp(3.5, 1.4, near), lerp(-14, -3, near));
        return true;
      }
      if (b.intro > .5) {
        const k = clamp((3.4 - b.intro) / 2.9, 0, 1), e = ease(k), rise = ramp(k, .5, .9);
        camera.position.set(lerp(-11, 0, e), lerp(16, 10.5, e), lerp(12 * tall, 23 * tall, e));
        camera.lookAt(0, lerp(-3, 3.2, rise), lerp(-22, -12, e));
        return true;
      }
      return false;
    }
  };

  return {
    id: 'undertow', gate: 'undertow', setPiece: true, name: 'The Empty Tide', title: 'The river mouth is hungry', color: '#6affd8',
    hp: HP, radius: 3, speed: 0, height: 11, final: false, moves: [], deathTime: DEATH, outcomes: ['lullaby', 'battle', 'earlyhatch'],
    make: () => ({ root: new THREE.Group(), world: true, pose() {} }),
    custom
  };
}
