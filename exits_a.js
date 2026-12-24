// Ways off the first eighteen floors (and a plain one for indoors). Each is shut, opens with a bang, then gives a ride.
// def.build(x,y,z) -> { group, open(), update(dt), ride(u) -> {dx,dy,dz,spin,flip,scale,hide}, dispose() }
export function createExitsA(THREE, kit, { emit, fx, tone, shake } = {}) {
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const seg = (u, a, b) => clamp((u - a) / (b - a));
  const ease = k => k * k * (3 - 2 * k);
  const lerp = (a, b, k) => a + (b - a) * k;
  const hop = k => 4 * k * (1 - k);
  const pop = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;      // overshoots, then settles
  const roll = (dy, flip) => dy + .55 * (1 - Math.cos(flip));         // somersault about the belly, not the feet
  const beep = (...a) => tone?.(...a);
  const quake = a => shake?.(a);
  const REST = { dx: 0, dy: 0, dz: 0, spin: 0, flip: 0, scale: 1, hide: false };

  /* ---------- shapes ---------- */
  // blocks set around a circle, width along the rim
  const around = (b, n, r, y, w, h, d, c, kind = 'stone', from = 0, to = TAU) => {
    for (let i = 0; i < n; i++) { const a = from + (i + .5) / n * (to - from); b.box(Math.cos(a) * r, y, Math.sin(a) * r, w, h, d, Array.isArray(c) ? c[i % c.length] : c, kind, 0, -a - Math.PI / 2); }
  };
  const ball = (b, x, y, z, r, c, kind = 'plain') => { for (const [w, h, d] of [[2, 1.2, 1.2], [1.2, 2, 1.2], [1.2, 1.2, 2], [1.65, 1.65, 1.65]]) b.box(x, y, z, w * r, h * r, d * r, c, kind); };

  /* ---------- the stage every exit is built on: all positions are relative to its centre ---------- */
  function stage(x, y, z) {
    y += .12;                                                           // sit on top of the plaza's dais
    const group = new THREE.Group(); group.position.set(x, y, z);
    const mats = [];
    const s = { group, x, y, z, o: 0, t: 0, u: -1, age: 0, opened: false };
    s.node = (at = [0, 0, 0], parent = group) => { const g = new THREE.Group(); g.position.set(...at); parent.add(g); return g; };
    // a movable bundle of blocks; world = tall scenery that dissolves when it is in the way
    s.part = (fn, at, parent, world) => {
      const g = s.node(at, parent), b = kit.builder(1.6), l = kit.builder(1.6); fn(b, l);
      const m = b.mesh(g, world ? kit.MATS.world : kit.MATS.body); if (m) m.castShadow = m.receiveShadow = true;
      l.mesh(g, world ? kit.MATS.worldGlow : kit.MATS.glow);
      return g;
    };
    s.mat = (color, opacity = 1, add = false, more) => {
      const see = opacity < 1 || add;
      const m = new THREE.MeshBasicMaterial({ color, transparent: see, opacity, depthWrite: !see, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide, ...more });
      mats.push(m); return m;
    };
    s.mesh = (geo, mat, at = [0, 0, 0], parent = group) => { const m = new THREE.Mesh(geo, mat); m.position.set(...at); parent.add(m); return m; };
    // a flat round patch just above the floor (fake depth, water, glow)
    s.disc = (r, color, h = .03, opacity = 1, add = false, parent = group) => { const m = s.mesh(new THREE.CircleGeometry(r, 28), s.mat(color, opacity, add), [0, h, 0], parent); m.rotation.x = -Math.PI / 2; return m; };
    s.tube = (top, bottom, h, mat, at, parent) => s.mesh(new THREE.CylinderGeometry(top, bottom, h, 18, 1, true), mat, at, parent);
    s.emit = (dx, dy, dz, c, o) => emit?.(x + dx, y + dy, z + dz, c, o);
    s.often = (dt, rate) => Math.random() < dt * rate;
    s.burst = (dx, dy, dz, c, n = 30, speed = 5, up = 4, more) => s.emit(dx, dy, dz, c, { n, speed, up, life: .8, size: .18, ...more });
    s.sparks = (dx, dy, dz, c, n = 20, speed = 8, up = 4) => fx?.sparks(x + dx, y + dy, z + dz, c, n, speed, up);
    s.shock = (dx, dy, dz, c, r = 3, time = .4) => fx?.shock(x + dx, y + dy, z + dz, c, r * .55, time * .8);
    s.pillar = (dx, dy, dz, c, r = .9, h = 9, time = .7) => fx?.pillar(x + dx, y + dy, z + dz, c, r, h, time);
    s.dispose = () => { group.traverse(o => o.geometry?.dispose()); for (const m of mats) m.dispose(); group.removeFromParent(); };
    return s;
  }

  // the tall light and ground rings that say "over here" once an exit is open
  function beacon(s, color, high, wide) {
    const root = s.node();
    const shaft = s.mat(color, .2, false, { fog: false }), core = s.mat(color, .2, true, { fog: false });     // tinted, so it reads on pale skies too
    const a = s.tube(wide * .7, wide, 1, shaft, [0, 0, 0], root), b = s.tube(wide * .16, wide * .22, 1, core, [0, 0, 0], root);
    const rings = [0, 1].map(() => { const m = s.mesh(new THREE.RingGeometry(.88, 1, 32), s.mat(color, .8, true), [0, .09, 0], root); m.rotation.x = -Math.PI / 2; return m; });
    return dt => {
      const k = s.opened ? ease(clamp((s.age - .25) / .9)) : 0, dim = s.u >= 0 ? .3 : 1;
      root.visible = k > 0; if (!root.visible) return;
      for (const m of [a, b]) { m.scale.y = Math.max(.01, high * k); m.position.y = high * k / 2; }
      shaft.opacity = (.2 + Math.sin(s.t * 3) * .04) * dim; core.opacity = .22 * dim;
      rings.forEach((m, i) => { const q = (s.t * .7 + i * .5) % 1; m.scale.setScalar(.5 + q * 2.8); m.material.opacity = .8 * (1 - q) * k * dim; });
      if (s.often(dt, 9 * k * dim)) s.emit((Math.random() - .5) * 2.4, .2, (Math.random() - .5) * 2.4, [color, '#ffffff'], { n: 1, speed: .2, up: 2.4, g: -1.5, life: 1.6, size: .13 });
    };
  }

  const defs = {};
  function add(key, meta, make) {
    const { color, high = 14, wide = 1, ...info } = meta;
    defs[key] = {
      ...info,
      build(x, y, z) {
        const s = stage(x, y, z), it = make(s), light = beacon(s, color, high, wide);
        let fed = -1, prev = -1;
        s.cue = at => prev < at && s.u >= at;                       // true on the one frame the ride passes `at`
        const exit = {
          group: s.group,
          open() {
            if (s.opened) return; s.opened = true;
            s.shock(0, .5, 0, color, 4, .6); s.pillar(0, 0, 0, color, .8, 11, .8); s.burst(0, .4, 0, [color, '#ffffff'], 40, 6, 5);
            quake(.45); [262, 392, 523, 784].forEach((f, i) => beep(f, f * 1.01, .3, 'triangle', .1, i * .11)); beep(70, 40, 1, 'sawtooth', .12);
            it.opened?.();
          },
          update(dt) {
            dt = Math.min(.1, dt || 0); s.t += dt; prev = s.u;
            if (fed >= 0) { s.u = fed; fed = -1; }
            if (s.opened) { s.age += dt; s.o = clamp(s.age / (it.openTime ?? 1.4)); }
            light(dt); it.update(dt);
          },
          ride(u) { u = clamp(u); fed = Math.max(fed, u); return { ...REST, ...it.ride(u) }; },
          dispose: s.dispose
        };
        exit.update(0);
        return exit;
      }
    };
  }

  /* ---------- 1. the sleeping giant: ride a dream bubble ---------- */
  add('sleeper', { name: 'The Dream Bubble', hint: 'Climb into his best dream and float out', radius: 1.6, seconds: 3.2, color: '#ffc8ec', wide: .7 }, s => {
    s.part((b, l) => {                                                   // a patched pillow with fat tassels
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const edge = Math.max(Math.abs(i), Math.abs(j)) === 3; if (Math.abs(i) === 3 && Math.abs(j) === 3) continue; b.box(i * .56, edge ? .08 : .12, j * .56, .55, edge ? .14 : .2, .55, ['#e8a0b8', '#8ab8d8', '#f0e0a8', '#b8a0d8'][(i * 3 + j * 5 + 40) % 4], 'cloth'); if (!edge && (i + j) % 2 === 0) b.box(i * .56, .235, j * .56, .12, .02, .12, '#ffffff', 'plain', 0, .785); }
      for (const a of [-1, 1]) for (const c of [-1, 1]) { b.box(a * 1.62, .16, c * 1.62, .34, .3, .34, '#ffd23d', 'fur', 0, .785); b.box(a * 1.86, .08, c * 1.86, .14, .12, .5, '#ffd23d', 'fur', 0, a * c * .785); }
    });
    const zees = [0, 1, 2].map(i => s.part((b, l) => { const w = .34 + i * .12; l.box(0, w, 0, w * 2, w * .36, .12, '#ffffff'); l.box(0, 0, 0, w * .36, w * 2.3, .1, '#e8e0ff', 'plain', 0, 0, -.75); l.box(0, -w, 0, w * 2, w * .36, .12, '#ffffff'); }));
    const bubble = s.node([0, .4, 0]);
    const skin = s.mesh(new THREE.IcosahedronGeometry(1.35, 2), s.mat('#ffc8f0', .2), [0, 0, 0], bubble);
    s.mesh(new THREE.IcosahedronGeometry(1.42, 1), s.mat('#9ad8ff', .07, true), [0, 0, 0], bubble);
    s.part((b, l) => { l.box(-.62, .72, .96, .44, .16, .1, '#ffffff', 'plain', 0, 0, .6); l.box(-.92, .36, .94, .15, .3, .1, '#ffffff'); l.box(.7, -.7, .95, .2, .2, .08, '#ffe8ff', 'plain', 0, 0, .785); }, [0, 0, 0], bubble);
    for (let i = 0; i < 2; i++) { const r = s.mesh(new THREE.TorusGeometry(1.37, .035, 4, 30), s.mat(i ? '#ffe86a' : '#b8f8ff', .7), [0, 0, 0], bubble); r.rotation.x = i ? .3 : 1.3; }
    const feathers = Array.from({ length: 8 }, (_, i) => s.part(b => { b.box(0, 0, 0, .36, .05, .13, '#ffffff', 'fur'); b.box(.22, 0, 0, .14, .04, .05, '#c8b8d8'); }));
    const at = u => { const k = ease(seg(u, .14, .88)); return { dx: Math.sin(k * 8) * .9 * k, dy: k * 3.8, dz: -k * 2.4 }; };
    return {
      opened() { beep(120, 620, 1.1, 'sine', .16); },
      update(dt) {
        const g = s.opened ? Math.max(.02, pop(s.o)) : 0, u = Math.max(0, s.u), p = at(u), wob = Math.sin(s.t * 5) * .05 + (s.u >= 0 ? Math.sin(u * 40) * .08 * (1 - seg(u, .1, .4)) : 0);
        bubble.visible = s.opened && u < .88; bubble.position.set(p.dx, p.dy + 1 + Math.sin(s.t * 1.6) * .12, p.dz);
        bubble.scale.set(g * (1 + wob), g * (1 - wob), g * (1 + wob)); skin.rotation.y = s.t * .5;
        zees.forEach((z, i) => { if (s.opened) { const a = s.t * 1.3 + i * 2.1; z.position.set(p.dx + Math.cos(a) * 2.1, p.dy + 1.3 + i * .55 + Math.sin(a * 2) * .25, p.dz + Math.sin(a) * 1.4); z.rotation.set(0, 0, Math.sin(a) * .3); z.scale.setScalar(1); } else { z.position.set(1.9 + i * .28, .5 + i * .45 + Math.sin(s.t * 1.2 - i) * .1, -1.2); z.scale.setScalar(.35 + i * .06); } });
        feathers.forEach((f, i) => { f.visible = s.opened; const a = s.t * .9 + i * .785, wide = u > .88 ? 1.2 + seg(u, .88, 1) * 3 : 1.9; f.position.set(p.dx + Math.cos(a) * wide, p.dy * (u > .88 ? 1 : .6) + .5 + (i % 3) * .5 + Math.sin(s.t * 2 + i) * .3, p.dz + Math.sin(a) * wide); f.rotation.set(Math.sin(s.t * 2 + i) * .5, a, Math.sin(s.t * 3 + i) * .4); });
        if (s.cue(.14)) beep(300, 900, .9, 'sine', .15);
        if (s.cue(.88)) { s.burst(p.dx, p.dy + 1, p.dz, ['#ffffff', '#ffd0f4', '#9ad8ff'], 70, 6, 3, { g: 3, life: 1.2 }); s.shock(p.dx, p.dy + 1, p.dz, '#ffc8f0', 3, .35); beep(900, 100, .2, 'square', .18); }
      },
      ride(u) { const p = at(u), out = seg(u, .88, 1); return { dx: p.dx, dy: p.dy + seg(u, .08, .2) * .35 + out * 2.5, dz: p.dz - out * 2, spin: seg(u, .2, 1) * 7, flip: Math.sin(u * 11) * .25 * seg(u, .2, .5), scale: 1 - out, hide: u > .97 }; }
    };
  });

  /* ---------- 2. the birthday: a bunch of balloons out of a present ---------- */
  add('birthday', { name: 'Birthday Balloons', hint: 'Grab the string and do NOT let go', radius: 1.7, seconds: 3, color: '#ff8ac8', wide: .65 }, s => {
    const gift = [0, .0, -2.3];
    s.part(b => {                                                        // the present
      b.box(0, .6, 0, 2.1, 1.2, 1.6, '#5ad8ff', 'cloth'); for (const x of [-.75, .75]) for (const y of [.3, .9]) b.box(x, y, .82, .22, .22, .05, '#ffffff', 'plain', 0, 0, .785);
      b.box(0, .6, .02, .34, 1.22, 1.62, '#ff5a8a', 'cloth'); b.box(0, .6, 0, 2.12, .26, 1.64, '#ff5a8a', 'cloth'); b.box(0, 1.21, 0, 1.8, .04, 1.3, '#1a1a3a');
    }, gift);
    const lid = s.node([0, 1.22, -3.1]);
    s.part(b => { b.box(0, .14, .8, 2.3, .28, 1.8, '#ffd23d', 'cloth'); b.box(0, .15, .8, .36, .32, 1.82, '#ff5a8a', 'cloth'); for (const q of [-1, 1]) { b.box(q * .34, .46, .8, .6, .3, .34, '#ff5a8a', 'cloth', 0, 0, q * .45); b.box(q * .2, .34, 1.2, .2, .08, .7, '#ff5a8a', 'cloth', 0, q * .5); } b.box(0, .4, .8, .28, .3, .3, '#c8326a', 'cloth'); }, [0, 0, 0], lid);
    const candles = [-1, 1].map((q, i) => { s.part(b => { b.box(0, .12, 0, 1, .24, 1, '#fff0f4', 'snow'); b.box(0, 1.2, 0, .42, 2.2, .42, i ? '#5ad8ff' : '#ff5a8a', 'cloth'); for (let k = 0; k < 4; k++) b.box(0, .5 + k * .5, 0, .46, .14, .46, '#ffffff', 'cloth', 0, 0, .16); b.box(0, 2.42, 0, .08, .24, .08, '#3a2a1a'); }, [q * 2.6, 0, -1.6], undefined, true); return s.part((b, l) => { l.box(0, .16, 0, .24, .34, .24, '#ffb02e', 'plain', 0, .785); l.box(0, .36, 0, .12, .18, .12, '#ffe08a'); }, [q * 2.6, 2.5, -1.6]); });
    const bunch = s.node();
    const hues = ['#ff3a6a', '#ffd23d', '#3ac8ff', '#7aff7a', '#b06bff', '#ff8a2a', '#ff6ad0'];
    const orbs = [[0, 1.75, 0], [-.82, 1.3, .1], [.84, 1.38, -.1], [-.42, 2.45, -.3], [.5, 2.4, .2], [-.3, 1.12, .55], [.38, 1.05, -.55]].map(([x, y, z], i) => {
      s.part(b => { const len = Math.hypot(x, y, z); b.box(x / 2, y / 2, z / 2, .035, len, .035, '#f4ecd8', 'plain', Math.atan2(z, y), 0, -Math.atan2(x, Math.hypot(y, z))); }, [0, 0, 0], bunch);
      return s.part((b, l) => { ball(b, 0, 0, 0, .44, hues[i], 'plain'); b.box(0, -.56, 0, .18, .14, .18, hues[i]); l.box(-.2, .2, .46, .14, .22, .04, '#ffffff'); }, [x, y, z], bunch);
    });
    s.part(b => { b.box(0, 0, 0, .8, .14, .14, '#a8743c', 'wood'); b.box(0, .12, 0, .2, .14, .2, '#ff5a8a', 'cloth'); }, [0, 0, 0], bunch);
    const path = u => { const k = ease(seg(u, .14, 1)); return [Math.sin(k * 7) * 1.4 * k, k * k * 2.5 + k * 3, -k * 3]; };
    return {
      update(dt) {
        const o = s.o, u = Math.max(0, s.u), rise = ease(seg(o, .15, 1)), [px, py, pz] = path(u);
        lid.rotation.x = -ease(seg(o, 0, .3)) * 1.9;
        bunch.visible = o > .1; bunch.scale.setScalar(Math.max(.05, pop(seg(o, .1, .8))));
        const sway = Math.sin(s.t * 1.8) * .14;
        bunch.position.set(s.u >= 0 ? px : sway, (s.u >= 0 ? py : 0) + lerp(.6, 1.35, rise) + Math.sin(s.t * 2.4) * .08, s.u >= 0 ? pz : lerp(-2.3, 0, rise));
        bunch.rotation.z = s.u >= 0 ? -Math.cos(ease(seg(u, .14, 1)) * 7) * .16 : sway * .4;
        orbs.forEach((g, i) => g.scale.setScalar(1 + Math.sin(s.t * 3 + i * 1.7) * .04));
        candles.forEach((c, i) => { c.visible = s.opened && s.o > .4 + i * .2; c.scale.setScalar(1 + Math.sin(s.t * 17 + i * 3) * .14); });
        if (s.opened && s.o < .6 && s.often(dt, 40)) s.burst(0, 1.6, -2.3, ['#ff5a8a', '#ffd23d', '#5ad8ff', '#7aff9a'], 4, 4, 5, { g: 5, life: 1.3, size: .12 });
        if (s.cue(.14)) { beep(500, 900, .15, 'square', .1); beep(300, 700, 1.2, 'triangle', .1, .1); }
        if (s.u > .14 && s.u < .9 && s.often(dt, 16)) s.emit(px, py + .4, pz, ['#ff5a8a', '#ffd23d', '#5ad8ff', '#7aff9a'], { n: 1, speed: 1, up: 0, g: 3, life: 1.2, size: .12 });
      },
      ride(u) { const [px, py, pz] = path(u), grab = ease(seg(u, 0, .12)); return { dx: px, dy: py + grab * .4, dz: pz, spin: Math.sin(u * 7) * .7, flip: Math.sin(u * 13) * .18 * seg(u, .2, .5), scale: 1 - seg(u, .88, 1) * .7, hide: u > .97 }; }
    };
  });

  /* ---------- 3. clockwork: the cuckoo comes and takes you ---------- */
  add('clock', { name: 'The Cuckoo', hint: 'Stand on the dial. Somebody will collect you', radius: 1.6, seconds: 3.2, color: '#ffd27a', wide: .7 }, s => {
    const hz = -2.7;
    s.part((b, l) => {                                                   // the dial underfoot
      around(b, 16, 1.55, .08, .62, .14, .34, ['#c8a060', '#8a6a3a'], 'metal');
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(Math.cos(a) * 1.1, .06, Math.sin(a) * 1.1, .34, .06, .1, '#f0e4c8', 'bone', 0, -a); }
      b.box(0, .06, 0, .4, .08, .4, '#c8a060', 'metal', 0, .785);
    });
    const house = s.node([0, 0, hz]);
    s.part((b, l) => {
      b.box(0, .3, 0, 3.3, .6, 1.5, '#4a2a18', 'wood'); b.box(0, 2.2, -.1, 2.8, 3.2, 1.2, '#7a4a28', 'wood');
      for (const q of [-1, 1]) { b.box(q * 1.45, 2.2, .12, .3, 3.3, .9, '#4a2a18', 'bark'); for (let k = 0; k < 6; k++) b.box(q * (1.68 + (k % 2) * .1), 1.1 + k * .5, .2, .34, .24, .5, '#3a7a4a', 'leaf', 0, 0, q * (.5 - k * .1)); b.box(q * .96, 4.5, .05, 2.35, .28, 1.8, '#8a2c28', 'roof', 0, 0, q * -.62); b.box(q * .96, 4.68, .05, 2.4, .12, 1.9, '#c8a060', 'metal', 0, 0, q * -.62); }
      for (let k = 0; k < 4; k++) b.box(0, 3.95 + k * .25, -.1, 2.1 - k * .55, .26, 1.1, '#6a3c20', 'wood');
      ball(b, 0, 5.35, .05, .2, '#c8a060', 'metal');
      b.box(0, 3.55, .56, 1.1, 1.1, .1, '#f0e4c8', 'bone'); b.box(0, 3.55, .55, 1.1, 1.1, .1, '#f0e4c8', 'bone', 0, 0, .785);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(Math.cos(a) * .6, 3.55 + Math.sin(a) * .6, .63, .09, .09, .05, '#2a1c14', 'plain', 0, 0, a); }
      b.box(0, 1.85, .48, 1.6, 2.1, .08, '#1a0c08'); l.box(0, 1.85, .53, 1.3, 1.8, .02, '#3a1c0c'); b.box(0, .75, .62, 1.9, .2, .5, '#c8a060', 'metal');
    }, [0, 0, 0], house, true);
    const hands = [[.55, .1], [.38, .14]].map(([len, w]) => s.part(b => b.box(0, len / 2 - .08, 0, w, len, .05, '#2a1c14', 'metal'), [0, 3.55, .7], house));
    const doors = [-1, 1].map(q => { const d = s.node([q * .82, 1.85, .62], house); s.part((b, l) => { b.box(-q * .41, 0, 0, .8, 1.95, .12, '#a8743c', 'wood'); b.box(-q * .41, .45, .08, .5, .6, .05, '#8a5a2a', 'wood'); b.box(-q * .41, -.45, .08, .5, .6, .05, '#8a5a2a', 'wood'); b.box(-q * .7, 0, .12, .14, .14, .1, '#ffd27a', 'metal'); }, [0, 0, 0], d); return d; });
    const weights = [-1, 1].map(q => { const w = s.node([q * .9, .0, .8], house); s.part(b => { b.box(0, .9, 0, .05, 1, .05, '#8a8a96', 'metal'); b.box(0, .2, 0, .26, .5, .26, '#6a4a2a', 'scale', 0, .785); b.box(0, -.08, 0, .14, .16, .14, '#c8a060', 'metal'); }, [0, 0, 0], w); return w; });
    const bird = s.node();
    s.part((b, l) => {                                                   // a fat brass cuckoo, faces south
      ball(b, 0, 0, 0, .52, '#e8a82a', 'scale'); b.box(0, -.22, .36, .62, .5, .34, '#f8e8b8', 'fur'); ball(b, 0, .55, .28, .36, '#ffc83d', 'scale');
      for (const q of [-1, 1]) { l.box(q * .19, .66, .63, .2, .22, .04, '#ffffff'); l.box(q * .17, .64, .66, .09, .12, .03, '#1a0c08'); b.box(q * .2, .82, .62, .28, .07, .06, '#8a3a1a', 'plain', 0, 0, q * .35); }
      for (let k = -1; k <= 1; k++) b.box(k * .14, 1.05 - Math.abs(k) * .08, .2, .09, .4, .1, '#d8483a', 'scale', 0, 0, -k * .4);
      for (let k = -1; k <= 1; k++) b.box(k * .22, .1 + Math.abs(k) * .02, -.66, .2, .12, .6, '#c8702a', 'scale', .35, k * .35);
    }, [0, 0, 0], bird);
    const beaks = [1, -1].map(q => { const g = s.node([0, .45, .6], bird); s.part(b => { b.box(0, q * .06, .2, .3, .14, .4, '#ff7a2a', 'bone'); b.box(0, q * .04, .46, .16, .1, .2, '#ff7a2a', 'bone'); }, [0, 0, 0], g); return g; });
    const wings = [-1, 1].map(q => { const g = s.node([q * .5, .1, 0], bird); s.part(b => { for (let k = 0; k < 3; k++) b.box(q * (.18 + k * .2), -k * .1, -k * .06, .24, .14, .62 - k * .14, k % 2 ? '#c8702a' : '#d8902a', 'scale', 0, 0, q * -.2); }, [0, 0, 0], g); return g; });
    const slats = Array.from({ length: 10 }, (_, i) => s.part(b => b.box(0, 0, 0, .09, .09, 1, i % 2 ? '#c8a060' : '#8a8a96', 'metal')));
    const home = [0, 1.55, hz];
    const claw = u => {                                                  // where the goblin is while carried
      const lift = ease(seg(u, .34, .5)), back = ease(seg(u, .52, .84));
      return [Math.sin(back * 9) * .12 * (1 - back), lift * 1.6 - back * .5, back * hz];
    };
    return {
      update(dt) {
        const u = s.u, open = s.opened ? ease(seg(s.o, 0, .45)) : 0, shut = u >= 0 ? ease(seg(u, .86, .92)) : 0;
        doors.forEach((d, i) => d.rotation.y = (i ? 1 : -1) * open * (1 - shut) * 2.1);
        const spd = s.opened ? 5 : 0; hands[0].rotation.z -= dt * spd; hands[1].rotation.z -= dt * spd / 7;
        weights.forEach((w, i) => w.position.y = s.opened ? Math.sin(s.t * 3 + i * 3.14) * .25 : 0);
        house.position.x = s.opened && s.o < .5 ? Math.sin(s.t * 60) * .06 : u > .92 ? Math.sin(s.t * 50) * .1 * (1 - seg(u, .92, 1)) : 0;
        // the bird: hidden, peeking, then fetching
        let bx, by, bz, gape = .1;
        if (u >= 0) {
          const out = ease(seg(u, 0, .28)), [cx, cy, cz] = claw(u);
          bx = lerp(home[0], cx, out); by = lerp(home[1], cy + 1.55, out) - hop(seg(u, .26, .34)) * .25; bz = lerp(home[2], cz - .72, out);
          if (u > .84) { bx = 0; by = home[1]; bz = hz; }
          gape = u < .3 ? .55 : .12;
        } else {
          const peek = s.opened ? Math.max(0, Math.sin((s.age - 1) * 1.7)) * seg(s.o, .5, 1) : 0;
          bx = 0; by = home[1] + peek * .5; bz = lerp(hz - .1, -1, peek); gape = peek > .8 ? .5 : .08;
        }
        bird.visible = s.opened && s.o > .2 && !(u > .86); bird.position.set(bx, by, bz);
        beaks[0].rotation.x = -gape * .5; beaks[1].rotation.x = gape;
        wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * (Math.sin(s.t * (u >= 0 ? 24 : 9)) * .5 + .1));
        // the scissor arm back to the clock
        const az = hz + .4, len = Math.max(.05, bz - az - .2);
        slats.forEach((g, i) => { const k = (i >> 1) / 5, q = i % 2 ? 1 : -1, seg5 = len / 5; g.visible = bird.visible && len > .3; g.position.set(bx * (k + .1), lerp(home[1], by - .2, k + .1), az + seg5 * ((i >> 1) + .5)); g.scale.z = Math.hypot(seg5, .55); g.rotation.set(0, q * Math.atan2(.55, seg5), 0); });
        if (s.opened && u < 0 && Math.sin((s.age - 1) * 1.7) > .8 && Math.sin((s.age - dt - 1) * 1.7) <= .8) { beep(784, 780, .16, 'square', .045); beep(622, 618, .24, 'square', .045, .2); }
        if (s.cue(.28)) { beep(1500, 700, .08, 'square', .14); s.sparks(0, 1.2, 0, ['#ffd27a', '#ffffff'], 16); }
        if (s.cue(.88)) { s.burst(0, 1.8, hz + .9, ['#c8a060', '#ffd27a', '#8a8a96'], 50, 5, 4, { g: 9 }); quake(.3); beep(90, 40, .3, 'sawtooth', .2); [784, 622, 784, 622].forEach((f, i) => beep(f, f * .99, .18, 'square', .09, .1 + i * .2)); }
      },
      ride(u) { const [cx, cy, cz] = claw(u); return { dx: cx, dy: cy, dz: cz, spin: Math.sin(u * 22) * .5 * seg(u, .34, .5) * (1 - seg(u, .6, .84)), flip: Math.sin(u * 30) * .14 * seg(u, .34, .5), scale: 1 - seg(u, .72, .85) * .25, hide: u > .84 }; }
    };
  });

  /* ---------- 4. inside the leviathan: out through the blowhole ---------- */
  add('leviathan', { name: 'The Blowhole', hint: 'It has hiccups. Sit on the hole and hold on', radius: 1.8, seconds: 2.8, color: '#bff2ff', wide: 1.3 }, s => {
    const hole = [s.disc(1.45, '#7a1c34', .035), s.disc(1.1, '#3a0a1a', .05), s.disc(.7, '#14020a', .065)];
    const lips = Array.from({ length: 12 }, (_, i) => {
      const a = i / 12 * TAU, g = s.node(); g.rotation.y = -a;
      const p = s.part(b => { b.box(0, .14, 0, .9, .26, .54, i % 2 ? '#c85a74' : '#b84864', 'scale'); b.box(.2, .3, 0, .5, .16, .42, '#d87a90', 'scale'); b.box(.5, .1, 0, .34, .18, .34, '#a83a58', 'scale', 0, .785); }, [1, 0, 0], g);
      return p;
    });
    for (const q of [-1, 1]) s.part(b => { for (let k = 0; k < 6; k++) { const a = k / 5 * 1.7; b.box(q * (3 - (1 - Math.cos(a)) * 1.1), .2 + Math.sin(a) * 2.7, 0, .44 - k * .04, .8, .44 - k * .04, '#e8dcc0', 'bone', 0, 0, q * a); } }, [0, 0, -1.6], undefined, true);
    const jet = s.node();
    const water = s.mat('#7ad8ff', .55), white = s.mat('#e8fcff', .5, true);
    const cols = [s.tube(.62, .9, 1, water, [0, .5, 0], jet), s.tube(.36, .5, 1, white, [0, .5, 0], jet)];
    const streaks = Array.from({ length: 14 }, (_, i) => s.part((b, l) => l.box(0, 0, 0, .16, .55, .16, i % 3 ? '#d8f8ff' : '#ffffff'), [0, 0, 0], jet));
    const foam = s.part((b, l) => { ball(l, 0, 0, 0, .55, '#f0fcff'); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; ball(l, Math.cos(a) * .82, -.2, Math.sin(a) * .82, .28, i % 2 ? '#d8f4ff' : '#ffffff'); } });
    const rise = u => u < .14 ? -hop(seg(u, 0, .14)) * .05 : u < .58 ? ease(seg(u, .14, .58)) * 3.6 + Math.sin(u * 45) * .2 * seg(u, .2, .4) : 3.6 + seg(u, .58, 1) ** 2 * 9;
    return {
      update(dt) {
        const o = ease(s.o), u = s.u, breathe = Math.sin(s.t * 1.6) * .04;
        lips.forEach((p, i) => { p.position.x = lerp(.55, 1.62, o) + breathe; p.position.y = s.opened ? o * .04 : (i % 2) * .05; p.rotation.z = o * .35; });
        hole.forEach((d, i) => { d.visible = s.opened; d.scale.setScalar(Math.max(.01, o)); });
        const idle = 2.1 + Math.sin(s.t * 4) * .25, high = s.opened ? (u >= 0 ? Math.max(.3, u < .14 ? lerp(idle, .5, u / .14) : u < .58 ? Math.max(.5, rise(u)) : rise(u)) : idle * pop(seg(s.o, .4, 1))) : 0;
        jet.visible = high > .05; foam.visible = jet.visible;
        cols.forEach((c, i) => { c.scale.y = Math.max(.01, high); c.position.y = high / 2; c.rotation.y = s.t * (i ? -5 : 3); });
        streaks.forEach((g, i) => { const k = (s.t * 1.9 + i / 14) % 1, a = i * 2.4, r = .8 - k * .25; g.position.set(Math.cos(a) * r, k * high, Math.sin(a) * r); });
        foam.position.y = high; foam.rotation.y = s.t * 2; foam.scale.setScalar(1 + Math.sin(s.t * 11) * .08);
        if (s.opened && high > .5 && s.often(dt, 30)) s.emit(0, high, 0, ['#ffffff', '#bff2ff', '#7ad8ff'], { n: 2, speed: 2.6, up: 2.5, g: 9, life: .8, size: .15 });
        if (s.cue(.14)) { beep(80, 600, .8, 'sawtooth', .18); quake(.35); }
        if (s.cue(.58)) { s.shock(0, 3.6, 0, '#bff2ff', 3.5); s.burst(0, 3.6, 0, ['#ffffff', '#bff2ff', '#c8ff7a'], 70, 7, 6); beep(200, 1400, .4, 'square', .12); quake(.4); }
      },
      opened() { beep(60, 200, 1.2, 'sawtooth', .18); },
      ride(u) { const flip = seg(u, .25, 1) ** 1.3 * TAU * 2; return { dy: roll(rise(u), flip), dx: Math.sin(u * 17) * .25 * seg(u, .2, .5) + seg(u, .7, 1) * 1.6, dz: -seg(u, .6, 1) * 2, spin: u * u * 9, flip, scale: 1 - seg(u, .84, 1) * .8, hide: u > .97 }; }
    };
  });

  /* ---------- 5. the drowned cathedral: the bells open a whirlpool ---------- */
  add('cathedral', { name: 'The Whirlpool', hint: 'The bells pulled the plug. Jump in the swirl', radius: 1.8, seconds: 3, color: '#8affea', wide: 1.1 }, s => {
    const water = s.node();
    const pool = [s.disc(1.9, '#2a8a9a', .035, 1, false, water), s.disc(1.45, '#146a80', .05, 1, false, water), s.disc(1, '#0a3a58', .065, 1, false, water), s.disc(.55, '#02101c', .08, 1, false, water)];
    const swirl = s.part((b, l) => { for (let arm = 0; arm < 4; arm++) for (let k = 0; k < 9; k++) { const r = .35 + k * .18, a = arm / 4 * TAU + k * .36; l.box(Math.cos(a) * r, .1, Math.sin(a) * r, .12 + k * .03, .04, .09, k % 2 ? '#e8fcff' : '#8affea', 'plain', 0, -a - 1.2); } }, [0, 0, 0], water);
    s.part(b => { around(b, 18, 2.05, .14, .66, .28, .34, ['#7a9a9a', '#5a7a82'], 'stone'); around(b, 6, 2.05, .3, .28, .1, .28, '#6ab0a0', 'rune'); });
    const halves = [-1, 1].map(q => s.part((b, l) => {                   // the stone lid, split down the middle
      for (let k = -6; k <= 6; k++) { const z = k * .28, w = Math.sqrt(Math.max(0, 1.9 * 1.9 - z * z)); b.box(q * w / 2, .14, z, w - .02, .12, .29, k % 2 ? '#6a8a90' : '#5a7a82', 'stone'); }
      b.box(q * .06, .22, 0, .1, .06, 3.6, '#2a4a58', 'stone'); b.box(q * .42, .22, -.1, .62, .05, .9, '#c8a85a', 'metal'); b.box(q * .3, .22, -.68, .36, .05, .3, '#c8a85a', 'metal'); b.box(q * .5, .22, .42, .8, .05, .2, '#c8a85a', 'metal');
    }));
    const bells = [[-2.6, -1.3], [0, -3], [2.6, -1.3]].map(([x, z], i) => {
      s.part(b => { for (const q of [-1, 1]) { b.box(q * .75, 1.3, 0, .26, 2.6, .34, '#4a6a74', 'brick'); b.box(q * .75, .12, 0, .5, .24, .6, '#5a7a82', 'stone'); } b.box(0, 2.72, 0, 2, .28, .44, '#3a5a66', 'brick'); b.box(0, 3, 0, .7, .3, .34, '#6ab0a0', 'stone'); }, [x, 0, z], undefined, true);
      const g = s.node([x, 2.55, z]);
      s.part(b => { b.box(0, -.12, 0, .12, .3, .12, '#4a3a24', 'metal'); b.box(0, -.45, 0, .55, .4, .55, '#c8a85a', 'metal'); b.box(0, -.75, 0, .75, .25, .75, '#c8a85a', 'metal'); b.box(0, -.92, 0, .92, .12, .92, '#e8c870', 'metal'); b.box(0, -1.08, 0, .2, .2, .2, '#4a3a24', 'metal'); }, [0, 0, 0], g);
      return g;
    });
    const at = u => { const a = u * u * 17, r = Math.sin(seg(u, 0, .9) * Math.PI) * 1.35; return { dx: Math.sin(a) * r, dz: Math.cos(a) * r - r * (1 - seg(u, 0, .12)), a }; };
    return {
      opened() { [392, 330, 262].forEach((f, i) => { beep(f, f, .9, 'sine', .16, i * .3); beep(f * 2.01, f * 2, .5, 'triangle', .06, i * .3); }); },
      update(dt) {
        const o = ease(seg(s.o, .25, 1)), u = s.u;
        halves.forEach((h, i) => { const q = i ? 1 : -1; h.position.set(q * o * 2.2, o * -.05, 0); h.rotation.z = -q * o * .12; h.scale.x = 1 - o * .55; });
        water.visible = s.o > .2; swirl.rotation.y += dt * (u >= 0 ? 7 : 3); pool[3].scale.setScalar(1 + Math.sin(s.t * 5) * .1 + (u >= 0 ? hop(seg(u, .3, 1)) * .6 : 0));
        bells.forEach((g, i) => g.rotation.z = s.opened ? Math.sin(s.t * 4 + i * 1.6) * (.55 * Math.max(.25, 1 - s.age / 5)) : 0);
        if (s.opened && s.o > .6 && s.often(dt, 14)) { const a = Math.random() * TAU; s.emit(Math.cos(a) * 1.7, .2, Math.sin(a) * 1.7, ['#e8fcff', '#8affea'], { n: 1, speed: .3, up: 1.4, g: 3, life: .8, size: .12 }); }
        if (s.cue(.1)) beep(500, 120, 2.4, 'sine', .14);
        if (s.u > .05 && s.u < .9 && s.often(dt, 30)) { const p = at(s.u); s.emit(p.dx, .2, p.dz, ['#ffffff', '#8affea'], { n: 2, speed: 1.2, up: 2, g: 7, life: .5, size: .13 }); }
        if (s.cue(.86)) { s.burst(0, .3, 0, ['#ffffff', '#bff2ff', '#2a8aba'], 60, 4, 7); s.shock(0, .2, 0, '#8affea', 2.6); beep(300, 40, .5, 'sawtooth', .18); }
      },
      ride(u) { const p = at(u), sink = ease(seg(u, .5, .95)); return { dx: p.dx, dz: p.dz, dy: -sink * 2 + hop(seg(u, 0, .12)) * .7, spin: p.a * 1.4, flip: seg(u, .2, .7) * .5, scale: 1 - sink * .45, hide: u > .93 }; }
    };
  });

  /* ---------- 6. the rave: a mushroom trampoline ---------- */
  add('rave', { name: 'The Big Boing', hint: 'Bounce on the headline mushroom. Higher!', radius: 1.6, seconds: 3, color: '#ff5ad8', wide: .55 }, s => {
    const stem = s.part(b => { around(b, 12, 1.25, .08, .66, .16, .4, '#e8d8f0', 'cloth'); });
    const cap = (lit) => s.part((b, l) => {
      const put = lit ? l : b, hot = lit ? '#ff4ad0' : '#6a3a6a', rim = lit ? '#c82aa0' : '#4a2a52', dot = lit ? '#ffffff' : '#9a8aa0';
      for (let k = -5; k <= 5; k++) { const z = k * .34, w = 2 * Math.sqrt(Math.max(0, 1.95 * 1.95 - z * z)); put.box(0, .1, z, w, .14, .35, rim); if (Math.abs(k) < 5) { const w2 = 2 * Math.sqrt(Math.max(0, 1.65 * 1.65 - z * z)); put.box(0, .2, z, w2, .1, .35, hot); } }
      for (const [x, z, w] of [[0, 0, .55], [-.95, -.6, .36], [.9, -.75, .3], [.85, .7, .42], [-.8, .85, .28], [0, -1.25, .24], [1.35, 0, .2], [-1.3, .1, .24]]) { put.box(x, .265, z, w, .03, w, dot); put.box(x, .266, z, w, .03, w, dot, 'plain', 0, .785); }
    });
    const dull = cap(false), bright = cap(true);
    const speakers = [-1, 1].map(q => {
      const g = s.node([q * 2.9, 0, -1.4]); g.rotation.y = -q * .45;
      const cones = [];
      s.part((b, l) => { b.box(0, .7, 0, 1.2, 1.4, .8, '#6a4a9a', 'metal'); b.box(0, 1.95, 0, 1, 1, .7, '#8a62b8', 'metal'); l.box(0, 1.43, .41, 1.2, .07, .03, q > 0 ? '#5affea' : '#ffe86a'); }, [0, 0, 0], g, true);
      for (const [y, r] of [[.7, .42], [1.95, .3]]) cones.push(s.part((b, l) => { around(l, 8, r, 0, r * .8, .07, .06, q > 0 ? '#5affea' : '#ffe86a'); const ring = b; ring.box(0, 0, 0, r, r, .08, '#0a0418', 'plain', 0, 0, .785); }, [0, y, .45], g));
      for (const c of cones) c.children.forEach(m => m.rotation.x = Math.PI / 2);
      const beamHold = s.node([q * .2, 2.5, 0], g), mat = s.mat(q > 0 ? '#5affea' : '#ffe86a', .2, true);
      const beam = s.tube(.75, .06, 6, mat, [0, 3, 0], beamHold);
      return { g, cones, beamHold, beam, mat };
    });
    [[-2.3, .9, .8], [2.35, .7, .9], [-1.5, -2.1, 1.2], [1.6, -2.15, 1], [0, -2.5, .7]].forEach(([x, z, k], i) => s.part((b, l) => {      // the backing dancers
      const c = ['#5affea', '#ffe86a', '#ff5ad8'][i % 3]; b.box(0, k * .35, 0, .24, k * .7, .24, '#e8d8f0', 'cloth'); l.box(0, k * .74, 0, k * .8, .14, k * .8, c); l.box(0, k * .9, 0, k * .5, .2, k * .5, c); l.box(0, k * 1.02, 0, k * .2, .06, k * .2, '#ffffff');
    }, [x, 0, z]));
    const disco = s.node([0, 5.2, -2.4]);
    s.part((b, l) => { ball(b, 0, 0, 0, .55, '#c8d0e8', 'metal'); for (let i = 0; i < 26; i++) { const a = i * 2.4, h = (i % 7 - 3) * .17, r = Math.sqrt(Math.max(.1, .5 - h * h)) + .08; l.box(Math.cos(a) * r, h, Math.sin(a) * r, .1, .1, .1, ['#ff5ad8', '#5affea', '#ffe86a', '#ffffff'][i % 4]); } b.box(0, 1.4, 0, .05, 1.8, .05, '#8a8a96', 'metal'); }, [0, 0, 0], disco);
    const orbit = Array.from({ length: 8 }, (_, i) => s.part((b, l) => { const c = ['#5affea', '#ffe86a', '#ff5ad8'][i % 3]; l.box(0, 0, 0, .16, .16, .16, c); l.box(.09, .22, 0, .05, .4, .05, c); l.box(.18, .4, 0, .2, .08, .05, c); }));
    const rise = u => u < .2 ? hop(seg(u, 0, .2)) * 1.3 : u < .47 ? hop(seg(u, .2, .47)) * 3 : seg(u, .47, 1) * (2 - seg(u, .47, 1)) * 9;
    return {
      opened() { [0, .25, .5, .75].forEach(d => { beep(110, 50, .14, 'square', .16, d); beep(880, 1320, .08, 'square', .06, d + .12); }); },
      update(dt) {
        const o = s.o, u = s.u, beat = s.opened ? Math.abs(Math.sin(s.t * 6)) ** 4 : 0;
        dull.visible = !s.opened || o < .25; bright.visible = !dull.visible;
        let squash = 0; if (u >= 0) for (const at of [0, .2, .47]) if (u >= at && u < at + .1) squash = hop((u - at) / .1);
        bright.scale.set((1 + beat * .05) * (1 + squash * .2), (1 + (s.opened ? pop(o) * .5 : 0)) * (1 - squash * .75), (1 + beat * .05) * (1 + squash * .2));
        speakers.forEach((sp, i) => { sp.cones.forEach(c => c.scale.setScalar(1 + beat * .28)); sp.beamHold.visible = o > .3; sp.beamHold.rotation.z = Math.sin(s.t * 1.7 + i * 3) * .45 - (i ? -.15 : .15); sp.beamHold.rotation.x = Math.sin(s.t * 2.3 + i) * .3; sp.g.position.y = s.opened ? beat * .12 : 0; });
        disco.visible = s.opened; disco.rotation.y = s.t * 1.6; disco.position.y = lerp(9, 5.2, ease(o));
        orbit.forEach((n, i) => { n.visible = o > .5; const a = s.t * 1.4 + i * .785; n.position.set(Math.cos(a) * 2.3, .9 + Math.abs(Math.sin(s.t * 3 + i)) * .9, Math.sin(a) * 2.3); });
        for (const [at, f, size] of [[0.001, 200, 2.4], [.2, 260, 3], [.47, 340, 4]]) if (s.cue(at)) { beep(f, f * 3.5, .35, 'sine', .2); s.shock(0, .3, 0, '#ff5ad8', size, .3); s.burst(0, .4, 0, ['#ff5ad8', '#5affea', '#ffe86a'], 36, 6, 4); quake(.2); }
        if (s.u > .47 && s.u < .95 && s.often(dt, 30)) s.emit(0, rise(s.u), 0, ['#ff5ad8', '#5affea', '#ffe86a'], { n: 2, speed: 1.4, up: 0, g: 2, life: .7, size: .15 });
      },
      ride(u) { const flip = ease(seg(u, .22, .45)) * TAU + ease(seg(u, .5, .95)) * TAU * 2; return { dy: roll(rise(u), flip), flip, spin: seg(u, .47, 1) * 10, dz: -seg(u, .6, 1) * 1.5, scale: 1 - seg(u, .82, 1) * .85, hide: u > .96 }; }
    };
  });

  /* ---------- 7. the mad king's board: a giant hand makes your move ---------- */
  add('chess', { name: 'The King’s Move', hint: 'Stand on the gold square. He cheats, so do you', radius: 1.5, seconds: 3, color: '#ffd84a', wide: .8 }, s => {
    s.part(b => {
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i || j) b.box(i * .9, .05, j * .9, .9, .09, .9, (i + j) % 2 ? '#2a2430' : '#e8e0d0', 'stone');
      around(b, 4, 2.42, .08, 4.8, .16, .24, '#c8a85a', 'metal');
    });
    const dullTile = s.part(b => { b.box(0, .06, 0, .9, .11, .9, '#8a7a5a', 'stone'); b.box(0, .12, 0, .4, .02, .4, '#6a5a44', 'metal', 0, .785); });
    const goldTile = s.part((b, l) => { l.box(0, .07, 0, .92, .11, .92, '#ffd84a'); l.box(0, .13, 0, .5, .02, .5, '#fff6c8', 'plain', 0, .785); });
    const pawns = [-1, 1].map((q, i) => { const g = s.node([q * 3.1, 0, -1.7]), c = i ? '#e8e0d0' : '#2a2430'; s.part(b => { b.box(0, .18, 0, 1.3, .36, 1.3, c, 'stone'); b.box(0, .5, 0, 1, .3, 1, c, 'stone'); b.box(0, 1.15, 0, .62, 1.1, .62, c, 'stone'); b.box(0, 1.15, 0, .6, 1.08, .6, c, 'stone', 0, .785); b.box(0, 1.75, 0, 1, .16, 1, '#c8a85a', 'metal'); ball(b, 0, 2.25, 0, .42, c, 'stone'); for (const e of [-1, 1]) b.box(e * .18, 2.32, .46, .14, .1, .04, '#ff3a3a'); }, [0, 0, 0], g, true); return g; });
    const hand = s.node();                                               // origin = the pinch point, over the goblin's head
    s.part(b => {
      const skin = '#f8f0e0';
      b.box(0, 1.35, -.2, 1.7, 1, .9, skin, 'plain'); b.box(0, 1.9, -.2, 1.5, .4, .8, skin, 'plain');
      for (let k = 0; k < 3; k++) { b.box(-.5 + k * .5, 1, -.62, .4, .8, .4, skin, 'plain', .35); b.box(-.5 + k * .5, .5, -.62, .36, .4, .36, '#d8ccc0', 'plain', -.3); }
      b.box(0, 2.3, -.2, 1.9, .5, 1.15, '#c8a85a', 'metal'); for (let k = -2; k <= 2; k++) b.box(k * .36, 2.3, .4, .16, .16, .06, k % 2 ? '#3ad8ff' : '#ff3a6a', 'plain', 0, 0, .785);
      b.box(0, 3.5, -.2, 1.6, 2, 1, '#7a2c8a', 'cloth'); b.box(0, 5.6, -.2, 2, 2.4, 1.3, '#5a1c6a', 'cloth'); b.box(0, 4.55, -.2, 2.1, .4, 1.4, '#f4ecd8', 'fur'); for (let k = -2; k <= 2; k++) b.box(k * .42, 4.55, .52, .12, .2, .06, '#1a1018');
    }, [0, 0, 0], hand);
    const fingers = [-1, 1].map(q => { const g = s.node([q * .78, 1.15, .1], hand); s.part(b => { b.box(q * .1, -.3, 0, .46, .9, .55, '#f8f0e0', 'plain', 0, 0, q * .28); b.box(-q * .02, -.95, .05, .4, .7, .46, '#f8f0e0', 'plain', 0, 0, -q * .28); b.box(-q * .02, -1.1, .3, .26, .3, .06, '#f8d8d0', 'bone', 0, 0, -q * .28); if (q < 0) b.box(q * .12, -.25, 0, .54, .16, .63, '#c8a85a', 'metal', 0, 0, q * .28); }, [0, 0, 0], g); return g; });
    const carried = u => {                                               // a knight's move: up, across, then away
      const up = ease(seg(u, .36, .55)), over = ease(seg(u, .55, .72)), away = ease(seg(u, .72, .95));
      return [over * 2.2, up * 2.6 + hop(away) * 1.2, -away * 5];
    };
    return {
      opened() { beep(120, 60, .7, 'sawtooth', .18); },
      update(dt) {
        const o = s.o, u = s.u;
        dullTile.visible = !s.opened; goldTile.visible = s.opened;
        pawns.forEach((p, i) => { p.rotation.x = s.opened ? ease(seg(o, .5, 1)) * .35 : 0; p.rotation.y = s.opened ? (i ? -.5 : .5) : 0; });
        hand.visible = s.opened;
        let open = .28;
        if (u >= 0) {
          const [cx, cy, cz] = carried(u), down = ease(seg(u, 0, .3)), gone = seg(u, .93, 1);
          hand.position.set(cx + gone * 2, lerp(2.35, .85, down) + cy + gone * 6, cz); open = lerp(.4, -.1, ease(seg(u, .28, .36)));
          if (u > .93) open = .5;
        } else { hand.position.set(Math.sin(s.t * 1.1) * .2, lerp(11, 2.35, ease(o)) + Math.sin(s.t * 2) * .2, 0); open = .28 + Math.sin(s.t * 3) * .14; }
        hand.rotation.z = u >= 0 ? -hop(seg(u, .55, .95)) * .18 : 0;
        fingers.forEach((f, i) => f.rotation.z = (i ? 1 : -1) * open);
        if (s.cue(.35)) { beep(700, 200, .08, 'square', .2); s.sparks(0, 1, 0, ['#ffd84a', '#ffffff'], 24); quake(.25); }
        if (s.cue(.55)) beep(300, 700, .35, 'triangle', .12);
        if (s.cue(.93)) { s.burst(2.2, 2.6, -5, ['#ffd84a', '#e8e0d0', '#ffffff'], 40, 5, 4); beep(1200, 300, .15, 'square', .16); }
        if (s.opened && s.often(dt, 6)) s.emit((Math.random() - .5) * 1, .2, (Math.random() - .5) * 1, ['#ffd84a', '#fff6c8'], { n: 1, speed: .1, up: 1.6, g: -1, life: .9, size: .1 });
      },
      ride(u) { const [cx, cy, cz] = carried(u); return { dx: cx, dy: cy, dz: cz, spin: Math.sin(u * 20) * .3 * seg(u, .36, .5), flip: Math.sin(u * 26) * .16 * seg(u, .4, .6), scale: 1 - seg(u, .86, .93) * .3, hide: u > .93 }; }
    };
  });

  /* ---------- 8. the toybox: ride the wind-up rocket ---------- */
  add('toybox', { name: 'The Wind-Up Rocket', hint: 'Saddle up on the rocket. Yee-haa!', radius: 1.7, seconds: 3.2, color: '#ffd23d', wide: .6 }, s => {
    const bz = -3.2;
    s.part((b, l) => {                                                   // launch mat and cradle
      for (let k = -3; k <= 3; k++) b.box(k * .46, .04, .1, .46, .06, 3.4, k % 2 ? '#e8b82a' : '#2a2430', 'wood');
      for (const q of [-1, 1]) for (const z of [-.6, .8]) { b.box(q * .62, .2, z, .34, .4, .34, '#3a78d8', 'wood'); b.box(q * .62, .2, z + .18, .2, .2, .03, '#fff6e0', 'rune'); }
    });
    s.part(b => { b.box(0, .75, 0, 3, 1.5, 1.5, '#d8483a', 'wood'); b.box(0, .75, .77, 2.5, 1, .04, '#e8b82a', 'wood'); b.box(0, .75, .8, .55, .55, .04, '#fff6e0', 'rune', 0, 0, .785); for (const q of [-1, 1]) b.box(q * 1.5, .75, .75, .2, 1.6, .2, '#3aa85a', 'metal'); b.box(0, 1.51, 0, 2.7, .04, 1.2, '#1a0a10'); }, [0, 0, bz], undefined, true);
    const lid = s.node([0, 1.52, bz - .75]);
    s.part(b => { b.box(0, .12, .75, 3.1, .24, 1.6, '#3a78d8', 'wood'); b.box(0, .25, .75, .6, .04, .6, '#ffd23d', 'plain', 0, .785); }, [0, 0, 0], lid);
    const aim = .8, ax = Math.sin(aim), az = -Math.cos(aim);              // heading: north-east, so it shows its side
    const rocket = s.node([0, .55, bz]); rocket.rotation.order = 'YXZ';
    s.part((b, l) => {                                                   // points north (-z)
      for (const rz of [0, .785]) b.box(0, 0, 0, .78, .78, 2.2, '#f4ecd8', 'metal', 0, 0, rz);
      for (const rz of [0, .785]) { b.box(0, 0, -.65, .84, .84, .3, '#3a78d8', 'metal', 0, 0, rz); b.box(0, 0, .75, .84, .84, .3, '#3a78d8', 'metal', 0, 0, rz); }
      for (let k = 0; k < 4; k++) { const w = .72 - k * .18; b.box(0, 0, -1.22 - k * .24, w, w, .25, '#d8483a', 'metal', 0, 0, k * .39); }
      ball(b, 0, 0, -2.2, .1, '#ffd23d', 'metal');
      for (const q of [-1, 1]) { b.box(q * .62, -.04, .95, .6, .14, .8, '#d8483a', 'metal', 0, q * .35); b.box(q * .92, -.04, 1.3, .18, .2, .6, '#e8b82a', 'metal'); l.box(q * .42, .02, -.15, .04, .34, .34, '#8ae8ff', 'plain', 0, 0); b.box(q * .4, .02, -.15, .05, .46, .46, '#8a8a96', 'metal'); }
      b.box(0, .62, .95, .12, .56, .7, '#d8483a', 'metal', -.35);
      b.box(0, .44, .05, .56, .12, .8, '#6a3a22', 'cloth'); b.box(0, .54, -.34, .2, .22, .12, '#6a3a22', 'cloth');
      for (const rz of [0, .785]) b.box(0, 0, 1.2, .52, .52, .24, '#4a4450', 'metal', 0, 0, rz);
    }, [0, 0, 0], rocket);
    const key = s.node([0, -.05, .35], rocket);
    s.part(b => { for (const q of [-1, 1]) { b.box(q * .62, 0, 0, .3, .08, .08, '#c8ccd8', 'metal'); for (const e of [-1, 1]) { b.box(q * .92, e * .18, 0, .32, .1, .1, '#ffd23d', 'metal'); b.box(q * (.92 + e * .16), 0, 0, .1, .4, .1, '#ffd23d', 'metal'); } } }, [0, 0, 0], key);
    const fire = s.node([0, 0, 1.35], rocket);
    s.part((b, l) => { l.box(0, 0, .3, .42, .42, .6, '#ff5a1f', 'plain', 0, 0, .785); l.box(0, 0, .7, .26, .26, .6, '#ffb02e'); l.box(0, 0, 1.15, .14, .14, .5, '#ffe08a', 'plain', 0, 0, .785); }, [0, 0, 0], fire);
    const path = u => {
      const p = seg(u, .4, 1), q = p * p;
      const far = q * 8 + p * .5, weave = Math.sin(p * 9) * p * .8;
      return { x: ax * far + weave, y: .55 + q * 7 + Math.sin(u * 90) * .04 * seg(u, .18, .4), z: az * far, pitch: ease(seg(u, .34, .7)) * .7, bank: Math.sin(p * 9 + 1.5) * p * .5 };
    };
    return {
      openTime: 1.6,
      opened() { [0, .12, .24, .36, .48].forEach((d, i) => beep(300 + i * 80, 320 + i * 80, .06, 'square', .1, d)); },
      update(dt) {
        const o = s.o, u = s.u, hopOut = ease(seg(o, .25, .9));
        lid.rotation.x = -ease(seg(o, 0, .3)) * 2;
        const p = path(Math.max(0, u));
        rocket.visible = s.o > .2 && !(u > .985);
        if (u >= 0) { rocket.position.set(p.x, p.y, p.z); rocket.rotation.set(p.pitch, -aim, p.bank); }
        else { rocket.position.set(0, lerp(.9, .55, hopOut) + hop(hopOut) * 3, lerp(bz, 0, hopOut)); rocket.rotation.set((1 - hopOut) * -TAU * (s.opened ? 1 : 0), -aim * hopOut, hopOut >= 1 ? Math.sin(s.t * 7) * .02 : 0); }
        rocket.scale.setScalar(1.2);
        key.rotation.x += dt * (s.opened ? (u >= 0 ? 22 : 5) : 0);
        fire.visible = u > .18; fire.scale.set(1, 1, (u > .4 ? 1.8 : .6) * (1 + Math.sin(s.t * 60) * .25));
        if (s.cue(.18)) beep(40, 120, 1, 'sawtooth', .2);
        if (s.cue(.4)) { beep(100, 900, 1.3, 'sawtooth', .18); quake(.5); s.shock(0, .3, 0, '#ffb02e', 3.5); s.burst(0, .2, 1, ['#ffffff', '#c8c0b0', '#ffb02e'], 50, 7, 2, { g: 2, size: .2 }); }
        if (u > .18 && u < .98 && s.often(dt, 45)) s.emit(p.x - ax * Math.cos(p.pitch) * 1.8, p.y - Math.sin(p.pitch) * 1.8, p.z - az * Math.cos(p.pitch) * 1.8, u > .4 ? ['#ffb02e', '#ff5a1f', '#ffffff', '#c8c0b0'] : ['#c8c0b0', '#ffffff'], { n: 2, speed: 1.2, up: .5, g: 1, life: .8, size: .22 });
      },
      ride(u) {
        const p = path(u), on = ease(seg(u, .02, .18)), seat = .62, lean = Math.sin(p.pitch) * seat;      // hop into the saddle, then go where the rocket goes
        return { dx: (p.x - ax * lean) * on, dy: lerp(0, p.y + Math.cos(p.pitch) * seat, on) + hop(on) * .9, dz: (p.z - az * lean) * on, flip: -p.pitch * .4, spin: -aim * on, scale: 1 - seg(u, .9, 1) * .6, hide: u > .97 };
      }
    };
  });

  /* ---------- 9. the library: dive into a book ---------- */
  add('library', { name: 'Into the Story', hint: 'Dive into the open book. Skip to chapter two', radius: 1.7, seconds: 2.8, color: '#b88aff', wide: .9 }, s => {
    const leaf = (b, q, y) => {                                          // one half of the open pages
      b.box(q * 1.02, y, 0, 2, .14, 2.8, '#f4ecd8', 'cloth'); b.box(q * .2, y + .09, 0, .36, .06, 2.78, '#e4d8bc', 'cloth');
    };
    const cover = q => s.part(b => { b.box(q * 1.12, .06, 0, 2.3, .12, 3.1, '#7a2c3a', 'cloth'); for (const z of [-1.45, 1.45]) b.box(q * 2.15, .13, z, .3, .06, .3, '#ffd23d', 'metal'); });
    const right = cover(1);
    const block = s.part(b => { leaf(b, 1, .19); });
    const flap = s.node([0, .28, 0]);                                    // left cover and its pages, hinged on the spine
    s.part(b => {
      b.box(1.12, .06, 0, 2.3, .14, 3.1, '#7a2c3a', 'cloth'); b.box(1.02, -.09, 0, 2, .16, 2.8, '#f4ecd8', 'cloth');
      for (const z of [-1.45, 1.45]) b.box(2.12, .14, z, .32, .06, .32, '#ffd23d', 'metal');
      b.box(1.12, .14, 0, 1.3, .03, 1.7, '#5a1c2a', 'cloth'); b.box(1.12, .17, 0, .7, .04, .7, '#ffd23d', 'metal', 0, .785); b.box(1.12, .19, 0, .3, .05, .3, '#b88aff', 'plain', 0, .785); b.box(2.3, .06, 0, .14, .18, .5, '#c8a85a', 'metal');
    }, [0, 0, 0], flap);
    s.part(b => { b.box(0, .14, 0, .2, .3, 3.12, '#5a1c2a', 'cloth'); for (const z of [-1, 0, 1]) b.box(0, .3, z, .24, .04, .16, '#ffd23d', 'metal'); b.box(.1, .06, 1.9, .2, .05, .8, '#d8403a', 'cloth', 0, .2); });
    const text = s.node();
    s.part((b, l) => {                                                   // lines of ink and a drawn arrow "this way"
      for (const q of [-1, 1]) for (let k = 0; k < 9; k++) { const z = -1.15 + k * .28; if (q > 0 && k > 1 && k < 6) continue; b.box(q * (1.15 - (k % 3) * .06), .285, z, 1.35 - (k * 5 % 4) * .18, .01, .08, '#4a3050'); }
      b.box(1.1, .285, -.1, .12, .01, .9, '#8a2c48'); for (const e of [-1, 1]) b.box(1.1 + e * .16, .285, -.45, .12, .01, .44, '#8a2c48', 'plain', 0, e * .75);
    }, [0, 0, 0], text);
    const vortex = s.node([0, .3, 0]);
    s.disc(1.15, '#4a1a8a', 0, 1, false, vortex); s.disc(.82, '#2a0a5a', .012, 1, false, vortex); s.disc(.48, '#0a0220', .024, 1, false, vortex);
    const spiral = s.part((b, l) => { for (let arm = 0; arm < 3; arm++) for (let k = 0; k < 8; k++) { const r = .25 + k * .13, a = arm / 3 * TAU + k * .45; l.box(Math.cos(a) * r, .045, Math.sin(a) * r, .1 + k * .015, .02, .07, k % 2 ? '#d8c0ff' : '#8a5cff', 'plain', 0, -a - 1.3); } }, [0, 0, 0], vortex);
    const pages = Array.from({ length: 5 }, () => { const g = s.node([0, .34, 0]); s.part(b => { b.box(.95, 0, 0, 1.85, .025, 2.6, '#fffaec', 'cloth'); for (let k = 0; k < 6; k++) b.box(.9, .02, -.9 + k * .36, 1.2 - (k % 2) * .3, .006, .07, '#6a4a70'); }, [0, 0, 0], g); return g; });
    const letters = Array.from({ length: 18 }, (_, i) => s.part((b, l) => { const c = i % 3 ? '#d8c0ff' : '#ffe8a0'; l.box(0, 0, 0, .07, .34, .05, c); if (i % 3 === 0) { l.box(.1, .14, 0, .2, .07, .05, c); l.box(.1, -.02, 0, .2, .07, .05, c); } else if (i % 3 === 1) { l.box(.1, -.14, 0, .22, .07, .05, c); l.box(.18, .03, 0, .07, .3, .05, c); } else { l.box(0, .14, 0, .28, .07, .05, c); l.box(0, -.05, 0, .2, .06, .05, c); } }));
    return {
      opened() { [0, .1, .2, .3, .4, .5].forEach(d => beep(2400, 600, .07, 'triangle', .08, d)); },
      update(dt) {
        const o = ease(seg(s.o, 0, .55)), u = s.u, shut = u >= 0 ? ease(seg(u, .8, .92)) : 0, k = o * (1 - shut);
        flap.rotation.z = k * Math.PI; flap.position.y = lerp(.4, .1, k);
        text.visible = block.visible = true; text.visible = k > .7; right.visible = true;
        vortex.visible = s.o > .45 && shut < .2; vortex.scale.setScalar(Math.max(.01, pop(seg(s.o, .45, 1)) * (1 + (u >= 0 ? hop(seg(u, .1, .8)) * .35 : 0))));
        spiral.rotation.y += dt * (u >= 0 ? 9 : 3);
        pages.forEach((g, i) => { const q = (s.t * .55 + i / 5) % 1; g.visible = s.o > .55 && shut < .1 && q < .5 && u < .2; g.rotation.z = ease(q * 2) * Math.PI; });
        letters.forEach((g, i) => { const q = (s.t * (.22 + (i % 3) * .05) + i / 18) % 1, a = i * 2.4 + s.t * 1.5 + q * 4, pull = u >= 0 ? ease(seg(u, .4, .8)) : 0; g.visible = s.o > .5 && shut < .5; const r = (.4 + q * 1.5) * (1 - pull); g.position.set(Math.cos(a) * r, lerp(.4 + q * 4.2, .2, pull), Math.sin(a) * r); g.rotation.y = s.t * 2 + i; g.scale.setScalar(Math.sin(q * Math.PI) + .2); });
        if (s.cue(.3)) beep(900, 120, .8, 'sine', .15);
        if (s.cue(.68)) { s.burst(0, .5, 0, ['#d8c0ff', '#8a5cff', '#ffffff'], 40, 4, 6); s.shock(0, .4, 0, '#b88aff', 2.5); }
        if (s.cue(.91)) { s.burst(0, .5, 0, ['#f4ecd8', '#ffffff', '#c8a85a'], 70, 7, 3, { g: 4, size: .2 }); quake(.35); beep(120, 40, .3, 'sawtooth', .22); }
      },
      ride(u) { const up = seg(u, 0, .42), dive = seg(u, .42, .76), flip = ease(seg(u, .2, .55)) * Math.PI; return { dy: dive > 0 ? lerp(2.8, -1.8, dive * dive) : up * (2 - up) * 2.8, flip, spin: ease(u) * 5, scale: 1 - ease(dive) * .55, hide: u > .76 }; }
    };
  });

  /* ---------- 10. the lighthouse: go to sea in a bottle ---------- */
  add('lighthouse', { name: 'Message in a Bottle', hint: 'Post yourself to the next ship', radius: 1.7, seconds: 3.2, color: '#fff2a8', wide: .6 }, s => {
    const bz = -2.2;
    const sea = s.node([0, 0, bz]);
    [['#1c5a8a', 2.9, 1.5, .035], ['#2a7aaa', 2.5, 1.15, .055], ['#4aa0c8', 1.9, .8, .075]].forEach(([c, rx, rz, h]) => s.disc(1, c, h, 1, false, sea).scale.set(rx, rz, 1));
    const crests = Array.from({ length: 16 }, (_, i) => s.part((b, l) => { b.box(0, .12, 0, .62, .24, .28, '#4aa0c8', 'snow'); b.box(.04, .27, 0, .5, .12, .22, '#e8f8ff', 'snow'); }, [0, 0, 0], sea));
    s.part(b => { for (let k = 0; k < 7; k++) b.box(-1.8 + k * .6, .07, (k % 2) * .2 - .1, .8, .12 + (k % 3) * .05, 1.2, '#c8b88a', 'sand', 0, k * .4); }, [0, 0, bz]);
    const bottle = s.node([0, .55, bz]);
    const glass = s.mat('#7affc0', .17), deep = s.mat('#2a9a70', .8);
    const along = (m, z = 0) => { m.rotation.z = Math.PI / 2; return m; };
    along(s.tube(.78, .78, 2.3, glass, [-.15, 0, 0], bottle)); along(s.tube(.3, .76, .6, glass, [1.3, 0, 0], bottle)); along(s.tube(.3, .3, .55, glass, [1.87, 0, 0], bottle));
    const end = s.mesh(new THREE.CircleGeometry(.78, 18), s.mat('#2a9a70', .6), [-1.3, 0, 0], bottle); end.rotation.y = Math.PI / 2;
    for (const [x, r] of [[-1.3, .78], [1, .78], [2.14, .32]]) { const ring = s.mesh(new THREE.TorusGeometry(r, .06, 4, 20), deep, [x, 0, 0], bottle); ring.rotation.y = Math.PI / 2; }
    s.part((b, l) => { l.box(-.3, .62, .5, 1.6, .07, .06, '#e8fff4'); l.box(.75, .62, .5, .2, .07, .06, '#e8fff4'); l.box(-.5, -.3, .74, .8, .05, .05, '#c8ffe8'); b.box(-.6, -.55, -.1, 1, .18, .18, '#f4ecd8', 'cloth', 0, .4); b.box(-.6, -.55, -.1, .1, .22, .22, '#d8403a', 'cloth', 0, .4); }, [0, 0, 0], bottle);
    const cork = s.part(b => { b.box(0, 0, 0, .4, .46, .46, '#b8865a', 'wood'); b.box(0, 0, 0, .39, .45, .45, '#b8865a', 'wood', .785); b.box(.24, 0, 0, .1, .54, .54, '#8a5a3a', 'wood'); }, [2.2, 0, 0], bottle);
    const lamps = [-1, 1].map(q => { s.part(b => { b.box(0, 1.2, 0, .2, 2.4, .2, '#5a3a22', 'wood'); b.box(0, 2.45, 0, .5, .12, .5, '#2a3040', 'metal'); b.box(0, 3.05, 0, .55, .14, .55, '#c83a3a', 'roof'); b.box(0, .1, 0, .6, .2, .6, '#4a5060', 'stone'); }, [q * 3.2, 0, -1], undefined, true); return s.part((b, l) => l.box(0, 0, 0, .34, .5, .34, '#fff2a8'), [q * 3.2, 2.75, -1]); });
    const path = u => { const p = seg(u, .42, 1), q = p * p; return { x: q * 6.5, y: .55 + hop(seg(p, 0, .5)) * 1.3 + Math.abs(Math.sin(p * 9)) * .5 * p, z: bz - q * 6, roll: p * p * 13 }; };
    return {
      opened() { beep(80, 400, 1.4, 'sawtooth', .1); beep(900, 1700, .12, 'square', .14, .5); },
      update(dt) {
        const o = ease(s.o), u = s.u, p = path(Math.max(0, u));
        sea.visible = s.o > .05; sea.scale.setScalar(Math.max(.05, o));
        crests.forEach((c, i) => { const a = i / 16 * TAU + s.t * .7; c.position.set(Math.cos(a) * 2.55, Math.sin(s.t * 3 + i) * .07, Math.sin(a) * 1.25); c.rotation.y = -a - 1.57; });
        const bob = s.opened ? Math.sin(s.t * 2.6) * .12 * o : 0;
        bottle.position.set(p.x, p.y + (u >= 0 ? 0 : bob + o * .2), p.z); bottle.rotation.set(u >= 0 ? p.roll : s.opened ? Math.sin(s.t * 1.7) * .14 : 0, u >= 0 ? seg(u, .45, .8) * .5 : 0, s.opened ? 0 : -.12);
        if (!s.opened) bottle.position.y = .42;
        bottle.visible = !(u > .97);
        // the cork pops out, then comes back once the passenger is in
        const gone = ease(seg(s.o, .5, .8)), back = u >= 0 ? ease(seg(u, .3, .4)) : 0, k = gone * (1 - back);
        cork.position.set(2.2 + k * .9, hop(gone * (1 - back)) * 1.2 - k * .2, k * .9); cork.rotation.z = k * 2.2;
        lamps.forEach((l, i) => { l.visible = s.opened && Math.sin(s.t * 6 + i * 3.14) > -.3; });
        if (s.cue(.3)) beep(1600, 1500, .1, 'square', .14);
        if (s.cue(.4)) { beep(200, 60, .2, 'square', .2); s.sparks(2.2, .6, bz, ['#fff2a8', '#ffffff'], 14); }
        if (s.cue(.46)) { beep(60, 300, 1.2, 'sawtooth', .18); s.burst(0, .3, bz, ['#ffffff', '#bfe8ff', '#4aa0c8'], 90, 6, 6); quake(.35); }
        if (s.opened && s.o > .5 && s.often(dt, 10)) s.emit((Math.random() - .5) * 5, .2, bz + (Math.random() - .5) * 2.4, '#ffffff', { n: 1, speed: .3, up: .8, g: 3, life: .6, size: .12 });
        if (u > .46 && u < .97 && s.often(dt, 45)) s.emit(p.x, .25, p.z + .2, ['#ffffff', '#bfe8ff', '#4aa0c8'], { n: 3, speed: 2, up: 2.4, g: 8, life: .7, size: .2 });
      },
      ride(u) {
        const p = path(u), inK = ease(seg(u, .02, .3));
        if (u < .3) return { dx: Math.sin(inK * Math.PI) * 2.3 * (1 - inK * .3), dy: hop(inK) * 1.6 + inK * .25, dz: bz * inK, spin: inK * TAU, scale: 1 - inK * .25 };
        return { dx: p.x, dy: p.y - .45 + Math.sin(p.roll) * .1, dz: p.z, spin: seg(u, .42, 1) * 14, flip: Math.sin(p.roll) * .5, scale: .75 - seg(u, .85, 1) * .4, hide: u > .96 };
      }
    };
  });

  /* ---------- 11. the moon: beamed up ---------- */
  add('moon', { name: 'Beamed Up', hint: 'Wave at the saucer. Act like a sample', radius: 1.6, seconds: 3, color: '#8affc8', high: 4, wide: 1.2 }, s => {
    s.part(b => { around(b, 20, 1.8, .08, .58, .16, .3, ['#c8c6d8', '#8a889a'], 'stone'); around(b, 8, 1.05, .05, .5, .06, .12, '#4a4860', 'metal'); b.box(0, .05, 0, .5, .06, .5, '#4a4860', 'metal', 0, .785); });
    const dots = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return s.part((b, l) => l.box(0, 0, 0, .18, .14, .18, i % 2 ? '#8affc8' : '#ffd23d'), [Math.cos(a) * 1.8, .22, Math.sin(a) * 1.8]); });
    s.part(b => { b.box(0, .5, 0, .24, 1, .24, '#8a8a96', 'metal'); for (const q of [-1, 1]) b.box(q * .3, .2, .1, .12, .6, .12, '#8a8a96', 'metal', 0, 0, q * .7); }, [-2.9, 0, -1.8]);
    const dish = s.node([-2.9, 1.15, -1.8]);
    s.part((b, l) => { for (let k = 0; k < 3; k++) around(b, 10, .2 + k * .24, k * .1, .2 + k * .16, .1, .26, k % 2 ? '#c8ccd8' : '#e8ecf8', 'metal'); b.box(0, .4, 0, .06, .8, .06, '#8a8a96', 'metal'); l.box(0, .82, 0, .18, .18, .18, '#ff5a5a'); }, [0, 0, 0], dish);
    const ufo = s.node([0, 4.4, 0]);
    const hull = s.part((b, l) => {
      for (const [r, y, w, h, c] of [[1.55, 0, .66, .22, '#9aa0b8'], [1.15, .18, .66, .24, '#c8ccd8'], [1.15, -.2, .66, .2, '#6a7088'], [.6, .2, .7, .26, '#c8ccd8'], [.55, -.3, .66, .2, '#4a5068']]) around(b, 14, r, y, w * Math.min(1, r), h, .55, c, 'metal');
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; l.box(Math.cos(a) * 1.8, 0, Math.sin(a) * 1.8, .2, .2, .2, ['#8affc8', '#ff5ad8', '#ffd23d'][i % 3]); }
      l.box(0, -.34, 0, .8, .1, .8, '#d8ffe8', 'plain', 0, .785);
    }, [0, 0, 0], ufo);
    s.part((b, l) => { ball(b, 0, .72, 0, .28, '#7aff8a', 'scale'); for (const q of [-1, 1]) { l.box(q * .13, .8, .48, .17, .23, .05, '#14062a', 'plain', 0, 0, q * .5); b.box(q * .2, 1.1, 0, .05, .34, .05, '#7aff8a', 'scale', 0, 0, -q * .4); l.box(q * .28, 1.3, 0, .12, .12, .12, '#ff5ad8'); } }, [0, 0, 0], ufo);
    s.mesh(new THREE.SphereGeometry(.82, 12, 8, 0, TAU, 0, Math.PI / 2), s.mat('#aef0ff', .26), [0, .36, 0], ufo);
    const beamMat = s.mat('#8affc8', .24, true);
    const beam = s.tube(.62, 1.55, 1, beamMat, [0, 2, 0]);
    const pad = s.disc(1.55, '#8affc8', .1, .4, true);
    const hoops = [0, 1, 2, 3].map(() => { const h = s.mesh(new THREE.TorusGeometry(1, .045, 4, 28), s.mat('#d8ffe8', .7, true)); h.rotation.x = Math.PI / 2; return h; });
    return {
      opened() { beep(1400, 200, 1.3, 'sine', .14); beep(200, 900, 1.3, 'triangle', .08); },
      update(dt) {
        const o = ease(s.o), u = s.u, leave = u >= 0 ? seg(u, .72, 1) : 0, q = leave * leave;
        dots.forEach((d, i) => d.visible = s.opened ? (Math.floor(s.t * 9) + i) % 3 > 0 : false);
        dish.rotation.set(s.opened ? .5 : 1.25, s.opened ? s.t * 2.2 : .6, 0);
        ufo.visible = s.opened && u < .985;
        const wob = Math.sin(s.t * 2.2);
        ufo.position.set((1 - o) * 7 + wob * .12 * (u < 0 ? 1 : .4) + q * 8, lerp(9, 4.4, o) + Math.sin(s.t * 3) * .12 + q * 5, -(1 - o) * 4 - q * 9);
        ufo.rotation.set(0, 0, wob * .07 + (1 - o) * .4 - leave * .5); hull.rotation.y += dt * (u >= 0 ? 5 : 1.8); ufo.scale.setScalar(1 - q * .6);
        const on = seg(s.o, .65, .9) * (1 - (u >= 0 ? seg(u, .68, .74) : 0));
        beam.visible = pad.visible = on > 0; beam.scale.set(on, 4.1, on); beam.position.y = 2.1; beamMat.opacity = .22 + Math.sin(s.t * 14) * .05;
        hoops.forEach((h, i) => { const k = (s.t * .55 + i / 4) % 1; h.visible = on > 0; h.position.y = k * 3.9; h.scale.setScalar(lerp(1.5, .65, k) * on); });
        if (s.cue(.05)) beep(300, 1300, 1.9, 'sine', .14);
        if (on > .5 && s.often(dt, 10)) s.emit((Math.random() - .5) * 1.8, .2, (Math.random() - .5) * 1.8, ['#8affc8', '#ffffff'], { n: 1, speed: .1, up: 2.6, g: -1.5, life: 1.1, size: .09 });
        if (s.cue(.72)) { beep(200, 2200, .5, 'square', .14); s.shock(0, 4.4, 0, '#8affc8', 3); }
        if (s.cue(.985)) s.sparks(8, 9, -9, ['#ffffff', '#8affc8'], 40, 12, 6);
      },
      ride(u) { const k = ease(seg(u, .06, .66)); return { dy: k * 3.9 + Math.sin(u * 20) * .1 * k, dx: Math.sin(u * 9) * .25 * k, spin: k * k * 11, flip: Math.sin(u * 8) * .5 * k, scale: 1 - seg(u, .5, .68) * .65, hide: u > .68 }; }
    };
  });

  /* ---------- 12. the blades: surf out on a sword ---------- */
  add('blades', { name: 'Sword Surfing', hint: 'Hop on the old king’s sword and hang ten', radius: 1.7, seconds: 2.8, color: '#8ac8ff', wide: .7 }, s => {
    s.part(b => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.box(Math.cos(a) * 2.5, .09, Math.sin(a) * 2.5, .9, .18, .5, i % 2 ? '#4a3a48' : '#5a4454', 'crack', 0, -a - 1.57); } });
    const sword = s.node([0, .12, 0]);
    const model = bright => s.part((b, l) => {
      const steel = bright ? '#c8d8f8' : '#7a6a64', edge = bright ? '#ffffff' : '#9a8478', gold = bright ? '#ffd86a' : '#7a6440';
      b.box(0, 0, -.6, 1, .16, 3.4, steel, bright ? 'metal' : 'crack'); for (const q of [-1, 1]) b.box(q * .53, 0, -.6, .1, .1, 3.4, edge, 'metal');
      for (let k = 0; k < 3; k++) b.box(0, 0, -2.45 - k * .28, .82 - k * .28, .14, .3, steel, 'metal'); b.box(0, 0, -3.2, .14, .1, .24, edge, 'metal');
      b.box(0, .02, 1.22, 2.3, .26, .34, gold, 'metal'); for (const q of [-1, 1]) { b.box(q * 1.22, .02, 1.06, .3, .28, .5, gold, 'metal', 0, q * .5); }
      b.box(0, 0, 1.85, .3, .26, .95, '#4a2a2a', 'cloth'); for (let k = 0; k < 4; k++) b.box(0, 0, 1.55 + k * .22, .34, .3, .06, gold, 'metal'); ball(b, 0, .02, 2.48, .22, gold, 'metal');
      (bright ? l : b).box(0, .16, 1.22, .28, .08, .28, bright ? '#ff3a6a' : '#5a2a34', 'plain', 0, .785);
      if (bright) for (let k = 0; k < 6; k++) { l.box(0, .09, -2 + k * .5, .12, .02, .3, '#8ac8ff'); l.box(k % 2 ? .14 : -.14, .09, -2 + k * .5, .2, .02, .07, '#8ac8ff'); }
      else for (let k = 0; k < 7; k++) b.box((k % 3 - 1) * .3, .09, -2 + k * .46, .24, .02, .18, k % 2 ? '#8a4a2a' : '#4a6a3a', 'leaf', 0, k);
    }, [0, 0, 0], sword);
    const rusty = model(false), shining = model(true);
    const glow = s.disc(1, '#8ac8ff', .06, .35, true); glow.scale.set(1.1, 3.1, 1); glow.position.z = -.3;
    const bolt = Array.from({ length: 9 }, () => s.part((b, l) => l.box(0, 0, 0, .16, 1.15, .16, '#e8f8ff')));
    const path = u => {
      const back = hop(seg(u, .14, .4)), p = seg(u, .36, 1), q = p * p;
      return { x: Math.sin(p * 7.5) * 1.8 * p, y: .3 + seg(u, 0, .14) * .2 + q * 5.5 + Math.sin(p * 11) * .2 * p, z: back * .8 - q * 11 - p, pitch: ease(seg(u, .3, .6)) * .28 - back * .1, bank: -Math.cos(p * 7.5) * .45 * p, yaw: -Math.cos(p * 7.5) * .28 * p };
    };
    return {
      opened() { beep(1800, 90, .45, 'sawtooth', .2); beep(400, 800, 1.2, 'sine', .1, .3); },
      update(dt) {
        const o = s.o, u = s.u, lit = s.opened && o > .12;
        rusty.visible = !lit; shining.visible = lit;
        const p = path(Math.max(0, u));
        if (u >= 0) { sword.position.set(p.x, p.y, p.z); sword.rotation.set(p.pitch, p.yaw, p.bank); }
        else { const lift = ease(seg(o, .3, 1)); sword.position.set(0, .12 + lift * .2 + (s.opened ? Math.sin(s.t * 3) * .05 * lift : 0), 0); sword.rotation.set(0, 0, s.opened ? Math.sin(s.t * 2) * .05 : .03); }
        sword.visible = !(u > .98);
        glow.visible = lit && u < .4; glow.material.opacity = .25 + Math.sin(s.t * 8) * .1;
        const strike = s.opened && s.age < .7 && Math.sin(s.age * 60) > -.4;
        bolt.forEach((g, i) => { g.visible = strike; if (strike) { g.position.set((i ? Math.sin(i * 7 + Math.floor(s.age * 20)) * .4 : 0), .7 + i * 1, -.5); g.rotation.z = (i % 2 ? .55 : -.55); } });
        if (s.cue(.36)) { beep(200, 1600, .7, 'sawtooth', .16); s.shock(0, .5, 0, '#8ac8ff', 3); quake(.35); }
        if (lit && u < 0 && s.often(dt, 16)) s.emit((Math.random() - .5) * 1.4, .15, (Math.random() - .5) * 4, ['#8ac8ff', '#ffffff'], { n: 1, speed: .3, up: 1.6, g: -.5, life: .7, size: .09 });
        if (u > .36 && u < .98 && s.often(dt, 50)) s.emit(p.x, p.y, p.z + 1.6, ['#8ac8ff', '#ffffff', '#ffd86a'], { n: 3, speed: 1.4, up: .6, g: 2, life: .6, size: .16 });
      },
      ride(u) { const p = path(u), on = ease(seg(u, 0, .14)); return { dx: p.x * on - Math.sin(p.bank) * .15, dy: lerp(0, p.y + .1, on) + hop(on) * .8, dz: (p.z + .2) * on, spin: on * 1.35 + p.yaw, flip: -p.pitch * .5, scale: 1 - seg(u, .88, 1) * .6, hide: u > .97 }; }
    };
  });

  /* ---------- 13. the walking mountain: catapult up to it ---------- */
  add('titanwalk', { name: 'The Catapult', hint: 'Sit in the spoon. Aim for the mountain', radius: 1.5, seconds: 2.8, color: '#ffb02e', wide: .55 }, s => {
    const pz = -2, len = 2;                                              // pivot and arm length; the spoon rests on the centre
    const aim = .85, deck = s.node(); deck.rotation.y = -aim;            // aimed north-east, so the swing is seen side on
    s.part(b => {
      for (const q of [-1, 1]) {
        b.box(q * 1.15, .25, pz, .34, .34, 3, '#6a4828', 'bark'); b.box(q * 1.15, .9, pz, .28, 1.3, .34, '#8a5a32', 'wood'); b.box(q * 1.15, .8, pz - .55, .2, 1.4, .24, '#8a5a32', 'wood', .7);
        for (const z of [pz - 1.2, pz + 1]) { for (const rx of [0, .785]) b.box(q * 1.45, .45, z, .22, .82, .82, '#5a3a22', 'wood', rx); b.box(q * 1.6, .45, z, .1, .24, .24, '#8a8a96', 'metal'); }
      }
      b.box(0, .25, pz - 1.3, 2.4, .26, .3, '#6a4828', 'bark'); b.box(0, 1.5, pz, 2.9, .22, .22, '#4a4450', 'metal');
    }, undefined, deck);
    const winch = s.node([0, .65, pz - .9], deck);
    s.part(b => { b.box(0, 0, 0, 2.6, .3, .3, '#a8743c', 'wood'); b.box(0, 0, 0, .9, .44, .44, '#c8b08a', 'cloth'); for (const q of [-1, 1]) for (const a of [0, 1.57]) b.box(q * 1.42, 0, 0, .1, .9, .12, '#8a8a96', 'metal', a); }, [0, 0, 0], winch);
    const arm = s.node([0, .25, pz], deck);
    s.part(b => {
      b.box(0, .02, len / 2 - .3, .34, .2, len - .1, '#a8743c', 'wood'); b.box(0, .02, -.65, .4, .24, .9, '#a8743c', 'wood'); b.box(0, -.05, -1.05, .8, .5, .6, '#5a5464', 'stone');
      b.box(0, -.08, len, 1.1, .12, 1.1, '#8a5a32', 'wood'); for (const q of [-1, 1]) { b.box(q * .56, .05, len, .14, .24, 1.14, '#8a5a32', 'wood'); b.box(0, .05, len + q * .56, 1, .24, .14, '#8a5a32', 'wood'); }
      b.box(0, -.01, len, .78, .03, .78, '#c8483a', 'cloth'); for (const z of [.4, 1.2]) b.box(0, .14, z, .4, .06, .1, '#4a4450', 'metal');
    }, [0, 0, 0], arm);
    const ropes = [-1, 1].map(q => s.part(b => { b.box(q * .55, .4, -.35, .09, .09, 1.5, '#c8b08a', 'cloth', .38, q * .5); b.box(q * .9, .14, .2, .18, .2, .18, '#5a3a22', 'wood'); }, undefined, deck));
    s.part(b => { b.box(0, 2, 0, .16, 4, .16, '#8a5a32', 'wood'); ball(b, 0, 4.1, 0, .14, '#ffd23d', 'metal'); }, [-2.4, 0, pz - .6], undefined, true);
    const flag = s.node([-2.32, 3.5, pz - .6]);
    const cloth = [0, 1, 2, 3, 4].map(i => s.part(b => { b.box(.16, 0, 0, .33, .9 - i * .08, .06, i % 2 ? '#ffd23d' : '#d8483a', 'cloth'); }, [i * .32, 0, 0], flag));
    const tip = u => {                                                   // arm angle over the ride
      if (u < .24) return -.03 * hop(seg(u, 0, .24));
      if (u < .4) return seg(u, .24, .4) ** 2 * 1.75;
      return 1.75 + Math.sin((u - .4) * 45) * .14 * Math.exp(-(u - .4) * 9);
    };
    const spoon = a => ({ y: .25 + Math.sin(a) * len, z: pz + Math.cos(a) * len });
    const rest = spoon(0);
    return {
      opened() { [0, .15, .3, .45, .6].forEach(d => beep(180, 120, .08, 'square', .12, d)); },
      update(dt) {
        const o = s.o, u = s.u;
        ropes.forEach((r, i) => { r.visible = !(s.opened && o > .35); });
        winch.rotation.x += dt * (s.opened && u < 0 ? (o < 1 ? 9 : 1) : u >= .24 && u < .4 ? -30 : 0);
        arm.rotation.x = -(u >= 0 ? tip(u) : s.opened ? Math.sin(s.t * 14) * .012 * o : 0);
        flag.visible = s.opened; flag.scale.x = Math.max(.05, ease(seg(o, .2, .8)));
        cloth.forEach((c, i) => { c.position.z = Math.sin(s.t * 7 - i * .9) * .08 * i; c.rotation.y = Math.cos(s.t * 7 - i * .9) * .35; });
        if (s.cue(.02)) beep(90, 160, .6, 'sawtooth', .14);
        if (s.cue(.26)) beep(150, 900, .35, 'sawtooth', .2);
        if (s.cue(.4)) { quake(.5); beep(100, 40, .3, 'square', .22); beep(500, 1400, .9, 'sine', .14, .08); s.burst(-pz * Math.sin(aim), 2.3, pz * Math.cos(aim), ['#c8b08a', '#8a5a32', '#ffffff'], 40, 5, 4); s.shock(-pz * Math.sin(aim), .3, pz * Math.cos(aim), '#ffb02e', 3); }
        if (u > .42 && u < .95 && s.often(dt, 30)) { const p = fly(u); s.emit(p.x * Math.cos(aim) - p.z * Math.sin(aim), p.y, p.x * Math.sin(aim) + p.z * Math.cos(aim), ['#ffffff', '#ffd23d'], { n: 1, speed: .2, up: 0, g: 0, life: .5, size: .14 }); }
      },
      ride: u => ride(u)
    };
    function fly(u) {
      const off = spoon(1.75), p = seg(u, .4, 1);        // lets go when the arm hits its stop
      return { x: -p * .6, y: off.y + p * 9.5 - p * p * 6, z: off.z - p * 12 };
    }
    function ride(u) {
      const on = ease(seg(u, 0, .1));
      if (u < .4) { const p = spoon(tip(u)), d = p.z - rest.z; return { dx: -d * Math.sin(aim), dy: p.y - rest.y + on * .12, dz: d * Math.cos(aim), spin: -aim * on, flip: -tip(u) * .6 }; }
      const p = fly(u), flip = seg(u, .4, 1) * TAU * 3;
      const d = p.z - rest.z;
      return { dx: p.x * Math.cos(aim) - d * Math.sin(aim), dy: roll(p.y - rest.y + .12, flip), dz: p.x * Math.sin(aim) + d * Math.cos(aim), flip: flip - 1.05, spin: -aim + seg(u, .4, 1) * 3, scale: 1 - seg(u, .7, 1) * .75, hide: u > .97 };
    }
  });

  /* ---------- 14. the chocolate works: cannonball into the vat ---------- */
  add('choco', { name: 'The Big Dunk', hint: 'Cannonball into the chocolate vat!', radius: 2, seconds: 2.8, color: '#ffb86a', wide: 1 }, s => {
    s.part(b => { around(b, 20, 2.12, .18, .68, .36, .36, '#c8ccd8', 'metal'); around(b, 20, 2.34, .08, .5, .14, .2, '#8a8a96', 'metal'); around(b, 12, 2.12, .39, .12, .1, .12, '#ffd23d', 'metal'); });
    const pool = s.node();
    [['#6a3418', 1.98, .035], ['#8a4a26', 1.5, .05], ['#5a2a12', .95, .065], ['#3a1808', .45, .08]].forEach(([c, r, h]) => s.disc(r, c, h, 1, false, pool));
    const swirl = s.part(b => { for (let arm = 0; arm < 3; arm++) for (let k = 0; k < 10; k++) { const r = .3 + k * .16, a = arm / 3 * TAU + k * .34; b.box(Math.cos(a) * r, .095, Math.sin(a) * r, .1 + k * .025, .02, .1, k % 2 ? '#c87a4a' : '#f0d0b0', 'plain', 0, -a - 1.25); } }, [0, 0, 0], pool);
    const bubbles = Array.from({ length: 7 }, () => s.part(b => { ball(b, 0, 0, 0, .14, '#8a4a26'); b.box(-.06, .12, .1, .07, .05, .05, '#f0d0b0'); }, [0, 0, 0], pool));
    const lid = s.node([0, .4, -2.1]);                                   // hatch, hinged on the far side
    s.part(b => {
      for (let k = -6; k <= 6; k++) { const z = k * .3, w = 2 * Math.sqrt(Math.max(0, 2 * 2 - z * z)); b.box(0, 0, 2.1 + z, w, .14, .31, k % 2 ? '#9aa0ac' : '#b8bcc8', 'metal'); }
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; b.box(Math.cos(a) * 1.72, .11, 2.1 + Math.sin(a) * 1.72, .16, .1, .16, '#ffd23d', 'metal'); }
      around({ box: (x, y, z, ...r) => b.box(x, y, z + 2.1, ...r) }, 10, .62, .16, .42, .12, .14, '#e83a4a', 'metal'); for (const a of [0, 1.05, 2.1]) b.box(0, .15, 2.1, 1.25, .08, .12, '#e83a4a', 'metal', 0, a);
      for (let k = -6; k <= 6; k += 1) { const z = k * .3, w = 2 * Math.sqrt(Math.max(0, 2 * 2 - z * z)); b.box(0, -.09, 2.1 + z, w * .94, .05, .3, k % 3 ? '#8a8e9a' : '#6a6e7a', 'metal'); }
      for (let i = 0; i < 9; i++) { const x = -1.4 + i * .35, len = .4 + (i * 7 % 5) * .22; b.box(x, -.13, 3.3 - len / 2 - Math.abs(x) * .4, .22, .04, len, '#7a4022', 'cloth'); }
    }, [0, 0, 0], lid);
    const falls = [-1, 1].map(q => {
      s.part(b => { b.box(0, 1.6, 0, .6, 3.2, .6, '#c8ccd8', 'metal'); for (const y of [.2, 1.5, 2.9]) b.box(0, y, 0, .8, .22, .8, '#8a8a96', 'metal'); b.box(-q * .55, 2.9, .1, 1, .46, .46, '#c8ccd8', 'metal'); b.box(-q * 1.05, 2.9, .1, .16, .62, .62, '#ffd23d', 'metal'); ball(b, 0, 3.5, 0, .4, q > 0 ? '#e83a4a' : '#5ad8ff', 'cloth'); }, [q * 2.95, 0, -1.1], undefined, true);
      const g = s.node([q * 1.82, 0, -1]);
      s.part(b => { b.box(0, 1.35, 0, .3, 2.7, .3, '#7a4022', 'cloth'); b.box(0, 1.35, 0, .2, 2.72, .2, '#8a4a26', 'cloth', 0, .785); }, [0, 0, 0], g);
      const drops = [0, 1, 2].map(() => s.part(b => b.box(0, 0, 0, .38, .3, .38, '#c87a4a', 'cloth'), [0, 0, 0], g));
      return { g, drops };
    });
    const rise = u => u < .2 ? 0 : u < .68 ? Math.sin(seg(u, .2, .68) * Math.PI * .62) / Math.sin(Math.PI * .5) * 3.8 : lerp(3.5, -1.8, seg(u, .68, .82) ** 1.6);
    return {
      opened() { beep(90, 220, .9, 'sawtooth', .16); beep(200, 60, .25, 'square', .18, 1); },
      update(dt) {
        const o = ease(seg(s.o, .05, .8)), u = s.u;
        lid.rotation.x = -o * 2.3; lid.position.y = .4 + o * .1;
        pool.visible = s.opened; swirl.rotation.y += dt * (u > .75 ? 6 : .9);
        bubbles.forEach((b, i) => { const q = (s.t * .7 + i * .37) % 1, a = i * 2.3 + Math.floor(s.t * .7 + i * .37) * 1.9; b.position.set(Math.cos(a) * (.4 + i % 3 * .5), .05 + q * .1, Math.sin(a) * (.4 + i % 3 * .5)); b.scale.setScalar(Math.max(.01, q < .85 ? q * 1.5 : 0)); });
        falls.forEach((f, i) => { f.g.visible = s.o > .5; f.g.scale.x = f.g.scale.z = seg(s.o, .5, .8) * (1 + Math.sin(s.t * 12 + i) * .08); f.drops.forEach((d, k) => d.position.y = 2.7 * (1 - (s.t * 1.3 + k / 3 + i * .2) % 1)); if (f.g.visible && s.often(dt, 8)) s.emit((i ? 1 : -1) * 1.82, .2, -1, ['#8a4a26', '#c87a4a'], { n: 3, speed: 1.6, up: 1.6, g: 8, life: .5, size: .14 }); });
        if (s.cue(.2)) beep(250, 800, .5, 'square', .12);
        if (s.cue(.76)) { s.burst(0, .3, 0, ['#8a4a26', '#5a2a12', '#c87a4a', '#f0d0b0'], 130, 6, 9, { g: 12, size: .28 }); s.shock(0, .2, 0, '#c87a4a', 3.4); quake(.55); beep(160, 40, .5, 'sawtooth', .22); beep(600, 1200, .2, 'sine', .14, .25); }
      },
      ride(u) { const flip = ease(seg(u, .28, .66)) * TAU * 2, tuck = seg(u, .25, .35) - seg(u, .7, .76); return { dy: u < .68 ? roll(rise(u), flip) - hop(seg(u, .06, .2)) * .12 : rise(u), flip: u < .68 ? flip : 0, spin: u * 4, scale: 1 - tuck * .15, hide: u > .8 }; }
    };
  });

  /* ---------- 15. the frozen charge: toboggan over the ramp ---------- */
  add('charge', { name: 'The Toboggan', hint: 'Board the general’s sled. No brakes!', radius: 1.5, seconds: 3, color: '#bfe8ff', wide: .65 }, s => {
    const sled = s.node();
    s.part((b, l) => {                                                   // points north
      for (const q of [-1, 1]) {
        b.box(q * .62, .09, .1, .14, .14, 2.3, '#c8ccd8', 'metal'); for (const [y, z, a] of [[.2, -1.16, .7], [.45, -1.3, 1.35], [.66, -1.18, 2.4]]) b.box(q * .62, y, z, .14, .14, .34, '#c8ccd8', 'metal', a);
        for (const z of [-.6, .1, .8]) b.box(q * .6, .22, z, .12, .22, .14, '#6a4828', 'wood');
        b.box(q * .64, .5, .55, .1, .1, 1.2, '#8a5a32', 'wood'); b.box(q * .64, .4, 1.1, .1, .3, .1, '#8a5a32', 'wood');
      }
      for (let k = 0; k < 8; k++) b.box(0, .34, -.82 + k * .27, 1.36, .1, .25, k % 2 ? '#a8743c' : '#8a5a32', 'wood');
      b.box(0, .62, -1.14, 1.3, .2, .16, '#c8283a', 'cloth'); b.box(0, .63, -1.04, .34, .26, .06, '#ffd23d', 'metal', 0, 0, .785);
      b.box(0, 1, 1.2, .08, 1.3, .08, '#8a5a32', 'wood');
    }, [0, 0, 0], sled);
    const flag = s.part(b => { b.box(0, 0, .26, .05, .46, .5, '#2a4ab8', 'cloth'); b.box(0, 0, .6, .05, .26, .2, '#2a4ab8', 'cloth'); b.box(0, 0, .26, .07, .14, .14, '#ffffff', 'snow', .785); }, [0, 1.4, 1.2], sled);
    const ice = s.node(), mat = s.mat('#bfe8ff', .55), white = s.mat('#ffffff', .8);
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const shards = [[-1.05, .5, -.8, .6, 1.1, .7], [1.05, .65, -.6, .55, 1.4, .6], [-1, .4, .6, .5, .9, .8], [1.02, .35, .9, .6, .7, .6], [0, .45, -1.55, 1.2, 1, .5], [-.85, .25, 1.4, .4, .5, .4], [.6, .2, 1.55, .5, .4, .4]].map(([x, y, z, w, h, d], i) => { const m = s.mesh(cube, i % 3 ? mat : white, [x, y, z], ice); m.scale.set(w, h, d); m.rotation.set(i * .3, i * .9, x * .2); return m; });
    const ramp = s.node([0, 0, -2.2]);
    s.part(b => {
      for (let k = 0; k < 10; k++) { const h = .04 + (k / 9) ** 2 * 1.9; b.box(0, h / 2, -k * .34, 2, h, .35, k % 2 ? '#e8f4ff' : '#ffffff', 'snow'); for (const q of [-1, 1]) b.box(q * 1.08, h / 2 + .06, -k * .34, .18, h + .06, .35, '#a8d0f0', 'snow'); }
    }, [0, 0, 0], ramp);
    const posts = [-1, 1].flatMap(q => [[q * 1.9, -.9], [q * 1.9, -3.4]].map(([x, z], i) => { const g = s.node([x, 0, z]); s.part(b => { b.box(0, .75, 0, .12, 1.5, .12, '#5a4a3a', 'wood'); b.box(q * .3, 1.3, 0, .5, .34, .05, i ? '#2a4ab8' : '#c8283a', 'cloth'); }, [0, 0, 0], g, true); return g; }));
    const path = u => {
      const wind = hop(seg(u, .14, .36)), run = seg(u, .34, .62), air = seg(u, .62, 1), lip = -5.1, high = 2;
      if (u < .62) { const z = wind * .7 + lerp(0, lip, run * run); return { y: z < -2.2 ? ((-2.2 - z) / 2.9) ** 2 * high : 0, z, x: 0, pitch: z < -2.2 ? (-2.2 - z) / 2.9 * .65 : 0, yaw: 0 }; }
      return { y: high + air * 7 - air * air * 4.5, z: lip - air * 9, x: Math.sin(air * 3) * 1.2, pitch: .65 - air * .9, yaw: ease(seg(air, 0, .6)) * TAU };
    };
    return {
      opened() { beep(2200, 300, .25, 'square', .16); beep(1500, 200, .3, 'triangle', .14, .08); },
      update(dt) {
        const o = s.o, u = s.u, crack = seg(o, .1, .55), p = path(Math.max(0, u));
        shards.forEach((m, i) => { const h = m.userData.home ??= m.position.clone(); m.visible = !s.opened || crack < 1; m.position.set(h.x * (1 + crack * 1.6), h.y + hop(crack) * 1.4 * (i % 2 + .5) - crack * h.y, h.z * (1 + crack)); if (s.opened) m.rotation.x += dt * 6 * (1 - crack); });
        ramp.visible = s.o > .3; ramp.scale.y = Math.max(.01, pop(seg(o, .3, .9)));
        posts.forEach((g, i) => { g.visible = s.o > .35; g.scale.y = Math.max(.01, pop(seg(o, .35 + i * .08, .75 + i * .08))); });
        sled.position.set(p.x, p.y + (s.opened && u < 0 ? Math.abs(Math.sin(s.t * 3)) * .04 : 0), p.z); sled.rotation.set(p.pitch, p.yaw, 0); sled.visible = !(u > .98);
        flag.rotation.y = Math.sin(s.t * (u > .34 ? 30 : 4)) * .3;
        if (s.cue(.1)) s.burst(0, .5, 0, ['#ffffff', '#bfe8ff'], 14, 3, 2);
        if (s.cue(.34)) beep(300, 1200, 1, 'sawtooth', .13);
        if (s.cue(.62)) { beep(600, 1600, .4, 'square', .12); s.shock(0, 2.2, -5.1, '#ffffff', 3); s.burst(0, 2, -5.1, ['#ffffff', '#bfe8ff'], 50, 6, 4); quake(.3); }
        if (s.opened && crack > 0 && crack < .5 && s.often(dt, 40)) s.burst(0, .5, 0, ['#ffffff', '#bfe8ff'], 6, 5, 4, { g: 10 });
        if (u > .34 && u < .9 && s.often(dt, 50)) s.emit(p.x, p.y + .15, p.z + 1.1, ['#ffffff', '#e8f4ff'], { n: 3, speed: 2.4, up: 2, g: 6, life: .6, size: .2 });
      },
      ride(u) { const p = path(u), on = ease(seg(u, 0, .13)); return { dx: p.x, dy: p.y + on * .4 + hop(on) * .8, dz: p.z + .2 * on, spin: p.yaw, flip: -p.pitch * .6, scale: 1 - seg(u, .84, 1) * .65, hide: u > .97 }; }
    };
  });

  /* ---------- 16. the hoard: a baby dragon gives you a lift ---------- */
  add('hoard', { name: 'Dragon Airlift', hint: 'The egg hatched. You look like its mum', radius: 1.7, seconds: 3.2, color: '#ffd84a', wide: .6 }, s => {
    const ez = -2.3;
    s.part((b, l) => {                                                   // the nest of coins
      for (let i = 0; i < 70; i++) { const a = i * 2.4, r = .5 + (i % 9) * .1; b.box(Math.cos(a) * r * 1.2, .06 + (i % 4) * .05 + (r > 1 ? .08 : 0), ez + Math.sin(a) * r, .26, .08, .26, i % 3 ? '#ffd84a' : '#d8a02a', 'metal', 0, a); }
      for (let i = 0; i < 22; i++) { const a = i * 2.4 + 1, r = 1.5 + (i % 5) * .12; b.box(Math.cos(a) * r, .035, Math.sin(a) * r, .24, .05, .24, i % 2 ? '#ffd84a' : '#e8b83a', 'metal', 0, a); }
      for (const [x, c] of [[-1.5, '#ff3a6a'], [1.55, '#3ad8ff'], [1.1, '#8aff8a']]) l.box(x, .28, ez + .4, .26, .3, .26, c, 'plain', 0, .785, .5);
    });
    const shellColor = '#8a3a8a', spot = '#ff8ad8';
    const bottom = s.node([0, .15, ez]);
    s.part(b => { b.box(0, .28, 0, 1.2, .5, 1.2, shellColor, 'scale'); b.box(0, .28, 0, 1.19, .49, 1.19, shellColor, 'scale', 0, .785); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.box(Math.cos(a) * .72, .6 + (i % 2) * .1, Math.sin(a) * .72, .4, .3, .14, shellColor, 'scale', 0, -a - 1.57); } b.box(.3, .3, .66, .24, .24, .08, spot, 'plain', 0, .4, .785); b.box(-.5, .2, .5, .18, .18, .08, spot, 'plain', 0, -.8, .785); }, [0, 0, 0], bottom);
    const tops = [-1, 1].map(q => { const g = s.node([q * .1, .85, ez]); s.part(b => { b.box(q * .3, .22, 0, .62, .46, 1.24, shellColor, 'scale'); b.box(q * .24, .58, 0, .48, .34, .92, shellColor, 'scale'); b.box(q * .15, .84, 0, .32, .26, .6, shellColor, 'scale'); b.box(q * .4, .35, .64, .2, .2, .06, spot, 'plain', 0, 0, .785); b.box(q * .2, .7, .48, .14, .14, .06, spot, 'plain', 0, 0, .785); }, [0, 0, 0], g); return g; });
    const crack = s.part((b, l) => { for (let k = 0; k < 7; k++) l.box(-.5 + k * .17, (k % 2) * .12, 0, .2, .06, .04, '#ffd23d', 'plain', 0, 0, k % 2 ? -.7 : .7); }, [0, .9, ez + .68]);
    const drake = s.node([0, 2.4, 0]);                                   // faces north, like the passenger
    const red = '#d8402a', belly = '#ffc86a';
    s.part((b, l) => {
      b.box(0, 0, .1, .8, .7, 1, red, 'scale'); b.box(0, -.3, .1, .6, .2, .85, belly, 'scale');
      b.box(0, .42, -.45, .4, .6, .4, red, 'scale', -.4); b.box(0, .86, -.78, .82, .66, .7, red, 'scale'); b.box(0, .72, -1.24, .56, .34, .4, red, 'scale');
      for (const q of [-1, 1]) {
        // one eye each side, wrapped round the front corner of the head
        l.box(q * .3, 1.02, -1.07, .2, .25, .18, '#fff6c8'); l.box(q * .27, 1, -1.17, .09, .16, .03, '#14060a'); l.box(q * .41, 1, -1.09, .03, .16, .09, '#14060a'); b.box(q * .3, 1.19, -1.07, .26, .08, .22, '#8a2418', 'scale', 0, 0, q * .18);
        b.box(q * .26, 1.34, -.6, .14, .42, .14, '#fff0d0', 'bone', .5, 0, -q * .3); b.box(q * .15, .8, -1.45, .09, .09, .05, '#3a0a06');
        b.box(q * .36, -.5, -.15, .22, .5, .26, red, 'scale'); b.box(q * .36, -.78, -.22, .3, .14, .36, '#8a2418', 'scale'); for (const e of [-.09, .09]) b.box(q * .36 + e, -.82, -.44, .07, .08, .14, '#fff0d0', 'bone');
      }
      for (let k = 0; k < 4; k++) b.box(0, .46 - k * .02, -.2 + k * .26, .1, .24, .16, '#ffd23d', 'bone', .4);
    }, [0, 0, 0], drake);
    const tail = [0, 1, 2, 3].map(i => s.part(b => { const w = .36 - i * .07; b.box(0, 0, 0, w, w, .42, red, 'scale'); if (i === 3) b.box(0, 0, .28, .42, .08, .34, '#ffd23d', 'bone', 0, .785); }, [0, 0, .75 + i * .34], drake));
    const wings = [-1, 1].map(q => { const g = s.node([q * .38, .3, .1], drake); s.part(b => { b.box(q * .55, .06, -.22, 1.1, .1, .12, '#8a2418', 'bone'); b.box(q * 1.45, .06, -.1, .8, .09, .1, '#8a2418', 'bone', 0, q * -.3); for (let k = 0; k < 4; k++) b.box(q * (.25 + k * .42), .02, .3 - k * .04, .43, .05, 1 - k * .16, k % 2 ? '#ff8a4a' : '#ffc06a', 'cloth'); }, [0, 0, 0], g); return g; });
    const path = u => {
      const p = seg(u, .28, 1), q = p * p;
      return { x: q * 4.5 + p * .8 + Math.sin(p * 8) * .5 * p, y: p * 2 + q * 4.6 + Math.sin(p * 17) * .35 * p, z: -q * 6 - p };
    };
    return {
      openTime: 1.7,
      opened() { beep(2000, 300, .12, 'square', .14); beep(1800, 250, .12, 'square', .14, .3); beep(500, 1100, .3, 'triangle', .16, .8); beep(1100, 800, .25, 'triangle', .14, 1.1); },
      update(dt) {
        const o = s.o, u = s.u, split = ease(seg(o, .3, .6)), born = ease(seg(o, .4, 1));
        crack.visible = s.opened && split < .05;
        tops.forEach((g, i) => { const q = i ? 1 : -1; g.position.set(q * (.1 + split * 1.5), .85 + hop(split) * 1.1 - split * .55, ez); g.rotation.z = -q * split * 2; });
        bottom.rotation.z = s.opened && o < .3 ? Math.sin(s.t * 34) * .14 : !s.opened ? Math.max(0, Math.sin(s.t * 1.3) - .85) * Math.sin(s.t * 30) * .5 : 0;
        if (split < .05) tops.forEach(g => g.rotation.z += bottom.rotation.z);
        drake.visible = s.opened && o > .38 && !(u > .97);
        const flap = Math.sin(s.t * (u >= .28 ? 18 : 10));
        const p = path(Math.max(0, u)), swoop = u >= 0 ? ease(seg(u, 0, .26)) : 0;
        const idleY = lerp(.8, 2.6, born) + Math.sin(s.t * 2.5) * .18, idleZ = lerp(ez, -.3, born);
        if (u >= 0) drake.position.set(p.x, lerp(idleY, p.y + 1.85, swoop) - hop(seg(u, .24, .34)) * .15, lerp(idleZ, p.z, swoop));
        else drake.position.set(Math.sin(s.t * 1.4) * .25 * born, idleY, idleZ);
        drake.scale.setScalar(Math.max(.05, pop(seg(o, .38, .8)))); drake.rotation.set(u > .28 ? -.12 - flap * .08 : 0, u >= 0 ? lerp(Math.PI, -.9, ease(seg(u, .02, .3))) : Math.PI + Math.sin(s.t * .9) * .35, u > .28 ? Math.sin(u * 14) * .18 : 0);
        wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * flap * .7);
        tail.forEach((g, i) => { g.position.x = Math.sin(s.t * 6 - i) * .08 * (i + 1); g.position.y = -i * .06; });
        if (s.cue(.27)) { beep(800, 1600, .2, 'triangle', .16); s.sparks(0, 1.4, 0, ['#ffd84a', '#ffffff'], 18); }
        if (s.cue(.55)) { beep(150, 500, .5, 'sawtooth', .16); quake(.2); s.burst(p.x, p.y + 2.6, p.z - 1.6, ['#ff5a1f', '#ffb02e', '#ffe08a'], 50, 3, 1, { g: -2 }); }
        if (s.opened && o < .7 && s.often(dt, 20)) s.burst(0, 1.2, ez, ['#8a3a8a', '#ff8ad8', '#ffd84a'], 3, 3, 4, { g: 9 });
        if (u > .28 && u < .95 && s.often(dt, 18)) s.emit(p.x, p.y + 1, p.z, ['#ffd84a', '#fff0a0'], { n: 1, speed: .6, up: 0, g: 6, life: 1, size: .14 });
      },
      ride(u) { const p = path(u), grab = seg(u, .25, .32); return { dx: p.x, dy: p.y + grab * .15, dz: p.z, spin: -.9 * ease(seg(u, .02, .3)) + Math.sin(u * 12) * .3 * seg(u, .3, .5), flip: Math.sin(u * 19) * .28 * grab, scale: 1 - seg(u, .84, 1) * .65, hide: u > .97 }; }
    };
  });

  /* ---------- 17. the hourglass desert: a sand twister to the sky ---------- */
  add('hourglass', { name: 'The Sand Twister', hint: 'Step into the twister. Keep your hat on', radius: 2, seconds: 3, color: '#ffd9a0', wide: .5 }, s => {
    s.part(b => {                                                        // a spiral of flagstones
      for (let k = 0; k < 40; k++) { const r = .3 + k * .048, a = k * .52; b.box(Math.cos(a) * r, .05 + (k % 3) * .008, Math.sin(a) * r, .3 + r * .14, .07, .3, k % 4 ? '#c8a878' : '#e8c890', 'sand', 0, -a); }
    });
    const glass = s.node([0, 1.45, -3]);
    s.part((b, l) => {
      for (const q of [-1, 1]) { b.box(0, q * 1.1, 0, 1.3, .2, 1, '#8a5a2a', 'wood'); for (const e of [-1, 1]) b.box(e * .55, 0, .36 * q, .13, 2.2, .13, '#c8a85a', 'metal'); }
      for (let k = 0; k < 5; k++) for (const q of [-1, 1]) { const w = .14 + k * .18; b.box(0, q * (.1 + k * .2), 0, w, .2, w * .8, q < 0 || k < 2 ? '#e8b060' : '#bfe8ff', q < 0 || k < 2 ? 'sand' : 'plain'); }
    }, [0, 0, 0], glass);
    s.part(b => { b.box(0, .15, 0, 1.8, .3, 1.4, '#b87a50', 'brick'); }, [0, 0, -3]);
    const wind = s.node();
    const rings = Array.from({ length: 15 }, (_, i) => {
      const r = .34 + (i / 14) ** 1.4 * 1.75, g = s.node([0, .3 + i * .44, 0], wind);
      s.part((b, l) => { const n = 5 + (i >> 1); for (let k = 0; k < n; k++) { const a = k / n * TAU + i; if ((k + i) % 3 === 2) continue; b.box(Math.cos(a) * r, Math.sin(k * 2.1) * .1, Math.sin(a) * r, r * TAU / n * .75, .13 + (k % 3) * .04, .13, ['#e8c070', '#c88a5c', '#f0d8a0', '#b87a50'][(k + i) % 4], 'sand', 0, -a - 1.57); } }, [0, 0, 0], g);
      return g;
    });
    const haze = s.tube(2.05, .3, 6.6, s.mat('#ffd9a0', .14), [0, 3.5, 0], wind);
    const junk = [                                                       // things the twister has picked up
      b => { ball(b, 0, 0, 0, .18, '#e8f0ff'); b.box(.28, 0, 0, .2, .08, .06, '#e8f0ff', 'metal'); },
      b => { b.box(0, 0, 0, .22, .4, .26, '#6a3a22', 'cloth'); b.box(0, -.2, .14, .24, .16, .44, '#6a3a22', 'cloth'); },
      b => { b.box(0, 0, 0, .6, .24, .18, '#ff8a5a', 'scale'); b.box(.4, 0, 0, .2, .36, .08, '#ff8a5a', 'scale'); b.box(-.2, .06, .1, .08, .08, .03, '#14060a'); },
      b => { b.box(0, 0, 0, .46, .4, .46, '#8a8a96', 'metal'); b.box(0, .28, 0, .5, .05, .06, '#4a4450', 'metal'); },
      b => { b.box(0, 0, 0, .3, .9, .3, '#4a9a4a', 'leaf'); b.box(.28, .1, 0, .3, .16, .16, '#4a9a4a', 'leaf'); b.box(.38, .26, 0, .14, .4, .14, '#4a9a4a', 'leaf'); },
      b => { b.box(0, 0, 0, .5, .34, .3, '#c8985a', 'fur'); b.box(0, .24, 0, .2, .22, .22, '#c8985a', 'fur'); b.box(.3, .22, 0, .14, .4, .16, '#c8985a', 'fur'); b.box(.42, .46, 0, .3, .18, .18, '#c8985a', 'fur'); for (const x of [-.18, .18]) b.box(x, -.3, 0, .1, .3, .2, '#a87a44', 'fur'); }
    ].map(f => s.part(b => f(b), [0, 0, 0], wind));
    const radius = h => .34 + clamp(h / 6.5) ** 1.4 * 1.5;
    const at = u => { const k = ease(seg(u, .1, .92)), h = k * 4.6, a = u * u * 15, r = radius(h), on = ease(seg(u, .02, .2)); return { x: Math.cos(a) * (r + .55) * on, y: h, z: (r * .8 + .55 + Math.sin(a) * .5) * on, a }; };
    return {
      openTime: 1.6,
      opened() { beep(80, 500, 1.6, 'sawtooth', .16); beep(200, 900, 1.6, 'triangle', .08); },
      update(dt) {
        const o = s.o, u = s.u, grow = ease(seg(o, .3, 1));
        glass.rotation.z = ease(seg(o, 0, .35)) * Math.PI;
        wind.visible = s.opened && o > .28; wind.scale.set(Math.max(.05, grow), Math.max(.02, grow), Math.max(.05, grow));
        rings.forEach((g, i) => { g.rotation.y -= dt * (9 - i * .34) * (u >= 0 ? 1.6 : 1); g.position.x = Math.sin(s.t * 2.2 + i * .42) * i * .035; g.position.z = Math.cos(s.t * 1.7 + i * .42) * i * .025; });
        haze.rotation.y = s.t * 4;
        junk.forEach((g, i) => { const h = 1.2 + i * .9 + Math.sin(s.t * 1.3 + i) * .4, a = s.t * (3.6 - i * .3) + i * 1.05, r = radius(h) + .35; g.position.set(Math.cos(a) * r, h, Math.sin(a) * r); g.rotation.set(a, a * .7, i); });
        if (wind.visible && s.often(dt, 24)) { const a = Math.random() * TAU; s.emit(Math.cos(a) * 1.4, .15, Math.sin(a) * 1.4, ['#e8c070', '#ffd9a0', '#c88a5c'], { n: 2, speed: 2.4, up: 1.8, g: 2, life: .8, size: .14 }); }
        if (s.cue(.1)) beep(200, 1500, 2.4, 'sine', .14);
        if (s.u > .1 && s.u < .9 && s.often(dt, 20)) { const p = at(s.u); s.emit(p.x, p.y + .4, p.z, ['#fff0c8', '#ffffff'], { n: 1, speed: .4, up: 0, g: 0, life: .6, size: .14 }); }
        if (s.cue(.9)) { s.burst(0, 6.8, 0, ['#e8c070', '#fff0c8', '#ffffff'], 70, 8, 3, { g: 4 }); quake(.3); beep(900, 2000, .2, 'square', .1); }
      },
      ride(u) { const p = at(u), fling = seg(u, .9, 1); return { dx: p.x + fling * 4, dy: p.y + fling * 5, dz: p.z - fling * 4, spin: p.a * 1.5, flip: Math.sin(u * 17) * .9 * seg(u, .15, .4), scale: 1 - seg(u, .88, 1) * .75, hide: u > .97 }; }
    };
  });

  /* ---------- 18. the watching forest: drop through the great eye ---------- */
  add('eyes', { name: 'The Great Eye', hint: 'Jump into the pupil before it blinks', radius: 1.8, seconds: 2.8, color: '#ff6a8a', wide: .9 }, s => {
    const half = x => 1.55 * Math.sqrt(Math.max(0, 1 - (x / 2.45) ** 2));        // almond shape
    s.part(b => {                                                        // the eyeball
      for (let k = -8; k <= 8; k++) { const x = k * .29, w = half(x); b.box(x, .03 + (k & 1) * .004, 0, .3, .05, w * 2, '#fff0d8', 'bone'); }
      for (const [x, z, a] of [[-1.7, .3, .4], [-1.4, -.45, -.5], [1.65, -.25, .5], [1.45, .5, -.3], [-2, -.05, .1]]) b.box(x, .062, z, .6, .012, .05, '#c84a5a', 'plain', 0, a);
    });
    s.part(b => {                                                        // gnarled rim
      for (let k = 0; k < 22; k++) { const a = k / 22 * TAU, x = Math.cos(a) * 2.45, z = Math.sin(a) * 1.6; b.box(x, .14 + (k % 3) * .03, z, .72, .26 + (k % 3) * .06, .34, k % 2 ? '#3a2438' : '#2a1c2c', 'bark', 0, Math.atan2(-Math.cos(a) * 1.6, -Math.sin(a) * 2.45)); }
      for (const q of [-1, 1]) for (let k = 0; k < 4; k++) b.box(q * (2.5 + k * .34), .1, (k % 2) * .4 - .2 - k * .16 * q, .5, .18 - k * .03, .22, '#2a1c2c', 'bark', 0, q * (.3 - k * .25));
    });
    const iris = s.node();
    const irisDisc = s.node([0, 0, 0], iris);
    s.disc(1.08, '#8a1430', .075, 1, false, irisDisc); s.disc(.92, '#ff3a5a', .082, 1, false, irisDisc); s.disc(.7, '#ffb02e', .089, 1, false, irisDisc);
    s.part((b, l) => { for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; l.box(Math.cos(a) * .7, .095, Math.sin(a) * .7, .36, .008, .05, '#c81a3a', 'plain', 0, -a); } }, [0, 0, 0], irisDisc);
    const pupil = s.node([0, 0, 0], iris);
    s.disc(.52, '#14020a', .105, 1, false, pupil); s.disc(.34, '#000000', .112, 1, false, pupil);
    s.part((b, l) => { l.box(-.3, .125, -.3, .24, .01, .16, '#ffffff', 'plain', 0, .7); l.box(.24, .125, .22, .09, .01, .09, '#ffffff'); }, [0, 0, 0], iris);
    // two lids of bark that meet down the middle
    const lids = [-1, 1].map(q => {
      const g = s.node([0, 0, 0]);
      const strips = [];
      for (let k = -4; k <= 4; k++) { const x = k * .545, w = half(x), p = s.part(b => { b.box(0, .17 - Math.abs(k) * .006, -q * w / 2, .56, .08, w, k % 2 ? '#3a2438' : '#46304a', 'bark'); }, [x, 0, q * w], g); strips.push({ p, x, w }); }
      const lashes = Array.from({ length: 5 }, (_, k) => s.part(b => { for (const e of [-.22, .22]) { b.box(e, .2, -q * .2, .09, .07, .5, '#0a040a', 'bark'); b.box(e + .05, .24, -q * .46, .07, .06, .18, '#0a040a', 'bark', -q * .5); } }, [(k - 2) * .9, 0, 0], g));
      return { q, strips, lashes };
    });
    const stalks = [[-3.1, -1.6, 1], [3.1, -1.5, 1.2], [1.7, -2.6, .8], [-1.8, -2.7, .9]].map(([x, z, k]) => {
      s.part(b => { b.box(0, k * .7, 0, .22, k * 1.4, .22, '#2a1c2c', 'bark', 0, 0, x * .03); }, [x, 0, z], undefined, true);
      const e = s.node([x - x * .04 * k, k * 1.6, z]);
      s.part(b => ball(b, 0, 0, 0, .3, '#fff0d8', 'bone'), [0, 0, 0], e);
      const look = s.part((b, l) => { l.box(0, 0, .62, .26, .26, .03, '#ff3a5a'); l.box(0, 0, .65, .1, .18, .02, '#14060a'); }, [0, 0, -.04], e);
      const lid = s.part(b => ball(b, 0, 0, 0, .34, '#3a2438', 'bark'), [0, 0, 0], e);
      return { e, look, lid };
    });
    return {
      opened() { beep(70, 200, 1.2, 'sawtooth', .2); beep(1200, 1250, .8, 'sine', .08, .6); },
      update(dt) {
        const o = ease(seg(s.o, .1, .8)), u = s.u, blink = u >= 0 ? ease(seg(u, .72, .8)) * (1 - ease(seg(u, .92, 1)) * .0) : (s.opened && s.o >= 1 && Math.sin(s.t * 1.1) > .985 ? 1 : 0);
        const open = o * (1 - blink), twitch = !s.opened ? Math.max(0, Math.sin(s.t * .9) - .9) * Math.sin(s.t * 40) : 0;
        for (const lid of lids) {
          for (const { p, w } of lid.strips) { const keep = 1 - open * .9; p.scale.z = Math.max(.02, keep + twitch * .1); }
          lid.lashes.forEach((g, k) => { const x = (k - 2) * .9, w = half(x); g.position.z = lid.q * (w * open * .9 + .02); g.position.y = twitch * .1; });
        }
        const dive = u >= 0 ? ease(seg(u, 0, .3)) : 0, wander = s.opened && u < 0 ? 1 : 0;
        iris.visible = open > .25;
        iris.position.set(wander * (Math.sin(s.t * 1.3) > 0 ? .55 : -.5) * Math.min(1, Math.abs(Math.sin(s.t * 1.3)) * 2), 0, wander * Math.sin(s.t * .8) * .2);
        pupil.scale.setScalar(1 + Math.sin(s.t * 2.2) * .12 + dive * .8);
        stalks.forEach((st, i) => { st.lid.visible = !s.opened; st.look.visible = s.opened; st.e.rotation.y = s.opened ? Math.atan2(-st.e.position.x, -st.e.position.z) * .6 + Math.sin(s.t * 1.7 + i * 2) * .2 : 0; st.e.rotation.x = s.opened ? .3 : 0; st.e.scale.setScalar(1 + (u >= 0 ? hop(seg(u, .15, .7)) * .4 : 0)); });
        if (s.opened && s.often(dt, 7)) s.emit((Math.random() - .5) * 4, .3, (Math.random() - .5) * 2.6, ['#8affb0', '#ffe86a'], { n: 1, speed: .3, up: .9, g: -.4, life: 1.8, size: .1 });
        if (s.cue(.18)) beep(400, 900, .4, 'sine', .15);
        if (s.cue(.7)) { s.burst(0, .3, 0, ['#ff3a5a', '#ffb02e', '#8affb0'], 45, 4, 6); s.shock(0, .2, 0, '#ff6a8a', 2.6); beep(300, 40, .5, 'sawtooth', .18); }
        if (s.cue(.8)) { quake(.4); beep(90, 45, .25, 'square', .22); }
      },
      ride(u) { const up = seg(u, .1, .48), fall = seg(u, .48, .74), flip = ease(seg(u, .3, .62)) * Math.PI; return { dy: fall > 0 ? lerp(2.7, -1.8, fall * fall) : up * (2 - up) * 2.7 - hop(seg(u, 0, .1)) * .15, flip, spin: ease(u) * 6, scale: 1 - ease(fall) * .45, hide: u > .74 }; }
    };
  });

  /* ---------- indoors, temples and boss halls: a rune lift ---------- */
  add('default', { name: 'The Rune Lift', hint: 'Stand on the runes and ride the light up', radius: 1.6, seconds: 2.8, color: '#7ef9ff', wide: 1.2 }, s => {
    s.part(b => { around(b, 18, 1.75, .09, .62, .18, .34, ['#6a6478', '#5a5468'], 'stone'); });
    const lift = s.node();
    const slab = lit => s.part((b, l) => {
      for (let k = -4; k <= 4; k++) { const z = k * .32, w = 2 * Math.sqrt(Math.max(0, 1.5 * 1.5 - z * z)); b.box(0, .07, z, w, .12, .33, '#7a7488', 'stone'); }
      const put = lit ? l : b, c = lit ? '#7ef9ff' : '#3a3450';
      around(put, 12, 1.12, .14, .3, .02, .09, c, 'plain');
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.cos(a) * .7, z = Math.sin(a) * .7; put.box(x, .14, z, .07, .02, .36, c, 'plain', 0, a); put.box(x + .08, .14, z - .08, .2, .02, .07, c, 'plain', 0, a * 2); }
      put.box(0, .14, 0, .46, .02, .46, lit ? '#ffffff' : c, 'plain', 0, .785);
    }, [0, 0, 0], lift);
    const dark = slab(false), bright = slab(true);
    const stones = [-168, -126, -90, -54, -12].map((deg, i) => {
      const a = deg * Math.PI / 180, g = s.node([Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6]); g.rotation.y = -a - Math.PI / 2;
      s.part(b => { b.box(0, 1.1, 0, .7, 2.2, .4, '#a8a0bc', 'stone'); b.box(0, 2.3, 0, .5, .24, .34, '#c8c0d8', 'stone'); b.box(0, .1, 0, .9, .2, .6, '#8a84a0', 'stone'); }, [0, 0, 0], g, true);
      const rune = s.part((b, l) => { l.box(0, 0, 0, .1, .8, .03, '#7ef9ff'); l.box(.11, .22 - (i % 3) * .2, 0, .24, .09, .03, '#7ef9ff', 'plain', 0, 0, .5); l.box(-.1, -.2 + (i % 2) * .24, 0, .22, .09, .03, '#7ef9ff', 'plain', 0, 0, -.6); }, [0, 1.25, .23], g);
      return { g, rune };
    });
    const cubes = Array.from({ length: 6 }, (_, i) => s.part((b, l) => { b.box(0, 0, 0, .26, .26, .26, '#7a7488', 'rune'); l.box(0, 0, .14, .1, .1, .02, i % 2 ? '#b06bff' : '#7ef9ff'); }));
    const hoops = [0, 1, 2].map(i => { const h = s.mesh(new THREE.TorusGeometry(1.35 - i * .12, .05, 4, 30), s.mat(['#7ef9ff', '#b06bff', '#ffd23d'][i], .85, true)); h.rotation.x = Math.PI / 2; return h; });
    const rise = u => ease(seg(u, .14, .9)) * 5;
    return {
      opened() { [330, 440, 554, 659, 880].forEach((f, i) => beep(f, f, .25, 'triangle', .09, i * .2)); },
      update(dt) {
        const o = s.o, u = s.u, y = rise(Math.max(0, u));
        dark.visible = !s.opened; bright.visible = s.opened;
        lift.position.y = y; lift.rotation.y += dt * (u >= 0 ? 4 * seg(u, .1, .6) : 0); lift.visible = !(u > .96);
        stones.forEach((st, i) => { const k = ease(seg(o, i * .1, .5 + i * .1)); st.g.scale.y = lerp(.28, 1, k); st.rune.visible = s.opened && o > .5 + i * .09; });
        cubes.forEach((c, i) => { c.visible = o > .5; const a = s.t * 1.2 + i / 6 * TAU; c.position.set(Math.cos(a) * 2, 1.2 + Math.sin(s.t * 2 + i) * .35 + y * .7, Math.sin(a) * 2); c.rotation.set(s.t + i, s.t * 1.4, 0); });
        hoops.forEach((h, i) => { h.visible = o > .6 && u < .96; h.position.y = u >= 0 ? y + .4 + i * .55 + Math.sin(s.t * 6 + i) * .1 : (s.t * .9 + i * 1.1) % 3.3; h.scale.setScalar(u >= 0 ? 1 - i * .1 : 1 - ((s.t * .9 + i * 1.1) % 3.3) * .15); });
        if (s.cue(.14)) beep(200, 1200, 1.8, 'sine', .15);
        if (s.cue(.9)) { s.shock(0, 5.6, 0, '#7ef9ff', 3.5); s.pillar(0, 0, 0, '#7ef9ff', .6, 12, .6); s.burst(0, 5.6, 0, ['#7ef9ff', '#b06bff', '#ffffff'], 60, 6, 4); beep(1600, 400, .4, 'square', .12); quake(.3); }
      },
      ride(u) { const gone = seg(u, .84, .95); return { dy: rise(u) + seg(u, 0, .1) * .14 + gone * 2, spin: ease(seg(u, .1, 1)) * 12, scale: 1 - gone, hide: u > .94 }; }
    };
  });

  return defs;
}
