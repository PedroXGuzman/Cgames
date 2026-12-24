// The two act gates that were only health bars, rebuilt as games on the small-boss frame.
//   Skaldrith, the Frost Wyrm   her scales shrug off blades: drop the icicles on her as she flies under
//   Pyroklast, the Molten Titan he lobs live rock bombs: pick one up and throw it back just before it blows
import { bossKit } from './bosses_c.js';

export function createBossesD(ctx) {
  const K = bossKit(ctx);
  const { small, group, model, blob, seeded, arena, rim, dangers, attack, glide, burst, bonk, ammo, pop, clamp, ease, lerp, r1, r2, rand, hyp, angle, wrap, TAU, THREE } = K;

  /* =====================================================================
     SKALDRITH. She flies a ring round the arena. Six frost bells each drop one icicle onto that ring.
     ===================================================================== */
  const wyrm = (() => {
    const RING = 6.6, at = (i, r = RING) => { const a = i / 6 * TAU; return [Math.sin(a) * r, Math.cos(a) * r]; };
    const SPEED = [.62, .8, .98], FALL = .75, SEGS = 18;
    const map = () => arena({
      name: 'The Endless Winter', line: 'Her scales laugh at swords. The mountain is heavier.', sky: ['#0c1a44', '#9ad8f0'], sun: '#d8f0ff', light: [.82, .9, 1.05], air: ['#ffffff', '#a0e8ff'],
      abyss: { type: 'water', colors: ['#12386a', '#2a6aa8', '#d8f8ff'] }, palette: { top: '#b8e0f8', side: '#7ab0d8', under: '#4a78a8', trim: '#ffffff', pattern: 'snow' }, r: 12.8,
      art(a) {
        rim(a, 12.8, '#a8d8f8', '#8ac0e8', '#d8ffff');
        const R = seeded(71);
        for (let i = 0; i < 18; i++) {
          const t = Math.PI * (.5 + i / 18), x = Math.sin(t) * (18 + R() * 6), z = Math.cos(t) * (18 + R() * 6), h = 6 + R() * 12;
          for (let k = 0; k < 4; k++) a.box(x + Math.sin(k) * .3, -7 + h * k / 4 + h / 8, z, 4.2 - k, h / 4 + .1, 4.2 - k, k % 2 ? '#8ac8f0' : '#a8e0ff', 'snow', 0, R(), 0);
          a.glow(x, h - 6.6, z, .6, 1.4, .6, '#e8ffff');
        }
        a.sparkle(0, 8, 0, 15, ['#ffffff', '#bff2ff'], 3, -.8);
      }
    });
    const headAt = S => S.st === 1 ? [S.bx, S.bz] : [Math.sin(S.a) * RING, Math.cos(S.a) * RING];
    function build(F) {
      const P = F.P = {};
      const piece = fn => model(F.root, fn);
      P.head = piece((b, l) => {
        b.box(0, 0, 0, 2, 1.4, 2, '#3f8fd6', 'scale'); b.box(0, -.15, 1.5, 1.4, .7, 1.3, '#6cc4f0', 'scale');
        for (const s of [-1, 1]) { b.box(s * .75, 1.1, -.5, .28, 1.3, .28, '#e8fbff', 'bone', -.5, 0, -s * .25); l.box(s * .55, .25, 1.03, .42, .3, .06, '#ffffff'); l.box(s * .55, .25, 1.08, .14, .3, .03, '#0a2a5a'); b.box(s * .55, .55, 1.05, .6, .16, .14, '#2a5a98', 'scale', 0, 0, s * .3); for (let k = 0; k < 3; k++) l.box(s * (.55 - k * .1), -.6, 1.3 + k * .34, .12, .34, .12, '#ffffff'); }
      });
      P.jaw = group(P.head, 0, -.55, .3); model(P.jaw, (b, l) => { b.box(0, -.2, .9, 1.3, .36, 2, '#2f6fb6', 'scale'); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) l.box(s * .5, .08, .7 + k * .42, .1, .26, .1, '#ffffff'); });
      P.crown = group(P.head, 0, .9, -.2); model(P.crown, (b, l) => { for (let k = -2; k <= 2; k++) l.box(k * .42, .5 - Math.abs(k) * .12, 0, .2, 1.1 - Math.abs(k) * .2, .2, '#bff2ff', 'plain', 0, 0, -k * .16); });
      P.segs = Array.from({ length: SEGS }, (_, k) => {
        const s = 1.25 - k * .05, g = group(F.root);
        model(g, (b, l) => { b.box(0, 0, 0, 1.4 * s, 1.1 * s, 1.3 * s, k % 2 ? '#3f8fd6' : '#4aa6e6', 'scale'); b.box(0, -.52 * s, 0, 1 * s, .26 * s, 1.1 * s, '#d8f6ff'); l.box(0, .75 * s, 0, .18, .6 * s, .4 * s, '#e8fbff'); });
        const ribs = group(g);
        model(ribs, b => { for (const q of [-1, 1]) { b.box(q * .95 * s, .1, 0, .18, 1.3 * s, .24, '#f0fcff', 'bone', 0, 0, -q * .5); b.box(q * 1.45 * s, .75 * s, 0, .7 * s, .16, .2, '#f0fcff', 'bone', 0, 0, q * .5); } }, { shadow: false });
        ribs.visible = false; return { g, ribs };
      });
      P.wings = [-1, 1].map(s => { const w = group(F.root), tip = group(w, s * 3, 0, 0); model(w, (b, l) => { b.box(s * 1.5, 0, .4, 3, .16, .34, '#2f6fb6', 'bone'); l.box(s * 1.5, -.03, -.7, 2.9, .06, 2, '#8fe4ff'); }); model(tip, (b, l) => { b.box(s * 1.3, 0, .35, 2.6, .14, .24, '#2f6fb6', 'bone'); l.box(s * 1.2, -.03, -.45, 2.4, .05, 1.5, '#bff2ff'); l.box(s * 2.6, 0, .4, .28, .28, .28, '#ffffff'); }); return { w, tip, s }; });
      P.heart = model(F.root, (b, l) => { l.box(0, 0, 0, 1.2, 1.2, 1.2, '#ff7ad8', 'plain', .785, .785); l.box(0, 0, 0, .6, 2.2, .6, '#ffd8f4'); }, { shadow: false }); P.heart.visible = false;
      P.icicles = [0, 1, 2, 3, 4, 5].map(i => {
        const g = model(F.root, (b, l) => { for (let k = 0; k < 6; k++) b.box(0, k * .55, 0, .35 + k * .24, .6, .35 + k * .24, k % 2 ? '#c8f0ff' : '#a8dcff', 'snow', 0, k * .5); l.box(0, -.45, 0, .16, .5, .16, '#ffffff'); });
        const shadow = F.cue('#8ad8ff', 1.7);
        const bell = group(F.root, ...(() => { const [x, z] = at(i, 10.8); return [x, 0, z]; })());
        model(bell, (b, l) => { for (const s of [-1, 1]) b.box(s * .6, .9, 0, .22, 1.8, .22, '#5a7aa8', 'metal'); b.box(0, 1.85, 0, 1.6, .24, .34, '#5a7aa8', 'metal'); });
        const swing = group(bell, 0, 1.7, 0); model(swing, (b, l) => { b.box(0, -.45, 0, .8, .7, .8, '#e8c060', 'metal'); b.box(0, -.82, 0, 1, .18, 1, '#c89a48', 'metal'); l.box(0, -1, 0, .24, .24, .24, '#ffffff'); });
        return { g, shadow, bell, swing, ring: F.cue('#ffd23d', 1.3) };
      });
      P.ammo = ammo(F, 16, (b, l) => { for (let k = 0; k < 4; k++) l.box(0, k * .28 - .3, 0, .14 + k * .14, .3, .14 + k * .14, k % 2 ? '#ffffff' : '#8ad8ff'); });
    }
    function play(F, dt, ph) {
      const S = F.S;
      for (let i = 0; i < 6; i++) S['h' + i] = Math.max(0, S['h' + i] - dt);
      if (S.st === 0) {
        S.a = r2(wrap(S.a + S.dir * SPEED[ph - 1] * dt));
        [S.bx, S.bz] = headAt(S).map(r1);
        for (let i = 0; i < 6; i++) {
          if (S['h' + i] > 0) continue;
          const [x, z] = at(i, 10.8);
          if (!F.struck(x, 0, z, .9, 1.8).length) continue;
          S['h' + i] = 5.5; S['d' + i] = FALL; S.rang++;
        }
        for (let i = 0; i < 6; i++) {
          if (!(S['d' + i] > 0)) continue;
          S['d' + i] -= dt;
          if (S['d' + i] > 0) continue;
          S['d' + i] = 0;
          const [x, z] = at(i), spot = i / 6 * TAU, gap = Math.abs(wrap(S.a - spot));
          if (S.st === 0 && gap < (S.t - S.lp > 35 ? .6 : .42)) { S.st = 1; S.stT = 0; S.hits = 0; S.bx = r1(x); S.bz = r1(z); S.a = r2(wrap(spot)); S.mv = 0; }
          else F.blast({ x: r1(x), z: r1(z), r: 2.2, dmg: 9, knock: 8 });
        }
        if (ph > 1 && (S.turnT += dt) > (ph === 2 ? 9 : 6.5)) { S.turnT = 0; S.dir = -S.dir; }
        if (S.st === 0) attack(F, dt, [['lane', 'lob'], ['lane', 'lob', 'rain'], ['lane', 'rain', 'wave', 'lob']], [1.8, 1.2, .8]);
      } else if (S.st === 1) bonk(F, 2, 5.5);
      else if (S.stT > 1.6) { S.st = 0; S.stT = 0; S.dir = ph > 1 ? -S.dir : S.dir; for (let i = 0; i < 6; i++) S['d' + i] = 0; }
    }
    function draw(F, dt, ph) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), dead = F.dead, down = S.st === 1;
      if (!F.host && S.st === 0 && F.b.intro <= 0) S.a = wrap(S.a + S.dir * SPEED[ph - 1] * dt);
      const age = F.since('ph', S.ph), g = pop(age / 1.2), big = [1, lerp(1, 1.25, g), lerp(1.25, 1.55, g)][ph - 1];
      const up = down ? Math.max(0, 1 - S.stT * 4) : S.st === 2 ? ease(S.stT / 1.6) : 1;
      const fly = [4.2, 1.1, 2.4][ph - 1], intro = F.b.intro > 0 ? ease(F.b.intro / 3.4) * 9 : 0;
      const posAt = lag => {
        const a = (down || S.st === 2 ? S.a : S.a) - S.dir * lag, wob = Math.sin(t * 4 - lag * 7);
        const r = RING + (ph === 2 ? wob * .9 : 0) + (ph === 3 ? Math.sin(t * 2 - lag * 3) * .5 : 0);
        const coil = down ? Math.min(1, lag * .5) : 0;
        return [Math.sin(a) * r, .8 + up * (fly - .8) + intro + (ph === 1 ? wob * .5 : ph === 3 ? wob * .35 : Math.abs(wob) * .2) * up + coil * .1, Math.cos(a) * r, a];
      };
      let [hx, hy, hz, ha] = posAt(0);
      if (down) { hx = S.bx; hz = S.bz; hy = lerp(hy, .75 * big, Math.min(1, S.stT * 4)); }
      if (dead) { hy += Math.sin(dead * 6) * .5 - Math.max(0, dead - 2) * 3; }
      const heading = ha + S.dir * Math.PI / 2;
      P.head.position.set(hx, hy, hz); P.head.scale.setScalar(big);
      const me = F.me();
      const look = mv === 'lane' && me ? angle(me.x - hx, me.z - hz) : heading;
      P.head.rotation.set(down ? .15 + Math.sin(t * 16) * .04 : mv === 'lane' ? -.2 : Math.sin(t * 2) * .12, look, down ? Math.sin(t * 9) * .35 : dead ? dead * 4 : Math.sin(t * 2.6) * .1, 'YXZ');
      P.jaw.rotation.x = mv ? .55 + Math.sin(t * 30) * .08 : down ? .7 : .1;
      P.crown.scale.setScalar(ph === 1 ? .6 : ph === 2 ? 1 : 1.6); P.crown.rotation.y = ph === 3 ? Math.sin(t * 3) * .5 : 0;
      P.segs.forEach(({ g: s, ribs }, k) => {
        const lag = (k + 1) * .21 * (down ? .72 : 1), [x, y, z, a] = posAt(lag);
        const burstOut = dead ? Math.max(0, dead - .6 - k * .06) : 0;
        s.position.set(x + Math.sin(k * 2.4) * burstOut * 4, Math.max(.45, y - k * .03) + burstOut * 5 - burstOut * burstOut * 4, z + Math.cos(k * 2.4) * burstOut * 4);
        s.rotation.set(burstOut * 5, a + S.dir * Math.PI / 2, Math.sin(t * 3 - k * .5) * (ph === 3 ? .5 : .18) + burstOut * 7);
        s.scale.setScalar(big * (ph === 3 ? 1 + Math.sin(t * 5 - k) * .08 : 1));
        ribs.visible = ph === 3; const open = ph === 3 ? g * (1 + Math.sin(t * 4 - k * .6) * .25) : 0; ribs.scale.set(Math.max(.01, open), Math.max(.01, open), 1);
      });
      P.wings.forEach(({ w, tip, s }) => {
        const [x, y, z, a] = posAt(.6);
        w.visible = ph === 1 || (ph === 2 && age < .8);
        w.position.set(x + (ph > 1 ? s * age * 8 : 0), y - (ph > 1 ? age * 4 : 0), z); w.rotation.set(0, a + S.dir * Math.PI / 2, s * (Math.sin(t * 5) * .6 * up - (down ? .6 : 0))); tip.rotation.z = s * Math.sin(t * 5 - 1) * .55 * up;
      });
      P.heart.visible = ph === 3 && !dead; { const [x, y, z] = posAt(.75); P.heart.position.set(x, y + 1.2, z); P.heart.rotation.y = t * 3; P.heart.scale.setScalar(Math.max(.01, g * (1 + Math.abs(Math.sin(t * 7)) * .3))); }
      const live = !dead && F.b.intro <= 0;
      P.icicles.forEach((q, i) => {
        const [x, z] = at(i), d = S['d' + i], h = S['h' + i], ready = h <= 0, falling = d > 0;
        if (!F.host && falling) S['d' + i] = Math.max(0, d - dt);
        const fall = falling ? ease(1 - d / FALL) : 0;
        q.g.visible = !dead && (ready || falling || h < 2);
        q.g.position.set(x, lerp(8.6, .6, fall * fall), z); q.g.scale.setScalar(ready ? 1 + Math.sin(t * 3 + i) * .02 : falling ? 1 : Math.max(.05, 1 - h / 2));
        q.g.rotation.z = falling ? 0 : Math.sin(t * 2.3 + i) * .03;
        q.shadow.visible = live && S.st === 0 && (ready || falling); q.shadow.position.set(x, .06, z); q.shadow.scale.setScalar(falling ? 2.2 : 1.6);
        const [bx, bz] = at(i, 10.8);
        q.ring.visible = live && S.st === 0 && ready; q.ring.position.set(bx, .07, bz); q.ring.scale.setScalar(1.3 + Math.sin(t * 5 + i) * .1);
        q.swing.rotation.z = Math.sin(t * 22) * .7 * clamp((h - 4.3) / 1.2, 0, 1);
        if (F.changed('icicle' + i, falling) && !falling && live) { burst(F, x, .6, z, ['#c8f0ff', '#ffffff', '#8ad8ff'], 60, 9); F.tone(1500, 120, .5, 'sawtooth', .14); F.shake(.35); }
      });
      if (F.changed('rang', S.rang) && live) F.tone(880, 860, .6, 'triangle', .2);
      if (live && Math.random() < dt * 12) F.emit(hx + rand(-.5, .5), hy - .3, hz + rand(-.5, .5), ['#bff2ff', '#ffffff'], { n: 1, speed: 1, up: -1, life: .8, size: .2 });
      if (F.changed('st', S.st) && !dead) {
        if (S.st === 1) { F.say('Skaldrith', ['SKRAAA! My own winter!', 'You broke my TAIL!', 'My heart... is COLD enough!'][ph - 1], '#7ad8ff'); ctx.callout?.('SHE IS DOWN! BONK HER HEAD!'); F.shake(.9); burst(F, S.bx, 1, S.bz, ['#ffffff', '#7ad8ff'], 140, 12); F.tone(700, 60, 1.2, 'sawtooth', .2); }
        if (S.st === 2) { F.tone(150, 600, 1.2, 'sawtooth', .16); F.shake(.5); }
      }
      if (ph > 1 && F.changed('dir', S.dir) && live && S.st === 0) { F.float(hx, hy + 2, hz, 'TURN!', '#bff2ff'); F.tone(500, 900, .3, 'square', .12); }
    }
    return small({
      pips: 9, name: 'Skaldrith the Frost Wyrm', title: 'The Endless Winter', color: '#7ad8ff', radius: 1.6, height: 3, final: true, at: [0, 0, 0], map, build, play, draw,
      moves: dangers('#7ad8ff'), extra: ['a', 'dir', 'turnT', 'rang', 'h0', 'h1', 'h2', 'h3', 'h4', 'h5', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5'],
      setup(F) { Object.assign(F.S, { a: Math.PI, dir: 1, bx: 0, bz: -6.6 }); },
      pipY: [9, 8, 10], cam: { dist: 17.5, pitch: .68, lift: 2.6 }, shot: { near: 10, far: 23, look: () => [0, 3, -2] },
      hello: 'Little warm things. Winter does not BLEED.', bye: 'Spring... I had forgotten... spring...',
      won: ['THAW!', 'The long winter breaks'],
      stages: [['THE ICE SERPENT', 'Her wings are gone: she slithers, and turns back', 'Skaldrith', 'Then I will crawl, and you will FREEZE.'], ['INSIDE OUT', 'Her frozen heart is showing', 'Skaldrith', 'SEE HOW COLD I AM INSIDE!']],
      weak: F => F.S.st === 1 && F.S.stT > .5 && F.S.hits < 2 ? { x: F.S.bx, z: F.S.bz, r: 1.8, height: 2.4 } : null,
      hud: F => F.S.st === 1 ? 'She is stunned! BONK HER HEAD!' : F.S.st === 2 ? 'She is rising!' : 'Ring a bell as she flies under its icicle'
    });
  })();

  /* =====================================================================
     PYROKLAST. Hot potato with a volcano.
     His bombs lie ticking. Walk into one to pick it up, swing to throw it, and time it so it blows on his chest.
     ===================================================================== */
  const titan = (() => {
    const HOME = [0, -7.2], NEED = [1, 2, 2], FUSE = [7, 6.2, 5.6], HOT = [0, 1.7, 1.45], THROW = 7.5, FLY = .55;
    const map = () => arena({
      name: 'The Caldera', line: 'He thinks the fire is his. Give it back to him.', sky: ['#1c0810', '#c84a1a'], sun: '#ffb060', light: [1, .82, .72], air: ['#ff8a3a', '#ffd070'],
      abyss: { type: 'lava', colors: ['#3a0c08', '#ff5a10', '#ffd23d'] }, palette: { top: '#5a4048', side: '#3a2830', under: '#24181e', trim: '#ff8a3a', pattern: 'stone' }, r: 12.8,
      art(a) {
        rim(a, 12.8, '#4a3038', '#332228', '#ff7a1a');
        const R = seeded(29);
        for (let i = 0; i < 17; i++) { const t = Math.PI * (.5 + i / 17), x = Math.sin(t) * (19 + R() * 6), z = Math.cos(t) * (19 + R() * 6), h = 5 + R() * 11; a.box(x, h / 2 - 8, z, 4, h, 4, '#2c1a20', 'stone', 0, R(), 0); a.box(x, h - 7.6, z, 2.6, 1.4, 2.6, '#3c242a', 'stone', 0, R(), 0); a.glow(x, h - 6.8, z, 1.4, .3, 1.4, '#ff6a1f'); }
        for (let i = 0; i < 16; i++) a.glow(Math.sin(i * 2.4) * (2 + i % 9), .012 + i * .0004, Math.cos(i * 2.4) * (2 + i % 9), .14, .02, 2.2, '#ff5a10');
        a.sparkle(0, 4, 0, 14, ['#ff8a3a', '#ffd23d'], 3, .9);
      }
    });
    // where bomb n is, the same on every device. m: 1 falling, 2 lying, 3 carried, 4 thrown
    function ball(F, n) {
      const S = F.S, mode = S['m' + n];
      if (!mode) return null;
      const left = Math.max(0, S['f' + n] - S.t);
      if (mode === 3) { const p = F.sorted()[S['h' + n] - 1]; return { mode, left, u: 0, x: p?.x ?? S['u' + n], z: p?.z ?? S['w' + n], y: (p?.y ?? 0) + 2.7 }; }
      if (mode === 2) return { mode, left, u: 1, x: S['u' + n], z: S['w' + n], y: .65 };
      const u = clamp((S.t - S['t' + n]) / S['d' + n], 0, 1), x0 = S['x' + n], z0 = S['z' + n], x1 = S['u' + n], z1 = S['w' + n];
      return { u, mode, left, x: lerp(x0, x1, u), z: lerp(z0, z1, u), y: mode === 1 ? lerp(4.6, .65, u) + Math.sin(u * Math.PI) * 3 : lerp(2.7, .65, u) + Math.sin(u * Math.PI) * 2 };
    }
    function fly(S, n, mode, x0, z0, x1, z1, dur) { Object.assign(S, { ['m' + n]: mode, ['h' + n]: 0, ['x' + n]: r1(x0), ['z' + n]: r1(z0), ['u' + n]: r1(x1), ['w' + n]: r1(z1), ['t' + n]: r2(S.t), ['d' + n]: r2(dur) }); }
    const chest = S => [S.bx, S.bz + 2];
    const inside = (x, z, r = 10.8) => { const k = Math.min(1, r / (hyp(x, z) || 1)); return [x * k, z * k]; };
    function build(F) {
      const P = F.P = {}, rock = '#96605a', hot = '#ff6a1f';      // warm stone, to stand out from the dark peaks behind
      P.root = group(F.root);
      P.legs = [-1.1, 1.1].map(x => { const g = group(P.root, x, 2.2, 0); model(g, (b, l) => { b.box(0, -.7, 0, 1.2, 1.6, 1.2, rock, 'stone'); l.box(0, -.95, 0, 1.26, .18, 1.26, hot); b.box(0, -1.85, .2, 1.5, .7, 1.8, rock, 'stone'); }); return g; });
      P.torso = group(P.root, 0, 2.4, 0);
      model(P.torso, (b, l) => { b.box(0, .5, 0, 2, 1.1, 1.4, rock, 'stone'); b.box(0, 2, 0, 3.6, 2, 2, rock, 'stone'); l.box(0, 1.35, 0, 3.66, .16, 2.06, hot); l.box(-.9, 2.2, 1.02, .2, 1.4, .06, hot, 'plain', 0, 0, .3); l.box(1, 1.9, 1.02, .2, 1.1, .06, hot, 'plain', 0, 0, -.4); for (const s of [-1, 1]) { b.box(s * 2.1, 2.9, 0, 1.3, 1, 1.4, rock, 'stone', 0, 0, -s * .2); l.box(s * 2.3, 3.7, 0, .42, 1, .42, '#ffd23d', 'plain', 0, 0, -s * .25); } });
      P.core = group(P.torso, 0, 1.9, 1.05); model(P.core, (b, l) => { l.box(0, 0, 0, 1, 1, .6, '#ffd23d', 'plain', 0, 0, .785); l.box(0, 0, .1, .5, .5, .6, '#ffffff', 'plain', 0, 0, .785); }, { shadow: false });
      P.plates = [-1, 1].map(s => { const g = group(P.torso, s * .55, 1.9, 1.35); model(g, b => { b.box(0, 0, 0, 1.1, 1.5, .34, '#4a363e', 'stone'); b.box(s * .2, 0, .2, .3, 1.1, .2, rock, 'stone'); }); return { g, s }; });
      P.head = group(P.torso, 0, 3.4, 0);
      model(P.head, (b, l) => { b.box(0, .4, 0, 1.6, 1.2, 1.4, rock, 'stone'); l.box(0, .05, .72, 1.1, .3, .08, hot); for (const s of [-1, 1]) { l.box(s * .42, .65, .73, .4, .28, .08, '#fff36b'); b.box(s * .45, .9, .75, .6, .22, .2, '#24181e', 'stone', 0, 0, s * .35); b.box(s * .7, 1.3, 0, .36, .9, .36, rock, 'stone', 0, 0, -s * .3); l.box(s * .86, 1.85, 0, .26, .4, .26, '#ffd23d'); } });
      const arm = (s, y, size) => { const g = group(P.torso, s * 2.3, y, 0); model(g, (b, l) => { b.box(s * .4, -.6, 0, .8 * size, 1.6 * size, .8 * size, rock, 'stone', 0, 0, s * .45); l.box(s * .8, -1.25, 0, .9 * size, .16, .9 * size, hot); b.box(s * 1.2, -2, .2, 1.4 * size, 1.3 * size, 1.4 * size, rock, 'stone'); }); return g; };
      P.arms = [arm(-1, 2.6, 1), arm(1, 2.6, 1)]; P.more = [arm(-1, 1.2, .8), arm(1, 1.2, .8)];
      P.ring = group(P.torso, 0, 3, 0);
      P.shards = Array.from({ length: 10 }, (_, k) => model(P.ring, (b, l) => { b.box(0, 0, 0, .6, .9, .6, k % 2 ? rock : '#4a2a20', 'stone'); l.box(0, .55, 0, .26, .26, .26, hot); }));
      P.pillars = [-1.1, 1.1].map(x => model(P.root, (b, l) => { l.box(x, 1.2, 0, .5, 2.4, .5, '#ff5a10'); l.box(x, 1.2, 0, .75, 1.6, .75, '#ffb02e', 'plain', 0, .785); }, { shadow: false }));
      P.balls = [0, 1].map(() => { const g = group(F.root); model(g, (b, l) => { blob(l, 0, 0, 0, .7, .66, .7, '#ff7a1a', 'plain', 5); for (let k = 0; k < 6; k++) b.box(Math.sin(k * 1.05) * .6, Math.cos(k * 2.1) * .4, Math.cos(k * 1.05) * .6, .36, .36, .36, '#3a2228', 'stone', k, k); }, { shadow: false }); const mark = F.cue('#ff5a10', 2.6); return { g, mark }; });
      P.reach = F.cue('#ffd23d', 3.6);
      P.ammo = ammo(F, 14, (b, l) => { b.box(0, 0, 0, .8, .7, .8, '#3a2228', 'stone', .5, .7); l.box(0, .1, 0, .86, .16, .86, '#ff6a1f'); });
    }
    function play(F, dt, ph) {
      const S = F.S, bombs = ph > 2 || ph > 1 && F.players() > 1 ? 2 : 1;
      if (S.st !== 0) {
        if (S.st === 1) bonk(F, 2, 5.5);
        else if (S.stT > 1.6) { S.st = 0; S.stT = 0; S.serve = 0; }
        return;
      }
      glide(S, Math.sin(S.t * (.3 + ph * .12)) * (ph + 1), HOME[1] + (ph === 3 ? Math.sin(S.t * .5) * 1.5 : 0), 1.2 + ph * .4, dt);
      const list = F.sorted(), alive = F.alive(), [cx, cz] = chest(S);
      let out = 0;
      for (let n = 0; n < 2; n++) {
        const q = ball(F, n);
        if (!q) continue;
        out++;
        if (q.left <= 0) {                                   // bang
          S['m' + n] = 0; S.booms++; S.ex = r1(q.x); S.ez = r1(q.z);
          F.blast({ x: r1(q.x), z: r1(q.z), r: 2.6, dmg: 20, knock: 13 });
          if (q.mode !== 1 && hyp(q.x - cx, q.z - cz) < 3.6) {
            S.cracks++;
            if (S.cracks >= Math.max(1, NEED[ph - 1] - (S.t - S.lp > 45 ? 1 : 0))) { S.st = 1; S.stT = 0; S.hits = 0; S.mv = 0; S.cracks = 0; S.m0 = S.m1 = 0; return; }
          }
        } else if (q.mode === 1 && q.u >= 1) S['m' + n] = 2;
        else if (q.mode === 4 && q.u >= 1) {
          S['m' + n] = 2;
          // a bomb with too long to go gets swatted back: hold it until it is nearly ready
          const p = list[S.who] ?? alive[0];
          if (p && HOT[ph - 1] && q.left > HOT[ph - 1] && S.t - S.lp <= 45 && hyp(q.x - cx, q.z - cz) < 3.6) { const [x, z] = inside(p.x, p.z + 1.5); S.swats++; fly(S, n, 1, q.x, q.z, x, z, .8); }
        } else if (q.mode === 2) {
          const i = list.findIndex((p, k) => p.alive && !p.dodge && hyp(p.x - q.x, p.z - q.z) < 1.3 && !(S.m0 === 3 && S.h0 === k + 1) && !(S.m1 === 3 && S.h1 === k + 1));
          if (i >= 0) { S['m' + n] = 3; S['h' + n] = i + 1; S.grabs++; }
        } else if (q.mode === 3) {
          const k = S['h' + n] - 1, p = list[k];
          if (!p || !p.alive) { S['m' + n] = 2; S['u' + n] = r1(q.x); S['w' + n] = r1(q.z); continue; }
          S['u' + n] = r1(p.x); S['w' + n] = r1(p.z);
          const swing = F.swings.find(s => String(s.peer) === String(p.peer));
          if (swing) { const [x, z] = inside(p.x + Math.sin(swing.face ?? 0) * THROW, p.z + Math.cos(swing.face ?? 0) * THROW); S.who = k; S.throws++; fly(S, n, 4, p.x, p.z, hyp(x - cx, z - cz) < 3 ? cx : x, hyp(x - cx, z - cz) < 3 ? cz : z, FLY); }
          else if (S.t - S.pass > 1.2) {                       // hand it to a friend: it buys a second
            const j = list.findIndex((f, m) => m !== k && f.alive && hyp(f.x - p.x, f.z - p.z) < 1.1 && !(S['m' + (1 - n)] === 3 && S['h' + (1 - n)] === m + 1));
            if (j >= 0) { S['h' + n] = j + 1; S.pass = r2(S.t); S['f' + n] = r2(S['f' + n] + 1); }
          }
        }
      }
      S.serve += dt;
      for (let n = 0; n < bombs; n++) {
        if (S['m' + n] || S.serve < (out ? 2.6 : 1.4) || !alive.length) continue;
        const t = alive[(S.returns + n) % alive.length], a = S.returns * 2.4;
        const [x, z] = inside(t.x + Math.sin(a) * 2.4, Math.max(t.z + Math.cos(a) * 2.4, -1));
        S.serve = 0; S.returns++; S['f' + n] = r2(S.t + FUSE[ph - 1] + .9);
        fly(S, n, 1, S.bx, S.bz + 1.8, x, Math.max(-1, z), .9);
        break;
      }
      attack(F, dt, [['wave', 'lane'], ['lane', 'wave', 'lob'], ['lane', 'wave', 'rain', 'lob']], [3.6, 2.6, 2]);
    }
    function draw(F, dt, ph) {
      const S = F.S, P = F.P, t = S.t, mv = F.move(), dead = F.dead, cracked = S.st === 1;
      P.root.position.x = lerp(P.root.position.x, S.bx, Math.min(1, dt * 6)); P.root.position.z = lerp(P.root.position.z, S.bz, Math.min(1, dt * 6));
      const me = F.me(); P.root.rotation.y = me ? clamp(angle(me.x - S.bx, me.z - S.bz), -.7, .7) : 0;
      const age = F.since('ph', S.ph), g = pop(age / 1.1), kneel = cracked ? Math.min(1, S.stT * 3) : S.st === 2 ? 1 - ease(S.stT / 1.4) : 0;
      const float = ph === 3 ? g * 1.6 + Math.sin(t * 2) * .3 : 0, sink = F.b.intro > 0 ? ease(F.b.intro / 3.4) * 7 : 0;
      P.root.position.y = -sink - (dead ? Math.max(0, dead - 1.4) * 2.6 : 0);
      P.torso.position.y = 2.4 + float - kneel * (1.6 + float) + Math.sin(t * 1.8) * .1;
      P.legs.forEach((l2, i) => { l2.position.x = (i ? 1 : -1) * (1.1 + (ph === 3 ? g * .9 : 0)); l2.rotation.x = -kneel * .9 + (mv === 'wave' ? Math.max(0, Math.sin(S.mt * 4 + i * Math.PI)) * -.7 : 0); });
      P.pillars.forEach(p => { p.visible = ph === 3 && !cracked && !dead; p.scale.set(1, Math.max(.05, float / 1.6), 1); });
      P.torso.rotation.set(kneel * .35 - (mv === 'lob' ? .2 : 0), dead ? dead * 2.5 : Math.sin(t * .8) * .08, dead ? Math.sin(dead * 30) * .12 : 0);
      // which hand is busy: the one that threw or swats the last ball
      const flight = ball(F, 0), swat = flight?.mode === 4 ? ease((flight.u - .6) / .4) : 0, threw = flight?.mode === 1 ? Math.max(0, 1 - flight.u * 4) : 0;
      P.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.x = cracked ? .5 : mv === 'lane' ? -2.2 * Math.abs(Math.sin(S.mt * 3 + i)) : -swat * 2.3 - threw * (i ? 2.6 : .4) + Math.sin(t * 1.6 + i * 3) * .15; a.rotation.z = s * (cracked ? .3 : mv === 'wave' ? Math.abs(Math.sin(S.mt * 4)) : swat * .5); });
      P.more.forEach((a, i) => { a.visible = ph > 1; const s = i ? 1 : -1; a.scale.setScalar(Math.max(.01, ph === 2 ? g : 1)); a.rotation.set(-Math.abs(Math.sin(t * 2.6 + i * 2)) * (mv ? 2 : .6), 0, s * (.2 + Math.sin(t * 2 + i) * .2)); });
      P.plates.forEach(({ g: q, s }) => { const open = cracked ? Math.min(1, S.stT * 4) : 0; q.position.x = s * (.55 + open * 1.6); q.rotation.y = s * open * 1.5; q.position.z = 1.35 + open * .4; });
      P.core.scale.setScalar(cracked ? 1.6 + Math.sin(t * 14) * .25 : 1 + Math.abs(Math.sin(t * 3)) * .2); P.core.rotation.z = t * 2;
      P.head.position.y = 3.4 + (ph === 3 ? g * .6 : 0); P.head.scale.setScalar(ph === 1 ? 1 : ph === 2 ? 1 + g * .2 : 1.2 + g * .35); P.head.rotation.set(kneel * .5, Math.sin(t * .9) * .2, cracked ? Math.sin(t * 8) * .25 : 0);
      P.ring.visible = ph > 1; P.ring.rotation.y = t * (ph === 3 ? 2.2 : 1);
      P.shards.forEach((s, k) => { const a = k / 10 * TAU, r = (3.4 + (ph === 3 ? Math.sin(t * 3 + k) : 0)) * Math.max(.05, ph === 2 ? g : 1); s.position.set(Math.sin(a) * r, Math.sin(t * 2.5 + k) * .6 + (ph === 3 ? 1 : 0), Math.cos(a) * r); s.rotation.set(t + k, t * 2, 0); s.visible = ph > 2 || k % 2 === 0; });
      const live = !dead && F.b.intro <= 0;
      let holding = false;
      P.balls.forEach((b, n) => {
        const q = live && S.st === 0 ? ball(F, n) : null;
        b.g.visible = b.mark.visible = !!q;
        if (!q) return;
        const hot = q.left < 2, beat = Math.sin(t * (hot ? 26 : 8));
        b.g.position.set(q.x, q.y, q.z); b.g.rotation.set(q.mode === 1 || q.mode === 4 ? t * 9 : 0, t * (hot ? 6 : 1), n);
        b.g.scale.setScalar((q.mode === 3 ? .85 : 1) * (1 + beat * (hot ? .2 : .06)));
        // the ring is how far the bang reaches, filling as the fuse burns down
        const floor = q.mode === 1 || q.mode === 4 ? [S['u' + n], S['w' + n]] : [q.x, q.z];
        b.mark.position.set(floor[0], .08, floor[1]); b.mark.scale.setScalar(2.6); b.mark.userData.fill.material.opacity = .08 + (1 - clamp(q.left / 6, 0, 1)) * .4 + (hot ? beat * .12 : 0);
        if (q.mode === 3 && F.sorted()[S['h' + n] - 1] === me) holding = true;
        const sec = Math.ceil(q.left);
        if (F.changed('tick' + n, sec) && sec <= 3 && sec > 0) { F.float(q.x, q.y + 1.2, q.z, String(sec), '#fff36b'); F.tone(1200 - sec * 120, 1200 - sec * 120, .08, 'square', .14); }
        if (Math.random() < dt * (hot ? 50 : 16)) F.emit(q.x, q.y + .7, q.z, ['#ffd23d', '#ffffff', '#ff7a1a'], { n: 2, speed: 1.5, up: 2, life: .35, size: .18 });
      });
      P.reach.visible = holding; if (holding) P.reach.position.set(S.bx, .06, S.bz + 2);
      if (F.changed('booms', S.booms) && live) { burst(F, S.ex, .8, S.ez, ['#ff7a1a', '#ffd23d', '#ffffff'], 110, 12); F.shake(.7); F.tone(90, 30, .7, 'sawtooth', .26); }
      if (F.changed('cracks', S.cracks) && live && S.cracks) { F.float(S.bx, 8, S.bz, 'CRACK ' + S.cracks + '/' + NEED[ph - 1], '#ffd23d'); ctx.callout?.('HIS CHEST SPLITS! AGAIN!'); }
      if (F.changed('grabs', S.grabs) && live) F.tone(500, 800, .12, 'square', .14);
      if (F.changed('throws', S.throws) && live) F.tone(300, 900, .2, 'triangle', .16);
      if (F.changed('swats', S.swats) && live) { F.say('Pyroklast', ['HAH! NOT COOKED!', 'BACK TO YOU!', 'TOO SOON!'][Math.floor(rand(0, 3))], '#ff8a3a'); F.tone(200, 700, .2, 'square', .18); F.shake(.4); }
      if (F.changed('st', S.st) && !dead) {
        if (S.st === 1) { burst(F, S.bx, 4, S.bz + 2, ['#ffd23d', '#ffffff', '#ff5a10'], 180, 13); F.shake(1); F.say('Pyroklast', 'GRAAH! MY CHEST!', '#ff8a3a'); ctx.callout?.('CRACKED OPEN! BONK THE CORE!'); F.tone(80, 30, 1.4, 'sawtooth', .24); }
        if (S.st === 2) { F.tone(80, 320, 1.2, 'sawtooth', .2); F.shake(.6); }
      }
      if (live && Math.random() < dt * 8) F.emit(S.bx + rand(-2.5, 2.5), rand(.5, 5), S.bz + rand(-1, 1), ['#ff6a1f', '#ffd23d'], { n: 1, speed: .3, up: 3, g: -2, life: .8, size: .2 });
    }
    return small({
      pips: 9, name: 'Pyroklast', title: 'The Molten Titan', color: '#ff6a1f', radius: 2, height: 5, final: true, at: [HOME[0], 0, HOME[1]], map, build, play, draw,
      moves: dangers('#ff6a1f'),
      extra: ['cracks', 'booms', 'returns', 'serve', 'who', 'grabs', 'throws', 'swats', 'pass', 'ex', 'ez', 'm0', 'x0', 'z0', 'u0', 'w0', 't0', 'd0', 'f0', 'h0', 'm1', 'x1', 'z1', 'u1', 'w1', 't1', 'd1', 'f1', 'h1'],
      pipY: [9.6, 10, 12.6], cam: { dist: 17.5, pitch: .56, lift: 4.2 }, shot: { near: 11, far: 24, look: () => [0, 4, -5] },
      hello: 'MY FIRE! MY MOUNTAIN! HOLD THIS!', bye: 'Warm... somebody... keep it... warm...',
      won: ['BOOM!', 'The fire settles down'],
      stages: [['FOUR ARMS', 'He swats back bombs thrown too early', 'Pyroklast', 'Four hands! Nothing gets past!'], ['ERUPTION', 'Two bombs at once, shorter fuses', 'Pyroklast', 'NOW THE WHOLE MOUNTAIN PLAYS!']],
      weak: F => F.S.st === 1 && F.S.stT > .5 && F.S.hits < 2 ? { x: F.S.bx, z: F.S.bz + 2.4, r: 1.9, height: 3 } : null,
      hud: F => {
        if (F.S.st === 1) return 'His chest is open! BONK THE CORE!';
        if (F.S.st === 2) return 'He is closing up!';
        const i = F.sorted().indexOf(F.me()) + 1, n = [0, 1].find(k => F.S['m' + k] === 3 && F.S['h' + k] === i);
        if (n === undefined) return 'Walk into a bomb to pick it up' + (NEED[F.S.ph - 1] > 1 ? ' (cracks ' + F.S.cracks + '/' + NEED[F.S.ph - 1] + ')' : '');
        const left = Math.max(0, F.S['f' + n] - F.S.t);
        return (HOT[F.S.ph - 1] && left > HOT[F.S.ph - 1] ? 'Wait... ' : 'Swing to THROW at him! ') + Math.ceil(left);
      }
    });
  })();

  return { wyrm, titan };
}
