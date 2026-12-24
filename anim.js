// Weapon motion: how each kind of weapon is carried, wound up, swung and followed through, plus blade trails.
export function createAnim(THREE, scene) {
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => v * v * (3 - 2 * v), out = v => 1 - (1 - v) ** 3, over = v => 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2;
  // aR/aL arms, wR/wL wrists, b body [lean, twist, roll], h head, y crouch/leap, z lunge, legs, long = arm stretch
  const BASE = { aR: [-.25, 0, .06], wR: [0, 0, 0], aL: [0, 0, -.06], wL: [0, 0, 0], b: [0, 0, 0], h: [0, 0, 0], y: 0, z: 0, l: 0, r: 0, long: 1 };
  const P = o => ({ ...BASE, ...o });
  const CARRY = {
    plain: P({}),
    shoulder: P({ aR: [-.75, 0, .12], wR: [-1.35, 0, -.25] }),
    low: P({ aR: [-.35, 0, .2], wR: [.55, -.25, 0] }),
    daggers: P({ aR: [-.35, 0, .38], wR: [.75, 0, 0], aL: [-.35, 0, -.38], wL: [.75, 0, 0], b: [.08, 0, 0] }),
    gun: P({ aR: [-.55, 0, -.05], wR: [.5, 0, 0], aL: [-.95, 0, .72] }),
    staff: P({ aR: [-.55, 0, .14], wR: [-.95, 0, 0] })
  };
  // each style: how long it takes to strike, the drawn-back pose and the finishing pose
  const STYLES = {
    slash: { quick: .1, wind: P({ aR: [-1.45, 0, 1.15], wR: [1.35, .35, 0], aL: [-.7, 0, -.5], b: [-.08, 1.05, -.08], y: -.04, r: -.25, l: .3 }), hit: P({ aR: [-1.4, 0, -.55], wR: [1.5, -.45, 0], aL: [.5, 0, -.55], b: [.22, -1.15, .1], y: -.09, z: .28, l: -.6, r: .45 }) },
    back: { quick: .1, wind: P({ aR: [-1.35, 0, -.85], wR: [1.4, -.4, 0], aL: [-.3, 0, -.6], b: [-.06, -1.05, .08], y: -.04, l: -.3, r: .25 }), hit: P({ aR: [-1.55, 0, 1.05], wR: [1.5, .45, 0], aL: [-.9, 0, .25], b: [.2, 1.15, -.1], y: -.08, z: .28, l: .45, r: -.6 }) },
    slam: { quick: .09, wind: P({ aR: [-3.05, 0, .18], wR: [-.55, 0, 0], aL: [-2.95, 0, -.18], b: [-.45, 0, 0], h: [-.25, 0, 0], y: .3, l: -.45, r: -.45 }), hit: P({ aR: [-.85, 0, .75], wR: [.8, .8, -.45], aL: [-.9, 0, .6], b: [.5, -.4, 0], h: [-.25, .24, 0], y: -.17, z: .3, l: -.8, r: .65 }) },     // off to the weapon side, so the head of it shows past the body from behind
    thrust: { quick: .08, wind: P({ aR: [.75, 0, .22], wR: [-.72, 0, 0], aL: [-1.35, 0, -.2], b: [-.16, .8, 0], y: -.06, l: .45, r: -.35 }), hit: P({ aR: [-1.56, 0, -.1], wR: [1.52, 0, 0], aL: [.75, 0, -.45], b: [.42, -.5, 0], y: -.13, z: .5, l: -.95, r: .65 }) },
    spin: { quick: .22, spin: true, wind: P({ aR: [-1.45, 0, 1.3], wR: [1.45, .5, 0], aL: [-1.2, 0, -.9], b: [-.05, 1.3, -.12], y: -.12, l: .3, r: -.3 }), hit: P({ aR: [-1.5, 0, 1.3], wR: [1.5, .3, 0], aL: [-1.5, 0, -1.3], b: [.18, -5.1, .1], y: .06, z: .12, l: -.3, r: .3 }) },
    dual: { quick: .09, wind: P({ aR: [-2.35, 0, 1.0], wR: [.6, 0, .5], aL: [-2.35, 0, -1.0], wL: [.6, 0, -.5], b: [-.28, 0, 0], y: .2, l: -.4, r: -.4 }), hit: P({ aR: [-.8, 0, -.75], wR: [1.2, -.3, 0], aL: [-.8, 0, .75], wL: [1.2, .3, 0], b: [.55, 0, 0], h: [-.3, 0, 0], y: -.16, z: .55, l: -.9, r: .75 }) },
    punch: { quick: .1, wind: P({ aR: [.55, 0, .3], wR: [-.5, 0, 0], aL: [-1.4, 0, -.15], b: [-.14, 1.0, 0], y: -.08, l: .45, r: -.4 }), hit: P({ aR: [-1.57, 0, -.04], wR: [1.57, 0, 0], aL: [.7, 0, -.5], b: [.3, -.65, 0], y: -.1, z: .32, l: -.8, r: .6, long: 4.6 }) },
    cast: { quick: .12, wind: P({ aR: [-2.75, 0, .2], wR: [1.15, 0, 0], aL: [-2.2, 0, -.55], b: [-.3, .2, 0], h: [-.3, 0, 0], y: .2 }), hit: P({ aR: [-1.35, 0, -.05], wR: [1.35, 0, 0], aL: [-1.1, 0, .35], b: [.35, -.15, 0], y: -.08, z: .2, l: -.4, r: .4 }) },
    shot: { quick: .06, wind: P({ aR: [-1.55, 0, -.04], wR: [1.55, 0, 0], aL: [-1.4, 0, .62], b: [.04, -.12, 0] }), hit: P({ aR: [-2.0, 0, -.04], wR: [1.75, 0, 0], aL: [-1.85, 0, .62], b: [-.3, -.12, 0], h: [.15, 0, 0], z: -.18, l: -.3, r: .2 }) },
    throw: { quick: .09, wind: P({ aR: [-3.0, 0, .5], wR: [-.2, 0, 0], aL: [-1.45, 0, -.25], b: [-.35, .9, 0], y: .08, l: .4, r: -.3 }), hit: P({ aR: [-.7, 0, -.55], wR: [.9, 0, 0], aL: [.5, 0, -.45], b: [.5, -.75, 0], y: -.12, z: .34, l: -.75, r: .55 }) },
    bow: { quick: .06, wind: P({ aR: [-1.5, 0, -.35], wR: [1.5, 0, 0], aL: [-1.5, 0, .35], b: [-.05, .7, 0], h: [0, -.6, 0] }), hit: P({ aR: [-1.55, 0, -.05], wR: [1.55, 0, 0], aL: [-.6, 0, -1.1], b: [-.18, .5, 0], h: [0, -.45, 0], z: -.12 }) },
    giant: { quick: .2, wind: P({ aR: [-3.0, 0, -.22], wR: [1.3, 0, 0], aL: [-3.0, 0, .22], b: [-.3, 0, 0], h: [-.45, 0, 0], y: .12 }), hit: P({ aR: [-1.25, 0, -.3], wR: [1.25, 0, 0], aL: [-1.25, 0, .3], b: [.45, 0, 0], y: -.12, z: .22, l: -.6, r: .55 }) }
  };
  const MELEE = { 1: 'slash', 2: 'slam', 3: 'slam', 4: 'thrust', 12: 'iai', 19: 'slash', 26: 'spin', 27: 'slam', 29: 'combo', 30: 'dual', 32: 'spin', 34: 'punch', 35: 'iai', 38: 'dual', 39: 'slam' };
  const RANGED = { 6: 'throw', 9: 'cast', 11: 'cast', 13: 'throw', 20: 'throw', 21: 'cast', 24: 'throw', 25: 'bow', 33: 'giant', 37: 'throw' };
  const HOLD = { 1: 'shoulder', 3: 'shoulder', 26: 'shoulder', 27: 'shoulder', 32: 'shoulder', 12: 'low', 29: 'low', 35: 'low', 30: 'daggers', 38: 'daggers', 9: 'staff', 11: 'staff', 14: 'staff', 16: 'gun', 17: 'staff', 23: 'staff', 28: 'staff', 36: 'staff', 5: 'gun', 7: 'gun', 8: 'gun', 10: 'gun', 15: 'gun', 18: 'gun', 22: 'gun' };
  const DRAW = { throw: .08, cast: .09, bow: .1, giant: .12 };     // a visible draw-back before loosing

  const lerp = (a, b, k) => {
    const o = {};
    for (const key in BASE) o[key] = Array.isArray(BASE[key]) ? [a[key][0] + (b[key][0] - a[key][0]) * k, a[key][1] + (b[key][1] - a[key][1]) * k, a[key][2] + (b[key][2] - a[key][2]) * k] : a[key] + (b[key] - a[key]) * k;
    return o;
  };
  const styleOf = (id, w, combo, seed) => {
    if (w.style) return w.style;                    // catalog weapons say how they are swung
    if (w.shot) return RANGED[id] ?? 'shot';
    if (w.zone) return RANGED[id] ?? (id === 16 ? 'shot' : 'cast');
    if (id === 0) return combo === 3 ? 'slam' : combo === 2 ? 'back' : 'slash';
    const s = MELEE[id] ?? 'slash';
    if (s === 'iai') return 'back';
    if (s === 'combo') return ['slash', 'back', 'slam'][seed % 3];
    return s;
  };
  const carry = (id, w) => CARRY[w?.hold ?? HOLD[id] ?? 'plain'];
  // u = winding up, s = striking, r = recovering (each 0..1)
  function pose(style, id, u, s, r, w) {
    const S = STYLES[style], idle = carry(id, w);
    let p = lerp(idle, S.wind, out(u));
    if (s > 0) p = lerp(S.wind, S.hit, S.spin ? ease(s) : over(s));
    if (r > 0) {
      const back = lerp(S.hit, idle, ease(r));
      if (S.spin) back.b = [back.b[0], S.hit.b[1] + (-6.2832 + idle.b[1] - S.hit.b[1]) * ease(r), back.b[2]];
      p = back;
    }
    return p;
  }
  // when each phase happens, from the weapon's own timings
  function phases(style, w, t) {
    const S = STYLES[style], ranged = !!(w.shot || w.zone), quick = S.quick, rest = ranged ? .28 : Math.max(.14, w.recover);
    // a blade lands partway through its sweep, so the sweep starts just before the hit; casters strike as the spell lands
    const wind = w.zone ? Math.min(.26, w.delay * .7) : w.shot ? DRAW[style] ?? 0 : Math.max(.07, w.windup - quick * .45);
    const after = Math.max(0, t - wind - quick);
    return { u: wind ? clamp(t / wind) : 1, s: clamp((t - wind) / quick), r: clamp((after - .06) / rest), end: wind + quick + .06 + rest, wind, quick };
  }

  /* ---------- a ribbon of light behind the blade ---------- */
  const SEGMENTS = 14;
  function trail() {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(SEGMENTS * 6 * 3), col = new Float32Array(SEGMENTS * 6 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
    const tint = new THREE.Color(), white = new THREE.Color('#ffffff'), c = new THREE.Color();
    return {
      mesh,
      set(pairs, color, strength) {                 // pairs: [inner, tip] from oldest to newest
        tint.set(color); mesh.visible = strength > .02 && pairs.length > 1;
        if (!mesh.visible) return;
        let n = 0; const skip = SEGMENTS + 1 - pairs.length;      // short histories sit at the bright end
        const put = (v, fade, hot) => { pos.set([v.x, v.y, v.z], n * 3); c.copy(tint).lerp(white, hot).multiplyScalar(fade * strength); col.set([c.r, c.g, c.b], n * 3); n++; };
        for (let k = 0; k < SEGMENTS; k++) {
          const a = Math.max(0, Math.min(pairs.length - 1, k - skip)), b = Math.max(0, Math.min(pairs.length - 1, k + 1 - skip)), fa = (k / SEGMENTS) ** 1.6, fb = ((k + 1) / SEGMENTS) ** 1.6;
          const [ai, at] = pairs[a], [bi, bt] = pairs[b];
          put(ai, fa * .15, 0); put(at, fa * .85, .3); put(bt, fb * .85, .3); put(ai, fa * .15, 0); put(bt, fb * .85, .3); put(bi, fb * .15, 0);
        }
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      },
      remove() { scene.remove(mesh); geo.dispose(); mesh.material.dispose(); }
    };
  }
  return { STYLES, styleOf, pose, phases, carry, trail, SEGMENTS };
}
