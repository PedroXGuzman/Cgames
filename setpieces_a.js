// New set pieces, part A, and the shell both set piece files share.
// A set piece is one stage (layers.js map) plus a mission with the same shape as the one-off events:
// setup, update, state, apply, done, hud, target, camera, dispose. The host runs the rules; a short array S
// carries everything a guest needs: S[0] 0 waiting 1 running 2 done, S[1] failed tries, S[2] piece clock,
// the last number is the finale clock. Only walk, attack and Roll are ever asked for.

export function pieceKit(ctx) {
  const { THREE, kit } = ctx;
  const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const noise = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const GOLD = '#ffd66a', WHITE = '#ffffff';
  const tone = (a, b, t = .15, w = 'square', v = .09, d = 0) => ctx.tone(a, b, t, w, v, d);
  const chime = (base = 523, v = .1) => [1, 1.26, 1.5, 2].forEach((f, i) => tone(base * f, base * f, .16, 'triangle', v, i * .08));
  const thud = () => { tone(130, 45, .35, 'sawtooth', .18); tone(80, 40, .4, 'square', .1, .04); };
  const puff = (x, y, z, colors, n = 14, speed = 3, up = 3, size = .14, life = .8, g = 9) => ctx.emit(x, y, z, colors, { n, speed, up, size, life, g });
  const party = () => ctx.party();
  // A goblin who fell or was knocked out waits far below the stage for a moment. Every device can see that in
  // the positions it already shares, so nothing new has to be sent for it.
  const DOWN_Y = -60, isDown = q => q.y < -50;
  const climbing = new Map();                             // just came back: its position is still easing up
  const alive = () => ctx.party().filter(q => q.alive && !isDown(q) && !((climbing.get(q.peer) ?? -9) > ctx.time()));
  const head = () => Math.max(1, ctx.party().filter(q => q.alive).length);
  const near = (x, z, r, y) => alive().filter(q => Math.hypot(q.x - x, q.z - z) < r && (y === undefined || Math.abs(q.y - y) < 2.5));
  const mine = () => ctx.party()[0] ?? {};
  // off the ground, mid-roll, or only just rolled (a roll dashes, so it can outrun what it hops): clears a sweep
  const rolled = new Map();
  const noteRolls = () => { for (const q of ctx.party()) if (q.dodge) rolled.set(q.peer, ctx.time()); };
  const hopping = q => { if (q.dodge || ctx.time() - (rolled.get(q.peer) ?? -9) < .5) return true; const g = ctx.layers.ground(q.x, q.z, q.y); return !g || q.y - g.y > .25; };
  function hurt(dmg) {                                    // a set piece never costs a life: the last point is kept
    const me = ctx.me, hp = me?.hp ?? 100, d = Math.min(dmg, Math.max(0, Math.floor(hp - 1)));
    if (d > 0 && !me?.dead) ctx.strike(d, 0, 0, 0);
  }

  // fn(b, l) writes blocks: box(x, y, z, w, h, d, colour, pattern, rx, ry, rz); l is unlit
  function model(parent, fn, solid = true) {
    const g = new THREE.Group(), b = kit.builder(1.5), l = kit.builder(1.5);
    fn(b, l);
    const m = b.mesh(g, solid ? kit.MATS.body : kit.MATS.world);
    l.mesh(g, solid ? kit.MATS.glow : kit.MATS.worldGlow);
    if (m) { m.receiveShadow = true; m.castShadow = true; }
    parent?.add(g);
    return g;
  }
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  // a flat ring of warning light on the ground
  const ring = (parent, color, r = 1.4, n = 18) => model(parent, (b, l) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; l.box(Math.sin(a) * r, 0, Math.cos(a) * r, r * TAU / n * .8, .06, .16, color, 'plain', 0, a, 0); } });
  // scenery that streams past: `count` slices of `len`, moving toward +z as d grows
  function scroller(parent, len, count, front, build) {
    const list = [];
    for (let i = 0; i < count; i++) list.push(model(parent, (b, l) => build(b, l, i), false));
    return d => { const span = len * count; list.forEach((g, i) => g.position.z = front + (((i * len + d) % span) + span) % span); };
  }
  // the little glowing goblin that shows what to do before it matters
  function demo(root, spec) {
    if (!spec) return () => {};
    const g = group(root), body = group(g);
    model(body, (b, l) => {
      l.box(0, .46, 0, .42, .4, .3, '#8affd0'); l.box(0, .98, 0, .62, .5, .52, '#c8ffe8'); l.box(-.4, 1.08, 0, .24, .12, .1, '#c8ffe8'); l.box(.4, 1.08, 0, .24, .12, .1, '#c8ffe8');
      l.box(-.13, .14, 0, .16, .28, .2, '#8affd0'); l.box(.13, .14, 0, .16, .28, .2, '#8affd0'); l.box(-.14, 1.02, .27, .12, .12, .04, '#103828'); l.box(.14, 1.02, .27, .12, .12, .04, '#103828');
    }, true);
    const club = group(body, .42, .6, .1);
    model(club, (b, l) => { l.box(0, .2, .2, .12, .12, .7, '#fff2a8'); l.box(0, .2, .66, .28, .28, .28, '#ffd66a'); }, true);
    const chev = model(g, (b, l) => { for (const s of [-1, 1]) l.box(s * .2, 2.1, 0, .5, .12, .14, GOLD, 'plain', 0, 0, s * .7); }, true);
    const a = spec.from, z = spec.to ?? spec.from;
    let said = false;
    return (t, on) => {
      g.visible = on;
      if (!on) return;
      if (!said) { said = true; ctx.floatText(a[0], a[1] + 2.6, a[2], spec.label, GOLD); }
      const u = (t % 1.8) / 1.8, k = clamp(u * 1.4, 0, 1);
      g.position.set(lerp(a[0], z[0], k), lerp(a[1], z[1], k), lerp(a[2], z[2], k));
      g.rotation.y = Math.atan2(z[0] - a[0], z[2] - a[2]) || Math.PI;
      const act = spec.act;
      body.position.y = act === 'roll' ? Math.sin(clamp((u - .25) / .45, 0, 1) * Math.PI) * 1.1 : Math.abs(Math.sin(t * 9)) * .06;
      body.rotation.x = act === 'roll' ? clamp((u - .25) / .45, 0, 1) * TAU : 0;
      club.rotation.x = act === 'bonk' && u > .55 ? -1.4 + clamp((u - .55) / .15, 0, 1) * 2 : 0;
      chev.position.y = Math.sin(t * 5) * .1;
    };
  }

  /* ---------- the shell ---------- */
  const FOES = 6;
  // Falling and being knocked out are real: the goblin is gone for a moment, loses health, and the whole party
  // loses one of its hearts. Out of hearts and the stage is failed and goes back. Things that fight back
  // (o.foes) are run by the host: 'chase' ones come after goblins and can be bonked, 'lob' ones are aimed at
  // a marked spot and must be stepped or rolled out of.
  function piece(o) {
    const n = o.n ?? 12, FIN = n - 1, HURTS = n, E = n + 1, S = new Array(E + FOES * 4).fill(0);
    let root, P = S.slice(), shown = {}, clock = 0, wait = 0, synced = false, showDemo, shots = 0, shotT = 0, knockT = 0, kx = 0, kz = 0;
    let down = null, safeT = 0, floorAt = null, lastCam = null;
    const wasDown = new Map(), struckBy = [], seen = [];
    const slots = [];                                       // one per foe: which kind, its model and ring
    for (const f of o.foes ?? []) for (let k = 0; k < f.n && slots.length < FOES; k++) slots.push({ f, k, i: slots.length, wait: (f.first ?? 3) + k * 1.3, t: 0 });
    const at = i => E + i * 4;
    const hearts = () => (o.hearts ?? 3) + head() - 1 + (S[1] >= 2 ? 2 : 0);
    const clearFoes = () => { for (const s of slots) { S[at(s.i) + 3] = 0; s.wait = (s.f.first ?? 3) + s.k * 1.3; s.t = 0; } };
    function release() {
      if (!down) return;
      const d = down; down = null; safeT = 1.8; floorAt = null;
      ctx.pin?.(null); ctx.hideMe?.(false);
      const p = o.back?.(S, d) ?? o.cp?.(S) ?? [d.x, d.y, d.z];
      api.back(p);
      if (ctx.me) ctx.me.hp = Math.max(ctx.me.hp ?? 0, 45);
    }
    const api = {
      S,
      get easy() { return S[1] >= 2; },
      // switch a stage piece on or off, only when it changes
      show(id, on) { if (shown[id] !== on) { shown[id] = on; ctx.layers.set(id, { on }); } },
      move(id, patch) { ctx.layers.set(id, patch); },
      knock(vx, vz, secs = .3, dmg = 8) { if (knockT > 0 || safeT > 0 || down) return; knockT = secs; kx = vx; kz = vz; api.harm(dmg); ctx.flash('#ff6a7a'); ctx.shake(.4); thud(); },
      get down() { return !!down; },
      slip() { if (ctx.isHost()) S[HURTS]++; },           // the piece's own mistakes cost the party a heart
      harm(dmg) {                                         // health lost; run out and you are knocked out of the piece
        if (safeT > 0 || down) return;
        hurt(dmg);
        if ((ctx.me?.hp ?? 100) <= 12) api.fall('KNOCKED OUT!', 0);
      },
      fall(word = 'YOU FELL!', dmg = 14) {
        const me = ctx.me;
        if (down || !me || safeT > 0 || S[0] !== 1 || S[FIN] > 0) return false;
        down = { t: 0, for: head() > 1 ? 3.4 : 2.4, x: me.x, y: me.y, z: me.z, face: me.face ?? Math.PI };
        knockT = 0;
        puff(me.x, me.y + .6, me.z, ['#ffffff', '#ff6a7a'], 26, 5, 4);
        if (dmg) hurt(dmg);
        ctx.callout(word); ctx.flash('#ff4d5e'); ctx.shake(.5); thud(); tone(500, 70, .6, 'sawtooth', .1);
        ctx.hideMe?.(true);
        return true;
      },
      place(x, y, z, face = Math.PI) { ctx.place(x, y, z, face); puff(x, y + .5, z, ['#ffffff', '#c8ffe8'], 16, 3, 2); },
      // put the local goblin back on its feet, spread so goblins do not stack
      back(p) { const k = [...String(mine().peer)].reduce((a, c) => a + c.charCodeAt(0), 0) % 4; api.place(p[0] + (k - 1.5) * .7, p[1], p[2]); }
    };
    /* ----- things that fight back ----- */
    function runFoes(dt, hits) {
      const A = alive();
      for (const s of slots) {
        const f = s.f, i = at(s.i), allowed = s.k < (f.count ? f.count(S, head()) : f.n) * 1;
        let k = S[i + 3];
        if (!allowed) { S[i + 3] = 0; continue; }
        const pace = (S[1] >= 2 ? 1.35 : 1) / (1 + (head() - 1) * .12);
        if (f.kind === 'lob') {
          if (k === 0) {
            if ((s.wait -= dt) > 0 || !A.length) continue;
            const q = A[(noise(S[2], s.i + 7) * A.length) | 0] ?? A[0];
            S[i] = q.x + (noise(S[2], s.i + 2) - .5) * 1.2; S[i + 1] = q.y; S[i + 2] = q.z + (noise(S[2], s.i + 4) - .5) * 1.2; S[i + 3] = .001;
          } else if (k < 1) S[i + 3] = Math.min(1, k + dt / ((f.flight ?? 1.25) * (S[1] >= 2 ? 1.25 : 1)));
          else if (k === 1) { S[i + 3] = 2; s.t = 0; }
          else if ((s.t += dt) > .35) { S[i + 3] = 0; s.wait = f.every * pace * (.8 + noise(S[2], s.i) * .4); }
          continue;
        }
        if (k === 0) {                                     // chaser
          if ((s.wait -= dt) > 0 || !A.length) continue;
          const p = f.from(S, s.i);
          S[i] = p.x; S[i + 1] = p.y; S[i + 2] = p.z; S[i + 3] = 1; s.t = 0;
          continue;
        }
        if (hits.some(h => Math.hypot(h.x - S[i], h.z - S[i + 2]) < 1.9 && Math.abs(h.y - S[i + 1]) < 2.2)) { S[i + 3] = 0; s.wait = f.every * pace; continue; }
        s.t += dt;
        let q = null, d = 1e9;
        for (const c of A) { const e = Math.hypot(c.x - S[i], c.z - S[i + 2], (c.y - S[i + 1]) * 1.5); if (e < d) { d = e; q = c; } }
        if (k === 1) { if (s.t > .8) { S[i + 3] = 2; s.t = 0; } continue; }
        if (!q) continue;
        const dx = q.x - S[i], dy = q.y - S[i + 1], dz = q.z - S[i + 2], h = Math.hypot(dx, dz);
        if (k === 2) {
          const v = (f.speed ?? 3) * (S[1] >= 2 ? .8 : 1), len = Math.hypot(dx, dy, dz) || 1, step = Math.min(len, v * dt);
          S[i] += dx / len * step; S[i + 1] += dy / len * step; S[i + 2] += dz / len * step;
          if (h < 1.1 && Math.abs(dy) < 1.3) { S[i + 3] = 3; s.t = 0; }
        } else if (k === 3) { if (s.t > .6) { S[i + 3] = 4; s.t = 0; } }
        else if (k === 4) { if (s.t > .35) { S[i + 3] = 5; s.t = 0; } }
        else if (s.t > (f.rest ?? 1.2)) { S[i + 3] = 2; s.t = 0; }
      }
    }
    function feelFoes(me) {                                 // every device judges its own goblin
      for (const s of slots) {
        const f = s.f, i = at(s.i), k = S[i + 3], lob = f.kind === 'lob', live = lob ? k >= 1 : k === 4;
        if (live && !struckBy[s.i]) {
          const d = Math.hypot(me.x - S[i], me.z - S[i + 2]);
          if (d < (f.radius ?? (lob ? 1.7 : 1.6)) && Math.abs(me.y - S[i + 1]) < 2 && !hopping(mine())) {
            const ux = d > .05 ? (me.x - S[i]) / d : 0, uz = d > .05 ? (me.z - S[i + 2]) / d : 1, push = f.push ?? 7;
            api.knock(ux * push, uz * push, .3, f.dmg ?? 9);
            ctx.floatText(me.x, me.y + 2, me.z, f.word ?? 'OW!', '#ff8a8a');
          }
        }
        struckBy[s.i] = live;
      }
    }
    function drawFoes(dt, t) {
      for (const s of slots) {
        const f = s.f, i = at(s.i), k = S[i + 3], lob = f.kind === 'lob', on = k > 0 && S[0] === 1 && !(S[FIN] > 0), g = s.g;
        g.visible = on && (!lob || k < 1.5); s.ring.visible = on && (lob ? true : k === 3 || k === 4 || k === 1);
        if (!on) { if (seen[s.i] > 1 && S[0] === 1 && !lob) puff(g.position.x, g.position.y + .6, g.position.z, [f.color ?? WHITE, WHITE], 18, 5, 3); seen[s.i] = 0; continue; }
        const x = S[i], y = S[i + 1], z = S[i + 2];
        if (lob) {
          const u = Math.min(1, k), p = f.from(S, s.i);
          g.position.set(lerp(p.x, x, u), lerp(p.y, y + .3, u) + Math.sin(u * Math.PI) * (f.arc ?? 4), lerp(p.z, z, u));
          g.rotation.set(t * 7, t * 4, 0); g.scale.setScalar(f.scale ?? 1.25);
          s.ring.position.set(x, y + .08, z); s.ring.scale.setScalar((f.radius ?? 1.7) * (k >= 1 ? 1.15 : .7 + .3 * u + Math.sin(t * 14) * .04));
          if (k >= 1 && !(seen[s.i] >= 1)) { puff(x, y + .3, z, [f.color ?? '#ff6a4a', '#ffffff'], 28, 7, 4, .22); tone(150, 60, .2, 'sawtooth', .1); }
        } else {
          if (!seen[s.i]) { puff(x, y + .6, z, [f.color ?? WHITE, WHITE], 16, 3, 2); if (!s.said) { s.said = true; ctx.floatText(x, y + 2, z, f.name ?? 'LOOK OUT!', '#ff8a8a'); tone(300, 620, .25, 'square', .07); } }
          const near = g.position.distanceTo({ x, y, z }) < 4 && seen[s.i], e = near ? 1 - Math.exp(-18 * dt) : 1;
          const ox = g.position.x, oz = g.position.z;
          g.position.set(lerp(ox, x, e), lerp(g.position.y - (s.bob ?? 0), y, e), lerp(oz, z, e));
          s.bob = Math.abs(Math.sin(t * 9 + s.i)) * .25; g.position.y += s.bob;
          if (Math.hypot(x - ox, z - oz) > .02) g.rotation.y = Math.atan2(x - ox, z - oz);
          g.rotation.x = k === 3 ? -.45 : k === 4 ? .6 : 0;
          g.scale.setScalar((f.scale ?? 1.4) * (k === 1 ? .5 + .5 * Math.abs(Math.sin(t * 16)) : k === 3 ? 1.2 + Math.sin(t * 30) * .08 : 1));
          s.ring.position.set(x, y + .08, z); s.ring.scale.setScalar(k === 1 ? .8 : 1.6);
        }
        seen[s.i] = k;
      }
    }

    return {
      S,
      setup() {
        if (root) return;
        root = new THREE.Group();
        o.build(root, api);
        for (const s of slots) { s.g = group(root); s.g.visible = false; model(s.g, s.f.look); s.ring = ring(root, s.f.ring ?? '#ff3b5c', 1, 14); s.ring.visible = false; }
        showDemo = demo(root, o.demo);
        ctx.stage.add(root);
        o.view?.(0, 0, api);
      },
      update(dt) {
        if (!root) return;
        clock += dt;
        noteRolls();
        const hits = (ctx.swings?.() ?? []).filter(h => !(h.y < -50)), host = ctx.isHost();
        if (!synced) { ctx.banner(o.title, o.how, o.color); chime(392); }
        if (host && S[0] === 0 && (wait += dt) > (o.wait ?? 4)) S[0] = 1;
        for (const q of party()) {                       // who is down, and who is on the way back
          const d = isDown(q), was = wasDown.get(q.peer);
          if (was && !d) climbing.set(q.peer, ctx.time() + 1);
          if (d && !was && host && S[0] === 1 && !S[FIN]) S[HURTS]++;
          wasDown.set(q.peer, d);
        }
        if (S[0] === 1) {
          if (S[FIN] > 0) { if (host && (S[FIN] += dt) > 3.2) S[0] = 2; }
          else {
            S[2] += dt;
            if (host) {
              const failed = S[1];
              o.host(dt, hits, api);
              if (!S[FIN]) {
                runFoes(dt, hits);
                if (S[1] === failed && S[HURTS] >= hearts()) S[1]++;
                if (S[1] > failed) { S[HURTS] = 0; clearFoes(); o.rollback?.(S, api); }
              }
            }
          }
        }
        if (synced) {
          if (P[0] === 0 && S[0] === 1) { ctx.callout(o.go ?? 'GO!'); tone(880, 880, .12, 'square', .1); }
          if (S[1] > P[1]) {
            ctx.callout(o.failWord ?? 'AGAIN!'); ctx.flash('#ff4d5e'); ctx.shake(.5); thud(); hurt(8);
            if (down) release();
            floorAt = null; safeT = 1.8;
            if (o.cp) api.back(o.cp(S));
            if (S[1] >= 2 && P[1] < 2) { ctx.say(o.who, o.easier, GOLD); ctx.toast(o.easier); }
          }
          if (S[FIN] > 0 && !(P[FIN] > 0)) { ctx.callout(o.winWord); ctx.banner(o.winWord, o.winSub, GOLD); ctx.flash('#fff2a8'); ctx.shake(.35); chime(523, .13); chime(784, .08); }
          o.react?.(P, api);
        }
        synced = true;
        const me = ctx.me;
        safeT = Math.max(0, safeT - dt);
        if (knockT > 0) { knockT -= dt; ctx.push(kx, kz); }
        if (down) {
          down.t += dt;
          if (down.t >= down.for || S[0] !== 1 || S[FIN] > 0) release();
          else ctx.pin?.({ x: down.x, y: DOWN_Y, z: down.z, face: down.face });
        } else if (S[0] === 1 && S[FIN] === 0 && me) {
          o.local?.(dt, me, api, hits);
          feelFoes(me);
          const flying = o.airborne?.();
          if (!down && !flying) {
            const g = ctx.layers.ground(me.x, me.z, me.y);
            if (g && me.y - g.y < .35) floorAt = g.y;
            if ((o.kill !== undefined && me.y < o.kill(S)) || (floorAt !== null && me.y < floorAt - (o.drop ?? 4.5))) api.fall();
          } else floorAt = null;
        }
        if (S[FIN] > 0 && S[0] < 2 && (shotT -= dt) <= 0 && shots < 14) {
          shotT = .22;
          const p = o.centre?.(S) ?? me, a = noise(shots, 3) * TAU, r = 2 + noise(shots, 5) * 4;
          puff(p.x + Math.cos(a) * r, p.y + 3 + noise(shots, 7) * 3, p.z + Math.sin(a) * r * .6, [o.color ?? GOLD, WHITE, GOLD], 30, 6, 2, .2, 1.1, 5);
          tone(300 + noise(shots) * 500, 900, .12, 'square', .05); shots++;
        }
        o.view?.(dt, clock, api);
        drawFoes(dt, clock);
        showDemo(clock, S[0] === 0 || (S[0] === 1 && S[2] < 3));
        P = S.slice();
      },
      state: () => S.map(v => Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0),
      apply(a) { for (let i = 0; i < S.length; i++) if (Number.isFinite(a?.[i])) { if (i === 2 && Math.abs(a[i] - S[i]) < .25) continue; S[i] = a[i]; } },
      done: () => S[0] === 2,
      hud: () => {
        if (S[FIN] > 0 || S[0] === 2) return o.winWord;
        if (S[0] === 0) return o.how;
        const all = hearts(), left = Math.max(0, all - S[HURTS]);
        return o.hud(S) + '  ' + '\u2665'.repeat(left) + '\u2661'.repeat(all - left);
      },
      target: () => S[0] === 2 || S[FIN] > 0 ? null : o.target?.(S) ?? null,
      camera: () => down && lastCam ? lastCam : (lastCam = o.camera(S)),
      // for testers
      get hurts() { return S[HURTS]; }, get hearts() { return hearts(); }, foes: () => slots.map(s => ({ kind: s.f.kind ?? 'chase', x: S[at(s.i)], y: S[at(s.i) + 1], z: S[at(s.i) + 2], k: S[at(s.i) + 3] })),
      fall: () => api.fall(),
      win() { if (!S[FIN]) S[FIN] = .01; },
      dispose() { if (root) { ctx.stage.remove(root); root.traverse(q => q.geometry?.dispose()); root = null; } }
    };
  }
  const stageMap = o => ({
    name: o.name, line: o.line ?? '', floorY: o.floorY ?? -20, start: o.start, marks: o.marks ?? {}, pieces: o.pieces, checkpoints: o.checkpoints ?? [o.start],
    theme: { sky: o.sky, fog: o.fog ?? [40, 130], sun: o.sun ?? '#ffe8c0', light: o.light ?? [.85, .8, .78], air: o.air ?? ['#ffffff'], abyss: { type: o.abyss ?? 'dark', colors: o.colors } },
    palette: { top: '#a87a4a', side: '#7a5232', under: '#4a3020', trim: '#e0b878', pattern: 'wood', ...o.palette }, skins: o.skins,
    art: o.art
  });
  const camera = (focus, dist, pitch, yaw = 0) => ({ dist, pitch, yaw, focus: { x: focus.x, y: focus.y, z: focus.z } });
  // what the fighting-back things look like
  const eyes = (l, y, z, c = '#ff2a4a', dx = .17) => { for (const s of [-1, 1]) l.box(s * dx, y, z, .14, .14, .05, c); };
  const looks = {
    critter: (body, wing) => (b, l) => { b.box(0, .7, 0, .8, .7, .8, body, 'fur'); eyes(l, .8, .42); l.box(0, .62, .5, .2, .16, .2, '#ffb02a'); for (const s of [-1, 1]) b.box(s * .62, .82, 0, .5, .1, .56, wing, 'cloth', 0, 0, s * .4); b.box(-.18, .2, 0, .1, .4, .1, '#4a2a1a'); b.box(.18, .2, 0, .1, .4, .1, '#4a2a1a'); },
    wisp: c => (b, l) => { l.box(0, .9, 0, .66, .66, .66, c, 'plain', .5, .6, 0); l.box(0, .9, .36, .44, .2, .08, '#ffffff'); eyes(l, .92, .42, '#1a0a20', .14); for (let k = 1; k < 4; k++) l.box(0, .9 - k * .14, -.3 - k * .28, .34 - k * .07, .34 - k * .07, .24, c); },
    ball: (c, hot) => (b, l) => { b.box(0, 0, 0, .8, .8, .8, c, 'stone'); b.box(0, 0, 0, .94, .5, .5, c, 'stone', .6, .4, .3); l.box(0, .2, 0, .3, .56, .86, hot); }
  };

  return { THREE, kit, TAU, clamp, lerp, wrap, noise, tone, chime, thud, puff, party, alive, head, near, mine, hopping, hurt, model, group, ring, scroller, demo, piece, stageMap, camera, looks };
}

