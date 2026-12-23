// Base mobs, group A: beast-folk and humanoids. The everyday enemies, so each one moves like it means it.
export function createBaseA(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, PI = Math.PI, TAU = PI * 2;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = out(clamp((1 - m.strike) * 3.4)), r = ease(clamp((1 - m.strike - .45) / .55)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  const DARK = '#17121f', WHITE = '#ffffff', CREAM = '#fff1d0', BONE = '#e8dfc4', IRON = '#8a8ea0', STEEL = '#c6cede', GOLD = '#e8b440', LEATHER = '#6a4428', WOOD = '#7a4c28';

  /* ---------- shared shapes: lists of [x, y, z, w, h, d, color, pattern, rx, ry, rz] ---------- */
  // a block stretched from one point to another
  const bar = (x0, y0, z0, x1, y1, z1, w, c, kind = 'plain', d = w) => {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz) || .001;
    return [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, len, d, c, kind, Math.acos(clamp(dy / len, -1, 1)), Math.atan2(dx, dz), 0];
  };
  // a tapering chain through points (horns, tails, pipes)
  const chain = (pts, w0, w1, cols, kind = 'plain') => pts.slice(1).map((p, k) => {
    const q = pts[k], w = mix(w0, w1, k / max(1, pts.length - 2));
    return bar(...q, ...p, w, Array.isArray(cols) ? cols[Math.min(k, cols.length - 1)] : cols, kind);
  });
  // a rounded lump out of crossed blocks
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .68, d * .76, c, kind], [x, y, z, w * .74, h, d * .72, c, kind], [x, y, z, w * .72, h * .72, d, c, kind]];
  const both = fn => [-1, 1].flatMap(fn);
  // a glowing eye with a pupil, looking along +z
  const eye = (j, x, y, z, w, h, c, pupil = DARK) => { j.glow([[x, y, z, w, h, .02, c]]); if (pupil) j.add([[x, y - h * .05, z + .014, w * .42, h * .8, .014, pupil]]); };

  // the engine tips a striking mob forward; level weapons and long bodies lean back by this much
  const dip = m => m.strike > 0 ? sin(m.strike * PI) * .42 : 0;
  // the engine's whole tip: back on the wind-up, forward on the strike, a little while walking
  const lean = m => -.28 * ease(clamp(m.wind)) + dip(m) + .09 * (m.moving ?? 0);
  // eyes painted on lit blocks, for rigs that need to save a draw call
  const paint = (j, x, y, z, w, h, c) => j.add([[x, y, z, w, h, .02, c], [x, y - h * .05, z + .014, w * .42, h * .8, .014, DARK]]);
  const make = build => color => { const R = kit.rig(), pose = build(R, color); R.done(); return { ...R, pose }; };
  const A = {};
  const mob = (key, name, stats, fits, build, hooks) => { A[key] = { name, stats, rig: make(build), ...(hooks && { hooks }), fits }; };

  /* ---------- what the host's thinking hooks share ---------- */
  const data = m => (m.data ??= {});
  const aim = (m, p) => Math.atan2(p.x - m.x, p.z - m.z);
  const free = (ctx, x, z) => !ctx.solid(ctx.toCell(x), ctx.toCell(z));

  /* ---------- the two-legged frame ---------- */
  // hip height, thigh length, hip gap, waist, neck, shoulder width and height, upper-arm length
  function frame(R, o) {
    const hips = R.joint(R.root, 0, o.hip, 0);
    const legs = [-1, 1].map(s => { const thigh = R.joint(hips, s * o.gap, 0, 0); return { s, thigh, shin: R.joint(thigh, 0, -o.t, o.kz ?? 0) }; });
    const chest = R.joint(hips, 0, o.waist, 0);
    const head = R.joint(chest, 0, o.neck, o.nz ?? 0);
    const arms = [-1, 1].map(s => { const up = R.joint(chest, s * o.sh, o.shy, o.shz ?? 0); return { s, up, fore: R.joint(up, 0, -o.upper, 0) }; });
    // steps per unit of travel come from the leg length, so planted feet do not skate
    const S = o.size ?? 1, L = o.hip * S, A_ = o.stride ?? .6, pace = Math.min(3.4, .98 / (L * sin(A_)));
    function walk(m, t) {
      const a = m.moving, p = m.gait * pace, c = o.crouch ?? 0, lean = o.lean ?? 0, br = sin(t * 2.3 + m.id), idle = 1 - a;
      legs.forEach((l, k) => {
        const q = p + k * PI;
        l.thigh.rotation.set(-c + sin(q) * A_ * a, 0, l.s * (o.splay ?? 0));
        l.shin.rotation.set(c * 2 + max(0, -cos(q)) * (o.knee ?? 1.15) * a, 0, 0);
      });
      hips.position.set(sin(p + PI / 2) * -.028 * a + sin(t * .8 + m.id) * .016 * idle, o.hip * S, 0);
      hips.rotation.set(0, sin(p) * .12 * a, cos(p) * .055 * a);
      chest.position.y = o.waist + br * .012;
      chest.rotation.set(lean + .1 * a + br * .022, -sin(p) * .22 * a, -cos(p) * .07 * a);
      head.rotation.set(-lean * .85 - .07 * a + sin(t * 1.3 + m.id) * .05, sin(p) * .12 * a + sin(t * .63 + m.id * 2) * .28 * idle * clamp(sin(t * .31 + m.id) * 2 + .5), sin(t * 1.9 + m.id) * .04);
      arms.forEach((r, k) => {
        const q = p + k * PI;
        r.up.rotation.set(-sin(q) * (o.swing ?? .55) * a - .08 - lean * .8, 0, r.s * ((o.hang ?? .16) + br * .03));
        r.fore.rotation.set(-.35 - max(0, sin(q)) * .45 * a - br * .03, 0, 0);
      });
      if (m.stun > 0) { head.rotation.z = sin(t * 9) * .3; head.rotation.x += .25; chest.rotation.z = sin(t * 4.5) * .12; arms.forEach(r => { r.up.rotation.x = .2; }); }
    }
    // bend both knees
    const squat = d => { for (const l of legs) { l.thigh.rotation.x -= d; l.shin.rotation.x += d * 2; } };
    // call last: stands the lower foot on the floor, whatever the legs are doing (and however the engine tips the body)
    const [sole, heel, toe] = o.foot, kz = o.kz ?? 0;
    function ground(m, lift = 0) {
      chest.rotation.x -= dip(m) * .65;
      const slope = Math.tan(-.28 * ease(clamp(m.wind)) + dip(m) + .09 * m.moving);
      let y = -9;
      for (const l of legs) {
        const a = l.thigh.rotation.x, c = a + l.shin.rotation.x, ky = o.t * cos(a) + kz * sin(a), kf = kz * cos(a) - o.t * sin(a) + hips.position.z / S;
        for (const z of [heel, toe]) y = max(y, ky + sole * cos(c) + z * sin(c) + (kf + z * cos(c) - sole * sin(c)) * slope);
      }
      hips.position.y = y * S + lift;
    }
    if (S !== 1) hips.scale.setScalar(S);
    return { hips, legs, chest, head, arms, walk, squat, ground, pace };
  }

  /* =================== 1. orc: the cleaver =================== */
  mob('orc', 'Orc Bruiser', { hp: 70, speed: 2.4, reach: 1.9, wind: .65, rest: 1.3, dmg: 16, r: .42, xp: 16, colors: ['#c4402c', '#2f6ac8', '#8a3a9a'] },
    ['blades', 'charge', 'boneyard', 'anvil', 'volcano', 'dungeon'], (R, c) => {
    const skin = '#8ec44a', deep = shade(skin, .72), dim = shade(c, .65);
    const b = frame(R, { foot: [.36, -.12, .26], hip: .66, t: .3, gap: .2, waist: .06, neck: .55, sh: .47, shy: .43, upper: .32, crouch: .14, stride: .62, lean: .16, splay: .05 });
    b.hips.add([[0, 0, 0, .46, .2, .32, LEATHER, 'cloth'], [0, .09, 0, .5, .08, .36, '#3a2414', 'cloth'], [0, .09, .19, .16, .14, .05, BONE, 'bone'], [-.035, .1, .222, .035, .04, .01, DARK], [.035, .1, .222, .035, .04, .01, DARK],
      [0, -.18, .17, .26, .3, .05, c, 'cloth'], [0, -.34, .17, .14, .08, .045, dim, 'cloth'], [0, -.15, -.18, .34, .26, .05, dim, 'cloth']]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.14, 0, .21, .32, .23, skin], [0, -.24, 0, .23, .08, .25, LEATHER, 'cloth']]);
      l.shin.add([[0, -.08, 0, .18, .2, .2, deep], [0, -.22, 0, .23, .18, .25, '#4a4450', 'metal'], [0, -.31, .06, .25, .1, .36, '#2e2a34', 'metal'], [0, -.3, .26, .09, .08, .08, BONE, 'bone']]);
    }
    b.chest.add([[0, .09, 0, .44, .24, .31, skin], [0, .09, .165, .26, .2, .02, tint(skin, '#ffffd0', .18)], [0, .34, .02, .74, .3, .44, skin], [0, .48, -.08, .56, .18, .34, deep], [-.18, .33, .25, .3, .2, .04, tint(skin, '#ffffd0', .12)], [.18, .33, .25, .3, .2, .04, tint(skin, '#ffffd0', .12)],
      [0, .3, .265, .09, .72, .035, LEATHER, 'cloth', 0, 0, .82], [0, .3, .268, .09, .72, .035, LEATHER, 'cloth', 0, 0, -.82], [0, .3, .29, .16, .16, .035, IRON, 'metal', 0, 0, .785],
      // one great spiked pauldron, on the shield side
      ...lump(-.48, .52, 0, .42, .28, .48, '#565064', 'metal'), [-.5, .4, 0, .4, .07, .46, c, 'cloth', 0, 0, .12],
      bar(-.52, .62, .08, -.72, .9, .14, .08, BONE, 'bone'), bar(-.52, .64, -.14, -.66, .9, -.24, .07, BONE, 'bone'), bar(-.66, .52, 0, -.9, .62, 0, .07, BONE, 'bone'),
      [.14, .52, -.02, .36, .14, .4, '#8a6a48', 'fur', 0, 0, -.2], [0, .55, -.14, .5, .14, .24, '#8a6a48', 'fur']]);
    b.head.add([[0, .17, .02, .34, .24, .32, skin], [0, .31, 0, .26, .07, .24, deep], [0, .245, .19, .39, .075, .09, deep], [0, .175, .18, .37, .085, .016, c], [0, .09, .2, .11, .09, .07, deep],
      [-.04, .06, .235, .035, .03, .012, DARK], [.04, .06, .235, .035, .03, .012, DARK],
      ...both(s => [bar(s * .16, .16, 0, s * .34, .24, -.06, .09, skin), bar(s * .3, .23, -.05, s * .4, .33, -.09, .05, deep)]),
      [-.29, .17, -.01, .05, .07, .03, GOLD, 'metal'],
      // topknot
      bar(0, .3, -.04, 0, .46, -.08, .1, '#20161c', 'fur'), [0, .39, -.065, .14, .06, .14, c, 'cloth'], bar(0, .46, -.08, 0, .46, -.28, .13, '#20161c', 'fur'), bar(0, .46, -.27, 0, .3, -.4, .09, '#20161c', 'fur')]);
    eye(b.head, -.095, .18, .2, .085, .055, '#ffd23d'); eye(b.head, .095, .18, .2, .085, .055, '#ffd23d');
    const jaw = R.joint(b.head, 0, .05, .04);
    jaw.add([[0, -.055, .12, .38, .11, .3, skin], [0, -.1, .08, .3, .05, .22, deep], [0, .008, .24, .26, .03, .05, '#5a1a24'], ...both(s => [bar(s * .13, -.04, .26, s * .17, .12, .29, .065, CREAM, 'bone')]), [-.05, .015, .265, .035, .045, .03, CREAM, 'bone'], [.05, .015, .265, .035, .045, .03, CREAM, 'bone']]);
    for (const r of b.arms) {
      r.up.add([[0, -.04, 0, .26, .2, .28, skin], [0, -.18, 0, .21, .28, .23, skin], [0, -.12, 0, .235, .045, .25, c]]);
      r.fore.add([[0, -.11, 0, .22, .2, .24, skin], [0, -.2, 0, .27, .17, .29, LEATHER, 'cloth'], [0, -.2, .155, .06, .06, .03, IRON, 'metal'], [r.s * .145, -.2, 0, .03, .06, .06, IRON, 'metal'], [0, -.34, .01, .21, .17, .22, skin], [0, -.33, .13, .2, .05, .04, deep]]);
    }
    // a notched cleaver-axe, edge leading the swing
    const axe = R.joint(b.arms[1].fore, 0, -.34, .02);
    axe.add([[0, 0, .2, .075, .075, .8, WOOD, 'wood'], [0, 0, -.19, .11, .11, .08, IRON, 'metal'], [0, 0, .04, .095, .095, .18, c, 'cloth'],
      [0, -.14, .6, .065, .3, .4, '#6c6878', 'metal'], [0, -.31, .6, .04, .06, .46, STEEL, 'metal'], [0, -.27, .84, .045, .12, .08, STEEL, 'metal'], [0, -.26, .36, .045, .1, .07, STEEL, 'metal'], [0, -.05, .84, .05, .14, .1, '#6c6878', 'metal'],
      [0, .12, .55, .05, .16, .09, IRON, 'metal', -.3], [0, .06, .72, .08, .06, .06, GOLD, 'metal']]);
    return (m, t) => {
      b.walk(m, t);
      const [l, r] = b.arms, br = sin(t * 2.3 + m.id);
      r.up.rotation.set(swing(m, r.up.rotation.x * .5 - .2, -2.7, -.62), 0, swing(m, .24 + br * .02, .62, -.2));
      r.fore.rotation.x = swing(m, -.85, -.8, -.08);
      l.up.rotation.x = swing(m, l.up.rotation.x, -1.25, .55); l.up.rotation.z = swing(m, -.24 - br * .02, -.55, -.5);
      l.fore.rotation.x = swing(m, l.fore.rotation.x, -.9, -.7);
      b.chest.rotation.x += swing(m, 0, -.42, .58); b.chest.rotation.y += swing(m, 0, -.62, .7);
      b.head.rotation.x += swing(m, 0, .1, -.3); b.head.rotation.y += swing(m, 0, .45, -.45);
      b.squat(swing(m, 0, .2, .38));
      b.legs[0].thigh.rotation.x += swing(m, 0, .2, -.5); b.legs[0].shin.rotation.x += swing(m, 0, .1, .4);
      b.legs[1].thigh.rotation.x += swing(m, 0, -.3, .35); b.legs[1].shin.rotation.x += swing(m, 0, .35, .1);
      jaw.rotation.x = .05 + ease(clamp(m.wind)) * .55 + (m.strike > .4 ? .45 : 0) + max(0, sin(t * .9 + m.id) - .9) * 2.5;
      b.ground(m);
      axe.rotation.set(swing(m, -1 + br * .05, -2.6, .34) - r.up.rotation.x - r.fore.rotation.x - b.chest.rotation.x - lean(m), 0, 0);
    };
  });

  /* =================== 2. troll: knuckles to the floor, and it grows back =================== */
  mob('troll', 'Moss Troll', { hp: 110, speed: 1.8, reach: 2.1, wind: .85, rest: 1.7, dmg: 20, r: .55, xp: 26, colors: ['#7cc4ac', '#8cacdc', '#c4aa80'] },
    ['titanwalk', 'seed', 'hive', 'dungeon'], (R, c) => {
    const deep = shade(c, .68), pale = tint(c, '#f0ffe0', .28), moss = '#66a83c';
    const b = frame(R, { foot: [.37, -.12, .33], hip: .66, t: .3, gap: .27, waist: .06, neck: .46, nz: .26, sh: .56, shy: .46, shz: .06, upper: .48, crouch: .22, stride: .55, lean: .5, splay: .1, swing: .5, hang: .12 });
    b.hips.add([[0, 0, 0, .52, .22, .36, c], [0, .02, 0, .56, .08, .4, '#8a6a40', 'bark'], [0, -.15, .19, .3, .26, .05, '#6a4a2c', 'fur'], [0, -.14, -.2, .38, .24, .05, '#6a4a2c', 'fur'], [.14, -.1, .23, .08, .14, .05, BONE, 'bone']]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.15, 0, .24, .34, .27, c]]);
      l.shin.add([[0, -.14, 0, .2, .3, .22, deep], [0, -.31, .08, .3, .1, .42, c], ...[-.09, .02, .12].map(x => [x, -.33, .31, .08, .07, .08, deep])]);
    }
    b.chest.add([[0, .12, 0, .5, .28, .38, c], [0, .08, .18, .34, .24, .05, pale], [0, .44, -.02, .82, .44, .54, c], [0, .38, .27, .52, .28, .03, pale], [0, .66, -.14, .66, .22, .44, deep],
      // a garden on its back
      ...lump(-.2, .77, -.2, .42, .16, .42, moss, 'leaf'), ...lump(.22, .72, -.28, .36, .14, .32, shade(moss, .8), 'leaf'), [.02, .62, -.35, .5, .26, .08, moss, 'leaf'],
      [-.28, .92, -.22, .08, .2, .08, BONE], [-.28, 1.05, -.22, .3, .1, .3, '#d8362c'], [-.28, 1.11, -.22, .18, .06, .18, '#d8362c'], [-.34, 1.13, -.16, .06, .025, .06, WHITE], [-.22, 1.09, -.07, .06, .06, .02, WHITE],
      [.24, .84, -.3, .06, .14, .06, BONE], [.24, .94, -.3, .18, .07, .18, '#d8362c'], [.24, .98, -.21, .05, .03, .02, WHITE],
      bar(.04, .7, -.3, .1, 1.04, -.38, .05, WOOD, 'bark'), [.12, 1.08, -.39, .2, .12, .2, moss, 'leaf']]);
    b.head.add([[0, .13, .02, .38, .3, .32, c], [0, .24, .17, .44, .1, .09, deep], [0, .03, .08, .36, .14, .3, c], [0, -.035, .225, .28, .03, .03, '#3a1a24'],
      // a nose like a parsnip
      bar(0, .18, .18, 0, .06, .36, .12, pale), [0, .03, .37, .17, .14, .14, pale], [.05, .09, .45, .04, .04, .03, deep],
      ...both(s => [bar(s * .11, -.04, .23, s * .15, .11, .26, .065, CREAM, 'bone'), bar(s * .18, .2, 0, s * .4, .14, -.04, .1, c), bar(s * .38, .15, -.04, s * .48, .02, -.04, .07, deep)]),
      bar(0, .28, .02, -.1, .46, .06, .06, '#e8a23a', 'fur'), bar(.04, .28, -.02, .12, .43, -.08, .06, '#e8a23a', 'fur'), bar(-.04, .28, -.06, -.04, .42, -.18, .06, '#e8a23a', 'fur')]);
    eye(b.head, -.1, .18, .185, .075, .05, '#ffe86a'); eye(b.head, .1, .18, .185, .065, .045, '#ffe86a');
    for (const r of b.arms) {
      r.up.add([...lump(0, -.04, 0, .32, .28, .34, c), [0, -.28, 0, .2, .4, .22, c], [r.s * .05, .1, -.02, .22, .08, .26, moss, 'leaf']]);
      r.fore.add([[0, -.14, 0, .2, .3, .22, deep], [0, -.34, 0, .27, .22, .29, c], [0, -.3, 0, .29, .05, .31, '#8a6a40', 'bark'], [0, -.54, .02, .33, .22, .34, c], ...[-.1, .01, .12].map(x => [x, -.62, .2, .09, .1, .06, pale])]);
    }
    return (m, t) => {
      b.walk(m, t);
      const br = sin(t * 1.8 + m.id);
      for (const r of b.arms) {
        const wake = r.up.rotation.x;
        r.up.rotation.set(swing(m, wake - .02, -2.95, -1.95), 0, r.s * swing(m, .14 + br * .04, .42, -.06));
        r.fore.rotation.x = swing(m, r.fore.rotation.x * .6 - m.moving * .5, -.9, -.02);
      }
      b.chest.rotation.x += swing(m, 0, -.66, .48); b.head.rotation.x += swing(m, 0, .2, -.35);
      b.squat(swing(m, 0, -.2, .3));
      for (const l of b.legs) { l.thigh.rotation.x += swing(m, 0, .12, -.32); l.shin.rotation.x += swing(m, 0, -.18, .58); }
      // now and then it scratches its belly
      const itch = max(0, sin(t * .55 + m.id * 1.7) - .82) * 5.5 * (1 - m.moving) * (m.wind > 0 || m.strike > 0 ? 0 : 1);
      if (itch > 0) { const r = b.arms[1]; r.up.rotation.x = mix(r.up.rotation.x, -.55, clamp(itch)); r.up.rotation.z = mix(r.up.rotation.z, -.2, clamp(itch)); r.fore.rotation.x = mix(r.fore.rotation.x, -1.5 + sin(t * 17) * .25, clamp(itch)); b.head.rotation.z += .25 * clamp(itch); }
      b.ground(m);
    };
  }, {
    every: 2.5,
    act(m, ctx) {
      if (!(m.hp < m.max)) return;
      ctx.heal(m, m.max * .05); ctx.emit(m.x, m.y + 1.3, m.z, ['#8aff6a', '#d8ffb0'], { n: 7, speed: 1.2, up: 2.2 }); ctx.tone(180, 320, .25, 'triangle', .04);
    }
  });

  /* =================== 3. gnoll: it thinks you are hilarious =================== */
  mob('gnoll', 'Gnoll Cackler', { hp: 45, speed: 3.2, reach: 1.9, wind: .5, rest: 1.1, dmg: 12, r: .36, xp: 13, weave: true, colors: ['#d8502c', '#3a9a7a', '#7a4ac8'] },
    ['hourglass', 'eyes', 'boneyard', 'railway', 'dungeon'], (R, c) => {
    const fur = '#f0b85c', pale = '#fff0c4', spot = '#6a3a1c', dark = '#3a2226';
    const b = frame(R, { foot: [.45, -.09, .18], hip: .7, t: .25, kz: .13, gap: .15, waist: .05, neck: .46, nz: .2, sh: .29, shy: .36, upper: .28, stride: .66, knee: .95, lean: .34, hang: .18 });
    b.hips.add([[0, 0, -.02, .32, .18, .28, fur, 'fur'], [0, .05, -.02, .37, .08, .32, LEATHER, 'cloth'], [0, -.14, .15, .18, .28, .04, c, 'cloth'], [.04, -.32, .15, .08, .1, .035, shade(c, .7), 'cloth'], [0, -.1, -.17, .26, .2, .04, shade(c, .7), 'cloth']]);
    for (const l of b.legs) {
      l.thigh.add([bar(0, .02, -.02, 0, -.25, .13, .17, fur, 'fur'), [l.s * .088, -.1, .03, .012, .08, .08, spot]]);
      l.shin.add([bar(0, 0, 0, 0, -.23, -.14, .11, fur, 'fur'), bar(0, -.22, -.14, 0, -.41, -.05, .09, dark, 'fur'), [0, -.415, .03, .17, .07, .24, fur, 'fur'], ...[-.05, .05].map(x => [x, -.43, .165, .04, .04, .05, BONE, 'bone'])]);
    }
    b.chest.add([[0, .12, 0, .3, .28, .26, fur, 'fur'], [0, .1, .13, .2, .24, .03, pale, 'fur'], [0, .35, .02, .46, .28, .36, fur, 'fur'], [0, .32, .2, .28, .22, .03, pale, 'fur'],
      ...[[-.235, .38, .06], [.235, .3, -.04], [-.235, .18, -.08], [.16, .495, .02], [-.12, .495, -.1], [.235, .42, .1]].map(([x, y, z]) => [x, y, z, abs(x) > .2 ? .012 : .09, abs(x) > .2 ? .08 : .012, .09, spot]),
      // the mane runs down its back
      ...[0, 1, 2, 3, 4].map(k => bar(0, .5 - k * .09, -.14 - (k > 1 ? (k - 1) * .02 : 0), 0, .64 - k * .11, -.3 - k * .012, .09 - k * .006, k % 2 ? dark : c, 'fur')),
      [.2, .44, 0, .17, .12, .22, LEATHER, 'cloth', 0, 0, -.35], [.25, .52, .02, .09, .09, .09, BONE, 'bone', .3, .4]]);
    b.head.add([[0, .09, 0, .3, .26, .28, fur, 'fur'], [0, .06, .22, .18, .12, .22, pale, 'fur'], [0, .11, .335, .1, .07, .05, DARK], [0, .2, .14, .32, .06, .07, dark, 'fur'],
      ...both(s => [[s * .065, -.005, .3, .03, .07, .03, CREAM, 'bone'], bar(s * .1, .18, -.04, s * .24, .38, -.07, .13, dark, 'fur'), bar(s * .115, .2, -.015, s * .2, .33, -.02, .055, '#b8606a'), [s * .156, .06, .04, .012, .1, .12, spot]]),
      ...[0, 1, 2].map(k => bar(0, .2 - k * .01, -.02 - k * .09, 0, .36 - k * .05, -.1 - k * .11, .08, k % 2 ? dark : c, 'fur'))]);
    eye(b.head, -.085, .135, .146, .08, .05, '#ff3a2a'); eye(b.head, .085, .135, .146, .08, .05, '#ff3a2a');
    const jaw = R.joint(b.head, 0, .015, .08);
    jaw.add([[0, -.04, .13, .16, .06, .24, fur, 'fur'], [0, -.005, .12, .11, .02, .2, '#c04858'], ...both(s => [[s * .055, .005, .23, .028, .065, .028, CREAM, 'bone']])]);
    for (const r of b.arms) {
      r.up.add([[0, -.06, 0, .15, .2, .17, fur, 'fur'], [0, -.2, 0, .11, .18, .12, fur, 'fur']]);
      r.fore.add([[0, -.1, 0, .12, .2, .13, fur, 'fur'], [0, -.17, 0, .14, .08, .15, LEATHER, 'cloth'], [0, -.26, .01, .13, .11, .14, dark, 'fur']]);
    }
    // a jawbone glaive
    const spear = R.joint(b.arms[1].fore, 0, -.26, .02);
    spear.add([[0, 0, .1, .055, .055, 1.2, WOOD, 'bark'], [0, 0, -.51, .09, .09, .06, IRON, 'metal'], bar(0, .02, .66, 0, .13, .84, .06, BONE, 'bone'), bar(0, .13, .84, 0, .05, 1.04, .045, CREAM, 'bone'), bar(0, -.02, .66, 0, -.07, .82, .05, BONE, 'bone'),
      ...[.7, .77, .84].map((z, k) => [0, .045 + k * .018, z, .025, .07, .025, CREAM, 'bone', -.3]), [0, -.09, .62, .13, .13, .13, BONE, 'bone'], [-.03, -.085, .69, .03, .035, .01, DARK], [.03, -.085, .69, .03, .035, .01, DARK], [0, -.02, .55, .07, .14, .05, c, 'cloth']]);
    const tail = R.joint(b.hips, 0, .02, -.14);
    tail.add([bar(0, 0, 0, 0, -.1, -.22, .09, fur, 'fur'), bar(0, -.1, -.22, 0, -.1, -.4, .13, dark, 'fur')]);
    return (m, t) => {
      b.walk(m, t);
      const [l, r] = b.arms, busy = m.wind > 0 || m.strike > 0 ? 0 : 1;
      // fits of giggles: the whole head tosses and the jaw chatters
      const fit = clamp((sin(t * 1.5 + m.id * 2.1) - .55) * 4) * busy, hee = abs(sin(t * 17 + m.id));
      // how far round the glaive is swung into a level stab
      const couch = swing(m, 0, 1, 1);
      r.up.rotation.set(swing(m, r.up.rotation.x * .4 - .25, .75, -1.45), 0, swing(m, .18, .3, -.12));
      r.fore.rotation.x = swing(m, -.95, -1.55, -.06);
      spear.rotation.set(mix(-.02 + sin(t * 2 + m.id) * .05, -(r.up.rotation.x + r.fore.rotation.x) - b.chest.rotation.x - swing(m, 0, -.2, .42) - dip(m) * .35, couch), 0, 0);
      l.up.rotation.x = swing(m, l.up.rotation.x, -1.4, .5); l.up.rotation.z = swing(m, -.2, -.35, -.5); l.fore.rotation.x = swing(m, -.6 - fit * .7, -.8, -.5);
      b.chest.rotation.y += swing(m, 0, .7, -.55); b.chest.rotation.x += swing(m, 0, -.22, .42);
      b.head.rotation.y += swing(m, 0, -.6, .45); b.head.rotation.x += swing(m, 0, .05, -.3) - fit * (.35 + hee * .12); b.head.rotation.z += fit * sin(t * 9) * .14;
      b.chest.position.y += fit * hee * .03;
      b.squat(swing(m, 0, .25, .2));
      b.legs[0].thigh.rotation.x += swing(m, 0, -.3, -.75); b.legs[0].shin.rotation.x += swing(m, 0, .25, .5);
      b.legs[1].thigh.rotation.x += swing(m, 0, .25, .55); b.legs[1].shin.rotation.x += swing(m, 0, .2, -.2);
      jaw.rotation.x = .12 + fit * hee * .42 + ease(clamp(m.wind)) * .45 + (m.strike > .4 ? .5 : 0) + m.moving * abs(sin(t * 7)) * .12;
      tail.rotation.set(-m.moving * .5 + swing(m, 0, .3, -.6), sin(t * (3 + fit * 9) + m.id) * .45, 0);
      b.ground(m);
    };
  });

  /* =================== 4. kobold sapper: the fuse is lit =================== */
  mob('sapper', 'Kobold Sapper', { hp: 28, speed: 3.4, reach: 2, wind: .9, rest: 1, dmg: 20, r: .3, xp: 11, bomb: true, colors: ['#3a6ac8', '#c8a02c', '#5a9a3a'] },
    ['clock', 'toybox', 'choco', 'hoard', 'anvil', 'pinball', 'dungeon'], (R, c) => {
    const skin = '#d8603a', pale = '#f0b078', deep = shade(skin, .7);
    const b = frame(R, { foot: [.19, -.065, .22], size: 1.16, hip: .36, t: .17, gap: .12, waist: .04, neck: .31, nz: .07, sh: .21, shy: .24, upper: .17, stride: .8, crouch: .2, lean: .24, swing: .9, splay: .1 });
    b.hips.add([[0, 0, 0, .26, .14, .2, c, 'cloth'], [0, .06, 0, .29, .05, .23, LEATHER, 'cloth'], [0, .06, .12, .07, .05, .02, GOLD, 'metal'], bar(0, -.02, -.09, 0, -.12, -.3, .07, skin, 'scale'), bar(0, -.12, -.3, 0, -.06, -.46, .045, deep, 'scale')]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.08, 0, .12, .2, .13, c, 'cloth']]);
      l.shin.add([[0, -.07, 0, .085, .15, .09, skin, 'scale'], [0, -.16, .06, .16, .06, .25, skin, 'scale'], ...[-.045, .045].map(x => [x, -.17, .2, .035, .035, .045, CREAM, 'bone'])]);
    }
    b.chest.add([[0, .14, 0, .3, .28, .22, c, 'cloth'], [0, .12, .115, .18, .2, .02, pale, 'scale'], [-.09, .17, .125, .05, .3, .02, LEATHER, 'cloth'], [.09, .17, .125, .05, .3, .02, LEATHER, 'cloth'], [0, .28, 0, .34, .06, .26, shade(c, .7), 'cloth']]);
    b.head.add([[0, .14, 0, .34, .25, .29, skin, 'scale'], [0, .08, .19, .2, .11, .17, skin, 'scale'], [0, .135, .28, .11, .05, .04, deep], [0, .02, .14, .18, .05, .2, pale],
      ...both(s => [bar(s * .14, .15, -.02, s * .44, .3, -.08, .11, skin, 'scale'), bar(s * .2, .18, .03, s * .38, .27, -.02, .05, pale), [s * .06, .045, .265, .025, .05, .025, CREAM, 'bone']]),
      // a miner's helmet and a candle
      [0, .29, -.01, .37, .1, .33, '#c89a30', 'metal'], [0, .36, -.02, .27, .08, .25, '#c89a30', 'metal'], [0, .26, .02, .41, .04, .39, '#8a6a20', 'metal'], [0, .31, .165, .1, .09, .03, IRON, 'metal'], [0, .45, .02, .065, .11, .065, CREAM]]);
    paint(b.head, -.09, .165, .15, .11, .09, '#fff06a'); paint(b.head, .09, .165, .15, .11, .09, '#fff06a');
    for (const r of b.arms) {
      r.up.add([[0, -.09, 0, .1, .2, .11, skin, 'scale'], [0, -.03, 0, .13, .09, .14, c, 'cloth']]);
      r.fore.add([[0, -.08, 0, .085, .16, .09, skin, 'scale'], [0, -.17, .01, .12, .09, .12, LEATHER, 'cloth']]);
    }
    const flame = R.joint(b.head, 0, .52, .02);
    flame.glow([[0, .035, 0, .08, .08, .08, '#ff9a2a', 'plain', 0, .785], [0, .1, 0, .045, .07, .045, '#ffe86a'], [0, .025, .045, .03, .04, .02, WHITE]]);
    // the keg is bigger than he is
    const keg = R.joint(b.chest, 0, .22, -.29);
    keg.add([...[0, .524, 1.047].map(a => [0, 0, 0, .4, .48, .235, '#8a5628', 'wood', 0, a * 2]), [0, .16, 0, .45, .055, .45, IRON, 'metal', 0, .785], [0, .16, 0, .43, .05, .43, IRON, 'metal'], [0, -.16, 0, .45, .055, .45, IRON, 'metal', 0, .785], [0, -.16, 0, .43, .05, .43, IRON, 'metal'],
      [0, .03, -.235, .15, .13, .02, BONE, 'bone'], [0, -.07, -.235, .09, .06, .02, BONE, 'bone'], [-.035, .035, -.25, .04, .04, .01, DARK], [.035, .035, -.25, .04, .04, .01, DARK], bar(0, .24, -.04, .1, .42, -.08, .03, '#d8c8a0', 'cloth')]);
    const hot = R.joint(keg);
    hot.glow([[0, .08, 0, .435, .05, .435, '#ff3a1a', 'plain', 0, .39], [0, -.08, 0, .435, .05, .435, '#ffb02e', 'plain', 0, .39]]);
    const spark = R.joint(keg, .1, .42, -.08);
    spark.glow([[0, 0, 0, .09, .09, .09, '#ffe86a', 'plain', .785, .785], [0, 0, 0, .18, .025, .025, WHITE], [0, 0, 0, .025, .18, .025, WHITE], [0, 0, 0, .025, .025, .18, '#ffb02e']]);
    return (m, t) => {
      b.walk(m, t);
      const w = clamp(m.wind), panic = m.wind > 0 ? 1 : 0, shake = sin(t * 34 + m.id);
      b.arms.forEach(r => {
        if (panic) { r.up.rotation.set(-1.5 + sin(t * 19 + r.s) * .9, 0, r.s * (1.5 + sin(t * 23 + r.s * 2) * .35)); r.fore.rotation.x = -.6 + cos(t * 21 + r.s) * .5; }
      });
      // hopping mad with a lit keg
      if (panic) {
        b.legs.forEach((l, k) => { l.thigh.rotation.x += sin(t * 15 + k * PI) * .7 * w; l.shin.rotation.x += .3; });
        b.head.rotation.set(-.2, sin(t * 11) * .7 * w, shake * .12); b.chest.rotation.z = shake * .1 * w;
        b.hips.rotation.y = sin(t * 9 + m.id) * 1.5 * w;
      }
      b.chest.rotation.x += panic * .12;
      keg.scale.setScalar(1 + w * .32 + panic * shake * .05 * w);
      keg.rotation.z = sin(m.gait * b.pace) * .1 * m.moving + shake * .08 * w; keg.position.y = .22 + abs(cos(m.gait * b.pace)) * .035 * m.moving;
      hot.visible = panic > 0 && sin(t * (14 + w * 30)) > -.2;
      // the spark crawls down the fuse
      const burn = panic ? w : .02 + sin(t * 2 + m.id) * .02;
      spark.position.set(mix(.1, 0, burn), mix(.42, .25, burn), mix(-.08, -.04, burn)); spark.scale.setScalar(.6 + abs(sin(t * 25 + m.id)) * .7 + w * .8); spark.rotation.set(t * 9, t * 7, 0);
      flame.scale.set(1 + sin(t * 17 + m.id) * .15, 1 + sin(t * 13 + m.id) * .3, 1); flame.rotation.z = sin(t * 9) * .18; flame.rotation.x = -m.moving * .5;
      b.ground(m, panic * abs(sin(t * 15)) * .13 * w);
    };
  }, {
    // shoot him early and the keg still goes off, a moment later
    death(m, ctx) {
      if (m.strike > .5) return;
      ctx.warn({ x: m.x, z: m.z, r: 1.7, time: 1, color: '#ffb02e', fx: 'boom', dmg: 10, knock: 10 }); ctx.tone(900, 300, .9, 'square', .05);
    }
  });

  /* =================== 5. minotaur: horns first =================== */
  mob('minotaur', 'Labyrinth Minotaur', { hp: 110, speed: 2.2, reach: 7, wind: .9, rest: 2.2, dmg: 20, r: .55, xp: 28, charge: true, colors: ['#b8303c', '#2a58a8', '#c87a20'] },
    ['chess', 'blades', 'hoard', 'hourglass', 'volcano', 'dungeon'], (R, c) => {
    const fur = '#a8663c', deep = '#64382a', muz = '#d8a280';
    const b = frame(R, { foot: [.48, -.12, .18], hip: .84, t: .36, kz: .08, gap: .25, waist: .08, neck: .6, nz: .2, sh: .57, shy: .5, upper: .4, stride: .58, knee: .9, lean: .2, splay: .07 });
    b.hips.add([[0, 0, 0, .48, .28, .38, fur, 'fur'], [0, .1, 0, .56, .1, .44, LEATHER, 'cloth'], [0, .1, .235, .18, .17, .05, GOLD, 'metal'], [0, .1, .265, .07, .07, .01, '#ff4a3a'], [0, -.18, .22, .3, .36, .06, c, 'cloth'], [0, -.38, .22, .3, .05, .065, GOLD, 'metal'], [0, -.14, -.21, .36, .3, .05, shade(c, .7), 'cloth']]);
    for (const l of b.legs) {
      l.thigh.add([bar(0, .02, 0, 0, -.36, .08, .27, fur, 'fur')]);
      l.shin.add([bar(0, 0, 0, 0, -.22, -.13, .19, deep, 'fur'), bar(0, -.22, -.13, 0, -.4, -.02, .14, deep, 'fur'), [0, -.415, .03, .27, .13, .3, '#2a1c18', 'bone'], [0, -.34, .02, .25, .06, .27, '#c8a878', 'fur'], [0, -.44, .185, .03, .08, .012, DARK]]);
    }
    b.chest.add([[0, .14, 0, .52, .32, .42, fur, 'fur'], [0, .46, .02, .94, .4, .58, fur, 'fur'], [-.22, .44, .32, .38, .26, .05, muz, 'fur'], [.22, .44, .32, .38, .26, .05, muz, 'fur'], [0, .14, .22, .28, .26, .04, muz, 'fur'],
      ...lump(0, .66, -.08, .76, .34, .52, deep, 'fur'), [0, .46, -.3, .5, .36, .12, deep, 'fur'],
      // a broken chain across the chest
      ...[0, 1, 2, 3, 4, 5].map(k => [-.34 + k * .14, .62 - k * .1, .355, .09, .09, .04, k % 2 ? IRON : '#5a5e70', 'metal', 0, 0, k % 2 ? .6 : -.2]), [.4, .02, .33, .06, .14, .06, IRON, 'metal']]);
    b.head.add([[0, .14, .02, .42, .36, .36, fur, 'fur'], [0, .3, .1, .3, .1, .24, deep, 'fur'], [0, .04, .26, .34, .2, .2, muz, 'fur'], [0, .02, .37, .3, .14, .06, shade(muz, 1.15)], [-.08, .05, .405, .07, .055, .01, DARK], [.08, .05, .405, .07, .055, .01, DARK],
      [0, .25, .195, .44, .09, .07, deep, 'fur'], [-.075, -.04, .4, .035, .09, .035, GOLD, 'metal'], [.075, -.04, .4, .035, .09, .035, GOLD, 'metal'], [0, -.095, .4, .18, .035, .035, GOLD, 'metal'],
      // the horns: out, forward, then up
      ...both(s => [...chain([[s * .16, .27, 0], [s * .42, .31, -.02], [s * .6, .42, .08], [s * .62, .58, .22], [s * .56, .7, .27]], .15, .06, [BONE, BONE, CREAM, '#5a4434'], 'bone'), [s * .21, .28, 0, .09, .2, .2, GOLD, 'metal', 0, 0, s * -.2], bar(s * .2, .12, -.04, s * .36, .07, -.08, .1, fur, 'fur')])]);
    eye(b.head, -.11, .175, .206, .09, .055, '#ff3020'); eye(b.head, .11, .175, .206, .09, .055, '#ff3020');
    const snort = R.joint(b.head, 0, .02, .42);
    snort.glow(both(s => [[s * .11, -.03, .07, .06, .055, .06, '#d8d4e4', 'plain', .6, .6], [s * .17, -.07, .15, .085, .075, .08, '#b4aec4', 'plain', .3, .9]]));
    for (const r of b.arms) {
      r.up.add([...lump(0, -.04, 0, .34, .3, .36, fur, 'fur'), [0, -.26, 0, .24, .3, .26, fur, 'fur']]);
      r.fore.add([[0, -.13, 0, .25, .26, .27, fur, 'fur'], [0, -.23, 0, .31, .17, .33, IRON, 'metal'], [0, -.16, 0, .33, .045, .35, GOLD, 'metal'], [0, -.4, .02, .25, .2, .26, muz, 'fur']]);
    }
    const axe = R.joint(b.arms[1].fore, 0, -.4, .03);
    axe.add([[0, 0, .24, .09, .09, 1.25, '#4a2c1c', 'wood'], [0, 0, -.42, .14, .14, .09, GOLD, 'metal'], [0, 0, .1, .11, .11, .22, c, 'cloth'], [0, 0, .7, .12, .16, .2, GOLD, 'metal'], [0, 0, .92, .06, .06, .16, STEEL, 'metal'],
      ...both(s => [[0, s * .15, .7, .06, .18, .22, '#666274', 'metal'], [0, s * .29, .7, .055, .14, .42, '#666274', 'metal'], [0, s * .375, .7, .035, .05, .54, STEEL, 'metal'], [0, s * .33, .95, .04, .09, .06, STEEL, 'metal'], [0, s * .33, .45, .04, .09, .06, STEEL, 'metal']])]);
    return (m, t) => {
      const charging = m.charging > 0, w = ease(clamp(m.wind)), br = sin(t * 2.6 + m.id);
      b.walk(m, t);
      const [l, r] = b.arms;
      if (charging) {
        // head down, horns first, axe trailing
        const p = m.gait * 2.6;
        b.legs.forEach((leg, k) => { const q = p + k * PI; leg.thigh.rotation.x = -.45 + sin(q) * 1; leg.shin.rotation.x = .2 + max(0, -cos(q)) * 1.4; });
        b.hips.rotation.set(0, sin(p) * .1, cos(p) * .08);
        b.chest.rotation.set(.95 + sin(p * 2) * .07, -sin(p) * .14, 0); b.head.rotation.set(-.42, 0, sin(p) * .08);
        r.up.rotation.set(.35 + sin(p) * .2, 0, .55); r.fore.rotation.x = -.5; axe.rotation.set(-1.15, 0, 0);
        l.up.rotation.set(.35 - sin(p) * .5, 0, -.55); l.fore.rotation.x = -1;
        snort.visible = true; snort.scale.setScalar(.8 + abs(sin(t * 20)) * .5);
        b.ground(m, abs(cos(p)) * .07);
        return;
      }
      r.up.rotation.set(swing(m, r.up.rotation.x * .4 - .35, .7, -1.5), 0, swing(m, .28 + br * .03, .55, -.3));
      r.fore.rotation.x = swing(m, -.75, -.5, -.1); axe.rotation.set(swing(m, -.45 + br * .03, -.6, .1), 0, 0);
      l.up.rotation.x = swing(m, l.up.rotation.x * .6, .5, -1.2); l.up.rotation.z = swing(m, -.3, -.75, -.3); l.fore.rotation.x = swing(m, -.7, -1.1, -.4);
      b.chest.rotation.x += swing(m, br * .03, .36, -.25); b.head.rotation.x += swing(m, 0, .12, -.35);
      b.squat(swing(m, 0, .25, .05));
      // pawing the ground before the rush
      if (w > 0 && m.strike <= 0) {
        const paw = sin(t * 13);
        b.legs[1].thigh.rotation.x += w * (-.35 + paw * .65); b.legs[1].shin.rotation.x += w * (.6 - paw * .3);
        b.legs[0].shin.rotation.x += w * .35; b.legs[0].thigh.rotation.x -= w * .2;
        b.head.rotation.z += sin(t * 17) * .1 * w;
      }
      const huff = m.wind > 0 ? sin(t * 9 + m.id) : sin(t * 2.6 + m.id);
      snort.visible = m.wind > 0 ? huff > -.2 : huff > .86; snort.scale.setScalar(.5 + max(0, huff) * (.45 + w * .7));
      b.ground(m);
    };
  });

  /* =================== 6. cyclops: one big eye, and it burns =================== */
  mob('cyclops', 'Cyclops', { hp: 90, speed: 1.7, reach: 9, wind: 1, rest: 2.6, dmg: 16, r: .55, xp: 24, ranged: '#ff5a2a', colors: ['#f4bc8c', '#a4b8ec', '#d8a0c4'] },
    ['lighthouse', 'moon', 'titanwalk', 'boneyard', 'anvil', 'dungeon'], (R, c) => {
    const deep = shade(c, .72), pale = tint(c, '#fff0d0', .3);
    const b = frame(R, { foot: [.3, -.13, .27], hip: .54, t: .24, gap: .24, waist: .05, neck: .5, nz: .06, sh: .48, shy: .4, upper: .34, stride: .6, splay: .08, swing: .5, hang: .2 });
    const pelt = '#38b0c0', spot = '#fff0c8';
    b.hips.add([[0, 0, 0, .46, .22, .34, c], [0, .04, 0, .52, .12, .4, pelt, 'fur'], [0, -.13, .19, .4, .24, .05, pelt, 'fur'], [-.1, -.27, .19, .14, .08, .045, pelt, 'fur'], [0, -.12, -.19, .42, .22, .05, pelt, 'fur'], [.14, .04, .21, .1, .1, .04, BONE, 'bone'],
      ...[[-.12, -.08], [.08, -.18], [-.03, -.2], [.14, -.04], [-.09, -.27]].map(([x, y]) => [x, y, .218, .06, .055, .01, spot])]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.12, 0, .22, .28, .25, c]]);
      l.shin.add([[0, -.11, 0, .19, .24, .21, deep], [0, -.19, 0, .23, .07, .25, LEATHER, 'cloth'], [0, -.25, .06, .26, .1, .38, c], ...[-.08, .02, .11].map(x => [x, -.27, .265, .07, .06, .05, BONE, 'bone'])]);
    }
    b.chest.add([...lump(0, .12, .02, .64, .38, .52, c), [0, .09, .27, .09, .07, .03, deep], [0, .36, -.02, .76, .26, .46, c], [0, .38, .22, .56, .2, .04, pale], [-.2, .3, .27, .15, .62, .05, pelt, 'fur', 0, 0, -.55], [-.3, .45, .3, .06, .06, .012, spot], [-.18, .26, .3, .065, .06, .012, spot], [-.07, .1, .3, .05, .05, .012, spot],
      [.06, .27, -.265, .2, .72, .05, pelt, 'fur', 0, 0, .6], [-.12, .38, -.294, .07, .07, .012, spot], [.04, .26, -.294, .06, .06, .012, spot], [.2, .14, -.294, .065, .065, .012, spot], ...[0, 1, 2].map(k => [0, .5 - k * .15, -.29 - k * .01, .09, .09, .09, deep, 'plain', .6])]);
    b.head.add([...lump(0, .28, .02, .64, .56, .54, c), [0, .5, .22, .52, .12, .12, deep], [0, .06, .14, .46, .16, .34, c], [0, .075, .315, .28, .03, .02, '#4a1a20'], [-.09, .11, .32, .075, .1, .05, CREAM, 'bone'],
      ...both(s => [bar(s * .29, .26, -.02, s * .45, .34, -.06, .12, c), [s * .46, .28, -.05, .04, .08, .04, GOLD, 'metal']]),
      bar(0, .52, .06, 0, .72, .1, .13, BONE, 'bone'), bar(0, .72, .1, 0, .84, .19, .075, '#6a5040', 'bone'),
      // the eye socket
      [0, .31, .265, .44, .36, .04, shade(c, .42)]]);
    const eyeball = R.joint(b.head, 0, .31, .3);
    eyeball.glow([[0, 0, 0, .34, .24, .03, '#fff8e8'], [0, 0, 0, .26, .3, .026, '#fff8e8']]);
    const iris = R.joint(eyeball, 0, 0, .02);
    iris.glow([[0, 0, .004, .16, .17, .012, '#e8782a'], [0, 0, .012, .07, .11, .01, DARK], [-.035, .042, .02, .04, .04, .008, WHITE]]);
    const rage = R.joint(eyeball, 0, 0, .03);
    rage.glow([[0, 0, .008, .2, .2, .012, '#ff2a1a'], [0, 0, .016, .1, .1, .012, '#ffe86a', 'plain', 0, 0, .785], ...[0, 1, 2, 3, 4, 5].map(k => [sin(k * 1.047) * .25, cos(k * 1.047) * .25, .06, .05, .05, .05, k % 2 ? '#ffb02e' : '#ff5a2a', 'plain', .7, .7])]);
    const lid = R.joint(b.head, 0, .48, .325);
    lid.add([[0, -.08, 0, .4, .16, .025, deep]]);
    const flare = R.joint(b.head, 0, .31, .36);
    flare.glow([[0, 0, .1, .22, .22, .2, '#ffb02e', 'plain', 0, 0, .785], [0, 0, .3, .14, .14, .36, '#ff5a2a'], [0, 0, .08, .5, .06, .04, '#ffe86a'], [0, 0, .08, .06, .5, .04, '#ffe86a'], [0, 0, .5, .07, .07, .18, WHITE]]);
    for (const r of b.arms) {
      r.up.add([...lump(0, -.03, 0, .27, .24, .29, c), [0, -.21, 0, .19, .28, .21, c]]);
      r.fore.add([[0, -.1, 0, .2, .22, .22, c], [0, -.19, 0, .25, .12, .27, LEATHER, 'cloth'], [0, -.31, .02, .22, .18, .23, pale]]);
    }
    b.arms[1].fore.add([bar(0, -.34, -.08, 0, -.36, .34, .1, '#5a3a22', 'bark'), bar(0, -.36, .3, 0, -.37, .66, .22, '#7a4c28', 'bark'), [0, -.37, .66, .27, .27, .12, '#8a5a30', 'wood'], [0, -.2, .62, .045, .12, .045, IRON, 'metal'], [.17, -.37, .5, .12, .045, .045, IRON, 'metal'], [-.16, -.43, .62, .11, .045, .045, IRON, 'metal']]);
    return (m, t) => {
      b.walk(m, t);
      const w = ease(clamp(m.wind)), k = m.strike, [l, r] = b.arms, br = sin(t * 2 + m.id);
      r.up.rotation.set(swing(m, r.up.rotation.x * .5 - .1, .35, .5), 0, swing(m, .24, .6, .75));
      r.fore.rotation.x = swing(m, -.5, -.2, -.3);
      l.up.rotation.x = swing(m, l.up.rotation.x, .3, .55); l.up.rotation.z = swing(m, -.22, -.62, -.8); l.fore.rotation.x = swing(m, l.fore.rotation.x, -.95, -.5);
      b.chest.rotation.x += swing(m, br * .025, .34, -.36); b.head.rotation.x += swing(m, 0, -.16, -.32);
      b.head.rotation.y *= 1 - w; b.head.position.z = .06 + swing(m, 0, .09, -.12);
      for (const leg of b.legs) { leg.thigh.rotation.x += swing(m, 0, -.4, -.2); leg.shin.rotation.x += swing(m, 0, .72, .36); leg.thigh.rotation.z += leg.s * w * .1; }
      // the eye wanders, blinks, then locks on and swells
      eyeball.scale.setScalar(1 + w * .42 + (w > .5 ? sin(t * 40) * .05 : 0));
      iris.position.x = sin(t * .9 + m.id) * .07 * (1 - w); iris.position.y = sin(t * 1.4 + m.id) * .03 * (1 - w);
      iris.visible = w < .35 && k < .5;
      rage.visible = !iris.visible; rage.rotation.z = t * 5; rage.scale.setScalar(.55 + w * .65);
      const blink = m.wind <= 0 && k <= 0 && (t * .6 + m.id * .37) % 2.7 < .14;
      lid.scale.y = blink ? 1.75 : m.stun > 0 ? 1.3 : .28;
      flare.visible = k > .3; flare.scale.set(.6 + k * .9, .6 + k * .9, .5 + (1 - k) * 2.6);
      b.ground(m);
    };
  });

  /* =================== 7. centaur: trots up, draws, looses =================== */
  mob('centaur', 'Centaur Outrider', { hp: 70, speed: 3.2, reach: 9, wind: .8, rest: 1.8, dmg: 13, r: .5, xp: 20, ranged: '#e8e2cc', colors: ['#2f8a5a', '#a8382c', '#4a5ac8'] },
    ['chess', 'titanwalk', 'seed', 'kites'], (R, c) => {
    const coat = '#b87038', deep = '#5a3222', skin = '#e0a878', mane = '#2a1a1c';
    const body = R.joint(R.root, 0, .82, -.08);
    body.add([[0, 0, 0, .46, .42, .9, coat, 'fur'], ...lump(0, .02, -.36, .52, .46, .4, coat, 'fur'), ...lump(0, .02, .34, .5, .48, .34, coat, 'fur'),
      // barding and saddle bags
      [0, .225, -.04, .5, .04, .52, c, 'cloth'], ...both(s => [[s * .245, .08, -.04, .03, .3, .5, c, 'cloth'], [s * .262, -.07, -.04, .012, .04, .52, GOLD, 'metal']]), [.29, .04, -.24, .1, .2, .22, LEATHER, 'cloth'], [.345, .08, -.24, .012, .05, .08, GOLD, 'metal'], [0, .23, .2, .48, .05, .09, LEATHER, 'cloth']]);
    const legs = [[-.18, .34], [.18, .34], [-.19, -.36], [.19, -.36]].map(([x, z], k) => {
      const front = k < 2, up = R.joint(body, x, -.12, z), lo = R.joint(up, 0, -.34, front ? .02 : -.07);
      up.add([bar(0, .05, 0, 0, -.34, front ? .02 : -.07, front ? .16 : .19, coat, 'fur')]);
      lo.add([bar(0, 0, 0, 0, -.27, front ? 0 : .07, .095, deep, 'fur'), [0, -.27, front ? .01 : .08, .13, .08, .14, CREAM, 'fur'], [0, -.325, front ? .03 : .1, .16, .09, .18, mane, 'bone']]);
      return { up, lo, front };
    });
    const torso = R.joint(body, 0, .14, .42);
    torso.add([[0, .13, 0, .3, .3, .25, skin], [0, .02, 0, .36, .1, .3, LEATHER, 'cloth'], [0, .02, .155, .1, .09, .02, GOLD, 'metal'], [0, .36, .01, .46, .24, .3, skin], [0, .33, .165, .4, .14, .02, shade(skin, .9)],
      [0, .26, .172, .075, .52, .02, c, 'cloth', 0, 0, .7], [.21, .46, 0, .18, .12, .3, IRON, 'metal', 0, 0, -.3],
      // quiver
      [-.02, .36, -.21, .15, .46, .12, LEATHER, 'cloth', 0, 0, -.55], ...[0, 1, 2].map(k => [-.2 - k * .045, .6 + k * .02, -.21, .05, .11, .02, k % 2 ? WHITE : c, 'cloth', 0, 0, -.55])]);
    const head = R.joint(torso, 0, .5, .02);
    head.add([[0, .13, 0, .24, .26, .23, skin], [0, .24, -.02, .28, .1, .27, mane, 'fur'], [0, .09, -.11, .28, .28, .08, mane, 'fur'], ...both(s => [[s * .135, .13, -.02, .05, .24, .2, mane, 'fur'], bar(s * .12, .14, -.02, s * .2, .24, -.05, .045, skin)]),
      [0, .05, .09, .2, .1, .08, mane, 'fur'], bar(0, .04, .12, 0, -.09, .14, .07, mane, 'fur'), [0, .11, .125, .05, .09, .04, shade(skin, .9)], [0, .2, .122, .25, .035, .02, GOLD, 'metal'],
      bar(0, .26, -.08, 0, .36, -.26, .08, mane, 'fur'), bar(0, .36, -.26, 0, .14, -.34, .07, mane, 'fur')]);
    paint(head, -.06, .15, .118, .055, .04, '#fff8e0'); paint(head, .06, .15, .118, .055, .04, '#fff8e0');
    // bow arm, straight; the bow stands upright when the arm points forward
    const bowArm = R.joint(torso, .26, .43, .02);
    bowArm.add([[0, -.1, 0, .12, .24, .13, skin], [0, -.33, 0, .1, .24, .11, skin], [0, -.35, 0, .125, .12, .135, LEATHER, 'cloth'], [0, -.5, .01, .1, .1, .11, skin],
      ]);
    const bow = R.joint(bowArm, 0, -.52, 0);
    bow.add([[0, 0, 0, .075, .08, .2, c, 'cloth'], ...both(s => [bar(0, 0, s * .08, 0, .02, s * .38, .065, '#a86c34', 'wood'), bar(0, .02, s * .38, 0, .13, s * .6, .05, '#a86c34', 'wood'), bar(0, .13, s * .6, 0, .08, s * .72, .045, BONE, 'bone'), bar(0, .09, s * .68, 0, .18, 0, .014, '#f4f0e0')])]);
    const drawUp = R.joint(torso, -.26, .43, .02), drawFore = R.joint(drawUp, 0, -.24, 0);
    drawUp.add([[0, -.1, 0, .12, .26, .13, skin], [0, -.05, 0, .14, .1, .15, c, 'cloth']]);
    drawFore.add([[0, -.1, 0, .1, .22, .11, skin], [0, -.14, 0, .12, .1, .13, LEATHER, 'cloth'], [0, -.24, .01, .1, .1, .11, skin]]);
    const arrow = R.joint(bowArm, -.02, -.5, 0);
    arrow.add([[0, .12, 0, .028, .66, .028, '#d8b878', 'wood'], [0, -.23, 0, .08, .08, .03, IRON, 'metal', 0, 0, .785], [0, .42, 0, .1, .12, .02, c, 'cloth']]);
    const tail = R.joint(body, 0, .12, -.54);
    tail.add([...chain([[0, 0, 0], [0, -.02, -.2], [0, -.22, -.32], [0, -.46, -.34]], .14, .1, mane, 'fur'), bar(0, -.22, -.32, 0, -.54, -.3, .06, mane, 'fur')]);
    return (m, t) => {
      const a = m.moving, p = m.gait * 2.7, w = ease(clamp(m.wind)), br = sin(t * 2 + m.id), atk = m.strike > 0 ? 1 - clamp((1 - m.strike - .5) / .5) : w;
      // a trot: opposite corners move together
      legs.forEach((l, k) => {
        const q = p + (k === 0 || k === 3 ? 0 : PI), lift = max(0, -cos(q));
        l.up.rotation.x = sin(q) * .48 * a; l.lo.rotation.x = (l.front ? 1.25 : -.85) * lift * a + (l.front ? 0 : .02);
      });
      // at rest one front hoof taps
      const tap = clamp((sin(t * .7 + m.id) - .6) * 3) * (1 - a) * (1 - atk);
      legs[0].up.rotation.x -= tap * .5; legs[0].lo.rotation.x += tap * (1 + sin(t * 9) * .35);
      body.position.set(0, .82 + (abs(sin(p)) * .07 - .03) * a + br * .008 + w * .13, -.08 + swing(m, 0, -.06, .05));
      body.rotation.set(swing(m, sin(p * 2) * .035 * a, .1, .03) - dip(m), 0, 0);
      if (m.wind > 0 && m.strike <= 0) { legs[0].up.rotation.x -= w * .85; legs[0].lo.rotation.x += w * 1.5; }
      legs[2].up.rotation.x += body.rotation.x * -.6; legs[3].up.rotation.x += body.rotation.x * -.6;
      torso.rotation.set(br * .02 - body.rotation.x * .7, mix(-sin(p) * .1 * a, -.42, atk), 0);
      head.rotation.set(-.02 + sin(t * 1.4 + m.id) * .05, mix(sin(t * .6 + m.id) * .4 * (1 - a), .42, atk), 0);
      bowArm.rotation.set(mix(-.25 + sin(p) * .18 * a, -1.55, atk), 0, mix(.16, .02, atk));
      const loose = m.strike > 0 ? out(clamp((1 - m.strike) * 4)) : 0;
      drawUp.rotation.set(mix(-.1 - sin(p) * .2 * a, -1.5, atk), mix(0, .5, atk), mix(-.16, -.25 - loose * .7, atk));
      drawFore.rotation.x = mix(-.4, m.strike > 0 ? -2.5 + loose * 1.2 : -.3 - w * 2.2, atk);
      bow.rotation.x = -PI / 2 - bowArm.rotation.x;
      arrow.visible = m.wind > .12 && m.strike <= 0; arrow.position.y = -.5 + w * .14;
      tail.rotation.set(-a * .65 + swing(m, 0, .3, -.5) + br * .05, sin(t * 2.7 + m.id) * .4 + sin(p) * .2 * a, 0);
    };
  });

  /* =================== 8. satyr piper: cannot stand still =================== */
  mob('satyr', 'Satyr Piper', { hp: 45, speed: 2.8, reach: 8, wind: .8, rest: 2, dmg: 10, r: .36, xp: 16, ranged: '#ffe86a', colors: ['#8a3ac8', '#d8582c', '#2c9a58'] },
    ['sleeper', 'birthday', 'rave', 'carnival', 'hive', 'wedding', 'seed'], (R, c) => {
    const skin = '#f0b484', fur = '#94603e', dark = '#4a2e26', horn = '#f0dcae';
    const b = frame(R, { foot: [.455, -.085, .075], hip: .68, t: .23, kz: .14, gap: .14, waist: .05, neck: .46, nz: .04, sh: .28, shy: .37, upper: .26, stride: .65, knee: .9, lean: .06 });
    b.hips.add([...lump(0, -.01, -.01, .36, .24, .32, fur, 'fur'), [0, .1, 0, .34, .07, .28, c, 'cloth'], [.14, -.05, .17, .09, .28, .03, c, 'cloth', 0, 0, .15], bar(0, .02, -.15, 0, .2, -.27, .08, fur, 'fur')]);
    for (const l of b.legs) {
      l.thigh.add([bar(0, .02, -.02, 0, -.23, .14, .19, fur, 'fur')]);
      l.shin.add([bar(0, 0, 0, 0, -.22, -.14, .1, fur, 'fur'), bar(0, -.21, -.14, 0, -.39, -.04, .075, dark, 'fur'), [0, -.4, -.025, .13, .06, .14, '#e8dcc8', 'fur'], [0, -.425, -.005, .13, .06, .16, '#1c1418', 'bone']]);
    }
    b.chest.add([[0, .1, 0, .27, .24, .2, skin], [0, .33, .01, .42, .26, .27, skin], ...both(s => [[s * .16, .25, .02, .13, .42, .3, c, 'cloth'], [s * .1, .25, .165, .025, .42, .02, GOLD, 'metal']]), [0, .2, .11, .12, .2, .02, fur, 'fur']]);
    b.head.add([[0, .14, 0, .26, .26, .24, skin], [0, .25, -.04, .29, .09, .24, dark, 'fur'], [0, .08, -.11, .28, .22, .07, dark, 'fur'], [0, .09, .135, .07, .06, .06, shade(skin, .9)], [0, .215, .12, .27, .04, .03, dark, 'fur'],
      bar(0, .03, .1, 0, -.13, .14, .1, dark, 'fur'), [0, .045, .122, .14, .035, .02, '#8a3040'],
      ...both(s => [bar(s * .12, .14, -.02, s * .28, .12, -.04, .06, skin),
        // ram horns curling right round
        ...chain([[s * .09, .26, .01], [s * .15, .4, -.05], [s * .23, .39, -.18], [s * .27, .24, -.2], [s * .3, .14, -.08], [s * .32, .19, .02]], .11, .045, [shade(horn, .8), horn, shade(horn, .85), horn, CREAM], 'bone')])]);
    eye(b.head, -.065, .165, .122, .06, .05, '#ffe86a'); eye(b.head, .065, .165, .122, .06, .05, '#ffe86a');
    const pipes = R.joint(b.head, 0, .03, .16);
    pipes.add([...[0, 1, 2, 3, 4].map(k => [-.11 + k * .055, -.02 - k * .022, 0, .045, .11 + k * .045, .05, k % 2 ? '#d8b45a' : '#c89a44', 'wood']), [0, -.03, .03, .29, .03, .02, c, 'cloth']]);
    for (const r of b.arms) {
      r.up.add([[0, -.06, 0, .13, .18, .14, skin], [0, -.19, 0, .1, .16, .11, skin]]);
      r.fore.add([[0, -.09, 0, .09, .2, .1, skin], [0, -.13, 0, .11, .08, .12, LEATHER, 'cloth'], [0, -.23, .01, .1, .09, .1, skin]]);
    }
    const notes = R.joint(R.root, 0, 1.3, 0);
    notes.glow([0, 1, 2].flatMap(k => { const a = k / 3 * TAU, x = sin(a) * .62, z = cos(a) * .62, y = k * .1, col = ['#ffe86a', '#7ae8ff', '#ff8ad8'][k]; return [[x, y, z, .1, .07, .06, col, 'plain', 0, 0, .3], [x + .045, y + .1, z, .025, .2, .03, col], [x + .09, y + .18, z, .09, .04, .03, col, 'plain', 0, 0, -.45]]; }));
    return (m, t) => {
      b.walk(m, t);
      const w = ease(clamp(m.wind)), a = m.moving, busy = m.wind > 0 || m.strike > 0 ? 1 : 0, beat = t * 5.2 + m.id, jig = (1 - a) * (1 - busy);
      // jig on the spot, alternate hooves kicking
      b.legs.forEach((l, k) => { const up = max(0, sin(beat + k * PI)) * jig; l.thigh.rotation.x -= up * .7; l.shin.rotation.x += up * 1.1; l.thigh.rotation.z += l.s * up * .15; });
      const skip = abs(cos(beat)) * .06 * jig + abs(sin(m.gait * b.pace)) * .1 * a;
      b.hips.rotation.z += sin(beat) * .09 * jig; b.hips.rotation.y += sin(beat * .5) * .25 * jig;
      // both hands hold the pipes to the lips
      for (const r of b.arms) { r.up.rotation.set(swing(m, -.72 + sin(beat * 2 + r.s) * .05, -.95, -.6), 0, r.s * swing(m, .06, .42, .12)); r.fore.rotation.x = swing(m, -1.95, -1.9, -1.75); r.fore.rotation.z = -r.s * swing(m, .62, .5, .62); }
      b.chest.rotation.x += swing(m, sin(beat) * .05 * jig, -.45, .24); b.chest.rotation.z += sin(beat) * -.08 * jig;
      b.head.rotation.x += swing(m, sin(beat * 2) * .09, -.3, .14); b.head.rotation.z += sin(beat) * .2 * (1 - busy);
      b.chest.scale.set(1 + w * .18, 1 + w * .05, 1 + w * .28);
      b.squat(swing(m, 0, .3, .32));
      pipes.position.z = .16 + swing(m, 0, .02, .06); pipes.rotation.x = swing(m, sin(beat * 2) * .06, -.1, .15);
      notes.position.y = 1.25 + sin(t * 3) * .06 + w * .35; notes.rotation.y = t * (1.6 + w * 7);
      notes.scale.setScalar(m.strike > 0 ? 1 + (1 - m.strike) * .9 : .8 + w * .55); notes.visible = m.strike < .35 || m.strike > .6;
      b.ground(m, skip);
    };
  }, {
    // every so often an encore: notes fly out all round
    every: 7,
    act(m, ctx) {
      const d = data(m), turn = (d.k = (d.k ?? 0) + 1) * .39;
      for (let k = 0; k < 8; k++) ctx.bolt(m.x, m.y + .9, m.z, turn + k * TAU / 8, 3.4, k % 2 ? '#ffe86a' : '#7ae8ff', 7, .2);
      ctx.emit(m.x, m.y + 1.6, m.z, ['#ffe86a', '#7ae8ff', '#ff8ad8'], { n: 18, speed: 2, up: 2 });
      [523, 659, 784].forEach((f, k) => ctx.tone(f, f, .16, 'square', .05, k * .11));
    }
  });

  /* =================== 9. harpy: screeches, then drops on you =================== */
  mob('harpy', 'Screech Harpy', { hp: 34, speed: 3.6, reach: 5, wind: .6, rest: 1.6, dmg: 11, r: .36, xp: 13, leaper: true, colors: ['#c8485a', '#3a8ac8', '#8a5ac8'] },
    ['sleeper', 'lighthouse', 'titanwalk', 'kites', 'mirror', 'hive', 'stairs'], (R, c) => {
    const skin = '#e8b488', tip = shade(c, .55), pale = tint(c, '#fff0e0', .55), talon = '#e8a828';
    const body = R.joint(R.root, 0, 1.05, 0);
    body.add([[0, -.02, 0, .26, .3, .22, c, 'fur'], [0, -.04, .115, .18, .24, .025, pale, 'fur'], [0, .19, .01, .34, .18, .24, skin], [0, .17, .135, .3, .09, .025, c, 'fur'], [0, -.2, -.02, .24, .12, .2, tip, 'fur'], [0, .29, 0, .3, .05, .22, pale, 'fur']]);
    const head = R.joint(body, 0, .34, .03);
    head.add([[0, .12, 0, .25, .23, .23, skin], [0, .09, .14, .06, .07, .08, talon, 'bone'], [0, .06, .185, .04, .04, .04, shade(talon, .7), 'bone'],
      // a great wild mane of feathers
      [0, .25, -.04, .34, .12, .28, tip, 'fur'], [0, .11, -.13, .34, .26, .1, c, 'fur'], ...both(s => [[s * .15, .1, -.03, .07, .28, .19, c, 'fur'], bar(s * .11, .26, -.02, s * .3, .42, -.1, .09, c, 'fur'), bar(s * .15, .06, -.08, s * .27, -.08, -.14, .08, tip, 'fur')]),
      bar(0, .28, .02, 0, .52, -.06, .1, pale, 'fur'), bar(.04, .28, -.04, .08, .42, -.24, .09, c, 'fur'), bar(-.04, .26, -.08, -.1, .32, -.3, .09, c, 'fur')]);
    eye(head, -.065, .14, .118, .075, .055, '#ffe83a'); eye(head, .065, .14, .118, .075, .055, '#ffe83a');
    const beak = R.joint(head, 0, .045, .09);
    beak.add([[0, -.015, .045, .1, .035, .07, '#7a2030'], [0, -.045, .05, .11, .035, .08, skin]]);
    const wings = [-1, 1].map(s => {
      const up = R.joint(body, s * .17, .2, -.04), end = R.joint(up, s * .42, 0, 0);
      up.add([[s * .2, .02, .03, .44, .07, .1, skin], [s * .21, -.01, -.07, .44, .045, .18, c, 'fur'], ...[0, 1, 2].map(k => [s * (.08 + k * .14), -.03, -.2 - k * .025, .12, .025, .2 + k * .04, k % 2 ? tip : pale, 'fur', 0, s * -.1 * k])]);
      end.add([[s * .17, .02, .03, .38, .055, .08, c, 'fur'], bar(s * .36, .03, .04, s * .44, .05, .12, .03, talon, 'bone'),
        ...[0, 1, 2, 3, 4].map(k => bar(s * (.04 + k * .085), -.005 - k * .002, -.02, s * (.08 + k * .17), -.02, -.48 + k * .06, .1 - k * .006, k % 2 ? c : tip, 'fur', .02)), bar(s * .34, .01, .02, s * .72, .01, -.06, .08, c, 'fur', .03)]);
      return { s, up, end };
    });
    const legs = [-1, 1].map(s => {
      const l = R.joint(body, s * .1, -.22, .02);
      l.add([bar(0, .03, 0, 0, -.14, .04, .12, c, 'fur'), bar(0, -.14, .04, 0, -.36, .01, .05, talon, 'scale'), ...[-.06, 0, .06].map(x => bar(0, -.35, .01, x, -.41, .12, .035, talon, 'scale')), bar(0, -.35, .01, 0, -.39, -.08, .035, talon, 'scale'), ...[-.06, 0, .06].map(x => [x, -.425, .135, .025, .045, .03, DARK])]);
      return l;
    });
    const tail = R.joint(body, 0, -.2, -.1);
    tail.add([-2, -1, 0, 1, 2].map(k => bar(k * .02, 0, 0, k * .13, -.14 + abs(k) * .02, -.34 + abs(k) * .04, .085, k % 2 ? c : tip, 'fur', .025)));
    let was = 0, landed = -9;
    return (m, t) => {
      if (was > 0 && !(m.leap > 0)) landed = t; was = m.leap;
      const w = ease(clamp(m.wind)), dive = m.leap > 0 ? 1 : 0, land = clamp(1 - (t - landed) / .35), beat = t * (8 + m.moving * 2 + w * 9) + m.id, f = sin(beat), f2 = sin(beat - 1.1);
      for (const q of wings) {
        const idle = f * .52 + .22, lag = f2 * .46 - .06;
        q.up.rotation.set(0, q.s * mix(mix(0, -.18, w), .85, dive), q.s * (dive ? .45 : mix(swing(m, idle, 1.15 + f * .12, -.75), -.95, land)));
        q.end.rotation.set(0, q.s * (dive ? .45 : 0), q.s * (dive ? .1 : mix(swing(m, lag, .45 + f2 * .2, -.4), .75, land)));
      }
      body.position.set(0, dive ? .95 : 1.02 - f * .075 + swing(m, 0, .32, -.2) - land * .32 + sin(t * 1.7 + m.id) * .04, swing(m, 0, -.18, .2));
      body.rotation.set(dive ? .85 : swing(m, .12 + m.moving * .26, -.38, .45) + land * .25, 0, sin(t * 1.3 + m.id) * .06);
      head.rotation.set(dive ? -.65 : -body.rotation.x * .7 + swing(m, sin(t * 1.9 + m.id) * .08, -.35, .25), sin(t * .9 + m.id) * .35 * (1 - w), sin(t * 2.3) * .06 + swing(m, 0, sin(t * 38) * .08, 0));
      beak.rotation.x = .08 + w * .75 + (dive ? .55 : 0) + max(0, sin(t * .8 + m.id) - .93) * 8;
      legs.forEach((l, k) => { l.rotation.x = dive ? -1.25 : swing(m, f * .12 + .1 + (k ? .08 : -.08), -.9, -.3) + land * .2; l.rotation.z = (k ? 1 : -1) * w * .28; });
      tail.rotation.x = dive ? -.6 : -.1 + f2 * .16 + w * .5;
    };
  }, {
    every: 6,
    act(m, ctx, p) {
      const a = aim(m, p);
      for (const k of [-.3, 0, .3]) ctx.bolt(m.x, m.y + 1, m.z, a + k, 6, '#ffd8e0', 7, .16);
      ctx.emit(m.x, m.y + 1.3, m.z, ['#ffffff', '#ff9ab0'], { n: 10, speed: 2.5, up: 1 }); ctx.tone(1300, 700, .22, 'sawtooth', .05);
    }
  });

  /* =================== 10. werewolf: howls, then pounces =================== */
  mob('werewolf', 'Moonlit Werewolf', { hp: 75, speed: 3.3, reach: 5, wind: .65, rest: 1.6, dmg: 16, r: .42, xp: 19, leaper: true, colors: ['#b03a3a', '#3a68a8', '#6a8a3a'] },
    ['moon', 'eyes', 'carnival'], (R, c) => {
    const fur = '#aea6d6', deep = '#645a8e', pale = '#f4eeff';
    const b = frame(R, { foot: [.465, -.085, .21], hip: .72, t: .26, kz: .14, gap: .19, waist: .06, neck: .52, nz: .26, sh: .46, shy: .44, upper: .38, stride: .66, knee: .95, lean: .42, hang: .22 });
    b.hips.add([[0, 0, 0, .34, .2, .28, c, 'cloth'], [0, .08, 0, .38, .07, .32, LEATHER, 'cloth'], [0, .08, .17, .08, .07, .02, IRON, 'metal'], [-.1, -.13, .14, .1, .14, .03, shade(c, .75), 'cloth'], [.12, -.1, -.14, .11, .1, .03, shade(c, .75), 'cloth']]);
    for (const l of b.legs) {
      l.thigh.add([bar(0, .02, -.02, 0, -.26, .14, .19, fur, 'fur'), bar(0, .03, -.02, 0, -.14, .07, .215, c, 'cloth')]);
      l.shin.add([bar(0, 0, 0, 0, -.24, -.15, .12, fur, 'fur'), bar(0, -.23, -.15, 0, -.42, -.04, .1, deep, 'fur'), [0, -.425, .05, .2, .08, .27, fur, 'fur'], ...[-.065, 0, .065].map(x => [x, -.44, .2, .035, .04, .06, CREAM, 'bone'])]);
    }
    b.chest.add([[0, .12, 0, .34, .28, .3, fur, 'fur'], [0, .1, .155, .22, .22, .025, pale, 'fur'], ...lump(0, .4, 0, .74, .42, .5, fur, 'fur'), [0, .37, .255, .4, .24, .03, pale, 'fur'], [0, .26, .265, .2, .16, .04, pale, 'fur'],
      ...lump(0, .58, -.14, .62, .26, .34, deep, 'fur'), ...[0, 1, 2, 3].map(k => bar(0, .66 - k * .12, -.24, 0, .76 - k * .13, -.42, .13 - k * .012, k % 2 ? fur : deep, 'fur')),
      // the last of a good shirt
      ...both(s => [[s * .27, .34, .262, .16, .36, .02, c, 'cloth', 0, 0, s * .12], [s * .27, .12, .25, .06, .14, .02, c, 'cloth', 0, 0, s * .2]])]);
    b.head.add([[0, .1, 0, .34, .3, .3, fur, 'fur'], [0, .06, .22, .19, .13, .24, pale, 'fur'], [0, .13, .2, .14, .06, .24, deep, 'fur'], [0, .12, .355, .1, .08, .055, DARK], [0, .22, .15, .38, .075, .075, deep, 'fur'],
      ...both(s => [[s * .065, -.005, .31, .035, .085, .035, CREAM, 'bone'], bar(s * .1, .22, -.03, s * .2, .48, -.08, .12, fur, 'fur'), bar(s * .11, .24, -.005, s * .17, .41, -.03, .05, '#c86a80'), bar(s * .15, .09, .02, s * .29, -.01, -.02, .11, pale, 'fur'), bar(s * .15, .15, -.02, s * .26, .14, -.08, .08, fur, 'fur')])]);
    eye(b.head, -.095, .165, .192, .085, .05, '#ffe02a'); eye(b.head, .095, .165, .192, .085, .05, '#ffe02a');
    const jaw = R.joint(b.head, 0, .01, .08);
    jaw.add([[0, -.045, .14, .17, .065, .26, fur, 'fur'], [0, -.008, .13, .11, .02, .22, '#c04a62'], ...both(s => [[s * .06, .01, .245, .03, .075, .03, CREAM, 'bone']])]);
    for (const r of b.arms) {
      r.up.add([...lump(0, -.04, 0, .26, .24, .28, fur, 'fur'), [0, -.25, 0, .16, .3, .18, fur, 'fur']]);
      r.fore.add([[0, -.13, 0, .18, .26, .2, fur, 'fur'], [0, -.22, -.04, .22, .16, .2, deep, 'fur'], [0, -.36, .02, .2, .15, .2, deep, 'fur'], ...[-.065, 0, .065].map(x => bar(x, -.41, .09, x, -.54, .15, .03, CREAM, 'bone')), bar(-r.s * .1, -.34, .06, -r.s * .15, -.43, .12, .03, CREAM, 'bone')]);
    }
    const tail = R.joint(b.hips, 0, .02, -.14);
    tail.add([bar(0, 0, 0, 0, -.06, -.2, .12, deep, 'fur'), bar(0, -.06, -.2, 0, -.02, -.46, .2, fur, 'fur'), bar(0, -.02, -.44, 0, .06, -.6, .12, pale, 'fur')]);
    let was = 0, landed = -9;
    return (m, t) => {
      if (was > 0 && !(m.leap > 0)) landed = t; was = m.leap;
      b.walk(m, t);
      const w = ease(clamp(m.wind)), pounce = m.leap > 0 ? 1 : 0, land = clamp(1 - (t - landed) / .4), pant = sin(t * 4.6 + m.id);
      b.chest.scale.setScalar(1 + pant * .025 + w * .07);
      for (const r of b.arms) {
        r.up.rotation.x = r.up.rotation.x * .9 - .12; r.fore.rotation.x = r.fore.rotation.x - .15 + sin(t * 3 + r.s) * .08;
        r.up.rotation.z = r.s * (.24 + pant * .025);
        // arms flung wide, back bowed, nose to the moon
        r.up.rotation.x = mix(r.up.rotation.x, .45, w); r.up.rotation.z = mix(r.up.rotation.z, r.s * 1.35, w); r.fore.rotation.x = mix(r.fore.rotation.x, -.7, w);
      }
      b.chest.rotation.x = mix(b.chest.rotation.x, -.18, w); b.head.rotation.x = mix(b.head.rotation.x, -.95, w); b.head.rotation.y *= 1 - w; b.head.rotation.z = w * sin(t * 26) * .05;
      for (const l of b.legs) { l.thigh.rotation.x -= w * .35; l.shin.rotation.x += w * .65; l.thigh.rotation.z = l.s * w * .14; }
      if (pounce) {
        const u = clamp(1 - m.leap / .45);
        b.chest.rotation.set(1.05, 0, 0); b.head.rotation.set(-.85, 0, 0); b.hips.position.y = .82 + sin(u * PI) * .35;
        for (const r of b.arms) { r.up.rotation.set(mix(-2.9, -1.5, u), 0, r.s * (.5 - u * .3)); r.fore.rotation.x = mix(-.6, -.2, u); }
        b.legs.forEach((l, k) => { l.thigh.rotation.x = .75 + k * .25 - u * 1.2; l.shin.rotation.x = .2 + u * .8; });
      } else if (land > 0) {
        b.chest.rotation.x += land * .5; b.head.rotation.x -= land * .45;
        for (const r of b.arms) { r.up.rotation.x = mix(r.up.rotation.x, -.55, land); r.up.rotation.z = mix(r.up.rotation.z, -r.s * .3, land); r.fore.rotation.x = mix(r.fore.rotation.x, -.1, land); }
        for (const l of b.legs) { l.thigh.rotation.x -= land * .65; l.shin.rotation.x += land * 1.15; }
      }
      jaw.rotation.x = .12 + abs(pant) * .08 * (1 - w) + w * (.55 + sin(t * 22) * .08) + pounce * .7 + land * .3;
      tail.rotation.set(-m.moving * .6 - w * .5 - pounce * .9, sin(t * 2.4 + m.id) * .4, 0);
      if (!pounce) b.ground(m);
    };
  }, {
    // one howl when badly hurt, and it gets its second wind
    every: 1.5,
    act(m, ctx) {
      const d = data(m);
      if (d.howled || !(m.hp < m.max * .5)) return;
      d.howled = true; ctx.heal(m, m.max * .25);
      ctx.emit(m.x, m.y + 1.9, m.z, ['#dfe6ff', '#ffe86a'], { n: 26, speed: 3, up: 3 }); ctx.tone(300, 720, .5, 'sawtooth', .09); ctx.tone(720, 420, .7, 'sawtooth', .07, .5);
    }
  });

  /* =================== 11. ogre shaman: belly, mask and bad luck =================== */
  mob('ogre', 'Ogre Shaman', { hp: 100, speed: 1.5, reach: 9, wind: 1, rest: 2.4, dmg: 14, r: .6, xp: 30, ranged: '#8aff4a', colors: ['#d8423a', '#2a9ab8', '#c8a02a'] },
    ['wedding', 'mammoth', 'seed', 'volcano', 'dungeon'], (R, c) => {
    const skin = '#b0805a', deep = shade(skin, .72), pale = tint(skin, '#ffe0c0', .3), hex = '#8aff4a';
    const b = frame(R, { foot: [.28, -.13, .28], hip: .5, t: .22, gap: .26, waist: .05, neck: .72, nz: .1, sh: .52, shy: .54, upper: .34, stride: .62, splay: .1, swing: .45, hang: .26 });
    b.hips.add([[0, 0, 0, .56, .22, .42, skin], [0, .02, 0, .62, .1, .48, LEATHER, 'cloth'], [0, -.14, .25, .34, .26, .05, c, 'cloth'], [0, -.29, .25, .18, .07, .045, shade(c, .7), 'cloth'], [0, -.12, -.23, .46, .24, .05, shade(c, .7), 'cloth'], ...both(s => [[s * .22, -.07, .25, .09, .11, .08, BONE, 'bone']])]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.1, 0, .25, .26, .28, skin]]);
      l.shin.add([[0, -.09, 0, .21, .2, .23, deep], [0, -.14, 0, .25, .06, .27, BONE, 'bone'], [0, -.23, .06, .28, .1, .38, skin], ...[-.08, .02, .11].map(x => [x, -.25, .265, .07, .06, .05, CREAM, 'bone'])]);
    }
    b.chest.add([...lump(0, .19, .1, .84, .56, .74, skin), [0, .12, .46, .1, .09, .04, deep], [0, .5, 0, .84, .34, .52, skin], [0, .52, .27, .66, .22, .04, pale], [0, .68, -.1, .62, .18, .38, deep],
      // rope belt of teeth, and a necklace of little skulls
      ...[-2, -1, 0, 1, 2].map(k => [k * .15, .54 - abs(k) * -.035, .33, .09, .09, .07, BONE, 'bone', 0, 0, k * .2]), ...[-2, 0, 2].map(k => [k * .15, .55 - abs(k) * -.035, .37, .05, .025, .01, DARK]),
      [0, .02, .47, .06, .1, .02, hex], [-.22, .18, .455, .14, .04, .015, c], [.22, .18, .455, .14, .04, .015, c]]);
    b.head.add([[0, .12, -.02, .4, .32, .34, skin], [0, .02, .06, .38, .14, .28, skin], ...both(s => [bar(s * .19, .16, -.04, s * .36, .08, -.08, .12, skin), [s * .36, .0, -.08, .05, .12, .05, BONE, 'bone'], bar(s * .12, -.02, .2, s * .15, .1, .25, .06, CREAM, 'bone')]),
      // a horned skull mask
      [0, .2, .18, .36, .24, .07, BONE, 'bone'], [0, .07, .2, .17, .12, .07, BONE, 'bone'], [0, .085, .24, .045, .05, .01, DARK], [-.09, .2, .217, .11, .09, .01, DARK], [.09, .2, .217, .11, .09, .01, DARK], [0, .29, .22, .06, .12, .015, c],
      ...both(s => chain([[s * .15, .3, .14], [s * .36, .38, .1], [s * .42, .55, .14]], .1, .06, [BONE, CREAM], 'bone')),
      // and a crest of feathers
      ...[-2, -1, 0, 1, 2].map(k => bar(k * .07, .28, -.06, k * .2, .66 - abs(k) * .07, -.14, .1, k % 2 ? CREAM : c, 'fur', .035)), ...[-2, 0, 2].map(k => bar(k * .175, .6 - abs(k) * .065, -.135, k * .2, .68 - abs(k) * .07, -.14, .07, DARK, 'fur', .04))]);
    b.head.glow([[-.09, .2, .226, .05, .05, .008, hex], [.09, .2, .226, .05, .05, .008, hex]]);
    for (const r of b.arms) {
      r.up.add([...lump(0, -.03, 0, .3, .26, .32, skin), [0, -.22, 0, .21, .28, .23, skin], [0, -.16, 0, .235, .045, .255, c]]);
      r.fore.add([[0, -.11, 0, .2, .22, .22, skin], [0, -.19, 0, .24, .09, .26, BONE, 'bone'], [0, -.31, .02, .22, .18, .22, skin]]);
    }
    // the staff stands upright whatever the arm does
    const staff = R.joint(b.arms[1].fore, 0, -.31, .08);
    staff.add([[0, .1, 0, .09, 1.55, .09, '#5a3a24', 'bark'], [0, .95, 0, .24, .22, .22, BONE, 'bone'], [0, .82, .02, .16, .08, .17, BONE, 'bone'], [-.06, .97, .115, .07, .07, .012, DARK], [.06, .97, .115, .07, .07, .012, DARK],
      ...both(s => [bar(s * .1, 1.02, 0, s * .3, 1.2, 0, .06, BONE, 'bone'), bar(s * .3, 1.2, 0, s * .24, 1.36, 0, .045, CREAM, 'bone')]), bar(-.14, .84, 0, -.17, .56, .03, .015, LEATHER, 'cloth'), [-.17, .5, .03, .08, .12, .04, c, 'fur'], bar(.14, .84, 0, .16, .64, -.03, .015, LEATHER, 'cloth'), [.16, .59, -.03, .09, .09, .09, BONE, 'bone'], [0, .42, 0, .12, .1, .12, c, 'cloth'], [0, -.66, 0, .12, .08, .12, IRON, 'metal']]);
    staff.glow([[-.06, .97, .126, .035, .035, .006, hex], [.06, .97, .126, .035, .035, .006, hex], [0, 1.18, 0, .11, .16, .11, hex, 'plain', 0, .785]]);
    const hexes = R.joint(R.root, 0, 1.6, .2);
    hexes.glow([0, 1, 2, 3].flatMap(k => { const a = k * PI / 2, x = sin(a) * .8, z = cos(a) * .8; return [[x, 0, z, .14, .14, .14, hex, 'plain', .7, .7], [x * 1.06, .11, z * 1.06, .06, .08, .06, '#d8ffb0'], [x * .8, -.03, z * .8, .06, .06, .06, '#3a9a2a']]; }));
    return (m, t) => {
      b.walk(m, t);
      const w = ease(clamp(m.wind)), k = m.strike, [l, r] = b.arms, br = sin(t * 2 + m.id), p = m.gait * b.pace;
      // the belly has a mind of its own
      const wob = sin(t * 5 + m.id) * .012 * (1 - m.moving) + sin(p * 2) * .04 * m.moving + (k > 0 ? sin(k * 22) * .07 * k : 0);
      b.chest.scale.set(1 - wob * .7, 1 + wob, 1 + wob * .8);
      b.hips.rotation.z += cos(p) * .08 * m.moving;
      r.up.rotation.set(swing(m, -.28 + sin(p) * .15 * m.moving, -2.85, -1.05), 0, swing(m, .34, .18, .1));
      r.fore.rotation.x = swing(m, -1.05, -.35, -.25);
      // the butt taps the floor between steps
      const tap = max(0, sin(t * 3.2 + m.id)) * .1 * (1 - m.moving) * (m.wind > 0 || k > 0 ? 0 : 1);
      staff.position.y = -.31 + tap;
      l.up.rotation.x = swing(m, l.up.rotation.x, -2.6, -.9); l.up.rotation.z = swing(m, -.34 - br * .03, -.75, -.3); l.fore.rotation.x = swing(m, l.fore.rotation.x, -.55 + sin(t * 20) * .2, -.3);
      b.chest.rotation.x += swing(m, br * .02, -.3, .42); b.head.rotation.x += swing(m, sin(t * 1.6 + m.id) * .05, -.28, -.18); b.head.rotation.z += swing(m, 0, sin(t * 24) * .12, 0);
      for (const leg of b.legs) { leg.thigh.rotation.x += swing(m, 0, .05, -.35); leg.shin.rotation.x += swing(m, 0, -.05, .65); }
      hexes.visible = m.wind > .05 || k > .5;
      b.ground(m);
      staff.rotation.set(swing(m, .06 * sin(t * 1.3), -.35, .8) - r.up.rotation.x - r.fore.rotation.x - b.chest.rotation.x - lean(m), 0, -r.up.rotation.z + .06);
      hexes.rotation.y = t * (3 + w * 6); hexes.position.set(0, 1.35 + w * .75, .2 + (k > 0 ? (1 - k) * 2 : 0)); hexes.scale.setScalar(k > 0 ? .3 + k * .4 : 1.2 - w * .55);
    };
  }, {
    // curses: rings under your feet and on both sides
    every: 8,
    act(m, ctx, p) {
      const a = aim(m, p);
      for (const [k, side] of [-1, 0, 1].entries()) ctx.warn({ x: p.x + cos(a) * side * 2.6, z: p.z - sin(a) * side * 2.6, r: 1.1, time: 1.15 + k * .25, color: '#8aff4a', dmg: 12, knock: 6 });
      ctx.emit(m.x, m.y + 2.3, m.z, ['#8aff4a', '#d8ffb0'], { n: 24, speed: 3, up: 2 }); ctx.tone(110, 320, .6, 'sawtooth', .09);
    }
  });

  /* =================== 12. rival goblin: got to the loot first =================== */
  mob('bandit', 'Rival Goblin', { hp: 40, speed: 3.6, reach: 1.4, wind: .4, rest: .95, dmg: 10, r: .3, xp: 18, weave: true, colors: ['#c03a4a', '#c87a1a', '#6a4ac0'] },
    ['birthday', 'toybox', 'library', 'hoard', 'carnival', 'origami', 'railway', 'pinball', 'dungeon'], (R, c) => {
    const skin = '#98b848', deep = shade(skin, .7), sack = '#b08a58';
    const b = frame(R, { foot: [.25, -.04, .21], hip: .46, t: .22, gap: .12, waist: .04, neck: .4, nz: .08, sh: .24, shy: .3, upper: .21, stride: .78, crouch: .26, lean: .3, swing: .4 });
    b.hips.add([[0, 0, 0, .25, .14, .2, '#3a2c3a', 'cloth'], [0, .06, 0, .29, .06, .24, LEATHER, 'cloth'], [.14, .02, .06, .09, .11, .09, sack, 'cloth'], [0, .06, .125, .07, .055, .02, GOLD, 'metal']]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.1, 0, .11, .23, .12, '#3a2c3a', 'cloth']]);
      l.shin.add([[0, -.09, 0, .085, .19, .09, skin], [0, -.17, .01, .13, .1, .14, '#2a2030', 'cloth'], [0, -.215, .08, .14, .065, .24, '#2a2030', 'cloth'], bar(0, -.21, .18, 0, -.14, .27, .045, '#2a2030', 'cloth')]);
    }
    b.chest.add([[0, .16, 0, .3, .32, .22, '#4a3850', 'cloth'], [0, .15, .115, .1, .28, .02, skin], [-.06, .14, .128, .05, .3, .015, LEATHER, 'cloth', 0, 0, .3], [0, .32, 0, .34, .09, .27, c, 'cloth'], bar(-.1, .32, -.12, -.22, .24, -.3, .08, c, 'cloth', .03)]);
    b.head.add([[0, .17, 0, .38, .29, .31, skin], [0, .06, .1, .3, .1, .16, skin], [0, .19, .162, .4, .11, .02, '#1a1420', 'cloth'], [0, .12, .2, .075, .085, .11, deep],
      [0, .045, .184, .22, .055, .012, '#3a1420'], ...[-.075, -.025, .025, .075].map((x, k) => [x, .062, .192, .035, .032, .012, k === 2 ? GOLD : CREAM, 'bone']),
      ...both(s => [bar(s * .17, .18, -.02, s * .46, .28, -.1, .12, skin), bar(s * .4, .26, -.085, s * .55, .36, -.13, .05, deep), bar(s * .22, .19, .02, s * .38, .25, -.04, .05, '#c87a6a')]), [.43, .21, -.09, .045, .07, .03, GOLD, 'metal'],
      // hood knot
      [0, .33, -.02, .4, .09, .33, c, 'cloth'], [0, .39, -.05, .28, .07, .25, c, 'cloth'], bar(0, .38, -.16, .06, .42, -.36, .09, c, 'cloth', .04)]);
    eye(b.head, -.09, .19, .178, .08, .05, '#ffe83a'); eye(b.head, .09, .19, .178, .08, .05, '#ffe83a');
    for (const r of b.arms) {
      r.up.add([[0, -.09, 0, .11, .22, .12, '#4a3850', 'cloth']]);
      r.fore.add([[0, -.09, 0, .09, .19, .1, skin], [0, -.13, 0, .11, .08, .12, LEATHER, 'cloth'], [0, -.21, .01, .11, .11, .12, skin],
        // a dagger in each fist
        [0, -.22, .08, .05, .05, .07, LEATHER, 'cloth'], [0, -.22, .125, .17, .04, .035, GOLD, 'metal'], [0, -.22, .27, .035, .09, .27, STEEL, 'metal'], [0, -.205, .43, .03, .05, .08, STEEL, 'metal']]);
    }
    // the sack is the point of him
    const loot = R.joint(b.chest, 0, .26, -.28);
    loot.add([...lump(0, .02, -.06, .58, .5, .42, sack, 'cloth'), [0, .29, 0, .24, .11, .2, shade(sack, .8), 'cloth'], [0, .31, 0, .27, .045, .23, LEATHER, 'cloth'], [-.12, -.06, -.265, .14, .13, .02, '#8a6a9a', 'cloth'], [.1, .12, -.27, .1, .1, .02, shade(sack, .75), 'cloth'],
      bar(.06, .3, 0, .2, .56, -.06, .05, GOLD, 'metal'), [.22, .6, -.07, .11, .07, .11, GOLD, 'metal'], [-.07, .36, .02, .12, .12, .035, GOLD, 'metal', 0, .4, .5], [-.16, .34, -.08, .09, .09, .03, '#ffd86a', 'metal', 0, -.6, .2], [0, .4, -.1, .09, .09, .09, '#4ae0ff', 'plain', .6, .6]]);
    loot.glow([[.02, .42, -.08, .03, .03, .03, WHITE]]);
    const coin = R.joint(R.root, 0, 1, .34);
    coin.glow([[0, 0, 0, .11, .11, .025, '#ffd23d'], [0, 0, .016, .05, .07, .008, '#fff2a0']]);
    return (m, t) => {
      b.walk(m, t);
      const busy = m.wind > 0 || m.strike > 0 ? 1 : 0, p = m.gait * b.pace, [l, r] = b.arms;
      // shifty: looks over one shoulder, then the other
      const shifty = (1 - m.moving) * (1 - busy), flip = shifty * clamp(sin(t * .8 + m.id) * 3);
      b.head.rotation.y = mix(b.head.rotation.y, sin(t * 2.6 + m.id) > 0 ? .75 : -.75, shifty * clamp(sin(t * 1.3 + m.id * 3) * 2 - .8));
      for (const a of b.arms) {
        a.up.rotation.set(swing(m, a.up.rotation.x * .6 - .2, a.s > 0 ? .75 : -2.3, -1.45), 0, a.s * swing(m, .2, .75, -.28));
        a.fore.rotation.x = swing(m, -1.05, -1.3, -.1);
      }
      r.up.rotation.x = mix(r.up.rotation.x, -.9 - max(0, sin(t * 6.4 + m.id)) * .12, flip); r.fore.rotation.x = mix(r.fore.rotation.x, -.8, flip);
      coin.visible = flip > .7; const toss = (t * 1.02 + m.id * .16) % 1;
      coin.position.set(r.s * .3, .82 + sin(toss * PI) * .55, .42); coin.rotation.y = t * 14;
      b.chest.rotation.x += swing(m, 0, -.32, .48); b.chest.rotation.y += swing(m, 0, -.5, .25); b.head.rotation.x += swing(m, 0, .15, -.3);
      b.squat(swing(m, 0, .3, .28));
      b.legs[0].thigh.rotation.x += swing(m, 0, -.25, -.65); b.legs[0].shin.rotation.x += swing(m, 0, .35, .5); b.legs[1].thigh.rotation.x += swing(m, 0, .2, .6); b.legs[1].shin.rotation.x += swing(m, 0, .35, -.3);
      loot.position.y = .26 + abs(cos(p)) * .06 * m.moving; loot.rotation.set(-b.chest.rotation.x * .35 + sin(p * 2 - 1) * .12 * m.moving, 0, sin(p - .8) * .15 * m.moving + swing(m, 0, .2, -.2));
      loot.scale.set(1, 1 - abs(sin(p * 2)) * .06 * m.moving, 1);
      b.ground(m, abs(sin(p)) * .06 * m.moving);
    };
  }, {
    // beat him and it all spills out
    death(m, ctx) {
      ctx.emit(m.x, m.y + .9, m.z, ['#ffd23d', '#fff2a0', '#ffb02e', '#4ae0ff'], { n: 44, speed: 5, up: 6 });
      [880, 1175, 1568].forEach((f, k) => ctx.tone(f, f, .1, 'square', .06, k * .08));
    }
  });

  /* =================== 13. hobgoblin: a door with a spear behind it =================== */
  mob('hobgoblin', 'Hobgoblin Pikeman', { hp: 80, speed: 2, reach: 2.2, wind: .7, rest: 1.4, dmg: 15, r: .45, xp: 20, guard: true, colors: ['#b8283a', '#2a62c8', '#2e8a4a'] },
    ['clock', 'chess', 'blades', 'charge', 'shrine', 'dungeon'], (R, c) => {
    const skin = '#d8703c', deep = shade(skin, .7), armor = '#4e5266', trim = GOLD;
    const b = frame(R, { foot: [.36, -.11, .23], hip: .68, t: .32, gap: .17, waist: .05, neck: .54, nz: .04, sh: .39, shy: .42, upper: .28, stride: .55, knee: 1.4 });
    b.hips.add([[0, 0, 0, .38, .2, .28, armor, 'metal'], [0, .08, 0, .42, .07, .32, LEATHER, 'cloth'], ...[-1, 0, 1].map(k => [k * .135, -.11, .155, .125, .22, .04, k ? armor : c, k ? 'metal' : 'cloth']), [0, -.11, -.16, .36, .22, .04, armor, 'metal']]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.14, 0, .17, .32, .19, '#3a2a34', 'cloth'], [0, -.14, .085, .19, .2, .04, armor, 'metal']]);
      l.shin.add([[0, -.15, 0, .18, .3, .2, armor, 'metal'], [0, .0, .1, .16, .11, .07, trim, 'metal'], [0, -.31, .06, .21, .1, .34, '#2a2630', 'metal']]);
    }
    b.chest.add([[0, .11, 0, .36, .24, .26, armor, 'metal'], [0, .35, .01, .58, .28, .38, armor, 'metal'], [0, .35, .205, .42, .22, .03, shade(armor, 1.35), 'metal'], [0, .35, .228, .1, .1, .02, trim, 'metal', 0, 0, .785], [0, .5, 0, .46, .07, .34, shade(armor, .8), 'metal'],
      ...both(s => [[s * .39, .47, 0, .24, .15, .32, armor, 'metal', 0, 0, s * -.28], [s * .42, .55, 0, .2, .05, .34, trim, 'metal', 0, 0, s * -.28], bar(s * .46, .54, 0, s * .6, .7, 0, .06, STEEL, 'metal')])]);
    b.head.add([[0, .12, 0, .28, .24, .26, skin], [0, .06, .12, .22, .1, .08, skin], [0, .1, .17, .09, .08, .07, deep], ...both(s => [[s * .06, .045, .17, .03, .07, .03, CREAM, 'bone'], bar(s * .14, .12, -.02, s * .34, .2, -.1, .09, skin)]),
      // a tall crested helm
      [0, .24, -.01, .33, .1, .31, armor, 'metal'], [0, .32, -.02, .25, .09, .24, armor, 'metal'], [0, .225, .15, .34, .05, .05, trim, 'metal'], [0, .15, .16, .045, .14, .025, armor, 'metal'], ...both(s => [[s * .155, .1, -.02, .045, .24, .22, armor, 'metal']]),
      ...[0, 1, 2, 3].map(k => [0, .43 - (k === 3 ? .07 : 0) + (k === 1 ? .03 : 0), .08 - k * .11, .07, .17 - (k === 0 ? .04 : 0), .11, c, 'fur', -k * .25])]);
    eye(b.head, -.07, .15, .136, .065, .045, '#ffe83a'); eye(b.head, .07, .15, .136, .065, .045, '#ffe83a');
    for (const r of b.arms) {
      r.up.add([[0, -.13, 0, .15, .3, .17, '#3a2a34', 'cloth']]);
      r.fore.add([[0, -.11, 0, .17, .22, .19, armor, 'metal'], [0, -.2, 0, .19, .05, .21, trim, 'metal'], [0, -.29, .01, .14, .13, .15, skin]]);
    }
    const shield = R.joint(b.chest, -.2, .12, .46);
    shield.add([[0, 0, 0, .58, .92, .07, shade(c, .85), 'wood'], [0, 0, .042, .46, .8, .02, c, 'wood'], [0, .47, 0, .64, .07, .1, armor, 'metal'], [0, -.47, 0, .64, .07, .1, armor, 'metal'], [-.305, 0, 0, .06, .92, .09, armor, 'metal'], [.305, 0, 0, .06, .92, .09, armor, 'metal'], [0, -.54, 0, .14, .1, .08, armor, 'metal'],
      [0, .03, .068, .25, .25, .04, trim, 'metal', 0, 0, .785], [0, .03, .1, .11, .11, .05, armor, 'metal'], [0, .28, .058, .06, .17, .016, trim, 'metal'], [0, -.24, .058, .06, .2, .016, trim, 'metal'], ...[-.23, .23].flatMap(x => [-.38, .38].map(y => [x, y, .062, .05, .05, .03, STEEL, 'metal']))]);
    const pike = R.joint(b.chest, .46, .12, .12);
    pike.add([[0, 0, .08, .055, .055, 1.75, WOOD, 'wood'], [0, 0, -.82, .08, .08, .1, IRON, 'metal'], [0, 0, .97, .09, .09, .08, trim, 'metal'], [0, 0, 1.08, .035, .17, .14, STEEL, 'metal'], [0, 0, 1.19, .03, .1, .12, STEEL, 'metal'], [0, 0, 1.28, .025, .04, .08, STEEL, 'metal'], [0, -.11, .9, .015, .16, .16, c, 'cloth'], [0, -.21, .86, .013, .08, .08, c, 'cloth']]);
    return (m, t) => {
      b.walk(m, t);
      const w = ease(clamp(m.wind)), k = m.strike, [l, r] = b.arms, br = sin(t * 2.3 + m.id), p = m.gait * b.pace;
      // the march: knees high, shield steady
      b.legs.forEach((leg, n) => { const q = p + n * PI; leg.thigh.rotation.x -= max(0, -cos(q)) * .38 * m.moving; });
      l.up.rotation.set(swing(m, -.75, -.15, .3), 0, swing(m, .12, -.6, -.75)); l.fore.rotation.x = swing(m, -.95, -.9, -.6);
      shield.position.set(swing(m, -.17, -.6, -.66), .12 + br * .012 + abs(cos(p)) * .03 * m.moving, swing(m, .46, .2, .14));
      shield.rotation.set(-b.chest.rotation.x, swing(m, .06 + sin(t * .9 + m.id) * .07, -.95, -.8) - b.chest.rotation.y, 0);
      // pike held tall, then dropped level and driven home
      const level = swing(m, 0, 1, 1);
      pike.position.set(swing(m, .46, .42, .24), swing(m, .14 + abs(cos(p)) * .05 * m.moving, .24, .22), swing(m, .14, -.45, .72));
      pike.rotation.set(mix(-1.5 + sin(t * 1.4 + m.id) * .03, -b.chest.rotation.x - swing(m, 0, -.08, .2) - dip(m) * .35, level), 0, mix(.05, 0, level));
      r.up.rotation.set(swing(m, -.3, .85, -1.45), 0, swing(m, .14, .3, -.1)); r.fore.rotation.x = swing(m, -1.25, -1.9, -.15);
      b.chest.rotation.y += swing(m, 0, .6, -.5); b.chest.rotation.x += swing(m, 0, -.08, .2); b.head.rotation.y += swing(m, 0, -.55, .45); b.head.rotation.x += swing(m, 0, .05, -.25);
      b.squat(swing(m, 0, .22, .3)); b.hips.position.z = swing(m, 0, -.08, .18);
      b.legs[0].thigh.rotation.x += swing(m, 0, -.4, -.75); b.legs[0].shin.rotation.x += swing(m, 0, .45, .6); b.legs[1].thigh.rotation.x += swing(m, 0, .3, .6); b.legs[1].shin.rotation.x += swing(m, 0, .25, -.1);
      b.ground(m);
    };
  });

  /* =================== 14. bog croaker: hops, puffs up, lands on you =================== */
  mob('croaker', 'Bog Croaker', { hp: 40, speed: 2.6, reach: 4.6, wind: .65, rest: 1.7, dmg: 12, r: .42, xp: 12, leaper: true, colors: ['#48b04a', '#2a9aa8', '#c8782c'] },
    ['leviathan', 'cathedral', 'rave', 'lighthouse', 'jelly', 'mirror'], (R, c) => {
    const deep = shade(c, .65), belly = '#f4e4a8', spot = shade(c, .48), web = '#e8a040';
    const body = R.joint(R.root, 0, .52, 0);
    body.add([...lump(0, 0, -.04, .66, .48, .6, c), [0, -.05, .25, .46, .34, .05, belly], [0, -.2, .08, .48, .08, .4, belly], [0, .25, -.14, .36, .1, .34, deep],
      [-.14, .3, -.16, .12, .025, .12, spot], [.16, .265, -.22, .09, .025, .09, spot], [.335, .08, -.12, .012, .11, .13, spot], [-.335, .0, -.02, .012, .1, .1, spot],
      // a net vest and a shell charm
      ...both(s => [[s * .2, .03, .29, .05, .42, .03, LEATHER, 'cloth', 0, 0, s * .45]]), [0, -.08, .31, .12, .1, .04, '#f0c8d0', 'bone', 0, 0, .785]]);
    const head = R.joint(body, 0, .2, .12);
    head.add([[0, .1, .08, .62, .2, .42, c], [0, .02, .14, .58, .06, .36, deep], [0, .205, .02, .38, .06, .28, c], [-.07, .14, .295, .035, .03, .02, spot], [.07, .14, .295, .035, .03, .02, spot],
      // eyes like two lamps on top
      ...both(s => [...lump(s * .2, .27, .06, .25, .25, .22, c), [s * .2, .41, .045, .18, .035, .14, deep]]),
      bar(0, .2, -.08, 0, .42, -.2, .05, '#e85a3a'), bar(0, .2, -.14, 0, .34, -.3, .04, '#e85a3a'), [0, .27, -.18, .02, .1, .14, '#ffb02e', 'cloth', .5]]);
    const lids = [-1, 1].map(s => { const e = R.joint(head, s * .2, .27, .175); eye(e, 0, 0, 0, .17, .17, '#ffd83a', null); e.add([[0, 0, .016, .13, .055, .012, DARK]]); return e; });
    const jaw = R.joint(head, 0, 0, -.06);
    jaw.add([[0, -.045, .22, .58, .07, .38, c], [0, -.075, .2, .48, .04, .32, belly], [0, -.004, .24, .5, .02, .3, '#b8384a'], [0, -.012, .41, .56, .03, .015, deep]]);
    const sac = R.joint(body, 0, -.02, .34);
    sac.add([...lump(0, 0, 0, .34, .24, .18, belly), [0, .04, .095, .16, .025, .012, '#e8b878'], [0, -.04, .095, .12, .025, .012, '#e8b878']]);
    const legs = [-1, 1].map(s => {
      const thigh = R.joint(body, s * .29, -.14, -.18), shin = R.joint(thigh, s * .12, .06, .24);
      thigh.add([bar(0, 0, 0, s * .12, .06, .24, .17, c)]);
      shin.add([bar(0, 0, 0, s * .03, -.4, -.24, .1, deep), [s * .03, -.415, -.12, .16, .05, .3, c], ...[-.1, 0, .1].map(x => bar(s * .03, -.42, -.02, s * .03 + x, -.425, .14, .04, web)), [s * .03, -.43, .04, .2, .02, .13, shade(web, .8)]]);
      return { s, thigh, shin };
    });
    const arms = [-1, 1].map(s => {
      const arm = R.joint(body, s * .31, .02, .14);
      arm.add([bar(0, 0, 0, s * .1, -.19, .08, .1, c), bar(s * .1, -.19, .08, s * .08, -.33, .2, .08, deep), [s * .08, -.335, .23, .13, .07, .11, web]]);
      return arm;
    });
    const trident = R.joint(arms[1], .08, -.33, .22);
    trident.add([[0, .32, 0, .045, .98, .045, WOOD, 'wood'], [0, .8, 0, .28, .05, .06, '#7ac8c0', 'metal'], ...[-.12, 0, .12].map(x => [x, .92 + (x ? 0 : .04), 0, .04, .22 + (x ? 0 : .07), .04, '#a8e0d8', 'metal']), ...[-.12, 0, .12].map(x => [x, 1.05 + (x ? 0 : .075), 0, .065, .065, .03, '#e8fff8', 'metal', 0, 0, .785]), [0, -.17, 0, .07, .07, .07, IRON, 'metal'], [0, .64, 0, .075, .09, .075, '#e85a3a', 'cloth']]);
    let was = 0, landed = -9;
    return (m, t) => {
      if (was > 0 && !(m.leap > 0)) landed = t; was = m.leap;
      const w = ease(clamp(m.wind)), air = m.leap > 0, land = clamp(1 - (t - landed) / .35), br = sin(t * 2.4 + m.id);
      // hop: push off, fly, squash
      const p = (m.gait * 1.9) % TAU, hop = air ? 0 : max(0, sin(p)) * m.moving, sit = air ? 0 : max(0, -sin(p)) * m.moving;
      const stretch = air ? 1 : hop;
      body.position.set(0, .52 + hop * .42 - sit * .02 - w * .05 - land * .06 + br * .008 + (air ? .12 : 0), swing(m, 0, -.08, .1));
      body.rotation.x = air ? -.25 + (1 - m.leap / .45) * .65 : -cos(p) * .3 * m.moving * clamp(hop * 3) + w * .06 + land * .12;
      body.scale.set(1 + land * .14, 1 - land * .2 - sit * .08 + w * .02, 1 + land * .06);
      for (const l of legs) { l.thigh.rotation.set(stretch * .95 - w * .12 - land * .2, 0, l.s * (w * .12 + land * .2)); l.shin.rotation.x = stretch * .65 + w * .12 + land * .2; }
      arms.forEach((a, k) => { a.rotation.set(air ? -1.3 : -hop * .9 + w * .15 - land * .2, 0, (k ? 1 : -1) * (land * .5 + w * .2)); });
      arms[1].rotation.x = swing(m, arms[1].rotation.x, -2.3, -.9);
      trident.rotation.set(air ? 2.85 : mix(-arms[1].rotation.x * .9 + br * .04, 2.3, swing(m, 0, .5, 0)), 0, -.05);
      head.rotation.set(-body.rotation.x * .5 + br * .03 - w * .22 + land * .2, sin(t * .7 + m.id) * .2 * (1 - m.moving) * (1 - w), 0);
      const croak = clamp((sin(t * 1.4 + m.id * 2.3) - .7) * 4) * (1 - m.moving) * (m.wind > 0 ? 0 : 1);
      sac.scale.setScalar(.72 + br * .04 + croak * (.45 + sin(t * 26) * .12) + w * (.95 + sin(t * 30) * .05));
      sac.position.set(0, -.02 + w * .02, .3 + (sac.scale.x - .7) * .09);
      jaw.rotation.x = .02 + croak * .12 + (air ? .65 : 0) + (m.strike > .5 ? .5 : 0) + w * .06;
      lids.forEach((e, k) => e.scale.y = m.stun > 0 ? .3 : (t * .7 + m.id * .41 + k * .06) % 2.4 < .13 ? .12 : 1 + w * .2);
    };
  });

  /* =================== 15. ratkin: there is never just one =================== */
  mob('ratkin', 'Ratkin Scrounger', { hp: 24, speed: 3.8, reach: 1.3, wind: .38, rest: .85, dmg: 7, r: .28, xp: 7, weave: true, colors: ['#7a5a9a', '#9a4a2a', '#3a7a6a'] },
    ['leviathan', 'toybox', 'library', 'kitchen', 'railway', 'dungeon'], (R, c) => {
    const fur = '#e0c4bc', deep = '#94707c', pink = '#ff8a9c', pale = '#fff0e8', cloak = tint(c, '#ffe8b0', .35);
    const b = frame(R, { foot: [.27, -.07, .15], size: 1.18, hip: .42, t: .15, kz: .09, gap: .12, waist: .03, neck: .28, nz: .22, sh: .2, shy: .26, upper: .17, stride: .8, knee: .9, lean: .55, swing: .7 });
    b.hips.add([...lump(0, .01, -.04, .3, .24, .3, fur, 'fur'), [0, .07, -.02, .3, .05, .28, LEATHER, 'cloth'], [-.14, .02, .08, .09, .11, .08, '#e8c860', 'sand']]);
    for (const l of b.legs) {
      l.thigh.add([bar(0, .02, 0, 0, -.15, .09, .13, fur, 'fur')]);
      l.shin.add([bar(0, 0, 0, 0, -.13, -.11, .07, deep, 'fur'), bar(0, -.13, -.11, 0, -.24, -.04, .055, pink), [0, -.245, .03, .12, .05, .2, pink], ...[-.04, .04].map(x => [x, -.25, .14, .025, .025, .05, CREAM, 'bone'])]);
    }
    b.chest.add([[0, .14, 0, .29, .3, .25, fur, 'fur'], [0, .12, .13, .17, .22, .02, pale, 'fur'], ...lump(0, .22, -.08, .34, .24, .24, deep, 'fur'),
      // a patched cloak, in a loud stolen colour
      [0, .24, -.16, .36, .28, .06, cloak, 'cloth', .12], [-.08, .06, -.19, .16, .14, .035, c, 'cloth', .2], [.11, .09, -.2, .12, .1, .03, '#ffd860', 'cloth', .2], [0, .31, .02, .34, .07, .3, cloak, 'cloth']]);
    b.head.add([[0, .09, 0, .25, .21, .23, fur, 'fur'], [0, .06, .16, .15, .12, .17, fur, 'fur'], [0, .04, .27, .09, .08, .11, pale, 'fur'], [0, .075, .335, .065, .055, .04, pink], [-.022, -.015, .29, .035, .08, .02, '#ffe08a', 'bone'], [.022, -.015, .29, .035, .08, .02, '#ffe08a', 'bone'],
      ...both(s => [...lump(s * .19, .26, -.05, .23, .23, .06, deep, 'fur'), [s * .19, .26, -.012, .14, .14, .015, pink], bar(s * .05, .06, .26, s * .27, .1, .22, .011, '#f4ecf0'), bar(s * .05, .035, .26, s * .26, .0, .21, .011, '#f4ecf0')]),
      // a thimble for a helmet
      [0, .22, .01, .17, .08, .17, '#c8ccd8', 'metal'], [0, .28, .01, .13, .06, .13, '#c8ccd8', 'metal'], [0, .19, .01, .2, .03, .2, IRON, 'metal']]);
    eye(b.head, -.085, .12, .12, .075, .065, '#ff3a4a'); eye(b.head, .085, .12, .12, .075, .065, '#ff3a4a');
    for (const r of b.arms) {
      r.up.add([[0, -.08, 0, .09, .19, .1, fur, 'fur']]);
      r.fore.add([[0, -.07, 0, .075, .15, .08, fur, 'fur'], [0, -.17, .01, .09, .09, .1, pink]]);
    }
    // a dinner fork taller than he is
    const fork = R.joint(b.arms[1].fore, 0, -.17, .02);
    fork.add([[0, 0, .14, .045, .045, .72, '#c8ccd8', 'metal'], [0, 0, -.2, .065, .065, .1, LEATHER, 'cloth'], [0, 0, .52, .2, .04, .07, '#c8ccd8', 'metal'], ...[-.08, 0, .08].map(x => [x, 0, .65, .035, .035, .22, STEEL, 'metal']), [0, 0, .02, .065, .065, .1, c, 'cloth']]);
    const tail = R.joint(b.hips, 0, 0, -.18), tip = R.joint(tail, 0, -.06, -.3);
    tail.add(chain([[0, 0, 0], [0, -.08, -.15], [0, -.06, -.3]], .075, .06, pink));
    tip.add(chain([[0, 0, 0], [0, .06, -.16], [0, .19, -.23], [0, .3, -.18]], .05, .03, [pink, shade(pink, .9), pale]));
    return (m, t) => {
      b.walk(m, t);
      const busy = m.wind > 0 || m.strike > 0 ? 1 : 0, p = m.gait * b.pace, [l, r] = b.arms;
      // sniff, sniff, look about
      const sniff = clamp((sin(t * 1.9 + m.id * 1.3) - .3) * 3) * (1 - m.moving) * (1 - busy), twitch = sin(t * 24);
      b.head.rotation.x += -sniff * .35 + sniff * twitch * .05; b.head.rotation.z += sin(t * 2.9 + m.id) * .1 * (1 - busy);
      b.chest.rotation.x -= sniff * .3;
      b.chest.rotation.x += m.moving * .28; b.head.rotation.x -= m.moving * .25;
      l.up.rotation.x = swing(m, mix(l.up.rotation.x - .5, -.95, sniff), -1.5, .45); l.fore.rotation.x = swing(m, mix(-.9, -1.3 + twitch * .12, sniff), -.6, -.4); l.up.rotation.z = swing(m, -.18, -.4, -.5);
      r.up.rotation.set(swing(m, r.up.rotation.x * .5 - .35, .7, -1.5), 0, swing(m, .2, .25, -.1)); r.fore.rotation.x = swing(m, -.8, -1.55, -.05);
      const level = swing(m, 0, 1, 1);
      fork.rotation.set(mix(-.55 + sin(p * 2) * .1 * m.moving, -(r.up.rotation.x + r.fore.rotation.x) - b.chest.rotation.x - swing(m, 0, -.15, .2) - dip(m) * .35, level), 0, 0);
      b.chest.rotation.y += swing(m, 0, .65, -.45); b.head.rotation.y += swing(m, 0, -.55, .4); b.chest.rotation.x += swing(m, 0, -.3, .25);
      b.squat(swing(m, 0, .3, .25)); b.hips.position.z = swing(m, 0, -.08, .22);
      b.legs[0].thigh.rotation.x += swing(m, 0, -.2, -.7); b.legs[0].shin.rotation.x += swing(m, 0, .3, .55); b.legs[1].thigh.rotation.x += swing(m, 0, .25, .65); b.legs[1].shin.rotation.x += swing(m, 0, .2, -.2);
      tail.rotation.set(swing(m, sin(p) * .14 * m.moving, .2, -.4), sin(t * 3.1 + m.id) * .5, 0);
      tip.rotation.set(sin(t * 2.3 + m.id) * .2, sin(t * 3.1 + m.id - 1.2) * .7, 0);
      b.ground(m);
    };
  }, {
    // squeals once for a friend
    every: 5,
    act(m, ctx) {
      const d = data(m);
      if (d.kin || d.called) return;
      d.called = true;
      let x = m.x + sin(m.id * 2.4) * 1.2, z = m.z + cos(m.id * 2.4) * 1.2;
      if (!free(ctx, x, z)) { x = m.x; z = m.z; }
      const k = ctx.spawnKin(m, x, z);
      if (k) (k.data ??= {}).kin = true;
      ctx.emit(m.x, m.y + 1, m.z, ['#ffd8e0', '#ffffff'], { n: 10, speed: 2, up: 2 }); ctx.tone(1100, 1800, .18, 'square', .05); ctx.tone(1400, 2000, .15, 'square', .05, .2);
    }
  });

  /* =================== 16. yeti: heaves a boulder of snow =================== */
  mob('yeti', 'Yeti', { hp: 110, speed: 2.2, reach: 8, wind: 1, rest: 2.2, dmg: 16, r: .6, xp: 28, ranged: '#dff4ff', colors: ['#6aa8e8', '#a484e0', '#48bcbc'] },
    ['charge', 'mammoth'], (R, c) => {
    const white = '#eef8ff', shag = '#9ed4ff', deep = '#5c96d8';
    const b = frame(R, { foot: [.335, -.11, .32], hip: .62, t: .28, gap: .25, waist: .06, neck: .56, nz: .28, sh: .58, shy: .52, shz: .04, upper: .46, crouch: .24, stride: .58, lean: .46, splay: .12, swing: .7, hang: .14 });
    b.hips.add([...lump(0, 0, 0, .56, .34, .44, white, 'snow'), [0, -.14, .2, .26, .16, .06, shag, 'fur'], [0, -.12, -.21, .36, .22, .08, shag, 'fur']]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.13, 0, .27, .32, .3, white, 'snow'], [l.s * .09, -.2, 0, .14, .18, .26, shag, 'fur']]);
      l.shin.add([[0, -.11, 0, .23, .26, .26, white, 'snow'], [0, -.22, 0, .29, .1, .32, shag, 'fur'], [0, -.29, .09, .3, .09, .4, c, 'plain'], ...[-.09, .02, .12].map(x => [x, -.3, .31, .07, .07, .07, CREAM, 'bone'])]);
    }
    b.chest.add([...lump(0, .14, 0, .6, .4, .48, white, 'snow'), ...lump(0, .48, 0, .96, .54, .68, white, 'snow'), [0, .4, .34, .44, .34, .03, tint(c, '#ffffff', .35)], [0, .42, .36, .03, .3, .012, c],
      ...lump(0, .72, -.16, .72, .3, .42, shag, 'fur'), ...[-2, -1, 0, 1, 2].map(k => bar(k * .13, .3, .32, k * .15, .1, .37, .11, k % 2 ? white : shag, 'fur', .05)),
      bar(-.2, .8, -.24, -.3, .98, -.34, .13, shag, 'fur'), bar(.14, .82, -.26, .2, 1.02, -.36, .12, shag, 'fur'), bar(.0, .5, -.34, .02, .5, -.52, .16, deep, 'fur')]);
    b.head.add([[0, .12, -.02, .42, .34, .34, white, 'snow'], [0, .3, -.04, .3, .12, .28, shag, 'fur'], [0, .1, .16, .32, .24, .05, c], [0, .19, .2, .4, .09, .08, '#1e3560'], [0, .09, .2, .11, .08, .05, shade(c, .75)],
      [0, .01, .19, .2, .075, .02, '#3a1020'], ...both(s => [[s * .075, .04, .205, .04, .065, .025, CREAM, 'bone'], [s * .06, -.02, .205, .03, .035, .025, CREAM, 'bone'], bar(s * .18, .08, .06, s * .28, -.1, .08, .11, white, 'snow'),
        ...chain([[s * .17, .28, 0], [s * .36, .34, -.04], [s * .42, .2, .02], [s * .36, .14, .1]], .12, .06, ['#3a3048', '#54486a', '#7a6c90'], 'bone')]), bar(0, -.02, .12, 0, -.2, .16, .12, shag, 'fur')]);
    eye(b.head, -.085, .14, .192, .07, .045, '#e8ffff'); eye(b.head, .085, .14, .192, .07, .045, '#e8ffff');
    for (const r of b.arms) {
      r.up.add([...lump(0, -.04, 0, .36, .32, .38, white, 'snow'), [0, -.3, 0, .24, .34, .27, white, 'snow'], [r.s * .08, -.2, -.04, .16, .26, .22, shag, 'fur']]);
      r.fore.add([[0, -.12, 0, .26, .28, .29, white, 'snow'], [0, -.3, 0, .32, .18, .34, shag, 'fur'], [0, -.46, .02, .29, .2, .3, c], ...[-.09, 0, .09].map(x => [x, -.55, .15, .075, .09, .08, shade(c, .75)])]);
    }
    const ball = R.joint(R.root, 0, 1.2, .5);
    ball.add([...lump(0, 0, 0, .56, .56, .56, '#f4f8ff', 'snow'), [.18, .16, .14, .2, .2, .2, '#cfe4ff', 'snow', .5, .6], [-.2, -.1, .12, .18, .18, .18, '#cfe4ff', 'snow', .7, .3], [0, .1, -.26, .14, .2, .12, '#8ac8f0', 'crack', .4, .4]]);
    return (m, t) => {
      b.walk(m, t);
      const w = ease(clamp(m.wind)), k = m.strike, br = sin(t * 1.9 + m.id), idle = m.wind <= 0 && k <= 0 ? 1 - m.moving : 0;
      // thumps its chest when bored
      const thump = clamp((sin(t * .5 + m.id * 1.9) - .75) * 5) * idle;
      // scoop low, then hoist high
      const low = clamp(w * 2.6), high = clamp((w - .38) * 1.75);
      for (const r of b.arms) {
        const n = r.s > 0 ? 0 : PI;
        let x = r.up.rotation.x - .06, z = r.s * (.18 + br * .03), f = r.fore.rotation.x * .6;
        if (thump > 0) { const beat = max(0, sin(t * 13 + n)); x = mix(x, -.95 - beat * .25, thump); z = mix(z, -r.s * .3, thump); f = mix(f, -1.3 - (1 - beat) * .55, thump); }
        if (m.strike > 0) { r.up.rotation.set(swing(m, x, -3, -1.75), 0, r.s * swing(m, .18, .08, .22)); r.fore.rotation.x = swing(m, f, -.55, -.1); }
        else { r.up.rotation.set(mix(mix(x, -.9, low), -3, high), 0, mix(mix(z, -r.s * .08, low), r.s * .08, high)); r.fore.rotation.x = mix(mix(f, -.35, low), -.55, high); }
      }
      const bend = m.strike > 0 ? swing(m, 0, -.75, .4) : mix(mix(0, .35, low), -.75, high);
      b.chest.rotation.x += bend + br * .02; b.head.rotation.x += -bend * .4 - thump * .35; b.head.rotation.y *= 1 - w;
      for (const l of b.legs) { const d = m.strike > 0 ? swing(m, 0, 0, .25) : mix(mix(0, .3, low), 0, high); l.thigh.rotation.x -= d; l.shin.rotation.x += d * 2; }
      b.ground(m);
      ball.visible = (m.wind > .2 && k <= 0) || k > .55;
      if (k > 0) { const u = clamp((1 - k) / .45); ball.position.set(0, mix(2.2, 1, u), mix(.3, 3, u)); ball.scale.setScalar(1.1 - u * .65); ball.rotation.set(u * 9, u * 4, 0); }
      else { ball.position.set(0, mix(.32, 2.22, ease(high)), mix(.95, .12, ease(high))); ball.scale.setScalar(.35 + w * .8); ball.rotation.set(w * 3, w * 2, 0); }
    };
  });

  /* =================== 17. mole digger: down it goes =================== */
  mob('digger', 'Mole Digger', { hp: 55, speed: 2.2, reach: 6, wind: .9, rest: 1.9, dmg: 15, r: .42, xp: 17, burrow: true, colors: ['#d8a02c', '#c84a3a', '#3a8ac0'] },
    ['rave', 'seed', 'dungeon'], (R, c) => {
    const fur = '#927898', deep = '#645070', pale = '#e0c8cc', pink = '#ffacae';
    const body = R.joint(R.root, 0, .5, 0);
    body.add([...lump(0, 0, -.04, .66, .62, .62, fur, 'fur'), [0, -.04, .27, .42, .42, .06, pale, 'fur'], ...lump(0, -.12, -.14, .72, .4, .56, deep, 'fur'),
      // dungarees with one brass button
      [0, -.21, .02, .68, .2, .66, c, 'cloth'], [0, -.04, .31, .3, .18, .03, c, 'cloth'], ...both(s => [[s * .17, .1, .305, .065, .24, .03, shade(c, .75), 'cloth'], [s * .12, -.01, .33, .05, .05, .02, GOLD, 'metal']]), [0, -.09, .335, .12, .09, .02, shade(c, .75), 'cloth'], [.05, -.04, .35, .035, .1, .03, IRON, 'metal', 0, 0, -.35]]);
    const head = R.joint(body, 0, .3, .08);
    head.add([[0, .1, .02, .48, .32, .42, fur, 'fur'], [0, .05, .24, .28, .2, .14, pale, 'fur'], [0, .06, .36, .17, .13, .13, pink], [0, .07, .43, .1, .09, .06, shade(pink, .85)],
      // the star on its nose
      ...[0, 1, 2, 3, 4, 5].map(k => [sin(k * 1.047) * .11, .07 + cos(k * 1.047) * .09, .43, .05, .05, .04, pink, 'plain', 0, 0, -k * 1.047]), [-.03, -.04, .3, .04, .07, .03, CREAM, 'bone'], [.03, -.04, .3, .04, .07, .03, CREAM, 'bone'],
      // tiny round glasses
      ...both(s => [[s * .11, .16, .235, .15, .13, .015, GOLD, 'metal'], [s * .11, .16, .244, .11, .09, .012, '#cfeaff'], [s * .11, .155, .253, .035, .04, .008, DARK], bar(s * .1, .02, .3, s * .34, .03, .28, .012, '#f4ecf0'), [s * .25, .15, -.02, .05, .11, .1, pink]]), [0, .17, .245, .08, .018, .012, GOLD, 'metal'],
      // a lamp helmet
      [0, .29, 0, .52, .11, .46, '#e8c030', 'metal'], [0, .37, -.02, .36, .09, .34, '#e8c030', 'metal'], [0, .25, .03, .57, .035, .52, '#a88018', 'metal'], [0, .34, .24, .17, .15, .07, IRON, 'metal']]);
    head.glow([[0, .34, .28, .11, .1, .02, '#fff6b0']]);
    const paws = [-1, 1].map(s => {
      const arm = R.joint(body, s * .34, .04, .14);
      arm.add([bar(0, 0, 0, s * .12, -.13, .1, .17, fur, 'fur'), [s * .16, -.2, .17, .25, .09, .24, pink], ...[-.08, 0, .08].map(x => bar(s * .16 + x, -.21, .26, s * .16 + x * 1.5, -.28, .46, .058, CREAM, 'bone')), [s * .295, -.21, .2, .06, .07, .12, pink]]);
      return { s, arm };
    });
    const feet = [-1, 1].map(s => { const f = R.joint(body, s * .2, -.31, .02); f.add([[0, -.05, 0, .14, .14, .16, deep, 'fur'], [0, -.155, .09, .21, .07, .3, pink], ...[-.06, .02, .08].map(x => [x, -.165, .26, .04, .04, .06, CREAM, 'bone'])]); return f; });
    const dirt = R.joint(R.root, 0, 0, 0);
    dirt.add([0, 1, 2, 3, 4, 5, 6, 7].flatMap(k => { const a = k * .785 + .3, rr = .52 + (k % 3) * .09, s = .2 - (k % 3) * .04; return [[sin(a) * rr, .06 + (k % 2) * .03, cos(a) * rr, s, s * .75, s, k % 2 ? '#8a6040' : '#6a4830', 'sand', k * .7, k * 1.3]]; }));
    const clods = R.joint(R.root, 0, .1, .2);
    clods.add([0, 1, 2, 3, 4].map(k => { const a = k * 1.26; return [sin(a) * .34, (k % 3) * .2, cos(a) * .3, .11, .11, .11, k % 2 ? '#8a6040' : '#b08a60', 'stone', k, k * 2]; }));
    return (m, t) => {
      const a = m.moving, w = clamp(m.wind), k = m.strike, p = m.gait * 3, br = sin(t * 2.6 + m.id), stun = m.stun > 0 ? 1 : 0;
      // under the floor while winding up; bursts out on the strike
      let y = 0, spin = 0, erupt = 0;
      if (k > 0) { const u = 1 - k; erupt = 1; y = u < .3 ? mix(-1.15, .26, out(u / .3)) : u < .65 ? mix(.26, -.08, ease((u - .3) / .35)) : mix(-.08, 0, (u - .65) / .35); spin = (1 - out(clamp(u / .55))) * TAU; }
      else if (w > 0) { y = -ease(clamp((w - .28) / .72)) * 1.55; spin = ease(clamp((w - .3) / .7)) * TAU * 2; }
      body.position.set(sin(p) * .045 * a, .5 + y + abs(cos(p)) * .06 * a + br * .012, 0);
      body.rotation.set(w > 0 ? mix(0, .55, clamp(w * 3)) * (1 - clamp((w - .5) * 3)) : erupt ? -.3 * k : .08 * a, spin, sin(p) * .13 * a);
      body.scale.set(1 - (erupt && k > .6 ? .16 : 0), 1 + (erupt && k > .6 ? .28 : 0) - (erupt && k < .45 && k > .15 ? .12 : 0), 1);
      head.rotation.set(w > 0 ? .2 : br * .04 - a * .06 - (erupt ? .35 * k : 0), sin(t * .9 + m.id) * .25 * (1 - a) * (1 - w), sin(t * 1.7 + m.id) * .06 + stun * sin(t * 9) * .25);
      // sniffing the air
      head.position.y = .3 + clamp((sin(t * 2 + m.id) - .6) * 3) * abs(sin(t * 18)) * .03 * (1 - a);
      paws.forEach((q, n) => {
        const dig = sin(t * 26 + n * PI);
        if (w > 0 && !erupt) q.arm.rotation.set(-.3 + dig * 1.1 * clamp(w * 4), 0, q.s * (.1 + max(0, dig) * .4));
        else if (erupt) q.arm.rotation.set(mix(-2.5, 0, ease(clamp((1 - k - .4) / .6))), 0, q.s * (.2 + k * .75));
        else q.arm.rotation.set(sin(p + n * PI) * .75 * a + sin(t * 3 + n * 2) * .07, 0, q.s * br * .05);
      });
      feet.forEach((f, n) => { const q = sin(p + n * PI + PI) * .55 * a; f.rotation.x = q; f.position.y = -.31 + abs(q) * .3; });
      dirt.visible = w > .06 || k > .12; dirt.rotation.y = w * 3; dirt.scale.set(.75 + w * .3 + (erupt ? (1 - k) * .55 : 0), erupt ? .5 + k * 1.6 : .4 + w, .75 + w * .3 + (erupt ? (1 - k) * .55 : 0));
      clods.visible = (w > .08 && w < .97) || k > .2;
      if (erupt) { clods.position.set(0, .1 + sin(clamp(1 - k) * PI) * .95, 0); clods.scale.setScalar(.8 + (1 - k) * 1.1); clods.rotation.set((1 - k) * 3, (1 - k) * 2, 0); }
      else { const hop = (t * 4) % 1; clods.position.set(0, .05 + sin(hop * PI) * .55, -.2 - hop * .35); clods.scale.setScalar(.7 + hop * .6); clods.rotation.set(t * 7, t * 5, 0); }
    };
  });

  /* =================== 18. tengu: one leg, one fan, gone =================== */
  mob('tengu', 'Tengu Monk', { hp: 45, speed: 2.6, reach: 9, wind: .85, rest: 2.2, dmg: 12, r: .36, xp: 18, ranged: '#dff4ff', blink: true, colors: ['#e86a2a', '#7a4ac8', '#2a9a8a'] },
    ['kites', 'origami', 'mirror', 'shrine', 'stairs'], (R, c) => {
    const red = '#e03828', robe = '#eee6d8', black = '#2a2438', sheen = '#4a4478';
    const b = frame(R, { foot: [.44, 0, .065], hip: .78, t: .34, gap: .15, waist: .05, neck: .52, nz: .03, sh: .34, shy: .42, upper: .28, stride: .5, knee: 1.3 });
    b.hips.add([[0, -.02, 0, .34, .22, .26, c, 'cloth'], [0, .09, 0, .38, .08, .3, black, 'cloth'], [0, -.2, .12, .3, .26, .06, c, 'cloth'], [0, -.2, -.12, .34, .28, .06, c, 'cloth'], [.06, -.08, .165, .07, .3, .02, robe, 'cloth', 0, 0, .1]]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.15, 0, .2, .34, .22, c, 'cloth']]);
      l.shin.add([[0, -.08, 0, .17, .18, .19, c, 'cloth'], [0, -.2, 0, .085, .2, .095, robe, 'cloth'], [0, -.3, .035, .12, .06, .2, red], [0, -.345, .03, .19, .04, .3, '#8a5a30', 'wood'], [0, -.4, .03, .17, .08, .065, '#6a4020', 'wood']]);
    }
    b.chest.add([[0, .12, 0, .3, .26, .23, robe, 'cloth'], [0, .34, .01, .46, .24, .3, robe, 'cloth'], ...both(s => [[s * .08, .24, .16, .09, .5, .025, c, 'cloth', 0, 0, s * -.32], ...[0, 1].map(k => [s * (.13 - k * .025), .38 - k * .17, .19, .11, .11, .09, k ? shade(c, 1.15) : WHITE, 'fur', .4, .6])])]);
    b.head.add([[0, .13, 0, .29, .27, .26, red], [0, .1, .24, .07, .07, .26, red], [0, .1, .39, .085, .085, .075, shade(red, 1.2)], [0, .025, .135, .15, .04, .02, '#5a0a10'],
      ...both(s => [bar(s * .02, .24, .14, s * .2, .29, .11, .05, WHITE, 'fur'), bar(s * .16, .27, .12, s * .27, .19, .1, .04, WHITE, 'fur'), bar(s * .06, .055, .14, s * .17, -.04, .12, .05, WHITE, 'fur'), [s * .16, .11, -.02, .05, .09, .08, red]]),
      bar(0, .03, .11, 0, -.19, .12, .13, WHITE, 'fur'), bar(0, -.17, .12, 0, -.28, .1, .07, WHITE, 'fur'),
      [0, .25, -.05, .32, .1, .25, black, 'fur'], [0, .1, -.13, .31, .24, .07, black, 'fur'], [0, .33, .1, .12, .1, .1, black, 'cloth'], [0, .39, .1, .07, .05, .06, GOLD, 'metal']]);
    paint(b.head, -.08, .17, .132, .07, .05, '#ffe83a'); paint(b.head, .08, .17, .132, .07, .05, '#ffe83a');
    for (const r of b.arms) {
      r.up.add([[0, -.1, 0, .14, .24, .16, robe, 'cloth']]);
      r.fore.add([[0, -.09, 0, .16, .2, .18, robe, 'cloth'], [0, -.17, -.03, .19, .1, .2, robe, 'cloth'], [0, -.19, 0, .17, .035, .19, c, 'cloth'], [0, -.27, .01, .1, .1, .11, red]]);
    }
    const fan = R.joint(b.arms[1].fore, 0, -.27, .03);
    fan.add([[0, 0, .06, .05, .05, .2, LEATHER, 'cloth'], [0, 0, .17, .09, .06, .06, GOLD, 'metal'], ...[-3, -2, -1, 0, 1, 2, 3].map(k => bar(k * .018, 0, .18, sin(k * .36) * .44, 0, .18 + cos(k * .36) * .44, .095, k % 2 ? '#3a9a4a' : '#62c058', 'leaf', .02)), [0, .014, .3, .2, .012, .05, red]]);
    const wings = [-1, 1].map(s => {
      const up = R.joint(b.chest, s * .14, .38, -.17);
      up.add([bar(0, 0, 0, s * .34, .08, -.02, .09, black, 'fur'), ...[0, 1, 2].map(k => bar(s * (.08 + k * .11), .01 + k * .025, -.02, s * (.1 + k * .15), -.32 + k * .03, -.04, .11, k % 2 ? sheen : black, 'fur', .025)),
        bar(s * .34, .08, -.02, s * .54, .18, -.02, .07, sheen, 'fur'), ...[0, 1, 2, 3].map(k => bar(s * (.35 + k * .065), .1 + k * .03, -.02, s * (.42 + k * .17), -.34 + k * .14, -.04, .095 - k * .008, k % 2 ? black : sheen, 'fur', .02))]);
      return { s, up };
    });
    return (m, t) => {
      b.walk(m, t);
      const w = ease(clamp(m.wind)), k = m.strike, [l, r] = b.arms, br = sin(t * 2.1 + m.id), busy = m.wind > 0 || k > 0 ? 1 : 0;
      // the crane stance: one foot up, perfectly still
      const crane = clamp((sin(t * .55 + m.id * 1.4) + .2) * 2.5) * (1 - m.moving) * (1 - busy);
      const leg = b.legs[1];
      leg.thigh.rotation.x = mix(leg.thigh.rotation.x, -1.35, crane); leg.shin.rotation.x = mix(leg.shin.rotation.x, 1.9, crane);
      b.hips.position.x -= crane * .07;
      r.up.rotation.set(swing(m, mix(r.up.rotation.x - .35, -.75, crane), -2.75, -.95), 0, swing(m, mix(.2, .05, crane), .85, -.45));
      r.fore.rotation.x = swing(m, mix(-.9, -1.6, crane), -.55, -.2);
      fan.rotation.set(swing(m, -.1 + sin(t * 5 + m.id) * .2 * (1 - m.moving), -.3, .3), 0, swing(m, -.1, -.6, .9));
      l.up.rotation.x = swing(m, mix(l.up.rotation.x, -.8, crane), -.8, .6); l.up.rotation.z = swing(m, mix(-.18, .1, crane), -1, -.6); l.fore.rotation.x = swing(m, mix(l.fore.rotation.x, -1.7, crane), -.9, -.5);
      b.chest.rotation.y += swing(m, 0, .75, -.8); b.chest.rotation.x += swing(m, 0, -.24, .4); b.head.rotation.y += swing(m, 0, -.6, .6); b.head.rotation.x += swing(m, br * .02, -.1, -.12);
      b.squat(swing(m, 0, -.1, .3));
      b.legs[0].thigh.rotation.x += swing(m, 0, .05, -.5); b.legs[0].shin.rotation.x += swing(m, 0, .1, .75); b.legs[1].thigh.rotation.x += swing(m, 0, -.2, .45); b.legs[1].shin.rotation.x += swing(m, 0, .45, 0);
      b.ground(m);
      const flick = clamp((sin(t * 1.7 + m.id * 2) - .85) * 7) * (1 - busy);
      for (const q of wings) {
        const open = swing(m, .06 + flick * .3 + m.moving * .14, 1, .45);
        q.up.rotation.set(0, q.s * mix(1.15, 0, open), q.s * (mix(-.6, .34, open) + br * .03 + (k > 0 ? sin(k * PI) * -.5 : 0)));
      }
    };
  });

  /* =================== 19. lizard warrior: the tail comes round =================== */
  mob('lizardfolk', 'Lizard Warrior', { hp: 70, speed: 2.8, reach: 1.9, wind: .65, rest: 1.4, dmg: 13, r: .42, xp: 18, spin: true, colors: ['#54d492', '#f49440', '#80a4f4'] },
    ['cathedral', 'hoard', 'hourglass', 'jelly', 'volcano', 'dungeon'], (R, c) => {
    const deep = shade(c, .62), belly = '#f0dc9c', frill = '#ff6a3a';
    const b = frame(R, { foot: [.405, -.09, .23], hip: .66, t: .26, kz: .11, gap: .18, waist: .05, neck: .5, nz: .14, sh: .36, shy: .4, upper: .28, stride: .64, knee: .95, lean: .3, splay: .07 });
    b.hips.add([[0, 0, -.02, .34, .22, .3, c, 'scale'], [0, .08, 0, .39, .07, .34, LEATHER, 'cloth'], [0, -.14, .17, .18, .24, .04, '#b8483a', 'cloth'], [0, -.27, .17, .18, .04, .045, GOLD, 'metal'], [0, .08, .185, .1, .09, .02, GOLD, 'metal']]);
    for (const l of b.legs) {
      l.thigh.add([bar(0, .03, -.02, 0, -.26, .11, .2, c, 'scale')]);
      l.shin.add([bar(0, 0, 0, 0, -.2, -.11, .13, deep, 'scale'), bar(0, -.2, -.11, 0, -.36, -.02, .1, deep, 'scale'), [0, -.37, .06, .22, .07, .3, c, 'scale'], ...[-.075, 0, .075].map(x => [x, -.385, .23, .035, .04, .07, CREAM, 'bone'])]);
    }
    b.chest.add([[0, .12, 0, .34, .28, .29, c, 'scale'], [0, .12, .15, .24, .26, .03, belly, 'scale'], [0, .37, .01, .56, .28, .39, c, 'scale'], [0, .36, .21, .34, .24, .03, belly, 'scale'], [0, .5, -.07, .44, .12, .28, deep, 'scale'],
      ...[0, 1, 2, 3].map(k => bar(0, .52 - k * .14, -.16 - (k > 1 ? .01 : 0), 0, .62 - k * .15, -.31, .08, frill, 'bone', .03)),
      [.3, .48, 0, .2, .13, .33, '#8a6a3a', 'bone', 0, 0, -.3], [0, .3, .235, .06, .62, .02, LEATHER, 'cloth', 0, 0, -.75]]);
    b.head.add([[0, .11, 0, .3, .22, .28, c, 'scale'], [0, .09, .22, .23, .12, .22, c, 'scale'], [0, .085, .36, .17, .09, .09, deep, 'scale'], [-.05, .13, .39, .03, .025, .025, DARK], [.05, .13, .39, .03, .025, .025, DARK], [0, .2, .06, .34, .06, .16, deep, 'scale'],
      ...[-.09, -.045, .045, .09].map((x, i) => [x, .02, i % 3 ? .37 : .27, .03, .055, .03, CREAM, 'bone']), ...[0, 1, 2].map(k => bar(0, .2, .02 - k * .08, 0, .34 - k * .03, -.08 - k * .1, .06, frill, 'bone'))]);
    b.head.add([[-.158, .15, .08, .012, .08, .09, '#ffe02a'], [.158, .15, .08, .012, .08, .09, '#ffe02a']]);
    paint(b.head, -.105, .165, .143, .07, .05, '#ffe02a'); paint(b.head, .105, .165, .143, .07, .05, '#ffe02a');
    const jaw = R.joint(b.head, 0, .03, .08);
    jaw.add([[0, -.045, .17, .2, .065, .3, c, 'scale'], [0, -.07, .13, .17, .035, .24, belly, 'scale'], [0, -.008, .17, .15, .02, .26, '#c04a5a'], ...both(s => [[s * .07, .012, .27, .028, .05, .028, CREAM, 'bone']])]);
    b.head.add([...[-3, -2, -1, 1, 2, 3].map(k => { const a = k * .52; return bar(sin(a) * .1, .09 + cos(a) * .08, -.1, sin(a) * .36, .09 + cos(a) * .32, -.14, .14 - abs(k) * .012, k % 2 ? frill : '#ffc23a', 'scale', .02); }), bar(0, .17, -.1, 0, .43, -.14, .14, '#ffc23a', 'scale', .02)]);
    for (const r of b.arms) {
      r.up.add([[0, -.05, 0, .18, .2, .2, c, 'scale'], [0, -.2, 0, .13, .18, .15, c, 'scale']]);
      r.fore.add([[0, -.1, 0, .14, .2, .16, c, 'scale'], [0, -.16, 0, .17, .1, .19, LEATHER, 'cloth'], [0, -.28, .01, .14, .12, .15, deep, 'scale']]);
    }
    b.arms[0].fore.add([[-.11, -.17, 0, .06, .4, .4, '#8a6a3a', 'bone'], [-.11, -.17, 0, .055, .4, .4, '#8a6a3a', 'bone', .785], [-.155, -.17, 0, .04, .16, .16, GOLD, 'metal', .785]]);
    const sword = R.joint(b.arms[1].fore, 0, -.28, .02);
    sword.add([[0, 0, .0, .06, .06, .18, LEATHER, 'cloth'], [0, 0, .11, .1, .18, .05, GOLD, 'metal'], [0, 0, .28, .04, .075, .32, '#e8c870', 'metal'], [0, -.07, .48, .042, .1, .18, '#e8c870', 'metal', .5], [0, -.11, .66, .042, .12, .22, '#f4dc90', 'metal'], [0, -.04, .8, .035, .09, .14, '#f4dc90', 'metal', -.75], [0, -.17, .64, .02, .04, .24, WHITE, 'metal']]);
    // a heavy tail in two parts, spiked at the end
    const tail = R.joint(b.hips, 0, 0, -.14), tip = R.joint(tail, 0, -.14, -.36);
    tail.add([bar(0, 0, 0, 0, -.14, -.36, .2, c, 'scale'), bar(0, -.02, .0, 0, -.15, -.33, .12, belly, 'scale', .15), bar(0, .06, -.12, 0, .1, -.26, .06, frill, 'bone', .03)]);
    tip.add([bar(0, 0, 0, 0, -.06, -.3, .14, c, 'scale'), bar(0, -.06, -.28, 0, -.02, -.52, .09, deep, 'scale'), ...both(s => [bar(s * .03, -.03, -.46, s * .17, .03, -.56, .05, CREAM, 'bone')]), bar(0, -.02, -.5, 0, .1, -.62, .05, CREAM, 'bone'), bar(0, .0, -.1, 0, .1, -.22, .05, frill, 'bone', .03)]);
    return (m, t) => {
      b.walk(m, t);
      const w = ease(clamp(m.wind)), k = m.strike, [l, r] = b.arms, br = sin(t * 2.2 + m.id), p = m.gait * b.pace, busy = m.wind > 0 || k > 0 ? 1 : 0;
      r.up.rotation.set(swing(m, r.up.rotation.x * .5 - .2, -.5, -1.25), 0, swing(m, .24, -.35, 1.35)); r.fore.rotation.x = swing(m, -.75, -1.6, -.1);
      sword.rotation.set(swing(m, -.15 + br * .04, -.3, .25), swing(m, 0, -.4, .5), 0);
      l.up.rotation.set(swing(m, -.45 + l.up.rotation.x * .3, -.9, -.3), 0, swing(m, -.22, .35, -1.25)); l.fore.rotation.x = swing(m, -.95, -1.3, -.3);
      // coil one way, then the whole lizard goes round
      const whirl = k > 0 ? out(clamp((1 - k) / .72)) : 0;
      b.hips.rotation.y += k > 0 ? mix(-.95, TAU, whirl) : -.95 * w;
      b.chest.rotation.y += swing(m, 0, -.5, .25); b.chest.rotation.x += swing(m, 0, .12, .16); b.head.rotation.y += swing(m, 0, 1.15, -.3) * (k > 0 ? 1 - whirl : 1);
      for (const q of b.legs) { q.thigh.rotation.x -= swing(m, 0, .32, .2); q.shin.rotation.x += swing(m, 0, .55, .35); q.thigh.rotation.z += q.s * swing(m, 0, .16, .24); }
      const spread = swing(m, 0, .3, 1);
      tail.rotation.set(mix(sin(p * 2) * .06 * m.moving, .38, spread), sin(t * 1.9 + m.id) * .35 * (1 - busy) + sin(p) * .4 * m.moving + swing(m, 0, .7, -.55), 0);
      tip.rotation.set(mix(.08 + br * .06, -.18, spread), sin(t * 1.9 + m.id - 1) * .45 * (1 - busy) + sin(p - 1.2) * .5 * m.moving + swing(m, 0, .75, -.7), 0);
      // tongue-out flare of the ruff
      const hiss = clamp((sin(t * 1.1 + m.id * 1.7) - .86) * 8) * (1 - busy);
      b.head.rotation.z += sin(t * 30) * .07 * (w + hiss); b.head.rotation.x -= hiss * .25;
      jaw.rotation.x = .06 + br * .03 + w * .45 + (k > .3 ? .5 : 0) + hiss * .35;
      b.ground(m);
    };
  });

  /* =================== 20. hog butcher: today's special is goblin =================== */
  mob('butcher', 'Hog Butcher', { hp: 95, speed: 1.9, reach: 1.9, wind: .75, rest: 1.5, dmg: 18, r: .55, xp: 24, colors: ['#c8303a', '#3a70b8', '#4a9a4a'] },
    ['birthday', 'choco', 'carnival', 'kitchen', 'wedding'], (R, c) => {
    const skin = '#ee9e98', deep = '#c07078', apron = '#f4ede0', hoof = '#3a2830';
    const b = frame(R, { foot: [.32, -.1, .14], hip: .56, t: .24, gap: .23, waist: .05, neck: .64, nz: .12, sh: .5, shy: .5, upper: .32, stride: .6, splay: .08, swing: .45, hang: .24 });
    b.hips.add([[0, 0, 0, .54, .24, .42, '#5a4a6a', 'cloth'], [0, .07, 0, .6, .09, .48, LEATHER, 'cloth'], [0, -.16, .28, .44, .34, .04, apron, 'cloth'], [-.09, -.2, .304, .12, .08, .008, c], [.12, -.08, .304, .07, .1, .008, c], [.2, .0, .27, .1, .12, .05, IRON, 'metal'], bar(0, .02, -.22, .06, .1, -.34, .05, skin), bar(.06, .1, -.34, -.02, .16, -.32, .045, skin)]);
    for (const l of b.legs) {
      l.thigh.add([[0, -.11, 0, .23, .28, .26, '#5a4a6a', 'cloth']]);
      l.shin.add([[0, -.1, 0, .18, .22, .2, skin], [0, -.25, .02, .2, .14, .23, hoof, 'bone'], [0, -.28, .14, .025, .09, .012, DARK]]);
    }
    b.chest.add([...lump(0, .18, .06, .74, .52, .66, skin), [0, .48, 0, .82, .34, .5, skin], [0, .66, -.09, .6, .16, .36, deep],
      // the apron, stretched over everything
      [0, .17, .385, .5, .48, .045, apron, 'cloth'], [0, .46, .3, .38, .2, .05, apron, 'cloth'], ...both(s => [bar(s * .17, .52, .31, s * .25, .7, .06, .065, apron, 'cloth')]),
      [0, .08, .415, .28, .17, .015, '#e0d6c4', 'cloth'], [.08, .17, .43, .025, .2, .02, IRON, 'metal', 0, 0, -.25], [-.1, .32, .41, .13, .1, .008, c], [-.14, .25, .41, .06, .07, .008, c], [.13, .46, .33, .08, .07, .008, c]]);
    b.head.add([[0, .15, 0, .44, .36, .36, skin], [0, .05, .08, .46, .18, .28, skin], [0, .11, .24, .24, .18, .11, deep], [0, .11, .3, .21, .15, .02, tint(deep, '#ffffff', .25)], [-.055, .11, .312, .05, .075, .008, DARK], [.055, .11, .312, .05, .075, .008, DARK], [0, -.01, .215, .2, .03, .02, '#6a2430'],
      ...both(s => [bar(s * .1, -.02, .2, s * .16, .11, .25, .05, CREAM, 'bone'), bar(s * .18, .28, -.02, s * .34, .34, .02, .14, skin), bar(s * .33, .34, .02, s * .38, .2, .1, .1, deep)]), [0, .29, .185, .4, .045, .03, '#6a3a30'],
      // a very tall hat
      [0, .37, -.02, .33, .1, .3, apron, 'cloth'], [0, .5, -.02, .29, .18, .27, apron, 'cloth'], ...lump(0, .66, -.03, .48, .24, .42, WHITE, 'cloth'), [0, .39, .132, .34, .045, .01, c, 'cloth']]);
    eye(b.head, -.1, .22, .185, .07, .055, '#fff4d0'); eye(b.head, .1, .22, .185, .07, .055, '#fff4d0');
    for (const r of b.arms) {
      r.up.add([...lump(0, -.03, 0, .28, .26, .3, skin), [0, -.21, 0, .2, .28, .22, skin]]);
      r.fore.add([[0, -.1, 0, .2, .22, .22, skin], [0, -.17, 0, .23, .08, .25, LEATHER, 'cloth'], [0, -.29, .02, .21, .17, .22, skin]]);
    }
    const cleaver = R.joint(b.arms[1].fore, 0, -.29, .03);
    cleaver.add([[0, 0, .06, .085, .085, .26, WOOD, 'wood'], [0, 0, -.09, .11, .11, .05, IRON, 'metal'], [0, -.09, .45, .055, .42, .52, '#b8bece', 'metal'], [0, -.31, .45, .03, .05, .53, WHITE, 'metal'], [0, .13, .45, .08, .05, .52, '#6c6878', 'metal'], [.031, .01, .6, .008, .11, .11, DARK], [-.031, .01, .6, .008, .11, .11, DARK], [0, -.2, .33, .065, .1, .12, c]]);
    // a meat hook swings from the other fist
    const hook = R.joint(b.arms[0].fore, 0, -.34, .04);
    hook.add([[0, -.06, 0, .03, .16, .03, IRON, 'metal'], [0, -.2, 0, .045, .14, .045, STEEL, 'metal'], bar(0, -.26, 0, 0, -.33, .09, .045, STEEL, 'metal'), bar(0, -.33, .09, 0, -.24, .18, .04, STEEL, 'metal')]);
    return (m, t) => {
      b.walk(m, t);
      const w = ease(clamp(m.wind)), k = m.strike, [l, r] = b.arms, br = sin(t * 2 + m.id), p = m.gait * b.pace, busy = m.wind > 0 || k > 0 ? 1 : 0;
      b.hips.rotation.z += cos(p) * .07 * m.moving;
      const wob = sin(t * 4.2 + m.id) * .008 + sin(p * 2) * .035 * m.moving + (k > 0 ? sin(k * 22) * .06 * k : 0);
      b.chest.scale.set(1 - wob * .6, 1 + wob, 1 + wob);
      // strops the cleaver on the hook while waiting
      const strop = clamp((sin(t * .7 + m.id) - .2) * 2.5) * (1 - m.moving) * (1 - busy), slide = sin(t * 10);
      r.up.rotation.set(swing(m, mix(r.up.rotation.x * .5 - .25, -.75 + slide * .12, strop), -3.1, -.7), 0, swing(m, mix(.26, -.22, strop), .45, -.1));
      r.fore.rotation.x = swing(m, mix(-.7, -1.15 - slide * .22, strop), -.85, -.1);
      l.up.rotation.x = swing(m, mix(l.up.rotation.x, -.8, strop), -1.3, .5); l.up.rotation.z = swing(m, mix(-.28, .26, strop), -.75, -.55); l.fore.rotation.x = swing(m, mix(l.fore.rotation.x, -1.1 + slide * .16, strop), -.8, -.6);
      hook.rotation.set(-(l.up.rotation.x + l.fore.rotation.x) * .7 + sin(t * 3 + m.id) * .15 + sin(p) * .3 * m.moving, 0, sin(t * 2.2) * .1);
      b.chest.rotation.x += swing(m, br * .02, -.34, .46); b.chest.rotation.y += swing(m, 0, -.5, .55);
      b.head.rotation.x += swing(m, strop * .15, -.05, -.25); b.head.rotation.y += swing(m, 0, .4, -.35); b.head.rotation.z += sin(t * 8) * .03 * strop;
      b.squat(swing(m, 0, .15, .32));
      b.legs[0].thigh.rotation.x += swing(m, 0, .15, -.5); b.legs[0].shin.rotation.x += swing(m, 0, .05, .5); b.legs[1].thigh.rotation.x += swing(m, 0, -.25, .35); b.legs[1].shin.rotation.x += swing(m, 0, .4, .1);
      b.ground(m);
      cleaver.rotation.set(swing(m, mix(-.75, -1.05, strop), -2.55, .3) - r.up.rotation.x - r.fore.rotation.x - b.chest.rotation.x - lean(m), swing(m, -strop * .5, 0, 0), 0);
    };
  }, {
    // a chop so hard it runs along the floor
    every: 7,
    act(m, ctx, p) {
      const a = aim(m, p);
      ctx.warn({ x: m.x, z: m.z, dir: a, len: 6.5, width: 1.1, time: 1, color: '#e8ecf8', dmg: 12, knock: 8 });
      ctx.emit(m.x, m.y + 1.6, m.z, ['#e8ecf8', '#ffffff'], { n: 12, speed: 3, up: 2 }); ctx.tone(260, 90, .3, 'sawtooth', .08);
    }
  });

  return A;
}
