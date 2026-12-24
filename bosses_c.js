// The small bosses: goblin-sized troublemakers who make up for it by changing shape. Each is a different game.
//   Snip            unravel him: take the loose thread and keep it taut while he tugs about
//   Otto Backwards  he charges: stand with a mirror behind you and Roll, so he runs into himself
//   Chef Bubbo      ruin the dish with its opposite
//   Auntie Hum      burst a far honey pot so her bees leave her
//   Wick            freeze the sweeping lanterns onto his shadow
//   Jolly Jack      follow the box he hides in
// The fight frame (pips, weak points, warnings, sync) is boss_frame.js. Every pose and danger is
// drawn from a short list of numbers, so guests see what the host plays.
import { createBossFrame } from './boss_frame.js';

// where each of them waits: at the top of a road map, or after that floor's set piece
export const PLACE_BOSS = { kitchen: 'chef_bubbo', toybox: 'jolly_jack', hive: 'auntie_hum', sky_pastures: 'snip', shadow_roofs: 'wick', mirror: 'otto_backwards' };

/* ================= what the small fights share ================= */
export function bossKit(ctx) {
  const { boss, group, model, blob, seeded } = createBossFrame(ctx);
  const THREE = ctx.THREE, TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const lerp = (a, b, k) => a + (b - a) * k, ramp = (t, a, b) => ease((t - a) / (b - a));
  const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, rand = (a, b) => a + Math.random() * (b - a);
  const hyp = Math.hypot, angle = (dx, dz) => Math.atan2(dx, dz), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const phaseOf = (pips, of = 6) => pips > of * 2 / 3 ? 1 : pips > of / 3 ? 2 : 3;      // three stages, however many pips
  const pop = k => k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;      // overshoots, for growing

  const inLane = (x, z, q, len, width, dir) => { const u = (q.x - x) * Math.sin(dir) + (q.z - z) * Math.cos(dir), v = (q.x - x) * Math.cos(dir) - (q.z - z) * Math.sin(dir); return u > -.3 && u < len && Math.abs(v) < width / 2 + .35; };

  function arena({ name, line, sky, fog = [38, 120], sun = '#fff2c0', light = [1, 1, 1], air, abyss, palette, r = 12.5, pieces, start, art }) {
    const s = start ?? [0, 0, r - 2.5];
    return {
      name, line, theme: { sky, fog, sun, light, air, abyss }, floorY: -14, palette,
      pieces: pieces ?? [{ k: 'disc', id: 'floor', x: 0, y: 0, z: 0, r, thick: 1.2 }],
      start: s, checkpoints: [s], marks: { start: s, boss: [0, 0, -3] }, zones: [], art
    };
  }
  // the edge of a round table: a lit rim and a plinth falling away underneath
  function rim(a, r, c1, c2, glow) {
    for (let i = 0; i < 40; i++) {
      const t = i / 40 * TAU, x = Math.sin(t) * (r + .3), z = Math.cos(t) * (r + .3);
      a.box(x, -.5, z, r * .165, .8, .7, i % 2 ? c1 : c2, 'stone', 0, t, 0);
      if (i % 4 === 0) a.glow(x, -.02, z, .32, .2, .32, glow);
    }
    for (let k = 0; k < 3; k++) for (const y of [0, .785]) a.box(0, -2.4 - k * 2.6, 0, r * (1.25 - k * .3), 2.6, r * (1.25 - k * .3), k % 2 ? c1 : c2, 'brick', 0, y, 0);
  }

  // a goblin-sized person with arms, legs and a face, for personality
  function figure(parent, { skin = '#6fbf5a', top = '#c84a6a', leg = '#3a2a52', eye = '#1a1020', glow = false } = {}) {
    const root = group(parent);
    const legs = [-1, 1].map(s => { const g = group(root, s * .24, .62, 0); model(g, b => { b.box(0, -.3, 0, .28, .6, .3, leg, 'cloth'); b.box(0, -.56, .1, .34, .14, .5, '#2a1a18', 'wood'); }); return g; });
    const hips = group(root, 0, .62, 0);
    model(hips, b => { b.box(0, .42, 0, .82, .8, .55, top, 'cloth'); b.box(0, .06, 0, .86, .14, .58, '#2a1a18', 'wood'); b.box(0, .06, .3, .2, .18, .06, '#ffc83d', 'metal'); });
    const head = group(hips, 0, .82, 0);
    model(head, (b, l) => {
      b.box(0, .42, 0, .98, .82, .82, skin); b.box(0, .34, .47, .18, .2, .16, skin);
      for (const s of [-1, 1]) {
        b.box(s * .68, .5, 0, .42, .2, .14, skin, 'plain', 0, 0, s * .35);
        l.box(s * .22, .52, .42, .24, .24, .04, '#ffffff'); l.box(s * .22, .5, .45, .11, .14, .03, eye);
        b.box(s * .22, .7, .43, .3, .08, .06, '#1a1020', 'plain', 0, 0, s * .22);
        if (glow) l.box(s * .22, .5, .47, .06, .06, .02, '#ffffff');
      }
      l.box(0, .16, .42, .44, .09, .03, '#3a1028'); l.box(-.12, .19, .44, .09, .09, .02, '#ffffff');
    });
    const arms = [-1, 1].map(s => { const g = group(hips, s * .53, .7, 0); model(g, b => { b.box(0, -.3, 0, .22, .62, .25, top, 'cloth'); b.box(0, -.68, 0, .28, .22, .3, skin); }); return g; });
    return { root, legs, hips, head, arms };
  }
  function walk(f, t, amt, panic = 0) {
    const s = Math.sin(t * 10);
    f.legs[0].rotation.x = s * .7 * amt; f.legs[1].rotation.x = -s * .7 * amt;
    f.arms[0].rotation.x = -s * .6 * amt - panic * (2.6 + Math.sin(t * 19) * .4); f.arms[1].rotation.x = s * .6 * amt - panic * (2.6 + Math.cos(t * 17) * .4);
    f.arms[0].rotation.z = -.14; f.arms[1].rotation.z = .14;
    f.hips.position.y = .62 + Math.abs(s) * .08 * amt + Math.sin(t * 2.4) * .025;
    f.head.rotation.set(Math.sin(t * 2) * .06, Math.sin(t * 1.3) * .2 + panic * Math.sin(t * 13) * .5, 0);
  }

  // the stock dangers. ax,az and cx,cz are where two goblins stood when it began
  function dangers(color, extra = {}) {
    const hit = (o) => ({ color, dmg: 18, knock: 11, ...o });
    const spot = (x, z, r = 2.1, time = 1.2) => hit({ x: r1(x), z: r1(z), r, time, fx: 'boom' });
    return {
      lob: { dur: 2.7, at: F => { const S = F.S; return [[.15, spot(S.ax, S.az)], [.65, spot(S.cx, S.cz)], ...(S.ph > 1 ? [[1.15, spot((S.ax + S.cx) / 2, (S.az + S.cz) / 2, 2.4)]] : [])]; } },
      lane: { dur: 3, at: F => {
        const S = F.S, base = angle(S.ax - S.bx, S.az - S.bz), other = angle(S.cx - S.bx, S.cz - S.bz);
        const dirs = S.ph > 2 ? [base, base + .7, base - .7] : S.ph > 1 ? [base, other] : [base];
        return dirs.map((d, k) => [.15 + k * .4, hit({ x: r1(S.bx), z: r1(S.bz), dir: r2(d), len: 19, width: 2.1, time: 1.05 })]);
      } },
      wave: { dur: 3, at: F => { const S = F.S, o = { x: r1(S.bx), z: r1(S.bz), color, fx: 'wave', dmg: 13, knock: 10 }; return [[.2, { ...o, r: 6.5, width: 3.2, time: 1.15 }], [1, { ...o, r: 11, width: 7.6, time: 1.05 }], ...(S.ph > 2 ? [[1.8, { ...o, r: 17, width: 12, time: 1 }]] : [])]; } },
      rain: { dur: 3.8, at: F => { const S = F.S, R = seeded(S.seq + 3), n = 5 + S.ph * 2; return Array.from({ length: n }, (_, k) => [.15 + k * .22, k % 4 === 0 ? spot(S.ax + (R() - .5) * 2, S.az + (R() - .5) * 2, 1.8, 1.15) : spot((R() - .5) * 19, (R() - .5) * 19, 1.8, 1.15)]); } },
      ...extra
    };
  }
  // the things themselves, thrown to every mark and run down every lane
  function flyers(F, dt) {
    const S = F.S, k = F.move(), P = F.P, list = k && !F.dead ? F.spec.moves[k].at(F) : [];
    let n = 0;
    for (const [t, w] of list) {
      if (w.fx === 'wave') continue;
      const u = (S.mt - t) / w.time;
      if (w.r ? u < 0 || u > 1 : u < 1 || u > 1.4) continue;
      const g = P.ammo[n++ % P.ammo.length];
      g.visible = true;
      if (w.r) { g.position.set(lerp(S.bx, w.x, u), Math.sin(u * Math.PI) * 5 + (1 - u) * 2 + .4, lerp(S.bz, w.z, u)); g.rotation.set(u * 9, t * 3, u * 6); }
      else { const d = (u - 1) / .4 * w.len; g.position.set(w.x + Math.sin(w.dir) * d, .7, w.z + Math.cos(w.dir) * d); g.rotation.set(S.t * 18, w.dir, 0); if (Math.random() < dt * 30) F.emit(g.position.x, .5, g.position.z, [w.color, '#ffffff'], { n: 3, speed: 3, life: .35, size: .16 }); }
    }
    for (let i = n; i < P.ammo.length; i++) P.ammo[i].visible = false;
  }
  function attack(F, dt, plans, gaps) {
    const S = F.S;
    if (S.mv) return;
    S.gap += dt;
    const alive = F.alive(), ph = S.ph - 1;
    if (S.gap < gaps[ph] || !alive.length) return;
    const p = alive[S.turn % alive.length], q = alive[(S.turn + 1) % alive.length], solo = p === q;
    const key = plans[ph][S.turn % plans[ph].length]; S.turn++; S.gap = 0;
    F.start(key, { ax: r1(p.x), az: r1(p.z), cx: r1(solo ? p.x + (p.x > 0 ? -3.6 : 3.6) : q.x), cz: r1(solo ? p.z + (p.z > 0 ? -3.2 : 3.2) : q.z) });
  }
  // glide toward a spot
  function glide(S, x, z, speed, dt) {
    const dx = x - S.bx, dz = z - S.bz, d = hyp(dx, dz), s = Math.min(d, speed * dt);
    if (d > .01) { S.bx += dx / d * s; S.bz += dz / d * s; }
    return d > .15;
  }
  function burst(F, x, y, z, colors, n = 60, speed = 8) { F.emit(x, y, z, colors, { n, speed, up: 5, life: 1, size: .24 }); F.ring(x, .1, z, colors[0], 3.5, .4); }
  function morph(F, x, z, title, line, who, say, color) {
    ctx.banner?.(title, line, color); F.say(who, say, color); F.shake(.85); ctx.flash?.(color);
    for (let i = 0; i < 4; i++) F.ring(x, .1 + i * .5, z, i % 2 ? '#ffffff' : color, 3 + i * 2.2, .4 + i * .15);
    F.emit(x, 2, z, [color, '#ffffff', '#ffd23d'], { n: 140, speed: 11, up: 8, life: 1.3, size: .26 });
    [80, 160, 320, 640].forEach((f, i) => F.tone(f, f * 2, .35, 'sawtooth', .13, i * .14));
  }

  /* a small boss: spec.play (host) and spec.draw (all) on top of the frame */
  function small(spec) {
    const keys = ['bx', 'bz', 'ax', 'az', 'cx', 'cz', 'st', 'stT', 'turn', 'ph', 'hits', 'lp', ...(spec.extra ?? [])];
    return boss({
      pips: 6, radius: 1.1, height: 2.6, at: [0, 0, -3], cam: { dist: 15, pitch: .56, lift: 3.6 },
      camera: F => { const c = F.spec.cam; return { dist: c.dist + (F.S.ph - 1) * .9, pitch: c.pitch, lift: c.lift + (F.S.ph - 1) * .2 }; },
      shot: { near: 7, far: 19, look: () => [0, 2.4, -2] },
      cheer: ['A HIT!', 'CHANGING SHAPE!', 'KEEP IT UP!', 'CHANGING AGAIN!', 'ONE MORE!'], finish: 'BEATEN!',
      ...spec, keys,
      init(F) { Object.assign(F.S, { bx: spec.at?.[0] ?? 0, bz: spec.at?.[2] ?? -3, ph: 1, gap: -.6 }); F.cool = 0; spec.setup?.(F); },
      pipAt: F => [clamp(F.S.bx, -6, 6), spec.pipY?.[F.S.ph - 1] ?? 5.6, Math.min(0, F.S.bz) - 1],
      host(F, dt) {
        const S = F.S, ph = phaseOf(S.pips, F.spec.pips);
        F.cool = Math.max(0, (F.cool ?? 0) - dt);
        if (S.ph !== ph) { S.ph = ph; S.mv = 0; S.gap = -2.6; spec.onStage?.(F, ph); }
        S.stT += dt;
        spec.play(F, dt, ph);
      },
      view(F, dt) {
        const S = F.S;
        if (!F.host) S.stT += dt;
        if (F.changed('ph', S.ph) && !F.dead) morph(F, S.bx, S.bz, ...spec.stages[S.ph - 2], spec.color);
        if (F.b.intro <= 2.4 && F.changed('hello', F.b.intro <= 2.4)) F.say(spec.name, spec.hello, spec.color);
        spec.draw(F, dt, S.ph);
        if (F.P.ammo) flyers(F, dt);
      },
      death(F, t) {
        const S = F.S;
        if (!F.bye) { F.bye = 1; F.say(spec.name, spec.bye, spec.color); F.shake(.8); F.tone(900, 90, 1.8, 'sawtooth', .16); }
        if (t < 2.2 && Math.random() < F.dt * 20) burst(F, S.bx + rand(-1.5, 1.5), rand(.5, 3), S.bz + rand(-1.5, 1.5), [spec.color, '#ffffff', '#ffd23d'], 16, 6);
        if (t > 2.2 && F.bye === 1) { F.bye = 2; F.shake(1); burst(F, S.bx, 1.5, S.bz, ['#ffd23d', spec.color, '#ffffff'], 160, 12); ctx.banner?.(spec.won[0], spec.won[1], spec.color); [523, 659, 784, 1046].forEach((f, i) => F.tone(f, f * 1.01, .45, 'triangle', .13, i * .12)); }
      }
    });
  }
  // a hit on the open weak point: a pip, a short gap, and at most `max` per opening
  function bonk(F, max, shut) {
    const S = F.S;
    if (F.hits && F.cool <= 0 && S.hits < max) { F.pip(1); S.hits++; S.lp = S.t; F.cool = .75; }
    // the opening also shuts the moment he is about to change shape
    if ((S.hits >= max || S.stT > shut || phaseOf(S.pips, F.spec.pips) !== S.ph) && S.pips > 0) { S.st = 2; S.stT = 0; }
  }
  const ammo = (F, n, build) => Array.from({ length: n }, () => { const g = model(F.root, build, { shadow: false }); g.visible = false; return g; });

  return { boss, small, group, model, blob, seeded, arena, rim, figure, walk, dangers, attack, glide, burst, bonk, ammo, inLane, phaseOf, pop, clamp, ease, lerp, ramp, r1, r2, rand, hyp, angle, wrap, TAU, THREE };
}

