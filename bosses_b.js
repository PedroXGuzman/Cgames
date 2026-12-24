// Shadow and parlour bosses. Each fight is a game on a layered arena: pips instead of health, and every pose,
// prop and danger is drawn from a short list of numbers, so guests see exactly what the host plays.
// Part way through every fight the arena itself changes. Each device rebuilds it from the same numbers and
// moves only its own goblin; hazards that sweep, spin or open are judged by each device for itself.
// The road's mid bosses come in three stages: at each one the boss morphs into something else (nobody can hurt
// it meanwhile), plays by a new rule, and fights back while you work. Opening it up buys a short combo of hits.

export function createBossesB(ctx) {
  const { THREE, kit } = ctx, M = kit.MATS, TAU = Math.PI * 2, HALF = Math.PI / 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const ramp = (t, a, b) => ease((t - a) / (b - a)), lerp = (a, b, k) => a + (b - a) * k, bump = (t, a, b, f = .3) => ramp(t, a, a + f) * (1 - ramp(t, b - f, b));
  const r2 = v => Math.round(v * 100) / 100, rand = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot;
  const angle = (dx, dz) => Math.atan2(dx, dz), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const seeded = s => { let v = (Math.abs(Math.floor(s * 9301 + 49297)) % 2147483646) + 1; return () => (v = v * 16807 % 2147483647) / 2147483647; };
  const HARD = 1.3;                              // every hit from these bosses lands harder than the mobs'
  const pack = (x, z) => Math.round((x + 45) * 10) * 1000 + Math.round((z + 45) * 10), unpack = v => [Math.floor(v / 1000) / 10 - 45, (v % 1000) / 10 - 45];
  const digit = (n, i, base) => Math.floor(n / base ** i) % base, setDigit = (n, i, base, d) => n + (d - digit(n, i, base)) * base ** i;

  /* ================= model helpers ================= */
  function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; }
  // one merged blocky model; `see` ones dissolve when they come between the camera and the goblin
  function model(parent, build, { x = 0, y = 0, z = 0, see = false, dense = 1.2, shadow = true } = {}) {
    const g = group(parent, x, y, z), b = kit.builder(dense), l = kit.builder(dense);
    build(b, l);
    const m = b.mesh(g, see ? M.world : M.body); l.mesh(g, see ? M.worldGlow : M.glow);
    if (m && shadow) m.castShadow = true;
    return g;
  }
  // a rounded lump made of stacked octagonal slabs
  function blob(b, x, y, z, rx, ry, rz, c, kind = 'plain', n = 5) {
    for (let i = 0; i < n; i++) {
      const u = -1 + (i + .5) * 2 / n, f = Math.sqrt(1 - u * u * .84), h = ry * 2 / n;
      b.box(x, y + u * ry, z, rx * 2 * f, h + .012, rz * 1.48 * f, c, kind);
      b.box(x, y + u * ry, z, rx * 1.48 * f, h + .006, rz * 2 * f, c, kind);
    }
  }
  // a chain of blocks from a to c, sagging
  function limb(b, a, c, w0, w1, color, kind = 'plain', n = 6, sag = 0) {
    const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], len = hyp(dx, dy, dz) / n, rx = -Math.atan2(dy, hyp(dx, dz)), ry = angle(dx, dz);
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, w = lerp(w0, w1, u);
      b.box(a[0] + dx * u, a[1] + dy * u - Math.sin(u * Math.PI) * sag, a[2] + dz * u, w, w, len + w * .45, color, kind, rx, ry, 0);
    }
  }
  // stretch a unit-long model (built along +z from 0) between two points
  function span(g, ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = hyp(dx, dy, dz) || .001;
    g.position.set(ax, ay, az); g.rotation.set(-Math.atan2(dy, hyp(dx, dz)), angle(dx, dz), 0, 'YXZ'); g.scale.z = len;
  }
  // 3x5 block letters for signs; flat ones lie on the floor, the others face south
  const GLYPH = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', Y: '101101010010010', 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 6: '111100111101111', 9: '111101111001111', '!': '010010010000010', '?': '111001011000010' };
  function word(b, text, x, y, z, s, color, flat = false) {
    const w = text.length * 4 - 1;
    [...text].forEach((ch, n) => {
      const g = GLYPH[ch]; if (!g) return;
      for (let k = 0; k < 15; k++) if (g[k] === '1') {
        const u = (n * 4 + k % 3 - w / 2 + .5) * s, v = (Math.floor(k / 3) - 2) * s;
        flat ? b.box(x + u, y, z + v, s * 1.04, .02, s * 1.04, color) : b.box(x + u, y - v, z, s * 1.04, s * 1.04, .08, color);
      }
    });
  }
  const ringBoxes = (n, r, f) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; f(Math.sin(a) * r, Math.cos(a) * r, a, i); } };
  // lets the lump builders draw into a map's merged backdrop
  const farB = a => ({ box: (x, y, z, w, h, d, c, k, rx, ry, rz) => a.far(x, y, z, w, h, d, c, k, rx, ry, rz) });

  /* ================= the shared fight frame ================= */
  const BASE = ['t', 'pips', 'mv', 'mt', 'seq', 'out', 'st', 'stt', 'mo', 'hits'];
  const MORPH = 2.8;                            // how long a change of stage takes
  const FAST = 1e6;                              // a very large max so one lucky crit never skips a fight

  function makeFight(spec, b, params) {
    const F = {
      spec, b, params, root: new THREE.Group(), own: [], geo: {}, S: {}, V: {}, seen: {}, said: {}, swings: [], crew: [], vel: new Map(), prev: new Map(),
      dt: 0, host: false, wasHost: false, marks: null, fired: 0, lastHp: 0, hit: false, weakOpen: false, dead: 0, tall: false
    };
    for (const k of BASE) F.S[k] = 0;
    for (const k of spec.keys) F.S[k] = 0;
    F.S.pips = spec.pips; F.S.out = -1; Object.assign(F.S, spec.initial);
    (ctx.stage?.add ? ctx.stage : ctx.scene).add(F.root);
    F.geo.box = new THREE.BoxGeometry(1, 1, 1); F.geo.disc = new THREE.CircleGeometry(1, 40); F.geo.hoop = new THREE.RingGeometry(.84, 1, 40);
    F.soft = (color, opacity, add = true) => {
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
      F.own.push(m); return m;
    };
    F.mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
    // a flat glowing ring on the floor for every "stand here" and "bonk this" cue
    F.cue = (color, r = 1, parent = F.root) => {
      const g = group(parent), rim = F.mesh(g, F.geo.hoop, F.soft(color, .9)), fill = F.mesh(g, F.geo.disc, F.soft(color, .22));
      rim.rotation.x = fill.rotation.x = -HALF; g.scale.setScalar(r); g.visible = false; g.userData = { rim, fill };
      return g;
    };
    F.at = (cue, x, z, r, y = .07) => { cue.visible = true; cue.position.set(x, y, z); cue.scale.setScalar(r); };
    // edge detection so guests play the same feedback as the host
    F.changed = (key, value) => { const had = key in F.seen, old = F.seen[key]; F.seen[key] = value; return had && old !== value; };
    F.once = key => F.said[key] ? false : (F.said[key] = true);
    F.say = (who, line, color) => ctx.say?.(who, line, color);
    F.tone = (a, c, s, w, v, d) => ctx.tone?.(a, c, s, w, v, d);
    F.emit = (x, y, z, c, o) => ctx.emit?.(x, y, z, c, o);
    F.ring = (x, y, z, c, r, t) => ctx.ring?.(x, y, z, c, r, t);
    F.float = (x, y, z, t, c) => ctx.floatText?.(x, y, z, t, c);
    F.shake = a => ctx.shake?.(a);
    F.callout = t => ctx.callout?.(t);
    F.toast = t => ctx.toast?.(t);
    F.warn = o => { if (F.host) ctx.warn({ y: 0, color: '#ff3b4f', ...o, dmg: Math.round((o.dmg ?? 0) * HARD) }); };
    F.bolt = (...a) => { if (F.host) ctx.bolt(...a); };
    // this device's own goblin, for dangers that are part of the arena
    F.me = () => F.crew[0];
    F.zap = (dmg, fx, fz, knock = 8) => {
      const me = ctx.me, q = F.me(), now = F.S.t;
      if (!me || !q?.alive || F.dead || now - (F.zapped ?? -9) < 1) return false;
      F.zapped = now;
      const dx = me.x - fx, dz = me.z - fz, d = hyp(dx, dz) || 1;
      ctx.strike?.(Math.round(dmg * HARD), dx / d, dz / d, knock);
      return true;
    };
    F.status = (key, opts) => ctx.status?.(key, opts);
    F.put = (x, y, z, face) => ctx.place?.(x, y, z, face);
    F.piece = (id, patch) => ctx.layers?.set?.(id, patch);
    // true on the frame this device's arena has to change shape
    F.shape = mode => { if (F.mode === mode) return false; F.was = F.mode; F.mode = mode; return true; };
    F.has = id => !!(ctx.has?.(id) || (Array.isArray(F.params.items) ? F.params.items.includes(id) : F.params.items?.[id]));
    F.alive = () => F.crew.filter(q => q.alive);
    // goblins in one order every device agrees on
    F.sorted = () => [...F.crew].sort((p, q) => String(p.peer) < String(q.peer) ? -1 : 1);
    F.nearest = (x, z, list = F.alive()) => list.reduce((best, q) => !best || hyp(q.x - x, q.z - z) < hyp(best.x - x, best.z - z) ? q : best, null);
    F.moving = q => (F.vel.get(q.peer) ?? 0) > .9;
    // goblin attacks that reach a thing standing at (x, z) of radius r
    F.struck = (x, z, r = .8, reach = 1.7, y = 0) => F.swings.filter(s => {
      const d = hyp(x - s.x, z - s.z);
      if (d > r + reach || Math.abs((s.y ?? y) - y) > 2.2) return false;
      return d < r + .6 || Math.abs(wrap(angle(x - s.x, z - s.z) - (s.face ?? 0))) < 1.35;
    });
    F.go = (st, extra) => { F.S.st = st; F.S.stt = 0; if (extra) Object.assign(F.S, extra); };
    // start a timed move; its danger markers come from spec.moves[key].at
    F.start = key => {
      const S = F.S; S.mv = spec.order.indexOf(key) + 1; S.mt = 0; S.seq = (S.seq + 1) % 9999;
      F.marks = spec.moves[key].at?.(F) ?? []; F.fired = 0;
    };
    F.move = () => F.S.mv ? spec.order[F.S.mv - 1] : null;
    F.drop = n => { if (F.host) F.S.pips = clamp(F.S.pips - (n ?? 1), 0, F.spec.pips); };
    // which of the three stages this is, and how far the look of stage n has grown in (0 to 1, the same everywhere)
    F.stage = () => spec.stages ? (F.S.pips > spec.stages[0] ? 1 : F.S.pips > spec.stages[1] ? 2 : 3) : 1;
    F.grow = n => { const s = F.stage(); return s < n ? 0 : s > n || !(F.S.mo > 0) ? 1 : ease(1 - F.S.mo / MORPH); };
    // open it up: the next few blows each count
    F.open = st => { F.go(st); F.S.hits = 0; };
    F.combo = max => {
      const S = F.S;
      if (!F.hit || S.pips <= 0 || S.t - (F.lastHit ?? -9) < .2) return false;
      F.lastHit = S.t;
      const was = F.stage(); F.drop(1); S.hits++;
      return S.hits >= max || S.pips <= 0 || F.stage() !== was;
    };
    spec.build(F);
    buildPips(F);
    return F;
  }

  // the big pips over a boss: what is left of the fight
  const pipX = (spec, i) => (i - (spec.pips - 1) / 2) * (spec.stages ? .78 : 1.2) + (spec.stages ? (Math.floor(i * 3 / spec.pips) - 1) * .55 : 0);
  function buildPips(F) {
    const g = F.pipRow = group(F.root), n = F.spec.pips;
    F.pipGems = Array.from({ length: n }, (_, i) => {
      const at = group(g, pipX(F.spec, i), 0, 0);
      if (F.spec.stages) at.scale.setScalar(.66);
      const full = model(at, (b, l) => { l.box(0, 0, 0, .66, .66, .3, F.spec.color, 'plain', 0, 0, .785); l.box(0, 0, .18, .3, .3, .06, '#ffffff', 'plain', 0, 0, .785); b.box(0, 0, -.12, .92, .92, .2, '#1c1028', 'metal', 0, 0, .785); }, { shadow: false });
      const empty = model(at, b => { b.box(0, 0, -.05, .92, .92, .2, '#1c1028', 'metal', 0, 0, .785); b.box(0, 0, .08, .42, .42, .08, '#5a4a6a', 'metal', 0, 0, .785); }, { shadow: false });
      empty.visible = false;
      return { at, full, empty };
    });
  }
  function viewPips(F) {
    const S = F.S, at = F.spec.pipAt(F);
    F.pipRow.position.set(at[0], at[1], at[2]); F.pipRow.rotation.x = -.3;
    F.pipRow.visible = !F.dead && !(F.b.intro > .6);
    F.pipGems.forEach((p, i) => {
      const on = i < S.pips; p.full.visible = on; p.empty.visible = !on;
      p.at.position.y = Math.sin(S.t * 2.2 + i * .7) * .09;
    });
    const had = F.seen.pips;
    if (F.changed('pips', S.pips) && S.pips < had) {
      for (let i = S.pips; i < had; i++) {
        const x = at[0] + pipX(F.spec, i);
        F.emit(x, at[1], at[2], [F.spec.color, '#ffffff', '#ffd23d'], { n: 36, speed: 7, up: 4, life: 1, size: .24 });
        F.ring(x, at[1], at[2], '#ffffff', 2.4, .35);
      }
      F.shake(.55); ctx.flash?.(F.spec.color);
      F.tone(880, 220, .35, 'square', .15); F.tone(523, 1046, .45, 'triangle', .14, .12); F.tone(110, 50, .6, 'sawtooth', .15);
      if (!S.pips || S.hits <= 1) F.callout(S.pips ? F.spec.cheer[(F.spec.pips - S.pips - 1) % F.spec.cheer.length] : F.spec.finish);
      if (S.hits > 1) { F.float(at[0], at[1] - 1.6, at[2], 'COMBO x' + Math.round(S.hits) + '!', '#ffe14d'); F.tone(500 + S.hits * 220, 900 + S.hits * 320, .2, 'square', .14); }
    }
  }

  function freeFight(F) {
    if (!F) return;
    F.spec.free?.(F);
    F.root.parent?.remove(F.root);
    F.root.traverse(o => { o.geometry?.dispose(); o.isInstancedMesh && o.dispose(); });
    Object.values(F.geo).forEach(g => g.dispose());
    F.own.forEach(m => m.dispose());
    ctx.pin?.(null); ctx.hideMe?.(false);
  }

  // turn a spec into the boss definition the dungeon framework expects
  function boss(spec) {
    let F = null;
    spec.order = Object.keys(spec.moves ?? {});
    const keys = [...BASE, ...spec.keys], clocks = new Set(['t', 'mt', 'stt', 'mo']);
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
          b.max = Math.max(b.max || 0, FAST); b.hp = b.max; F.lastHp = b.hp; b.invuln = 0;
          if (b.target) Object.assign(b.target, { visible: false, x: spec.at[0], y: -30, z: spec.at[2], r: .1 });
          ctx.swings?.();
          F.crew = ctx.party();
          spec.view(F, 0); viewPips(F);
        },
        update(b, dt, isHost) {
          if (!F) return;
          F.b = b; F.host = isHost; F.dt = dt; F.crew = ctx.party(); F.swings = ctx.swings?.() ?? [];
          for (const q of F.crew) {
            const p = F.prev.get(q.peer), v = p && dt > 0 ? hyp(q.x - p[0], q.z - p[1]) / dt : 0;
            F.vel.set(q.peer, (F.vel.get(q.peer) ?? 0) * .7 + Math.min(v, 12) * .3); F.prev.set(q.peer, [q.x, q.z]);
          }
          const S = F.S;
          if (b.dead) {
            if (!F.dead) {
              F.dead = .001; ctx.pin?.(null); F.warn = F.bolt = () => {};
              if (b.target) b.target.visible = false;
              if (F.weakRing) F.weakRing.visible = false;
              S.pips = 0; S.mv = 0; if (S.out < 0) S.out = 0;
              spec.dies?.(F);
            }
            F.dead = b.dead; S.t += dt;
            // whatever the game drops for the win lands on the floor, within reach
            const [lx, lz] = spec.loot ?? [0, 3];
            b.x = lx; b.y = 0; b.z = lz;
            spec.view(F, dt); viewPips(F);
            spec.death(F, b.dead, dt);
            return;
          }
          if (!(b.intro > 0)) {
            S.t += dt; S.stt += dt;
            if (S.mv) S.mt += dt;
            if (isHost) {
              if (!F.wasHost) {                     // a guest who took over carries on from the last state
                F.wasHost = true;
                const k = F.move();
                if (k) { F.marks = spec.moves[k].at?.(F) ?? []; F.fired = F.marks.filter(m => m[0] < S.mt).length; }
                spec.takeover?.(F);
              }
              // a hit on the weak point shows up as lost health; count it, then give it back
              F.hit = F.weakOpen && b.hp < F.lastHp - .5;
              if (S.mo > 0) { S.mo = Math.max(0, S.mo - dt); S.stt = 0; S.mv = 0; }
              else {
                const was = F.stage();
                spec.host(F, dt);
                if (S.pips > 0 && F.stage() !== was) { S.mo = MORPH; S.mv = 0; S.hits = 0; spec.morph(F); }
              }
              const k = F.move();
              if (k) {
                while (F.marks && F.fired < F.marks.length && F.marks[F.fired][0] <= S.mt) F.warn(F.marks[F.fired++][1]);
                if (S.mt >= spec.moves[k].dur) S.mv = 0;
              }
              b.max = Math.max(b.max, FAST);
              const left = S.pips > 0 ? S.pips : spec.holding?.(F) ? .05 : 0;
              b.hp = b.max * left / spec.pips; F.lastHp = b.hp;
            } else { F.wasHost = false; F.lastHp = b.hp; }
            if (F.changed('seq', S.seq) && F.move()) spec.moves[F.move()].cue?.(F);
          }
          const weak = !(b.intro > 0 || S.mo > 0) ? spec.weak(F) : null;
          F.weakOpen = !!weak;
          if (b.target) {
            b.target.visible = !!weak;
            if (weak) Object.assign(b.target, { x: weak.x, y: weak.y ?? 0, z: weak.z, r: weak.r, height: weak.height ?? 3 });
          }
          if (weak) {
            F.weakRing ??= F.cue('#fff27a', 1);
            F.at(F.weakRing, weak.x, weak.z, weak.r * (1.15 + Math.sin(S.t * 8) * .08), (weak.y ?? 0) + .09);
            if (Math.random() < dt * 18) F.emit(weak.x + rand(-1, 1) * weak.r, (weak.y ?? 0) + .2, weak.z + rand(-1, 1) * weak.r, ['#fff27a', '#ffffff'], { n: 1, speed: .2, up: 3.5, g: -1, life: .9, size: .14 });
          } else if (F.weakRing) F.weakRing.visible = false;
          if (F.changed('weak', !!weak) && weak) { F.tone(660, 1320, .25, 'triangle', .14); F.tone(990, 1980, .2, 'triangle', .1, .14); F.float(weak.x, (weak.y ?? 0) + 2.6, weak.z, 'BONK!', '#fff27a'); }
          spec.view(F, dt);
          viewMorph(F, dt);
          viewPips(F);
        },
        state() { return F ? keys.map(k => r2(F.S[k])) : []; },
        apply(b, n) {
          if (!F || !Array.isArray(n) || n.length !== keys.length) return;
          const S = F.S, newSt = n[6] !== S.st, newMove = n[4] !== S.seq;
          keys.forEach((k, i) => {
            const v = n[i];
            if (!Number.isFinite(v)) return;
            // clocks run smoothly here and only snap when they have drifted
            if (clocks.has(k) && Math.abs(v - S[k]) < .35 && !(k === 'stt' && newSt) && !(k === 'mt' && newMove)) return;
            S[k] = v;
          });
        },
        dispose() { freeFight(F); F = null; },
        camera() {
          const c = F && spec.camera ? spec.camera(F) : spec.cam, tall = F?.tall;
          const close = F?.S.mo > 0 ? 1 - .2 * Math.sin(Math.PI * clamp(1 - F.S.mo / MORPH, 0, 1)) : 1;
          return { dist: c.dist * (tall ? 1.18 : 1) * close, pitch: c.pitch + (tall ? .06 : 0), lift: c.lift, yaw: 0, track: 0 };
        },
        // the entrance and the goodbye have their own camera; returns false the rest of the time
        shot(b, camera) {
          if (!F) return false;
          F.tall = camera.aspect < 1;
          if (b.dead > def.deathTime + .4) return false;       // the show is over: back to your goblin
          const far = F.tall ? 1.4 : 1, c = spec.shot, look = c.look(F);
          if (b.dead) {
            const k = ease(b.dead / 3.8), a = -.5 + k * .9, d = c.far * far;
            camera.position.set(look[0] * .5 + Math.sin(a) * d, look[1] + 2 + k * 3.5, look[2] + Math.cos(a) * d);
            camera.lookAt(look[0], look[1] + k, look[2]);
            return true;
          }
          if (!(b.intro > .5)) return false;
          const k = ease((3.4 - b.intro) / 2.7), d = lerp(c.near, c.far, k) * far, a = lerp(.7, 0, k);
          camera.position.set(look[0] + Math.sin(a) * d, lerp(look[1] - 1.5, look[1] + 4.5, k), look[2] + Math.cos(a) * d);
          camera.lookAt(look[0], lerp(look[1] + 1, look[1] - .8, k), look[2]);
          return true;
        },
        hud() {
          if (!F) return '';
          return '◆'.repeat(Math.max(0, F.S.pips)) + '◇'.repeat(spec.pips - Math.max(0, F.S.pips)) + (F.dead ? '' : ' ' + spec.hud(F));
        },
        outcome() { return def.outcomes[F && F.S.out > 0 ? F.S.out : 0]; }
      }
    };
    def.custom.peek = () => F;                  // test harnesses may look inside
    return def;
  }

  // the change of stage, the same for all of them: a flash, a whirl of sparks round the boss, and a burst
  function viewMorph(F, dt) {
    const spec = F.spec, S = F.S;
    if (!spec.stages) return;
    const busy = S.mo > 0, [x, y, z] = spec.core(F), cols = [spec.color, '#ffffff', '#ffe14d'];
    if (F.changed('stage', F.stage()) && S.pips > 0) {
      F.callout(spec.stageCall[F.stage() - 2]); F.shake(1); ctx.flash?.(spec.color);
      F.tone(60, 420, 2.2, 'sawtooth', .2); F.tone(220, 880, 1.6, 'square', .1, .4);
      for (let i = 0; i < 3; i++) F.ring(x, .1 + i * .1, z, i % 2 ? '#ffffff' : spec.color, 3 + i * 2.6, .4 + i * .2);
    }
    if (busy && dt) {
      const k = 1 - S.mo / MORPH;
      for (let i = 0; i < 3; i++) { const a = S.t * 9 + i * TAU / 3, r = 3.6 * (1 - k * .5); F.emit(x + Math.sin(a) * r, .3 + k * y * 2, z + Math.cos(a) * r, cols, { n: 2, speed: .6, up: 3, g: -1, life: .7, size: .3 }); }
      F.shake(.05);
    }
    if (F.changed('morphing', busy) && !busy && S.pips > 0) {
      F.shake(.8); F.tone(900, 90, .6, 'square', .18); F.emit(x, y, z, cols, { n: 70, speed: 11, up: 6, life: 1.2, size: .32 }); F.ring(x, .12, z, '#ffffff', 7, .5);
    }
  }

  // many copies of one merged model in a single draw call (per material)
  function swarm(parent, build, n, glow = false) {
    const tmp = new THREE.Group(), b = kit.builder(1);
    build(b);
    const geo = b.mesh(tmp, glow ? M.glow : M.body).geometry, im = new THREE.InstancedMesh(geo, glow ? M.glow : M.body, n);
    im.frustumCulled = false; im.count = 0; parent.add(im);
    return im;
  }
  const tmpObj = new THREE.Object3D();
  function put(im, i, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    tmpObj.position.set(x, y, z); tmpObj.rotation.set(rx, ry, rz, 'YXZ'); tmpObj.scale.set(sx, sy, sz); tmpObj.updateMatrix(); im.setMatrixAt(i, tmpObj.matrix);
    im.instanceMatrix.needsUpdate = true;
  }

  // push the local goblin out of a big body
  function shove(x, z, r) {
    const me = ctx.me; if (!me) return;
    const dx = me.x - x, dz = me.z - z, d = hyp(dx, dz) || 1;
    if (d < r + .38) ctx.push?.(dx / d * (r + .38 - d) * 9, dz / d * (r + .38 - d) * 9);
  }

  /* =====================================================================
     1. MAGISTRATE VELL, the moth who taxes shadows
     Three ways to win: tiptoe the jars out while he dozes (ghost), swap his ledger and make him
     lunge into his own jar (con), or smash jars so giant freed shadows fight for you (riot).
     ===================================================================== */
  const vell = (() => {
    const JARS = [[-9.4, -4.4], [9.4, -4.4], [-10.2, 2.2], [10.2, 2.2], [-9.4, 8.8], [9.4, 8.8]], DOOR = [0, 10.9], LECTERN = [-5.2, -6.6], SEAT = [0, -12.2], DROP = [0, -5.2], BIG = [[-5.2, -.6], [5.2, -.6], [0, 1.6]];
    const FUR = '#efe3c8', FUR_D = '#c8b69a', ROBE = '#8c2244', ROBE_D = '#561430', WING = '#a4548e', WING_D = '#3c1a4c', WING_L = '#d88aae', GOLD = '#ffc94a', GOLD_D = '#a87420', INK = '#160c26', EYE = '#2a1650', LID = '#d8c6a8', WOOD = '#5a3224', WOOD_L = '#8a5230', VIOLET = '#9a7cff', CYAN = '#7ae8ff';
    const DOZE = 11.6, peeks = F => F.S.miss >= 4 ? [5] : F.phase() === 1 ? [3.4, 8] : [2.6, 6, 9.2], peekLen = F => F.S.miss >= 4 ? 1.15 : 1.6, warnLen = F => F.S.miss >= 4 ? 1.3 : .75;
    // the inside of his biggest jar, south of the court: where the team is "filed" twice a fight
    const JZ = 30, JR = 9, FLASH = [1.3, 2.7, 4.1];
    const shakeAt = S => { const n = Math.floor(S.stt / 3.2); return { at: S.stt - n * 3.2, dir: (S.seq * 1.7 + n * 2.4) % TAU }; };
    const tongueAt = S => S.seq + .85 * S.stt + 1.1 * Math.sin(S.stt * .55);
    const crackAt = S => { const a = S.seq * 1.9 + S.swap * 2.6; return [Math.sin(a) * 8.2, JZ + Math.cos(a) * 8.2]; };
    // is he peeking (2), about to (1), or asleep (0)?
    const peek = F => {
      if (F.S.st !== 1) return 0;
      for (const p of peeks(F)) { if (F.S.stt >= p && F.S.stt < p + peekLen(F)) return 2; if (F.S.stt >= p - warnLen(F) && F.S.stt < p) return 1; }
      return 0;
    };
    const beamAt = t => [Math.sin(t * 1.35) * 7.4, 1.6 + Math.cos(t * .93) * 5.6];
    const jarHome = (F, i) => {
      const a = F.S.orb, [x, z] = JARS[i], c = Math.cos(a), s = Math.sin(a), dz = z - 2;
      return a ? [clamp(x * c + dz * s, -10.6, 10.6), clamp(2 - x * s + dz * c, -5.4, 10.4)] : [x, z];
    };
    const carrier = (F, jar) => { for (let k = 0; k < 4; k++) if (digit(F.S.carry, k, 8) === jar + 1) return k; return -1; };
    const gone = (F, i) => digit(F.S.gone, i, 2) === 1;

    function map() {
      return {
        name: 'The Court of Small Shadows', line: 'Every shadow in the city is filed here, in jars.',
        theme: { sky: ['#0c0920', '#40265c'], fog: [34, 105], sun: '#c4b8ff', light: [.92, .86, 1.05], air: ['#c8a0ff', '#ffd08a'], abyss: { type: 'dark', colors: ['#0a0716', '#1a1033', '#ffb04a'] } },
        floorY: -16,
        palette: { top: '#51466e', side: '#342b4c', under: '#221a36', trim: '#d0a04e', pattern: 'stone' },
        pieces: [{ k: 'deck', x: 0, y: 0, z: 2, w: 24, d: 20, thick: 1.2 }, { k: 'disc', x: 0, y: 0, z: JZ, r: JR, hide: true }],
        start: [0, 0, 8], checkpoints: [[0, 0, 8]], marks: { start: [0, 0, 8], boss: [0, 0, SEAT[1]] }, zones: [],
        art(a) {
          const R = seeded(41);
          // checkerboard marble, inlaid flush, and the court seal in the middle
          for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) a.box(-8.75 + i * 2.5, .006, -5.5 + j * 2.5, 2.5, .012, 2.5, '#41365e', 'plain');
          for (const [r, c, n, w] of [[3.6, '#c89a48', 36, .66], [2.5, '#8a6a3a', 28, .5]]) ringBoxes(n, r, (x, z, t) => a.box(x, .016, 2 + z, w, .012, .18, c, 'metal', 0, t, 0));
          for (const s of [-1, 1]) { a.box(s * .95, .02, 1.5, 1.5, .012, .9, '#8a6fc0', 'plain', 0, s * .5, 0); a.box(s * .7, .02, 2.6, 1, .012, .7, '#6a50a0', 'plain', 0, -s * .5, 0); a.box(s * .42, .022, .55, .14, .012, .9, '#c89a48', 'metal', 0, -s * .5, 0); }
          a.box(0, .026, 2, .3, .012, 2.4, '#e8b85a', 'metal'); a.box(0, .03, .78, .5, .012, .5, '#e8b85a', 'metal', 0, .785, 0);
          for (const x of [-11.55, 11.55]) a.box(x, .01, 2, .3, .012, 19.4, '#c89a48', 'metal');
          for (const z of [-7.55, 11.55]) a.box(0, .012, z, 23.4, .012, .3, '#c89a48', 'metal');
          // a low balustrade outside the floor with tall gas lamps
          for (const s of [-1, 1]) {
            a.box(s * 12.45, .66, 2, .34, .18, 20.4, GOLD_D, 'metal'); a.box(s * 12.45, -.5, 2, .5, .4, 20.4, '#2c2244', 'stone');
            for (let z = -7.4; z <= 11.6; z += 1.3) a.box(s * 12.45, .1, z, .2, 1, .2, '#7a62a0', 'stone');
            for (const z of [-7.9, -1.3, 5.3, 12]) {
              a.box(s * 12.5, .4, z, .85, 2.2, .85, '#3c3058', 'stone'); a.box(s * 12.5, 1.6, z, 1.05, .22, 1.05, GOLD_D, 'metal');
              a.box(s * 12.5, 2.9, z, .18, 2.4, .18, '#2a2038', 'metal'); a.glow(s * 12.5, 4.45, z, .55, .7, .55, '#ffc46a'); a.box(s * 12.5, 4.95, z, .9, .22, .9, '#2a2038', 'metal'); a.box(s * 12.5, 3.98, z, .72, .16, .72, '#2a2038', 'metal'); a.box(s * 12.5, 5.2, z, .28, .28, .28, GOLD, 'metal');
              a.sparkle(s * 12.5, 4.4, z, .5, ['#ffd890'], .5, .3);
            }
          }
          for (let x = -10.5; x <= 10.5; x += 1.5) if (Math.abs(x) > 2.4) { a.box(x, .1, 12.45, .2, 1, .2, '#7a62a0', 'stone'); }
          for (const s of [-1, 1]) { a.box(s * 7.2, .66, 12.45, 9.8, .18, .34, GOLD_D, 'metal'); a.box(s * 7.2, -.5, 12.45, 9.8, .4, .5, '#2c2244', 'stone'); }
          // the bench: a great walnut desk the magistrate looms behind
          a.box(0, -3, -9.6, 17.4, 6, 2.4, '#2c1a1e', 'wood');
          a.box(0, 1.5, -9.5, 15.6, 3, 1.8, WOOD, 'wood'); a.box(0, 3.15, -9.4, 16.8, .42, 2.5, WOOD_L, 'wood'); a.box(0, 3.42, -9.4, 16.4, .12, 2.2, '#9a1c3c', 'cloth');
          a.box(0, .3, -8.55, 16.2, .5, .35, '#3a2016', 'wood'); a.box(0, 2.75, -8.55, 16.2, .22, .2, GOLD_D, 'metal');
          for (let x = -6.6; x <= 6.6; x += 2.2) if (Math.abs(x) > 1) { a.box(x, 1.5, -8.55, 1.6, 1.8, .16, '#6e3e2a', 'wood'); a.box(x, 1.5, -8.45, 1, 1.2, .08, WOOD, 'wood'); for (const y of [2.5, .5]) a.box(x, y, -8.43, 1.7, .12, .08, GOLD_D, 'metal'); }
          // the moth crest
          a.box(0, 1.6, -8.5, 2.4, 2.1, .14, '#32203e', 'wood');
          for (const s of [-1, 1]) { a.box(s * .6, 1.95, -8.38, .9, .7, .1, GOLD, 'metal', 0, 0, s * .45); a.box(s * .45, 1.25, -8.38, .6, .55, .1, GOLD_D, 'metal', 0, 0, -s * .5); a.glow(s * .62, 1.98, -8.3, .24, .24, .04, '#ffe9a0', 0, 0, .785); a.box(s * .26, 2.5, -8.36, .1, .7, .08, GOLD, 'metal', 0, 0, -s * .55); }
          a.box(0, 1.6, -8.32, .26, 1.5, .12, GOLD, 'metal');
          // things on the desk
          for (const s of [-1, 1]) {
            for (const [x, n] of [[6.8, 5], [5.6, 3]]) for (let k = 0; k < n; k++) a.box(s * x, 3.62 + k * .24, -9.4, 1.1 - (k % 2) * .14, .22, .85, ['#8a2a3a', '#2a4a6a', '#5a6a2a'][(k + n) % 3], 'cloth', 0, (R() - .5) * .5, 0);
            a.box(s * 4.2, 3.6, -9.2, .5, .16, .5, GOLD_D, 'metal'); a.box(s * 4.2, 3.95, -9.2, .2, .55, .2, '#efe6cc', 'bone'); a.fire(s * 4.2, 4.2, -9.2, ['#ffb84a', '#ffe08a'], .6);
          }
          // the gallery: tall fluted columns and drapes framing the magistrate
          for (const s of [-1, 1]) for (const [x, z, h] of [[13.8, -12.5, 9], [16.4, -6.5, 7], [9.6, -19, 18]]) {
            a.box(s * x, h / 2 - 6, z, 1.7, h + 12, 1.7, '#4a3a68', 'stone');
            for (const d of [-.5, .5]) a.box(s * x + d, h / 2, z + .88, .22, h - .6, .08, '#6a549a', 'stone');
            a.box(s * x, h + .2, z, 2.5, .5, 2.5, GOLD_D, 'metal'); a.box(s * x, h + .65, z, 2, .4, 2, '#6a549a', 'stone');
            a.box(s * x, .2, z, 2.4, .5, 2.4, GOLD_D, 'metal');
            a.glow(s * x, h + 1.25, z, .8, .8, .8, s * x > 0 ? '#ffc46a' : '#c8a0ff', .785, .785);
          }
          for (const s of [-1, 1]) for (let k = 0; k < 5; k++) a.box(s * (11 + k * .5), 11.4 - k * .5, -19 - k * .1, .7, 6 + k * 1.3, .5, k % 2 ? ROBE : ROBE_D, 'cloth');
          // a city of lit windows far below, and a great low moon
          for (let i = 0; i < 46; i++) {
            const s = i % 2 ? 1 : -1, x = s * (17 + R() * 30), z = -46 + R() * 62, h = 5 + R() * 13, top = -16 + h, w = 2.4 + R() * 2.6;
            a.far(x, -16 + h / 2, z, w, h, w, i % 3 ? '#1e1638' : '#2a1e48', 'brick'); a.far(x, top + .15, z, w + .4, .3, w + .4, '#3a2a58', 'roof');
            for (let k = 0; k < 4; k++) if (R() < .7) a.glow(x - s * (w / 2 + .04), top - 1 - k * 1.4, z + (R() - .5) * w * .7, .06, .55, .4, R() < .8 ? '#ffb85a' : '#8ae0ff');
          }
          for (let i = 0; i < 24; i++) { const x = -48 + i * 4.2 + R() * 2, z = -48 - R() * 8, h = 8 + R() * 12; a.far(x, -16 + h / 2, z, 3.6, h, 3, '#1a1232', 'brick'); for (let k = 0; k < 3; k++) if (R() < .6) a.glow(x + (R() - .5) * 2, -16 + h - 1.2 - k * 1.8, z + 1.55, .45, .65, .06, '#ffb85a'); }
          a.group(-20, 17, -44, (b, l) => { blob(l, 0, 0, 0, 5.6, 5.6, 1, '#f4e8c4', 'plain', 9); for (const [x, y, s] of [[-2, 1.4, 1.2], [1.8, -1.6, .9], [1, 2.4, .6]]) l.box(x, y, 1.5, s, s, .1, '#d8c8a0'); });
          a.sparkle(0, 5, 2, 13, ['#c8a0ff', '#ffe0a0'], 3, .25);
        }
      };
    }

    function wing(P, side) {
      const g = group(P.body, side * 2.1, 7.8, -1.4), upper = group(g), lower = group(g, 0, -.6, -.2);
      const panel = (at, rows, c, cd, eye) => model(at, (b, l) => {
        rows.forEach(([x, y, w, h], i) => {
          b.box(side * x, y, -i * .012, w, h, .34, i % 2 ? c : WING, 'fur');
          b.box(side * (x + w / 2), y, .06 - i * .012, .5, h + .14, .4, cd, 'fur');
          b.box(side * x, y + h / 2, .1, w, .22, .3, cd, 'fur');
          l.box(side * x, y + h / 2 + .16, .16, w, .1, .12, i % 2 ? '#ff9ac8' : '#c890ff');
          l.box(side * x, y - h / 2 + .06, .2, w * .5, .12, .08, '#7a3a8a');
        });
        const [ex, ey, er] = eye;
        for (const [r, col, lit, z] of [[er, INK, false, .2], [er * .76, GOLD, true, .27], [er * .52, INK, false, .34], [er * .3, CYAN, true, .41]]) (lit ? l : b).box(side * ex, ey, z, r * 1.5, r * 1.5, .1, col, 'plain', 0, 0, .785);
        l.box(side * (ex - er * .2), ey + er * .22, .5, er * .18, er * .18, .04, '#ffffff', 'plain', 0, 0, .785);
        for (const [x, y] of [[ex + 1.7, ey - 1.2], [ex + 2.2, ey + .3], [ex - 1.3, ey - 1.6]]) l.box(side * x, y, .22, .34, .34, .08, WING_L, 'plain', 0, 0, .785);
      }, { see: true });
      panel(upper, [[1.3, .3, 2.6, 2.2], [3.4, 1.3, 2.4, 3.4], [5.6, 2.2, 2.2, 4.4], [7.6, 2.9, 1.9, 4.6], [9.1, 3.5, 1.3, 3.4]], WING_L, WING_D, [6.1, 2.6, 1.55]);
      panel(lower, [[1.1, -1.4, 2.2, 1.9], [3, -2.3, 1.9, 3], [4.8, -2.9, 1.8, 3.4], [6.3, -3.2, 1.3, 2.4]], WING_L, WING_D, [3.9, -2.6, 1.05]);
      return { g, upper, lower, side };
    }

    function build(F) {
      const P = F.P = {};
      const body = P.body = group(F.root, SEAT[0], 0, SEAT[1]);
      // robe, sash, fur collar
      model(body, (b, l) => {
        blob(b, 0, 2.3, 0, 3.6, 3.1, 2.4, ROBE_D, 'cloth', 6); blob(b, 0, 5.2, 0, 3, 2.7, 2.1, ROBE, 'cloth', 6);
        b.box(0, 4.5, 2.02, 1.5, 5.6, .3, FUR, 'fur'); for (let k = 0; k < 4; k++) { b.box(0, 2.9 + k * 1.05, 2.22, .5, .5, .2, GOLD, 'metal'); l.box(-.1, 3 + k * 1.05, 2.34, .14, .14, .05, '#fff4c8'); }
        for (const s of [-1, 1]) { b.box(s * 1.25, 5, 2.05, .5, 6.6, .3, GOLD_D, 'metal', 0, 0, s * .05); b.box(s * 2.6, 3.4, 1.9, .5, 5, .4, ROBE, 'cloth', 0, 0, s * .1); }
        for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; blob(b, Math.sin(a) * 2.5, 7.45 + Math.sin(k * 2.7) * .16 - Math.max(0, Math.cos(a)) * .5, Math.cos(a) * 1.9, .82, .72, .76, k % 2 ? FUR : '#fff8e4', 'fur', 3); }
        // the chain of office
        for (let i = 0; i <= 12; i++) { const u = i / 12, x = -2 + u * 4; b.box(x, 6.8 - Math.sin(u * Math.PI) * 1.5, 2.55, .36, .36, .2, GOLD, 'metal', 0, 0, .785); }
        b.box(0, 4.9, 2.7, 1.3, 1.3, .24, GOLD, 'metal', 0, 0, .785); l.box(0, 4.9, 2.86, .6, .6, .06, VIOLET, 'plain', 0, 0, .785);
      }, { see: true });
      P.wings = [wing(P, -1), wing(P, 1)];
      // the head
      const head = P.head = group(body, 0, 8.7, .9);
      model(head, b => {
        blob(b, 0, .6, 0, 2.5, 2.05, 1.9, FUR, 'fur', 8);
        for (const s of [-1, 1]) { blob(b, s * 2.1, -.3, .1, .9, .8, .9, FUR_D, 'fur'); blob(b, s * .55, -.95, 1.55, .66, .5, .55, FUR_D, 'fur'); }
        // the magistrate's wig: rows of white curls
        for (let k = -4; k <= 4; k++) blob(b, k * .62, 2.45 - k * k * .045, .55, .46, .46, .46, k % 2 ? '#f8f4ff' : '#dcd4ea', 'fur', 3);
        blob(b, 0, 2.85, -.2, 2.1, .7, 1.5, '#ece6f6', 'fur');
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) blob(b, s * (2.55 + (k % 2) * .18), 1.5 - k * .66, -.1, .52, .42, .6, k % 2 ? '#f8f4ff' : '#cfc6e0', 'fur', 3);
      }, { see: true });
      // feathery antennae
      P.feelers = [-1, 1].map(s => {
        const g = group(head, s * 1.1, 2.6, .4);
        model(g, (b, l) => {
          let px = 0, py = 0, pz = 0;
          for (let i = 1; i <= 9; i++) {
            const x = s * (i * .34 + i * i * .022), y = i * .66 - i * i * .026, z = -i * .03;
            limb(b, [px, py, pz], [x, y, z], .3 - i * .018, .3 - i * .02, '#5a3c28', 'bark', 2);
            if (i > 1) for (const d of [-1, 1]) b.box(x + d * .36 * s, y - d * .2, z, 1.15 - i * .06, .12, .14, i % 2 ? '#a87848' : '#c89860', 'fur', 0, 0, s * (.55 - d * .9));
            px = x; py = y; pz = z;
          }
          l.box(px, py + .14, pz, .3, .3, .3, '#ffe9a0', 'plain', 0, 0, .785);
        }, { see: true });
        return { g, s };
      });
      // two great eyes and two small ones, each with its own gold monocle
      P.eyes = [[-1.15, .75, 1.82, 1.02], [1.15, .75, 1.82, 1.02], [-.52, 1.9, 1.72, .46], [.52, 1.9, 1.72, .46]].map(([x, y, z, r], n) => {
        const e = group(head, x, y, z);
        const open = model(e, (b, l) => {
          b.box(0, 0, -.14, r * 1.72, r * 1.44, .3, EYE); b.box(0, 0, -.1, r * 1.44, r * 1.72, .3, EYE);
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) l.box(i * r * .46, j * r * .46, .07, r * .24, r * .24, .03, (i + j) % 2 ? '#8a6ae8' : '#5a42b0', 'plain', 0, 0, .785);
          l.box(-r * .36, r * .4, .12, r * .34, r * .34, .04, '#ffffff');
        }, { shadow: false });
        const glare = model(e, (b, l) => { l.box(0, 0, .1, r * 1.3, r * 1.3, .06, '#ffd84a', 'plain', 0, 0, .785); l.box(0, 0, .15, r * .44, r * 1.1, .05, INK); l.box(-r * .1, r * .28, .2, r * .2, r * .2, .03, '#ffffff'); }, { shadow: false });
        const lid = model(e, b => { b.box(0, 0, 0, r * 1.9, r * 1.82, .34, LID, 'fur'); b.box(0, -r * .1, .2, r * 1.6, .12, .08, FUR_D); }, { shadow: false });
        const ring = model(e, (b, l) => {
          const n2 = r > .7 ? 16 : 10;
          ringBoxes(n2, r * 1.02, (a, c, t) => b.box(a, c, .34, r * 6.6 / n2 + .02, .17 + r * .05, .18, GOLD, 'metal', 0, 0, -t));
          l.box(r * .5, r * .56, .42, r * .34, .08, .03, '#ffffff', 'plain', 0, 0, -.8);
          for (let i = 0; i < 7; i++) b.box((n % 2 ? 1 : -1) * (r * .98 + i * .07), -r * .3 - i * .24, .3 - i * .02, .09, .2, .09, GOLD_D, 'metal');
        }, { shadow: false });
        return { e, open, glare, lid, ring, r };
      });
      // a curled proboscis
      P.tongue = model(head, (b, l) => {
        for (let i = 0; i < 15; i++) { const a = i * .46, q = 1 - i * .046; b.box(0, -1.4 - i * .045 + Math.sin(a) * q * .34, 2.05 - Math.cos(a) * q * .34 + .34, .28 - i * .011, .28 - i * .011, .28 - i * .011, i % 2 ? '#b07a5a' : '#8a5a40', 'bone', a, 0, 0); }
      }, { shadow: false });
      // long thin arms with white gloves; the right one holds the gavel
      P.arms = [-1, 1].map(s => {
        const upper = model(F.root, b => { b.box(0, 0, .5, 1.1, 1.1, 1.02, ROBE, 'cloth'); b.box(0, 0, .12, 1.45, 1.45, .2, ROBE_D, 'cloth'); }, { see: true });
        const fore = model(F.root, b => { b.box(0, 0, .5, .55, .55, 1, '#3a2a40', 'fur'); b.box(0, 0, .28, 1, 1, .42, ROBE, 'cloth'); b.box(0, 0, .93, .9, .9, .12, GOLD_D, 'metal'); }, { see: true });
        const hand = group(F.root);
        model(hand, b => {
          b.box(0, 0, 0, 1.3, .75, 1.2, '#f4f0ff', 'cloth'); b.box(-s * .75, -.1, .15, .38, .4, .8, '#f4f0ff', 'cloth', 0, -s * .5, 0);
          for (let k = -1; k <= 1; k++) { b.box(k * .42, -.05, .92, .34, .42, .8, '#f4f0ff', 'cloth', .2, 0, 0); b.box(k * .42, -.3, 1.38, .3, .34, .4, '#dcd4ea', 'cloth', .6, 0, 0); b.box(k * .42, .4, .2, .1, .04, .8, '#8a80a8'); }
        }, { see: true });
        if (s > 0) P.gavel = model(hand, (b, l) => {
          b.box(0, .15, 1.1, .34, .34, 3.4, WOOD, 'wood'); b.box(0, .15, -.6, .5, .5, .3, GOLD, 'metal');
          b.box(0, .15, 3.1, 1.4, 2.5, 1.4, WOOD_L, 'wood'); for (const y of [-1.02, 1.32]) b.box(0, y, 3.1, 1.6, .22, 1.6, GOLD, 'metal'); for (const y of [-.4, .7]) b.box(0, y, 3.1, 1.48, .14, 1.48, WOOD, 'wood');
          l.box(.72, .15, 3.1, .04, .5, .5, '#ffe9a0', 'plain', .785, 0, 0);
        }, { see: true });
        return { s, upper, fore, hand, cur: { x: s * 6, y: 4, z: -9.6 } };
      });
      // the shadow jars
      P.jars = JARS.map((_, i) => {
        const g = group(F.root);
        model(g, (b, l) => {
          b.box(0, .14, 0, 1.55, .28, 1.55, GOLD_D, 'metal'); b.box(0, .34, 0, 1.36, .14, 1.36, GOLD, 'metal');
          b.box(0, 2.3, 0, 1.42, .18, 1.42, GOLD, 'metal'); b.box(0, 2.5, 0, 1.1, .24, 1.1, WOOD_L, 'wood'); b.box(0, 2.74, 0, .5, .26, .5, GOLD_D, 'metal'); l.box(0, 2.95, 0, .24, .2, .24, CYAN, 'plain', 0, .785, 0);
          for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(x * .64, 1.33, z * .64, .12, 1.8, .12, GOLD_D, 'metal'); l.box(x * .575, 1.33, z * .575, .05, 1.7, .05, '#cfeeff'); }
          for (const z of [-1, 1]) { l.box(0, .43, z * .63, 1.2, .05, .05, CYAN); l.box(0, 2.19, z * .63, 1.2, .05, .05, CYAN); l.box(-.4, 1.75, z * .6, .07, .6, .03, '#e8faff', 'plain', 0, 0, -.35); }
          // the paper tax tag
          b.box(0, 2.0, .72, .62, .4, .06, '#fff0cc'); l.box(0, 2.05, .76, .42, .06, .02, '#8a2a4a'); l.box(0, 1.93, .76, .3, .05, .02, '#8a2a4a');
        });
        // the little shadow goblin inside, blinking
        const imp = group(g, 0, .5, 0);
        model(imp, (b, l) => { b.box(0, .34, 0, .56, .5, .42, INK); b.box(0, .82, 0, .72, .55, .55, INK); for (const s of [-1, 1]) { b.box(s * .5, .92, 0, .38, .2, .14, INK, 'plain', 0, 0, s * .42); b.box(s * .16, .06, 0, .18, .2, .24, INK); l.box(s * .17, .86, .29, .15, .13, .03, '#bff4ff'); } });
        const ring = F.cue(CYAN, 1.25, g); ring.position.y = .05;
        return { g, imp, ring };
      });
      // his own enormous jar, lowered on a chain for the con
      const big = P.big = group(F.root); big.visible = false;
      model(big, (b, l) => {
        b.box(0, .2, 0, 4.4, .4, 4.4, GOLD_D, 'metal'); b.box(0, .5, 0, 3.9, .22, 3.9, GOLD, 'metal');
        for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box(x * 1.8, 2.9, z * 1.8, .24, 4.6, .24, GOLD, 'metal'); l.box(x * 1.62, 2.9, z * 1.62, .07, 4.4, .07, '#d8f0ff'); }
        for (const y of [.75, 5.2]) for (const s of [-1, 1]) { b.box(0, y, s * 1.8, 3.6, .2, .2, GOLD_D, 'metal'); b.box(s * 1.8, y, 0, .2, .2, 3.6, GOLD_D, 'metal'); }
        for (const z of [-1.7, 1.7]) l.box(-1.1, 4.1, z, .12, 1.4, .04, '#e8faff', 'plain', 0, 0, -.35);
      }, { see: true });
      P.lid = model(big, (b, l) => { b.box(0, 0, 0, 3.9, .34, 3.9, GOLD, 'metal'); b.box(0, .34, 0, 2.8, .4, 2.8, WOOD_L, 'wood'); b.box(0, .7, 0, 1, .34, 1, GOLD_D, 'metal'); l.box(0, 1.02, 0, .55, .4, .55, VIOLET, 'plain', 0, .785, 0); for (let k = 0; k < 9; k++) b.box(0, 1.4 + k * .9, 0, .22, .7, .22, '#6a5a7a', 'metal', 0, k % 2 * HALF, 0); }, { see: true });
      P.bigRing = F.cue(GOLD, 2.4);
      // the lectern with his ledger, and the forgery waiting beside it
      const lec = P.lectern = group(F.root, LECTERN[0], 0, LECTERN[1]);
      model(lec, (b, l) => {
        b.box(0, .15, 0, 1.6, .3, 1.2, WOOD, 'wood'); b.box(0, .9, 0, .4, 1.4, .4, WOOD_L, 'wood'); b.box(0, 1.65, 0, 2.1, .2, 1.4, WOOD_L, 'wood', .34, 0, 0);
        for (const s of [-1, 1]) { b.box(s * .46, 1.82, .02, .88, .14, 1.05, '#fff0d0', 'cloth', .34, 0, 0); for (let k = 0; k < 4; k++) l.box(s * .46, 1.93 - k * .085, -.3 + k * .22, .6, .02, .05, '#5a3a6a', 'plain', .34, 0, 0); }
        b.box(0, 1.76, .02, .14, .2, 1.12, '#8a1a3a', 'cloth', .34, 0, 0);
      });
      P.forged = model(lec, (b, l) => { b.box(0, 0, 0, .95, .24, .7, '#8a1a3a', 'cloth'); b.box(0, .02, .02, .9, .16, .74, '#fff0d0'); l.box(0, .14, 0, .34, .03, .34, '#ff4a6a', 'plain', 0, .785, 0); }, { x: 1.35, y: 1.1, z: .4 });
      P.lecRing = F.cue(GOLD, 1.5); P.lecFill = F.cue('#fff0b0', 1);
      // the shadow door: deliver jars here
      const door = P.door = group(F.root, DOOR[0], 0, DOOR[1]);
      model(door, b => { for (const s of [-1, 1]) { b.box(s * 1.75, 1.7, 1, .7, 3.4, .7, '#4a3a68', 'stone'); b.box(s * 1.75, 3.55, 1, .95, .3, .95, GOLD_D, 'metal'); } for (let i = -4; i <= 4; i++) { const a = i * .34; b.box(Math.sin(a) * 1.8, 3.5 + Math.cos(a) * 1.25, 1, .72, .5, .72, '#4a3a68', 'stone', 0, 0, -a); } b.box(0, 4.95, 1.05, .6, .6, .5, GOLD, 'metal', 0, 0, .785); }, { see: true });
      P.doorGlow = model(door, (b, l) => { for (let i = 0; i < 5; i++) l.box((i - 2) * .56, .9 + (i === 2 ? .3 : i % 2 ? .16 : 0), 1.02, .3, 1.6 + (i === 2 ? .6 : i % 2 ? .32 : 0), .06, i % 2 ? '#7a62d8' : '#9a84f0'); for (const y of [.05]) l.box(0, y, .6, 2.6, .06, .9, '#8a74e8'); }, { see: true, shadow: false });
      P.doorRing = F.cue(VIOLET, 1.8, door); P.doorRing.position.y = .05;
      // the monocle he drops when he reels
      P.mono = model(F.root, (b, l) => { ringBoxes(20, 1.25, (x, z, a) => b.box(x, .22, z, .44, .34, .34, GOLD, 'metal', 0, a, 0)); l.box(0, .12, 0, 1.5, .08, 1.5, '#c8b8ff', 'plain', 0, .785, 0); l.box(-.34, .2, -.34, .7, .04, .18, '#ffffff', 'plain', 0, -.785, 0); for (let i = 0; i < 8; i++) b.box(1.3 + i * .3, .1 + i * .03, -.2 - i * .34, .14, .14, .4, GOLD_D, 'metal', 0, -.7, 0); });
      P.mono.visible = false;
      // a giant freed shadow, for the riot
      P.shadows = [0, 1, 2].map(() => {
        const g = group(F.root); g.visible = false;
        model(g, (b, l) => { blob(b, 0, 2.2, 0, 1.5, 1.5, 1.1, INK, 'plain'); blob(b, 0, 4.4, 0, 1.6, 1.25, 1.2, INK, 'plain'); for (const s of [-1, 1]) { b.box(s * 2.2, 4.9, 0, 1.7, .55, .34, INK, 'plain', 0, 0, s * .42); b.box(s * .7, .6, 0, .7, 1.2, .9, INK); l.box(s * .55, 4.55, 1.22, .5, .34, .06, '#bff4ff'); l.box(s * 1.45, 2.9, .4, .1, 1.6, .1, VIOLET, 'plain', 0, 0, s * .5); } l.box(0, 3.7, 1.22, .9, .16, .06, '#bff4ff');
          // a violet rim so the dark shape reads from behind
          for (const s of [-1, 1]) { l.box(s * 1.5, 4.4, -.7, .14, 2.2, .14, VIOLET); l.box(s * 1.42, 2.2, -.65, .14, 2.4, .14, VIOLET); l.box(s * .6, 5.72, -.3, 1.1, .14, .14, VIOLET); l.box(s * 3, 5.5, 0, .5, .14, .2, '#c4b4ff', 'plain', 0, 0, s * .42); } for (let k = 0; k < 5; k++) l.box(0, 1.6 + k * .7, -1.2 - (k < 4 ? .05 : -.1), .34, .34, .06, '#6a50c8', 'plain', 0, 0, .785); }, { see: true });
        const fists = [-1, 1].map(s => model(g, b => { b.box(0, 0, 0, 1.2, 1.2, 1.3, INK); b.box(0, .1, .7, .9, .9, .2, '#2a1a44'); }, { x: s * 2.3, y: 2.6, z: .6, see: true }));
        return { g, fists };
      });
      // the gaze: a hard bright spot with a beam from his monocle
      P.beam = group(F.root); P.beam.visible = false;
      P.beamSpot = F.cue('#ffe08a', 3, P.beam); P.beamSpot.visible = true; P.beamSpot.position.y = .09;
      P.beamMat = F.soft('#ffe9a0', .2);
      P.ray = group(F.root); const cone = F.mesh(P.ray, F.geo.box, P.beamMat, 0, 0, .5); cone.scale.set(.5, .5, 1); P.ray.visible = false;
      // a dotted line from him to whoever holds the forgery
      P.dots = Array.from({ length: 16 }, () => { const m = F.mesh(F.root, F.geo.box, F.soft('#ffd84a', .9)); m.scale.set(.3, .1, .55); m.visible = false; return m; });
      // carried-jar markers and the lifting ring
      P.lifts = [0, 1, 2, 3].map(() => F.cue('#ffffff', .8));
      // the inside of the jar: glass, a stopper far overhead, the sweeping tongue, ink, and the cracks
      const jail = P.jail = group(F.root, 0, 0, JZ); jail.visible = false;
      F.geo.cyl = new THREE.CylinderGeometry(1, 1, 1, 40);
      const floor = new THREE.MeshLambertMaterial({ color: '#2c2048' }); F.own.push(floor);
      F.mesh(jail, F.geo.cyl, floor, 0, -.42, 0).scale.set(JR + .35, .8, JR + .35);
      model(jail, (b, l) => {
        for (const [r, c, n] of [[JR, '#d0a04e', 60], [6.2, '#8a6a3a', 40], [3, '#6a50a0', 24]]) ringBoxes(n, r, (x, z, t) => b.box(x, .015, z, r * TAU / n, .014, .2, c, 'metal', 0, t, 0));
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(Math.sin(a) * 4.6, .012, Math.cos(a) * 4.6, .22, .012, 3, '#47346e', 'plain', 0, a, 0); }
        ringBoxes(32, JR + .55, (x, z, t) => { b.box(x, -.1, z, 1.9, .7, .5, GOLD_D, 'metal', 0, t, 0); b.box(x, -3.2, z, 1.9, 5.6, .4, '#241a3c', 'stone', 0, t, 0); });
      });
      model(jail, (b, l) => {
        ringBoxes(18, JR + .5, (x, z, t, i) => { b.box(x, 3.6, z, .22, 7.2, .22, GOLD_D, 'metal', 0, t, 0); l.box(x * .985, 3.2, z * .985, .08, 5.6, .06, i % 3 ? '#9ad8ff' : '#e8faff', 'plain', 0, t, 0); });
        ringBoxes(36, JR + .5, (x, z, t) => { b.box(x, 7.3, z, 1.66, .34, .4, GOLD, 'metal', 0, t, 0); });
      }, { see: true });
      P.tongues = [0, 1].map(n => {
        const g = group(jail);
        model(g, (b, l) => {
          for (let i = 0; i < 20; i++) { const z = 1.3 + i * .39, w = .7 - i * .012; b.box(0, .42 + Math.sin(i * .9) * .08, z, w, w, .42, i % 2 ? '#c07a6a' : '#8a4a48', 'scale'); if (i % 3 === 0) l.box(0, .82, z, .2, .1, .2, '#ffd0a0'); }
          b.box(0, .42, 9, .9, .9, .5, '#d88a7a', 'scale'); l.box(0, .42, 9.3, .5, .5, .1, '#ff5a8a');
          if (!n) { for (let i = 0; i < 3; i++) b.box(0, .5 + i * .45, 1 - i * .4, .8 - i * .12, .5, .8 - i * .12, i % 2 ? '#c07a6a' : '#8a4a48', 'scale'); b.box(0, .25, 0, 1.5, .5, 1.5, GOLD_D, 'metal'); }
        }, { see: true });
        return g;
      });
      P.ink = group(jail);
      model(P.ink, (b, l) => { for (let k = -7; k <= 7; k++) { const a = k * .135, h = .5 + (k & 1) * .45; b.box(Math.sin(a) * 8.6, h / 2, Math.cos(a) * 8.6, .55, h, .55, INK, 'plain', 0, a, 0); l.box(Math.sin(a) * 8.6, h + .08, Math.cos(a) * 8.6, .16, .16, .16, VIOLET); l.box(Math.sin(a) * 7.9, .03, Math.cos(a) * 7.9, 1.1, .02, 1.2, '#4a2a8a', 'plain', 0, a, 0); } });
      P.wind = group(jail);
      model(P.wind, (b, l) => { for (let k = 0; k < 3; k++) for (const s of [-1, 1]) l.box(s * .62, .05, k * 1.5 - 1.2, 1.7, .02, .34, k === 2 ? '#ffffff' : '#c8a0ff', 'plain', 0, s * .7, 0); }, { shadow: false });
      P.crack = group(jail);
      model(P.crack, (b, l) => { for (let k = 0; k < 7; k++) { l.box((k % 2 ? .2 : -.2), .3 + k * .32, 0, .12, .46, .12, '#ffffff', 'plain', 0, 0, k % 2 ? .6 : -.6); } for (let k = 0; k < 5; k++) l.box(0, .03, 0, .1, .02, 2.2, '#e8faff', 'plain', 0, k * 1.26, 0); b.box(0, .9, -.25, .14, 2, .14, GOLD_D, 'metal'); });
      P.crackRing = F.cue('#ffffff', 1.3, P.crack);
      // the squares of the court that the clerk can stamp, all of one colour at a time
      P.squares = swarm(F.root, b => b.box(0, 0, 0, 2.3, .03, 2.3, '#b060ff'), 60, true);
      // the moth burst for the end
      P.moths = [-1, 1].map((s, n) => swarm(F.root, b => { b.box(s * .34, 0, 0, .6, .06, .5, n ? FUR : WING_L); b.box(s * .46, .04, -.1, .2, .05, .2, '#c8b4ff'); }, 36, true));
    }

    function host(F, dt) {
      const S = F.S, ph = F.phase(), list = F.sorted();
      if (!F.lift) F.lift = [0, 0, 0, 0];
      S.orb = ph === 3 ? S.orb + dt * .14 : 0;
      // finishing: count how each pip was won
      const pip = how => {
        if (!S.pips) return;
        if (how >= 0) S.cnt += [1, 10, 100][how];
        F.drop(1);
        if (!S.pips) { const n = [S.cnt % 10, Math.floor(S.cnt / 10) % 10, Math.floor(S.cnt / 100)], best = Math.max(...n); S.out = how >= 0 && n[how] === best ? how : n.indexOf(best); S.mv = 0; S.hold = 0; S.carry = 0; }
      };
      const release = (k, snatched) => { if (digit(S.carry, k, 8)) { S.carry = setDigit(S.carry, k, 8, 0); if (snatched) S.miss = Math.min(9, S.miss + 1); } };
      if (!S.pips) return;
      if (S.gone === 63) { S.gone = 0; S.jhp = 4095; }          // fresh jars if they run out

      // smash jars at any calm moment
      if (S.st === 0 || S.st === 1) for (let i = 0; i < 6 && S.st !== 4; i++) {
        if (gone(F, i) || carrier(F, i) >= 0) continue;
        const [x, z] = jarHome(F, i), hits = F.struck(x, z, .8, 1.6);
        if (!hits.length || (F.jarCool ??= [0, 0, 0, 0, 0, 0])[i] > S.t) continue;
        F.jarCool[i] = S.t + .3;
        const left = digit(S.jhp, i, 4) - 1;
        S.jhp = setDigit(S.jhp, i, 4, Math.max(0, left));
        if (left <= 0) { S.gone = setDigit(S.gone, i, 2, 1); S.jx = x; S.jz = z; S.mv = 0; F.go(4); }
        else if (S.st === 0) F.warn({ x, z, r: 3.3, time: 1, dmg: 12, color: VIOLET, fx: 'ring' });
      }

      // twice a fight he has had enough: the whole team goes into the jar
      if (S.st === 0 && S.jail < 2 && S.pips <= [5, 2][S.jail] && S.stt > .7) { S.jail++; S.seq++; S.mv = 0; S.carry = 0; S.swap = 0; S.hold = 0; F.go(5); return; }
      if (S.st === 0) {                                      // court is in session
        const deck = [['gavel', 'summons', 'order'], ['order', 'gavel', 'beams', 'summons'], ['gale', 'order', 'beams', 'gavel']][ph - 1];
        if (S.stt > 9.5 && !S.mv) { F.go(1); F.nextMove = .6; }
        else if (!S.mv && S.stt < 8 && S.stt > (F.nextMove ?? .6)) { F.start(deck[S.seq % deck.length]); F.nextMove = S.stt + [3.1, 2.8, 2.4][ph - 1]; }
      } else if (S.st === 1) {                               // he dozes; now and then an eye opens
        const looking = peek(F) === 2, cloak = F.has('moth_cloak'), [bx, bz] = beamAt(S.t);
        list.forEach((q, k) => {
          if (k > 3 || !q.alive) return;
          const held = digit(S.carry, k, 8) - 1;
          if (held >= 0) {
            if (looking && (F.moving(q) || (!cloak && hyp(q.x - bx, q.z - bz) < 3))) {
              release(k, true);
            } else if (hyp(q.x - DOOR[0], q.z - DOOR[1]) < 1.9) {
              release(k); S.gone = setDigit(S.gone, held, 2, 1); pip(0);
            }
            return;
          }
          // lift: stand still beside a jar
          let near = -1;
          for (let i = 0; i < 6; i++) if (!gone(F, i) && carrier(F, i) < 0) { const [x, z] = jarHome(F, i); if (hyp(q.x - x, q.z - z) < 1.7) near = i; }
          F.lift[k] = near >= 0 && !F.moving(q) && !looking ? F.lift[k] + dt : 0;
          if (F.lift[k] > .55) { F.lift[k] = 0; S.carry = setDigit(S.carry, k, 8, near + 1); }
        });
        // swap the ledger
        const clerk = list.findIndex((q, k) => q.alive && !digit(S.carry, k, 8) && hyp(q.x - LECTERN[0], q.z - LECTERN[1]) < 1.9);
        if (S.st === 1 && clerk >= 0 && !F.moving(list[clerk]) && !looking) S.swap = Math.min(1, S.swap + dt / 1.3);
        else S.swap = Math.max(0, S.swap - dt);
        if (S.st === 1 && S.swap >= 1) {
          const [x, z] = BIG[S.seq % 3];
          S.hold = clerk + 1; S.jx = x; S.jz = z; S.carry = 0; S.seq++; S.swap = 0; F.go(3); F.lunge = 0;
        }
        if (S.st === 1 && S.stt > DOZE) { if (S.carry) S.miss = Math.min(9, S.miss + 1); S.carry = 0; F.go(0); F.nextMove = .5; }
      } else if (S.st === 2) {                               // reeling: bonk the monocle (or seal the jar)
        const how = Math.round(S.swap);
        if (F.hit) { S.swap = 0; pip(how === 3 ? 1 : how === 4 ? -1 : 2); if (S.pips) { F.go(0); F.nextMove = 1; } S.hold = 0; }
        else if (S.stt > (S.miss >= 4 ? 6 : 3.6)) { S.swap = 0; S.hold = 0; S.miss = Math.min(9, S.miss + 1); F.go(0); F.nextMove = .6; }
      } else if (S.st === 3) {                               // he hunts the forger: lunges down a marked line
        let k = S.hold - 1;
        if (!list[k]?.alive) { k = list.findIndex(q => q.alive); S.hold = k + 1; }
        if (k < 0) { S.hold = 0; F.go(0); return; }
        const cycle = 3.3, n = Math.floor(S.stt / cycle), at = S.stt - n * cycle;
        if (at < 1.4 && (F.lunge ?? 0) <= n) {
          F.lunge = n + 1; S.aim = pack(list[k].x, list[k].z);
          const [lx, lz] = unpack(S.aim), dir = angle(lx, lz + 9), len = clamp(hyp(lx, lz + 9) + 3, 6, 22);
          F.warn({ x: 0, z: -9, dir, len, width: 3.4, time: 1.55, dmg: 16, knock: 10, color: '#c86aff' });
        }
        if (at >= 1.55 && at - dt < 1.55) {
          const [lx, lz] = unpack(S.aim), dx = lx, dz = lz + 9, L = hyp(dx, dz) || 1, u = ((S.jx) * dx + (S.jz + 9) * dz) / L, v = Math.abs((S.jx) * dz - (S.jz + 9) * dx) / L;
          if (u > 1 && u < L + .6 && v < 1.8 + (S.miss >= 4 ? .9 : 0)) { S.swap = 3; F.go(2); }
          else if (n >= 2) { S.miss = Math.min(9, S.miss + 1); S.hold = 0; F.go(0); F.nextMove = .6; }
        }
      } else if (S.st === 4) {                               // a freed shadow marches up and clouts him
        if (S.stt > 2.2) { S.swap = 2; S.carry = 0; F.go(2); }
      } else if (S.st === 5) {                               // sealed in: crack the glass three times
        const [cx, cz] = crackAt(S);
        if (S.stt > 1.5 && (F.jarCool2 ?? 0) <= S.t && F.struck(cx, cz, .9, 1.9).length) { F.jarCool2 = S.t + .5; S.swap++; }
        if (S.swap >= 3) { S.swap = 4; F.go(2); }             // out, and he is reeling
        else if (S.stt > 34) { S.swap = 0; F.go(0); F.nextMove = 1.5; }
      }
    }

    function view(F, dt) {
      const S = F.S, P = F.P, V = F.V, t = S.t, b = F.b, ph = F.phase(), st = S.st, stt = S.stt;
      const intro = b.intro > 0 ? b.intro : 0, pk = peek(F), mv = F.move(), mt = S.mt, dead = F.dead;
      const doze = st === 1 && !dead, reel = st === 2 && !dead;
      // where the body is: behind the bench, reeling over it, lunging, or inside the jar
      let bx = SEAT[0], by = Math.sin(t * 1.1) * .18 + (ph === 3 ? 1.6 : 0), bz = SEAT[1], lean = 0, scale = 1;
      if (intro) by -= ramp(intro, .6, 3) * 14;
      if (reel && S.swap === 2) { lean = .5 * ramp(stt, 0, .4); by -= 1.2 * ramp(stt, 0, .4); bz += 1.2 * ramp(stt, 0, .4); }
      const sealed = st === 5 && !dead;
      if (sealed) { bx = Math.sin(t * .7) * 1.5; by = -3.8 + Math.sin(t * 1.3) * .2; bz = 17.2; scale = 1.12; lean = .12; }
      let hunting = 0;
      if (st === 3 && !dead) {
        const at = stt % 3.3, go = ramp(at, 1.45, 1.75), back = ramp(at, 2.3, 3.1), k = go * (1 - back);
        hunting = k;
        const [lx, lz] = unpack(S.aim); bx = lerp(SEAT[0], lx, k); bz = lerp(SEAT[1], lz - 1.5, k); by += k * -2 + Math.sin(k * Math.PI) * 3 + (at < 1.45 ? ramp(at, 0, 1.4) * 1.5 : 0); lean = .55 * k; scale = 1 - k * .45;
      }
      const trapped = reel && S.swap === 3;
      if (trapped) { const k = ramp(stt, 0, .35); bx = lerp(SEAT[0], S.jx, k); bz = lerp(SEAT[1], S.jz, k); by = lerp(by, .5, k); scale = lerp(1, .33, k); }
      P.body.position.set(bx, by, bz); P.body.rotation.set(lean + (mv === 'gavel' ? bump(mt, .9, 1.7, .25) * .18 : 0), Math.sin(t * .4) * .04 + (trapped ? Math.sin(t * 14) * .2 : 0), trapped ? Math.sin(t * 17) * .08 : 0);
      P.body.scale.setScalar(scale);
      // wings: slow breathing, spread when angry, flutter when lunging or stuck
      const flap = hunting > .1 || trapped ? Math.sin(t * 22) * .5 : ph === 3 ? Math.sin(t * 5.5) * .32 : Math.sin(t * 1.7) * .1;
      for (const w of P.wings) {
        const spread = doze ? -.5 : reel ? -.35 + Math.sin(t * 9) * .06 : mv === 'gale' ? .1 + Math.sin(t * 16) * .55 : st === 3 ? .15 : 0;
        w.g.rotation.y = -w.side * (spread + flap); w.g.rotation.z = w.side * (doze ? -.28 : .06 + Math.sin(t * 1.7 + 1) * .03);
        w.lower.rotation.z = -w.side * (flap * .25 + (doze ? .15 : 0));
      }
      // head, eyes, lids, monocles
      P.head.rotation.set(doze ? .22 + Math.sin(t * 1.5) * .05 - (pk ? .14 : 0) : reel ? .2 : 0, reel ? Math.sin(t * 5) * .25 : doze ? .06 : Math.sin(t * .6) * .12, doze ? .24 - (pk === 2 ? .18 : 0) : reel ? Math.sin(t * 7) * .18 : Math.sin(t * .8) * .04);
      P.eyes.forEach((e, i) => {
        const shut = doze ? (i === 1 ? (pk === 2 ? 0 : pk === 1 ? .7 + Math.sin(t * 30) * .12 : 1) : i === 0 && pk === 2 ? .45 : 1) : Math.sin(t * 2.3 + i) > .985 ? 1 : 0;
        e.lid.visible = shut > .02; e.lid.scale.y = shut; e.lid.position.set(0, e.r * .9 * (1 - shut), .12);
        const angry = !doze && !reel && (st === 3 || ph === 3 || mv === 'beams') || pk === 2 && i < 2;
        e.glare.visible = angry && shut < .5; e.open.visible = !e.glare.visible;
        const dropped = reel && S.swap === 2 && i === 0;
        e.ring.visible = !dropped; e.ring.position.y = reel ? Math.sin(t * 18 + i) * .12 : pk === 2 && i === 1 ? .08 : 0;
      });
      for (const f of P.feelers) { f.g.rotation.z = -f.s * (doze ? .5 : reel ? .25 + Math.sin(t * 12) * .2 : st === 3 ? -.1 : 0) + Math.sin(t * 2.1 + f.s) * .07; f.g.rotation.x = doze ? .25 : Math.sin(t * 1.4 + f.s * 2) * .08; }
      P.tongue.scale.setScalar(doze ? 1 + Math.sin(t * 1.5) * .12 : 1);
      // arms: rest on the bench, raise and bang the gavel, droop when dozing
      P.body.updateMatrixWorld(true);
      for (const arm of P.arms) {
        const s = arm.s;
        let hx = s * 6.6, hy = 4.1 + Math.sin(t * 1.3 + s) * .2, hz = -9.3, grx = .1, gry = -s * .35;
        if (s > 0) { hy = 4.6; hx = 6.2; grx = -.7; gry = .25; }
        if (doze) { hy = 3.9; hz = -9; hx = s * 5; grx = .15; gry = -s * .8; }
        if (reel && S.swap !== 3) { hx = s * 8.4 + Math.sin(t * 10 + s) * .5; hy = 5.6 + Math.sin(t * 13 + s) * 1; hz = -10; grx = -.5; }
        if (mv === 'gavel' && s > 0) { const up = ramp(mt, 0, .9), down = clamp((mt - 1.15) / .16, 0, 1) ** 2; hx = lerp(6.2, 3.4, up); hy = lerp(lerp(4.6, 12, up), 4.3, down); hz = lerp(lerp(-9.3, -11, up), -10.2, down); grx = lerp(lerp(-.7, -1.7, up), .28, down); gry = -.1; }
        if (mv === 'summons') { const up = bump(mt, .1, 2.8); hx = lerp(hx, s * 4.5, up); hy = lerp(hy, 9.5 + Math.sin(t * 9 + s) * .4, up); hz = lerp(hz, -9, up); if (s < 0) grx = lerp(grx, -.8, up); }
        if (mv === 'beams' && s < 0) { const up = bump(mt, .1, 3.4); hx = lerp(hx, -3, up); hy = lerp(hy, 10, up); }
        if (mv === 'gale' || mv === 'dust') { const up = bump(mt, .1, 3); hx = lerp(hx, s * 8.5, up); hy = lerp(hy, 8 + Math.sin(t * 6 + s), up); if (s > 0) grx = lerp(grx, -1.2, up); }
        if (st === 3 && !dead) { hx = bx + s * 3.4 * scale; hy = by + 6 * scale; hz = bz + 2.5 * hunting; grx = -.4; }
        if (trapped) { hx = bx + s * 1.2; hy = by + 2.6 + Math.sin(t * 15 + s) * .4; hz = bz + 1.1; }
        if (sealed) { const sh = shakeAt(S), on = sh.at < 2.3; hx = s * 6.4 + (on ? Math.sin(sh.dir) * Math.sin(t * 24) * .9 : 0); hy = 4.6 + (on ? Math.sin(t * 19 + s) * .5 : 0); hz = JZ - JR - .2; grx = 0; gry = -s * .3; }
        if (intro) hy -= ramp(intro, .6, 3) * 12;
        if (dead) { hx = s * (7 + Math.sin(dead * 9 + s) * 1.5); hy = 6 - ramp(dead, 1, 3.4) * 9; }
        const c = arm.cur, q = dt ? 1 - Math.exp(-(mv === 'gavel' ? 30 : 12) * dt) : 1;
        c.x += (hx - c.x) * q; c.y += (hy - c.y) * q; c.z += (hz - c.z) * q;
        const sx = bx + s * 2.6 * scale, sy = by + 6.5 * scale, sz = bz + .3;
        const ex = (sx + c.x) / 2 + s * 2.2 * scale, ey = (sy + c.y) / 2 - .4, ez = (sz + c.z) / 2;
        span(arm.upper, sx, sy, sz, ex, ey, ez); span(arm.fore, ex, ey, ez, c.x, c.y, c.z);
        arm.upper.scale.x = arm.upper.scale.y = arm.fore.scale.x = arm.fore.scale.y = scale;
        arm.hand.position.set(c.x, c.y, c.z); arm.hand.rotation.set(grx, gry, 0, 'YXZ'); arm.hand.scale.setScalar(scale);
      }
      // jars: on the floor, wobbling when struck, or riding a goblin's head
      const list = F.sorted(), hpNow = S.jhp;
      if (F.changed('jhp', hpNow)) for (let i = 0; i < 6; i++) if (digit(hpNow, i, 4) < digit(F.lastJ ?? 4095, i, 4)) { const [x, z] = jarHome(F, i); (F.shook ??= [])[i] = t; F.emit(x, 1.6, z, ['#cfeeff', '#ffffff', CYAN], { n: 16, speed: 4, up: 3 }); F.tone(1400, 700, .12, 'square', .1); F.float(x, 3.4, z, digit(hpNow, i, 4) ? 'CRACK!' : 'SMASH!', CYAN); }
      F.lastJ = hpNow;
      P.jars.forEach((j, i) => {
        const k = carrier(F, i), q = k >= 0 ? list[k] : null, out = gone(F, i), [x, z] = jarHome(F, i);
        if (F.changed('gone' + i, out) && out) { F.emit(q ? q.x : x, 1.4, q ? q.z : z, ['#cfeeff', CYAN, INK, '#ffffff'], { n: 40, speed: 6, up: 5, size: .2 }); F.tone(180, 900, .5, 'triangle', .14); }
        j.g.visible = !out && !(dead > 1);
        const wob = t - (F.shook?.[i] ?? -9) < .5 ? Math.sin(t * 40) * .16 : 0;
        if (q) { j.g.position.set(q.x, (q.y ?? 0) + 1.75 + Math.sin(t * 6) * .04, q.z); j.g.scale.setScalar(.62); }
        else { j.g.position.set(x, 0, z); j.g.scale.setScalar(1); }
        j.g.rotation.z = wob + (q && pk === 2 ? Math.sin(t * 25) * .05 : 0);
        const hp = digit(S.jhp, i, 4);
        j.imp.position.set(Math.sin(t * 1.7 + i * 2) * .1, .46 + Math.abs(Math.sin(t * 2.2 + i)) * .16, 0); j.imp.rotation.y = Math.sin(t * .9 + i * 1.7) * .7; j.imp.scale.y = 1 + Math.sin(t * 2.6 + i) * .05 - (3 - hp) * .1;
        j.ring.visible = !q && doze; if (j.ring.visible) j.ring.scale.setScalar(1.3 + Math.sin(t * 4 + i) * .08);
      });
      // lifting rings
      const held = V.held ??= [0, 0, 0, 0];
      P.lifts.forEach((c, k) => {
        const q = list[k];
        // every device times the lift for itself, only to draw the ring
        const ready = q && st === 1 && !dead && pk < 2 && !digit(S.carry, k, 8) && !F.moving(q) && JARS.some((_, i) => !gone(F, i) && carrier(F, i) < 0 && hyp(q.x - jarHome(F, i)[0], q.z - jarHome(F, i)[1]) < 1.7);
        held[k] = ready ? held[k] + (dt ?? 0) : 0;
        const amt = Math.min(.55, held[k]);
        c.visible = !!q && amt > .02; if (c.visible) F.at(c, q.x, q.z, .4 + amt * 1.5, .1);
      });
      // the lectern
      const open = doze && !S.carry;
      P.lecRing.visible = doze; if (doze) F.at(P.lecRing, LECTERN[0], LECTERN[1], 1.6 + Math.sin(t * 4) * .08);
      P.lecFill.visible = doze && S.swap > 0 && S.swap <= 1; if (P.lecFill.visible) F.at(P.lecFill, LECTERN[0], LECTERN[1], 1.6 * S.swap, .12);
      P.forged.visible = !(st === 3 || (reel && S.swap === 3)); P.forged.position.y = 1.1 + (open ? Math.abs(Math.sin(t * 3)) * .3 : 0);
      // the shadow door glows while something is being carried
      const hauling = !!S.carry;
      P.doorGlow.visible = doze; P.doorGlow.scale.y = 1 + Math.sin(t * 3) * .02;
      P.doorRing.visible = hauling; P.doorRing.scale.setScalar(1.8 + Math.sin(t * 6) * .15);
      if (doze && Math.random() < dt * (hauling ? 14 : 4)) F.emit(rand(-1.2, 1.2), rand(.2, 3), DOOR[1] + .9, ['#c4b4ff', '#ffffff'], { n: 1, speed: .3, up: 1, g: -1, life: 1.1, size: .14 });
      // the big jar drops in for the con
      const jarOn = (st === 3 || trapped) && !dead || dead && S.out === 1;
      P.big.visible = !!jarOn;
      if (jarOn) {
        const down = dead ? 1 : st === 3 ? ramp(stt, 0, .8) : 1;
        P.big.position.set(dead ? S.jx || 0 : S.jx, (1 - down) * 16, dead ? S.jz || 0 : S.jz);
        P.lid.position.y = trapped ? lerp(9, 5.4, ramp(stt, .25, .6)) + (stt > 3 ? Math.abs(Math.sin(t * 20)) * .5 : 0) : dead ? 5.4 : 9;
      }
      if (F.changed('jar', !!jarOn) && jarOn) { F.shake(.3); F.tone(300, 80, .6, 'sawtooth', .14); }
      P.bigRing.visible = st === 3; if (st === 3) F.at(P.bigRing, S.jx, S.jz, 2.7 + Math.sin(t * 5) * .15);
      // the line to the forger
      const holder = st === 3 ? list[S.hold - 1] : null;
      P.dots.forEach((d, i) => {
        d.visible = !!holder && stt % 3.3 < 1.5;
        if (!d.visible) return;
        const at = stt % 3.3, aim = at > .1 ? unpack(S.aim) : [holder.x, holder.z], dx = aim[0], dz = aim[1] + 9, L = hyp(dx, dz) || 1, u = (i + (t * 3) % 1) / 16 * (L + 2);
        d.position.set(dx / L * u, .14, -9 + dz / L * u); d.rotation.y = angle(dx, dz);
        const hot = hyp(S.jx - d.position.x, S.jz - d.position.z) < 2.2; d.scale.set(hot ? .55 : .3, .1, .55);
      });
      // the dropped monocle and the freed shadows
      P.mono.visible = reel && S.swap === 2;
      if (P.mono.visible) { const k = clamp(stt / .45, 0, 1); P.mono.position.set(DROP[0], (1 - k * k) * 7 + Math.abs(Math.sin(stt * 9)) * Math.max(0, .9 - stt) * .8, DROP[1]); P.mono.rotation.y = stt * 2 * Math.max(0, 1 - stt / 2); }
      if (F.changed('st', st)) {
        if (st === 1) { F.callout('HE DOZES...'); F.tone(300, 120, 1, 'sine', .14); if (F.once('doze')) F.say('Nib', 'He nodded off! Sneak a jar to the door, or swap his ledger!', '#7dff8a'); }
        if (st === 2) { F.shake(.6); F.tone(200, 50, .7, 'square', .16); F.say('Vell', S.swap === 3 ? 'This is MY jar! Do not put the lid on! Do NOT!' : 'My monocle! Nobody touch my monocle!', '#c8a0ff'); }
        if (st === 3) { F.callout('FORGERY!'); F.shake(.5); F.tone(900, 200, .8, 'sawtooth', .16); F.say('Vell', '"Magistrate owes ONE SHADOW"?! WHO WROTE THIS?', '#c8a0ff'); if (F.once('con')) F.say('Nib', 'Run so his big jar is between you and him!', '#7dff8a'); }
        if (st === 4) { F.callout('A SHADOW BREAKS FREE!'); F.shake(.4); F.tone(80, 500, 1.6, 'sawtooth', .16); }
        if (st === 5) { F.callout('FILED IN THE JAR!'); F.shake(1); F.tone(60, 700, 1.4, 'sawtooth', .22); F.say('Vell', 'ENOUGH. Every one of you is EVIDENCE. In the jar!', '#c8a0ff'); F.say('Nib', 'Hop over his tongue and bonk the cracks in the glass!', '#7dff8a'); }
        if (st === 0 && F.once('court')) { F.say('Vell', 'Court is in session. You are all very guilty. And shadowless.', '#c8a0ff'); F.say('Nib', 'Smash the jars, or wait for him to nod off...', '#7dff8a'); }
      }
      if (F.changed('pk', pk)) {
        if (pk === 1) { F.tone(500, 800, .2, 'triangle', .12); F.float(0, 13, -10, '!', '#ffd84a'); }
        if (pk === 2) { F.tone(900, 1200, .25, 'square', .12); F.callout('FREEZE!'); }
      }
      // the gaze beam
      const gazing = doze && pk === 2 && !F.has('moth_cloak') || mv === 'beams' && mt < 1.2;
      const [gx, gz] = beamAt(t);
      P.beam.visible = P.ray.visible = !!(doze && pk === 2 && !F.has('moth_cloak'));
      if (P.ray.visible) { P.beam.position.set(gx, 0, gz); P.beamSpot.scale.setScalar(3); span(P.ray, bx + 1.15, by + 9.5, bz + 3, gx, .2, gz); P.ray.scale.x = P.ray.scale.y = 1.2; }
      // zeds
      if (doze && pk === 0 && (F.zed = (F.zed ?? 0) - dt) <= 0) { F.zed = .9; F.float(2.5 + Math.random(), 12, -10, 'z Z', '#c8d8ff'); }
      // the freed shadow marching
      P.shadows.forEach((sh, i) => {
        const riot = dead > 0 && S.out === 2;
        sh.g.visible = !!(st === 4 && i === 0 && !dead || reel && S.swap === 2 && stt < 1.4 && i === 0 || riot);
        if (!sh.g.visible) return;
        let x, z, s, punch;
        if (riot) { const k = ramp(dead, i * .4, i * .4 + 1); x = lerp([-10, 10, 0][i], [-4.6, 4.6, 0][i], k); z = lerp([4, 4, 9][i], [-10.4, -10.4, -7.6][i], k); s = k * 1.35; punch = k >= 1 ? Math.max(0, Math.sin(dead * 11 + i * 2)) : 0; }
        else if (st === 4) { const k = ramp(stt, .6, 1.9); x = lerp(S.jx, -2.5, k); z = lerp(S.jz, -7.4, k); s = .3 + ramp(stt, 0, .6) * 1; punch = ramp(stt, 1.9, 2.2); }
        else { x = -2.5; z = -7.4 + ramp(stt, .3, 1.4) * 3; s = 1.3 * (1 - ramp(stt, .6, 1.4)); punch = 1 - ramp(stt, 0, .4); }
        sh.g.position.set(x, Math.abs(Math.sin(t * 7 + i)) * .4, z); sh.g.scale.setScalar(Math.max(.01, s)); sh.g.rotation.y = angle(-x, -12 - z);
        sh.fists.forEach((f, n) => f.position.set((n ? 1 : -1) * (2.3 - punch * 1.4), 2.6 + punch * 2.4, .6 + punch * (n ? 2.6 : 1.4)));
      });
      // the stamped squares: a colour lights, then slams; stand on the other one
      let used = 0;
      if (mv === 'order' && !dead && st !== 5) {
        const n = FLASH.findIndex(at => mt < at + .25);
        if (n >= 0 && mt > FLASH[n] - 1.2) {
          const lit = (S.seq + n) & 1, k = clamp((mt - FLASH[n] + 1.2) / 1.2, 0, 1), flare = mt > FLASH[n];
          for (let i = -1; i <= 8; i++) for (let j = -1; j <= 7; j++) if (((i + j) & 1) === lit && used < 60) put(P.squares, used++, -8.75 + i * 2.5, flare ? .12 : .03, -5.5 + j * 2.5, 0, 0, 0, flare ? 1.06 : .25 + k * .7, flare ? 4 : 1, flare ? 1.06 : .25 + k * .7);
        }
        const passed = FLASH.filter(at => mt >= at).length;
        if (F.changed('flash', S.seq * 10 + passed) && passed) {
          F.shake(.35); F.tone(160, 60, .25, 'square', .16);
          const me = ctx.me, i = me ? Math.floor((me.x + 10) / 2.5) : 0, j = me ? Math.floor((me.z + 6.75) / 2.5) : 0;
          if (me && me.z < 13 && ((i + j) & 1) === ((S.seq + passed - 1) & 1)) F.zap(12, me.x, me.z + 1, 5);
        }
      }
      P.squares.count = used; P.squares.instanceMatrix.needsUpdate = true;
      // inside the jar or out of it: this device carries its own goblin across
      const me = ctx.me;
      if (me && !intro && F.me()?.alive !== false) {
        const inside = me.z > 17;
        if (sealed && !inside) { const k = Math.max(0, list.findIndex(q => q.peer === F.me()?.peer)); F.put((k - 1.5) * 1.6, 0, JZ + 3.5, Math.PI); ctx.flash?.('#c8a0ff'); }
        else if (!sealed && inside) { F.put(clamp(me.x, -8, 8) * .6, 0, st === 2 ? .8 : 6, Math.PI); ctx.flash?.('#ffffff'); if (st === 0 && !dead) F.zap(16, 0, 0, 4); }
      }
      P.jail.visible = sealed;
      if (sealed) {
        const sh = shakeAt(S), shaking = stt > 1.5 && sh.at < 2.3, pushing = shaking && sh.at > 1.2;
        P.ink.visible = shaking; P.ink.rotation.y = sh.dir; P.ink.scale.y = pushing ? 1 + Math.sin(t * 30) * .2 : .35;
        P.wind.visible = shaking; P.wind.rotation.y = sh.dir; P.wind.position.set(Math.sin(sh.dir) * (pushing ? (t * 4) % 2 : 0), .02, Math.cos(sh.dir) * (pushing ? (t * 4) % 2 : 0));
        const bars = S.jail > 1 ? 2 : 1, ang = tongueAt(S), live = stt > 1.8;
        P.tongues.forEach((g, n) => { g.visible = n < bars; g.rotation.y = ang + n * Math.PI; g.position.y = live ? 0 : 2.4 * (1 - clamp(stt / 1.8, 0, 1)) + .5; });
        const [cx, cz] = crackAt(S);
        P.crack.position.set(cx, 0, cz - JZ); P.crack.rotation.y = angle(cx, cz - JZ); P.crackRing.visible = true; P.crackRing.scale.setScalar(1.3 + Math.sin(t * 7) * .15);
        if (F.changed('crk', S.swap) && S.swap > 0 && S.swap < 4) { F.shake(.5); F.tone(1600, 500, .2, 'square', .16); F.float(cx, 3, cz, 'CRACK ' + Math.round(S.swap) + '/3', '#ffffff'); F.emit(cx, 1.2, cz, ['#ffffff', CYAN], { n: 30, speed: 7, up: 4 }); }
        if (F.changed('shk', Math.floor(stt / 3.2)) && stt > 1) { F.tone(90, 200, 1.1, 'sawtooth', .14); F.callout('HE SHAKES THE JAR!'); }
        if (pushing) { ctx.push?.(Math.sin(sh.dir) * 3.3, Math.cos(sh.dir) * 3.3); if (dt && Math.random() < dt * 40) F.emit(rand(-7, 7), rand(.3, 3), JZ + rand(-7, 7), ['#c8b4ff', '#ffffff'], { n: 1, speed: .3, up: 0, g: 0, life: .4, size: .12 }); }
        if (me && me.z > 17) {
          const dx = me.x, dz = me.z - JZ, r = hyp(dx, dz), a = angle(dx, dz);
          if (pushing && r > 7.4 && Math.abs(wrap(a - sh.dir)) < 1.05) F.zap(11, Math.sin(sh.dir) * 10, JZ + Math.cos(sh.dir) * 10, 9);
          // hop or roll over the tongue
          for (let n = 0; live && n < bars; n++) {
            const d = wrap(a - ang - n * Math.PI);
            if (r > 1.3 && r < 9.3 && Math.cos(d) > 0 && Math.abs(Math.sin(d)) * r < .72 && me.y < .35 && !F.me()?.dodge && F.zap(12, me.x - Math.cos(a), me.z + Math.sin(a), 9)) F.status('flat', { dur: 1.2 });
          }
        }
      }
      // caught carrying: your own shadow lags behind you
      const slot = list.findIndex(q => q.peer === F.me()?.peer), now = slot >= 0 && slot < 4 ? digit(S.carry, slot, 8) : 0;
      if (F.heldJar && !now && st === 1 && !gone(F, F.heldJar - 1) && me) { F.zap(11, me.x, me.z - 1, 4); F.status('lag', { dur: 3 }); }
      F.heldJar = now;
      // the court spins and the lamps gutter in the last act
      if (ph === 3 && !dead && Math.random() < dt * 8) F.emit(rand(-12, 12), rand(6, 11), rand(-8, 10), [VIOLET, '#efe3c8'], { n: 1, speed: 1, up: -.6, g: .6, life: 2.2, size: .14 });
      if (F.changed('ph', ph) && ph > 1) { F.shake(.7); if (ph === 2) { F.say('Vell', 'Contempt of court! I shall open BOTH eyes!', '#c8a0ff'); F.callout('ORDER! ORDER!'); } else { F.say('Vell', 'LIGHTS OUT. Let the court spin!', '#c8a0ff'); F.callout('THE COURT SPINS!'); F.tone(60, 400, 2, 'sawtooth', .18); } }
      if (mv === 'gavel' && F.changed('bang', mt > 1.3) && mt > 1.3) { F.shake(.55); F.tone(110, 45, .35, 'square', .2); F.emit(3.4, 3.6, -9.2, ['#ffffff', '#e8c890'], { n: 30, speed: 7, up: 4, size: .26 }); }
      if (mv === 'gale' && mt > .9 && mt < 3.2) { const me = ctx.me; if (me) ctx.push?.(Math.sin(S.seq * 2.1) * 2.6, 2.2); if (Math.random() < dt * 50) F.emit(rand(-11, 11), rand(.4, 3), rand(-7, 2), ['#e8dcff', '#c8b4ff'], { n: 1, speed: .2, up: 0, g: 0, life: .5, size: .12 }); }
      for (const [n, im] of P.moths.entries()) {
        im.count = dead > .7 ? 36 : 0;
        for (let i = 0; i < im.count; i++) {
          const k = dead - .7, a = i * 2.4 + k * (1.5 + (i % 3) * .5), r = 1 + (i % 7);
          put(im, i, SEAT[0] + Math.sin(a) * r * (1 + k * .9), 8 + Math.cos(a * 1.3) * 2 + k * ((i % 5) - .4), -11 + Math.cos(a) * r * .6, 0, a, (n ? 1 : -1) * Math.sin(t * 18 + i) * .8);
        }
      }
    }

    function death(F, t) {
      const P = F.P, S = F.S, out = S.out;
      // each ending leaves him small in its own way
      const k = ramp(t, 1.2, 3.2);
      if (out === 1) { const g = ramp(t, 0, .7); P.body.position.set(lerp(P.body.position.x, S.jx, g), .5, lerp(P.body.position.z, S.jz, g)); P.body.scale.setScalar(lerp(.33, .2, k)); P.body.rotation.z = Math.sin(t * 22) * .14 * (1 - k); }
      else { P.body.position.y -= k * 2; P.body.scale.setScalar(1 - k * .82); P.body.position.z = lerp(SEAT[1], -9.4, k); P.body.position.y = lerp(P.body.position.y, 3.4, k); P.body.rotation.z = Math.sin(t * 30) * .08 * (1 - k); }
      for (const a of P.arms) { a.upper.visible = a.fore.visible = a.hand.visible = t < 1.4; }
      for (const d of P.dots) d.visible = false;
      P.bigRing.visible = P.lecRing.visible = false; P.beam.visible = P.ray.visible = false; P.mono.visible = false;
      P.jail.visible = false; P.squares.count = 0;
      if (ctx.me && ctx.me.z > 17) F.put(0, 0, 4, Math.PI);
      if (F.changed('d1', t > .1)) { F.shake(.8); F.tone(500, 60, 1.6, 'sawtooth', .2); F.say('Vell', ['My jars! My lovely filing! Fine. FINE. Take your little shadows.', 'Let me out! I will waive the fee! I will waive ALL the fees!', 'Get these enormous people OFF me! Court is adjourned!'][out], '#c8a0ff'); }
      if (F.changed('d2', t > 2.2)) { F.shake(1); ctx.flash?.('#c8b4ff'); F.tone(200, 1400, 1.2, 'triangle', .18); for (let i = 0; i < 6; i++) { F.ring(0, .1 + i * .1, -6, i % 2 ? '#c8a0ff' : '#ffd84a', 4 + i * 3, .5 + i * .15); F.emit(rand(-6, 6), rand(3, 9), -10, ['#c8a0ff', '#ffffff', '#ffd84a'], { n: 26, speed: 9, up: 6, life: 1.6, size: .24 }); } }
      // shadows stream home to their goblins
      if (t > 1.8 && t < 4.4 && Math.random() < F.dt * 30) for (const q of F.alive()) { const u = Math.random(); F.emit(lerp(0, q.x, u), 5 * (1 - u) + 1.2, lerp(-9, q.z, u), [INK, '#2a1a5a', '#8a6ae8'], { n: 2, speed: .5, up: 1, g: 0, life: .6, size: .22 }); }
    }

    return boss({
      name: 'Magistrate Vell', title: 'Court of Small Shadows', color: '#c8a0ff', radius: 2.4, height: 12, pips: 8, final: true, outcomes: ['ghost', 'con', 'riot'],
      keys: ['gone', 'jhp', 'carry', 'swap', 'hold', 'jx', 'jz', 'aim', 'jail', 'cnt', 'miss', 'orb'], initial: { jhp: 4095 },
      cheer: ['OBJECTION!', 'ONE DOWN!', 'HE IS RATTLED!', 'HALFWAY HOME!', 'THE COURT GASPS!', 'TWO TO GO!', 'ONE MORE!'], finish: 'COURT ADJOURNED!',
      at: [SEAT[0], 0, SEAT[1]], map,
      build(F) { F.phase = () => F.S.pips > 5 ? 1 : F.S.pips > 2 ? 2 : 3; build(F); },
      takeover(F) { F.nextMove = F.S.stt + 1; F.lunge = F.S.st === 3 ? Math.floor(F.S.stt / 3.3) + (F.S.stt % 3.3 < 1.4 ? 0 : 1) : 0; },
      moves: {
        // the gavel sends rings across the floor from the bench: stand in the gaps between them
        gavel: { dur: 3, at: F => { const o = (F.S.seq % 2) * 3; return [0, 1, 2].map(i => [i * .7, { x: 0, z: -9, r: 8 + i * 6 + o, width: 4 + i * 6 + o, fx: 'wave', time: 1.3, dmg: 13, color: '#ffb02e' }]); } },
        summons: { dur: 3, at: F => { const q = F.alive()[F.S.seq % Math.max(1, F.alive().length)] ?? { x: 0, z: 4 }, base = angle(q.x, q.z + 8); return [-.72, -.36, 0, .36, .72].map((o, i) => [.2 + i * .28, { x: 0, z: -8, dir: base + o, len: 20, width: 1.9, time: 1.05, dmg: 12, color: '#ffffff' }]); } },
        order: { dur: 4.6 },
        beams: { dur: 3.8, at: F => { const s = F.S.seq % 2 ? 1 : -1; return [0, 1, 2, 3].map(i => [i * .4, { x: s * (-8.4 + i * 5.6), z: -8, dir: 0, len: 19.5, width: 2.7, time: 1.1, dmg: 13, color: '#ffe08a' }]).concat([0, 1, 2].map(i => [2 + i * .2, { x: s * (-5.6 + i * 5.6), z: -8, dir: 0, len: 19.5, width: 2.7, time: 1.1, dmg: 13, color: '#ffe08a' }])); } },
        gale: { dur: 3.4, at: () => [[-5, 1, 7], [-2, 4, 10]].flatMap((rows, n) => rows.map(z => [.2 + n * 1.25, { x: -12, z, dir: HALF, len: 24, width: 2.1, time: 1.2, dmg: 11, color: '#c8b4ff' }])) }
      },
      host,
      weak: F => F.S.st !== 2 || F.S.pips <= 0 || F.S.stt < .35 ? null : F.S.swap === 3 ? { x: F.S.jx, z: F.S.jz, r: 1.9, height: 5 } : { x: DROP[0], z: DROP[1], r: 1.5, height: 2 },
      view, death,
      pipAt: F => F.S.st === 5 ? [0, 12, 20] : [0, 14.8, -10.6],
      cam: { dist: 15.5, pitch: .5, lift: 4.1 },
      camera: F => F.S.st === 5 ? { dist: 15, pitch: .66, lift: 2.8 } : { dist: 15.5, pitch: .5, lift: 4.1 },
      shot: { look: () => [0, 6.4, -10], near: 12, far: 29 },
      hud: F => F.S.st === 1 ? (peek(F) === 2 ? 'FREEZE!' : peek(F) === 1 ? 'He stirs... stop moving!' : F.S.carry ? 'Tiptoe the jar to the violet door' : 'He dozes: take a jar or swap the ledger')
        : F.S.st === 5 ? 'SEALED IN! Bonk the cracks ' + Math.min(3, Math.round(F.S.swap)) + '/3. Hop the tongue' : F.S.st === 2 ? (F.S.swap === 3 ? 'BONK the jar shut!' : 'BONK his monocle!') : F.S.st === 3 ? 'Put the big jar between you and him' : F.S.st === 4 ? 'Stand back!' : 'Smash a jar, or wait for him to doze'
    });
  })();

  /* =====================================================================
     2. NOSEGAY, the dandy mole who hunts by smell
     Get fishy and he charges you: put a trap in the way. Smell of perfume and he waltzes after you.
     Smell of soap and you are not there at all.
     ===================================================================== */
  const nosegay = (() => {
    const TRAPS = [[-5.4, 4.6], [5.4, 4.6], [0, -.8]], CRANKS = [[-8.2, 4.6], [8.2, 4.6], [3.1, -.8]], POOLS = [[-9, -3], [9, -3], [0, 10.6]], FISH = 1, SOAP = 2, SCENT = 3;
    const HIDE = '#8a6488', HIDE_D = '#63446a', HIDE_L = '#b88ab0', PINK = '#ff9abc', PINK_D = '#e86a96', COAT = '#2ea888', COAT_D = '#1a6e5c', GOLD = '#ffc94a', GOLD_D = '#a87420', LACE = '#f8f0ff', INK = '#140c1c', SILVER = '#c8d8e0', WOOD = '#8a5a36', WOOD_D = '#5a3824';
    const COLS = [null, '#8ae8b0', '#ffc0e8', '#c890ff'];
    const phase = F => F.stage();
    const sniffT = F => [1.45, 1.3, 1.1][phase(F) - 1], lockT = F => [.75, .62, .5][phase(F) - 1];
    // a small mole in a big coat, who grows into a flower, and then turns inside out and walks on his own nose
    const SIZE = [.68, .98, .84], sizeOf = F => SIZE[0] + (SIZE[1] - SIZE[0]) * F.grow(2) + (SIZE[2] - SIZE[1]) * F.grow(3);
    const noseAt = (F, x = F.S.nx, z = F.S.nz, face = F.S.face) => [x + Math.sin(face) * 3.6 * sizeOf(F), z + Math.cos(face) * 3.6 * sizeOf(F)];
    // earth ridges he ploughs up: [x, z, length, runs north-south]. Bits 3.. of `arms` say which still stand
    const RIDGES = [[-3.2, 4.6, 4, 1], [3.2, 4.6, 4, 1], [-6.8, 1.3, 4.4, 0], [6.8, 1.3, 4.4, 0], [-3.6, -4.2, 4.6, 0], [3.6, -4.2, 4.6, 0], [0, 6.6, 3.2, 0], [-7.6, 8.4, 4, 0], [7.6, 8.4, 4, 0]];
    const standing = (F, i) => digit(F.S.arms, i + 3, 2) === 1, toRidge = (i, x, z) => { const [rx, rz, len, ns] = RIDGES[i]; return hyp(Math.max(0, Math.abs(x - rx) - (ns ? .5 : len / 2)), Math.max(0, Math.abs(z - rz) - (ns ? len / 2 : .5))); };
    const poolAt = (F, i) => {
      const [x, z] = POOLS[i];
      if (phase(F) < 3 || F.b.intro > 0) return [x, z];
      const t = F.S.t * .45 + i * 2.1;
      return i === 2 ? [x + Math.sin(t) * 6.5, z - .4] : [x, z + 3.5 + Math.sin(t) * 3.6];
    };
    const scent = (F, k) => digit(F.S.sc, k, 4), armed = (F, i) => digit(F.S.arms, i, 2) === 1;

    function map() {
      return {
        name: 'The Midnight Perfumery', line: 'Smell like anything but yourself.',
        theme: { sky: ['#0d1a2a', '#2e5a5e'], fog: [34, 105], sun: '#c8f0e0', light: [.9, 1, .98], air: ['#c890ff', '#8ae8b0'], abyss: { type: 'water', colors: ['#0a1c24', '#12343e', '#6ac0b8'] } },
        floorY: -7,
        palette: { top: '#7a625e', side: '#4a3a44', under: '#2e2430', trim: '#c8a878', pattern: 'brick' },
        pieces: [{ k: 'deck', x: 0, y: 0, z: 2, w: 24, d: 21, thick: 1.1 }, ...RIDGES.map(([x, z, len, ns], i) => ({ k: 'block', id: 'ridge' + i, x, z, w: ns ? 1 : len, d: ns ? len : 1, y0: -.4, y1: 1.3, hide: true, on: false }))],
        start: [0, 0, 8], checkpoints: [[0, 0, 8]], marks: { start: [0, 0, 8], boss: [0, 0, -6] }, zones: [],
        art(a) {
          const R = seeded(52);
          // the courtyard: flush inlaid rings and a rose compass
          for (const [r, c, n, w] of [[7.6, '#9a7c6a', 56, .86], [4.6, '#b09478', 36, .8]]) ringBoxes(n, r, (x, z, t) => a.box(x, .008, 1.6 + z, w, .012, .34, c, 'stone', 0, t, 0));
          for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, L = i % 2 ? 1.7 : 2.7; a.box(Math.sin(t) * L * .5, .014, 1.6 + Math.cos(t) * L * .5, i % 2 ? .34 : .55, .012, L, i % 2 ? '#8a5a7a' : '#d8b888', 'plain', 0, t, 0); }
          a.box(0, .02, 1.6, .9, .012, .9, '#e8c890', 'metal', 0, .785, 0);
          for (const s of [-1, 1]) a.box(s * 11.6, .01, 2, .4, .012, 20.6, '#c8a878', 'stone');
          for (const z of [-8.1, 12.1]) a.box(0, .012, z, 23.4, .012, .4, '#c8a878', 'stone');
          // clipped hedges on stone quays at both sides, full of night flowers
          for (const s of [-1, 1]) {
            a.box(s * 13.6, -3.6, 2, 2.8, 6.6, 22, '#3a2c3a', 'brick'); a.box(s * 13.6, -.15, 2, 3.1, .34, 22.3, '#8a7a82', 'stone');
            for (let z = -8; z <= 12; z += 2.5) {
              const h = 1.7 + (Math.round(z / 2.5) % 2 ? .6 : 0);
              a.box(s * 13.9, h / 2, z, 1.9, h, 2.3, (Math.round(z) % 2 ? '#1e5a48' : '#24684e'), 'leaf');
              a.box(s * 13.9, h + .14, z, 1.6, .3, 1.9, '#2e7a58', 'leaf');
              for (let k = 0; k < 4; k++) a.glow(s * 12.92, .5 + R() * (h - .6), z - .9 + R() * 1.8, .06, .2, .2, a.pick(['#ffb0d8', '#c8a0ff', '#fff0c0']), .785, 0, 0);
            }
            for (const z of [-5.5, 2, 9.5]) { a.box(s * 12.75, 1.2, z, .24, 2.6, .24, '#2a2a34', 'metal'); a.box(s * 12.75, 2.55, z, .6, .14, .6, GOLD_D, 'metal'); a.glow(s * 12.75, 2.95, z, .44, .6, .44, '#c8ffe0'); a.box(s * 12.75, 3.35, z, .66, .16, .66, GOLD_D, 'metal'); a.sparkle(s * 12.6, 3, z, .7, ['#c8ffe0'], .5, .2); }
          }
          // corner urns spilling blooms
          for (const [x, z] of [[-13.4, 13.2], [13.4, 13.2], [-13.4, -9.6], [13.4, -9.6]]) {
            a.box(x, -3.5, z, 2.2, 6.6, 2.2, '#3a2c3a', 'brick'); a.box(x, 0, z, 2.5, .5, 2.5, '#8a7a82', 'stone'); a.box(x, .6, z, .9, .8, .9, '#a89098', 'stone'); a.box(x, 1.3, z, 1.9, .8, 1.9, '#a89098', 'stone'); a.box(x, 1.78, z, 2.2, .2, 2.2, '#c8b0b8', 'stone');
            for (let k = 0; k < 11; k++) { const px = x + (R() - .5) * 1.7, pz = z + (R() - .5) * 1.7, py = 2 + R() * .9; a.box(px, py - .25, pz, .09, .55, .09, '#2e7a58', 'leaf'); a.box(px, py + .1, pz, .46, .3, .46, a.pick(['#ff8ab8', '#b080ff', '#ffe0a0', '#ff6a8a']), 'leaf', 0, R() * 3, 0); }
          }
          // the great glasshouse to the north: iron ribs, lit panes, and a giant scent bottle on its roof
          a.box(0, -3.6, -13.5, 26, 6.6, 3.4, '#3a2c3a', 'brick'); a.box(0, -.15, -13.5, 26.6, .34, 3.8, '#8a7a82', 'stone');
          a.box(0, 2.7, -15, 19, 5.4, 1.2, '#14303a', 'plain');
          for (let x = -9; x <= 9; x += 2.25) { a.box(x, 2.8, -14.3, .22, 5.6, .22, '#3a7a70', 'metal'); for (const y of [1.3, 3.4]) if (Math.abs(x) < 8) a.glow(x + 1.1, y, -14.38, 1.6, 1.5, .04, (x + y * 3) % 2 > .6 ? '#ffd890' : '#7ac8a8'); }
          for (const y of [.35, 2.3, 4.4, 5.6]) a.box(0, y, -14.3, 18.6, .2, .24, '#3a7a70', 'metal');
          for (let k = 0; k < 6; k++) { a.box(0, 5.9 + k * .55, -15, 18 - k * 2.6, .5, 1.6 - k * .12, k % 2 ? '#2e6a62' : '#3a7a70', 'metal'); }
          a.box(0, 10.6, -15, 2.6, 2.6, 1.6, '#9a6ad8', 'plain'); a.box(0, 12.2, -15, .9, .7, .9, GOLD, 'metal'); a.box(0, 12.85, -15, 1.4, .7, 1.4, GOLD_D, 'metal'); a.glow(-.6, 10.9, -14.16, .3, 1.4, .06, '#e8d0ff'); a.glow(0, 10.3, -14.16, 1.2, .9, .06, '#ffd0f0');
          a.sparkle(0, 13.5, -15, 1, ['#c890ff', '#ffc0e8'], 3, 1.2);
          for (const s of [-1, 1]) { a.box(s * 10.8, 3.4, -14.4, 1.3, 7, 1.3, '#4a3a44', 'brick'); a.box(s * 10.8, 7.1, -14.4, 1.9, .4, 1.9, '#c8a878', 'stone'); a.fire(s * 10.8, 7.45, -14.4, ['#8ae8b0', '#e0fff0'], 1.2); }
          // water, lily pads and far roofs
          for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, x = s * (17 + R() * 9), z = -12 + R() * 30; a.box(x, -6.92, z, 1.2 + R(), .06, 1.2 + R(), '#1e5a48', 'leaf', 0, R() * 3, 0); if (i % 3 === 0) { a.box(x, -6.72, z, .5, .34, .5, '#ffb0d8', 'leaf', 0, .785, 0); a.glow(x, -6.5, z, .18, .12, .18, '#fff0c0'); } }
          for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, x = s * (29 + R() * 20), z = -48 + R() * 60, h = 7 + R() * 12; a.far(x, -7 + h / 2, z, 4, h, 4, i % 3 ? '#14283a' : '#1a3444', 'brick'); for (let k = 0; k < 3; k++) a.far(x, -7 + h + .3 + k * .6, z, 4.4 - k * 1.3, .65, 4.4 - k * 1.3, '#3a2a4a', 'roof'); if (R() < .8) a.glow(x - s * 2.03, -7 + h - 2 - R() * 3, z, .06, 1, .7, '#ffd890'); }
          for (let i = 0; i < 17; i++) { const x = -44 + i * 5.5, h = 9 + R() * 11; a.far(x, -7 + h / 2, -46 - R() * 8, 4.4, h, 4, '#122234', 'brick'); if (R() < .6) a.glow(x, -7 + h - 2, -43.4 - 2, .6, 1, .06, '#ffd890'); }
          a.group(19, 19, -44, (b, l) => { blob(l, 0, 0, 0, 3.6, 3.6, .8, '#e8fff0', 'plain', 8); blob(b, 1.6, .8, 1.2, 2.6, 2.6, .4, '#1c3848', 'plain', 6); });
          a.sparkle(0, 4, 2, 12, ['#c8ffe0', '#e8d0ff'], 3, .25);
        }
      };
    }

    function build(F) {
      const P = F.P = {};
      const mole = P.mole = group(F.root);
      const body = P.body = group(mole, 0, 0, 0);
      // velvet hide and tail coat
      model(body, (b, l) => {
        blob(b, 0, 2.15, -.5, 2.05, 1.7, 2.35, HIDE, 'fur', 8); blob(b, 0, 2.6, -1.3, 1.7, 1.45, 1.5, HIDE_D, 'fur', 6);
        blob(b, 0, 2.2, .55, 2.14, 1.5, 1.15, COAT, 'cloth', 7);
        for (const s of [-1, 1]) {
          b.box(s * 1.75, 1.95, -.9, .7, 1.9, 2.6, COAT_D, 'cloth', 0, 0, s * .14); b.box(s * .75, 1.15, -2.7, 1, .34, 1.8, COAT, 'cloth', -.35, s * .2, 0); b.box(s * .75, 1.45, -3.55, .34, .34, .34, GOLD, 'metal');
          b.box(s * 1.1, 3.3, 1.45, .62, 1.2, .34, COAT_D, 'cloth', -.5, 0, -s * .5);
        }
        for (let k = 0; k < 3; k++) { b.box(.34, 2.75 - k * .6, 1.78 + k * .02, .34, .34, .24, GOLD, 'metal'); l.box(.27, 2.82 - k * .6, 1.93 + k * .02, .1, .1, .04, '#fff4c8'); }
        for (let i = 0; i <= 8; i++) { const u = i / 8; b.box(-1.5 + u * 1.7, 2 - Math.sin(u * Math.PI) * .5, 1.76, .24, .16, .14, GOLD, 'metal', 0, 0, Math.cos(u * Math.PI) * .7); }
        // the buttonhole: a whole bouquet
        for (const [x, y, c] of [[1.25, 3.15, '#ff5a8a'], [1.62, 2.85, '#ffd23d'], [1.05, 2.72, '#f8f0ff'], [1.55, 3.35, '#b080ff']]) { b.box(x, y, 1.72, .44, .44, .3, c, 'leaf', 0, 0, .785); l.box(x, y, 1.9, .14, .14, .04, '#fff4a0'); }
        b.box(1.2, 2.4, 1.72, .12, .8, .12, '#2e8a58', 'leaf', 0, 0, .5); b.box(1.7, 2.4, 1.7, .5, .22, .1, '#3a9a60', 'leaf', 0, 0, -.6);
      }, { see: true });
      // the head, the lace collar and the spectacles
      const head = P.head = group(body, 0, 2.3, 1.55); head.scale.setScalar(1.16);
      model(head, (b, l) => {
        for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; b.box(Math.sin(a) * 1.5, Math.cos(a) * 1.35 - .1, -.05 + (k % 2) * .14, .62, .42, .26, k % 2 ? LACE : '#d8d0f0', 'cloth', 0, 0, -a); }
        blob(b, 0, .1, .35, 1.34, 1.2, 1.05, HIDE_L, 'fur', 6); blob(b, 0, -.25, 1.25, .86, .76, .76, HIDE_L, 'fur', 4);
        for (const s of [-1, 1]) {
          blob(b, s * 1.2, .95, 0, .46, .52, .3, HIDE_D, 'fur', 3); b.box(s * 1.2, .95, .28, .34, .4, .1, PINK_D);
          b.box(s * .58, .5, 1.34, .74, .6, .16, INK); l.box(s * .48, .62, 1.44, .2, .12, .03, '#c8ffe0', 'plain', 0, 0, -.5);
          for (const [x, y, w, h] of [[0, .34, .9, .1], [0, -.34, .9, .1], [.45, 0, .1, .68], [-.45, 0, .1, .68]]) b.box(s * .58 + x, .5 + y, 1.4, w, h, .14, GOLD, 'metal');
          for (let k = 0; k < 3; k++) b.box(s * (1.05 + k * .12), -.32 - k * .2, 1.6, 1.1, .045, .045, '#d8c8e0', 'plain', 0, s * -.4, s * (-.1 - k * .2));
          b.box(s * .34, -.95, 1.55, .26, .44, .2, '#fff4d8', 'bone');
        }
        b.box(0, .5, 1.42, .34, .1, .1, GOLD, 'metal');
        // a very small top hat
        b.box(0, 1.34, .25, 1.3, .14, 1.1, INK, 'cloth'); b.box(0, 1.85, .2, .84, .9, .74, INK, 'cloth'); b.box(0, 1.56, .2, .9, .22, .8, '#c8385a', 'cloth'); b.box(.3, 2.1, .62, .14, .9, .08, '#8ae8b0', 'leaf', 0, 0, -.5);
      }, { see: true });
      // the star nose: a snout and ten wriggling rays
      const nose = P.nose = group(head, 0, -.3, 2.05);
      model(nose, (b, l) => { b.box(0, 0, -.1, .86, .72, .42, PINK_D, 'scale'); b.box(0, 0, .16, .62, .52, .18, PINK, 'scale'); for (const s of [-1, 1]) l.box(s * .14, 0, .26, .16, .2, .03, '#6a1838'); }, { see: true });
      P.rays = Array.from({ length: 10 }, (_, i) => {
        const a = (i + .5) / 10 * TAU, g = group(nose, Math.sin(a) * .34, Math.cos(a) * .3, .06), tip = group(g);
        g.rotation.z = -a;
        model(tip, (b, l) => { b.box(0, .3, .06, .24, .6, .2, i % 2 ? PINK : PINK_D, 'scale', .18, 0, 0); b.box(0, .72, .18, .18, .42, .15, PINK, 'scale', .42, 0, 0); l.box(0, .94, .3, .14, .14, .12, '#ffd0e0'); }, { shadow: false });
        return { g, tip, a };
      });
      // digging paws and little back legs
      P.legs = [[-1.75, 1.3, .9, 1], [1.75, 1.3, .9, 1], [-1.35, 1.1, -1.7, 0], [1.35, 1.1, -1.7, 0]].map(([x, y, z, front]) => {
        const hip = group(body, x, y, z), s = Math.sign(x);
        model(hip, b => { limb(b, [0, 0, 0], [s * .3, -.6, front ? .4 : .1], .72, .56, HIDE, 'fur', 3); if (front) b.box(s * .28, -.45, .3, .76, .3, .7, LACE, 'cloth'); }, { see: true });
        const paw = group(hip, s * .3, -.7, front ? .45 : .15);
        model(paw, b => {
          if (front) { b.box(0, -.12, .25, 1.1, .34, .9, PINK, 'scale', 0, s * .2, 0); for (let k = -2; k <= 1; k++) { b.box((k + .5) * .27, -.16, .84, .2, .2, .4, PINK_D, 'scale'); b.box((k + .5) * .27, -.2, 1.14, .14, .14, .34, '#fff4d8', 'bone', .25, 0, 0); } }
          else { b.box(0, -.18, .2, .74, .3, .78, '#1c1428', 'cloth'); b.box(0, -.16, .62, .5, .24, .2, GOLD, 'metal'); }
        }, { see: true });
        return { hip, paw, front, s };
      });
      P.tail = group(body, 0, 1.9, -2.7);
      model(P.tail, b => { limb(b, [0, 0, 0], [0, .6, -1], .4, .18, PINK_D, 'scale', 4); b.box(0, .76, -1.16, .34, .34, .34, PINK, 'fur'); }, { see: true });

      // stage two: a corpse flower opens round his nose, and vines rise out of his back
      P.petals = Array.from({ length: 8 }, (_, i) => {
        const at = group(head, 0, -.3, 1.7), lean = group(at);
        at.rotation.z = i / 8 * TAU;
        model(lean, (b, l) => { b.box(0, 1.1, 0, 1.1, 1.6, .2, i % 2 ? '#d8346a' : '#ff6a9a', 'leaf'); b.box(0, 2.15, .08, .8, .7, .18, i % 2 ? '#ff6a9a' : '#ff9ac8', 'leaf'); b.box(0, 2.66, .16, .4, .5, .14, '#ffd0e8', 'leaf'); for (const [x, y] of [[-.25, .8], [.2, 1.35], [0, 1.9]]) l.box(x, y, .14, .2, .2, .05, '#fff27a', 'plain', 0, 0, .785); }, { see: true });
        at.visible = false;
        return { at, lean };
      });
      P.vines = [0, 1, 2].map(() => {
        const g = group(F.root); g.visible = false;
        model(g, (b, l) => { for (let k = 0; k < 8; k++) { const u = (k + .5) / 8, w = .62 - u * .34; b.box(0, 0, u, w, w, .14, k % 2 ? '#2e8a48' : '#3aa858', 'leaf'); b.box((k % 2 ? 1 : -1) * w * .7, w * .2, u, .34, .12, .03, '#8ae05a', 'leaf'); } b.box(0, 0, 1.02, .5, .5, .07, '#d8346a', 'scale'); l.box(0, .28, 1.02, .2, .1, .05, '#fff27a'); }, { see: true });
        return g;
      });
      // stage three: inside out. The coat is gone, he is all pink lining, and his rays are his legs
      P.coat = body.children[0];
      P.inner = group(body); P.inner.visible = false;
      model(P.inner, (b, l) => {
        blob(b, 0, 2.6, -.4, 2.1, 1.9, 2, '#ff8ab0', 'scale', 8); blob(b, 0, 3.7, -.8, 1.4, 1.1, 1.3, '#d8346a', 'scale', 5);
        for (let k = 0; k < 6; k++) { const z = -2 + k * .62; for (const s of [-1, 1]) b.box(s * (1.95 - Math.abs(k - 2.5) * .16), 2.5, z, .3, 2.5 - Math.abs(k - 2.5) * .3, .22, '#fff0d8', 'bone', 0, 0, s * .12); b.box(0, 4.5 - Math.abs(k - 2.5) * .16, z, .34, .34, .26, '#fff0d8', 'bone'); }
        for (const [x, y, z] of [[1.2, 3.9, .7], [-1.3, 3.2, 1.1], [.3, 4.6, -.2], [-.8, 4.2, -1.6]]) { blob(l, x, y, z, .42, .42, .42, '#fff27a', 'plain', 3); b.box(x, y, z + .42, .16, .34, .06, INK); }
      }, { see: true });
      P.legsOut = Array.from({ length: 6 }, (_, i) => {
        const a = (i < 3 ? -1 : 1) * (.7 + (i % 3) * .75), g = group(F.root); g.visible = false;
        model(g, (b, l) => { for (let k = 0; k < 6; k++) { const u = (k + .5) / 6, w = .7 - u * .46; b.box(0, 0, u, w, w, .19, k % 2 ? PINK : PINK_D, 'scale'); } l.box(0, 0, 1.03, .3, .3, .08, '#ffd0e0'); });
        return { g, a };
      });
      // the bottle he lobs, and the stink bombs he chokes on
      P.bottle = model(F.root, (b, l) => { b.box(0, 0, 0, .7, .8, .5, '#c890ff', 'metal'); b.box(0, .55, 0, .3, .3, .3, GOLD, 'metal'); l.box(0, 0, .28, .36, .36, .03, '#ffd0f0', 'plain', 0, 0, .785); }); P.bottle.visible = false;
      P.bombs = [0, 1, 2].map(() => {
        const g = group(F.root); g.visible = false;
        const ball = group(g, 0, .75, 0);
        model(ball, (b, l) => { blob(b, 0, 0, 0, .7, .7, .7, '#4a8a5a', 'leaf', 6); b.box(0, .76, 0, .34, .2, .34, WOOD_D, 'wood'); for (const s of [-1, 1]) { l.box(s * .24, .14, .68, .18, .22, .06, '#c8ff5a'); l.box(s * .24, .14, -.68, .18, .22, .06, '#c8ff5a'); } l.box(0, -.22, .7, .5, .1, .05, '#c8ff5a'); });
        const ring = F.cue('#c8ff5a', 1.1, g); ring.visible = true;
        return { g, ball, ring };
      });

      // three giant mousetraps
      P.traps = TRAPS.map(([x, z], i) => {
        const g = group(F.root, x, 0, z);
        model(g, (b, l) => {
          b.box(0, .06, 0, 3.6, .12, 3, WOOD, 'wood'); for (const s of [-1, 1]) { b.box(s * 1.72, .14, 0, .2, .1, 3, WOOD_D, 'wood'); b.box(0, .14, s * 1.42, 3.6, .1, .2, WOOD_D, 'wood'); b.box(s * 1.5, .2, 0, .34, .2, .34, GOLD_D, 'metal'); }
          b.box(0, .2, 0, 3.2, .1, .14, SILVER, 'metal'); for (let k = 0; k < 7; k++) b.box(-.54 + k * .18, .24, 0, .09, .2, .46, '#8a9aa8', 'metal');
          b.box(0, .14, .95, .9, .06, .7, '#e8c860', 'metal');
        });
        const bar = group(g, 0, .26, 0);
        model(bar, (b, l) => { for (const s of [-1, 1]) b.box(s * 1.45, 0, -.62, .16, .16, 1.36, SILVER, 'metal'); b.box(0, 0, -1.26, 3.06, .2, .2, SILVER, 'metal'); for (let k = -4; k <= 4; k++) b.box(k * .32, .14, -1.26, .12, .2, .12, '#e8f4ff', 'metal', 0, .785, 0); l.box(0, .11, -1.26, 2.9, .03, .06, '#ffffff'); }, { see: true });
        const [cx, cz] = CRANKS[i], crank = group(F.root, cx, 0, cz), wheel = group(crank, 0, 1.15, 0);
        model(crank, b => { b.box(0, .08, 0, .8, .16, .8, WOOD_D, 'wood'); b.box(0, .6, 0, .24, 1.1, .24, '#5a6a7a', 'metal'); });
        model(wheel, (b, l) => { ringBoxes(12, .52, (px, py, a) => b.box(px, py, .16, .3, .14, .14, '#c8385a', 'metal', 0, 0, -a)); b.box(0, 0, .16, 1, .1, .08, '#c8385a', 'metal'); b.box(0, 0, .16, .1, 1, .08, '#c8385a', 'metal'); b.box(0, 0, .18, .24, .24, .2, GOLD, 'metal'); l.box(0, .52, .26, .16, .16, .06, '#ffe08a'); });
        const ring = F.cue(GOLD, 2.1, g); ring.position.y = .14;
        const cr = F.cue('#ff5a7a', .9, crank); cr.position.y = .2;
        return { g, bar, crank, wheel, ring, cr };
      });
      // the three smells
      P.pools = [0, 1, 2].map(i => {
        const g = group(F.root);
        model(g, (b, l) => {
          if (i === 0) {
            b.box(0, .5, 0, 1.7, 1, 1.7, WOOD, 'wood'); b.box(0, .5, 0, 1.9, .9, 1.3, WOOD, 'wood'); b.box(0, .5, 0, 1.3, .9, 1.9, WOOD, 'wood'); for (const y of [.18, .86]) b.box(0, y, 0, 1.96, .12, 1.96, '#4a5a6a', 'metal');
            for (const [x, z, t, h] of [[-.4, -.2, .4, 1.7], [.35, .25, -.3, 1.9], [.1, -.45, -.6, 1.55], [-.25, .45, .7, 1.5]]) { b.box(x, h - .3, z, .34, .8, .2, SILVER, 'scale', 0, t, t * .6); b.box(x - t * .18, h + .2, z, .5, .24, .12, '#8ab0c0', 'scale', 0, t, t * .6); l.box(x + .08, h - .42, z + .12, .1, .1, .04, '#20303a'); }
          } else if (i === 1) {
            b.box(0, .34, 0, 2, .68, 1.5, '#e8e0f0', 'stone'); b.box(0, .72, 0, 2.2, .16, 1.7, '#ffffff', 'stone'); for (const s of [-1, 1]) b.box(s * .8, .06, .6, .26, .26, .26, GOLD, 'metal');
            for (const [x, y, z, r] of [[-.5, .95, -.2, .4], [.3, 1, .2, .52], [.65, .9, -.35, .3], [-.1, 1.18, -.3, .28], [-.65, .86, .35, .26]]) blob(b, x, y, z, r, r, r, '#ffd8f0', 'snow', 3);
            b.box(.2, 1.5, .1, .7, .3, .46, '#ff9ac8', 'plain', 0, .5, .2);
          } else {
            b.box(0, .12, 0, 2.2, .24, 2.2, GOLD_D, 'metal'); b.box(0, .7, 0, 1.4, .95, 1.4, '#8a5ac8'); b.box(0, .7, 0, 1.6, .8, 1.1, '#9a6ad8'); b.box(0, .7, 0, 1.1, .8, 1.6, '#9a6ad8'); b.box(0, 1.34, 0, .5, .34, .5, GOLD, 'metal'); b.box(0, 1.72, 0, .9, .44, .9, GOLD_D, 'metal'); b.box(.7, 1.72, 0, .55, .14, .14, GOLD, 'metal'); l.box(-.34, .85, .82, .14, .6, .03, '#e8d0ff'); l.box(0, .62, .83, .5, .34, .03, '#ffd0f0');
          }
        });
        const ring = F.cue(COLS[i + 1], 1.75, g); ring.visible = true;
        return { g, ring };
      });
      // the sniff trail from nose to quarry, and the scent each goblin wears
      P.dots = Array.from({ length: 14 }, () => { const m = F.mesh(F.root, F.geo.box, F.soft('#ff8ab0', .85)); m.scale.set(.22, .12, .5); m.visible = false; return m; });
      P.tags = [0, 1, 2, 3].map(() => {
        const g = group(F.root); g.visible = false;
        const fish = model(g, (b, l) => { l.box(0, 0, 0, .5, .26, .1, '#8ae8b0'); l.box(-.34, 0, 0, .18, .36, .08, '#8ae8b0', 'plain', 0, 0, .785); l.box(.14, .04, .07, .08, .08, .02, INK); for (const x of [-.2, .1]) l.box(x, .34, 0, .07, .22, .05, '#b8ff8a', 'plain', 0, 0, .4); }, { shadow: false });
        const soap = model(g, (b, l) => { for (const [x, y, s] of [[-.16, 0, .26], [.16, .14, .2], [.12, -.14, .14]]) { l.box(x, y, 0, s, s, s, '#ffc0e8', 'plain', 0, 0, .785); l.box(x - s * .2, y + s * .2, s * .6, s * .24, s * .24, .02, '#ffffff'); } }, { shadow: false });
        const perf = model(g, (b, l) => { l.box(0, -.06, 0, .36, .32, .14, '#c890ff'); l.box(0, .16, 0, .14, .14, .12, GOLD); l.box(0, .28, 0, .24, .1, .14, GOLD); for (const s of [-1, 1]) l.box(s * .32, .22, 0, .1, .1, .06, '#ffd0f0', 'plain', 0, 0, .785); }, { shadow: false });
        return { g, icons: [null, fish, soap, perf] };
      });
      P.ridges = RIDGES.map(([x, z, len, ns], i) => {
        const g = group(F.root, x, 0, z); g.visible = false; if (ns) g.rotation.y = HALF;
        model(g, (b, l) => {
          const R = seeded(60 + i);
          b.box(0, .3, 0, len, .6, 1.12, '#2a1a1e', 'stone'); for (const z of [-.6, .6]) l.box(0, .04, z, len + .1, .05, .1, '#8ae8b0');
          for (let u = -len / 2 + .45; u < len / 2; u += .75) { const h = 1.15 + R() * .6; b.box(u, h / 2 + .2, (R() - .5) * .2, .72 + R() * .25, h, .7 + R() * .3, R() > .5 ? '#3c2a2e' : '#4c343a', 'stone', 0, R() * .6 - .3, (R() - .5) * .2); b.box(u, h + .3, 0, .8, .22, .86, R() > .5 ? '#5ac878' : '#8ae090', 'leaf', 0, R() - .5, 0); if (R() > .6) l.box(u, h + .52, (R() - .5) * .4, .16, .16, .16, '#ffc0e8', 'plain', .785, .785, 0); b.box(u + .3, .8, .56, .09, .8, .09, '#8ab070', 'leaf', 0, 0, R() - .5); }
        }, { see: true });
        return { g, up: 0 };
      });
      P.flowers = ['#ff8ab8', '#ffd23d', '#b080ff', '#ffffff', '#ff5a7a'].map(c => swarm(F.root, b => { b.box(0, 0, 0, .42, .1, .42, c, 'leaf'); b.box(0, .01, 0, .42, .09, .42, c, 'leaf', 0, .785, 0); b.box(0, .08, 0, .14, .06, .14, '#fff4a0'); }, 14, true));
    }

    const spots = (F, cx, cz) => [-1, 0, 1].map((k, i) => {
      const a = F.S.face + k * 1.9 + rand(-.4, .4), r = rand(6.5, 8.5);
      let x = clamp(cx + Math.sin(a) * r, -10, 10), z = clamp(cz + Math.cos(a) * r, -6.5, 10.5);
      if (hyp(x - cx, z - cz) < 5) { x = clamp(cx - Math.sin(a) * r, -10, 10); z = clamp(cz - Math.cos(a) * r, -6.5, 10.5); }
      return pack(x, z);
    });
    function host(F, dt) {
      const S = F.S, ph = phase(F), list = F.sorted();
      F.left ??= [0, 1, 2, 3].map(k => digit(S.se, k, 16)); F.wait ??= [0, 1, 2].map(i => digit(S.tr, i, 100) / 2);
      // smells rub off on whoever stands close
      list.forEach((q, k) => {
        if (k > 3) return;
        F.left[k] = Math.max(0, F.left[k] - dt);
        let now = scent(F, k);
        for (let i = 0; i < 3 && ph < 3; i++) { const [x, z] = poolAt(F, i); if (q.alive && hyp(q.x - x, q.z - z) < 1.95) { now = i + 1; F.left[k] = i === 1 ? 7 : 14; } }
        if (F.left[k] <= 0 || ph === 3) now = 0;
        S.sc = setDigit(S.sc, k, 4, now); S.se = setDigit(S.se, k, 16, Math.ceil(F.left[k]));
      });
      // traps reset in time, or at once when a crank is bonked
      for (let i = 0; i < 3; i++) {
        if (armed(F, i)) continue;
        F.wait[i] = Math.max(0, F.wait[i] - dt);
        const cranked = F.struck(...CRANKS[i], .6).length > 0;
        if (F.wait[i] <= 0 || cranked) { S.arms = setDigit(S.arms, i, 2, 1); F.wait[i] = 0; }
        S.tr = setDigit(S.tr, i, 100, Math.min(99, Math.ceil(F.wait[i] * 2)));
      }
      const clampAt = () => { S.nx = clamp(S.nx, -9, 9); S.nz = clamp(S.nz, -6.4, 9.6); };
      // he does not wait politely: scent bottles come over while he hunts
      if (S.st !== 3 && F.alive().length && (F.lob = (F.lob ?? 4) - dt) <= 0) {
        const a = F.alive(), q = a[Math.round(S.an) % a.length];
        F.lob = [3, 3.4, 2.6][ph - 1]; S.ax = r2(q.x); S.az = r2(q.z); S.an = (S.an + 1) % 999;
        F.warn({ x: q.x, z: q.z, r: 1.7, time: 1.1, dmg: 11, knock: 8, color: COLS[1 + S.an % 3] });
      }
      // in bloom, three vines come down in a fan, one of them on somebody
      if (ph === 2 && S.st !== 3 && F.alive().length && (F.vine = (F.vine ?? 2) - dt) <= 0) {
        F.vine = 4.4;
        const a = F.alive(), q = a[(Math.round(S.an) + 1) % a.length];
        S.vd = r2(angle(q.x - S.nx, q.z - S.nz)); S.vt = r2(S.t);
        for (const o of [-1.5, 0, 1.5]) F.warn({ x: S.nx, z: S.nz, dir: S.vd + o, len: 13, width: 1.8, time: 1.15, dmg: 13, knock: 10, color: '#8ae05a' });
      }
      const spring = () => {
        for (let i = 0; i < 3 && ph < 3; i++) if (armed(F, i) && hyp(S.nx - TRAPS[i][0], S.nz - TRAPS[i][1]) < (S.miss >= 4 ? 2.7 : 2)) {
          S.arms = setDigit(S.arms, i, 2, 0); F.wait[i] = ph === 1 ? 7 : 14; S.tr = setDigit(S.tr, i, 100, Math.ceil(F.wait[i] * 2));
          S.nx = TRAPS[i][0]; S.nz = TRAPS[i][1]; S.mv = 0; F.open(3); return true;
        }
        return false;
      };
      // he goes through his own ridges like a plough through cake
      const plough = () => RIDGES.forEach((_, i) => { if (standing(F, i) && toRidge(i, S.nx, S.nz) < 1.7) S.arms = setDigit(S.arms, i + 3, 2, 0); });
      const smelly = want => F.nearest(S.nx, S.nz, list.filter((q, k) => q.alive && scent(F, k) === want));
      const recover = () => { F.go(6); };
      if (S.st === 0) {                                      // sniff, sniff (inside out, he needs no smell at all)
        const q = ph === 3 ? F.nearest(S.nx, S.nz) : smelly(FISH) ?? smelly(SCENT) ?? smelly(0);
        if (!q) { if (S.stt > .4) { F.go(4); F.warn({ x: S.nx, z: S.nz, r: 6.5, width: 2.5, fx: 'wave', time: 1.4, dmg: 13, color: PINK }); } return; }
        const k = list.indexOf(q), perfumed = scent(F, k) === SCENT;
        if (S.stt < lockT(F)) {
          S.tx = q.x; S.tz = q.z; S.dir = angle(q.x - S.nx, q.z - S.nz); S.len = 0;
          S.face += wrap(S.dir - S.face) * Math.min(1, dt * 9);
          F.locked = false; F.quarry = k;
        } else if (perfumed) { F.go(2); F.quarry = k; }
        else if (!F.locked) {
          F.locked = true; S.face = S.dir; S.len = clamp(hyp(S.tx - S.nx, S.tz - S.nz) + 4.5, 7, 19); S.tx = S.nx; S.tz = S.nz;
          F.warn({ x: S.nx, z: S.nz, dir: S.dir, len: S.len + 2.2, width: 2.4 + sizeOf(F) * 1.4, time: sniffT(F) - lockT(F), dmg: 16, knock: 12, color: PINK });
        }
        if (S.st === 0 && S.stt >= sniffT(F) && F.locked) F.go(1);
      } else if (S.st === 1) {                               // the charge
        const k = ease(S.stt / .42);
        S.nx = S.tx + Math.sin(S.dir) * S.len * k; S.nz = S.tz + Math.cos(S.dir) * S.len * k; clampAt(); plough();
        if (spring()) return;
        if (S.stt > .5) {
          if (ph === 3) { F.go(7); S.gulp = 0; [S.b0, S.b1, S.b2] = spots(F, ...noseAt(F)); S.fly = 0; }
          else { S.miss = Math.min(9, S.miss + 1); if (ph === 2 && S.seq % 3 === 2) F.go(5); else recover(); }
        }
      } else if (S.st === 2) {                               // the waltz after a perfumed goblin
        const q = list[F.quarry]?.alive && scent(F, F.quarry) === SCENT ? list[F.quarry] : smelly(SCENT);
        if (!q) { recover(); return; }
        const d = hyp(q.x - S.nx, q.z - S.nz);
        S.face += wrap(angle(q.x - S.nx, q.z - S.nz) - S.face) * Math.min(1, dt * 5);
        if (d > 1.4) { S.nx += Math.sin(S.face) * 3.9 * dt; S.nz += Math.cos(S.face) * 3.9 * dt; clampAt(); plough(); }
        if (spring()) return;
        if (d < 3.4 && S.stt > 1.2 && !F.kiss) { F.kiss = 1; const [x, z] = noseAt(F); F.warn({ x, z, r: 2.4, time: 1, dmg: 10, knock: 12, color: '#ff5a8a' }); }
        if (S.stt > 7 || F.kiss && S.stt > 6) { recover(); }
      } else if (S.st === 3) {                               // caught! bonk that nose
        if (F.combo(3)) recover();
        else if (S.stt > (S.miss >= 4 ? 6.5 : 3.6)) { if (!S.hits) S.miss = Math.min(9, S.miss + 1); recover(); }
      } else if (S.st === 4) {                               // smells nothing: stamps about
        S.face += dt * 2.4;
        if (S.stt > 2.2) recover();
      } else if (S.st === 5) {                               // a perfectly enormous sneeze
        if (S.stt > .25 && !F.sneezed) { F.sneezed = 1; for (const [o, d] of [[0, 4.6], [-.6, 6], [.6, 6]]) F.warn({ x: S.nx + Math.sin(S.face + o) * d, z: S.nz + Math.cos(S.face + o) * d, r: 2.1, time: 1.1, dmg: 13, color: '#c8ffe0', fx: 'ring' }); }
        if (S.stt > 1.7) recover();
      } else if (S.st === 7) {                               // the great inhale: whack the stink bombs down his throat
        const [mx, mz] = noseAt(F), keys = ['b0', 'b1', 'b2'];
        S.face += wrap(angle(-S.nx, 3 - S.nz) - S.face) * Math.min(1, dt * .5);
        keys.forEach((key, i) => {
          if (!S[key]) return;
          let [x, z] = unpack(S[key]);
          if (!(S.fly >> i & 1)) { if (S.stt > .5 && F.struck(x, z, .7, 1.7).length) S.fly += 1 << i; return; }
          const d = hyp(mx - x, mz - z), step = 13 * dt;
          if (d <= step + .5) { S[key] = 0; S.fly -= 1 << i; S.gulp++; }
          else S[key] = pack(x + (mx - x) / d * step, z + (mz - z) / d * step);
        });
        if (S.gulp >= 2) { S.b0 = S.b1 = S.b2 = S.fly = 0; F.open(3); }
        else if (S.stt > (S.miss >= 4 ? 10 : 7) && !S.fly) {
          S.miss = Math.min(9, S.miss + 1); S.b0 = S.b1 = S.b2 = 0; F.sneezed = 0; F.go(5);
        }
      } else {                                               // dusts himself off and strolls back
        S.nx += (clamp(S.nx, -5, 5) - S.nx) * Math.min(1, dt * 1.4) ; S.nz += (clamp(S.nz, -5, 3) - S.nz) * Math.min(1, dt * 1.4);
        if (S.stt > (ph === 1 ? .8 : .6) && F.alive().length) {
          F.go(0); F.locked = false; F.sneezed = F.kiss = 0; S.seq++;
          if (ph === 2) RIDGES.forEach((_, i) => { if (toRidge(i, S.nx, S.nz) > 1.8) S.arms = setDigit(S.arms, i + 3, 2, 1); });   // up they come again
        }
      }
    }
    function morph(F) {
      const S = F.S;
      F.go(6); S.b0 = S.b1 = S.b2 = S.fly = S.gulp = 0; F.lob = 2.2; F.vine = 1.4; F.locked = false; F.sneezed = F.kiss = 0;
      if (phase(F) === 3) RIDGES.forEach((_, i) => { S.arms = setDigit(S.arms, i + 3, 2, 0); });
    }

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, b = F.b, st = S.st, stt = S.stt, dead = F.dead, intro = b.intro > 0 ? b.intro : 0, list = F.sorted();
      const V = F.V;
      if (V.x === undefined || intro) { V.x = S.nx; V.z = S.nz; V.f = S.face; }
      const q = dt ? 1 - Math.exp(-18 * dt) : 1, px = V.x, pz = V.z;
      V.x += (S.nx - V.x) * q; V.z += (S.nz - V.z) * q; V.f += wrap(S.face - V.f) * q;
      const speed = dt ? hyp(V.x - px, V.z - pz) / dt : 0;
      V.gait = (V.gait ?? 0) + (dt ?? 0) * (4 + speed * 2.2);
      const move = clamp(speed / 2.4, 0, 1), sniffing = st === 0 && !dead && !intro, dazed = st === 3 && !dead;
      // entrance: he burrows up out of the floor
      const up = intro ? ramp(intro, .4, 2.4) : 0, sz = sizeOf(F), g2 = F.grow(2), g3 = F.grow(3), inhale = st === 7 && !dead;
      const changing = S.mo > 0 && !dead, squash = changing ? Math.sin(t * 24) * .08 : 0;
      P.mole.position.set(V.x, -up * 6.5 * sz + (st === 4 ? Math.abs(Math.sin(stt * 7)) * .45 * (1 - ramp(stt, 1.6, 2.2)) : 0) + (changing ? Math.sin(clamp(1 - S.mo / 2.8, 0, 1) * Math.PI) * 2.4 : 0) + g3 * 1.1, V.z);
      P.mole.rotation.y = V.f + (changing ? ease(1 - S.mo / 2.8) * TAU * 2 : 0);
      P.mole.scale.set(sz * (1 - squash), sz * (1 + squash), sz * (1 - squash));
      if (intro && dt && Math.random() < dt * 30) F.emit(V.x + rand(-2, 2), .2, V.z + rand(-2, 2), ['#7a625e', '#4a3a44', '#c8a878'], { n: 4, speed: 4, up: 7, size: .34 });
      const body = P.body;
      body.position.y = Math.abs(Math.sin(V.gait)) * .24 * move + Math.sin(t * 2.2) * .05 + (st === 1 ? -.25 : 0) + (dazed ? -.55 * ramp(stt, 0, .3) : 0);
      body.rotation.set(st === 1 ? .12 : sniffing ? -.07 + bump(stt, lockT(F) - .1, sniffT(F), .2) * .22 : dazed ? .06 : 0, 0, Math.sin(V.gait) * .07 * move + (st === 2 ? Math.sin(t * 5) * .1 : 0) + (dazed ? Math.sin(t * 3) * .1 : 0));
      body.scale.set(1, 1 + Math.sin(t * 2.2) * .012, 1);
      // out of his coat
      const inside = g3 > .5;
      P.coat.visible = !inside; P.inner.visible = inside; P.tail.visible = !inside; P.head.position.y = 2.3 + g3 * .5;
      P.inner.scale.setScalar(1 + Math.sin(t * 6) * .025 + (inhale ? .12 + Math.sin(t * 17) * .03 : 0));
      for (const l of P.legs) l.hip.visible = !inside;
      const sneeze = st === 5 ? bump(stt, .1, 1.5, .3) : 0;
      P.head.rotation.set(sniffing ? -.22 + Math.sin(t * 11) * .05 : st === 1 ? .2 : sneeze ? -.5 * (1 - ramp(stt, 1.25, 1.4)) + ramp(stt, 1.3, 1.45) * .7 : dazed ? .32 : 0, sniffing ? Math.sin(t * 7) * .1 : st === 4 ? Math.sin(t * 9) * .7 : dazed ? Math.sin(t * 4) * .3 : Math.sin(t * .9) * .08, dazed ? Math.sin(t * 5) * .2 : st === 2 ? Math.sin(t * 5 + 1) * .22 : 0);
      P.head.position.z = 1.55 + (st === 1 ? .35 : 0);
      P.nose.scale.setScalar(1 + g3 * .55 + (sniffing ? Math.abs(Math.sin(t * 13)) * .22 : 0) + (dazed ? .3 + Math.sin(t * 9) * .08 : 0) + sneeze * .25 + (inhale ? .35 + Math.sin(t * 20) * .1 : 0));
      P.rays.forEach(r => r.g.scale.setScalar(1 + g2 * .5 + g3 * .5 + (inhale ? .4 : 0)));
      P.rays.forEach((r, i) => { r.tip.rotation.x = dazed ? .9 + Math.sin(t * 4 + i) * .2 : Math.sin(t * (sniffing ? 17 : 5) + i * 1.9) * (sniffing ? .45 : .2); r.tip.rotation.z = Math.sin(t * 7 + i * 2.6) * .14; });
      P.legs.forEach((l, i) => {
        const a = V.gait + (i === 0 || i === 3 ? 0 : Math.PI);
        l.hip.rotation.x = Math.sin(a) * .7 * move + (dazed ? (l.front ? -.6 : .6) : 0); l.hip.rotation.z = dazed ? l.s * .5 : st === 4 ? l.s * Math.sin(t * 14) * .2 : 0;
        l.paw.rotation.x = Math.max(0, -Math.cos(a)) * .6 * move + (l.front && sniffing ? Math.max(0, Math.sin(t * 9 + i * 3)) * .3 : 0);
      });
      P.tail.rotation.set(Math.sin(t * 2) * .12, Math.sin(t * (st === 2 ? 9 : 2.6)) * .5, 0);
      // the flower
      P.petals.forEach((p, i) => {
        p.at.visible = g2 > .02 && g3 < .5;
        p.at.scale.setScalar(Math.max(.02, g2) * (1 + g3 * .25));
        p.lean.rotation.x = lerp(1.35, dazed ? .9 : -.3, g2) + Math.sin(t * 3 + i) * .08 + (st === 1 ? .5 : 0) - (inhale ? .55 : 0);
      });
      const root = [V.x, P.mole.position.y + 3 * sz, V.z];
      P.vines.forEach((v, i) => {
        v.visible = g2 > .02 && g3 < .5 && !dead && !intro;
        if (!v.visible) return;
        const dir = S.vd + (i - 1) * 1.5, since = S.vt ? t - S.vt : 9;
        let r = 3.2, a = V.f + Math.PI + (i - 1) * 1.1, y = root[1] + 1.6 + Math.sin(t * 2.4 + i * 2) * .6;
        if (since < 1.75) {                                  // rear up over the lane, then crack down along it
          const lift = ramp(since, 0, .8), slam = ramp(since, 1.02, 1.17), back = ramp(since, 1.45, 1.75);
          const rr = lerp(lerp(3.2, 5, lift), 12.5, slam), yy = lerp(lerp(y, 9, lift), .4, slam);
          r = lerp(rr, 3.2, back); y = lerp(yy, y, back); a = lerp(dir, a, back);
          if (F.changed('slam' + i, slam > .9) && slam > .9) { F.shake(.35); F.tone(120, 40, .25, 'square', .16); for (let k = 3; k < 13; k += 3) F.emit(S.nx + Math.sin(dir) * k, .2, S.nz + Math.cos(dir) * k, ['#8ae05a', '#c8a878'], { n: 7, speed: 3, up: 4, size: .26 }); }
        }
        span(v, root[0], root[1], root[2], V.x + Math.sin(a) * r, Math.max(.3, y * g2 + (1 - g2) * root[1]), V.z + Math.cos(a) * r);
      });
      // inside out, he walks on six of his own rays
      P.legsOut.forEach((l, i) => {
        l.g.visible = g3 > .5 && !dead;
        if (!l.g.visible) return;
        const step = Math.sin(V.gait * 1.4 + i * 2.1), a = V.f + l.a + step * .18 * move, r = 3.6 + (dazed ? .9 : 0);
        const k = clamp((g3 - .5) * 2, 0, 1);
        span(l.g, V.x, root[1] - .6, V.z, V.x + Math.sin(a) * r * k, lerp(root[1], Math.max(.2, step * move * 1.1) + (dazed ? .15 : .2), k), V.z + Math.cos(a) * r * k);
      });
      // bottles in the air
      if (F.changed('lob', S.an) && !dead) { F.lobAt = t; F.tone(520, 1040, .18, 'triangle', .1); }
      const fl = F.lobAt === undefined ? 9 : (t - F.lobAt) / 1.1, mouth = noseAt(F, V.x, V.z, V.f);
      P.bottle.visible = fl >= 0 && fl < 1 && !dead && !intro;
      if (P.bottle.visible) { P.bottle.position.set(lerp(mouth[0], S.ax, fl), lerp(3 * sz, .4, fl) + Math.sin(fl * Math.PI) * 6, lerp(mouth[1], S.az, fl)); P.bottle.rotation.set(fl * 11, fl * 5, 0); }
      else if (F.changed('smash', fl >= 1 && fl < 2) && fl >= 1 && fl < 2) { F.tone(1600, 300, .14, 'square', .1); F.emit(S.ax, .4, S.az, [COLS[1 + Math.round(S.an) % 3], '#ffffff'], { n: 26, speed: 6, up: 4, size: .2 }); }
      // stink bombs
      P.bombs.forEach((bm, i) => {
        const v = S['b' + i];
        bm.g.visible = !!v && !dead && inhale;
        if (!bm.g.visible) return;
        const [x, z] = unpack(v), flying = S.fly >> i & 1;
        bm.g.position.set(x, 0, z);
        bm.ball.position.y = .75 + (flying ? 1.1 : Math.abs(Math.sin(t * 5 + i)) * .25); bm.ball.rotation.x = flying ? t * 14 : 0; bm.ball.rotation.y = flying ? 0 : t * 1.5;
        bm.ring.visible = !flying; bm.ring.scale.setScalar(1.1 + Math.sin(t * 8 + i) * .12);
        if (F.changed('fly' + i, !!flying) && flying) { F.tone(300, 1200, .25, 'square', .14); F.float(x, 2.6, z, 'WHACK!', '#c8ff5a'); }
        if (flying && dt) F.emit(x, 1.8, z, ['#c8ff5a', '#4a8a5a'], { n: 2, speed: .5, up: .3, g: 0, life: .5, size: .3 });
      });
      if (F.changed('gulp', S.gulp) && S.gulp > 0) { F.shake(.5); F.tone(160, 50, .4, 'sawtooth', .24); F.float(mouth[0], 4.6, mouth[1], S.gulp >= 2 ? 'HURK!!' : 'GULP!', '#c8ff5a'); F.emit(mouth[0], 2.4, mouth[1], ['#c8ff5a', '#4a8a5a'], { n: 30, speed: 5, up: 4, size: .3 }); }
      // traps and cranks
      P.traps.forEach((tp, i) => {
        const on = armed(F, i);
        tp.g.visible = tp.crank.visible = g3 < .5;
        if (F.changed('trap' + i, on)) { if (on) { F.tone(300, 700, .25, 'square', .1); F.emit(TRAPS[i][0], .6, TRAPS[i][1], [GOLD, '#fff'], { n: 14, speed: 3, up: 3 }); } else { F.shake(.6); F.tone(180, 40, .4, 'square', .24); F.tone(1200, 300, .15, 'sawtooth', .14); F.emit(TRAPS[i][0], .8, TRAPS[i][1], [SILVER, '#ffffff', WOOD], { n: 34, speed: 8, up: 6, size: .24 }); F.float(TRAPS[i][0], 5.4, TRAPS[i][1], 'SNAP!', '#ffffff'); } }
        const target = on ? 0 : -2.45;
        tp.bar.rotation.x += (target - tp.bar.rotation.x) * (dt ? Math.min(1, dt * (on ? 4 : 28)) : 1);
        tp.ring.visible = on && !intro; if (on) tp.ring.scale.setScalar(2.1 + Math.sin(t * 4 + i) * .08);
        tp.wheel.rotation.z = on ? 0 : -t * 1.4; tp.cr.visible = !on; if (!on) tp.cr.scale.setScalar(.9 + Math.sin(t * 8) * .12);
      });
      // the smells
      P.pools.forEach((p, i) => {
        const [x, z] = poolAt(F, i);
        p.g.visible = g3 < 1;                                 // inside out, he swallows the lot
        p.g.position.set(lerp(x, V.x, g3 * g3), Math.sin(g3 * Math.PI) * 6, lerp(z, V.z, g3 * g3)); p.g.scale.setScalar(Math.max(.05, 1 - g3)); p.ring.scale.setScalar(1.95 + Math.sin(t * 3 + i * 2) * .08);
        if (g3 < .5 && dt && Math.random() < dt * 9) F.emit(x + rand(-.6, .6), 1.8 + rand(0, .5), z + rand(-.6, .6), i === 0 ? ['#8ae8b0', '#b8ff8a'] : i === 1 ? ['#ffffff', '#ffc0e8'] : ['#c890ff', '#ffd0f0'], { n: 1, speed: .4, up: 1.2, g: -1, life: 1.6, size: i === 1 ? .22 : .16 });
      });
      P.tags.forEach((tag, k) => {
        const who = list[k], s = who ? scent(F, k) : 0;
        tag.g.visible = !!who && s > 0 && !dead;
        if (!tag.g.visible) return;
        tag.g.position.set(who.x, (who.y ?? 0) + 2.35 + Math.sin(t * 4 + k) * .08, who.z); tag.g.scale.setScalar(1.25);
        tag.icons.forEach((m, i) => { if (m) m.visible = i === s; });
        if (dt && Math.random() < dt * 7) F.emit(who.x, (who.y ?? 0) + 1, who.z, [COLS[s], '#ffffff'], { n: 1, speed: .9, up: .8, g: -.4, life: .9, size: .13 });
        if (F.changed('sc' + k, s) && s) { F.tone(s === 2 ? 900 : s === 1 ? 180 : 660, s === 2 ? 1500 : s === 1 ? 90 : 990, .25, s === 1 ? 'sawtooth' : 'sine', .12); F.float(who.x, 3.2, who.z, ['', 'PHEW! FISHY', 'SQUEAKY CLEAN', 'LOVELY'][s], COLS[s]); }
      });
      // the sniff trail
      const showTrail = (sniffing || st === 2) && !dead && g3 === 0;
      const nose = noseAt(F, V.x, V.z, V.f);
      let aim = null;
      if (showTrail) {
        const k = [FISH, SCENT, 0].map(w => list.reduce((best, p, i) => p.alive && scent(F, i) === w && (best < 0 || hyp(p.x - V.x, p.z - V.z) < hyp(list[best].x - V.x, list[best].z - V.z)) ? i : best, -1)).find(i => i >= 0);
        aim = st === 0 && stt >= lockT(F) ? [nose[0] + Math.sin(S.dir) * S.len, nose[1] + Math.cos(S.dir) * S.len] : list[k] && [list[k].x, list[k].z];
      }
      P.dots.forEach((d, i) => {
        d.visible = !!aim; if (!aim) return;
        const u = (i + (t * 2.6) % 1) / 14, x = lerp(nose[0], aim[0], u), z = lerp(nose[1], aim[1], u);
        d.position.set(x, .16 + Math.sin(u * 20 - t * 8) * .08, z); d.rotation.y = angle(aim[0] - nose[0], aim[1] - nose[1]);
        const trap = TRAPS.some(([tx, tz], n) => armed(F, n) && hyp(x - tx, z - tz) < 1.9);
        d.material.color.set(trap ? '#ffe14d' : '#ff8ab0'); d.scale.set(trap ? .5 : .22, .12, .5);
      });
      if (!dead && !intro) shove(V.x, V.z, 2.15 * sz);
      // the ridges: every device raises the same ones, and nudges its own goblin out from under
      const me = ctx.me, ph = phase(F);
      P.ridges.forEach((r, i) => {
        const on = !dead && !intro && standing(F, i), [x, z, len, ns] = RIDGES[i];
        if (r.on !== on) {
          r.on = on; F.piece('ridge' + i, { on });
          if (dt) { F.emit(x, .4, z, ['#7a5444', '#c8a878', '#4a3a44'], { n: 26, speed: 5, up: 5, size: .32 }); F.tone(on ? 70 : 140, on ? 160 : 40, .4, 'sawtooth', .16); F.shake(.3); }
        }
        r.up += ((on ? 1 : 0) - r.up) * (dt ? Math.min(1, dt * 9) : 1);
        r.g.visible = r.up > .03; r.g.scale.y = Math.max(.03, r.up);
        if (on && me && toRidge(i, me.x, me.z) < .42 && me.y < 1) { const s = (ns ? me.x - x : me.z - z) < 0 ? -1 : 1; F.put(ns ? x + s * 1.05 : me.x, 0, ns ? me.z : z + s * 1.05); }
      });
      // the inhale: every device drags its own goblin towards the mouth
      if (inhale && me && !dead) {
        const dx = mouth[0] - me.x, dz = mouth[1] - me.z, d = hyp(dx, dz) || 1, v = 3.3 * ramp(stt, .3, 1.2);
        ctx.push?.(dx / d * v, dz / d * v);
        if (d < 1.7) F.zap(15, mouth[0], mouth[1], 14);
      }
      if (inhale && dt) { for (let i = 0; i < 3; i++) { const a = rand(0, TAU), r = rand(4, 9), x = mouth[0] + Math.sin(a) * r, z = mouth[1] + Math.cos(a) * r; F.emit(x, rand(.3, 3), z, ['#ffffff', '#ffc0e8'], { n: 1, speed: .2, up: 0, g: 0, life: .35, size: .18 }); } if (F.changed('suck', Math.floor(t * 2.5))) F.tone(90, 340, .38, 'sawtooth', .09); }
      // caught in the sneeze: you catch it too
      if (st === 5 && F.changed('wet', stt > 1.35) && stt > 1.35 && me && [[0, 4.6], [-.6, 6], [.6, 6]].some(([o, d]) => hyp(me.x - S.nx - Math.sin(S.face + o) * d, me.z - S.nz - Math.cos(S.face + o) * d) < 2.3)) F.status('sneeze', { dur: 4 });
      if (F.changed('st', st)) {
        if (st === 0) { F.tone(200, 500, .14, 'sawtooth', .1); F.tone(240, 600, .14, 'sawtooth', .1); if (F.once('sniff')) { F.say('Nosegay', 'I cannot see a thing. I do not NEED to. Sniff... sniff!', '#ff9ac8'); F.say('Nib', 'He follows his nose! Get fishy and stand behind a trap!', '#7dff8a'); } }
        if (st === 1) { F.tone(90, 60, .6, 'sawtooth', .2); F.shake(.35); }
        if (st === 2) { F.tone(520, 780, .5, 'sine', .14); F.say('Nosegay', 'Is that... lilac and regret? My DEAR! Wait for me!', '#ff9ac8'); }
        if (st === 3) { F.callout('GOT HIM!'); F.tone(700, 90, .8, 'square', .18); F.say('Nosegay', 'My nose! My exquisite, expensive NOSE!', '#ff9ac8'); }
        if (st === 4) F.say('Nosegay', 'Nothing but soap. How DARE you be clean at me!', '#ff9ac8');
        if (st === 5) F.tone(400, 900, .9, 'sawtooth', .12);
        if (st === 7) { F.callout('HE INHALES! WHACK THE STINK BOMBS IN!'); F.tone(60, 420, 1.4, 'sawtooth', .2); if (F.once('suck')) F.say('Nib', 'Fight the pull! Bonk TWO green bombs down his throat!', '#7dff8a'); }
      }
      if (st === 5 && F.changed('achoo', stt > 1.35) && stt > 1.35) { F.float(nose[0], 4, nose[1], 'AH-CHOO!', '#c8ffe0'); F.shake(.6); F.tone(1000, 80, .35, 'sawtooth', .22); F.emit(nose[0], 1.9, nose[1], ['#c8ffe0', '#ffffff'], { n: 50, speed: 10, up: 2, life: .7, size: .2 }); }
      if (dazed && dt && Math.random() < dt * 9) { const a = t * 5; F.emit(nose[0] + Math.sin(a) * 1, 3.4, nose[1] + Math.cos(a) * 1, ['#ffe14d', '#ffffff'], { n: 1, speed: .1, up: .2, g: 0, life: .5, size: .26 }); }
      if (st === 1 && dt) F.emit(V.x, .2, V.z, ['#c8a878', '#7a625e'], { n: 4, speed: 3, up: 3, size: .3 });
      if (F.changed('ph', phase(F)) && !dead) { if (phase(F) === 2) { F.say('Nosegay', 'I have been WATERING myself. Behold! I am in bloom!', '#ff9ac8'); F.say('Nib', 'Vines! And sprung traps stay shut: bonk the red wheels!', '#7dff8a'); } else { F.say('Nosegay', 'Oh! I have turned right inside out. Do I smell DINNER?', '#ff9ac8'); F.say('Nib', 'He is all nose now! Forget the traps!', '#7dff8a'); } }
      for (const f of P.flowers) f.count = 0;
    }

    function death(F, t) {
      const P = F.P, V = F.V;
      const n = [V.x + Math.sin(V.f) * 3.7, V.z + Math.cos(V.f) * 3.7];
      // three sneezes, then he rolls over in a heap of flowers, perfectly happy
      const roll = ramp(t, 2.2, 3);
      P.body.rotation.set(0, 0, roll * 2.9); P.body.position.y = roll * 3.5;
      P.head.rotation.set(t < 2.2 ? -.5 + Math.abs(Math.sin(t * 4.5)) * .9 : 0, 0, 0);
      P.legs.forEach((l, i) => l.hip.rotation.x = roll * Math.sin(t * 6 + i) * .35);
      P.rays.forEach((r, i) => r.tip.rotation.x = Math.sin(t * 3 + i) * .5);
      for (const d of P.dots) d.visible = false;
      for (const tp of P.traps) tp.ring.visible = tp.cr.visible = false;
      for (const v of P.vines) v.visible = false;
      for (const l of P.legsOut) l.g.visible = false;
      for (const bm of P.bombs) bm.g.visible = false;
      P.bottle.visible = false;
      for (const p of P.petals) p.lean.rotation.x = -.3 + Math.sin(t * 3) * .2;
      P.mole.scale.setScalar(SIZE[2]);
      P.ridges.forEach((r, i) => { if (r.on) { r.on = false; F.piece('ridge' + i, { on: false }); } r.g.visible = false; });
      [.5, 1.1, 1.75].forEach((at, i) => { if (F.changed('s' + i, t > at) && t > at) { F.float(n[0], 4 + i * .5, n[1], ['AH...', 'AH-CHOO!', 'AH-CHOOOO!'][i], '#c8ffe0'); F.shake(.4 + i * .3); F.tone(900 - i * 200, 80, .4, 'sawtooth', .2); F.emit(n[0], 2, n[1], ['#c8ffe0', '#ffffff', '#ffc0e8'], { n: 30 + i * 20, speed: 9 + i * 3, up: 4, size: .22 }); } });
      if (F.changed('boom', t > 1.8) && t > 1.8) { ctx.flash?.('#ffc0e8'); F.say('Nosegay', 'So many flowers... I can smell... everything. Bliss.', '#ff9ac8'); F.tone(523, 1568, 1, 'triangle', .16); for (let i = 0; i < 4; i++) F.ring(V.x, .1 + i * .1, V.z, i % 2 ? '#c890ff' : '#ff8ab8', 4 + i * 3, .5 + i * .2); }
      for (const im of P.flowers) im.count = t > 1.8 ? 14 : 0;
      for (let i = 0; i < 70 && t > 1.8; i++) {
        const k = Math.max(0, t - 1.8 - (i % 9) * .03), a = i * 2.39, v = 7 + (i % 7) * 1.4;
        const y = 1.5 + v * k - 7 * k * k, land = .08 + (i % 5) * .012, tk = y < land ? (v + Math.sqrt(v * v + 28 * 1.4)) / 14 : k, r = (1.5 + (i % 11) * .9) * Math.min(1, tk * .9);
        put(P.flowers[i % 5], Math.floor(i / 5), V.x + Math.sin(a) * r, Math.max(land, y), V.z + Math.cos(a) * r, y > land ? k * 5 + i : 0, i, y > land ? k * 3 : 0);
      }
      P.mole.position.y = 0;
    }

    return boss({
      name: 'Nosegay', title: 'He only believes his nose', color: '#ff8ab0', radius: 1.6, height: 4, pips: 15,
      keys: ['nx', 'nz', 'face', 'tx', 'tz', 'sc', 'se', 'tr', 'arms', 'dir', 'len', 'miss', 'ax', 'az', 'an', 'vd', 'vt', 'b0', 'b1', 'b2', 'fly', 'gulp'], initial: { nz: -6, arms: 7, st: 6 },
      stages: [10, 5], stageCall: ['HE IS IN BLOOM!', 'INSIDE OUT!'], morph, core: F => [F.V.x ?? 0, 2.5, F.V.z ?? -6],
      cheer: ['ON THE NOSE!', 'HE FELT THAT!', 'SNIFF THAT!', 'RIGHT UP THE SNOUT!'], finish: 'OUT-SMELLED!',
      at: [0, 0, -6], map, build, host, view, death,
      takeover(F) { F.left = F.wait = undefined; F.locked = F.S.len > 0; F.sneezed = F.S.stt > .25 ? 1 : 0; F.kiss = 0; },
      weak: F => { if (F.S.st !== 3 || F.S.pips <= 0 || F.S.stt < .25) return null; const [x, z] = noseAt(F); return { x, z, r: 1.5, height: 3 }; },
      pipAt: F => [F.V.x ?? 0, 5 + sizeOf(F) * 2.6, F.V.z ?? -6],
      cam: { dist: 14.5, pitch: .68, lift: 1.6 },
      shot: { look: F => [F.S.nx, 2.6, F.S.nz], near: 9, far: 20 },
      hud: F => [phase(F) === 3 ? 'He is all nose...' : 'He sniffs... be fishy, stand behind a trap', 'DODGE!', 'Lead him across a trap', 'BONK his nose!', 'Too clean! He is lost', 'Mind the sneeze!', phase(F) === 3 ? 'Get ready...' : 'Get a smell: fish, soap or perfume', 'Bombs into his mouth! ' + Math.round(F.S.gulp) + '/2'][F.S.st] ?? ''
    });
  })();

  /* =====================================================================
     3. MADAME MIMICRY, the porcelain mime behind the looking glass
     She does what you do, on her side of the mirror. Walk so that SHE steps on a trapdoor.
     ===================================================================== */
  const mimicry = (() => {
    const MZ = -3.5, TRAPS = [[-6, -7], [0, -7], [6, -7], [-3, -11], [3, -11]];
    const CHINA = '#f6f0f4', CHINA_D = '#d4c8dc', INK = '#1c1226', RED = '#e0345a', ROSE = '#ff6a8a', NAVY = '#2c2a5a', STRIPE = '#f0e8f8', GOLD = '#ffc94a', GOLD_D = '#a87420', WOOD = '#7a4a34', VELVET = '#9a1c3e', BLUE_A = '#7482b8', BLUE_B = '#5a689c';
    const phase = F => F.stage();
    // a mime not much taller than you; then four-armed and twice the size; then three little ones
    const sizeOf = F => .56 + .24 * F.grow(2);
    const MINI = ['#ff5a8a', '#5ad8ff', '#8aff6a'], miniKeys = [['ax', 'az'], ['bx', 'bz'], ['cx', 'cz']], out = (F, i) => digit(F.S.gone, i, 2) === 1;
    // act two: the goblins' own stage is nothing but trapdoors, 5 by 4. Tile 12 (where you come back) never opens
    const tileAt = k => [-8.8 + (k % 5) * 4.4, -2.5 + 3.625 * (Math.floor(k / 5) + .5)];
    const PATTERNS = [(c, r) => c % 2 === 1, (c, r) => r % 2 === 0, (c, r) => (c + r) % 2 === 0, (c, r) => c % 2 === 0, (c, r) => r % 2 === 1];
    const trapdoor = (F, k) => {                                               // 0 shut, 1 rattling, 2 open
      const S = F.S, fast = phase(F) === 3, P = fast ? 3.4 : 4.2, n = Math.floor(S.t / P), at = S.t - n * P;
      if (k === 12 || !PATTERNS[n % PATTERNS.length](k % 5, Math.floor(k / 5))) return 0;
      const [x, z] = tileAt(k);
      if (S.st === 2 && Math.abs(S.mx - x) < 3.4 && Math.abs(S.mz - z) < 3) return 0;     // never under her mask
      return at < 1.3 ? 1 : at < (fast ? 2.6 : 2.8) ? 2 : 0;
    };
    // where a trap "is" on the goblins' side
    const twin_ = (F, i) => [TRAPS[i][0] * (phase(F) === 2 ? -1 : 1), 2 * MZ - TRAPS[i][1]];

    function map() {
      return {
        name: 'The Looking-Glass Theatre', line: 'Applause, please, for your own reflection.',
        theme: { sky: ['#1c0a22', '#6a1e42'], fog: [36, 110], sun: '#ffd0c0', light: [1.02, .9, .92], air: ['#ffd0a0', '#ff8ab0'], abyss: { type: 'dark', colors: ['#0e0612', '#28102a', '#ffc070'] } },
        floorY: -14,
        palette: { top: '#9a6446', side: '#5a3228', under: '#341c1c', trim: '#e8b45a', pattern: 'wood' },
        pieces: [{ k: 'deck', id: 'stage', dynamic: true, x: 0, y: 0, z: 4.75, w: 22, d: 14.5, thick: 1.2 }, ...Array.from({ length: 20 }, (_, k) => { const [x, z] = tileAt(k); return { k: 'deck', id: 'st' + k, x, y: 0, z, w: 4.4, d: 3.625, hide: true, on: false }; })],
        start: [0, 0, 8], checkpoints: [[0, 0, 8]], marks: { start: [0, 0, 8], boss: [0, 0, -10] }, zones: [],
        art(a) {
          const R = seeded(63);
          // under and around both stages: a velvet-hung plinth far down in the dark
          a.box(0, -10.4, 4.75, 20.6, 4.4, 13.6, '#3a1426', 'cloth');
          for (const x of [-10.5, 10.5]) for (const z of [-2, 11.6]) a.box(x, -5, z, .7, 8, .7, '#2a1018', 'wood');
          for (let x = -10; x <= 10; x += 1.6) { a.box(x, -2.4, 12.05, 1.2, 2.4 + (Math.abs(x) % 3.2 > 1.5 ? .5 : 0), .4, VELVET, 'cloth'); a.box(x, -1.15, 12.1, 1.4, .3, .5, GOLD_D, 'metal'); }
          // footlights in the trough before the glass
          a.box(0, -.7, MZ + .1, 21.4, .8, 1, '#2a1018', 'wood');
          for (let x = -9.6; x <= 9.6; x += 1.6) { a.box(x, -.2, MZ + .1, .6, .24, .5, GOLD_D, 'metal'); a.glow(x, -.02, MZ + .05, .34, .14, .3, '#ffe0a0'); }
          a.box(0, -.12, MZ - .55, 21.6, .26, .3, GOLD, 'metal');
          // the great gilded frame
          for (const s of [-1, 1]) {
            const x = s * 11.6;
            a.box(x, -4, MZ, 1.5, 9, 1.5, '#3a1426', 'stone'); a.box(x, .5, MZ, 2, .6, 2, GOLD_D, 'metal');
            a.box(x, 5.4, MZ, 1.05, 9.6, 1, GOLD, 'metal');
            for (let y = 1.4; y < 10; y += 1.1) { a.box(x, y, MZ + .56, .55, .55, .2, y % 2.2 > 1 ? '#ffe08a' : GOLD_D, 'metal', 0, 0, .785); a.box(x - s * .62, y + .55, MZ, .28, .8, .7, GOLD_D, 'metal', 0, 0, s * .3); }
            a.box(x, 10.4, MZ, 1.8, .5, 1.8, GOLD_D, 'metal'); a.box(x, 11.1, MZ, 1, 1, 1, GOLD, 'metal', 0, .785, 0); a.glow(x, 12, MZ, .5, .7, .5, '#ffe0a0', 0, .785, 0);
          }
          for (let i = -12; i <= 12; i++) { const u = i / 12, x = u * 11.2, y = 10.4 + Math.cos(u * HALF) * 2.4; a.box(x, y, MZ, 1.06, .72, .8, i % 2 ? GOLD : '#e8ac34', 'metal', 0, 0, -u * .34); if (i % 3 === 0) a.box(x, y + .6, MZ, .5, .5, .5, GOLD_D, 'metal', 0, 0, .785); }
          a.box(0, 13.9, MZ, 3, 2, .6, GOLD, 'metal'); a.box(0, 13.9, MZ + .34, 1.9, 1.3, .2, VELVET, 'cloth'); a.glow(0, 13.9, MZ + .5, .7, .7, .06, '#ffd0e0', 0, 0, .785);
          for (const s of [-1, 1]) for (let k = 0; k < 4; k++) a.box(s * (2 + k * .65), 13.5 - k * .22, MZ, .7, .9 - k * .14, .4, GOLD_D, 'metal', 0, 0, -s * .3);
          // her side: red drapes, a painted moon and columns of reversed blue
          for (let i = -12; i <= 12; i++) { const h = 17 - Math.abs(i % 2) * .8; a.box(i * 1.05, h / 2 - 7, -19.6 - Math.abs(i % 2) * .5, 1.1, h, .8, i % 2 ? VELVET : '#7a1232', 'cloth'); }
          for (let i = -6; i <= 6; i++) a.box(i * 2.1, 10.2 - Math.abs(i % 2) * .4, -18.9, 2.15, 1.6 - Math.abs(i % 2) * .5, .4, '#b02a50', 'cloth');
          a.box(0, 10.9, -18.8, 26.6, .34, .4, GOLD, 'metal');
          for (const s of [-1, 1]) {
            a.box(s * 12, -1, -18, 1.6, 14, 1.6, BLUE_B, 'stone'); a.box(s * 12, 6.2, -18, 2.3, .5, 2.3, GOLD_D, 'metal'); a.glow(s * 12, 6.9, -18, .8, .8, .8, '#ffd0a0', .785, .785);
            for (const z of [-6.5, -11.5, -16]) { a.box(s * 11.3, -.6, z, .7, 2.6, .7, BLUE_B, 'stone'); a.box(s * 11.3, .85, z, 1, .3, 1, GOLD_D, 'metal'); a.glow(s * 11.3, 1.4, z, .5, .7, .5, '#c8d8ff'); }
          }
          // a theatre of empty boxes and lamps either side
          for (const s of [-1, 1]) for (let tier = 0; tier < 3; tier++) for (let z = -16; z <= 10; z += 6.5) {
            const x = s * (20 + tier * 1.4), y = -6 + tier * 4.6;
            a.box(x, y, z, 2.4, .9, 5.4, '#5a1c34', 'cloth'); a.box(x - s * 1.15, y + .55, z, .3, .24, 5.6, GOLD_D, 'metal'); a.box(x + s * 1, y + 2, z - 2.7, .5, 3.6, .5, GOLD_D, 'metal');
            a.box(x + s * 1.1, y + 2.1, z, .5, 3.4, 5.2, '#2a0e1c', 'cloth'); if (R() < .6) a.glow(x - s * 1.2, y + .9, z + (R() - .5) * 3, .3, .4, .3, '#ffd890');
          }
          a.sparkle(0, 6, 3, 10, ['#ffe0a0', '#ffc0d8'], 2.4, -.3); a.sparkle(0, 6, MZ, 10, ['#ffffff', '#c8d8ff'], 3, .1);
        }
      };
    }

    function build(F) {
      const P = F.P = {};
      // her side of the stage, tiled round the five trapdoors
      const holed = (x, z) => TRAPS.some(([tx, tz]) => Math.abs(x - tx) < 1.4 && Math.abs(z - tz) < 1.4);
      model(F.root, (b, l) => {
        for (let x = -10; x <= 10; x++) for (let z = -17; z <= -5; z++) {
          if (holed(x, z)) continue;
          b.box(x, -.35, z, 1.01, .7, 1.01, (x + z) & 1 ? BLUE_A : BLUE_B, 'wood');
        }
        for (const x of [-10.6, 10.6]) { b.box(x, -.3, -11, .3, .6, 13.2, GOLD_D, 'metal'); }
        b.box(0, -.3, -17.6, 21.5, .6, .3, GOLD_D, 'metal');
        for (const x of [-10.45, 10.45]) b.box(x, -3.4, -11, .5, 5.6, 13, '#2a1a3a', 'cloth');
        for (let x = -10; x <= 10; x += 1.6) b.box(x, -2.4, -17.3, 1.3, 3.6, .5, '#4a3a7a', 'cloth');
        // the dark inside every trap
        for (const [x, z] of TRAPS) {
          for (const s of [-1, 1]) { b.box(x + s * 1.56, -3.1, z, .14, 5, 3.2, '#140a1c'); b.box(x, -3.1, z + s * 1.56, 3.2, 5, .14, '#1c1028'); }
          b.box(x, -5.55, z, 3.2, .1, 3.2, '#050208');
          for (const s of [-1, 1]) { b.box(x + s * 1.56, .02, z, .14, .08, 3.26, GOLD, 'metal'); b.box(x, .02, z + s * 1.56, 3.26, .08, .14, GOLD, 'metal'); }
          l.box(x - .5, -4.6, z - .3, .1, .1, .06, '#ffd84a'); l.box(x - .2, -4.6, z - .3, .1, .1, .06, '#ffd84a');
        }
      }, { dense: .9 });
      // the goblins' boards in act one (they go when the stage gives way)
      P.boards = model(F.root, b => {
        for (let x = -10; x <= 10; x += 2) b.box(x, .006, 4.75, .07, .012, 14.2, '#6a3c2a', 'wood');
        for (const x of [-10.7, 10.7]) b.box(x, .012, 4.75, .3, .012, 14.3, '#e8b45a', 'metal');
        b.box(0, .014, -2.2, 21.7, .012, .3, '#e8b45a', 'metal'); b.box(0, .012, 11.75, 21.7, .012, .3, '#e8b45a', 'metal');
      }, { shadow: false });
      // act two's trapdoors
      P.tiles = ['#9a6446', '#80503a'].map(shade => {
        const tmp = new THREE.Group(), b = kit.builder(1);
        b.box(0, -.2, 0, 4.36, .4, 3.58, shade, 'wood'); b.box(0, -.5, 0, 4, .22, 3.2, '#341c1c', 'wood');
        for (const e of [-1, 1]) { b.box(e * 2.08, .004, 0, .12, .012, 3.5, '#e8b45a', 'metal'); b.box(0, .004, e * 1.69, 4.28, .012, .12, '#e8b45a', 'metal'); }
        for (const x of [-1.1, 0, 1.1]) b.box(x, .003, 0, .06, .008, 3.3, '#4a2a20', 'wood');
        b.box(0, .02, 1.3, .7, .03, .16, '#3a3a5a', 'metal');
        const geo = b.mesh(tmp, M.world).geometry, im = new THREE.InstancedMesh(geo, M.world, 10);
        im.receiveShadow = true; im.frustumCulled = false; im.visible = false; F.root.add(im); return im;
      });
      P.redMat = F.soft('#ff2a4a', .5, false);
      P.tileRed = Array.from({ length: 20 }, () => { const m = F.mesh(F.root, F.geo.box, P.redMat); m.scale.set(4.1, .06, 3.35); m.visible = false; return m; });
      // the teacups she bowls across the boards
      P.cups = [0, 1, 2].map(() => { const g = model(F.root, (b, l) => { for (const [y, r] of [[.35, .55], [.75, .75], [1.15, .9]]) { b.box(0, y, 0, r * 2, .42, r * 1.4, CHINA, 'bone'); b.box(0, y, 0, r * 1.4, .42, r * 2, CHINA, 'bone'); } l.box(0, 1.4, 0, 1.5, .06, 1.5, '#8a4a2a'); b.box(1.15, .8, 0, .5, .16, .16, CHINA_D, 'bone'); l.box(0, .8, 1.02, .4, .4, .04, RED, 'plain', 0, 0, .785); }); g.visible = false; return g; });
      P.traps = TRAPS.map(([x, z]) => {
        const g = group(F.root, x, 0, z);
        const lids = [-1, 1].map(s => {
          const hinge = group(g, s * 1.5, -.02, 0);
          model(hinge, b => { b.box(-s * .75, -.1, 0, 1.49, .2, 2.98, (x + z) & 1 ? '#8a98c8' : '#6c7aae', 'wood'); b.box(-s * .2, .01, 1.1, .3, .04, .16, '#3a3a5a', 'metal'); b.box(-s * .2, .01, -1.1, .3, .04, .16, '#3a3a5a', 'metal'); });
          return { hinge, s };
        });
        const star = model(g, (b, l) => { for (let k = 0; k < 8; k++) l.box(0, .04, 0, .22, .02, k % 2 ? 1.5 : 2.5, GOLD, 'plain', 0, k / 8 * Math.PI, 0); l.box(0, .06, 0, .6, .02, .6, '#fff4c0', 'plain', 0, .785, 0); }, { shadow: false });
        const ring = F.cue(GOLD, 1.75, g); ring.position.y = .1;
        return { g, lids, star, ring, open: 0 };
      });
      // where to stand (first act only): a ghost star on the goblins' side
      P.marks = [0, 1].map(() => { const c = F.cue('#ffd86a', 1.2); const s = model(c, (b, l) => { for (let k = 0; k < 4; k++) l.box(0, .02, 0, .14, .01, k % 2 ? 1 : 1.5, '#ffd86a', 'plain', 0, k / 4 * Math.PI, 0); }, { shadow: false }); s.scale.setScalar(.8); return c; });
      // the mime herself
      const her = P.her = group(F.root);
      const body = P.body = group(her, 0, 3.7, 0);
      model(body, (b, l) => {
        b.box(0, .25, 0, 1.7, .8, 1.1, INK, 'cloth'); b.box(0, .7, 0, 1.9, .26, 1.24, RED, 'cloth'); b.box(0, .7, .66, .5, .5, .14, GOLD, 'metal');
      }, { see: true });
      const chest = P.chest = group(body, 0, .8, 0);
      model(chest, (b, l) => {
        for (let k = 0; k < 7; k++) { const w = 1.5 + Math.sin(k / 6 * Math.PI * .7) * .7; b.box(0, .18 + k * .34, 0, w, .345, w * .66, k % 2 ? STRIPE : NAVY, 'cloth'); }
        for (const s of [-1, 1]) { b.box(s * .55, 1.2, .62, .2, 2.4, .12, RED, 'cloth', 0, 0, s * .06); b.box(s * .55, .25, .7, .26, .26, .1, GOLD, 'metal'); blob(b, s * 1.22, 2.2, 0, .5, .44, .5, CHINA, 'bone', 3); }
        for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; b.box(Math.sin(a) * .78, 2.55 + (k % 2) * .08, Math.cos(a) * .62, .4, .2, .3, k % 2 ? CHINA : CHINA_D, 'cloth', 0, a, 0); }
        b.box(0, 2.75, 0, .5, .44, .5, CHINA_D, 'bone');
        b.box(.55, 1.95, .72, .42, .42, .16, ROSE, 'leaf', 0, 0, .785); l.box(.55, 1.95, .82, .14, .14, .04, '#ffd0d8');
      }, { see: true });
      const head = P.head = group(chest, 0, 2.9, 0);
      // a porcelain face, used on her and again for the fallen mask
      const face = (b, l, s = 1) => {
        const B = (x, y, z, w, h, d, c, k, rx, ry, rz) => b.box(x * s, y * s, z * s, w * s, h * s, d * s, c, k, rx, ry, rz), L = (x, y, z, w, h, d, c, rx, ry, rz) => l.box(x * s, y * s, z * s, w * s, h * s, d * s, c, 'plain', rx, ry, rz);
        B(0, 1, .86, 1.7, 1.5, .34, CHINA, 'bone'); B(0, 1.86, .8, 1.44, .3, .34, CHINA, 'bone'); B(0, .16, .82, 1.2, .3, .34, CHINA, 'bone');
        for (const x of [-1, 1]) { B(x * .42, 1.2, 1.05, .46, .2, .08, INK); L(x * .42, 1.2, 1.1, .14, .14, .03, '#bfe8ff'); B(x * .42, 1.2, 1.04, .26, .62, .05, INK, 'plain', 0, 0, .785); B(x * .46, 1.52, 1.05, .46, .07, .05, INK, 'plain', 0, 0, x * .34); B(x * .62, .76, 1.05, .28, .18, .04, '#ffa8c0'); }
        B(0, .94, 1.1, .16, .34, .14, CHINA_D, 'bone'); B(-.13, .5, 1.06, .26, .16, .08, RED); B(.13, .5, 1.06, .26, .16, .08, RED); B(0, .38, 1.06, .24, .14, .08, RED); B(.44, .84, 1.06, .1, .26, .04, INK); B(.44, .66, 1.06, .16, .14, .04, INK);
        B(.7, 1.62, 1.04, .05, .7, .03, '#8a7a9a', 'plain', 0, 0, .5); B(.56, 1.34, 1.04, .05, .34, .03, '#8a7a9a', 'plain', 0, 0, -.7);
      };
      model(head, (b, l) => {
        blob(b, 0, 1.05, -.1, 1, 1.05, .9, CHINA_D, 'bone', 6);
        for (const s of [-1, 1]) { b.box(s * 1.02, 1, 0, .26, .46, .4, CHINA_D, 'bone'); b.box(s * 1.08, .6, 0, .16, .3, .16, GOLD, 'metal'); l.box(s * 1.08, .42, 0, .2, .2, .2, RED, 'plain', 0, .785, .785); }
        b.box(0, 1.9, -.3, 2, .5, 1.6, INK, 'fur'); for (const s of [-1, 1]) { b.box(s * .98, 1.35, -.3, .3, 1.2, 1.2, INK, 'fur'); b.box(s * .9, .62, .1, .22, .5, .4, INK, 'fur', 0, 0, -s * .4); }
      }, { see: true });
      P.face = model(head, (b, l) => face(b, l), { see: true });
      P.blank = model(head, (b, l) => { b.box(0, 1, .7, 1.5, 1.5, .2, '#2a1a34'); for (const s of [-1, 1]) l.box(s * .4, 1.15, .82, .22, .22, .04, '#ff5a8a'); }, { see: true });
      P.beret = group(head, .2, 2.15, -.05);
      model(P.beret, (b, l) => { b.box(0, .06, 0, 2.2, .22, 2, RED, 'cloth'); b.box(.1, .3, 0, 1.8, .34, 1.66, RED, 'cloth'); b.box(.15, .52, 0, 1.1, .2, 1, VELVET, 'cloth'); b.box(.2, .74, 0, .16, .3, .16, INK); b.box(-.8, .44, .7, .14, 1.1, .1, GOLD, 'metal', 0, 0, .7); l.box(-1.24, .88, .7, .34, .34, .1, '#ffe08a', 'plain', 0, 0, .785); }, { see: true });
      P.ribbon = [0, 1, 2, 3].map(i => { const g = model(F.root, b => { b.box(0, 0, .5, .34, .08, 1.02, i % 2 ? RED : ROSE, 'cloth'); }, { see: true }); return g; });
      const arm = (s, y) => {
        const sh = group(chest, s * 1.35, y, 0);
        model(sh, b => { for (let k = 0; k < 4; k++) b.box(0, -.22 - k * .36, 0, .5 - k * .02, .37, .5 - k * .02, k % 2 ? STRIPE : NAVY, 'cloth'); }, { see: true });
        const el = group(sh, 0, -1.55, 0);
        model(el, b => { blob(b, 0, 0, 0, .24, .24, .24, CHINA, 'bone', 3); for (let k = 0; k < 4; k++) b.box(0, -.3 - k * .3, 0, .34, .31, .34, k % 2 ? CHINA : CHINA_D, 'bone'); }, { see: true });
        const hand = group(el, 0, -1.55, 0);
        model(hand, b => { b.box(0, -.1, 0, .72, .26, .56, GOLD_D, 'metal'); b.box(0, -.5, 0, .9, .7, .42, '#ffffff', 'cloth'); for (let k = 0; k < 4; k++) b.box((k - 1.5) * .23, -1.06, 0, .19, .5, .3, '#ffffff', 'cloth'); b.box(-s * .55, -.55, .05, .2, .5, .3, '#ffffff', 'cloth', 0, 0, -s * .5); for (let k = -1; k <= 1; k++) b.box(k * .2, -.45, .23, .05, .46, .04, INK); }, { see: true });
        return { s, sh, el, hand };
      };
      P.arms = [-1, 1].map(s => arm(s, 2.15));
      P.extra = [[-1, 1.25], [1, 1.25], [-1, .35], [1, .35]].map(([s, y]) => { const a = arm(s, y); a.sh.visible = false; return a; });
      // your own reflection, two beats behind you
      P.twin = group(F.root); P.twin.visible = false;
      model(P.twin, (b, l) => { b.box(0, .55, 0, .7, .6, .46, '#241636'); b.box(0, 1.2, 0, .84, .7, .66, '#32204a'); for (const s of [-1, 1]) { b.box(s * .2, .14, 0, .22, .32, .3, '#140c22'); b.box(s * .62, 1.3, 0, .4, .2, .1, '#32204a', 'plain', 0, 0, s * .4); l.box(s * .18, 1.26, .34, .16, .16, .03, '#ff3a6a'); b.box(s * .46, .62, 0, .16, .5, .2, '#241636'); } b.box(.5, .7, .5, .14, .14, .8, '#4a3a6a'); b.box(.5, .7, 1.0, .42, .14, .42, '#4a3a6a'); l.box(0, 1.66, 0, .6, .06, .6, '#c890ff'); });
      P.twinRing = F.cue('#c04aff', .95);
      // three little mimes, one for each way of getting it wrong
      P.minis = MINI.map((c, i) => {
        const g = group(F.root); g.visible = false;
        const bob = group(g);
        model(bob, (b, l) => {
          for (let k = 0; k < 3; k++) { const r = .78 - k * .16; b.box(0, .75 + k * .26, 0, r * 2, .28, r * 1.5, k % 2 ? STRIPE : c, 'cloth'); b.box(0, .75 + k * .26, 0, r * 1.5, .27, r * 2, k % 2 ? STRIPE : c, 'cloth'); }
          for (let k = 0; k < 4; k++) b.box(0, 1.5 + k * .2, 0, .66, .21, .5, k % 2 ? STRIPE : NAVY, 'cloth');
        });
        const head = group(bob, 0, 2.3, 0);
        const mask = model(head, (b, l) => { face(b, l, .8); }, { y: -.55, z: -.55 });
        model(head, (b, l) => { blob(b, 0, .25, -.12, .72, .72, .66, CHINA_D, 'bone', 5); b.box(.1, .95, -.1, 1.3, .2, 1.2, c, 'cloth'); b.box(.15, 1.14, -.1, .8, .22, .75, c, 'cloth'); l.box(.2, 1.4, -.1, .2, .2, .2, '#ffffff', 'plain', .785, .785); });
        const limbs = [-1, 1].map(s => { const sh = group(bob, s * .55, 2, 0); model(sh, b => { b.box(0, -.4, 0, .2, .8, .2, STRIPE, 'cloth'); b.box(0, -.92, 0, .36, .34, .24, '#ffffff', 'cloth'); }); return { s, sh }; });
        const feet = [-1, 1].map(s => { const hip = group(g, s * .28, .72, 0); model(hip, b => { b.box(0, -.34, 0, .22, .7, .22, INK, 'cloth'); b.box(0, -.64, .16, .34, .2, .62, c, 'cloth'); }); return { s, hip }; });
        const ring = F.cue(c, 1);
        return { g, bob, head, limbs, feet, ring, mask, x: undefined, z: 0 };
      });
      P.legs = [-1, 1].map(s => {
        const hip = group(body, s * .5, 0, 0);
        model(hip, b => { b.box(0, -.85, 0, .62, 1.75, .62, INK, 'cloth'); b.box(0, -.2, 0, .78, .5, .78, INK, 'cloth'); }, { see: true });
        const knee = group(hip, 0, -1.75, 0);
        model(knee, b => { blob(b, 0, 0, 0, .26, .26, .26, CHINA, 'bone', 3); for (let k = 0; k < 4; k++) b.box(0, -.3 - k * .38, 0, .42, .39, .42, k % 2 ? STRIPE : INK, 'cloth'); }, { see: true });
        const foot = group(knee, 0, -1.72, 0);
        model(foot, (b, l) => { b.box(0, -.06, .3, .66, .42, 1.2, RED, 'cloth'); b.box(0, .04, 1, .34, .3, .34, RED, 'cloth', .6); l.box(0, .3, 1.14, .3, .3, .3, GOLD, 'plain', .785, .785); b.box(0, .2, 0, .72, .16, .5, GOLD_D, 'metal'); }, { see: true });
        return { s, hip, knee, foot };
      });
      // the spotlight: who she is copying
      P.spot = F.cue('#ff5a8a', 1.1); P.spotHer = F.cue('#ff5a8a', 1.7);
      P.spotGem = model(F.root, (b, l) => { l.box(0, 0, 0, .34, .34, .34, '#ff5a8a', 'plain', .785, 0, .785); l.box(0, -.34, 0, .12, .26, .12, '#ffd0dc'); }, { shadow: false });
      // the flip sign on the frame for the second act
      P.flip = group(F.root, -8.4, 6.6, MZ + .8);
      model(P.flip, (b, l) => { b.box(0, 0, -.14, 4.6, 1.7, .2, '#2a0e1c', 'wood'); for (const s of [-1, 1]) { l.box(s * .7, s * .34, 0, 1.6, .26, .1, '#ffd86a'); for (const d of [-1, 1]) l.box(s * 1.45, s * .34 + d * .24, 0, .7, .24, .1, '#ffd86a', 'plain', 0, 0, -d * s * .7); } });
      // the mask that falls off on your side
      P.mask = group(F.root); const mm = group(P.mask, 0, 0, 0);
      model(mm, (b, l) => { face(b, l, 1.25); });
      P.mask.userData.inner = mm; mm.position.set(0, -1.2, -1);
      P.cracks = Array.from({ length: 6 }, (_, i) => model(mm, (b, l) => { const x = [-.5, .55, .1, -.8, .75, -.1][i], y = [1.9, 1.7, .5, .9, .7, 1.7][i]; for (let k = 0; k < 4; k++) l.box((x + (k % 2 ? .12 : -.06)) * 1.25, (y - k * .24) * 1.25, 1.45, .07, .4, .04, INK, 'plain', 0, 0, k % 2 ? .6 : -.45); }, { shadow: false }));
      // porcelain shards for the end
      const n = 150, mat = new THREE.MeshLambertMaterial({ color: '#ffffff' }); F.own.push(mat);
      const im = P.shards = new THREE.InstancedMesh(F.geo.box, mat, n); im.frustumCulled = false; im.visible = false; F.root.add(im);
      const R = seeded(9), c = new THREE.Color();
      P.bits = Array.from({ length: n }, (_, i) => { im.setColorAt(i, c.set([CHINA, CHINA, CHINA_D, NAVY, STRIPE, RED, INK][i % 7])); return { x: (R() - .5) * 2.4, y: 1 + R() * 7.5, z: (R() - .5) * 1.4, vx: (R() - .5) * 9, vy: 2 + R() * 9, vz: (R() - .2) * 8, s: .18 + R() * .42, a: R() * 6 }; });
    }

    function pick(F, away) {
      const free = TRAPS.map((_, i) => i).filter(i => i !== away && hyp(TRAPS[i][0] - F.S.hx, TRAPS[i][1] - F.S.hz) > 3.5);
      return free[Math.floor(Math.random() * free.length)] ?? 0;
    }
    // where her three little selves want to be, from where you are and were
    const wants = (F, q, back) => [[q.x, 2 * MZ - q.z], [-q.x, 2 * MZ - q.z], [back[1], 2 * MZ - back[2]]].map(([x, z]) => [clamp(x, -8.6, 8.6), clamp(z, -15.6, -5)]);
    function host(F, dt) {
      const S = F.S, ph = phase(F), list = F.sorted();
      if (!list.length) return;
      let who = Math.round(S.who) % list.length;
      F.turn = (F.turn ?? 0) + dt;
      if (!list[who]?.alive || F.turn > 14 && list.length > 1 && S.st === 0) { who = (who + 1) % list.length; F.turn = 0; F.hist = []; F.swung = undefined; }
      if (!list[who].alive) who = Math.max(0, list.findIndex(q => q.alive));
      S.who = who;
      const q = list[who];
      (F.hist ??= []).push([S.t, q.x, q.z, q.face ?? 0]);
      while (F.hist.length > 2 && F.hist[0][0] < S.t - 2.2) F.hist.shift();
      const ago = d => F.hist.find(h => h[0] >= S.t - d) ?? F.hist[F.hist.length - 1];
      // whatever you throw at thin air, she throws back through the glass
      if (F.swung !== undefined && q.swing !== F.swung && S.st === 0 && S.t - (F.shot ?? -9) > .7) { F.shot = S.t; F.throwAt = S.t + .45; }
      F.swung = q.swing ?? 0;
      if (F.throwAt && S.t >= F.throwAt) {
        F.throwAt = 0;
        if (S.st === 0) {
          const from = ph === 3 ? miniKeys.filter((k, i) => !out(F, i)).map(([x, z]) => [S[x], S[z]]) : [[S.hx, S.hz]];
          for (const [x, z] of from) F.bolt(x, .9, z, angle(q.x - x, q.z - z), 10, '#ff6a9a', 9, .3, 2.6);
        }
      }
      // two beats behind you walks your reflection: never stop, never double back
      F.quiet = Math.max(0, (F.quiet ?? 0) - dt);
      const twin = ph === 2 && S.st === 0 && S.stt > 2 && !F.quiet && F.hist.length > 2 && F.hist[0][0] < S.t - 1.8;
      if (twin) {
        const h = ago(1.7); S.tx = r2(h[1]); S.tz = r2(h[2]); S.tw = 1;
        if (F.struck(S.tx, S.tz, .6, 1.6).length) { F.quiet = 3.5; S.tw = 0; }
      } else S.tw = 0;
      const deckFor = () => [['teacups', 'clap', 'ribbons'], ['ribbons', 'teacups', 'clap'], ['teacups', 'ribbons', 'clap', 'ribbons']][ph - 1];
      const attack = () => {
        if (!S.mv && S.stt > (F.nextMove ?? .9)) { const deck = deckFor(); F.start(deck[S.seq % deck.length]); F.nextMove = S.stt + [3, 3.2, 2.8][ph - 1]; }
      };
      const lamps = () => {
        if (S.lit < 0 || (F.lamp = (F.lamp ?? 0) + dt) > (ph === 3 ? 11 : 8.5)) { S.lit = pick(F, S.lit); S.lit2 = ph === 3 || S.miss >= 4 ? pick(F, S.lit) : -1; F.lamp = 0; S.on = 0; }
      };
      const fall = (trap, x, z) => {
        const [mx, mz] = twin_(F, trap);
        S.lit = trap; S.lit2 = -1; S.mx = mx; S.mz = clamp(mz, -.6, 9); S.mv = 0; S.tw = 0; F.go(1);
      };
      const trapAt = (x, z) => [S.lit, S.lit2].find(i => i >= 0 && hyp(x - TRAPS[i][0], z - TRAPS[i][1]) < (S.miss >= 4 ? 1.9 : 1.35));
      const dancing = q.emote === 1;
      if (S.st === 0) {
        lamps();
        S.dance = dancing ? Math.min(1, S.dance + dt * 3) : Math.max(0, S.dance - dt * 3);
        if (ph < 3) {
          // she copies: straight, then left for right
          const [, qx, qz, qf] = F.hist[F.hist.length - 1];
          const tx = clamp(ph === 2 ? -qx : qx, -8.6, 8.6), tz = clamp(2 * MZ - qz, -15.6, -5);
          if (S.dance < .5) {
            const dx = tx - S.hx, dz = tz - S.hz, d = hyp(dx, dz), step = Math.min(d, 6.6 * dt);
            if (d > .01) { S.hx += dx / d * step; S.hz += dz / d * step; }
            S.face = ph === 2 ? wrap(qf + Math.PI) : wrap(Math.PI - qf);
          }
          const trap = trapAt(S.hx, S.hz);
          S.on = trap !== undefined ? S.on + dt : Math.max(0, S.on - dt * 2);
          if (trap !== undefined && S.on > .6 && S.stt > 1.4) { S.hx = TRAPS[trap][0]; S.hz = TRAPS[trap][1]; fall(trap); }
        } else {
          // three of them: straight, swapped, and late. Any one onto a gold trapdoor will do
          S.hx = 0; S.hz = -10; S.face = 0;
          const to = wants(F, q, ago(1.1));
          let hit = null;
          miniKeys.forEach(([kx, kz], i) => {
            if (out(F, i)) return;
            if (S.dance < .5) { const dx = to[i][0] - S[kx], dz = to[i][1] - S[kz], d = hyp(dx, dz), step = Math.min(d, 6 * dt); if (d > .01) { S[kx] += dx / d * step; S[kz] += dz / d * step; } }
            const trap = trapAt(S[kx], S[kz]);
            if (trap !== undefined) hit ??= [i, trap];
          });
          S.on = hit ? S.on + dt : Math.max(0, S.on - dt * 2);
          if (hit && S.on > .4 && S.stt > 1.4) { const [i, trap] = hit; S.down = i; S[miniKeys[i][0]] = TRAPS[trap][0]; S[miniKeys[i][1]] = TRAPS[trap][1]; fall(trap); }
        }
        if (S.st === 0) attack();
      } else if (S.st === 1) {
        if (S.stt > 1) F.open(2);
      } else if (S.st === 2) {
        const done = F.combo(3), late = S.stt > (S.miss >= 4 ? 7 : 3.6);
        if (done || late) {
          if (late && !S.hits) S.miss = Math.min(9, S.miss + 1);
          if (ph === 3 && S.hits) { const k = Math.round(S.down); if (!out(F, k)) S.gone += 1 << k; }
          S.who = (who + 1) % list.length; F.turn = 0; F.swung = undefined; F.go(3);
        }
      } else if (S.stt > 1.3) {
        if (ph === 3 && Math.round(S.gone) === 7) S.gone = 0;          // all three fell: up they get again
        S.lit = -1; S.on = 0; F.hist = []; F.nextMove = .5; F.go(0);
      }
    }
    function morph(F) {
      const S = F.S;
      F.go(3); S.lit = S.lit2 = -1; S.on = 0; S.tw = 0; S.dance = 0; S.gone = 0; F.hist = []; F.throwAt = 0;
      S.hx = 0; S.hz = -10; S.face = 0;
      miniKeys.forEach(([x, z], i) => { S[x] = (i - 1) * 4; S[z] = -10; });
    }

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, b = F.b, st = S.st, stt = S.stt, dead = F.dead, intro = b.intro > 0 ? b.intro : 0, list = F.sorted(), ph = phase(F), V = F.V;
      if (V.x === undefined || intro) { V.x = S.hx; V.z = S.hz; V.f = S.face; }
      const q = dt ? 1 - Math.exp(-20 * dt) : 1, px = V.x, pz = V.z;
      V.x += (S.hx - V.x) * q; V.z += (S.hz - V.z) * q; V.f += wrap(S.face - V.f) * Math.min(1, q * .8);
      const speed = dt ? hyp(V.x - px, V.z - pz) / dt : 0, move = clamp(speed / 3, 0, 1);
      V.gait = (V.gait ?? 0) + (dt ?? 0) * (3 + speed * 1.3);
      const who = list[Math.round(S.who) % Math.max(1, list.length)], mv = F.move(), mt = S.mt;
      // fallen, climbing or standing
      const sink = st === 1 ? ramp(stt, .15, .65) : st === 2 ? 1 : st === 3 ? 1 - ramp(stt, .1, 1) : 0;
      const enter = intro ? 1 - ramp(intro, .5, 2.6) : 1;
      const sz = sizeOf(F), g2 = F.grow(2), g3 = F.grow(3), changing = S.mo > 0 && !dead, turn = changing ? 1 - S.mo / 2.8 : 0;
      const small = ph === 3 && !dead;                        // she has come apart into three
      P.her.position.set(V.x, -(small ? 0 : sink) * 4.9 * sz + (1 - enter) * 12 + (!small && st === 3 ? Math.sin(ramp(stt, .1, 1) * Math.PI) * 2.4 : 0) + (changing ? Math.sin(turn * Math.PI) * 3 : 0), V.z);
      P.her.rotation.y = V.f * (intro ? enter : 1) + (changing ? ease(turn) * TAU * 3 : 0);
      P.her.scale.setScalar(sz * (changing ? 1 + Math.sin(t * 22) * .07 : 1));
      const dance = S.dance > .5 && st === 0, idle = Math.sin(t * 2);
      P.body.position.y = 3.7 + Math.abs(Math.sin(V.gait)) * .2 * move + idle * .05 + (dance ? Math.abs(Math.sin(t * 8)) * .5 : 0);
      P.body.rotation.set(.07 * move, dance ? Math.sin(t * 4) * .7 : 0, Math.sin(V.gait) * .05 * move);
      P.chest.rotation.set(Math.sin(t * 1.3) * .03, Math.sin(V.gait) * .12 * move + (dance ? Math.sin(t * 8) * .2 : 0), 0);
      // she waves, mimes your swings, and flails when she falls
      const swingNow = who && F.changed('swing', who.swing ?? 0); if (swingNow) V.swing = .35;
      V.swing = Math.max(0, (V.swing ?? 0) - (dt ?? 0));
      P.head.rotation.set(st === 2 ? .12 : Math.sin(t * 1.1) * .05, st === 2 ? Math.sin(t * 6) * .4 : Math.sin(t * .7) * .1, dance ? Math.sin(t * 8) * .25 : Math.sin(t * .9) * .07 + (st === 0 && S.on > .05 ? -.25 : 0));
      for (const a of P.arms) {
        const s = a.s;
        let ax = Math.sin(V.gait + (s > 0 ? Math.PI : 0)) * .7 * move, az = s * (.32 + idle * .05), bend = -.5 - idle * .08, hand = 0;
        if (move < .2) { if (s < 0) { az = -1.5 - Math.sin(t * 1.4) * .12; bend = -1.2; hand = -1.4; } else { az = .55; bend = -.9; } }
        if (dance) { az = s * (2 + Math.sin(t * 8 + s) * .6); bend = -.8; }
        if (V.swing > 0 && s > 0) { ax = -2.4 + (1 - V.swing / .35) * 2.8; bend = -.3; az = .2; }
        if (mv === 'teacups') { const k = bump(mt, .1, 2.2); ax = lerp(ax, -2.7 + Math.sin(mt * 9 + s) * .3, k); az = lerp(az, s * .5, k); }
        if (mv === 'clap') { const up = bump(mt, .1, 1.7), snap = ramp(mt, 1.05, 1.2); ax = lerp(ax, -1.5, up); az = lerp(az, s * (1.5 - snap * 1.65), up); bend = lerp(bend, -.1, up); }
        if (mv === 'ribbons') { const k = bump(mt, .1, 2.6); az = lerp(az, s * 1.6, k); ax = lerp(ax, -.8 + Math.sin(mt * 12) * .5, k); }
        if (st === 1 || st === 3) { az = s * (2.6 + Math.sin(t * 22 + s) * .3); ax = -.3; bend = -.4; }
        if (st === 2) { ax = -1.1 + Math.sin(t * 9 + s * 2) * .5; az = s * 1.3; bend = -1.1; }
        a.sh.rotation.set(ax, 0, az); a.el.rotation.set(bend, 0, 0); a.hand.rotation.set(0, 0, hand * s);
      }
      for (const l of P.legs) {
        const a = V.gait + (l.s > 0 ? Math.PI : 0);
        l.hip.rotation.set(Math.sin(a) * .65 * move + (dance ? Math.sin(t * 8 + l.s) * .4 : 0) + (st === 2 ? Math.sin(t * 7 + l.s) * .4 : 0), 0, l.s * .02);
        l.knee.rotation.x = Math.max(0, Math.cos(a)) * .9 * move + (dance ? Math.max(0, Math.sin(t * 8 + l.s)) * .6 : 0);
        l.foot.rotation.x = -l.knee.rotation.x * .5;
      }
      P.face.visible = !(!small && (st === 2 || st === 1 && stt > .6) || dead > 1.3); P.blank.visible = !P.face.visible;
      P.extra.forEach((a, i) => {
        a.sh.visible = g2 > .02;
        if (!a.sh.visible) return;
        a.sh.scale.setScalar(g2);
        const low = i > 1, w = Math.sin(t * 3.4 + i * 1.7), grab = mv === 'clap' ? bump(mt, .1, 2.2) : 0;
        a.sh.rotation.set(lerp(-.5 + w * .5, -1.6, grab), 0, a.s * lerp((low ? .9 : 1.9) + w * .25, ramp(mt, 1.05, 1.2) > .5 ? -.1 : 1.7, grab));
        a.el.rotation.set(-.9 + Math.sin(t * 5 + i) * .4, 0, 0);
      });
      if (small && g3 >= 1) P.her.visible = false; else P.her.visible = true;
      // your reflection
      const tw = !!S.tw && !dead && !intro && st === 0;
      P.twin.visible = P.twinRing.visible = tw;
      if (tw) {
        V.tx ??= S.tx; V.tz ??= S.tz;
        const px = V.tx, pz = V.tz; V.tx += (S.tx - V.tx) * q; V.tz += (S.tz - V.tz) * q;
        P.twin.position.set(V.tx, Math.abs(Math.sin(t * 9)) * .12, V.tz); if (hyp(V.tx - px, V.tz - pz) > .01) P.twin.rotation.y = angle(V.tx - px, V.tz - pz);
        F.at(P.twinRing, V.tx, V.tz, .95 + Math.sin(t * 10) * .1, .07);
        const me = ctx.me; if (me && hyp(me.x - S.tx, me.z - S.tz) < .95) F.zap(13, S.tx, S.tz, 10);
        if (dt && Math.random() < dt * 12) F.emit(V.tx, 1, V.tz, ['#c04aff', '#32204a'], { n: 1, speed: .4, up: .8, g: -.5, life: .8, size: .2 });
        if (F.once('twin')) F.say('Nib', 'Your reflection follows you! Keep moving, never go back!', '#7dff8a');
      } else V.tx = V.tz = undefined;
      // the three little ones
      P.minis.forEach((m, i) => {
        const [kx, kz] = miniKeys[i], fallen = Math.round(S.down) === i && st > 0, gone = out(F, i) && !(fallen && st === 3 && stt < .1);
        const show = ph === 3 && !dead && !intro && g3 > .02 && !gone;
        m.g.visible = m.ring.visible = show;
        if (!show) { m.x = undefined; return; }
        if (m.x === undefined || changing) { m.x = S[kx]; m.z = S[kz]; }
        const px = m.x, pz = m.z; m.x += (S[kx] - m.x) * q; m.z += (S[kz] - m.z) * q;
        const sp = dt ? hyp(m.x - px, m.z - pz) / dt : 0, k = clamp(sp / 3, 0, 1);
        const down = fallen ? (st === 1 ? ramp(stt, .1, .6) : st === 2 ? 1 : 0) : 0;
        const gx = changing ? lerp(V.x, m.x, ease(turn)) : m.x, gz = changing ? lerp(V.z, m.z, ease(turn)) : m.z;
        m.g.position.set(gx, -down * 3.4 + (changing ? Math.sin(turn * Math.PI) * (3 + i) : 0), gz); m.g.scale.setScalar(Math.max(.05, g3) * 1.05);
        m.g.rotation.y = sp > .5 ? angle(m.x - px, m.z - pz) : S.dance > .5 ? t * 6 + i : Math.sin(t * .8 + i) * .4;
        m.bob.position.y = Math.abs(Math.sin(t * 8 + i)) * .2 * k + (S.dance > .5 ? Math.abs(Math.sin(t * 9)) * .5 : 0);
        m.head.rotation.z = Math.sin(t * 2 + i * 2) * .2;
        for (const l of m.limbs) l.sh.rotation.set(V.swing > 0 && l.s > 0 ? -2.4 : Math.sin(t * 8 + l.s) * .8 * k, 0, l.s * (st === 1 && fallen ? 2.7 : .4 + Math.sin(t * 2 + i) * .1));
        for (const f of m.feet) f.hip.rotation.x = Math.sin(t * 9 + (f.s > 0 ? Math.PI : 0)) * .7 * k;
        m.mask.visible = !(fallen && st === 2);
        F.at(m.ring, gx, gz, 1 + (st === 0 && S.on > 0 ? Math.sin(t * 12) * .15 : 0), .09);
      });
      // the ribbon streaming from her beret
      P.her.updateMatrixWorld(true);
      const rb = P.her.visible;
      const anchor = new THREE.Vector3(.9, .1, -.8).applyMatrix4(P.beret.matrixWorld);
      let prev = anchor;
      P.ribbon.forEach((r, i) => {
        const next = new THREE.Vector3(anchor.x + Math.sin(t * 3 - i) * .35 * (i + 1) * .5 + (i + 1) * .55, anchor.y - (i + 1) * .28 + Math.sin(t * 5 - i * 1.3) * .3, anchor.z - (i + 1) * .34);
        span(r, prev.x, prev.y, prev.z, next.x, next.y, next.z); prev = next; r.visible = rb && (!dead || dead < 1.4);
      });
      // the stage gives way: every device swaps its own floor for the trapdoors, and back
      const broken = !dead && !intro && ph > 1;
      if (F.shape(broken ? 2 : 1) && F.was) {
        F.piece('stage', { on: !broken }); for (let k = 0; k < 20; k++) F.piece('st' + k, { on: broken });
        F.shake(1); F.tone(90, 40, .8, 'square', .22); F.emit(0, .3, 4, ['#9a6446', '#e8b45a', '#ffffff'], { n: 80, speed: 9, up: 6, size: .3 });
        if (broken) { F.callout('THE STAGE HAS A THOUSAND TRAPDOORS!'); F.say('Nib', 'Watch the red boards! They open. Stand on the safe ones!', '#7dff8a'); }
      }
      P.boards.visible = !broken;
      for (const im of P.tiles) im.visible = broken;
      const drop = F.dummy ??= new THREE.Object3D(), count = [0, 0];
      F.up ??= new Float32Array(20);
      for (let k = 0; k < 20; k++) {
        const [x, z] = tileAt(k), sh = broken ? trapdoor(F, k) : 0, shade = (k % 5 + Math.floor(k / 5)) % 2;
        if (broken && F.changed('door' + k, sh === 2)) F.piece('st' + k, { on: sh !== 2 });
        F.up[k] += ((sh === 2 ? 1 : 0) - F.up[k]) * (dt ? Math.min(1, dt * (sh === 2 ? 11 : 8)) : 1);
        const u = F.up[k];                                              // a lid swinging down on its back hinge
        drop.position.set(x + (sh === 1 ? Math.sin(t * 43 + k) * .07 : 0), -Math.sin(u * 1.45) * 1.75, z - 1.75 * (1 - Math.cos(u * 1.45)));
        drop.rotation.set(u * 1.45, 0, 0); drop.scale.setScalar(1); drop.updateMatrix(); P.tiles[shade].setMatrixAt(count[shade]++, drop.matrix);
        P.tileRed[k].visible = sh === 1; P.tileRed[k].position.set(x, .05, z);
      }
      P.tiles.forEach((im, i) => { im.count = count[i]; im.instanceMatrix.needsUpdate = true; });
      P.redMat.opacity = .34 + Math.sin(t * 17) * .22;
      if (broken && F.changed('wave', Math.floor(t / (ph === 3 ? 3.4 : 4.2)))) F.tone(200, 320, .3, 'square', .08);
      // teacups
      P.cups.forEach((c, i) => {
        const since = mv === 'teacups' ? mt - (i * .5 + 1.25) : -1;
        c.visible = !dead && since > -.3 && since < .45;
        if (!c.visible) return;
        const s = (S.seq + i) % 2 ? 1 : -1;
        c.position.set(s * (-12 + clamp(since / .42, 0, 1) * 24), 0, [-.7, 4.75, 10][i]); c.rotation.z = -s * Math.max(0, since) * 16;
      });
      // traps: lit ones glow with a star; the one she found swings open
      P.traps.forEach((tp, i) => {
        const lit = !dead && !intro && (S.lit === i && (st === 0 || st === 1) || S.lit2 === i && st === 0);
        const open = S.lit === i && (st === 1 || st === 2 || st === 3 && stt < .8 && !changing) || dead > 2.4;
        tp.open += ((open ? 1 : 0) - tp.open) * (dt ? Math.min(1, dt * (open ? 14 : 5)) : 1);
        for (const l of tp.lids) l.hinge.rotation.z = l.s * tp.open * 1.5;
        tp.star.visible = tp.ring.visible = lit && st === 0;
        if (lit) { tp.star.rotation.y = t; tp.ring.scale.setScalar(1.75 + Math.sin(t * 6) * .1 + (S.on > 0 ? S.on * 1.2 : 0)); }
        if (F.changed('lit' + i, lit) && lit && st === 0) { F.tone(700, 1100, .14, 'triangle', .08); F.emit(TRAPS[i][0], .4, TRAPS[i][1], [GOLD, '#fff4c0'], { n: 18, speed: 3, up: 4 }); }
      });
      P.marks.forEach((m, n) => {
        const i = n ? S.lit2 : S.lit;
        m.visible = !dead && !intro && st === 0 && ph === 1 && i >= 0;
        if (m.visible) { const [x, z] = twin_(F, i); F.at(m, x, z, 1.15 + Math.sin(t * 5) * .1, .08); }
      });
      // the spotlight
      const lit = !!who && !dead && !intro && st === 0;
      P.spot.visible = P.spotGem.visible = lit; P.spotHer.visible = lit && ph < 3;
      if (lit) {
        F.at(P.spot, who.x, who.z, 1 + Math.sin(t * 4) * .05, .06); F.at(P.spotHer, V.x, V.z, 1.8, .06);
        P.spotGem.position.set(who.x, (who.y ?? 0) + 2.6 + Math.sin(t * 4) * .12, who.z); P.spotGem.rotation.y = t * 3;
      }
      P.flip.visible = ph === 2 && !dead && !intro; P.flip.rotation.z = Math.sin(t * 2) * .05;
      // the fallen mask on your side
      P.mask.visible = st === 2 && !dead || st === 3 && stt < .5 && !dead && !changing;
      if (P.mask.visible) {
        const k = st === 2 ? clamp(stt / .55, 0, 1) : 1, back = st === 3 ? stt / .5 : 0, from = miniKeys[Math.round(S.down)] ?? miniKeys[0];
        P.mask.position.set(lerp(small ? S[from[0]] : V.x, S.mx, k), lerp(1.2, 1.25, k) + Math.sin(k * Math.PI) * 6 + back * back * 6, lerp(small ? S[from[1]] : V.z, S.mz, k));
        P.mask.rotation.set(-.35 * k + (1 - k) * 9, Math.sin(t * 2) * .2, st === 2 && stt > .55 ? Math.sin(t * 13) * .08 * Math.max(0, 1 - (stt - .55) / 2) : 0);
      }
      P.cracks.forEach((c, i) => c.visible = i < (15 - S.pips) / 2);
      if (F.changed('st', st)) {
        if (st === 1) { F.shake(.5); F.tone(900, 100, .8, 'sine', .2); F.tone(80, 40, .4, 'square', .2); F.float(V.x, 7, V.z, 'CLUNK!', '#ffd86a'); }
        if (st === 2) { F.callout('HER MASK!'); F.tone(1400, 600, .3, 'square', .1); if (F.once('mask')) F.say('Nib', 'Her face fell off! BONK IT!', '#7dff8a'); }
        if (st === 3) F.tone(300, 900, .5, 'triangle', .14);
        if (st === 0 && F.once('copy')) { F.say('Madame', 'Shhh. I do not speak. I only... do as you do.', '#ff8ab0'); F.say('Nib', 'Walk her onto a gold trapdoor! Do not swing: she copies that too!', '#7dff8a'); }
      }
      if (F.changed('dance', S.dance > .5) && S.dance > .5) { F.float(V.x, 9.6, V.z, '♪ ♫', '#ff8ab0'); if (F.once('dance')) F.say('Nib', 'She HAS to dance if you dance! She cannot walk meanwhile!', '#7dff8a'); }
      if (F.changed('ph', ph) && !dead && !intro) {
        if (ph === 2) { F.say('Madame', 'Two hands? How POOR. Watch me copy you with SIX.', '#ff8ab0'); F.say('Nib', 'Her left is your right now. And mind the red boards!', '#7dff8a'); }
        else { F.say('Madame', 'One of me is not enough for you. Have THREE.', '#ff8ab0'); F.say('Nib', 'Pink copies, blue swaps, green is late. Drop any one!', '#7dff8a'); }
      }
      if (st === 3 && F.changed('climb', stt > .9) && stt > .9) F.emit(V.x, .5, V.z, ['#ffffff', ROSE], { n: 20, speed: 5, up: 4 });
      if (mv === 'clap' && F.changed('snap', mt > 1.15) && mt > 1.15) { F.shake(.4); F.tone(1800, 200, .2, 'square', .14); F.float(V.x, 8, V.z, 'CLAP!', '#ffffff'); }
    }

    const dummy = new THREE.Object3D();
    function death(F, t, dt) {
      const P = F.P, V = F.V;
      // a deep bow, a crack, and a thousand pieces of china
      P.twin.visible = P.twinRing.visible = false;
      for (const m of P.minis) m.g.visible = m.ring.visible = false;
      for (const a of P.extra) a.sh.rotation.set(-.4, 0, a.s * (1.2 + ramp(t, .2, .8) * 1.4));
      P.her.scale.setScalar(.8);
      if (t < 1.4) { P.her.position.y = 0; P.body.rotation.x = ramp(t, .2, .8) * .9 + Math.sin(t * 40) * .02 * ramp(t, .9, 1.4); P.chest.rotation.x = ramp(t, .3, .9) * .5; for (const a of P.arms) { a.sh.rotation.set(-.4, 0, a.s * (1.2 + ramp(t, .2, .8) * .8)); a.el.rotation.x = -.2; } }
      for (const l of P.legs) l.knee.rotation.x = 0;
      P.her.visible = t < 1.4;
      for (const r of P.ribbon) r.visible = t < 1.4;
      P.shards.visible = t >= 1.4;
      if (F.changed('bow', t > .15) && t > .15) { F.say('Madame', 'Bravo. Bravo... you did it better than me.', '#ff8ab0'); F.tone(660, 330, .8, 'triangle', .14); }
      if (F.changed('crack', t > .9) && t > .9) { F.float(V.x, 9, V.z, 'tink...', '#ffffff'); F.tone(1800, 1600, .08, 'square', .12); F.shake(.3); }
      if (F.changed('burst', t >= 1.4) && t >= 1.4) { F.shake(1); ctx.flash?.('#ffffff'); F.tone(2000, 100, .8, 'sawtooth', .2); F.tone(1300, 2600, .5, 'square', .1); for (let i = 0; i < 4; i++) F.ring(V.x, .1, V.z, i % 2 ? ROSE : '#ffffff', 3 + i * 3, .4 + i * .18); F.emit(V.x, 5, V.z, ['#ffffff', ROSE, GOLD], { n: 90, speed: 12, up: 8, life: 1.8, size: .26 }); }
      if (t >= 1.4) {
        const k = t - 1.4;
        P.bits.forEach((m, i) => {
          const land = m.s * .3, y = m.y + m.vy * k - 9 * k * k, stop = (m.vy + Math.sqrt(Math.max(0, m.vy * m.vy + 36 * (m.y - land)))) / 18, tk = Math.min(k, stop);
          dummy.position.set(V.x + m.x + m.vx * tk, Math.max(land, y), V.z + m.z + m.vz * tk);
          dummy.rotation.set(y > land ? m.a + k * 6 : 0, m.a, y > land ? k * 5 : 0); dummy.scale.set(m.s, m.s * .5, m.s * .8); dummy.updateMatrix(); P.shards.setMatrixAt(i, dummy.matrix);
        });
        P.shards.instanceMatrix.needsUpdate = true;
      }
      P.mask.visible = false; P.spot.visible = P.spotHer.visible = P.spotGem.visible = false; P.flip.visible = false;
      for (const c of P.cups) c.visible = false;
      if (F.shape(1)) { F.piece('stage', { on: true }); for (let k = 0; k < 20; k++) F.piece('st' + k, { on: false }); }
      P.boards.visible = true; for (const im of P.tiles) im.visible = false; for (const m of P.tileRed) m.visible = false;
      for (const tp of P.traps) tp.star.visible = tp.ring.visible = false;
      for (const m of P.marks) m.visible = false;
    }

    return boss({
      name: 'Madame Mimicry', title: 'She does whatever you do', color: '#ff6a9a', radius: 1.2, height: 5, pips: 15,
      keys: ['hx', 'hz', 'face', 'lit', 'lit2', 'who', 'on', 'mx', 'mz', 'miss', 'dance', 'tx', 'tz', 'tw', 'ax', 'az', 'bx', 'bz', 'cx', 'cz', 'gone', 'down'], initial: { hz: -11, lit: -1, lit2: -1 },
      stages: [10, 5], stageCall: ['SIX HANDS!', 'SHE COMES APART!'], morph, core: F => [F.V.x ?? 0, 3, F.V.z ?? -10],
      cheer: ['BRAVO!', 'MIND THE GAP!', 'SHE IS CRACKING!', 'ENCORE!'], finish: 'CURTAIN!',
      at: [0, 0, -10], loot: [0, 4], map, build, host, view, death,
      takeover(F) { F.hist = []; F.nextMove = F.S.stt + 2; F.turn = 0; F.swung = undefined; },
      moves: {
        teacups: { dur: 3, at: F => [-.7, 4.75, 10].map((z, i) => { const s = (F.S.seq + i) % 2 ? 1 : -1; return [i * .5, { x: -s * 11, z, dir: s * HALF, len: 22, width: 2.3, time: 1.25, dmg: 12, knock: 11, color: '#ffffff' }]; }) },
        clap: { dur: 2.4, at: () => [[0, { x: 0, z: MZ, r: 10.5, width: 6.8, fx: 'wave', time: 1.35, dmg: 12, color: ROSE }]] },
        ribbons: { dur: 3, at: F => { const s = F.S.seq % 2 ? 1 : -1; return [-1, 0, 1].map((k, i) => [i * .5, { x: s * k * 6.4 + (F.alive()[0]?.x ?? 0) * .3, z: -2.4, dir: 0, len: 14, width: 2.3, time: 1.2, dmg: 12, color: ROSE }]); } }
      },
      weak: F => F.S.st !== 2 || F.S.pips <= 0 || F.S.stt < .55 ? null : { x: F.S.mx, z: F.S.mz, r: 1.5, height: 3 },
      pipAt: () => [0, 9.4, MZ + .8],
      cam: { dist: 15, pitch: .58, lift: 2.6 },
      shot: { look: () => [0, 4.5, -8], near: 9, far: 23 },
      hud: F => F.S.st === 0 ? (phase(F) === 1 ? 'Walk her onto the gold trapdoor' : phase(F) === 2 ? 'Mirrored! Keep ahead of your shadow' : 'Drop any little one through gold') : F.S.st === 2 ? 'BONK the mask!' : F.S.st === 1 ? 'Down she goes!' : 'She climbs back...'
    });
  })();

  /* =====================================================================
     4. MISTRESS TALLYHO, six gloves and every rule
     A match of parlour games on her table. Beat her fairly and she flips it (fair), bend her own rules
     when she is not looking (cheat), or let her win a round and then get everybody dancing (teach).
     ===================================================================== */
  const tallyho = (() => {
    const SPOTS = [[-8, -2.5], [-2.5, -4], [3.5, -2.5], [8.5, .5], [-7.5, 3.5], [.5, 2], [6.5, 6], [-3, 9]];
    const QUADS = [[-6, -2], [6, -2], [-6, 6], [6, 6]], QCOL = ['#ff4a5a', '#3a9aff', '#3ada7a', '#ffc83d'], QNAME = ['RED', 'BLUE', 'GREEN', 'GOLD'];
    const POCKETS = [[-7.4, -6.2], [7.4, -6.2]], OURS = [0, 10.6], STAND = [-10, 2.6], SEAT = [0, -13.6], FACE = [0, -4.6];
    const CHINA = '#fbeee6', CHINA_D = '#dcc8c8', INK = '#241028', ROUGE = '#ff6a8a', CREAM = '#fff0d8', PLUM = '#6a2460', PLUM_D = '#441640', TEAL = '#1e8a7a', GOLD = '#ffc94a', GOLD_D = '#a87420', RED = '#d8344e', WOOD = '#6a3a24', WOOD_D = '#44241a', FELT = '#2a7a52', FELT_D = '#236a48', GLOVE = '#ffffff';
    const phase = F => F.S.pips > 5 ? 1 : F.S.pips > 2 ? 2 : 3;
    // from act two she spins the tablecloth: everything on it rides round (0, 2), and turns back every 8 s
    const spinW = F => [0, .36, .47][phase(F) - 1];
    const spinAt = (F, t = F.S.t) => spinW(F) * 16 / TAU * Math.sin(t * TAU / 16);
    const turn = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a), dz = z - 2; return [x * c + dz * s, 2 - x * s + dz * c]; };
    const coinAt = (F, i, ahead = 0) => turn(SPOTS[i][0], SPOTS[i][1], spinAt(F, F.S.t + ahead));
    const quadAt = (F, i, ahead = 0) => turn(QUADS[i][0], QUADS[i][1], spinAt(F, F.S.t + ahead));
    // the tea service that rides the cloth: [distance from the middle, angle]
    const WARE = [[6.2, .5], [8, 2.6], [5.2, 4.6], [8.3, 5.5], [3.6, 1.8]], wares = F => [0, 3, 5][phase(F) - 1];
    const wareAt = (F, i) => turn(Math.sin(WARE[i][1]) * WARE[i][0], 2 + Math.cos(WARE[i][1]) * WARE[i][0], spinAt(F));
    const tileXZ = k => [-10 + (k % 6) * 4, -6 + Math.floor(k / 6) * 4];
    const safeTile = k => k === 20 || k === 21;                                  // the two under the checkpoint never leave
    const gloveEvery = F => [1.55, 1.35, 1.2][phase(F) - 1] + Math.min(2, F.S.flags % 10) * .2;
    const watching = F => F.S.t % 6 > 3.6;                                      // her monocle swings round
    const canCheat = F => F.has('loaded_die') || F.has('joker_card');
    // which tiles a wave of the table flip takes
    const WAVES = [k => k % 6 < 2, k => k % 6 > 3, k => Math.floor(k / 6) < 2, k => (k % 6 + Math.floor(k / 6)) % 2 === 0, k => Math.floor(k / 6) % 2 === 0 && k % 6 > 0 && k % 6 < 5, k => k % 6 === 2 || k % 6 === 3];
    const WAVE = 3, shaking = (F, k) => {
      if (F.S.st !== 5 || safeTile(k)) return 0;
      const n = Math.floor(F.S.stt / WAVE), at = F.S.stt - n * WAVE;
      if (n > 3 || !WAVES[(n + F.S.seq) % WAVES.length](k)) return 0;
      return at < 1.6 ? 1 : at < 2.6 ? 2 : 0;                                    // 1 rattling, 2 gone
    };

    function map() {
      return {
        name: 'The Last Table', line: 'Her table. Her game. Her rules.',
        theme: { sky: ['#1e1030', '#6a3a54'], fog: [36, 115], sun: '#ffe0c0', light: [1, .94, .9], air: ['#ffd890', '#ff90b0'], abyss: { type: 'dark', colors: ['#140a12', '#2e1822', '#ffc870'] } },
        floorY: -16,
        palette: { top: FELT, side: WOOD, under: WOOD_D, trim: GOLD, pattern: 'cloth' },
        pieces: Array.from({ length: 30 }, (_, k) => { const [x, z] = tileXZ(k); return { k: 'deck', id: 'tile' + k, x, y: 0, z, w: 4, d: 4, hide: true }; }),
        start: [0, 0, 6], checkpoints: [[0, 0, 6]], marks: { start: [0, 0, 6], boss: [0, 0, SEAT[1]] }, zones: [],
        art(a) {
          const R = seeded(74);
          // the walnut rim, legs as thick as towers, and a fringe of brass
          for (const s of [-1, 1]) {
            a.box(s * 12.6, -.55, 2, 1.1, 1.3, 21.2, WOOD, 'wood'); a.box(s * 12.6, .16, 2, .8, .16, 21.2, GOLD_D, 'metal');
            for (let z = -7; z <= 11; z += 2) { a.box(s * 13.2, -.6, z, .2, .5, .5, GOLD, 'metal', .785, 0, 0); a.box(s * 12.9, -1.8, z, .3, 1.2 + (z % 4 ? .5 : 0), .9, '#a82a50', 'cloth'); }
            for (const z of [-8.2, 12.2]) { a.box(s * 12.4, -8.5, z, 2, 15, 2, WOOD, 'wood'); for (const y of [-2, -6, -10, -14]) a.box(s * 12.4, y, z, 2.6, .7, 2.6, WOOD_D, 'wood'); a.box(s * 12.5, -.2, z, 2, 1.2, 2, WOOD_D, 'wood'); a.box(s * 12.5, .7, z, 1.1, .6, 1.1, GOLD, 'metal', 0, .785, 0); }
          }
          a.box(0, -.55, 12.6, 24.2, 1.3, 1.1, WOOD, 'wood'); a.box(0, .16, 12.6, 24.2, .16, .8, GOLD_D, 'metal');
          a.box(0, -.75, -8.55, 24.2, 1.1, 1, WOOD_D, 'wood');
          // the parlour around it: striped wallpaper, a clock, shelves of giant toys
          for (let i = -14; i <= 14; i++) { a.far(i * 3.4, 3, -30, 3.4, 40, .8, i % 2 ? '#4a2444' : '#5a2e50', 'cloth'); if (i % 2) for (let y = -8; y < 22; y += 6) a.glow(i * 3.4, y, -29.55, .5, .5, .06, '#c890a0', 0, 0, .785); }
          a.far(0, -5.2, -29.2, 98, 1.2, 1, GOLD_D, 'metal'); a.far(0, -12, -29.4, 98, 12, .8, '#38182c', 'wood');
          for (const s of [-1, 1]) {
            for (const y of [-1, 8]) { a.box(s * 21, y, -18, 11, .8, 4, WOOD, 'wood'); a.box(s * 21, y - .7, -16.2, 11, .5, .3, GOLD_D, 'metal'); }
            // a jack-in-the-box, a stack of cards, a spinning top
            a.box(s * 18.5, 1.3, -18, 3.4, 3.8, 3, s < 0 ? TEAL : RED, 'plain'); a.box(s * 18.5, 1.3, -16.45, 2.2, 2.2, .1, GOLD, 'metal', 0, 0, .785); a.box(s * 18.5, 3.4, -18, 3.6, .3, 3.2, GOLD_D, 'metal');
            for (let k = 0; k < 7; k++) a.box(s * 23.6 + (R() - .5) * .5, -.45 + k * .34, -18, 3.2, .3, 2.4, k % 2 ? CREAM : '#c8a8d8', 'cloth', 0, (R() - .5) * .5, 0);
            for (let k = 0; k < 4; k++) a.box(s * 20, 9 + k * .65, -18, 3.4 - k * .8, .65, 3.4 - k * .8, k % 2 ? GOLD : '#3a9aff', 'metal', 0, .5, 0); a.box(s * 20, 11.8, -18, .3, .8, .3, GOLD_D, 'metal');
            for (const [x, z, h] of [[17, 3, 8], [19.5, -6, 12], [21, 12, 6]]) { a.box(s * x, -16 + h / 2 + 3, z, 2, h + 10, 2, '#3a1c30', 'wood'); a.box(s * x, h - 7, z, 3, .5, 3, GOLD_D, 'metal'); a.box(s * x, h - 6.2, z, .5, 1.2, .5, CREAM, 'bone'); a.fire(s * x, h - 5.4, z, ['#ffb84a', '#ffe8a0'], 1.3); }
          }
          a.group(-16, 13, -28.6, (b, l) => { blob(b, 0, 0, 0, 3.6, 3.6, .3, GOLD_D, 'metal', 9); blob(l, 0, 0, .5, 3, 3, .1, CREAM, 'plain', 9); for (let k = 0; k < 12; k++) { const t = k / 12 * TAU; l.box(Math.sin(t) * 2.5, Math.cos(t) * 2.5, .7, .2, .5, .06, INK, 'plain', 0, 0, -t); } l.box(0, .8, .75, .22, 1.8, .06, INK); l.box(.6, 0, .76, 1.3, .22, .06, RED); });
          a.sparkle(0, 8, 2, 13, ['#ffd890', '#ff90b0', '#90d0ff'], 3, -.35);
        }
      };
    }

    function build(F) {
      const P = F.P = {};
      // the thirty felt tiles of the table: one mesh per shade, so they can rattle and fly
      P.tiles = [FELT, FELT_D].map((shade, s) => {
        const tmp = new THREE.Group(), b = kit.builder(1);
        b.box(0, -.12, 0, 4.004, .24, 4.004, shade, 'cloth'); b.box(0, -.62, 0, 4, .76, 4, WOOD, 'wood'); b.box(0, -1.06, 0, 3.5, .14, 3.5, WOOD_D, 'wood');
        for (const e of [-1, 1]) { b.box(e * 1.78, .002, 0, .07, .01, 3.64, GOLD_D, 'metal'); b.box(0, .002, e * 1.78, 3.64, .01, .07, GOLD_D, 'metal'); }
        b.box(0, .003, 0, .5, .008, .5, s ? '#3a9a6a' : '#1c5a3c', 'cloth', 0, .785, 0);
        const geo = b.mesh(tmp, M.world).geometry, im = new THREE.InstancedMesh(geo, M.world, 15);
        im.receiveShadow = true; im.frustumCulled = false; F.root.add(im); return im;
      });
      P.redMat = F.soft('#ff2a2a', .6, false);
      P.tileRed = Array.from({ length: 30 }, () => { const m = F.mesh(F.root, F.geo.box, P.redMat); m.scale.set(3.7, .08, 3.7); m.visible = false; return m; });
      // herself, in a chair as tall as a house
      const root = P.root = group(F.root, SEAT[0], 0, SEAT[1]);
      model(root, (b, l) => {
        for (const s of [-1, 1]) { b.box(s * 5.6, 3, -1.8, 1.3, 24, 1.3, WOOD, 'wood'); for (const y of [-2, 3, 8, 13]) b.box(s * 5.6, y, -1.8, 1.7, .5, 1.7, GOLD_D, 'metal'); blob(b, s * 5.6, 15.8, -1.8, 1, 1, 1, GOLD, 'metal', 4); }
        b.box(0, 8.5, -2.2, 10.4, 11, .7, '#8a1e44', 'cloth'); for (let x = -3; x <= 3; x += 3) for (let y = 5; y <= 13; y += 2.8) { b.box(x, y, -1.8, .5, .5, .2, GOLD_D, 'metal', 0, 0, .785); }
        for (let i = -5; i <= 5; i++) b.box(i * 1.05, 14.4 + Math.cos(i / 5 * HALF) * 1.2, -2, 1.08, .9, 1, GOLD_D, 'metal', 0, 0, -i * .09);
        b.box(0, -1.4, -.4, 10.8, 1.2, 4, WOOD_D, 'wood');
      }, { see: true, dense: .8 });
      const body = P.body = group(root, 0, 0, .2);
      // a gown of playing cards, each with its own odd suit
      model(body, (b, l) => {
        const card = (x, y, z, ry, rz, w, h, col, suit) => {
          b.box(x, y, z, w, h, .2, CREAM, 'plain', 0, ry, rz); b.box(x, y, z - .06, w + .18, h + .18, .14, GOLD_D, 'metal', 0, ry, rz);
          const fx = x + Math.sin(ry) * .14, fz = z + Math.cos(ry) * .14;
          if (suit === 0) l.box(fx, y, fz, w * .44, w * .44, .05, col, 'plain', 0, ry, .785);
          else if (suit === 1) for (let k = 0; k < 3; k++) l.box(fx, y, fz, w * .7, w * .14, .05, col, 'plain', 0, ry, k * 1.047);
          else if (suit === 2) { l.box(fx, y, fz, w * .5, w * .5, .05, col, 'plain', 0, ry, 0); b.box(fx + w * .18, y + w * .12, fz + .03, w * .4, w * .4, .05, CREAM, 'plain', 0, ry, 0); }
          else for (const [dx, dy] of [[-.16, -.16], [.16, .16], [-.16, .16], [.16, -.16], [0, 0]]) l.box(fx + dx * w, y + dy * w, fz, w * .12, w * .12, .05, col, 'plain', 0, ry, 0);
        };
        blob(b, 0, .8, -.4, 4.2, 2.2, 2, PLUM_D, 'cloth', 5);
        for (let i = -4; i <= 4; i++) card(i * 1.1, 1.3 - Math.abs(i) * .05, 1.9 - i * i * .1, i * .17, -i * .06, 1.25, 3.2, [RED, '#2a5ac8', TEAL, PLUM][(i + 4) % 4], (i + 4) % 4);
        for (let i = -3; i <= 3; i++) card(i * .95, 3.3, 1.45 - i * i * .09, i * .19, -i * .09, 1.05, 2, [PLUM, TEAL, RED, '#2a5ac8'][(i + 3) % 4], (i + 5) % 4);
        blob(b, 0, 5.2, -.3, 2.3, 2.2, 1.6, PLUM, 'cloth', 6); b.box(0, 5, 1.2, 1.4, 3.4, .4, CREAM, 'cloth');
        for (let k = 0; k < 4; k++) { b.box(0, 4 + k * .72, 1.44, .36, .36, .2, GOLD, 'metal', 0, 0, .785); b.box(-.6, 4.3 + k * .6, 1.34, .7, .09, .08, INK); b.box(.6, 4.3 + k * .6, 1.34, .7, .09, .08, INK); }
        for (let k = 0; k < 22; k++) { const t = k / 22 * TAU; b.box(Math.sin(t) * 2, 7 + (k % 2) * .16, Math.cos(t) * 1.45 - .1, .66, .34, 1, k % 2 ? CREAM : '#e8d0e8', 'cloth', Math.cos(t) * .3, t, 0); }
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) blob(b, s * (2.2 + k * .1), 6.2 - k * 1.3, -.2, .8, .7, .8, k % 2 ? TEAL : PLUM_D, 'cloth', 3);
      }, { see: true });
      const head = P.head = group(body, 0, 8.6, .4);
      model(head, (b, l) => {
        blob(b, 0, .3, 0, 1.75, 1.9, 1.45, CHINA, 'bone', 8); b.box(0, -1.2, .1, .9, .9, .9, CHINA_D, 'bone');
        for (const s of [-1, 1]) { b.box(s * .95, -.2, 1.36, .62, .4, .08, ROUGE); b.box(s * 1.75, -.1, 0, .3, .7, .5, CHINA_D, 'bone'); b.box(s * 1.8, -.75, .1, .3, .3, .3, GOLD, 'metal'); l.box(s * 1.8, -1.1, .1, .26, .4, .26, s < 0 ? RED : '#3a9aff', 'plain', 0, .785, .785); }
        b.box(0, .1, 1.46, .24, .62, .3, CHINA_D, 'bone');
        // a towering wig, curls and all
        for (const [x, y, z, r] of [[0, 2.3, -.2, 1.5], [-1.3, 1.6, -.2, .9], [1.3, 1.6, -.2, .9], [-1.75, .6, -.5, .72], [1.75, .6, -.5, .72], [-1.85, -.4, -.6, .6], [1.85, -.4, -.6, .6], [0, 3.6, -.3, 1.15], [-.6, 4.4, -.3, .7], [.6, 4.4, -.3, .7], [0, 5, -.3, .6]]) blob(b, x, y, z, r, r * .82, r, (x + y) > 2 ? '#e8d8f8' : '#c8b0e0', 'fur', 4);
        // dice and a crown pinned in it
        for (const [x, y, c] of [[-1.3, 3, RED], [1.35, 3.3, TEAL]]) { b.box(x, y, .7, .8, .8, .8, c, 'plain', .4, .5, .3); for (const d of [-.18, .18]) l.box(x + d, y + d, 1.2, .14, .14, .05, '#ffffff'); }
        for (let k = -2; k <= 2; k++) { b.box(k * .42, 5.75 - Math.abs(k) * .1, -.1, .3, .8 - Math.abs(k) * .16, .3, GOLD, 'metal'); l.box(k * .42, 6.25 - Math.abs(k) * .18, -.1, .2, .2, .2, k % 2 ? RED : '#8ae8ff', 'plain', 0, .785, .785); }
        b.box(0, 5.3, -.1, 2.2, .3, .6, GOLD_D, 'metal');
      }, { see: true });
      P.eyes = [-1, 1].map(s => {
        const e = group(head, s * .66, .55, 1.46);
        const open = model(e, (b, l) => { l.box(0, 0, 0, .78, .5, .06, '#ffffff'); l.box(0, .34, .02, .9, .14, .08, INK); b.box(s * .46, .46, .02, .3, .1, .08, INK, 'plain', 0, 0, s * .6); }, { shadow: false });
        const pupil = model(e, (b, l) => { l.box(0, 0, .05, .28, .34, .05, INK); l.box(.06, .08, .09, .08, .08, .03, '#ffffff'); }, { shadow: false });
        const shut = model(e, (b, l) => { l.box(0, -.04, .02, .86, .12, .08, INK); l.box(0, .14, .01, .82, .3, .06, '#e8a8c8'); }, { shadow: false });
        const brow = group(e, 0, .66, .06); model(brow, b => b.box(0, 0, 0, .9, .14, .12, '#7a4a6a'), { shadow: false });
        return { e, open, pupil, shut, brow, s };
      });
      // the monocle glows while she is watching
      P.mono = group(head, .66, .55, 1.62);
      model(P.mono, (b, l) => { ringBoxes(16, .62, (x, y, t) => b.box(x, y, 0, .28, .12, .12, GOLD, 'metal', 0, 0, -t)); for (let i = 0; i < 8; i++) b.box(.55 + i * .08, -.4 - i * .3, -.05, .07, .28, .07, GOLD_D, 'metal'); }, { shadow: false });
      P.gleam = F.mesh(P.mono, F.geo.disc, F.soft('#ffe14d', .55), 0, 0, .06); P.gleam.scale.setScalar(.6);
      P.mouth = model(head, (b, l) => { l.box(0, 0, 0, .86, .2, .1, RED); l.box(-.5, .12, -.02, .24, .18, .1, RED); l.box(.5, .12, -.02, .24, .18, .1, RED); }, { y: -.62, z: 1.46, shadow: false });
      P.gasp = model(head, (b, l) => { l.box(0, 0, 0, .74, .66, .1, '#5a0a1e'); l.box(0, .36, .02, .86, .16, .1, RED); l.box(0, -.36, .02, .66, .16, .1, RED); }, { y: -.78, z: 1.46, shadow: false });
      // six long porcelain arms in white gloves
      P.arms = Array.from({ length: 6 }, (_, i) => {
        const s = i % 2 ? 1 : -1, tier = Math.floor(i / 2), cuff = [RED, TEAL, '#3a6ad8'][tier];
        const upper = model(F.root, b => { b.box(0, 0, .5, .8, .8, 1.02, PLUM, 'cloth'); b.box(0, 0, .2, 1.1, 1.1, .22, cuff, 'cloth'); }, { see: true });
        const fore = model(F.root, b => { b.box(0, 0, .5, .46, .46, 1, CHINA, 'bone'); b.box(0, 0, .03, .7, .7, .06, GOLD, 'metal'); b.box(0, 0, .9, .85, .85, .16, cuff, 'cloth'); }, { see: true });
        const hand = group(F.root);
        model(hand, b => {
          b.box(0, 0, 0, 1.6, .7, 1.4, GLOVE, 'cloth'); for (let k = 0; k < 4; k++) { b.box((k - 1.5) * .42, -.02, 1, .34, .44, .8, GLOVE, 'cloth'); b.box((k - 1.5) * .42, -.22, 1.5, .3, .34, .42, '#e8e0f0', 'cloth', .5); }
          b.box(-s * .95, -.1, .2, .44, .44, 1, GLOVE, 'cloth', 0, -s * .5, 0); for (let k = -1; k <= 1; k++) b.box(k * .36, .37, -.1, .07, .05, 1, '#b0a0c0');
          b.box(0, 0, -.8, 1.5, .9, .3, cuff, 'cloth'); b.box(0, 0, -1, 1.8, 1.1, .16, CREAM, 'cloth');
        }, { see: true });
        return { s, tier, upper, fore, hand, cur: { x: s * 6, y: 2, z: -9 } };
      });
      // game pieces
      P.coins = SPOTS.map(([x, z], i) => {
        const g = group(F.root, x, 0, z), c = group(g, 0, .8, 0);
        model(c, (b, l) => { for (const [w, h] of [[.9, .5], [.72, .76], [.5, .9]]) b.box(0, 0, 0, w, h, .2, GOLD, 'metal'); l.box(0, 0, .12, .28, .28, .03, '#fff0a0', 'plain', 0, 0, .785); l.box(0, 0, -.12, .28, .28, .03, '#fff0a0', 'plain', 0, 0, .785); });
        const ring = F.cue('#ffd84a', .7, g); ring.visible = true; ring.position.y = .06;
        return { g, c };
      });
      P.shadow = [0, 1].map(() => F.cue('#ff3a5a', 1.9));
      P.marble = group(F.root);
      const ball = P.ball = group(P.marble, 0, .85, 0);
      model(ball, (b, l) => { blob(b, 0, 0, 0, .85, .85, .85, '#3ab8d8', 'plain', 6); for (let k = 0; k < 14; k++) { const t = k / 14 * TAU; l.box(Math.sin(t) * .88, Math.sin(t * 2) * .42, Math.cos(t) * .88, .22, .22, .22, k % 2 ? '#ffffff' : '#ffd84a', 'plain', t, t, 0); } });
      P.pockets = [...POCKETS, OURS].map(([x, z], i) => {
        const g = group(F.root, x, 0, z);
        model(g, (b, l) => { b.box(0, .012, 0, 2.2, .012, 2.2, '#08040a'); b.box(0, .016, 0, 2.7, .008, 1.5, '#08040a'); b.box(0, .02, 0, 1.5, .006, 2.7, '#08040a'); ringBoxes(16, 1.45, (px, pz, t) => b.box(px, .08, pz, .6, .12, .28, i < 2 ? GOLD : RED, 'metal', 0, t, 0)); });
        const flag = group(g, 0, 0, i < 2 ? -1.1 : 1.1);
        model(flag, (b, l) => { b.box(1.2, 1.2, 0, .14, 2.4, .14, GOLD_D, 'metal'); l.box(1.7, 2.1, 0, 1, .6, .06, i < 2 ? '#8aff8a' : '#ff5a6a'); }, { see: true });
        return g;
      });
      P.quads = QUADS.map(([x, z], i) => {
        const g = group(F.root, x, 0, z);
        model(g, (b, l) => { for (const e of [-1, 1]) { l.box(e * 2.1, .03, 0, .24, .02, 4.4, QCOL[i]); l.box(0, .03, e * 2.1, 4.4, .02, .24, QCOL[i]); } l.box(0, .025, 0, 1.2, .012, 1.2, QCOL[i], 'plain', 0, .785, 0); });
        const glowMat = F.soft(QCOL[i], .3), fill = F.mesh(g, F.geo.box, glowMat, 0, .04, 0); fill.scale.set(4, .02, 4);
        return { g, fill, mat: glowMat };
      });
      // the die, with a colour on every face
      P.die = group(F.root);
      model(P.die, (b, l) => {
        b.box(0, 0, 0, 2.6, 2.6, 2.6, CREAM, 'bone');
        const faces = [[0, 0, 1.32, 0], [0, 0, -1.32, 1], [1.32, 0, 0, 2], [-1.32, 0, 0, 3], [0, 1.32, 0, 0], [0, -1.32, 0, 1]];
        for (const [x, y, z, c] of faces) l.box(x, y, z, x ? .06 : 1.7, y ? .06 : 1.7, z ? .06 : 1.7, QCOL[c]);
        for (const s of [-1, 1]) for (const t of [-1, 1]) { b.box(s * 1.3, t * 1.3, 0, .18, .18, 2.7, GOLD_D, 'metal'); b.box(s * 1.3, 0, t * 1.3, .18, 2.7, .18, GOLD_D, 'metal'); b.box(0, s * 1.3, t * 1.3, 2.7, .18, .18, GOLD_D, 'metal'); }
      });
      // the round's sign, hung over the table
      P.sign = group(F.root, -7.4, 6.4, -7.2);
      model(P.sign, (b, l) => { b.box(0, 0, -.2, 4, 3.2, .24, '#2a0e24', 'wood'); for (const s of [-1, 1]) { b.box(s * 2.05, 0, -.1, .26, 3.5, .3, GOLD, 'metal'); b.box(0, s * 1.65, -.1, 4.3, .26, .3, GOLD, 'metal'); b.box(s * 1.7, 4, -.2, .09, 4.8, .09, GOLD_D, 'metal'); } }, { see: true });
      P.icons = [
        model(P.sign, (b, l) => { for (const [x, y] of [[-.9, -.3], [0, .4], [.9, -.3]]) { l.box(x, y, 0, .9, .9, .1, GOLD); l.box(x, y, .08, .4, .4, .04, '#fff0a0', 'plain', 0, 0, .785); } }, { shadow: false }),
        model(P.sign, (b, l) => { blob(l, -.5, 0, 0, .8, .8, .1, '#3ab8d8', 'plain', 6); for (let k = 0; k < 3; k++) l.box(.6 + k * .42, .4 - k * .4, 0, .34, .14, .08, '#ffffff'); l.box(1.3, -.6, 0, .6, .6, .08, '#08040a'); }, { shadow: false }),
        model(P.sign, (b, l) => { l.box(0, 0, 0, 1.9, 1.9, .08, CREAM, 'plain', 0, 0, .12); for (const [x, y, c] of [[-.45, .45, 0], [.45, -.45, 1], [0, 0, 2], [.45, .45, 3], [-.45, -.45, 3]]) l.box(x, y, .08, .34, .34, .04, QCOL[c]); }, { shadow: false }),
        model(P.sign, (b, l) => { for (const x of [-.8, .5]) { l.box(x, -.5, 0, .6, .45, .08, '#ff90c0'); l.box(x + .24, .2, 0, .12, 1.3, .08, '#ff90c0'); l.box(x + .52, .8, 0, .66, .26, .08, '#ff90c0', 'plain', 0, 0, -.3); } }, { shadow: false })
      ];
      // her score, on an abacus of red beads
      P.abacus = group(F.root, 10.4, 3.2, -8.9);
      model(P.abacus, (b, l) => { for (const s of [-1, 1]) b.box(s * 2.5, -.7, 0, .24, 4.6, .24, GOLD_D, 'metal'); b.box(0, 0, -.1, 5, .1, .1, GOLD, 'metal'); b.box(0, 1.6, 0, 5.3, .24, .3, WOOD, 'wood'); word(l, 'HER', 0, 1, .1, .16, '#ff8a9a'); }, { see: true });
      P.beads = Array.from({ length: 6 }, (_, i) => model(P.abacus, (b, l) => { blob(l, 0, 0, 0, .34, .42, .34, '#ff3a5a', 'plain', 4); }, { x: -2 + i * .5, shadow: false }));
      // the cheat stand
      const stand = P.stand = group(F.root, STAND[0], 0, STAND[1]);
      model(stand, (b, l) => { b.box(0, .12, 0, 1.3, .24, 1.3, WOOD_D, 'wood'); b.box(0, .7, 0, .4, 1, .4, GOLD_D, 'metal'); b.box(0, 1.26, 0, 1.2, .16, 1.2, TEAL, 'cloth'); });
      P.joker = model(stand, (b, l) => { b.box(0, 0, 0, .8, 1.15, .08, CREAM); l.box(0, .12, .06, .34, .34, .03, '#b050ff', 'plain', 0, 0, .785); l.box(-.2, .34, .06, .14, .14, .03, RED); l.box(.2, .34, .06, .14, .14, .03, TEAL); l.box(0, -.28, .06, .5, .1, .03, INK); }, { y: 2.1 });
      P.loaded = model(stand, (b, l) => { b.box(0, 0, 0, .7, .7, .7, RED, 'bone'); for (const d of [-.16, .16]) { l.box(d, d, .37, .14, .14, .03, '#ffffff'); l.box(.37, d, -d, .03, .14, .14, '#ffffff'); } }, { y: 1.75 });
      P.standRing = F.cue('#b050ff', 1.3, stand);
      // the gramophone for the dancing
      const gram = P.gram = group(F.root, 10.2, 0, 9.6);
      model(gram, (b, l) => { b.box(0, .5, 0, 1.8, 1, 1.8, WOOD, 'wood'); b.box(0, 1.08, 0, 1.6, .16, 1.6, INK); l.box(0, 1.18, 0, .5, .03, .5, RED, 'plain', 0, .785, 0); b.box(-.6, 1.7, -.5, .2, 1.2, .2, GOLD_D, 'metal'); for (let k = 0; k < 5; k++) b.box(-.6 + k * .1, 2.3 + k * .3, -.5 + k * .2, .5 + k * .42, .5 + k * .42, .34, k % 2 ? GOLD : '#ffe08a', 'metal', -.5, -.4, 0); }, { see: true });
      P.gramRing = F.cue('#ff90c0', 2.2, gram);
      // the tablecloth she spins, fringe and all
      const cloth = P.cloth = group(F.root, 0, 0, 2); cloth.visible = false;
      model(cloth, (b, l) => {
        for (const [r, c, n, w] of [[9.4, '#f4e8d0', 64, .5], [8.7, '#c8385a', 60, .3], [6.6, '#f4e8d0', 48, .2], [4.2, '#ffc94a', 32, .3], [2, '#c8385a', 20, .34]]) ringBoxes(n, r, (x, z, t) => b.box(x, .014, z, r * TAU / n + .02, .012, w, c, 'cloth', 0, t, 0));
        for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; b.box(Math.sin(t) * 5.5, .011, Math.cos(t) * 5.5, .16, .01, 6.6, i % 2 ? '#c8385a' : '#f4e8d0', 'cloth', 0, t, 0); }
        for (let i = 0; i < 40; i++) { const t = i / 40 * TAU; l.box(Math.sin(t) * 9.85, .03, Math.cos(t) * 9.85, .22, .03, .5, i % 2 ? '#ffd84a' : '#ff6a8a', 'plain', 0, t, 0); }
        for (let i = 0; i < 4; i++) { const t = i / 4 * TAU + .4; for (const d of [0, 1]) l.box(Math.sin(t + d * .09) * 7.6, .02, Math.cos(t + d * .09) * 7.6, .34, .02, 1 - d * .4, '#fff4a0', 'plain', 0, t + HALF, 0); }
      }, { shadow: false });
      P.ware = WARE.map((_, i) => {
        const g = group(F.root); g.visible = false;
        model(g, (b, l) => {
          const k = i % 3;
          if (k === 0) { blob(b, 0, .95, 0, 1.05, .85, 1.05, CHINA, 'bone', 5); b.box(0, 1.9, 0, .9, .22, .9, GOLD_D, 'metal'); b.box(0, 2.15, 0, .34, .34, .34, GOLD, 'metal'); b.box(1.25, 1.15, 0, .9, .28, .28, CHINA_D, 'bone', 0, 0, .55); b.box(-1.25, 1.05, 0, .22, .9, .22, CHINA_D, 'bone'); l.box(0, 1, 1.06, .5, .5, .03, ROUGE, 'plain', 0, 0, .785); }
          else if (k === 1) { b.box(0, .2, 0, 1.6, .4, 1.6, GOLD_D, 'metal'); b.box(0, 1.2, 0, .4, 1.8, .4, GOLD, 'metal'); b.box(0, 2.2, 0, 1, .26, 1, GOLD_D, 'metal'); b.box(0, 2.8, 0, .34, 1, .34, CREAM, 'bone'); l.box(0, 3.5, 0, .24, .44, .24, '#ffd84a', 'plain', 0, .785, 0); }
          else { b.box(0, .7, 0, 1.6, 1.2, 1.6, TEAL, 'plain'); b.box(0, 1.4, 0, 1.8, .2, 1.8, CREAM, 'bone'); for (const [x, z] of [[-.4, -.2], [.35, .2], [0, .4]]) b.box(x, 1.7, z, .5, .5, .5, '#ffffff', 'snow', .4, .5, 0); l.box(0, .7, .82, .4, .4, .03, GOLD, 'plain', 0, 0, .785); }
        }, { see: true });
        return g;
      });
      // cards and confetti for the endings
      const n = 90, mat = new THREE.MeshLambertMaterial({ color: '#ffffff' }); F.own.push(mat);
      const im = P.cards = new THREE.InstancedMesh(F.geo.box, mat, n); im.frustumCulled = false; im.visible = false; F.root.add(im);
      const R = seeded(19), c = new THREE.Color();
      P.fall = Array.from({ length: n }, (_, i) => { im.setColorAt(i, c.set([CREAM, CREAM, RED, TEAL, GOLD, '#3a9aff', '#ff90c0'][i % 7])); return { x: (R() - .5) * 8, y: 2 + R() * 11, z: -13 + R() * 3, vx: (R() - .5) * 12, vy: 3 + R() * 9, vz: 2 + R() * 9, a: R() * 6, s: .5 + R() * .6 }; });
    }

    const coinsOn = F => SPOTS.map((_, i) => digit(F.S.coins, i, 2)).reduce((a, b) => a + b, 0);
    function deal(F, n) {
      const S = F.S;
      for (let tries = 0; tries < 40 && coinsOn(F) < n; tries++) { const i = Math.floor(Math.random() * SPOTS.length), [x, z] = coinAt(F, i); if (!digit(S.coins, i, 2) && !F.alive().some(q => hyp(q.x - x, q.z - z) < 2)) S.coins = setDigit(S.coins, i, 2, 1); }
    }

    function host(F, dt) {
      const S = F.S, ph = phase(F);
      const goblins = () => {                                // a point to you
        if (!S.pips) return;
        S.rp++; F.drop(1);
        if (S.pips) return;
        S.mv = 0; S.coins = 0;
        if (S.cheats >= 3) S.out = 1;
        else { S.seq++; F.go(5, { die: 0, prog: 0 }); }
      };
      const hers = () => {
        if (!S.pips) return;
        S.hers++; F.lost = true;
        if (S.hers >= 3) {                                   // three of hers take one of yours back
          S.hers = 0; S.flags = Math.floor(S.flags / 10) * 10 + Math.min(9, S.flags % 10 + 1);
          if (S.pips < 8) F.drop(-1);
          F.say('Tallyho', 'Three to me! So I shall simply TAKE ONE BACK.', '#ffd23d');
        }
      };
      const next = () => {
        F.turn = (F.turn ?? 0) + 1;                          // the three games take turns, two points at most each
        S.round = F.turn % 3; S.seq++; S.coins = 0; S.rp = 0; S.prog = 0; S.mx = S.mz = S.vx = S.vz = S.die = 0; F.lost = false; S.mv = 0; F.go(0);
      };
      const finale = S.st === 5 || S.st === 6;
      // bending her rules at the stand, when she is not looking
      if (!finale && S.st !== 4 && canCheat(F) && S.pips) {
        const cool = (F.cool = Math.max(0, (F.cool ?? 0) - dt));
        const hit = F.struck(...STAND, .7)[0];
        if (hit && cool <= 0) {
          F.cool = 5.5;
          if (watching(F)) { hers(); F.warn({ x: hit.x, z: hit.z, r: 2.2, time: 1, dmg: 10, color: '#ffe14d' }); F.say('Tallyho', 'I SAW THAT. Hands where my eye can see them!', '#ffd23d'); }
          else { S.cheats++; goblins(); if (S.pips) F.say('Tallyho', ['Wait. Was that there before?', 'That is... technically one of MY rules.', 'Hm! Hmmm!'][S.cheats % 3], '#ffd23d'); }
        }
      }
      if (!S.pips && !finale) return;
      if (S.st === 0) { if (S.stt > (S.seq ? 2.2 : 3)) F.go(1); }
      else if (S.st === 1) {
        let over = false;
        if (S.round === 0) {                                 // snatch: gather coins before her gloves slap them up
          if (coinsOn(F) < 2) deal(F, 4);
          for (const q of F.alive()) for (let i = 0; i < SPOTS.length; i++) if (digit(S.coins, i, 2) && hyp(q.x - coinAt(F, i)[0], q.z - coinAt(F, i)[1]) < 1.15) { S.coins = setDigit(S.coins, i, 2, 0); if (++S.prog >= 3) { S.prog = 0; goblins(); } }
          const slot = (spot, timer, delay) => {
            if (S.st !== 1) return;
            if (!S[spot]) {
              S[timer] += dt;
              if (S[timer] < delay) return;
              const free = SPOTS.map((_, i) => i).filter(i => digit(S.coins, i, 2) && i + 1 !== S.die && i + 1 !== S.vz);
              if (!free.length) return;
              const i = free[Math.floor(Math.random() * free.length)];
              S[spot] = i + 1; S[timer] = 0;
              const [x, z] = coinAt(F, i, 1.45), s = spot === 'die' ? -1 : 1;
              F.warn({ x: s * 11.8, z, dir: -s * HALF, len: 13.3 - s * x, width: 2.2, time: 1.45, dmg: 11, knock: 11, color: '#ff3a5a' });
            } else {
              S[timer] += dt;
              if (S[timer] >= 1.45) { const i = S[spot] - 1; if (digit(S.coins, i, 2)) { S.coins = setDigit(S.coins, i, 2, 0); if (++S.mz >= 2) { S.mz = 0; hers(); } } S[spot] = 0; S[timer] = 0; }
            }
          };
          slot('die', 'vx', gloveEvery(F)); slot('vz', 'mx', gloveEvery(F) * 1.5);
          over = S.stt > 17 || S.rp >= 2;
        } else if (S.round === 1) {                          // flick: bonk the marble into her pockets
          if (S.die > 0) { S.die -= dt; if (S.die <= 0) { S.die = 0; S.mx = 0; S.mz = 3; S.vx = S.vz = 0; F.flick = 2.6; } }
          else {
            if (!S.mx && !S.mz && !S.vx) { S.mz = 3; S.mx = .01; F.flick = 2.6; }
            const ridden = spinAt(F) - spinAt(F, S.t - dt);                // the marble rides the cloth too
            if (ridden) [S.mx, S.mz] = turn(S.mx, S.mz, ridden);
            for (const s of F.struck(S.mx, S.mz, .9, 1.7)) { const d = angle(S.mx - s.x, S.mz - s.z), f = s.face ?? d, a = d + wrap(f - d) * .4; S.vx = Math.sin(a) * 12.5; S.vz = Math.cos(a) * 12.5; F.touched = .4; }
            F.touched = Math.max(0, (F.touched ?? 0) - dt);
            // bodies stop it: stand in the way to block
            if (!F.touched) for (const q of F.alive()) { const dx = S.mx - q.x, dz = S.mz - q.z, d = hyp(dx, dz); if (d < 1.2 && d > .01) { const nx = dx / d, nz = dz / d, into = S.vx * nx + S.vz * nz; if (into < 0) { S.vx -= 1.6 * into * nx; S.vz -= 1.6 * into * nz; } S.mx = q.x + nx * 1.2; S.mz = q.z + nz * 1.2; } }
            const slow = Math.exp(-.75 * dt); S.vx *= slow; S.vz *= slow; S.mx += S.vx * dt; S.mz += S.vz * dt;
            if (Math.abs(S.mx) > 10.9) { S.mx = Math.sign(S.mx) * 10.9; S.vx *= -.8; }
            if (S.mz < -6.9 || S.mz > 11) { S.mz = clamp(S.mz, -6.9, 11); S.vz *= -.8; }
            // her keeper glove
            const gx = Math.sin(S.t * (.9 + ph * .12)) * 5.2;
            if (S.vz < 0 && Math.abs(S.mz + 4.6) < .8 && Math.abs(S.mx - gx) < 2.3) { S.vz = Math.abs(S.vz) * .8; S.vx += (S.mx - gx) * 2; }
            if (POCKETS.some(([x, z]) => hyp(S.mx - x, S.mz - z) < 1.75)) { S.die = 1.2; S.vx = S.vz = 0; goblins(); F.say('Tallyho', 'Beginner luck! That pocket has a hole in it!', '#ffd23d'); }
            else if (hyp(S.mx - OURS[0], S.mz - OURS[1]) < 1.7) { S.die = 1.2; S.vx = S.vz = 0; hers(); }
            if ((F.flick = (F.flick ?? 3) - dt) <= 0 && !S.die) {
              F.flick = 4;
              const dir = angle(OURS[0] - S.mx, OURS[1] - S.mz);
              F.warn({ x: S.mx, z: S.mz, dir, len: hyp(OURS[0] - S.mx, OURS[1] - S.mz), width: 1.8, time: 1.05, dmg: 10, color: '#ff8a3a' });
              F.launch = 1.05; F.dir = dir;
            }
            if (F.launch > 0 && (F.launch -= dt) <= 0 && !S.die) { const d = angle(OURS[0] - S.mx, OURS[1] - S.mz); S.vx = Math.sin(d) * 10; S.vz = Math.cos(d) * 10; F.touched = 0; }
          }
          over = S.stt > 22 || S.rp >= 2;
        } else {                                             // dice: stand on the colour she rolls
          const n = Math.floor(S.stt / 4.8), at = S.stt - n * 4.8;
          if (at < 1.4) { if (S.prog !== n * 10 + 1) { S.prog = n * 10 + 1; S.die = 1 + Math.floor(Math.random() * 4); } }
          else if (S.prog === n * 10 + 1 && S.die) { S.prog = n * 10 + 2; const [x, z] = quadAt(F, S.die - 1, 2.1); F.warn({ x, z, dir: x, len: z, r: 2.8, time: 2.1, dmg: 13, color: QCOL[S.die - 1], fx: 'safe' }); }
          else if (S.prog === n * 10 + 2 && at >= 3.5) {
            S.prog = n * 10 + 3;
            const [x, z] = quadAt(F, S.die - 1);
            F.alive().some(q => hyp(q.x - x, q.z - z) < 3) ? goblins() : hers();
          }
          over = S.stt > 14.3;
        }
        if (over && S.st === 1) { F.go(2); S.coins = 0; S.die = 0; }
      } else if (S.st === 2) {
        if (S.stt > 1.6) {
          if (S.rp === 0 && F.lost && S.out < 0) { S.hers = Math.min(5, S.hers); S.prog = 0; S.coins = 0; F.go(4); }
          else next();
        }
      } else if (S.st === 4) {                               // she is delighted; if everyone dances, she joins in
        const all = F.alive();
        S.prog = all.length && all.every(q => q.emote === 1) ? Math.min(3, S.prog + dt) : Math.max(0, S.prog - dt * .5);
        if (S.prog >= 2.4) {
          S.mv = 0;
          if (S.flags >= 100 || S.pips <= 4) { S.out = 2; S.pips = 0; }
          else { S.flags += 100; F.drop(4); F.say('Tallyho', 'WHEE! Oh. The game. Lose to me once more and we dance again!', '#ffd23d'); next(); }
        }
        else if (S.stt > 13) next();
      } else if (S.st === 5) {                               // the table flip
        if (S.stt > 4 * WAVE + .6) F.go(6);
      } else if (S.st === 6) {
        if (F.hit) { S.out = 0; F.go(7); }
      }
    }

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, b = F.b, st = S.st, stt = S.stt, dead = F.dead, intro = b.intro > 0 ? b.intro : 0, ph = phase(F), L = ctx.layers;
      // tiles: in place, rattling red, or flying
      const dummy = F.dummy ??= new THREE.Object3D();
      F.up ??= new Float32Array(30);
      const count = [0, 0];
      for (let k = 0; k < 30; k++) {
        const [x, z] = tileXZ(k), sh = dead ? 0 : shaking(F, k), shade = (k % 6 + Math.floor(k / 6)) % 2;
        if (F.changed('tile' + k, sh === 2)) L?.set?.('tile' + k, { on: sh !== 2 });
        F.up[k] += ((sh === 2 ? 1 : 0) - F.up[k]) * (dt ? Math.min(1, dt * (sh === 2 ? 5 : 9)) : 1);
        const u = F.up[k];
        dummy.position.set(x + (x < 0 ? -u : u) * 8 + (sh === 1 ? Math.sin(t * 47 + k) * .09 : 0), u * 7 + (sh === 1 ? Math.abs(Math.sin(t * 31 + k)) * .12 : 0) + (intro ? -ramp(intro, .7, 2.4) * (9 + (k % 7) * 2) : 0), z - u * 11);
        dummy.rotation.set(u * 5 + (sh === 1 ? Math.sin(t * 23 + k) * .02 : 0), 0, u * (k % 2 ? 3 : -3)); dummy.scale.setScalar(1 - u * .45); dummy.updateMatrix();
        P.tiles[shade].setMatrixAt(count[shade]++, dummy.matrix);
        P.tileRed[k].visible = sh === 1; P.tileRed[k].position.set(x, .08, z);
      }
      for (const im of P.tiles) im.instanceMatrix.needsUpdate = true;
      P.redMat.opacity = .45 + Math.sin(t * 16) * .25;
      if (st === 5 && !dead) { ctx.push?.(Math.sin(stt * 1.7) * 1.3, Math.abs(Math.sin(stt * 2.1)) * 1.1); if (dt && Math.random() < dt * 3) F.shake(.2); }
      // the spinning cloth: it drags this device's goblin round, and the tea service rides it
      const spinning = ph > 1 && !dead && !intro, th = spinAt(F), w = dt && spinning ? (th - spinAt(F, t - dt)) / dt : 0, me = ctx.me;
      P.cloth.visible = spinning && st !== 5 && st < 6; P.cloth.rotation.y = th;
      if (spinning && me && me.y > -.5 && [0, 1, 2, 5].includes(st)) {
        const dx = me.x, dz = me.z - 2, r = hyp(dx, dz) || 1, k = (st === 5 ? .5 : 1) * Math.min(1, 9.5 / r);
        ctx.push?.((w * dz + dx / r * w * w * r * 1.6) * k, (-w * dx + dz / r * w * w * r * 1.6) * k);
      }
      if (spinning) {
        if (F.once('spin')) { F.callout('SHE SPINS THE TABLECLOTH!'); F.shake(1); F.tone(120, 700, 1.4, 'sawtooth', .2); F.say('Tallyho', 'Shall we make it interesting? ROUND and ROUND!', '#ffd23d'); F.say('Nib', 'The cloth carries us! Walk against it, mind the teapot!', '#7dff8a'); }
        if (F.changed('way', Math.sign(Math.cos(t * TAU / 16)))) { F.callout('THE OTHER WAY!'); F.tone(700, 200, .7, 'square', .12); }
        if (dt && Math.random() < dt * 14) { const a = rand(0, TAU), [x, z] = turn(Math.sin(a) * 9.6, 2 + Math.cos(a) * 9.6, 0); F.emit(x, .3, z, ['#ffffff', '#ffd84a'], { n: 1, speed: .5, up: .3, g: 0, life: .4, size: .12 }); }
      }
      P.ware.forEach((g, i) => {
        const on = i < wares(F) && spinning && st !== 5 && st < 6;
        g.visible = on; if (!on) return;
        const [x, z] = wareAt(F, i);
        g.position.set(x, 0, z); g.rotation.y = th * 2 + i; g.rotation.z = Math.sin(t * 9 + i) * Math.abs(w) * .25;
        shove(x, z, 1.05);
        if (me && hyp(me.x - x, me.z - z) < 1.55 && Math.abs(w) > .12 && F.zap(10, x, z, 10)) F.status('dizzy', { dur: 2 });
      });
      // her body: breathing, leaning over the table, rearing up to flip it
      const flip = st === 5 && !dead, last = (st === 6 || st === 7) && !dead, dancing = st === 4 && S.prog > .5 || dead && S.out === 2;
      const happy = st === 4 || S.out === 2;
      P.root.position.y = intro ? -ramp(intro, .5, 2.6) * 17 : 0;
      P.body.position.set(dancing ? Math.sin(t * 4) * 1.4 : 0, Math.sin(t * 1.4) * .14 + (dancing ? Math.abs(Math.sin(t * 8)) * .8 : 0) + (flip ? 1.6 * ramp(stt, 0, 1) : 0), .2 + (last ? 6.6 * ramp(stt, 0, .7) : st === 1 && S.round === 0 ? .6 : 0));
      P.body.rotation.set(last ? .72 * ramp(stt, 0, .7) : flip ? -.14 : Math.sin(t * .7) * .02, 0, dancing ? Math.sin(t * 4) * .16 : flip ? Math.sin(t * 9) * .04 : 0);
      const look = watching(F) && canCheat(F) && !flip && !last;
      const target = F.nearest(0, -9);
      const lookX = target ? clamp((target.x - SEAT[0]) / 22, -.5, .5) : 0;
      P.head.rotation.set(last ? -.3 : look ? .14 : .05 + Math.sin(t * 1.1) * .03, look ? -.55 + Math.sin(t * 1.3) * .1 : lookX, dancing ? Math.sin(t * 8) * .24 : st === 2 ? Math.sin(t * 6) * .06 : Math.sin(t * .8) * .05);
      const blink = Math.sin(t * 2.7) > .97, cross = flip || st === 2 && S.rp > 0;
      for (const e of P.eyes) {
        const shut = blink || happy || st === 7;
        e.open.visible = e.pupil.visible = !shut; e.shut.visible = shut;
        e.pupil.position.set(look ? -.2 : lookX * .3, -.04, 0);
        e.brow.rotation.z = cross ? -e.s * .45 : happy ? e.s * .2 : e.s * .06; e.brow.position.y = .66 + (st === 2 && S.rp === 0 ? .16 : 0);
      }
      const shock = F.seen.pips !== undefined && (F.gaspT = F.changed('g', S.pips) ? 1 : Math.max(0, (F.gaspT ?? 0) - (dt ?? 0))) > 0;
      P.gasp.visible = shock || flip || last; P.mouth.visible = !P.gasp.visible; P.mouth.scale.y = happy ? 1.5 : 1;
      P.mono.visible = true; P.gleam.visible = look; P.gleam.scale.setScalar(.6 + Math.sin(t * 9) * .06);
      // the six gloves
      P.body.updateMatrixWorld(true);
      const gx = Math.sin(t * (.9 + ph * .12)) * 5.2;
      for (let i = 0; i < 6; i++) {
        const a = P.arms[i], s = a.s;
        let x = s * (5.4 + a.tier * 2.5), y = 1.4 + a.tier * 1.3 + Math.sin(t * 1.6 + i) * .35, z = -9.4 - a.tier * .9, rx = .25 - a.tier * .5, ry = -s * .25, rz = 0, fast = 9;
        if (st === 0) { if (a.tier === 2) { x = s * 3.4; y = 7.6; z = -8; rx = 0; } }
        if (st === 1 && S.round === 0 && a.tier === 0) {
          const n = s < 0 ? S.die : S.vz, at = s < 0 ? S.vx : S.mx;
          if (n) { const [sx, sz] = coinAt(F, n - 1, Math.max(0, 1.45 - at)), go = clamp((at - 1.1) / .35, 0, 1) ** 2; x = lerp(s * 12, sx, go); z = sz; y = .9 + (1 - go) * (.5 + Math.sin(t * 24) * .2); rx = 0; ry = -s * HALF; fast = 18; }
        }
        if (st === 1 && S.round === 1 && i === 0) { x = gx; y = 1; z = -5.1; rx = 0; ry = 0; fast = 20; }
        if (st === 1 && S.round === 1 && i === 1) { const w = F.host && F.launch > 0; x = w ? S.mx - Math.sin(F.dir) * (1.6 + F.launch) : x; z = w ? S.mz - Math.cos(F.dir) * (1.6 + F.launch) : z; y = w ? 1.1 : y; if (w) { ry = F.dir; rx = 0; } }
        if (st === 1 && S.round === 2 && i === 1) { const at = stt % 4.8; if (at < 1.4) { x = 2.2; y = 8 + Math.sin(t * 25) * .5; z = -6; rz = Math.sin(t * 25) * .4; fast = 16; } }
        if (dancing) { x = s * (5 + a.tier * 2) + Math.sin(t * 4 + i) * 1.2; y = 5 + a.tier * 2 + Math.sin(t * 8 + i * 1.3) * 1.8; z = -8; rx = -1; rz = s * Math.sin(t * 8) * .5; }
        else if (happy && a.tier === 1) { x = s * (.9 + Math.abs(Math.sin(t * 9)) * .7); y = 7; z = -9.4; ry = -s * 1.5; }
        if (flip) { const n = Math.floor(stt / WAVE), at = stt - n * WAVE, heave = ramp(at, .9, 1.7) * (1 - ramp(at, 2.3, 3)); x = s * (4 + a.tier * 3.2); y = -1.2 + heave * (6 + a.tier * 1.4) + Math.sin(t * 30 + i) * .12; z = -7.8 + a.tier * .3; rx = -.6 * heave; fast = 14; }
        if (last) { x = s * (3.4 + a.tier * 2.2); y = .7 + a.tier * .2; z = -7 + a.tier * .6; rx = .1; }
        const c = a.cur, q = dt ? 1 - Math.exp(-fast * dt) : 1;
        c.x += (x - c.x) * q; c.y += (y - c.y) * q; c.z += (z - c.z) * q;
        const sh = new THREE.Vector3(s * 2.3, 6.2 - a.tier * 1.3, -.2).applyMatrix4(P.body.matrixWorld);
        const ex = (sh.x + c.x) / 2 + s * (2.2 + a.tier * .4), ey = (sh.y + c.y) / 2 + .8 - a.tier * .7, ez = (sh.z + c.z) / 2 - .4;
        span(a.upper, sh.x, sh.y, sh.z, ex, ey, ez); span(a.fore, ex, ey, ez, c.x, c.y, c.z);
        a.hand.position.set(c.x, c.y, c.z); a.hand.rotation.set(rx, ry, rz, 'YXZ');
        a.upper.visible = a.fore.visible = a.hand.visible = !(intro > 2.4);
        if (i < 2) {
          const n = i === 0 ? S.die : S.vz;
          const on = st === 1 && S.round === 0 && !!n && !dead;
          if (F.changed('slap' + i, on)) { if (!on && F.seen['n' + i]) { const [sx, sz] = coinAt(F, F.seen['n' + i] - 1); F.tone(120, 50, .2, 'square', .14); F.emit(sx, .3, sz, ['#ffffff', GOLD], { n: 16, speed: 6, up: 2 }); F.shake(.15); } }
          if (on) F.seen['n' + i] = n;
          P.shadow[i].visible = on; if (on) F.at(P.shadow[i], ...coinAt(F, n - 1), 1.1, .09);
        }
      }
      // the pieces of each game
      const playing = (st === 0 || st === 1) && !dead && !intro;
      P.coins.forEach((c, i) => {
        const on = st === 1 && !!digit(S.coins, i, 2) && !dead;
        const [cx, cz] = coinAt(F, i);
        c.g.position.set(cx, 0, cz);
        if (F.changed('coin' + i, on) && !on && st === 1) { F.emit(cx, 1, cz, [GOLD, '#fff0a0'], { n: 16, speed: 4, up: 4 }); F.tone(990, 1480, .12, 'square', .1); }
        c.g.visible = on; c.c.rotation.y = t * 3 + i; c.c.position.y = .85 + Math.sin(t * 4 + i) * .14;
      });
      const marbling = playing && S.round === 1 && (st === 1 && !S.die);
      P.marble.visible = marbling;
      if (marbling) {
        const V = F.V; if (V.mx === undefined || hyp(V.mx - S.mx, V.mz - S.mz) > 4) { V.mx = S.mx; V.mz = S.mz; }
        const q = dt ? 1 - Math.exp(-25 * dt) : 1, px = V.mx, pz = V.mz; V.mx += (S.mx - V.mx) * q; V.mz += (S.mz - V.mz) * q;
        P.marble.position.set(V.mx, 0, V.mz); P.ball.rotation.x += (V.mz - pz) / .85; P.ball.rotation.z -= (V.mx - px) / .85;
      }
      if (F.changed('clack', Math.sign(S.vx) + ',' + Math.sign(S.vz)) && S.round === 1 && st === 1) F.tone(1600, 900, .06, 'square', .08);
      P.pockets.forEach(p => { p.visible = playing && S.round === 1; });
      P.quads.forEach((q, i) => {
        const on = playing && S.round === 2; q.g.visible = on;
        if (on) { const at = stt % 4.8, hot = st === 1 && at >= 1.4 && S.die === i + 1, [qx, qz] = quadAt(F, i); q.g.position.set(qx, 0, qz); q.g.rotation.y = th; q.mat.opacity = hot ? .45 + Math.sin(t * 10) * .2 : .1; }
      });
      const rolling = st === 1 && S.round === 2 && !dead;
      P.die.visible = rolling;
      if (rolling) {
        const n = Math.floor(stt / 4.8), at = stt - n * 4.8, k = clamp(at / 1.4, 0, 1);
        if (k < 1) { P.die.position.set(2.2 * (1 - k), 1.3 + Math.abs(Math.sin(k * 7)) * 5 * (1 - k), -6 + k * 5); P.die.rotation.set(k * 13, k * 9, k * 7); }
        else { P.die.position.set(0, 1.35, -1); const c = Math.max(0, S.die - 1); P.die.rotation.set(-.55, [0, Math.PI, -HALF, HALF][c] + Math.sin(t * 2) * .12, 0, 'XYZ'); }
        if (F.changed('landed', k >= 1) && k >= 1 && S.die) { F.tone(200, 90, .25, 'square', .2); F.shake(.35); F.float(0, 4.6, -1, QNAME[S.die - 1] + '!', QCOL[S.die - 1]); F.emit(0, .4, -1, [QCOL[S.die - 1], '#ffffff'], { n: 30, speed: 7, up: 4 }); }
      }
      P.sign.visible = (st === 0 || st === 4 || st === 1 && stt < 3) && !dead && !intro;
      if (P.sign.visible) { const n = st === 4 ? 3 : S.round; P.icons.forEach((m, i) => m.visible = i === n); P.sign.position.y = 6.4 + (st === 0 ? (1 - ramp(stt, 0, .5)) * 6 : 0); P.sign.rotation.z = Math.sin(t * 2) * .04; }
      P.beads.forEach((m, i) => { const on = i < S.hers; m.position.x = on ? .15 + i * .42 : -2.3 + i * .22; m.visible = true; });
      P.abacus.visible = !intro && !dead;
      // cheating and dancing
      const cheats = canCheat(F) && !dead && st !== 5 && st !== 6 && !intro;
      P.stand.visible = cheats;
      if (cheats) {
        P.joker.visible = F.has('joker_card'); P.loaded.visible = !F.has('joker_card');
        P.joker.rotation.y = t * 1.6; P.loaded.rotation.set(t, t * 1.3, 0);
        P.standRing.visible = !watching(F); P.standRing.scale.setScalar(1.3 + Math.sin(t * 6) * .1);
      }
      P.gramRing.visible = st === 4 && !dead; if (P.gramRing.visible) P.gramRing.scale.setScalar(2.2 + Math.sin(t * 8) * .25);
      if ((st === 4 || dead && S.out === 2) && dt && Math.random() < dt * 16) F.emit(10.2 + rand(-6, 1), rand(2, 6), 9.6 + rand(-6, 1), ['#ff90c0', '#8ae8ff', GOLD, '#ffffff'], { n: 1, speed: .4, up: 1.4, g: -.6, life: 1.6, size: .24 });
      if (st === 4 && (F.beat = (F.beat ?? 0) - (dt ?? 0)) <= 0) { F.beat = .28; const tune = [523, 659, 784, 659, 880, 784, 659, 587]; F.note = ((F.note ?? 0) + 1) % 8; F.tone(tune[F.note], tune[F.note], .2, 'triangle', .08); }
      // cues
      if (F.changed('st', st)) {
        if (st === 0) { F.tone(523, 1046, .4, 'triangle', .14); F.callout(['SNATCH!', 'FLICK!', 'ROLL THE DIE!'][S.round]); if (F.once('r' + S.round)) F.say('Nib', ['Grab the coins before her gloves do! Three coins, one point.', 'Bonk the marble into her gold pockets! Block our red one!', 'Stand on the colour she rolls!'][S.round], '#7dff8a'); }
        if (st === 1 && S.round === 2) F.tone(300, 900, 1.3, 'square', .1);
        if (st === 4) { F.callout('SHE WINS A ROUND!'); F.say('Tallyho', 'I WON! I actually won! Oh, I could just... dance!', '#ffd23d'); F.say('Nib', 'Now! EVERYBODY DANCE with her!', '#7dff8a'); }
        if (st === 5) { F.callout('TABLE FLIP!'); F.shake(1); ctx.flash?.('#ff3a5a'); F.tone(80, 600, 1.6, 'sawtooth', .24); F.say('Tallyho', 'No. No no no. I DO NOT LOSE. I FLIP!', '#ffd23d'); F.say('Nib', 'Get off the red tiles! Head for the middle!', '#7dff8a'); }
        if (st === 6) { F.callout('CHECKMATE HER!'); F.shake(.8); F.tone(200, 50, .7, 'square', .2); F.say('Nib', 'She has flopped onto the table! One last bonk!', '#7dff8a'); }
      }
      if (F.once('hello') && !intro) F.say('Tallyho', 'Welcome to my table. Eight points wins. I never lose.', '#ffd23d');
      if (!intro && st === 1 && S.seq >= 2 && canCheat(F) && F.once('cheatHint')) F.say('Nib', 'Pssst. Bonk that purple stand while her monocle looks away!', '#7dff8a');
    }

    const dummy = new THREE.Object3D();
    function death(F, t, dt) {
      const P = F.P, S = F.S, out = S.out;
      for (const s of P.shadow) s.visible = false;
      for (const m of [P.marble, P.die, P.sign, P.stand, P.abacus, ...P.pockets, ...P.coins.map(c => c.g), ...P.quads.map(q => q.g), ...P.tileRed]) m.visible = false;
      P.gramRing.visible = false; P.cloth.visible = false; for (const g of P.ware) g.visible = false;
      if (out === 2) {                                       // she joins you: a last dance, then she sits down to play fair
        P.gasp.visible = false; P.mouth.visible = true;
        P.body.position.z = .2 + ramp(t, .5, 2.5) * 3;
        if (F.changed('join', t > .2) && t > .2) { F.say('Tallyho', 'Nobody EVER asked me to play just for fun. Budge up!', '#ffd23d'); [523, 659, 784, 1046, 784, 1046].forEach((f, i) => F.tone(f, f, .3, 'triangle', .14, i * .18)); }
      } else if (out === 1) {                                // caught by her own rules: she folds up like a card
        P.gasp.visible = true; P.mouth.visible = false;
        const k = ramp(t, 1, 2.2);
        P.body.scale.set(1, 1 - k * .2, 1 - k * .9); P.body.rotation.x = -ramp(t, 2.2, 3) * 1.4; P.body.position.z = .2; P.body.position.y = -ramp(t, 2.2, 3.4) * 4;
        for (const a of P.arms) a.upper.visible = a.fore.visible = a.hand.visible = t < 1.4;
        if (F.changed('rule', t > .2) && t > .2) { F.say('Tallyho', 'But that is MY rule! You cannot use MY... oh. You did.', '#ffd23d'); F.tone(700, 200, 1, 'sawtooth', .18); }
      } else {                                               // beaten fair and square
        const k = ramp(t, 1.4, 2.4);
        P.body.scale.setScalar(1 - k * .95); P.body.position.y = k * 2;
        for (const a of P.arms) a.upper.visible = a.fore.visible = a.hand.visible = t < 1.4;
        if (F.changed('gg', t > .2) && t > .2) { F.say('Tallyho', 'Good... game. There. I said it. It tasted AWFUL.', '#ffd23d'); F.tone(500, 100, 1.2, 'sawtooth', .18); }
      }
      if (F.changed('pop', t > 1.5) && t > 1.5) { ctx.flash?.('#ffd890'); F.shake(1); F.tone(1046, 2092, .6, 'square', .14); for (let i = 0; i < 6; i++) F.ring(0, .1 + i * .08, -6, QCOL[i % 4], 4 + i * 2.6, .5 + i * .14); for (let i = 0; i < 8; i++) F.emit(rand(-7, 7), rand(4, 12), rand(-12, -5), [QCOL[i % 4], '#ffffff', GOLD], { n: 30, speed: 10, up: 7, life: 2, size: .28 }); }
      P.cards.visible = t > 1.5;
      if (t > 1.5) {
        const k = t - 1.5;
        P.fall.forEach((m, i) => {
          const drag = (1 - Math.exp(-k * 1.6)) / 1.6, y = m.y + m.vy * drag - 2.4 * k + (out === 1 ? 2 : 0);
          dummy.position.set(m.x + m.vx * drag + Math.sin(k * 3 + i) * .5, Math.max(.06 + (i % 5) * .01, y), m.z + m.vz * drag);
          dummy.rotation.set(y > .1 ? k * 4 + m.a : 0, m.a, y > .1 ? Math.sin(k * 3 + i) : 0); dummy.scale.set(m.s * .7, .06, m.s); dummy.updateMatrix(); P.cards.setMatrixAt(i, dummy.matrix);
        });
        P.cards.instanceMatrix.needsUpdate = true;
      }
    }

    return boss({
      name: 'Mistress Tallyho', title: 'She never loses. She renames it.', color: '#ffd23d', radius: 3, height: 12, pips: 8, final: true, outcomes: ['fair', 'cheat', 'teach'],
      keys: ['round', 'rp', 'hers', 'coins', 'prog', 'cheats', 'mx', 'mz', 'vx', 'vz', 'die', 'flags'], initial: {},
      cheer: ['A POINT!', 'TALLY THAT!', 'SHE IS SWEATING!', 'HALF WAY!', 'HER WIG SLIPS!', 'TWO TO GO!', 'ONE MORE POINT!'], finish: 'MATCH POINT WON!',
      at: [SEAT[0], 0, SEAT[1]], map, build, host, view, death,
      holding: F => F.S.st === 5 || F.S.st === 6,
      takeover(F) { F.turn = F.S.seq; F.lost = F.S.hers > 0; F.flick = 3; F.launch = 0; F.cool = 2; },
      free(F) { for (let k = 0; k < 30; k++) ctx.layers?.set?.('tile' + k, { on: true }); },
      weak: F => F.S.st !== 6 || F.S.stt < .7 ? null : { x: FACE[0], z: FACE[1], r: 2, height: 4 },
      pipAt: () => [0, 14.4, -9],
      cam: { dist: 15.5, pitch: .6, lift: 2.6 },
      camera: F => F.S.st === 5 ? { dist: 18.5, pitch: .74, lift: 1.4 } : { dist: 15.5, pitch: .6, lift: 2.6 },
      shot: { look: () => [0, 6, -10], near: 12, far: 30 },
      hud: F => F.S.st === 4 ? 'EVERYBODY DANCE!' : F.S.st === 5 ? 'Off the red tiles!' : F.S.st === 6 ? 'One last BONK!' : F.S.st === 0 ? ['Next: snatch the coins', 'Next: flick the marble', 'Next: roll the die'][F.S.round]
        : ['Coins ' + Math.round(F.S.prog) + '/3 for a point', 'Marble into the gold pockets', 'Stand on the rolled colour'][F.S.round] + (F.S.hers ? '  (her ' + F.S.hers + ')' : '')
    });
  })();

  /* =====================================================================
     5. LORD RICOCHET, the jousting toad with a racket
     Bonk his serves back. He returns two; your third return is a smash he cannot handle.
     ===================================================================== */
  const ricochet = (() => {
    const HOME = [0, -9.6], RACKET = 4.6, FLOP = [0, -2.8];
    const SKIN = '#5fae3a', SKIN_D = '#3d7a28', SKIN_L = '#8ed05a', BELLY = '#f4e4a8', STEEL = '#d8e4f4', STEEL_D = '#8a98b8', GOLD = '#ffc83d', GOLD_D = '#b07a18', RED = '#e0344a', BLUE = '#2a4aa8', INK = '#1a1020', WOOD = '#8a5030', WHITE = '#ffffff';
    const phase = F => F.stage();
    const flight = F => [1.15, 1.02, 1][phase(F) - 1] - F.S.rally * .05 + (F.S.miss >= 4 ? .35 : 0);
    const need = F => phase(F) === 1 ? 2 : 3;
    // a pocket-sized champion, then a four-armed one, then a ball with a face. The posts are for the ball
    const sizeOf = F => .72 + .36 * F.grow(2);
    const POSTS = [[-7.2, -3.6], [7.2, -3.6], [-7.2, 8.6], [7.2, 8.6]], COURT = { x: 9, z0: -5, z1: 10.8 };
    // high tide: the court gives way to three rafts that drift past each other
    const RAFT_Z = [-.8, 4.8, 10.4], raftX = (i, t) => 4.2 * Math.sin(t * .55 + i * 2.1), raftAt = z => z < 2 ? 0 : z < 7.6 ? 1 : 2;
    const BOUNCE = .6, BACK = .85;
    const unpack = v => [Math.floor(v / 1000) / 10 - 30, (v % 1000) / 10 - 30], pack = (x, z) => Math.round((x + 30) * 10) * 1000 + Math.round((z + 30) * 10);
    // where the ball is, from the numbers everybody has
    function ball(F, out) {
      const S = F.S;
      if (S.st === 1) {
        const u = S.stt / S.bT, dx = S.bx - S.sx, dz = S.bz - S.sz, L = hyp(dx, dz) || 1;
        if (u <= 1) {
          const bend = Math.sin(u * Math.PI) * S.cur;
          out[0] = S.sx + dx * u + dz / L * bend; out[2] = S.sz + dz * u - dx / L * bend; out[1] = u < .25 ? lerp(RACKET, 1.1, u / .25) : .75 + Math.abs(Math.sin((u - .25) / .75 * TAU)) * 1.1;
        } else {
          const v = (S.stt - S.bT) / BOUNCE;
          out[0] = S.bx + dx / L * v * 1.1; out[2] = S.bz + dz / L * v * 1.1; out[1] = .6 + Math.sin(Math.min(1, v) * Math.PI) * 1.5;
        }
        return true;
      }
      if (S.st === 2) {
        const u = clamp(S.stt / BACK, 0, 1);
        out[0] = lerp(S.sx, S.lx, u); out[2] = lerp(S.sz, S.lz + 2, u); out[1] = lerp(1.3, RACKET, u) + Math.sin(u * Math.PI) * 1.2;
        return true;
      }
      return false;
    }

    function map() {
      return {
        name: 'The Grand Court', line: 'Serve, return, and mind the lance.',
        theme: { sky: ['#2f6ac0', '#c4ecff'], fog: [40, 130], sun: '#fff6d0', light: [1.05, 1.04, .98], air: ['#fff6c0', '#ffffff'], abyss: { type: 'water', colors: ['#2a6a72', '#3a8a86', '#cff2e0'] } },
        floorY: -8,
        palette: { top: '#c07048', side: '#b8ac9a', under: '#6a6258', trim: '#f4efe0', pattern: 'sand' },
        skins: { raft: { top: '#b07c4c', side: '#7a4a2a', under: '#4a2c18', trim: '#f4e0a8', pattern: 'wood' } },
        pieces: [{ k: 'deck', id: 'court', dynamic: true, x: 0, y: 0, z: 3, w: 21, d: 19, thick: 1.4 }, ...RAFT_Z.map((z, i) => ({ k: 'deck', id: 'raft' + i, skin: 'raft', x: 0, y: 0, z, w: 12.5, d: 5.6, thick: .8, open: true, on: false }))],
        start: [0, 0, 7], checkpoints: [[0, 0, 7]], marks: { start: [0, 0, 7], boss: [0, 0, HOME[1]] }, zones: [],
        art(a) {
          const R = seeded(85);
          // the moat wall round the court
          a.box(0, -4.6, 3, 20.4, 6.6, 18.4, '#8a8274', 'brick');
          for (const s of [-1, 1]) for (let z = -5; z <= 11; z += 4) { a.box(s * 10.75, -3.4, z, .8, 5.2, 1.2, '#a89c88', 'stone'); a.box(s * 10.75, -.5, z, 1, .4, 1.4, '#e8e0cc', 'stone'); }
          // grandstands on pontoons, with awnings and pennants
          for (const s of [-1, 1]) {
            for (let tier = 0; tier < 3; tier++) { const x = s * (13.6 + tier * 1.9); a.box(x, -4.6 + tier * 1.3, 2, 1.9, 6.8, 20, tier % 2 ? '#8a5030' : '#9a5c38', 'wood'); a.box(x - s * .9, -1.15 + tier * 1.3 + .05, 2, .14, .16, 20.1, GOLD_D, 'metal'); }
            for (const z of [-8.6, -1.6, 5.4, 12.4]) {
              a.box(s * 19.2, 1, z, .4, 9, .4, '#e8e0cc', 'wood'); a.box(s * 19.2, 5.7, z, .7, .3, .7, GOLD, 'metal');
              a.box(s * 19.2, 6.5, z, .14, 1.4, .14, GOLD_D, 'metal'); a.box(s * 19.2 - s * .7, 6.8, z, 1.3, .7, .08, z % 2 ? RED : BLUE, 'cloth');
            }
            for (let i = 0; i < 14; i++) a.box(s * 17.4, 4.6 - (i % 2) * .08, -8.2 + i * 1.5, 4.2, .24, 1.5, i % 2 ? '#f4efe0' : (s < 0 ? RED : BLUE), 'cloth', 0, 0, -s * .16);
            for (let i = 0; i < 14; i++) a.box(s * 15.3, 3.86, -8.2 + i * 1.5, .1, .5, 1.1, i % 2 ? '#f4efe0' : (s < 0 ? RED : BLUE), 'cloth');
          }
          // his dais: a gatehouse of a throne
          a.box(0, -3.6, -10.4, 11, 7.2, 6.6, '#a89c88', 'brick'); a.box(0, .06, -10.4, 11.6, .34, 7, '#e8e0cc', 'stone'); a.box(0, .28, -10.4, 6, .14, 5.4, RED, 'cloth');
          for (const s of [-1, 1]) {
            a.box(s * 7.6, -1, -12.6, 3, 14, 3, '#d8ccb8', 'brick'); for (const y of [1.4, 4.4]) a.box(s * 7.6, y, -11.05, .7, 1.4, .14, '#2a2438', 'plain');
            a.box(s * 7.6, 6.2, -12.6, 3.7, .5, 3.7, '#e8e0cc', 'stone'); for (const [x, z] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) a.box(s * 7.6 + x, 6.9, -12.6 + z, .8, .9, .8, '#d8ccb8', 'stone');
            for (let k = 0; k < 4; k++) a.box(s * 7.6, 6.9 + k * .65, -12.6, 2.6 - k * .65, .66, 2.6 - k * .65, s < 0 ? RED : BLUE, 'roof');
            a.box(s * 7.6, 10.1, -12.6, .14, 1.8, .14, GOLD_D, 'metal'); a.box(s * 7.6 + .8, 10.6, -12.6, 1.5, .8, .08, GOLD, 'cloth');
            a.box(s * 7.6, 3.2, -11, 1.7, 2.6, .12, s < 0 ? BLUE : RED, 'cloth'); a.glow(s * 7.6, 3.5, -10.9, .7, .7, .04, GOLD, 0, 0, .785);
          }
          // meadows, tents and a castle across the water
          for (let i = 0; i < 12; i++) {
            const s = i % 2 ? 1 : -1, x = s * (27 + R() * 20), z = -44 + R() * 56, r = 4 + R() * 5;
            a.far(x, -7.4, z, r * 2, 1.6, r * 1.6, '#6ab04a', 'leaf'); a.far(x, -6.4, z, r * 1.4, .8, r, '#7ec455', 'leaf');
            if (i % 3 === 0) { for (let k = 0; k < 4; k++) a.far(x, -5.4 + k * .9, z, 4.2 - k, .95, 4.2 - k, k % 2 ? '#f4efe0' : RED, 'cloth'); a.far(x, -1.3, z, .2, 1.6, .2, GOLD_D, 'metal'); }
            else { a.far(x, -4.4, z, .8, 3.4, .8, '#7a4a2a', 'bark'); for (let k = 0; k < 3; k++) a.far(x, -2 + k * 1.2, z, 3.6 - k, 1.4, 3.6 - k, k % 2 ? '#3f8a3a' : '#4a9a40', 'leaf'); }
          }
          for (const [x, h] of [[-13, 15], [-7, 11], [0, 19], [7, 12], [13, 16]]) { a.far(x, -8 + h / 2, -46, 4.6, h, 4.6, '#c8c0d0', 'brick'); for (let k = 0; k < 4; k++) a.far(x, -8 + h + .5 + k * 1.1, -46, 5.4 - k * 1.3, 1.15, 5.4 - k * 1.3, '#4a6ac0', 'roof'); a.glow(x, -8 + h - 3, -43.6, .9, 1.6, .06, '#ffe8a0'); }
          a.far(0, -4.5, -46.5, 30, 8, 3, '#b8b0c4', 'brick');
          a.group(22, 20, -44, (b, l) => blob(l, 0, 0, 0, 3.4, 3.4, .5, '#fff6c0', 'plain', 8));
          for (const [x, y, z, s, n] of [[-26, 14, -36, 3, 4], [16, 17, -40, 2.4, 9], [34, 9, -24, 2.6, 6]]) { const rr = seeded(n); for (let i = 0; i < 5; i++) blob(farB(a), x + (i - 2) * s, y + (i % 2) * s * .3, z + rr() * 2, s * .9, s * .6, s * .7, '#ffffff', 'snow', 4); }
          a.sparkle(0, 6, 2, 13, ['#ffffff', '#fff0a0'], 1.6, -.5);
        }
      };
    }

    function frog(b, l, x, y, z, c, face) {
      b.box(x, y + .42, z, .9, .7, .9, c, 'scale'); b.box(x, y + .94, z, 1.04, .42, .86, c, 'scale'); b.box(x + face * .46, y + .36, z, .08, .5, .62, BELLY);
      for (const s of [-1, 1]) { b.box(x + face * .18, y + 1.3, z + s * .32, .4, .4, .4, c, 'scale'); l.box(x + face * .4, y + 1.34, z + s * .32, .04, .22, .22, WHITE); l.box(x + face * .43, y + 1.34, z + s * .32, .04, .1, .1, INK); }
      b.box(x + face * .53, y + .88, z, .04, .08, .6, INK);
    }

    function build(F) {
      const P = F.P = {};
      // the crowd, two banks of frogs who bounce when you score
      P.crowd = [-1, 1].map(s => {
        const rows = [0, 1].map(r => {
          const g = group(F.root);
          model(g, (b, l) => {
            const R = seeded(s * 7 + r * 13 + 20), cols = ['#6ac84a', '#4aa85a', '#9ad84a', '#e8a83a', '#5ac8a8', '#c86ab0'];
            for (let tier = 0; tier < 3; tier++) for (let i = 0; i < 12; i++) if ((i + tier) % 2 === r) frog(b, l, s * (13.6 + tier * 1.9), -1.2 + tier * 1.3, -6.6 + i * 1.55 + R() * .3, cols[Math.floor(R() * cols.length)], -s);
          }, { dense: .7, shadow: false });
          return g;
        });
        return { rows, s };
      });
      const root = P.root = group(F.root, HOME[0], .3, HOME[1]); root.scale.setScalar(1.22);
      const body = P.body = group(root, 0, 0, 0);
      // the chalk of the court (the tide takes it)
      P.lines = model(F.root, b => {
        const line = (x, z, w, d) => b.box(x, .012, z, w, .012, d, '#fbf6e8', 'plain');
        for (const x of [-9.2, 9.2]) line(x, 3, .22, 17.6);
        for (const z of [-5.7, 11.7]) line(0, z, 18.6, .22);
        for (const z of [-1, 7]) line(0, z, 14, .16);
        for (const x of [-7, 7]) line(x, 3, .16, 17.6);
        line(0, 3, .16, 8);
        for (const x of [-10.2, 10.2]) b.box(x, .008, 3, .5, .012, 18.8, '#5a9a44', 'leaf');
      }, { shadow: false });
      // the moat coming up over the court
      P.tide = group(F.root, 0, -7, 3); P.tide.visible = false;
      F.mesh(P.tide, F.geo.box, F.soft('#1f7686', .9, false)).scale.set(30, .1, 25);
      model(P.tide, (b, l) => { const R = seeded(5); for (let i = 0; i < 90; i++) l.box(-14 + R() * 28, .07, -11 + R() * 22, .5 + R() * 1.1, .02, .1, R() > .6 ? '#e8fff8' : '#6ac8c0', 'plain', 0, R() * .4 - .2, 0); }, { shadow: false });
      // the great toad in his armour
      model(body, (b, l) => {
        blob(b, 0, 2.3, -.2, 2.9, 2.2, 2.2, SKIN, 'scale', 8); blob(b, 0, 2, .75, 2.3, 1.75, 1.45, BELLY, 'snow', 6);
        b.box(0, 3.1, 2.05, 3, 1.7, .4, STEEL, 'metal'); b.box(0, 2.2, 2.12, 2.4, .7, .34, STEEL_D, 'metal'); b.box(0, 3.98, 2, 3.3, .28, .5, GOLD, 'metal');
        b.box(0, 3.1, 2.3, .9, .9, .16, GOLD, 'metal', 0, 0, .785); l.box(0, 3.1, 2.42, .4, .4, .05, '#fff27a', 'plain', 0, 0, .785);
        for (const s of [-1, 1]) {
          b.box(s * 1.2, 3.1, 2.28, .14, 1.4, .06, GOLD_D, 'metal'); blob(b, s * 2.75, 3.55, .1, 1.05, .8, 1.05, STEEL, 'metal', 4); b.box(s * 2.75, 4.34, .1, .34, .6, .34, GOLD, 'metal', 0, 0, -s * .3);
          for (const [x, y, z] of [[2.6, 2.6, -.9], [2.1, 3.6, -1.3], [2.75, 1.7, .4], [1.3, 4.2, -.9]]) { b.box(s * x, y, z, .42, .42, .42, SKIN_D, 'scale'); b.box(s * x * 1.02, y + .06, z, .18, .18, .46, SKIN_L); }
        }
        // cape
        b.box(0, 2.6, -2.35, 4.4, 3.8, .3, BLUE, 'cloth', .14); for (let k = -2; k <= 2; k++) b.box(k * .95, .75, -2.66, .9, .9 + (k & 1) * .4, .26, BLUE, 'cloth'); b.box(0, 4.55, -2.05, 4.6, .34, .5, GOLD_D, 'metal');
      }, { see: true });
      const head = P.head = group(body, 0, 4.55, .5);
      model(head, (b, l) => {
        blob(b, 0, .65, 0, 2.3, 1.15, 1.7, SKIN, 'scale', 6); b.box(0, .2, 1.45, 4.1, .34, .7, SKIN_L, 'scale');
        for (const s of [-1, 1]) { blob(b, s * 1.35, 1.75, .25, .86, .82, .8, SKIN, 'scale', 5); b.box(s * .42, .92, 1.74, .16, .2, .1, INK); b.box(s * 2.05, .2, .5, .5, .5, .5, SKIN_D, 'scale'); }
        // helmet and plume
        b.box(0, 1.95, -.25, 1.9, .9, 1.9, STEEL, 'metal'); b.box(0, 2.5, -.25, 1.4, .34, 1.4, STEEL, 'metal'); b.box(0, 1.6, -.25, 2.2, .26, 2.2, GOLD, 'metal'); b.box(0, 2.1, .74, .24, .9, .16, GOLD_D, 'metal');
        for (let i = 0; i < 8; i++) b.box(0, 2.9 + Math.sin(i / 7 * Math.PI) * 1.1 - i * .05, .5 - i * .36, .42 - i * .015, .66 - i * .03, .5, i % 2 ? RED : '#ff6a7a', 'fur', -i * .14);
      }, { see: true });
      P.eyes = [-1, 1].map(s => {
        const e = group(head, s * 1.35, 1.8, 1.03);
        model(e, (b, l) => { l.box(0, 0, 0, .96, .96, .1, '#ffe14d'); }, { shadow: false });
        const pupil = model(e, (b, l) => { l.box(0, 0, .08, .6, .22, .06, INK); l.box(.14, .14, .1, .14, .14, .03, WHITE); }, { shadow: false });
        const lid = group(e, 0, .52, .12); model(lid, b => { b.box(0, -.5, 0, 1.08, 1, .16, SKIN_D, 'scale'); }, { shadow: false });
        return { e, pupil, lid };
      });
      P.jaw = group(head, 0, .05, -.2);
      model(P.jaw, (b, l) => { b.box(0, -.34, .95, 3.9, .56, 2, SKIN, 'scale'); b.box(0, -.6, .9, 3.2, .3, 1.7, BELLY, 'snow'); b.box(0, -.05, .9, 3.5, .1, 1.7, '#8a1a3a'); l.box(0, .01, 1.2, 1, .06, .9, '#ff6a8a'); }, { see: true });
      P.sac = model(body, (b, l) => { blob(b, 0, 0, 0, 1.3, .8, .8, BELLY, 'snow', 4); }, { y: 3.9, z: 1.9, see: true });
      // arms; the right one carries the racket-lance, the left a buckler
      P.arms = [-1, 1].map(s => {
        const sh = group(body, s * 2.75, 3.3, .4);
        model(sh, b => { limb(b, [0, 0, 0], [s * .55, -.7, .7], 1.05, .85, SKIN, 'scale', 3); b.box(s * .6, -.8, .78, 1.06, .6, 1.06, STEEL_D, 'metal', .5); }, { see: true });
        const fore = group(sh, s * .6, -.8, .8);
        model(fore, b => { limb(b, [0, 0, 0], [0, .1, 1.1], .8, .7, SKIN, 'scale', 3); b.box(0, .1, 1.25, .9, .8, .7, STEEL, 'metal'); for (let k = -1; k <= 1; k++) b.box(k * .28, .1, 1.72, .22, .3, .3, SKIN_L, 'scale'); }, { see: true });
        return { s, sh, fore };
      });
      const lance = P.lance = group(P.arms[1].fore, 0, .15, 1.35);
      model(lance, (b, l) => {
        b.box(0, 1.1, 0, .3, 3.4, .3, WOOD, 'wood'); for (let k = 0; k < 5; k++) b.box(0, -.2 + k * .22, 0, .4, .1, .4, RED, 'cloth'); b.box(0, -.75, 0, .5, .4, .5, GOLD, 'metal');
        for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; b.box(Math.sin(a) * 1.3, 4.35 + Math.cos(a) * 1.6, 0, .34, .26, .34, i % 2 ? GOLD : GOLD_D, 'metal', 0, 0, -Math.atan2(Math.sin(a) * 1.6, Math.cos(a) * 1.3)); }
        for (let k = -3; k <= 3; k++) { l.box(k * .34, 4.35, 0, .05, 3 * Math.sqrt(1 - (k / 4) ** 2), .05, '#fff8e0'); }
        for (let k = -4; k <= 4; k++) l.box(0, 4.35 + k * .34, 0, 2.5 * Math.sqrt(1 - (k / 5) ** 2), .05, .05, '#fff8e0');
        b.box(0, 2.72, 0, .9, .34, .4, GOLD_D, 'metal');
      }, { see: true });
      model(P.arms[0].fore, (b, l) => { b.box(-.2, .1, 1.8, 2, 2, .3, BLUE, 'cloth'); for (const e of [-1, 1]) { b.box(-.2 + e * 1.05, .1, 1.82, .18, 2.2, .36, GOLD, 'metal'); b.box(-.2, .1 + e * 1.05, 1.82, 2.2, .18, .36, GOLD, 'metal'); } l.box(-.2, .1, 2, .7, .7, .06, '#fff27a'); l.box(-.2, .1, 2, .5, .94, .04, '#fff27a'); }, { see: true });
      P.legs = [-1, 1].map(s => {
        const g = group(body, s * 2.2, 1.3, -.2);
        model(g, b => { blob(b, s * .5, 0, -.3, 1.15, 1.05, 1.5, SKIN_D, 'scale', 4); limb(b, [s * .9, -.3, .5], [s * 1.1, -1.05, 1.3], .8, .6, SKIN, 'scale', 3); b.box(s * 1.2, -1.2, 1.8, 1.5, .24, 1.1, SKIN_D, 'scale', 0, s * .35); for (let k = -1; k <= 1; k++) b.box(s * 1.2 + k * .5, -1.2, 2.45, .28, .2, .5, SKIN_L, 'scale', 0, s * .35 + k * .3); b.box(s * .6, -.1, .9, 1.1, .7, .3, STEEL_D, 'metal'); }, { see: true });
        return { g, s };
      });
      // second pair of rackets, grown for the second set
      P.extra = [-1, 1].map(s => {
        const sh = group(body, s * 2.4, 4.5, -.4);
        model(sh, b => { limb(b, [0, 0, 0], [s * 1.7, .7, .4], .9, .65, SKIN_D, 'scale', 4); b.box(s * 1.9, .9, .5, .7, .7, .7, STEEL, 'metal'); }, { see: true });
        const bat = group(sh, s * 2, 1, .6);
        model(bat, (b, l) => { b.box(0, .7, 0, .24, 1.6, .24, WOOD, 'wood'); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; b.box(Math.sin(a) * .9, 2.45 + Math.cos(a) * 1.1, 0, .3, .24, .3, i % 2 ? RED : GOLD, 'metal', 0, 0, -a); } for (let k = -2; k <= 2; k++) { l.box(k * .3, 2.45, 0, .05, 2, .05, '#fff8e0'); l.box(0, 2.45 + k * .34, 0, 1.6, .05, .05, '#fff8e0'); } }, { see: true });
        sh.visible = false;
        return { s, sh, bat };
      });
      // the last set: he swallows the lot and becomes the ball
      const big = P.big = group(F.root); big.visible = false;
      P.roller = group(big, 0, 1.7, 0);
      model(P.roller, (b, l) => {
        blob(b, 0, 0, 0, 1.6, 1.6, 1.6, SKIN, 'scale', 9);
        for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; b.box(Math.sin(a) * 1.66, 0, Math.cos(a) * 1.66, .5, .42, .5, k % 2 ? RED : '#fffbe0', 'cloth', 0, a, 0); b.box(0, Math.sin(a) * 1.66, Math.cos(a) * 1.66, .42, .42, .42, STEEL, 'metal', -a, 0, 0); }
        for (const s of [-1, 1]) { blob(b, s * .8, 1.3, 1.1, .68, .68, .6, SKIN_L, 'scale', 4); l.box(s * .8, 1.36, 1.76, .78, .78, .05, '#ffe14d'); l.box(s * .8, 1.36, 1.81, .52, .2, .04, INK); }
        b.box(0, .12, 1.66, 2.3, .5, .2, '#8a1a3a'); for (const x of [-.8, 0, .8]) b.box(x, .28, 1.78, .34, .3, .1, '#ffffff', 'bone');
        for (let k = -1; k <= 1; k++) b.box(k * .4, 1.85 - Math.abs(k) * .12, 0, .26, .6, .26, GOLD, 'metal', 0, 0, -k * .3);
      }, { see: true });
      P.posts = POSTS.map(([x, z]) => {
        const g = group(F.root, x, -4, z); g.visible = false;
        model(g, (b, l) => { for (let k = 0; k < 4; k++) b.box(0, .25 + k * .42, 0, 1.3 - k * .08, .42, 1.3 - k * .08, k % 2 ? '#f4efe0' : RED, 'metal', 0, k * .4, 0); b.box(0, 1.95, 0, 1.5, .3, 1.5, GOLD, 'metal', 0, .785, 0); l.box(0, 2.32, 0, .6, .5, .6, '#fff27a', 'plain', 0, .785, 0); }, { see: true });
        const ring = F.cue('#ffe14d', 1.5, g); ring.position.y = .1;
        return { g, ring };
      });
      // the ball, its landing ring and timing ring
      const orb = P.ball = group(F.root);
      const spin = P.spin = group(orb);
      model(spin, (b, l) => { blob(l, 0, 0, 0, .46, .46, .46, '#fffbe0', 'plain', 5); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; l.box(Math.sin(a) * .47, Math.cos(a) * .47, Math.sin(a * 2) * .2, .2, .2, .2, RED, 'plain', 0, 0, -a); } });
      P.halo = F.mesh(orb, F.geo.disc, F.soft('#ffe890', .4), 0, 0, 0); P.halo.scale.setScalar(.95);
      P.land = F.cue('#ffe14d', 1.4); P.time = F.cue('#ffffff', 3); P.time.userData.fill.visible = false;
      P.fake = F.cue('#ffe14d', 1.4);
      P.shade = F.mesh(F.root, F.geo.disc, F.soft('#000000', .4, false), 0, .03, 0); P.shade.rotation.x = -HALF;
      // a tiny crowned toad for the very end
      P.tiny = group(F.root); P.tiny.visible = false;
      model(P.tiny, (b, l) => { frog(b, l, 0, 0, 0, SKIN, 1); for (let k = -1; k <= 1; k++) b.box(0, 1.75 - Math.abs(k) * .08, k * .22, .5, .36 - Math.abs(k) * .08, .16, GOLD, 'metal'); });
      P.tiny.rotation.y = -HALF;
    }

    function aimAt(F, q) {
      const S = F.S;
      S.bz = clamp((q?.z ?? 4) + rand(-1, 1.3), -3, 10.8);
      // at high tide it has to come down on a raft, wherever that raft will be by then
      const rx = phase(F) > 1 ? raftX(raftAt(S.bz), S.t + flight(F)) : 0;
      S.bx = clamp((q?.x ?? 0) + rand(-1.3, 1.3), Math.max(-9.4, rx - 5.4), Math.min(9.4, rx + 5.4));
    }
    function serve(F) {
      const S = F.S, ph = phase(F), list = F.alive();
      S.seq++;
      aimAt(F, list[(S.seq + S.rally) % Math.max(1, list.length)]);
      S.sx = S.lx; S.sz = S.lz + 2; S.bT = flight(F); S.cur = ph >= 2 ? (Math.random() < .5 ? -1 : 1) * rand(1.6, 3) * (ph === 3 && S.rally > 0 ? .5 : 1) : 0;
      S.deco = ph === 3 && S.miss < 2 ? pack(clamp(-S.bx + rand(-2, 2), -8, 8), clamp(S.bz + rand(-3, 3), -3, 10)) : 0;
      F.go(1);
      // and while you watch the ball, he lobs spares at your feet
      lob(F, ph, 1.5);
    }
    function lob(F, n, time) {
      const list = F.alive();
      const S = F.S, rally = S.st === 1;
      for (let i = 0; i < Math.min(2, n) && list.length; i++) {
        const q = list[(S.seq + i) % list.length];
        let x = clamp(q.x + (i ? rand(-4, 4) : 0), -9.5, 9.5), z = clamp(q.z + (i ? rand(-3, 3) : 0), -5, 11);
        // never where the rally ball has to be met: these are what you must not step in on the way
        if (rally && hyp(x - S.bx, z - S.bz) < 4.2) x = S.bx + (S.bx > 0 ? -4.4 : 4.4);
        F.warn({ x, z, r: 1.6, time: time + i * .25, dmg: 11, knock: 9, color: '#ff8a3a' });
      }
    }
    function morph(F) {
      const S = F.S;
      S.rally = 0; S.posts = 0;
      if (phase(F) === 3) { S.lx = 0; S.lz = -3; F.go(8); } else { S.lx = HOME[0]; S.lz = HOME[1]; F.go(0); }
      F.volleys = 0;
    }
    // the ball set: he rolls at you; knock him into the posts
    function hostBall(F, dt) {
      const S = F.S;
      const bounce = () => {
        if (Math.abs(S.lx) > COURT.x) { S.lx = Math.sign(S.lx) * COURT.x; S.vx *= -1; }
        if (S.lz < COURT.z0 || S.lz > COURT.z1) { S.lz = clamp(S.lz, COURT.z0, COURT.z1); S.vz *= -1; }
      };
      const whacked = () => {
        const sw = F.struck(S.lx, S.lz, 1.6, 1.9)[0];
        if (!sw) return false;
        let a = angle(S.lx - sw.x, S.lz - sw.z), best = null;
        for (const [px, pz] of POSTS) { const off = Math.abs(wrap(angle(px - S.lx, pz - S.lz) - a)); if (off < (S.miss >= 3 ? 1.6 : .85) && (!best || off < best[0])) best = [off, angle(px - S.lx, pz - S.lz)]; }
        if (best) a = best[1];
        S.vx = r2(Math.sin(a) * 16); S.vz = r2(Math.cos(a) * 16); F.go(9); return true;
      };
      if (S.st === 8) {                                       // rev, then roll
        if (S.stt < .9) {
          const q = F.nearest(S.lx, S.lz);
          if (q && S.stt < .5) { S.sx = q.x; S.sz = q.z; S.cur = 0; }
          else if (!S.cur) { S.cur = 1; const a = angle(S.sx - S.lx, S.sz - S.lz); S.vx = r2(Math.sin(a) * 12.5); S.vz = r2(Math.cos(a) * 12.5); F.warn({ x: S.lx, z: S.lz, dir: a, len: 11, width: 3.2, time: .9 - S.stt + .1, dmg: 0, color: '#8aff5a' }); }
        } else { S.lx += S.vx * dt; S.lz += S.vz * dt; bounce(); }
        if (whacked()) return;
        if (S.stt > 2.5) { F.go(8); S.cur = 0; if ((S.seq = (S.seq + 1) % 9999) % 2 === 0) lob(F, 2, 1.3); }
      } else if (S.st === 9) {                                // flying off your bat
        S.lx += S.vx * dt; S.lz += S.vz * dt;
        if (POSTS.some(([px, pz]) => hyp(S.lx - px, S.lz - pz) < 2.3)) {
          S.posts++; S.vx = r2(-S.vx * .4); S.vz = r2(-S.vz * .4);
          if (S.posts >= 2) { S.posts = 0; F.open(4); } else { F.go(8); S.cur = 0; }
        } else {
          bounce();
          if (S.stt > 1.2) { S.miss = Math.min(9, S.miss + 1); F.go(8); S.cur = 0; }
        }
      } else if (S.st === 4) {                                // flat and dizzy
        if (F.combo(3)) { F.go(8); S.cur = 0; }
        else if (S.stt > (S.miss >= 4 ? 6 : 3.6)) { if (!S.hits) S.miss++; F.go(8); S.cur = 0; }
      } else { F.go(8); S.cur = 0; }
    }
    function host(F, dt) {
      const S = F.S, ph = phase(F), P = F.tmp ??= [0, 0, 0];
      if (ph === 3) return hostBall(F, dt);
      // small and springy: he hops about his dais between shots
      const resting = () => { const hx = Math.sin(S.seq * 2.3) * 4.2; S.lx += (hx - S.lx) * Math.min(1, dt * 5); S.lz += (HOME[1] - S.lz) * Math.min(1, dt * 3); };
      if (S.st === 0) {
        resting();
        if (S.stt > (S.seq ? .65 : 2) && F.alive().length) {
          if (S.seq && (F.volleys = (F.volleys ?? 0) + 1) >= 2) {                  // every other volley, a joust
            F.volleys = 0; S.lx = clamp(F.alive()[S.seq % F.alive().length].x, -7.5, 7.5);
            F.go(6); F.second = 0; F.warn({ x: S.lx, z: -5.5, dir: 0, len: 19, width: 4.4, time: 1.5, dmg: 17, knock: 14, color: RED });
          } else { S.rally = 0; serve(F); }
        }
      } else if (S.st === 1) {
        resting();
        ball(F, P);
        const reach = S.miss >= 4 ? 2.4 : 1.75, hit = P[1] < 3 && F.struck(P[0], P[2], .55, reach)[0];
        if (hit && S.stt > S.bT * .55) {
          S.sx = P[0]; S.sz = P[2]; S.rally++; F.go(2);
        } else if (S.stt > S.bT + BOUNCE) {
          if (F.host) ctx.blast({ x: P[0], y: 0, z: P[2], r: 2.4, dmg: Math.round(14 * HARD), knock: 12 });
          S.bx = P[0]; S.bz = P[2];
          S.miss = Math.min(9, S.miss + 1); S.rally = 0; F.go(7);
        }
      } else if (S.st === 2) {
        if (S.stt >= BACK) {
          if (S.rally >= need(F)) { S.rally = 0; F.go(3); }
          else serve(F);
        }
      } else if (S.st === 3) {                               // smashed off his dais
        if (S.stt > 1) { if (S.pips) F.open(4); else F.go(5); }
      } else if (S.st === 4) {
        if (F.combo(3)) F.go(5);
        else if (S.stt > (S.miss >= 4 ? 6 : 3.4)) F.go(5);
      } else if (S.st === 5) {
        if (S.stt > 1.3) { S.miss = 0; F.go(0); }
      } else if (S.st === 6) {
        // at the end, a second lance down the other side
        if (ph === 2 && !F.second && S.stt > .9) { F.second = 1; F.warn({ x: clamp(-S.lx || 5, -7.5, 7.5), z: -5.5, dir: 0, len: 19, width: 4.4, time: 1.4, dmg: 17, knock: 14, color: '#ff8a3a' }); }
        if (S.stt > 2.9) { F.volleys = 0; S.rally = 0; F.go(0); }
      } else if (S.stt > 1.3) F.go(0);
    }

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, b = F.b, st = S.st, stt = S.stt, dead = F.dead, intro = b.intro > 0 ? b.intro : 0, ph = phase(F), V = F.V;
      const bp = F.bp ??= [0, 0, 0], flying = !dead && !intro && ball(F, bp);
      // where he stands: on the dais, charging down the lance lane, or flat on his back
      let x = S.lx, z = S.lz, y = .3, roll = 0, pitch = 0, yaw = 0;
      if (intro) { const k = ramp(intro, .5, 2.8); y += k * 16; yaw = k * 7; }
      if (st === 6 && !dead) {
        const go = clamp((stt - 1.55) / .5, 0, 1), back = ramp(stt, 2.2, 2.9);
        z = lerp(lerp(HOME[1], 8, go * go), HOME[1], back); y += Math.sin(back * Math.PI) * 5 - (go > 0 && back === 0 ? .2 : 0); pitch = stt < 1.55 ? -ramp(stt, 0, 1.2) * .12 : .3 * (1 - back);
      }
      const sz = sizeOf(F), g2 = F.grow(2), g3 = F.grow(3), ballForm = g3 > .5, changing = S.mo > 0 && !dead;
      if (changing) { y += Math.sin(clamp(1 - S.mo / 2.8, 0, 1) * Math.PI) * 4; yaw += ease(1 - S.mo / 2.8) * TAU * 3; }
      if (st === 3) { const k = clamp(stt / 1, 0, 1); x = lerp(S.lx, FLOP[0], k); z = lerp(S.lz, FLOP[1] - 2.4, k); y = .3 + Math.sin(k * Math.PI) * 5 + k * 1.2; pitch = -k * HALF - Math.sin(k * Math.PI) * 2; }
      if (st === 4) { x = FLOP[0]; z = FLOP[1] - 2.4; y = 1.5; pitch = -HALF; roll = Math.sin(t * 7) * .12; }
      if (st === 5 && S.pips) { const k = clamp(stt / 1.3, 0, 1); x = lerp(FLOP[0], HOME[0], k); z = lerp(FLOP[1] - 2.4, HOME[1], k); y = lerp(1.5, .3, k) + Math.sin(k * Math.PI) * 6; pitch = -HALF * (1 - ramp(stt, 0, .6)); }
      if (ballForm) {
        V.bx3 ??= x; V.bz3 ??= S.lz;
        const q = dt ? 1 - Math.exp(-22 * dt) : 1;
        V.bx3 += (S.lx - V.bx3) * q; V.bz3 += (S.lz - V.bz3) * q; x = V.bx3; z = V.bz3;
      } else V.bx3 = V.bz3 = undefined;
      V.x = x; V.z = z;
      P.root.position.set(x, y, z); P.root.rotation.set(pitch, yaw, roll, 'YXZ');
      P.root.scale.setScalar(sz * (changing ? 1 + Math.sin(t * 20) * .08 + g3 * .5 : 1)); P.root.visible = !ballForm;
      P.extra.forEach(a => {
        a.sh.visible = g2 > .02;
        if (!a.sh.visible) return;
        a.sh.scale.setScalar(g2);
        const beat = st === 1 ? 1 - ramp(stt, 0, .3) : st === 2 ? ramp(stt, .35, .75) : 0;
        a.sh.rotation.set(-beat * 1.4 + Math.sin(t * 3 + a.s) * .15, 0, a.s * (Math.sin(t * 2.2) * .12 - beat * .5));
        a.bat.rotation.z = -a.s * (.4 + beat);
      });
      // the ball he has become
      const dizzy = st === 4;
      P.big.visible = ballForm && !dead;
      if (P.big.visible) {
        const rev = st === 8 && stt < .9, rolling = st === 8 && !rev || st === 9;
        P.big.position.set(x, changing ? Math.sin(clamp(1 - S.mo / 2.8, 0, 1) * Math.PI) * 4 : rev ? Math.abs(Math.sin(t * 14)) * .5 : 0, z);
        P.big.rotation.y = rolling ? angle(S.vx, S.vz) : rev ? angle(S.sx - x, S.sz - z) : 0;
        if (rolling) P.roller.rotation.x += (dt ?? 0) * 11; else if (rev) P.roller.rotation.x += (dt ?? 0) * 22; else P.roller.rotation.x = dizzy ? -.3 : 0;
        P.roller.rotation.z = dizzy ? Math.sin(t * 7) * .25 : 0;
        P.roller.position.y = dizzy ? 1.35 : 1.7;
        P.roller.scale.set(1, dizzy ? .8 : 1, 1).multiplyScalar(clamp(g3 * 2 - 1, .05, 1));
        if (rolling && dt) F.emit(x, .2, z, ['#c07048', '#ffffff'], { n: 3, speed: 3, up: 2, size: .26 });
        if (dizzy && dt && Math.random() < dt * 14) F.emit(x + Math.sin(t * 6) * 1.6, 3.6, z + Math.cos(t * 6) * 1.6, ['#ffe14d', '#ffffff'], { n: 1, speed: .1, up: .2, g: 0, life: .5, size: .26 });
        if (!dizzy && !changing && ctx.me && hyp(ctx.me.x - x, ctx.me.z - z) < 1.8 && rolling) F.zap(16, x, z, 14);
      }
      P.posts.forEach((po, i) => {
        po.g.visible = g3 > .02 && !dead;
        po.g.position.y = -4 * (1 - g3);
        po.ring.visible = st === 8 || st === 9; if (po.ring.visible) po.ring.scale.setScalar(1.5 + Math.sin(t * 6 + i) * .15);
        if (po.g.visible && !intro && g3 >= 1) shove(POSTS[i][0], POSTS[i][1], .8);
      });
      if (F.changed('posts', S.posts) && S.posts > 0) { F.shake(.6); F.tone(880, 440, .3, 'square', .2); F.float(x, 4.4, z, 'BONG! one more!', '#ffe14d'); F.emit(x, 1.6, z, ['#ffe14d', '#ffffff', '#e0344a'], { n: 40, speed: 9, up: 5 }); }
      const windup = st === 0 ? ramp(stt, .3, 1.1) : 0, swat = st === 1 ? 1 - ramp(stt, 0, .3) : 0, smug = st === 7 && !dead, upside = st === 4;
      const breathe = Math.sin(t * 2.4);
      P.body.scale.set(1 + breathe * .012, 1 - breathe * .016 + swat * .05, 1);
      P.body.position.y = smug ? Math.abs(Math.sin(t * 10)) * .5 : 0;
      P.body.rotation.y = st === 0 ? windup * .35 : swat * -.3 + (st === 2 ? ramp(stt, .3, .8) * .3 : 0);
      // he watches the ball
      const lx = flying ? clamp((bp[0] - x) * .06, -.5, .5) : Math.sin(t * .7) * .15;
      P.head.rotation.set(upside ? .5 + Math.sin(t * 9) * .12 : smug ? -.2 : flying ? clamp((4 - bp[1]) * .04, -.1, .2) : Math.sin(t * 1.3) * .05, lx, upside ? Math.sin(t * 5) * .2 : 0);
      const croak = smug || st === 0 && windup > .8;
      P.jaw.rotation.x = upside ? .5 + Math.sin(t * 8) * .1 : smug ? .25 + Math.abs(Math.sin(t * 14)) * .25 : st === 3 ? .6 : .02;
      P.sac.scale.setScalar(.55 + Math.max(0, Math.sin(t * (croak ? 14 : 2.4))) * (croak ? .75 : .15));
      for (const e of P.eyes) { e.pupil.position.set(upside ? Math.cos(t * 9) * .2 : lx * .4, upside ? Math.sin(t * 9) * .2 : flying ? clamp((bp[1] - 3) * .06, -.2, .2) : 0, 0); e.lid.scale.y = upside ? .35 : smug ? .55 : Math.sin(t * 1.9 + e.e.position.x) > .97 ? .95 : st === 6 ? .4 : .16; }
      // the racket arm
      const [left, right] = P.arms;
      let ax = -.3 + breathe * .04, az = -.1, fx = -.3;
      if (st === 0) { ax = lerp(ax, -1.7, windup); az = lerp(az, .5, windup); fx = lerp(fx, -.9, windup); }
      if (st === 1) { ax = lerp(.7, -.3, 1 - swat); az = -.1 - swat * .5; fx = swat * .4 - .3; }
      if (st === 2) { const k = ramp(stt, .35, .75), hitk = ramp(stt, .75, .85); ax = lerp(ax, -1.6, k) + hitk * 2; az = k * (bp[0] > x ? .4 : -.6); fx = -.8 * k; }
      if (st === 6) { const k = ramp(stt, .2, 1.1) * (1 - ramp(stt, 2.3, 2.8)); ax = lerp(ax, .25, k); fx = lerp(fx, -.1, k); }
      if (upside) { ax = -1 + Math.sin(t * 9) * .5; az = -.7; fx = -.4; }
      if (smug) { ax = -1.9 + Math.sin(t * 10) * .4; }
      right.sh.rotation.set(ax, 0, az); right.fore.rotation.x = fx;
      P.lance.rotation.x = st === 6 ? ramp(stt, .2, 1.1) * (1 - ramp(stt, 2.3, 2.8)) * 1.5 : -.1 - fx * .3; P.lance.rotation.z = -.14 - (st === 2 ? ramp(stt, .4, .8) * .3 : 0);
      left.sh.rotation.set(upside ? -1 + Math.sin(t * 9 + 2) * .6 : -.2 + Math.sin(t * 2) * .05, 0, upside ? .7 : .1); left.fore.rotation.x = -.2;
      for (const l of P.legs) l.g.rotation.set(upside ? Math.sin(t * 11 + l.s) * .5 - .4 : st === 3 ? -.8 : smug ? -Math.abs(Math.sin(t * 10)) * .4 : 0, 0, upside ? l.s * .4 : 0);
      // the tide: every device floods its own court, and keeps the rafts in step with the fight clock
      const flooded = !dead && !intro && ph === 2 && !changing, me = ctx.me;
      if (F.shape(flooded ? 2 : 1) && F.was) {
        F.piece('court', { on: !flooded }); RAFT_Z.forEach((_, i) => F.piece('raft' + i, { on: flooded, x: flooded ? raftX(i, t) : 0 }));
        if (me && !ctx.layers?.ground?.(me.x, me.z, me.y)) { const z = clamp(me.z, -3, 12.4), i = raftAt(z), rx = flooded ? raftX(i, t) : 0; F.put(clamp(me.x, rx - 5.4, rx + 5.4), 0, z, Math.PI); }
        F.shake(1); F.tone(70, 260, 1.6, 'sawtooth', .22); F.emit(0, .5, 3, ['#e8fff8', '#6ac8c0', '#ffffff'], { n: 90, speed: 10, up: 8, size: .34 });
        if (flooded) { F.callout('HIGH TIDE!'); F.say('Ricochet', 'My court, my rules, and my MOAT. Can you all swim? No?', '#8aff5a'); F.say('Nib', 'The court is floating apart! Stay on the rafts!', '#7dff8a'); }
      }
      if (flooded) RAFT_Z.forEach((_, i) => F.piece('raft' + i, { x: raftX(i, t) }));
      P.lines.visible = !flooded;
      P.tide.visible = flooded || P.tide.position.y > -6.9;
      P.tide.position.y += ((flooded ? -.62 : -7) - P.tide.position.y) * (dt ? Math.min(1, dt * 1.8) : 1);
      P.tide.position.x = Math.sin(t * .8) * .4;
      if (flooded && me && me.y < -.6 && F.changed('wet', Math.floor(t))) { F.emit(me.x, -.4, me.z, ['#e8fff8', '#6ac8c0'], { n: 30, speed: 5, up: 6 }); F.tone(500, 90, .4, 'sine', .14); }
      if (st === 6 && F.changed('lance', stt > 1.5) && stt > 1.5 && me && Math.abs(me.x - S.lx) < 2.5) F.status('flat', { dur: 1.5 });
      // the ball and where it will come down
      P.ball.visible = !!flying;
      if (flying) {
        P.ball.position.set(bp[0], bp[1], bp[2]); P.spin.rotation.set(t * 11, t * 7, 0);
        P.halo.rotation.y = 0; P.halo.scale.setScalar(.8 + S.rally * .18 + Math.sin(t * 20) * .06);
        P.halo.material.color.set(['#ffe890', '#ffb040', '#ff6a3a', '#ff5ad8'][Math.min(3, Math.round(S.rally))]);
        if (dt && Math.random() < dt * 60) F.emit(bp[0], bp[1], bp[2], S.rally >= 2 ? ['#ff6a3a', '#ffe14d'] : ['#ffffff', '#ffe890'], { n: 1, speed: .4, up: .2, g: 0, life: .35, size: .2 + S.rally * .05 });
      }
      P.shade.visible = !!flying; if (flying) { P.shade.position.set(bp[0], .035, bp[2]); P.shade.scale.setScalar(.3 + clamp(1 - bp[1] / 9, 0, 1) * .5); }
      const coming = flying && st === 1;
      if (F.changed('splat', st === 7) && st === 7 && me && !dead && hyp(me.x - S.bx, me.z - S.bz) < 3) F.status('frog', { dur: 3.5 });
      P.land.visible = P.time.visible = coming;
      if (coming) {
        const u = clamp(stt / S.bT, 0, 1), now = stt > S.bT * .72;
        F.at(P.land, S.bx, S.bz, 1.3 + (now ? Math.sin(t * 24) * .12 : 0), .08); P.land.userData.fill.material.color.set(now ? '#8aff5a' : '#ffe14d'); P.land.userData.rim.material.color.set(now ? '#8aff5a' : '#ffe14d');
        F.at(P.time, S.bx, S.bz, lerp(5, 1.3, u), .09);
      }
      P.fake.visible = coming && S.deco > 0 && !changing && stt < S.bT * .45 && Math.sin(t * 16) > -.6; if (P.fake.visible) F.at(P.fake, ...unpack(S.deco), 1.3, .08);
      // sounds of the rally
      if (F.changed('st', st)) {
        if (st === 1) { F.tone(300, 900, .14, 'square', .16); F.tone(120, 60, .15, 'sawtooth', .14); F.emit(S.sx, RACKET, S.sz, ['#ffffff', '#ffe890'], { n: 14, speed: 6, up: 1 }); if (F.once('serve')) { F.say('Ricochet', 'Ribbit! En garde! And also: SERVICE!', '#8aff5a'); F.say('Nib', 'Bonk it back when the ring turns green!', '#7dff8a'); } }
        if (st === 2) { const n = Math.round(S.rally); F.tone(400 + n * 200, 1200 + n * 300, .14, 'square', .18); F.shake(.15 + n * .08); F.emit(S.sx, 1.4, S.sz, ['#ffffff', '#ffe14d', '#ff8a3a'], { n: 20 + n * 8, speed: 7, up: 3 }); F.float(S.sx, 3.2, S.sz, n >= 3 ? 'SMASH!!' : n === 2 ? 'RALLY x2!' : 'RETURN!', n >= 3 ? '#ff5ad8' : '#ffe14d'); }
        if (st === 8 && stt < .2) { F.tone(200, 700, .5, 'sawtooth', .14); if (F.once('roll')) F.say('Nib', 'He IS the ball! Bonk him into two posts!', '#7dff8a'); }
        if (st === 9) { F.tone(500, 1500, .15, 'square', .2); F.shake(.3); F.float(x, 4.2, z, 'THWACK!', '#8aff5a'); }
        if (st === 3) { F.callout('SMASHED!'); F.shake(.9); F.tone(900, 60, .9, 'square', .22); ctx.flash?.('#ff5ad8'); F.say('Ricochet', 'CROOOAK! That was OUT! It was definitely OUT!', '#8aff5a'); }
        if (st === 4) { F.shake(.6); F.tone(90, 40, .5, 'sawtooth', .22); F.emit(FLOP[0], .4, FLOP[1], ['#c07048', '#ffffff'], { n: 40, speed: 8, up: 5, size: .3 }); if (F.once('flop')) F.say('Nib', 'He is on his back! Bonk that belly!', '#7dff8a'); }
        if (st === 6) { F.callout('JOUST!'); F.tone(392, 392, .18, 'square', .12); F.tone(392, 392, .18, 'square', .12, .22); F.tone(523, 784, .5, 'square', .14, .44); if (F.once('joust')) F.say('Nib', 'He is charging! Get out of the red lane!', '#7dff8a'); }
        if (st === 7) { F.tone(200, 120, .25, 'sawtooth', .14); F.tone(200, 120, .25, 'sawtooth', .14, .28); F.float(x, 7.4, z, 'RIBBIT HA!', '#8aff5a'); }
      }
      if (st === 6 && stt > 1.55 && stt < 2.1 && dt) { F.emit(x, .3, z - 1, ['#c07048', '#ffffff'], { n: 5, speed: 4, up: 3, size: .32 }); F.shake(.12); }
      if (!dead && !intro && st !== 3 && st !== 9 && !(ballForm && st === 8)) shove(x, z, ballForm ? 1.6 : st === 4 ? 1.1 * sz : 2.6 * sz);
      if (F.changed('ph', ph) && !dead) { if (ph === 2) F.say('Ricochet', 'Very well. FOUR rackets. It is only unfair to you!', '#8aff5a'); else F.say('Ricochet', 'If you want a ball so badly... I shall BE the ball!', '#8aff5a'); }
      // the crowd
      const cheer = st === 3 || st === 4 || dead > 0;
      for (const bank of P.crowd) bank.rows.forEach((g, r) => { g.position.y = cheer ? Math.abs(Math.sin(t * 9 + r * HALF + bank.s)) * .7 : Math.abs(Math.sin(t * 2 + r * HALF)) * .08; });
      P.tiny.visible = false;
    }

    function death(F, t, dt) {
      const P = F.P, V = F.V;
      for (const m of [P.ball, P.land, P.time, P.fake, P.shade, P.tide, P.big, ...P.posts.map(q => q.g), ...P.extra.map(q => q.sh)]) m.visible = false;
      P.lines.visible = true;
      if (F.shape(1)) { F.piece('court', { on: true }); RAFT_Z.forEach((_, i) => F.piece('raft' + i, { on: false, x: 0 })); }
      // three hops of pure outrage, then he deflates to the size of a teacup
      const k = ramp(t, 1.6, 3), hop = t < 1.6 ? Math.abs(Math.sin(t * 6)) * (2 + t) : 0;
      P.root.position.set(lerp(V.x, 0, ramp(t, 0, 1.4)), .3 + hop, lerp(V.z, -6, ramp(t, 0, 1.4)));
      P.root.rotation.set(0, t < 1.6 ? t * t * 6 : Math.sin(t * 40) * .1, 0); P.root.scale.setScalar(1.1 * (1 - k * .97)); P.root.visible = k < 1;
      P.jaw.rotation.x = .7; P.sac.scale.setScalar(1 + Math.sin(t * 20) * .3);
      for (const e of P.eyes) { e.pupil.position.set(Math.cos(t * 14) * .2, Math.sin(t * 14) * .2, 0); e.lid.scale.y = .2; }
      if (F.changed('r', t > .1) && t > .1) { F.say('Ricochet', 'Impossible! Unsporting! Un... ribbit... able...', '#8aff5a'); F.tone(500, 120, .5, 'sawtooth', .2); }
      if (t < 1.6 && F.changed('h', Math.floor(t * 6 / Math.PI))) { F.shake(.4); F.tone(120, 60, .2, 'square', .18); }
      if (F.changed('pop', t > 2.9) && t > 2.9) { F.shake(.8); ctx.flash?.('#c8ff9a'); F.tone(1200, 200, .4, 'square', .16); F.tone(330, 220, .3, 'sawtooth', .18, .5); for (let i = 0; i < 5; i++) F.ring(0, .1 + i * .08, -6, i % 2 ? '#8aff5a' : '#ffe14d', 3 + i * 2.4, .4 + i * .15); F.emit(0, 3, -6, ['#8aff5a', '#ffffff', '#ffc83d'], { n: 90, speed: 11, up: 8, life: 1.8, size: .28 }); }
      P.tiny.visible = t > 2.9;
      if (P.tiny.visible) P.tiny.position.set(0, .3 + Math.abs(Math.sin((t - 2.9) * 4)) * Math.max(0, 1.4 - (t - 2.9)) , -6);
      for (const bank of P.crowd) bank.rows.forEach((g, r) => { g.position.y = Math.abs(Math.sin(t * 10 + r * HALF + bank.s)) * .8; });
      if (dt && t > 1 && Math.random() < dt * 20) F.emit(rand(-12, 12), rand(7, 10), rand(-6, 10), ['#ff5a6a', '#ffe14d', '#5a9aff', '#8aff5a'], { n: 2, speed: 1, up: 0, g: 2.5, life: 2.6, size: .2 });
    }

    return boss({
      name: 'Lord Ricochet', title: 'Champion of the Grand Court', color: '#8aff5a', radius: 1.8, height: 6, pips: 15,
      keys: ['bx', 'bz', 'sx', 'sz', 'bT', 'rally', 'cur', 'lx', 'lz', 'miss', 'deco', 'vx', 'vz', 'posts'], initial: { lz: HOME[1], bT: 1.5 },
      stages: [10, 5], stageCall: ['FOUR RACKETS!', 'HE IS THE BALL!'], morph, core: F => [F.V.x ?? 0, 2.6, F.V.z ?? HOME[1]],
      cheer: ['FIFTEEN - LOVE!', 'WHAT A SHOT!', 'DEUCE!', 'ADVANTAGE GOBLINS!'], finish: 'GAME, SET, MATCH!',
      at: [HOME[0], 0, HOME[1]], map, build, host, view, death,
      takeover(F) { F.volleys = 0; },
      weak: F => F.S.st !== 4 || F.S.pips <= 0 || F.S.stt < .25 ? null : phase(F) === 3 ? { x: F.S.lx, z: F.S.lz, r: 2, height: 4 } : { x: FLOP[0], z: FLOP[1], r: 2.2, height: 4 },
      pipAt: () => [0, 10.4, -10.4],
      cam: { dist: 15.5, pitch: .58, lift: 3 },
      shot: { look: () => [0, 5.2, -8], near: 12, far: 27 },
      hud: F => F.S.st === 4 ? 'BONK him!' : F.S.st === 8 || F.S.st === 9 ? 'Bat him into the posts! ' + Math.round(F.S.posts) + '/2' : F.S.st === 6 ? 'Out of the lane!' : F.S.st === 1 || F.S.st === 2 ? 'Rally ' + Math.round(F.S.rally) + '/' + need(F) + ': bonk it back!' : F.S.st === 7 ? 'Missed it!' : 'He is about to serve...'
    });
  })();

  /* =====================================================================
     6. DAME DOMINO, who topples house-sized dominoes from stilts
     Bonk the gold one before the wave reaches it: the chain curves back and takes her stilts.
     ===================================================================== */
  const domino = (() => {
    const PIVOT = [0, -12.4], GAP = 1.75;
    const IVORY = '#f6efdc', IVORY_D = '#d8ccb0', INK = '#1c1424', PLUM = '#6a2a7a', PLUM_D = '#461a56', GOLD = '#ffc94a', GOLD_D = '#a87420', RED = '#e0344a', SKIN = '#f2c8b0', ROSE = '#ff7a9a', TEAL = '#3ac8b0', WOOD = '#7a4a2a';
    // main path, the index fraction of each gold domino, and the way home from the last one
    const BASE = [
      { pts: [[0, -7.4], [-6, -4.5], [-7, .5], [-1, 3], [5.5, 4.5], [7, 8.5], [2, 11]], gold: [.47], back: [[3.4, .8], [5.4, -4], [1.2, -7.6]] },
      { pts: [[0, -7.4], [6.5, -5], [8.5, 0], [2.5, .5], [-4, 2], [-8.2, 6], [-4.5, 10.2], [3, 10.5]], gold: [.34, .74], back: [[-7.8, -.8], [-6, -5.6], [-1.4, -7.8]] },
      { pts: [[0, -7.4], [8, -5.2], [9.2, 2.5], [5.5, 9.5], [-4.5, 10.5], [-9, 5], [-7.5, -.5], [-2.5, -1], [1.5, 2.5], [-.5, 6]], gold: [.27, .66], back: [[-6.2, -5.2], [-1.6, -7.8]] }
    ];
    const along = (pts, from) => {
      const out = [];
      let carry = from;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = hyp(bx - ax, bz - az);
        for (; carry <= L; carry += GAP) out.push({ x: ax + (bx - ax) * carry / L, z: az + (bz - az) * carry / L, dir: angle(bx - ax, bz - az) });
        carry -= L;
      }
      return out;
    };
    // six layouts: three shapes and their mirror images
    const LAYS = [0, 1, 2].flatMap(n => [1, -1].map(s => {
      const B = BASE[n], flip = p => [p[0] * s, p[1]], main = along(B.pts.map(flip), 0), gold = B.gold.map(f => Math.round(f * (main.length - 1)));
      const last = main[gold[gold.length - 1]], back = along([[last.x, last.z], ...B.back.map(flip)], GAP);
      return { main, gold, back };
    }));
    const phase = F => F.stage();
    const lay = F => LAYS[Math.round(F.S.lay) % 6], setup = F => [1.7, 1.8, 2.1][phase(F) - 1];
    const rate = F => [4.4, 5, 5.3][phase(F) - 1] - Math.min(3, Math.max(0, F.S.miss - 1)) * .5 - (F.crew.length > 1 ? 0 : .7);      // alone, there is one pair of legs
    // a lady on stilts, then a domino spider, then a golem of her own dominoes with her riding on top
    const sizeOf = F => .66 + .2 * F.grow(2);
    const THROWN = -3.4;                                     // where she lands when the golem falls
    const headZ = F => phase(F) === 3 ? THROWN : PIVOT[1] + 10.2 * sizeOf(F);
    const DOLLS = 4, soldier = (F, i) => F.S['s' + i] ? unpack(F.S['s' + i]) : null;
    // from act two the north of the ballroom stands up in two terraces, joined by ramps the width of the floor
    const TIER = z => z >= 5 ? 0 : z >= 1 ? (5 - z) * .45 : z >= -2 ? 1.8 : z >= -6 ? 1.8 + (-2 - z) * .45 : 3.6;
    const floorAt = (F, z) => phase(F) > 1 ? TIER(z) : 0;
    const TIERS = [{ k: 'ramp', a: [0, 0, 5], b: [0, 1.8, 1], w: 23.6, thick: 2 }, { k: 'deck', x: 0, y: 1.8, z: -.5, w: 23.6, d: 3, thick: 2 }, { k: 'ramp', a: [0, 1.8, -2], b: [0, 3.6, -6], w: 23.6, thick: 3.8 }, { k: 'deck', x: 0, y: 3.6, z: -7.5, w: 23.6, d: 3, thick: 3.8 }], TIER_Y = [0, 1.8, 1.8, 3.6];
    const all = F => { const n = lay(F).gold.length, t = Math.round(F.S.turned); return t === (1 << n) - 1 || n > 1 && F.crew.length < 2 && F.S.miss >= 3 && t > 0; };
    const front = F => F.S.st === 1 ? F.S.stt * rate(F) : F.S.st === 3 || F.S.st === 4 ? 99 : -1;

    function map() {
      return {
        name: 'The Tumbledown Ballroom', line: 'One tap, and it all comes down.',
        theme: { sky: ['#241c46', '#e8845a'], fog: [38, 120], sun: '#ffd0a0', light: [1.04, .94, .9], air: ['#ffd8a0', '#ffffff'], abyss: { type: 'cloud', colors: ['#4a2a48', '#a85a62', '#ffc090'] } },
        floorY: -11,
        palette: { top: '#4c3a54', side: '#8a6a6a', under: '#4a3440', trim: '#e8b45a', pattern: 'stone' },
        skins: { stair: { top: '#e8d8b8', side: '#a8586a', under: '#4a3440', trim: '#ffd86a', pattern: 'stone' }, landing: { top: '#8a3a62', side: '#c8a070', under: '#4a3440', trim: '#ffd86a', pattern: 'cloth' } },
        pieces: [{ k: 'deck', x: 0, y: 0, z: 2, w: 24, d: 22, thick: 1.3 }, ...TIERS.map((p, i) => ({ ...p, id: 'tier' + i, skin: p.k === 'ramp' ? 'stair' : 'landing', look: p.k === 'ramp' ? 'stairs' : undefined, on: false }))],
        start: [0, 0, 9], checkpoints: [[0, 0, 9]], marks: { start: [0, 0, 9], boss: [0, 0, PIVOT[1]] }, zones: [],
        art(a) {
          const R = seeded(96);
          // parquet laid as a great diamond, with a brass border
          for (let i = -4; i <= 4; i++) for (let j = -3; j <= 4; j++) if ((i + j) & 1) a.box(i * 2.5, .006, j * 2.6 + .7, 2.5, .012, 2.6, '#6a5472', 'wood');
          for (const x of [-11.6, 11.6]) a.box(x, .012, 2, .34, .012, 21.4, '#e8b45a', 'metal');
          for (const z of [-8.6, 12.6]) a.box(0, .014, z, 23.5, .012, .34, '#e8b45a', 'metal');
          // the plateau falls away in ivory courses
          for (const [w, d, y, h, c] of [[22, 20, -3.6, 4.6, '#7a5a62'], [18.5, 16.5, -8, 4.4, '#5e4450'], [15, 13, -12.4, 4.6, '#483440']]) { a.box(0, y, 2, w, h, d, c, 'brick'); a.box(0, y + h / 2, 2, w + .8, .34, d + .8, '#c8a070', 'stone'); }
          // tall candle columns down both sides
          for (const s of [-1, 1]) for (const z of [-8, -1.2, 5.6, 12.4]) {
            const x = s * 13.4;
            a.box(x, -3, z, 1.5, 7, 1.5, '#7a5a62', 'stone'); a.box(x, .7, z, 2, .5, 2, '#c8a070', 'stone'); a.box(x, 3.4, z, 1, 5, 1, IVORY_D, 'stone');
            for (const d of [-.34, .34]) a.box(x + d, 3.4, z + .52, .16, 4.8, .06, '#b8a890', 'stone');
            a.box(x, 6.1, z, 1.6, .4, 1.6, GOLD_D, 'metal'); a.box(x, 6.5, z, 2.4, .2, .3, GOLD, 'metal');
            for (const d of [-1.05, 0, 1.05]) { const h = d ? .7 : 1.2; a.box(x + d, 6.6 + h / 2, z, .28, h, .28, IVORY, 'bone'); a.fire(x + d, 6.6 + h, z, ['#ffb84a', '#ffe8a0'], .55); }
          }
          // the ballroom's far wall: five tall arches open to the sunset
          a.box(0, -4, -19, 34, 9, 2, '#5e4450', 'brick'); a.box(0, .6, -19, 34.6, .5, 2.6, '#c8a070', 'stone');
          for (let i = -2; i <= 3; i++) {
            const x = (i - .5) * 6.4;
            a.box(x, 6.5, -19, 1.3, 11.5, 1.3, IVORY_D, 'stone'); a.box(x, 12.4, -19, 2, .5, 1.9, GOLD_D, 'metal'); a.box(x, 1.2, -19, 2, .7, 1.9, GOLD_D, 'metal');
          }
          for (let i = -2; i <= 2; i++) for (let k = -5; k <= 5; k++) { const t = k / 5 * HALF; a.box(i * 6.4 + Math.sin(t) * 3, 12.6 + Math.cos(t) * 2.6, -19, .86, .7, 1.1, k % 2 ? IVORY : IVORY_D, 'stone', 0, 0, -t); }
          for (const x of [-19.4, 19.4]) a.box(x, 13.6, -19, 3, 3.6, 1.4, IVORY_D, 'stone');
          // giant toys adrift among the clouds
          for (const [x, y, z, s, c] of [[-30, -1, -30, 5, RED], [32, 4, -22, 4, TEAL], [-34, 8, -6, 3, PLUM], [30, -3, 8, 4.4, GOLD]]) {
            a.far(x, y, z, s, s, s, IVORY, 'bone'); for (const [dx, dy] of [[0, 0], [-.28, .28], [.28, -.28], [-.28, -.28], [.28, .28]]) a.glow(x + dx * s, y + dy * s, z + s / 2 + .03, s * .16, s * .16, .05, c);
            a.sparkle(x, y - s * .6, z, s * .6, ['#ffd0a0'], .5, -.6);
          }
          for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = s * (24 + R() * 22), z = -46 + R() * 50; cloud3(a, x, -8 + R() * 3, z, 3 + R() * 2, i); }
          a.group(-9, 7, -46, (b, l) => { blob(l, 0, 0, 0, 7, 7, .5, '#ffd078', 'plain', 11); blob(l, 0, -.5, .6, 5, 5, .2, '#ffe8a8', 'plain', 9); });
          a.sparkle(0, 8, 2, 13, ['#ffd8a0', '#ffffff'], 2.4, -.3);
        }
      };
    }
    function cloud3(a, x, y, z, s, seed) { const rr = seeded(seed + 3); for (let i = 0; i < 4; i++) blob(farB(a), x + (i - 1.5) * s * .8, y + (i % 2) * s * .2, z + rr() * 2, s, s * .55, s * .8, i % 2 ? '#c87a72' : '#e8a084', 'snow', 4); }

    function build(F) {
      const P = F.P = {};
      // one instanced mesh per face value
      P.sets = [1, 2, 3, 4, 5, 6].map(n => {
        const tmp = new THREE.Group(), b = kit.builder(1), l = kit.builder(1);
        b.box(0, 1.75, 0, 1.75, 3.5, .5, IVORY, 'bone'); b.box(0, .12, 0, 1.85, .24, .6, IVORY_D, 'bone'); b.box(0, 1.75, 0, 1.5, .1, .54, INK, 'plain');
        const SPOT = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
        for (const f of [-1, 1]) for (const [half, v] of [[2.62, n], [.9, 7 - n]]) for (const [px, py] of SPOT[v]) { b.box(px * .46, half + py * .5, f * .26, .3, .3, .04, INK); b.box(px * .46, half + py * .5, f * .26, .18, .42, .045, INK); }
        const geo = b.mesh(tmp, M.world).geometry, im = new THREE.InstancedMesh(geo, M.world, 12);
        im.castShadow = true; im.frustumCulled = false; im.count = 0; F.root.add(im);
        return im;
      });
      P.gold = [0, 1].map(() => {
        const g = group(F.root); g.visible = false;
        const slab = group(g);
        model(slab, (b, l) => {
          b.box(0, 1.75, 0, 1.75, 3.5, .52, GOLD, 'metal'); b.box(0, .14, 0, 1.9, .28, .66, GOLD_D, 'metal'); b.box(0, 3.46, 0, 1.9, .14, .6, GOLD_D, 'metal');
          for (const f of [-1, 1]) { for (let k = 0; k < 3; k++) l.box(0, 2.9 - k * .55, f * .28, .9 - k * .24, .2, .04, '#fff4a0'); l.box(0, 1.2, f * .28, .9, .9, .04, '#fff4a0', 'plain', 0, 0, .785); }
        }, { see: true });
        const ring = F.cue('#ffd84a', 1.7, g); ring.position.y = .09;
        const arrow = model(g, (b, l) => { l.box(0, .5, 0, .44, 1, .34, '#fff27a'); for (let k = 0; k < 3; k++) l.box(0, -.2 - k * .24, 0, 1.3 - k * .44, .25, .34, '#fff27a'); });
        return { g, slab, ring, arrow };
      });
      // chalk arrows along the way the wave will run
      P.chalk = ['#d8ccec', '#ffd84a'].map(c => swarm(F.root, b => { for (const s of [-1, 1]) b.box(s * .18, .025, 0, .16, .02, .6, c, 'plain', 0, -s * .7, 0); }, 56, true));
      // herself, all eleven metres of her
      const her = P.her = group(F.root, PIVOT[0], 0, PIVOT[1]);
      P.stilts = [-1, 1].map(s => {
        const g = group(her, s * 1.5, 0, 0);
        model(g, (b, l) => {
          for (let k = 0; k < 6; k++) b.box(0, .5 + k * .62, 0, .46, .63, .46, k % 2 ? IVORY : INK, k % 2 ? 'bone' : 'wood');
          b.box(0, .12, .28, .9, .26, 1.3, RED, 'cloth'); b.box(0, .34, -.1, .62, .3, .62, GOLD, 'metal'); l.box(0, .46, .86, .24, .24, .24, '#ffe27a', 'plain', .785, .785);
          b.box(0, 2.3, .26, .7, .2, .1, GOLD_D, 'metal');
        }, { see: true });
        return { g, s };
      });
      const top = P.top = group(her, 0, 3.9, 0); top.scale.setScalar(.86);
      model(top, (b, l) => {
        for (let k = 0; k < 6; k++) {                          // a hoop skirt set with dots like a domino
          const r = 3.3 - k * .4, y = k * .56, c = k % 2 ? IVORY : INK;
          b.box(0, y, 0, r * 2, .58, r * 1.3, c, 'cloth'); b.box(0, y, 0, r * 1.3, .57, r * 2, c, 'cloth'); b.box(0, y, 0, r * 1.7, .56, r * 1.7, c, 'cloth');
          for (let q = -1; q <= 1; q++) if ((k + q) % 2 === 0) l.box(q * r * .5, y, r + .03, .28, .28, .05, k % 2 ? INK : IVORY, 'plain', 0, 0, .785);
        }
        b.box(0, -.34, 0, 6.6, .18, 5, GOLD_D, 'metal'); for (let q = 0; q < 16; q++) { const t = q / 16 * TAU; b.box(Math.sin(t) * 3.2, -.66, Math.cos(t) * 2.7, .34, .5, .34, q % 2 ? RED : GOLD, 'cloth', 0, t, 0); }
        blob(b, 0, 4.4, 0, 1.35, 1.5, .95, PLUM, 'cloth', 6); b.box(0, 3.4, .1, 1.9, .34, 1.6, GOLD, 'metal');
        for (let k = 0; k < 4; k++) { b.box(0, 3.9 + k * .42, .96, .8 - k * .06, .09, .08, GOLD_D, 'metal', 0, 0, k % 2 ? .4 : -.4); }
        for (const s of [-1, 1]) { blob(b, s * 1.5, 5.3, 0, .66, .6, .6, PLUM_D, 'cloth', 3); b.box(s * .62, 5.9, .3, 1, .7, .2, IVORY, 'cloth', 0, 0, -s * .5); }
        b.box(0, 6.25, 0, .55, 1, .55, SKIN, 'plain'); b.box(0, 6.05, .3, .66, .14, .1, INK); l.box(0, 5.9, .4, .2, .26, .08, RED, 'plain', 0, 0, .785);
      }, { see: true });
      const head = P.head = group(top, 0, 7.5, 0);
      model(head, (b, l) => {
        blob(b, 0, .1, 0, .98, 1.05, .9, SKIN, 'plain', 7);
        for (const s of [-1, 1]) { b.box(s * .42, .24, .9, .4, .1, .06, INK, 'plain', 0, 0, s * .14); b.box(s * .42, -.2, .9, .3, .18, .04, ROSE); b.box(s * 1, -.1, 0, .16, .34, .3, SKIN); l.box(s * 1.05, -.52, 0, .22, .3, .22, TEAL, 'plain', 0, .785, .785); b.box(s * .42, .44, .9, .5, .08, .05, '#5a2a4a', 'plain', 0, 0, s * .34); }
        b.box(0, -.04, .96, .16, .3, .2, SKIN); b.box(.3, -.36, .92, .08, .08, .04, INK);
        // a beehive you could keep bees in, with a domino through it and an ostrich of a feather
        for (const [y, r, c] of [[1.05, 1.16, '#c8c0e0'], [1.75, 1.04, '#d8d0ee'], [2.45, .9, '#c8c0e0'], [3.05, .7, '#d8d0ee'], [3.55, .46, '#c8c0e0']]) blob(b, 0, y, -.15, r, .46, r * .92, c, 'fur', 3);
        for (const s of [-1, 1]) blob(b, s * .95, .35, -.3, .4, .8, .55, '#c8c0e0', 'fur', 3);
        b.box(.75, 2.4, .55, .72, 1.4, .22, INK, 'bone', 0, .2, -.45); for (const d of [-.34, .34]) l.box(.75 + d * .44, 2.4 + d * .9, .7, .18, .18, .04, IVORY);
        for (let i = 0; i < 9; i++) b.box(-.7 - i * .14 - i * i * .02, 3 + i * .4 - i * i * .025, -.3, .7 - i * .05, .5, .16, i % 2 ? TEAL : '#5ae8d0', 'fur', 0, 0, .5 + i * .1);
      }, { see: true });
      P.eyes = [-1, 1].map(s => { const e = group(head, s * .42, .05, .9); const o = model(e, (b, l) => { l.box(0, 0, 0, .34, .24, .05, '#ffffff'); l.box(0, -.01, .04, .14, .2, .03, INK); }, { shadow: false }); const c = model(e, b => b.box(0, 0, .02, .4, .08, .05, INK), { shadow: false }); return { o, c }; });
      P.mouth = model(head, (b, l) => { l.box(0, 0, 0, .5, .16, .08, RED); l.box(0, .09, .01, .22, .1, .06, RED); }, { y: -.55, z: .9, shadow: false });
      P.ooh = model(head, (b, l) => { l.box(0, 0, 0, .34, .42, .08, '#5a0a1e'); l.box(0, .25, .02, .42, .1, .08, RED); l.box(0, -.25, .02, .36, .1, .08, RED); }, { y: -.58, z: .9, shadow: false });
      P.mono = model(head, b => { ringBoxes(12, .34, (x, y, t) => b.box(x, y, 0, .2, .08, .08, GOLD, 'metal', 0, 0, -t)); for (let i = 0; i < 6; i++) b.box(.3 + i * .04, -.24 - i * .2, -.02, .05, .2, .05, GOLD_D, 'metal'); }, { x: .42, y: .05, z: 1.02, shadow: false });
      P.arms = [-1, 1].map(s => {
        const sh = group(top, s * 1.6, 5.3, 0);
        model(sh, b => { limb(b, [0, 0, 0], [0, -1.7, 0], .46, .38, SKIN, 'plain', 3); blob(b, 0, -.3, 0, .48, .5, .48, PLUM, 'cloth', 3); }, { see: true });
        const el = group(sh, 0, -1.75, 0);
        model(el, b => { for (let k = 0; k < 5; k++) b.box(0, -.18 - k * .34, 0, .36, .35, .36, k % 2 ? IVORY : INK, 'cloth'); b.box(0, -1.85, 0, .5, .44, .4, IVORY, 'cloth'); }, { see: true });
        if (s > 0) P.finger = model(el, b => { b.box(0, -2.3, .12, .14, .62, .14, IVORY, 'cloth'); b.box(0, -2.64, .14, .12, .16, .12, RED); }, { see: true });
        else model(el, (b, l) => { for (let k = -3; k <= 3; k++) { const a = k * .3; b.box(Math.sin(a) * .8, -2.1 - Math.cos(a) * .8, .1, .3, 1.5, .05, k % 2 ? RED : GOLD, 'cloth', 0, 0, a); l.box(Math.sin(a) * 1.4, -2.1 - Math.cos(a) * 1.4, .14, .14, .14, .03, '#fff0c0', 'plain', 0, 0, .785); } }, { see: true });
        return { s, sh, el };
      });
      // act two: six legs of stacked dominoes
      const tile = (b, y, w, d, i) => { b.box(0, 0, y, w, d, .115, i % 2 ? IVORY : IVORY_D, 'bone'); b.box(0, d / 2 + .01, y, w * .16, .02, .03, INK); };
      P.legs = Array.from({ length: 6 }, (_, i) => {
        const g = group(F.root); g.visible = false;
        model(g, b => { for (let k = 0; k < 8; k++) tile(b, (k + .5) / 8, 1.35 - k * .09, .7 - k * .04, k); b.box(0, 0, 1.02, 1, .8, .07, RED, 'cloth'); });
        return { g, a: (i < 3 ? -1 : 1) * (.55 + (i % 3) * .72) };
      });
      // act three: the golem she builds out of everything she has knocked over
      const golem = P.golem = group(F.root, PIVOT[0], 0, PIVOT[1]); golem.visible = false;
      const slab = (b, l, x, y, z, w, h, d, spots, rz = 0) => {
        b.box(x, y, z, w, h, d, IVORY, 'bone', 0, 0, rz); b.box(x, y, z + d / 2 + .02, w * .9, h * .04, .05, INK, 'plain', 0, 0, rz);
        for (const [u, v] of spots) l.box(x + u * w * .28, y + v * h * .28, z + d / 2 + .06, w * .14, w * .14, .06, INK, 'plain', 0, 0, rz);
      };
      model(golem, (b, l) => {
        for (const s of [-1, 1]) { slab(b, l, s * 1.9, 1.5, 0, 1.9, 3, 1.4, [[0, 0]]); b.box(s * 1.9, .2, .4, 2.3, .4, 2.2, GOLD_D, 'metal'); }
        slab(b, l, 0, 3.6, 0, 6, 1.3, 1.6, [[-1.6, 0], [0, 0], [1.6, 0]]);
        slab(b, l, 0, 6.5, -.2, 5, 4.6, 1.7, [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]);
        for (const s of [-1, 1]) { slab(b, l, s * 3.3, 8.6, 0, 2, 1.4, 2, [[0, 0]], -s * .3); b.box(s * 1.7, 9.2, -.2, 1.4, .5, 1.6, GOLD, 'metal', 0, 0, -s * .25); }
      }, { see: true });
      P.fists = [-1, 1].map(s => {
        const arm = group(F.root), hand = group(F.root); arm.visible = hand.visible = false;
        model(arm, b => { for (let k = 0; k < 9; k++) tile(b, (k + .5) / 9, 1, .5, k); }, { see: true });
        model(hand, (b, l) => { slab(b, l, 0, 0, 0, 2.3, 2.3, 1.5, [[-1, -1], [1, 1], [0, 0]]); b.box(0, 1.25, 0, 2.5, .24, 1.7, GOLD_D, 'metal'); }, { see: true });
        return { s, arm, hand };
      });
      // her little soldiers
      P.dolls = Array.from({ length: DOLLS }, () => {
        const g = group(F.root); g.visible = false;
        const tip = group(g);
        model(tip, (b, l) => { b.box(0, 1.05, 0, .96, 1.7, .34, IVORY, 'bone'); b.box(0, 1.05, 0, .86, .08, .36, INK); for (const s of [-1, 1]) { l.box(s * .2, 1.56, .2, .18, .22, .04, '#ff2a4a'); b.box(s * .24, .12, .1, .26, .26, .44, RED, 'cloth'); b.box(s * .58, 1, 0, .2, .5, .2, INK, 'cloth', 0, 0, s * .5); } for (const [x, y] of [[-.2, .5], [.2, .8], [0, .65]]) l.box(x, y, .19, .14, .14, .03, INK); });
        return { g, tip, x: undefined, z: 0 };
      });
      // dominoes that rain down when she loses
      const n = 46, mat = new THREE.MeshLambertMaterial({ color: '#ffffff' }); F.own.push(mat);
      const im = P.rain = new THREE.InstancedMesh(F.geo.box, mat, n); im.frustumCulled = false; im.visible = false; F.root.add(im);
      const R = seeded(29), c = new THREE.Color();
      P.drops = Array.from({ length: n }, (_, i) => { im.setColorAt(i, c.set(i % 3 ? IVORY : i % 2 ? GOLD : '#4a3a5a')); return { x: (R() - .5) * 22, z: -7 + R() * 18, at: .9 + R() * 2.4, spin: R() * 6, yaw: R() * 3 }; });
    }

    function newChain(F) {
      const S = F.S, ph = phase(F);
      S.seq++; S.lay = (ph - 1) * 2 + (S.seq % 2); S.turned = 0;
      F.go(0); F.warned = 0; F.stomp = 0;
    }
    function morph(F) {
      const S = F.S;
      newChain(F); S.ft = 0; F.fist = 1.5; F.spawn = 1;
      for (let i = 0; i < DOLLS; i++) S['s' + i] = S['w' + i] = 0;
    }
    // the soldiers hop at you and fall flat on your feet; one bonk sorts them out, until they start to fall
    function march(F, dt) {
      const S = F.S, ph = phase(F), max = F.alive().length > 1 ? [2, 3, 3][ph - 1] : [1, 2, 2][ph - 1];
      F.spawn = (F.spawn ?? 2.6) - dt;
      let out = 0, free = -1;
      for (let i = 0; i < DOLLS; i++) if (S['s' + i]) out++; else if (free < 0) free = i;
      if (F.spawn <= 0 && out < max && free >= 0 && S.st !== 4) { F.spawn = [4, 3.6, 4][ph - 1]; S['s' + free] = pack(rand(-7, 7), rand(-7.5, -6)); S['w' + free] = 0; }
      for (let i = 0; i < DOLLS; i++) {
        const at = soldier(F, i);
        if (!at) continue;
        const [x, z] = at, w = S['w' + i];
        if (w) { if (S.t - w > 1.7) S['s' + i] = S['w' + i] = 0; continue; }
        if (F.struck(x, z, .55, 1.6, floorAt(F, z)).length) { S['s' + i] = 0; continue; }
        const q = F.nearest(x, z);
        if (!q || S.st === 4) continue;
        const d = hyp(q.x - x, q.z - z);
        if (d < 2.6) { S['w' + i] = r2(S.t); F.warn({ x, y: floorAt(F, z), z, dir: angle(q.x - x, q.z - z), len: 3.6, width: 1.7, time: .95, dmg: 10, knock: 9, color: '#ff4a6a' }); }
        else { const v = (2.4 + ph * .3) * dt / d; S['s' + i] = pack(x + (q.x - x) * v, z + (q.z - z) * v); }
      }
    }
    function host(F, dt) {
      const S = F.S, ph = phase(F), L = lay(F);
      march(F, dt);
      // the golem brings a fist down on somebody
      if (ph === 3 && S.st < 3 && F.alive().length && (F.fist = (F.fist ?? 3) - dt) <= 0) {
        F.fist = F.alive().length > 1 ? 3.8 : 5.5;
        const a = F.alive(), q = a[(F.punch = (F.punch ?? 0) + 1) % a.length];
        S.fx = r2(q.x); S.fz = r2(q.z); S.ft = r2(S.t);
        F.warn({ x: q.x, y: floorAt(F, q.z), z: q.z, r: 2.6, time: 1.25, dmg: 15, knock: 13, color: '#ffb02e' });
      }
      if (S.st === 0) {
        // a gold one can be turned early, while the chain is still going up
        if (S.stt > .7) L.gold.forEach((g, i) => { const d = L.main[g]; if (!(S.turned >> i & 1) && F.struck(d.x, d.z, .9, 1.7, floorAt(F, d.z)).length) S.turned += 1 << i; });
        // she stamps a stilt: rings run out across the floor from under her, stand between them
        if (!F.stomp && S.stt > .5) {
          F.stomp = 1;
          (ph === 3 ? [[14, 9.5], [21, 16.5]] : ph === 2 ? [[13, 8], [20, 15]] : [[16, 11]]).forEach(([r, w], i) => F.warn({ x: PIVOT[0], y: ph > 1 ? 1.8 : 0, z: PIVOT[1], r, width: w, fx: 'wave', time: 1.25 + i * .55, dmg: 13, color: '#ffb02e' }));
        }
        if (S.stt > setup(F) + (S.seq ? 0 : 1)) { F.go(1); F.warned = -1; F.warnedBack = -1; F.ran = 0; }
      } else if (S.st === 1) {
        const f = front(F), r = rate(F);
        L.gold.forEach((g, i) => {
          if (S.turned >> i & 1 || f > g - .35) return;
          const d = L.main[g];
          if (F.struck(d.x, d.z, .9, 1.7, floorAt(F, d.z)).length) S.turned += 1 << i;
        });
        const last = L.gold[L.gold.length - 1], turned = all(F) && f >= last;
        // mark where each one will land, a second ahead
        const mark = (list, k) => { const d = list[k]; if (d) F.warn({ x: d.x, y: floorAt(F, d.z), z: d.z, dir: d.dir, len: 3.3, width: 2, time: clamp(1 / r * 3.2, .8, 1.2), dmg: 11, knock: 10, color: '#ff7a5a' }); };
        const lead = r * clamp(1 / r * 3.2, .8, 1.2);
        // and she keeps stamping while you run: one more ring, two from act two
        if (S.stt > 1.4 + (F.ran ?? 0) * 2.2 && (F.ran ?? 0) < (ph === 2 ? 2 : 1)) {
          const [ring, inner] = [[14, 9], [20, 15]][((F.ran ?? 0) + S.seq) % 2];
          F.ran = (F.ran ?? 0) + 1; F.warn({ x: PIVOT[0], y: ph > 1 ? 1.8 : 0, z: PIVOT[1], r: ring, width: inner, fx: 'wave', time: 1.2, dmg: 12, color: '#ffb02e' });
        }
        for (let k = F.warned + 1; k <= Math.min(f + lead, L.main.length - 1); k++) { if (all(F) && k > last) break; mark(L.main, k); F.warned = k; }
        if (all(F)) for (let j = F.warnedBack + 1; j <= Math.min(f - last + lead - 1, L.back.length - 1); j++) { mark(L.back, j); F.warnedBack = j; }
        if (turned) { if (f - last >= L.back.length + 1) F.go(3); }
        else if (f >= L.main.length + 2.5) { S.miss = Math.min(9, S.miss + 1); F.say('Dame', 'Oh, what a lovely clatter. Again! Again!', '#f4f0e0'); newChain(F); }
      } else if (S.st === 3) {
        if (S.stt > 1.15) F.open(4);
      } else if (S.st === 4) {
        if (F.combo(F.crew.length > 1 ? 3 : 5)) { S.miss = 0; F.go(5); }      // alone, one tumble can clear a whole act
        else if (S.stt > (S.miss >= 4 ? 6 : 3.6)) F.go(5);
      } else if (S.stt > 1.7) newChain(F);
    }

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, b = F.b, st = S.st, stt = S.stt, dead = F.dead, intro = b.intro > 0 ? b.intro : 0, L = lay(F), ph = phase(F);
      const f = front(F), r = rate(F), dummy = F.dummy ??= new THREE.Object3D(), turned = all(F), last = L.gold[L.gold.length - 1];
      const used = P.sets.map(() => 0);
      // how far domino number k of the run has risen (0..1) and tipped over (radians)
      const rise = (k, n) => st === 0 ? ramp(stt, k / n * (setup(F) - .9), k / n * (setup(F) - .9) + .4) : st === 5 ? 1 - ramp(stt, 0, .5) : 1;
      const tip = k => f < 0 ? 0 : Math.min(1, Math.max(0, (f - k) / (r * .42))) ** 2 * 1.32;
      const place = (d, up, lean, n) => {
        if (up <= .01) return;
        const im = P.sets[n % 6], i = used[n % 6]++;
        if (i >= 12) return;
        // tipping about the front edge of its foot
        const e = .25, s = Math.sin(d.dir), c = Math.cos(d.dir), back = -e * Math.cos(lean), y = e * Math.sin(lean);
        dummy.position.set(d.x + s * (e + back), floorAt(F, d.z) + y + (up - 1) * 3.6 + (up < 1 ? Math.sin(up * Math.PI) * .8 : 0), d.z + c * (e + back));
        dummy.rotation.set(lean, d.dir, 0, 'YXZ'); dummy.scale.set(1, up, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      };
      const live = !intro && !dead;
      if (live) {
        L.main.forEach((d, k) => { if (!L.gold.includes(k)) place(d, rise(k, L.main.length), turned && k > last ? 0 : tip(k), k * 5 + 1); });
        const appear = turned ? (F.backAt ??= t) : (F.backAt = undefined);
        if (turned) L.back.forEach((d, j) => place(d, st === 5 ? 1 - ramp(stt, 0, .5) : st === 1 ? ramp(t, appear + j * .05, appear + j * .05 + .3) : 1, tip(last + j + 1), j * 3 + 2));
      }
      P.sets.forEach((im, i) => { im.count = Math.min(12, used[i]); im.instanceMatrix.needsUpdate = true; });
      // the gold ones
      P.gold.forEach((G, i) => {
        const k = L.gold[i], on = live && k !== undefined && rise(k, L.main.length) > .05;
        G.g.visible = on; if (!on) return;
        const d = L.main[k], done = !!(S.turned >> i & 1), up = rise(k, L.main.length), lean = tip(k);
        G.g.position.set(d.x, floorAt(F, d.z), d.z); G.slab.position.y = (up - 1) * 3.6; G.slab.rotation.order = 'YXZ';
        const home = L.back[0], yaw = done && i === L.gold.length - 1 && home ? angle(home.x - d.x, home.z - d.z) : d.dir;
        F.yaw ??= [0, 0]; const want = done ? (i === L.gold.length - 1 ? yaw : d.dir + TAU) : d.dir;
        F.yaw[i] = dt && done ? F.yaw[i] + wrap(want - F.yaw[i]) * Math.min(1, dt * 14) : done && !dt ? want : d.dir;
        G.slab.rotation.set(lean, F.yaw[i], 0);
        const open = !done && f < k - .35 && st !== 5;
        G.ring.visible = G.arrow.visible = open;
        if (open) { G.ring.scale.setScalar(1.7 + Math.sin(t * 7) * .12); G.arrow.position.y = 4.9 + Math.abs(Math.sin(t * 5)) * .6; G.arrow.rotation.y = t * 2.5; }
        if (F.changed('turn' + i, done) && done) { F.tone(523, 1046, .3, 'square', .16); F.tone(784, 1568, .3, 'triangle', .12, .1); F.emit(d.x, floorAt(F, d.z) + 2, d.z, [GOLD, '#fff4a0', '#ffffff'], { n: 36, speed: 7, up: 5 }); F.shake(.3); F.float(d.x, 5, d.z, i < L.gold.length - 1 ? 'PRIMED!' : L.gold.length > 1 && !turned ? 'TURNED (1 left)' : 'TURNED!', '#ffd84a'); if (F.once('turned')) F.say('Nib', 'It turns! The chain is curving back at her!', '#7dff8a'); }
      });
      // chalk arrows: white ahead of the wave, gold on the way home
      const c = [0, 0];
      const chalk = (d, gold) => { const n = gold ? 1 : 0; if (c[n] < 56) put(P.chalk[n], c[n]++, d.x + Math.sin(d.dir) * .9, floorAt(F, d.z + Math.cos(d.dir) * .9) + .02, d.z + Math.cos(d.dir) * .9, 0, d.dir); };
      if (live && (st === 0 || st === 1)) {
        L.main.forEach((d, k) => { if (rise(k, L.main.length) > .5 && f < k) chalk(d, false); });
        L.back.forEach((d, j) => { if (turned && f < last + j + 1 || st === 0 && stt > setup(F) - .9 && (j + Math.floor(t * 6)) % 3 === 0) chalk(d, true); });
      }
      P.chalk.forEach((im, n) => im.count = c[n]);
      // the soldiers
      P.dolls.forEach((m, i) => {
        const at = live ? soldier(F, i) : null;
        if (!at) { if (m.g.visible && live) { F.emit(m.x, floorAt(F, m.z) + 1, m.z, [IVORY, INK, '#ffffff'], { n: 22, speed: 6, up: 5, size: .26 }); F.tone(900, 200, .12, 'square', .12); } m.g.visible = false; m.x = undefined; return; }
        if (m.x === undefined) { [m.x, m.z] = at; F.emit(at[0], floorAt(F, at[1]) + .6, at[1], [IVORY, GOLD], { n: 14, speed: 4, up: 4 }); }
        const k = dt ? 1 - Math.exp(-14 * dt) : 1, px = m.x, pz = m.z, w = S['w' + i];
        m.x += (at[0] - m.x) * k; m.z += (at[1] - m.z) * k; m.g.visible = true;
        m.g.position.set(m.x, floorAt(F, m.z) + (w ? 0 : Math.abs(Math.sin(t * 7 + i * 2)) * .55), m.z);
        if (!w && hyp(m.x - px, m.z - pz) > .005) m.g.rotation.y = angle(m.x - px, m.z - pz);
        // rears back, then flat on its face
        const u = w ? t - w : 0;
        m.tip.rotation.x = u > 0 ? (u < .75 ? -ramp(u, 0, .5) * .45 + Math.sin(t * 30) * .05 : lerp(-.45, 1.55, ramp(u, .75, .95))) : Math.sin(t * 7 + i * 2) * .12;
        if (F.changed('flop' + i, u > .93) && u > .93) { F.tone(200, 60, .2, 'square', .16); F.emit(m.x, floorAt(F, m.z) + .2, m.z, [IVORY_D, '#ffffff'], { n: 12, speed: 4, up: 2 }); }
      });
      // herself: sways on her stilts, flicks, teeters, topples, and climbs back up
      const sway = Math.sin(t * 1.15) * .055 + Math.sin(t * 2.7) * .015, enter = intro ? 1 - ramp(intro, .4, 2.6) : 1;
      let fall = 0;
      if (st === 3) fall = clamp((stt - .35) / .8, 0, 1) ** 2 * 1.44; else if (st === 4) fall = 1.44 - Math.max(0, Math.sin(Math.min(1, stt * 3) * Math.PI)) * .08; else if (st === 5) fall = 1.44 * (1 - ramp(stt, .1, 1.5));
      const teeter = st === 3 && stt < .35 ? Math.sin(stt * 40) * .06 : 0;
      // the floor stands up: every device raises its own terraces, carrying its own goblin
      const tiered = !dead && !intro && ph > 1, me = ctx.me;
      if (F.shape(tiered ? 2 : 1) && F.was) {
        TIERS.forEach((_, i) => F.piece('tier' + i, { on: tiered }));
        F.riseAt = t;
        F.shake(1.1); F.tone(50, 200, 1.8, 'sawtooth', .24); F.emit(0, .3, -2, [IVORY, '#c8a070', '#8a6a6a'], { n: 110, speed: 10, up: 6, size: .36 });
        if (tiered) { F.callout('THE BALLROOM RISES!'); F.say('Dame', 'A flat floor is SO last season. Up we go, darlings!', '#f4f0e0'); F.say('Nib', 'Up the ramps after the gold dominoes! Mind her rings!', '#7dff8a'); }
      }
      const risen = tiered ? ramp(t, F.riseAt ?? -9, (F.riseAt ?? -9) + 1.8) : 0;
      if (tiered && F.settled !== F.riseAt || tiered && risen < 1) {
        TIERS.forEach((_, i) => F.piece('tier' + i, { y: TIER_Y[i] + (risen - 1) * 3.9 }));
        if (risen >= 1) F.settled = F.riseAt;
      }
      // nobody gets left inside a step
      if (me && !dead && tiered) { const top = TIER(me.z) + (risen - 1) * 3.9; if (me.y < top - .3) F.put(me.x, Math.max(0, top), me.z); }
      const base = risen * 3.6, sz = sizeOf(F), g2 = F.grow(2), g3 = F.grow(3), changing = S.mo > 0 && !dead, turn = changing ? 1 - S.mo / 2.8 : 0;
      const hop = changing ? Math.sin(turn * Math.PI) * 3 : 0;
      // thrown from the golem, she sits dazed on the floor where you can reach her
      const golemed = g3 > .02, thrown = !golemed || st !== 3 && st !== 4 && st !== 5 || changing ? 0 : st === 3 ? clamp((stt - .35) / .8, 0, 1) : st === 4 ? 1 : 1 - ramp(stt, .1, 1.5);
      P.her.position.set(PIVOT[0], -(1 - enter) * 15 + base + hop, PIVOT[1]);
      P.her.rotation.set(golemed ? teeter : fall + teeter - (st === 1 ? .04 : 0), changing ? ease(turn) * TAU * 3 : 0, golemed || fall > .05 ? 0 : sway);
      P.her.scale.setScalar(sz * (changing ? 1 + Math.sin(t * 21) * .07 : 1));
      if (!golemed) P.her.position.y -= (base - floorAt(F, headZ(F))) * clamp(fall / 1.44, 0, 1);          // head on the floor, wherever that is
      else {
        const ride = base + 9 * g3;
        P.her.position.set(PIVOT[0], lerp(lerp(base, ride, g3) + hop * (1 - g3), floorAt(F, THROWN), thrown) + Math.sin(thrown * Math.PI) * 5, lerp(PIVOT[1], THROWN - .6, thrown));
      }
      P.her.scale.multiplyScalar(1 - .2 * g3 * (1 - thrown));
      P.stilts.forEach(sl => { const step = st === 0 ? Math.max(0, Math.sin(t * 5 + (sl.s > 0 ? Math.PI : 0))) : 0; sl.g.visible = g2 < .5; sl.g.position.y = step * .55; sl.g.rotation.x = -step * .12; sl.g.rotation.z = fall > .5 ? sl.s * .12 : 0; });
      // the spider legs
      P.legs.forEach((l, i) => {
        l.g.visible = g2 > .02 && g3 < .5 && !dead && !intro;
        if (!l.g.visible) return;
        const step = Math.sin(t * (st === 0 ? 8 : 5) + i * 2.2), down = clamp(fall / 1.44, 0, 1), r = (6.8 + down * 1.6) * g2;
        const hy = P.her.position.y + 3.9 * sz * (1 - down * .8), hx = PIVOT[0], x = hx + Math.sin(l.a) * r, z = PIVOT[1] + Math.cos(l.a + step * .06) * r;
        span(l.g, hx, hy, PIVOT[1], x, lerp(hy, floorAt(F, z) + .15 + Math.max(0, step) * .7 * (1 - down), g2), z);
      });
      // the golem, and its fists
      P.golem.visible = golemed && !dead;
      if (golemed) {
        const crumble = st === 3 ? clamp((stt - .2) / .7, 0, 1) : st === 4 ? 1 : st === 5 ? 1 - ramp(stt, .2, 1.5) : 0;
        P.golem.position.y = base - (1 - g3) * 11;
        P.golem.rotation.set(crumble * -.28, 0, Math.sin(t * 1.6) * .03 + teeter);
        P.golem.scale.set(1 + crumble * .25, 1 - crumble * .62, 1 + crumble * .2);
      }
      P.fists.forEach(a => {
        a.arm.visible = a.hand.visible = golemed && !dead && st !== 4 && st !== 3;
        if (!a.arm.visible) return;
        const sx = PIVOT[0] + a.s * 3.8, sy = base + 8.4 * g3 + hop, since = S.ft ? t - S.ft : 9, mine = (S.fx < 0 ? -1 : 1) === a.s;
        let x = sx + a.s * 2 + Math.sin(t * 1.7 + a.s) * .5, y = base + 4 * g3 + Math.sin(t * 2.3 + a.s) * .6, z = PIVOT[1] + 2.5;
        if (mine && since < 2) {
          const up = ramp(since, 0, .8), hit = ramp(since, 1.08, 1.25), back = ramp(since, 1.55, 2), fy = floorAt(F, S.fz);
          const tx = lerp(S.fx, x, back), ty = lerp(lerp(lerp(y, fy + 11, up), fy + 1.1, hit), y, back), tz = lerp(lerp(lerp(z, S.fz, up), S.fz, hit), z, back);
          x = tx; y = ty; z = tz;
          if (F.changed('punch' + a.s, hit > .9) && hit > .9) { F.shake(.8); F.tone(80, 30, .5, 'sawtooth', .3); F.ring(S.fx, fy + .1, S.fz, '#ffb02e', 4, .35); F.emit(S.fx, fy + .4, S.fz, [IVORY, '#c8a070'], { n: 30, speed: 8, up: 5, size: .3 }); }
        }
        a.hand.position.set(x, y, z); a.hand.scale.setScalar(Math.max(.1, g3));
        span(a.arm, sx, sy, PIVOT[1], x, y + .8, z);
      });
      const flick = st === 0 ? ramp(stt, setup(F) - .9, setup(F) - .2) : 0, snap = st === 1 ? 1 - ramp(stt, 0, .25) : 0;
      P.top.rotation.set((st === 1 ? .1 : 0) + snap * .12 + (golemed && st === 4 ? Math.sin(t * 2.5) * .12 : 0), Math.sin(t * .6) * .12, fall > .05 ? 0 : -sway * .6);
      P.top.position.y = lerp(3.9, st === 4 || st === 3 ? .2 : 1, g3);
      const down = st === 4;
      P.head.rotation.set(down ? -1.1 + Math.sin(t * 3) * .06 : st === 1 ? .2 : Math.sin(t * .9) * .05, down ? Math.sin(t * 5) * .2 : Math.sin(t * .5) * .25, down ? Math.sin(t * 7) * .12 : sway);
      const shut = down || Math.sin(t * 2.1) > .97;
      for (const e of P.eyes) { e.o.visible = !shut; e.c.visible = shut; }
      P.ooh.visible = st === 3 || down || st === 1 && turned; P.mouth.visible = !P.ooh.visible; P.mono.visible = !down;
      for (const a of P.arms) {
        const s = a.s;
        let x = Math.sin(t * 1.4 + s) * .12, z = s * (.5 + Math.sin(t * 1.1) * .08), bend = -.7;
        if (s > 0 && flick) { x = -1.3 * flick; z = s * .2; bend = -.2 - .5 * flick; }
        if (s > 0 && st === 1) { x = -1.3 - snap * .7; z = s * .2; bend = -.2; }
        if (s < 0) { bend = -1.5 + Math.sin(t * 7) * .12; x = -.5; }
        if (st === 3 || down) { x = -2.6 + Math.sin(t * 9 + s) * (st === 3 ? .5 : .1); z = s * .8; bend = -.2; }
        a.sh.rotation.set(x, 0, z); a.el.rotation.x = bend;
      }
      if (F.changed('st', st)) {
        if (st === 0 && !intro) { F.tone(200, 600, .5, 'square', .08); if (F.once('hello')) { F.say('Dame', 'Darlings! Do stand just THERE. I have built you something.', '#f4f0e0'); F.say('Nib', 'Bonk the GOLD domino before the wave gets to it!', '#7dff8a'); } }
        if (st === 1) { F.tone(900, 500, .08, 'square', .2); F.float(L.main[0].x, 4.6, L.main[0].z, 'flick!', '#ffffff'); }
        if (st === 3) { F.callout('TIMBERRR!'); F.tone(700, 80, 1.1, 'sawtooth', .2); F.say('Dame', 'No no no, not MY stilts! Not the STILTS!', '#f4f0e0'); }
        if (st === 4) { F.shake(1.1); F.tone(70, 30, .8, 'sawtooth', .3); F.tone(150, 50, .4, 'square', .18); F.emit(0, floorAt(F, headZ(F)) + .4, headZ(F), [IVORY, '#c8a070', '#ffffff'], { n: 70, speed: 10, up: 5, size: .34 }); for (let i = 0; i < 3; i++) F.ring(0, floorAt(F, headZ(F)) + .1, headZ(F), '#ffffff', 3 + i * 2.4, .4 + i * .15); if (F.once('down')) F.say('Nib', 'She is down! Bonk her before she gets up!', '#7dff8a'); }
      }
      if (st === 1) { const hit = Math.floor(f - r * .25); if (F.changed('clack', hit) && hit >= 0 && hit < L.main.length + L.back.length) { F.tone(1100 - (hit % 8) * 55, 300, .07, 'square', .12); F.shake(.08); const d = turned && hit > last ? L.back[hit - last - 1] : L.main[hit]; if (d) F.emit(d.x + Math.sin(d.dir) * 2.2, floorAt(F, d.z) + .25, d.z + Math.cos(d.dir) * 2.2, [IVORY_D, '#ffffff'], { n: 8, speed: 3, up: 2, size: .2 }); if (d && me) { const u = clamp((me.x - d.x) * Math.sin(d.dir) + (me.z - d.z) * Math.cos(d.dir), 0, 3.3); if (hyp(me.x - d.x - Math.sin(d.dir) * u, me.z - d.z - Math.cos(d.dir) * u) < 1) F.status('flat', { dur: 1.3 }); } } }
      if (F.changed('ph', ph) && !dead && !intro) {
        if (ph === 2) F.say('Dame', 'Stilts are for amateurs. Meet my SIX legs, darlings!', '#f4f0e0');
        else { F.say('Dame', 'Every domino you ever knocked over... GET UP!', '#f4f0e0'); F.say('Nib', 'Two golds throw her off! And mind those fists!', '#7dff8a'); }
      }
      if (tiered && L.gold.length > 1 && F.once('two')) F.say('Nib', 'Two gold ones this time! Turn BOTH!', '#7dff8a');
      P.rain.visible = false;
    }

    function death(F, t, dt) {
      const P = F.P, dummy = F.dummy;
      for (const im of P.sets) im.count = 0;
      for (const G of P.gold) G.g.visible = false;
      for (const m of P.chalk) m.count = 0;
      for (const m of [P.golem, ...P.dolls.map(d => d.g), ...P.legs.map(l => l.g), ...P.fists.flatMap(a => [a.arm, a.hand])]) m.visible = false;
      P.her.scale.setScalar(.8); P.stilts.forEach(sl => sl.g.visible = true);
      if (F.shape(1)) { TIERS.forEach((_, i) => F.piece('tier' + i, { on: false })); if (ctx.me && ctx.me.y > .2) F.put(ctx.me.x, 0, ctx.me.z); }
      // the stilts snap, she drops into her own skirt like a mushroom, and it rains dominoes
      const snap = ramp(t, .7, 1.25);
      P.her.rotation.set(t < .7 ? Math.sin(t * 17) * .2 * (1 - t / .7) : 0, 0, t < .7 ? Math.sin(t * 13) * .16 : 0);
      P.her.position.set(PIVOT[0], 0, lerp(PIVOT[1], -6, ramp(t, 0, .7)));
      P.stilts.forEach(sl => { sl.g.rotation.set(-snap * 1.4, 0, sl.s * snap * 1.1); sl.g.position.y = 0; });
      P.top.position.y = lerp(3.9, .5, snap * snap) + (t > 1.25 ? Math.abs(Math.sin((t - 1.25) * 7)) * Math.max(0, 1 - (t - 1.25)) * 1.4 : 0);
      const wob = t > 1.25 ? Math.max(0, .25 - (t - 1.25) * .4) : 0; P.top.scale.set(.86 * (1 + wob), .86, .86 * (1 + wob));
      P.head.rotation.set(t > 1.4 ? .3 : -.3, Math.sin(t * 3) * .4, Math.sin(t * 9) * .2);
      for (const a of P.arms) { a.sh.rotation.set(t < 1.25 ? -2.8 : -.3, 0, a.s * (t < 1.25 ? .9 : 1.3)); a.el.rotation.x = -.4; }
      P.ooh.visible = t < 2.6; P.mouth.visible = !P.ooh.visible;
      if (F.changed('wob', t > .1) && t > .1) { F.say('Dame', 'Oh! Oh dear! Catch me, somebody, I am very tall!', '#f4f0e0'); F.tone(900, 300, .7, 'triangle', .18); }
      if (F.changed('thud', t > 1.25) && t > 1.25) { F.shake(1.2); ctx.flash?.('#ffd0a0'); F.tone(70, 30, .9, 'sawtooth', .3); for (let i = 0; i < 5; i++) F.ring(0, .1 + i * .08, -6, i % 2 ? ROSE : '#ffffff', 3 + i * 2.5, .4 + i * .14); F.emit(0, 1, -6, [IVORY, GOLD, ROSE, '#ffffff'], { n: 90, speed: 12, up: 9, life: 1.8, size: .3 }); }
      if (F.changed('bow', t > 3) && t > 3) { F.say('Dame', 'Well... nobody has ever knocked ME over. Keep a piece.', '#f4f0e0'); [392, 494, 587, 784].forEach((n, i) => F.tone(n, n, .4, 'triangle', .13, i * .16)); }
      P.rain.visible = t > .9;
      if (t > .9) {
        P.drops.forEach((d, i) => {
          const k = Math.max(0, t - d.at), y = Math.max(.14 + (i % 4) * .03, 18 - k * k * 16);
          const down = y < .4;
          dummy.position.set(d.x, t < d.at ? -40 : y, d.z); dummy.rotation.set(down ? HALF : d.spin + k * 5, d.yaw, down ? 0 : k * 3, 'YXZ'); dummy.scale.set(.8, 1.55, .24); dummy.updateMatrix(); P.rain.setMatrixAt(i, dummy.matrix);
          if (F.changed('d' + i, down) && down && i % 3 === 0) F.tone(1200 - i * 12, 500, .05, 'square', .08);
        });
        P.rain.instanceMatrix.needsUpdate = true;
      }
    }

    return boss({
      name: 'Dame Domino', title: 'One tap and it all comes down', color: '#ffe0a0', radius: 1.6, height: 8, pips: 15,
      keys: ['lay', 'turned', 'miss', 'fx', 'fz', 'ft', 's0', 's1', 's2', 's3', 'w0', 'w1', 'w2', 'w3'], initial: {},
      stages: [10, 5], stageCall: ['SIX LEGS!', 'THE DOMINO GOLEM!'], morph, core: F => [0, 5, PIVOT[1]],
      cheer: ['CLATTER!', 'DOWN SHE GOES!', 'LOVELY TUMBLE!', 'WHAT A CRASH!'], finish: 'ALL FALL DOWN!',
      at: [PIVOT[0], 0, PIVOT[1]], map, build, host, view, death,
      takeover(F) { F.fist = 2; F.spawn = 2; F.ran = 2; F.warned = Math.floor(front(F) + 2); F.warnedBack = Math.floor(front(F) - lay(F).gold[lay(F).gold.length - 1] + 1); F.stomp = F.S.stt > 1 ? 1 : 0; },
      weak: F => F.S.st !== 4 || F.S.pips <= 0 || F.S.stt < .2 ? null : { x: 0, y: floorAt(F, headZ(F)), z: headZ(F), r: 1.7, height: 3 },
      pipAt: F => [0, (F.S.st === 4 ? 6 : [10, 12, 14.5][phase(F) - 1]) + (phase(F) > 1 ? 3 : 0), F.S.st === 4 ? headZ(F) : -11.4],
      cam: { dist: 16.5, pitch: .6, lift: 3.6 },
      camera: F => phase(F) > 1 ? { dist: 17.5, pitch: .7, lift: 3.4 } : { dist: 16.5, pitch: .6, lift: 3.6 },
      shot: { look: () => [0, 5.6, -10], near: 13, far: 30 },
      hud: F => F.S.st === 0 ? 'Watch the path. Get near the gold one' : F.S.st === 1 ? (all(F) ? 'It is going back to her!' : phase(F) === 3 ? 'BONK BOTH gold dominoes!' : 'BONK the gold domino!') : F.S.st === 4 ? 'BONK her!' : F.S.st === 3 ? 'TIMBER!' : 'She climbs back up...'
    });
  })();

  /* =====================================================================
     7. THE REFEREE, who makes the rules up and is bound by them too
     Trick him into breaking his own rule three times and bonk each card he has to give himself.
     ===================================================================== */
  const referee = (() => {
    const GOLDS = [[-5.6, -.8], [5.6, -.8], [0, 6.6]], GONG = [0, -6.9], NAMES = ['HANDS OFF THE BALL!', 'NOBODY TOUCHES GOLD!', 'NOBODY MOVES WHEN I LOOK!', 'THIS HALF IS CLOSED!', 'NO STANDING STILL!', 'KEEP OFF THE LINES!'];
    const WHITE = '#f6f4ff', INK = '#1a1426', SILVER = '#d0dcf0', SILVER_D = '#8894b8', GOLD = '#ffc83d', GOLD_D = '#a87420', RED = '#ff3a4a', YELLOW = '#ffe03a', SKIN = '#e8b890', TURF = '#2a8a86';
    const trick = F => ((5 - F.S.pips) % 3 + 3) % 3;
    const watching = F => F.S.st === 1 && F.S.rule === 2 && F.S.stt % 4.8 > 1.8;
    const easy = F => F.S.miss >= 4;
    // half time (two cards down): the pitch splits down the middle and yawns open over the stars, one plank across
    const split = F => F.S.pips <= 3;
    // (it holds its breath for the freeze rule, so that being carried never counts as moving)
    const gapOf = F => F.gap ?? 0, plankZ = F => F.pz ?? 2;
    const drift = (F, dt) => {
      const S = F.S, on = split(F) && !F.dead, still = S.rule === 2, k = dt ? Math.min(1, dt * 3) : 1;
      const gap = !on ? 0 : still ? 1.1 : (S.pips <= 1 ? 3.3 : 2.5) * (.5 - .5 * Math.cos(S.t * TAU / 9));
      F.gap = gapOf(F) + (gap - gapOf(F)) * k;
      F.pz = plankZ(F) + ((still ? 2 : 2 + 6 * Math.sin(S.t * .55)) - plankZ(F)) * k;
    };
    const golds = F => { const o = gapOf(F); return split(F) ? [[-5.6 - o, -.8], [5.6 + o, -.8], [5.6 + o, 6.6]] : GOLDS; };
    const gongAt = F => split(F) ? [-6.4 - gapOf(F), GONG[1]] : GONG;
    const BIN = [0, 14.4];

    function map() {
      return {
        name: 'The Endless Stadium', line: 'The rules are whatever he blows.',
        theme: { sky: ['#070c26', '#2a4a86'], fog: [40, 130], sun: '#e8f4ff', light: [1, 1.02, 1.08], air: ['#ffffff', '#ffe890'], abyss: { type: 'stars', colors: ['#060a1c', '#1a2a5a', '#ffffff'] } },
        floorY: -12,
        palette: { top: TURF, side: '#e8e4f4', under: '#2a2c4a', trim: '#ffe03a', pattern: 'sand' },
        skins: { plank: { top: '#c8904c', side: '#7a4a2a', under: '#4a2c18', trim: '#ffe03a', pattern: 'wood' } },
        pieces: [{ k: 'deck', id: 'pitch', dynamic: true, x: 0, y: 0, z: 2, w: 23, d: 21, thick: 1.2 },
          ...[-1, 1].map((s, i) => ({ k: 'deck', id: 'half' + i, x: s * 5.75, y: 0, z: 2, w: 11.5, d: 21, thick: 1.2, on: false })),
          { k: 'deck', id: 'plank', skin: 'plank', x: 0, y: 0, z: 2, w: 9, d: 2.4, thick: .4, open: true, on: false }, { k: 'deck', x: BIN[0], y: 0, z: BIN[1], w: 7, d: 2.4, thick: .8 }],
        start: [0, 0, 8], checkpoints: [[0, 0, 8]], marks: { start: [0, 0, 8], boss: [0, 0, -5] }, zones: [],
        art(a) {
          const R = seeded(107);
          // the drop into the stars
          a.box(0, -12, 2, 14, 2, 12, '#14163a', 'brick'); for (let x = -6; x <= 6; x += 4) a.glow(x, -11, 8.06, 1.4, .5, .08, '#8ae8ff');
          // banked seats crammed with a flickering crowd, on three sides
          const COL = ['#ff5a6a', '#ffe03a', '#5ac8ff', '#8aff7a', '#ff9ad8', '#c8a0ff', '#ffffff', '#ff9a3a'];
          const seat = (x, y, z) => { a.box(x, y + .32, z, .56, .66, .56, a.pick(COL), 'cloth'); a.box(x, y + .86, z, .42, .42, .42, a.pick(['#f2c8a0', '#8ac86a', '#c89a7a', '#8ab8e8']), 'plain'); };
          for (const s of [-1, 1]) for (let tier = 0; tier < 5; tier++) {
            const x = s * (15 + tier * 1.5), y = -2.6 + tier * 1.25;
            a.box(x, y - .5, 2, 1.5, 1, 24, tier % 2 ? '#3a3e74' : '#444a86', 'stone'); a.box(x - s * .76, y - .05, 2, .08, .12, 24, SILVER_D, 'metal');
            for (let z = -9.4; z <= 13.6; z += 1.05) if (R() < .8) seat(x, y, z + (R() - .5) * .2);
          }
          for (let tier = 0; tier < 4; tier++) { const z = -15.5 - tier * 1.5, y = -2 + tier * 1.3; a.box(0, y - .5, z, 26, 1, 1.5, tier % 2 ? '#3a3e74' : '#444a86', 'stone'); for (let x = -12.4; x <= 12.4; x += 1.05) if (R() < .8) seat(x + (R() - .5) * .2, y, z); }
          a.box(0, -5.6, -18, 26.4, 6, 7, '#1c2048', 'brick');
          // four floodlight towers
          for (const [x, z] of [[-20, -16], [20, -16], [-22.5, 17], [22.5, 17]]) {
            a.box(x, 2, z, .8, 22, .8, SILVER_D, 'metal'); for (let y = -8; y < 13; y += 2) a.box(x, y, z, 1.3, .18, 1.3, '#5a6488', 'metal');
            a.box(x, 14, z, 5, 3, .6, '#2a2c4a', 'metal'); for (let i = -1; i <= 1; i++) for (let j = 0; j < 2; j++) a.glow(x + i * 1.45, 13.4 + j * 1.25, z + (z < 0 ? .36 : -.36), 1.1, .9, .1, '#fffbe0');
          }
          // the great scoreboard
          a.box(0, 13, -22.6, 16, 6.4, .8, '#14163a', 'metal'); for (const s of [-1, 1]) { a.box(s * 8.2, 13, -22.4, .5, 7, 1.1, GOLD_D, 'metal'); a.box(s * 6, 4, -22.8, .7, 12, .7, SILVER_D, 'metal'); }
          for (const y of [9.7, 16.3]) a.box(0, y, -22.4, 16.8, .4, 1.1, GOLD_D, 'metal');
          const fl = { box: (x, y, z, w, h, d, c) => a.glow(x, y, z, w, h, d, c) };
          word(fl, 'REF 9999', 0, 14.4, -22.1, .34, '#ff6a6a'); word(fl, 'YOU 0', 0, 11.6, -22.1, .34, '#8aff9a');
          a.sparkle(0, 9, 2, 14, ['#ffffff', '#ffe890', '#8ae8ff'], 2.6, -.4);
          a.sparkle(0, -6, 2, 5, ['#ffffff', '#8ae8ff'], 3, .5);
        }
      };
    }

    function build(F) {
      const P = F.P = {};
      const root = P.root = group(F.root); root.scale.setScalar(.84);
      const hips = P.hips = group(root, 0, 3.5, 0);
      P.legs = [-1, 1].map(s => {
        const hip = group(hips, s * .62, 0, 0);
        model(hip, b => { b.box(0, -.5, 0, .9, 1.1, .9, INK, 'cloth'); b.box(s * .42, -.5, 0, .1, 1, .2, WHITE); b.box(0, -1.45, 0, .5, .9, .5, SKIN); }, { see: true });
        const knee = group(hip, 0, -1.9, 0);
        model(knee, b => { b.box(0, -.66, 0, .48, 1.3, .48, INK, 'cloth'); for (const y of [-.22, -.5]) b.box(0, y, 0, .54, .12, .54, WHITE); b.box(0, -1.38, .28, .8, .44, 1.34, '#2a2436', 'cloth'); b.box(0, -1.56, .28, .86, .12, 1.4, WHITE); }, { see: true });
        return { s, hip, knee };
      });
      model(hips, b => { b.box(0, .05, 0, 2.1, .7, 1.25, INK, 'cloth'); b.box(0, .44, 0, 2.2, .2, 1.34, GOLD, 'metal'); }, { see: true });
      const chest = P.chest = group(hips, 0, .5, 0);
      model(chest, (b, l) => {
        for (let i = -5; i <= 5; i++) { const x = i * .24, h = 3 - Math.abs(i) * .03; b.box(x, h / 2, 0, .245, h, 1.4 - Math.abs(i) * .05, i & 1 ? INK : WHITE, 'cloth'); }
        for (const s of [-1, 1]) { blob(b, s * 1.5, 2.6, 0, .6, .52, .66, WHITE, 'cloth', 3); b.box(s * .42, 3.12, .62, .8, .5, .2, INK, 'cloth', 0, 0, s * .5); }
        b.box(.66, 2.1, .76, .72, .84, .1, INK); l.box(.66, 2.2, .84, .34, .44, .04, YELLOW); l.box(-.66, 2.3, .76, .5, .5, .05, GOLD, 'plain', 0, 0, .785);
        for (let k = 0; k < 9; k++) { const u = k / 8; b.box(-.7 + u * 1.4, 2.95 - Math.sin(u * Math.PI) * 1.05, .78, .15, .15, .08, RED, 'cloth'); }
        b.box(0, 1.76, .86, .5, .36, .3, SILVER, 'metal'); b.box(0, 1.76, 1.1, .24, .2, .24, SILVER_D, 'metal'); b.box(0, 3.3, 0, .6, .7, .6, SKIN);
      }, { see: true });
      // a silver whistle where his head should be
      const head = P.head = group(chest, 0, 4.6, 0);
      model(head, (b, l) => {
        blob(b, 0, 0, -.2, 1.3, 1.22, 1.3, SILVER, 'metal', 8);
        b.box(0, -.12, 1.3, 1.5, .92, 1.5, SILVER, 'metal'); b.box(0, -.12, 2.1, 1.66, 1.08, .24, SILVER_D, 'metal'); b.box(0, -.1, 2.24, 1.16, .52, .06, INK);
        b.box(0, .5, .9, .66, .16, .8, INK);                                   // the slot, with the pea inside
        for (const s of [-1, 1]) { b.box(s * 1.33, 0, -.2, .12, 1, 1, SILVER_D, 'metal'); l.box(s * 1.41, 0, -.2, .05, .34, .34, GOLD, 'plain', .785, 0, 0); }
        b.box(0, -1.2, -.7, .5, .3, .5, SILVER_D, 'metal'); ringBoxes(10, .42, (x, y) => b.box(x, -1.62 + y * .7, -.7, .2, .2, .16, SILVER, 'metal'));
        // the peaked cap
        b.box(0, 1.32, -.3, 2.3, .34, 2.2, INK, 'cloth'); b.box(0, 1.66, -.4, 1.8, .42, 1.8, INK, 'cloth'); b.box(0, 1.22, .98, 1.8, .14, .9, INK, 'cloth'); b.box(0, 1.44, .82, 1.9, .2, .14, WHITE); l.box(0, 1.66, .53, .38, .38, .05, GOLD, 'plain', 0, 0, .785);
      }, { see: true });
      P.pea = model(head, (b, l) => blob(l, 0, 0, 0, .24, .24, .24, '#ff7a3a', 'plain', 3), { y: .62, z: .95, shadow: false });
      P.eyes = [-1, 1].map(s => {
        const e = group(head, s * .62, .6, 1.02);
        const o = model(e, (b, l) => { b.box(0, 0, -.06, .74, .66, .16, INK); l.box(0, 0, .03, .6, .52, .08, '#ffffff'); }, { shadow: false });
        const p = model(e, (b, l) => l.box(0, 0, .09, .24, .28, .05, INK), { shadow: false });
        const lid = model(e, b => b.box(0, .02, .08, .74, .62, .12, SILVER_D, 'metal'), { shadow: false });
        const brow = group(e, 0, .48, .1); model(brow, b => b.box(0, 0, 0, .86, .18, .14, INK), { shadow: false });
        return { s, e, o, p, lid, brow };
      });
      P.arms = [-1, 1].map(s => {
        const sh = group(chest, s * 1.6, 2.6, 0);
        model(sh, b => { for (let k = 0; k < 4; k++) b.box(0, -.18 - k * .26, 0, .52, .27, .52, k & 1 ? INK : WHITE, 'cloth'); b.box(0, -1.3, 0, .36, .6, .36, SKIN); }, { see: true });
        const el = group(sh, 0, -1.6, 0);
        model(el, b => { b.box(0, -.7, 0, .34, 1.4, .34, SKIN); b.box(0, -1.2, 0, .46, .3, .46, s < 0 ? RED : INK, 'cloth'); b.box(0, -1.66, 0, .66, .6, .42, WHITE, 'cloth'); b.box(s * -.36, -1.56, .08, .2, .36, .24, WHITE); }, { see: true });
        return { s, sh, el };
      });
      P.cards = [YELLOW, YELLOW, YELLOW, RED, RED].map(c => model(F.root, (b, l) => { l.box(0, 0, 0, 1.5, 2.1, .14, c); b.box(0, 0, 0, 1.68, 2.28, .1, INK); l.box(-.36, .6, .09, .34, .34, .02, '#ffffff', 'plain', 0, 0, .785); l.box(-.36, .6, -.09, .34, .34, .02, '#ffffff', 'plain', 0, 0, .785); }));
      for (const c of P.cards) c.visible = false;
      // the sign with the rule in force, in pictures
      const sign = P.sign = group(F.root);
      model(sign, (b, l) => { b.box(0, 0, -.16, 4.4, 3.4, .22, INK, 'metal'); for (const s of [-1, 1]) { b.box(s * 2.25, 0, -.05, .26, 3.7, .3, SILVER, 'metal'); b.box(0, s * 1.75, -.05, 4.7, .26, .3, SILVER, 'metal'); l.box(s * 2.25, 2, -.05, .36, .36, .36, s < 0 ? RED : YELLOW, 'plain', 0, .785, 0); } }, { see: true });
      const no = l => { for (let k = 0; k < 20; k++) { const t = k / 20 * TAU; l.box(Math.sin(t) * 1.38, Math.cos(t) * 1.38, .16, .46, .24, .08, RED, 'plain', 0, 0, -t); } l.box(0, 0, .18, 2.8, .26, .08, RED, 'plain', 0, 0, -.785); };
      const stick = (l, x, y, s = 1, c = WHITE) => { l.box(x, y + .62 * s, 0, .46 * s, .46 * s, .08, c, 'plain', 0, 0, .785); l.box(x, y, 0, .24 * s, .8 * s, .08, c); l.box(x, y + .18 * s, 0, 1 * s, .18 * s, .08, c); for (const k of [-1, 1]) l.box(x + k * .22 * s, y - .62 * s, 0, .2 * s, .66 * s, .08, c, 'plain', 0, 0, k * .4); };
      P.icons = [
        l => { blob(l, 0, 0, 0, .72, .72, .1, '#ffffff', 'plain', 6); l.box(0, 0, .12, 1.4, .22, .03, RED); l.box(0, 0, .12, .22, 1.4, .03, '#5ac8ff'); },
        l => { l.box(0, -.34, 0, 1.6, .5, .08, GOLD); l.box(-.16, .38, .02, .46, .9, .08, WHITE); l.box(.16, .06, .02, 1, .36, .08, WHITE); },
        l => { stick(l, -.5, -.1); l.box(.55, .2, 0, 1.1, .58, .08, '#ffffff'); l.box(.55, .2, .05, .4, .44, .04, INK); l.box(.55, .2, .06, .14, .18, .02, '#ffffff'); },
        l => { l.box(-.45, 0, 0, .9, 1.8, .06, '#5a6488'); l.box(.45, 0, 0, .9, 1.8, .08, RED); l.box(0, 0, .08, .1, 2.1, .04, '#ffffff'); },
        l => { stick(l, -.2, -.1); for (const [x, y, s] of [[.6, .3, .2], [.9, .7, .26], [1.2, 1.1, .34]]) { l.box(x - .2, y + s / 2, .02, s, .08, .05, '#8ae8ff'); l.box(x - .2, y - s / 2, .02, s, .08, .05, '#8ae8ff'); l.box(x - .2, y, .02, .08, s * 1.3, .05, '#8ae8ff', 'plain', 0, 0, -.785); } },
        l => { for (const x of [-.6, 0, .6]) l.box(x, 0, 0, .16, 1.8, .08, '#ffffff'); l.box(0, 0, .02, 1.8, .16, .08, '#ffffff'); }
      ].map(draw => model(sign, (b, l) => { draw(l); no(l); }, { shadow: false }));
      // mown stripes and chalk, drawn in two halves so they part with the pitch
      P.turf = [-1, 1].map(s => model(F.root, b => {
        const line = (x, z, w, d, c = '#f4fbff') => b.box(x, .012, z, w, .012, d, c, 'plain');
        for (let i = -5; i <= 4; i++) if ((i & 1) && (i + .5) * s > 0) b.box(i * 2.2 + 1.1, .006, 2, 2.2, .012, 20.6, '#24787a', 'sand');
        line(s * 10.6, 2, .24, 19.8);
        for (const z of [-7.8, 11.8]) line(s * 5.35, z, 10.7, .24);
        line(s * 5.3, 2, 10.6, .16);
        ringBoxes(40, 3.4, (x, z, t) => { if (x * s > 0) b.box(x, .016, 2 + z, .56, .012, .18, '#f4fbff', 'plain', 0, t, 0); });
        line(s * .13, 2, .25, .5, '#ffe03a');
        for (let x = .55; x < 11.3; x += 1.1) for (const z of [-8.65, 12.65]) b.box(s * x, -.75, z, .56, .8, .14, (Math.round(x / 1.1) & 1) ? '#ffe03a' : INK, 'metal');
        for (let z = -8; z <= 12; z += 1.1) b.box(s * 11.65, -.75, z, .14, .8, .56, (Math.round(z / 1.1) & 1) ? '#ffe03a' : INK, 'metal');
      }, { shadow: false }));
      // the sin bin: a bench behind bars past the touchline
      model(F.root, (b, l) => {
        b.box(0, .4, 14.9, 5.4, .3, .8, '#7a4a2a', 'wood'); for (const x of [-2.4, 0, 2.4]) b.box(x, .2, 14.9, .3, .4, .6, SILVER_D, 'metal');
        for (let x = -3.4; x <= 3.4; x += .85) b.box(x, 1.2, 15.5, .12, 2.4, .12, SILVER, 'metal');
        b.box(0, 2.5, 15.5, 7, .22, .22, YELLOW, 'metal'); word(l, '!!', 0, 3.3, 15.5, .2, RED);
      }, { see: true });
      // the ball
      P.ball = group(F.root);
      const spin = P.spin = group(P.ball, 0, .9, 0);
      model(spin, (b, l) => { blob(b, 0, 0, 0, .9, .9, .9, WHITE, 'cloth', 7); for (let k = 0; k < 14; k++) { const t = k / 14 * TAU; b.box(Math.sin(t) * .92, 0, Math.cos(t) * .92, .26, .42, .26, RED, 'cloth', 0, t, 0); b.box(0, Math.sin(t) * .92, Math.cos(t) * .92, .42, .26, .26, INK, 'cloth', -t, 0, 0); } });
      // the gold squares and the gong
      P.golds = GOLDS.map(([x, z]) => {
        const g = group(F.root, x, 0, z);
        model(g, (b, l) => { l.box(0, .022, 0, 2.7, .014, 2.7, GOLD_D); l.box(0, .03, 0, 2.3, .012, 2.3, GOLD); for (let k = 0; k < 3; k++) l.box(-.6 + k * .6, .04, -.2 + k * .2, .22, .008, 1.2, '#fff4a0', 'plain', 0, .785, 0); });
        const glowMat = F.soft('#ffd84a', .3), fill = F.mesh(g, F.geo.box, glowMat, 0, .06, 0); fill.scale.set(2.9, .03, 2.9);
        return { g, fill, mat: glowMat };
      });
      const gong = P.gong = group(F.root, GONG[0], 0, GONG[1]);
      model(gong, b => { for (const s of [-1, 1]) { b.box(s * 1.35, 1.3, 0, .26, 2.6, .26, '#7a2a2a', 'wood'); b.box(s * 1.35, .1, 0, .8, .2, .8, '#5a1a1a', 'wood'); } b.box(0, 2.7, 0, 3.4, .3, .4, '#7a2a2a', 'wood'); }, { see: true });
      P.disc = group(gong, 0, 2.55, 0);
      model(P.disc, (b, l) => { for (const s of [-1, 1]) b.box(s * .7, -.22, 0, .08, .5, .08, INK); blob(b, 0, -1.35, 0, 1.05, 1.05, .14, GOLD, 'metal', 8); blob(b, 0, -1.35, .12, .66, .66, .06, GOLD_D, 'metal', 5); l.box(0, -1.35, .2, .26, .26, .04, '#fff4a0', 'plain', 0, 0, .785); }, { see: true });
      P.gongRing = F.cue('#ffd84a', 1.4, gong);
      P.laugh = F.cue('#ff9ad8', 5.5); P.laugh.userData.fill.material.opacity = .08;
      // the five cards he has earned, lined up where all can see
      P.tally = [YELLOW, YELLOW, YELLOW, RED, RED].map((c, i) => model(F.root, (b, l) => { l.box(0, 0, 0, .9, 1.3, .1, c); b.box(0, 0, -.04, 1.04, 1.44, .08, INK); }, { x: -10.2 + i * 1.15, y: 2.8, z: -7.6 }));
    }

    function penalty(F, q, why) {
      F.fined ??= new Map();
      if ((F.fined.get(q.peer) ?? -9) > F.S.t - 6) return;
      F.fined.set(q.peer, F.S.t);
      const k = F.sorted().findIndex(o => o.peer === q.peer);
      if (k >= 0 && k < 4) F.binned |= 1 << k;                          // off to the sin bin
      if (why && !(F.scolded > F.S.t - 5)) { F.scolded = F.S.t; F.say('Referee', why, '#ffd23d'); }
    }
    function host(F, dt) {
      const S = F.S;
      const foul = () => { S.mv = 0; S.watch = 0; F.go(2); };
      const announce = rule => { S.rule = rule; S.seq++; F.go(0); F.still = new Map(); F.wave = 0; };
      const bin = () => { if (F.binned) { S.pen = (Math.floor(S.pen / 16) + 1) * 16 + F.binned; F.binned = 0; } };
      bin();
      // the ball rolls about all the time
      if (!S.bx && !S.bz) { S.bz = 4; S.bx = .01; }
      for (const s of F.struck(S.bx, S.bz, .9, 1.7)) {
        if (F.lastSwing > S.t - .25) continue;
        F.lastSwing = S.t;
        const d = angle(S.bx - s.x, S.bz - s.z), a = d + wrap((s.face ?? d) - d) * .4;
        S.vx = Math.sin(a) * 13; S.vz = Math.cos(a) * 13;
      }
      for (const q of F.alive()) {
        const dx = S.bx - q.x, dz = S.bz - q.z, d = hyp(dx, dz);
        if (d < 1.2 && d > .01 && !(F.lastSwing > S.t - .4)) {
          const nx = dx / d, nz = dz / d; S.bx = q.x + nx * 1.2; S.bz = q.z + nz * 1.2; S.vx = nx * 3.5 + S.vx * .2; S.vz = nz * 3.5 + S.vz * .2;
          if (S.st === 1 && S.rule === 0) penalty(F, q, 'You TOUCHED it! Penalty! Whistles for everyone!');
        }
      }
      const slow = Math.exp(-.7 * dt); S.vx *= slow; S.vz *= slow; S.bx += S.vx * dt; S.bz += S.vz * dt;
      const open = gapOf(F);
      if (Math.abs(S.bx) > 10.4 + open) { S.bx = Math.sign(S.bx) * (10.4 + open); S.vx *= -.82; }
      // down the gap it goes, and comes back on somebody's half
      if (open > 1 && Math.abs(S.bx) < open - .4 && Math.abs(S.bz - plankZ(F)) > 1.3) { S.bx = (S.vx < 0 ? 1 : -1) * (open + 4); S.bz = 4; S.vx = S.vz = 0; }
      if (S.bz < -6 || S.bz > 11.2) { S.bz = clamp(S.bz, -6, 11.2); S.vz *= -.82; }
      // bouncing off his shins
      const bd = hyp(S.bx - S.rx, S.bz - S.rz), reach = easy(F) ? 2.6 : 2;
      if (bd < reach && bd > .01) {
        const speed = hyp(S.vx, S.vz), nx = (S.bx - S.rx) / bd, nz = (S.bz - S.rz) / bd;
        S.bx = S.rx + nx * reach; S.bz = S.rz + nz * reach; S.vx = nx * speed * .7; S.vz = nz * speed * .7;
        if (speed > 2.5 && S.st === 1 && S.rule === 0) { foul(); return; }
      }
      const walk = (x, z, v) => { const d = hyp(x - S.rx, z - S.rz); if (d > .2) { const step = Math.min(d, v * dt); S.rx += (x - S.rx) / d * step; S.rz += (z - S.rz) / d * step; S.face += wrap(angle(x - S.rx, z - S.rz) - S.face) * Math.min(1, dt * 6); } };
      const near = F.nearest(S.rx, S.rz);
      const turnTo_ = q => { if (q) S.face += wrap(angle(q.x - S.rx, q.z - S.rz) - S.face) * Math.min(1, dt * 7); };
      if (S.st === 0) {
        turnTo_(near); S.watch = 0;
        if (S.rule === 2) walk(0, -3.4, 4);
        if (S.stt > 2.2) F.go(1);
      } else if (S.st === 1) {
        if (S.rule === 0) {                                  // he paces after the ball, to supervise
          walk(clamp(S.bx * .6, -6, 6), clamp(S.bz - 4.5, -5, 3), 1.7); turnTo_({ x: S.bx, z: S.bz });
        } else if (S.rule === 1) {                           // he marches at the nearest goblin, never looking down
          if (near && S.stt > .6 && hyp(near.x - S.rx, near.z - S.rz) > 2.3) walk(near.x, near.z, 2.7); else turnTo_(near);
          for (const q of F.alive()) if (golds(F).some(([x, z]) => Math.abs(q.x - x) < 1.35 && Math.abs(q.z - z) < 1.35)) penalty(F, q, 'Your feet! On MY gold! Penalty!');
          if (S.stt > 1 && golds(F).some(([x, z]) => hyp(S.rx - x, S.rz - z) < (easy(F) ? 2.1 : 1.6))) { foul(); return; }
        } else if (S.rule === 2) {                           // statues: he turns his back, then spins round
          const look = watching(F);
          if (look && !S.watch) { F.moved = new Set(); }
          S.watch = look ? 1 : 0;
          if (look) {
            turnTo_(near);
            const at = S.stt % 4.8 - 1.8;
            if (at > .35) for (const q of F.alive()) if (F.moving(q) && !F.moved.has(q.peer)) { F.moved.add(q.peer); penalty(F, q, 'I SAW you move! To the bin!'); }
            const giggle = F.alive().some(q => q.emote === 3 && hyp(q.x - S.rx, q.z - S.rz) < (easy(F) ? 9 : 5.5));
            const bong = F.struck(...gongAt(F), 1, 1.8).length > 0;
            F.laugh = giggle ? (F.laugh ?? 0) + dt : 0;
            if (F.laugh > .5) { S.card = 1; foul(); return; }
            if (bong) { S.card = 2; foul(); return; }
          } else S.face += wrap(Math.PI - S.face) * Math.min(1, dt * 6);
        } else if (S.rule === 3) {
          walk(Math.sin(S.t * .5) * 3, -4.5, 2); turnTo_(near);
          if (S.stt > F.wave * 2.6) { const s = F.wave % 2 ? 1 : -1; F.wave++; if (S.stt < 7) F.warn({ x: s * 5.6, z: -8, dir: 0, len: 20, width: 10.6, time: 1.8, dmg: 10, color: RED }); }
        } else if (S.rule === 4) {
          walk(Math.sin(S.t * .8) * 6, -2 + Math.cos(S.t * .6) * 3, 2.4);
          for (const q of F.alive()) { const s = F.moving(q) ? 0 : (F.still.get(q.peer) ?? 0) + dt; F.still.set(q.peer, s); if (s > 1.1) { F.still.set(q.peer, 0); penalty(F, q, 'Loitering! Sin bin!'); } }
        } else {
          walk(Math.sin(S.t * .6) * 4, -3, 2); turnTo_(near);
          if (S.stt > F.wave * 2.3) {
            const k = F.wave++ % 3;
            if (S.stt < 7) {
              if (k === 1) for (const z of [-4, 2, 8]) F.warn({ x: -11, z, dir: HALF, len: 22, width: 2.2, time: 1.5, dmg: 10, color: YELLOW });
              else for (const x of k ? [-3.6, 3.6] : [-7.4, 0, 7.4]) F.warn({ x, z: -8, dir: 0, len: 20, width: 2.2, time: 1.5, dmg: 10, color: YELLOW });
            }
          }
        }
        S.rx = clamp(S.rx, -9, 9); S.rz = clamp(S.rz, -5, 8);
        bin();
        if (S.stt > (S.rule < 3 ? (S.rule === 2 ? 12.5 : 11) : 8.5)) {
          if (S.rule < 3) { S.miss = Math.min(9, S.miss + 1); announce(3 + trick(F)); } else announce(trick(F));
        }
      } else if (S.st === 2) {                               // a foul! on himself!
        S.watch = 0;
        if (S.stt > 1.7) F.go(3);
      } else if (S.st === 3) {
        if (F.hit) { F.drop(1); S.miss = 0; if (S.pips) F.go(4); }
        else if (S.stt > (easy(F) ? 7 : 4.5)) { S.miss = Math.min(9, S.miss + 1); announce(3 + trick(F)); }
      } else if (S.stt > 1.2) announce(trick(F));
    }

    // where the card he owes floats, in front of him but always on the court (never over the gap)
    const cardAt = F => { const S = F.S, d = 2.7, o = gapOf(F); let x = clamp(S.rx + Math.sin(S.face) * d, -9.5, 9.5); if (split(F) && Math.abs(x) < o + 1.2) x = (x < 0 ? -1 : 1) * (o + 1.6); return [x, clamp(S.rz + Math.cos(S.face) * d, -5.5, 10)]; };

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, b = F.b, st = S.st, stt = S.stt, dead = F.dead, intro = b.intro > 0 ? b.intro : 0, V = F.V, rule = Math.round(S.rule);
      if (V.x === undefined || intro) { V.x = S.rx; V.z = S.rz; V.f = S.face; V.bx = S.bx; V.bz = S.bz || 4; }
      const q = dt ? 1 - Math.exp(-16 * dt) : 1, px = V.x, pz = V.z;
      V.x += (S.rx - V.x) * q; V.z += (S.rz - V.z) * q; V.f += wrap(S.face - V.f) * q;
      const speed = dt ? hyp(V.x - px, V.z - pz) / dt : 0, move = clamp(speed / 2, 0, 1);
      V.gait = (V.gait ?? 0) + (dt ?? 0) * (2 + speed * 1.7);
      const fall = intro ? 1 - ramp(intro, .6, 2.6) : 0, look = watching(F), foul = st === 2 && !dead, owes = st === 3 && !dead;
      P.root.position.set(V.x, fall * 22, V.z); P.root.rotation.y = V.f;
      P.hips.position.y = 3.5 + Math.abs(Math.sin(V.gait)) * .28 * move + Math.sin(t * 2) * .05 - (owes ? .5 : 0);
      P.chest.rotation.set(owes ? .24 : foul ? -.12 : move * .08, Math.sin(V.gait) * .14 * move, foul ? Math.sin(t * 24) * .03 : owes ? Math.sin(t * 2.4) * .06 : 0);
      for (const l of P.legs) {
        const a = V.gait + (l.s > 0 ? Math.PI : 0), march = rule === 1 && st === 1 ? 1.5 : 1;
        l.hip.rotation.x = -Math.sin(a) * .6 * move * march + (foul ? (l.s > 0 ? Math.max(0, Math.sin(t * 12)) * -.7 : 0) : 0);
        l.knee.rotation.x = Math.max(0, Math.cos(a)) * .9 * move * march + (owes ? .25 : 0);
      }
      const tooting = st === 0 && stt < .7 || foul && stt < 1;
      P.head.rotation.set(owes ? .28 : tooting ? -.3 : look ? .1 : Math.sin(t * 1.3) * .04, owes ? Math.sin(t * 2) * .35 : foul ? Math.sin(t * 7) * .3 * ramp(stt, .9, 1.2) : 0, tooting ? Math.sin(t * 40) * .05 : 0);
      P.head.scale.setScalar(1 + (tooting ? Math.abs(Math.sin(t * 26)) * .08 : 0));
      P.pea.position.set(Math.sin(t * (tooting ? 50 : 3)) * .16, .62 + (tooting ? Math.abs(Math.sin(t * 37)) * .5 : 0), .95);
      for (const e of P.eyes) {
        const back = rule === 2 && st === 1 && !look, dizzy = owes;
        e.lid.visible = back || !dizzy && Math.sin(t * 2.2 + e.s) > .985;
        e.p.position.set(dizzy ? Math.cos(t * 8 + e.s) * .14 : 0, dizzy ? Math.sin(t * 8 + e.s) * .12 : 0, 0);
        e.o.scale.setScalar(look || foul ? 1.22 : 1); e.p.scale.setScalar(look ? .7 : 1);
        e.brow.rotation.z = owes ? e.s * .34 : foul ? e.s * .1 : -e.s * .42; e.brow.position.y = .48 + (foul ? .22 : 0);
      }
      const [left, right] = P.arms;
      const swing = Math.sin(V.gait) * .7 * move;
      let lx = -swing, lz = -.14, le = -.25, rx = swing, rz = .14, re = -.25;
      if (st === 0) { rx = -2.9 + Math.sin(t * 20) * .05; rz = .25; re = -.1; lx = -1.1; le = -1.7; lz = .3; }
      if (st === 1 && rule === 1) { rx = -1.55; rz = 0; re = -.05; }
      if (look) { lx = -1.4; lz = -.9; le = -.3; rx = -1.4; rz = .9; re = -.3; }
      if (rule === 2 && st === 1 && !look) { lx = .5; rx = .5; lz = -.3; rz = .3; le = re = -1.3; }
      if (rule >= 3 && st === 1) { rx = -1.5 + Math.sin(t * 7) * .5; rz = .5; re = -.3; }
      if (foul) { lx = -2.8; lz = -.3; le = -.2; rx = -1.2 + Math.sin(t * 16) * .15; rz = -.2; re = -1.9; }
      if (owes) { lx = -.4; rx = -.4; lz = -.8 + Math.sin(t * 3) * .2; rz = .8 - Math.sin(t * 3) * .2; le = re = -.6; }
      left.sh.rotation.set(lx, 0, lz); left.el.rotation.x = le; right.sh.rotation.set(rx, 0, rz); right.el.rotation.x = re;
      // the card he gives himself: raised high, then left floating for you to take
      const card = clamp(5 - S.pips, 0, 4);
      P.cards.forEach((c, i) => {
        c.visible = i === card && (foul && stt > .45 || owes) && S.pips > 0;
        if (!c.visible) return;
        const [cx, cz] = cardAt(F);
        P.root.updateMatrixWorld(true);
        const hand = new THREE.Vector3(0, -2.6, .3).applyMatrix4(left.el.matrixWorld);
        if (foul) { c.position.copy(hand); c.rotation.set(0, V.f, Math.sin(t * 8) * .06); c.scale.setScalar(ramp(stt, .45, .7) * 1.15); }
        else { const k = ramp(stt, 0, .5); c.position.set(lerp(hand.x, cx, k), lerp(hand.y, 1.5, k) + Math.sin(t * 4) * .16 * k, lerp(hand.z, cz, k)); c.rotation.set(0, t * 2.6, Math.sin(t * 3) * .1); c.scale.setScalar(1.15); }
      });
      P.tally.forEach((c, i) => { c.visible = i < 5 - S.pips; c.rotation.y = Math.sin(t * 1.5 + i) * .3; c.position.y = 2.8 + Math.sin(t * 2 + i) * .12; });
      // the sign
      P.sign.visible = !dead && !intro && st !== 4;
      P.sign.position.set(V.x * .75, 9.4 + Math.sin(t * 1.6) * .15 + (st === 0 ? (1 - ramp(stt, 0, .45)) * 7 : 0), Math.min(V.z, 2) - 1.6);
      P.sign.rotation.z = st === 0 ? Math.sin(stt * 18) * .14 * Math.max(0, 1 - stt) : foul || owes ? Math.sin(t * 9) * .12 : 0;
      P.sign.rotation.x = -.22;
      P.icons.forEach((m, i) => m.visible = i === rule);
      // ball, gold, gong
      const vq = dt ? 1 - Math.exp(-25 * dt) : 1, bpx = V.bx, bpz = V.bz;
      if (hyp(V.bx - S.bx, V.bz - (S.bz || 4)) > 4) { V.bx = S.bx; V.bz = S.bz || 4; }
      V.bx += (S.bx - V.bx) * vq; V.bz += ((S.bz || 4) - V.bz) * vq;
      P.ball.visible = !intro && !dead; P.ball.position.set(V.bx, 0, V.bz); P.spin.rotation.x += (V.bz - bpz) / .9; P.spin.rotation.z -= (V.bx - bpx) / .9;
      // half time: every device parts its own pitch, and rides it
      drift(F, dt);
      const halved = !dead && !intro && split(F), open = gapOf(F), me = ctx.me;
      if (F.shape(halved ? 2 : 1) && F.was) {
        F.piece('pitch', { on: !halved }); F.piece('half0', { on: halved, x: -5.75 - open }); F.piece('half1', { on: halved, x: 5.75 + open }); F.piece('plank', { on: halved, z: plankZ(F) });
        F.shake(1); F.tone(60, 300, 1.5, 'sawtooth', .22); F.emit(0, .2, 2, ['#ffffff', '#ffe890', '#8ae8ff'], { n: 90, speed: 9, up: 7, size: .3 });
        if (halved) { F.callout('HALF TIME! HALVES!'); F.say('Referee', 'TWEET! Half time. I shall be taking that literally.', '#ffd23d'); F.say('Nib', 'The pitch is splitting! Cross on the sliding plank!', '#7dff8a'); }
      }
      if (halved) {
        F.piece('half0', { x: -5.75 - open }); F.piece('half1', { x: 5.75 + open }); F.piece('plank', { z: plankZ(F) });
        // standing on the very seam as it parts: step onto a half rather than drop through
        if (me && me.y > -.1 && me.y < .2 && me.z < 12.6 && open > .02 && open < 1.5 && Math.abs(me.x) < open + .45 && Math.abs(me.z - plankZ(F)) > 1.5) F.put((me.x < 0 ? -1 : 1) * (open + .55), 0, me.z);
      }
      P.turf.forEach((g, i) => g.position.x = (i ? 1 : -1) * open);
      golds(F).forEach(([x, z], i) => P.golds[i].g.position.set(x, 0, z));
      const [gx, gz] = gongAt(F); P.gong.position.set(gx, 0, gz);
      // the sin bin takes whoever broke a rule, and lets them out again
      if (F.changed('pen', S.pen) && me && !dead && S.pen) {
        const k = F.sorted().findIndex(q => q.peer === F.me()?.peer);
        if (k >= 0 && k < 4 && (Math.round(S.pen) % 16 >> k & 1)) {
          F.binT = t; F.put(BIN[0] + (k - 1.5) * 1.4, 0, BIN[1], Math.PI); ctx.hold?.(2.4); ctx.strike?.(Math.round(11 * HARD), 0, 0, 0); F.status('box', { dur: 2.4 });
          F.float(BIN[0], 3, BIN[1], 'SIN BIN!', RED); F.tone(400, 100, .5, 'square', .18);
        }
      }
      if (F.binT !== undefined && me) {
        if (t - F.binT < 2.4 && !dead) ctx.hold?.(.2);
        else { F.binT = undefined; const s = me.x < 0 ? -1 : 1; F.put(s * (open + 4), 0, 9, Math.PI); F.tone(600, 1200, .2, 'triangle', .12); }
      }
      P.golds.forEach((g, i) => { g.mat.opacity = rule === 1 && st <= 1 && !dead ? .34 + Math.sin(t * 7 + i * 2) * .18 : .06; });
      P.disc.rotation.x = Math.sin(t * 16) * .35 * Math.max(0, 1 - (t - (V.bong ?? -9)) / 1.4);
      P.gongRing.visible = rule === 2 && st === 1 && !dead; if (P.gongRing.visible) { P.gongRing.position.set(0, .08, 1.2); P.gongRing.scale.setScalar(1.3 + (look ? Math.sin(t * 10) * .15 : 0)); }
      if (F.swings.some(s => hyp(s.x - gx, s.z - gz) < 2.9)) { V.bong = t; F.tone(130, 118, 1.4, 'triangle', .26); F.tone(262, 248, 1, 'sine', .12); }
      P.laugh.visible = look && !dead; if (P.laugh.visible) F.at(P.laugh, V.x, V.z, easy(F) ? 9 : 5.5, .05);
      if (!dead && !intro) shove(V.x, V.z, 1.3);
      // whistles
      if (F.changed('st', st)) {
        if (st === 0 && !intro) { F.tone(2100, 2300, .18, 'square', .12); F.tone(2100, 2300, .45, 'square', .12, .24); F.callout(NAMES[rule]); }
        if (st === 1 && rule === 0 && F.once('ball')) F.say('Nib', 'The rules bind HIM too! Bonk that ball into his legs!', '#7dff8a');
        if (st === 1 && rule === 1 && F.once('gold')) F.say('Nib', 'He never looks down. March him across a gold square!', '#7dff8a');
        if (st === 1 && rule === 2 && F.once('freeze')) F.say('Nib', 'Freeze! Then make him laugh with ha-ha, or bonk the gong!', '#7dff8a');
        if (st === 2) { F.shake(.5); F.tone(2400, 2600, .5, 'square', .16); F.tone(2400, 1200, .7, 'square', .14, .55); F.float(V.x, 8, V.z, 'FOUL!', YELLOW); F.say('Referee', ['It touched ME?! That is a foul on... on ME. Rules are rules.', 'GOLD? Under MY shoe? I... I must book myself.', S.card === 2 ? 'WHO rang that?! I moved! I MOVED! Card for me.' : 'Heh... HAHA! Oh no. I moved. I giggled. Card for me.'][rule] ?? 'Foul!', '#ffd23d'); }
        if (st === 3) { F.callout('TAKE THE CARD!'); F.tone(660, 1320, .4, 'triangle', .14); if (F.once('card')) F.say('Nib', 'He has to book himself. Bonk the card!', '#7dff8a'); }
      }
      if (F.changed('look', look) && look) { F.tone(1800, 1900, .2, 'square', .12); F.float(V.x, 8, V.z, '!', RED); F.shake(.15); }
      if (F.changed('lookoff', look) && !look && rule === 2 && st === 1) F.tone(700, 500, .2, 'sine', .1);
      if (F.once('hello') && !intro) F.say('Referee', 'TWEET! I am the referee. I have just invented several rules.', '#ffd23d');
      if (F.changed('cards', S.pips) && S.pips && !dead) { F.shake(.5); F.say('Referee', ['One more and I must send MYSELF off!', 'RED?! On ME? This is highly irregular!', 'Three yellows. That is not even legal arithmetic.', 'Two! New rule. A HARDER one.', 'One card! I have never had a card.'][clamp(Math.round(S.pips) - 1, 0, 4)], '#ffd23d'); }
    }

    function death(F, t, dt) {
      const P = F.P, V = F.V;
      for (const m of [P.sign, P.ball, P.gongRing, P.laugh, ...P.cards]) m.visible = false;
      for (const c of P.tally) { c.visible = true; c.rotation.y = t * 6; c.position.y = 2.8 + Math.sin(t * 8) * .4; }
      if (F.shape(1)) { F.piece('pitch', { on: true }); for (const id of ['half0', 'half1', 'plank']) F.piece(id, { on: false }); P.turf.forEach(g => g.position.x = 0); if (ctx.me && !ctx.layers?.ground?.(ctx.me.x, ctx.me.z, ctx.me.y)) F.put(0, 0, 8); }
      // he shows himself the red card, and obeys it at speed
      const go = Math.max(0, t - 1.9);
      P.root.position.set(V.x + Math.sin(go * 9) * go * .5, go * go * 9, V.z - go * 2); P.root.rotation.set(go * 2.4, V.f + go * 9, go * 1.7);
      P.root.visible = t < 4.1;
      const [left, right] = P.arms;
      left.sh.rotation.set(t < 1.9 ? -2.9 : -.2 + Math.sin(t * 18), 0, -.3); left.el.rotation.x = -.1;
      right.sh.rotation.set(t < 1.9 ? -1.2 : -2 + Math.sin(t * 17), 0, t < 1.9 ? -.2 : .8); right.el.rotation.x = t < 1.9 ? -2 + Math.sin(t * 26) * .15 : -.3;
      for (const l of P.legs) { l.hip.rotation.x = go ? Math.sin(t * 22 + l.s) : 0; l.knee.rotation.x = go ? .6 : 0; }
      for (const e of P.eyes) { e.o.scale.setScalar(1.35); e.p.scale.setScalar(.6); e.lid.visible = false; }
      const red = P.cards[4];
      red.visible = t < 1.9; if (red.visible) { P.root.updateMatrixWorld(true); red.position.set(0, -2.8, .3).applyMatrix4(left.el.matrixWorld); red.rotation.set(0, V.f, 0); red.scale.setScalar(1.6); }
      if (F.changed('off', t > .2) && t > .2) { F.say('Referee', 'Three cards. The rules are clear. I am... SENDING MYSELF OFF.', '#ffd23d'); F.tone(2200, 2400, 1.2, 'square', .16); ctx.flash?.(RED); }
      if (F.changed('lift', t > 1.9) && t > 1.9) { F.shake(.9); F.tone(120, 1600, 1.6, 'sawtooth', .22); F.emit(V.x, .5, V.z, ['#ffffff', '#c8d8ff'], { n: 60, speed: 9, up: 3, size: .34 }); for (let i = 0; i < 4; i++) F.ring(V.x, .1, V.z, i % 2 ? YELLOW : RED, 3 + i * 2.4, .4 + i * .16); }
      if (go > 0 && t < 4.1 && dt) F.emit(P.root.position.x, P.root.position.y + .4, P.root.position.z, ['#ffffff', '#ffd84a', '#ff5a3a'], { n: 8, speed: 2, up: -3, g: 2, life: 1, size: .34 });
      if (F.changed('far', t > 3.7) && t > 3.7) { ctx.flash?.('#ffffff'); F.tone(1800, 3600, .3, 'square', .14); F.float(V.x, 12, V.z - 4, 'tweeeee...', '#ffffff'); }
      if (dt && t > 2.4 && Math.random() < dt * 40) F.emit(rand(-11, 11), rand(8, 11), rand(-6, 10), ['#ff5a6a', YELLOW, '#5ac8ff', '#8aff7a', '#ff9ad8'], { n: 3, speed: 1.4, up: 0, g: 2.4, life: 3, size: .22 });
    }

    return boss({
      name: 'The Referee', title: 'The rules are whatever he blows', color: '#ffd23d', radius: 1.8, height: 8, pips: 5,
      keys: ['rule', 'rx', 'rz', 'face', 'bx', 'bz', 'vx', 'vz', 'watch', 'miss', 'card', 'pen'], initial: { rz: -4.5, bz: 4 },
      cheer: ['FIRST CARD!', 'SECOND CARD!', 'THIRD CARD!', 'STRAIGHT RED!'], finish: 'SENT OFF!',
      at: [0, 0, -4.5], map, build(F) { F.golds = () => golds(F); F.gong = () => gongAt(F); F.binned = 0; build(F); }, host, view, death,
      takeover(F) { F.still = new Map(); F.moved = new Set(); F.wave = Math.ceil(F.S.stt / 2.5); F.laugh = 0; },
      weak: F => { if (F.S.st !== 3 || F.S.pips <= 0 || F.S.stt < .4) return null; const [x, z] = cardAt(F); return { x, z, r: 1.4, height: 2.6 }; },
      pipAt: F => [(F.V.x ?? 0) * .75, 11.9, Math.min(F.V.z ?? -4, 2) - 2.4],
      cam: { dist: 15.5, pitch: .64, lift: 3.5 },
      shot: { look: F => [F.S.rx, 5, F.S.rz], near: 10, far: 23 },
      hud: F => F.S.st === 3 ? 'BONK the card!' : F.S.st === 2 ? 'FOUL on himself!' : ['Bonk the ball into him', 'Lead him over a gold square', watching(F) ? 'FREEZE! ha-ha near him, or gong' : 'Get close to him or the gong', 'Leave the red half', 'Keep moving!', 'Off the yellow lines'][F.S.rule] ?? ''
    });
  })();

  return { vell, nosegay, madame_mimicry: mimicry, tallyho, lord_ricochet: ricochet, dame_domino: domino, the_referee: referee };
}
