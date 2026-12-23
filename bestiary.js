// Every creature: jointed, textured pixel models with windup, strike and recovery animation.
export function createBestiary(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, PI = Math.PI;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = out(clamp((1 - m.strike) * 3.4)), r = ease(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  const BONE = '#e8dfc4', DARK = '#17121f', IRON = '#8a8ea0', GOLD = '#d8a83a', LEATHER = '#6a4428';

  /* ---------- shared shapes: lists of [x, y, z, w, h, d, color, pattern, rx, ry, rz] ---------- */
  // a block stretched from one point to another
  const bar = (x0, y0, z0, x1, y1, z1, w, c, kind = 'plain', d = w) => {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz) || .001;
    return [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, len, d, c, kind, Math.acos(clamp(dy / len, -1, 1)), Math.atan2(dx, dz), 0];
  };
  // a rounded lump out of crossed blocks
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .68, d * .76, c, kind], [x, y, z, w * .74, h, d * .72, c, kind], [x, y, z, w * .72, h * .72, d, c, kind]];
  const both = fn => [-1, 1].flatMap(fn);
  // the engine tips a creature back as it winds up, forward as it strikes and a little as it walks
  const dip = m => m.strike > 0 ? sin(m.strike * PI) * .42 : 0;
  const lean = m => -.28 * ease(clamp(m.wind)) + dip(m) + .09 * (m.moving ?? 0);
  const busy = m => m.wind > 0 || m.strike > 0;

  /* ---------- a shared two-legged frame ---------- */
  function biped(R, o) {
    const hips = R.joint(R.root, 0, o.hip, 0);
    const legs = [-1, 1].map(s => {
      const thigh = R.joint(hips, s * o.gap, 0, 0), shin = R.joint(thigh, 0, -o.hip * .5, 0);
      return { s, thigh, shin };
    });
    const chest = R.joint(hips, 0, .06, 0), head = R.joint(chest, 0, o.neck, 0);
    const arms = [-1, 1].map(s => { const up = R.joint(chest, s * o.shoulder, o.neck - .14, 0), fore = R.joint(up, 0, -o.upper, 0); return { s, up, fore }; });
    return { hips, legs, chest, head, arms, hip: o.hip, foot: o.foot };
  }
  function walkBiped(b, m, t, o) {
    const g = m.gait * (o.pace ?? 2.3), a = m.moving;
    b.legs.forEach((l, k) => { const p = g + k * PI; l.thigh.rotation.set(sin(p) * (o.stride ?? .7) * a - (o.crouch ?? 0), 0, l.s * (o.splay ?? .03)); l.shin.rotation.x = clamp(-cos(p)) * 1.15 * a + (o.crouch ?? 0) * 2; });
    b.hips.position.set(cos(g) * .03 * a, b.hip, 0);
    b.hips.rotation.set(0, sin(g) * .12 * a, sin(g) * .04 * a);
    b.chest.rotation.set(.08 * a + sin(t * 2.2 + m.id) * .025, -sin(g) * .2 * a, -sin(g) * .06 * a);
    b.head.rotation.set(-.05 * a + sin(t * 1.3 + m.id) * .05, sin(g) * .1 * a + sin(t * .7 + m.id * 2) * .22 * (1 - a), sin(t * 1.9 + m.id) * .04);
  }
  // sink or stretch both legs, then stand the lower foot on the floor
  const squat = (b, d) => { for (const l of b.legs) { l.thigh.rotation.x -= d; l.shin.rotation.x += d * 2; } };
  const lunge = (b, m, back, hit) => { b.legs[0].thigh.rotation.x += swing(m, 0, back, -hit); b.legs[0].shin.rotation.x += swing(m, 0, .1, hit * .8); b.legs[1].thigh.rotation.x += swing(m, 0, -back, hit * .8); b.legs[1].shin.rotation.x += swing(m, 0, back + .2, .1); };
  const ground = (b, m, lift = 0) => {
    const [sole, heel, toe] = b.foot, t = b.hip * .5, slope = Math.tan(lean(m));
    let y = -9;
    for (const l of b.legs) {
      const a = l.thigh.rotation.x, c = a + l.shin.rotation.x;
      for (const z of [heel, toe]) y = max(y, t * cos(a) + sole * cos(c) + z * sin(c) + (-t * sin(a) + z * cos(c) - sole * sin(c)) * slope);
    }
    b.hips.position.y = y + lift;
  };

  const RIGS = {
    skeleton(c, extra) {
      const R = kit.rig(), b = biped(R, { foot: [.365, -.05, .26], hip: .7, gap: .14, neck: .66, shoulder: .33, upper: .32 }), archer = extra === 'archer', dim = shade(BONE, .72), rust = '#8a5a44';
      b.hips.add([[0, 0, 0, .34, .14, .2, BONE, 'bone'], [0, -.04, .11, .16, .12, .03, dim, 'bone'], [0, -.15, .1, .2, .3, .045, c, 'cloth'], [0, -.32, .1, .1, .08, .04, shade(c, .7), 'cloth'], [0, -.12, -.11, .34, .28, .04, shade(c, .7), 'cloth'], [0, .05, 0, .38, .08, .23, LEATHER, 'cloth'], [0, .05, .125, .09, .08, .02, GOLD, 'metal']]);
      for (const { thigh, shin } of b.legs) {
        thigh.add([[0, -.17, 0, .1, .36, .1, BONE, 'bone'], [0, -.34, .02, .16, .1, .16, dim, 'bone']]);
        shin.add([[0, -.15, 0, .08, .32, .08, BONE, 'bone'], [0, -.28, 0, .13, .1, .13, LEATHER, 'cloth'], [0, -.33, .08, .16, .07, .27, BONE, 'bone'], [-.04, -.34, .23, .03, .05, .06, dim, 'bone'], [.04, -.34, .23, .03, .05, .06, dim, 'bone']]);
      }
      const ribs = [[0, .28, -.06, .09, .56, .09, BONE, 'bone'], [0, .5, 0, .48, .08, .24, BONE, 'bone'], [0, .34, .12, .08, .3, .04, dim, 'bone']];
      for (let k = 0; k < 3; k++) { const y = .42 - k * .1, w = .42 - k * .05; ribs.push([0, y, .1, w, .05, .05, BONE, 'bone'], [-w / 2, y, .02, .05, .05, .2, BONE, 'bone'], [w / 2, y, .02, .05, .05, .2, BONE, 'bone']); }
      // one rusty pauldron, a strap and a ragged half-cloak
      ribs.push(...lump(-.36, .55, 0, .26, .2, .3, c, 'metal'), bar(-.4, .62, 0, -.54, .82, 0, .06, BONE, 'bone'), [.1, .3, .13, .08, .5, .02, LEATHER, 'cloth', 0, 0, .65], [-.1, .34, -.16, .36, .46, .04, c, 'cloth', .12], [-.2, .06, -.19, .12, .16, .035, shade(c, .75), 'cloth', .12]);
      if (archer) ribs.push([.14, .36, -.2, .18, .5, .14, LEATHER, 'cloth', 0, 0, -.4], ...[0, 1, 2].flatMap(k => [[.2 + k * .06, .66 + k * .02, -.2, .025, .2, .025, '#c8a878', 'wood', 0, 0, -.4], [.24 + k * .065, .75 + k * .02, -.2, .07, .08, .02, '#e84a3a', 'cloth', 0, 0, -.4]]));
      b.chest.add(ribs);
      const skull = [[0, .15, 0, .44, .34, .4, BONE, 'bone'], [0, .22, .21, .42, .07, .05, dim, 'bone'], [-.11, .12, .202, .14, .12, .02, DARK], [.11, .12, .202, .14, .12, .02, DARK], [0, .03, .21, .05, .07, .02, DARK], [-.2, 0, .1, .05, .1, .18, dim, 'bone'], [.2, 0, .1, .05, .1, .18, dim, 'bone'], ...[-.09, -.03, .03, .09].map(x => [x, -.035, .18, .04, .075, .03, '#fff8e0'])];
      if (archer) skull.push([0, .31, -.04, .52, .13, .5, c, 'cloth'], [0, .4, -.14, .34, .12, .3, shade(c, .8), 'cloth', -.3], [0, .46, -.32, .14, .1, .2, shade(c, .8), 'cloth', -.8], [0, .12, -.23, .5, .32, .1, c, 'cloth'], [-.25, .12, -.02, .07, .32, .36, c, 'cloth'], [.25, .12, -.02, .07, .32, .36, c, 'cloth'], [0, -.02, .12, .5, .05, .2, shade(c, .7), 'cloth'],
        [0, -.12, .04, .26, .07, .24, BONE, 'bone'], [0, -.09, .16, .18, .04, .03, '#fff8e0']);
      else skull.push([0, .33, -.02, .48, .1, .44, rust, 'metal'], [0, .41, -.02, .32, .08, .32, rust, 'metal'], [0, .29, .2, .08, .14, .05, rust, 'metal'], bar(.22, .34, 0, .4, .5, 0, .09, '#d8d0b8', 'bone'), bar(.4, .5, 0, .42, .66, .02, .05, '#fff8e0', 'bone'), [-.24, .34, 0, .07, .09, .09, '#5a5e70', 'metal']);
      b.head.add(skull).glow([[-.11, .12, .215, .07, .065, .01, '#ff3a3a'], [.11, .12, .215, .07, .065, .01, '#ff3a3a']]);
      const jaw = archer ? null : R.joint(b.head, 0, -.04, -.02);
      jaw?.add([[0, -.08, .06, .3, .08, .28, BONE, 'bone'], [0, -.04, .19, .2, .045, .03, '#fff8e0'], [-.14, -.03, -.02, .05, .12, .08, BONE, 'bone'], [.14, -.03, -.02, .05, .12, .08, BONE, 'bone']]);
      for (const { up, fore } of b.arms) { up.add([[0, -.16, 0, .09, .33, .09, BONE, 'bone'], [0, -.3, 0, .12, .09, .12, dim, 'bone']]); fore.add([[-.03, -.14, 0, .055, .28, .06, BONE, 'bone'], [.035, -.14, 0, .045, .28, .05, dim, 'bone'], [0, -.26, 0, .13, .09, .13, LEATHER, 'cloth'], [0, -.33, .02, .11, .09, .1, BONE, 'bone']]); }
      let hand = null;
      if (!archer) {
        hand = R.joint(b.arms[1].fore, 0, -.33, .03);
        hand.add([[0, 0, -.08, .06, .06, .18, LEATHER, 'cloth'], [0, 0, -.19, .09, .09, .07, IRON, 'metal'], [0, 0, .04, .09, .34, .08, IRON, 'metal'], [0, 0, .42, .045, .14, .68, '#d0ccc0', 'crack'], [0, -.09, .56, .04, .06, .16, '#8a6a4a', 'crack'], [0, .02, .8, .04, .11, .12, '#e8e4d8', 'metal'], [0, .03, .9, .03, .06, .09, '#ffffff', 'metal']]);
        // a round shield with a painted boss
        b.arms[0].fore.add([[-.12, -.2, .05, .07, .5, .5, c, 'wood', .785], [-.12, -.2, .05, .065, .5, .5, c, 'wood'], [-.17, -.2, .05, .04, .26, .26, BONE, 'bone', .785], [-.2, -.2, .05, .04, .13, .13, IRON, 'metal'], [-.12, .09, .05, .09, .06, .42, IRON, 'metal'], [-.12, -.49, .05, .09, .06, .42, IRON, 'metal']]);
      }
      R.done();
      return { ...R, b, jaw, hand, pose(m, t) {
        walkBiped(b, m, t, {});
        const [left, right] = b.arms, a = m.moving, s = sin(m.gait * 2.3), rattle = sin(t * 31 + m.id) * clamp(sin(t * 1.1 + m.id * 2) - .8) * (busy(m) ? 0 : 1);
        right.up.rotation.set(swing(m, -s * .5 * a - .25, -2.75, -.9), swing(m, 0, .3, -.5), swing(m, .18, .5, -.3)); right.fore.rotation.x = swing(m, -.55, -1.25, -.12);
        left.up.rotation.set(swing(m, s * .4 * a - .35, -1.15, .1), 0, swing(m, -.2, -.35, -.75)); left.fore.rotation.x = swing(m, -.95, -.8, -.6);
        b.chest.rotation.x += swing(m, 0, -.18, .34) - dip(m) * .65; b.chest.rotation.y += swing(m, 0, -.75, .85); b.chest.rotation.z += rattle * .06;
        b.head.rotation.y += swing(m, 0, .6, -.6); b.head.rotation.z += rattle * .2;
        squat(b, swing(m, 0, .12, .22)); lunge(b, m, .25, .55); ground(b, m, abs(rattle) * .02);
        // the blade is aimed in world terms so it never dips through the floor
        if (hand) hand.rotation.set(swing(m, -.35 + sin(t * 2 + m.id) * .06, -2.55, .42) - right.up.rotation.x - right.fore.rotation.x - b.chest.rotation.x - lean(m), 0, 0);
        if (jaw) jaw.rotation.x = .08 + m.wind * .45 + (m.strike > .4 ? .5 : 0) + abs(sin(t * 9 + m.id)) * .1 * a + abs(rattle) * .4;
      } };
    },
    archer(c) {
      const r = RIGS.skeleton(c, 'archer');
      const bow = new THREE.Group(); bow.position.set(0, -.33, .05); r.b.arms[0].fore.g.add(bow);
      const limb = kit.builder(2.4); limb.box(0, 0, .02, .07, .2, .1, LEATHER, 'cloth'); for (const s of [-1, 1]) limb.box(0, s * .26, -.01, .065, .34, .08, '#a86a30', 'wood', s * -.28).box(0, s * .5, -.11, .055, .22, .07, '#a86a30', 'wood', s * -.6).box(0, s * .6, -.19, .08, .08, .08, BONE, 'bone');
      limb.box(0, 0, -.19, .016, 1.18, .016, '#ffffff');
      r.meshes.push(withBase(limb.mesh(bow)));
      const arrow = kit.builder(2.4); arrow.box(0, 0, .12, .035, .035, .74, '#e8c890', 'wood').box(0, 0, .52, .09, .09, .12, '#e8ecf8', 'metal', 0, 0, .785).box(0, 0, -.22, .02, .14, .14, '#e84a3a', 'cloth').box(0, 0, -.22, .14, .02, .14, '#e84a3a', 'cloth');
      const nocked = arrow.mesh(bow); r.meshes.push(withBase(nocked));
      const base = r.pose, b = r.b;
      r.pose = (m, t) => {
        base(m, t);
        const [left, right] = b.arms, k = m.strike, w = k > 0 ? 1 - ease(clamp((1 - k - .55) / .45)) : ease(clamp(m.wind)), loose = k > 0 ? out(clamp((1 - k) * 4)) * w : 0;
        // stand tall and side-on, whatever the engine does to the body
        b.chest.rotation.x = mix(b.chest.rotation.x, -lean(m) * .85 - loose * .12, w); b.chest.rotation.y = mix(b.chest.rotation.y, .55, w);
        const level = -1.57 - b.chest.rotation.x - lean(m);
        left.up.rotation.set(mix(left.up.rotation.x, level, w), mix(0, -.5, w), mix(-.16, 0, w)); left.fore.rotation.x = mix(-.8, -.02, w); bow.rotation.set(mix(.5, 1.57, w), 0, 0);
        right.up.rotation.set(mix(right.up.rotation.x, level + .12 + loose * .1, w), mix(0, -.55 + loose * 1.3, w), mix(.18, 0, w)); right.fore.rotation.x = mix(-.55, mix(-.5 - w * 1.9, -1.2, loose), w);
        b.head.rotation.y = mix(b.head.rotation.y, -b.chest.rotation.y * .85, w); b.head.rotation.x += w * .05;
        nocked.visible = m.wind > .12 && k <= 0; nocked.position.z = -ease(clamp(m.wind)) * .2;
      };
      return r;
    },
    knight(c) {
      const R = kit.rig(), b = biped(R, { foot: [.39, -.11, .31], hip: .74, gap: .19, neck: .72, shoulder: .47, upper: .36 }), steel = '#d0d8ea', deep = '#6a7292';
      b.hips.add([[0, 0, 0, .52, .18, .34, deep, 'metal'], [0, -.16, .17, .2, .36, .05, c, 'cloth'], [0, -.33, .175, .12, .06, .04, GOLD, 'metal'], [0, -.14, -.17, .4, .3, .05, shade(c, .7), 'cloth'], [-.24, -.1, 0, .14, .24, .36, steel, 'metal', 0, 0, .2], [.24, -.1, 0, .14, .24, .36, steel, 'metal', 0, 0, -.2], [0, .1, 0, .56, .09, .37, LEATHER, 'cloth'], [0, .1, .2, .14, .11, .02, GOLD, 'metal']]);
      for (const { thigh, shin } of b.legs) {
        thigh.add([[0, -.18, 0, .2, .4, .22, deep, 'cloth'], [0, -.16, .09, .22, .3, .08, steel, 'metal']]);
        shin.add([[0, .01, .09, .19, .16, .1, GOLD, 'metal'], [0, -.16, 0, .21, .34, .23, steel, 'metal'], [0, -.33, .08, .25, .12, .38, deep, 'metal'], [0, -.31, .27, .18, .08, .05, steel, 'metal']]);
      }
      b.chest.add([[0, .34, 0, .66, .5, .42, steel, 'metal'], [0, .1, 0, .54, .14, .36, deep, 'metal'], [0, .4, .23, .5, .34, .05, shade(steel, 1.08), 'metal'], [0, .32, .265, .18, .42, .02, c, 'cloth'], [0, .46, .28, .12, .12, .02, GOLD, 'metal', 0, 0, .785], [0, .62, 0, .4, .1, .36, deep, 'metal']]);
      for (const s of [-1, 1]) b.chest.add([...lump(s * .5, .6, 0, .36, .26, .44, steel, 'metal'), [s * .55, .46, 0, .26, .1, .38, deep, 'metal', 0, 0, s * -.35], bar(s * .52, .68, 0, s * .66, .9, 0, .09, GOLD, 'metal'), [s * .47, .72, 0, .24, .05, .46, GOLD, 'metal', 0, 0, s * -.2]]);
      b.head.add([[0, .18, 0, .44, .42, .44, steel, 'metal'], [0, .42, 0, .34, .1, .36, steel, 'metal'], [0, .21, .232, .36, .08, .02, DARK], [0, .07, .232, .06, .2, .02, DARK], [0, .29, .24, .48, .06, .03, GOLD, 'metal'], [-.23, .1, 0, .06, .26, .3, deep, 'metal'], [.23, .1, 0, .06, .26, .3, deep, 'metal'], [0, .47, 0, .09, .08, .42, GOLD, 'metal'], [-.095, .21, .244, .09, .055, .012, '#ffb02e'], [.095, .21, .244, .09, .055, .012, '#ffb02e'],
        // a tall plume
        bar(0, .48, .1, 0, .76, -.02, .13, c, 'fur'), bar(0, .74, 0, 0, .74, -.3, .14, c, 'fur'), bar(0, .74, -.28, 0, .5, -.46, .12, shade(c, .8), 'fur')]);
      const cape = R.joint(b.chest, 0, .6, -.23), tail = R.joint(cape, 0, -.46, 0);
      cape.add([[0, -.23, -.02, .66, .48, .05, c, 'cloth'], [0, -.04, -.03, .7, .07, .08, GOLD, 'metal']]); tail.add([[0, -.18, -.02, .76, .38, .05, c, 'cloth'], [-.22, -.4, -.02, .22, .12, .05, c, 'cloth'], [.24, -.38, -.02, .2, .09, .05, c, 'cloth']]);
      for (const { up, fore } of b.arms) { up.add([[0, -.18, 0, .18, .36, .2, deep, 'cloth'], [0, -.1, 0, .22, .16, .24, steel, 'metal'], [0, -.36, 0, .21, .12, .22, GOLD, 'metal']]); fore.add([[0, -.16, 0, .2, .28, .22, steel, 'metal'], [0, -.34, 0, .19, .14, .2, deep, 'metal']]); }
      b.arms[0].fore.add([[-.16, -.18, .12, .1, .86, .6, c, 'metal'], [-.215, -.18, .12, .02, .7, .46, shade(c, 1.3), 'metal'], [-.23, -.12, .12, .02, .34, .11, GOLD, 'metal'], [-.23, -.1, .12, .02, .11, .36, GOLD, 'metal'], [-.16, .27, .12, .12, .08, .66, steel, 'metal'], [-.16, -.66, .12, .11, .14, .34, steel, 'metal']]);
      const hand = R.joint(b.arms[1].fore, 0, -.36, .03);
      hand.add([[0, 0, -.1, .07, .07, .26, LEATHER, 'cloth'], [0, 0, -.26, .12, .12, .09, GOLD, 'metal', 0, 0, .785], [0, 0, .06, .1, .46, .09, GOLD, 'metal'], [0, 0, .62, .05, .19, 1.02, '#eef4ff', 'metal'], [0, 0, .58, .065, .045, .84, deep, 'metal'], [0, 0, 1.18, .045, .13, .12, '#eef4ff', 'metal'], [0, 0, 1.28, .035, .06, .1, '#ffffff', 'metal']]);
      R.done();
      return { ...R, pose(m, t) {
        walkBiped(b, m, t, { pace: 2, stride: .6 });
        const [left, right] = b.arms, br = sin(t * 2 + m.id);
        left.up.rotation.set(m.stun > 0 ? .1 : swing(m, -.55, -1.05, -.15), swing(m, .3, .5, 0), swing(m, -.16, -.1, -.7)); left.fore.rotation.x = swing(m, -.75, -.7, -.5);
        right.up.rotation.set(swing(m, -.3 + br * .04, -2.85, -.95), swing(m, 0, .5, -.65), swing(m, .2, .65, -.35)); right.fore.rotation.x = swing(m, -.7, -1.2, -.1);
        b.chest.rotation.x += swing(m, br * .02, -.2, .32) - dip(m) * .65; b.chest.rotation.y += swing(m, 0, -.8, .8); b.head.rotation.y += swing(m, 0, .65, -.6);
        squat(b, swing(m, 0, .14, .24)); lunge(b, m, .25, .6); ground(b, m);
        hand.rotation.set(swing(m, -.6 + br * .05, -2.6, .38) - right.up.rotation.x - right.fore.rotation.x - b.chest.rotation.x - lean(m), 0, 0);
        cape.rotation.x = .14 + m.moving * .55 + sin(t * 5 + m.id) * .05 + swing(m, 0, -.1, .5); cape.rotation.y = -b.chest.rotation.y * .3; tail.rotation.x = .08 + m.moving * .35 + sin(t * 6.5 + m.id) * .12 + swing(m, 0, .1, .4);
      } };
    },
    brute(c) {
      const R = kit.rig(), b = biped(R, { foot: [.53, -.2, .52], hip: 1, gap: .34, neck: 1.06, shoulder: .86, upper: .6 }), skin = tint(c, '#d89878', .3), deep = shade(skin, .7), pale = tint(c, '#ffe0c0', .55), horn = '#f4e8c8';
      b.hips.add([[0, .02, 0, .9, .36, .6, deep], [0, -.3, .31, .44, .5, .08, LEATHER, 'fur'], [0, -.54, .32, .22, .1, .06, GOLD, 'metal'], [0, -.26, -.3, .66, .42, .08, LEATHER, 'fur'], [0, .16, 0, .98, .16, .66, '#3a2a1c', 'cloth'],
        // a belt of skulls
        ...[-.3, 0, .3].flatMap(x => [[x, .15, .37, .2, .2, .1, BONE, 'bone'], [x - .045, .17, .425, .05, .06, .01, DARK], [x + .045, .17, .425, .05, .06, .01, DARK], [x, .08, .425, .09, .035, .01, DARK]])]);
      for (const { thigh, shin } of b.legs) { thigh.add([[0, -.24, 0, .42, .56, .46, skin]]); shin.add([[0, -.2, 0, .36, .42, .4, deep], [0, -.22, 0, .42, .18, .46, IRON, 'metal'], [0, -.45, .12, .48, .16, .66, '#4a3a3a', 'metal'], [-.14, -.47, .47, .11, .11, .11, horn, 'bone'], [.02, -.47, .47, .11, .11, .11, horn, 'bone'], [.17, -.47, .46, .1, .1, .1, horn, 'bone']]); }
      b.chest.add([[0, .32, 0, 1.06, .56, .68, skin], ...lump(0, .78, -.02, 1.5, .66, .86, skin), [0, .3, .36, .72, .44, .1, pale], [0, .3, .42, .09, .09, .03, deep], [-.32, .78, .41, .54, .36, .08, pale], [.32, .78, .41, .54, .36, .08, pale], [0, 1.08, -.14, .9, .22, .6, deep],
        [0, .55, .47, .14, 1.1, .04, LEATHER, 'cloth', 0, 0, .7], [0, .55, .495, .24, .24, .04, GOLD, 'metal', 0, 0, .785], [0, .55, .52, .1, .1, .02, '#ff4a3a', 'plain', 0, 0, .785],
        ...both(s => [...lump(s * .84, 1.08, 0, .66, .42, .78, '#56505e', 'metal'), [s * .9, .9, 0, .5, .12, .66, GOLD, 'metal', 0, 0, s * -.4], bar(s * .86, 1.22, .14, s * 1.16, 1.62, .18, .17, horn, 'bone'), bar(s * 1.16, 1.62, .18, s * 1.2, 1.84, .24, .09, '#fff8e8', 'bone'), bar(s * .84, 1.22, -.22, s * 1.06, 1.5, -.34, .13, horn, 'bone')])]);
      b.head.add([[0, .2, .18, .58, .48, .52, skin], [0, .37, .4, .66, .13, .2, deep], [0, .05, .46, .52, .2, .14, deep], [0, .22, .49, .2, .18, .12, pale], [-.06, .19, .555, .05, .06, .01, DARK], [.06, .19, .555, .05, .06, .01, DARK],
        [0, .46, .14, .62, .09, .48, GOLD, 'metal'], ...[-.22, 0, .22].map((x, k) => [x, .57 + (k === 1 ? .05 : 0), .36, .1, .16 + (k === 1 ? .08 : 0), .08, GOLD, 'metal']), [0, .47, .39, .1, .09, .02, '#ff4a3a'],
        ...both(s => [bar(s * .29, .34, .12, s * .6, .44, .12, .17, horn, 'bone'), bar(s * .6, .44, .12, s * .72, .76, .2, .12, horn, 'bone'), bar(s * .72, .76, .2, s * .66, .92, .28, .07, '#8a6a50', 'bone'), bar(s * .3, .18, .08, s * .46, .12, .02, .11, skin)])])
        .glow([[-.16, .29, .49, .12, .075, .02, '#ffd23d'], [.16, .29, .49, .12, .075, .02, '#ffd23d']]);
      const jaw = R.joint(b.head, 0, -.02, .14); jaw.add([[0, -.09, .2, .56, .16, .48, deep], [-.19, .06, .42, .09, .22, .09, horn, 'bone', -.2], [.19, .06, .42, .09, .22, .09, horn, 'bone', -.2], [-.07, .01, .42, .06, .07, .05, horn, 'bone'], [.07, .01, .42, .06, .07, .05, horn, 'bone'], [0, -.005, .3, .34, .02, .24, '#8a1f2a']]);
      for (const { up, fore } of b.arms) { up.add([...lump(0, -.22, 0, .46, .62, .48, skin), [0, -.5, 0, .44, .14, .46, LEATHER, 'cloth']]); fore.add([[0, -.24, 0, .44, .52, .46, deep], [0, -.34, 0, .54, .26, .56, IRON, 'metal'], [0, -.34, .29, .14, .14, .04, GOLD, 'metal', 0, 0, .785], [0, -.63, .03, .46, .32, .44, skin], [-.13, -.66, .28, .11, .15, .1, pale], [.02, -.66, .28, .11, .15, .1, pale], [.16, -.66, .27, .1, .14, .09, pale]]); }
      // his banner: the thing you see across the whole floor
      const banner = R.joint(b.chest, -.24, .9, -.46);
      banner.add([bar(0, -.3, 0, 0, 1.2, -.08, .09, '#5a3a1c', 'wood'), [.34, .86, -.08, .64, .54, .04, c, 'cloth'], [.34, 1.16, -.08, .72, .07, .07, GOLD, 'metal'], [.18, .54, -.08, .2, .16, .035, c, 'cloth'], [.52, .52, -.08, .18, .2, .035, c, 'cloth'], [.34, .90, -.05, .24, .2, .02, BONE, 'bone'], [.34, .76, -.05, .13, .09, .02, BONE, 'bone'], [.28, .92, -.038, .06, .06, .01, DARK], [.4, .92, -.038, .06, .06, .01, DARK], [0, 1.30, -.08, .18, .18, .18, BONE, 'bone'], [-.04, 1.31, .015, .045, .05, .01, DARK], [.05, 1.31, .015, .045, .05, .01, DARK]]);
      const club = R.joint(b.arms[1].fore, 0, -.62, .05);
      club.add([[0, 0, .1, .18, .18, .7, '#8a5a2c', 'wood'], [0, 0, .76, .28, .28, .7, '#8a5a2c', 'bark'], [0, 0, 1.34, .54, .54, .6, '#a06a38', 'bark'], [0, 0, 1.12, .58, .58, .11, '#c8ccd8', 'metal'], [0, 0, 1.56, .58, .58, .11, '#c8ccd8', 'metal'], [0, 0, -.28, .24, .24, .12, GOLD, 'metal'],
        ...[0, 1, 2, 3, 4, 5].map(k => { const a = k * 1.047; return bar(sin(a) * .24, cos(a) * .24, 1.34 + (k % 2) * .14 - .07, sin(a) * .5, cos(a) * .5, 1.34 + (k % 2) * .14 - .07, .1, '#eef4ff', 'metal'); })]);
      R.done();
      return { ...R, pose(m, t) {
        walkBiped(b, m, t, { pace: 1.5, stride: .55, crouch: .12, splay: .06 });
        const [left, right] = b.arms, br = sin(t * 2.4 + m.id), a = m.moving, s = sin(m.gait * 1.5), w = ease(clamp(m.wind));
        // club rests on the shoulder, goes up over the head, and comes down like a felled tree
        right.up.rotation.set(swing(m, -.55 - s * .12 * a + br * .03, -2.9, -1.05), 0, swing(m, .32, .05, -.3)); right.fore.rotation.x = swing(m, -1.55, -.75, -.1);
        left.up.rotation.set(swing(m, s * .5 * a - .15, -2.75, -1), 0, swing(m, -.3 - br * .05, .12, .34)); left.fore.rotation.x = swing(m, -.45, -.75, -.25);
        b.chest.rotation.x += swing(m, .1 + br * .03, -.34, .4) - dip(m) * .6; b.chest.rotation.y += swing(m, 0, -.15, .12);
        b.head.rotation.x += swing(m, -.08, -.22, .06);
        squat(b, swing(m, 0, -.1, .34)); ground(b, m);
        club.rotation.set(swing(m, -2.45 + br * .03 + s * .05 * a, -2.75, .34) - right.up.rotation.x - right.fore.rotation.x - b.chest.rotation.x - lean(m), 0, 0);
        jaw.rotation.x = .1 + w * .65 + (m.strike > .3 ? .45 : 0) + clamp(sin(t * .9 + m.id) - .9) * 3;
        banner.rotation.set(-b.chest.rotation.x * .5 - .1 + sin(t * 2.1 + m.id) * .04 + swing(m, 0, .2, -.3), sin(t * 3 + m.id) * .12 + s * .2 * a, sin(t * 2.6) * .05 + s * .08 * a);
      } };
    },
    slime(c) {
      const R = kit.rig(), body = R.joint(R.root), light = tint(c, '#ffffff', .4), dark = shade(c, .62), foot = R.joint(body), mid = R.joint(body), top = R.joint(mid, 0, .56, -.02);
      foot.add([[0, .07, 0, 1.18, .14, .9, dark], [0, .075, 0, .9, .15, 1.18, dark], ...[[.56, .42, .16], [-.6, .24, .2], [-.34, -.56, .18], [.5, -.46, .13], [.14, .64, .11], [-.74, -.1, .1]].map(([x, z, s]) => [x, s * .35, z, s, s * .7, s, c])]);
      mid.add([...lump(0, .36, 0, 1.08, .62, 1, c), [0, .12, 0, 1.04, .14, .96, c], [0, .2, .49, .52, .14, .02, light], [-.34, .3, .462, .13, .07, .02, '#ff8ab8'], [.34, .3, .462, .13, .07, .02, '#ff8ab8'],
        // things it has not finished digesting
        bar(.42, .46, -.06, .78, .66, -.12, .07, LEATHER, 'cloth'), bar(.66, .54, -.1, .72, .66, -.11, .2, GOLD, 'metal'), [.82, .69, -.13, .1, .1, .1, GOLD, 'metal']])
        .glow([[-.4, .58, .366, .15, .06, .02, light], [-.5, .46, .37, .06, .11, .02, light], [.55, .26, .16, .02, .13, .07, light]]);
      top.add([...lump(0, .1, 0, .74, .42, .68, c), ...lump(.02, .32, -.02, .4, .22, .38, c),
        // a knight's skull and a bone, bobbing on top
        ...lump(-.2, .34, .08, .28, .26, .26, BONE, 'bone'), [-.26, .35, .212, .07, .08, .01, DARK], [-.14, .35, .212, .07, .08, .01, DARK], [-.2, .24, .2, .1, .03, .01, DARK], [-.2, .49, .06, .32, .07, .3, IRON, 'metal', 0, 0, .18], [-.2, .56, .05, .1, .1, .1, '#e84a3a', 'cloth', 0, 0, .3],
        bar(.14, .34, -.06, .34, .62, -.1, .07, BONE, 'bone'), [.36, .64, -.1, .15, .1, .11, BONE, 'bone', 0, 0, -.9]])
        .glow([[.2, .26, .262, .09, .06, .02, '#ffffff'], [.29, .16, .27, .04, .04, .02, '#ffffff'], [.1, .44, .1, .12, .02, .08, light]]);
      const eyes = R.joint(mid, 0, .5, .5);
      eyes.add([...both(s => [[s * .2, 0, 0, .25, .26, .04, '#ffffff'], [s * .19, -.02, .024, .12, .16, .02, '#10131f'], [s * .21, .13, .03, .28, .07, .05, dark, 'plain', 0, 0, s * .28]])]).glow([[-.15, .03, .04, .045, .055, .01, '#ffffff'], [.23, .03, .04, .045, .055, .01, '#ffffff']]);
      const mouth = R.joint(mid, 0, .29, .505);
      mouth.add([[0, -.04, 0, .46, .15, .02, '#3a0c28'], [0, -.085, .012, .24, .06, .02, '#ff6a8a'], ...[-.16, -.055, .055, .16].map((x, k) => [x, .018, .016, .07, .07 + (k % 3 ? 0 : .025), .02, '#fff8e8', 'bone']), [-.1, -.105, .016, .06, .05, .02, '#fff8e8'], [.1, -.105, .016, .06, .05, .02, '#fff8e8']]);
      R.done();
      return { ...R, pose(m, t) {
        const a = m.moving, p = m.gait * 1.35, h = abs(sin(p)) * a, land = (1 - abs(sin(p))) * a, w = ease(clamp(m.wind)), k = m.strike, age = 1 - k;
        const leap = k > 0 ? sin(clamp(age / .45) * PI) : 0, ring = k > 0 && age > .45 ? sin((age - .45) * 26) * (1 - age) * 1.6 : 0;
        const br = sin(t * 3.4 + m.id);
        const sq = w * .34 + land * land * .26 - h * .16 + br * .035 - leap * .34 + ring * .3 + (w > .6 ? sin(t * 40) * .02 : 0);
        body.position.set(0, h * .55 + leap * .42, leap * .5 - w * .1); body.scale.set(1 + sq * .8, 1 - sq, 1 + sq * .8);
        body.rotation.set(leap * .2 - h * .12 * cos(p) - lean(m) * .9, 0, sin(t * 2.3 + m.id) * .035);
        foot.scale.set(1 + land * .08 + w * .06 - leap * .18, 1, 1 + land * .08 + w * .06 - leap * .18);
        // the top lags a beat behind, like jelly
        const lag = sin(p * 2 - 2.2) * .07 * a + sin(t * 3.4 + m.id - 1.3) * .03 + ring * .12;
        top.position.set(sin(t * 2.3 + m.id - 1) * .05, .56 + lag + leap * .08 - w * .07, -.02 - leap * .08 + w * .02);
        top.rotation.set(-leap * .25 + w * .18 + sin(p - 1) * .12 * a, sin(t * .9 + m.id) * .2, -sin(t * 2.3 + m.id - 1) * .08 - ring * .15);
        top.scale.set(1 - lag, 1 + lag * 1.6, 1 - lag);
        const blink = !busy(m) && (t * .7 + m.id * .37) % 2.6 < .12;
        eyes.scale.set(1 + leap * .15, blink || m.stun > 0 ? .14 : 1 - w * .42 + leap * .2, 1);
        mouth.scale.set(1 + w * .25 + leap * .5, .6 + w * .75 + leap * 2.1 + clamp(br - .7) * a, 1); mouth.position.y = .29 - leap * .02;
      } };
    },
    bat(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, 1.2, 0), dark = shade(c, .7), fur = tint(c, '#d8a0d0', .22), web = tint(c, '#ff4a8a', .42), bone = tint(c, '#fff0ff', .55);
      body.add([...lump(0, -.02, 0, .44, .46, .36, fur, 'fur'), [0, -.06, .18, .26, .28, .05, tint(c, '#ffe0f0', .6), 'fur'], [0, -.27, -.06, .22, .14, .2, dark, 'fur'], bar(0, -.3, -.1, 0, -.42, -.3, .05, dark),
        ...both(s => [bar(s * .09, -.2, .02, s * .12, -.42, .06, .06, dark), ...[-.035, .035].map(x => bar(s * .12 + x, -.41, .06, s * .12 + x, -.47, .15, .03, '#fff0d0', 'bone'))])]);
      const head = R.joint(body, 0, .24, .1);
      head.add([...lump(0, .1, 0, .46, .38, .34, fur, 'fur'), [0, .04, .18, .14, .09, .07, bone], [0, .1, .2, .07, .12, .04, web], [-.035, .045, .218, .03, .03, .01, DARK], [.035, .045, .218, .03, .03, .01, DARK],
        ...both(s => [bar(s * .13, .24, -.02, s * .32, .53, -.06, .17, dark, 'fur', .07), bar(s * .15, .27, .02, s * .28, .47, -.02, .09, '#ff8ab0', 'plain', .03), [s * .12, .2, .165, .18, .06, .05, dark, 'fur', 0, 0, s * .4], [s * .07, -.05, .175, .045, .12, .04, '#ffffff']])])
        .glow([[-.12, .13, .175, .12, .11, .02, '#ffd23d'], [.12, .13, .175, .12, .11, .02, '#ffd23d'], [-.11, .12, .19, .035, .09, .01, '#ff3a2a'], [.11, .12, .19, .035, .09, .01, '#ff3a2a']]);
      const jaw = R.joint(head, 0, -.02, .06);
      jaw.add([[0, -.06, .06, .24, .07, .18, fur, 'fur'], [0, -.022, .07, .18, .016, .15, '#e83a5a'], [-.06, .005, .13, .035, .08, .03, '#ffffff'], [.06, .005, .13, .035, .08, .03, '#ffffff']]);
      const wings = [-1, 1].map(s => {
        const a = R.joint(body, s * .18, .1, -.05), tip = R.joint(a, s * .56, .04, 0);
        a.add([bar(0, 0, .03, s * .56, .04, .05, .09, bone, 'bone'), [s * .28, 0, -.13, .56, .025, .3, web, 'cloth'], [s * .14, -.006, -.32, .24, .02, .14, web, 'cloth'], [s * .44, -.006, -.3, .14, .02, .1, web, 'cloth'], bar(s * .56, .04, .05, s * .6, .14, .12, .045, '#fff0d0', 'bone')]);
        // three long fingers with scalloped skin between them
        tip.add([bar(0, 0, .03, s * .62, .02, .02, .065, bone, 'bone'), bar(0, 0, 0, s * .5, 0, -.36, .045, bone, 'bone'), bar(0, 0, 0, s * .2, 0, -.44, .04, bone, 'bone'),
          [s * .22, -.008, -.1, .44, .02, .24, web, 'cloth'], [s * .46, -.012, -.08, .18, .018, .2, web, 'cloth'], [s * .1, -.014, -.28, .2, .016, .18, web, 'cloth'], [s * .34, -.016, -.23, .18, .015, .14, web, 'cloth'], [s * .58, -.018, -.05, .1, .014, .09, web, 'cloth']]);
        return { a, tip, s };
      });
      R.done();
      return { ...R, pose(m, t) {
        const w = ease(clamp(m.wind)), k = m.strike, rate = 13 + w * 9, f = sin(t * rate + m.id), f2 = sin(t * rate + m.id - 1.3);
        const bite = k > 0 ? out(clamp((1 - k) * 3.2)) * (1 - ease(clamp((1 - k - .45) / .55))) : 0;
        for (const q of wings) {
          // high and wide before the dive, swept back through it, flared to brake
          q.a.rotation.set(swing(m, 0, -.5, -.15), q.s * swing(m, .05, -.25, .9), q.s * swing(m, f * .6 + .12, .95 + f * .1, -.12));
          q.tip.rotation.set(0, q.s * swing(m, 0, -.1, .75), q.s * swing(m, f2 * .7, .35 + f2 * .15, -.35));
        }
        body.position.set(sin(t * 2.1 + m.id) * .06, 1.15 + sin(t * 3 + m.id) * .09 - f * .07 + swing(m, 0, .42, -.5), swing(m, 0, -.34, .55));
        body.rotation.set(.16 * m.moving + swing(m, .05, -.42, .42), 0, sin(t * 1.7 + m.id) * .08);
        head.rotation.set(-body.rotation.x * .6 - lean(m) * .5 + bite * .15, sin(t * 1.1 + m.id) * .25 * (1 - w), sin(t * 2.6) * .08);
        jaw.rotation.x = .12 + abs(sin(t * 5 + m.id)) * .12 + w * .7 + (k > .55 ? .85 : bite * .1);
      } };
    },
    boar(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, .82, 0), hide = tint(c, '#d89a60', .22), dark = shade(c, .55), belly = tint(c, '#f4d8a8', .55), mane = '#2a1a18', tip = '#ff8a3a', tusk = '#fff3d0';
      body.add([...lump(0, .08, .16, .9, .82, .64, hide, 'fur'), ...lump(0, -.04, -.34, .64, .56, .56, hide, 'fur'), [0, -.32, .08, .5, .12, .7, belly, 'fur'],
        ...[0, 1, 2, 3, 4, 5, 6].flatMap(k => { const z = .44 - k * .15, y = .46 - (k > 2 ? (k - 2) * .07 : 0), h = .34 - abs(k - 1) * .035; return [bar(0, y, z, 0, y + h, z - h * .7, .11, mane, 'fur'), bar(0, y + h * .8, z - h * .56, 0, y + h * 1.12, z - h * .8, .06, tip, 'fur')]; }),
        // war paint, an iron strap and an old arrow
        ...both(s => [[s * .452, .16, .2, .012, .34, .08, '#e8e0d0', 'plain', .5], [s * .452, .12, .02, .012, .34, .08, '#d8362c', 'plain', .5], [s * .325, -.02, -.36, .012, .26, .07, '#e8e0d0', 'plain', .5]]), [0, .08, -.08, .93, .1, .1, '#4a3426', 'cloth'], [0, .46, -.08, .8, .08, .1, '#4a3426', 'cloth'],
        bar(.3, .36, -.1, .58, .7, -.3, .045, '#c8a878', 'wood'), bar(.52, .63, -.26, .62, .78, -.35, .13, '#d8362c', 'cloth', .02)]);
      const head = R.joint(body, 0, .06, .48);
      head.add([...lump(0, .02, .13, .6, .56, .42, hide, 'fur'), [0, -.08, .42, .38, .32, .3, hide, 'fur'], [0, .06, .48, .2, .08, .26, dark, 'fur'], [0, -.08, .61, .36, .28, .09, '#f09a9a'], [-.08, -.07, .66, .075, .1, .012, DARK], [.08, -.07, .66, .075, .1, .012, DARK], [0, .25, .3, .52, .12, .14, dark, 'fur'],
        ...both(s => [bar(s * .19, -.15, .4, s * .42, -.13, .58, .12, tusk, 'bone'), bar(s * .42, -.13, .58, s * .46, .08, .66, .095, tusk, 'bone'), bar(s * .46, .08, .66, s * .4, .26, .62, .06, '#ffffff', 'bone'), bar(s * .22, .24, .02, s * .46, .5, -.1, .17, dark, 'fur', .07), bar(s * .25, .27, .05, s * .4, .44, -.04, .08, '#f09a9a', 'plain', .03)]), [0, -.06, .645, .34, .03, .02, GOLD, 'metal']])
        .glow([[-.17, .14, .345, .12, .08, .02, '#ffcc2a'], [.17, .14, .345, .12, .08, .02, '#ffcc2a']]);
      const jaw = R.joint(head, 0, -.19, .2); jaw.add([[0, -.04, .2, .3, .09, .34, dark, 'fur'], [0, .012, .22, .22, .016, .28, '#c84a5a'], ...both(s => [bar(s * .1, 0, .34, s * .15, .13, .38, .055, tusk, 'bone')])]);
      const tail = R.joint(body, 0, .08, -.62); tail.add([bar(0, 0, 0, 0, .08, -.17, .07, hide, 'fur'), bar(0, .08, -.17, 0, -.04, -.27, .055, hide, 'fur'), bar(0, -.04, -.27, 0, -.16, -.3, .13, mane, 'fur')]);
      const legs = [[-.31, .28], [.31, .28], [-.26, -.42], [.26, -.42]].map(([x, z], k) => {
        const front = k < 2, hip = R.joint(body, x, -.22, z), knee = R.joint(hip, 0, -.28, 0);
        hip.add([[0, -.12, 0, front ? .27 : .24, .36, front ? .3 : .28, dark, 'fur']]);
        knee.add([[0, -.1, 0, .16, .22, .18, dark, 'fur'], [0, -.19, 0, .19, .08, .21, belly, 'fur'], [0, -.27, .03, .2, .1, .24, '#1c1210', 'bone']]);
        return { hip, knee, front, k };
      });
      const snort = R.joint(head, 0, -.1, .66);
      snort.glow(both(s => [[s * .14, -.02, .08, .09, .08, .09, '#f4f0ff', 'plain', .6, .6], [s * .24, -.08, .18, .13, .11, .12, '#cfc8e0', 'plain', .3, .9]]));
      R.done();
      return { ...R, pose(m, t) {
        const charging = m.charging > 0, run = charging ? 1 : m.moving, g = m.gait * (charging ? 1.9 : 3), w = ease(clamp(m.wind)), k = m.strike, br = sin(t * 2.4 + m.id);
        const toss = k > 0 && !charging ? swing({ wind: 0, strike: k }, 0, 0, 1) : 0;
        legs.forEach(l => {
          // a trot, or a flat-out gallop when charging
          const q = g + (charging ? (l.front ? 0 : 2.3) + (l.k % 2) * .35 : (l.k === 0 || l.k === 3 ? 0 : PI));
          let a = sin(q) * (charging ? .95 : .55) * run, b = max(0, -cos(q)) * 1.2 * run;
          if (w > 0 && k <= 0) { if (l.k === 0) { const paw = sin(t * 14); a += w * (-.55 + paw * .6); b += w * (1 - paw * .5); } else if (l.front) { a += w * .15; } else { a -= w * .45; b += w * .5; } }
          if (toss) a += toss * (l.front ? -.55 : .6);
          l.hip.rotation.x = a; l.knee.rotation.x = b;
        });
        body.position.set(w > 0 ? sin(t * 55) * .03 * w : 0, .82 + abs(sin(g)) * .08 * run + br * .008 + toss * .12, -w * .14 + toss * .16);
        body.rotation.set(w * .1 + (charging ? sin(g) * .14 + .04 : 0) - toss * .28 - lean(m) * .45, 0, sin(g) * .04 * run);
        // head down before the rush, then ripped upward to gore
        head.rotation.set(w * .48 + (charging ? .36 : 0) - toss * .75 + br * .05 * (1 - run) + sin(t * .9 + m.id) * .12 * (1 - run) * (1 - w), sin(t * .8 + m.id) * .25 * (1 - run) * (1 - w), sin(g) * .06 * run);
        jaw.rotation.x = .06 + max(0, br) * .06 + w * .3 + (k > .3 ? .4 : 0) + clamp(sin(t * 1.3 + m.id) - .85) * 2;
        tail.rotation.set(run * .5 + w * .7, sin(t * (w > 0 ? 22 : 9) + m.id) * .5, 0);
        const huff = sin(t * (w > 0 ? 11 : 2.6) + m.id);
        snort.visible = w > 0 || charging ? huff > -.3 : huff > .9; snort.scale.setScalar(.6 + max(0, huff) * (.4 + w * .6));
      } };
    },
    spider(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, .56, 0), hide = tint(c, '#d8a0ff', .46), dark = shade(hide, .7), band = tint(c, '#ffe0ff', .7), mark = '#ffb02e', fang = '#fff3d0';
      body.add([...lump(0, 0, .14, .52, .32, .48, hide, 'fur'), ...lump(0, .15, .18, .34, .2, .3, hide, 'fur'), [0, -.14, .08, .34, .08, .36, dark, 'fur'], ...both(s => [bar(s * .15, .02, .34, s * .26, -.12, .56, .08, band, 'fur'), [s * .26, -.14, .58, .09, .09, .09, dark]])])
        .glow([...both(s => [[s * .095, .11, .385, .13, .12, .02, '#ff2a3d'], [s * .085, .13, .398, .04, .04, .01, '#ffffff'], [s * .215, .1, .34, .07, .07, .02, '#ff7a3d'], [s * .08, .235, .332, .055, .055, .02, '#ff7a3d'], [s * .2, .2, .3, .045, .045, .02, '#ff7a3d']])]);
      const rump = R.joint(body, 0, .08, -.12);
      rump.add([...lump(0, .16, -.34, .74, .62, .72, hide, 'fur'), [0, .03, -.02, .16, .14, .16, dark], [0, .1, -.72, .16, .16, .14, dark, 'fur'], [0, .04, -.82, .08, .08, .1, fang, 'bone'],
        // an hourglass you cannot miss
        [0, .475, -.19, .3, .02, .1, mark], [0, .476, -.28, .12, .02, .1, mark], [0, .475, -.37, .06, .02, .1, mark], [0, .476, -.46, .14, .02, .1, mark], [0, .475, -.55, .26, .02, .1, mark], ...both(s => [[s * .372, .2, -.24, .02, .12, .12, band], [s * .372, .12, -.46, .02, .1, .1, band]]), ...[0, 1, 2, 3].map(k => bar((k % 2 ? .18 : -.18), .42, -.2 - k * .13, (k % 2 ? .27 : -.27), .57, -.24 - k * .13, .035, dark, 'fur'))]);
      const fangs = [-1, 1].map(s => { const f = R.joint(body, s * .11, -.06, .37); f.add([[0, -.05, .04, .14, .18, .13, dark, 'fur'], bar(0, -.13, .07, s * -.02, -.25, .11, .065, fang, 'bone'), bar(s * -.02, -.25, .11, s * -.06, -.29, .08, .04, '#ff5a7a', 'bone')]); return f; });
      const legs = [0, 1, 2, 3, 4, 5, 6, 7].map(k => {
        const s = k % 2 ? 1 : -1, row = k >> 1, hip = R.joint(body, s * .23, -.02, .3 - row * .17), front = row === 0;
        // knees high above the back, needle feet on the floor
        hip.add([bar(0, 0, 0, s * .29, .32, 0, .11, hide, 'fur'), [s * .29, .32, 0, .12, .12, .12, band], bar(s * .29, .32, 0, s * .55, -.06, 0, .085, hide, 'fur'), bar(s * .55, -.06, 0, s * .62, -.52, 0, .06, front ? band : dark, 'fur'), [s * .622, -.53, 0, .065, .08, .075, band, 'bone']]);
        return { hip, s, row, turn: s * [-.72, -.22, .28, .8][row] };
      });
      R.done();
      return { ...R, pose(m, t) {
        const a = m.moving, w = ease(clamp(m.wind)), k = m.strike, air = m.leap > 0 ? 1 : 0, u = clamp(1 - m.leap / .45), br = sin(t * 3 + m.id);
        const up = air ? sin(u * PI) * 1.5 : 0, slam = k > 0 ? out(clamp((1 - k) * 3.2)) * (1 - ease(clamp((1 - k - .45) / .55))) : 0;
        const y = -w * .06 + br * .022 + abs(sin(m.gait * 6)) * .035 * a - slam * .12 * (1 - air);
        body.position.set(0, .56 + y + up, -w * .12 + slam * .26);
        body.rotation.set(air ? .2 - (1 - u) * .45 - lean(m) : -w * .1 + slam * .1 - lean(m), sin(m.gait * 6) * .08 * a, sin(t * 1.7 + m.id) * .025);
        legs.forEach((l, n) => {
          const p = m.gait * 6 + ((l.row + (l.s > 0 ? 1 : 0)) % 2) * PI, lift = max(0, sin(p)) * a;
          let turn = l.turn + l.s * cos(p) * .34 * a, raise = lift * .5 - y * 1.1 + sin(t * 2.4 + n * 1.7) * .02;
          if (air) { turn = l.turn * 1.5; raise = l.row < 2 ? .8 - u * .6 : .35 + u * .2; }
          else if (l.row === 0) { raise += swing(m, 0, 1.15 + sin(t * 19 + l.s * 2) * .18, -.08); turn += swing(m, 0, l.s * -.3, l.s * -.45); }
          else raise += swing(m, 0, .12, .1);
          // an idle leg taps now and then
          if (!a && !busy(m) && n === 1) raise += max(0, sin(t * 13)) * .3 * clamp(sin(t * .9 + m.id) * 3 - 2);
          l.hip.rotation.set(0, turn, l.s * raise);
        });
        rump.rotation.set(sin(t * 3 + m.id - 1.2) * .08 + w * .3 - slam * .25 + sin(m.gait * 12) * .06 * a, sin(m.gait * 6 - 1) * .14 * a, 0);
        const chew = abs(sin(t * 7 + m.id)) * (busy(m) ? 0 : .14);
        fangs.forEach((f, n) => { const s = n ? 1 : -1; f.rotation.set(-w * .65 + slam * .35, 0, s * (.1 + w * .6 + chew - slam * .3)); });
      } };
    },
    wisp(c) {
      const R = kit.rig(), core = R.joint(R.root, 0, 1.1, 0), light = tint(c, '#ffffff', .5), deep = shade(c, .72), mask = '#2a2440', trim = '#6a5c92';
      core.glow([...lump(0, 0, -.02, .52, .5, .46, c), ...lump(0, -.02, .1, .3, .3, .28, '#ffffff'), ...both(s => [[s * .27, -.06, -.02, .08, .18, .2, deep]])]);
      // two tongues of flame for a crest, each a beat behind the other
      const tongues = [-1, 1].map(s => { const j = R.joint(core, s * .09, .2, -.06); j.glow([bar(0, 0, 0, s * .08, .22, -.04, .18, c), bar(s * .08, .2, -.04, s * .04, .38, -.08, .11, light), bar(s * .04, .37, -.08, s * .1, .48, -.12, .055, '#ffffff')]); return { j, s }; });
      // a cracked mask that splits open when it is about to blow
      const halves = [-1, 1].map(s => {
        const j = R.joint(core, 0, 0, .22);
        j.add([[s * .11, .06, .04, .22, .26, .1, mask, 'crack'], [s * .09, -.11, .03, .17, .1, .09, mask, 'stone'], [s * .19, .2, .02, .09, .1, .09, trim, 'stone'], bar(s * .17, .22, .02, s * .32, .42, -.02, .08, trim, 'bone'), bar(s * .32, .42, -.02, s * .3, .54, .02, .045, '#d8d0f0', 'bone'), [s * .11, .19, .09, .2, .055, .03, trim, 'stone', 0, 0, s * .34], [s * .05, -.135, .082, .03, .06, .02, '#e8e4ff', 'bone'], [s * .12, -.13, .08, .03, .045, .02, '#e8e4ff', 'bone']])
          .glow([[s * .11, .075, .094, .11, .09, .012, light], [s * .1, .065, .104, .045, .055, .008, '#ffffff'], [s * .03, -.04, .094, .035, .03, .01, c]]);
        return { j, s };
      });
      const hands = [-1, 1].map(s => { const j = R.joint(R.root, s * .48, 1, .1); j.glow([...lump(0, 0, 0, .18, .17, .18, c), [0, .01, .06, .07, .07, .07, '#ffffff'], ...[-.055, 0, .055].map(x => bar(x, -.04, .04, x * 1.5, -.14, .12, .035, light))]); return { j, s }; });
      const tail = [0, 1, 2].map(k => { const j = R.joint(R.root, 0, .8 - k * .2, -.08); j.glow([...lump(0, 0, 0, .28 - k * .075, .24 - k * .05, .28 - k * .075, k ? deep : c), [0, -.14 + k * .02, -.03, .1 - k * .02, .1, .1 - k * .02, k > 1 ? deep : c]]); return j; });
      const shards = R.joint(R.root, 0, 1.05, 0);
      shards.add([0, 1, 2, 3].flatMap(k => { const a = k * PI / 2, x = sin(a) * .66, z = cos(a) * .66, y = (k % 2) * .16 - .08; return [[x, y, z, .14, .24, .14, mask, 'crack', .3, a, .3], [x * .97, y + .18, z * .97, .08, .1, .08, trim, 'stone', .6, a]]; })).glow([0, 1, 2, 3].map(k => { const a = k * PI / 2; return [sin(a) * .74, (k % 2) * .16 - .08, cos(a) * .74, .06, .1, .02, light, 'plain', 0, a]; }));
      R.done();
      return { ...R, pose(m, t) {
        const w = ease(clamp(m.wind)), k = m.strike, a = m.moving, br = sin(t * 3.2 + m.id), shake = w > .35 ? sin(t * 47) * .03 * w : 0;
        const burst = k > 0 ? sin(clamp((1 - k) / .55) * PI) : 0, y = 1.1 + sin(t * 2.6 + m.id) * .13 + w * .18;
        core.position.set(shake, y, -w * .12 + burst * .2); core.scale.setScalar(1 + w * .38 + br * .03 + burst * .25 + (w > .7 ? sin(t * 30) * .06 : 0));
        core.rotation.set(a * .22 - w * .2, sin(t * 1.3 + m.id) * .35 * (1 - w), sin(t * 1.9 + m.id) * .08);
        for (const q of tongues) { const f = sin(t * 9 + q.s * 2 + m.id); q.j.scale.set(1 - f * .08, 1 + f * .22 + w * .6 + burst * .5, 1); q.j.rotation.set(-a * .6 + sin(t * 4 + q.s) * .12, 0, -q.s * (.06 + w * .35) + sin(t * 5.5 + q.s) * .12); }
        for (const q of halves) { const open = w * .9 + burst; q.j.position.set(q.s * open * .11, -open * .02, .22 + open * .06); q.j.rotation.set(0, q.s * open * .55, -q.s * open * .14 + br * .02); }
        for (const q of hands) {
          const sw = sin(t * 3 + q.s * 1.4 + m.id);
          q.j.position.set(q.s * (.48 - w * .2 + burst * .3), y - .12 + sw * .08 + w * .62 - burst * .3, .12 - a * .2 + sin(t * 2.2 + q.s) * .06 + burst * .45);
          q.j.scale.setScalar(1 + w * .5 + sin(t * 11 + q.s) * .08); q.j.rotation.z = q.s * (sw * .3 - w * .8);
        }
        tail.forEach((j, n) => { const s = sin(t * 4.2 + m.id - n * 1.1); j.position.set(s * (.05 + n * .05), y - .36 - n * .2 + abs(s) * .02 + n * a * .06, -.06 - a * (n + 1) * .16 + w * n * .03); j.scale.setScalar(1 + burst * .4 + w * .15); j.rotation.z = -s * .25; });
        shards.position.set(0, y - .04, 0); shards.rotation.set(sin(t * 1.1) * .12, t * 1.7 + w * w * 9, sin(t * 1.5) * .1); shards.scale.setScalar(1 - w * .34 + burst * .4);
      } };
    },
    mage(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, .16, 0), robe = tint(shade(c, 1.9), '#8a6aff', .2), dark = shade(c, 1.15), lining = tint(c, '#ffd0ff', .55), skin = '#b8a4d8';
      const hem = R.joint(body, 0, .28, 0);
      hem.add([[0, -.1, 0, .9, .2, .78, robe, 'cloth'], [0, -.2, 0, .94, .06, .82, GOLD, 'metal'], [0, -.1, .4, .2, .2, .02, lining, 'cloth']]); for (let k = 0; k < 7; k++) { const a = k * .9; hem.add([[sin(a) * .4, -.29, cos(a) * .34, .16, .16, .1, dark, 'cloth', 0, a]]); }
      body.add([[0, .36, 0, .7, .28, .58, robe, 'cloth'], [0, .62, 0, .56, .3, .46, robe, 'cloth'], [0, .92, 0, .48, .36, .38, robe, 'cloth'], [0, .68, 0, .58, .09, .49, LEATHER, 'cloth'], [0, .46, .295, .2, .5, .03, lining, 'cloth'], [0, .5, -.295, .1, .56, .02, GOLD, 'metal'], [0, .92, -.195, .36, .06, .02, GOLD, 'metal'], [0, .92, .2, .14, .34, .02, lining, 'cloth'], [0, .68, .255, .14, .14, .03, GOLD, 'metal', 0, 0, .785], [.3, .6, .12, .14, .2, .1, '#c83a4a', 'cloth'], [.3, .6, .175, .1, .14, .02, BONE, 'bone'],
        ...both(s => [...lump(s * .31, 1.08, 0, .3, .18, .46, dark, 'cloth'), [s * .34, 1.0, 0, .3, .04, .48, GOLD, 'metal', 0, 0, s * -.25], bar(s * .16, 1.12, -.14, s * .34, 1.44, -.26, .12, dark, 'cloth', .04)])])
        .glow([[0, .9, .218, .1, .1, .01, '#39ffef', 'plain', 0, 0, .785]]);
      const head = R.joint(body, 0, 1.18, 0);
      head.add([[0, .14, 0, .36, .32, .34, DARK], [0, .02, .14, .2, .14, .1, '#e8e4f0', 'fur'], bar(0, -.02, .17, 0, -.2, .22, .12, '#e8e4f0', 'fur'), [0, .15, .175, .06, .1, .05, skin],
        // a great crooked hat
        [0, .32, -.01, .82, .055, .76, robe, 'cloth'], [0, .34, -.01, .7, .06, .66, dark, 'cloth'], [0, .43, -.02, .46, .16, .44, robe, 'cloth'], [0, .39, -.02, .48, .07, .46, GOLD, 'metal'], bar(0, .48, -.02, .03, .72, -.08, .3, robe, 'cloth'), bar(.03, .68, -.07, .08, .9, -.2, .19, robe, 'cloth'), bar(.08, .88, -.19, .2, .9, -.4, .11, dark, 'cloth'), [.21, .9, -.42, .12, .12, .12, GOLD, 'metal', .4, .6], [0, .43, .215, .13, .13, .02, GOLD, 'metal', 0, 0, .785]])
        .glow([[-.085, .2, .175, .1, .06, .012, '#39ffef'], [.085, .2, .175, .1, .06, .012, '#39ffef']]);
      const arms = [-1, 1].map(s => { const a = R.joint(body, s * .34, 1.02, 0); a.add([[s * .02, -.18, 0, .18, .34, .2, robe, 'cloth'], [s * .03, -.4, .02, .26, .18, .28, dark, 'cloth'], [s * .03, -.5, .03, .27, .04, .29, GOLD, 'metal'], [s * .03, -.57, .05, .12, .12, .12, skin], [s * .03, -.63, .1, .03, .08, .03, skin]]); return a; });
      const staff = R.joint(arms[1], .03, -.56, .08);
      staff.add([[0, .22, 0, .08, 1.16, .08, '#7a5030', 'bark'], [0, .8, 0, .2, .09, .2, GOLD, 'metal'], [-.14, .97, 0, .06, .3, .08, GOLD, 'metal', 0, 0, .45], [.14, .97, 0, .06, .3, .08, GOLD, 'metal', 0, 0, -.45], [0, -.36, 0, .12, .12, .12, IRON, 'metal']]).glow([[0, 1.04, 0, .18, .18, .18, '#ff5ef0'], [0, 1.04, 0, .11, .3, .11, '#ffc8f8']]);
      const runes = R.joint(body, 0, .7, 0); for (let k = 0; k < 6; k++) { const a = k * 1.047; runes.glow([[sin(a) * .74, 0, cos(a) * .74, .15, .2, .02, '#d88aff', 'rune', 0, a]]); }
      const orb = R.joint(body); orb.glow([[0, 0, 0, .17, .17, .17, '#ff5ef0'], [0, 0, 0, .08, .08, .28, '#ffffff'], [0, 0, 0, .28, .08, .08, '#ffffff']]);
      R.done();
      return { ...R, pose(m, t) {
        const w = ease(clamp(m.wind)), k = m.strike, br = sin(t * 2.3 + m.id);
        const fire = k > 0 ? out(clamp((1 - k) * 3)) * (1 - ease(clamp((1 - k - .5) / .5))) : 0;
        body.position.set(0, .22 + br * .11 + w * .26 - fire * .08, -w * .08 + fire * .14);
        body.rotation.set(swing(m, .1 * m.moving, -.12, .26) - dip(m) * .55, swing(m, 0, -.25, .2), sin(t * 1.6 + m.id) * .03);
        hem.rotation.set(m.moving * .34 - fire * .3, sin(t * 1.7 + m.id) * .14, sin(t * 2.3 + m.id - 1) * .05);
        arms[0].rotation.set(swing(m, -.25 + br * .08, -2.5, -1.5), 0, swing(m, -.22, -.75, .1)); arms[1].rotation.set(swing(m, -.5, -2.55, -1.3), 0, swing(m, .14, .42, -.06));
        // staff: upright, cocked back over the hat, then thrust at you
        staff.rotation.set(swing(m, .08 + br * .05, -.55, 1.25) - arms[1].rotation.x - body.rotation.x - lean(m), 0, -arms[1].rotation.z);
        head.rotation.set(-w * .28 + fire * .2 + br * .03, sin(t * .8 + m.id) * .25 * (1 - w), sin(t * 1.4) * .05);
        runes.rotation.y = t * (1 + w * 7); runes.position.y = .6 + w * .75 - fire * .4; runes.scale.setScalar(.72 + w * .5 + fire * .5);
        orb.position.set(sin(t * 2.6) * .68 * (1 - w) * (1 - fire), 1.05 + w * .95 - fire * .05, cos(t * 2.6) * .68 * (1 - w) * (1 - fire) + w * .35 + fire * 1.35);
        orb.rotation.set(t * 4, t * 5, 0); orb.scale.setScalar(.85 + w * .75 + fire * .5);
      } };
    },
    necro(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, .2, 0), robe = '#453466', sash = shade(c, 1.45), glow = '#5cff9a';
      // the robe ends in three flapping bunches of rags
      const tatters = [0, 1, 2].map(n => { const j = R.joint(body, 0, .52, 0); j.add([0, 1, 2].flatMap(i => { const k = n * 3 + i, a = k / 9 * 6.283; return [[sin(a) * .31, -.24, cos(a) * .25, .21, .48, .07, k % 2 ? robe : sash, 'cloth', 0, a], [sin(a) * .33, -.52, cos(a) * .27, .1, .16, .05, robe, 'cloth', 0, a]]; })); return j; });
      body.add([[0, .66, 0, .6, .4, .46, robe, 'cloth'], [0, 1.04, -.04, .42, .42, .28, DARK], [0, .86, 0, .56, .1, .42, LEATHER, 'cloth'], [0, .86, .23, .13, .15, .03, BONE, 'bone'], [0, .66, .24, .18, .34, .02, sash, 'cloth'],
        // ribs showing through the open robe
        [0, 1.1, .12, .07, .38, .06, BONE, 'bone'], ...[0, 1, 2].flatMap(k => both(s => [[s * (.14 - k * .012), 1.22 - k * .11, .12, .24 - k * .025, .05, .06, BONE, 'bone', 0, 0, s * .12]])),
        ...both(s => [[s * .25, 1.06, .04, .12, .46, .34, sash, 'cloth'], ...lump(s * .38, 1.3, 0, .34, .22, .44, sash, 'cloth'), [s * .4, 1.45, 0, .17, .16, .17, BONE, 'bone'], [s * .4, 1.45, .09, .04, .05, .01, DARK], bar(s * .46, 1.42, -.04, s * .62, 1.62, -.1, .07, BONE, 'bone')]), [0, 1.34, -.2, .7, .5, .08, sash, 'cloth', -.3]])
        .glow([[0, 1.14, .11, .11, .11, .03, glow]]);
      const head = R.joint(body, 0, 1.46, .02);
      head.add([[0, .14, 0, .36, .31, .31, BONE, 'bone'], [-.09, .15, .157, .11, .1, .01, DARK], [.09, .15, .157, .11, .1, .01, DARK], [0, -.03, .06, .23, .08, .21, BONE, 'bone'], [0, -.01, .17, .17, .05, .01, DARK], [0, .31, -.03, .46, .12, .4, robe, 'cloth'], [-.22, .12, -.05, .08, .4, .34, robe, 'cloth'], [.22, .12, -.05, .08, .4, .34, robe, 'cloth'],
        ...both(s => [bar(s * .15, .36, -.02, s * .36, .54, -.02, .08, BONE, 'bone'), bar(s * .36, .54, -.02, s * .42, .84, -.02, .06, BONE, 'bone'), bar(s * .36, .56, -.02, s * .58, .66, -.02, .05, BONE, 'bone'), bar(s * .41, .72, -.02, s * .26, .86, .02, .045, BONE, 'bone')])])
        .glow([[-.09, .15, .165, .065, .065, .01, glow], [.09, .15, .165, .065, .065, .01, glow]]);
      const arms = [-1, 1].map(s => { const a = R.joint(body, s * .4, 1.24, 0); a.add([[s * .02, -.18, 0, .15, .34, .16, robe, 'cloth'], [s * .03, -.4, .02, .22, .16, .22, sash, 'cloth'], [s * .03, -.54, .04, .06, .2, .06, BONE, 'bone'], [s * .03, -.66, .05, .13, .09, .11, BONE, 'bone'], [s * -.02, -.74, .09, .025, .11, .025, BONE, 'bone'], [s * .07, -.74, .09, .025, .11, .025, BONE, 'bone']]); return a; });
      const staff = R.joint(arms[1], .03, -.66, .07);
      staff.add([[0, .18, 0, .08, 1.6, .08, '#6a4a30', 'bark'], [0, 1.08, 0, .26, .23, .23, BONE, 'bone'], [-.065, 1.1, .12, .065, .065, .01, DARK], [.065, 1.1, .12, .065, .065, .01, DARK], [-.2, 1.22, 0, .06, .34, .06, BONE, 'bone', 0, 0, .5], [.2, 1.22, 0, .06, .34, .06, BONE, 'bone', 0, 0, -.5]]).glow([[0, 1.36, 0, .15, .22, .15, glow], [0, 1.55, 0, .06, .1, .06, '#c8ffe0']]);
      const skulls = R.joint(body, 0, 1.3, 0); for (let k = 0; k < 3; k++) { const a = k * 2.094; skulls.add([[sin(a) * .95, 0, cos(a) * .95, .22, .2, .2, BONE, 'bone', 0, a], [sin(a) * .94, -.13, cos(a) * .94, .13, .07, .12, BONE, 'bone', 0, a]]).glow([[sin(a) * 1.06, .02, cos(a) * 1.06, .12, .055, .02, glow, 'plain', 0, a], [sin(a - .3) * .95, -.02, cos(a - .3) * .95, .09, .09, .09, glow]]); }
      R.done();
      return { ...R, pose(m, t) {
        const w = ease(clamp(m.wind)), k = m.strike, br = sin(t * 2 + m.id);
        const fire = k > 0 ? out(clamp((1 - k) * 3)) * (1 - ease(clamp((1 - k - .5) / .5))) : 0;
        body.position.set(0, .24 + br * .09 + w * .3 - fire * .12, fire * .12);
        body.rotation.set(swing(m, .08 * m.moving, -.14, .26) - dip(m) * .55, swing(m, 0, -.2, .18), br * .02);
        tatters.forEach((j, n) => { const a = n * 2.094 + 1; j.rotation.set(sin(t * 3 + n * 2.1) * .14 + m.moving * .48 - w * cos(a) * .4 - fire * .35, sin(t * 1.3 + n) * .1, sin(t * 2.3 + n * 1.7) * .1 + w * sin(a) * .4); });
        arms[0].rotation.set(swing(m, -.3 + br * .1, -2.3, -1.6), 0, swing(m, -.25, -1, -.15)); arms[1].rotation.set(swing(m, -.45, -2.6, -1.1), 0, swing(m, .14, .42, -.08));
        staff.rotation.set(swing(m, .06, -.5, .95) - arms[1].rotation.x - body.rotation.x - lean(m), 0, -arms[1].rotation.z);
        head.rotation.set(-w * .42 + fire * .3, sin(t * .7 + m.id) * .25 * (1 - w), sin(t * 1.3) * .08 + (w > 0 ? sin(t * 23) * .03 * w : 0));
        skulls.rotation.y = t * (1.3 + w * 7); skulls.position.y = 1.25 + br * .06 + w * .85 - fire * .7; skulls.scale.setScalar(1 + w * .25 + fire * .5);
      } };
    },
    nest(c) {
      const R = kit.rig(), base = R.joint(R.root), flesh = tint(c, '#ff90c0', .2), dark = shade(c, .7), pale = tint(c, '#ffe0f0', .55), egg = '#d8ff6a';
      base.add([...lump(0, .22, 0, 1.76, .46, 1.76, dark, 'scale'), ...lump(0, .52, 0, 1.3, .4, 1.3, flesh, 'scale'), [0, .76, 0, .86, .24, .86, flesh, 'scale']]);
      for (let k = 0; k < 7; k++) { const a = k * .898 + .2; base.add([bar(sin(a) * .7, .26, cos(a) * .7, sin(a) * 1.3, .08, cos(a) * 1.3, .3, flesh, 'scale'), bar(sin(a) * 1.3, .08, cos(a) * 1.3, sin(a + .3) * 1.72, .05, cos(a + .3) * 1.72, .15, dark, 'bark'), bar(sin(a + .42) * .84, .32, cos(a + .42) * .84, sin(a + .42) * .98, .92, cos(a + .42) * .98, .13, BONE, 'bone'), bar(sin(a + .42) * .98, .9, cos(a + .42) * .98, sin(a + .42) * .72, 1.2, cos(a + .42) * .72, .075, '#fff8e8', 'bone')]); }
      base.glow([0, 1, 2, 3, 4].map(k => { const a = k * 1.256 + .6; return [sin(a) * .9, .36, cos(a) * .9, .09, .05, .34, egg, 'plain', 0, a]; }));
      // three fat egg sacs with something curled up inside each
      const sacs = [0, 1, 2].map(k => {
        const a = k * 2.094 + .1, j = R.joint(base, sin(a) * .62, .56, cos(a) * .62), g = R.joint(j, 0, 0, 0);
        j.add([...lump(0, .24, 0, .54, .62, .54, pale, 'scale'), [0, .56, 0, .24, .12, .24, flesh], bar(0, .3, 0, sin(a) * .28, .06, cos(a) * .28, .07, flesh)]);
        g.glow([[sin(a) * .28, .24, cos(a) * .28, .22, .3, .02, egg, 'plain', 0, a], [sin(a) * .295, .22, cos(a) * .295, .09, .16, .01, '#2a5a18', 'plain', 0, a], [sin(a) * .296, .34, cos(a) * .296, .12, .08, .01, '#2a5a18', 'plain', 0, a]]);
        return { j, g };
      });
      const maw = R.joint(base, 0, .9, 0); maw.add([[0, .03, 0, .66, .16, .66, dark, 'scale']]).glow([[0, .12, 0, .42, .03, .42, '#ffe86a']]);
      const teeth = R.joint(maw, 0, .1, 0); for (let k = 0; k < 8; k++) { const a = k * .785; teeth.add([bar(sin(a) * .36, 0, cos(a) * .36, sin(a) * .22, .36, cos(a) * .22, .09, '#fff8e8', 'bone')]); }
      R.done();
      return { ...R, pose(m, t) {
        const p = m.pulse ?? 0, br = sin(t * 2.2 + m.id), beat = max(0, sin(t * 4.4 + m.id)) ** 6;
        base.scale.set(1 + br * .025 + beat * .02 + p * .16, 1 + sin(t * 2.2 + m.id + 1.5) * .05 - p * .1, 1 + br * .025 + beat * .02 + p * .16);
        sacs.forEach(({ j, g }, k) => {
          const kick = clamp(sin(t * 1.3 + k * 2.1 + m.id) * 4 - 3);
          j.scale.setScalar(1 + sin(t * 3 + k * 1.7) * .09 + p * .3 + kick * .08); j.rotation.set(sin(t * 17 + k) * .12 * kick, 0, sin(t * 1.7 + k) * .08 + sin(t * 21 + k) * .14 * kick);
          g.scale.setScalar(1 + beat * .12 + kick * .1);
        });
        maw.scale.set(1 + p * .4 + br * .06, 1 + p, 1 + p * .4 - br * .06); maw.rotation.y = sin(t * .7) * .4; teeth.scale.set(.85 + max(0, br) * .3 + p * .7, 1 + p * .2 - max(0, br) * .2, .85 + max(0, br) * .3 + p * .7);
      } };
    },
    cage(c) {
      const R = kit.rig(), frame = R.joint(R.root), who = R.joint(frame, 0, .16, 0), iron = tint(c, '#e8e8ff', .55), deep = '#77718f';
      frame.add([[0, .08, 0, 1.34, .18, 1.34, deep, 'metal'], [0, .19, 0, 1.1, .05, 1.1, '#c8a850', 'sand'], [0, 1.72, 0, 1.38, .13, 1.38, deep, 'metal'], [0, 1.87, 0, .86, .18, .86, iron, 'metal'], [0, 2.02, 0, .42, .14, .42, deep, 'metal'], [0, 2.18, 0, .22, .2, .09, GOLD, 'metal'], [0, 2.18, 0, .08, .08, .1, DARK]]);
      for (const x of [-.63, .63]) for (const z of [-.63, .63]) frame.add([[x, .9, z, .13, 1.56, .13, deep, 'metal'], [x, 1.84, z, .16, .14, .16, GOLD, 'metal']]);
      for (const k of [-.3, 0, .3]) for (const [x, z] of [[k, -.63], [.63, k], [-.63, k]]) frame.add([[x, .9, z, .05, 1.52, .05, iron, 'metal']]);
      for (const x of [-.36, .36]) frame.add([[x, .9, .63, .055, 1.52, .055, iron, 'metal']]);
      frame.add([[0, .62, .68, .26, .28, .07, GOLD, 'metal'], [0, .8, .68, .16, .12, .05, iron, 'metal'], [0, .6, .72, .05, .1, .01, DARK]]);
      who.add([[-.11, .14, 0, .15, .28, .17, '#5a4030', 'cloth'], [.11, .14, 0, .15, .28, .17, '#5a4030', 'cloth'], [0, .52, 0, .44, .5, .3, '#ff6a4a', 'cloth'], [0, .42, .155, .22, .28, .02, '#ffe8c0', 'cloth'], [0, .98, 0, .42, .38, .38, '#ffd0a0'], [0, 1.2, -.03, .48, .13, .44, '#8a5028', 'fur'], [0, 1.08, -.19, .46, .3, .08, '#8a5028', 'fur'], [-.1, 1.01, .196, .075, .09, .01, DARK], [.1, 1.01, .196, .075, .09, .01, DARK], [0, .89, .196, .14, .07, .01, '#8a3a3a'], [0, 1.27, 0, .2, .08, .2, '#48a0ff', 'cloth']]);
      const hands = [-1, 1].map(s => { const h = R.joint(who, s * .24, .72, .02); h.add([bar(0, 0, 0, s * .12, .14, .24, .11, '#ff6a4a', 'cloth'), [s * .13, .18, .32, .13, .14, .13, '#ffd0a0']]); return h; });
      R.done();
      return { ...R, pose(m, t) {
        // shouting, hopping and rattling the bars
        const hop = max(0, sin(t * 4.6 + m.id)), rattle = clamp(sin(t * 1.4 + m.id) * 3), wave = clamp(sin(t * .8 + m.id * 2) * 4);
        who.position.set(0, .16 + hop * .12, .12 * rattle); who.rotation.y = sin(t * 1.3 + m.id) * .35 * (1 - rattle); who.scale.set(1 + (1 - hop) * .04, 1 - (1 - hop) * .04, 1);
        hands[0].rotation.set(sin(t * 18) * .08 * rattle, 0, -.1); hands[1].rotation.set(mix(sin(t * 18 + 1) * .08 * rattle, -1.5, wave), 0, sin(t * 11) * .5 * wave + .1);
        frame.rotation.z = sin(t * 19) * .014 * rattle;
      } };
    }
  };
  // pieces added after a rig was assembled still need to flash and be disposed with it
  function withBase(mesh, glow) { mesh.userData.base = mesh.material; mesh.userData.glow = !!glow; mesh.castShadow = !glow; return mesh; }

  /* ---------- the three beasts a goblin can become ---------- */
  function wolf() {
    const R = kit.rig(), fur = '#a296cc', light = '#f0eaff', dark = '#52487c';
    const body = R.joint(R.root, 0, 1.02, 0);
    body.add([[0, .04, .22, .84, .76, .74, fur, 'fur'], [0, -.04, -.3, .64, .58, .6, fur, 'fur'], [0, -.28, .3, .52, .2, .6, light, 'fur'], [0, .44, .3, .5, .2, .5, dark, 'fur'], [0, -.04, -.66, .5, .48, .2, dark, 'fur']]);
    for (let k = 0; k < 7; k++) body.add([[0, .54 - (k > 2 ? (k - 2) * .06 : 0), .48 - k * .17, .14, .3 - k * .02, .1, dark, 'fur', -.6], [-.2, .42, .4 - k * .12, .09, .22, .08, fur, 'fur', -.6, 0, .4], [.2, .42, .4 - k * .12, .09, .22, .08, fur, 'fur', -.6, 0, -.4]]);
    body.glow([[-.425, .1, .3, .01, .06, .34, '#ff2a4a'], [.425, .1, .3, .01, .06, .34, '#ff2a4a'], [-.425, .24, .2, .01, .05, .2, '#ff2a4a'], [.425, .24, .2, .01, .05, .2, '#ff2a4a']]);
    const neck = R.joint(body, 0, .22, .56); neck.add([[0, .08, .08, .5, .5, .36, fur, 'fur'], [0, -.12, .14, .34, .2, .28, light, 'fur']]);
    const head = R.joint(neck, 0, .22, .22);
    head.add([[0, .1, .08, .52, .4, .42, fur, 'fur'], [0, .02, .42, .3, .2, .34, light, 'fur'], [0, .1, .6, .18, .12, .1, '#14101c'], [-.2, .4, -.04, .14, .3, .1, dark, 'fur', -.2, 0, .25], [.2, .4, -.04, .14, .3, .1, dark, 'fur', -.2, 0, -.25], [-.2, .38, .015, .07, .18, .02, '#8a3a5a', 'plain', -.2, 0, .25], [.2, .38, .015, .07, .18, .02, '#8a3a5a', 'plain', -.2, 0, -.25], [0, .26, .28, .46, .09, .06, dark, 'fur'], [-.1, -.11, .54, .05, .14, .05, '#fff8e0'], [.1, -.11, .54, .05, .14, .05, '#fff8e0'], [-.3, .02, .06, .1, .2, .2, light, 'fur', 0, 0, .3], [.3, .02, .06, .1, .2, .2, light, 'fur', 0, 0, -.3]]).glow([[-.14, .17, .295, .13, .08, .01, '#ff2a3d'], [.14, .17, .295, .13, .08, .01, '#ff2a3d']]);
    const jaw = R.joint(head, 0, -.08, .18); jaw.add([[0, -.05, .2, .26, .1, .36, fur, 'fur'], [-.09, .04, .36, .04, .09, .04, '#fff8e0'], [.09, .04, .36, .04, .09, .04, '#fff8e0'], [0, .01, .18, .18, .02, .26, '#c84a6a']]);
    const tail = [R.joint(body, 0, .14, -.72)]; tail.push(R.joint(tail[0], 0, 0, -.34)); tail.push(R.joint(tail[1], 0, 0, -.32));
    tail[0].add([[0, 0, -.18, .2, .2, .4, fur, 'fur']]); tail[1].add([[0, 0, -.16, .3, .3, .38, fur, 'fur']]); tail[2].add([[0, 0, -.16, .24, .24, .34, light, 'fur'], [0, 0, -.38, .12, .12, .16, light, 'fur']]);
    const legs = [[-.34, .42], [.34, .42], [-.3, -.44], [.3, -.44]].map(([x, z], k) => {
      const hip = R.joint(body, x, -.14, z), knee = R.joint(hip, 0, -.4, 0);
      hip.add([[0, -.18, 0, k < 2 ? .26 : .3, .46, k < 2 ? .3 : .38, fur, 'fur']]);
      knee.add([[0, -.18, -.02, .19, .38, .21, dark, 'fur'], [0, -.39, .08, .28, .14, .36, fur, 'fur'], [-.08, -.42, .29, .05, .07, .09, '#e8e0d0', 'bone'], [.01, -.42, .29, .05, .07, .09, '#e8e0d0', 'bone'], [.1, -.42, .28, .05, .06, .08, '#e8e0d0', 'bone']]);
      return { hip, knee };
    });
    R.done();
    return { ...R, pose(p) {
      const run = p.run, g = p.phase * 1.25, atk = { wind: p.wind, strike: p.strike };
      legs.forEach((l, k) => { const front = k < 2, off = (front ? 0 : 2.5) + (k % 2) * .55; l.hip.rotation.x = sin(g + off) * .95 * run + swing(atk, 0, front ? .5 : -.45, front ? -1.5 : .75); l.knee.rotation.x = (front ? -1 : 1) * clamp(cos(g + off)) * 1.05 * run + swing(atk, front ? 0 : .08, front ? -1.1 : .8, front ? -.15 : -.2); });
      body.position.set(0, 1.02 + sin(g) * .14 * run + sin(p.time * 2.4) * .02 + swing(atk, 0, -.24, .34), swing(atk, 0, -.35, .72)); body.rotation.x = sin(g + 1.2) * .14 * run + swing(atk, 0, -.3, .26);
      neck.rotation.x = swing(atk, .08 * run, -.35, .3); head.rotation.x = -body.rotation.x * .7 + swing(atk, sin(p.time * 1.6) * .05, -.25, .25); head.rotation.y = sin(p.time * .9) * .18 * (1 - run);
      jaw.rotation.x = .1 + run * .18 + abs(sin(p.time * 5)) * .06 + swing(atk, 0, .75, .05);
      tail.forEach((j, k) => { j.rotation.x = -.25 * run + sin(p.time * 3 - k) * .12 + (k ? .18 : -.1); j.rotation.y = sin(p.time * 4 - k * .9) * (.3 - run * .18); });
    } };
  }
  function golem() {
    const R = kit.rig(), rock = '#f0e0bc', dark = '#b09c7c', moss = '#88d858', hot = '#39ffef';
    const hips = R.joint(R.root, 0, .84, 0);
    hips.add([[0, 0, 0, .86, .34, .6, dark, 'stone'], [0, -.2, .28, .34, .3, .1, rock, 'crack']]);
    const legs = [-1, 1].map(s => { const hip = R.joint(hips, s * .34, -.06, 0), knee = R.joint(hip, 0, -.34, 0); hip.add([[0, -.16, 0, .42, .42, .46, rock, 'stone']]); knee.add([[0, -.14, 0, .36, .3, .4, dark, 'stone'], [0, -.34, .08, .52, .22, .66, rock, 'crack'], [s * .12, -.22, .4, .14, .06, .06, moss, 'leaf']]); return { hip, knee }; });
    const chest = R.joint(hips, 0, .2, 0);
    chest.add([[0, .22, 0, .84, .44, .62, dark, 'stone'], [0, .72, 0, 1.42, .68, .92, rock, 'stone'], [-.42, 1.14, -.12, .62, .36, .66, rock, 'crack', .1, .3, .2], [.46, 1.1, -.08, .54, .3, .6, dark, 'stone', -.1, -.2, -.25], [0, 1.2, -.34, .5, .46, .4, rock, 'stone', .2, .5], [-.52, 1.34, -.12, .56, .1, .6, moss, 'leaf', 0, .3, .2], [.2, 1.08, .3, .52, .08, .34, moss, 'leaf'], [-.5, 1.56, -.14, .1, .34, .1, '#4a3426', 'bark', 0, 0, .2], [-.54, 1.78, -.14, .4, .26, .4, moss, 'leaf']]);
    chest.glow([[0, .74, .47, .32, .32, .04, hot, 'plain', 0, 0, .785], [0, .74, .49, .16, .16, .03, '#ffffff', 'plain', 0, 0, .785], [-.36, .9, .465, .3, .05, .02, hot], [-.52, .72, .465, .05, .26, .02, hot], [.36, .56, .465, .3, .05, .02, hot], [.52, .76, .465, .05, .28, .02, hot], [0, .38, .32, .05, .26, .02, hot], [0, .75, -.47, .3, .5, .02, hot, 'rune']]);
    const head = R.joint(chest, 0, 1.06, .36);
    head.add([[0, .1, 0, .52, .42, .44, rock, 'stone'], [0, .3, .12, .66, .14, .3, dark, 'crack'], [0, -.1, .14, .46, .14, .24, dark, 'stone'], [-.3, .36, -.04, .14, .26, .14, dark, 'stone', 0, 0, .4], [.3, .36, -.04, .14, .26, .14, dark, 'stone', 0, 0, -.4]]).glow([[-.13, .14, .228, .14, .08, .02, hot], [.13, .14, .228, .14, .08, .02, hot]]);
    const arms = [-1, 1].map(s => {
      const up = R.joint(chest, s * .94, .92, 0), fore = R.joint(up, s * .08, -.62, 0);
      up.add([[s * .02, .08, 0, .66, .5, .7, dark, 'stone'], [s * .08, .34, 0, .5, .14, .54, moss, 'leaf'], [s * .04, -.34, 0, .38, .56, .42, rock, 'stone']]);
      fore.add([[0, -.2, 0, .5, .48, .54, rock, 'crack'], [0, -.66, .04, .72, .56, .74, dark, 'stone'], [-.2, -.9, .26, .18, .2, .2, rock, 'stone'], [.04, -.92, .26, .18, .2, .2, rock, 'stone'], [.26, -.9, .24, .16, .18, .18, rock, 'stone']]).glow([[0, -.6, .425, .44, .06, .02, hot], [s * .37, -.66, .04, .02, .3, .3, hot, 'rune']]);
      return { up, fore, s };
    });
    const pebbles = R.joint(chest, 0, .8, 0); for (let k = 0; k < 6; k++) { const a = k * 1.047; pebbles.add([[sin(a) * 1.55, (k % 3) * .22, cos(a) * 1.55, .2, .2, .2, k % 2 ? rock : dark, 'stone', k, k]]); }
    R.done();
    return { ...R, pose(p) {
      const run = p.run, g = p.phase * .85, atk = { wind: p.wind, strike: p.strike };
      legs.forEach((l, k) => { const q = g + k * PI; l.hip.rotation.x = sin(q) * .55 * run - swing(atk, 0, .1, .35); l.knee.rotation.x = clamp(-cos(q)) * .8 * run + swing(atk, 0, .1, .7); });
      hips.position.y = .84 + abs(cos(g)) * .1 * run + sin(p.time * 1.8) * .02 - swing(atk, 0, -.18, .3);
      chest.rotation.set(swing(atk, .2 + run * .12, -.5, .78), sin(g) * .16 * run, sin(g) * .08 * run);
      for (const a of arms) { a.up.rotation.set(swing(atk, -sin(g + (a.s > 0 ? PI : 0)) * .62 * run - .18, -3, -.55), 0, a.s * swing(atk, .14, .3, -.1)); a.fore.rotation.x = swing(atk, -.4 - run * .2, -.9, -.08); }
      head.rotation.set(-chest.rotation.x * .5, sin(p.time * .7) * .2 * (1 - run), 0); pebbles.rotation.y = p.time * 1.1; pebbles.position.y = .7 + sin(p.time * 2) * .2;
    } };
  }
  function phoenix() {
    const R = kit.rig(), gold = '#ffc23a', red = '#e8381c', orange = '#ff7a1a';
    const body = R.joint(R.root, 0, 1.3, 0);
    body.glow([[0, 0, 0, .46, .52, .7, orange, 'fur'], [0, -.06, .3, .34, .38, .2, gold, 'fur'], [0, -.2, -.26, .3, .22, .4, red, 'fur'], [0, .24, -.1, .3, .12, .5, red, 'fur']]);
    const neck = R.joint(body, 0, .2, .34); neck.glow([[0, .16, .06, .24, .4, .24, orange, 'fur', .35]]);
    const head = R.joint(neck, 0, .38, .18);
    head.glow([[0, .06, 0, .32, .3, .34, gold, 'fur'], [0, .02, .24, .14, .12, .18, '#fff1b0'], [0, -.05, .32, .09, .08, .1, '#c87a1a'], [0, .32, -.06, .06, .34, .1, red, 'fur', -.5], [-.1, .28, -.08, .05, .26, .08, orange, 'fur', -.7, 0, .3], [.1, .28, -.08, .05, .26, .08, orange, 'fur', -.7, 0, -.3], [0, .42, -.2, .05, .22, .08, gold, 'fur', -.9], [-.17, .09, .08, .01, .08, .1, '#ffffff'], [.17, .09, .08, .01, .08, .1, '#ffffff']]).add([[-.175, .09, .1, .01, .045, .045, '#3a0a0a'], [.175, .09, .1, .01, .045, .045, '#3a0a0a']]);
    const wings = [-1, 1].map(s => {
      const a = R.joint(body, s * .22, .14, .04), b = R.joint(a, s * .7, 0, 0), c = R.joint(b, s * .66, 0, 0);
      a.glow([[s * .34, .04, .08, .72, .11, .2, red, 'fur'], [s * .34, 0, -.16, .68, .06, .34, orange, 'fur'], [s * .3, -.01, -.4, .5, .05, .2, gold, 'fur']]);
      b.glow([[s * .32, .03, .08, .68, .09, .16, red, 'fur'], [s * .32, 0, -.14, .64, .05, .32, orange, 'fur']]); for (let k = 0; k < 4; k++) b.glow([[s * (.1 + k * .17), -.01, -.42 - k * .02, .13, .035, .34, k % 2 ? gold : orange, 'fur', s * k * .07]]);
      for (let k = 0; k < 5; k++) c.glow([[s * (.14 + k * .15), 0, -.08 - k * .1, .15, .035, .6 - k * .04, k % 2 ? gold : red, 'fur', s * (.35 + k * .2)]]);
      return { a, b, c, s };
    });
    const tails = [-1, 0, 1].map(k => {
      const t1 = R.joint(body, k * .14, -.08, -.38), t2 = R.joint(t1, 0, 0, -.62);
      t1.glow([[0, 0, -.31, .18, .07, .66, red, 'fur'], [k * .08, 0, -.4, .1, .05, .5, orange, 'fur', 0, k * .3]]); t2.glow([[0, 0, -.2, .14, .06, .46, orange, 'fur'], [0, 0, -.54, .1, .05, .34, gold, 'fur'], [0, 0, -.76, .26, .05, .22, '#fff1b0', 'plain', 0, .785]]);
      return { t1, t2, k };
    });
    for (const s of [-1, 1]) body.add([[s * .14, -.42, -.06, .07, .34, .07, '#c87a1a', 'scale'], [s * .14, -.6, .02, .14, .05, .2, '#c87a1a', 'scale']]);
    R.done();
    return { ...R, pose(p) {
      const atk = { wind: p.wind, strike: p.strike }, beat = p.time * (p.run > .3 ? 9 : 5.5), flap = sin(beat);
      body.position.set(0, 1.35 + sin(beat - 1.4) * .14 + swing(atk, 0, .6, -.55), swing(atk, 0, -.45, .9)); body.rotation.x = swing(atk, p.run * .42, -.6, .95);
      for (const w of wings) { w.a.rotation.set(0, w.s * swing(atk, 0, -.55, .85), w.s * swing(atk, flap * .62 + .12, 1.15, -.5)); w.b.rotation.z = w.s * swing(atk, sin(beat - .9) * .55, .55, -.3); w.c.rotation.z = w.s * swing(atk, sin(beat - 1.8) * .6, .4, -.25); }
      neck.rotation.x = -body.rotation.x * .4 + swing(atk, sin(beat) * .08, -.4, .3); head.rotation.x = -neck.rotation.x * .5; head.rotation.y = sin(p.time * 1.1) * .2 * (1 - p.run);
      for (const q of tails) { q.t1.rotation.set(-.3 + sin(p.time * 3 + q.k) * .1 + p.run * .25, q.k * .3 + sin(p.time * 2.2 + q.k) * .1, 0); q.t2.rotation.x = -.24 + sin(p.time * 3.4 + q.k - 1.4) * .34; }
    } };
  }

  return { rigs: RIGS, beasts: [null, wolf, golem, phoenix] };
}
