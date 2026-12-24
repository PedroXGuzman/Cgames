// New set pieces, part B: turning memory stairs, the silver tray chase, falling swords, the mine cart,
// the folding valley, the reflection race, the sliding table and the skipping roots. Shell: setpieces_a.js.
import { pieceKit } from './setpieces_a.js';

// two red eyes on the front of a creature
const eyes2 = l => { for (const s of [-1, 1]) l.box(s * .17, .7, .98, .13, .12, .05, '#ff2a4a'); };

export function createSetpiecesB(ctx) {
  const K = pieceKit(ctx);
  const { THREE, TAU, clamp, lerp, wrap, noise, tone, chime, thud, puff, party, alive, head, near, hopping, model, group, ring, scroller, piece, stageMap, camera, looks } = K;
  const DEFS = {};

  /* ============ that_night: the stairs that turn, and what happened ============ */
  const COR = [[-7, 0, 7], [7, 4, 7], [7, 8, -7], [-7, 12, -7], [-7, 16, 7]];
  const flightAt = (i, d) => {                                   // a point d units along flight i, on its slope
    const a = COR[i], b = COR[i + 1], u = d / 14;
    return [lerp(a[0], b[0], u), +lerp(a[1], b[1], clamp((d - 2.4) / 9.2, 0, 1)).toFixed(3), lerp(a[2], b[2], u)];
  };
  const PARTS = [];                                              // flights 2 and 3 have a broken step to Roll over
  for (let i = 0; i < 4; i++) {
    if (i === 1 || i === 2) {                                    // level across the broken step
      const at = d => { const p = flightAt(i, d); p[1] = COR[i][1] + 2; return p; };
      PARTS.push({ i, id: 'f' + i + 'a', a: COR[i], b: at(6.2), flatA: 2.2, open: true }, { i, id: 'f' + i + 'b', a: at(7.8), b: COR[i + 1], flatB: 2.2, open: true });
    }
    else PARTS.push({ i, id: 'f' + i, a: COR[i], b: COR[i + 1], flatA: 2.4, flatB: 2.4 });
  }
  const LINES = ['Thirty little ones. One pot.', '"Wait there, love."', '"I will call when there is enough."', 'I never called.'];
  DEFS.that_night = {
    name: 'The Turning Stair', hint: 'Climb before the bell turns the stair', items: [], seconds: 75,
    stage: () => stageMap({
      name: 'Stairs To Nowhere', sky: ['#06040e', '#2a2048'], fog: [20, 64], sun: '#b8a8ff', light: [.58, .52, .82], floorY: -14, abyss: 'stars', colors: ['#06040e', '#1a1434', '#c8b8ff'],
      start: [-7, 0, 7], palette: { top: '#8a7aa8', side: '#54487a', under: '#2a2444', trim: '#d8c8ff', pattern: 'stone' },
      pieces: [...COR.map((c, i) => ({ k: 'disc', x: c[0], y: c[1], z: c[2], r: 2.7 })), ...PARTS.map(p => ({ k: 'ramp', id: p.id, a: p.a, b: p.b, w: 3.2, flatA: p.flatA ?? 0, flatB: p.flatB ?? 0, open: true }))],
      art(a) {
        for (let i = 0; i < 16; i++) a.box(0, -14 + i * 2, 0, 2.6, 2, 2.6, i % 2 ? '#3a3258' : '#44395f', 'brick');
        for (let i = 0; i < 46; i++) { const an = a.rr(0, TAU), r = a.rr(15, 30), x = Math.sin(an) * r, z = Math.cos(an) * r, y = a.rr(-10, 24); a.box(x, y, z, a.rr(1.5, 4), .4, 1.4, '#4a3e6a', 'stone', 0, an, a.rr(-.3, .3)); if (i % 3 === 0) a.glow(x, y + .8, z, .2, .9, .2, '#ffd66a'); }
        for (let i = 0; i < 70; i++) a.glow(a.rr(-44, 44), a.rr(-8, 36), -40, .18, .18, .18, '#e8e0ff');
        for (let i = 0; i < 4; i++) a.sparkle(a.rr(-8, 8), a.rr(2, 16), a.rr(-8, 8), 5, ['#d8c8ff'], 1.2, .2);
      }
    }),
    make() {
      let pics = [], door, bell, spin = 0, turns = 0;
      const PER = S => S[1] >= 2 ? 8.4 : 6.4;
      const open = S => (S[2] % PER(S)) < PER(S) - 2.5;
      const levelOf = q => COR.reduce((b, c, i) => Math.hypot(q.x - c[0], q.z - c[2]) < 2.9 && Math.abs(q.y - c[1]) < .6 ? i : b, -1);
      const m = piece({
        n: 8, title: 'THE TURNING STAIR', how: 'Climb. Get to a landing before the bell', color: '#c8b8ff', who: 'Yesterday Yorick', failWord: 'BACK YOU GO', easier: 'The bell slows. More time on each flight.', winWord: 'THE DOOR OPENS', winSub: 'He waited really well',
        demo: { from: [-5, 0, 7], to: [1, 1, 7], act: 'walk', label: 'CLIMB' },
        cp: S => [COR[S[3]][0], COR[S[3]][1], COR[S[3]][2]], kill: S => COR[S[3]][1] - 3,
        rollback: S => { S[3] = Math.max(0, S[3] - 1); },
        foes: [{ n: 4, every: 3.8, speed: 3.2, dmg: 9, push: 9, name: 'OLD SHADOWS!', word: 'BOO!', color: '#c8b8ff', ring: '#c8b8ff',
          count: (S, h) => S[2] < 4 ? 0 : 1 + Math.floor(h / 2) + (S[3] >= 2 ? 1 : 0),
          from: (S, i) => { const c = COR[Math.min(4, S[3] + 1)]; return { x: c[0] * (i % 2 ? 1.8 : .2), y: c[1] + 1, z: c[2] * (i % 2 ? .2 : 1.8) }; },
          look: looks.wisp('#7a5ac8') }],
        build(root) {
          const paint = [
            b => { b.box(0, -.3, 0, .9, .6, .2, '#3a3a44', 'metal'); for (let i = 0; i < 9; i++) b.box(-1.4 + i * .35, -.8 + (i % 2) * .2, .05, .22, .4, .1, '#8ac878'); },
            b => { b.box(-.5, 0, 0, 1, 1.8, .1, '#5a3a22', 'wood'); b.box(.7, -.6, .05, .4, .6, .1, '#8ac878'); b.box(.7, -.15, .05, .5, .4, .1, '#8ac878'); },
            b => { b.box(0, -.4, 0, 2.6, .2, .1, '#8a6a3a', 'wood'); for (let i = 0; i < 6; i++) { b.box(-1.1 + i * .44, -.1, .05, .3, .3, .1, '#e8d8a8'); b.box(-1.1 + i * .44, .3, .05, .22, .26, .1, '#8ac878'); } },
            b => { b.box(0, 0, 0, 1.3, 2, .1, '#3a2414', 'wood'); b.box(.9, -.85, .06, .5, .3, .1, '#d8d0c0', 'bone'); }
          ];
          paint.forEach((fn, k) => {
            const c = COR[k + 1], g = group(root, c[0], c[1] + 4.2, c[2]);
            g.scale.setScalar(1.5);
            model(g, (b, l) => { b.box(0, 0, -.1, 3.6, 2.8, .1, '#d8b060', 'wood'); b.box(0, 0, -.03, 3.2, 2.4, .06, '#e8dcc0', 'cloth'); fn(b); for (const s of [-1, 1]) l.box(s * 2.1, .4, 0, .25, .5, .25, '#ffd66a'); });
            pics.push(g);
          });
          door = group(root, COR[4][0], COR[4][1], COR[4][2] + 2.4);
          model(door, (b, l) => { for (const s of [-1, 1]) b.box(s * 1.2, 1.6, 0, .4, 3.2, .4, '#8a6a4a', 'wood'); b.box(0, 3.4, 0, 2.8, .4, .5, '#8a6a4a', 'wood'); l.box(0, 1.6, .2, 2, 3.1, .08, '#ffd68a'); b.box(1.5, .14, -.7, .6, .26, .6, '#d8d0c0', 'bone'); });
          door.userData.leaf = group(door, -1, 0, 0); model(door.userData.leaf, b => { b.box(1, 1.6, 0, 2, 3.1, .18, '#6a4428', 'wood'); b.box(1.7, 1.5, -.12, .14, .14, .1, '#ffd66a', 'metal'); }, true);
          bell = group(root, 0, 19, 0);
          model(bell, b => { b.box(0, 0, 0, 2, 1.8, 2, '#c8a050', 'metal'); b.box(0, -1.1, 0, 2.8, .5, 2.8, '#c8a050', 'metal'); b.box(0, -1.7, 0, .5, .8, .5, '#4a3a28', 'metal'); b.box(0, 2, 0, .3, 2.4, .3, '#4a3a28', 'metal'); });
        },
        host(dt, hits, api) {
          const S = api.S, A = alive(), lv = A.map(levelOf), reached = Math.max(S[3], ...lv);
          if (reached > S[3]) { S[3] = reached; S[4] = S[2]; }
          if (S[3] === 4 && near(door.position.x, door.position.z - 1, 2, COR[4][1]).length && S[2] - S[4] > 1.5) m.win();
        },
        local(dt, me, api) {
          if (levelOf(me) < 0 && !open(api.S) && me.y > -2) {       // caught on a flight when it turns
            const on = ctx.layers.ground(me.x, me.z, me.y);
            if (!on) api.fall('THE STAIR TURNED!');
          }
        },
        react(P, api) {
          const S = api.S;
          if (open(P) && !open(S) && S[0] === 1) { tone(180, 178, 1.6, 'sine', .22); tone(360, 356, 1.2, 'sine', .08); ctx.shake(.3); turns++; }
          if (S[3] > P[3]) { chime(262 * (1 + S[3] * .12), .08); ctx.say('Gran', LINES[S[3] - 1], '#ffd9a0'); ctx.banner(LINES[S[3] - 1], S[3] === 4 ? 'The door, and the small bowl' : '', '#ffd9a0'); }
        },
        view(dt, t, api) {
          const S = api.S, o = open(S) || S[0] !== 1;
          for (const p of PARTS) api.show(p.id, o || S[11] > 0 || p.i < S[3] - 1);
          spin = lerp(spin, turns * Math.PI / 2, 1 - Math.exp(-3 * dt));
          pics.forEach((g, i) => { g.visible = S[3] === i + 1 && !S[7]; g.position.y = COR[i + 1][1] + 4 + Math.sin(t * 2) * .15; g.rotation.y = [-Math.PI / 2, 0, Math.PI / 2, Math.PI, Math.PI * 1.25][S[3]] ?? 0; });
          bell.rotation.z = o ? 0 : Math.sin(t * 9) * .5; bell.rotation.y = spin;
          door.userData.leaf.rotation.y = S[7] ? -2 : -Math.min(2, Math.max(0, S[7]) * 3);
        },
        hud: S => S[3] >= 4 ? 'Walk up to the door' : open(S) ? `Climb to the next memory! Bell in ${Math.ceil(PER(S) - 2.5 - S[2] % PER(S))}` : 'BONG! Stay on the landing',
        target: S => S[3] >= 4 ? { x: COR[4][0], y: 16, z: COR[4][2] + 1.4 } : { x: COR[S[3] + 1][0], y: COR[S[3] + 1][1], z: COR[S[3] + 1][2] },
        centre: () => ({ x: -7, y: 16, z: 7 }),
        camera: S => { const me = ctx.me ?? { x: -7, y: 0, z: 7 }; return camera({ x: me.x * .75, y: me.y + 1, z: me.z * .75 }, 12, .74, [-Math.PI / 2, 0, Math.PI / 2, Math.PI, Math.PI * 1.25][S[3]] ?? 0); }
      });
      return m;
    }
  };

  /* ============ chair_chase: silver trays across the lava ============ */
  DEFS.chair_chase = {
    name: 'Chairs On The Run', hint: 'Lean forward, bonk their stacks', items: [], seconds: 75,
    stage: () => stageMap({
      name: 'The Lava Run', sky: ['#14040c', '#a8300c'], fog: [34, 100], sun: '#ffb060', light: [1, .72, .56], floorY: -6, abyss: 'lava', colors: ['#a81e04', '#ff5a10', '#ffd23a'],
      start: [0, 0, 1], palette: { top: '#c8ccd8', side: '#8a8ea0', under: '#54586a', trim: '#f4f6ff', pattern: 'metal' },
      pieces: [{ k: 'disc', id: 'tA', x: 0, y: 0, z: 0, r: 4.4, open: true }, { k: 'disc', id: 'tB', x: 0, y: 0, z: -10.5, r: 4.4, open: true }],
      art(a) {
        for (let i = 0; i < 14; i++) a.sparkle(a.rr(-18, 18), -5, a.rr(-28, 14), 4, ['#ffd23a', '#ff5a10'], 3, 3);
        for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1; a.far(s * a.rr(20, 34), a.rr(-6, 4), a.rr(-44, 30), a.rr(4, 9), a.rr(6, 18), a.rr(4, 9), '#2a1418', 'crack'); }
        a.far(0, 8, -44, 22, 30, 4, '#3a1a1a', 'stone').glow(0, 16, -41.6, 7, 9, .2, '#ff8a2a');
      }
    }),
    make() {
      let rocks, foe, pump, pumpT = 9, lastPump = -9, stacks = [], home = [], homeT = 9, homeFrom = null, sunk = 0;
      const CZ = i => i ? -10.5 : 0;
      const PUMP = 2.1;
      const foePos = S => ({ x: (S[7] || 1) * 6.3, y: 0, z: CZ(S[3]) + S[4] });
      const chairAt = S => { const p = foePos(S); return { x: p.x - Math.sign(p.x) * 1.4, y: 0, z: p.z }; };
      const reach = S => Math.abs(S[4]) < (S[1] >= 2 ? 4 : 3.1);
      const chair = (b, x, y, z, r) => { b.box(x, y + .3, z, .7, .12, .7, '#c8502a', 'wood', 0, r, 0); b.box(x, y + .72, z - .3, .7, .8, .12, '#c8502a', 'wood', 0, r, 0); b.box(x - .25, y + .1, z, .1, .4, .1, '#7a2a14'); b.box(x + .25, y + .1, z, .1, .4, .1, '#7a2a14'); };
      const m = piece({
        n: 12, title: 'CHAIRS ON THE RUN', how: 'BONK the bellows to catch up. Then their chairs!', color: '#ffb347', who: 'Ash Gertie', failWord: 'DUNKED!', easier: 'The waiters tire. Wider reach.', winWord: 'CHAIRS HOME!', winSub: 'The throne stands bare',
        demo: { from: [-1.4, 0, 1], to: [0, 0, 2], act: 'bonk', label: 'BONK THE BELLOWS' }, kill: () => -2,
        cp: S => [0, 0, CZ(S[3]) + 1], back: S => [0, 0, CZ(S[10] ? 1 - S[3] : S[3]) + 1],
        rollback: S => { S[5] = Math.max(0, S[5] - 2); S[4] = -10; S[9] = 0; S[10] = 0; },
        foes: [
          { kind: 'lob', n: 3, every: 3.2, first: 5, dmg: 10, push: 6, color: '#f4f6ff', word: 'CRASH!', ring: '#ff8a2a', flight: 1.15,
            count: (S, h) => 1 + Math.floor(h / 2) + (S[5] >= 4 ? 1 : 0), from: S => { const p = foePos(S); return { x: p.x, y: 2, z: p.z }; },
            look: (b, l) => { b.box(0, 0, 0, 1, .12, 1, '#f4f6ff', 'plain'); b.box(0, 0, 0, 1, .11, 1, '#d8dcf0', 'plain', 0, .785, 0); l.box(0, .1, 0, .5, .06, .5, '#ffd66a'); b.box(0, .4, 0, .14, .7, .14, '#c8c8d8', 'metal', .3); } },
          { n: 2, every: 6, first: 6, speed: 3, dmg: 9, push: 6.5, name: 'LAVA IMPS!', word: 'SIZZLE!', color: '#ff5a10', ring: '#ff5a10', scale: 1.6,
            count: (S, h) => S[5] < 2 ? 0 : h > 2 || S[5] >= 5 ? 2 : 1, from: (S, i) => ({ x: i ? 8 : -8, y: -2, z: CZ(S[3]) - 2 }), look: looks.critter('#ff5a10', '#8a1c04') }
        ],
        build(root) {
          rocks = scroller(root, 9, 7, -48, (b, l, i) => { for (let j = 0; j < 4; j++) { const x = (j % 2 ? 1 : -1) * (11 + noise(i, j) * 8); b.box(x, -5.4, j * 2 - 4, 1 + noise(j, i) * 3, 1 + noise(i, j + 5) * 2, 1 + noise(i, j + 9) * 2, '#3a1c18', 'crack', noise(i), noise(j), 0); } for (let j = 0; j < 8; j++) l.box((noise(i, j + 20) - .5) * 30, -5.8, (noise(i, j + 30) - .5) * 8, .3, .15, 2, '#ffd23a'); });
          pump = group(root);
          model(pump, (b, l) => { b.box(0, .2, 0, 1.6, .4, 1.1, '#8a4a22', 'wood'); b.box(0, .6, 0, 1.4, .45, .9, '#c8302a', 'cloth'); b.box(0, .95, 0, 1.6, .22, 1.1, '#ffb347', 'wood'); b.box(0, .25, .9, .4, .35, .8, '#54586a', 'metal'); l.box(0, 1.09, 0, .7, .06, .7, '#fff2a8'); });
          foe = group(root);
          foe.scale.setScalar(1.35);
          model(foe, (b, l) => {
            for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; l.box(Math.sin(a) * 2.1, -.2, Math.cos(a) * 2.1, .9, .2, .3, '#f4f6ff', 'plain', 0, a, 0); }
            b.box(0, -.45, 0, 3.8, .4, 3.8, '#b8bccc', 'metal'); b.box(0, -.46, 0, 3.8, .38, 3.8, '#c8ccd8', 'metal', 0, .785, 0);
            b.box(.6, .6, .8, .8, 1.1, .5, '#141420', 'cloth'); b.box(.6, 1.4, .8, .7, .55, .6, '#d8c8ff'); l.box(.45, 1.45, 1.12, .12, .1, .04, '#201038'); l.box(.75, 1.45, 1.12, .12, .1, .04, '#201038'); b.box(.6, .8, 1.08, .2, .5, .06, '#ffffff', 'cloth');
          });
          const st = group(foe, -.8, 0, 0);
          for (let i = 0; i < 3; i++) stacks.push(model(st, b => chair(b, 0, -.2 + i * .95, 0, i * .7)));
          for (let i = 0; i < 8; i++) home.push(model(root, b => chair(b, 0, 0, 0, i)));
          const f = group(root);
          model(f, (b, l) => { for (let i = 0; i < 9; i++) l.box(-4 + i, .06, -4.8, .5, .06, .3, '#8aff9a'); });
          foe.userData.line = f;
        },
        host(dt, hits, api) {
          const S = api.S, A = alive(), cz = CZ(S[3]);
          if (!S[7]) { S[7] = 1; S[4] = -10; }
          // every hit on the bellows surges the tray; left alone, the waiter pulls ahead
          if (!S[10] && S[2] - lastPump > .3 && hits.some(h => Math.hypot(h.x, h.z - (cz + PUMP)) < 1.9)) { lastPump = S[2]; S[4] += 2.8; }
          S[4] = clamp(S[4] - (api.easy ? 1.3 : 2.1) * dt, -16, 6);
          if (reach(S) && S[2] - S[8] > .5) { const p = chairAt(S); if (hits.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 3)) { S[8] = S[2]; if (++S[5] >= 8) m.win(); else { S[7] = -S[7]; S[4] = -9; } } }
          // this tray heats up and sinks; a fresh one comes alongside
          S[9] += dt;
          if (!S[10] && S[9] > (api.easy ? 18 : 12)) { S[10] = 1; S[9] = 0; }
          if (S[10] && S[9] > 4.5) { if (A.some(q => Math.abs(q.z - cz) < 4.4 && q.y < -.3)) S[6]++; S[3] = 1 - S[3]; S[10] = 0; S[9] = 0; if (S[6] >= 2 && S[1] < 2) S[1] = 2; }
        },
        local(dt, me, api) {
          const S = api.S;
          if (S[10] && S[9] > 3.8 && Math.abs(me.z - CZ(S[3])) < 4.4) api.fall('DUNKED!');
        },
        react(P, api) {
          const S = api.S;
          if (S[4] > P[4] + 1.5 && S[5] === P[5] && !S[10]) { pumpT = 0; tone(160, 520, .22, 'sawtooth', .1); puff(0, .6, CZ(S[3]) + PUMP + 1.2, ['#ffb347', '#fff2a8'], 18, 7, 1, .2, .5); }
          if (S[5] > P[5]) { homeT = 0; homeFrom = chairAt(P); chime(400 + S[5] * 50, .12); ctx.shake(.4); puff(homeFrom.x, 1.4, homeFrom.z, ['#c8502a', '#ffd66a', '#ffffff'], 40, 8, 6); ctx.floatText(homeFrom.x, 3, homeFrom.z, S[5] + ' OF 8 STACKS', '#ffd66a'); }
          if (S[10] && !P[10]) { ctx.callout('ROLL TO THE FRESH TRAY!'); tone(500, 120, .8, 'sawtooth', .12); ctx.say('Nib', 'This tray is melting! Roll across!', '#ffd66a'); }
          if (reach(S) && !reach(P) && S[0] === 1) tone(700, 1100, .14, 'triangle', .1);
        },
        view(dt, t, api) {
          const S = api.S, cur = S[3], next = 1 - cur, sink = S[10] ? clamp((S[9] - 1.6) / 2.8, 0, 1) : 0;
          rocks(S[2] * 7);
          homeT += dt; pumpT += dt;
          pump.position.set(0, cur === 1 ? -sunk * 0 : 0, CZ(cur) + PUMP); pump.position.y = S[10] ? -sink * 2.4 : 0; pump.scale.y = pumpT < .25 ? .6 : 1;
          if (!S[10]) { api.show(cur ? 'tB' : 'tA', true); api.show(next ? 'tB' : 'tA', false); }
          else { api.show('tA', true); api.show('tB', true); }
          const y = Math.round(-sink * 2.4 * 10) / 10;
          if (y !== sunk) { sunk = y; api.move(cur ? 'tB' : 'tA', { y }); }
          if (!S[10]) api.move(next ? 'tB' : 'tA', { y: 0 });
          const p = foePos(S);
          foe.visible = S[7] !== 0 && !S[11]; foe.position.set(p.x, Math.sin(t * 3) * .1, p.z); foe.rotation.y = (S[7] > 0 ? 0 : Math.PI) * 0;
          foe.children[0].scale.x = 1; stacks.forEach((s, i) => s.visible = i < 3); foe.children[1].position.x = -(S[7] || 1) * .8;
          foe.userData.line.visible = reach(S) && S[0] === 1 && !S[11]; foe.userData.line.position.z = p.z + 4.8;
          home.forEach((g, i) => {
            g.visible = i < S[5];
            if (!g.visible) return;
            const u = i === S[5] - 1 ? clamp(homeT / 1, 0, 1) : 1, hx = -3 + (i % 4) * 2, hz = 6.5 + Math.floor(i / 4) * 1.6, f = homeFrom ?? { x: hx, z: hz };
            g.position.set(lerp(f.x, hx, u), Math.sin(u * Math.PI) * 4 + (u < 1 ? 0 : -1.6), lerp(f.z, hz + CZ(cur), u));
          });
        },
        hud: S => S[10] ? 'ROLL to the fresh tray!' : reach(S) ? `ALONGSIDE! Bonk the chairs ${S[5]}/8` : `BONK the bellows to catch up ${S[5]}/8`,
        target: S => S[10] ? { x: 0, y: 0, z: CZ(1 - S[3]) } : reach(S) ? chairAt(S) : { x: 0, y: 0, z: CZ(S[3]) + PUMP },
        centre: S => ({ x: 0, y: 0, z: CZ(S[3]) }),
        camera: S => camera({ x: 0, y: .3, z: CZ(S[3]) - 2 - (S[10] ? (1 - S[3] * 2) * 3 : 0) }, 14, .78)
      });
      return m;
    }
  };

  /* ============ domino_dash: the great swords topple ============ */
  const SW = [[0, 0, 30], [6, 0, 19], [-6, 0, 8], [6, 0, -3], [-6, 0, -14], [6, 0, -25], [0, 0, -36]];
  const NOTCH = [1, 3, 4];
  const bladeAt = (k, u) => [lerp(SW[k][0], SW[k + 1][0], u), 0, lerp(SW[k][2], SW[k + 1][2], u)];
  const BLADE = [];
  for (let k = 0; k < 6; k++) {
    if (NOTCH.includes(k)) BLADE.push({ k, id: 'bl' + k + 'a', a: SW[k], b: bladeAt(k, .44), open: true }, { k, id: 'bl' + k + 'b', a: bladeAt(k, .56), b: SW[k + 1], open: true });
    else BLADE.push({ k, id: 'bl' + k, a: SW[k], b: SW[k + 1] });
  }
  const progress = q => {                                       // blade number plus how far along it
    let best = 0, d = 1e9;
    for (let k = 0; k < 6; k++) { const a = SW[k], b = SW[k + 1], vx = b[0] - a[0], vz = b[2] - a[2], u = clamp(((q.x - a[0]) * vx + (q.z - a[2]) * vz) / (vx * vx + vz * vz), 0, 1), e = Math.hypot(q.x - a[0] - vx * u, q.z - a[2] - vz * u); if (e < d) { d = e; best = k + u; } }
    return best;
  };
  DEFS.domino_dash = {
    name: 'The Falling Swords', hint: 'Run the blades. Roll the notches', items: [], seconds: 60,
    stage: () => stageMap({
      name: 'Graveyard Of Giant Blades', sky: ['#2a2440', '#d88a5a'], fog: [34, 100], sun: '#ffd0a0', light: [.95, .8, .72], floorY: -10, abyss: 'dark', colors: ['#1a1420', '#3a2a34', '#c87a5a'],
      start: [0, 0, 31], palette: { top: '#c8d0e0', side: '#8a92a8', under: '#4a5064', trim: '#fff2c0', pattern: 'metal' },
      pieces: [...SW.map((p, i) => ({ k: 'disc', id: 'n' + i, x: p[0], y: 0, z: p[2], r: i === 0 ? 3.4 : 2.6, open: true })), ...BLADE.map(p => ({ k: 'ramp', id: p.id, a: p.a, b: p.b, w: 3.4, open: true })), { k: 'ramp', a: SW[6], b: [0, -2.6, -44], w: 3.4, flatA: 2.8 }, { k: 'deck', x: 0, y: -2.6, z: -44.2, w: 7, d: 1.6 }],
      art(a) {
        for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, x = s * a.rr(13, 28), z = a.rr(-42, 34), h = a.rr(6, 16), tilt = a.rr(-.35, .35); a.box(x, -10 + h / 2, z, a.rr(.9, 1.8), h, .4, '#9aa2b8', 'metal', 0, a.rr(0, 3), tilt); a.box(x - Math.sin(tilt) * h / 2, -10 + h, z, 3.4, .6, .8, '#c8a050', 'metal', 0, 0, tilt); a.box(x - Math.sin(tilt) * (h / 2 + 1.2), -8.8 + h, z, .6, 2, .6, '#6a3a2a', 'cloth', 0, 0, tilt); }
        a.box(0, -.2, -44.6, .3, 4.8, .3, '#8a6a4a', 'wood').box(1.3, 1.6, -44.6, 2.4, 1.4, .1, '#d8483a', 'cloth').glow(0, 2.4, -44.6, .5, .5, .5, '#ffd66a', 0, 0, .785);
      }
    }),
    make() {
      let swords = [], shadows = [], strikeHit = -1;
      const fallDur = S => S[1] >= 2 ? 1.6 : 1.05;
      const fallU = S => S[3] >= 6 ? 0 : clamp((S[2] - S[4]) / fallDur(S), 0, 1);
      const falling = S => S[4] > .01 && S[3] < 6 && S[2] >= S[4];      // .001 means: waiting for a goblin to get there
      const spot = k => bladeAt(k, .72);
      const m = piece({
        n: 12, title: 'THE FALLING SWORDS', how: 'Run the fallen blades. ROLL the notches', color: '#ffd66a', who: 'Squire Nettle', failWord: 'CLATTER!', easier: 'The old swords fall slower and hold longer.', winWord: 'THROUGH!', winSub: 'Right to the hero\'s banner',
        demo: { from: [-1.4, 0, 31], to: [3, 0, 24], act: 'roll', label: 'ROLL THE NOTCHES' }, kill: () => -5,
        cp: S => [SW[S[6]][0], 0, SW[S[6]][2]],
        back: S => { const p = SW[Math.min(S[3], Math.max(S[6], Math.ceil(S[7])))]; return [p[0], 0, p[2]]; },
        rollback: S => { S[7] = Math.max(0, S[6] - .9); S[5] = S[2]; },
        foes: [{ n: 4, every: 3.6, speed: 3.7, dmg: 8, push: 8, name: 'BLADE CROWS!', word: 'PECK!', color: '#ff6a5a',
          count: (S, h) => S[3] < 1 ? 0 : 1 + Math.floor(h / 2) + (S[3] >= 3 ? 1 : 0),
          from: (S, i) => { const p = SW[Math.min(6, S[3] + 1)]; return { x: p[0] + (i % 2 ? 9 : -9), y: 3, z: p[2] }; },
          look: looks.critter('#2a2438', '#4a3a5a') }],
        build(root) {
          for (let k = 0; k < 6; k++) {
            const a = SW[k], b = SW[k + 1], len = Math.hypot(b[0] - a[0], b[2] - a[2]), g = group(root, b[0], -.7, b[2]);
            g.rotation.y = Math.atan2(a[0] - b[0], a[2] - b[2]);
            const hinge = group(g);
            model(hinge, (bb, l) => { bb.box(0, 0, len / 2, 2.8, .5, len - .6, '#c8d4f0', 'metal'); bb.box(0, 0, len + .1, 2, .46, 2, '#c8d4f0', 'metal', 0, .785, 0); l.box(0, .28, len / 2, .4, .06, len - 2, '#6ac8ff'); for (const e of [-1, 1]) { l.box(e * 1.34, .26, len / 2, .14, .08, len - .8, '#ffffff'); bb.box(e * 3.2, .5, -.2, 1, 1.6, 1.1, '#e8b040', 'metal'); } bb.box(0, 0, -.2, 6.4, .9, 1.2, '#e8b040', 'metal'); bb.box(0, 0, -2, .9, .9, 3, '#8a3a2a', 'cloth'); l.box(0, 0, -3.9, 1.3, 1.3, 1.1, '#ff6a5a'); });
            swords.push({ g, hinge });
            const s = ring(root, '#ff4d5e', 1.7); const q = spot(k); s.position.set(q[0], .07, q[2]); shadows.push(s);
          }
        },
        host(dt, hits, api) {
          const S = api.S, A = alive(), pr = A.map(progress), far = Math.max(0, ...pr), low = Math.min(6, ...pr);
          if (!S[4]) S[4] = .4;
          // the sword S[3] is falling from S[4] on
          if (falling(S) && fallU(S) >= 1) { S[3]++; S[5] = S[2]; S[4] = 0.001; }
          if (S[4] === .001 && S[3] < 6 && far > S[3] - 1 + (S[3] > 1 ? .3 : .15)) S[4] = S[2] + .2;
          const node = Math.min(S[3], Math.floor(low + .12));
          if (A.length && node > S[6]) { S[6] = node; }
          if (S[5] && S[2] - S[5] > (api.easy ? 4.5 : 2.4)) S[7] = Math.min(Math.max(0, S[3] - 1), S[7] + dt * (api.easy ? .18 : .29));      // the old blades crumble after you
          if (near(0, -43.5, 3.4).some(q => q.y < -1.6)) m.win();
        },
        local(dt, me, api) {
          const S = api.S;
          if (falling(S) && S[3] > 0 && fallU(S) > .93 && strikeHit !== S[3]) {        // the next tip lands on the blade behind it
            const q = spot(S[3] - 1);
            strikeHit = S[3];
            if (Math.hypot(me.x - q[0], me.z - q[2]) < 2 && !hopping(K.mine())) {          // thrown off the side of the blade
              const a = SW[S[3] - 1], b = SW[S[3]], len = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / len, nz = (b[0] - a[0]) / len;
              const side = (me.x - q[0]) * nx + (me.z - q[2]) * nz >= 0 ? 10 : -10;
              api.knock(nx * side, nz * side, .36, 12);
            }
          }
          if (progress(me) < Math.floor(S[7]) - .05) api.fall('CUT OFF!');
        },
        react(P, api) {
          const S = api.S;
          if (falling(S) && !falling(P)) tone(500, 90, fallDur(S), 'sawtooth', .07);
          if (S[3] > P[3]) { thud(); ctx.shake(.7); const q = SW[S[3]]; puff(q[0], .3, q[2], ['#c8d0e0', '#a88a6a'], 40, 8, 3, .3); }
        },
        view(dt, t, api) {
          const S = api.S, gone = Math.floor(S[7]);
          for (const p of BLADE) api.show(p.id, p.k < S[3] && p.k >= gone);
          SW.forEach((_, i) => api.show('n' + i, i === 0 || i <= S[3]));
          swords.forEach((s, k) => {
            const u = k < S[3] ? 1 : k === S[3] && falling(S) ? fallU(S) : 0;
            s.hinge.rotation.x = -(1 - u * u) * 1.42;
            s.g.visible = k >= S[3];
          });
          shadows.forEach((s, k) => { s.visible = falling(S) && k === S[3] - 1; s.scale.setScalar(1.6 - fallU(S) * .6); });
        },
        hud: S => S[3] >= 6 ? 'Down the hilt to the banner!' : `Run the blades ${Math.min(6, S[6] + 1)}/6`,
        target: S => { const k = S[3] >= 6 && ctx.me && progress(ctx.me) > 5.9 ? 7 : Math.min(S[3], ctx.me ? Math.floor(progress(ctx.me) + .2) + 1 : 1); return k === 7 ? { x: 0, y: -2.6, z: -43.5 } : { x: SW[k][0], y: 0, z: SW[k][2] }; },
        centre: () => ({ x: 0, y: 0, z: -38 }),
        camera: () => { const me = ctx.me ?? { x: 0, y: 0, z: 30 }; return camera({ x: me.x * .8, y: me.y + 1.4, z: me.z - 6 }, 17, .56); }
      });
      return m;
    }
  };

  /* ============ mine_run: the cart, the points and the counting dragon ============ */
  DEFS.mine_run = {
    name: 'The Mine Run', hint: 'Bonk the points, Roll the beams', items: [], seconds: 75,
    stage: () => stageMap({
      name: 'Under The Hoard', sky: ['#0a0604', '#3a2414'], fog: [20, 62], sun: '#ffc870', light: [.8, .64, .5], floorY: -10, abyss: 'dark', colors: ['#080402', '#1a0e08', '#ffb347'],
      start: [0, 0, 0], pieces: [{ k: 'deck', x: 0, y: 0, z: 0, w: 6, d: 10, open: true }],
      palette: { top: '#8a5a30', side: '#5a3a20', under: '#2e1c10', trim: '#c8c8d8', pattern: 'wood' },
      art(a) {
        for (let i = 0; i < 12; i++) a.sparkle(a.rr(-9, 9), a.rr(-4, 4), a.rr(-20, 12), 3, ['#ffd66a', '#fff2a8'], 1.2, .1);
        for (const s of [-1, 1]) for (const e of [-1, 1]) a.box(s * 3.1, -.8, e * 3.4, .5, 1.6, 1.8, '#3a3a44', 'metal');
      }
    }),
    make() {
      let tunnel, dragon, head_, jaws = [], lever, arm, sign, beam, coins = [], cool = new Map(), coinT = [], flung = 0;
      const LEV = S => S[1] >= 2 ? 5.5 : 7.5;
      const leverZ = S => -20 + (S[2] - S[4]) * LEV(S);
      const beamZ = S => -26 + ((S[2] % 6) * 16);
      const levPos = S => ({ x: (S[5] || 1) * 3.9, y: 0, z: leverZ(S) });
      const m = piece({
        n: 12, title: 'THE MINE RUN', how: 'BONK the lever to open the track', color: '#ffd66a', who: 'Nervous Nigel', failWord: 'SHE GOT US!', easier: 'She stops to count more often. Slower cart.', winWord: 'WHEEE!', winSub: 'Over the chasm. She follows you to supper',
        demo: { from: [1.4, 0, 0], to: [2.6, 0, -.5], act: 'bonk', label: 'BONK THE LEVERS' }, cp: () => [0, 0, 0], kill: () => -4,
        rollback: S => { S[3] = 9; },
        foes: [
          { kind: 'lob', n: 3, every: 3.4, first: 7, dmg: 11, push: 6, color: '#ff8a2a', word: 'ROASTED!', ring: '#ff8a2a', flight: 1.2, arc: 5,
            count: (S, h) => 1 + Math.floor(h / 3) + (S[7] >= 2 ? 1 : 0), from: () => ({ x: 0, y: 2.6, z: 8 }),
            look: (b, l) => { l.box(0, 0, 0, .7, .7, .7, '#ff8a2a', 'plain', .5, .5, 0); l.box(0, 0, 0, .9, .4, .4, '#ffd23a', 'plain', 0, .7, .7); l.box(0, 0, 0, .4, .9, .4, '#ff3b1a'); } },
          { n: 2, every: 5, first: 8, speed: 4, dmg: 8, push: 8, name: 'CAVE BATS!', word: 'BITE!', color: '#b06bff',
            count: (S, h) => S[7] < 1 ? 0 : h > 2 || S[7] >= 3 ? 2 : 1, from: (S, i) => ({ x: i ? 5 : -5, y: 3, z: -16 }), look: looks.critter('#3a2a4a', '#1a1028') }
        ],
        build(root) {
          tunnel = scroller(root, 8, 9, -56, (b, l, i) => {
            for (const s of [-1, 1]) { b.box(s * 1.8, -1.8, 0, .2, .18, 8.02, '#b8bcc8', 'metal'); b.box(s * 7.6, 1, 0, 1.6, 9, 8.1, i % 2 ? '#4a3224' : '#553a28', 'stone'); b.box(s * 6.4, 1, -3, .6, 7, .6, '#8a5a30', 'wood'); l.box(s * 6.3, 2.6, -2.4, .3, .5, .3, '#ffb347'); for (let j = 0; j < 5; j++) l.box(s * (5 + noise(i, j)), -2.2, -3 + j * 1.5, .5, .2, .5, '#ffd66a', 'plain', 0, noise(j, i), 0); }
            b.box(0, 5.8, -3, 14, .6, .6, '#8a5a30', 'wood'); for (let j = 0; j < 6; j++) b.box(0, -2, j * 1.33 - 3.4, 4.8, .18, .45, '#3a2614', 'wood'); b.box(0, -2.8, 0, 14, 1, 8, '#24160c', 'stone');
          });
          dragon = group(root);
          head_ = group(dragon);
          model(head_, (b, l) => {
            b.box(0, 1, 0, 4, 2.2, 3.2, '#c8302a', 'scale'); b.box(0, .7, -2.2, 2.8, 1.2, 1.8, '#d84a30', 'scale'); for (const s of [-1, 1]) b.box(s * 1.6, 2.6, .6, .5, 1.6, .5, '#f0e0b0', 'bone', -.5, 0, s * .3);
            b.box(0, 2.3, -1.2, 1, .5, .3, '#e8e0d0'); b.box(0, 2.3, -1.4, .9, .12, .1, '#2a2a3a', 'metal');
            // her two eyes: big ones up at the corners of the brow, so they show from behind, above and the front
            for (const s of [-1, 1]) { l.box(s * 1.25, 2.3, -1.3, .92, .55, .82, '#ffe23a'); l.box(s * 1.25, 2.59, -1.3, .2, .05, .66, '#201008'); l.box(s * 1.25, 2.3, -1.73, .2, .44, .05, '#201008'); b.box(s * 1.25, 2.68, -.78, 1.14, .28, .4, '#8a1c18', 'scale', 0, 0, s * -.18); b.box(s * 3.4, .9, .8, 2.6, .24, 2.2, '#a82420', 'scale', 0, 0, s * .5); b.box(s * .6, 1.33, -2.9, .36, .08, .32, '#4a0a08'); }
            for (let i = 0; i < 6; i++) l.box(-1.2 + i * .48, .08, -2.9, .2, .5, .2, '#fff6e0');
          });
          jaws = group(head_, 0, -.2, 0); model(jaws, b => { b.box(0, 0, -1.6, 2.6, .5, 3, '#a82420', 'scale'); });
          lever = group(root);
          model(lever, (b, l) => { b.box(0, -.3, 0, 1, .6, 1, '#54586a', 'metal'); l.box(0, .1, 0, 1.1, .12, 1.1, '#ffd66a'); });
          arm = group(lever); model(arm, (b, l) => { b.box(0, .7, 0, .2, 1.4, .2, '#d8d8e8', 'metal'); l.box(0, 1.5, 0, .55, .55, .55, '#ff4d5e'); }, true);
          sign = group(root, 0, 0, -5.4);
          model(sign, (b, l) => { b.box(0, 2.6, 0, 3.4, 1.4, .2, '#5a3a20', 'wood'); });
          sign.userData.go = group(sign, 0, 2.6, .16); model(sign.userData.go, (b, l) => { l.box(0, 0, 0, 1.4, .3, .06, '#8aff9a'); for (const e of [-1, 1]) l.box(.55, e * .24, 0, .7, .24, .06, '#8aff9a', 'plain', 0, 0, -e * .8); });
          beam = group(root);
          model(beam, (b, l) => { b.box(0, .75, 0, 9, .5, .5, '#8a5a30', 'wood'); for (let x = -3; x <= 3; x += 1) l.box(x, .75, .28, .4, .5, .05, '#ffd66a'); });
          for (let i = 0; i < 6; i++) coins.push(model(root, (b, l) => l.box(0, 0, 0, .5, .5, .12, '#ffd66a')));
        },
        host(dt, hits, api) {
          const S = api.S;
          if (!S[5]) { S[5] = 1; S[4] = 2; S[3] = 9; S[6] = -1; }
          S[3] -= dt * (api.easy ? .18 : .3);
          const p = levPos(S);
          for (const h of hits) {
            if (Math.hypot(h.x - p.x, h.z - p.z) < 2.4) { if (S[6] !== S[5] && S[2] - S[8] > .4) { S[6] = S[5]; S[8] = S[2]; } }
            else if (h.z > 2 && S[2] - (cool.get(h.peer) ?? -9) > .9) { cool.set(h.peer, S[2]); S[3] = Math.min(10, S[3] + .8); S[10]++; }
          }
          const z = beamZ(S);
          for (const q of alive()) if (Math.abs(q.z - z) < .5 && !hopping(q) && S[2] - (cool.get('b' + q.peer) ?? -9) > 2 && S[2] > 5) { cool.set('b' + q.peer, S[2]); S[3] -= .8 / head(); }
          if (leverZ(S) > 7) {                                   // the junction: was the track open?
            if (S[6] === S[5]) { if (++S[7] >= 5) { m.win(); return; } S[3] = Math.min(10, S[3] + .5); } else { S[1]++; S[3] = 9; }
            S[9]++; S[5] = noise(S[9], 4) < .5 ? -1 : 1; S[6] = -S[5]; S[4] = S[2] + 1.5;
          }
          if (S[3] <= 0) { S[1]++; S[3] = 9; }
        },
        local(dt, me, api) {
          const S = api.S;
          if (Math.abs(me.z - beamZ(S)) < .6 && !hopping(K.mine()) && S[2] > 5) api.knock(0, 7.5, .36, 10);
        },
        react(P, api) {
          const S = api.S;
          if (S[8] !== P[8]) { tone(300, 700, .15, 'square', .14); const p = levPos(S); puff(p.x, 1.4, p.z, ['#8aff9a', '#ffffff'], 24, 5, 3); ctx.floatText(p.x, 2.4, p.z, 'OPEN!', '#8aff9a'); }
          if (S[10] > P[10]) { flung = 1; coinT.push(0); tone(1400, 1900, .1, 'square', .08); ctx.floatText(0, 3, 6, 'ONE... TWO...', '#ffd66a'); }
          if (S[7] > P[7]) { ctx.callout(S[7] + ' OF 5 JUNCTIONS'); chime(440, .08); }
          if (beamZ(P) < (ctx.me?.z ?? 0) - 17 && beamZ(S) >= (ctx.me?.z ?? 0) - 17 && S[2] > 4) { ctx.floatText(0, 2.6, (ctx.me?.z ?? 0) - 3, 'DUCK!', '#ff4d5e'); tone(800, 500, .15, 'square', .08); }
        },
        view(dt, t, api) {
          const S = api.S, p = levPos(S);
          tunnel(S[2] * 9);
          dragon.position.set(Math.sin(t * 1.7) * .8, -1.4 + Math.sin(t * 5) * .15, 6.6 + Math.max(0, S[3] || 9) * .3 + (S[11] ? S[11] * 8 : 0));
          jaws.rotation.x = .18 + Math.sin(t * 7) * .14;
          lever.visible = S[5] !== 0 && leverZ(S) > -20 && !S[11]; lever.position.set(p.x, 0, p.z); arm.rotation.z = (S[6] === S[5] ? -1 : 1) * (S[5] || 1) * .6;
          sign.visible = S[5] !== 0 && !S[11]; sign.userData.go.rotation.y = S[5] < 0 ? Math.PI : 0;
          beam.visible = beamZ(S) < 14 && !S[11] && S[2] > 4; beam.position.z = beamZ(S);
          coinT = coinT.map(u => u + dt).filter(u => u < .9);
          coins.forEach((c, i) => { const u = coinT[i]; c.visible = u !== undefined; if (c.visible) { c.position.set(Math.sin(i) * u * 2, 1 + u * 6 - u * u * 6, 4 + u * 7); c.rotation.y = u * 14; } });
        },
        hud: S => (leverZ(S) > -12 && S[6] !== S[5] ? `BONK the lever on the ${S[5] < 0 ? 'LEFT' : 'RIGHT'}! ` : 'Fling coins from the back ') + `${S[7]}/5`,
        target: S => leverZ(S) > -16 && S[6] !== S[5] ? { x: (S[5] || 1) * 2.6, y: 0, z: clamp(leverZ(S), -4, 4.2) } : { x: 0, y: 0, z: 3.2 },
        centre: () => ({ x: 0, y: 1, z: -4 }),
        camera: () => camera({ x: 0, y: .2, z: 2 }, 18, .76)
      });
      return m;
    }
  };

  /* ============ folding_valley: open your own way before the page shuts ============ */
  const PZ = k => 28 - k * 14;
  DEFS.folding_valley = {
    name: 'The Folding Valley', hint: 'Bonk creases, Roll the folds', items: [], seconds: 60,
    stage: () => stageMap({
      name: 'The Paper Valley', sky: ['#8ac8ff', '#ffe8d0'], fog: [44, 130], sun: '#fff2d8', light: [1, .94, .88], floorY: -10, abyss: 'cloud', colors: ['#e8d8c8', '#f8ecdc', '#ffffff'],
      start: [0, 0, 29], palette: { top: '#f4ead8', side: '#d8c8b0', under: '#b8a890', trim: '#e8584a', pattern: 'cloth' },
      pieces: [
        ...[0, 1, 2, 3, 4].map(k => ({ k: 'deck', id: 'pg' + k, x: 0, y: 0, z: PZ(k), w: 9, d: 10, open: true })),
        ...[0, 1, 2, 3].map(k => ({ k: 'deck', id: 'br' + k, x: 0, y: 0, z: PZ(k) - 7, w: 3.4, d: 4.4, open: true })),
        ...[1, 2, 3, 4].map(k => ({ k: 'block', id: 'rg' + k, x: 0, z: PZ(k) + .5, w: 9, d: .5, y0: 0, y1: .8 })),
        { k: 'deck', id: 'crane', x: 0, y: 0, z: -37.4, w: 7, d: 6, open: true }
      ],
      art(a) {
        for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1, x = s * a.rr(12, 30), z = a.rr(-42, 34), h = a.rr(3, 11), c = a.pick(['#e8584a', '#3aa8a0', '#f4ead8', '#ffd66a', '#8a9ae8']); a.box(x, -9 + h / 2, z, h * .8, h * .8, .4, c, 'cloth', 0, a.rr(0, 3), .785); }
        for (let i = 0; i < 8; i++) a.box((i % 2 ? 1 : -1) * a.rr(8, 20), a.rr(6, 16), a.rr(-36, 26), 1.6, .12, .8, '#ffffff', 'cloth', 0, a.rr(0, 6), .2);
      }
    }),
    make() {
      let creases = [], flaps = [], crane, wings = [], stub = [];
      const creasePos = i => ({ x: i % 2 ? 3.6 : -3.6, y: 0, z: PZ(i >> 1) - (i % 2 ? 3.8 : 1.8) });   // two per page
      const unfolded = (S, k) => (S[3] >> (k * 2) & 3) === 3;
      const per = S => S[1] >= 2 ? 6.8 : 4.7;
      const pageOf = q => clamp(Math.round((28 - q.z) / 14), 0, 4);
      const onCrane = q => q.z < -34.6 && q.y > -.5;
      const m = piece({
        n: 12, title: 'THE FOLDING VALLEY', how: 'BONK the crease. ROLL the folds. Run!', color: '#e8584a', who: 'Auntie Crease', failWord: 'FOLDED!', easier: 'The valley folds more gently.', winWord: 'ALL ABOARD!', winSub: 'The great crane takes off',
        demo: { from: [1, 0, 27], to: [2.8, 0, 24.6], act: 'bonk', label: 'BONK THE CREASE' }, kill: () => -4,
        cp: S => [0, 0, PZ(S[5]) + 3],
        back: S => [0, 0, PZ(Math.min(4, Math.max(S[5], Math.floor(S[4]) + 1))) + 3],
        rollback: S => { S[3] &= (1 << (S[5] * 2)) - 1; S[4] = Math.max(0, S[5] - .9); },
        foes: [{ n: 4, every: 3.8, speed: 3.6, dmg: 9, push: 9, name: 'SNIPPING CRANES!', word: 'SNIP!', color: '#e8584a', ring: '#e8584a',
          count: (S, h) => S[2] < 6 ? 0 : 1 + Math.floor(h / 2) + (S[5] >= 2 ? 1 : 0),
          from: (S, i) => ({ x: i % 2 ? 8 : -8, y: 3, z: PZ(Math.min(4, S[5] + 1)) }),
          look: (b, l) => { b.box(0, .7, 0, .5, .4, 1, '#f4ead8', 'cloth'); b.box(0, 1.1, .55, .16, .7, .16, '#f4ead8', 'cloth', .5); b.box(0, 1.45, .8, .2, .2, .46, '#e8584a', 'cloth'); for (const s of [-1, 1]) { b.box(s * .8, .9, 0, 1.2, .08, .7, '#ffffff', 'cloth', 0, 0, s * .45); l.box(s * .1, 1.5, .96, .07, .07, .07, '#ff2a4a'); } b.box(0, .8, -.75, .2, .1, .7, '#e8584a', 'cloth', -.6); } }],
        build(root) {
          for (let k = 0; k < 8; k++) {
            const p = creasePos(k), g = group(root, p.x, 0, p.z);
            model(g, (b, l) => { b.box(0, .5, 0, .24, 1, .24, '#c8a878', 'wood'); l.box(0, 1.25, 0, .7, .7, .7, '#e8584a', 'plain', .6, .6, 0); });
            creases.push(g);
            if (k % 2) continue;
            const f = group(root, 0, .1, PZ(k >> 1) - 5);
            model(f, b => { b.box(0, .1, .3, 3.2, .16, .7, '#e8584a', 'cloth'); b.box(0, .26, .2, 3, .16, .6, '#f4ead8', 'cloth'); b.box(0, .42, .3, 2.8, .16, .5, '#e8584a', 'cloth'); });
            flaps.push(f);
          }
          for (let k = 0; k < 5; k++) { const g = group(root, 0, -.6, PZ(k) + 5); model(g, b => { b.box(0, 0, -5, 9, .2, 10, '#e8dcc4', 'cloth'); b.box(0, .14, -5, .3, .06, 10, '#e8584a', 'cloth'); }); stub.push(g); }
          crane = group(root, 0, 0, -37.4);
          model(crane, (b, l) => { b.box(0, -1.2, 0, 3, 1.4, 6, '#f4ead8', 'cloth'); b.box(0, .4, -4.4, .8, 3, .8, '#f4ead8', 'cloth', -.6); b.box(0, 2, -5.8, .9, .7, 1.6, '#f4ead8', 'cloth'); l.box(0, 2, -6.8, .4, .3, .6, '#e8584a'); b.box(0, 0, 4.2, .7, 2.2, .7, '#f4ead8', 'cloth', .9); });
          for (const s of [-1, 1]) { const w = group(crane, s * 3.4, -.6, 0); model(w, b => { b.box(s * 3, 0, 0, 6, .2, 3.6, '#ffffff', 'cloth'); b.box(s * 7, 0, .4, 2.4, .2, 2, '#e8584a', 'cloth'); }); wings.push(w); }
        },
        host(dt, hits, api) {
          const S = api.S, A = alive();
          for (let k = 0; k < 8; k++) { const p = creasePos(k); if (!(S[3] >> k & 1) && hits.some(h => Math.hypot(h.x - p.x, h.z - p.z) < 2.2)) S[3] |= 1 << k; }
          const low = A.length ? Math.min(...A.map(pageOf)) : 0;
          if (low > S[5]) S[5] = low;
          if (S[2] > (api.easy ? 8.5 : 6)) S[4] += dt / per(S);
          const fold = Math.floor(S[4]);
          if (A.length && A.every(q => pageOf(q) < fold && !onCrane(q)) && S[2] - S[6] > 2) { S[1]++; S[6] = S[2]; }        // the pages shut on the whole party
          if (A.length && A.every(onCrane)) m.win();
        },
        react(P, api) {
          const S = api.S;
          for (let k = 0; k < 4; k++) if (unfolded(S, k) && !unfolded(P, k)) { tone(400, 900, .3, 'triangle', .14); puff(0, .4, PZ(k) - 7, ['#ffffff', '#e8584a'], 30, 6, 4); ctx.floatText(0, 2, PZ(k) - 6, 'UNFOLD!', '#e8584a'); }
          if (Math.floor(S[4]) > Math.floor(P[4])) { thud(); ctx.shake(.5); ctx.callout('IT IS FOLDING! RUN!'); }
        },
        view(dt, t, api) {
          const S = api.S, fold = Math.floor(S[4]);
          for (let k = 0; k < 5; k++) {
            api.show('pg' + k, k >= fold);
            const u = k < fold ? 1 : k === fold ? clamp((S[4] % 1 - .6) / .4, 0, 1) * .25 : 0;
            stub[k].visible = u > 0; stub[k].rotation.x = u * 2.7;
            if (k) api.show('rg' + k, k >= fold);
          }
          for (let k = 0; k < 4; k++) { api.show('br' + k, unfolded(S, k) && k + 1 >= fold); flaps[k].visible = !unfolded(S, k) && k >= fold; }
          creases.forEach((c, i) => { c.visible = !(S[3] >> i & 1) && (i >> 1) >= fold; c.rotation.y = t * 2; });
          crane.position.y = S[11] ? S[11] * 1.1 : 0; crane.position.z = -37.4 - (S[11] || 0) * 4.5;
          wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * (S[11] ? Math.sin(t * 9) * .5 : Math.sin(t * 1.5) * .08));
        },
        hud: S => { const p = ctx.me ? pageOf(ctx.me) : 0; return p < 4 && !unfolded(S, p) ? `BONK both red creases (page ${p + 1}/5)` : p < 4 ? 'Over the paper bridge!' : 'ROLL onto the crane!'; },
        target: S => { const p = ctx.me ? pageOf(ctx.me) : 0; return p < 4 && !unfolded(S, p) ? creasePos((S[3] >> (p * 2) & 1) ? p * 2 + 1 : p * 2) : p < 4 ? { x: 0, y: 0, z: PZ(p + 1) + 3 } : { x: 0, y: 0, z: -37 }; },
        centre: () => ({ x: 0, y: 2, z: -37 }),
        camera: () => camera({ x: (ctx.me?.x ?? 0) * .4, y: (ctx.me?.y ?? 0) + .4, z: Math.max(-33, (ctx.me?.z ?? 28) - 2) }, 15, .7, .42)
      });
      return m;
    }
  };

  /* ============ reflection_race: beat your own dark reflection ============ */
  const START = 22, END = -26;
  DEFS.reflection_race = {
    name: 'Race Yourself', hint: 'It copies you. Use that', items: [], seconds: 65,
    stage: () => stageMap({
      name: 'The Mirror Lake', sky: ['#18204a', '#c8a0e8'], fog: [40, 110], sun: '#e8e0ff', light: [.84, .82, 1], floorY: -5, abyss: 'water', colors: ['#283470', '#5a62a8', '#e8e0ff'],
      start: [-5, 0, START], palette: { top: '#d8e8f8', side: '#98aac8', under: '#586888', trim: '#ffffff', pattern: 'snow' },
      pieces: [{ k: 'deck', x: -5, y: 0, z: -2.5, w: 7.6, d: 53, open: true }, { k: 'deck', x: 5, y: 0, z: -2.5, w: 7.6, d: 53, hide: true }],
      art(a) {
        a.box(5, -.3, -2.5, 7.6, .6, 53, '#4a3c7c', 'snow').glow(0, -.2, -2.5, .2, .4, 53, '#e8e0ff');
        a.glow(-5, .03, END, 7.4, .04, .5, '#8aff9a').glow(5, .03, END, 7.4, .04, .5, '#ff6ad8');
        for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const z = 24 - i * 4.2; a.box(s * 11.5, -3 + (i % 3), z, 1, 6, 1, '#8a9ac8', 'snow'); a.glow(s * 11.5, .4 + (i % 3), z, .5, .7, .5, s < 0 ? '#c8fff0' : '#ff9ae8', 0, .785, 0); }
        for (let i = 0; i < 8; i++) a.sparkle(a.rr(-18, 18), -3.5, a.rr(-30, 20), 5, ['#ffffff', '#c8b8ff'], 1.5, .5);
      }
    }),
    make() {
      let ghost, gbody, pools = [], theirs = [], spots = [], chimes = [], flap, lastZ = START;
      // pools in lane units (across -3..3, z along). Yours and its are never level with each other.
      const YOURS = h => [0, 1, 2].map(i => ({ x: (noise(h, i + 1) - .5) * 4.6, z: 13 - i * 13 }));
      const ITS = h => [0, 1, 2].map(i => ({ x: (noise(h, i + 9) - .5) * 4.4, z: 6 - i * 12 }));
      const CHIME = { x: -1.7, y: 0, z: -3 };
      const need = S => S[1] >= 2 ? 2 : 3;
      const lane = q => clamp(q.x + 5, -3.6, 3.6);
      const m = piece({
        n: 12, title: 'RACE YOURSELF', how: 'It copies you! Run over the PINK RINGS', color: '#ff9ae8', who: 'Glimmer', failWord: 'IT WON!', easier: 'It is getting clumsy. Only two heats.', winWord: 'YOU WIN!', winSub: 'It grins, and follows you to supper',
        demo: { from: [-5, 0, 21], to: [-3, 0, 14], act: 'walk', label: 'IT COPIES YOU' }, cp: () => [-5, 0, START], kill: () => -3,
        back: (S, d) => [-5, 0, clamp(d.z + 5, END + 2, START)],
        rollback: S => { S[4] = START; S[6] = 0; S[7] = 0; S[9] = 2.4; lastZ = START; },
        foes: [{ kind: 'lob', n: 3, every: 2.8, first: 6, dmg: 9, push: 10, color: '#ff6ad8', word: 'INKED!', ring: '#ff6ad8', flight: 1.2,
          count: (S, h) => S[9] > 0 ? 0 : 1 + Math.floor(h / 3) + (S[3] >= 1 ? 1 : 0), from: S => ({ x: 5 + (S[5] || 0), y: 1.4, z: S[10] ? S[4] : START }),
          look: looks.ball('#1a0a34', '#ff6ad8') }],
        build(root) {
          ghost = group(root); gbody = group(ghost);
          model(gbody, (b, l) => { b.box(0, .5, 0, .5, .46, .35, '#2a1a48', 'cloth'); b.box(-.14, .14, 0, .18, .28, .24, '#1a1030'); b.box(.14, .14, 0, .18, .28, .24, '#1a1030'); b.box(0, 1.05, 0, .74, .6, .62, '#3a2a6a'); b.box(-.48, 1.14, 0, .3, .12, .1, '#3a2a6a'); b.box(.48, 1.14, 0, .3, .12, .1, '#3a2a6a'); for (const s of [-1, 1]) l.box(s * .17, 1.1, -.32, .15, .12, .03, '#ff6ad8'); l.box(0, .9, -.32, .3, .07, .03, '#ff6ad8'); l.box(0, 1.38, 0, .78, .1, .66, '#ff6ad8'); l.box(0, .76, 0, .56, .08, .4, '#ff6ad8'); l.box(0, 2.3, 0, .5, .5, .5, '#ff6ad8', 'plain', .7, 0, .7); for (let i = 0; i < 12; i++) l.box(Math.sin(i * .524) * .9, .06, Math.cos(i * .524) * .9, .36, .06, .14, '#ff6ad8', 'plain', 0, i * .524, 0); });
          gbody.scale.setScalar(1.25);
          for (let i = 0; i < 3; i++) {
            const mk = (c, c2) => { const g = group(root); model(g, (b, l) => { l.box(0, .03, 0, 2.6, .05, 1.7, c); l.box(0, .04, 0, 1.8, .05, 2.3, c); l.box(.3, .07, -.2, .5, .03, .5, c2); }); return g; };
            pools.push(mk('#1a0a34', '#5a3a98')); theirs.push(mk('#e8407a', '#ffd0e8'));
            const g = group(root); model(g, (b, l) => { for (let k = 0; k < 10; k++) l.box(Math.sin(k * .628) * 1.15, .09, Math.cos(k * .628) * 1.15, .42, .05, .16, '#ff5ab0', 'plain', 0, k * .628, 0); l.box(0, .09, 0, .26, .05, 1, '#ff5ab0', 'plain', 0, .785, 0); l.box(0, .09, 0, .26, .05, 1, '#ff5ab0', 'plain', 0, -.785, 0); }); spots.push(g);
          }
          const c = group(root, CHIME.x, 0, CHIME.z);
          model(c, (b, l) => { b.box(0, .8, 0, .18, 1.6, .18, '#c8b060', 'metal'); l.box(0, 1.8, 0, .7, .6, .7, '#ffd66a'); l.box(0, 1.35, 0, .2, .4, .2, '#fff6c8'); });
          chimes.push(c);
          flap = group(root); model(flap, b => { b.box(0, 1, 0, 7, 2, .3, '#f4ead8', 'cloth'); b.box(0, 1.6, .2, 7, .3, .1, '#e8584a', 'cloth'); });
        },
        host(dt, hits, api) {
          const S = api.S, A = alive(), heat = S[3] + S[1] * 7;
          if (!A.length) { if (S[10] && !(S[9] > 0)) S[4] = Math.max(END + 1, S[4] - 4 * dt); return; }      // it does not wait for you
          const lead = A.reduce((a, q) => q.z < a.z ? q : a);
          if (!S[10]) { S[10] = 1; S[4] = START; lastZ = START; }
          if (S[9] > 0) { S[9] -= dt; lastZ = lead.z; if (S[9] <= 0) S[10] = 1; return; }
          const moved = clamp(lastZ - lead.z, 0, .5); lastZ = lead.z;
          S[5] = -lane(lead);                                    // its place across its lane mirrors yours
          if (S[6] > 0) S[6] -= dt;
          else {
            S[4] -= moved * Math.max(1.05, 1.45 - S[1] * .15) + dt * (api.easy ? .7 : 1.3);
            const i = ITS(heat).findIndex((p, i) => !(S[7] >> i & 1) && Math.abs(S[4] - p.z) < 1.2 && Math.abs(S[5] - p.x) < 1.7);
            if (i >= 0) { S[7] |= 1 << i; S[6] = api.easy ? 3 : 2.2; S[11] = S[11] || 0; }
          }
          if (!(S[7] & 8) && hits.some(h => Math.hypot(h.x - CHIME.x, h.z - CHIME.z) < 2.2)) { S[7] |= 8; S[6] = Math.max(S[6], 2.8); }
          const reset = () => { S[4] = START; S[6] = 0; S[7] = 0; S[9] = 2.4; lastZ = START; };
          if (lead.z <= END) { if (++S[3] >= need(S)) m.win(); else reset(); }
          else if (S[4] <= END) { S[1]++; reset(); }
        },
        local(dt, me, api) {
          const S = api.S, heat = S[3] + S[1] * 7;
          if (S[9] > 0) return;
          YOURS(heat).forEach((p, i) => {
            if (Math.abs(me.x - (-5 + p.x)) < 1.3 && Math.abs(me.z - p.z) < .9 && me.y < .2 && !K.mine().dodge && !(api.S.stuck >> i & 1)) { api.S.stuck = (api.S.stuck ?? 0) | (1 << i); ctx.hold(1.3); ctx.callout('STUCK IN INK!'); tone(200, 60, .4, 'sawtooth', .12); puff(me.x, .2, me.z, ['#5a3a98', '#1a0a34'], 20, 3, 2); }
          });
        },
        react(P, api) {
          const S = api.S;
          if (S[9] > 0 && !(P[9] > 0)) { api.S.stuck = 0; api.back([-5, 0, START]); if (S[3] > P[3]) { ctx.callout('HEAT ' + S[3] + ' IS YOURS!'); chime(523, .1); } }
          if (S[6] > P[6] + .5) { tone(700, 90, .6, 'sine', .16); ctx.shake(.3); puff(5 + S[5], .6, S[4], ['#ff6ad8', '#3a2a6a', '#ffffff'], 36, 5, 4); ctx.floatText(5 + S[5], 2.4, S[4], 'SPLOSH!', '#ff9ae8'); }
        },
        view(dt, t, api) {
          const S = api.S, heat = S[3] + S[1] * 7;
          ghost.position.set(5 + (S[5] || 0), 0, S[10] ? S[4] : START);
          gbody.rotation.x = S[6] > 0 ? -1.4 : 0; gbody.position.y = S[6] > 0 ? .2 : Math.abs(Math.sin(t * 10)) * .1;
          YOURS(heat).forEach((p, i) => pools[i].position.set(-5 + p.x, 0, p.z));
          ITS(heat).forEach((p, i) => { theirs[i].position.set(5 + p.x, 0, p.z); theirs[i].visible = !(S[7] >> i & 1); spots[i].position.set(-5 - p.x, 0, p.z); spots[i].visible = !(S[7] >> i & 1) && S[0] === 1; spots[i].scale.setScalar(1 + Math.sin(t * 5 + i) * .08); });
          chimes[0].rotation.y = S[7] & 8 ? 0 : t * 2; chimes[0].position.y = S[7] & 8 ? -.7 : 0;
          flap.visible = (S[7] & 8) > 0 && S[6] > 0; flap.position.set(5, 0, S[4] - 1.2);
        },
        hud: S => S[9] > 0 ? 'Ready...' : `Heat ${S[3] + 1}/${need(S)}: run over a PINK RING`,
        target: S => ({ x: -5, y: 0, z: Math.max(END - .5, (ctx.me?.z ?? START) - 7) }),
        centre: () => ({ x: 0, y: 1, z: END }),
        camera: S => { const me = ctx.me?.z ?? START, it = S[10] ? S[4] : START, mid = clamp((me + it) / 2 - 1, me - 11, me - 2); return camera({ x: -.4, y: .3, z: mid }, 14 + Math.min(7, Math.abs(me - it) * .45), .9); }
      });
      return m;
    }
  };

  /* ============ root_skip: skipping with the scared seed ============ */
  DEFS.root_skip = {
    name: 'Skipping Roots', hint: 'Roll when the root comes round', items: [], seconds: 65,
    stage: () => stageMap({
      name: 'The Seed Hollow', sky: ['#20401c', '#ffe8a0'], fog: [30, 92], sun: '#fff2b0', light: [.94, 1, .76], floorY: -8, abyss: 'cloud', colors: ['#3a6a30', '#6a9a48', '#d8f8a0'],
      start: [0, 0, 5], pieces: [{ k: 'disc', x: 0, y: 0, z: 0, r: 8, open: true }, { k: 'column', x: 0, z: 0, r: .9, y0: 0, y1: .5 }],
      palette: { top: '#6aa844', side: '#8a6438', under: '#4a3420', trim: '#b8e870', pattern: 'leaf' },
      art(a) {
        for (let i = 0; i < 22; i++) { const an = i / 22 * TAU, r = 12 + (i % 3) * 2, x = Math.sin(an) * r, z = Math.cos(an) * r, h = an > 1.9 && an < 4.4 ? a.rr(5, 10) : 2.5; a.box(x, -6 + h / 2, z, 1, h + 4, 1, '#6a4a2a', 'bark', a.rr(-.2, .2), 0, a.rr(-.2, .2)); a.box(x, -2 + h, z, 3, 1.8, 3, a.pick(['#4a8a3a', '#5aa844', '#78b848']), 'leaf', 0, an, 0); }
        for (let i = 0; i < 30; i++) { const an = a.rr(0, TAU), r = a.rr(8.6, 10); a.box(Math.sin(an) * r, -.4, Math.cos(an) * r, .3, .9, .3, '#5aa844', 'leaf'); a.glow(Math.sin(an) * r, .2, Math.cos(an) * r, .34, .34, .34, a.pick(['#ff8ab8', '#ffd23d', '#ffffff'])); }
        for (let i = 0; i < 5; i++) a.sparkle(a.rr(-7, 7), a.rr(1, 5), a.rr(-7, 7), 3, ['#f8ffb0'], 1.2, .4);
      }
    }),
    make() {
      let arm, arm2, seed, leaves = [], tree, was = new Map(), lastMine = 0;
      const base = [2.25, 2.8, 3.3];
      const omega = S => base[S[3]] * (S[3] === 2 ? -1 : 1) * Math.max(.6, 1 - S[1] * .12);
      const angle = S => S[6] + omega(S) * Math.max(0, S[2] - S[5]);
      const rel = (S, q) => wrap(Math.atan2(q.x, q.z) - angle(S)) * Math.sign(omega(S) || 1);   // positive: still coming
      const live = S => S[2] > S[5];
      const restart = S => {                                     // start where the goblin next in line has the most room
        const s = S[3] === 2 ? -1 : 1, at = alive().map(q => Math.atan2(q.x, q.z) * s).sort((a, b) => a - b);
        let from = 0, room = -1;
        at.forEach((a, i) => { const gap = ((at[(i + 1) % at.length] - a) % TAU + TAU) % TAU || TAU; if (gap > room) { room = gap; from = a; } });
        S[5] = S[2] + 2; S[6] = (from + Math.min(1.4, room / 2)) * s; S[7] = 0; S[10] = 0;
      };
      const m = piece({
        n: 12, title: 'SKIPPING ROOTS', how: 'ROLL when the root reaches you!', color: '#b8e870', who: 'Little Sprout', failWord: 'TRIPPED!', easier: 'Slower, so everyone can play.', winWord: 'A TREE!', winSub: 'Not scared any more',
        demo: { from: [-3.5, 0, 3.5], to: [-4.5, 0, 1.5], act: 'roll', label: 'ROLL TO SKIP' }, kill: () => -4, cp: () => [0, 0, 5], back: () => [0, 0, 3.6],
        rollback: S => { S[4] = 0; restart(S); was.clear(); },
        foes: [
          { n: 3, every: 4, speed: 2.7, dmg: 8, push: 8, name: 'ROOT BEETLES!', word: 'NIP!', color: '#b8e870', ring: '#b8e870',
            count: (S, h) => S[3] === 0 && S[4] < 2 ? 0 : (S[3] > 0 ? 1 : 0) + Math.ceil(h / 2),
            from: (S, i) => ({ x: Math.sin(i * 2.4 + S[2]) * 9.5, y: 0, z: Math.cos(i * 2.4 + S[2]) * 9.5 }),
            look: (b, l) => { b.box(0, .5, 0, .9, .6, 1.1, '#3a6a2a', 'scale'); b.box(0, .6, .72, .6, .46, .46, '#24441a', 'scale'); eyes2(l); for (const s of [-1, 1]) { b.box(s * .18, .5, 1.06, .1, .1, .36, '#e8d8a8', 'bone', 0, -s * .4, 0); for (const z of [-.3, .1, .45]) b.box(s * .56, .2, z, .4, .1, .1, '#1a2a12'); } } },
          { kind: 'lob', n: 2, every: 3, first: 2, dmg: 10, push: 9, color: '#b8783c', word: 'BONK!', ring: '#ffb347', flight: 1.3, arc: 6,
            count: (S, h) => S[3] < 2 ? 0 : h > 2 ? 2 : 1, from: () => ({ x: 0, y: 3, z: 0 }), look: looks.ball('#8a5a30', '#d8ff70') }
        ],
        build(root) {
          const rootArm = c => { const g = group(root); model(g, (b, l) => { for (let i = 0; i < 9; i++) { b.box(Math.sin(i * 1.7) * .14, .4, 1.3 + i * .75, .62, .56, .82, i % 2 ? '#b8783c' : '#9a5e2c', 'bark', 0, Math.sin(i * 2.3) * .2, 0); l.box(0, .72, 1.3 + i * .75, .26, .1, .66, c); } l.box(0, .5, 8, .8, .8, .8, c, 'plain', .7, .7, 0); }); return g; };
          arm = rootArm('#d8ff70'); arm2 = rootArm('#ffb0d0');
          seed = group(root, 0, .5, 0);
          model(seed, (b, l) => { b.box(0, .55, 0, 1.2, 1.1, 1.2, '#c8904a', 'wood'); b.box(0, 1.25, 0, .8, .4, .8, '#a87030', 'wood'); for (const s of [-1, 1]) { l.box(s * .28, .7, .62, .26, .3, .04, '#ffffff'); l.box(s * .28, .66, .65, .12, .16, .04, '#201810'); } l.box(0, .35, .62, .3, .08, .04, '#6a2a18'); b.box(0, 1.7, 0, .14, .6, .14, '#5aa844'); });
          for (let i = 0; i < 6; i++) { const g = group(seed, 0, 1.75 + i * .12, 0); g.rotation.y = i * 2.1; model(g, b => b.box(.45, 0, 0, .8, .08, .44, i % 2 ? '#78c850' : '#5aa844', 'leaf', 0, 0, .3)); leaves.push(g); }
          tree = group(root);
          model(tree, (b, l) => { b.box(0, 3, 0, 1.6, 7, 1.6, '#8a5a30', 'bark'); for (let i = 0; i < 14; i++) { const a = i * 2.4; b.box(Math.sin(a) * 3, 6.6 + (i % 4) * .7, Math.cos(a) * 3, 3, 1.8, 3, i % 2 ? '#5aa844' : '#78c850', 'leaf', 0, a, 0); l.box(Math.sin(a) * 4.2, 6 + (i % 3), Math.cos(a) * 4.2, .5, .5, .5, ['#ff5a5a', '#ffd23d'][i % 2]); } });
        },
        host(dt, hits, api) {
          const S = api.S;
          if (!S[5]) restart(S);
          if (!live(S)) { was.clear(); return; }
          let tripped = 0;
          for (const q of alive()) {
            const r = rel(S, q), o = was.get(q.peer);
            if (o !== undefined && o > 0 && r <= 0 && o - r < 1.2 && Math.hypot(q.x, q.z) > 1 && !hopping(q)) tripped++;
            was.set(q.peer, r);
          }
          if (tripped) { S[9] += tripped; S[10] += tripped; if (Math.floor(S[9] / (3 * head())) > S[1]) S[1]++; }
          const turns = Math.floor(Math.abs(omega(S)) * (S[2] - S[5]) / TAU + .5);       // the first pass is half a turn in
          if (turns > S[7]) { S[7] = turns; if (S[10] < Math.max(1, Math.ceil(head() / 2))) { S[4]++; S[8]++; } else S[4] = Math.max(0, S[4] - 1); S[10] = 0; }
          if (S[4] >= 6) { if (S[3] >= 2) m.win(); else { S[3]++; S[4] = 0; restart(S); was.clear(); } }
        },
        local(dt, me, api) {
          const S = api.S;
          if (!live(S)) { lastMine = 9; return; }
          const r = rel(S, me);
          if (lastMine > 0 && r <= 0 && lastMine - r < 1.2 && Math.hypot(me.x, me.z) > 1 && !hopping(K.mine())) { const d = Math.hypot(me.x, me.z); api.knock(me.x / d * 10, me.z / d * 10, .36, 9); ctx.hold(.3); }
          const soon = Math.abs(omega(S)) * .32;
          if (lastMine > soon && r <= soon && r > 0) { ctx.floatText(me.x, me.y + 2.2, me.z, 'ROLL!', '#f8ffb0'); tone(880, 880, .08, 'triangle', .1); }
          lastMine = r;
        },
        react(P, api) {
          const S = api.S;
          if (S[8] > P[8]) { tone(300 + S[4] * 70, 320 + S[4] * 70, .18, 'triangle', .12); puff(0, 2.4, 0, ['#78c850', '#f8ffb0'], 16, 3, 3); ctx.floatText(0, 3.2, 0, 'Hee! ' + Math.max(1, S[4]), '#b8e870'); }
          if (S[9] > P[9]) { ctx.callout('TRIPPED! AGAIN'); thud(); }
          if (S[3] > P[3]) { ctx.callout('ROUND ' + (S[3] + 1) + (S[3] === 2 ? ': BACKWARDS!' : ': FASTER!')); chime(523, .1); }
        },
        view(dt, t, api) {
          const S = api.S;
          arm.rotation.y = angle(S); arm.visible = !S[11];
          arm2.rotation.y = angle(S) + Math.PI; arm2.visible = false;
          const grown = S[3] * 2 + Math.floor(S[4] / 3);
          leaves.forEach((g, i) => g.visible = i < grown);
          seed.scale.setScalar(1 + grown * .06); seed.position.y = .5 + Math.abs(Math.sin(t * 4)) * (S[0] === 1 ? .25 : .03);
          seed.visible = !(S[11] > .4); tree.visible = S[11] > 0; tree.scale.setScalar(clamp(S[11] / 1.6, .05, 1));
        },
        hud: S => `Skip! Round ${S[3] + 1}/3 - ${S[4]}/6` + (live(S) ? '' : ' - ready...'),
        target: () => null,
        centre: () => ({ x: 0, y: 2, z: 0 }),
        camera: () => camera({ x: 0, y: .6, z: 0 }, 15, .82)
      });
      return m;
    }
  };

  return DEFS;
}
