// Shared monsters and elementals: the everyday beasts of many floors. Jointed, textured, fully animated.
export function createBaseC(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const over = v => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;       // runs past the mark, then comes back
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min, PI = Math.PI, TAU = PI * 2;
  const frac = v => v - Math.floor(v);
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = over(clamp((1 - m.strike) * 3.2)), r = ease(clamp((.55 - m.strike) / .55)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  // the wind-up as a 0..1 weight that lets go through the strike, so nothing snaps at the release
  const wound = m => m.strike > 0 ? 1 - out(clamp((1 - m.strike) * 3.2)) : ease(clamp(m.wind));
  const DARK = '#17121f', WHITE = '#ffffff', CREAM = '#fff4dc', HORN = '#efe2c0', IRON = '#6a6e82', STEEL = '#b8c0d4', BRASS = '#d0a444';

  /* ---------- shared shapes ---------- */
  // a rounded lump out of crossed blocks
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .66, d * .74, c, kind], [x, y, z, w * .72, h, d * .7, c, kind], [x, y, z, w * .7, h * .7, d, c, kind], [x, y, z, w * .87, h * .85, d * .87, c, kind]];
  const both = fn => [...fn(-1), ...fn(1)];
  const ring = (n, fn, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + turn; return fn(sin(a), cos(a), a, k); });

  /* ---------- a two-bone leg that puts its foot where it is told ---------- */
  // o: x, y (hip height), z, a, b (bone lengths), bend (1 knee forward, -1 back), rest (foot z), sole (ankle height),
  //    toe, heel (how far the foot reaches each way, so a tipped foot is raised clear of the floor)
  function limb(R, parent, o) {
    const top = R.joint(parent, o.x, o.y, o.z), low = R.joint(top, 0, -o.a, 0);
    const solve = (dz, dy) => {
      const d = clamp(Math.hypot(dz, dy), abs(o.a - o.b) + .01, o.a + o.b - .002), line = Math.atan2(-dz, -dy);
      const at = Math.acos(clamp((o.a * o.a + d * d - o.b * o.b) / (2 * o.a * d), -1, 1));
      const knee = PI - Math.acos(clamp((o.a * o.a + o.b * o.b - d * d) / (2 * o.a * o.b), -1, 1));
      return [line - o.bend * at, o.bend * knee];
    };
    const rest = solve(o.rest ?? 0, (o.sole ?? 0) - o.y), flat = -(rest[0] + rest[1]);
    const leg = {
      top, low, o, flat,
      set(dz, dy) {
        let [p, q] = solve(dz, dy);
        const tip = sin(p + q + flat), rise = tip > 0 ? tip * (o.toe ?? 0) : -tip * (o.heel ?? 0);
        if (rise > .004) [p, q] = solve(dz, dy + rise);
        top.rotation.x = p; low.rotation.x = q;
      },
      // boxes hung on the ankle, level with the floor when standing: [x, up, forward, w, h, d, colour, pattern]
      foot(list) { const c = cos(flat), s = sin(flat); low.add(list.map(([x, y, z, w, h, d, col, kind = 'plain']) => [x, -o.b + y * c - z * s, y * s + z * c, w, h, d, col, kind, flat])); return leg; }
    };
    leg.set(o.rest ?? 0, (o.sole ?? 0) - o.y);
    return leg;
  }
  // walk a leg: the planted foot slides back exactly as fast as the body goes forward (D = ground covered per cycle)
  function tread(leg, m, off, D, duty, lift, bob = 0, dz = 0, dy = 0) {
    const p = frac(m.gait / (1.6 * D) + off), a = clamp(m.moving), o = leg.o;
    let z, y = 0;
    if (p < duty) z = (.5 - p / duty) * D * duty;
    else { const u = (p - duty) / (1 - duty); z = (ease(u) - .5) * D * duty; y = sin(u * PI) * lift; }
    leg.top.position.y = o.y + bob;
    leg.set((o.rest ?? 0) + z * a + dz, (o.sole ?? 0) - o.y - bob + y * a + dy);
  }
  const cycle = (m, D) => m.gait / (1.6 * D) * TAU;                 // walking phase in radians

  /* ---------- what the host's thinking hooks share ---------- */
  const data = m => (m.data ??= {});
  const aim = (m, p) => Math.atan2(p.x - m.x, p.z - m.z);
  const far = (m, p) => p ? Math.hypot(p.x - m.x, p.z - m.z) : 99;
  const free = (ctx, x, z) => !ctx.solid(ctx.toCell(x), ctx.toCell(z));

  const make = build => color => { const R = kit.rig(), pose = build(R, color); R.done(); return { ...R, pose }; };
  const B = {};
  const mob = (key, name, stats, fits, build, hooks) => { B[key] = { name, stats, rig: make(build), ...(hooks && { hooks }), fits }; };

  /* =================== Cinder Drake: two legs, two wings, one bad temper =================== */
  mob('drake', 'Cinder Drake', { hp: 70, speed: 2.3, reach: 9, wind: .85, rest: 2.2, dmg: 13, r: .42, xp: 18, ranged: '#ff8a2a', colors: ['#c8402a', '#3a8a5a', '#6a48b0'] },
    ['hoard', 'volcano', 'anvil', 'shrine', 'origami', 'dungeon'], (R, c) => {
      const belly = tint(c, '#ffe4a0', .62), dark = shade(c, .58), skin = tint(c, '#ffb04a', .45), claw = '#f8eed4';
      const body = R.joint(R.root, 0, .8, 0);
      body.add([...lump(0, .02, .12, .52, .5, .48, c, 'scale'), ...lump(0, -.02, -.2, .42, .4, .42, c, 'scale'),
        [0, -.17, .27, .34, .14, .12, belly, 'bone'], [0, -.25, .13, .36, .08, .15, belly, 'bone'], [0, -.23, -.04, .3, .08, .15, shade(belly, .9), 'bone'], [0, -.04, .365, .3, .14, .03, belly, 'bone']]);
      for (let k = 0; k < 4; k++) body.add([[0, .27 - k * .02, .16 - k * .14, .06, .16 - k * .02, .09, HORN, 'bone', -.55]]);
      const neck = R.joint(body, 0, .14, .3);
      neck.add([[0, .13, .05, .24, .34, .24, c, 'scale', .34], [0, .37, .14, .2, .26, .2, c, 'scale', .38], [0, .13, .18, .15, .32, .05, belly, 'bone', .34], [0, .36, .26, .12, .24, .04, belly, 'bone', .38],
        [0, .24, -.09, .05, .12, .1, HORN, 'bone', -.3], [0, .44, -.01, .05, .11, .09, HORN, 'bone', -.3]]);
      const head = R.joint(neck, 0, .52, .2);
      head.add([[0, .08, .04, .34, .24, .3, c, 'scale'], [0, .04, .28, .22, .15, .24, c, 'scale'], [0, .115, .36, .16, .05, .1, dark, 'scale'], [0, .2, .11, .38, .07, .15, dark, 'scale', -.12],
        ...both(s => [[s * .13, .26, -.11, .075, .075, .32, HORN, 'bone', .45, -s * .22], [s * .18, .36, -.27, .045, .045, .16, HORN, 'bone', .85, -s * .3],
          [s * .19, .06, -.05, .035, .22, .18, skin, 'cloth', 0, -s * .7], [s * .24, .08, -.1, .025, .04, .2, HORN, 'bone', .1, -s * .7],
          [s * .06, .12, .405, .045, .03, .02, DARK], [s * .085, -.05, .37, .035, .075, .035, claw, 'bone'], [s * .09, -.035, .28, .03, .045, .03, claw, 'bone']])])
        .add(both(s => [[s * .105, .12, .192, .11, .082, .02, '#fff27a'], [s * .105, .12, .204, .028, .082, .008, '#2a0a02']]));
      const jaw = R.joint(head, 0, -.04, .06);
      jaw.add([[0, -.05, .19, .19, .07, .36, dark, 'scale'], [0, -.1, .1, .05, .09, .06, HORN, 'bone'], [0, -.008, .18, .11, .02, .26, '#d8485a'], ...both(s => [[s * .075, .02, .32, .03, .07, .03, claw, 'bone'], [s * .08, .005, .2, .028, .04, .028, claw, 'bone']])]);
      const flame = R.joint(head, 0, -.04, .52);
      flame.glow([...lump(0, 0, 0, .24, .24, .24, '#ff6a1f'), [0, 0, .04, .16, .16, .22, '#ffb02e'], [0, 0, .08, .09, .09, .2, '#fff6c0']]);
      const tail = R.joint(body, 0, -.01, -.38), tip = tail;
      tail.add([[0, 0, -.19, .24, .22, .44, c, 'scale'], [0, -.1, -.18, .14, .06, .4, belly, 'bone'], [0, .15, -.12, .05, .1, .09, HORN, 'bone', -.6], [0, .14, -.3, .045, .09, .08, HORN, 'bone', -.6]]);
      tip.add([[0, 0, -.57, .14, .13, .4, c, 'scale'], [0, .09, -.54, .04, .08, .07, HORN, 'bone', -.6], [0, 0, -.8, .3, .045, .13, skin, 'cloth'], [0, 0, -.89, .2, .045, .11, skin, 'cloth'], [0, 0, -.97, .09, .04, .09, skin, 'cloth'], [0, .01, -.82, .05, .07, .26, dark, 'scale']]);
      const wings = [-1, 1].map(s => {
        const a = R.joint(body, s * .22, .18, .12), b = R.joint(a, s * .46, .2, 0);
        a.add([[s * .23, .1, 0, .52, .08, .08, dark, 'scale', 0, 0, s * .41], [s * .09, -.06, -.015, .17, .26, .025, skin, 'cloth'], [s * .25, -.02, -.015, .17, .34, .025, skin, 'cloth'], [s * .41, .02, -.015, .17, .4, .025, skin, 'cloth']]);
        b.add([[s * .24, .03, 0, .5, .06, .065, dark, 'scale', 0, 0, s * .12], [0, .09, .01, .06, .13, .06, claw, 'bone', 0, 0, -s * .5],
          [s * .14, -.18, .004, .035, .42, .04, dark, 'bone', 0, 0, s * .18], [s * .31, -.14, .004, .03, .38, .035, dark, 'bone', 0, 0, s * .48],
          [s * .07, -.18, -.015, .15, .38, .022, skin, 'cloth'], [s * .21, -.14, -.015, .15, .36, .022, skin, 'cloth'], [s * .34, -.09, -.015, .13, .28, .022, skin, 'cloth'], [s * .45, -.02, -.015, .1, .15, .022, skin, 'cloth'], [s * .52, .06, 0, .05, .1, .04, claw, 'bone', 0, 0, -s * 1]]);
        return { a, b, s };
      });
      const legs = [-1, 1].map(s => {
        const l = limb(R, R.root, { x: s * .25, y: .7, z: -.08, a: .38, b: .42, bend: 1, sole: .05, toe: .28, heel: .13 });
        l.top.add([...lump(s * .02, -.1, 0, .24, .38, .32, c, 'scale'), [s * .02, -.3, 0, .14, .14, .16, c, 'scale']]);
        l.low.add([[0, -.17, 0, .11, .36, .12, dark, 'scale'], [0, -.04, -.06, .05, .08, .08, HORN, 'bone', .4]]);
        return l.foot([[0, 0, .06, .2, .09, .24, dark, 'scale'], [-.07, -.015, .22, .05, .055, .12, claw, 'bone'], [0, -.015, .23, .05, .055, .13, claw, 'bone'], [.07, -.015, .22, .05, .055, .12, claw, 'bone'], [0, -.01, -.1, .045, .045, .09, claw, 'bone']]);
      });
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, 1.25), w = wound(m), br = sin(t * 2.2 + m.id);
        const bob = abs(cos(g)) * .06 * a - .03 * a + br * .012;
        legs.forEach((l, k) => tread(l, m, k * .5, 1.25, .58, .2, bob - w * .08));
        body.position.set(0, .8 + bob - w * .06, swing(m, 0, -.14, .14));
        body.rotation.set(swing(m, .05 * a, -.3, .06), sin(g) * .09 * a, sin(g) * .05 * a);
        neck.rotation.set(swing(m, sin(g * 2) * .06 * a + br * .05, -.6, .68), sin(t * .8 + m.id) * .16 * (1 - a) * (1 - w) - sin(g) * .08 * a, 0);
        head.rotation.set(swing(m, -sin(g * 2 - .6) * .06 * a - br * .03, .55, -.55) - body.rotation.x * .5, sin(t * .8 + m.id - .8) * .24 * (1 - w), sin(t * .55 + m.id * 2) * .08 * (1 - w));
        jaw.rotation.x = swing(m, .1 + max(0, sin(t * 1.1 + m.id) - .8) * 1.6, .55, .85);
        const f = m.strike > 0 ? m.strike * 1.6 - .5 : w * 1.15 + sin(t * 40) * .07 * w;
        flame.visible = f > .08; flame.scale.setScalar(max(.01, f)); flame.rotation.z = t * 9;
        for (const o of wings) {
          const flap = sin(t * 2.2 + m.id) * .06 + sin(g * 2) * .09 * a;
          o.a.rotation.set(0, o.s * swing(m, .92 - a * .2, .08, .55), o.s * swing(m, .06 + flap, .5, -.4));
          o.b.rotation.set(0, o.s * swing(m, .62, -.05, .35), o.s * swing(m, -.8 + flap, -.05, -.35));
        }
        tail.rotation.set(swing(m, -.14, -.34, .25), sin(g - 1) * .28 * a + sin(t * 1.5 + m.id) * .2 * (1 - a), 0);
              };
    });

  /* =================== Gryphon: eagle in front, lion behind =================== */
  mob('griffin', 'Gryphon', { hp: 78, speed: 3, reach: 5, wind: .7, rest: 1.8, dmg: 15, r: .45, xp: 20, leaper: true, colors: ['#c8923a', '#8a6ab8', '#c85a4a'] },
    ['kites', 'titanwalk', 'hoard', 'chess', 'stairs', 'origami'], (R, c) => {
      const white = tint(c, WHITE, .78), dark = shade(c, .62), beak = '#ffb020', claw = '#3a2c28';
      const body = R.joint(R.root, 0, .84, 0);
      body.add([...lump(0, .05, .19, .52, .52, .42, white, 'fur'), ...lump(0, -.02, -.2, .42, .4, .5, c, 'fur'), ...lump(0, .02, -.36, .46, .42, .28, c, 'fur'),
        [0, -.17, .35, .34, .18, .08, white, 'fur'], [0, -.28, .29, .2, .12, .08, white, 'fur'], [0, -.04, .41, .26, .2, .03, tint(c, WHITE, .5), 'fur'], [0, .22, -.12, .18, .07, .42, dark, 'fur'],
        ...both(s => [[s * .25, .14, .16, .06, .24, .2, white, 'fur', 0, 0, s * .2], [s * .27, -.02, .12, .05, .18, .16, tint(c, WHITE, .4), 'fur', 0, 0, s * .3]])]);
      const head = R.joint(body, 0, .26, .34);
      head.add([[0, .08, .02, .3, .3, .28, white, 'fur', .35], ...lump(0, .3, .1, .36, .34, .34, white, 'fur'),
        [0, .29, .32, .18, .14, .14, beak, 'bone'], [0, .26, .42, .13, .11, .09, beak, 'bone'], [0, .18, .455, .09, .11, .06, shade(beak, .85), 'bone'], [0, .34, .39, .06, .05, .06, shade(beak, .75)],
        [0, .5, -.02, .07, .24, .11, white, 'fur', -.75], [0, .48, -.16, .06, .22, .09, c, 'fur', -1.15],
        ...both(s => [[s * .09, .5, -.05, .05, .2, .09, white, 'fur', -.85, 0, -s * .3], [s * .11, .41, .24, .16, .055, .11, dark, 'fur', 0, -s * .15, s * .24], [s * .19, .45, -.02, .07, .24, .06, c, 'fur', -.35, 0, -s * .4], [s * .22, .57, -.07, .04, .1, .04, dark, 'fur', -.35, 0, -s * .4], [s * .19, .22, .08, .06, .14, .18, white, 'fur', .3, -s * .3]])])
        .add([...both(s => [[s * .105, .335, .272, .1, .082, .012, '#fff04a'], [s * .095, .335, .28, .04, .06, .006, '#1a0c02']]), [0, .19, .32, .12, .05, .16, shade(beak, .8), 'bone'], [0, .215, .3, .07, .02, .1, '#d85a6a']]);
      const tail = R.joint(body, 0, .06, -.48);
      tail.add([[0, .03, -.13, .09, .09, .3, c, 'fur', .25], [0, .14, -.32, .08, .08, .24, c, 'fur', .8], [0, .29, -.39, .075, .2, .075, c, 'fur', -.2], ...lump(0, .45, -.37, .18, .2, .18, dark, 'fur'), [0, .57, -.36, .08, .1, .08, white, 'fur']]);
      const wings = [-1, 1].map(s => {
        const a = R.joint(body, s * .25, .2, .06), b = R.joint(a, s * .52, .06, 0);
        a.add([[s * .26, .04, 0, .56, .12, .1, c, 'fur', 0, 0, s * .1], [s * .2, .11, .01, .36, .06, .11, dark, 'fur', 0, 0, s * .1],
          [s * .09, -.14, -.02, .16, .32, .035, white, 'fur'], [s * .25, -.15, -.025, .16, .38, .035, c, 'fur'], [s * .41, -.15, -.02, .16, .42, .035, white, 'fur'], [s * .26, -.03, .02, .5, .1, .03, dark, 'fur', 0, 0, s * .1]]);
        b.add([[s * .2, .02, 0, .42, .09, .085, c, 'fur'], [s * .08, -.17, -.02, .13, .38, .03, c, 'fur', 0, 0, s * .12], [s * .21, -.16, -.035, .12, .4, .028, dark, 'fur', 0, 0, s * .32],
          [s * .34, -.13, -.02, .11, .4, .028, c, 'fur', 0, 0, s * .58], [s * .45, -.075, -.035, .1, .39, .026, dark, 'fur', 0, 0, s * .86], [s * .54, -.01, -.02, .09, .36, .026, c, 'fur', 0, 0, s * 1.15]]);
        return { a, b, s };
      });
      const fore = [-1, 1].map(s => {
        const l = limb(R, R.root, { x: s * .2, y: .68, z: .25, a: .36, b: .38, bend: -1, sole: .05, rest: .03, toe: .25, heel: .07 });
        l.top.add([...lump(0, -.08, 0, .2, .32, .24, white, 'fur'), [0, -.27, 0, .13, .2, .14, white, 'fur']]);
        l.low.add([[0, -.17, 0, .09, .36, .09, beak, 'scale'], [0, -.03, 0, .13, .1, .13, white, 'fur']]);
        return l.foot([[0, 0, .02, .13, .08, .13, beak, 'scale'], [-.08, -.015, .11, .045, .055, .14, beak, 'scale'], [0, -.015, .13, .045, .055, .16, beak, 'scale'], [.08, -.015, .11, .045, .055, .14, beak, 'scale'],
          [-.08, -.03, .2, .03, .05, .07, claw, 'bone'], [0, -.03, .23, .03, .05, .07, claw, 'bone'], [.08, -.03, .2, .03, .05, .07, claw, 'bone']]);
      });
      const hind = [-1, 1].map(s => {
        const l = limb(R, R.root, { x: s * .22, y: .7, z: -.36, a: .4, b: .4, bend: 1, sole: .06, toe: .2, heel: .07 });
        l.top.add([...lump(0, -.1, 0, .22, .38, .3, c, 'fur'), [0, -.3, 0, .14, .18, .16, c, 'fur']]);
        l.low.add([[0, -.19, 0, .11, .38, .12, c, 'fur']]);
        return l.foot([[0, 0, .05, .18, .11, .24, c, 'fur'], [-.05, -.02, .17, .06, .07, .05, tint(c, WHITE, .5), 'fur'], [.05, -.02, .17, .06, .07, .05, tint(c, WHITE, .5), 'fur']]);
      });
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, 1.35), w = wound(m), air = m.leap > 0, br = sin(t * 2 + m.id);
        const bob = sin(g * 2) * .035 * a + br * .012 - w * .16, up = air ? sin(clamp(1 - m.leap / .45) * PI) : 0;
        fore.forEach((l, k) => { tread(l, m, [0, .5][k], 1.35, .6, .2, bob, w * .1); if (air) { l.top.position.y = .68 + up * .7; l.set(.45, -.34); } else if (m.strike > 0) l.set(.03 + m.strike * .3, -.63 - bob + m.strike * .2); });
        hind.forEach((l, k) => { tread(l, m, [.62, .12][k], 1.35, .62, .16, bob + w * .04, -w * .05); if (air) { l.top.position.y = .7 + up * .7; l.set(-.5, -.48); } });
        body.position.set(0, .84 + bob + up * .7, swing(m, 0, -.16, .18));
        body.rotation.set(air ? -.32 + (1 - m.leap / .45) * .7 : swing(m, sin(g * 2 + 1) * .04 * a, .18, -.12), 0, sin(g) * .035 * a);
        head.rotation.set(swing(m, sin(g * 2) * .07 * a + br * .03, .25, -.2) - body.rotation.x * .5, sin(t * .9 + m.id) * .3 * (1 - a) * (1 - w), sin(t * 2.6 + m.id) * .05 + (sin(t * .5 + m.id) > .9 ? .25 : 0));
        tail.rotation.set(swing(m, br * .06, -.35, .4) + (air ? .5 : 0), sin(t * 2 + m.id) * .3 + sin(g) * .2 * a, 0);
        for (const o of wings) {
          const flap = air ? sin(t * 24) * .6 : 0;
          o.a.rotation.set(0, o.s * (air ? .1 : swing(m, 1.3, .15, .35)), o.s * (air ? .3 + flap : swing(m, .34 + br * .04 + sin(g * 2) * .07 * a, .72 + sin(t * 26) * .08 * w, -.45)));
          o.b.rotation.set(0, o.s * (air ? 0 : swing(m, .25, 0, 0)), o.s * (air ? flap * .8 : swing(m, -.62, .22, -.45)));
        }
      };
    });

  /* =================== Crowned Basilisk: six legs and a stare =================== */
  mob('basilisk', 'Crowned Basilisk', { hp: 72, speed: 1.7, reach: 1.7, wind: .6, rest: 1.4, dmg: 13, r: .45, xp: 17, colors: ['#4a9a48', '#3a8a9a', '#a8743a'] },
    ['hoard', 'hourglass', 'boneyard', 'blades', 'dungeon'], (R, c) => {
      const scales = tint(c, '#d8ff6a', .24), belly = tint(c, '#fff0a0', .72), dark = shade(c, .66), frill = tint(c, '#ff5a2a', .86), eye = '#e8ff4a';
      const body = R.joint(R.root, 0, .4, 0);
      body.add([...lump(0, 0, .08, .48, .34, .46, scales, 'scale'), ...lump(0, -.01, -.24, .42, .3, .42, scales, 'scale'), [0, -.15, -.06, .32, .08, .66, belly, 'bone']]);
      for (let k = 0; k < 5; k++) body.add([[0, .18 - abs(k - 1) * .012, .22 - k * .15, .13, .11, .13, k % 2 ? dark : frill, 'scale', 0, .785]]);
      body.glow(both(s => [0, 1, 2].map(k => [s * .245, .02, .16 - k * .2, .012, .06, .08, tint(eye, c, .35)])));
      const head = R.joint(body, 0, .08, .3);
      head.add([[0, .08, .06, .28, .26, .24, scales, 'scale', -.4], [0, .23, .2, .38, .24, .3, scales, 'scale'], [0, .19, .42, .26, .15, .2, scales, 'scale'], [0, .27, .5, .14, .05, .06, dark, 'scale'], [0, .16, .14, .2, .2, .05, belly, 'bone', -.4],
        ...both(s => [[s * .13, .37, .33, .19, .065, .1, dark, 'scale', 0, 0, s * .3], [s * .26, .25, .1, .045, .4, .24, frill, 'cloth', 0, s * .55], [s * .31, .42, .06, .035, .2, .12, frill, 'cloth', 0, s * .55, -s * .4], [s * .24, .25, .2, .03, .34, .045, HORN, 'bone', 0, s * .55], [s * .055, .235, .535, .035, .035, .02, DARK], [s * .1, .095, .48, .03, .08, .03, CREAM, 'bone']]),
        ...[-2, -1, 0, 1, 2].map(k => [k * .085, .42 + (2 - abs(k)) * .04, .13, .055, .12 + (2 - abs(k)) * .07, .05, '#ffd23d', 'metal', -.2, 0, -k * .16]), [0, .375, .13, .42, .055, .07, '#c8901a', 'metal']])
        .glow(both(s => [[s * .115, .27, .356, .13, .11, .02, eye], [s * .115, .27, .37, .028, .1, .008, '#20300a'], [s * .195, .27, .28, .012, .09, .09, eye]]));
      const jaw = R.joint(head, 0, .1, .22);
      jaw.add([[0, -.03, .16, .28, .07, .34, dark, 'scale'], [0, .008, .14, .2, .02, .26, '#8a2040'], [0, .02, .36, .045, .018, .14, '#e83a6a'], ...both(s => [[s * .03, .02, .46, .022, .018, .08, '#e83a6a', 'plain', 0, s * .5], [s * .1, .03, .3, .03, .08, .03, CREAM, 'bone']])]);
      const legs = [];
      for (const [row, z] of [[0, .24], [1, -.04], [2, -.32]]) for (const s of [-1, 1]) {
        const j = R.joint(body, s * .2, -.04, z);
        j.add([[s * .13, 0, 0, .28, .12, .14, scales, 'scale', 0, 0, -s * .18], [s * .27, -.14, .01, .1, .28, .11, dark, 'scale', 0, 0, s * .2], [s * .31, -.29, .05, .15, .07, .18, dark, 'scale'],
          [s * .27, -.31, .17, .03, .04, .09, CREAM, 'bone', 0, -s * .3], [s * .33, -.31, .18, .03, .04, .09, CREAM, 'bone'], [s * .39, -.31, .16, .03, .04, .09, CREAM, 'bone', 0, s * .3]]);
        legs.push({ j, s, p: ((row + (s > 0 ? 1 : 0)) % 2) * PI });
      }
      const t1 = R.joint(body, 0, 0, -.42), t2 = R.joint(t1, 0, -.04, -.34), t3 = R.joint(t2, 0, -.05, -.3);
      t1.add([[0, 0, -.16, .28, .23, .38, scales, 'scale'], [0, .14, -.12, .1, .09, .1, frill, 'scale', 0, .785]]);
      t2.add([[0, -.02, -.15, .18, .15, .34, scales, 'scale'], [0, .08, -.12, .08, .07, .08, dark, 'scale', 0, .785]]);
      t3.add([[0, -.02, -.12, .1, .09, .28, scales, 'scale'], [0, -.02, -.3, .13, .12, .09, HORN, 'bone'], [0, -.02, -.39, .1, .09, .08, shade(HORN, .8), 'bone'], [0, -.02, -.46, .07, .06, .06, HORN, 'bone']]);
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, .64), w = wound(m), br = sin(t * 2 + m.id);
        body.position.set(0, .4 + br * .012 + abs(sin(g)) * .025 * a - w * .04, swing(m, 0, -.16, .3));
        body.rotation.set(swing(m, 0, -.08, 0), sin(g) * .12 * a, 0);
        for (const l of legs) { const p = g + l.p; l.j.rotation.set(-body.rotation.x, l.s * sin(p) * .5 * a - l.s * w * (l.j.position.z > .1 ? .25 : 0), l.s * max(0, -cos(p)) * .42 * a); }
        head.rotation.set(swing(m, br * .05, -.62, -.06), -sin(g) * .2 * a + sin(t * .7 + m.id) * .35 * (1 - a) * (1 - w), sin(t * 1.3 + m.id) * .06 * (1 - w));
        head.position.set(0, .08 + w * .08, swing(m, .3, .2, .5));
        head.scale.set(1 + w * .22 - (m.strike > .5 ? .1 : 0), 1 + w * .12, 1);
        jaw.rotation.x = swing(m, max(0, sin(t * 1.4 + m.id) - .85) * 2, .75, .05);
        [t1, t2, t3].forEach((j, k) => { j.rotation.set(swing(m, k ? .06 : 0, .22, .06), sin(g - k * 1.1 - .4) * .3 * a + sin(t * 1.6 - k * .9 + m.id) * .22 * (1 - a), 0); });
        t3.scale.x = 1 + w * sin(t * 50) * .3;
      };
    }, {
      every: 4.6,
      act(m, ctx, p) {                                          // the stare: a long thin lane, easy to step out of
        if (far(m, p) > 10 || far(m, p) < 2.2) return;
        ctx.warn({ x: m.x, z: m.z, dir: aim(m, p), len: 9, width: 1, time: 1.05, color: '#e8ff4a', dmg: 10, knock: 3 });
        ctx.emit(m.x, m.y + .9, m.z, ['#e8ff4a', '#ffffff'], { n: 14, speed: 2, up: 1.5 }); ctx.tone(220, 660, .5, 'triangle', .07);
      }
    });

  /* =================== Hydra: three heads, one stomach =================== */
  mob('hydra', 'Hydra', { hp: 100, speed: 1.6, reach: 2.1, wind: .75, rest: 1.2, dmg: 15, r: .55, xp: 24, colors: ['#2a9a8a', '#5a8a2a', '#8a4a8a'] },
    ['leviathan', 'cathedral', 'mirror', 'jelly', 'dungeon'], (R, c) => {
      const belly = tint(c, '#fff0c0', .65), dark = shade(c, .55), fin = tint(c, '#ffd23d', .55), eye = '#ffd23d';
      const body = R.joint(R.root, 0, .5, -.12);
      body.add([...lump(0, .02, 0, .84, .56, .72, c, 'scale'), [0, -.08, .34, .5, .34, .08, belly, 'bone'], [0, -.24, .2, .46, .1, .22, belly, 'bone'],
        ...[0, 1, 2].map(k => [0, .31 - k * .03, -.02 - k * .15, .08, .18 - k * .03, .12, fin, 'cloth', -.5]), ...both(s => [[s * .3, .18, -.14, .18, .12, .24, dark, 'scale']])]);
      const tail = R.joint(body, 0, -.08, -.34);
      tail.add([[0, -.02, -.18, .32, .26, .38, c, 'scale'], [0, -.12, -.46, .2, .17, .3, c, 'scale'], [0, -.1, -.68, .1, .1, .2, dark, 'scale'], [0, -.02, -.72, .04, .18, .16, fin, 'cloth', -.5]]);
      const legs = [[-1, .24], [1, .24], [-1, -.24], [1, -.24]].map(([s, z]) => {
        const j = R.joint(body, s * .36, -.14, z);
        j.add([...lump(s * .03, -.08, 0, .26, .32, .3, c, 'scale'), [s * .03, -.28, .05, .25, .15, .3, dark, 'scale'], [s * .03 - .08, -.32, .23, .05, .07, .09, CREAM, 'bone'], [s * .03, -.32, .24, .05, .07, .09, CREAM, 'bone'], [s * .03 + .08, -.32, .23, .05, .07, .09, CREAM, 'bone']]);
        return j;
      });
      const necks = [0, -1, 1].map(s => {
        const n = R.joint(body, s * .27, s ? .12 : .2, s ? .2 : .24), h = R.joint(n, 0, s ? .5 : .62, .2), H = s ? .5 : .62;
        n.add([[0, H * .26, .03, .2, H * .6, .2, c, 'scale', .2], [0, H * .76, .13, .17, H * .52, .17, c, 'scale', .48], [0, H * .28, .135, .12, H * .55, .045, belly, 'bone', .2], [0, H * .74, .22, .1, H * .46, .04, belly, 'bone', .48], [0, H * .6, -.06, .035, .2, .1, fin, 'cloth', .3]]);
        h.add([[0, .06, .06, .28, .21, .27, c, 'scale'], [0, .045, .27, .2, .13, .19, c, 'scale'], [0, .15, .08, .31, .06, .15, dark, 'scale'],
          [0, -.035, .2, .15, .03, .24, '#a82848'], [0, -.1, .15, .19, .065, .3, dark, 'scale', .3],
          ...both(e => [[e * .07, -.035, .34, .028, .075, .028, CREAM, 'bone'], [e * .075, -.1, .28, .028, .055, .028, CREAM, 'bone'], [e * .17, .1, -.06, .03, .2, .16, fin, 'cloth', -.5, -e * .6], [e * .11, .2, -.07, .05, .05, .2, HORN, 'bone', .55, -e * .2], [e * .05, .12, .365, .035, .03, .02, DARK]])])
          [s ? 'add' : 'glow'](both(e => [[e * .09, .1, .2, .095, .066, .02, s ? '#fff04a' : eye], [e * .09, .1, .212, .024, .066, .006, '#2a0a10']]));
        return { n, h, s };
      });
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, .66), w = wound(m);
        legs.forEach((l, k) => { const p = g + [0, PI, PI, 0][k]; l.rotation.x = sin(p) * .34 * a; l.position.y = -.14 + max(0, -cos(p)) * .1 * a + abs(sin(p)) * .06 * a; });
        body.position.set(0, .5 + abs(cos(g)) * .035 * a + sin(t * 1.8 + m.id) * .015 - w * .05, -.12 + swing(m, 0, -.1, .12));
        body.rotation.set(swing(m, 0, -.14, -.12), sin(g) * .06 * a, sin(g) * .06 * a);
        tail.rotation.set(0, sin(t * 1.7 + m.id) * .35 + sin(g) * .25 * a, 0);
        necks.forEach(({ n, h, s }, k) => {
          // the heads bite one after another
          const q = { wind: m.wind, strike: m.strike > 0 ? min(1, m.strike + [0, .2, .1][k]) : 0 };
          const p = t * (1.5 + k * .23) + k * 2.1 + m.id;
          n.rotation.set(swing(q, sin(p) * .14 + (s ? .12 : -.08), -.62 + (s ? .1 : 0), .6 - (s ? 0 : .22)), swing(q, s * .2 + sin(p * .7) * .18, s * .55, s * .24), swing(q, -s * .42 + sin(p * .8) * .1, -s * .62, -s * .38));
          h.rotation.set(swing(q, -n.rotation.x * .8 + sin(p - 1.2) * .1, .75, -.62), swing(q, sin(p * .6 + 1) * .28, 0, 0), swing(q, -n.rotation.z * .55, -n.rotation.z, 0));
          h.scale.setScalar(1 + w * .12 + (s ? 0 : .08));
        });
      };
    }, {
      death(m, ctx) {                                           // cut one down, two smaller ones get up
        const d = data(m);
        if (d.kin) return;
        for (const s of [-1, 1]) {
          let x = m.x + cos(m.face) * s * 1.1, z = m.z - sin(m.face) * s * 1.1;
          if (!free(ctx, x, z)) { x = m.x; z = m.z; }
          const k = ctx.spawnKin(m, x, z);
          if (k) (k.data ??= {}).kin = true;
        }
        ctx.emit(m.x, m.y + 1, m.z, ['#ff5a7a', '#ffd23d', '#ffffff'], { n: 24, speed: 5, up: 3 }); ctx.tone(150, 500, .45, 'sawtooth', .1);
      }
    });

  /* =================== Treant: an old tree that got up =================== */
  const BARKS = ['#8a623c', '#a87a58', '#6e5466'], LEAVES = [['#3f9a34', '#72c846'], ['#d8681e', '#ffb03a'], ['#d8608e', '#ffaacb']];
  mob('treant', 'Treant', { hp: 110, speed: 1.2, reach: 2, wind: 1, rest: 1.6, dmg: 18, r: .55, xp: 24, colors: BARKS },
    ['seed', 'eyes', 'shrine', 'titanwalk', 'dungeon'], (R, c) => {
      const dark = shade(c, .6), light = tint(c, '#e8c080', .35), [leaf, leaf2] = LEAVES[max(0, BARKS.indexOf(c))], eye = '#ffe24a';
      const body = R.joint(R.root, 0, .55, 0);
      body.add([[0, .36, 0, .62, .78, .46, c, 'bark'], [0, .36, 0, .46, .76, .6, c, 'bark'], [0, .72, 0, .56, .12, .5, dark, 'bark'], [0, .02, 0, .7, .16, .56, dark, 'bark'],
        [-.12, .2, .305, .06, .34, .02, dark, 'bark', 0, 0, .1], [.18, .16, .295, .05, .26, .02, light, 'bark', 0, 0, -.15], [-.3, .46, .12, .1, .22, .2, light, 'bark'],
        [.37, .24, .06, .16, .055, .22, '#e8b06a', 'wood'], [.36, .16, .06, .12, .05, .16, '#c8884a', 'wood'], [-.34, .12, .14, .14, .14, .14, '#5a8a34', 'leaf'], [.16, .02, .28, .22, .1, .08, '#5a8a34', 'leaf'],
        ...both(s => [[s * .145, .665, .31, .26, .09, .1, dark, 'bark', 0, 0, s * .34], [s * .13, .555, .3, .18, .14, .02, '#160a04']]), [0, .45, .34, .1, .24, .11, light, 'bark', -.12],
        [0, .265, .295, .36, .16, .03, '#160a04'], [-.11, .325, .318, .06, .09, .03, light, 'wood'], [.05, .335, .318, .05, .06, .03, light, 'wood'], [.13, .32, .318, .055, .1, .03, light, 'wood']])
        .glow(both(s => [[s * .125, .55, .315, .085, .08, .01, eye], [s * .125, .55, .322, .03, .045, .006, '#fff8d0']]));
      const jaw = R.joint(body, 0, .2, .26);
      jaw.add([[0, -.04, .05, .42, .11, .12, c, 'bark'], [-.1, .045, .08, .055, .08, .04, light, 'wood'], [.09, .05, .08, .06, .09, .04, light, 'wood'], [0, -.16, .05, .1, .16, .07, '#7a9a5a', 'fur'], [-.11, -.13, .05, .08, .1, .06, '#7a9a5a', 'fur'], [.11, -.13, .05, .08, .1, .06, '#7a9a5a', 'fur']]);
      const crown = R.joint(body, 0, .76, -.02);
      crown.add([...lump(0, .26, -.02, .82, .44, .68, leaf, 'leaf'), ...lump(-.38, .14, .02, .42, .32, .4, leaf, 'leaf'), ...lump(.4, .18, -.08, .46, .34, .42, leaf, 'leaf'), ...lump(-.06, .5, -.08, .48, .28, .42, leaf2, 'leaf'),
        [-.3, .3, .26, .24, .16, .14, leaf2, 'leaf'], [.28, .36, .22, .2, .14, .14, leaf2, 'leaf'], ...both(s => [[s * .48, .36, -.1, .08, .42, .08, c, 'bark', 0, 0, -s * .75], [s * .68, .52, -.1, .14, .12, .12, leaf2, 'leaf']]),
        [.2, .66, .1, .28, .07, .26, '#b8905a', 'wood'], [.2, .66, .1, .24, .1, .2, '#a8804a', 'wood', 0, .6], [.14, .72, .14, .06, .07, .06, CREAM], [.25, .715, .15, .05, .06, .05, CREAM]]);
      const bird = R.joint(crown, .23, .76, .06);
      bird.add([[0, .04, 0, .11, .1, .14, '#3aa8ff', 'fur'], [0, .12, .06, .09, .09, .09, '#3aa8ff', 'fur'], [0, .11, .125, .035, .03, .06, '#ffb02e'], [0, .02, .075, .07, .06, .02, '#ffd8a0'], [0, .08, -.11, .05, .02, .11, '#2a6ac8', 'fur', .5], [-.048, .135, .085, .012, .025, .025, DARK], [.048, .135, .085, .012, .025, .025, DARK]]);
      const arms = [-1, 1].map(s => {
        const up = R.joint(body, s * .34, .56, 0), low = R.joint(up, s * .12, -.4, 0);
        up.add([[s * .06, -.2, 0, .18, .46, .18, c, 'bark', 0, 0, s * .28], ...lump(s * .03, 0, 0, .26, .2, .26, '#5a8a34', 'leaf')]);
        low.add([[s * .02, -.18, .01, .15, .4, .15, c, 'bark', 0, 0, s * .08], [s * .03, -.4, .03, .2, .14, .18, dark, 'bark'], [s * .11, -.2, -.02, .06, .18, .06, c, 'bark', 0, 0, s * .9], [s * .2, -.15, -.02, .12, .1, .1, leaf2, 'leaf'],
          [s * -.05, -.56, .08, .06, .24, .06, dark, 'bark', -.25, 0, -s * .2], [s * .06, -.58, .09, .06, .26, .06, dark, 'bark', -.25], [s * .15, -.53, .05, .055, .2, .055, dark, 'bark', -.15, 0, s * .45], [s * .0, -.5, .14, .05, .14, .05, dark, 'bark', -.8]]);
        return { up, low, s };
      });
      const legs = [-1, 1].map(s => {
        const j = R.joint(R.root, s * .21, .58, 0);
        j.add([[0, -.22, 0, .25, .46, .26, c, 'bark'], [s * .03, -.46, .03, .3, .18, .32, c, 'bark'], [0, -.52, .24, .15, .11, .2, dark, 'bark'], [s * .2, -.53, .06, .18, .09, .13, dark, 'bark', 0, s * .4], [s * .06, -.53, -.2, .12, .09, .22, dark, 'bark'], [s * -.08, -.54, .2, .1, .08, .14, dark, 'bark', 0, -s * .5]]);
        return { j, s };
      });
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, 1), br = sin(t * 1.5 + m.id), sway = sin(g);
        legs.forEach((l, k) => { const p = g + k * PI; l.j.rotation.set(-sin(p) * .42 * a, 0, -sway * .08 * a); l.j.position.y = .58 + max(0, cos(p)) * .12 * a; });
        body.position.set(0, .56 + br * .012 + abs(cos(g)) * .05 * a - swing(m, 0, -.04, .14), swing(m, 0, -.08, .14));
        body.rotation.set(swing(m, .04 * a, -.24, .08), -sway * .1 * a, sway * .1 * a + sin(t * .7 + m.id) * .02);
        jaw.rotation.x = swing(m, .06 + max(0, sin(t * .9 + m.id) - .6) * .5, .42, .3);
        jaw.position.y = .2 - swing(m, 0, .05, .03);
        crown.rotation.set(sin(t * 1.3 + m.id) * .03 - sin(g * 2 - .8) * .05 * a + swing(m, 0, -.12, -.2), 0, -sin(g - .9) * .11 * a + br * .025 + sin(t * 34) * .03 * ease(clamp(m.wind)));
        bird.position.y = .76 + abs(sin(t * 7 + m.id)) * (sin(t * .9) > .5 ? .09 : 0) + swing(m, 0, .2, .32);
        bird.rotation.y = sin(t * .8 + m.id) > 0 ? .7 : -.7; bird.rotation.z = m.wind > .3 ? sin(t * 30) * .4 : 0;
        for (const q of arms) {
          q.up.rotation.set(swing(m, -sway * q.s * .45 * a + br * .03, -2.85, -1.05), 0, q.s * swing(m, .1 + br * .03, .42, .02));
          q.low.rotation.set(swing(m, -.18 - max(0, sway * q.s) * .3 * a, -.55, -.35), 0, q.s * swing(m, 0, -.3, .05));
        }
      };
    }, {
      every: 5.2,
      act(m, ctx, p) {                                          // roots burst up under a goblin
        if (far(m, p) > 11) return;
        ctx.warn({ x: p.x, z: p.z, r: 1.5, time: 1.05, color: '#8aff5a', dmg: 12, knock: 9 });
        ctx.emit(p.x, (m.y ?? 0) + .2, p.z, ['#6a4a2e', '#72c846'], { n: 14, speed: 2.5, up: 2.5 }); ctx.tone(110, 60, .5, 'sawtooth', .09);
      }
    });

  /* =================== Thorn Dryad: the grove's sharp end =================== */
  const SKIRTS = ['#4cba50', '#ee6a9c', '#f09a30'], HAIR = [['#ff7ab4', '#ffd0e6', '#8ad850'], ['#ff8ab8', '#fff0f6', '#ffc0dc'], ['#ff6a2a', '#ffd23d', '#e8382a']];
  mob('dryad', 'Thorn Dryad', { hp: 48, speed: 2.2, reach: 8, wind: .8, rest: 2, dmg: 10, r: .3, xp: 15, ranged: '#b8ff6a', colors: SKIRTS },
    ['seed', 'eyes', 'shrine', 'kites', 'wedding'], (R, c) => {
      // birch-pale with a whole flowering tree for hair: her floors are mostly green, so she is mostly not
      const skin = '#ffe2b0', mark = '#8a5a3c', wood = '#8a5a34', dark = shade(c, .66), rim = tint(c, WHITE, .4), [bloom, bloom2, leaf] = HAIR[max(0, SKIRTS.indexOf(c))], glow = '#e4ff6a';
      const hips = R.joint(R.root, 0, .72, 0);
      hips.add([[0, 0, 0, .25, .14, .19, dark, 'leaf'], [0, .06, 0, .28, .05, .21, wood, 'bark'],
        ...ring(9, (x, z, a, k) => [x * .2, -.16, z * .17, .19, .4, .045, k % 2 ? c : rim, 'leaf', -.55, a, 0]),
        ...ring(6, (x, z, a, k) => [x * .31, -.33, z * .27, .09, .14, .035, k % 2 ? bloom : bloom2, 'cloth', -.6, a, .785], .4)]);
      const legs = [-1, 1].map(s => {
        const l = limb(R, R.root, { x: s * .1, y: .68, z: 0, a: .35, b: .35, bend: 1, sole: .04, toe: .18, heel: .05 });
        l.top.add([[0, -.17, 0, .115, .37, .125, skin, 'bone']]);
        l.low.add([[0, -.16, 0, .09, .35, .095, skin, 'bone'], [0, -.1, .02, .095, .03, .09, mark, 'bark'], [0, -.27, 0, .11, .07, .12, c, 'leaf']]);
        return l.foot([[0, 0, .03, .13, .07, .17, wood, 'bark'], [-.045, -.015, .15, .037, .047, .09, wood, 'bark'], [.045, -.015, .14, .037, .047, .09, wood, 'bark']]);
      });
      const chest = R.joint(hips, 0, .08, 0);
      chest.add([[0, .1, 0, .19, .2, .14, skin, 'bone'], [0, .28, 0, .32, .22, .2, c, 'leaf'], [0, .39, 0, .38, .08, .23, rim, 'leaf'], [0, .46, 0, .1, .1, .1, skin, 'bone'], [-.1, .36, .12, .1, .1, .04, bloom, 'cloth', 0, 0, .785], [.11, .37, .12, .07, .07, .04, bloom2, 'cloth', 0, 0, .3]])
        .add([[0, .27, .106, .07, .1, .012, glow, 'plain', 0, 0, .785]]);
      const head = R.joint(chest, 0, .5, 0);
      head.add([[0, .13, 0, .29, .27, .25, skin, 'bone'], [0, .285, -.02, .33, .09, .3, leaf, 'leaf'], [0, .255, .12, .3, .07, .05, bloom, 'leaf'], [0, .055, .128, .08, .022, .01, '#c0485a'], [.09, .24, .13, .05, .03, .02, mark, 'bark', 0, 0, .5],
        ...[-1, 1].flatMap(s => [[s * .1, .075, .128, .055, .028, .008, '#ff7a90'], [s * .08, .2, .13, .095, .022, .012, wood, 'plain', 0, 0, s * .34], [s * .17, .14, 0, .04, .06, .08, skin, 'bone'], [s * .23, .18, -.01, .13, .04, .03, skin, 'bone', 0, 0, s * .6],
          // branching antlers, the widest thing about her
          [s * .15, .44, -.02, .055, .3, .055, wood, 'bark', 0, 0, -s * .5], [s * .31, .57, -.02, .042, .25, .042, wood, 'bark', 0, 0, -s * 1.15], [s * .25, .67, -.02, .038, .2, .038, wood, 'bark', 0, 0, s * .05], [s * .46, .71, -.02, .032, .17, .032, wood, 'bark', 0, 0, -s * .25]])])
        .glow([...[-1, 1].flatMap(s => [[s * .068, .14, .129, .072, .058, .01, glow], [s * .068, .14, .136, .024, .046, .005, '#1a2a08'],
          [s * .23, .77, -.02, .13, .13, .09, bloom, 'leaf', 0, 0, .785], [s * .48, .81, -.02, .12, .12, .085, bloom2, 'leaf', 0, 0, .3], [s * .41, .64, .0, .085, .085, .08, bloom, 'leaf', 0, 0, .5], [s * .22, .42, .06, .11, .11, .08, bloom, 'leaf', 0, 0, .785]]), [0, .36, .11, .09, .09, .06, '#fff27a', 'plain', 0, 0, .785]]);
      // a crown of blossom that falls down her back and swings
      const mane = R.joint(head, 0, .26, -.1);
      mane.add([[0, .03, -.05, .46, .2, .18, bloom, 'leaf'], [0, -.2, -.07, .38, .34, .12, leaf, 'leaf'], [0, -.45, -.1, .28, .22, .09, bloom, 'leaf'], [0, -.62, -.12, .16, .14, .07, leaf, 'leaf'],
        ...[-1, 1].flatMap(s => [[s * .23, -.05, .02, .15, .2, .17, bloom, 'leaf', 0, 0, s * .3], [s * .25, -.26, .03, .11, .3, .12, leaf, 'leaf', 0, 0, s * .12], [s * .28, -.46, .04, .13, .14, .12, bloom2, 'leaf', 0, 0, s * .3]]), [-.1, -.28, -.15, .11, .11, .04, bloom2, 'cloth', 0, 0, .5], [.11, -.08, -.15, .1, .1, .04, bloom2, 'cloth', 0, 0, .9]]);
      const arms = [-1, 1].map(s => {
        const up = R.joint(chest, s * .21, .35, 0), low = R.joint(up, 0, -.27, 0);
        up.add([[0, -.13, 0, .08, .29, .085, skin, 'bone'], ...lump(0, -.01, 0, .15, .12, .15, c, 'leaf')]);
        low.add([[0, -.11, 0, .07, .26, .075, skin, 'bone'], [0, -.17, 0, .11, .08, .11, rim, 'leaf'], [0, -.28, .01, .09, .09, .08, skin, 'bone'], [-.04, -.39, .02, .028, .15, .028, wood, 'bark', 0, 0, -.3], [.01, -.41, .02, .028, .19, .028, wood, 'bark'], [.055, -.37, .02, .028, .13, .028, wood, 'bark', 0, 0, .45]]);
        return { up, low, s };
      });
      const bud = R.joint(chest, 0, .25, .46);
      bud.glow([...lump(0, 0, 0, .18, .18, .18, glow), [0, 0, 0, .06, .06, .32, '#fffbe0'], [0, 0, 0, .32, .055, .055, '#8ae84a', 'plain', 0, 0, .785], [0, 0, 0, .32, .055, .055, '#8ae84a', 'plain', 0, 0, -.785]]);
      const petals = R.joint(hips, 0, .2, 0);
      petals.glow(ring(6, (x, z, a, k) => [x * .58, sin(k * 2.1) * .28, z * .58, .09, .035, .12, k % 2 ? bloom : bloom2, 'plain', .5, a, .4]));
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, .95), w = wound(m), br = sin(t * 2 + m.id), bob = abs(cos(g)) * .055 * a - .025 * a + br * .009;
        legs.forEach((l, k) => tread(l, m, k * .5, .95, .56, .18, bob));
        hips.position.set(0, .72 + bob, 0); hips.rotation.set(0, sin(g) * .18 * a, sin(g) * .09 * a + sin(t * 1.1 + m.id) * .045 * (1 - a));
        chest.rotation.set(swing(m, .1 * a + br * .025, -.26, .3), -sin(g) * .26 * a + swing(m, 0, -.5, .35), -hips.rotation.z * .8);
        head.rotation.set(swing(m, br * .04 - .05 * a, .22, -.12), sin(t * .7 + m.id) * .3 * (1 - a) * (1 - w) + swing(m, 0, .4, -.25), sin(t * 1.2 + m.id) * .14 * (1 - w));
        mane.rotation.set(a * .5 + sin(t * 3 + m.id) * .06 + sin(g * 2 - 1) * .12 * a + swing(m, 0, .4, -.2), 0, -head.rotation.z * .6 + sin(t * 2.2) * .05 + sin(g - 1) * .1 * a);
        for (const q of arms) {
          q.up.rotation.set(swing(m, sin(g + (q.s > 0 ? PI : 0)) * .55 * a - .1, -1.2, -1.55), 0, q.s * swing(m, .34 + br * .06, .15, .42));
          q.low.rotation.set(swing(m, -.35, -1.3, -.1), 0, q.s * swing(m, 0, -.65, .1));
        }
        const f = m.strike > 0 ? (m.strike - .55) * 2 : w;
        bud.visible = f > .05; bud.scale.setScalar(max(.01, f * (1.15 + sin(t * 30) * .08))); bud.position.z = .46 + (m.strike > 0 ? (1 - m.strike) * 1.2 : 0); bud.rotation.z = t * 6;
        petals.rotation.y = t * .8 + w * w * 9; petals.position.y = .2 + w * .34 + br * .05; petals.scale.setScalar(1 - w * .28 + (m.strike > 0 ? m.strike * .6 : 0));
      };
    }, {
      every: 5.5,
      act(m, ctx) {                                             // takes root for a breath and mends, a few times only
        const d = data(m);
        if (m.hp >= m.max * .7 || (d.n ?? 0) >= 3) return;
        d.n = (d.n ?? 0) + 1;
        ctx.heal(m, Math.round(m.max * .18));
        ctx.emit(m.x, m.y + .3, m.z, ['#b8ff6a', '#ff9ac8', '#ffffff'], { n: 20, speed: 1.5, up: 3 }); ctx.tone(440, 880, .4, 'sine', .08);
      }
    });

  /* =================== Sporecap: a mushroom with opinions =================== */
  mob('sporecap', 'Sporecap', { hp: 36, speed: 1.7, reach: 1.3, wind: .65, rest: 1.3, dmg: 9, r: .36, xp: 9, colors: ['#d8343a', '#8a4ac8', '#e8862a'] },
    ['rave', 'seed', 'leviathan', 'dungeon'], (R, c) => {
      const stem = '#f4e2c0', shadow = shade(stem, .74), spot = '#fff8ea', dark = shade(c, .68), glow = '#d8ff7a';
      const body = R.joint(R.root, 0, .24, 0);
      body.add([...lump(0, .2, 0, .5, .48, .44, stem), [0, -.01, 0, .46, .07, .4, shadow], [0, .41, 0, .52, .06, .46, shadow, 'cloth'], [0, .37, 0, .58, .035, .52, stem, 'cloth'],
        ...both(s => [[s * .105, .24, .225, .1, .12, .012, DARK], [s * .11, .325, .232, .16, .045, .025, '#8a6a4a', 'plain', 0, 0, s * .36], [s * .18, .15, .215, .08, .04, .012, '#f09a9a']]),
        [0, .12, .225, .17, .06, .012, '#5a1a2a'], [-.045, .14, .234, .035, .035, .008, WHITE], [.035, .098, .234, .035, .03, .008, WHITE]])
        .glow(both(s => [[s * .105 - .022, .265, .234, .032, .032, .006, WHITE]]));
      const cap = R.joint(body, 0, .46, 0);
      cap.add([[0, .03, 0, .82, .045, .76, '#e8b892', 'plain'], ...ring(6, (x, z, a) => [x * .26, .008, z * .24, .025, .03, .26, '#b87a62', 'plain', 0, a]),
        [0, .12, 0, 1.02, .15, .86, c], [0, .12, 0, .86, .149, 1, c], [0, .26, 0, .84, .15, .8, c], [0, .39, 0, .6, .13, .56, c], [0, .49, 0, .34, .08, .32, c],
        ...both(s => [[s * .48, .05, 0, .1, .09, .6, stem]]), [0, .05, .47, .6, .09, .1, stem], [0, .05, -.47, .6, .09, .1, stem], ...both(s => [[s * .39, .048, .37, .13, .086, .13, stem], [s * .39, .048, -.37, .13, .086, .13, stem]]),
        [-.24, .28, .405, .17, .13, .02, spot], [.25, .16, .505, .14, .09, .02, spot], [.14, .42, .285, .13, .09, .02, spot], [-.425, .27, .1, .02, .11, .18, spot], [.425, .25, -.12, .02, .1, .16, spot], [-.08, .535, -.02, .2, .02, .17, spot], [.25, .343, -.14, .19, .022, .2, spot], [-.3, .343, .04, .18, .022, .18, spot], [.2, .343, .2, .14, .022, .13, spot], [-.16, .343, -.24, .15, .022, .14, spot],
        [.24, .48, -.16, .06, .2, .06, stem], [.24, .6, -.16, .2, .08, .2, '#ffb0c8'], [.24, .65, -.16, .11, .05, .11, '#ffb0c8'], [.34, .42, -.04, .04, .12, .04, stem], [.34, .5, -.04, .12, .06, .12, '#ffd23d']])
        .glow(ring(5, (x, z, a) => [x * .36, .002, z * .32, .07, .016, .07, glow, 'plain', 0, a], .5));
      const arms = [-1, 1].map(s => { const j = R.joint(body, s * .24, .24, .02); j.add([[s * .07, -.05, 0, .11, .2, .11, stem, 'plain', 0, 0, s * .7], [s * .15, -.14, .02, .14, .13, .14, stem]]); return { j, s }; });
      const feet = [-1, 1].map(s => { const j = R.joint(R.root, s * .14, .24, 0); j.add([[0, -.09, 0, .14, .18, .14, stem], [0, -.19, .05, .2, .1, .26, '#a87a5a', 'bark'], [s * .04, -.21, .19, .06, .06, .06, '#8a5a3a', 'bark']]); return { j, s }; });
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, .54), w = wound(m), br = sin(t * 2.6 + m.id);
        feet.forEach((f, k) => { const p = g + k * PI; f.j.rotation.x = -sin(p) * .55 * a; f.j.position.set(f.s * .14, .24 + max(0, cos(p)) * .1 * a, sin(p) * .06 * a); });
        body.position.set(0, .24 + abs(sin(g)) * .06 * a - w * .04, swing(m, 0, -.08, .2));
        body.rotation.set(swing(m, .06 * a, -.12, .06), sin(t * .9 + m.id) * .12 * (1 - a), sin(g) * .16 * a);
        body.scale.set(1 + w * .14 - br * .015, swing(m, 1 + br * .025, .78, 1.12), 1 + w * .14 - br * .015);
        cap.position.set(0, .425 + abs(cos(g - .8)) * .05 * a + swing(m, 0, .02, .04), -.07);
        cap.rotation.set(swing(m, -sin(g * 2) * .06 * a + br * .025 - .24, -.16, -.04), 0, -sin(g - 1) * .2 * a + sin(t * 1.3 + m.id) * .05 * (1 - a));
        cap.scale.set(1 + w * .18 + br * .02, 1 - br * .03 + swing(m, 0, .12, -.2), 1 + w * .18 + br * .02);
        for (const q of arms) q.j.rotation.set(swing(m, sin(g + (q.s > 0 ? PI : 0)) * .6 * a, 1.1, -1.3), 0, q.s * swing(m, br * .12, .85, .1));
      };
    }, {
      death(m, ctx) {                                           // goes off in a cloud of spores
        ctx.warn({ x: m.x, z: m.z, r: 2.1, time: .85, color: '#d8ff7a', dmg: 8, knock: 7 });
        ctx.emit(m.x, m.y + .8, m.z, ['#d8ff7a', '#fff8ea', '#a8e84a'], { n: 30, speed: 3.5, up: 2.5 }); ctx.tone(300, 90, .35, 'sine', .11);
      }
    });

  /* =================== Flamekin: a fire that learned to punch =================== */
  mob('flamekin', 'Flamekin', { hp: 44, speed: 2.6, reach: 1.5, wind: .55, rest: 1.1, dmg: 12, r: .32, xp: 14, colors: ['#ff6a1f', '#2a9aff', '#c848e8'] },
    ['anvil', 'volcano', 'kitchen', 'birthday', 'carnival', 'dungeon'], (R, c) => {
      // one fat teardrop of fire with a coal mask and two coal fists: nothing else, so it reads at a glance
      const light = tint(c, '#fff04a', .66), hot = '#fffbe0', coal = '#2a1a1c', coal2 = '#543024';
      const core = R.joint(R.root, 0, .84, 0);
      core.glow([[0, 0, 0, .56, .4, .44, c], [0, .02, 0, .44, .54, .5, c], [0, -.02, 0, .62, .28, .34, c], [0, -.03, .17, .38, .36, .2, light], [0, -.04, .272, .2, .22, .02, hot],
        [0, -.29, -.02, .38, .2, .34, c, 'plain', 0, .785], [0, -.45, -.05, .23, .18, .22, c, 'plain', 0, .4], [0, -.6, -.09, .12, .15, .12, light]])
        .add([...[-1, 1].flatMap(s => [[s * .27, .19, .06, .2, .18, .34, coal, 'crack', 0, 0, s * .35], [s * .17, -.17, .23, .13, .1, .07, coal2, 'crack', 0, 0, -s * .4]]), [0, -.24, .22, .17, .08, .07, coal, 'crack'], [0, .06, -.27, .34, .3, .08, coal, 'crack']]);
      const head = R.joint(core, 0, .3, .04);
      head.glow([[0, .14, -.04, .46, .34, .34, c], [0, .15, -.04, .36, .42, .36, c]])
        // the coal mask he wears over it
        .add([[0, .13, .165, .4, .26, .07, coal, 'crack'], [0, .27, .17, .44, .09, .09, coal2, 'crack'], [0, -.01, .14, .28, .07, .09, coal2, 'crack'], ...[-1, 1].flatMap(s => [[s * .23, .27, .1, .1, .22, .1, coal2, 'crack', 0, 0, -s * .5], [s * .31, .43, .08, .07, .17, .07, coal, 'crack', 0, 0, -s * .8]])])
        .glow([...[-1, 1].flatMap(s => [[s * .095, .165, .204, .13, .085, .012, hot, 'plain', 0, 0, s * .36]]), [-.11, .065, .204, .07, .045, .012, light, 'plain', 0, 0, -.5], [-.04, .045, .205, .07, .045, .012, light, 'plain', 0, 0, .5], [.04, .065, .204, .07, .045, .012, light, 'plain', 0, 0, -.5], [.11, .045, .205, .07, .045, .012, light, 'plain', 0, 0, .5]]);
      const crest = R.joint(head, 0, .31, -.06);
      crest.glow([[0, .12, -.02, .26, .28, .24, c, 'plain', 0, .5], [0, .33, -.08, .15, .24, .15, c, 'plain', -.3, .2], [0, .5, -.16, .08, .16, .08, light, 'plain', -.6], [0, .1, .05, .13, .22, .2, light], ...[-1, 1].flatMap(s => [[s * .17, .1, -.04, .12, .24, .14, c, 'plain', 0, .7, -s * .5], [s * .25, .25, -.07, .07, .14, .07, light, 'plain', -.3, 0, -s * .55]])]);
      // a mane of fire streaming off the back
      const licks = [-1, 1].map(s => { const j = R.joint(core, s * .18, .18, -.2); j.glow([[s * .04, .1, -.05, .19, .28, .19, c, 'plain', -.55, .4, -s * .5], [s * .1, .27, -.17, .11, .2, .12, c, 'plain', -.8, 0, -s * .35], [s * .12, .39, -.29, .06, .13, .06, light, 'plain', -1]]); return { j, s }; });
      const arms = [-1, 1].map(s => {
        const j = R.joint(core, s * .34, .13, .03);
        j.glow([[s * .07, -.07, 0, .16, .2, .17, c, 'plain', 0, 0, s * .6], [s * .14, -.21, .02, .12, .17, .12, c, 'plain', 0, .7, s * .3], [s * .15, -.32, .03, .1, .1, .1, light], [s * .17, -.45, .2, .18, .05, .012, light], [s * .17, -.52, .2, .055, .1, .012, light]])
          .add([...lump(s * .17, -.46, .04, .33, .3, .31, coal, 'crack'), [s * .17, -.29, .04, .22, .07, .22, coal2, 'crack']]);
        return { j, s };
      });
      const embers = R.joint(core);
      embers.glow(ring(5, (x, z, a, k) => [x * .62, sin(k * 1.7) * .34, z * .62, .065, .065, .065, k % 2 ? light : c, 'plain', k, a]));
      return (m, t) => {
        const a = clamp(m.moving), w = wound(m), p = t * 6 + m.id, flick = k => sin(t * 17 + k * 2.3 + m.id) * .12 + sin(t * 29 + k) * .07;
        const punch = m.strike > 0 ? sin(clamp((1 - m.strike) * 2.6) * PI * .5) * ease(clamp(m.strike / .4)) : 0, lope = sin(m.gait * 2.4);
        core.position.set(0, .86 + sin(t * 3 + m.id) * .06 + abs(lope) * .08 * a + w * .12 - punch * .1, swing(m, 0, -.16, .32));
        core.rotation.set(swing(m, a * .28, -.24, .24), sin(t * 1.6 + m.id) * .12 + lope * .16 * a, sin(p) * .05);
        core.scale.set(1 + w * .18 - sin(p * 1.3) * .025, 1 + w * .08 + sin(p * 1.3) * .045, 1 + w * .18 - sin(p * 1.3) * .025);
        head.rotation.set(swing(m, -a * .2 + sin(t * 2.3 + m.id) * .05, .14, -.1), sin(t * .9 + m.id) * .22 * (1 - w) - lope * .14 * a, sin(p * .5) * .05);
        crest.scale.set(1 - flick(0) * .5, swing(m, 1, 1.6, .8) + flick(1), 1); crest.rotation.set(-a * .55 - punch * .6, 0, flick(2) * .55);
        licks.forEach((q, k) => { q.j.scale.set(1, swing(m, 1, 1.5, .8) + flick(k + 3), 1); q.j.rotation.set(-a * .55 - punch * .5, q.s * w * .2, flick(k + 5) * .6 - q.s * w * .25); });
        // fists: they pump as it lopes, cock right back, then both drive forward
        for (const q of arms) {
          q.j.rotation.set(swing(m, sin(m.gait * 2.4 + (q.s > 0 ? PI : 0)) * .75 * a + sin(p * .5 + q.s) * .14, .9, -1.6), 0, q.s * swing(m, .16 + sin(t * 4 + q.s) * .08, .7, -.18));
          q.j.scale.setScalar(1 + w * .12 + punch * .25);
        }
        embers.rotation.y = t * 2 + w * w * 10; embers.scale.setScalar(1 - w * .35 + (m.strike > 0 ? m.strike * .5 : 0));
      };
    }, {
      every: 1.5,
      act(m, ctx) {                                             // scorches the ground it has just left
        const d = data(m), moved = d.x != null && Math.hypot(m.x - d.x, m.z - d.z) > 1;
        if (moved) { ctx.warn({ x: d.x, z: d.z, r: .85, time: .8, color: '#ff8a2a', dmg: 6, knock: 4 }); ctx.emit(d.x, m.y + .15, d.z, ['#ff6a1f', '#ffd23d'], { n: 8, speed: 1, up: 2.5 }); }
        d.x = m.x; d.z = m.z;
      }
    });

  /* =================== Tide Elemental: a wave that stands up =================== */
  mob('tidekin', 'Tide Elemental', { hp: 62, speed: 2.1, reach: 1.7, wind: .7, rest: 1.4, dmg: 12, r: .4, xp: 16, colors: ['#2a86d8', '#1aa89a', '#5a6ad8'] },
    ['cathedral', 'lighthouse', 'jelly', 'kitchen', 'mirror'], (R, c) => {
      const water = tint(c, '#62f4ff', .46), light = tint(c, '#d8fcff', .72), foam = '#f6feff', deep = shade(c, .84);
      // the pool it stands up out of
      const pool = R.joint(R.root);
      pool.add([[0, .03, 0, .9, .05, .72, deep], [0, .032, 0, .72, .052, .9, deep], [0, .06, 0, .7, .05, .7, water, 'plain', 0, .785],
        ...ring(7, (x, z, a, k) => [x * .5, .09, z * .5, .2, .09 + (k % 3) * .035, .11, k % 2 ? light : water, 'plain', 0, a])])
        .glow(ring(9, (x, z, a, k) => [x * (.56 + (k % 2) * .07), .1, z * (.56 + (k % 2) * .07), .09, .035, .05, foam, 'plain', 0, a], .3));
      // a column of water that curves like the back of a breaker
      const waist = R.joint(R.root, 0, .08, 0);
      waist.add([[0, .1, .02, .5, .22, .44, deep], [0, .27, -.07, .38, .24, .34, c], [0, .44, -.11, .3, .2, .28, water], [0, .3, .12, .14, .34, .05, light, 'plain', -.3], [-.2, .12, .2, .08, .22, .07, light, 'plain', 0, 0, .3], [.18, .2, .15, .06, .22, .06, light, 'plain', -.2, 0, -.3]]);
      const chest = R.joint(waist, 0, .52, -.08);
      chest.add([[0, .17, 0, .66, .3, .36, water], [0, .17, 0, .52, .4, .44, water], [0, -.02, 0, .34, .14, .3, c], [0, .36, -.02, .52, .09, .36, light], [0, .1, -.22, .4, .34, .1, deep], ...[-1, 1].flatMap(s => [[s * .33, .34, 0, .24, .16, .32, light], [s * .42, .43, -.03, .12, .11, .16, foam]])])
        .glow([[-.335, .17, .02, .012, .3, .06, light], [.335, .17, .02, .012, .3, .06, light], [0, .17, .228, .18, .18, .012, '#fff8b0', 'plain', 0, 0, .785], [0, .17, .236, .09, .09, .01, WHITE, 'plain', 0, 0, .785], [-.2, .24, .227, .045, .2, .006, light, 'plain', 0, 0, -.5], [-.13, .33, .228, .04, .07, .006, foam, 'plain', 0, 0, -.5]]);
      const head = R.joint(chest, 0, .42, .06);
      head.add([[0, .14, .02, .4, .32, .32, water], [0, .02, .03, .3, .1, .26, c],
        // the crest: up the back, over the top and curling down in front
        [0, .26, -.2, .5, .34, .18, deep, 'plain', -.3], [0, .46, -.15, .48, .2, .22, c, 'plain', -.6], [0, .57, .01, .5, .15, .24, water],
        [0, .38, -.32, .2, .26, .12, c, 'plain', -1], ...[-1, 1].flatMap(s => [[s * .25, .22, -.04, .09, .3, .26, light, 'plain', -.3, 0, -s * .2], [s * .3, .36, -.14, .07, .24, .14, water, 'plain', -.7, 0, -s * .35]])])
        .glow([[0, .55, .2, .48, .13, .2, light, 'plain', .5], [0, .45, .31, .42, .13, .12, light, 'plain', 1.1], ...[-1, 1].flatMap(s => [[s * .1, .17, .187, .12, .085, .012, '#fff8b0', 'plain', 0, 0, s * .34], [s * .085, .165, .196, .035, .06, .008, '#10406a']]), [0, .05, .185, .12, .045, .01, '#0a2c50'],
          [0, .36, .36, .44, .06, .06, foam], ...[-2, -1, 0, 1, 2].map(k => [k * .095, .31 - abs(k % 2) * .02, .36, .06, .08 + abs(k % 2) * .06, .05, foam]), [0, .645, .04, .3, .045, .14, foam], [.14, .68, -.05, .1, .08, .1, foam], [-.18, .66, .1, .07, .06, .07, foam]]);
      const arms = [-1, 1].map(s => {
        const up = R.joint(chest, s * .38, .24, 0), low = R.joint(up, s * .1, -.27, 0);
        up.add([[s * .05, -.13, 0, .15, .32, .15, water, 'plain', 0, 0, s * .34]]);
        low.add([[0, -.1, 0, .11, .22, .11, c], ...lump(s * .02, -.34, .03, .4, .36, .38, water), [s * -.09, -.52, .07, .09, .13, .09, water]])
          .glow([[s * .02 - .09, -.25, .226, .09, .09, .006, foam, 'plain', 0, 0, .785], [s * .02 + .06, -.4, .226, .045, .045, .006, foam], [s * .06, -.15, .03, .3, .05, .26, foam]]);
        return { up, low, s };
      });
      const fish = R.joint(chest, 0, .14, 0);
      fish.add([[.56, 0, 0, .08, .15, .22, '#ff8a2a', 'scale'], [.56, 0, -.16, .025, .17, .11, '#ffc04a'], [.56, .11, -.02, .025, .08, .11, '#ffc04a'], [.606, .025, .06, .012, .05, .05, DARK], [.514, .025, .06, .012, .05, .05, DARK]]);
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, 1.1), w = wound(m), p = t * 2.4 + m.id;
        const hit = m.strike > 0 ? sin(clamp((1 - m.strike) * 1.6) * PI * .5) * ease(clamp(m.strike / .45)) : 0;
        pool.rotation.y = sin(t * .8 + m.id) * .5 + g * .08; pool.scale.set(1 + sin(p * 1.3) * .05 - a * .06 + w * .1 + hit * .55, 1 + abs(sin(g)) * .8 * a + swing(m, 0, .3, 1.6), 1 + sin(p * 1.3 + 1.6) * .05 + a * .16 + w * .1 + hit * .55);
        // surges: rears tall, then the whole breaker comes down
        waist.rotation.set(swing(m, a * .26 + sin(g * 2) * .08 * a, -.24, .3), 0, sin(p) * .1 + sin(g) * .1 * a);
        waist.scale.y = 1 + sin(p * 2) * .035 + sin(g * 2) * .07 * a + swing(m, 0, .34, -.24);
        chest.rotation.set(swing(m, a * .08 - sin(g * 2 - .7) * .1 * a, -.3, .22), sin(t * .9 + m.id) * .16 * (1 - w) + sin(g) * .14 * a, -sin(p - .7) * .14);
        head.rotation.set(swing(m, -a * .2 + sin(p - 1.4) * .08 - sin(g * 2 - 1.4) * .12 * a, -.36, .1), sin(t * .7 + m.id) * .2 * (1 - w), sin(p - 1.4) * .1);
        head.scale.set(1, 1 + sin(p * 2 - 1) * .03, 1 + w * .12 + a * .08);
        for (const q of arms) {
          const wave = sin(p - 1 + q.s * 1.5);
          q.up.rotation.set(swing(m, wave * .2 + sin(g + (q.s > 0 ? PI : 0)) * .6 * a, -2.7, -1.25), 0, q.s * swing(m, .24 + wave * .12, .6, -.12));
          q.low.rotation.set(swing(m, -.45 - wave * .2, -.7, -.1), 0, q.s * swing(m, -.06, -.15, 0));
          q.low.scale.setScalar(1 + w * .3 + (m.strike > .4 ? .3 : 0));
        }
        fish.rotation.set(sin(t * 3) * .1, t * 1.6 + w * w * 8 + m.id, sin(t * 2.2) * .25); fish.position.y = .14 + sin(t * 2.7 + m.id) * .12;
      };
    }, {
      every: 5.4,
      act(m, ctx, p) {                                          // a ring of surf: stand close or stand far
        if (far(m, p) > 7) return;
        ctx.warn({ x: m.x, z: m.z, r: 4.4, width: 2.4, time: 1.1, color: '#8ae8ff', dmg: 10, knock: 12, fx: 'wave' });
        ctx.emit(m.x, m.y + 1.4, m.z, ['#eefcff', '#5ac8ff'], { n: 26, speed: 3, up: 4 }); ctx.tone(500, 130, .6, 'sine', .1);
      }
    });

  /* =================== Cragback: a hill that rolls =================== */
  const CRAGS = ['#8d877c', '#8a6a5c', '#66708a'], VEINS = ['#4affe0', '#ffb02e', '#d890ff'];
  mob('cragback', 'Cragback', { hp: 96, speed: 1.8, reach: 7, wind: .9, rest: 2.2, dmg: 18, r: .55, xp: 22, charge: true, colors: CRAGS },
    ['titanwalk', 'moon', 'blades', 'mammoth', 'volcano', 'chess', 'dungeon'], (R, c) => {
      const rock = tint(c, '#ffe4bc', .56), dark = shade(c, .78), light = tint(c, '#fff8e8', .84), vein = VEINS[max(0, CRAGS.indexOf(c))], bright = tint(vein, WHITE, .5), moss = '#6cb044', moss2 = '#94d050';
      const core = R.joint(R.root, 0, .8, 0);
      core.add([...lump(0, .02, -.04, .86, .66, .66, rock, 'stone'), [0, -.24, 0, .5, .2, .44, dark, 'stone'],
        [-.26, .28, -.2, .4, .3, .38, c, 'crack', .25, .4, .25], [.3, .22, -.24, .34, .3, .34, dark, 'stone', .3, -.3, -.3],
        [0, .36, -.08, .66, .14, .5, moss, 'leaf'], [-.22, .44, -.14, .3, .12, .3, moss2, 'leaf', .2, .4, .2], [.27, .41, .02, .24, .1, .26, moss2, 'leaf', 0, .3, -.2], [.36, .24, .25, .12, .2, .09, moss, 'leaf'], [-.4, .16, .2, .1, .16, .1, moss, 'leaf']])
        // a fan of crystals standing out of its back
        .glow([[-.02, .76, -.24, .17, .6, .17, vein, 'plain', -.25, .785, .06], [-.02, 1.08, -.33, .09, .16, .09, bright, 'plain', -.25, .785, .06], [-.28, .62, -.22, .13, .44, .13, vein, 'plain', -.2, .785, .55], [-.4, .82, -.27, .07, .14, .07, bright, 'plain', -.2, .785, .55],
          [.27, .6, -.24, .12, .4, .12, vein, 'plain', -.3, .785, -.6], [.39, .78, -.3, .065, .13, .065, bright, 'plain', -.3, .785, -.6], [.12, .52, -.36, .09, .3, .09, bright, 'plain', -.7, .785, -.2],
          [-.26, -.08, .33, .2, .045, .012, vein, 'plain', 0, 0, .5], [-.34, .03, .33, .045, .17, .012, vein], [.28, -.13, .33, .17, .045, .012, vein, 'plain', 0, 0, -.4]]);
      const head = R.joint(core, 0, .1, .4);
      head.add([...lump(0, .04, .05, .48, .36, .3, light, 'stone'), [0, .2, .17, .56, .12, .18, dark, 'stone', .12], [0, -.17, .11, .42, .13, .26, rock, 'crack'], [0, .02, .235, .11, .14, .08, rock, 'stone'],
        [0, -.075, .213, .32, .085, .012, '#1c1410'], ...[-1, 1].flatMap(s => [[s * .15, -.07, .25, .085, .15, .075, light, 'stone', 0, 0, -s * .2], [s * .06, -.05, .225, .06, .05, .03, light, 'stone'], [s * .28, .12, .03, .11, .22, .12, rock, 'stone', 0, 0, -s * .5]])])
        .glow([...[-1, 1].flatMap(s => [[s * .12, .075, .213, .14, .1, .012, vein, 'plain', 0, 0, s * .28], [s * .11, .07, .22, .06, .055, .008, WHITE]]), [0, -.085, .221, .22, .032, .006, vein]]);
      const arms = [-1, 1].map(s => {
        const up = R.joint(core, s * .52, .12, .08), low = R.joint(up, s * .1, -.34, 0);
        up.add([...lump(s * .06, .04, 0, .42, .34, .42, rock, 'crack'), [s * .06, -.2, 0, .22, .32, .24, dark, 'stone'], [s * .1, .24, -.02, .24, .08, .26, moss, 'leaf']]);
        low.add([[0, -.08, .02, .2, .22, .22, dark, 'stone'], ...lump(s * .03, -.34, .08, .5, .4, .52, light, 'stone'), [s * .03, -.14, .08, .44, .07, .46, rock, 'crack'], [s * -.11, -.46, .35, .13, .15, .11, rock, 'stone'], [s * .05, -.46, .36, .13, .16, .11, rock, 'stone'], [s * .2, -.44, .3, .09, .13, .11, rock, 'stone']])
          .glow([[s * .03, -.33, .346, .28, .05, .012, vein], [s * .03, -.27, .343, .05, .1, .012, vein]]);
        return { up, low, s };
      });
      const legs = [-1, 1].map(s => {
        const j = R.joint(core, s * .24, -.32, -.06);
        j.add([[0, -.14, 0, .24, .3, .26, dark, 'stone'], ...lump(s * .03, -.37, .06, .36, .22, .42, rock, 'stone'), [s * -.06, -.42, .26, .11, .09, .09, light, 'stone'], [s * .11, -.42, .25, .11, .09, .09, light, 'stone']]);
        return { j, s };
      });
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, .9), w = wound(m), br = sin(t * 1.7 + m.id), roll = m.charging > 0;
        const slam = m.strike > 0 && !roll ? sin(clamp((1 - m.strike) * 3) * PI) : 0;
        core.position.set(0, roll ? .68 + abs(sin(t * 15)) * .1 : .8 + br * .016 + abs(cos(g)) * .07 * a + w * .1 - slam * .06, 0);
        core.rotation.set(roll ? (t * 15) % TAU : swing(m, .08 * a, -.16, .08), roll ? 0 : -sin(g) * .18 * a, roll ? 0 : sin(g) * .12 * a);
        core.scale.set(1 + slam * .06, 1 + br * .015 - slam * .08, 1 + slam * .06);
        head.position.set(0, roll ? .04 : .1 - w * .06 + br * .012, roll ? .2 : .4 - w * .1);
        head.rotation.set(roll ? .6 : swing(m, br * .05 - sin(g * 2 - 1) * .1 * a, .4, -.16), sin(t * .8 + m.id) * .3 * (1 - a) * (1 - w), sin(g - .8) * .09 * a);
        for (const q of arms) {
          const swingLeg = sin(g + (q.s > 0 ? PI : 0));
          // on the wind-up it rears and drums its fists, faster and faster, then tucks in and rolls
          const drum = m.wind > 0 ? sin(t * 10 + w * w * 14 + (q.s > 0 ? PI : 0)) * .4 * w : 0;
          q.up.position.set(q.s * (roll ? .36 : .52), .12 + (roll ? 0 : max(0, cos(g + (q.s > 0 ? PI : 0))) * .13 * a), roll ? .06 : .08);
          q.up.rotation.set(roll ? -1.35 : swing(m, -swingLeg * .6 * a, -2.35 + drum, -.55), 0, q.s * (roll ? -.34 : swing(m, .12 + br * .025, .5, .1)));
          q.low.rotation.set(roll ? -1.7 : swing(m, -.12 - max(0, swingLeg) * .55 * a, -.9 + drum, -.2), 0, 0);
        }
        for (const q of legs) {
          const p = g + (q.s > 0 ? 0 : PI);
          q.j.position.set(q.s * .24, roll ? -.14 : -.32 + max(0, cos(p)) * .11 * a, roll ? .12 : -.06);
          q.j.rotation.x = roll ? -1.7 : -sin(p) * .5 * a - core.rotation.x * .8;
        }
      };
    });

  /* =================== Storm Imp: a small cloud in a big mood =================== */
  mob('stormkin', 'Storm Elemental', { hp: 40, speed: 2.4, reach: 8, wind: .8, rest: 2.2, dmg: 10, r: .35, xp: 15, ranged: '#bfe8ff', colors: ['#b4c2ea', '#a890e0', '#e8eefc'] },
    ['kites', 'lighthouse', 'stairs', 'charge', 'blades', 'sleeper'], (R, c) => {
      // round white heads on a flat black-blue belly, so it reads as a thundercloud on light and dark floors alike
      const puff = tint(c, WHITE, .62), side = tint(c, WHITE, .2), dark = shade(c, .46), deeper = shade(c, .3), bolt = '#ffe020', core = '#fffbe0';
      const zig = (x, y, z, s, col, rz = 0) => [[x + .05 * s, y + .12 * s, z, .1 * s, .2 * s, .07 * s, col, 'plain', 0, 0, -.55 + rz], [x, y, z, .19 * s, .075 * s, .07 * s, col, 'plain', 0, 0, rz], [x - .05 * s, y - .12 * s, z, .085 * s, .2 * s, .07 * s, col, 'plain', 0, 0, -.55 + rz]];
      const cloud = R.joint(R.root, 0, 1.16, 0);
      cloud.add([...lump(0, .04, 0, .74, .5, .54, side), ...lump(-.38, .02, -.02, .4, .38, .4, side), ...lump(.4, .05, -.04, .42, .42, .42, side),
        [0, -.19, 0, .92, .16, .48, dark], [0, -.18, 0, .72, .2, .58, dark], [0, -.29, 0, .54, .08, .36, deeper],
        // brows like a storm front
        ...[-1, 1].flatMap(s => [[s * .16, .185, .3, .27, .1, .09, deeper, 'plain', 0, 0, s * .46], [s * .11, .055, .298, .06, .085, .012, '#120c24']])])
        .glow([...lump(-.2, .33, -.03, .42, .34, .38, puff), ...lump(.2, .29, -.07, .36, .3, .34, puff), ...lump(.01, .48, -.08, .28, .24, .26, '#ffffff'), ...lump(.48, .2, -.07, .24, .22, .22, puff), ...lump(-.48, .18, -.06, .22, .2, .2, puff),
          ...[-1, 1].flatMap(s => [[s * .14, .06, .288, .16, .125, .012, WHITE]]), [0, -.11, .292, .34, .1, .012, '#1a1030'], ...[-.12, -.04, .04, .12].map((x, k) => [x, k % 2 ? -.132 : -.084, .301, .055, .05, .008, bolt])]);
      const hands = [-1, 1].map(s => { const j = R.joint(cloud, s * .74, -.14, .14); j.add([...lump(0, 0, 0, .3, .26, .28, side), [s * -.02, .15, .02, .15, .11, .15, puff]]).glow(zig(0, -.25, .02, .9, bolt)); return { j, s }; });
      const crown = R.joint(cloud, 0, .06, -.06);
      crown.glow(ring(4, (x, z, a, k) => zig(x * .8, sin(k * 1.9) * .24 + .06, z * .62, .6, k % 2 ? '#8ae0ff' : bolt, x * .5)).flat());
      const big = R.joint(cloud, 0, .7, .16);
      big.glow([...zig(0, 0, 0, 1.75, bolt), ...zig(0, 0, .03, 1, core)]);
      const rain = R.joint(R.root, 0, .8, 0);
      rain.glow([[-.28, 0, -.1, .045, .16, .045, '#5ab4ff'], [.02, -.16, .02, .045, .16, .045, '#5ab4ff'], [.3, .05, .12, .045, .16, .045, '#5ab4ff'], [-.14, -.3, .1, .035, .1, .035, '#bfe8ff'], [.19, -.34, -.06, .035, .1, .035, '#bfe8ff']]);
      // it walks on its own lightning
      const foot = R.joint(cloud, 0, -.42, 0);
      foot.glow([...zig(.02, -.02, 0, 1.45, bolt), ...zig(-.08, -.3, 0, 1, bolt), ...zig(.02, -.02, .03, .8, core)]);
      return (m, t) => {
        const a = clamp(m.moving), w = wound(m), br = sin(t * 2.3 + m.id), jit = sin(t * 47) * .022 * w, hop = abs(sin(m.gait * 2.2)) * a;
        const y = 1.2 + br * .08 + hop * .12;
        cloud.position.set(jit, y + swing(m, 0, .16, -.14), swing(m, 0, -.22, .36));
        cloud.rotation.set(swing(m, a * .2 - .3, -.42, -.12), sin(t * .8 + m.id) * .18 * (1 - w), sin(t * 1.4 + m.id) * .06 + sin(m.gait * 2.2) * .1 * a);
        cloud.scale.set(1 + br * .035 + w * .2 - hop * .04, 1 - br * .035 + w * .12 + hop * .06, 1 + br * .02 + w * .14);
        for (const q of hands) {
          const p = t * 3 + q.s * 1.8 + m.id, pump = sin(m.gait * 2.2 + (q.s > 0 ? PI : 0)) * a;
          q.j.position.set(q.s * swing(m, .74 + sin(p) * .05, .56, .22), swing(m, -.14 + cos(p) * .09 + pump * .1, .38, -.12), swing(m, .14 + sin(p) * .06 + pump * .2, .1, .64));
          q.j.rotation.z = sin(p) * .2 - q.s * w * .5;
        }
        crown.rotation.y = t * 1.4 + w * w * 11; crown.scale.setScalar(1 - w * .25 + (m.strike > 0 ? m.strike * .5 : 0));
        big.visible = m.wind > .12 || m.strike > .35;
        big.scale.setScalar(m.strike > 0 ? 1 : .3 + w * .85); big.position.set(0, swing(m, .7, .76, -.34), swing(m, .16, .1, .7)); big.rotation.set(swing(m, 0, -.2, 1.25), 0, sin(t * 31) * .14);
        const f = frac(t * 1.6 + m.id); rain.position.set(0, y - .42 - f * .34, -f * a * .3); rain.scale.set(1, 1 - f * .5, 1);
        foot.visible = frac(t * 2.3 + m.id) > .12; foot.rotation.y = sin(Math.floor(t * 9) * 2.3) * .8; foot.scale.set(Math.floor(t * 9) % 2 ? 1 : -1, 1 - hop * .25, 1);
      };
    }, {
      every: 4.2,
      act(m, ctx, p) {                                          // calls a strike down where a goblin stands
        if (far(m, p) > 11) return;
        ctx.warn({ x: p.x, z: p.z, r: 1.15, time: 1, color: '#ffe83a', dmg: 11, knock: 7 });
        for (let k = 0; k < 4; k++) ctx.emit(p.x, (m.y ?? 0) + 1.2 + k * .9, p.z, ['#ffe83a', '#ffffff'], { n: 3, speed: .8, up: 0 });
        ctx.tone(1200, 150, .3, 'square', .06);
      }
    });

  /* =================== Rimeguard: an ice knight with nobody inside =================== */
  mob('rimeguard', 'Rimeguard', { hp: 84, speed: 1.6, reach: 1.8, wind: .8, rest: 1.4, dmg: 16, r: .45, xp: 20, guard: true, colors: ['#7ac4f0', '#8a9af0', '#68d8d0'] },
    ['charge', 'mammoth', 'mirror'], (R, c) => {
      const light = tint(c, WHITE, .52), deep = shade(c, .58), core = '#f0ffff', snow = '#ffffff';
      const hips = R.joint(R.root, 0, .76, 0);
      hips.add([[0, 0, 0, .42, .2, .3, deep, 'crack'], [0, .08, 0, .46, .08, .34, light, 'metal'], [0, -.16, .15, .18, .24, .06, light, 'crack'], [0, -.31, .15, .1, .12, .05, snow, 'crack'], ...both(s => [[s * .19, -.12, .08, .08, .18, .1, c, 'crack', 0, 0, s * .2]])]);
      const legs = [-1, 1].map(s => {
        const l = limb(R, R.root, { x: s * .18, y: .73, z: 0, a: .37, b: .42, bend: 1, sole: .08, toe: .3, heel: .12 });
        l.top.add([[0, -.17, 0, .2, .36, .22, c, 'crack'], [0, -.34, .11, .15, .16, .08, light, 'crack', 0, 0, .785]]);
        l.low.add([[0, -.2, 0, .22, .36, .24, c, 'crack'], [0, -.26, .02, .28, .2, .29, light, 'crack'], [s * .14, -.18, 0, .08, .24, .1, snow, 'crack', 0, 0, -s * .3]]);
        return l.foot([[0, -.01, .06, .28, .15, .36, deep, 'crack'], [0, -.02, .27, .16, .11, .1, light, 'crack']]);
      });
      const chest = R.joint(hips, 0, .12, 0);
      chest.add([[0, .12, 0, .36, .22, .26, deep, 'crack'], [0, .36, 0, .66, .34, .38, c, 'crack'], [0, .36, 0, .52, .48, .44, c, 'crack'], [0, .58, 0, .46, .1, .34, light, 'metal'], ...both(s => [[s * .16, .42, .23, .24, .24, .04, light, 'crack', 0, 0, s * .25]]),
        [-.2, .66, -.24, .13, .48, .13, light, 'crack', -.5, .785, .42], [.18, .72, -.24, .14, .58, .14, snow, 'crack', -.45, .785, -.32], [0, .54, -.3, .11, .36, .11, c, 'crack', -.9, .785], [.32, .46, -.22, .09, .3, .09, c, 'crack', -.4, .785, -.9]])
        .glow([[0, .31, .252, .15, .15, .012, core, 'plain', 0, 0, .785], [0, .31, .262, .07, .07, .008, '#4ae8ff', 'plain', 0, 0, .785], [0, .17, .137, .05, .08, .01, core]]);
      const head = R.joint(chest, 0, .64, .03);
      head.add([[0, .13, 0, .29, .27, .3, light, 'crack'], [0, .275, -.02, .2, .08, .24, snow, 'snow'], [0, .12, .153, .24, .09, .02, '#0a1a38'], [0, .2, .16, .31, .05, .05, c, 'metal'], [0, .07, .165, .04, .14, .04, c, 'metal'],
        [0, .4, -.03, .07, .24, .07, snow, 'crack', -.2, .785], ...both(s => [[s * .13, .35, -.03, .055, .18, .055, snow, 'crack', -.2, .785, -s * .5], [s * .21, .27, -.04, .045, .15, .045, light, 'crack', -.2, .785, -s * 1]]),
        [-.07, -.04, .12, .05, .14, .04, snow, 'crack'], [0, -.07, .13, .06, .19, .045, light, 'crack'], [.07, -.03, .12, .05, .12, .04, snow, 'crack']])
        .add(both(s => [[s * .065, .12, .166, .075, .05, .006, '#d0ffff', 'plain', 0, 0, s * .2]]));
      const arms = [-1, 1].map(s => {
        const up = R.joint(chest, s * .44, .46, 0), low = R.joint(up, s * .03, -.3, 0);
        up.add([...lump(s * .04, .05, 0, .3, .24, .34, light, 'crack'), [s * .14, .2, -.02, .09, .24, .09, snow, 'crack', 0, .785, -s * .55], [s * .2, .1, .08, .07, .17, .07, c, 'crack', .3, .785, -s * .95], [s * .02, -.17, 0, .15, .26, .16, c, 'crack']]);
        low.add([[0, -.11, 0, .18, .24, .19, c, 'crack'], [0, -.19, 0, .22, .08, .23, light, 'metal'], [0, -.28, .02, .17, .14, .17, deep, 'crack']]);
        return { up, low, s };
      });
      arms[0].low.add([[-.03, -.18, .2, .56, .6, .09, light, 'crack'], [-.03, -.54, .2, .34, .16, .085, light, 'crack'], [-.03, -.66, .2, .14, .1, .08, snow, 'crack'], [-.03, .14, .2, .62, .09, .12, deep, 'metal'], [-.33, -.18, .2, .07, .6, .11, deep, 'metal'], [.27, -.18, .2, .07, .6, .11, deep, 'metal'], [-.28, .24, .2, .1, .16, .1, snow, 'crack', 0, .785, .3], [.22, .24, .2, .1, .16, .1, snow, 'crack', 0, .785, -.3]])
        .glow([[-.03, -.2, .252, .34, .045, .012, core], [-.03, -.2, .253, .045, .34, .012, core], [-.03, -.2, .254, .25, .035, .012, '#4ae8ff', 'plain', 0, 0, .785], [-.03, -.2, .255, .25, .035, .012, '#4ae8ff', 'plain', 0, 0, -.785]]);
      const mace = R.joint(arms[1].low, 0, -.3, .04);
      mace.add([[0, 0, .14, .075, .075, .46, deep, 'metal'], [0, 0, -.11, .11, .11, .08, light, 'metal'], ...lump(0, 0, .48, .3, .3, .3, light, 'crack'), ...ring(4, (x, z, a) => [x * .2, z * .2, .48, .09, .2, .09, snow, 'crack', 0, .785, -a]), [0, 0, .71, .09, .09, .18, snow, 'crack', 0, 0, .785], [0, 0, .48, .31, .05, .05, '#c0ffff'], [0, 0, .48, .05, .31, .05, '#c0ffff']]);
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, 1.15), w = wound(m), br = sin(t * 1.8 + m.id), bob = abs(cos(g)) * .055 * a - .03 * a + br * .008 - swing(m, 0, -.03, .12);
        legs.forEach((l, k) => tread(l, m, k * .5, 1.15, .6, .15, bob, swing(m, 0, k ? -.14 : .06, k ? .26 : -.14)));
        hips.position.set(0, .76 + bob, 0); hips.rotation.set(0, sin(g) * .1 * a, sin(g) * .05 * a);
        chest.rotation.set(swing(m, .06 * a + br * .015, -.26, .44), swing(m, -sin(g) * .14 * a, -.55, .5), 0);
        head.rotation.set(swing(m, br * .02, .15, -.2), -chest.rotation.y * .7 + sin(t * .6 + m.id) * .18 * (1 - a) * (1 - w), 0);
        const [left, right] = arms;
        left.up.rotation.set(swing(m, -.35 + sin(g) * .12 * a, -.8, -.1), swing(m, .18, .5, -.1), -.14); left.low.rotation.set(swing(m, -.62, -.8, -.4), 0, 0);
        right.up.rotation.set(swing(m, -sin(g) * .4 * a - .18 + br * .03, -2.95, -.6), 0, swing(m, .16, .4, -.12)); right.low.rotation.x = swing(m, -.55, -1, -.1);
        mace.rotation.set(swing(m, .34, -.7, .26), 0, 0);
      };
    }, {
      death(m, ctx) {                                           // shatters: six slow shards
        for (let k = 0; k < 6; k++) ctx.bolt(m.x, m.y + .7, m.z, k / 6 * TAU + m.face, 5.5, '#bfe8ff', 7, .2);
        ctx.emit(m.x, m.y + 1, m.z, ['#ffffff', '#bfe8ff', '#7ac4f0'], { n: 30, speed: 6, up: 2 }); ctx.tone(1500, 300, .3, 'triangle', .09);
      }
    });

  /* =================== Maw Worm: what lives under the floor =================== */
  mob('sandworm', 'Maw Worm', { hp: 66, speed: 2.2, reach: 4.2, wind: 1, rest: 1.8, dmg: 16, r: .45, xp: 18, burrow: true, colors: ['#c8884a', '#8a5aa8', '#b85a4a'] },
    ['hourglass', 'boneyard', 'moon', 'dungeon'], (R, c) => {
      // plum-dark armour ringed in ivory: the one shape that stands off sand, stone and moon dust alike
      const hide = tint(shade(c, .72), '#5a2466', .34), light = tint(c, '#fff4d0', .78), ridge = shade(hide, .6), dirt = tint(c, '#4a2c20', .7), maw = '#4a0624', gum = '#ff4a7a', tooth = '#fffaea';
      // a ring of thrown-up earth, slabs tipped outward around the hole
      const mound = R.joint(R.root);
      mound.add([[0, .016, 0, .9, .03, .9, shade(dirt, .5), 'sand'], [0, .018, 0, .9, .03, .9, shade(dirt, .5), 'sand', 0, .785],
        ...ring(9, (x, z, a, k) => [x * .6, .07 + (k % 2) * .025, z * .6, .36, .13 + (k % 3) * .04, .2, k % 2 ? dirt : tint(dirt, c, .45), 'sand', .5, a, 0]),
        ...ring(7, (x, z, a, k) => [x * (.8 + (k % 2) * .06), .04, z * (.8 + (k % 2) * .06), .1, .08, .1, tint(dirt, light, .25), 'stone', k, a, k * .7], .3)]);
      const segs = [];
      let parent = R.root;
      [.6, .53, .47, .42].forEach((w, k) => {
        const j = R.joint(parent, 0, k ? .3 : -.05, 0);
        j.add([[0, .15, 0, w, .32, w * .82, hide, 'scale'], [0, .15, 0, w * .82, .31, w, hide, 'scale'], [0, .29, 0, w * 1.1, .085, w * 1.1, light, 'bone'],
          [0, .13, w * .5, w * .56, .18, .05, tint(light, gum, .2), 'bone'], [0, .17, -w * .55, .1, .14, .17, tooth, 'bone', -.6], ...[-1, 1].flatMap(s => [[s * w * .56, .13, 0, .13, .08, .11, tooth, 'bone', 0, 0, s * .55], [s * w * .5, .07, -.08, .06, .15, .14, ridge, 'scale', 0, 0, s * .3]])]);
        segs.push(j); parent = j;
      });
      const head = R.joint(parent, 0, .3, 0);
      head.add([[0, .08, 0, .5, .21, .43, hide, 'scale'], [0, .08, 0, .43, .2, .5, hide, 'scale'], [0, .19, 0, .4, .04, .4, maw], ...ring(8, (x, z, a) => [x * .17, .25, z * .17, .06, .15, .06, tooth, 'bone', -z * .35, 0, x * .35]), ...ring(6, (x, z, a) => [x * .075, .23, z * .075, .036, .08, .036, tooth, 'bone'], .3)])
        .glow([[0, .214, 0, .16, .022, .16, '#ffa04a', 'plain', 0, .785], ...[-1, 1].flatMap(s => [[s * .13, .09, .256, .085, .065, .012, '#ffe23a'], [s * .256, .09, .12, .012, .065, .085, '#ffe23a'], [s * .08, .17, .258, .04, .03, .012, '#ffe23a']])]);
      const jaws = [0, 1, 2, 3].map(k => {
        const j = R.joint(head, sin(k * PI / 2 + .785) * .21, .15, cos(k * PI / 2 + .785) * .21);
        j.rotation.order = 'YXZ'; j.rotation.y = k * PI / 2 + .785;
        j.add([[0, .13, .02, .29, .28, .11, hide, 'scale'], [0, .32, .0, .21, .18, .1, hide, 'scale'], [0, .45, -.02, .11, .15, .09, light, 'bone'], [0, .57, -.08, .065, .16, .065, tooth, 'bone', -.55], [0, .16, -.042, .21, .28, .03, gum], [0, .33, -.055, .13, .16, .02, gum],
          ...[-1, 1].flatMap(s => [[s * .09, .21, -.072, .045, .09, .055, tooth, 'bone'], [s * .06, .36, -.072, .036, .08, .05, tooth, 'bone']])]);
        return j;
      });
      return (m, t) => {
        const a = clamp(m.moving), w = wound(m), p = t * 2 + m.gait * 2.6 + m.id, rise = m.strike > 0 ? over(clamp((1 - m.strike) * 2.8)) : 1;
        // sinks as it winds up, its snapping jaws still showing in the churn, then comes out of the ground under you
        const depth = m.strike > 0 ? (1 - rise) * 1.24 : ease(clamp(m.wind * 1.15)) * 1.24;
        segs[0].position.y = -.05 - depth;
        const rest = [-.3, -.06, .34, .5], bite = [-.14, .06, .28, .34];
        segs.forEach((s, k) => {
          s.rotation.set(m.strike > 0 ? mix(bite[k], rest[k], ease(clamp((.5 - m.strike) * 2))) : mix(rest[k], 0, ease(clamp(m.wind * 1.5))) + sin(p * .7 - k) * .08 - a * (k < 2 ? -.12 : .05), 0, sin(p - k * 1.15) * (.08 + a * .17) * (1 - w * .8));
          s.rotation.y = sin(t * 1.1 + m.id - k * .4) * .14 * (1 - w);
          const squirm = 1 + sin(p * 2 - k * 1.6) * .06 * (.4 + a);
          s.scale.set(squirm, 2 - squirm, squirm);
        });
        head.rotation.set(m.strike > 0 ? .3 : mix(.52 + sin(p * .7 - 4) * .1, .04, ease(clamp(m.wind * 1.3))), sin(t * .9 + m.id) * .3 * (1 - a) * (1 - w), -sin(p - 4.6) * .1 * (1 - w));
        const gape = m.strike > 0 ? (m.strike > .62 ? 1.1 : mix(-.55, .1, ease(clamp((.62 - m.strike) * 1.7)))) : m.wind > 0 ? .75 + sin(t * 19) * .3 * w : .14 + sin(t * 2.6 + m.id) * .22;
        jaws.forEach((j, k) => { j.rotation.x = gape + sin(t * 5 + k * 1.6) * .05; });
        mound.rotation.y = m.gait * 1.1 + w * w * 7;
        mound.scale.set(1 + w * .25 + sin(t * 31) * .03 * w, swing(m, 1 + abs(sin(p)) * .4 * a, 1.25, 1.6), 1 + w * .25 - sin(t * 31) * .03 * w);
      };
    });

  /* =================== Gazer: the eye that wanders =================== */
  const LIDS = ['#8a3a7a', '#3a6a5a', '#a8503a'], IRIS = ['#ff3a7a', '#ffc21f', '#38d8ff'];
  mob('gazer', 'Gazer', { hp: 42, speed: 2, reach: 9, wind: .9, rest: 2.6, dmg: 11, r: .35, xp: 15, ranged: '#ff6ac8', colors: LIDS },
    ['eyes', 'library', 'moon', 'mirror', 'stairs', 'pinball', 'rave', 'dungeon'], (R, c) => {
      const iris = IRIS[max(0, LIDS.indexOf(c))], sclera = '#f6eef2', dark = shade(c, .62), light = tint(c, WHITE, .3);
      const ball = R.joint(R.root, 0, 1.12, 0);
      ball.add([...lump(0, 0, 0, .68, .66, .62, sclera), [0, 0, 0, .6, .6, .625, sclera, 'plain', 0, 0, .785], [0, 0, -.2, .66, .5, .3, c, 'scale'], [0, 0, -.2, .5, .66, .3, c, 'scale'], [0, 0, -.34, .4, .4, .14, dark, 'scale'],
        ...both(s => [[s * .25, -.08, .268, .12, .016, .01, '#d8405a', 'plain', 0, 0, s * .4], [s * .24, .11, .268, .1, .014, .01, '#d8405a', 'plain', 0, 0, -s * .5], [s * .2, -.14, .27, .07, .012, .01, '#d8405a', 'plain', 0, 0, -s * .3]])]);
      const eye = R.joint(ball, 0, 0, .315);
      eye.glow([[0, 0, .01, .4, .28, .012, iris], [0, 0, .011, .28, .4, .012, iris], [0, 0, .015, .33, .33, .012, shade(iris, .7), 'plain', 0, 0, .785], [0, 0, .02, .26, .26, .012, iris, 'plain', 0, 0, .785], [0, 0, .032, .1, .27, .012, '#14050c'], [0, 0, .033, .16, .15, .012, '#14050c'], [.09, .1, .044, .075, .075, .006, WHITE], [-.08, -.09, .044, .035, .035, .006, WHITE]]);
      const top = R.joint(ball), low = R.joint(ball);
      top.add([[0, .35, .06, .6, .09, .36, c, 'scale'], [0, .3, .25, .56, .08, .1, c, 'scale'], [0, .25, .3, .46, .035, .035, dark], ...both(s => [[s * .31, .24, .12, .09, .17, .26, c, 'scale']]),
        ...[-2, -1, 0, 1, 2].map(k => [k * .11, .4 - abs(k) * .025, .24, .04, .13 - abs(k) * .02, .04, HORN, 'bone', .7, 0, -k * .2])]);
      low.add([[0, -.35, .08, .56, .08, .34, c, 'scale'], [0, -.3, .25, .46, .06, .09, c, 'scale'], [0, -.265, .295, .36, .03, .035, dark], ...both(s => [[s * .3, -.25, .11, .09, .13, .24, c, 'scale']])]);
      const stalks = [[-.17, .3, .5, -.15], [.17, .3, -.5, -.15], [-.32, .12, 1.15, -.35], [.32, .12, -1.15, -.35]].map(([x, y, rz, rx], k) => {
        const j = R.joint(ball, x, y, -.08);
        j.add([[0, .11, 0, .085, .24, .085, c, 'scale'], [0, .28, .02, .07, .16, .07, light, 'scale'], ...lump(0, .42, .03, .17, .16, .16, sclera), [0, .51, .01, .18, .05, .17, c, 'scale']])
          .add([[0, .42, .112, .1, .1, .012, tint(iris, WHITE, .25)], [0, .42, .12, .032, .082, .008, '#14050c']]);
        return { j, rz, rx, k };
      });
      const tails = [-1, 0, 1].map(k => {
        const j = R.joint(ball, k * .19, -.28 + abs(k) * .05, -.1);
        j.add([[0, -.13, 0, .11, .28, .11, c, 'scale'], [0, -.33, -.01, .075, .19, .075, dark, 'scale'], [0, -.47, .0, .045, .13, .045, light, 'scale']]);
        return { j, k };
      });
      return (m, t) => {
        const a = clamp(m.moving), w = wound(m), br = sin(t * 2.1 + m.id), shake = sin(t * 53) * .014 * w;
        ball.position.set(shake, 1.14 + br * .09 + swing(m, 0, .1, -.04), swing(m, 0, .12, -.3));
        ball.rotation.set(swing(m, a * .1 + br * .04 - .46, -.42, -.6), sin(t * .9 + m.id) * .2 * (1 - w), sin(t * 1.3 + m.id) * .09 * (1 - w) + sin(cycle(m, 1.2)) * .05 * a);
        // the pupil darts about, then locks on
        const look = Math.floor(t * 1.3 + m.id), lx = (frac(sin(look * 91.7) * 437) - .5) * .11 * (1 - w) * (m.strike > 0 ? 0 : 1), ly = (frac(sin(look * 47.3) * 911) - .5) * .08 * (1 - w) * (m.strike > 0 ? 0 : 1);
        eye.position.set(lx, ly, .315);
        eye.scale.set(swing(m, 1, .72, 1.35), swing(m, 1, .72, 1.35), 1);
        const blink = m.wind <= 0 && m.strike <= 0 && frac(t * .29 + m.id * .37) > .955 ? 1 : 0;
        top.rotation.x = blink ? .7 : swing(m, br * .035, -.34, .08); low.rotation.x = blink ? -.55 : swing(m, -br * .03, .28, -.08);
        for (const s of stalks) s.j.rotation.set(swing(m, s.rx + sin(t * 2.4 + s.k * 1.7) * .18 - a * .4, 1.1, -.55), 0, s.rz * swing(m, 1, .65, 1.35) + sin(t * 1.9 + s.k * 2.3 + m.id) * .2 * (1 - w));
        for (const q of tails) q.j.rotation.set(sin(t * 3 + q.k * 1.4 + m.id) * .22 + a * .55 + swing(m, 0, -.55, .8), 0, q.k * swing(m, .18, .65, .05) + sin(t * 2.2 + q.k) * .12);
      };
    }, {
      every: 4.4,
      act(m, ctx, p) {                                          // the long look
        if (far(m, p) > 11) return;
        ctx.warn({ x: m.x, z: m.z, dir: aim(m, p), len: 11, width: .75, time: 1.1, color: '#ff6ac8', dmg: 11, knock: 6 });
        ctx.emit(m.x, m.y + 1.1, m.z, ['#ff6ac8', '#ffffff'], { n: 12, speed: 1.5, up: .5 }); ctx.tone(180, 1100, .9, 'sine', .07);
      }
    });

  /* =================== Sting Scorpion =================== */
  mob('scorpion', 'Sting Scorpion', { hp: 58, speed: 2.7, reach: 1.8, wind: .6, rest: 1.3, dmg: 14, r: .45, xp: 15, colors: ['#b8642a', '#4a4a8a', '#8a2a3a'] },
    ['hourglass', 'boneyard', 'hoard', 'toybox', 'dungeon'], (R, c) => {
      const light = tint(c, '#ffd880', .42), dark = shade(c, .55), venom = '#a8ff3a';
      const body = R.joint(R.root, 0, .38, 0);
      body.add([[0, .0, .13, .52, .22, .4, c, 'scale'], [0, .11, .15, .42, .09, .3, light, 'metal'], [0, .0, -.14, .48, .22, .2, c, 'scale'], [0, .1, -.14, .42, .06, .14, light, 'metal'], [0, .0, -.31, .4, .19, .18, c, 'scale'], [0, .09, -.31, .32, .05, .12, light, 'metal'], [0, -.01, -.44, .28, .16, .12, dark, 'scale'], [0, -.12, -.04, .36, .06, .6, dark, 'scale'],
        ...both(s => [[s * .08, -.05, .36, .07, .08, .11, dark, 'bone', 0, s * .2], [s * .08, -.1, .42, .035, .08, .035, CREAM, 'bone']])])
        .glow([...both(s => [[s * .075, .1, .333, .07, .055, .012, '#ff3a3a'], [s * .17, .09, .332, .035, .035, .012, '#ff6a3a']])]);
      const legs = [];
      for (const [row, z] of [[0, .14], [1, -.1], [2, -.32]]) for (const s of [-1, 1]) {
        const j = R.joint(body, s * .22, -.02, z);
        j.add([[s * .12, .08, 0, .28, .085, .09, c, 'scale', 0, 0, s * .62], [s * .25, .17, 0, .1, .1, .1, light, 'metal'], [s * .32, -.07, 0, .07, .46, .075, c, 'scale', 0, 0, s * .26], [s * .38, -.31, 0, .05, .08, .055, CREAM, 'bone', 0, 0, s * .26]]);
        legs.push({ j, s, row, p: ((row + (s > 0 ? 1 : 0)) % 2) * PI });
      }
      const claws = [-1, 1].map(s => {
        const j = R.joint(body, s * .24, .0, .27);
        j.add([[s * .11, .0, .08, .13, .12, .27, c, 'scale', 0, s * .85], [s * .21, .02, .2, .12, .13, .16, dark, 'scale'], [s * .2, .04, .4, .27, .19, .27, c, 'scale'], [s * .2, .14, .39, .18, .05, .2, light, 'metal'], [s * .29, .04, .61, .08, .11, .2, light, 'scale', 0, -s * .15], [s * .27, .04, .74, .05, .07, .09, dark, 'bone', 0, -s * .35]]);
        j.add([[s * .12, .04, .61, .085, .1, .22, light, 'scale'], [s * .145, .04, .74, .05, .065, .09, dark, 'bone', 0, s * .4]]);
        return { j, s };
      });
      const tail = [];
      let parent = body;
      [.21, .18, .16].forEach((w, k) => {
        const j = R.joint(parent, 0, k ? 0 : .06, k ? -.27 : -.46);
        j.add([[0, 0, -.13, w, w, .28, c, 'scale'], [0, w * .5, -.13, w * .6, .05, .2, light, 'metal'], [0, 0, -.27, w * .72, w * .72, .07, dark, 'scale']]);
        tail.push(j); parent = j;
      });
      tail[2].add([...lump(0, 0, -.37, .23, .22, .24, light, 'metal'), [0, .12, -.46, .075, .13, .085, dark, 'bone', -.35], [0, .22, -.48, .045, .12, .05, CREAM, 'bone', .15]])
        .glow([[0, .002, -.37, .25, .07, .1, venom], [0, .285, -.475, .035, .045, .035, venom]]);
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, .62), w = wound(m), br = sin(t * 2.4 + m.id);
        body.position.set(0, .38 + br * .012 + abs(sin(g)) * .02 * a - w * .03, swing(m, 0, -.14, .22));
        body.rotation.set(swing(m, 0, -.14, .14), sin(g) * .08 * a, 0);
        for (const l of legs) { const p = g + l.p; l.j.rotation.set(-body.rotation.x, l.s * sin(p) * .42 * a + l.s * (l.row - 1) * .28, l.s * max(0, -cos(p)) * .34 * a); }
        for (const q of claws) {
          const snap = max(0, sin(t * 3.1 + m.id + q.s * 2) - .55) * .55;      // threatening little jabs
          q.j.rotation.set(swing(m, br * .05 * q.s - snap * .5, -.85, .08), q.s * swing(m, .02 + sin(g + q.s) * .1 * a + snap * .4, .34, -.3), 0);
          q.j.position.z = .27 + swing(m, 0, -.05, .1);
        }
        // the tail draws back high, then stabs over the top
        const rest = [.86, .9, .72], cock = [.95, .5, .4], stab = [1.22, 1.08, 1.2];
        tail.forEach((j, k) => j.rotation.set(swing(m, rest[k] + sin(t * 2 - k * .8 + m.id) * .07, cock[k], stab[k]), sin(t * 1.3 - k * .7 + m.id) * .12 * (1 - w) + sin(g - k) * .08 * a, 0));
        tail[0].scale.z = tail[1].scale.z = swing(m, 1, 1.16, 1.22);
      };
    }, {
      every: 6,
      act(m, ctx, p) {                                          // flicks venom at a goblin keeping its distance
        const d = far(m, p);
        if (d < 3 || d > 8) return;
        ctx.warn({ x: p.x, z: p.z, r: 1, time: .95, color: '#a8ff3a', dmg: 8, knock: 3 });
        ctx.emit(m.x, m.y + 1.2, m.z, ['#a8ff3a'], { n: 10, speed: 2, up: 3 }); ctx.tone(600, 200, .2, 'square', .05);
      }
    });

  /* =================== Gulp Toad: a mouth with legs =================== */
  mob('toad', 'Gulp Toad', { hp: 56, speed: 1.5, reach: 3.4, wind: .7, rest: 1.8, dmg: 11, r: .45, xp: 13, colors: ['#5a9a3a', '#8a7a34', '#7a4a9a'] },
    ['sleeper', 'kitchen', 'choco', 'hive', 'toybox', 'seed'], (R, c) => {
      const skin = tint(c, '#d8ff5a', .3), belly = tint(c, '#fff4c8', .8), dark = shade(c, .72), wart = tint(c, '#ffd060', .6), pink = '#ff6a8a', eye = '#ffd23d';
      const body = R.joint(R.root, 0, .44, 0);
      body.add([...lump(0, .02, -.08, .9, .56, .74, skin, 'scale'), [0, -.16, .2, .64, .24, .26, belly, 'plain'], [0, -.26, -.04, .62, .08, .48, belly, 'plain'],
        ...[[-.28, .29, -.06, .13], [.24, .31, -.2, .11], [.02, .32, .04, .09], [-.14, .28, -.3, .1], [.36, .2, .04, .09], [-.4, .14, -.2, .1], [.12, .25, -.36, .12]].map(([x, y, z, s]) => [x, y, z, s, s * .8, s, wart, 'scale']),
        [.3, .34, -.1, .05, .16, .05, '#f4e2c0'], [.3, .45, -.1, .19, .07, .19, '#d8343a'], [.3, .5, -.1, .11, .05, .11, '#d8343a'], [.26, .49, -.0, .04, .025, .02, WHITE]]);
      const head = R.joint(body, 0, .1, .14);
      head.add([[0, .12, .15, .76, .2, .42, skin, 'scale'], [0, .1, .38, .6, .14, .12, skin, 'scale'], [0, .235, .1, .5, .08, .3, skin, 'scale'], [0, .02, .345, .72, .045, .09, dark, 'scale'],
        ...both(s => [...lump(s * .23, .31, .13, .25, .24, .24, skin, 'scale'), [s * .23, .44, .17, .26, .07, .22, dark, 'scale', 0, 0, -s * .22], [s * .07, .17, .445, .04, .03, .02, DARK], [s * .29, .09, .355, .09, .05, .02, '#e8888a']])])
        .glow(both(s => [[s * .23, .32, .255, .16, .14, .012, eye], [s * .23, .32, .266, .12, .045, .008, '#1a1002'], [s * .23 - .035, .355, .272, .032, .032, .004, WHITE]]));
      const jaw = R.joint(body, 0, .1, .14);
      jaw.add([[0, -.07, .14, .72, .13, .42, belly, 'plain'], [0, -.07, .36, .56, .11, .08, belly, 'plain'], [0, .0, .13, .62, .025, .38, '#8a1a3a'], [0, .016, .1, .3, .02, .26, pink]]);
      const throat = R.joint(body, 0, -.06, .34);
      throat.add([...lump(0, -.04, 0, .52, .28, .2, tint(belly, '#ffd23d', .28), 'scale')]);
      const tongue = R.joint(body, 0, .11, .34);
      tongue.add([[0, 0, .5, .11, .065, 1, pink], [0, .036, .5, .045, .012, 1, shade(pink, .75)], ...lump(0, 0, 1.04, .26, .2, .22, pink)]);
      const hind = [-1, 1].map(s => {
        const thigh = R.joint(body, s * .4, -.08, -.22), shin = R.joint(thigh, s * .12, -.06, -.22);
        thigh.add([...lump(s * .07, -.01, -.02, .24, .32, .48, skin, 'scale'), [s * .18, .1, -.04, .05, .08, .12, wart, 'scale']]);
        shin.add([[0, -.09, .14, .15, .15, .4, dark, 'scale'], [s * .03, -.25, .34, .24, .08, .28, dark, 'scale'], [s * -.06, -.27, .52, .06, .05, .13, wart, 'scale'], [s * .04, -.27, .53, .06, .05, .14, wart, 'scale'], [s * .14, -.27, .5, .06, .05, .12, wart, 'scale', 0, s * .4]]);
        return { thigh, shin, s };
      });
      const fore = [-1, 1].map(s => {
        const j = R.joint(body, s * .31, -.14, .22);
        j.add([[s * .05, -.11, .02, .15, .26, .17, skin, 'scale', 0, 0, s * .22], [s * .08, -.26, .09, .24, .08, .22, dark, 'scale'], [s * -.01, -.28, .23, .06, .05, .11, wart, 'scale'], [s * .08, -.28, .24, .06, .05, .12, wart, 'scale'], [s * .17, -.28, .21, .06, .05, .1, wart, 'scale', 0, s * .5]]);
        return { j, s };
      });
      return (m, t) => {
        const a = clamp(m.moving), p = frac(m.gait / (1.6 * 1.3)), air = (p < .62 ? sin(p / .62 * PI) : 0) * a, sit = (p >= .62 ? sin((p - .62) / .38 * PI) : 0) * a, br = sin(t * 3 + m.id), w = wound(m);
        body.position.set(0, .44 + air * .4 - sit * .02 - w * .02 + max(0, p < .62 ? -cos(p / .62 * PI) : 0) * .08 * a, swing(m, 0, -.16, .1));
        body.rotation.set((p < .62 ? -cos(p / .62 * PI) * .26 * a : 0) + swing(m, 0, -.2, .12), 0, 0);
        body.scale.set(1 + sit * .1 + w * .06, 1 - sit * .14 + air * .05 + br * .012, 1 + sit * .06);
        for (const q of hind) { q.thigh.rotation.set(air * .85, 0, 0); q.shin.rotation.set(air * .9 - body.rotation.x * .5, 0, 0); }
        for (const q of fore) q.j.rotation.set(-air * .75 - body.rotation.x + sit * .15, 0, q.s * (air * .2 + w * .14));
        head.rotation.x = swing(m, max(0, sin(t * .8 + m.id) - .93) * -1.5, -.42, -.55);
        jaw.rotation.x = swing(m, br * .02 + .02, .28, .52);
        throat.scale.setScalar(swing(m, .88 + max(0, sin(t * 3 + m.id)) * .24, 1.65, .7)); throat.position.y = -.06 - w * .06;
        // the tongue: out like a whip, back like elastic
        const lick = m.strike > 0 ? (m.strike > .7 ? out(clamp((1 - m.strike) / .3)) : ease(clamp((m.strike - .15) / .55))) : 0;
        tongue.visible = lick > .02; tongue.scale.set(1 + (1 - lick) * .3, 1, max(.02, lick * 2.6)); tongue.position.y = .1 - w * .03;
        tongue.rotation.set(-body.rotation.x - .03, sin(m.strike * 9) * .09, 0);
      };
    });

  /* =================== Lantern Moth =================== */
  mob('moth', 'Dusk Moth', { hp: 26, speed: 3.3, reach: 1.2, wind: .45, rest: 1, dmg: 7, r: .25, xp: 8, weave: true, colors: ['#b890e8', '#e89a4a', '#6ac8a8'] },
    ['sleeper', 'library', 'carnival', 'wedding', 'hive', 'railway', 'origami', 'rave', 'eyes', 'birthday'], (R, c) => {
      const pale = tint(c, WHITE, .55), dark = shade(c, .5), fur = '#f0e4d0', brown = '#5a4050', spot = '#ffe86a';
      const body = R.joint(R.root, 0, 1.2, 0);
      body.scale.setScalar(1.28);
      body.add([...lump(0, 0, 0, .27, .28, .25, fur, 'fur'), [0, .05, .08, .34, .13, .13, WHITE, 'fur'], [0, -.09, -.2, .21, .22, .23, brown, 'fur'], [0, -.13, -.21, .23, .06, .2, fur, 'fur'], [0, -.2, -.38, .16, .16, .19, brown, 'fur'], [0, -.25, -.52, .1, .1, .12, fur, 'fur'],
        ...lump(0, .14, .17, .22, .2, .16, fur, 'fur'), [0, .05, .26, .04, .08, .035, brown], [0, .02, .29, .035, .035, .05, brown],
        ...both(s => [[s * .095, .15, .245, .105, .125, .03, '#201028'], [s * .1, -.17, .06, .03, .17, .03, brown, 'plain', .3, 0, s * .35], [s * .13, -.27, .11, .025, .12, .025, brown, 'plain', -.3]])])
        .glow(both(s => [[s * .115, .185, .263, .03, .03, .006, WHITE]]));
      const feelers = [-1, 1].map(s => {
        const j = R.joint(body, s * .07, .23, .19);
        j.add([[s * .09, .14, .02, .03, .34, .03, brown, 'plain', 0, 0, -s * .55], ...[0, 1, 2, 3].map(k => [s * (.045 + k * .046), .08 + k * .072, .02, .12 - k * .016, .026, .02, pale, 'fur', 0, 0, -s * .55])]);
        return { j, s };
      });
      const wings = [-1, 1].map(s => {
        const a = R.joint(body, s * .11, .07, .0), b = R.joint(body, s * .1, -.06, -.06);
        a.add([[s * .24, .1, 0, .36, .26, .028, c, 'fur', 0, 0, s * .36], [s * .5, .27, -.002, .32, .34, .026, c, 'fur', 0, 0, s * .3], [s * .66, .43, -.004, .16, .2, .024, pale, 'fur', 0, 0, s * .3], [s * .36, .34, .004, .46, .07, .03, dark, 'fur', 0, 0, s * .54], [s * .73, .5, .0, .1, .09, .028, dark, 'fur'], [s * .68, .25, .004, .07, .2, .028, pale, 'fur', 0, 0, s * .3]])
          .glow([[s * .47, .25, .022, .17, .17, .006, spot, 'plain', 0, 0, .785], [s * .47, .25, .028, .095, .095, .006, '#2a1030', 'plain', 0, 0, .785], [s * .485, .265, .034, .03, .03, .004, WHITE], [s * .47, .25, -.022, .15, .15, .006, spot, 'plain', 0, 0, .785]]);
        b.add([[s * .2, -.08, 0, .3, .24, .026, pale, 'fur', 0, 0, -s * .34], [s * .36, -.2, -.002, .24, .26, .024, c, 'fur', 0, 0, -s * .2], [s * .42, -.36, -.004, .07, .2, .022, c, 'fur', 0, 0, -s * .12], [s * .45, -.49, .0, .1, .1, .024, pale, 'fur', 0, 0, .785]])
          .glow([[s * .33, -.17, .02, .08, .08, .006, '#ff6a9a', 'plain', 0, 0, .785]]);
        return { a, b, s };
      });
      return (m, t) => {
        const w = wound(m), beat = t * 13 + w * w * 16 + m.id, f = sin(beat), f2 = sin(beat - .9);
        body.position.set(sin(t * 2.3 + m.id) * .1 * (1 - w), 1.18 + sin(t * 3.4 + m.id) * .1 - f * .045 + swing(m, 0, .42, -.62), swing(m, 0, -.22, .5));
        body.rotation.set(swing(m, -.28 + clamp(m.moving) * .24, -.75, .75), sin(t * 1.3 + m.id) * .16 * (1 - w), sin(t * 2.3 + m.id) * .12);
        for (const q of wings) {
          q.a.rotation.set(0, q.s * swing(m, -f * .85 + .12, -.55 - f * .3, 1.05), q.s * swing(m, f * .2, .35, -.45));
          q.b.rotation.set(0, q.s * swing(m, -f2 * .7 + .28, -.4 - f2 * .3, 1.15), q.s * swing(m, f2 * .14, .2, -.3));
        }
        for (const q of feelers) q.j.rotation.set(swing(m, sin(t * 4 + q.s + m.id) * .2, -.4, .7), 0, q.s * (sin(t * 3 + q.s * 2) * .16 + w * .3));
      };
    }, {
      death(m, ctx) {                                           // a puff of sleepy wing dust
        ctx.warn({ x: m.x, z: m.z, r: 1.5, time: .8, color: '#e8c8ff', dmg: 6, knock: 3 });
        ctx.emit(m.x, m.y + 1.1, m.z, ['#e8c8ff', '#ffe86a', '#ffffff'], { n: 24, speed: 2.5, up: 1 }); ctx.tone(900, 400, .25, 'sine', .08);
      }
    });

  /* =================== Reef Lurker: came ashore, kept the arms =================== */
  mob('lurker', 'Reef Lurker', { hp: 74, speed: 1.9, reach: 1.9, wind: .75, rest: 1.5, dmg: 13, r: .5, xp: 18, spin: true, colors: ['#c8506a', '#3a8a8a', '#7a58b8'] },
    ['leviathan', 'jelly', 'lighthouse', 'cathedral'], (R, c) => {
      const hide = tint(c, '#ffd0a0', .42), light = tint(c, '#fff4e4', .75), dark = shade(c, .78), shell = '#d8d0bc', glow = '#8affd8', eye = '#ffe86a';
      const mantle = R.joint(R.root, 0, .6, 0);
      mantle.add([...lump(0, .2, -.04, .7, .56, .6, hide, 'scale'), ...lump(0, .48, -.14, .52, .42, .46, hide, 'scale'), ...lump(0, .7, -.24, .32, .3, .3, dark, 'scale'),
        ...both(s => [[s * .35, .55, -.2, .06, .26, .24, light, 'cloth', .3, 0, -s * .5], [s * .17, .29, .285, .25, .08, .1, dark, 'scale', 0, 0, s * .26]]),
        [0, .0, .29, .15, .12, .08, '#3a2430', 'bone'], [0, -.06, .31, .07, .07, .06, '#241018', 'bone'],
        [-.24, .48, .14, .14, .14, .1, shell, 'stone', .3, .4], [-.16, .57, .12, .09, .09, .08, shell, 'stone'], [.3, .36, .1, .1, .12, .1, shell, 'stone', 0, .5], [.14, .72, -.06, .11, .09, .11, shell, 'stone']])
        .glow([...both(s => [[s * .17, .16, .295, .19, .16, .03, eye], [s * .17, .16, .314, .14, .045, .012, '#1a0a14'], [s * .13, .2, .322, .035, .035, .006, WHITE], [s * .355, .24, .0, .012, .07, .07, glow], [s * .325, .14, -.14, .012, .05, .05, glow], [s * .27, .46, -.02, .012, .06, .06, glow]]), [-.24, .485, .197, .05, .05, .012, '#2a1a24'], [.305, .36, .155, .035, .035, .012, '#2a1a24']]);
      const skirt = R.joint(mantle, 0, -.05, -.02);
      const arms = [0, 1, 2, 3, 4].map(k => {
        const turn = k / 5 * TAU + .628, a = R.joint(skirt, sin(turn) * .2, -.04, cos(turn) * .2), b = R.joint(a, 0, -.28, .26);
        a.rotation.order = 'YXZ'; a.rotation.y = turn;
        a.add([[0, -.07, .09, .19, .18, .26, hide, 'scale', .72], [0, -.21, .2, .16, .15, .24, hide, 'scale', .9], [0, -.26, .15, .08, .05, .08, light]]);
        b.add([[0, -.08, .1, .13, .12, .26, hide, 'scale', .55], [0, -.16, .3, .1, .09, .24, hide, 'scale', .12], [0, -.14, .47, .075, .07, .14, dark, 'scale', -.5], [0, -.07, .53, .055, .1, .055, light, 'scale'], [0, -.2, .24, .07, .035, .07, light], [0, -.215, .38, .055, .03, .055, light]]);
        return { a, b, k };
      });
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, .85), w = wound(m), br = sin(t * 2 + m.id);
        const whirl = m.strike > 0 ? out(clamp((1 - m.strike) * 1.45)) : 0;
        mantle.position.set(0, .6 + br * .025 + abs(sin(g)) * .07 * a + swing(m, 0, .14, -.1), 0);
        mantle.rotation.set(swing(m, a * .2 + br * .03, -.22, .16), sin(t * .8 + m.id) * .22 * (1 - a) * (1 - w), sin(g) * .08 * a);
        mantle.scale.set(1 - br * .025 - sin(g * 2) * .04 * a + w * .14, 1 + br * .035 + sin(g * 2) * .06 * a + swing(m, 0, .1, -.16), 1 - br * .025 + w * .14);
        skirt.rotation.set(-mantle.rotation.x, m.strike > 0 ? whirl * (TAU + .7) - .7 : -w * .7, -mantle.rotation.z);
        for (const q of arms) {
          const p = g + q.k * TAU * 2 / 5, idle = t * 2.2 + q.k * 1.9 + m.id;
          const flat = m.strike > 0 ? ease(clamp((1 - m.strike) * 4)) * ease(clamp(m.strike / .45)) : 0;
          q.a.rotation.x = mix(-max(0, sin(p)) * .55 * a - max(0, sin(idle)) * .2 * (1 - a) - w * .62, -.52, flat);
          q.a.rotation.z = sin(idle * .7) * .12 * (1 - flat) + cos(p) * .2 * a;
          q.b.rotation.x = mix(-max(0, sin(p - 1.1)) * .6 * a - max(0, sin(idle - 1.4)) * .34 * (1 - a) - w * .95, -.36, flat);
          q.a.scale.z = 1 + flat * .28; q.b.scale.z = 1 + flat * .22;
        }
      };
    });

  /* =================== Lodestone: the scrap heap that pulled itself together =================== */
  mob('lodestone', 'Lodestone', { hp: 68, speed: 1.7, reach: 1.7, wind: .75, rest: 1.5, dmg: 14, r: .45, xp: 18, colors: ['#d8303a', '#2a6ad8', '#2a9a5a'] },
    ['clock', 'toybox', 'pinball', 'railway', 'anvil', 'chess', 'choco'], (R, c) => {
      const spark = '#7af0ff', copper = '#c86a3a';
      const core = R.joint(R.root, 0, .86, 0);
      core.add([[0, 0, 0, .46, .4, .32, IRON, 'metal'], [0, 0, 0, .36, .52, .28, IRON, 'metal'], [0, .2, 0, .52, .09, .38, BRASS, 'metal'], [0, -.2, 0, .4, .09, .34, BRASS, 'metal'],
        [-.17, .02, .17, .13, .26, .04, copper, 'metal', 0, 0, .12], [.18, -.06, .17, .12, .18, .04, STEEL, 'metal', 0, 0, -.2], [.16, .12, .17, .05, .05, .06, STEEL, 'metal'],
        [0, -.3, 0, .28, .07, .28, STEEL, 'metal', 0, .5], [0, -.39, 0, .22, .06, .22, IRON, 'metal', 0, 1], [0, -.47, 0, .17, .06, .17, STEEL, 'metal', 0, 1.5], [0, -.54, 0, .1, .07, .1, IRON, 'metal'],
        [-.29, .2, -.06, .08, .3, .08, copper, 'metal', 0, 0, .35], [.3, .08, -.08, .2, .24, .08, '#8a8a92', 'metal', 0, 0, -.4]])
        .glow([[0, .01, .172, .15, .15, .012, spark, 'plain', 0, 0, .785], [0, .01, .18, .07, .07, .008, WHITE, 'plain', 0, 0, .785], [0, -.58, 0, .07, .04, .07, spark]]);
      const magnet = R.joint(core, 0, .3, 0);
      magnet.add([[0, .48, 0, .56, .2, .26, c, 'metal'], [0, .59, 0, .34, .08, .24, c, 'metal'], ...both(s => [[s * .26, .28, 0, .2, .38, .26, c, 'metal'], [s * .24, .46, 0, .2, .18, .255, c, 'metal', 0, 0, s * .785], [s * .26, .04, 0, .21, .12, .27, STEEL, 'metal'], [s * .26, .12, 0, .22, .035, .28, DARK], [s * .26, .34, .135, .05, .05, .02, BRASS, 'metal']]),
        [0, .1, -.02, .3, .26, .18, IRON, 'metal'], [0, .25, .03, .34, .07, .2, STEEL, 'metal', .15], [0, -.02, .03, .22, .06, .16, STEEL, 'metal'], [-.06, -.04, .11, .035, .045, .02, CREAM], [0, -.045, .11, .035, .05, .02, CREAM], [.06, -.04, .11, .035, .045, .02, CREAM]])
        .glow([[0, .115, .074, .2, .11, .012, spark], [.015, .115, .082, .055, .09, .008, '#062030']]);
      const arc = R.joint(magnet, 0, -.04, .02);
      arc.glow([[-.16, -.01, 0, .09, .025, .025, spark, 'plain', 0, 0, -.7], [-.08, .0, .0, .11, .025, .025, WHITE, 'plain', 0, 0, .6], [.02, -.01, 0, .12, .025, .025, spark, 'plain', 0, 0, -.6], [.11, .0, 0, .11, .025, .025, WHITE, 'plain', 0, 0, .7], [.17, -.01, 0, .07, .025, .025, spark, 'plain', 0, 0, -.5]]);
      const cog = R.joint(core, 0, .06, -.23);
      cog.add([[0, 0, 0, .4, .4, .08, BRASS, 'metal'], [0, 0, .001, .38, .38, .079, BRASS, 'metal', 0, 0, .785], ...ring(8, (x, z, a) => [x * .27, z * .27, 0, .1, .11, .08, BRASS, 'metal', 0, 0, -a]), [0, 0, -.05, .1, .1, .04, IRON, 'metal']]);
      const arms = [-1, 1].map(s => {
        const j = R.joint(core, s * .48, .08, 0);
        j.add([[0, -.03, 0, .2, .2, .2, STEEL, 'metal', .4, .4], [s * .04, -.24, .01, .13, .17, .13, copper, 'metal', 0, .5], [s * .05, -.38, .03, .08, .08, .08, IRON, 'metal', .6], [s * .06, -.54, .06, .3, .2, .32, IRON, 'metal'], [s * .06, -.43, .05, .2, .06, .22, BRASS, 'metal'],
          [s * .06, -.54, .25, .1, .1, .08, STEEL, 'metal', 0, 0, .785], [s * -.04, -.67, .12, .08, .09, .12, STEEL, 'metal'], [s * .16, -.67, .12, .08, .09, .12, STEEL, 'metal'], [s * .23, -.5, -.02, .06, .06, .3, '#c8ccd8', 'metal', -.5, s * .5]])
          .glow([[s * .06, -.54, .225, .18, .03, .01, spark]]);
        return { j, s };
      });
      const orbit = R.joint(core, 0, .02, 0);
      orbit.add([[.76, .1, 0, .14, .14, .06, STEEL, 'metal', 0, 0, .785], [.76, .1, 0, .055, .055, .065, DARK], [-.72, -.1, .2, .06, .26, .04, '#c8ccd8', 'metal', .5, 0, .6], [-.67, .06, .25, .12, .1, .05, '#c8ccd8', 'metal', .5, 0, .6],
        [.14, .28, .72, .16, .05, .16, BRASS, 'metal', .4], [-.2, -.2, -.74, .07, .2, .07, copper, 'metal', .8, 0, .5], [.52, -.24, -.5, .1, .1, .1, IRON, 'metal', .6, .6], [-.5, .34, -.4, .13, .07, .07, c, 'metal', 0, .6, .5]]);
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, 1.2), w = wound(m), br = sin(t * 2.6 + m.id), shake = sin(t * 51) * .016 * w;
        core.position.set(shake, .88 + br * .055 + abs(sin(g)) * .05 * a - swing(m, 0, .02, .12), swing(m, 0, -.14, .2));
        core.rotation.set(swing(m, a * .24, -.22, .08), sin(g) * .14 * a + sin(t * .8 + m.id) * .1 * (1 - w), sin(t * 1.7 + m.id) * .05 + sin(g) * .08 * a);
        magnet.position.y = .3 + sin(t * 3.1 + m.id) * .035 + swing(m, 0, .1, -.04);
        magnet.rotation.set(swing(m, -a * .14 + br * .03, -.3, .22), sin(t * 1.1 + m.id) * .2 * (1 - w), sin(t * 2 + m.id) * .06 - sin(g) * .1 * a);
        arc.visible = m.wind > .1 || frac(t * 1.7 + m.id * .3) > .72; arc.scale.set(1, (Math.floor(t * 22) % 2 ? 1 : -1) * (1 + w * 2), 1);
        cog.rotation.z = t * 1.5 + w * w * 14 + m.gait * .7;
        for (const q of arms) {
          const float = sin(t * 2.6 + m.id + q.s * 2);
          q.j.position.set(q.s * swing(m, .48 + float * .035, .6, .32), swing(m, .08 + float * .05, .26, -.02), swing(m, 0, -.16, .22));
          q.j.rotation.set(swing(m, sin(g + (q.s > 0 ? PI : 0)) * .5 * a + float * .07, -2.3, -1.45), 0, q.s * swing(m, .1, .45, -.1));
        }
        orbit.rotation.set(sin(t * .7) * .2, t * 1.2 + w * w * 11, 0);
        orbit.scale.setScalar(swing(m, 1, .62, 1.4));
      };
    }, {
      every: .95,
      act(m, ctx, p) {                                          // winds up its field, then flings the loose bits
        const d = data(m);
        if (!d.n && far(m, p) > 9) return;
        d.n = (d.n ?? 0) + 1;
        if (d.n === 5) { ctx.warn({ x: m.x, z: m.z, r: 1.7, time: .9, color: '#7af0ff' }); ctx.emit(m.x, m.y + 1, m.z, ['#7af0ff', '#ffffff'], { n: 16, speed: 2.5, up: 1 }); ctx.tone(200, 900, .9, 'sawtooth', .05); }
        if (d.n >= 6) { d.n = 0; for (let k = 0; k < 6; k++) ctx.bolt(m.x, m.y + .8, m.z, k / 6 * TAU + m.face + .5, 6, '#c8ccd8', 8, .2); ctx.tone(700, 120, .25, 'square', .08); }
      }
    });

  /* =================== Antler Beetle: armoured, and it lifts =================== */
  mob('beetle', 'Antler Beetle', { hp: 64, speed: 2.2, reach: 1.7, wind: .65, rest: 1.3, dmg: 14, r: .45, xp: 15, guard: true, colors: ['#2a7a6a', '#7a3a9a', '#a85a24'] },
    ['hive', 'seed', 'clock', 'dungeon'], (R, c) => {
      const shell = tint(c, '#7affd0', .22), light = tint(c, WHITE, .5), dark = shade(c, .55), horn = tint(c, '#f0d8a0', .7), eye = '#ffb02e';
      const body = R.joint(R.root, 0, .48, 0);
      body.add([[0, .08, .12, .6, .3, .26, c, 'metal'], [0, .19, .11, .46, .12, .22, c, 'metal'], [0, .255, .1, .26, .03, .16, light, 'metal'], [0, -.06, -.02, .48, .18, .66, dark, 'scale'], [0, -.04, -.42, .36, .2, .16, dark, 'scale'],
        ...[0, 1, 2].map(k => [0, -.15, .04 - k * .18, .4 - k * .04, .05, .1, tint(c, '#ffd23d', .4), 'scale']), ...both(s => [[s * .32, .1, .18, .1, .09, .1, horn, 'bone', 0, 0, s * .5], [s * .14, .13, -.26, .24, .025, .48, '#cfe8ff', 'plain', 0, s * .12]])]);
      const shells = [-1, 1].map(s => {
        const j = R.joint(body, s * .015, .2, .0);
        j.add([[s * .18, -.02, -.28, .34, .2, .58, shell, 'metal'], [s * .15, .09, -.26, .28, .06, .5, shell, 'metal'], [s * .11, .125, -.24, .09, .02, .42, light, 'metal'], [s * .34, -.08, -.3, .06, .09, .46, dark, 'metal'], [s * .16, -.04, -.6, .24, .13, .08, shell, 'metal'],
          [s * .2, .122, -.14, .11, .014, .11, '#ffd23d', 'plain', 0, .785], [s * .18, .122, -.4, .08, .014, .08, '#ffd23d', 'plain', 0, .785]]);
        return { j, s };
      });
      const head = R.joint(body, 0, .03, .28);
      head.add([[0, .02, .07, .36, .23, .2, dark, 'metal'], [0, .13, .08, .26, .07, .16, c, 'metal'], [0, .2, .15, .08, .18, .08, horn, 'bone', .5], [0, -.06, .18, .16, .08, .08, '#201018', 'scale'],
        ...both(s => [...lump(s * .18, .07, .12, .12, .12, .12, '#3a2008'), [s * .09, .2, .1, .035, .14, .035, dark, 'plain', .3, 0, -s * .6], [s * .17, .28, .13, .07, .07, .07, horn, 'bone']])])
        .glow(both(s => [[s * .2, .08, .184, .075, .075, .012, eye], [s * .245, .08, .12, .012, .07, .07, eye]]));
      const antlers = [-1, 1].map(s => {
        const j = R.joint(head, s * .13, -.02, .15);
        j.add([[s * .07, .01, .12, .11, .11, .3, horn, 'bone', -.1, s * .5], [s * .15, .06, .34, .095, .095, .26, horn, 'bone', -.35, s * .12], [s * .11, .12, .53, .08, .08, .22, horn, 'bone', -.3, -s * .6],
          [s * .02, .14, .62, .06, .06, .1, shade(horn, .8), 'bone', 0, -s * .9], [s * .2, .11, .42, .05, .18, .05, horn, 'bone', .2, 0, -s * .6], [s * -.0, .02, .22, .13, .055, .055, horn, 'bone', 0, s * .2], [s * .06, .08, .42, .1, .05, .05, horn, 'bone', 0, s * .2]]);
        return { j, s };
      });
      const legs = [];
      for (const [row, z] of [[0, .17], [1, -.06], [2, -.3]]) for (const s of [-1, 1]) {
        const j = R.joint(body, s * .22, -.1, z);
        j.add([[s * .13, .01, 0, .28, .11, .11, dark, 'metal', 0, 0, s * .14], [s * .29, -.14, 0, .09, .34, .09, c, 'metal', 0, 0, s * .24], [s * .35, -.33, .03, .11, .07, .15, dark, 'metal'], [s * .33, -.34, .13, .03, .04, .08, horn, 'bone'], [s * .39, -.34, .12, .03, .04, .08, horn, 'bone', 0, s * .4], [s * .36, -.09, 0, .07, .04, .04, horn, 'bone']]);
        legs.push({ j, s, row, p: ((row + (s > 0 ? 1 : 0)) % 2) * PI });
      }
      return (m, t) => {
        const a = clamp(m.moving), g = cycle(m, .72), w = wound(m), br = sin(t * 2.2 + m.id);
        body.position.set(0, .48 + br * .01 + abs(sin(g)) * .025 * a + swing(m, 0, -.06, .12), swing(m, 0, -.16, .24));
        body.rotation.set(swing(m, 0, .2, -.42), sin(g) * .08 * a, sin(g) * .05 * a);
        for (const l of legs) { const p = g + l.p; l.j.rotation.set(-body.rotation.x, l.s * sin(p) * .46 * a + l.s * (l.row - 1) * .2, l.s * max(0, -cos(p)) * .36 * a); }
        head.rotation.set(swing(m, br * .05 + sin(g * 2) * .06 * a, .42, -.72), sin(t * .8 + m.id) * .2 * (1 - a) * (1 - w), 0);
        for (const q of antlers) q.j.rotation.y = q.s * swing(m, sin(t * 1.9 + m.id) * .08, .55, -.32);
        const buzz = m.wind > 0 ? min(1, m.wind * 2) : m.strike > .4 ? 1 : 0, twitch = max(0, sin(t * .9 + m.id) - .93) * 2.4;
        for (const q of shells) q.j.rotation.set(buzz * .34 + twitch * .3, q.s * (buzz * .3 + twitch * .1), q.s * (buzz * (.75 + sin(t * 45) * .12) + twitch));
      };
    });

  return B;
}
