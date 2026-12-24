// The fight frame under the small bosses (bosses_c.js, bosses_d.js): pips for health, a weak point that opens,
// timed moves with warnings, host state as a short list of numbers, camera and death. It is the frame of the road
// bosses, kept here on its own so those fights can change theirs without moving these.
export function createBossFrame(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS, TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k, bump = (t, a, b, f = .3) => ramp(t, a, a + f) * (1 - ramp(t, b - f, b));
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, rand = (a, b) => a + Math.random() * (b - a);
  const seeded = s => { let v = (Math.abs(Math.floor(s * 9301 + 49297)) % 2147483646) + 1; return () => (v = v * 16807 % 2147483647) / 2147483647; };
  const hyp = Math.hypot, angle = (dx, dz) => Math.atan2(dx, dz), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  /* ================= small model helpers ================= */
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  // one merged blocky model; `see` ones dissolve when they come between the camera and the goblin
  function model(parent, build, { x = 0, y = 0, z = 0, see = false, dense = 1.2, shadow = true } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l);
    const m = b.mesh(g, see ? M.world : M.body); l.mesh(g, see ? M.worldGlow : M.glow);
    if (m && shadow) m.castShadow = true;
    return g;
  }
  // a rounded lump made of stacked octagonal slabs (works with kit builders and layers art)
  function blob(b, x, y, z, rx, ry, rz, c, kind = 'plain', n = 5) {
    for (let i = 0; i < n; i++) {
      const u = -1 + (i + .5) * 2 / n, f = Math.sqrt(1 - u * u * .86), h = ry * 2 / n;
      b.box(x, y + u * ry, z, rx * 2 * f, h + .012, rz * 1.5 * f, c, kind);
      b.box(x, y + u * ry, z, rx * 1.5 * f, h + .006, rz * 2 * f, c, kind);
    }
  }
  // a chain of blocks from a to b, sagging
  function limb(b, a, c, w0, w1, color, kind = 'plain', n = 6, sag = 0) {
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, w = lerp(w0, w1, u), x = lerp(a[0], c[0], u), y = lerp(a[1], c[1], u) - Math.sin(u * Math.PI) * sag, z = lerp(a[2], c[2], u);
      const len = hyp(c[0] - a[0], c[1] - a[1], c[2] - a[2]) / n;
      const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2];
      b.box(x, y, z, w, w, len + w * .45, color, kind, -Math.atan2(dy, hyp(dx, dz)), angle(dx, dz), 0);
    }
  }
  // stretch a unit-long model (built along +z from 0) between two points
  function span(g, ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = hyp(dx, dy, dz) || .001;
    g.position.set(ax, ay, az); g.rotation.set(-Math.atan2(dy, hyp(dx, dz)), angle(dx, dz), 0, 'YXZ'); g.scale.z = len;
  }

  /* ================= the shared fight frame ================= */
  const BASE = ['t', 'pips', 'mv', 'mt', 'seq', 'out'];
  const FAST = 1e6;                              // a very large max so one lucky crit never skips a fight

  function makeFight(spec, b, params) {
    const F = {
      spec, b, params, root: new THREE.Group(), own: [], geo: {}, S: { t: 0, pips: spec.pips, mv: 0, mt: 0, seq: 0, out: -1 },
      seen: {}, anims: [], hits: 0, lastHp: 0, weakOpen: false, swings: [], crew: [], dt: 0, host: false, wide: false, dead: 0,
      laid: {}, done: new Set(), stamps: {}
    };
    for (const k of spec.keys) F.S[k] = 0;
    (ctx.stage?.add ? ctx.stage : ctx.scene).add(F.root);
    F.geo.box = new THREE.BoxGeometry(1, 1, 1); F.geo.disc = new THREE.CircleGeometry(1, 40); F.geo.hoop = new THREE.RingGeometry(.84, 1, 40);
    F.soft = (color, opacity, add = true) => {
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
      F.own.push(m); return m;
    };
    F.mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
    // a flat glowing ring on the floor, used for every "stand here" and "bonk this" cue
    F.cue = (color, r = 1, parent = F.root) => {
      const g = group(parent); const rim = F.mesh(g, F.geo.hoop, F.soft(color, .85)), fill = F.mesh(g, F.geo.disc, F.soft(color, .2));
      rim.rotation.x = fill.rotation.x = -Math.PI / 2; g.scale.setScalar(r); g.visible = false;
      g.userData = { r, rim, fill };
      return g;
    };
    // edge detection so guests play the same feedback as the host
    F.changed = (key, value) => { const had = key in F.seen, old = F.seen[key]; F.seen[key] = value; return had && old !== value; };
    F.say = (who, line, color) => ctx.say?.(who, line, color);
    F.tone = (a, c, s, w, v, d) => ctx.tone?.(a, c, s, w, v, d);
    F.emit = (x, y, z, c, o) => ctx.emit?.(x, y, z, c, o);
    F.ring = (x, y, z, c, r, t) => ctx.ring?.(x, y, z, c, r, t);
    F.float = (x, y, z, t, c) => ctx.floatText?.(x, y, z, t, c);
    F.shake = a => ctx.shake?.(a);
    F.warn = o => { if (F.host) ctx.warn({ y: 0, ...o }); };
    F.blast = o => { if (F.host) ctx.blast({ y: 0, ...o }); };
    F.bolt = (...a) => { if (F.host) ctx.bolt(...a); };
    F.has = id => !!(ctx.has?.(id) || (Array.isArray(F.params.items) ? F.params.items.includes(id) : F.params.items?.[id]));
    F.me = () => F.crew[0];
    F.alive = () => F.crew.filter(q => q.alive);
    // goblins in one order every device agrees on
    F.sorted = () => [...F.crew].sort((p, q) => String(p.peer) < String(q.peer) ? -1 : 1);
    F.players = () => Math.max(1, F.crew.length);
    F.nearest = (x, z, list = F.alive()) => list.reduce((best, q) => !best || hyp(q.x - x, q.z - z) < hyp(best.x - x, best.z - z) ? q : best, null);
    // goblin attacks that reach a thing standing at (x, y, z) of radius r
    F.struck = (x, y, z, r = .8, reach = 2) => F.swings.filter(s => {
      const d = hyp(x - s.x, z - s.z);
      if (d > r + reach || Math.abs((s.y ?? y) - y) > 2.4) return false;
      return d < r + .7 || Math.abs(wrap(angle(x - s.x, z - s.z) - (s.face ?? 0))) < 1.35;
    });
    // start a timed move; its danger markers come from spec.moves[key].at
    F.start = (key, extra) => {
      const S = F.S; S.mv = spec.order.indexOf(key) + 1; S.mt = 0; S.seq = (S.seq + 1) % 9999;
      Object.assign(S, extra);
      F.marks = spec.moves[key].at?.(F) ?? []; F.fired = 0;
    };
    F.move = () => F.S.mv ? spec.order[F.S.mv - 1] : null;
    F.pip = (n = 1) => { if (F.host) F.S.pips = Math.max(0, F.S.pips - n); };
    // move or remove a piece of the arena floor (only when it actually changes)
    F.floor = (id, patch) => { const key = JSON.stringify(patch); if (F.laid[id] !== key) { F.laid[id] = key; L()?.set(id, patch); } };
    F.once = tag => { if (F.done.has(tag)) return false; if (F.done.size > 400) F.done.clear(); F.done.add(tag); return true; };
    // seconds since a value last changed, on this device (used to play floor changes in)
    F.since = (key, value) => { const s = F.stamps[key]; if (!s) F.stamps[key] = [value, -99]; else if (s[0] !== value) F.stamps[key] = [value, F.S.t]; return Math.max(0, F.S.t - F.stamps[key][1]); };
    F.status = (key, dur) => ctx.status?.(key, { dur });
    // something in the arena catches the local goblin: once per tag, a Roll gets through
    F.touch = (tag, hit, { dmg = 0, from, knock = 8, status } = {}) => {
      const me = F.me();
      if (!me || me.alive === false || me.dodge || F.dead || !hit(me) || !F.once(tag)) return false;
      if (dmg) { const [fx, fz] = from ?? [me.x, me.z - 1], d = hyp(me.x - fx, me.z - fz) || 1; ctx.strike?.(dmg, (me.x - fx) / d, (me.z - fz) / d, knock); }
      if (status) F.status(...status);
      return true;
    };
    spec.build(F);
    buildPips(F);
    spec.init?.(F);
    return F;
  }

  // the big pips that float over a boss: what is left of the fight
  function buildPips(F) {
    const g = F.pipRow = group(F.root), n = F.spec.pips, gap = 1.15;
    F.pipGems = Array.from({ length: n }, (_, i) => {
      const at = group(g, (i - (n - 1) / 2) * gap, 0, 0);
      const full = model(at, (b, l) => { l.box(0, 0, 0, .62, .62, .3, F.spec.color, 'plain', 0, 0, .785); l.box(0, 0, .18, .28, .28, .06, '#ffffff', 'plain', 0, 0, .785); b.box(0, 0, -.12, .86, .86, .2, '#20142c', 'metal', 0, 0, .785); }, { shadow: false });
      const empty = model(at, (b) => { b.box(0, 0, -.05, .86, .86, .2, '#20142c', 'metal', 0, 0, .785); b.box(0, 0, .08, .4, .4, .08, '#5a4a6a', 'metal', 0, 0, .785); }, { shadow: false });
      empty.visible = false;
      return { at, full, empty };
    });
  }
  function viewPips(F) {
    const S = F.S, at = F.spec.pipAt(F);
    F.pipRow.position.set(at[0], at[1], at[2]); F.pipRow.rotation.x = -.3;
    F.pipRow.visible = !F.dead && F.b.intro <= .6;
    F.pipGems.forEach((p, i) => {
      const on = i < S.pips; p.full.visible = on; p.empty.visible = !on;
      p.at.position.y = Math.sin(S.t * 2.2 + i * .7) * .08;
    });
    const had = F.seen.pips;
    if (F.changed('pips', S.pips) && S.pips < had) {
      for (let i = S.pips; i < had; i++) {
        const x = at[0] + (i - (F.spec.pips - 1) / 2) * 1.15;
        F.emit(x, at[1], at[2], [F.spec.color, '#ffffff', '#ffd23d'], { n: 34, speed: 7, up: 4, life: 1, size: .22 });
        F.ring(x, at[1], at[2], '#ffffff', 2.4, .35);
      }
      F.shake(.55); ctx.flash?.(F.spec.color);
      F.tone(880, 220, .35, 'square', .16); F.tone(523, 1046, .45, 'triangle', .14, .12); F.tone(110, 50, .6, 'sawtooth', .16);
      ctx.callout?.(S.pips ? F.spec.cheer[(F.spec.pips - S.pips - 1) % F.spec.cheer.length] : F.spec.finish);
    }
  }

  function freeFight(F) {
    if (!F) return;
    F.spec.free?.(F);
    F.root.parent?.remove(F.root);
    F.root.traverse(o => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); });
    Object.values(F.geo).forEach(g => g.dispose());
    F.own.forEach(m => m.dispose());
    ctx.pin?.(null);
  }

  const inZone = (w, q) => {
    const dx = q.x - w.x, dz = q.z - w.z;
    if (w.fx === 'wave') { const d = hyp(dx, dz); return d < w.r + .3 && d > (w.width ?? 0); }
    if (w.r) return hyp(dx, dz) < w.r + .3;
    const u = dx * Math.sin(w.dir) + dz * Math.cos(w.dir), v = dx * Math.cos(w.dir) - dz * Math.sin(w.dir);
    return u > -.3 && u < w.len && Math.abs(v) < w.width / 2 + .35;
  };
  function statusMarks(F, spec) {
    const k = F.move(), S = F.S;
    if (!k || !spec.moves[k].at) return;
    if (F.zoneSeq !== S.seq + k) { F.zoneSeq = S.seq + k; F.zones = spec.moves[k].at(F).filter(m => m[1].tag); }
    F.zones.forEach(([t, w], i) => { const at = t + w.time; if (S.mt >= at && S.mt < at + .25) F.touch('z' + S.seq + k + i, q => inZone(w, q), { status: w.tag }); });
  }

  // turn a spec into the boss definition the dungeon framework expects
  function boss(spec) {
    let F = null;
    spec.order = Object.keys(spec.moves ?? {});
    const keys = [...BASE, ...spec.keys];
    const def = {
      name: spec.name, title: spec.title, color: spec.color, hp: 1000, radius: spec.radius, height: spec.height, speed: 0, final: !!spec.final, moves: [], deathTime: 4.6,
      outcomes: spec.outcomes ?? ['down'],
      make: () => ({ root: new THREE.Group(), world: true, pose() {} }),
      custom: {
        map: params => spec.map(params ?? {}),
        start(b, params) {
          freeFight(F);
          F = makeFight(spec, b, params ?? {});
          b.x = spec.at[0]; b.y = spec.at[1]; b.z = spec.at[2];
          b.max = Math.max(b.max, FAST); b.hp = b.max; F.lastHp = b.hp;
          if (b.target) b.target.visible = false;
          ctx.swings?.();
          F.crew = ctx.party();
          spec.view(F, 0); viewPips(F);
        },
        update(b, dt, isHost) {
          if (!F) return;
          F.b = b; F.host = isHost; F.dt = dt; F.crew = ctx.party(); F.swings = ctx.swings?.() ?? [];
          const S = F.S;
          if (b.dead) {
            if (!F.dead) {
              F.dead = .001; ctx.pin?.(null); F.warn = F.blast = F.bolt = () => {};
              if (b.target) b.target.visible = false;
              if (F.weakRing) F.weakRing.visible = false;
              if (isHost) S.pips = 0;
              if (S.out < 0) S.out = 0;
              spec.restore?.(F);                    // whole floor again, so nobody falls during the goodbye
            }
            F.dead = b.dead;
            spec.view(F, dt); viewPips(F);
            spec.death(F, b.dead, dt);
            F.anims.forEach(f => f(dt, S.t));
            return;
          }
          if (b.intro <= 0) {
            S.t += dt;
            if (S.mv) S.mt += dt;
            if (isHost) {
              if (!F.wasHost) {                     // a guest who took over carries on from the last state
                F.wasHost = true;
                const k = F.move();
                if (k) { F.marks = spec.moves[k].at?.(F) ?? []; F.fired = F.marks.filter(m => m[0] < S.mt).length; }
              }
              // a hit on the weak point shows up as lost health; count it, then give it back
              F.hits = F.weakOpen && b.hp < F.lastHp - .5 ? 1 : 0;
              spec.host(F, dt);
              const k = F.move();
              if (k) {
                while (F.marks && F.fired < F.marks.length && F.marks[F.fired][0] <= S.mt) F.warn(F.marks[F.fired++][1]);
                if (S.mt >= spec.moves[k].dur) S.mv = 0;
              }
              b.max = Math.max(b.max, FAST);
              b.hp = b.max * S.pips / spec.pips; F.lastHp = b.hp;
            } else F.wasHost = false;
          }
          const weak = b.intro <= 0 && S.pips > 0 ? spec.weak(F) : null;
          F.weakOpen = !!weak;
          if (b.target) {
            b.target.visible = !!weak;
            if (weak) Object.assign(b.target, { x: weak.x, y: weak.y ?? 0, z: weak.z, r: weak.r, height: weak.height ?? spec.height });
          }
          if (weak) {
            F.weakRing ??= F.cue('#fff27a', 1);
            F.weakRing.visible = true; F.weakRing.position.set(weak.x, (weak.y ?? 0) + .07, weak.z); F.weakRing.scale.setScalar(weak.r * (1 + Math.sin(S.t * 8) * .08));
            if (Math.random() < dt * 14) F.emit(weak.x + rand(-1, 1) * weak.r, (weak.y ?? 0) + .2, weak.z + rand(-1, 1) * weak.r, ['#fff27a', '#ffffff'], { n: 1, speed: .2, up: 3, g: -1, life: .8, size: .12 });
          } else if (F.weakRing) F.weakRing.visible = false;
          if (F.changed('weak', !!weak) && weak) { F.tone(660, 1320, .25, 'triangle', .14); F.tone(990, 1980, .2, 'triangle', .1, .14); }
          spec.view(F, dt);
          if (b.intro <= 0 && S.pips > 0) statusMarks(F, spec);
          viewPips(F);
          F.anims.forEach(f => f(dt, S.t));
        },
        state(b) { return F ? keys.map(k => r2(F.S[k])) : []; },
        apply(b, n) {
          if (!F || !Array.isArray(n) || n.length !== keys.length) return;
          const S = F.S;
          keys.forEach((k, i) => {
            const v = n[i];
            if (!Number.isFinite(v)) return;
            // clocks run smoothly here and only snap when they have drifted
            if ((k === 't' || (k === 'mt' && n[4] === S.seq)) && Math.abs(v - S[k]) < .35) return;
            S[k] = v;
          });
        },
        dispose() { freeFight(F); F = null; },
        camera(b) {
          const c = F && spec.camera ? spec.camera(F) : spec.cam;
          return { dist: c.dist * (F?.wide ? 1.16 : 1), pitch: c.pitch, lift: c.lift, yaw: 0, track: 0 };
        },
        shot(b, camera) {
          if (!F) return false;
          F.wide = camera.aspect < 1;
          const tall = F.wide ? 1.4 : 1, c = spec.shot, look = c.look(F);
          if (b.dead) {
            const k = ease(b.dead / 3.6), a = -.55 + k * 1.0, d = c.far * tall;
            camera.position.set(look[0] * .5 + Math.sin(a) * d, look[1] + 2 + k * 4, look[2] + Math.cos(a) * d);
            camera.lookAt(look[0], look[1] + k * 1.5, look[2]);
            return true;
          }
          if (!(b.intro > .5)) return false;
          const k = ease((3.4 - b.intro) / 2.7), d = lerp(c.near, c.far, k) * tall, a = lerp(.75, 0, k);
          camera.position.set(look[0] + Math.sin(a) * d, lerp(look[1] - 2.5, look[1] + 4.5, k), look[2] + Math.cos(a) * d);
          camera.lookAt(look[0], lerp(look[1] + 1, look[1] - .5, k), look[2]);
          return true;
        },
        hud(b) {
          if (!F) return '';
          return '◆'.repeat(Math.max(0, F.S.pips)) + '◇'.repeat(spec.pips - Math.max(0, F.S.pips)) + (F.dead ? '' : ' ' + spec.hud(F));
        },
        outcome(b) { return def.outcomes[F && F.S.out > 0 ? F.S.out : 0]; }
      }
    };
    // test harnesses may look inside
    def.custom.peek = () => F;
    return def;
  }

  /* ================= shared bits of scenery and effects ================= */
  // rain that comes back when a fight is won
  function rainField(F, color = '#8ad8ff', n = 240) {
    const mat = F.soft(color, .75, false), mesh = new THREE.InstancedMesh(F.geo.box, mat, n), d = new THREE.Object3D(), R = seeded(7);
    const drops = Array.from({ length: n }, () => [(R() - .5) * 42, R() * 18, (R() - .5) * 36 - 2, 13 + R() * 6]);
    mesh.frustumCulled = false; mesh.visible = false; F.root.add(mesh);
    let t = 0;
    return amount => {
      t += F.dt; mesh.visible = amount > 0; if (!mesh.visible) return;
      mesh.count = Math.floor(n * clamp(amount, 0, 1));
      drops.forEach(([x, y, z, v], i) => {
        d.position.set(x, ((y - t * v) % 18 + 18) % 18 - .2, z); d.scale.set(.06, .75, .06); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
  }
  // a low ring of blocks, a thing many arenas need
  const ringBoxes = (n, r, f) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; f(Math.sin(a) * r, Math.cos(a) * r, a, i); } };
  // lets the lump builders draw straight into a map's merged backdrop, so far things cost no extra draw calls
  const farB = (a, ox = 0, oy = 0, oz = 0) => ({ box: (x, y, z, w, h, d, c, k, rx, ry, rz) => a.far(x + ox, y + oy, z + oz, w, h, d, c, k, rx, ry, rz) });
  // a puffy cloud built from lumps
  function cloud(b, x, y, z, s, c1, c2, seed = 1) {
    const R = seeded(seed);
    for (let i = 0; i < 5; i++) blob(b, x + (i - 2) * s * .72 + (R() - .5) * s * .4, y + (i % 2) * s * .25 + (i === 2 ? s * .3 : 0), z + (R() - .5) * s, s * (i === 2 ? 1 : .7), s * (i === 2 ? .75 : .52), s * (i === 2 ? .9 : .65), i % 2 ? c1 : c2, 'snow', 4);
  }
  const L = () => ctx.layers;
  return { boss, group, model, blob, seeded };
}
