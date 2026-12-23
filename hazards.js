// The dangers of the strange places: twelve kinds, each dressed for its floor.
// A danger belongs to one area: it only aims at and hurts goblins in there, and when the job is done (stop)
// every strike already warned or queued is called off, on every device.
// Beats come from ctx.time() so every device agrees. Only the host places damage markers; the big
// visuals ride on those markers (ctx.warningFx) and pushes and gaze judging run on every device.
// Make createHazards before warnings are mirrored: it registers the 'hz...' visuals.

export const HAZARD_HINTS = {
  gust: 'Lean into the wind and dodge what it carries', rain: 'Step out of the circles', stomp: 'Get out from under it',
  sweep: 'Stay out of the glowing lane', beam: 'Stay ahead of the light', rings: 'Step behind the ring once it passes',
  tiles: 'Hop to an unlit square', gaze: 'When the eyes open, do not move', freeze: 'Time stops: walk out from under the sand',
  spikes: 'Keep off the glowing plates', bumpers: 'Bumpers bounce you. Dodge the big ball', tide: 'Get to high ground'
};

export function createHazards(ctx) {
  const { THREE, kit, fx } = ctx;
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => v * v * (3 - 2 * v);
  const r1 = v => Math.round(v * 10) / 10, rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const hash = n => { let a = (n + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const stageRoot = [ctx.scene, ctx.stage].find(s => typeof s?.add === 'function') ?? new THREE.Group();   // the 3D scene
  const ground = (x, z) => ctx.heightAt ? ctx.heightAt(x, z) : 0;
  const tint = (c, k) => { const q = new THREE.Color(c); return '#' + (k < 0 ? q.multiplyScalar(1 + k) : q.lerp(new THREE.Color('#ffffff'), k)).getHexString(); };
  const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

  let S = null, said = '';                        // the running hazard
  const live = new Set(), lingering = [], made = new Map(), sounds = {};

  /* ---------- blocks, materials, sounds ---------- */
  const unit = new THREE.BoxGeometry(1, 1, 1), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), hoop = new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2);
  const tube = new THREE.CylinderGeometry(.12, 1, 1, 18, 1, true), dummy = new THREE.Object3D();
  const mat = (color, opacity = 1, add = false) => { const m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1 || add, opacity, depthWrite: opacity >= 1 && !add, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }); m.userData.own = true; return m; };
  const mesh = (parent, geo, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); parent.add(m); return m; };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };
  // a cached blocky model; build(lit, lamp) takes kit boxes. `see` ones dissolve in front of the player
  function model(parent, key, build, see = false) {
    let t = made.get(key);
    if (!t) {
      const b = kit.builder(2), l = kit.builder(2); build(b, l); t = new THREE.Group();
      b.mesh(t, see ? kit.MATS.world : kit.MATS.body); l.mesh(t, see ? kit.MATS.worldGlow : kit.MATS.glow); made.set(key, t);
    }
    const c = t.clone(); parent?.add(c); return c;
  }
  // many copies of one model
  function crowd(parent, key, build, count) {
    const t = model(null, key, build), m = t.children[0], out = new THREE.InstancedMesh(m.geometry, m.material, count);
    out.frustumCulled = false; parent.add(out); return out;
  }
  const put = (inst, i, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => { dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(rx, ry, rz); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); inst.instanceMatrix.needsUpdate = true; };
  const orb = (b, x, y, z, r, c, kind = 'plain') => { b.box(x, y, z, r * 2, r * 1.2, r * 1.2, c, kind); b.box(x, y, z, r * 1.2, r * 2, r * 1.2, c, kind); b.box(x, y, z, r * 1.2, r * 1.2, r * 2, c, kind); b.box(x, y, z, r * 1.65, r * 1.65, r * 1.65, c, kind); };
  function sound(key, gap, f0, f1, time, wave, vol, delay) { const t = now(); if (t - (sounds[key] ?? -9) < gap && t >= (sounds[key] ?? -9)) return; sounds[key] = t; ctx.tone?.(f0, f1, time, wave, vol, delay); }
  const now = () => ctx.time();
  const nearMe = (x, z, d) => dist(ctx.me.x, ctx.me.z, x, z) < d;

  function remove(g) {
    g.parent?.remove(g);
    g.traverse(o => { if (o.material?.userData.own) o.material.dispose(); if (o.userData.ownGeo) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
  }

  /* ---------- whose business a strike is ---------- */
  const inside = (p, pad = .75) => !!S && p.x > S.box.x0 - pad && p.x < S.box.x1 + pad && p.z > S.box.z0 - pad && p.z < S.box.z1 + pad;
  const spare = w => { if (S && !inside(ctx.me)) w.dmg = 0; };          // judged on each device, just before it lands
  const callOff = w => { w.dmg = 0; w.knock = 0; w.fx = ''; w.time = w.t; if (w.g) w.g.visible = false; };
  // rings and floods are marked with the engine's own markers: follow the running hazard's ones too
  for (const name of ['wave', 'safe']) ctx.warningFx?.(name, w => {
    if (!S || w.color !== S.color || !inside(w) || !(name === 'safe' ? S.type === 'tide' : S.type === 'rings' || S.look === 'hammer')) return null;
    const item = { g: new THREE.Group(), w, f: 0, seen: now() };
    live.add(item);
    return { step() { item.seen = now(); }, end(hit) { if (hit) spare(w); live.delete(item); } };
  });

  /* ---------- visuals that ride on danger markers ---------- */
  // build(w, args, g) -> { step(f, dt, secs), impact(), linger, after(k, dt) }
  function visual(name, build) {
    ctx.warningFx?.(name, (w, arg) => {
      const g = group(stageRoot, w.x, ground(w.x, w.z), w.z);
      const v = build(w, String(arg ?? '').split(','), g) ?? {};
      const item = { g, w, f: (w.t ?? 0) / (w.time || 1), seen: now() };
      live.add(item); v.step?.(item.f, 0, item.f * w.time);
      return {
        step(f, dt = .016) {
          if (item.gone) return;
          if (!g.parent) { stageRoot.add(g); live.add(item); }
          item.f = f; item.seen = now(); v.step?.(f, dt, f * w.time);
        },
        end(hit) {
          if (hit) spare(w);
          if (item.gone) return; item.gone = true; live.delete(item);
          if (item.f < .8 || !g.parent) return remove(g);        // called off before it landed
          v.impact?.();
          if (v.linger) lingering.push({ g, t: 0, time: v.linger, step: v.after }); else remove(g);
        }
      };
    });
  }

  /* ===== things that fall ===== */
  const DROPS = {
    wax: (b, l) => {
      orb(b, 0, .55, 0, .55, '#ffe6b0', 'cloth'); b.box(0, 1.15, 0, .6, .5, .6, '#ffd890', 'cloth'); b.box(0, 1.5, 0, .3, .35, .3, '#fff0cc'); b.box(0, 1.78, 0, .08, .25, .08, '#3a2418');
      for (const [x, z, h] of [[.55, .2, .5], [-.5, -.3, .7], [.1, .58, .4], [-.3, .5, .3]]) b.box(x, .5 - h / 3, z, .2, h, .2, '#ffcf7a', 'cloth');
      l.box(0, 2.02, 0, .2, .34, .2, '#ff9a2e', 'plain', 0, .78); l.box(0, 1.98, 0, .1, .18, .1, '#fff6c8');
    },
    meteor: (b, l) => {
      orb(b, 0, .7, 0, .72, '#5a3a34', 'crack'); b.box(.45, 1.15, .2, .55, .55, .55, '#3e2622', 'stone', .6, .4, .2); b.box(-.5, .4, -.2, .5, .5, .5, '#4a2e28', 'stone', .3, .9);
      for (const [x, y, z, s] of [[.2, .75, .74, .3], [-.45, 1.05, .45, .22], [.75, .6, -.1, .26], [-.1, 1.45, 0, .34], [-.75, .75, .1, .2], [.3, .1, .4, .24]]) l.box(x, y, z, s, s, .1 + s * .4, '#ffa02a', 'crack', .4, .5);
    },
    lava: (b, l) => {
      orb(l, 0, .65, 0, .55, '#ff7a1a'); l.box(0, .65, 0, .7, .7, .7, '#ffd23d', 'plain', .7, .7);
      for (const [x, y, z] of [[.5, 1, .3], [-.55, .9, -.2], [.3, .2, -.45], [-.3, .3, .5], [0, 1.25, -.2], [.62, .45, -.05]]) b.box(x, y, z, .48, .3, .48, '#3a1c18', 'crack', x, y, z);
      l.box(0, 1.55, 0, .24, .5, .24, '#ff5a1f', 'plain', 0, .78); l.box(.14, 1.95, 0, .12, .3, .12, '#ffb02e');
    },
    rock: (b, l) => {
      b.box(0, .7, 0, 1.3, 1.1, 1.2, '#b8986c', 'brick', .2, .3, .15); b.box(.55, 1.2, .25, .6, .55, .6, '#a0825a', 'stone', .5, .2); b.box(-.6, .5, -.2, .55, .65, .55, '#c8a878', 'stone', .2, .8, .4);
      b.box(-.25, 1.4, -.25, .8, .3, .7, '#d8bc8a', 'brick', .1, .4, -.2); l.box(.05, .72, .66, .5, .5, .05, '#6ae8d0', 'rune', .2, .3, .15);
    },
    ice: (b, l) => {
      [[1.1, .5, 2.5], [.85, .6, 2], [.6, .65, 1.45], [.38, .6, .9], [.18, .55, .4]].forEach(([w, h, y], i) => b.box(0, y, 0, w, h, w, i % 2 ? '#bfe8ff' : '#98d0f8', 'snow', 0, i * .4));
      b.box(0, 2.85, 0, 1.4, .3, 1.4, '#ffffff', 'snow', 0, .3); l.box(.2, 1.9, .4, .1, 1.2, .1, '#eaffff'); l.box(0, .05, 0, .1, .28, .1, '#ffffff');
      for (const [x, z] of [[.55, .3], [-.5, -.35]]) { b.box(x, 2.3, z, .35, .8, .35, '#a8dcff', 'snow'); b.box(x, 1.75, z, .16, .45, .16, '#d8f4ff'); }
    },
    stinger: (b, l) => {
      l.box(0, 3.9, 0, 1.6, .5, 1.6, '#ff8ad8'); l.box(0, 4.3, 0, 1.1, .35, 1.1, '#ffb0e8'); l.box(0, 4.55, 0, .55, .2, .55, '#ffe0f6'); l.box(-.28, 3.95, .81, .2, .2, .05, '#3a0a40'); l.box(.28, 3.95, .81, .2, .2, .05, '#3a0a40');
      for (const s of [-1, 1]) for (const t of [-1, 1]) for (let k = 0; k < 4; k++) l.box(s * .6 + Math.sin(k * 1.9 + t) * .12, 3.45 - k * .38, t * .6, .13, .4, .13, k % 2 ? '#c85aff' : '#ff8ad8');
      for (let k = 0; k < 6; k++) b.box(Math.sin(k * 1.4) * .14, 3.4 - k * .45, 0, .24, .5, .24, k % 2 ? '#8a3ac0' : '#b05ae0', 'scale');
      b.box(0, .72, 0, .42, .6, .42, '#6affff', 'scale', 0, .78); l.box(0, .25, 0, .22, .5, .22, '#e0ffff', 'plain', 0, .78); for (const s of [-1, 1]) l.box(s * .3, .75, 0, .34, .1, .1, '#8affff', 'plain', 0, 0, s * .7);
    }
  };
  const SPLASH = { wax: ['#ffe6b0', '#ffb02e', '#fff'], meteor: ['#ff9a4a', '#ffd23d', '#5a3a34'], lava: ['#ff5a1f', '#ffd23d', '#3a1c18'], rock: ['#c8a878', '#8a6a48', '#e8d0a0'], ice: ['#bfe8ff', '#ffffff', '#6ac0ff'], stinger: ['#8affff', '#ff8ad8', '#ffffff'], bolt: ['#bfe4ff', '#ffffff', '#5a9aff'] };

  visual('hzfall', (w, [kind], g) => {
    const thing = model(g, 'fall-' + kind, DROPS[kind] ?? DROPS.rock), slant = kind === 'meteor' ? 3.2 : kind === 'lava' ? 1.6 : 0;
    const big = w.r / 1.5, halo = mesh(g, hoop, mat(SPLASH[kind]?.[0] ?? w.color, .8, true), 0, .14);
    let drip = 0;
    return {
      step(f, dt) {
        const up = (kind === 'stinger' ? 3.6 : 4.8) * (1 - f ** 1.8);
        thing.position.set(slant * (1 - f), up, -slant * .4 * (1 - f)); thing.scale.setScalar(big * (.7 + .3 * Math.min(1, f * 3)));
        thing.rotation.set(kind === 'meteor' || kind === 'rock' ? f * 2.4 : 0, f * (kind === 'ice' ? .6 : 2), kind === 'meteor' ? -f * 2 : Math.sin(f * 9) * .06);
        halo.scale.setScalar(w.r * (1.7 - f * .7));
        if ((drip -= dt) <= 0) { drip = .05; const x = w.x + thing.position.x, y = g.position.y + up + 1.4; ctx.emit(x, y, w.z + thing.position.z, SPLASH[kind] ?? w.color, { n: kind === 'meteor' || kind === 'lava' ? 3 : 1, speed: .5, up: .6, g: kind === 'meteor' ? -1 : 4, life: .5, size: kind === 'meteor' ? .26 : .13 }); }
      },
      linger: kind === 'wax' || kind === 'lava' ? 1.8 : .12,
      impact() {
        const c = SPLASH[kind] ?? [w.color];
        fx?.sparks(w.x, g.position.y + .4, w.z, c, 18, 10, 5); ctx.ring(w.x, g.position.y, w.z, c[0], w.r + .5, .3);
        ctx.emit(w.x, g.position.y + .3, w.z, c, { n: 24, speed: 6, up: 5, size: .26 });
        if (fx && (kind === 'rock' || kind === 'ice' || kind === 'meteor')) {      // break into chunks that bounce
          const bits = group(g);
          for (let k = 0; k < 5; k++) model(bits, 'bit-' + kind + k % 2, b => b.box(0, 0, 0, .42, .42, .42, c[k % 2], kind === 'ice' ? 'snow' : 'stone', .5, .7)).position.set(rand(-.8, .8), rand(.2, .9), rand(-.8, .8));
          fx.shatter(bits, 0, 0, .3); g.remove(bits);
        }
        thing.visible = false; halo.visible = false;
        if (kind === 'meteor') fx?.scorch(w.x, g.position.y, w.z, w.r, '#ff6a1f', 1.6);
        if (kind === 'wax' || kind === 'lava') {
          const spill = group(g, 0, .06, 0); spill.name = 'spill';
          for (let k = 0; k < 7; k++) { const a = k * 2.4, d = k ? .45 + (k % 3) * .3 : 0, m = mesh(spill, disc, mat(c[k % 2], .85), Math.cos(a) * d, k * .006, Math.sin(a) * d); m.scale.setScalar(k ? .34 + (k % 2) * .2 : .9); }
        }
        if (nearMe(w.x, w.z, 9)) { ctx.shake?.(.12); sound('thud', .12, 160, 50, .18, kind === 'ice' || kind === 'wax' ? 'triangle' : 'sawtooth', .1); }
      },
      after(k) { const s = g.getObjectByName('spill'); if (s) for (const m of s.children) m.material.opacity = .85 * (1 - k * k); }
    };
  });

  // a thunderhead gathers, then a jagged bolt
  visual('hzbolt', (w, args, g) => {
    const cloud = model(g, 'cloud', (b, l) => { for (const [x, y, z, s] of [[0, 0, 0, 1.5], [.9, -.1, .2, 1], [-.9, -.05, -.1, 1.1], [.2, .45, -.2, 1], [-.35, .3, .35, .8]]) b.box(x, y, z, s, s * .6, s * .9, s > 1 ? '#4a4a6a' : '#5c5c80', 'cloth'); l.box(.1, -.42, .1, .5, .1, .4, '#cfe8ff'); l.box(-.8, -.35, 0, .25, .08, .3, '#8ac8ff'); });
    cloud.position.y = 3.7;
    const lead = mesh(g, unit, mat(w.color, .3, true), 0, 1.75, 0), arc = group(g);
    let last = -1;
    return {
      step(f) {
        cloud.scale.setScalar(.3 + f * .8); cloud.rotation.y = f * .8;
        lead.scale.set(.05 + f * .06, 3.5, .05 + f * .06); lead.material.opacity = .12 + .35 * f * (Math.floor(f * 22) % 2);
        const n = Math.floor(f * 6); if (n !== last) { last = n; ctx.emit(w.x + rand(-w.r, w.r) * .7, g.position.y + .1, w.z + rand(-w.r, w.r) * .7, ['#ffffff', w.color], { n: 3, speed: 1.5, up: 2.5, life: .25, size: .1 }); }
      },
      linger: .28,
      impact() {
        let x = 0, z = 0;
        for (let k = 0; k < 8; k++) {
          const nx = k === 7 ? 0 : rand(-.6, .6), nz = k === 7 ? 0 : rand(-.3, .3), y = 3.6 - k * .45;
          const seg = mesh(arc, unit, mat(k % 2 ? '#ffffff' : w.color, 1, true), (x + nx) / 2, y - .22, (z + nz) / 2), dx = nx - x, dz = nz - z, len = Math.hypot(dx, .45, dz);
          seg.scale.set(.18, len + .07, .18); seg.rotation.z = Math.atan2(dx, .45); seg.rotation.x = -Math.atan2(dz, .45); x = nx; z = nz;
        }
        lead.visible = false;
        fx?.pillar(w.x, g.position.y, w.z, w.color, .5, 4, .25); fx?.sparks(w.x, g.position.y + .3, w.z, SPLASH.bolt, 22, 11, 4); fx?.scorch(w.x, g.position.y, w.z, w.r * .8, w.color, 1);
        if (nearMe(w.x, w.z, 6)) { ctx.shake?.(.2); sound('zap', .15, 1800, 60, .22, 'sawtooth', .12); }
      },
      after(k) { arc.visible = Math.floor(k * 9) % 3 !== 1; for (const s of arc.children) s.material.opacity = 1 - k; }
    };
  });

  /* ===== giant things that stomp ===== */
  const chessman = (body, dark) => b => {
    const oct = (y, w, h, c) => { b.box(0, y, 0, w, h, w * .72, c, 'stone'); b.box(0, y, 0, w * .72, h - .02, w, c, 'stone'); b.box(0, y, 0, w * .86, h - .04, w * .86, c, 'stone', 0, .785); };
    oct(.3, 3.6, .6, dark); oct(.8, 3, .45, body); oct(1.6, 2, 1.2, body); oct(2.55, 1.5, .8, body); oct(3.1, 2.3, .35, dark); oct(3.45, 1.6, .35, body); orb(b, 0, 4.4, 0, .9, body, 'stone');
  };
  const FOOT = (b, l) => {
    b.box(0, .45, -.2, 3, .9, 3.6, '#8a8070', 'crack'); b.box(0, 1.2, -.5, 2.6, .7, 2.6, '#9a9080', 'stone');
    [-1.1, -.38, .36, 1.08].forEach((x, i) => { b.box(x, .4, 2 - Math.abs(i - 1.3) * .14, .66, .75, 1, '#948a78', 'stone'); b.box(x, .62, 2.52 - Math.abs(i - 1.3) * .14, .44, .28, .1, '#d8d0b8', 'bone'); });
    b.box(0, 3.4, -.8, 2.1, 4, 2.1, '#9a9488', 'stone'); b.box(0, 5.9, -.8, 2.6, 1.2, 2.6, '#8a8478', 'brick'); b.box(0, 7.6, -.8, 2.3, 2.4, 2.3, '#9a9488', 'stone');
    b.box(.9, 1.62, -.6, 1, .25, 1.4, '#6aa84a', 'leaf'); b.box(-.7, 5.3, .3, 1.2, .4, .4, '#5a9a40', 'leaf'); b.box(1.1, 3.4, 0, .25, 1.6, .7, '#6aa84a', 'leaf'); b.box(-1.34, 6.3, -.4, .5, .25, 1.2, '#6aa84a', 'leaf');
    for (const [x, z] of [[1.15, .1], [-1.2, -1.3]]) { b.box(x, 6.8, z, .16, .6, .16, '#5c3f2a', 'bark'); b.box(x, 7.3, z, .7, .5, .7, '#3a8442', 'leaf'); b.box(x, 7.7, z, .4, .4, .4, '#54a04a', 'leaf'); }
    l.box(0, 2.4, .28, .9, .12, .05, '#ffd27a', 'rune');
  };
  const HAMMER = (b, l) => {          // head at -4.2 along the handle, pivot at the origin
    b.box(-4.2, 0, 0, 2.3, 3, 2.6, '#585462', 'metal'); b.box(-4.2, 1.65, 0, 2.6, .4, 2.9, '#7a7688', 'metal'); b.box(-4.2, -1.65, 0, 2.6, .4, 2.9, '#7a7688', 'metal');
    for (const s of [-1, 1]) { l.box(-4.2, -1.9, s * .7, 2, .12, .35, '#ff8a1f'); l.box(-4.2, .1, s * 1.32, 1.3, 1.3, .06, '#ffb02e', 'rune'); b.box(-4.2 + s * 1.2, 0, 0, .14, 2.7, 2.3, '#3a3844', 'metal'); }
    b.box(-1.4, 0, 0, 3.6, .55, .55, '#8a5a30', 'wood'); b.box(-2.9, 0, 0, .35, .8, .8, '#c89a40', 'metal'); b.box(.1, 0, 0, 1.2, .72, .72, '#5a3420', 'cloth'); b.box(.85, 0, 0, .35, .9, .9, '#c89a40', 'metal');
  };
  visual('hzstomp', (w, [look, side], g) => {
    const s = w.r / 3, swing = look === 'hammer', flip = +side ? 1 : -1;
    const pivot = group(g, swing ? flip * 4.2 * s : 0, swing ? 1.7 * s : 0, 0);
    const thing = look === 'pawn' ? model(pivot, 'pawn' + side, chessman(...(flip > 0 ? ['#ece4d0', '#c8a85a'] : ['#2e2838', '#8a6a3a'])), true)
      : swing ? model(pivot, 'hammer', HAMMER, true) : model(pivot, 'foot', FOOT, true);
    thing.scale.setScalar(s * (look === 'pawn' ? 1.15 : 1));
    if (swing && flip < 0) thing.rotation.y = Math.PI;
    const shade = mesh(g, disc, mat('#000000', .2), 0, .05);
    return {
      step(f) {
        const drop = f < .72 ? 1 : 1 - ((f - .72) / .28) ** 2;
        if (swing) pivot.rotation.z = -flip * 1.25 * drop * (f < .72 ? .75 + .25 * ease(f / .72) : 1);
        else { pivot.position.y = drop * (2.8 + Math.max(0, .35 - f) * 18); pivot.position.z = -drop * 3.5; thing.rotation.z = drop * Math.sin(f * 14) * .05; }      // looms in from the far side
        shade.scale.setScalar(w.r * (.25 + .75 * f)); shade.material.opacity = .15 + .3 * f;
      },
      linger: .75,
      impact() {
        if (swing) pivot.rotation.z = 0; else pivot.position.set(0, 0, 0);
        const y = g.position.y;
        ctx.ring(w.x, y, w.z, w.color, w.r + 1.4, .45); fx?.scorch(w.x, y, w.z, w.r * .8, swing ? '#ff8a1f' : '#6a5a48', 1.2);
        ctx.emit(w.x, y + .3, w.z, swing ? ['#ff8a1f', '#ffd23d', '#fff'] : ['#d8c8a8', '#a89878', '#fff'], { n: 46, speed: 9, up: 5, size: .28 });
        if (swing) fx?.sparks(w.x, y + .4, w.z, ['#ffd23d', '#ff5a1f'], 40, 16, 6);
        if (nearMe(w.x, w.z, 11)) { ctx.shake?.(.35); sound('stomp', .15, swing ? 500 : 90, 30, .4, swing ? 'square' : 'sawtooth', .16); }
      },
      after(k) { const u = Math.max(0, k - .45) / .55; if (swing) pivot.rotation.z = -flip * 1.25 * u * u; else pivot.position.set(0, u * u * 7, -u * u * 3); thing.visible = k < .97; shade.material.opacity = .45 * (1 - k); }
    };
  });

  /* ===== things that sweep along a lane ===== */
  const HORSE = (b, l) => {
    b.box(0, 1.15, 0, .72, .72, 1.5, '#fff0e0', 'plain'); b.box(0, 1.65, .7, .42, .9, .5, '#fff0e0', 'plain', .35); b.box(0, 2.1, 1.02, .46, .46, .85, '#fff6ea'); b.box(0, 1.98, 1.48, .36, .3, .2, '#ffb0b0');
    for (const s of [-1, 1]) { b.box(s * .16, 2.48, .85, .12, .34, .12, '#fff0e0'); l.box(s * .24, 2.2, 1.2, .05, .14, .14, '#ff2a4a'); b.box(s * .25, .5, .65, .2, .7, .2, '#fff0e0', 'plain', -.8); b.box(s * .25, .78, 1.05, .18, .6, .18, '#fff0e0', 'plain', .7); b.box(s * .25, .5, -.65, .22, .75, .22, '#fff0e0', 'plain', .7); b.box(s * .25, .14, -.95, .26, .2, .28, '#c89a30', 'metal'); }
    for (let k = 0; k < 4; k++) b.box(0, 2.3 - k * .28, .72 - k * .16, .2, .32, .32, k % 2 ? '#ff5a8a' : '#c83a6a', 'fur'); b.box(0, 1.35, -.95, .24, .7, .24, '#ff5a8a', 'fur', -.7);
    b.box(0, 1.55, -.05, .8, .16, .75, '#c82a3a', 'cloth'); b.box(0, 1.2, -.05, .8, .5, .5, '#3a5ac8', 'cloth');
    b.box(0, 2.2, .05, .14, 3.6, .14, '#ffd23d', 'metal'); b.box(0, 4.05, .05, .4, .3, .4, '#ffd23d', 'metal', 0, .78);
  };
  const marble = (body, stripe, glint) => (b, l) => {          // a round ball of little cubes with a swirl through it
    const n = 8, q = 2 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
      const x = (i + .5) * q - 1, y = (j + .5) * q - 1, z = (k + .5) * q - 1, d = Math.hypot(x, y, z);
      if (d > 1.06 || d < .72) continue;
      const swirl = Math.sin(Math.atan2(z, y) * 2 + x * 4.5);
      b.box(x, y, z, q, q, q, swirl > .45 ? stripe : swirl < -.9 ? glint : body, 'metal');
    }
    l.box(.5, .62, .66, .3, .26, .1, glint, 'plain', -.6, .6);
  };
  const ENGINE = (b, l) => {
    b.box(0, 1.15, .2, 1.7, 1.5, 2.6, '#2c4a54', 'metal'); b.box(0, 1.15, .2, 1.45, 1.75, 2.62, '#2c4a54', 'metal'); b.box(0, 1.15, .2, 1.95, 1.25, 2.58, '#2c4a54', 'metal');
    for (const z of [-.9, .2, 1.3]) b.box(0, 1.15, z, 2.06, 1.86, .16, '#c8a850', 'metal');
    b.box(0, 2.45, 1, .5, 1.1, .5, '#1c2c34', 'metal'); b.box(0, 3.1, 1, .85, .35, .85, '#c8a850', 'metal'); b.box(0, 2.2, -.1, .7, .55, .7, '#c8a850', 'metal');
    b.box(0, 1.75, -1.9, 2.2, 2.4, 1.5, '#1c323a', 'wood'); b.box(0, 3.1, -1.9, 2.5, .3, 1.8, '#c84a5a', 'roof');
    for (const s of [-1, 1]) { l.box(s * 1.12, 2.2, -1.9, .05, .8, .9, '#aaffe8'); for (const z of [-1.8, -.5, .8]) { b.box(s * .95, .45, z, .2, .9, .9, '#14222a', 'metal', .785); b.box(s * .95, .45, z, .2, .9, .9, '#14222a', 'metal'); l.box(s * 1.07, .45, z, .05, .24, .24, '#8affd8', 'plain', .785); } }
    l.box(0, 1.35, 1.55, .9, .9, .12, '#fffbd0', 'plain', 0, 0, .785); l.box(0, 1.35, 1.6, .7, .7, .1, '#ffffff'); b.box(0, .45, 1.85, 2.1, .5, .5, '#c84a5a', 'metal', .5); for (let x = -.8; x <= .8; x += .4) b.box(x, .3, 2.15, .12, .45, .45, '#c8a850', 'metal', .6);
    l.box(-.4, 1.75, 1.56, .25, .14, .05, '#8affd8', 'plain', 0, 0, -.3); l.box(.4, 1.75, 1.56, .25, .14, .05, '#8affd8', 'plain', 0, 0, .3);
  };
  const CARRIAGE = (b, l) => {
    b.box(0, 1.5, 0, 2.1, 1.9, 3.2, '#23404a', 'wood'); b.box(0, 2.6, 0, 2.3, .35, 3.4, '#c84a5a', 'roof'); b.box(0, 2.9, 0, 1.4, .3, 3, '#a83a4a', 'roof'); b.box(0, .65, 0, 2.2, .25, 3.3, '#c8a850', 'metal');
    for (const s of [-1, 1]) { for (const z of [-1, 0, 1]) { l.box(s * 1.07, 1.75, z, .05, .75, .65, '#bfffe8'); b.box(s * 1.09, 1.62, z + .08, .04, .4, .24, '#2a5a58'); } for (const z of [-1, 1]) b.box(s * .95, .38, z, .2, .75, .75, '#14222a', 'metal', .785); }
  };
  const CLOCKHAND = (b, l) => {          // lies along +z, length 10
    b.box(0, 0, 4, .55, .3, 6.4, '#c8962a', 'metal'); b.box(0, .02, 7.6, 1.5, .34, .5, '#ffd27a', 'metal'); b.box(0, 0, 8.5, .9, .3, 1.5, '#ffd27a', 'metal'); b.box(0, 0, 9.5, .45, .26, .8, '#ffd27a', 'metal'); b.box(0, 0, 10, .2, .22, .4, '#fff0c0', 'metal');
    for (const s of [-1, 1]) b.box(s * .55, 0, 7.6, .5, .3, .5, '#c8962a', 'metal', 0, .785); b.box(0, 0, 2.2, 1.2, .26, 1.2, '#c8962a', 'metal', 0, .785); l.box(0, .18, 2.2, .45, .1, .45, '#fff2a8', 'plain', 0, .785);
    for (let z = 3.4; z < 7; z += .8) l.box(0, .18, z, .16, .06, .4, '#fff2a8');
  };
  const CLEAVER = (b, l) => {            // lies along +z, length 9
    b.box(0, 1.5, 4.2, .28, 2.4, 8.4, '#cfd6e4', 'metal'); b.box(0, .18, 4.2, .14, .4, 8.4, '#f4f8ff', 'metal'); b.box(0, 2.75, 4.2, .45, .24, 8.5, '#8a92a4', 'metal'); l.box(0, .02, 4.2, .06, .08, 8.3, '#ffffff');
    b.box(0, 2.2, 9.5, .7, .8, 2.3, '#6a3a22', 'wood'); b.box(0, 2.2, 8.4, .8, .95, .3, '#c89a40', 'metal'); b.box(0, 2.2, 10.75, .8, .95, .3, '#c89a40', 'metal'); for (const z of [9, 9.6, 10.2]) for (const s of [-1, 1]) b.box(s * .37, 2.2, z, .08, .24, .24, '#e8ecf8', 'metal', .785);
    for (const s of [-1, 1]) b.box(s * .16, 2.2, 1, .05, .55, .55, '#3a404c', 'plain', .785);
  };
  visual('hzsweep', (w, [look], g) => {
    g.rotation.y = w.dir;
    const len = w.len, half = w.width / 2;
    // the lane edges glow and chevrons run toward the danger's heading
    const edge = mat(w.color, .7, true), chev = mat('#ffffff', .5, true), arrows = [];
    for (const s of [-1, 1]) mesh(g, unit, edge, s * half, .12, len / 2).scale.set(.12, .06, len);
    for (let z = 1.5; z < len - .5; z += 3) { const a = group(g, 0, .13, z); for (const s of [-1, 1]) { const m = mesh(a, unit, chev, s * half * .28, 0, 0); m.scale.set(half * .7, .04, .16); m.rotation.y = s * .6; } arrows.push([a, z]); }
    const rush = (f, t0) => (f - t0) / (1 - t0);
    let parts = [], step, impact, after, linger = .5;
    const run = (list, from, to, k) => list.forEach((p, i) => { p.o.position.z = from + (to - from) * k - p.back; });
    if (look === 'hand') {
      const pivot = group(g), hand = model(pivot, 'hand', CLOCKHAND);
      hand.scale.set(1, 1, len / 10);
      step = f => { pivot.rotation.y = -.55 * (1 - ease(Math.min(1, f / .8))); hand.position.y = f < .82 ? 1.5 : 1.5 - (f - .82) / .18 * 1.2; };
      impact = () => { for (let z = 1; z < len; z += 2.4) ctx.emit(w.x + Math.sin(w.dir) * z, g.position.y + .2, w.z + Math.cos(w.dir) * z, ['#ffd27a', '#fff'], { n: 5, speed: 3, up: 3 }); sound('tock', .2, 1400, 300, .1, 'square', .09); };
      after = k => { hand.position.y = .3 - k * .2; hand.visible = k < .8; }; linger = .25;
    } else if (look === 'train') {
      for (let z = .4; z < len; z += 1.1) mesh(g, unit, mat('#3a2a30'), 0, .03, z).scale.set(2.1, .06, .34);
      for (const s of [-1, 1]) mesh(g, unit, mat('#9ab8c0'), s * .75, .09, len / 2).scale.set(.14, .08, len);
      parts = [['engine', ENGINE, 0], ['car', CARRIAGE, 4.6], ['car', CARRIAGE, 8.2]].map(([key, make, back]) => ({ o: model(g, key, make, true), back }));
      const lamp = mesh(g, tube, mat('#fff8c0', .16, true)); lamp.rotation.x = -Math.PI / 2;
      let puff = 0;
      step = (f, dt) => {
        const k = f < .7 ? 0 : rush(f, .7) ** 1.3;
        run(parts, -2.2 + Math.min(.3, f) * 4, len + 2, k);
        const front = parts[0].o.position.z;
        parts.forEach(p => { p.o.position.y = Math.abs(Math.sin(f * 40 + p.back)) * .06; p.o.position.x = f < .7 ? Math.sin(f * 55 + p.back) * .04 : 0; });
        lamp.scale.set(1.3, 7, .5); lamp.position.set(0, 1.2, front + 5);
        if ((puff -= dt) <= 0) { puff = .07; ctx.emit(w.x + Math.sin(w.dir) * (front + 1), g.position.y + 3.4, w.z + Math.cos(w.dir) * (front + 1), ['#cfeee4', '#8ab8b0'], { n: 2, speed: .7, up: 1.2, g: -1, life: 1.1, size: .34 }); }
        if (f > .1 && f < .2) sound('horn', 3, 440, 430, .6, 'sawtooth', .09);
      };
      impact = () => { if (nearMe(ctx.me.x, ctx.me.z, 1)) ctx.shake?.(.2); sound('chug', .5, 120, 60, .5, 'square', .1); };
      after = k => { run(parts, len + 2, len + 14, k); lamp.visible = false; };
    } else if (look === 'knife') {
      const blade = group(g), steel = model(blade, 'cleaver', CLEAVER, true);
      steel.scale.set(1, 1, len / 9);
      step = f => { blade.position.y = f < .82 ? 1.7 + Math.sin(f * 7) * .14 + f * .5 : 2.2 * (1 - ((f - .82) / .18) ** 2); blade.rotation.x = f < .82 ? -.05 : 0; };
      impact = () => { blade.position.y = 0; for (let z = .6; z < len; z += 1.6) fx?.sparks(w.x + Math.sin(w.dir) * z, g.position.y + .1, w.z + Math.cos(w.dir) * z, ['#ffffff', '#cfe8ff'], 5, 9, 4); ctx.shake?.(nearMe(w.x, w.z, 9) ? .22 : 0); sound('chop', .18, 900, 70, .16, 'square', .13); };
      after = k => { blade.position.y = Math.max(0, k - .5) * 10; steel.visible = k < .95; }; linger = .55;
    } else if (look === 'horse') {
      parts = [0, 3.4].map(back => ({ o: model(g, 'horse', HORSE, true), back }));
      step = f => { const k = f < .66 ? 0 : rush(f, .66) ** 1.2; run(parts, .4, len + 1, k); parts.forEach((p, i) => { p.o.position.y = Math.abs(Math.sin(f * 16 + i * 1.7)) * .5; p.o.rotation.x = Math.sin(f * 16 + i * 1.7) * .14; }); if (f > .66 && f < .74) sound('gallop', .4, 700, 900, .3, 'square', .06); };
      after = k => { run(parts, len + 1, len + 9, k); parts.forEach(p => p.o.scale.setScalar(Math.max(.01, 1 - k))); };
      impact = () => ctx.emit(w.x + Math.sin(w.dir) * len, g.position.y + 1, w.z + Math.cos(w.dir) * len, ['#ffd23d', '#ff5a8a', '#5ad8ff'], { n: 30, speed: 5, up: 4 });
    } else {                                   // rolling marbles and pinballs
      const steel = look === 'pin', r = clamp(half * .92, .8, 1.2);
      const holder = group(g), ball = model(holder, look, marble(...(steel ? ['#d8e0f0', '#8a94b0', '#ffffff'] : ['#d8303a', '#ffd23d', '#ffffff'])), true);
      holder.scale.setScalar(r);
      let dust = 0;
      step = (f, dt) => {
        const k = f < .66 ? 0 : rush(f, .66) ** 1.25, z = .2 + (len - .2) * k;
        holder.position.set(f < .66 ? Math.sin(f * 60) * .06 * f : 0, r + (f < .66 ? 0 : Math.abs(Math.sin(k * 9)) * .15), z);
        ball.rotation.x = f < .66 ? Math.sin(f * 30) * .12 : z / r;
        if (k > 0 && (dust -= dt) <= 0) { dust = .04; ctx.emit(w.x + Math.sin(w.dir) * z, g.position.y + .1, w.z + Math.cos(w.dir) * z, steel ? ['#3affea', '#ffffff'] : ['#ffd23d', '#c8b8a0'], { n: 3, speed: 2, up: 1.5, size: .18 }); }
      };
      impact = () => sound('roll', .3, 140, 80, .3, 'triangle', .14);
      after = k => { holder.position.z = len + k * 8; ball.rotation.x = (len + k * 8) / r; holder.scale.setScalar(Math.max(.01, r * (1 - k))); };
    }
    return {
      linger, impact() { arrows.forEach(([a]) => a.visible = false); impact?.(); }, after,
      step(f, dt, secs) { edge.opacity = .35 + f * .5; arrows.forEach(([a, z]) => a.position.z = (z + secs * 5) % Math.max(3, len - 1) + .5); step(f, dt); }
    };
  });

  /* ===== wind debris ===== */
  const FLYERS = {
    z: (b, l) => { l.box(0, .6, 0, 1.3, .3, .34, '#ffd0e8'); l.box(0, 0, 0, 1.55, .28, .3, '#ff9ad0', 'plain', 0, 0, .72); l.box(0, -.6, 0, 1.3, .3, .34, '#ffd0e8'); b.box(0, .6, -.2, 1.45, .44, .14, '#8a3a7a', 'cloth'); b.box(0, -.6, -.2, 1.45, .44, .14, '#8a3a7a', 'cloth'); b.box(0, 0, -.2, 1.7, .42, .1, '#8a3a7a', 'cloth', 0, 0, .72); },
    book: (b, l) => { for (const s of [-1, 1]) { b.box(s * .55, s * 0, 0, 1.1, .12, 1.3, '#8a2a3a', 'cloth', 0, 0, s * .35); b.box(s * .52, .12, 0, .98, .12, 1.16, '#fff4d8', 'plain', 0, 0, s * .35); for (let k = -2; k <= 2; k++) b.box(s * .52, .2 + .0, k * .2, .7, .02, .05, '#5a4a3a', 'plain', 0, 0, s * .35); } b.box(0, -.08, 0, .2, .28, 1.34, '#5a1a28', 'cloth'); l.box(0, .22, .3, .1, .1, .5, '#ffd23d'); },
    snow: (b, l) => { marble('#f4f8ff', '#c4dcff', '#e4f0ff')(b, l); b.box(.6, .6, .3, .4, .4, .4, '#ffffff', 'snow', .5, .6); b.box(-.7, -.4, .4, .35, .35, .35, '#dcecff', 'snow', .2, .3, .6); },
    log: (b, l) => { b.box(0, 0, 0, .9, .9, 2.2, '#6a4830', 'bark'); b.box(0, 0, 0, .9, .9, 2.18, '#5c3f2a', 'bark', 0, 0, .785); for (const s of [-1, 1]) { b.box(0, 0, s * 1.14, .65, .65, .1, '#d8b078', 'wood'); l.box(0, 0, s * 1.2, .16, .16, .03, '#8a5a30'); } b.box(.55, .35, .4, .6, .14, .4, '#5a9a40', 'leaf', 0, 0, .7); b.box(-.5, -.4, -.5, .6, .14, .4, '#74c050', 'leaf', 0, 0, .7); },
    paper: b => { b.box(0, 0, 0, .34, .34, 1.4, '#ffffff', 'plain', 0, 0, .785); for (const s of [-1, 1]) { b.box(s * .75, .25, -.05, 1.3, .05, .75, s > 0 ? '#ff6a6a' : '#ffb0a0', 'plain', 0, s * .3, s * .4); b.box(s * 1.45, .55, -.2, .6, .05, .35, '#ffe0d8', 'plain', 0, s * .5, s * .55); } b.box(0, .35, .85, .14, .7, .14, '#ffffff', 'plain', .6); b.box(0, .66, 1.12, .12, .12, .5, '#ff6a6a'); b.box(0, .4, -.85, .1, .8, .2, '#ffe0d8', 'plain', -.7); }
  };
  visual('hzfly', (w, [kind], g) => {
    g.rotation.y = w.dir;
    const things = [0, 1].map(i => model(g, 'fly-' + kind, FLYERS[kind] ?? FLYERS.paper));
    const line = mesh(g, unit, mat(w.color, .5, true), 0, .12, w.len / 2); line.scale.set(.1, .04, w.len);
    const pose = (k, f) => things.forEach((o, i) => {
      const z = k * (w.len + 2.6) - i * 2.6;
      o.position.set(Math.sin(f * 13 + i * 2) * .25, 1 + (kind === 'snow' ? 0 : Math.sin(f * 17 + i) * .3), z); o.visible = i === 0 || k > .15;
      if (kind === 'snow' || kind === 'log') o.rotation.set(z * 1.2, kind === 'log' ? 1.571 : 0, 0, 'YXZ');
      else if (kind === 'z') o.rotation.set(0, -w.dir, Math.sin(f * 9 + i) * .4);       // letters face the camera
      else o.rotation.set(Math.sin(f * 11 + i) * .2, 0, Math.sin(f * 23 + i) * (kind === 'book' ? .5 : .25));
      o.scale.setScalar(.6 + .4 * Math.min(1, f * 4));
    });
    return {
      step(f) { line.material.opacity = .25 + f * .45; pose(f < .55 ? Math.sin(f * 30) * .008 : ((f - .55) / .45), f); },
      linger: .45, after(k) { pose(1 + k * .45, 1 + k); things.forEach(o => o.scale.setScalar(Math.max(.01, 1 - k))); line.visible = false; },
      impact() { sound('whoosh', .25, 300, 900, .18, 'triangle', .07); }
    };
  });

  /* ===== the great light and the dragon ===== */
  visual('hzlight', (w, [px, pz], g) => {
    const src = S?.src ?? { x: w.x, y: 10, z: w.z - 14 }, num = (v, or) => v !== undefined && Number.isFinite(+v) ? +v : or, from = { x: num(px, w.x), z: num(pz, w.z) };
    const cone = mesh(g, tube, mat(w.color, .08, true)), core = mesh(g, tube, mat('#ffffff', .05, true));
    const pool = mesh(g, disc, mat(w.color, .3, true), 0, .1), rim = mesh(g, hoop, mat('#ffffff', .8, true), 0, .15);
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    const aim = (x, z, wide) => {
      dir.set(src.x - w.x - x, src.y - g.position.y, src.z - w.z - z);
      const len = dir.length(); dir.normalize();
      for (const [m, k] of [[cone, 1], [core, .45]]) { m.quaternion.setFromUnitVectors(up, dir); m.scale.set(wide * k, len, wide * k); m.position.set(x, 0, z).addScaledVector(dir, len / 2); }
      pool.position.set(x, .1, z); rim.position.set(x, .15, z); pool.scale.setScalar(wide); rim.scale.setScalar(wide);
    };
    return {
      step(f) { const k = ease(Math.min(1, f / .55)); aim((from.x - w.x) * (1 - k), (from.z - w.z) * (1 - k), w.r * (1.3 - .3 * k)); cone.material.opacity = .05 + f * .08; pool.material.opacity = .15 + f * .35 + (f > .75 ? Math.sin(f * 90) * .12 : 0); },
      linger: .3,
      impact() { aim(0, 0, w.r); fx?.pillar(w.x, g.position.y, w.z, w.color, w.r * .8, 8, .35); ctx.emit(w.x, g.position.y + .3, w.z, [w.color, '#fff'], { n: 26, speed: 4, up: 6, g: -1 }); sound('ray', .2, 900, 1800, .2, 'sine', .11); },
      after(k) { for (const m of [cone, core, pool, rim]) m.material.opacity *= 1 - k * .5; }
    };
  });
  visual('hzfire', (w, args, g) => {
    g.rotation.y = w.dir; if (S) S.aim = w.dir;
    const n = Math.max(4, Math.round(w.len / .7)), flames = crowd(g, 'flame', (b, l) => { l.box(0, .3, 0, .42, .6, .42, '#ff6a1f', 'plain', 0, .78); l.box(0, .66, 0, .24, .34, .24, '#ffb02e'); l.box(0, .92, 0, .1, .2, .1, '#fff0a0', 'plain', 0, .78); }, n);
    const heat = mesh(g, flat, mat(w.color, .25, true), 0, .11, w.len / 2); heat.scale.set(w.width, 1, w.len);
    const draw = (grow, reach, secs) => { for (let i = 0; i < n; i++) { const z = (i + .5) / n * w.len, on = z <= reach ? grow : 0, x = Math.sin(i * 2.4) * w.width * .32; put(flames, i, x, 0, z, on * (1 + Math.sin(secs * 21 + i) * .25), on * (1.3 + Math.sin(secs * 17 + i * 3) * .5), on, 0, i, Math.sin(secs * 9 + i) * .2); } };
    let secs = 0, spark = 0;
    return {
      step(f, dt, t) {
        secs = t; heat.material.opacity = .1 + f * .3;
        draw(f < .8 ? .22 : .22 + (f - .8) * 4, f < .8 ? w.len * (f / .8) : w.len, t);
        if (S?.src && (spark -= dt) <= 0) { spark = .05; ctx.emit(w.x + Math.sin(w.dir) * .6, g.position.y + 2.5, w.z + Math.cos(w.dir) * .6, ['#ff6a1f', '#ffd23d'], { n: 1 + (f > .75) * 3, speed: 1 + f * 2, up: .8, g: -1, life: .4, size: .2 }); }
      },
      linger: .7,
      impact() {
        for (let z = 1; z < w.len; z += 1.8) { const x = w.x + Math.sin(w.dir) * z, zz = w.z + Math.cos(w.dir) * z; ctx.emit(x, ground(x, zz) + .4, zz, ['#ff5a1f', '#ffb02e', '#fff0a0'], { n: 8, speed: 3, up: 5, g: -2, size: .3 }); }
        draw(1.5, w.len, secs); sound('roar', .3, 110, 45, .6, 'sawtooth', .15);
      },
      after(k) { secs += .016; draw(1.5 * (1 - k * k), w.len, secs); heat.material.opacity = .4 * (1 - k); }
    };
  });

  /* ===== rings that travel outward ===== */
  const WAVE = {
    bell: [(b, l) => { l.box(0, .22, 0, .22, .44, .14, '#c8fff4'); l.box(0, .62, 0, .14, .14, .1, '#8affea'); }, '#8affea'],
    organ: [(b, l) => { l.box(-.14, .12, 0, .3, .22, .16, '#ff8ac8'); l.box(0, .48, 0, .08, .62, .08, '#ffd0ea'); l.box(.14, .74, 0, .26, .1, .08, '#ffd0ea', 'plain', 0, 0, -.5); }, '#ff8ac8'],
    ripple: [(b, l) => { b.box(0, .2, 0, .85, .4, .34, '#8aa8e8', 'snow'); l.box(0, .46, 0, .6, .14, .2, '#e8f0ff'); }, '#c8d8ff'],
    root: [(b, l) => { b.box(0, .45, 0, .34, .9, .34, '#6a4830', 'bark', .18, .4); b.box(.08, 1.05, .08, .22, .5, .22, '#7a583a', 'bark', .5, .2); l.box(.14, 1.38, .18, .12, .2, .12, '#8aff6a', 'plain', .5, .2); b.box(-.25, .3, 0, .2, .6, .2, '#5c3f2a', 'bark', 0, 0, .7); }, '#8aff6a']
  };
  const CENTRE = {
    bell: (b, l) => { for (const [w, h, y] of [[1.9, .3, 0], [1.6, .5, .38], [1.3, .7, .95], [.95, .3, 1.45], [.5, .2, 1.68]]) { b.box(0, y, 0, w, h, w * .72, '#c8903a', 'metal'); b.box(0, y, 0, w * .72, h - .02, w, '#c8903a', 'metal'); } b.box(0, .06, 0, 2, .12, 2, '#e8b85a', 'metal', 0, .785); l.box(0, .95, .67, .3, .3, .04, '#8affea', 'rune'); l.box(0, -.25, 0, .34, .34, .34, '#8affea', 'plain', .6, .6); b.box(0, 2.05, 0, 2.4, .34, .4, '#5c3f2a', 'wood'); b.box(0, 1.85, 0, .28, .3, .28, '#3a2c28', 'metal'); },
    organ: (b, l) => { for (let i = -3; i <= 3; i++) { const h = 2.6 - Math.abs(i) * .42; b.box(i * .4, h / 2, 0, .32, h, .32, '#d8b060', 'metal'); b.box(i * .4, h + .08, 0, .4, .16, .4, '#f0d080', 'metal'); l.box(i * .4, h * .3, .17, .18, .14, .03, '#3a1420'); } b.box(0, .2, .3, 3, .4, .8, '#6a2a48', 'wood'); b.box(0, .48, .6, 2.6, .12, .3, '#fff6f0', 'bone'); for (let x = -1.1; x < 1.2; x += .34) b.box(x, .57, .54, .12, .08, .18, '#2a1420'); },
    ripple: (b, l) => { orb(b, 0, .75, 0, .75, '#98b8f0', 'snow'); b.box(0, 1.6, 0, .9, .5, .9, '#a8c8f8', 'snow'); b.box(0, 2.05, 0, .5, .45, .5, '#c8d8ff', 'snow'); b.box(0, 2.45, 0, .22, .4, .22, '#e8f0ff'); l.box(.4, 1.1, .66, .24, .5, .08, '#ffffff', 'plain', -.3, .5); },
    root: (b, l) => { orb(b, 0, .5, 0, .65, '#5c3f2a', 'bark'); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.box(Math.cos(a) * .8, .25, Math.sin(a) * .8, .9, .26, .26, '#6a4830', 'bark', 0, -a, -.25); b.box(Math.cos(a) * .35, 1.2, Math.sin(a) * .35, .18, 1, .18, '#7a583a', 'bark', Math.sin(a) * .6, 0, -Math.cos(a) * .6); l.box(Math.cos(a) * .7, 1.75, Math.sin(a) * .7, .22, .22, .22, '#8aff6a', 'plain', .6, .6); } l.box(0, .75, .64, .5, .3, .06, '#e8ff9a'); }
  };
  visual('hzring', (w, [kind, count, gap, time], g) => {
    count = +count || 3; gap = +gap || .55; time = +time || 1.15;
    const [piece, tone] = WAVE[kind] ?? WAVE.ripple, heart = group(g, 0, kind === 'bell' ? 2.4 : kind === 'ripple' ? 1.6 : 0, 0), body = model(heart, 'centre-' + kind, CENTRE[kind] ?? CENTRE.ripple, true);
    const bands = Array.from({ length: count }, (_, i) => {
      const r = 1.4 + i * 1.9 + .95, n = Math.round(r * TAU / .8), inst = crowd(g, 'wave-' + kind, piece, n), line = mesh(g, hoop, mat(tone, .7, true), 0, .16 + i * .01);
      return { r, n, inst, line, at: i * gap + time, hit: false };
    });
    function draw(t) {
      let toll = 0;
      for (const b of bands) {
        const run = clamp((t - b.at + time) / time, 0, 1), after = t - b.at, rise = after < 0 ? run * .18 : Math.max(0, 1 - after * 2.6) * 1.25;
        if (after > 0) toll = Math.max(toll, Math.max(0, 1 - after * 2));
        b.line.visible = run > 0 && after < .25; b.line.scale.setScalar(Math.max(.1, b.r * ease(run)));
        b.inst.visible = run > 0 && after < .42;
        for (let k = 0; k < b.n; k++) { const a = k / b.n * TAU, r = after < 0 ? b.r * ease(run) : b.r + Math.sin(k * 2.7) * .25; put(b.inst, k, Math.cos(a) * r, kind === 'organ' || kind === 'bell' ? rise * .3 : 0, Math.sin(a) * r, .9, Math.max(.05, rise * (.8 + Math.sin(k * 5.1) * .25)), .9, 0, -a + Math.PI / 2, 0); }
        if (after >= 0 && !b.hit) {
          b.hit = true;
          if (after < .3 && nearMe(w.x, w.z, 14)) { const note = { bell: [330, 325], organ: [262 * (1 + bands.indexOf(b) * .25), 260 * (1 + bands.indexOf(b) * .25)], ripple: [900, 300], root: [120, 60] }[kind] ?? [330, 300]; ctx.tone?.(note[0], note[1], .45, kind === 'root' ? 'sawtooth' : 'triangle', .11); ctx.shake?.(.12); }
          for (let k = 0; k < 10; k++) { const a = k * TAU / 10 + bands.indexOf(b); ctx.emit(w.x + Math.cos(a) * b.r, g.position.y + .2, w.z + Math.sin(a) * b.r, [tone, '#ffffff'], { n: 2, speed: 1.5, up: 3, size: .16 }); }
        }
      }
      body.rotation.z = kind === 'bell' ? Math.sin(t * 7) * (.12 + toll * .35) : 0;
      if (kind === 'ripple') { const fall = clamp(t / (time * .8), 0, 1); heart.position.y = 3.4 * (1 - fall * fall); body.scale.set(1 + toll * .3 + (fall >= 1 ? .2 : 0), fall >= 1 ? .55 + toll * .2 : 1, 1 + toll * .3 + (fall >= 1 ? .2 : 0)); }
      else body.scale.set(1 + toll * .12, 1 - toll * .1, 1 + toll * .12);
      if (kind === 'organ') body.position.y = Math.abs(Math.sin(t * 9)) * .08;
    }
    return { step(f, dt, t) { heart.scale.setScalar(ease(Math.min(1, t * 4))); draw(t); }, linger: .4, after(k) { draw(w.time + k * .4); heart.scale.setScalar(Math.max(.01, 1 - k)); } };
  });

  /* ===== floor squares ===== */
  const DISCO = ['#ff5ad8', '#5ad8ff', '#ffd23d', '#8aff6a'];
  visual('hztile', (w, [kind, hue], g) => {
    const s = w.width, c = kind === 'disco' ? DISCO[+hue % 4] : w.color;
    g.position.z += w.len / 2;
    const pane = mesh(g, flat, mat(kind === 'disco' ? c : '#1a0a38', kind === 'disco' ? .22 : .45), 0, .1); pane.scale.set(s - .16, 1, s - .16);
    const frame = model(g, 'frame' + kind + (+hue % 4) + s, (b, l) => { for (const q of [-1, 1]) { l.box(q * (s / 2 - .09), .1, 0, .1, .08, s - .1, c); l.box(0, .1, q * (s / 2 - .09), s - .1, .08, .1, c); for (const p of [-1, 1]) l.box(q * (s / 2 - .14), .16, p * (s / 2 - .14), .24, .2, .24, '#ffffff'); } });
    const bits = crowd(g, 'mote' + c, (b, l) => l.box(0, 0, 0, .2, .2, .2, c), 9);
    const place = (grow, secs) => { for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * s * .28, z = ((i / 3 | 0) - 1) * s * .28; if (kind === 'disco') put(bits, i, x, .12 + grow * (.4 + Math.abs(Math.sin(i * 2.3 + secs * 13)) * 1.1), z, 1.3, Math.max(.05, grow * (4 + Math.sin(i * 7 + secs * 17) * 3)), 1.3); else put(bits, i, x + Math.sin(secs * 2 + i) * .25, .2 + ((secs * .9 + i * .37) % 1) * (.6 + grow * 2), z, .5 + grow * .5, undefined, undefined, secs + i, secs * 2, 0); } };
    let secs = 0;
    return {
      step(f, dt, t) { secs = t; frame.scale.set(f < .2 ? .5 + f * 2.5 : 1, 1, f < .2 ? .5 + f * 2.5 : 1); pane.material.opacity = (kind === 'disco' ? .14 + f * .3 : .3 + f * .45) + (f > .7 ? Math.sin(t * 40) * .12 : 0); place(kind === 'disco' ? 0 : f * .4, t); },
      linger: .35,
      impact() { pane.material.color.set(kind === 'disco' ? '#ffffff' : '#000000'); pane.material.opacity = .85; place(1, secs); fx?.sparks(w.x, g.position.y + .3, w.z + w.len / 2, [c, '#fff'], 8, 6, 6); sound('beat', .2, kind === 'disco' ? 130 : 700, kind === 'disco' ? 45 : 90, .18, kind === 'disco' ? 'square' : 'sine', .15); },
      after(k) { secs += .016; place(1 - k, secs); pane.material.opacity = .85 * (1 - k); if (kind !== 'disco') pane.position.y = .1 - k * .06; frame.scale.setScalar(1 - k * .4); }
    };
  });
  visual('hzball', (w, args, g) => {
    const hang = group(g, 0, 4.6, 0);
    const ball = model(hang, 'mirror', (b, l) => { orb(b, 0, 0, 0, .75, '#c8d0e8', 'metal'); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = -.7 + i / 26 * 1.4, r = Math.sqrt(1 - y * y / .6) * .72; l.box(Math.cos(a) * r, y, Math.sin(a) * r, .14, .14, .14, DISCO[i % 4], 'plain', 0, -a); } b.box(0, 1.2, 0, .08, .9, .08, '#5a5a6a', 'metal'); }, true);
    const rays = DISCO.map((c, i) => { const p = group(hang), m = mesh(p, tube, mat(c, .12, true), 0, -2.5, 0); m.scale.set(.6, 5, .6); return p; });
    return { step(f, dt, t) { hang.scale.setScalar(ease(Math.min(1, f * 4))); ball.rotation.y = t * 2.4; rays.forEach((p, i) => p.rotation.set(Math.sin(t * 3 + i * 1.6) * .6, t + i * 1.57, Math.cos(t * 2 + i) * .5)); hang.position.y = 4.6 - Math.max(0, f - .85) * 2; } };
  });

  /* ===== time stops ===== */
  visual('hzsand', (w, args, g) => {
    const hang = group(g, 0, 3.6, 0);
    const glass = model(hang, 'sandblock', (b, l) => { for (const [y, s] of [[.62, 1.15], [.3, .72], [0, .34], [-.3, .72], [-.62, 1.15]]) b.box(0, y, 0, s, .3, s, Math.abs(y) > .5 ? '#c8a85a' : '#e8c890', Math.abs(y) > .5 ? 'metal' : 'sand'); for (const x of [-.55, .55]) for (const z of [-.55, .55]) b.box(x, 0, z, .12, 1.3, .12, '#8a6a3a', 'metal'); l.box(0, .3, .38, .2, .2, .04, '#8ae8ff', 'rune'); }, true);
    const grains = crowd(g, 'grain', (b, l) => l.box(0, 0, 0, .13, .13, .13, '#ffd9a0'), 16);
    const shade = mesh(g, hoop, mat(w.color, .8, true), 0, .14);
    const place = y => { for (let i = 0; i < 16; i++) put(grains, i, Math.sin(i * 2.4) * (.15 + i * .045), Math.max(.05, y - .9 - i * .17), Math.cos(i * 2.4) * (.15 + i * .045), 1, undefined, undefined, i, i, 0); };
    return {
      step(f) { const y = f < .88 ? 3.6 : 3.6 * (1 - ((f - .88) / .12) ** 2); hang.position.y = y + .4; hang.rotation.set(.25, 1, .2); place(f < .88 ? 3.6 : y); shade.scale.setScalar(w.r * (1.25 - .25 * f)); },
      linger: .12,
      impact() { fx?.sparks(w.x, g.position.y + .3, w.z, ['#ffd9a0', '#8ae8ff'], 18, 9, 5); ctx.emit(w.x, g.position.y + .2, w.z, ['#e8c890', '#c8a060', '#fff0c0'], { n: 36, speed: 6, up: 4, size: .2 }); ctx.ring(w.x, g.position.y, w.z, '#ffd9a0', w.r + .5, .3); hang.visible = grains.visible = shade.visible = false; sound('sand', .2, 300, 60, .3, 'sawtooth', .12); }
    };
  });

  /* ===== spikes ===== */
  visual('hzspike', (w, [plate], g) => {
    const s = w.r / 1.5, n = 3;
    const spikes = group(g);
    const teeth = model(spikes, 'teeth', (b, l) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const x = i * .75, z = j * .75; b.box(x, .2, z, .34, .5, .34, '#8a8e9e', 'metal'); b.box(x, .62, z, .24, .42, .24, '#b8bece', 'metal'); b.box(x, .98, z, .14, .36, .14, '#dfe4f0', 'metal'); l.box(x, 1.24, z, .07, .2, .07, '#ff6a6a'); } });
    teeth.scale.set(s, 1.15, s);
    const glow = mesh(g, flat, mat(w.color, .2, true), 0, .12); glow.scale.set(2.2 * s, 1, 2.2 * s);
    if (!+plate) model(g, 'grate', GRATE).scale.set(s, 1, s);
    return {
      step(f) { spikes.position.y = -1.2 + (f > .6 ? .12 + Math.sin(f * 80) * .03 : 0); spikes.visible = f > .6; glow.material.opacity = .12 + f * .45 + (f > .7 ? Math.sin(f * 60) * .15 : 0); },
      linger: .65,
      impact() { spikes.visible = true; spikes.position.y = 0; glow.material.opacity = .7; fx?.sparks(w.x, g.position.y + 1, w.z, ['#ffffff', '#ff8a8a'], 10, 7, 4); if (nearMe(w.x, w.z, 8)) sound('spike', .12, 2200, 500, .08, 'square', .07); },
      after(k) { spikes.position.y = -Math.max(0, k - .55) / .45 * 1.4; spikes.visible = k < .95; glow.material.opacity = .7 * (1 - k); }
    };
  });
  const GRATE = (b, l) => {
    b.box(0, .03, 0, 2.5, .06, 2.5, '#4a4452', 'stone'); for (const q of [-1, 1]) { b.box(q * 1.22, .07, 0, .2, .08, 2.6, '#8a6a4a', 'metal'); b.box(0, .07, q * 1.22, 2.6, .08, .2, '#8a6a4a', 'metal'); }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { b.box(i * .75, .065, j * .75, .42, .02, .42, '#0c080c'); l.box(i * .75, .078, j * .75, .12, .01, .12, '#8a2a30'); }
  };

  /* ===== floods and high ground ===== */
  const ISLES = {
    bones: (b, l) => {
      for (let i = 0; i < 9; i++) { const a = i * .7, d = i ? 1.15 : 0; b.box(Math.cos(a) * d, .07 + i * .002, Math.sin(a) * d, i ? 1.7 : 2.4, .12, i ? .55 : 2.4, i % 2 ? '#e8dcc0' : '#f4ead0', 'bone', 0, -a + 1.57 * (i % 3)); }
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = Math.cos(a) * 2.25, z = Math.sin(a) * 2.25; if (i === 2 || i === 3) continue; b.box(x, .35, z, .2, .7, .2, '#f4ead0', 'bone', Math.sin(a) * -.35, 0, Math.cos(a) * .35); b.box(x * 1.04, .76, z * 1.04, .34, .2, .34, '#e8dcc0', 'bone', 0, a); }
      b.box(-1.5, .46, -1.3, .9, .65, .8, '#f4ead0', 'bone', 0, .7); b.box(-1.28, .16, -1.06, .66, .2, .5, '#d8c8a8', 'bone', 0, .7); l.box(-1.44, .52, -.9, .2, .18, .04, '#2a1a10', 'plain', 0, .7); l.box(-1.14, .52, -1.14, .2, .18, .04, '#2a1a10', 'plain', 0, .7);
    },
    wafers: (b, l) => {
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (Math.abs(i) + Math.abs(j) > 3) continue; b.box(i * .88, .07, j * .88, .84, .12, .84, (i + j) % 2 ? '#e8b868' : '#d89c50', 'sand'); b.box(i * .88, .135, j * .88, .48, .02, .48, '#f4d08a', 'sand'); }
      for (const [x, z, c] of [[-1.8, -.9, '#ff5a8a'], [1.8, -.9, '#5ad8ff'], [0, -2.2, '#ffd23d'], [1.8, .9, '#8aff6a'], [-1.8, .9, '#c85aff']]) { b.box(x, .4, z, .14, .55, .14, '#fff6f0'); orb(b, x, .84, z, .24, c); }
    },
    wax: (b, l) => {
      for (const [x, z] of [[0, 0], [1.3, 0], [-1.3, 0], [.65, 1.12], [-.65, 1.12], [.65, -1.12], [-.65, -1.12]]) { for (const a of [0, 1.047, 2.094]) b.box(x, .08, z, 1.3, .15, .74, a ? '#ffd060' : '#ffc040', 'scale', 0, a); b.box(x, .165, z, .6, .02, .6, '#ffe89a', 'plain', 0, .5); }
      for (const [x, z, h] of [[-2, -.7, .9], [2, -.7, .6], [0, -2.1, 1.1]]) { b.box(x, h / 2, z, .46, h, .46, '#ffd878', 'scale', 0, .5); l.box(x, h + .04, z, .26, .08, .26, '#fff0b0'); }
    }
  };
  visual('hzisle', (w, [x2, z2, kind], g) => {
    const spots = [[0, 0], [+x2 - w.x, +z2 - w.z]], R = 2.4;
    const cells = S?.tiles?.length ? S.tiles : Array.from({ length: 100 }, (_, i) => [w.x + (i % 10 - 4.5) * 1.5, w.z + ((i / 10 | 0) - 4.5) * 1.5]);
    const flood = new THREE.InstancedMesh(flat, mat(w.color, .2), cells.length); flood.frustumCulled = false; g.add(flood);
    const foam = crowd(g, 'foam' + w.color, (b, l) => l.box(0, 0, 0, .26, .26, .26, tint(w.color, .45)), 60), by = g.position.y;
    const level = (y, secs) => {
      cells.forEach(([x, z], i) => put(flood, i, x - w.x, ground(x, z) - by + y + Math.sin(secs * 3 + x * .9 + z * .7) * .025, z - w.z, 1.5, 1, 1.5));
      for (let i = 0; i < 60; i++) { const [x, z] = cells[Math.floor(hash(i * 77) * cells.length)], k = (secs * .9 + hash(i)) % 1; put(foam, i, x - w.x + hash(i + 5) - .5, ground(x, z) - by + y + .04, z - w.z + hash(i + 9) - .5, y > 0 ? Math.sin(k * Math.PI) * (.6 + hash(i + 3)) : 0); }
    };
    const isles = spots.map(([x, z]) => {
      const p = group(g, x, ground(w.x + x, w.z + z) - by, z), base = model(p, 'isle-' + kind, ISLES[kind] ?? ISLES.bones);
      const ring = mesh(p, hoop, mat('#ffffff', .9, true), 0, .22); ring.scale.setScalar(R);
      const shaft = mesh(p, new THREE.CylinderGeometry(R, R, 1, 24, 1, true), mat('#8affb0', .1, true), 0, 1.6, 0); shaft.scale.y = 3.2; shaft.userData.ownGeo = true;
      const arrow = model(p, 'arrow', (b, l) => { l.box(0, .5, 0, .28, .7, .2, '#8aff6a'); for (const [y, wide] of [[.05, .95], [-.17, .66], [-.39, .36]]) l.box(0, y, 0, wide, .24, .2, y < -.3 ? '#e8ffe0' : '#8aff6a'); });
      return { p, base, ring, shaft, arrow };
    });
    let secs = 0;
    const pose = (rise, y, f) => isles.forEach((o, i) => { o.base.position.y = -.2 + rise * .2; o.base.scale.set(rise, 1, rise); o.arrow.position.y = 2.7 + Math.sin(secs * 6 + i) * .25; o.arrow.rotation.y = Math.sin(secs * 2) * .4; o.ring.material.opacity = .45 + Math.abs(Math.sin(secs * 6)) * .45; o.shaft.material.opacity = .07 + f * .12; });
    return {
      step(f, dt, t) { secs = t; flood.material.opacity = .18 + f * .4; level(f < .85 ? -.14 + f * .17 : .005 + (f - .85) / .15 * .085, t); pose(ease(Math.min(1, f * 3)), 0, f); },
      linger: 1.1,
      impact() {
        for (let i = 0; i < 26; i++) { const [x, z] = pick(cells); if (spots.every(([sx, sz]) => dist(x, z, w.x + sx, w.z + sz) > R)) ctx.emit(x, ground(x, z) + .2, z, [w.color, tint(w.color, .5)], { n: 5, speed: 2.5, up: 6, size: .24 }); }
        flood.material.opacity = .8; level(.12, secs); ctx.shake?.(.25); sound('flood', .5, 90, 400, .6, 'sawtooth', .13);
      },
      after(k, dt) { secs += dt; flood.material.opacity = .8 * (1 - k * k); level(.12 - k * k * .26, secs); pose(1 - k * k, 0, 0); for (const o of isles) o.arrow.visible = false; }
    };
  });

  /* ---------- the running hazard ---------- */
  const open = (x, z) => { const i = ctx.toCell(x), j = ctx.toCell(z); return (!S.cells.size || S.cells.has(i * 1000 + j)) && !ctx.solid(i, j); };
  const roomy = (x, z, d = 1.5) => open(x, z) && open(x + d, z) && open(x - d, z) && open(x, z + d) && open(x, z - d);
  const crew = () => ctx.party().filter(p => p.alive && inside(p));
  // on a puzzle job the middle of the area is for thinking: no props there, and no nagging about them
  const thinking = p => S.quiet && Math.abs(p.x - S.mid.x) < 9.5 && Math.abs(p.z - S.mid.z) < 9.5;
  const onArea = (x, z) => open(x, z) ? { x, z } : nearest(x, z);
  function nearest(x, z) {
    let best = S.spots[0], far = 1e9;
    for (const q of S.spots) { const d = dist(q.x, q.z, x, z); if (d < far) { far = d; best = q; } }
    return best ? { x: best.x, z: best.z } : { x, z };
  }
  // a random open point between a and b away from `from`, keeping clear of the listed points
  function spot(from, a, b, clear = []) {
    for (let k = 0; k < 30; k++) {
      const t = rand(0, TAU), d = rand(a, b), x = from.x + Math.cos(t) * d, z = from.z + Math.sin(t) * d;
      if (open(x, z) && clear.every(([p, gap]) => dist(p.x, p.z, x, z) >= gap)) return { x, z };
    }
    return null;
  }
  // circles for a volley: one on each goblin (not stacked) and some around, never packed tight
  function volley(list, extra, gap = 3, own = 3.4) {
    const out = [];
    for (const p of list) if (out.every(q => dist(p.x, p.z, q.x, q.z) > 2.6)) out.push(onArea(p.x + rand(-.4, .4), p.z + rand(-.4, .4)));
    for (let k = 0; k < extra; k++) { const q = spot(pick(list), own, 9, [...list.map(p => [p, own]), ...out.map(p => [p, gap])]); if (q) out.push(q); }
    return out;
  }
  function mark(o) {
    if (!ctx.isHost()) return;
    const m = { time: 1.3, dmg: 0, knock: 9, color: S.color, ...o, x: r1(o.x), z: r1(o.z) };
    if (!m.r && m.len) {                             // a lane stops at the edge of its own area
      const B = S.box, sx = Math.sin(m.dir), sz = Math.cos(m.dir);
      let out = m.len;
      if (Math.abs(sx) > .01) out = Math.min(out, ((sx > 0 ? B.x1 + .75 : B.x0 - .75) - m.x) / sx);
      if (Math.abs(sz) > .01) out = Math.min(out, ((sz > 0 ? B.z1 + .75 : B.z0 - .75) - m.z) / sz);
      m.len = r1(Math.max(1, out));
    }
    ctx.warn(m);
  }
  const later = (secs, f) => { if (ctx.isHost()) S.queue.push({ at: now() + secs, f }); };
  function announce() {
    if (!inside(ctx.me) || thinking(ctx.me)) return;
    const key = `${ctx.floor?.() ?? 0}:${S.name}`;
    if (said === key) return; said = key;
    ctx.callout?.(S.name); ctx.toast?.(S.type === 'tide' && S.spec.safe ? S.spec.safe : HAZARD_HINTS[S.type]);
  }
  // the number of a new beat, once, on every device (quiet for the first seconds)
  function beat(every, offset = 0, key = 'main') {
    const n = Math.floor((now() - offset) / every);
    const last = S.beats[key];
    S.beats[key] = n;
    if (last === undefined || n <= last || now() - S.t0 < 2.5) return null;
    return n;
  }
  // where we are inside a repeating cycle; cycles already under way when we arrived stay quiet
  function cycle(period, calm) {
    const n = Math.floor(now() / period), t = now() - n * period;
    return n * period + calm >= S.t0 + 2.5 ? { n, t } : { n, t: 0 };
  }
  const prop = (x, z, y = 0) => { const g = group(stageRoot, x, ground(x, z) + y, z); S.props.push(g); return g; };
  const scattered = (count, gap, seed, avoid) => {         // fixed places every device agrees on
    const out = [], list = S.spots.map((q, i) => [hash(seed + i * 131), q]).sort((a, b) => a[0] - b[0]);
    for (const [, q] of list) {
      if (out.length >= count) break;
      if (!roomy(q.x, q.z) || thinking(q) || out.some(o => dist(o.x, o.z, q.x, q.z) < gap) || avoid.some(([p, d]) => dist(p.x, p.z, q.x, q.z) < d)) continue;
      out.push(q);
    }
    return out;
  };

  /* ---------- the twelve ---------- */
  const TYPES = {
    /* wind that shoves everyone, carrying things to dodge */
    gust: {
      start() {
        const n = S.name;
        S.kind = /SNORE/.test(n) ? 'z' : /PAPER/.test(n) ? 'book' : /BLIZZ/.test(n) ? 'snow' : /GALE/.test(n) ? 'log' : 'paper';
        const g = S.air = prop(0, 0); g.position.set(0, 0, 0);
        const c = S.color;
        S.streaks = crowd(g, 'streak' + c + S.kind, (b, l) => l.box(0, 0, 0, 1, 1, 1, c), 110);
        g.visible = false;
      },
      update(dt) {
        const { n, t } = cycle(8.5, 3.8), dir = hash(S.seed + n * 17) < .5 ? -1 : 1, me = ctx.me;
        const warn = t >= 3.8 && t < 5.2, blow = t >= 5.2 && t < 8.2, list = crew();
        const force = blow ? Math.min(1, (t - 5.2) * 3, (8.2 - t) * 2) : warn ? (t - 3.8) * .12 : 0;
        S.air.visible = force > 0 && inside(me);
        if (beat(8.5, 3.8) !== null && list.length) {
          announce();
          if (inside(me)) ctx.floatText?.(me.x, me.y + 2.6, me.z, dir > 0 ? `${S.name} >>>` : `<<< ${S.name}`, S.color);
          ctx.tone?.(120, 420, 1.2, S.kind === 'z' ? 'sawtooth' : 'triangle', .1);
          const lanes = [];
          for (const p of [...list].sort(() => Math.random() - .5)) if (lanes.length < 3 && lanes.every(z => Math.abs(z - p.z) > 3.4)) lanes.push(p.z + rand(-.4, .4));
          const lead = list[0];
          if (lanes.length < 2) lanes.push(lead.z + (hash(n * 5 + S.seed) < .5 ? -4 : 4));
          for (const z of lanes) {
            const p = list.reduce((a, b) => Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a);
            const x0 = clamp(p.x - dir * 9, S.box.x0 + .5, S.box.x1 - .5);
            mark({ x: x0, z: clamp(z, S.box.z0 + 1, S.box.z1 - 1), dir: dir * 1.57, len: 16, width: 1.7, time: 2, dmg: 9, knock: 12, fx: 'hzfly:' + S.kind });
          }
        }
        if (blow && me.dead <= 0 && inside(me)) me.kx += dir * 2.1 * 9 * force * dt;       // walkable against: 2.1 of 4.3
        if (force <= 0) return;
        const flat = S.kind === 'book' || S.kind === 'paper' || S.kind === 'log', secs = now();
        for (let i = 0; i < 110; i++) {
          const speed = 9 + hash(i + 3) * 8, span = 30, u = ((hash(i) * span + secs * speed) % span) - span / 2;
          const x = me.x + u * dir, z = me.z + (hash(i + 11) - .65) * 20, y = me.y + .3 + hash(i + 23) * 3.6 + Math.sin(secs * 3 + i) * .2;
          const show = i < 110 * force * (warn ? 3 : 1) ? 1 : 0;
          if (flat && i % 3 === 0) put(S.streaks, i, x, y, z, .28 * show, .04 * show, .22 * show, secs * 7 + i, secs * 3, i);
          else if (S.kind === 'snow') put(S.streaks, i, x, y, z, .16 * show, .1 * show, .1 * show);
          else put(S.streaks, i, x, y, z, (.5 + hash(i + 31)) * show * (blow ? 1 : .5), .035 * show, .035 * show);
        }
        if (blow && Math.random() < dt * 14 && me.dead <= 0 && inside(me)) ctx.emit(me.x - dir * .4, me.y + .1, me.z, ['#ffffff', S.color], { n: 1, speed: 1, up: 1, life: .4, size: .1 });
      }
    },

    /* things from above: wax, meteors, lightning, stone, stingers, ice, lava */
    rain: {
      start() {
        const look = S.spec.fx, n = S.name;
        S.shot = look === 'wax' ? 'hzfall:wax' : look === 'boom' ? (/LAVA/.test(n) ? 'hzfall:lava' : 'hzfall:meteor') : look === 'zap' ? (/STING/.test(n) ? 'hzfall:stinger' : 'hzbolt') : look === 'ice' ? 'hzfall:ice' : 'hzfall:rock';
      },
      update() {
        const n = beat(2.6), list = crew(); if (n === null || !list.length) return;
        announce();
        const drop = (q, time, r = 1.5) => mark({ x: q.x, z: q.z, r, time, dmg: 12, knock: 9, fx: S.shot });
        if (n % 4 === 3) {                       // a storm front walks through one goblin
          const p = list[n % list.length], a = rand(0, TAU);
          for (let k = -2; k <= 2; k++) later((k + 2) * .22, () => { const x = p.x + Math.cos(a) * k * 2.7, z = p.z + Math.sin(a) * k * 2.7; if (open(x, z)) drop({ x, z }, 1.15, 1.35); });
        } else for (const q of volley(list, 3 + Math.min(2, list.length))) drop(q, 1.35);
      }
    },

    /* one enormous footfall, pawn or hammer blow at a time */
    stomp: {
      start() { S.look = S.spec.look ?? 'foot'; },
      update() {
        const n = beat(3.8), list = crew(); if (n === null || !list.length) return;
        announce();
        const p = list[n % list.length], flip = n % 2;
        const land = (q, r, side) => mark({ x: q.x, z: q.z, r, time: 1.75, dmg: 18, knock: 15, fx: `hzstomp:${S.look},${side}` });
        if (S.look === 'foot' && n % 2) {           // a walk: left, right, left
          const d = hash(S.seed + n) < .5 ? -1 : 1;
          for (let k = 0; k < 3; k++) later(k * .65, () => land(onArea(p.x + d * (k - 1) * 5.2, p.z + (k % 2 ? 1.5 : -1.5)), 2.5, 0));
        } else if (S.look === 'pawn' && n % 3 === 2) {       // check: three on a diagonal
          const d = flip ? 1 : -1;
          for (let k = -1; k <= 1; k++) later((k + 1) * .5, () => land(onArea(p.x + k * 4.4, p.z + k * d * 4.4), 2.4, k ? 0 : 1));
        } else {
          const q = onArea(p.x + rand(-.5, .5), p.z + rand(-.5, .5));
          land(q, 3, flip);
          if (S.look === 'hammer') later(2.1, () => mark({ x: q.x, z: q.z, r: 5.6, width: 3.2, time: .9, dmg: 7, knock: 7, fx: 'wave' }));
        }
      }
    },

    /* clock hand, marbles, carousel horses, cleavers and the ghost train */
    sweep: {
      start() {
        S.look = S.spec.look ?? 'ball';
        if (S.look !== 'hand') return;
        const m = S.mid, dial = prop(m.x, m.z, .02), c = S.color;
        model(dial, 'dial', (b, l) => {
          for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, big = i % 5 === 0; (big ? l : b).box(Math.sin(a) * 2.8, .02, Math.cos(a) * 2.8, big ? .18 : .08, .04, big ? .6 : .26, big ? c : '#8a6a3a', big ? 'plain' : 'metal', 0, a); b.box(Math.sin(a) * 3.3, .01, Math.cos(a) * 3.3, .38, .03, .14, '#c8962a', 'metal', 0, a); }
          b.box(0, .08, 0, .9, .16, .9, '#c8962a', 'metal'); b.box(0, .1, 0, .9, .15, .9, '#c8962a', 'metal', 0, .785); l.box(0, .2, 0, .3, .1, .3, c, 'plain', 0, .785);
        });
      },
      update() {
        const look = S.look, n = beat(look === 'hand' ? 6 : look === 'train' ? 6.5 : look === 'knife' ? 4 : 3.8), list = crew();
        if (n === null || !list.length) return;
        announce();
        const p = list[n % list.length], d = hash(S.seed + n * 7) < .5 ? -1 : 1, B = S.box;
        const lane = (o, time, width, extra) => mark({ time, width, dmg: 16, knock: 14, fx: 'hzsweep:' + look, ...o, len: r1(o.len), ...extra });
        if (look === 'hand') {
          const m = S.mid, a = Math.atan2(p.x - m.x, p.z - m.z), far = clamp(dist(p.x, p.z, m.x, m.z) + 4, 11, 20);
          for (let k = 0; k < 5; k++) later(k * .8, () => { const t = a + d * (k - 2) * .55; lane({ x: m.x + Math.sin(t) * 2.4, z: m.z + Math.cos(t) * 2.4, dir: Math.atan2(Math.sin(t), Math.cos(t)), len: far - 2.4 }, 1.25, 1.6); });
        } else if (look === 'knife') {             // chop, chop, chop across the board
          const cx = clamp(p.x, B.x0 + 3.6, B.x1 - 3.6);
          for (let k = 0; k < 3; k++) later(k * .5, () => lane({ x: cx + d * (k - 1) * 3.6, z: clamp(p.z - 4.5, B.z0 - .5, B.z1 - 8), dir: 0, len: 9 }, 1.3, 1.8));
        } else if (look === 'train') {
          lane({ x: d > 0 ? B.x0 : B.x1, z: clamp(p.z + rand(-.8, .8), B.z0 + 1.5, B.z1 - 1.5), dir: d * 1.57, len: B.x1 - B.x0 + 1 }, 2.3, 2.8, { dmg: 20, knock: 18 });
        } else if (n % 3 === 2) {                  // straight down the floor toward the camera
          const z0 = Math.max(B.z0 + .5, p.z - 11);
          const px = clamp(p.x, B.x0, B.x1);
          for (const x of [px, px + (px < S.mid.x ? 5.4 : -5.4)]) lane({ x, z: z0, dir: 0, len: Math.min(18, B.z1 + 1 - z0) }, 1.7, 2.1);
        } else {
          [p.z + rand(-.5, .5), p.z - d * 5.6].forEach((z, k) => { const s = k ? -d : d, x0 = clamp(p.x - s * 11, B.x0, B.x1); later(k * .55, () => lane({ x: x0, z: clamp(z, B.z0 + 1, B.z1 - 1), dir: s * 1.57, len: clamp(Math.abs((s > 0 ? B.x1 : B.x0) - x0) + 1, 6, 23) }, 1.7, 2.1)); });
        }
      }
    },

    /* a searchlight from on high, or a dragon leaning over the north edge */
    beam: {
      start() {
        S.fire = /DRAGON|FIRE|BREATH/.test(S.name);
        const B = S.box, x = S.mid.x;
        if (S.fire) {
          let z = B.z0 + 1; while (z < S.mid.z && !open(x, z)) z += 1.5;
          S.src = { x, y: ground(x, z) + 2.4, z };
          const head = S.head = prop(x, z - 1.2); head.scale.setScalar(1.5);
          model(head, 'dragonneck', (b, l) => { for (let i = 0; i < 6; i++) { const u = i / 5; b.box(0, 1.9 - u * u * 1.8, -1.6 - i * .75, 1.5 - u * .4, 1.3 - u * .2, .95, '#8a2a20', 'scale'); b.box(0, 2.7 - u * u * 1.8, -1.6 - i * .75, .24, .55, .45, '#ffb02e', 'bone', .6); } }, true);
          const skull = S.skull = group(head, 0, 2.1, -.9);
          model(skull, 'dragonhead', (b, l) => {
            b.box(0, .25, .2, 2.1, 1.2, 1.8, '#a83424', 'scale'); b.box(0, .12, 1.75, 1.35, .7, 1.5, '#a83424', 'scale'); b.box(0, .32, 2.5, 1.45, .4, .35, '#8a2a20', 'scale'); b.box(0, .85, .1, 1.5, .25, 1.4, '#8a2a20', 'scale');
            for (const s of [-1, 1]) { b.box(s * .72, .85, 1, .5, .34, .6, '#8a2a20', 'scale', 0, 0, -s * .25); l.box(s * .72, .6, 1.14, .42, .28, .06, '#ffe23d'); l.box(s * .72, .6, 1.18, .08, .28, .04, '#2a0a00'); b.box(s * .8, 1.25, -.55, .34, .34, 1.3, '#f0dcb0', 'bone', .55, s * .2); b.box(s * .96, 1.75, -1.3, .2, .2, .8, '#f0dcb0', 'bone', .8, s * .3); b.box(s * 1.2, .2, -.3, .5, .9, .14, '#d85a30', 'cloth', 0, s * .5); l.box(s * .35, .42, 2.69, .18, .14, .04, '#ff9a2e'); for (const z of [1.3, 1.8, 2.35]) b.box(s * .58, -.3, z, .14, .32, .14, '#fff4d8', 'bone'); }
          }, true);
          S.jaw = group(skull, 0, -.32, .3);
          model(S.jaw, 'dragonjaw', (b, l) => { b.box(0, -.15, .9, 1.2, .34, 2.4, '#8a2a20', 'scale'); b.box(0, -.36, .6, .9, .2, 1.7, '#d8a860', 'scale'); l.box(0, .04, .5, .7, .06, 1.3, '#ff8a1f'); for (const s of [-1, 1]) for (const z of [1, 1.5, 2]) b.box(s * .5, .14, z, .13, .28, .13, '#fff4d8', 'bone'); }, true);
        } else {
          S.src = { x, y: 11, z: B.z0 - 6 };
          const lamp = S.lamp = prop(x, B.z0 - 6); lamp.position.y = 11;
          model(lamp, 'lantern', (b, l) => { orb(l, 0, 0, 0, .8, '#fff2a8'); l.box(0, 0, 0, 1.2, 1.2, 1.2, '#ffffff', 'plain', .7, .7); for (const y of [-1, 1]) { b.box(0, y, 0, 2.2, .3, 2.2, '#3a4858', 'metal'); b.box(0, y * 1.25, 0, 1.3, .25, 1.3, '#c8a850', 'metal', 0, .785); } for (const s of [-1, 1]) for (const t of [-1, 1]) b.box(s * .95, 0, t * .95, .16, 2, .16, '#3a4858', 'metal'); }, true);
        }
      },
      update(dt) {
        if (S.fire) {
          const me = ctx.me, want = S.aim ?? Math.atan2(me.x - S.src.x, me.z - S.src.z) * .6, k = Math.min(1, dt * 7);
          S.head.rotation.y += clamp(Math.atan2(Math.sin(want - S.head.rotation.y), Math.cos(want - S.head.rotation.y)), -2, 2) * k;
          const busy = [...live].some(i => i.f > .4);
          S.jaw.rotation.x += ((busy ? .7 : .08 + Math.sin(now() * 1.6) * .05) - S.jaw.rotation.x) * k;
          S.skull.position.y = 2.1 + Math.sin(now() * 1.8) * .18 - (busy ? .25 : 0);
        } else S.lamp.rotation.y = now() * 1.7;
        const n = beat(S.fire ? 4.6 : 4.8), list = crew(); if (n === null || !list.length) return;
        announce();
        const p = list[n % list.length], d = hash(S.seed + n * 3) < .5 ? -1 : 1, src = S.src;
        if (S.fire) {
          ctx.tone?.(70, 140, .8, 'sawtooth', .12);
          const a = Math.atan2(p.x - src.x, p.z - src.z), len = clamp(dist(p.x, p.z, src.x, src.z) + 5, 9, 28);
          const jet = (t, time) => mark({ x: src.x, z: src.z, dir: Math.atan2(Math.sin(t), Math.cos(t)), len: r1(len), width: 1.8, time, dmg: 13, knock: 10, fx: 'hzfire' });
          if (n % 2) for (let k = 0; k < 4; k++) later(k * .45, () => jet(a + d * (k - 1.5) * .34, 1.35));      // a slow sweep
          else for (const off of [-.5, 0, .5]) jet(a + off, 1.6);                                              // a fan with gaps
        } else {
          let from = onArea(p.x - d * 8, p.z + rand(-3, 3));
          const slope = rand(-.35, .35);
          for (let k = 0; k < 4; k++) later(k * .5, () => {
            const x = p.x + d * (k - 1.3) * 3.1, z = p.z + d * (k - 1.3) * 3.1 * slope, q = onArea(x, z);
            mark({ x: q.x, z: q.z, r: 2.1, time: 1.45, dmg: 13, knock: 9, fx: `hzlight:${r1(from.x)},${r1(from.z)}` }); from = q;
          });
        }
      }
    },

    /* sound, water or root rings rolling out from a centre */
    rings: {
      start() { const n = S.name; S.kind = /TOLL/.test(n) ? 'bell' : /ORGAN/.test(n) ? 'organ' : /ROOT/.test(n) ? 'root' : 'ripple'; },
      update() {
        const n = beat(4.8), list = crew(); if (n === null || !list.length) return;
        announce();
        const p = list[n % list.length], c = spot(p, 2.8, 5) ?? nearest(p.x, p.z), count = 3, gap = .6, time = 1.2;
        mark({ x: c.x, z: c.z, r: .8, time: (count - 1) * gap + time + .35, fx: `hzring:${S.kind},${count},${gap},${time}` });
        for (let i = 0; i < count; i++) later(i * gap, () => mark({ x: c.x, z: c.z, r: r1(1.4 + (i + 1) * 1.9), width: r1(1.4 + i * 1.9), time, dmg: 12, knock: 11, fx: 'wave' }));
      }
    },

    /* dance-floor checkers, or squares the dream forgets */
    tiles: {
      start() { S.kind = /BEAT/.test(S.name) ? 'disco' : 'forget'; },
      update() {
        const n = beat(2.2), list = crew(); if (n === null || !list.length) return;
        announce();
        const p = list[n % list.length], s = 3, ox = Math.floor(p.x / s) * s - 4.5, oz = Math.floor(p.z / s) * s - 1.5;
        const at = (i, j) => ({ x: ox + i * s, z: oz + j * s }), ok = (i, j) => { const q = at(i, j); return [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([a, b]) => open(q.x + a, q.z + b)); };
        const lit = new Set();
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (ok(i, j) && (S.kind === 'disco' ? (i + j + n) % 2 === 0 : hash(S.seed + n * 97 + i * 13 + j * 5) < .55)) lit.add(i + ',' + j);
        for (const key of [...lit]) {              // every lit square keeps a dark one next to it
          const [i, j] = key.split(',').map(Number);
          if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !lit.has((i + a) + ',' + (j + b)) && ok(i + a, j + b))) lit.delete(key);
        }
        if (S.kind === 'disco') mark({ x: clamp(ox + 1.5 * s, S.box.x0, S.box.x1), z: clamp(oz + s, S.box.z0, S.box.z1), r: .05, time: 1.45, fx: 'hzball' });
        for (const key of [...lit].slice(0, 8)) {
          const [i, j] = key.split(',').map(Number), q = at(i, j);
          mark({ x: q.x, z: q.z - s / 2, dir: 0, len: s, width: s, time: 1.45, dmg: 10, knock: 7, fx: `hztile:${S.kind},${(i + j * 2 + n) % 4}` });
        }
      }
    },

    /* great eyes: when they open, hold still */
    gaze: {
      start() {
        const B = S.box, c = S.color;
        const eyeAt = (x, y, z, size) => {
          const g = prop(x, z, y); g.scale.setScalar(size);
          model(g, 'socket' + c, (b, l) => {
            for (const q of [-1, 1]) {                                 // knotted bark lids swelling around the eye
              [[0, .82, 1.2, .42], [.78, .64, .62, .36], [1.18, .38, .44, .34], [1.45, .14, .34, .3]].forEach(([x, y, w, h], i) => { for (const m of i ? [-1, 1] : [1]) b.box(m * x, q * y, -.12, w, h, .5 - i * .04, i % 2 ? '#3a2438' : '#2c1a2c', 'bark', 0, 0, -m * q * i * .2); });
              b.box(q * 1.85, .12, -.2, .7, .18, .22, '#2a1c2c', 'bark', 0, 0, q * .45); b.box(q * 1.95, -.28, -.2, .8, .14, .2, '#2a1c2c', 'bark', 0, 0, -q * .35); l.box(q * .5, 1.08, .12, .14, .14, .04, '#6affb0', 'plain', 0, 0, .785); l.box(q * .95, -.86, .12, .1, .1, .04, '#6affb0', 'plain', 0, 0, .785);
            }
          }, true);
          const ball = group(g, 0, 0, .12);
          model(ball, 'sclera', (b, l) => { l.box(0, 0, 0, 1.9, .62, .12, '#ffe8d8'); l.box(0, 0, 0, 1.45, 1, .14, '#fff4ea'); l.box(0, 0, 0, .9, 1.24, .1, '#ffe8d8'); for (const s of [-1, 1]) { l.box(s * .75, .08, .08, .34, .05, .02, '#d84a5a', 'plain', 0, 0, s * .25); l.box(s * .7, -.18, .08, .3, .04, .02, '#d84a5a', 'plain', 0, 0, -s * .3); } }, true);
          const pupil = group(ball, 0, 0, .12);
          model(pupil, 'iris' + c, (b, l) => { l.box(0, 0, 0, .8, .8, .08, c); l.box(0, 0, -.01, .8, .8, .07, c, 'plain', 0, 0, .785); l.box(0, 0, .07, .24, .72, .04, '#12040a'); l.box(.18, .2, .1, .16, .16, .03, '#ffffff'); }, true);
          const lid = model(g, 'lid', (b, l) => { b.box(0, 0, .2, 1.95, .2, .2, '#3a2438', 'bark'); l.box(0, -.06, .32, 1.5, .05, .02, '#8affb0'); }, true);
          return { g, ball, pupil, lid, delay: S.eyes.length * .07 };
        };
        S.eyes = [];
        const edge = (x, from, to) => { let z = from; for (let k = 0; k < 20 && !open(x, z); k++) z += to; return z; };
        const w = B.x1 - B.x0;
        for (const [u, y, size] of [[.22, 3, 1.3], [.5, 4.6, 2.1], [.78, 2.8, 1.2]]) { const x = B.x0 + w * u; S.eyes.push(eyeAt(x, y, edge(x, B.z0, 1.5) - 1.2, size)); }
        for (const side of [B.x0 + .2, B.x1 - .2]) for (const u of [.35, .75]) S.eyes.push(eyeAt(side, 2.2 + u, B.z0 + (B.z1 - B.z0) * u, 1.05));
        S.near = [-1, 1].map(s => ({ ...eyeAt(S.mid.x, 3, S.mid.z, .62), side: s }));
        S.mine = prop(0, 0);
        mesh(S.mine, hoop, mat('#ffffff', .8, true)).scale.setScalar(.8);
        S.open = 0;
      },
      update(dt) {
        const { n, t } = cycle(9, 5), me = ctx.me, stir = t >= 5 && t < 6.6, watch = t >= 6.6 && t < 8.8, list = crew();
        const want = watch ? 1 : stir ? .12 + (t - 5) / 1.6 * .28 : .05;
        S.open += (want - S.open) * Math.min(1, dt * (watch ? 14 : 6));
        S.watching = (watch || (stir && t > 6.2)) && list.length > 0;
        if (beat(9, 5) !== null && list.length) {
          announce(); if (inside(me)) ctx.callout?.('DON’T MOVE...'); ctx.tone?.(60, 180, 1.5, 'sawtooth', .13);
          for (const e of S.near) { const x = me.x + e.side * rand(3, 4), z = me.z - rand(3.5, 5); e.g.position.set(x, me.y + rand(2.4, 3.2), z); }
        }
        if (watch && !S.was && list.length && inside(me)) { ctx.flash?.(S.color); ctx.tone?.(880, 870, .35, 'square', .09); ctx.floatText?.(me.x, me.y + 2.5, me.z, 'HOLD STILL!', '#ffffff'); }
        S.was = watch;
        for (const [k, e] of [...S.eyes, ...S.near].entries()) {
          const o = clamp(S.open * (1 + .1 * Math.sin(now() * 3 + k)) - (watch ? 0 : e.delay * .2), .04, 1);
          e.ball.scale.y = o; e.lid.position.y = o * .66;
          const dx = me.x - e.g.position.x, dz = me.z - e.g.position.z;
          e.pupil.position.x = watch ? clamp(dx * .06, -.45, .45) : Math.sin(now() * .7 + k) * .35;
          e.pupil.position.y = watch ? clamp(-dz * .02, -.2, .1) : 0;
          if (e.side) e.g.visible = inside(me) && (stir || watch || S.open > .15);
        }
        // judging my own goblin
        S.cool = Math.max(0, (S.cool ?? 0) - dt);
        const last = S.last ?? { x: me.x, z: me.z, a: -1 };
        const speed = Math.hypot(me.x - last.x, me.z - last.z) / Math.max(.001, dt), swung = me.attackT >= 0 && (last.a < 0 || me.attackT < last.a);
        S.last = { x: me.x, z: me.z, a: me.attackT ?? -1 };
        const judged = watch && t > 6.95 && me.dead <= 0 && inside(me);
        S.mine.visible = judged; S.mine.position.set(me.x, me.y + .12, me.z);
        S.mine.children[0].material.color.set(S.cool > 0 ? '#ff2a3d' : '#8affb0');
        const shoved = Math.hypot(me.kx ?? 0, me.kz ?? 0) > .8;                 // being knocked about is not your fault
        if (judged && S.cool <= 0 && !shoved && ((speed > .9 && speed < 30) || swung)) {
          S.cool = .8; ctx.strike?.(10, 0, 0, 0); ctx.floatText?.(me.x, me.y + 2.3, me.z, 'SEEN!', S.color);
          fx?.pillar(me.x, me.y, me.z, S.color, .7, 7, .35); ctx.shake?.(.25);
        }
      }
    },

    /* time stops: monsters freeze, sand hangs overhead, then everything drops */
    freeze: {
      start() {
        const B = S.box, x = S.mid.x, c = S.color;
        const clock = prop(x, B.z0 + .5, 5.2);
        model(clock, 'face', (b, l) => { for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; b.box(Math.sin(a) * 2.6, Math.cos(a) * 2.6, 0, .75, .4, .35, '#c8a85a', 'metal', 0, 0, -a); if (i % 2 === 0) l.box(Math.sin(a) * 2.15, Math.cos(a) * 2.15, .1, .14, i % 6 ? .3 : .55, .08, c, 'plain', 0, 0, -a); } l.box(0, 0, .3, .34, .34, .14, '#ffffff', 'plain', 0, 0, .785); }, true);
        S.hands = [[1.3, .26], [1.95, .16]].map(([len, w]) => { const h = group(clock, 0, 0, .18); model(h, 'hand' + len, (b, l) => { l.box(0, len / 2, 0, w, len, .08, '#eaffff'); l.box(0, len, 0, w * 2.2, w * 2.2, .08, c, 'plain', 0, 0, .785); }, true); return h; });
        S.glow = mesh(clock, new THREE.CircleGeometry(2.4, 32), mat(c, .1, true)); S.glow.userData.ownGeo = true;
        const air = S.air = prop(0, 0); air.position.set(0, 0, 0);
        S.grains = crowd(air, 'mote', (b, l) => l.box(0, 0, 0, .09, .09, .09, '#ffd9a0'), 130);
        S.glints = crowd(air, 'glint' + c, (b, l) => l.box(0, 0, 0, .09, .09, .09, c), 130);
        S.flow = now(); S.dial = 0;
      },
      update(dt) {
        const { n, t } = cycle(10.5, 6.5), me = ctx.me, stop = t >= 6.5 && t < 9.7, tick = t >= 5 && t < 6.5, list = crew();
        const stopped = stop && list.length > 0;
        if (stopped !== !!S.stopped) { S.stopped = stopped; if (inside(me)) ctx.flash?.(stopped ? S.color : '#ffd9a0'); ctx.tone?.(stopped ? 900 : 120, stopped ? 80 : 900, .7, 'sine', .15); if (stopped) ctx.ring(me.x, me.y, me.z, S.color, 9, .6); }
        if (tick && list.length && Math.floor(t * 2) !== S.ticked) { S.ticked = Math.floor(t * 2); ctx.tone?.(S.ticked % 2 ? 1100 : 800, 700, .05, 'square', .07); }
        if (beat(10.5, 6.5) !== null && list.length) {
          announce(); if (inside(me)) ctx.callout?.('TIME STOPS');
          for (const q of volley(list, 6 + list.length, 3.2)) mark({ x: q.x, z: q.z, r: 1.6, time: 3.2, dmg: 14, knock: 10, fx: 'hzsand' });
        }
        if (!stop) { S.flow += dt; S.dial += dt * (tick ? 2.4 : .8); }
        S.hands[0].rotation.z = -S.dial * .25; S.hands[1].rotation.z = -Math.floor(S.dial * 3) * TAU / 12;
        S.glow.material.opacity = stop ? .3 + Math.sin(now() * 8) * .06 : .08;
        for (let i = 0; i < 130; i++) {
          const y = 4.2 - ((hash(i + 40) * 4.2 + S.flow * (.6 + hash(i + 2) * .7)) % 4.2), x = me.x + (hash(i) - .5) * 17, z = me.z + (hash(i + 7) - .65) * 15;
          put(S.grains, i, x, me.y + y, z, stop ? 0 : 1, stop ? 0 : 1.6, stop ? 0 : 1);
          put(S.glints, i, x, me.y + y, z, stop ? 1.2 : 0, stop ? 1.2 : 0, stop ? 1.2 : 0, .78, .78 + i, 0);
        }
      }
    },

    /* pressure plates that fire in turns, and a line of spikes that hunts */
    spikes: {
      start() {
        S.plates = scattered(14, 5, S.seed, [[S.mid, 3.5], ...S.keep.map(q => [q, 2.6])]);
        for (const q of S.plates) { const g = prop(q.x, q.z); model(g, 'grate', GRATE); }
      },
      update() {
        const n = beat(2), list = crew(); if (n === null || !list.length) return;
        announce();
        const near = S.plates.map((q, i) => [q, i]).filter(([q, i]) => i % 3 === n % 3 && list.some(p => dist(p.x, p.z, q.x, q.z) < 15));
        for (const [q] of near.slice(0, 5)) mark({ x: q.x, z: q.z, r: 1.5, time: 1.3, dmg: 12, knock: 8, fx: 'hzspike:1' });
        if (n % 2) return;
        const p = list[(n / 2) % list.length], a = Math.floor(hash(S.seed + n) * 4) * TAU / 4;
        for (let k = -3; k <= 2; k++) later((k + 3) * .17, () => { const x = p.x + Math.cos(a) * k * 2.2, z = p.z + Math.sin(a) * k * 2.2; if (open(x, z)) mark({ x, z, r: 1.2, time: 1.1, dmg: 12, knock: 8, fx: 'hzspike:0' }); });
      }
    },

    /* pinball: bumpers that fling you, and the ball itself */
    bumpers: {
      start() {
        const places = scattered(9, 6.5, S.seed, [[S.mid, 6.5], ...S.keep.map(q => [q, 3])]);
        const NEON = ['#3affea', '#ff3ad8', '#ffd23d'];
        S.bumpers = places.map((q, i) => {
          const g = prop(q.x, q.z), c = NEON[i % 3], body = group(g), tall = group(body); tall.scale.setScalar(1.25);
          model(tall, 'bumper' + c, (b, l) => {
            for (const a of [0, .785]) { b.box(0, .16, 0, 1.7, .32, 1.7, '#3a2c68', 'metal', 0, a); b.box(0, .55, 0, 1.15, .5, 1.15, '#e8ecf8', 'metal', 0, a); l.box(0, .86, 0, 1.6, .16, 1.6, c, 'plain', 0, a); b.box(0, 1.05, 0, 1.3, .24, 1.3, '#c82a6a', 'metal', 0, a); l.box(0, 1.2, 0, .55, .08, .55, '#ffffff', 'plain', 0, a + .39); }
            for (let k = 0; k < 8; k++) l.box(Math.sin(k * .785) * .62, .55, Math.cos(k * .785) * .62, .16, .34, .16, c, 'plain', 0, k * .785);
          });
          const halo = mesh(g, hoop, mat(c, .55, true), 0, .08); halo.scale.setScalar(1.6);
          return { x: q.x, z: q.z, g, body, halo, hit: 0, c };
        });
      },
      update(dt) {
        const me = ctx.me;
        for (const o of S.bumpers) {
          o.hit = Math.max(0, o.hit - dt * 3);
          const d = dist(me.x, me.z, o.x, o.z), k = o.hit;
          if (d < 1.45 && me.dead <= 0 && k < .6 && inside(me)) {
            const a = d > .05 ? Math.atan2(me.x - o.x, me.z - o.z) : rand(0, TAU);
            me.kx = Math.sin(a) * 16; me.kz = Math.cos(a) * 16; o.hit = 1;
            ctx.floatText?.(o.x, o.g.position.y + 2, o.z, pick(['+100', '+500', '+1000', 'BOING']), o.c);
            ctx.ring(o.x, o.g.position.y + .4, o.z, o.c, 2.4, .3); fx?.sparks(o.x, o.g.position.y + 1, o.z, [o.c, '#fff'], 14, 9, 5); ctx.tone?.(600 + rand(0, 500), 1500, .12, 'square', .1); ctx.shake?.(.15);
          }
          o.body.scale.set(1 + o.hit * .3, 1 - o.hit * .2 + Math.sin(now() * 3 + o.x) * .02, 1 + o.hit * .3);
          o.halo.material.opacity = .3 + o.hit * .7 + Math.sin(now() * 5 + o.z) * .15; o.halo.scale.setScalar(1.6 + o.hit * .6);
        }
        const n = beat(4.4), list = crew(); if (n === null || !list.length) return;
        announce();
        const p = list[n % list.length], d = hash(S.seed + n * 11) < .5 ? -1 : 1, B = S.box;
        const x0 = clamp(p.x - d * 11, B.x0, B.x1), slant = rand(-.25, .25), dir = Math.atan2(d, slant);
        mark({ x: x0, z: clamp(p.z - slant * Math.abs(p.x - x0), B.z0 + 1, B.z1 - 1), dir, len: 20, width: 2.2, time: 1.7, dmg: 14, knock: 16, fx: 'hzsweep:pin' });
      }
    },

    /* a flood: only two islands stay dry */
    tide: {
      start() {
        S.tiles = [...(S.area.cells ?? [])].filter(([i, j]) => !ctx.solid(i, j)).map(([i, j]) => [ctx.toWorld(i), ctx.toWorld(j)]);
        S.kind = /CHOC/.test(S.name) ? 'wafers' : /HONEY/.test(S.name) ? 'wax' : 'bones';
      },
      update() {
        const n = beat(11.5, 4); if (n === null) return;
        const list = crew(); if (!list.length) return;
        announce(); if (inside(ctx.me)) ctx.callout?.(S.name);
        ctx.tone?.(70, 200, 2, 'sawtooth', .1);
        if (!ctx.isHost()) return;
        const all = list;                                                      // everyone the flood can reach
        const cands = S.spots.filter(q => roomy(q.x, q.z) && all.some(p => dist(p.x, p.z, q.x, q.z) < 13));
        if (!cands.length) return;
        // two islands: the pair whose farthest goblin is nearest, with a walk of a few steps
        let best = null, score = 1e9;
        for (let k = 0; k < 260; k++) {
          const a = pick(cands), b = pick(cands), apart = dist(a.x, a.z, b.x, b.z);
          if (apart < 7 || apart > 20 && all.length === 1) continue;
          const each = all.map(p => Math.min(dist(p.x, p.z, a.x, a.z), dist(p.x, p.z, b.x, b.z))), far = Math.max(...each);
          const s = far + Math.abs(Math.min(...each) - 4.5) * .5 + Math.random() * 1.5;
          if (s < score) { score = s; best = [a, b, far]; }
        }
        if (!best || best[2] > 17) return;          // somebody is too far away: hold the flood
        const [a, b, far] = best, time = r1(clamp(1.6 + far / 3.4, 3.2, 6.4));
        mark({ x: a.x, z: a.z, r: .05, time, fx: `hzisle:${r1(b.x)},${r1(b.z)},${S.kind}` });
        mark({ x: a.x, z: a.z, dir: r1(b.x), len: r1(b.z), r: 2.4, time, dmg: 15, knock: 9, fx: 'safe' });
      }
    }
  };

  /* ---------- public ---------- */
  function start(spec, area) {
    stop();
    if (!spec || !area || !TYPES[spec[0]]) return;
    const [type, o = {}] = spec;
    const list = area.cells ?? [];
    let box = area.box;
    if (!box) { const is = list.map(c => c[0]), js = list.map(c => c[1]); box = { i0: Math.min(...is), i1: Math.max(...is), j0: Math.min(...js), j1: Math.max(...js) }; }
    const W = ctx.toWorld, B = { x0: W(box.i0), x1: W(box.i1), z0: W(box.j0), z1: W(box.j1) };
    const cell = p => Array.isArray(p) ? { x: W(p[0]), z: W(p[1]) } : null;
    S = {
      type, spec: o, area, quiet: !!area.quiet, name: o.name ?? type.toUpperCase(), color: /^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#ff3b4f', box: B,
      cells: new Set(list.map(([i, j]) => i * 1000 + j)), t0: now(), beats: {}, queue: [], props: [], eyes: [],
      seed: (ctx.floor?.() ?? 1) * 7919 + (area.k ?? 0) * 613 + (list[0]?.[0] ?? 0) * 61 + (list[0]?.[1] ?? 0),
      // open points for placing things, sorted so every device reads the same list
      spots: list.filter(([i, j]) => !ctx.solid(i, j)).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([i, j]) => ({ x: W(i), z: W(j) })),
      keep: [...(area.points ?? []), ...(area.slots ?? [])].map(cell).filter(Boolean)
    };
    S.mid = cell(area.middle) ?? { x: (B.x0 + B.x1) / 2, z: (B.z0 + B.z1) / 2 };
    TYPES[type].start?.();
  }
  function update(dt) {
    const t = now();
    for (let i = lingering.length - 1; i >= 0; i--) {
      const e = lingering[i]; e.t += dt;
      if (e.t >= e.time) { remove(e.g); lingering.splice(i, 1); } else e.step?.(e.t / e.time, dt);
    }
    for (const item of live) if (Math.abs(t - item.seen) > 1.5) { item.gone = true; live.delete(item); remove(item.g); }        // its marker vanished
    if (!S) return;
    if (ctx.isHost()) for (let i = 0; i < S.queue.length; i++) if (t >= S.queue[i].at) { const [q] = S.queue.splice(i--, 1); if (t - q.at < 1) q.f(); }
    TYPES[S.type].update(dt);
  }
  function stop() {
    for (const e of lingering) remove(e.g);
    lingering.length = 0;
    for (const item of live) {
      if (!S) { item.g.parent?.remove(item.g); continue; }       // nothing was running: a marker brings its picture back
      item.gone = true; callOff(item.w); remove(item.g);         // the job is over: this strike never lands
    }
    live.clear();
    if (S) for (const g of S.props) remove(g);
    S = null;
    for (const t of made.values()) t.traverse(o => o.geometry?.dispose());
    made.clear();
  }
  const frozen = () => !!S && (S.type === 'gaze' ? !!S.watching : S.type === 'freeze' && !!S.stopped);
  return { start, update, stop, frozen };
}