export function createBossesC(ctx) {
  const K = bossKit(ctx);
  const { small, group, model, blob, seeded, arena, rim, figure, walk, dangers, attack, glide, burst, bonk, ammo, inLane, pop, clamp, ease, lerp, r1, r2, rand, hyp, angle, wrap, TAU, THREE } = K;

  /* =====================================================================
     1. SNIP, the tailor who stitches himself into bigger suits
     ===================================================================== */
  const snip = (() => {
    const PEDAL = [0, 7.6], HOLD = [3, 4, 5], NEAR = 6, FAR = 9.4, SNAP = 11.2, C = ['#e8506a', '#4a8ae0', '#ffc83d', '#5ac878', '#a060d8', '#f08a3a'];
    const need = F => HOLD[F.S.ph - 1] * (F.S.t - F.S.lp > 40 ? .6 : 1);
    const pinned = F => F.sorted().some((q, i) => q.alive && i + 1 !== F.S.hold && hyp(q.x - PEDAL[0], q.z - PEDAL[1]) < 1.6);
    const map = () => arena({
      name: 'The Fitting Room', line: 'He sheared every cloud sheep for one suit.', sky: ['#4a6ac8', '#ffd0e0'], air: ['#ffffff', '#ffc8d8'],
      abyss: { type: 'cloud', colors: ['#c8b0d8', '#f0dcee', '#ffffff'] }, palette: { top: '#a8605a', side: '#7a3e48', under: '#52283a', trim: '#e8b45a', pattern: 'wood' },
      art(a) {
        rim(a, 12.5, '#8a4a5a', '#6a3248', '#ffe08a');
        const R = seeded(5);
        for (let i = 0; i < 13; i++) {                    // bolts of cloth and giant spools standing round the back
          const t = Math.PI * (.55 + i / 14.5), x = Math.sin(t) * 16.5, z = Math.cos(t) * 16.5, c = C[i % 6];
          if (i % 2) { a.box(x, 1.5 + R(), z, 1.6, 6 + R() * 3, 1.6, c, 'cloth', 0, t, R() * .2 - .1); a.box(x, -2, z, 2.2, 1.2, 2.2, '#c89a60', 'wood', 0, t, 0); }
          else { for (const y of [-.5, 3.5]) a.box(x, y, z, 3, .5, 3, '#c89a60', 'wood', 0, t, 0); a.box(x, 1.5, z, 2.2, 3.6, 2.2, c, 'cloth', 0, t + .4, 0); a.glow(x, 4, z, .5, .2, .5, '#fff4c0'); }
        }
        a.box(0, .03, 7.6, 3, .06, 2.4, '#3a2a40', 'metal'); a.glow(0, .08, 7.6, 1.6, .03, 1.2, '#7ad8ff');
        a.sparkle(0, 5, 0, 13, ['#ffffff', '#ffc8d8'], 3, .2);
      }
    });
    function build(F) {
      const P = F.P = {};
      P.root = group(F.root);
      const f = P.f = figure(P.root, { skin: '#8fce6a', top: '#5a3a8a' });
      model(f.head, (b, l) => { for (const s of [-1, 1]) for (const [x, y, w, h] of [[0, .16, .36, .06], [0, -.16, .36, .06], [-.18, 0, .06, .32], [.18, 0, .06, .32]]) l.box(s * .22 + x, .52 + y, .5, w, h, .03, '#ffd23d'); b.box(0, .9, 0, 1.04, .18, .88, '#2a1a30', 'cloth'); b.box(0, 1.25, 0, .62, .55, .6, '#2a1a30', 'cloth'); b.box(0, 1.05, 0, .66, .14, .64, '#e8506a', 'cloth'); });
      model(f.arms[1], (b, l) => { l.box(0, -.75, .55, .07, .07, 1.6, '#e8f0ff'); b.box(0, -.75, -.3, .2, .14, .14, '#c0c8d8', 'metal'); });
      model(f.arms[0], b => { blob(b, 0, -.55, .1, .24, .18, .24, '#e8506a', 'cloth', 3); for (let i = 0; i < 5; i++) b.box(Math.sin(i * 1.3) * .14, -.34, .1 + Math.cos(i * 1.3) * .14, .04, .2, .04, '#d8d8e8', 'metal'); });
      P.shorts = model(f.hips, (b, l) => { b.box(0, .12, 0, .9, .42, .62, '#ffffff', 'cloth'); for (const [x, y] of [[-.22, .14], [.24, .08], [0, .2]]) l.box(x, y, .33, .14, .14, .02, '#ff3b6a', 'plain', 0, 0, .785); });
      // suit 1: a smart tailcoat
      P.s1 = group(P.root);
      model(P.s1, (b, l) => { b.box(0, 1.05, 0, 1.2, 1, .85, '#c8385a', 'cloth'); for (const s of [-1, 1]) { b.box(s * .25, 1.2, .45, .3, .8, .06, '#ffd8c0', 'cloth', 0, 0, s * .3); b.box(s * .35, .35, -.4, .42, .9, .12, '#a82848', 'cloth', .2); b.box(s * .76, 1.4, 0, .34, .34, .5, '#c8385a', 'cloth'); } for (let i = 0; i < 3; i++) l.box(0, 1.35 - i * .26, .48, .13, .13, .05, '#ffd23d'); });
      // suit 2: a patchwork bear with fists like armchairs
      P.s2 = group(P.root);
      model(P.s2, b => {
        blob(b, 0, 1.9, 0, 1.7, 1.5, 1.2, '#8a5a3a', 'fur', 7);
        const R = seeded(8); for (let i = 0; i < 16; i++) { const t = -1.3 + R() * 2.6; b.box(Math.sin(t) * 1.6, 1 + R() * 1.9, Math.cos(t) * 1.15, .5, .5, .14, C[i % 6], 'cloth', 0, t, R()); }
        for (const s of [-1, 1]) { b.box(s * .8, .35, 0, .8, .9, .9, '#70442a', 'fur'); blob(b, s * .75, 4.25, -.1, .38, .38, .25, '#8a5a3a', 'fur', 3); }
        b.box(0, 3.55, -.45, 1.7, 1.3, .6, '#8a5a3a', 'fur');
      });
      P.paws = [-1, 1].map(s => { const g = group(P.s2, s * 1.65, 2.5, 0); model(g, b => { b.box(s * .25, -.6, 0, .65, 1.4, .7, '#8a5a3a', 'fur', 0, 0, s * .35); blob(b, s * .65, -1.6, .1, .85, .7, .85, '#70442a', 'fur', 5); for (let i = -1; i <= 1; i++) b.box(s * .65 + i * .34, -1.75, .95, .18, .18, .35, '#fff0d0', 'bone'); }); return g; });
      // suit 3: a walking tower of gowns with scissor arms
      P.s3 = group(P.root);
      model(P.s3, (b, l) => {
        for (let i = 0; i < 7; i++) { const w = 4.6 - i * .55; for (const y of [0, .785]) b.box(0, .4 + i * .58, 0, w * .8, .6, w * .8, C[(i + 1) % 6], 'cloth', 0, y, 0); for (let k = 0; k < 8; k++) { const t = k / 8 * TAU; l.box(Math.sin(t) * w * .5, .5 + i * .58, Math.cos(t) * w * .5, .12, .12, .12, '#fff4c0'); } }
        b.box(0, 4.55, 0, 1.4, 1, 1, '#fff0f4', 'cloth');
        for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; b.box(Math.sin(t) * .95, 5.05, Math.cos(t) * .95, .5, .5, .3, i % 2 ? '#ffffff' : '#ffc8d8', 'cloth', .5, t, 0); }
      });
      P.shears = [-1.4, -.8, .8, 1.4].map((x, i) => {
        const g = group(P.s3, x, 4.4 - (Math.abs(x) > 1 ? 1.1 : 0), .1), s = Math.sign(x);
        model(g, b => b.box(s * .9, 0, 0, 1.9, .3, .3, C[i], 'cloth'));
        const tip = group(g, s * 1.9, 0, 0), blades = [-1, 1].map(q => { const h = group(tip); model(h, (b, l) => { b.box(s * .75, q * .06, 0, 1.5, .14, .16, '#d8e0f0', 'metal'); l.box(s * 1.35, q * .06, .09, .3, .04, .02, '#ffffff'); b.box(-s * .25, q * .25, 0, .45, .4, .16, '#e8506a', 'metal'); }); return h; });
        return { g, blades, s };
      });
      const mat = F.soft('#ff4a8a', .95, false), gold = F.soft('#fff27a', .95, false);
      P.thread = new THREE.InstancedMesh(F.geo.box, mat, 90); P.thread.frustumCulled = false; F.root.add(P.thread); P.d = new THREE.Object3D();
      const band = new THREE.RingGeometry(NEAR / FAR, 1, 56); F.own.push(band);
      P.bandMat = F.soft('#5cff9a', .2, false); P.band = F.mesh(F.root, band, P.bandMat); P.band.rotation.x = -Math.PI / 2; P.band.scale.setScalar(FAR); P.band.visible = false;
      P.end = group(F.root); F.mesh(P.end, F.geo.box, gold, 0, .5, 0).scale.set(.42, .42, .42); P.endRing = F.cue('#fff27a', 1.2); P.pedal = F.cue('#7ad8ff', 1.5);
      P.ammo = ammo(F, 10, (b, l) => { blob(b, 0, 0, 0, .55, .22, .55, '#e8506a', 'cloth', 3); for (const s of [-1, 1]) l.box(s * .14, .25, 0, .12, .04, .12, '#ffffff'); });
    }
    function play(F, dt, ph) {
      const S = F.S, list = F.sorted();
      if (S.st === 0) {
        let c = S.hold ? list[S.hold - 1] : null;
        if (S.hold && (!c || !c.alive)) { S.hold = 0; c = null; drop(S, S.tx, S.tz); }
        if (!S.hold) {
          const i = list.findIndex(q => q.alive && hyp(q.x - S.tx, q.z - S.tz) < 1.4);
          if (i >= 0 && S.stT > .5) { S.hold = i + 1; S.hop = 0; S.gx = S.bx; S.gz = S.bz; }
        } else {
          // too slack and nothing unravels, too far and it snaps: stay in the ring while he tugs
          const q = hyp(c.x - S.bx, c.z - S.bz);
          S.tx = r1(c.x); S.tz = r1(c.z);
          if (q >= NEAR && q <= FAR) S.wound += dt; else if (q < NEAR) S.wound = Math.max(0, S.wound - dt * .4);
          if (q > SNAP) { S.hold = 0; S.wound *= .6; S.snips++; S.stT = 0; drop(S, c.x, c.z); }
          // his shears go through the thread of anyone caught in their lane: half the winding is lost
          if (F.move() === 'lane') F.spec.moves.lane.at(F).forEach(([t, w], k) => { const at = t + w.time; if (S.mt >= at && S.mt < at + .15 && !c.dodge && inLane(w.x, w.z, c, w.len, w.width, w.dir) && F.once('cut' + S.seq + ':' + k)) { S.wound *= .5; S.snips++; } });
          if (S.hold && !pinned(F)) {
            // every couple of seconds he scampers: away from the holder, then straight at them
            if ((S.hop += dt) > [3.2, 2.6, 2.1][ph - 1]) {
              S.hop = 0; S.tug++;
              const away = angle(S.bx - c.x, S.bz - c.z) + (S.tug % 2 ? 0 : Math.PI) + (S.tug % 4 < 2 ? .5 : -.5), x = S.bx + Math.sin(away) * 3.4, z = S.bz + Math.cos(away) * 3.4, k = Math.min(1, 4.6 / (hyp(x, z) || 1));
              S.gx = r1(x * k); S.gz = r1(z * k);
            }
            glide(S, S.gx, S.gz, [4.2, 4.8, 5.4][ph - 1], dt);
          }
          if (S.hold && S.wound >= need(F)) { S.st = 1; S.stT = 0; S.hits = 0; S.hold = 0; S.wound = 0; S.mv = 0; }
        }
        if (ph > 1 && !S.hold && !pinned(F)) { const t = S.t * .34; glide(S, Math.sin(t) * 3.6, -1.5 + Math.cos(t * 1.4) * 2.4, ph === 2 ? 1 : 1.5, dt); }
        attack(F, dt, [['lob', 'lane', 'lob'], ['lane', 'wave', 'lob', 'lane'], ['lane', 'rain', 'wave', 'lane']], [1.3, .85, .5]);
      } else if (S.st === 1) bonk(F, 2, 5.5);
      else if (S.stT > 1.6) { S.st = 0; S.stT = 0; loose(F); }
    }
    function loose(F) { const S = F.S, a = S.turn * 2.4; drop(S, S.bx + Math.sin(a) * 4, S.bz + Math.cos(a) * 4); }
    // the loose end always lies on the floor, wherever its last holder ended up
    const drop = (S, x, z) => { const k = Math.min(1, 10.5 / (hyp(x, z) || 1)); S.tx = r1(x * k); S.tz = r1(z * k); };
    function draw(F, dt, ph) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), bare = S.st === 1 || F.dead > 0;
      const moving = hyp(S.bx - P.root.position.x, S.bz - P.root.position.z) > .03;
      P.root.position.x = lerp(P.root.position.x, S.bx, Math.min(1, dt * 8)); P.root.position.z = lerp(P.root.position.z, S.bz, Math.min(1, dt * 8));
      const me = F.me(), face = me ? angle(me.x - S.bx, me.z - S.bz) : 0;
      P.root.rotation.y = lerp(P.root.rotation.y, clamp(face, -1.2, 1.2), Math.min(1, dt * 4)) + (ph === 3 && mv === 'wave' ? S.mt * dt * 9 : 0);
      const age = F.since('st', S.st), grow = pop(age / .7);
      const suit = [P.s1, P.s2, P.s3];
      suit.forEach((g, i) => {
        const on = i === ph - 1;
        if (on && bare) { const k = age < .5 && S.st === 1 ? 1 - age / .5 : 0; g.visible = k > 0; g.scale.set(1 + (1 - k), k, 1 + (1 - k)); g.rotation.y = (1 - k) * 6; }
        else { g.visible = on; g.scale.setScalar((S.st === 2 || S.st === 0) && age < .7 ? Math.max(.01, grow) : 1 + Math.sin(t * 3) * .02); g.rotation.y = 0; }
      });
      // he rides higher and grows with each suit
      const size = bare ? 1.35 : [1.5, 1.25, 1.2][ph - 1], high = bare ? 0 : [0, 2.3, 4.3][ph - 1];
      P.f.root.scale.setScalar(size); P.f.root.position.y = high + (F.b.intro > 0 ? Math.abs(Math.sin(t * 8)) * .4 : 0);
      P.shorts.visible = bare;
      walk(P.f, t, moving ? 1 : 0, bare ? 1 : 0);
      if (!bare && mv === 'lob') P.f.arms[1].rotation.x = -2.6 + Math.sin(S.mt * 9);
      if (bare && Math.random() < dt * 10) F.emit(S.bx, 2.2, S.bz, ['#bfe8ff', '#ffffff'], { n: 2, speed: 2, up: 2, life: .5, size: .12 });
      P.paws.forEach((g, i) => { g.rotation.x = mv === 'wave' ? -Math.abs(Math.sin(S.mt * 4)) * 1.7 : mv === 'lob' ? Math.sin(S.mt * 7 + i * 3) * 1.2 : Math.sin(t * 2.4 + i * 3) * .18; });
      P.shears.forEach(({ g, blades, s }, i) => {
        g.rotation.z = s * (Math.sin(t * 2 + i) * .25 + (i % 2 ? .2 : -.3)); g.rotation.y = mv === 'lane' ? -s * Math.min(1.3, S.mt * 1.4) : 0;
        const snap = Math.abs(Math.sin(t * (mv === 'lane' ? 14 : 3) + i)) * .45; blades[0].rotation.z = snap; blades[1].rotation.z = -snap;
      });
      if (F.changed('st', S.st) && !F.dead) {
        if (S.st === 1) { F.say('Snip', ['My BEST coat!', 'Not the bear! I was so warm!', 'MY DRESSES! Look away!'][ph - 1], '#ff7aa8'); ctx.callout?.('UNRAVELLED! BONK HIM!'); F.tone(1400, 100, .8, 'sawtooth', .16); for (let k = 0; k < 6; k++) burst(F, S.bx + rand(-1.5, 1.5), rand(.5, 3.5), S.bz + rand(-1.5, 1.5), [C[k], '#ffffff'], 18, 7); F.shake(.6); }
        if (S.st === 2) { F.tone(200, 900, 1.2, 'square', .1); F.say('Snip', 'Stitch stitch STITCH!', '#ff7aa8'); }
      }
      if (S.st === 2 && Math.random() < dt * 30) { const a = t * 9; F.emit(S.bx + Math.sin(a) * 2, rand(.5, 4), S.bz + Math.cos(a) * 2, [C[Math.floor(rand(0, 6))]], { n: 3, speed: 1, up: 1, g: 0, life: .5, size: .2 }); }
      if (F.changed('snips', S.snips)) { F.float(S.tx, 2, S.tz, 'SNIP!', '#ff5a5a'); F.tone(1800, 600, .12, 'square', .16); F.shake(.3); }
      // the thread: from his back to whoever holds it, and coils round him as it winds
      const d = P.d; let n = 0;
      const seg = (a, b) => { if (n >= 90) return; const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; d.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); d.rotation.set(-Math.atan2(dy, hyp(dx, dz)), angle(dx, dz), 0, 'YXZ'); d.scale.set(.09, .09, hyp(dx, dy, dz)); d.updateMatrix(); P.thread.setMatrixAt(n++, d.matrix); };
      const c = S.hold ? F.sorted()[S.hold - 1] : null, to = c ? [c.x, .9, c.z] : [S.tx, .25, S.tz];
      const R = [1, 2, 2.3][ph - 1], h = [1.2, 2, 2.2][ph - 1];
      if (S.st === 0 && !F.dead && F.b.intro <= 0) {
        let prev = [S.bx, h, S.bz];
        for (let i = 1; i <= 16; i++) { const u = i / 16, p = [lerp(S.bx, to[0], u), lerp(h, to[1], u) - Math.sin(u * Math.PI) * (c ? .5 : 1.2) + Math.sin(u * 20 + t * 6) * .05, lerp(S.bz, to[2], u)]; seg(prev, p); prev = p; }
        const turns = Math.min(1, Math.abs(S.wound) / need(F)), coil = Math.floor(turns * 60);
        for (let i = 0; i < coil; i++) { const a0 = i * .5, a1 = (i + 1) * .5; seg([S.bx + Math.sin(a0) * R, .6 + i * .045, S.bz + Math.cos(a0) * R], [S.bx + Math.sin(a1) * R, .6 + (i + 1) * .045, S.bz + Math.cos(a1) * R]); }
      }
      P.thread.count = n; P.thread.instanceMatrix.needsUpdate = true;
      const held = S.st === 0 && S.hold && c && !F.dead;
      P.band.visible = !!held;
      if (held) { const q = hyp(c.x - S.bx, c.z - S.bz); P.band.position.set(P.root.position.x, .05, P.root.position.z); P.bandMat.color.set(q > FAR ? '#ff3b4f' : q < NEAR ? '#ffd23d' : '#5cff9a'); P.bandMat.opacity = q >= NEAR && q <= FAR ? .2 : .32 + Math.sin(t * 14) * .08; }
      if (F.changed('tug', S.tug) && held) { F.float(S.bx, 3, S.bz, 'TUG!', '#ffd23d'); F.tone(500, 160, .25, 'square', .12); }
      const loosing = S.st === 0 && !S.hold && !F.dead && F.b.intro <= 0;
      P.end.visible = P.endRing.visible = loosing; P.end.position.set(S.tx, Math.abs(Math.sin(t * 5)) * .4, S.tz); P.end.rotation.y = t * 4; P.endRing.position.set(S.tx, .08, S.tz);
      P.pedal.visible = S.st === 0 && !F.dead && F.players() > 1; P.pedal.position.set(PEDAL[0], .12, PEDAL[1]);
      if (F.dead) { P.f.root.rotation.y += dt * (4 + F.dead * 4); P.f.root.scale.setScalar(Math.max(.01, 1.35 - Math.max(0, F.dead - 1.5) * .7)); P.f.root.position.y = Math.abs(Math.sin(F.dead * 6)) * .8; } else P.f.root.rotation.y = 0;
    }
    return small({
      pips: 9, name: 'Snip', title: 'The Tailor Who Outgrew Himself', color: '#ff7aa8', map, build, play, draw, moves: dangers('#ff5a8a'),
      extra: ['hold', 'wound', 'tx', 'tz', 'snips', 'hop', 'tug', 'gx', 'gz'], setup(F) { Object.assign(F.S, { tx: 3, tz: 1.5 }); },
      pipY: [4.4, 7, 9.4], hello: 'Stand still! I have not finished measuring you!', bye: 'I shall... never... hem... again!',
      won: ['SNIPPED!', 'The clouds get their wool back'],
      stages: [['A BIGGER SUIT', 'He tugs harder: follow him and keep it tight', 'Snip', 'Then I shall wear something with SHOULDERS.'], ['THE GOWN TOWER', 'His shears cut the thread: stay out of their lanes', 'Snip', 'Every dress. ALL AT ONCE.']],
      weak: F => F.S.st === 1 && F.S.stT > .4 && F.S.hits < 2 ? { x: F.S.bx, z: F.S.bz, r: 1.4, height: 2.6 } : null,
      hud: F => F.S.st === 1 ? 'He is in his shorts! BONK!' : F.S.st === 2 ? 'Stitching...' : !F.S.hold ? 'Grab the glowing loose thread' : F.sorted()[F.S.hold - 1] !== F.me() ? 'Stand on the blue pad to pin him down!' : (() => { const q = hyp(F.S.tx - F.S.bx, F.S.tz - F.S.bz); return q > FAR ? 'TOO FAR! It will snap! ' : q < NEAR ? 'Too slack: back away! ' : 'Keep it tight! '; })() + Math.min(99, Math.floor(F.S.wound / need(F) * 100)) + '%'
    });
  })();

  /* =====================================================================
     2. OTTO BACKWARDS, who cannot pass a mirror without charging at himself
     He charges. Stand so a mirror is behind you, then Roll out of the way.
     ===================================================================== */
  const otto = (() => {
    const PANES = [[-8.6, -8.2], [8.6, -8.2], [-10, 0], [10, 0], [-8.6, 8.2], [8.6, 8.2]];
    const AIM = [1.5, 1.25, 1.15], LOCK = .8, DASH = .45, BROKE = 9;      // seconds: aiming, from lock to impact, the rush itself
    const map = () => arena({
      name: 'The Hall of Mirrors', line: 'Somebody in the lake is very fond of himself.', sky: ['#1a1848', '#7ab8d8'], sun: '#d8f0ff', light: [.9, .95, 1], air: ['#c8f0ff', '#b8a0ff'],
      abyss: { type: 'stars', colors: ['#0c1030', '#2a2a68', '#d8f0ff'] }, palette: { top: '#6a78b0', side: '#47528a', under: '#2a3060', trim: '#d8f0ff', pattern: 'stone' },
      start: [0, 0, 7],
      pieces: [{ k: 'deck', id: 'floor', x: 0, y: 0, z: 0, w: 23, d: 22, thick: 1 }],
      art(a) {
        for (const s of [-1, 1]) { a.box(s * 12, 3, -11.5, 1, 7.4, 1, '#c89a48', 'metal'); a.glow(s * 12, 7.2, -11.5, .8, .8, .8, '#d8f8ff'); }
        a.box(0, 6.8, -11.5, 25, .7, .7, '#c89a48', 'metal');
        for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, z = -11 + (i >> 1) * 3.6; a.box(s * 13.6, 1 + (i % 3), z, .4, 4.5, 2.2, '#a8d8f0', 'metal', 0, s * .2, s * .12); a.glow(s * 13.35, 1.5 + (i % 3), z + .4, .05, 2.4, .2, '#ffffff'); }
        for (const [x, z] of PANES) a.box(x, .02, z, 2.6, .04, 2.6, '#c89a48', 'metal', 0, .785, 0);
        a.sparkle(0, 4, -4, 11, ['#ffffff', '#c8b0ff'], 3, .1);
      }
    });
    function build(F) {
      const P = F.P = {};
      P.root = group(F.root);
      const f = P.f = figure(P.root, { skin: '#7ae8e0', top: '#b85ad8', leg: '#e8e0ff', eye: '#d8206a', glow: true });
      model(f.head, b => { b.box(0, .92, 0, 1.06, .2, .9, '#d8206a', 'cloth'); b.box(-.45, 1.1, 0, .2, .3, .3, '#d8206a', 'cloth', 0, 0, .5); });
      model(f.arms[0], (b, l) => { l.box(0, -.68, .7, .14, .1, 1.3, '#d8f8ff'); b.box(0, -.68, .1, .42, .14, .14, '#c89a48', 'metal'); });
      const mat = new THREE.MeshLambertMaterial({ color: '#bfeaff', emissive: '#3a5a9a', transparent: true, opacity: .9 }); F.own.push(mat);
      P.shards = new THREE.InstancedMesh(F.geo.box, mat, 110); P.shards.frustumCulled = false; F.root.add(P.shards); P.d = new THREE.Object3D();
      // the glass giant he turns into: head, ribs, two hands
      const R = seeded(19);
      P.form = Array.from({ length: 110 }, (_, i) => {
        let p;
        if (i < 34) { const t = i / 34 * TAU; p = [Math.sin(t) * (1.7 + R() * .2), 6.1 + Math.cos(t) * 1.5, 0]; }
        else if (i < 44) p = [(i < 39 ? -1 : 1) * (.65 + (i % 5) * .12), 6.4 - (i % 2) * .25, .35];
        else if (i < 54) p = [(i - 48.5) * .28, 5.35 + (i % 2) * .22, .35];
        else if (i < 76) p = [(i % 2 ? 1 : -1) * (.5 + (i % 6) * .32), 1.4 + Math.floor((i - 54) / 4) * .66, (R() - .5) * .8];
        else { const s = i < 93 ? -1 : 1, k = (i - 76) % 17; p = k < 7 ? [s * (4 + R() * 1.1), 3 + R() * 1.4, .5] : [s * (3.5 + ((k - 7) % 5) * .42), 4.7 + Math.floor((k - 7) / 5) * .55, .5]; }
        return { p, s: .25 + R() * .3, r: R() * TAU, hand: i < 76 ? 0 : i < 93 ? -1 : 1 };
      });
      // the standing mirrors
      P.panes = PANES.map(([x, z]) => {
        const g = group(F.root, x, 0, z); g.rotation.y = angle(-x, -z);
        model(g, b => { for (const s of [-1, 1]) b.box(s * 1.15, 1.6, 0, .24, 3.2, .3, '#c89a48', 'metal'); b.box(0, 3.25, 0, 2.55, .26, .34, '#c89a48', 'metal'); b.box(0, .12, 0, 2.7, .24, .8, '#8a6a30', 'metal'); });
        const glass = model(g, (b, l) => { l.box(0, 1.65, 0, 2.05, 2.9, .06, '#8ad8f0'); l.box(-.45, 2.1, .05, .2, 1.5, .02, '#ffffff', 'plain', 0, 0, -.5); l.box(.35, 1.2, .05, .1, .9, .02, '#e8ffff', 'plain', 0, 0, -.5); }, { shadow: false });
        const bits = model(g, (b, l) => { for (let k = 0; k < 9; k++) l.box((k % 3 - 1) * .7 + Math.sin(k) * .2, .06, .5 + (k / 3 | 0) * .35, .34, .05, .2, '#d8f8ff', 'plain', 0, k); }, { shadow: false });
        return { g, glass, bits, lit: F.cue('#fff27a', 1.7) };
      });
      P.line = F.mesh(F.root, F.geo.box, F.soft('#ff7ab8', .55, false)); P.line.visible = false;
      P.ghost = F.cue('#ff7ab8', .8);
      P.crown = model(F.root, (b, l) => { l.box(0, 0, 0, .5, .5, .5, '#ff2a5a', 'plain', .785, .785); l.box(0, .6, 0, .18, .6, .18, '#ff2a5a'); }, { shadow: false });
      P.ammo = ammo(F, 12, (b, l) => { l.box(0, 0, 0, .24, .9, .5, '#d8f8ff', 'plain', .5, 0, .4); l.box(.2, .1, 0, .16, .6, .3, '#b0a0ff', 'plain', -.3, 0, -.5); });
    }
    const aimAt = (S, p) => S.ph === 2 ? [-p.x, p.z] : [p.x, p.z];      // stretched: left is right
    const slack = S => S.t - S.lp > 40;
    // how far a charge from (x, z) along dir goes, and which mirror it ends in (or -1)
    function reachOf(S, x, z, dir) {
      const dx = Math.sin(dir), dz = Math.cos(dir);
      let len = 30, hit = -1;
      if (dx > .001) len = Math.min(len, (10.6 - x) / dx); else if (dx < -.001) len = Math.min(len, (-10.6 - x) / dx);
      if (dz > .001) len = Math.min(len, (10.1 - z) / dz); else if (dz < -.001) len = Math.min(len, (-10.1 - z) / dz);
      PANES.forEach(([px, pz], i) => {
        if (S['p' + i] > 0) return;
        const u = (px - x) * dx + (pz - z) * dz, v = Math.abs((px - x) * dz - (pz - z) * dx);
        if (u > 2 && v < (slack(S) ? 2.2 : 1.5) && u - 1.1 < len + 1.6) { len = u - 1.1; hit = i; }
      });
      return [Math.max(0, len), hit];
    }
    const needCrash = F => F.S.ph === 3 && !slack(F.S) ? 2 : 1;
    function play(F, dt, ph) {
      const S = F.S, list = F.sorted();
      for (let i = 0; i < 6; i++) if (S['p' + i] > 0) S['p' + i] = Math.max(0, S['p' + i] - dt);
      // a friend can put a broken mirror back with one swing
      PANES.forEach(([x, z], i) => { if (S['p' + i] > 0 && S['p' + i] < BROKE - .8 && F.struck(x, 0, z, .9, 1.8).length) { S['p' + i] = 0; S.mend++; } });
      if (S.st !== 0) {
        if (S.st === 1) bonk(F, 2, 4.5);
        else if (S.stT > 1.2) { S.st = 0; S.stT = 0; S.chg = 0; S.ct = 0; }
        return;
      }
      S.ct += dt;
      const alive = F.alive();
      if (!alive.length) return;
      if (S.chg === 0) {                                    // strutting back to the middle
        const a = S.turn * 2.4;
        glide(S, Math.sin(a) * 2.6, Math.cos(a) * 2.6, 6 + ph, dt);
        if (S.ct > (S.crash ? .25 : [1.3, .9, .7][ph - 1])) {
          let i = S.tgt;
          for (let k = 1; k <= list.length; k++) { const j = (S.tgt + k) % list.length; if (list[j]?.alive) { i = j; break; } }
          S.tgt = i; S.chg = 1; S.ct = 0; S.turn++;
        }
      } else if (S.chg === 1) {                             // pawing the floor, eyes on one goblin
        const p = list[S.tgt]?.alive ? list[S.tgt] : alive[0], [x, z] = aimAt(S, p);
        S.dir = r2(angle(x - S.bx, z - S.bz));
        if (S.ct >= AIM[ph - 1]) {
          const [len, hit] = reachOf(S, S.bx, S.bz, S.dir);
          S.chg = 2; S.ct = 0; S.mv = 0; S.fx = r2(S.bx); S.fz = r2(S.bz); S.len = r2(len); S.hit = hit + 1;
          F.warn({ x: r1(S.fx), z: r1(S.fz), dir: S.dir, len: r1(len + 1.2), width: ph === 3 ? 3 : 2.2, time: LOCK, color: '#ff5a9a', dmg: 20, knock: 14 });
        }
      } else {
        const u = clamp((S.ct - (LOCK - DASH)) / DASH, 0, 1);
        S.bx = r2(S.fx + Math.sin(S.dir) * S.len * u); S.bz = r2(S.fz + Math.cos(S.dir) * S.len * u);
        if (S.ct < LOCK) return;
        S.chg = 0; S.ct = 0;
        const i = S.hit - 1;
        if (i < 0 || S['p' + i] > 0) { S.crash = 0; S.miss++; return; }
        S['p' + i] = BROKE; S.smash++; S.crash++;
        if (S.crash >= needCrash(F)) { S.crash = 0; S.st = 1; S.stT = 0; S.hits = 0; S.mv = 0; }
      }
      if (S.chg !== 2) attack(F, dt, [['lob'], ['lob', 'rain'], ['rain', 'wave', 'lob']], [3.2, 2.2, 1.6]);
    }
    function draw(F, dt, ph) {
      const S = F.S, P = F.P, t = S.t, dead = F.dead, chg = S.st === 0 ? S.chg : 0;
      if (!F.host) { for (let i = 0; i < 6; i++) if (S['p' + i] > 0) S['p' + i] = Math.max(0, S['p' + i] - dt); }
      let x = S.bx, z = S.bz;
      if (!F.host && chg === 2) { const u = clamp((S.ct - (LOCK - DASH)) / DASH, 0, 1); S.ct += dt; x = S.fx + Math.sin(S.dir) * S.len * u; z = S.fz + Math.cos(S.dir) * S.len * u; }
      const px = P.root.position.x, pz = P.root.position.z, moving = hyp(x - px, z - pz) > .04;
      P.root.position.x = lerp(px, x, Math.min(1, dt * 18)); P.root.position.z = lerp(pz, z, Math.min(1, dt * 18));
      if (chg > 0 || S.st === 1) P.face = S.dir; else if (moving) P.face = angle(x - px, z - pz);
      P.root.rotation.y = P.face ?? 0;
      walk(P.f, t, moving || chg === 1 ? 1 : 0, S.st === 1 ? 1 : 0);
      if (chg === 2) { P.f.arms.forEach(a => a.rotation.x = 1.4); P.f.head.rotation.x = .5; if (Math.random() < dt * 40) F.emit(P.root.position.x, .8, P.root.position.z, ['#d8f8ff', '#ff7ab8'], { n: 4, speed: 3, life: .4, size: .24 }); }
      // tiny, then stretched like a fairground mirror, then worn at the heart of a glass giant
      const age = F.since('ph', S.ph), g = pop(age / 1);
      const sy = ph === 2 ? lerp(1.3, 2.4, g) : ph === 3 ? lerp(2.4, 1, g) : 1.3, sx = ph === 2 ? lerp(1.3, 1, g) : ph === 3 ? 1.2 : 1.3;
      P.f.root.scale.set(sx, sy, sx); P.f.arms.forEach(a => a.scale.y = ph === 2 ? 1 + g * .8 : 1);
      P.f.root.position.y = ph === 3 ? Math.min(1, age) * 1.6 + Math.sin(t * 3) * .2 : 0;
      P.f.root.rotation.z = S.st === 1 ? Math.sin(t * 9) * .25 : 0;
      const d = P.d, shatter = S.st === 1 ? Math.sin(clamp(S.stT / 1.5, 0, 1) * Math.PI) : 0, amt = ph === 3 ? clamp(age / 1.4, 0, 1) : ph === 2 ? .001 : 0;
      P.form.forEach((q, i) => {
        const orbit = ph === 3 ? 0 : 1, a = q.r + t * (1.4 + (i % 3) * .3);
        let x, y, z;
        if (orbit) { x = Math.sin(a) * 1.3; y = .6 + (i % 7) * .4; z = Math.cos(a) * 1.3; }
        else {
          const hand = q.hand ? Math.sin(t * 2.2 + q.hand) * .5 + (chg === 1 ? Math.sin(S.ct * 14 + q.hand) * 1.2 : 0) : 0;
          x = q.p[0] * .8 + Math.sin(a) * (shatter * 3); y = q.p[1] * .85 + hand + Math.cos(a * 1.3) * shatter * 2 + Math.sin(t * 2 + i) * .05; z = q.p[2] + (q.hand ? Math.max(0, hand) : 0) + Math.sin(a * .7) * shatter * 3;
          x = lerp(Math.sin(a) * 1.3, x, ease(amt)); y = lerp(.6 + (i % 7) * .4, y, ease(amt)); z = lerp(Math.cos(a) * 1.3, z, ease(amt));
        }
        const c = Math.cos(P.root.rotation.y), s = Math.sin(P.root.rotation.y), wx = x * c + z * s, wz = -x * s + z * c;
        const show = ph === 3 ? 1 : ph === 2 ? (i < 24 ? .7 : 0) : shatter > 0 && i < 50 ? 1 : 0;
        const k = show * q.s * (ph === 3 ? 1.55 : 1) * (dead ? Math.max(0, 1 - dead / 2) : 1);
        d.position.set(P.root.position.x + wx + (dead ? Math.sin(q.r) * dead * 5 : 0), y + (dead ? Math.cos(q.r * 3) * dead * 4 - dead * dead * 2 : 0), P.root.position.z + wz);
        d.rotation.set(q.r + (dead ? dead * 6 : 0), a, q.r * 2); d.scale.set(k, k * 1.7, k * .45); d.updateMatrix(); P.shards.setMatrixAt(i, d.matrix);
      });
      P.shards.instanceMatrix.needsUpdate = true;
      const live = !dead && F.b.intro <= 0;
      const list = F.sorted(), mark = chg === 1 ? list[S.tgt] : null;
      // the line he means to run, and the mirror at the end of it lit up
      let aimed = -1;
      if (live && chg > 0) {
        const fx = chg === 2 ? S.fx : S.bx, fz = chg === 2 ? S.fz : S.bz, [len, hit] = chg === 2 ? [S.len, S.hit - 1] : reachOf(S, fx, fz, S.dir);
        aimed = hit;
        P.line.visible = true; P.line.position.set(fx + Math.sin(S.dir) * len / 2, .08, fz + Math.cos(S.dir) * len / 2); P.line.rotation.y = S.dir; P.line.scale.set(chg === 2 ? .5 : .16 + Math.sin(t * 20) * .04, .05, len);
      } else P.line.visible = false;
      P.panes.forEach((q, i) => {
        const broken = S['p' + i] > 0;
        q.glass.visible = !broken; q.bits.visible = broken;
        q.lit.visible = live && !broken && i === aimed; q.lit.position.set(PANES[i][0], .1, PANES[i][1]); q.lit.scale.setScalar(1.7 + Math.sin(t * 14) * .15);
        if (F.changed('pane' + i, broken) && live) {
          const [x, z] = PANES[i];
          if (broken) { burst(F, x, 1.6, z, ['#d8f8ff', '#ff7ab8', '#ffffff'], 100, 11); F.shake(.8); F.tone(2200, 200, .7, 'sawtooth', .16); F.tone(1400, 90, .5, 'square', .12, .08); }
          else { F.emit(x, 1.6, z, ['#ffffff', '#8ad8f0'], { n: 24, speed: 3, up: 3 }); F.tone(600, 1400, .3, 'triangle', .14); }
        }
      });
      P.crown.visible = live && !!mark; if (mark) { P.crown.position.set(mark.x, 2.7 + Math.sin(t * 8) * .15, mark.z); P.crown.rotation.y = t * 3; }
      P.ghost.visible = live && !!mark && ph === 2; if (mark) P.ghost.position.set(-mark.x, .06, mark.z);
      if (F.changed('chg', chg) && live) { if (chg === 1) F.tone(120, 220, .5, 'sawtooth', .12); if (chg === 2) { F.tone(300, 60, .45, 'sawtooth', .2); F.float(S.fx, 3, S.fz, 'CHARGE!', '#ff5a9a'); } }
      if (F.changed('crash', S.crash) && S.crash === 1 && needCrash(F) > 1 && live) ctx.callout?.('ONCE MORE!');
      if (F.changed('miss', S.miss) && live) { F.float(S.bx, 2.6, S.bz, 'skid!', '#d8f8ff'); F.tone(700, 200, .3, 'triangle', .1); }
      if (F.changed('st', S.st) && S.st === 1 && !dead) { F.say('Otto Backwards', ['Oh! Who is that handsome... OW!', 'He started it! HE STARTED IT!', 'My FACE! All of my faces!'][Math.floor(rand(0, 3))], '#7ae8e0'); ctx.callout?.('HE SEES STARS! BONK!'); }
      if (dead) { P.f.root.rotation.y = dead * 9; P.f.root.scale.setScalar(Math.max(.01, 1.3 - Math.max(0, dead - 1.6))); P.f.root.position.y = dead * .3; } else P.f.root.rotation.y = 0;
    }
    return small({
      pips: 9, name: 'Otto Backwards', title: 'In Love With His Own Reflection', color: '#7ae8e0', map, build, play, draw, moves: dangers('#8ad8ff'),
      extra: ['tgt', 'chg', 'ct', 'dir', 'fx', 'fz', 'len', 'hit', 'crash', 'miss', 'smash', 'mend', 'p0', 'p1', 'p2', 'p3', 'p4', 'p5'],
      pipY: [4.4, 6.4, 8.4], shot: { near: 8, far: 21, look: () => [0, 2.2, -3] }, cam: { dist: 17.5, pitch: .78, lift: 1.4 },
      hello: 'Is that a MIRROR? Out of my way, I must look!', bye: 'At least... I looked... good...',
      won: ['SHATTERED!', 'Your reflection is yours again'],
      stages: [['STRETCHED', 'Left is right: he charges at your reflection', 'Otto Backwards', 'Now I am TALL. And everything is the other way round.'], ['THE GLASS GIANT', 'Crash him into mirrors TWICE in a row', 'Otto Backwards', 'Every broken mirror, COME HERE!']],
      weak: F => F.S.st === 1 && F.S.stT > .2 && F.S.hits < 2 ? { x: F.S.bx, z: F.S.bz, r: 1.4, height: 2.6 } : null,
      hud: F => F.S.st === 1 ? 'He is dazed! BONK!' : F.S.st === 2 ? 'He is admiring himself...'
        : F.players() > 1 && F.sorted()[F.S.tgt] !== F.me() && [0, 1, 2, 3, 4, 5].some(i => F.S['p' + i] > 0) ? 'Swing at a broken mirror to mend it!'
        : (F.S.chg > 0 && F.players() > 1 && F.sorted()[F.S.tgt] === F.me() ? 'He sees YOU! ' : '') + (F.S.chg === 2 ? 'ROLL!' : 'Put a mirror behind you, then Roll') + (F.S.ph === 2 ? ' (aims at your reflection)' : F.S.ph === 3 ? ' (twice ' + F.S.crash + '/2)' : '')
    });
  })();

  /* =====================================================================
     3. CHEF BUBBO, who becomes the whole kitchen
     ===================================================================== */
  const chef = (() => {
    const DISH = [['BOILING SOUP', 'ice', '#ff5a3a'], ['FROZEN PUDDING', 'chilli', '#7ac8ff'], ['STICKY CAKE', 'lemon', '#ff8ac8']];
    const ING = ['#9adfff', '#ff3a2a', '#ffe23a'], SPOTS = [[-8.2, 2.5], [0, 8.4], [8.2, 2.5]];
    const spotOf = (S, i) => SPOTS[(i + S.ph - 1) % 3];
    const wanted = S => [S.dish, S.dish2].slice(0, S.ph > 1 ? 2 : 1);
    const limit = S => [12, 14, 12.5][S.ph - 1] + (S.t - S.lp > 40 ? 5 : 0);
    const map = () => arena({
      name: 'The Big Table', line: 'Lunch has a chef, and the chef has ideas.', sky: ['#5a2a3a', '#ffc890'], air: ['#ffe0b0', '#ffffff'],
      abyss: { type: 'dark', colors: ['#2a1420', '#5a2c30', '#ffc890'] }, palette: { top: '#c89058', side: '#96603a', under: '#6a3c28', trim: '#fff0d0', pattern: 'wood' },
      art(a) {
        rim(a, 12.5, '#e8d8c0', '#c84a3a', '#fff0a0');
        for (let i = -4; i <= 4; i++) { a.box(i * 3.4, 3, -17, 3.1, 9, 1.4, i % 2 ? '#8a5a3a' : '#9a6a44', 'wood'); a.box(i * 3.4, 3, -16.2, .2, 1.4, .2, '#ffd070', 'metal'); a.box(i * 3.4, 8, -17, 3.3, .5, 1.8, '#e8d8c0', 'stone'); }
        for (let i = 0; i < 7; i++) { const x = -12 + i * 4; a.box(x, 10.5, -16.5, .14, 2.4, .14, '#c0c8d8', 'metal'); a.box(x, 9, -16.5, 1.5, 1.1 + (i % 3) * .3, .5, i % 2 ? '#c87840' : '#a8b0c0', 'metal'); }
        for (const s of [-1, 1]) { a.box(s * 15.5, 0, -6, 3, 6, 3, '#d8d0c8', 'metal'); a.glow(s * 15.5, 3.3, -6, 1.6, .5, 1.6, '#ff8a3a'); }
        a.sparkle(0, 6, -10, 9, ['#ffffff', '#ffd8a0'], 3, .7);
      }
    });
    function crate(F, i) {
      const g = group(F.root);
      model(g, (b, l) => {
        b.box(0, .5, 0, 1.7, 1, 1.7, '#a8703a', 'wood'); for (const y of [.12, .9]) b.box(0, y, 0, 1.8, .16, 1.8, '#6a4020', 'wood');
        l.box(0, .5, .87, .7, .5, .04, ING[i]);
        if (i === 0) for (let k = 0; k < 6; k++) l.box(Math.sin(k * 2.3) * .45, 1.2 + (k % 3) * .22, Math.cos(k * 2.3) * .45, .44, .44, .44, k % 2 ? '#d8f4ff' : '#9adfff', 'plain', k, k);
        if (i === 1) for (let k = 0; k < 6; k++) { const x = Math.sin(k * 2.3) * .42, z = Math.cos(k * 2.3) * .42; b.box(x, 1.25, z, .26, .7, .26, '#e8301a', 'plain', .7, k); b.box(x, 1.62, z, .1, .24, .1, '#3aa04a'); }
        if (i === 2) for (let k = 0; k < 5; k++) blob(l, Math.sin(k * 2.5) * .45, 1.2 + (k === 4 ? .35 : 0), Math.cos(k * 2.5) * .45, .33, .28, .33, '#ffe23a', 'plain', 3);
      });
      return g;
    }
    function build(F) {
      const P = F.P = {};
      P.root = group(F.root);
      const f = P.f = figure(P.root, { skin: '#9ad060', top: '#ffffff', leg: '#44445a' });
      model(f.head, b => { b.box(0, 1.05, 0, .8, .4, .7, '#ffffff', 'cloth'); blob(b, 0, 1.55, 0, .72, .42, .65, '#ffffff', 'cloth', 4); for (const s of [-1, 1]) b.box(s * .3, .26, .48, .46, .14, .14, '#5a3018', 'fur', 0, 0, s * .4); });
      model(f.hips, b => b.box(0, .25, .31, .66, .8, .06, '#e83a4a', 'cloth'));
      model(f.arms[1], b => { b.box(0, -.72, .6, .12, .12, 1.2, '#c89058', 'wood'); b.box(0, -.72, 1.35, .45, .2, .45, '#c0c8d8', 'metal'); });
      P.stool = model(P.root, b => { b.box(0, .5, 0, 1.3, .24, 1.3, '#a8703a', 'wood'); for (const x of [-.45, .45]) for (const z of [-.45, .45]) b.box(x, .2, z, .18, .45, .18, '#6a4020', 'wood'); });
      // a stove that walks, with two pans
      P.stove = group(P.root);
      model(P.stove, (b, l) => { b.box(0, 1.5, 0, 3, 1.7, 2.2, '#4a4a5c', 'metal'); b.box(0, 2.42, 0, 3.2, .2, 2.4, '#2a2a38', 'metal'); b.box(0, 1.35, 1.14, 1.9, 1, .1, '#2a2a38', 'metal'); l.box(0, 1.35, 1.2, 1.5, .7, .05, '#ff7a2a'); for (const x of [-.9, 0, .9]) l.box(x, 2.1, 1.16, .26, .26, .1, '#ffffff'); for (const x of [-.8, .8]) for (const z of [-.5, .5]) l.box(x, 2.56, z, .7, .1, .7, '#ff9a3a'); });
      P.legs = [[-1.2, -.8], [1.2, -.8], [-1.2, .8], [1.2, .8]].map(([x, z]) => { const g = group(P.stove, x, .75, z); model(g, b => { b.box(0, -.35, 0, .34, .8, .34, '#3a3a4a', 'metal'); b.box(0, -.72, .1, .5, .2, .6, '#2a2a38', 'metal'); }); return g; });
      const pan = (parent, s, size) => { const g = group(parent, s * 1.7 * size, 2 * size, .3); model(g, b => { b.box(s * .7, 0, 0, 1.4, .26, .26, '#3a3a4a', 'metal'); blob(b, s * 2, 0, 0, .9 * size, .22, .9 * size, '#2a2a34', 'metal', 3); b.box(s * 2, .2, 0, 1.2 * size, .06, 1.2 * size, '#ffb02e'); }); return g; };
      P.pans = [-1, 1].map(s => pan(P.stove, s, 1));
      // and at last the whole kitchen: fridge belly, cupboard shoulders, a ladle and a fork
      P.kitchen = group(P.root);
      model(P.kitchen, (b, l) => {
        b.box(0, 4, 0, 3, 3.4, 2, '#d8e8f0', 'metal'); b.box(0, 4.6, 1.05, 3.05, .12, .1, '#8a98a8', 'metal'); b.box(1, 3.6, 1.15, .18, 1.4, .18, '#5a6878', 'metal');
        for (let k = -4; k <= 4; k++) { l.box(k * .3, 3.6 - Math.abs(k % 2) * .18, 1.04, .26, .3, .05, '#ffffff'); }
        l.box(0, 3.25, 1.02, 2.6, .5, .04, '#3a1028');
        for (const s of [-1, 1]) { l.box(s * .75, 5.15, 1.04, .7, .5, .05, '#ffe23a'); l.box(s * .65, 5.1, 1.08, .24, .3, .04, '#3a1028'); b.box(s * .75, 5.55, 1.1, .95, .2, .16, '#3a2a30', 'plain', 0, 0, s * .28); b.box(s * 2.3, 5.4, 0, 1.6, 1.8, 1.7, '#9a6a44', 'wood'); b.box(s * 2.3, 5.4, .9, 1.2, 1.4, .1, '#b8845a', 'wood'); b.box(s * 2.3, 5.4, 1.02, .2, .2, .14, '#ffd070', 'metal'); b.box(s * 1, 1.6, 0, 1, 1.4, 1.2, '#4a4a5c', 'metal'); }
        b.box(0, 5.95, 0, 3.6, .4, 2.4, '#4a4a5c', 'metal'); b.box(1.2, 6.8, -.6, .7, 1.4, .7, '#8a8a9a', 'metal');
      });
      P.tools = [-1, 1].map(s => {
        const g = group(P.kitchen, s * 3, 5.3, .2);
        model(g, b => { b.box(s * .5, -.8, 0, .6, 2, .6, '#d8e8f0', 'metal', 0, 0, s * .45); b.box(s * 1.2, -2.2, .2, .3, 1.8, .3, '#c0c8d8', 'metal'); if (s < 0) blob(b, s * 1.2, -3.3, .2, .95, .6, .95, '#c0c8d8', 'metal', 4); else { b.box(s * 1.2, -3.1, .2, 1.4, .3, .3, '#c0c8d8', 'metal'); for (let k = -1; k <= 1; k++) b.box(s * 1.2 + k * .55, -3.8, .2, .2, 1.3, .2, '#c0c8d8', 'metal'); } });
        return g;
      });
      P.crates = [0, 1, 2].map(i => crate(F, i)); P.rings = [0, 1, 2].map(i => F.cue(ING[i], 1.7));
      P.flyer = group(F.root); P.bits = [0, 1, 2].map(i => { const g = model(P.flyer, (b, l) => blob(l, 0, 0, 0, .55, .55, .55, ING[i], 'plain', 4), { shadow: false }); return g; });
      P.dishes = [0, 1, 2].map(i => model(F.root, (b, l) => {
        if (i === 0) { blob(b, 0, 0, 0, .9, .45, .9, '#e8e8f0', 'metal', 4); l.box(0, .42, 0, 1.3, .08, 1.3, '#ff5a3a'); for (const x of [-.3, .3]) l.box(x, .95, 0, .14, .7, .14, '#ffffff', 'plain', 0, 0, x); }
        if (i === 1) { b.box(0, -.3, 0, 1.6, .16, 1.6, '#e8e8f0', 'metal'); blob(l, 0, .2, 0, .65, .55, .65, '#7ac8ff', 'plain', 5); l.box(0, .85, 0, .3, .3, .3, '#ffffff', 'plain', .785, .785); }
        if (i === 2) { l.box(0, -.1, 0, 1.5, .6, 1.5, '#ff8ac8'); l.box(0, .3, 0, 1.6, .2, 1.6, '#fff0f8'); l.box(0, .75, 0, .14, .5, .14, '#ffffff'); l.box(0, 1.1, 0, .16, .22, .16, '#ffb02e'); }
      }, { shadow: false }));
      P.ammo = ammo(F, 14, (b, l) => { b.box(0, 0, 0, .18, .8, .35, '#e0e8f8', 'metal'); b.box(0, -.6, 0, .2, .45, .2, '#6a4020', 'wood'); blob(l, 0, .5, 0, .2, .2, .2, '#fff0a0', 'plain', 3); });
    }
    function order(F) { const S = F.S; S.round++; const R = seeded(S.round * 13 + 5); let a = Math.floor(R() * 3); if (a === S.dish) a = (a + 1) % 3; S.dish = a; S.dish2 = (a + 1 + Math.floor(R() * 2)) % 3; S.got = 0; S.stT = 0; }
    function play(F, dt, ph) {
      const S = F.S;
      if (S.st === 0) {
        if (ph > 1) glide(S, Math.sin(S.t * .4) * 2.5, -4, 1.3, dt);
        if (!S.fly) {
          const i = [0, 1, 2].find(i => { const [x, z] = spotOf(S, i); return F.cool <= 0 && F.struck(x, 0, z, .9, 1.8).length; });
          if (i !== undefined) { const [x, z] = spotOf(S, i), by = F.struck(x, 0, z, .9, 1.8)[0]; S.fly = i + 1; S.flyT = 0; F.cool = .9; F.by = [by.x, by.z]; }
        } else if ((S.flyT += dt) > .75) {
          const i = S.fly - 1; S.fly = 0;
          if (i === wanted(S)[S.got]) { S.got++; if (S.got >= wanted(S).length) { S.st = 1; S.stT = 0; S.hits = 0; S.mv = 0; } }
          else { S.got = 0; S.wrong++; F.start('lane', { ax: r1(F.by?.[0] ?? 0), az: r1(F.by?.[1] ?? 6), cx: r1(-(F.by?.[0] ?? 4)), cz: r1(F.by?.[1] ?? 4) }); S.gap = -1; }
        }
        if (S.st === 0 && S.stT > limit(S)) {            // too slow: dinner is served, all over you
          S.served++; F.start('rain', { ax: r1(F.alive()[0]?.x ?? 0), az: r1(F.alive()[0]?.z ?? 5) }); S.gap = -1.5; order(F);
        }
        attack(F, dt, [['lob', 'lane', 'lob'], ['lob', 'wave', 'lane'], ['lane', 'wave', 'rain', 'lob']], [1.2, .7, .35]);
      } else if (S.st === 1) bonk(F, 2, 5);
      else if (S.stT > 1.5) { S.st = 0; order(F); }
    }
    function draw(F, dt, ph) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), dead = F.dead, down = S.st === 1;
      P.root.position.x = lerp(P.root.position.x, S.bx, Math.min(1, dt * 6)); P.root.position.z = lerp(P.root.position.z, S.bz, Math.min(1, dt * 6));
      const age = F.since('ph', S.ph), g = pop(age / .9);
      P.stool.visible = ph === 1; P.stove.visible = ph === 2; P.kitchen.visible = ph === 3;
      P.stove.scale.setScalar(Math.max(.01, g)); P.kitchen.scale.setScalar(Math.max(.01, g));
      P.f.root.scale.setScalar([1.5, 1.4, 1.5][ph - 1]);
      P.f.root.position.y = down ? 0 : [.6, 2.5 * Math.min(1, g), 6.1 * Math.min(1, g)][ph - 1] + (mv ? Math.abs(Math.sin(t * 8)) * .2 : 0);
      P.f.root.position.z = down ? 2.3 : 0;
      walk(P.f, t, 0, down ? 1 : 0);
      if (!down) { P.f.arms[1].rotation.x = -1.2 + Math.sin(t * (mv ? 14 : 5)) * .6; P.f.arms[1].rotation.z = Math.cos(t * 5) * .4; }
      for (const big of [P.stove, P.kitchen]) { big.rotation.x = lerp(big.rotation.x, down ? -.28 : 0, Math.min(1, dt * 7)); big.rotation.z = down ? Math.sin(t * 14) * .06 : Math.sin(t * 2) * .03; }
      P.legs.forEach((l2, i) => l2.rotation.x = Math.sin(t * 7 + i * 1.6) * .35);
      P.pans.forEach((p, i) => { const s = i ? 1 : -1; p.rotation.z = s * (Math.sin(t * 3 + i * 2) * .25 + (mv === 'wave' ? Math.abs(Math.sin(S.mt * 4)) * 1.2 : .15)); p.rotation.y = mv === 'lane' ? -s * Math.min(1.4, S.mt * 2) : 0; });
      P.tools.forEach((p, i) => { const s = i ? 1 : -1; p.rotation.x = mv === 'lob' || mv === 'rain' ? -Math.abs(Math.sin(S.mt * 4 + i * 1.5)) * 1.9 : Math.sin(t * 2 + i * 3) * .2; p.rotation.z = s * (mv === 'wave' ? Math.sin(S.mt * 5) * .9 : Math.sin(t * 1.6) * .1); });
      if (ph === 3 && !down && Math.random() < dt * 9) F.emit(S.bx + 1.3, 8, S.bz - .6, ['#d8d8e0', '#ffffff'], { n: 2, speed: .5, up: 3, g: -1, life: 1.2, size: .35 });
      const live = !dead && F.b.intro <= 0;
      P.crates.forEach((c, i) => {
        const [x, z] = spotOf(S, i);
        c.position.x = lerp(c.position.x, x, Math.min(1, dt * 3)); c.position.z = lerp(c.position.z, z, Math.min(1, dt * 3));
        c.position.y = Math.abs(Math.sin(Math.min(Math.PI, F.since('fly' + i, S.fly === i + 1) * 9))) * (S.fly === i + 1 ? .8 : 0);
        c.scale.setScalar(dead ? Math.max(.01, 1 - dead / 3) : 1);
        P.rings[i].visible = live && S.st === 0; P.rings[i].position.set(x, .07, z); P.rings[i].scale.setScalar(1.6 + Math.sin(t * 4 + i) * .1);
      });
      P.flyer.visible = live && S.fly > 0;
      if (S.fly) {
        const [x, z] = spotOf(S, S.fly - 1), u = clamp(S.flyT / .75, 0, 1), top = [3, 4.6, 6.5][ph - 1];
        P.flyer.position.set(lerp(x, S.bx, u), lerp(1.4, top, u) + Math.sin(u * Math.PI) * 3, lerp(z, S.bz, u)); P.flyer.rotation.set(t * 9, t * 7, 0);
        P.bits.forEach((b2, i) => b2.visible = i === S.fly - 1);
        if (!F.host) S.flyT += dt;
        if (Math.random() < dt * 30) F.emit(P.flyer.position.x, P.flyer.position.y, P.flyer.position.z, [ING[S.fly - 1]], { n: 2, speed: 1, life: .4, size: .2 });
      }
      const tall = [4.6, 6.6, 10.4][ph - 1];
      P.dishes.forEach((d, i) => { const w = wanted(S), slot = i === S.dish ? 0 : i === S.dish2 && w.length > 1 ? 1 : -1; d.visible = live && S.st === 0 && slot >= 0 && S.got <= slot; d.position.set(S.bx + (w.length > 1 ? (slot ? 1.3 : -1.3) : 0), tall + Math.sin(t * 3 + i) * .15, S.bz); d.rotation.y = t * 1.5; d.scale.setScalar(slot === S.got ? 1.15 + (S.stT > limit(S) - 3 ? Math.sin(t * 20) * .2 : 0) : .7); });
      if (F.changed('got', S.got) && S.got > 0 && live) { F.tone(500, 1000, .2, 'triangle', .16); F.float(S.bx, tall, S.bz, 'YUCK!', '#fff27a'); burst(F, S.bx, 3, S.bz, [ING[wanted(S)[S.got - 1]] ?? '#ffffff', '#ffffff'], 30, 6); }
      if (F.changed('wrong', S.wrong) && live) { F.say('Chef Bubbo', 'WRONG! That makes it DELICIOUS. Catch!', '#ffb050'); F.tone(200, 80, .5, 'sawtooth', .16); }
      if (F.changed('served', S.served) && live) { F.say('Chef Bubbo', 'Too slow! Dinner is SERVED!', '#ffb050'); F.shake(.5); F.tone(700, 150, .7, 'square', .14); }
      if (F.changed('st', S.st) && S.st === 1 && live) { burst(F, S.bx, 3.5, S.bz, ['#ffb050', '#ffffff', '#ff5a3a'], 130, 11); F.shake(.8); F.say('Chef Bubbo', 'BLEURGH! You have RUINED it!', '#ffb050'); ctx.callout?.('RUINED! BONK THE CHEF!'); F.tone(160, 40, 1, 'sawtooth', .2); }
      if (dead) { P.f.root.position.set(0, Math.abs(Math.sin(dead * 5)) * 1.2, 2.3); P.f.root.rotation.y = dead * 8; for (const big of [P.stove, P.kitchen]) { big.rotation.z = Math.sin(dead * 30) * .1; big.scale.set(1 + dead * .12, Math.max(.01, 1 - dead / 2.2), 1 + dead * .12); } } else P.f.root.rotation.y = 0;
    }
    return small({
      pips: 12, name: 'Chef Bubbo', title: 'Today’s Special Is You', color: '#ffb050', map, build, play, draw, moves: dangers('#ff7a2a'),
      extra: ['dish', 'dish2', 'got', 'fly', 'flyT', 'round', 'wrong', 'served'], setup(F) { order(F); },
      onStage(F) { F.S.st = 0; order(F); },
      pipY: [6.2, 8.4, 12], hello: 'Sit DOWN! Today we are cooking GOBLIN.', bye: 'My soufflé... has... sunk...',
      won: ['SEND IT BACK!', 'The kitchen is closed'],
      stages: [['ON THE STOVE', 'Now every dish needs TWO spoilers, in order', 'Chef Bubbo', 'Turn up the HEAT!'], ['THE WHOLE KITCHEN', 'He is the oven, the fridge and the drawer', 'Chef Bubbo', 'If you want something done, BECOME THE KITCHEN!']],
      weak: F => F.S.st === 1 && F.S.stT > .4 && F.S.hits < 2 ? { x: F.S.bx, z: F.S.bz + 2.3, r: 1.5, height: 2.6 } : null,
      hud: F => F.S.st === 1 ? 'He is gagging! BONK!' : F.S.st === 2 ? 'Next course...' : 'Ruin the ' + wanted(F.S).map((d, i) => (i < F.S.got ? '✓ ' : '') + DISH[d][0] + (F.S.ph === 1 ? ' (try ' + DISH[d][1] + ')' : '')).join(' then ')
    });
  })();

  /* =====================================================================
     4. AUNTIE HUM, who wears her bees
     ===================================================================== */
  const hum = (() => {
    const POTS = [[-7.8, -6.2], [7.8, -6.2], [7.8, 6.2], [-7.8, 6.2]], N = 170;
    const map = () => arena({
      name: 'The Queen’s Porch', line: 'Nobody takes honey without asking Auntie.', sky: ['#6a8ad8', '#ffe8a0'], air: ['#fff0a0', '#ffffff'],
      abyss: { type: 'cloud', colors: ['#e8c060', '#ffe490', '#fff8d8'] }, palette: { top: '#e8a830', side: '#b87820', under: '#80501a', trim: '#fff0a0', pattern: 'stone' },
      art(a) {
        rim(a, 12.5, '#c88820', '#a86818', '#fff27a');
        const hex = (x, y, z, s, c) => { for (let k = 0; k < 3; k++) a.box(x, y, z, s, s * .34, s * .58, c, 'plain', 0, k * 1.047, 0); };
        for (let i = 0; i < 46; i++) { const t = Math.PI * (.55 + (i % 16) / 17), h = Math.floor(i / 16); hex(Math.sin(t) * (17 + h), h * 2.4 + (i % 2), Math.cos(t) * (17 + h), 3, i % 3 ? '#d89828' : '#f0c040'); if (i % 5 === 0) a.glow(Math.sin(t) * 16, h * 2.4 + .8, Math.cos(t) * 16, .8, .8, .8, '#fff0a0'); }
        for (let i = 0; i < 20; i++) hex(Math.sin(i * 2.4) * (i % 7 + 3), .01 + i * .0006, Math.cos(i * 2.4) * (i % 7 + 3), 1.6, i % 2 ? '#d89828' : '#f8c848');
        a.sparkle(0, 4, 0, 13, ['#fff27a', '#ffffff'], 3, .15);
      }
    });
    function build(F) {
      const P = F.P = {};
      P.root = group(F.root);
      const f = P.f = figure(P.root, { skin: '#a8d878', top: '#f8f0e0', leg: '#c8b890' });
      model(f.head, (b, l) => { b.box(0, .95, 0, 1.7, .12, 1.6, '#e8c870', 'wood'); b.box(0, 1.15, 0, .9, .3, .85, '#e8c870', 'wood'); b.box(0, 1.03, 0, .94, .1, .89, '#e83a6a', 'cloth'); for (let i = -3; i <= 3; i++) b.box(i * .2, .45, .62, .03, .9, .03, '#4a3a20'); });
      model(f.arms[1], (b, l) => { b.box(0, -.75, .25, .4, .5, .4, '#8a98a8', 'metal'); b.box(0, -.45, .42, .14, .14, .3, '#8a98a8', 'metal'); l.box(0, -.75, .47, .2, .2, .03, '#ffb02e'); });
      const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' }); F.own.push(mat);
      P.bees = new THREE.InstancedMesh(F.geo.box, mat, N); P.bees.frustumCulled = false; F.root.add(P.bees); P.d = new THREE.Object3D();
      const col = new THREE.Color();
      for (let i = 0; i < N; i++) P.bees.setColorAt(i, col.set(i % 5 === 0 ? '#3a2410' : i % 2 ? '#ffd23d' : '#ffb014'));
      const R = seeded(44);
      P.bee = Array.from({ length: N }, () => ({ x: 0, y: 2, z: -3, a: R() * TAU, b: R(), c: R(), k: R() }));
      P.pots = POTS.map(([x, z]) => {
        const g = group(F.root, x, 0, z);
        const whole = model(g, (b, l) => { blob(b, 0, .8, 0, .95, .8, .95, '#c87a3a', 'stone', 5); b.box(0, 1.62, 0, 1.2, .2, 1.2, '#a85a24', 'wood'); l.box(0, 1.76, 0, .9, .1, .9, '#ffc02a'); l.box(.55, 1.45, .55, .22, .5, .22, '#ffc02a'); l.box(0, .8, .96, .7, .4, .04, '#fff0c0'); });
        const spilt = model(g, (b, l) => { for (let k = 0; k < 7; k++) l.box(Math.sin(k * 2.2) * 1.1, .03 + k * .003, Math.cos(k * 2.2) * 1.1, 1.3, .05, 1.1, k % 2 ? '#ffc02a' : '#ffd85a', 'plain', 0, k); for (let k = 0; k < 5; k++) b.box(Math.sin(k * 1.3) * .6, .2, Math.cos(k * 1.3) * .6, .5, .15, .4, '#c87a3a', 'stone', .4, k); });
        const ring = F.cue('#ffd23d', 1.5);
        return { g, whole, spilt, ring };
      });
      P.ammo = ammo(F, 12, (b, l) => { for (let k = 0; k < 7; k++) { const x = Math.sin(k * 2) * .4, y = Math.cos(k * 3) * .3, z = Math.sin(k) * .4; l.box(x, y, z, .24, .2, .3, '#ffd23d'); l.box(x, y, z, .26, .22, .1, '#3a2410'); } });
    }
    const far = (S, i) => hyp(POTS[i][0] - S.bx, POTS[i][1] - S.bz) > (S.t - S.lp > 40 ? 4 : 7.5);
    function play(F, dt, ph) {
      const S = F.S;
      for (let i = 0; i < 4; i++) S['p' + i] = Math.max(0, S['p' + i] - dt);
      if (S.st === 0) {
        if (S.lure && (S.lureT += dt) > 7) S.lure = 0;
        const near = F.nearest(S.bx, S.bz);
        if (near) {                                       // she keeps away, but never leaves the middle
          const d = hyp(S.bx - near.x, S.bz - near.z) || 1;
          glide(S, clamp(S.bx + (S.bx - near.x) / d * 2 - S.bx * .4, -5, 5), clamp(S.bz + (S.bz - near.z) / d * 2 - S.bz * .4, -5, 5), ph === 1 ? 1.2 : 1.8, dt);
        }
        for (let i = 0; i < 4; i++) {
          if (S['p' + i] > 0 || !F.struck(POTS[i][0], 0, POTS[i][1], 1, 1.8).length) continue;
          S['p' + i] = 10; S.burst++;
          if (!far(S, i)) { S.meh++; continue; }
          if (ph === 3 && (!S.lure || S.lure === i + 1)) { S.lure = i + 1; S.lureT = 0; continue; }
          S.lure2 = ph === 3 ? S.lure : 0; S.lure = i + 1; S.st = 1; S.stT = 0; S.hits = 0; S.mv = 0;
          break;
        }
        // walking into the swarm stings
        F.touch('sting' + Math.floor(S.t / .8), q => hyp(q.x - S.bx, q.z - S.bz) < [1.7, 2.3, 2.7][ph - 1], { dmg: 7, from: [S.bx, S.bz], knock: 12 });
        attack(F, dt, [['lob', 'lane', 'lob'], ['lane', 'lob', 'wave'], ['lane', 'rain', 'wave', 'lob']], [1.1, .6, .35]);
      } else if (S.st === 1) {
        glide(S, S.bx * .5, S.bz * .5, .8, dt);
        attack(F, dt, [['lob'], ['lob'], ['lob']], [3, 2.2, 1.8]);
        bonk(F, 2, 6);
      } else if (S.stT > 1.4) { S.st = 0; S.stT = 0; S.lure = 0; S.lure2 = 0; }
    }
    // where bee i belongs in each shape the swarm takes
    function shape(ph, i, b, t, mv, mt) {
      if (ph === 1) {                                     // a great big fist
        const punch = mv === 'lob' || mv === 'lane' ? Math.max(0, Math.sin(mt * 5)) * 1.6 : 0;
        if (i < 110) return [Math.sin(b.a) * 1.3 * Math.sqrt(b.k), 4.2 + (b.b - .5) * 1.8, .2 + Math.cos(b.a) * .9 * Math.sqrt(b.k) + punch];
        const f = (i - 110) % 4; return [-.95 + f * .64 + (b.a % 1) * .2 - .1, 5.1 + b.c * .45, .7 + b.b * .5 + punch];
      }
      if (ph === 2) {                                     // a serpent coiling round her
        const u = i / N, a = u * TAU * 1.7 + t * 2.2, r = 2.6 - u * .5, w = i < 24 ? .8 : .3 * (1 - u) + .1;
        return [Math.sin(a) * r + Math.sin(b.a) * w, .8 + u * 3.6 + Math.sin(a * 2) * .3 + (i < 24 ? 1.2 + (mv ? Math.sin(mt * 6) : 0) : 0) + Math.cos(b.a) * w * .7, Math.cos(a) * r + Math.sin(b.a * 2) * w];
      }
      // a goblin as tall as a house, with her in its tummy
      const jit = v => (v - .5) * .5, swing = mv ? Math.sin(mt * 5) : Math.sin(t * 2) * .3;
      if (i < 45) return [Math.sin(b.a) * 1.4 * Math.sqrt(b.k), 7.2 + Math.cos(b.a) * 1.1 * Math.sqrt(b.k), jit(b.b) * 2];
      if (i < 57) { const s = i % 2 ? 1 : -1; return [s * (.55 + jit(b.b) * .4), 7.4 + jit(b.c) * .4, 1.2]; }
      if (i < 77) { const s = i % 2 ? 1 : -1, u = b.k; return [s * (1.4 + u * 1.3), 7.4 + u * .9, jit(b.b)]; }
      if (i < 107) { const a = b.a; return [Math.sin(a) * 1.9, 3 + b.b * 2.8, Math.cos(a) * 1.3]; }
      if (i < 147) { const s = i % 2 ? 1 : -1, u = b.k; return [s * (1.8 + u * 2.6) + jit(b.b), 5.6 - u * 1.6 + u * u * swing * 2.4 * s + jit(b.c), u * swing * 2 + jit(b.a % 1)]; }
      const s = i % 2 ? 1 : -1; return [s * 1.1 + jit(b.b), b.k * 3, jit(b.c)];
    }
    function draw(F, dt, ph) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), dead = F.dead, lured = S.st === 1;
      const px = P.root.position.x, pz = P.root.position.z, moving = hyp(S.bx - px, S.bz - pz) > .03;
      P.root.position.x = lerp(px, S.bx, Math.min(1, dt * 8)); P.root.position.z = lerp(pz, S.bz, Math.min(1, dt * 8));
      if (moving) P.face = angle(S.bx - px, S.bz - pz);
      P.root.rotation.y = P.face ?? 0;
      walk(P.f, t, moving ? 1 : 0, lured ? 1 : 0);
      P.f.root.scale.setScalar(dead ? Math.max(.01, 1.3 - Math.max(0, dead - 1.8)) : 1.3);
      const up = ph === 3 && !lured && !dead ? Math.min(1, F.since('ph', S.ph) / 1.2) * 3 : 0;
      P.f.root.position.y = lerp(P.f.root.position.y, up, Math.min(1, dt * 4));
      const d = P.d, pots = [S.lure, S.lure2].filter(Boolean);
      P.bee.forEach((b, i) => {
        let x, y, z;
        if (dead) { const u = dead * (3 + b.k * 5); x = S.bx + Math.sin(b.a) * u; y = 2 + b.b * u * 1.2; z = S.bz + Math.cos(b.a) * u; }
        else if (lured && pots.length) { const [ox, oz] = POTS[pots[i % pots.length] - 1], a = b.a + t * (2 + b.k * 3); x = ox + Math.sin(a) * b.c * 1.8; y = .5 + b.b * 2.2; z = oz + Math.cos(a) * b.c * 1.8; }
        else {
          const [a2, b2, c2] = shape(ph, i, b, t, mv, S.mt), turn = P.turn ?? 0;
          x = P.root.position.x + a2 * Math.cos(turn) + c2 * Math.sin(turn); y = b2; z = P.root.position.z - a2 * Math.sin(turn) + c2 * Math.cos(turn);
          if (S.lure && ph === 3 && i % 2) { const [ox, oz] = POTS[S.lure - 1], a = b.a + t * 4; x = ox + Math.sin(a) * b.c * 1.6; y = .5 + b.b * 2; z = oz + Math.cos(a) * b.c * 1.6; }
        }
        const k = Math.min(1, dt * (3 + b.k * 4));
        b.x = lerp(b.x, x, k); b.y = lerp(b.y, y, k); b.z = lerp(b.z, z, k);
        d.position.set(b.x + Math.sin(t * 17 + b.a * 7) * .09, b.y + Math.cos(t * 21 + b.a * 5) * .09, b.z + Math.sin(t * 13 + b.a) * .09);
        d.rotation.set(0, b.a + t * 3, Math.sin(t * 30 + i) * .3); const s = .2 + b.c * .12; d.scale.set(s, s * .8, s * 1.4); d.updateMatrix(); P.bees.setMatrixAt(i, d.matrix);
      });
      P.bees.instanceMatrix.needsUpdate = true;
      const me = F.me(); P.turn = me ? clamp(angle(me.x - S.bx, me.z - S.bz), -.8, .8) : 0;
      P.pots.forEach((p, i) => {
        const full = S['p' + i] <= 0;
        p.whole.visible = full; p.spilt.visible = !full;
        const good = full && S.st === 0 && !dead && F.b.intro <= 0;
        p.ring.visible = good; p.ring.position.set(POTS[i][0], .07, POTS[i][1]);
        p.ring.scale.setScalar(far(S, i) ? 1.6 + Math.sin(t * 6) * .15 : 1); p.ring.userData.rim.material.color.set(far(S, i) ? '#ffe23a' : '#7a6a5a');
        if (F.changed('pot' + i, full)) { burst(F, POTS[i][0], 1, POTS[i][1], full ? ['#ffffff', '#ffd23d'] : ['#ffc02a', '#fff0a0'], full ? 12 : 60, 7); F.tone(full ? 500 : 250, full ? 900 : 60, .3, 'square', .1); }
      });
      if (F.changed('meh', S.meh) && !dead) F.say('Auntie Hum', 'That pot is right beside me, petal. They stay.', '#ffd23d');
      if (F.changed('lure', S.lure) && S.lure && S.st === 0 && ph === 3) { F.say('Auntie Hum', 'Half of you, COME BACK!', '#ffd23d'); ctx.callout?.('ONE MORE POT!'); }
      if (F.changed('st', S.st) && !dead) {
        if (S.st === 1) { F.say('Auntie Hum', 'My babies! Come back, it is only HONEY!', '#ffd23d'); ctx.callout?.('SHE IS BARE! BONK!'); F.tone(300, 900, .8, 'sawtooth', .12); F.shake(.4); }
        if (S.st === 2) { F.tone(120, 500, 1, 'sawtooth', .14); burst(F, S.bx, 2, S.bz, ['#ffd23d', '#3a2410'], 70, 9); }
      }
    }
    return small({
      pips: 12, name: 'Auntie Hum', title: 'A Hundred Thousand Nephews', color: '#ffd23d', radius: 1, map, build, play, draw, moves: dangers('#ffb014'),
      extra: ['p0', 'p1', 'p2', 'p3', 'lure', 'lureT', 'lure2', 'burst', 'meh'],
      pipY: [7, 7.2, 10.4], cam: { dist: 15.5, pitch: .58, lift: 3.6 }, hello: 'Shoes off my porch, petal! Girls, show them the door.', bye: 'Oh, very well... take a jar... take TWO.',
      won: ['SWEET!', 'The bees have voted for lunch'],
      stages: [['THE SERPENT', 'She runs faster: lure them far away', 'Auntie Hum', 'Girls! Be a SNAKE for Auntie!'], ['THE BIG NEPHEW', 'Burst TWO far pots to pull him apart', 'Auntie Hum', 'Everybody! Family photo!']],
      weak: F => F.S.st === 1 && F.S.stT > .7 && F.S.hits < 2 ? { x: F.S.bx, z: F.S.bz, r: 1.2, height: 2.4 } : null,
      hud: F => F.S.st === 1 ? 'The bees are busy! BONK HER!' : F.S.st === 2 ? 'Buzzing back!' : F.S.ph === 3 ? (F.S.lure ? 'One more far pot, quick!' : 'Burst TWO pots far from her') : 'Burst a honey pot FAR from her'
    });
  })();

  /* =====================================================================
     5. WICK, a small boy with a very large shadow
     ===================================================================== */
  const wick = (() => {
    const LAMPS = [[-9.4, -3.4], [9.4, -3.4], [0, 9.6]], need = S => Math.max(1, S.ph - (S.t - S.lp > 45 ? 1 : 0));
    const home = i => angle(-LAMPS[i][0], -LAMPS[i][1] - 1);
    const sweep = (S, i) => home(i) + Math.sin(S.t * (.62 + S.ph * .1 + i * .07) + i * 2.1) * .62;
    const aim = (S, i) => S['h' + i] > 0 ? S['f' + i] : sweep(S, i);
    const lit = (S, i) => {
      if (!(S['h' + i] > 0)) return false;
      const a = aim(S, i), dx = S.bx - LAMPS[i][0], dz = S.bz - LAMPS[i][1];
      return dx * Math.sin(a) + dz * Math.cos(a) > 0 && Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < 1.7;
    };
    const count = S => [0, 1, 2].filter(i => lit(S, i)).length;
    const map = () => arena({
      name: 'The Last Roof', line: 'He is scared of the dark, so he brought a bigger one.', sky: ['#07061c', '#3a2a68'], sun: '#8a90ff', light: [.55, .55, .85], air: ['#8a7aff', '#ffc870'],
      abyss: { type: 'dark', colors: ['#06051a', '#141040', '#ffd070'] }, palette: { top: '#4a4472', side: '#322e54', under: '#1e1c38', trim: '#8a80c8', pattern: 'stone' },
      art(a) {
        rim(a, 12.5, '#3a3460', '#2a2648', '#ffd070');
        const R = seeded(61);
        for (let i = 0; i < 22; i++) { const t = Math.PI * (.5 + i / 22), x = Math.sin(t) * (19 + R() * 7), z = Math.cos(t) * (19 + R() * 7), h = 4 + R() * 9; a.box(x, h / 2 - 7, z, 3, h, 3, '#1c1838', 'brick'); a.box(x, h - 6.6, z, 3.6, .8, 3.6, '#342c5a', 'roof'); a.glow(x, h - 9, z + 1.55, .7, .9, .1, R() > .4 ? '#ffd070' : '#4a4478'); }
        for (let i = 0; i < 4; i++) a.box(-9 + i * 6, .6, -12.2, .9, 2.4, .9, '#5a4a6a', 'brick');
        a.sparkle(0, 9, -8, 13, ['#ffffff', '#a0a8ff'], 3, .05);
      }
    });
    function build(F) {
      const P = F.P = {};
      P.root = group(F.root);
      const f = P.f = figure(P.root, { skin: '#c8d890', top: '#3a5ab8', leg: '#5a4030' });
      model(f.head, b => { b.box(0, .95, -.05, 1.08, .3, .96, '#a83a3a', 'cloth'); b.box(0, 1.2, -.3, .6, .35, .5, '#a83a3a', 'cloth', -.5); b.box(0, 1.25, -.68, .26, .26, .26, '#ffffff', 'fur'); });
      model(f.arms[0], (b, l) => { b.box(0, -.7, .3, .16, .55, .16, '#f8f0d0'); l.box(0, -.28, .3, .16, .3, .16, '#ffb02e'); l.box(0, -.06, .3, .09, .16, .09, '#fff0a0'); });
      const black = new THREE.MeshBasicMaterial({ color: '#0a0616', transparent: true, opacity: .93, depthWrite: true }); F.own.push(black); P.black = black;
      const eyeM = F.soft('#ff5ad0', .95, false);
      const part = (parent, x, y, z, w, h, d, rz = 0) => { const m = F.mesh(parent, F.geo.box, black, x, y, z); m.scale.set(w, h, d); m.rotation.z = rz; return m; };
      P.shadow = group(F.root);
      // a violet glow behind it, so the dark shape reads against the dark
      F.mesh(P.shadow, F.geo.disc, F.soft('#9a3ae8', .34), 0, 3.6, -2.4).scale.set(4.4, 4.8, 1);
      // a clawed hand; a wolf; a crowned giant
      const hand = P.hand = group(P.shadow); part(hand, 0, 2.4, -.6, 2.6, 2.2, .7); part(hand, 0, .8, -.6, 1.2, 1.8, .6);
      P.fingers = [-1.1, -.37, .37, 1.1].map((x, i) => { const g = group(hand, x, 3.4, -.6); part(g, 0, .8, 0, .5, 1.6, .5); part(g, 0, 2, .25, .34, 1, .34).rotation.x = .5; return g; });
      part(hand, -1.9, 2.3, -.6, 1.6, .55, .5, -.6); for (const s of [-1, 1]) F.mesh(hand, F.geo.box, eyeM, s * .55, 2.6, -.2).scale.set(.5, .2, .1);
      const wolf = P.wolf = group(P.shadow);
      part(wolf, 0, 2.6, -1.4, 2.6, 2, 3); part(wolf, 0, 4, .1, 2.2, 1.8, 1.6); part(wolf, 0, 4.3, 1.2, 1.1, .7, 1.2); for (const s of [-1, 1]) { part(wolf, s * .8, 5.4, -.1, .5, 1.3, .4, -s * .2); part(wolf, s * 1.1, 1, -.4, .6, 2, .6); part(wolf, s * 1.1, 1, -2.4, .6, 2, .6); F.mesh(wolf, F.geo.box, eyeM, s * .55, 4.45, .93).scale.set(.5, .24, .1); }
      P.jaw = group(wolf, 0, 3.75, .7); part(P.jaw, 0, -.15, .55, 1, .35, 1.3); P.tail = group(wolf, 0, 3.2, -2.9); part(P.tail, 0, .7, -.5, .6, 1.9, .6).rotation.x = -.7;
      const king = P.king = group(P.shadow);
      part(king, 0, 4.2, -1, 3.4, 3.2, 1); part(king, 0, 6.9, -1, 2.4, 2, 1); for (const s of [-1, 1]) { part(king, s * 1, 1.4, -1, .9, 2.8, .8); F.mesh(king, F.geo.box, eyeM, s * .6, 7.1, -.4).scale.set(.6, .34, .1); } for (let k = -2; k <= 2; k++) part(king, k * .55, 8.4 + (k % 2 ? 0 : .35), -1, .28, 1.2, .4, -k * .1);
      F.mesh(king, F.geo.box, eyeM, 0, 6.3, -.45).scale.set(1.4, .16, .1);
      P.arms = [-1, 1].map(s => { const g = group(king, s * 2, 5.4, -.8); part(g, s * .9, -.7, 0, .8, 2.4, .8, s * .7); part(g, s * 1.9, -2.2, .2, 1.4, 1.2, 1.2); for (let k = -1; k <= 1; k++) part(g, s * 1.9 + k * .45, -3.1, .4, .25, .9, .25); return g; });
      const beam = F.soft('#fff0b0', .22), hot = F.soft('#ffffff', .5);
      P.lamps = LAMPS.map(([x, z]) => {
        const g = group(F.root, x, 0, z);
        model(g, (b, l) => { b.box(0, .4, 0, 1.5, .8, 1.5, '#6a5a80', 'stone'); b.box(0, 1.1, 0, .5, .8, .5, '#8a7aa0', 'metal'); });
        const head = group(g, 0, 1.9, 0);
        model(head, (b, l) => { b.box(0, 0, -.2, 1, .9, .7, '#c89a48', 'metal'); l.box(0, 0, .2, .7, .65, .1, '#fff4c0'); b.box(0, .6, -.2, .6, .25, .5, '#8a6a30', 'metal'); });
        const soft = F.mesh(head, F.geo.box, beam, 0, -.4, 9); soft.scale.set(1.3, .5, 18);
        const core = F.mesh(head, F.geo.box, hot, 0, -.4, 9); core.scale.set(.22, .2, 18);
        const ring = F.cue('#ffe890', 1.5);
        return { g, head, soft, core, ring };
      });
      P.ammo = ammo(F, 14, (b, l) => { b.box(0, 0, 0, .55, .55, .55, '#0a0616', 'plain', .7, .7); l.box(0, 0, .34, .24, .1, .04, '#ff5ad0'); });
    }
    function play(F, dt, ph) {
      const S = F.S;
      for (let i = 0; i < 3; i++) S['h' + i] = Math.max(0, S['h' + i] - dt);
      F.lampCool ??= [0, 0, 0];
      for (let i = 0; i < 3; i++) {
        F.lampCool[i] -= dt;
        if (S.st !== 0 || F.lampCool[i] > 0 || !F.struck(LAMPS[i][0], 0, LAMPS[i][1], 1, 1.8).length) continue;
        F.lampCool[i] = .8;
        if (S['h' + i] > 0) S['h' + i] = 0; else { S['f' + i] = r2(sweep(S, i)); S['h' + i] = 12; }
      }
      if (S.st === 0) {
        const n = count(S);
        if (n >= need(S)) { S.st = 1; S.stT = 0; S.hits = 0; S.mv = 0; return; }
        if (!n) { const k = Math.floor(S.t / 6.5); glide(S, Math.sin(k * 2.4) * 3.2, -1.5 + Math.cos(k * 3.1) * 2.4, 1 + ph * .25, dt); }      // any light pins it
        attack(F, dt, [['lane', 'lob'], ['lane', 'lob', 'wave'], ['lane', 'rain', 'wave', 'lob']], [1.1, .7, .45]);
      } else if (S.st === 1) bonk(F, 2, 5.5);
      else if (S.stT > 1.5) { S.st = 0; S.stT = 0; S.h0 = S.h1 = S.h2 = 0; }
    }
    function draw(F, dt, ph) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), dead = F.dead, caught = S.st === 1, n = count(S);
      P.root.position.x = lerp(P.root.position.x, S.bx, Math.min(1, dt * 6)); P.root.position.z = lerp(P.root.position.z, S.bz, Math.min(1, dt * 6));
      P.shadow.position.set(P.root.position.x, 0, P.root.position.z - 1);
      const me = F.me(), face = me ? clamp(angle(me.x - S.bx, me.z - S.bz), -.9, .9) : 0;
      P.root.rotation.y = face; P.shadow.rotation.y = face * .6;
      walk(P.f, t, 0, caught ? 1 : 0); P.f.root.scale.setScalar(dead ? 1.3 + Math.min(.3, dead) : 1.3);
      const age = F.since('ph', S.ph), g = pop(age / .9), back = S.st === 2 ? pop(S.stT / 1.2) : 1;
      const size = dead ? Math.max(0, 1 - dead / 1.6) : caught ? Math.max(0, 1 - S.stT / .5) : g * back * (1 - n * .08);
      P.hand.visible = ph === 1; P.wolf.visible = ph === 2; P.king.visible = ph === 3;
      P.shadow.visible = size > .02; P.shadow.scale.set(size * (1 + Math.sin(t * 3) * .04), size * (1 - Math.sin(t * 3) * .04) * (caught ? Math.max(.05, size) : 1), size);
      P.shadow.position.x += n && !caught ? Math.sin(t * 40) * .12 * n : 0;
      P.black.opacity = .93 - n * .2;
      P.fingers.forEach((q, i) => { q.rotation.x = mv ? .3 + Math.sin(S.mt * 7 - i * .7) * .7 : Math.sin(t * 2 + i) * .2; q.rotation.z = (i - 1.5) * -.12; });
      P.hand.rotation.x = mv === 'wave' ? Math.max(0, Math.sin(S.mt * 4)) * .8 : 0;
      P.jaw.rotation.x = mv ? .3 + Math.abs(Math.sin(S.mt * 6)) * .5 : .1; P.tail.rotation.y = Math.sin(t * 5) * .5; P.wolf.position.z = mv === 'lane' ? Math.max(0, Math.sin(S.mt * 3.5)) * 1.6 : 0;
      P.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.x = mv === 'lob' || mv === 'rain' ? -Math.abs(Math.sin(S.mt * 4 + i)) * 2.2 : Math.sin(t * 1.7 + i) * .15; a.rotation.z = s * (mv === 'wave' ? Math.abs(Math.sin(S.mt * 4)) * 1.1 : Math.sin(t * 1.3) * .08); });
      const live = !dead && F.b.intro <= 0;
      P.lamps.forEach((l2, i) => {
        const frozen = S['h' + i] > 0, good = lit(S, i);
        l2.head.rotation.y = aim(S, i);
        l2.soft.visible = l2.core.visible = live && S.st === 0 || dead > 0;
        l2.core.visible = l2.core.visible && frozen;
        l2.soft.scale.set(frozen ? 2.2 + Math.sin(t * 9) * .1 : 1, .5, 18);
        l2.ring.visible = live && S.st === 0; l2.ring.position.set(LAMPS[i][0], .07, LAMPS[i][1]); l2.ring.scale.setScalar(frozen ? 1.5 * Math.min(1, S['h' + i] / 12) + .2 : 1.6 + Math.sin(t * 4 + i) * .1);
        if (F.changed('lamp' + i, frozen) && live) { F.tone(frozen ? 700 : 500, frozen ? 1400 : 250, .2, 'triangle', .14); burst(F, LAMPS[i][0], 2, LAMPS[i][1], ['#fff0b0', '#ffffff'], 14, 4); if (frozen && good) F.float(S.bx, 5, S.bz, 'CAUGHT!', '#fff27a'); }
        if (good && live && Math.random() < dt * 18) F.emit(S.bx + rand(-1, 1), rand(1, 5), S.bz - 1, ['#fff0b0', '#ff5ad0'], { n: 2, speed: 2, up: 3, g: -1, life: .6, size: .2 });
      });
      if (F.changed('st', S.st) && !dead) {
        if (S.st === 1) { F.say('Wick', 'No no no, it has GONE! Don’t look at me!', '#c8a0ff'); ctx.callout?.('NO SHADOW! BONK!'); F.shake(.6); burst(F, S.bx, 3, S.bz, ['#2a1a48', '#ff5ad0', '#fff0b0'], 110, 10); F.tone(900, 80, .9, 'sawtooth', .16); }
        if (S.st === 2) { F.tone(60, 240, 1.4, 'sawtooth', .18); F.say('Wick', 'Come back! Come back BIGGER!', '#c8a0ff'); }
      }
    }
    return small({
      pips: 9, name: 'Wick', title: 'And the Thing Behind Him', color: '#c060ff', radius: 1.1, map, build, play, draw, moves: dangers('#b04aff'),
      extra: ['h0', 'h1', 'h2', 'f0', 'f1', 'f2'],
      pipY: [8, 8.4, 11.4], cam: { dist: 16, pitch: .6, lift: 3.4 }, hello: 'Stay back! My shadow bites. He is VERY loyal.', bye: 'Oh. It is... quite nice... with the lights on.',
      won: ['LIGHTS ON!', 'It was only ever a small shadow'],
      stages: [['THE SHADOW WOLF', 'Now freeze TWO beams on it', 'Wick', 'Good boy! Bigger boy! WOLF boy!'], ['THE SHADOW KING', 'Three beams. All at once', 'Wick', 'Crown him! He is king of the whole night!']],
      weak: F => F.S.st === 1 && F.S.stT > .5 && F.S.hits < 2 ? { x: F.S.bx, z: F.S.bz, r: 1.2, height: 2.4 } : null,
      hud: F => F.S.st === 1 ? 'He is all alone! BONK!' : F.S.st === 2 ? 'The dark is coming back...' : 'Whack lanterns: FREEZE beams on the shadow ' + count(F.S) + '/' + need(F.S)
    });
  })();

  /* =====================================================================
     6. JOLLY JACK, in one of these boxes
     ===================================================================== */
  const jack = (() => {
    const BOXES = [3, 4, 5], SWAPS = [5, 7, 9], PACE = [.72, .56, .44], HIDE = 1.7;
    const C = ['#e83a5a', '#3a7ae8', '#ffb02e', '#3ac870', '#a050d8'];
    const slot = (n, i) => { const t = (i / (n - 1) - .5) * 2; return [t * (n === 3 ? 5.5 : n === 4 ? 7 : 8.2), -1 + Math.abs(t) * Math.abs(t) * 3.2]; };
    // every device works out the same shuffle from the round number
    function shuffle(S) {
      const n = BOXES[S.ph - 1], R = seeded(S.round * 97 + 11), start = Math.floor(R() * n), swaps = [];
      let last = -1;
      for (let k = 0; k < SWAPS[S.ph - 1]; k++) { let a = Math.floor(R() * n); if (a === last) a = (a + 1) % n; const b = (a + 1 + Math.floor(R() * (n - 1))) % n; swaps.push([a, b]); last = a; }
      return { n, start, swaps };
    }
    // box i is the box that began in slot i
    function places(S, done) {
      const { n, start, swaps } = shuffle(S), where = Array.from({ length: n }, (_, i) => i), pos = where.map(i => slot(n, i));
      const u = done ? 1e9 : S.st === 0 ? 0 : (S.stT) / PACE[S.ph - 1];
      swaps.forEach(([a, b], k) => {
        if (u <= k) return;
        const i = where.indexOf(a), j = where.indexOf(b), f = ease(Math.min(1, u - k));
        if (f < 1) { const p = slot(n, a), q = slot(n, b), arc = Math.sin(f * Math.PI) * 1.7; pos[i] = [lerp(p[0], q[0], f), lerp(p[1], q[1], f) + arc]; pos[j] = [lerp(q[0], p[0], f), lerp(q[1], p[1], f) - arc]; }
        else { pos[i] = slot(n, b); pos[j] = slot(n, a); }
        where[i] = b; where[j] = a;
      });
      return { n, pos, box: start };
    }
    const map = () => arena({
      name: 'The Lid of the Toybox', line: 'Somebody wound him too far.', sky: ['#3a2a78', '#ff9ac0'], air: ['#ffc8e0', '#a0e0ff'],
      abyss: { type: 'stars', colors: ['#1c1048', '#4a2a78', '#ffe0f0'] }, palette: { top: '#4a9ad0', side: '#3a6ab0', under: '#2a3a78', trim: '#ffd23d', pattern: 'wood' },
      art(a) {
        rim(a, 12.5, '#e83a5a', '#ffd23d', '#ffffff');
        const R = seeded(23);
        for (let i = 0; i < 26; i++) { const t = Math.PI * (.55 + (i % 13) / 14), h = Math.floor(i / 13), x = Math.sin(t) * (17 + h * 2), z = Math.cos(t) * (17 + h * 2), s = 2 + R() * 1.6; a.box(x, h * 3 + R() * 1.5 - 1, z, s, s, s, C[i % 5], 'wood', 0, R(), 0); a.glow(x, h * 3 + .2, z + s * .55, s * .35, s * .35, .06, '#ffffff'); }
        for (let i = 0; i < 16; i++) a.box(Math.sin(i) * 8, .012 + i * .0005, Math.cos(i * 1.7) * 7, 1.6, .02, 1.6, C[i % 5], 'wood', 0, i);
        a.sparkle(0, 6, -4, 12, ['#ffffff', '#ffd23d'], 3, .1);
      }
    });
    function jester(F, parent) {
      const f = figure(parent, { skin: '#d8f0a0', top: '#e83a5a', leg: '#3a7ae8' });
      model(f.head, (b, l) => {
        for (const [s, c] of [[-1, '#3a7ae8'], [1, '#ffb02e'], [0, '#3ac870']]) { b.box(s * .45, 1 + (s ? 0 : .2), 0, .4, .5, .4, c, 'cloth', 0, 0, -s * .5); b.box(s * .75, 1.2 + (s ? 0 : .35), 0, .26, .4, .26, c, 'cloth', 0, 0, -s * 1); l.box(s * .95, 1.15 + (s ? 0 : .65), 0, .24, .24, .24, '#ffd23d'); }
        l.box(0, .34, .57, .22, .22, .12, '#ff2a3a'); l.box(0, .16, .44, .66, .14, .03, '#ffffff');
        for (let k = -4; k <= 4; k++) b.box(k * .13, -.02, .42, .15, .2, .15, k % 2 ? '#ffffff' : '#a050d8', 'cloth', 0, 0, k * .12);
      });
      return f;
    }
    function build(F) {
      const P = F.P = {};
      P.boxes = [0, 1, 2, 3, 4].map(i => {
        const g = group(F.root);
        const body = group(g);
        model(body, (b, l) => { b.box(0, .9, 0, 1.9, 1.8, 1.9, C[i], 'wood'); for (const y of [.08, 1.72]) b.box(0, y, 0, 2.02, .16, 2.02, '#ffd23d', 'metal'); l.box(0, .9, .97, .8, .8, .03, '#ffffff', 'plain', 0, 0, .785); l.box(0, .9, .99, .36, .36, .03, C[(i + 2) % 5]); b.box(1.1, .9, 0, .3, .14, .14, '#c0c8d8', 'metal'); b.box(1.25, 1.1, 0, .12, .5, .12, '#c0c8d8', 'metal'); });
        const lid = group(body, 0, 1.82, -.95); model(lid, b => { b.box(0, .12, .95, 2.04, .24, 2.04, C[(i + 1) % 5], 'wood'); b.box(0, .3, .95, .5, .2, .5, '#ffd23d', 'metal'); });
        const legs = [-.6, .6].map(x => { const q = group(g, x, .1, 0); model(q, b => { b.box(0, -.35, 0, .26, .7, .26, '#2a1a40'); b.box(0, -.7, .15, .4, .2, .55, C[(i + 3) % 5], 'cloth'); }); q.visible = false; return q; });
        const ring = F.cue('#fff27a', 1.5);
        return { g, body, lid, legs, ring };
      });
      P.pop = group(F.root);
      P.spring = Array.from({ length: 14 }, (_, k) => model(P.pop, b => { b.box(0, 0, 0, 1.1, .14, 1.1, k % 2 ? '#c0c8d8' : '#e8f0ff', 'metal', 0, k * .5); }));
      P.head = group(P.pop); P.f = jester(F, P.head); P.f.legs.forEach(q => q.visible = false);
      P.gloves = [-1, 1].map(s => { const g = group(P.pop); model(g, b => { blob(b, 0, 0, 0, .75, .65, .75, '#ff2a4a', 'cloth', 5); b.box(-s * .7, 0, 0, .5, .7, .7, '#ffffff', 'cloth'); }); return g; });
      P.ammo = ammo(F, 14, (b, l) => { blob(b, 0, 0, 0, .5, .45, .5, '#ff2a4a', 'cloth', 4); l.box(0, .46, 0, .14, .14, .14, '#ffd23d'); for (let k = 0; k < 3; k++) b.box(0, -.45 - k * .14, 0, .5 - k * .08, .07, .5 - k * .08, '#c0c8d8', 'metal', 0, k); });
    }
    function round(F) { const S = F.S; S.round++; S.st = 0; S.stT = 0; S.miss = 0; S.open = 0; }
    function play(F, dt, ph) {
      const S = F.S, pace = PACE[ph - 1], end = SWAPS[ph - 1] * pace + .35;
      if (S.st === 0) {
        if (S.stT > HIDE) { S.st = 1; S.stT = 0; S.gap = 9; }
      } else if (S.st === 1) {                              // shuffling: keep an eye on him while his springs fly
        S.gap = Math.min(S.gap, 9);
        attack(F, dt, [['lob'], ['lob', 'lane'], ['lane', 'lob']], [8.5, 1.4, 1]);
        if (S.stT > end) { S.st = 2; S.stT = 0; }
      } else if (S.st === 2) {
        const { n, pos, box } = places(S, true);
        S.bx = r1(pos[box][0]); S.bz = r1(pos[box][1]);
        for (let i = 0; i < n; i++) {
          if (F.cool > 0 || S.open & 1 << i || !F.struck(pos[i][0], 0, pos[i][1], 1.1, 1.6).length) continue;
          F.cool = .9;
          if (i === box) { S.st = 3; S.stT = 0; S.hits = 0; S.mv = 0; }
          else { S.open |= 1 << i; S.miss++; S.wrong++; F.warn({ x: r1(pos[i][0]), z: r1(pos[i][1]), r: 2.8, time: .8, color: '#ff2a4a', fx: 'boom', dmg: 18, knock: 14 }); }
          break;
        }
        if (S.st === 2 && (S.stT > 9 || S.miss >= 3)) { const p = F.alive()[0]; S.late++; F.start('rain', { ax: r1(p?.x ?? 0), az: r1(p?.z ?? 5) }); round(F); S.gap = -2; }
        attack(F, dt, [['wave'], ['wave', 'lob'], ['wave', 'rain', 'lob']], [3.6, 2.6, 2]);
      } else if (S.st === 3) {
        attack(F, dt, [['lob'], ['lane'], ['lane', 'lob']], [3.5, 2.4, 1.8]);
        if (F.hits && F.cool <= 0 && S.hits < 2) { F.pip(1); S.hits++; S.lp = S.t; F.cool = .75; }
        if ((S.hits >= 2 || S.stT > 5) && S.pips > 0) round(F);
      }
    }
    function draw(F, dt, ph) {
      const S = F.S, P = F.P, t = S.t, dead = F.dead, { n, pos, box } = places(S, S.st > 1), live = !dead && F.b.intro <= 0;
      const hx = pos[box][0], hz = pos[box][1], age = F.since('ph', S.ph);
      P.boxes.forEach((q, i) => {
        q.g.visible = i < n;
        q.ring.visible = i < n && live && S.st === 2 && !(S.open & 1 << i);
        if (i >= n) return;
        const [x, z] = pos[i], hop = S.st === 1 && ph > 1 ? Math.abs(Math.sin(t * 16 + i)) * .35 + .75 : 0;
        q.g.position.set(x, hop + (age < 1 && ph > 1 ? Math.sin(age * Math.PI) * 2 : 0), z);
        q.legs.forEach((l2, k) => { l2.visible = hop > 0; l2.rotation.x = Math.sin(t * 16 + k * 3) * .8; });
        const opened = S.open & 1 << i || (S.st === 3 && i === box) || (S.st === 0 && i === box && S.stT < HIDE - .35) || dead > 0;
        q.lid.rotation.x = lerp(q.lid.rotation.x, opened ? -2 : 0, Math.min(1, dt * 14));
        const mercy = S.st === 2 && i === box && S.miss >= 2;
        q.body.position.y = mercy ? Math.abs(Math.sin(t * 9)) * .5 : 0;
        q.body.rotation.z = mercy ? Math.sin(t * 23) * .12 : S.st === 2 ? Math.sin(t * 2 + i * 2) * .03 : 0;
        q.body.scale.setScalar(dead ? Math.max(.01, 1 - Math.max(0, dead - 1) * .6) : 1);
        q.ring.position.set(x, .08, z); q.ring.scale.setScalar(1.6 + Math.sin(t * 5 + i) * .12);
      });
      // jumping in, then springing out on a neck that grows each stage
      const hiding = S.st === 0, out = S.st === 3 || dead > 0;
      P.pop.visible = hiding || out;
      let x = hx, y = 0, z = hz, neck = 0, size = 1.3;
      if (hiding) { const u = clamp((S.stT - .5) / (HIDE - .9), 0, 1); const sx = 0, sz = -7; x = lerp(sx, hx, u); z = lerp(sz, hz, u); y = lerp(2.2, .4, u) + Math.sin(u * Math.PI) * 4; size = u > .93 ? 1.3 * (1 - (u - .93) / .07) : 1.3; P.pop.visible = S.stT < HIDE - .35; }
      if (out) { const k = dead ? 1 : pop(S.stT / .5); neck = [1.2, 2.6, 4.2][ph - 1] * k; y = 1.6 + neck; size = [1.4, 2.1, 3][ph - 1] * Math.max(.1, k); if (ph > 1) { x = hx + Math.sin(t * 2.4) * (ph - 1) * .5; } }
      if (dead) { y = 1.6 + neck + dead * dead * 3; x += Math.sin(dead * 9) * dead; size *= Math.max(.01, 1 - Math.max(0, dead - 2) * .6); }
      P.f.root.scale.setScalar(Math.max(.01, size)); P.head.position.set(x, y - .6 * size, z); P.head.rotation.y = dead ? dead * 14 : hiding ? S.stT * 9 : Math.sin(t * 3) * .4; P.head.rotation.z = out ? Math.sin(t * 5) * .15 : 0;
      walk(P.f, t, 0, out ? 1 : .4);
      P.spring.forEach((s, k) => { s.visible = out && !dead; const u = k / 14; s.position.set(lerp(hx, x, u * u), 1.8 + u * neck, hz); s.scale.setScalar(1 + (ph - 1) * .3); });
      P.gloves.forEach((g, i) => { const s = i ? 1 : -1; g.visible = out && ph > 1 && !dead; const jab = F.move() ? Math.max(0, Math.sin(S.mt * 7 + i * 3)) * 2.5 : 0; g.position.set(x + s * (1.6 + ph * .6), y + Math.sin(t * 4 + i * 2) * .4, z + jab); g.scale.setScalar(ph === 3 ? 1.6 : 1); });
      if (F.changed('st', S.st) && live) {
        if (S.st === 1) { F.say('Jolly Jack', ['Round and round! Keep up!', 'Now with LEGS!', 'You will never, never, NEVER!'][ph - 1], '#ff5a8a'); F.tone(300, 900, .5, 'square', .1); }
        if (S.st === 2) ctx.callout?.('WHICH BOX?');
        if (S.st === 3) { F.say('Jolly Jack', 'SURPRI— oh. You were watching.', '#ff5a8a'); F.shake(.6); burst(F, hx, 2.5, hz, ['#ffd23d', '#ff5a8a', '#3a7ae8'], 100, 10); F.tone(200, 1400, .4, 'square', .16); }
      }
      if (F.changed('wrong', S.wrong) && !dead) { F.say('Jolly Jack', 'WRONG box! Ha ha haaa!', '#ff5a8a'); F.tone(400, 100, .5, 'sawtooth', .16); }
      if (F.changed('late', S.late) && !dead) { F.say('Jolly Jack', 'Too slow! Again, again!', '#ff5a8a'); }
    }
    return small({
      pips: 12, name: 'Jolly Jack', title: 'Which Box? WHICH BOX?', color: '#ff5a8a', radius: 1.3, height: 5, map, build, play, draw, moves: dangers('#ff3a6a'),
      extra: ['round', 'miss', 'open', 'wrong', 'late'], setup(F) { F.S.round = 1; },
      onStage(F) { round(F); },
      pipY: [6.4, 8, 11], hello: 'Pick a box! Any box! Not that one!', bye: 'All... wound... down... boing.',
      won: ['BOXED!', 'The lid stays shut this time'],
      stages: [['BOXES WITH LEGS', 'Four boxes, faster', 'Jolly Jack', 'Boxes! On your FEET!'], ['THE GREAT BOING', 'Five boxes, and he has gloves', 'Jolly Jack', 'Wind me up ALL the way!']],
      weak: F => F.S.st === 3 && F.S.stT > .35 && F.S.hits < 2 ? { x: F.S.bx, z: F.S.bz, r: 1.5, height: 2.2 } : null,
      hud: F => F.S.st === 0 ? 'Watch which box he jumps into' : F.S.st === 1 ? 'Follow his box!' : F.S.st === 2 ? 'Whack the box he is in' : 'BOING! Bonk the box!'
    });
  })();

  return { snip, otto_backwards: otto, chef_bubbo: chef, auntie_hum: hum, wick, jolly_jack: jack };
}
