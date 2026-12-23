// The Great Spill: the end of Act I. Gran's stew got out of the pot, grew as big as a house, found ideas and
// put her ladle on its head. Three phases on one dawn clearing, and the world changes twice:
//   SPILLED            walk circles round the pepper mill until he sneezes the ladle off
//   THE BOIL           the camp goes down his throat into Gran's cauldron and nobody ever stops bouncing
//   SECONDS MAKE BIG   the goblins grow giant and belly flop him over a toy-sized camp
// Every pose and every danger comes from a few numbers (state()), so guests draw what the host plays and each
// device moves and judges only its own goblin. Imports nothing. Interface: the same shape as createFinale.

export function createTitan(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS;
  const CZ = 1.5, RAD = 13.5, BZ = -19, TAU = Math.PI * 2;
  const INTRO = 3.4, DEATH = 5.3, TR = 3.8, BOUNCE = 1.1, PEAK = 3.2, BASE2 = .35, CYC = 4.5, FLASH = 1.2;
  const BIG = 1.16, POTX = -10.5, POTZ = -14.5, MILL1 = [-9, -2], TABLE = [7.6, 6.4], GIANT_R = 2.5, FLOP_R = 4.6, SMALL = .36;
  const MOUTH = [0, -12];                          // where his lanes start while he is beyond the north rim
  const PADS = Array.from({ length: 9 }, (_, k) => [Math.sin(k / 9 * TAU) * 9.2, CZ + Math.cos(k / 9 * TAU) * 9.2]), PAD_R = 2.2, LID_R = 3.4;
  const FLOPS = [[0, -3.2], [2.3, -2.3], [-2.3, -2.3], [3.2, 0], [-3.2, 0], [2.3, 2.3], [-2.3, 2.3], [0, 3.2], [0, -5], [4.6, 0], [-4.6, 0], [0, 5]], SCOOPS = [[-5.5, 9], [0, 11.5], [-9.5, 2], [9.5, 1]];
  const DOWN = ['#86330a', '#bc5c0c', '#e07e12', '#f89c1e', '#ffbc36'], CARROT = '#ff6a14', PEA = '#7c9a2e', LEAF = '#6f9440', INK = '#2b2b36', CREAM = '#fff0cc', SILVER = '#cfd8ea', SILVER_D = '#8a94b4', IRON = '#34303e', IRON_D = '#211e2a', IRON_L = '#56506a', WOOD = '#8a4a26', WOOD_D = '#5a2c1a', GOLD = '#ffc83d', RED = '#d8384a';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k;
  const bump = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));
  const rand = (a, b) => a + Math.random() * (b - a), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot, frac = v => v - Math.floor(v);
  const rnd = (a, b = 0) => { let h = Math.imul((a | 0) + 1, 374761393) ^ Math.imul((b | 0) + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const inside = (x, z, r) => { const dz = z - CZ, d = hyp(x, dz); return d > r ? [x * r / d, CZ + dz * r / d] : [x, z]; };
  const stageOf = () => ctx.scene?.isScene ? ctx.scene : ctx.stage?.isScene ? ctx.stage : ctx.scene ?? ctx.stage;      // the real THREE scene: it owns fog
  const tone = (...a) => ctx.tone?.(...a);
  const goblins = () => Math.max(1, ctx.party().length);
  const hurtScale = () => [1, 1, .95, .9][Math.min(3, goblins() - 1)];

  let G = null;                                    // everything built for the fight
  // the shared numbers: exactly what state() sends
  const S = { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: 99, bz: 99, win: 0, allow: 0, open: 0, seed: 0, pt: 0, turns: 0, padMask: 0, flops: 0, gx: 0, gz: BZ };
  const L = {};                                    // this device's own bookkeeping, reset in start()

  /* ---------- materials: he wears his own, with a clear hole round this device's goblin ---------- */
  const hero = { value: new THREE.Vector4() };
  function holed(mat) {
    kit.seeThrough(mat);                            // also provides vSeeAt, the world position
    const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (shader, renderer) => {
      before.call(mat, shader, renderer); shader.uniforms.spillHero = hero;
      shader.fragmentShader = 'uniform vec4 spillHero;\n' + shader.fragmentShader.replace('void main() {', `void main() {
        if (spillHero.w > 0.0) {
          vec3 to = (viewMatrix * vec4(spillHero.xyz, 1.0)).xyz, at = (viewMatrix * vec4(vSeeAt, 1.0)).xyz;
          float len = length(to), along = dot(at, to) / len;
          if (along < len - 0.4) {
            float off = length(at - to / len * along) * len / max(along, 0.5);
            vec2 px = mod(floor(gl_FragCoord.xy), 4.0);
            float dither = mod(px.x * 2.0 + px.y * 3.0, 4.0) * 0.25 + mod(px.x + px.y * 2.0, 4.0) * 0.0625 + 0.03;
            if (1.0 - smoothstep(spillHero.w * 0.7, spillHero.w, off) > dither) discard;
          }
        }`);
    };
    mat.customProgramCacheKey = () => key() + '|spill';
    G.own.push(mat);
    return mat;
  }
  function clearCopy(base, Type) {
    const mat = new Type({ vertexColors: true, map: kit.atlas });
    mat.onBeforeCompile = base.onBeforeCompile; mat.customProgramCacheKey = base.customProgramCacheKey;
    return holed(mat);
  }
  const own = m => (G.own.push(m), m);
  const soft = (color, opacity, add = false) => own(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));

  /* ---------- little model helpers ---------- */
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  // a merged blocky model. lit / lamp pick the materials; still models do not cast shadows unless asked
  function model(parent, build, { x = 0, y = 0, z = 0, dense = 1, lit = M.body, lamp = M.glow, cast = false } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l);
    for (const m of [b.mesh(g, lit), l.mesh(g, lamp)]) if (m) { m.userData.noShadow = !cast; m.castShadow = cast && m.material !== lamp; G.boxes += m.geometry.attributes.position.count / 36; }
    return g;
  }
  // many of one thing: one draw call
  function herd(parent, count, build, mat = M.body, dense = 1) {
    const temp = new THREE.Group(), b = kit.builder(dense);
    build(b);
    const geo = b.mesh(temp, mat).geometry, m = new THREE.InstancedMesh(geo, mat, count);
    G.boxes += geo.attributes.position.count / 36 * count;
    m.userData.noShadow = true; m.frustumCulled = false; m.userData.on = new Array(count).fill(false); m.userData.n = 0; m.visible = false;
    const white = new THREE.Color('#ffffff');
    dummy.scale.setScalar(0); dummy.position.set(0, -50, 0); dummy.updateMatrix();
    for (let k = 0; k < count; k++) { m.setMatrixAt(k, dummy.matrix); m.setColorAt(k, white); }
    parent.add(m);
    return m;
  }
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  function place(m, k, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    const u = m.userData, live = sx !== 0 && y > -30;                // a herd with nobody in it costs no draw call
    if (live !== u.on[k]) { u.on[k] = live; u.n += live ? 1 : -1; m.visible = u.n > 0; }
    else if (!live) return;
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(rx, ry, rz, 'YXZ'); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix);
    m.instanceMatrix.needsUpdate = true;
  }
  const paint = (m, k, color) => { m.setColorAt(k, tint.set(color)); m.instanceColor.needsUpdate = true; };
  const ball = (b, x, y, z, r, c, kind = 'plain') => { b.box(x, y, z, r * 2, r * 1.2, r * 1.2, c, kind); b.box(x, y, z, r * 1.2, r * 2, r * 1.2, c, kind); b.box(x, y, z, r * 1.2, r * 1.2, r * 2, c, kind); b.box(x, y, z, r * 1.6, r * 1.6, r * 1.6, c, kind); };
  // a flat round slab made of strips that only touch side by side, so nothing shimmers
  function roundSlab(b, x, y, z, r, h, color, kind, strips = 7) {
    const w = r * 2 / strips;
    for (let k = 0; k < strips; k++) { const u = -r + (k + .5) * w, d = 2 * Math.sqrt(Math.max(0, r * r - u * u)); b.box(x + u, y, z, w + .004, h - (k % 2) * .012, d, typeof color === 'function' ? color(k) : color, kind); }
  }
  const ring = (b, x, y, z, r, n, w, h, d, c, kind = 'plain', alt = c) => { for (let k = 0; k < n; k++) { const a = k / n * TAU; b.box(x + Math.sin(a) * r, y, z + Math.cos(a) * r, w, h, d, k % 2 ? alt : c, kind, 0, a); } };

  /* =====================================================================================================
     THE CREATURE
     ===================================================================================================== */
  // seven jelly tiers: [bottom, height, half width, half depth, colour, highlight]
  const TIERS = [
    [-.3, 1.6, 7.5, 6.0, DOWN[1], DOWN[2]], [.9, 2.0, 6.7, 5.5, DOWN[2], DOWN[3]], [2.5, 2.1, 6.0, 5.0, DOWN[2], DOWN[3]],
    [4.2, 2.1, 5.4, 4.5, DOWN[3], DOWN[4]], [5.9, 2.0, 4.6, 4.0, DOWN[3], DOWN[4]], [7.5, 1.6, 3.7, 3.2, DOWN[3], DOWN[4]], [8.7, 1.2, 2.5, 2.3, DOWN[4], '#ffd05a']
  ];
  const surfaceAt = (k, a, out = 1) => { const T = TIERS[k], c = Math.cos(a), s = Math.sin(a), f = Math.pow(Math.pow(Math.abs(c), 2.6) + Math.pow(Math.abs(s), 2.6), -1 / 2.6); return [c * f * T[2] * out, T[0] + T[1] / 2, s * f * T[3] * out]; };

  function buildBody(body) {
    G.tiers = TIERS.map(([y0, h, hw, hd, col, hi], k) => {
      const lit = G.lit, lamp = G.lamp, mid = y0 + h / 2;
      return model(body, (b, l) => {
        // three crossed blocks make a round shoulder; each a hair shorter so their tops never fight
        [[2, 1.1], [1.86, 1.42], [1.64, 1.64], [1.42, 1.86], [1.1, 2]].forEach(([fw, fd], i) => b.box(0, mid - i * .022, 0, hw * fw, h, hd * fd, col, 'plain'));
        if (k < 6) for (const [fw, fd, up] of [[1.66, 1.02, .02], [1.44, 1.36, .035], [1.02, 1.66, .05]]) b.box(0, y0 + h - .1 + up, 0, hw * fw, .3, hd * fd, hi, 'plain');
        // the lip of each ledge, and sauce running over it: it is what makes him read as something poured
        for (let i = 0; i < 28; i++) {
          const a = i / 28 * TAU, front = Math.abs(wrap(a - Math.PI / 2));
          if (front < .86 && k >= 2 && k <= 4) continue;
          const [x, , z] = surfaceAt(k, a, 1.0), turn = Math.atan2(x, z), w = hyp(x, z) * TAU / 28 + .14, long = i % 4 === 0 ? .7 + rnd(k, i + 120) * 1.1 : .12;
          b.box(x, y0 + h - .18, z, w, .42, .5, i % 2 ? hi : '#ffcd52', 'plain', 0, turn);
          if (long > .2) { b.box(x * 1.012, y0 + h - .3 - long / 2, z * 1.012, w * .56, long, .4, hi, 'plain', 0, turn); b.box(x * 1.02, y0 + h - .34 - long, z * 1.02, w * .72, .3, .48, hi, 'plain', 0, turn); l.box(x * 1.06 - .1, y0 + h - .2 - long, z * 1.06, .12, .12, .08, '#fff0c0', 'plain', 0, turn); }
        }
        // lumps: the stew is chunky all round, but the face stays clear
        for (let i = 0; i < 26; i++) {
          const a = i / 26 * TAU + rnd(k, i) * .2, front = Math.abs(wrap(a - Math.PI / 2));
          if (front < .98 && k >= 2 && k <= 4) continue;
          const [x, , z] = surfaceAt(k, a, .97), s = .5 + rnd(k + 9, i) * .8, y = y0 + .25 + rnd(k + 3, i) * (h - .4);
          const c = rnd(k + 5, i) < .3 ? DOWN[Math.max(0, k < 2 ? 0 : 1)] : rnd(k + 6, i) < .4 ? hi : col;
          b.box(x, y, z, s, s * .8, s, c, 'plain', 0, -a);
        }
        // things that were in the pot: carrot rounds, peas, potato, beef, celery
        for (let i = 0; i < 9; i++) {
          const a = i / 9 * TAU + k * 1.7 + rnd(k, i + 40) * .5, front = Math.abs(wrap(a - Math.PI / 2));
          if (front < 1.05 && k >= 2 && k <= 4) continue;
          const [x, , z] = surfaceAt(k, a, 1.04), y = y0 + .35 + rnd(k, i + 60) * (h - .5), turn = Math.atan2(x, z), what = (i + k * 3) % 5;
          const at = (dx, dy, dz, w, hh, d, c, kind, rz = 0) => b.box(x + Math.cos(turn) * dx + Math.sin(turn) * dz, y + dy, z - Math.sin(turn) * dx + Math.cos(turn) * dz, w, hh, d, c, kind, 0, turn, rz);
          if (what === 0) { at(0, 0, 0, 1.1, .7, .5, CARROT, 'plain'); at(0, 0, 0, .7, 1.1, .46, CARROT, 'plain'); at(0, 0, .27, .46, .46, .06, '#ffc266', 'plain'); }
          else if (what === 1) { for (const [dx, dy] of [[-.3, -.1], [.3, .15], [0, -.4]]) { at(dx, dy, .05, .42, .42, .42, PEA, 'leaf'); at(dx - .06, dy + .08, .28, .14, .14, .06, '#c8e070', 'plain'); } }
          else if (what === 2) { at(0, 0, 0, 1.05, .85, .6, '#eacb7a', 'sand'); at(.12, .1, .32, .3, .24, .06, '#b89244', 'plain'); }
          else if (what === 3) { at(0, 0, 0, .9, .75, .55, '#6e3020', 'stone'); at(-.1, .14, .3, .4, .14, .06, '#a85a3a', 'plain'); }
          else { at(0, 0, 0, .5, 1.25, .42, '#a8c858', 'bark', .5); at(.34, .55, 0, .36, .36, .36, LEAF, 'leaf', .5); }
        }
        // gloss: a few bright flecks on the upper left of every tier
        for (let i = 0; i < 7; i++) {
          const a = Math.PI / 2 + .5 + rnd(k, i + 80) * 1.5, [x, , z] = surfaceAt(k, a, 1.015), s = .18 + rnd(k, i + 90) * .3;
          l.box(x, y0 + h * (.62 + rnd(k, i + 95) * .3), z, s * 1.7, s, s * .5, i % 3 ? '#ffd27a' : '#fff0c0', 'plain', 0, -a + Math.PI / 2);
        }
        if (k >= 4) for (let i = 0; i < 5; i++) l.box(-hw * .55 + rnd(k, i) * hw * .5, y0 + h + .17 - .02 * i, -hd * .2 + rnd(k, i + 3) * hd * .7, .5 + rnd(i) * .4, .05, .3, '#ffe6a0');
      }, { lit, lamp, dense: .8 });
    });
    // the puddle he stands in, fingers of it creeping out
    G.skirt = model(body, (b, l) => {
      roundSlab(b, 0, .06, .3, 7.4, .2, DOWN[1], 'plain', 9);
      for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, r = 7 + rnd(i, 5) * 1.6, s = 1 + rnd(i, 6) * 1.6; roundSlab(b, Math.cos(a) * r, .1 + (i % 3) * .03, Math.sin(a) * r * .84, s, .2, i % 2 ? DOWN[1] : DOWN[0], 'plain', 3); if (i % 3 === 0) l.box(Math.cos(a) * r, .24, Math.sin(a) * r * .84, s * .5, .04, s * .25, '#ffc266'); }
    }, { lit: G.lit, lamp: G.lamp, dense: .6 });

    // surface bubbles that swell and pop, and drips running down
    G.bubbles = herd(body, 14, b => { ball(b, 0, 0, 0, .5, DOWN[4]); b.box(-.16, .2, .5, .2, .2, .08, CREAM); }, G.lit);
    G.drips = herd(body, 16, b => { b.box(0, 0, 0, .3, .7, .3, DOWN[3]); b.box(0, -.4, 0, .46, .34, .46, DOWN[3]); b.box(-.08, -.32, .24, .1, .12, .04, CREAM); }, G.lit);
  }

  function buildFace() {
    const T = G.tiers;
    // eyes: onion rings. A purple skin, two white rings, a warm white and a pupil that follows you
    G.eyes = [-1, 1].map(s => {
      const eye = group(T[4], s * 2.2, 6.95, 4.72);
      const rings = model(eye, (b, l) => {
        for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; b.box(Math.cos(a) * 1.42, Math.sin(a) * 1.42, -.1, .34, .52, .42, '#a85a92', 'plain', 0, 0, a); b.box(Math.cos(a) * 1.14, Math.sin(a) * 1.14, .06, .44, .46, .5, k % 2 ? '#fff6dc' : '#f4e8c4', 'plain', 0, 0, a); }
        b.box(0, 0, -.2, 2.1, 1.3, .4, '#f0e2bc'); b.box(0, 0, -.22, 1.3, 2.1, .4, '#f0e2bc'); b.box(0, 0, -.24, 1.75, 1.75, .38, '#f0e2bc');
        for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; l.box(Math.cos(a) * .72, Math.sin(a) * .72, .06, .28, .36, .1, '#fffdf2', 'plain', 0, 0, a); }
      }, { lit: G.lit, lamp: G.lamp });
      const pupil = model(eye, (b, l) => { l.box(0, 0, .16, .72, .9, .12, INK); l.box(0, 0, .15, .94, .6, .1, INK); l.box(.18, .22, .25, .24, .24, .06, '#ffffff'); l.box(-.14, -.2, .24, .11, .11, .05, '#ffffff'); }, { lit: G.lit, lamp: G.lamp });
      return { eye, rings, pupil, s };
    });
    // brows: two bay leaves
    G.brows = [-1, 1].map(s => model(T[4], b => {
      const W = [.24, .58, .86, .96, .86, .66, .42, .18];
      W.forEach((h, i) => b.box((i - 3.5) * .45, Math.sin(i / 7 * Math.PI) * .2, 0, .47, h * 1.15, .42, i % 2 ? '#4f7426' : '#43661f', 'leaf'));
      b.box(0, .12, .23, 3.2, .12, .08, '#a8c04a'); b.box(-1.85, -.05, 0, .5, .18, .2, '#5a4a1e', 'bark');
      for (let i = -2; i <= 2; i++) b.box(i * .55 + .1, .24, .18, .06, .42, .06, '#a8bc48', 'plain', 0, 0, -.7);
    }, { lit: G.lit, lamp: G.lamp, x: s * 2.3, y: 8.75, z: 4.55 }));
    // the nose: one very good carrot
    G.nose = model(T[3], (b, l) => {
      const lens = [[1.5, 0], [1.26, .55], [1.04, 1.1], [.82, 1.62], [.6, 2.1], [.38, 2.52]];
      lens.forEach(([w, z], i) => { b.box(0, -i * .13, z, w, w * .92, .62, i % 2 ? '#ff7e1e' : CARROT, 'plain'); if (i < 5) { b.box(0, -i * .13, z + .3, w * 1.03, w * .95, .07, '#b83e08'); l.box(-w * .2, -i * .13 + w * .47, z, w * .22, .05, .4, '#ffc25a'); } });
      for (const [x, rz, h] of [[-.55, .7, 1.2], [0, 0, 1.5], [.55, -.7, 1.2]]) { b.box(x, .95, 0, .34, h, .3, '#4e8a2a', 'leaf', -.3, 0, rz); b.box(x * 1.7, .95 + h * .5 - .1, -.2, .5, .34, .3, '#6aa832', 'leaf', -.3, 0, rz); }
      l.box(-.28, .3, .35, .2, .14, .5, '#ffd27a');
    }, { lit: G.lit, lamp: G.lamp, x: 0, y: 5.5, z: 4.75 });
    G.nose.scale.setScalar(1.25);
    // the mouth: a dark hole, a top lip that stays, and a bottom lip that drops
    const mouth = G.mouth = group(T[2], 0, 3.85, 5.12);
    mouth.scale.set(1.22, 1.2, 1.05);
    G.cavity = model(mouth, (b, l) => { b.box(0, -.5, -.02, 5.2, 1, .34, '#3a0c14'); l.box(0, -.72, .18, 2.8, .4, .05, '#a8301c'); l.box(0, -.78, .21, 1.5, .25, .05, '#ff7a2a'); }, { lit: G.lit, lamp: G.lamp });
    model(mouth, b => {
      for (let i = -5; i <= 5; i++) b.box(i * .54, .2 - Math.abs(i) * Math.abs(i) * .022, .1, .58, .58, .72, i % 2 ? '#64200a' : '#742a0c', 'plain');
      for (const i of [-3, -1, 1, 3]) b.box(i * .54, -.24 - Math.abs(i) * .03, .24, .44, .52, .4, CREAM, 'bone');
    }, { lit: G.lit });
    G.jaw = model(mouth, b => {
      for (let i = -5; i <= 5; i++) b.box(i * .54, -.22 + Math.abs(i) * Math.abs(i) * .02, .14, .58, .66, .74, i % 2 ? '#64200a' : '#742a0c', 'plain');
      for (const i of [-2, 0, 2]) b.box(i * .54, .14 + Math.abs(i) * .02, .28, .4, .36, .4, CREAM, 'bone');
      for (const s of [-1, 1]) b.box(s * 2.9, .35, 0, .55, 1, .75, '#64200a');
    }, { lit: G.lit });
    G.cheeks = herd(T[2], 2, b => { ball(b, 0, 0, 0, 1.25, DOWN[3]); b.box(0, 0, 1.24, 1, .7, .1, '#ff7a2a'); b.box(-.35, .5, 1.12, .4, .22, .12, '#ffd27a'); }, G.lit);
  }

  // Gran's ladle: built lying along +z from its bowl, handle rising, with a red rag tied near the hook
  function ladleModel(parent) {
    return model(parent, (b, l) => {
      roundSlab(b, 0, -.55, 0, 1.2, .4, SILVER_D, 'metal', 5);
      ring(b, 0, -.15, 0, 1.45, 14, .72, .55, .42, SILVER, 'metal', '#bcc6da');
      ring(b, 0, .35, 0, 1.82, 16, .76, .55, .4, SILVER, 'metal', '#bcc6da');
      ring(b, 0, .72, 0, 2.02, 18, .74, .26, .48, '#eef4ff', 'metal');
      roundSlab(b, 0, -.3, 0, 1.3, .2, '#c9761f', 'plain', 5);
      l.box(-.55, -.17, .2, .5, .05, .3, '#ffd27a');
      for (let i = 0; i < 9; i++) { const u = i / 8; b.box(0, .7 + u * u * 4.2 + u * 1.1, 1.85 + u * 2.6, .62 - u * .1, .95, .6, i % 2 ? SILVER : '#e2e8f6', 'metal', .42 + u * .25); }
      b.box(0, 6.5, 4.35, .52, .46, 1.1, SILVER, 'metal'); b.box(0, 6.05, 3.85, .46, .8, .42, SILVER_D, 'metal');
      b.box(0, 5.4, 4.35, .8, .3, .8, RED, 'cloth', .6); b.box(.3, 4.9, 4.55, .2, .9, .5, RED, 'cloth', .5, 0, -.3); b.box(-.3, 4.95, 4.5, .2, .8, .45, '#f06070', 'cloth', .4, 0, .35);
      l.box(-1.7, .84, 1.05, .9, .07, .2, '#ffffff', 'plain', 0, -1);
    }, { lit: G.lit, lamp: G.lamp });
  }

  function buildLimbs() {
    G.armSegs = herd(G.root, 22, b => { ball(b, 0, 0, 0, 1, DOWN[2]); b.box(-.34, .62, .5, .42, .3, .2, '#ffd27a'); b.box(.45, -.2, .7, .42, .42, .3, CARROT); }, G.lit);
    G.hands = [-1, 1].map(s => model(G.root, b => {
      ball(b, 0, 0, 0, 1.55, DOWN[3]);
      for (let i = -1; i <= 1; i++) { b.box(i * 1.05, -.45 - Math.abs(i) * .1, 1.35, .82, .82, 1.3, DOWN[3]); b.box(i * 1.05, -.9, 2, .56, .9, .56, DOWN[2]); }
      b.box(-s * 1.7, .1, .5, .9, .8, 1.3, DOWN[3], 'plain', 0, -s * .5); b.box(-.6, .9, .9, .7, .2, .4, '#ffd27a'); b.box(.7, .4, 1.5, .5, .5, .2, PEA, 'leaf');
    }, { lit: G.lit }));
    G.ladle = ladleModel(G.root);
    G.tongue = herd(G.root, 18, b => { b.box(0, 0, 0, 1.1, .46, 1.2, '#e8526a', 'fur'); b.box(0, .25, 0, .22, .05, 1.1, '#b8304e'); b.box(-.3, .25, .2, .2, .05, .3, '#ff8aa0'); }, G.lit);
  }

  /* =====================================================================================================
     THE CAMP, THE CAULDRON AND THE TOY WORLD
     ===================================================================================================== */
  function buildSky() {
    // a dawn painted on the inside of a great ball, so there is never a hole in the sky
    const geo = new THREE.SphereGeometry(150, 24, 18), p = geo.attributes.position, col = [];
    const stops = [[-1, '#8a5a6a'], [0, '#ffb27a'], [.09, '#ffa07a'], [.2, '#e0789a'], [.38, '#9a5290'], [.7, '#5a3a7a'], [1, '#3a2860']].map(([h, c]) => [h, new THREE.Color(c)]);
    for (let i = 0; i < p.count; i++) {
      const h = p.getY(i) / 150; let k = 1; while (k < stops.length - 1 && stops[k][0] < h) k++;
      tint.copy(stops[k - 1][1]).lerp(stops[k][1], clamp((h - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]), 0, 1)); col.push(tint.r, tint.g, tint.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    G.skyMat = own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    const sky = G.sky = new THREE.Mesh(geo, G.skyMat); sky.renderOrder = -10; sky.userData.noShadow = true; G.root.add(sky);
    model(G.root, (b, l) => {                       // the sun coming up, and clouds lit from underneath
      for (const [r, c] of [[9, '#ffd9a0'], [6.5, '#fff0c8']]) { l.box(46, 8, -112 + (9 - r) * .2, r * 2, r, 1, c); l.box(46, 8, -112 + (9 - r) * .2 + .02, r, r * 2, 1, c); l.box(46, 8, -112 + (9 - r) * .2 + .04, r * 1.55, r * 1.55, 1, c); }
      for (let k = 0; k < 11; k++) { const x = -95 + k * 19 + rnd(k) * 9, y = 20 + rnd(k, 1) * 24, z = -105 + rnd(k, 2) * 12, w = 8 + rnd(k, 3) * 10; l.box(x, y, z, w, 2.2, 1.4, '#e8809a'); l.box(x + w * .1, y + 1.8, z - .2, w * .6, 2, 1.3, '#b8689a'); l.box(x, y - 1.3, z + .2, w * .8, .7, 1.2, '#ffc090'); }
    }, { lamp: G.skyGlow, lit: G.skyGlow, dense: .1 });
  }

  function buildGround() {
    const g = G.ground = group(G.root);
    const floor = model(g, b => {
      // the trodden clearing: little tiles of earth, then grass to the horizon
      for (let i = -9; i < 9; i++) for (let j = -9; j < 9; j++) {
        const x = i * 2 + 1, z = j * 2 + 1, d = hyp(x, z - CZ + 1), dirt = d < 13.2 + rnd(i, j) * 1.6;
        const c = dirt ? ['#8c6660', '#946c64', '#836058', '#9a736a'][(rnd(i + 30, j) * 4) | 0] : ['#557046', '#5e7a4a', '#4d6842'][(rnd(i, j + 30) * 3) | 0];
        b.box(x, -.19, z + 1, 2.004, .42, 2.004, c, dirt ? 'sand' : 'leaf');
      }
      for (let i = -9; i < 9; i++) for (let j = -9; j < 9; j++) {
        if (i >= -2 && i <= 1 && j >= -2 && j <= 1) continue;
        b.box(i * 9 + 4.5, -.22, j * 9 + 4.5 + 1, 9.004, .42, 9.004, ['#557046', '#5e7a4a', '#4d6842', '#5a7446'][(rnd(i + 50, j + 50) * 4) | 0], 'leaf');
      }
      // pebbles, tufts and dawn flowers
      for (let k = 0; k < 90; k++) { const a = rnd(k, 11) * TAU, r = 2 + rnd(k, 12) * 11.5, s = .12 + rnd(k, 13) * .2; b.box(Math.sin(a) * r, .03 + s * .15, CZ + Math.cos(a) * r, s * 1.4, s * .4, s, '#8a6a5a', 'stone', 0, a * 3); }
      for (let k = 0; k < 110; k++) { const a = rnd(k, 14) * TAU, r = 13.8 + rnd(k, 15) * 8, x = Math.sin(a) * r, z = CZ + Math.cos(a) * r; for (let q = -1; q <= 1; q++) b.box(x + q * .18, .24 - Math.abs(q) * .07, z, .12, .48 - Math.abs(q) * .14, .12, '#8aa83e', 'leaf', 0, a, q * -.3); if (k % 4 === 0) b.box(x, .52, z, .24, .16, .24, ['#ffd9e8', '#ffe27a', '#ff9a8a'][k % 3], 'plain', 0, .7); }
      // stones ringing the ground you fight on
      for (let k = 0; k < 64; k++) { const a = k / 64 * TAU, s = .55 + rnd(k, 16) * .5; b.box(Math.sin(a) * 14.15, .12, CZ + Math.cos(a) * 14.15, s * 1.3, .34 + rnd(k, 17) * .22, s, k % 2 ? '#9a8a86' : '#857674', 'stone', 0, a); }
    }, { dense: .8 });
    floor.children[0].receiveShadow = true;

    // far hills, and the one with a bite out of it
    model(G.root, b => {
      for (let i = -15; i <= 15; i++) {
        const x = i * 7.2, z = -74 - rnd(i, 3) * 6 + Math.abs(i) * 1.7, bite = i >= -7 && i <= -1;
        if (bite) continue;
        const h = 5 + rnd(i, 4) * 9 + (Math.abs(i) > 9 ? 4 : 0);
        for (let s = 0; s < 4; s++) b.box(x, h * (s + .5) / 4 - 1, z - s * .5, 9.5 - s * 2, h / 4 + .02, 6 - s, ['#5a4068', '#6a4a72', '#7c587e', '#926a88'][s], 'leaf');
      }
      // the bitten hill: columns of blocks with a great round mouthful missing from the top
      const bx = -29, H = 25;
      for (let c = -10; c <= 10; c++) for (let r = 0; r < 14; r++) {
        const x = bx + c * 2.2, y = r * 1.9, top = H * (1 - (c / 11.5) ** 2);
        if (y > top) continue;
        const bite = hyp(x - (bx + 6), y - H + 1) - 9.5 - Math.sin(Math.atan2(y - H, x - bx - 6) * 9) * .9;
        if (bite < 0) continue;
        const edge = bite < 2;
        b.box(x, y, -66 + (rnd(c, r) - .5), 2.25, 1.95, 5, edge ? (r % 2 ? '#f0b488' : '#e89a7a') : y > top - 2 ? '#8a9a58' : ['#6a4a70', '#735274', '#604268'][(r + c + 30) % 3], edge ? 'sand' : 'leaf');
      }
    }, { dense: .15 });
    // pines all round, beyond the camp
    G.pines = herd(G.root, 40, b => {
      b.box(0, .5, 0, .5, 1.2, .5, WOOD_D, 'bark');
      for (let s = 0; s < 4; s++) { const w = 2.6 - s * .56; b.box(0, 1.3 + s * .82, 0, w, .7, w * .72, s % 2 ? '#3e6840' : '#35583a', 'leaf'); b.box(0, 1.34 + s * .82, 0, w * .72, .66, w, s % 2 ? '#3e6840' : '#35583a', 'leaf'); }
      b.box(.3, 4.7, .2, .3, .2, .3, '#c89a5a', 'leaf');
    }, M.world);
    for (let k = 0; k < 40; k++) {
      const a = (k + rnd(k) * .6) / 40 * TAU, r = 23 + rnd(k, 1) * 15, s = .9 + rnd(k, 2) * .9, x = Math.sin(a) * r, z = CZ + Math.cos(a) * r;
      const hide = (z > 16 && Math.abs(x) < 17) || (z < -10 && Math.abs(x) < 17);      // never in front of him or the camera
      place(G.pines, k, x, hide ? -20 : 0, z, s);
    }
  }

  // camp things stand just outside the ring; in the boil they all go down his throat
  function buildCamp() {
    const camp = G.camp = [];
    const add = (name, x, z, build, turn = 0) => { const g = model(G.root, build, { x, z, lit: M.world, lamp: M.worldGlow, cast: true }); g.rotation.y = turn; camp.push({ name, g, x, z, turn, delay: rnd(camp.length, 71) * .45 }); return g; };
    const tent = (cloth, patch) => (b, l) => {
      for (let s = 0; s < 6; s++) { const w = 4.6 - s * .78; b.box(0, .25 + s * .46, 0, w, .48, 4.2 - s * .08, s % 2 ? cloth : '#e8d8b0', 'cloth'); }
      b.box(0, 3.05, 0, .26, .7, .26, WOOD, 'wood'); l.box(.34, 3.3, 0, .55, .34, .06, RED);
      l.box(0, .75, 2.12, 1.3, 1.45, .1, '#3a2030'); b.box(-.72, .8, 2.2, .3, 1.6, .12, cloth, 'cloth', 0, 0, -.22); b.box(.72, .8, 2.2, .3, 1.6, .12, cloth, 'cloth', 0, 0, .22);
      b.box(1.25, 1.2, 2.14, .7, .6, .08, patch, 'cloth', 0, 0, .25); for (const x of [-2.55, 2.55]) b.box(x, .25, 1.6, .16, .5, .16, WOOD_D, 'wood', 0, 0, x * .12);
    };
    add('tentA', -17.6, -1, tent('#b0485a', '#3a78a8'), .9);
    add('tentB', -16, 10, tent('#3f7a8a', '#c8803a'), 1.9);
    add('door', 16.6, -6.5, (b, l) => {                 // Gran's door, standing open, her bowl on the step
      b.box(0, .15, .5, 4.2, .34, 2.4, '#9a8a86', 'stone');
      for (const x of [-1.55, 1.55]) b.box(x, 2.55, 0, .55, 4.6, .6, WOOD, 'wood');
      b.box(0, 5, 0, 3.9, .55, .8, WOOD_D, 'wood'); b.box(0, 5.5, 0, 2.6, .5, .7, '#b0485a', 'roof'); b.box(0, 5.9, 0, 1.2, .4, .6, '#b0485a', 'roof');
      l.box(0, 2.55, -.18, 2.55, 4.4, .08, '#ffd890'); l.box(0, 1.9, -.12, 1.6, 3, .05, '#fff0c0');
      b.box(2.05, 2.5, 1.05, .22, 4.3, 2.1, '#a85a32', 'wood', 0, .32); l.box(1.86, 2.4, 1.7, .14, .28, .14, GOLD);
      b.box(-.2, .55, 1.2, 1.1, .4, 1.1, '#e8e0d0'); b.box(-.2, .8, 1.2, 1.4, .24, 1.4, '#f4ece0'); l.box(-.2, .94, 1.2, 1.1, .05, 1.1, '#ffb02e'); b.box(-.2, .72, 1.91, 1.1, .12, .06, '#3558b8');
    }, -.55);
    add('fire', 17, 4.5, (b, l) => {
      ring(b, 0, .3, 0, 1.75, 11, .9, .6, .7, '#9a8a86', 'stone', '#7e706e');
      for (const a of [0, 1.05, 2.1]) b.box(0, .34, 0, 2.6, .34, .4, WOOD_D, 'bark', 0, a);
      roundSlab(l, 0, .2, 0, 1.1, .16, '#ff5a1f', 'plain', 5);
      for (const s of [-1, 1]) { b.box(s * 2.1, 1.3, 0, .24, 2.6, .24, IRON, 'metal', 0, 0, s * .12); } b.box(0, 2.6, 0, 4.4, .2, .2, IRON_L, 'metal');
    });
    add('bench', 15.6, 12, b => { b.box(0, .6, 0, 4.2, .9, 1, WOOD, 'bark'); for (const x of [-1.6, 1.6]) b.box(x, .15, 0, .5, .3, .8, WOOD_D, 'wood'); b.box(-1.3, 1.25, 0, .6, .45, .6, '#c8a070'); b.box(.9, 1.2, .1, .5, .34, .5, '#e0d8c8'); }, -.8);
    add('crate', -16.5, -9, b => { b.box(0, .8, 0, 1.8, 1.6, 1.8, '#a86a3a', 'wood'); b.box(.2, 2.1, -.1, 1.2, 1, 1.2, '#b87a44', 'wood', 0, .5); for (const y of [.15, 1.45]) b.box(0, y, 0, 1.9, .16, 1.9, IRON_L, 'metal'); ball(b, 1.6, .55, .6, .55, CARROT); b.box(1.6, 1.2, .6, .24, .6, .24, LEAF, 'leaf'); }, .4);
    // flames, over the camp fire and later under the cauldron
    G.flames = herd(G.root, 20, b => { b.box(0, .35, 0, .7, .7, .7, '#ff5a1f', 'plain', 0, .785); b.box(0, .85, 0, .46, .6, .46, '#ffa02e', 'plain', 0, .2); b.box(0, 1.25, 0, .22, .44, .22, '#ffe27a', 'plain', 0, .9); }, M.glow);
    // the tipped pot he got out of
    const pot = G.pot = group(G.root, POTX, 0, POTZ);
    G.potBody = model(pot, (b, l) => {
      roundSlab(b, 0, -2.35, 0, 1.8, .5, IRON_D, 'metal', 6);
      ring(b, 0, -1.6, 0, 2.3, 16, 1.02, 1.1, .5, IRON, 'metal', IRON_D);
      ring(b, 0, -.5, 0, 2.75, 18, 1.04, 1.15, .5, IRON, 'metal', IRON_L);
      ring(b, 0, .6, 0, 2.8, 18, 1.06, 1.15, .5, IRON, 'metal', IRON_D);
      ring(b, 0, 1.6, 0, 2.55, 18, .98, .95, .5, IRON, 'metal', IRON_D);
      ring(b, 0, 2.25, 0, 2.75, 20, .94, .45, .7, IRON_L, 'metal');
      for (const s of [-1, 1]) { b.box(s * 3.35, .9, 0, .5, .4, 1.6, IRON_L, 'metal'); for (const z of [-.65, .65]) b.box(s * 3.05, .9, z, .7, .4, .34, IRON_L, 'metal'); }
      roundSlab(l, 0, -1.9, 0, 1.9, .3, '#c9761f', 'plain', 6);
      l.box(.9, -1.72, .5, .6, .08, .6, CARROT); l.box(-.8, -1.72, -.6, .4, .08, .4, PEA);
    }, { lit: M.world, lamp: M.worldGlow, cast: true });
    G.potBody.position.y = 2.2; G.potBody.rotation.set(.35, 0, -1.02);
    // the puddle that runs back into it
    G.trickle = herd(G.root, 44, b => { ball(b, 0, 0, 0, .55, DOWN[3]); ball(b, .5, -.1, .25, .32, DOWN[2]); b.box(-.2, .56, .1, .34, .1, .24, '#ffe08a'); });
  }

  const goblinModel = (parent, coat, gran) => model(parent, (b, l) => {
    for (const s of [-1, 1]) { b.box(s * .17, .24, 0, .2, .48, .24, '#5a4030'); b.box(s * .42, .82, 0, .16, .48, .18, '#5fd45a'); b.box(s * .5, 1.45, 0, .42, .16, .1, '#5fd45a', 'plain', 0, 0, s * .35); l.box(s * .14, 1.42, .26, .12, .12, .03, INK); }
    b.box(0, .78, 0, .62, .66, .42, coat, 'cloth'); b.box(0, 1.38, 0, .62, .56, .5, '#6ae064'); b.box(0, 1.24, .3, .16, .16, .14, '#4aba48');
    if (gran) { b.box(0, 1.74, -.02, .66, .2, .54, '#e8e4f0', 'fur'); ball(b, 0, 1.95, -.16, .18, '#e8e4f0'); b.box(0, 1.02, .02, .74, .24, .5, '#8a3a8a', 'cloth'); b.box(0, .5, .02, .72, .2, .5, coat, 'cloth'); for (const s of [-1, 1]) l.box(s * .14, 1.42, .28, .22, .2, .01, '#fff4c8'); for (const s of [-1, 1]) l.box(s * .14, 1.42, .3, .08, .08, .01, INK); }
    else { b.box(0, 1.72, 0, .48, .16, .44, '#7a4a2a', 'fur'); b.box(.18, 1.9, 0, .14, .24, .14, '#7a4a2a', 'fur'); b.box(.36, .95, .26, .1, .7, .1, WOOD, 'wood'); b.box(.36, 1.33, .26, .2, .2, .1, WOOD, 'wood'); }
  });

  /* ---------- Gran's cauldron: an iron wall that curls up out of the ground ---------- */
  const POT = { z: -4, a: 16.2, b: 23, n: 40 };
  const rimAt = k => { const a = k / POT.n * TAU, x = Math.sin(a) * POT.a, z = POT.z + Math.cos(a) * POT.b, nx = Math.sin(a) / POT.a, nz = Math.cos(a) / POT.b, l = hyp(nx, nz); return { x, z, turn: Math.atan2(nx / l, nz / l), south: clamp((z + 4) / 16, 0, 1), wide: (hyp(POT.a * Math.cos(a), POT.b * Math.sin(a)) * TAU / POT.n + .3) / 3.14 }; };
  function buildCauldron() {
    G.wall = herd(G.root, POT.n, b => {             // local +z points outward, the foot of the wall at the origin
      b.box(0, 1.4, 0, 3.2, 3.6, .9, IRON, 'metal'); b.box(0, 4.1, -.18, 3.16, 1.9, .9, IRON_D, 'metal', -.2); b.box(0, 5.3, -.6, 3.1, .9, .9, IRON_D, 'metal', -.5);
      b.box(0, 5.95, -.95, 3.3, .6, 1.4, IRON_L, 'metal'); b.box(0, 6.3, -1.45, 3.34, .22, .4, '#8a82a8', 'metal');
      for (const x of [-1.25, 0, 1.25]) { b.box(x, 3.25, -.52, .34, .34, .2, '#8a82a8', 'metal'); b.box(x, .9, -.52, .34, .34, .2, IRON_L, 'metal'); }
      b.box(-1.5, 2.5, -.48, .2, 5, .1, IRON_D, 'metal'); b.box(0, 1.9, -.47, 3.14, .18, .08, '#c9761f'); b.box(.6, 1.55, -.47, .5, .7, .08, '#c9761f'); b.box(-.8, 1.7, -.47, .3, .4, .08, '#e89a2a');
    }, M.world, .7);
    // rolling stew: one sheet whose points heave; unlit so it glows
    const RINGS = 14, SEG = 48, pos = new Float32Array((RINGS + 1) * SEG * 3), col = new Float32Array(pos.length), idx = [];
    for (let r = 0; r < RINGS; r++) for (let s = 0; s < SEG; s++) { const a = r * SEG + s, b = r * SEG + (s + 1) % SEG, c = a + SEG, d = b + SEG; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
    const mat = own(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const stew = new THREE.Mesh(geo, mat); stew.frustumCulled = false; stew.userData.noShadow = true; G.root.add(stew);
    G.stew = { mesh: stew, pos, col, RINGS, SEG, dark: new THREE.Color('#70240f'), mid: new THREE.Color('#a23c12'), hot: new THREE.Color('#d8641a') };
    G.floaters = herd(G.root, 30, b => { ball(b, 0, 0, 0, .34, '#ffffff'); }, M.glow);
    // the bubble pads: domes of pale foam with a bright rim
    G.pads = herd(G.root, 9, b => {
      roundSlab(b, 0, -.5, 0, PAD_R * .86, .5, '#e8a84a', 'plain', 7);
      roundSlab(b, 0, -.14, 0, PAD_R, .24, '#ffd888', 'plain', 9);
      roundSlab(b, 0, .02, 0, PAD_R * .72, .1, '#ffeab0', 'plain', 7);
      roundSlab(b, -.25, .08, -.25, PAD_R * .36, .06, '#fff6d8', 'plain', 5);
      for (const [x, z, s] of [[1.1, .6, .24], [-.9, 1, .18], [.5, -1.2, .2], [-1.3, -.3, .14]]) b.box(x, .1, z, s, .12, s, '#ffffff');
    });
    G.padRims = herd(G.root, 10, b => { ring(b, 0, 0, 0, PAD_R - .06, 22, .66, .16, .24, '#ffffff'); }, M.glow);
    // the pot lid the mill rides on
    G.lid = model(G.root, (b, l) => {
      roundSlab(b, 0, -.36, 0, LID_R - .15, .34, IRON, 'metal', 11);
      roundSlab(b, 0, -.14, 0, LID_R - .7, .16, IRON_L, 'metal', 9);
      ring(b, 0, -.14, 0, LID_R - .12, 30, .76, .26, .36, '#8a82a8', 'metal', '#9a92b8');
      ring(l, 0, .02, 0, LID_R - .5, 24, .4, .04, .1, '#7cffb0');
    }, { lit: M.world, lamp: M.worldGlow });
  }

  /* ---------- the toy camp of the last phase ---------- */
  function buildToys() {
    const toys = G.toys = group(G.root); toys.visible = false;
    const copy = (name, x, z, turn, s = .26) => { const src = G.camp.find(c => c.name === name); const g = src.g.clone(); g.position.set(x, 0, z); g.rotation.y = turn; g.scale.setScalar(s); g.visible = true; toys.add(g); return g; };
    G.toyCopies = [copy('tentA', -8.6, 6.5, 1.2, .3), copy('tentB', -7, -5.5, .6, .3), copy('tentA', 9, -4.5, -.9, .26), copy('tentB', 3.5, 11.6, 3.4, .24), copy('door', 9.8, 3.2, -1.3, .32), copy('fire', -3.2, 8.2, 0, .36), copy('bench', -1.6, 7, 2.2, .24), copy('crate', 7, -7.5, .4, .3)];
    const toyPot = G.potBody.clone(); toyPot.position.set(-9.8, .7, -1); toyPot.scale.setScalar(.3); toys.add(toyPot);
    // tiny trees, a painted stream and a bitten hill you could step over
    G.toyTrees = herd(toys, 46, b => { b.box(0, .12, 0, .14, .24, .14, WOOD_D); for (let s = 0; s < 3; s++) { const w = .66 - s * .18; b.box(0, .34 + s * .22, 0, w, .2, w, s % 2 ? '#4a7a48' : '#3e6840', 'leaf'); } }, M.world);
    for (let k = 0; k < 46; k++) { const a = k / 46 * TAU + rnd(k, 5) * .1, r = 10.6 + rnd(k, 6) * 2.4; place(G.toyTrees, k, Math.sin(a) * r, 0, CZ + Math.cos(a) * r, .8 + rnd(k, 7) * .7); }
    model(toys, (b, l) => {
      for (let i = 0; i < 46; i++) { const u = i / 45, x = -13 + u * 26, z = -2.5 + Math.sin(u * 7) * 2.4; if (hyp(x, z - CZ) < 13) { const turn = -Math.atan(Math.cos(u * 7) * .65); b.box(x, .03 + (i % 2) * .004, z, .8, .02, 1.25, '#b0906a', 'sand', 0, turn); b.box(x, .05 + (i % 2) * .004, z, .8, .02, .8, i % 3 ? '#35708a' : '#4a8aa0', 'plain', 0, turn); if (i % 5 === 0) l.box(x, .08, z + .1, .3, .02, .08, '#c8f0ff', 'plain', 0, turn); } }
      for (let c = -5; c <= 5; c++) for (let r = 0; r < 5; r++) { const x = c * .42, y = r * .36 + .16; if (y > 2 * (1 - (c / 6) ** 2) || hyp(x - .7, y - 1.9) < .85) continue; b.box(-6 + x, y, -8.6, .44, .37, .8, hyp(x - .7, y - 1.9) < 1.15 ? '#f0b488' : '#7a5a80', 'leaf'); }
      for (let i = 0; i < 40; i++) { const a = rnd(i, 8) * TAU, r = 3 + rnd(i, 9) * 9; b.box(Math.sin(a) * r, .06, CZ + Math.cos(a) * r, .12, .12, .12, ['#ffd9e8', '#ffe27a', '#8aa83e'][i % 3]); }
    });
    // Gran's toy table: mind it
    const table = G.table = group(toys, TABLE[0], 0, TABLE[1]);
    model(table, (b, l) => {
      for (const x of [-.55, .55]) for (const z of [-.4, .4]) b.box(x, .28, z, .14, .56, .14, WOOD_D, 'wood');
      b.box(0, .6, 0, 1.5, .14, 1.1, '#c8864a', 'wood'); b.box(0, .69, 0, 1.0, .05, 1.14, '#f4ecd8', 'cloth');
      for (const x of [-.42, .1, .5]) { b.box(x, .78, x * .3, .24, .14, .24, '#e8e0d0'); l.box(x, .86, x * .3, .17, .02, .17, '#ffb02e'); }
      ring(l, 0, .05, 0, 1.25, 20, .26, .05, .1, '#ff5d5d');
    }, { lit: M.world, lamp: M.worldGlow });
    // scoops of him: walk into one and grow
    G.scoops = herd(G.root, 4, b => {
      ball(b, 0, .85, 0, .85, DOWN[3]); roundSlab(b, 0, .12, 0, 1.15, .24, DOWN[1], 'plain', 5); b.box(.3, 1.6, .1, .5, .3, .5, CARROT); b.box(-.4, 1.45, -.2, .34, .34, .34, PEA);
      for (const s of [-1, 1]) { b.box(s * .3, 1.02, .8, .28, .28, .1, CREAM); b.box(s * .3, 1.0, .87, .12, .14, .06, INK); }
      b.box(-.3, 1.3, .68, .34, .12, .12, '#ffd27a');
    });
    G.scoopRings = herd(G.root, 4, b => { ring(b, 0, 0, 0, 1.35, 18, .4, .06, .18, '#7cffb0'); b.box(0, 3.2, 0, .3, .9, .3, '#7cffb0'); b.box(0, 2.6, 0, .9, .26, .26, '#7cffb0'); b.box(0, 2.35, 0, .5, .26, .26, '#7cffb0'); }, M.glow);
  }

  function buildMill() {
    const mill = G.mill = group(G.root);
    model(mill, (b, l) => {
      roundSlab(b, 0, .25, 0, 1.25, .5, WOOD_D, 'wood', 7);
      for (const [y, r, c] of [[.85, 1.02, WOOD], [1.45, .84, '#9a5630'], [2.0, .72, WOOD], [2.55, .86, '#9a5630']]) roundSlab(b, 0, y, 0, r, .6, c, 'wood', 7);
      ring(b, 0, .55, 0, 1.12, 16, .46, .16, .2, '#e8b45a', 'metal'); ring(b, 0, 2.86, 0, .9, 14, .42, .2, .22, '#e8b45a', 'metal');
      roundSlab(b, 0, 3.2, 0, .74, .44, '#c89048', 'metal', 5); roundSlab(b, 0, 3.56, 0, .5, .34, '#e8b45a', 'metal', 5);
      b.box(0, 1.7, .86, .8, .8, .1, '#e8d8b0', 'cloth'); l.box(0, 1.7, .93, .44, .12, .04, INK); l.box(0, 1.86, .93, .12, .32, .04, INK); l.box(-.16, 1.5, .93, .1, .1, .04, INK); l.box(.16, 1.5, .93, .1, .1, .04, INK);
      for (let k = 0; k < 14; k++) { const a = rnd(k, 21) * TAU, r = 1.35 + rnd(k, 22) * .5; b.box(Math.sin(a) * r, .07, Math.cos(a) * r, .12, .12, .12, '#3a2a24', 'stone'); }
    }, { lit: M.world, lamp: M.worldGlow, cast: true });
    G.crank = model(mill, (b, l) => {
      b.box(0, 0, 0, .4, .5, .4, IRON_L, 'metal'); b.box(0, .18, 1.2, .26, .2, 2.4, SILVER, 'metal'); b.box(0, -.12, 2.35, .26, .62, .26, SILVER_D, 'metal');
      ball(b, 0, -.5, 2.35, .34, RED); l.box(-.1, -.34, 2.66, .14, .14, .04, '#ffd0d8');
    }, { lit: M.world, lamp: M.worldGlow, y: 3.95 });
    // how full the mill is: thirty lights round the walking ring
    G.gauge = herd(G.root, 30, b => { b.box(0, 0, 0, .56, .12, .3, '#ffffff'); }, M.glow);
    G.arrows = herd(G.root, 6, b => { for (const s of [-1, 1]) b.box(0, 0, s * .2, .2, .06, .56, '#ffffff', 'plain', 0, s * .85); }, M.glow);
    const lane = new THREE.Mesh(G.geo.lane, soft('#ffd23d', .2, false)); lane.rotation.x = -Math.PI / 2; lane.userData.noShadow = true; G.root.add(lane); G.millRing = lane;
    G.puffs = herd(G.root, 24, b => { b.box(0, 0, 0, .7, .7, .7, '#6a5a54', 'fur'); b.box(.25, .2, .2, .36, .36, .36, '#3a2a24'); b.box(-.25, -.1, .25, .3, .3, .3, '#c8b8a8'); });
  }

  /* ---------- marks, telegraphs and the other loose props ---------- */
  function buildFx() {
    const flat = (geo, mat, parent = G.root) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.userData.noShadow = true; m.visible = false; parent.add(m); return m; };
    // the golden marker over whatever can be hit
    const mark = G.mark = group(G.root);
    G.markArrow = model(mark, (b, l) => {
      for (const [y, w, h] of [[1.55, .7, 1.2], [.75, 2.1, .42], [.33, 1.5, .42], [-.09, .9, .42], [-.5, .34, .4]]) { l.box(0, y, 0, w, h, .5, '#ffe14d'); l.box(0, y - .06, -.06, w + .26, h + .06, .4, '#7a3a00'); }
      l.box(-.16, 1.6, .28, .2, .9, .06, '#ffffff');
    });
    G.markRing = flat(G.geo.hoop, soft('#ffe14d', .95, true), mark); G.markFill = flat(G.geo.disc, soft('#ffc83d', .24, true), mark);
    G.markRing.visible = G.markFill.visible = true; G.markRing.position.y = .5; G.markFill.position.y = .46; mark.visible = false;
    // lane and circle telegraphs for the dangers this module judges itself
    const strip = () => { const m = new THREE.Mesh(G.geo.box, soft('#ff3b4f', .3, false)); m.userData.noShadow = true; m.visible = false; G.root.add(m); return m; };
    G.lanes = Array.from({ length: 4 }, () => ({ back: strip(), fill: strip(), edgeL: strip(), edgeR: strip() }));
    G.circles = Array.from({ length: 2 }, () => ({ back: flat(G.geo.edge, soft('#ff3b4f', .95, false)), fill: flat(G.geo.disc, soft('#ff3b4f', .4, false)) }));
    G.land = herd(G.root, 1, b => { ring(b, 0, 0, 0, .95, 16, .36, .08, .18, '#ffffff'); b.box(0, 0, 0, .24, .08, .24, '#ffffff'); }, M.glow);
    G.surf = herd(G.root, 40, b => { b.box(0, .5, 0, 1.6, 1, .9, '#ffb04a'); b.box(0, 1.1, .2, 1.3, .5, .7, '#fff0c0'); b.box(.3, 1.45, .3, .6, .4, .4, '#ffffff'); }, M.glow);
    G.rivets = herd(G.root, 2, b => { ball(b, 0, 0, 0, .8, '#ffffff'); ring(b, 0, 0, 0, 1.15, 12, .5, .3, .24, '#ffffff'); }, M.glow);
    G.jets = herd(G.root, 36, b => { ball(b, 0, 0, 0, .55, '#f4f0ff'); }, M.glow);
    G.slicks = herd(G.root, 24, b => { roundSlab(b, 0, 0, 0, 1.3, .08, '#7a3408', 'plain', 7); roundSlab(b, .1, .05, .1, .8, .06, '#c9761f', 'plain', 5); b.box(-.4, .11, -.3, .4, .04, .2, '#ffd27a'); }, M.glow);
    // bowls for the goodbye, a little one of him, and the two who come to fetch the ladle
    G.bowls = herd(G.root, 15, b => { roundSlab(b, 0, .12, 0, .48, .24, '#b8a890', 'plain', 5); ring(b, 0, .42, 0, .68, 14, .34, .42, .2, '#f4ece0'); ring(b, 0, .66, 0, .78, 16, .32, .12, .14, '#3558b8'); roundSlab(b, 0, .4, 0, .62, .1, '#e89a2a', 'plain', 5); b.box(.2, .48, .1, .22, .1, .22, CARROT); b.box(-.22, .48, -.14, .16, .1, .16, PEA); });
    const tiny = G.tiny = group(G.root);
    model(tiny, (b, l) => {
      ball(b, 0, .62, 0, .62, DOWN[3]); ball(b, 0, 1.02, 0, .4, DOWN[4]); roundSlab(b, 0, .1, 0, .85, .2, DOWN[2], 'plain', 5);
      for (const s of [-1, 1]) { ring(l, s * .24, 1.05, .46, .01, 1, .26, .26, .06, CREAM); l.box(s * .24, 1.05, .5, .1, .12, .04, INK); b.box(s * .24, 1.3, .48, .3, .08, .08, LEAF, 'leaf', 0, 0, s * -.3); }
      b.box(0, .86, .66, .2, .18, .4, CARROT); b.box(0, 1.5, 0, .4, .2, .4, SILVER, 'metal'); b.box(.1, 1.72, -.1, .1, .36, .1, SILVER, 'metal', -.3);
    });
    tiny.visible = false;
    G.nib = group(G.root, 13.6, 0, 8.6); goblinModel(G.nib, '#7a5a2a', false); G.nib.rotation.y = -1.9;
    G.gran = group(G.root, 15.6, 0, -3.4); goblinModel(G.gran, '#b0485a', true); G.gran.rotation.y = -1.5; G.gran.scale.setScalar(1.15);
  }

  /* =====================================================================================================
     WHAT HE DOES: every mark is a pure function of the shared numbers
     ===================================================================================================== */
  const KEYS = [null, 'slam', 'fan', 'wave', 'tongue', 'spit', 'pop', 'jets', 'slosh'], ID = Object.fromEntries(KEYS.map((k, i) => [k, i]));
  const DECKS = [null,
    ['slam', 'fan', 'wave', 'tongue', 'fan', 'slam', 'spit', 'wave', 'tongue'],
    ['pop', 'slam', 'jets', 'fan', 'pop', 'wave', 'jets', 'slam'],
    ['slam', 'tongue', 'slosh', 'wave', 'fan', 'slam', 'slosh', 'tongue']
  ];
  const keyOf = () => KEYS[S.move % 10] ?? null, slow = () => S.move > 10, paceNow = () => slow() ? .4 : 1;
  const PACE = [1, 1, 1.1, 1.2], REST = [0, .6, .45, .3];
  function warnTime(key, phase = S.phase) {
    const M_ = [1.2, 1.05, .95][phase - 1] ?? 1.2;
    if (key === 'slosh') return 1.7;
    if (key === 'spit') return [1, .9, .8][phase - 1] ?? 1;
    if (key === 'wave' && phase !== 2) return Math.max(M_, 1.3);
    if (key === 'fan' && phase === 3) return 1.2;
    if (key === 'pop' && (S.ax === 9 || S.bx === 9)) return 1.2;
    return M_;
  }
  const origin = () => S.phase === 3 ? [S.gx, S.gz] : MOUTH;
  const D_M = 18, D_B = 32, D_L = 12;
  const lidAt = pt => [Math.sin(pt * .14) * 3.5, CZ + Math.cos(pt * .14) * 3.5];
  const padAt = (i, pt) => i === 9 ? lidAt(pt) : PADS[i];
  const laneTo = (ox, oz, tx, tz, width, extra, min, max) => { const dir = Math.atan2(tx - ox, tz - oz), len = clamp(hyp(tx - ox, tz - oz) + extra, min, max); return { shape: 'lane', x: r1(ox), z: r1(oz), dir: r2(dir), len: r1(len), width }; };
  function marks() {
    const key = keyOf(); if (!key) return [];
    const T = warnTime(key), [ox, oz] = origin(), two = S.bx !== 99, out = [];
    const put = m => out.push({ t: T, dmg: D_M, h: 99, ...m });
    if (key === 'slam') { put(laneTo(ox, oz, S.ax, S.az, 3, 3, 14, 25)); if (two) put(laneTo(ox, oz, S.bx, S.bz, 3, 3, 14, 25)); }
    if (key === 'tongue') { put({ ...laneTo(ox, oz, S.ax, S.az, 2.4, 2.5, 8, 25), drag: true }); if (two) put({ ...laneTo(ox, oz, S.bx, S.bz, 2.4, 2.5, 8, 25), drag: true }); }
    if (key === 'fan') {
      const d = Math.atan2(S.ax - ox, S.az - oz);
      for (const s of [-.436, 0, .436]) put({ shape: 'lane', x: r1(ox), z: r1(oz), dir: r2(d + s), len: 25, width: 2.6, splat: true });
      if (two && Math.abs(wrap(Math.atan2(S.bx - ox, S.bz - oz) - d)) > .7) put({ shape: 'lane', x: r1(ox), z: r1(oz), dir: r2(Math.atan2(S.bx - ox, S.bz - oz)), len: 25, width: 2.6, splat: true });
    }
    if (key === 'slosh') { put({ ...laneTo(ox, oz, S.ax, S.az, 7, 30, 27, 27), dmg: D_B }); }
    if (key === 'wave') {
      if (S.phase === 2) put({ shape: 'surf', x: 0, z: -14, h: 1.3 });
      else { const [cx, cz] = S.phase === 3 ? [ox, oz] : [0, CZ]; put({ shape: 'ring', x: r1(cx), z: r1(cz), r: 11.5, inner: 5 }); }
    }
    if (key === 'pop') { for (const i of [S.ax, S.bx]) if (i >= 0 && i <= 9) { const [x, z] = padAt(i | 0, S.pt + (T - S.t) / paceNow()); put({ shape: 'circle', x, z, r: i === 9 ? LID_R : PAD_R, pad: i | 0 }); } }
    if (key === 'jets') for (const [a, d] of [[S.ax, S.az], [S.bx, S.bz]]) put({ shape: 'lane', x: r1(Math.sin(a) * 13.4), z: r1(CZ + Math.cos(a) * 13.4), dir: d, len: 27, width: 2.6, h: 2.5, jet: a });
    return out;
  }
  function covers(m, x, z, pad = .35) {
    if (m.shape === 'circle') return hyp(x - m.x, z - m.z) < m.r + .15;
    if (m.shape === 'ring') { const d = hyp(x - m.x, z - m.z); return d < m.r + .3 && d > m.inner; }
    if (m.shape === 'surf') return true;
    const dx = x - m.x, dz = z - m.z, u = dx * Math.sin(m.dir) + dz * Math.cos(m.dir), v = dx * Math.cos(m.dir) - dz * Math.sin(m.dir);
    return u > -.3 && u < m.len && Math.abs(v) < m.width / 2 + pad;
  }
  const surfTime = (m, x, z) => m.t + Math.max(0, hyp(x - m.x, z - m.z) - 4) / 10;

  /* ---------- the boil: where there is something to land on ---------- */
  const SETS = (() => { const list = []; for (let a = 0; a < 9; a++) for (let b = a + 2; b < 9; b++) for (let c = b + 2; c < 9; c++) if (!(a === 0 && c === 8)) list.push(511 & ~(1 << a | 1 << b | 1 << c)); return list; })();
  const padSeed = () => Math.floor(S.padMask / 1024), popped = () => S.padMask % 1024;
  const padClock = pt => Math.max(0, pt - TR);
  const setAt = c => SETS[Math.floor(rnd(padSeed() + 5, c) * SETS.length)];
  function padsNow(pt) {                            // which pads hold you, which are about to go, which are coming
    const ct = padClock(pt), c = Math.floor(ct / CYC), u = ct - c * CYC, now = setAt(c), next = setAt(c + 1), warn = u > CYC - FLASH;
    const cycleNow = Math.floor(padClock(S.pt) / CYC), out = c === cycleNow ? popped() : 0;
    return { now, u, going: warn ? now & ~next : 0, coming: warn ? next & ~now : 0, solid: (now | (u > CYC - FLASH + .35 ? next : 0)) & ~out, lid: !(out & 512), out };
  }
  const spot = () => {                              // where the ladle flops
    if (S.phase === 3) { const a = S.seed * Math.PI / 180; return inside(S.gx + Math.sin(a) * 4, S.gz + Math.cos(a) * 4, 12); }
    return [(Math.floor(S.seed / 100) - 40) / 2, (S.seed % 100 - 40) / 2];          // packed into one number, to half a unit
  };
  function footing(x, z, pt) {
    const P = padsNow(pt), [lx, lz] = lidAt(pt);
    if (P.lid && hyp(x - lx, z - lz) < LID_R + .1) return true;
    for (let i = 0; i < 9; i++) if (P.solid >> i & 1 && hyp(x - PADS[i][0], z - PADS[i][1]) < PAD_R + .2) return true;
    if (S.win > 0) { const [sx, sz] = spot(); if (hyp(x - sx, z - sz) < 2.6) return true; }
    return false;
  }
  const bounceClock = pt => pt - 2.6;
  const bouncing = () => S.phase === 2 && bounceClock(S.pt) > 0;
  const bounceY = pt => { const f = frac(Math.max(0, bounceClock(pt)) / BOUNCE); return BASE2 + PEAK * 4 * f * (1 - f); };

  /* ---------- would standing here be a mistake? ---------- */
  function danger(x, z, ahead = 0, y) {
    if (!G || L.dead) return false;
    const horizon = ahead + .12;
    if (S.move && !S.trans) for (const m of marks()) {
      const tl = m.shape === 'surf' ? surfTime(m, x, z) : m.t, left = (tl - S.t) / paceNow();
      if (left < 0 || left > horizon) continue;
      if (!covers(m, x, z)) continue;
      const at = y ?? (bouncing() ? bounceY(S.pt + left) : 0);
      if (at < m.h) return true;
    }
    if (bouncing() && !S.trans) {
      const next = BOUNCE - frac(bounceClock(S.pt) / BOUNCE) * BOUNCE;
      for (let tl = next; tl <= horizon; tl += BOUNCE) if (!footing(x, z, S.pt + tl)) return true;
    }
    if (S.phase === 3 && !S.trans && hyp(x - TABLE[0], z - TABLE[1]) < 1.2) return true;
    return false;
  }

  /* =====================================================================================================
     RIDERS: what dresses up the engine's floor markers (every device)
     ===================================================================================================== */
  function caught(w) {                              // would this marker catch my own goblin?
    const me = ctx.me; if (me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0) return false;
    if (w.r) { const d = hyp(me.x - w.x, me.z - w.z); return d < w.r + .3; }
    return covers({ shape: 'lane', ...w }, me.x, me.z);
  }
  function splatter(x, z, n = 8, up = 4) { ctx.emit(x, .3, z, ['#c9761f', '#e89a2a', '#ff7a2a'], { n, speed: 4, up, size: .28 }); }
  const along = (w, d) => [w.x + Math.sin(w.dir) * d, w.z + Math.cos(w.dir) * d];
  function riders() {
    const add = (name, hit, step) => ctx.warningFx?.(name, w => {
      if (!G) return { step() {}, end() {} };
      let last = (w.t ?? 0) / w.time;
      return { step(f) { last = f; step?.(w, f); }, end(done) { if (done && G && last > .8) hit(w); } };
    });
    add('gloop-slam', w => {
      const [x, z] = along(w, w.len - 2);
      thud(x, z, .8);
      for (let d = 3; d < w.len; d += 3) splatter(...along(w, d), 5, 3);
    });
    add('gloop-fan', w => { for (let d = 3; d < w.len; d += 3.5) splatter(...along(w, d), 5, 5); tone(rand(160, 240), 60, .3, 'sawtooth', .1); });
    add('gloop-tongue', w => {
      const me = ctx.me;
      if (caught(w)) { L.drag = { dir: w.dir + Math.PI, left: 4, t: .3 }; ctx.floatText(me.x, me.y + 2.2, me.z, 'SLURP!', '#ff8aa0'); }
      tone(500, 90, .3, 'square', .14); ctx.shake(.2);
    });
    add('gloop-slosh', w => { for (let d = 2; d < w.len; d += 2) for (const s of [-2, 0, 2]) splatter(w.x + Math.sin(w.dir) * d + Math.cos(w.dir) * s, w.z + Math.cos(w.dir) * d - Math.sin(w.dir) * s, 3, 8); thud(...along(w, 10), 1); tone(80, 30, .9, 'sawtooth', .24); },
      (w, f) => { if (f > .1) L.dark = { w, f }; });
  }
  function thud(x, z, power = .6) {
    ctx.shake(power); ctx.ring(x, .1, z, '#ffe2b0', 5 * power + 1.5, .35); ctx.ring(x, .1, z, '#e89a2a', 8 * power + 1, .5);
    ctx.emit(x, .3, z, ['#ffd27a', '#e89a2a', '#c9a070'], { n: 30, speed: 8, up: 4, size: .3 });
    ctx.fx?.sparks?.(x, .5, z, ['#fff', GOLD, '#ff7a2a'], 24, 12, 5);
    tone(90, 28, .45, 'sawtooth', .2); tone(55, 30, .6, 'square', .12);
  }
  const talk = (key, who, text, color) => { if (!L.said[key]) { L.said[key] = 1; ctx.say?.(who, text, color); } };
  const GRAN = '#ffc83d', NIB = '#7dff8a', GRANNY = 'Grandma Gristle';

  /* =====================================================================================================
     THE HOST'S TURN
     ===================================================================================================== */
  const alive = () => { const who = ctx.party().filter(q => q.alive); return who.length ? who : [{ x: 0, z: 6, peer: 'none' }]; };
  function begin(key, isSlow = false) {
    const who = alive(), n = goblins();
    S.seq = (S.seq + 1) % 1000; S.move = ID[key] + (isSlow ? 10 : 0); S.t = 0; L.spat = false;
    const a = who[S.seq % who.length], b = who[(S.seq + 1) % who.length];
    let [ax, az] = inside(a.x, a.z, 12.6), [bx, bz] = n > 1 && who.length > 1 ? inside(b.x, b.z, 12.6) : [99, 99];
    if (key === 'pop') {
      const P = padsNow(S.pt), under = q => {
        const [lx, lz] = lidAt(S.pt); if (hyp(q.x - lx, q.z - lz) < LID_R) return 9;
        let best = -1, bd = 1e9; for (let i = 0; i < 9; i++) if (P.solid >> i & 1) { const d = hyp(q.x - PADS[i][0], q.z - PADS[i][1]); if (d < bd) { bd = d; best = i; } }
        return best;
      };
      ax = under(a); bx = n > 1 && who.length > 1 ? under(b) : 99; az = bz = 0; if (bx === ax || bx < 0) bx = 99; if (ax < 0) ax = 9;
    }
    if (key === 'jets') {                           // two rivets, each squirting across at somebody
      const aim = (rivet, q) => { const x = Math.sin(rivet) * 13.4, z = CZ + Math.cos(rivet) * 13.4; return Math.atan2(q.x - x, q.z - z); };
      const r0 = (S.seq % 2 ? 1 : -1) * (1.5 + (S.seq % 3) * .35), r1_ = -r0 * .85;
      ax = r2(r0); az = r2(aim(r0, a)); bx = r2(r1_); bz = r2(aim(r1_, n > 1 ? b : { x: a.x * .3, z: a.z > CZ ? a.z - 8 : a.z + 8 }));
    }
    Object.assign(S, { ax: r2(ax), az: r2(az), bx: r2(bx), bz: r2(bz) });
    // on flat ground the engine marks them; anyone who is bouncing gets this module's own telegraph
    if (S.phase !== 2 && key !== 'spit') {
      const time = r2(warnTime(key) / paceNow());
      for (const m of marks()) {
        const dmg = Math.round(m.dmg * hurtScale()), fx = 'gloop-' + key;
        if (m.shape === 'ring') ctx.warn({ x: m.x, z: m.z, y: 0, r: m.r, width: m.inner, time, dmg, knock: 9, color: '#ff8a2a', fx: 'wave' });
        else ctx.warn({ x: m.x, z: m.z, y: 0, dir: m.dir, len: m.len, width: m.width, time, dmg, knock: m.drag ? 0 : 11, color: key === 'tongue' ? '#ff5a8a' : key === 'slosh' ? '#c81e3a' : '#ff3b4f', fx });
      }
      L.pending = Math.max(L.pending, L.clock + time + .15);
    }
  }
  function spit() {                                 // three slow dumplings in an arc
    const [ox, oz] = S.phase === 3 ? [S.gx, S.gz] : [0, -11], who = alive(), q = who[Math.random() * who.length | 0], d = Math.atan2(q.x - ox, q.z - oz);
    for (const s of [-.3, 0, .3]) ctx.bolt(ox + Math.sin(d + s) * 1.5, S.phase === 2 ? 1.6 : .9, oz + Math.cos(d + s) * 1.5, d + s, 9, '#ffe8b8', Math.round(D_L * hurtScale()), .6);
  }

  const gateOf = b => S.phase === 1 ? b.max * 2 / 3 : S.phase === 2 ? b.max / 3 : 0;
  function damageIn(b, dmg) {                       // host: what a blow is really allowed to take
    if (b.dead || b.intro > 0 || S.trans > 0 || S.win <= 0 || !(dmg > 0)) { if (!b.dead && b.intro <= 0 && dmg > 0) clang(); return 0; }
    const gate = gateOf(b);
    let d = clamp(dmg, .007 * b.max, .04 * b.max);
    d = Math.max(0, Math.min(d, S.allow * b.max, b.hp - gate));
    S.allow -= d / b.max;
    if (S.phase === 3 && b.hp - d < 1) d = b.hp;
    if (d > 0 && (S.allow <= .001 || b.hp - d <= gate + .5) && S.win > .5) { S.win = .5; if (b.hp - d > 0) { const [x, z] = spot(); ctx.floatText(x, 4.5, z, b.hp - d <= gate + .5 ? 'ENOUGH!' : 'HE PULLS BACK', '#ffffff'); tone(160, 70, .5, 'sawtooth', .14); } }
    return d;
  }
  function clang() {
    if (L.clock - L.clanged < 1) return;
    L.clanged = L.clock; const me = ctx.me;
    ctx.floatText(me.x, me.y + 2.6, me.z, 'CLANG', '#c8d0e8'); tone(1500, 700, .09, 'square', .07);
  }

  function nextPhase(b) {
    S.phase++; S.trans = TR; S.pt = 0; S.move = 0; S.t = 0; S.open = 0; S.win = 0; S.flops = 0; S.turns = -.5; S.padMask = (1 + Math.random() * 900 | 0) * 1024;
    if (S.phase === 3) { S.gx = 0; S.gz = -6; }
    L.deck = []; L.cool = 1.2; L.wantPhase = false; L.lost = 0; L.side = 4;
    const n = Math.min(4, goblins());
    ctx.drop?.(0, 5, Array(n).fill(40));
  }

  // walking round the mill: every goblin's turned angle adds up, and jiggling on the spot counts for nothing
  function grind(dt) {
    const [mx, mz] = S.phase === 2 ? lidAt(S.pt) : MILL1;
    let turned = 0;
    for (const q of ctx.party()) {
      const dx = q.x - mx, dz = q.z - mz, d = hyp(dx, dz), key = q.peer;
      if (!q.alive || d < 1.25 || d > 3.5) { L.walk.delete(key); continue; }
      const a = Math.atan2(dx, dz), w = L.walk.get(key);
      if (!w) { L.walk.set(key, { a, dir: 0, back: 0 }); continue; }
      const da = wrap(a - w.a); w.a = a;
      if (Math.abs(da) > 1.2 || Math.abs(da) < dt * .35) continue;
      const s = Math.sign(da);
      if (!w.dir) w.dir = s;
      if (s === w.dir) { const paid = Math.max(0, Math.abs(da) - w.back); w.back = Math.max(0, w.back - Math.abs(da)); turned += paid; }
      else if ((w.back += Math.abs(da)) > 1) { w.dir = s; w.back = 0; }
      if (s === w.dir) L.spin = s;
    }
    if (turned > 0) L.credit = L.clock;
    S.turns = Math.min(1.5, S.turns + turned / TAU);
    if (L.clock - L.credit > .45) S.turns = Math.max(0, S.turns - .1 * dt);
  }
  // a belly flop is the end of a roll close by him
  function flops(b, dt) {
    for (const q of ctx.party()) {
      let w = L.rolls.get(q.peer);
      if (!w) { L.rolls.set(q.peer, w = { x: q.x, z: q.z, t: 0, on: false, fast: false }); continue; }
      w.t += dt;
      if (w.t >= .09) { w.fast = hyp(q.x - w.x, q.z - w.z) / w.t > 6.8 && hyp(q.x - w.x, q.z - w.z) < 3; w.x = q.x; w.z = q.z; w.t = 0; }
      const rolling = q.alive && (q.dodge ?? w.fast);
      if (w.on && !rolling && q.alive) {
        const big = L.grown.has(q.peer) || S.pt > TR + 9;
        const d = hyp(q.x - S.gx, q.z - S.gz);
        if (big && d < FLOP_R && S.win <= 0 && S.open <= 0) {
          S.flops = Math.min(3, S.flops + 1);
          const k = 1.3 / (d || 1); [S.gx, S.gz] = inside(S.gx - (q.x - S.gx) * k, S.gz - (q.z - S.gz) * k, 6);
        }
      }
      w.on = rolling;
      for (const [sx, sz] of SCOOPS) if (hyp(q.x - sx, q.z - sz) < 1.8) L.grown.add(q.peer);
    }
  }
  function aimFlop() {                             // chosen as it leaves his head, by where everybody is then
    const who = alive(), cx = who.reduce((s, q) => s + q.x, 0) / who.length, cz = who.reduce((s, q) => s + q.z, 0) / who.length;
    if (S.phase === 3) { const q = who.reduce((a, q) => hyp(q.x - S.gx, q.z - S.gz) < hyp(a.x - S.gx, a.z - S.gz) ? q : a); S.seed = Math.round((Math.atan2(q.x - S.gx, q.z - S.gz) * 180 / Math.PI + 360) % 360); return; }
    // a step or two from the goblins, ahead of them if it can be, never under the mill or its lid
    const [ax, az] = S.phase === 2 ? lidAt(S.pt + 1.6) : MILL1;
    const at = FLOPS.map(([x, z]) => [cx + x, cz + z]).find(([x, z]) => hyp(x - ax, z - az) >= 4.4 && hyp(x, z - CZ) <= 11.5) ?? inside(ax * .2, az > CZ ? az - 7 : az + 7, 11.5);
    S.seed = (Math.round(at[0] * 2) + 40) * 100 + Math.round(at[1] * 2) + 40;
  }

  function hostTurn(b, dt) {
    // lives lost this phase: after two of them he eases off a little
    for (const q of ctx.party()) { if (L.was.get(q.peer) && !q.alive) L.lost++; L.was.set(q.peer, q.alive); }
    const easy = L.lost >= 2;
    if (S.trans > 0) return;
    // the dumplings on the side
    if (S.phase >= 2 && S.win <= 0 && S.open <= 0 && (L.side -= dt) <= 0) {
      L.side = (S.phase === 2 ? 5 : 3.8) * (goblins() >= 3 ? .8 : 1);
      if (!L.wantPhase && S.pt > TR + 2) { spit(); L.pending = Math.max(L.pending, L.clock + 2.6); }
    }
    if (S.win > 0) {
      S.win = Math.max(0, S.win - dt);
      L.winAge += dt;
      if (!L.poked && L.winAge > .5 && !S.move && S.win > 3 && !L.wantPhase) { L.poked = true; begin(S.phase === 3 ? 'tongue' : 'slam', true); }
      if (S.win <= 0) {
        S.turns = -5; S.flops = 0; L.recover = 1.2; L.cool = 1.2 + (easy ? .2 : 0);
        if (S.phase < 3 && b.hp <= gateOf(b) + .5) L.wantPhase = true;
      }
    } else if (S.open > 0) {
      const was = S.open;
      S.open += dt / 1.6;
      if (was < .7 && S.open >= .7) aimFlop();
      if (S.open >= 1) { S.open = 0; S.win = 6 + .5 * (goblins() - 1) + (easy ? 1 : 0); S.allow = .12; L.winAge = 0; L.poked = false; if (S.phase < 3) S.turns = 1.5; }
    } else if (!L.wantPhase) {
      if (S.phase < 3) {
        if (S.turns < 0) S.turns = Math.min(0, S.turns + dt);
        else if (S.pt > (S.phase === 2 ? TR + 1.5 : 0)) grind(dt);
        if (S.turns >= 1.5) S.open = .001;
      } else {
        flops(b, dt);
        if (S.flops >= 3 && !S.move) S.open = .001;
        else if (!S.move) {                          // he wades toward whoever is nearest, never right onto them
          const who = alive(), q = who.reduce((a, q) => hyp(q.x - S.gx, q.z - S.gz) < hyp(a.x - S.gx, a.z - S.gz) ? q : a), d = hyp(q.x - S.gx, q.z - S.gz);
          if (d > 5.5) [S.gx, S.gz] = inside(S.gx + (q.x - S.gx) / d * 1.2 * dt, S.gz + (q.z - S.gz) / d * 1.2 * dt, 6);
        }
      }
    }
    // the next attack
    if (!S.move && S.open <= 0 && S.win <= 0) {
      if (L.wantPhase) { if (L.clock > L.pending) nextPhase(b); return; }
      L.cool -= dt;
      if (L.cool <= 0 && S.pt > (S.phase === 1 ? .4 : TR + .6) && ctx.party().some(q => q.alive)) {
        if (!L.deck.length) L.deck = [...DECKS[S.phase]];
        const key = L.deck.shift();
        begin(key);
        L.cool = REST[S.phase] + (easy ? .2 : 0);
      }
    }
  }

  /* =====================================================================================================
     THIS DEVICE'S OWN GOBLIN
     ===================================================================================================== */
  function hurtMe(dmg, tag, dx = 0, dz = 0, knock = 0) {   // one hit per source per .9 s, and the roll still saves you
    const me = ctx.me;
    if (me.dead > 0 || me.dodgeT > 0 || me.shieldT > 0 || L.clock < (L.tick[tag] ?? 0)) return false;
    L.tick[tag] = L.clock + .9; ctx.strike(Math.round(dmg * hurtScale()), dx, dz, knock); return true;
  }
  function judge(prevT) {                           // in the boil nothing is a floor marker: these dangers are judged here
    if (S.phase !== 2 || !S.move || S.trans > 0) return;
    const me = ctx.me;
    for (const [i, m] of marks().entries()) {
      const tl = m.shape === 'surf' ? surfTime(m, me.x, me.z) : m.t;
      if (!(prevT < tl && S.t >= tl)) continue;
      const lands = m.shape === 'circle' ? covers(m, me.x, me.z) : covers(m, me.x, me.z) && me.y < m.h;
      if (lands && hurtMe(m.dmg, 'mark' + S.seq, 0, 0, 0)) {
        if (m.drag) L.drag = { dir: m.dir + Math.PI, left: 4, t: .3 };
        if (m.shape === 'circle') { ctx.floatText(me.x, me.y + 2, me.z, 'POP!', '#ffffff'); splatter(me.x, me.z, 20, 7); }
      }
    }
  }

  function myGoblin(dt) {
    const me = ctx.me;
    const dead = me.dead > 0, rolled = me.dodgeT > 0;
    if (L.wasDead && !dead) {                        // back on your feet: somewhere safe, with a moment to look
      me.shieldT = Math.max(me.shieldT ?? 0, 1.5);
      if (S.phase === 2) { const [lx, lz] = lidAt(S.pt); me.x = lx + 2.2; me.z = lz; }
    }
    L.wasDead = dead;
    // dragged by the tongue: a short, hard pull toward him
    if (L.drag) {
      const g = L.drag, step = Math.min(g.t, dt);
      if (!dead && g.t > 0) { const v = 4 / .3 * step; [me.x, me.z] = inside(me.x + Math.sin(g.dir) * v, me.z + Math.cos(g.dir) * v, 12.3); }
      if ((g.t -= dt) <= 0) L.drag = null;
    }
    if (S.phase === 1 || (S.phase === 2 && !S.trans && padsNow(S.pt).lid)) {      // the mill is solid, where it can be seen
      const [mx, mz] = S.phase === 2 ? lidAt(S.pt) : MILL1;
      if (S.phase === 2 && L.lidWas && hyp(me.x - L.lidWas[0], me.z - L.lidWas[1]) < LID_R && !dead) { me.x += mx - L.lidWas[0]; me.z += mz - L.lidWas[1]; }    // ride the lid
      L.lidWas = S.phase === 2 ? [mx, mz] : null;
      const dx = me.x - mx, dz = me.z - mz, d = hyp(dx, dz);
      if (d < 1.45 && !dead) { const u = d > .01 ? [dx / d, dz / d] : [0, 1]; me.x = mx + u[0] * 1.45; me.z = mz + u[1] * 1.45; }
    }
    if (S.phase !== 2 || S.trans || !padsNow(S.pt).lid) L.lidWas = null;
    if (bouncing() && !dead) {
      let y = bounceY(S.pt);
      if (me.dodgeT > 0) y = Math.max(y, BASE2 + 2.6);          // the roll is an air dash
      y = lerp(0, y, ramp(bounceClock(S.pt), 0, .25));
      me.y = y; me.vy = 0;
      [me.x, me.z] = inside(me.x, me.z, 12.3);
      const hop = Math.floor(bounceClock(S.pt) / BOUNCE);
      if (hop !== L.hop) {
        if (hop === L.hop + 1) {
          if (footing(me.x, me.z, S.pt - .02)) { ctx.emit(me.x, .5, me.z, ['#fff6d8', '#ffffff'], { n: 6, speed: 3, up: 1.5, size: .18 }); tone(300, 620, .12, 'sine', .08); }
          else {
            splatter(me.x, me.z, 22, 7); ctx.ring(me.x, .4, me.z, '#ff7a2a', 2.2, .3);
            if (!S.trans && padClock(S.pt) > .6 && hurtMe(D_M, 'stew')) { ctx.floatText(me.x, 2.4, me.z, 'HOT!', '#ff9a4a'); tone(520, 90, .3, 'sawtooth', .14); }
          }
        }
        L.hop = hop;
      }
      L.lifted = true;
    } else if (L.lifted) { L.lifted = false; me.y = 0; me.vy = 0; }
    // seconds make you big
    if (S.phase === 3 && !L.dead) {
      if (!L.grown.has('me') && !dead && (SCOOPS.some(([x, z]) => S.pt > 2.6 && hyp(me.x - x, me.z - z) < 1.8) || S.pt > TR + 9)) {
        L.grown.add('me'); ctx.floatText(me.x, 3.4, me.z, 'BIG!', '#7cffb0'); ctx.ring(me.x, .1, me.z, '#7cffb0', 3.4, .5);
        ctx.emit(me.x, 1, me.z, ['#7cffb0', '#ffd27a', '#ffffff'], { n: 40, speed: 6, up: 6, size: .26 }); [262, 330, 392, 523].forEach((f, i) => tone(f, f * 1.5, .2, 'square', .1, i * .08)); ctx.shake(.4);
      }
      if (L.grown.has('me')) me.giant = .3;
      if (!dead && !S.trans) {
        const dx = me.x - S.gx, dz = me.z - S.gz, d = hyp(dx, dz);
        if (d < GIANT_R) { const u = d > .01 ? [dx / d, dz / d] : [0, 1]; me.x = S.gx + u[0] * GIANT_R; me.z = S.gz + u[1] * GIANT_R; }
        if (hyp(me.x - TABLE[0], me.z - TABLE[1]) < 1.2 && me.y < .5 && hurtMe(D_L, 'table')) { ctx.floatText(TABLE[0], 2.4, TABLE[1], 'CRUNCH!', '#ffffff'); if (L.clock - (L.tableSaid ?? -9) > 6) { L.tableSaid = L.clock; ctx.say?.(GRANNY, 'Mind my table!', GRAN); } tone(300, 80, .25, 'square', .14); }
      }
      if (L.rolled && !rolled && !dead && L.grown.has('me')) {      // landing from a roll is a belly flop
        ctx.ring(me.x, .1, me.z, '#ffffff', 3.2, .35); ctx.ring(me.x, .1, me.z, '#ffd27a', 4.4, .45); ctx.shake(.35); tone(110, 40, .25, 'sawtooth', .18);
        ctx.emit(me.x, .2, me.z, ['#e6c8a0', '#ffffff'], { n: 18, speed: 6, up: 2, size: .24 });
        if (hyp(me.x - S.gx, me.z - S.gz) < FLOP_R && S.win <= 0 && S.open <= 0 && !S.trans) ctx.floatText(me.x, 3.2, me.z, 'BELLY FLOP!', '#ffe14d');
      }
    } else if (L.grown.size && !L.dead) { L.grown.clear(); me.giant = L.saved.giant; }
    L.rolled = rolled;
    // sauce slicks: a short, sticky mistake, never one that pins you under something already on its way
    for (const s of L.slicks) {
      if (s.used || dead || rolled || me.y > .4 || hyp(me.x - s.x, me.z - s.z) > 1.2) continue;
      if (!danger(me.x, me.z, 1.6)) { s.used = true; ctx.status?.('goo', { dur: 1 }); ctx.floatText(me.x, 2.2, me.z, 'GOOPED', '#e89a2a'); }
    }
    // a swing that rings off him outside a window
    const swings = ctx.swings?.();
    if (swings && S.win <= 0 && !S.trans) {
      const front = S.phase === 3 ? [S.gx, S.gz, GIANT_R + 2.2] : [0, -16, 6];
      for (const q of swings) if (hyp(q.x - front[0], q.z - front[1]) < front[2]) { clang(); break; }
    }
  }

  /* =====================================================================================================
     DRAWING: the pose
     ===================================================================================================== */
  const V = () => new THREE.Vector3();
  const v1 = V(), v2 = V(), v3 = V(), v4 = V();
  const nearest = () => { const [x, z] = [G.body.position.x, G.body.position.z]; let best = null, bd = 1e9; for (const q of ctx.party()) if (q.alive) { const d = hyp(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } } return best ?? { x: 0, y: 0, z: 8 }; };

  function idlePose(t) {
    const P = {
      x: 0, z: BZ, y: 0, scale: BIG, sq: 1 + Math.sin(t * 2.6) * .025, wide: 1, lean: Math.sin(t * .8) * .02, roll: Math.sin(t * 1.3) * .015, wob: 1, turn: 0,
      mouth: .34 + Math.max(0, Math.sin(t * 1.7)) * .1, puff: 0, brow: .2, eye: 1, dizzy: 0, tongue: 0, tdir: 0, tlen: 0,
      lx: -8.6, ly: 1.6 + Math.sin(t * 2.1) * .5, lz: 3.4, rx: 8.6, ry: 1.6 + Math.sin(t * 2.1 + 2) * .5, rz: 3.4,
      ladle: 'crown', lk: 0, lpx: 0, lpz: 0
    };
    return P;
  }
  function movePose(P, key, t, T) {
    const [ox, oz] = origin();
    const aimX = key === 'jets' || key === 'pop' ? 0 : S.ax, aimZ = key === 'jets' || key === 'pop' ? 6 : S.az;
    const face = S.phase === 3 ? Math.atan2(aimX - ox, aimZ - oz) : clamp(Math.atan2(aimX, aimZ - BZ) * .7, -.45, .45);
    const k = bump(t, 0, T * .6, T + .5, T + .9);
    P.turn = face * k; P.brow = lerp(P.brow, 1, k);
    if (key === 'slam') {
      const up = ramp(t, 0, T * .75), down = ramp(t, T - .16, T), back = ramp(t, T + .45, T + .9);
      P.lean += -.24 * up * (1 - down) + .3 * down * (1 - back); P.sq += .08 * up * (1 - down) - .1 * down * (1 - back);
      P.ry = lerp(P.ry, 13, up * (1 - back)); P.rx = lerp(P.rx, 4.5, up * (1 - back)); P.rz = lerp(P.rz, -1, up * (1 - back));
      P.ry = lerp(P.ry, 3, down * (1 - back)); P.rz = lerp(P.rz, 7, down * (1 - back));
      P.ladle = 'slam'; P.lk = down * (1 - back); P.mouth = lerp(P.mouth, .9, up * (1 - back));
      const len = clamp(hyp(S.ax - ox, S.az - oz) + 1, 12, 23), d = Math.atan2(S.ax - ox, S.az - oz);
      P.lpx = ox + Math.sin(d) * len; P.lpz = oz + Math.cos(d) * len; P.lup = up * (1 - back);
    } else if (key === 'fan') {
      const full = ramp(t, 0, T * .85), out = ramp(t, T - .08, T + .04), back = ramp(t, T + .4, T + .9);
      P.puff = full * (1 - out); P.mouth = lerp(lerp(P.mouth, .06, full), 1, out * (1 - back)); P.lean += -.1 * full * (1 - out) + .2 * out * (1 - back); P.eye = 1 - .3 * full * (1 - out);
    } else if (key === 'wave') {
      const down = ramp(t, 0, T * .85), pop = ramp(t, T - .06, T + .12), back = ramp(t, T + .3, T + .9);
      P.sq *= lerp(lerp(1, .58, down), 1.28, pop * (1 - back)) || 1; P.sq = lerp(P.sq, 1, back); P.wide = 1 + .22 * down * (1 - pop); P.wob += down;
      P.ly = lerp(P.ly, .8, down); P.ry = lerp(P.ry, .8, down); P.ly = lerp(P.ly, 9, pop * (1 - back)); P.ry = lerp(P.ry, 9, pop * (1 - back)); P.mouth = lerp(P.mouth, .8, pop * (1 - back));
    } else if (key === 'tongue') {
      const curl = ramp(t, 0, T * .6), shoot = ramp(t, T - .14, T), back = ramp(t, T + .25, T + .8);
      P.mouth = lerp(P.mouth, 1, curl * (1 - back)); P.lean += -.12 * curl * (1 - shoot) + .18 * shoot * (1 - back);
      P.tongue = curl * (1 - back); P.tlen = shoot * (1 - back); P.tdir = Math.atan2(S.ax - ox, S.az - oz); P.tmax = clamp(hyp(S.ax - ox, S.az - oz) + 2.5, 8, 25);
    } else if (key === 'spit') {
      const g = bump(t, 0, T * .5, T, T + .2), out = bump(t, T - .05, T + .05, T + .4, T + .7);
      P.mouth = lerp(P.mouth, .5 + Math.sin(t * 26) * .25, g) + out * .6; P.lean += -.18 * g + .14 * out; P.puff = g * .5;
    } else if (key === 'pop') {
      const [px, pz] = padAt(clamp(S.ax | 0, 0, 9), S.pt), d = bump(t, 0, T * .5, T, T + .5);
      P.turn = clamp(Math.atan2(px, pz - BZ), -.5, .5) * d; P.rx = lerp(P.rx, 7 + px * .2, d); P.ry = lerp(P.ry, 6, d); P.rz = lerp(P.rz, 8, d);
      if (t > T) P.sq *= 1 + Math.sin((t - T) * 18) * .08 * (1 - ramp(t, T, T + .5));
    } else if (key === 'jets') {
      P.lx = lerp(P.lx, -10.5, k); P.ly = lerp(P.ly, 7, k); P.rx = lerp(P.rx, 10.5, k); P.ry = lerp(P.ry, 7, k); P.puff = .5 * ramp(t, 0, T) * (1 - ramp(t, T, T + .2)); P.mouth = lerp(P.mouth, .1, k);
    } else if (key === 'slosh') {
      const up = ramp(t, 0, T * .8), down = ramp(t, T - .18, T + .05), back = ramp(t, T + .5, T + .9);
      P.lean += -.4 * up * (1 - down) + .46 * down * (1 - back); P.sq *= 1 + .2 * up * (1 - down) - .2 * down * (1 - back); P.puff = up * (1 - down);
      P.ly = lerp(P.ly, 12, up * (1 - down)); P.ry = lerp(P.ry, 12, up * (1 - down)); P.lz = lerp(P.lz, -2, up * (1 - down)); P.rz = lerp(P.rz, -2, up * (1 - down));
      P.ly = lerp(P.ly, 1, down * (1 - back)); P.ry = lerp(P.ry, 1, down * (1 - back)); P.lz = lerp(P.lz, 9, down * (1 - back)); P.rz = lerp(P.rz, 9, down * (1 - back));
      P.mouth = lerp(P.mouth, 1.2, up);
    }
  }

  function sneezePose(P, o) {                        // AH... AH... CHOO!
    const big = ramp(o, 0, .55) * (1 - ramp(o, .72, .8)), choo = ramp(o, .72, .84);
    P.puff = big * .7; P.lean += -.13 * big + .4 * choo; P.sq *= 1 + .12 * big - .18 * choo; P.eye = lerp(1, .28, ramp(o, .2, .6)); P.brow = -.7 * big;
    P.mouth = lerp(.5 + Math.max(0, Math.sin(o * 22)) * .7 * big, 1.4, choo);
    P.ly = lerp(P.ly, 6, big); P.ry = lerp(P.ry, 6, big); P.lx = lerp(P.lx, -4, big); P.rx = lerp(P.rx, 4, big); P.lz = lerp(P.lz, 6.5, big); P.rz = lerp(P.rz, 6.5, big);
    if (o > .72) { P.ladle = 'fly'; P.lk = clamp((o - .72) / .28, 0, 1) * .6; }
  }
  function windowPose(P, age, t) {
    const k = ramp(age, 0, .5);
    P.sq *= lerp(1, .84, k) + Math.sin(t * 5) * .015; P.wide = 1 + .1 * k; P.lean += .1 * k; P.roll += Math.sin(t * 3.1) * .06 * k;
    P.dizzy = 1; P.brow = -.8 * k; P.mouth = .7 + Math.sin(t * 4) * .15; P.tongue = .5 * k; P.tlen = .12 * k; P.tmax = 9; P.tdir = 0;
    P.ly = lerp(P.ly, .9, k); P.ry = lerp(P.ry, .9, k); P.lx = lerp(P.lx, -9.5, k); P.rx = lerp(P.rx, 9.5, k);
    P.ladle = 'fly'; P.lk = .6 + .4 * clamp(age / .35, 0, 1);
  }

  function transPose(P, t) {
    if (S.phase === 2) {                             // he drinks the camp
      const gulp = bump(t, 0, .5, 1.7, 2), done = bump(t, 1.9, 2.1, 3, 3.6);
      P.mouth = lerp(P.mouth, 1.5, gulp); P.puff = bump(t, 1.2, 1.8, 2.6, 3.2); P.lean += .16 * gulp - .25 * done; P.sq *= 1 + .1 * gulp; P.brow = 1;
      P.ly = lerp(P.ly, 10, done); P.ry = lerp(P.ry, 10, done); P.wob += gulp;
    } else {                                         // cut down to size
      const burp = bump(t, 0, .35, .9, 1.2), k = ramp(t, .8, 2.3);
      P.mouth = lerp(P.mouth, 1.4, burp); P.lean += -.2 * burp; P.brow = 1;
      P.scale = lerp(BIG, SMALL, k); P.x = lerp(0, S.gx, k); P.z = lerp(BZ, S.gz, k); P.y = Math.sin(clamp((t - .8) / 1.5, 0, 1) * Math.PI) * 9;
      P.sq *= 1 - bump(t, 2.25, 2.4, 2.45, 2.9) * .35;
    }
  }

  function introPose(P, k) {                         // k 0..1: the puddle runs back into the pot, then stands up
    const rise = ease((k - .26) / .42), go = ease((k - .62) / .3), hat = ramp(k, .72, .86), roar = bump(k, .82, .88, .96, 1);
    const over = Math.sin(clamp((k - .4) / .42, 0, 1) * Math.PI) * .22;
    P.scale = Math.max(.02, lerp(.02, .42, ease((k - .2) / .2)) + .58 * rise) * BIG;
    P.x = lerp(POTX + 1.2, 0, go); P.z = lerp(POTZ, BZ, go); P.y = (1 - go) * lerp(2.6, 1, rise) * (1 - ramp(k, .85, .95)) + Math.sin(go * Math.PI) * 3;
    P.sq *= 1 + over - bump(k, .88, .91, .92, .97) * .25; P.wob += 1.6 * (1 - hat);
    P.eye = ramp(k, .45, .55); P.mouth = lerp(.05, .4, hat) + roar * 1.1; P.brow = roar; P.lean += -.2 * roar; P.turn = .5 * (1 - go);
    P.ly = lerp(P.ly, 8, roar); P.ry = lerp(P.ry, 8, roar);
    P.ladle = 'drop'; P.lk = hat;
  }

  function deathPose(P, d) {
    const swell = ramp(d, 0, 1.3), choo = ramp(d, 1.45, 1.65), gone = ramp(d, 1.6, 2.5);
    P.wob = 1 + swell * 2; P.puff = swell * (1 - choo); P.sq *= 1 + Math.sin(d * 24) * .06 * swell * (1 - choo) + .15 * swell - .45 * choo; P.wide = 1 + .25 * choo;
    P.lean += -.3 * swell * (1 - choo) + .5 * choo * (1 - gone); P.eye = 1 - .85 * swell; P.mouth = .2 + Math.abs(Math.sin(d * 9)) * .7 * (1 - choo) + choo * 1.6; P.brow = -1;
    P.lx = lerp(P.lx, -5, swell); P.ly = lerp(P.ly, 7, swell); P.rx = lerp(P.rx, 5, swell); P.ry = lerp(P.ry, 7, swell);
    P.scale *= Math.max(.001, (1 + swell * .12) * (1 - gone)); P.y += Math.sin(gone * Math.PI) * 2.5;
    P.ladle = 'home'; P.lk = clamp((d - 1.55) / 1.25, 0, 1);
  }

  function applyPose(P, dt) {
    const t = L.clock, k = L.snap ? 1 : 1 - Math.exp(-18 * dt), c = L.cur;
    for (const key of ['x', 'z', 'y', 'scale', 'sq', 'wide', 'lean', 'roll', 'wob', 'turn', 'mouth', 'puff', 'brow', 'eye', 'tongue', 'tlen', 'lx', 'ly', 'lz', 'rx', 'ry', 'rz']) c[key] = L.snap || c[key] === undefined ? P[key] : c[key] + (P[key] - c[key]) * k;
    L.snap = false;
    const body = G.body, s = c.scale;
    body.position.set(c.x, c.y, c.z); body.rotation.set(c.lean, c.turn, c.roll, 'YXZ');
    const fat = c.wide * (1 + c.puff * .08) / Math.sqrt(Math.max(.3, c.sq));
    body.scale.set(s * fat, s * c.sq * (1 + c.puff * .05), s * fat);
    body.updateMatrixWorld(true);
    // jelly: each tier lags the one below it
    G.tiers.forEach((g, i) => {
      g.position.x = Math.sin(t * 2.3 - i * .65) * .05 * i * c.wob; g.position.z = Math.cos(t * 1.9 - i * .5) * .035 * i * c.wob;
      const w = 1 + Math.sin(t * 3.1 - i * .9) * .018 * c.wob; g.scale.set(w, 1, w);
    });
    G.skirt.scale.set(1 + Math.sin(t * 1.4) * .025, 1, 1 + Math.cos(t * 1.7) * .025);
    // face
    const look = nearest(), lookA = wrap(Math.atan2(look.x - c.x, look.z - c.z) - c.turn);
    const blink = frac(t * .23) > .965 ? .12 : 1;
    for (const e of G.eyes) {
      const open = Math.max(.08, c.eye * blink);
      e.eye.scale.set(1 + (P.dizzy ? .08 * Math.sin(t * 8 + e.s) : 0), open * (1 - Math.max(0, c.brow) * .14), 1);
      e.rings.rotation.z = P.dizzy ? t * 3 * e.s : 0;
      e.pupil.position.set(P.dizzy ? Math.cos(t * 9) * .36 * e.s : clamp(lookA * 1.1, -.42, .42), P.dizzy ? Math.sin(t * 9) * .36 : clamp((look.y - 6 * s) * .05 - .16, -.3, .2), 0);
      e.pupil.scale.setScalar(c.brow > .6 ? .78 : 1);
    }
    G.brows.forEach((m, i) => { const side = i ? 1 : -1; m.rotation.z = side * c.brow * .34; m.position.y = 8.75 - Math.max(0, c.brow) * .24 + Math.sin(t * 2 + i) * .04; });
    G.nose.rotation.set(c.puff * -.25 + Math.sin(t * 3) * .03, 0, P.dizzy ? Math.sin(t * 6) * .16 : 0);
    const open = clamp(c.mouth, 0, 1.5) * 1.6;
    G.cavity.scale.y = .25 + open; G.cavity.position.y = .1;
    G.jaw.position.y = -.3 - open * .95;
    for (const s_ of [-1, 1]) { const w = 1 + c.puff * .75; place(G.cheeks, s_ < 0 ? 0 : 1, s_ * (3.6 + c.puff * .35), 4, 3.4 + c.puff * .5, w, w * .92, w); }
    // surface life
    for (let i = 0; i < 14; i++) {
      const tier = 1 + i % 5, a = rnd(i, 31) * TAU, front = Math.abs(wrap(a - Math.PI / 2)) < 1.1 && tier >= 2 && tier <= 4;
      const [x, y, z] = surfaceAt(tier, front ? a + 2.2 : a, 1.01), u = frac(t * (.35 + rnd(i, 32) * .4) + rnd(i, 33));
      const size = u < .85 ? ease(u / .85) * (.6 + rnd(i, 34) * .9) : .001;
      place(G.bubbles, i, x + G.tiers[tier].position.x, y + rnd(i, 35) - .3, z + G.tiers[tier].position.z, size);
    }
    for (let i = 0; i < 16; i++) {
      const tier = 1 + i % 5, a = i / 16 * TAU * 2.3 + .4, front = Math.abs(wrap(a - Math.PI / 2)) < .85 && tier >= 2 && tier <= 4;
      const [x, y, z] = surfaceAt(tier, front ? a + 1.9 : a, 1.07), u = frac(t * (.22 + rnd(i, 41) * .2) + rnd(i, 42));
      const hang = ease(Math.min(1, u * 2));
      place(G.drips, i, x, y + .8 - (u > .5 ? (u - .5) * (u - .5) * 14 : 0), z, hang * .9, hang * (1 + u * .7), hang * .9);
    }
    // arms: a chain of dollops from each shoulder to its hand
    for (let a = 0; a < 2; a++) {
      const side = a ? 1 : -1;
      v1.set(side * 5.2, 3.8, .6).applyMatrix4(body.matrixWorld);
      v2.set(a ? c.rx : c.lx, a ? c.ry : c.ly, a ? c.rz : c.lz).applyMatrix4(body.matrixWorld);
      v2.y = Math.max(v2.y, .9 * s);
      v3.copy(v1).lerp(v2, .5); v3.y += 2.6 * s; v4.set(side * 2 * s, 0, 0).applyQuaternion(body.quaternion); v3.add(v4);
      for (let i = 0; i < 11; i++) {
        const u = i / 10, iu = 1 - u, r = lerp(1.5, .95, u) * s * (1 + Math.sin(t * 5 - i * .8) * .07);
        place(G.armSegs, a * 11 + i, v1.x * iu * iu + v3.x * 2 * iu * u + v2.x * u * u, v1.y * iu * iu + v3.y * 2 * iu * u + v2.y * u * u, v1.z * iu * iu + v3.z * 2 * iu * u + v2.z * u * u, r, r, r, i, i * 2, 0);
      }
      const h = G.hands[a]; h.position.copy(v2); h.scale.setScalar(s); h.rotation.set(Math.sin(t * 2 + a) * .1, c.turn + side * .25, 0);
      if (a) { L.hand.x = v2.x; L.hand.y = v2.y; L.hand.z = v2.z; }
    }
    poseLadle(P, c);
    poseTongue(P, c);
  }

  function poseLadle(P, c) {
    const t = L.clock, body = G.body, s = c.scale, ladle = G.ladle;
    // where it sits as a crown
    v1.set(-.5, 10.35 + Math.sin(t * 2.6) * .08, .1).applyMatrix4(body.matrixWorld);
    const crownRX = c.lean + .42 + Math.sin(t * 2.3) * .03, crownRY = c.turn + 1.75, crownRZ = c.roll - .06 + Math.sin(t * 1.8) * .05, crownS = 1.1 * s;
    let x = v1.x, y = v1.y, z = v1.z, rx = crownRX, ry = crownRY, rz = crownRZ, sc = crownS;
    if (P.ladle === 'slam') {                        // taken off his head and brought down the lane
      const up = P.lup ?? 0, down = P.lk, hand = L.hand;
      x = lerp(x, hand.x, up); y = lerp(y, hand.y + 1.4 * s, up); z = lerp(z, hand.z, up);
      rx = lerp(rx, -.5, up); ry = lerp(ry, Math.atan2(x - P.lpx, z - P.lpz), up); rz = lerp(rz, 0, up); sc = lerp(sc, 1.1 * Math.max(.6, s), up);
      x = lerp(x, P.lpx, down); y = lerp(y, .8 * s, down) + Math.sin(down * Math.PI) * 4 * s; z = lerp(z, P.lpz, down); rx = lerp(rx, -.04, down);
    } else if (P.ladle === 'fly') {                  // sneezed off, and lying there to be bonked
      const [sx, sz] = spot(), k = clamp(P.lk, 0, 1), size = S.phase === 3 ? .8 : 1.05;
      const floor = S.phase === 2 ? .62 : .66 * size;
      x = lerp(x, sx, k); z = lerp(z, sz, k); y = lerp(y, floor, k) + Math.sin(k * Math.PI) * 6;
      rx = lerp(rx, -.1, k) + Math.sin(k * Math.PI) * 5; ry = lerp(ry, Math.atan2(sx - c.x, sz - c.z) + 2.5, k); rz = lerp(rz, .06 + Math.sin(t * 9) * .02 * (1 - ramp(L.winAge, .4, 1.4)), k); sc = lerp(sc, size, k);
    } else if (P.ladle === 'drop') {
      const k = clamp(P.lk, 0, 1); y += (1 - k) * (1 - k) * 16 + Math.abs(Math.sin(k * 9)) * (1 - k) * 1.5; sc = .98; if (L.dead === 0 && P.lk <= 0) sc = .001;
    } else if (P.ladle === 'home') {                 // the goodbye: it lands at Nib's feet and stands there
      const k = ease(P.lk), from = L.lastCrown;
      x = lerp(from.x, G.nib.position.x - 1.5, k); z = lerp(from.z, G.nib.position.z + .5, k); y = lerp(from.y, .55, k) + Math.sin(k * Math.PI) * 9;
      rx = lerp(0, -.55, k) + (1 - k) * k * 30; ry = lerp(crownRY, 1.2, k); rz = 0; sc = lerp(from.s, .62, k) + (P.lk >= 1 ? Math.max(0, .08 - (L.dead - 2.8)) : 0);
    }
    if (P.ladle !== 'home') { L.lastCrown.x = v1.x; L.lastCrown.y = v1.y; L.lastCrown.z = v1.z; L.lastCrown.s = crownS; }
    if (L.recover > 0 && P.ladle === 'crown') {      // and back up it goes
      const k = ramp(1.2 - L.recover, .15, 1), [sx, sz] = spot();
      x = lerp(sx, x, k); z = lerp(sz, z, k); y = lerp(.66, y, k) + Math.sin(k * Math.PI) * 5; sc = lerp(1, sc, k); rx += Math.sin(k * Math.PI) * 6;
    }
    ladle.position.set(x, y, z); ladle.rotation.set(rx, ry, rz, 'YXZ'); ladle.scale.setScalar(sc);
  }

  function poseTongue(P, c) {
    const body = G.body, s = c.scale, t = L.clock;
    v1.set(0, 3.2, 5.3).applyMatrix4(body.matrixWorld);
    const reach = c.tlen * (P.tmax ?? 10), show = c.tongue > .03;
    const [ox, oz] = origin();
    for (let i = 0; i < 18; i++) {
      if (!show) { place(G.tongue, i, 0, -40, 0, 0); continue; }
      const u = i / 17;
      let x, y, z, turn = P.tdir;
      if (reach < 1.5) { const curl = u * 4.4; x = v1.x + Math.sin(c.turn) * Math.sin(curl) * .9 * s; z = v1.z + Math.cos(c.turn) * Math.sin(curl) * .9 * s; y = v1.y - (1 - Math.cos(curl)) * .7 * s - u * .4 * s; turn = c.turn; }
      else {                                          // out of the mouth, down to the floor and along the lane
        const ex = ox + Math.sin(P.tdir) * reach, ez = oz + Math.cos(P.tdir) * reach, k = Math.min(1, u * 2.6);
        x = lerp(v1.x, lerp(ox, ex, u), k); z = lerp(v1.z, lerp(oz, ez, u), k); y = lerp(v1.y, .4, ease(k)) + Math.sin(u * 9 - t * 14) * .12;
      }
      const w = (1.6 - u * .6) * Math.max(.55, s);
      place(G.tongue, i, x, y, z, w, w, w * (reach < 1.5 ? .7 : Math.max(.7, reach / 17 / w * 1.3)), 0, turn, 0);
    }
  }

  /* ---------- the world: camp, cauldron, toys ---------- */
  function scenery(dt, b) {
    const t = L.clock;
    const trans = S.trans > 0 && !L.dead, tt = TR - S.trans;
    // how far into each shape the world is
    const boil = L.dead ? 0 : S.phase === 2 ? (trans ? ramp(tt, 1, 2.7) : 1) : S.phase === 3 && trans ? 1 - ramp(tt, .5, 2.1) : 0;
    const toy = L.dead ? 0 : S.phase === 3 ? (trans ? ramp(tt, 1.7, 2.9) : 1) : 0;
    // camp: there, swallowed, or back
    const eaten = L.dead ? 0 : S.phase === 2 ? (trans ? tt : 9) : S.phase === 3 ? 9 : 0;
    v1.set(0, 3.6, 5.6).applyMatrix4(G.body.matrixWorld);
    for (const p of G.camp) {
      const k = clamp((eaten - .15 - p.delay) / 1.3, 0, 1), e = k * k;
      p.g.visible = k < 1;
      p.g.position.set(lerp(p.x, v1.x, e), Math.sin(k * Math.PI) * 6 + v1.y * e, lerp(p.z, v1.z, e));
      p.g.scale.setScalar(Math.max(.01, 1 - e * .85)); p.g.rotation.set(k * 5, p.turn + k * 7, k * 3);
    }
    const pk = clamp((eaten - .3) / 1.3, 0, 1);
    G.pot.visible = pk < 1; G.pot.position.set(lerp(POTX, v1.x, pk * pk), Math.sin(pk * Math.PI) * 6 + v1.y * pk * pk, lerp(POTZ, v1.z, pk * pk)); G.pot.scale.setScalar(1 - pk * .8);
    const wobble = b.intro > 0 ? bump((INTRO - b.intro) / INTRO, 0, .08, .4, .55) : 0;
    G.pot.rotation.z = Math.sin(t * 21) * .14 * wobble; G.pot.rotation.x = pk * 4;
    for (const [m, home] of [[G.gran, [15.6, -3.4]], [G.nib, [13.6, 8.6]]]) {
      if (L.dead) continue;
      m.visible = S.phase !== 3; m.position.set(home[0] + (boil > 0 ? 3.6 : 0), boil > 0 ? Math.abs(Math.sin(t * 3 + home[0])) * .2 : 0, home[1]);
    }
    // the puddle runs uphill into the pot
    const ik = b.intro > 0 ? clamp((INTRO - b.intro) / INTRO, 0, 1) : 1;
    for (let i = 0; i < 44; i++) {
      const u = clamp(ik * 2.6 - rnd(i, 61) * .55, 0, 1);
      if (b.intro <= 0 || u >= 1) { place(G.trickle, i, 0, -40, 0, 0); continue; }
      const sx = -5 + rnd(i, 62) * 12, sz = -10 + rnd(i, 63) * 9, e = ease(u);
      const x = lerp(sx, POTX + 1.4, e) + Math.sin(u * 9 + i) * .5 * (1 - u), z = lerp(sz, POTZ + .3, e), y = .12 + Math.pow(clamp((u - .55) / .45, 0, 1), 1.5) * 3.4;
      const s = (.7 + rnd(i, 64) * 1.1) * (1 - e * .4);
      place(G.trickle, i, x, y, z, s * 1.2, s * (.35 + Math.abs(Math.sin(t * 9 + i)) * .5), s * 1.2, 0, rnd(i, 65) * TAU, 0);
    }
    // flames: the camp fire, or the ring of fire under the cauldron
    for (let i = 0; i < 20; i++) {
      const lick = 1 + Math.sin(t * 13 + i * 2.1) * .28;
      if (i < 3) { const c = G.camp.find(p => p.name === 'fire'); place(G.flames, i, c.g.position.x + (i - 1) * .55, .3, c.g.position.z + (i % 2) * .3, c.g.visible ? (i === 1 ? 1.4 : 1) : 0, c.g.visible ? lick * (i === 1 ? 1.5 : 1) : 0); }
      else if (boil > .5) { const r = rimAt((i - 3) * 2.35 + .5); place(G.flames, i, r.x * 1.08, -.2, POT.z + (r.z - POT.z) * 1.08, 1.5 * ramp(boil, .5, 1), (1.4 + lick) * ramp(boil, .5, 1)); }
      else place(G.flames, i, 0, -40, 0, 0);
    }
    // the cauldron wall: up out of the ground, curling; later it falls flat outward and sinks
    const falling = S.phase === 3 && trans;
    G.wall.visible = boil > .001;
    if (G.wall.visible) for (let k = 0; k < POT.n; k++) {
      const r = rimAt(k), high = lerp(.95, .2, ramp(r.south, 0, .8));      // tall behind him, low in front of you
      const up = falling ? 1 : ramp(boil, (k % 5) * .06, .7 + (k % 5) * .06);
      const down = falling ? ramp(tt, .5 + (k % 7) * .08, 1.6 + (k % 7) * .08) : 0;
      place(G.wall, k, r.x + Math.sin(r.turn) * down * 2, -7 * (1 - up) - down * down * 7, r.z + Math.cos(r.turn) * down * 2, r.wide, high, 1, down * 1.6 + (1 - up) * .9, r.turn, 0);
    }
    stewSurface(boil, t);
    // the pads and the lid
    const P = S.phase === 2 ? padsNow(S.pt) : null, grow = S.phase === 2 ? ramp(S.pt, 2.5, 3.5) : 0;
    for (let i = 0; i < 9; i++) {
      const on = P && boil > .5 && (P.now | P.coming) >> i & 1 && !(P.out >> i & 1);
      if (!on) { place(G.pads, i, 0, -40, 0, 0); place(G.padRims, i, 0, -40, 0, 0); continue; }
      const [x, z] = PADS[i], going = P.going >> i & 1, coming = P.coming >> i & 1;
      const rise = coming ? ramp(P.u, CYC - FLASH, CYC - FLASH + .4) : 1;
      const shake = going ? Math.sin(t * 40) * .09 : 0, s = grow * (going ? 1 + Math.sin(t * 16) * .03 : 1) * (.5 + .5 * rise);
      const y = .5 + Math.sin(t * 3 + i * 2) * .05 - (1 - rise) * .9;
      place(G.pads, i, x + shake, y, z, s, grow, s);
      paint(G.pads, i, going && Math.sin(t * 18) > -.2 ? '#ff6a6a' : '#ffffff');
      place(G.padRims, i, x + shake, y + .14, z, s);
      paint(G.padRims, i, going ? '#ff2a3a' : '#5cffa0');
    }
    const [lx, lz] = S.phase === 2 ? lidAt(S.pt) : [0, CZ], lidOn = P && boil > .5, dunked = P && !P.lid;
    G.lid.visible = !!lidOn && !dunked;
    if (lidOn) G.lid.position.set(lx, .5 + Math.sin(t * 2.2) * .05 - (1 - grow) * 2, lz);
    place(G.padRims, 9, 0, -40, 0, 0);
    // toys
    G.toys.visible = toy > .001;
    if (G.toys.visible) { const s = lerp(1.9, 1, toy); G.toys.scale.set(s, s, s); G.toys.position.set(0, (1 - toy) * -.5, CZ * (1 - s)); }
    for (let i = 0; i < 4; i++) {
      const on = S.phase === 3 && !L.dead && (!trans || tt > 2.4), [x, z] = SCOOPS[i];
      if (!on) { place(G.scoops, i, 0, -40, 0, 0); place(G.scoopRings, i, 0, -40, 0, 0); continue; }
      const squash = 1 + Math.sin(t * 5 + i) * .08, need = !L.grown.has('me');
      place(G.scoops, i, x, .02, z, 1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash), 0, -x * .06, 0);
      place(G.scoopRings, i, x, need ? .1 + Math.abs(Math.sin(t * 4)) * .2 : -40, z, need ? 1 : 0);
    }
    millScene(dt, b, boil);
    // the sky burns redder while the pot boils
    G.skyGlow.color.setRGB(1, 1 - boil * .18, 1 - boil * .25); G.skyMat.color.setRGB(1, 1 - boil * .2, 1 - boil * .18);
    const stage = stageOf();
    if (stage.fog) stage.fog.color.set('#e89a86').lerp(tint.set('#8a3a4a'), boil);
    if (stage.background?.isColor && stage.fog) stage.background.copy(stage.fog.color);
  }

  function stewSurface(boil, t) {
    const W = G.stew; W.mesh.visible = boil > .001;
    if (!W.mesh.visible) return;
    const level = lerp(-.6, .26, boil), { pos, col, RINGS, SEG } = W;
    for (let r = 0; r <= RINGS; r++) for (let s = 0; s < SEG; s++) {
      const a = s / SEG * TAU, u = r / RINGS, k = (r * SEG + s) * 3;
      const x = Math.sin(a) * u * (POT.a + .5), z = POT.z + Math.cos(a) * u * (POT.b + .5);
      const wave = Math.sin(x * .55 + t * 2.4) * Math.cos(z * .5 - t * 1.9) + Math.sin((x + z) * .9 + t * 3.3) * .5;
      pos[k] = x; pos[k + 1] = level + wave * .14 * (r === RINGS ? .3 : 1); pos[k + 2] = z;
      const swirl = Math.sin(hyp(x, z + 4) * .7 - t * 1.6 + Math.atan2(x, z + 4) * 3);
      tint.copy(W.dark).lerp(W.mid, clamp(.5 + wave * .5, 0, 1)); if (swirl > .55) tint.lerp(W.hot, (swirl - .55) * 2.2);
      col[k] = tint.r; col[k + 1] = tint.g; col[k + 2] = tint.b;
    }
    W.mesh.geometry.attributes.position.needsUpdate = W.mesh.geometry.attributes.color.needsUpdate = true;
  }

  function millScene(dt, b, boil) {
    const t = L.clock, me = ctx.me;
    const trans = S.trans > 0, tt = TR - S.trans;
    const [lx, lz] = lidAt(S.pt);
    let x = MILL1[0], z = MILL1[1], y = 0, show = !L.dead && S.phase < 3;
    if (S.phase === 2) { const k = trans ? ramp(tt, 1.4, 3.4) : 1; x = lerp(x, lx, k); z = lerp(z, lz, k); y = lerp(0, G.lid.visible ? G.lid.position.y : .5, k) + Math.sin(k * Math.PI) * 4; }
    if (S.phase === 3 && trans && tt < .8) { show = true; x = lx; z = lz; y = .5 - tt * 4; }
    const dunked = S.phase === 2 && !padsNow(S.pt).lid;
    G.mill.visible = show && !dunked; G.mill.position.set(x, y, z);
    const locked = S.turns < 0, full = S.open > 0 || S.win > 0;
    L.crank += ((S.turns - L.lastTurns > .0005 ? L.spin * 4.6 : full ? 0 : S.turns > .01 && !locked ? -L.spin * .6 : 0)) * dt;
    if (S.turns > .01 && S.turns < 1.5) G.crank.rotation.y += (L.spin * (S.turns * TAU) - G.crank.rotation.y) * Math.min(1, dt * 8);
    else G.crank.rotation.y += (full ? .15 * Math.sin(t * 30) : .1) * dt * 4;
    if (S.turns > L.lastTurns + .002 && Math.random() < dt * 18) ctx.emit(x + rand(-.8, .8), y + .5, z + rand(-.8, .8), ['#3a2a24', '#c8b8a8', '#ffffff'], { n: 2, speed: 2, up: 2, size: .16, life: .5 });
    L.lastTurns = S.turns;
    const live = G.mill.visible && !trans && !full, y0 = y + .08;
    G.millRing.visible = live; G.millRing.position.set(x, y0 - .03, z); G.millRing.material.opacity = locked ? .08 : .2 + Math.sin(t * 3) * .06; G.millRing.material.color.set(locked ? '#8a8a9a' : '#ffd23d');
    const done = clamp(S.turns / 1.5, 0, 1) * 30, near = hyp(me.x - x, me.z - z) < 3.6;
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * TAU;
      if (!G.mill.visible || trans) { place(G.gauge, i, 0, -40, 0, 0); continue; }
      const on = full || i < done, jam = locked && i < (5 + S.turns) / 5 * 30;
      place(G.gauge, i, x + Math.sin(a) * 3.45, y0 + (on ? .08 : 0), z + Math.cos(a) * 3.45, 1, on ? 2.4 : 1, on ? 1.3 : 1, 0, a, 0);
      paint(G.gauge, i, on ? (full && Math.sin(t * 20) > 0 ? '#ffffff' : '#ffd23d') : jam ? '#b0a8c8' : '#5a3a3a');
    }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + t * (near ? 1.7 : 1) * (L.spin || 1);
      if (!live || locked) { place(G.arrows, i, 0, -40, 0, 0); continue; }
      place(G.arrows, i, x + Math.sin(a) * 2.4, y0 + .08, z + Math.cos(a) * 2.4, 1, 1, L.spin < 0 ? -1 : 1, 0, a, 0);
      paint(G.arrows, i, '#ffe9a0');
    }
    // the pepper cloud on its way up his nose
    for (let i = 0; i < 24; i++) {
      const u = S.open > 0 ? clamp(S.open * 2.1 - rnd(i, 51) * .8, 0, 1) : 1;
      if (u <= 0 || u >= 1) { place(G.puffs, i, 0, -40, 0, 0); continue; }
      v1.set(0, 5.4, 6.8).applyMatrix4(G.body.matrixWorld);
      const from = S.phase === 3 ? [v1.x + Math.sin(i) * 3, 0, v1.z + Math.cos(i) * 3] : [x, y + 3.6, z];
      const e = ease(u), s = (.5 + rnd(i, 52)) * Math.sin(u * Math.PI);
      place(G.puffs, i, lerp(from[0], v1.x, e) + Math.sin(i * 2.4 + u * 6) * 1.2 * (1 - u), lerp(from[1], v1.y, e) + Math.sin(u * Math.PI) * 2.5, lerp(from[2], v1.z, e) + Math.cos(i * 1.7 + u * 6) * 1.2 * (1 - u), s, s, s, t * 4 + i, t * 3, 0);
    }
  }

  /* ---------- telegraphs, slicks, surf, jets ---------- */
  function lane(i, m, f, color, y) {
    const q = G.lanes[i], s = Math.sin(m.dir), c = Math.cos(m.dir), clipped = Math.min(m.len, 27);
    const at = (mesh_, d, off, w, len, h) => { mesh_.visible = true; mesh_.position.set(m.x + s * d + c * off, y + h, m.z + c * d - s * off); mesh_.rotation.y = m.dir; mesh_.scale.set(w, .04, len); };
    at(q.back, clipped / 2, 0, m.width, clipped, 0); at(q.fill, clipped * f / 2, 0, m.width, Math.max(.05, clipped * f), .05);
    at(q.edgeL, clipped / 2, m.width / 2, .18, clipped, .08); at(q.edgeR, clipped / 2, -m.width / 2, .18, clipped, .08);
    q.back.material.color.set(color); q.fill.material.color.set(color); q.edgeL.material.color.set('#fff0c0'); q.edgeR.material.color.set('#fff0c0');
    q.back.material.opacity = .24; q.fill.material.opacity = .3 + f * .35 + (f > .75 ? Math.sin(L.clock * 40) * .15 : 0); q.edgeL.material.opacity = q.edgeR.material.opacity = .5 + f * .4;
  }
  function telegraphs() {
    const t = L.clock;
    for (const q of G.lanes) q.back.visible = q.fill.visible = q.edgeL.visible = q.edgeR.visible = false;
    for (const q of G.circles) q.back.visible = q.fill.visible = false;
    for (let i = 0; i < 2; i++) place(G.rivets, i, 0, -40, 0, 0);
    let surf = null, jetting = false;
    const me = ctx.me;
    if (bouncing() && !S.trans && !L.dead && me.dead <= 0) {       // a ring under your own goblin: where you will come down
      const next = BOUNCE - frac(bounceClock(S.pt) / BOUNCE) * BOUNCE, good = footing(me.x, me.z, S.pt + next), s = 1 + next * .35;
      place(G.land, 0, me.x, .8, me.z, s, 1, s, 0, L.clock * 2, 0); paint(G.land, 0, good ? '#d8fff0' : '#ff2a3a');
    } else place(G.land, 0, 0, -40, 0, 0);
    if (S.move && !S.trans && !L.dead) {
      const key = keyOf(); let nl = 0, nc = 0;
      for (const m of marks()) {
        const f = clamp(S.t / m.t, 0, 1), after = S.t - m.t;
        if (m.shape === 'surf') { if (after < 3) surf = { m, after }; continue; }
        if (S.phase !== 2) continue;
        if (m.jet !== undefined) {
          const i = m.jet === S.ax ? 0 : 1, x = Math.sin(m.jet) * 14.2, z = CZ + Math.cos(m.jet) * 14.2, big = .6 + f * .5 + Math.sin(t * 24) * .1;
          place(G.rivets, i, x, 2.6, z, big, big, big, 0, m.jet, 0); paint(G.rivets, i, Math.sin(t * 20) > 0 ? '#ffffff' : '#ff3a4a');
          if (after >= 0 && after < .4) jetting = true;
        }
        if (after >= 0) continue;
        if (m.shape === 'lane') { if (nl < 4) lane(nl++, m, f, m.jet !== undefined ? '#ff4a8a' : '#ff1f3a', .8); }
        else if (nc < 2) { const q = G.circles[nc++]; q.back.visible = q.fill.visible = true; q.back.position.set(m.x, .82, m.z); q.fill.position.set(m.x, .84, m.z); q.back.scale.setScalar(m.r); q.fill.scale.setScalar(Math.max(.05, m.r * f)); q.fill.material.opacity = .35 + (Math.sin(t * 30) > 0 ? .3 : 0); }
      }
      if (key === 'jets' && jetting) marks().forEach((m, k) => {
        for (let i = 0; i < 18; i++) { const u = frac(i / 18 + (S.t - m.t) * 2.4), d = u * 26, s = .7 + u * 1.3; place(G.jets, k * 18 + i, m.x + Math.sin(m.dir) * d + Math.sin(i * 7 + t * 30) * .5, 1.3 + Math.sin(i * 3 + t * 22) * .5, m.z + Math.cos(m.dir) * d + Math.cos(i * 5 + t * 26) * .5, s, s, s, i, i, 0); }
      });
    }
    if (!jetting && L.jetting) for (let i = 0; i < 36; i++) place(G.jets, i, 0, -40, 0, 0);
    L.jetting = jetting;
    for (let i = 0; i < 40; i++) {
      if (!surf) { place(G.surf, i, 0, -40, 0, 0); continue; }
      const front = 4 + Math.max(0, surf.after) * 10, a = (i / 39 - .5) * 2.3, x = surf.m.x + Math.sin(a) * front, z = surf.m.z + Math.cos(a) * front;
      const inPot = hyp(x, z - CZ) < 14.6, grow = surf.after < 0 ? ramp(surf.after, -surf.m.t, 0) * .8 : 1;
      place(G.surf, i, x, inPot ? .15 + Math.sin(t * 12 + i) * .08 : -40, z, Math.max(.8, front * 2.3 / 40 / 1.5), grow * (.85 + Math.sin(i * 2.7 + t * 9) * .15), 1, 0, a, 0);
    }
    // the slosh darkens the floor before it comes
    if (L.dark && S.phase !== 2) {
      const { w, f } = L.dark;
      if (keyOf() === 'slosh' && S.t < warnTime('slosh')) { const q = G.lanes[0]; q.back.visible = true; q.back.position.set(w.x + Math.sin(w.dir) * w.len / 2, .05, w.z + Math.cos(w.dir) * w.len / 2); q.back.rotation.y = w.dir; q.back.scale.set(w.width + .4, .02, w.len); q.back.material.color.set('#2a0818'); q.back.material.opacity = .55 * f; }
      else L.dark = null;
    }
    // sauce left lying where the fan landed
    for (let i = L.slicks.length - 1; i >= 0; i--) if (L.clock > L.slicks[i].until || S.phase === 2 || S.trans) L.slicks.splice(i, 1);
    for (let i = 0; i < 24; i++) {
      const s = L.slicks[i];
      if (!s) { place(G.slicks, i, 0, -40, 0, 0); continue; }
      const k = clamp((s.until - L.clock) / .5, 0, 1) * ramp(L.clock - (s.until - 3), 0, .2);
      place(G.slicks, i, s.x, .1 + (i % 3) * .012, s.z, k, 1, k * .85, 0, s.turn, 0);
    }
  }

  function markWeak(b, dt) {
    const tg = b.target, open = !L.dead && b.intro <= 0 && !S.trans && S.win > 0;
    if (!open) { tg.visible = false; tg.x = 0; tg.y = -60; tg.z = BZ; tg.r = .1; G.mark.visible = false; L.weakOn = false; flash(false); return; }
    const [x, z] = spot();
    // bouncing goblins may strike at any height of the bounce: the weak point comes to them
    tg.visible = true; tg.x = x; tg.z = z; tg.y = bouncing() ? Math.max(0, ctx.me.y) : 0; tg.r = 2.2; tg.height = 3;
    if (!L.weakOn) { L.weakOn = true; tone(880, 1320, .12, 'triangle', .12); tone(1175, 1760, .14, 'triangle', .12, .1); ctx.floatText(x, 4.2, z, 'HIT THE LADLE!', '#ffe14d'); if (!L.said.hit) { L.said.hit = 1; ctx.toast?.('Bonk whatever the golden arrow points at!'); } }
    G.mark.visible = true; G.mark.position.set(x, S.phase === 2 ? .4 : 0, z);
    if (tg.flashT > (L.flashT ?? 0) + .02) L.flashEnd = L.clock + .09;
    L.flashT = tg.flashT;
    const hurt = L.clock < (L.flashEnd ?? 0);
    G.markArrow.position.y = 3.6 + Math.abs(Math.sin(L.clock * 5)) * .7; G.markArrow.rotation.y = Math.sin(L.clock * 2) * .5; G.markArrow.scale.setScalar(hurt ? 1.3 : .95);
    G.markRing.scale.setScalar(2.4 * (hurt ? 1.14 : 1 + Math.sin(L.clock * 7) * .06)); G.markFill.scale.setScalar(2.4);
    if (Math.random() < dt * 12) { const a = rand(0, TAU); ctx.emit(x + Math.sin(a) * 2.3, .5, z + Math.cos(a) * 2.3, ['#ffe14d', '#fff6c8'], { n: 1, speed: .1, up: 3, g: -1, life: .7, size: .16 }); }
    flash(hurt);
  }
  function flash(on) {
    if (on === !!L.flashed) return;
    L.flashed = on;
    G.ladle.traverse(o => { if (!o.isMesh) return; if (on) { o.userData.was = o.material; o.material = G.flashMat; } else o.material = o.userData.was; });
  }

  /* =====================================================================================================
     THE STORY BEATS (every device, from the same numbers)
     ===================================================================================================== */
  function beats(b) {
    const me = ctx.me;
    if (L.seenPhase !== S.phase) {
      L.seenPhase = S.phase; L.slicks.length = 0; L.drag = null;
      if (S.phase === 2) { ctx.banner('THE BOIL', 'You never stop bouncing', '#ff7a2a'); ctx.say?.(GRANNY, 'Oh no. He has got my good cauldron.', GRAN); talk('p2n', 'Nib', 'DON\'T stop bouncing! Steer for the bubbles!', NIB); tone(70, 300, 1.4, 'sawtooth', .22); ctx.shake(.8); }
      if (S.phase === 3) { ctx.banner('SECONDS MAKE YOU BIG', 'Eat him back!', '#7cffb0'); ctx.say?.(GRANNY, 'Eat him back! Seconds make you BIG!', GRAN); talk('p3n', 'Nib', 'Walk into a scoop! Then roll and FLOP on him!', NIB); tone(200, 60, 1.2, 'sawtooth', .22); ctx.shake(.8); }
    }
    if (S.trans > 0) {
      const tt = TR - S.trans, at = v => L.lastTT < v && tt >= v;
      if (S.phase === 2) {
        if (at(.2)) { tone(60, 700, 1.6, 'sawtooth', .18); ctx.callout('SLUUURP!'); }
        if (at(1.7)) { ctx.shake(1); thud(0, -11, .7); tone(120, 40, 1.2, 'square', .18); }
        if (at(2.6)) { ctx.flash('#ff8a2a'); ctx.shake(.9); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; splatter(Math.sin(a) * 10, CZ + Math.cos(a) * 10, 9, 10); } tone(300, 900, .4, 'sine', .14); }
      } else if (S.phase === 3) {
        if (at(.1)) { ctx.callout('BUUURP!'); tone(130, 45, 1, 'sawtooth', .24); }
        if (at(.7)) { ctx.shake(1); for (let k = 0; k < 20; k++) { const r = rimAt(k * 2); ctx.emit(r.x * .9, .5, r.z, ['#c9761f', '#56506a'], { n: 6, speed: 5, up: 6, size: .4 }); } tone(90, 30, 1.2, 'sawtooth', .26); }
        if (at(2.35)) { thud(S.gx, S.gz, 1); ctx.flash('#ffd9a0'); }
      }
      L.lastTT = tt;
    } else L.lastTT = 0;
    // the sneeze
    if (S.open > 0) {
      const [hx, hz] = [G.body.position.x, G.body.position.z], hy = 11 * G.body.scale.x + 1;
      const at = v => L.lastOpen < v && S.open >= v;
      if (at(.001)) { L.spin = L.spin || 1; tone(400, 900, .5, 'square', .1); }
      if (at(.2)) { ctx.floatText(hx - 3, hy - 2, hz + 4, 'AH...', '#ffffff'); tone(300, 420, .25, 'triangle', .14); }
      if (at(.45)) { ctx.floatText(hx + 2, hy - 1, hz + 4, 'AH...!', '#ffffff'); tone(380, 620, .3, 'triangle', .16); }
      if (at(.76)) {
        ctx.floatText(hx, hy, hz + 5, 'CHOO!', '#ffe14d'); ctx.shake(1); ctx.flash('#fff0d0'); tone(900, 60, .5, 'sawtooth', .26); tone(1400, 200, .25, 'square', .12);
        v1.set(0, 4.5, 7).applyMatrix4(G.body.matrixWorld);
        ctx.emit(v1.x, v1.y, v1.z, ['#c8b8a8', '#3a2a24', '#e89a2a', '#ffffff'], { n: 80, speed: 11, up: 3, size: .3 });
      }
      L.lastOpen = S.open;
    } else L.lastOpen = 0;
    if (S.win > 0) { if (!L.inWin) { L.inWin = true; if (!ctx.isHost()) L.winAge = 0; const [x, z] = spot(); thud(x, z, .6); tone(1600, 500, .25, 'triangle', .14); } }
    else if (L.inWin) { L.inWin = false; L.recover = 1.2; if (!L.dead && !S.trans) { tone(70, 220, .8, 'sawtooth', .2); ctx.shake(.5); } }
    // flops felt by everybody
    if (S.phase === 3 && S.flops > L.seenFlops) { ctx.floatText(S.gx, 6, S.gz, S.flops >= 3 ? 'SPLAT!' : 'BOOF! ' + S.flops + '/3', '#ffe14d'); splatter(S.gx, S.gz, 30, 8); ctx.shake(.6); tone(140, 50, .35, 'square', .18); L.jolt = .5; }
    L.seenFlops = S.flops;
    // move cues, and the sauce the fan leaves
    if (S.move && !S.trans) {
      const key = keyOf(), T = warnTime(key), cross = v => L.cueT < v && S.t >= v;
      if (L.cueSeq !== S.seq) { L.cueSeq = S.seq; L.cueT = -1; }
      if (cross(0)) {
        if (key === 'slam') tone(200, 500, .6, 'triangle', .1);
        if (key === 'fan') tone(120, 260, .7, 'square', .08);
        if (key === 'wave') tone(300, 70, .8, 'sine', .14);
        if (key === 'tongue') tone(600, 300, .5, 'square', .08);
        if (key === 'spit') for (let i = 0; i < 4; i++) tone(180 + i * 30, 260 + i * 20, .1, 'square', .08, i * .13);
        if (key === 'slosh') { ctx.callout('BIG SLOSH!'); tone(60, 200, 1.5, 'sawtooth', .2); }
        if (key === 'pop') tone(700, 1400, .5, 'sine', .1);
        if (key === 'jets') { tone(900, 1600, .8, 'square', .06); }
      }
      if (cross(T * .55) && key === 'slam') ctx.emit(G.ladle.position.x, G.ladle.position.y, G.ladle.position.z, ['#ffffff', '#ffe9a0'], { n: 14, speed: 3, up: 1, g: 0, life: .4, size: .24 });
      if (cross(T)) {
        if (key === 'fan' && S.phase !== 2) for (const m of marks().slice(0, 3)) for (const d of [7, 12.5, 18]) {
          const x = m.x + Math.sin(m.dir) * d, z = m.z + Math.cos(m.dir) * d;
          if (hyp(x, z - CZ) < 12.8 && L.slicks.length < 24) L.slicks.push({ x, z, turn: m.dir, until: L.clock + 3, used: false });
        }
        if (key === 'spit') { if (ctx.isHost() && !L.spat) { L.spat = true; spit(); } tone(300, 120, .2, 'square', .12); }
        if (S.phase !== 2 && key === 'wave') for (const m of marks()) {
          for (let k = 0; k < 18; k++) { const a = k / 18 * TAU, r = (m.inner + m.r) / 2; splatter(m.x + Math.sin(a) * r, m.z + Math.cos(a) * r, 4, 6); }
          ctx.ring(m.x, .1, m.z, '#ffb04a', m.r, .4); ctx.shake(.45); tone(200, 50, .5, 'square', .16);
        }
        if (S.phase === 2) {
          if (key === 'slam') for (const m of marks()) { thud(m.x + Math.sin(m.dir) * (m.len - 2), m.z + Math.cos(m.dir) * (m.len - 2), .7); for (let d = 4; d < m.len; d += 3) splatter(m.x + Math.sin(m.dir) * d, m.z + Math.cos(m.dir) * d, 5, 6); }
          if (key === 'fan') { for (const m of marks()) for (let d = 3; d < m.len; d += 3.5) splatter(m.x + Math.sin(m.dir) * d, m.z + Math.cos(m.dir) * d, 5, 6); tone(200, 60, .3, 'sawtooth', .1); }
          if (key === 'pop') { for (const m of marks()) { splatter(m.x, m.z, 28, 9); ctx.ring(m.x, .6, m.z, '#ffffff', 3, .35); } tone(900, 120, .2, 'square', .18); ctx.shake(.35); }
          if (key === 'jets') { tone(1200, 200, .5, 'sawtooth', .12); ctx.shake(.25); }
          if (key === 'wave') { tone(120, 50, .9, 'sawtooth', .18); ctx.shake(.45); }
        }
      }
      L.cueT = Math.max(L.cueT, S.t);
    }
  }
  // the pop takes the pad out of the floor on the host, for everyone
  function popPads() {
    if (S.phase !== 2 || keyOf() !== 'pop' || S.t < warnTime('pop') || L.popSeq === S.seq) return;
    L.popSeq = S.seq;
    let bits = popped(); for (const i of [S.ax, S.bx]) if (i >= 0 && i <= 9) bits |= 1 << (i | 0);
    S.padMask = padSeed() * 1024 + bits; L.popCycle = Math.floor(padClock(S.pt) / CYC);
  }

  function deathScene(b, dt) {
    const d = b.dead, at = v => L.dead < v && d >= v;
    if (at(.001)) { ctx.banner('HE IS GOING TO...', 'Stand well back', '#ffc83d'); tone(300, 80, 1, 'sawtooth', .22); }
    if (at(.3)) { ctx.floatText(-3, 11, BZ + 6, 'AH...', '#ffffff'); tone(300, 450, .3, 'triangle', .16); }
    if (at(.8)) { ctx.floatText(2, 12, BZ + 6, 'AAH...', '#ffffff'); tone(380, 600, .35, 'triangle', .18); ctx.shake(.5); }
    if (at(1.55)) {
      const c = G.body.position;
      ctx.floatText(c.x, 9, c.z + 6, 'CHOOOO!', '#ffe14d'); ctx.flash('#ffffff'); ctx.shake(1.5); tone(900, 40, 1, 'sawtooth', .3); tone(1400, 100, .5, 'square', .14);
      ctx.emit(c.x, 5, c.z + 2, ['#c9761f', '#e89a2a', '#ff7a2a', '#ffd27a'], { n: 180, speed: 15, up: 10, size: .5, life: 1.3 });
      ctx.emit(c.x, 6, c.z, [CARROT, PEA, '#eacb7a', '#ffffff'], { n: 90, speed: 10, up: 14, size: .45, life: 1.6 });
      ctx.fx?.shock?.(c.x, 4, c.z, '#ffd27a', 10, .6); for (let k = 0; k < 4; k++) ctx.ring(c.x, .2, c.z, ['#ffffff', '#e89a2a'][k % 2], 8 + k * 4, .4 + k * .15);
    }
    // bowls: out of him in a fan, down into neat rows
    for (let i = 0; i < 15; i++) {
      const u = clamp((d - 1.6 - i * .045) / 1.2, 0, 1), col = i % 5, row = i / 5 | 0;
      if (u <= 0) { place(G.bowls, i, 0, -40, 0, 0); continue; }
      const tx = (col - 2) * 2.3, tz = -5 + row * 2.3, e = ease(u);
      place(G.bowls, i, lerp(G.body.position.x, tx, e), lerp(6, .02, e) + Math.sin(u * Math.PI) * 8 + (u >= 1 ? Math.max(0, Math.sin((d - 2.9 - i * .045) * 14)) * Math.max(0, .2 - (d - 2.9 - i * .045) * .5) : 0), lerp(G.body.position.z, tz, e), .9, .9, .9, (1 - e) * 9, (1 - e) * 7, 0);
      if (u >= 1 && at(2.8 + i * .045)) tone(600 + col * 90, 500 + col * 90, .12, 'triangle', .1);
    }
    G.nib.visible = G.gran.visible = true;
    if (d < 1.6) { G.nib.position.set(5.5, 0, 3); G.nib.rotation.y = -2.6; G.gran.position.set(-5.5, 0, 3); G.gran.rotation.y = 2.6; }
    else { G.nib.position.set(3.6, Math.max(0, Math.sin((d - 3.2) * 12)) * (d > 3.2 && d < 4 ? .45 : 0), 3.6); G.nib.rotation.y = -.5; G.gran.position.set(-3.6, 0, 3.6); G.gran.rotation.y = .5; }
    // and one very small king left in the middle
    G.tiny.visible = d > 2.3;
    if (G.tiny.visible) { const k = clamp((d - 2.3) / .6, 0, 1), hic = [3.5, 4.4].reduce((v, x) => Math.max(v, d >= x ? Math.sin(Math.min(1, (d - x) * 4) * Math.PI) : 0), 0); G.tiny.position.set(0, (1 - k) * (1 - k) * 12 + hic * .5, -.4); G.tiny.scale.set(1.5, 1.5 * (1 - hic * .1 + (d > 2.9 && d < 3.1 ? -.2 : 0)), 1.5); }
    if (at(2.82)) { ctx.shake(.4); tone(1800, 600, .3, 'triangle', .16); ctx.ring(G.nib.position.x - 1.5, .1, G.nib.position.z + .5, '#ffe14d', 2.6, .4); }
    if (at(3.5)) { ctx.floatText(0, 2.6, -.4, 'hic.', '#ffffff'); tone(700, 1100, .1, 'square', .16); }
    if (at(3.6)) ctx.say?.(GRANNY, 'My ladle!', GRAN);
    if (at(4.5)) ctx.say?.(GRANNY, 'One pot will never fill that belly. So we ask round.', GRAN);
    L.dead = d;
  }

  /* =====================================================================================================
     ONE FRAME
     ===================================================================================================== */
  function frame(b, dt, isHost) {
    if (!G) return;
    const me = ctx.me;
    L.clock += dt;
    const intro = b.intro > 0, dead = b.dead > 0;
    if (isHost && !L.wasHost) { L.cool = 1; L.side = 3; L.pending = L.clock + 1.5; L.walk.clear(); L.rolls.clear(); L.spat = true; L.winAge = 1; L.poked = true; if (S.phase === 2) me.shieldT = Math.max(me.shieldT ?? 0, 1.2); }
    L.wasHost = isHost;
    if (dead) {
      if (!L.dead) {                                 // everything warned is already gone; put the world back to goblin size
        L.dead = .0001; S.move = 0; S.open = 0; S.win = 0; S.trans = 0; L.slicks.length = 0; L.drag = null; L.recover = 0;
        if (L.grown.size) { me.giant = L.saved.giant; L.grown.clear(); }
        if (L.lifted) { me.y = 0; me.vy = 0; L.lifted = false; }
        G.ladle.traverse(o => { if (o.isMesh) o.material = o.material === G.lamp ? M.glow : M.body; }); L.flashed = false;
      }
      b.invuln = 0;
    } else if (!intro) {
      S.pt += dt;
      if (S.trans > 0) { S.trans = Math.max(0, S.trans - dt); }
      b.invuln = S.trans;
      if (S.move && !S.trans) {
        const prev = S.t; S.t += dt * paceNow();
        judge(prev);
        if (S.phase === 2) popPads();
        if (S.t >= warnTime(keyOf()) + .9 / PACE[S.phase]) { S.move = 0; S.t = 0; }
      }
      if (isHost) {
        if (S.phase === 2 && popped() && Math.floor(padClock(S.pt) / CYC) !== L.popCycle) S.padMask = padSeed() * 1024;
        hostTurn(b, dt);
      } else {
        if (S.win > 0) { S.win = Math.max(0, S.win - dt); L.winAge += dt; }
        if (S.open > 0) S.open = Math.min(.999, S.open + dt / 1.6);
        S.gx += (L.gxTo - S.gx) * Math.min(1, dt * 10); S.gz += (L.gzTo - S.gz) * Math.min(1, dt * 10);
      }
      if (S.phase === 1) talk('p1n', 'Nib', 'He needs a sneeze! Walk circles round the pepper mill!', NIB);
    }
    L.recover = Math.max(0, L.recover - dt); L.jolt = Math.max(0, (L.jolt ?? 0) - dt);

    // the pose: idle, then whatever the move, the window, the change, the entrance or the end adds
    const P = idlePose(L.clock);
    if (S.phase === 3) { P.x = S.gx; P.z = S.gz; P.scale = SMALL; P.turn = Math.atan2(nearest().x - S.gx, nearest().z - S.gz); P.wob = 1.4; P.sq *= 1 + Math.abs(Math.sin(L.clock * 3.2)) * .05; }
    if (dead) {
      if (S.phase !== 3) { P.x = 0; P.z = BZ; P.scale = BIG; }
      deathPose(P, b.dead);
    } else if (intro) {
      const k = clamp((INTRO - b.intro) / INTRO, 0, 1), cue = (v, f) => { if (L.intro < v && k >= v) f(); };
      introPose(P, k); L.snap = true;
      cue(.3, () => talk('in1', GRANNY, 'That is my STEW. Get my ladle out of it.', GRAN)); cue(.88, () => talk('in2', 'Nib', 'It is wearing it as a CROWN, Gran.', NIB));
      cue(.02, () => tone(80, 160, .5, 'square', .12)); cue(.1, () => tone(90, 190, .5, 'square', .12)); cue(.22, () => tone(120, 600, 1.1, 'sine', .14));
      cue(.42, () => { ctx.shake(.6); splatter(POTX, POTZ, 40, 10); tone(60, 200, 1.2, 'sawtooth', .2); });
      cue(.86, () => { ctx.shake(1); thud(0, -12, .8); tone(1800, 500, .4, 'triangle', .18); ctx.floatText(0, 14, BZ, 'CLONK!', '#ffe14d'); });
      if (k > .25 && k < .7 && Math.random() < dt * 30) ctx.emit(lerp(POTX, 0, ramp(k, .6, .9)) + rand(-2, 2), 2, POTZ + rand(-1, 2), ['#c9761f', '#e89a2a', '#ffd27a'], { n: 3, speed: 3, up: 9, size: .36 });
      L.intro = k;
    } else {
      if (S.trans > 0) transPose(P, TR - S.trans);
      else {
        if (S.move) movePose(P, keyOf(), S.t, warnTime(keyOf()));
        if (S.open > 0) sneezePose(P, S.open);
        else if (S.win > 0) windowPose(P, L.winAge, L.clock);
        if (L.recover > 0) { const r = bump(1.2 - L.recover, .3, .6, .8, 1.2); P.mouth += r; P.lean -= .22 * r; P.brow = 1; P.ly = lerp(P.ly, 9, r); P.ry = lerp(P.ry, 9, r); }
      }
      if (L.jolt > 0) { P.sq *= 1 - Math.sin(L.jolt * 2 * Math.PI) * .2; P.roll += Math.sin(L.jolt * 30) * L.jolt * .3; P.eye = .3; }
    }
    applyPose(P, dt);
    if (!intro && !dead) myGoblin(dt);
    const big = me.formT > 0 || me.giant > 0;
    hero.value.set(me.x, me.y + (big ? 1.2 : .8), me.z, intro || dead || me.dead > 0 ? 0 : big ? 2.8 : 1.7);
    scenery(dt, b);
    beats(b);
    telegraphs();
    markWeak(b, dt);
    // steam off the top of him
    if (!dead && !intro && Math.random() < dt * 7) ctx.emit(G.body.position.x + rand(-4, 4) * G.body.scale.x, 9.6 * G.body.scale.y, G.body.position.z + rand(-2, 2) * G.body.scale.x, ['#fff0d8', '#ffd8b0'], { n: 2, speed: .4, up: 2.4, g: -1.4, life: 1.3, size: .34 });
    if (!dead && S.phase === 2 && Math.random() < dt * 8) { const [x, z] = inside(rand(-14, 14), rand(-13, 15), 13.6); ctx.emit(x, .4, z, ['#e89a2a', '#ff7a2a', '#ffd27a'], { n: 2, speed: .5, up: 3, g: 5, life: .6, size: .24 }); }
    // little bits bobbing in the stew
    const boiling = G.wall.visible && S.phase === 2;
    for (let i = 0; i < 30; i++) {
      if (!boiling || dead) { place(G.floaters, i, 0, -40, 0, 0); continue; }
      const a = rnd(i, 91) * TAU + L.clock * .07 * (i % 2 ? 1 : -1), r = 2 + rnd(i, 92) * 12, s = .6 + rnd(i, 93) * .9, u = frac(L.clock * .3 + rnd(i, 94));
      place(G.floaters, i, Math.sin(a) * r, .22 + Math.sin(u * Math.PI) * .2 * s, CZ - 3 + Math.cos(a) * r, s, s * .8, s, L.clock + i, i, 0);
      paint(G.floaters, i, ['#ff8c22', '#8ab83a', '#eacb7a', '#c9761f', '#e89a2a'][i % 5]);
    }
    if (dead) deathScene(b, dt);
  }

  /* =====================================================================================================
     THE FRAMEWORK HOOKS
     ===================================================================================================== */
  function start(b) {
    dispose();
    const stage = stageOf(), me = ctx.me;
    G = { root: new THREE.Group(), own: [], boxes: 0, geo: { box: new THREE.BoxGeometry(1, 1, 1), disc: new THREE.CircleGeometry(1, 40), hoop: new THREE.RingGeometry(.84, 1, 40), edge: new THREE.RingGeometry(.86, 1, 40), lane: new THREE.RingGeometry(1.6, 3.2, 40) } };
    stage.add(G.root);
    G.lit = clearCopy(M.body, THREE.MeshLambertMaterial); G.lit.color.setRGB(1.3, 1.22, 1.12); G.lamp = clearCopy(M.glow, THREE.MeshBasicMaterial);
    G.flashMat = holed(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    G.skyGlow = own(new THREE.MeshBasicMaterial({ vertexColors: true, map: kit.atlas, fog: false }));
    G.skyGlow.onBeforeCompile = M.glow.onBeforeCompile; G.skyGlow.customProgramCacheKey = M.glow.customProgramCacheKey;
    Object.assign(S, { phase: 1, trans: 0, move: 0, t: 0, seq: 0, ax: 0, az: 3, bx: 99, bz: 99, win: 0, allow: 0, open: 0, seed: 0, pt: 0, turns: 0, padMask: 1024, flops: 0, gx: 0, gz: -6 });
    for (const k of Object.keys(L)) delete L[k];
    Object.assign(L, {
      clock: 0, cool: 1.4, deck: [], side: 5, said: {}, dead: 0, intro: 0, snap: true, cur: {}, tick: {}, walk: new Map(), rolls: new Map(), was: new Map(), grown: new Set(), slicks: [], drag: null,
      wasHost: ctx.isHost(), wasDead: false, weakOn: false, flashT: 0, flashEnd: 0, flashed: false, winAge: 0, poked: false, recover: 0, wantPhase: false, lost: 0, pending: 0, clanged: -9,
      hop: 0, lifted: false, lidWas: null, rolled: false, spat: false, popSeq: -1, popCycle: 0, cueSeq: -1, cueT: -1, lastTT: 0, lastOpen: 0, inWin: false, seenPhase: 1, seenFlops: 0, credit: -9, spin: 1, crank: 0, lastTurns: 0, dark: null, jetting: false,
      gxTo: 0, gzTo: -6, hand: { x: 8, y: 2, z: -15 }, lastCrown: { x: 0, y: 11, z: BZ, s: 1 },
      saved: { giant: me.giant ?? 0, y: me.y ?? 0, vy: me.vy ?? 0, shieldT: me.shieldT ?? 0 }
    });
    buildSky(); buildGround(); buildCamp(); buildCauldron();
    G.body = group(G.root, 0, 0, BZ);
    buildBody(G.body); buildFace(); buildLimbs();
    buildMill(); buildFx(); buildToys();
    b.x = 0; b.y = 0; b.z = BZ; b.invuln = 0;
    Object.assign(b.target, { visible: false, x: 0, y: -60, z: BZ, r: .1 });
    // a wide morning: longer sight lines and softer fog than a dungeon floor
    if (stage.fog) { G.fog = [stage.fog.near, stage.fog.far, stage.fog.color.getHex()]; stage.fog.near = 55; stage.fog.far = 175; stage.fog.color.set('#e89a86'); }
    if (stage.background?.isColor) G.background = stage.background.getHex();
    const before = stage.onBeforeRender;
    G.before = before;
    stage.onBeforeRender = (renderer, s, camera, target) => { before?.call(stage, renderer, s, camera, target); if (!camera.isPerspectiveCamera) return; L.aspect = camera.aspect; if (camera.far < 260) { camera.far = 260; camera.updateProjectionMatrix(); } };
    frame(b, 0, false);
  }

  const state = () => [S.phase, r2(S.trans), S.move, r2(S.t), S.seq, S.ax, S.az, S.bx, S.bz, r2(S.win), r2(S.allow), r2(S.open), S.seed, r2(S.pt), r2(S.turns), S.padMask, S.flops, r1(S.gx), r1(S.gz)];
  function apply(b, n) {
    if (!G || !Array.isArray(n) || n.length < 19 || !n.every(Number.isFinite)) return;
    const [phase, trans, move, t, seq, ax, az, bx, bz, win, allow, open, seed, pt, turns, padMask, flops, gx, gz] = n;
    const p = clamp(phase | 0, 1, 3);
    if (p !== S.phase) { S.phase = p; S.trans = clamp(trans, 0, TR); S.pt = pt; S.gx = gx; S.gz = gz; L.hop = Math.floor(bounceClock(pt) / BOUNCE); }
    else { if (Math.abs(trans - S.trans) > .3) S.trans = clamp(trans, 0, TR); if (Math.abs(pt - S.pt) > .3) S.pt = pt; }
    if (seq !== S.seq || (move !== S.move && move !== 0)) { S.move = KEYS[move % 10] ? move : 0; S.t = t; }
    else if (move && S.move && Math.abs(t - S.t) > .3) S.t = t;
    else if (!move && S.move && S.t > warnTime(keyOf()) + .3) { S.move = 0; S.t = 0; }
    if (win <= 0 || Math.abs(win - S.win) > .3) { if (win > 0 && S.win <= 0) L.winAge = Math.max(0, 6 - win); S.win = Math.max(0, win); }
    if (open <= 0 || Math.abs(open - S.open) > .25) S.open = clamp(open, 0, 1);
    Object.assign(S, { seq, ax, az, bx, bz, allow, seed: seed | 0, turns: clamp(turns, -9, 1.5), padMask: Math.max(0, padMask | 0), flops: clamp(flops | 0, 0, 3) });
    L.gxTo = gx; L.gzTo = gz; L.popCycle = Math.floor(padClock(S.pt) / CYC);
  }

  function dispose() {
    if (!G) return;
    const stage = stageOf(), me = ctx.me;
    stage.remove(G.root);
    G.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    Object.values(G.geo).forEach(g => g.dispose());
    G.own.forEach(m => m.dispose());
    if (G.fog && stage.fog) { [stage.fog.near, stage.fog.far] = G.fog; stage.fog.color.setHex(G.fog[2]); }
    if (G.background !== undefined && stage.background?.isColor) stage.background.setHex(G.background);
    stage.onBeforeRender = G.before ?? (() => {});
    if (L.saved) Object.assign(me, L.saved);
    G = null;
  }

  function hud(b) {
    if (!G || b.dead) return '';
    if (b.intro > 0) return 'THE STEW IS STANDING UP';
    if (S.trans > 0) return S.phase === 2 ? 'INTO THE CAULDRON!' : 'WALK INTO A SCOOP';
    if (S.win > 0) return 'HIT THE LADLE!';
    if (S.open > 0) return 'AH... AH...';
    if (S.move && keyOf() === 'slosh' && S.t < warnTime('slosh')) return 'GET OUT OF THE DARK LANE!';
    if (S.phase === 3) return !L.grown.has('me') ? 'WALK INTO A SCOOP: GROW!' : `ROLL-FLOP BY HIM ${Math.min(3, S.flops)}/3`;
    if (S.phase === 2) { if (S.move && keyOf() === 'pop' && S.t < warnTime('pop')) return 'LEAVE THE RED BUBBLE!'; return S.turns < 0 ? 'STAY ON THE BUBBLES' : 'BOUNCE ROUND THE MILL ON THE LID'.slice(0, 32); }
    return S.turns < 0 ? 'MILL JAMMED: DODGE HIM' : 'WALK CIRCLES ROUND THE MILL';
  }

  function camera(b) {
    const aspect = L.aspect ?? 1.6, tall = aspect < 1, wide = aspect > 1.7;
    const k = S.phase === 2 ? (S.trans ? ramp(TR - S.trans, .8, 2.8) : 1) : 0, k3 = S.phase === 3 ? (S.trans ? ramp(TR - S.trans, .8, 2.8) : 1) : 0;
    const k2 = S.phase === 3 ? 1 - k3 : k;
    let dist = lerp(lerp(15.5, 18, k2), 12.5, k3), pitch = lerp(lerp(.45, .68, k2), .64, k3), lift = lerp(lerp(3.3, 2.5, k2), 1.3, k3);
    if (bouncing()) lift -= (ctx.me.y - 2) * .6;            // the eye stays level while the goblin bounces
    // goblin sized and north of him, he would fill the near edge and be cut off: draw back and look down over him
    const south = k3 * clamp(S.gz - ctx.me.z, 0, 7);
    dist += south * 1.35; pitch += south * .035; lift -= south * .12;
    return { dist: dist + (tall ? 7 + 2 * k2 : 0) + (wide ? 1.2 : 0), pitch: pitch + (tall ? .08 : 0), lift, yaw: 0, track: 0 };
  }
  // the entrance and the goodbye have their own camera; returns false the rest of the time
  function shot(b, cam) {
    const tall = cam.aspect < 1;
    if (b.dead > 0) {
      const k = ramp(b.dead, 1.5, 3), far = tall ? 1.55 : 1;
      cam.position.set(lerp(Math.sin(b.dead * .6) * 5, 0, k), lerp(9, 8.5, k) * (tall ? 1.3 : 1), lerp(14 * far, 4 + 12 * far, k));
      cam.lookAt(lerp(G?.body.position.x ?? 0, 0, k), lerp(6, .4, k), lerp(-17, .2, k));
      return true;
    }
    if (b.intro > .5) {                            // the engine keeps this behind your goblin: start on the pot, rise to his face
      const k = clamp((INTRO - b.intro) / (INTRO - .5), 0, 1), back = ramp(k, .45, .9), me = ctx.me;
      cam.position.set(lerp(-5, me.x * .5, back), lerp(7, 8.6, back) + (tall ? 3 : 0), me.z + lerp(13, 18, back) + (tall ? 8 : 0));
      cam.lookAt(lerp(POTX + 2, 0, back), lerp(3, 5.4, back), lerp(POTZ, BZ, back));
      return true;
    }
    return false;
  }

  riders();

  return {
    id: 'gloop', gate: 'slimeking', setPiece: true,
    name: 'The Great Spill', title: 'Stew with ideas, crowned in ladle', color: '#e89a2a', hp: 2400, radius: 3, height: 12, speed: 0, final: false, moves: [],
    deathTime: DEATH, outcomes: ['down'],
    make: () => ({ root: new THREE.Group(), world: true, pose() {} }),
    custom: {
      layout(N) {
        const at = i => (i - (N - 1) / 2) * 1.5, cell = v => Math.floor(v / 1.5 + (N - 1) / 2 + .5);
        return { open: (i, j) => hyp(at(i), at(j) - CZ) <= RAD, start: [cell(0), cell(11)], boss: [cell(0), cell(BZ)] };
      },
      theme: { sky: '#ffb27a', brick: [120, 84, 60], floor: [176, 116, 74], flame: ['#ff8a1e', '#fff0a0'], light: [1, .78, .55], base: [.84, .74, .72], air: ['#ffd27a', '#ffb27a', '#fff0d8'], pattern: 'tiles', wallH: 0, noTorch: true, noOuter: true, leaf: true },
      song: { bpm: 132, wave: 'square', lead: [0, null, 4, 7, null, 4, 0, null, 5, null, 9, 7, null, 4, 2, null, 0, null, 4, 7, null, 12, 11, 9, 7, null, 4, null, 2, null, 0, null], bass: [-12, null, -5, null, -12, null, -5, null, -7, null, 0, null, -5, null, -10, null] },
      start,
      update: (b, dt, isHost) => frame(b, dt, isHost),
      state, apply, dispose, damageIn, camera, shot, hud, danger,
      outcome: () => 'down',
      info: () => ({ phase: S.phase, move: keyOf(), win: S.win, open: S.open, step: S.phase === 3 ? S.flops : clamp(S.turns / 1.5, -1, 1) })
    }
  };
}
