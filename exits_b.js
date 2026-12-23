// A different way out of each of the last seventeen places. Each one sleeps until open(), then ride(u) carries a goblin away.
// Positions are local to the exit: origin at the goblin's feet, north is -z, the camera looks on from the south.
export function createExitsB(THREE, kit, { emit, fx, tone, shake } = {}) {
  const PI = Math.PI, TAU = PI * 2;
  const sat = v => v < 0 ? 0 : v > 1 ? 1 : v, seg = (v, a, b) => sat((v - a) / (b - a)), ease = v => v * v * (3 - 2 * v);
  const mix = (a, b, v) => a + (b - a) * v, hump = v => Math.sin(sat(v) * PI), spring = v => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;
  const lerp3 = (a, b, v) => [mix(a[0], b[0], v), mix(a[1], b[1], v), mix(a[2], b[2], v)];
  const Z = new THREE.Vector3(0, 0, 1), from = new THREE.Vector3(), to = new THREE.Vector3();

  /* ---------- the stage every exit is built on ---------- */
  function make(spec, x, y, z) {
    const group = new THREE.Group(); group.position.set(x, y, z);
    const mats = [], steps = [], cues = [], scenes = [];
    let on = false, age = 0, t = 0, u = -1, idle = 0, made = null, last = null, due = 0;
    const reset = () => cues.forEach(c => c.done = false);
    const s = {
      group,
      // a lump of blocks that can move: b is lit, l glows. solid = never dissolves (things you ride)
      part(fn, at = [0, 0, 0], parent = group, solid = false) {
        const g = new THREE.Group(); g.position.set(...at); parent.add(g);
        const b = kit.builder(1.4), l = kit.builder(1.4); fn?.(b, l);
        b.mesh(g, solid ? kit.MATS.body : kit.MATS.world); l.mesh(g, solid ? kit.MATS.glow : kit.MATS.worldGlow);
        return g;
      },
      mat(color, opacity = 1, add = true) {
        const m = new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
        mats.push(m); return m;
      },
      mesh(geo, mat, at = [0, 0, 0], parent = group) { const m = new THREE.Mesh(geo, mat); m.position.set(...at); parent.add(m); return m; },
      // a tall shaft of light, faint down where the action is and bright up high; show(v) fades it in
      beam(color, { r = 1.2, h = 26, at = [0, 0, 0], op = .2, add = true, top = 1 } = {}) {
        const g = new THREE.Group(); g.position.set(...at); group.add(g);
        const shaft = (q, o) => {
          const geo = new THREE.CylinderGeometry(r * top * q, r * q, h, 12, 13, true), p = geo.attributes.position, c = [];
          for (let i = 0; i < p.count; i++) { const py = p.getY(i) + h / 2; c.push(1, 1, 1, mix(.12, 1, sat((py + at[1] - 2) / 7)) * (1 - sat((py / h - .5) * 2))); }
          geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
          const m = s.mat(color, o, add); m.vertexColors = true; return s.mesh(geo, m, [0, h / 2, 0], g);
        };
        const outer = shaft(.72, op), core = shaft(.24, op);
        g.show = v => { const q = v * (1 - .8 * seg(u, .3, .6)); g.visible = q > .01; outer.material.opacity = sat(op * q); core.material.opacity = sat(op * 1.5 * q); };   // thins out so a flyer stays visible
        g.show(0); return g;
      },
      // for exits whose own colours melt into the floor: a wide column of a contrasting colour and a big arrow bobbing over the spot
      marker(color, { at = [0, 2.9, 0], r = 1.3, h = 24 } = {}) {
        const g = new THREE.Group(); group.add(g);
        for (const [q, o, c, foot] of [[1, .5, color, .3], [.3, .6, '#ffffff', .15]]) {
          const geo = new THREE.CylinderGeometry(r * q, r * q, h, 14, 12, true), p = geo.attributes.position, a = [];
          for (let i = 0; i < p.count; i++) { const py = p.getY(i) + h / 2; a.push(1, 1, 1, mix(foot, 1, sat((py - 2) / 4)) * (1 - sat((py / h - .6) * 2.5))); }
          geo.setAttribute('color', new THREE.Float32BufferAttribute(a, 4));
          const m = s.mat(c, o, false); m.vertexColors = true; s.mesh(geo, m, [0, h / 2, 0], g);
        }
        const arrow = new THREE.Group(), b = kit.builder(1); g.add(arrow);
        for (const [grow, deep, c] of [[.26, .22, '#14102a'], [0, .4, color]]) {      // a dark rim round the face, seen from either side
          b.box(0, .72, 0, .62 + grow, 1 + grow, deep, c);
          for (const q of [-1, 1]) b.box(q * .42, -.02, 0, .46 + grow, 1.3 + grow, deep + (q > 0 ? .02 : 0), c, 'plain', 0, 0, -q * .75);
        }
        b.mesh(arrow, kit.MATS.glow);
        g.show = v => {                                                             // gone once the ride starts
          g.visible = v > .01 && u < 0;
          g.scale.y = v || .01;
          arrow.position.set(at[0], (at[1] + Math.abs(Math.sin(t * 2.6)) * .6) / (v || 1), at[2]);
          arrow.scale.y = 1 / (v || 1); arrow.rotation.y = Math.sin(t * 1.4) * .5;
        };
        g.show(0); return g;
      },
      ring(color, r, w = .14, at = [0, .08, 0], op = .8, parent = group, add = true) { const m = s.mesh(new THREE.RingGeometry(r - w, r, 36), s.mat(color, op, add), at, parent); m.rotation.x = -PI / 2; return m; },
      disc(color, r, at = [0, .06, 0], op = 1, parent = group, add = false) { const m = s.mesh(new THREE.CircleGeometry(r, 32), s.mat(color, op, add), at, parent); m.rotation.x = -PI / 2; return m; },
      // stretch a 1-long stick between two local points
      span(o, a, b) { from.set(...a); to.set(...b).sub(from); const len = to.length() || .001; o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(Z, to.divideScalar(len)); o.scale.z = len; },
      stick(color, w = .1, glow = false, parent = group) { return s.part((b, l) => (glow ? l : b).box(0, 0, 0, w, w, 1, color), [0, 0, 0], parent, true); },
      puff(p, color, o) { emit?.(x + p[0], y + p[1], z + p[2], color, o); },
      sound(f0, f1, secs, wave = 'square', vol = .09, delay = 0) { tone?.(f0, f1, secs, wave, vol, delay); },
      tune(notes, gap = .1, wave = 'triangle', secs = .25, vol = .09) { notes.forEach((f, i) => s.sound(f, f * 1.01, secs, wave, vol, i * gap)); },
      shake(n) { shake?.(n); },
      shock(p, color, r, time) { fx?.shock?.(x + p[0], y + p[1], z + p[2], color, r, time); },
      flash(p, color, r = 1.4, h = 10, time = .6) { fx?.pillar?.(x + p[0], y + p[1], z + p[2], color, r, h, time); },
      every(rate, fn) { let due = 0; steps.push(dt => { due += dt * rate; while (due >= 1) { due--; fn(); } }); },
      onRide(at, fn) { cues.push({ at, fn, done: false }); },
      onOpen(at, fn) { scenes.push({ at, fn, done: false }); }
    };
    made = spec.build(s);
    const pose = dt => made.tick(dt, on ? sat(age / spec.reveal) : 0, Math.max(0, u), t);
    pose(0);
    return {
      group,
      open() { if (!on) { on = true; age = 0; } },
      update(dt) {
        t += dt; idle += dt; if (on) age += dt;
        if (u >= 0 && idle > 1.2) { u = -1; reset(); }
        if (on) {
          for (const c of scenes) if (!c.done && age >= c.at) { c.done = true; c.fn(); }
          if (age > spec.reveal * .6) for (const f of steps) f(dt);
        }
        for (const c of cues) if (u >= 0 && !c.done && u >= c.at) { c.done = true; c.fn(); }
        if (u >= 0 && last && !last.hide && (last.dy > 2 || last.dz < -3.5) && (due += dt * 30) >= 1) { due = 0; s.puff([last.dx, last.dy + .4, last.dz], spec.trail, { n: 2, speed: .7, up: .4, g: 1, life: .8, size: .2 }); }
        pose(dt);
      },
      ride(v) {
        v = sat(v); if (v < u - .25) reset(); u = v; idle = 0;
        const { feet, ...p } = { dx: 0, dy: 0, dz: 0, spin: 0, flip: 0, scale: 1, hide: false, ...made.path(v) };
        if (p.flip && !feet) {                                                    // somersault about the belly (feet: true keeps the soles put)
          const c = .6 * p.scale, lean = c * Math.sin(p.flip);
          p.dy += c * (1 - Math.cos(p.flip)); p.dx += lean * Math.sin(p.spin); p.dz += lean * Math.cos(p.spin);
        }
        return last = p;
      },
      dispose() { group.removeFromParent(); group.traverse(o => o.geometry?.dispose()); for (const m of mats) m.dispose(); }
    };
  }

  const defs = {};
  const def = (key, name, hint, radius, seconds, reveal, trail, build) => {
    const spec = { build, reveal, trail };
    defs[key] = { name, hint, radius, seconds, build: (x, y, z) => make(spec, x, y, z) };
  };

  /* ---------- Kite Monastery: ride the tail of a great kite ---------- */
  def('kites', 'The Great Kite', 'Grab the tail of the great kite', 1.6, 3.2, 2.2, ['#ffd23d', '#ff5a5a', '#ffffff'], s => {
    s.part(b => { for (let i = -3; i <= 3; i++) b.box(i * .62, .06, 0, .56, .1, 3.8 - Math.abs(i) * .35, i % 2 ? '#a83a32' : '#c84a3a', 'wood'); });
    s.ring('#ffd23d', 2.5, .18, [0, .07, 0], .9, s.group, false);
    for (const q of [-1, 1]) s.part((b, l) => {                                   // bamboo masts with a bronze gong each
      b.box(0, 3.6, 0, .34, 7.2, .34, '#c8a85a', 'wood'); b.box(0, 7.4, 0, .8, .4, .8, '#2a2c3c', 'roof');
      b.box(-q * .7, 5.2, 0, 1.6, .2, .2, '#4a3a2a', 'wood'); b.box(-q * 1.2, 4.2, 0, 1.2, 1.2, .2, '#c89a3a', 'metal', 0, 0, .785); b.box(-q * 1.2, 4.2, 0, 1.2, 1.2, .18, '#c89a3a', 'metal'); l.box(-q * 1.2, 4.2, .14, .4, .4, .06, '#ffe08a');
    }, [q * 4.8, 0, -3.4]);
    const flags = []; for (const q of [-1, 1]) for (let i = 0; i < 6; i++) flags.push(s.part(b => b.box(0, -.3, .35, .08, .6, .7, ['#ff5a5a', '#ffd23d', '#5ad8ff', '#8aff8a', '#ffffff', '#b88aff'][i], 'cloth'), [q * 4.8, 6.9 - i * .55, -3.4]));
    const kite = s.part((b, l) => {                                              // a diamond of painted silk
      for (let i = 0; i < 16; i++) {
        const py = -3 + (i + .5) * .375, w = py > 1 ? 2.7 * (3 - py) / 2 : 2.7 * (py + 3) / 4;
        for (const q of [-1, 1]) b.box(q * w / 2, py, 0, w, .39, .16, (py > 1) === (q > 0) ? '#e8383a' : '#ffc02a', 'cloth');
        for (const q of [-1, 1]) b.box(q * w, py, .02, .2, .4, .22, '#2a1c14', 'wood');
      }
      b.box(0, 0, .12, .14, 6, .1, '#4a2a1a', 'wood'); b.box(0, 1, .14, 5.3, .14, .1, '#4a2a1a', 'wood');
      for (const q of [-1, 1]) { l.box(q * .85, 1.5, .18, .8, .6, .06, '#ffffff'); l.box(q * .75, 1.45, .22, .35, .4, .05, '#14100c'); b.box(q * .9, 2.02, .18, 1, .18, .08, '#14100c', 'plain', 0, 0, q * .3); }
      b.box(0, .2, .18, 1.6, .24, .08, '#14100c'); for (const q of [-1, 1]) b.box(q * .9, .42, .18, .5, .2, .08, '#14100c', 'plain', 0, 0, q * .6);
    }, [0, .25, -3.2], s.group, true);
    const bows = [], cord = [];
    for (let i = 0; i < 7; i++) bows.push(s.part(b => { const c = ['#ff5a5a', '#5ad8ff', '#ffd23d'][i % 3]; for (const q of [-1, 1]) b.box(q * .24, 0, 0, .36, .34, .1, c, 'cloth', 0, 0, q * .5); b.box(0, 0, 0, .16, .16, .16, '#ffffff'); }, [0, 0, 0], s.group, true));
    for (let i = 0; i < 7; i++) cord.push(s.stick('#f4ecd8', .07));
    const pegs = [-1, 1].map(q => [s.stick('#e8d8b0', .09), q]);
    for (const q of [-1, 1]) s.part(b => { b.box(0, .25, 0, .25, .5, .25, '#4a3a2a', 'wood'); }, [q * 3.2, 0, -2.4]);
    const minis = ['#5ad8ff', '#b88aff', '#8aff8a'].map(c => s.part(b => { b.box(0, 0, 0, 1.2, 1.2, .1, c, 'cloth', 0, 0, .785); b.box(0, -1.4, 0, .12, 1.4, .1, '#ffffff', 'cloth'); }, [0, -9, 0]));
    const light = s.beam('#ffb020', { r: 1.6, h: 22, at: [0, 0, -3], op: .24, add: false, top: .5 });
    s.onOpen(0, () => { s.sound(180, 90, 1.2, 'sine', .14); s.shake(.2); });
    s.onOpen(.7, () => { s.tune([392, 523, 659, 880], .12); s.puff([0, .4, -3], ['#ffffff', '#ffd23d'], { n: 30, speed: 6, up: 6, g: 2, life: 1 }); });
    s.onRide(.18, () => { s.sound(300, 1100, 1.2, 'sine', .13); s.puff([0, 1, 0], '#ffffff', { n: 24, speed: 5, up: 2, g: 0, life: .7 }); });
    s.every(9, () => s.puff([(Math.random() - .5) * 8, Math.random() * 2, (Math.random() - .5) * 6], ['#ffffff', '#ffb0c8'], { n: 1, speed: 1, up: 4, g: -1, life: 1.4 }));
    const path = u => {
      const v = seg(u, .18, 1), hop = ease(seg(u, 0, .18));
      return { dx: Math.sin(v * TAU) * 3, dy: 1.2 * hop + v * 7 + Math.sin(v * PI * 3) * 1.2 * v, dz: -12 * v * v, spin: Math.sin(v * TAU) * .9, flip: Math.sin(v * PI * 3) * .3, hide: u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const up = k > 0 ? spring(seg(k, .1, .85)) : 0, p = path(u), ride = ease(seg(u, 0, .18));
        const rest = [Math.sin(t * .9) * .25 * up, mix(.25, 4.3, up) + Math.sin(t * 1.7) * .2 * up, mix(-3.2, -2.6, up)];
        const at = lerp3(rest, [p.dx, p.dy + 3.4, p.dz - 2.4], ride), size = mix(1, mix(.8, .62, ride), sat(up));
        kite.position.set(...at); kite.scale.setScalar(size); kite.rotation.set(mix(-PI / 2, -.2, sat(up)), 0, Math.sin(t * 1.3) * .07 * up - p.dx * .08);
        const a = [at[0], at[1] - 2.9 * size * sat(up), at[2] + .25], b = [p.dx, p.dy + mix(.1, 1.5, sat(up)), p.dz + mix(.4, -.2, sat(up))];
        let last = a;
        for (let i = 0; i < 7; i++) {
          const v = (i + 1) / 7, n = lerp3(a, b, v); n[0] += Math.sin(t * 5 - i) * .22 * hump(v) * sat(up); n[2] += hump(v) * .5;
          if (k === 0) { n[0] = Math.sin(i * 1.9) * 1.1; n[1] = .22; n[2] = -.2 - (i % 3) * .5; }
          s.span(cord[i], k === 0 && i === 0 ? n : last, n); bows[i].position.set(...n); bows[i].rotation.z = Math.sin(t * 6 - i) * .4 * sat(up); last = n;
        }
        for (const [rope, q] of pegs) { rope.visible = k < .25; s.span(rope, [q * 3.2, .5, -2.4], [q * .6, .4, -3.2]); }
        flags.forEach((f, i) => f.rotation.z = k > 0 ? Math.sin(t * 6 - i) * .6 : 0);
        minis.forEach((m, i) => { m.visible = k > .5; const a = t * .5 + i * 2.1; m.position.set(Math.cos(a) * 6, 11 + i * 2.2 + Math.sin(t * 2 + i), -4 + Math.sin(a) * 3); m.rotation.z = Math.sin(t * 2 + i) * .3; });
        light.show(k);
      }
    };
  });

  /* ---------- Boneyard of Gods: a fallen god lifts you up and flicks you on ---------- */
  def('boneyard', 'The Palm of a God', 'Stand in the god’s open palm', 2, 3.2, 2.4, ['#ffd23d', '#fff0a0'], s => {
    const bone = '#fff4d8', old = '#c0a478';
    s.part(b => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; b.box(Math.cos(a) * 3.6, .06, Math.sin(a) * 3.3, 1.2, .1, .28, '#7a5a3a', 'crack', 0, -a + (i % 2) * .5 + 1.2); } });
    const hand = s.part(null);
    s.part((b, l) => {                                                            // palm and the long forearm below it
      b.box(0, -.14, -.2, 3.7, .34, 2.6, '#8a6a48', 'bone'); b.box(0, -.16, -.2, 2.7, .34, 3.5, '#8a6a48', 'bone'); b.box(0, -.18, 1.6, 1.9, .34, .9, '#8a6a48', 'bone');
      for (let i = 0; i < 4; i++) { const q = i - 1.5; for (let j = 0; j < 3; j++) b.box(q * (.42 + j * .3), .08, .75 - j * .85, .5, .16, .72, bone, 'bone', 0, -q * .3); b.box(q * 1.05, .12, -1.6, .8, .26, .6, old, 'bone'); }
      for (const q of [-.8, .8]) { b.box(q, -7, .3, 1, 13.6, 1, bone, 'bone'); b.box(q, -1, .3, 1.5, .9, 1.4, old, 'bone'); }
      for (let i = 0; i < 5; i++) b.box(0, -1.6 - i * 2.4, .3, 2, .5, 1.2, '#7a3a2a', 'cloth');
      l.box(0, .12, 0, .5, .04, .5, '#ffd23d', 'rune', 0, .785);
    }, [0, 0, 0], hand, true);
    const finger = (x, z, lean, len, ring) => {
      const joints = []; let parent = hand, at = [x, 0, z];
      for (let i = 0; i < 3; i++) {
        const L = len * [1, .82, .68][i], w = 1.02 - i * .18;
        const g = s.part((b, l) => {
          b.box(0, L / 2, 0, w * .66, L, w * .66, bone, 'bone'); b.box(0, .1, 0, w, .4, w, old, 'bone'); b.box(0, L - .12, 0, w * .86, .26, w * .86, bone, 'bone');
          if (i === 2) { b.box(0, L + .12, 0, w * .66, .36, w * .66, '#6a4a30', 'bone'); b.box(0, L + .4, 0, w * .34, .26, w * .34, '#6a4a30', 'bone'); }
          if (ring && i === 0) { for (const q of [-1, 1]) { l.box(q * w * .55, L * .55, 0, .18, .42, w * 1.3, '#ffd23d'); l.box(0, L * .55, q * w * .55, w * 1.3, .42, .18, '#ffd23d'); } l.box(0, L * .55, w * .75, .34, .34, .2, '#ff3a6a', 'plain', 0, 0, .785); }
        }, at, parent, true);
        joints.push(g); parent = g; at = [0, L, 0];
      }
      return { joints, lean, x };
    };
    const fingers = [[-1.55, -1.5, .3, 1.7], [-.54, -1.85, .1, 2.2, 1], [.52, -1.8, -.1, 2.3], [1.55, -1.5, -.3, 1.8]].map(([x, z, lean, len, ring]) => finger(x, z, lean, len, ring));
    const thumb = finger(-2.05, .2, .9, 1.4);
    const halo = s.part((b, l) => { for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; l.box(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6, .75, .28, .3, i % 2 ? '#ffd23d' : '#fff0a0', 'plain', 0, -a + PI / 2); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; l.box(Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6, 1, .16, .16, '#ffd23d', 'plain', 0, -a); } }, [0, 11, -2]);
    const light = s.beam('#ffd860', { r: 1.8, h: 28, at: [0, 0, -3], op: .2 });
    s.onOpen(0, () => { s.sound(70, 40, 1.8, 'sawtooth', .14); s.shake(.6); s.puff([0, .2, -1], ['#d8b080', '#a87a54', '#e8c890'], { n: 90, speed: 7, up: 6, g: 9, life: 1.1, size: .24 }); });
    s.onOpen(1.5, () => { s.tune([262, 392, 523, 784], .16, 'sine', .7); s.puff([0, 6, -2], ['#ffd23d', '#ffffff'], { n: 30, speed: 4, up: 1, g: 0, life: 1 }); });
    s.onRide(.2, () => { s.sound(80, 220, 1.3, 'sawtooth', .1); s.puff([0, .3, 0], '#d8b080', { n: 40, speed: 5, up: 3, life: .8, size: .2 }); });
    s.onRide(.7, () => { s.sound(900, 120, .35, 'square', .12); s.sound(200, 1400, .7, 'sine', .1, .05); s.shake(.4); s.shock([0, 8.5, -1], '#fff0a0', 3, .35); });
    s.every(7, () => s.puff([(Math.random() - .5) * 5, .2, (Math.random() - .5) * 4 - .5], ['#ffd23d', '#fff0a0'], { n: 1, speed: .3, up: 3, g: -2, life: 1.6 }));
    const LIFT = 6.6, path = u => {
      const v = ease(seg(u, .18, .66)), f = seg(u, .72, 1);
      return { dy: v * LIFT + Math.sin(f * PI * .7) * 5, dz: -v * .6 - f * 13, flip: -f * TAU * 2, scale: 1 - f * .5, hide: u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const rise = k > 0 ? ease(seg(k, 0, .6)) : 0, spread = ease(seg(k, .45, 1)), v = ease(seg(u, .18, .66)), curl = hump(seg(u, .02, .76) * .999) ** .4 * (u < .72 ? 1 : 0), flick = hump(seg(u, .7, .86));
        hand.position.set(Math.sin(t * 40) * .06 * hump(k * 1.6) * (k < .6 ? 1 : 0), mix(-2.9, .02, rise) + v * LIFT, -v * .6);
        hand.rotation.x = -.5 * flick;
        fingers.forEach((f, i) => {
          const c = curl * .8 - flick * .5, breathe = Math.sin(t * 1.4 + i) * .05 * spread;
          f.joints[0].rotation.set(mix(0, -.42 + c * .55, spread) + breathe, 0, f.lean * mix(.2, 1, spread) * (1 - curl * .5));
          f.joints[1].rotation.x = mix(.05, .14 + c * .7, spread) + breathe; f.joints[2].rotation.x = mix(.05, .2 + c * .8, spread);
        });
        thumb.joints[0].rotation.set(curl * .3, 0, mix(.1, .85 - curl * .7, spread)); thumb.joints[1].rotation.z = mix(.1, -.3 - curl * .4, spread); thumb.joints[2].rotation.z = mix(.1, -.3 - curl * .4, spread);
        halo.visible = k > .55; halo.scale.setScalar(spring(seg(k, .55, 1)) || .01); halo.rotation.y = t * .5; halo.position.y = 10.5 + Math.sin(t * 1.3) * .3 + seg(u, .15, .5) * 9;
        light.show(seg(k, .4, 1));
      }
    };
  });

  /* ---------- Anvil of the World: a hammer, a seesaw and you ---------- */
  def('anvil', 'The Hammer Launch', 'Stand on the plate. The hammer does the rest', 1.6, 2.8, 2.2, ['#ffb02e', '#ffe08a', '#ff5a1f'], s => {
    const iron = '#5a5464', dark = '#3a3440', hot = '#ff8a2a';
    s.part(b => { for (const q of [-1, 1]) b.box(1.2, .25, q * .75, .9, .7, .4, dark, 'metal'); b.box(1.2, .5, 0, .34, .34, 2.1, '#c89a5a', 'metal'); });
    const plank = s.part(b => { b.box(-.1, 0, 0, 4.6, .22, 1.3, iron, 'metal'); for (const x of [-2.3, 0, 2.1]) b.box(x, .02, 0, .2, .3, 1.42, '#c89a5a', 'metal'); b.box(-1.2, .1, 0, 1.8, .1, 1.8, dark, 'metal'); b.box(1.8, .16, 0, 1, .2, 1.3, dark, 'crack'); }, [1.2, .5, 0], s.group, true);
    const seams = s.part((b, l) => { for (const q of [-1, 1]) l.box(-.1, .13, q * .5, 4.2, .04, .1, hot); for (const q of [-1, 1]) { l.box(-1.2, .17, q * .85, 1.7, .04, .12, '#ffd23d'); l.box(-1.2 + q * .85, .17, 0, .12, .04, 1.7, '#ffd23d'); } for (const q of [-.6, .6]) for (let i = 0; i < 2; i++) l.box(.1 + i * .55, .15, 0, .12, .04, .5, '#ffd23d', 'plain', 0, q); }, [0, 0, 0], plank, true);
    s.part((b, l) => {                                                            // the drop frame over the far end
      for (const q of [-1, 1]) { b.box(0, 3, q * 1.7, .55, 6, .55, dark, 'metal'); b.box(0, .3, q * 1.7, 1.2, .6, 1.2, dark, 'stone'); l.box(-.3, 3, q * 1.7, .06, 4.4, .14, '#c83a1a'); }
      b.box(0, 6.2, 0, .9, .8, 4.4, iron, 'metal'); b.box(0, 6.9, 0, 1.2, .7, 1.2, '#c89a5a', 'metal');
    }, [3.1, 0, 0]);
    const hammer = s.part((b, l) => { b.box(0, .9, 0, 2, 1.8, 2.5, iron, 'metal'); b.box(0, .9, 0, 2.2, .5, 2.7, '#c89a5a', 'metal'); l.box(0, .05, 0, 1.7, .12, 2.2, hot); }, [3, 0, 0], s.group, true);
    const rope = s.stick('#8a8a96', .14), chains = [-1, 1].map(q => [s.stick('#8a8a96', .18), q]);
    const glow = [];
    for (const [px, pz] of [[-4.6, -3], [4.9, -3.6]]) {
      s.part(b => { b.box(0, .6, 0, 1.1, 1.2, 1.1, dark, 'brick'); b.box(0, 1.35, 0, 1.6, .35, 1.6, iron, 'metal'); }, [px, 0, pz]);
      glow.push(s.part((b, l) => { l.box(0, 1.6, 0, 1, .3, 1, hot); l.box(0, 2, 0, .5, .8, .5, '#ffd23d', 'plain', 0, .785); }, [px, 0, pz]));
    }
    s.part(b => { b.box(0, .7, 0, 2, 1.4, 1.5, dark, 'metal'); b.box(0, 1.8, 0, 1.2, .8, 1, iron, 'metal'); b.box(0, 2.8, 0, 3.6, 1.2, 1.6, iron, 'metal'); b.box(-2.2, 2.95, 0, 1, .7, 1, iron, 'metal'); b.box(-2.9, 3.05, 0, .6, .4, .6, iron, 'metal'); }, [-3.8, 0, -3.6]);
    const light = s.marker('#2ae8ff');
    s.onOpen(0, () => { s.sound(120, 60, .5, 'sawtooth', .12); s.puff([3, 1, 0], ['#8a8a96', '#ffd23d'], { n: 30, speed: 6, up: 4 }); s.shake(.3); });
    for (const [at, f] of [[.6, 300], [1, 360], [1.4, 430]]) s.onOpen(at, () => { s.sound(f, f * .8, .12, 'square', .1); s.puff([3.1, 6.4, 0], '#ffd23d', { n: 8, speed: 3, up: 2 }); });
    s.onRide(.34, () => { s.sound(160, 35, .7, 'sawtooth', .2); s.sound(1600, 500, .4, 'square', .08); s.shake(1); s.puff([2.9, .6, 0], ['#ffb02e', '#ffe08a', '#ff5a1f'], { n: 80, speed: 9, up: 7, life: .9 }); s.puff([0, .5, 0], ['#ffb02e', '#ffffff'], { n: 40, speed: 5, up: 8 }); s.shock([2.9, .5, 0], '#ff8a2a', 3.4, .4); s.flash([0, 0, 0], '#ffb02e', 1.1, 12, .5); });
    s.every(14, () => { const p = Math.random() < .5 ? [-4.6, 2.2, -3] : [4.9, 2.2, -3.6]; s.puff(p, ['#ff5a1f', '#ffb02e', '#ffe08a'], { n: 1, speed: .8, up: 5, g: -1, life: 1.2 }); });
    const path = u => {
      const f = seg(u, .36, 1), squat = hump(seg(u, .1, .36) * .9);
      return { dy: f > 0 ? .4 + Math.sin(f * PI * .62) * 9 : .28 * seg(u, 0, .1), dz: -13 * f * f - f * 2, flip: -ease(seg(f, 0, .9)) * TAU * 3, scale: 1 - squat * .18 - f * .3, hide: u > .97 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const lift = k > 0 ? seg(k, .15, .8) : 0, clank = Math.floor(lift * 3) / 3 + ease(sat((lift * 3) % 1 * 2)) / 3 * (lift < 1 ? 1 : 0);
        const slam = seg(u, .28, .35) ** 2, rest = u > .35 ? ease(seg(u, .62, 1)) : 0;
        const tip = mix(.19, -.19, seg(u, .34, .37)) + rest * .3;
        plank.rotation.z = tip;
        const low = .5 + Math.sin(tip) * 1.8 + .25;
        const high = 3.3 + Math.sin(t * 30) * .05 * hump(seg(u, .05, .28));
        const rest0 = .5 + Math.sin(.19) * 1.8 + .25;
        let hy = mix(rest0, high, clank);
        if (u > 0) hy = u < .35 ? mix(high, rest0 - .05, slam) : mix(low, high, rest);
        hammer.position.y = hy;
        s.span(rope, [3, hy + 1.7, 0], [3.1, 6, 0]);
        for (const [c, q] of chains) { c.visible = k < .12; s.span(c, [1.8, .2, q * 1.7], [4, hy + 2, -q * 1.3]); }
        seams.visible = k > .1;
        for (const g of glow) { g.visible = k > .1; g.scale.set(1, .8 + Math.sin(t * 11 + g.position.x) * .2, 1); }
        light.show(seg(k, .2, 1));
      }
    };
  });

  /* ---------- Jellyfish Deep: touch the glowing thing, meet the anglerfish ---------- */
  def('jelly', 'The Angler Taxi', 'Touch the glowing thing. Go on', 1.7, 3.4, 2.4, ['#8affff', '#ffffff', '#ff8ad8'], s => {
    const skin = '#7a5cd0', dark = '#5440a8', belly = '#b08ae8', tooth = '#f0fff8', gum = '#7a1c4a';
    s.part(b => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.box(Math.cos(a) * 2.7, .12, Math.sin(a) * 1.6, 1.2, .24 + (i % 3) * .08, .9, i % 2 ? '#2a6a7a' : '#3a7a8a', 'sand', 0, -a); } }, [0, 0, -3.2]);
    const doze = s.part(b => { for (const q of [-1, 1]) { b.box(q * 1.3, .3, 0, 1.3, .6, 1, skin, 'scale'); b.box(q * 1.3, .36, .52, .9, .1, .06, '#140a30'); } b.box(0, .2, .2, 2, .4, 1.4, dark, 'scale'); }, [0, 0, -3]);
    const fish = s.part((b, l) => {                                               // faces the camera; origin is the middle of its grin
      b.box(0, 1.25, -1.1, 4, 2.3, 2.8, skin, 'scale'); b.box(0, 1.25, -1.1, 4.6, 1.7, 2.2, skin, 'scale'); b.box(0, 2.5, -1.2, 3, .5, 2.2, dark, 'scale'); b.box(0, .15, -1.9, 3.4, .7, 1.2, gum, 'scale');
      b.box(0, .2, .25, 3.9, .34, .5, dark, 'scale'); for (let i = -4; i <= 4; i++) l.box(i * .42, -.2 - (i % 2 ? .02 : .14), .42, .2, .46 + (i % 2 ? 0 : .26), .16, tooth);
      for (const q of [-1, 1]) {
        b.box(q * 1.35, 2.15, .28, 1.25, 1.15, .3, dark, 'scale'); l.box(q * 1.35, 2.1, .46, .9, .82, .08, '#fff26a'); l.box(q * 1.26, 2.05, .52, .24, .66, .04, '#14062a'); l.box(q * 1.46, 2.3, .55, .18, .18, .02, '#ffffff');
        b.box(q * 2.65, .9, -1.4, .9, .16, 1.4, belly, 'scale', 0, q * .4, q * .35); b.box(q * 2.1, 1.5, -.1, .14, .7, .2, '#8affff', 'scale');
        for (let i = 0; i < 4; i++) l.box(q * 2.33, 1 + (i % 2) * .4, -.3 - i * .5, .06, .2, .2, '#8affff');
      }
      for (let i = 0; i < 3; i++) b.box(0, 1.3, -2.7 - i * .5, 2.4 - i * .7, 1.6 - i * .4, .6, dark, 'scale');
      b.box(0, 1.3, -4.4, .2, 2.6, .9, belly, 'scale'); for (let i = 0; i < 4; i++) b.box(0, 3 - i * .1, -.5 - i * .6, .16, .8 - i * .12, .4, belly, 'scale', -.4);
    }, [0, -5, -2.6], s.group, true);
    const jaw = s.part((b, l) => {
      b.box(0, -.4, 1.15, 3.7, .6, 2.3, skin, 'scale'); b.box(0, -.75, 1, 2.9, .4, 1.8, belly, 'scale'); b.box(0, -.08, 1.05, 3, .1, 1.9, gum, 'cloth'); b.box(0, 0, .9, 1.4, .1, 1.3, '#c84a7a', 'cloth');
      for (let i = -4; i <= 4; i++) l.box(i * .42, .14 + (i % 2 ? 0 : .1), 2.22, .2, .42 + (i % 2 ? 0 : .22), .16, tooth);
    }, [0, 0, -1.8], fish, true);
    const orb = s.part((b, l) => { l.box(0, 0, 0, .55, .36, .36, '#fffbe0'); l.box(0, 0, 0, .36, .55, .36, '#fffbe0'); l.box(0, 0, 0, .36, .36, .55, '#fffbe0'); }, [0, .6, -1.6], s.group, true);
    const halo = s.mesh(new THREE.SphereGeometry(.6, 12, 8), s.mat('#8affff', .2), [0, 0, 0], orb);
    const stalk = [0, 1, 2, 3, 4, 5].map(() => s.stick('#8a6ac8', .16));
    const pad = s.ring('#8affff', 1.6, .18, [0, .07, -.1]);
    const kelp = [];
    for (const q of [-1, 1]) for (let j = 0; j < 2; j++) {
      const parts = [], px = q * (4.3 + j * 1.3), pz = -3.8 + j * 1.6;
      for (let i = 0; i < 6 - j * 2; i++) parts.push(s.part((b, l) => { b.box(0, .55, 0, .35, 1.1, .35, '#2a8a5a', 'leaf'); b.box((i % 2 ? 1 : -1) * .45, .7, 0, .7, .2, .4, '#3aaa6a', 'leaf'); if (i === 5 - j * 2) l.box(0, 1.35, 0, .6, .6, .6, j ? '#5affff' : '#ff6ac8', 'plain', .6, .6); }, [px, i * 1.05, pz]));
      kelp.push([parts, px]);
    }
    const light = s.beam('#3ad8ff', { r: 1.6, h: 26, at: [0, 3, -4], op: .2, top: .6 });
    s.onOpen(0, () => { s.sound(60, 40, 1.4, 'sawtooth', .14); s.shake(.5); s.puff([0, .3, -3], ['#8ac8c8', '#3a7a8a', '#d8c8a0'], { n: 80, speed: 6, up: 6, g: 4, life: 1.3, size: .24 }); });
    s.onOpen(1.3, () => { s.sound(200, 520, .3, 'sine', .13); s.sound(520, 180, .5, 'sine', .12, .3); });
    s.every(14, () => s.puff([(Math.random() - .5) * 8, .2, (Math.random() - .5) * 5 - 1.5], ['#8affff', '#ffffff', '#ff8ad8'], { n: 1, speed: .3, up: 4, g: -3, life: 2, size: .13 }));
    s.onRide(.12, () => s.sound(880, 1760, .15, 'sine', .12));
    s.onRide(.34, () => { s.sound(220, 50, .2, 'square', .2); s.sound(900, 200, .08, 'square', .1); s.shake(.9); s.puff([0, 1, -.6], ['#ffffff', '#8affff'], { n: 40, speed: 6, up: 3, life: .7 }); s.shock([0, 1.2, -.4], '#8affff', 2.6, .3); });
    s.onRide(.54, () => { s.sound(160, 90, .7, 'sawtooth', .12); s.sound(400, 900, .4, 'sine', .1, .15); });
    for (let i = 0; i < 6; i++) s.onRide(.56 + i * .07, () => { s.sound(300 + i * 90, 600 + i * 90, .14, 'sine', .08); s.puff([fish.position.x, fish.position.y, fish.position.z - 2], ['#8affff', '#ffffff'], { n: 16, speed: 2.5, up: 2, g: -2, life: 1.2, size: .2 }); });
    const swim = u => {                                                           // where the fish is and which way it looks
      const lunge = ease(seg(u, .18, .34)), v = seg(u, .54, 1);
      return { p: [Math.sin(v * PI * 1.5) * 3.2, mix(1.15, 1.25, lunge) + v * 6 + v * v * 3, mix(-2.6, -.5, lunge) - v * v * 7], yaw: Math.sin(v * PI * 1.7) * .65, gape: u < .18 ? .5 : u < .34 ? mix(.5, .95, ease(seg(u, .18, .3))) * (1 - seg(u, .31, .34)) : .9 * ease(seg(u, .46, .54)) };
    };
    const mouth = f => [f.p[0] + Math.sin(f.yaw) * .35, f.p[1] - 2.15 * Math.sin(f.gape) + .05, f.p[2] + Math.cos(f.yaw) * .35];
    const path = u => {
      const f = swim(u), m = mouth(f), reach = ease(seg(u, .04, .18)), inside = ease(seg(u, .2, .34));
      if (u < .34) return { dx: m[0] * inside, dy: mix(Math.sin(reach * PI * .5) * .5, Math.max(0, m[1]), inside), dz: mix(-.2 * reach, m[2], inside), spin: PI * inside };
      return { dx: m[0], dy: Math.max(0, m[1]), dz: m[2], spin: PI + f.yaw + Math.sin(u * 30) * .2 * seg(u, .6, .7), scale: .82, hide: (u < .5) || u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const rise = k > 0 ? spring(seg(k, .1, .85)) : 0, f = swim(u);
        doze.visible = k < .12;
        fish.visible = k > .08 && u < .995;
        fish.position.set(f.p[0], mix(-5, f.p[1], rise) + Math.sin(t * 2) * .08 * rise, f.p[2]); fish.rotation.set(Math.sin(t * 1.6) * .03 - seg(u, .54, .7) * .06, f.yaw + Math.sin(t * 1.1) * .04 * (u > 0 ? 0 : 1), 0);
        fish.scale.setScalar(1 - seg(u, .82, 1) * .25);
        jaw.rotation.x = f.gape * sat(k * 1.4 - .4) + (u === 0 ? Math.sin(t * 2.6) * .06 * rise : 0);
        const top = [fish.position.x, fish.position.y + 2.7, fish.position.z - .6];
        const dangle = [Math.sin(t * 1.7) * .25, 2.35 + Math.sin(t * 2.4) * .15, -.2];
        let tip = k === 0 ? [0, .75 + Math.sin(t * 2) * .06, -1.9] : lerp3([0, .75, -1.9], dangle, ease(seg(k, .3, .95)));
        if (u > 0) tip = lerp3(lerp3(tip, [0, 1.75, -.2], ease(seg(u, 0, .14))), [top[0], top[1] + .9, top[2] + 2], ease(seg(u, .34, .5)));
        orb.position.set(...tip); halo.scale.setScalar(1 + Math.sin(t * 4) * .18);
        const base = k === 0 ? [0, .1, -2.4] : top;
        let last = base;
        for (let i = 0; i < 6; i++) { const v = (i + 1) / 6, n = lerp3(base, tip, v); n[1] += hump(v) * 1.3; s.span(stalk[i], last, n); stalk[i].visible = u < .995; last = n; }
        orb.visible = u < .995;
        pad.material.opacity = k > .8 && u < .3 ? .55 + Math.sin(t * 4) * .3 : 0;
        for (const [parts, px] of kelp) parts.forEach((g, i) => g.position.x = px + Math.sin(t * 1.4 + i * .6 + px) * i * .14);
        light.show(seg(k, .4, 1));
      }
    };
  });

  /* ---------- Carnival After Midnight: the human cannonball ---------- */
  def('carnival', 'The Human Cannonball', 'Hop into the great cannon', 1.8, 3.2, 2.4, ['#ffd23d', '#ff5ad8', '#5ad8ff'], s => {
    const red = '#c82c44', cream = '#f4ecd8', gold = '#ffd23d';
    const PIVOT = [0, 1.7, -3], AIM = .75, YAW = -.75, muzzle = e => [-Math.sin(YAW) * Math.cos(e) * 3.6, PIVOT[1] + Math.sin(e) * 3.6, PIVOT[2] - Math.cos(YAW) * Math.cos(e) * 3.6];
    s.part(b => { b.box(0, .7, 0, 2.6, .9, 2.4, '#2a3a8a', 'wood'); for (const q of [-1, 1]) { for (let i = 0; i < 4; i++) b.box(q * 1.55, 1.15, 0, .3, 2.3, .34, gold, 'wood', i * PI / 4); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(q * 1.55, 1.15 + Math.sin(a) * 1.15, Math.cos(a) * 1.15, .45, .34, .66, red, 'metal', -a + PI / 2); } b.box(q * 1.75, 1.15, 0, .2, .55, .55, cream, 'metal', .785); } }, [0, 0, PIVOT[2]]).rotation.y = YAW;
    const barrel = s.part((b, l) => {                                             // lies along -z from its hinge
      for (let i = 0; i < 7; i++) { const w = 1.95 - i * .09, c = i % 2 ? cream : red; b.box(0, 0, .5 - i * .58, w, w * .72, .6, c, 'metal'); b.box(0, 0, .5 - i * .58, w * .72, w, .58, c, 'metal'); }
      for (const [z, w] of [[.85, 2.2], [-.5, 2.05], [-3.45, 1.9]]) { b.box(0, 0, z, w, w * .76, .3, gold, 'metal'); b.box(0, 0, z, w * .76, w, .3, gold, 'metal'); }
      b.box(0, 0, -3.55, 1.15, 1.15, .14, '#14060a'); l.box(0, .98, -1.6, .34, .08, .34, gold, 'plain', 0, .785);
      for (const q of [-1, 1]) for (let i = 0; i < 2; i++) l.box(q * .96, 0, -.9 - i * 1.6, .06, .4, .4, gold, 'plain', .785);
    }, PIVOT, s.group, true);
    barrel.rotation.order = 'YXZ'; barrel.rotation.y = YAW;
    const tarp = s.part(b => { for (let i = -3; i <= 3; i++) { const c = i % 2 ? '#2a3a8a' : cream; b.box(i * .56, 3 - Math.abs(i) * .16, -.6, .58, .2, 4.4, c, 'cloth'); b.box(i * .56, 1.85 - Math.abs(i) * .08, 1.62, .58, 2.2 + (i % 2) * .4, .14, c, 'cloth'); } for (const q of [-1, 1]) b.box(q * 1.95, 1.65, -.6, .14, 2.4, 4.4, red, 'cloth'); }, [0, 0, PIVOT[2]]);
    const bulbs = [];
    for (const q of [-1, 1]) {
      s.part(b => { for (let i = 0; i < 9; i++) b.box(0, .35 + i * .7, 0, .42, .7, .42, i % 2 ? cream : red, 'wood'); b.box(0, 6.6, 0, .8, .5, .8, gold, 'metal', 0, .785); }, [q * 4.4, 0, -4.4]);
      for (let i = 0; i < 9; i++) bulbs.push(s.part((b, l) => l.box(0, 0, 0, .34, .34, .3, i % 2 ? gold : '#ff5ad8'), [q * (4.4 - i * .5), 6.9 + Math.sin(i / 8 * PI / 2) * 2, -4.4]));
    }
    const hoop = s.part((b, l) => { for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; l.box(Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0, .66, .3, .3, i % 2 ? '#ff5a1f' : gold, 'plain', 0, 0, a + PI / 2); } }, [4.6, 6.2, -7]);
    hoop.rotation.order = 'YXZ'; hoop.rotation.y = YAW;
    const search = [-1, 1].map(q => { const g = s.part(null, [q * 5.4, .2, -4]); s.mesh(new THREE.CylinderGeometry(1.3, .15, 24, 12, 1, true), s.mat(q > 0 ? '#ff5ad8' : '#5ad8ff', .1), [0, 12, 0], g); s.part(b => { b.box(0, .2, 0, .8, .5, .8, '#3a3a50', 'metal'); }, [q * 5.4, 0, -4]); return [g, q]; });
    const FUSE = [-.62, 3.3, -2.3], fuse = s.part((b, l) => { l.box(0, 0, 0, .3, .3, .3, '#ffffff', 'plain', .7, .7); l.box(0, 0, 0, .5, .12, .12, gold); l.box(0, 0, 0, .12, .5, .12, gold); }, FUSE);
    s.ring(gold, 1.6, .16, [0, .07, 0], .8, s.group, false); s.ring(red, 2.1, .2, [0, .07, 0], .8, s.group, false);
    s.onOpen(0, () => { s.sound(200, 900, .5, 'sawtooth', .08); s.puff([0, 3, -3], [cream, red], { n: 30, speed: 6, up: 4, life: .8 }); });
    s.onOpen(.9, () => s.tune([523, 523, 659, 523, 784, 740], .13, 'square', .14, .07));
    const work = () => { const p = [(Math.random() - .5) * 12, 8 + Math.random() * 5, -5 - Math.random() * 3], c = ['#ff5a5a', '#ffd23d', '#5ad8ff', '#8aff8a', '#ff5ad8'][Math.random() * 5 | 0]; s.puff(p, [c, '#ffffff'], { n: 22, speed: 5, up: 1, g: 3, life: 1, size: .18 }); };
    s.every(1.6, work);
    s.onRide(.27, () => s.sound(500, 180, .15, 'square', .1));
    for (let i = 0; i < 6; i++) s.onRide(.3 + i * .04, () => { s.sound(800 + i * 160, 700 + i * 160, .06, 'square', .06); s.puff(FUSE, ['#ffd23d', '#ffffff'], { n: 8, speed: 2, up: 3, life: .3 }); });
    s.onRide(.55, () => { const m = muzzle(AIM); s.sound(130, 30, .8, 'sawtooth', .24); s.sound(700, 60, .5, 'square', .1); s.shake(1.1); s.puff(m, ['#ffffff', '#c8c8d8', '#8a8a9a'], { n: 60, speed: 6, up: 3, g: -1, life: 1.2, size: .42 }); s.puff(m, ['#ffb02e', '#ff5a1f', '#ffd23d'], { n: 50, speed: 10, up: 6, life: .7 }); s.shock(m, '#ffd23d', 3.5, .3); });
    s.onRide(.7, () => { s.tune([784, 988, 1319], .06, 'triangle'); s.puff([4.6, 6.2, -7], ['#ffd23d', '#ff5a1f'], { n: 40, speed: 6, up: 2, g: 2, life: .8 }); });
    const path = u => {
      const hop = seg(u, .04, .27), f = seg(u, .55, 1), m = muzzle(AIM);
      if (u < .27) return { dx: m[0] * hop, dy: m[1] * hop + Math.sin(hop * PI) * 2, dz: m[2] * hop, spin: -YAW * -hop, flip: -hop * .8, scale: 1 - hop * .25 };
      if (u < .55) { const back = ease(seg(u, .27, .4)); return { dx: m[0] * (1 - back * .6), dy: mix(m[1], 1.6, back), dz: mix(m[2], PIVOT[2] + .5, back), hide: true }; }   // hidden: the camera settles on the cannon
      return { dx: m[0] - Math.sin(YAW) * f * 9, dy: m[1] + f * 7 - f * f * 2.4, dz: m[2] - Math.cos(YAW) * f * 9, flip: -f * TAU * 3, spin: f * TAU, scale: 1 - f * .3, hide: u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const off = k > 0 ? seg(k, 0, .35) : 0, aim = mix(.08, AIM, ease(seg(k, .3, .75))), kick = hump(seg(u, .55, .72)), shiver = Math.sin(t * 50) * .05 * hump(seg(u, .3, .55));
        tarp.visible = off < 1; tarp.position.set(off * off * 7, off * 8, PIVOT[2] - off * 2); tarp.rotation.set(off * 1.4, YAW, -off * 2);
        barrel.rotation.x = aim; barrel.position.set(PIVOT[0] + shiver + Math.sin(YAW) * kick * .9, PIVOT[1] - kick * .25, PIVOT[2] + Math.cos(YAW) * kick * .9);
        const swell = 1 + seg(u, .35, .55) * (u < .55 ? .1 : 0); barrel.scale.set(swell, swell, 1);
        fuse.visible = k > .7; const burn = seg(u, .3, .55); fuse.position.set(FUSE[0] + burn * .3 + .08 * Math.sin(t * 9), FUSE[1] - burn * .7, FUSE[2] - burn * .4); fuse.rotation.z = t * 9; fuse.scale.setScalar(u > .28 ? 1.8 : 1);
        bulbs.forEach((g, i) => { g.visible = k > 0 ? (seg(k, .2, .8) * 9 > i % 9 && ((i + Math.floor(t * 7)) % 3 !== 0)) : i % 9 === 0; });
        hoop.visible = k > .6; hoop.scale.setScalar(spring(seg(k, .6, 1)) || .01); hoop.rotation.z = t * .8;
        for (const [g, q] of search) { g.visible = k > .4; g.rotation.set(Math.sin(t * .9 + q) * .25 - .1, 0, q * .2 + Math.sin(t * .7 * q) * .35); }
      }
    };
  });

  /* ---------- Paper Valley: get folded into a crane ---------- */
  def('origami', 'The Paper Crane', 'Stand on the paper and get folded', 1.8, 3.4, 2.2, ['#e8483a', '#fff8e8', '#ffd23d'], s => {
    const paper = '#fff8e8', red = '#e8483a', blue = '#4a8ac8';
    const sheet = s.part(null);
    s.part(b => { b.box(0, .07, 0, 2.3, .08, 2.3, red, 'cloth'); b.box(0, .12, 0, 1.6, .03, 1.6, paper, 'cloth', 0, .785); }, [0, 0, 0], sheet, true);
    const flaps = [0, 1, 2, 3].map(i => {
      const turn = s.part(null, [0, 0, 0], sheet, true); turn.rotation.y = i * PI / 2;
      return s.part(b => { for (let j = 0; j < 4; j++) { b.box(0, .07, -.18 - j * .36, 2.3 - j * .56, .08, .37, j % 2 ? paper : red, 'cloth'); } b.box(0, .12, -.7, .07, .03, 1.4, '#c8302a'); }, [0, 0, -1.15], turn, true);
    });
    const creases = s.part((b, l) => { for (const a of [.785, -.785]) l.box(0, .14, 0, .07, .03, 3.2, '#ffd23d', 'plain', 0, a); for (const q of [-1, 1]) { l.box(0, .14, q * 1.15, 2.3, .03, .08, '#ffd23d'); l.box(q * 1.15, .14, 0, .08, .03, 2.3, '#ffd23d'); } });
    const weight = s.part(b => { b.box(0, .2, 0, 1, .18, 1, '#4a4450', 'stone'); b.box(0, .34, 0, .36, .16, .36, '#c8a85a', 'metal'); });
    const crane = s.part((b, l) => {                                              // head to the north, sharp folds everywhere
      b.box(0, 0, 0, 1.3, .5, 2.2, red, 'cloth'); b.box(0, -.3, 0, .8, .4, 1.5, '#c8302a', 'cloth'); b.box(0, .2, 0, .9, .36, 1.6, paper, 'cloth');
      for (let i = 0; i < 5; i++) b.box(0, .2 + i * .42, -1.2 - i * .34, .44 - i * .05, .6, .5, i % 2 ? paper : red, 'cloth', -.65);
      b.box(0, 2.15, -3.1, .34, .34, .8, red, 'cloth'); b.box(0, 2, -3.6, .18, .2, .45, '#ffd23d', 'cloth', .4); for (const q of [-1, 1]) l.box(q * .2, 2.24, -3.15, .05, .12, .12, '#14100c');
      for (let i = 0; i < 6; i++) b.box(0, .2 + i * .4, 1.2 + i * .38, .5 - i * .08, .5, .55, i % 2 ? paper : red, 'cloth', .75);
    }, [0, .9, 0], s.group, true);
    const wings = [-1, 1].map(q => s.part(b => { for (let i = 0; i < 6; i++) { const d = 2 - i * .3; b.box(q * (.3 + i * .55), 0, i * .06, .57, .12, d, i % 2 ? paper : red, 'cloth'); b.box(q * (.3 + i * .55), .08, -d / 2 + .1, .57, .08, .18, blue, 'cloth'); } }, [q * .55, .2, 0], crane, true));
    const strings = [];
    for (const q of [-1, 1]) {
      s.part(b => { b.box(0, 3.8, 0, .3, 7.6, .3, '#c8a878', 'wood'); b.box(-q * 1.4, 7.5, 0, 3.2, .24, .24, '#8a5a3a', 'wood'); }, [q * 4.8, 0, -3.6]);
      for (let c = 0; c < 3; c++) strings.push(s.part(b => { for (let i = 0; i < 8 - c; i++) { const col = [red, '#ffd23d', blue, '#3aa85a', '#b85ac8'][(i + c) % 5]; b.box(0, -.3 - i * .66, 0, .34, .2, .34, col, 'cloth', 0, .785); for (const w of [-1, 1]) b.box(w * .32, -.18 - i * .66, 0, .44, .07, .28, col, 'cloth', 0, 0, w * .5); } b.box(0, -2.6 + c * .3, 0, .04, 5.2 - c * .6, .04, '#8a5a3a'); }, [q * (4.8 - c * 1.15), 7.4, -3.6]));
    }
    const flock = [0, 1, 2, 3].map(i => s.part(b => { const c = [red, blue, '#ffd23d', '#b85ac8'][i]; b.box(0, 0, 0, .4, .3, 1.1, c, 'cloth'); for (const q of [-1, 1]) b.box(q * .75, .25, 0, 1.3, .08, .7, c, 'cloth', 0, 0, q * .35); b.box(0, .5, -.7, .14, .7, .14, c, 'cloth', -.6); }, [0, -9, 0]));
    const light = s.marker('#2a3ae0');
    s.onOpen(0, () => { for (let i = 0; i < 5; i++) s.sound(900 + Math.random() * 500, 200, .06, 'sawtooth', .06, i * .09); s.puff([0, .5, 0], [paper, red], { n: 30, speed: 5, up: 4, g: 5, life: 1 }); });
    s.onOpen(1.2, () => s.tune([587, 784, 880, 1175], .12, 'triangle'));
    for (const at of [.04, .12, .2]) s.onRide(at, () => { s.sound(1400, 300, .09, 'sawtooth', .08); s.puff([0, 1, 0], [paper, '#ffb0a0'], { n: 12, speed: 3, up: 2, life: .5 }); });
    s.onRide(.3, () => { s.tune([523, 784, 1047], .07); s.puff([0, 1.2, 0], [paper, red, '#ffd23d'], { n: 60, speed: 6, up: 5, g: 4, life: 1 }); s.shock([0, 1, 0], '#ffd23d', 3, .35); });
    for (const at of [.46, .6, .74, .88]) s.onRide(at, () => s.sound(200, 420, .2, 'sine', .1));
    s.every(10, () => s.puff([(Math.random() - .5) * 9, .2, (Math.random() - .5) * 7 - 1], [red, blue, '#ffd23d', '#ff8ab8'], { n: 1, speed: .6, up: 4, g: -1, life: 2, size: .18 }));
    const path = u => {
      const v = seg(u, .42, 1);
      return { dy: ease(seg(u, .24, .36)) * 1.35 + v * v * 4 + v * 5, dz: .3 * seg(u, .24, .36) - v * v * 13 - v, dx: Math.sin(v * PI * 1.6) * 3 * v, spin: -Math.cos(v * PI * 1.6) * .5 * v, scale: 1 - v * .2, hide: (u > .2 && u < .3) || u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const open = k > 0 ? ease(seg(k, .05, .55)) : 0, wrap = ease(seg(u, .02, .28)), born = seg(u, .28, .38), p = path(u);
        flaps.forEach((f, i) => { const lag = sat(wrap * 1.45 - i * .15); f.rotation.x = k === 0 || open < 1 ? (1 - open) * 3.02 : lag * 1.75 + Math.sin(t * 2 + i) * .05 * (1 - wrap); });
        sheet.visible = u < .31; sheet.scale.setScalar(mix(.62, 1, open)); sheet.position.y = (1 - open) * .06;
        creases.visible = k > .4 && u < .02 && Math.sin(t * 5) > -.6;
        weight.visible = open < .1;
        crane.visible = born > 0 && u <= .98; crane.scale.setScalar(spring(born) * (1 - seg(u, .42, 1) * .2) || .01);
        crane.position.set(p.dx || 0, Math.max(.9, (p.dy || 0) - .5), p.dz || 0); crane.rotation.set(seg(u, .42, .6) * .14, p.spin || 0, -Math.sin(seg(u, .42, 1) * PI * 2) * .2);
        const beat = Math.sin(t * (u > .4 ? 11 : 3)) * (u > .4 ? .55 : .15) + .2;
        wings[0].rotation.z = -beat; wings[1].rotation.z = beat;
        strings.forEach((g, i) => { g.visible = k > .25; g.scale.y = spring(seg(k, .25 + i * .06, .65 + i * .06)) || .01; g.rotation.z = Math.sin(t * 1.6 + i) * .08; });
        flock.forEach((g, i) => { g.visible = k > .6; const a = t * .6 + i * TAU / 4; g.position.set(Math.cos(a) * 4.5, 8.5 + Math.sin(t * 2 + i) * .7 + i * .7, -3.5 + Math.sin(a) * 2.6); g.rotation.set(0, -a + PI, Math.sin(t * 6 + i) * .2); });
        light.show(seg(k, .3, 1));
      }
    };
  });

  /* ---------- Giant's Kitchen: fired out of the toaster ---------- */
  def('kitchen', 'The Giant Toaster', 'Jump in the toaster. Ding!', 1.7, 3, 2.2, ['#c87a30', '#ffd23d', '#e8b060'], s => {
    const chrome = '#d8dce8', shade = '#9aa0b4', hot = '#ff6a1f', TZ = -3.1, TOP = 3.2;
    const body = s.part((b, l) => {
      b.box(0, 1.65, 0, 5, 2.7, 2.3, chrome, 'metal'); b.box(0, 1.6, 0, 5.4, 2.2, 1.9, chrome, 'metal'); b.box(0, 3.05, 0, 4.7, .2, 2.1, chrome, 'metal');
      b.box(0, .25, 0, 5.3, .35, 2.5, '#3a3a44', 'metal'); for (const q of [-1, 1]) b.box(q * 2.2, .05, .8, .6, .2, .6, '#1c1c24', 'metal');
      for (const q of [-1, 1]) b.box(q * 1.15, 3.17, 0, 1.7, .08, 1, '#1c1418', 'metal');
      b.box(1.9, 1.7, 1.18, .24, 1.9, .06, '#2a2a34', 'metal'); b.box(-1.7, 1, 1.18, .8, .8, .12, '#3a3a44', 'metal', 0, 0, .785); l.box(-1.7, 1, 1.26, .12, .5, .04, '#ffffff', 'plain', 0, 0, -.7);
      for (let i = 0; i < 3; i++) b.box(-.3 - i * .1, 2.3 - i * .5, 1.17, 2.2, .14, .03, shade, 'metal');
    }, [0, 0, TZ]);
    const coils = s.part((b, l) => { for (const q of [-1, 1]) { l.box(q * 1.15, 3.23, 0, 1.5, .04, .72, hot); for (let i = -2; i <= 2; i++) l.box(q * 1.15 + i * .3, 3.25, 0, .1, .05, .74, '#ffd23d'); } l.box(-1.7, 2.3, 1.2, .5, .34, .08, '#8aff5a'); }, [0, 0, 0], body);
    const lever = s.part(b => b.box(0, 0, 0, .9, .34, .5, '#c82c44', 'metal'), [1.9, 2.5, 1.38], body);
    const bread = (b) => { b.box(0, 0, 0, 1.4, 1.5, .34, '#e8b060', 'sand'); b.box(0, .75, 0, 1.6, .5, .36, '#c87a30', 'sand'); b.box(0, -.08, .02, 1.14, 1.16, .34, '#f8d890', 'sand'); };
    const toast = [-1, 1].map(q => [s.part(bread, [q * 1.15, TOP, TZ], s.group, true), q]);
    const towel = s.part(b => { b.box(0, 3.36, 0, 3.4, .2, 2.5, '#c8e8f0', 'cloth'); for (let i = -1; i <= 1; i++) { b.box(i * 1.13, 2.35 - Math.abs(i) * .1, 1.34, 1.14, 2 + (i ? 0 : .4), .1, i ? '#c8e8f0' : '#d8485a', 'cloth'); b.box(i * 1.13, 2.4, -1.34, 1.14, 1.9, .1, '#c8e8f0', 'cloth'); } }, [0, 0, TZ]);
    for (const q of [-1, 1]) s.part((b, l) => {                                   // a butter knife and a fork stood on end
      b.box(0, .5, 0, 1.3, 1, 1.3, '#a8743c', 'wood'); b.box(0, 2.6, 0, .55, 3.4, .45, '#c8603a', 'wood');
      if (q < 0) { b.box(0, 5.8, 0, 1.1, 3.2, .2, chrome, 'metal'); b.box(.2, 7.6, 0, .7, .6, .2, chrome, 'metal'); }
      else { b.box(0, 4.8, 0, 1.3, .8, .24, chrome, 'metal'); for (let i = -1; i <= 1; i++) b.box(i * .5, 6.3, 0, .26, 2.4, .2, chrome, 'metal'); }
      l.box(0, 1.1, .7, .5, .5, .06, '#ffd23d', 'plain', 0, 0, .785);
    }, [q * 4.7, 0, -3.6]);
    s.part(b => { b.box(0, .08, 0, 3.2, .14, 3.2, '#f4ecd8', 'cloth'); b.box(0, .12, 0, 2.6, .12, 2.6, '#c84a4a', 'cloth'); });
    const pad = s.ring('#ffd23d', 1.8, .2, [0, .2, 0]), light = s.beam(hot, { r: 2, h: 22, at: [0, 2.8, TZ], op: .14, top: .6 });
    s.onOpen(0, () => s.sound(300, 120, .4, 'sine', .1));
    s.onOpen(.9, () => { s.sound(120, 90, .2, 'square', .14); s.sound(1760, 1750, .5, 'triangle', .09, .2); s.puff([0, 3.5, TZ], ['#ffffff', '#ffb02e'], { n: 26, speed: 3, up: 3, g: -1, life: 1 }); });
    s.every(8, () => s.puff([(Math.random() < .5 ? -1 : 1) * 1.15 + (Math.random() - .5), 3.4, TZ], ['#ffb02e', '#ffffff', '#ffd23d'], { n: 1, speed: .4, up: 4, g: -2, life: 1.4, size: .2 }));
    s.onRide(.27, () => s.sound(600, 200, .18, 'square', .1));
    s.onRide(.36, () => { s.sound(180, 60, .2, 'square', .16); s.shake(.4); });
    for (let i = 0; i < 5; i++) s.onRide(.39 + i * .045, () => { s.sound(900, 880, .04, 'square', .07); s.puff([0, 3.4, TZ], ['#ff5a1f', '#8a8a92'], { n: 14, speed: 3, up: 3, g: -2, life: .7, size: .26 }); });
    s.onRide(.62, () => { s.sound(2093, 2080, .9, 'triangle', .14); s.sound(150, 700, .4, 'sawtooth', .1); s.shake(.8); s.puff([0, 3.5, TZ], ['#ffd23d', '#ffffff', '#c87a30'], { n: 70, speed: 8, up: 8, life: .9 }); s.shock([0, 3.5, TZ], '#ffd23d', 3.5, .35); });
    const path = u => {
      const hop = seg(u, .04, .28), sink = seg(u, .28, .36), f = seg(u, .62, 1);
      if (u < .62) return { dx: -1.15 * hop, dy: hop * TOP + Math.sin(hop * PI) * 1.8 - sink * 1.4, dz: TZ * hop, scale: 1 - sink * .2, hide: u > .35 };
      return { dx: -1.15 * (1 - f), dy: TOP + Math.sin(f * PI * .62) * 8.5, dz: TZ - f * 6, flip: -ease(f) * TAU * 2, spin: f * PI, scale: 1 - f * .2, hide: u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const off = k > 0 ? seg(k, 0, .4) : 0, down = seg(u, .3, .37) * (u < .62 ? 1 : 0), cook = seg(u, .36, .6) * (u < .62 ? 1 : 0), jump = hump(seg(u, .62, .74));
        towel.visible = off < 1; towel.position.set(-off * off * 5, Math.sin(off * PI) * 2 - off * off * 3, TZ + off * 2); towel.rotation.z = off * 1.6;
        body.position.set(Math.sin(t * 55) * .07 * cook, jump * .6, TZ); body.scale.set(1 + jump * .06, 1 - jump * .08 + cook * .04, 1);
        coils.visible = k > .42; lever.position.y = mix(2.5, 1, down || (k > .4 && k < .5 ? 1 : 0));
        for (const [g, q] of toast) {
          const f = seg(u, .62, 1), idle = k > .7 && u === 0 ? Math.abs(Math.sin(t * 2.4 + q)) * .5 : 0;
          if (f > 0) { g.position.set(q * (1.15 + f * 2.6), TOP + Math.sin(f * PI * .7) * 7, TZ - f * 3); g.rotation.set(f * 7 * q, 0, f * 5); }
          else { g.position.set(q * 1.15, mix(2.55, 3.2 + idle, seg(k, .45, .7)) - down * 1.2, TZ); g.rotation.set(0, 0, 0); }
          g.visible = q > 0 || u < .1 || u >= .62;
        }
        pad.material.opacity = k > .4 ? .5 + Math.sin(t * 4) * .3 : 0;
        light.show(seg(k, .4, 1) * (1 + cook * 1.6));
      }
    };
  });

  /* ---------- Mirror Lake: your reflection pulls you through ---------- */
  def('mirror', 'Through the Looking Glass', 'Take your reflection’s hand', 1.7, 3, 2.4, ['#ffffff', '#c8d8ff'], s => {
    const gold = '#d8b860', MZ = -3.2, MY = 3.6;
    s.disc('#2a3a6a', 2.6, [0, .05, -.3]); const ripples = [0, 1, 2].map(() => s.ring('#c8d8ff', 1, .07, [0, .09, -.3], 0));
    s.part(b => {
      for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; b.box(Math.cos(a) * 2.5, MY + Math.sin(a) * 3.4, 0, .85, .55, .6, i % 2 ? gold : '#b89840', 'metal', 0, 0, a + PI / 2); if (i % 5 === 0) b.box(Math.cos(a) * 2.95, MY + Math.sin(a) * 3.95, 0, .5, .5, .4, '#e8d080', 'metal', 0, 0, .785); }
      b.box(0, MY + 4.2, 0, 1.4, 1, .7, gold, 'metal', 0, 0, .785); for (const q of [-1, 1]) { b.box(q * 2.7, .8, 0, .7, 1.6, .8, '#5a5a9a', 'stone'); b.box(q * 2.7, .15, .2, 1.4, .3, 1.8, '#4a4a84', 'stone'); }
    }, [0, 0, MZ]);
    const oval = (r, ry, op, color, add = false) => { const m = s.mesh(new THREE.CircleGeometry(1, 30), s.mat(color, op, add), [0, MY, MZ]); m.scale.set(r, ry, 1); return m; };
    const dull = oval(2.3, 3.2, 1, '#3a3a58'), glass = oval(2.3, 3.2, .92, '#9ab4f8'), depth = oval(1.6, 2.4, .5, '#5a6ad8'); depth.position.z += .02;
    const cracks = s.part(b => { for (const [x, y, h, a] of [[-.7, 1, 3, .5], [.6, -.6, 2.4, -.7], [.3, 1.6, 1.6, 1.3], [-.4, -1.4, 1.8, -.2]]) b.box(x, y, 0, .08, h, .04, '#c8d0e8', 'plain', 0, 0, a); }, [0, MY, MZ + .08]);
    const waves = [0, 1, 2].map(() => { const m = s.mesh(new THREE.RingGeometry(.93, 1, 36), s.mat('#ffffff', 0), [0, MY, MZ + .06]); return m; });
    const twin = s.part((b, l) => {                                               // a pale you, waving from the other side
      const c = '#4a5ac8', d = '#2a3a8a'; l.box(0, 0, 0, .8, .9, .08, d); l.box(0, .9, 0, 1, .85, .08, c); for (const q of [-1, 1]) { l.box(q * .78, 1.05, 0, .62, .24, .06, c, 'plain', 0, 0, q * .35); l.box(q * .22, .98, .06, .2, .14, .04, '#ff3a5a'); l.box(q * .25, -.7, 0, .26, .55, .07, d); }
      l.box(0, .66, .06, .46, .07, .03, '#ffffff'); l.box(-.56, -.05, 0, .2, .75, .06, c, 'plain', 0, 0, -.25);
    }, [0, 2.1, MZ + .12], s.group, true);
    const wave = s.part((b, l) => { l.box(0, .36, 0, .22, .75, .06, '#4a5ac8'); l.box(0, .84, 0, .34, .3, .07, '#8a9ae8'); }, [.52, .3, 0], twin, true);
    const arm = s.part(null), fore = s.stick('#8a9ae8', .42, true, arm), hand = s.part((b, l) => { l.box(0, 0, 0, .8, .66, .4, '#8a9ae8'); for (let i = -1; i <= 1; i++) l.box(i * .28, .05, .42, .2, .22, .55, '#c8d8ff'); l.box(-.5, -.1, .25, .24, .24, .4, '#c8d8ff', 'plain', 0, .5); }, [0, 0, 0], arm, true);
    const drape = s.part(b => { for (let i = -3; i <= 3; i++) b.box(i * .7, -Math.abs(i) * .12, (i % 2) * .08, .74, 5.6 - Math.abs(i) * .7, .2, i % 2 ? '#5a2a6a' : '#6a3478', 'cloth'); b.box(0, 3.1, 0, 5.4, .5, .5, '#c8a85a', 'metal'); }, [0, MY, MZ + .45]);
    const shards = []; for (let i = 0; i < 10; i++) shards.push(s.part((b, l) => { l.box(0, 0, 0, .3, 1.1 - (i % 3) * .2, .08, i % 2 ? '#c8d8ff' : '#ffffff', 'plain', 0, 0, .4); }, [0, -9, 0]));
    const light = s.beam('#8aa8ff', { r: 1.8, h: 24, at: [0, 4, MZ - .8], op: .18, top: .5 });
    s.onOpen(.1, () => { s.sound(400, 90, .7, 'sine', .1); });
    s.onOpen(1.1, () => { s.tune([880, 1175, 1319, 1760], .11, 'sine', .6, .07); s.puff([0, MY, MZ + .4], ['#ffffff', '#c8d8ff'], { n: 40, speed: 5, up: 3, g: 1, life: 1 }); });
    s.every(9, () => s.puff([(Math.random() - .5) * 4.4, MY + (Math.random() - .5) * 6, MZ + .3], ['#ffffff', '#b8c8ff'], { n: 1, speed: .3, up: .6, g: -.5, life: 1.2 }));
    s.onRide(.04, () => s.sound(200, 600, .8, 'sine', .11));
    s.onRide(.36, () => { s.sound(1000, 1400, .12, 'square', .1); s.puff([0, 1, -.3], '#ffffff', { n: 24, speed: 4, up: 2, life: .5 }); });
    s.onRide(.42, () => s.sound(1400, 150, 1, 'sawtooth', .09));
    s.onRide(.74, () => { s.sound(300, 1600, .6, 'sine', .13); s.shake(.5); s.puff([0, MY, MZ + .3], ['#ffffff', '#c8d8ff', '#8a9ae8'], { n: 60, speed: 7, up: 3, g: 2, life: 1 }); s.shock([0, MY, MZ + .4], '#c8d8ff', 3.4, .4); });
    const path = u => {
      const pull = ease(seg(u, .42, .76)), away = seg(u, .76, .96);
      return { dy: pull * 2.6 + away * .5, dz: pull * (MZ + .75) - away * .2, spin: pull * TAU * 2, flip: -pull * .7 * (1 - away), scale: 1 - pull * .25 - away * .7, hide: u > .93 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const fall = k > 0 ? seg(k, 0, .4) : 0, wake = k > 0 ? seg(k, .25, .7) : 0;
        drape.visible = fall < 1; drape.position.y = MY - ease(fall) * 3.5; drape.scale.y = 1 - ease(fall) * .9;
        dull.visible = wake < 1; dull.material.opacity = 1 - wake; cracks.visible = wake < .5;
        glass.material.opacity = .92 * wake; depth.material.opacity = (.45 + Math.sin(t * 2) * .15) * wake; depth.scale.set(1.6 + Math.sin(t * 1.3) * .15, 2.4 + Math.cos(t * 1.7) * .2, 1);
        waves.forEach((w, i) => { const v = (t * .45 + i / 3) % 1; w.scale.set(.2 + v * 2.05, .28 + v * 2.85, 1); w.material.opacity = wake * (1 - v) * .8; });
        twin.visible = k > .7 && u < .9; twin.position.y = 2.1 + Math.sin(t * 2) * .12; twin.scale.setScalar((1 + seg(u, 0, .3) * .25) * (1 - seg(u, .76, .9))); wave.rotation.z = u > 0 ? -.3 : -.4 + Math.sin(t * 7) * .5;
        const reach = ease(seg(u, .06, .36)), p = path(u), shoulder = [-.5, 2.2, MZ + .15];
        const palm = u < .42 ? lerp3(shoulder, [-.25, 1, -.45], reach) : [p.dx || -.25 * (1 - seg(u, .42, .7)), (p.dy || 0) + mix(1, .4, seg(u, .42, .7)), (p.dz || 0) - .45 * (1 - seg(u, .42, .76))];
        arm.visible = u > .06 && u < .82; s.span(fore, shoulder, palm); hand.position.set(...palm);
        shards.forEach((g, i) => { g.visible = k > .5; const a = t * .35 + i * TAU / 10; g.position.set(Math.cos(a) * 4.2, MY + 1.4 + Math.sin(a * 2 + i) * 2.6, MZ + Math.sin(a) * 1.4); g.rotation.set(0, t + i, Math.sin(t + i) * .4); });
        ripples.forEach((r, i) => { const v = (t * .4 + i / 3) % 1; r.scale.setScalar(.3 + v * 2.2); r.material.opacity = wake * (1 - v) * .7; });
        light.show(seg(k, .4, 1));
      }
    };
  });

  /* ---------- Honey Throne: a bungee made of honey ---------- */
  def('hive', 'The Honey Yo-Yo', 'Step in the honey drop. Boing!', 1.8, 3.2, 2.4, ['#ffb000', '#ffd23d'], s => {
    const wax = '#c88a14', deep = '#8a5606', black = '#2a1c10', yellow = '#ffd23d', HZ = -1.4, MOUTH = [0, 3.6, HZ + .5];
    for (let r = 0; r < 2; r++) s.part(b => { for (const a of [0, 1.047, 2.094]) b.box(0, .05 + r * .03, 0, 3.6 - r * 1.3, .1, 2.1 - r * .75, r ? '#ffd84a' : deep, 'scale', 0, a); });
    for (const q of [-1, 1]) {
      s.part(b => { for (let i = 0; i < 6; i++) for (const a of [0, 1.047, 2.094]) b.box(0, .5 + i * 1.04, 0, 1.3 - (i % 2) * .14, 1.02, .75, i % 2 ? '#5a3404' : deep, 'scale', a); }, [q * 3.8, 0, -2.8]);
      s.part(b => { for (const a of [0, 1.047, 2.094]) b.box(0, 1.2, 0, 1.6, 2.4, .9, wax, 'scale', a); }, [q * 5.2, 0, -2.6]);
    }
    s.part(b => { b.box(0, 6.4, -2.8, 8.4, .6, .8, '#5a3404', 'wood'); b.box(0, 6.4, HZ - .6, .6, .5, 2, '#5a3404', 'wood'); });
    const hive = s.part((b, l) => {                                               // the royal pantry, hanging open-side down
      [[2, .15], [3, .6], [3.6, 1.1], [3.7, 1.6], [3, 2.1], [2, 2.55], [1, 2.95]].forEach(([w, y], i) => { for (const a of [0, 1.047, 2.094]) b.box(0, y, 0, w, .5, w * .58, i % 2 ? '#a86408' : '#ffd040', 'scale', a); });
      b.box(0, -.12, 0, 1.3, .12, 1.3, '#2a1400');
    }, [0, 3.6, HZ], s.group, true);
    const cap = s.part((b, l) => { for (const a of [0, 1.047, 2.094]) b.box(0, 0, 0, 2.1, .3, 1.2, '#ffe88a', 'scale', a); b.box(0, -.18, 0, .7, .14, .7, '#c82c44', 'cloth', 0, .785); }, [0, 3.35, HZ], s.group, true);
    const queen = s.part((b, l) => {                                              // her majesty, perched and nosy
      for (let i = 0; i < 3; i++) b.box(0, 0, -.3 - i * .4, 1.3 - i * .15, 1.05 - i * .12, .42, i % 2 ? black : yellow, 'fur');
      b.box(0, .15, .2, 1.1, 1, .7, yellow, 'fur');
      for (const q of [-1, 1]) { l.box(q * .28, .28, .57, .3, .38, .06, '#14060a'); l.box(q * .34, .38, .62, .1, .12, .03, '#ffffff'); b.box(q * .25, .82, .35, .08, .4, .08, black); b.box(q * .44, -.02, .57, .22, .14, .04, '#ff6a8a'); b.box(q * .8, .55, -.45, 1, .08, .7, '#e8f8ff', 'plain', 0, 0, q * .5); }
      for (let i = -1; i <= 1; i++) l.box(i * .26, .82 - Math.abs(i) * .08, .1, .16, .4, .16, '#ffe88a', 'plain', 0, .785);
    }, [2.4, 3.6, -.9], s.group, true);
    const honey = s.mat('#ffa000', .62, false), strand = s.part(null);
    s.mesh(new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(PI / 2), honey, [0, 0, 0], strand);
    const blob = s.part((b, l) => { l.box(-.42, .42, .72, .2, .34, .06, '#fff4c0', 'plain', 0, -.5, -.6); l.box(-.62, .08, .74, .1, .12, .05, '#fff4c0'); }, [0, -9, 0]);
    s.mesh(new THREE.SphereGeometry(1, 14, 10), honey, [0, 0, 0], blob);
    const bees = [0, 1, 2].map(() => s.part((b, l) => { b.box(0, 0, 0, .34, .3, .44, yellow, 'fur'); b.box(0, 0, -.06, .36, .32, .12, black); for (const q of [-1, 1]) l.box(q * .24, .2, 0, .34, .04, .22, '#e8f8ff', 'plain', 0, 0, q * .5); }, [0, -9, 0]));
    const light = s.marker('#1ab4ff', { at: [0, 2.6, .9], r: 1 });
    s.onOpen(.15, () => { s.sound(200, 800, .2, 'square', .1); s.puff(MOUTH, ['#ffd84a', '#ffffff'], { n: 30, speed: 5, up: 1, g: 6 }); s.shake(.25); });
    s.onOpen(.7, () => s.sound(500, 120, 1.1, 'sine', .11));
    s.onOpen(1.9, () => { s.sound(100, 260, .2, 'sine', .14); s.puff([0, .3, 0], ['#ffb000', yellow], { n: 30, speed: 4, up: 3, g: 9, life: .7, size: .2 }); });
    s.every(6, () => { const q = Math.random() < .5 ? -1 : 1; s.puff([q * (1 + Math.random()), 4.1, HZ + .6], ['#ffb000', yellow], { n: 1, speed: .2, up: 0, g: 7, life: .9, size: .18 }); });
    s.onRide(.04, () => s.sound(150, 90, .3, 'sine', .16));
    s.onRide(.22, () => { s.sound(300, 80, .6, 'sine', .15); });
    s.onRide(.42, () => { s.sound(90, 900, .35, 'sine', .2); s.sound(130, 1200, .35, 'triangle', .1); s.shake(.5); s.puff([0, .3, 0], ['#ffb000', yellow], { n: 40, speed: 6, up: 3, g: 9, life: .7, size: .22 }); });
    s.onRide(.54, () => { s.sound(200, 80, .25, 'square', .15); s.puff(MOUTH, ['#ffb000', yellow], { n: 30, speed: 5, up: 2, g: 9, life: .7 }); });
    for (const at of [.59, .65, .71]) s.onRide(at, () => { s.sound(160, 120, .1, 'square', .12); s.shake(.25); });
    s.onRide(.76, () => { s.sound(700, 100, .4, 'square', .12); s.sound(200, 1500, .6, 'sine', .11); s.shake(.9); s.puff([0, 6.4, HZ - .8], ['#ffb000', yellow, '#fff0a0'], { n: 80, speed: 8, up: 6, g: 8, life: 1.1, size: .24 }); s.shock([0, 6.2, HZ - .6], yellow, 2.4, .3); });
    const drop = u => {                                                           // the goblin's height while the honey has hold
      if (u < .42) return { y: -.3 * hump(seg(u, .1, .3) * .8) - .35 * ease(seg(u, .22, .42)), z: 0 };
      const v = seg(u, .42, .54);
      return { y: mix(-.35, MOUTH[1] - .4, v * v), z: MOUTH[2] * ease(v) };
    };
    const path = u => {
      if (u < .54) { const d = drop(u); return { dy: Math.max(0, d.y), dz: d.z, scale: 1 - hump(seg(u, .22, .46)) * .14, spin: Math.sin(u * 40) * .2 * seg(u, .06, .2) }; }
      if (u < .76) return { dy: 3.4, dz: HZ, hide: true };
      const v = seg(u, .76, 1);
      return { dy: 5.4 + v * 7 - v * v * 4, dz: HZ - 1 - v * 12, dx: Math.sin(v * 5) * 1.4 * v, flip: -v * TAU * 3, spin: v * TAU * 2, scale: 1 - v * .25, hide: u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const pop = k > 0 ? seg(k, .05, .3) : 0, pour = k > 0 ? ease(seg(k, .28, .8)) : 0;
        cap.position.set(pop * 3, 3.35 - pop * pop * 3.15, HZ + pop * 1.6); cap.rotation.z = -pop * 3; cap.visible = pop < 1;
        const gulp = u > .54 && u < .76 ? Math.sin(seg(u, .56, .76) * PI * 7) * .09 : hump(seg(u, .76, .86)) * .15;
        hive.scale.set(1 + gulp, 1 - gulp * .7, 1 + gulp); hive.rotation.z = Math.sin(t * 1.1) * .025 + gulp * .5;
        const d = drop(u), held = u < .54;
        const low = mix(MOUTH[1], .6 + Math.sin(t * 2.6) * .12, k > 0 ? spring(seg(k, .28, .85)) : 0);
        const at = u > 0 ? [0, d.y + .62, d.z] : [Math.sin(t * 1.3) * .1, low, 0];
        const show = pour > .05 && held;
        blob.visible = strand.visible = show;
        const wob = Math.sin(t * 7) * .05, squash = hump(seg(u, .2, .46)) * .28, grow = Math.min(1, pour * 1.4) * (u > 0 ? mix(.9, 1.05, seg(u, 0, .12)) : .72);
        blob.position.set(...at); blob.scale.set(grow * (1 + wob + squash), grow * (1 - wob - squash * .7) * (1 + hump(seg(u, .44, .54)) * .5), grow);
        s.span(strand, MOUTH, [at[0], at[1] + .5 * grow, at[2]]);
        const thick = .2 * (1 - hump(seg(u, .26, .46)) * .6); strand.scale.x = strand.scale.y = thick;
        queen.visible = true; queen.position.y = 3.7 + Math.sin(t * 2.2) * .2 + hump(seg(u, .5, .8)) * .5; queen.rotation.y = -.35 + Math.sin(t * .9) * .3; queen.rotation.z = gulp;
        bees.forEach((g, i) => { g.visible = k > .4; const a = t * (2.2 + i * .4) + i * 2.1; g.position.set(Math.cos(a) * (2.4 + i * .5), 2.8 + i * .7 + Math.sin(a * 2) * .5, HZ + Math.sin(a) * 1.6); g.rotation.y = -a; });
        light.show(seg(k, .4, 1));
      }
    };
  });

  /* ---------- Ghost Railway: the midnight train takes you up ---------- */
  def('railway', 'The Midnight Train', 'All aboard! Mind the gap', 1.8, 3.4, 2.8, ['#5affc8', '#c8fff0'], s => {
    const ghost = '#5affc8', coal = '#242c3c', wall = '#4a5a74', TZ = -3;
    s.part(b => { for (let i = -12; i <= 12; i++) b.box(i * .55, .05, TZ, .26, .08, 2.4, '#5a4a3a', 'wood'); for (const q of [-.75, .75]) b.box(0, .12, TZ + q, 13.4, .1, .16, '#9aa4b8', 'metal'); b.box(0, .05, -1.2, 9, .08, .5, '#d8b83a', 'stone'); b.box(0, .04, -.2, 9, .06, 1.5, '#4a4e5a', 'wood'); });
    const lamps = [];
    for (const q of [-1, 1]) {
      s.part(b => { b.box(0, 2.6, 0, .3, 5.2, .3, coal, 'metal'); b.box(0, .25, 0, .8, .5, .8, coal, 'stone'); b.box(0, 5.4, 0, 1, 1.7, .6, coal, 'metal'); }, [q * 4.6, 0, -4.9]);
      lamps.push(['#ff3a3a', '#3aff8a'].map((c, i) => s.part((b, l) => l.box(0, 0, 0, .56, .56, .14, c, 'plain', 0, 0, .785), [q * 4.6, 5.8 - i * .8, -4.54])));
    }
    const train = s.part(null);
    s.part((b, l) => {                                                            // open carriage at the middle, engine leading west
      b.box(0, .75, 0, 3.6, .3, 2, wall, 'wood'); b.box(0, 2, -.9, 3.6, 2.4, .2, wall, 'wood'); for (const q of [-1, 1]) { b.box(q * 1.45, 2, .9, .7, 2.4, .2, wall, 'wood'); b.box(q * 1.75, 2, 0, .2, 2.4, 2, wall, 'wood'); l.box(q * 1.45, 2.25, 1.02, .42, .8, .06, ghost); l.box(q * 1.02, 2, 1.04, .12, 2.4, .08, '#ffd27a'); }
      b.box(0, 3.3, 0, 4, .3, 2.4, coal, 'roof'); b.box(0, 3.55, 0, 3.2, .22, 1.7, coal, 'roof'); l.box(0, 3.12, 1.06, 1.9, .16, .08, '#ffd27a'); l.box(0, 2.1, -.78, .9, .9, .05, ghost, 'rune');
      b.box(-4.1, 1.7, 0, 2.6, 1.6, 1.7, coal, 'metal'); b.box(-2.55, 2.1, 0, 1, 2.6, 2, wall, 'metal'); b.box(-2.55, 3.55, 0, 1.3, .3, 2.3, coal, 'roof'); l.box(-2.55, 2.5, 1.04, .6, .8, .06, ghost);
      b.box(-4.6, 3, 0, .6, 1.3, .6, coal, 'metal'); b.box(-4.6, 3.75, 0, .95, .3, .95, coal, 'metal'); for (const x of [-3.5, -4.7]) b.box(x, 1.7, 0, .18, 1.75, 1.85, '#c8a85a', 'metal');
      b.box(-5.55, 1.7, 0, .4, 1.2, 1.3, '#c8a85a', 'metal'); l.box(-5.78, 1.95, 0, .1, .7, .7, '#e8fff4', 'plain', .785); b.box(-5.7, .8, 0, .9, .34, 1.9, '#c82c3a', 'metal', 0, 0, .25);
      b.box(-3.6, .75, 0, 4, .3, 1.6, coal, 'metal'); b.box(2.05, .9, 0, .5, .14, .3, coal, 'metal');
    }, [0, 0, 0], train, true);
    const wheels = []; for (const x of [-5, -3.8, -2.6, -1.3, 1.3]) wheels.push(s.part((b, l) => { b.box(0, 0, 0, .7, .7, .2, '#4a5460', 'metal'); b.box(0, 0, .01, .7, .7, .18, '#4a5460', 'metal', 0, 0, .785); l.box(0, 0, .12, .16, .5, .03, ghost); }, [x, .6, .95], train, true));
    const rails = []; for (let i = 0; i < 16; i++) rails.push(s.part((b, l) => { l.box(0, 0, 0, .16, .1, 2.1, ghost); for (const q of [-.75, .75]) l.box(0, .06, q, .95, .08, .12, '#c8fff0'); }, [0, -9, 0]));
    const light = s.beam(ghost, { r: 1.4, h: 24, at: [0, 3.6, TZ], op: .11, top: .5 });
    s.onOpen(0, () => { s.sound(660, 660, .15, 'square', .08); s.sound(880, 880, .15, 'square', .08, .2); });
    s.onOpen(.4, () => { s.sound(330, 311, 1, 'sawtooth', .1); s.sound(262, 247, 1, 'sawtooth', .1); });
    for (let i = 0; i < 7; i++) s.onOpen(.7 + i * i * .035, () => s.sound(120, 60, .1, 'sawtooth', .09));
    s.onOpen(2.5, () => { s.puff([0, .8, -2], ['#c8fff0', '#8ab8e8'], { n: 40, speed: 5, up: 1, g: -1, life: 1, size: .34 }); s.sound(200, 80, .7, 'sine', .1); });
    s.every(7, () => s.puff([train.position.x - 4.6, train.position.y + 4.1, train.position.z], ['#c8fff0', '#8ab8c8'], { n: 2, speed: .5, up: 3, g: -1.5, life: 1.5, size: .36 }));
    s.onRide(.3, () => { s.sound(392, 370, .8, 'sawtooth', .12); s.sound(311, 294, .8, 'sawtooth', .12); });
    for (let i = 0; i < 9; i++) s.onRide(.42 + i * (.08 - i * .005), () => { s.sound(130, 60, .09, 'sawtooth', .1); s.puff([train.position.x - 2, train.position.y + .5, train.position.z + 1], ghost, { n: 8, speed: 3, up: 1, life: .5 }); });
    const go = u => { const v = seg(u, .4, 1); return [-12 * v * v - v, 8 * v * v * v + v * v, -4 * v * v]; };
    const path = u => {
      const hop = seg(u, .03, .26), d = go(u);
      return { dx: d[0], dy: hop * .9 + Math.sin(hop * PI) * 1.3 + d[1], dz: (TZ + .35) * hop + d[2], spin: PI * ease(seg(u, .22, .32)) + Math.sin(u * 40) * .25 * seg(u, .5, .7), hide: u > .99 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const come = k > 0 ? seg(k, .15, .9) : 0, d = go(u);
        train.visible = come > 0;
        train.position.set((1 - come) ** 2 * 17 + d[0], d[1] + Math.sin(t * 2) * .03, TZ + d[2]); train.rotation.z = -seg(u, .55, .9) * .28;
        train.scale.setScalar(1 - seg(u, .8, 1) * .15);
        wheels.forEach(w => w.rotation.z = (train.position.x * -2.4));
        for (const [red, green] of lamps) { red.visible = k < .05 || (k < .4 && t % .3 < .15); green.visible = k >= .4; }
        rails.forEach((r, i) => { const v = .45 + i * .036; const q = go(v); r.visible = u > .4 && v < u + .28; r.position.set(q[0] - 3, q[1] + .12, TZ + q[2]); const n = go(v + .02); r.rotation.z = Math.atan2(q[1] - n[1], q[0] - n[0]); });
        light.show(seg(k, .1, 1) * (1 - seg(u, .5, .8)));
      }
    };
  });

  /* ---------- Skeleton Wedding: a honeymoon down the big hole ---------- */
  def('wedding', 'The Honeymoon Hole', 'Take the plunge', 1.7, 3.4, 2.6, ['#ff5ac8', '#ffffff', '#ffb0e0'], s => {
    const bone = '#e8dfc4';
    const pit = s.part(null);
    ['#8a4a8a', '#64306a', '#451c4e', '#2c0e34', '#180620', '#07010a'].forEach((c, i) => s.disc(c, 2.3 - i * .36, [0, .045 + i * .007, i * .13], 1, pit));
    const swirl = [0, 1, 2].map(i => { const m = s.mesh(new THREE.RingGeometry(.86, 1, 30, 1, 0, PI * 1.3), s.mat('#ff5ac8', .6), [0, .095 + i * .003, 0]); m.rotation.x = -PI / 2; return m; });
    const rim = s.part(b => { for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, south = Math.max(0, Math.sin(a)); b.box(Math.cos(a) * 2.45, .14, Math.sin(a) * 2.45, .72, .28 - south * .14 + (i % 2) * .08, .5, i % 2 ? '#6a5a72' : '#8a7a92', 'stone', 0, -a + PI / 2); } });
    const slab = s.part((b, l) => {
      for (const [w, d] of [[4.6, 3.2], [3.2, 4.6], [4, 4]]) b.box(0, 0, 0, w, .2, d, '#9a8aa8', 'stone');
      for (const q of [-1, 1]) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; l.box(q * .45 + Math.cos(a) * .7, .12, Math.sin(a) * .7, .32, .03, .14, '#ffd860', 'plain', 0, -a + PI / 2); }
      for (let i = 0; i < 6; i++) b.box(Math.cos(i) * .34, .13, 1.45 + Math.sin(i * 2) * .25, .34, .12, .34, i % 2 ? '#e8387a' : '#ffffff', 'leaf', 0, i);
    }, [0, .2, 0], s.group, true);
    const hands = [];
    for (let i = 0; i < 6; i++) {
      const a = PI * (.95 + i * .22), at = [Math.cos(a) * 2.05, 0, Math.sin(a) * 2.05];
      hands.push([s.part((b, l) => { b.box(0, .5, 0, .2, 1, .2, bone, 'bone'); b.box(0, 1.08, 0, .46, .3, .2, bone, 'bone'); for (let f = -1; f <= 1; f++) b.box(f * .18, 1.38, 0, .11, .38, .12, bone, 'bone', 0, 0, -f * .2); b.box(.3, 1.12, 0, .1, .3, .12, bone, 'bone', 0, 0, -.9); if (i % 2) l.box(0, .92, 0, .26, .1, .26, '#ffd860'); }, at), at]);
    }
    for (const q of [-1, 1]) {
      s.part(b => { b.box(0, 2.3, 0, .5, 4.6, .5, bone, 'bone'); b.box(0, .3, 0, 1.1, .6, 1.1, '#4a3a54', 'stone'); for (let i = 0; i < 5; i++) b.box((i % 2 - .5) * .4, .9 + i * .85, .2, .5, .4, .4, '#3a6a4a', 'leaf', i); }, [q * 2.9, 0, -3.4]);
      s.part((b, l) => { b.box(0, .9, 0, 1.2, 1.8, .34, '#6a5a72', 'stone'); b.box(0, 1.95, 0, .9, .34, .34, '#6a5a72', 'stone'); b.box(0, 1.2, .2, .16, .9, .06, '#2a1a30'); b.box(0, 1.4, .2, .6, .16, .06, '#2a1a30'); }, [q * 4.6, 0, -3]).rotation.y = -q * .3;
    }
    const roses = [];
    for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; roses.push(s.part((b, l) => { b.box(0, 0, 0, .85, .75, .65, '#3a6a4a', 'leaf', a); b.box((i % 3 - 1) * .18, .1, .35, .44, .44, .3, i % 2 ? '#e8387a' : '#ff8ac8', 'leaf', 0, 0, i); if (i % 4 === 2) l.box(0, -.55, .1, .24, .34, .24, '#ffd27a'); }, [Math.cos(a) * 2.9, 4.5 + Math.sin(a) * 2.2, -3.4])); }
    const hearts = [0, 1, 2, 3, 4, 5, 6].map(() => s.part((b, l) => { for (const q of [-1, 1]) l.box(q * .2, .12, 0, .42, .42, .12, '#ff5a9a', 'plain', 0, 0, .785); l.box(0, -.08, 0, .48, .48, .1, '#ff5a9a', 'plain', 0, 0, .785); }, [0, -9, 0]));
    const light = s.beam('#ff5ac8', { r: 1.9, h: 24, op: .14, top: .7 });
    s.onOpen(0, () => { s.sound(70, 45, 1.4, 'sawtooth', .16); s.shake(.6); s.puff([0, .3, 0], ['#8a7a92', '#c8b8c8'], { n: 50, speed: 5, up: 2, life: .9, size: .2 }); });
    s.onOpen(1.4, () => { [[523, 0], [523, .22], [523, .4], [698, .62]].forEach(([f, d]) => { s.sound(f, f, .4, 'square', .07, d); s.sound(f * .75, f * .75, .4, 'triangle', .08, d); }); });
    s.every(16, () => { const a = Math.random() * TAU, r = Math.random() * 1.8; s.puff([Math.cos(a) * r, .15, Math.sin(a) * r], ['#ff5ac8', '#ffb0e0', '#b88aff'], { n: 1, speed: .2, up: 3, g: -1.5, life: 1.8, size: .15 }); });
    s.onRide(.06, () => { s.sound(900, 900, .08, 'square', .08); s.sound(900, 900, .08, 'square', .08, .14); });
    s.onRide(.24, () => s.sound(300, 900, .3, 'sine', .14));
    s.onRide(.4, () => s.sound(1600, 90, 1.2, 'triangle', .13));
    s.onRide(.76, () => { s.sound(90, 50, .3, 'square', .18); s.shake(.5); });
    s.onRide(.8, () => { s.tune([523, 659, 784, 1047], .07, 'square', .25, .09); s.puff([0, .3, .5], ['#ff5ac8', '#ffffff', '#ffd860', '#8affc8'], { n: 130, speed: 5, up: 13, g: 8, life: 1.5, size: .24 }); s.shock([0, .5, .3], '#ff5ac8', 3, .4); s.flash([0, 0, 0], '#ff5ac8', 1.2, 14, .7); });
    const path = u => {
      const look = seg(u, .02, .22), jump = seg(u, .24, .4), dive = seg(u, .4, .76);
      return {                                                                    // stands on thin air, looks down, then dives
        dy: u > .76 ? 0 : hump(look * 2) * .05 + Math.sin(jump * PI * .5) * 2.4 - dive * dive * 2.55,
        feet: true, dz: u > .76 ? 0 : dive * .5, spin: Math.sin(look * PI * 4) * .8 * (1 - jump) + dive * TAU * 2, flip: ease(seg(u, .34, .52)) * PI,
        scale: 1 - dive * .35, hide: u > .76
      };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const slide = k > 0 ? ease(seg(k, .05, .6)) : 0, shut = ease(seg(u, .93, 1));
        const away = slide * (1 - shut);
        slab.position.set(-away * 4.9 + (k > 0 && k < .15 ? Math.sin(t * 60) * .08 : 0), .2 + Math.sin(away * PI) * .5 + away * .35, -away * .9); slab.rotation.set(0, away * .5, away * .42);
        pit.visible = rim.visible = k > 0;
        swirl.forEach((m, i) => { const v = (t * .5 + i / 3) % 1; m.visible = k > .5; m.scale.setScalar(2.1 * (1 - v) + .1); m.position.z = v * .7; m.rotation.z = -t * 3 - i * 2; m.material.opacity = .7 * hump(v); });
        hands.forEach(([g, at], i) => { const v = k > 0 ? spring(seg(k, .5 + i * .04, .85 + i * .03)) : 0; g.visible = v > .01; g.scale.setScalar(v || .01); g.rotation.set(Math.sin(t * 3 + i * 2) * .25, Math.atan2(-at[0], -at[2]), Math.sin(t * 4.3 + i) * .3 * (1 + seg(u, .2, .4))); });
        roses.forEach((r, i) => r.scale.setScalar(k > 0 ? .55 + spring(seg(k, .2 + i * .02, .6 + i * .02)) * .45 : .55));
        const burst = seg(u, .8, 1);
        hearts.forEach((h, i) => {
          const v = (t * .22 + i / 7) % 1; h.visible = k > .6;
          if (burst > 0) h.position.set(Math.sin(i * 2.4) * burst * 3, .4 + burst * (6 + i * .7) - burst * burst * 2, Math.cos(i * 2.4) * burst * 1.5);
          else h.position.set(Math.sin(i * 2.4 + t * .5) * 2.4, .6 + v * 7, -1.8 - (i % 2));
          h.scale.setScalar(burst > 0 ? 1.8 : 1.4 * hump(v) + .01); h.rotation.y = Math.sin(t * 2 + i) * .6;
        });
        light.show(seg(k, .4, 1));
      }
    };
  });

  /* ---------- Lantern Moon Shrine: the moon comes down to fetch you ---------- */
  def('shrine', 'The Moon Swing', 'Sit on the moon. It came for you', 1.7, 3.4, 3, ['#fff4d8', '#ffd860'], s => {
    const stone = '#8a8a92';
    const lit = [];
    for (let i = 0; i < 7; i++) {
      const a = PI * .9 + i / 6 * PI * 1.2, px = Math.cos(a) * 3.9, pz = Math.sin(a) * 3.6;
      s.part(b => { b.box(0, .25, 0, .8, .5, .8, stone, 'stone'); b.box(0, .9, 0, .34, .9, .34, stone, 'stone'); b.box(0, 1.42, 0, .9, .2, .9, stone, 'stone'); b.box(0, 1.86, 0, .46, .66, .46, '#2a2c3c', 'stone'); b.box(0, 2.3, 0, 1.1, .24, 1.1, '#5a5a66', 'roof'); b.box(0, 2.55, 0, .6, .26, .6, '#5a5a66', 'roof'); }, [px, 0, pz]);
      lit.push(s.part((b, l) => l.box(0, 1.86, 0, .6, .6, .6, '#ffd27a'), [px, 0, pz]));
    }
    s.disc('#14284a', 2.2, [0, .05, 0]); const stars = s.ring('#fff4d8', 2.2, .12, [0, .08, 0], .35);
    const R = 2.3, moon = s.part((b, l) => {                                      // thick at the bottom, two fine horns
      for (let i = 0; i <= 34; i++) { const v = i / 34, a = PI * .84 + v * PI * 1.32, w = .22 + Math.sin(v * PI) ** 1.4 * .95; l.box(Math.cos(a) * (R - w * .3), Math.sin(a) * (R - w * .3), 0, w, .46, .55 + w * .2, i % 5 === 2 ? '#ffe9a8' : '#ffd860', 'plain', 0, 0, a); }
      l.box(-1.65, -.72, .5, .5, .1, .05, '#8a6a20', 'plain', 0, 0, -.6); l.box(-1.3, -1.28, .5, .3, .1, .05, '#8a6a20', 'plain', 0, 0, -.9); l.box(-1.8, -.3, .48, .26, .26, .05, '#ff9a8a');
    }, [0, 16, -.55], s.group, true);
    const cords = [-1, 1].map(q => [s.stick('#e8ecff', .06, true), q]);
    const halo = s.mesh(new THREE.CircleGeometry(3.6, 36), s.mat('#fff4d8', .16), [0, 13, -7]), halo2 = s.mesh(new THREE.CircleGeometry(2.4, 36), s.mat('#fff4d8', .3), [0, 13, -6.9]);
    const sky = []; for (let i = 0; i < 12; i++) sky.push(s.part((b, l) => { l.box(0, 0, 0, .5, .6, .5, i % 3 ? '#ffb85a' : '#ff8a7a'); b.box(0, .38, 0, .56, .16, .56, '#c83a2a', 'cloth'); b.box(0, -.38, 0, .4, .14, .4, '#c83a2a', 'cloth'); }, [0, -9, 0]));
    const light = s.beam('#fff0c0', { r: 2, h: 28, op: .1 });
    for (let i = 0; i < 7; i++) s.onOpen(.1 + i * .17, () => s.sound(392 * 2 ** (i / 7), 392 * 2 ** (i / 7), .35, 'triangle', .08));
    s.onOpen(1.5, () => s.sound(1400, 500, 1.3, 'sine', .08));
    s.onOpen(2.8, () => { s.tune([659, 880, 1047, 1319], .14, 'sine', .8, .08); s.puff([0, .8, 0], ['#ffd860', '#ffffff'], { n: 40, speed: 5, up: 3, g: 2, life: 1.1 }); s.shock([0, .8, 0], '#ffe9a8', 3, .5); });
    s.every(9, () => s.puff([moon.position.x + (Math.random() - .5) * 4, moon.position.y + (Math.random() - .3) * 2, moon.position.z + .4], ['#fff4d8', '#ffd860'], { n: 1, speed: .4, up: .2, g: .8, life: 1.3, size: .16 }));
    s.onRide(.2, () => s.sound(520, 780, .5, 'sine', .12));
    for (const [at, f] of [[.34, 523], [.48, 659], [.62, 784], [.76, 1047], [.9, 1319]]) s.onRide(at, () => { s.sound(f, f, .5, 'sine', .09); s.puff([moon.position.x, moon.position.y - 2, moon.position.z], ['#fff4d8', '#ffd860', '#8ab8ff'], { n: 18, speed: 3, up: 1, g: 2, life: 1 }); });
    const fly = u => { const v = seg(u, .22, 1); return [Math.sin(v * PI * 3) * 2.6 * hump(v * .8), v * v * 4 + v * 6, -v * v * 7]; };
    const path = u => {
      const hop = seg(u, .03, .2), d = fly(u), v = seg(u, .22, 1);
      return { dx: d[0], dy: hop * .42 + Math.sin(hop * PI) * .8 + d[1], dz: d[2], spin: PI * ease(seg(u, .06, .2)), flip: Math.sin(v * PI * 3) * .18, hide: u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const drop = k > 0 ? ease(seg(k, .45, .95)) : 0, d = fly(u), sway = Math.sin(t * 1.3) * .09 * (u > 0 ? 0 : 1) - Math.cos(seg(u, .22, 1) * PI * 3) * .24 * hump(seg(u, .22, 1) * .8);
        lit.forEach((g, i) => { g.visible = k > i * .06 + .02; g.scale.setScalar(1 + Math.sin(t * 5 + i * 2) * .08); });
        moon.visible = drop > 0; moon.position.set(d[0] + Math.sin(t * 1.3) * .12, mix(19, 2.42, drop) + d[1], d[2] - .55); moon.rotation.z = sway;
        for (const [c, q] of cords) { c.visible = drop > 0; const a = q < 0 ? PI * .84 : PI * 2.16, c0 = Math.cos(a + sway) * (R - .1), s0 = Math.sin(a + sway) * (R - .1); s.span(c, [moon.position.x + c0, moon.position.y + s0, moon.position.z], [moon.position.x * .5 + q * .5, moon.position.y + 24, moon.position.z - 2]); }
        stars.material.opacity = .25 + drop * .5 + Math.sin(t * 3) * .1;
        halo.visible = halo2.visible = k > .2; halo.scale.setScalar((.5 + seg(k, .2, 1) * .5) * (1 + Math.sin(t) * .03)); halo2.scale.copy(halo.scale);
        sky.forEach((g, i) => { const v = (t * .09 + i / 12) % 1; g.visible = k > .35; g.position.set((i % 2 ? 1 : -1) * (3 + (i * 7 % 5) * .7) + Math.sin(t + i) * .4, 1 + v * 16, -1.5 - (i * 5 % 4)); g.scale.setScalar(Math.min(1, hump(v) * 2) + .01); });
        light.show(seg(k, .5, 1) * (1 - seg(u, .4, .8)));
      }
    };
  });

  /* ---------- Pinball Cathedral: you are the ball ---------- */
  def('pinball', 'Be the Pinball', 'Stand between the flippers. Tilt!', 1.7, 3, 2.2, ['#ff3ad8', '#3affea', '#ffe83a'], s => {
    const pink = '#ff3ad8', aqua = '#3affea', gold = '#ffe83a', steel = '#5a5a8a';
    const flippers = [-1, 1].map(q => [s.part((b, l) => { for (let i = 0; i < 5; i++) { b.box(-q * (.25 + i * .46), 0, 0, .5, .4, .8 - i * .1, '#e8e8f4', 'metal'); l.box(-q * (.25 + i * .46), .22, 0, .5, .06, .34 - i * .03, q > 0 ? pink : aqua); } b.box(0, 0, 0, .8, .7, .8, steel, 'metal', 0, .785); l.box(0, .4, 0, .34, .1, .34, gold, 'plain', 0, .785); }, [q * 2.6, .32, .35], s.group, true), q]);
    const bumper = (at, c) => {
      const g = s.part((b, l) => { for (const [w, y, col] of [[1.7, 0, steel], [2, .32, '#e8e8f4']]) { b.box(0, y, 0, w, .34, w * .5, col, 'metal'); b.box(0, y, 0, w * .5, .34, w, col, 'metal'); b.box(0, y, 0, w * .76, .34, w * .76, col, 'metal'); } l.box(0, .62, 0, 1.3, .3, 1.3, c, 'plain', 0, .785); l.box(0, .62, 0, 1.3, .28, 1.3, c); l.box(0, .86, 0, .6, .2, .6, '#ffffff', 'plain', 0, .785); }, at, s.group, true);
      const halo = s.mesh(new THREE.TorusGeometry(1.3, .09, 5, 24), s.mat(c, .7), at); halo.rotation.x = PI / 2;
      const post = s.stick(steel, .26);
      return { g, halo, post, at, hit: 0 };
    };
    const bumpers = [bumper([-3, 2.8, -2.6], pink), bumper([3, 4.2, -3], aqua), bumper([-1.8, 6.2, -3.8], gold)];
    const CUP = [1.6, 8, -4.6];
    const cup = s.part((b, l) => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; l.box(Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0, .6, .3, .6, i % 2 ? gold : '#ffffff', 'plain', 0, 0, a + PI / 2); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; l.box(Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0, .9, .18, .14, pink, 'plain', 0, 0, a); } b.box(0, 0, -.4, 2, 2, .2, '#08001c', 'metal', 0, 0, .785); b.box(0, 0, -.42, 2, 2, .2, '#08001c', 'metal'); }, CUP, s.group, true);
    s.part(b => { for (const q of [-1, 1]) { b.box(q * 5, 3.6, 0, .8, 7.2, .8, '#2a2a6a', 'metal'); b.box(q * 5, 7.4, 0, 1.2, .5, 1.2, steel, 'metal'); } b.box(0, .35, -.2, 9.6, .7, .7, '#2a2a6a', 'metal'); }, [0, 0, -5.2]);
    const bulbs = [...Array.from({ length: 25 }, (_, i) => { const a = i / 24 * PI; return [Math.cos(a) * 5, 7.8 + Math.sin(a) * 3, -5.2, .46]; }),
      ...Array.from({ length: 18 }, (_, i) => [i < 9 ? -5 : 5, .8 + (i % 9) * .75, -4.7, .3])];
    s.part(b => bulbs.forEach(([x, y, z, w]) => b.box(x, y, z - .08, w * .9, w * .9, .16, '#4a3a6a', 'metal', 0, 0, .785)));
    const lamps = [0, 1, 2].map(n => s.part((b, l) => bulbs.forEach(([x, y, z, w], i) => { if (i % 3 === n) l.box(x, y, z + .05, w, w, .24, [pink, gold, aqua][n], 'plain', 0, 0, .785); })));
    const arrows = [0, 1, 2].map(i => s.part((b, l) => { for (const q of [-1, 1]) l.box(q * .32, 0, 0, .9, .06, .24, gold, 'plain', 0, q * .65); }, [0, .1, 3.5 - i * .9]));
    s.ring(aqua, 1.2, .12, [0, .07, 0], .6);
    const light = s.beam(pink, { r: 1.5, h: 20, at: [CUP[0], CUP[1], CUP[2] - .5], op: .2, top: .5 });
    for (let i = 0; i < 3; i++) s.onOpen(.4 + i * .4, () => { s.sound(440 + i * 220, 880 + i * 220, .15, 'square', .09); s.puff(bumpers[i].at, [pink, aqua, gold], { n: 24, speed: 5, up: 3 }); });
    s.onOpen(1.7, () => s.tune([523, 659, 784, 1047, 784, 1047], .07, 'square', .12, .07));
    s.every(5, () => s.puff([CUP[0] + (Math.random() - .5) * 3, CUP[1] + (Math.random() - .5) * 3, CUP[2] + .3], [gold, pink, aqua], { n: 2, speed: 1.5, up: 1, g: 1, life: .8 }));
    s.onRide(.14, () => { s.sound(200, 900, .15, 'square', .13); s.shake(.5); s.puff([0, .5, .3], ['#ffffff', aqua], { n: 26, speed: 6, up: 4 }); });
    [.31, .47, .63].forEach((at, i) => s.onRide(at, () => { const b = bumpers[i]; b.hit = 1; s.sound(880 + i * 220, 1760 + i * 220, .16, 'square', .11); s.sound(120, 60, .12, 'sawtooth', .12); s.shake(.4); s.shock(b.at, '#ffffff', 2.2, .25); s.puff([b.at[0], b.at[1] + 1, b.at[2]], [gold, '#ffffff', pink], { n: 34, speed: 7, up: 5, life: .7 }); }));
    s.onRide(.81, () => { s.tune([1047, 1319, 1568, 2093, 1568, 2093], .07, 'square', .18, .1); s.shake(.8); s.shock(CUP, gold, 4, .5); s.puff(CUP, [gold, pink, aqua, '#ffffff'], { n: 110, speed: 9, up: 5, g: 6, life: 1.3, size: .2 }); s.flash([CUP[0], 0, CUP[2]], gold, .8, 16, .6); });
    const KEY = [[.14, [0, .3, 0]], [.31, [-3, 3.9, -2.4]], [.47, [3, 5.3, -2.8]], [.63, [-1.8, 7.3, -3.6]], [.81, [CUP[0], CUP[1] - .5, CUP[2] + .2]]];
    const path = u => {
      if (u < .14) { const c = seg(u, 0, .14); return { dy: .3 * c, scale: 1 - .2 * hump(c * .8) }; }
      let i = 0; while (i < 3 && u > KEY[i + 1][0]) i++;
      const v = seg(u, KEY[i][0], KEY[i + 1][0]), a = KEY[i][1], b = KEY[i + 1][1], p = lerp3(a, b, v);
      return { dx: p[0], dy: p[1] + Math.sin(v * PI) * 1.1, dz: p[2], flip: -(u - .14) * TAU * 4, spin: (u - .14) * TAU * 2, scale: .85 - seg(u, .72, .81) * .5, hide: u >= .81 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const up = k > 0 ? ease(seg(k, 0, .7)) : 0, kick = u < .14 ? -seg(u, .06, .14) * .15 : seg(u, .14, .17) * (1 - seg(u, .4, .6));
        for (const [f, q] of flippers) f.rotation.z = q * (k > .3 ? mix(.05, -.72, kick) : .05);
        bumpers.forEach((b, i) => {
          const rise = k > 0 ? spring(seg(k, .1 + i * .18, .5 + i * .18)) : 0; b.hit = Math.max(0, b.hit - dt * 4);
          const py = mix(.15, b.at[1], rise); b.g.position.y = py + Math.sin(t * 2 + i * 2) * .1 * rise; b.g.scale.setScalar(mix(.7, 1, sat(rise)) + b.hit * .35);
          b.halo.position.y = py + .1; b.halo.visible = k > .4; b.halo.scale.setScalar(1 + ((t * 1.5 + i / 3) % 1) * .35); b.halo.material.opacity = .8 * (1 - (t * 1.5 + i / 3) % 1) + b.hit;
          s.span(b.post, [b.at[0], 0, b.at[2]], [b.at[0], Math.max(.1, py - .2), b.at[2]]);
        });
        cup.visible = k > .55; cup.scale.setScalar((spring(seg(k, .55, 1)) || .01) * (1 + hump(seg(u, .81, 1)) * .35)); cup.rotation.z = t * (u > .8 ? 9 : .7);
        const fast = u > .8 ? 18 : 8;
        lamps.forEach((g, i) => g.visible = up > .15 + i * .2 && (i + Math.floor(t * fast)) % 3 !== 0);
        arrows.forEach((a, i) => a.visible = k > .8 && u === 0 && Math.floor(t * 5) % 3 === i);
        light.show(seg(k, .6, 1) * (1 + hump(seg(u, .8, 1)) * 2));
      }
    };
  });

  /* ---------- Great Thaw: slurped up and sneezed out by a mammoth ---------- */
  def('mammoth', 'The Mammoth Sneeze', 'Tickle the mammoth’s trunk', 1.8, 3.2, 2.4, ['#ffffff', '#bfe8ff'], s => {
    const fur = '#8a5434', dark = '#6a3a24', ivory = '#fff0d0', HZ = -4.4;
    s.part(b => { b.box(0, 2.4, -.5, 5, 3.6, 1.8, dark, 'fur'); for (const q of [-1, 1]) { b.box(q * 2, .7, .5, 1.3, 1.5, 1.5, fur, 'fur'); for (let i = -1; i <= 1; i++) b.box(q * 2 + i * .42, .14, 1.3, .3, .28, .16, ivory, 'bone'); } }, [0, 0, HZ - .3]);
    const head = s.part((b, l) => {
      b.box(0, .4, 0, 3.8, 2.9, 2.2, fur, 'fur'); b.box(0, 2.1, -.2, 2.9, .9, 1.8, fur, 'fur'); b.box(0, 2.8, -.3, 1.8, .7, 1.3, dark, 'fur'); b.box(0, 1.75, 1.05, 3.2, .5, .5, dark, 'fur');
      for (let i = -3; i <= 3; i++) b.box(i * .26, 2.75 - Math.abs(i) * .12, .7, .2, .9, .4, '#a86a44', 'fur', .4, 0, -i * .16);
      for (const q of [-1, 1]) { for (let i = 0; i < 6; i++) b.box(q * (1.3 + Math.sin(i * .55) * 1.25), -.7 - Math.sin(i * .62) * 1.15 + i * i * .045, 1 + i * .42, .52 - i * .05, .52 - i * .05, .62, ivory, 'bone', -.15, q * (.45 - i * .2)); }
    }, [0, 2.6, HZ], s.group, true);
    const ears = [-1, 1].map(q => s.part(b => { b.box(q * .7, 0, 0, 1.5, 2.3, .34, dark, 'fur'); b.box(q * .75, -.1, .2, 1, 1.7, .1, '#c87a6a', 'fur'); }, [q * 1.85, .7, -.2], head, true));
    const shut = s.part(b => { for (const q of [-1, 1]) b.box(q * .95, 1, 1.14, .7, .14, .08, '#2a1408', 'fur', 0, 0, q * .2); }, [0, 0, 0], head, true);
    const eyes = s.part((b, l) => { for (const q of [-1, 1]) { l.box(q * .95, 1.05, 1.12, .6, .48, .08, '#ffffff'); l.box(q * .86, 1, 1.18, .28, .34, .04, '#14100c'); l.box(q * .92, 1.1, 1.21, .1, .1, .02, '#ffffff'); b.box(q * .95, 1.45, 1.16, .8, .2, .12, '#4a2414', 'fur', 0, 0, -q * .12); } }, [0, 0, 0], head, true);
    const trunk = []; for (let i = 0; i < 12; i++) { const w = 1.15 - i * .05; trunk.push(s.part(b => { b.box(0, 0, 0, w, w, .58, i % 2 ? fur : '#9a6040', 'fur'); if (i === 11) { b.box(0, 0, .3, w * 1.25, w * 1.25, .2, '#c87a6a', 'fur'); for (const q of [-1, 1]) b.box(q * .15, 0, .41, .16, .22, .03, '#2a1008'); } }, [0, 0, 0], s.group, true)); }
    const ice = s.part(null, [0, 0, HZ + .2]);
    const frost = s.mat('#bfe8ff', .45, false);
    for (const [x, y, z, w, h, d, r] of [[0, 2.7, .4, 5.4, 5.4, 3.4, 0], [-2.6, 1.6, 1.2, 1.6, 3.2, 1.6, .5], [2.7, 1.3, 1.1, 1.7, 2.6, 1.6, -.4], [.6, 5.6, .2, 2.2, 1.6, 2, .6]]) { const m = s.mesh(new THREE.BoxGeometry(w, h, d), frost, [x, y, z], ice); m.rotation.y = r; }
    s.part((b, l) => { for (let i = 0; i < 12; i++) l.box(-2.4 + (i * 1.7 % 4.8), 1 + (i * 2.3 % 4), 2.14, .1, .5 + (i % 3) * .3, .05, '#ffffff', 'plain', 0, 0, .7); }, [0, 0, 0], ice);
    for (const q of [-1, 1]) s.part((b, l) => { for (let i = 0; i < 3; i++) { const h = 6.5 - i * 1.8; b.box(i * q * .8, h / 2, i * .8, .9 - i * .14, h, .9 - i * .14, i % 2 ? '#d8f0ff' : '#8ac8f0', 'snow', 0, .5 + i); l.box(i * q * .8, h + .25, i * .8, .3, .5, .3, '#ffffff', 'plain', .7, .7); } }, [q * 4.6, 0, -4]);
    const pad = s.ring('#5ad8ff', 1.5, .2, [0, .07, -.2], .8, s.group, false), light = s.beam('#8ad8ff', { r: 1.6, h: 24, at: [0, 4, HZ - 1], op: .16, top: .5 });
    for (let i = 0; i < 3; i++) s.onOpen(.15 + i * .2, () => { s.sound(1500 + i * 200, 600, .08, 'square', .09); s.puff([(i - 1) * 1.8, 3 + i, HZ + 2.2], '#ffffff', { n: 10, speed: 3, up: 2 }); s.shake(.15); });
    s.onOpen(.85, () => { s.sound(900, 80, .6, 'sawtooth', .16); s.shake(.7); s.puff([0, 3, HZ + 2], ['#bfe8ff', '#ffffff', '#8ac8f0'], { n: 130, speed: 9, up: 6, g: 11, life: 1.2, size: .34 }); });
    s.onOpen(1.5, () => { s.sound(180, 420, .5, 'sawtooth', .13); s.sound(420, 250, .5, 'sawtooth', .11, .45); });
    s.every(2.4, () => s.puff([0, 1, -.4], ['#ffffff', '#d8f0ff'], { n: 5, speed: 1.2, up: .8, g: -1, life: 1, size: .26 }));
    s.every(12, () => s.puff([(Math.random() - .5) * 10, 6, (Math.random() - .5) * 7 - 2], '#ffffff', { n: 1, speed: .5, up: 0, g: .8, life: 3, size: .14 }));
    s.onRide(.2, () => s.sound(100, 900, .7, 'sawtooth', .1));
    s.onRide(.45, () => s.sound(220, 330, .2, 'sawtooth', .12));
    s.onRide(.55, () => s.sound(260, 440, .25, 'sawtooth', .14));
    s.onRide(.68, () => { s.sound(600, 50, .7, 'sawtooth', .24); s.sound(900, 120, .4, 'square', .12); s.shake(1.2); s.puff([0, 6.6, -2], ['#ffffff', '#d8f0ff', '#8ad8ff'], { n: 120, speed: 10, up: 7, g: 5, life: 1.2, size: .3 }); s.shock([0, 6.5, -2.6], '#8ad8ff', 2.2, .22); });
    const nose = [0, 2.75, HZ + 1];
    const curve = (k, u, t) => {                                                  // the trunk's three control points
      const open = k > 0 ? spring(seg(k, .55, 1)) : 0, sneeze = ease(seg(u, .5, .66)), relax = ease(seg(u, .82, 1)), s2 = sneeze * (1 - relax), wrap = hump(seg(u, .04, .26));
      let mid = lerp3([0, 1, HZ + 2.4], [Math.sin(t * 1.4) * .5 * (u > 0 ? 0 : 1), 2.9, -1.4], open), end = lerp3([.5, 1.9, HZ + 1.5], [Math.sin(t * 2.2) * .35 * (u > 0 ? 0 : 1), .6 + wrap * .9, -.3 + wrap * .5], open);
      return [nose, lerp3(mid, [0, 3.4, -.4], s2), lerp3(end, [0, 6.6, -1.8], s2)];
    };
    const onCurve = (c, v) => [0, 1, 2].map(i => mix(mix(c[0][i], c[1][i], v), mix(c[1][i], c[2][i], v), v));
    const path = u => {
      const suck = ease(seg(u, .22, .46)), f = seg(u, .68, 1);
      if (u < .68) { const p = onCurve(curve(1, u, 0), 1 - suck); const g = ease(seg(u, .14, .24)); return { dx: p[0] * g, dy: Math.max(0, p[1] - .6) * g, dz: p[2] * g, scale: 1 - g * .55, spin: seg(u, .08, .25) * TAU, hide: u > .27 }; }
      return { dy: 6.4 + f * 6 - f * f * 3, dz: -1.8 - f * 14, dx: Math.sin(f * 7) * .8 * f, flip: -f * TAU * 3, spin: f * TAU * 2, scale: .9 - f * .3, hide: u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const wake = k > .42, c = curve(k, u, t), inhale = seg(u, .4, .66) * (u < .68 ? 1 : 0), boom = hump(seg(u, .68, .82));
        head.rotation.x = -inhale * .3 + boom * .3 + Math.sin(t * 1.2) * .02; head.position.z = HZ - inhale * .3 + boom * .5;
        head.scale.setScalar(1 + inhale * .08 + Math.sin(t * 1.2) * .008);
        ice.visible = k < .36; ice.position.x = k > 0 ? Math.sin(t * 60) * .08 * seg(k, 0, .3) : 0;
        shut.visible = !wake || (u > .4 && u < .7) || Math.sin(t * .7) > .985; eyes.visible = !shut.visible;
        ears.forEach((e, i) => e.rotation.y = (i ? -1 : 1) * (wake ? Math.sin(t * 2.2) * .25 + boom : .1));
        const bulge = 1 - ease(seg(u, .22, .46));
        trunk.forEach((g, i) => {
          const v = (i + .5) / 12, p = onCurve(c, v), q = onCurve(c, v + .05);
          s.span(g, p, q); const fat = u > .22 && u < .46 ? 1 + Math.max(0, 1 - Math.abs(v - bulge) * 6) * .75 : 1; g.scale.set(fat * (1 + (i === 11 ? inhale * .3 : 0)), fat, 1.15);
        });
        pad.material.opacity = k > .8 ? .55 + Math.sin(t * 4) * .3 : 0;
        light.show(seg(k, .45, 1));
      }
    };
  });

  /* ---------- Stairs to Nowhere: they build themselves, and the door opens ---------- */
  def('stairs', 'The Last Door', 'Climb the stairs to nowhere', 1.7, 3.4, 2.6, ['#ffffff', '#ffb0e0'], s => {
    const pale = '#e8d8ff', deep = '#8a70c0', wood = '#ffd27a', N = 9;
    const RISE = .34, spot = i => [Math.sin(i / N * PI) * 1.9, .25 + i * RISE, -.9 - i * .5], TOP = [0, .25 + N * RISE, -.9 - N * .5 - .3];
    const steps = [];
    for (let i = 0; i < N; i++) steps.push(s.part((b, l) => { b.box(0, -.12, 0, 2.3, .24, .8, i % 2 ? pale : '#d8c0f8', 'brick'); b.box(0, -.4, 0, 1.6, .34, .56, deep, 'brick'); l.box(0, .01, .41, 2.3, .09, .05, '#ff8ac8'); }, spot(i), s.group, true));
    s.part(b => { b.box(0, -.15, 0, 3.4, .3, 1.8, pale, 'brick'); b.box(0, -.55, 0, 2.4, .5, 1.2, deep, 'brick'); b.box(0, -1.05, 0, 1.2, .5, .7, deep, 'brick'); for (const q of [-1, 1]) b.box(q * 1.15, 1.45, -.3, .42, 2.9, .5, wood, 'wood'); b.box(0, 3.05, -.3, 3, .46, .6, wood, 'wood'); b.box(0, 3.45, -.3, .9, .36, .4, wood, 'wood', 0, 0, .785); }, TOP);
    const inside = s.part((b, l) => l.box(0, 0, 0, 1.9, 2.75, .08, '#fff4e8'), [TOP[0], TOP[1] + 1.42, TOP[2] - .42]);
    const door = s.part(null, [TOP[0] - .95, TOP[1] + .05, TOP[2] - .2], s.group, true);
    s.part((b, l) => { b.box(.95, 1.38, 0, 1.88, 2.7, .2, '#7a4a8a', 'wood'); for (const y of [.7, 2.02]) b.box(.95, y, .12, 1.3, .9, .08, '#5a3070', 'wood'); l.box(1.65, 1.3, .18, .2, .2, .14, '#ffd23d', 'plain', 0, 0, .785); l.box(.95, 2.02, .18, .3, .5, .02, '#ffb0e0', 'rune'); }, [0, 0, 0], door, true);
    const seams = s.part((b, l) => { for (const q of [-1, 1]) l.box(q * .99, 0, 0, .09, 2.8, .1, '#fff4c8'); l.box(0, 1.39, 0, 2.05, .09, .1, '#fff4c8'); }, [TOP[0], TOP[1] + 1.42, TOP[2] - .06]);
    for (const q of [-1, 1]) s.part((b, l) => { b.box(0, 1.6, 0, .6, 3.2, .6, pale, 'brick'); b.box(0, 3.4, 0, 1, .4, 1, deep, 'brick'); l.box(0, 4.2, 0, .6, .6, .6, '#ffb0e0', 'plain', .785, .785); }, [q * 4.4, 0, -3.6]);
    const bits = []; for (let i = 0; i < 9; i++) bits.push(s.part((b, l) => { b.box(0, 0, 0, .6, .6, .6, i % 2 ? '#b8a0e0' : '#d8c8f0', 'brick'); l.box(0, 0, .32, .2, .2, .03, '#ffb0e0'); }, [0, -9, 0]));
    s.ring('#ffb0e0', 1.5, .1, [0, .07, 0], .7);
    const light = s.beam('#ffd0f0', { r: 1.3, h: 22, at: [TOP[0], TOP[1] + 3, TOP[2] - .6], op: .2, top: .5 });
    for (let i = 0; i < N; i++) s.onOpen(.25 + i * .19, () => { const f = 330 * 2 ** (i / 9); s.sound(f, f * 1.02, .3, 'triangle', .09); s.puff(spot(i), ['#ffffff', '#ffb0e0'], { n: 10, speed: 3, up: 1, g: 2, life: .6 }); });
    s.onOpen(2.3, () => s.tune([659, 784, 1175], .14, 'sine', .7));
    s.every(10, () => { const i = Math.random() * N | 0, p = spot(i); s.puff([p[0] + (Math.random() - .5) * 2.2, p[1], p[2]], ['#ffffff', '#ffb0e0'], { n: 1, speed: .2, up: 2, g: -1, life: 1.3 }); });
    const CLIMB = .64;
    for (let i = 0; i < N; i++) s.onRide((i + .8) / (N + 1) * CLIMB, () => { const f = 440 * 2 ** (i / 7); s.sound(f, f, .12, 'square', .08); s.puff(spot(i), '#ff8ac8', { n: 8, speed: 2.5, up: 1, life: .4 }); });
    s.onRide(.64, () => { s.sound(140, 330, .5, 'sawtooth', .09); s.puff([TOP[0], TOP[1] + 1.5, TOP[2]], ['#ffffff', '#fff4c8'], { n: 30, speed: 4, up: 2, g: 1, life: .8 }); });
    s.onRide(.9, () => { s.sound(200, 60, .25, 'square', .17); s.shake(.6); s.puff([TOP[0], TOP[1] + 1.6, TOP[2]], ['#ffffff', '#ffb0e0', '#c8a0ff'], { n: 60, speed: 7, up: 3, g: 3, life: 1 }); s.shock([TOP[0], TOP[1] + 1.6, TOP[2]], '#ffd0f0', 3, .4); });
    const path = u => {
      if (u < CLIMB) {
        const n = u / CLIMB * (N + 1), i = Math.floor(n), v = n - i;
        const a = i === 0 ? [0, 0, 0] : spot(i - 1), b = i < N ? spot(i) : [TOP[0], TOP[1], TOP[2] + .5], p = lerp3(a, b, v);
        return { dx: p[0], dy: p[1] + Math.sin(v * PI) * .5, dz: p[2] };
      }
      const wait = seg(u, .68, .72), walk = seg(u, .72, .9);
      return { dx: TOP[0], dy: TOP[1], dz: TOP[2] + .5 - walk * 1, spin: PI * (ease(seg(u, .66, .69)) - ease(seg(u, .73, .76))), flip: hump(wait) * .25, scale: 1 - walk * .3, hide: u > .87 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        steps.forEach((g, i) => {
          const v = k > 0 ? seg(k * 2.6, .25 + i * .19, .75 + i * .19) : 0, p = spot(i), fall = seg(u, .9 + i * .008, 1);
          g.visible = v > 0; const m = 1 - spring(v);
          g.position.set(p[0] + m * (i % 2 ? 7 : -7), p[1] + m * 3 - fall * fall * 5 + Math.sin(t * 1.8 + i) * .05 * (u > 0 ? 0 : 1), p[2]); g.rotation.set(0, m * 2.5, m * (i % 2 ? 1 : -1) + fall * (i % 2 ? 1 : -1));
        });
        const swing = ease(seg(u, .63, .72)) * (1 - ease(seg(u, .86, .91)));
        door.rotation.y = swing * 2; inside.visible = u > .6 && u < .92; inside.scale.setScalar(1);
        seams.visible = k > .8 && swing < .1; seams.scale.x = 1 + Math.sin(t * 4) * .015;
        bits.forEach((g, i) => { const a = t * .3 + i * TAU / 9, on = k > 0; g.position.set(Math.cos(a) * (on ? 4.4 : 2.6), on ? 3.6 + Math.sin(t * .9 + i * 2) * 2.4 : .35, -3.4 + Math.sin(a) * 2); g.rotation.set(on ? t * .5 + i : 0, t * (on ? .6 : 0) + i, 0); g.visible = on || i < 5; });
        light.show(seg(k, .7, 1) * (1 + swing));
      }
    };
  });

  /* ---------- Seed of the World: a beanstalk and a friendly leaf ---------- */
  def('seed', 'The Beanstalk', 'Ride the great leaf up the stalk', 1.7, 3.4, 2.8, ['#d8ff8a', '#6ac850'], s => {
    const stem = '#4a9a34', deep = '#2a6a2a', leafy = '#6ac850', SZ = -2.8, TOPY = 13;
    s.part(b => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(Math.cos(a) * 1.3, .2, Math.sin(a) * 1.1, .8, .45, .7, i % 2 ? '#5c3f2a' : '#6a4a30', 'sand', 0, -a); } b.box(0, .12, 0, 2.2, .3, 1.8, '#4a3020', 'sand'); }, [0, 0, SZ]);
    const bean = s.part((b, l) => { l.box(0, 0, 0, .9, 1.2, .8, '#d8ff8a', 'plain', 0, .5, .3); l.box(0, 0, 0, .7, 1.4, .6, '#f4ffc8', 'plain', 0, .5, .3); b.box(.4, .75, 0, .14, .7, .14, stem, 'leaf', 0, 0, -.5); b.box(.8, 1.05, 0, .6, .12, .4, leafy, 'leaf', 0, 0, .3); }, [0, .75, SZ]);
    const leafShape = (b, c, scale = 1) => { [[.5, .7], [1.4, 1.1], [2, 1.2], [1.9, 1.1], [1.3, 1], [.6, .7]].forEach(([w, d], i) => b.box(0, 0, (i * .55 - .4) * scale, w * scale, .18, .57 * scale, i % 2 ? c : '#5ab844', 'leaf')); b.box(0, .11, 1.1 * scale, .14, .08, 3 * scale, '#d8ff8a', 'leaf'); };
    const trunk = []; for (let part = 0; part < 9; part++) {
      const base = part * 3 * .52;
      trunk.push([s.part((b, l) => { for (let i = part * 3; i < Math.min(26, part * 3 + 3); i++) for (const q of [0, 1]) {
        const a = i * .52 + q * PI, y = i * .52 - base + .3, w = 1.05 - i * .016, x = Math.cos(a) * .48, z = Math.sin(a) * .48;
        b.box(x, y, z, w, .75, w, q ? stem : deep, 'bark', 0, -a); b.box(x + Math.cos(a + .26) * .1, y + .28, z + Math.sin(a + .26) * .1, w * .8, .6, w * .8, q ? stem : deep, 'leaf', .2, -a);
        if (q && i % 4 === 1) l.box(x + Math.cos(a) * .62, y, z + Math.sin(a) * .62, .24, .24, .24, '#ffe86a', 'plain', .6, .6);
      } }, [0, base, SZ]), base]);
    }
    const leaves = []; for (let i = 0; i < 9; i++) { const a = i * 2.4 + 1.9, h = 2.4 + i * 1.2; const g = s.part(b => leafShape(b, leafy, .75), [Math.cos(a) * 1, h, SZ + Math.sin(a) * 1]); g.rotation.set(-.15, PI / 2 - a, 0); leaves.push([g, h]); }
    const ride = s.part((b, l) => { leafShape(b, leafy, 1.25); b.box(0, -.12, -1.1, .45, .24, 1.4, stem, 'leaf'); for (const q of [-1, 1]) l.box(q * .7, .12, 1.5, .18, .06, .18, '#ffe86a'); }, [0, .1, -.6], s.group, true);
    const clouds = s.part((b, l) => { for (const [x, y, z, w] of [[0, .2, 0, 4.2], [-2.6, -.2, .4, 2.8], [2.6, -.1, -.3, 3], [-1.2, .8, -.4, 2.6], [1.3, .9, .2, 2.4], [0, -.2, 1.4, 2.6]]) { l.box(x, y, z, w, w * .34, w * .6, '#f4fff4'); l.box(x, y + w * .2, z, w * .66, w * .26, w * .45, '#ffffff'); l.box(x, y - w * .19, z, w * .8, w * .1, w * .5, '#c8e8d8'); } }, [0, TOPY, SZ - .4]);
    for (const q of [-1, 1]) s.part((b, l) => { for (let i = 0; i < 7; i++) { const v = i / 6; b.box(q * Math.sin(v * 2.4) * .9, .3 + i * .55, 0, .35 - v * .12, .7, .35 - v * .12, stem, 'leaf', 0, 0, -q * Math.cos(v * 2.4) * .5); } l.box(q * .6, 4.2, 0, .8, .8, .8, '#ff8ac8', 'plain', .7, .7); for (let i = 0; i < 4; i++) b.box(q * .6 + Math.cos(i * 1.57) * .55, 4.2 + Math.sin(i * 1.57) * .55, -.1, .55, .55, .2, '#ffe86a', 'leaf', 0, 0, i * 1.57 + .785); }, [q * 4.6, 0, -3]);
    const light = s.beam('#a8ff6a', { r: 1.9, h: 24, at: [0, 0, SZ], op: .13, top: .7 });
    s.onOpen(0, () => { s.sound(60, 300, 2.2, 'sawtooth', .1); s.shake(.6); s.puff([0, .4, SZ], ['#8a5a3a', '#d8ff8a', '#5aa83a'], { n: 60, speed: 6, up: 7, life: 1.1, size: .24 }); });
    for (let i = 0; i < 6; i++) s.onOpen(.45 + i * .28, () => { const f = 294 * 2 ** (i / 6); s.sound(f, f * 1.5, .22, 'triangle', .09); s.puff([0, 2 + i * 2, SZ], ['#d8ff8a', '#ffffff'], { n: 18, speed: 4, up: 1, g: 2, life: .8 }); });
    s.every(14, () => s.puff([(Math.random() - .5) * 6, Math.random() * 10, SZ + (Math.random() - .5) * 4], ['#d8ff8a', '#ffffff', '#ffe86a'], { n: 1, speed: .4, up: 2, g: -.5, life: 1.8 }));
    s.onRide(.14, () => s.sound(200, 900, 2.6, 'sine', .09));
    for (const at of [.25, .4, .55, .7, .84]) s.onRide(at, () => { s.sound(500, 750, .12, 'triangle', .08); s.puff([ride.position.x, ride.position.y, ride.position.z], [leafy, '#d8ff8a'], { n: 14, speed: 3, up: 1, life: .8, size: .18 }); });
    s.onRide(.92, () => { s.tune([784, 988, 1175, 1568], .07); s.puff([0, TOPY, SZ + 1.6], ['#ffffff', '#d8ff8a'], { n: 70, speed: 7, up: 2, g: 1, life: 1.2, size: .34 }); });
    const orbit = u => { const v = seg(u, .14, 1), e = v * v * (1.6 - .6 * v), a = e * TAU * 1.25, r = 2.8 - seg(v, .7, 1) * 1.6; return [Math.sin(a) * r, e * (TOPY - .1), SZ + Math.cos(a) * r, a]; };
    const path = u => {
      const [x, y, z, a] = orbit(u);
      return { dx: x, dy: .28 * seg(u, 0, .1) + y, dz: z * seg(u, .1, .2), spin: a, hide: u > .93 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const grow = k > 0 ? ease(seg(k, .08, .9)) * (TOPY + 1) : 0;
        bean.visible = k < .1; bean.scale.setScalar(k > 0 ? 1 + k * 6 : 1 + Math.sin(t * 2.4) * .08);
        for (const [g, h] of trunk) { const v = sat((grow - h) / 1.6); g.visible = v > 0; g.scale.set(.3 + .7 * v, v || .01, .3 + .7 * v); }
        leaves.forEach(([g, h], i) => { const v = sat((grow - h - .5) / 2.2); g.visible = v > 0; g.scale.setScalar(spring(v) || .01); g.rotation.x = -.15 + Math.sin(t * 1.6 + i) * .1; });
        const [x, y, z, a] = orbit(u), out = k > 0 ? spring(seg(k, .6, 1)) : 0, lead = seg(u, .1, .2);
        ride.visible = out > .01; ride.scale.setScalar(out || .01); ride.position.set(x, y + .12 + Math.sin(t * 2.2) * .03, mix(0, z, lead)); ride.rotation.set(Math.sin(t * 3) * .04, a, Math.sin(t * 2) * .05);
        clouds.visible = k > .55; clouds.scale.setScalar(spring(seg(k, .55, .95)) || .01); clouds.position.x = Math.sin(t * .4) * .4;
        light.show(seg(k, .2, 1));
      }
    };
  });

  /* ---------- Volcano Throne: the lava coaster, loop and all ---------- */
  def('volcano', 'The Lava Loop', 'Hop in the cart. No seatbelts', 1.7, 3.5, 2.4, ['#ff6a1f', '#ffb02e', '#ffe08a'], s => {
    const rock = '#3a2428', black = '#1c1014', lava = '#ff6a1f', hot = '#ffb02e', iron = '#8a7a80', R = 2.4, Z = -2.6;
    const curve = v => {                                                          // the run-up: back away from the middle
      const q = 1 - v;
      return [3 * q * q * v * -2 + 3 * q * v * v * -2.4 + v ** 3 * -4.6, .5 * v * v, 3 * q * v * v * Z + v ** 3 * Z];
    };
    const loop = v => { const a = v * TAU; return [Math.sin(a) * R, .2 + (1 - Math.cos(a)) * R, Z - v * .5]; };
    const ramp = v => [v * 4.4, .2 + v * v * 1.9, Z - .5];
    const pool = s.part(null, [0, 0, Z]);
    s.disc('#14080a', 1, [0, .03, 0], 1, pool).scale.set(5.6, 1.7, 1);
    const glowing = s.disc(lava, 1, [0, .05, 0], 0, pool); glowing.scale.set(5.4, 1.55, 1);
    const core = s.disc(hot, 1, [0, .07, 0], 0, pool); core.scale.set(4, .9, 1);
    const ties = [];                                                              // [position, yaw, climb]
    const lay = (fn, n) => { for (let i = 0; i <= n; i++) { const p = fn(i / n), q = fn(Math.min(1, i / n + .01)), o = fn(Math.max(0, i / n - .01)), dx = q[0] - o[0], dy = q[1] - o[1], dz = q[2] - o[2], back = fn === curve; ties.push([p, back ? Math.atan2(dz, -dx) : 0, back ? Math.atan2(-dy, Math.hypot(dx, dz)) : Math.atan2(dy, dx)]); } };
    lay(curve, 9); lay(loop, 30); lay(ramp, 8);
    const track = [0, 1, 2, 3, 4, 5, 6].map(g => s.part((b, l) => {
      ties.slice(g * 7, g * 7 + 7).forEach(([p, yaw, climb], i) => {
        const put = (to, x, y, z, w, h, d, c, kind) => { const rx = x * Math.cos(climb) - y * Math.sin(climb); to.box(p[0] + rx * Math.cos(yaw) + z * Math.sin(yaw), p[1] + .14 + x * Math.sin(climb) + y * Math.cos(climb), p[2] - rx * Math.sin(yaw) + z * Math.cos(yaw), w, h, d, c, kind, 0, yaw, climb); };
        for (const q of [-.42, .42]) put(b, 0, 0, q, .62, .12, .12, iron, 'metal');
        if ((g * 7 + i) % 3) put(b, 0, -.08, 0, .2, .1, 1.15, black, 'stone'); else put(l, 0, -.08, 0, .2, .1, 1.15, hot, 'plain');
      });
    }));
    const posts = s.part(b => { for (const [x, y, z] of [[-4.6, .5, Z], [-R, R + .2, Z - .4], [R, R + .2, Z - .15], [4.4, 2.1, Z - .5]]) { b.box(x, y / 2, z - .75, .24, y, .24, rock, 'stone'); b.box(x, y, z - .4, .2, .2, .9, rock, 'stone'); } });
    const cart = s.part((b, l) => {                                               // nose toward +x
      b.box(0, .34, 0, 1.6, .16, 1.1, black, 'metal'); for (const q of [-1, 1]) { b.box(0, .7, q * .55, 1.6, .6, .12, '#a83a24', 'metal'); b.box(0, 1.02, q * .55, 1.7, .12, .18, '#c89a5a', 'metal'); for (const x of [-.55, .55]) { b.box(x, .26, q * .6, .42, .42, .14, '#c89a5a', 'metal'); b.box(x, .26, q * .6, .42, .42, .13, '#c89a5a', 'metal', 0, 0, .785); } }
      b.box(.82, .7, 0, .14, .66, 1.2, '#a83a24', 'metal'); b.box(-.82, .7, 0, .14, .66, 1.2, '#a83a24', 'metal'); l.box(.92, .72, 0, .06, .3, .3, '#ffe08a', 'plain', .785);
    }, [0, 0, 0], s.group, true);
    cart.rotation.order = 'YZX';
    const chains = [-1, 1].map(q => [s.stick('#8a8a96', .18), q]);
    for (const q of [-1, 1]) s.part(b => b.box(0, .4, 0, .5, .8, .5, rock, 'stone'), [q * 2.3, 0, .2]);
    const horns = [];
    for (const q of [-1, 1]) {
      s.part(b => { for (let i = 0; i < 7; i++) b.box(q * Math.max(0, i - 3) * -.28, .5 + i * .95, 0, 1.7 - i * .2, 1, 1.5 - i * .17, i % 2 ? '#5a3a40' : rock, 'crack', 0, i * .2); }, [q * 5.2, 0, -4.6]);
      horns.push(s.part((b, l) => { for (let i = 0; i < 5; i++) l.box(Math.sin(i * 1.3) * .1, -i * 1.05, .1, .34 - i * .02, 1.1, .1, i % 2 ? lava : hot); }, [q * 5.2, 5.4, -3.75]));
    }
    const globs = []; for (let i = 0; i < 10; i++) globs.push(s.part((b, l) => l.box(0, 0, 0, .4, .4, .4, i % 2 ? lava : hot, 'plain', .6, .6), [0, -9, 0], s.group, true));
    const light = s.marker('#2ae8ff', { at: [0, 3.2, .4] });
    s.onOpen(0, () => { s.sound(60, 35, 2, 'sawtooth', .16); s.shake(.7); });
    s.onOpen(.4, () => { s.sound(100, 420, .9, 'sawtooth', .1); s.puff([0, .5, Z], [lava, hot, '#ffe08a'], { n: 70, speed: 7, up: 7, life: 1.2 }); });
    s.onOpen(1.5, () => { s.sound(1200, 300, .15, 'square', .12); s.puff([0, .6, 0], ['#8a8a96', hot], { n: 24, speed: 5, up: 3 }); });
    s.every(16, () => s.puff([(Math.random() - .5) * 9, .2, Z + (Math.random() - .5) * 2], [lava, hot, '#ffe08a'], { n: 1, speed: .8, up: 5, g: 4, life: 1.1, size: .2 }));
    for (let i = 0; i < 4; i++) s.onRide(.06 + i * .05, () => s.sound(180 + i * 30, 170 + i * 30, .05, 'square', .12));
    s.onRide(.27, () => { s.sound(80, 500, 1.2, 'sawtooth', .18); s.shake(.5); });
    s.onRide(.5, () => { s.sound(500, 900, .5, 'sine', .12); s.sound(700, 1100, .5, 'triangle', .08, .1); });
    for (let i = 0; i < 14; i++) s.onRide(.28 + i * .037, () => s.puff([cart.position.x, cart.position.y + .2, cart.position.z], [hot, '#ffe08a', lava], { n: 10, speed: 3, up: 1, g: 6, life: .5, size: .16 }));
    s.onRide(.76, () => { s.tune([523, 784, 1047, 1568], .06, 'square'); s.shake(1); s.puff([4.4, 2.3, Z - .5], [lava, hot, '#ffe08a'], { n: 90, speed: 9, up: 6, life: 1.1, size: .28 }); s.shock([4.4, 2.3, Z - .5], lava, 3, .35); });
    const ride = u => {                                                           // position, heading (yaw) and climb of the cart
      if (u < .27) { const v = ease(seg(u, .05, .25)), p = curve(v), a = curve(sat(v - .02)), b = curve(sat(v + .02)); return { p, yaw: Math.atan2(b[2] - a[2], -(b[0] - a[0]) || 1e-6) * seg(v, 0, .1), climb: 0 }; }
      if (u < .4) { const v = seg(u, .27, .4) ** 2; return { p: [mix(-4.6, 0, v), mix(.5, .2, v), Z], yaw: 0, climb: 0 }; }
      if (u < .66) { const v = seg(u, .4, .66); return { p: loop(v), yaw: 0, climb: v * TAU }; }
      if (u < .76) { const v = seg(u, .66, .76); return { p: ramp(v), yaw: 0, climb: Math.atan(v * .86) }; }
      const v = seg(u, .76, 1);
      return { p: [4.4 + v * 5, 2.1 + v * 8 - v * v * 3, Z - .5 - v * v * 9], yaw: v * .9, climb: Math.atan(.86) - v * TAU };
    };
    const path = u => {
      const c = ride(u), board = seg(u, 0, .05), a = c.climb, lift = .45;          // sits in the cart, feet toward its floor
      return { dx: c.p[0] - Math.sin(a) * lift * Math.cos(c.yaw), dy: (c.p[1] + Math.cos(a) * lift) * board + Math.sin(board * PI) * .8, dz: c.p[2] + Math.sin(a) * lift * Math.sin(c.yaw), spin: -PI / 2 * ease(seg(u, 0, .06)) + c.yaw, flip: -a, feet: true, scale: 1 - seg(u, .76, 1) * .2, hide: u > .98 };
    };
    return {
      path,
      tick(dt, k, u, t) {
        const lit = k > 0 ? seg(k, 0, .6) : 0, c = ride(u);
        glowing.material.opacity = lit * (.75 + Math.sin(t * 3) * .12); core.material.opacity = lit * (.5 + Math.sin(t * 4.3) * .2);
        track.forEach((g, i) => g.visible = k > .08 + i * .1); posts.visible = k > .05;
        cart.position.set(c.p[0], c.p[1] + (k > .9 && u === 0 ? Math.abs(Math.sin(t * 7)) * .05 : 0), c.p[2]);
        cart.rotation.set(0, c.yaw, c.climb);
        for (const [chain, q] of chains) { chain.visible = k < .55; s.span(chain, [q * 2.3, .8, .2], [q * .7, .55, q * .1]); }
        horns.forEach((h, i) => { h.visible = k > .3; h.scale.y = seg(k, .3, .8) * (1 + Math.sin(t * 3 + i) * .06) || .01; });
        globs.forEach((g, i) => { const v = (t * (.7 + (i % 3) * .2) + i * .31) % 1; g.visible = k > .5; g.position.set(-4.5 + i, .1 + hump(v) * (1 + (i % 3) * .5), Z + Math.sin(i * 2.4) * .9 - .5); g.scale.setScalar(.3 + hump(v) * .7); g.rotation.set(t * 3, i, 0); });
        light.show(seg(k, .4, 1));
      }
    };
  });

  return defs;
}