// two red eyes on the front of a creature
const eyes2 = l => { for (const s of [-1, 1]) l.box(s * .2, .84, .58, .15, .14, .05, '#ff2a4a'); };

export function createSetpiecesA(ctx) {
  const K = pieceKit(ctx);
  const { THREE, TAU, clamp, lerp, wrap, noise, tone, chime, puff, party, alive, head, near, hopping, model, group, ring, scroller, piece, stageMap, camera, looks } = K;
  const DEFS = {};

  /* ============ royal_cradle: walk a rolling cradle down the wax spiral ============ */
  const CR = { R: 13, SWEEP: Math.PI * 3, Y0: 12 };
  CR.LEN = CR.R * CR.SWEEP;
  const spiral = (s, out = 0) => { const u = clamp(s / CR.LEN, 0, 1), a = u * CR.SWEEP + (s < 0 ? s / CR.R : 0); return { x: Math.sin(a) * (CR.R + out), y: CR.Y0 * (1 - u), z: Math.cos(a) * (CR.R + out), a }; };
  // how far down the spiral a goblin is
  const along = q => { let best = 0, d = 1e9; for (let n = -1; n <= 2; n++) { const a = Math.atan2(q.x, q.z) + n * TAU; if (a < -.6 || a > CR.SWEEP + .4) continue; const s = a * CR.R, y = spiral(s).y, e = Math.abs(y - q.y); if (e < d) { d = e; best = s; } } return best; };
  DEFS.royal_cradle = {
    name: 'The Runaway Cradle', hint: 'Walk the cradle down. Bonk paws.', items: [], seconds: 75,
    stage: () => {
      const a = -.2;
      return stageMap({
        name: 'The Wax Spiral', sky: ['#3a1c08', '#c8801c'], fog: [30, 90], sun: '#ffd27a', light: [1, .84, .6], floorY: -12, abyss: 'water', colors: ['#a86410', '#d8901c', '#ffe09a'],
        start: [Math.sin(.03) * CR.R, CR.Y0, Math.cos(.03) * CR.R],
        palette: { top: '#d89a2a', side: '#9a6410', under: '#5a3404', trim: '#fff2a8', pattern: 'scale' },
        pieces: [
          { k: 'helix', x: 0, z: 0, r: CR.R, w: 6, y0: CR.Y0, y1: 0, a0: 0, sweep: CR.SWEEP, flat: .25, open: true },
          { k: 'disc', x: Math.sin(a) * CR.R, y: CR.Y0, z: Math.cos(a) * CR.R, r: 3, open: true },
          { k: 'disc', x: 0, y: 0, z: -CR.R, r: 3.6 }
        ],
        art(art) {
          for (let k = 0; k < 26; k++) {                       // the comb in the middle and the hive wall
            const a = k / 26 * TAU;
            for (let j = 0; j < 7; j++) art.far(Math.sin(a) * 25, -8 + j * 4.6 + (k % 2) * 2.3, Math.cos(a) * 25, 5.6, 4.2, 2, noise(k, j) > .7 ? '#7a4a14' : '#3e2408', 'scale', 0, a, 0);
            if (k % 2) art.glow(Math.sin(a) * 23.8, 2 + noise(k) * 12, Math.cos(a) * 23.8, 1.6, 1.8, .3, '#ffd66a', 0, a, 0);
          }
          for (let j = 0; j < 12; j++) for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + j * .35, r = 6.4 - (j % 3) * .5; art.box(Math.sin(a) * r, -10 + j * 2.1, Math.cos(a) * r, 4.8, 2, 2.4, (j + k) % 3 ? '#4a2c0a' : '#6a4212', 'scale', 0, a, 0); }
          for (let i = 0; i < 18; i++) { const a = art.rr(0, TAU); art.drip(Math.sin(a) * 20, art.rr(8, 22), Math.cos(a) * 20, '#ffd66a'); }
          for (let i = 0; i < 5; i++) art.sparkle(art.rr(-14, 14), art.rr(2, 14), art.rr(-14, 14), 5, ['#fff2a8', '#ffd66a'], 1, .2);
        }
      });
    },
    make() {
      let cradle, baby, paw, door, holes, arches = [], crackView, peekT = 0, swiped = 0;
      const L = CR.LEN, LAST = L - 25;
      const tip = (S) => { const u = clamp((S[2] - S[8]) / 2.4, 0, 1); return spiral(S[5], S[6] * (3.4 - 2.7 * u)); };
      const m = piece({
        n: 14, title: 'THE RUNAWAY CRADLE', how: 'Stay with the cradle. Bonk the bear paws!', color: '#ffd23d', who: 'Buzz Bellamy', failWord: 'BACK TO THE ARCH!', easier: 'Her Majesty sends the bear a snack. Slower paws.', winWord: 'SNUG!', winSub: 'The nursery door is shut and warm',
        demo: { from: [2.2, 12, 12.8], to: [3.4, 11.9, 12.4], act: 'bonk', label: 'BONK THE PAWS' },
        cp: S => { const p = spiral(Math.max(1, Math.floor(S[3] / 30) * 30 + 2)); return [p.x, p.y, p.z]; },
        kill: S => spiral(S[3]).y - 5, drop: 5, back: S => { const p = spiral(Math.max(.5, S[3] - 2)); return [p.x, p.y, p.z]; },
        rollback: S => { S[3] = Math.max(0, Math.floor((S[3] - 6) / 30) * 30); S[7] = 0; S[9] = 0; },
        foes: [{ n: 4, every: 4.5, speed: 3.3, dmg: 8, push: 7, name: 'ANGRY BEES!', word: 'STUNG!', color: '#ffd23d', ring: '#ffd23d', scale: 1.35,
          count: (S, h) => S[3] < 14 ? 0 : 1 + Math.floor(h / 2) + (S[3] > 60 ? 1 : 0),
          from: (S, i) => { const p = spiral(S[3] + 6 + i * 2, i % 2 ? 6 : -6); return { x: p.x, y: p.y + .4, z: p.z }; },
          look: (b, l) => { l.box(0, .8, 0, .66, .5, .8, '#ffd23d'); for (const z of [-.16, .16]) b.box(0, .8, z, .7, .54, .14, '#2a1a10'); b.box(0, .8, -.52, .14, .14, .3, '#2a1a10'); for (const s of [-1, 1]) { l.box(s * .17, .86, .42, .14, .14, .04, '#ff2a4a'); l.box(s * .5, 1.16, 0, .56, .06, .4, '#dff6ff', 'plain', 0, 0, s * .4); } } }],
        build(root) {
          cradle = group(root);
          model(cradle, b => {
            b.box(0, .45, 0, 1.7, .5, 2.2, '#f4f0ff', 'wood'); for (const s of [-1, 1]) { b.box(s * .9, .8, 0, .18, .6, 2.3, '#ff8ab8', 'wood'); b.box(s * .65, .12, 0, .2, .2, 2.7, '#7a4a22', 'wood'); }
            b.box(0, .95, -1.1, 1.9, .9, .2, '#ff8ab8', 'wood'); b.box(0, .7, 1.1, 1.9, .4, .2, '#ff8ab8', 'wood'); b.box(0, .66, .2, 1.5, .3, 1.5, '#8ad8ff', 'cloth'); b.box(0, .12, 1.75, 1.5, .14, .7, '#ffe28a', 'wood');
          }, true);
          baby = group(cradle, 0, 1.05, -.4);
          model(baby, (b, l) => {
            b.box(0, 0, 0, .7, .6, .6, '#ffd23d', 'fur'); b.box(0, -.05, .45, .6, .5, .3, '#2a1a10', 'fur'); b.box(0, -.08, .72, .5, .4, .24, '#ffd23d', 'fur');
            for (const s of [-1, 1]) { l.box(s * .18, .06, -.31, .12, .14, .04, '#201018'); b.box(s * .46, .34, .2, .36, .06, .5, '#dff6ff', 'plain', 0, 0, s * .4); b.box(s * .16, .44, -.2, .06, .3, .06, '#2a1a10'); }
          }, true);
          paw = group(root);
          const limb = group(paw); limb.scale.setScalar(1.6);
          model(limb, (b, l) => {
            b.box(0, .7, 0, 1.5, 1.1, 1.4, '#a86a3a', 'fur'); l.box(0, .72, .72, .7, .5, .06, '#ff8a9a'); for (const s of [-.5, 0, .5]) { b.box(s, .9, .85, .38, .4, .4, '#c8844a', 'fur'); l.box(s, .86, 1.2, .16, .16, .34, '#fff4dc'); }
            b.box(0, .7, -1.6, 1.1, .8, 2.2, '#8a5228', 'fur');
          });
          paw.userData.ring = ring(root, '#ff2a5a', 2.2);
          holes = group(root);
          model(holes, b => { b.box(0, 1, 0, 2.4, 2.4, .6, '#2a1406'); for (const s of [-1, 1]) b.box(s * 1.35, 1, 0, .4, 2.6, .9, '#ffd66a', 'scale'); });
          for (let s = 30; s < L - 10; s += 30) { const p = spiral(s), g = group(root, p.x, p.y, p.z); g.rotation.y = p.a + Math.PI / 2; model(g, (b, l) => { for (const e of [-1, 1]) { b.box(e * 3.3, 1.8, 0, .5, 3.6, .5, '#c88418', 'scale'); l.box(e * 3.3, 3.8, 0, .6, .6, .6, '#fff2a8'); } b.box(0, 3.9, 0, 7, .35, .35, '#c88418', 'scale'); }); arches.push(g); }
          door = group(root, 0, 0, -CR.R);
          door.rotation.y = CR.SWEEP + Math.PI / 2;
          model(door, (b, l) => { for (const e of [-1, 1]) b.box(e * 2.6, 2, 3, 1.2, 4, 1, '#ffd66a', 'scale'); b.box(0, 4.3, 3, 6.4, .9, 1, '#ffd66a', 'scale'); l.box(0, 2, 3.7, 4, 3.8, .2, '#ffb347'); l.box(0, 4.4, 2.4, 1.4, .6, .1, '#fff6c8'); });
          crackView = group(root);
          model(crackView, (b, l) => { for (let i = 0; i < 9; i++) { b.box(-3 + i * .75, .1 + noise(i) * .3, noise(i, 2) - .5, .6, .2 + noise(i, 3) * .4, .9, '#8a5408', 'crack', noise(i), noise(i, 4), 0); l.box(-3 + i * .75, .04, noise(i, 5) * 2 - 1, .5, .05, 1.4, '#ff7a1a'); } });
        },
        host(dt, hits, api) {
          const S = api.S, T = S[2], fast = S[3] > LAST;
          if (S[3] < L) S[3] = Math.min(L, S[3] + dt * (fast ? 4.5 : 3.6) * (api.easy ? .85 : 1));
          // a paw from a hole ahead
          if (S[7] === 0 && S[3] < LAST - 11 && T - S[8] > (api.easy ? 5 : 2.8)) { S[5] = S[3] + 10; S[6] = noise(++S[4]) < .5 ? -1 : 1; S[7] = 1; S[8] = T; }
          if (S[7] === 1) {
            const p = tip(S);
            if (hits.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 2.6 && Math.abs(h.y - p.y) < 2)) { S[7] = 2; S[8] = T; }
            else if (S[3] > S[5] - .6) { S[7] = 3; S[8] = T; if (++S[9] >= (api.easy ? 4 : 3)) { S[1]++; S[9] = 0; S[3] = Math.max(0, Math.floor(S[3] / 30) * 30); S[7] = 0; } }
          } else if (S[7] > 1 && T - S[8] > 1) { S[7] = 0; S[8] = T; }
          // the last stretch: hop on the back step
          if (fast && near(spiral(S[3] - 1.4).x, spiral(S[3] - 1.4).z, 2.8, spiral(S[3]).y).some(q => q.dodge)) S[10] = 1;
          if (S[3] >= L && S[10]) m.win();
        },
        local(dt, me, api) {
          const S = api.S, T = S[2], gust = T % 11, mine = along(me);
          if (gust < 1.4 && T > 8 && S[3] < LAST) {                              // a draught through a bite hole
            const a = Math.atan2(me.x, me.z), d = Math.floor(T / 11) % 2 ? 1 : -1;
            ctx.push(Math.sin(a) * d * 1.8, Math.cos(a) * d * 1.8);
            if (Math.random() < dt * 30) puff(me.x - Math.sin(a) * d * 2, me.y + 1, me.z - Math.cos(a) * d * 2, ['#fff6d8'], 1, 4, .5, .1, .4, 0);
          }
          if (S[3] > LAST && mine < S[3] - 10) api.fall('THE COMB CRACKS!');
          if (S[7] === 1 && T - S[8] > 1.1 && swiped !== S[4]) {                 // the paw swipes at whoever is still in reach
            const p = tip(S), q = spiral(S[5]);
            if (Math.hypot(me.x - p.x, me.z - p.z) < 1.9 && Math.abs(me.y - p.y) < 2) { swiped = S[4]; if (!hopping(K.mine())) api.knock(Math.sin(q.a) * S[6] * -9, Math.cos(q.a) * S[6] * -9, .36, 10); }
          }
        },
        react(P, api) {
          const S = api.S, p = tip(S);
          if (S[7] === 2 && P[7] === 1) { tone(400, 120, .2, 'square', .14); ctx.shake(.3); puff(p.x, p.y + 1, p.z, ['#ffffff', '#ffd66a'], 24, 5, 3); ctx.floatText(p.x, p.y + 2, p.z, 'OW!', '#fff2a8'); }
          if (S[7] === 3 && P[7] === 1) { ctx.callout('A PAW GOT IT!'); ctx.flash('#ff8a4a'); tone(200, 90, .4, 'sawtooth', .12); }
          if (S[7] === 1 && P[7] === 0) tone(90, 140, .5, 'sawtooth', .1);
          if (P[3] <= LAST && S[3] > LAST) { ctx.callout('ROLL ONTO THE STEP!'); ctx.shake(.6); ctx.say('Buzz Bellamy', 'The comb is cracking! Hop on the back step!', '#ffd23d'); }
        },
        view(dt, t, api) {
          const S = api.S, p = spiral(S[3]);
          cradle.position.set(p.x, p.y, p.z); cradle.rotation.set(0, p.a + Math.PI / 2, Math.sin(t * 3) * .07);
          baby.position.y = 1.05 + Math.abs(Math.sin(t * 4)) * .1;
          const on = S[7] > 0, q = tip(S), h = spiral(S[5], (S[6] || 1) * 3.6);
          paw.visible = holes.visible = on; paw.userData.ring.visible = S[7] === 1;
          if (on) {
            const out = S[7] === 2 ? (S[6] || 1) * clamp((S[2] - S[8]) * 4, 0, 3) : 0;
            paw.position.set(q.x + Math.sin(q.a) * out, q.y + Math.sin(t * 8) * .08, q.z + Math.cos(q.a) * out); paw.rotation.y = h.a + (S[6] > 0 ? Math.PI : 0);
            holes.position.set(h.x, h.y, h.z); holes.rotation.y = h.a;
            paw.userData.ring.position.set(q.x, q.y + .45, q.z);
          }
          crackView.visible = S[3] > LAST;
          if (crackView.visible) { const c = spiral(S[3] - 8); crackView.position.set(c.x, c.y, c.z); crackView.rotation.y = c.a + Math.PI / 2; if ((peekT -= dt) < 0) { peekT = .12; puff(c.x, c.y, c.z, ['#ffb347', '#c88418'], 6, 4, 4); } }
        },
        hud: S => S[3] > LAST && !S[10] ? 'ROLL onto the back step!' : S[3] > LAST ? 'Aboard! Hold on!' : (S[7] === 1 ? 'A PAW! BONK IT!  ' : 'Bonk the bear paws · ') + `Nursery in ${Math.ceil((L - S[3]) / 2)} m - grabbed ${S[9]} of ${S[1] >= 2 ? 4 : 3}`,
        target: S => S[7] === 1 ? tip(S) : spiral(S[3]),
        centre: () => ({ x: 0, y: 2, z: -CR.R }),
        camera: S => { const c = spiral(S[3]), me = ctx.me ?? c, a = c.a; return camera({ x: lerp(c.x, me.x, .45), y: lerp(c.y, me.y, .5) + .5, z: lerp(c.z, me.z, .45) }, 10.5, .78, Math.atan2(-Math.cos(a), Math.sin(a))); }
      });
      return m;
    }
  };

  /* ============ bell_swing: pump the great bell from its yoke ============ */
  const PERIOD = 3;
  DEFS.bell_swing = {
    name: 'Ring The Deep', hint: 'Roll at the top of each swing', items: [], seconds: 80,
    stage: () => stageMap({
      name: 'The Drowned Bell', sky: ['#021624', '#0a5a6a'], fog: [28, 84], sun: '#9ae8e0', light: [.66, .9, .94], floorY: -16, abyss: 'water', colors: ['#063a48', '#0a5868', '#7ae0d0'],
      start: [0, 0, 1.5], pieces: [{ k: 'deck', x: 0, y: 0, z: 0, w: 11, d: 7, open: true }],
      palette: { top: '#8a6a44', side: '#5a4026', under: '#342416', trim: '#d8b060', pattern: 'wood' },
      art(a) {
        for (let i = 0; i < 6; i++) a.sparkle(-12 + i * 5, a.rr(-4, 6), a.rr(-8, 4), 4, ['#c8fff0', '#7ae0d0'], 2, .9);
        a.group(0, 0, 0, b => {                                          // the bell itself hangs under the yoke
          const prof = [[3, -1], [3.8, -2], [4.3, -3.4], [4.6, -4.8], [5.4, -6]];
          for (const [r, y] of prof) for (let k = 0; k < 18; k++) { const an = k / 18 * TAU; b.box(Math.sin(an) * r, y, Math.cos(an) * r * .72, r * .37, 1.4, .6, y < -5 ? '#e8c060' : '#b88a34', 'metal', 0, an, 0); }
          for (const s of [-1, 1]) { b.box(s * 5.8, .4, 0, .6, 1.6, 7.4, '#4a3020', 'wood'); b.box(s * 4.6, 6, 0, .26, 12, .26, '#2a3a3a', 'metal'); }
          b.box(0, -.95, 0, 11.4, .7, 2.2, '#4a3020', 'wood');
        });
      }
    }),
    make() {
      let world, net, glass = [], wall, marks, dodging = new Map(), netHit = new Map(), netFail = 0;
      const GOAL = [3, 6, 9], HEIGHT = 9;
      const theta = S => (.07 + .055 * S[3]) * Math.sin(TAU * S[2] / PERIOD);
      // seconds to the nearest top of the swing, and which swing that is
      const tops = T => { const k = Math.round((T - PERIOD / 4) / (PERIOD / 2)); return { k, d: T - (PERIOD / 4 + k * PERIOD / 2) }; };
      const netZ = T => (((T + PERIOD / 4) % (PERIOD / 2)) - PERIOD / 4) * 8.5;  // crosses the middle at the bottom
      const pane = S => ({ x: S[5] % 2 ? 4.6 : -4.6, y: 0, z: -2.2 + (S[5] % 3) * 1.6 });
      const m = piece({
        n: 12, title: 'RING THE DEEP', how: 'ROLL at the top of each swing!', color: '#8ae8e0', who: 'Sister Bubbles', failWord: 'SHE SLOWS!', easier: 'The tide helps push. A wider moment to pump.', winWord: 'BONG!', winSub: 'The whole deep heard it',
        demo: { from: [-3.5, 0, 1], to: [-1, 0, 1], act: 'roll', label: 'ROLL AT THE TOP' }, kill: () => -5, cp: () => [0, 0, 1],
        rollback: S => { S[3] = Math.max(S[4] ? GOAL[S[4] - 1] - 1 : 0, S[3] - 1); if (S[4]) S[5] = Math.max(0, S[5] - 2); },
        foes: [
          { n: 3, every: 4, speed: 3.1, dmg: 9, push: 9, name: 'ANGLER FISH!', word: 'CHOMP!', color: '#3ac8d8', ring: '#3ac8d8', scale: 1.9,
            count: (S, h) => S[4] === 0 ? (S[2] > 8 ? 1 : 0) : 1 + Math.floor(h / 2) + (S[4] === 3 ? 1 : 0),
            from: (S, i) => ({ x: (i % 2 ? 1 : -1) * 9, y: -1, z: -1 + i * .8 }),
            look: (b, l) => { b.box(0, .7, 0, .9, .8, 1.1, '#1a4a5a', 'scale'); b.box(0, .7, -.75, .2, .6, .4, '#2a6a7a', 'scale'); b.box(0, .34, .5, .8, .16, .4, '#0a2a34'); for (let k = -2; k <= 2; k++) l.box(k * .16, .48, .68, .08, .2, .08, '#f4ffff'); eyes2(l); l.box(0, 1.5, .5, .24, .24, .24, '#fff2a8'); b.box(0, 1.24, .3, .06, .4, .06, '#1a4a5a'); } },
          { kind: 'lob', n: 2, every: 3.2, dmg: 10, push: 8, color: '#8ae8ff', word: 'SPLASH!', ring: '#8ae8ff',
            count: (S, h) => S[4] < 2 ? 0 : h > 2 ? 2 : 1, from: (S, i) => ({ x: i ? 8 : -8, y: -4, z: -9 }), look: looks.ball('#1a6a8a', '#c8fff0') }
        ],
        build(root) {
          world = group(root, 0, 12, 0);
          model(world, (b, l) => {
            b.box(0, 3, 0, 24, 1.4, 2.4, '#4a3020', 'wood');
            for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
              const x = s * 17, z = -24 + i * 6;
              b.box(x, -12, z, 2, 24, 2, '#3a5a64', 'brick'); b.box(x * .84, 0, z, 6, 1, 1.2, '#4a707a', 'brick', 0, 0, s * .7);
              l.box(x - s * 1.1, -10 + (i % 3) * 3, z + 3, .2, 6, 2.2, ['#3ac8d8', '#8a6ae8', '#ffd66a', '#e86a9a'][(i + (s > 0 ? 2 : 0)) % 4]);
            }
            for (let i = 0; i < 40; i++) { const x = (noise(i) - .5) * 44, z = -26 - noise(i, 2) * 14; b.box(x, -24 + noise(i, 3) * 8, z, 1 + noise(i, 4) * 2, 2 + noise(i, 5) * 10, 1.4, i % 3 ? '#1a7a6a' : '#c86a7a', 'leaf'); }
          });
          net = group(root);
          model(net, (b, l) => { for (let x = -5.5; x <= 5.5; x += .9) b.box(x, .3, 0, .08, .6, .08, '#c8b080', 'cloth'); b.box(0, .6, 0, 11.4, .12, .12, '#e8d0a0', 'cloth'); b.box(0, .2, 0, 11.4, .08, .08, '#e8d0a0', 'cloth'); for (let i = 0; i < 5; i++) { l.box(-4 + i * 2, .42, .1, .6, .26, .1, ['#ff9a4a', '#ffd66a', '#8ae8ff'][i % 3]); } });
          for (let i = 0; i < 2; i++) { const g = group(root); model(g, (b, l) => { b.box(0, 1.3, 0, .3, 2.8, 2.4, '#2a3a4a', 'metal'); l.box(0, 1.5, 0, .36, 2.2, 1.8, '#e86a9a'); l.box(0, 1.9, 0, .4, .8, .8, '#ffd66a'); l.box(0, .9, 0, .4, .7, 1.2, '#3ac8d8'); }); glass.push(g); }
          wall = group(root, 0, 0, -12);
          model(wall, (b, l) => { b.box(0, 1, 0, 8, 12, 1.4, '#c89a40', 'metal'); l.box(0, 1, .8, 3, 3, .2, '#fff2a8', 'plain', 0, 0, .785); });
          marks = ring(root, '#fff2a8', 2.2, 24); marks.position.set(0, .06, 0);
        },
        host(dt, hits, api) {
          const S = api.S, T = S[2], t = tops(T), win = api.easy ? .45 : .31;
          for (const q of party()) {
            const was = dodging.get(q.peer); dodging.set(q.peer, q.dodge);
            if (q.dodge && !was && Math.abs(t.d) < win && S[6] !== t.k + 1) { S[6] = t.k + 1; S[3] = Math.min(HEIGHT, S[3] + (api.easy ? .95 : .65)); S[7]++; if (S[4] === 3) S[5]++; }
          }
          if (t.d > win && S[6] !== t.k + 1 && S[8] !== t.k + 1) { S[8] = t.k + 1; if (S[4] !== 2 && S[3] > (S[4] ? GOAL[S[4] - 1] - 1 : 0)) S[3] = Math.max(0, S[3] - .25); }
          if (S[4] === 0 && S[3] >= GOAL[0]) { S[4] = 1; S[5] = 0; }
          if (S[4] === 1) {                                  // nets: each pass, did most goblins clear it?
            const z = netZ(T);
            for (const q of alive()) if (Math.abs(q.z - z) < .45 && !hopping(q)) netHit.set(q.peer, 1);
            const k = Math.floor((T + PERIOD / 4) / (PERIOD / 2));
            if (k !== netFail) { if (netFail && netHit.size <= head() / 2) S[5]++; else if (netFail) { S[3] = Math.max(GOAL[0] - 1, S[3] - .7); S[9]++; if (S[9] % 4 === 0) S[1]++; } netFail = k; netHit.clear(); }
            if (S[5] >= 6) { S[4] = 2; S[5] = 0; }
          } else if (S[4] === 2) {
            const p = pane(S);
            if (hits.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 2.3)) { S[5]++; S[3] = Math.min(HEIGHT - 1, S[3] + .5); }
            if (S[5] >= 8) { S[4] = 3; S[5] = 0; }
          } else if (S[4] === 3 && S[5] >= 5) m.win();
        },
        local(dt, me, api) {
          const S = api.S;
          ctx.push(theta(S) * 4.4, 0);                                     // the deck pours you toward the low side
          if (S[4] === 1 && Math.abs(me.z - netZ(S[2])) < .45 && !hopping(K.mine())) api.knock(0, 6, .4, 9);              // a stumble from the middle, a fall from near the edge
        },
        react(P, api) {
          const S = api.S, t = tops(S[2]), o = tops(P[2]);
          if (o.d < -.35 && t.d >= -.35) { tone(660, 660, .1, 'triangle', .1); ctx.floatText(0, 3, 0, 'ROLL!', '#fff2a8'); }
          if (S[7] > P[7]) { chime(330 + S[3] * 40, .1); ctx.shake(.3); puff(0, .5, 0, ['#8ae8e0', '#ffffff'], 30, 7, 3); ctx.floatText(0, 2.6, 0, 'BIGGER!', '#8ae8e0'); }
          if (S[4] > P[4]) { ctx.callout([0, 'HOP THE NETS!', 'SMASH THE GLASS!', 'RING IT!'][S[4]]); ctx.say('Sister Bubbles', [0, 'Fish nets at the bottom! Hop them!', 'The windows are in reach. Smash them!', 'Now the BIG ones. Roll at the top!'][S[4]], '#8ae8e0'); }
          if (S[4] === 2 && S[5] > P[5]) { const p = pane(P); tone(1600, 400, .3, 'square', .12); puff(p.x, 1.5, p.z, ['#e86a9a', '#ffd66a', '#3ac8d8'], 40, 6, 4); }
          if (S[4] === 3 && S[5] > P[5]) { tone(90, 80, 1.4, 'sine', .3); ctx.shake(.8); puff(0, 1, -10, ['#ffd66a', '#ffffff'], 50, 9, 4, .24); }
        },
        view(dt, t, api) {
          const S = api.S, th = theta(S);
          world.rotation.z = -th; wall.rotation.z = -th * .3; wall.position.x = th * -14;
          net.visible = S[4] === 1; net.position.z = netZ(S[2]);
          glass.forEach((g, i) => { g.visible = S[4] === 2 && i === 0; if (i === 0) { const p = pane(S); g.position.set(p.x + Math.sign(p.x) * .7, 0, p.z); } });
          const tp = tops(S[2]);
          marks.visible = S[0] === 1 && (S[4] === 0 || S[4] === 3) && tp.d > -.8 && tp.d < .4;
          marks.scale.setScalar(1 + Math.max(0, -tp.d) * 1.6);
        },
        hud: S => ['Pump her up: ROLL at the top ' + Math.floor(S[3] / GOAL[0] * 100) + '%', `Hop the nets ${S[5]}/6`, `Smash the glass ${S[5]}/8`, `ROLL at the top ${S[5]}/5`][S[4]],
        target: S => S[4] === 2 ? pane(S) : null,
        centre: () => ({ x: 0, y: 0, z: -6 }),
        camera: () => camera({ x: 0, y: -2.6, z: 0 }, 19, .32)
      });
      return m;
    }
  };

  /* ============ minute_chase: catch the loose minute up three turning gears ============ */
  const GEARS = [[0, 0, 16], [0, 5, 0], [0, 10, -16]], GR = 7.8;
  DEFS.minute_chase = {
    name: 'The Loose Minute', hint: 'Chase it up the gears and bonk it', items: [], seconds: 80,
    stage: () => stageMap({
      name: 'The Clockwork Heart', sky: ['#1a1026', '#7a4a3a'], fog: [34, 96], sun: '#ffd8a0', light: [.95, .82, .7], floorY: -10, abyss: 'dark', colors: ['#120a14', '#241420', '#ffb347'],
      start: [0, 0, 21], pieces: [...GEARS.map(([x, y, z]) => ({ k: 'disc', x, y, z, r: GR, r0: 2.6, open: true })), ...GEARS.map(([x, y, z]) => ({ k: 'column', x, z, r: 2.6, y0: y - 1, y1: y + 1.2 }))],      // the hub is solid: only the rim drops you
      palette: { top: '#c89040', side: '#8a5a24', under: '#4a3014', trim: '#f0c870', pattern: 'metal' },
      art(a) {
        const wheel = (x, y, z, r, c, speed) => {
          const g = a.group(x, y, z, b => { for (let k = 0; k < 20; k++) { const an = k / 20 * TAU; b.box(Math.cos(an) * r, Math.sin(an) * r, 0, r * .34, r * .2, .8, c, 'metal', 0, 0, an + Math.PI / 2); if (k % 4 === 0) b.box(Math.cos(an) * r / 2, Math.sin(an) * r / 2, 0, r, .5, .4, c, 'metal', 0, 0, an); } });
          a.anim(dt => g.rotation.z += dt * speed);
        };
        for (let i = 0; i < 12; i++) wheel((i % 2 ? 1 : -1) * a.rr(14, 24), a.rr(-4, 18), a.rr(-32, 18), a.rr(2.5, 6), a.pick(['#8a5a24', '#a87030', '#6a4a3a']), (i % 2 ? .4 : -.3));
        for (const [x, y, z] of GEARS) { for (let j = 0; j < 7; j++) a.box(x, y - 1.6 - j * 2, z, 4.4 - j % 2, 2, 4.4 - j % 2, j % 2 ? '#6a4a2a' : '#7a5a34', 'brick'); }
        for (let k = 0; k < 24; k++) { const an = k / 24 * TAU; a.far(Math.cos(an) * 11, 14 + Math.sin(an) * 11, -34, 3, 1, 1, '#e8d8b0', 'bone', 0, 0, an + Math.PI / 2); }
        a.glow(0, 14, -34.4, 1, 17, .4, '#fff2c0', 0, 0, -.5).glow(0, 14, -34.6, .8, 13, .4, '#fff2c0', 0, 0, 1.2);
      }
    }),
    make() {
      let minute, legs, hands = [], teeth = [], lifts = [], dir = 1, turnAt = 0, swept = new Map(), jumpT = 9;
      const mpos = S => { const [x, y, z] = GEARS[S[3]]; return { x: x + Math.sin(S[4]) * 5.2, y, z: z + Math.cos(S[4]) * 5.2 }; };
      const hand = (S, k) => S[2] * TAU / (S[1] >= 2 ? 6 : 4.2) * (k % 2 ? -1 : 1) + k * 2;
      const panting = S => (S[2] % 4.6) > 3.5;                  // it has to stop for breath: that is your chance
      const gearOf = q => GEARS.reduce((b, g, i) => Math.abs(q.y - g[1]) < Math.abs(q.y - GEARS[b][1]) ? i : b, 0);
      const underHand = (S, q) => { const k = gearOf(q), [x, y, z] = GEARS[k], d = Math.hypot(q.x - x, q.z - z); return q.y - y < .35 && d > 2.6 && d < GR && Math.abs(wrap(Math.atan2(q.x - x, q.z - z) - hand(S, k))) < .5 / d; };
      const m = piece({
        n: 12, title: 'THE LOOSE MINUTE', how: 'Bonk the Minute! ROLL over the big hand', color: '#ffd66a', who: 'Tocky Sprocket', failWord: 'SWEPT OFF!', easier: 'The hand is getting tired. Slower sweeps.', winWord: 'TICK!', winSub: 'It is today again',
        demo: { from: [-4, 0, 18], to: [-2, 0, 14], act: 'roll', label: 'ROLL THE HAND' }, kill: () => -5, cp: S => [GEARS[S[3]][0], GEARS[S[3]][1], GEARS[S[3]][2] + 5.4],
        rollback: S => { S[6] = 0; S[4] = Math.PI; },
        foes: [
          { n: 3, every: 4.5, speed: 3.4, dmg: 9, push: 8, name: 'CUCKOOS!', word: 'PECK!', color: '#ffd66a',
            count: (S, h) => S[7] < 1 ? 0 : S[3] + Math.floor(h / 2) || 1,
            from: (S, i) => ({ x: GEARS[S[3]][0] + (i % 2 ? 7 : -7), y: GEARS[S[3]][1] + 3, z: GEARS[S[3]][2] - 3 }),
            look: looks.critter('#d84a3a', '#f0c870') },
          { kind: 'lob', n: 2, every: 3, dmg: 10, push: 7, color: '#f0c870', word: 'CLONK!', flight: 1.3, arc: 7,
            count: (S, h) => S[3] < 1 ? 0 : h > 2 ? 2 : 1, from: S => ({ x: GEARS[S[3]][0], y: GEARS[S[3]][1] + 9, z: GEARS[S[3]][2] - 6 }), look: looks.ball('#a87030', '#f0c870') }
        ],
        build(root) {
          minute = group(root);
          minute.scale.setScalar(1.7);
          model(minute, (b, l) => {
            l.box(0, 1.05, 0, .9, .9, .5, '#fff6d8'); b.box(0, 1.05, -.05, 1.1, 1.1, .36, '#d84a3a', 'metal'); l.box(0, 1.18, .29, .08, .36, .04, '#201018'); l.box(.12, 1.05, .29, .3, .08, .04, '#201018');
            for (const s of [-1, 1]) { l.box(s * .2, .84, .3, .14, .14, .04, '#201018'); b.box(s * .42, 1.72, 0, .34, .26, .3, '#f0c870', 'metal'); }
          }, true);
          legs = [-1, 1].map(s => { const g = group(minute, s * .25, .55, 0); model(g, b => { b.box(0, -.26, 0, .14, .56, .14, '#3a2a3a'); b.box(0, -.52, .14, .22, .1, .4, '#3a2a3a'); }, true); return g; });
          GEARS.forEach(([x, y, z], k) => {
            const h = group(root, x, y, z);
            model(h, (b, l) => { b.box(0, .34, 5.2, .5, .4, 5.4, '#2a1a26', 'metal'); l.box(0, .56, 5.2, .18, .06, 5.2, '#ff4d5e'); l.box(0, .4, 8.2, .9, .3, .5, '#ff4d5e'); });
            hands.push(h);
            const t = group(root, x, y, z);
            model(t, b => { for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; b.box(Math.sin(a) * (GR + .55), -.45, Math.cos(a) * (GR + .55), 1.5, .7, 1.1, '#a87030', 'metal', 0, a, 0); } b.box(0, .5, 0, 2.6, 1, 2.6, '#f0c870', 'metal'); b.box(0, 1.2, 0, 1.2, .5, 1.2, '#8a5a24', 'metal'); });
            teeth.push(t);
            if (k < 2) { const s = group(root, x, y, z - 6.4); model(s, (b, l) => { for (let j = 0; j < 4; j++) b.box(0, .12 + j * .16, 0, 2 - j * .1, .08, 2 - j * .1, '#c8c8d8', 'metal'); l.box(0, .8, 0, 1.6, .1, 1.6, '#8affd0'); for (const e of [-1, 1]) l.box(e * .3, 1.8, 0, .7, .16, .2, '#8affd0', 'plain', 0, 0, -e * .7); }); lifts.push(s); }
          });
        },
        host(dt, hits, api) {
          const S = api.S, p = mpos(S);
          jumpT += dt;
          const chasers = near(GEARS[S[3]][0], GEARS[S[3]][2], 9, p.y);
          if (chasers.length && jumpT > .8) {
            const rel = chasers.map(q => wrap(Math.atan2(q.x - GEARS[S[3]][0], q.z - GEARS[S[3]][2]) - S[4])).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
            if (S[2] > turnAt && Math.abs(rel) < 1.2) { dir = rel > 0 ? -1 : 1; turnAt = S[2] + 2; }
            if (!panting(S)) S[4] = wrap(S[4] + dir * dt * (api.easy ? 4.2 : 5.8) / 5.2);
          }
          if (jumpT > 2 && hits.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 2.2 && Math.abs(h.y - p.y) < 2)) {
            jumpT = 0; S[7]++;
            if (S[3] < 2) { if (++S[6] >= 2) { S[3]++; S[6] = 0; S[4] = Math.PI; } else S[4] = wrap(S[4] + Math.PI); }
            else if (++S[6] >= 3) m.win(); else S[4] = wrap(S[4] + Math.PI);
          }
          for (const q of alive()) { const h = underHand(S, q); if (h && !swept.get(q.peer)) S[5]++; swept.set(q.peer, h); }
        },
        local(dt, me, api) {
          const S = api.S, k = gearOf(me), [x, y, z] = GEARS[k], d = Math.hypot(me.x - x, me.z - z) || 1;
          if (d < GR && me.y - y < .3) ctx.push(-(me.z - z) / d * .5 * (k % 2 ? -1 : 1), (me.x - x) / d * .5 * (k % 2 ? -1 : 1));
          if (underHand(S, me) && !hopping(K.mine()) && d > 2.4) { const tx = (me.x - x) / d, tz = (me.z - z) / d, s = k % 2 ? -1 : 1; api.knock(tx * 9 + tz * s * 4, tz * 9 - tx * s * 4, .36, 8); }
          if (k < S[3] && Math.hypot(me.x - x, me.z - (z - 6.4)) < 1.5 && Math.abs(me.y - y) < .6) { const g = GEARS[k + 1]; api.place(g[0], g[1], g[2] + 6); tone(300, 900, .3, 'sine', .12); }
        },
        react(P, api) {
          const S = api.S;
          if (panting(S) && !panting(P) && S[0] === 1) { const p = mpos(S); ctx.floatText(p.x, p.y + 3, p.z, 'PUFF... PUFF...', '#8affd0'); tone(420, 240, .3, 'triangle', .1); }
          if (S[7] > P[7]) { const p = mpos(P); tone(900, 1400, .2, 'square', .12); ctx.shake(.3); puff(p.x, p.y + 1, p.z, ['#fff6d8', '#ffd66a', '#d84a3a'], 34, 6, 6); ctx.callout(S[3] > P[3] ? 'UP IT GOES! TAKE THE SPRING' : 'GOT IT! ' + S[6] + ' OF ' + (S[3] < 2 ? 2 : 3)); }
        },
        view(dt, t, api) {
          const S = api.S, p = mpos(S), air = clamp(1 - jumpT / .8, 0, 1);
          if (!ctx.isHost()) jumpT += dt;
          if (S[7] !== minute.userData.n) { minute.userData.n = S[7]; if (!ctx.isHost()) jumpT = 0; }
          minute.visible = !S[11];
          minute.position.set(p.x, p.y + Math.sin(air * Math.PI) * 4 + (panting(S) ? 0 : Math.abs(Math.sin(t * 9)) * .2), p.z);
          minute.scale.set(1.7, panting(S) ? 1.45 + Math.sin(t * 12) * .1 : 1.7, 1.7);
          minute.rotation.y = S[4] + dir * Math.PI / 2;
          legs.forEach((g, i) => g.rotation.x = Math.sin(t * 14 + i * Math.PI) * .9);
          hands.forEach((h, i) => h.rotation.y = hand(S, i));
          teeth.forEach((g, i) => g.rotation.y = t * .18 * (i % 2 ? -1 : 1));
          lifts.forEach((g, i) => g.visible = i < S[3]);
        },
        hud: S => S[3] < 2 ? `Catch the Minute ${S[6]}/2 - gear ${S[3] + 1} of 3` : `Bonk it at the top ${S[6]}/3`,
        target: S => { const me = ctx.me, k = me ? gearOf(me) : 0; return me && k < S[3] ? { x: GEARS[k][0], y: GEARS[k][1], z: GEARS[k][2] - 6.4 } : mpos(S); },
        centre: () => ({ x: 0, y: 10, z: -16 }),
        camera: () => { const me = ctx.me ?? { x: 0, y: 0, z: 16 }, g = GEARS[gearOf(me)]; return camera({ x: lerp(g[0], me.x, .5), y: me.y + .4, z: lerp(g[2], me.z, .5) }, 13, .9); }
      });
      return m;
    }
  };

  /* ============ tower_fall: the lighthouse stair falls away behind you ============ */
  const TOW = (() => {
    const list = [], R = 6.6;
    let a = 0, y = 0;
    const at = () => ({ x: Math.sin(a) * R, y: +y.toFixed(2), z: Math.cos(a) * R, a });
    list.push({ ...at(), land: 0 });
    for (let f = 0; f < 4; f++) {
      a += .5;
      for (let i = 0; i < 11; i++) { y += .4; if (i !== 5) list.push({ ...at(), open: i === 4 || i === 6 }); a += .29; }
      a += .2; y += .4; list.push({ ...at(), land: f + 1 });
    }
    return list.map((s, i) => ({ ...s, i, id: 'st' + i }));
  })();
  const LANDS = TOW.filter(s => s.land !== undefined);
  const stepOf = q => TOW.reduce((b, s) => Math.hypot(q.x - s.x, (q.y - s.y) * 2.5, q.z - s.z) < Math.hypot(q.x - TOW[b].x, (q.y - TOW[b].y) * 2.5, q.z - TOW[b].z) ? s.i : b, 0);
  DEFS.tower_fall = {
    name: 'Up The Tipping Light', hint: 'Climb before the stair falls', items: [], seconds: 70,
    stage: () => stageMap({
      name: 'The Tipping Lighthouse', sky: ['#0c1430', '#5a4a7a'], fog: [30, 100], sun: '#c8d0ff', light: [.72, .74, .95], floorY: -14, abyss: 'water', colors: ['#14264a', '#203a66', '#c8e0ff'],
      start: [0, 0, TOW[0].z], palette: { top: '#c8b090', side: '#8a7458', under: '#4a3c30', trim: '#f0dcb8', pattern: 'brick' },
      pieces: TOW.map(s => s.land !== undefined ? { k: 'disc', id: s.id, x: s.x, y: s.y, z: s.z, r: s.land ? 2.7 : 3.1 } : { k: 'deck', id: s.id, x: s.x, y: s.y, z: s.z, w: 2.6, d: 3.6, yaw: s.a, open: true }),
      art(a) {
        for (let j = 0; j < 17; j++) for (let k = 0; k < 14; k++) { const an = k / 14 * TAU + j * .1; a.box(Math.sin(an) * 3.6, -13 + j * 1.9, Math.cos(an) * 3.6, 1.7, 1.9, .9, (j >> 2) % 2 ? '#d8483a' : '#e8e0d0', 'brick', 0, an, 0); }
        for (let i = 0; i < 26; i++) { const an = a.rr(0, TAU), r = a.rr(20, 34); a.far(Math.sin(an) * r, -13 + a.rr(0, 2), Math.cos(an) * r, a.rr(2, 5), a.rr(2, 5), a.rr(2, 5), '#2a3050', 'stone'); }
        for (let i = 0; i < 40; i++) a.glow(a.rr(-40, 40), a.rr(10, 36), -44, .25, .25, .25, '#ffffff');
        for (let i = 0; i < 4; i++) a.sparkle(a.rr(-9, 9), a.rr(0, 14), a.rr(-9, 9), 5, ['#c8e0ff'], 3, -2);
      }
    }),
    make() {
      let lamp, striker, beam, rumble = 0;
      const top = LANDS[4];
      const m = piece({
        n: 12, title: 'UP THE TIPPING LIGHT', how: 'CLIMB! ROLL the gaps. The stair is falling', color: '#ffd66a', who: 'Keeper Barnacle', failWord: 'THE STAIR WENT!', easier: 'She settles a little. The stair falls slower.', winWord: 'LIT!', winSub: 'Every boat can find your table',
        demo: { from: [TOW[3].x, TOW[3].y, TOW[3].z], to: [TOW[7].x, TOW[7].y, TOW[7].z], act: 'roll', label: 'ROLL THE GAPS' },
        cp: S => { const s = LANDS[S[4]]; return [s.x, s.y, s.z]; }, kill: S => LANDS[S[4]].y - 4,
        back: S => { const s = TOW[Math.min(top.i, Math.max(LANDS[S[4]].i, Math.floor(S[3]) + 4))]; return [s.x, s.y, s.z]; },      // back on the stair, just above the fall
        rollback: S => { S[3] = Math.max(0, LANDS[S[4]].i - 4); S[5] = 0; S[6] = S[2]; },
        foes: [{ n: 3, every: 4.2, speed: 3.4, dmg: 8, push: 8, name: 'STORM GULLS!', word: 'PECK!', color: '#f4f8ff', ring: '#ffffff',
          count: (S, h) => S[4] < 1 ? 0 : 1 + Math.floor(h / 2) + (S[4] >= 4 ? 1 : 0),
          from: (S, i) => { const a = LANDS[S[4]].a + (i % 2 ? 1.6 : -1.6); return { x: Math.sin(a) * 12, y: LANDS[S[4]].y + 4, z: Math.cos(a) * 12 }; },
          look: looks.critter('#f4f8ff', '#8a9ab0') }],
        build(root) {
          lamp = group(root, 0, top.y + 4.6, 0);
          model(lamp, (b, l) => { b.box(0, -1.4, 0, 6, .6, 6, '#4a3c50', 'metal'); l.box(0, 0, 0, 2.6, 2, 2.6, '#8a7a50'); for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(s * 1.5, 0, e * 1.5, .3, 2.6, .3, '#4a3c50', 'metal'); b.box(0, 1.7, 0, 4, .7, 4, '#d8483a', 'roof'); });
          beam = group(root, 0, top.y + 4.6, 0);
          model(beam, (b, l) => { for (let i = 1; i < 14; i++) l.box(0, 0, 1.5 + i * 2, .2 + i * .14, .2 + i * .1, 1.9, i % 2 ? '#fff6c8' : '#ffe88a'); });
          striker = group(root, top.x * 1.12, top.y, top.z * 1.12);
          model(striker, (b, l) => { b.box(0, .6, 0, .3, 1.2, .3, '#6a5a4a', 'metal'); l.box(0, 1.45, 0, .7, .7, .7, '#ffd66a'); });
        },
        host(dt, hits, api) {
          const S = api.S, A = alive();
          const lows = A.map(stepOf);
          const reached = LANDS.filter(s => A.length && lows.every((i, k) => i >= s.i && A[k].y > s.y - .5)).length - 1;
          if (reached > S[4]) S[4] = reached;
          if (S[2] > (api.easy ? 6.5 : 5) && !(S[6] && S[2] - S[6] < 4) && S[3] < top.i - 2) S[3] += dt / (api.easy ? 1.05 : .72);      // a breather after a fail
          const front = Math.floor(S[3]);
          if (front > 0 && A.length && A.every((q, k) => lows[k] < front && lows[k] < top.i && q.y > LANDS[S[4]].y - .5)) { S[1]++; S[6] = S[2]; }     // the stair has overtaken everyone
          if (hits.some(h => Math.hypot(h.x - top.x * 1.12, h.z - top.z * 1.12) < 2.4 && Math.abs(h.y - top.y) < 2) && S[2] - S[7] > .35) { S[7] = S[2]; if (++S[5] >= 4) m.win(); }
        },
        local(dt, me, api) {
          const S = api.S, t = S[2] % 7;
          if (t > 5.4 && t < 6.5 && S[2] > 6) { const a = Math.atan2(me.x, me.z), d = Math.floor(S[2] / 7) % 2 ? 1 : -1; ctx.push(Math.sin(a) * d * 2.8, Math.cos(a) * d * 2.8); }
        },
        react(P, api) {
          const S = api.S;
          if (S[4] > P[4]) { chime(440 + S[4] * 80, .1); ctx.callout(S[4] === 4 ? 'BONK THE STRIKER x4' : 'LANDING ' + S[4] + ' OF 4'); }
          if (S[2] % 7 >= 5.6 && P[2] % 7 < 5.6 && S[2] > 7) { ctx.shake(.6); tone(70, 50, .7, 'sawtooth', .14); ctx.floatText(ctx.me?.x ?? 0, (ctx.me?.y ?? 0) + 2.4, ctx.me?.z ?? 0, 'SHE TIPS!', '#ffd66a'); }
          if (S[5] > P[5]) { tone(700, 1500, .3, 'square', .14); ctx.shake(.4); puff(top.x * 1.12, top.y + 1.5, top.z * 1.12, ['#fff6c8', '#ffd66a'], 30, 6, 4); }
        },
        view(dt, t, api) {
          const S = api.S, front = Math.floor(S[3]);
          for (const s of TOW) api.show(s.id, s.i >= front || (s.land !== undefined && s.land >= S[4]));
          if (front > (rumble | 0)) { const s = TOW[Math.max(0, front - 1)]; puff(s.x, s.y, s.z, ['#c8b090', '#8a7458'], 16, 3, 1, .3, 1.2, 14); tone(120, 60, .2, 'square', .06); }
          rumble = front;
          beam.visible = S[11] > 0; beam.rotation.y = t * 2;
          striker.visible = S[4] >= 3; striker.rotation.y = t * 2;
          lamp.rotation.z = S[11] ? 0 : Math.sin(t * .8) * .06;
        },
        hud: S => S[4] >= 4 ? `Bonk the striker ${S[5]}/4` : `Climb! Landing ${S[4] + 1} of 4`,
        target: S => { const i = ctx.me ? stepOf(ctx.me) : 0; return i >= top.i - 1 ? { x: top.x * 1.12, y: top.y, z: top.z * 1.12 } : TOW[Math.min(top.i, i + 4)]; },
        centre: () => ({ x: 0, y: top.y + 2, z: 0 }),
        camera: () => { const me = ctx.me ?? TOW[0]; return camera({ x: me.x * .8, y: me.y + 1, z: me.z * .8 }, 11, .6, Math.atan2(me.x, me.z)); }
      });
      return m;
    }
  };

  /* ============ jelly_bounce: bounce up the dark trench to the Mother Bell ============ */
  const JEL = Array.from({ length: 11 }, (_, k) => ({ x: k === 0 ? 0 : (k % 2 ? 4.6 : -4.6), y: k * 3.4, z: 18 - k * 3.8, r: k % 5 === 0 ? 3 : 2.3 }));
  const STING = [2, 5, 8];
  DEFS.jelly_bounce = {
    name: 'Light The Mother Bell', hint: 'Bounce, then ROLL in the air', items: [], seconds: 70,
    stage: () => stageMap({
      name: 'The Dark Trench', sky: ['#01040e', '#06102a'], fog: [16, 58], sun: '#6a8aff', light: [.42, .5, .82], floorY: -8, abyss: 'water', colors: ['#020818', '#06143a', '#3ae8ff'], air: ['#7ae8ff'],
      start: [0, 0, 19], pieces: JEL.map(j => ({ k: 'disc', x: j.x, y: j.y, z: j.z, r: j.r, hide: true, open: true })),
      art(a) {
        for (let i = 0; i < 90; i++) { const s = i % 2 ? 1 : -1; a.box(s * a.rr(13, 19), a.rr(-8, 40), a.rr(-32, 26), a.rr(2, 6), a.rr(2, 7), a.rr(2, 6), a.pick(['#0a1430', '#101c44', '#0c1838']), 'stone'); }
        for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1; a.glow(s * a.rr(10, 13), a.rr(-6, 38), a.rr(-30, 24), .2, .5 + a.rr(0, 1), .2, a.pick(['#3ae8ff', '#ff6ad8', '#8aff9a'])); }
        for (let i = 0; i < 7; i++) a.sparkle(a.rr(-8, 8), a.rr(0, 34), a.rr(-24, 16), 6, ['#3ae8ff', '#ffffff'], 1.5, .3);
      }
    }),
    make() {
      let jellies = [], bell, halo, stings = [], sparks = [], at = 0, rest = 0, fly = null, stood = 0;
      const cols = ['#ff6ad8', '#3ae8ff', '#8aff9a', '#b08aff'];
      const mid = k => ({ x: (JEL[k].x + JEL[k + 1].x) / 2, y: JEL[k].y + 5.2, z: (JEL[k].z + JEL[k + 1].z) / 2 });
      const sting = (S, i) => { const c = mid(STING[i]); return { x: c.x, y: c.y + Math.sin(S[2] * (S[1] >= 2 ? 1.6 : 2.6) + i * 2) * 5.5, z: c.z }; };
      const top = JEL.length - 1;
      const m = piece({
        n: 8, title: 'LIGHT THE MOTHER BELL', how: 'Stand in the middle. ROLL in the air!', color: '#3ae8ff', who: 'Diver Blub', failWord: 'ZAPPED!', easier: 'The stingers grow sleepy.', winWord: 'SHE BLAZES!', winSub: 'Ride the glow all the way home',
        demo: { from: [0, 0, 18], to: [2.3, 2.4, 16], act: 'roll', label: 'ROLL IN THE AIR' }, airborne: () => !!fly, hearts: 4,
        back: () => [JEL[stood].x, JEL[stood].y, JEL[stood].z + JEL[stood].r * .6],
        cp: S => { const j = JEL[Math.floor(S[3] / 5) * 5]; return [j.x, j.y, j.z + .8]; },
        rollback: S => { S[3] = Math.floor(S[3] / 5) * 5; S[4] = S[2]; },
        foes: [{ n: 2, every: 5, speed: 2.7, dmg: 9, push: 8, name: 'TRENCH EELS!', word: 'ZAP!', color: '#8aff9a', ring: '#8aff9a', scale: 1.7,
          count: (S, h) => S[3] < 3 ? 0 : h > 2 || S[3] >= 7 ? 2 : 1,
          from: (S, i) => { const j = JEL[Math.min(top, S[3] + 1)]; return { x: j.x + (i ? 7 : -7), y: j.y - 2, z: j.z }; },
          look: (b, l) => { for (let k = 0; k < 6; k++) { b.box(Math.sin(k * 1.4) * .24, .7, .4 - k * .34, .46 - k * .05, .42 - k * .04, .36, '#1a4a3a', 'scale'); l.box(Math.sin(k * 1.4) * .24, .96 - k * .02, .4 - k * .34, .1, .12, .2, '#8aff9a'); } eyes2(l); } }],
        build(root) {
          JEL.forEach((j, k) => {
            const g = group(root, j.x, j.y, j.z), c = cols[k % 4];
            model(g, (b, l) => {
              b.box(0, -.3, 0, j.r * 1.9, .55, j.r * 1.9, '#24406a', 'scale'); b.box(0, -.34, 0, j.r * 1.9, .5, j.r * 1.9, '#2c4c7a', 'scale', 0, .785, 0);
              for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; l.box(Math.sin(a) * j.r * .95, -.05, Math.cos(a) * j.r * .95, .34, .12, .34, c); }
              l.box(0, 0, 0, 1.4, .05, 1.4, c, 'plain', 0, .785, 0); l.box(0, .02, 0, .7, .05, .7, '#ffffff', 'plain', 0, .785, 0);
              for (let i = 0; i < 6; i++) for (let n = 0; n < 4; n++) l.box(Math.sin(i) * j.r * .6 + Math.sin(n + i) * .2, -1 - n * .8, Math.cos(i * 2.1) * j.r * .6, .14, .7, .14, c);
            });
            jellies.push(g);
          });
          const t = JEL[top];
          bell = group(root, t.x, t.y + 5.5, t.z - 3);
          model(bell, b => { for (let r = 0; r < 4; r++) b.box(0, 2 - r * 1.2, 0, 3 + r * 1.3, 1.2, 3 + r * 1.3, '#3a4a7a', 'scale'); for (let i = 0; i < 9; i++) for (let n = 0; n < 5; n++) b.box(-3 + i * .75 + Math.sin(n) * .2, -2.4 - n, Math.cos(i) * 1.5, .2, .9, .2, '#4a5a8a', 'cloth'); });
          halo = model(bell, (b, l) => { l.box(0, .2, 3.3, 2.2, 2.2, .2, '#fff6c8', 'plain', 0, 0, .785); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; l.box(Math.cos(a) * 3.6, -.4 + Math.sin(a) * 3.6, 2, .4, .4, .4, '#ffe88a'); } });
          STING.forEach(() => { const g = group(root); model(g, (b, l) => { l.box(0, 0, 0, 1.6, 1, 1.6, '#ff4d5e'); l.box(0, .6, 0, 1, .4, 1, '#ff8a9a'); for (let i = 0; i < 5; i++) l.box(-.6 + i * .3, -1.1, 0, .12, 1.4, .12, '#ff4d5e'); }); stings.push(g); });
          for (let i = 0; i < JEL.length; i++) sparks.push(model(root, (b, l) => l.box(0, 0, 0, .5, .5, .5, '#fff6c8', 'plain', .7, .7, 0)));
        },
        host(dt, hits, api) {
          const S = api.S;
          for (let k = S[3] + 1; k < JEL.length; k++) if (near(JEL[k].x, JEL[k].z, JEL[k].r + .3).some(q => Math.abs(q.y - JEL[k].y) < .4)) { S[3] = k; S[4] = S[2]; }
          if (S[3] >= top && S[2] - S[4] > 1.2) m.win();
        },
        local(dt, me, api, hits) {
          const S = api.S;
          if (fly) {
            fly.t += dt;
            const u = fly.t / 1.1, a = JEL[fly.from], b = JEL[fly.from + 1];
            if (!fly.ok && u > .26 && u < .72 && K.mine().dodge) { fly.ok = true; tone(500, 1200, .25, 'sine', .14); puff(me.x, me.y, me.z, ['#ffffff', '#3ae8ff'], 20, 4, 1); ctx.floatText(me.x, me.y + 1.8, me.z, 'YES!', '#8aff9a'); }
            if (!fly.ok && u > .72) { fly = null; rest = -.5; ctx.pin(null); api.fall('INTO THE DARK!'); return; }     // no roll, no landing
            const v = u, k = Math.min(1, v);
            const x = lerp(a.x, b.x, k) + fly.dx * (1 - k), y = lerp(a.y, b.y, k) + Math.sin(Math.PI * k) * 4.2, z = lerp(a.z, b.z, k) + fly.dz * (1 - k);
            const zap = STING.indexOf(fly.from), s = zap >= 0 ? sting(S, zap) : null;
            if (s && Math.hypot(x - s.x, y + .7 - s.y, z - s.z) < 1.8) { fly = null; rest = -.5; ctx.pin(null); api.fall('ZAPPED!'); return; }
            ctx.pin({ x, y, z, face: Math.atan2(b.x - a.x, b.z - a.z) });
            if (v >= 1) {
              ctx.pin(null); ctx.place(x, b.y, z, Math.PI);
              at = stood = fly.from + 1; puff(b.x, b.y, b.z, [cols[at % 4], '#ffffff'], 30, 6, 4); tone(200, 500, .2, 'triangle', .12);
              fly = null; rest = -.5;
            }
            return;
          }
          at = JEL.reduce((bi, j, k) => Math.abs(me.y - j.y) < Math.abs(me.y - JEL[bi].y) ? k : bi, 0);
          const j = JEL[at];
          if (Math.hypot(me.x - j.x, me.z - j.z) < j.r && Math.abs(me.y - j.y) < .3) stood = at;
          if (at < top && Math.hypot(me.x - j.x, me.z - j.z) < 1.1 && me.y - j.y < .3) {
            if ((rest += dt) > .3) { fly = { from: at, t: 0, ok: false, dx: me.x - j.x, dz: me.z - j.z }; rest = 0; tone(180, 620, .35, 'sine', .16); puff(me.x, me.y, me.z, [cols[at % 4]], 14, 3, 2); }
          } else rest = Math.min(rest, 0) + (rest < 0 ? dt : 0);
        },
        react(P, api) {
          const S = api.S;
          if (S[3] > P[3]) { chime(330 + S[3] * 50, .09); if (S[3] >= top) ctx.callout('SHE WAKES!'); }
        },
        view(dt, t, api) {
          const S = api.S;
          jellies.forEach((g, k) => { g.scale.y = 1 + Math.sin(t * 3 + k) * .15; });
          bell.position.y = JEL[top].y + 5.5 + Math.sin(t) * .3;
          halo.visible = S[3] >= top; halo.rotation.z = t; halo.scale.setScalar(1 + Math.sin(t * 6) * .08);
          stings.forEach((g, i) => { const s = sting(S, i); g.position.set(s.x, s.y, s.z); g.rotation.y = t; });
          sparks.forEach((g, k) => {
            g.visible = k > 0 && k <= S[3];
            if (!g.visible) return;
            const u = k === S[3] ? clamp((S[2] - S[4]) / 1.2, 0, 1) : 1, a = JEL[k], b = JEL[top];
            const o = t * 1.5 + k, hx = b.x + Math.cos(o) * 3.4, hy = b.y + 5 + Math.sin(o * 1.3) * 1.5, hz = b.z - 3 + Math.sin(o) * 3.4;
            g.position.set(lerp(a.x, hx, u), lerp(a.y + 1, hy, u), lerp(a.z, hz, u)); g.rotation.y = t * 4;
          });
        },
        hud: S => `Bounce to the Mother Bell ${S[3]}/${top} - ROLL in the air`,
        target: () => { if (!ctx.me) return null; const k = JEL.reduce((bi, j, i) => Math.abs(ctx.me.y - j.y) < Math.abs(ctx.me.y - JEL[bi].y) ? i : bi, 0); return JEL[k]; },
        centre: () => ({ x: JEL[top].x, y: JEL[top].y + 3, z: JEL[top].z }),
        camera: () => { const me = ctx.me ?? JEL[0]; return camera({ x: me.x * .5, y: me.y + 1.8, z: me.z - 2.5 }, 13.5, .5); }
      });
      return m;
    }
  };

  /* ============ roof_run: along the runaway train to the brake ============ */
  const CARS = Array.from({ length: 8 }, (_, k) => ({ z: 28 - k * 8, len: k === 7 ? 7 : 6.4 }));
  const WALLS = [1, 3, 5];                                       // carriages with a jammed pile of mail to bonk down
  DEFS.roof_run = {
    name: 'The Runaway Ghost Train', hint: 'Roll the gaps and gantries, hit the brake', items: [], seconds: 65,
    stage: () => stageMap({
      name: 'The Ghost Railway', sky: ['#05101c', '#2a5a6a'], fog: [30, 90], sun: '#9ae8d8', light: [.66, .86, .9], floorY: -9, abyss: 'dark', colors: ['#04101a', '#0a1c28', '#6ae8c8'],
      start: [0, 0, 29], pieces: [...CARS.map(c => ({ k: 'deck', x: 0, y: 0, z: c.z, w: 5.6, d: c.len, open: true })), ...WALLS.map((c, i) => ({ k: 'block', id: 'wl' + i, x: 0, z: CARS[c].z - 1, w: 5.6, d: .7, y0: 0, y1: 2.2 }))],
      palette: { top: '#7a3a44', side: '#54262e', under: '#2a1418', trim: '#e8c070', pattern: 'roof' },
      art(a) {
        CARS.forEach((c, k) => {
          for (const s of [-1, 1]) { a.box(s * 2.75, -2, c.z, .2, 2.8, c.len - .4, '#3a5a5a', 'wood'); for (let i = -2; i <= 2; i++) a.glow(s * 2.88, -1.6, c.z + i * 1.2, .08, .9, .7, '#c8fff0'); }
          for (const e of [-2, 2]) for (const s of [-1, 1]) a.box(s * 2.4, -3.9, c.z + e, .5, 1.3, 1.3, '#141420', 'metal');
          if (k < 7) a.box(0, -2.6, c.z - 4, .8, .4, 2, '#20242c', 'metal');
        });
        a.box(0, 2, -34.4, 2.4, 4, 2.4, '#20242c', 'metal').box(0, 4.4, -34.4, 3.4, .8, 3.4, '#e8c070', 'metal');
        a.box(0, -1.4, -33.6, 7, 4.6, 5.6, '#b8323e', 'metal').box(0, 1.1, -33.6, 7.4, .5, 6, '#e8c070', 'metal').box(0, -3.6, -37.4, 6, .5, 3, '#54586a', 'metal', -.6);
        for (const s of [-1, 1]) { a.glow(s * 3.55, -.8, -33, .1, 1.6, 2, '#fff2a8'); a.glow(s * 1.6, -.2, -36.45, 1, 1, .1, '#fff6c8'); }
        a.smoke(0, 5, -34.4, ['#f0fff8', '#a8e0d0'], 14);
      }
    }),
    make() {
      let ties, gantries = [], sacks = [], bite, lever, crates = [];
      const GAP = 5.2, SACKS = [2, 4, 6];
      const gz = (T, i) => -44 + ((T * 17 + i * 41) % 82);
      const sx = (S, i) => Math.sin(S[2] * (S[1] >= 2 ? 1.8 : 2.8) + i * 2.2) * 2.2;
      const limit = S => 52 + (S[1] >= 1 ? 14 : 0) + (S[1] >= 2 ? 14 : 0);
      const carOf = z => CARS.reduce((b, c, i) => Math.abs(z - c.z) < Math.abs(z - CARS[b].z) ? i : b, 0);
      const m = piece({
        n: 12, title: 'THE RUNAWAY TRAIN', how: 'Run to the engine. ROLL under the arches!', color: '#6ae8c8', who: 'Porter Hollis', failWord: 'TOO LATE!', easier: 'The fireman stops shovelling. More track.', winWord: 'WHOA!', winSub: 'One wheel over the edge. All aboard!',
        demo: { from: [1.4, 0, 30], to: [1.4, 0, 23], act: 'roll', label: 'ROLL' },
        cp: S => [0, 0, CARS[S[4]].z - 1], kill: () => -3,
        rollback: S => { S[4] = Math.max(0, S[4] - 1); S[3] = Math.max(0, S[3] - 20); S[5] = Math.max(0, S[5] - 2); },
        foes: [{ n: 4, every: 3.8, speed: 3.6, dmg: 8, push: 8, name: 'GHOST POSTIES!', word: 'BOO!', color: '#6ae8c8', ring: '#6ae8c8',
          count: (S, h) => S[2] < 5 ? 0 : 1 + Math.floor(h / 2) + (S[4] >= 3 ? 1 : 0),
          from: (S, i) => ({ x: i % 2 ? 6 : -6, y: 0, z: CARS[S[4]].z + (i < 2 ? -7 : 6) }),
          look: looks.wisp('#8affd0') }],
        build(root) {
          ties = scroller(root, 6, 16, -52, (b, l, i) => {
            for (const s of [-1, 1]) b.box(s * 1.9, -5.4, 0, .25, .2, 6.02, '#8a9aa8', 'metal');
            for (let j = 0; j < 4; j++) b.box(0, -5.6, j * 1.5 - 2.2, 5, .2, .5, '#3a2a24', 'wood');
            for (const s of [-1, 1]) { const x = s * (8 + noise(i, s + 2) * 9); b.box(x, -4 + noise(i, 3), 0, .5, 4, .5, '#2a3a34', 'bark'); b.box(x, -1.6 + noise(i, 3), 0, 2.4, 2, 2.4, '#1a4a44', 'leaf'); l.box(s * 6, -3.6, 1, .2, .3, .2, '#6ae8c8'); }
          });
          for (let i = 0; i < 2; i++) { const g = group(root); model(g, (b, l) => { for (const s of [-1, 1]) b.box(s * 3.4, -1.4, 0, .4, 5.6, .4, '#54586a', 'metal'); b.box(0, 1.25, 0, 7.4, .5, .4, '#e8c070', 'metal'); for (let x = -2.6; x <= 2.6; x += .65) l.box(x, 1.25, .23, .3, .5, .06, '#ff4d5e'); }); gantries.push(g); }
          WALLS.forEach(c => { const g = group(root, 0, 0, CARS[c].z - 1); model(g, (b, l) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) b.box(-2.2 + i * 1.1, .38 + j * .72, noise(i, j) * .2, 1.02, .68, .72, ['#c8a878', '#a88858', '#d8b888'][(i + j) % 3], 'wood'); for (let i = 0; i < 3; i++) l.box(-1.8 + i * 1.8, 1.1, .5, .5, .34, .06, '#fff2d8'); }); crates.push(g); });
          SACKS.forEach(() => { const g = group(root); model(g, (b, l) => { b.box(0, .45, 0, 1.1, .9, 1.1, '#c8a878', 'cloth'); b.box(0, 1, 0, .5, .3, .5, '#a88858', 'cloth'); l.box(0, .5, .57, .6, .4, .04, '#fff2d8'); }); sacks.push(g); });
          lever = group(root, 0, 0, CARS[7].z - 2.2);
          model(lever, (b, l) => { b.box(0, .2, 0, 1, .4, 1, '#54586a', 'metal'); b.box(0, .9, 0, .2, 1.3, .2, '#c8c8d8', 'metal', .3); l.box(0, 1.55, .2, .5, .5, .5, '#ff4d5e'); });
          bite = group(root);
          model(bite, (b, l) => { for (let i = 0; i < 16; i++) { const a = i / 15 * Math.PI; b.box(Math.cos(a) * 8, -5.2, -Math.sin(a) * 4, 2, 1.6, 2, '#1a1020', 'crack'); l.box(Math.cos(a) * 7.2, -4.6, -Math.sin(a) * 3.4, .5, .3, .5, '#b06bff'); } l.box(0, -6, -6, 16, .2, 7, '#20083a'); });
        },
        host(dt, hits, api) {
          const S = api.S, A = alive();
          const low = Math.min(...A.map(q => carOf(q.z)));
          if (A.length && low > S[4]) S[4] = Math.min(6, low);
          S[3] += dt;
          WALLS.forEach((c, i) => { if (S[8 + i] < 3 && hits.some(h => Math.abs(h.z - (CARS[c].z - 1)) < 2.1 && h.z > CARS[c].z - 1) && S[2] - (S[6] || 0) > .4) { S[6] = S[2]; S[8 + i]++; } });
          if (hits.some(h => Math.hypot(h.x, h.z - (CARS[7].z - 2.2)) < 2.2) && S[2] - S[7] > 1.3) { S[7] = S[2]; if (++S[5] >= 5) m.win(); }
          if (S[3] > limit(S)) { S[1]++; S[3] = limit(S) - 24; S[4] = Math.max(0, S[4] - 1); }
        },
        local(dt, me, api) {
          const S = api.S;
          for (let i = 0; i < 2; i++) { const z = gz(S[2], i); if (Math.abs(me.z - z) < .55 && me.z > CARS[6].z - 3 && !hopping(K.mine()) && S[2] > 3) api.knock((me.x < 0 ? -1 : 1) * 7, 8, .36, 10); }
          SACKS.forEach((c, i) => { const x = sx(S, i); if (Math.hypot(me.x - x, me.z - CARS[c].z) < 1 && me.y < .4 && !hopping(K.mine())) api.knock(me.x > x ? 9 : -9, 0, .32, 6); });
        },
        react(P, api) {
          const S = api.S;
          for (let i = 0; i < 2; i++) if (ctx.me && gz(P[2], i) < ctx.me.z - 13 && gz(S[2], i) >= ctx.me.z - 13 && S[2] > 3) { tone(900, 700, .14, 'square', .1); ctx.floatText(0, 2.4, ctx.me.z - 3, 'DUCK!', '#ff4d5e'); }
          WALLS.forEach((c, i) => { if (S[8 + i] > P[8 + i]) { tone(200, 90, .2, 'square', .12); puff(0, 1, CARS[c].z - 1, ['#c8a878', '#fff2d8'], S[8 + i] >= 3 ? 40 : 14, 6, 4); ctx.shake(.3); } });
          if (S[5] > P[5]) { tone(1800, 300, .4, 'sawtooth', .1); ctx.shake(.5); puff(0, .4, CARS[7].z - 2, ['#fff2a8', '#ff9a4a'], 26, 6, 2); ctx.callout('BRAKE ' + S[5] + ' OF 5'); }
          if (limit(S) - S[3] < 15 && limit(P) - P[3] >= 15) { ctx.say('Porter Hollis', 'There is the bite! Hit that brake!', '#6ae8c8'); ctx.callout('THE BITE!'); }
        },
        view(dt, t, api) {
          const S = api.S;
          ties(S[2] * 9 + Math.min(S[11], 2) * 4);
          gantries.forEach((g, i) => { g.visible = S[0] === 1 && !S[11]; g.position.z = gz(S[2], i); });
          sacks.forEach((g, i) => { g.position.set(sx(S, i), 0, CARS[SACKS[i]].z); g.rotation.y = t * 2; });
          lever.rotation.x = S[5] * -.12;
          WALLS.forEach((c, i) => { api.show('wl' + i, S[8 + i] < 3); crates[i].visible = S[8 + i] < 3; crates[i].scale.y = 1 - S[8 + i] * .22; });
          const left = limit(S) - S[3];
          bite.visible = left < 15; bite.position.z = -38 - Math.max(0, left) * 1.6;
        },
        hud: S => S[5] > 0 || (ctx.me && ctx.me.z < CARS[7].z + 4) ? `BONK the brake ${S[5]}/5` : `To the engine! ${Math.max(0, Math.ceil(limit(S) - S[3]))} s of track`,
        target: () => ({ x: 0, y: 0, z: Math.max(CARS[7].z - 2.2, (ctx.me?.z ?? 0) - 8) }),
        centre: () => ({ x: 0, y: 0, z: CARS[7].z }),
        camera: () => camera({ x: 0, y: -.2, z: (ctx.me?.z ?? 28) - 5 }, 14.5, .5, .5)
      });
      return m;
    }
  };

  return DEFS;
}
