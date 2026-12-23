// Signature creatures for the first eighteen places: each has its own silhouette, idle, walk, wind-up and strike.
export function createCrittersA(THREE, kit) {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, mix = (a, b, k) => a + (b - a) * k;
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI, TAU = PI * 2;
  const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const tint = (c, to, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString();
  // a whip that goes a little too far, and a return that swings past rest before it settles (both end exactly on 1)
  const snapTo = v => 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2, settle = v => 1 + 2.1 * (v - 1) ** 3 + 1.1 * (v - 1) ** 2;
  // one value through an attack: rest → drawn back (as `wind` fills) → whipped through → settling
  const swing = (m, idle, back, through) => {
    if (m.strike > 0) { const s = snapTo(clamp((1 - m.strike) * 3.4)), r = settle(clamp((1 - m.strike - .42) / .58)); return mix(mix(back, through, s), idle, r); }
    return mix(idle, back, ease(clamp(m.wind)));
  };
  const DARK = '#17121f', WHITE = '#ffffff', CREAM = '#fff6dc', BONE = '#e8dfc4', IRON = '#8a8ea0', GOLD = '#e0ac3c';

  /* ---------- shared shapes ---------- */
  // a rounded lump out of crossed blocks
  const lump = (x, y, z, w, h, d, c, kind = 'plain') => [[x, y, z, w, h * .66, d * .72, c, kind], [x, y, z, w * .72, h, d * .68, c, kind], [x, y, z, w * .68, h * .68, d, c, kind], [x, y, z, w * .87, h * .85, d * .86, c, kind]];
  // a round slab lying flat (crossed blocks, so the corners are cut)
  const disc = (x, y, z, r, h, c, kind = 'plain') => [[x, y, z, r * 2, h, r * 1.14, c, kind], [x, y, z, r * 1.14, h * .95, r * 2, c, kind], [x, y, z, r * 1.66, h * .9, r * 1.66, c, kind]];
  // a big readable eye looking along +z
  const eye = (j, x, y, z, s, pupil = DARK, white = WHITE, look = 0) => {
    j.glow([[x, y, z, s, s, .03, white], [x - s * .14 + look * s, y + s * .14, z + .032, s * .17, s * .17, .012, WHITE]]);
    j.add([[x + look * s, y - s * .04, z + .018, s * .52, s * .58, .016, pupil]]);
  };
  // evenly spaced points on a circle
  const ring = (n, fn, turn = 0) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + turn; return fn(sin(a), cos(a), a, k); });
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
  const make = build => color => { const R = kit.rig(), pose = build(R, color); R.done(); return fused(R, pose); };
  const fused = (R, pose) => { const sync = fuse(R); if (!sync) return { ...R, pose }; sync(); return { ...R, pose: (m, t) => { pose(m, t); sync(); } }; };
  const C = {};
  const critter = (key, name, stats, build) => { C[key] = { name, stats, rig: make(build) }; };

  /* ---------- 1. the Sleeping Giant: a bed that bites ---------- */
  critter('sleeper', 'Bedbiter', { hp: 55, speed: 2.2, reach: 5, wind: .6, rest: 1.6, dmg: 13, r: .42, xp: 14, leaper: true, colors: ['#6a5ad8', '#d0487a', '#2f8ab8'] }, (R, c) => {
    const wood = '#8a5230', deep = '#5a3018', sheet = '#f2eefc', gum = '#8a1e40';
    const body = R.joint(R.root, 0, .58, 0);
    // lower jaw: the bed frame and mattress
    body.add([[0, -.04, 0, .94, .16, 1.2, wood, 'wood'], [0, .09, .02, .86, .12, 1.12, sheet, 'cloth'], [0, .155, .06, .66, .03, .9, gum],
      [0, -.04, .63, .98, .2, .08, deep, 'wood'], [-.49, -.04, 0, .05, .08, 1.14, deep, 'wood'], [.49, -.04, 0, .05, .08, 1.14, deep, 'wood']]);
    for (let k = -3; k <= 3; k++) body.add([[k * .12, .2, .55 - (k % 2) * .02, .075, .13 + abs(k % 2) * .05, .07, CREAM, 'bone']]);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) body.add([[s * .38, .19, .38 - k * .19, .06, .1 + (k % 2) * .03, .08, CREAM, 'bone']]);
    // the headboard, with its knobs, moon and somebody's nightcap
    body.add([[0, .34, -.62, .9, .66, .1, wood, 'wood'], [0, .72, -.62, .62, .14, .11, wood, 'wood'], [0, .82, -.62, .34, .08, .12, deep, 'wood']]);
    for (const s of [-1, 1]) body.add([[s * .49, .32, -.62, .13, .94, .13, deep, 'wood'], [s * .49, .86, -.62, .17, .15, .17, GOLD, 'metal', 0, .785]]);
    body.glow([[.02, .63, -.555, .17, .17, .02, '#ffe58a'], [.07, .66, -.54, .13, .13, .02, wood]]);
    const cap = R.joint(body, -.49, .95, -.62); cap.add([[0, .02, 0, .22, .09, .22, sheet, 'fur'], [-.03, .12, 0, .17, .14, .17, c, 'cloth', 0, 0, .25], [-.13, .2, 0, .15, .11, .13, c, 'cloth', 0, 0, .9], [-.24, .17, 0, .11, .1, .1, sheet, 'fur']]);
    // upper jaw: quilt and pillow, hinged at the headboard
    const lid = R.joint(body, 0, .2, -.52);
    lid.add([[0, .14, .66, .96, .16, .86, c, 'cloth'], [0, .14, 1.11, 1, .18, .1, sheet, 'cloth'], [0, .065, .62, .78, .03, .84, gum]]);
    for (const s of [-1, 1]) lid.add([[s * .5, .08, .66, .06, .2, .9, shade(c, .72), 'cloth']]);
    const patch = [[-.29, .34, '#ffd23d'], [.29, .62, '#5ad8c8'], [-.29, .9, '#ff8ab8'], [.29, .98, '#ffd23d'], [0, .62, '#f2eefc'], [.29, .34, '#ff8ab8']];
    for (const [x, z, k] of patch) lid.add([[x, .225, z, .27, .02, .25, k, 'cloth']]);
    for (let k = -3; k <= 3; k++) lid.add([[k * .12, .0, 1.06, .075, .14 + abs(k % 2) * .06, .07, CREAM, 'bone']]);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) lid.add([[s * .39, .01, .86 - k * .19, .06, .11, .08, CREAM, 'bone']]);
    const pillow = R.joint(lid, 0, .34, .22);
    pillow.add([...lump(0, 0, 0, .78, .32, .36, WHITE, 'cloth'), [-.41, .11, .02, .12, .12, .14, sheet, 'cloth', 0, 0, .6], [.41, .11, .02, .12, .12, .14, sheet, 'cloth', 0, 0, -.6]]);
    const shut = R.joint(pillow), open = R.joint(pillow);
    for (const s of [-1, 1]) { shut.add([[s * .16, .01, .19, .17, .035, .02, DARK], [s * .16, -.02, .19, .05, .03, .02, DARK]]); open.glow([[s * .16, .02, .19, .17, .12, .02, '#ff3a5a'], [s * .16, .02, .205, .055, .09, .012, '#ffe080']]); open.add([[s * .16, .1, .2, .22, .045, .03, DARK, 'plain', 0, 0, s * .42]]); }
    const glare = R.joint(lid, 0, .2, 1.03);
    for (const s of [-1, 1]) { glare.add([[s * .25, .1, 0, .28, .25, .17, sheet, 'cloth'], [s * .25, .25, .04, .32, .08, .17, DARK, 'plain', 0, 0, s * .36]]); glare.glow([[s * .25, .1, .09, .21, .17, .02, '#ffe23a'], [s * .22, .08, .105, .09, .13, .014, '#ff2a4a'], [s * .28, .14, .112, .04, .04, .008, WHITE]]); }
    const tongue = R.joint(body, 0, .2, .32), tip = R.joint(tongue, 0, 0, .3);
    tongue.add([[0, 0, .14, .3, .07, .34, '#ff6a94', 'scale'], [0, .04, .14, .04, .02, .3, '#c83a6a']]); tip.add([[0, -.01, .12, .26, .06, .26, '#ff6a94', 'scale'], [0, -.01, .27, .14, .055, .08, '#ff86a8']]);
    const zed = R.joint(body, .2, 1.12, -.2); zed.glow([[0, .08, 0, .2, .045, .03, WHITE], [0, 0, 0, .045, .2, .03, WHITE, 'plain', 0, 0, -.75], [0, -.08, 0, .2, .045, .03, WHITE], [.19, .24, 0, .11, .03, .025, '#d8c8ff'], [.19, .2, 0, .03, .11, .025, '#d8c8ff', 'plain', 0, 0, -.75], [.19, .16, 0, .11, .03, .025, '#d8c8ff']]);
    const legs = [[-.43, .46], [.43, .46], [-.43, -.46], [.43, -.46]].map(([x, z]) => {
      const hip = R.joint(body, x, -.08, z); hip.add([[0, -.12, 0, .18, .26, .18, deep, 'wood'], [0, -.28, 0, .12, .14, .12, GOLD, 'metal'], [0, -.43, .04, .23, .12, .26, deep, 'wood'], [-.07, -.46, .19, .06, .065, .1, CREAM, 'bone'], [.07, -.46, .19, .06, .065, .1, CREAM, 'bone']]); return hip;
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.2, air = m.leap > 0, awake = m.wind > 0 || m.strike > 0 || air, breathe = sin(t * 2 + m.id);
      legs.forEach((l, k) => { l.rotation.x = air ? (k < 2 ? -.8 : .8) : sin(g + (k % 2) * PI + (k < 2 ? 0 : 1.2)) * .65 * a + (k < 2 ? swing(m, 0, -.7, .2) : 0); });
      body.position.set(0, .58 + abs(sin(g)) * .17 * a + breathe * .018 + swing(m, 0, -.08, -.04), swing(m, 0, -.22, .34));
      body.rotation.set(air ? -.25 : swing(m, sin(g * 2) * .09 * a, -.3, .2), 0, sin(g) * .17 * a);
      lid.rotation.x = air ? -.95 : swing(m, -(breathe * .045 + .06) - abs(sin(g * 1.5)) * .2 * a, -1.15, .02);
      pillow.rotation.x = swing(m, breathe * .03, .5, 0); pillow.scale.y = 1 + breathe * .05;
      shut.visible = !awake; open.visible = awake; glare.visible = awake; zed.visible = !awake && a < .5;
      zed.position.y = 1.12 + sin(t * 1.3 + m.id) * .1; zed.scale.setScalar(.85 + sin(t * 1.3 + m.id) * .2);
      tongue.rotation.x = swing(m, .12 + sin(t * 3 + m.id) * .05, -.25, .28); tongue.position.z = .32 + swing(m, 0, -.1, .2);
      tip.rotation.x = .3 + sin(t * 4 + m.id) * .2 + swing(m, 0, -.5, -.1); cap.rotation.z = sin(t * 1.7 + m.id) * .12 + sin(g * 2) * .18 * a;
    };
  });

  /* ---------- 2. the Birthday Siege: a piñata that wants to burst ---------- */
  critter('birthday', 'Party Crasher', { hp: 26, speed: 3.1, reach: 1.9, wind: .9, rest: 1, dmg: 18, r: .36, xp: 12, bomb: true, colors: ['#ff4a8a', '#3ac8ff', '#6ae04a'] }, (R, c) => {
    const bands = [c, '#ffd23d', '#8a4ad8', WHITE, c, '#ff8a2a'];
    const body = R.joint(R.root, 0, .82, 0), belly = R.joint(body, 0, .04, -.06); body.scale.set(1.18, 1.18, 1.18);
    for (let k = 0; k < 6; k++) {
      const z = -.34 + k * .136, fat = k === 0 || k === 5 ? .8 : k === 1 || k === 4 ? .95 : 1.04, col = bands[k];
      belly.add([[0, 0, z, .58 * fat, .46 * fat, .13, col, 'cloth'], [0, -.04, z - .03, .65 * fat, .37 * fat, .07, shade(col, .86), 'fur']]);
    }
    belly.add([[0, .3, -.02, .05, .16, .05, '#c8a060', 'cloth'], [0, .41, -.02, .14, .05, .05, '#c8a060', 'cloth']]);
    const cracks = R.joint(belly);
    for (const s of [-1, 1]) cracks.glow([[s * .33, .05, -.1, .02, .34, .05, '#fff2a0', 'plain', .6], [s * .33, 0, .1, .02, .24, .045, '#fff2a0', 'plain', -.8], [s * .33, -.08, .22, .02, .16, .04, '#ffb02e', 'plain', .5]]);
    cracks.glow([[-.08, .235, .1, .3, .02, .045, '#fff2a0', 'plain', 0, .7], [.1, .235, -.18, .26, .02, .045, '#ffb02e', 'plain', 0, -.5]]);
    const neck = R.joint(body, 0, .12, .36);
    neck.add([[0, .12, .05, .26, .16, .24, '#ffd23d', 'cloth', -.4], [0, .25, .11, .25, .14, .23, '#8a4ad8', 'cloth', -.4]]);
    const head = R.joint(neck, 0, .4, .16);
    head.add([[0, 0, .02, .44, .34, .34, c, 'cloth'], [0, -.07, .26, .32, .2, .2, WHITE, 'cloth'], [0, -.04, .37, .26, .11, .04, '#ff8ab8'], [-.06, -.03, .395, .045, .05, .012, DARK], [.06, -.03, .395, .045, .05, .012, DARK],
      [-.055, -.19, .34, .09, .1, .04, CREAM, 'bone'], [.055, -.19, .34, .09, .1, .04, CREAM, 'bone'], [0, .19, -.08, .09, .08, .22, '#ff8a2a', 'fur']]);
    eye(head, -.13, .06, .2, .15, DARK, WHITE, .12); eye(head, .13, .07, .2, .17, DARK, WHITE, -.14);
    const ears = [-1, 1].map(s => { const e = R.joint(head, s * .17, .17, -.04); e.add([[s * .03, .14, 0, .13, .26, .07, c, 'cloth', 0, 0, s * -.25], [s * .07, .3, 0, .11, .12, .065, '#ffd23d', 'cloth', 0, 0, s * -.4], [s * .03, .14, .04, .06, .2, .012, '#ff8ab8', 'plain', 0, 0, s * -.25]]); return e; });
    const hat = R.joint(head, .02, .19, .04);
    for (let k = 0; k < 4; k++) hat.add([[0, .045 + k * .075, 0, .2 - k * .045, .08, .2 - k * .045, k % 2 ? '#ffd23d' : '#3a78e8', 'cloth', 0, k * .4]]);
    hat.glow([[0, .36, 0, .09, .09, .09, WHITE, 'plain', .785, .785]]);
    const tail = R.joint(body, 0, .12, -.48);
    for (let k = 0; k < 5; k++) tail.add([[(k - 2) * .055, -.14 - (k % 2) * .06, -.04, .04, .34 + (k % 2) * .1, .03, bands[(k + 1) % 6], 'cloth', .5, 0, (k - 2) * .16]]);
    const legs = [[-.2, .24], [.2, .24], [-.2, -.3], [.2, -.3]].map(([x, z]) => {
      const hip = R.joint(body, x, -.18, z); hip.add([[0, -.09, 0, .18, .17, .18, c, 'cloth'], [0, -.23, 0, .16, .13, .16, WHITE, 'cloth'], [0, -.35, 0, .17, .12, .17, '#8a4ad8', 'cloth'], [0, -.45, .02, .19, .1, .21, DARK]]); return hip;
    });
    const candy = R.joint(body, 0, .1, 0);
    ring(6, (x, z, a, k) => candy.glow([[x * .72, (k % 3) * .2 - .15, z * .72, .09, .09, .09, ['#ff5a5a', '#ffd23d', '#5affb0', '#ff8ae8', '#5ad8ff', WHITE][k], 'plain', k, k * 2]]));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.4, w = ease(clamp(m.wind)), shake = w * w;
      legs.forEach((l, k) => { l.rotation.x = sin(g + [0, PI, PI, 0][k]) * .8 * a + (k < 2 ? swing(m, 0, -.35, .6) : swing(m, 0, .35, -.5)); l.rotation.z = (k % 2 ? 1 : -1) * w * .35; });
      body.position.set(sin(t * 57) * .05 * shake, .82 + abs(sin(g)) * .12 * a + sin(t * 3 + m.id) * .015 + w * .08, swing(m, 0, -.1, .25));
      body.rotation.set(swing(m, 0, -.18, .08), sin(t * 41) * .12 * shake, sin(g) * .13 * a + sin(t * 1.6 + m.id) * .04);
      belly.scale.set(1 + w * .34 + sin(t * 30) * .06 * shake, 1 + w * .36, 1 + w * .1); cracks.visible = m.wind > .12 || m.strike > 0;
      neck.position.y = .12 + w * .14; neck.position.z = .36 + w * .08; neck.rotation.x = swing(m, sin(g * 2) * .1 * a, -.3, .4);
      head.rotation.set(sin(t * 2.3 + m.id) * .08, sin(t * 1.1 + m.id) * .25 * (1 - a), sin(t * 1.7 + m.id) * .12 + sin(t * 44) * .2 * shake);
      ears.forEach((e, k) => { e.rotation.z = (k ? -1 : 1) * (w * .9 + sin(g * 2 + k) * .2 * a) + sin(t * 3 + k * 2) * .06; e.rotation.x = -a * .4; });
      tail.rotation.set(a * .5 + w * .9 + sin(t * 4 + m.id) * .12, sin(t * 6) * .25, 0);
      candy.visible = m.wind > .3 || m.strike > 0; candy.rotation.y = t * (4 + w * 8); candy.scale.setScalar(m.strike > 0 ? 1 + (1 - m.strike) * 1.4 : .65 + w * .65);
    };
  });

  /* ---------- 3. the Clockwork Heart: a cuckoo clock that walks ---------- */
  critter('clock', 'Cuckoo Strider', { hp: 52, speed: 2.5, reach: 1.9, wind: .65, rest: 1.2, dmg: 14, r: .34, xp: 14, colors: ['#8a5228', '#8a2e3a', '#2f5a72'] }, (R, c) => {
    // cherry-bright woodwork and a painted roof, so he stands out from the brass floor
    const wood = tint(c, '#ff7a34', .34), roof = c === '#2f5a72' ? '#c8304a' : '#168a80', trim = tint(roof, WHITE, .35), brass = '#ffd04a', face = '#fff8e0', cone = '#4a2a16';
    const hips = R.joint(R.root, 0, .9, 0), case_ = R.joint(hips, 0, .06, 0); hips.scale.setScalar(.93);
    case_.add([[0, .3, 0, .62, .62, .4, wood, 'wood'], [0, -.04, 0, .74, .1, .5, brass, 'metal'], [0, .63, 0, .7, .07, .46, brass, 'metal'],
      [-.31, .3, .2, .08, .6, .05, brass, 'metal'], [.31, .3, .2, .08, .6, .05, brass, 'metal'], [0, .76, 0, .5, .2, .36, wood, 'wood'], [0, .93, 0, .28, .16, .34, wood, 'wood']]);
    for (const s of [-1, 1]) case_.add([[s * .26, .9, 0, .7, .11, .62, roof, 'roof', 0, 0, s * -.66], [s * .26, .9, .32, .72, .08, .05, trim, 'wood', 0, 0, s * -.66], [s * .55, .68, 0, .12, .12, .64, brass, 'metal', 0, 0, s * -.66]]);
    case_.add([[0, 1.18, 0, .15, .15, .15, brass, 'metal', 0, .785], [0, 1.31, 0, .06, .16, .06, brass, 'metal']]);
    // the dial
    case_.add([[0, .2, .215, .48, .48, .03, brass, 'metal'], [0, .2, .218, .48, .48, .027, brass, 'metal', 0, 0, .785], [0, .2, .236, .4, .4, .025, face], [0, .2, .239, .4, .4, .022, face, 'plain', 0, 0, .785]]);
    ring(4, (x, y) => case_.add([[x * .18, .2 + y * .18, .252, .05, .05, .012, DARK]]));
    const hour = R.joint(case_, 0, .2, .26), minute = R.joint(case_, 0, .2, .272);
    hour.add([[0, .055, 0, .065, .15, .012, DARK]]); minute.add([[0, .085, 0, .04, .22, .012, '#d8183a'], [0, 0, .004, .07, .07, .014, brass, 'metal']]);
    // two shuttered windows in the gable: his eyes
    for (const s of [-1, 1]) { case_.add([[s * .16, .77, .19, .19, .17, .025, DARK]]); case_.glow([[s * .16, .765, .207, .15, .12, .012, '#ffe23a'], [s * .14, .765, .216, .055, .12, .01, '#8a1a08']]); case_.add([[s * .16, .855, .215, .23, .055, .04, roof, 'wood', 0, 0, s * .42]]); }
    // doorway, doors and the bird on its spring
    case_.add([[0, .53, .216, .26, .18, .012, DARK]]);
    const doors = [-1, 1].map(s => { const d = R.joint(case_, s * .13, .53, .235); d.add([[s * -.065, 0, 0, .13, .18, .025, trim, 'wood'], [s * -.1, 0, .018, .03, .04, .012, brass, 'metal']]); return d; });
    const spring = R.joint(case_, 0, .52, .1);
    for (let k = 0; k < 7; k++) spring.add([[0, 0, .03 + k * .045, k % 2 ? .13 : .1, k % 2 ? .1 : .13, .024, '#d8dce8', 'metal', 0, 0, k * .5]]);
    const bird = R.joint(case_, 0, .54, .28); bird.scale.setScalar(1.25);
    bird.add([...lump(0, 0, 0, .24, .22, .24, '#ffd23d', 'fur'), [0, .14, -.02, .05, .12, .1, '#ff3a3a', 'fur', -.4], [-.14, 0, -.03, .05, .11, .17, '#ff8a1a', 'fur', 0, 0, .25], [.14, 0, -.03, .05, .11, .17, '#ff8a1a', 'fur', 0, 0, -.25]]);
    eye(bird, -.066, .045, .122, .08); eye(bird, .066, .045, .122, .08);
    const top = R.joint(bird, 0, -.01, .12), bottom = R.joint(bird, 0, -.045, .12);
    top.add([[0, .012, .08, .1, .05, .17, '#ff6a1f', 'bone'], [0, -.004, .18, .05, .05, .05, '#ff6a1f', 'bone']]); bottom.add([[0, -.016, .065, .08, .032, .13, '#d84a1a', 'bone']]);
    const key = R.joint(case_, 0, .34, -.22);
    key.add([[0, 0, -.1, .09, .09, .2, brass, 'metal'], [-.18, 0, -.22, .24, .28, .06, brass, 'metal'], [.18, 0, -.22, .24, .28, .06, brass, 'metal'], [-.18, 0, -.256, .1, .12, .02, cone], [.18, 0, -.256, .1, .12, .02, cone]]);
    // pendulum between the legs and two pine-cone weights on chains: everything that hangs, swings
    const pend = R.joint(case_, 0, -.08, .1);
    pend.add([[0, -.17, 0, .04, .32, .04, brass, 'metal'], [0, -.38, 0, .2, .2, .06, brass, 'metal'], [0, -.38, 0, .18, .18, .066, '#fff0a0', 'metal', 0, 0, .785]]);
    const weights = [-1, 1].map(s => { const j = R.joint(case_, s * .36, -.06, .08), l = s < 0 ? .3 : .46; j.add([[0, -l / 2, 0, .035, l, .035, '#d8dce8', 'metal'], [0, -l - .09, 0, .14, .18, .14, cone, 'scale'], [0, -l - .09, 0, .17, .08, .17, cone, 'scale', 0, .785], [0, -l - .2, 0, .08, .06, .08, brass, 'metal']]); return j; });
    const legs = [-1, 1].map(s => {
      const thigh = R.joint(hips, s * .2, .02, -.02), shin = R.joint(thigh, 0, -.4, -.07), foot = R.joint(shin, 0, -.4, .07);
      thigh.add([[0, -.04, 0, .2, .18, .22, brass, 'metal'], [0, -.22, -.035, .13, .4, .13, brass, 'metal', .17]]);
      shin.add([[0, 0, 0, .18, .15, .18, '#d8dce8', 'metal'], [0, -.2, .035, .11, .42, .11, brass, 'metal', -.17]]);
      foot.add([[0, -.03, .02, .19, .13, .2, brass, 'metal'], [0, -.05, .2, .1, .09, .3, brass, 'metal'], [-.15, -.05, .14, .09, .08, .28, brass, 'metal', 0, -.55], [.15, -.05, .14, .09, .08, .28, brass, 'metal', 0, .55], [0, -.05, -.12, .09, .08, .17, brass, 'metal'], [0, -.05, .36, .07, .06, .08, cone]]);
      return { thigh, shin, foot };
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 1.8, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { const p = g + k * PI, lift = clamp(cos(p)) * a; l.thigh.rotation.x = -sin(p) * .62 * a - lift * .4 + swing(m, 0, -.55, k ? .45 : -.3); l.shin.rotation.x = lift * 1.2 + swing(m, 0, 1, 0); l.foot.rotation.x = -l.thigh.rotation.x - l.shin.rotation.x; });
      hips.position.y = .93 * (.9 + abs(sin(g)) * .12 * a + sin(t * 3.14 + m.id) * .015 - swing(m, 0, .2, .08));
      hips.position.z = swing(m, 0, -.12, .26);
      case_.rotation.set(swing(m, -.1 + sin(g * 2) * .08 * a, -.42, .34), sin(g) * .2 * a, sin(g) * .14 * a + sin(t * 3.14 + m.id) * .07 * (1 - a) + sin(t * 40) * .05 * w);
      const tick = Math.floor(t * 2 + m.id);                                   // tick… tock
      minute.rotation.z = m.wind > 0 ? -m.wind * TAU * 3 : -tick * TAU / 12; hour.rotation.z = -tick * TAU / 72 - 1;
      pend.rotation.z = sin(t * (m.wind > 0 ? 16 : 3.14) + m.id) * .5 + sin(g) * .25 * a; key.rotation.z = t * 1.5 + w * 16;
      weights.forEach((j, k) => { j.rotation.z = sin(t * 3.14 + m.id - .8 + k) * .16 + sin(g - .9) * .4 * a + (k ? 1 : -1) * w * .5; j.rotation.x = sin(g * 2 - 1) * .3 * a + swing(m, 0, .5, -.9); });
      // now and then the bird peeks out to check the time
      const peek = m.wind <= 0 && m.strike <= 0 && a < .4 ? clamp(sin(t * .9 + m.id * 2) * 5 - 4) : 0;
      const reach = swing(m, peek * .14, .05, .95), open = clamp(peek + (m.wind > 0 ? m.wind * 3 : 0) + (m.strike > 0 ? m.strike * 5 : 0));
      doors.forEach((d, k) => d.rotation.y = (k ? 1 : -1) * open * 2.1);
      bird.position.set(0, .54 + reach * .08 + sin(t * 40) * .025 * w, open > .2 ? .22 + reach : .02); bird.visible = open > .2;
      spring.visible = reach > .08; spring.scale.z = Math.max(.1, (bird.position.z - .1) / .32);
      bird.rotation.x = swing(m, 0, -.35, .15); top.rotation.x = swing(m, -peek * .25, -.6, -.05); bottom.rotation.x = swing(m, peek * .25, .6, .04);
    };
  });

  /* ---------- 4. Belly of the Leviathan: a lamprey that tunnels ---------- */
  critter('leviathan', 'Gut Lamprey', { hp: 48, speed: 2.2, reach: 7, wind: 1, rest: 2.2, dmg: 16, r: .38, xp: 15, burrow: true, colors: ['#f4a890', '#b070e0', '#f0b04a'] }, (R, c) => {
    // pale body banded in near-black, so it never melts into the pink gut floor
    const pale = tint(c, '#fffef2', .8), band = '#2c0c34', deep = shade(c, .5), acid = '#d8ff3a';
    const mound = R.joint(R.root);
    mound.add([...disc(0, .04, 0, .5, .08, '#3a1030', 'scale'), ...disc(0, .1, 0, .36, .08, '#7a2458', 'scale')]);
    ring(8, (x, z, a, k) => mound.add([[x * .5, .11, z * .5, .2, .16 + (k % 3) * .07, .15, k % 2 ? '#a8487a' : '#3a1030', 'scale', 0, a]]));
    ring(5, (x, z, a) => mound.glow([[x * .63, .03, z * .63, .2, .04, .1, acid, 'plain', 0, a]]), .6);
    const rise = R.joint(R.root), segs = [];
    let parent = rise;
    for (let k = 0; k < 5; k++) {
      const j = R.joint(parent, 0, k ? .25 : .02, k ? 0 : -.1), r = .25 - k * .01;
      j.add([...disc(0, .15, 0, r, .24, k % 2 ? pale : tint(c, WHITE, .5), 'snow'), ...disc(0, .025, 0, r + .035, .07, band), [0, .15, r - .02, r * 1.1, .22, .07, '#fff6dc']]);
      j.add([[0, .17, -r - .06, .07, .1, .24, band, 'bone', .7], [-r - .03, .17, -.05, .18, .06, .08, band, 'bone', 0, 0, -.5], [r + .03, .17, -.05, .18, .06, .08, band, 'bone', 0, 0, .5]]);
      if (k % 2) j.glow([[-r - .005, .15, .09, .03, .11, .11, acid], [r + .005, .15, .09, .03, .11, .11, acid]]);
      segs.push(j); parent = j;
    }
    const head = R.joint(parent, 0, .26, 0);
    head.add([...lump(0, .07, -.04, .66, .58, .46, pale, 'snow'), ...disc(0, .34, -.08, .22, .08, deep, 'scale'), [0, .07, .18, .58, .58, .09, band], [0, .07, .18, .58, .58, .085, band, 'plain', 0, 0, .785], [0, .07, .232, .46, .46, .025, '#c8143c'], [0, .07, .235, .46, .46, .022, '#c8143c', 'plain', 0, 0, .785], [0, .07, .25, .3, .3, .012, '#4a0418']]);
    head.glow([[0, .07, .262, .14, .14, .012, '#ffb02e', 'plain', 0, 0, .785], [0, .07, .27, .07, .07, .01, '#fff2a0']]);
    const lips = ring(8, (x, y, a) => { const j = R.joint(head, x * .27, .07 + y * .27, .23); j.add([[x * -.05, y * -.05, .08, .1, .1, .18, WHITE, 'bone', y * .45, x * -.45], [x * -.11, y * -.11, .18, .055, .055, .09, WHITE, 'bone', y * .6, x * -.6], [x * .03, y * .03, .0, .13, .13, .1, band, 'scale', 0, 0, -a]]); return { j, x, y }; });
    for (const s of [-1, 1]) { head.glow([[s * .2, .4, .08, .16, .13, .12, '#ffe23a'], [s * .34, .2, .06, .06, .1, .1, '#ffe23a']]); head.add([[s * .2, .4, .148, .045, .11, .012, DARK], [s * .2, .5, .08, .22, .06, .14, band, 'scale', 0, 0, s * .4]]); }
    const whisk = [-1, 1].map(s => { const j = R.joint(head, s * .3, -.14, .12); j.add([[s * .11, -.02, .03, .26, .06, .06, band, 'scale', 0, 0, s * -.3], [s * .27, -.11, .05, .14, .05, .05, '#ff5a8a', 'scale', 0, 0, s * -.8]]); return j; });
    return (m, t) => {
      const a = m.moving, w = clamp(m.wind), sink = ease(clamp(w * 1.7)), burst = m.strike > 0 ? m.strike : 0;
      const idle = 1 - a, curve = [-.3, -.12, .1, .26, .34];
      const up = clamp((1 - burst) * 5);                                       // the eruption
      rise.position.y = burst ? -2.1 * (1 - out(up)) + sin(clamp((1 - burst) * 2.2) * PI) * .24 : -sink * 2.1; rise.rotation.y = w * 9;
      segs.forEach((j, k) => {
        const wave = sin(t * 2.6 + m.id - k * .8), crawl = sin(m.gait * 2.4 - k * 1.25);
        j.rotation.set(curve[k] * (1 - burst) + a * (k < 2 ? .32 : -.1) + crawl * .16 * a, 0, wave * .14 * idle + crawl * .28 * a + sin(t * 30 + k) * .1 * w);
        const s = 1 + sin(t * 3.2 - k * 1.1) * .07 + burst * (k % 2 ? -.04 : .06); j.scale.set(s, 1 + burst * .08 + crawl * .09 * a, s);
      });
      head.rotation.set(-.3 + sin(t * 2.6 + m.id - 4) * .12 - burst * .55 - a * .2, sin(t * 1.2 + m.id) * .4 * idle, sin(t * 1.9 + m.id) * .14);
      head.scale.setScalar(1 + burst * .24);
      const gape = burst ? .4 + burst * .8 : .12 + abs(sin(t * 4 + m.id)) * .24;
      for (const l of lips) l.j.rotation.set(-l.y * gape, l.x * gape, 0);
      whisk.forEach((j, k) => j.rotation.z = (k ? 1 : -1) * (sin(t * 5 + k + m.id) * .3 + burst * .6));
      mound.scale.set(1 + sin(t * 2 + m.id) * .03 + (w > 0 ? sin(t * 34) * .1 : 0) + burst * .25, 1 + w * 1.2 * abs(sin(t * 17)) + burst * .6, 1 + sin(t * 2 + m.id) * .03 - (w > 0 ? sin(t * 34) * .1 : 0) + burst * .25); mound.rotation.y = w * 7;
    };
  });

  /* ---------- 5. the Drowned Cathedral: a hermit crab in a church bell ---------- */
  critter('cathedral', 'Bellback Crab', { hp: 90, speed: 1.7, reach: 1.6, wind: .7, rest: 1.4, dmg: 16, r: .48, xp: 20, guard: true, colors: ['#e05a3a', '#c84a8a', '#d8902a'] }, (R, c) => {
    const bronze = '#4f9e84', patina = '#78c4a4', brass = '#d8b04a', pale = tint(c, '#fff0e0', .5), deep = shade(c, .62);
    const body = R.joint(R.root, 0, .4, 0);
    body.add([[0, 0, .14, .74, .24, .5, c, 'scale'], [0, -.13, .18, .56, .08, .42, pale], [0, .1, .34, .56, .1, .16, shade(c, 1.15), 'scale'], [-.12, -.02, .4, .1, .11, .03, DARK], [.12, -.02, .4, .1, .11, .03, DARK], [0, -.03, .405, .08, .05, .02, '#8a1a2a'], [-.06, -.09, .41, .05, .09, .04, pale], [.06, -.09, .41, .05, .09, .04, pale]]);
    const bell = R.joint(body, 0, .1, -.2);
    const tiers = [[.52, .02, .11, brass, 'metal'], [.45, .13, .12, patina, 'metal'], [.37, .28, .2, bronze, 'metal'], [.34, .5, .26, bronze, 'metal'], [.3, .68, .14, patina, 'metal'], [.2, .8, .11, bronze, 'metal']];
    for (const [r, y, h, col, kind] of tiers) bell.add(disc(0, y, 0, r, h, col, kind));
    bell.add([...disc(0, .4, 0, .39, .05, brass, 'metal'), ...disc(0, .72, 0, .31, .04, brass, 'metal'),
      [-.1, .92, 0, .08, .17, .09, brass, 'metal'], [.1, .92, 0, .08, .17, .09, brass, 'metal'], [0, 1, 0, .28, .07, .09, brass, 'metal'],
      [-.06, .55, .352, .09, .24, .02, DARK, 'plain', 0, 0, .25], [-.02, .41, .375, .05, .1, .02, DARK, 'plain', 0, 0, -.5],
      [-.33, .58, .06, .11, .11, .11, '#e8e0c8', 'bone', .3, .5], [-.39, .46, -.05, .08, .08, .08, '#d8d0b8', 'bone', .5], [.33, .24, -.22, .12, .12, .12, '#e8e0c8', 'bone', .2, .8],
      [.2, .84, -.1, .16, .08, .16, '#3a8a4a', 'leaf'], [.34, .66, -.04, .05, .34, .1, '#2e7a44', 'leaf', 0, 0, -.15], [-.22, .68, -.27, .09, .4, .05, '#2e7a44', 'leaf', .2]]);
    bell.glow([[.13, .55, .365, .06, .16, .012, '#bff2ff'], [.13, .57, .372, .16, .05, .012, '#bff2ff']]);
    const toll = R.joint(body, 0, .06, -.2), stalks = [-1, 1].map(s => {
      const j = R.joint(body, s * .14, .12, .34);
      j.add([[0, .12, 0, .07, .26, .07, deep, 'scale']]); j.add(lump(0, .28, .01, .18, .17, .15, c, 'scale'));
      eye(j, 0, .29, .09, .12, DARK, '#fff8b0');
      return j;
    });
    ring(12, (x, z, a, k) => toll.glow([[x, k % 2 * .05, z, .24, .05, .05, k % 2 ? '#bff2ff' : '#7affe8', 'plain', 0, a]]));
    const claws = [-1, 1].map(s => {
      const big = s < 0 ? 1.4 : .9, arm = R.joint(body, s * .36, .02, .22), hand = R.joint(arm, s * .2, .04, .16);
      arm.add([[s * .08, 0, .05, .24, .13, .14, deep, 'scale', 0, s * -.6], [s * .19, .03, .14, .13, .13, .13, c, 'scale']]);
      hand.add([...lump(0, .02 * big, .1 * big, .28 * big, .27 * big, .28 * big, c, 'scale'), [s * -.02, -.07 * big, .29 * big, .13 * big, .09 * big, .24 * big, pale, 'bone'], [s * -.02, -.02 * big, .42 * big, .05 * big, .08 * big, .06 * big, pale, 'bone'], [s * .03 * big, .17 * big, .1 * big, .06 * big, .06 * big, .06 * big, '#e8e0c8', 'bone']]);
      const pincer = R.joint(hand, 0, .06 * big, .2 * big);
      pincer.add([[0, .03 * big, .11 * big, .17 * big, .11 * big, .24 * big, c, 'scale'], [0, 0, .25 * big, .1 * big, .09 * big, .1 * big, pale, 'bone'], [0, -.05 * big, .28 * big, .05 * big, .07 * big, .05 * big, pale, 'bone']]);
      return { arm, hand, pincer, s };
    });
    const legs = [];
    for (let k = 0; k < 6; k++) {
      const s = k % 2 ? 1 : -1, row = k >> 1, hip = R.joint(body, s * .34, -.06, .16 - row * .22);
      hip.add([[s * .14, .03, 0, .3, .1, .11, c, 'scale', 0, 0, s * .35], [s * .3, -.09, 0, .09, .24, .09, deep, 'scale', 0, 0, s * .35], [s * .36, -.26, 0, .055, .16, .06, pale, 'bone', 0, 0, s * .15]]);
      legs.push({ hip, s, k, row });
    }
    return (m, t) => {
      const a = m.moving, g = m.gait * 3.2, ring2 = m.strike > 0 ? 1 - m.strike : 0;
      for (const l of legs) { const p = g + (l.k % 3 ? PI : 0) + l.row; l.hip.rotation.set(0, sin(p) * .4 * a * -l.s + (l.row - 1) * l.s * .3, l.s * clamp(cos(p)) * .45 * a); }
      body.position.set(0, .4 + abs(sin(g)) * .04 * a + sin(t * 1.8 + m.id) * .012 + swing(m, 0, .12, -.08), swing(m, 0, -.12, .2));
      body.rotation.set(swing(m, 0, -.22, .14), sin(g * .5) * .14 * a, 0);
      bell.rotation.set(swing(m, sin(t * 1.4 + m.id) * .04, -.38, .34), 0, sin(g) * .09 * a + sin(t * 1.1 + m.id) * .03 + (m.strike > 0 ? sin(ring2 * 22) * .2 * m.strike : 0));
      for (const q of claws) {
        const lead = q.s < 0;
        q.arm.rotation.set(swing(m, 0, lead ? -.9 : -.5, lead ? .1 : -.15), swing(m, lead ? .3 : -.1 * q.s, q.s * .7, q.s * -.35) + sin(t * 1.6 + q.s) * .05, 0);
        q.hand.rotation.x = swing(m, 0, -.5, .35); q.pincer.rotation.x = swing(m, -.15 - clamp(sin(t * 2.3 + q.s * 2 + m.id) * 3 - 2) * .5, -.95, .2);
      }
      stalks.forEach((j, k) => { j.rotation.set(sin(t * 2 + k * 2 + m.id) * .14 + swing(m, 0, -.3, .3), 0, (k ? -1 : 1) * .18 + sin(t * 1.3 + k * 3) * .12); });
      toll.visible = m.strike > 0; toll.scale.setScalar(.5 + ring2 * 1.5); toll.position.y = .06 + ring2 * .3;
    };
  });

  /* ---------- 6. the Mushroom Rave: a breakdancing toadstool ---------- */
  critter('rave', 'Breakshroom', { hp: 44, speed: 2.6, reach: 1.7, wind: .75, rest: 1.5, dmg: 14, r: .38, xp: 14, spin: true, colors: ['#ff3ac0', '#28d8d0', '#a84aff'] }, (R, c) => {
    const stem = '#f4e6f0', lime = '#b8ff3a', sun = '#ffe23a', cyan = '#3affea';
    const flip = R.joint(R.root, 0, .76, 0), body = R.joint(flip, 0, -.76, 0);
    const torso = R.joint(body, 0, .46, 0);
    torso.add([...lump(0, .2, 0, .48, .48, .4, stem, 'cloth'), [0, .03, 0, .46, .08, .39, '#2a1c48', 'cloth'], [0, .03, .2, .14, .1, .02, GOLD, 'metal'], [0, .15, .2, .19, .11, .02, '#2a1c48'], [0, .15, .212, .11, .06, .012, IRON, 'metal']]);
    const headJ = R.joint(torso, 0, .42, 0);
    headJ.add([[0, .08, 0, .42, .24, .36, stem, 'cloth'], [0, .12, .185, .46, .12, .035, DARK], [0, -.0, .185, .16, .05, .012, '#6a1a4a'], [-.04, .005, .193, .04, .035, .012, WHITE], [.04, .005, .193, .04, .035, .012, WHITE]]);
    headJ.glow([[-.11, .13, .207, .15, .04, .01, cyan], [.11, .13, .207, .15, .04, .01, cyan], [-.16, .15, .214, .04, .03, .01, WHITE]]);
    const cap = R.joint(headJ, 0, .28, -.1);
    cap.add([...disc(0, -.01, 0, .33, .07, '#ffd8ee', 'cloth'), ...disc(0, .065, 0, .48, .1, shade(c, .8)), ...disc(0, .18, 0, .43, .14, c), ...disc(0, .3, 0, .33, .13, c), ...disc(0, .39, 0, .2, .09, tint(c, WHITE, .2))]);
    cap.glow([[0, .442, .0, .17, .016, .17, WHITE], [-.25, .372, .13, .15, .016, .15, WHITE], [.26, .372, -.08, .13, .016, .13, lime], [.04, .372, -.26, .12, .016, .12, sun], [.17, .372, .2, .09, .016, .09, sun],
      [-.19, .25, .385, .14, .1, .02, WHITE], [.23, .2, .375, .1, .08, .02, WHITE], [-.432, .2, .06, .02, .1, .14, WHITE], [.432, .17, -.08, .02, .09, .12, sun], [.1, .2, -.432, .14, .1, .02, WHITE], [-.22, .16, -.385, .1, .08, .02, cyan]]);
    for (const s of [-1, 1]) headJ.add([[s * .27, .08, 0, .12, .22, .22, '#2a2438', 'metal'], [s * .345, .08, 0, .04, .15, .15, '#4a4466', 'metal'], [s * .25, .24, 0, .05, .14, .07, IRON, 'metal']]).glow([[s * .37, .08, 0, .012, .08, .08, sun]]);
    const arms = [-1, 1].map(s => {
      const up = R.joint(torso, s * .25, .33, 0), fore = R.joint(up, s * .06, -.2, 0);
      up.add([[s * .03, -.1, 0, .11, .24, .11, stem, 'cloth', 0, 0, s * .28]]);
      fore.add([[0, -.08, 0, .1, .17, .1, stem, 'cloth'], [0, -.18, .01, .13, .11, .12, c, 'cloth']]);
      const stick = R.joint(fore, 0, -.19, .04); stick.glow([[0, 0, .18, .055, .055, .34, s < 0 ? lime : cyan], [0, 0, .37, .09, .09, .08, WHITE]]); stick.add([[0, 0, -.02, .065, .065, .08, DARK]]);
      return { up, fore, stick, s };
    });
    const legs = [-1, 1].map(s => {
      const hip = R.joint(body, s * .14, .48, 0), knee = R.joint(hip, 0, -.23, 0);
      hip.add([[0, -.11, 0, .16, .26, .16, '#4a2a8a', 'cloth'], [s * .083, -.11, 0, .012, .26, .06, WHITE]]);
      knee.add([[0, -.08, 0, .14, .2, .14, '#4a2a8a', 'cloth'], [0, -.19, .05, .23, .14, .33, WHITE, 'cloth'], [0, -.23, .055, .24, .05, .35, c], [0, -.14, .15, .12, .02, .09, DARK]]);
      return { hip, knee, s };
    });
    const beat = R.joint(R.root, 0, .06, 0);
    ring(12, (x, z, a, k) => beat.glow([[x * .9, 0, z * .9, .34, .04, .08, [c, sun, cyan][k % 3], 'plain', 0, a]]));
    return (m, t) => {
      const a = m.moving, w = clamp(m.wind), k = m.strike, g = m.gait * 2.2, b = t * 8 + m.id;
      const over = k > 0 ? 1 - ease(clamp((.3 - k) / .3)) : ease(clamp((w - .3) / .7));   // how far onto its head
      flip.rotation.set(0, k > 0 ? out(clamp((1 - k) / .85)) * TAU * 2 : 0, over * PI);
      flip.position.y = .76 + sin(over * PI) * .5 + (w < .3 ? -sin(w / .3 * PI) * .12 : 0);
      const bop = abs(sin(b * .5));
      torso.position.y = .46 + (1 - over) * (bop * .06 * (1 - a) + abs(sin(g)) * .06 * a);
      torso.rotation.set(.1 * a, sin(g) * .25 * a, sin(b * .5) * .12 * (1 - a) * (1 - over));
      headJ.rotation.set(sin(b) * .12 * (1 - over), 0, sin(b * .5 + .8) * .12 * (1 - over)); cap.rotation.x = -.38 * (1 - over) + sin(b) * .05;
      cap.scale.set(1 + bop * .06, 1 - bop * .08 * (1 - over), 1 + bop * .06);
      for (const q of arms) {
        const groove = sin(b * .5 + (q.s > 0 ? PI : 0));
        q.up.rotation.set(mix(-.5 - groove * .9 * (1 - a) + sin(g + (q.s > 0 ? 0 : PI)) * .8 * a, 0, over), 0, mix(q.s * (.35 + clamp(groove) * .9), q.s * 1.75, over));
        q.fore.rotation.x = mix(-1 - groove * .5, 0, over); q.stick.rotation.x = -.3 + groove * .6;
      }
      for (const l of legs) {
        const p = g + (l.s > 0 ? PI : 0);
        l.hip.rotation.set(sin(p) * .8 * a * (1 - over), 0, l.s * over * (k > 0 ? .85 : .45 + sin(t * 9) * .12)); l.knee.rotation.x = clamp(-cos(p)) * a + (k > 0 ? 0 : over * l.s * .7);
      }
      beat.visible = k > .08; beat.scale.setScalar(.6 + (1 - k) * 1.3); beat.rotation.y = -k * 3;
    };
  });

  /* ---------- 7. the Mad King's Board: a knight piece that hops about ---------- */
  critter('chess', 'Rogue Knight', { hp: 60, speed: 2.3, reach: 5, wind: .55, rest: 1.6, dmg: 14, r: .38, xp: 15, leaper: true, weave: true, colors: ['#fff4da', '#4a4260', '#c8485a'] }, (R, c) => {
    const rim = shade(c, .64), lite = tint(c, WHITE, .28), mane = c === '#c8485a' ? '#fff4da' : '#c8283a';
    const piece = R.joint(R.root);
    piece.add([...disc(0, .08, 0, .42, .16, c, 'stone'), ...disc(0, .2, 0, .36, .1, rim, 'stone'), ...disc(0, .29, 0, .3, .09, c, 'stone'), ...disc(0, .37, 0, .35, .07, GOLD, 'metal'), ...disc(0, .005, 0, .4, .02, '#3a8a54', 'cloth')]);
    const neck = R.joint(piece, 0, .4, -.06);
    neck.add([[0, .12, .02, .44, .26, .38, c, 'stone'], [0, .34, -.02, .38, .28, .34, c, 'stone', -.18], [0, .55, .0, .34, .26, .32, c, 'stone', .1], [0, .24, .19, .3, .34, .1, lite, 'stone', -.25], [0, .06, .2, .36, .1, .06, GOLD, 'metal', -.2]]);
    for (let k = 0; k < 6; k++) neck.add([[0, .12 + k * .12, -.22 - sin(k * .7) * .03, .12, .16 - (k > 3 ? .02 : 0), .16, mane, 'fur', -.5 - k * .1]]);
    const head = R.joint(neck, 0, .72, .05); head.scale.setScalar(1.2);
    head.add([[0, .04, .0, .38, .34, .34, c, 'stone'], [0, -.03, .24, .3, .25, .24, c, 'stone', .28], [0, -.13, .44, .27, .2, .2, lite, 'stone', .28], [0, -.09, .545, .22, .07, .02, rim], [-.075, -.11, .556, .06, .07, .02, DARK], [.075, -.11, .556, .06, .07, .02, DARK],
      [0, .2, -.02, .12, .1, .2, mane, 'fur'], [0, .2, .14, .1, .09, .14, mane, 'fur', .5]]);
    for (const s of [-1, 1]) {
      head.add([[s * .14, .27, -.06, .1, .2, .09, c, 'stone', -.2, 0, s * -.28], [s * .17, .4, -.09, .06, .1, .06, c, 'stone', -.2, 0, s * -.28], [s * .14, .27, -.008, .045, .12, .02, rim, 'plain', -.2, 0, s * -.28],
        [s * .2, .13, .1, .06, .06, .18, rim, 'stone', .25, 0, s * .22], [s * .195, .06, .11, .02, .11, .12, DARK]]).glow([[s * .208, .06, .12, .014, .08, .09, '#ff4a2a'], [s * .212, .075, .14, .012, .03, .03, '#fff0a0'], [s * .12, .085, .175, .07, .045, .012, '#ff4a2a']]);
    }
    for (const s of [-1, 1]) { eye(head, s * .105, .075, .2, .11, '#c8183a', '#fff2a0', -s * .12); head.add([[s * .11, .15, .205, .15, .045, .05, DARK, 'plain', 0, 0, s * .42]]); }
    const jaw = R.joint(head, 0, -.14, .1);
    jaw.add([[0, -.05, .2, .2, .08, .32, rim, 'stone', .26], [-.06, -.005, .32, .05, .07, .05, CREAM, 'bone'], [.06, -.005, .32, .05, .07, .05, CREAM, 'bone']]);
    const lance = R.joint(piece, .52, .66, .0);
    for (let k = 0; k < 8; k++) lance.add([[0, 0, -.42 + k * .17, .085 - k * .004, .085 - k * .004, .17, k % 2 ? CREAM : mane, 'wood']]);
    lance.add([[0, 0, 1.0, .12, .03, .18, '#dfe6f4', 'metal', 0, .785], [0, 0, 1.0, .03, .12, .18, '#dfe6f4', 'metal', .0], [0, 0, .06, .17, .17, .09, GOLD, 'metal'], [0, 0, -.14, .12, .13, .13, c, 'stone'], [0, .1, .84, .02, .14, .2, mane, 'cloth']]);
    const shield = R.joint(piece, -.5, .62, .1);
    shield.add([[0, .05, 0, .09, .34, .34, mane, 'metal'], [0, -.17, 0, .085, .12, .22, mane, 'metal'], [-.05, .05, 0, .03, .29, .29, GOLD, 'metal'], [-.072, .11, .07, .02, .13, .13, c], [-.072, -.02, -.07, .02, .13, .13, c], [-.072, .11, -.07, .02, .13, .13, DARK], [-.072, -.02, .07, .02, .13, .13, DARK], [.08, 0, 0, .1, .13, .13, c, 'stone']]);
    return (m, t) => {
      const a = m.moving, hop = abs(sin(m.gait * 1.3)), air = m.leap > 0, land = 1 - hop;
      piece.position.set(0, hop * .34 * a, swing(m, 0, -.16, .28));
      piece.rotation.set(air ? .3 : swing(m, hop * .14 * a, -.02, .24), 0, sin(m.gait * 1.3) * .12 * a + (a < .5 ? sin(t * 1.5 + m.id) * .02 : 0));
      piece.scale.set(1 + land * .06 * a + swing(m, 0, .09, -.05), 1 - land * .1 * a - swing(m, 0, .08, -.07), 1 + land * .06 * a + swing(m, 0, .09, -.05));
      const toss = a < .3 && m.wind <= 0 && m.strike <= 0 ? clamp(sin(t * 1.15 + m.id) * 4 - 3) : 0;    // an impatient snort
      neck.rotation.x = air ? .35 : swing(m, sin(t * 1.8 + m.id) * .07 - toss * .4, -.2, .42);
      head.rotation.set(air ? -.2 : swing(m, sin(t * 2.4 + m.id) * .06, .3, .2), sin(t * .9 + m.id) * .3 * (1 - a), sin(t * 1.3 + m.id) * .05);
      jaw.rotation.x = swing(m, clamp(sin(t * .8 + m.id * 3) * 4 - 3) * .45, .55, .05);
      lance.position.set(.52 + swing(m, 0, .04, -.1), .66 + sin(t * 3 + m.id) * .05 + swing(m, 0, .3, 0), swing(m, 0, -.3, .5));
      lance.rotation.set(air ? .25 : swing(m, -.5 + a * .4, -1.4, .2), swing(m, .06, .1, -.14), 0);
      shield.position.y = .62 + sin(t * 3 + m.id + 2) * .05; shield.position.z = swing(m, .1, -.08, .22); shield.rotation.y = swing(m, -.25, -.55, .1) + sin(t * 1.4) * .08;
    };
  });

  /* ---------- 8. the Toybox: chattering teeth on big feet ---------- */
  critter('toybox', 'Chatterjaws', { hp: 50, speed: 2.4, reach: 7, wind: .75, rest: 2, dmg: 16, r: .42, xp: 15, charge: true, colors: ['#e0342e', '#ea3a90', '#3478e0'] }, (R, c) => {
    const gum = c, deep = shade(c, .62), tooth = '#fffaf0', brass = '#ffc62e';
    const hips = R.joint(R.root, 0, .28, 0);
    hips.add([[0, 0, -.06, .5, .14, .4, deep, 'plain'], [0, .06, -.3, .34, .3, .14, IRON, 'metal']]);
    const lower = R.joint(hips, 0, .16, -.3);
    lower.add([[0, -.02, .34, .86, .2, .64, gum], [0, -.02, .69, .66, .2, .08, gum], [0, -.14, .34, .7, .08, .52, deep], [0, .09, .28, .6, .02, .48, '#7a1028'], [0, .11, .26, .26, .05, .4, '#ff6a8a', 'scale']]);
    for (let k = -2; k <= 2; k++) lower.add([[k * .128, .17 - abs(k) * .008, .66 - abs(k) * .025, .11, .18, .09, tooth, 'bone']]);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) lower.add([[s * .36, .15, .46 - k * .15, .09, .14 - k * .014, .12, tooth, 'bone']]);
    const upper = R.joint(hips, 0, .34, -.3);
    upper.add([[0, .16, .34, .86, .22, .64, gum], [0, .16, .69, .66, .22, .08, gum], [0, .3, .3, .7, .08, .48, gum], [0, .36, .24, .46, .06, .3, shade(gum, 1.18)], [0, .045, .28, .6, .02, .48, '#7a1028']]);
    for (let k = -2; k <= 2; k++) upper.add([[k * .128, -.02 + abs(k) * .008, .66 - abs(k) * .025, .11, .18, .09, tooth, 'bone']]);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) upper.add([[s * .36, .0, .46 - k * .15, .09, .14 - k * .014, .12, tooth, 'bone']]);
    for (const s of [-1, 1]) upper.add([[s * .24, .38, .42, .11, .12, .11, IRON, 'metal']]);
    const eyes = [-1, 1].map(s => {
      const e = R.joint(upper, s * .24, .56, .46);
      e.add(lump(0, 0, 0, .34, .34, .28, WHITE)); e.add([[0, .185, .02, .28, .06, .2, deep, 'plain', 0, 0, s * .2]]);
      const p = R.joint(e, 0, 0, .15); p.add([[0, 0, 0, .13, .14, .02, DARK]]).glow([[-.028, .034, .014, .042, .042, .01, WHITE]]);
      return { e, p, s };
    });
    const key = R.joint(hips, 0, .2, -.4);
    key.add([[0, 0, -.1, .1, .1, .24, brass, 'metal'], [-.19, 0, -.22, .24, .32, .07, brass, 'metal'], [.19, 0, -.22, .24, .32, .07, brass, 'metal'], [-.19, 0, -.262, .1, .14, .02, deep], [.19, 0, -.262, .1, .14, .02, deep]]);
    const feet = [-1, 1].map(s => {
      const hip = R.joint(hips, s * .24, -.02, .02), foot = R.joint(hip, s * .03, -.16, 0);
      hip.add([[0, -.08, 0, .11, .18, .11, IRON, 'metal'], [0, -.08, 0, .15, .04, .15, IRON, 'metal']]);
      foot.add([[0, -.04, .08, .28, .12, .4, '#ff9a1f'], [0, .03, .02, .2, .08, .2, '#ff9a1f'], [0, -.05, .3, .24, .1, .08, '#ffb84a'], [-.07, -.04, .345, .02, .08, .02, shade('#ff9a1f', .6)], [.07, -.04, .345, .02, .08, .02, shade('#ff9a1f', .6)]]);
      return { hip, foot };
    });
    return (m, t) => {
      const zoom = m.charging > 0, a = zoom ? 1 : m.moving, g = m.gait * (zoom ? 3.6 : 2.6), w = ease(clamp(m.wind));
      feet.forEach((f, k) => { const p = g + k * PI; f.hip.rotation.x = sin(p) * .8 * a + w * (k ? .3 : -.3); f.foot.rotation.x = -f.hip.rotation.x * .7 + clamp(cos(p)) * .4 * a; });
      hips.position.set(sin(t * 60) * .035 * w, .34 + abs(sin(g)) * .08 * a - w * .06, swing(m, 0, -.14, .1));
      hips.rotation.set(zoom ? .12 : -w * .25, 0, sin(g) * .13 * a);
      const burst = clamp(sin(t * 1.3 + m.id) * 4 - 2.4), chat = zoom ? abs(sin(t * 34)) : a > .3 ? abs(sin(g * 2)) * .6 : burst * abs(sin(t * 26));
      upper.rotation.x = zoom ? -chat * .75 : swing(m, -.14 - chat * .34, -.82 - sin(t * 40) * .05, .03);
      lower.rotation.x = zoom ? chat * .15 : swing(m, chat * .06, .22, -.02);
      for (const q of eyes) {
        q.e.rotation.set(sin(g * 2 + q.s) * .15 * a, 0, sin(t * 3 + q.s + m.id) * .07 * q.s); q.e.position.y = .56 + abs(sin(g + q.s)) * .05 * a + w * .05; q.e.scale.setScalar(1 + w * .14);
        q.p.position.set(w > .1 || zoom ? -q.s * .04 : sin(t * 1.7 + q.s * 2 + m.id) * .07, w > .1 || zoom ? -.01 : cos(t * 2.3 + q.s + m.id) * .06, .15);
      }
      key.rotation.z = t * (zoom ? 24 : 1.6 + a * 5) + w * 18;
    };
  });

  /* ---------- 9. the Library That Bites: a flying, snapping book ---------- */
  critter('library', 'Snaptome', { hp: 30, speed: 3.4, reach: 1.3, wind: .4, rest: 1, dmg: 9, r: .32, xp: 9, weave: true, colors: ['#a82c40', '#2a6a92', '#4a8a3a'] }, (R, c) => {
    const page = '#f4ead0', edge = '#d8c8a0', ink = '#3a2a3a', deep = shade(c, .65);
    const body = R.joint(R.root, 0, 1.02, 0);
    body.add([[0, 0, -.42, .84, .26, .12, c, 'cloth'], [0, 0, -.49, .7, .18, .05, deep, 'cloth'], [-.22, 0, -.522, .06, .2, .02, GOLD, 'metal'], [.22, 0, -.522, .06, .2, .02, GOLD, 'metal']]);
    const half = (side) => {
      const j = R.joint(body, 0, side * .07, -.38), s = side;
      j.add([[0, s * .1, .38, .9, .09, .8, c, 'cloth'], [0, s * .02, .37, .8, .09, .72, page, 'cloth'], [0, s * .02, .735, .8, .02, .012, edge], [-.405, s * .02, .37, .012, .02, .72, edge], [.405, s * .02, .37, .012, .02, .72, edge]]);
      for (const x of [-.41, .41]) for (const z of [.05, .72]) j.add([[x, s * .112, z, .14, .09, .14, GOLD, 'metal']]);
      for (let k = -3; k <= 3; k++) j.add([[k * .105, s * -.06, .7 - (k % 2) * .015, .065, .1 + abs(k % 2) * .06, .055, WHITE, 'bone']]);
      for (const x of [-.37, .37]) for (let k = 0; k < 3; k++) j.add([[x, s * -.05, .54 - k * .17, .05, .09, .07, WHITE, 'bone']]);
      return j;
    };
    const top = half(1), bottom = half(-1);
    top.add([[0, .152, .4, .56, .016, .56, deep, 'cloth'], [0, .165, .12, .34, .012, .035, GOLD, 'metal'], [0, .165, .68, .34, .012, .035, GOLD, 'metal']]);
    for (let k = -2; k <= 2; k++) top.add([[k * .14, -.028, .3, .09, .008, .02, ink], [k * .14, -.028, .45, .07, .008, .02, ink]]);
    const orb = R.joint(top, 0, .2, .44);
    orb.add([...disc(0, -.005, 0, .24, .09, GOLD, 'metal'), ...disc(0, .05, 0, .185, .06, '#fff4c0')]);
    const iris = R.joint(orb, 0, .085, .02); iris.glow([[0, 0, 0, .2, .02, .2, '#ff8a1f'], [0, .006, 0, .075, .022, .17, DARK], [-.07, .02, -.06, .045, .012, .045, WHITE]]);
    const brow = R.joint(top, 0, .26, .2); brow.add([[-.15, 0, .02, .28, .07, .09, ink, 'fur', 0, .35], [.15, 0, .02, .28, .07, .09, ink, 'fur', 0, -.35]]);
    orb.add([[0, -.1, -.03, .12, .16, .12, deep, 'cloth'], [0, -.23, -.04, .09, .16, .09, deep, 'cloth']]);
    const tongue = R.joint(body, 0, -.05, -.2), mid = R.joint(tongue, 0, 0, .36), end = R.joint(mid, 0, 0, .3);
    tongue.add([[0, 0, .18, .16, .035, .38, '#ff3a6a', 'cloth']]); mid.add([[0, 0, .15, .15, .032, .31, '#ff3a6a', 'cloth']]); end.add([[0, 0, .1, .14, .03, .2, '#ff5a80', 'cloth'], [-.05, 0, .25, .05, .03, .11, '#ff5a80', 'cloth'], [.05, 0, .25, .05, .03, .11, '#ff5a80', 'cloth']]);
    const wings = [-1, 1].map(s => {
      const root = R.joint(body, s * .46, 0, -.12);
      const sheets = [0, 1, 2].map(k => { const j = R.joint(root, 0, .04 - k * .045, -k * .12); j.add([[s * .28, 0, 0, .58 - k * .1, .022, .24, k === 1 ? edge : WHITE, 'cloth'], [s * .28, .014, .03, .36 - k * .07, .008, .025, ink], [s * .25, .014, -.05, .3 - k * .06, .008, .025, ink]]); return j; });
      return { root, sheets, s };
    });
    const loose = R.joint(body);
    ring(4, (x, z, a, k) => loose.add([[x * .85, k * .16 - .3, z * .85 - .1, .14, .18, .015, page, 'cloth', .4 + k, a, k]]));
    return (m, t) => {
      const a = m.moving, f = sin(t * (11 + m.wind * 10) + m.id), float = sin(t * 3.2 + m.id);
      body.position.set(sin(t * 1.4 + m.id) * .08, 1.02 + float * .11 - f * .03 + swing(m, 0, .28, -.28), swing(m, 0, -.28, .45));
      body.rotation.set(swing(m, .12 + a * .14, -.3, .38), sin(t * .9 + m.id) * .12 * (1 - a), sin(t * 2.1 + m.id) * .07);
      const chat = clamp(sin(t * 1.7 + m.id) * 4 - 2) * abs(sin(t * 17));
      top.rotation.x = swing(m, -.4 - float * .08 - chat * .3, -1.0, .0);
      bottom.rotation.x = swing(m, .22 + float * .05, .62, .0);
      tongue.rotation.x = swing(m, .08, -.1, .02); tongue.scale.z = swing(m, 1, .65, 1.15);
      mid.rotation.x = .12 + sin(t * 4.4 + m.id) * .2; end.rotation.x = .2 + sin(t * 4.4 + m.id - 1.2) * .34; mid.rotation.y = sin(t * 2.6 + m.id) * .2;
      iris.position.x = sin(t * 1.3 + m.id) * .06 * (m.wind > 0 ? 0 : 1); orb.scale.setScalar(1 + ease(clamp(m.wind)) * .25); const pop = swing(m, 0, 1, 0); orb.position.set(0, .2 + pop * .26, .44 + pop * .3); orb.rotation.x = pop * .9;
      brow.rotation.x = swing(m, -.1 + float * .05, .35, .1); brow.position.z = swing(m, .2, .26, .22);
      for (const w of wings) w.sheets.forEach((j, k) => { j.rotation.z = w.s * (sin(t * (11 + m.wind * 10) + m.id - k * .9) * .55 + .12 - k * .12); j.rotation.y = w.s * (k * .2 + swing(m, 0, .35, -.4)); });
      loose.rotation.y = t * 1.8 + m.id;
    };
  });

  /* ---------- 10. the Last Lighthouse: an anglerfish carrying a lantern ---------- */
  critter('lighthouse', 'Lantern Angler', { hp: 62, speed: 2.1, reach: 1.6, wind: .65, rest: 1.3, dmg: 15, r: .44, xp: 16, colors: ['#3a8ac0', '#8062c0', '#2fa084'] }, (R, c) => {
    const pale = tint(c, '#e8f4e0', .5), deep = shade(c, .6), fin = tint(c, '#ff8a5a', .45), lamp = '#fff2a8';
    const body = R.joint(R.root, 0, .66, 0);
    body.add([...lump(0, .08, -.04, .92, .74, .8, c, 'scale'), [0, -.18, .02, .74, .22, .7, pale, 'scale'], [0, .08, -.46, .48, .42, .18, c, 'scale'], [0, .06, -.6, .3, .26, .16, deep, 'scale'], [0, .1, .36, .66, .18, .08, '#4a0a20']]);
    body.add([[0, .25, .42, .74, .18, .13, c, 'scale'], [0, .34, .36, .66, .1, .16, deep, 'scale']]);
    for (let k = -3; k <= 3; k++) body.add([[k * .095, .11 + (k % 2) * .02, .47 - abs(k) * .012, .045, .13 + (k % 2 ? 0 : .06), .045, CREAM, 'bone']]);
    for (const s of [-1, 1]) {
      body.add([[s * .29, .47, .28, .26, .24, .2, deep, 'scale'], [s * .29, .62, .3, .3, .07, .2, c, 'scale', 0, 0, s * -.34]]);
      eye(body, s * .28, .47, .39, .17, DARK, '#ffe86a', -s * .12);
      body.glow([[s * .462, .1, .02, .012, .08, .08, lamp], [s * .462, .04, -.18, .012, .06, .06, lamp], [s * .462, .14, -.3, .012, .05, .05, lamp]]);
    }
    for (let k = 0; k < 4; k++) body.add([[0, .52 - k * .05, -.06 - k * .14, .06, .26 - k * .03, .09, deep, 'bone', -.55], [0, .46 - k * .05, -.13 - k * .14, .025, .2 - k * .02, .12, fin, 'cloth', -.55]]);
    const jaw = R.joint(body, 0, -.1, .06);
    jaw.add([[0, -.14, .26, .86, .17, .54, c, 'scale'], [0, -.23, .22, .68, .08, .44, deep, 'scale'], [0, -.045, .24, .7, .03, .44, '#8a1a34'], [0, -.11, .55, .8, .18, .09, pale, 'scale']]);
    for (let k = -3; k <= 3; k++) jaw.add([[k * .112, .04 + abs(k % 2) * .03, .55 - abs(k) * .006, .05, .15 + (abs(k) === 2 ? .13 : 0), .05, CREAM, 'bone', 0, 0, k * -.05]]);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) jaw.add([[s * .38, .0, .42 - k * .14, .045, .1, .045, CREAM, 'bone']]);
    // the lure: a stalk arching forward, a little lighthouse lamp on the end
    const s1 = R.joint(body, 0, .45, .06), s2 = R.joint(s1, 0, .52, 0), lure = R.joint(s2, 0, .1, .34);
    s1.add([[0, .13, 0, .11, .32, .11, deep, 'scale'], [0, .39, 0, .08, .3, .08, c, 'scale']]);
    s2.add([[0, .05, .07, .08, .08, .2, c, 'scale', -.55], [0, .11, .23, .06, .06, .2, c, 'scale']]);
    lure.glow([[0, .045, 0, .08, .08, .08, WHITE, 'plain', .785, .785]]); lure.add([[0, -.06, 0, .24, .05, .24, '#e04a3a', 'roof'], [0, -.02, 0, .15, .05, .15, '#e04a3a', 'roof'], [0, -.34, 0, .26, .05, .26, '#2a3040', 'metal']]);
    for (const [x, z] of [[-.1, -.1], [.1, -.1], [-.1, .1], [.1, .1]]) lure.add([[x, -.2, z, .035, .24, .035, '#2a3040', 'metal']]);
    lure.glow([[0, -.2, 0, .17, .21, .17, lamp], [0, -.2, 0, .14, .19, .14, '#ffd23d', 'plain', 0, .785]]);
    const flare = R.joint(lure, 0, -.2, 0);
    ring(8, (x, y, a, k) => flare.glow([[x * .3, y * .3, 0, .035, k % 2 ? .1 : .18, .025, lamp, 'plain', 0, 0, -a]]));
    const fins = [-1, 1].map(s => { const j = R.joint(body, s * .46, -.02, -.08); j.add([[s * .14, .04, -.04, .26, .05, .24, fin, 'cloth', 0, 0, s * .2], [s * .29, .08, -.08, .12, .04, .2, fin, 'cloth', 0, 0, s * .3], [s * .13, .07, .07, .28, .04, .04, deep, 'bone', 0, 0, s * .2]]); return j; });
    const tail = R.joint(body, 0, .08, -.66);
    tail.add([[0, 0, -.1, .14, .16, .22, deep, 'scale'], [0, .16, -.26, .05, .28, .2, fin, 'cloth', .6], [0, -.14, -.26, .05, .24, .2, fin, 'cloth', -.6], [0, .0, -.24, .045, .14, .16, fin, 'cloth']]);
    const legs = [-1, 1].map(s => {
      const hip = R.joint(body, s * .3, -.3, .02), foot = R.joint(hip, s * .06, -.2, 0);
      hip.add([[s * .03, -.1, 0, .17, .24, .18, deep, 'scale', 0, 0, s * .28]]);
      foot.add([[0, -.1, .08, .28, .1, .3, fin, 'cloth'], [-.1, -.11, .27, .06, .07, .13, fin, 'cloth'], [0, -.11, .29, .06, .07, .15, fin, 'cloth'], [.1, -.11, .27, .06, .07, .13, fin, 'cloth']]);
      return { hip, foot };
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.3, w = ease(clamp(m.wind));
      legs.forEach((l, k) => { const p = g + k * PI; l.hip.rotation.x = sin(p) * .7 * a; l.foot.rotation.x = -l.hip.rotation.x + clamp(cos(p)) * .5 * a; });
      body.position.set(0, .66 + abs(sin(g)) * .07 * a + sin(t * 2.4 + m.id) * .018, swing(m, 0, -.24, .38));
      body.rotation.set(swing(m, 0, -.3, .06), sin(g) * .1 * a, sin(g) * .11 * a);
      jaw.rotation.x = swing(m, .06 + abs(sin(t * 1.5 + m.id)) * .12, .8, -.12);
      s1.rotation.set(swing(m, sin(t * 2 + m.id) * .12 - .04, -.45, .6), 0, sin(t * 1.4 + m.id) * .16);
      s2.rotation.x = swing(m, sin(t * 2 + m.id - 1) * .16 + sin(g * 2) * .14 * a, -.25, .4);
      lure.rotation.x = -s1.rotation.x - s2.rotation.x; lure.rotation.z = -s1.rotation.z + sin(t * 3 + m.id) * .12;
      lure.scale.setScalar(1 + sin(t * 6 + m.id) * .03 + w * .4); flare.visible = m.wind > .1 || m.strike > .5 || sin(t * 2 + m.id) > .85; flare.rotation.z = t * 3; flare.scale.setScalar(.8 + w * .7 + sin(t * 18) * .1 * w);
      fins.forEach((f, k) => f.rotation.z = (k ? 1 : -1) * (sin(t * 3.4 + m.id) * .3 + w * .6)); tail.rotation.y = sin(t * 3 + g) * (.25 + a * .2);
    };
  });

  /* ---------- 11. the Quiet Moon: a snail driving a flying saucer ---------- */
  critter('moon', 'Saucer Snail', { hp: 40, speed: 1.6, reach: 9, wind: .85, rest: 2, dmg: 11, r: .42, xp: 14, ranged: '#8affc8', colors: ['#8ad86a', '#ff8ac8', '#6ab0ff'] }, (R, c) => {
    const pale = tint(c, WHITE, .45), deep = shade(c, .65), hull = '#c8ccdc', ray = '#8affc8';
    const slug = R.joint(R.root);
    const tail = [R.joint(slug, 0, 0, -.1), null]; tail[1] = R.joint(tail[0], 0, 0, -.3);
    tail[0].add([[0, .1, -.16, .4, .18, .34, c, 'scale'], [0, .02, -.16, .48, .05, .34, pale]]);
    tail[1].add([[0, .08, -.12, .28, .13, .24, c, 'scale'], [0, .02, -.12, .34, .045, .26, pale], [0, .06, -.3, .14, .09, .16, c, 'scale'], [0, .09, -.42, .07, .07, .1, deep, 'scale']]);
    slug.add([[0, .12, .14, .46, .22, .56, c, 'scale'], [0, .02, .14, .56, .06, .66, pale], [0, .26, -.06, .34, .14, .36, deep, 'scale']]);
    const front = R.joint(slug, 0, .14, .42); front.scale.setScalar(1.14);
    front.add([...lump(0, .2, .06, .46, .42, .34, c, 'scale'), [0, .03, .04, .44, .2, .34, c, 'scale'], [0, .12, .23, .28, .22, .03, pale]]);
    front.add([[0, .13, .25, .2, .06, .02, '#4a1028'], [-.05, .14, .262, .045, .05, .012, WHITE], [.05, .14, .262, .045, .05, .012, WHITE], [-.15, .17, .235, .07, .045, .012, '#ff7aa0'], [.15, .17, .235, .07, .045, .012, '#ff7aa0']]);
    const stalks = [-1, 1].map(s => {
      const j = R.joint(front, s * .13, .38, .1), ball = R.joint(j, s * .06, .34, .02);
      j.add([[s * .03, .15, .01, .075, .34, .075, c, 'scale', 0, 0, s * -.2]]);
      ball.add(lump(0, 0, 0, .21, .21, .19, pale)); eye(ball, 0, 0, .11, .14, DARK, WHITE);
      return { j, ball, s };
    });
    const orb = R.joint(front, 0, .5, .42);
    orb.glow([...lump(0, 0, 0, .18, .18, .18, ray), [0, 0, 0, .34, .03, .03, WHITE], [0, 0, 0, .03, .34, .03, WHITE], [0, 0, 0, .1, .1, .2, WHITE]]);
    const ufo = R.joint(slug, 0, .5, -.18), disk = R.joint(ufo), lamps = R.joint(ufo);
    disk.add([...disc(0, -.04, 0, .34, .09, shade(hull, .6), 'metal'), ...disc(0, .05, 0, .53, .1, hull, 'metal'), ...disc(0, .14, 0, .37, .09, shade(hull, .88), 'metal'), ...disc(0, -.12, 0, .18, .09, shade(hull, .45), 'metal')]);
    ring(10, (x, z, a, k) => lamps.glow([[x * .5, .06, z * .5, .1, .07, .06, ['#ff5a8a', '#ffe23a', '#5ad8ff', ray, '#ffffff'][k % 5], 'plain', 0, a]]));
    ufo.add([...disc(0, .2, 0, .25, .05, IRON, 'metal')]);
    ufo.glow([...disc(0, .26, 0, .21, .1, '#7ad8ff'), ...disc(0, .34, 0, .16, .08, '#a8ecff'), ...disc(0, .4, 0, .08, .05, '#e0fcff'), [-.1, .37, .08, .08, .03, .06, WHITE]]);
    ufo.add([[0, .5, -.04, .025, .19, .025, IRON, 'metal']]).glow([[0, .62, -.04, .07, .07, .07, '#ff5a5a', 'plain', .785, .785]]);
    const under = R.joint(ufo, 0, -.2, 0); under.glow([...disc(0, 0, 0, .14, .03, ray)]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 3, w = ease(clamp(m.wind)), hover = m.wind > 0 || m.strike > 0;
      const inch = sin(g) * a;
      front.position.z = .42 + inch * .07 + swing(m, 0, -.1, .16); front.scale.set(1.14 - inch * .05, 1.14 + inch * .08, 1.14);
      front.rotation.set(swing(m, sin(t * 1.3 + m.id) * .04, -.32, .3), sin(t * .8 + m.id) * .15 * (1 - a), 0);
      tail[0].position.z = -.1 - inch * .06; tail[0].rotation.y = sin(g * .5) * .12 * a + sin(t * 1.5 + m.id) * .05; tail[1].rotation.y = sin(g * .5 - 1.2) * .2 * a + sin(t * 1.5 + m.id - 1) * .12;
      for (const q of stalks) { q.j.rotation.set(swing(m, sin(t * 2.2 + q.s * 2 + m.id) * .18 - a * .15, .3, -.3), 0, swing(m, q.s * -.05 + sin(t * 1.6 + q.s + m.id) * .14, q.s * -.2, q.s * -.55)); q.ball.rotation.set(-q.j.rotation.x * .5, 0, -q.j.rotation.z * .5); }
      ufo.position.set(0, .54 + sin(t * 2.6 + m.id) * .035 + swing(m, 0, .34, .1), swing(m, -.18, -.24, -.3));
      ufo.rotation.set(swing(m, -.12, -.3, .25) + sin(t * 1.9 + m.id) * .04, 0, sin(t * 2.3 + m.id) * .07 + inch * .05);
      disk.rotation.y = t * .6 + w * 10; lamps.rotation.y = t * (hover ? 9 : 1.6) + m.id;
      under.visible = hover; under.scale.setScalar(1 + sin(t * 25) * .25 + w * .5);
      orb.visible = m.wind > .05 || m.strike > .55; orb.scale.setScalar(m.strike > 0 ? 1.5 * m.strike : .2 + w * .95 + sin(t * 30) * .07 * w); orb.rotation.z = t * 7; orb.position.z = .42 + (m.strike > 0 ? (1 - m.strike) * .8 : 0);
    };
  });

  /* ---------- 12. Graveyard of Giant Blades: a greatsword with nobody left to hold it ---------- */
  critter('blades', 'Orphan Blade', { hp: 75, speed: 2.4, reach: 1.9, wind: .7, rest: 1.3, dmg: 18, r: .34, xp: 18, guard: true, colors: ['#ff3a6a', '#9a5cff', '#2ac8ff'] }, (R, c) => {
    const steel = '#c4c8dc', dull = '#8a8ea6', leather = '#4a2a2a', rag = shade(c, .5);
    const float = R.joint(R.root, 0, 1.36, 0), sword = R.joint(float); sword.scale.set(1.18, 1.18, 1.18);
    // the blade hangs point-down from the guard
    sword.add([[0, -.48, 0, .42, .72, .09, steel, 'metal'], [0, -.9, 0, .33, .14, .085, steel, 'metal'], [0, -1.0, 0, .22, .09, .08, steel, 'metal'], [0, -1.08, 0, .1, .09, .07, steel, 'metal'],
      [-.215, -.46, 0, .035, .66, .05, WHITE, 'metal'], [.215, -.3, 0, .035, .32, .05, WHITE, 'metal'], [.215, -.72, 0, .035, .24, .05, WHITE, 'metal'], [.17, -.53, .0, .09, .1, .1, dull, 'crack', 0, 0, .7], [0, -.56, 0, .11, .66, .1, dull, 'crack']]);
    for (let k = 0; k < 4; k++) sword.glow([[0, -.32 - k * .16, .056, .05, .09, .012, c], [0, -.32 - k * .16, -.056, .05, .09, .012, c], [k % 2 ? .03 : -.03, -.33 - k * .16, .058, .055, .03, .012, c]]);
    sword.add([[0, -.04, 0, .7, .17, .17, GOLD, 'metal'], [0, -.16, 0, .38, .1, .13, GOLD, 'metal']]);
    for (const s of [-1, 1]) sword.add([[s * .41, .0, 0, .15, .17, .15, GOLD, 'metal', 0, 0, s * .45], [s * .49, .12, 0, .11, .15, .11, GOLD, 'metal', 0, 0, s * .1], [s * .46, .23, 0, .08, .08, .08, shade(GOLD, 1.2), 'metal']]);
    // the eye in the crossguard
    sword.add([...lump(0, -.02, .02, .46, .4, .22, GOLD, 'metal'), [0, -.02, .133, .34, .26, .02, DARK]]);
    const iris = R.joint(sword, 0, -.02, .15); iris.glow([[0, 0, 0, .22, .2, .014, WHITE], [0, 0, .01, .14, .17, .012, c], [0, 0, .02, .045, .14, .01, DARK], [-.05, .05, .028, .045, .045, .008, WHITE]]);
    const lid = R.joint(sword, 0, .12, .135); lid.add([[0, -.04, .016, .38, .08, .05, shade(GOLD, .75), 'metal']]);
    for (let k = 0; k < 4; k++) sword.add([[0, .09 + k * .085, 0, k % 2 ? .12 : .1, .085, k % 2 ? .12 : .1, leather, 'cloth', 0, k * .4]]);
    sword.add([[0, .48, 0, .2, .17, .16, GOLD, 'metal'], [0, .48, 0, .2, .17, .15, GOLD, 'metal', 0, 0, .785]]).glow([[0, .48, .09, .1, .1, .02, c, 'plain', 0, 0, .785], [0, .48, -.09, .1, .1, .02, c, 'plain', 0, 0, .785]]);
    const rags = [-1, 1].map(s => {
      const a = R.joint(sword, s * .24, -.08, -.1), b = R.joint(a, 0, -.34, 0);
      a.add([[s * .04, -.17, 0, .2, .36, .035, c, 'cloth', 0, 0, s * .15]]);
      b.add([[s * .08, -.12, 0, .17, .26, .03, rag, 'cloth', 0, 0, s * .2], [s * .06, -.3, 0, .06, .14, .025, rag, 'cloth', 0, 0, s * .2], [s * .16, -.28, 0, .05, .1, .025, rag, 'cloth', 0, 0, s * .3]]);
      return { a, b, s };
    });
    // two empty gauntlets still looking after it
    const hands = [-1, 1].map(s => {
      const j = R.joint(float, s * .6, -.26, .1);
      j.add([[0, .12, -.02, .23, .17, .22, dull, 'metal'], [0, .22, -.02, .28, .06, .27, IRON, 'metal'], [0, -.04, 0, .2, .17, .2, IRON, 'metal'], [s * -.11, -.03, .07, .08, .08, .12, IRON, 'metal']]);
      for (let k = 0; k < 3; k++) j.add([[-.065 + k * .065, -.15, .05, .055, .1, .09, dull, 'metal', -.3]]);
      j.glow([[0, .255, -.02, .17, .015, .16, c]]);
      return { j, s };
    });
    const wisp = R.joint(R.root, 0, .06, 0);
    ring(6, (x, z, a, k) => wisp.glow([[x * .34, (k % 3) * .05, z * .34, .06, .05 + (k % 2) * .05, .06, c, 'plain', 0, a]]));
    return (m, t) => {
      const a = m.moving, w = ease(clamp(m.wind)), bob = sin(t * 2.4 + m.id);
      float.position.set(0, 1.36 + bob * .07 + swing(m, 0, .24, -.42), swing(m, 0, -.25, .3));
      float.rotation.set(0, swing(m, sin(t * 1.1 + m.id) * .22 * (1 - a), .25, -.1), 0);
      sword.rotation.set(swing(m, sin(t * 1.7 + m.id) * .04 - .32 - a * .06, .3, -1.5), 0, swing(m, sin(t * 1.3 + m.id) * .07 + a * (.24 + sin(m.gait * 1.6) * .16), 2.75, .12));
      for (const q of rags) { q.a.rotation.set(a * .5 + sin(t * 3.4 + q.s + m.id) * .16 - sword.rotation.x * .6 + ease(clamp(m.wind)) * .4, 0, q.s * sin(t * 2.2 + m.id) * .1); q.b.rotation.x = a * .4 + sin(t * 4.2 + q.s - 1 + m.id) * .28; }
      iris.position.x = m.wind > 0 || m.strike > 0 ? 0 : sin(t * .9 + m.id) * .05; iris.scale.setScalar(1 + w * .3); lid.scale.y = m.wind > 0 ? .3 : sin(t * 1.9 + m.id * 3) > .96 ? 2.7 : 1;
      for (const q of hands) {
        const orbit = sin(t * 2 + q.s * 2 + m.id);
        q.j.position.set(q.s * swing(m, .72, .48, .38), swing(m, -.22 + orbit * .1, .55, -.25) + (q.s > 0 ? .06 : -.02), swing(m, .1 + sin(m.gait * 1.6 + (q.s > 0 ? PI : 0)) * .3 * a, -.4, .5));
        q.j.rotation.set(swing(m, orbit * .15 - .2, -2.4, -1.1), 0, q.s * swing(m, .15, -.2, .2));
      }
      wisp.rotation.y = -t * 2.2; wisp.scale.setScalar(1 + bob * .1 + w * .5);
    };
  });

  /* ---------- 13. the Walking Mountain: a ram with a peak on its back ---------- */
  critter('titanwalk', 'Cragram', { hp: 80, speed: 2.3, reach: 7, wind: .8, rest: 2.1, dmg: 18, r: .48, xp: 19, charge: true, colors: ['#e4dccb', '#b89a7a', '#8a94a8'] }, (R, c) => {
    // snow-bright fleece, a black face and golden curls: readable at any distance
    const wool = tint(c, WHITE, .5), shadow = shade(c, .82), black = '#241c28', rock = '#5a5468', gold = '#ffbe2e', amber = '#c87a18', snow = '#ffffff';
    const body = R.joint(R.root, 0, .66, 0);
    body.add([...lump(0, .02, .1, .7, .54, .56, wool, 'snow'), ...lump(0, -.02, -.3, .64, .5, .46, wool, 'snow')]);
    for (const s of [-1, 1]) body.add([...lump(s * .29, .04, .18, .3, .34, .32, wool, 'snow'), ...lump(s * .28, -.06, -.14, .28, .32, .34, shadow, 'snow'), ...lump(s * .24, .08, -.42, .3, .32, .28, wool, 'snow')]);
    // a little mountain, snow and all
    body.add([[0, .29, -.12, .56, .09, .58, '#4a9a3a', 'leaf'], [-.02, .42, -.15, .44, .2, .44, rock, 'stone', 0, .3], [.02, .59, -.15, .31, .18, .31, rock, 'stone', 0, .75], [0, .74, -.15, .2, .15, .2, shade(rock, 1.15), 'crack', 0, .2],
      [0, .84, -.15, .18, .1, .18, snow, 'snow', 0, .2], [0, .93, -.15, .1, .09, .1, snow, 'snow', 0, .7], [-.09, .75, -.07, .08, .12, .08, snow, 'snow'], [.1, .77, -.16, .07, .1, .08, snow, 'snow'], [.24, .37, .17, .06, .06, .06, '#ffd23d'], [-.21, .37, .18, .06, .06, .06, '#ff5ab0']]);
    const pine = R.joint(body, .25, .44, -.36);
    pine.add([[0, -.02, 0, .07, .16, .07, '#6a4428', 'bark'], [0, .12, 0, .3, .11, .3, '#1f6a3a', 'leaf'], [0, .24, 0, .22, .11, .22, '#2a8048', 'leaf', 0, .6], [0, .35, 0, .13, .12, .13, '#36955a', 'leaf'], [0, .43, 0, .06, .07, .06, snow, 'snow']]);
    const head = R.joint(body, 0, .2, .54);
    head.add([[0, .04, .08, .38, .38, .34, black, 'fur'], [0, -.08, .29, .3, .26, .2, black, 'fur'], [0, -.06, .4, .2, .13, .03, '#8a6a70'], [-.05, -.05, .418, .045, .055, .012, black], [.05, -.05, .418, .045, .055, .012, black],
      [0, -.17, .37, .18, .03, .02, '#e8c0a0'], ...lump(0, .28, .04, .34, .2, .26, wool, 'snow'), [0, .2, .245, .36, .06, .05, shadow, 'snow']]);
    for (const s of [-1, 1]) {
      // great curled horns, spiralling out to the sides where you can see them
      for (let k = 0; k < 12; k++) { const a = .5 - k * .52, r = .27 - k * .0155; head.add([[s * (.3 + cos(a) * r), .1 + sin(a) * r, .04 + k * .013, .15 - k * .006, .15 - k * .006, .17 - k * .007, k % 2 ? gold : amber, 'bone', 0, 0, s * a]]); }
      head.glow([[s * .11, .08, .255, .13, .11, .016, '#ffe23a']]); head.add([[s * .11, .08, .268, .1, .035, .01, black], [s * .12, .165, .262, .18, .05, .05, gold, 'bone', 0, 0, s * .36]]);
    }
    const beard = R.joint(head, 0, -.2, .3); beard.add([[0, -.07, 0, .16, .16, .09, wool, 'snow'], [0, -.19, -.01, .09, .12, .06, wool, 'snow']]);
    const tail = R.joint(body, 0, .12, -.56); tail.add(lump(0, .02, -.04, .2, .2, .16, wool, 'snow'));
    const legs = [[-.24, .3], [.24, .3], [-.22, -.38], [.22, -.38]].map(([x, z]) => {
      const hip = R.joint(body, x, -.16, z), knee = R.joint(hip, 0, -.23, 0);
      hip.add([[0, -.1, 0, .17, .3, .19, black, 'fur'], [0, .0, 0, .22, .14, .24, shadow, 'snow']]); knee.add([[0, -.08, 0, .13, .2, .14, black, 'fur'], [0, -.215, .03, .19, .12, .22, amber, 'bone']]);
      return { hip, knee };
    });
    return (m, t) => {
      const rush = m.charging > 0, a = rush ? 1 : m.moving, g = m.gait * (rush ? 3 : 2.4), w = ease(clamp(m.wind));
      legs.forEach((l, k) => {
        const p = g + (k < 2 ? 0 : rush ? 2.6 : PI) + (k % 2) * (rush ? .4 : PI);
        l.hip.rotation.x = sin(p) * .75 * a + (k === 0 ? w * (-.9 + sin(t * 20) * .6) : k === 1 ? w * .15 : -w * .3); l.knee.rotation.x = clamp(-cos(p)) * 1 * a + (k === 0 ? w * 1.1 : 0);
      });
      body.position.set(sin(t * 50) * .025 * w, .66 + abs(sin(g)) * .11 * a + sin(t * 2 + m.id) * .02 - w * .06, m.strike > 0 && !rush ? swing(m, 0, 0, .25) : -w * .14);
      body.rotation.set(w * .2 + (rush ? sin(g) * .14 : 0), 0, sin(g) * .07 * a);
      const graze = !rush && a < .3 && m.wind <= 0 && m.strike <= 0 ? ease(clamp(sin(t * .7 + m.id) * 3 - 1.8)) : 0;     // head down for a mouthful
      head.position.y = .2 - w * .22 - (rush ? .14 : 0) - graze * .26; head.rotation.set(rush ? .55 : m.strike > 0 ? swing(m, 0, .7, -.5) : w * .7 + graze * .55 + sin(t * 1.4 + m.id) * .07, sin(t * .8 + m.id) * .28 * (1 - a) * (1 - w) * (1 - graze), sin(g) * .1 * a);
      beard.rotation.x = sin(t * (graze ? 11 : 7) + m.id) * .14 * (1 - a) - a * .5; tail.rotation.y = sin(t * 9 + m.id) * .6; pine.rotation.z = sin(t * 1.7 + m.id) * .09 + sin(g * 2) * .16 * a; pine.rotation.x = -a * .14 + swing(m, 0, -.2, .35);
    };
  });

  /* ---------- 14. the Chocolate Works: a hollow bunny with a bite gone ---------- */
  critter('choco', 'Bitten Bunny', { hp: 42, speed: 2.8, reach: 5, wind: .45, rest: 1.5, dmg: 12, r: .34, xp: 12, leaper: true, colors: ['#ff3a7a', '#1ac0e8', '#3ad860'] }, (R, c) => {
    // dark chocolate, white icing on every top edge and a loud foil wrapper: brown floor or not, you see him
    const choc = '#48190c', milk = '#70331a', icing = '#fff4e4', inner = '#f0b078', foil = tint(c, WHITE, .12), crinkle = tint(c, WHITE, .6);
    const body = R.joint(R.root, 0, .44, 0);
    body.add([...lump(0, .08, -.06, .62, .6, .56, choc), ...lump(0, .24, .1, .46, .42, .38, choc), [0, .2, .29, .28, .26, .05, icing]]);
    // half unwrapped: the foil skirt, torn into points, and a ribbon
    body.add([...disc(0, -.08, -.04, .36, .27, foil, 'metal'), ...disc(0, -.08, -.04, .366, .06, icing, 'metal')]);
    ring(10, (x, z, a, k) => body.add([[x * .34, .09 + (k % 2) * .05, -.04 + z * .34, .15, .1 + (k % 2) * .11, .05, k % 2 ? foil : crinkle, 'metal', z * .3, a, 0]]));
    body.add([[0, .42, .29, .12, .12, .09, shade(c, .75), 'cloth'], [-.16, .43, .27, .21, .17, .07, foil, 'cloth', 0, 0, .25], [.16, .43, .27, .21, .17, .07, foil, 'cloth', 0, 0, -.25], [-.08, .28, .325, .08, .2, .03, foil, 'cloth', 0, 0, -.3], [.08, .28, .325, .08, .2, .03, foil, 'cloth', 0, 0, .3]]);
    const head = R.joint(body, 0, .58, .12); head.scale.setScalar(1.14);
    head.add([...lump(0, .08, .02, .56, .48, .44, milk), [-.17, -.01, .2, .2, .18, .1, icing], [.17, -.01, .2, .2, .18, .1, icing], [0, -.01, .25, .2, .16, .09, icing], [0, .055, .305, .11, .08, .035, '#ff5a90'], [0, -.115, .26, .2, .06, .02, choc],
      [-.052, -.165, .275, .095, .13, .04, WHITE, 'bone'], [.052, -.165, .275, .095, .13, .04, WHITE, 'bone']]);
    head.add([[0, .325, .02, .44, .06, .36, icing], [-.15, .27, .225, .09, .12, .03, icing], [.06, .29, .23, .07, .08, .03, icing], [.19, .25, .22, .08, .16, .03, icing], [-.27, .24, .0, .03, .18, .12, icing], [.27, .27, -.06, .03, .13, .12, icing]]);
    for (const s of [-1, 1]) { eye(head, s * .14, .16, .25, .15, '#d8143a', WHITE, -s * .1); head.add([[s * .15, .26, .275, .2, .055, .05, choc, 'plain', 0, 0, s * .42], [s * .3, -.02, .24, .24, .022, .022, icing, 'plain', 0, 0, s * .15], [s * .3, -.075, .24, .22, .022, .022, icing, 'plain', 0, 0, s * -.15]]); }
    const whole = R.joint(head, -.17, .32, -.02), bitten = R.joint(head, .18, .32, -.02);
    whole.add([[0, .18, 0, .22, .38, .12, milk], [-.01, .45, 0, .2, .2, .11, milk], [-.02, .6, 0, .13, .11, .1, icing], [0, .28, .07, .11, .44, .018, '#ff8ab8']]);
    // the other ear: somebody took a big bite, and he is hollow inside
    bitten.add([[0, .1, 0, .23, .22, .13, milk], [-.078, .28, 0, .075, .15, .13, milk], [.082, .23, 0, .065, .07, .13, milk], [0, .1, .072, .11, .16, .012, '#ff8ab8'], [.012, .217, 0, .15, .03, .136, inner], [-.035, .265, 0, .028, .09, .136, inner], [.07, .27, 0, .045, .016, .12, inner], [-.078, .36, 0, .07, .018, .12, inner], [.01, .235, .005, .075, .012, .09, '#1a0804']]);
    const crumb = R.joint(body, .36, .95, .1); crumb.add([[0, 0, 0, .08, .08, .08, milk, 'plain', .5, .5], [.12, -.13, .06, .055, .055, .055, inner, 'plain', .3, 1]]);
    const tail = R.joint(body, 0, .06, -.4); tail.add(lump(0, 0, -.02, .24, .24, .2, icing));
    const paws = [-1, 1].map(s => { const j = R.joint(body, s * .23, .22, .22); j.add([[0, -.12, .04, .15, .3, .15, milk, 'plain', -.3], [0, -.28, .1, .18, .12, .2, icing], [0, -.28, .203, .025, .1, .012, choc]]); return j; });
    const feet = [-1, 1].map(s => { const j = R.joint(body, s * .27, -.26, -.06); j.add([[0, -.02, .0, .22, .2, .26, choc], [0, -.11, .14, .23, .13, .46, milk], [0, -.11, .375, .17, .1, .025, icing], [0, -.175, .14, .2, .02, .42, choc]]); return j; });
    return (m, t) => {
      const a = m.moving, hop = abs(sin(m.gait * 1.5)) * a, air = m.leap > 0, w = ease(clamp(m.wind));
      body.position.set(0, .44 + hop * .34 - swing(m, 0, .1, -.05), swing(m, 0, -.14, .2));
      body.rotation.x = air ? .2 : swing(m, hop * .25 - .02, .24, -.14);
      body.scale.set(1 + w * .12, 1 - w * .15 + (air ? .12 : 0) + sin(t * 3.2 + m.id) * .02, 1 + w * .12);
      head.rotation.set(swing(m, sin(t * 5.5 + m.id) * .03 - .2, -.5, .1) - (air ? .3 : hop * .15), sin(t * .9 + m.id) * .3 * (1 - a) * (1 - w), sin(t * 1.4 + m.id) * .12);
      whole.rotation.set(air ? -1.1 : -w * .9 - hop * .6 + swing(m, 0, 0, .3), 0, .1 + sin(t * 2.2 + m.id) * .1 + clamp(sin(t * 1.1 + m.id) * 6 - 5) * .6);
      bitten.rotation.set(air ? -.9 : -w * .7 - hop * .4, 0, -.22 - sin(t * 2.6 + m.id) * .12 - w * .4);
      paws.forEach((p, k) => p.rotation.set(air ? -1.3 : swing(m, -hop * .8 + sin(t * 3 + k * 2) * .1, -.9, -1.2), 0, (k ? 1 : -1) * w * .35));
      feet.forEach((f, k) => { f.rotation.x = air ? .9 : hop * .7 - body.rotation.x - (k && !a && !m.wind ? abs(sin(t * 9)) * .45 * clamp(sin(t * 1.3 + m.id) * 4 - 3) : 0); });   // thumping a foot
      tail.rotation.y = sin(t * 10 + m.id) * .3; crumb.position.y = .95 - ((t * .7 + m.id) % 1) * .95; crumb.visible = m.wind <= 0;
    };
  });

  /* ---------- 15. the Frozen Charge: a penguin cavalry of one ---------- */
  critter('charge', 'Slidelancer', { hp: 55, speed: 2.2, reach: 7, wind: .75, rest: 2, dmg: 16, r: .36, xp: 15, charge: true, colors: ['#d8283a', '#2a54c8', '#e8922a'] }, (R, c) => {
    const coat = '#1e2a48', belly = '#f4f8ff', beak = '#ff9a1f', steel = '#8ab0d0', ice = '#c8f0ff';
    const waddle = R.joint(R.root), body = R.joint(waddle, 0, .42, 0), egg = R.joint(body, 0, -.3, 0);
    egg.add([...lump(0, .42, -.02, .68, .76, .56, coat, 'fur'), ...lump(0, .34, .09, .52, .6, .44, belly, 'snow'), [0, .12, -.29, .18, .12, .2, coat, 'fur', -.5]]);
    for (let k = 0; k < 3; k++) egg.add([[(k - 1) * .18, .15, .27 - abs(k - 1) * .04, .05, .1 + (k % 2) * .05, .05, ice, 'snow']]);
    const neck = R.joint(egg, 0, .74, 0);
    neck.add([...disc(0, .02, 0, .27, .11, c, 'cloth'), [0, .02, .0, .56, .05, .47, WHITE, 'cloth']]);
    const scarf = R.joint(neck, -.12, .02, -.24); scarf.add([[0, -.04, -.14, .17, .08, .3, c, 'cloth', -.25], [0, -.1, -.34, .15, .06, .14, c, 'cloth', -.5], [-.04, -.14, -.43, .04, .05, .07, WHITE], [.04, -.14, -.43, .04, .05, .07, WHITE]]);
    const head = R.joint(neck, 0, .26, .03);
    head.add([...lump(0, .02, -.01, .52, .46, .44, coat, 'fur'), [-.12, .01, .2, .2, .2, .05, belly, 'snow'], [.12, .01, .2, .2, .2, .05, belly, 'snow']]);
    for (const s of [-1, 1]) { eye(head, s * .12, .045, .235, .12, DARK, WHITE, -s * .08); head.add([[s * .13, .135, .25, .17, .045, .04, DARK, 'plain', 0, 0, s * .38]]); }
    const jaw = R.joint(head, 0, -.11, .2);
    head.add([[0, -.06, .27, .2, .09, .16, beak, 'bone'], [0, -.07, .39, .11, .06, .1, beak, 'bone']]); jaw.add([[0, -.02, .07, .16, .05, .15, shade(beak, .75), 'bone']]);
    // a frost-bitten war helm
    head.add([...disc(0, .21, -.05, .265, .08, steel, 'metal'), [0, .28, -.02, .4, .1, .36, steel, 'metal'], [0, .36, -.02, .26, .08, .24, shade(steel, 1.15), 'metal'], [0, .2, .26, .08, .12, .04, steel, 'metal'], [0, .44, -.02, .07, .1, .07, GOLD, 'metal'],
      [-.29, .1, -.02, .06, .18, .2, steel, 'metal'], [.29, .1, -.02, .06, .18, .2, steel, 'metal'], [-.15, .12, .235, .05, .09, .04, ice, 'snow'], [.19, .12, .22, .04, .06, .04, ice, 'snow']]);
    const plume = R.joint(head, 0, .5, -.04); plume.add([[0, .08, -.04, .11, .2, .2, c, 'fur', -.3], [0, .07, -.2, .1, .17, .2, c, 'fur', .2], [0, -.02, -.33, .08, .14, .16, shade(c, .8), 'fur', .7]]);
    const wings = [-1, 1].map(s => { const j = R.joint(egg, s * .34, .58, 0); j.add([[s * .05, -.19, .0, .09, .4, .24, coat, 'fur', 0, 0, s * .22], [s * .11, -.4, .0, .07, .14, .16, coat, 'fur', 0, 0, s * .3]]); return j; });
    const lance = R.joint(egg, .5, .34, .06);
    lance.add([[0, 0, .08, .085, .085, .86, '#8a5a34', 'wood'], [0, 0, -.36, .12, .12, .08, GOLD, 'metal'], [0, 0, .5, .24, .24, .07, GOLD, 'metal'], [0, 0, .62, .17, .17, .2, ice, 'snow', 0, 0, .785], [0, 0, .8, .12, .12, .22, ice, 'snow'], [0, 0, .98, .07, .07, .18, WHITE, 'snow'], [0, 0, 1.1, .035, .035, .09, WHITE]]);
    lance.add([[0, .15, .34, .02, .18, .28, c, 'cloth'], [0, .16, .16, .02, .1, .1, c, 'cloth']]).glow([[0, .09, .72, .03, .02, .03, WHITE], [.07, 0, .86, .02, .02, .02, WHITE]]);
    const feet = [-1, 1].map(s => { const j = R.joint(body, s * .18, -.3, .06); j.add([[0, -.04, .04, .15, .09, .14, shade(beak, .8), 'bone'], [0, -.09, .12, .22, .06, .26, beak, 'bone'], [-.07, -.095, .28, .055, .05, .08, beak, 'bone'], [.07, -.095, .28, .055, .05, .08, beak, 'bone'], [0, -.095, .29, .055, .05, .09, beak, 'bone']]); return j; });
    return (m, t) => {
      const rush = m.charging > 0, a = m.moving, g = m.gait * 2.6, w = ease(clamp(m.wind));
      const up = !rush && m.strike > 0 ? swing(m, 0, 0, 1) : 0, flat = rush ? clamp((.75 - m.charging) / .14) * clamp(m.charging / .1) : up;
      waddle.rotation.z = sin(g) * .2 * a * (1 - flat);
      body.position.set(sin(t * 46) * .02 * w, .42 - flat * .08 + abs(cos(g)) * .06 * a * (1 - flat), -w * .12 + flat * .1);
      body.rotation.set(-w * .32 + flat * 1.4, sin(g) * .16 * a, rush ? sin(t * 26) * .05 : 0);
      egg.scale.set(1 + w * .05, 1 - w * .06 + sin(t * 2.6 + m.id) * .012, 1);
      neck.rotation.x = -flat * .9; head.rotation.set(-flat * .7 - .2 + sin(t * 1.9 + m.id) * .04, sin(t * .8 + m.id) * .3 * (1 - a) * (1 - w) * (1 - flat), sin(t * 1.3 + m.id) * .08 * (1 - flat));
      jaw.rotation.x = rush ? .55 : w * .5 + clamp(sin(t * 1.2 + m.id) * 5 - 4) * .4;
      wings.forEach((j, k) => { const s = k ? 1 : -1; j.rotation.set(flat * .5, 0, s * (w * (.9 + sin(t * 24) * .7) + flat * .7 + abs(sin(g)) * .35 * a + .05 + clamp(sin(t * .7 + m.id) * 6 - 5) * .8 * abs(sin(t * 14)))); });
      lance.position.set(.5 - flat * .14, .34 + flat * .12, .06 - w * .25 + flat * .18);
      lance.rotation.set(flat > 0 ? mix(-w * .1 - .12, -1.4, flat) : -.55 + w * .5, 0, 0);
      feet.forEach((f, k) => { const p = g + k * PI; f.rotation.x = sin(p) * .6 * a + flat * (.5 + sin(t * 30 + k * PI) * .4) + w * .3; });
      scarf.rotation.set(sin(t * 5 + m.id) * .15 + a * .3, sin(t * 3.4 + m.id) * .25, 0); plume.rotation.x = sin(t * 5.5 + m.id) * .1 - a * .2 - flat * .9;
    };
  });

  /* ---------- 16. the Dragon's Hoard: a hatchling still in its shell ---------- */
  critter('hoard', 'Eggshell Drake', { hp: 38, speed: 2.3, reach: 9, wind: .75, rest: 1.8, dmg: 12, r: .34, xp: 14, ranged: '#ff8a2a', colors: ['#e0452a', '#3ab060', '#8a50e0'] }, (R, c) => {
    const belly = '#ffd86a', deep = shade(c, .66), horn = '#fff0c8';
    const body = R.joint(R.root, 0, .46, 0);
    body.add([...lump(0, 0, -.04, .58, .54, .54, c, 'scale'), [0, -.04, .2, .38, .4, .1, belly], [0, .09, .255, .32, .025, .012, shade(belly, .75)], [0, -.03, .255, .34, .025, .012, shade(belly, .75)], [0, -.15, .245, .3, .025, .012, shade(belly, .75)]]);
    for (let k = 0; k < 3; k++) body.add([[0, .29 - k * .07, -.14 - k * .11, .07, .14, .1, belly, 'bone', -.6]]);
    const neck = R.joint(body, 0, .26, .1); neck.add([[0, .06, .02, .3, .2, .28, c, 'scale'], [0, .05, .165, .2, .16, .02, belly]]);
    const head = R.joint(neck, 0, .28, .06);
    head.add([...lump(0, .04, 0, .6, .48, .48, c, 'scale'), [0, -.05, .27, .38, .2, .22, c, 'scale'], [0, .055, .33, .3, .03, .1, shade(c, 1.2), 'scale'], [-.09, .05, .385, .07, .06, .02, DARK], [.09, .05, .385, .07, .06, .02, DARK], [-.13, -.16, .34, .05, .07, .05, WHITE, 'bone'], [.13, -.16, .34, .05, .07, .05, WHITE, 'bone']]);
    for (const s of [-1, 1]) {
      head.add([[s * .17, .12, .235, .2, .2, .05, deep, 'scale'], [s * .34, .02, -.02, .14, .2, .06, deep, 'scale', 0, s * -.3, s * -.5], [s * .42, .05, -.06, .07, .12, .045, belly, 'cloth', 0, s * -.3, s * -.6]]);
      eye(head, s * .17, .12, .268, .15, DARK, '#ffe23a', -s * .08);
      head.add([[s * .18, .225, .28, .2, .045, .05, deep, 'scale', 0, 0, s * .25]]);
    }
    const jaw = R.joint(head, 0, -.14, .1);
    jaw.add([[0, -.04, .18, .32, .09, .32, deep, 'scale'], [0, .012, .18, .24, .012, .26, '#c8305a'], [-.11, .035, .3, .04, .06, .04, WHITE, 'bone'], [.11, .035, .3, .04, .06, .04, WHITE, 'bone']]);
    // the top of its egg, worn as a hat
    const cap = R.joint(head, .02, .27, -.12);
    cap.glow([[0, .09, 0, .5, .14, .44, '#e8e0d0'], [0, .2, 0, .36, .11, .32, '#f4eee0'], [0, .28, 0, .2, .07, .18, '#fffaf0']]).add([ [.11, .2, .165, .08, .07, .012, '#e8b84a'], [-.19, .11, .222, .07, .06, .012, '#e8b84a']]);
    ring(10, (x, z, a, k) => cap.glow([[x * .25, k % 2 ? -.02 : .025, z * .22, .11, .08 + (k % 2) * .05, .05, k % 2 ? '#e8e0d0' : '#d8d0c0', 'plain', 0, a]]));
    const flame = R.joint(head, 0, -.1, .46);
    flame.glow([[0, 0, .0, .14, .12, .14, '#fff2a0', 'plain', .7, .4], [0, 0, .14, .24, .2, .18, '#ffb02e', 'plain', .3, .7], [0, .02, .3, .3, .26, .2, '#ff6a1f', 'plain', .6, .2], [-.14, .12, .4, .1, .1, .1, '#ff6a1f', 'plain', .7, .7], [.15, -.08, .44, .08, .08, .08, '#ff3a1a', 'plain', .7, .7], [.1, .14, .24, .07, .07, .07, '#ffd23d', 'plain', .7, .7]]);
    const wings = [-1, 1].map(s => {
      const j = R.joint(body, s * .24, .16, -.16), tip = R.joint(j, s * .3, .08, 0);
      j.add([[s * .16, .04, 0, .34, .08, .08, deep, 'bone', 0, 0, s * .26], [s * .16, -.07, -.04, .28, .19, .03, belly, 'cloth', 0, 0, s * .26]]);
      tip.add([[s * .13, .06, 0, .3, .065, .065, deep, 'bone', 0, 0, s * .45], [s * .12, -.05, -.035, .2, .18, .025, belly, 'cloth', 0, 0, s * .45], [s * .27, .13, 0, .04, .1, .04, horn, 'bone', 0, 0, s * -.3], [s * .24, -.04, -.01, .045, .2, .04, deep, 'bone', 0, 0, s * -.2]]);
      return { j, tip, s };
    });
    const t1 = R.joint(body, 0, -.14, -.28), t2 = R.joint(t1, 0, 0, -.28), t3 = R.joint(t2, 0, 0, -.24);
    t1.add([[0, 0, -.14, .24, .2, .32, c, 'scale'], [0, .13, -.16, .05, .09, .09, belly, 'bone', -.4]]); t2.add([[0, 0, -.12, .17, .14, .28, c, 'scale'], [0, .09, -.12, .04, .07, .08, belly, 'bone', -.4]]);
    t3.add([[0, 0, -.09, .1, .09, .22, c, 'scale'], [0, 0, -.24, .22, .05, .16, belly, 'bone'], [0, 0, -.25, .15, .052, .15, belly, 'bone', 0, .785]]);
    const feet = [-1, 1].map(s => {
      const hip = R.joint(body, s * .26, -.14, -.02);
      hip.add([[s * .03, -.06, 0, .2, .24, .28, c, 'scale'], [s * .04, -.22, .02, .13, .14, .14, deep, 'scale'], [s * .04, -.28, .11, .2, .09, .3, c, 'scale'], [s * .04 - .06, -.3, .28, .045, .05, .07, horn, 'bone'], [s * .04, -.3, .29, .045, .05, .08, horn, 'bone'], [s * .04 + .06, -.3, .28, .045, .05, .07, horn, 'bone']]);
      return hip;
    });
    const hands = [-1, 1].map(s => { const j = R.joint(body, s * .2, .08, .22); j.add([[0, -.06, .05, .1, .17, .11, c, 'scale', -.6], [0, -.12, .12, .11, .08, .11, deep, 'scale']]); return j; });
    hands[1].glow([[-.02, -.11, .2, .14, .14, .035, '#ffd23d'], [-.02, -.11, .2, .13, .13, .04, '#ffd23d', 'plain', 0, 0, .785], [-.02, -.11, .225, .06, .06, .012, '#fff6b0']]);
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.5, w = ease(clamp(m.wind)), k = m.strike;
      feet.forEach((f, i) => { const p = g + i * PI; f.rotation.x = sin(p) * .75 * a; f.position.y = -.14 + clamp(cos(p)) * .09 * a; });
      body.position.set(0, .535 + abs(sin(g)) * .1 * a + sin(t * 3 + m.id) * .02 + w * .03, swing(m, 0, -.1, .06));
      body.rotation.set(swing(m, .05 * a, -.3, .2), sin(g) * .12 * a, sin(g) * .1 * a);
      body.scale.set(1.16 * (1 + w * .18), 1.16 * (1 + w * .1 + sin(t * 3 + m.id) * .015), 1.16 * (1 + w * .12));
      neck.rotation.x = swing(m, 0, -.42, .12); head.rotation.set(swing(m, sin(t * 2 + m.id) * .06 - .14, -.36, -.4), sin(t * .9 + m.id) * .3 * (1 - a) * (1 - w), sin(t * 1.4 + m.id) * .14 * (1 - w));
      jaw.rotation.x = swing(m, clamp(sin(t * 1.1 + m.id) * 5 - 4) * .45, .45 + sin(t * 30) * .04, .8);
      flame.visible = k > .1 || m.wind > .35; flame.scale.setScalar(k > 0 ? .6 + (1 - k) * 1.1 : w * .42 + sin(t * 27) * .05); flame.rotation.z = t * 13; flame.position.z = .46 + (k > 0 ? (1 - k) * .15 : -.04);
      cap.rotation.set(sin(t * 2.4 + m.id) * .05 - .26 - (k > .5 ? .3 : 0), 0, .1 + sin(g * 2) * .1 * a + sin(t * 1.7 + m.id) * .05); cap.position.y = .28 + (k > 0 ? Math.sin(k * PI) * .14 : 0);
      for (const q of wings) { const f = sin(t * (7 + w * 14 + a * 3) + m.id); q.j.rotation.set(0, q.s * swing(m, .15, -.2, .5), q.s * (f * .35 + w * .5)); q.tip.rotation.z = q.s * sin(t * (7 + w * 14 + a * 3) + m.id - 1.1) * .4; }
      t1.rotation.set(-.12, sin(t * 2.2 + m.id) * .25 + sin(g) * .2 * a, 0); t2.rotation.set(.12 + w * .2, sin(t * 2.2 + m.id - 1) * .35, 0); t3.rotation.set(.3 + w * .35, sin(t * 2.2 + m.id - 2) * .45, 0);
      hands.forEach((h, i) => h.rotation.x = swing(m, sin(t * 3 + i * 2 + m.id) * .12, -.5, .2));
    };
  });

  /* ---------- 17. the Hourglass Desert: a scorpion that keeps time in its tail ---------- */
  critter('hourglass', 'Sandclock Scorpion', { hp: 58, speed: 2.9, reach: 1.9, wind: .55, rest: 1.2, dmg: 15, r: .46, xp: 16, weave: true, colors: ['#b8461c', '#8a2a50', '#1f7a8c'] }, (R, c) => {
    const pale = tint(c, '#fff0c8', .45), deep = shade(c, .6), sand = '#ffd86a', glass = '#bfe8ff';
    const body = R.joint(R.root, 0, .36, 0);
    body.add([[0, .0, .2, .62, .26, .38, c, 'scale'], [0, .15, .2, .44, .08, .28, shade(c, 1.15), 'scale'], [0, -.01, -.1, .54, .25, .24, shade(c, .9), 'scale'], [0, -.02, -.3, .46, .23, .2, c, 'scale'], [0, -.03, -.47, .36, .2, .18, shade(c, .9), 'scale'], [0, -.14, -.04, .4, .08, .8, pale], [0, .0, .4, .4, .15, .05, deep, 'scale']]);
    body.glow([[-.11, .1, .398, .1, .08, .02, '#3affea'], [.11, .1, .398, .1, .08, .02, '#3affea'], [-.24, .11, .385, .05, .045, .02, '#3affea'], [.24, .11, .385, .05, .045, .02, '#3affea'], [0, .195, .14, .12, .012, .12, sand, 'rune']]);
    for (const s of [-1, 1]) body.add([[s * .07, -.06, .46, .06, .13, .08, pale, 'bone', .3], [s * .11, .165, .39, .15, .04, .07, deep, 'scale', 0, 0, s * .28]]);
    const claws = [-1, 1].map(s => {
      const arm = R.joint(body, s * .32, .0, .3), hand = R.joint(arm, s * .24, .06, .2); hand.scale.set(1.3, 1.25, 1.3);
      arm.add([[s * .11, .02, .06, .28, .12, .13, deep, 'scale', 0, s * -.62], [s * .23, .05, .17, .14, .14, .14, c, 'scale']]);
      hand.add([...lump(0, 0, .12, .3, .2, .32, c, 'scale'), [s * .09, .0, .36, .1, .12, .24, c, 'scale'], [s * .07, .0, .52, .08, .09, .11, pale, 'bone'], [s * .04, .0, .6, .05, .06, .08, CREAM, 'bone']]);
      const thumb = R.joint(hand, s * -.08, 0, .24);
      thumb.add([[0, 0, .11, .09, .1, .22, c, 'scale'], [s * .015, 0, .27, .07, .08, .12, pale, 'bone'], [s * .04, 0, .35, .045, .045, .07, pale, 'bone']]);
      return { arm, hand, thumb, s };
    });
    // the tail: four links arching over the back, then the glass and the sting
    const seg = []; let p = body, at = [0, .06, -.52];
    for (let k = 0; k < 4; k++) {
      const j = R.joint(p, ...at), w = .24 - k * .022;
      j.add([...lump(0, .14, 0, w, .3, w, k % 2 ? c : shade(c, .9), 'scale'), [0, .14, -w * .52, .06, .14, .06, pale, 'bone', -.5]]);
      seg.push(j); p = j; at = [0, .27, 0];
    }
    const bulb = R.joint(p, 0, .27, 0), turn = R.joint(bulb, 0, .26, 0);
    bulb.add([[0, .03, 0, .12, .1, .12, deep, 'scale']]);
    turn.add([[0, -.19, 0, .36, .06, .36, GOLD, 'metal'], [0, .19, 0, .36, .06, .36, GOLD, 'metal'], [-.15, 0, -.15, .035, .34, .035, GOLD, 'metal'], [.15, 0, -.15, .035, .34, .035, GOLD, 'metal'], [-.15, 0, .15, .035, .34, .035, GOLD, 'metal'], [.15, 0, .15, .035, .34, .035, GOLD, 'metal']]);
    turn.glow([[0, -.135, 0, .23, .05, .23, sand], [0, -.085, 0, .18, .05, .18, sand], [0, -.045, 0, .1, .04, .1, sand], [0, 0, 0, .065, .06, .065, glass], [0, .048, 0, .12, .04, .12, glass], [0, .095, 0, .19, .055, .19, sand], [0, .145, 0, .24, .045, .24, glass], [-.09, .12, .122, .035, .08, .012, WHITE], [0, -.02, 0, .022, .12, .022, sand]]);
    const sting = R.joint(bulb, 0, .48, 0);
    sting.add([[0, .06, .0, .13, .14, .13, deep, 'scale'], [0, .15, .05, .08, .12, .08, '#2a1420', 'bone', .55], [0, .21, .13, .05, .1, .05, '#2a1420', 'bone', 1.05]]).glow([[0, .235, .185, .045, .045, .05, '#3affea']]);
    const legs = [];
    for (let k = 0; k < 8; k++) {
      const s = k % 2 ? 1 : -1, row = k >> 1, hip = R.joint(body, s * .26, -.06, .22 - row * .2);
      hip.add([[s * .13, .08, 0, .3, .08, .09, c, 'scale', 0, 0, s * .6], [s * .29, .04, 0, .08, .2, .08, deep, 'scale', 0, 0, s * .5], [s * .37, -.17, 0, .055, .26, .06, pale, 'bone', 0, 0, s * .2]]);
      legs.push({ hip, s, k, row });
    }
    const flip = v => ease(clamp((v % 1) * 7));
    return (m, t) => {
      const a = m.moving, g = m.gait * 2.8, w = ease(clamp(m.wind));
      for (const l of legs) { const q = g + l.row * 1.7 + (l.s > 0 ? PI : 0); l.hip.rotation.set(0, sin(q) * .5 * a * -l.s + (l.row - 1.5) * l.s * .34, l.s * clamp(cos(q)) * .45 * a); }
      body.position.set(0, .36 + abs(sin(g * 2)) * .025 * a + sin(t * 2.4 + m.id) * .012 - w * .04, swing(m, 0, -.16, .26));
      body.rotation.set(swing(m, 0, -.14, .2), sin(g * .5) * .1 * a, 0);
      const base = [-.62, .5, .72, .9], back = [-.55, -.1, .25, .5], stab = [.16, .74, .52, .36];
      seg.forEach((j, k) => { j.scale.y = swing(m, 1, .94, 1.14); j.rotation.set(swing(m, base[k] + sin(t * 2.2 + m.id - k * .7) * .07, back[k], stab[k]), 0, sin(t * 1.6 + m.id - k * .9) * .08 * (1 - w)); });
      bulb.rotation.x = swing(m, .1, -.2, .25); turn.rotation.z = (flip(t * .22 + m.id * .31) + Math.floor(t * .22 + m.id * .31) + w) * PI;
      turn.scale.setScalar(1 + w * .18); sting.rotation.x = swing(m, .25, -.4, .6);
      for (const q of claws) {
        q.arm.rotation.set(swing(m, sin(t * 2 + q.s + m.id) * .06, -.45, .15), swing(m, 0, q.s * .45, q.s * -.2), 0); q.hand.rotation.y = swing(m, q.s * -.12, q.s * .3, q.s * -.25);
        q.thumb.rotation.y = -q.s * swing(m, .25 + clamp(sin(t * 2.7 + q.s * 3 + m.id) * 3 - 2) * -.4, .8, -.05);
      }
    };
  });

  /* ---------- 18. the Forest of Watching Eyes: an eyeball on root legs ---------- */
  critter('eyes', 'Stalk-Eye', { hp: 44, speed: 2, reach: 9, wind: .95, rest: 2.4, dmg: 14, r: .34, xp: 18, ranged: '#ff3a5a', blink: true, colors: ['#6a3a7a', '#2f7058', '#8a2c44'] }, (R, c) => {
    const bark = tint(c, '#ffb4e0', .32), deep = tint(c, '#ffd0a0', .1), iris = '#ff3a5a', leaf = '#6ae07a';
    const stem = R.joint(R.root, 0, .72, 0), orb = R.joint(stem, 0, .42, 0);
    stem.add([[0, -.02, 0, .22, .2, .22, deep, 'bark', 0, .785], [0, .1, 0, .34, .1, .34, bark, 'bark']]);
    const slice = (z, r, h, col, kind) => [[0, 0, z, r * 2, r * .9, h, col, kind], [0, 0, z, r * .9, r * 2, h, col, kind], [0, 0, z, r * 1.5, r * 1.5, h, col, kind]];
    for (const [z, r, col] of [[0, .39, '#8a7a86'], [.09, .375, '#a89aa4'], [.17, .345, '#c4b8b8'], [.24, .3, '#dcd2c8'], [.295, .235, '#eee8da']]) orb.glow(slice(z, r, .1, col));
    for (const [z, r, h, col] of [[-.09, .42, .11, bark], [-.19, .4, .11, deep], [-.28, .33, .09, bark], [-.35, .23, .07, deep]]) orb.add(slice(z, r, h, col, 'bark'));
    for (const [x, y, rz, l] of [[-.26, .12, -.5, .16], [-.27, -.14, .4, .14], [.27, .15, .6, .15], [.26, -.1, -.3, .17], [.09, -.27, 1.3, .12], [-.1, .28, 1.9, .1]]) orb.add([[x * .9, y * .9, .352, l * .7, .022, .012, '#e0566a', 'plain', 0, 0, rz], [x * .76, y * .76 - .02, .354, l * .45, .018, .012, '#e0566a', 'plain', 0, 0, rz + .8]]);
    const gaze = R.joint(orb, 0, 0, .362), pupil = R.joint(gaze, 0, 0, .025);
    gaze.glow([[0, 0, 0, .36, .26, .014, '#c81e44'], [0, 0, .002, .26, .36, .014, '#c81e44'], [0, 0, .008, .3, .3, .012, iris], [0, 0, .012, .24, .24, .012, '#ff8a3a', 'plain', 0, 0, .785]]);
    pupil.add([[0, 0, 0, .09, .22, .018, '#14060a']]); pupil.glow([[-.07, .07, .014, .07, .07, .008, WHITE], [.065, -.065, .014, .032, .032, .008, WHITE]]);
    // bark eyelids that close from above and below
    const lidTop = R.joint(orb), lidLow = R.joint(orb);
    lidTop.add([[0, .33, .2, .44, .13, .34, bark, 'bark'], [0, .4, .06, .32, .09, .38, bark, 'bark'], [0, .265, .375, .42, .06, .05, deep, 'bark']]);
    for (const s of [-1, 1]) lidTop.add([[s * .28, .27, .18, .2, .11, .32, bark, 'bark', 0, 0, s * -.6], [s * .27, .215, .345, .2, .05, .05, deep, 'bark', 0, 0, s * -.6]]);
    for (let k = -2; k <= 2; k++) lidTop.add([[k * .12, .275 - abs(k) * .012, .41, .04, .11, .035, '#1a0c14', 'bark', -.7, 0, k * -.22]]);
    lidLow.add([[0, -.34, .18, .42, .11, .32, bark, 'bark'], [0, -.29, .36, .38, .05, .05, deep, 'bark']]);
    for (const s of [-1, 1]) lidLow.add([[s * .26, -.29, .18, .2, .1, .3, bark, 'bark', 0, 0, s * .6], [s * .25, -.245, .33, .18, .045, .045, deep, 'bark', 0, 0, s * .6]]);
    const tuft = R.joint(orb, 0, .38, -.06);
    tuft.add([[0, .08, 0, .08, .24, .08, deep, 'bark', 0, 0, .15], [-.04, .22, 0, .06, .16, .06, deep, 'bark', 0, 0, .5], [.12, .14, -.04, .05, .2, .05, deep, 'bark', 0, 0, -.8], [-.1, .32, 0, .2, .07, .14, leaf, 'leaf', 0, .3, .4], [.23, .21, -.04, .18, .07, .13, leaf, 'leaf', 0, -.4, -.3], [.04, .28, -.14, .15, .06, .18, shade(leaf, .75), 'leaf', .3]]);
    tuft.glow([[-.2, .34, .04, .06, .06, .06, '#ffe86a', 'plain', .785, .785]]);
    const beamUp = R.joint(orb, 0, 0, .5);
    ring(10, (x, y, a, k) => beamUp.glow([[x * .46, y * .46, 0, .04, k % 2 ? .08 : .17, .04, k % 2 ? '#ffb0c0' : iris, 'plain', 0, 0, -a]]));
    const vines = [-1, 1].map(s => { const a = R.joint(orb, s * .38, -.08, -.04), b = R.joint(a, s * .2, -.14, 0); a.add([[s * .1, -.07, 0, .26, .07, .07, bark, 'bark', 0, 0, s * -.6]]); b.add([[s * .03, -.12, .02, .055, .26, .055, deep, 'bark', 0, 0, s * .1], [s * .0, -.26, .08, .045, .045, .14, deep, 'bark'], [s * .09, -.25, .04, .1, .03, .07, leaf, 'leaf', 0, 0, s * -.4]]); return { a, b, s }; });
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => {
      const hip = R.joint(stem, x * .1, -.02, z * .08), knee = R.joint(hip, x * .3, .02, z * .22), fx = x * .16, fz = z * .1;
      hip.add([[x * .15, .03, z * .11, .1, .1, .42, bark, 'bark', 0, x * z * .94], [x * .3, .02, z * .22, .14, .14, .14, deep, 'bark', .5, .785]]);
      knee.add([[x * .04, -.18, z * .025, .095, .38, .095, bark, 'bark', z * -.14, 0, x * .22], [x * .11, -.48, z * .07, .07, .36, .07, deep, 'bark', z * -.14, 0, x * .22], [x * .02, -.1, 0, .12, .04, .12, leaf, 'leaf']]);
      knee.add([[fx, -.67, fz, .12, .09, .12, deep, 'bark'], [fx + x * .08, -.69, fz + z * .06, .05, .05, .16, deep, 'bark', 0, x * z * .8], [fx - x * .04, -.69, fz + z * .09, .05, .05, .13, deep, 'bark', 0, x * z * -.3], [fx + x * .09, -.69, fz - z * .02, .13, .05, .05, deep, 'bark']]);
      return { hip, knee, x, z };
    });
    return (m, t) => {
      const a = m.moving, g = m.gait * 2, w = ease(clamp(m.wind)), k = m.strike;
      legs.forEach(l => {
        const p = g + (l.x * l.z > 0 ? 0 : PI), lift = clamp(cos(p)) * a;
        l.hip.rotation.set(0, -sin(p) * .32 * a * l.x, l.x * (lift * .5 + swing(m, sin(t * 1.3 + l.x + l.z * 2 + m.id) * .025, .25, -.12))); l.knee.rotation.z = -l.hip.rotation.z * .7;
      });
      stem.position.set(0, .72 + abs(sin(g)) * .07 * a + sin(t * 1.9 + m.id) * .02 + swing(m, 0, .2, -.1), swing(m, 0, .02, .08));
      orb.position.set(sin(t * 1.2 + m.id) * .04 * (1 - w), .42 + sin(t * 2.3 + m.id) * .03, swing(m, 0, .02, -.2));
      orb.rotation.set(swing(m, sin(g * 2) * .08 * a - .32, -.36, -.4), sin(t * .7 + m.id) * .2 * (1 - w) * (k > 0 ? 0 : 1), sin(g) * .1 * a + sin(t * 41) * .04 * w);
      orb.scale.setScalar(1 + w * .16 + (k > 0 ? Math.sin(k * PI) * .1 : 0));
      const blink = clamp(1 - abs((t * .55 + m.id * .37) % 1 - .5) * 16), shut = m.wind > 0 || k > 0 ? 0 : blink;
      const wide = swing(m, 0, 1, .7);
      lidTop.position.set(0, -shut * .29 + wide * .08, shut * .1 - wide * .03); lidLow.position.set(0, shut * .22 - wide * .06, shut * .09 - wide * .03);
      gaze.position.set(m.wind > 0 || k > 0 ? 0 : sin(Math.floor(t * 1.3 + m.id) * 2.4) * .08, m.wind > 0 || k > 0 ? 0 : sin(Math.floor(t * 1.3 + m.id) * 1.7) * .045, .362);
      pupil.scale.set(swing(m, 1, .3, 2.2), swing(m, 1, 1.1, 1.05), 1); gaze.scale.setScalar(1 + w * .1);
      beamUp.visible = m.wind > .15 || k > .5; beamUp.scale.setScalar(k > 0 ? (1 - k) * 2.4 + .2 : 1.5 - w * 1.05); beamUp.rotation.z = t * 5;
      tuft.rotation.set(sin(t * 2.1 + m.id) * .1 - a * .2, 0, sin(t * 1.6 + m.id) * .14);
      for (const v of vines) { v.a.rotation.z = v.s * (sin(t * 1.8 + v.s + m.id) * .18 + swing(m, 0, .9, -.2)); v.b.rotation.set(sin(g + v.s) * .5 * a, 0, v.s * (sin(t * 2.4 + v.s * 2 + m.id) * .2 + swing(m, 0, .8, -.3))); }
    };
  });

  return C;
}
