// Signature creatures for the last seventeen scenes: one per place, also drawn 2.4x as its champion.
export function createCrittersB(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, PI = Math.PI, TAU = Math.PI * 2;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(k === undefined ? '#ffffff' : to), k ?? to).getHexString();   // toward white, or toward another colour
  // a whip that goes a little too far, and a return that swings past rest before it settles (both end exactly on 1)
  const snapTo = v => 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2, settle = v => 1 + 2.1 * (v - 1) ** 3 + 1.1 * (v - 1) ** 2;
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = snapTo(clamp((1 - m.strike) * 3.4)), r = settle(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  const air = (m, time = .45) => m.leap > 0 ? sin(clamp(1 - m.leap / time) * PI) : 0;       // height of a pounce
  const turn = m => m.strike > 0 ? mix(-1, TAU, clamp((1 - m.strike) * 1.05)) : -ease(clamp(m.wind));   // a full whirl
  // how far a burrower is under the ground: drills down while winding, bursts out on the strike
  const dug = (m, deep) => {
    if (m.strike > 0) { const s = 1 - m.strike; return s < .28 ? mix(-deep, .55, out(s / .28)) : mix(.55, 0, ease(clamp((s - .28) / .55))); }
    return -deep * ease(clamp((m.wind - .22) / .66));
  };
  const loop = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, i); };
  const BONE = '#e8dfc4', DARK = '#17121f', GOLD = '#ffc83a', IRON = '#8a8ea0', WOOD = '#6a4428', WHITE = '#ffffff';

  // a rounded lump out of crossed blocks
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .66, d * .72, c, kind], [x, y, z, w * .72, h, d * .68, c, kind], [x, y, z, w * .68, h * .68, d, c, kind], [x, y, z, w * .87, h * .85, d * .86, c, kind]];
  // a chunky ball of blocks
  const ball = (x, y, z, r, c, kind = 'plain') => [[x, y, z, r * 2, r * 1.2, r * 1.2, c, kind], [x, y, z, r * 1.2, r * 2, r * 1.2, c, kind], [x, y, z, r * 1.2, r * 1.2, r * 2, c, kind], [x, y, z, r * 1.65, r * 1.65, r * 1.65, c, kind]];
  // a rig plus a shorthand: make(parent, x, y, z, solid boxes, glowing boxes)
  const start = () => {
    const R = kit.rig();
    return [R, (parent, x = 0, y = 0, z = 0, solid, glow) => { const j = R.joint(parent ?? R.root, x, y, z); if (solid) j.add(solid); if (glow) j.glow(glow); return j; }];
  };
  /* ---------- keeping draw calls low ---------- */
  // At most 14 meshes a creature: all glowing blocks become one mesh, and the smallest joints are baked into the
  // mesh of a bigger joint above them. Those blocks are re-placed on the CPU only when their joint has moved.
  const fuse = R => {
    const root = R.root, list = R.meshes, size = m => m.geometry.attributes.position.count;
    const lit = list.filter(m => !m.userData.glow).sort((a, b) => size(b) - size(a)), lamps = list.filter(m => m.userData.glow);
    if (lit.length + lamps.length <= 14) return null;
    const keep = new Set(lit.slice(0, 12)), jobs = new Map();                 // host group + glow flag → meshes going into it
    const job = (host, glow, mesh) => { const key = host.uuid + glow; if (!jobs.has(key)) jobs.set(key, { host, glow, from: [] }); jobs.get(key).from.push(mesh); };
    for (const mesh of lamps) job(root, 1, mesh);
    for (const mesh of lit) if (!keep.has(mesh)) {
      let host = mesh.parent;
      while (host !== root && !host.children.some(o => keep.has(o))) host = host.parent;
      job(host, 0, mesh);
    }
    const hosts = [];
    for (const { host, glow, from } of jobs.values()) {
      const own = host.children.find(o => o.isMesh && (glow ? false : keep.has(o))), all = own ? [own, ...from] : from;
      const total = all.reduce((n, m) => n + size(m), 0), geo = new THREE.BufferGeometry(), parts = [];
      for (const name of ['position', 'normal', 'color', 'uv', 'tile']) {
        const step = all[0].geometry.attributes[name].itemSize, data = new Float32Array(total * step);
        let at = 0;
        for (const m of all) { data.set(m.geometry.attributes[name].array, at); at += m.geometry.attributes[name].array.length; }
        geo.setAttribute(name, new THREE.BufferAttribute(data, step));
      }
      let at = 0;
      for (const m of all) {
        if (m !== own) {
          const chain = [];
          for (let g = m.parent; g !== host; g = g.parent) chain.unshift(g);
          parts.push({ chain, at, pos: m.geometry.attributes.position.array, nor: m.geometry.attributes.normal.array, was: new Float32Array(16).fill(NaN) });
        }
        at += size(m);
      }
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 7);
      const mesh = new THREE.Mesh(geo, from[0].material);
      mesh.userData.base = from[0].material; mesh.userData.glow = !!glow; mesh.castShadow = !glow;
      for (const m of all) { list.splice(list.indexOf(m), 1); m.parent.remove(m); m.geometry.dispose(); }
      host.add(mesh); list.push(mesh);
      hosts.push({ geo, parts, start: parts[0].at });
    }
    const M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3();
    return () => {
      for (const { geo, parts, start } of hosts) {
        const P = geo.attributes.position, Q = geo.attributes.normal;
        let moved = false;
        for (const part of parts) {
          M.identity(); let shown = true;
          for (const g of part.chain) { g.updateMatrix(); M.multiply(g.matrix); shown &&= g.visible; }
          if (!shown) M.makeScale(0, 0, 0);
          const e = M.elements, was = part.was;
          let same = true;
          for (let i = 0; i < 16; i++) if (Math.abs(e[i] - was[i]) > 1e-5 || was[i] !== was[i]) { same = false; break; }
          if (same) continue;
          was.set(e); moved = true; N.getNormalMatrix(M);
          const { pos, nor, at } = part;
          for (let i = 0; i < pos.length; i += 3) {
            v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(M); P.array[at * 3 + i] = v.x; P.array[at * 3 + i + 1] = v.y; P.array[at * 3 + i + 2] = v.z;
            v.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(N).normalize(); Q.array[at * 3 + i] = v.x; Q.array[at * 3 + i + 1] = v.y; Q.array[at * 3 + i + 2] = v.z;
          }
        }
        if (moved) for (const attr of [P, Q]) { attr.clearUpdateRanges?.(); attr.addUpdateRange?.(start * 3, attr.array.length - start * 3); attr.needsUpdate = true; }
      }
    };
  };
  const finish = (R, pose) => { R.done(); const sync = fuse(R); if (!sync) return { ...R, pose }; sync(); return { ...R, pose: (m, t) => { pose(m, t); sync(); } }; };

  /* ---------- kites: a shadow monk who wears a fighting kite ---------- */
  function kite(c) {
    const [R, make] = start(), gold = '#ffd23d', robe = '#2a1e46', face = '#4a3668';
    const fly = make(null, 0, 1.3, 0);
    const sail = make(fly, 0, .08, -.2);
    const cloth = [];
    for (let y = -.84; y < .7; y += .12) {                       // a stepped diamond in four quarters
      const hw = .9 * max(.06, y >= 0 ? 1 - y / .74 : 1 + y / .9), top = y >= -.02;
      cloth.push([-hw / 2, y, 0, hw, .125, .05, top ? c : gold, 'cloth'], [hw / 2, y, 0, hw, .125, .05, top ? gold : c, 'cloth']);
      cloth.push([-hw - .015, y, 0, .06, .13, .075, '#fff4e0'], [hw + .015, y, 0, .06, .13, .075, '#fff4e0']);
    }
    sail.add(cloth).add([[0, -.08, .035, .055, 1.56, .03, WOOD, 'wood'], [0, -.02, .04, 1.8, .055, .03, WOOD, 'wood'], [0, .72, 0, .1, .1, .1, WOOD, 'wood']])
      .add([[-.95, -.14, 0, .09, .18, .05, '#e8483a', 'cloth'], [.95, -.14, 0, .09, .18, .05, '#e8483a', 'cloth'], [-.36, .24, .03, .2, .2, .02, '#fff4e0', 'rune', 0, 0, .785], [.36, .24, .03, .2, .2, .02, '#fff4e0', 'rune', 0, 0, .785]]);
    const monk = make(fly, 0, 0, .08, [[0, -.14, 0, .36, .42, .26, robe, 'cloth'], [0, -.34, 0, .46, .12, .32, robe, 'cloth'], [0, -.17, .005, .38, .07, .28, gold, 'cloth'], [.06, -.3, .15, .08, .2, .02, gold, 'cloth'], [-.07, -.01, .135, .06, .28, .02, '#c8862c', 'cloth', 0, 0, .55]]);
    const legs = [-1, 1].map(s => make(monk, s * .1, -.38, 0, [[0, -.09, 0, .11, .18, .12, robe, 'cloth'], [0, -.2, .03, .13, .07, .2, '#c8a878', 'wood']]));
    const head = make(monk, 0, .22, .05, [[0, .02, 0, .38, .34, .32, face], [0, .21, -.02, .3, .08, .26, tint(face, .15)], [0, .29, -.03, .13, .11, .13, DARK, 'fur'], [0, .25, -.03, .15, .04, .15, gold, 'metal'],
      [-.22, .02, 0, .07, .14, .1, face], [.22, .02, 0, .07, .14, .1, face], [0, -.04, .175, .09, .08, .06, tint(face, .2)]],
    [[-.095, .06, .165, .11, .055, .02, '#fff6c8'], [.095, .06, .165, .11, .055, .02, '#fff6c8'], [0, -.11, .162, .15, .025, .01, '#ff8ab0']]);
    for (let k = -3; k <= 3; k++) monk.add([[k * .055, .02 - (9 - k * k) * .016, .15, .06, .06, .06, k % 2 ? '#c8862c' : gold, 'wood']]);
    const arms = [-1, 1].map(s => make(monk, s * .2, .03, 0, [[s * .16, 0, 0, .34, .12, .13, robe, 'cloth'], [s * .22, -.12, -.01, .2, .2, .07, robe, 'cloth'], [s * .36, 0, .01, .06, .15, .16, gold, 'cloth'], [s * .44, 0, .02, .11, .11, .11, face]]));
    const tail = [];
    let at = make(sail, 0, -.9, 0);
    for (let k = 0; k < 6; k++) {
      at.add([[0, -.08, 0, .03, .17, .03, '#f4ecd8'], [-.08, -.16, 0, .14, .09, .045, k % 2 ? gold : c, 'cloth', 0, 0, .5], [.08, -.16, 0, .14, .09, .045, k % 2 ? gold : c, 'cloth', 0, 0, -.5], [0, -.16, .01, .05, .05, .06, WHITE]]);
      tail.push(at); at = make(at, 0, -.16, 0);
    }
    return finish(R, (m, t) => {
      const w = ease(clamp(m.wind)), up = air(m), p = t * 2.4 + m.id, diving = m.leap > 0;
      fly.position.set(0, 1.28 + sin(p) * .09 + w * .42 + up * 1.1 + swing(m, 0, .05, -.35), swing(m, 0, -.2, .3));
      fly.rotation.set(diving ? .34 : .2 * m.moving + swing(m, 0, -.3, .2), sin(t * 1.1 + m.id) * .14 * (1 - w), sin(p * .7) * .12 + sin(m.gait * 2) * .12 * m.moving);
      sail.rotation.set(diving ? -.3 : -.1 - w * .35 + sin(p * 1.3) * .06, 0, 0); sail.scale.setScalar(1 + w * .14);
      monk.rotation.x = -w * .2;
      legs.forEach((l, k) => l.rotation.x = sin(p * 2 + k * PI) * .25 - w * 1.3 + (diving ? .8 : 0) + m.moving * .4);
      arms.forEach((a, k) => a.rotation.z = (k ? 1 : -1) * (swing(m, .08 + sin(p * 1.5) * .06, .55, -.6)));
      head.rotation.set(-w * .2 + (diving ? -.3 : 0), sin(t * .8 + m.id) * .2 * (1 - w), 0);
      tail.forEach((j, k) => j.rotation.set((k ? .14 : .5) + m.moving * .16 + sin(t * 6 - k * .9) * (.16 - w * .1), 0, sin(t * 4.2 - k * .8 + m.id) * .3));
    });
  }

  /* ---------- boneyard: a grave robber wearing a god's ring, who tunnels ---------- */
  function robber(c) {
    const [R, make] = start(), skin = '#f0c096', coat = tint(c, '#ff4a2a', .16), leg = '#2c2440', boot = '#1a1020', plum = '#452a54';
    const mound = make(null);
    loop(11, (a, k) => mound.add([[sin(a) * (.62 + (k % 3) * .08), .07, cos(a) * (.62 + (k % 3) * .08), .26, .16 + (k % 2) * .09, .24, k % 2 ? '#e0b888' : '#5a3418', 'stone', k, a, k * .3]]));
    mound.add([[0, .015, 0, 1.1, .03, 1.1, '#3a2010', 'sand'], [.55, .2, .3, .26, .07, .07, BONE, 'bone', 0, .7, .3]]);
    const clods = make(null); loop(7, (a, k) => clods.add([[sin(a) * .7, .12 + (k % 3) * .14, cos(a) * .7, .11, .11, .11, k % 2 ? '#e0b888' : '#5a3418', 'stone', k, k, k]]));
    const dig = make(null), hips = make(dig, 0, .58, 0, [[0, 0, 0, .42, .18, .3, leg, 'cloth'], [0, .04, .16, .1, .09, .02, GOLD, 'metal']]);
    const legs = [-1, 1].map(s => make(hips, s * .16, -.04, 0, [[0, -.17, 0, .18, .34, .19, leg, 'cloth'], [0, -.39, .02, .22, .18, .25, boot, 'cloth'], [0, -.5, .1, .25, .1, .36, boot, 'wood'], [0, -.32, 0, .25, .07, .28, GOLD, 'metal']]));
    const chest = make(hips, 0, .06, 0, [[0, .23, 0, .52, .44, .36, coat, 'cloth'], [0, .04, .01, .56, .09, .4, boot, 'cloth'], [0, .26, .19, .09, .42, .02, '#ffe0a0', 'cloth', 0, 0, .6], [-.28, .42, 0, .17, .13, .38, '#ffe8c0', 'fur'], [.28, .42, 0, .17, .13, .38, '#ffe8c0', 'fur'], [-.13, .06, .22, .13, .16, .07, WOOD, 'cloth']]);
    // the loot sack, bigger than the thief and overflowing
    const sack = make(chest, 0, .34, -.44, [...ball(0, .06, -.06, .36, plum, 'cloth'), [0, .45, -.06, .22, .12, .22, shade(plum, .8), 'cloth'], [0, .41, -.06, .3, .06, .3, GOLD, 'metal'], [0, .55, -.06, .36, .09, .3, plum, 'cloth', 0, .5],
      [.36, .42, -.06, .1, .52, .1, '#fff4d8', 'bone', 0, 0, -.8], [.56, .61, -.06, .18, .11, .11, '#fff4d8', 'bone', 0, 0, -.8], [-.14, .66, -.06, .17, .17, .08, GOLD, 'metal', 0, 0, .785], [.08, .64, -.02, .12, .12, .06, '#ffe07a', 'metal'], [.02, .62, -.16, .14, .1, .1, '#ffe07a', 'metal', .4, .6]],
    [[.08, .64, .015, .05, .05, .01, '#ff3a6a'], [-.14, .66, -.012, .07, .07, .01, '#3ad8ff']]);
    const head = make(chest, 0, .54, .18, [[0, .14, 0, .38, .32, .34, skin], [0, .06, .02, .4, .15, .36, c, 'cloth'], [0, -.05, .14, .22, .11, .08, c, 'cloth', 0, 0, .785], [0, .17, .21, .1, .15, .12, shade(skin, .88)], [-.29, .15, -.02, .22, .11, .08, skin, 'plain', 0, 0, -.3], [.29, .15, -.02, .22, .11, .08, skin, 'plain', 0, 0, .3], [.34, .06, 0, .07, .1, .03, GOLD, 'metal'], [0, .29, .17, .4, .07, .06, boot, 'fur'], [0, .345, 0, .44, .09, .4, GOLD, 'metal'], [-.19, .42, -.04, .14, .16, .2, '#fff4e0', 'fur', 0, 0, .5], [.19, .42, -.04, .14, .16, .2, '#fff4e0', 'fur', 0, 0, -.5], [0, .46, -.1, .14, .2, .16, '#fff4e0', 'fur', -.45], [0, .09, .2, .16, .05, .06, '#fff4e0', 'fur']],
    [[-.1, .21, .175, .11, .08, .01, '#fff03a'], [.1, .21, .175, .11, .08, .01, '#fff03a'], [-.09, .2, .182, .04, .055, .005, boot], [.09, .2, .182, .04, .055, .005, boot], [0, .345, .21, .09, .08, .01, '#ff3a5a', 'plain', 0, 0, .785]]);
    head.g.scale.setScalar(1.24);
    // the god's ring, worn like a hoop round his chest
    const ring = make(dig, 0, .86, 0);
    loop(22, (a, k) => ring.add([[sin(a) * .8, 0, cos(a) * .8, .25, .1, .09, k % 2 ? GOLD : '#fff0a0', 'metal', 0, a]]));
    ring.add([[0, 0, .84, .24, .24, .1, GOLD, 'metal', 0, 0, .785]]).glow([[0, 0, .9, .15, .15, .03, '#3affd8', 'plain', 0, 0, .785]]);
    loop(8, a => ring.glow([[sin(a + .2) * .86, 0, cos(a + .2) * .86, .08, .06, .02, '#fff6c8', 'plain', 0, a + .2]]));
    const arms = [-1, 1].map(s => make(chest, s * .34, .35, .02, [[s * .02, -.14, 0, .16, .3, .18, coat, 'cloth'], [s * .02, -.34, .02, .13, .16, .14, skin], [s * .02, -.29, .02, .17, .06, .18, GOLD, 'metal'], [s * .02, -.44, .04, .16, .13, .16, skin]]));
    const spade = make(arms[1], .03, -.44, .06, [[0, .22, 0, .08, 1.02, .08, '#a06a34', 'wood'], [0, .77, 0, .26, .09, .09, '#a06a34', 'wood'], [0, -.34, 0, .12, .14, .12, IRON, 'metal'], [0, -.56, 0, .4, .36, .08, '#dfe6f8', 'metal'], [0, -.78, 0, .26, .11, .07, WHITE, 'metal']]);
    const lamp = make(arms[0], -.02, -.48, .08, [[0, -.02, 0, .04, .08, .04, IRON, 'metal'], [0, -.08, 0, .22, .05, .22, boot, 'metal'], [0, -.31, 0, .22, .05, .22, boot, 'metal'], [-.09, -.2, .09, .025, .2, .025, boot, 'metal'], [.09, -.2, .09, .025, .2, .025, boot, 'metal']], [[0, -.195, 0, .15, .19, .15, '#ffe28a']]);
    return finish(R, (m, t) => {
      const g = m.gait * 2.3, a = m.moving, w = ease(clamp(m.wind)), y = dug(m, 2.05), busy = m.wind > 0 || m.strike > 0;
      dig.position.y = y; dig.rotation.y = m.strike > 0 ? 0 : ease(clamp((m.wind - .3) / .65)) * TAU * 2;
      mound.visible = busy && (m.wind > .2 || m.strike > .2); mound.scale.setScalar(m.strike > 0 ? 1 + (1 - m.strike) * .5 : clamp((m.wind - .1) * 3));
      clods.visible = busy && m.wind !== 0 ? m.wind > .2 : m.strike > .35;
      clods.position.y = m.strike > 0 ? (1 - m.strike) * 1.6 : abs(sin(t * 11)) * .35; clods.scale.setScalar(m.strike > 0 ? 1 + (1 - m.strike) : 1); clods.rotation.y = t * 3;
      hips.position.y = .58 + abs(cos(g)) * .1 * a + sin(t * 2.3 + m.id) * .02 - w * .1;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .85 * a - w * .3; l.position.y = -.04 + max(0, cos(g + k * PI)) * .1 * a; });
      chest.rotation.set(.22 + a * .16 + swing(m, 0, -.4, .2), sin(g) * .16 * a, sin(g) * .1 * a);
      sack.rotation.set(sin(g * 2) * .16 * a + sin(t * 2.3) * .03, 0, -sin(g) * .22 * a); sack.scale.setScalar(1 + sin(t * 2.3 + m.id) * .03 + abs(sin(g)) * .04 * a);
      // shifty looks over each shoulder while he waits
      const shifty = (1 - w) * (1 - a * .6) * (m.strike > 0 ? 0 : 1);
      head.rotation.set(-.22 - w * .1 - swing({ wind: 0, strike: m.strike }, 0, 0, .3), clamp(sin(t * 1.4 + m.id) * 2.2, -1, 1) * .5 * shifty, sin(t * 2.7) * .06);
      arms[1].rotation.set(swing(m, -.5 + sin(g) * .3 * a, -2.8, -.6), 0, swing(m, .8, .05, -.2)); spade.rotation.set(swing(m, 3.05, .9, -.9), 0, swing(m, 1.3, 0, 0));
      arms[0].rotation.set(swing(m, -.55 - sin(g) * .35 * a, -2.4, -1.2), 0, -.45); lamp.rotation.x = -arms[0].rotation.x - .3 - chest.rotation.x + sin(t * 3 + g) * .3;
      ring.rotation.set(sin(t * 3 + g) * .08 + .08 + sin(g * 2) * .1 * a, t * 1.4 + w * 5, .1 + sin(t * 2.1) * .09); ring.position.y = .84 + sin(t * 2.3) * .04 + swing(m, 0, .25, .06) + abs(cos(g)) * .08 * a;
    });
  }

  /* ---------- anvil: born in the forge, anvil for a head, furnace for a belly ---------- */
  function forged(c) {
    const [R, make] = start(), iron = '#6e6878', deep = '#353040', hot = '#ff8a2a', steel = tint(c, .12);
    const body = make(null);
    const legs = [-1, 1].map(s => make(body, s * .26, .46, 0, [[0, -.14, 0, .24, .3, .26, deep, 'metal'], [0, -.34, .02, .32, .2, .34, iron, 'metal'], [0, -.42, .09, .36, .09, .48, deep, 'metal'], [s * .05, -.2, .14, .08, .08, .04, GOLD, 'metal']]));
    const torso = make(body, 0, .44, 0, [[0, .3, 0, .78, .58, .6, iron, 'metal'], [0, .3, 0, .86, .5, .48, iron, 'metal'], [0, .05, 0, .9, .11, .66, deep, 'metal'], [0, .57, 0, .9, .1, .66, deep, 'metal'], [0, .3, .3, .6, .42, .04, deep, 'metal'],
      [-.22, .76, -.28, .15, .44, .15, deep, 'metal'], [.22, .72, -.28, .15, .36, .15, deep, 'metal'], [-.22, .99, -.28, .2, .06, .2, iron, 'metal'], [.22, .91, -.28, .2, .06, .2, iron, 'metal']],
    [[-.22, 1.03, -.28, .1, .04, .1, hot], [.22, .95, -.28, .1, .04, .1, hot]]);
    for (const x of [-.37, -.18, .18, .37]) torso.add([[x, .05, .34, .055, .055, .03, GOLD, 'metal'], [x, .57, .34, .055, .055, .03, GOLD, 'metal']]);
    const fire = make(torso, 0, .29, .325, null, [[0, 0, 0, .48, .3, .02, '#c83a1a'], [0, -.04, .008, .38, .2, .02, hot], [0, -.08, .016, .24, .11, .02, '#ffe08a'], [-.11, .05, .012, .08, .14, .01, hot, 'plain', 0, 0, .3], [.1, .07, .012, .07, .12, .01, '#ffb02e', 'plain', 0, 0, -.3]]);
    make(torso, 0, .3, .355, [[-.15, 0, 0, .045, .34, .03, deep, 'metal'], [0, 0, 0, .045, .34, .03, deep, 'metal'], [.15, 0, 0, .045, .34, .03, deep, 'metal'], [0, .17, 0, .52, .05, .04, deep, 'metal'], [0, -.17, 0, .52, .05, .04, deep, 'metal']]);
    const head = make(torso, 0, .62, .02, [[0, .07, 0, .66, .14, .46, c, 'metal'], [0, .24, 0, .42, .22, .34, shade(c, .8), 'metal'], [-.04, .48, 0, .94, .26, .52, steel, 'metal'], [-.04, .625, 0, .96, .035, .54, '#dce2f0', 'metal'],
      [.5, .48, 0, .18, .21, .38, steel, 'metal'], [.66, .5, 0, .16, .16, .26, steel, 'metal'], [.8, .53, 0, .13, .11, .15, '#b8c0d4', 'metal'], [.9, .56, 0, .09, .07, .07, '#dce2f0', 'metal'], [-.56, .47, 0, .12, .28, .54, shade(c, .9), 'metal'],
      [-.12, .34, .2, .17, .055, .04, DARK, 'plain', 0, 0, -.35], [.12, .34, .2, .17, .055, .04, DARK, 'plain', 0, 0, .35], [-.28, .48, .265, .09, .09, .01, deep, 'metal']],
    [[-.11, .25, .178, .15, .11, .01, '#ffd23d'], [.11, .25, .178, .15, .11, .01, '#ffd23d'], [-.09, .24, .186, .05, .07, .005, WHITE], [.09, .24, .186, .05, .07, .005, WHITE], [-.24, .07, .235, .2, .035, .01, hot, 'plain', 0, 0, .25], [.2, .09, .235, .16, .03, .01, hot, 'plain', 0, 0, -.4], [.28, .43, .265, .03, .16, .01, hot, 'plain', 0, 0, -.5]]);
    const arm = s => make(torso, s * .54, .48, 0, [[s * .03, 0, 0, .26, .22, .3, deep, 'metal'], [s * .06, -.18, 0, .18, .3, .2, iron, 'metal'], [s * .06, -.42, .04, .25, .24, .27, deep, 'metal'], [s * .06, -.33, .04, .29, .06, .31, GOLD, 'metal']]);
    const left = arm(-1), right = arm(1);
    left.add([[-.12, -.62, .14, .07, .26, .07, IRON, 'metal', -.5, 0, -.2], [.0, -.62, .14, .07, .26, .07, IRON, 'metal', -.5, 0, .2]]).glow([[-.06, -.76, .24, .15, .13, .3, '#ffb02e'], [-.06, -.69, .24, .08, .02, .2, '#ffe08a']]);
    const maul = make(right, .06, -.46, .06, [[0, 0, .28, .09, .09, .62, WOOD, 'wood'], [0, 0, .66, .4, .62, .38, '#8a8698', 'metal'], [0, .33, .66, .44, .07, .42, deep, 'metal'], [0, -.33, .66, .44, .07, .42, deep, 'metal'], [0, 0, .66, .42, .1, .4, GOLD, 'metal']]);
    maul.glow([[0, -.375, .66, .34, .02, .32, hot], [0, .375, .66, .34, .02, .32, hot], [-.205, .12, .66, .01, .04, .24, hot], [.205, -.14, .66, .01, .04, .24, hot]]);
    return finish(R, (m, t) => {
      const g = m.gait * 2, a = m.moving, w = ease(clamp(m.wind));
      body.rotation.z = sin(g) * .14 * a; body.position.y = abs(cos(g)) * .12 * a;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .5 * a; l.position.y = .46 + max(0, cos(g + k * PI)) * .09 * a; });
      const tap = a < .3 && m.wind <= 0 && m.strike <= 0 ? abs(sin(t * 5)) * clamp(sin(t * 1.1 + m.id) * 3 - 1.5) : 0, huff = sin(t * 2.2 + m.id) * (1 - a);
      torso.scale.set(1 + huff * .025, 1 + huff * .035, 1 + huff * .025);
      torso.rotation.set(swing(m, .03 + huff * .04, -.24, .16), swing(m, 0, .45, -.35) + sin(g) * .18 * a, 0);
      right.rotation.set(swing(m, -sin(g) * .35 * a - .2 - tap * .5, -3, -.95), 0, swing(m, .12, .28, -.15)); maul.rotation.x = swing(m, .35, -.4, .7);
      left.rotation.set(swing(m, sin(g) * .35 * a - .15, -.9, .3), 0, swing(m, -.14, -.6, -.2));
      head.rotation.set(swing(m, sin(t * 1.3 + m.id) * .03, -.16, -.08), 0, sin(g) * .06 * a); head.position.y = .62 + abs(sin(t * 2.2 + m.id)) * .02 + swing(m, 0, .09, -.04);
      fire.scale.set(1 + w * .2, 1 + w * .25 + sin(t * 13 + m.id) * .12, 1); maul.scale.setScalar(1 + w * .18);
    });
  }

  /* ---------- jelly: the deep mother, with her babies ---------- */
  function medusa(c) {
    const [R, make] = start(), light = tint(c, .45), dark = shade(c, .62), tip = '#8affff';
    const float = make(null, 0, 1.3, 0), bell = make(float);
    bell.add([[0, -.02, 0, 1.18, .12, 1.18, light, 'scale'], [0, .11, 0, 1.08, .18, 1.08, c, 'scale'], [0, .27, 0, .96, .18, .96, c, 'scale'], [0, .42, 0, .76, .15, .76, tint(c, .2), 'scale'], [0, .54, 0, .48, .11, .48, light, 'scale'], [0, -.1, 0, .86, .08, .86, dark, 'scale']]);
    loop(16, (a, k) => bell.add([[sin(a) * .57, -.11 - (k % 2) * .04, cos(a) * .57, .19, .13 + (k % 2) * .08, .08, k % 2 ? light : tint(c, .7), 'plain', 0, a]]));
    bell.add([[-.23, .21, .545, .25, .27, .02, WHITE], [.23, .21, .545, .25, .27, .02, WHITE], [-.21, .18, .558, .14, .17, .01, '#14062a'], [.21, .18, .558, .14, .17, .01, '#14062a'], [-.23, .37, .55, .28, .05, .03, '#14062a', 'plain', 0, 0, .14], [.23, .37, .55, .28, .05, .03, '#14062a', 'plain', 0, 0, -.14], [-.37, .39, .55, .05, .11, .02, '#14062a', 'plain', 0, 0, .7], [.37, .39, .55, .05, .11, .02, '#14062a', 'plain', 0, 0, -.7], [-.42, .07, .545, .11, .06, .01, '#ff5a8a'], [.42, .07, .545, .11, .06, .01, '#ff5a8a']])
      .glow([[-.25, .22, .567, .055, .065, .005, WHITE], [.19, .22, .567, .055, .065, .005, WHITE], [0, .05, .55, .14, .05, .01, '#5a0a3a'], [-.32, .5, .39, .11, .02, .02, light], [.4, .42, .395, .07, .07, .02, '#fff6c8'], [0, .485, .395, .09, .05, .02, tip], [-.54, .18, .2, .02, .09, .09, tip], [.54, .18, -.1, .02, .09, .09, tip], [.2, .605, .1, .09, .02, .09, '#fff6c8'], [-.16, .605, -.12, .12, .02, .12, tip]]);
    const crown = make(bell, 0, .66, 0, [[0, -.02, 0, .24, .07, .24, GOLD, 'metal'], [-.11, .06, 0, .05, .13, .05, GOLD, 'metal'], [.11, .06, 0, .05, .13, .05, GOLD, 'metal']], [[0, .09, 0, .15, .15, .15, '#f4f8ff'], [0, .09, 0, .08, .08, .19, '#ffd0f4']]);
    const arms = [.8, 1.6, 2.65, 3.63, 4.68, 5.48].map((a, i) => {
      let at = make(float, sin(a) * .44, -.1, cos(a) * .44); at.g.rotation.order = 'YXZ';
      const chain = [];
      for (let k = 0; k < 3; k++) {
        const q = .125 - k * .022;
        at.add([[0, -.16, 0, q, .34, q, k % 2 ? light : c, 'scale'], [0, -.16, q / 2 + .01, q * .6, .06, .02, tip]]);
        if (k === 2) at.glow([[0, -.38, 0, .13, .13, .13, i % 2 ? tip : '#fff6a0']]);
        chain.push(at); if (k < 2) at = make(at, 0, -.32, 0);
      }
      chain[0].g.rotation.y = a;
      return { a, chain };
    });
    const frills = [-1, 1].map(s => {
      let at = make(float, s * .12, -.12, .16); const chain = [];
      for (let k = 0; k < 2; k++) { for (let q = 0; q < 2; q++) at.add([[(q ? .04 : -.04) * s, -.08 - q * .17, 0, .16 - k * .04 - q * .02, .19, .07, q ? tint(c, .65) : light, 'cloth', 0, 0, (q ? .25 : -.25) * s]]); chain.push(at); at = make(at, 0, -.33, 0); }
      return chain;
    });
    const babies = [0, 1].map(i => make(float, 0, 0, 0, [[0, 0, 0, .24, .1, .24, c, 'scale'], [0, .08, 0, .17, .08, .17, light, 'scale'], [-.05, .01, .125, .05, .06, .01, DARK], [.05, .01, .125, .05, .06, .01, DARK], [-.07, -.12, 0, .03, .15, .03, light], [0, -.14, .04, .03, .18, .03, c], [.07, -.12, 0, .03, .15, .03, light]], [[0, .14, 0, .06, .05, .06, i ? tip : '#fff6a0']]));
    return finish(R, (m, t) => {
      const w = ease(clamp(m.wind)), p = sin(t * 3.2 + m.id + m.gait), flare = m.strike > 0 ? sin(clamp((1 - m.strike) * 1.15) * PI) : 0;
      float.position.set(0, 1.28 + sin(t * 1.6 + m.id) * .09 - p * .03 + w * .32 - flare * .25, 0);
      float.rotation.set(.22 * m.moving - w * .12, m.strike > 0 || m.wind > 0 ? turn(m) : sin(t * .8 + m.id) * .16, sin(t * 1.2) * .05);
      bell.scale.set(1 + p * .06 - w * .16 + flare * .2, 1 - p * .09 + w * .24 - flare * .14, 1 + p * .06 - w * .16 + flare * .2);
      arms.forEach(({ chain }, i) => chain.forEach((j, k) => {
        const wave = sin(t * 3.4 - k * 1.1 + i * 1.7);
        j.rotation.x = (k ? 0 : -.18) + wave * .24 * (1 - w) - w * .62 - flare * (k ? .05 : 1.45); j.rotation.z = cos(t * 2.3 - k * .9 + i) * .14 * (1 - flare); j.scale.y = 1 + flare * .3;
      }));
      frills.forEach((chain, i) => chain.forEach((j, k) => { j.rotation.x = sin(t * 2.6 - k + i * 2) * .2 + m.moving * .2 - w * .5 - flare * .5; j.rotation.z = sin(t * 2 - k * 1.2 + i) * .18; }));
      crown.rotation.y = t * 1.5;
      babies.forEach((b, i) => { const a = t * (1.1 + w * 5 + flare * 3) + i * PI + m.id, r = .95 - w * .3 + flare * .3; b.position.set(sin(a) * r, .28 + sin(t * 4 + i * 2) * .14, cos(a) * r); b.scale.setScalar(1 + sin(t * 6 + i) * .07 + w * .3); });
    });
  }

  /* ---------- carnival: a ringmaster on stilts with a ring of fire ---------- */
  function ringmaster(c) {
    const [R, make] = start(), black = '#1c1428', cream = '#f4ecd8', skin = '#e8ddd8';
    const all = make(null); all.g.scale.setScalar(.95);
    const legs = [-1, 1].map(s => {
      const l = make(all, s * .19, .9, 0, [[0, -.04, 0, .17, .22, .19, black, 'cloth'], [0, -.16, 0, .15, .06, .15, GOLD, 'metal'], [0, -.875, .05, .2, .05, .3, WOOD, 'wood']]);
      for (let k = 0; k < 6; k++) l.add([[0, -.24 - k * .112, 0, .09, .113, .09, k % 2 ? cream : '#d8283a', 'wood']]);
      return l;
    });
    const torso = make(all, 0, .9, 0, [[0, .04, 0, .38, .12, .25, black, 'cloth'], [0, .3, 0, .46, .46, .3, c, 'cloth'], [0, .34, .155, .14, .36, .02, cream, 'cloth'], [0, .49, .175, .16, .09, .03, black, 'cloth'], [0, .09, 0, .48, .07, .32, black, 'cloth'], [0, .09, .17, .1, .08, .02, GOLD, 'metal'], [-.29, .52, 0, .2, .08, .32, GOLD, 'metal', 0, 0, .2], [.29, .52, 0, .2, .08, .32, GOLD, 'metal', 0, 0, -.2], [-.36, .46, 0, .04, .09, .28, GOLD, 'cloth'], [.36, .46, 0, .04, .09, .28, GOLD, 'cloth']]);
    for (let k = 0; k < 3; k++) torso.add([[-.12, .2 + k * .1, .165, .06, .045, .02, GOLD, 'metal'], [.12, .2 + k * .1, .165, .06, .045, .02, GOLD, 'metal']]);
    const tails = make(torso, 0, .1, -.14, [[-.13, -.24, -.02, .19, .5, .05, c, 'cloth', .12, 0, -.12], [.13, -.24, -.02, .19, .5, .05, c, 'cloth', .12, 0, .12], [-.17, -.48, -.05, .11, .08, .05, GOLD, 'cloth'], [.17, -.48, -.05, .11, .08, .05, GOLD, 'cloth']]);
    const head = make(torso, 0, .54, .01, [[0, .17, 0, .36, .32, .3, skin], [0, .02, .02, .2, .08, .2, skin], [0, .15, .18, .09, .09, .08, '#e8283a'], [-.1, .09, .165, .19, .065, .05, black, 'fur', 0, 0, .15], [.1, .09, .165, .19, .065, .05, black, 'fur', 0, 0, -.15], [-.22, .11, .165, .07, .07, .05, black, 'fur', 0, 0, -.6], [.22, .11, .165, .07, .07, .05, black, 'fur', 0, 0, .6], [-.265, .17, .165, .045, .07, .04, black, 'fur'], [.265, .17, .165, .045, .07, .04, black, 'fur'],
      [-.09, .23, .152, .12, .1, .01, black], [.09, .23, .152, .12, .1, .01, black], [-.11, .31, .16, .15, .04, .02, black, 'plain', 0, 0, .35], [.11, .31, .16, .15, .04, .02, black, 'plain', 0, 0, -.35], [-.2, .12, -.04, .06, .24, .26, '#e8781a', 'fur'], [.2, .12, -.04, .06, .24, .26, '#e8781a', 'fur']],
    [[-.085, .23, .162, .06, .055, .01, '#ffe23a'], [.085, .23, .162, .06, .055, .01, '#ffe23a'], [0, .035, .155, .17, .045, .01, '#7a0a1a'], [-.05, .048, .162, .035, .025, .005, WHITE], [.02, .048, .162, .035, .025, .005, WHITE]]);
    const hat = make(head, 0, .34, -.01, [[0, .02, 0, .62, .06, .54, black, 'cloth'], [0, .09, 0, .39, .09, .37, GOLD, 'metal'], [0, .19, 0, .36, .12, .34, '#d8283a', 'cloth'], [0, .3, 0, .37, .11, .35, cream, 'cloth'], [0, .41, 0, .39, .12, .37, '#d8283a', 'cloth'], [0, .49, 0, .43, .05, .41, black, 'cloth']], [[0, .09, .19, .09, .09, .01, WHITE, 'plain', 0, 0, .785], [0, .09, .196, .045, .045, .01, '#ff3a5a', 'plain', 0, 0, .785]]);
    const arm = s => make(torso, s * .32, .46, 0, [[s * .03, -.14, 0, .14, .3, .16, c, 'cloth'], [s * .04, -.34, 0, .12, .16, .13, c, 'cloth'], [s * .04, -.41, 0, .17, .06, .18, GOLD, 'metal'], [s * .04, -.48, .02, .13, .11, .13, WHITE, 'cloth']]);
    const left = arm(-1), right = arm(1);
    const hoop = make(right, .12, -.5, .08);                     // the flaming hoop
    loop(16, (a, k) => hoop.add([[sin(a) * .34, cos(a) * .34, 0, .15, .065, .065, k % 2 ? GOLD : '#d8283a', 'metal', 0, 0, -a]]));
    const flames = make(hoop);
    loop(12, (a, k) => flames.glow([[sin(a) * .43, cos(a) * .43, 0, .1, .15 + (k % 3) * .04, .08, k % 2 ? '#ff5a1f' : '#ffb02e', 'plain', 0, 0, -a], [sin(a) * .5, cos(a) * .5 + .04, 0, .05, .08, .05, '#ffe08a', 'plain', 0, 0, -a]]));
    let at = make(left, -.04, -.5, .05, [[0, -.05, 0, .06, .18, .06, WOOD, 'cloth']]);
    const whip = [];
    for (let k = 0; k < 6; k++) { at = make(at, 0, k ? -.17 : -.14, 0, [[0, -.09, 0, .055 - k * .005, .19, .055 - k * .005, '#5a3020', 'cloth']]); whip.push(at); }
    at.glow([[0, -.19, 0, .07, .07, .07, '#fff6a0']]);
    return finish(R, (m, t) => {
      const g = m.gait * 1.9, a = m.moving, w = ease(clamp(m.wind)), hit = m.strike > 0 ? sin(clamp((1 - m.strike) * 1.1) * PI) : 0;
      all.rotation.set(0, m.strike > 0 || m.wind > 0 ? turn(m) : 0, sin(t * 1.7 + m.id) * .035 * (1 - a) + sin(g) * .07 * a);
      legs.forEach((l, k) => { const q = g + k * PI; l.rotation.set(sin(q) * .38 * a - w * .1, 0, (k ? 1 : -1) * (.03 + w * .14 + hit * .16)); l.position.y = .9 + max(0, cos(q)) * .14 * a - w * .1; });
      torso.position.y = .9 - w * .12 + abs(cos(g)) * .05 * a + sin(t * 2.4 + m.id) * .012;
      torso.rotation.set(swing(m, sin(t * 1.3) * .03, -.3, .2) + a * .06, -sin(g) * .12 * a, sin(t * 2.1) * .04 * a);
      right.rotation.set(swing(m, -.55 - sin(g) * .2 * a, -2.6, -1.4), 0, swing(m, .55, .7, 1.25)); hoop.rotation.set(-right.rotation.x, 0, -right.rotation.z * .3 + sin(t * 2) * .1);
      flames.rotation.z = -t * (3 + w * 12); flames.scale.setScalar(.92 + sin(t * 17 + m.id) * .07 + w * .28); hoop.scale.setScalar(1 + w * .2 + hit * .35);
      left.rotation.set(swing(m, -.2 + sin(g) * .3 * a, -2.5, -1.5), 0, swing(m, -.5, -.6, -1.4));
      whip.forEach((j, k) => { j.rotation.x = swing(m, (k < 2 ? .1 : -.22) + sin(t * 2.6 - k) * .16, .42, -.05); j.rotation.z = swing(m, sin(t * 1.9 - k * .8) * .12, -.3, -.08); j.scale.y = 1 + hit * .35; });
      tails.rotation.x = .08 + a * .3 + w * .2 + hit * 1.1;
      head.rotation.set(-w * .2 + swing({ wind: 0, strike: m.strike }, 0, 0, .25), sin(t * .9 + m.id) * .3 * (1 - w), sin(t * 2.2) * .06);
      hat.rotation.z = sin(t * 2.2 + 1) * .07 + w * .28; hat.position.y = .34 + hit * .22;
    });
  }

  /* ---------- origami: a giant paper chatterbox that chomps ---------- */
  function chatterbox(c) {
    // two strong paper colours, never cream: the whole valley floor is cream
    const [R, make] = start(), deep = c === '#4a9ad8' ? '#6a2ab8' : '#1f3aa0', inner = '#ffc814', crease = '#fffdf4', ink = '#17121f';
    const hop = make(null), body = make(hop, 0, .5, 0);
    body.add([[0, -.04, 0, .9, .09, .9, ink, 'cloth'], [0, -.11, 0, .66, .09, .66, deep, 'cloth', 0, .785]]);
    const quads = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], n) => {
      const j = make(body, sx * .02, 0, 0), col = sx * sz > 0 ? c : deep, list = [], glow = [];
      const o = .36, N = 8, H = 1.04;                                   // each point is a tall, sharp paper pyramid
      for (let k = 0; k < N; k++) {
        const q = .66 * (1 - k / (N + .3)), y = (k + .5) * H / N;
        list.push([sx * o, y, sz * o, q, H / N + .004, q, k % 2 ? col : shade(col, .93), 'cloth']);
        for (const [ex, ez] of [[1, 1], sz > 0 ? [-1, 1] : [1, -1]]) list.push([sx * (o + ex * q / 2), y, sz * (o + ez * q / 2), .05, H / N, .05, crease]);   // the folded creases
        if (k < 5) list.push([sx * o, y, sz * (o - q / 2 - .009), q * .86, H / N, .016, inner, 'cloth']);                                             // the inside of the mouth
      }
      list.push([sx * o, H + .03, sz * o, .07, .09, .07, inner]);
      if (sz > 0) {
        list.push([sx * .33, .36, .66, .3, .3, .035, WHITE], [sx * .29, .33, .685, .13, .16, .02, ink], [sx * .34, .55, .63, .34, .08, .07, ink, 'cloth', 0, 0, sx * .42]);
        glow.push([sx * .31, .37, .7, .045, .055, .005, WHITE]);
        for (let k = 0; k < 4; k++) { const q = .66 * (1 - k / (N + .3)), z = o - q / 2 - .025; list.push([sx * (o - q * .27), k * H / N + .1, z, .11, .11, .03, WHITE, 'plain', 0, 0, .785], [sx * (o + q * .24), k * H / N + .1, z, .11, .11, .03, WHITE, 'plain', 0, 0, .785]); }
      } else list.push([sx * o, .24, -.69, .13, .13, .03, crease, 'rune']);
      j.add(list); if (glow.length) j.glow(glow);
      return { j, sx, sz };
    });
    const tongue = make(body, 0, .1, 0, [[0, .02, 0, .3, .06, .34, '#ff2a5a', 'cloth'], [0, .04, .22, .22, .06, .22, '#ff2a5a', 'cloth', .3], [0, .055, .02, .045, .02, .36, '#a80a2a']]);
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
      const hip = make(body, sx * .36, -.06, sz * .32, [[sx * .14, .02, sz * .06, .36, .1, .14, ink, 'cloth', 0, -sx * sz * .4, sx * .3]]);
      const knee = make(hip, sx * .3, .07, sz * .13, [[sx * .05, -.24, 0, .11, .52, .13, ink, 'cloth', 0, 0, sx * .18], [sx * .13, -.47, sz * .03, .24, .08, .21, deep, 'cloth']]);
      return { hip, knee, sx, sz };
    });
    return finish(R, (m, t) => {
      const g = m.gait * 3, a = m.moving, w = ease(clamp(m.wind)), up = air(m), leaping = m.leap > 0;
      hop.position.y = up * 1.15 + abs(sin(g * .5)) * .24 * a; hop.rotation.x = leaping ? .3 : 0;
      body.position.set(0, .5 - w * .16 + sin(t * 3 + m.id) * .025, swing({ wind: 0, strike: m.strike }, 0, 0, .35));
      // idle: it plays its own fortune game, snapping front-back then side to side
      const beat = (t * .9 + m.id * .3) % 4, snap = a < .3 && m.wind <= 0 && m.strike <= 0 && !leaping ? abs(sin(beat * PI * 2)) * (beat % 2 < 1 ? 1 : 0) : 0, sideways = beat >= 2;
      const gape = leaping ? .72 : swing(m, .07 + (sideways ? 0 : snap * .36) + a * abs(sin(g)) * .2, .85, 0);
      body.rotation.set(swing(m, 0, -.3, .28), sin(g * .5) * .2 * a + sin(t * .9 + m.id) * .12 * (1 - w), sin(g * .5) * .16 * a);
      for (const q of quads) { q.j.rotation.x = q.sz * max(0, gape - .03); q.j.rotation.z = -q.sx * (w * .14 + sin(t * 2 + q.sz) * .03 + (sideways ? snap * .32 : 0)); q.j.scale.y = 1 + w * .12; }
      tongue.rotation.x = swing(m, sin(t * 5) * .1, -.5, .4); tongue.position.z = swing(m, 0, 0, .3); tongue.scale.set(1, 1, .5 + gape);
      legs.forEach((l, k) => { const p = g + (k % 3 ? PI : 0), lift = max(0, sin(p)) * a; l.hip.rotation.set(0, cos(p) * .4 * a * l.sx, l.sx * (lift * .55 - w * .3 + (leaping ? -.55 : 0))); l.knee.rotation.z = l.sx * (w * .32 - lift * .25 + (leaping ? .7 : 0)); });
    });
  }

  /* ---------- kitchen: the rat who runs the kitchen ---------- */
  function chef(c) {
    const [R, make] = start(), fur = '#4e3a48', pink = '#ff8fa8', white = '#ffffff', light = '#c8a8a8', trousers = '#262a48';
    const hips = make(null, 0, .44, 0, [[0, 0, 0, .4, .17, .3, trousers, 'cloth']]);
    const legs = [-1, 1].map(s => make(hips, s * .16, -.04, 0, [[0, -.12, 0, .16, .24, .19, trousers, 'cloth'], [0, -.28, -.01, .11, .16, .12, fur, 'fur'], [0, -.37, .1, .18, .08, .36, pink], [-.05, -.375, .3, .045, .05, .06, white, 'bone'], [.05, -.375, .3, .045, .05, .06, white, 'bone']]));
    const chest = make(hips, 0, .04, 0, [[0, .25, 0, .46, .44, .34, fur, 'fur'], [0, .2, .19, .38, .46, .05, white, 'snow'], [0, -.03, .2, .46, .18, .05, white, 'snow'], [.08, .05, .235, .12, .1, .01, '#e0282a'], [-.1, -.04, .235, .08, .13, .01, '#8aba2a'], [0, .2, .23, .48, .05, .02, c, 'cloth'], [0, .48, .02, .5, .11, .4, c, 'cloth'], [0, .41, .22, .2, .2, .04, c, 'cloth', 0, 0, .785], [0, .26, -.19, .36, .4, .06, shade(fur, .8), 'fur']]);
    const head = make(chest, 0, .62, .06, [[0, .1, 0, .42, .33, .36, fur, 'fur'], [0, .04, .28, .24, .19, .24, fur, 'fur'], [0, -.01, .33, .26, .1, .22, light, 'fur'], [0, .1, .43, .13, .11, .09, pink], [-.035, -.09, .38, .06, .13, .035, '#fff6a0', 'bone'], [.035, -.09, .38, .06, .13, .035, '#fff6a0', 'bone'],
      [-.38, .2, -.04, .38, .42, .07, fur, 'fur', 0, -.2, .35], [.38, .2, -.04, .38, .42, .07, fur, 'fur', 0, .2, -.35], [-.38, .2, .004, .28, .31, .02, pink, 'plain', 0, -.2, .35], [.38, .2, .004, .28, .31, .02, pink, 'plain', 0, .2, -.35], [-.11, .235, .2, .17, .055, .03, '#17121f', 'fur', 0, 0, -.42], [.11, .235, .2, .17, .055, .03, '#17121f', 'fur', 0, 0, .42]],
    [[-.11, .16, .186, .11, .09, .01, '#ffe23a'], [.11, .16, .186, .11, .09, .01, '#ffe23a'], [-.1, .155, .193, .045, .065, .005, '#d8101a'], [.1, .155, .193, .045, .065, .005, '#d8101a']]);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) head.add([[s * .27, .08 - k * .05, .34, .3, .018, .018, white, 'plain', 0, -s * .3, s * (.25 - k * .25)]]);
    const toque = make(head, 0, .27, -.04, [[0, .06, 0, .34, .14, .32, white, 'snow'], [0, .025, 0, .37, .05, .35, c, 'cloth'], [0, .24, 0, .4, .24, .36, white, 'snow'], [-.16, .38, .02, .28, .22, .3, white, 'snow', 0, 0, .3], [.16, .38, -.02, .28, .22, .3, white, 'snow', 0, 0, -.3], [0, .46, 0, .28, .2, .32, white, 'snow'], [0, .3, .185, .022, .22, .01, '#b8c0d8'], [-.11, .28, .185, .022, .18, .01, '#b8c0d8'], [.11, .28, .185, .022, .18, .01, '#b8c0d8']]);
    const arm = s => make(chest, s * .3, .4, .03, [[s * .04, -.09, 0, .15, .23, .17, white, 'snow'], [s * .06, -.23, .01, .18, .08, .2, c, 'cloth'], [s * .06, -.33, .02, .11, .15, .12, fur, 'fur'], [s * .06, -.43, .04, .14, .12, .14, pink]]);
    const left = arm(-1), right = arm(1);
    const cleaver = make(right, .06, -.43, .05, [[0, 0, .08, .09, .09, .34, '#3a1c10', 'wood'], [0, 0, .27, .12, .12, .05, GOLD, 'metal'], [0, .15, .54, .075, .42, .48, '#e8f0ff', 'metal'], [0, .37, .54, .1, .08, .5, '#4a5070', 'metal'], [0, -.06, .54, .085, .06, .48, WHITE, 'metal'], [0, .25, .68, .09, .1, .1, '#17121f'], [.042, .0, .64, .01, .11, .13, '#e0282a'], [-.042, .0, .46, .01, .09, .09, '#e0282a']]);
    const whisk = make(left, -.06, -.43, .06, [[0, .02, .08, .07, .07, .22, '#a06a34', 'wood'], [0, .02, .2, .09, .09, .05, IRON, 'metal'], [-.1, .02, .35, .025, .025, .28, WHITE, 'metal', 0, -.28], [.1, .02, .35, .025, .025, .28, WHITE, 'metal', 0, .28], [0, .12, .35, .025, .025, .28, WHITE, 'metal', -.28], [0, -.08, .35, .025, .025, .28, WHITE, 'metal', .28], [0, .02, .49, .17, .15, .025, WHITE, 'metal']]);
    let at = make(hips, 0, .0, -.16);
    const tail = [];
    for (let k = 0; k < 6; k++) { const q = .14 - k * .015; at.add([[0, 0, -.095, q, q, .22, k % 2 ? pink : '#f07890', 'scale']]); tail.push(at); at = make(at, 0, 0, -.19); }
    return finish(R, (m, t) => {
      const g = m.gait * 3, a = m.moving, w = ease(clamp(m.wind));
      hips.position.y = .44 + abs(cos(g)) * .11 * a + sin(t * 2.6 + m.id) * .02 - swing(m, 0, 0, .08) - w * .05;
      legs.forEach((l, k) => { l.rotation.x = sin(g + k * PI) * .95 * a + (k ? -.3 : .3) * w; l.position.y = -.04 + max(0, cos(g + k * PI)) * .1 * a; });
      chest.rotation.set(swing(m, .12 + a * .26, -.35, .55), swing(m, 0, -.5, .45) + sin(g) * .2 * a, sin(g) * .1 * a);
      const sniff = (1 - a) * clamp(sin(t * 1.1 + m.id) * 3 - 1.6) * (m.wind > 0 || m.strike > 0 ? 0 : 1);
      head.rotation.set(-chest.rotation.x * .5 + sin(t * 22 + m.id) * .07 * sniff - sniff * .18, -chest.rotation.y * .6 + sin(t * 1.2 + m.id) * .28 * (1 - w), sin(t * 2.1) * .07);
      toque.rotation.set(-a * .24 + swing(m, 0, .25, -.4), 0, sin(t * 2.6) * .07 + sin(g - .8) * .2 * a);
      // the cleaver is carried out to the side, where you can see it coming
      right.rotation.set(swing(m, -.45 + sin(g) * .3 * a, -2.85, -.75), swing(m, 1.25 + sin(t * 2.6 + m.id) * .08, .35, -.1), swing(m, .3, 1.05, -.2)); cleaver.rotation.x = swing(m, -.9, -.2, .75);
      left.rotation.set(swing(m, -.8 - sin(g) * .35 * a, -.2, -1.3), 0, swing(m, -.45, -.9, -.2)); whisk.rotation.z = t * (5 + w * 20);
      tail.forEach((j, k) => j.rotation.set(k < 2 ? .5 : -.3 - w * .14, sin(t * 3.6 - k * .8 + m.id + g * .5) * (.34 + a * .14), 0));
    });
  }

  /* ---------- mirror: your reflection, a goblin of broken glass with a glass spoon ---------- */
  function reflection(c) {
    // night-dark glass with white-hot edges, so he cuts out sharply against the pale lake
    const [R, make] = start(), glass = shade(c, .36), mid = shade(c, .62), lite = tint(c, .7), seam = '#16123a', edge = '#eaffff', red = '#ff2a5a';
    const body = make(null), hips = make(body, 0, .54, 0, [[0, .01, 0, .5, .13, .36, seam, 'metal'], [0, .01, .19, .15, .11, .03, lite, 'metal', 0, 0, .785]]);
    const legs = [-1, 1].map(s => make(hips, s * .17, -.04, 0, [[0, -.13, 0, .17, .24, .2, glass, 'metal'], [0, -.34, -.02, .14, .2, .16, mid, 'metal'], [0, -.45, .09, .24, .1, .38, seam, 'metal']], [[s * .08, -.28, .085, .022, .3, .012, edge], [0, -.405, .275, .2, .025, .012, edge]]));
    const chest = make(hips, 0, .06, 0, [[0, .12, 0, .34, .2, .26, mid, 'metal'], [0, .34, 0, .56, .3, .34, glass, 'metal'], [-.34, .46, 0, .2, .18, .28, mid, 'metal', 0, 0, .6], [-.47, .6, 0, .09, .24, .1, lite, 'metal', 0, 0, .7], [.34, .46, 0, .2, .18, .28, mid, 'metal', 0, 0, -.6], [.47, .59, -.05, .08, .2, .1, lite, 'metal', 0, 0, -.75], [-.12, .38, .175, .22, .18, .02, mid, 'metal', 0, 0, .35]])
      .glow([[0, .495, .172, .56, .022, .012, edge], [-.29, .35, .172, .022, .3, .012, edge], [.29, .35, .172, .022, .3, .012, edge], [.04, .32, .19, .024, .42, .005, edge, 'plain', 0, 0, .75], [.13, .38, .192, .018, .2, .005, edge, 'plain', 0, 0, -.5]]);
    const head = make(chest, 0, .84, .02, [[0, 0, 0, .68, .52, .54, glass, 'metal'], [0, .29, -.03, .48, .09, .42, mid, 'metal'], [-.52, .08, -.02, .4, .24, .1, mid, 'metal', 0, 0, -.22], [.52, .08, -.02, .4, .24, .1, mid, 'metal', 0, 0, .22], [-.79, .17, -.02, .2, .13, .09, lite, 'metal', 0, 0, -.45], [.79, .17, -.02, .2, .13, .09, lite, 'metal', 0, 0, .45],
      [0, -.04, .33, .15, .14, .18, mid, 'metal'], [0, -.06, .44, .09, .09, .08, lite, 'metal'], [-.17, .17, .29, .27, .08, .06, seam, 'metal', 0, 0, -.38], [.17, .17, .29, .27, .08, .06, seam, 'metal', 0, 0, .38], [0, -.18, .272, .46, .11, .02, seam]],
    [[-.17, .06, .278, .2, .12, .01, red], [.17, .06, .278, .2, .12, .01, red], [-.14, .06, .286, .06, .09, .005, '#fff4c0'], [.14, .06, .286, .06, .09, .005, '#fff4c0'], [-.15, -.155, .29, .075, .08, .005, WHITE], [0, -.165, .29, .06, .06, .005, WHITE], [.15, -.155, .29, .075, .08, .005, WHITE],
      [-.06, -.21, .29, .05, .045, .005, WHITE], [.08, -.21, .29, .05, .045, .005, WHITE], [0, .34, -.03, .5, .016, .44, lite], [-.345, 0, .272, .022, .5, .012, edge], [.345, 0, .272, .022, .5, .012, edge], [-.53, .2, .035, .42, .022, .012, edge, 'plain', 0, 0, -.22], [.53, .2, .035, .42, .022, .012, edge, 'plain', 0, 0, .22], [-.25, .21, .276, .05, .2, .005, WHITE, 'plain', 0, 0, -.7]]);
    const arm = s => make(chest, s * .4, .4, 0, [[0, -.14, 0, .13, .28, .15, glass, 'metal'], [0, -.31, 0, .17, .09, .19, lite, 'metal'], [0, -.43, .02, .2, .18, .22, mid, 'metal']], [[s * .11, -.43, .02, .012, .18, .2, edge]]);
    const left = arm(-1), right = arm(1);
    const spoon = make(right, .02, -.43, .06, [[0, 0, .24, .09, .09, .62, lite, 'metal'], [0, 0, -.1, .15, .15, .08, seam, 'metal'], [0, 0, .76, .44, .13, .52, mid, 'metal'], [0, 0, 1.05, .3, .11, .1, mid, 'metal'], [0, 0, .5, .24, .12, .06, mid, 'metal']],
      [[0, .072, .76, .32, .006, .4, lite], [-.08, .078, .72, .07, .005, .28, WHITE, 'plain', 0, .4], [-.228, 0, .76, .02, .07, .44, edge], [.228, 0, .76, .02, .07, .44, edge], [0, 0, 1.11, .3, .07, .02, edge]]);
    const frame = make(body, 0, 1.18, -.5);                      // what is left of the mirror
    loop(20, (a, k) => { if (![3, 4, 9, 15].includes(k)) frame.add([[sin(a) * .8, cos(a) * .76, 0, .27, .11, .1, k % 2 ? '#ffd84a' : '#d8a020', 'metal', 0, 0, -a * .95]]); });
    frame.glow([[sin(.3) * .8, cos(.3) * .76, .07, .08, .08, .02, WHITE], [sin(3.5) * .8, cos(3.5) * .76, .07, .08, .08, .02, WHITE]]);
    const shards = [0, 1, 2, 3, 4, 5].map(k => make(body, 0, 0, 0, [[0, 0, 0, .12, .26, .035, k % 2 ? glass : mid, 'metal', 0, 0, .3], [.04, -.1, 0, .11, .11, .035, seam, 'metal', 0, 0, .785]], [[-.04, .03, .022, .025, .22, .005, edge, 'plain', 0, 0, .3]]));
    return finish(R, (m, t) => {
      const g = m.gait * 2.3, a = m.moving, w = ease(clamp(m.wind)), up = air(m), glitch = sin(t * 23) > .7 && sin(t * 2.1 + m.id) > .93;
      body.position.set(glitch ? .08 : 0, up * 1.1, 0); body.rotation.x = m.leap > 0 ? -.08 : 0;
      hips.position.y = .54 + abs(cos(g)) * .11 * a - w * .1 + sin(t * 2.4 + m.id) * .025;
      legs.forEach((l, k) => l.rotation.set(sin(g + k * PI) * .85 * a + (k ? .35 : -.3) * w - up * (k ? -.7 : .9), 0, (k ? 1 : -1) * w * .14));
      chest.rotation.set(swing(m, .1 + a * .18, -.25, .25), swing(m, 0, -.75, .7) - sin(g) * .24 * a, sin(t * 1.2 + m.id) * .04);
      head.rotation.set(-chest.rotation.x * .5, -chest.rotation.y * .7 + sin(t * .9 + m.id) * .22 * (1 - w), sin(t * 1.4 + m.id) * .16 * (1 - w) + (glitch ? .3 : 0));
      // he twirls the spoon the way you might
      right.rotation.set(swing(m, -.45 - sin(g) * .55 * a, -2.75, -.55), 0, swing(m, .4, 1, -.35)); spoon.rotation.x = swing(m, -.35 + sin(t * 2 + m.id) * .2, -.75, .4); spoon.rotation.z = m.wind > 0 || m.strike > 0 || a > .3 ? 0 : sin(t * 1.6 + m.id) * .5; spoon.scale.setScalar(1 + w * .2);
      left.rotation.set(swing(m, sin(g) * .65 * a - .1, -1.2, .7), 0, swing(m, -.3 - sin(t * 2.4) * .08, -.8, -.45));
      frame.rotation.z = sin(t * .7 + m.id) * .18; frame.position.y = 1.18 + sin(t * 1.9) * .05; frame.scale.setScalar(1 + swing(m, 0, .12, .25));
      shards.forEach((s, k) => { const ang = t * (1.2 + w * 6) + k * 1.047, r = .95 + sin(t * 2 + k) * .08 - w * .3 + swing({ wind: 0, strike: m.strike }, 0, 0, .65); s.position.set(sin(ang) * r, .7 + (k % 3) * .35 + sin(t * 3 + k) * .1, cos(ang) * r * .75); s.rotation.set(t * 2 + k, ang, t + k); });
    });
  }

  /* ---------- hive: a royal guard bee with lance, helmet and honeycomb shield ---------- */
  function guardBee(c) {
    const [R, make] = start(), black = '#241808', red = '#d8283a', wing = '#e4f4ff';
    const fly = make(null, 0, 1.05, 0, [[0, 0, 0, .44, .42, .36, black, 'fur'], [0, .2, .06, .5, .12, .36, tint(c, .4), 'fur'], [0, -.04, .19, .3, .26, .04, GOLD, 'metal'], [0, -.04, .215, .1, .1, .02, red, 'metal', 0, 0, .785]]);
    const rear = make(fly, 0, -.08, -.13, [[0, -.03, -.13, .56, .5, .17, c, 'fur'], [0, -.07, -.29, .62, .55, .15, black, 'fur'], [0, -.12, -.44, .57, .5, .16, c, 'fur'], [0, -.17, -.58, .45, .4, .14, black, 'fur'], [0, -.22, -.69, .3, .26, .11, c, 'fur'], [0, -.26, -.78, .14, .13, .08, black, 'bone'], [0, -.29, -.87, .07, .07, .14, '#f4f4f4', 'metal', -.35]]);
    const head = make(fly, 0, .24, .24, [[0, .05, 0, .42, .36, .32, c, 'fur'], [-.17, .07, .11, .18, .25, .14, '#14060a', 'scale'], [.17, .07, .11, .18, .25, .14, '#14060a', 'scale'], [-.08, -.14, .15, .06, .13, .07, black, 'bone', 0, 0, .35], [.08, -.14, .15, .06, .13, .07, black, 'bone', 0, 0, -.35],
      [0, .26, -.01, .47, .13, .39, GOLD, 'metal'], [0, .35, -.02, .34, .07, .3, GOLD, 'metal'], [0, .2, .19, .5, .065, .05, '#c8961c', 'metal'], [0, .11, .18, .05, .16, .03, GOLD, 'metal'], [-.245, .09, -.02, .05, .24, .22, GOLD, 'metal'], [.245, .09, -.02, .05, .24, .22, GOLD, 'metal']],
    [[-.21, .14, .183, .05, .07, .01, WHITE], [.13, .14, .183, .05, .07, .01, WHITE], [0, -.07, .165, .14, .025, .01, '#ff6a8a']]);
    for (let k = 0; k < 6; k++) head.add([[0, .48 + sin(k / 5 * PI) * .1, .17 - k * .09, .09, .18 + sin(k / 5 * PI) * .06, .1, k % 2 ? red : shade(red, .75), 'fur', -k * .12]]);
    const feelers = [-1, 1].map(s => make(head, s * .15, .3, .12, [[s * .05, .1, .03, .04, .24, .04, black, 'plain', .35, 0, -s * .45], [s * .11, .22, .09, .1, .1, .1, black, 'fur']], [[s * .11, .24, .145, .03, .03, .01, '#ffe86a']]));
    const wings = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([s, row]) => {
      const w = make(fly, s * .16, .2 - row * .08, -.08 - row * .12, [[s * .3, .012, row ? -.02 : .11, .6, .02, .025, '#8aa8c8']], [[s * (row ? .27 : .42), 0, 0, row ? .46 : .76, .015, row ? .2 : .28, wing], [s * (row ? .53 : .83), 0, 0, .1, .015, row ? .12 : .18, wing]]);
      return { w, s, row };
    });
    const arm = s => make(fly, s * .28, .02, .08, [[s * .08, -.04, .02, .2, .11, .11, black, 'fur'], [s * .15, -.08, .1, .11, .11, .2, c, 'fur']]);
    const left = arm(-1), right = arm(1);
    const shield = make(left, -.19, -.08, .25);
    [[.26, .24], [.4, .12], [.5, 0], [.4, -.12], [.26, -.24]].forEach(([w, y]) => shield.add([[0, y, 0, w + .09, .125, .07, GOLD, 'metal'], [0, y, .035, w - .03, .125, .03, '#a86a0a', 'scale']]));
    for (const [x, y] of [[-.11, 0], [.11, 0], [-.055, .12], [.055, .12], [-.055, -.12], [.055, -.12], [0, 0]]) shield.glow([[x, y, .06, .085, .085, .01, x || y ? '#ffd84a' : '#fff6a0', 'plain', 0, 0, .785]]);
    const lance = make(right, .18, -.08, .2, [[0, 0, .28, .065, .065, 1.14, '#8a5a22', 'wood'], [0, 0, -.3, .11, .11, .1, GOLD, 'metal'], [0, 0, .14, .22, .22, .06, GOLD, 'metal', 0, 0, .785], [0, 0, .92, .13, .13, .18, '#e8ecf8', 'metal'], [0, 0, 1.08, .085, .085, .18, '#f8faff', 'metal'], [0, 0, 1.22, .045, .045, .13, WHITE, 'metal'], [0, -.1, .72, .02, .16, .24, red, 'cloth'], [0, -.12, .56, .02, .1, .1, red, 'cloth']]);
    lance.glow([[0, 0, 1.31, .04, .04, .06, '#fff6a0']]);
    const feet = [-1, 1].flatMap(s => [.04, -.14].map(z => make(fly, s * .16, -.2, z, [[s * .03, -.09, 0, .06, .2, .06, black, 'fur', 0, 0, s * .3], [s * .07, -.22, .03, .05, .12, .08, black, 'bone']])));
    return finish(R, (m, t) => {
      const w = ease(clamp(m.wind)), rush = m.charging > 0, bob = sin(t * 5 + m.id);
      fly.position.set(w ? sin(t * 50) * .025 * w : 0, 1.05 + bob * .07 + w * .2 + (rush ? -.12 : 0), swing(m, 0, -.3, .25) + (rush ? .15 : 0));
      fly.rotation.set(rush ? .14 : swing(m, .12 * m.moving, -.3, .2), sin(t * 1.1 + m.id) * .1 * (1 - w), sin(t * 2.3) * .06 * (1 - w) + sin(m.gait * 1.5) * .09 * m.moving);
      for (const q of wings) { const f = sin(t * (38 + w * 20) + q.row * 1.6); q.w.rotation.set(0, q.s * (q.row ? .5 : .12), q.s * (.35 + f * .55 - q.row * .25)); }
      rear.rotation.x = rush ? -.05 : -.7 - w * .4 + bob * .08;
      head.rotation.set(rush ? -.3 : swing(m, 0, .1, -.2), sin(t * .9 + m.id) * .18 * (1 - w), 0);
      feelers.forEach((f, k) => f.rotation.x = sin(t * 7 + k * 2) * .14 - (rush ? .7 : 0));
      right.position.z = .08 + (rush ? .2 : swing(m, 0, -.34, .5)); right.rotation.x = swing(m, 0, -.1, 0);
      lance.rotation.x = rush ? -.14 : swing(m, -.3 + bob * .05, .25, -.25); lance.rotation.y = swing(m, .1, 0, -.12);
      left.rotation.y = rush ? .9 : swing(m, 0, -.3, .5); shield.rotation.x = rush ? -.5 : 0;
      feet.forEach((f, k) => f.rotation.x = sin(t * 6 + k * 1.7) * .18 + (rush ? 1.1 : w * .4));
    });
  }

  /* ---------- railway: the ghost conductor, lantern and ticket punch ---------- */
  function conductor(c) {
    const [R, make] = start(), pale = '#d8fff0', ghost = '#5affc8', navy = shade(c, .55), red = '#c8283a';
    const float = make(null, 0, .42, 0);
    const coat = make(float, 0, .2, 0, [[0, .5, 0, .5, .48, .32, c, 'cloth'], [0, .2, 0, .56, .22, .38, c, 'cloth'], [0, .04, 0, .66, .16, .44, c, 'cloth'], [0, -.06, 0, .7, .05, .48, GOLD, 'metal'], [0, .28, 0, .54, .08, .36, DARK, 'cloth'], [0, .28, .19, .11, .09, .02, GOLD, 'metal'], [0, .6, .165, .14, .26, .02, WHITE, 'cloth'], [0, .55, .18, .055, .2, .02, red, 'cloth'], [-.11, .6, .175, .09, .3, .02, navy, 'cloth', 0, 0, .35], [.11, .6, .175, .09, .3, .02, navy, 'cloth', 0, 0, -.35], [-.31, .72, 0, .2, .09, .34, navy, 'cloth', 0, 0, .2], [.31, .72, 0, .2, .09, .34, navy, 'cloth', 0, 0, -.2]]);
    for (let k = 0; k < 4; k++) coat.add([[-.14, .08 + k * .12, .235 - k * .022, .06, .06, .03, GOLD, 'metal'], [.14, .08 + k * .12, .235 - k * .022, .06, .06, .03, GOLD, 'metal']]);
    const wisps = [-1, 0, 1].map(k => {
      const a = make(float, k * .2, .16, k ? -.06 : .08, null, [[0, -.1, 0, .19, .21, .19, '#3ac8a0']]);
      const b = make(a, 0, -.2, 0, null, [[0, -.08, 0, .13, .17, .13, ghost]]);
      const d = make(b, 0, -.17, 0, null, [[0, -.05, 0, .055, .1, .055, pale]]);
      return [a, b, d];
    });
    const head = make(coat, 0, .78, .02, [[0, .17, 0, .38, .34, .32, pale, 'bone'], [0, .01, .02, .24, .09, .22, pale, 'bone'], [-.09, .2, .162, .13, .13, .01, '#0a1420'], [.09, .2, .162, .13, .13, .01, '#0a1420'], [0, .11, .166, .05, .07, .01, '#0a1420'],
      [-.12, .06, .175, .2, .065, .06, WHITE, 'fur', 0, 0, .3], [.12, .06, .175, .2, .065, .06, WHITE, 'fur', 0, 0, -.3], [-.23, -.02, .17, .07, .12, .05, WHITE, 'fur'], [.23, -.02, .17, .07, .12, .05, WHITE, 'fur'], [-.2, .12, -.04, .06, .2, .24, '#b8d8d0', 'fur'], [.2, .12, -.04, .06, .2, .24, '#b8d8d0', 'fur'],
      [0, .37, -.01, .46, .11, .42, DARK, 'cloth'], [0, .475, -.04, .54, .12, .5, c, 'cloth'], [0, .545, -.05, .46, .03, .42, navy, 'cloth'], [0, .325, .24, .42, .045, .18, '#05050a', 'metal', .16], [0, .39, .208, .48, .035, .02, red, 'cloth'], [0, .465, .225, .17, .13, .02, GOLD, 'metal'], [0, .465, .24, .07, .07, .01, navy, 'metal', 0, 0, .785]],
    [[-.09, .19, .172, .065, .065, .01, ghost], [.09, .19, .172, .065, .065, .01, ghost], [-.09, .2, .18, .025, .025, .005, WHITE], [.09, .2, .18, .025, .025, .005, WHITE]]);
    const arm = s => make(coat, s * .33, .66, 0, [[s * .03, -.14, 0, .15, .3, .17, c, 'cloth'], [s * .04, -.34, 0, .17, .16, .19, c, 'cloth'], [s * .04, -.43, 0, .2, .05, .22, GOLD, 'metal'], [s * .04, -.5, .02, .11, .11, .11, pale, 'bone']]);
    const left = arm(-1), right = arm(1);
    const lamp = make(left, -.06, -.52, .04, [[0, -.05, 0, .025, .12, .025, IRON, 'metal'], [0, -.12, 0, .14, .05, .14, '#2a3440', 'metal'], [0, -.17, 0, .27, .05, .27, '#2a3440', 'metal'], [0, -.46, 0, .27, .06, .27, '#2a3440', 'metal'], [-.11, -.315, .11, .03, .26, .03, '#2a3440', 'metal'], [.11, -.315, .11, .03, .26, .03, '#2a3440', 'metal'], [-.11, -.315, -.11, .03, .26, .03, '#2a3440', 'metal'], [.11, -.315, -.11, .03, .26, .03, '#2a3440', 'metal']],
      [[0, -.315, 0, .19, .25, .19, ghost], [0, -.315, 0, .12, .17, .21, pale], [0, -.34, 0, .06, .09, .23, WHITE]]);
    const jaws = [-1, 1].map(s => make(right, .04, -.52, .08, [[0, s * .05, .1, .075, .06, .3, IRON, 'metal'], [0, s * .07, .34, .085, .1, .24, '#c8d0e0', 'metal'], [0, s * .02, .43, .05, .06, .06, '#c8d0e0', 'metal'], [0, s * .09, -.08, .06, .045, .2, red, 'cloth', s * .25]]));
    const watch = make(coat, .2, .27, .22, [[0, -.07, 0, .018, .15, .018, GOLD, 'metal'], [0, -.19, 0, .14, .14, .05, GOLD, 'metal']], [[0, -.19, .03, .09, .09, .01, pale], [0, -.17, .038, .012, .05, .005, DARK], [.018, -.19, .038, .045, .012, .005, DARK]]);
    const tickets = [0, 1, 2].map(k => make(float, 0, 0, 0, [[0, 0, 0, .24, .13, .012, '#f4dca0', 'cloth'], [-.06, 0, .009, .015, .11, .002, red], [.04, .02, .009, .1, .015, .002, DARK], [.04, -.025, .009, .08, .015, .002, DARK]]));
    return finish(R, (m, t) => {
      const w = ease(clamp(m.wind)), bob = sin(t * 2.1 + m.id);
      float.position.set(0, .42 + bob * .09 + w * .14, 0); float.rotation.set(.18 * m.moving + swing(m, 0, -.12, -.05), sin(t * .7 + m.id) * .15 * (1 - w), bob * .04);
      wisps.forEach((q, i) => q.forEach((j, k) => { j.rotation.x = sin(t * 4 - k + i) * .22 + m.moving * .5 - w * .2; j.rotation.z = sin(t * 3 - k * 1.3 + i * 2) * .25 + (i - 1) * w * .35; }));
      left.rotation.set(swing(m, -.5 + bob * .06, -2.4, -1.55), 0, swing(m, -.45, -1.25, -.3));
      lamp.rotation.set(-left.rotation.x - float.rotation.x + sin(t * 2.7 + m.id) * .14, 0, -left.rotation.z + sin(t * 2.1) * .2); lamp.scale.setScalar(1 + w * .6 + sin(t * 30) * .06 * w);
      right.rotation.set(swing(m, -.7 - sin(m.gait * 2) * .15 * m.moving, -.3, -1.3), 0, swing(m, .25, .7, .1));
      const snap = m.wind > 0 ? w * .5 : m.strike > .5 ? 0 : max(0, sin(t * 6 + m.id)) * .22 + .08;
      jaws.forEach((j, k) => j.rotation.x = (k ? -1 : 1) * snap);
      head.rotation.set(swing(m, 0, -.05, -.18), sin(t * 1.1 + m.id) * .25 * (1 - w), sin(t * 1.7) * .07); watch.rotation.z = sin(t * 3.3) * .35;
      tickets.forEach((k, i) => { const a = t * (1.4 + w * 6) + i * 2.094, r = .75 - w * .2; k.position.set(sin(a) * r, .65 + sin(t * 2 + i * 2) * .3, cos(a) * r); k.rotation.set(sin(t * 3 + i) * .4, a, sin(t * 2 + i) * .5); });
    });
  }

  /* ---------- wedding: the skeleton bride and her enormous dress ---------- */
  function bride(c) {
    const [R, make] = start(), white = '#f4eef4', lace = '#ffffff', shadow = '#c8b8d0', pink = '#ff8ac8', rose = c, leaf = '#3a6a3a';
    const all = make(null), dress = make(all);
    [[1.26, .1], [1.1, .25], [.92, .4], [.74, .55], [.56, .69]].forEach(([w, y], i) => {
      dress.add([[0, y, 0, w * .88, .17, w * .88, i % 2 ? '#a88ac0' : white, 'cloth'], [0, y - .002, 0, w * .88, .165, w * .88, i % 2 ? '#a88ac0' : white, 'cloth', 0, .785]]);
      loop(10 - (i > 2) * 2, (a, k) => dress.add([[sin(a + i * .3) * w * .52, y - .08, cos(a + i * .3) * w * .52, w * .22, .09 + (k % 3 === 0) * .04, .07, i % 2 ? lace : rose, 'cloth', 0, a + i * .3]]));
    });
    for (const [a, y, w] of [[.5, .26, 1.1], [-.7, .42, .92], [1.4, .13, 1.26], [-.2, .12, 1.26]]) dress.add([[sin(a) * w * .5, y, cos(a) * w * .5, .12, .11, .04, rose, 'leaf', 0, a, .6], [sin(a) * w * .525, y, cos(a) * w * .525, .05, .05, .02, shade(rose, .6), 'plain', 0, a]]);
    const waist = make(all, 0, .76, 0, [[0, .22, -.07, .09, .46, .09, BONE, 'bone'], [0, .03, 0, .32, .12, .26, white, 'cloth'], [0, .02, .135, .11, .1, .03, pink, 'metal', 0, 0, .785], [0, .32, .02, .42, .22, .24, white, 'cloth'], [0, .44, .02, .46, .05, .27, lace, 'cloth'], [0, .47, .06, .08, .13, .06, BONE, 'bone'], [-.1, .02, -.17, .14, .22, .04, pink, 'cloth', .3, 0, -.5], [.1, .02, -.17, .14, .22, .04, pink, 'cloth', .3, 0, .5]]);
    for (let k = 0; k < 2; k++) waist.add([[0, .11 + k * .065, .06, .27 - (1 - k) * .04, .035, .06, BONE, 'bone'], [-.13 + (1 - k) * .02, .11 + k * .065, -.01, .035, .035, .12, BONE, 'bone'], [.13 - (1 - k) * .02, .11 + k * .065, -.01, .035, .035, .12, BONE, 'bone']]);
    const head = make(waist, 0, .52, .02, [[0, .2, 0, .42, .36, .36, BONE, 'bone'], [0, 0, .02, .28, .1, .26, BONE, 'bone'], [-.1, .19, .182, .14, .14, .01, DARK], [.1, .19, .182, .14, .14, .01, DARK], [0, .09, .183, .055, .07, .01, DARK], [0, -.005, .153, .22, .02, .01, DARK], [-.055, 0, .156, .012, .07, .005, DARK], [.005, 0, .156, .012, .07, .005, DARK], [.065, 0, .156, .012, .07, .005, DARK],
      [-.14, .3, .185, .1, .022, .01, DARK, 'plain', 0, 0, .5], [.14, .3, .185, .1, .022, .01, DARK, 'plain', 0, 0, -.5]],
    [[-.1, .185, .192, .065, .07, .01, pink], [.1, .185, .192, .065, .07, .01, pink], [-.085, .2, .2, .022, .022, .005, lace], [.115, .2, .2, .022, .022, .005, lace]]);
    loop(11, (a, k) => head.add([[sin(a) * .22, .39 + (k % 2) * .025, cos(a) * .19, .11, .1, .1, [rose, pink, lace][k % 3], 'leaf', .3, a, .5], [sin(a + .28) * .22, .37, cos(a + .28) * .19, .08, .05, .07, leaf, 'leaf', 0, a]]));
    const veil = make(head, 0, .38, -.17, [[0, -.16, -.08, .5, .38, .035, lace, 'snow', .45], [-.25, -.18, -.04, .06, .34, .03, shadow, 'cloth', .45, 0, -.15], [.25, -.18, -.04, .06, .34, .03, shadow, 'cloth', .45, 0, .15]]);
    const train = make(veil, 0, -.33, -.16, [[0, -.2, -.04, .68, .44, .03, lace, 'snow', .2], [0, -.44, -.08, .76, .07, .035, shadow, 'cloth', .2]]);
    for (const [x, y] of [[-.2, -.14], [.14, -.24], [0, -.34], [.24, -.08], [-.1, -.28]]) train.add([[x, y, -.04 + y * .2 - .025, .05, .05, .02, shadow]]);
    const arms = [-1, 1].map(s => {
      const up = make(waist, s * .27, .42, 0, [[s * .02, -.02, 0, .15, .14, .16, white, 'cloth'], [s * .03, -.16, 0, .06, .26, .06, BONE, 'bone']]);
      const fore = make(up, s * .03, -.3, 0, [[0, 0, 0, .08, .07, .08, BONE, 'bone'], [0, -.12, 0, .05, .24, .05, BONE, 'bone'], [0, -.27, .01, .1, .09, .07, BONE, 'bone'], [-.03, -.34, .02, .022, .08, .022, BONE, 'bone'], [.01, -.345, .02, .022, .09, .022, BONE, 'bone'], [.045, -.335, .02, .022, .07, .022, BONE, 'bone']]);
      return { up, fore, s };
    });
    arms[1].fore.glow([[.01, -.31, .05, .06, .035, .02, '#fff6a0'], [.01, -.29, .05, .03, .03, .025, '#8aeaff']]);
    const bouquet = make(arms[0].fore, 0, -.3, .06, [[0, -.06, 0, .08, .22, .08, leaf, 'leaf'], [0, -.05, .045, .12, .06, .03, pink, 'cloth'], [.03, -.16, .045, .04, .14, .02, pink, 'cloth', 0, 0, .3]]);
    for (const [x, y, z, col] of [[0, .12, .02, rose], [-.11, .08, .05, pink], [.11, .09, .04, rose], [-.06, .2, 0, rose], [.07, .19, -.02, lace], [0, .08, .11, shade(rose, .75)], [.02, .25, .04, pink]]) bouquet.add([[x, y, z, .11, .1, .11, col, 'leaf', .3, x * 8, .4], [x, y + .055, z, .05, .03, .05, shade(col, .65)]]);
    bouquet.add([[-.17, .06, 0, .12, .04, .07, leaf, 'leaf', 0, 0, .5], [.17, .04, 0, .12, .04, .07, leaf, 'leaf', 0, 0, -.5]]);
    const petals = make(all, 0, .7, 0); loop(14, (a, k) => petals.add([[sin(a) * .95, sin(a * 3) * .25, cos(a) * .95, .11, .035, .08, k % 2 ? rose : pink, 'leaf', k, a, k]]));
    return finish(R, (m, t) => {
      const g = m.gait * 2, a = m.moving, w = ease(clamp(m.wind)), hit = m.strike > 0 ? sin(clamp((1 - m.strike) * 1.1) * PI) : 0;
      all.rotation.y = m.strike > 0 || m.wind > 0 ? turn(m) : 0; all.position.y = abs(sin(g)) * .05 * a + sin(t * 2 + m.id) * .02 + .02;
      dress.scale.set(1 - w * .1 + hit * .42 + sin(t * 2 + m.id) * .012, 1 + w * .06 - hit * .16, 1 - w * .1 + hit * .42 + sin(t * 2 + m.id) * .012);
      dress.rotation.set(-.08 * a, 0, sin(g) * .08 * a);
      waist.position.y = .76 - w * .09 - hit * .08; waist.rotation.set(swing(m, .03 + a * .08, .28, -.12), sin(g) * .14 * a, sin(t * 1.4 + m.id) * .04 - sin(g) * .05 * a);
      for (const q of arms) {
        const lead = q.s < 0;
        q.up.rotation.set(swing(m, lead ? -.55 : -.1 + sin(t * 1.8) * .06, -1.1, -.2), 0, swing(m, lead ? -.16 : .5, -q.s * .35, q.s * 1.5));
        q.fore.rotation.set(swing(m, lead ? -1 : -.6 + sin(t * 2.3) * .15, -1.6, -.1), 0, swing(m, 0, -q.s * .6, 0));
      }
      bouquet.rotation.x = -arms[0].up.rotation.x - arms[0].fore.rotation.x - .1; bouquet.scale.setScalar(1 + hit * .3);
      head.rotation.set(swing(m, .02, .06, -.2), sin(t * .6 + m.id) * .25 * (1 - w), sin(t * 1.1 + m.id) * .14 * (1 - w) + swing(m, 0, -.2, .15));
      veil.rotation.x = a * .35 + w * .2 + hit * .25 + sin(t * 2.6) * .07; train.rotation.x = a * .25 + hit * .12 + sin(t * 3.1 - 1) * .12;
      petals.visible = m.wind > .35 || m.strike > 0; petals.rotation.y = t * 7; petals.scale.setScalar(m.strike > 0 ? 1 + hit * .4 : .45 + w * .45); petals.position.y = .7 + hit * .2;
    });
  }

  /* ---------- shrine: a moon rabbit ronin ---------- */
  function ronin(c) {
    const [R, make] = start(), fur = '#eeeaf4', pink = '#f098b0', red = '#d8302a', pants = '#2a2448', straw = '#d8b060';
    const body = make(null), hips = make(body, 0, .55, 0, [[0, -.02, 0, .46, .22, .34, pants, 'cloth'], [0, -.14, .01, .5, .1, .36, pants, 'cloth']]);
    const legs = [-1, 1].map(s => {
      const thigh = make(hips, s * .17, -.08, 0, [[0, -.08, -.02, .2, .24, .28, pants, 'cloth'], [0, -.2, -.05, .17, .1, .2, fur, 'fur']]);
      const foot = make(thigh, 0, -.26, -.06, [[0, -.08, 0, .13, .2, .13, fur, 'fur'], [0, -.17, .12, .2, .11, .44, fur, 'fur'], [0, -.175, .345, .2, .09, .03, pink], [0, -.11, .12, .17, .03, .24, red, 'cloth']]);
      return { thigh, foot, s };
    });
    const chest = make(hips, 0, .08, 0, [[0, .23, 0, .42, .42, .28, c, 'cloth'], [-.08, .32, .145, .07, .26, .02, fur, 'cloth', 0, 0, .5], [.08, .32, .145, .07, .26, .02, fur, 'cloth', 0, 0, -.5], [0, .05, 0, .46, .1, .32, red, 'cloth'], [.12, .0, .17, .08, .16, .03, red, 'cloth', 0, 0, .25], [-.28, .36, 0, .2, .11, .32, shade(c, .75), 'cloth', 0, 0, .35], [.28, .36, 0, .2, .11, .32, shade(c, .75), 'cloth', 0, 0, -.35], [0, .46, 0, .34, .1, .3, red, 'cloth'],
      [-.27, .06, -.02, .09, .09, .8, '#1c1014', 'wood', -.25, -.25], [-.19, .1, .33, .11, .11, .05, GOLD, 'metal', -.25, -.25]], [[.12, .22, .148, .09, .025, .01, '#fff0a0', 'plain', 0, 0, .8], [.145, .18, .148, .025, .08, .01, '#fff0a0'], [.12, .14, .148, .09, .025, .01, '#fff0a0', 'plain', 0, 0, -.8]]);
    // a paper lantern on a pole
    make(chest, .12, .3, -.2, [[0, .28, 0, .04, .74, .04, WOOD, 'wood', -.15], [.09, .64, -.09, .22, .04, .04, WOOD, 'wood'], [.18, .59, -.09, .12, .04, .12, DARK, 'wood'], [.18, .37, -.09, .12, .04, .12, DARK, 'wood']], [[.18, .48, -.09, .18, .19, .18, '#ffb04a'], [.18, .48, -.09, .2, .07, .2, '#ffe08a']]);
    const head = make(chest, 0, .6, .03, [[0, .11, 0, .42, .34, .36, fur, 'fur'], [-.17, .03, .08, .16, .14, .2, fur, 'fur', 0, 0, .4], [.17, .03, .08, .16, .14, .2, fur, 'fur', 0, 0, -.4], [0, .04, .2, .14, .1, .08, fur, 'fur'], [0, .085, .245, .07, .055, .03, pink], [0, -.02, .186, .02, .07, .01, DARK], [-.025, -.055, .19, .04, .06, .02, WHITE, 'bone'], [.025, -.055, .19, .04, .06, .02, WHITE, 'bone'],
      [-.11, .205, .19, .16, .045, .02, DARK, 'plain', 0, 0, -.3], [.11, .205, .19, .16, .045, .02, DARK, 'plain', 0, 0, .3], [.11, .13, .2, .025, .2, .01, '#c85a6a', 'plain', 0, 0, .35], [0, -.07, -.01, .36, .1, .34, red, 'cloth']],
    [[-.11, .15, .188, .11, .05, .01, '#ff2a4a'], [.11, .15, .188, .11, .05, .01, '#ff2a4a']]);
    for (const s of [-1, 1]) head.add([[s * .25, .06, .19, .2, .012, .012, DARK, 'plain', 0, -s * .3, s * .15], [s * .25, .02, .19, .2, .012, .012, DARK, 'plain', 0, -s * .3, -s * .1]]);
    const brim = make(head, 0, .31, -.05, [[0, .005, 0, .88, .05, .76, straw, 'wood'], [0, .005, 0, .76, .046, .88, straw, 'wood'], [0, .05, 0, .66, .05, .58, shade(straw, 1.12), 'wood'], [0, .095, 0, .46, .05, .4, straw, 'wood'], [0, .135, 0, .26, .045, .24, shade(straw, .85), 'wood'], [0, -.02, .39, .5, .03, .03, shade(straw, .7), 'wood']]);
    brim.rotation.x = -.24;
    const ears = [-1, 1].map(s => {
      const low = make(head, s * .13, .38, -.06, [[0, .15, 0, .13, .32, .08, fur, 'fur'], [0, .16, .043, .065, .26, .01, pink]]);
      const high = make(low, 0, .3, 0, [[0, .12, 0, .12, .26, .075, fur, 'fur'], [0, .11, .04, .06, .2, .01, pink], [0, .26, 0, .08, .06, .065, fur, 'fur']]);
      return { low, high, s };
    });
    let at = make(chest, -.1, .46, -.16);
    const scarf = [];
    for (let k = 0; k < 4; k++) { at.add([[0, 0, -.1, .17 - k * .015, .09, .22, k % 2 ? shade(red, .8) : red, 'cloth']]); scarf.push(at); at = make(at, 0, 0, -.2); }
    const arm = s => make(chest, s * .29, .36, 0, [[s * .02, -.11, 0, .15, .26, .17, c, 'cloth'], [s * .04, -.24, -.02, .19, .14, .2, c, 'cloth'], [s * .03, -.35, .01, .1, .13, .1, fur, 'fur'], [s * .03, -.45, .03, .13, .12, .13, fur, 'fur']]);
    const left = arm(-1), right = arm(1);
    const sword = make(right, .03, -.45, .05, [[0, 0, -.06, .075, .075, .34, '#1c1014', 'cloth'], [0, 0, -.06, .082, .082, .05, red, 'cloth'], [0, 0, .12, .2, .2, .045, GOLD, 'metal', 0, 0, .785], [0, 0, .62, .04, .13, .96, '#dfe6f4', 'metal'], [0, .02, 1.16, .038, .09, .14, '#dfe6f4', 'metal'], [0, .05, 1.26, .034, .05, .08, '#dfe6f4', 'metal']]);
    sword.glow([[0, -.075, .65, .025, .025, 1.02, '#fff6b0'], [0, -.04, 1.2, .025, .025, .12, '#fff6b0']]);
    const slash = make(body, 0, .95, .15);                       // a crescent moon left by the cut
    for (let k = -7; k <= 7; k++) { const a = k * .19, thick = .17 * (1 - abs(k) / 8.5); slash.glow([[sin(a) * 1.15, -k * .025, cos(a) * 1.05, .24, thick, .09, abs(k) < 4 ? '#fff6c8' : '#ffe070', 'plain', 0, a]]); }
    return finish(R, (m, t) => {
      const g = m.gait * 2, a = m.moving, w = ease(clamp(m.wind)), up = air(m), leaping = m.leap > 0, hopping = abs(sin(g)) * a;
      body.position.y = up * 1.2 + hopping * .24;
      hips.position.y = .55 - w * .14 + sin(t * 2.2 + m.id) * .012 - swing({ wind: 0, strike: m.strike }, 0, 0, .1);
      for (const l of legs) { const bend = leaping ? (l.s > 0 ? -.9 : .8) : a * (sin(g * 2) * .55) - w * (l.s > 0 ? .9 : .35); l.thigh.rotation.set(bend, 0, -l.s * w * .12); l.foot.rotation.x = leaping ? -bend * .2 + .4 : -bend * .8; }
      chest.rotation.set(swing(m, .06 + a * .22, .3, -.1), swing(m, 0, .85, -.8), 0);
      head.rotation.set(-chest.rotation.x * .6 - (m.strike > 0 ? .25 : 0), -chest.rotation.y * .75 + sin(t * .8 + m.id) * .1 * (1 - w), sin(t * 1.3 + m.id) * .05);
      for (const e of ears) { const tw = max(0, sin(t * 3 + e.s * 2 + m.id) - .92) * 4; e.low.rotation.set(-.08 - a * .35 - w * .75 - (leaping ? .9 : 0) + sin(g * 2) * .15 * a, 0, -e.s * (.16 + w * .15)); e.high.rotation.set(-.05 - hopping * .5 - w * .5 - tw, 0, -e.s * (e.s > 0 ? .5 : .08) * (1 - w)); }
      scarf.forEach((j, k) => j.rotation.set((k ? .02 : -.45) + sin(t * 7 - k) * .15 + (1 - a) * (k ? .08 : -.2), sin(t * 4.5 - k * 1.1) * .22 - (k ? 0 : .5), 0));
      right.rotation.set(swing(m, -.65 - sin(g) * .2 * a, -.85, -1.5), swing(m, 0, -.5, .6), swing(m, .18, -.75, .55));
      sword.rotation.set(swing(m, -.45, .55, .15), swing(m, .1, -1.35, .9), 0);
      left.rotation.set(swing(m, .1 + sin(g) * .4 * a, -.7, .5), 0, swing(m, -.18, .35, -.9));
      slash.visible = m.strike > .25; if (slash.visible) { slash.rotation.y = mix(.9, -.6, clamp((1 - m.strike) * 2.4)); slash.scale.setScalar(.65 + (1 - m.strike) * .5); }
    });
  }

  /* ---------- pinball: the Tilt, a steel ball with flippers and a temper ---------- */
  function tilt(c) {
    const [R, make] = start(), steel = '#e4ecff', steelDark = '#7a84a8', pink = '#ff3ad8', cyan = '#3affea', yellow = '#ffe83a', dark = '#14103a';
    const body = make(null), ballAt = make(body, 0, 1, 0);
    // a proper round chrome ball, built in slices: dark underneath, mirror-bright on top
    const RAD = .58, N = 11, slabs = [], shine = [];
    for (let k = 0; k < N; k++) {
      const y = -RAD + (k + .5) * RAD * 2 / N, r = Math.sqrt(RAD * RAD - y * y * .93), h = RAD * 2 / N + .004, band = k === 4 || k === 6;
      const col = k === 5 ? c : band ? WHITE : k < 2 ? shade(steelDark, .75) : k < 4 ? steelDark : k > 8 ? WHITE : steel, grow = k === 5 ? 1.04 : 1;
      slabs.push([0, y, 0, r * 2 * grow, h, r * 1.02 * grow, col, 'plain'], [0, y, 0, r * 1.02 * grow, h * .97, r * 2 * grow, col, 'plain'], [0, y, 0, r * 1.62 * grow, h * .94, r * 1.62 * grow, col, 'plain']);
    }
    shine.push([-.24, .44, .27, .16, .05, .1, WHITE, 'plain', -.6, -.6], [-.4, .27, .34, .07, .07, .07, WHITE]);
    ballAt.add(slabs).glow(shine);
    // the face: a glowing score screen with a furious grin
    const face = make(ballAt, 0, -.02, .5, [[0, 0, .04, .74, .46, .08, dark, 'metal'], [0, .26, .05, .8, .07, .1, c, 'metal'], [0, -.26, .05, .8, .07, .1, c, 'metal'], [-.4, 0, .05, .07, .46, .1, c, 'metal'], [.4, 0, .05, .07, .46, .1, c, 'metal']],
      [[-.17, .08, .086, .22, .13, .01, yellow, 'plain', 0, 0, -.4], [.17, .08, .086, .22, .13, .01, yellow, 'plain', 0, 0, .4], [-.15, .065, .094, .07, .07, .005, '#ff2a4a'], [.15, .065, .094, .07, .07, .005, '#ff2a4a'], [-.22, -.12, .086, .12, .055, .01, cyan, 'plain', 0, 0, .7], [-.11, -.12, .086, .12, .055, .01, cyan, 'plain', 0, 0, -.7], [0, -.12, .086, .12, .055, .01, cyan, 'plain', 0, 0, .7], [.11, -.12, .086, .12, .055, .01, cyan, 'plain', 0, 0, -.7], [.22, -.12, .086, .12, .055, .01, cyan, 'plain', 0, 0, .7]]);
    const lights = make(body, 0, .62, 0);
    loop(12, (a, k) => lights.glow([[sin(a) * .74, 0, cos(a) * .74, .1, .1, .1, [pink, yellow, cyan, WHITE][k % 4], 'plain', 0, a], [sin(a + .2) * .73, -.02, cos(a + .2) * .73, .13, .04, .05, shade([pink, yellow, cyan, WHITE][k % 4], .55), 'plain', 0, a + .2]]));
    // a pop bumper worn as a crown
    const cap = make(body, 0, 1.62, 0, [[0, -.02, 0, .12, .12, .12, IRON, 'metal'], [0, .04, 0, .26, .04, .26, IRON, 'metal'], [0, .11, 0, .6, .11, .6, pink, 'metal'], [0, .11, 0, .6, .105, .6, pink, 'metal', 0, .785], [0, .2, 0, .46, .09, .46, WHITE], [0, .28, 0, .26, .09, .26, c, 'metal']], [[0, .37, 0, .14, .11, .14, yellow]]);
    loop(6, a => cap.glow([[sin(a) * .33, .11, cos(a) * .33, .09, .06, .03, yellow, 'plain', 0, a]]));
    // flipper arms
    const arms = [-1, 1].map(s => ({ s, j: make(body, s * .6, .92, .06, [[s * .02, 0, 0, .15, .24, .24, dark, 'metal'], [s * .18, -.02, 0, .28, .26, .2, WHITE, 'metal'], [s * .4, -.05, 0, .22, .2, .17, WHITE, 'metal'], [s * .57, -.075, 0, .14, .14, .14, pink, 'metal'], [s * .33, -.18, 0, .52, .06, .2, pink, 'cloth', 0, 0, -s * .16], [s * .3, .115, 0, .4, .04, .12, c, 'metal', 0, 0, -s * .15]]) }));
    const feet = [-1, 1].map(s => make(body, s * .28, .42, 0, [[0, -.02, 0, .2, .04, .2, IRON, 'metal', 0, 0, .12], [0, -.1, 0, .17, .045, .17, WHITE, 'metal', 0, 0, -.12], [0, -.18, 0, .2, .04, .2, IRON, 'metal', 0, 0, .12], [0, -.27, 0, .09, .12, .09, steel, 'metal'], [s * .03, -.35, .08, .3, .14, .42, pink, 'metal'], [s * .06, -.36, .34, .21, .12, .16, pink, 'metal'], [s * .07, -.365, .45, .13, .1, .08, WHITE], [s * .03, -.405, .1, .32, .03, .44, WHITE, 'cloth']]));
    const plunger = make(body, 0, .9, -.6, [[0, 0, -.62, .3, .3, .14, '#ff2a3a', 'metal'], [0, 0, -.52, .2, .2, .1, steel, 'metal']]);
    for (let k = 0; k < 5; k++) plunger.add([[0, 0, -.06 - k * .09, .26, .26, .045, k % 2 ? IRON : steel, 'metal', 0, 0, k * .5]]);
    return finish(R, (m, t) => {
      const g = m.gait * 2, a = m.moving, w = ease(clamp(m.wind)), rush = m.charging > 0, flip = m.strike > 0 ? sin(clamp((1 - m.strike) * 1.3) * PI) : 0;
      body.rotation.z = sin(g) * .18 * a + sin(t * 1.9 + m.id) * .045;     // always a little tilted
      body.position.set(w ? sin(t * 55) * .05 * w : 0, abs(cos(g)) * .12 * a - w * .15, -w * .14);
      ballAt.rotation.set(rush ? t * 17 : -w * .35, rush ? 0 : sin(t * .9 + m.id) * .3 * (1 - w), 0); ballAt.position.y = rush ? .64 : 1 + sin(t * 3 + m.id) * .035;
      ballAt.scale.set(1 + w * .1, 1 - w * .1, 1); face.scale.set(1, sin(t * 1.7 + m.id * 2) > .97 ? .7 : 1, 1);
      lights.rotation.y = t * (1.6 + w * 14 + (rush ? 18 : 0)); lights.position.y = rush ? .5 : .62 + sin(t * 2.4) * .04; lights.scale.setScalar(1 + w * .14 + sin(t * 24) * .04 * w);
      cap.position.y = 1.62 + abs(sin(t * 4 + m.id)) * .08 + w * .1 + flip * .3 - (rush ? .22 : 0); cap.rotation.set(rush ? -.5 : sin(g - .7) * .2 * a, t * 1.3, sin(t * 3.1 + m.id) * .09); cap.visible = !rush;
      arms.forEach(q => { q.j.rotation.z = q.s * (rush ? -.9 : swing(m, -.1 + sin(g + q.s) * .42 * a + max(0, sin(t * 2.5 + q.s)) * .2, -1, 1)); q.j.rotation.y = q.s * (rush ? 1.3 : 0); q.j.position.y = rush ? .6 : .92; });
      feet.forEach((f, k) => { f.rotation.set(sin(g + k * PI) * .65 * a + (rush ? 1.2 : 0), 0, (k ? 1 : -1) * w * .28); f.position.y = .42 + max(0, cos(g + k * PI)) * .15 * a; f.scale.y = 1 - w * .28 + flip * .2; });
      plunger.visible = m.wind > 0; plunger.scale.z = 1.3 - w * .7; plunger.position.z = -.58;
    });
  }

  /* ---------- mammoth: the Frost Tusker ---------- */
  function tusker(c) {
    const [R, make] = start(), coat = tint(c, '#ff8a40', .2), dark = shade(c, .55), pale = tint(c, '#ffd0a0', .42), ivory = '#fff6dc', ice = '#bfe8ff', red = '#d8283a', hoof = '#f4e0c0';
    const body = make(null, 0, .98, 0);
    // a high shoulder hump sloping down to a small rump
    body.add([...lump(0, .12, .06, .84, .72, .6, coat, 'fur'), ...lump(0, -.02, -.34, .72, .6, .46, coat, 'fur'), ...lump(0, .44, .1, .56, .34, .4, pale, 'fur'), [0, -.27, -.14, .66, .12, .7, dark, 'fur'],
      [0, .3, -.34, .6, .06, .36, red, 'cloth'], [-.37, .14, -.34, .04, .32, .36, red, 'cloth'], [.37, .14, -.34, .04, .32, .36, red, 'cloth'], [-.395, -.02, -.34, .03, .06, .38, GOLD, 'metal'], [.395, -.02, -.34, .03, .06, .38, GOLD, 'metal'], [0, .34, -.34, .2, .03, .2, GOLD, 'rune']]);
    for (let k = 0; k < 6; k++) body.add([[-.39, -.24 - (k % 2) * .06, .26 - k * .15, .08, .24, .13, k % 2 ? dark : coat, 'fur'], [.39, -.24 - ((k + 1) % 2) * .06, .26 - k * .15, .08, .24, .13, k % 2 ? coat : dark, 'fur']]);
    // ice grown on its back
    for (const [x, y, z, h, rx, rz] of [[0, .68, -.18, .5, -.45, 0], [-.22, .48, -.36, .36, -.55, .45], [.24, .48, -.3, .32, -.45, -.5], [.06, .38, -.56, .28, -.85, -.2]]) body.add([[x, y, z, .15, h, .15, ice, 'snow', rx, .6, rz], [x - rz * h * .45, y + h * .42, z + rx * h * .45, .08, h * .45, .08, WHITE, 'snow', rx, .6, rz]]);
    const tail = make(body, 0, .06, -.6, [[0, -.14, -.05, .09, .32, .09, dark, 'fur', .35], [0, -.33, -.12, .16, .15, .16, '#3a2418', 'fur']]);
    const head = make(body, 0, .3, .5, [...lump(0, .08, .1, .62, .6, .46, coat, 'fur'), ...lump(0, .42, .08, .38, .28, .3, pale, 'fur'), [-.09, .59, .12, .09, .16, .09, pale, 'fur', 0, 0, .45], [.07, .6, .1, .09, .18, .09, pale, 'fur', 0, 0, -.35], [0, -.1, .3, .3, .24, .12, dark, 'fur'], [-.19, .27, .34, .21, .08, .06, dark, 'fur', 0, 0, -.3], [.19, .27, .34, .21, .08, .06, dark, 'fur', 0, 0, .3], [-.18, .16, .335, .18, .16, .02, WHITE], [.18, .16, .335, .18, .16, .02, WHITE]],
    [[-.16, .15, .35, .1, .12, .005, '#1a5ac8'], [.16, .15, .35, .1, .12, .005, '#1a5ac8'], [-.18, .18, .356, .034, .038, .003, WHITE], [.14, .18, .356, .034, .038, .003, WHITE]]);
    // ears like sails, held out sideways
    const ears = [-1, 1].map(s => make(head, s * .3, .24, 0, [[s * .2, -.04, 0, .42, .5, .08, coat, 'fur', 0, -s * .12], [s * .21, -.05, .046, .29, .36, .02, '#f09a9a', 'plain', 0, -s * .12], [s * .26, -.31, 0, .24, .14, .08, dark, 'fur'], [s * .26, .22, 0, .2, .08, .085, pale, 'fur']]));
    for (const s of [-1, 1]) head.add([[s * .25, -.15, .36, .15, .15, .2, ivory, 'bone', .5, s * .5], [s * .4, -.29, .5, .14, .14, .24, ivory, 'bone', .25, s * .7], [s * .56, -.33, .68, .13, .13, .25, ivory, 'bone', -.15, s * .55], [s * .66, -.24, .87, .11, .11, .24, ivory, 'bone', -.6, s * .2], [s * .66, -.07, .96, .095, .22, .11, WHITE, 'bone', .1], [s * .61, .1, .94, .065, .17, .08, WHITE, 'bone', -.3, 0, -s * .35], [s * .29, -.19, .42, .19, .19, .07, GOLD, 'metal', .5, s * .5]]);
    let at = make(head, 0, -.04, .42);
    const trunk = [];
    for (let k = 0; k < 5; k++) { const q = .23 - k * .023; at.add([[0, -.09, 0, q, .2, q, k % 2 ? coat : pale, 'fur'], [0, -.175, 0, q * 1.06, .028, q * 1.06, dark]]); trunk.push(at); at = make(at, 0, -.175, 0); }
    at.add([[0, -.03, .02, .15, .08, .17, '#f09a9a']]);
    const legs = [[-.3, .2], [.3, .2], [-.27, -.44], [.27, -.44]].map(([x, z]) => {
      const hip = make(body, x, -.2, z, [[0, -.2, 0, .26, .46, .28, coat, 'fur']]);
      const knee = make(hip, 0, -.4, 0, [[0, -.14, 0, .23, .3, .25, dark, 'fur'], [0, -.32, .02, .31, .12, .34, '#3a2418', 'fur'], [-.09, -.33, .19, .08, .09, .03, hoof, 'bone'], [.01, -.33, .19, .08, .09, .03, hoof, 'bone'], [.11, -.33, .19, .07, .09, .03, hoof, 'bone']]);
      return { hip, knee };
    });
    return finish(R, (m, t) => {
      const w = ease(clamp(m.wind)), rush = m.charging > 0, run = rush ? 1 : m.moving, g = m.gait * (rush ? 2.8 : 1.9);
      legs.forEach((l, k) => { const p = g + (k === 1 || k === 2 ? PI : 0), paw = k === 1 && m.wind > 0 ? w * (-.7 + sin(t * 16) * .45) : 0; l.hip.rotation.x = sin(p) * .6 * run + paw; l.knee.rotation.x = clamp(-cos(p)) * .9 * run - paw * 1.2; });
      body.position.set(0, .98 + abs(sin(g)) * .1 * run + sin(t * 1.8 + m.id) * .02, 0);
      body.rotation.set(w * .12 + (rush ? sin(g) * .1 : 0) + swing({ wind: 0, strike: m.strike }, 0, 0, -.16), 0, sin(g) * .08 * run);
      const toot = !rush && run < .3 && m.wind <= 0 && m.strike <= 0 ? ease(clamp(sin(t * .8 + m.id) * 3 - 1.8)) : 0;      // a little trumpet now and then
      head.rotation.set(rush ? .34 : swing(m, sin(t * 1.4 + m.id) * .07 + sin(g * 2) * .08 * run - toot * .18, .2, -.55), sin(t * .7 + m.id) * .2 * (1 - run) * (1 - w), 0);
      ears.forEach((e, k) => e.rotation.y = (k ? 1 : -1) * (sin(t * 2.6 + m.id) * .3 + sin(g * 2 - 1) * .35 * run + w * .6 - toot * .4));
      trunk.forEach((j, k) => { j.rotation.x = rush ? (k ? -.34 : -.5) : swing(m, mix((k < 2 ? -.08 : -.24) + sin(t * 1.9 - k * .7 + m.id) * .17 + sin(g - k * .6) * .12 * run, k ? -.55 : -.7, toot), k ? -.16 : -1.6, k ? -.12 : -1.3); j.rotation.z = sin(t * 1.3 - k + m.id) * .12 * (1 - w); });
      tail.rotation.z = sin(t * 3 + m.id) * .5; tail.rotation.x = run * .5;
    });
  }

  /* ---------- stairs: the One Who Stayed, a door that walks ---------- */
  function doorman(c) {
    const [R, make] = start(), gold = '#ffd27a', pale = '#e8d8ff', deep = '#14062a', pink = '#ffb0e0', blue = '#8ac8ff';
    const all = make(null); all.g.scale.setScalar(.9);
    const legs = [-1, 1].map(s => {
      const hip = make(all, s * .23, .7, 0, [[0, -.07, 0, .17, .13, .2, pale, 'brick'], [0, -.19, .07, .17, .13, .2, shade(pale, .75), 'brick']]);
      const knee = make(hip, 0, -.27, .1, [[0, -.05, -.03, .15, .12, .18, pale, 'brick'], [0, -.17, -.09, .15, .12, .18, shade(pale, .75), 'brick'], [0, -.29, -.06, .15, .12, .18, pale, 'brick'], [0, -.385, .03, .26, .09, .38, gold, 'wood']]);
      return { hip, knee };
    });
    const door = make(all, 0, .72, 0, [[-.38, .49, 0, .14, .98, .2, gold, 'wood'], [.38, .49, 0, .14, .98, .2, gold, 'wood'], [0, 1.01, 0, .98, .13, .24, gold, 'wood'], [0, 1.11, 0, .62, .09, .2, gold, 'wood'], [0, 1.18, 0, .28, .07, .16, gold, 'wood'], [0, 0, 0, .98, .11, .26, gold, 'wood'], [0, -.09, 0, .7, .08, .2, shade(gold, .7), 'brick'], [0, .49, -.08, .66, .94, .03, deep]], [[0, 1.02, .125, .1, .08, .01, pink, 'plain', 0, 0, .785]]);
    const vortex = [[.54, pink, .045], [.36, blue, .04], [.2, '#c8a0ff', .035]].map(([s, col, q], i) => make(door, 0, .49, -.055 + i * .006, null, [[0, s / 2, 0, s, q, .008, col], [0, -s / 2, 0, s, q, .008, col], [-s / 2, 0, 0, q, s, .008, col], [s / 2, 0, 0, q, s, .008, col]]));
    const eyeInside = make(door, 0, .49, -.02, null, [[0, 0, 0, .11, .11, .01, WHITE, 'plain', 0, 0, .785], [0, 0, .006, .035, .24, .004, WHITE], [0, 0, .006, .24, .035, .004, WHITE]]);
    const panel = make(door, -.31, .49, .08, [[.31, 0, 0, .62, .9, .075, c, 'wood'], [.31, -.2, .042, .42, .3, .02, shade(c, .72), 'wood'], [.31, -.2, .055, .3, .2, .012, c, 'wood'], [.31, .2, .042, .42, .34, .02, shade(c, .72), 'wood'], [.02, .28, .048, .05, .12, .03, IRON, 'metal'], [.02, -.28, .048, .05, .12, .03, IRON, 'metal']],
      [[.31, .2, .055, .28, .22, .008, gold], [.31, .2, .062, .025, .24, .004, shade(c, .6)], [.31, .2, .062, .3, .025, .004, shade(c, .6)], [.52, -.02, .075, .085, .085, .07, gold]]);
    const head = make(all, 0, 2.02, .03, [[0, 0, 0, .44, .4, .38, pale, 'brick'], [0, .23, 0, .52, .08, .46, c, 'roof'], [0, .31, 0, .34, .09, .3, c, 'roof'], [0, .39, 0, .16, .08, .14, c, 'roof'], [0, .02, .195, .32, .26, .02, '#fff8f0']], [[0, .0, .212, .16, .18, .01, '#c86ae8'], [0, 0, .22, .075, .1, .005, deep], [.035, .045, .226, .035, .035, .003, WHITE]]);
    const lid = make(head, 0, .15, .23, [[0, -.02, 0, .34, .06, .04, shade(pale, .8), 'brick'], [-.13, .0, .0, .03, .09, .03, deep, 'plain', 0, 0, .5], [.13, .0, 0, .03, .09, .03, deep, 'plain', 0, 0, -.5]]);
    const arms = [-1, 1].map(s => {
      const a = make(all, s * .56, 1.6, 0, [[s * .02, 0, 0, .2, .17, .2, pale, 'brick']]);
      const b = make(a, s * .08, -.24, 0, [[0, 0, 0, .17, .14, .17, shade(pale, .8), 'brick']]);
      const d = make(b, s * .05, -.22, .02, [[0, 0, 0, .14, .12, .14, pale, 'brick']]);
      const hand = make(d, s * .02, -.22, .03, [[0, .1, 0, .2, .04, .2, gold, 'metal'], [0, -.1, 0, .2, .04, .2, gold, 'metal']], [[0, 0, 0, .13, .16, .13, s > 0 ? pink : blue], [0, 0, 0, .07, .09, .15, WHITE]]);
      return { a, b, d, hand, s };
    });
    const memories = [0, 1, 2, 3].map(k => make(all, 0, 0, 0, [[0, 0, 0, .17, .2, .025, gold, 'wood']], [[0, 0, .016, .12, .14, .005, k % 2 ? pink : blue], [0, -.02, .02, .05, .07, .003, deep], [0, .035, .02, .045, .045, .003, deep]]));
    return finish(R, (m, t) => {
      const g = m.gait * 2, a = m.moving, w = ease(clamp(m.wind)), slam = m.strike > 0;
      all.rotation.set(-swing({ wind: 0, strike: m.strike }, 0, 0, .2), 0, sin(g) * .06 * a);      // stay upright so the face shows
      legs.forEach((l, k) => { const p = g + k * PI; l.hip.rotation.x = sin(p) * .5 * a - w * .25; l.knee.rotation.x = clamp(-cos(p)) * .8 * a + w * .45; });
      door.position.y = .72 + abs(cos(g)) * .06 * a - w * .08 + sin(t * 1.7 + m.id) * .015; door.rotation.set(swing(m, .02 + a * .08, -.16, .06), sin(g) * .12 * a, sin(t * 1.1 + m.id) * .025);
      panel.rotation.y = slam ? swing(m, -.18, -2.1, .05) : -.18 - max(0, sin(t * 1.3 + m.id)) * .14 - w * 1.95;
      vortex.forEach((v, i) => { v.rotation.z = t * (i % 2 ? -1 : 1) * (1.2 + i * .5 + w * 6); v.scale.setScalar(1 + sin(t * 3 + i) * .08); });
      eyeInside.scale.setScalar(.7 + w * 1.4 + sin(t * 9) * .15);
      head.position.set(sin(t * 1.3 + m.id) * .06, 2.02 + sin(t * 2.1 + m.id) * .06 + w * .14, .03 + swing(m, 0, -.12, .4));
      head.rotation.set(swing(m, 0, -.2, -.05), sin(t * .8 + m.id) * .4 * (1 - w) + w * TAU, sin(t * 1.5) * .12);
      lid.scale.y = sin(t * 1.9 + m.id) > .94 ? 4.2 : 1; lid.position.y = sin(t * 1.9 + m.id) > .94 ? .08 : .15;
      for (const q of arms) {
        q.a.position.set(q.s * (.58 + w * .1), 1.62 + sin(t * 2.3 + q.s) * .07 + swing(m, 0, .3, -.1), swing(m, 0, -.1, .35));
        q.a.rotation.set(swing(m, sin(g + q.s) * .35 * a, -.5, -1.1), 0, q.s * swing(m, sin(t * 1.7) * .08, .9, .15));
        q.b.rotation.set(sin(t * 2.3 - 1) * .15 - w * .4, 0, q.s * w * .5); q.d.rotation.set(sin(t * 2.3 - 2) * .2 - w * .4, 0, q.s * w * .4); q.hand.scale.setScalar(1 + w * .7);
      }
      memories.forEach((k, i) => { const an = t * (.8 + w * 5) + i * 1.571, r = .85 - w * .25; k.position.set(sin(an) * r, .95 + sin(t * 1.6 + i * 2) * .4, cos(an) * r * .7); k.rotation.set(0, an * .5, sin(t * 2 + i) * .3); });
    });
  }

  /* ---------- seed: the Blight, a thorned rot-worm that tunnels ---------- */
  function blight(c) {
    // hot sick magenta and acid yellow: the one thing in the garden that looks wrong
    const [R, make] = start(), skin = tint(c, '#ff3ab0', .42), dark = shade(c, .5), belly = '#f4ff6a', thorn = '#fff6cc', rot = '#d8ff2a', leaf = '#b8a828', soil = '#3a1c1c';
    const mound = make(null);
    loop(10, (a, k) => mound.add([[sin(a) * .54, .07, cos(a) * .54, .24, .15 + (k % 2) * .09, .2, k % 2 ? '#c89a5a' : soil, 'stone', k * .4, a, k * .2]]));
    mound.add([[0, .015, 0, 1.06, .03, 1.06, soil, 'crack']]);
    loop(5, (a, k) => mound.add([[sin(a + .3) * .78, .08, cos(a + .3) * .78, .1, .1, .46, '#6a3a5a', 'bark', .2, a + .3], [sin(a + .55) * 1, .16, cos(a + .55) * 1, .07, .26, .07, '#6a3a5a', 'bark', .4, a, .4], [sin(a + .55) * 1.04, .31, cos(a + .55) * 1.04, .15, .07, .12, k % 2 ? skin : leaf, 'leaf', 0, a]]));
    const dig = make(null);
    let at = make(dig, 0, .04, -.12);
    const segs = [];
    for (let k = 0; k < 5; k++) {
      const q = .52 - k * .028, col = k % 2 ? skin : tint(c, '#ff5ac8', .18);
      at.add([[0, .14, 0, q, .24, q * .72, col, 'scale'], [0, .14, 0, q * .72, .24, q, col, 'scale'], [0, .14, 0, q * .9, .25, q * .9, col, 'scale'], [0, .012, 0, q * .86, .05, q * .86, dark, 'scale'], [0, .14, q / 2 + .012, q * .58, .21, .05, belly, 'bone'], [0, .14, -q / 2 - .08, .1, .1, .22, thorn, 'bone', .55], [0, .24, -q / 2 - .2, .05, .05, .11, '#ff2a6a', 'bone', .55],
        [-q / 2 - .09, .19, -.04, .22, .085, .085, thorn, 'bone', 0, 0, -.45], [q / 2 + .09, .19, -.04, .22, .085, .085, thorn, 'bone', 0, 0, .45]]);
      at.glow([[(k % 2 ? 1 : -1) * q * .38, .13, q * .37, .14, .14, .14, rot], [(k % 2 ? -1 : 1) * (q / 2 + .01), .1, .06, .05, .11, .11, rot]]);
      if (k === 1 || k === 3) { const s = k === 1 ? -1 : 1; at.add([[s * (q / 2 + .16), .24, .02, .3, .05, .05, dark, 'bark', 0, 0, s * .5], [s * (q / 2 + .34), .35, .02, .26, .04, .19, leaf, 'leaf', 0, .3 * s, s * .6]]); }
      segs.push(at); at = make(at, 0, .25, 0);
    }
    const head = make(at, 0, .02, 0, [...lump(0, .2, -.04, .6, .5, .46, skin, 'scale'), [0, .46, -.06, .38, .1, .32, dark, 'scale'], [0, .2, .2, .5, .44, .05, '#6a0a34', 'scale'], [0, .2, .228, .36, .32, .02, '#240410'], [-.22, .52, -.06, .1, .28, .1, thorn, 'bone', -.2, 0, .55], [.22, .52, -.06, .1, .28, .1, thorn, 'bone', -.2, 0, -.55], [0, .57, -.14, .09, .32, .09, thorn, 'bone', -.5]],
      [[0, .2, .244, .16, .15, .01, '#ff3a7a'], [0, .2, .25, .07, .065, .005, '#ffe0b0'], [-.19, .47, .205, .12, .12, .02, rot], [-.01, .52, .205, .08, .08, .02, '#ffe86a'], [.17, .46, .205, .15, .15, .02, rot], [.17, .46, .22, .05, .09, .005, '#240410'], [-.19, .47, .22, .04, .07, .005, '#240410']]);
    loop(10, (a, k) => head.add([[sin(a) * .2, .2 + cos(a) * .18, .265, .065, .13 + (k % 2) * .04, .065, WHITE, 'bone', 0, 0, -a + PI]]));
    // four thorny petals that open round the mouth
    const petals = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, y]) => {
      const j = make(head, x * .29, .2 + y * .25, .17, [[x * .08, y * .08, .1, x ? .16 : .34, y ? .16 : .32, .22, dark, 'leaf'], [x * .07, y * .07, .25, x ? .12 : .24, y ? .12 : .22, .14, skin, 'leaf'], [x * .05, y * .05, .37, .1, .1, .12, thorn, 'bone'], [x * .0, y * .0, .13, x ? .05 : .26, y ? .05 : .24, .22, '#ff7a9a', 'scale']]);
      return { j, x, y };
    });
    return finish(R, (m, t) => {
      const g = m.gait * 2.4, a = m.moving, w = ease(clamp(m.wind)), y = dug(m, 2), erupt = m.strike > 0 ? sin(clamp((1 - m.strike) * 1.1) * PI) : 0;
      dig.position.y = Math.min(y, .3); dig.rotation.y = m.strike > 0 ? (1 - m.strike) * .6 - .6 : ease(clamp((m.wind - .3) / .65)) * TAU * 1.5;
      // its mound of churned earth travels with it
      mound.rotation.y = a * Math.sin(g * 2) * .25; mound.scale.setScalar(1 + (m.wind > 0 ? sin(t * 45) * .05 * w + w * .12 : 0) + erupt * .3);
      const bend = [-.42, -.16, .12, .4, .5];
      segs.forEach((s, k) => {
        s.rotation.x = mix(bend[k], bend[k] * (m.strike > 0 ? .25 : .12), max(w, erupt)) + sin(t * 2 - k * .7 + m.id) * .09 + sin(g - k * 1.3) * .32 * a;
        s.rotation.z = sin(t * 1.6 - k * .8 + m.id) * .14 * (1 - w) + sin(g * .5 - k) * .14 * a;
        s.scale.set(1 + sin(t * 3.2 - k + m.id) * .055 + erupt * .08, 1 + erupt * .02, 1 + sin(t * 3.2 - k + m.id) * .055 + erupt * .08);
      });
      head.rotation.set(mix(.2 + sin(t * 1.7 + m.id) * .14, -.35, w) - erupt * .65, sin(t * .9 + m.id) * .34 * (1 - w), 0);
      const open = m.strike > 0 ? swing(m, .16, 1, 1.2) : w * 1.1 + .16 + max(0, sin(t * 2.8 + m.id)) * .3;
      for (const p of petals) p.j.rotation.set(-p.y * open, p.x * open, 0);
    });
  }

  /* ---------- volcano: the Ember King, a crowned lava toad ---------- */
  function emberToad(c) {
    const [R, make] = start(), skin = tint(c, '#ff7a14', .42), rock = '#24121a', lava = '#ff6a1f', hot = '#ffd23d', cream = '#ffe49a';
    const hop = make(null), body = make(hop, 0, .52, 0, [...lump(0, .02, -.08, 1.02, .6, .82, skin, 'scale'), ...lump(0, .2, -.22, .68, .34, .54, skin, 'scale'), [0, -.22, .02, .9, .16, .76, cream, 'scale']]);
    // black crust on his back, cracked with fire
    body.add([[-.2, .36, -.24, .3, .12, .3, rock, 'crack', .1, .4], [.26, .34, -.3, .26, .12, .24, rock, 'crack', 0, -.5], [.02, .37, -.44, .24, .12, .2, rock, 'crack', -.35], [-.48, .1, -.18, .1, .24, .26, rock, 'crack', 0, 0, .25], [.48, .1, -.18, .1, .24, .26, rock, 'crack', 0, 0, -.25]]);
    body.glow([[-.04, .385, -.24, .2, .02, .05, hot, 'plain', 0, .7], [.12, .39, -.14, .16, .02, .045, lava, 'plain', 0, -.8], [-.16, .375, -.42, .18, .02, .045, lava, 'plain', 0, -.3], [0, .06, -.5, .07, .34, .02, lava, 'plain', 0, 0, .4], [.22, .02, -.5, .3, .06, .02, hot, 'plain', 0, 0, .3]]);
    const mouth = make(body, 0, .08, .34, [[0, .08, 0, 1.06, .18, .34, skin, 'scale'], [0, .18, -.02, .72, .08, .26, skin, 'scale'], [-.09, .13, .175, .08, .06, .02, rock], [.09, .13, .175, .08, .06, .02, rock], [0, -.005, .04, 1.08, .045, .32, rock]], [[0, -.035, .02, .96, .02, .3, hot]]);
    for (let k = -4; k <= 4; k += 2) mouth.add([[k * .115, -.05, .18, .08, .11 + (abs(k) === 2) * .04, .05, WHITE, 'bone']]);
    const jaw = make(body, 0, .0, .2, [[0, -.09, .15, 1.0, .14, .38, cream, 'scale'], [0, -.03, .15, 1.02, .04, .4, skin]], [[0, -.002, .16, .88, .02, .32, '#ff2a1a']]);
    const throat = make(body, 0, -.16, .4, null, [[0, -.02, .0, .68, .24, .16, lava], [0, -.035, .07, .5, .19, .08, '#ffa82a'], [0, -.055, .11, .28, .12, .04, '#fff09a']]);
    throat.add([[0, .07, .12, .56, .022, .02, rock, 'crack']]);
    // big bulging eyes on top: unmistakably a toad
    const eyes = [-1, 1].map(s => {
      const e = make(body, s * .34, .36, .28, [...lump(0, .08, 0, .38, .36, .34, skin, 'scale'), [0, .29, .03, .34, .08, .26, rock, 'crack', 0, 0, s * .3]], [[0, .09, .175, .27, .24, .02, '#fff6b0'], [0, .085, .19, .09, .18, .01, rock], [-s * .06, .14, .198, .06, .06, .005, WHITE]]);
      return e;
    });
    const crown = make(body, 0, .44, -.02, [[0, .03, 0, .36, .12, .3, GOLD, 'metal'], [0, .03, .16, .09, .09, .02, '#c82a3a', 'metal', 0, 0, .785], [-.15, .18, .12, .08, .22, .08, '#ffe07a', 'metal', 0, 0, .25], [0, .23, .13, .09, .3, .08, '#ffe07a', 'metal'], [.15, .18, .12, .08, .22, .08, '#ffe07a', 'metal', 0, 0, -.25], [-.15, .16, -.12, .08, .2, .08, GOLD, 'metal', 0, 0, .2], [.15, .16, -.12, .08, .2, .08, GOLD, 'metal', 0, 0, -.2]], [[0, .03, .18, .045, .045, .01, '#ffb0c0'], [-.11, .03, .155, .05, .05, .01, '#5ad8ff'], [.11, .03, .155, .05, .05, .01, '#5ad8ff']]);
    const flames = [[.34, [[-.19, .12], [.19, .12], [0, .13, .09]]], [.3, [[-.17, -.12], [.17, -.12]]]].map(([y, spots]) => make(crown, 0, y, 0, null, spots.flatMap(([x, z, up = 0]) => [[x, .04 + up, z, .09, .11, .09, lava, 'plain', 0, .785], [x, .12 + up, z, .05, .09, .05, hot, 'plain', 0, .785]])));
    let at = make(body, 0, .02, .34);
    const tongue = [];
    for (let k = 0; k < 4; k++) { at.glow([[0, 0, .1, .2 - k * .02, .07, .22, k % 2 ? '#ff2a6a' : '#ff5a8a']]); tongue.push(at); at = make(at, 0, 0, .2); }
    at.glow([[0, 0, .08, .24, .15, .18, hot]]);
    const haunches = [-1, 1].map(s => {
      const thigh = make(body, s * .5, -.08, -.24, [[s * .13, .03, .08, .3, .4, .52, skin, 'scale', -.25], [s * .285, .08, .1, .02, .1, .3, rock, 'crack', -.25]]);
      const foot = make(thigh, s * .2, -.18, .02, [[s * .02, -.09, -.08, .2, .2, .28, skin, 'scale', .5], [s * .06, -.23, .16, .36, .1, .48, skin, 'scale'], [-s * .06, -.245, .45, .11, .08, .15, hot], [s * .07, -.245, .46, .11, .08, .15, hot], [s * .2, -.245, .42, .11, .08, .13, hot]]);
      return { thigh, foot, s };
    });
    const fronts = [-1, 1].map(s => ({ s, j: make(body, s * .45, -.14, .3, [[s * .04, -.12, .02, .22, .34, .22, skin, 'scale'], [s * .08, -.33, .12, .34, .1, .3, skin, 'scale'], [s * .08 - .11, -.345, .3, .09, .08, .12, hot], [s * .08, -.345, .31, .09, .08, .12, hot], [s * .08 + .11, -.345, .3, .09, .08, .12, hot]]) }));
    return finish(R, (m, t) => {
      const g = m.gait * 1.7, a = m.moving, w = ease(clamp(m.wind)), up = air(m), leaping = m.leap > 0, h = abs(sin(g)) * a;
      hop.position.y = up * 1.35 + h * .34; hop.rotation.x = leaping ? mix(-.4, .35, clamp(1 - m.leap / .45)) : -sin(g * 2) * .16 * a;
      body.position.y = .52 - w * .09 + sin(t * 2 + m.id) * .018; body.rotation.x = swing(m, 0, -.18, .14); body.scale.set(1 + w * .08 + (a - h) * .06, 1 + sin(t * 2 + m.id) * .03 - w * .1 - (a - h) * .08 + h * .06, 1);
      const puff = max(0, sin(t * 1.7 + m.id)) ** 3;
      throat.scale.set(1 + puff * .2 + w * .55, 1 + puff * .55 + w * 1.05, 1 + puff * 1.3 + w * 2.1); throat.position.y = -.16 - w * .03;
      const gape = leaping ? .25 : m.strike > 0 ? swing(m, 0, .1, .75) : w * .14;
      jaw.rotation.x = gape; mouth.rotation.x = -gape * .45;
      const flick = !m.strike && !m.wind && a < .3 ? clamp(sin(t * 1.1 + m.id * 2) * 6 - 5) : 0;       // tastes the air
      const lash = m.strike > 0 && !leaping ? sin(clamp((1 - m.strike) * 1.25) * PI) : 0;
      tongue[0].visible = lash > .05 || gape > .3 || flick > 0; tongue.forEach((j, k) => { j.scale.z = k ? 1 : .4 + lash * 1.5 + flick * .5; j.rotation.x = sin(t * 22 - k) * .1 * (lash + flick) + (k ? .02 : .12); });
      eyes.forEach((e, k) => { const blink = sin(t * 1.3 + m.id + k * .35) > .93; e.scale.y = blink ? .5 : 1 + w * .2; e.position.y = .36 - (m.strike > 0 ? .05 : 0); });
      for (const q of haunches) { q.thigh.rotation.x = leaping ? 1.1 : h * .8 - w * .25; q.foot.rotation.x = leaping ? .5 : -h * .6 + w * .25; q.thigh.rotation.z = q.s * w * .1; }
      for (const q of fronts) q.j.rotation.set(leaping ? -1 : -h * .9 + swing(m, 0, .1, -.15), 0, q.s * w * .18);
      crown.rotation.z = sin(t * 1.4 + m.id) * .08 + h * .2 * sin(g); crown.position.y = .44 + (leaping ? .12 : 0) + swing(m, 0, 0, .16) + h * .08;
      flames.forEach((f, k) => f.scale.set(1 + sin(t * 13 + k * 2) * .08 + w * .1, .95 + sin(t * 17 + k * 2.6 + m.id) * .18 + w * .35, 1 + w * .1));
    });
  }

  const C = (name, stats, rig) => ({ name, stats, rig: color => rig(color ?? stats.colors[0]) });
  return {
    kites: C('Kite Acolyte', { hp: 40, speed: 3.3, reach: 5, wind: .55, rest: 1.5, dmg: 11, r: .38, xp: 14, leaper: true, weave: true, colors: ['#e8483a', '#3a8ae8', '#9a5ae8'] }, kite),
    boneyard: C('Ring Robber', { hp: 70, speed: 2.3, reach: 5.5, wind: 1, rest: 2.2, dmg: 16, r: .48, xp: 20, burrow: true, colors: ['#8a3a3a', '#3a6a6a', '#5a4a7a'] }, robber),
    anvil: C('Anvilhead', { hp: 105, speed: 1.7, reach: 1.9, wind: .85, rest: 1.5, dmg: 21, r: .55, xp: 26, guard: true, colors: ['#8a86a0', '#a07868', '#7a8aa8'] }, forged),
    jelly: C('Brood Jelly', { hp: 55, speed: 2, reach: 1.9, wind: .75, rest: 1.4, dmg: 13, r: .48, xp: 17, spin: true, weave: true, colors: ['#e86ad8', '#8a6af0', '#ff7a9a'] }, medusa),
    carnival: C('Stilt Ringmaster', { hp: 65, speed: 2.6, reach: 1.9, wind: .8, rest: 1.5, dmg: 15, r: .4, xp: 19, spin: true, colors: ['#c8243a', '#2a48a8', '#2a8a5a'] }, ringmaster),
    origami: C('Chomp Fold', { hp: 38, speed: 3, reach: 4.8, wind: .55, rest: 1.4, dmg: 12, r: .48, xp: 13, leaper: true, colors: ['#e85a4a', '#4a9ad8', '#e85aa0'] }, chatterbox),
    kitchen: C('Cleaver Rat', { hp: 58, speed: 3.1, reach: 1.6, wind: .6, rest: 1, dmg: 15, r: .36, xp: 16, weave: true, colors: ['#d8382a', '#2a6ac8', '#3a9a4a'] }, chef),
    mirror: C('Glass Goblin', { hp: 60, speed: 3.2, reach: 4.8, wind: .5, rest: 1.2, dmg: 13, r: .38, xp: 18, leaper: true, weave: true, colors: ['#8aa8f0', '#a8b8e8', '#7ac8e8'] }, reflection),
    hive: C('Lance Bee', { hp: 75, speed: 2.6, reach: 7, wind: .8, rest: 2, dmg: 16, r: .44, xp: 19, charge: true, guard: true, colors: ['#f0b01a', '#ffc82a', '#e8961a'] }, guardBee),
    railway: C('Ghost Conductor', { hp: 48, speed: 1.9, reach: 9.5, wind: .95, rest: 2.2, dmg: 13, r: .36, xp: 19, ranged: '#8affd8', blink: true, colors: ['#4a68c0', '#8a48a0', '#2a8a8a'] }, conductor),
    wedding: C('Bone Bride', { hp: 80, speed: 2.2, reach: 1.9, wind: .85, rest: 1.6, dmg: 16, r: .55, xp: 21, spin: true, colors: ['#a8243a', '#8a2a7a', '#c8385a'] }, bride),
    shrine: C('Moon Hare', { hp: 52, speed: 3.4, reach: 5, wind: .55, rest: 1.3, dmg: 17, r: .34, xp: 18, leaper: true, colors: ['#3a4a9a', '#2a6a5a', '#6a2a5a'] }, ronin),
    pinball: C('Tilt Ball', { hp: 68, speed: 2.2, reach: 7, wind: .75, rest: 1.9, dmg: 15, r: .58, xp: 17, charge: true, colors: ['#3a5aff', '#ff8a2a', '#8a3aff'] }, tilt),
    mammoth: C('Frost Calf', { hp: 110, speed: 2, reach: 7, wind: .95, rest: 2.2, dmg: 20, r: .65, xp: 24, charge: true, colors: ['#8a5436', '#6a4430', '#a06a48'] }, tusker),
    stairs: C('Lost Door', { hp: 46, speed: 1.8, reach: 9, wind: 1, rest: 2.4, dmg: 14, r: .42, xp: 18, ranged: '#ffb0e0', blink: true, colors: ['#7a4ab8', '#b84a8a', '#4a5ab8'] }, doorman),
    seed: C('Blightworm', { hp: 62, speed: 2.2, reach: 5.5, wind: 1, rest: 2, dmg: 16, r: .5, xp: 19, burrow: true, colors: ['#8a3a8a', '#6a3a9a', '#9a3a5a'] }, blight),
    volcano: C('Ember Toad', { hp: 72, speed: 2.5, reach: 5, wind: .75, rest: 1.6, dmg: 18, r: .62, xp: 21, leaper: true, colors: ['#c8481a', '#a82a1a', '#d86a1a'] }, emberToad)
  };
}
