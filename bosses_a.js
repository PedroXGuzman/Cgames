// Sky and river bosses: each fight is a game on a layered arena, not a health bar to grind down.
// Every pose, prop and danger is drawn from a small list of numbers, so guests see exactly what the host plays.
// Each fight remakes its own floor part way through (layers set()), from those same numbers on every device.
// Arena dangers are judged by each device for its own goblin only.

export function createBossesA(ctx) {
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
  // fights that change shape (spec.forms) carry these as well: the transformation clock, blows landed on the weak
  // point, "this is dragging, ease off" and up to six chasers
  const CHASERS = 6, FORM_KEYS = ['mo', 'wh', 'ez', 'h0', 'h1', 'h2', 'h3', 'h4', 'h5'];
  const MORPH = 2.6, HATCH = 1.15, DRAG = 40;    // seconds: a transformation, an egg, and a stage that is dragging
  const enc = (x, z) => Math.round((clamp(x, -19, 19) + 20) * 10) * 401 + Math.round((clamp(z, -19, 19) + 20) * 10) + 1;
  const dec = c => { const v = Math.round(c) - 1; return [Math.floor(v / 401) / 10 - 20, (v % 401) / 10 - 20]; };

  function makeFight(spec, b, params) {
    const F = {
      spec, b, params, root: new THREE.Group(), own: [], geo: {}, S: { t: 0, pips: spec.pips, mv: 0, mt: 0, seq: 0, out: -1 },
      seen: {}, anims: [], hits: 0, lastHp: 0, weakOpen: false, swings: [], crew: [], dt: 0, host: false, wide: false, dead: 0,
      laid: {}, done: new Set(), stamps: {}
    };
    for (const k of spec.keys) F.S[k] = 0;
    if (spec.forms) for (const k of FORM_KEYS) F.S[k] = 0;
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
    const hurt = v => v ? Math.round(v * (spec.hurt ?? 1)) : v;
    F.warn = o => { if (F.host && !(F.S.mo > 0)) ctx.warn({ y: 0, ...o, dmg: hurt(o.dmg) }); };
    F.blast = o => { if (F.host) ctx.blast({ y: 0, ...o }); };
    F.bolt = (...a) => { if (!F.host || F.S.mo > 0) return; a[6] = hurt(a[6]); ctx.bolt(...a); };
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
      const S = F.S; if (S.mo > 0) return;            // nothing new while it is changing shape
      S.mv = spec.order.indexOf(key) + 1; S.mt = 0; S.seq = (S.seq + 1) % 9999;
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
      if (!me || me.alive === false || me.dodge || F.dead || F.S.mo > 0 || !hit(me) || !F.once(tag)) return false;
      if (dmg) { const [fx, fz] = from ?? [me.x, me.z - 1], d = hyp(me.x - fx, me.z - fz) || 1; ctx.strike?.(hurt(dmg), (me.x - fx) / d, (me.z - fz) / d, knock); }
      if (status) F.status(...status);
      return true;
    };
    // how much of stage n's new body has grown (0..1), played from the moment this device sees the stage
    F.form = n => { const on = !!spec.forms && spec.stage(F) >= n, age = F.since('form' + n, on); return on ? ramp(age, .3, 2) : 0; };
    F.pop = n => { const k = F.form(n); return k <= 0 || k >= 1 ? k : k + Math.sin(k * Math.PI * 3) * (1 - k) * .4; };
    F.summon = (n, x, z) => summon(F, n, x, z);
    // is this swing busy squashing a chaser? (then it should not also count as anything else)
    F.swatting = s => !!spec.chaser && [0, 1, 2, 3, 4, 5].some(i => { if (!F.S['h' + i]) return false; const [x, z] = F.at[i] ?? dec(F.S['h' + i]), d = hyp(x - s.x, z - s.z); return d < .9 || d < 2.4 && Math.abs(wrap(angle(x - s.x, z - s.z) - (s.face ?? 0))) < 1; });
    spec.build(F);
    buildPips(F);
    buildChasers(F);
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

  /* ---------- chasers: what a boss sets on the goblins so that doing its puzzle is never safe ---------- */
  function buildChasers(F) {
    const H = F.spec.chaser;
    if (!H) return;
    F.born = []; F.at = []; F.spent = []; F.bit = 0;
    F.chasers = Array.from({ length: CHASERS }, () => {
      const g = group(F.root), body = group(g), ring = F.cue(H.color, .8);
      H.build(F, body); g.visible = false;
      return { g, body, ring, on: false, x: 0, z: 0, seen: 0, yaw: 0 };
    });
  }
  function summon(F, n, x, z) {
    const H = F.spec.chaser, S = F.S;
    if (!H || !F.host || S.mo > 0 || F.dead) return;
    const max = Math.min(CHASERS, H.max(F));
    let live = 0;
    for (let i = 0; i < CHASERS; i++) if (S['h' + i]) live++;
    for (let i = 0; i < CHASERS && n > 0 && live < max; i++) {
      if (S['h' + i]) continue;
      // never hatch right on top of a goblin
      let px = x, pz = z;
      for (let k = 0; k < 8; k++) {
        const a = (S.t * 7 + i * 2.4 + k * .8) % TAU;
        [px, pz] = H.keep(x + Math.sin(a) * 2, z + Math.cos(a) * 2);
        if (F.alive().every(q => hyp(q.x - px, q.z - pz) > 2.6)) break;
      }
      F.at[i] = [px, pz]; F.born[i] = S.t; F.spent[i] = 0; S['h' + i] = enc(px, pz); n--; live++;
    }
  }
  function clearChasers(F) { if (F.spec.chaser) for (let i = 0; i < CHASERS; i++) F.S['h' + i] = 0; }
  function hostChasers(F, dt) {
    const H = F.spec.chaser, S = F.S, alive = F.alive();
    if (!H || S.mo > 0) return;
    F.bit = Math.max(0, F.bit - dt);
    for (let i = 0; i < CHASERS; i++) {
      if (!S['h' + i]) continue;
      F.at[i] ??= dec(S['h' + i]); F.born[i] ??= S.t;
      let [x, z] = F.at[i];
      const age = S.t - F.born[i];
      if (age > (H.life ?? 16)) { S['h' + i] = 0; F.at[i] = null; continue; }
      if (age > HATCH) {
        const q = F.nearest(x, z, alive);
        if (q) {
          const dx = q.x - x, dz = q.z - z, d = hyp(dx, dz) || 1, v = H.speed * (F.spec.stage(F) > 2 ? 1.15 : 1);
          if (d > .5) { x += dx / d * v * dt; z += dz / d * v * dt; }
        }
        for (let j = 0; j < CHASERS; j++) if (j !== i && S['h' + j] && F.at[j]) { const dx = x - F.at[j][0], dz = z - F.at[j][1], d = hyp(dx, dz); if (d > .01 && d < 1) { x += dx / d * (1 - d) * dt * 4; z += dz / d * (1 - d) * dt * 4; } }
        [x, z] = H.keep(x, z);
        // one that gets its bite is spent (it lingers a moment so a mate's own device sees the bite too)
        if (!F.spent[i] && alive.some(q => !q.dodge && hyp(q.x - x, q.z - z) < .8)) { F.spent[i] = S.t; if (H.bitten && F.bit <= 0) { F.bit = H.again ?? 4; H.bitten(F); } }
        if (F.spent[i] && S.t - F.spent[i] > .3) { S['h' + i] = 0; F.at[i] = null; continue; }
      }
      F.at[i] = [x, z]; S['h' + i] = enc(x, z);
      if (age > .3 && F.struck(x, H.y?.(F, x, z) ?? 0, z, .6, 1.8).length) { S['h' + i] = 0; F.at[i] = null; }
    }
  }
  function viewChasers(F, dt) {
    const H = F.spec.chaser, S = F.S;
    if (!H) return;
    F.chasers.forEach((c, i) => {
      const v = F.dead ? 0 : S['h' + i], y = H.y?.(F, c.x, c.z) ?? 0;
      if (!v) {
        if (c.on) {
          F.emit(c.x, y + .6, c.z, [H.color, '#ffffff'], { n: 22, speed: 6, up: 4, life: .6, size: .18 });
          if (!F.dead && !(S.mo > 0)) { F.tone(700, 180, .16, 'square', .11); F.float(c.x, y + 1.8, c.z, H.pop, H.color); }
        }
        c.on = false; c.g.visible = false; c.ring.visible = false; return;
      }
      const [tx, tz] = dec(v);
      if (!c.on) { c.on = true; c.seen = S.t; c.x = tx; c.z = tz; F.tone(240, 520, .25, 'sawtooth', .09); F.ring(tx, y + .15, tz, H.color, 1.8, .4); }
      const k = dt ? Math.min(1, dt * 12) : 1, dx = (tx - c.x) * k, dz = (tz - c.z) * k, age = S.t - c.seen;
      c.x += dx; c.z += dz;
      if (hyp(dx, dz) > .005) c.yaw = angle(dx, dz);
      const grown = ramp(age, 0, HATCH);
      c.g.visible = true; c.g.position.set(c.x, y + (age > HATCH ? Math.abs(Math.sin(S.t * 11 + i)) * .22 : 0), c.z);
      c.g.rotation.y = c.yaw; c.g.scale.setScalar(.35 + grown * .65 + (age < HATCH ? Math.sin(S.t * 28) * .08 : 0));
      H.pose?.(F, c.body, S.t + i);
      c.ring.visible = true; c.ring.position.set(c.x, y + .07, c.z); c.ring.scale.setScalar(age < HATCH ? 1.5 - grown * .7 : .8);
      if (age > HATCH) F.touch('hr:' + Math.floor(S.t / 1.3), q => hyp(q.x - c.x, q.z - c.z) < .85 && Math.abs(q.y - y) < 1.4, { dmg: H.dmg, from: [c.x, c.z], knock: 6, status: H.status });
    });
  }

  /* ---------- changing shape, and the feel of a blow landing ---------- */
  function hostForms(F, dt) {
    const S = F.S, spec = F.spec, st = spec.stage(F);
    F.stageSeen ??= st;
    if (st > F.stageSeen && S.pips > 0) {
      F.stageSeen = st; S.mo = MORPH; S.mv = 0; F.marks = []; clearChasers(F);
      spec.morphed?.(F, st);
      const [x, z] = spec.soup ?? [0, 6];
      ctx.drop?.(x, z, Array(Math.min(4, F.players())).fill(40), 0);      // a breather and a bowl each
    }
    if (S.mo > 0) S.mo = Math.max(0, S.mo - dt);
    if (S.pips !== F.lastPips) { F.lastPips = S.pips; F.quiet = 0; } else F.quiet += dt;
    S.ez = F.quiet > DRAG ? 1 : 0;
    if (F.hits) S.wh = (S.wh + 1) % 999;
  }
  const morphing = F => F.S.mo > 0 ? Math.sin(Math.PI * clamp(1 - F.S.mo / MORPH, 0, 1)) : 0;
  function viewForms(F, dt) {
    const S = F.S, spec = F.spec, c = spec.color;
    if (F.dead) return;
    const at = spec.anchor(F);
    if (F.changed('mo', S.mo > 0) && S.mo > 0) {
      for (let i = 0; i < 4; i++) F.ring(at[0], .2, at[2], i % 2 ? '#ffffff' : c, 5 + i * 3.5, .45 + i * .22);
      ctx.flash?.(c); F.shake(1); ctx.hitStop?.(.12);
      F.tone(55, 220, 1.6, 'sawtooth', .22); F.tone(110, 880, 1.8, 'square', .1, .2); F.tone(1320, 660, .5, 'triangle', .14, 1.8);
    }
    if (S.mo > 0) {
      F.shake(.12);
      for (let k = 0; k < 3; k++) { const a = S.mo * 9 + k * TAU / 3, r = 2 + S.mo; F.emit(at[0] + Math.sin(a) * r, at[1] - 2 + (MORPH - S.mo) * 1.6, at[2] + Math.cos(a) * r, [c, '#ffffff'], { n: 2, speed: .6, up: 2, g: -2, life: .7, size: .26 }); }
    }
    if (F.changed('wh', S.wh)) {
      const w = F.lastWeak ?? { x: at[0], y: 0, z: at[2] };
      F.emit(w.x, (w.y ?? 0) + 1.6, w.z, [c, '#ffffff', '#fff27a'], { n: 40, speed: 9, up: 6, life: .7, size: .24 });
      F.ring(w.x, (w.y ?? 0) + .15, w.z, '#ffffff', 3, .25);
      F.float(w.x + rand(-.8, .8), (w.y ?? 0) + 2.8, w.z, ['CRACK!', 'WHAM!', 'BONK!', 'KRUNCH!'][S.wh % 4], '#fff27a');
      F.tone(160 + (S.wh % 4) * 60, 50, .2, 'square', .18); F.tone(900 + (S.wh % 4) * 180, 1400, .1, 'triangle', .12); F.shake(.35);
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
    const keys = [...BASE, ...spec.keys, ...(spec.forms ? FORM_KEYS : [])];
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
              if (isHost) { S.pips = 0; clearChasers(F); if (spec.forms) S.mo = 0; }
              if (S.out < 0) S.out = 0;
              spec.restore?.(F);                    // whole floor again, so nobody falls during the goodbye
            }
            F.dead = b.dead;
            spec.view(F, dt); viewPips(F); viewChasers(F, dt);
            spec.death(F, b.dead, dt);
            F.anims.forEach(f => f(dt, S.t));
            return;
          }
          if (b.intro <= 0) {
            S.t += dt;
            if (S.mv) S.mt += dt;
            if (isHost) {
              if (!F.wasHost) {                     // a guest who took over carries on from the last state
                F.wasHost = true; F.stageSeen = undefined; F.lastPips = S.pips; F.quiet = 0; F.born = []; F.at = []; F.spent = [];
                const k = F.move();
                if (k) { F.marks = spec.moves[k].at?.(F) ?? []; F.fired = F.marks.filter(m => m[0] < S.mt).length; }
              }
              // a hit on the weak point shows up as lost health; count it, then give it back
              F.hits = F.weakOpen && b.hp < F.lastHp - .5 ? 1 : 0;
              spec.host(F, dt);
              if (spec.forms) { hostForms(F, dt); hostChasers(F, dt); }
              const k = F.move();
              if (k) {
                while (F.marks && F.fired < F.marks.length && F.marks[F.fired][0] <= S.mt) F.warn(F.marks[F.fired++][1]);
                if (S.mt >= spec.moves[k].dur) S.mv = 0;
              }
              b.max = Math.max(b.max, FAST);
              b.hp = b.max * S.pips / spec.pips; F.lastHp = b.hp;
            } else F.wasHost = false;
          }
          const weak = b.intro <= 0 && S.pips > 0 && !(S.mo > 0) ? spec.weak(F) : null;
          F.weakOpen = !!weak;
          if (weak) F.lastWeak = weak;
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
          if (spec.forms) { viewForms(F, dt); viewChasers(F, dt); }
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
          return { dist: c.dist * (F?.wide ? 1.16 : 1) * (F ? 1 - .22 * morphing(F) : 1), pitch: c.pitch, lift: c.lift, yaw: 0, track: 0 };      // it leans in to watch a transformation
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
          return '◆'.repeat(Math.max(0, F.S.pips)) + '◇'.repeat(spec.pips - Math.max(0, F.S.pips)) + (F.dead ? '' : ' ' + (F.S.mo > 0 ? spec.forms[spec.stage(F)] : spec.hud(F)));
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
  // tiny 3x5 block letters, for stamps and signs
  const GLYPHS = { P: '111101111100100', A: '010101111101101', I: '111010010010111', D: '110101101101110', U: '101101101101111', E: '111100110100111' };
  function word(b, text, x, y, z, s, color, flat = true) {
    const w = text.length * 4 - 1;
    [...text].forEach((ch, n) => { const g = GLYPHS[ch]; if (!g) return; for (let k = 0; k < 15; k++) if (g[k] === '1') { const u = (n * 4 + k % 3 - w / 2 + .5) * s, v = (Math.floor(k / 3) - 2) * s; flat ? b.box(x + u, y, z + v, s * 1.05, .03, s * 1.05, color) : b.box(x + u, y - v, z, s * 1.05, s * 1.05, .08, color); } });
  }

  /* =====================================================================
     1. BARON BRUMBLE, the thundercloud who repossessed the rain
     ===================================================================== */
  const baron = (() => {
    const BZ = -14, POSTS = [[-11.2, -5.4], [11.2, -5.4], [-11.2, 9], [11.2, 9]], BILLS = [[-5.2, -.5], [5.2, -.5], [-5.2, 4.5], [5.2, 4.5]], CUSH = [-5.3, -3, 3, 5.3], COUCH_Z = -5.6, SOFA = [-4.15, 4.15], LOW = -1.6;
    // the roof comes apart: fifteen floor tiles he can seize (the front balcony stays), then a ring of furniture
    const COLS = [-10.4, -5.2, 0, 5.2, 10.4], ROWS = [-.5, 4.5, 9.5], ALL = 1023, RUGS = 5, RUG_Z = 3.8, RUG_R = 5.4;
    const tileAt = k => [COLS[k % 5], ROWS[Math.floor(k / 5)]];
    const rugAt = (t, i) => { const a = t * .3 + i * TAU / 6; return [Math.sin(a) * RUG_R, RUG_Z + Math.cos(a) * RUG_R]; };
    const BILL_TILE = [1, 3, 6, 8], PIVOT = -8;
    const C1 = '#8d86b8', C2 = '#6f679c', C3 = '#b9b2dc', COAT = '#4a2458', COAT_D = '#341640', GOLD = '#ffc83d', GOLD_D = '#b8801c', PAPER = '#fff3d6', INK = '#3a2a52', RED = '#e2404e', GREEN = '#35c46a';

    function map() {
      return {
        name: 'The Penthouse Vault', line: 'The landlord of the sky lives above the storm.',
        theme: { sky: ['#171238', '#8a5a94'], fog: [34, 110], sun: '#d8c8ff', light: [.92, .86, 1], air: ['#c8b8ff', '#8ad8ff'], abyss: { type: 'cloud', colors: ['#231c40', '#46386a', '#8d78b4'] } },
        floorY: -15,
        palette: { top: '#5d6794', side: '#3d4266', under: '#282a48', trim: '#e8b45a', pattern: 'stone' },
        pieces: [
          { k: 'deck', x: 0, y: 0, z: -5.5, w: 26, d: 5, thick: 1.1 },
          ...Array.from({ length: 15 }, (_, k) => ({ k: 'deck', id: 't' + k, x: tileAt(k)[0], y: 0, z: tileAt(k)[1], w: 5.2, d: 5, thick: 1.1, hide: true, dynamic: true })),
          ...Array.from({ length: RUGS }, (_, i) => ({ k: 'disc', id: 'r' + i, x: rugAt(0, i)[0], y: -.02, z: rugAt(0, i)[1], r: 2.6, thick: .6, hide: true, dynamic: true, on: false })),
          ...SOFA.map(x => ({ k: 'block', x, z: COUCH_Z, w: 4.7, d: 2, y0: -.2, y1: 1.1, hide: true })),
          ...POSTS.map(([x, z]) => ({ k: 'column', x, z, r: .62, y0: -.2, y1: 1.5, hide: true }))
        ],
        start: [0, 0, 9], checkpoints: [[0, 0, 9], [0, 0, -4.4]], marks: { start: [0, 0, 9], boss: [0, 0, BZ] }, zones: [],
        art(a) {
          // the tower under the roof, down into the storm
          for (const [w, d, y, h, c] of [[23, 17, -8, 4.6, '#343a60'], [20, 14.5, -12.6, 4.8, '#2c3052'], [17, 12, -17.6, 5.4, '#232644']]) { a.box(0, y, 2, w, h, d, c, 'brick'); a.box(0, y + h / 2, 2, w + .9, .4, d + .9, '#7a5a3a', 'metal'); }
          for (let i = -4; i <= 4; i++) for (const [y, z] of [[-7.9, 10.56], [-12.6, 9.31]]) { a.glow(i * 2.3, y, z, .8, 1.3, .1, (i + 9) % 3 ? '#ffcf70' : '#6a5a9a'); a.box(i * 2.3, y - .85, z + .08, 1.2, .2, .2, '#7a5a3a', 'wood'); }
          for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) for (const [y, x] of [[-7.9, 11.56], [-12.6, 10.06]]) a.glow(s * x, y, 2 + k * 2.7, .1, 1.3, .8, k % 2 ? '#6a5a9a' : '#ffcf70');
          // brass balustrade just past the edges, low enough to see over
          const rail = (x, z, w, d) => { a.box(x, .62, z, w, .14, d, '#e8b45a', 'metal'); a.box(x, -.4, z, w, .3, d, '#7a5a3a', 'metal'); };
          for (const s of [-1, 1]) {
            rail(s * 13.35, -5.6, .22, 5); rail(s * 13.35, 9.6, .22, 5);
            for (let z = -7.6; z <= 11.8; z += 1.35) if (z < -3.2 || z > 7.2) a.box(s * 13.35, .15, z, .14, .9, .14, '#c89038', 'metal');
            for (const z of [-8.1, 12.2]) { a.box(s * 13.4, .2, z, .7, 1.7, .7, '#3d4266', 'stone'); a.box(s * 13.4, 1.2, z, .9, .24, .9, '#e8b45a', 'metal'); a.glow(s * 13.4, 1.65, z, .42, .6, .42, '#ffd878'); a.box(s * 13.4, 2.05, z, .6, .2, .6, '#e8b45a', 'metal'); }
          }
          rail(0, 12.3, 26.6, .22);
          for (let x = -12.6; x <= 12.6; x += 1.4) a.box(x, .15, 12.3, .14, .9, .14, '#c89038', 'metal');
          // storm towers far off, windows lit
          const R = seeded(31);
          for (let i = 0; i < 12; i++) {
            const s = i % 2 ? 1 : -1, x = s * (31 + R() * 24), z = -52 + R() * 52, h = 11 + R() * 16, top = -15 + h;
            a.far(x, -15 + h / 2, z, 3.4, h, 3.4, '#3a3264', 'brick'); a.far(x, top + .1, z, 4.3, .4, 4.3, '#7a5a3a', 'wood');
            for (let k = 0; k < 4; k++) a.far(x, top + .7 + k * .9, z, 4 - k, .9, 4 - k, '#5a3a7a', 'roof');
            a.glow(x - s * 1.75, top - 3 - R() * 5, z, .12, 1.1, .7, '#ffcf70');
          }
          for (let i = 0; i < 9; i++) cloud(farB(a), -44 + i * 11 + R() * 4, -9 + R() * 4, -40 - R() * 12, 3.4, '#3a2e62', '#2e2450', i + 2);
          a.sparkle(0, 7, 2, 14, ['#c8b8ff', '#8ad8ff'], 3, -.4);
        }
      };
    }

    function build(F) {
      const P = F.P = {};
      const root = P.body = group(F.root, 0, 0, BZ);
      // the lower cloud he floats on
      model(root, b => {
        cloud(b, 0, -4.8, -.5, 3.1, C2, '#584f84', 3); cloud(b, 0, -1.9, .1, 2.9, C1, C2, 5);
        blob(b, 0, -9, -1, 4.2, 2.6, 3.4, '#4a4278', 'snow'); blob(b, 0, -12, -1.5, 2.6, 2, 2.2, '#3a3464', 'snow');
      }, { dense: .6 });
      // waistcoat, lapels, buttons, watch chain
      const torso = P.torso = group(root, 0, 0, 0);
      model(torso, (b, l) => {
        blob(b, 0, 3.4, -.4, 5.4, 4.4, 3.4, COAT, 'cloth', 8);
        b.box(0, 3.2, 2.9, 4.6, 6.4, .5, '#e9e2f6', 'cloth');
        for (const s of [-1, 1]) {
          b.box(s * 3.1, 3.4, 2.75, 2.2, 6.6, .7, COAT, 'cloth', 0, 0, -s * .1); b.box(s * 2.2, 4.7, 3.15, 1.2, 4, .25, COAT_D, 'cloth', 0, 0, -s * .34);
          b.box(s * 2.55, 6.2, 3.3, .5, 1.5, .2, GOLD, 'metal', 0, 0, -s * .34);
          blob(b, s * 5.4, 5.9, -.2, 2, 1.7, 1.8, C1, 'snow');
          b.box(s * 5.4, 7.45, .2, 2.4, .3, 1.9, GOLD_D, 'metal', 0, 0, -s * .12);
          for (let k = -1; k <= 1; k++) b.box(s * 5.4 + k * .7, 7.05, 1.2, .22, .7, .22, GOLD, 'metal');
        }
        for (let k = 0; k < 4; k++) { b.box(.85, 4.9 - k * 1.25, 3.3, .55, .55, .25, GOLD, 'metal'); l.box(.75, 5.0 - k * 1.25, 3.46, .16, .16, .05, '#fff4c0'); }
        for (let i = 0; i <= 10; i++) { const u = i / 10; b.box(-3 + u * 3.9, 2.4 - Math.sin(u * Math.PI) * 1.1, 3.4, .34, .22, .16, GOLD, 'metal', 0, 0, Math.cos(u * Math.PI) * .7); }
        b.box(-3.2, 2.2, 3.4, .9, .9, .25, GOLD, 'metal', 0, 0, .785);
        // bow tie
        for (const s of [-1, 1]) { b.box(s * .9, 6.55, 3.35, 1.1, 1, .35, RED, 'cloth', 0, 0, s * .18); b.box(s * 1.5, 6.6, 3.3, .4, 1.3, .3, RED, 'cloth', 0, 0, s * .18); }
        b.box(0, 6.5, 3.5, .7, .6, .4, '#a8202e', 'cloth');
        // "DUE" pinned to the coat
        b.box(-3.3, 5.1, 3.35, 2.4, 1.2, .12, PAPER); word(l, 'DUE', -3.3, 5.1, 3.45, .19, RED, false);
      });
      // the drawer in his belly: a cabinet front that slides out
      model(torso, b => { b.box(0, 1.5, 3, 4.4, 2.7, .5, '#2a1426', 'wood'); b.box(0, 2.95, 3.3, 4.8, .3, .3, GOLD_D, 'metal'); b.box(0, .05, 3.3, 4.8, .3, .3, GOLD_D, 'metal'); for (const s of [-1, 1]) b.box(s * 2.3, 1.5, 3.3, .3, 3.2, .3, GOLD_D, 'metal'); });
      P.drawer = group(torso, 0, 1.5, 3.2);
      model(P.drawer, (b, l) => {
        b.box(0, 0, .2, 4, 2.3, .4, '#8a5030', 'wood'); b.box(0, 0, .45, 3.4, 1.7, .14, '#a2623a', 'wood');
        b.box(0, .25, .68, 1.6, .22, .22, GOLD, 'metal'); for (const s of [-1, 1]) b.box(s * .7, .25, .56, .22, .22, .24, GOLD_D, 'metal');
        b.box(0, -.5, .56, 1.1, .5, .06, PAPER); l.box(0, -.5, .6, .8, .1, .04, INK);
        // the tray behind it, full of coins
        for (const s of [-1, 1]) b.box(s * 1.85, -.3, -1, .25, 1.4, 2.2, '#70401f', 'wood'); b.box(0, -.95, -1, 3.9, .2, 2.2, '#5a3018', 'wood');
        for (let i = 0; i < 16; i++) l.box(-1.4 + (i % 6) * .55, -.68 + Math.floor(i / 6) * .2, -.3 - (i % 3) * .4, .46, .2, .46, i % 3 ? GOLD : '#ffe07a', 'plain', 0, i, 0);
      });
      // head: cloud face, monocle, moustache, top hat
      const head = P.head = group(torso, 0, 8, .4);
      model(head, b => {
        blob(b, 0, 1.6, 0, 3.1, 2.5, 2.5, C3, 'snow', 7);
        for (const s of [-1, 1]) { blob(b, s * 2.5, .7, .5, 1.4, 1.2, 1.4, C3, 'snow'); blob(b, s * 3.2, 2.2, -.3, 1.1, 1, 1.1, C1, 'snow'); }
        blob(b, 0, .1, 1.3, 2, 1.1, 1.4, '#d4cdf0', 'snow');
      });
      P.eyes = [-1, 1].map(s => {
        const e = group(head, s * 1.15, 2, 2.42);
        const white = model(e, (b, l) => { l.box(0, 0, 0, .95, .72, .12, '#ffffff'); }, { shadow: false });
        const pupil = model(e, (b, l) => { l.box(0, 0, .1, .34, .42, .08, '#241638'); l.box(.09, .1, .16, .11, .11, .04, '#ffffff'); }, { shadow: false });
        const angry = model(e, (b, l) => { l.box(0, 0, .02, 1, .76, .1, '#ff3a3a'); l.box(0, 0, .09, .2, .6, .06, '#ffe0a0'); }, { shadow: false });
        angry.visible = false;
        return { e, white, pupil, angry };
      });
      P.brows = [-1, 1].map(s => {
        const g = group(head, s * 1.25, 2.8, 2.5);
        model(g, b => { b.box(0, 0, 0, 1.6, .5, .6, '#4c447c', 'fur'); b.box(s * .8, .14, -.05, .5, .5, .5, '#4c447c', 'fur'); });
        return g;
      });
      model(head, (b, l) => {                              // the monocle and its cord
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.box(1.15 + Math.sin(a) * .72, 2 + Math.cos(a) * .72, 2.72, .32, .18, .2, GOLD, 'metal', 0, 0, -a); }
        for (let i = 0; i < 9; i++) b.box(1.9 + i * .12, 1.4 - i * .3 + i * i * .012, 2.55, .12, .24, .12, GOLD_D, 'metal');
        l.box(1.45, 2.3, 2.66, .14, .34, .05, '#dff6ff', 'plain', 0, 0, -.7);
        // curled lightning moustache
        for (const s of [-1, 1]) { b.box(s * .8, .85, 2.75, 1.4, .46, .4, '#ffe66a', 'plain', 0, 0, s * .12); b.box(s * 1.75, .62, 2.6, .9, .36, .34, '#ffd23d', 'plain', 0, 0, -s * .55); b.box(s * 2.25, 1.02, 2.5, .34, .8, .3, '#ffe66a', 'plain', 0, 0, -s * .3); }
        l.box(0, 1.3, 2.75, .75, .8, .7, '#9d8cd0');
      });
      P.mouth = model(head, (b, l) => { b.box(0, 0, 0, 1.5, .5, .3, '#2a1440'); for (let k = -2; k <= 2; k++) l.box(k * .28, .14, .16, .2, .18, .05, k === 1 ? GOLD : '#ffffff'); }, { x: 0, y: .25, z: 2.7 });
      P.specs = model(head, b => { for (const s of [-1, 1]) for (const [x, y, w, h] of [[0, .45, 1.1, .12], [0, -.45, 1.1, .12], [-.52, 0, .12, .9], [.52, 0, .12, .9]]) b.box(s * 1.15 + x, 2 + y, 2.9, w, h, .12, '#2a2030', 'metal'); b.box(0, 2.1, 2.9, .9, .1, .1, '#2a2030', 'metal'); });
      P.specs.visible = false;
      P.hat = group(head, 0, 3.7, -.2);
      model(P.hat, (b, l) => {
        b.box(0, .15, 0, 5.4, .4, 4.2, '#1c1230', 'cloth'); b.box(0, .15, 0, 4.4, .42, 5, '#1c1230', 'cloth');
        b.box(0, 2, 0, 3.4, 3.4, 2.9, '#241840', 'cloth'); b.box(0, 3.85, 0, 3.7, .4, 3.2, '#2e2050', 'cloth');
        b.box(0, .85, 0, 3.55, .8, 3.05, GOLD, 'metal'); l.box(0, .85, 1.56, .8, .8, .08, '#ff5a7a', 'plain', 0, 0, .785);
        b.box(1.9, 1.2, .6, .1, 1.2, .9, PAPER, 'plain', 0, .2, -.25); l.box(1.98, 1.4, .6, .04, .14, .6, RED, 'plain', 0, .2, -.25);
      });
      // arms: puffed sleeves to gloved hands; one holds the stamp, one the quill
      P.arms = [-1, 1].map(s => {
        const seg = w0 => model(F.root, b => { for (let i = 0; i < 4; i++) { const w = w0 - i * .14; b.box(0, 0, .125 + i * .25, w, w, .27, i % 2 ? COAT_D : COAT, 'cloth'); } }, { see: true });
        const sleeve = seg(1.9), fore = seg(1.55), elbow = model(F.root, b => blob(b, 0, 0, 0, 1.05, 1.05, 1.05, COAT, 'cloth', 4), { see: true });
        const cuff = model(F.root, b => { b.box(0, 0, 0, 2.3, 2.3, .6, '#e9e2f6', 'cloth'); b.box(0, 0, .35, 1.9, 1.9, .2, GOLD, 'metal'); }, { see: true });
        const hand = group(F.root);
        model(hand, b => {
          blob(b, 0, 0, 0, 1.5, 1, 1.4, '#f4f0ff', 'cloth');
          for (let k = -1; k <= 1; k++) { b.box(k * .8, -.55, 1.1, .66, .7, 1.2, '#f4f0ff', 'cloth'); b.box(k * .8, .6, 1.05, .2, .1, .8, '#b8b0d8', 'cloth'); }
          b.box(-s * 1.55, -.1, .2, .7, .75, 1.3, '#f4f0ff', 'cloth', 0, -s * .5);
        }, { see: true });
        return { s, sleeve, fore, elbow, cuff, hand };
      });
      P.stamp = group(F.root);
      model(P.stamp, (b, l) => {
        b.box(0, .5, 0, 5.2, 1, 3.4, '#7a2430', 'wood'); b.box(0, .02, 0, 5, .2, 3.2, RED); b.box(0, 1.25, 0, 3.6, .5, 2.4, GOLD, 'metal');
        b.box(0, 2.4, 0, 1.1, 2, 1.1, '#8a5030', 'wood'); blob(b, 0, 4, 0, 1.3, 1, 1.3, '#a2623a', 'wood');
        word(l, 'DUE', 0, 1.02, 0, .34, '#ffd0d0');
      }, { see: true });
      P.quill = group(F.root);
      model(P.quill, (b, l) => {
        for (let i = 0; i < 9; i++) { const w = .5 + Math.sin(i / 8 * Math.PI) * 1.5; b.box(0, 1.2 + i * .62, 0, w, .66, .18, i % 2 ? '#e8e0ff' : '#c8b8f8', 'cloth', 0, 0, -.06); b.box(0, 1.2 + i * .62, .1, .18, .66, .1, '#8a7ac0', 'wood'); }
        b.box(0, .5, 0, .34, 1, .34, GOLD, 'metal'); b.box(0, -.15, 0, .2, .5, .2, INK, 'metal'); l.box(0, -.45, 0, .14, .14, .14, '#6a5aff');
      }, { see: true });
      P.ledger = group(F.root);
      model(P.ledger, (b, l) => {
        b.box(0, 0, -.2, 9.6, 5.4, .5, '#6a1f30', 'cloth'); for (const s of [-1, 1]) { b.box(s * 2.3, 0, .15, 4.3, 4.9, .3, PAPER, 'cloth', 0, -s * .09); for (let k = 0; k < 7; k++) l.box(s * 2.3, 1.7 - k * .55, .34 + .2 * 0, 3.2 - (k % 3) * .6, .14, .06, k === 3 ? RED : INK, 'plain', 0, -s * .09); }
        b.box(0, 0, .2, .3, 5.2, .5, '#4a1220', 'cloth');
        for (const s of [-1, 1]) for (const y of [-1, 1]) b.box(s * 4.6, y * 2.5, -.1, .8, .8, .7, GOLD, 'metal');
      }, { see: true });
      P.ledger.visible = false;
      // two loveseats, four fat cushions, and a gap his drawer comes through
      for (const at of SOFA) model(F.root, b => {
        b.box(0, .35, -.1, 4.7, .6, 2, '#5a1f62', 'cloth'); b.box(0, 1.35, -.9, 4.7, 1.6, .6, '#7a2f86', 'cloth');
        for (let x = -2; x <= 2; x += .8) b.box(x, 2.2, -.9, .7, .34, .66, '#8a3a98', 'cloth');
        for (const s of [-1, 1]) { b.box(s * 2.45, 1, 0, .5, 1.2, 2.2, '#7a2f86', 'cloth'); b.box(s * 2.45, 1.75, 0, .66, .42, 2.3, '#8a3a98', 'cloth'); b.box(s * 2.45, 1.75, 1.2, .4, .4, .12, GOLD, 'metal'); for (const z of [-.7, .7]) b.box(s * 2.1, -.02, z, .5, .2, .5, GOLD_D, 'metal'); }
        for (let x = -2; x <= 2; x += 1) b.box(x, .3, .93, .2, .2, .1, GOLD, 'metal');
      }, { x: at, z: COUCH_Z, see: true });
      P.cush = CUSH.map((x, k) => {
        const g = group(F.root, x, .66, COUCH_Z + .15);
        model(g, b => { blob(b, 0, .28, 0, 1.04, .36, .92, k % 2 ? '#c4479a' : '#d65aac', 'cloth', 3); b.box(0, .66, 0, .34, .1, .34, GOLD, 'metal', 0, .785); for (const s of [-1, 1]) b.box(s * .86, .3, .78, .14, .3, .14, GOLD, 'metal'); }, { see: true });
        const glint = model(g, (b, l) => { l.box(0, 1.3, 0, .5, .5, .1, '#ffe66a', 'plain', 0, 0, .785); l.box(0, 1.3, 0, .16, .16, .14, '#ffffff', 'plain', 0, 0, .785); l.box(0, .66, .8, .7, .14, .14, GOLD); }, { shadow: false });
        glint.visible = false;
        return { g, glint, x, squash: 0 };
      });
      // rent shelf on the east rail: the coins stack up where everyone can see them
      model(F.root, b => { b.box(0, .2, 0, 1.7, .4, 4.6, '#7a5a3a', 'wood'); b.box(0, -.2, 0, 1.2, .5, .5, '#5a4028', 'wood'); b.box(.55, 1.4, -2.1, .2, 2.4, .2, '#7a5a3a', 'wood'); }, { x: 14, z: .6 });
      P.rent = Array.from({ length: 12 }, (_, i) => {
        const g = model(F.root, (b, l) => { b.box(0, 0, 0, .8, .24, .8, GOLD, 'metal'); b.box(0, 0, 0, .8, .24, .8, GOLD_D, 'metal', 0, .785); l.box(0, .13, 0, .36, .04, .36, '#ffe58a', 'plain', 0, .4); }, { x: 14, y: .53 + Math.floor(i / 4) * .26, z: -.9 + (i % 4) * 1.0 });
        g.visible = false; return g;
      });
      P.fly = Array.from({ length: 6 }, () => { const g = model(F.root, (b, l) => { l.box(0, 0, 0, .55, .55, .16, GOLD, 'metal'); l.box(0, 0, .09, .25, .25, .04, '#fff4c0'); }, { shadow: false }); g.visible = false; return { g, t: 9, from: [0, 0, 0] }; });
      // mooring posts and chains
      P.posts = POSTS.map(([x, z]) => {
        model(F.root, b => { b.box(0, .3, 0, 1.5, .6, 1.5, '#3d4266', 'stone'); b.box(0, .95, 0, 1, .9, 1, '#6a6488', 'metal'); b.box(0, 1.5, 0, 1.35, .26, 1.35, GOLD_D, 'metal'); b.box(0, 1.8, 0, .55, .4, .55, '#4a4668', 'metal'); }, { x, z, see: true });
        const hot = model(F.root, (b, l) => { l.box(0, .95, .53, .5, .5, .08, '#8afcff', 'plain', 0, 0, .785); l.box(0, .95, -.53, .5, .5, .08, '#8afcff', 'plain', 0, 0, .785); for (const s of [-1, 1]) l.box(s * .53, .95, 0, .08, .5, .5, '#8afcff', 'plain', .785); l.box(0, 2.3, 0, .34, .34, .34, '#eaffff', 'plain', .785, .785); }, { x, z, shadow: false });
        hot.visible = false;
        return { x, z, hot };
      });
      const linkMat = new THREE.MeshLambertMaterial({ color: '#b8b4d4' }); F.own.push(linkMat);
      P.links = new THREE.InstancedMesh(F.geo.box, linkMat, 4 * 34); P.links.frustumCulled = false; P.links.castShadow = true; F.root.add(P.links);
      P.dummy = new THREE.Object3D();
      // the four invoices on the roof
      P.bills = BILLS.map(([x, z], k) => {
        const g = group(F.root, x, .02, z);
        model(g, (b, l) => {
          b.box(0, .012, 0, 3.8, .025, 4.6, '#e8dcc0'); b.box(0, .03, 0, 3.5, .02, 4.3, PAPER);
          b.box(0, .046, -1.6, 2.9, .012, .7, INK); for (let i = 0; i < 5; i++) { b.box(-.35, .046, -.7 + i * .42, 2.2 - (i % 3) * .35, .012, .13, '#8a80a8'); b.box(1.25, .046, -.7 + i * .42, .55, .012, .13, '#8a80a8'); }
          b.box(1.1, .048, 1.65, .8, .02, .8, RED, 'plain', 0, .785);
        }, { shadow: false });
        const due = model(g, (b, l) => word(l, 'DUE', -.45, .065, 1.6, .2, RED), { shadow: false });
        const paid = model(g, (b, l) => { for (const s of [-1, 1]) { l.box(0, .08, s * 1.05, 3.5, .03, .2, GREEN); l.box(s * 1.75, .08, 0, .2, .03, 2.3, GREEN); } word(l, 'PAID', 0, .085, 0, .22, GREEN); }, { shadow: false });
        paid.visible = false; paid.rotation.y = k % 2 ? .25 : -.25;
        const glow = F.cue('#7aff9a', 2.3, g); glow.position.y = .1;
        return { g, due, paid, glow, x, z };
      });
      // the roof tiles, each its own slab so it can be taken away
      P.tiles = Array.from({ length: 15 }, (_, k) => {
        const [x, z] = tileAt(k), col = k % 5, g = group(F.root, x, 0, z);
        model(g, (b, l) => {
          b.box(0, -.55, 0, 5.18, 1.1, 4.98, (col + Math.floor(k / 5)) % 2 ? '#5d6794' : '#555e8a', 'stone');
          b.box(0, -1.2, 0, 4.2, .3, 4, '#282a48', 'metal');
          for (const s of [-1, 1]) { b.box(s * 2.52, -.02, 0, .14, .05, 4.9, '#e8b45a', 'metal'); b.box(0, -.02, s * 2.42, 4.9, .05, .14, '#e8b45a', 'metal'); }
          if (col === 2) { b.box(0, .006, 0, 3.4, .014, 4.98, '#6a2a5a', 'cloth'); b.box(0, .014, 0, .62, .012, .62, '#e8b45a', 'metal', 0, .785); }
        });
        const doom = F.mesh(g, F.geo.box, F.soft(RED, .4), 0, .06, 0); doom.scale.set(4.9, .04, 4.7); doom.visible = false;
        const due = model(g, (b, l) => word(l, 'DUE', 0, .1, 0, .3, '#ffe0e0'), { shadow: false }); due.visible = false;
        return { g, doom, due, gone: false, t: -99, x, z };
      });
      // the furniture he could not be bothered to carry off, circling where the floor was
      P.rugs = Array.from({ length: RUGS }, (_, i) => {
        const c = ['#a83a6a', '#3a7aa8', '#7a4aa8', '#a8682a', '#3a8a6a'][i], g = group(F.root);
        model(g, (b, l) => {
          for (const [w, d] of [[5.2, 2.2], [4.4, 3.4], [3.4, 4.4], [2.2, 5.2]]) b.box(0, -.3, 0, w, .56, d, '#8a5a30', 'wood');
          for (const [w, d] of [[4.6, 1.9], [3.8, 3], [3, 3.8], [1.9, 4.6]]) b.box(0, -.008, 0, w, .02, d, c, 'cloth');
          b.box(0, .01, 0, 1.6, .012, 1.6, '#e8b45a', 'metal', 0, .785); b.box(0, .02, 0, 1, .012, 1, c, 'cloth');
          for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; l.box(Math.sin(a) * 2.5, .02, Math.cos(a) * 2.5, .3, .03, .3, '#ffd878', 'plain', 0, a); }
          b.box(0, -1, 0, .7, 1, .7, '#5a3818', 'wood'); b.box(0, -1.6, 0, 1.8, .2, 1.8, '#c89038', 'metal');
        });
        g.visible = false; return g;
      });
      // rolls of red tape that unfurl across the floor
      P.tapes = Array.from({ length: 6 }, () => { const g = model(F.root, (b, l) => { l.box(0, 0, .5, 1, .1, 1, '#e2303f'); l.box(0, .06, .5, .12, .02, 1, '#ffd0d0'); }, { shadow: false }); g.visible = false; return g; });
      // the red line: a glowing ruler that swings across the whole roof
      P.line = group(F.root, 0, .5, PIVOT);
      model(P.line, (b, l) => { l.box(0, 0, 11.5, .24, .24, 23, '#ff3040'); for (let i = 1; i < 23; i++) l.box(0, .17, i, i % 5 ? .34 : .6, .08, .1, '#ffd0d0'); }, { shadow: false });
      const hub = model(P.line, (b, l) => { b.box(0, 0, 0, 1.2, .8, 1.2, GOLD_D, 'metal'); l.box(0, .5, 0, .5, .3, .5, '#ff5a6a'); });
      P.line.visible = false;
      // the rainbow that comes out when the rent is settled
      P.bow = group(F.root, 0, -4, -30);
      model(P.bow, (b, l) => { ['#ff5a6a', '#ff9a3a', '#ffe05a', '#6ae86a', '#5ab8ff', '#9a7aff'].forEach((c, k) => { const r = 19 - k * 1.1; for (let i = 0; i <= 34; i++) { const a = -Math.PI / 2 + i / 34 * Math.PI; l.box(Math.sin(a) * r, Math.cos(a) * r, -k * .05, r * .1, 1.08, .5, c, 'plain', 0, 0, -a); } }); }, { shadow: false });
      P.bow.visible = false;
      F.rainer = rainField(F);
    }

    const hitsNeed = F => 3 + Math.floor((F.players() - 1) / 2);
    const coinNeed = F => F.players() > 2 ? 4 : 3;
    const phaseOf = F => F.S.pips >= 5 ? 1 : F.S.pips >= 3 ? 2 : 3;
    const PLAN = [null, ['tape', 'audit', 'stamp', 'ledger', 'sweep', 'audit'], ['sweep', 'audit', 'stamp', 'gust', 'tape', 'audit', 'stamp'], ['ledger', 'stamp', 'sweep', 'audit', 'gust', 'tape', 'stamp', 'audit']];
    const LANES = [-1.6, 3.6, 8.8];
    const billPos = (F, k) => phaseOf(F) === 3 ? rugAt(F.S.t, k) : BILLS[k];
    // where the red line points, and when it is moving
    const lineAngle = S => { const s = S.seq % 2 ? 1 : -1, u = S.mt < 1.3 ? 0 : S.mt < 3.5 ? ease((S.mt - 1.3) / 2.2) : 1 - ease((S.mt - 3.9) / 2.2); return s * (-1.3 + u * 2.6); };

    const moves = {
      tape: { dur: 4, at: F => {
        const d = angle(F.S.ax, F.S.az + 8.4), list = [];
        const volley = (t, off) => { for (const a of off) list.push([t, { x: 0, z: -8.4, dir: r2(d + a), len: 22, width: 1.7, time: 1.25, color: '#ff5a6a', dmg: 14, knock: 6, tag: ['wrap', 2.2] }]); };
        volley(.2, [-.44, 0, .44]); if (phaseOf(F) > 1) volley(1.7, [-.22, .22, .66]);
        return list;
      } },
      stamp: { dur: 5.6, at: F => [[.1, { x: r1(F.S.ax), z: r1(F.S.az), r: 3, time: 1.5, color: '#ff3b4f', fx: 'boom', dmg: 20, knock: 13, tag: ['disarm', 6] }], [1.62, { x: r1(F.S.ax), z: r1(F.S.az), r: 8.5, width: 5, time: .9, color: '#ff8a5a', fx: 'wave', dmg: 13, knock: 9 }]] },
      ledger: { dur: 4.4, at: F => LANES.map((z, k) => { const back = phaseOf(F) === 3 && k === 1; return [.3 + (F.S.seq % 2 ? 2 - k : k) * .6, { x: back ? 13 : -13, z, dir: r2(back ? -Math.PI / 2 : Math.PI / 2), len: 26, width: 2.7, time: 1.15, color: '#c8a0ff', dmg: 16, knock: 9 }]; }) },
      sweep: { dur: 6.3 },
      gust: { dur: 4.2 },
      audit: { dur: 8 }
    };
    // during an audit he peeks three times; "look" is when moving costs you
    const LOOKS = [2.4, 4.4, 6.4];
    const looking = mt => LOOKS.some(t => mt > t && mt < t + .8), warning = mt => LOOKS.some(t => mt > t - .9 && mt <= t);

    // which tiles he takes next: the ones goblins stand on first, never cutting the roof in two
    function seize(F) {
      const S = F.S, R = seeded(S.t * 13 + S.seq), keep = S.bill >= 0 ? BILL_TILE[S.bill] : -1;
      const under = F.alive().map(q => Math.floor((q.z + 3) / 5) * 5 + clamp(Math.round(q.x / 5.2) + 2, 0, 4));
      const order = [...under, ...Array.from({ length: 10 }, (_, k) => [R(), k]).sort((a, b) => a[0] - b[0]).map(p => p[1])];
      const whole = mask => {                        // every tile left can still be walked to from the back of the roof
        const seen = new Set(), queue = [0, 1, 2, 3, 4].filter(k => !(mask & (1 << k)));
        while (queue.length) { const k = queue.pop(); if (seen.has(k)) continue; seen.add(k); for (const n of [k - 5, k + 5, k % 5 ? k - 1 : -1, k % 5 < 4 ? k + 1 : -1]) if (n >= 0 && n < 10 && !(mask & (1 << n))) queue.push(n); }
        for (let k = 0; k < 10; k++) if (!(mask & (1 << k)) && !seen.has(k)) return false;
        return true;
      };
      let mask = 0, n = 0;
      for (const k of order) { if (n >= 5) break; if (k < 0 || k > 9 || k === keep || mask & (1 << k) || !whole(mask | (1 << k))) continue; mask |= 1 << k; n++; }
      return mask;
    }
    function hostFloor(F, dt, ph) {
      const S = F.S, gone = S.tiles % 32768, doomed = Math.floor(S.tiles / 32768);
      if (ph === 1) { S.tiles = 0; S.tileT = 0; return; }
      if (ph === 3) {
        if (gone !== ALL && doomed !== (ALL & ~gone)) { S.tiles = gone + (ALL & ~gone) * 32768; S.tileT = 0; }
        else if (doomed) { S.tileT += dt; if (S.tileT > 2.8) S.tiles = ALL; }
        return;
      }
      S.tileT += dt;
      if (!S.tiles) { if (S.tileT > 1.6) { S.tiles = seize(F) * 32768; S.tileT = 0; } }
      else if (doomed) { if (S.tileT > 1.8) { S.tiles = doomed; S.tileT = 0; } }
      else if (S.tileT > 4.5) { S.tiles = 0; S.tileT = 0; }
    }

    function host(F, dt) {
      const S = F.S, ph = phaseOf(F), alive = F.alive();
      hostFloor(F, dt, ph);
      // the next piece of business (never while the roof is first coming apart)
      if (!S.mv) {
        S.gap += dt;
        if (F.was !== ph) { if (F.was) S.gap = -2.4; F.was = ph; }
        if (S.gap > [0, .7, .45, .3][ph] && alive.length) {
          const key = PLAN[ph][S.seq % PLAN[ph].length]; S.gap = 0;
          const p = alive[S.seq % alive.length];
          F.start(key, { ax: r1(clamp(p.x, -11, 11)), az: r1(clamp(p.z, -3, 10.5)), used: 0 });
        }
      }
      const mv = F.move();
      // rent: couch cushions while his nose is in the books
      if (mv === 'audit' && S.mt > .9 && S.mt < 7.4 && S.used < coinNeed(F)) {
        for (let k = 0; k < 4 && S.used < coinNeed(F); k++) if (!(S.cush & (1 << k)) && F.struck(CUSH[k], 0, COUCH_Z + .3, .9).length) { S.cush |= 1 << k; S.used++; addCoin(F); }
      }
      if (mv !== 'audit') S.cush = 0;
      // the open drawer pays once
      if (mv === 'stamp' && F.hits && !S.used) { S.used = 1; addCoin(F); }
      // chains: lightning makes one post brittle now and then
      S.zapT += dt;
      if (S.done % 16 === 15 && S.pips > 0) S.done -= 15;          // four chains gone: he drops fresh anchors
      if (S.done >= 240 && S.pips > 0) S.done -= 240;              // and writes fresh invoices
      if (S.post < 0 && S.zapT > 5) {
        const left = [0, 1, 2, 3].filter(k => !(S.done & (1 << k)));
        if (left.length) {
          const near = alive[0] ?? { x: 0, z: 0 };
          left.sort((a, b) => hyp(POSTS[a][0] - near.x, POSTS[a][1] - near.z) - hyp(POSTS[b][0] - near.x, POSTS[b][1] - near.z));
          S.post = left[S.seq % Math.min(2, left.length)]; S.zapT = 0; setCrack(S, 0);
          F.warn({ x: POSTS[S.post][0], z: POSTS[S.post][1], r: 4.4, width: 2.6, time: 1.2, color: '#8afcff', fx: 'wave', dmg: 11, knock: 9 });
        }
      } else if (S.post >= 0) {
        if (S.zapT > 1.3 && F.struck(POSTS[S.post][0], 0, POSTS[S.post][1], .9).length) {
          setCrack(S, crack(S) + 1);
          if (crack(S) >= hitsNeed(F)) { S.done |= 1 << S.post; S.post = -1; S.zapT = 0; setCrack(S, 0); cost(F, 2); }
        }
        if (S.zapT > 6.5) { S.post = -1; S.zapT = 2; setCrack(S, 0); }
      }
      // forging: stand on the glowing invoice and stamp it, only with the right stamp
      if (F.has('paid_stamp')) {
        S.billT += dt;
        if (S.bill < 0 && S.billT > 2) {             // only an invoice whose floor is still there
          const pool = [0, 1, 2, 3].filter(k => !(S.done & (16 << k)) && (ph === 3 || !((S.tiles | Math.floor(S.tiles / 32768)) & (1 << BILL_TILE[k]))));
          if (pool.length) { S.bill = pool[S.seq % pool.length]; S.billT = 0; setInk(S, 0); }
        }
        else if (S.bill >= 0) {
          const [x, z] = billPos(F, S.bill);
          const stamped = F.swings.filter(s => Math.abs(s.x - x) < 2.3 && Math.abs(s.z - z) < 2.5).length;
          if (stamped) setInk(S, Math.min(9, ink(S) + stamped));
          if (ink(S) >= hitsNeed(F) + 1) { S.done |= 16 << S.bill; S.bill = -1; S.billT = -3; setInk(S, 0); cost(F, 1); }
          else if (S.billT > 9) { S.bill = -1; S.billT = 1; setInk(S, 0); }
        }
      }
    }
    const crack = S => S.prog % 10, ink = S => Math.floor(S.prog / 10) % 10, rent = S => Math.floor(S.prog / 100);
    const setCrack = (S, v) => S.prog += v - crack(S), setInk = (S, v) => S.prog += (v - ink(S)) * 10;
    function addCoin(F) {
      const S = F.S; S.got++; S.prog += 100;
      if (rent(S) >= coinNeed(F)) { S.prog -= rent(S) * 100; cost(F, 0); }
    }
    function cost(F, how) { F.pip(1); if (F.S.pips <= 0) F.S.out = how; }

    const weak = F => F.move() === 'stamp' && F.S.mt > 2.5 && F.S.mt < 5.4 && !F.S.used ? { x: 0, y: 0, z: -5.4, r: 1.7, height: 3 } : null;

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), mt = S.mt, ph = phaseOf(F), intro = F.b.intro;
      const dead = F.dead;
      if (F.changed('ph', ph) && !dead) {
        if (ph === 2) { F.say('Baron Brumble', 'REPOSSESSION! You only RENT that floor!', '#c8a0ff'); ctx.banner?.('THE FLOOR IS SEIZED', 'Step off the red tiles', '#ff5a6a'); F.tone(90, 45, 1.4, 'sawtooth', .2); F.shake(.7); }
        if (ph === 3) { F.say('Baron Brumble', 'Then I take the WHOLE floor! Enjoy the furniture!', '#ff7a8a'); ctx.banner?.('FORECLOSURE', 'Ride the furniture round the gap', '#ff5a6a'); F.tone(80, 40, 1.8, 'sawtooth', .22); F.shake(.9); ctx.flash?.('#ff5a6a'); }
      }
      // the floor itself: seized tiles flash, then drop away into the storm
      const gone = dead ? 0 : S.tiles % 32768, doomed = dead ? 0 : Math.floor(S.tiles / 32768);
      P.tiles.forEach((q, k) => {
        const off = !!(gone & (1 << k)), warn = !!(doomed & (1 << k));
        F.floor('t' + k, { on: !off });
        if (off !== q.gone) { q.gone = off; q.t = t; if (off) { F.emit(q.x, -.4, q.z, ['#e8b45a', '#8d86b8', '#ffffff'], { n: 14, speed: 4, up: 3, life: .8, size: .2 }); F.tone(150, 40, .5, 'square', .08); } }
        const age = t - q.t;
        q.g.visible = !off || age < 1.3;
        q.g.position.set(q.x, off ? -age * age * 11 : age < .5 && !dead ? -(1 - age * 2) * 2.4 : warn ? Math.sin(t * 34 + k) * .035 : 0, q.z);
        q.g.rotation.set(off ? age * (k % 2 ? 1.6 : -1.3) : 0, 0, off ? age * (k % 3 - 1) * 1.4 : 0);
        q.doom.visible = warn && Math.sin(t * 16) > -.4; q.due.visible = warn;
      });
      if (F.changed('doom', doomed) && doomed && !dead) { F.tone(500, 500, .12, 'square', .14); F.tone(500, 500, .12, 'square', .14, .22); if (ph === 2) ctx.callout?.('SEIZING THE RED TILES!'); }
      const age = F.since('ring', ph === 3 && !dead);
      P.rugs.forEach((g, i) => {
        const on = ph === 3 && !dead, [x, z] = rugAt(t, i), y = -.02 - (1 - ease(age / 2.2)) * 7;
        F.floor('r' + i, { on, x: r2(x), y: r2(y), z: r2(z) });
        g.visible = on; g.position.set(x, y, z); g.rotation.y = t * .3 + i;
      });
      if (intro <= 2.6 && F.changed('hello', intro <= 2.6)) F.say('Baron Brumble', 'No rent, no rain. It is all in the contract.', '#c8a0ff');
      // he gives away the ways to beat him
      if (F.changed('brag', t > 9) && t > 9 && !dead) F.say('Baron Brumble', F.has('paid_stamp') ? 'Do NOT touch my chains, my couch, or... is that a PAID stamp?!' : 'Whatever you do, leave my chains and couch cushions ALONE.', '#c8a0ff');
      // breathing, and leaning in
      const audit = mv === 'audit' && !dead ? bump(mt, .2, 7.8, .8) : 0, peek = mv === 'audit' && !dead ? Math.max(...LOOKS.map(a => bump(mt, a - .2, a + .9, .2))) : 0;
      const open = mv === 'stamp' && !dead ? bump(mt, 2.3, 5.7, .35) : 0;
      const rise = intro > 0 ? 1 - ease((3.4 - intro) / 2.4) : 0;
      let by = LOW + Math.sin(t * 1.1) * .3 - rise * 16, bz = BZ, sc = 1, bx = Math.sin(t * .42) * .5;
      P.torso.rotation.x = audit * .13 + Math.sin(t * 1.3) * .012;
      P.drawer.position.z = 3.2 + open * 5.4; P.drawer.position.y = 1.5 + open * .25; P.drawer.rotation.z = open ? Math.sin(t * 22) * .02 : 0;
      const headTo = F.me() ? clamp(F.me().x * .03, -.3, .3) : 0;
      P.head.rotation.y = headTo * (1 - audit) + Math.sin(t * .7) * .05;
      P.head.rotation.x = audit * .28 - peek * .3 + (ph === 3 ? .05 : 0);
      P.specs.visible = audit > .4;
      P.hat.position.y = 3.7 + (mv === 'stamp' ? Math.max(0, Math.sin(clamp((mt - 1.6) / .5, 0, 1) * Math.PI)) * 1.2 : 0); P.hat.rotation.z = Math.sin(t * 1.7) * .04 + (open ? .12 : 0);
      P.mouth.scale.y = 1 + open * 1.2 + (mv === 'sweep' ? Math.abs(Math.sin(t * 9)) : 0) + peek * .8;
      P.eyes.forEach((e, i) => {
        const mad = (peek > .6 && looking(mt)) || ph === 3;
        e.angry.visible = mad; e.white.visible = !mad; e.pupil.visible = !mad;
        e.pupil.position.set(headTo * .5, -audit * .14, 0);
        const blink = (t + i * .05) % 4.1 < .12 || (open > .5);
        e.e.scale.y = blink ? (open > .5 ? .4 : .12) : 1;
      });
      P.brows.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.z = s * (ph === 1 ? .12 : .34) - s * open * .5; g.position.y = 2.8 + peek * .3 + open * .25 - (ph === 3 ? .1 : 0); });
      // hands
      const hand = [[bx - 8.2 + Math.sin(t * .9) * .4, 3.4 + Math.sin(t * 1.4) * .5, -9.6], [bx + 8.2 - Math.sin(t * .9) * .4, 3.4 + Math.cos(t * 1.4) * .5, -9.6]];
      const to = (i, x, y, z, k) => { hand[i][0] = lerp(hand[i][0], x, k); hand[i][1] = lerp(hand[i][1], y, k); hand[i][2] = lerp(hand[i][2], z, k); };
      let stampAt = null, quillAt = null;
      if (mv === 'stamp' && !dead) {
        const up = ramp(mt, .1, 1), down = clamp((mt - 1.42) / .18, 0, 1) ** 2, back = ramp(mt, 2.5, 3.4);
        const x = S.ax, z = S.az;
        const sx = lerp(lerp(hand[1][0], x, up), hand[1][0], back), sy = lerp(lerp(lerp(3, 7.6 + Math.sin(mt * 40) * (mt > 1 && mt < 1.42 ? .12 : 0), up), 0, down), 4, back), sz = lerp(lerp(hand[1][2], z, up), hand[1][2], back);
        stampAt = [sx, sy, sz]; to(1, sx, sy + 4.6, sz, 1 - back * .9);
        to(0, -7.5, 1.6, -8.4, open);
      }
      if (mv === 'ledger' && !dead) {
        // the quill follows the lane that is about to strike
        let k = 0; const order = S.seq % 2 ? [2, 1, 0] : [0, 1, 2];
        order.forEach((z, i) => { if (mt > i * .75) k = i; });
        const u = clamp((mt - (.3 + k * .75) - .9) / .55, 0, 1), x = lerp(-13.5, 13.5, u), z = LANES[order[k]], on = bump(mt, .3, 3.9, .4);
        quillAt = [lerp(9, x, on), lerp(4, .7 + (1 - ramp(mt - (.3 + k * .75), .5, 1.1)) * 3, on), lerp(-9, z, on)];
        to(1, quillAt[0] + 1.6, quillAt[1] + 4.4, quillAt[2], on);
      }
      if (mv === 'sweep' && !dead) { const k = bump(mt, 0, 6.3, .5), a = lineAngle(S); to(0, Math.sin(a) * 4 - 2.6, 2.4, PIVOT - .6, k); to(1, Math.sin(a) * 4 + 2.6, 2.4, PIVOT - .6, k); }
      if (mv === 'gust' && !dead) { const k = bump(mt, 0, 4, .6); to(0, -3, 8.5, -8, k); to(1, 3, 8.5, -8, k); P.head.rotation.x += k * .2; P.mouth.scale.y = 1 + k * 2; }
      if (mv === 'tape' && !dead) { const k = bump(mt, 0, 4, .4); to(0, -3.4 + Math.sin(mt * 8), 2 + Math.cos(mt * 8) * .6, -8.4, k); to(1, 3.4 - Math.sin(mt * 8), 2 + Math.cos(mt * 8) * .6, -8.4, k); }
      if (audit) { to(0, bx - 4.6, 4.4, -7.4, audit); to(1, bx + 4.6, 4.4, -7.4, audit); }
      P.ledger.visible = audit > .05 && !dead;
      if (P.ledger.visible) { P.ledger.position.set(bx, 4.6 + (1 - audit) * -6 - peek * 2.2, -7.7); P.ledger.rotation.x = -.34 - peek * .2; }
      // the goodbyes
      if (dead) {
        const out = S.out, k = ramp(dead, .8, 4.4);
        if (out === 2) { by += k * k * 26; bz -= k * 26; sc = 1 - k * .5; bx += Math.sin(dead * 2) * k * 5; hand[1][1] += 4 + Math.sin(dead * 12) * 1.2; }
        else if (out === 0) { by -= ramp(dead, 1, 3) * 3.4; P.head.rotation.x = .1 + Math.sin(dead * 3) * .08; P.drawer.position.z = 3.2 + bump(dead, .5, 4, .5) * 2.4; to(0, -1.8, 3.4, -8.6, ramp(dead, .6, 1.6)); to(1, 1.8, 4.2, -8.6, ramp(dead, .6, 1.6)); P.specs.visible = true; }
        else { P.torso.rotation.x = bump(dead, .8, 2.8, .6) * .45; sc = 1 - ramp(dead, 2.6, 4.6) * .92; by += ramp(dead, 2.6, 4.6) * 6; P.head.rotation.y = Math.sin(dead * 6) * (dead < 1.4 ? .25 : 0); }
        P.hat.position.y += out === 0 ? bump(dead, 1.6, 3.6, .4) * 1.8 : 0;
      }
      P.body.position.set(bx, by, bz); P.body.scale.setScalar(sc);
      // arms stretch from his shoulders to his hands
      P.arms.forEach((a, i) => {
        const sh = [bx + a.s * 5.2 * sc, by + 5.6 * sc, bz + .3], h = hand[i];
        if (dead) { h[0] = lerp(sh[0], h[0], sc); h[1] = lerp(sh[1], h[1] + by * .5, sc); h[2] = bz + (h[2] - BZ) * sc; }
        a.hand.position.set(h[0], h[1], h[2]); a.hand.scale.setScalar(sc);
        a.hand.rotation.set(mv === 'stamp' && i === 1 ? .9 : audit * -.2, -a.s * .2, a.s * -.15);
        // the elbow sticks out to the side, so a long reach goes round his face, not across it
        const el = [(sh[0] + h[0]) / 2 + a.s * 3.6 * sc, (sh[1] + h[1]) / 2 - .6 * sc, (sh[2] + h[2]) / 2 - 1];
        const cuffAt = [lerp(el[0], h[0], .78), lerp(el[1], h[1], .78), lerp(el[2], h[2], .78)];
        span(a.sleeve, ...sh, ...el); a.sleeve.scale.x = a.sleeve.scale.y = sc;
        span(a.fore, ...el, ...cuffAt); a.fore.scale.x = a.fore.scale.y = sc;
        a.elbow.position.set(...el); a.elbow.scale.setScalar(sc);
        a.cuff.position.set(...cuffAt); a.cuff.lookAt(h[0], h[1], h[2]); a.cuff.scale.setScalar(sc);
      });
      P.stamp.visible = !!stampAt; if (stampAt) { P.stamp.position.set(...stampAt); P.stamp.rotation.y = Math.sin(mt * 3) * .05; }
      P.quill.visible = !!quillAt; if (quillAt) { P.quill.position.set(...quillAt); P.quill.rotation.set(.3, 0, -.55); }
      if (mv === 'stamp' && !dead && F.changed('slam', S.seq + ':' + (mt > 1.6)) && mt > 1.6) {
        F.shake(.6); F.tone(110, 40, .6, 'square', .2); F.ring(S.ax, .2, S.az, '#ff5a5a', 5, .45);
        F.emit(S.ax, .3, S.az, ['#ffffff', '#ff8a8a', '#c8b8ff'], { n: 60, speed: 9, up: 3, life: .7, size: .24 });
      }
      // red tape unrolls down each marked lane
      const lanes = mv === 'tape' && !dead ? moves.tape.at(F) : [];
      P.tapes.forEach((g, i) => {
        const m = lanes[i], u = m ? mt - m[0] - m[1].time : -1;
        g.visible = u > -.08 && u < .7;
        if (!g.visible) return;
        g.position.set(m[1].x, .14, m[1].z); g.rotation.y = m[1].dir; g.scale.set(1.5, 1, m[1].len * clamp((u + .08) / .16, 0, 1));
        if (F.changed('tape' + i, S.seq)) F.tone(900, 200, .2, 'sawtooth', .08);
      });
      // the red line swings out and back: Roll through it
      P.line.visible = mv === 'sweep' && !dead;
      if (P.line.visible) {
        const a = lineAngle(S), live = (mt > 1.3 && mt < 3.5) || (mt > 3.9 && mt < 6.1);
        P.line.rotation.y = a; P.line.scale.set(live ? 1 + Math.sin(t * 30) * .2 : .4, live ? 1 : .4, 1);
        if (live) F.touch('line' + S.seq + (mt > 3.7 ? 'b' : 'a'), q => {
          const dx = q.x, dz = q.z - PIVOT, rr = hyp(dx, dz), d = wrap(angle(dx, dz) - a);
          return rr > 1 && rr < 23 && Math.cos(d) > 0 && Math.abs(Math.sin(d)) * rr < .55;
        }, { dmg: 16, from: [0, PIVOT], knock: 9 });
        if (F.changed('line', S.seq)) { F.say('Baron Brumble', 'Behold! THE BOTTOM LINE!', '#c8a0ff'); F.tone(160, 640, 1.2, 'sawtooth', .12); ctx.callout?.('ROLL THROUGH THE RED LINE!'); }
      }
      if (S.post >= 0 && !dead && S.zapT > 1.2 && F.changed('zap', S.post + ':' + S.done)) { F.tone(1800, 200, .3, 'sawtooth', .12); F.emit(POSTS[S.post][0], 1.6, POSTS[S.post][1], ['#ffffff', '#8afcff'], { n: 26, speed: 6, up: 3, life: .5, size: .16 }); }
      if (mv === 'gust' && !dead && mt > 1 && mt < 3.6) {
        const s = S.seq % 2 ? 1 : -1;
        ctx.push?.(s * (ph === 3 ? 2 : 2.7), ph === 3 ? 1.2 : 2);
        if (Math.random() < dt * 40) F.emit(rand(-11, 11), rand(.4, 2.4), rand(-4, 8), ['#e8f4ff', '#c8b8ff'], { n: 3, speed: 1, up: 0, g: 0, life: .4, size: .14 });
      }
      if (mv === 'gust' && F.changed('gustSay', S.seq) && !dead) { F.say('Baron Brumble', 'OUT! Out of my penthouse! Fwoooosh!', '#c8a0ff'); F.tone(120, 500, 1.6, 'sawtooth', .1); }
      // the audit: AHEM, then a stare. Anyone moving while he looks is stamped.
      if (mv === 'audit' && !dead) {
        if (F.changed('audit', S.seq)) { F.say('Baron Brumble', 'Hush. I am auditing. Do NOT touch my couch.', '#c8a0ff'); F.lastMe = null; }
        if (warning(mt) && F.changed('ahem', S.seq + ':' + (mt > 4))) { ctx.callout?.('AHEM! FREEZE!'); F.tone(200, 260, .2, 'square', .14); F.tone(170, 150, .3, 'square', .14, .25); }
        const me = F.me();
        if (me && me.alive) {
          if (looking(mt) && F.lastMe && hyp(me.x - F.lastMe[0], me.z - F.lastMe[1]) > Math.max(.012, dt * .9) && F.caught !== S.seq + ':' + (mt > 4)) {
            F.caught = S.seq + ':' + (mt > 4);
            ctx.strike?.(16, 0, 1, 7); F.status('wrap', 2.2); F.float(me.x, 2.4, me.z, 'AUDITED!', '#ff5a6a'); F.tone(140, 60, .3, 'square', .18);
          }
          F.lastMe = [me.x, me.z];
        }
      }
      P.cush.forEach((c, k) => {
        const gone = !!(S.cush & (1 << k)), ready = mv === 'audit' && !gone && mt > .9 && S.used < coinNeed(F) && !dead;
        if (F.changed('cush' + k, gone) && gone) { c.squash = .5; F.tone(880, 1600, .15, 'square', .12); F.float(c.x, 2.2, COUCH_Z + .4, '+RENT', '#ffe66a'); }
        c.squash = Math.max(0, c.squash - dt);
        c.g.scale.set(1 + c.squash * .5, 1 - c.squash, 1 + c.squash * .5);
        c.g.position.y = .66 + (ready ? Math.abs(Math.sin(t * 5 + k)) * .14 : 0);
        c.glint.visible = ready; c.glint.rotation.y = t * 3;
      });
      // coins fly from the cushion (or the drawer) to the shelf
      if (F.changed('got', S.got) && !dead) {
        let k = 4; CUSH.forEach((_, i) => { if (S.cush & (1 << i) && !(F.wasCush & (1 << i))) k = i; });
        const f = P.fly.find(c => c.t > .8) ?? P.fly[0];
        f.t = 0; f.from = k < 4 ? [CUSH[k], 1.6, COUCH_Z + .3] : [0, 2, -5.2];
        F.emit(...f.from, [GOLD, '#fff4c0'], { n: 20, speed: 5, up: 4, life: .7, size: .16 });
      }
      F.wasCush = S.cush;
      P.fly.forEach(f => {
        f.t += dt * 1.5; f.g.visible = f.t < 1;
        if (f.g.visible) { const u = f.t; f.g.position.set(lerp(f.from[0], 14, u), lerp(f.from[1], 1.2, u) + Math.sin(u * Math.PI) * 4, lerp(f.from[2], .6, u)); f.g.rotation.y = t * 12; }
      });
      P.rent.forEach((g, i) => g.visible = i < (dead && S.out === 0 ? 12 : S.got));
      // chains from post to waistcoat
      const d = P.dummy;
      if (F.changed('anchors', S.done % 16 === 0) && S.done % 16 === 0 && !dead) F.say('Baron Brumble', 'FRESH anchors! I never run out of chain!', '#c8a0ff');
      POSTS.forEach(([px, pz], c) => {
        const broken = !!(S.done & (1 << c)) || (dead > 0 && S.out === 2), hot = S.post === c && !dead;
        P.posts[c].hot.visible = hot && S.zapT > 1.2; P.posts[c].hot.rotation.y = t * (hot ? 2 : 0);
        P.posts[c].hot.position.y = hot ? Math.abs(Math.sin(t * 6)) * .2 : 0;
        if (F.changed('broke' + c, broken) && broken) { F.tone(1200, 120, .5, 'square', .16); F.emit(px, 2, pz, ['#d8d4f0', '#8afcff', '#ffffff'], { n: 46, speed: 8, up: 6, life: .9, size: .22 }); F.float(px, 3.4, pz, 'SNAP!', '#8afcff'); F.fell ??= {}; F.fell[c] = t; }
        const end = [bx + (px < 0 ? -4.6 : 4.6) * sc, by + (pz > 0 ? 1.4 : 3.4) * sc, bz + 2], a = [px, 1.9, pz];
        const drop = broken ? ramp(t - (F.fell?.[c] ?? -9), 0, 1.4) : 0;
        for (let i = 0; i < 34; i++) {
          const u = (i + .5) / 34, sag = Math.sin(u * Math.PI) * (hot && S.zapT > 1.2 ? .3 : 1.6) - (hot ? Math.sin(t * 40 + i) * .05 : 0);
          let x = lerp(a[0], end[0], u), y = lerp(a[1], end[1], u) - sag, z = lerp(a[2], end[2], u);
          if (broken) { x = lerp(x, a[0], drop * u * .75); z = lerp(z, a[2], drop * u * .75); y = lerp(y, .12, drop); }
          d.position.set(x, y, z);
          d.rotation.set(-.06, angle(end[0] - a[0], end[2] - a[2]), i % 2 ? 1.57 : 0, 'YXZ');
          d.scale.set(.46, .13, broken && drop > .9 && u > .45 ? .001 : .62);
          if (dead && S.out === 2) d.position.y += ramp(dead, .8, 4.4) * u * 12;
          d.updateMatrix(); P.links.setMatrixAt(c * 34 + i, d.matrix);
        }
      });
      P.links.instanceMatrix.needsUpdate = true;
      // invoices
      P.bills.forEach((q, k) => {
        const paid = !!(S.done & (16 << k)) || (dead > 2 && S.out === 1), live = S.bill === k && !dead;
        const [bx2, bz2] = billPos(F, k); q.g.position.x = bx2; q.g.position.z = bz2;
        q.g.visible = ph === 3 ? (dead ? S.out === 1 : live || paid) : !(gone & (1 << BILL_TILE[k]));
        q.g.scale.setScalar(ph === 3 && !dead ? .72 : 1);
        q.paid.visible = paid; q.due.visible = !paid;
        q.glow.visible = live; if (live) { q.glow.scale.setScalar(2.3 + Math.sin(t * 7) * .15); }
        q.g.position.y = .02 + (live ? Math.abs(Math.sin(t * 4)) * .05 : 0);
        if (F.changed('paid' + k, paid) && paid) { F.shake(.45); F.tone(200, 80, .4, 'square', .18); F.ring(bx2, .2, bz2, GREEN, 3.4, .45); F.emit(bx2, .4, bz2, [GREEN, '#c8ffd8'], { n: 40, speed: 6, up: 4, life: .8, size: .2 }); F.float(bx2, 2.4, bz2, 'PAID!', '#8affa8'); }
      });
      if (S.bill >= 0 && F.changed('billOn', S.bill) && !dead) F.float(P.bills[S.bill].g.position.x, 1.8, P.bills[S.bill].g.position.z, 'STAMP ME', '#8affa8');
      if (S.post >= 0 && F.changed('postOn', S.post) && !dead) F.float(POSTS[S.post][0], 3, POSTS[S.post][1], 'ZAP!', '#8afcff');
      // and then it rains
      F.rainer(dead ? ramp(dead, 1.2, 3.2) : 0);
      P.bow.visible = dead > 1.8; if (P.bow.visible) P.bow.scale.setScalar(ramp(dead, 1.8, 3.4) || .001);
    }

    function death(F, t) {
      const S = F.S, out = Math.max(0, S.out);
      if (!F.bye) {
        F.bye = 1;
        F.say('Baron Brumble', ['Paid in full?! Why, that is... lovely. Have your rain.', 'My own stamp! PAID! Well. A deal is a deal.', 'My chains! My deposit! I am drifting awaaay!'][out], '#c8a0ff');
        F.tone(300, 80, 1.5, 'sawtooth', .18); F.shake(.8);
      }
      if (t > 1.2 && F.bye === 1) { F.bye = 2; ctx.banner?.('IT IS RAINING!', ['The rent is settled', 'Stamped, sealed, soggy', 'Evicted from the sky'][out], '#8ad8ff'); [392, 494, 587, 784, 988].forEach((f, i) => F.tone(f, f * 1.01, .5, 'triangle', .13, i * .13)); }
      if (t < 4.4 && Math.random() < F.dt * 16) F.emit(rand(-6, 6), rand(2, 12), BZ + rand(0, 5), ['#8ad8ff', '#ffffff', '#ffc83d', '#c8a0ff'], { n: 26, speed: 7, up: 3, life: 1.2, size: .26 });
      if (t > 1.6 && Math.random() < F.dt * 20) F.emit(rand(-11, 11), .15, rand(-4, 11), ['#bfe8ff', '#ffffff'], { n: 5, speed: 2.5, up: 2, life: .35, size: .09 });
    }

    function hud(F) {
      const S = F.S, mv = F.move();
      if (mv === 'audit') return looking(S.mt) || warning(S.mt) ? 'FREEZE! He is looking!' : 'Bonk his couch cushions for rent ' + rent(S) + '/' + coinNeed(F);
      if (mv === 'stamp' && S.mt > 2.3 && !S.used) return 'His drawer is open: bonk it!';
      if (S.post >= 0 && S.zapT > 1.2) return 'Smash the zapped chain post ' + crack(S) + '/' + hitsNeed(F);
      if (S.bill >= 0) return 'Stamp the glowing invoice ' + ink(S) + '/' + (hitsNeed(F) + 1);
      if (mv === 'sweep') return 'Roll through the red line!';
      if (mv === 'gust') return 'Hold on! Walk into the wind';
      if (S.tiles >= 32768) return 'Get off the red tiles!';
      if (phaseOf(F) === 3) return 'Ride the furniture! Watch posts and couch';
      return 'Dodge! Watch posts, couch' + (F.has('paid_stamp') ? ' and invoices' : '');
    }

    return boss({
      name: 'Baron Brumble', title: 'Landlord of the Sky', color: '#b48aff', radius: 2.4, height: 14, pips: 6, final: true, outcomes: ['pay', 'forge', 'evict'],
      at: [0, 0, BZ], keys: ['ax', 'az', 'used', 'got', 'cush', 'post', 'zapT', 'done', 'bill', 'prog', 'tiles', 'tileT'],
      map, moves, build, host, view, death, weak, hud,
      init(F) { Object.assign(F.S, { post: -1, bill: -1, zapT: 1, billT: 0, gap: 0 }); },
      restore(F) { for (let k = 0; k < 15; k++) F.floor('t' + k, { on: true }); for (let i = 0; i < RUGS; i++) F.floor('r' + i, { on: false }); },
      cheer: ['A DEBT SETTLED!', 'HE IS FUMING!', 'HALFWAY EVICTED!', 'HE IS OVERDRAWN!', 'ONE DEBT LEFT!'], finish: 'ACCOUNT CLOSED!',
      pipAt: () => [0, 11.5, -8.6],
      cam: { dist: 13.5, pitch: .48, lift: 3.5 },
      shot: { near: 17, far: 27, look: () => [0, 5, BZ + 2] }
    });
  })();

  /* =====================================================================
     2. THE APHID EMPRESS, tyrant of the third leaf
     ===================================================================== */
  const aphid = (() => {
    const HOME = [0, -6.6], EDGE = 9.9, BEADS = 7, TILT = 1.15, SEAM = 1.6;
    const G1 = '#c4ea4a', G2 = '#93c634', G3 = '#f6ffa6', G4 = '#4a6a24', RUBY = '#e0264a', GOLD = '#ffc83d', ROYAL = '#7a2fa8', CREAM = '#f4ffd0';

    function map() {
      return {
        name: 'The Third Leaf', line: 'A leaf as wide as a market square, and it has a queen.',
        theme: { sky: ['#3f7fd8', '#c4ecff'], fog: [40, 120], sun: '#fff2c0', light: [1, 1, .96], air: ['#e8ffc8', '#ffffff'], abyss: { type: 'cloud', colors: ['#b4cfee', '#dcecff', '#ffffff'] } },
        floorY: -16,
        palette: { top: '#2f7f4a', side: '#24603a', under: '#1c4a30', trim: '#4a9a52', pattern: 'leaf' },
        pieces: [
          { k: 'disc', id: 'leaf', x: 0, y: 0, z: 1, r: 10.4, thick: .7, look: 'stone', dynamic: true },
          { k: 'path', id: 'br0', pts: [[-9, 0, 2], [-12, 0, 2]], w: 3.2, thick: .6, look: 'branch', dynamic: true },
          { k: 'path', id: 'br1', pts: [[9, 0, 2], [12, 0, 2]], w: 3.2, thick: .6, look: 'branch', dynamic: true },
          { k: 'disc', id: 'sl0', x: -14.2, y: -.02, z: 2, r: 3.4, thick: .5, dynamic: true },
          { k: 'disc', id: 'sl1', x: 14.2, y: -.02, z: 2, r: 3.4, thick: .5, dynamic: true },
          // what the leaf tears into: a midrib and two halves that see-saw
          { k: 'deck', id: 'stem', x: 0, y: -.03, z: 1, w: 3.2, d: 19, thick: .7, hide: true, dynamic: true, on: false },
          ...[-1, 1].map((s, i) => ({ k: 'deck', id: 'h' + i, x: s * 5.8, y: -.02, z: 1, w: 8.4, d: 17, thick: .7, hide: true, dynamic: true, on: false })),
          { k: 'column', id: 'emp', x: HOME[0], z: HOME[1], r: 1.9, y0: -.4, y1: 2.4, hide: true, dynamic: true }
        ],
        start: [0, 0, 8.4], checkpoints: [[0, 0, 8.4]], marks: { start: [0, 0, 8.4], boss: [HOME[0], 0, HOME[1]] }, zones: [],
        art(a) {
          // the colossal stalk it grows from
          const R = seeded(12);
          for (let i = 0; i < 38; i++) {
            const y = -22 + i * 1.8, x = Math.sin(i * .42) * 1.6, z = -17.5 + Math.cos(i * .42) * 1.1, w = 6.4 - i * .06;
            a.box(x, y, z, w, 1.9, w * .8, i % 2 ? '#22584a' : '#2a6650', 'bark', 0, i * .16, 0);
            a.box(x + Math.sin(i * .9) * w * .52, y, z + Math.cos(i * .9) * w * .42, 1.1, 1.95, 1.1, '#3f8a5a', 'leaf', 0, i * .9, 0);
          }
          // the leaf stem running into the stalk
          for (let i = 0; i < 9; i++) a.box(0, -.75 - i * .18, -9.2 - i * .86, 2.6 - i * .05, 1, 1.2, i % 2 ? '#2a6650' : '#347656', 'bark');
          // more leaves and curls up and down the stalk, and bean pods
          for (const [x, y, z, s, yaw] of [[-10, 8, -19, 1, -.5], [11, 13, -20, 1.2, .6], [-12, -7, -16, .9, -.9], [13, -4, -18, 1.1, 1], [-7, 19, -21, .8, -.2], [8, 24, -20, .9, .3]]) {
            for (let k = 0; k < 5; k++) a.box(x + Math.sin(yaw) * (k - 2) * 1.7 * s, y - Math.abs(k - 2) * .3, z + Math.cos(yaw) * (k - 2) * .4, (4.6 - Math.abs(k - 2) * 1.2) * s, .4, (3.4 - Math.abs(k - 2) * .7) * s, k % 2 ? '#3c9052' : '#2e7a48', 'leaf', 0, yaw, 0);
            a.box(x * .5, y - .4, (z - 17.5) / 2, Math.abs(x), .5, .5, '#2a604a', 'bark', 0, Math.atan2(z + 17.5, x) * -1, 0);
          }
          for (const [x, y] of [[-5.5, 7], [5.8, 10], [-4.6, 15]]) { for (let k = 0; k < 6; k++) { a.box(x, y - k * .85, -15.4 + Math.sin(k * .5) * .3, 1.2 - Math.abs(k - 2.5) * .12, .9, .9, '#9ad858', 'leaf'); a.glow(x, y - k * .85, -14.93 + Math.sin(k * .5) * .3, .3, .3, .06, '#e8ffb0'); } }
          for (let i = 0; i < 26; i++) { const t = i / 26 * TAU * 2.4; a.box(Math.sin(t) * (5.2 - i * .1), 2 + i * .55, -17.5 + Math.cos(t) * (4.4 - i * .08), .34, .9, .34, '#b0e870', 'leaf', Math.cos(t) * .9, 0, -Math.sin(t) * .9); }
          // cloud banks and other stalks far off
          for (let i = 0; i < 10; i++) cloud(farB(a), -52 + i * 11 + R() * 5, -12 + R() * 5, -44 - R() * 14, 3.6, '#ffffff', '#dceeff', i + 3);
          for (const [x, z, h] of [[-36, -34, 34], [33, -40, 46], [44, -12, 28], [-46, -6, 24]]) {
            for (let i = 0; i < h / 2; i++) a.far(x + Math.sin(i * .5) * 1.2, -16 + i * 2, z, 2.2, 2.1, 2.2, i % 2 ? '#7ab888' : '#8cc894', 'bark');
            for (let i = 0; i < 3; i++) a.far(x + (i % 2 ? 3 : -3), -16 + h * (.45 + i * .24), z, 6, .6, 3.6, '#8ccc88', 'leaf');
          }
          a.sparkle(0, 3, 1, 12, ['#ffffff', '#e8ffb0', '#d8f8ff'], 3, .25);
        }
      };
    }

    function bug(F, s = 1) {                       // a fat little aphid
      return model(F.root, (b, l) => {
        blob(b, 0, .62 * s, -.1 * s, .66 * s, .56 * s, .76 * s, G1, 'scale', 4);
        blob(b, 0, .72 * s, .62 * s, .42 * s, .4 * s, .36 * s, G3, 'plain', 3);
        for (const q of [-1, 1]) {
          l.box(q * .2 * s, .84 * s, .96 * s, .18 * s, .2 * s, .08 * s, '#241030'); l.box(q * .22 * s, .9 * s, 1.0 * s, .06 * s, .06 * s, .03 * s, '#ffffff');
          b.box(q * .2 * s, 1.24 * s, .9 * s, .07 * s, .5 * s, .07 * s, G4, 'plain', .5, 0, -q * .3);
          for (let k = 0; k < 3; k++) b.box(q * .72 * s, .22 * s, (-.5 + k * .46) * s, .46 * s, .1 * s, .1 * s, G4, 'plain', 0, q * (k - 1) * .3, -q * .55);
          b.box(q * .26 * s, .96 * s, -.72 * s, .12 * s, .36 * s, .12 * s, G2, 'plain', -.5);
        }
      });
    }

    function build(F) {
      const P = F.P = {};
      const body = P.body = group(F.root), inner = P.inner = group(body); inner.scale.setScalar(1.18);
      // the whole leaf's ragged rim and veins: one model, so it can tear away
      P.leafArt = group(F.root);
      model(P.leafArt, (b, l) => {
          // the leaf itself: a broad ragged blade under the walking floor, a midrib and veins flush on top
          const rim = (cx, cz, r, n, w, y, c1, c2) => { for (let i = 0; i < n; i++) { const t = i / n * TAU, rr = r + .25 + (i % 3) * .22; b.box(cx + Math.sin(t) * rr, y - (i % 2) * .07, cz + Math.cos(t) * rr, w, .18, 1.3 - (i % 3) * .2, i % 2 ? c1 : c2, 'leaf', 0, t, 0); if (i % 3 === 2) b.box(cx + Math.sin(t) * (rr + .75), y - .14, cz + Math.cos(t) * (rr + .75), .55, .14, .55, c2, 'leaf', 0, t + .785, 0); } };
          rim(0, 1, 10.4, 60, 1.2, -.42, '#2a7444', '#3f9250');
          for (const s of [-1, 1]) rim(s * 14.2, 2, 3.4, 22, 1.1, -.4, '#2a7444', '#3f9250');
          b.box(0, .006, 1.2, .5, .012, 19.6, '#6aae5a', 'leaf');
          for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
            const z = -5.4 + k * 2.6, len = 5.6 - Math.abs(k - 2.5) * .7;
            b.box(s * (len * .46 + .2), .009 + (s > 0 ? .002 : 0), z + len * .2, .26, .012, len, '#58a456', 'leaf', 0, s * 1.15, 0);
            b.box(s * (len * .8 + .2), .005, z + len * .62, .14, .012, len * .5, '#4c9a52', 'leaf', 0, s * .62, 0);
          }
          for (const s of [-1, 1]) b.box(s * 14.2, .005, 2, 5.6, .01, .3, '#58a456', 'leaf');
          // dew on the leaf edge
          for (let i = 0; i < 9; i++) { const t = .5 + i * .66; if (Math.abs(Math.sin(t)) > .9) continue; const x = Math.sin(t) * 11.3, z = 1 + Math.cos(t) * 11.3; l.box(x, -.28, z, .42, .36, .42, '#d8f8ff'); l.box(x - .08, -.12, z + .1, .14, .1, .14, '#ffffff'); }
      }, { shadow: false });
      // and the two halves with the midrib between them
      P.halves = [-1, 1].map(s => {
        const g = group(F.root, s * 5.8, 0, 1);
        model(g, (b, l) => {
          b.box(0, -.37, 0, 8.38, .72, 16.98, '#2f7f4a', 'leaf'); b.box(0, -.9, 0, 6.6, .4, 13, '#24603a', 'leaf'); b.box(0, -1.25, 0, 3.6, .4, 8, '#1c4a30', 'leaf');
          for (let k = 0; k < 6; k++) { const z = -7 + k * 2.7; b.box(0, -.006, z, 7.6, .02, .2, '#58a456', 'leaf', 0, s * .5); }
          b.box(-s * 4.08, .006, 0, .16, .02, 16.9, '#c8ff5a', 'leaf');
          for (let k = 0; k < 15; k++) { const z = -7.9 + k * 1.13; b.box(s * (4.35 + (k % 3) * .16), -.45, z, .7, .2, .9, k % 2 ? '#3f9250' : '#2a7444', 'leaf', 0, k * .4); }
          for (let k = 0; k < 7; k++) l.box(s * 4.2, .08, -7.2 + k * 2.4, .2, .16, .2, '#d8f8ff');
        });
        g.visible = false; return g;
      });
      P.stem = group(F.root);
      model(P.stem, b => {
        b.box(0, -.4, 1, 3.16, .72, 18.98, '#4a7a34', 'bark'); b.box(0, -.022, 1, 1.1, .02, 18.6, '#8ac85a', 'leaf');
        for (let k = 0; k < 9; k++) b.box(0, -.014, -7 + k * 2.1, 2.9, .02, .16, '#6aa848', 'bark');
        b.box(0, -1.1, 0, 1.8, .9, 17, '#34582a', 'bark');
      });
      P.stem.visible = false;
      // abdomen, belly bands, honeydew spots, cape
      const abdomen = P.abdomen = group(inner, 0, 3.1, -1.1); abdomen.rotation.x = .28;
      model(abdomen, (b, l) => {
        blob(b, 0, .3, -.7, 2.35, 1.95, 2.6, G1, 'scale', 8);
        for (let k = 0; k < 4; k++) b.box(0, -.55 - k * .27, -.6 + k * .1, 3.9 - k * .55, .28, 4.1 - k * .7, k % 2 ? CREAM : G3, 'plain');
        for (const [x, y, z, s] of [[-1.5, 1.4, -1.9, .5], [1.2, 1.9, -.6, .42], [1.9, .7, -1.8, .46], [-1.1, 1.85, .1, .34], [-2.05, .5, -.4, .4], [0, 2.1, -1.7, .46]]) { blob(l, x, y, z, s, s * .8, s, '#fff27a', 'plain', 3); l.box(x - .1, y + s * .7, z + .1, .16, .08, .16, '#ffffff'); }
        for (const q of [-1, 1]) { b.box(q * 1, 1.5, -3.1, .42, 1.5, .42, G2, 'plain', -.7, 0, -q * .2); l.box(q * 1.12, 2.15, -3.6, .34, .34, .34, '#ffd23d'); }
      });
      model(abdomen, b => {                           // a royal cape draped over her back
        for (let i = 0; i < 6; i++) { const z = .5 - i * .62, w = 2.2 + i * .34, y = 2.32 - i * i * .09; b.box(0, y, z, w, .16, .7, i % 2 ? ROYAL : '#8e3cc0', 'cloth', -i * .12); for (const q of [-1, 1]) b.box(q * (w / 2 + .14), y - .2, z, .32, .5, .7, i % 2 ? '#6a2492' : ROYAL, 'cloth', -i * .12, 0, q * .2); }
        for (let i = -4; i <= 4; i++) b.box(i * .46, -.68, -2.96, .42, .34, .34, '#f6f0ff', 'fur');
        for (let i = -4; i <= 4; i += 2) b.box(i * .46, -.68, -3.16, .12, .2, .06, '#2a1a30');
      });
      // thorax, ruff and head
      model(inner, b => {
        blob(b, 0, 2.3, 1.2, 1.35, 1.15, 1.2, G2, 'scale', 6);
        for (let i = 0; i < 14; i++) { const t = i / 14 * TAU; b.box(Math.sin(t) * 1.2, 2.55 + Math.cos(t) * 1.05, 1.95, .5, .5, .34, i % 2 ? '#f6f0ff' : '#e4dcf6', 'fur', 0, 0, -t); }
      });
      model(inner, (b, l) => {
        for (let i = -4; i <= 4; i++) {
          const a = i * .3, r = 2.35, h = 1.5 - Math.abs(i) * .05;
          b.box(Math.sin(a) * r, 3.0 + Math.cos(a) * r, 1.35, .74, h, .22, i % 2 ? ROYAL : '#a04ad8', 'cloth', -.12, 0, -a);
          b.box(Math.sin(a) * (r + h * .55), 3.0 + Math.cos(a) * (r + h * .55), 1.3, .5, .3, .26, GOLD, 'metal', 0, 0, -a);
          l.box(Math.sin(a) * (r + h * .55), 3.0 + Math.cos(a) * (r + h * .55), 1.46, .18, .18, .06, i % 2 ? '#ff6a9a' : '#d8f8ff', 'plain', 0, 0, -a + .785);
        }
      });
      const head = P.head = group(inner, 0, 2.9, 2.45);
      model(head, (b, l) => {
        blob(b, 0, 0, 0, 1.3, 1.1, 1.05, G1, 'scale', 6); blob(b, 0, -.55, .55, .78, .55, .7, G3, 'plain', 4);
        for (const q of [-1, 1]) {
          blob(b, q * .92, .28, .55, .66, .72, .62, RUBY, 'plain', 5);
          for (let i = 0; i < 5; i++) l.box(q * (.75 + (i % 3) * .22), .05 + Math.floor(i / 3) * .38 + (i % 2) * .1, 1.16, .13, .13, .06, '#ff8aa0');
          l.box(q * .74, .62, 1.18, .24, .24, .06, '#ffffff');
          b.box(q * .3, -.95, 1.0, .2, .5, .2, G4, 'plain', .35, 0, q * .25);
          b.box(q * .62, -.4, 1.05, .34, .18, .1, '#ff8ab0');
        }
        b.box(0, -.95, 1.16, .22, .7, .22, G4, 'plain', .5); l.box(0, -.5, 1.24, .62, .14, .08, '#2a1030');
        // a tiny gold crown with a pearl of dew
        for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; b.box(Math.sin(t) * .66, 1.16, Math.cos(t) * .56 - .1, .44, .34, .2, GOLD, 'metal', 0, t); if (i % 2 === 0) { b.box(Math.sin(t) * .68, 1.52, Math.cos(t) * .58 - .1, .2, .44, .16, GOLD, 'metal', 0, t); l.box(Math.sin(t) * .68, 1.8, Math.cos(t) * .58 - .1, .14, .14, .14, '#d8f8ff'); } }
        blob(l, 0, 1.6, -.1, .3, .36, .3, '#bff4ff', 'plain', 3);
      });
      P.mouth = model(head, (b, l) => { l.box(0, -.52, 1.27, .5, .34, .06, '#5a0a2a'); l.box(0, -.64, 1.3, .24, .1, .04, '#ff6a8a'); });
      P.antennae = [-1, 1].map(q => {
        const joints = [];
        let parent = group(head, q * .5, .95, .3);
        for (let i = 0; i < 6; i++) {
          const j = i ? group(parent, 0, .56, 0) : parent;
          model(j, (b, l) => { b.box(0, .28, 0, .22 - i * .018, .6, .22 - i * .018, i % 2 ? G2 : G4); if (i === 5) { blob(l, 0, .66, 0, .2, .2, .2, '#fff27a', 'plain', 3); } });
          joints.push(j); parent = j;
        }
        return { q, joints };
      });
      P.sceptre = group(inner, 2.0, 1.9, 1.7);
      model(P.sceptre, (b, l) => { b.box(0, .5, 0, .2, 3, .2, '#8a5a2a', 'wood'); for (const q of [-1, 1]) b.box(q * .34, 2.1, 0, .66, .4, .16, '#8ed050', 'leaf', 0, 0, q * .7); blob(l, 0, 2.6, 0, .42, .46, .42, '#ffd23d', 'plain', 4); l.box(-.12, 2.82, .34, .14, .14, .08, '#ffffff'); });
      // STAGE TWO, the molt: four great wings, scythe jaws and a horned crown
      P.wings = [-1, 1].flatMap(q => [0, 1].map(k => {
        const g = group(inner, q * .8, 3.5 - k * .7, .4 - k * 1.1);
        model(g, (b, l) => {
          for (let i = 0; i < 9; i++) {
            const u = i / 8, x = q * (.5 + i * (.82 - k * .2)), y = Math.sin(u * Math.PI * .8) * 1.1, d = (.7 + Math.sin(u * Math.PI) * 2.3) * (1 - k * .3);
            l.box(x, y, -u * 1.2, .8 - k * .16, .12, d, i % 2 ? '#3affc0' : '#c87aff');
            b.box(x, y + .09, -u * 1.2 + d * .42, .86 - k * .16, .1, .16, G4, 'plain');
            if (i % 3 === 1) b.box(x, y + .08, -u * 1.2, .14, .08, d, '#3a7a5a', 'plain', 0, q * .25);
          }
        }, { see: true, shadow: false });
        g.visible = false; return { g, q, k };
      }));
      P.jaws = [-1, 1].map(q => {
        const g = group(head, q * 1.0, -.5, .7);
        model(g, b => {
          b.box(q * .4, 0, .3, .55, .55, 1.0, G4, 'scale', 0, q * .7);
          for (let i = 0; i < 6; i++) { const u = i / 5; b.box(q * (.9 + Math.sin(u * 2.4) * .7), -u * .5, .7 + u * 2.1, .46 - u * .26, .4 - u * .2, .52, i % 2 ? '#e8ffb0' : '#fff6e0', 'bone', .2, q * (.5 - u * 1.5)); }
          for (let i = 0; i < 3; i++) b.box(q * (.95 - i * .06), -.3 - i * .1, 1.2 + i * .55, .5, .14, .16, RUBY, 'bone', 0, q * .4);
        });
        g.visible = false; return { g, q };
      });
      P.horns = group(head, 0, 1.2, -.2);
      model(P.horns, (b, l) => {
        for (const q of [-1, 1]) for (let i = 0; i < 7; i++) b.box(q * (.6 + i * .34), i * .5 - i * i * .025, -i * .14, .46 - i * .045, .6, .4 - i * .035, i % 2 ? ROYAL : GOLD, i % 2 ? 'bone' : 'metal', 0, 0, -q * (.7 - i * .1));
        for (const q of [-1, 1]) l.box(q * 2.75, 2.75, -.9, .34, .34, .34, '#ff3a6a', 'plain', .785, .785);
      });
      P.horns.visible = false;
      // STAGE THREE, the brood mother: her neck unfolds and egg sacs swell out of her
      P.neck = group(inner, 0, 2.3, 2.1);
      model(P.neck, b => { for (let i = 0; i < 5; i++) { blob(b, 0, .1 + i * .34, i * .34, .72 - i * .04, .42, .66 - i * .04, i % 2 ? G2 : G1, 'scale', 3); for (const q of [-1, 1]) b.box(q * (.7 - i * .04), .1 + i * .34, i * .34, .5, .14, .14, RUBY, 'bone', 0, 0, q * .5); } });
      P.neck.visible = false;
      P.sacs = [[-2.2, .9, -1.0, 1.05], [2.25, .7, -1.3, 1.15], [-1.2, 2.2, -2.1, .95], [1.3, 2.3, -.4, .85], [0, 1.6, -3.5, 1.25]].map(([x, y, z, r]) => {
        const g = group(abdomen, x, y, z);
        model(g, (b, l) => { blob(l, 0, 0, 0, r, r * 1.05, r, '#eaff8a', 'plain', 5); for (const [a, c] of [[-.3, .2], [.35, -.15], [0, .4]]) l.box(a * r, c * r, r * .98, r * .26, r * .34, .1, '#3a5a10'); for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; b.box(Math.sin(t) * r * .8, -r * .35, Math.cos(t) * r * .8, r * .2, r * 1.2, r * .2, '#8ab030', 'scale', Math.cos(t) * .4, 0, -Math.sin(t) * .4); } });
        g.visible = false; return g;
      });
      // six jointed legs, placed each frame
      P.legs = [];
      for (const q of [-1, 1]) for (let k = 0; k < 3; k++) {
        const seg = w => model(F.root, b => { b.box(0, 0, .5, w, w, 1, G4, 'scale'); b.box(0, 0, .04, w * 1.4, w * 1.4, .09, G2); });
        P.legs.push({ q, k, upper: seg(.42), lower: seg(.3), foot: model(F.root, b => { b.box(0, .12, .1, .5, .24, .62, '#2a4a24', 'bone'); for (const e of [-1, 1]) b.box(e * .18, .06, .52, .12, .14, .4, '#1c3418', 'bone', 0, e * .4); }) });
      }
      // the chain: aphids holding each other by the toes
      P.bugs = Array.from({ length: BEADS }, (_, i) => bug(F, .78));
      const silkMat = new THREE.MeshLambertMaterial({ color: '#f0ffe0' }); F.own.push(silkMat);
      P.silk = new THREE.InstancedMesh(F.geo.box, silkMat, BEADS * 6 + 8); P.silk.frustumCulled = false; F.root.add(P.silk); P.dummy = new THREE.Object3D();
      P.glow = F.cue('#fff27a', 1.05); P.arrow = model(F.root, (b, l) => { l.box(0, .5, 0, .28, .8, .28, '#fff27a'); l.box(0, .06, 0, .64, .34, .64, '#fff27a', 'plain', 0, .785); l.box(0, -.22, 0, .28, .28, .28, '#fff27a', 'plain', 0, .785); }, { shadow: false });
      P.arrow.visible = false;
      // claws over the edge, the part to bonk when she hangs
      P.claws = [-1, 1].map(q => { const g = model(F.root, (b, l) => { b.box(0, .2, 0, .9, .4, .8, G4, 'scale'); for (const e of [-1, 0, 1]) { b.box(-.62, .14, e * .28, .6, .2, .2, '#1c3418', 'bone', 0, 0, .25); b.box(-.98, .0, e * .28, .22, .3, .18, '#1c3418', 'bone', 0, 0, -.3); } l.box(.1, .44, 0, .4, .06, .4, '#ffe66a', 'plain', 0, .785); }); g.visible = false; return g; });
      // honeydew globs, rolling aphids, falling dew
      P.globs = Array.from({ length: 6 }, () => { const g = model(F.root, (b, l) => { blob(l, 0, 0, 0, .7, .66, .7, '#ffd23d', 'plain', 4); l.box(-.25, .45, .4, .2, .2, .1, '#fff8d0'); }, { shadow: false }); g.visible = false; return g; });
      P.puddles = Array.from({ length: 6 }, () => { const g = model(F.root, (b, l) => { l.box(0, .02, 0, 1.9, .02, 1.3, '#e8b02a'); l.box(.2, .022, .1, 1.2, .02, 1.9, '#e8b02a'); l.box(-.3, .028, -.2, .6, .02, .5, '#ffe06a'); }, { shadow: false }); g.visible = false; return g; });
      P.runners = Array.from({ length: 9 }, () => { const g = bug(F, .85); g.visible = false; return g; });
      // blossoms and ladybirds for afterwards
      P.blooms = Array.from({ length: 14 }, (_, i) => {
        const t = i / 14 * TAU, c = ['#ff8ac0', '#ffffff', '#ffd23d', '#c8a0ff'][i % 4];
        const g = model(F.root, (b, l) => { b.box(0, .3, 0, .12, .6, .12, G4); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; b.box(Math.sin(a) * .34, .66, Math.cos(a) * .34, .34, .12, .42, c, 'cloth', 0, a); } l.box(0, .72, 0, .26, .14, .26, '#ffb02e'); }, { x: Math.sin(t) * 9.6, z: 1 + Math.cos(t) * 9.6 });
        g.visible = false; return g;
      });
      P.ladies = Array.from({ length: 10 }, (_, i) => { const g = model(F.root, (b, l) => { blob(b, 0, 0, 0, .4, .3, .46, '#e0303a', 'plain', 3); b.box(0, 0, .5, .34, .26, .24, '#241030'); l.box(0, .31, 0, .06, .02, .8, '#241030'); for (const q of [-1, 1]) { l.box(q * .18, .3, .12, .14, .03, .14, '#241030'); l.box(q * .2, .28, -.2, .12, .03, .12, '#241030'); b.box(q * .55, .25, -.05, .5, .06, .4, '#ffd0d8', 'cloth', 0, 0, q * .4); } }, { shadow: false }); g.visible = false; return g; });
    }

    const need = F => Math.min(7, 5 + Math.floor((F.players() - 1) / 2)) - (F.S.weight ? 1 : 0) - (F.S.ez ? 1 : 0);
    const claws = F => 4 + Math.floor((F.players() - 1) / 2);
    const phaseOf = F => F.S.pips >= 4 ? 1 : F.S.pips >= 2 ? 2 : 3;
    const PLAN = [null, ['spit', 'whip', 'swarm', 'spit', 'stomp'], ['gale', 'swarm', 'stomp', 'spit', 'gale', 'whip'], ['snap', 'spit', 'gale', 'stomp', 'snap', 'swarm', 'whip']];
    // once the leaf is torn the halves see-saw: level for a while (cross now), then one up and one down
    const tilt = t => { const u = t % 8; return (t % 16 < 8 ? 1 : -1) * (u < 2.8 ? 0 : u < 3.8 ? ease(u - 2.8) : u < 7 ? 1 : 1 - ease(u - 7)); };
    const floorAt = (F, x) => {
      if (F.dead || phaseOf(F) < 2 || Math.abs(x) <= SEAM) return 0;
      return Math.sign(x) * tilt(F.S.t) * TILT * ease((F.since('torn', true) - 2.4) / 2);
    };
    // where she is: dragged along the chain, then hanging off the edge (st 1), then clambering back (st 2)
    function where(S) {
      const s = S.side, grip = [s * (EDGE + 1.6), -4.1, -3.4];
      const along = k => [lerp(HOME[0], s * 5.2, k), 0, lerp(HOME[1], -2.6, k)];
      if (S.st === 1) { const k = ease(S.stT / .8); const from = along(1); return [lerp(from[0], grip[0], k), lerp(0, grip[1], k) + Math.sin(k * Math.PI) * 1.2, lerp(from[2], grip[2], k)]; }
      if (S.st === 2) { const k = ease(S.stT / 1.4); return [lerp(grip[0], HOME[0], k), lerp(grip[1], 0, Math.min(1, k * 2.5)) + Math.sin(k * Math.PI) * 4, lerp(grip[2], HOME[1], k)]; }
      return along(S.drag);
    }
    // bead i sits i places in from the edge
    function bead(S, i, at) {
      const s = S.side, a = [at[0] + s * 1.9, 0, at[2] + 1.9], c = [s * 9.4, 0, -1.6], m = [s * 4.4, 0, 6.4], u = 1 - (i + .5) / BEADS;
      const v = 1 - u;
      return [v * v * a[0] + 2 * v * u * m[0] + u * u * c[0], 0, v * v * a[2] + 2 * v * u * m[2] + u * u * c[2]];
    }
    // three honey jets fanned from her mouth; each leaves a slick where it ends
    const jets = F => {
      const p = where(F.S), ox = p[0], oz = p[2] + 1.4, d = angle(F.S.ax - ox, F.S.az - oz), far = clamp(hyp(F.S.ax - ox, F.S.az - oz), 5, 13);
      return (phaseOf(F) === 3 ? [-.8, -.4, 0, .4, .8] : [-.5, 0, .5]).map(a => ({ ox, oz, d: d + a, len: far, x: ox + Math.sin(d + a) * far, z: oz + Math.cos(d + a) * far }));
    };
    const LANES = S => { const s = S.seq % 2 ? 1 : -1; return [s * -5.6, s * .2, s * 5.8]; };
    const nymphKeep = (x, z) => { let dx = x, dz = z - 1; const d = hyp(dx, dz); if (d > 9.6) { dx *= 9.6 / d; dz *= 9.6 / d; } return [dx, 1 + dz]; };

    const moves = {
      spit: { dur: 5.4, at: F => jets(F).map((j, k) => [.2 + k * .22, { x: r1(j.ox), z: r1(j.oz), dir: r2(j.d), len: r1(j.len + .8), width: 1.7, time: 1.1, color: '#ffd23d', dmg: 13, knock: 6, tag: ['butter', 3] }]) },
      whip: { dur: 3.6, at: F => [[F.S.ax, F.S.az], [F.S.bx, F.S.bz]].map(([x, z], k) => { const p = where(F.S); return [.4 + k * .75, { x: r1(p[0]), z: r1(p[2] + 1), dir: r2(angle(x - p[0], z - p[2] - 1)), len: 17, width: 2.4, time: 1.1, color: '#c8ff5a', dmg: 17, knock: 11 }]; }) },
      swarm: { dur: 4.4, at: F => LANES(F.S).map((x, k) => [.3 + k * .6, { x, z: -8.5, dir: 0, len: 19, width: 2.8, time: 1.25, color: '#7aff5a', dmg: 15, knock: 8 }]) },
      // her new wings: a fan of cutting wind, then a second fan in the gaps
      gale: { dur: 3.8, at: F => { const p = where(F.S), ox = r1(p[0]), oz = r1(p[2] + .8), d = angle(F.S.ax - ox, F.S.az - oz), o = { x: ox, z: oz, len: 20, width: 1.8, color: '#8affd8', dmg: 13, knock: 12 }; return [...[-.62, 0, .62].map(a => [.2, { ...o, dir: r2(d + a), time: 1.15 }]), ...[-.93, -.31, .31, .93].map(a => [1.55, { ...o, dir: r2(d + a), time: 1 }])]; } },
      // the long neck: she bites at one goblin, then at another
      snap: { dur: 3.4, at: F => [[F.S.ax, F.S.az], [F.S.bx, F.S.bz], [F.S.ax, F.S.az]].map(([x, z], k) => { const p = where(F.S), ox = p[0], oz = p[2] + 2; return [.2 + k * .7, { x: r1(ox), z: r1(oz), dir: r2(angle(x - ox, z - oz)), len: r1(clamp(hyp(x - ox, z - oz) + 2, 6, 17)), width: 2.8, time: .95, color: '#ff4a6a', dmg: 16, knock: 12 }]; }) },
      stomp: { dur: 3.6, at: F => { const p = where(F.S), o = { x: r1(p[0]), z: r1(p[2]), color: '#c8a0ff', fx: 'wave', dmg: 14, knock: 10 }; return [[.3, { ...o, r: 8, width: 4.4, time: 1.15 }], [1.1, { ...o, r: 13.5, width: 9.6, time: 1.05 }], ...(phaseOf(F) > 1 ? [[1.9, { ...o, r: 6, width: 2, time: 1 }]] : [])]; } }
    };

    function host(F, dt) {
      const S = F.S, ph = phaseOf(F), alive = F.alive();
      brood(F, dt);
      // weight on the side leaf the chain hangs toward helps the pull
      S.weight = ph === 1 && alive.some(q => q.x * S.side > 11) ? 1 : 0;
      if (S.st === 0) {
        // leave the chain alone and an aphid climbs back up
        S.stT += dt;
        if (S.stT > 11 && S.fallen > 0 && S.fallen < need(F)) { S.fallen--; S.stT = 0; }
        const p = where(S);
        S.drag += (Math.min(1, S.fallen / Math.max(1, need(F))) - S.drag) * Math.min(1, dt * 3);
        if (S.fallen < need(F)) {
          S.wait -= dt;
          const b = bead(S, S.fallen, p);
          const up = floorAt(F, b[0]);                // she must be bonked from her own half
          if (S.wait <= 0 && F.struck(b[0], up, b[2], .7, 1.7).some(q => Math.abs((q.y ?? up) - up) < .7)) { S.fallen++; S.wait = .9; S.stT = 0; }
        } else { S.st = 1; S.stT = 0; S.claw = 0; S.mv = 0; S.gap = -.6; }
      } else if (S.st === 1) {
        S.stT += dt;
        if (F.hits) { S.claw++; if (S.claw >= claws(F)) { F.pip(1); if (S.pips > 0) { S.st = 2; S.stT = 0; climb(F); } else S.stT = 1; } }
        if (S.stT > 6.5 && S.st === 1 && S.pips > 0) { S.st = 2; S.stT = 0; S.fallen = 2; climb(F); }
      } else {
        S.stT += dt;
        if (S.stT > 1.5) { S.st = 0; S.stT = 0; if (S.claw >= claws(F)) { S.side = -S.side; S.fallen = 0; } S.drag = S.fallen / need(F); S.wait = .6; }
      }
      if (S.st === 0 && !S.mv) {
        S.gap += dt;
        if (F.was !== ph) { if (F.was) S.gap = -3.4; F.was = ph; }
        if (S.gap > [0, .45, .25, .15][ph] && alive.length) {
          const key = PLAN[ph][S.turn % PLAN[ph].length]; S.turn++; S.gap = 0;
          const p = alive[S.seq % alive.length], q = alive[(S.seq + 1) % alive.length];
          F.start(key, { ax: r1(clamp(p.x, -8, 8)), az: r1(clamp(p.z, -3, 9)), bx: r1(q === p ? -p.x * .5 + 2 : clamp(q.x, -8, 8)), bz: r1(q === p ? (p.z > 3 ? p.z - 4 : p.z + 4) : clamp(q.z, -3, 9)) });
        }
      }
    }
    // eggs: nymphs crawl out and come for you; squash them before they reach you
    function brood(F, dt) {
      const S = F.S, ph = phaseOf(F);
      if (S.mo > 0 || S.st !== 0) return;
      F.eggT = (F.eggT ?? 3.5) - dt;
      if (F.eggT > 0) return;
      F.eggT = [0, 6, 4.5, 3.6][ph];
      const p = where(S);
      F.summon(ph === 1 ? 1 : 2, p[0] + Math.sin(S.turn * 2.3) * 4, p[2] + 3.6);
    }
    function climb(F) { F.warn({ x: HOME[0], z: HOME[1], r: 5.4, time: 1.3, color: '#c8ff5a', fx: 'boom', dmg: 15, knock: 14 }); }

    const weak = F => F.S.st === 1 && F.S.stT > .8 ? { x: F.S.side * 8.4, y: floorAt(F, F.S.side * 8.4), z: -3.3, r: 1.5, height: 2 } : null;

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), mt = S.mt, ph = phaseOf(F), intro = F.b.intro, dead = F.dead;
      const at = where(S), s = S.side || 1;
      const rise = intro > 0 ? 1 - ease((3.4 - intro) / 2.4) : 0;
      let [x, y, z] = at, lean = 0, roll = 0, sc = 1;
      const g2 = F.pop(2), g3 = F.pop(3), shudder = S.mo > 0 ? Math.sin(t * 55) * .14 : 0;
      y += rise * 14 + Math.sin(t * 2.1) * .09 + floorAt(F, x) + (dead ? 0 : g3 * .2 + Math.max(0, g2) * (.15 + Math.sin(t * 7) * .1));
      x += shudder;
      // the leaf itself: whole at first, then torn into two halves on a midrib
      const torn = ph > 1 && !dead, age = F.since('torn', torn), gone = torn && age > 2.4;
      F.floor('leaf', { on: !gone });
      for (const id of ['br0', 'br1', 'sl0', 'sl1']) F.floor(id, { on: !torn });
      const split = gone || (dead > 0 && phaseOf(F) > 1);
      F.floor('stem', { on: split && !dead });
      P.halves.forEach((g, i) => {
        const s = i ? 1 : -1, hy = dead ? -.02 : floorAt(F, s * 5) - .02;
        F.floor('h' + i, { on: split, y: r2(hy) });
        g.visible = split && !dead; g.position.y = hy;
      });
      P.stem.visible = split && !dead;
      P.leafArt.visible = !torn || age < 3.6;
      P.leafArt.position.y = torn && age > 2.4 ? -((age - 2.4) ** 2) * 9 : torn ? Math.sin(t * 40) * .05 : 0;
      if (torn && F.changed('rip', gone) && gone) { F.shake(.9); F.tone(300, 40, 1.2, 'sawtooth', .2); for (let k = 0; k < 9; k++) F.emit(0, .2, -7 + k * 2, ['#c8ff5a', '#3f9250', '#ffffff'], { n: 14, speed: 6, up: 6, life: 1, size: .2 }); }
      const hang = S.st === 1 ? ease(S.stT / .8) : 0;
      roll = -s * hang * .5 + Math.sin(t * 9) * .06 * hang;
      if (S.st === 0 && S.drag > .02) roll = -s * S.drag * .1 + Math.sin(t * 17) * .02 * S.drag;
      if (mv === 'stomp' && !dead) { y += Math.max(0, Math.sin(clamp(mt / 1, 0, 1) * Math.PI)) * 2.4; lean = bump(mt, .9, 1.6, .2) * .18; }
      if (mv === 'whip' && !dead) lean = -bump(mt, .2, 1.6, .5) * .14 + bump(mt, 1.5, 2.6, .2) * .2;
      if (mv === 'spit' && !dead) lean = -bump(mt, .1, 2.6, .4) * .16;
      if (dead) {
        const k = dead;
        if (k < 1.4) { x = s * (EDGE + 1.6) + Math.sin(k * 30) * .15; y = -4.1 - ramp(k, .8, 1.4) * .4; z = -3.4; roll = -s * (.5 + Math.sin(k * 25) * .12); }
        else { const u = k - 1.4; x = s * (EDGE + 1.6 + u * 1.6); y = -4.5 - u * u * 3.2; z = -3.4 + u; roll = -s * (.5 + u * 2.4); sc = 1 - ramp(u, 1.5, 3) * .7; }
      }
      // she faces the goblins, or the way she is being pulled
      const face = S.st === 1 || dead ? -s * 1.25 : F.me() ? clamp(angle(F.me().x - x, F.me().z - z), -.7, .7) : 0;
      P.face = lerp(P.face ?? 0, face, Math.min(1, dt * 4));
      P.body.position.set(x, y, z); P.body.rotation.set(lean, P.face, roll, 'YXZ'); P.body.scale.setScalar(sc);
      P.abdomen.scale.setScalar(1 + g3 * .3 + Math.sin(t * 2.6) * .025 + (mv === 'spit' ? bump(mt, 0, 2.4, .4) * .12 : 0));
      // the molt and the brood mother
      const flap = mv === 'gale' && !dead ? 1 : 0;
      P.wings.forEach(w => { w.g.visible = g2 > 0; w.g.scale.setScalar(Math.max(.001, g2)); w.g.rotation.z = w.q * (.18 + Math.sin(t * (flap ? 26 : 6) + w.k * 1.4) * (flap ? .6 : .22)); w.g.rotation.y = w.q * (w.k * .35 - .05); w.g.rotation.x = 1.05 - w.k * .55; });      // stood up, so the camera sees the whole blade
      P.jaws.forEach(j => { j.g.visible = g2 > 0; j.g.scale.setScalar(Math.max(.001, g2 * (1 + g3 * .35))); j.g.rotation.y = j.q * (mv === 'snap' ? Math.sin(mt * 9) * .55 : Math.sin(t * 3) * .16); });
      P.horns.visible = g2 > 0; P.horns.scale.setScalar(Math.max(.001, g2 * (1 + g3 * .3)));
      P.neck.visible = g3 > 0; P.neck.scale.setScalar(Math.max(.001, g3));
      P.sacs.forEach((q, i) => { q.visible = g3 > 0; q.scale.setScalar(Math.max(.001, g3 * (1 + Math.sin(t * 5 + i * 1.7) * .1))); });
      // the neck reaches for whoever she is biting
      let reach = 0, side = 0;
      if (mv === 'snap' && !dead) { const k = Math.min(2, Math.max(0, Math.floor((mt - .2) / .7))), [tx, tz] = k === 1 ? [S.bx, S.bz] : [S.ax, S.az], u = mt - .2 - k * .7; reach = bump(u, .55, 1.25, .25); side = clamp(angle(tx - x, tz - z) - (P.face ?? 0), -1, 1); }
      P.head.position.set(Math.sin(side) * reach * 3, 2.9 + g3 * 1.4 - reach * 2, 2.45 + g3 * 1.5 + reach * 3.2);
      P.head.scale.setScalar(1 + g3 * .3);
      P.head.rotation.set(Math.sin(t * 1.4) * .06 - lean * .6 + hang * -.2 + reach * .4, Math.sin(t * .8) * .18 * (1 - hang) + side * reach, Math.sin(t * 1.1) * .05);
      P.mouth.scale.y = 1 + (hang || dead ? 1.4 : mv === 'stomp' ? 1 : 0);
      P.antennae.forEach(a => a.joints.forEach((j, i) => {
        j.rotation.z = -a.q * (.14 + Math.sin(t * 2.3 + i * .7 + a.q) * .12 + (hang ? Math.sin(t * 14 + i) * .2 : 0));
        j.rotation.x = .12 + Math.sin(t * 1.7 + i * .5) * .1 - (mv === 'whip' ? bump(mt, .1, 1.3, .5) * .25 - bump(mt, 1.4, 2.4, .15) * .55 : 0);
      }));
      P.sceptre.rotation.z = -.2 + Math.sin(t * 1.6) * .08 - (mv === 'swarm' ? bump(mt, 0, 3.4, .5) * .6 : 0); P.sceptre.visible = !hang && !dead;
      // legs
      const cy = Math.cos(P.face), sy = Math.sin(P.face), local = (lx, ly, lz) => [x + (lx * cy + lz * sy) * sc * 1.18, y + ly * sc * 1.18, z + (-lx * sy + lz * cy) * sc * 1.18];
      P.legs.forEach(g => {
        const hip = local(g.q * .95, 1.85, 1.3 - g.k * .9);
        let foot = local(g.q * (3.0 + (g.k === 1 ? .35 : 0)), 0, 2.2 - g.k * 1.95);
        foot[1] = y + Math.max(0, Math.sin(t * 2.4 + g.k * 2 + g.q)) * .12;
        if (S.st === 1 || (dead && dead < 1.4)) {
          // front legs cling to the rim, the rest kick in thin air
          if (g.k === 0) foot = [s * (EDGE - .9), .2 + floorAt(F, s * 9), -3.4 + g.q * 1.3];
          else foot = [x + s * (.6 + Math.sin(t * 11 + g.k + g.q) * .7), y - .4 + Math.cos(t * 9 + g.k * 2) * .6, z + g.q * 1.8 - g.k * .5];
        } else if (dead || S.st === 2 || rise) foot = [foot[0] + Math.sin(t * 13 + g.k) * .4, y - .2 + Math.cos(t * 11 + g.k + g.q) * .5, foot[2]];
        const knee = [(hip[0] + foot[0]) / 2 + g.q * .5 * cy, Math.max(hip[1], foot[1]) + 1.1, (hip[2] + foot[2]) / 2 - g.q * .5 * sy];
        span(g.upper, ...hip, ...knee); span(g.lower, ...knee, ...foot);
        g.foot.position.set(...foot); g.foot.rotation.y = P.face + g.q * .5;
        for (const m of [g.upper, g.lower, g.foot]) m.visible = sc > .35 && !(dead > 2.1);
      });
      // the chain
      const fallen = dead ? BEADS : S.fallen, d = P.dummy, pts = [];
      let silk = 0;
      const thread = (a, b) => {
        for (let k = 0; k < 6 && silk < P.silk.instanceMatrix.count; k++) {
          const u = (k + .5) / 6; d.position.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * .12, lerp(a[2], b[2], u));
          d.rotation.set(-Math.atan2(b[1] - a[1], hyp(b[0] - a[0], b[2] - a[2])), angle(b[0] - a[0], b[2] - a[2]), 0, 'YXZ'); d.scale.set(.11, .11, hyp(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 6); d.updateMatrix(); P.silk.setMatrixAt(silk++, d.matrix);
        }
      };
      P.fallAt ??= [];
      P.bugs.forEach((g, i) => {
        const home = bead(S, i, S.st === 0 ? at : [HOME[0], 0, HOME[1]]);
        const flat = floorAt(F, home[0]);
        let pos = [home[0], Math.abs(Math.sin(t * 3 + i * 1.3)) * .06 + rise * 14 + flat, home[2]], yaw = angle(-s, -.3) + Math.sin(t * 2 + i) * .15, roll2 = 0;
        const down = i < fallen;
        if (down) {
          P.fallAt[i] ??= t;
          const k = ease((t - P.fallAt[i]) / .55), n = i;
          const hangAt = [s * (EDGE + .55 + Math.sin(t * 2 + i) * .18), floorAt(F, s * 9) - .9 - n * .85 - (S.st === 1 ? .4 : 0), -1.3 + n * .16 + Math.cos(t * 1.7 + i) * .14];
          pos = [lerp(pos[0], hangAt[0], k), lerp(pos[1], hangAt[1], k) + Math.sin(k * Math.PI) * 2.2, lerp(pos[2], hangAt[2], k)];
          roll2 = k * (2.6 * s + Math.sin(t * 6 + i) * .3);
          if (dead > 1.4) { const u = dead - 1.4; pos = [pos[0] + s * u * (1 + i * .5), pos[1] - u * u * (2.4 + (i % 3)), pos[2] + Math.sin(i * 2) * u * 2]; roll2 += u * 5; }
        } else P.fallAt[i] = null;
        g.position.set(pos[0], pos[1], pos[2]); g.rotation.set(0, yaw, roll2);
        const next = i === S.fallen && S.st === 0 && !dead;
        g.scale.setScalar(next ? 1.25 + Math.sin(t * 9) * .08 : 1);
        g.visible = rise < .12;
        pts.push([pos[0], pos[1] + .42, pos[2]]);
      });
      if (!rise && sc > .5) {
        for (let i = 0; i + 1 < BEADS; i++) if (!dead || dead < 2.6) thread(pts[i], pts[i + 1]);
        if (!dead || dead < 1.8) thread(pts[BEADS - 1], local(s * .9, 1.6, 2.2));
      }
      P.silk.count = silk; P.silk.instanceMatrix.needsUpdate = true;
      const next = !dead && S.st === 0 && intro <= 0 && S.fallen < need(F) ? bead(S, S.fallen, at) : null;
      P.glow.visible = P.arrow.visible = !!next;
      if (next) {
        const up = floorAt(F, next[0]);
        P.glow.position.set(next[0], .08 + up, next[2]); P.glow.scale.setScalar(1.05 + Math.sin(t * 8) * .1); P.arrow.position.set(next[0], 2.5 + up + Math.abs(Math.sin(t * 5)) * .35, next[2]); P.arrow.rotation.y = t * 3;
        if (Math.random() < dt * 8) F.emit(next[0], .7 + up, next[2], ['#fff27a', '#ffffff'], { n: 1, speed: 1, up: 2, life: .5, size: .1 });
      }
      if (mv === 'gale' && !dead && mt > .5 && mt < 3) {
        ctx.push?.(s * 1.7, .5);                       // toward the side she is being dragged to
        if (Math.random() < dt * 36) F.emit(x - s * rand(0, 10), rand(.4, 3), rand(-4, 9), ['#c8fff0', '#ffffff'], { n: 2, speed: 1, up: 0, g: 0, life: .45, size: .14 });
        if (F.changed('galeSay', S.seq)) F.tone(160, 520, 1.6, 'sawtooth', .11);
      }
      const wasFallen = F.seen.fallen;
      if (!dead && S.st === 0 && S.fallen < wasFallen && F.seen.st === 0) { const b = bead(S, S.fallen, at); F.float(b[0], 2.2, b[2], 'IT CLIMBED BACK!', '#ff7a6a'); F.tone(500, 160, .4, 'sawtooth', .15); }
      if (F.changed('fallen', S.fallen) && S.fallen > wasFallen && !dead) {
        const b = bead(S, S.fallen - 1, at);
        F.emit(b[0], .8, b[2], [G3, '#ffffff', '#fff27a'], { n: 30, speed: 6, up: 5, life: .7, size: .18 }); F.tone(520 + S.fallen * 90, 1300, .18, 'square', .13); F.float(b[0], 2, b[2], 'PLOP!', '#d8ff8a'); F.shake(.2);
      }
      if (F.changed('st', S.st) && !dead) {
        if (S.st === 1) { F.say('Aphid Empress', 'Unhand my people! I am... slipping! EEEK!', '#c8ff5a'); F.tone(900, 200, .9, 'sawtooth', .16); F.shake(.5); ctx.callout?.('BONK HER CLAWS!'); F.ring(s * 8.6, .2, -3.3, '#fff27a', 4, .5); }
        if (S.st === 2) { F.tone(200, 800, .7, 'square', .12); F.say('Aphid Empress', S.pips <= 2 ? 'Back! I always come back!' : 'Rude! RUDE! That is my leaf!', '#c8ff5a'); }
      }
      P.claws.forEach((g, i) => { const q = i ? 1 : -1; g.visible = (S.st === 1 && S.stT > .5) || (dead && dead < 1.4); g.position.set(s * (EDGE - .75), floorAt(F, s * 9), -3.4 + q * 1.3); g.rotation.y = s > 0 ? 0 : Math.PI; g.scale.setScalar(F.weakOpen ? 1 + Math.sin(t * 12) * .06 : 1); });
      // honey jets race along the floor and leave a slick that trips you up
      const list = mv === 'spit' && !dead ? jets(F) : null;
      P.globs.forEach((g, k) => {
        const pd = P.puddles[k]; g.visible = false;
        if (!list || k >= list.length) { pd.visible = false; return; }
        const j = list[k], launch = .2 + k * .22 + 1.1, u = (mt - launch) / .35;
        pd.visible = u >= 1;
        if (pd.visible) {
          const up = floorAt(F, j.x); pd.position.set(j.x, up, j.z); pd.scale.setScalar(Math.max(.01, 1.25 * (1 - ramp(mt, 4.6, 5.3))));
          if (mt < 4.6) F.touch('slick' + S.seq + ':' + k, q => hyp(q.x - j.x, q.z - j.z) < 1.3 && Math.abs(q.y - up) < .6, { status: ['butter', 3], dmg: 6, from: [j.x, j.z], knock: 3 });
        }
        if (u > 0 && u < 1) { g.visible = true; const x2 = lerp(j.ox, j.x, u), z2 = lerp(j.oz, j.z, u); g.position.set(x2, floorAt(F, x2) + .45, z2); g.scale.set(1, .7, 1.8); g.rotation.y = j.d; }
        if (u >= 1 && u < 1.4 && F.changed('glob' + k, S.seq)) { F.emit(j.x, .3, j.z, ['#ffd23d', '#fff0a0'], { n: 22, speed: 5, up: 3, life: .6, size: .18 }); F.tone(220, 90, .15, 'square', .09); }
      });
      const lanes = mv === 'swarm' && !dead ? LANES(S) : null;
      P.runners.forEach((g, i) => {
        const k = i % 3, n = Math.floor(i / 3); g.visible = false; if (!lanes) return;
        const go = .3 + k * .7 + 1.2, u = (mt - go - n * .16) / .9;
        if (u < 0 || u > 1) return;
        g.visible = true; g.position.set(lanes[k] + Math.sin(u * 20 + i) * .4, floorAt(F, lanes[k]) + Math.abs(Math.sin(u * 26 + i)) * .5, lerp(-8.5, 10.4, u)); g.rotation.set(u * 22, 0, 0);
      });
      if (mv === 'swarm' && F.changed('swarmSay', S.seq) && !dead) { F.say('Aphid Empress', 'Roll, my darlings! ROLL!', '#c8ff5a'); F.tone(300, 600, .5, 'square', .1); }
      if (mv === 'stomp' && !dead && mt > 1 && F.changed('stompFx', S.seq)) { F.shake(.6); F.tone(90, 40, .7, 'sawtooth', .2); F.emit(x, .3, z, ['#e8ffc8', '#8ed050'], { n: 50, speed: 9, up: 3, life: .8, size: .2 }); }
      // the leaf tips toward a weighted side leaf, and in the last stretch it flaps
      const heavy = ph > 1 ? 0 : F.alive().some(q => q.x < -11) ? -1 : F.alive().some(q => q.x > 11) ? 1 : 0;
      if (!dead && intro <= 0) {
        const me = F.me();
        if (heavy && me && Math.abs(me.x) < 9) { ctx.push?.(heavy * .7, 0); if (Math.random() < dt * 12) F.emit(rand(-8, 8), .2, rand(-4, 9), ['#d8f8ff'], { n: 1, speed: .2, up: .3, g: 0, life: .5, size: .12 }); }
        if (ph === 3 && mv === 'stomp') ctx.push?.(Math.sin(mt * 4) * 1.4, 0);
      }
      if (F.changed('ph', ph) && !dead) {
        if (ph === 2) { F.say('Aphid Empress', 'Then I MOLT! Wings! TEAR THE LEAF IN TWO!', '#c8ff5a'); ctx.banner?.('THE EMPRESS MOLTS', 'Wings and scythes. The leaf tears: cross when level', '#c8ff5a'); F.shake(.7); }
        if (ph === 3) { F.say('Aphid Empress', 'My CHILDREN! Mother is so very hungry!', '#ff9a7a'); ctx.banner?.('THE BROOD MOTHER', 'Her neck rises. Squash the hatchlings', '#ff9a7a'); F.tone(70, 40, 1.6, 'sawtooth', .2); F.shake(.7); }
      }
      if (intro <= 2.4 && F.changed('hello', intro <= 2.4)) F.say('Aphid Empress', 'Kneel! You are standing on MY salad!', '#c8ff5a');
      const bloom = dead ? ramp(dead, 1.8, 3.2) : 0;
      P.blooms.forEach((g, i) => { g.visible = bloom > 0; const k = clamp(bloom * 1.6 - (i % 5) * .12, .001, 1); g.scale.setScalar(k * (1.3 + (i % 3) * .2)); g.rotation.y = i + t * .4; });
      P.ladies.forEach((g, i) => {
        g.visible = dead > 1.6; if (!g.visible) return;
        const u = dead - 1.6, a2 = i * .62 + u * 1.4;
        g.position.set(Math.sin(a2) * (3 + i % 4), 1 + u * (1 + (i % 3) * .5) + Math.sin(t * 6 + i) * .3, 1 + Math.cos(a2) * (3 + i % 4)); g.rotation.y = a2 + 1.57; g.rotation.z = Math.sin(t * 30 + i) * .25;
      });
      L()?.set('emp', { x: at[0], z: at[2], on: S.st === 0 && !dead && intro <= 1 });
    }

    function death(F, t) {
      const s = F.S.side;
      if (!F.bye) { F.bye = 1; F.say('Aphid Empress', 'My leaf! My crown! My lovely heeeeeaaad...', '#c8ff5a'); F.shake(.8); F.tone(900, 90, 2.2, 'sawtooth', .16); }
      if (t > 1.4 && F.bye === 1) { F.bye = 2; F.shake(1); F.tone(120, 600, .5, 'square', .16); for (let i = 0; i < 4; i++) F.ring(s * 9, .2, -3.4, '#e8ffb0', 4 + i * 3, .5 + i * .2); F.emit(s * (EDGE - .6), .6, -3.4, ['#c8ff5a', '#ffffff', '#ffd23d'], { n: 120, speed: 10, up: 8, life: 1.2, size: .24 }); ctx.banner?.('THE LEAF IS FREE!', 'It springs back and bursts into bloom', '#c8ff5a'); [523, 659, 784, 1046].forEach((f, i) => F.tone(f, f * 1.01, .45, 'triangle', .13, i * .12)); }
      if (t > 1.8 && t < 4.4 && Math.random() < F.dt * 26) F.emit(rand(-9, 9), rand(1, 7), rand(-4, 9), ['#ff8ac0', '#ffffff', '#ffd23d', '#c8a0ff'], { n: 6, speed: 2, up: 1, g: 2, life: 1.4, size: .16 });
    }

    function hud(F) {
      const S = F.S;
      if (S.st === 1) return 'She is hanging on! Bonk her claws! ' + S.claw + '/' + claws(F);
      if (S.st === 2) return 'Stand back!';
      return 'Glowing aphid ' + S.fallen + '/' + need(F) + (phaseOf(F) > 1 ? ' · squash nymphs' : S.weight ? ' (heavy!)' : ' · mind nymphs');
    }

    return boss({
      hurt: 1.35, stage: phaseOf, forms: [null, '', 'SHE IS MOLTING!', 'BROOD MOTHER!'], soup: [0, 7],
      anchor: F => [F.P.body.position.x, 4.5, F.P.body.position.z],
      // nymphs: one bite and an aphid scrambles back up to the chain
      chaser: {
        color: '#ff6a5a', speed: 2.8, dmg: 8, status: ['butter', 1.2], life: 14, pop: 'SPLAT!', again: 5,
        max: F => [0, 2, 3, 4][phaseOf(F)] + (F.players() > 2 ? 1 : 0),
        keep: nymphKeep, y: (F, x) => floorAt(F, x),
        bitten: F => { if (F.S.st === 0 && F.S.fallen > 0) { F.S.fallen--; F.S.wait = .6; } },
        build(F, g) {
          model(g, (b, l) => {
            blob(b, 0, .55, -.15, .52, .42, .66, '#c8e850', 'scale', 4); blob(b, 0, .66, .5, .42, .4, .36, '#ff8a6a', 'plain', 3);
            for (const q of [-1, 1]) { l.box(q * .22, .8, .84, .22, .22, .08, '#ff1a3a'); b.box(q * .2, .38, .92, .12, .14, .5, '#fff6e0', 'bone', 0, -q * .4); for (let k = 0; k < 3; k++) b.box(q * .64, .2, -.45 + k * .4, .5, .1, .1, G4, 'plain', 0, 0, -q * .6); }
            for (let k = 0; k < 3; k++) b.box(0, 1.02 - k * .04, -.55 + k * .34, .12, .34, .14, RUBY, 'bone', -.4);
          });
        },
        pose(F, g, t) { g.rotation.z = Math.sin(t * 17) * .14; }
      },
      name: 'The Aphid Empress', title: 'Tyrant of the Third Leaf', color: '#9dff5a', radius: 2.4, height: 5, pips: 5,
      at: [HOME[0], 0, HOME[1]], keys: ['side', 'fallen', 'drag', 'st', 'stT', 'claw', 'turn', 'ax', 'az', 'bx', 'bz', 'weight'],
      map, moves, build, host, view, death, weak, hud,
      init(F) { Object.assign(F.S, { side: 1, wait: 1, gap: 0 }); },
      cheer: ['SHE IS LOSING GRIP!', 'THE LEAF SHAKES!', 'HER CROWN SLIPS!', 'ONE MORE TUMBLE!'], finish: 'OVER THE EDGE!',
      pipAt: F => [F.P.body.position.x * .7, 7.8 - F.form(3) * .6, Math.min(-3, F.P.body.position.z) + F.form(3) * 4],
      cam: { dist: 13.5, pitch: .56, lift: 2 },
      shot: { near: 12, far: 22, look: () => [0, 2.5, -4] }
    });
  })();

  /* =====================================================================
     3. MAESTRO MANTIS, who will not tolerate a wrong note
     ===================================================================== */
  const mantis = (() => {
    const SLOTS = [[-7.3, 1], [-4.6, -4.8], [4.6, -4.8], [7.3, 1], [6.6, 8]], MZ = -11.6, PY = 1.6;
    // the middle of the stage is five giant piano keys, KW wide, inside a ring r HOLE from (0, 2)
    const KW = 2.08, HOLE = 5.2, keyX = i => (i - 2) * KW, keyD = i => 2 * Math.sqrt(HOLE * HOLE - Math.max(0, Math.abs(keyX(i)) - KW / 2) ** 2) + .5;
    // name, colour, note
    const INST = [['drum', '#ff4d5a', 147], ['harp', '#ffd23d', 392], ['horn', '#3ad8ff', 233], ['cymbals', '#c87aff', 587], ['bell', '#4ae07a', 311]];
    const LEAF = '#8ad83a', LEAF_D = '#56a832', LEAF_L = '#d0f870', COAT = '#1c1636', COAT_L = '#342a5a', SILK = '#e0305a', BRASS = '#e8b040', BRASS_D = '#a87020';

    function map() {
      return {
        name: 'The Cloudorchestra', line: 'She has been rehearsing this for nine hundred years.',
        theme: { sky: ['#261858', '#ff96b8'], fog: [38, 115], sun: '#ffd8c0', light: [1, .93, .97], air: ['#ffd23d', '#ff9ad0'], abyss: { type: 'cloud', colors: ['#8a5a9a', '#d886b0', '#ffc8d0'] } },
        floorY: -14,
        palette: { top: '#6a3450', side: '#46223a', under: '#301830', trim: '#ffc860', pattern: 'wood' },
        pieces: [
          { k: 'disc', x: 0, y: 0, z: 2, r: 11.4, r0: HOLE, thick: 1 },
          ...[0, 1, 2, 3, 4].map(i => ({ k: 'deck', id: 'k' + i, x: keyX(i), y: -.015, z: 2, w: KW - .02, d: keyD(i), thick: .9, hide: true, dynamic: true })),
          { k: 'block', x: 0, z: MZ, w: 6.4, d: 3.6, y0: -6, y1: PY, hide: true },
          ...SLOTS.map(([x, z], k) => ({ k: 'column', id: 'i' + k, x, z, r: 1.05, y0: -.4, y1: 2, hide: true, dynamic: true }))
        ],
        start: [0, 0, 10], checkpoints: [[0, 0, 10], [-8.6, 0, 2], [8.6, 0, 2]], marks: { start: [0, 0, 10], boss: [0, PY, MZ] }, zones: [],
        art(a) {
          // the stage: gold stave lines round the rim; the middle belongs to the keys
          for (const [r, n] of [[5.7, 58], [9.4, 92], [10.7, 104]]) ringBoxes(n, r, (x, z, t) => a.box(x, .006 + (r % 1) * .006, 2 + z, TAU * r / n * .92, .012, r > 9 ? .16 : .09, r > 9 ? '#ffc860' : '#c89850', 'metal', 0, t, 0));
          // a drum-like skirt under the stage with footlights
          ringBoxes(52, 11.2, (x, z, t, i) => { a.box(x, -2.4, 2 + z, 1.36, 2.8, .4, i % 2 ? '#8a2448' : '#a83058', 'cloth', 0, t, 0); a.box(x, -3.95, 2 + z, .9, .4, .5, '#ffc860', 'metal', 0, t, 0); a.glow(x * 1.025, -1.15, 2 + z * 1.025, .34, .3, .2, i % 2 ? '#fff0c0' : '#ffc860', 0, t, 0); });
          for (let i = 0; i < 6; i++) a.box(0, -4.6 - i * 1.5, 2, 15 - i * 2.2, 1.5, 15 - i * 2.2, i % 2 ? '#3a1c3e' : '#4a2448', 'stone', 0, i * .4, 0);
          // the podium
          for (const [w, y, h, c] of [[6.6, .9, 1.4, '#4a2448'], [6.9, 1.54, .14, '#ffc860'], [6.9, .2, .2, '#ffc860'], [5.4, -2.6, 5.6, '#3a1c3e']]) a.box(0, y, MZ, w, h, w * .56, c, 'wood');
          for (let i = -2; i <= 2; i++) a.glow(i * 1.25, .9, MZ + 1.87, .3, .5, .08, i % 2 ? '#ff9ad0' : '#ffd878');
          // a proscenium: two great velvet curtains and a gold arch with a moon
          for (const s of [-1, 1]) {
            for (let k = 0; k < 7; k++) { const x = s * (13.4 + k * 1.05), h = 22 - k * .4; a.far(x, h / 2 - 7, -18 - (k % 2) * .5, 1.1, h, 1.1, k % 2 ? '#a82448' : '#8a1838', 'cloth'); a.far(x, -7.6, -18, 1.3, 1, 1.4, '#ffc860', 'metal'); }
            a.far(s * 12.4, 5, -17.4, 1.3, 25, 1.3, '#e8b040', 'metal');
          }
          for (let i = 0; i <= 26; i++) { const t = -Math.PI / 2 + i / 26 * Math.PI, x = Math.sin(t) * 12.4, y = 13 + Math.cos(t) * 7; a.far(x, y, -17.4, 1.9, 1.2, 1.2, '#e8b040', 'metal', 0, 0, -t * .8); if (i % 2 === 0) a.far(x * .97, y - 1.5 - (i % 4) * .4, -17.6, 1.6, 2.2, .5, '#a82448', 'cloth'); }
          a.glow(0, 20.6, -17, 2.4, 2.4, .4, '#fff0b0', 0, 0, .785).glow(0, 20.6, -16.9, 2.4, 2.4, .4, '#fff0b0');
          // the audience: little cloud folk on tiers
          const R = seeded(22);
          for (let row = 0; row < 3; row++) for (let i = -8; i <= 8; i++) {
            const x = i * 1.5 + (row % 2) * .7, z = -19.5 - row * 2.2, y = -2 + row * 1.7;
            if (Math.abs(x) < 2) continue;
            const b = farB(a, x, y, z);
            blob(b, 0, 0, 0, .7, .66, .6, i % 3 ? '#f8e0f0' : '#e0d8ff', 'snow', 3); for (const s of [-1, 1]) b.box(s * .22, .12, .6, .14, .2, .04, '#2a1840');
            if ((i + row) % 3 === 0) { b.box(0, .76, 0, .6, .1, .6, '#2a1840'); b.box(0, 1, 0, .36, .46, .36, '#2a1840'); } else b.box(0, -.3, .56, .4, .16, .1, '#e0305a');
          }
          for (let row = 0; row < 3; row++) a.far(0, -3.4 + row * 1.7, -19.5 - row * 2.2, 28, 1.6, 2, '#6a2a5a', 'cloth');
          // notes drifting about
          for (let i = 0; i < 6; i++) {
            const x = (i % 2 ? 1 : -1) * (13 + R() * 8), y = 1 + R() * 9, z = -8 + R() * 18, c = INST[i % 5][1];
            const g = a.group(x, y, z, (b, l) => { l.box(0, 0, 0, .5, .36, .2, c); l.box(.22, .7, 0, .08, 1.4, .1, c); l.box(.5, 1.3, 0, .5, .2, .1, c, 'plain', 0, 0, -.3); });
            a.anim((dt, t) => { g.position.y = y + Math.sin(t * 1.3 + i) * .7; g.rotation.y = Math.sin(t * .6 + i) * .8; });
          }
          for (let i = 0; i < 8; i++) cloud(farB(a), -42 + i * 12 + R() * 4, -10 + R() * 4, -36 - R() * 12, 3.4, '#ffc8d8', '#d890c0', i + 6);
          a.sparkle(0, 8, 0, 14, ['#ffd23d', '#ff9ad0', '#ffffff'], 3, -.3);
        }
      };
    }

    // each instrument is its own shape as well as its own colour
    function instrument(F, k) {
      const [, c] = INST[k];
      return model(F.root, (b, l) => {
        b.box(0, .12, 0, 2.3, .24, 2.3, '#3a2040', 'wood'); b.box(0, .26, 0, 2.05, .06, 2.05, '#c89850', 'metal');
        if (k === 0) {
          blob(b, 0, 1.0, 0, 1.0, .75, 1.0, '#c02838', 'cloth', 4); b.box(0, 1.66, 0, 1.9, .2, 1.35, '#ffc860', 'metal'); b.box(0, 1.66, 0, 1.35, .2, 1.9, '#ffc860', 'metal');
          b.box(0, 1.8, 0, 1.6, .1, 1.1, '#fff4e0', 'cloth'); b.box(0, 1.81, 0, 1.1, .1, 1.6, '#fff4e0', 'cloth');
          for (const s of [-1, 1]) { b.box(s * .55, 2.0, .2, .12, .12, 1.2, '#8a5a2a', 'wood', -.3, s * .5); blob(b, s * .26, 2.16, -.3, .18, .18, .18, '#fff4e0', 'fur', 3); }
          for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; b.box(Math.sin(t) * 1.0, 1.05, Math.cos(t) * 1.0, .12, 1.0, .08, '#ffc860', 'metal', 0, t, i % 2 ? .4 : -.4); }
        } else if (k === 1) {
          b.box(-.8, 2, 0, .34, 3.4, .34, BRASS, 'metal'); b.box(.55, 1.4, 0, .34, 2.4, .34, BRASS, 'metal', 0, 0, -.55);
          for (let i = 0; i < 6; i++) b.box(-.8 + i * .42, 3.62 + Math.sin(i * .9) * .26, 0, .46, .3, .34, BRASS_D, 'metal', 0, 0, -.2);
          blob(b, -.8, 3.9, 0, .34, .34, .34, '#ffd23d', 'metal', 3);
          for (let i = 0; i < 6; i++) { const x = -.48 + i * .26, top = 3.5 - i * .06 + Math.sin(i * .9) * .2, bottom = .5 + i * .34; l.box(x, (top + bottom) / 2, 0, .045, top - bottom, .045, i % 2 ? '#fff4c0' : '#ffd878'); }
        } else if (k === 2) {
          for (const [x, y, w, h] of [[-.6, 1.2, .34, 1.7], [.55, 1.2, .34, 1.7], [0, .46, 1.5, .34], [0, 1.95, 1.0, .3]]) b.box(x, y, 0, w, h, .5, BRASS, 'metal');
          b.box(0, 1.2, .1, .3, 1.5, .3, BRASS_D, 'metal');
          for (let i = 0; i < 6; i++) { const w = .5 + i * i * .06; b.box(.1, 2.1 + i * .27, -i * .03, w, .3, w, i % 2 ? '#f8c850' : BRASS, 'metal'); }
          l.box(.1, 3.7, -.18, 2, .08, 2, '#3ad8ff'); l.box(.1, 3.75, -.18, 1.3, .08, 1.3, '#0a2a3a');
          for (let i = 0; i < 3; i++) b.box(-.3 + i * .3, 1.5, .36, .14, .5, .14, '#fff4e0', 'bone');
        } else if (k === 3) {
          b.box(0, 1.2, 0, .18, 2, .18, '#8a86a8', 'metal'); for (const s of [-1, 1]) b.box(s * .5, .4, 0, 1.1, .12, .2, '#8a86a8', 'metal', 0, 0, s * .2);
          for (const [y, r, tilt] of [[2.2, 1.15, .42], [2.75, 1.0, -.36]]) { b.box(0, y, 0, r * 2, .1, r * 1.3, '#f8c850', 'metal', tilt); b.box(0, y, 0, r * 1.3, .11, r * 2, '#ffd878', 'metal', tilt); b.box(0, y + .14, 0, .5, .24, .5, BRASS_D, 'metal', tilt); }
          l.box(0, 3.2, 0, .3, .3, .3, '#c87aff', 'plain', .785, .785);
        } else {
          for (const s of [-1, 1]) b.box(s * 1.0, 1.7, 0, .28, 3, .28, '#7a4a2a', 'wood'); b.box(0, 3.25, 0, 2.5, .34, .36, '#7a4a2a', 'wood');
          for (const [y, w, h] of [[2.78, .55, .4], [2.3, .95, .6], [1.7, 1.2, .6], [1.24, 1.55, .34]]) { b.box(0, y, 0, w, h, w * .9, '#4aa878', 'metal'); b.box(0, y - h / 2 + .04, 0, w + .08, .1, w * .9 + .08, '#c8e090', 'metal'); }
          l.box(0, .95, 0, .34, .34, .34, '#ffd23d', 'plain', .785, .785);
        }
      }, { see: true });
    }
    // the shape that floats over an instrument when it is named
    function icon(F, k) {
      const c = INST[k][1];
      return model(F.root, (b, l) => {
        if (k === 0) ringBoxes(14, .48, (x, y, a) => l.box(x, y, 0, .24, .22, .18, c, 'plain', 0, 0, -a));
        else if (k === 1) for (const [x, y, rz] of [[0, -.34, 0], [-.27, .07, 1.04], [.27, .07, -1.04]]) l.box(x, y, 0, 1, .22, .18, c, 'plain', 0, 0, rz);
        else if (k === 2) for (const [x, y, w, h] of [[0, .42, 1.06, .22], [0, -.42, 1.06, .22], [-.42, 0, .22, 1.06], [.42, 0, .22, 1.06]]) l.box(x, y, 0, w, h, .18, c);
        else if (k === 3) { l.box(0, 0, 0, .82, .82, .18, c, 'plain', 0, 0, .785); l.box(0, 0, .1, .34, .34, .04, '#ffffff', 'plain', 0, 0, .785); }
        else { l.box(0, 0, 0, 1.2, .26, .18, c); l.box(0, 0, 0, .26, 1.2, .18, c); l.box(0, 0, 0, .66, .66, .18, c, 'plain', 0, 0, .785); }
      }, { shadow: false });
    }

    function build(F) {
      const P = F.P = {};
      P.keys = [0, 1, 2, 3, 4].map(i => {
        const d = keyD(i), g = group(F.root, keyX(i), 0, 2);
        model(g, (b, l) => {
          b.box(0, -.47, 0, KW - .1, .9, d - .1, i % 2 ? '#e8dcc8' : '#f8f0e0', 'bone');
          b.box(0, -1.1, 0, KW - .5, .4, d - 1, '#3a1c3e', 'wood');
          for (const s of [-1, 1]) b.box(s * (KW / 2 - .09), -.02, 0, .08, .04, d - .1, '#1c1636', 'metal');
          b.box(0, -.008, -d / 2 + .5, KW - .4, .02, .3, '#c89850', 'metal'); b.box(0, -.008, d / 2 - .5, KW - .4, .02, .3, '#c89850', 'metal');
          if (i < 4) b.box(KW / 2 - .06, .02, -d / 4, .7, .06, d * .34, '#241a34', 'wood');
          l.box(0, .012, d / 2 - 1.2, .4, .02, .4, INST[i][1], 'plain', 0, .785);
        });
        const lamp = F.mesh(g, F.geo.box, F.soft('#ff5a8a', .35), 0, .07, 0); lamp.scale.set(KW - .3, .03, d - .3); lamp.visible = false;
        return { g, lamp };
      });
      P.inst = INST.map((_, k) => {
        const g = instrument(F, k), mark = icon(F, k), ring = F.cue(INST[k][1], 1.55), beam = F.mesh(F.root, F.geo.box, F.soft(INST[k][1], .22));
        mark.visible = beam.visible = false;
        return { g, mark, ring, beam, pos: [SLOTS[k][0], SLOTS[k][1]], from: [SLOTS[k][0], SLOTS[k][1]], to: k, moveT: 9, flash: 0 };
      });
      const body = P.body = group(F.root, 0, PY, MZ); body.scale.setScalar(1.16);
      // abdomen swept up behind, with folded wings
      const tail = P.tail = group(body, 0, 2.6, -.7);
      model(tail, b => {
        for (let i = 0; i < 6; i++) { const w = 2.2 - i * .26; b.box(0, -i * .1 + i * i * .04, -.5 - i * .85, w, w * .7, 1.0, i % 2 ? LEAF_D : LEAF, 'leaf', i * .09); b.box(0, -i * .1 + i * i * .04 - w * .34, -.5 - i * .85, w * .76, .2, .9, LEAF_L, 'plain', i * .09); }
        for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(s * (.55 + i * .06), .9 + i * .13, -.4 - i * .88, 1.1 - i * .1, .14, 1.15, i % 2 ? '#c8f8a0' : '#a0e880', 'leaf', .16 + i * .02, s * .06, -s * .22);
      });
      // tail coat, shirt, bow tie
      const torso = P.torso = group(body, 0, 2.6, 0);
      model(torso, (b, l) => {
        for (let i = 0; i < 6; i++) { const w = 1.5 + Math.sin((i + .6) / 6 * Math.PI) * .9; b.box(0, i * .62, .1 + i * .06, w, .66, w * .66, COAT, 'cloth'); }
        b.box(0, 2.1, 1.0, .9, 2.8, .3, '#fff8ee', 'cloth');
        for (const s of [-1, 1]) {
          b.box(s * .72, 2.5, 1.06, .5, 2.4, .28, COAT_L, 'cloth', 0, 0, -s * .14); b.box(s * .9, -.7, -.4, 1.0, 2.2, .24, COAT, 'cloth', .24, 0, s * .16); b.box(s * .84, -.7, -.22, .7, 2.0, .1, SILK, 'cloth', .24, 0, s * .16);
          b.box(s * .42, 3.56, 1.12, .62, .5, .24, '#fff8ee', 'cloth', 0, 0, s * .2); blob(b, s * 1.25, 3.0, .1, .6, .55, .55, COAT_L, 'cloth', 3); b.box(s * 1.3, 3.48, .2, .8, .16, .8, BRASS, 'metal');
        }
        for (let i = 0; i < 3; i++) l.box(0, 2.6 - i * .7, 1.18, .18, .18, .06, '#1c1636');
        l.box(0, 3.52, 1.3, .24, .26, .12, SILK); b.box(-1.0, 2.7, 1.1, .34, .34, .2, SILK, 'cloth', 0, 0, .785);
      });
      const neck = P.neck = group(torso, 0, 3.7, .35);
      model(neck, b => { for (let i = 0; i < 3; i++) b.box(0, .2 + i * .34, i * .1, .7 - i * .06, .4, .6, i % 2 ? LEAF_D : LEAF, 'scale'); });
      const head = P.head = group(neck, 0, 1.55, .5); head.rotation.order = 'YXZ';
      model(head, (b, l) => {
        // the triangle face
        for (const [y, w] of [[.68, 3.0], [.32, 2.7], [-.04, 2.15], [-.4, 1.55], [-.74, 1.0], [-1.02, .6]]) b.box(0, y, 0, w, .38, 1.05 - Math.abs(y) * .15, y > 0 ? LEAF : LEAF_D, 'scale');
        b.box(0, .16, .52, .6, 1.3, .2, LEAF_L, 'plain');
        for (const s of [-1, 1]) {
          blob(b, s * 1.45, .55, .12, .72, .8, .66, '#f4e84a', 'plain', 5);
          b.box(s * .2, -1.2, .34, .14, .44, .14, '#2a3a14', 'plain', 0, 0, s * .3);
          b.box(s * .8, 1.02, .5, .95, .14, .14, '#2a3a14', 'plain', 0, 0, s * .34);
        }
        // a silver conductor's quiff
        for (const [x, y, z, w, h] of [[0, 1.05, .2, 1.5, .5], [-.2, 1.4, .34, 1.1, .34], [.34, 1.62, .42, .7, .3], [.7, 1.56, .5, .34, .24], [-.5, 1.04, -.4, 1.2, .5]]) b.box(x, y, z, w, h, .7, '#e8e4f8', 'fur');
        for (let i = 0; i < 3; i++) l.box(0, .42 - i * .2, .63, .1, .1, .04, '#2a3a14');
      });
      P.pupils = [-1, 1].map(s => model(head, (b, l) => { l.box(0, 0, 0, .28, .52, .1, '#1a1030'); l.box(.1, .16, .06, .12, .12, .04, '#ffffff'); }, { x: s * 1.45, y: .55, z: .83, shadow: false }));
      P.lids = [-1, 1].map(s => model(head, b => b.box(0, 0, 0, 1.3, .5, .2, LEAF_D, 'scale'), { x: s * 1.45, y: 1.26, z: .76 }));
      P.mouth = model(head, (b, l) => { l.box(0, 0, 0, .44, .16, .06, '#3a0a2a'); }, { x: 0, y: -.62, z: .5 });
      P.antennae = [-1, 1].map(s => {
        const g = group(head, s * .34, 1.2, .1);
        model(g, (b, l) => { for (let i = 0; i < 8; i++) b.box(s * (i * i * .035), i * .34, -i * .03, .09, .38, .09, '#2a3a14', 'plain', 0, 0, -s * i * .07); blob(l, s * 2.2, 2.6, -.2, .16, .16, .16, '#fff27a', 'plain', 3); });
        return g;
      });
      // two folding arms: one for the baton, one for drama
      P.arms = [-1, 1].map(s => {
        const bone = (w, c) => model(F.root, (b, l) => { b.box(0, 0, .5, w, w, 1, c, 'scale'); for (let i = 0; i < 4; i++) b.box(0, -w * .7, .2 + i * .18, w * .24, w * .8, .05, LEAF_L, 'bone', .3); b.box(0, 0, .06, w * 1.3, w * 1.3, .13, COAT, 'cloth'); }, { see: true });
        const hand = model(F.root, b => { blob(b, 0, 0, 0, .46, .4, .5, '#fff8ee', 'cloth', 3); for (let i = -1; i <= 1; i++) b.box(i * .26, -.14, .46, .2, .22, .5, '#fff8ee', 'cloth'); }, { see: true });
        return { s, upper: bone(.56, LEAF_D), fore: bone(.62, LEAF), hand };
      });
      P.legs = [-1, 1].map(s => { const seg = w => model(F.root, b => b.box(0, 0, .5, w, w, 1, LEAF_D, 'scale')); return { s, thigh: seg(.55), shin: seg(.34), foot: model(F.root, b => { b.box(0, .12, .2, .6, .24, 1.0, COAT, 'cloth'); b.box(0, .1, .76, .4, .18, .2, BRASS, 'metal'); }) }; });
      P.baton = group(F.root);
      model(P.baton, (b, l) => { b.box(0, 0, -.3, .26, .26, .8, '#5a2a1a', 'wood'); l.box(0, 0, 1.7, .11, .11, 3.4, '#fff8ee'); l.box(0, 0, 3.55, .42, .42, .42, '#fff27a', 'plain', .785, 0, .785); l.box(0, 0, 3.55, .7, .16, .16, '#fff27a'); l.box(0, 0, 3.55, .16, .7, .16, '#fff27a'); }, { shadow: false });
      P.halo = F.mesh(P.baton, F.geo.disc, F.soft('#fff27a', .3), 0, 0, 3.55); P.halo.scale.setScalar(.8);
      // STAGE TWO: four more arms burst from her sides, each with a cymbal
      P.more = [-1, 1].flatMap(q => [0, 1].map(k => {
        const g = group(torso, q * 1.0, 2.6 - k * 1.3, .1);
        model(g, (b, l) => {
          for (let i = 0; i < 4; i++) b.box(q * (.4 + i * .62), i * .34 - k * i * .3, i * .05, .72, .36 - i * .03, .36, i % 2 ? LEAF_D : LEAF, 'scale', 0, 0, q * (.45 - k * .55));
          for (let i = 0; i < 3; i++) b.box(q * (2.7 + i * .26), 1.35 - k * 1.95 + i * (.5 - k * .65), .3 + i * .2, .3, .8, .36, LEAF_L, 'bone', 0, 0, q * (.9 - k * 1.6));
          const cx = q * 3.5, cy = 2.3 - k * 3.3;
          b.box(cx, cy, .9, 2.0, 1.4, .18, BRASS, 'metal'); b.box(cx, cy, .9, 1.4, 2.0, .2, '#ffd878', 'metal'); l.box(cx, cy, 1.04, .5, .5, .12, SILK, 'plain', 0, 0, .785);
        }, { see: true });
        g.visible = false; return { g, q, k };
      }));
      // STAGE THREE, inside out: organ pipes out of her back, a keyboard out of her ribs, a tuba for a tail
      P.pipes = group(torso, 0, 2.2, -.9);
      model(P.pipes, (b, l) => {
        for (let i = -5; i <= 5; i++) {
          const x = i * .62, h = 6.4 - Math.abs(i) * .62, a = -i * .085;
          b.box(x - Math.sin(a) * h * .5, h * .5, -.1 - (i % 2) * .2, .52, h, .52, i % 2 ? BRASS : BRASS_D, 'metal', -.1, 0, a);
          b.box(x - Math.sin(a) * h, h + .1, -.1 - h * .05, .7, .26, .7, '#ffd878', 'metal', -.1, 0, a);
          l.box(x - Math.sin(a) * h, h + .26, -.1 - h * .05, .36, .1, .36, '#1a0a30', 'plain', -.1, 0, a);
          l.box(x - Math.sin(a) * 1.2, 1.2, .2 - (i % 2) * .2, .2, .5, .12, INST[(i + 5) % 5][1], 'plain', 0, 0, a);
        }
      });
      P.pipes.visible = false;
      P.ribs = group(torso, 0, 1.9, 1.3);
      model(P.ribs, (b, l) => { for (let i = -5; i <= 5; i++) { l.box(i * .3, 0, 0, .26, 2.2, .16, '#fff8ee'); if (i % 3) l.box(i * .3 + .15, .45, .12, .17, 1.2, .12, '#1c1636'); } for (const q of [-1, 1]) for (let i = 0; i < 4; i++) b.box(q * (2.0 + (i % 2) * .15), .95 - i * .65, -.1, .8, .24, .3, LEAF_L, 'bone', 0, q * -.5, q * .25); });
      P.ribs.visible = false;
      P.flaps = [-1, 1].map(q => { const g = group(torso, q * 1.5, 1.9, 1.0); model(g, b => { b.box(q * .35, 0, 0, .9, 2.8, .24, COAT, 'cloth'); b.box(q * .3, 0, .14, .5, 2.6, .06, SILK, 'cloth'); }, { see: true }); g.visible = false; return { g, q }; });
      P.tuba = group(body, 0, 3.2, -3.4);
      model(P.tuba, (b, l) => { for (let i = 0; i < 6; i++) { const w = .7 + i * i * .12; b.box(0, i * .5, -i * .38, w, .56, w, i % 2 ? '#f8c850' : BRASS, 'metal', -.65); } l.box(0, 2.85, -2.2, 2.9, .14, 2.9, '#1a0a30', 'plain', -.65); });
      P.tuba.visible = false;
      // her cymbal hands slide in from the wings when lanes are marked there
      P.cymbals = [-1, 1].map(q => { const g = model(F.root, (b, l) => { b.box(0, 0, 0, .28, 2.8, 2.2, BRASS, 'metal'); b.box(0, 0, 0, .3, 2.2, 2.8, '#ffd878', 'metal'); l.box(-q * .18, 0, 0, .1, .8, .8, '#c87aff', 'plain', .785); b.box(q * .5, 0, 0, .9, .4, .4, LEAF_D, 'scale'); }, { see: true }); g.visible = false; return { g, q }; });
      // the score over her head: one gem per note of the phrase
      P.gems = Array.from({ length: 6 }, () => ({ hue: -1, views: [...INST.map(([, c]) => model(F.root, (b, l) => { l.box(0, 0, 0, .66, .66, .24, c, 'plain', 0, 0, .785); b.box(0, 0, -.14, .9, .9, .14, '#20142c', 'metal', 0, 0, .785); }, { shadow: false })), model(F.root, (b, l) => { l.box(0, 0, -.1, .92, .92, .12, '#fff0c0', 'plain', 0, 0, .785); b.box(0, 0, 0, .66, .66, .12, '#2a1c40', 'metal', 0, 0, .785); l.box(0, 0, .09, .18, .18, .04, '#c8b8ff', 'plain', 0, 0, .785); }, { shadow: false })] }));
      // footlights that keep the beat
      P.lamps = [0, 1].map(odd => model(F.root, (b, l) => ringBoxes(28, 11.15, (x, z, a, i) => { if (i % 2 === odd) l.box(x, .06, z + 2, .42, .12, .2, odd ? '#fff0c0' : '#ff9ad0', 'plain', 0, a); }), { shadow: false }));
      P.roses = Array.from({ length: 26 }, () => { const g = model(F.root, (b, l) => { b.box(0, 0, 0, .1, .1, .7, '#3a8a3a'); l.box(0, 0, .42, .3, .3, .3, SILK, 'plain', .785, .785); l.box(0, 0, .42, .36, .14, .14, '#ff6a8a'); }, { shadow: false }); g.visible = false; return g; });
    }

    const phaseOf = F => F.S.pips >= 4 ? 1 : F.S.pips >= 2 ? 2 : 3;
    const BEAT = [0, .74, .64, .56], LEN = [0, 3, 4, 4];
    const hitsNeed = F => 3 + Math.floor((F.players() - 1) / 2);
    const slot = (S, k) => SLOTS[S.pips <= 1 ? (k + S.rot) % 5 : k];
    // the keyboard plays itself: in each bar some keys glow, then strike down (and later some also rise)
    function keyBar(F) {
      const ph = phaseOf(F), age = F.since('keys', ph > 1);
      if (F.dead || F.b.intro > 0 || ph < 2 || age < 3) return null;
      const len = ph === 2 ? 3.4 : 2.8, warn = ph === 2 ? 1.5 : 1.2, bar = Math.floor(F.S.t / len), u = F.S.t - bar * len, R = seeded(bar * 31 + 5);
      const order = [0, 1, 2, 3, 4].map(k => [R(), k]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
      const move = ease((u - warn) / .22) * (1 - ease((u - (len - .45)) / .4));
      return { bar, u, warn, move, down: order.slice(0, 2), up: ph === 3 ? order.slice(2, 3) : [] };
    }
    function phrase(S, ph) {
      const R = seeded(S.round * 13 + 3), n = ph === 3 ? 5 : 4, out = [];
      while (out.length < LEN[ph] - (S.ez ? 1 : 0)) { const k = Math.floor(R() * n); if (k !== out[out.length - 1]) out.push(k); }
      return out;
    }

    function newRound(F, keep) { const S = F.S; if (!keep) { S.round = (S.round + 1) % 997; if (phaseOf(F) === 3) S.rot = 1 + S.round % 4; } S.st = 0; S.stT = 0; S.prog = 0; }

    function host(F, dt) {
      const S = F.S, ph = phaseOf(F), beat = BEAT[ph], alive = F.alive();
      S.stT += dt;
      if (S.ez && S.miss < 2) S.miss = 2;            // a phrase that will not come: she points at the next one
      // attacks fall on the beat
      if (S.st < 2) {
        S.atk += dt;
        const every = beat * (ph === 1 ? 6 : ph === 2 ? 5 : 4.5);
        if (S.atk > every && alive.length) {
          S.atk = 0; S.turn++;
          const p = alive[S.turn % alive.length], kind = ph === 1 ? [1, 2][S.turn % 2] : [1, 3, 2, 3][S.turn % 4];
          S.kind = kind; S.ax = r1(p.x); S.az = r1(p.z);
          const time = Math.max(1.15, beat * 2);
          if (kind === 1) for (const a of ph === 3 && S.turn % 8 === 0 ? [-.3, .3] : [0]) F.warn({ x: 0, z: -9.4, dir: r2(angle(p.x, p.z + 9.4) + a), len: 24, width: 2.6, time, color: '#fff27a', dmg: 15, knock: 9 });
          else if (kind === 2) { F.warn({ x: 0, z: -9, r: 10, width: 6.4, time: time + .2, color: '#ff7ad0', fx: 'wave', dmg: 14, knock: 9 }); if (ph > 2) F.warn({ x: 0, z: -9, r: 17, width: 13.6, time: time + 1.1, color: '#ff7ad0', fx: 'wave', dmg: 13, knock: 9 }); }
          else for (const s of [-1, 1]) F.warn({ x: s * 11, z: r1(p.z + s * 1.4), dir: r2(-s * Math.PI / 2), len: 22, width: 2.2, time: time + .25, color: '#c87aff', dmg: 14, knock: 8 });
        }
      }
      // later the orchestra lets sour notes loose, and in the last stage the pipes fire on the beat
      if (ph > 1 && S.st < 2 && S.mo <= 0) {
        F.sourT = (F.sourT ?? 3) - dt;
        if (F.sourT <= 0) { F.sourT = ph === 2 ? 11 : 9.5; F.summon(1, S.turn % 2 ? 7.5 : -7.5, -3); }
        if (ph === 3) {
          F.pipeT = (F.pipeT ?? 2) - dt;
          if (F.pipeT <= 0) { F.pipeT = beat * 3.5; F.volley = (F.volley ?? 0) + 1; for (const a of [-.45, .45]) F.bolt(0, 1, -7.6, a + Math.sin(F.volley * .9) * .75, 5.6, INST[F.volley % 5][1], 9, .34); }
        }
      }
      if (S.st === 0) {                               // she points, the instruments answer
        if (S.stT > 1 + LEN[ph] * beat * 1.5) { S.st = 1; S.stT = 0; S.prog = 0; }
      } else if (S.st === 1) {                        // the goblins play it back
        const want = phrase(S, ph);
        F.cool = F.cool ?? [0, 0, 0, 0, 0];
        for (let k = 0; k < 5; k++) {
          F.cool[k] -= dt;
          if (k === 4 && ph < 3) continue;
          const [x, z] = slot(S, k);
          if (S.st !== 1 || F.cool[k] > 0 || !F.struck(x, 0, z, 1.15, 1.6).some(q => !F.swatting(q))) continue;
          F.cool[k] = .9; S.last = k; S.hitN = (S.hitN + 1) % 999;
          if (want[S.prog] === k) { S.prog++; S.stT = 0; if (S.prog >= want.length) { S.st = 2; S.stT = 0; S.claw = 0; S.miss = 0; } }
          else if (!(S.prog > 0 && want[S.prog - 1] === k)) {
            S.st = 3; S.stT = 0; S.miss++;
            F.warn({ x, z, r: 4.6, width: 1.4, time: 1.2, color: INST[k][1], fx: 'wave', dmg: 13, knock: 10 });
            F.summon(ph > 1 ? 2 : 1, x * .6, z * .6 + 1);      // a wrong note does not just fade: it comes after you
          }
        }
        if (S.st === 1 && S.stT > 22) newRound(F, true);
      } else if (S.st === 2) {                        // she swoons over the podium
        if (F.hits && ++S.claw >= hitsNeed(F)) { F.pip(1); newRound(F); }
        else if (S.stT > 6) newRound(F);
      } else if (S.stT > 1.8) newRound(F, true);
    }

    const weak = F => F.S.st === 2 && F.S.stT > .7 ? { x: 0, y: 0, z: -7.4, r: 1.9, height: 3 } : null;

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, ph = phaseOf(F), beat = BEAT[ph], intro = F.b.intro, dead = F.dead;
      const want = phrase(S, ph), pulse = Math.pow(1 - ((t / beat) % 1), 3);
      const rise = intro > 0 ? 1 - ease((3.4 - intro) / 2.4) : 0;
      // which note is being sung right now
      let named = -1;
      if (S.st === 0 && intro <= 0 && !dead) {
        const i = Math.floor((S.stT - .8) / (beat * 1.5));
        if (i >= 0 && i < want.length && (S.stT - .8) % (beat * 1.5) < beat * 1.15) {
          named = want[i];
          if (F.changed('sing', S.round * 100 + i * 7 + S.miss)) { const f = INST[named][2]; F.tone(f, f, .42, named === 0 ? 'sine' : named === 3 ? 'square' : 'triangle', .2); F.tone(f * 2, f * 2, .25, 'sine', .08); }
        }
      }
      if (F.changed('hit', S.hitN) && !dead) {
        const k = S.last, f = INST[k][2], good = S.st !== 3;
        P.inst[k].flash = .6; const [x, z] = slot(S, k);
        F.tone(f, good ? f : f * .5, .45, good ? 'triangle' : 'sawtooth', .22); if (good) F.tone(f * 2, f * 2, .3, 'sine', .1, .05);
        F.emit(x, 2.6, z, [INST[k][1], '#ffffff'], { n: 26, speed: 6, up: 4, life: .7, size: .18 }); F.float(x, 4, z, good ? '♪' : 'WRONG!', good ? INST[k][1] : '#ff5a6a');
      }
      if (F.changed('st', S.st) && !dead && intro <= 0) {
        if (S.st === 1) { ctx.callout?.('YOUR TURN!'); F.tone(880, 880, .14, 'square', .12); F.tone(1320, 1320, .2, 'square', .12, .16); }
        if (S.st === 2) { F.say('Maestro Mantis', 'Perfect pitch... from GOBLINS? I feel faint...', '#ff9ad0'); ctx.callout?.('SHE SWOONS! BONK HER!'); F.shake(.4); [523, 659, 784].forEach(v => F.tone(v, v, .8, 'triangle', .1)); }
        if (S.st === 3) { F.say('Maestro Mantis', S.miss >= 2 ? '*Sigh.* Fine. The next one glows. Try to keep up.' : 'WRONG! From the top, and with FEELING!', '#ff9ad0'); F.tone(1400, 100, .7, 'sawtooth', .18); F.shake(.45); F.status('dance', 2.2); }
      }
      // the keys
      const kb = keyBar(F);
      P.keys.forEach((q, i) => {
        const down = !!kb && kb.down.includes(i), up = !!kb && kb.up.includes(i);
        const y = down ? -1.9 * kb.move : up ? 1.15 * kb.move : 0;
        F.floor('k' + i, { y: r2(y - .015) });
        q.g.position.y = y - .015;
        const glow = (down || up) && kb.u < kb.warn;
        q.lamp.visible = glow && Math.sin(kb.u * (10 + kb.u * 9)) > -.3; if (glow) q.lamp.material.color.set(down ? '#ff3a6a' : '#5affd0');
        if (down && kb.u >= kb.warn && kb.u < kb.warn + .3) {
          F.touch('key' + kb.bar + ':' + i, g => Math.abs(g.x - keyX(i)) < KW / 2 && hyp(g.x, g.z - 2) < HOLE - .1, { dmg: 12, knock: 0 });
          if (F.changed('plink' + i, kb.bar)) { const f = INST[i][2]; F.tone(f / 2, f / 2, .5, 'triangle', .2); F.shake(.25); F.emit(keyX(i), .2, 2 + rand(-3, 3), [INST[i][1], '#ffffff'], { n: 14, speed: 4, up: 4, life: .6, size: .16 }); }
        }
      });
      F.playing = kb && kb.u < kb.warn;
      // instruments leap to their new places
      if (F.changed('bell', ph === 3) && ph === 3) { P.bellT = t; F.tone(311, 311, 1.6, 'triangle', .2); F.shake(.3); }
      P.inst.forEach((q, k) => {
        const target = slot(S, k), used = k < 4 || ph === 3;
        const drop = k < 4 ? 0 : ph < 3 ? -1 : 14 * (1 - ease((t - (P.bellT ?? -9)) / .9));
        q.g.visible = drop >= 0;
        if (F.changed('slot' + k, target.join())) { q.from = [...q.pos]; q.moveT = 0; }
        q.moveT += dt;
        const u = ease(q.moveT / 1.1);
        q.pos = [lerp(q.from[0], target[0], u), lerp(q.from[1], target[1], u)];
        const hop = Math.sin(u * Math.PI) * 4 * (q.moveT < 1.1 ? 1 : 0);
        q.flash = Math.max(0, q.flash - dt);
        const lit = named === k || q.flash > 0, hint = S.st === 1 && S.miss >= 2 && want[S.prog] === k;
        const wob = lit ? Math.sin(t * 40) * .08 : 0;
        const fly = dead ? Math.max(0, Math.sin(dead * 3 + k)) * 1.4 : 0;
        q.g.position.set(q.pos[0], Math.max(0, drop) + hop + fly + (used && S.st === 1 ? Math.abs(Math.sin(t * 2 + k)) * .06 : 0), q.pos[1]);
        q.g.scale.set(1 + wob + (lit ? .1 : 0), 1 - wob + (lit ? .1 : 0), 1 + wob + (lit ? .1 : 0));
        q.g.rotation.y = -Math.atan2(q.pos[0], 10) * .5;
        q.ring.visible = used && !dead; q.ring.position.set(q.pos[0], .05, q.pos[1]); q.ring.scale.setScalar(1.55 + (lit ? .5 : 0) + (hint ? Math.sin(t * 8) * .25 : 0));
        q.ring.userData.rim.material.opacity = lit || hint ? 1 : .45; q.ring.userData.fill.material.opacity = lit ? .55 : hint ? .4 : .1;
        q.mark.visible = lit || hint; q.mark.position.set(q.pos[0], 4.9 + Math.sin(t * 6) * .15, q.pos[1]); q.mark.scale.setScalar(named === k ? 1.5 : 1.1);
        q.beam.visible = lit; q.beam.position.set(q.pos[0], 6, q.pos[1]); q.beam.scale.set(1.4, 12, 1.4); q.beam.rotation.y = t * 2;
        L()?.set('i' + k, { x: q.pos[0], z: q.pos[1], on: used });
      });
      // the maestro herself
      const swoon = S.st === 2 && !dead ? bump(S.stT, 0, 7.6, .7) : 0, screech = S.st === 3 && !dead ? bump(S.stT, 0, 1.8, .25) : 0;
      const g2 = F.pop(2), g3 = F.pop(3), shudder = S.mo > 0 && !dead ? Math.sin(t * 60) * .18 : 0;
      let y = PY - rise * 14 + Math.sin(t * TAU / beat) * .07 + Math.max(0, g3) * .2, z = MZ + swoon * 2.6, bow = 0;
      if (dead) { bow = ramp(dead, 1.2, 2.2) - ramp(dead, 3.4, 4.4) * .5; z = MZ + bow * 1; }
      P.body.position.set(Math.sin(t * Math.PI / beat) * .25 * (1 - swoon) + shudder, y - swoon * .5, z);
      P.torso.rotation.set(swoon * 1.05 + bow * .9 - screech * .3 + (S.kind === 1 && S.atk < .5 ? .15 : 0), 0, Math.sin(t * Math.PI / beat) * .08 * (1 - swoon) + swoon * Math.sin(t * 5) * .06);
      P.neck.rotation.x = swoon * .35 - screech * .25;
      P.neck.position.y = 3.7 + g3 * .35; P.neck.scale.y = 1 + Math.max(0, g3) * .15;
      P.head.scale.set(1 + g3 * .2, (1 + g3 * .2) / (1 + Math.max(0, g3) * .15), 1 + g3 * .2);
      P.more.forEach(a => { a.g.visible = g2 > 0; a.g.scale.setScalar(Math.max(.001, g2)); a.g.rotation.z = a.q * (Math.sin(t * TAU / beat + a.k * 2 + (a.q > 0 ? 1.6 : 0)) * .3 - swoon * .6); a.g.rotation.y = -a.q * Math.max(0, Math.sin(t * TAU / beat / 2 + a.k)) * .35; });
      P.pipes.visible = g3 > 0; P.pipes.scale.set(Math.max(.001, g3), Math.max(.001, g3 * (1 + pulse * .08)), Math.max(.001, g3));
      P.ribs.visible = g3 > 0; P.ribs.scale.setScalar(Math.max(.001, g3 * (1 + pulse * .1)));
      P.tuba.visible = g3 > 0; P.tuba.scale.setScalar(Math.max(.001, g3 * (1 + pulse * .12)));
      P.flaps.forEach(f => { f.g.visible = g3 > 0; f.g.rotation.y = f.q * g3 * (1.9 + Math.sin(t * 4) * .12); });
      // the cymbals clap along the two marked rows
      const clap = !dead && S.kind === 3 && S.st < 2 ? Math.max(1.15, beat * 2) + .25 : 0;
      P.cymbals.forEach(c => {
        const u = clap ? (S.atk - clap) / .4 : -9;
        c.g.visible = clap > 0 && S.atk < clap + .75;
        if (!c.g.visible) return;
        const go = ramp(u, 0, 1);
        c.g.position.set(c.q * lerp(12.5, -9, go), 1.5 + (u < 0 ? Math.sin(t * 30) * .1 : 0), S.az + c.q * 1.4);
        c.g.rotation.x = u < 0 ? 0 : go * 9;
        if (u >= 0 && c.q > 0 && F.changed('clap', S.turn)) { F.tone(1800, 500, .4, 'square', .14); F.tone(2400, 900, .3, 'triangle', .1); F.shake(.3); }
      });
      let look = F.me() ? clamp(F.me().x * .05, -.6, .6) : 0;
      let aim = null;                                  // where the baton points
      if (named >= 0) { const [x, iz] = slot(S, named); aim = [x, 1.6, iz]; look = angle(x, iz - MZ) * .9; }
      else if (S.kind === 1 && S.atk < beat * 2 && S.st < 2) aim = [S.ax, .4, S.az];
      P.head.rotation.set(Math.sin(t * TAU / beat / 2) * .08 + swoon * .2 - screech * .3, look * (1 - swoon), swoon * Math.sin(t * 6) * .3 + Math.sin(t * Math.PI / beat) * .12 * (1 - swoon) + screech * Math.sin(t * 30) * .12);
      P.pupils.forEach((p, i) => { p.position.x = (i ? 1.45 : -1.45) + look * .2 + (swoon ? Math.cos(t * 7 + i * 3) * .22 : 0); p.position.y = .55 + (swoon ? Math.sin(t * 7 + i * 3) * .22 : 0); });
      P.lids.forEach((l, i) => { l.position.y = 1.26 - (screech ? .2 : ph === 3 ? .34 : .06) - ((t + i * .07) % 3.7 < .12 ? .6 : 0); l.rotation.z = (i ? 1 : -1) * (ph === 3 || screech ? .32 : .1); });
      P.mouth.scale.y = 1 + screech * 5 + swoon * 2; P.mouth.scale.x = 1 + screech;
      P.antennae.forEach((a, i) => { a.rotation.z = Math.sin(t * TAU / beat + i) * .12 + screech * (i ? -1 : 1) * .6; a.rotation.x = -screech * .5 + swoon * .7; });
      P.tail.rotation.x = .12 + Math.sin(t * 1.6) * .05 - swoon * .25 - bow * .3;
      P.body.updateMatrixWorld(true);
      const world = (x, yy, zz) => { const v = new THREE.Vector3(x, yy, zz); return P.torso.localToWorld(v); };
      P.arms.forEach((arm, i) => {
        const sh = world(arm.s * 1.35, 3.0, .2), swing = Math.sin(t * TAU / beat + (i ? 0 : Math.PI)), up = Math.abs(Math.cos(t * TAU / beat / 2));
        let hx = sh.x + arm.s * (1.8 + swing * .7), hy = sh.y - .6 + up * 1.3, hz = sh.z + 2.2;
        if (aim && arm.s > 0) { const dx = aim[0] - sh.x, dy = aim[1] - sh.y, dz = aim[2] - sh.z, d = hyp(dx, dy, dz) || 1; hx = sh.x + dx / d * 2.8; hy = sh.y + dy / d * 2.8; hz = sh.z + dz / d * 2.8; }
        if (screech) { hx = sh.x + arm.s * 1.2; hy = lerp(hy, sh.y + 2.6, screech); hz = sh.z + .5; }
        if (swoon) { hx = lerp(hx, arm.s * 3.6, swoon); hy = lerp(hy, .5, swoon); hz = lerp(hz, -7.6, swoon); }
        if (dead > 1.2) { hx = sh.x + arm.s * (2.8 - bow * 1.6); hy = sh.y - bow * 1.4; hz = sh.z + 1 + bow; }
        const ex = (sh.x + hx) / 2 + arm.s * 1.5, ey = Math.min(sh.y, hy) - 1.1 + swoon * 1.8, ez = (sh.z + hz) / 2 - .5;
        span(arm.upper, sh.x, sh.y, sh.z, ex, ey, ez); span(arm.fore, ex, ey, ez, hx, hy, hz);
        arm.hand.position.set(hx, hy, hz);
        if (arm.s > 0) {
          const loose = swoon;
          P.baton.position.set(lerp(hx, 2.6, loose), lerp(hy, .2, loose), lerp(hz, -6.4, loose));
          if (aim && !loose) P.baton.lookAt(aim[0], aim[1], aim[2]);
          else P.baton.rotation.set(loose ? 0 : -.5 - up * .7 - screech * .8, loose ? 2.2 : .25 + swing * .35, 0, 'YXZ');
        }
      });
      P.halo.material.opacity = .15 + pulse * .25;
      P.legs.forEach(g => {
        const hip = [P.body.position.x + g.s, P.body.position.y + 3, z - .3], foot = [g.s * 2.7, PY - rise * 14, MZ + 1], knee = [g.s * 4.1, PY + 4.1 - rise * 14 - swoon * .6, MZ - .6];
        span(g.thigh, ...hip, ...knee); span(g.shin, ...knee, ...foot); g.foot.position.set(...foot); g.foot.rotation.y = g.s * .35;
      });
      // the score
      const show = !dead && intro <= 0 && S.st < 2, n = want.length;
      P.gems.forEach((gem, i) => {
        const on = show && i < n, hue = !on ? -1 : S.st === 2 || (S.st === 1 && i < S.prog) ? want[i] : 5;
        gem.views.forEach((v, k) => { v.visible = k === hue; if (v.visible) { v.position.set((i - (n - 1) / 2) * 1.35, 3.7 + (S.st === 1 && i === S.prog ? Math.abs(Math.sin(t * 6)) * .3 : 0), -6.9); v.rotation.x = -.35; v.scale.setScalar(S.st === 1 && i === S.prog ? 1.25 : 1); } });
      });
      P.lamps.forEach((l, i) => { l.scale.y = 1 + pulse * ((i + Math.floor(t / beat)) % 2 ? 4 : 1.4); });
      if (F.changed('beat', Math.floor(t / beat)) && intro <= 0 && !dead && S.st === 1) F.tone(1600, 1500, .03, 'square', .04);
      if (F.changed('ph', ph) && !dead) {
        if (ph === 2) { F.say('Maestro Mantis', 'Two arms? For THIS rabble? I shall need SIX.', '#ff9ad0'); ctx.banner?.('SIX-ARMED MAESTRO', 'The stage is a piano now: get off glowing keys', '#ff7ad0'); F.shake(.6); [262, 294, 330, 349, 392].forEach((v, i) => F.tone(v, v, .4, 'triangle', .14, i * .08)); }
        if (ph === 3) { F.say('Maestro Mantis', 'I am not IN the orchestra. I AM the orchestra!', '#ff9ad0'); ctx.banner?.('SHE TURNS INSIDE OUT', 'The pipes fire and the band will not sit still', '#ff7ad0'); F.shake(.6); ctx.flash?.('#ff7ad0'); }
      }
      if (intro <= 2.6 && F.changed('hello', intro <= 2.6)) F.say('Maestro Mantis', 'Listen. Then play it back. In MY order.', '#ff9ad0');
      P.roses.forEach((g, i) => {
        g.visible = dead > 1.3; if (!g.visible) return;
        const u = dead - 1.3 - (i % 9) * .12, k = clamp(u / 1.3, 0, 1), sx = (i % 2 ? 1 : -1) * (6 + i % 5), tx = -3 + (i % 7), tz = -8.4 + (i % 4) * .5;
        g.position.set(lerp(sx, tx, k), lerp(.5, .12, k) + Math.sin(k * Math.PI) * (4 + i % 3), lerp(4 + i % 6, tz, k)); g.rotation.set(k * 8, i + k * 5, 0);
        g.visible = u > 0;
      });
    }

    function death(F, t) {
      if (!F.bye) { F.bye = 1; F.say('Maestro Mantis', 'Bravo... BRAVO! The finest thing I ever heard.', '#ff9ad0'); [262, 330, 392, 523, 659, 784].forEach((f, i) => F.tone(f, f, 2.6, 'triangle', .09, i * .09)); F.shake(.6); }
      if (t > 1.2 && F.bye === 1) { F.bye = 2; ctx.banner?.('ENCORE!', 'The whole sky is applauding', '#ff9ad0'); }
      if (t < 4.5 && Math.random() < F.dt * 9) {
        const k = Math.random() * 5 | 0, q = F.P.inst[k], x = q.pos[0] * .8 + rand(-2, 2), y = rand(7, 12), z = q.pos[1] - 3;
        F.emit(x, y, z, [INST[k][1], '#ffffff', '#ffd23d'], { n: 60, speed: 8, up: 1, g: 4, life: 1.3, size: .2 }); F.tone(rand(400, 900), 1400, .25, 'sine', .08);
      }
    }

    function hud(F) {
      const S = F.S, ph = phaseOf(F), n = phrase(S, ph).length;
      if (F.playing) return 'Get off the glowing keys!';
      if (S.st === 0) return 'Watch her baton...';
      if (S.st === 1) return 'Bonk the instruments in her order ' + S.prog + '/' + n;
      if (S.st === 2) return 'She swoons! Bonk her! ' + S.claw + '/' + hitsNeed(F);
      return 'Sour note! Stand clear';
    }

    return boss({
      hurt: 1.3, stage: phaseOf, forms: [null, '', 'SIX ARMS!', 'SHE IS THE ORCHESTRA!'], soup: [0, 9],
      anchor: () => [0, 6, MZ + 1.5],
      // sour notes: loosed by a wrong note, and one that reaches you knocks a note back out of the phrase
      chaser: {
        color: '#c04aff', speed: 2.7, dmg: 9, status: ['dance', 1.1], life: 12, pop: 'PLINK!', again: 9,
        max: F => [0, 2, 3, 3][phaseOf(F)],
        keep: (x, z) => { let dx = x, dz = z - 2; const d = hyp(dx, dz); if (d > 10.4) { dx *= 10.4 / d; dz *= 10.4 / d; } return [dx, Math.max(-7.6, 2 + dz)]; },
        bitten: F => { if (F.S.st === 1 && F.S.prog > 0) F.S.prog--; },
        build(F, g) {
          model(g, (b, l) => {
            blob(b, 0, .55, 0, .55, .44, .46, '#1a0a30', 'plain', 4); b.box(.46, 1.35, 0, .14, 1.6, .14, '#1a0a30');
            for (let i = 0; i < 3; i++) l.box(.66 + i * .2, 2.0 - i * .26, 0, .28, .22, .12, '#c04aff', 'plain', 0, 0, -.6);
            for (const q of [-1, 1]) { l.box(q * .2, .66, .45, .2, .2, .06, '#ff3a6a'); b.box(q * .2, .84, .46, .28, .08, .06, '#c04aff', 'plain', 0, 0, q * .5); b.box(q * .2, .12, 0, .1, .28, .1, '#1a0a30'); }
            l.box(0, .38, .47, .34, .09, .05, '#ffffff');
          });
        },
        pose(F, g, t) { g.rotation.z = Math.sin(t * 8) * .25; g.scale.y = 1 + Math.sin(t * 13) * .12; }
      },
      name: 'Maestro Mantis', title: 'Conductor of the Cloudorchestra', color: '#ff7ad0', radius: 2.4, height: 9, pips: 5,
      at: [0, PY, MZ], keys: ['st', 'stT', 'round', 'prog', 'miss', 'claw', 'rot', 'last', 'hitN', 'atk', 'kind', 'ax', 'az'],
      map, build, host, view, death, weak, hud,
      init(F) { Object.assign(F.S, { st: 0, stT: -.5, round: 1, rot: 0, turn: 0 }); },
      cheer: ['A SPLENDID BAR!', 'SHE IS WEEPING!', 'THE CROWD GOES WILD!', 'ONE LAST PHRASE!'], finish: 'STANDING OVATION!',
      pipAt: F => [0, .85, -9.1],
      cam: { dist: 14.5, pitch: .54, lift: 3.9 },
      shot: { near: 13, far: 24, look: () => [0, 5.5, -9] }
    });
  })();

  /* =====================================================================
     4. SIR BLOAT, pufferfish knight of the pie barge
     ===================================================================== */
  const bloat = (() => {
    const SPIRES = [[-8, -4.2], [8, -4.2], [-8, 7.6], [8, 7.6]], HOME = [0, -4], MID = [0, 2];
    // half way through the barge breaks into three rafts: the outer two drift apart and bob, then clap back
    const SEAM = 2.8, APART = 1.7, RAFTS = [[-6.9, 8.2], [0, 5.6], [6.9, 8.2]];
    // [raft, dx, dz, w, d]: rails keep goblins in at the outer edges, so only the seams are open water
    const RAILS = [[0, -4.1, 0, .3, 18], [2, 4.1, 0, .3, 18], ...[0, 1, 2].flatMap(i => [[i, 0, -9, RAFTS[i][1], .3], [i, 0, 9, RAFTS[i][1], .3]])];
    const SKIN = '#ffb03a', SKIN_D = '#e07a1c', BELLY = '#fff0c8', STEEL = '#b8c4e0', STEEL_D = '#6a7496', PLUME = '#e0305a', CRUST = '#e8a048', CRUST_D = '#b86c28', CHERRY = '#d0204a', TIN = '#c8d0e8';
    const code = (x, z) => Math.round((clamp(x, -19, 19) + 20) * 10) * 401 + Math.round((clamp(z, -19, 19) + 20) * 10) + 1;
    const spot = c => { const v = Math.round(c) - 1; return [Math.floor(v / 401) / 10 - 20, (v % 401) / 10 - 20]; };

    function map() {
      return {
        name: 'The Pie Barge', line: 'He challenges you to single combat. He brought dessert.',
        theme: { sky: ['#40489a', '#ffb27a'], fog: [40, 125], sun: '#ffd8a0', light: [1, .93, .86], air: ['#ffd890', '#ff9a8a'], abyss: { type: 'water', colors: ['#1d5670', '#2c8a92', '#ffc890'] } },
        floorY: -7,
        palette: { top: '#a87048', side: '#70442c', under: '#48281c', trim: '#f0c068', pattern: 'wood' },
        pieces: [
          { k: 'deck', id: 'hull', x: 0, y: 0, z: 2, w: 22, d: 18, thick: .9, look: 'plank', dynamic: true },
          ...RAFTS.map(([x, w], i) => ({ k: 'deck', id: 'raft' + i, x, y: -.01, z: 2, w: w - .02, d: 18, thick: .9, hide: true, dynamic: true, on: false, open: true })),
          ...RAILS.map(([i, dx, dz, w, d], k) => ({ k: 'block', id: 'rail' + k, x: RAFTS[i][0] + dx, z: 2 + dz, w, d, y0: -.3, y1: .9, hide: true, dynamic: true, on: false })),
          ...SPIRES.map(([x, z]) => ({ k: 'column', x, z, r: .75, y0: -.3, y1: 3.4, hide: true }))
        ],
        start: [0, 0, 7], checkpoints: [[0, 0, 7]], marks: { start: [0, 0, 7], boss: [HOME[0], 0, HOME[1]] }, zones: [],
        art(a) {
          // the prow: a great carved fish curling up at the north end
          for (let i = 0; i < 7; i++) { a.box(0, -2.6 + i * .2, -8.3 - i * .55, 8 - i * 1.1, 1.2, .8, i % 2 ? '#8a5434' : '#74442a', 'wood'); a.box(0, -2 + i * .2, -8.3 - i * .55, 8.2 - i * 1.1, .2, .85, '#f0c068', 'metal'); }
          // gunwales outside the deck, with posts and strings of lanterns
          for (const s of [-1, 1]) {
            a.box(s * 11.35, .3, 2, .34, .2, 18.4, '#f0c068', 'metal');
            for (let z = -6.6; z <= 11; z += 1.5) a.box(s * 11.35, -.15, z, .24, .8, .24, '#8a5434', 'wood');
            for (const z of [-7, 2, 11]) { a.box(s * 11.55, 1.1, z, .34, 3, .34, '#70442c', 'wood'); a.box(s * 11.55, 2.7, z, .6, .18, .6, '#f0c068', 'metal'); }
            for (let i = 1; i < 14; i++) { if (i === 7) continue; const z = -7 + i * 18 / 14, y = 2.5 - Math.sin((i % 7) / 7 * Math.PI) * .8; a.box(s * 11.55, y + .14, z, .06, .06, 1.3, '#48281c'); a.glow(s * 11.55, y - .14, z, .3, .4, .3, ['#ffd878', '#ff8a8a', '#8ae8d0'][i % 3]); }
            // side pontoons with brick pie ovens and racks of cooling pies
            a.box(s * 14.6, -1.5, -1, 4.4, 1.6, 7, '#74442a', 'wood'); a.box(s * 14.6, -.66, -1, 4.6, .16, 7.2, '#f0c068', 'metal');
            blob(a, s * 14.8, .6, -2.4, 1.7, 1.4, 1.7, '#a84a38', 'brick', 5); a.box(s * 14.8, 2.4, -2.4, .8, 1.6, .8, '#7a3428', 'brick'); a.glow(s * 13.2, .3, -2.4, .14, .9, 1.1, '#ffb040'); a.fire(s * 13.6, -.2, -2.4, ['#ffd23d', '#ff7a1f'], .7); a.smoke(s * 14.8, 3.4, -2.4, ['#fff0e0', '#d8c8d8'], 1.6);
            for (let k = 0; k < 3; k++) { a.box(s * 14.6, -.5 + k * .8, 1.2, 2.6, .12, 1.6, '#70442c', 'wood'); for (const x of [-.75, .75]) { a.box(s * 14.6 + x, -.3 + k * .8, 1.2, 1.05, .24, 1.05, TIN, 'metal'); a.box(s * 14.6 + x, -.12 + k * .8, 1.2, .86, .16, .86, CRUST, 'sand'); a.box(s * 14.6 + x, -.02 + k * .8, 1.2, .4, .08, .4, CHERRY); } }
            for (const z of [.4, 2]) for (const x of [-1.3, 1.3]) a.box(s * 14.6 + x, .4, z, .14, 2, .14, '#70442c', 'wood');
          }
          // coral spires rising through the deck
          SPIRES.forEach(([x, z], k) => {
            const cs = k % 2 ? ['#2ab8b0', '#1c8a92'] : ['#e8689a', '#b84478'];
            for (let i = 0; i < 6; i++) a.box(x + Math.sin(i * 1.7 + k) * .14, .35 + i * .66, z + Math.cos(i * 1.3 + k) * .14, 1.45 - i * .19, .72, 1.45 - i * .19, cs[i % 2], 'stone', 0, i * .6 + k, 0);
            for (let i = 0; i < 4; i++) { const t = i * 1.57 + k; a.box(x + Math.sin(t) * .8, 1 + i * .55, z + Math.cos(t) * .8, .2, .9, .2, cs[0], 'stone', Math.cos(t) * .7, 0, -Math.sin(t) * .7); a.glow(x + Math.sin(t) * 1.12, 1.45 + i * .55, z + Math.cos(t) * 1.12, .24, .24, .24, '#fff0c0'); }
            a.glow(x, 4.5, z, .3, .7, .3, '#ffffff', 0, .785, 0);
            ringBoxes(10, .98, (px, pz, t) => a.box(x + px, .03, z + pz, .5, .05, .26, '#f0c068', 'metal', 0, t, 0));
          });
          // banks with lantern towns, a great bridge ahead, the setting sun
          const R = seeded(44);
          for (const s of [-1, 1]) for (let i = 0; i < 11; i++) {
            const x = s * (33 + R() * 10), z = -46 + i * 7, h = 3 + R() * 6;
            a.far(x, -7 + h / 2, z, 5 + R() * 3, h, 6, i % 2 ? '#5a3a68' : '#4a3060', 'brick'); for (let k = 0; k < 3; k++) a.far(x, -7 + h + .4 + k * .7, z, 6.4 - k * 1.8, .7, 6.8 - k * 1.8, '#c8506a', 'roof');
            for (let k = 0; k < 3; k++) a.glow(x - s * 3.6, -5.5 + R() * h * .7, z - 2 + k * 2, .14, .8, .6, '#ffd878');
            a.far(x - s * 4, -6.8, z, 2.6, .9, 7, '#3a5a4a', 'leaf');
          }
          for (let i = -12; i <= 12; i++) { const x = i * 3.1, y = 4 - (i * i) * .045; a.far(x, y, -50, 3.2, 1.2, 3, '#7a4a78', 'brick'); a.far(x, y + .9, -49, 3.2, .4, .4, '#f0c068'); if (i % 4 === 0) { a.far(x, (y - 7) / 2, -50, 2, y + 7, 2.4, '#5a3a68', 'brick'); a.glow(x, y + 1.7, -49, .5, .7, .5, '#ffd878'); } }
          a.glow(0, 9, -58, 11, 11, .4, '#ffd070').glow(0, 9, -57.8, 13, 7, .3, '#ffb060').glow(0, 9, -57.9, 7, 13, .3, '#ffb060');
          a.sparkle(0, 3, 2, 13, ['#ffd890', '#ffffff', '#ff9a8a'], 3, .3);
        }
      };
    }

    function pie(F, s = 1, see = false) {
      return model(F.root, (b, l) => {
        b.box(0, .14 * s, 0, 1.3 * s, .28 * s, 1.0 * s, TIN, 'metal'); b.box(0, .14 * s, 0, 1.0 * s, .28 * s, 1.3 * s, TIN, 'metal');
        b.box(0, .34 * s, 0, 1.2 * s, .2 * s, .9 * s, CRUST, 'sand'); b.box(0, .34 * s, 0, .9 * s, .2 * s, 1.2 * s, CRUST, 'sand');
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.box(Math.sin(a) * .58 * s, .46 * s, Math.cos(a) * .58 * s, .3 * s, .16 * s, .22 * s, CRUST_D, 'sand', 0, a); }
        l.box(0, .47 * s, 0, .66 * s, .08 * s, .66 * s, CHERRY, 'plain', 0, .785);
        for (const k of [-1, 1]) { b.box(k * .2 * s, .52 * s, 0, .1 * s, .06 * s, .9 * s, CRUST, 'sand'); b.box(0, .55 * s, k * .2 * s, .9 * s, .06 * s, .1 * s, CRUST, 'sand'); }
        blob(l, 0, .7 * s, 0, .2 * s, .2 * s, .2 * s, '#ff4a6a', 'plain', 3);
      }, { see });
    }

    function build(F) {
      const P = F.P = {};
      const ghost = (parent, make, o = {}) => model(parent, make, { ...o, see: true });
      P.hull = group(F.root);
      model(P.hull, (b, l) => {
          // the hull, riding low in the river, with brass bands and portholes
          for (const [w, d, y, h, c] of [[23, 19, -2, 2.2, '#8a5434'], [22, 18, -4, 2, '#74442a'], [20, 16, -5.8, 1.8, '#5e3622'], [17, 13.4, -7.4, 1.6, '#48281c']]) { b.box(0, y, 2, w, h, d, c, 'wood'); b.box(0, y + h / 2 - .08, 2, w + .3, .22, d + .3, '#f0c068', 'metal'); }
          for (let x = -9; x <= 9; x += 3) for (const [z, s] of [[11.55, 1], [-7.55, -1]]) { b.box(x, -2, z, .9, .9, .1, '#f0c068', 'metal'); l.box(x, -2, z + s * .06, .5, .5, .06, '#ffe0a0'); }
          // a pie painted in the middle of the deck
          for (const [r, n, c] of [[3.4, 36, '#f0c068'], [2.9, 30, '#c88848']]) ringBoxes(n, r, (x, z, t) => b.box(MID[0] + x, .008, MID[1] + z, TAU * r / n * .9, .012, .2, c, 'wood', 0, t, 0));
      }, { shadow: false });
      P.rafts = RAFTS.map(([x, w], i) => {
        const g = group(F.root, x, 0, 2);
        model(g, (b, l) => {
          b.box(0, -.47, 0, w - .06, .9, 17.96, '#a87048', 'wood'); b.box(0, -1.2, 0, w - .7, .7, 16.6, '#70442c', 'wood');
          for (let k = 0; k < 12; k++) b.box(0, -.008, -8.2 + k * 1.5, w - .1, .02, .14, '#70442c', 'wood');
          for (const s of [-1, 1]) { b.box(s * (w / 2 - .14), .004, 0, .24, .02, 17.9, '#f0c068', 'metal'); for (let k = 0; k < 4; k++) l.box(s * (w / 2 - .14), .05, -7 + k * 4.7, .22, .1, .22, '#ffd878'); }
          for (const [r, dx, dz, rw, rd] of RAILS) if (r === i) {
            b.box(dx, .5, dz, rw > 1 ? rw - .1 : .14, .12, rd > 1 ? rd - .1 : .14, '#f0c068', 'metal');
            for (let n = 0, many = rd > 1 ? 13 : 5; n < many; n++) { const u = (n + .5) / many - .5; b.box(dx + (rw > 1 ? u * rw : 0), .25, dz + (rd > 1 ? u * rd : 0), .14, .5, .14, '#8a5434', 'wood'); }
          }
        });
        g.visible = false; return g;
      });
      const body = P.body = group(F.root);             // position is the middle of the fish
      const ball = P.ball = group(body);
      P.skin = ghost(ball, b => {
        blob(b, 0, 0, 0, 2.4, 2.3, 2.3, SKIN, 'scale', 11);
        blob(b, 0, -.75, .3, 2.25, 1.6, 2.15, BELLY, 'plain', 7);
        for (const [x, y, z, s] of [[-1.4, 1.5, 1.0, .5], [1.5, 1.1, -1.3, .6], [-1.7, .5, -1.3, .5], [.4, 2.05, -.9, .46], [1.9, .3, .9, .36]]) blob(b, x, y, z, s, s * .7, s, SKIN_D, 'scale', 3);
      });
      // spikes on a sphere, each pointing outward
      P.spikes = group(ball);
      ghost(P.spikes, (b, l) => {
        const n = 46;
        for (let i = 0; i < n; i++) {
          const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), t = i * 2.39996, x = Math.sin(t) * r, z = Math.cos(t) * r;
          if (z > .55 && y > -.55 && y < .75) continue;           // leave his face clear
          if (y > .8) continue;                                    // and room for the helm
          const rx = Math.acos(y), ry = Math.atan2(x, z);
          b.box(x * 2.42, y * 2.32, z * 2.32, .34, .5, .34, y < -.2 ? '#fff6d8' : '#ffd878', 'bone', rx, ry, 0);
          b.box(x * 2.82, y * 2.7, z * 2.7, .16, .48, .16, SKIN_D, 'bone', rx, ry, 0);
        }
      });
      // eyes, brows, lips, moustache
      P.eyes = [-1, 1].map(s => {
        const e = group(ball, s * .95, .72, 2.06);
        ghost(e, (b, l) => { blob(l, 0, 0, 0, .66, .7, .4, '#ffffff', 'plain', 5); }, { shadow: false });
        const pupil = ghost(e, (b, l) => { l.box(0, 0, .42, .34, .42, .08, '#201030'); l.box(.08, .1, .47, .12, .12, .04, '#ffffff'); }, { shadow: false });
        const x = ghost(e, (b, l) => { for (const r of [-1, 1]) l.box(0, 0, .46, .8, .17, .06, '#201030', 'plain', 0, 0, r * .785); }, { shadow: false });
        x.visible = false;
        const brow = ghost(e, b => b.box(0, 0, 0, 1.2, .26, .36, '#8a3a10', 'fur'), { x: 0, y: .82, z: .24 });
        return { e, pupil, x, brow, s };
      });
      P.lipTop = ghost(ball, b => { blob(b, 0, 0, 0, .9, .26, .42, '#e8506a', 'plain', 3); }, { x: 0, y: -.32, z: 2.26 });
      P.lipBot = ghost(ball, b => { blob(b, 0, 0, 0, .8, .26, .4, '#c83856', 'plain', 3); }, { x: 0, y: -.78, z: 2.22 });
      P.maw = ghost(ball, (b, l) => { l.box(0, 0, 0, 1.4, .9, .1, '#5a0c2a'); l.box(0, -.22, .08, .8, .34, .06, '#ff6a8a'); for (const s of [-1, 1]) l.box(s * .34, .32, .1, .3, .26, .06, '#ffffff'); }, { x: 0, y: -.55, z: 2.16 });
      P.stache = ghost(ball, b => { for (const s of [-1, 1]) { b.box(s * .7, 0, 0, 1.0, .34, .34, '#8a3a10', 'fur', 0, 0, -s * .2); b.box(s * 1.35, -.18, -.06, .6, .24, .24, '#8a3a10', 'fur', 0, 0, -s * .55); b.box(s * 1.68, .12, -.12, .2, .56, .2, '#8a3a10', 'fur', 0, 0, -s * .25); } }, { x: 0, y: .02, z: 2.4 });
      // a great helm with a plume
      const helm = P.helm = group(ball, 0, 1.95, .1);
      ghost(helm, (b, l) => {
        b.box(0, .2, 0, 3.0, .7, 2.6, STEEL, 'metal'); b.box(0, .66, -.05, 2.5, .5, 2.2, STEEL, 'metal'); b.box(0, 1.02, -.1, 1.8, .34, 1.6, STEEL_D, 'metal');
        b.box(0, -.14, 0, 3.15, .24, 2.75, '#ffc83d', 'metal'); b.box(0, .5, 0, .3, 1.3, 2.3, '#ffc83d', 'metal');
        for (const x of [-1.1, -.55, .55, 1.1]) b.box(x, .14, 1.33, .2, .36, .06, '#20182c');
        for (let i = 0; i < 9; i++) { const u = i / 8; b.box(Math.sin(i * .8) * .08, 1.3 + Math.sin(u * 2.7) * 1.5, -.2 - u * 2.1, .44 + Math.sin(u * 3) * .34, .5, .55, i % 2 ? PLUME : '#ff6a8a', 'cloth', -u * 1.2); }
        l.box(0, .5, 1.2, .46, .46, .1, '#5ad8ff', 'plain', 0, 0, .785);
      });
      // fins with gauntlets, a lance in one, a pie tin shield in the other
      P.fins = [-1, 1].map(s => {
        const fin = group(ball, s * 2.25, -.1, .5);
        ghost(fin, b => {
          for (let i = 0; i < 3; i++) b.box(s * (.35 + i * .34), .34 - i * .34, -.2, .9 - i * .1, .3, .18, i % 2 ? SKIN : SKIN_D, 'scale', 0, 0, -s * .5);
          blob(b, s * .5, -.1, .3, .52, .48, .52, STEEL, 'metal', 3); b.box(s * .5, -.1, .3, .7, .2, .7, '#ffc83d', 'metal');
        });
        const held = group(fin, s * .55, -.15, .7);
        ghost(held, (b, l) => {
          if (s > 0) { for (let i = 0; i < 9; i++) { const w = .42 - i * .04; b.box(0, 0, .3 + i * .42, w, w, .46, i % 2 ? PLUME : BELLY, 'wood'); } b.box(0, 0, .2, .9, .9, .16, '#ffc83d', 'metal'); b.box(0, 0, -.35, .2, .2, .9, '#8a5434', 'wood'); l.box(0, 0, 4.15, .12, .12, .4, '#ffffff'); }
          else { b.box(0, 0, .2, 1.7, 1.2, .2, TIN, 'metal'); b.box(0, 0, .2, 1.2, 1.7, .2, TIN, 'metal'); l.box(0, 0, .33, .8, .8, .06, CHERRY, 'plain', 0, 0, .785); l.box(0, 0, .37, .34, .34, .05, '#ffd878', 'plain', 0, 0, .785); }
        });
        return { s, fin, held };
      });
      P.tail = group(ball, 0, .2, -2.3);
      ghost(P.tail, b => { b.box(0, 0, -.4, .7, .7, .9, SKIN_D, 'scale'); for (const [y, rx] of [[.6, .6], [-.6, -.6], [0, 0]]) b.box(0, y, -1.15, .2, .7, 1.0, y ? '#ffd878' : SKIN, 'scale', rx); });
      // STAGE TWO, the war-crab: six armoured legs, two great pincers, horns on the helm
      P.legs = [-1, 1].flatMap(q => [0, 1, 2].map(k => {
        const g = group(ball, q * 1.7, -1.1, 1.2 - k * 1.3);
        ghost(g, (b, l) => {
          for (let i = 0; i < 3; i++) b.box(q * (.45 + i * .55), .1 + i * .18, 0, .7, .46, .5, i % 2 ? SKIN_D : STEEL_D, 'metal', 0, 0, q * .32);
          blob(b, q * 2.0, .55, 0, .38, .38, .38, '#ffc83d', 'metal', 3);
          for (let i = 0; i < 5; i++) b.box(q * (2.1 + i * .17), .25 - i * .43, 0, .46 - i * .07, .52, .42 - i * .06, i % 2 ? STEEL : STEEL_D, 'metal', 0, 0, q * .36);
          l.box(q * 2.96, -1.82, 0, .14, .3, .14, '#ffffff', 'plain', 0, 0, q * .3);
        });
        g.visible = false; return { g, q, k };
      }));
      P.pincers = [-1, 1].map(q => {
        const g = group(ball, q * 2.5, -.5, 1.2);
        ghost(g, b => { for (let i = 0; i < 3; i++) b.box(q * (.1 + i * .34), -i * .04, i * .5, .62, .62, .66, i % 2 ? SKIN_D : SKIN, 'scale', 0, q * .6); });
        const jaws = [-1, 1].map(u => { const j = group(g, q * 1.0, -.1, 1.5); ghost(j, (b, l) => { for (let i = 0; i < 4; i++) { b.box(q * .06 * i, u * (.34 + Math.sin(i * .9) * .34), i * .42, .9 - i * .17, .5 - i * .07, .5, i % 2 ? STEEL : PLUME, 'metal', -u * (.4 - i * .28)); l.box(q * .06 * i, u * (.06 + Math.sin(i * .9) * .2), i * .42 + .1, .16, .22, .16, '#ffffff'); } }); return { j, u }; });
        g.visible = false; return { g, q, jaws };
      });
      P.horns = group(helm, 0, .8, 0);
      ghost(P.horns, (b, l) => { for (const q of [-1, 1]) { for (let i = 0; i < 6; i++) b.box(q * (1.3 + i * .34), .1 + i * i * .075, 0, .5 - i * .06, .42, .46 - i * .055, i % 2 ? '#fff6d8' : '#ffc83d', i % 2 ? 'bone' : 'metal', 0, 0, q * i * .16); l.box(q * 3.05, 2.05, 0, .24, .34, .24, '#ff3a6a', 'plain', .785, .785); } });
      P.horns.visible = false;
      // STAGE THREE, inside out: red raw insides, a belt of teeth, a gullet you could row into, eyes out on stalks
      P.inside = ghost(ball, (b, l) => {
        blob(b, 0, 0, 0, 2.15, 2.05, 2.0, '#a81e4a', 'scale', 9);
        for (const [x, y, z, w] of [[-1.5, 1.2, .8, .7], [1.6, .9, -1.0, .8], [-1.6, -.6, -1.1, .75], [.5, -1.5, .9, .65], [.2, 1.8, -.7, .6], [1.7, -.8, .8, .6]]) blob(b, x, y, z, w, w * .8, w, '#e0486a', 'scale', 3);
        for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, x = Math.sin(a) * 2.15, y = Math.cos(a) * 2.05; if (y < -1.7) continue; b.box(x * 1.08, y * 1.08, .5, .3, 1.0, .3, '#fff6e0', 'bone', 0, 0, -a); b.box(x * 1.22, y * 1.22, .5, .15, .6, .15, '#ffd878', 'bone', 0, 0, -a); }
        for (let i = 0; i < 26; i++) { const u = 1 - (i + .5) / 26 * 2, r = Math.sqrt(1 - u * u), a = i * 2.4; if (Math.cos(a) * r > .1) continue; const x = Math.sin(a) * r, z = Math.cos(a) * r; b.box(x * 2.3, u * 2.2, z * 2.2, .24, 1.2, .24, STEEL_D, 'metal', Math.acos(u), Math.atan2(x, z), 0); l.box(x * 2.95, u * 2.8, z * 2.75, .2, .2, .2, '#ff8a5a'); }
        l.box(0, -.7, 2.04, 2.3, 1.3, .12, '#38041c'); for (let i = -4; i <= 4; i++) { l.box(i * .27, -.14 - Math.abs(i) * .03, 2.14, .2, .34, .1, '#ffffff'); l.box(i * .27, -1.25 + Math.abs(i) * .03, 2.14, .2, .3, .1, '#ffffff'); }
      });
      P.inside.visible = false;
      P.stalks = P.eyes.map(e => { const g = group(ball, e.s * .95, .72, 1.6); ghost(g, b => { for (let i = 0; i < 6; i++) b.box(0, 0, .09 + i * .18, .42 - i * .025, .42 - i * .025, .24, i % 2 ? '#e0486a' : '#a81e4a', 'scale'); }); g.visible = false; return g; });
      P.stars = Array.from({ length: 4 }, () => model(F.root, (b, l) => { l.box(0, 0, 0, .5, .14, .14, '#fff27a'); l.box(0, 0, 0, .14, .5, .14, '#fff27a'); l.box(0, 0, 0, .26, .26, .15, '#fff27a', 'plain', 0, 0, .785); }, { shadow: false }));
      P.shadow = F.cue('#ffb03a', 2.4);
      P.arrow = group(F.root, MID[0], .1, MID[1]);
      model(P.arrow, (b, l) => { l.box(0, 0, .8, .66, .05, 2.6, '#8affd0'); for (const s of [-1, 1]) l.box(s * .66, .004, 2.05, .6, .05, 1.9, '#8affd0', 'plain', 0, -s * .75); }, { shadow: false });
      P.arrow.visible = false;
      P.spireRings = SPIRES.map(([x, z]) => { const g = F.cue('#8affd0', 2); g.position.set(x, .09, z); return g; });
      // pies: landed ones, the one in the air and the one going back
      P.pies = Array.from({ length: 4 }, () => { const g = pie(F); g.visible = false; const ring = F.cue('#ffe66a', 1.25); return { g, ring, born: 0 }; });
      P.thrown = pie(F, 1.25, true); P.sent = pie(F, 1.15, true); P.thrown.visible = P.sent.visible = false;
      P.rainPies = Array.from({ length: 8 }, () => { const g = pie(F, 1.1); g.visible = false; return g; });
    }

    const phaseOf = F => F.S.pips >= 4 ? 1 : F.S.pips >= 2 ? 2 : 3;
    const piesNeed = F => 4 + Math.floor((F.players() - 1) / 2) - (F.S.ez ? 1 : 0);
    const STALE = 6.5;                              // a pie left lying grows legs
    const hitsNeed = F => 3 + Math.floor((F.players() - 1) / 2);
    // how far the rafts stand apart, and how high each side rides
    function river(F) {
      if (F.dead || phaseOf(F) < 2) return { split: false, open: 0, tip: 0 };
      const age = F.since('split', true), u = F.S.t % 9, k = ease((age - 2.4) / 1.5);
      const open = k * (u < 3 ? 0 : u < 4 ? ease(u - 3) : u < 8 ? 1 : 1 - ease(u - 8));
      return { split: age > 2, open: open * APART, tip: open * Math.sin(F.S.t * 1.9) * (phaseOf(F) === 3 ? .55 : .38) };
    }
    // pies are remembered where they lay on the closed deck, and ride along with their raft
    const rideX = (R, x) => x < -SEAM ? x - R.open : x > SEAM ? x + R.open : x;
    const homeX = (R, x) => x < -SEAM - R.open / 2 ? x + R.open : x > SEAM + R.open / 2 ? x - R.open : x;
    const deckY = (R, x) => x < -SEAM - R.open / 2 ? R.tip : x > SEAM + R.open / 2 ? -R.tip : 0;
    const SIZE = F => 1 + Math.min(1, F.S.swell / piesNeed(F)) * .34;

    const moves = {
      lance: { dur: 3.4, at: F => { const [x, z] = spot(F.S.pos), [ax, az] = spot(F.S.aim), d = angle(ax - x, az - z); return (phaseOf(F) === 3 ? [-.3, .3] : [0]).map(a => [.05, { x: r1(x), z: r1(z), dir: r2(d + a), len: 15, width: 3.4, time: 1.25, color: '#ff5a7a', dmg: 19, knock: 14 }]); } },
      spines: { dur: 3, at: () => [] },
      // the pincers: left, right, then both together down the middle
      snip: { dur: 3.6, at: F => { const [x, z] = spot(F.S.pos), [ax, az] = spot(F.S.aim), d = angle(ax - x, az - z); return [[.05, -.42], [.6, .42], [1.3, 0]].map(([t, a]) => [t, { x: r1(x), z: r1(z), dir: r2(d + a), len: 14, width: 2.6, time: 1.05, color: '#ff8a3a', dmg: 16, knock: 11 }]); } },
      // inside out, he bowls himself the length of the deck, twice
      roll: { dur: 4.2, at: F => { const [x, z] = spot(F.S.pos), [ax, az] = spot(F.S.aim), d = angle(ax - x, az - z); return [[.1, { x: r1(x), z: r1(z), dir: r2(d), len: 18, width: 4.2, time: 1.3, color: '#ff3a6a', dmg: 21, knock: 15 }], [1.75, { x: -9, z: r1(az), dir: r2(Math.PI / 2), len: 18, width: 3.2, time: 1.15, color: '#ff3a6a', dmg: 17, knock: 12 }]]; } },
      bounce: { dur: 3, at: F => { const [x, z] = spot(F.S.pos), o = { x: r1(x), z: r1(z), color: '#ffb03a', fx: 'wave', dmg: 14, knock: 11, tag: ['balloon', 3] }; return [[.1, { ...o, r: 7.5, width: 3.4, time: 1.15 }], [1.05, { ...o, r: 13, width: 9, time: 1.1 }]]; } }
    };

    function host(F, dt) {
      const S = F.S, ph = phaseOf(F), alive = F.alive(), need = piesNeed(F);
      S.stT += dt;
      let [x, z] = spot(S.pos);
      const R = river(F);
      // the skating pie comes to rest; resting pies go stale
      if (S.thr) {
        S.thrT += dt;
        if (S.thrT >= 1.15) {
          let k = [0, 1, 2, 3].find(i => !S['p' + i]);
          if (k === undefined) k = F.bornAt.indexOf(Math.min(...F.bornAt));
          S['p' + k] = S.thr; F.bornAt[k] = S.t; S.thr = 0;
        }
      }
      for (let i = 0; i < 4; i++) {
        if (!S['p' + i]) continue;
        if (S.t - F.bornAt[i] > STALE) { const [cx, pz] = spot(S['p' + i]); S['p' + i] = 0; F.summon(1, rideX(R, cx), pz); continue; }
        const [cx, pz] = spot(S['p' + i]), px = rideX(R, cx);
        if (S.st === 0 && !S.ret && F.struck(px, deckY(R, px), pz, .8, 1.7).length) { S.ret = S['p' + i]; S.retT = 0; S['p' + i] = 0; }
      }
      if (S.ret) { S.retT += dt; if (S.retT >= .7) { S.ret = 0; S.swell++; } }
      if (S.st === 0) {
        // duelling distance: he sidles about at the north end
        if (S.mv === 0) {
          const near = F.nearest(x, z), goal = near ? clamp(near.x * .6, -5, 5) : 0;
          x += clamp(goal - x, -1.6 * dt, 1.6 * dt); z += clamp(HOME[1] - z, -3 * dt, 3 * dt);
          S.gap += dt; S.pieT += dt;
          if (ph > 1 && S.mo <= 0 && (F.crabT = (F.crabT ?? 5) - dt) <= 0) { F.crabT = ph === 2 ? 10 : 8; F.summon(ph - 1, S.kind % 2 ? 8 : -8, 6); }
          if (S.pieT > (ph === 1 ? 1.7 : ph === 2 ? 1.35 : 1.1) && !S.thr && alive.length && S.swell < need) {
            S.pieT = 0; S.turn++;
            const p = alive[S.turn % alive.length];
            const tx = clamp(p.x + Math.sin(S.turn * 2.1) * 1.6, -9, 9), tz = clamp(p.z + Math.cos(S.turn * 1.7) * 1.6, -1, 9);
            const clearOf = SPIRES.every(s => hyp(s[0] - tx, s[1] - tz) > 1.8);
            const wx = clearOf ? tx : tx * .7, d = angle(wx - x, tz - z - 1.6);
            S.thr = code(homeX(R, wx), tz); S.thrT = 0;
            F.warn({ x: r1(x), z: r1(z + 1.6), dir: r2(d), len: r1(hyp(wx - x, tz - z - 1.6) + .8), width: 1.6, time: 1.15, color: '#ff5a7a', dmg: 13, knock: 7 });
          }
          if (S.gap > (ph === 1 ? 3 : ph === 2 ? 2 : 1.4) && alive.length) {
            S.gap = 0; S.kind++;
            const key = ph === 1 ? 'lance' : ph === 2 ? ['snip', 'spines', 'lance'][S.kind % 3] : ['roll', 'snip', 'bounce', 'spines'][S.kind % 4];
            const p = alive[S.kind % alive.length];
            S.pos = code(x, z); F.start(key, { aim: code(p.x, p.z) });
          }
        } else if (F.move() === 'spines' && S.mt > .9 && F.fanned !== S.seq) {
          F.fanned = S.seq;
          const [ax, az] = spot(S.aim), d = angle(ax - x, az - z);
          for (let i = -3; i <= 3; i++) F.bolt(x + Math.sin(d) * 2.4, 1, z + Math.cos(d) * 2.4, d + i * .24, 6.5, '#ffd878', 8, .3);
        }
        if (S.swell >= need && !S.ret) { S.st = 1; S.stT = 0; S.mv = 0; S.thr = 0; for (let i = 0; i < 4; i++) S['p' + i] = 0; F.vx = F.vz = 0; }
      } else if (S.st === 1) {
        // adrift: he goes where the barge leans
        let lx = 0, lz = 0;
        for (const q of alive) { lx += clamp((q.x - MID[0]) / 6, -1, 1); lz += clamp((q.z - MID[1]) / 4.5, -1, 1); }
        if (alive.length) { lx /= alive.length; lz /= alive.length; }
        const gust = ph > 1 ? Math.sin(S.t * 1.3) * (ph === 3 ? .7 : .48) : 0;
        F.vx = (F.vx ?? 0) + ((lx + gust) * 3.4 - (F.vx ?? 0)) * Math.min(1, dt * 1.6);
        F.vz = (F.vz ?? 0) + (lz * 3.4 - (F.vz ?? 0)) * Math.min(1, dt * 1.6);
        if (S.stT > 1) { x = clamp(x + F.vx * dt, -8.6, 8.6); z = clamp(z + F.vz * dt, -5, 8.4); }
        S.pieT += dt;                                 // while he floats he sheds spines all round
        if (S.stT > 1.2 && S.pieT > (ph === 1 ? 3 : 2.3)) { S.pieT = 0; S.turn++; for (let i = 0; i < 7; i++) F.bolt(x, 1, z, i / 7 * TAU + S.turn * .4, 5.5, '#ffd878', 10, .3); }
        const k = SPIRES.findIndex(s => hyp(s[0] - x, s[1] - z) < 2.2);
        if (S.stT > 1.4 && k >= 0) { S.st = 2; S.stT = 0; S.pin = k; S.swell = 0; }
        else if (S.stT > 16) { S.st = 3; S.stT = 0; S.swell = need - 2; }
      } else if (S.st === 2) {
        // stuck on the spire, sagging
        const s = SPIRES[S.pin % 10], tx = s[0] * .8, tz = s[1] + (s[1] < 0 ? .8 : -.8);
        x += (tx - x) * Math.min(1, dt * 5); z += (tz - z) * Math.min(1, dt * 5);
        // the count rides along with the spire number, so guests see it too
        if (F.hits) S.pin += 10;
        if (F.hits && Math.floor(S.pin / 10) >= hitsNeed(F)) { F.pip(1); S.st = 3; S.stT = 0; }
        else if (S.stT > 6.5) { S.st = 3; S.stT = 0; }
      } else {
        x += clamp(HOME[0] - x, -7 * dt, 7 * dt); z += clamp(HOME[1] - z, -7 * dt, 7 * dt);
        if (S.stT > 1.6) { S.st = 0; S.stT = 0; S.gap = 2; S.pieT = 0; if (ph > 1) S.kind = -1; F.warn({ x: HOME[0], z: HOME[1], r: 5, time: 1.1, color: '#ffb03a', fx: 'boom', dmg: 15, knock: 13 }); }
      }
      S.pos = code(x, z);
    }

    const stuckAt = S => { const s = SPIRES[S.pin % 10]; return [s[0] * .8, s[1] + (s[1] < 0 ? .8 : -.8)]; };
    const weak = F => { if (F.S.st !== 2 || F.S.stT < .7) return null; const [x, z] = stuckAt(F.S); return { x, y: deckY(river(F), x), z, r: 2, height: 3 }; };

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), mt = S.mt, ph = phaseOf(F), intro = F.b.intro, dead = F.dead;
      let [x, z] = spot(S.pos);
      P.at = P.at ?? [x, z];
      const k = dt ? Math.min(1, dt * 14) : 1;
      P.at[0] += (x - P.at[0]) * k; P.at[1] += (z - P.at[1]) * k; [x, z] = P.at;
      const rise = intro > 0 ? 1 - ease((3.4 - intro) / 2.4) : 0;
      // the deck: one barge, then three rafts
      const R = river(F), age = F.since('split', ph > 1 && !dead), split = R.split || (dead > 0 && ph > 1);
      F.floor('hull', { on: !R.split });
      P.hull.visible = !R.split && !(ph > 1 && !dead && age > 2);
      P.hull.position.y = ph > 1 && !dead && age < 2 ? Math.sin(t * 38) * .06 : 0;
      P.rafts.forEach((g, i) => {
        const x = RAFTS[i][0] + (i - 1) * R.open, ry = (i === 0 ? R.tip : i === 2 ? -R.tip : 0) - .01;
        F.floor('raft' + i, { on: split, x: r2(x), y: r2(ry) });
        g.visible = split && !dead; g.position.set(x, ry, 2);
      });
      RAILS.forEach(([i, dx, dz], k) => F.floor('rail' + k, { on: split && !dead, x: r2(RAFTS[i][0] + (i - 1) * R.open + dx), y: r2((i === 0 ? R.tip : i === 2 ? -R.tip : 0) + .9) }));
      if (dead) P.hull.visible = true;
      if (F.changed('break', R.split) && R.split) { F.shake(1); F.tone(200, 40, 1.2, 'sawtooth', .22); for (const s of [-SEAM, SEAM]) for (let k = 0; k < 8; k++) F.emit(s, .2, -6 + k * 2.3, ['#a87048', '#f0c068', '#bfe8ff'], { n: 12, speed: 6, up: 6, life: 1, size: .22 }); }
      let size = SIZE(F) * (1 + Math.sin(t * 2.3) * .02), y = 2.75 * size + Math.sin(t * 2) * .2, pitch = 0, roll = Math.sin(t * 1.3) * .05, yaw = 0, sag = 1;
      const full = S.st === 0 ? S.swell / piesNeed(F) : 0;
      if (S.st === 1) { const up = ease(S.stT / 1.1); size = lerp(1.34, 1.24, up); y += up * 2.8; roll = clamp(-(F.vx ?? Math.sin(t)) * .12, -.4, .4) + Math.sin(t * 3) * .08; pitch = Math.sin(t * 2.2) * .12; }
      if (S.st === 2) { const d = ease(S.stT / .6); size = lerp(1.3, .86, d); sag = 1 - d * .2 + Math.sin(S.stT * 14) * .07 * Math.exp(-S.stT); y = lerp(5, 1.9, d) + Math.abs(Math.sin(S.stT * 9)) * Math.exp(-S.stT * 2) * 1.5; roll = Math.sin(t * 4) * .14; pitch = -.18; yaw = (SPIRES[S.pin % 10][0] > 0 ? -.5 : .5); }
      if (S.st === 3) { const u = S.stT / 1.6; y += Math.abs(Math.sin(u * Math.PI * 2)) * 2.2; roll = u < 1 ? u * TAU : 0; size = lerp(.86, SIZE(F), ease(u)); }
      // lance charge and belly bounce
      let charge = 0;
      if (mv === 'lance' && !dead) {
        const [ax, az] = spot(S.aim), d = angle(ax - x, az - z);
        yaw = d * bump(mt, .1, 2.9, .5);
        charge = ramp(mt, 1.3, 1.65) * (1 - ramp(mt, 2.2, 3.2));
        x += Math.sin(d) * charge * 9.5; z += Math.cos(d) * charge * 9.5;
        pitch = bump(mt, .3, 1.4, .4) * -.3 + charge * .28; y -= charge * 1.1 + bump(mt, .2, 1.3, .5) * -.3;
      }
      if (mv === 'bounce' && !dead) y += Math.abs(Math.sin(clamp(mt / 2, 0, 1) * Math.PI * 2)) * 3.4;
      if (mv === 'spines' && !dead) { size *= 1 + bump(mt, .1, 1.5, .5) * .16; roll += Math.sin(t * 40) * .06 * bump(mt, .3, 1.1, .2); }
      // rolling: flat out down the marked lane, over and over
      if (mv === 'roll' && !dead) {
        const [ax, az] = spot(S.aim), d = angle(ax - x, az - z), go = ramp(mt, 1.3, 1.9) * (1 - ramp(mt, 2.4, 3.6));
        yaw = d; x += Math.sin(d) * go * 12; z += Math.cos(d) * go * 12; y -= go * .6; pitch = ramp(mt, 1.3, 2.4) * TAU * 3; charge = go;
      }
      y += rise * 16;
      const g2 = F.pop(2), g3 = F.pop(3);
      if (!dead) y += Math.max(0, g2) * .35;
      if (S.mo > 0 && !dead) { x += Math.sin(t * 55) * .2; yaw += Math.sin(t * 9) * .5; }
      if (S.st === 0 && !dead && F.me()) yaw += clamp(angle(F.me().x - x, F.me().z - z), -.5, .5) * (mv ? 0 : 1);
      if (dead) {
        if (dead < 1.2) { size = 1 + ramp(dead, 0, 1.2) * .7; y += ramp(dead, 0, 1.2) * 1.5; roll = Math.sin(dead * 40) * .12; }
        else {
          // the air goes out of him all at once
          const u = dead - 1.2, spin = u * 7;
          x += Math.sin(spin) * (3 + u * 3.2); z += Math.cos(spin * 1.3) * (2 + u * 1.5) - u * 2; y = 7 + Math.sin(u * 3) * 3 - Math.max(0, u - 1.8) ** 2 * 9; size = Math.max(.34, 1.7 - u * .8); roll = spin * 2; yaw = spin; pitch = Math.sin(spin) * .6;
          if (dead > 3.7) { x = 0; z = -9.6; y = -6.3 + ramp(dead, 3.7, 4.3) * 1.6 + Math.sin(t * 5) * .1; size = .36; roll = Math.sin(t * 9) * .2; yaw = 0; pitch = -.2; }
          else if (Math.random() < dt * 30) F.emit(x, y, z, ['#ffffff', '#fff0c8', '#ffd878'], { n: 6, speed: 3, up: 1, g: 1, life: .8, size: .24 });
        }
      }
      P.body.position.set(x, y, z); P.body.rotation.set(pitch, yaw, roll, 'YXZ'); P.body.scale.set(size * (2 - sag), size * sag, size * (2 - sag));
      // the war-crab and the inside-out knight
      const flung = dead > 1.2;
      P.legs.forEach(g => {
        g.g.visible = g2 > 0 && !flung; g.g.scale.setScalar(Math.max(.001, g2));
        const kick = S.st === 1 ? Math.sin(t * 19 + g.k * 2 + g.q) * .6 : Math.sin(t * 9 + g.k * 2.1 + (g.q > 0 ? Math.PI : 0)) * .16;
        g.g.rotation.z = g.q * kick + g.q * (S.st === 2 ? .7 : 0); g.g.rotation.y = Math.sin(t * 7 + g.k + g.q) * .18;
      });
      const snap = mv === 'snip' && !dead ? Math.abs(Math.sin(mt * 6)) : Math.max(0, Math.sin(t * 2.2)) * .4;
      P.pincers.forEach(c => { c.g.visible = g2 > 0 && !flung; c.g.scale.setScalar(Math.max(.001, g2 * (1 + g3 * .2))); c.g.rotation.y = c.q * (.25 - snap * .5); c.g.rotation.x = mv === 'snip' ? -.2 : Math.sin(t * 1.8 + c.q) * .15; c.jaws.forEach(j => j.j.rotation.x = -j.u * snap * .6); });
      P.fins.forEach(f => f.fin.scale.setScalar(Math.max(.001, 1 - .35 * F.form(2))));
      P.horns.visible = g2 > 0; P.horns.scale.setScalar(Math.max(.001, g2));
      const turned = F.form(3) > .45 && !flung;
      P.inside.visible = turned; P.skin.visible = !turned; P.spikes.visible = !turned; P.maw.visible = P.stache.visible = !turned;
      if (turned) P.inside.scale.setScalar(1 + Math.sin(t * 8) * .025 + (1 - F.form(3)) * .5);
      P.eyes.forEach((e, i) => {
        const out = Math.max(0, g3), px = e.s * (.95 + out * 1.0) + Math.sin(t * 3 + i * 2) * out * .3, py = .72 + out * 1.0 + Math.cos(t * 2.6 + i) * out * .25, pz = 2.06 + out * .75;
        e.e.position.set(px, py, pz);
        const st = P.stalks[i]; st.visible = out > .05;
        if (st.visible) span(st, e.s * .95, .72, 1.5, px, py, pz - .2);
      });
      P.shadow.visible = !dead && intro <= 0 && (S.st === 1 || charge > .05); P.shadow.position.set(x, .06 + deckY(R, x), z); P.shadow.scale.setScalar(2.4 + Math.sin(t * 8) * .1);
      // face
      const dizzy = S.st === 2 || dead > 1.2;
      const gulp = S.ret ? 1 : 0, open = gulp ? 1 : S.thr && S.thrT < .5 ? .8 : dead && dead < 1.2 ? 1 : S.st === 1 ? .4 + Math.sin(t * 6) * .2 : charge > .2 ? .8 : .12 + Math.max(0, Math.sin(t * 2.4)) * .1;
      P.lipTop.position.y = -.32 + open * .24; P.lipBot.position.y = -.78 - open * .3; P.maw.scale.y = .15 + open * 1.1;
      P.stache.rotation.z = Math.sin(t * 3) * .05; P.stache.position.y = .02 + open * .2;
      P.eyes.forEach(e => {
        e.x.visible = dizzy && S.st === 2; e.pupil.visible = !e.x.visible;
        e.pupil.position.set(S.st === 1 ? Math.sin(t * 7 + e.s) * .2 : 0, S.st === 1 ? Math.cos(t * 7) * .15 : 0, 0);
        e.e.scale.set(1 + full * .14, ((t % 3.6) < .12 ? .12 : 1) * (S.st === 1 ? 1.2 : 1), 1);
        e.brow.rotation.z = e.s * (S.st === 1 || S.st === 2 ? -.3 : ph === 3 || mv ? .42 : .2); e.brow.position.y = .82 + (S.st === 1 ? .2 : 0);
      });
      P.fins.forEach(f => {
        f.fin.rotation.z = f.s * (Math.sin(t * (S.st === 1 ? 16 : 5) + f.s) * (S.st === 1 ? .5 : .16)) - f.s * (S.st === 2 ? .7 : 0);
        f.held.rotation.set(S.st === 2 ? 1.2 : mv === 'lance' && f.s > 0 ? -pitch : Math.sin(t * 1.7) * .1, mv === 'lance' && f.s > 0 ? -.05 : f.s * .18, 0);
        f.held.visible = !(dead > 1.2);
      });
      P.tail.rotation.y = Math.sin(t * (S.st === 1 ? 12 : 4)) * .4;
      P.helm.rotation.z = S.st === 2 ? .3 : Math.sin(t * 2.6) * .03; P.helm.position.y = 1.95 + (S.st === 2 ? Math.abs(Math.sin(S.stT * 5)) * Math.exp(-S.stT) * 1.4 : 0);
      P.stars.forEach((g, i) => { g.visible = S.st === 2 && !dead; if (!g.visible) return; const a = t * 4 + i * 1.57; g.position.set(x + Math.sin(a) * 2.2, y + 2.9 + Math.sin(a * 2) * .2, z + Math.cos(a) * 1.4); g.rotation.z = a; });
      // the lean
      const adrift = S.st === 1 && !dead;
      P.arrow.visible = adrift;
      if (adrift) {
        let lx = 0, lz = 0; const list = F.alive();
        for (const q of list) { lx += clamp((q.x - MID[0]) / 6, -1, 1); lz += clamp((q.z - MID[1]) / 4.5, -1, 1); }
        const n = list.length || 1, m = hyp(lx / n, lz / n);
        P.arrow.rotation.y = angle(lx, lz); P.arrow.scale.set(.5 + m, 1, .5 + m); P.arrow.visible = m > .06;
        if (!F.vx && !F.host) F.vx = lx / n * 3.4;
      }
      P.spireRings.forEach((g, i) => {
        const hot = (adrift && hyp(SPIRES[i][0] - x, SPIRES[i][1] - z) < 9) || (S.st === 2 && S.pin % 10 === i);
        g.visible = adrift || (S.st === 2 && S.pin % 10 === i); g.scale.setScalar(2 + (hot ? Math.sin(t * 8) * .2 : 0)); g.userData.rim.material.opacity = hot ? 1 : .4;
      });
      if (!dead && intro <= 0) {
        if (ph === 3) ctx.push?.(Math.sin(t * 1.7) * .9, 0);
        if (adrift && Math.random() < dt * 14) F.emit(rand(-10, 10), rand(.5, 4), rand(-6, 10), ['#ffffff', '#ffd8b0'], { n: 2, speed: 1.6, up: 0, g: 0, life: .5, size: .1 });
      }
      // pies
      for (let i = 0; i < 4; i++) {
        const q = P.pies[i], c = dead ? 0 : S['p' + i];
        q.g.visible = !!c; q.ring.visible = !!c && S.st === 0;
        if (F.changed('pie' + i, c) && c) { const [cx, pz] = spot(c), px = rideX(R, cx); q.born = t; F.emit(px, .4, pz, [CHERRY, CRUST, '#fff0c8'], { n: 24, speed: 5, up: 3, life: .6, size: .18 }); F.tone(180, 70, .18, 'square', .11); }
        if (!c) continue;
        const [cx, pz] = spot(c), px = rideX(R, cx), squash = Math.max(0, .5 - (t - q.born)) * 1.2;
        q.g.position.set(px, deckY(R, px), pz); q.g.scale.set(1 + squash, 1 - squash, 1 + squash); q.g.rotation.y = i * 1.3;
        q.ring.position.set(px, .06 + deckY(R, px), pz); q.ring.scale.setScalar(1.25 + Math.sin(t * 7 + i) * .1);
        if (t - q.born > STALE - 2) { q.g.rotation.z = Math.sin(t * 34) * .16; q.ring.visible = Math.sin(t * 18) > 0; } else q.g.rotation.z = 0;
        if (Math.random() < dt * 3) F.emit(px, .9 + deckY(R, px), pz, ['#ffffff', '#ffe0c0'], { n: 1, speed: .2, up: 1.4, g: -.4, life: .9, size: .12 });
      }
      const mouth = () => [x + Math.sin(yaw) * 2.2 * size, y - .5 * size, z + Math.cos(yaw) * 2.2 * size];
      P.thrown.visible = !!S.thr && !dead;
      if (P.thrown.visible) {
        // it skates across the boards, spinning like a puck
        const [cx, pz] = spot(S.thr), px = rideX(R, cx), u = clamp(S.thrT / 1.15, 0, 1), k = u * u * (3 - 2 * u), qx = lerp(x, px, k);
        P.thrown.position.set(qx, deckY(R, qx) + .1, lerp(z + 1.6, pz, k)); P.thrown.rotation.set(0, u * TAU * 3, 0);
        if (F.changed('lob', S.thr)) F.tone(300, 700, .3, 'sine', .1);
        if (Math.random() < dt * 30) F.emit(qx, .2, lerp(z + 1.6, pz, k), ['#fff0c8', '#ffffff'], { n: 1, speed: 1, up: .5, life: .4, size: .12 });
      }
      P.sent.visible = !!S.ret && !dead;
      if (P.sent.visible) {
        const [cx, pz] = spot(S.ret), px = rideX(R, cx), u = clamp(S.retT / .7, 0, 1), to = mouth();
        P.sent.position.set(lerp(px, to[0], u), lerp(.4, to[1], u) + Math.sin(u * Math.PI) * 3, lerp(pz, to[2], u)); P.sent.rotation.set(-u * TAU, u * 4, 0);
        if (F.changed('ret', S.ret) && S.ret) { F.tone(500, 1100, .25, 'square', .12); F.float(px, 1.8, pz, 'RETURN!', '#ffe66a'); }
      }
      if (F.changed('swell', S.swell) && S.swell > 0 && S.st === 0 && !dead) {
        const m = mouth(); F.emit(m[0], m[1], m[2], [CHERRY, CRUST, '#ffffff'], { n: 30, speed: 6, up: 3, life: .7, size: .2 }); F.tone(120, 320, .4, 'sine', .2); F.float(x, y + 3, z, ['MMF!', 'OOF...', 'SO FULL!', 'BURP!'][(S.swell - 1) % 4], '#ffd878'); F.shake(.3);
      }
      // the rain of pies at the end
      P.rainPies.forEach((g, i) => { const u = dead - 2.2 - i * .16; g.visible = u > 0; if (!g.visible) return; const px = Math.sin(i * 2.4) * (3 + i % 5), pz = 2 + Math.cos(i * 1.9) * (2 + i % 4); g.position.set(px, Math.max(0, 11 - u * u * 14), pz); g.rotation.set(u < .88 ? u * 6 : 0, i, 0); });
      if (F.changed('st', S.st) && !dead) {
        if (S.st === 1) { F.say('Sir Bloat', 'I am... too... delicious-full! Put me DOWN!', '#ffc86a'); ctx.callout?.('HE FLOATS! LEAN THE BARGE!'); F.tone(200, 900, 1.2, 'sine', .2); F.shake(.3); }
        if (S.st === 2) { F.tone(1600, 100, .5, 'sawtooth', .2); F.shake(.6); F.emit(x, y, z, ['#ffffff', '#ffd878', CHERRY], { n: 80, speed: 9, up: 5, life: .9, size: .24 }); F.float(x, y + 2, z, 'POP!', '#ffffff'); F.say('Sir Bloat', 'My dignity! Impaled! Look away!', '#ffc86a'); }
        if (S.st === 3 && S.pips > 0) F.tone(300, 600, .5, 'triangle', .12);
        if (S.st === 0 && F.seen.st !== undefined && S.seq) F.say('Sir Bloat', 'A knight never stays deflated! HAVE AT THEE!', '#ffc86a');
      }
      if (mv === 'lance' && F.changed('lanceSay', S.seq) && !dead) { F.say('Sir Bloat', 'CHAAARGE! For pastry and honour!', '#ffc86a'); F.tone(200, 500, .9, 'sawtooth', .12); }
      if (mv === 'snip' && F.changed('snipSay', S.seq) && !dead) { F.say('Sir Bloat', 'SNIP! SNIP! A knight may also be a crab!', '#ffc86a'); F.tone(1200, 300, .3, 'square', .12); }
      if (mv === 'roll' && F.changed('rollSay', S.seq) && !dead) { F.tone(80, 260, 1.4, 'sawtooth', .18); ctx.callout?.('HE IS BOWLING! GET CLEAR!'); }
      if (mv === 'bounce' && !dead && F.changed('boing', S.seq + ':' + Math.floor(mt))) { F.tone(110, 300, .3, 'sine', .2); F.shake(.4); }
      if (F.changed('ph', ph) && !dead) {
        if (ph === 2) { F.say('Sir Bloat', 'To arms! And LEGS! Break, my barge, BREAK!', '#ffc86a'); ctx.banner?.('SIR BLOAT, WAR-CRAB', 'The barge breaks up: Roll between the rafts', '#ffb03a'); F.shake(.6); }
        if (ph === 3) { F.say('Sir Bloat', 'I have been holding this IN for YEARS!', '#ff8a8a'); ctx.banner?.('INSIDE OUT', 'He bowls down the marked lanes', '#ff5a7a'); F.shake(.7); F.tone(80, 40, 1.4, 'sawtooth', .2); }
      }
      if (intro <= 2.5 && F.changed('hello', intro <= 2.5)) F.say('Sir Bloat', 'Sir Bloat, at your service! Prepare to be dessert!', '#ffc86a');
    }

    function death(F, t) {
      if (!F.bye) { F.bye = 1; F.say('Sir Bloat', 'One... last... slice... PFFFFFFFT!', '#ffc86a'); F.tone(200, 800, 1.1, 'sine', .2); }
      if (t > 1.2 && F.bye === 1) { F.bye = 2; F.tone(900, 90, 2.4, 'sawtooth', .16); F.shake(.8); ctx.banner?.('PFFFFFT!', 'The knight has been let down gently', '#ffc86a'); [523, 659, 784, 1046].forEach((f, i) => F.tone(f, f, .4, 'triangle', .12, .2 + i * .12)); }
      if (t > 3.7 && F.bye === 2) { F.bye = 3; F.tone(250, 60, .6, 'sawtooth', .2); F.shake(.6); for (let i = 0; i < 4; i++) F.ring(0, -6.6, -9.6, '#ffffff', 3 + i * 2, .5 + i * .2); F.emit(0, -6, -9.6, ['#bfe8ff', '#ffffff', '#2c8a92'], { n: 140, speed: 8, up: 12, life: 1.3, size: .3 }); F.say('Sir Bloat', 'I yield. Would anyone care for... a small pie?', '#ffc86a'); }
    }

    function hud(F) {
      const S = F.S;
      if (S.st === 1) return 'Lean him onto a spire! Walk that way';
      if (S.st === 2) return 'Stuck! Bonk him! ' + Math.floor(S.pin / 10) + '/' + hitsNeed(F);
      if (S.st === 3) return 'Here he bounces back...';
      return 'Bonk pies back before they hatch ' + S.swell + '/' + piesNeed(F);
    }

    return boss({
      hurt: 1.3, stage: phaseOf, forms: [null, '', 'HE IS A WAR-CRAB!', 'INSIDE OUT!'], soup: [0, 6],
      anchor: F => [F.P.body.position.x, F.P.body.position.y, F.P.body.position.z],
      // crumb crabs, hatched from any pie that was left lying
      chaser: {
        color: '#ff8a3a', speed: 3, dmg: 9, status: ['butter', 1], life: 13, pop: 'CRUNCH!',
        max: F => [0, 3, 3, 4][phaseOf(F)],
        keep: (x, z) => [clamp(x, -10.2, 10.2), clamp(z, -6, 10.4)], y: (F, x) => deckY(river(F), x),
        build(F, g) {
          model(g, (b, l) => {
            b.box(0, .46, 0, 1.0, .34, .72, CRUST, 'sand'); b.box(0, .66, 0, .8, .16, .56, CRUST_D, 'sand'); l.box(0, .75, -.06, .4, .06, .3, CHERRY);
            for (const q of [-1, 1]) {
              b.box(q * .24, .86, .3, .09, .36, .09, CRUST_D); l.box(q * .24, 1.08, .32, .24, .24, .16, '#ffffff'); l.box(q * .24, 1.08, .42, .1, .12, .04, '#201030');
              b.box(q * .66, .52, .36, .26, .2, .5, SKIN_D, 'scale', 0, q * .5); b.box(q * .8, .68, .74, .3, .14, .36, PLUME, 'plain', -.4); b.box(q * .8, .44, .74, .28, .14, .32, PLUME, 'plain', .3);
              for (let k = 0; k < 3; k++) b.box(q * .66, .2, .2 - k * .28, .44, .1, .1, CRUST_D, 'plain', 0, 0, -q * .6);
            }
          });
        },
        pose(F, g, t) { g.rotation.z = Math.sin(t * 15) * .16; }
      },
      name: 'Sir Bloat', title: 'Knight of the Overstuffed', color: '#ffb03a', radius: 2.8, height: 6, pips: 5,
      at: [HOME[0], 0, HOME[1]], keys: ['st', 'stT', 'pos', 'aim', 'swell', 'p0', 'p1', 'p2', 'p3', 'thr', 'thrT', 'ret', 'retT', 'pin'],
      map, moves, build, host, view, death, weak, hud,
      init(F) { Object.assign(F.S, { pos: code(HOME[0], HOME[1]), gap: 2, pieT: 1, turn: 0, kind: -1 }); F.bornAt = [0, 0, 0, 0]; },
      cheer: ['A PALPABLE HIT!', 'HIS ARMOUR CRACKS!', 'HE LOOKS QUEASY!', 'ONE MORE HELPING!'], finish: 'UNSTUFFED!',
      pipAt: F => [F.P.body.position.x, F.P.body.position.y + 5.6 * F.P.body.scale.y * .9, F.P.body.position.z - 1],
      cam: { dist: 14.5, pitch: .56, lift: 2.8 },
      shot: { near: 11, far: 22, look: () => [0, 3, -3] }
    });
  })();

  /* =====================================================================
     5. OLD KNOT, the lantern eel without an end
     ===================================================================== */
  const knot = (() => {
    const POSTS = [[-5.8, -2.4], [5.8, -2.4], [0, 7.6]], SEGS = 26, GAP = .82;
    const HOLE = 3.4, CZ = 1;                      // the middle of the stone falls into a whirlpool; later the posts set sail
    const postAt = (S, k) => {
      const [hx, hz] = POSTS[k];
      if (!(S.orb > 0)) return [hx, hz];
      const a = Math.atan2(hx, hz - CZ) + S.orb, r = lerp(hyp(hx, hz - CZ), 6.8, clamp(S.orb / .7, 0, 1));
      return [Math.sin(a) * r, CZ + Math.cos(a) * r];
    };
    const HIDE = '#2cc0c8', HIDE_D = '#1878a0', BELLY = '#e8ffe0', GLOW = '#ffd05a', AQUA = '#5affe0', PINK = '#ff7ab8';
    const need = F => TAU * (F?.S.ez ? .62 : .86);

    function map() {
      return {
        name: 'The Lantern Deep', line: 'Something very long has been swimming here for a very long time.',
        theme: { sky: ['#0c1c3a', '#2a6a88'], fog: [36, 110], sun: '#e0f4ff', light: [1.12, 1.14, 1.18], air: ['#5affe0', '#ffd05a'], abyss: { type: 'water', colors: ['#0a2a44', '#145470', '#6ae8d8'] } },
        floorY: -8,
        palette: { top: '#8c8ca0', side: '#4a5a72', under: '#2a3850', trim: '#c8e0d0', pattern: 'stone' },
        pieces: [
          { k: 'disc', x: 0, y: 0, z: CZ, r: 13, r0: HOLE, thick: 1.2 },
          { k: 'disc', id: 'mid', x: 0, y: -.01, z: CZ, r: HOLE + .04, thick: 1.1, hide: true, dynamic: true },
          ...POSTS.map(([x, z], i) => ({ k: 'column', id: 'p' + i, x, z, r: .7, y0: -.3, y1: 2.6, hide: true, dynamic: true }))
        ],
        start: [0, 0, 11], checkpoints: [[0, 0, 11]], marks: { start: [0, 0, 11], boss: [0, 0, -9] }, zones: [],
        art(a) {
          const R = seeded(55);
          // the old mooring stone everyone stands on, ringed with moss and rope
          ringBoxes(56, 13.15, (x, z, t, i) => { a.box(x, -.42, 1 + z, 1.55, .5, .55, i % 2 ? '#35506a' : '#2c445c', 'stone', 0, t, 0); if (i % 4 === 0) a.box(x * 1.02, -.14, 1 + z * 1.02, .8, .16, .4, '#3a8a5a', 'leaf', 0, t, 0); if (i % 8 === 3) { a.box(x * 1.03, -1.2, 1 + z * 1.03, .3, 1.8, .3, '#8a7a5a', 'cloth'); a.glow(x * 1.04, -2.2, 1 + z * 1.04, .5, .6, .5, '#ffd05a'); } });
          for (let i = 0; i < 6; i++) a.box(0, -2 - i * 1.3, 1, 22 - i * 3, 1.3, 22 - i * 3, i % 2 ? '#1c2a3c' : '#243448', 'stone', 0, i * .5, 0);
          // cavern walls, high at the back, low at the front
          for (let i = 0; i < 46; i++) {
            const t = i / 46 * TAU, south = Math.cos(t) > .35, r = 29 + R() * 7, x = Math.sin(t) * r, z = 1 + Math.cos(t) * r;
            const h = south ? 4 + R() * 3 : 16 + R() * 12;
            a.far(x, -8 + h / 2, z, 5.6, h, 5.6, i % 2 ? '#1e3a5a' : '#28486a', 'stone', 0, t, 0);
            a.far(x * .93, -7, 1 + (z - 1) * .93, 6, 3, 4, '#122236', 'stone', 0, t, 0);
            if (!south && i % 3 === 0) { const y = 1 + R() * 9, c = i % 2 ? AQUA : PINK; for (let k = 0; k < 3; k++) a.glow(Math.sin(t) * (r - 3), y + k * .5, 1 + Math.cos(t) * (r - 3), .5 - k * .12, 1.6 - k * .3, .5 - k * .12, c, (k - 1) * .5, t, (k - 1) * .4); }
          }
          // stalactites and hanging lanterns
          for (let i = 0; i < 24; i++) { const x = (R() - .5) * 44, z = -22 + R() * 8 - Math.abs(x) * .15, top = 27, len = 8 + R() * 9; for (let k = 0; k < 4; k++) a.far(x, top - len * (k + .5) / 4, z, 2.2 - k * .5, len / 4 + .1, 2.2 - k * .5, k % 2 ? '#22384e' : '#1a2e44', 'stone'); if (i % 3 === 0) a.glow(x, top - len - .3, z, .5, .7, .5, AQUA); }
          for (let i = 0; i < 14; i++) {
            const s = i % 2 ? 1 : -1, x = s * (14.6 + R() * 8), z = -16 + R() * 24, y = 3 + R() * 7, c = i % 3 ? '#ffb04a' : '#ff7a6a';
            const g = a.group(x, y, z, (b, l) => { l.box(0, 0, 0, .9, 1.1, .9, c); l.box(0, 0, 0, 1.02, .5, .6, '#ffd890'); b.box(0, .66, 0, .6, .2, .6, '#3a2030'); b.box(0, -.66, 0, .6, .2, .6, '#3a2030'); b.box(0, 3.4, 0, .06, 5.4, .06, '#2a3448'); l.box(0, -1.1, 0, .08, .7, .08, c); });
            if (i < 8) a.anim((dt, t) => { g.rotation.z = Math.sin(t * .9 + i) * .06; g.position.y = y + Math.sin(t * .7 + i * 2) * .25; });
          }
          a.sparkle(0, 3, 0, 14, [AQUA, '#ffd05a', '#ffffff'], 4, .2);
          a.drip(-9, 9, -9, '#8ae8ff'); a.drip(10, 8, -6, '#8ae8ff');
        }
      };
    }

    function build(F) {
      const P = F.P = {};
      const ghost = (parent, make, o = {}) => model(parent, make, { ...o, see: true });
      // the middle of the stone, which will not last
      P.mid = group(F.root, 0, -.01, CZ);
      model(P.mid, b => {
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI; b.box(0, -.4 - k * .001, 0, 6.6, .8, 1.75, '#8c8ca0', 'stone', 0, a); }
        for (let i = 0; i < 60; i++) { const t = i * .27, r = .4 + i * .045; b.box(Math.sin(t) * r, .012, Math.cos(t) * r, .34, .012, .12, '#7ab8b0', 'metal', 0, t, 0); }
        ringBoxes(30, HOLE - .1, (x, z, t) => b.box(x, .014, z, .5, .012, .12, '#c8e0d0', 'metal', 0, t, 0));
      }, { shadow: false });
      // and the water under it
      P.pool = group(F.root, 0, -3.4, CZ);
      P.swirls = [0, 1, 2].map(k => {
        const g = group(P.pool, 0, k * .5, 0);
        model(g, (b, l) => { const r = 1 + k; for (let i = 0; i < 10 + k * 8; i++) { const a = i / (10 + k * 8) * TAU; if (i % 3) l.box(Math.sin(a) * r, 0, Math.cos(a) * r, .7, .06, .22, i % 2 ? '#6ae8d8' : '#bff8ff', 'plain', 0, a); } }, { shadow: false });
        return g;
      });
      ringBoxes(40, HOLE + .06, (x, z, t) => model(F.root, b => b.box(0, -.7, 0, .56, 1.3, .2, '#4a5a72', 'stone', 0, t), { x, y: -.02, z: CZ + z, shadow: false }));
      P.pool.visible = false;
      // lantern posts that light when the eel must go round them
      P.posts = POSTS.map(([x, z], i) => {
        const post = group(F.root, x, 0, z);
        model(post, (b) => {
          ringBoxes(20, 1.7, (px, pz, t) => b.box(px, .008, pz, .48, .012, .14, '#8ac8c0', 'metal', 0, t, 0));
          b.box(0, .2, 0, 1.6, .4, 1.6, '#3a5268', 'stone'); b.box(0, .5, 0, 1.2, .3, 1.2, '#4a6a80', 'stone');
          b.box(0, 1.5, 0, .62, 2, .62, '#6a4a3a', 'wood'); for (const y of [1, 1.9]) b.box(0, y, 0, .8, .16, .8, '#c8a050', 'metal');
          b.box(0, 2.56, 0, 1.3, .14, 1.3, '#2a2438', 'metal'); b.box(0, 3.56, 0, 1.4, .18, 1.4, '#c8506a', 'roof'); b.box(0, 3.78, 0, .9, .3, .9, '#c8506a', 'roof'); b.box(0, 4.05, 0, .28, .3, .28, '#c8a050', 'metal');
          for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(s * .52, 3.05, q * .52, .1, .9, .1, '#2a2438', 'metal');
        }, { see: true });
        const dim = model(post, (b, l) => l.box(0, 3.05, 0, .84, .8, .84, '#3a4a68'), { shadow: false, see: true });
        const lit = model(post, (b, l) => { l.box(0, 3.05, 0, .88, .84, .88, GLOW); l.box(0, 3.05, 0, .98, .34, .6, '#fff4c0'); l.box(0, 3.05, 0, .6, .34, .98, '#fff4c0'); }, { shadow: false, see: true });
        lit.visible = false;
        const ring = F.cue(GLOW, 3.4); ring.position.set(x, .07, z);
        const beads = Array.from({ length: 16 }, (_, k) => { const t = k / 16 * TAU, g = model(F.root, (b, l) => l.box(0, 0, 0, .42, .16, .42, '#fff27a', 'plain', 0, .785), { x: x + Math.sin(t) * 2.35, y: .16, z: z + Math.cos(t) * 2.35, shadow: false }); g.visible = false; return g; });
        const arrow = model(F.root, (b, l) => { l.box(0, 0, 0, .34, .34, .34, '#fff27a', 'plain', 0, .785); l.box(0, .42, 0, .2, .55, .2, '#fff27a'); }, { x, z, shadow: false });
        arrow.visible = false;
        return { post, dim, lit, ring, beads, arrow, x, z };
      });
      // the eel: head, jaw, lure lantern, whiskers, then a very long body
      const head = P.head = group(F.root);
      const skull = group(head);
      ghost(skull, (b, l) => {
        blob(b, 0, .2, 0, 1.15, .85, 1.3, HIDE, 'scale', 6); blob(b, 0, .12, 1.15, .86, .5, .9, HIDE, 'scale', 4); b.box(0, .2, 2.05, .9, .4, .4, HIDE_D, 'scale');
        for (const s of [-1, 1]) {
          blob(b, s * .82, .75, .55, .46, .48, .46, '#f4f0e0', 'plain', 4); l.box(s * .92, .8, .99, .28, .36, .1, '#1a0a30'); l.box(s * .84, .92, 1.05, .1, .1, .04, '#ffffff');
          b.box(s * .86, 1.28, .5, .9, .22, .6, HIDE_D, 'scale', 0, 0, -s * .34);
          b.box(s * .24, .38, 2.24, .12, .12, .12, '#08182a');
          for (let i = 0; i < 4; i++) b.box(s * (.62 - i * .06), -.28, .9 + i * .34, .13, .34, .13, '#fff4e0', 'bone');
          for (let i = 0; i < 4; i++) b.box(s * (1.25 + i * .12), .5 - i * .28, -.6 - i * .12, .14, .62, .9 - i * .14, i % 2 ? AQUA : '#2a98a0', 'cloth', 0, s * .4, s * (.7 + i * .2));
        }
        for (let i = 0; i < 5; i++) b.box(0, 1.1 - i * .03, .3 - i * .34, .16, .62 - i * .06, .3, i % 2 ? PINK : '#c84a90', 'cloth', -.3);
        for (let i = 0; i < 6; i++) l.box((i % 2 ? 1 : -1) * 1.0, .1 + (i % 3) * .22, -.6 + i * .2, .2, .2, .2, GLOW);
      });
      P.jaw = group(skull, 0, -.34, -.2);
      ghost(P.jaw, (b, l) => {
        blob(b, 0, -.16, 1.1, .82, .26, 1.25, BELLY, 'scale', 3); l.box(0, .06, 1.1, 1.1, .06, 1.8, '#5a1038'); l.box(0, .11, .9, .5, .05, 1.3, PINK);
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(s * (.56 - i * .05), .24, .75 + i * .42, .12, .36, .12, '#fff4e0', 'bone');
        for (let i = -1; i <= 1; i++) b.box(i * .3, -.6 + Math.abs(i) * .12, 1.4, .12, .7, .12, '#d8f0e8', 'fur', .3);
      });
      P.whiskers = [-1, 1].map(s => {
        const list = [];
        let at = group(skull, s * .7, .05, 1.8);
        for (let i = 0; i < 6; i++) {
          const j = i ? group(at, s * .42, 0, 0) : at;
          ghost(j, (b, l) => { b.box(s * .22, 0, 0, .48, .1, .1, BELLY, 'plain'); if (i === 5) l.box(s * .46, 0, 0, .22, .22, .22, AQUA, 'plain', .785, .785); });
          list.push(j); at = j;
        }
        return { s, list };
      });
      P.stalk = group(skull, 0, 1.1, .7);
      ghost(P.stalk, (b, l) => { for (let i = 0; i < 6; i++) { const u = i / 5; b.box(0, u * 1.5 - u * u * .4, u * u * 1.6, .16, .44, .16, HIDE_D, 'scale', u * 1.6); } });
      P.lamp = ghost(P.stalk, (b, l) => { l.box(0, 0, 0, .66, .76, .66, GLOW); l.box(0, 0, 0, .78, .34, .46, '#fff4c0'); b.box(0, .46, 0, .46, .14, .46, '#2a2438', 'metal'); b.box(0, -.46, 0, .46, .14, .46, '#2a2438', 'metal'); }, { x: 0, y: .9, z: 1.9, shadow: false });
      P.halo = F.mesh(P.lamp, F.geo.disc, F.soft(GLOW, .22), 0, 0, -.1); P.halo.scale.setScalar(1.3); P.halo.rotation.x = -.6;
      P.segs = Array.from({ length: SEGS }, (_, i) => {
        const u = i / (SEGS - 1), w = lerp(1.28, .36, u * u * .5 + u * .5);
        const g = model(F.root, (b, l) => {
          blob(b, 0, 0, 0, w * .5, w * .46, GAP * .62, i % 2 ? HIDE : '#44d8cc', 'scale', 4);
          b.box(0, -w * .34, 0, w * .66, w * .24, GAP * .94, BELLY, 'plain');
          if (i % 3 !== 2) { b.box(0, w * .56, -.06, .12, w * .42, GAP * .62, i % 2 ? PINK : '#c84a90', 'cloth', -.35); }
          if (i % 3 === 1) for (const s of [-1, 1]) { b.box(s * w * .48, 0, 0, .1, w * .42, w * .42, '#2a2438', 'metal'); l.box(s * w * .53, 0, 0, .08, w * .3, w * .3, GLOW); }
          if (i === SEGS - 1) { for (const s of [-1, 1]) b.box(0, s * .34, -.6, .1, .62, .8, AQUA, 'cloth', s * .7); l.box(0, 0, -.55, .4, .46, .4, GLOW, 'plain', 0, .785); }
        }, { see: true });
        const zap = model(g, (b, l) => { for (const s of [-1, 1]) { l.box(s * w * .6, w * .3, .1, .12, .6, .12, '#aef8ff', 'plain', 0, 0, s * .6); l.box(s * w * .72, -.1, -.14, .12, .5, .12, '#ffffff', 'plain', 0, 0, -s * .7); } }, { shadow: false });
        zap.visible = false;
        return { g, zap, w };
      });
      // STAGE TWO: a second head on the end of his tail, with a mind (and a temper) of its own
      P.two = group(F.root);
      ghost(P.two, (b, l) => {
        blob(b, 0, .1, 0, .92, .7, 1.0, '#c84a90', 'scale', 5); blob(b, 0, .05, .85, .66, .4, .7, '#c84a90', 'scale', 3);
        for (const q of [-1, 1]) {
          blob(b, q * .66, .62, .45, .36, .38, .36, '#f4f0e0', 'plain', 3); l.box(q * .72, .66, .8, .2, .3, .08, '#ff1a3a');
          b.box(q * .66, 1.06, .38, .7, .16, .4, '#7a1a58', 'scale', 0, 0, q * .45);
          for (let i = 0; i < 5; i++) b.box(q * (.9 + i * .2), .55 + i * .32, -.4 - i * .14, .22 - i * .025, .42, .24 - i * .03, '#fff4e0', 'bone', 0, 0, -q * .55);
          for (let i = 0; i < 3; i++) b.box(q * (.46 - i * .05), -.2, .8 + i * .3, .11, .3, .11, '#fff4e0', 'bone');
        }
      });
      P.jaw2 = group(P.two, 0, -.3, -.1);
      ghost(P.jaw2, (b, l) => { blob(b, 0, -.12, .9, .62, .2, .95, BELLY, 'scale', 3); l.box(0, .07, .9, .8, .05, 1.4, '#5a1038'); for (const q of [-1, 1]) for (let i = 0; i < 3; i++) b.box(q * (.42 - i * .05), .22, .65 + i * .4, .1, .32, .1, '#fff4e0', 'bone'); });
      P.two.visible = false;
      // STAGE THREE: four great fin-wings, antlers, a crown of little lanterns
      P.wings = [4, 10].flatMap(n => [-1, 1].map(q => {
        const g = group(P.segs[n].g, q * P.segs[n].w * .4, .1, 0), k = n === 4 ? 1 : .7;
        ghost(g, (b, l) => {
          for (let i = 0; i < 7; i++) {
            const x = q * (.3 + i * .66) * k, y = Math.sin(i / 6 * Math.PI * .75) * 1.3 * k;
            b.box(x, y, -i * .12, .5 * k, .2, .24, HIDE_D, 'scale', 0, 0, q * .3);
            l.box(x, y - .06, -.35 - i * .12 - (1.6 - i * .16) * k * .4, .66 * k, .06, (1.7 - i * .16) * k, i % 2 ? AQUA : PINK);
            if (i % 2 === 0) l.box(x, y - .55, -i * .1, .18, .26, .18, GLOW);
          }
        }, { shadow: false });
        g.visible = false; return { g, q, n };
      }));
      P.antlers = group(skull, 0, .95, -.1);
      ghost(P.antlers, (b, l) => {
        for (const q of [-1, 1]) {
          for (let i = 0; i < 7; i++) b.box(q * (.45 + i * .26), i * .4, -i * .16, .3 - i * .025, .5, .3 - i * .025, i % 2 ? '#ffd878' : '#c8a050', 'bone', -.2, 0, -q * .55);
          for (const i of [2, 4]) { for (let k = 1; k <= 3; k++) b.box(q * (.45 + i * .26) - q * k * .1, i * .4 + k * .34, -i * .16, .18, .38, .18, '#ffd878', 'bone', 0, 0, q * .22); l.box(q * (.45 + i * .26) - q * .4, i * .4 + 1.3, -i * .16, .26, .3, .26, i === 2 ? PINK : AQUA); }
          l.box(q * 2.05, 2.85, -1.1, .44, .52, .44, GLOW);
        }
      });
      P.antlers.visible = false;
      P.bow = group(F.root);
      model(P.bow, (b, l) => {
        for (const s of [-1, 1]) for (let i = 0; i <= 18; i++) { const t = i / 18 * TAU, x = s * (2.6 - Math.cos(t) * 2.6), y = Math.sin(t) * 1.6 * (1 - Math.cos(t) * .2); blob(b, x, y, Math.sin(t * .5) * .3, .62, .55, .55, i % 2 ? HIDE : '#256a86', 'scale', 3); if (i % 3 === 0) l.box(x, y, .9, .32, .32, .1, GLOW); }
        blob(b, 0, 0, .2, 1.1, 1, .9, '#256a86', 'scale', 5);
      });
      P.bow.visible = false;
      P.sky = Array.from({ length: 30 }, (_, i) => { const g = model(F.root, (b, l) => { const c = ['#ffb04a', '#ff7a6a', '#ffd05a'][i % 3]; l.box(0, 0, 0, .66, .84, .66, c); l.box(0, -.1, 0, .76, .3, .46, '#fff4c0'); b.box(0, .48, 0, .42, .12, .42, '#3a2030'); }, { shadow: false }); g.visible = false; return g; });
      // a trail of where the head has been, for the body to follow
      P.trail = [[0, -9]];
      for (let i = 1; i < 80; i++) P.trail.push([Math.sin(i * .09) * 9, -9 + (1 - Math.cos(i * .09)) * 4]);
    }

    const phaseOf = F => F.S.pips >= 4 ? 1 : F.S.pips >= 2 ? 2 : 3;
    const hitsNeed = F => 3 + Math.floor((F.players() - 1) / 2);
    function light(F) {
      const S = F.S, ph = phaseOf(F);
      S.turn++; S.wrap = 0; S.w0 = S.w1 = S.w2 = 0;
      const a = S.turn % 3;
      S.lit = ph === 1 ? 1 << a : ph === 2 ? (1 << a) | (1 << ((a + 1) % 3)) : 7;
    }
    // his head flops out on the near side of the post, where everyone can see and reach it
    const knotSpot = (S, k) => {
      if (!(S.orb > 0)) return [POSTS[k][0] * .9, POSTS[k][1] + 3.1];
      const [x, z] = postAt(S, k), d = hyp(x, z - CZ) || 1;
      return [x + x / d * 3, z + (z - CZ) / d * 3];
    };

    // the second head on his tail picks on whoever is not leading him, unless somebody bonks it quiet
    function tailHead(F, dt) {
      const S = F.S, ph = phaseOf(F);
      if (ph < 2 || S.mo > 0 || S.st !== 0 || !F.P.two.visible) return;
      const q = F.P.two.position, list = F.sorted(), alive = F.alive(), lure = list[S.lure ?? 0];
      S.tz = Math.max(0, S.tz - dt);
      if (S.tz <= 0 && F.struck(q.x, 0, q.z, .9, 1.8).some(w => !F.swatting(w))) { S.tz = 5; S.wh = (S.wh + 1) % 999; }
      F.tailT = (F.tailT ?? 2.5) - dt;
      if (F.tailT > 0 || S.tz > 0 || !alive.length) return;
      F.tailT = ph === 2 ? 4.8 : 4; S.snap = (S.snap + 1) % 999;
      const prey = alive.find(w => w !== lure) ?? alive[0];
      F.warn({ x: r1(q.x), z: r1(q.z), dir: r2(angle(prey.x - q.x, prey.z - q.z)), len: r1(clamp(hyp(prey.x - q.x, prey.z - q.z) + 2.5, 6, 15)), width: 2, time: 1.05, color: '#ff7ab8', dmg: 14, knock: 9 });
    }
    function host(F, dt) {
      const S = F.S, ph = phaseOf(F), alive = F.alive(), list = F.sorted();
      S.stT += dt;
      tailHead(F, dt);
      if (S.st === 0 && S.mo <= 0 && (F.elverT = (F.elverT ?? 7) - dt) <= 0) { F.elverT = ph === 1 ? 11 : 10; F.summon(1, -S.hx * .7, clamp(2 - S.hz * .7, -7, 10)); }
      let x = S.hx, z = S.hz;
      const speed = ph === 1 ? 3.85 : ph === 2 ? 4.15 : 4.4;
      if (ph === 3 && S.st !== 1) S.orb = S.orb + dt * (S.st === 2 ? .45 : S.orb < .7 ? .2 : .05);      // (not rounded: a frame's drift is too small to survive it)
      if (S.orb > TAU * 8) S.orb = r2(S.orb - TAU * 7);              // same bearing, smaller number
      const move = (tx, tz, v) => { const dx = tx - x, dz = tz - z, d = hyp(dx, dz); if (d > .01) { const s = Math.min(d, v * dt); x += dx / d * s; z += dz / d * s; S.hd = r2(S.hd + wrap(angle(dx, dz) - S.hd) * Math.min(1, dt * 8)); } return d; };
      if (S.st === 0) {
        // who is he after? a bonk on the nose steals his attention
        let lured = list[S.lure ?? 0];
        const bonk = F.struck(x, 0, z, 1.2, 1.7)[0];
        if (bonk) { const k = list.findIndex(q => q.peer === bonk.peer); if (k >= 0) { if (k !== S.lure) F.crumbs.length = 0; S.lure = k; lured = list[k]; S.bite = Math.max(S.bite, .8); } }
        if (!lured || !lured.alive) { const n = F.nearest(x, z); S.lure = Math.max(0, list.indexOf(n)); lured = n; F.crumbs.length = 0; }
        S.bite += dt;
        if (lured) {
          // he follows the very path you swam him along
          const last = F.crumbs[F.crumbs.length - 1];
          if (!last || hyp(last[0] - lured.x, last[1] - lured.z) > .5) F.crumbs.push([lured.x, lured.z]);
          while (F.crumbs.length > 26) F.crumbs.shift();
          while (F.crumbs.length > 1 && hyp(F.crumbs[0][0] - x, F.crumbs[0][1] - z) < .7) F.crumbs.shift();
          const gap = hyp(lured.x - x, lured.z - z);
          if (S.lunge > 0) { S.lunge -= dt; if (S.lunge < .35) move(F.aim[0], F.aim[1], 12); }
          else if (gap > 1.5) { const c = F.crumbs[0] ?? [lured.x, lured.z]; move(c[0], c[1], speed * (gap > 9 ? 1.5 : 1)); }
          if (S.bite > (ph === 1 ? 4.2 : ph === 2 ? 3.5 : 3) && gap < 4.6 && !(S.lunge > 0)) {
            S.bite = 0; S.lunge = 1.25; const d = angle(lured.x - x, lured.z - z); F.aim = [x + Math.sin(d) * 5.4, z + Math.cos(d) * 5.4];
            F.warn({ x: r1(x), z: r1(z), dir: r2(d), len: 6.8, width: 2.2, time: .95, color: '#5affe0', dmg: 17, knock: 10 });
          }
        }
        // winding him round the lit posts
        POSTS.forEach((_, k) => {
          const [px, pz] = postAt(S, k), key = 'w' + k, d = hyp(x - px, z - pz);
          if (!(S.lit & (1 << k)) || (S.wrap & (1 << k))) return;
          const a = angle(x - px, z - pz), was = F.ang[k];
          if (d < 5.6 && was !== null) S[key] = r2(S[key] + wrap(a - was));
          else if (d > 7.5) S[key] = r2(S[key] * Math.exp(-dt * .7));
          F.ang[k] = d < 5.6 ? a : null;
          if (Math.abs(S[key]) >= need(F)) { S.wrap |= 1 << k; S.pin += k - S.pin % 10; }
        });
        if (S.lit && (S.wrap & S.lit) === S.lit) { S.st = 1; S.stT = 0; S.claw = 0; S.lunge = 0; F.crumbs.length = 0; }
        // trouble from the body
        if (ph > 1) {
          S.spark += dt;
          if (S.spark > (ph === 2 ? 8 : 6.5)) {
            S.spark = 0; S.pin = S.pin % 10 + ((Math.floor(S.pin / 10) + 1) % 99) * 10;
            for (const i of [6, 12, 18]) { const q = F.P.segs[i].g.position; F.warn({ x: r1(q.x), z: r1(q.z), r: 1.8, time: 1.2, color: '#aef8ff', dmg: 13, knock: 8, tag: ['heavy', 3] }); }
          }
        }
      } else if (S.st === 1) {
        const [tx, tz] = knotSpot(S, S.pin % 10);
        move(tx, tz, 11);
        if (S.stT > .8) {
          if (F.hits && ++S.claw >= hitsNeed(F)) { F.pip(1); if (S.pips > 0) { S.st = 2; S.stT = 0; S.lit = 0; F.warn({ x: r1(tx), z: r1(tz), r: 4.8, time: 1.1, color: '#ff7ab8', fx: 'boom', dmg: 15, knock: 14 }); } }
          else if (S.stT > 6) { S.st = 2; S.stT = 0; S.lit = 0; F.summon(2, tx, tz); }      // too slow: he sheds a brood on you as he goes
        }
      } else {
        // off he goes, round the far side of the lake, then comes back hungry
        const a = Math.PI + Math.sin(S.stT * 1.3) * 1.3;
        if (S.stT > .9) move(Math.sin(a) * 9.5, 1 + Math.cos(a) * 9.5, 9);
        if (S.stT > 3) { S.st = 0; S.stT = 0; S.bite = 1; F.ang = [null, null, null]; light(F); }
      }
      S.hx = r2(clamp(x, -12.3, 12.3)); S.hz = r2(clamp(z, -11, 13.3));
      if (ph === 3 && S.st === 0 && S.lit === 0) light(F);
    }

    const weak = F => { if (F.S.st !== 1 || F.S.stT < .8) return null; const [x, z] = knotSpot(F.S, F.S.pin % 10); return { x, y: 0, z, r: 1.8, height: 2.4 }; };

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, ph = phaseOf(F), intro = F.b.intro, dead = F.dead;
      P.at = P.at ?? [S.hx, S.hz];
      const k = dt ? Math.min(1, dt * 14) : 1;
      P.at[0] += (S.hx - P.at[0]) * k; P.at[1] += (S.hz - P.at[1]) * k;
      const [x, z] = P.at;
      const rise = intro > 0 ? 1 - ease((3.4 - intro) / 2.6) : 0;
      const tr = P.trail;
      if (hyp(tr[0][0] - x, tr[0][1] - z) > .18) { tr.unshift([x, z]); if (tr.length > 260) tr.pop(); } else { tr[0][0] = x; tr[0][1] = z; }
      // points at even spacing back along the path
      const along = [];
      let j = 0, have = 0, want = GAP * 1.9;
      for (let i = 0; i < SEGS; i++) {
        while (j < tr.length - 1) { const d = hyp(tr[j + 1][0] - tr[j][0], tr[j + 1][1] - tr[j][1]); if (have + d >= want) break; have += d; j++; }
        const a = tr[j], b = tr[Math.min(tr.length - 1, j + 1)], d = hyp(b[0] - a[0], b[1] - a[1]) || 1, u = clamp((want - have) / d, 0, 1);
        along.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u)]); want += GAP;
      }
      // the floor: the middle drops out, and later the lantern posts sail round the hole
      const holed = ph > 1 && !dead, age = F.since('hole', holed), open = holed && age > 2.6;
      F.floor('mid', { on: !open });
      P.mid.visible = !holed || age < 3.8;
      P.mid.position.y = -.01 - (open ? (age - 2.6) ** 2 * 8 : 0) + (holed && !open ? Math.sin(t * 36) * .05 : 0);
      P.mid.rotation.y = open ? (age - 2.6) * 2.4 : 0;
      P.pool.visible = holed; P.swirls.forEach((g, i) => g.rotation.y = -t * (2.4 - i * .6));
      if (holed && F.changed('sink', open) && open) { F.shake(.9); F.tone(120, 30, 1.4, 'sawtooth', .22); F.emit(0, -.5, CZ, ['#bff8ff', '#6ae8d8', '#8c8ca0'], { n: 120, speed: 7, up: 7, life: 1.2, size: .26 }); }
      if (holed && F.changed('warnSink', holed) ) ctx.callout?.('THE MIDDLE IS GIVING WAY!');
      if (open && intro <= 0) {
        const me = F.me();
        if (me) {
          const d = hyp(me.x, me.z - CZ) || 1;
          if (d < 9) ctx.push?.(-me.x / d * .9, -(me.z - CZ) / d * .9);
          if (d < HOLE + .75) F.touch('pool' + Math.floor(t / 1.1), () => true, { dmg: 7, from: [0, CZ], knock: 0 });
          if (Math.random() < dt * 20) { const a = rand(0, TAU); F.emit(Math.sin(a) * (HOLE - .4), -.4, CZ + Math.cos(a) * (HOLE - .4), ['#bff8ff', '#6ae8d8'], { n: 1, speed: .5, up: 1.4, g: 2, life: .7, size: .14 }); }
        }
      }
      P.posts.forEach((p, i) => {
        const [x2, z2] = dead ? POSTS[i] : postAt(S, i);
        F.floor('p' + i, { x: r2(x2), z: r2(z2) });
        p.x = x2; p.z = z2; p.post.position.set(x2, 0, z2); p.ring.position.set(x2, .07, z2); p.arrow.position.x = x2; p.arrow.position.z = z2;
      });
      const tied = S.st === 1 && !dead ? ease(S.stT / .9) : 0;
      const px = P.posts[S.pin % 10].x, pz = P.posts[S.pin % 10].z;
      const pos = P.segs.map((q, i) => {
        let sx = along[i][0], sz = along[i][1], sy = 1.1 + Math.sin(t * 4 - i * .55) * .32 + Math.max(0, F.form(3)) * (.5 + Math.sin(t * 3 - i * .5) * .7) * (tied ? 0 : 1) + (S.mo > 0 && !dead ? Math.sin(t * 30 + i) * .35 : 0);
        if (tied) {                                    // wound round and round the post, with a fat knot in front
          const [kx, kz] = knotSpot(S, S.pin % 10), turn = (i - 3) * .44 + angle(kx - px, kz - pz), r = 1.9 + (i % 2) * .06;
          const coil = [px + Math.sin(turn) * r, 0, pz + Math.cos(turn) * r];
          coil[1] = .45 + i * .085 + Math.sin(t * 9 + i) * .05;
          if (i < 3) { coil[0] = lerp(kx, coil[0], i / 3); coil[1] = lerp(.8, coil[1], i / 3); coil[2] = lerp(kz, coil[2], i / 3); }
          sx = lerp(sx, coil[0], tied); sy = lerp(sy, coil[1], tied); sz = lerp(sz, coil[2], tied);
        }
        // he pours down out of the dark under the roof
        if (rise) { sy += rise * (11 + i * .16); sx += Math.sin(i * .5 + rise * 6) * rise * 3; }
        return [sx, sy, sz];
      });
      // every volley from his back adds one to the count, which guests watch
      if (F.changed('volley', Math.floor(S.pin / 10)) && !dead) { F.sparkT = t; F.tone(2000, 400, .5, 'sawtooth', .12); }
      const zapping = !dead && t - (F.sparkT ?? -9) < 1.35;
      P.segs.forEach((q, i) => {
        const [sx, sy, sz] = pos[i], prev = i ? pos[i - 1] : [x, 1.3, z];
        q.g.position.set(sx, sy, sz);
        q.g.rotation.set(-Math.atan2(prev[1] - sy, hyp(prev[0] - sx, prev[2] - sz)) * .7, angle(prev[0] - sx, prev[2] - sz), Math.sin(t * 3 - i * .5) * .12, 'YXZ');
        q.zap.visible = zapping && [6, 12, 18].some(n => Math.abs(n - i) <= 1) && Math.sin(t * 50 + i) > -.2;
        q.g.visible = !dead || dead < 1.4;
      });
      // head
      let hy = 1.45 + Math.sin(t * 3.4) * .16 + rise * 10, pitch = Math.sin(t * 3.4 + 1) * .06, roll = Math.sin(t * 2) * .05, yaw = S.hd, hx = x, hz = z;
      if (tied) { const [kx, kz] = knotSpot(S, S.pin % 10); yaw = angle(kx - px, kz - pz) + Math.sin(t * 2.2) * .35; hy = lerp(hy, 1.3, tied); pitch = -.34; roll = Math.sin(t * 5) * .22 * tied; hx = lerp(x, kx, tied); hz = lerp(z, kz, tied); }
      const biting = S.st === 0 && S.lunge > 0;
      if (biting && S.lunge > .35) { pitch = -.3 * clamp((1.25 - S.lunge) / .5, 0, 1); hy += .5; }
      const g2 = F.pop(2), g3 = F.pop(3);
      if (g3 > 0 && !tied && !dead) hy += g3 * (.7 + Math.sin(t * 3) * .5);
      P.head.position.set(hx, hy, hz); P.head.rotation.set(pitch, yaw, roll, 'YXZ'); P.head.scale.setScalar(1 + g3 * .3);
      P.antlers.visible = g3 > 0; P.antlers.scale.setScalar(Math.max(.001, g3));
      P.wings.forEach(w => { w.g.visible = g3 > 0; w.g.scale.setScalar(Math.max(.001, g3)); w.g.rotation.z = w.q * (Math.sin(t * 5 - w.n * .2) * .42 + .05) - (tied ? w.q * .8 : 0); });
      // the second head rides the tip of the tail, looking for somebody
      P.two.visible = g2 > 0 && (!dead || dead < 1.4);
      if (P.two.visible) {
        const end = pos[SEGS - 1], near = F.nearest(end[0], end[2]), stun = S.tz > 0;
        const want = near ? angle(near.x - end[0], near.z - end[2]) : 0;
        P.yaw2 = (P.yaw2 ?? want) + wrap(want - (P.yaw2 ?? want)) * Math.min(1, dt * 6);
        if (F.changed('snap', S.snap)) { P.snapAt = t; F.tone(120, 420, .5, 'square', .1); }
        const bite = bump(t - (P.snapAt ?? -9), 0, 1.5, .3);
        P.two.position.set(end[0], end[1] + .5 + Math.max(0, g2) * .5 + (stun ? 0 : Math.sin(t * 5) * .2), end[2]);
        P.two.scale.setScalar(Math.max(.001, g2 * (1 + g3 * .2)));
        P.two.rotation.set(stun ? .5 : -bite * .3, P.yaw2 + (stun ? Math.sin(t * 9) * .6 : 0), stun ? Math.sin(t * 7) * .3 : 0, 'YXZ');
        P.jaw2.rotation.x = stun ? .7 : bite * .8 + Math.max(0, Math.sin(t * 3)) * .15;
        if (stun && Math.random() < dt * 9) F.emit(P.two.position.x, P.two.position.y + 1.2, P.two.position.z, ['#fff27a'], { n: 2, speed: 1.4, up: .5, g: 0, life: .5, size: .14 });
      }
      P.head.visible = !dead || dead < 1.4;
      P.jaw.rotation.x = biting ? (S.lunge > .35 ? .75 : .1) : tied ? .38 + Math.sin(t * 6) * .1 : intro > .3 && intro < 1.6 ? .8 : .12 + Math.max(0, Math.sin(t * 1.9)) * .14;
      P.whiskers.forEach(w => w.list.forEach((jt, i) => { jt.rotation.y = w.s * (i ? .12 : -.5) + Math.sin(t * 3 - i * .7 + w.s) * .2; jt.rotation.z = Math.sin(t * 2.2 - i * .5) * .12 - w.s * (tied ? .24 : .03); }));
      P.stalk.rotation.x = Math.sin(t * 2.7) * .16 - (biting ? .4 : 0) + (tied ? .5 : 0); P.stalk.rotation.z = Math.sin(t * 2.1) * .2 + (tied ? Math.sin(t * 6) * .4 : 0);
      P.lamp.scale.setScalar(1 + Math.sin(t * 6) * .07);
      if (!dead && intro <= 0 && Math.random() < dt * 9) { const q = pos[Math.random() * SEGS | 0]; F.emit(q[0], q[1] - .4, q[2], ['#8ae8ff', '#ffffff'], { n: 1, speed: .3, up: -.2, g: 4, life: .8, size: .1 }); }
      // posts
      P.posts.forEach((p, i) => {
        const lit = !dead && intro <= .6 && !!(S.lit & (1 << i)) && S.st !== 2, done = !!(S.wrap & (1 << i)), w = S['w' + i], u = done ? 1 : clamp(Math.abs(w) / need(F), 0, 1);
        p.lit.visible = lit || dead > 1.5; p.dim.visible = !p.lit.visible;
        p.ring.visible = lit; p.ring.scale.setScalar(3.4 + Math.sin(t * 4 + i) * .14); p.ring.userData.fill.material.opacity = .06 + u * .24; p.ring.userData.rim.material.opacity = .5;
        const dir = w < 0 ? -1 : 1, start = angle(S.hx - p.x, S.hz - p.z);
        p.beads.forEach((g, n) => { g.visible = lit && n < Math.round(u * 16); if (g.visible) { const a = n / 16 * TAU * dir + i; g.position.set(p.x + Math.sin(a) * 2.35, done ? .3 + Math.sin(t * 6 + n) * .12 : .16, p.z + Math.cos(a) * 2.35); } });
        p.arrow.visible = lit && !done && S.st === 0; p.arrow.position.set(p.x, 5.4 + Math.abs(Math.sin(t * 4 + i)) * .4, p.z); p.arrow.rotation.y = t * 3;
        if (F.changed('wrap' + i, done) && done) { F.tone(392, 784, .35, 'triangle', .16); F.ring(p.x, .2, p.z, '#fff27a', 4, .5); F.emit(p.x, 3.2, p.z, ['#fff27a', '#ffffff'], { n: 26, speed: 5, up: 4, life: .8, size: .18 }); F.float(p.x, 4.6, p.z, 'WRAPPED!', '#fff27a'); }
        if (lit && !done && F.changed('quarter' + i, Math.floor(u * 4)) && u > .2) F.tone(300 + u * 500, 320 + u * 500, .12, 'sine', .12);
      });
      if (F.changed('st', S.st) && !dead) {
        if (S.st === 1) { F.say('Old Knot', 'Oh no. Oh no no. I appear to be a shoelace.', '#5affe0'); ctx.callout?.('KNOTTED! BONK HIS HEAD!'); F.shake(.55); F.tone(700, 100, .8, 'sawtooth', .16); const [kx, kz] = knotSpot(S, S.pin % 10); F.emit(kx, 1.5, kz, [AQUA, GLOW, '#ffffff'], { n: 60, speed: 8, up: 5, life: .9, size: .22 }); }
        if (S.st === 2) { F.tone(100, 400, .9, 'sawtooth', .14); F.say('Old Knot', 'Unknotted! Now where were we? Ah yes. Supper.', '#5affe0'); F.shake(.4); }
      }
      if (biting && F.changed('biteSay', Math.floor(t * .8))) F.tone(150, 500, .5, 'square', .1);
      if (F.changed('ph', ph) && !dead) {
        if (ph === 2) { F.say('Old Knot', 'Two lanterns? Then TWO heads! My other end is rude.', '#5affe0'); ctx.banner?.('A SECOND HEAD', 'Bonk the tail head quiet. The floor is giving way', '#ff7ab8'); F.shake(.4); }
        if (ph === 3) { F.say('Old Knot', 'Behold what I was as a young and foolish DRAGON!', '#ff7ab8'); ctx.banner?.('THE LANTERN DRAGON', 'The posts set sail', '#ff7ab8'); F.shake(.7); F.tone(60, 30, 2, 'sawtooth', .22); }
      }
      if (ph === 3 && !dead && intro <= 0 && S.st === 0) {
        const me = F.me();
        if (me) { const d = hyp(me.x, me.z - 1) || 1; ctx.push?.(-(me.z - 1) / d * 1.1, me.x / d * 1.1); }
        if (Math.random() < dt * 24) { const a = rand(0, TAU), r = rand(8, 12.5); F.emit(Math.sin(a + t) * r, .25, 1 + Math.cos(a + t) * r, ['#8ae8ff', AQUA], { n: 1, speed: 2.5, up: .2, g: 0, life: .6, size: .12 }); }
      }
      if (intro <= 2.4 && F.changed('hello', intro <= 2.4)) F.say('Old Knot', 'Visitors! I have not finished a meal since... ever.', '#5affe0');
      // the great bow, and every lantern in him going up to the roof
      P.bow.visible = dead > 1.3;
      if (P.bow.visible) { const u = ease((dead - 1.3) / .5); P.bow.position.set(x, 2.4 + Math.sin(dead * 3) * .2 - ramp(dead, 3.6, 4.6) * 9, z); P.bow.scale.setScalar(.01 + u * (1.2 + Math.sin(dead * 14) * .05 * (1 - ramp(dead, 1.8, 2.6)))); P.bow.rotation.y = Math.sin(dead) * .2; }
      P.sky.forEach((g, i) => { const u = dead - 1.6 - (i % 10) * .12; g.visible = u > 0; if (!g.visible) return; g.position.set(x + Math.sin(i * 2.4) * (1 + i * .34) * Math.min(1, u), 1.5 + u * (2.2 + (i % 5) * .5), z + Math.cos(i * 2.4) * (1 + i * .28) * Math.min(1, u)); g.rotation.z = Math.sin(t * 2 + i) * .2; });
    }

    function death(F, t) {
      if (!F.bye) { F.bye = 1; F.say('Old Knot', 'Tied... properly... for the very first time...', '#5affe0'); F.tone(600, 80, 1.6, 'sine', .2); F.shake(.6); }
      if (t > 1.3 && F.bye === 1) { F.bye = 2; F.shake(.9); ctx.banner?.('BEAUTIFULLY TIED', 'Every lantern in him floats free', '#5affe0'); [392, 494, 587, 784, 988].forEach((f, i) => F.tone(f, f, .7, 'triangle', .11, i * .14)); F.emit(F.P.at[0], 2, F.P.at[1], [AQUA, GLOW, PINK, '#ffffff'], { n: 140, speed: 10, up: 7, life: 1.4, size: .24 }); }
    }

    function hud(F) {
      const S = F.S;
      if (S.st === 1) return 'Knotted! Bonk his head! ' + S.claw + '/' + hitsNeed(F);
      if (S.st === 2) return 'He is wriggling free...';
      const n = POSTS.filter((_, i) => S.lit & (1 << i)).length, done = POSTS.filter((_, i) => S.wrap & (1 << i)).length;
      return 'Lead him in a circle round ' + (n > 1 ? 'each lit lantern ' + done + '/' + n : 'the lit lantern');
    }

    return boss({
      hurt: 1.25, stage: phaseOf, forms: [null, '', 'HE GROWS A SECOND HEAD!', 'THE LANTERN DRAGON!'], soup: [0, 10],
      anchor: F => [F.P.head.position.x, F.P.head.position.y + 1, F.P.head.position.z],
      // elvers: baby eels that nip your heels, and every nip lets him slip half a loop
      chaser: {
        color: '#ff7ab8', speed: 2.6, dmg: 8, status: ['goo', .8], life: 11, pop: 'ZING!', again: 8,
        max: F => [0, 2, 2, 3][phaseOf(F)],
        keep: (x, z) => { let dx = x, dz = z - CZ, d = hyp(dx, dz) || 1; const r = clamp(d, HOLE + .9, 11.8); return [dx / d * r, CZ + dz / d * r]; },
        bitten: F => { for (let k = 0; k < 3; k++) if (!(F.S.wrap & (1 << k))) F.S['w' + k] = r2(F.S['w' + k] * .75); },
        build(F, g) {
          model(g, (b, l) => {
            blob(b, 0, .5, .3, .4, .34, .46, HIDE, 'scale', 4);
            for (let i = 0; i < 4; i++) b.box(Math.sin(i * 1.6) * .22, .42 - i * .04, -.2 - i * .3, .42 - i * .08, .36 - i * .06, .34, i % 2 ? HIDE_D : HIDE, 'scale');
            for (const q of [-1, 1]) { l.box(q * .2, .68, .66, .2, .22, .1, '#ffffff'); l.box(q * .2, .68, .73, .09, .12, .04, '#c0103a'); b.box(q * .42, .46, .15, .36, .08, .28, PINK, 'cloth', 0, 0, q * .4); }
            b.box(0, 1.0, .2, .08, .5, .08, HIDE_D, 'scale', .5); l.box(0, 1.3, .44, .26, .3, .26, GLOW); l.box(0, .36, .76, .3, .1, .06, '#ffffff');
          });
        },
        pose(F, g, t) { g.rotation.y = Math.sin(t * 12) * .4; }
      },
      name: 'Old Knot', title: 'The Eel Without End', color: '#5affe0', radius: 2.2, height: 3.4, pips: 5,
      at: [0, 0, -9], keys: ['st', 'stT', 'hx', 'hz', 'hd', 'lit', 'wrap', 'w0', 'w1', 'w2', 'pin', 'claw', 'lunge', 'orb', 'snap', 'tz'],
      map, build, host, view, death, weak, hud,
      restore(F) { F.floor('mid', { on: true }); },
      init(F) { Object.assign(F.S, { hz: -9, hd: 0, turn: 1, bite: 0, spark: 2, lure: 0 }); F.crumbs = []; F.ang = [null, null, null]; F.aim = [0, 0]; light(F); },
      cheer: ['A GRANNY KNOT!', 'A SHEEPSHANK!', 'A BOWLINE!', 'ONE LAST TWIST!'], finish: 'TIED FOR GOOD!',
      pipAt: F => [F.P.head.position.x, F.P.head.position.y + 5.4, F.P.head.position.z - 2],
      cam: { dist: 14.5, pitch: .72, lift: 1.3 },
      shot: { near: 11, far: 21, look: () => [0, 3, -6] }
    });
  })();

  /* =====================================================================
     6. UNDERTOW, the catfish who wants an egg omelette
     ===================================================================== */
  const undertow = (() => {
    const EGG = [0, 3], STONES = [[-7.3, -.6], [7.3, -.6], [0, 10.6]], NOTES = [262, 330, 392], HUES = ['#5ad8ff', '#ff8ac8', '#b8ff6a'];
    // half way, the landing splits into an inner nest and an outer ring that turn against each other; then the tide pulls the ring under
    const CORE = 5.2, RIM = 11.2, CZ = 3, DIP = 1.15;
    const turnBy = (x, z, a) => [x * Math.cos(a) + (z - CZ) * Math.sin(a), CZ - x * Math.sin(a) + (z - CZ) * Math.cos(a)];
    const BACK = -15.6, BIG = 1.34, SKIN = '#8468d0', SKIN_D = '#543c98', SKIN_L = '#c8b0ff', BELLY = '#ffeede', LIP = '#ff7aa8', FIN = '#30d0c8', FIN_D = '#1c90a0', GOLD = '#ffc83d';

    function map() {
      return {
        name: 'The River Mouth', line: 'Where the river meets the sea, somebody is very hungry.',
        theme: { sky: ['#1c2460', '#8a86d8'], fog: [40, 125], sun: '#d8e8ff', light: [1, 1.02, 1.12], air: ['#bfe8ff', '#ff9ad0'], abyss: { type: 'water', colors: ['#0c2450', '#164878', '#a8d8ff'] } },
        floorY: -6,
        palette: { top: '#a8b0cc', side: '#6a74a0', under: '#444c74', trim: '#ffd8e8', pattern: 'stone' },
        pieces: [
          { k: 'disc', id: 'core', x: 0, y: 0, z: CZ, r: CORE, thick: 1.4, hide: true, dynamic: true },
          { k: 'disc', id: 'ring', x: 0, y: 0, z: CZ, r: RIM, r0: CORE, thick: 1.4, hide: true, dynamic: true },
          { k: 'column', x: EGG[0], z: EGG[1], r: 1.35, y0: -.4, y1: 1.2, hide: true }
        ],
        start: [0, 0, 8], checkpoints: [[0, 0, 8]], marks: { start: [0, 0, 8], boss: [0, 0, BACK] }, zones: [],
        art(a) {
          // the drum of the landing, down into the water, with carved pillars
          ringBoxes(48, 11, (x, z, t, i) => { a.box(x, -2.4, 3 + z, 1.45, 2.2, .5, i % 2 ? '#6a74a0' : '#7a84b0', 'brick', 0, t, 0); a.box(x * 1.02, -1.3, 3 + z * 1.02, 1.5, .24, .4, '#ffd8e8', 'stone', 0, t, 0); if (i % 4 === 0) { a.box(x * 1.05, -3.6, 3 + z * 1.05, .9, 5, .9, '#8a94c0', 'stone', 0, t, 0); a.glow(x * 1.1, -2, 3 + z * 1.1, .34, .5, .34, '#8affe0'); } });
          for (let i = 0; i < 5; i++) a.box(0, -3.6 - i * .9, 3, 17 - i * 2.4, .9, 17 - i * 2.4, i % 2 ? '#4a547c' : '#56608a', 'stone', 0, i * .4, 0);
          // shrine gates on rocks to either side, and pink blossom trees leaning in
          const R = seeded(66);
          for (const s of [-1, 1]) {
            blob(a, s * 19, -6, -2, 4.4, 2.6, 4, '#3a446c', 'stone', 4);
            for (const x of [-2, 2]) { a.box(s * 19 + x, -.6, -2, .7, 7, .7, '#c8405a', 'wood'); a.box(s * 19 + x, -3.9, -2, 1, .5, 1, '#3a2030', 'stone'); }
            a.box(s * 19, 2.6, -2, 6.6, .6, .9, '#c8405a', 'wood'); a.box(s * 19, 3.3, -2, 7.6, .4, 1.1, '#3a2030', 'wood'); a.box(s * 19, 1.5, -2, 4.8, .36, .5, '#c8405a', 'wood'); a.glow(s * 19, 2.05, -1.5, .8, .6, .1, '#ffe0a0');
            for (const [x, z, h] of [[s * 17, 12, 5], [s * 23, -14, 7]]) {
              blob(a, x, -6, z, 2.8, 1.6, 2.8, '#3a446c', 'stone', 3);
              for (let i = 0; i < 6; i++) a.box(x - s * i * .24, -5 + i * h / 6, z, .7 - i * .06, h / 6 + .3, .7 - i * .06, '#4a3040', 'bark', 0, 0, s * .18);
              for (let i = 0; i < 7; i++) blob(a, x - s * 1.6 + (R() - .5) * 3.6, h - 4.6 + R() * 1.8, z + (R() - .5) * 3, 1.2, .8, 1.2, i % 2 ? '#ff9ac0' : '#ffc0d8', 'leaf', 3);
              a.sparkle(x - s * 2, h - 4, z, 2, ['#ff9ac0', '#ffd8e8'], 2, -.6);
            }
          }
          // the sea beyond: rock needles and a huge moon
          for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, x = s * (24 + R() * 30), z = -55 + R() * 36, h = 5 + R() * 15; for (let k = 0; k < 4; k++) a.far(x, -6 + h * (k + .5) / 4, z, 4.4 - k * .9, h / 4 + .1, 4.4 - k * .9, k % 2 ? '#2e3868' : '#36427a', 'stone', 0, i, 0); }
          blob(farB(a), -17, 17, -62, 7, 7, 1, '#fff4d8', 'plain', 12);
          for (const [x, y, s] of [[-19, 19, 2], [-15.5, 15, 1.4], [-18, 14, .9]]) a.far(x, y, -60.8, s, s, .2, '#e8d8c0');
          a.sparkle(0, 2, 3, 13, ['#bfe8ff', '#ffffff'], 3, .35);
        }
      };
    }

    function build(F) {
      const P = F.P = {};
      // the landing in two turning parts: the nest in the middle and the ring round it
      P.core = group(F.root, 0, 0, CZ);
      model(P.core, b => {
        for (let k = 0; k < 8; k++) b.box(0, -.7 - k * .001, 0, CORE * 1.9, 1.39, CORE * .78, '#a8b0cc', 'stone', 0, k / 8 * Math.PI);
        for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; b.box(Math.sin(t) * 2.3, .012, Math.cos(t) * 2.3, .8, .012, 1.2, i % 2 ? '#f8b8d0' : '#ffd8e8', 'snow', 0, t, 0); }
        for (let i = 0; i < 4; i++) { const t = i * 1.5708 + .4; b.box(Math.sin(t) * 3.9, .016, Math.cos(t) * 3.9, .34, .012, 1.9, '#7ac8c8', 'stone', 0, t, 0); }
        ringBoxes(44, CORE - .2, (x, z, t, i) => b.box(x, .02, z, .7, .012, .22, i % 4 ? '#e890b0' : '#ffd86a', 'metal', 0, t, 0));
      });
      P.ring = group(F.root, 0, 0, CZ);
      model(P.ring, (b, l) => {
        ringBoxes(36, (CORE + RIM) / 2, (x, z, t, i) => b.box(x, -.7, z, TAU * (CORE + RIM) / 2 / 36 * 1.02, 1.39 + (i % 2) * .006, RIM - CORE - .1, i % 6 < 3 ? '#a8b0cc' : '#8890b4', 'stone', 0, t, 0));
        ringBoxes(64, RIM - .16, (x, z, t, i) => b.box(x * .99, -.6, z * .99, 1.08, 1.2, .34, i % 2 ? '#6a74a0' : '#7a84b0', 'brick', 0, t, 0));
        for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; b.box(Math.sin(t) * 8.2, .012, Math.cos(t) * 8.2, .3, .012, 3.4, '#e890b0', 'stone', 0, t, 0); l.box(Math.sin(t) * 10.4, .03, Math.cos(t) * 10.4, .34, .05, .34, '#8affe0', 'plain', 0, t + .785); }
      });
      P.tide = F.mesh(F.root, new THREE.RingGeometry(CORE + .1, RIM, 48), F.soft('#5ad8ff', .3), 0, .1, CZ); P.tide.rotation.x = -Math.PI / 2; P.tide.visible = false;
      F.tideGeo = P.tide.geometry;
      // the head: broad, flat, tiny eyes, a mouth like a garage door
      const head = P.head = group(F.root, 0, -1, BACK);
      model(head, (b, l) => {
        blob(b, 0, .8, -.6, 7, 3, 5, SKIN, 'scale', 9);
        blob(b, 0, .2, 2.6, 5.8, 1.9, 2.8, SKIN, 'scale', 6);
        blob(b, 0, -1.4, -1, 5.6, 1.9, 4.2, BELLY, 'plain', 6);
        for (const [x, y, z, s] of [[-3.8, 3.2, -1.8, 1.1], [3, 3.6, -2.4, 1.3], [.4, 3.9, -.6, .9], [-1.8, 3.6, -3.6, 1], [5.4, 2.2, -2, .9], [-5.6, 2, .2, .8]]) blob(b, x, y, z, s, s * .36, s, SKIN_D, 'scale', 3);
        for (let i = 0; i < 7; i++) l.box((i % 2 ? 1 : -1) * (2 + i * .6), 3.35 - i * .28, 1.6 - i * .5, .3, .2, .3, '#8affe0');
        for (const s of [-1, 1]) {
          blob(b, s * 5, 2.4, 2.2, 1.5, 1.45, 1.4, SKIN_D, 'scale', 6);
          for (let i = 0; i < 4; i++) b.box(s * (6.5 + i * .34), -.1 - i * .2, -1.4 - i * .8, .3, 2.6 - i * .4, 1.2, i % 2 ? FIN : FIN_D, 'cloth', 0, s * .3, s * .4);
          b.box(s * 1.2, 1.9, 5.15, .5, .34, .3, SKIN_D, 'scale');
        }
        // an old anchor and hooks stuck in his hide
        b.box(-4.2, 4.2, -1, .3, 2.2, .3, '#8a8aa8', 'metal', 0, 0, .5); b.box(-4.75, 5.2, -1, 1.1, .26, .3, '#8a8aa8', 'metal', 0, 0, .5); b.box(-3.7, 3.4, -1, 1.5, .3, .3, '#8a8aa8', 'metal', 0, 0, .5);
        b.box(4.6, 3.9, -.2, .14, 1.4, .14, '#c8c8d8', 'metal', 0, 0, -.6); b.box(5.1, 4.5, -.2, .6, .14, .14, '#c8c8d8', 'metal');
      }, { dense: .7 });
      P.eyes = [-1, 1].map(s => {
        const e = group(head, s * 5, 2.6, 3.5);
        model(e, (b, l) => { blob(l, 0, 0, 0, .95, .95, .34, '#ffd84a', 'plain', 6); }, { shadow: false });
        const pupil = model(e, (b, l) => { l.box(0, 0, .42, .5, .82, .08, '#160a28'); l.box(.14, .2, .47, .18, .18, .04, '#ffffff'); }, { shadow: false });
        const lid = model(e, b => { b.box(0, 0, 0, 2.3, 1.1, .7, SKIN_D, 'scale'); b.box(0, -.55, .1, 2.3, .14, .7, SKIN, 'scale'); }, { x: 0, y: 1.3, z: .2 });
        return { s, e, pupil, lid };
      });
      const jawTop = P.lip = model(head, (b, l) => { b.box(0, 0, 0, 9, .8, .9, LIP, 'plain'); for (const s of [-1, 1]) b.box(s * 4.8, -.2, -.6, 1, .8, 1.6, LIP); for (let i = -5; i <= 5; i++) b.box(i * .75, -.55, .1, .36, .5, .3, '#fff4e0', 'bone'); }, { x: 0, y: -.1, z: 5.1 });
      P.jaw = group(head, 0, -.7, .6);
      model(P.jaw, b => {
        blob(b, 0, -.8, 2.2, 5.2, 1.2, 2.8, SKIN, 'scale', 4); b.box(0, -.3, 4.5, 8.4, .8, .9, LIP, 'plain'); for (const s of [-1, 1]) b.box(s * 4.5, -.3, 3.7, 1, .8, 1.8, LIP);
        for (let i = -4; i <= 4; i++) b.box(i * .85, .3, 4.5, .4, .55, .3, '#fff4e0', 'bone');
        b.box(0, -1.2, 4.9, .5, 1.4, .4, SKIN_D, 'scale', -.3);
      });
      model(head, (b, l) => { l.box(0, 0, 0, 8.6, 2.6, .2, '#24082a'); l.box(0, -.5, .14, 4.6, 1.3, .1, '#6a1848'); l.box(0, -.8, .22, 2.4, .7, .08, '#c8406a'); }, { x: 0, y: -.8, z: 3.9 });
      // barbels on the chin and the two great whiskers
      P.barbels = [-3, -1.2, 1.2, 3].map((x, i) => { const g = group(P.jaw, x, -1.5, 3.6); model(g, b => { for (let k = 0; k < 5; k++) b.box(0, -k * .42, k * .06, .34 - k * .05, .46, .34 - k * .05, k % 2 ? SKIN_L : SKIN); }); return g; });
      P.whisk = [-1, 1].map(s => ({ s, segs: Array.from({ length: 14 }, (_, i) => model(F.root, (b, l) => { const w = 1.3 - i * .068; b.box(0, 0, .5, w, w * .8, 1, i % 2 ? SKIN_L : '#e8d8ff', 'scale'); if (i === 13) { blob(l, 0, 0, 1, .42, .42, .42, '#8affe0', 'plain', 3); } }, { see: true })), tip: [s * 7, 4, -7] }));
      // the back and dorsal fin, and a tail that comes up on either side
      model(F.root, b => {
        blob(b, 0, -5.4, BACK - 7, 5.4, 3.6, 5, SKIN, 'scale', 6);
        for (let i = 0; i < 9; i++) { const h = 5.6 - Math.abs(i - 3) * .75; b.box(0, -2.6 + h / 2 - Math.max(0, i - 5) * .5, BACK - 5 - i * .66, .5, h, .7, i % 2 ? FIN : FIN_D, 'cloth', -.24); b.box(0, -2.6 + h - Math.max(0, i - 5) * .5, BACK - 5 - i * .66 - h * .12, .26, .9, .26, SKIN_L, 'bone', -.3); }
      }, { dense: .6 });
      P.tail = group(F.root, 15, -9, 0);
      model(P.tail, b => {
        for (let i = 0; i < 5; i++) b.box(0, i * 1.5, 0, 2.6 - i * .3, 1.6, 2 - i * .26, i % 2 ? SKIN : SKIN_D, 'scale');
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.box(s * (.8 + i * .9), 8 + i * .66, 0, 1.2, 2.6 - i * .4, .34, i % 2 ? FIN : FIN_D, 'cloth', 0, 0, -s * .6);
      }, { see: true });
      P.tail.visible = false;
      // the egg on its nest, with a gauge of warmth round it
      model(F.root, b => {
        for (let k = 0; k < 3; k++) ringBoxes(18 - k * 2, 1.5 - k * .2, (x, z, t, i) => b.box(x, .14 + k * .2, z, .62, .2, .26, (i + k) % 2 ? '#a8783a' : '#8a5a2a', 'wood', .1 * (i % 3 - 1), t + .4 * (i % 2), 0));
        b.box(0, .5, 0, 1.7, .2, 1.7, '#f8e0b0', 'fur');
        for (let i = 0; i < 6; i++) { const t = i * 1.05; b.box(Math.sin(t) * 1.2, .72, Math.cos(t) * 1.2, .14, .5, .34, i % 2 ? '#ff8ac0' : '#8affe0', 'cloth', .5, t, 0); }
      }, { x: EGG[0], z: EGG[1], see: true });
      const egg = P.egg = group(F.root, EGG[0], .6, EGG[1]);
      model(egg, (b, l) => {
        for (const [y, w] of [[.18, 1.0], [.46, 1.26], [.78, 1.34], [1.1, 1.22], [1.4, 1.0], [1.66, .72], [1.86, .4]]) { b.box(0, y, 0, w, .33, w * .74, '#fff6e8', 'plain'); b.box(0, y, 0, w * .74, .33, w, '#fff6e8', 'plain'); }
        for (const [x, y, z, c] of [[.46, .9, .52, '#8affe0'], [-.5, 1.2, .4, '#ff9ac8'], [.1, 1.5, .44, '#8ac8ff'], [-.2, .5, .66, '#ffd86a'], [.64, .5, -.2, '#ff9ac8'], [-.66, .8, -.14, '#8affe0']]) l.box(x, y, z, .24, .24, .1, c, 'plain', 0, 0, .785);
      }, { see: true });
      P.cracks = Array.from({ length: 3 }, (_, k) => { const g = model(egg, (b, l) => { for (let i = 0; i < 5; i++) l.box((i % 2 ? .12 : -.12) + [0, -.34, .36][k], 1.6 - i * .2 - k * .2, .7 - Math.abs(i - 2) * .04, .08, .26, .04, '#4a2a68', 'plain', 0, 0, i % 2 ? .8 : -.8); }, { shadow: false }); g.visible = false; return g; });
      P.warm = F.cue('#ffb04a', 2.55); P.warm.position.set(EGG[0], .08, EGG[1]);
      P.warmGems = Array.from({ length: 10 }, (_, i) => { const t = i / 10 * TAU, g = model(F.root, (b, l) => { l.box(0, 0, 0, .32, .5, .32, i % 2 ? '#ffd86a' : '#ff9a3a', 'plain', 0, .785); l.box(0, .36, 0, .18, .26, .18, '#fff4c0', 'plain', 0, .785); }, { x: EGG[0] + Math.sin(t) * 2.5, y: .3, z: EGG[1] + Math.cos(t) * 2.5, shadow: false }); g.visible = false; return g; });
      // the baby spirit: a tiny dragon-fish of light
      const sp = P.spirit = group(F.root);
      model(sp, (b, l) => { blob(l, 0, 0, 0, .5, .46, .66, '#bff8ff', 'plain', 5); blob(l, 0, .06, .7, .36, .34, .34, '#ffffff', 'plain', 3); for (const s of [-1, 1]) { l.box(s * .2, .2, .98, .14, .18, .06, '#20305a'); l.box(s * .5, -.1, 1, .5, .07, .07, '#8affe0', 'plain', 0, s * .5, -s * .2); l.box(s * .22, .56, .55, .1, .42, .1, '#ff9ac8', 'plain', -.3, 0, -s * .3); } }, { shadow: false });
      P.spWings = [-1, 1].map(s => { const g = group(sp, s * .4, .1, 0); model(g, (b, l) => { for (let i = 0; i < 3; i++) l.box(s * (.3 + i * .3), i * .1, -i * .14, .4, .08, .6 - i * .14, i % 2 ? '#8affe0' : '#ffb8e0'); }, { shadow: false }); return { g, s }; });
      P.spTail = Array.from({ length: 6 }, (_, i) => model(F.root, (b, l) => { const w = .44 - i * .06; l.box(0, 0, 0, w, w, w, ['#bff8ff', '#8affe0', '#ffb8e0'][i % 3], 'plain', .6, .6); }, { shadow: false }));
      P.spHalo = F.mesh(sp, F.geo.disc, F.soft('#bff8ff', .25)); P.spHalo.scale.setScalar(1.4); P.spHalo.rotation.x = -.6;
      // the singing stones
      P.stones = STONES.map(([x, z], k) => {
        const g = model(F.root, (b, l) => {
          b.box(0, .06, 0, 2, .12, 2, '#56608a', 'stone'); b.box(0, .16, 0, 1.6, .1, 1.6, '#6a74a0', 'stone');
          for (let i = 0; i <= k; i++) l.box((i - k / 2) * .42, .23, .56, .24, .06, .24, HUES[k], 'plain', 0, .785);
          l.box(0, .22, -.14, .8, .05, .8, HUES[k], 'plain', 0, .785); l.box(0, .235, -.14, .4, .05, .4, '#ffffff', 'plain', 0, .785);
        }, { x, z, shadow: false });
        const beam = F.mesh(F.root, F.geo.box, F.soft(HUES[k], .3), x, 3, z); beam.scale.set(1.2, 6, 1.2); beam.visible = false;
        const ring = F.cue(HUES[k], 1.3); ring.position.set(x, .28, z);
        return { g, beam, ring, flash: 0 };
      });
      P.pan = group(F.root);
      model(P.pan, (b, l) => { b.box(0, 0, 0, 5, .4, 5, '#3a3a4a', 'metal'); b.box(0, .3, 0, 5.4, .3, 4.2, '#55556a', 'metal'); b.box(0, .3, 0, 4.2, .34, 5.4, '#55556a', 'metal'); b.box(0, .2, 3.8, .8, .4, 3, '#6a4030', 'wood'); l.box(0, .5, 0, 3.6, .14, 3.2, '#ffd84a'); l.box(.4, .6, -.3, 1.6, .14, 1.6, '#ff9a2a'); }, { shadow: false });
      P.pan.visible = false;
      P.zzz = Array.from({ length: 4 }, () => { const g = model(F.root, (b, l) => { l.box(0, .5, 0, 1, .2, .16, '#ffffff'); l.box(0, -.5, 0, 1, .2, .16, '#ffffff'); l.box(0, 0, 0, .2, 1.2, .16, '#ffffff', 'plain', 0, 0, -.8); }, { shadow: false }); g.visible = false; return g; });
      F.rainer = rainField(F, '#a8d8ff', 200);
    }

    const phaseOf = F => F.S.pips >= 5 ? 1 : F.S.pips >= 3 ? 2 : 3;
    const hitsNeed = F => 4 + Math.floor((F.players() - 1) / 2);
    const tideDip = F => F.move() === 'tide' && !F.dead ? ease((F.S.mt - 1.9) / .45) * (1 - ease((F.S.mt - 4.9) / .6)) : 0;
    const floorAt = (F, x, z) => hyp(x, z - CZ) > CORE ? -DIP * tideDip(F) : 0;
    const stoneAt = (F, k) => turnBy(STONES[k][0], STONES[k][1], F.P.spin ?? 0);
    const songOf = S => { const v = Math.floor(S.song / 100); const R = seeded(v * 7 + 2), pool = [0, 1, 2], out = []; while (pool.length) out.push(pool.splice(Math.floor(R() * pool.length), 1)[0]); return out; };
    const songSt = S => Math.floor(S.song / 10) % 10, songAt = S => S.song % 10;
    const setSong = (S, st, at) => S.song = Math.floor(S.song / 100) * 100 + st * 10 + at;

    const moves = {
      slam: { dur: 6.6, at: F => { const x0 = F.S.side * 3.4, z0 = -9, d = angle(F.S.ax - x0, F.S.az - z0), len = clamp(hyp(F.S.ax - x0, F.S.az - z0) + .8, 6, 20); return [[.1, { x: x0, z: z0, dir: r2(d), len: r1(len), width: 2.5, time: 1.35, color: '#5ad8ff', dmg: 19, knock: 13, tag: ['swallow', 3] }]]; } },
      twin: { dur: 5.4, at: F => [1, -1].map((m, i) => { const [ax, az] = twinAim(F.S, m), x0 = F.S.side * m * 3.4, d = angle(ax - x0, az + 9), len = clamp(hyp(ax - x0, az + 9) + .8, 6, 20); return [.1 + i * .7, { x: r1(x0), z: -9, dir: r2(d), len: r1(len), width: 2.5, time: 1.3, color: '#5ad8ff', dmg: 17, knock: 13, tag: ['swallow', 3] }]; }) },
      tail: { dur: 4.2, at: F => { const s = F.S.side; return [[.2, { x: s * 12.5, z: r1(F.S.az), dir: r2(-s * Math.PI / 2), len: 25, width: 3.4, time: 1.5, color: '#8a7aff', dmg: 19, knock: 14 }]]; } },
      wave: { dur: 3.8, at: () => [0, 1, 2].map(k => [.2 + k * 1, { x: 0, z: -12, r: 15 + k * 6, width: 10.6 + k * 5.4, time: 1.4, color: '#bfe8ff', fx: 'wave', dmg: 15, knock: 12 }]) },
      pull: { dur: 5, at: F => [0, 1, 2, 3, 4, 5].map(k => { const R = seeded(F.S.seq * 5 + k); return [.4 + k * .55, { x: r1((R() - .5) * 15), z: r1(-2 + R() * 12), r: 1.7, time: 1.25, color: '#8affe0', dmg: 13, knock: 7 }]; }) },
      gulp: { dur: 6.4, at: () => [[.1, { x: EGG[0], z: EGG[1], r: 3, time: 1.9, color: '#ff5a9a', dmg: 17, knock: 12 }]] },
      tide: { dur: 6 }
    };
    const PLAN = [null, ['slam', 'tail', 'gulp', 'wave', 'slam', 'pull'], ['slam', 'pull', 'gulp', 'twin', 'tide', 'tail', 'slam', 'wave'], ['twin', 'slam', 'tide', 'gulp', 'wave', 'slam', 'tail', 'pull']];
    const twinAim = (S, m) => m > 0 ? [S.ax, S.az] : [-S.ax, S.az > 3 ? S.az - 4.5 : S.az + 4.5];

    // the whisker tip lands here
    const tipAt = S => { const x0 = S.side * 3.4, z0 = -9, d = angle(S.ax - x0, S.az - z0), len = clamp(hyp(S.ax - x0, S.az - z0) + .8, 6, 20) - .8; let x = x0 + Math.sin(d) * len, z = z0 + Math.cos(d) * len; const k = hyp(x, z - 3); if (k > 10.2) { x *= 10.2 / k; z = 3 + (z - 3) * 10.2 / k; } return [x, z]; };
    const spiritHome = t => [EGG[0] + Math.sin(t * 1.3) * 2.6, EGG[1] + Math.cos(t * 1.3) * 2.6];

    function host(F, dt) {
      const S = F.S, ph = phaseOf(F), alive = F.alive(), list = F.sorted();
      S.stT += dt;
      S.stones = F.has('lullaby_stones') ? 1 : 0;
      if (ph > 1) S.spin = r2((S.spin + dt * (ph === 2 ? .2 : .3) * ease((F.since('split', true) - 2) / 2)) % (TAU * 40));
      const hurt = (how) => { F.pip(1); if (S.pips <= 0) S.out = how; };
      // warmth: dancing beside the egg, and the hatching
      const dancers = alive.filter(q => q.emote === 1 && hyp(q.x - EGG[0], q.z - EGG[1]) < 4).length;
      // 0..1 is warmth; 2 means hatched, which waits for the fight to be under way
      if (S.st !== 2 && S.warm < 2) S.warm = clamp(S.warm + (dancers ? dt * (.1 + dancers * .03) : -dt * .006), 0, 1);
      if (S.warm >= 1 && S.pips <= 5) S.warm = 2;
      // riding the hatchling into his forehead
      if (S.ride > 0) { S.ride += dt; if (S.ride > 1.5 && S.ride - dt <= 1.5) hurt(2); if (S.ride > 4) S.ride = -10; }
      else if (S.ride < 0) S.ride = Math.min(0, S.ride + dt);        // the little one needs its breath back
      else if (S.warm >= 2 && S.pips > 0) {
        const [hx, hz] = spiritHome(S.t);
        const rider = alive.find(q => hyp(q.x - hx, q.z - hz) < 1.7);
        if (rider) { S.ride = .01; S.rider = list.findIndex(q => q.peer === rider.peer); S.rx = r1(rider.x); S.rz = r1(rider.z); }
      }
      // the lullaby: three stones, played back in the order they hum
      if (S.stones && S.pips > 0 && S.st !== 2) {
        S.songT += dt;
        const state = songSt(S);
        if (state === 0 && S.songT > 3.5) { S.song += 100; setSong(S, 1, 0); S.songT = 0; }
        else if (state === 1 && S.songT > 3.4) { setSong(S, 2, 0); S.songT = 0; }
        else if (state === 2) {
          const order = songOf(S), at = songAt(S);
          F.on = F.on ?? [0, 0, 0];
          STONES.forEach((_, k) => {
            const [x, z] = stoneAt(F, k);
            const stood = alive.some(q => hyp(q.x - x, q.z - z) < 1.15);
            const struck = F.struck(x, floorAt(F, x, z), z, .9, 1.2).length;
            F.on[k] = stood ? F.on[k] + dt : 0;
            if (songSt(S) !== 2 || !(struck || (F.on[k] > .45 && F.on[k] - dt <= .45))) return;
            if (order[songAt(S)] === k) {
              setSong(S, 2, songAt(S) + 1); S.songT = 0;
              if (songAt(S) >= 3) { setSong(S, 0, 0); S.songT = -2; hurt(0); if (S.st === 1) S.st = 0; }
            } else if (!(songAt(S) > 0 && order[songAt(S) - 1] === k)) setSong(S, 2, 0);
          });
          if (S.songT > 16) { setSong(S, 0, 0); S.songT = 0; }
        }
      }
      // his own business
      if (!S.mv && S.st !== 2) {
        S.gap += dt;
        if (F.was !== ph) { if (F.was) S.gap = -3; F.was = ph; }
        if (S.gap > [0, .9, .6, .4][ph] && alive.length && S.pips > 0) {
          const key = PLAN[ph][S.turn % PLAN[ph].length]; S.turn++; S.gap = 0;
          const p = alive[S.seq % alive.length];
          S.side = p.x < -1 ? -1 : p.x > 1 ? 1 : (S.turn % 2 ? 1 : -1);
          F.start(key, { ax: r1(clamp(p.x, -9, 9)), az: r1(clamp(p.z, -5, 12)) });
          S.st = 0; S.stT = 0; S.claw = 0;
        }
      }
      const mv = F.move();
      // the windows where he can be hurt
      if (S.st === 0 && ((mv === 'slam' && S.mt > 1.6) || (mv === 'gulp' && S.mt > 1.2)) && S.claw === 0) { S.st = 1; S.stT = 0; F.got = 0; }
      if (S.st === 1) {
        if (F.hits && ++F.got >= hitsNeed(F)) { hurt(1); S.claw = 1; S.st = 3; S.stT = 0; if (mv === 'gulp') S.mt = Math.max(S.mt, 5.7); else S.mt = Math.max(S.mt, 5.5); }
        else if (mv === 'slam' && S.mt > 5.4) { S.st = 0; S.claw = 1; }
        else if (mv === 'gulp' && S.mt > 5.6) {
          // nobody stopped him: a crack in the shell, or the egg itself
          S.claw = 1; S.st = 0; S.egg++;
          if (S.egg >= 2) { S.st = 2; S.stT = 0; S.mv = 0; F.got = 0; }
        }
        else if (!mv) S.st = 0;
      } else if (S.st === 2) {
        if (F.hits && ++F.got >= hitsNeed(F) + 1) { S.st = 3; S.stT = 0; S.egg = 1; S.gap = -1; }
        else if (S.stT > 12) { S.st = 3; S.stT = 0; S.egg = 1; S.gap = -1; }
      } else if (S.st === 3 && S.stT > 1.6) S.st = 0;
    }

    const weak = F => {
      const S = F.S;
      if (S.st === 2 && S.stT > .8) return { x: 0, y: 0, z: -6.6, r: 2.4, height: 3 };
      if (S.st !== 1) return null;
      if (F.move() === 'gulp') return S.mt > 2.2 ? { x: 0, y: 0, z: -6.6, r: 2.4, height: 3 } : null;
      if (S.mt < 1.6 || S.mt > 5.4) return null;
      const [x, z] = tipAt(S); return { x, y: floorAt(F, x, z), z, r: 1.6, height: 1.6 };
    };

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), mt = S.mt, ph = phaseOf(F), intro = F.b.intro, dead = F.dead, out = Math.max(0, S.out);
      const rise = intro > 0 ? 1 - ease((3.4 - intro) / 2.4) : 0;
      S.stones = F.has('lullaby_stones') ? 1 : 0;
      // the floor turns, and the tide takes the outer ring under
      const split = ph > 1 && !dead, since = F.since('split', ph > 1);
      P.spin = P.spin ?? S.spin;
      if (split) P.spin += dt * (ph === 2 ? .2 : .3) * ease((since - 2) / 2);
      if (!dead) P.spin += (S.spin - P.spin) * Math.min(1, dt * (F.host ? 30 : 3));
      const dip = tideDip(F);
      F.floor('core', { yaw: r2(-P.spin * 1.4) }); F.floor('ring', { yaw: r2(P.spin), y: r2(-DIP * dip) });
      P.core.rotation.y = -P.spin * 1.4; P.ring.rotation.y = P.spin; P.ring.position.y = -DIP * dip;
      if (split && F.changed('split', since > 2) && since > 2) { F.shake(.8); F.tone(70, 40, 2, 'sawtooth', .22); for (let i = 0; i < 20; i++) F.emit(Math.sin(i / 20 * TAU) * CORE, .2, CZ + Math.cos(i / 20 * TAU) * CORE, ['#bfe8ff', '#ffffff'], { n: 6, speed: 3, up: 5, life: .9, size: .18 }); }
      P.tide.visible = mv === 'tide' && !dead && mt < 5.5;
      if (P.tide.visible) {
        P.tide.material.opacity = mt < 1.9 ? (Math.sin(mt * (8 + mt * 7)) > 0 ? .45 : .12) : .5; P.tide.position.y = mt < 1.9 ? .1 : -.12;
        if (F.changed('tideSay', S.seq)) { ctx.callout?.('THE TIDE! GET TO THE NEST!'); F.tone(300, 90, 1.8, 'sine', .2); F.say('Undertow', 'Tide is coming IN, little fish!', '#8ac8ff'); }
        if (mt > 2.2 && mt < 4.8) {
          const me = F.me();
          if (me && me.y < -.35 && hyp(me.x, me.z - CZ) > CORE) { const d = hyp(me.x, me.z - CZ); ctx.push?.((me.z - CZ) / d * 2.4, -me.x / d * 2.4); }
          F.touch('tide' + S.seq, q => q.y < -.35 && hyp(q.x, q.z - CZ) > CORE, { dmg: 13, knock: 0 });
          if (Math.random() < dt * 60) { const a = rand(0, TAU), rr = rand(CORE + .4, RIM); F.emit(Math.sin(a) * rr, -.1, CZ + Math.cos(a) * rr, ['#bfe8ff', '#ffffff', '#5ad8ff'], { n: 2, speed: 2, up: 1.5, life: .5, size: .16 }); }
        }
      }
      // where his head is
      let hx = Math.sin(t * .5) * .8, hy = .2 + Math.sin(t * 1.2) * .3, hz = BACK, pitch = Math.sin(t * .9) * .025, roll = Math.sin(t * .6) * .02, yaw = 0, jaw = .14 + Math.max(0, Math.sin(t * 1.4)) * .14, sc = BIG;
      let lids = .18;
      const gulp = mv === 'gulp' && !dead ? bump(mt, .2, 6.9, .9) : 0, held = S.st === 2 && !dead ? ease(S.stT / .8) : 0, stun = S.st === 3 && !dead ? bump(S.stT, 0, 1.6, .25) : 0;
      const near = Math.max(gulp, held);
      hz += near * 3.4; hy += near * .7; jaw = lerp(jaw, held ? .12 + Math.sin(t * 7) * .05 : .7, near); pitch += near * -.04;
      if (stun) { hz -= stun * 2.5; roll += Math.sin(t * 26) * .09 * stun; pitch -= stun * .18; jaw = .5 * stun; lids = .8; }
      if (mv === 'wave' && !dead) { pitch -= bump(mt, 0, 1.4, .6) * .22; hy += bump(mt, 0, 1.4, .6) * 2.4 - bump(mt, 1.4, 2.4, .3) * 1.6; jaw = lerp(jaw, .5, bump(mt, .2, 2.6, .4)); }
      if (mv === 'pull' && !dead) { const k = bump(mt, .2, 4.6, .6); jaw = lerp(jaw, .85 + Math.sin(t * 9) * .05, k); hz += k * 2.6; pitch += k * .08; }
      hy -= rise * 12; if (S.ride > 1.45 && S.ride < 2.4) { lids = .85; roll += Math.sin(t * 30) * .06; hz -= .8; }
      const singing = songSt(S) === 2 && songAt(S) > 0; if (singing) lids = Math.max(lids, songAt(S) * .24);
      if (S.stones && S.pips < 5 && !dead) lids = Math.max(lids, (5 - S.pips) * .11);
      if (dead) {
        const k = ramp(dead, .4, 4.2);
        if (out === 0) { lids = 1; roll = ramp(dead, .8, 3) * .55; hy = -.9 - k * 4.6; jaw = .2 + Math.sin(dead * 2.2) * .12; hz = BACK - k * 2; }
        else if (out === 1) { jaw = dead < 1.8 ? .9 + Math.sin(dead * 30) * .08 : .2; lids = .7; pitch = dead < 1.8 ? -.2 : .5 * ramp(dead, 1.8, 2.8); hy = -.9 - ramp(dead, 2.2, 4) * 13; hz = BACK - ramp(dead, 1.8, 3.8) * 4; }
        else { pitch = bump(dead, 1.4, 4.4, .8) * .24; lids = .55 + Math.sin(dead * 3) * .1; hy -= ramp(dead, 2.8, 4.6) * 2.2; }
      }
      P.head.position.set(hx, hy, hz); P.head.rotation.set(pitch, yaw, roll); P.head.scale.setScalar(sc);
      P.jaw.rotation.x = jaw * .5; P.lip.position.y = -.1 + jaw * .7;
      P.eyes.forEach(e => {
        const me = F.me();
        e.pupil.position.set(dead ? 0 : clamp(((me?.x ?? 0) - e.s * 5) * .03, -.35, .35), ph === 3 ? -.05 : 0, 0); e.pupil.scale.x = ph === 3 || near ? .55 : 1;
        const blink = !dead && (t + e.s * .2) % 5.3 < .15 ? 1 : lids;
        e.lid.position.y = 1.5 - blink * 1.45; e.lid.rotation.z = e.s * (ph === 3 ? .34 : stun ? -.3 : .1);
      });
      P.barbels.forEach((g, i) => { g.rotation.z = Math.sin(t * 2 + i * 1.7) * .18; g.rotation.x = -jaw * .3 + Math.sin(t * 1.4 + i) * .1; });
      // whiskers
      P.whisk.forEach(w => {
        const root = [hx + w.s * 4.1 * BIG, hy + .5 * BIG, hz + 4.6 * BIG];
        let tip = [w.s * (8.6 + Math.sin(t * 1.1 + w.s) * 1.4), 3.2 + Math.sin(t * 1.7 + w.s * 2) * 1.6 - rise * 10, -7.6 + Math.cos(t * .9) * 1.2], lift = 3.4, lie = 0;
        const hits = (mv === 'slam' && w.s === S.side) || mv === 'twin';
        if (hits && !dead) {
          let x, z, lag = 0, out = 5.5;
          if (mv === 'slam') [x, z] = tipAt(S);
          else { const m = w.s === S.side ? 1 : -1; [x, z] = twinAim(S, m); lag = m > 0 ? 0 : .7; out = 4.6; }
          const up = ramp(mt - lag, .1, 1.1), down = clamp((mt - lag - 1.3) / .15, 0, 1) ** 2, back = ramp(mt, out, out + .9);
          const high = [w.s * 5, 9.5, -5];
          tip = mixAll(mixAll(mixAll(tip, high, up), [x, floorAt(F, x, z) + .42 + (S.st === 1 && F.weakOpen ? Math.sin(t * 14) * .1 : 0), z], down), tip, back);
          lie = down * (1 - back); lift = lerp(3.4, 1.4, lie);
        }
        if (stun) tip = mixAll(tip, [w.s * 10, 7, -9], stun * (hits ? 0 : 1));
        if (dead) { const k = ramp(dead, .3, 1.6); tip = mixAll(tip, [w.s * 9, hy - 2, -8], k); lift = 3.4 * (1 - k); }
        const mid = [(root[0] + tip[0]) / 2 + w.s * (2.6 - lie * 1.6), Math.max(root[1], tip[1]) + lift - lie * 1.1, (root[2] + tip[2]) / 2];
        const at = u => { const v = 1 - u; return [v * v * root[0] + 2 * v * u * mid[0] + u * u * tip[0], v * v * root[1] + 2 * v * u * mid[1] + u * u * tip[1] + Math.sin(u * 9 - t * 3) * .25 * (1 - lie) * u, v * v * root[2] + 2 * v * u * mid[2] + u * u * tip[2]]; };
        let a = at(0);
        w.segs.forEach((g, i) => { const b = at((i + 1) / 14); span(g, ...a, ...b); g.scale.z *= 1.12; a = b; g.visible = hy > -8; });
      });
      if (mv === 'slam' && !dead && mt > 1.45 && F.changed('slam', S.seq)) { const [x, z] = tipAt(S); F.shake(.55); F.tone(130, 45, .6, 'square', .18); F.emit(x, .4, z, ['#bfe8ff', '#ffffff', '#5ad8ff'], { n: 60, speed: 8, up: 6, life: .8, size: .22 }); F.ring(x, .2, z, '#5ad8ff', 3.4, .4); }
      // the tail
      P.tail.visible = mv === 'tail' && !dead;
      if (P.tail.visible) {
        const up = ramp(mt, .1, 1.1), sweep = ramp(mt, 1.75, 2.35), down = ramp(mt, 2.9, 3.9), s = S.side;
        P.tail.position.set(s * 13.4, -10 + up * 7.5 - down * 8, S.az);
        P.tail.rotation.set(0, 0, s * (lerp(-.15, -.4, up) + sweep * 1.85 - down), 'XYZ');
        if (mt > 1.8 && F.changed('tail', S.seq)) { F.shake(.5); F.tone(100, 400, .4, 'sawtooth', .14); for (let i = -8; i <= 8; i += 2) F.emit(i, .4, S.az, ['#bfe8ff', '#ffffff'], { n: 7, speed: 4, up: 4, life: .6, size: .18 }); }
      }
      if (mv === 'pull' && !dead && mt > .8 && mt < 4.4) {
        ctx.push?.(0, -2.7);
        if (Math.random() < dt * 40) F.emit(rand(-10, 10), rand(.2, 2), rand(0, 13), ['#8affe0', '#ffffff'], { n: 2, speed: .5, up: 0, g: 0, life: .5, size: .12 });
      }
      // the egg
      const gone = S.st === 2 && !dead;
      const eggAt = gone ? [hx, hy - .9, hz + 5.4 * BIG] : [EGG[0], .6, EGG[1]];
      P.eggAt = P.eggAt ?? [...eggAt];
      const q = dt ? Math.min(1, dt * 7) : 1; for (let i = 0; i < 3; i++) P.eggAt[i] += (eggAt[i] - P.eggAt[i]) * q;
      P.egg.position.set(...P.eggAt);
      const hatched = S.warm >= 2;
      P.egg.rotation.z = Math.sin(t * (2 + S.warm * 3)) * (.03 + Math.min(1, S.warm) * .09); P.egg.scale.setScalar(1 + Math.sin(t * 3) * .02);
      P.egg.visible = !(hatched && dead && out === 2);
      P.cracks.forEach((g, k) => g.visible = k < S.egg || (hatched && k < 2));
      if (F.changed('egg', S.egg) && S.egg > 0 && !dead) { F.shake(.4); F.tone(900, 300, .25, 'square', .16); F.emit(EGG[0], 2, EGG[1], ['#fff6e8', '#8affe0'], { n: 30, speed: 5, up: 4, life: .8, size: .18 }); F.float(EGG[0], 3, EGG[1], S.egg >= 2 ? 'SNATCHED!' : 'CRACK!', '#ff9ac8'); }
      P.warm.visible = !dead && !hatched; P.warm.userData.fill.material.opacity = .04 + Math.min(1, S.warm) * .3; P.warm.userData.rim.material.opacity = .25 + Math.min(1, S.warm) * .7;
      P.warmGems.forEach((g, i) => { g.visible = !dead && !hatched && i < Math.round(Math.min(1, S.warm) * 10); if (g.visible) g.position.y = .3 + Math.abs(Math.sin(t * 4 + i)) * .14; });
      if (!dead && !hatched && F.changed('warmth', Math.floor(S.warm * 5)) && S.warm > F.lastWarm) { F.tone(400 + S.warm * 500, 500 + S.warm * 500, .15, 'sine', .14); F.emit(EGG[0], 2.6, EGG[1], ['#ffd86a', '#ff9a3a'], { n: 12, speed: 2, up: 3, g: -1, life: 1, size: .14 }); }
      F.lastWarm = S.warm;
      // the hatchling: circles the nest, or flies with a goblin on its back
      const riding = S.ride > 0 && S.ride < 1.6;
      const [sx, sz] = spiritHome(t);
      let sp = [sx, 1.6 + Math.sin(t * 3) * .25, sz], face = angle(Math.cos(t * 1.3), -Math.sin(t * 1.3));
      const brow = [hx, hy + 4.4 * BIG, hz + 4 * BIG];
      if (riding) {
        const u = clamp(S.ride / 1.5, 0, 1);
        sp = [lerp(S.rx, brow[0], u), lerp(1, brow[1], u) + Math.sin(u * Math.PI) * 6, lerp(S.rz, brow[2], u)]; face = angle(brow[0] - S.rx, brow[2] - S.rz);
      } else if (S.ride >= 1.6) { const u = clamp((S.ride - 1.6) / 2.2, 0, 1); sp = mixAll(brow, sp, ease(u)); sp[1] += Math.sin(u * Math.PI) * 3; }
      if (dead && out === 2) { const u = dead; sp = [Math.sin(u * 3) * (4 - u * .6), 2 + u * 2.4, -4 + Math.cos(u * 3) * 3]; face = u * 3 + 1.57; }
      P.spirit.visible = hatched && (!dead || out === 2);
      P.spirit.position.set(...sp); P.spirit.rotation.y = face; P.spirit.scale.setScalar(dead && out === 2 ? 1 + ramp(dead, .5, 3) * 2 : 1);
      P.spWings.forEach(w => w.g.rotation.z = w.s * Math.sin(t * 14) * .5);
      P.trailPts = P.trailPts ?? [];
      P.trailPts.unshift([...sp]); if (P.trailPts.length > 40) P.trailPts.pop();
      P.spTail.forEach((g, i) => { g.visible = P.spirit.visible; const p = P.trailPts[Math.min(P.trailPts.length - 1, (i + 1) * 4)]; g.position.set(p[0], p[1] + Math.sin(t * 6 + i) * .1, p[2]); g.rotation.y = t * 3 + i; });
      if (hatched && !dead && Math.random() < dt * 16) F.emit(sp[0], sp[1], sp[2], ['#bff8ff', '#ffb8e0', '#ffffff'], { n: 1, speed: .6, up: .4, g: 0, life: .9, size: .12 });
      // the rider is carried by their own device
      const mine = F.sorted().findIndex(p => p.peer === F.me()?.peer);
      if (riding && !dead && mine === S.rider) { ctx.pin?.({ x: sp[0], y: sp[1] + .2, z: sp[2], face }); F.pinned = true; }
      else if (F.pinned) { F.pinned = false; ctx.pin?.(null); ctx.place?.(S.rx, 0, S.rz, Math.PI); }
      if (F.changed('riding', riding) && riding) { F.tone(500, 1600, 1.2, 'sine', .18); ctx.callout?.('RIDE THE HATCHLING!'); }
      if (F.changed('struckBy', S.ride >= 1.5) && S.ride >= 1.5) { F.shake(.7); F.tone(1600, 200, .5, 'square', .16); F.emit(...brow, ['#bff8ff', '#ffffff', '#ffd86a'], { n: 90, speed: 10, up: 5, life: 1, size: .26 }); }
      if (F.changed('hatch', hatched) && hatched && !dead) { F.say('Undertow', 'It HATCHED? Aww. No, wait. Still breakfast!', '#8ac8ff'); ctx.banner?.('THE EGG HATCHES!', 'Walk into the little spirit to ride it', '#bff8ff'); F.emit(EGG[0], 2, EGG[1], ['#fff6e8', '#bff8ff', '#ffb8e0'], { n: 80, speed: 8, up: 7, life: 1.2, size: .22 }); [523, 659, 784, 1046, 1318].forEach((f, i) => F.tone(f, f, .5, 'triangle', .13, i * .1)); }
      // the singing stones
      const order = songOf(S), state = songSt(S), at = songAt(S);
      const humming = state === 1 && S.songT > .3 ? Math.floor((S.songT - .3) / 1) : -1;
      if (humming >= 0 && humming < 3 && (S.songT - .3) % 1 < .8 && F.changed('hum', S.song + humming * 1000)) { const f = NOTES[order[humming]]; F.tone(f, f, .8, 'sine', .22); F.tone(f * 2, f * 2, .5, 'sine', .07); }
      if (F.changed('sung', at + Math.floor(S.song / 100) * 10) && at > 0) { const k = order[at - 1]; P.stones[k].flash = .7; F.tone(NOTES[k], NOTES[k], .9, 'sine', .24); F.emit(stoneAt(F, k)[0], 1, stoneAt(F, k)[1], [HUES[k], '#ffffff'], { n: 30, speed: 4, up: 5, life: 1, size: .18 }); }
      P.stones.forEach((st, k) => {
        const on = S.stones && !dead && intro <= 0;
        const [kx, kz] = stoneAt(F, k), ky = floorAt(F, kx, kz);
        st.g.position.x = kx; st.g.position.z = kz; st.beam.position.set(kx, 3 + ky, kz); st.ring.position.set(kx, .28 + ky, kz);
        st.flash = Math.max(0, st.flash - dt);
        const lit = (humming >= 0 && humming < 3 && order[humming] === k && (S.songT - .3) % 1 < .8) || st.flash > 0;
        st.beam.visible = !!on && lit; st.beam.rotation.y = t * 2;
        st.ring.visible = !!on && (state === 2 || lit); st.ring.scale.setScalar(1.3 + (lit ? .4 : Math.sin(t * 3) * .05)); st.ring.userData.rim.material.opacity = lit ? 1 : .45;
        st.g.position.y = (lit ? .14 : 0) + ky;
      });
      if (F.changed('songOpen', state) && state === 2 && S.stones && !dead) ctx.callout?.('SING IT BACK!');
      if (F.changed('songOn', state === 1) && state === 1 && Math.floor(S.song / 100) === 1) F.say('Undertow', 'Stop that humming... it makes my whiskers droop...', '#8ac8ff');
      // talking
      if (F.changed('st', S.st) && !dead) {
        if (S.st === 2) { F.say('Undertow', 'MINE! Now where did I leave my frying pan?', '#8ac8ff'); ctx.callout?.('HE HAS THE EGG! BONK HIS LIP!'); F.shake(.6); F.tone(200, 80, 1, 'sawtooth', .2); }
        if (S.st === 3) { F.tone(500, 90, .7, 'square', .16); F.float(0, 5, -9, 'OOF!', '#ffffff'); }
      }
      if (mv === 'gulp' && F.changed('gulpSay', S.seq) && !dead) { F.say('Undertow', 'Just ONE little omelette...', '#8ac8ff'); F.tone(80, 500, 2, 'sine', .2); ctx.callout?.('STOP HIM! BONK HIS LIP!'); }
      if (F.changed('ph', ph) && !dead) {
        if (ph === 2) { F.say('Undertow', 'Round and round the water goes! In you come!', '#8ac8ff'); ctx.banner?.('THE LANDING TURNS', 'The nest and the ring spin against each other', '#8ac8ff'); F.shake(.8); }
        if (ph === 3) { F.say('Undertow', 'I AM SO HUNGRY I COULD EAT THE SEA!', '#ff9ac8'); ctx.banner?.('FASTER, AND DEEPER', 'Run for the nest when the tide flashes', '#8ac8ff'); F.shake(.8); F.tone(55, 30, 2, 'sawtooth', .24); ctx.flash?.('#8ac8ff'); }
      }
      if (intro <= 2.4 && F.changed('hello', intro <= 2.4)) F.say('Undertow', 'What a lovely egg. I have the butter ready.', '#8ac8ff');
      if (F.changed('tip', t > 11) && t > 11 && !dead && !hatched) F.say('Undertow', 'No dancing by the egg! Warm eggs hatch and ruin breakfast.', '#8ac8ff');
      F.rainer(!dead && ph === 3 ? 1 : 0);
      // the ends
      P.pan.visible = dead > 1.4 && out === 1;
      if (P.pan.visible) { const u = clamp((dead - 1.4) / 1.6, 0, 1); P.pan.position.set(lerp(0, -3, u), lerp(1, .1, u) + Math.sin(u * Math.PI) * 9, lerp(-9, -3.4, u)); P.pan.rotation.set(u * TAU * 2, u * 3, 0); }
      P.zzz.forEach((g, i) => { const u = ((dead * .5 + i * .25) % 1); g.visible = dead > 1.2 && out === 0; g.position.set(hx + 4 + u * 4 + i * .3, hy + 5.4 + u * 6, hz + 6); g.scale.setScalar(.4 + u * 1.4); });
    }
    const mixAll = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

    function death(F, t) {
      const out = Math.max(0, F.S.out);
      if (!F.bye) {
        F.bye = 1;
        F.say('Undertow', ['That song... my mother sang... zzzz...', 'My JAW! Fine! Keep your egg! Keep my PAN!', 'Oh... it looked right at me. It called me Uncle.'][out], '#8ac8ff');
        F.shake(.7); if (out === 0) [262, 330, 392, 330, 262].forEach((f, i) => F.tone(f, f, 1.2, 'sine', .16, i * .5)); else F.tone(120, 40, 1.6, 'sawtooth', .2);
      }
      if (t > 1.4 && F.bye === 1) { F.bye = 2; ctx.banner?.(['SWEET DREAMS', 'JAWS BROKEN LOOSE', 'BORN EARLY, BORN KIND'][out], 'The egg is safe', '#bff8ff'); [392, 523, 659, 784].forEach((f, i) => F.tone(f, f, .8, 'triangle', .12, i * .16)); }
      if (out === 1 && t > 2.4 && F.bye === 2) { F.bye = 3; F.shake(.9); F.tone(80, 30, 1.2, 'sawtooth', .22); for (let i = 0; i < 4; i++) F.ring(0, -5.6, BACK, '#bfe8ff', 6 + i * 3, .6 + i * .2); F.emit(0, -5, BACK + 2, ['#bfe8ff', '#ffffff', '#5ad8ff'], { n: 220, speed: 12, up: 14, life: 1.6, size: .34 }); }
      if (t < 4.5 && Math.random() < F.dt * 14) {
        const x = rand(-9, 9), c = out === 0 ? ['#ffffff', '#bfe8ff'] : out === 1 ? ['#ffd86a', '#bfe8ff'] : ['#ff9ac8', '#8affe0', '#ffd86a', '#8ac8ff'];
        F.emit(x, rand(1, 9), rand(-6, 8), c, { n: 8, speed: 2, up: out === 2 ? 2 : .5, g: out === 2 ? 2 : .5, life: 1.5, size: .18 });
      }
    }

    function hud(F) {
      const S = F.S;
      if (F.move() === 'tide') return 'Get to the middle! The ring is sinking';
      if (S.st === 2) return 'He has the egg! Bonk his lip!';
      if (S.st === 1) return F.move() === 'gulp' ? (S.pips === 1 ? 'Break his jaw grip! Bonk!' : 'Stop the gulp! Bonk his lip!') : 'Bonk his whisker!';
      if (S.ride > 0) return 'Wheee!';
      if (S.warm >= 2 && S.ride === 0) return 'Ride the hatchling! (walk into it)';
      if (songSt(S) === 1 && S.stones) return 'Listen to the stones...';
      if (songSt(S) === 2 && S.stones) return 'Step on the stones in order ' + songAt(S) + '/3';
      return 'Guard the egg' + (S.warm > .05 ? ' · warmth ' + Math.round(Math.min(1, S.warm) * 100) + '%' : ' · dancing warms it');
    }

    return boss({
      name: 'Undertow', title: 'A Catfish Who Wants an Omelette', color: '#8ab8ff', radius: 3, height: 7, pips: 6, final: true, outcomes: ['lullaby', 'battle', 'earlyhatch'],
      at: [0, 0, BACK], keys: ['st', 'stT', 'ax', 'az', 'side', 'egg', 'warm', 'song', 'songT', 'spin', 'ride', 'rider', 'rx', 'rz'],
      map, moves, build, host, view, death, weak, hud,
      init(F) { Object.assign(F.S, { gap: 0, turn: 0, claw: 0, side: 1, song: 0, songT: 0, stones: 0 }); F.got = 0; F.lastWarm = 0; },
      restore(F) { F.floor('ring', { y: 0 }); },
      free(F) { F.tideGeo.dispose(); },
      cheer: ['A WHISKER SPRAINED!', 'HE IS GETTING DIZZY!', 'HIS JAW WOBBLES!', 'HE IS SEEING STARS!', 'ONE MORE!'], finish: 'THE EGG IS SAFE!',
      pipAt: F => [0, Math.max(7, F.P.head.position.y + 7.4), -10],
      cam: { dist: 15, pitch: .56, lift: 2.6 },
      shot: { near: 15, far: 28, look: () => [0, 2, -11] }
    });
  })();

  /* =====================================================================
     7. GRUMBLETOOTH, the mountain with a toothache
     ===================================================================== */
  const grumble = (() => {
    const OUT = -2.6, IN = -10.6, SPOOLS = [[-7.6, 3.2], [7.6, 3.2]], TOOTH_Z = -17.4;
    const PALM = 8.6;                              // half way, the ledge goes and two great stone hands catch everyone
    const ROCK = '#7a6488', ROCK_D = '#564468', ROCK_L = '#9c84a4', GUM = '#d8607a', GUM_D = '#a83a5c', TONGUE = '#ff7a8a', ENAMEL = '#fff6e0', ENAMEL_D = '#e0d0b0', ROT = '#6a5a28', MOSS = '#5a9a5a';

    function map() {
      return {
        name: 'Toothache Peak', line: 'The mountain has not slept in a hundred years. Guess why.',
        theme: { sky: ['#3c2c74', '#ffa478'], fog: [40, 125], sun: '#ffd0a0', light: [1.04, .96, .94], air: ['#ffd8a0', '#c8a0ff'], abyss: { type: 'cloud', colors: ['#5a4478', '#a07494', '#ffc0a8'] } },
        floorY: -14,
        palette: { top: '#b09c94', side: '#7a6488', under: '#564468', trim: '#e0c8b0', pattern: 'stone' },
        skins: { gum: { top: '#c84c6c', side: '#a83a5c', under: '#80284a', trim: '#e87890', pattern: 'fur' } },
        pieces: [
          { k: 'deck', id: 'ledge', x: 0, y: 0, z: 6.5, w: 20, d: 13, thick: 1.4, dynamic: true },
          ...[-1, 1].map((s, i) => ({ k: 'deck', id: 'hand' + i, x: s * PALM / 2, y: -.01, z: 6.5, w: PALM, d: 13, thick: 1.4, hide: true, dynamic: true, on: false })),
          { k: 'deck', x: -4.6, y: -.02, z: -9.4, w: 3.2, d: 8.8, skin: 'gum', thick: .8 },
          { k: 'deck', x: 4.6, y: -.02, z: -9.4, w: 3.2, d: 8.8, skin: 'gum', thick: .8 },
          { k: 'deck', id: 'tongue', x: 0, y: .04, z: OUT, w: 6, d: 11, thick: .7, hide: true, dynamic: true },
          ...SPOOLS.map(([x, z]) => ({ k: 'column', x, z, r: .75, y0: -.3, y1: 1.7, hide: true }))
        ],
        start: [0, 0, 9], checkpoints: [[0, 0, 9], [-6, 0, 9], [6, 0, 9]], marks: { start: [0, 0, 9], boss: [0, 0, -13] }, zones: [],
        art(a) {
          const R = seeded(77);
          // the mountain face: rocky shoulders either side of the gaping mouth, and a brow above
          for (const s of [-1, 1]) for (let i = 0; i < 26; i++) {
            const y = -12 + (i % 9) * 2.9 + R(), x = s * (9.4 + Math.floor(i / 9) * 3.2 + R() * 1.4), z = -13.5 - Math.floor(i / 9) * 1.5 - R() * 2;
            const sz = 3.6 + R() * 1.4;
            if (y < 16 - Math.floor(i / 9) * 3) a.box(x, y, z, sz, 3.2, sz, [ROCK, ROCK_D, ROCK_L][i % 3], 'stone', 0, R() * .5 - .25, 0);
          }
          for (let i = 0; i < 17; i++) { const x = (i - 8) * 1.3; a.box(x, 8.6 + (i % 2) * .4 - Math.abs(x) * .06, -16.4 - (i % 3) * .5, 1.7, 2.6, 3, [ROCK, ROCK_D][i % 2], 'stone', 0, 0, x * .012); }
          for (let row = 0; row < 3; row++) for (let i = -5 + row; i <= 5 - row; i++) a.box(i * 2.7, 14.6 + row * 2.6 + (i % 2) * .5, -20 - row, 3, 2.8, 4, [ROCK, ROCK_D, ROCK_L][(i + row + 9) % 3], 'stone', 0, i * .07, 0);
          for (let i = -2; i <= 2; i++) a.box(i * 2.4, 22.4 - Math.abs(i) * .8, -22, 2.8, 2.4, 3.4, '#f4eef8', 'snow', 0, i * .1, 0);
          // the throat behind, dark all the way back and down
          a.box(0, 2.6, -21.4, 17, 17, 1.4, '#2a0c24', 'plain'); a.box(0, -3.2, -18, 14, 5, 5.4, '#40102c', 'plain');
          for (const s of [-1, 1]) { a.box(s * 7.8, 2.6, -18.6, 1.4, 9, 5, '#80284a', 'fur'); a.box(s * 7.1, 2.6, -20.4, 1.2, 9, 1.4, '#501638', 'fur'); }
          a.box(0, 7.4, -19, 15, 1.2, 4, '#80284a', 'fur'); for (const [x, y, s] of [[0, 6, 1], [0, 5.1, .66]]) a.box(x, y, -20, s, s * 1.3, s, GUM, 'fur');
          // the lower lip under the ledge, and the chin of the mountain
          for (let i = -6; i <= 6; i++) { a.box(i * 1.2, -1.55 - Math.abs(i) * .07, -4.6 + Math.abs(i) * .12, 1.3, 1.5, 1.3, i % 2 ? GUM : GUM_D, 'fur'); a.box(i * 1.3, -4 - Math.abs(i) * .2, -6, 1.45, 3.4, 2.6, i % 2 ? ROCK : ROCK_D, 'stone'); }
          for (let i = 0; i < 6; i++) a.box(0, -7 - i * 1.6, -10, 17 - i * 2.4, 1.7, 12 - i * 1.4, i % 2 ? ROCK : ROCK_D, 'stone', 0, i * .08, 0);
          // lower molars along the outer gums
          for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const z = -5.6 - k * 1.6; a.box(s * 6.75, .35, z, 1.0, 1.5 - (k % 2) * .3, 1.2, k % 2 ? ENAMEL_D : ENAMEL, 'bone'); a.box(s * 6.75, -.6, z, 1.3, .8, 1.5, GUM_D, 'fur'); }
          // a little dentist's camp, off the walking floor
          for (const s of [-1, 1]) {
            a.box(s * 13, -1.4, 7, 4.6, 1.2, 6, ROCK_D, 'stone'); a.box(s * 13, -.7, 7, 4.4, .24, 5.8, ROCK_L, 'stone'); for (let i = 0; i < 4; i++) a.box(s * 13, -2.8 - i * 1.6, 7, 3.6 - i * .8, 1.6, 4.6 - i, ROCK, 'stone');
            for (let i = 0; i < 4; i++) a.box(s * 13.4, .1 + i * .7, 6, 3 - i * .74, .72, 3.2 - i * .7, i % 2 ? '#ff9a6a' : '#e8e0f0', 'cloth');
            a.box(s * 11.7, .5, 9.2, .2, 2.4, .2, '#8a5a3a', 'wood'); a.glow(s * 11.7, 1.9, 9.2, .5, .6, .5, '#ffd878'); a.fire(s * 12.4, -.4, 4.6, ['#ffd23d', '#ff7a1f'], .8);
          }
          // pines, far peaks and drifting clouds
          for (const s of [-1, 1]) for (const [x, y, z] of [[15, 9, -17], [18, 2, -15], [13.6, 15.4, -19.6]]) { a.box(s * x, y + .4, z, .5, 1.2, .5, '#6a4434', 'bark'); for (let k = 0; k < 4; k++) a.box(s * x, y + 1.3 + k * .8, z, 2.8 - k * .6, .82, 2.8 - k * .6, k % 2 ? '#3a7a5a' : '#2c6450', 'leaf'); }
          for (let i = 0; i < 9; i++) { const x = -60 + i * 15 + R() * 6, h = 16 + R() * 14, z = -48 - R() * 10; if (Math.abs(x) < 16) continue; for (let k = 0; k < 5; k++) a.far(x, -14 + h * (k + .5) / 5, z, 14 - k * 2.6, h / 5 + .1, 8 - k, k === 4 ? '#f4e8f8' : k % 2 ? '#6a5490' : '#5c4884', k === 4 ? 'snow' : 'stone'); }
          for (let i = 0; i < 8; i++) cloud(farB(a), -46 + i * 13 + R() * 4, -9 + R() * 3, -32 - R() * 8, 3, '#ffc8b0', '#c890a8', i + 9);
          a.sparkle(0, 6, 2, 12, ['#ffd8a0', '#ffffff'], 2, .2);
        }
      };
    }

    function tooth(b, x, y, z, w, h, d, down = true) {
      const s = down ? -1 : 1;
      b.box(x, y + s * h * .22, z, w, h * .46, d, ENAMEL, 'bone'); b.box(x, y + s * h * .6, z, w * .76, h * .34, d * .76, ENAMEL, 'bone'); b.box(x, y + s * h * .87, z, w * .46, h * .24, d * .46, ENAMEL_D, 'bone');
    }

    function build(F) {
      const P = F.P = {};
      P.ledgeArt = group(F.root);
      model(P.ledgeArt, (b, l) => {
          // the ledge's underside and its mossy, pebbled rim
          for (let i = 0; i < 4; i++) b.box(0, -2.2 - i * 1.7, 6.8 - i * .4, 19 - i * 3.4, 1.8, 12 - i * 2, i % 2 ? ROCK_D : ROCK, 'stone', 0, i * .1, 0);
          for (const s of [-1, 1]) for (let k = 0; k < 10; k++) { const z = .6 + k * 1.34; b.box(s * 10.25, -.25 + (k % 3) * .07, z, .7, .6, 1.2, k % 2 ? ROCK_L : ROCK, 'stone'); if (k % 3 === 0) b.box(s * 10.2, .14, z + .4, .6, .2, .7, MOSS, 'leaf'); }
          for (let k = 0; k < 6; k++) b.box(0, .008, 4.2 + k * 1.2, 2.2 - k * .16, .012, .24, '#e8d4bc', 'stone');
      }, { shadow: false });
      // the mountain's own two hands: palms to stand on, fingers curled over the far edge
      P.hands = [-1, 1].map(s => {
        const g = group(F.root, s * PALM / 2, 0, 6.5);
        model(g, b => {
          b.box(0, -.72, 0, PALM - .06, 1.42, 12.96, '#b09c94', 'stone');
          for (let k = 0; k < 4; k++) { const x = -3.15 + k * 2.1; b.box(x, -.75, 7.2, 1.9, 1.3, 1.6, ROCK_L, 'stone'); b.box(x, -1.7, 7.9, 1.7, 1.4, 1.2, ROCK, 'stone', .4); b.box(x, -.008, 2.6, .16, .02, 7.4, ROCK_D, 'stone'); }
          b.box(s * 3.6, -1.6, -4.6, 2.4, 1.6, 3.4, ROCK_L, 'stone', 0, s * .5);
          b.box(s * 1.2, -2.2, -1, 5.4, 1.8, 7.6, ROCK, 'stone', 0, s * .2); b.box(s * 3.6, -3.6, -3.5, 4, 2.4, 6, ROCK_D, 'stone', .3, s * .35); b.box(s * 5.8, -5.6, -7, 3.4, 3, 6, ROCK_D, 'stone', .5, s * .5);
          for (let k = 0; k < 7; k++) b.box(-s * (PALM / 2 - .12), -.02, -5.4 + k * 1.8, .24, .06, 1.2, k % 2 ? MOSS : '#e8d4bc', 'stone');
        });
        const edge = F.mesh(g, F.geo.box, F.soft('#ff3b4f', .6), -s * (PALM / 2 - .2), .06, 0); edge.scale.set(.4, .05, 12.8); edge.visible = false;
        g.visible = false; return { g, edge, s };
      });
      // the tongue, drawn exactly over its walking deck
      const tg = P.tongue = group(F.root, 0, .04, OUT);
      model(tg, b => {
        b.box(0, -.3, 0, 6, .58, 11, TONGUE, 'fur'); b.box(0, -.72, .1, 5.2, .34, 10.4, GUM_D, 'fur');
        b.box(0, -.008, -.2, .34, .02, 10, GUM, 'fur');
        for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * (.8 + (i % 5) * .38), z = -5 + i * .39; b.box(x, -.006, z, .3, .016, .3, i % 3 ? '#ff98a8' : '#e86478', 'fur', 0, .785); }
        b.box(0, -.3, 5.62, 5.2, .5, .3, TONGUE, 'fur'); b.box(0, -.3, 5.86, 4, .44, .24, '#ff98a8', 'fur');
      });
      model(tg, (b, l) => { for (const s of [-1, 1]) for (let i = 0; i < 8; i++) l.box(s * 2.82, .012, -4.6 + i * 1.32, .2, .016, .7, '#ffd0d8'); }, { shadow: false });
      // the upper jaw: gum, a row of teeth, and the lip, which all come down together
      const jaw = P.jaw = group(F.root, 0, 6.6, -5.6);
      model(jaw, b => {
        for (let i = -6; i <= 6; i++) { b.box(i * 1.18, .9 - Math.abs(i) * .09, .1 - Math.abs(i) * .1, 1.22, 1.2, 1.2, i % 2 ? GUM : GUM_D, 'fur'); b.box(i * 1.24, 2.1 - Math.abs(i) * .12, -.6, 1.3, 1.5, 2, i % 2 ? ROCK : ROCK_L, 'stone'); }
        for (let i = -5; i <= 5; i++) tooth(b, i * 1.2, .4 - Math.abs(i) * .09, -Math.abs(i) * .1, 1.04, i === -2 || i === 2 ? 2.5 : 1.7, .8);
        for (const s of [-1, 1]) for (let k = 1; k < 5; k++) { b.box(s * 6.6, .9, -k * 1.7, 1.4, 1.1, 1.7, GUM_D, 'fur'); tooth(b, s * 6.55, .45, -k * 1.7, 1, 1.5, 1.2); }
      }, { see: true });
      // eyes, brows, nose and cheeks of the mountain
      P.eyes = [-1, 1].map(s => {
        const e = group(F.root, s * 4.6, 10.3, -14.2);
        model(e, b => { for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; b.box(Math.sin(t) * 1.9, Math.cos(t) * 1.45, 0, 1, .7, .8, i % 2 ? ROCK_D : ROCK, 'stone', 0, 0, -t); } b.box(0, 0, -.3, 3.4, 2.5, .3, '#3a2448'); });
        const white = model(e, (b, l) => { blob(l, 0, 0, .1, 1.45, 1.05, .22, '#fff4d8', 'plain', 6); }, { shadow: false });
        const pupil = model(e, (b, l) => { l.box(0, 0, .42, .8, .9, .08, '#3a1e50'); l.box(.18, .22, .48, .28, .28, .04, '#ffffff'); }, { shadow: false });
        const lid = model(e, b => { b.box(0, 0, .5, 3.4, 1.4, .7, ROCK_L, 'stone'); b.box(0, -.72, .6, 3.4, .2, .7, ROCK_D, 'stone'); }, { x: 0, y: 1.9, z: 0 });
        const happy = model(e, (b, l) => { for (const r of [-1, 1]) l.box(r * .55, 0, .7, 1.4, .34, .1, '#fff4d8', 'plain', 0, 0, -r * .6); }, { shadow: false });
        happy.visible = false;
        const brow = model(F.root, b => { for (let i = 0; i < 4; i++) b.box((i - 1.5) * 1.05, Math.sin(i) * .18, 0, 1.2, .9, 1.2, i % 2 ? MOSS : '#478a50', 'leaf'); }, { x: s * 4.6, y: 12.2, z: -13.8 });
        return { s, e, white, pupil, lid, happy, brow };
      });
      model(F.root, b => { blob(b, 0, 9.3, -14.2, 1.6, 1.4, 1.5, ROCK_L, 'stone', 5); for (const s of [-1, 1]) { b.box(s * .7, 8.5, -12.95, .5, .4, .3, '#3a2448'); blob(b, s * 7.6, 7.6, -13.6, 1.6, 1.3, 1.2, ROCK_L, 'stone', 4); } });
      P.cheek = model(F.root, (b, l) => { for (const s of [-1, 1]) blob(l, s * 7.6, 7.6, -12.6, 1.1, .85, .3, '#ff5a6a', 'plain', 4); }, { shadow: false });
      // the bad tooth, and the hole in it
      const bad = P.bad = group(F.root, 0, 0, TOOTH_Z);
      model(bad, b => {
        b.box(0, .2, 0, 4.2, .9, 2.6, GUM_D, 'fur');
        b.box(0, 2.2, 0, 3.4, 3.2, 2, '#f8e8b8', 'bone'); b.box(0, 4.1, 0, 3.8, .8, 2.2, ENAMEL, 'bone'); for (const s of [-1, 1]) b.box(s * 1.1, 4.8, 0, 1.4, .7, 1.6, ENAMEL, 'bone');
        for (const [x, y, s] of [[-1.1, 3.2, .7], [1.2, 1.4, .8], [.9, 3.6, .5]]) b.box(x, y, 1.02, s, s, .08, '#c8a858', 'crack');
      }, { see: true });
      P.hole = model(bad, (b, l) => { l.box(0, 2.3, 1.05, 1.5, 1.4, .1, ROT); l.box(0, 2.3, 1.1, 1.1, 1.8, .06, '#2a1a10'); l.box(0, 2.3, 1.14, 1.8, .9, .06, '#2a1a10'); l.box(.2, 2.4, 1.18, .5, .5, .04, '#120a08'); }, { shadow: false });
      P.germs = [-1, 0, 1].map(k => { const g = model(bad, (b, l) => { l.box(0, 0, 0, .5, .46, .4, '#a0e040', 'plain', 0, .6); for (const s of [-1, 1]) { l.box(s * .13, .08, .22, .12, .14, .06, '#1a2008'); l.box(s * .32, .28, 0, .1, .3, .1, '#a0e040', 'plain', 0, 0, -s * .6); } l.box(0, -.12, .22, .26, .07, .04, '#1a2008'); }, { shadow: false }); return { g, k }; });
      P.cracks = Array.from({ length: 4 }, (_, k) => { const g = model(bad, (b, l) => { for (let i = 0; i < 6; i++) l.box([-1.3, 1.3, -.5, .7][k] + (i % 2 ? .12 : -.12), 3.9 - i * .42 - (k > 1 ? .4 : 0), 1.08, .1, .5, .04, '#5a3818', 'plain', 0, 0, i % 2 ? .6 : -.6); }, { shadow: false }); g.visible = false; return g; });
      // two great spools of floss, and the string to the teeth
      P.spools = SPOOLS.map(([x, z]) => {
        const base = model(F.root, b => { b.box(0, .2, 0, 1.6, .4, 1.6, '#6a4a3a', 'wood'); b.box(0, 1.5, 0, 1.5, .24, 1.5, '#8a6a4a', 'wood'); }, { x, z, see: true });
        const reel = model(F.root, (b, l) => { b.box(0, 0, 0, 1.0, 1.1, 1.0, '#ffffff', 'cloth'); b.box(0, 0, 0, 1.0, 1.1, 1.0, '#e8f4ff', 'cloth', 0, .785); for (let i = -2; i <= 2; i++) l.box(0, i * .2, .72, .5, .05, .05, '#7ad8ff'); b.box(.8, 0, 0, .5, .2, .2, '#c8a050', 'metal'); b.box(1.0, .3, 0, .2, .6, .2, '#c8a050', 'metal'); }, { x, y: .9, z, see: true });
        const hint = F.cue('#8ae8ff', 1.35); hint.position.set(x, .08, z);
        const strand = model(F.root, (b, l) => l.box(0, 0, .5, .11, .11, 1, '#ffffff'), { shadow: false });
        return { x, z, base, reel, hint, strand, spin: 0 };
      });
      P.spit = Array.from({ length: 5 }, () => { const g = model(F.root, (b, l) => { blob(l, 0, 0, 0, .7, .6, .9, '#bfe8ff', 'plain', 4); l.box(-.2, .34, .5, .2, .2, .1, '#ffffff'); }, { shadow: false }); g.visible = false; return g; });
      P.rocks = Array.from({ length: 3 }, (_, i) => { const g = model(F.root, b => { blob(b, 0, 0, 0, .9, .8, .9, ROCK, 'stone', 4); b.box(.4, .5, .3, .7, .6, .6, ROCK_L, 'stone', .4, i, .2); }); g.visible = false; return g; });
      P.tears = Array.from({ length: 2 }, () => { const g = model(F.root, (b, l) => { for (let i = 0; i < 12; i++) l.box((i % 2 ? .12 : -.12), -i * .9, 0, .9 - i * .02, .92, .24, i % 3 ? '#8ad8ff' : '#d8f4ff'); }, { shadow: false }); g.visible = false; return g; });
      P.blooms = Array.from({ length: 16 }, (_, i) => { const c = ['#ff8ac0', '#ffffff', '#ffd23d', '#8ac8ff'][i % 4], g = model(F.root, (b, l) => { b.box(0, .25, 0, .1, .5, .1, MOSS); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; b.box(Math.sin(a) * .28, .55, Math.cos(a) * .28, .28, .1, .34, c, 'cloth', 0, a); } l.box(0, .6, 0, .2, .12, .2, '#ffb02e'); }, { x: (i % 2 ? 1 : -1) * (8.4 + (i % 3) * .5), z: .8 + Math.floor(i / 2) * 1.5 }); g.visible = false; return g; });
      P.bow = group(F.root, 0, 4, -34);
      model(P.bow, (b, l) => { ['#ff5a6a', '#ff9a3a', '#ffe05a', '#6ae86a', '#5ab8ff', '#9a7aff'].forEach((c, k) => { const r = 27 - k * 1.3; for (let i = 0; i <= 36; i++) { const a = -Math.PI / 2 + i / 36 * Math.PI; l.box(Math.sin(a) * r, Math.cos(a) * r, -k * .05, r * .094, 1.26, .5, c, 'plain', 0, 0, -a); } }); }, { shadow: false });
      P.bow.visible = false;
    }

    const phaseOf = F => F.S.pips >= 5 ? 1 : F.S.pips >= 3 ? 2 : 3;
    const hitsNeed = F => 3 + Math.floor((F.players() - 1) / 2);
    const flossNeed = F => 6 + Math.floor((F.players() - 1) / 2) * 2;
    // closed, dock, in, chew, chomp, out
    const DUR = [99, 3.8, 2.2, 5.2, 1.4, 1.8];
    const CHOMP_WARN = 3.6;
    // the hands: how far apart they are pulled, how high each rides, and the shiver before they part
    function hands(F) {
      if (F.dead || phaseOf(F) < 2) return { on: false, open: 0, tip: 0, warn: false };
      const age = F.since('hands', true), S = F.S, u = S.t % 10, k = ease((age - 2.6) / 1.5);
      const open = k * (u < 3 ? 0 : u < 4 ? ease(u - 3) : u < 8 ? 1 : 1 - ease(u - 8));
      const still = S.st === 1 || S.st === 5 ? 0 : 1;            // they hold level to let everyone board the tongue
      F.P.level = F.P.level === undefined ? still : F.P.level + (still - F.P.level) * Math.min(1, F.dt * 3);
      return { on: age > 2.2, open: open * (phaseOf(F) === 3 ? 2.2 : 1.8), tip: Math.sin(S.t * 1.3) * (phaseOf(F) === 3 ? .65 : .4) * k * F.P.level, warn: k > .9 && u > 1.6 && u < 3.6 };
    }
    const palmY = (H, x) => !H.on ? 0 : x < -H.open ? H.tip : x > H.open ? -H.tip : 0;
    const tongueZ = S => S.st === 2 ? lerp(OUT, IN, ease(S.stT / DUR[2])) : S.st === 3 || S.st === 4 || S.st === 0 ? IN : S.st === 5 ? lerp(IN, OUT, ease(S.stT / DUR[5])) : OUT;
    // boulders bowl across the floor from alternate sides, one lane after another
    const rolls = S => [0, 1, 2].map(k => ({ s: (S.kind + k) % 2 ? 1 : -1, z: r1(k ? clamp(S.az + (k === 1 ? 3.6 : -3.6), 1.4, 11.6) : S.az), t: 1.3 + k * .55 }));

    function host(F, dt) {
      const S = F.S, ph = phaseOf(F), alive = F.alive();
      S.stT += dt * (ph === 3 && (S.st === 1 || S.st === 3) ? 1.15 : 1);
      const next = st => { S.st = st; S.stT = 0; };
      if (F.was !== ph) { if (F.was) S.gap = -2.5; F.was = ph; }
      if (S.st === 0) {
        // clamped shut: floss him open
        const tugs = SPOOLS.reduce((n, [x, z]) => n + F.struck(x, 0, z, 1, 1.5).length, 0);
        S.floss += tugs;
        if (S.floss >= flossNeed(F) || S.stT > 30) { S.floss = 0; next(5); }
      } else if (S.st === 1) {
        if (S.stT > DUR[1]) next(2);
      } else if (S.st === 2) {
        if (S.stT > DUR[2]) { next(3); S.claw = 0; }
      } else if (S.st === 3) {
        if (S.claw === 0 && F.hits && ++F.got >= hitsNeed(F)) { F.pip(1); S.claw = 1; F.got = 0; }
        if (S.stT > CHOMP_WARN && !F.warned) { F.warned = true; F.warn({ x: 0, z: -16.2, dir: 0, len: 11.4, width: 6, time: (DUR[3] - S.stT) / (ph === 3 ? 1.15 : 1), color: '#ff3b4f', dmg: 22, knock: 8 }); }
        if (S.stT > DUR[3]) { next(4); S.turn++; }
      } else if (S.st === 4) {
        if (S.stT > DUR[4] && S.pips > 0) next(ph > 1 ? 0 : 5);
      } else if (S.st === 5) {
        if (S.stT > DUR[5]) { next(1); F.warned = false; F.got = 0; }
      }
      // the mountain makes trouble on the ledge
      S.gap += dt;
      if ((S.st === 1 || S.st === 3 || S.st === 0) && S.gap > (ph === 1 ? 3.2 : ph === 2 ? 2.7 : 2.1) && alive.length && S.pips > 0) {
        S.gap = 0; S.kind++;
        const p = alive[S.kind % alive.length], kind = ph === 1 ? (S.kind % 2) : S.kind % 3;
        S.ax = r1(clamp(p.x, -8.6, 8.6)); S.az = r1(clamp(p.z, 1.6, 11.4)); S.atk = kind + 1; S.atkT = 0;
        if (kind === 0) rolls(S).forEach(q => F.warn({ x: -q.s * 11, z: q.z, dir: r2(q.s * Math.PI / 2), len: 22, width: 2.2, time: q.t, color: '#e8a060', dmg: 14, knock: 9 }));
        else if (kind === 1) { if (p.z > 0) for (const a of ph > 1 ? [-.3, .3] : [0]) F.warn({ x: 0, z: -5, dir: r2(angle(S.ax, S.az + 5) + a), len: 19, width: 2.6, time: 1.35, color: '#8ae8ff', dmg: 14, knock: 12, tag: ['fog', 3] }); }
        else F.warn({ x: 0, z: -4, r: 11.5, width: 6.6, time: 1.45, color: '#c8a0ff', fx: 'wave', dmg: 14, knock: 11, tag: ['fog', 3] });
      }
      if (S.atk) { S.atkT += dt; if (S.atkT > 2.4) S.atk = 0; }
    }

    const weak = F => F.S.st === 3 && !F.S.claw && F.S.stT < DUR[3] - .1 ? { x: 0, y: 0, z: -15.2, r: 1.9, height: 4 } : null;

    function view(F, dt) {
      const S = F.S, P = F.P, t = S.t, ph = phaseOf(F), intro = F.b.intro, dead = F.dead;
      const z = dead ? lerp(tongueZ(S), IN, ramp(dead, 0, 1.2)) : tongueZ(S);
      // the walking deck goes first, so whoever stands on it is carried
      F.floor('tongue', { z: Math.round(z * 100) / 100 });
      P.tongue.position.z = z; P.tongue.position.y = .04;
      // the ledge, then the hands
      const H = hands(F), torn = ph > 1 && !dead, age = F.since('hands', ph > 1 && !dead), palms = H.on || (dead > 0 && ph > 1);
      F.floor('ledge', { on: !H.on });
      P.ledgeArt.visible = dead > 0 || !torn || age < 3.6;
      P.ledgeArt.position.y = torn && age > 2.2 ? -((age - 2.2) ** 2) * 10 : torn ? Math.sin(t * 40) * .07 : 0;
      P.hands.forEach((q, i) => {
        const x = q.s * (PALM / 2 + H.open), y = (i ? -H.tip : H.tip) - .01;
        F.floor('hand' + i, { on: palms, x: r2(x), y: r2(y) });
        q.g.visible = palms && !dead; q.g.position.set(x, y - (torn && age < 2.2 ? (2.2 - age) * 5 : 0), 6.5);
        q.edge.visible = H.warn && Math.sin(t * 18) > -.3;
      });
      if (F.changed('grab', H.on) && H.on) { F.shake(1); F.tone(90, 30, 1.6, 'sawtooth', .24); for (let k = 0; k < 6; k++) F.emit(rand(-9, 9), .2, rand(1, 12), [ROCK_L, '#e8d4bc', '#ffffff'], { n: 20, speed: 6, up: 6, life: 1, size: .24 }); }
      if (F.changed('part', H.warn) && H.warn) { ctx.callout?.('THE HANDS ARE PARTING!'); F.tone(120, 80, 1.2, 'square', .14); F.shake(.3); }
      const rise = intro > 0 ? 1 - ease((3.4 - intro) / 2.4) : 0;
      // the upper jaw: up when open, slammed when he chomps
      let drop = 0;
      if (S.st === 0 || S.st === 4) drop = 1;
      if (S.st === 5) drop = 1 - ease(S.stT / 1.1);
      if (S.st === 3 && S.stT > CHOMP_WARN) drop = -.14 * ease((S.stT - CHOMP_WARN) / 1.2) + Math.sin(t * 40) * .012;
      if (intro > 0) drop = 1 - ease((2.2 - intro) / 1.4);
      if (dead) drop = lerp(drop, -.16, ramp(dead, .3, 1.4));
      const shut = clamp(drop, -.2, 1);
      P.jaw.position.y = 6.6 - shut * 4.9 + rise * 4 + (dead ? 0 : Math.sin(t * 1.3) * .08); P.jaw.rotation.x = shut * .04;
      if (F.changed('chomp', S.st === 4) && S.st === 4 && !dead) {
        F.shake(1); F.tone(120, 35, .7, 'square', .24); F.tone(70, 30, 1, 'sawtooth', .2); F.float(0, 5, -7, 'CHOMP!', '#ffffff');
        F.emit(0, 1, -7, ['#ffffff', '#ffd8e0', '#bfe8ff'], { n: 70, speed: 9, up: 5, life: .8, size: .22 });
        F.spit = .25;
      }
      // whoever is still inside gets spat back onto the ledge
      if (F.spit > 0) { F.spit -= dt; if (F.spit <= 0) { const me = F.me(); if (me && me.z < -3.6) { const x = H.on ? (me.x < 0 ? -5.5 : 5.5) : clamp(me.x, -6, 6); ctx.place?.(x, 1.2, 6, Math.PI); F.emit(me.x, 1.5, 6, ['#bfe8ff', '#ffffff'], { n: 30, speed: 5, up: 4, life: .7, size: .18 }); F.tone(200, 700, .35, 'sine', .16); } } }
      // eyes
      const pain = S.st === 3 && S.claw ? 1 : 0;
      P.eyes.forEach(e => {
        const me = F.me(), glad = dead > 1.6;
        e.happy.visible = glad; e.white.visible = e.pupil.visible = !glad;
        e.pupil.position.set(clamp(((me?.x ?? 0) - e.s * 4.6) * .05, -.55, .55), clamp(((me?.z ?? 0)) * -.02, -.3, .2) - .1, 0);
        const squint = dead ? (glad ? 0 : .5) : pain ? 1 : S.st === 0 ? .55 : ph === 3 ? .42 : .2;
        const blink = !dead && (t + e.s * .15) % 4.7 < .14 ? 1 : squint;
        e.lid.position.y = 2.1 - blink * 1.6; e.lid.visible = !glad;
        e.e.position.x = e.s * 4.6 + (pain ? Math.sin(t * 34) * .12 : 0);
        e.brow.position.y = 12.2 + (dead ? ramp(dead, 1.4, 2) * .6 : -blink * .5) + rise * 2; e.brow.rotation.z = dead > 1.6 ? e.s * .12 : -e.s * (.12 + blink * .28);
      });
      P.cheek.visible = !dead; P.cheek.scale.setScalar(1); P.cheek.position.z = Math.max(0, Math.sin(t * 3)) * .22;
      // the bad tooth
      const hurtPips = F.spec.pips - S.pips, loose = ph === 3 && !dead ? Math.sin(t * 5) * .08 : pain ? Math.sin(t * 30) * .06 : 0;
      let ty = 0, tz = TOOTH_Z, tx = 0, spin = 0;
      if (dead > .9) { const u = clamp((dead - .9) / 1.7, 0, 1); tx = lerp(0, -3, u); ty = lerp(0, -.3, u) + Math.sin(u * Math.PI) * 11; tz = lerp(TOOTH_Z, -1, u) - u * u * 2; spin = u * TAU * 2; if (dead > 2.6) { ty = -.3 - (dead - 2.6) ** 2 * 9; tx = -3 - (dead - 2.6) * 8; tz = -3; spin = dead * 5; } }
      P.bad.position.set(tx, ty - rise * 6, tz); P.bad.rotation.set(spin, 0, loose + spin * .4);
      P.hole.scale.setScalar(F.weakOpen ? 1.15 + Math.sin(t * 8) * .1 : 1);
      P.germs.forEach(g => {
        const jump = pain ? Math.abs(Math.sin(t * 9 + g.k * 2)) * 1.2 : Math.abs(Math.sin(t * 3 + g.k * 2)) * .3;
        g.g.visible = !dead; g.g.position.set(g.k * .9 + Math.sin(t * 1.4 + g.k * 3) * .3, 1.2 + (g.k ? 0 : 1.9) + jump, 1.4 + (g.k ? .2 : 0));
        g.g.scale.setScalar(F.weakOpen ? 1.15 : .9);
      });
      P.cracks.forEach((c, k) => c.visible = k < hurtPips);
      if (F.weakOpen && Math.random() < dt * 9) F.emit(rand(-1, 1), 4, TOOTH_Z + 1.4, ['#a0e040', '#d8ff8a'], { n: 1, speed: .4, up: 1.6, g: -.6, life: 1, size: .2 });
      // floss
      P.spools.forEach((q, i) => {
        const lift = palmY(H, q.x), live = S.st === 0 && !dead && intro <= 0, tugged = F.changed('floss' + i, S.floss) && S.floss > 0 && F.me() && hyp(F.me().x - q.x, F.me().z - q.z) < 4;
        if (tugged) { q.spin = .5; F.tone(300 + S.floss * 70, 500 + S.floss * 70, .14, 'square', .12); F.emit(q.x, 2, q.z, ['#ffffff', '#8ae8ff'], { n: 14, speed: 4, up: 3, life: .5, size: .14 }); }
        q.spin = Math.max(0, q.spin - dt);
        q.reel.rotation.y += dt * q.spin * 24; q.reel.position.y = .9 + lift + (live ? Math.abs(Math.sin(t * 4 + i)) * .08 : 0);
        q.base.position.y = lift;
        q.hint.visible = live; q.hint.scale.setScalar(1.35 + Math.sin(t * 7) * .14);
        const end = dead > .9 ? [tx, ty + 3, tz] : [i ? 1.7 : -1.7, 3.6, TOOTH_Z + .6];
        const sag = live ? .2 : 1.4;
        span(q.strand, q.x, 1.5 - (live ? 0 : sag * .2), q.z, end[0], end[1] - (live ? Math.sin(t * 24) * .05 : 0), end[2]);
        q.strand.visible = !rise && (live || dead > 0 && dead < 2.8);
      });
      if (F.changed('st', S.st) && !dead && intro <= 0) {
        if (S.st === 0) { ctx.callout?.('CLAMPED SHUT! BONK THE FLOSS SPOOLS!'); F.say('Grumbletooth', 'NNNNGH! Not opening! It HURTS when you poke it!', '#ffb08a'); }
        if (S.st === 1) { F.say('Grumbletooth', ['Aaaah... careful! It is the big one at the back.', 'Ow ow ow. Mind the tongue.', 'Is that... a tiny dentist?'][S.turn % 3], '#ffb08a'); ctx.callout?.('HOP ON THE TONGUE!'); F.tone(100, 180, .8, 'sawtooth', .12); }
        if (S.st === 2) { F.tone(160, 70, 1.4, 'sawtooth', .14); F.shake(.3); }
        if (S.st === 3) ctx.callout?.('BONK THE CAVITY!');
      }
      if (S.st === 3 && S.stT > CHOMP_WARN && F.changed('warnSay', S.turn) && !dead) { ctx.callout?.('CHOMP COMING! HOP ONTO THE GUMS!'); for (let i = 0; i < 3; i++) F.tone(700, 700, .1, 'square', .14, i * .3); }
      if (F.changed('claw', S.claw) && S.claw && !dead) { F.say('Grumbletooth', 'YEOWWW! My molar! My beautiful molar!', '#ffb08a'); F.tone(500, 100, 1.1, 'sawtooth', .2); F.shake(.8); F.emit(0, 3, TOOTH_Z + 1.5, ['#a0e040', '#ffffff', ENAMEL], { n: 80, speed: 9, up: 5, life: 1, size: .24 }); }
      // rolling boulders and spit
      const atk = !dead && S.atk ? S.atk : 0;
      const bowl = atk === 1 ? rolls(S) : null;
      P.rocks.forEach((g, k) => {
        g.visible = false; if (!bowl) return;
        const q = bowl[k], u = (S.atkT - q.t + .3) / .65, x = lerp(-q.s * 11, q.s * 11, u);
        if (u < 0 || u > 1) return;
        g.visible = true; g.position.set(x, palmY(H, x) + .8, q.z); g.rotation.set(0, 0, -q.s * u * 16); g.scale.setScalar(1.35);
        if (Math.random() < dt * 30) F.emit(x, .2, q.z, [ROCK_L, '#e8d4bc'], { n: 2, speed: 2, up: 2, life: .5, size: .16 });
        if (F.changed('rock' + k, S.turn * 100 + S.kind)) { F.shake(.25); F.tone(90, 60, .5, 'square', .12); }
      });
      P.spit.forEach((g, k) => {
        const u = (S.atkT - 1.35 - k * .08) / .6; g.visible = atk === 2 && u > 0 && u < 1; if (!g.visible) return;
        const d = angle(S.ax, S.az + 5); g.position.set(Math.sin(d) * u * 19, 1 + Math.sin(u * Math.PI) * 2, -5 + Math.cos(d) * u * 19);
      });
      if (atk === 3 && S.atkT > 1.6 && F.changed('sneeze', S.kind)) { F.shake(.6); F.tone(400, 60, .7, 'sawtooth', .18); F.float(0, 4, 0, 'AH-CHOO!', '#ffffff'); F.emit(0, 2, -3, ['#bfe8ff', '#ffffff', '#c8a0ff'], { n: 90, speed: 11, up: 3, life: .9, size: .2 }); }
      if (F.changed('ph', ph) && !dead) {
        if (ph === 2) { F.say('Grumbletooth', 'Get OFF my chin! I will hold you, you little pests!', '#ffb08a'); ctx.banner?.('THE LEDGE GIVES WAY', 'The mountain catches you in both hands', '#ffd8a0'); F.shake(.8); }
        if (ph === 3) { F.say('Grumbletooth', 'It is LOOSE! I can feel it wobbling! AAAA!', '#ff8a8a'); F.shake(.8); F.tone(60, 30, 1.8, 'sawtooth', .24); }
      }
      if (intro <= 2.4 && F.changed('hello', intro <= 2.4)) F.say('Grumbletooth', 'OWWWW. Who goes there? Are you... a dentist?', '#ffb08a');
      // afterwards: blessed relief
      P.tears.forEach((g, i) => { g.visible = dead > 1.8; if (!g.visible) return; const s = i ? 1 : -1; g.position.set(s * 4.6 + Math.sin(t * 6) * .08, 9.1, -13.2); g.scale.y = Math.min(1, (dead - 1.8) * .9); });
      P.blooms.forEach((g, i) => { const k = dead ? clamp((dead - 2 - (i % 5) * .16) * 1.6, 0, 1) : 0; g.visible = k > 0; g.scale.setScalar(k * 1.5 || .001); });
      P.bow.visible = dead > 2.2; if (P.bow.visible) P.bow.scale.setScalar(ramp(dead, 2.2, 3.8) || .001);
    }

    function death(F, t) {
      if (!F.bye) { F.bye = 1; F.say('Grumbletooth', 'It is... out? It is OUT!', '#ffb08a'); F.tone(100, 800, .9, 'square', .16); F.shake(1); F.emit(0, 3, TOOTH_Z + 2, ['#ffffff', ENAMEL, '#ffd23d'], { n: 120, speed: 11, up: 8, life: 1.2, size: .28 }); }
      if (t > 2 && F.bye === 1) { F.bye = 2; F.say('Grumbletooth', 'Aaaaaah. Bliss. Take the gold ones, I never chew with them.', '#ffb08a'); ctx.banner?.('WHAT A RELIEF', 'The mountain can finally smile', '#ffd8a0'); [262, 330, 392, 523, 659].forEach((f, i) => F.tone(f, f, 1.4, 'sine', .14, i * .18)); }
      if (t < 4.5 && Math.random() < F.dt * 14) F.emit(rand(-8, 8), rand(2, 10), rand(-12, 8), ['#ffd23d', '#ff8ac0', '#8ac8ff', '#ffffff'], { n: 8, speed: 2.5, up: 2, g: 2, life: 1.5, size: .18 });
    }

    function hud(F) {
      const S = F.S;
      if (S.st === 0) return 'Bonk the floss spools! ' + S.floss + '/' + flossNeed(F);
      if (S.st === 1) return 'Hop on the tongue!';
      if (S.st === 2) return 'Ride it in!';
      if (S.st === 3) return S.stT > CHOMP_WARN ? 'CHOMP! Get onto the side gums!' : S.claw ? 'Got him! Get to the gums' : 'Bonk the cavity!';
      if (S.st === 4) return 'CHOMP!';
      return 'Here comes the tongue...';
    }

    return boss({
      name: 'Grumbletooth', title: 'The Mountain With a Toothache', color: '#ffa06a', radius: 3, height: 9, pips: 6,
      at: [0, 0, -13], keys: ['st', 'stT', 'floss', 'turn', 'claw', 'atk', 'atkT', 'ax', 'az', 'kind'],
      map, build, host, view, death, weak, hud,
      init(F) { Object.assign(F.S, { st: 5, stT: 0, gap: 0, kind: -1, turn: 0 }); F.got = 0; F.spit = 0; },
      cheer: ['IT WOBBLES!', 'A CRACK!', 'IT IS SPLITTING!', 'NEARLY OUT!', 'ONE MORE YANK!'], finish: 'IT IS OUT!',
      pipAt: F => F.S.st === 3 || F.S.st === 2 ? [0, 6.6, -16] : [0, 8.6, -5],
      cam: { dist: 13.5, pitch: .54, lift: 3.3 },
      // inside the mouth the camera ducks in under the upper teeth
      camera: F => (F.me()?.z ?? 0) < -3.5 ? { dist: 10.4, pitch: .4, lift: 1.3 } : { dist: 13.5, pitch: .54, lift: 3.3 },
      shot: { near: 14, far: 30, look: () => [0, 5, -9] }
    });
  })();


  return { baron, aphid_empress: aphid, maestro_mantis: mantis, undertow, old_knot: knot, sir_bloat: bloat, grumbletooth: grumble };
}
