// Shared everyday monsters, the undead and magic bunch. Every one has its own shape, walk and way of attacking.
export function createBaseB(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI, TAU = PI * 2;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = out(clamp((1 - m.strike) * 3.4)), r = ease(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  // how far through a pounce (0..1)
  const arc = m => clamp(1 - m.leap / .45);
  const DARK = '#17121f', WHITE = '#ffffff', CREAM = '#fff6dc', BONE = '#e8dfc4', OLD = '#b8ab8c', IRON = '#8a8ea0', STEEL = '#cfd6e8', GOLD = '#e0ac3c', LEATHER = '#6a4428', WOOD = '#6e4a2c';

  /* ---------- shared shapes ---------- */
  // a rounded lump out of crossed blocks
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .66, d * .72, c, kind], [x, y, z, w * .72, h, d * .68, c, kind], [x, y, z, w * .68, h * .68, d, c, kind], [x, y, z, w * .87, h * .85, d * .86, c, kind]];
  // evenly spaced points on a circle
  const ring = (n, fn, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + turn; return fn(sin(a), cos(a), a, k); });

  /* ---------- what the host's thinking hooks share ---------- */
  const data = m => (m.data ??= {});
  const gap = (m, p) => p ? Math.hypot(p.x - m.x, p.z - m.z) : Infinity;
  const aim = (m, p) => Math.atan2(p.x - m.x, p.z - m.z);
  const free = (ctx, x, z) => !ctx.solid(ctx.toCell(x), ctx.toCell(z));
  const kin = (m, ctx, x, z) => {                 // a small copy that will not copy itself again
    if (!free(ctx, x, z)) { x = m.x; z = m.z; }
    const k = ctx.spawnKin(m, x, z);
    if (k) (k.data ??= {}).kin = true;
  };

  const make = build => color => { const R = kit.rig(), pose = build(R, color); R.done(); return { ...R, pose }; };
  const M = {};
  const mob = (key, name, stats, fits, build, hooks) => { M[key] = { name, stats, fits, rig: make(build), ...(hooks && { hooks }) }; };

  /* =================== bone hound: a ribcage with a lit heart that still wants to play =================== */
  mob('bonehound', 'Bone Hound', { hp: 30, speed: 3.8, reach: 4.5, wind: .6, rest: 1.3, dmg: 10, r: .36, xp: 11, leaper: true, colors: ['#3ad8ff', '#ff4a6a', '#7aff4a'] }, ['dungeon', 'boneyard', 'hourglass', 'mammoth', 'charge', 'titanwalk', 'leviathan'], (R, c) => {
    const body = R.joint(R.root, 0, .77, 0);
    body.scale.setScalar(1.17);
    const spine = [];
    for (let k = 0; k < 4; k++) { const z = .28 - k * .22; spine.push([0, .17, z, .13, .11, .15, BONE, 'bone'], [0, .26, z - .02, .06, .11, .07, OLD, 'bone', -.45]); }
    body.add([...spine, [0, .1, -.04, .07, .07, .66, OLD, 'bone']]);
    for (let k = 0; k < 3; k++) { const z = .28 - k * .16, w = .46 - k * .05, h = .34 - k * .04; for (const s of [-1, 1]) body.add([[s * w / 2, .15 - h / 2, z, .065, h, .07, BONE, 'bone', 0, 0, s * -.12]]); body.add([[0, .14, z, w, .055, .07, BONE, 'bone'], [0, .15 - h, z, w * .62, .055, .07, BONE, 'bone']]); }
    body.add([[0, .11, -.44, .34, .15, .2, BONE, 'bone'], [-.18, .07, -.45, .1, .17, .14, OLD, 'bone'], [.18, .07, -.45, .1, .17, .14, OLD, 'bone'], [-.24, .09, .26, .07, .24, .2, BONE, 'bone', 0, 0, .28], [.24, .09, .26, .07, .24, .2, BONE, 'bone', 0, 0, -.28]]);
    const heart = R.joint(body, 0, -.02, .12); heart.glow([[0, 0, 0, .17, .17, .17, c, 'plain', .6, .7], [0, .03, 0, .09, .2, .09, tint(c, WHITE, .65)]]);
    body.add([[0, .19, .41, .13, .13, .17, OLD, 'bone', -.5], [0, .2, .44, .27, .27, .085, c, 'cloth', -.5], [0, .03, .5, .09, .1, .03, GOLD, 'metal', -.3]]);
    const head = R.joint(body, 0, .31, .53);
    head.add([[0, .08, .03, .4, .27, .28, BONE, 'bone'], [0, .2, .16, .44, .07, .09, OLD, 'bone'], [0, .02, .29, .22, .15, .26, BONE, 'bone'], [0, .09, .42, .11, .06, .03, DARK], [-.11, .1, .172, .12, .1, .02, DARK], [.11, .1, .172, .12, .1, .02, DARK],
      [-.17, .29, -.05, .08, .22, .07, OLD, 'bone', -.45, 0, .4], [.17, .29, -.05, .08, .22, .07, OLD, 'bone', -.45, 0, -.4], [-.08, -.08, .39, .04, .1, .04, CREAM, 'bone'], [.08, -.08, .39, .04, .1, .04, CREAM, 'bone'], [-.095, -.065, .28, .03, .07, .03, CREAM, 'bone'], [.095, -.065, .28, .03, .07, .03, CREAM, 'bone']])
      .glow([[-.11, .1, .19, .065, .065, .012, c], [.11, .1, .19, .065, .065, .012, c]]);
    const jaw = R.joint(head, 0, -.06, .05);
    jaw.add([[0, -.06, .19, .2, .065, .32, OLD, 'bone'], [-.07, 0, .32, .035, .09, .035, CREAM, 'bone'], [.07, 0, .32, .035, .09, .035, CREAM, 'bone'], [-.13, 0, .02, .05, .12, .08, BONE, 'bone'], [.13, 0, .02, .05, .12, .08, BONE, 'bone']])
      .glow([[0, -.02, .2, .08, .02, .24, tint(c, WHITE, .2)]]);
    const legs = [[-.25, -.02, .27], [.25, -.02, .27], [-.22, .04, -.44], [.22, .04, -.44]].map(([x, y, z], k) => {
      const hip = R.joint(body, x, y, z), knee = R.joint(hip, 0, -.31, 0);
      hip.add([[0, 0, 0, .15, .15, .16, OLD, 'bone'], [0, -.16, 0, .105, .3, .115, BONE, 'bone']]);
      knee.add([[0, 0, 0, .12, .1, .12, OLD, 'bone'], [0, -.14, 0, .09, .27, .095, BONE, 'bone'], [0, -.29, .05, .16, .085, .2, BONE, 'bone'], [0, -.31, .17, .11, .04, .05, DARK]]);
      return { hip, knee, front: k < 2, side: k % 2 };
    });
    const tail = R.joint(body, 0, .17, -.54);
    tail.add([[0, .02, -.07, .075, .075, .13, BONE, 'bone', .35], [0, .07, -.19, .065, .065, .11, OLD, 'bone', .5]]);
    tail.add([[0, .13, -.3, .055, .055, .11, BONE, 'bone', .7], [0, .21, -.35, .05, .1, .05, OLD, 'bone', -.4]]).glow([[0, .31, -.39, .08, .12, .08, c, 'plain', .5, .7]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.3, air = m.leap > 0, p = arc(m), w = ease(clamp(m.wind)), ph = m.id * 1.7, idle = 1 - a;
      for (const l of legs) {
        const q = g + (l.front ? 0 : PI) + l.side * .7;
        const rest = l.front ? .1 : -.45, restK = l.front ? -.18 : .72;
        if (air) { l.hip.rotation.x = l.front ? mix(-1.25, -.55, p) : mix(1.1, .35, p); l.knee.rotation.x = l.front ? -.2 : mix(.3, 1.1, p); continue; }
        l.hip.rotation.x = rest + sin(q) * .8 * a + (l.front ? -w * 1.05 : -w * .3) + (m.strike > 0 ? (l.front ? .3 : .4) * m.strike : 0);
        l.knee.rotation.x = restK + clamp(cos(q)) * (l.front ? -1.1 : 1) * a + (l.front ? w * 1.15 : w * .6);
      }
      // a scratch behind the ear, now and then, when nothing is happening
      const scratch = !air && a < .2 && w <= 0 && m.strike <= 0 && sin(t * .7 + ph) > .9;
      if (scratch) { legs[3].hip.rotation.x = -1.35 + sin(t * 22) * .25; legs[3].knee.rotation.x = .5 + sin(t * 22 + 1) * .3; }
      body.position.set(sin(t * 48) * .02 * w, .77 + (air ? sin(p * PI) * .95 : abs(sin(g)) * .1 * a) + sin(t * 3 + ph) * .008 - w * .07, air ? 0 : -w * .1);
      body.rotation.set(air ? mix(-.38, .32, p) : sin(g + 1.3) * .13 * a + w * .24 - (m.strike > 0 ? m.strike * .2 : 0), 0, sin(g) * .03 * a + (scratch ? .12 : 0));
      head.position.y = .31 + (air ? 0 : sin(g + .6) * .03 * a - w * .08);
      head.rotation.set(air ? mix(-.3, .2, p) : swing(m, sin(g + .6) * .1 * a + sin(t * 1.3 + ph) * .06 * idle, -.3, .35), sin(t * .8 + ph) * .28 * idle * (1 - w), scratch ? .5 : sin(t * .55 + ph) * .16 * idle * (1 - w));
      jaw.rotation.x = air ? mix(.95, .15, p * p) : swing(m, .12 + abs(sin(t * 6 + ph)) * .14, .7 + sin(t * 40) * .08 * w, .02);
      tail.rotation.set(w * .65 + (air ? -.3 : sin(g) * .15 * a), sin(t * (9 - a * 3) + ph) * .55 * (1 - w) * (air ? 0 : 1), 0);
      heart.scale.setScalar(1 + abs(sin(t * (3 + w * 9) + ph)) * .18 + w * .45);
    };
  }, {
    death(m, ctx) {                               // some bones shake themselves back into a puppy
      const d = data(m);
      if (d.kin || !(m.elite || m.id % 3 === 0)) return;
      kin(m, ctx, m.x, m.z);
      ctx.emit(m.x, m.y + .4, m.z, [BONE, '#8ae8ff'], { n: 14, speed: 3, up: 3 }); ctx.tone(420, 880, .18, 'square', .07);
    }
  });

  /* =================== gargoyle: perches like a statue, comes down like a rockslide =================== */
  mob('gargoyle', 'Gargoyle', { hp: 80, speed: 2.2, reach: 4.8, wind: .85, rest: 1.9, dmg: 15, r: .48, xp: 19, leaper: true, colors: ['#ffb02e', '#3affc8', '#ff3a6a'] }, ['dungeon', 'cathedral', 'chess', 'shrine', 'kites', 'titanwalk', 'pinball'], (R, c) => {
    const stone = '#8a8796', dark = '#5c596a', light = '#aaa7b4', moss = '#5e8a48', skin = tint(c, '#4a4458', .55), bone = tint(c, dark, .75);
    const hips = R.joint(R.root, 0, .62, -.08);
    hips.add([[0, .02, 0, .46, .26, .36, dark, 'stone'], [0, -.1, .19, .2, .26, .05, stone, 'crack']]);
    const legs = [-1, 1].map(s => {
      const l = R.joint(hips, s * .25, -.02, 0);
      l.add([[s * .02, -.11, .06, .22, .34, .24, stone, 'stone', -.65], [s * .02, -.34, .03, .14, .3, .15, dark, 'stone', .55], [s * .03, -.52, .12, .25, .11, .32, stone, 'stone'],
        [s * .03 - .065, -.545, .31, .07, .065, .1, BONE, 'bone'], [s * .03 + .065, -.545, .31, .07, .065, .1, BONE, 'bone']]);
      return l;
    });
    const chest = R.joint(hips, 0, .12, .02);
    chest.add([[0, .17, 0, .5, .36, .38, dark, 'stone'], [0, .42, -.02, .76, .3, .46, stone, 'stone'], [-.18, .39, .22, .3, .22, .08, light, 'stone'], [.18, .39, .22, .3, .22, .08, light, 'stone'],
      [0, .58, -.24, .1, .22, .12, light, 'stone', -.6], [0, .38, -.29, .09, .18, .11, light, 'stone', -.85], [0, .2, -.24, .08, .13, .09, light, 'stone', -1.1], [-.24, .585, -.06, .3, .06, .3, moss, 'leaf', 0, .3]])
      .glow([[0, .17, .2, .14, .2, .012, c, 'rune'], [.23, .42, .265, .03, .16, .012, c, 'plain', 0, 0, .5], [.2, .3, .24, .09, .025, .012, c]]);
    const head = R.joint(chest, 0, .62, .2);
    head.add([[0, .08, .02, .37, .31, .32, stone, 'stone'], [0, .19, .16, .43, .1, .11, dark, 'stone'], [0, 0, .21, .27, .15, .16, light, 'stone'], [-.25, .08, -.04, .17, .08, .06, stone, 'stone', 0, -.3, -.45], [.25, .08, -.04, .17, .08, .06, stone, 'stone', 0, .3, .45],
      [-.19, .29, -.02, .1, .2, .1, BONE, 'bone', 0, 0, .65], [.19, .29, -.02, .1, .2, .1, BONE, 'bone', 0, 0, -.65], [-.3, .43, -.09, .065, .2, .065, BONE, 'bone', -.55, 0, .1], [.3, .43, -.09, .065, .2, .065, BONE, 'bone', -.55, 0, -.1],
      [-.07, -.03, .295, .04, .09, .03, CREAM, 'bone'], [.07, -.03, .295, .04, .09, .03, CREAM, 'bone']])
      .glow([[-.095, .115, .185, .11, .055, .012, c, 'plain', 0, 0, -.3], [.095, .115, .185, .11, .055, .012, c, 'plain', 0, 0, .3]]);
    const jaw = R.joint(head, 0, -.07, .1);
    jaw.add([[0, -.045, .1, .24, .07, .2, dark, 'stone'], [-.09, .01, .19, .035, .07, .03, CREAM, 'bone'], [.09, .01, .19, .035, .07, .03, CREAM, 'bone']]).glow([[0, -.004, .09, .16, .012, .15, shade(c, .7)]]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(chest, s * .47, .46, .02);
      a.add([[0, .02, 0, .26, .22, .28, light, 'stone'], [s * .03, -.21, 0, .2, .4, .22, stone, 'stone'], [s * .08, -.38, -.13, .08, .08, .18, BONE, 'bone', .3], [s * .03, -.56, .07, .22, .4, .22, dark, 'crack', -.3], [s * .03, -.82, .16, .29, .2, .3, stone, 'stone'],
        [s * .03 - .075, -.9, .33, .07, .08, .11, BONE, 'bone'], [s * .03 + .075, -.9, .33, .07, .08, .11, BONE, 'bone']]);
      return a;
    });
    const wings = [-1, 1].map(s => {
      const w = R.joint(chest, s * .24, .46, -.22), tip = R.joint(w, s * .56, .24, 0);
      w.add([[s * .28, .12, 0, .64, .09, .1, bone, 'bone', 0, 0, s * .4], [s * .24, -.07, -.015, .42, .3, .035, skin, 'scale', 0, 0, s * .4], [s * .56, .31, 0, .06, .14, .06, BONE, 'bone', 0, 0, s * -.3]]);
      tip.add([[s * .24, -.03, 0, .54, .065, .075, bone, 'bone', 0, 0, s * -.25], [s * .14, -.23, 0, .05, .4, .05, bone, 'bone', 0, 0, s * .15], [s * .36, -.3, 0, .045, .46, .045, bone, 'bone', 0, 0, s * .35], [s * .24, -.2, -.015, .28, .34, .028, skin, 'scale', 0, 0, s * -.2], [s * .42, -.24, -.02, .15, .34, .022, skin, 'scale', 0, 0, s * .2], [s * .52, -.09, 0, .06, .14, .06, BONE, 'bone', 0, 0, s * .9]]);
      return { w, tip, s };
    });
    const tail = R.joint(hips, 0, -.02, -.18);
    tail.add([[0, -.08, -.13, .14, .14, .3, stone, 'stone', -.55], [0, -.24, -.34, .1, .1, .3, dark, 'stone', -.45], [0, -.31, -.54, .22, .05, .22, light, 'stone', 0, .785]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, ph = m.id * 2.3, air = m.leap > 0, p = arc(m), w = ease(clamp(m.wind)), idle = (1 - a) * (1 - w);
      const hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      // stone-still, then a sudden snap of the head
      const look = [-.5, 0, .55, .1, -.15, 0][Math.floor(t * .8 + ph) % 6], twitch = clamp(sin(t * 1.3 + ph) * 8 - 7);
      const lean = air ? .55 : swing(m, .34 + sin(g * 2) * .1 * a + sin(t * 1.8 + ph) * .012, -.3, .82);
      hips.position.y = .62 + (air ? sin(p * PI) * 1.05 : abs(sin(g)) * .1 * a) - (m.strike > 0 ? hit * .14 : 0) + w * .03;
      hips.rotation.x = sin(g) * .08 * a;
      chest.rotation.x = lean; head.rotation.set(-lean * .7 + swing(m, 0, -.4, .2), look * idle, w * sin(t * 30) * .05);
      jaw.rotation.x = air ? .7 : swing(m, .05, .75, .45);
      legs.forEach((l, k) => { l.rotation.x = air ? mix(.8, -.3, p) : sin(g + PI + k * .5) * .55 * a + swing(m, 0, .12, -.25); l.rotation.z = (k ? 1 : -1) * w * .1; });
      arms.forEach((arm, k) => {
        const s = k ? 1 : -1;                                     // knuckle lope: both fists together
        const x = air ? mix(-2.6, -.55, p * p) : swing(m, sin(g + k * .45) * .65 * a, -2.45, -.55);
        arm.rotation.set(x - lean, 0, s * (air ? .2 : swing(m, .04, .55, .1)));
      });
      for (const { w: wg, tip, s } of wings) {
        const flap = air ? sin(t * 26) * .45 : 0, spread = air ? 1 : swing(m, twitch * .35 * idle, 1, .15);
        wg.rotation.set(-lean * .5, s * mix(.55 - w * .2, .12, spread) + s * (m.strike > 0 ? hit * .7 : 0), s * (mix(.3 + sin(g * 2) * .14 * a, .42, spread) + flap));
        tip.rotation.z = -s * (mix(1.55, .12, spread) - flap * .8);
      }
      tail.rotation.set(air ? .7 : w * .45 - hit * .3, sin(t * 1.4 + ph) * .3 + sin(g) * .25 * a, 0);
    };
  }, {
    every: 1,
    act(m, ctx) {                                   // badly hurt, it turns to solid stone once and knits itself together
      const d = data(m);
      if (d.slept || m.hp > m.max * .45) return;
      d.slept = true; ctx.heal(m, m.max * .25);
      ctx.emit(m.x, m.y + 1, m.z, ['#aaa7b4', '#ffffff'], { n: 26, speed: 2.5, up: 3 }); ctx.tone(110, 70, .6, 'square', .1);
    },
    death(m, ctx) {                                 // and falls apart on whoever is standing too close
      ctx.warn({ x: m.x, z: m.z, r: 1.7, time: .8, color: '#c8c4d8', dmg: 9, knock: 9 });
      ctx.emit(m.x, m.y + 1.2, m.z, ['#8a8796', '#5c596a'], { n: 24, speed: 4, up: 3 }); ctx.tone(150, 40, .4, 'sawtooth', .12);
    }
  });

  /* =================== wraith: an empty hood, two lights and a very long scythe =================== */
  mob('wraith', 'Chain Wraith', { hp: 40, speed: 2.5, reach: 2, wind: .8, rest: 1.5, dmg: 13, r: .38, xp: 15, weave: true, colors: ['#4affd0', '#b07aff', '#ff5a4a'] }, ['dungeon', 'sleeper', 'library', 'moon', 'blades', 'mirror', 'railway', 'stairs'], (R, c) => {
    const robe = tint('#38304e', c, .025), hood = tint('#50446e', c, .045), deep = tint('#241e36', c, .02), body = R.joint(R.root, 0, .98, 0);
    body.add([[0, .06, 0, .42, .46, .3, robe, 'cloth'], [0, .3, -.02, .62, .18, .34, robe, 'cloth'], [-.33, .34, 0, .24, .09, .4, hood, 'cloth', 0, 0, .4], [.33, .34, 0, .24, .09, .4, hood, 'cloth', 0, 0, -.4], [0, -.24, 0, .34, .24, .24, deep, 'cloth'],
      [0, .09, .155, .2, .3, .012, DARK], [0, -.12, .155, .38, .06, .03, IRON, 'metal'], [.09, -.22, .16, .07, .1, .03, IRON, 'metal'], [0, .36, .17, .14, .09, .03, GOLD, 'metal']])
      .glow([[0, .17, .17, .15, .025, .012, c], [0, .09, .17, .17, .025, .012, c], [0, .01, .17, .12, .025, .012, c]]);
    const head = R.joint(body, 0, .46, .03);
    head.add([[0, .2, -.06, .46, .42, .36, hood, 'cloth'], [0, .45, -.12, .3, .15, .28, hood, 'cloth', -.35], [0, .52, -.29, .17, .11, .2, deep, 'cloth', -.8], [-.2, .17, .14, .09, .38, .1, hood, 'cloth', 0, 0, -.08], [.2, .17, .14, .09, .38, .1, hood, 'cloth', 0, 0, .08], [0, .38, .15, .42, .1, .11, hood, 'cloth'], [0, .18, .125, .32, .3, .02, DARK], [0, .06, .14, .12, .035, .012, OLD, 'bone']]);
    const eyes = R.joint(head, 0, .21, .15);
    eyes.glow([[-.075, 0, 0, .085, .045, .012, c, 'plain', 0, 0, -.3], [.075, 0, 0, .085, .045, .012, c, 'plain', 0, 0, .3]]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(body, s * .35, .25, 0);
      a.add([[s * .02, -.13, 0, .17, .3, .19, robe, 'cloth'], [s * .03, -.32, .02, .25, .17, .27, hood, 'cloth'], [s * .03, -.45, .03, .13, .06, .13, IRON, 'metal'], [s * .03, -.53, .05, .09, .12, .08, BONE, 'bone'], [s * .03 - .04, -.62, .08, .025, .09, .025, BONE, 'bone'], [s * .03 + .04, -.62, .08, .025, .09, .025, BONE, 'bone']]);
      const chain = R.joint(a, s * .08, -.45, -.02);
      chain.add([0, 1, 2, 3].map(k => [0, -.05 - k * .085, 0, k % 2 ? .025 : .085, .11, k % 2 ? .085 : .025, k % 2 ? '#6a6e80' : IRON, 'metal']));
      chain.add([[0, -.42, 0, .13, .1, .13, '#4a4e60', 'metal']]);
      return { a, chain, s };
    });
    const scythe = R.joint(arms[0].a, -.03, -.54, .08);
    scythe.add([[0, .2, 0, .07, 1.56, .07, WOOD, 'bark'], [0, 0, 0, .09, .22, .09, LEATHER, 'cloth'], [0, .99, 0, .16, .15, .16, BONE, 'bone'], [0, .98, .16, .055, .17, .26, STEEL, 'metal'], [0, .93, .4, .045, .13, .28, STEEL, 'metal', .35], [0, .81, .6, .035, .09, .2, STEEL, 'metal', .75], [0, 1.08, -.11, .04, .07, .16, IRON, 'metal', -.5]])
      .glow([[0, .9, .22, .02, .03, .34, c, 'plain', .12], [0, .83, .47, .018, .03, .25, c, 'plain', .5], [0, .99, .085, .09, .05, .012, c]]);
    const tatters = [[0, .13, .2], [PI, -.14, .24], [-PI / 2, 0, .18], [PI / 2, 0, .18]].map(([a, z, w], k) => {
      const j = R.joint(body, sin(a) * .15, -.32, k < 2 ? z : 0);
      j.add([[0, -.14, 0, k < 2 ? .28 : .07, .32, k < 2 ? .07 : .2, k % 2 ? robe : hood, 'cloth'], [k < 2 ? -.07 : 0, -.37, 0, k < 2 ? .1 : .05, .17, k < 2 ? .05 : .09, deep, 'cloth'], [k < 2 ? .08 : 0, -.33, k < 2 ? 0 : .06, k < 2 ? .08 : .05, .1, .05, deep, 'cloth']]);
      return j;
    });
    const souls = R.joint(body, 0, 0, 0);
    ring(3, (x, z, a, k) => souls.glow([[x * .68, k * .16 - .16, z * .68, .09, .09, .09, c, 'plain', .7, .7], [x * .68, k * .16 - .06, z * .68, .045, .09, .045, tint(c, WHITE, .6)]]));
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), ph = m.id * 1.9, hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      body.position.set(swing(m, sin(t * 1.3 + ph) * .04, -.12, .12), 1 + sin(t * 2.1 + ph) * .08 + w * .2 - hit * .14, swing(m, 0, -.18, .42));
      body.rotation.set(swing(m, a * .28 + sin(t * 2.1 + ph - 1) * .03, -.2, .42), swing(m, 0, -.55, .75), sin(t * 1.3 + ph) * .05);
      head.rotation.set(swing(m, sin(t * 1.6 + ph) * .05, -.1, -.2), swing(m, sin(t * .7 + ph) * .3, .7, -.55), sin(t * .9 + ph) * .1);
      eyes.scale.setScalar(1 + w * .7 + (hit ? .5 : 0));
      const [r, l] = arms;                                    // the right hand reaps, the left one claws
      r.a.rotation.set(swing(m, -.55 + sin(t * 2.1 + ph) * .07, -2.3, -1.3), swing(m, 0, -.2, .35), swing(m, -.22, -1.25, .55));
      scythe.rotation.set(swing(m, .55 + a * .25, 1.9, 1.35), 0, swing(m, -.12, .25, .9));
      l.a.rotation.set(swing(m, -.55 + sin(t * 2.1 + ph + 2) * .1 - a * .2, -1.5, -.35), 0, swing(m, .25, .9, .55));
      for (const { a: arm, chain, s } of arms) chain.rotation.set(-arm.rotation.x * .65 + a * .55 + sin(t * 2.6 + s + ph) * .18, 0, -arm.rotation.z * .6 + sin(t * 2 + s * 2) * .15 + s * hit * .6);
      tatters.forEach((j, k) => { j.rotation.x = -body.rotation.x * .5 + a * .6 + sin(t * 3.4 + k * 1.7 + ph) * .2 + (k < 2 ? (k ? 1 : -1) * w * .35 : 0); j.rotation.z = sin(t * 2.7 + k + ph) * .14 + (k > 1 ? (k === 2 ? -1 : 1) * (w * .5 + hit * .3) : 0); });
      souls.rotation.y = t * (1.4 + w * 8); souls.scale.setScalar(1 - w * .4 + hit * .6); souls.position.y = sin(t * 2.6 + ph) * .1 + w * .2;
    };
  }, {
    every: 5,
    act(m, ctx, p) {                                 // it sinks into nothing and seeps out again next to you
      const d = gap(m, p);
      if (d < 4 || d > 14) return;
      const n = (data(m).n = (data(m).n ?? 0) + 1);
      for (let k = 0; k < 6; k++) {
        const a = n * 2.4 + k * 1.05, x = p.x + sin(a) * 2.8, z = p.z + cos(a) * 2.8;
        if (!free(ctx, x, z)) continue;
        ctx.emit(m.x, m.y + 1, m.z, ['#2a2440', '#8a7ac8'], { n: 18, speed: 2.5 });
        m.x = x; m.z = z; m.face = aim(m, p);
        ctx.emit(x, m.y + 1, z, ['#2a2440', '#4affd0'], { n: 18, speed: 2.5 }); ctx.tone(700, 160, .3, 'sine', .09);
        break;
      }
    }
  });

  /* =================== banshee: all hair, gown and lungs =================== */
  mob('banshee', 'Banshee', { hp: 36, speed: 2.3, reach: 1.8, wind: .85, rest: 1.7, dmg: 10, r: .34, xp: 15, colors: ['#4ad8d0', '#9a80ff', '#7ad860'] }, ['sleeper', 'cathedral', 'lighthouse', 'charge', 'eyes', 'mirror', 'railway', 'wedding'], (R, c) => {
    const gown = tint(c, '#2a2a50', .3), pale = tint(c, '#d8f0ea', .45), skin = '#d8ece4', hair = tint(c, WHITE, .72), body = R.joint(R.root, 0, 1.17, 0);
    body.add([[0, .04, 0, .29, .36, .2, gown, 'cloth'], [0, .19, 0, .38, .12, .23, gown, 'cloth'], [0, .27, .01, .19, .08, .19, skin], [0, -.11, 0, .33, .07, .23, pale, 'cloth'], [0, -.22, 0, .33, .18, .24, gown, 'cloth']]).glow([[0, .14, .122, .07, .09, .012, c, 'plain', 0, 0, .785]]);
    const skirt = R.joint(body, 0, -.28, 0), train = R.joint(skirt, 0, -.34, -.04);
    skirt.add([[0, -.1, 0, .39, .24, .29, gown, 'cloth'], [0, -.27, -.02, .36, .14, .27, shade(gown, .85), 'cloth']]);
    // torn strips of different lengths, so the hem never reads as a solid bell
    ring(7, (x, z, a, k) => { const long = .2 + (k * 7 % 5) * .075; skirt.add([[x * .21, -.18 - long / 2, z * .16 - .01, .15, long, .045, k % 3 ? gown : pale, 'cloth', z * -.3, a, 0], [x * (.23 + long * .22), -.2 - long, z * (.18 + long * .15), .055, .13, .03, k % 2 ? pale : shade(gown, .8), 'cloth', z * -.4, a, 0]]); });
    train.add([[0, -.08, -.06, .26, .2, .2, shade(gown, .85), 'cloth', .35], [0, -.22, -.17, .17, .18, .14, pale, 'cloth', .6], [0, -.33, -.3, .09, .15, .09, pale, 'cloth', .9]]).glow([[0, -.39, -.42, .07, .07, .11, c, 'plain', .9]]);
    const head = R.joint(body, 0, .33, .02);
    head.add([[0, .15, 0, .3, .31, .27, skin], [-.072, .17, .137, .09, .11, .012, DARK], [.072, .17, .137, .09, .11, .012, DARK], [0, .31, -.02, .37, .1, .34, hair, 'fur'], [-.18, .08, .04, .08, .44, .14, hair, 'fur', 0, 0, -.1], [.18, .08, .04, .08, .44, .14, hair, 'fur', 0, 0, .1], [0, .16, -.16, .36, .36, .08, hair, 'fur'], [.07, .27, .14, .14, .06, .03, hair, 'fur', 0, 0, -.35], [0, .37, .12, .2, .035, .04, GOLD, 'metal']])
      .glow([[-.072, .155, .146, .035, .035, .01, WHITE], [.072, .155, .146, .035, .035, .01, WHITE], [-.072, .075, .14, .03, .09, .01, c], [.072, .065, .14, .03, .11, .01, c]]);
    const mouth = R.joint(head, 0, .055, .14);
    mouth.add([[0, -.03, 0, .12, .09, .014, DARK], [0, -.1, -.02, .16, .055, .05, skin]]);
    const locks = [-1, 0, 1].map(k => {
      const j = R.joint(head, k * .13, k ? .24 : .32, -.16);
      j.add([[k * .03, 0, -.14, .13, .11, .3, hair, 'fur'], [k * .07, .02, -.39, .09, .09, .24, hair, 'fur']]).glow([[k * .1, .06, -.56, .06, .06, .15, c, 'plain', -.3]]);
      return { j, k };
    });
    const arms = [-1, 1].map(s => {
      const a = R.joint(body, s * .22, .18, 0);
      a.add([[s * .02, -.13, 0, .075, .28, .075, skin], [s * .03, -.11, -.03, .15, .23, .12, pale, 'cloth'], [s * .03, -.36, .01, .058, .22, .062, skin], [s * .03, -.51, .03, .11, .09, .06, skin], [s * .03 - .035, -.62, .06, .026, .14, .026, pale], [s * .03 + .035, -.62, .06, .026, .14, .026, pale]]);
      return a;
    });
    // the scream itself: rings of sound pouring out of her
    const waves = [0, 1].map(k => { const j = R.joint(head, 0, .04, .22); ring(8, (x, y, a) => j.glow([[x * .3, y * .3, 0, .13 - (k % 2) * .03, .024, .02, k ? WHITE : tint(c, WHITE, .25), 'plain', 0, 0, -a]])); return j; });
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), ph = m.id * 2.1, s2 = m.strike, hit = s2 > 0 ? 1 - ease(clamp((1 - s2 - .42) / .58)) : 0;
      const tremble = sin(t * 55) * .025 * (w * w + hit);
      body.position.set(tremble + sin(t * .9 + ph) * .05, 1.17 + sin(t * 1.9 + ph) * .09 + w * .2, swing(m, 0, -.22, .36));
      body.rotation.set(swing(m, .1 * a + .03, -.34, .34), sin(t * .8 + ph) * .14 * (1 - w), sin(t * 1.3 + ph) * .06);
      head.rotation.set(swing(m, sin(t * 1.2 + ph) * .08, -.5, .06), sin(t * .6 + ph) * .25 * (1 - w) * (1 - a), sin(t * 1.5 + ph) * .14 * (1 - w) + tremble * 2);
      mouth.scale.set(swing(m, 1, 1.35, 2), swing(m, .6 + abs(sin(t * 2 + ph)) * .25, 2.1, 2.9), 1);
      for (const { j, k } of locks) { j.rotation.x = swing(m, .34 - a * .26, 1.25, -.05) + sin(t * 3.2 + k * 1.9 + ph) * (.2 - w * .1) + sin(t * 40 + k * 2) * .08 * hit; j.rotation.y = -k * swing(m, .12, .45, .55) + sin(t * 2.4 + k * 3 + ph) * .14; j.scale.z = 1 + w * .3 + hit * .15; }
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.set(swing(m, -.35 - a * .7 + sin(t * 1.9 + k * 2 + ph) * .14, -.7, .75), 0, s * swing(m, .3 + sin(t * 1.4 + k + ph) * .1, 2.15, 1.05)); });
      skirt.rotation.set(a * .42 + sin(t * 2.2 + ph) * .08 - body.rotation.x * .6, 0, sin(t * 1.7 + ph) * .08);
      train.rotation.set(a * .5 + sin(t * 3 + ph) * .2 + w * .3, sin(t * 2 + ph) * .25, sin(t * 2.5 + ph) * .14);
      waves.forEach((j, k) => {
        const q = (1 - s2) * 1.5 - k * .3; j.visible = s2 > 0 && q > 0 && q < 1.1;
        j.scale.setScalar(.35 + q * 1.8); j.position.z = .22 + q * .75;
      });
    };
  }, {
    every: 6,
    act(m, ctx, p) {                                 // a scream that rolls outward: hugging her is the safe spot
      if (gap(m, p) > 6) return;
      ctx.warn({ x: m.x, z: m.z, r: 3.8, width: 1.5, time: 1.2, fx: 'wave', color: '#a8fff2', dmg: 9, knock: 13 });
      ctx.emit(m.x, m.y + 1.6, m.z, ['#ffffff', '#8fe8e0'], { n: 16, speed: 3 }); ctx.tone(600, 1500, 1, 'sawtooth', .05);
    }
  });

  /* =================== lich: reads while it kills you =================== */
  mob('lich', 'Lich', { hp: 70, speed: 1.7, reach: 9, wind: 1, rest: 2.3, dmg: 13, r: .42, xp: 22, ranged: '#4affb8', colors: ['#3affb0', '#4aa8ff', '#ff7a3a'] }, ['dungeon', 'library', 'boneyard', 'wedding', 'stairs'], (R, c) => {
    const robe = tint('#48286a', c, .03), deep = tint('#2c1846', c, .025), body = R.joint(R.root, 0, .16, 0);
    body.add([[0, .16, 0, .74, .26, .56, robe, 'cloth'], [0, .03, 0, .8, .07, .62, GOLD, 'metal'], [0, .42, 0, .58, .3, .44, robe, 'cloth'], [0, .72, 0, .42, .34, .3, deep, 'cloth'], [0, .98, 0, .5, .22, .34, robe, 'cloth'], [0, .6, .235, .15, .76, .02, shade(c, .6), 'cloth'], [0, .72, 0, .5, .09, .38, LEATHER, 'cloth'], [0, .72, .2, .13, .13, .05, BONE, 'bone'],
      [0, .91, .165, .2, .22, .012, DARK], [0, .96, .178, .2, .04, .02, BONE, 'bone'], [0, .87, .178, .15, .04, .02, BONE, 'bone'],
      [-.34, 1.09, 0, .3, .13, .4, GOLD, 'metal', 0, 0, .34], [.34, 1.09, 0, .3, .13, .4, GOLD, 'metal', 0, 0, -.34], [-.44, 1.19, 0, .1, .18, .1, BONE, 'bone', 0, 0, .7], [.44, 1.19, 0, .1, .18, .1, BONE, 'bone', 0, 0, -.7],
      [0, 1.3, -.17, .58, .46, .06, deep, 'cloth', -.22], [-.29, 1.5, -.2, .09, .24, .05, GOLD, 'metal', -.22, 0, .25], [.29, 1.5, -.2, .09, .24, .05, GOLD, 'metal', -.22, 0, -.25]])
      .glow([[0, .9, .19, .055, .08, .012, c], [0, .38, .252, .08, .1, .012, c, 'rune']]);
    const head = R.joint(body, 0, 1.13, .03);
    head.add([[0, .18, 0, .31, .3, .29, BONE, 'bone'], [-.075, .19, .147, .095, .085, .012, DARK], [.075, .19, .147, .095, .085, .012, DARK], [0, .11, .147, .035, .055, .012, DARK], [-.11, .08, .148, .055, .04, .012, '#6a5a50'], [.11, .08, .148, .055, .04, .012, '#6a5a50'],
      [0, .35, 0, .35, .07, .33, IRON, 'metal'], [0, .46, .14, .07, .18, .04, GOLD, 'metal'], [-.13, .43, .12, .055, .13, .045, GOLD, 'metal', 0, 0, .25], [.13, .43, .12, .055, .13, .045, GOLD, 'metal', 0, 0, -.25], [-.16, .44, -.08, .05, .15, .05, GOLD, 'metal', 0, 0, .35], [.16, .44, -.08, .05, .15, .05, GOLD, 'metal', 0, 0, -.35], [0, .45, -.14, .05, .16, .04, GOLD, 'metal']])
      .glow([[-.075, .19, .156, .045, .045, .012, c], [.075, .19, .156, .045, .045, .012, c], [0, .36, .17, .07, .07, .012, c, 'plain', 0, 0, .785]]);
    const jaw = R.joint(head, 0, .045, -.02);
    jaw.add([[0, -.04, .07, .23, .07, .2, OLD, 'bone'], [0, .005, .16, .18, .03, .02, CREAM, 'bone'], [0, -.14, .1, .11, .15, .05, '#d8d4e8', 'fur'], [0, -.25, .1, .05, .1, .035, '#d8d4e8', 'fur']]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(body, s * .36, 1.02, 0);
      a.add([[s * .02, -.13, 0, .18, .3, .2, robe, 'cloth'], [s * .03, -.34, .03, .28, .19, .3, deep, 'cloth'], [s * .03, -.445, .03, .3, .04, .32, GOLD, 'metal'], [s * .03, -.52, .05, .1, .11, .06, BONE, 'bone'], [s * .03 - .03, -.62, .07, .028, .11, .028, BONE, 'bone'], [s * .03 + .03, -.62, .07, .028, .11, .028, BONE, 'bone']]);
      return a;
    });
    const spark = R.joint(arms[0], -.03, -.7, .08); spark.glow([[0, 0, 0, .13, .13, .13, c, 'plain', .7, .7], [0, .02, 0, .07, .18, .07, tint(c, WHITE, .6)]]);
    const book = R.joint(body, .66, .86, .24), page = R.joint(book, 0, .05, 0);
    book.add([[-.13, .005, 0, .26, .035, .32, '#5a2a3a', 'cloth', 0, 0, -.28], [.13, .005, 0, .26, .035, .32, '#5a2a3a', 'cloth', 0, 0, .28], [-.115, .035, 0, .22, .025, .28, CREAM, 'plain', 0, 0, -.25], [.115, .035, 0, .22, .025, .28, CREAM, 'plain', 0, 0, .25]])
      .glow([[-.12, .065, 0, .14, .006, .18, c, 'rune', 0, 0, -.25], [.12, .065, 0, .14, .006, .18, c, 'rune', 0, 0, .25]]);
    page.add([[.11, 0, 0, .2, .008, .26, CREAM]]);
    const soul = R.joint(body, 0, 1.9, 0);           // its life, kept in a jar it cannot leave alone
    soul.glow([[0, 0, 0, .17, .24, .17, c, 'plain', 0, .785], [0, 0, 0, .09, .3, .09, tint(c, WHITE, .65)]]);
    soul.add([[0, .18, 0, .24, .06, .24, GOLD, 'metal'], [0, -.18, 0, .24, .06, .24, GOLD, 'metal'], [-.12, 0, 0, .035, .34, .035, GOLD, 'metal'], [.12, 0, 0, .035, .34, .035, GOLD, 'metal'], [0, .25, 0, .07, .09, .07, IRON, 'metal']]);
    const sigil = R.joint(R.root, 0, .03, 0);
    ring(10, (x, z, a, k) => sigil.glow([[x * .84, 0, z * .84, .24, .012, k % 2 ? .08 : .2, k % 2 ? tint(c, WHITE, .3) : c, 'rune', 0, a]]));
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), ph = m.id * 1.3, hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      body.position.y = .16 + sin(t * 1.8 + ph) * .07 + w * .24;
      body.rotation.set(swing(m, a * .1, -.18, .32), swing(m, 0, -.25, .2), sin(t * 1.1 + ph) * .03);
      head.rotation.set(swing(m, .12 * (1 - a) + sin(t * .9 + ph) * .05, -.32, .2), swing(m, .34 + sin(t * .55 + ph) * .16, 0, 0), swing(m, .1, -.05, 0));
      jaw.rotation.x = swing(m, clamp(sin(t * 7 + ph)) * .16 * clamp(sin(t * .8)), .62, .35);
      arms[0].rotation.set(swing(m, -.45 + sin(t * 1.8 + ph) * .1, -2.75, -1.55), 0, swing(m, -.3, -.55, -.08));
      arms[1].rotation.set(swing(m, -.85 + sin(t * 1.5 + ph) * .06, -2.75, -1.55), 0, swing(m, .22, .55, .08));
      spark.scale.setScalar(.75 + sin(t * 9 + ph) * .12 + w * 1.3 - hit * .5);
      book.position.set(swing(m, .66, .5, .7), .86 + sin(t * 2.3 + ph) * .07 + w * .5, .24 - w * .15);
      book.rotation.set(.45 - w * .3, -.45, sin(t * 1.7 + ph) * .08);
      page.rotation.z = .25 + (((t * (.5 + w * 3.5) + ph) % 1 + 1) % 1) * 2.6;
      const o = t * 1.2 + ph;
      soul.position.set(mix(sin(o) * .85, 0, w + hit), mix(1.75 + sin(t * 2 + ph) * .1, 2.15, w) - hit * .9, mix(cos(o) * .25 - .5, .2, w) + hit * .75);
      soul.rotation.y = t * (1.4 + w * 9); soul.scale.setScalar(1 + w * .65 + hit * .3);
      sigil.visible = m.wind > .08 || m.strike > 0; sigil.rotation.y = t * 1.6; sigil.scale.setScalar(.4 + w * .65 + hit * .9);
    };
  }, {
    every: 6,
    act(m, ctx, p) {                                 // a grave opens under your feet
      if (gap(m, p) > 12) return;
      ctx.warn({ x: p.x, z: p.z, r: 1.5, time: 1.2, color: '#4affb8', dmg: 11, knock: 8 });
      ctx.emit(p.x, m.y + .2, p.z, ['#4affb8', '#2a1440'], { n: 14, speed: 1.5, up: 3 }); ctx.tone(90, 260, 1.1, 'sawtooth', .07);
    },
    death(m, ctx) {
      ctx.emit(m.x, m.y + 1.9, m.z, ['#4affb8', '#ffffff', '#e0ac3c'], { n: 34, speed: 6, up: 3 }); ctx.tone(1400, 120, .5, 'square', .1);
      ctx.warn({ x: m.x, z: m.z, r: 1.8, time: .9, color: '#4affb8', dmg: 8, knock: 12 });
    }
  });

  /* =================== vampire: immaculate, dramatic, thirsty =================== */
  mob('vampire', 'Vampire Count', { hp: 48, speed: 3.1, reach: 1.7, wind: .6, rest: 1.2, dmg: 12, r: .34, xp: 17, weave: true, colors: ['#e0203c', '#8a32e0', '#1e7ae0'] }, ['dungeon', 'carnival', 'mirror', 'railway', 'wedding'], (R, c) => {
    const suit = '#302840', black = '#1c1628', shirt = '#f2f0f8', skin = '#d8cce4', hair = '#171020', hips = R.joint(R.root, 0, .7, 0);
    hips.add([[0, 0, 0, .3, .14, .2, suit, 'cloth'], [0, .08, 0, .33, .06, .23, black, 'cloth'], [0, .08, .12, .08, .07, .02, GOLD, 'metal']]);
    const legs = [-1, 1].map(s => { const l = R.joint(hips, s * .09, -.03, 0); l.add([[0, -.29, 0, .13, .58, .15, suit, 'cloth'], [0, -.61, .05, .15, .1, .27, DARK], [0, -.58, .14, .07, .05, .02, STEEL, 'metal']]); return l; });
    const torso = R.joint(hips, 0, .08, 0);
    torso.add([[0, .12, 0, .28, .22, .19, suit, 'cloth'], [0, .37, 0, .44, .32, .25, suit, 'cloth'], [0, .36, .13, .17, .32, .012, shirt, 'cloth'], [-.11, .33, .134, .06, .34, .012, c, 'cloth', 0, 0, -.18], [.11, .33, .134, .06, .34, .012, c, 'cloth', 0, 0, .18], [0, .49, .15, .11, .1, .035, c, 'cloth'],
      [-.21, .68, -.08, .11, .34, .05, c, 'cloth', 0, -.5, .4], [.21, .68, -.08, .11, .34, .05, c, 'cloth', 0, .5, -.4], [0, .62, -.15, .34, .26, .05, black, 'cloth']])
      .glow([[0, .29, .145, .075, .075, .02, '#ffd23d', 'plain', 0, 0, .785], [0, .29, .158, .035, .035, .012, '#ff2a3d']]);
    const head = R.joint(torso, 0, .57, .01);
    head.add([[0, .17, .01, .29, .31, .26, skin], [0, .35, -.02, .33, .1, .31, hair, 'fur'], [.05, .42, -.05, .26, .08, .25, hair, 'fur', -.2, 0, -.12], [0, .3, .14, .07, .09, .02, hair, 'fur'], [-.155, .22, -.02, .05, .26, .24, hair, 'fur'], [.155, .22, -.02, .05, .26, .24, hair, 'fur'], [0, .18, -.135, .31, .32, .07, hair, 'fur'],
      [-.18, .18, .02, .05, .13, .07, skin, 'plain', -.3, 0, .45], [.18, .18, .02, .05, .13, .07, skin, 'plain', -.3, 0, -.45], [-.075, .245, .143, .11, .032, .014, hair, 'plain', 0, 0, -.38], [.075, .245, .143, .11, .032, .014, hair, 'plain', 0, 0, .38], [0, .14, .15, .04, .09, .035, '#c0b0d0']])
      .glow([[-.07, .19, .142, .06, .032, .012, '#ff2a3d'], [.07, .19, .142, .06, .032, .012, '#ff2a3d']]);
    const mouth = R.joint(head, 0, .07, .14);
    mouth.add([[0, 0, 0, .13, .035, .012, '#5a0c20'], [-.042, -.028, .008, .026, .06, .012, WHITE], [.042, -.028, .008, .026, .06, .012, WHITE]]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(torso, s * .27, .47, 0);
      a.add([[s * .01, -.14, 0, .12, .32, .14, suit, 'cloth'], [s * .01, -.39, 0, .11, .24, .12, suit, 'cloth'], [s * .01, -.515, 0, .14, .05, .15, shirt, 'cloth'], [s * .01, -.59, .01, .09, .11, .07, skin], [s * .01 - .03, -.68, .03, .02, .09, .02, WHITE], [s * .01 + .03, -.68, .03, .02, .09, .02, WHITE]]);
      return a;
    });
    const cape = [-1, 1].map(s => {
      const a = R.joint(torso, s * .14, .53, -.16), b = R.joint(a, s * .19, -.04, -.015);
      a.add([[s * .09, -.36, 0, .29, .74, .035, black, 'cloth'], [s * .09, -.36, .022, .27, .72, .012, c, 'cloth'], [s * .07, -.76, 0, .1, .14, .035, black, 'cloth'], [s * .22, -.3, -.006, .14, .58, .025, shade(c, .7), 'cloth', 0, 0, s * .22]]);
      b.add([[s * .07, -.32, 0, .26, .66, .03, black, 'cloth'], [s * .07, -.32, .02, .24, .64, .012, shade(c, .8), 'cloth'], [s * .14, -.7, 0, .06, .18, .03, black, 'cloth'], [s * .02, -.68, 0, .06, .12, .03, black, 'cloth']]);
      return { a, b, s };
    });
    const bats = R.joint(R.root, 0, 1.1, 0);
    ring(3, (x, z, a, k) => { const px = x * .85, pz = z * .85, y = (k - 1) * .3; bats.add([[px, y, pz, .1, .09, .09, black, 'fur'], [px - .12, y + .04, pz, .16, .025, .1, c, 'cloth', 0, 0, -.45], [px + .12, y + .04, pz, .16, .025, .1, c, 'cloth', 0, 0, .45]]).glow([[px, y + .015, pz + .05, .06, .02, .012, '#ff5a5a']]); });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, w = ease(clamp(m.wind)), ph = m.id * 1.6, hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      // he does not so much walk as glide on the balls of his feet
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .22 * a + swing(m, 0, k ? .25 : -.2, k ? .65 : -.75); });
      hips.position.set(0, .7 + a * (.08 + sin(t * 4 + ph) * .025) + sin(t * 1.7 + ph) * .008 + w * .08 - hit * .14, swing(m, 0, -.16, .42));
      torso.rotation.set(swing(m, a * .24 - .03, -.34, .62), swing(m, sin(t * .8 + ph) * .08 * (1 - a), 0, 0), 0);
      head.rotation.set(swing(m, -a * .15 - .04 + sin(t * 1.1 + ph) * .04, .28, -.45), sin(t * .65 + ph) * .28 * (1 - w) * (1 - a), swing(m, sin(t * .5 + ph) * .1, -.15, .22));
      mouth.scale.y = swing(m, 1, 2.6, 2.2); mouth.scale.x = swing(m, 1, 1.15, 1.1);
      // idle: one hand over the heart, the other flicked out, very pleased with himself
      arms[0].rotation.set(swing(m, mix(-.95, .85, a), -2.5, -1.5), 0, swing(m, mix(.55, -.3, a), -.85, -.1));
      arms[1].rotation.set(swing(m, mix(-.25 + sin(t * 1.4 + ph) * .1, .85, a), -2.5, -1.5), 0, swing(m, mix(.45, .3, a), .85, .1));
      for (const { a: up, b, s } of cape) {
        const flutter = sin(t * 5 + s + ph) * (.04 + a * .09);
        up.rotation.set(swing(m, .06 + a * .75, -.1, 1.05) + flutter, 0, s * swing(m, .12 + sin(t * 1.3 + ph) * .03, 1.6, .45));
        b.rotation.set(a * .18 + flutter * .6, 0, s * swing(m, -.06 + a * .12, .45, .25));
      }
      bats.visible = m.wind > .15 || m.strike > .1; bats.rotation.y = t * 8; bats.scale.setScalar(m.strike > 0 ? .7 + (1 - m.strike) : 1.5 - w * .55); bats.position.y = 1.15 + sin(t * 9) * .08;
    };
  }, {
    every: 3.5,
    act(m, ctx, p) {
      const d = data(m);
      if (!d.fled && m.hp < m.max * .35) {             // once, he bursts into bats and reforms out of reach
        for (let k = 0; k < 8; k++) {
          const a = m.id + k * .8, x = m.x + sin(a) * 4.5, z = m.z + cos(a) * 4.5;
          if (!free(ctx, x, z)) continue;
          d.fled = true; ctx.emit(m.x, m.y + 1, m.z, ['#171020', '#e0203c'], { n: 30, speed: 5, up: 2 }); m.x = x; m.z = z; ctx.tone(900, 2200, .25, 'square', .06); return;
        }
      }
      if (gap(m, p) > 2.6) return;                     // too close: a red circle for you, a little health for him
      ctx.warn({ x: p.x, z: p.z, r: 1.1, time: .8, color: '#ff2a4a', dmg: 7, knock: 3 });
      ctx.heal(m, m.max * .06);
      ctx.emit(m.x, m.y + 1.2, m.z, ['#ff2a4a', '#8a0c20'], { n: 10, speed: 2, up: 2 }); ctx.tone(220, 440, .3, 'triangle', .07);
    }
  });

  /* =================== mummy: thirty metres of bandage, not all of it attached =================== */
  mob('mummy', 'Mummy', { hp: 75, speed: 1.5, reach: 1.8, wind: .9, rest: 1.6, dmg: 14, r: .42, xp: 17, colors: ['#3aff8a', '#ffb02e', '#3ac0ff'] }, ['dungeon', 'boneyard', 'hourglass', 'hoard'], (R, c) => {
    const wrap = '#dccba0', loose = '#c4ae80', worn = '#a08c64', hole = '#3a2c26', hips = R.joint(R.root, 0, .68, 0);
    hips.add([[0, 0, 0, .46, .2, .3, loose, 'cloth'], [0, .06, 0, .48, .1, .32, GOLD, 'metal'], [0, -.14, .17, .18, .3, .04, c, 'cloth'], [0, -.2, .195, .1, .06, .02, GOLD, 'metal']]);
    const legs = [-1, 1].map(s => { const l = R.joint(hips, s * .14, -.02, 0); l.add([[0, -.29, 0, .21, .56, .23, wrap, 'cloth'], [0, -.16, 0, .23, .06, .25, worn, 'cloth', 0, 0, .18], [0, -.36, 0, .23, .05, .25, worn, 'cloth', 0, 0, -.22], [0, -.6, .06, .23, .12, .34, loose, 'cloth']]); return l; });
    const chest = R.joint(hips, 0, .08, 0);
    chest.add([[0, .14, 0, .42, .3, .28, wrap, 'cloth'], [0, .43, -.01, .62, .36, .36, wrap, 'cloth'], [0, .08, 0, .45, .05, .31, worn, 'cloth', 0, 0, .14], [0, .22, 0, .46, .06, .31, loose, 'cloth', 0, 0, -.18], [0, .36, 0, .65, .05, .38, worn, 'cloth', 0, 0, .12], [.13, .22, .142, .16, .08, .012, hole, 'plain', 0, 0, -.18],
      [0, .6, .05, .56, .1, .36, GOLD, 'metal'], [0, .52, .19, .38, .09, .03, GOLD, 'metal'], [-.11, .52, .21, .07, .08, .012, c], [.11, .52, .21, .07, .08, .012, c], [-.05, .38, .2, .12, .14, .03, '#1e4a5a', 'metal'], [.02, .38, .2, .04, .14, .032, GOLD, 'metal']])
      .glow([[-.02, .38, .222, .06, .08, .012, c, 'plain', 0, 0, .785], [.15, .22, .152, .06, .025, .012, c]]);
    const head = R.joint(chest, 0, .65, .03);
    head.add([[0, .18, 0, .36, .34, .32, wrap, 'cloth'], [0, .27, 0, .385, .07, .345, worn, 'cloth', 0, 0, .16], [0, .07, 0, .385, .06, .345, loose, 'cloth', 0, 0, -.1], [0, .18, .163, .29, .085, .012, hole],
      [-.21, .13, -.01, .09, .34, .24, GOLD, 'metal', 0, 0, -.14], [.21, .13, -.01, .09, .34, .24, GOLD, 'metal', 0, 0, .14], [-.22, .08, -.01, .1, .06, .25, c, 'cloth', 0, 0, -.14], [.22, .08, -.01, .1, .06, .25, c, 'cloth', 0, 0, .14], [0, .37, -.02, .4, .08, .34, GOLD, 'metal'], [0, .41, .15, .06, .12, .07, GOLD, 'metal', .3]])
      .glow([[.075, .18, .174, .085, .065, .012, c], [-.08, .17, .172, .032, .032, .012, shade(c, .6)], [0, .42, .19, .035, .035, .012, c]]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(chest, s * .39, .52, 0);
      a.add([[0, -.17, 0, .19, .4, .21, wrap, 'cloth'], [0, -.2, 0, .21, .06, .23, worn, 'cloth', 0, 0, s * .25], [0, -.46, 0, .17, .24, .19, loose, 'cloth'], [0, -.62, .02, .17, .16, .17, wrap, 'cloth'], [-.05, -.73, .03, .045, .09, .06, hole], [.05, -.73, .03, .045, .09, .06, hole]]);
      const rag = R.joint(a, 0, -.42, -.1);
      rag.add([[0, -.13, 0, .09, .28, .025, loose, 'cloth'], [s * .03, -.36, 0, .065, .22, .022, wrap, 'cloth']]);
      return { a, rag, s };
    });
    const trail = R.joint(chest, -.16, .5, -.2);
    trail.add([[0, -.2, -.02, .13, .42, .025, loose, 'cloth'], [.02, -.49, -.03, .1, .2, .022, wrap, 'cloth'], [-.02, -.65, -.04, .06, .14, .02, worn, 'cloth']]);
    const lash = R.joint(arms[0].a, 0, -.68, .04);
    for (let k = 0; k < 4; k++) lash.add([[sin(k * 1.9) * .04, -.14 - k * .27, 0, .11 - k * .008, .3, .045, k % 2 ? loose : wrap, 'cloth']]);
    lash.add([[0, -1.18, 0, .15, .14, .09, worn, 'cloth']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.7, w = ease(clamp(m.wind)), ph = m.id * 1.1, hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .42 * a + swing(m, 0, k ? .28 : -.22, k ? .42 : -.5); });
      hips.position.y = .68 + abs(cos(g)) * .06 * a - swing(m, 0, .03, .08);
      hips.rotation.z = sin(g) * .14 * a + sin(t * 1.2 + ph) * .025;
      chest.rotation.set(swing(m, .12 + sin(t * 1.5 + ph) * .03, -.22, .46), swing(m, sin(g) * .12 * a, -.8, .5), -sin(g) * .08 * a);
      head.rotation.set(swing(m, .1, -.2, .08), swing(m, sin(t * .6 + ph) * .2 * (1 - a), .55, -.3), sin(g) * .14 * a + sin(t * .8 + ph) * .2);
      const [r, l] = arms;
      r.a.rotation.set(swing(m, -1.3 + sin(g) * .16 * a + sin(t * 1.5 + ph) * .06, -2.9, -1.55), 0, swing(m, -.04, -.5, .12));
      l.a.rotation.set(swing(m, -1.45 - sin(g) * .16 * a + sin(t * 1.5 + ph + 2) * .06, -1.1, -.7), 0, swing(m, .06, .35, .3));
      for (const { a: arm, rag, s } of arms) rag.rotation.set(-arm.rotation.x - chest.rotation.x + a * .3 + sin(t * 2.6 + s + ph) * .18, 0, sin(t * 2 + s + ph) * .12);
      trail.rotation.set(a * .4 + sin(t * 2.2 + ph) * .14 + hit * .8 - chest.rotation.x, 0, sin(t * 1.7 + ph) * .1);
      // the wrist bandage whips out and reels back in
      const reachOut = m.strike > 0 ? out(clamp((1 - m.strike) * 3.6)) * (1 - ease(clamp((1 - m.strike - .45) / .55))) : 0;
      lash.visible = reachOut > .04 || m.wind > .3;
      lash.scale.y = m.strike > 0 ? .25 + reachOut * 1.15 : .22 + w * .16;
      lash.rotation.set(m.strike > 0 ? -.05 : sin(t * 14) * .25 * w + w * .7, 0, sin(t * 12) * .2 * w);
    };
  }, {
    every: 5,
    act(m, ctx, p) {                                 // a bandage cracks across the floor like a whip
      const d = gap(m, p);
      if (d < 2 || d > 6.5) return;
      const dir = aim(m, p);
      ctx.warn({ x: m.x, z: m.z, dir, len: 6, width: .9, time: 1, color: '#e8d8a8', dmg: 10, knock: 6 });
      m.face = dir; ctx.emit(m.x, m.y + 1.2, m.z, ['#dccba0', '#a08c64'], { n: 8, speed: 2 }); ctx.tone(240, 900, .18, 'sawtooth', .06);
    },
    death(m, ctx) {                                  // unwraps into a pile of scarabs
      ctx.warn({ x: m.x, z: m.z, r: 1.5, time: .9, color: '#3ac0a0', dmg: 7, knock: 5 });
      ctx.emit(m.x, m.y + .5, m.z, ['#1e4a5a', '#3ac0a0', '#dccba0'], { n: 34, speed: 5, up: 2 }); ctx.tone(1800, 600, .35, 'square', .05);
    }
  });

  /* =================== scarecrow: hops on its post, brought a sickle and a friend =================== */
  mob('scarecrow', 'Scarecrow', { hp: 46, speed: 2.6, reach: 2, wind: .85, rest: 1.5, dmg: 13, r: .36, xp: 15, spin: true, colors: ['#8a4a9a', '#3a74a8', '#a8482a'] }, ['titanwalk', 'eyes', 'carnival', 'origami', 'hive', 'seed'], (R, c) => {
    const sack = '#d0ac72', straw = '#f0cc4a', rope = '#8a6a3a', hat = '#6e4c2a', hips = R.joint(R.root, 0, .58, 0);
    hips.add([[0, -.28, 0, .1, .52, .1, WOOD, 'bark'], [0, -.53, .04, .2, .11, .27, '#4a3020', 'cloth'], [0, -.44, 0, .14, .08, .15, rope, 'cloth'], [-.09, -.1, .02, .05, .2, .05, straw, 'fur', 0, 0, -.45], [.09, -.11, .02, .05, .22, .05, straw, 'fur', 0, 0, .45], [0, -.13, .08, .06, .22, .05, straw, 'fur', -.4]]);
    const chest = R.joint(hips, 0, 0, 0);
    chest.add([[0, .23, 0, .42, .44, .28, c, 'cloth'], [-.14, -.03, 0, .15, .15, .3, shade(c, .8), 'cloth', 0, 0, -.2], [.15, -.05, 0, .14, .18, .3, shade(c, .8), 'cloth', 0, 0, .15], [0, -.02, -.12, .28, .16, .06, c, 'cloth'], [0, .06, 0, .45, .06, .31, rope, 'cloth'], [.11, .29, .143, .13, .13, .012, '#e8a83a', 'cloth', 0, 0, .2], [-.11, .15, .143, .11, .11, .012, '#4a9a6a', 'cloth', 0, 0, -.25], [0, .32, .145, .03, .2, .012, DARK]]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(chest, s * .19, .38, 0);
      a.add([[s * .2, 0, 0, .42, .15, .17, c, 'cloth'], [s * .43, 0, 0, .06, .19, .21, rope, 'cloth'], [s * .54, 0, 0, .18, .12, .12, straw, 'fur'], [s * .65, .045, .01, .13, .035, .035, straw, 'fur', 0, 0, s * .35], [s * .66, -.045, .02, .14, .035, .035, straw, 'fur', 0, 0, s * -.35]]);
      if (s < 0) a.add([[-.56, 0, .12, .06, .06, .36, WOOD, 'wood'], [-.56, 0, .34, .09, .07, .1, IRON, 'metal'], [-.62, 0, .46, .16, .035, .2, STEEL, 'metal', 0, -.45], [-.76, 0, .53, .2, .032, .14, STEEL, 'metal', 0, -.05], [-.91, 0, .48, .18, .028, .08, STEEL, 'metal', 0, .55]]);
      return a;
    });
    const head = R.joint(chest, 0, .5, .02);
    head.add([[0, 0, 0, .24, .07, .22, rope, 'cloth'], [0, .21, 0, .42, .38, .36, sack, 'cloth'], [-.105, .25, .182, .13, .115, .012, DARK], [.105, .25, .182, .13, .115, .012, DARK], [0, .095, .182, .28, .035, .012, DARK], [-.09, .095, .187, .025, .09, .012, DARK], [0, .095, .187, .025, .09, .012, DARK], [.09, .095, .187, .025, .09, .012, DARK],
      [0, .41, 0, .68, .055, .62, hat, 'sand', 0, 0, .06], [0, .52, -.02, .36, .19, .34, hat, 'sand'], [.05, .66, -.08, .22, .17, .2, hat, 'sand', -.3, 0, -.38], [0, .455, -.01, .38, .065, .36, c, 'cloth'], [-.23, .16, .03, .06, .26, .06, straw, 'fur', 0, 0, -.3], [.23, .14, -.04, .06, .3, .06, straw, 'fur', 0, 0, .3]])
      .glow([[-.105, .25, .192, .075, .06, .012, '#ffb02e', 'plain', 0, 0, .785], [.105, .25, .192, .075, .06, .012, '#ffb02e', 'plain', 0, 0, .785]]);
    const crow = R.joint(R.root, .5, 1.16, 0);
    crow.add([[0, .08, 0, .17, .15, .23, '#221c30', 'fur'], [0, .2, .1, .13, .13, .13, '#221c30', 'fur'], [0, .18, .21, .05, .05, .1, '#ffb02e', 'bone'], [0, .09, -.17, .1, .035, .16, '#161224', 'fur', .25]]).glow([[-.068, .22, .13, .012, .04, .04, '#ff4a4a'], [.068, .22, .13, .012, .04, .04, '#ff4a4a']]);
    const flaps = [-1, 1].map(s => { const f = R.joint(crow, s * .08, .13, 0); f.add([[s * .12, 0, -.01, .24, .035, .16, '#2e2744', 'fur'], [s * .26, 0, -.05, .1, .025, .1, '#161224', 'fur']]); return f; });
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), ph = m.id * 1.4, s2 = m.strike, hit = s2 > 0 ? 1 - ease(clamp((1 - s2 - .42) / .58)) : 0;
      const g = m.gait * 1.9, hop = abs(sin(g)) * .3 * a, land = (1 - abs(sin(g))) ** 3 * a;
      // the spin: wound back, then all the way round and a bit more
      const spin = s2 > 0 ? mix(-1.05, TAU, out(clamp((1 - s2) * 1.75))) : -1.05 * w;
      hips.position.y = .58 + hop - land * .07 - w * .09; hips.rotation.set(a * .14 * cos(g * 2) + sin(t * 1.3 + ph) * .03, spin, sin(t * .9 + ph) * .07 * (1 - a) + sin(g) * .08 * a);
      chest.scale.set(1 + land * .14, 1 - land * .14, 1 + land * .14); chest.rotation.set(swing(m, .03, -.18, .24), 0, sin(t * 1.1 + ph + 1) * .05);
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.set(0, s * swing(m, sin(t * .9 + k + ph) * .06, .2, -.12), -s * swing(m, .34 + sin(t * 1.3 + k * 2 + ph) * .08 - sin(g * 2) * .2 * a, -.22, -.02)); });
      head.rotation.set(swing(m, sin(t * .7 + ph) * .07, .24, -.14), Math.round(sin(t * .45 + ph)) * .42 * (1 - w) * (1 - a), sin(t * .8 + ph) * .26 * (1 - w) - sin(g) * .14 * a);
      // the crow rides along and takes off whenever things get exciting
      const fly = clamp(w * 2 + hit), o = t * 6 + ph, hopping = clamp(sin(t * 2.3 + ph) * 6 - 5) * (1 - fly);
      crow.position.set(mix(.52, sin(o) * .85, fly), mix(1.02 + hop - w * .09 + hopping * .1, 1.68 + sin(o * 2) * .1, fly), mix(0, cos(o) * .85, fly));
      crow.rotation.set(0, mix(sin(t * 1.9 + ph) > .3 ? -.7 : .25, o + PI / 2, fly), 0);
      flaps.forEach((f, k) => { f.rotation.z = (k ? 1 : -1) * mix(-1.15 + hopping * 1.4, sin(t * 24) * .9, fly); });
    };
  }, {
    every: 6,
    act(m, ctx, p) {                                 // sends the crows after anyone keeping their distance
      const d = gap(m, p);
      if (d < 3 || d > 10) return;
      const dir = aim(m, p);
      for (const off of [-.3, .3]) ctx.bolt(m.x, m.y + .9, m.z, dir + off, 5, '#6a4a9a', 7, .24);
      ctx.emit(m.x, m.y + 1.6, m.z, ['#221c30', '#4a4266'], { n: 10, speed: 3, up: 2 }); ctx.tone(700, 500, .12, 'square', .07); ctx.tone(760, 420, .16, 'square', .05);
    }
  });

  /* =================== mimic: a treasure chest with opinions =================== */
  mob('mimic', 'Mimic', { hp: 58, speed: 2.7, reach: 4.6, wind: .75, rest: 1.7, dmg: 14, r: .46, xp: 24, leaper: true, colors: ['#a4622c', '#9a2e50', '#2a7080'] }, ['dungeon', 'birthday', 'clock', 'toybox', 'library', 'choco', 'hoard', 'hive'], (R, c) => {
    const iron = '#4e4a5c', gum = '#7a1434', body = R.joint(R.root, 0, .4, 0);
    const teeth = [];
    for (let k = -3; k <= 3; k++) teeth.push([k * .105, .22 + abs(k % 2) * .012, .28, .065, .11 + abs(k % 2) * .05, .05, CREAM, 'bone']);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) teeth.push([s * .37, .22, .16 - k * .17, .05, .1 + (k % 2) * .04, .065, CREAM, 'bone']);
    body.add([[0, 0, 0, .86, .36, .64, c, 'wood'], [-.27, 0, 0, .09, .385, .665, iron, 'metal'], [.27, 0, 0, .09, .385, .665, iron, 'metal'], [0, -.17, 0, .89, .06, .67, iron, 'metal'], [0, .17, 0, .76, .035, .54, gum], [0, .02, .33, .17, .19, .03, GOLD, 'metal'], [0, 0, .35, .045, .08, .012, DARK], ...teeth])
      .glow([[-.2, .2, -.08, .13, .025, .13, '#ffd23d', 'plain', 0, .5], [.16, .2, .04, .11, .025, .11, '#ffd23d', 'plain', 0, -.3], [.24, .21, -.14, .09, .04, .09, '#ff5ab0', 'plain', .5, .7]]);
    const lid = R.joint(body, 0, .2, -.32);
    const up = [];
    for (let k = -2.5; k <= 2.5; k++) up.push([k * .115, -.03, .6, .065, .13 + abs((k + .5) % 2) * .05, .05, CREAM, 'bone']);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) up.push([s * .37, -.02, .48 - k * .18, .05, .11, .065, CREAM, 'bone']);
    lid.add([[0, .1, .32, .88, .16, .66, c, 'wood'], [0, .21, .32, .84, .1, .52, c, 'wood'], [0, .29, .32, .8, .07, .34, shade(c, 1.15), 'wood'], [-.27, .18, .32, .095, .29, .68, iron, 'metal'], [.27, .18, .32, .095, .29, .68, iron, 'metal'], [0, .03, .655, .9, .06, .03, iron, 'metal'], [0, .02, .32, .76, .025, .54, gum], [0, .03, .68, .11, .11, .03, GOLD, 'metal'], ...up]);
    const eyes = R.joint(lid, 0, .17, .66);
    eyes.glow([[-.16, 0, 0, .16, .12, .02, '#ffe23a'], [.16, 0, 0, .16, .12, .02, '#ffe23a']]).add([[-.14, -.01, .016, .05, .1, .012, DARK], [.14, -.01, .016, .05, .1, .012, DARK], [-.16, .08, .02, .2, .045, .035, iron, 'metal', 0, 0, -.34], [.16, .08, .02, .2, .045, .035, iron, 'metal', 0, 0, .34]]);
    const tongue = R.joint(body, 0, .2, -.02), tip = R.joint(tongue, 0, 0, .32);
    tongue.add([[0, 0, .15, .3, .07, .34, '#ff5a8a', 'scale'], [0, .04, .15, .045, .02, .3, '#c02a60']]); tip.add([[0, 0, .13, .25, .06, .28, '#ff5a8a', 'scale'], [0, 0, .3, .15, .055, .1, '#ff86ac']]);
    const legs = [[-.34, .2], [.34, .2], [-.34, -.22], [.34, -.22]].map(([x, z]) => {
      const l = R.joint(body, x, -.17, z);
      l.add([[0, -.07, 0, .15, .16, .15, shade(c, .65), 'wood'], [0, -.18, .05, .2, .08, .24, shade(c, .65), 'wood'], [-.06, -.2, .2, .045, .045, .08, BONE, 'bone'], [.06, -.2, .2, .045, .045, .08, BONE, 'bone']]);
      return l;
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), ph = m.id * 2.7, air = m.leap > 0, p = arc(m);
      const awake = a > .08 || w > 0 || m.strike > 0 || air;
      // sitting still it is just a chest, apart from the odd peek
      const peek = !awake ? clamp(sin(t * .85 + ph) * 5 - 4) : 0, chomp = abs(sin(g)) * a;
      body.position.set(sin(t * 50) * .025 * w, (awake ? .4 : .22) + (air ? sin(p * PI) * 1.05 : abs(sin(g)) * .09 * a) + w * .05, air ? 0 : -w * .12);
      body.rotation.set(air ? mix(-.35, .4, p) : -w * .26 + (m.strike > 0 ? m.strike * .25 : 0), sin(g) * .1 * a, sin(g) * .11 * a);
      lid.rotation.x = -(air ? (p < .7 ? 1.45 : mix(1.45, .02, (p - .7) / .3)) : Math.max(peek * .26, w * 1.4 + (m.strike > 0 ? m.strike * 1.1 : 0), a * (.22 + chomp * .5)));
      eyes.visible = awake || peek > .05; eyes.scale.setScalar(1 + w * .25);
      tongue.visible = awake || peek > .5;
      tongue.position.z = -.02 + (air ? .12 : 0);
      tongue.rotation.set(air ? mix(-.2, .35, p) : swing(m, a * .1 + sin(t * 3 + ph) * .06, -.75, .1), sin(t * 5 + ph) * .22 * (awake ? 1 : 0), 0);
      tongue.scale.z = air ? 1.25 : 1;
      tip.rotation.set(air ? .3 : .3 + sin(t * 6 + ph) * .25 - w * .9, sin(t * 7 + ph) * .2, 0);
      legs.forEach((l, k) => { l.visible = awake; l.rotation.x = air ? (k < 2 ? -.9 : .9) : sin(g + [0, PI, PI, 0][k]) * .75 * a + (k < 2 ? -w * .5 : w * .45); l.rotation.z = (k % 2 ? 1 : -1) * w * .2; });
    };
  }, {
    death(m, ctx) {                                  // coughs up everything it ever swallowed
      ctx.emit(m.x, m.y + .7, m.z, ['#ffd23d', '#ffd23d', '#ffffff', '#ff5ab0', '#5ad8ff'], { n: 44, speed: 6, up: 5 }); ctx.tone(880, 1760, .25, 'square', .08); ctx.tone(1320, 2640, .35, 'triangle', .06);
    }
  });

  /* =================== animated armour: nobody home, everything still attached (roughly) =================== */
  mob('armor', 'Hollow Armour', { hp: 92, speed: 1.8, reach: 2.2, wind: .95, rest: 1.7, dmg: 17, r: .46, xp: 22, guard: true, colors: ['#3ac0ff', '#ff4ad0', '#7aff3a'] }, ['dungeon', 'clock', 'chess', 'toybox', 'blades', 'hoard', 'anvil'], (R, c) => {
    const steel = '#aab2c8', deep = '#565c74', light = '#d0d8ec', hips = R.joint(R.root, 0, .76, 0);
    hips.add([[0, 0, 0, .46, .15, .31, deep, 'metal'], [0, .08, 0, .48, .05, .33, GOLD, 'metal'], [-.21, -.12, .03, .15, .22, .26, steel, 'metal', 0, 0, .25], [.21, -.12, .03, .15, .22, .26, steel, 'metal', 0, 0, -.25], [0, -.16, .16, .16, .28, .03, c, 'cloth']]);
    const legs = [-1, 1].map(s => {
      const l = R.joint(hips, s * .17, -.03, 0);
      l.add([[0, -.17, 0, .17, .24, .19, deep, 'metal'], [0, -.34, .05, .2, .12, .14, GOLD, 'metal'], [0, -.52, 0, .2, .26, .22, steel, 'metal'], [0, -.68, .07, .23, .11, .36, deep, 'metal'], [0, -.66, .25, .16, .08, .05, light, 'metal']]);
      return l;
    });
    const core = R.joint(hips, 0, .22, 0);           // whatever is wearing it
    core.glow([[0, 0, 0, .19, .19, .19, c, 'plain', .7, .7], [0, .02, 0, .1, .27, .1, tint(c, WHITE, .7)]]);
    const chest = R.joint(hips, 0, .38, 0);
    chest.add([[0, .2, 0, .62, .42, .4, steel, 'metal'], [0, .2, .215, .11, .4, .035, light, 'metal'], [0, -.04, 0, .42, .09, .31, deep, 'metal'], [0, .45, 0, .38, .1, .34, deep, 'metal'], [-.23, .23, .205, .11, .26, .02, deep, 'metal'], [.23, .23, .205, .11, .26, .02, deep, 'metal'],
      [-.44, .38, 0, .32, .21, .4, steel, 'metal', 0, 0, .28], [.44, .38, 0, .32, .21, .4, steel, 'metal', 0, 0, -.28], [-.47, .28, 0, .3, .06, .42, GOLD, 'metal', 0, 0, .34], [.47, .28, 0, .3, .06, .42, GOLD, 'metal', 0, 0, -.34], [-.48, .53, 0, .09, .16, .09, light, 'metal', 0, 0, .55], [.48, .53, 0, .09, .16, .09, light, 'metal', 0, 0, -.55]])
      .glow([[0, .25, .24, .12, .12, .012, c, 'plain', 0, 0, .785]]);
    const helm = R.joint(chest, 0, .62, 0);
    helm.add([[0, .15, 0, .35, .32, .35, steel, 'metal'], [0, .34, 0, .27, .08, .29, light, 'metal'], [0, .17, .178, .29, .06, .012, DARK], [0, .06, .178, .04, .14, .012, DARK], [-.09, .05, .178, .025, .08, .012, DARK], [.09, .05, .178, .025, .08, .012, DARK], [0, .235, .18, .39, .05, .03, GOLD, 'metal'],
      [0, .44, -.01, .09, .12, .3, c, 'fur'], [0, .47, -.2, .08, .16, .14, c, 'fur', .5], [0, .39, -.32, .07, .18, .1, shade(c, .75), 'fur', 1]])
      .glow([[-.08, .17, .188, .065, .035, .012, c], [.08, .17, .188, .065, .035, .012, c]]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(chest, s * .52, .27, 0);
      a.add([[s * .02, -.14, 0, .14, .2, .15, deep, 'metal'], [s * .04, -.4, .02, .21, .22, .23, steel, 'metal'], [s * .04, -.29, .02, .25, .06, .27, GOLD, 'metal'], [s * .04, -.57, .03, .18, .13, .19, deep, 'metal']]);
      return a;
    });
    const sword = R.joint(arms[0], -.04, -.58, .08);
    sword.add([[0, 0, -.07, .07, .07, .24, LEATHER, 'cloth'], [0, 0, -.22, .11, .11, .09, GOLD, 'metal', 0, 0, .785], [0, 0, .08, .42, .1, .08, GOLD, 'metal'], [0, 0, .68, .2, .05, 1.1, '#e4ebf8', 'metal'], [0, 0, 1.28, .12, .045, .12, '#e4ebf8', 'metal'], [0, 0, 1.38, .05, .04, .09, '#e4ebf8', 'metal']])
      .glow([[0, .03, .62, .045, .012, .9, c, 'rune'], [0, -.03, .62, .045, .012, .9, c, 'rune']]);
    const shield = R.joint(arms[1], .02, -.45, .2);
    shield.add([[0, .06, 0, .48, .46, .07, deep, 'metal'], [0, -.23, 0, .34, .16, .07, deep, 'metal'], [0, -.36, 0, .18, .12, .07, deep, 'metal'], [0, .3, 0, .52, .07, .09, GOLD, 'metal'], [-.23, .06, .01, .05, .46, .08, GOLD, 'metal'], [.23, .06, .01, .05, .46, .08, GOLD, 'metal'], [0, .05, .042, .09, .4, .012, steel, 'metal'], [0, .09, .046, .32, .09, .012, steel, 'metal']])
      .glow([[0, .09, .058, .1, .1, .012, c, 'plain', 0, 0, .785]]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.8, w = ease(clamp(m.wind)), ph = m.id * 1.5, hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      const clank = (1 - abs(sin(g))) ** 3 * a, drift = k => sin(t * 2.4 + ph + k * 1.7);
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .55 * a + swing(m, 0, k ? .3 : -.3, k ? .45 : -.55); });
      hips.position.y = .76 + abs(cos(g)) * .06 * a - swing(m, 0, .02, .12); hips.rotation.y = sin(g) * .1 * a;
      // loose pieces: they stretch apart winding up and clap together on the blow
      const loose = w * .13 - hit * .07;
      chest.position.y = .38 + drift(0) * .025 + loose - clank * .06;
      chest.rotation.set(swing(m, .04 + .05 * a, -.24, .48), swing(m, -sin(g) * .14 * a, -.45, .55), drift(1) * .025);
      helm.position.y = .62 + drift(2) * .03 + loose * .7 - clank * .05;
      helm.rotation.set(swing(m, drift(3) * .04 + clank * .2, -.1, .25), swing(m, sin(t * .7 + ph) * .45 * (1 - a), .65, -.5), drift(4) * .06);
      core.scale.setScalar(1 + sin(t * 7 + ph) * .09 + w * .75 + hit * .3); core.rotation.y = t * (1 + w * 8); core.position.y = .22 + loose * .5 + drift(1) * .02;
      const [r, l] = arms;
      r.position.set(-.52 - loose * .5 - drift(5) * .02, .27 + drift(2) * .03, 0); l.position.set(.52 + loose * .5 + drift(3) * .02, .27 + drift(4) * .03, 0);
      r.rotation.set(swing(m, -.55 + sin(g) * .2 * a, -2.6, -.5), 0, swing(m, -.22, -.8, .1));
      sword.rotation.set(swing(m, -.25, .35, .55), 0, 0);
      l.rotation.set(swing(m, -.55 - sin(g) * .12 * a, -.25, .15), 0, swing(m, -.02, .55, .45));
      shield.rotation.set(-l.rotation.x - chest.rotation.x * .6, swing(m, -.12, .5, .8) - chest.rotation.y * .5, -l.rotation.z);
    };
  }, {
    death(m, ctx) {                                  // the thing inside comes out swinging
      ctx.warn({ x: m.x, z: m.z, r: 2, time: 1, color: '#7ad8ff', dmg: 11, knock: 11 });
      ctx.emit(m.x, m.y + 1, m.z, ['#3ac0ff', '#ffffff', '#aab2c8'], { n: 36, speed: 5, up: 4 }); ctx.tone(150, 900, .7, 'sine', .1); ctx.tone(400, 90, .3, 'square', .09);
    }
  });

  /* =================== imp: small, red, throws fire, very smug =================== */
  mob('imp', 'Imp', { hp: 22, speed: 3.3, reach: 8, wind: .65, rest: 1.9, dmg: 8, r: .28, xp: 10, ranged: '#ff7a2a', weave: true, colors: ['#e8443a', '#9a46d8', '#3ab85a'] }, ['rave', 'choco', 'anvil', 'kitchen', 'pinball', 'volcano'], (R, c) => {
    const horn = '#3a2436', skin2 = shade(c, .72), belly = tint(c, '#ffd8a0', .55), body = R.joint(R.root, 0, .86, 0);
    body.add([[0, 0, 0, .3, .3, .24, c], [0, -.03, .12, .2, .2, .035, belly], [0, -.18, .01, .32, .09, .27, LEATHER, 'fur'], [0, -.25, .13, .12, .13, .03, LEATHER, 'fur'], [-.08, -.3, .03, .085, .2, .09, c, 'plain', -.35], [.08, -.3, .03, .085, .2, .09, c, 'plain', -.35], [-.08, -.42, .11, .1, .08, .14, horn, 'bone'], [.08, -.42, .11, .1, .08, .14, horn, 'bone']]);
    const head = R.joint(body, 0, .19, .03);
    head.add([[0, .18, 0, .46, .36, .36, c], [0, .29, .17, .48, .08, .06, skin2], [-.32, .19, -.02, .22, .11, .05, c, 'plain', 0, -.25, -.4], [.32, .19, -.02, .22, .11, .05, c, 'plain', 0, .25, .4], [-.33, .2, .012, .13, .05, .012, '#ff9ab0', 'plain', 0, -.25, -.4], [.33, .2, .012, .13, .05, .012, '#ff9ab0', 'plain', 0, .25, .4],
      [-.14, .4, 0, .09, .17, .09, horn, 'bone', 0, 0, .42], [.14, .4, 0, .09, .17, .09, horn, 'bone', 0, 0, -.42], [-.22, .53, 0, .055, .14, .055, horn, 'bone', 0, 0, .08], [.22, .53, 0, .055, .14, .055, horn, 'bone', 0, 0, -.08], [0, .12, .19, .07, .06, .05, skin2], [0, .055, .182, .28, .075, .012, DARK], [-.09, .075, .19, .045, .055, .012, WHITE], [.09, .075, .19, .045, .055, .012, WHITE], [0, -.01, .12, .09, .09, .06, horn, 'fur']])
      .glow([[-.11, .2, .183, .12, .09, .012, '#ffe23a', 'plain', 0, 0, .22], [.11, .2, .183, .12, .09, .012, '#ffe23a', 'plain', 0, 0, -.22]])
      .add([[-.1, .195, .193, .03, .08, .012, DARK], [.1, .195, .193, .03, .08, .012, DARK]]);
    const wings = [-1, 1].map(s => {
      const j = R.joint(body, s * .12, .08, -.13);
      j.add([[s * .23, .1, 0, .46, .05, .05, horn, 'bone', 0, 0, s * .36], [s * .2, -.01, -.008, .3, .18, .02, skin2, 'scale', 0, 0, s * .36], [s * .4, .06, -.012, .14, .3, .018, skin2, 'scale', 0, 0, s * .36], [s * .47, .24, 0, .04, .1, .04, BONE, 'bone', 0, 0, s * -.2]]);
      return j;
    });
    const arms = [-1, 1].map(s => { const a = R.joint(body, s * .19, .08, 0); a.add([[s * .02, -.1, 0, .085, .22, .09, c], [s * .025, -.23, .01, .11, .1, .1, c], [s * .025, -.3, .04, .025, .06, .025, BONE, 'bone']]); return a; });
    const fork = R.joint(arms[0], -.03, -.23, .03);
    fork.add([[0, .08, 0, .05, .84, .05, WOOD, 'wood'], [0, .51, 0, .28, .055, .06, IRON, 'metal'], [-.115, .61, 0, .045, .17, .05, IRON, 'metal'], [.115, .61, 0, .045, .17, .05, IRON, 'metal'], [0, .64, 0, .045, .22, .05, IRON, 'metal'], [0, -.36, 0, .08, .08, .08, IRON, 'metal']])
      .glow([[-.115, .72, 0, .06, .07, .06, '#ff7a2a'], [.115, .72, 0, .06, .07, .06, '#ff7a2a'], [0, .78, 0, .065, .08, .065, '#ffd23d']]);
    const tail = R.joint(body, 0, -.14, -.12), tip = R.joint(tail, 0, -.05, -.22);
    tail.add([[0, -.025, -.11, .07, .07, .25, c, 'plain', -.25]]); tip.add([[0, .03, -.09, .055, .055, .2, c, 'plain', .4], [0, .12, -.18, .17, .05, .13, horn, 'bone', .9, .785]]);
    const fire = R.joint(R.root, 0, .95, .5);
    fire.glow([[0, 0, 0, .2, .2, .2, '#ff5a1f', 'plain', .7, .7], [0, 0, 0, .14, .26, .14, '#ffb02e', 'plain', 0, .785], [0, 0, 0, .1, .1, .1, '#fff2a0', 'plain', .3, .3]]);
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), ph = m.id * 2.9, flap = sin(t * (17 + w * 7) + ph), hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      body.position.set(sin(t * 2.3 + ph) * .09 * (1 - w), .86 + sin(t * 4.6 + ph) * .09 - flap * .035 + w * .1, swing(m, 0, -.16, .24));
      body.rotation.set(swing(m, a * .3, -.38, .5), sin(t * 1.4 + ph) * .14 * (1 - w), sin(t * 2.3 + ph) * -.14);
      head.rotation.set(swing(m, -a * .2 + sin(t * 2 + ph) * .06, .1, -.3), sin(t * 1.1 + ph) * .3 * (1 - w) * (1 - a), sin(t * 1.7 + ph) * .16);
      wings.forEach((j, k) => { const s = k ? 1 : -1; j.rotation.set(0, s * (.25 + flap * .25), s * flap * .65); });
      arms[0].rotation.set(swing(m, -.45 + sin(t * 4.6 + ph) * .1, -2.7, -1.45), 0, swing(m, -.35, -.5, .05));
      fork.rotation.set(swing(m, .25 - arms[0].rotation.x * .3, 1.5, 2.95), 0, swing(m, .15, .1, 0));
      arms[1].rotation.set(swing(m, -.3 - a * .4 + sin(t * 3 + ph) * .2, -1.6, -.4), 0, swing(m, .5, .55, .9));
      tail.rotation.set(sin(t * 3 + ph) * .2 - w * .4, sin(t * 4 + ph) * .5, 0); tip.rotation.set(sin(t * 3 + ph - 1) * .3 + w * .8, sin(t * 4 + ph - 1.3) * .6, 0);
      fire.visible = m.wind > .05; fire.scale.setScalar(.25 + w * 1.25 + sin(t * 30) * .08 * w); fire.position.set(0, 1.1 + w * .52, .46 - w * .1); fire.rotation.set(t * 7, t * 9, 0);
    };
  }, {
    death(m, ctx) {                                  // goes out like a firework
      ctx.warn({ x: m.x, z: m.z, r: 1.2, time: .75, color: '#ff7a2a', dmg: 6, knock: 7 });
      ctx.emit(m.x, m.y + 1, m.z, ['#ff5a1f', '#ffb02e', '#fff2a0'], { n: 26, speed: 6, up: 4 }); ctx.tone(1200, 200, .3, 'sawtooth', .08);
    }
  });

  /* =================== djinn: rents a lamp, has a lot of arm =================== */
  mob('djinn', 'Lamp Djinn', { hp: 70, speed: 2.1, reach: 8, wind: .95, rest: 2.1, dmg: 13, r: .44, xp: 21, ranged: '#ffd86a', colors: ['#3a90f0', '#9a52e8', '#24b896'] }, ['moon', 'hoard', 'hourglass', 'stairs', 'volcano'], (R, c) => {
    const light = tint(c, WHITE, .28), mist = tint(c, WHITE, .5), sash = '#f0a030', vest = '#7a2a62', cloth = '#f6ecd4';
    const lamp = R.joint(R.root, 0, .2, .08);
    lamp.add([[0, 0, 0, .34, .17, .46, GOLD, 'metal'], [0, 0, 0, .42, .1, .34, GOLD, 'metal'], [0, .12, -.03, .2, .07, .22, shade(GOLD, 1.2), 'metal'], [0, .19, -.03, .07, .08, .07, '#ff3a5a', 'metal'], [0, .04, .29, .12, .09, .2, GOLD, 'metal', -.35], [0, .1, .4, .09, .08, .09, GOLD, 'metal', -.35], [0, .07, -.3, .06, .2, .07, GOLD, 'metal'], [0, .16, -.25, .06, .05, .14, GOLD, 'metal'], [0, -.11, 0, .22, .06, .28, shade(GOLD, .8), 'metal']]);
    const smoke = [0, 1, 2, 3].map(k => { const j = R.joint(R.root, 0, .42 + k * .18, 0), w = .15 + k * .085, col = tint(c, WHITE, .5 - k * .15); j.glow([[0, 0, 0, w, .2, w * .8, col], [0, .03, 0, w * .76, .18, w * 1.05, col, 'plain', 0, .785]]); return j; });
    const torso = R.joint(R.root, 0, 1.12, 0);
    torso.add([[0, 0, 0, .42, .15, .3, sash, 'cloth'], [.12, -.1, .15, .1, .24, .03, sash, 'cloth', 0, 0, .2], [0, .17, 0, .38, .22, .25, c], [0, .42, 0, .64, .32, .33, c], [-.15, .45, .172, .27, .18, .025, light], [.15, .45, .172, .27, .18, .025, light], [-.29, .37, .01, .11, .42, .37, vest, 'cloth'], [.29, .37, .01, .11, .42, .37, vest, 'cloth'], [0, .56, .175, .34, .06, .03, GOLD, 'metal'], [0, .15, .128, .07, .07, .012, DARK]])
      .glow([[0, .49, .2, .085, .1, .02, '#ff3a5a', 'plain', 0, 0, .785]]);
    const head = R.joint(torso, 0, .6, .02);
    head.add([[0, .15, 0, .31, .3, .28, c], [-.075, .24, .147, .11, .035, .02, DARK, 'plain', 0, 0, -.3], [.075, .24, .147, .11, .035, .02, DARK, 'plain', 0, 0, .3], [0, .15, .165, .065, .1, .055, light], [-.11, .08, .155, .16, .042, .03, DARK, 'fur', 0, 0, .45], [.11, .08, .155, .16, .042, .03, DARK, 'fur', 0, 0, -.45], [-.175, .07, 0, .03, .11, .08, GOLD, 'metal'], [.175, .07, 0, .03, .11, .08, GOLD, 'metal'],
      [0, .34, -.01, .4, .15, .37, cloth, 'cloth'], [0, .46, -.02, .34, .12, .32, cloth, 'cloth', 0, .5], [0, .545, -.03, .21, .09, .21, cloth, 'cloth'], [0, .38, 0, .43, .045, .4, vest, 'cloth', 0, 0, .25], [.02, .58, .15, .06, .24, .04, '#ff5a7a', 'fur', -.25]])
      .glow([[-.07, .185, .147, .07, .042, .012, '#fff2a0'], [.07, .185, .147, .07, .042, .012, '#fff2a0'], [0, .36, .19, .09, .1, .02, '#ff3a5a', 'plain', 0, 0, .785], [0, -.01, .13, .17, .15, .07, mist], [0, -.12, .12, .09, .1, .05, mist, 'plain', .4]]);
    const arms = [-1, 1].map(s => {
      const up = R.joint(torso, s * .41, .5, 0), fore = R.joint(up, s * .02, -.3, 0);
      up.add([[0, 0, 0, .22, .18, .24, c], [s * .02, -.15, 0, .18, .3, .19, c], [s * .02, -.1, 0, .2, .05, .21, GOLD, 'metal']]);
      fore.add([[0, -.1, 0, .16, .24, .17, c], [0, -.2, 0, .2, .15, .2, GOLD, 'metal'], [0, -.33, .01, .17, .14, .15, c], [-s * .09, -.34, .06, .05, .09, .05, light]]);
      return { up, fore, s };
    });
    const orb = R.joint(R.root, 0, 2.1, .2);
    orb.glow([[0, 0, 0, .24, .24, .24, '#ffd86a', 'plain', .7, .7], [0, 0, 0, .14, .14, .14, '#fffbe0']]);
    ring(6, (x, y, a) => orb.glow([[x * .28, y * .28, 0, .09, .05, .05, '#ffd86a', 'plain', 0, 0, -a]]));
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), ph = m.id * 1.2, hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      const bob = sin(t * 1.7 + ph) * .07;
      lamp.position.y = .2 + sin(t * 2.3 + ph) * .04; lamp.rotation.set(sin(t * 1.9 + ph) * .08 + w * .25, sin(t * .8 + ph) * .2, sin(t * 2.6 + ph) * .06 + sin(t * 40) * .06 * w);
      torso.position.set(0, 1.12 + bob + w * .14, swing(m, -a * .02, -.2, .26)); torso.rotation.set(swing(m, a * .2, -.28, .42), swing(m, sin(t * .7 + ph) * .12, 0, 0), sin(t * 1.3 + ph) * .04);
      smoke.forEach((j, k) => {                        // the tail winds from the spout up to the waist
        const f = (k + 1) / 5, wave = sin(t * 3.2 - k * 1.05 + ph) * .13 * sin(f * PI) * (1 + w);
        j.position.set(wave, mix(.3, torso.position.y - .06, f), mix(.45, torso.position.z - a * .2, f) + cos(t * 3.2 - k * 1.05 + ph) * .06);
        j.rotation.y = t * (1.5 + w * 5) + k; j.scale.setScalar(1 + sin(t * 4 - k + ph) * .08 + w * .12);
      });
      head.rotation.set(swing(m, sin(t * 1.1 + ph) * .04, -.25, .14), sin(t * .6 + ph) * .28 * (1 - w) * (1 - a), 0);
      for (const { up, fore, s } of arms) {            // arms folded, until it has to do some work
        up.rotation.set(swing(m, -.35, -2.75, -1.45), 0, s * swing(m, .2, .55, -.12));
        fore.rotation.set(swing(m, -1.45 + (s > 0 ? -.14 : .04), -.55, -.12), 0, -s * swing(m, 1.05, .25, 0));
      }
      orb.visible = m.wind > .08 || (m.strike > .55); orb.rotation.set(t * 3, t * 4, t * 7);
      orb.position.set(0, mix(1.9, 2.3, w) - hit * 1.1 + bob, .15 + hit * .8); orb.scale.setScalar(.25 + w * .75 + sin(t * 28) * .06 * w);
    };
  }, {
    every: 7,
    act(m, ctx, p) {                                 // three little whirlwinds where you are and where you might run
      if (gap(m, p) > 11) return;
      const base = aim(m, p);
      for (const [k, off, time] of [[0, 0, 1], [1, 1.57, 1.25], [2, -1.57, 1.25]]) {
        const x = p.x + (k ? sin(base + off) * 2.4 : 0), z = p.z + (k ? cos(base + off) * 2.4 : 0);
        ctx.warn({ x, z, r: 1.1, time, color: '#ffd86a', dmg: 9, knock: 14 });
        ctx.emit(x, m.y + .3, z, ['#f6ecd4', '#ffd86a'], { n: 8, speed: 2, up: 4 });
      }
      ctx.tone(200, 700, .9, 'sine', .08);
    }
  });

  /* =================== poppet: a voodoo doll that has been sticking pins in back =================== */
  mob('poppet', 'Pin Poppet', { hp: 34, speed: 2.3, reach: 1.7, wind: .75, rest: 1.4, dmg: 10, r: .34, xp: 12, colors: ['#d8508a', '#4a8ae0', '#6ab840'] }, ['sleeper', 'birthday', 'toybox', 'eyes', 'carnival'], (R, c) => {
    const cloth = tint('#d0ae7c', c, .45), dim = shade(cloth, .72), thread = '#2a1a22', hips = R.joint(R.root, 0, .34, 0);
    hips.add([[0, 0, 0, .28, .12, .2, dim, 'cloth']]);
    const legs = [-1, 1].map(s => { const l = R.joint(hips, s * .1, -.02, 0); l.add([[0, -.14, 0, .16, .26, .17, cloth, 'cloth'], [0, -.27, .03, .19, .1, .23, dim, 'cloth'], [0, -.16, .09, .14, .03, .012, thread]]); return l; });
    const body = R.joint(hips, 0, .04, 0);
    body.add([[0, .18, 0, .36, .36, .26, cloth, 'cloth'], [0, .18, .132, .025, .34, .012, thread], [0, .1, .138, .09, .02, .012, thread], [0, .24, .138, .09, .02, .012, thread], [.09, .12, .134, .13, .13, .012, '#f0d050', 'cloth', 0, 0, .25], [-.09, .25, .14, .09, .09, .022, '#e83050', 'cloth', 0, 0, .785],
      [.2, .14, .12, .025, .025, .22, STEEL, 'metal', 0, .6]]).glow([[.27, .14, .21, .09, .09, .09, '#3ad8ff']]);
    const head = R.joint(body, 0, .38, 0);
    const yarn = ring(6, (x, z, a, k) => [x * .16, .48 + (k % 2) * .04, z * .12, .09, .17, .09, k % 2 ? c : shade(c, .7), 'fur', cos(a) * .5, 0, -x * .6]);
    head.add([[0, .24, 0, .56, .46, .42, cloth, 'cloth'], [0, .24, 0, .59, .03, .44, dim, 'cloth'], [-.135, .29, .215, .16, .16, .025, thread], [.14, .28, .215, .12, .12, .025, '#8a1430'], [0, .11, .214, .27, .025, .012, thread], [-.09, .11, .218, .022, .08, .012, thread], [0, .11, .218, .022, .08, .012, thread], [.09, .11, .218, .022, .08, .012, thread], [.19, .39, .214, .1, .02, .012, thread, 'plain', 0, 0, .5], ...yarn,
      [.22, .52, -.02, .028, .24, .028, STEEL, 'metal', 0, 0, -.6], [-.31, .34, -.04, .22, .028, .028, STEEL, 'metal', 0, 0, -.2]])
      .glow([[-.135, .29, .232, .035, .035, .012, WHITE], [-.165, .32, .232, .025, .025, .012, WHITE], [.14, .28, .232, .03, .03, .012, WHITE], [.3, .63, -.02, .11, .11, .11, '#ff2a50'], [-.43, .365, -.04, .1, .1, .1, '#ffd23d']]);
    const arms = [-1, 1].map(s => { const a = R.joint(body, s * .22, .31, 0); a.add([[s * .02, -.12, 0, .12, .28, .13, cloth, 'cloth'], [s * .03, -.29, .01, .15, .12, .15, dim, 'cloth']]); return a; });
    const needle = R.joint(arms[0], -.03, -.3, .04);
    needle.add([[0, 0, .34, .055, .055, .86, STEEL, 'metal'], [0, 0, .81, .03, .03, .12, WHITE, 'metal'], [-.04, 0, -.13, .028, .05, .16, STEEL, 'metal'], [.04, 0, -.13, .028, .05, .16, STEEL, 'metal'], [0, 0, -.22, .11, .05, .03, STEEL, 'metal']])
      .glow([[0, -.09, -.13, .022, .18, .022, '#ff2a50'], [.06, -.2, -.13, .14, .022, .022, '#ff2a50']]);
    const pins = R.joint(R.root, 0, 1.25, 0);        // spare pins that rise while it is working something nasty
    ring(4, (x, z, a, k) => { const col = ['#ff2a50', '#ffd23d', '#3ad8ff', '#8aff5a'][k]; pins.add([[x * .5, -.08, z * .5, .032, .3, .032, STEEL, 'metal']]).glow([[x * .5, .12, z * .5, .12, .12, .12, col]]); });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), ph = m.id * 3.1, hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .85 * a + swing(m, 0, k ? .45 : -.4, k ? .65 : -.8); });
      hips.position.set(0, .34 + abs(sin(g)) * .07 * a + w * .03, swing(m, 0, -.12, .34)); hips.rotation.z = sin(g) * .16 * a;
      body.rotation.set(swing(m, .06 * a, -.24, .48), swing(m, 0, -.75, .35), sin(t * 1.9 + ph) * .05);
      // that head is far too big for it, so it flops about a beat late
      head.rotation.set(swing(m, sin(g * 2 - 1) * .14 * a + sin(t * 1.4 + ph) * .05, -.2, .32), swing(m, sin(t * .6 + ph) * .3 * (1 - a), .55, -.25), sin(g - 1) * .26 * a + Math.sign(sin(t * .5 + ph)) * clamp(abs(sin(t * .5 + ph)) * 4 - 2) * .34 * (1 - a) + sin(t * 36) * .08 * w);
      arms[0].rotation.set(swing(m, -.6 + sin(g) * .4 * a, .9, -1.55), 0, swing(m, -.35, -.55, .1));
      needle.rotation.set(swing(m, .25 - arms[0].rotation.x * .2 - .5, -1.05, 1.5), 0, 0);
      arms[1].rotation.set(swing(m, -sin(g) * .6 * a + sin(t * 2.2 + ph) * .1, -1.8, .5), 0, swing(m, .4, .9, .7));
      pins.visible = m.wind > .2 || hit > .4; pins.rotation.y = t * (3 + w * 5); pins.position.y = .7 + w * .75 - hit * .4; pins.scale.setScalar(m.strike > 0 ? 1 + (1 - m.strike) * .7 : 1.15 - w * .25);
    };
  }, {
    every: 5,
    act(m, ctx, p) {                                 // one very large pin, from above, right where you stand
      if (gap(m, p) > 9) return;
      ctx.warn({ x: p.x, z: p.z, r: 1.15, time: 1.1, color: '#ff2a50', dmg: 10, knock: 7 });
      ctx.emit(p.x, m.y + 3, p.z, ['#ff2a50', '#cfd6e8'], { n: 8, speed: .5 }); ctx.tone(1500, 300, 1, 'triangle', .05);
    }
  });

  /* =================== drowned diver: still down there, still has the anchor =================== */
  mob('diver', 'Drowned Diver', { hp: 96, speed: 1.35, reach: 2.4, wind: 1.05, rest: 1.9, dmg: 18, r: .5, xp: 22, colors: ['#4affd8', '#ffd24a', '#ff5a8a'] }, ['leviathan', 'cathedral', 'lighthouse', 'jelly'], (R, c) => {
    const suit = '#9a8a62', dim = '#76694a', brass = '#d0a040', boot = '#453e4a', weed = '#3a8a52', shell = '#dcd4c4', hips = R.joint(R.root, 0, .66, 0);
    hips.add([[0, 0, 0, .5, .22, .34, dim, 'cloth'], [0, .08, 0, .57, .11, .41, boot, 'metal'], [-.18, .06, .22, .13, .15, .05, IRON, 'metal'], [.18, .06, .22, .13, .15, .05, IRON, 'metal'], [.04, -.12, .19, .06, .24, .02, weed, 'leaf', 0, 0, .15]]);
    const legs = [-1, 1].map(s => {
      const l = R.joint(hips, s * .17, -.04, 0);
      l.add([[0, -.19, 0, .25, .36, .27, suit, 'cloth'], [0, -.47, .05, .33, .24, .42, boot, 'metal'], [0, -.58, .06, .35, .07, .45, brass, 'metal'], [0, -.5, .28, .22, .12, .04, brass, 'metal']]);
      return l;
    });
    const chest = R.joint(hips, 0, .1, 0);
    chest.add([[0, .24, 0, .72, .48, .46, suit, 'cloth'], [0, .51, 0, .68, .13, .52, brass, 'metal'], [-.27, .51, .27, .08, .08, .03, shell, 'metal'], [.27, .51, .27, .08, .08, .03, shell, 'metal'], [0, .51, .27, .08, .08, .03, shell, 'metal'], [0, .22, .235, .09, .44, .02, dim, 'cloth'],
      [-.17, .28, -.31, .22, .46, .19, '#7a6a44', 'metal'], [.17, .28, -.31, .22, .46, .19, '#7a6a44', 'metal'], [.28, .4, .24, .055, .36, .025, weed, 'leaf', 0, 0, -.2], [.33, .2, .235, .045, .2, .025, shade(weed, .8), 'leaf', 0, 0, .25], [-.3, .58, .18, .13, .09, .12, shell, 'stone', 0, .5], [-.36, .5, .24, .07, .07, .07, shell, 'stone']]);
    const helm = R.joint(chest, 0, .58, .02);
    helm.add([...lump(0, .23, 0, .52, .5, .52, brass, 'metal'), [0, .23, .265, .34, .34, .04, shade(brass, .72), 'metal'], [0, .23, .268, .34, .34, .036, shade(brass, .72), 'metal', 0, 0, .785], [0, .51, 0, .14, .09, .14, IRON, 'metal'], [0, .57, 0, .2, .05, .06, IRON, 'metal'], [-.12, .47, .14, .22, .045, .16, weed, 'leaf', 0, .4, .2], [-.25, .35, .18, .045, .24, .025, weed, 'leaf', 0, 0, .15], [.19, .44, .2, .09, .08, .08, shell, 'stone']])
      .glow([[0, .23, .292, .24, .24, .012, c], [0, .23, .294, .24, .24, .01, c, 'plain', 0, 0, .785], [-.075, .29, .302, .09, .035, .008, tint(c, WHITE, .75), 'plain', 0, 0, .7], [-.265, .23, 0, .02, .14, .14, c], [.265, .23, 0, .02, .14, .14, c]]);
    helm.add([[-.055, .235, .304, .05, .06, .008, '#123038'], [.055, .235, .304, .05, .06, .008, '#123038'], [0, .15, .304, .11, .025, .008, '#123038'], [0, .2, .312, .26, .025, .012, brass, 'metal']]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(chest, s * .47, .42, 0);
      a.add([[s * .02, -.16, 0, .23, .36, .25, suit, 'cloth'], [s * .03, -.38, 0, .27, .09, .29, brass, 'metal'], [s * .03, -.52, .01, .24, .2, .26, boot, 'cloth']]);
      return a;
    });
    const anchor = R.joint(arms[0], -.03, -.55, .04);
    anchor.add([[0, -.07, 0, .09, .13, .03, IRON, 'metal'], [0, -.16, 0, .03, .11, .09, IRON, 'metal'], [0, -.25, 0, .15, .1, .07, boot, 'metal'], [0, -.45, 0, .1, .34, .1, '#5e5a70', 'metal'], [0, -.34, 0, .36, .07, .08, '#5e5a70', 'metal'],
      [-.17, -.63, 0, .34, .1, .12, '#5e5a70', 'metal', 0, 0, -.45], [.17, -.63, 0, .34, .1, .12, '#5e5a70', 'metal', 0, 0, .45], [-.34, -.53, 0, .15, .19, .1, IRON, 'metal', 0, 0, .35], [.34, -.53, 0, .15, .19, .1, IRON, 'metal', 0, 0, -.35], [0, -.67, 0, .15, .13, .14, '#5e5a70', 'metal'], [.12, -.6, .07, .09, .08, .06, shell, 'stone'], [-.04, -.42, .07, .05, .22, .02, weed, 'leaf', 0, 0, .3]]);
    const bubbles = [0, 1, 2].map(k => { const j = R.joint(R.root, 0, 1.9, 0); j.glow([[0, 0, 0, .09, .09, .05, '#bfeaff'], [0, 0, 0, .05, .05, .09, '#bfeaff'], [-.015, .02, .048, .03, .03, .01, WHITE]]); return j; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.5, w = ease(clamp(m.wind)), ph = m.id * 1.8, hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      // walking the sea bed: every step heavy, with a little float at the top
      legs.forEach((l, k) => { const q = g + k * PI; l.rotation.x = sin(q) * .46 * a + swing(m, 0, k ? .26 : -.2, k ? .4 : -.55); });
      hips.position.y = .66 + abs(cos(g)) * .08 * a - swing(m, 0, .03, .13); hips.rotation.z = sin(g) * .1 * a + sin(t * .9 + ph) * .03;
      chest.rotation.set(swing(m, .1 + sin(t * 1.4 + ph) * .03, -.3, .6), swing(m, sin(g) * .1 * a, -.45, .28), -sin(g) * .07 * a);
      chest.scale.setScalar(1 + sin(t * 1.4 + ph) * .012);
      helm.rotation.set(swing(m, sin(t * 1.1 + ph) * .05, .2, -.35), swing(m, sin(t * .5 + ph) * .35 * (1 - a), .4, -.2), sin(t * .8 + ph) * .07);
      const [r, l] = arms;
      r.rotation.set(swing(m, -.1 + sin(g) * .15 * a, -2.8, -1.15), 0, swing(m, -.34, -.95, -.05));
      anchor.rotation.set(swing(m, .12 + a * (.5 + sin(g * 2) * .1), .1, -.45), 0, swing(m, .22 + sin(t * 1.7 + ph) * .07, .3, 0));
      l.rotation.set(swing(m, -sin(g) * .35 * a - .05, -2.2, -.7), 0, swing(m, .24, .45, .15));
      bubbles.forEach((j, k) => {
        const q = ((t * .5 + k / 3 + ph) % 1 + 1) % 1;
        j.position.set(sin(q * 7 + k) * .12, 1.78 + q * .55, .1); j.scale.setScalar((.5 + q * .9) * (q > .85 ? (1 - q) / .15 : 1) * (1 + w * .6));
      });
    };
  }, {
    every: 6,
    act(m, ctx, p) {                                 // burps out three slow bubbles
      const d = gap(m, p);
      if (d < 3 || d > 10) return;
      const dir = aim(m, p);
      for (const off of [-.36, 0, .36]) ctx.bolt(m.x, m.y + 1, m.z, dir + off, 3.6, '#8fe8ff', 8, .3);
      ctx.emit(m.x, m.y + 1.6, m.z, ['#bfeaff', '#ffffff'], { n: 12, speed: 2, up: 2 }); ctx.tone(180, 520, .35, 'sine', .11);
    }
  });

  /* =================== dullahan: carries its own head, and uses it =================== */
  mob('dullahan', 'Headless Knight', { hp: 66, speed: 2.5, reach: 7, wind: .85, rest: 1.9, dmg: 15, r: .42, xp: 20, charge: true, colors: ['#4aff6a', '#ff8a2a', '#c060ff'] }, ['chess', 'blades', 'charge', 'railway'], (R, c) => {
    const plate = '#565074', deep = '#35304c', edge = '#8c86ac', cape = shade(c, .42), face = '#cbe0c8', hips = R.joint(R.root, 0, .76, 0);
    hips.add([[0, 0, 0, .42, .17, .28, deep, 'metal'], [0, .07, 0, .45, .07, .31, LEATHER, 'cloth'], [0, .07, .165, .1, .1, .02, BONE, 'bone'], [0, -.16, .15, .18, .3, .035, c, 'cloth']]);
    const legs = [-1, 1].map(s => {
      const thigh = R.joint(hips, s * .15, -.04, 0), shin = R.joint(thigh, 0, -.33, 0);
      thigh.add([[0, -.16, 0, .19, .36, .2, plate, 'metal']]);
      shin.add([[0, .01, .07, .18, .13, .11, edge, 'metal'], [0, -.16, 0, .17, .3, .19, deep, 'metal'], [0, -.33, .07, .22, .12, .34, plate, 'metal'], [0, -.34, -.11, .05, .05, .1, GOLD, 'metal']]);
      return { thigh, shin };
    });
    const chest = R.joint(hips, 0, .08, 0);
    chest.add([[0, .14, 0, .38, .24, .28, deep, 'metal'], [0, .38, 0, .58, .32, .38, plate, 'metal'], [0, .38, .2, .09, .3, .03, edge, 'metal'], [0, .58, 0, .36, .12, .32, edge, 'metal'], [0, .645, 0, .2, .02, .18, DARK],
      [-.4, .52, 0, .32, .2, .38, edge, 'metal', 0, 0, .3], [.37, .5, 0, .24, .15, .32, plate, 'metal', 0, 0, -.3], [-.47, .68, 0, .09, .22, .09, BONE, 'bone', 0, 0, .55], [-.33, .7, -.1, .07, .15, .07, BONE, 'bone', -.3, 0, .2]])
      .glow([[0, .39, .22, .08, .12, .012, c, 'plain', 0, 0, .785]]);
    const flame = [0, 1].map(k => { const j = R.joint(chest, 0, .7 + k * .18, 0); j.glow(k ? [[0, -.02, 0, .13, .16, .13, tint(c, WHITE, .3), 'plain', 0, .7], [0, .1, 0, .075, .13, .075, tint(c, WHITE, .7)]] : [[0, 0, 0, .22, .19, .22, c]]); return j; });
    const cloak = R.joint(chest, 0, .55, -.22);
    cloak.add([[0, -.3, -.02, .62, .62, .04, cape, 'cloth'], [-.2, -.68, -.02, .17, .17, .04, cape, 'cloth'], [.03, -.66, -.02, .14, .13, .04, cape, 'cloth'], [.23, -.7, -.02, .15, .2, .04, cape, 'cloth']]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(chest, s * .39, .46, 0);
      a.add([[s * .01, -.15, 0, .15, .32, .16, deep, 'metal'], [s * .02, -.39, .01, .18, .24, .19, plate, 'metal'], [s * .02, -.29, .01, .2, .05, .21, edge, 'metal'], [s * .02, -.55, .02, .15, .12, .15, deep, 'metal']]);
      return a;
    });
    // the head, tucked in the left hand, with plenty to say
    const head = R.joint(chest, .42, .1, .34);
    head.add([[0, 0, 0, .32, .3, .29, face], [0, .16, -.02, .36, .09, .33, '#8a4426', 'fur'], [0, .02, -.15, .34, .3, .07, '#8a4426', 'fur'], [-.17, .03, -.02, .05, .26, .2, '#8a4426', 'fur'], [.17, .03, -.02, .05, .26, .2, '#8a4426', 'fur'], [.06, .23, .04, .13, .1, .12, '#8a4426', 'fur', 0, 0, -.5], [-.075, .045, .147, .095, .075, .012, DARK], [.075, .045, .147, .095, .075, .012, DARK], [-.075, .11, .15, .12, .032, .014, '#5a2a1a', 'plain', 0, 0, -.35], [.075, .11, .15, .12, .032, .014, '#5a2a1a', 'plain', 0, 0, .35]])
      .glow([[-.075, .04, .156, .05, .045, .012, c], [.075, .04, .156, .05, .045, .012, c]]);
    const mouth = R.joint(head, 0, -.07, .148);
    mouth.add([[0, 0, 0, .18, .06, .012, '#2a0c14'], [-.045, .022, .008, .035, .028, .01, CREAM, 'bone'], [.045, .022, .008, .035, .028, .01, CREAM, 'bone'], [0, -.022, .008, .03, .025, .01, CREAM, 'bone']]);
    const sword = R.joint(arms[0], -.02, -.56, .08);  // a blade made of somebody's spine
    sword.add([[0, 0, -.05, .07, .07, .22, LEATHER, 'cloth'], [0, 0, .09, .28, .09, .08, IRON, 'metal']]);
    for (let k = 0; k < 6; k++) sword.add([[0, 0, .2 + k * .14, .14 - k * .013, .075, .09, BONE, 'bone'], [0, 0, .27 + k * .14, .05, .05, .07, OLD, 'bone']]);
    sword.glow([[0, .045, .52, .025, .012, .7, c]]);
    return (m, t) => {
      const run = m.charging > 0 ? 1 : 0, a = Math.max(m.moving, run), g = m.gait * (run ? 1.5 : 2.1), w = run ? 0 : ease(clamp(m.wind)), ph = m.id * 2.2;
      const st = run ? { wind: 0, strike: 0 } : m;
      legs.forEach((l, k) => {
        const q = g + k * PI;
        l.thigh.rotation.x = sin(q) * (run ? 1 : .65) * a + (k ? w * .5 : -w * .55 + (w > 0 ? sin(t * 17) * .3 * w : 0));
        l.shin.rotation.x = clamp(-cos(q)) * (run ? 1.6 : 1.1) * a + (k ? w * .2 : w * .8);
      });
      hips.position.y = .76 + abs(cos(g)) * (run ? .09 : .045) * a - abs(sin(g)) * .04 * a - w * .1;
      chest.rotation.set(run ? .55 : swing(st, .06 * a + sin(t * 2 + ph) * .02, .42, .5), swing(st, -sin(g) * .18 * a, -.2, .5), sin(g) * .05 * a);
      cloak.rotation.x = run ? 1.25 + sin(t * 22) * .12 : .1 + a * .5 + sin(t * 4 + ph) * .07 + w * (.5 + sin(t * 14) * .1);
      flame.forEach((f, k) => {
        const lick = sin(t * (11 + k * 3) + ph + k * 2);
        f.position.set(lick * .035 * k, .7 + k * .18 + w * k * .12 - run * k * .08, -(run * .2 + w * .04) * k);
        f.scale.set(1 + w * .5, 1 + lick * .25 + w * .9 + run * .3, 1 + w * .5 + run * k * .3); f.rotation.y = t * 3 * (k % 2 ? 1 : -1);
      });
      const [r, l] = arms;
      r.rotation.set(run ? .85 : swing(st, -sin(g) * .5 * a - .2, .75, -1.6), 0, swing(st, -.18, -.5, .1));
      sword.rotation.set(run ? .35 : swing(st, .65, .25, 1.35), 0, 0);
      l.rotation.set(run ? -1.45 : swing(st, -.72 + sin(t * 2 + ph) * .04, -1.5, -1.35), 0, swing(st, -.08, -.22, -.12));
      // the head rides the left hand: gazing about, then held out in front like a battering lantern
      const reach = run ? 1 : w, o = t * 1.3 + ph;
      head.position.set(mix(.47, .18, reach), mix(.13 + sin(t * 2.6 + ph) * .02, .42, reach) + abs(sin(g)) * .04 * a, mix(.34, .66, reach));
      head.rotation.set(run ? -.5 : sin(o * .8) * .14 - .15 - w * .35, run ? 0 : mix(sin(o * .6) * .85, 0, w), run ? sin(t * 26) * .1 : sin(o) * .14 + sin(t * 30) * .1 * w);
      mouth.scale.y = run ? 2.4 : 1 + clamp(sin(t * 9 + ph)) * clamp(sin(t * 1.1 + ph) * 3) * 1.2 + w * 1.5;
    };
  }, {
    death(m, ctx) {                                  // the head keeps going
      const dir = m.face ?? 0;
      ctx.warn({ x: m.x, z: m.z, dir, len: 5.5, width: .9, time: 1, color: '#6aff8a', dmg: 10, knock: 10 });
      ctx.emit(m.x, m.y + 1.4, m.z, ['#4aff6a', '#ffffff'], { n: 24, speed: 4, up: 3 }); ctx.tone(520, 90, .7, 'sawtooth', .09);
    }
  });

  /* =================== waxwick: a birthday candle that got ideas =================== */
  mob('waxwick', 'Waxwick', { hp: 42, speed: 1.9, reach: 1.7, wind: .8, rest: 1.5, dmg: 11, r: .42, xp: 13, colors: ['#f4e2bc', '#f096b4', '#9ccef0'] }, ['dungeon', 'birthday', 'leviathan', 'cathedral', 'library', 'kitchen', 'wedding'], (R, c) => {
    const wax = c, drip = tint(c, WHITE, .35), dim = shade(c, .78), dish = R.joint(R.root);
    dish.add([[0, .05, 0, .8, .07, .5, GOLD, 'metal'], [0, .048, 0, .5, .066, .8, GOLD, 'metal'], [0, .046, 0, .7, .062, .7, GOLD, 'metal'], [0, .1, 0, .66, .04, .66, wax], [.48, .1, 0, .14, .06, .12, GOLD, 'metal'], [.55, .18, 0, .06, .18, .1, GOLD, 'metal'], [.48, .26, 0, .14, .05, .1, GOLD, 'metal'], [-.29, .11, .29, .15, .05, .13, drip], [.27, .11, .33, .1, .045, .1, drip]]);
    const body = R.joint(dish, 0, .11, 0);
    body.add([[0, .14, 0, .56, .28, .52, wax], [0, .38, 0, .46, .24, .43, wax], [0, .58, 0, .4, .2, .38, wax], [-.25, .28, .14, .1, .24, .12, drip], [.27, .2, .06, .08, .3, .1, drip], [.17, .46, .2, .09, .2, .07, drip], [-.2, .54, .12, .08, .16, .1, drip], [.06, .2, -.27, .12, .28, .07, drip], [0, .02, 0, .62, .06, .58, dim],
      [-.1, .5, .218, .1, .13, .02, '#4a2a1a'], [.1, .5, .218, .1, .13, .02, '#4a2a1a'], [0, .32, .222, .2, .09, .02, '#4a2a1a'], [-.05, .355, .234, .045, .045, .012, drip], [.06, .29, .234, .04, .04, .012, drip], [0, .415, .235, .06, .08, .05, drip]])
      .glow([[-.1, .49, .232, .042, .055, .012, '#ffb02e'], [.1, .49, .232, .042, .055, .012, '#ffb02e']]);
    const top = R.joint(body, 0, .68, 0);
    top.add([[0, .04, 0, .45, .12, .42, drip], [0, .1, 0, .3, .02, .28, dim], [-.2, -.03, .15, .08, .14, .08, drip], [.19, -.06, .14, .07, .2, .08, drip], [.22, -.02, -.1, .08, .13, .09, drip], [-.1, -.05, -.21, .09, .18, .06, drip], [0, .17, 0, .035, .13, .035, DARK]]);
    const flame = R.joint(top, 0, .22, 0);
    flame.glow([[0, .09, 0, .17, .19, .17, '#ff7a1a', 'plain', 0, .785], [0, .16, 0, .12, .22, .12, '#ffb02e'], [0, .3, 0, .06, .12, .06, '#ffd23d'], [0, .07, 0, .08, .11, .08, '#fffbe0', 'plain', 0, .3], [0, .07, .09, .03, .05, .012, '#ff5a1f']]);
    const arms = [-1, 1].map(s => {
      const a = R.joint(body, s * .22, .52, 0);
      a.add([[s * .1, -.04, 0, .22, .13, .14, wax, 'plain', 0, 0, s * -.45], [s * .22, -.19, .02, .12, .26, .13, wax], [s * .23, -.35, .03, .17, .13, .16, drip], [s * .2, -.46, .04, .05, .12, .05, drip], [s * .27, -.44, .01, .04, .08, .04, drip]]);
      return a;
    });
    const drops = [0, 1].map(k => { const j = R.joint(dish, 0, .7, 0); j.add([[0, 0, 0, .06, .09, .06, drip]]); return j; });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.1, w = ease(clamp(m.wind)), ph = m.id * 1.7, s2 = m.strike, hit = s2 > 0 ? 1 - ease(clamp((1 - s2 - .42) / .58)) : 0;
      // it shuffles along on its dish, squashing and stretching like something not quite set
      const step = sin(g * 2), jelly = sin(t * 2.4 + ph) * .02 + step * .09 * a + swing(m, 0, .2, -.3) + (s2 > 0 && s2 < .6 ? sin(s2 * 22) * .08 * s2 : 0);
      dish.position.set(0, abs(sin(g)) * .09 * a, 0); dish.rotation.set(sin(g * 2) * .06 * a, sin(g) * .14 * a, sin(g) * .08 * a);
      body.scale.set(1 - jelly * .6, 1 + jelly, 1 - jelly * .6);
      body.rotation.set(swing(m, -.04 * a, -.2, .45), sin(t * .8 + ph) * .12 * (1 - w), sin(t * 1.6 + ph) * .04);
      top.rotation.set(swing(m, sin(g - 1) * .1 * a, -.15, .3), 0, sin(t * 1.9 + ph) * .07);
      const flick = sin(t * 17 + ph) * .1 + sin(t * 29 + ph) * .06;
      flame.scale.set(1 + w * .8 + flick * .4 + hit * .6, 1 + flick + w * 1.1 - hit * .1, 1 + w * .8 + flick * .4 + hit * .6);
      flame.rotation.set(-a * .55 - body.rotation.x * .8, t * 2, sin(t * 7 + ph) * .16);
      arms.forEach((arm, k) => { const s = k ? 1 : -1; arm.rotation.set(swing(m, sin(g + k * PI) * .5 * a + sin(t * 1.5 + k * 2 + ph) * .1, -2.7, -.95), 0, s * swing(m, .1 + sin(t * 1.2 + k + ph) * .06, .55, -.1)); });
      drops.forEach((j, k) => {
        const q = ((t * .55 + k * .5 + ph) % 1 + 1) % 1;
        j.position.set((k ? 1 : -1) * .26, .72 - q * q * .62, k ? .12 : .2); j.visible = q > .1; j.scale.setScalar(.6 + q * .7);
      });
    };
  }, {
    every: 4.5,
    act(m, ctx, p) {                                 // flicks a ring of hot wax about itself
      if (gap(m, p) > 3.5) return;
      ctx.warn({ x: m.x, z: m.z, r: 1.9, time: 1, color: '#ffb060', dmg: 8, knock: 7 });
      ctx.emit(m.x, m.y + 1.2, m.z, ['#f4e2bc', '#ffb02e'], { n: 14, speed: 3, up: 3 }); ctx.tone(300, 120, .3, 'triangle', .08);
    },
    death(m, ctx) {                                  // melts, and two tea lights climb out of the puddle
      ctx.emit(m.x, m.y + .5, m.z, ['#f4e2bc', '#ffb02e', '#ffffff'], { n: 20, speed: 3, up: 2 }); ctx.tone(500, 200, .3, 'sine', .09);
      if (data(m).kin) return;
      ctx.warn({ x: m.x, z: m.z, r: 1.6, time: 1, color: '#ffb060', dmg: 7, knock: 8 });
      for (const s of [-1, 1]) kin(m, ctx, m.x + s * .8, m.z);
    }
  });

  /* =================== lantern: a paper lantern with one eye and no manners =================== */
  mob('lantern', 'Lolling Lantern', { hp: 26, speed: 2.7, reach: 2.1, wind: .65, rest: 1.3, dmg: 9, r: .36, xp: 10, weave: true, colors: ['#f0402a', '#f8a81c', '#3a96e8'] }, ['rave', 'lighthouse', 'kites', 'jelly', 'carnival', 'origami', 'shrine'], (R, c) => {
    const lit = tint(c, '#ffe080', .25), rib = shade(c, .72), cap = '#2a2030', body = R.joint(R.root, 0, 1.08, 0);
    const slices = [];
    for (const [y, h, w, col] of [[-.29, .1, .42, rib], [-.19, .12, .62, c], [-.06, .15, .72, lit], [.09, .15, .72, c], [.21, .11, .62, lit], [.31, .1, .42, rib]])
      slices.push([0, y, 0, w, h, w * .7, col, 'sand'], [0, y, 0, w * .7, h * .98, w, col, 'sand'], [0, y, 0, w * .88, h * .99, w * .88, col, 'sand']);
    body.glow([...slices, [-.2, .1, .352, .06, .26, .012, tint(c, WHITE, .6), 'plain', 0, 0, -.25]]);
    body.add([[0, .39, 0, .38, .1, .38, cap, 'wood'], [0, -.39, 0, .38, .1, .38, cap, 'wood'], [0, .45, 0, .26, .04, .26, GOLD, 'metal'], [-.13, .52, 0, .045, .15, .045, cap, 'wood'], [.13, .52, 0, .045, .15, .045, cap, 'wood'], [0, .6, 0, .32, .05, .06, cap, 'wood'],
      [0, -.19, .372, .42, .14, .02, DARK], [-.14, -.14, .386, .065, .07, .014, CREAM, 'bone'], [-.015, -.15, .386, .055, .09, .014, CREAM, 'bone'], [.12, -.14, .386, .065, .06, .014, CREAM, 'bone'], [-.09, -.245, .386, .05, .05, .014, CREAM, 'bone'], [.08, -.245, .386, .05, .055, .014, CREAM, 'bone'], [.24, .24, .29, .14, .03, .03, rib, 'plain', 0, .5, .7]]);
    const eye = R.joint(body, 0, .08, .385);
    eye.glow([[0, 0, 0, .28, .22, .02, WHITE], [0, 0, -.004, .34, .14, .02, WHITE]]).add([[0, 0, .016, .13, .16, .012, '#2a1a40'], [0, 0, .024, .05, .11, .008, DARK]]).glow([[-.035, .045, .032, .04, .04, .006, WHITE]]);
    const lid = R.joint(body, 0, .2, .4);
    lid.add([[0, 0, 0, .38, .08, .05, rib, 'sand'], [0, -.035, .012, .36, .025, .04, DARK]]);
    const t1 = R.joint(body, 0, -.2, .38), t2 = R.joint(t1, 0, -.16, 0), t3 = R.joint(t2, 0, -.16, 0);
    t1.add([[0, -.08, .015, .19, .19, .045, '#ff5a86', 'scale'], [0, -.08, .042, .03, .17, .012, '#c02a60']]);
    t2.add([[0, -.08, .012, .17, .19, .04, '#ff5a86', 'scale'], [0, -.08, .037, .028, .17, .012, '#c02a60']]);
    t3.add([[0, -.06, .01, .15, .13, .035, '#ff86a8', 'scale'], [0, -.15, .01, .09, .07, .03, '#ff86a8']]);
    const tassel = R.joint(body, 0, -.45, -.06);
    tassel.add([[0, -.03, 0, .1, .08, .1, GOLD, 'metal'], [-.04, -.2, 0, .03, .28, .03, c, 'cloth', 0, 0, -.1], [.04, -.22, 0, .03, .32, .03, c, 'cloth', 0, 0, .1], [0, -.19, -.035, .03, .26, .03, rib, 'cloth']]);
    const sparks = R.joint(body, 0, 0, 0);
    ring(4, (x, z, a, k) => sparks.glow([[x * .6, (k % 2) * .3 - .12, z * .6, .08, .11, .08, '#ffb02e', 'plain', .5, .7], [x * .6, (k % 2) * .3 - .05, z * .6, .04, .07, .04, '#fff2a0']]));
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), ph = m.id * 2.5, hit = m.strike > 0 ? 1 - ease(clamp((1 - m.strike - .42) / .58)) : 0;
      body.position.set(sin(t * 1.7 + ph) * .1 * (1 - w), 1.08 + sin(t * 3.1 + ph) * .1 + w * .14, swing(m, 0, -.26, .42));
      body.rotation.set(swing(m, a * .22 + sin(t * 2.2 + ph) * .06, -.45, .34), sin(t * .9 + ph) * .28 * (1 - w), sin(t * 1.7 + ph) * -.2 * (1 - w) + sin(t * 45) * .05 * w);
      const puff = 1 + w * .2 - hit * .05; body.scale.set(puff, 1 - w * .06 + hit * .08, puff);
      eye.scale.set(1 + w * .25, swing(m, 1, 1.3, .7), 1); eye.position.x = sin(t * 1.3 + ph) * .02;
      // blinks, and squints as it takes aim
      const blink = clamp(sin(t * 1.1 + ph) * 30 - 29);
      lid.position.y = .2 - blink * .12 - hit * .06 + w * .04; lid.rotation.z = sin(t * .7 + ph) * .1;
      // tongue: lolls and licks, coils up to strike, then lashes out flat
      const lick = (k, lag) => swing(m, -.12 + sin(t * 3.4 - lag + ph) * .28 - a * .1 * k, .55 + k * .55, k ? -.08 : -1.52);
      t1.rotation.set(lick(0, 0), 0, sin(t * 2.3 + ph) * .1 * (1 - hit));
      t2.rotation.set(lick(1, 1), 0, sin(t * 2.3 - 1 + ph) * .14 * (1 - hit)); t3.rotation.set(lick(1.2, 2), 0, sin(t * 2.3 - 2 + ph) * .18 * (1 - hit));
      const long = m.strike > 0 ? 1 + hit * .9 : 1 - w * .15; t1.scale.y = long;
      tassel.rotation.set(-body.rotation.x + a * .5 + sin(t * 3.6 + ph) * .2, 0, -body.rotation.z + sin(t * 2.8 + ph) * .26);
      sparks.rotation.y = t * (1.5 + w * 7); sparks.scale.setScalar(1 - w * .3 + hit * .8);
    };
  }, {
    death(m, ctx) {                                  // paper and candle: you can guess
      ctx.warn({ x: m.x, z: m.z, r: 1.4, time: .8, color: '#ff8a2a', dmg: 8, knock: 6 });
      ctx.emit(m.x, m.y + 1.1, m.z, ['#ff5a1f', '#ffb02e', '#2a2030'], { n: 28, speed: 4, up: 4 }); ctx.tone(260, 800, .25, 'sawtooth', .08);
    }
  });

  /* =================== chattering totem: three skulls who could not agree who goes on top =================== */
  mob('totem', 'Chattering Totem', { hp: 54, speed: 1.6, reach: 8, wind: .95, rest: 2, dmg: 10, r: .42, xp: 18, ranged: '#c86aff', colors: ['#c05aff', '#ff4a4a', '#3ad0ff'] }, ['dungeon', 'eyes', 'boneyard', 'shrine', 'mammoth', 'seed', 'volcano'], (R, c) => {
    const base = R.joint(R.root, 0, .28, 0);
    base.scale.setScalar(1.16);
    base.add([[0, 0, 0, .56, .15, .46, OLD, 'bone'], [0, .02, 0, .82, .1, .1, BONE, 'bone', 0, .7], [0, .02, 0, .82, .1, .1, BONE, 'bone', 0, -.7], [0, .09, 0, .36, .08, .32, LEATHER, 'cloth'], [0, -.01, .24, .16, .1, .04, c, 'cloth']]);
    const feet = [-1, 1].map(s => { const f = R.joint(base, s * .22, -.04, 0); f.add([[0, -.08, .02, .11, .18, .11, BONE, 'bone'], [0, -.17, .08, .18, .08, .24, OLD, 'bone'], [-.05, -.18, .22, .05, .055, .07, BONE, 'bone'], [.05, -.18, .22, .05, .055, .07, BONE, 'bone']]); return f; });
    // bottom skull: broad and tusked
    const a1 = R.joint(base, 0, .3, 0), j1 = R.joint(a1, 0, -.11, .04);
    a1.add([[0, .06, 0, .52, .28, .42, BONE, 'bone'], [0, .17, .19, .56, .08, .08, OLD, 'bone'], [0, .17, .234, .5, .032, .012, c], [-.22, -.01, .214, .045, .11, .012, c], [.22, -.01, .214, .045, .11, .012, c], [-.13, .07, .212, .14, .12, .012, DARK], [.13, .07, .212, .14, .12, .012, DARK], [0, -.02, .212, .06, .06, .012, DARK], [-.12, -.09, .2, .06, .06, .03, CREAM, 'bone'], [0, -.09, .21, .06, .07, .03, CREAM, 'bone'], [.12, -.09, .2, .06, .06, .03, CREAM, 'bone']]).glow([[-.13, .07, .222, .07, .065, .012, c], [.13, .07, .222, .07, .065, .012, c]]);
    j1.add([[0, -.07, .06, .42, .09, .34, OLD, 'bone'], [-.2, .02, .19, .065, .17, .065, CREAM, 'bone', 0, 0, .3], [.2, .02, .19, .065, .17, .065, CREAM, 'bone', 0, 0, -.3]]);
    // middle skull: one huge eye and ram horns
    const a2 = R.joint(a1, 0, .37, 0), j2 = R.joint(a2, 0, -.09, .03);
    a2.add([[0, .05, 0, .42, .26, .36, '#d8cca8', 'bone'], [0, .175, .183, .3, .03, .012, c], [0, .07, .182, .19, .18, .012, DARK], [0, -.05, .183, .04, .05, .012, DARK], [-.26, .12, -.02, .14, .09, .11, WOOD, 'bone', 0, 0, .35], [.26, .12, -.02, .14, .09, .11, WOOD, 'bone', 0, 0, -.35], [-.35, .03, -.01, .09, .17, .09, WOOD, 'bone', 0, 0, -.25], [.35, .03, -.01, .09, .17, .09, WOOD, 'bone', 0, 0, .25], [-.31, -.07, .04, .12, .07, .08, WOOD, 'bone'], [.31, -.07, .04, .12, .07, .08, WOOD, 'bone']])
      .glow([[0, .07, .192, .11, .11, .012, c, 'plain', 0, 0, .785]]).add([[0, .07, .202, .035, .08, .008, DARK]]);
    j2.add([[0, -.06, .05, .32, .08, .28, OLD, 'bone'], [-.09, 0, .175, .04, .06, .03, CREAM, 'bone'], [.09, 0, .175, .04, .06, .03, CREAM, 'bone']]);
    // top skull: small, painted, wearing feathers
    const a3 = R.joint(a2, 0, .31, 0), j3 = R.joint(a3, 0, -.07, .03);
    const plume = ring(5, (x, z, a, k) => { const s = (k - 2) / 2; return [s * .2, .29 - abs(s) * .08, -.07, .075, .3 - abs(s) * .06, .03, k % 2 ? WHITE : c, 'fur', -.25, 0, -s * .75]; });
    a3.add([[0, .05, 0, .32, .23, .29, BONE, 'bone'], [-.075, .07, .147, .09, .08, .012, DARK], [.075, .07, .147, .09, .08, .012, DARK], [0, .145, .147, .045, .09, .012, c], [0, -.01, .148, .035, .045, .012, DARK], [0, .17, 0, .34, .05, .31, LEATHER, 'cloth'], ...plume]).glow([[-.075, .07, .157, .045, .045, .012, c], [.075, .07, .157, .045, .045, .012, c]]);
    j3.add([[0, -.045, .045, .24, .065, .22, OLD, 'bone'], [-.05, .002, .14, .035, .045, .025, CREAM, 'bone'], [.05, .002, .14, .035, .045, .025, CREAM, 'bone']]);
    const orb = R.joint(R.root, 0, .95, .55);
    orb.glow([[0, 0, 0, .18, .18, .18, c, 'plain', .7, .7], [0, 0, 0, .09, .26, .09, tint(c, WHITE, .6), 'plain', 0, .785]]);
    const skulls = [[a1, j1, .3], [a2, j2, .37], [a3, j3, .31]];
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind)), ph = m.id * 1.3, s2 = m.strike, hit = s2 > 0 ? 1 - ease(clamp((1 - s2 - .42) / .58)) : 0;
      base.position.y = .28 + abs(sin(g)) * .1 * a; base.rotation.set(sin(g * 2) * .06 * a, 0, sin(g) * .1 * a);
      feet.forEach((f, k) => { f.rotation.x = sin(g + k * PI) * .8 * a + (k ? w * .2 : -w * .2); });
      skulls.forEach(([skull, jaw, y], k) => {
        // they wobble a beat apart, drift apart to cast, then bite one after another
        const lag = k * .9, bite = s2 > 0 ? out(clamp((1 - s2 - k * .08) * 3.6)) * hit : 0;
        skull.position.set(sin(g - lag) * .07 * k * a + sin(t * 1.9 + ph - lag) * .018 * k, y + w * .12 + abs(sin(g - lag)) * .04 * a * k + bite * .05, bite * .13 * (k + 1) - w * .04 * k);
        skull.rotation.set(swing(m, sin(t * 1.3 + ph + lag) * .06, -.26, .18), swing(m, sin(t * (.6 + k * .23) + ph + k * 2.1) * .8 * (1 - a * .6), 0, 0), sin(g - lag) * .17 * a + sin(t * 1.6 + lag + ph) * .05);
        const chatter = clamp(sin(t * .9 + ph + k * 2.1) * 3 - 2) * abs(sin(t * 19 + k));
        jaw.rotation.x = chatter * .4 + w * abs(sin(t * 22 + k * 1.3)) * .6 + (s2 > 0 ? hit * .7 * (1 - bite * .6) : 0);
      });
      orb.visible = m.wind > .15; orb.position.set(0, 1.1, .56 + w * .12); orb.scale.setScalar(.2 + w * 1.15 + sin(t * 26) * .08 * w); orb.rotation.set(t * 5, t * 8, 0);
    };
  }, {
    every: 6.5,
    act(m, ctx, p) {                                 // each skull spits in its own direction
      if (gap(m, p) > 10) return;
      const dir = aim(m, p);
      [-.55, 0, .55].forEach((off, k) => ctx.bolt(m.x, m.y + .6 + k * .3, m.z, dir + off, 4.6, '#c86aff', 7, .22));
      ctx.tone(400, 700, .1, 'square', .07); ctx.tone(500, 300, .2, 'square', .05);
    },
    death(m, ctx) {                                  // and they land where they please
      for (let k = 0; k < 3; k++) {
        const a = m.id + k * TAU / 3, x = m.x + sin(a) * 2, z = m.z + cos(a) * 2;
        ctx.warn({ x, z, r: .9, time: 1 + k * .15, color: '#e8dfc4', dmg: 7, knock: 7 });
        ctx.emit(x, m.y + 2, z, ['#e8dfc4', '#c86aff'], { n: 8, speed: 2 });
      }
      ctx.tone(350, 80, .4, 'sawtooth', .08);
    }
  });

  return M;
}
