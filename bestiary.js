// Every creature: jointed, textured pixel models with windup, strike and recovery animation.
export function createBestiary(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = out(clamp((1 - m.strike) * 3.4)), r = ease(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  const BONE = '#e8dfc4', DARK = '#17121f', IRON = '#8a8ea0', GOLD = '#d8a83a', LEATHER = '#6a4428';

  /* ---------- a shared two-legged frame ---------- */
  function biped(R, o) {
    const hips = R.joint(R.root, 0, o.hip, 0);
    const legs = [-1, 1].map(s => {
      const thigh = R.joint(hips, s * o.gap, 0, 0), shin = R.joint(thigh, 0, -o.hip * .5, 0);
      return { thigh, shin };
    });
    const chest = R.joint(hips, 0, .06, 0), head = R.joint(chest, 0, o.neck, 0);
    const arms = [-1, 1].map(s => { const up = R.joint(chest, s * o.shoulder, o.neck - .14, 0), fore = R.joint(up, 0, -o.upper, 0); return { up, fore }; });
    return { hips, legs, chest, head, arms };
  }
  function walkBiped(b, m, t, o) {
    const g = m.gait * (o.pace ?? 2.3), a = m.moving;
    b.legs.forEach((l, k) => { const p = g + k * PI; l.thigh.rotation.x = sin(p) * (o.stride ?? .75) * a - (o.crouch ?? 0); l.shin.rotation.x = (clamp(-cos(p), 0, 1) * 1.15) * a + (o.crouch ?? 0) * 1.8; });
    b.hips.position.y = o.hip - abs(sin(g)) * .06 * a + abs(cos(g)) * .05 * a + sin(t * 2.2 + m.id) * .012 * (1 - a);
    b.hips.rotation.y = sin(g) * .12 * a;
    b.chest.rotation.set(.08 * a + sin(t * 2.2 + m.id) * .025, -sin(g) * .2 * a, sin(g) * .04 * a);
    b.head.rotation.set(-.05 * a + sin(t * 1.3 + m.id) * .05, sin(g) * .1 * a + sin(t * .7 + m.id * 2) * .12 * (1 - a), sin(t * 1.9 + m.id) * .04);
  }

  const RIGS = {
    skeleton(c, extra) {
      const R = kit.rig(), b = biped(R, { hip: .7, gap: .14, neck: .66, shoulder: .33, upper: .32 });
      b.hips.add([[0, 0, 0, .34, .14, .2, BONE, 'bone'], [0, -.04, .11, .16, .12, .03, shade(BONE, .7), 'bone'], [0, -.14, .1, .28, .26, .04, c, 'cloth'], [0, -.1, -.11, .34, .3, .04, shade(c, .7), 'cloth'], [0, .05, 0, .38, .08, .23, LEATHER, 'cloth'], [0, .05, .125, .09, .08, .02, GOLD, 'metal']]);
      for (const { thigh, shin } of b.legs) {
        thigh.add([[0, -.17, 0, .11, .36, .11, BONE, 'bone'], [0, -.34, .02, .15, .09, .15, shade(BONE, .85), 'bone']]);
        shin.add([[0, -.15, 0, .09, .32, .09, BONE, 'bone'], [0, -.3, 0, .13, .1, .13, LEATHER, 'cloth'], [0, -.33, .08, .15, .07, .26, BONE, 'bone'], [-.04, -.34, .23, .03, .05, .06, BONE, 'bone'], [.04, -.34, .23, .03, .05, .06, BONE, 'bone']]);
      }
      const ribs = [[0, .28, -.06, .09, .56, .09, BONE, 'bone'], [0, .5, 0, .48, .08, .24, BONE, 'bone'], [0, .34, .12, .08, .3, .04, shade(BONE, .85), 'bone']];
      for (let k = 0; k < 3; k++) { const y = .42 - k * .1, w = .42 - k * .05; ribs.push([0, y, .1, w, .05, .05, BONE, 'bone'], [-w / 2, y, .02, .05, .05, .2, BONE, 'bone'], [w / 2, y, .02, .05, .05, .2, BONE, 'bone']); }
      ribs.push([-.32, .55, 0, .22, .13, .26, IRON, 'metal', 0, 0, .25], [-.36, .63, 0, .06, .1, .06, IRON, 'metal', 0, 0, .5], [.1, .3, .13, .08, .5, .02, LEATHER, 'cloth', 0, 0, .65]);
      b.chest.add(ribs);
      b.head.add([[0, .14, 0, .42, .34, .38, BONE, 'bone'], [0, .32, -.02, .34, .07, .3, BONE, 'bone'], [0, .2, .2, .4, .07, .05, shade(BONE, .9), 'bone'], [-.11, .11, .192, .13, .11, .02, DARK], [.11, .11, .192, .13, .11, .02, DARK], [0, .02, .2, .05, .07, .02, DARK], [-.19, 0, .1, .05, .1, .18, shade(BONE, .8), 'bone'], [.19, 0, .1, .05, .1, .18, shade(BONE, .8), 'bone'], [-.09, -.045, .17, .04, .07, .03, '#fff8e0'], [-.03, -.045, .18, .04, .08, .03, '#fff8e0'], [.03, -.045, .18, .04, .08, .03, '#fff8e0'], [.09, -.045, .17, .04, .07, .03, '#fff8e0']]).glow([[-.11, .11, .205, .06, .055, .01, '#ff3a3a'], [.11, .11, .205, .06, .055, .01, '#ff3a3a']]);
      const jaw = R.joint(b.head, 0, -.04, -.02);
      jaw.add([[0, -.08, .06, .28, .08, .26, BONE, 'bone'], [0, -.04, .18, .2, .04, .03, '#fff8e0'], [-.13, -.03, -.02, .05, .12, .08, BONE, 'bone'], [.13, -.03, -.02, .05, .12, .08, BONE, 'bone']]);
      for (const { up, fore } of b.arms) { up.add([[0, -.16, 0, .09, .33, .09, BONE, 'bone'], [0, -.3, 0, .12, .09, .12, shade(BONE, .85), 'bone']]); fore.add([[-.03, -.14, 0, .055, .28, .06, BONE, 'bone'], [.035, -.14, 0, .045, .28, .05, shade(BONE, .9), 'bone'], [0, -.26, 0, .12, .09, .12, LEATHER, 'cloth'], [0, -.33, .02, .11, .09, .1, BONE, 'bone']]); }
      const hand = R.joint(b.arms[1].fore, 0, -.33, .03);
      if (extra !== 'archer') {
        hand.add([[0, 0, -.08, .06, .06, .18, LEATHER, 'cloth'], [0, 0, -.19, .09, .09, .07, IRON, 'metal'], [0, 0, .04, .32, .07, .08, IRON, 'metal'], [0, 0, .42, .11, .035, .68, '#b8b4a8', 'crack'], [.05, 0, .5, .02, .04, .12, '#8a6a4a', 'crack'], [0, 0, .8, .07, .03, .12, '#c8c4b8', 'metal'], [0, 0, .89, .03, .025, .07, '#c8c4b8', 'metal']]);
        b.arms[0].fore.add([[-.11, -.2, .04, .07, .46, .46, c, 'wood', .785], [-.13, -.2, .04, .06, .38, .38, shade(c, .75), 'wood'], [-.17, -.2, .04, .05, .16, .16, IRON, 'metal', .785], [-.11, .05, .04, .08, .06, .4, IRON, 'metal'], [-.11, -.45, .04, .08, .06, .4, IRON, 'metal']]);
      }
      R.done();
      const rig = { ...R, b, jaw, hand, pose(m, t) {
        walkBiped(b, m, t, {});
        const [left, right] = b.arms;
        left.up.rotation.set(sin(m.gait * 2.3) * .5 * m.moving - .15 - (m.strike > 0 ? .2 : 0), 0, -.12); left.fore.rotation.x = -.8;
        right.up.rotation.set(swing(m, -sin(m.gait * 2.3) * .5 * m.moving - .15, -2.9, .55), swing(m, 0, .35, -.6), swing(m, .1, .5, -.2)); right.fore.rotation.x = swing(m, -.5, -1.3, -.05);
        hand.rotation.x = swing(m, .2, -.5, .5);
        b.chest.rotation.x += swing(m, 0, -.3, .45); b.chest.rotation.y += swing(m, 0, -.6, .7); b.hips.position.y -= swing(m, 0, .03, .12);
        jaw.rotation.x = .08 + m.wind * .45 + (m.strike > .4 ? .5 : 0) + abs(sin(t * 9 + m.id)) * .07 * m.moving;
      } };
      return rig;
    },
    archer(c) {
      const r = RIGS.skeleton(c, 'archer');
      const hood = kit.builder(2.4); hood.box(0, .26, -.04, .5, .2, .48, c, 'cloth').box(0, .1, -.22, .48, .3, .12, c, 'cloth').box(-.23, .1, -.02, .06, .3, .34, c, 'cloth').box(.23, .1, -.02, .06, .3, .34, c, 'cloth').box(0, .36, -.1, .34, .1, .3, shade(c, .8), 'cloth');
      r.meshes.push(withBase(hood.mesh(r.b.head.g)));
      const quiver = kit.builder(2.4); quiver.box(.14, .36, -.2, .18, .5, .14, LEATHER, 'cloth', 0, 0, -.4); for (let k = 0; k < 3; k++) quiver.box(.2 + k * .06, .66 + k * .02, -.2, .025, .2, .025, '#c8a878', 'wood', 0, 0, -.4).box(.24 + k * .065, .75 + k * .02, -.2, .07, .08, .02, '#d83a3a', 'cloth', 0, 0, -.4);
      r.meshes.push(withBase(quiver.mesh(r.b.chest.g)));
      const bow = new THREE.Group(); bow.position.set(0, -.33, .05); r.b.arms[0].fore.g.add(bow);
      const limb = kit.builder(2.4); limb.box(0, 0, .02, .07, .2, .1, LEATHER, 'cloth'); for (const s of [-1, 1]) limb.box(0, s * .24, -.01, .055, .3, .07, '#8a5a2b', 'wood', s * -.28).box(0, s * .46, -.1, .045, .2, .06, '#8a5a2b', 'wood', s * -.6).box(0, s * .55, -.17, .07, .07, .07, BONE, 'bone');
      r.meshes.push(withBase(limb.mesh(bow)));
      const string = kit.builder(); string.box(0, 0, -.18, .012, 1.08, .012, '#f4f0e0'); r.meshes.push(withBase(string.mesh(bow, kit.MATS.glow), true));
      const arrow = kit.builder(2.4); arrow.box(0, 0, .12, .025, .025, .74, '#c8a878', 'wood').box(0, 0, .52, .07, .07, .1, IRON, 'metal', 0, 0, .785).box(0, 0, -.22, .02, .12, .14, '#d83a3a', 'cloth');
      const nocked = arrow.mesh(bow); r.meshes.push(withBase(nocked));
      const base = r.pose;
      r.pose = (m, t) => {
        base(m, t);
        const [left, right] = r.b.arms, w = m.strike > 0 ? 1 - clamp((1 - m.strike - .4) / .6) : ease(clamp(m.wind));
        left.up.rotation.set(mix(left.up.rotation.x, -1.55, w), mix(0, -.1, w), mix(-.12, 0, w)); left.fore.rotation.x = mix(-.8, -.02, w); bow.rotation.x = mix(.6, 1.57, w);
        right.up.rotation.set(mix(right.up.rotation.x, -1.45, w), mix(0, -.55, w), 0); right.fore.rotation.x = mix(-.5, m.strike > 0 ? -.4 : -2.3, w);
        r.b.chest.rotation.y = mix(r.b.chest.rotation.y, .5, w); r.b.head.rotation.y = -r.b.chest.rotation.y * .8;
        nocked.visible = m.wind > .15 && m.strike <= 0; nocked.position.z = -m.wind * .2;
      };
      return r;
    },
    knight(c) {
      const R = kit.rig(), b = biped(R, { hip: .74, gap: .19, neck: .72, shoulder: .47, upper: .36 }), steel = '#b8c0d4', deep = '#5a6078';
      b.hips.add([[0, 0, 0, .52, .18, .34, deep, 'metal'], [0, -.16, .17, .2, .34, .05, c, 'cloth'], [0, -.14, -.17, .4, .3, .05, shade(c, .7), 'cloth'], [-.24, -.1, 0, .14, .24, .36, steel, 'metal', 0, 0, .2], [.24, -.1, 0, .14, .24, .36, steel, 'metal', 0, 0, -.2], [0, .1, 0, .56, .09, .37, LEATHER, 'cloth'], [0, .1, .2, .14, .11, .02, GOLD, 'metal']]);
      for (const { thigh, shin } of b.legs) {
        thigh.add([[0, -.18, 0, .2, .4, .22, deep, 'cloth'], [0, -.16, .09, .22, .3, .08, steel, 'metal']]);
        shin.add([[0, .01, .09, .19, .16, .1, GOLD, 'metal'], [0, -.16, 0, .21, .34, .23, steel, 'metal'], [0, -.33, .08, .25, .12, .38, deep, 'metal'], [0, -.31, .27, .18, .08, .05, steel, 'metal']]);
      }
      b.chest.add([[0, .34, 0, .66, .5, .42, steel, 'metal'], [0, .1, 0, .54, .14, .36, deep, 'metal'], [0, .4, .23, .5, .34, .05, shade(steel, 1.08), 'metal'], [0, .32, .265, .18, .4, .02, c, 'cloth'], [0, .46, .28, .12, .12, .02, GOLD, 'metal', 0, 0, .785], [0, .62, 0, .4, .1, .36, deep, 'metal']]);
      for (const s of [-1, 1]) b.chest.add([[s * .47, .6, 0, .3, .2, .4, steel, 'metal', 0, 0, s * -.25], [s * .53, .48, 0, .26, .12, .36, deep, 'metal', 0, 0, s * -.35], [s * .5, .74, 0, .08, .14, .08, GOLD, 'metal', 0, 0, s * -.6], [s * .42, .72, 0, .2, .05, .42, GOLD, 'metal', 0, 0, s * -.25]]);
      b.head.add([[0, .18, 0, .42, .4, .42, steel, 'metal'], [0, .41, 0, .34, .1, .36, steel, 'metal'], [0, .2, .222, .34, .065, .02, DARK], [0, .08, .222, .05, .2, .02, DARK], [0, .28, .23, .46, .06, .03, GOLD, 'metal'], [-.22, .1, 0, .06, .26, .3, deep, 'metal'], [.22, .1, 0, .06, .26, .3, deep, 'metal'], [0, .47, 0, .08, .08, .4, GOLD, 'metal']]).glow([[-.09, .2, .235, .07, .04, .01, '#ff5a3a'], [.09, .2, .235, .07, .04, .01, '#ff5a3a']]);
      const plume = R.joint(b.head, 0, .52, -.06);
      plume.add([[0, .08, -.02, .1, .22, .2, c, 'fur'], [0, .1, -.2, .09, .2, .22, c, 'fur', .3], [0, .02, -.36, .08, .15, .2, shade(c, .8), 'fur', .7]]);
      const cape = R.joint(b.chest, 0, .6, -.23), tail = R.joint(cape, 0, -.46, 0);
      cape.add([[0, -.23, -.02, .62, .48, .05, c, 'cloth']]); tail.add([[0, -.18, -.02, .7, .38, .05, c, 'cloth'], [-.2, -.4, -.02, .2, .12, .05, c, 'cloth'], [.22, -.38, -.02, .18, .09, .05, c, 'cloth']]);
      for (const { up, fore } of b.arms) { up.add([[0, -.18, 0, .18, .36, .2, deep, 'cloth'], [0, -.1, 0, .22, .16, .24, steel, 'metal'], [0, -.36, 0, .21, .12, .22, GOLD, 'metal']]); fore.add([[0, -.16, 0, .2, .28, .22, steel, 'metal'], [0, -.34, 0, .19, .14, .2, deep, 'metal']]); }
      b.arms[0].fore.add([[-.16, -.18, .12, .1, .86, .6, c, 'metal'], [-.215, -.18, .12, .02, .7, .46, shade(c, 1.25), 'metal'], [-.23, -.12, .12, .02, .3, .1, GOLD, 'metal'], [-.23, -.12, .12, .02, .1, .34, GOLD, 'metal'], [-.16, .27, .12, .12, .08, .66, steel, 'metal'], [-.16, -.66, .12, .11, .14, .34, steel, 'metal']]);
      const hand = R.joint(b.arms[1].fore, 0, -.36, .03);
      hand.add([[0, 0, -.1, .07, .07, .26, LEATHER, 'cloth'], [0, 0, -.26, .12, .12, .09, GOLD, 'metal', 0, 0, .785], [0, 0, .06, .46, .09, .1, GOLD, 'metal'], [0, 0, .66, .17, .045, 1.1, '#dfe6f4', 'metal'], [0, 0, .62, .04, .06, .9, deep, 'metal'], [0, 0, 1.26, .1, .04, .14, '#dfe6f4', 'metal'], [0, 0, 1.37, .045, .035, .1, '#dfe6f4', 'metal']]);
      R.done();
      return { ...R, pose(m, t) {
        walkBiped(b, m, t, { pace: 2, stride: .6 });
        const [left, right] = b.arms;
        left.up.rotation.set(m.stun > 0 ? .1 : -.55, .3, -.16); left.fore.rotation.x = -.75;
        right.up.rotation.set(swing(m, -.35 + sin(t * 2 + m.id) * .04, -3, .5), swing(m, 0, .5, -.8), swing(m, .15, .6, -.25)); right.fore.rotation.x = swing(m, -.7, -1.2, -.05); hand.rotation.x = swing(m, -.35, -.7, .45);
        b.chest.rotation.x += swing(m, 0, -.32, .5); b.chest.rotation.y += swing(m, 0, -.7, .65); b.hips.position.y -= swing(m, 0, .02, .16);
        b.legs[0].thigh.rotation.x += swing(m, 0, .25, -.6); b.legs[0].shin.rotation.x += swing(m, 0, .1, .55);
        cape.rotation.x = .12 + m.moving * .55 + sin(t * 5 + m.id) * .05; tail.rotation.x = .08 + m.moving * .35 + sin(t * 6.5 + m.id) * .12; plume.rotation.x = -m.moving * .35 + sin(t * 6 + m.id) * .1;
      } };
    },
    brute(c) {
      const R = kit.rig(), b = biped(R, { hip: 1, gap: .34, neck: 1.06, shoulder: .86, upper: .6 }), skin = c, hide = shade(c, 1.25);
      b.hips.add([[0, .02, 0, .9, .36, .6, shade(skin, .85), 'scale'], [0, -.28, .3, .42, .46, .08, LEATHER, 'fur'], [0, -.26, -.3, .66, .42, .08, LEATHER, 'fur'], [0, .16, 0, .98, .16, .66, '#3a2a1c', 'cloth'], [0, .16, .35, .26, .24, .06, BONE, 'bone'], [-.06, .19, .385, .05, .06, .02, DARK], [.06, .19, .385, .05, .06, .02, DARK]]);
      for (const { thigh, shin } of b.legs) { thigh.add([[0, -.24, 0, .42, .56, .46, skin, 'scale']]); shin.add([[0, -.2, 0, .36, .42, .4, shade(skin, .9), 'scale'], [0, -.2, 0, .4, .14, .44, IRON, 'metal'], [0, -.45, .12, .46, .16, .66, shade(skin, .75), 'scale'], [-.14, -.47, .47, .1, .1, .1, BONE, 'bone'], [.02, -.47, .47, .1, .1, .1, BONE, 'bone'], [.17, -.47, .46, .09, .09, .09, BONE, 'bone']]); }
      b.chest.add([[0, .34, 0, 1.06, .56, .68, skin, 'scale'], [0, .76, -.04, 1.42, .56, .8, skin, 'scale'], [0, .34, .34, .76, .46, .1, hide, 'plain'], [-.3, .76, .38, .5, .32, .08, hide, 'scale'], [.3, .76, .38, .5, .32, .08, hide, 'scale'], [0, 1.08, -.12, .9, .22, .6, shade(skin, .8), 'scale'], [0, .5, .42, .12, 1, .04, LEATHER, 'cloth', 0, 0, .68], [0, .5, .44, .2, .2, .04, IRON, 'metal', 0, 0, .785]]);
      for (let k = 0; k < 4; k++) b.chest.add([[0, .5 + k * .2, -.44, .14, .14, .24, BONE, 'bone', .5]]);
      for (const s of [-1, 1]) b.chest.add([[s * .84, 1.08, 0, .58, .28, .72, '#4a4652', 'metal', 0, 0, s * -.28], [s * .94, .92, 0, .46, .18, .64, IRON, 'metal', 0, 0, s * -.4], [s * .92, 1.34, .14, .14, .34, .14, BONE, 'bone', 0, 0, s * -.5], [s * .84, 1.32, -.2, .12, .26, .12, BONE, 'bone', -.3, 0, s * -.3]]);
      b.head.add([[0, .2, .16, .56, .46, .5, skin, 'scale'], [0, .34, .36, .62, .14, .2, shade(skin, .75), 'scale'], [0, .04, .44, .5, .2, .14, shade(skin, .9), 'scale'], [0, .2, .46, .18, .18, .12, hide, 'plain'], [-.2, .08, .53, .09, .26, .09, '#fff3d0', 'bone', -.2], [.2, .08, .53, .09, .26, .09, '#fff3d0', 'bone', -.2], [-.36, .22, .1, .2, .14, .1, skin, 'scale', 0, 0, -.3], [.36, .22, .1, .2, .14, .1, skin, 'scale', 0, 0, .3], [-.3, .5, .14, .18, .22, .18, BONE, 'bone', 0, 0, .6], [.3, .5, .14, .18, .22, .18, BONE, 'bone', 0, 0, -.6], [-.46, .68, .14, .12, .24, .12, BONE, 'bone', 0, 0, .15], [.46, .68, .14, .12, .24, .12, BONE, 'bone', 0, 0, -.15]]).glow([[-.15, .26, .465, .11, .07, .01, '#ffd23d'], [.15, .26, .465, .11, .07, .01, '#ffd23d']]);
      const jaw = R.joint(b.head, 0, -.02, .14); jaw.add([[0, -.08, .18, .52, .14, .46, shade(skin, .85), 'scale'], [-.16, .02, .38, .07, .12, .07, '#fff3d0', 'bone'], [.16, .02, .38, .07, .12, .07, '#fff3d0', 'bone'], [0, -.01, .3, .34, .02, .24, '#7a1f2a']]);
      for (const { up, fore } of b.arms) { up.add([[0, -.26, 0, .4, .6, .42, skin, 'scale'], [0, -.5, 0, .44, .14, .46, LEATHER, 'cloth']]); fore.add([[0, -.24, 0, .46, .52, .48, shade(skin, .92), 'scale'], [0, -.34, 0, .52, .22, .54, IRON, 'metal'], [0, -.62, .03, .44, .3, .42, skin, 'scale'], [-.12, -.64, .27, .1, .14, .1, hide], [.02, -.64, .27, .1, .14, .1, hide], [.15, -.64, .26, .09, .13, .09, hide]]); }
      const club = R.joint(b.arms[1].fore, 0, -.62, .05);
      club.add([[0, 0, .1, .18, .18, .7, '#5a3a1c', 'wood'], [0, 0, .8, .32, .32, .9, '#6a4428', 'bark'], [0, 0, 1.42, .56, .56, .66, '#5a3a22', 'bark'], [0, 0, 1.2, .6, .6, .1, IRON, 'metal'], [0, 0, 1.66, .6, .6, .1, IRON, 'metal']]);
      for (let k = 0; k < 8; k++) { const a = k * .785; club.add([[sin(a) * .36, cos(a) * .36, 1.3 + (k % 2) * .24, .09, .2, .09, '#d8d4e0', 'metal', 0, 0, -a]]); }
      R.done();
      return { ...R, pose(m, t) {
        walkBiped(b, m, t, { pace: 1.5, stride: .55, crouch: .12 });
        const [left, right] = b.arms, breathe = sin(t * 2.4) * .05;
        left.up.rotation.set(swing(m, sin(m.gait * 1.5) * .5 * m.moving - .1, -2.7, .15), 0, swing(m, -.28 - breathe, -.2, .1)); left.fore.rotation.x = swing(m, -.4, -.9, -.2);
        right.up.rotation.set(swing(m, -sin(m.gait * 1.5) * .5 * m.moving - .2, -3.05, .2), 0, swing(m, .28 + breathe, .15, -.1)); right.fore.rotation.x = swing(m, -.55, -1, -.1); club.rotation.x = swing(m, .25, -.8, .3);
        b.chest.rotation.x += swing(m, .12, -.42, .72); b.hips.position.y -= swing(m, 0, -.14, .3);
        b.head.rotation.x += swing(m, -.1, -.3, .25); jaw.rotation.x = .1 + m.wind * .6 + (m.strike > .3 ? .4 : 0) + clamp(sin(t * .9 + m.id) - .9) * 3;
      } };
    },
    slime(c) {
      const R = kit.rig(), body = R.joint(R.root), light = shade(c, 1.45), dark = shade(c, .6);
      body.add([[0, .06, 0, 1.02, .14, 1.02, dark], [0, .24, 0, .96, .26, .96, c], [0, .47, 0, .84, .24, .84, c], [0, .65, 0, .62, .16, .62, c], [0, .76, -.02, .36, .09, .36, c], [-.54, .08, .2, .14, .12, .14, c], [.5, .07, -.3, .18, .11, .18, c], [.3, .06, .54, .1, .09, .1, c], [-.2, .44, .425, .14, .17, .02, '#10131f'], [.2, .44, .425, .14, .17, .02, '#10131f'], [0, .26, .485, .22, .07, .02, '#10131f'], [-.06, .28, .49, .05, .05, .02, '#ffffff'], [-.3, .33, .43, .09, .05, .02, '#ff9ab0'], [.3, .33, .43, .09, .05, .02, '#ff9ab0']])
        .glow([[-.17, .48, .44, .045, .055, .01, '#ffffff'], [.23, .48, .44, .045, .055, .01, '#ffffff'], [-.26, .64, .32, .18, .06, .03, light], [-.34, .52, .41, .06, .12, .02, light], [.24, .7, .26, .07, .04, .06, '#ffffff'], [.43, .34, .2, .02, .14, .06, light]]);
      const core = R.joint(body, 0, .8, 0); core.glow([[0, .06, 0, .13, .13, .13, light], [.09, .13, -.04, .06, .06, .06, '#ffffff']]);
      R.done();
      return { ...R, pose(m, t) {
        const h = abs(sin(m.gait * 1.35)) * m.moving, k = m.strike > 0 ? sin(m.strike * PI) : 0, sq = m.wind * .45 + (1 - abs(sin(m.gait * 1.35))) * .24 * m.moving + sin(t * 4 + m.id) * .045 - k * .35;
        body.position.set(0, h * .6 + k * .35, k * .35); body.scale.set(1 + sq, 1 - sq * .9, 1 + sq); body.rotation.x = k * .3 - h * .12; body.rotation.z = sin(t * 2.3 + m.id) * .04;
        core.position.y = .84 + sin(t * 3 + m.id) * .07 + h * .2; core.rotation.set(t * 1.7, t * 2.2, 0);
      } };
    },
    bat(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, 1.2, 0), head = R.joint(body, 0, .2, .08), dark = shade(c, .65), skin = shade(c, 1.3);
      body.add([[0, 0, 0, .36, .38, .3, c, 'fur'], [0, -.02, .15, .24, .26, .04, shade(c, 1.2), 'fur'], [0, -.23, -.04, .22, .12, .2, dark, 'fur'], [-.08, -.33, 0, .05, .14, .05, dark], [.08, -.33, 0, .05, .14, .05, dark], [-.08, -.41, .04, .09, .03, .11, BONE, 'bone'], [.08, -.41, .04, .09, .03, .11, BONE, 'bone'], [0, .12, -.14, .3, .2, .1, dark, 'fur']]);
      head.add([[0, .06, 0, .34, .3, .28, c, 'fur'], [-.15, .3, 0, .11, .24, .08, c, 'fur', 0, 0, .25], [.15, .3, 0, .11, .24, .08, c, 'fur', 0, 0, -.25], [-.15, .29, .04, .05, .16, .02, '#d87a9a', 'plain', 0, 0, .25], [.15, .29, .04, .05, .16, .02, '#d87a9a', 'plain', 0, 0, -.25], [0, -.01, .16, .13, .09, .07, skin], [-.03, .005, .198, .03, .03, .01, DARK], [.03, .005, .198, .03, .03, .01, DARK], [-.06, -.09, .15, .035, .1, .03, '#fff8e0'], [.06, -.09, .15, .035, .1, .03, '#fff8e0']]).glow([[-.085, .11, .145, .07, .06, .01, '#ff3a4a'], [.085, .11, .145, .07, .06, .01, '#ff3a4a']]);
      const wings = [-1, 1].map(s => {
        const a = R.joint(body, s * .16, .08, -.04), tip = R.joint(a, s * .52, 0, 0);
        a.add([[s * .26, .02, .06, .54, .055, .06, skin, 'bone'], [s * .24, -.01, -.1, .46, .025, .28, dark, 'cloth'], [s * .12, -.01, -.27, .2, .025, .12, dark, 'cloth']]);
        tip.add([[s * .24, .02, .06, .5, .045, .05, skin, 'bone'], [s * .16, 0, -.11, .05, .03, .36, skin, 'bone', s * -.3], [s * .38, 0, -.09, .045, .03, .3, skin, 'bone', s * .2], [s * .22, -.012, -.1, .42, .02, .26, dark, 'cloth'], [s * .12, -.012, -.26, .12, .02, .1, dark, 'cloth'], [s * .34, -.012, -.25, .1, .02, .09, dark, 'cloth'], [s * .5, .02, .06, .06, .06, .1, BONE, 'bone']]);
        return { a, tip, s };
      });
      R.done();
      return { ...R, pose(m, t) {
        const f = sin(t * (15 + m.wind * 8) + m.id);
        for (const w of wings) { w.a.rotation.z = -w.s * (f * .7 + .1 - (m.strike > 0 ? .6 : 0)); w.tip.rotation.z = -w.s * (sin(t * 15 + m.id - 1) * .75 + (m.strike > 0 ? -.5 : 0)); w.a.rotation.y = w.s * swing(m, 0, -.3, .7); }
        body.position.set(0, 1.15 + sin(t * 4 + m.id) * .14 - f * .06 + swing(m, 0, .55, -.6), swing(m, 0, -.3, .5));
        body.rotation.x = swing(m, .15 * m.moving, -.55, .85); head.rotation.x = -body.rotation.x * .5 + swing(m, 0, -.2, .4);
      } };
    },
    boar(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, .66, 0), dark = shade(c, .6);
      body.add([[0, .04, .12, .82, .68, .62, c, 'fur'], [0, -.02, -.36, .7, .56, .46, shade(c, .9), 'fur'], [0, -.3, -.02, .56, .14, .9, shade(c, 1.2), 'fur'], [0, .42, .2, .3, .12, .46, dark, 'fur']]);
      for (let k = 0; k < 7; k++) body.add([[0, .46 - (k > 3 ? (k - 3) * .08 : 0), .4 - k * .14, .08, .2 - k * .012, .07, '#2a1c14', 'fur', -.45]]);
      const head = R.joint(body, 0, .02, .48);
      head.add([[0, .02, .14, .54, .48, .36, c, 'fur'], [0, -.06, .4, .34, .28, .24, shade(c, 1.1), 'fur'], [0, -.06, .54, .3, .22, .08, '#e8a0a0'], [-.07, -.05, .585, .06, .08, .01, DARK], [.07, -.05, .585, .06, .08, .01, DARK], [-.22, -.13, .42, .08, .1, .16, '#fff3d0', 'bone', 0, 0, -.4], [.22, -.13, .42, .08, .1, .16, '#fff3d0', 'bone', 0, 0, .4], [-.29, -.02, .46, .065, .2, .07, '#fff3d0', 'bone', .15, 0, -.25], [.29, -.02, .46, .065, .2, .07, '#fff3d0', 'bone', .15, 0, .25], [-.26, .3, .06, .16, .22, .08, dark, 'fur', .2, 0, .4], [.26, .3, .06, .16, .22, .08, dark, 'fur', .2, 0, -.4], [0, .22, .325, .44, .09, .04, dark, 'fur']]).glow([[-.16, .12, .328, .09, .065, .01, '#ff5a2a'], [.16, .12, .328, .09, .065, .01, '#ff5a2a']]);
      const tail = R.joint(body, 0, .1, -.6); tail.add([[0, 0, -.1, .08, .08, .22, c, 'fur', .5], [0, -.08, -.22, .14, .14, .12, '#2a1c14', 'fur']]);
      const legs = [[-.29, .3], [.29, .3], [-.27, -.4], [.27, -.4]].map(([x, z]) => { const hip = R.joint(body, x, -.18, z), knee = R.joint(hip, 0, -.22, 0); hip.add([[0, -.1, 0, .23, .3, .26, c, 'fur']]); knee.add([[0, -.08, 0, .15, .18, .17, dark, 'fur'], [0, -.2, .02, .18, .1, .22, '#2a1c14', 'bone']]); return { hip, knee }; });
      R.done();
      return { ...R, pose(m, t) {
        const run = m.charging > 0 ? 1 : m.moving, g = m.gait * (m.charging > 0 ? 3.4 : 2.6);
        legs.forEach((l, k) => { const p = g + (k < 2 ? 0 : 2.4) + (k % 2) * .5; l.hip.rotation.x = sin(p) * .85 * run + (k < 2 ? m.wind * (k === 0 ? -.8 + sin(t * 22) * .5 : .2) : -m.wind * .3); l.knee.rotation.x = clamp(-cos(p)) * 1.1 * run + (k === 0 ? m.wind * .9 : 0); });
        body.position.set(m.wind ? sin(t * 55) * .035 * m.wind : 0, .66 + abs(sin(g)) * .09 * run, 0); body.rotation.x = m.wind * .22 + (m.charging > 0 ? sin(g) * .13 : 0);
        head.rotation.x = m.wind * .5 + (m.charging > 0 ? .34 : 0) + sin(t * 2 + m.id) * .07 * (1 - run) + swing({ wind: 0, strike: m.strike }, 0, 0, -.6); head.rotation.y = sin(t * .8 + m.id) * .2 * (1 - run);
        tail.rotation.y = sin(t * 11 + m.id) * .5; tail.rotation.x = run * .6;
      } };
    },
    spider(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, .5, 0), dark = shade(c, .55);
      body.add([[0, 0, .14, .52, .34, .48, c, 'fur'], [0, .12, .16, .36, .14, .36, shade(c, 1.15), 'fur']]);
      const rump = R.joint(body, 0, .06, -.14);
      rump.add([[0, .08, -.34, .72, .54, .66, c, 'fur'], [0, .36, -.34, .48, .12, .46, shade(c, 1.1), 'fur'], [0, .06, -.7, .4, .34, .14, dark, 'fur'], [0, -.02, -.8, .12, .12, .1, BONE, 'bone']]).glow([[0, .43, -.22, .15, .02, .2, '#ff2a6d'], [0, .43, -.46, .24, .02, .12, '#ff2a6d'], [-.28, .2, -.68, .09, .09, .02, '#ff2a6d'], [.28, .2, -.68, .09, .09, .02, '#ff2a6d']]);
      body.glow([[-.09, .08, .385, .1, .09, .01, '#ff2a3d'], [.09, .08, .385, .1, .09, .01, '#ff2a3d'], [-.2, .12, .385, .055, .055, .01, '#ff6a3d'], [.2, .12, .385, .055, .055, .01, '#ff6a3d'], [-.06, .18, .385, .045, .045, .01, '#ff6a3d'], [.06, .18, .385, .045, .045, .01, '#ff6a3d']]);
      const fangs = [-1, 1].map(s => { const f = R.joint(body, s * .11, -.08, .36); f.add([[0, -.04, .04, .13, .16, .12, dark, 'fur'], [0, -.16, .08, .06, .14, .06, BONE, 'bone', -.35]]); return f; });
      const legs = [];
      for (let k = 0; k < 8; k++) {
        const s = k % 2 ? 1 : -1, row = k >> 1, hip = R.joint(body, s * .24, -.02, .32 - row * .2), knee = R.joint(hip, s * .46, .28, 0), turn = s * ((row - 1.5) * -.5);
        hip.add([[s * .23, .14, 0, .54, .09, .1, c, 'fur', 0, 0, s * .54], [s * .46, .28, 0, .13, .13, .13, dark]]);
        knee.add([[s * .14, -.2, 0, .075, .5, .085, dark, 'fur', 0, 0, s * .6], [s * .3, -.52, 0, .055, .32, .06, '#14101c', 'bone', 0, 0, s * .24], [s * .34, -.68, 0, .05, .06, .08, BONE, 'bone']]);
        legs.push({ hip, knee, s, k, row, turn });
      }
      R.done();
      return { ...R, pose(m, t) {
        const air = m.leap > 0 ? 1 : 0, up = air ? sin(clamp(1 - m.leap / .45) * PI) * 1.6 : 0;
        for (const l of legs) { const p = m.gait * 6 + (l.row % 2) * PI + (l.s > 0 ? 0 : PI), lift = clamp(sin(p)) * m.moving; l.hip.rotation.set(0, l.turn + l.s * cos(p) * .32 * m.moving, l.s * (lift * .4 + (air ? .55 : 0) + (l.row === 0 ? m.wind * 1.1 : -m.wind * .18) + (m.strike > 0 && l.row === 0 ? -.5 : 0) + sin(t * 3 + l.k) * .025)); l.knee.rotation.z = -l.s * (lift * .35 - (air ? .5 : 0)); }
        body.position.set(0, .5 - m.wind * .14 + sin(t * 4 + m.id) * .025 + up, swing(m, 0, -.15, .4)); body.rotation.x = -m.wind * .42 + (air ? .35 : 0) + swing({ wind: 0, strike: m.strike }, 0, 0, .35);
        rump.rotation.x = sin(t * 3 + m.id) * .06 + m.wind * .35; fangs.forEach((f, k) => f.rotation.z = (k ? 1 : -1) * (.1 + m.wind * .55 + abs(sin(t * 7)) * .08));
      } };
    },
    wisp(c) {
      const R = kit.rig(), core = R.joint(R.root, 0, 1.05, 0), light = shade(c, 1.4);
      core.glow([[0, 0, 0, .34, .34, .34, c], [0, 0, 0, .34, .34, .34, c], [0, 0, .18, .2, .2, .02, '#ffffff'], [-.07, .03, .2, .07, .1, .01, DARK], [.07, .03, .2, .07, .1, .01, DARK], [0, -.07, .2, .1, .04, .01, DARK]]);
      const shell = R.joint(core), inner = R.joint(core);
      for (const [x, y, z] of [[1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1], [1, 1, -1], [-1, 1, -1], [1, -1, -1], [-1, -1, -1]]) shell.add([[x * .27, y * .27, z * .27, .14, .14, .14, '#3a3450', 'crack']]).glow([[x * .32, y * .32, z * .32, .07, .07, .07, light]]);
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; inner.glow([[sin(a) * .52, 0, cos(a) * .52, .09, k % 3 ? .04 : .14, .035, k % 3 ? c : '#ffffff', 'plain', 0, a]]); }
      const flames = Array.from({ length: 7 }, (_, k) => { const f = R.joint(R.root, 0, 1, 0); f.glow([[0, 0, 0, .14, .2, .14, k % 2 ? c : light], [0, .14, 0, .07, .12, .07, '#ffffff']]); return f; });
      R.done();
      return { ...R, pose(m, t) {
        const w = m.wind;
        core.position.y = 1.05 + sin(t * 4.5 + m.id) * .18; core.scale.setScalar(1 + w * 1.05 + (w ? sin(t * 48) * .13 : 0)); core.rotation.y = sin(t * 1.5 + m.id) * .5;
        shell.rotation.set(t * 1.3, t * 1.9, 0); shell.scale.setScalar(1 + w * .5); inner.rotation.set(.5 + sin(t) * .3, t * (2.5 + w * 8), .3);
        flames.forEach((f, k) => { const a = t * (3.4 + w * 9) + k * .898, r = .66 - w * .34; f.position.set(sin(a) * r, core.position.y + cos(a * 1.4) * .36, cos(a) * r); f.scale.setScalar(.7 + sin(t * 9 + k) * .25 + w * .5); f.rotation.y = a; });
      } };
    },
    mage(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, .16, 0), dark = shade(c, .6), skin = '#d8c8a8';
      const hem = R.joint(body, 0, .28, 0);
      hem.add([[0, -.1, 0, .86, .2, .74, dark, 'cloth'], [0, -.16, 0, .9, .06, .78, GOLD, 'metal']]); for (let k = 0; k < 7; k++) { const a = k * .9; hem.add([[sin(a) * .4, -.26, cos(a) * .34, .16, .16, .1, dark, 'cloth', 0, a]]); }
      body.add([[0, .36, 0, .7, .28, .58, c, 'cloth'], [0, .62, 0, .56, .3, .46, c, 'cloth'], [0, .92, 0, .48, .36, .38, c, 'cloth'], [0, .68, 0, .58, .09, .49, LEATHER, 'cloth'], [0, .5, .295, .14, .5, .03, shade(c, 1.35), 'cloth'], [0, .68, .255, .13, .13, .03, GOLD, 'metal', 0, 0, .785], [.3, .6, .12, .14, .2, .1, '#5a2a2a', 'cloth'], [.3, .6, .175, .1, .14, .02, BONE, 'bone'], [-.3, 1.06, 0, .24, .1, .42, dark, 'cloth', 0, 0, .25], [.3, 1.06, 0, .24, .1, .42, dark, 'cloth', 0, 0, -.25], [0, 1.1, -.16, .5, .26, .1, dark, 'cloth', -.25]]).glow([[0, .9, .198, .1, .1, .01, '#39ffef']]);
      const head = R.joint(body, 0, 1.18, 0);
      head.add([[0, .14, 0, .38, .32, .34, DARK], [0, .34, -.02, .48, .1, .46, c, 'cloth'], [-.21, .13, -.01, .08, .34, .4, c, 'cloth'], [.21, .13, -.01, .08, .34, .4, c, 'cloth'], [0, .14, -.2, .46, .36, .08, c, 'cloth'], [0, .44, -.08, .34, .14, .32, c, 'cloth', -.2], [0, .55, -.18, .2, .16, .2, dark, 'cloth', -.55], [0, .58, -.32, .1, .1, .14, dark, 'cloth', -1], [0, .3, .225, .5, .04, .03, GOLD, 'metal']]).glow([[-.085, .16, .175, .08, .045, .01, '#39ffef'], [.085, .16, .175, .08, .045, .01, '#39ffef']]);
      const arms = [-1, 1].map(s => { const a = R.joint(body, s * .33, 1.02, 0); a.add([[s * .02, -.18, 0, .18, .34, .2, c, 'cloth'], [s * .03, -.4, .02, .24, .16, .26, dark, 'cloth'], [s * .03, -.49, .03, .25, .04, .27, GOLD, 'metal'], [s * .03, -.56, .05, .12, .12, .12, skin], [s * .03, -.62, .1, .03, .08, .03, skin]]); return a; });
      const staff = R.joint(arms[1], .03, -.56, .08);
      staff.add([[0, .2, 0, .08, 1.5, .08, '#4a3426', 'bark'], [0, .92, 0, .18, .08, .18, GOLD, 'metal'], [-.13, 1.08, 0, .06, .3, .08, GOLD, 'metal', 0, 0, .45], [.13, 1.08, 0, .06, .3, .08, GOLD, 'metal', 0, 0, -.45], [0, -.56, 0, .12, .12, .12, IRON, 'metal']]).glow([[0, 1.14, 0, .18, .18, .18, '#ff5ef0'], [0, 1.14, 0, .12, .28, .12, '#ffc8f8']]);
      const runes = R.joint(body, 0, .7, 0); for (let k = 0; k < 6; k++) { const a = k * 1.047; runes.glow([[sin(a) * .8, 0, cos(a) * .8, .14, .18, .02, '#c86aff', 'rune', 0, a]]); }
      const orb = R.joint(body); orb.glow([[0, 0, 0, .2, .2, .2, '#ff5ef0'], [0, 0, 0, .1, .1, .34, '#ffffff'], [0, 0, 0, .34, .1, .1, '#ffffff']]);
      R.done();
      return { ...R, pose(m, t) {
        const w = ease(clamp(m.wind)), k = m.strike;
        body.position.y = .22 + sin(t * 2.3 + m.id) * .12 + w * .28; hem.rotation.x = m.moving * .3; hem.rotation.y = sin(t * 1.7 + m.id) * .12;
        arms[0].rotation.set(swing(m, -.2, -2.6, -1.4), 0, swing(m, -.2, -.6, .1)); arms[1].rotation.set(swing(m, -.45, -2.5, -1.1), 0, swing(m, .12, .4, -.1)); staff.rotation.x = -arms[1].rotation.x * .9 + swing(m, 0, -.3, 1.1);
        head.rotation.set(-w * .3 + (k > 0 ? .25 : 0), sin(t * .8 + m.id) * .2 * (1 - w), 0); body.rotation.x = swing(m, .06 * m.moving, -.18, .3);
        runes.rotation.y = t * (1 + w * 7); runes.position.y = .6 + w * .9; runes.scale.setScalar(.75 + w * .6);
        orb.position.set(sin(t * 2.6) * .72 * (1 - w), 1 + w * 1.25, cos(t * 2.6) * .72 * (1 - w) + w * .5); orb.rotation.set(t * 4, t * 5, 0); orb.scale.setScalar(.8 + w * 1.9 + k);
      } };
    },
    necro(c) {
      const R = kit.rig(), body = R.joint(R.root, 0, .2, 0), robe = '#1c1628';
      const tatters = Array.from({ length: 9 }, (_, k) => { const a = k / 9 * 6.283, j = R.joint(body, sin(a) * .3, .5, cos(a) * .24); j.add([[0, -.22, 0, .2, .46, .07, k % 2 ? robe : c, 'cloth', 0, a], [0, -.5, 0, .1, .16, .05, robe, 'cloth', 0, a]]); return j; });
      body.add([[0, .66, 0, .6, .4, .46, robe, 'cloth'], [0, 1.04, -.03, .44, .4, .3, robe, 'cloth'], [0, .86, 0, .54, .1, .4, LEATHER, 'cloth'], [0, .86, .22, .12, .14, .03, BONE, 'bone'], [0, 1.1, .1, .07, .36, .06, BONE, 'bone'], [-.14, 1.2, .13, .22, .05, .05, BONE, 'bone'], [.14, 1.2, .13, .22, .05, .05, BONE, 'bone'], [-.12, 1.09, .13, .18, .045, .05, BONE, 'bone'], [.12, 1.09, .13, .18, .045, .05, BONE, 'bone'], [-.36, 1.28, 0, .28, .16, .4, c, 'cloth', 0, 0, .3], [.36, 1.28, 0, .28, .16, .4, c, 'cloth', 0, 0, -.3], [-.38, 1.4, 0, .15, .14, .15, BONE, 'bone'], [.38, 1.4, 0, .15, .14, .15, BONE, 'bone'], [0, 1.4, -.18, .66, .42, .08, c, 'cloth', -.3]]).glow([[0, 1.14, .09, .1, .1, .03, '#5cff9a']]);
      const head = R.joint(body, 0, 1.46, .02);
      head.add([[0, .14, 0, .34, .3, .3, BONE, 'bone'], [-.085, .15, .152, .1, .09, .01, DARK], [.085, .15, .152, .1, .09, .01, DARK], [0, -.03, .06, .22, .08, .2, BONE, 'bone'], [0, -.01, .165, .16, .05, .01, DARK], [0, .3, -.03, .42, .12, .38, robe, 'cloth'], [-.2, .12, -.04, .08, .38, .34, robe, 'cloth'], [.2, .12, -.04, .08, .38, .34, robe, 'cloth']]).glow([[-.085, .15, .16, .055, .055, .01, '#5cff9a'], [.085, .15, .16, .055, .055, .01, '#5cff9a']]);
      for (const s of [-1, 1]) head.add([[s * .22, .42, -.02, .07, .3, .07, BONE, 'bone', 0, 0, s * -.55], [s * .38, .58, -.02, .055, .26, .055, BONE, 'bone', 0, 0, s * -.12], [s * .28, .6, -.02, .05, .18, .05, BONE, 'bone', 0, 0, s * .45], [s * .46, .7, -.02, .045, .16, .045, BONE, 'bone', 0, 0, s * -.8]]);
      const arms = [-1, 1].map(s => { const a = R.joint(body, s * .4, 1.24, 0); a.add([[s * .02, -.18, 0, .14, .34, .15, robe, 'cloth'], [s * .03, -.4, .02, .2, .14, .2, c, 'cloth'], [s * .03, -.54, .04, .05, .2, .05, BONE, 'bone'], [s * .03, -.66, .05, .12, .08, .1, BONE, 'bone'], [s * -.02, -.73, .09, .025, .1, .025, BONE, 'bone'], [s * .07, -.73, .09, .025, .1, .025, BONE, 'bone']]); return a; });
      const staff = R.joint(arms[1], .03, -.66, .07);
      staff.add([[0, .25, 0, .08, 1.8, .08, '#3a2a22', 'bark'], [0, 1.22, 0, .24, .22, .22, BONE, 'bone'], [-.06, 1.24, .115, .06, .06, .01, DARK], [.06, 1.24, .115, .06, .06, .01, DARK], [-.2, 1.36, 0, .06, .34, .06, BONE, 'bone', 0, 0, .5], [.2, 1.36, 0, .06, .34, .06, BONE, 'bone', 0, 0, -.5]]).glow([[0, 1.5, 0, .14, .22, .14, '#5cff9a'], [0, 1.7, 0, .06, .1, .06, '#c8ffe0']]);
      const skulls = R.joint(body, 0, 1.3, 0); for (let k = 0; k < 3; k++) { const a = k * 2.094; skulls.add([[sin(a) * .95, 0, cos(a) * .95, .22, .2, .2, BONE, 'bone', 0, a]]).glow([[sin(a) * 1.06, .02, cos(a) * 1.06, .11, .05, .02, '#5cff9a', 'plain', 0, a]]); }
      R.done();
      return { ...R, pose(m, t) {
        const w = ease(clamp(m.wind));
        body.position.y = .24 + sin(t * 2 + m.id) * .09 + w * .3; body.rotation.x = swing(m, .05 * m.moving, -.2, .35);
        tatters.forEach((j, k) => { j.rotation.x = sin(t * 3 + k * 1.3) * .16 + m.moving * .5 - w * cos(k * .7) * .6; j.rotation.z = sin(t * 2.3 + k) * .1 + w * sin(k * .7) * .6; });
        arms[0].rotation.set(swing(m, -.25, -2.3, -1.5), 0, swing(m, -.25, -.9, -.2)); arms[1].rotation.set(swing(m, -.4, -2.7, -.9), 0, swing(m, .1, .4, -.1)); staff.rotation.x = -arms[1].rotation.x * .95 + swing(m, 0, -.2, .7);
        head.rotation.set(-w * .42 + (m.strike > 0 ? .35 : 0), sin(t * .7 + m.id) * .25 * (1 - w), sin(t * 1.3) * .08); skulls.rotation.y = t * (1.3 + w * 7); skulls.position.y = 1.25 + w * .9; skulls.scale.setScalar(1 + w * .3);
      } };
    },
    nest(c) {
      const R = kit.rig(), base = R.joint(R.root), flesh = c, dark = shade(c, .55);
      base.add([[0, .18, 0, 1.7, .4, 1.7, dark, 'scale'], [0, .46, 0, 1.3, .34, 1.3, flesh, 'scale'], [0, .72, 0, .9, .3, .9, flesh, 'scale']]);
      for (let k = 0; k < 7; k++) { const a = k * .898; base.add([[sin(a) * 1.05, .14, cos(a) * 1.05, .3, .28, .9, dark, 'bark', 0, a], [sin(a) * 1.55, .08, cos(a) * 1.55, .18, .16, .5, dark, 'bark', 0, a + .3], [sin(a + .4) * .82, .72, cos(a + .4) * .82, .14, .72, .14, BONE, 'bone', cos(a) * -.5, 0, sin(a) * .5]]); }
      const sacs = Array.from({ length: 5 }, (_, k) => { const a = k * 1.256, j = R.joint(base, sin(a) * .56, .74, cos(a) * .56); j.add([[0, .14, 0, .44, .48, .44, shade(flesh, 1.3), 'scale'], [0, .44, 0, .24, .16, .24, shade(flesh, 1.45)]]).glow([[0, .14, .23, .16, .22, .02, '#d8ff6a'], [0, .14, -.23, .16, .22, .02, '#d8ff6a'], [.23, .14, 0, .02, .22, .16, '#d8ff6a']]); return j; });
      const maw = R.joint(base, 0, 1, 0); maw.add([[0, .06, 0, .5, .2, .5, dark, 'scale']]).glow([[0, .18, 0, .3, .04, .3, '#ffe86a']]);
      for (let k = 0; k < 6; k++) { const a = k * 1.047; maw.add([[sin(a) * .28, .28, cos(a) * .28, .08, .34, .08, BONE, 'bone', cos(a) * .4, 0, -sin(a) * .4]]); }
      R.done();
      return { ...R, pose(m, t) {
        const p = m.pulse ?? 0;
        base.scale.set(1 + sin(t * 2.2 + m.id) * .035 + p * .16, 1 + sin(t * 2.2 + m.id + 1.5) * .06 - p * .1, 1 + sin(t * 2.2 + m.id) * .035 + p * .16);
        sacs.forEach((s, k) => { s.scale.setScalar(1 + sin(t * 3 + k * 1.7) * .14); s.rotation.z = sin(t * 1.7 + k) * .1; }); maw.scale.set(1 + p * .5, 1 + p, 1 + p * .5); maw.rotation.y = sin(t * .7) * .4;
      } };
    },
    cage(c) {
      const R = kit.rig(), frame = R.joint(R.root), who = R.joint(frame, 0, .16, 0);
      frame.add([[0, .08, 0, 1.3, .18, 1.3, '#4a4456', 'metal'], [0, 1.72, 0, 1.36, .14, 1.36, c, 'metal'], [0, 1.88, 0, .8, .18, .8, '#4a4456', 'metal'], [0, 2.06, 0, .12, .2, .12, GOLD, 'metal']]);
      for (let k = -2; k <= 2; k++) for (const [x, z] of [[k * .3, .6], [k * .3, -.6], [.6, k * .3], [-.6, k * .3]]) frame.add([[x, .9, z, .07, 1.52, .07, c, 'metal']]);
      frame.add([[0, .9, .65, .24, .28, .08, GOLD, 'metal'], [0, 1.08, .65, .14, .12, .05, IRON, 'metal']]);
      who.add([[-.1, .14, 0, .14, .28, .16, '#5a4030', 'cloth'], [.1, .14, 0, .14, .28, .16, '#5a4030', 'cloth'], [0, .52, 0, .4, .5, .28, '#c85a4a', 'cloth'], [0, .94, 0, .34, .32, .32, '#f0c098'], [0, 1.14, -.02, .4, .12, .38, '#6a4228', 'fur'], [-.08, .96, .17, .05, .06, .01, DARK], [.08, .96, .17, .05, .06, .01, DARK], [0, .86, .17, .1, .03, .01, '#8a3a3a']]);
      const hand = R.joint(who, .24, .72, 0); hand.add([[0, .18, .06, .11, .4, .12, '#f0c098']]);
      R.done();
      return { ...R, pose(m, t) { who.position.y = .16 + abs(sin(t * 5 + m.id)) * .08; who.rotation.y = sin(t * 1.3 + m.id) * .5; hand.rotation.z = -.5 + sin(t * 9 + m.id) * .5; frame.rotation.z = sin(t * 13) * .008; } };
    }
  };
  // pieces added after a rig was assembled still need to flash and be disposed with it
  function withBase(mesh, glow) { mesh.userData.base = mesh.material; mesh.userData.glow = !!glow; mesh.castShadow = !glow; return mesh; }

  /* ---------- the three beasts a goblin can become ---------- */
  function wolf() {
    const R = kit.rig(), fur = '#4a4458', light = '#8a829c', dark = '#2a2636';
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
    const R = kit.rig(), rock = '#8d877c', dark = '#5e5950', moss = '#5f9a46', hot = '#39ffef';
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
    const tails = [-2, -1, 0, 1, 2].map(k => {
      const t1 = R.joint(body, k * .1, -.08, -.38), t2 = R.joint(t1, 0, 0, -.5), t3 = R.joint(t2, 0, 0, -.46);
      t1.glow([[0, 0, -.25, .13, .06, .54, red, 'fur']]); t2.glow([[0, 0, -.23, .1, .05, .5, orange, 'fur']]); t3.glow([[0, 0, -.2, .08, .04, .44, gold, 'fur'], [0, 0, -.46, .2, .05, .18, '#fff1b0', 'plain', 0, .785]]);
      return { t1, t2, t3, k };
    });
    for (const s of [-1, 1]) body.add([[s * .14, -.42, -.06, .07, .34, .07, '#c87a1a', 'scale'], [s * .14, -.6, .02, .14, .05, .2, '#c87a1a', 'scale']]);
    R.done();
    return { ...R, pose(p) {
      const atk = { wind: p.wind, strike: p.strike }, beat = p.time * (p.run > .3 ? 9 : 5.5), flap = sin(beat);
      body.position.set(0, 1.35 + sin(beat - 1.4) * .14 + swing(atk, 0, .6, -.55), swing(atk, 0, -.45, .9)); body.rotation.x = swing(atk, p.run * .42, -.6, .95);
      for (const w of wings) { w.a.rotation.set(0, w.s * swing(atk, 0, -.55, .85), w.s * swing(atk, flap * .62 + .12, 1.15, -.5)); w.b.rotation.z = w.s * swing(atk, sin(beat - .9) * .55, .55, -.3); w.c.rotation.z = w.s * swing(atk, sin(beat - 1.8) * .6, .4, -.25); }
      neck.rotation.x = -body.rotation.x * .4 + swing(atk, sin(beat) * .08, -.4, .3); head.rotation.x = -neck.rotation.x * .5; head.rotation.y = sin(p.time * 1.1) * .2 * (1 - p.run);
      for (const q of tails) { q.t1.rotation.set(-.3 + sin(p.time * 3 + q.k) * .1 + p.run * .25, q.k * .16 + sin(p.time * 2.2 + q.k) * .1, 0); q.t2.rotation.x = -.18 + sin(p.time * 3.4 + q.k - 1) * .2; q.t3.rotation.x = -.1 + sin(p.time * 3.4 + q.k - 2) * .26; }
    } };
  }

  return { rigs: RIGS, beasts: [null, wolf, golem, phoenix] };
}
