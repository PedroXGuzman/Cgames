// New set pieces, part C. Each replaces one that read as a chore or a copy of another floor:
//   kite_surf   (kites)    every goblin flies their own kite and unties the knots holding the wind
//   trunk_sling (mammoth)  Muffin's trunk flings goblins at the ice that grips the Long Table
//   god_fists   (boneyard) seen from behind the old god's head: swing his fists, snap his jaw
//   great_ladle (anvil)    forge the bowl, then the handle, then swing it and pour
// Shell, state rules and helpers: setpieces_a.js.
import { pieceKit } from './setpieces_a.js';

export function createSetpiecesC(ctx) {
  const K = pieceKit(ctx);
  const { TAU, clamp, lerp, noise, tone, chime, thud, puff, party, alive, head, mine, hopping, model, group, ring, scroller, piece, stageMap, camera, looks } = K;
  const DEFS = {};

  /* ============ kite_surf: fly your own kite, untie the wind ============ */
  const ROPES = 4;                                                // knots per rope, three ropes
  DEFS.kite_surf = {
    name: 'Call The Wind', hint: 'Fly to the knots and bonk them', items: [], seconds: 75,
    stage: () => stageMap({
      name: 'Above The Monastery', sky: ['#3a6ac8', '#f8c890'], fog: [34, 96], sun: '#fff0c8', light: [.98, .92, .86], floorY: -30, abyss: 'cloud', colors: ['#c8a8c8', '#f4dcd0', '#ffffff'],
      start: [0, 0, 1], pieces: [{ k: 'deck', x: 0, y: 0, z: 0, w: 14, d: 9, hide: true }],
      art(a) {
        for (let i = 0; i < 7; i++) a.sparkle(a.rr(-14, 14), a.rr(-4, 8), a.rr(-24, 6), 3, ['#ffffff', '#fff2a8'], 2, .1);
        for (let j = 0; j < 14; j++) a.far(0, -34 + j * 2.6, -44, 11 - j * .5, 2.6, 4, j % 4 === 3 ? '#e8b040' : '#b8403a', j % 4 === 3 ? 'roof' : 'brick');   // the monastery tower
      }
    }),
    make() {
      const SPAWN = -27, END = 7;
      let kites = [], knot, rope, clouds = [], sea, flags, puffT = 0;
      const rn = S => Math.floor(S[3] / ROPES);                                   // which rope (0..2)
      const speed = S => (8.6 + rn(S) * 1.3) * (S[1] >= 2 ? .72 : 1) * ((S[3] % ROPES) === ROPES - 1 ? .62 : 1);      // the big knot is slower: it takes two swings
      const knotAt = S => {
        const u = S[2] - S[4], weave = rn(S) >= 2 ? Math.sin(u * 2.2) * 2.6 : 0;
        return { x: clamp(S[5] + weave, -6, 6), y: 0, z: SPAWN + u * speed(S) };
      };
      const big = S => (S[3] % ROPES) === ROPES - 1;
      const nextKnot = (S, wait = .5) => { S[6]++; S[4] = S[2] + wait; S[5] = (S[6] % 2 ? 1 : -1) * (1.5 + noise(S[6], 3) * 4); S[7] = 0; S[8] = 0; };
      // storm clouds are a pure function of the clock, so every device agrees without sending them
      const cloudAt = (T, i) => { const period = 4.4, u = (T + i * 1.47) % period, n = Math.floor((T + i * 1.47) / period); return { x: (noise(n, i + 1) - .5) * 11.5, z: SPAWN + u * 11.2, n }; };
      const storms = S => Math.min(3, rn(S) + (S[3] >= 2 ? 1 : 0));      // calm for two knots, then more each rope
      const m = piece({
        n: 12, title: 'CALL THE WIND', how: 'FLY to the black knot and BONK it!', color: '#8ad8ff', who: 'Brother Noodle', failWord: 'IT SLIPPED BY!', easier: 'The breeze is kinder. Slower knots.', winWord: 'THE WIND IS BACK!', winSub: 'Every prayer flag streaming',
        demo: { from: [-2.5, 0, 2], to: [0, 0, -2], act: 'bonk', label: 'FLY IN AND BONK' }, cp: () => [0, 0, 1], fallDmg: 12, hearts: 4,
        rollback: S => { S[3] = Math.min(ROPES * 3 - ROPES, Math.floor(S[3] / ROPES) * ROPES); S[10] = 0; nextKnot(S, 1.5); },
        foes: [
          { kind: 'lob', n: 2, every: 2.6, first: 7, dmg: 10, push: 9, color: '#c86aff', word: 'KNOTTED!', ring: '#c86aff', flight: 1.2, arc: 2,
            count: (S, h) => S[3] < 3 ? 0 : h > 2 ? 2 : 1, from: S => ({ x: knotAt(S).x, y: 1, z: Math.min(-6, knotAt(S).z) }), look: looks.ball('#2a1a3a', '#c86aff') },
          { n: 3, every: 4.5, speed: 3.6, dmg: 8, push: 8, name: 'WIND IMPS!', word: 'PECK!', color: '#8ad8ff', scale: 1.6,
            count: (S, h) => rn(S) < 1 ? 0 : rn(S) - 1 + Math.ceil(h / 2),
            from: (S, i) => ({ x: i % 2 ? 9 : -9, y: 0, z: -6 - i * 3 }), look: looks.critter('#4a4668', '#8ad8ff') }
        ],
        build(root) {
          for (let i = 0; i < 4; i++) {
            const g = group(root), c = ['#e8483a', '#3a78d8', '#ffc820', '#8a4ac8'][i];
            model(g, (b, l) => {
              b.box(0, -.14, 0, 1.7, .08, 1.7, c, 'cloth', 0, .785, 0); b.box(0, -.09, 0, .12, .06, 2.4, '#6a4a2a', 'wood'); b.box(0, -.09, 0, 2.4, .06, .12, '#6a4a2a', 'wood');
              for (let k = 1; k < 6; k++) b.box(Math.sin(k) * .18, -.16 - k * .03, 1.1 + k * .34, .24, .05, .18, k % 2 ? '#ffffff' : c, 'cloth', 0, k, 0);
              l.box(0, -.05, -1.15, .3, .1, .3, '#fff6c8');
            });
            kites.push(g);
          }
          knot = group(root);
          model(knot, (b, l) => {
            b.box(0, .9, 0, 1.5, 1.5, 1.5, '#1a1024', 'cloth'); b.box(0, .9, 0, 1.75, .45, 1.1, '#2a1a3a', 'cloth', .5, .7, .3); b.box(0, .9, 0, .5, 1.8, 1.2, '#2a1a3a', 'cloth', .2, .4, .6);
            for (const e of [-.3, .3]) l.box(e, 1.15, .77, .26, .2, .06, '#c86aff');
          });
          rope = group(knot);
          model(rope, b => { for (let k = 1; k < 12; k++) { b.box(0, .9 - k * 1.3, -k * .35, .26, 1.45, .26, k % 2 ? '#6a3a8a' : '#4a2a6a', 'cloth', .26, 0, 0); } });
          knot.userData.big = model(knot, (b, l) => { for (let i = 0; i < 14; i++) { const an = i / 14 * TAU; l.box(Math.cos(an) * 1.6, .9 + Math.sin(an) * 1.6, 0, .28, .28, .12, '#ffd66a'); } });
          knot.userData.mark = ring(root, '#c86aff', 1.6);
          for (let i = 0; i < 3; i++) {
            const g = group(root);
            model(g, (b, l) => {
              b.box(0, .7, 0, 2, 1, 1.3, '#4a4668', 'fur'); b.box(.7, 1.1, .2, 1.1, .8, .9, '#5a5678', 'fur'); b.box(-.8, .95, -.1, 1, .7, .9, '#3a3658', 'fur');
              for (const [x, y] of [[-.3, .1], [0, -.25], [.3, -.6]]) l.box(x, y, .3, .16, .4, .12, '#fff23a', 'plain', 0, 0, .5);
            });
            clouds.push(g);
          }
          sea = scroller(root, 12, 7, -56, (b, l, i) => { for (let j = 0; j < 4; j++) { const x = (noise(i, j) - .5) * 40, y = -14 - noise(i, j + 7) * 6, z = (noise(j, i) - .5) * 10, w = 3 + noise(i, j + 3) * 3; l.box(x, y, z, w, .9, w * .7, '#ffffff'); l.box(x - w * .3, y + .6, z + .3, w * .55, .8, w * .5, '#fff6fa'); l.box(x + w * .34, y + .4, z - .4, w * .45, .7, w * .45, '#f8e8f4'); } });
          flags = scroller(root, 2, 24, -38, (b, l, i) => { for (const s of [-1, 1]) { b.box(s * 7.9, 1.7, 0, .08, .08, 2.02, '#4a2a22'); b.box(s * 7.9, 1.2, 0, .08, .9, 1.1, ['#d8483a', '#ffd66a', '#3aa8a0', '#f4f0e8', '#5a7ad8'][(i + (s > 0 ? 2 : 0)) % 5], 'cloth'); } });
        },
        host(dt, hits, api) {
          const S = api.S;
          if (!S[6]) nextKnot(S, .2);
          if (S[2] < S[4]) return;
          const p = knotAt(S);
          if (hits.some(h => Math.hypot(h.x - p.x, h.z - p.z) < (S[1] >= 2 ? 2.9 : 2.3))) {
            const need = big(S) ? 2 : 1;
            if (S[2] - S[9] > .22) { S[9] = S[2]; S[8]++; if (S[8] >= need) { S[3]++; S[10] = 0; if (S[3] >= ROPES * 3) m.win(); else nextKnot(S, S[3] % ROPES ? .35 : 1.4); } }
          } else if (p.z > END) { if (++S[10] >= 3) { S[1]++; S[10] = 0; } nextKnot(S); }
        },
        local(dt, me, api) {
          const S = api.S;
          for (let i = 0; i < storms(S); i++) {
            const c = cloudAt(S[2], i);
            if (S[2] > 3 && Math.hypot(me.x - c.x, me.z - c.z) < 1.2 && !hopping(mine())) api.fall('KNOCKED OFF YOUR KITE!', 12);
          }
        },
        react(P, api) {
          const S = api.S;
          if (S[8] > P[8] && S[3] === P[3]) { const p = knotAt(S); tone(300, 520, .14, 'square', .12); ctx.floatText(p.x, 2.6, p.z, 'ONCE MORE!', '#ffd66a'); puff(p.x, 1, p.z, ['#c86aff'], 14, 4, 2); }
          if (S[3] > P[3]) {
            const p = knotAt(P); chime(392 + S[3] * 30, .1); ctx.shake(.25); puff(p.x, 1, p.z, ['#c86aff', '#8ad8ff', '#ffffff'], 40, 8, 3, .2);
            ctx.floatText(p.x, 2.8, p.z, 'SNAP!', '#8ad8ff');
            if (S[3] % ROPES === 0 && S[3] < ROPES * 3) { const n = S[3] / ROPES; ctx.callout(n === 1 ? 'ONE ROPE FREE! STORMS AHEAD' : 'TWO FREE! THEY ARE SQUIRMING'); ctx.say('Brother Noodle', n === 1 ? 'Storm clouds! ROLL to loop through them!' : 'The last knots are wriggling. Stay with them!', '#8ad8ff'); }
          }
        },
        view(dt, t, api) {
          const S = api.S, won = S[11] > 0, run = S[2] * speed(S);
          sea(run); flags(run * 1.3);
          const P = party();
          kites.forEach((g, i) => {
            const q = P[i]; g.visible = !!q && q.alive !== false && q.y > -50;
            if (!g.visible) return;
            g.position.set(q.x, q.y + Math.sin(t * 3 + i * 2) * .1, q.z);
            g.rotation.set(Math.sin(t * 2.2 + i) * .06, q.dodge ? t * 16 : 0, Math.sin(t * 1.7 + i) * .1);
          });
          const live = S[0] === 1 && !won && S[2] >= S[4] && S[6] > 0, p = knotAt(S);
          knot.visible = live; knot.userData.mark.visible = live;
          if (live) { knot.position.set(p.x, Math.sin(t * 4) * .15, p.z); knot.userData.big.visible = big(S) && S[8] < 1; knot.userData.big.rotation.z = t * 2; knot.userData.mark.position.set(p.x, .02, p.z); }
          clouds.forEach((g, i) => { const c = cloudAt(S[2], i); g.visible = S[0] === 1 && !won && i < storms(S); g.position.set(c.x, 0, c.z); });
          if (live && (puffT -= dt) < 0) { puffT = .07; puff((noise(t) - .5) * 14, 1 + noise(t, 2) * 2, -12, ['#ffffff'], 1, 1, 0, .08, .6, 0); }
        },
        hud: S => `${S[3] >= ROPES && S[3] % ROPES === 0 ? 'ROLL through storms. ' : ''}BONK the black knot! ${S[3]} of ${ROPES * 3}`,
        target: S => S[2] >= S[4] ? knotAt(S) : null,
        centre: () => ({ x: 0, y: 2, z: -8 }),
        camera: () => camera({ x: (ctx.me?.x ?? 0) * .25, y: -.3, z: -4 }, 15, .5)
      });
      return m;
    }
  };

  /* ============ trunk_sling: Muffin flings goblins at the ice ============ */
  const DZ0 = -2, DZ1 = 4;                                        // the loading deck; stand further back to fly further
  const aim = q => ({ x: clamp(q.x, -4.5, 4.5) * 2, z: -9 - clamp((q.z - DZ0) / (DZ1 - DZ0), 0, 1) * 15 });
  const WAVES = [
    [[-6, -11], [0, -14], [6, -11], [-3, -19], [4, -21], [0, -10]],
    [[-5, -12], [5, -12], [0, -17], [-6, -21], [6, -21], [0, -23]],
    [[0, -17]]
  ];
  DEFS.trunk_sling = {
    name: 'The Trunk Sling', hint: 'Aim with your feet, bonk to fly', items: [], seconds: 70,
    stage: () => stageMap({
      name: 'The Frozen Table', sky: ['#4a8ad8', '#e8f4ff'], fog: [40, 110], sun: '#fff6e0', light: [.96, .98, 1], floorY: -12, abyss: 'cloud', colors: ['#c8e0f4', '#e8f4ff', '#ffffff'],
      start: [0, 0, 2], pieces: [{ k: 'deck', x: 0, y: 0, z: 1, w: 10, d: 7, open: true }],
      palette: { top: '#d8483a', side: '#8a5a30', under: '#54361c', trim: '#ffd66a', pattern: 'cloth' },
      art(a) {
        a.far(0, -9.5, -17, 26, 3, 24, '#e8f4ff', 'snow');                                      // the glacier shelf the table froze on
        a.box(0, -3, 2, 9, 5.4, 9, '#8a5c3a', 'fur'); for (const s of [-1, 1]) for (const e of [-1, 1]) a.box(s * 3.2, -7.4, 2 + e * 3.2, 2.2, 4, 2.2, '#7a4c2c', 'fur');   // Muffin's back, under the saddle
        a.box(0, -4.4, -3.6, 5.2, 4, 3, '#9a6a44', 'fur'); for (const s of [-1, 1]) { a.box(s * 4.2, -3.2, -2.6, 2, 3.4, 2.2, '#c89070', 'fur'); a.box(s * 1.9, -6.4, -6.4, .8, .8, 4, '#fff6e0', 'bone'); a.glow(s * 1.4, -2.34, -4.4, .8, .1, .9, '#201810'); }
        for (let k = 0; k < 5; k++) a.box(0, -5 - k * .7, -5.2 - k * .7, 1.9 - k * .2, .9, 1.5, '#8a5c3a', 'fur');
        for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1; a.far(s * a.rr(17, 30), a.rr(-9, -3), a.rr(-44, 8), a.rr(4, 9), a.rr(5, 15), a.rr(4, 9), '#b8dcf4', 'snow', 0, a.rr(0, 3), 0); }
      }
    }),
    make() {
      let table, blocks = [], big, aimRing, shots = [], fly = null, restT = 0;
      const blockPos = (S, w, i) => { const [x, z] = WAVES[w][i], sway = w === 1 ? Math.sin(S[2] * 1.6 + (z < -18 ? 2 : 0)) * 2.8 : w === 2 ? Math.sin(S[2] * 1.3) * 6 : Math.sin(S[2] * .8 + z) * 1.2; return { x: x + sway, y: -8, z }; };
      const hpMax = w => w === 2 ? (head() > 1 ? 8 : 5) : 1;
      const hpOf = (S, i) => S[3] === 2 ? S[5] : (S[5] >> i & 1);
      const fill = S => { S[5] = S[3] === 2 ? hpMax(2) : (1 << WAVES[S[3]].length) - 1; S[6] = 0; };
      const left = S => S[3] === 2 ? S[5] : WAVES[S[3]].reduce((n, _, i) => n + (S[5] >> i & 1), 0);
      const landing = (S, q) => {
        const p = aim(q);
        if (S[1] < 1) return p;
        let best = null, d = 4;                                     // after two bad runs the trunk helps you aim
        WAVES[S[3]].forEach((_, i) => { if (!hpOf(S, i)) return; const b = blockPos(S, S[3], i), e = Math.hypot(b.x - p.x, b.z - p.z); if (e < d) { d = e; best = b; } });
        return best ?? p;
      };
      const radius = S => S[3] === 2 ? 4 : 2.7;
      const m = piece({
        n: 12, title: 'THE TRUNK SLING', how: 'The ring shows where you land. BONK to fly!', color: '#8ad8ff', who: 'Frosty Bertha', failWord: 'SPLAT!', easier: 'Muffin takes pity and helps you aim.', winWord: 'THE TABLE IS FREE!', winSub: 'Muffin drags it home', go: 'FIRE!',
        demo: { from: [-3, 0, 1], to: [-3, 0, 3.6], act: 'bonk', label: 'STEP TO AIM, BONK TO FLY' }, airborne: () => !!fly, cp: () => [0, 0, 2],
        rollback: S => { fill(S); shots = []; },
        foes: [{ kind: 'lob', n: 5, every: 2.2, first: 4, dmg: 10, push: 11, color: '#c8ecff', word: 'SPLAT!', ring: '#2a6aff', flight: 1.25, arc: 6, scale: 1.7,
          count: (S, h) => 1 + S[3] + Math.floor(h / 2), from: (S, i) => ({ x: (i % 2 ? 1 : -1) * (4 + i), y: -5, z: -20 }),
          look: (b, l) => { b.box(0, 0, 0, .9, .9, .9, '#ffffff', 'snow'); b.box(0, 0, 0, .7, 1.05, .7, '#e8f4ff', 'snow', .6, .5, .4); l.box(0, .2, 0, .2, .2, 1, '#8ac8f4'); } }],
        build(root) {
          table = group(root, 0, -8, -16);
          model(table, b => { b.box(0, .7, 0, 13, .5, 4, '#a8743c', 'wood'); b.box(0, 1, 0, 11, .1, 1.2, '#d84a5a', 'cloth'); for (const x of [-5.5, -2, 2, 5.5]) for (const z of [-1.4, 1.4]) b.box(x, -.1, z, .5, 1.4, .5, '#6a4228', 'wood'); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = -5 + i * 2; b.box(x, .7, s * 2.9, 1, .2, 1, '#c8502a', 'wood'); b.box(x, 1.5, s * 3.3, 1, 1.4, .2, '#c8502a', 'wood'); } });
          for (let i = 0; i < 6; i++) blocks.push(model(root, (b, l) => { b.box(0, 1.6, 0, 3, 3.2, 2.6, '#8ac8f4', 'snow', 0, i * .3, 0); b.box(.6, 3.5, .2, 1.6, 1, 1.4, '#c8ecff', 'snow', .3, i, 0); l.box(-.9, 2.6, 1.4, .4, 1.2, .1, '#ffffff', 'plain', 0, 0, .6); for (const e of [-.6, .6]) l.box(e, 1.7, 1.42, .5, .5, .06, '#ff4d5e'); }));
          big = model(root, (b, l) => { b.box(0, 3, 0, 6, 6, 4, '#7ab8ec', 'snow'); b.box(1.4, 6.6, 0, 3, 2, 2.6, '#c8ecff', 'snow', .2, .4, .2); b.box(-2, 6.2, .4, 2, 1.6, 2, '#c8ecff', 'snow', 0, .8, -.3); for (const s of [-1, 1]) { l.box(s * 1.4, 3.8, 2.05, 1.3, .9, .08, '#10204a'); l.box(s * 1.4, 4.6, 2.08, 1.8, .34, .08, '#10204a', 'plain', 0, 0, s * .35); } l.box(0, 1.8, 2.05, 2.6, .5, .08, '#10204a'); });
          aimRing = ring(root, '#ff2a6a', 2.8, 24);
          model(aimRing, (b, l) => { l.box(0, .05, 0, 1.8, .2, .36, '#ffd23d', 'plain', 0, .785, 0); l.box(0, .05, 0, 1.8, .2, .36, '#ffd23d', 'plain', 0, -.785, 0); });
        },
        host(dt, hits, api) {
          const S = api.S;
          if (!S[4]) { S[4] = 1; S[3] = 0; fill(S); }
          for (const h of hits) if (S[10] <= 0 && !shots.some(s => s.peer === h.peer)) shots.push({ peer: h.peer, p: landing(S, h), at: S[2] + 1 });
          if (S[10] > 0) { if ((S[10] -= dt) <= 0) { S[10] = 0; fill(S); } shots = []; return; }
          shots = shots.filter(s => {
            if (S[2] < s.at) return true;
            let hit = -1, d = radius(S);
            WAVES[S[3]].forEach((_, i) => { if (!hpOf(S, i)) return; const b = blockPos(S, S[3], i), e = Math.hypot(b.x - s.p.x, b.z - s.p.z); if (e < d) { d = e; hit = i; } });
            if (hit >= 0) { if (S[3] === 2) S[5]--; else S[5] &= ~(1 << hit); S[7]++; S[8] = s.p.x; S[9] = s.p.z; S[6] = 0; }
            else if (++S[6] >= 6) { S[1]++; S[6] = 0; }
            return false;
          });
          if (!left(S)) { if (S[3] >= 2) m.win(); else { S[3]++; S[10] = 1.4; shots = []; } }
        },
        local(dt, me, api, hits) {
          const S = api.S;
          if (fly) return;
          if (restT > 0 || S[10] > 0) return;
          const h = hits.find(q => q.peer === mine().peer);
          if (h) { fly = { t: 0, from: { x: me.x, y: me.y, z: me.z }, to: landing(S, me) }; tone(200, 900, .45, 'sine', .14); puff(me.x, me.y, me.z, ['#ffffff', '#ffd23d'], 16, 4, 3); }
        },
        react(P, api) {
          const S = api.S;
          if (S[7] > P[7]) { chime(440 + (S[7] % 8) * 40, .12); puff(S[8], -6, S[9], ['#ffffff', '#c8ecff', '#8ac8f4'], 60, 10, 7, .35, 1.2); ctx.floatText(S[8], -3, S[9], S[3] === 2 ? 'CRACK! ' + S[5] + ' MORE' : 'SMASH!', '#8ad8ff'); ctx.shake(.3); }
          if (S[3] > P[3]) { ctx.callout(S[3] === 1 ? 'MORE ICE! IT SLIDES!' : 'THE BIG ONE!'); ctx.say('Frosty Bertha', S[3] === 1 ? 'The glacier\'s sliding! Time your shot!' : 'That old lump again. Everybody at it!', '#8ad8ff'); }
        },
        view(dt, t, api) {
          const S = api.S, won = S[11] > 0, me = ctx.me;
          restT = Math.max(0, restT - dt);
          if (fly) {                                        // run here, so the last shot of the game still lands
            fly.t += dt;
            const u = Math.min(1, fly.t);
            ctx.pin({ x: lerp(fly.from.x, fly.to.x, u), y: lerp(fly.from.y, -7, u) + Math.sin(Math.PI * u) * 7, z: lerp(fly.from.z, fly.to.z, u), face: Math.atan2(fly.to.x - fly.from.x, fly.to.z - fly.from.z) });
            if (u >= 1) { puff(fly.to.x, -6.5, fly.to.z, ['#ffffff', '#98d0f8'], 30, 6, 4, .25); thud(); ctx.shake(.35); ctx.pin(null); ctx.place(fly.from.x, fly.from.y, fly.from.z, Math.PI); fly = null; restT = .2; }
          }
          blocks.forEach((g, i) => { g.visible = S[4] > 0 && S[3] < 2 && !won && !!hpOf(S, i) && i < WAVES[S[3]].length; if (g.visible) { const p = blockPos(S, S[3], i), up = S[10] > 0 ? 0 : 1; g.position.set(p.x, p.y - (1 - up) * 6, p.z); g.rotation.y = Math.sin(t * 2 + i) * .04; } });
          big.visible = S[4] > 0 && S[3] === 2 && S[5] > 0 && !won && !(S[10] > 0);
          if (big.visible) { const p = blockPos(S, 2, 0); big.position.set(p.x, p.y, p.z); big.scale.setScalar(.65 + .35 * S[5] / hpMax(2)); }
          table.position.x = won ? 0 : 0; table.position.z = -16 + (won ? S[11] * 5 : 0); table.position.y = -8 + (won ? Math.abs(Math.sin(t * 12)) * .3 : 0);
          aimRing.visible = !!me && !fly && S[0] === 1 && !won && !(S[10] > 0);
          if (aimRing.visible) { const p = landing(S, me); aimRing.position.set(p.x, S[3] === 2 ? -1 : -4.3, p.z); aimRing.scale.setScalar(1 + Math.sin(t * 6) * .07); }
        },
        hud: S => S[3] === 2 ? `BIG ONE! ${S[5]} more hits` : `Ice left: ${left(S)}. Step back to fly further`,
        target: () => null,
        centre: () => ({ x: 0, y: -5, z: -16 }),
        camera: () => camera({ x: (ctx.me?.x ?? 0) * .2, y: -4, z: -10 }, 27, .9)
      });
      return m;
    }
  };

  /* ============ god_fists: ride the old god and hit with his hands ============ */
  const LANE = [-10, 0, 10];
  const NEED = 12;
  DEFS.god_fists = {
    name: 'The Old God Wakes', hint: 'Bonk left or right, Roll to chomp', items: [], seconds: 60,
    stage: () => stageMap({
      name: 'The Waking God', sky: ['#2a1440', '#d87a5a'], fog: [44, 120], sun: '#ffc890', light: [.95, .78, .7], floorY: -30, abyss: 'dark', colors: ['#3a2230', '#5a3440', '#e8c8a0'],
      start: [0, 0, 1], pieces: [{ k: 'deck', x: 0, y: 0, z: 0, w: 9, d: 6, open: true }],
      palette: { top: '#e8d8b8', side: '#b8a488', under: '#786a58', trim: '#fff2d8', pattern: 'bone' },
      art(a) {
        for (const s of [-1, 1]) {                                                                 // horns, ears, shoulders
          for (let k = 0; k < 6; k++) a.box(s * (5 + k * .55), -.6 + k * .7, .5 - k * .7, 1.7 - k * .22, 1.4, 1.7 - k * .22, k > 3 ? '#fff2d8' : '#c8b498', 'bone', 0, 0, -s * .3);
          a.box(s * 5.4, -2.6, .5, 1.6, 2.6, 4, '#c8b498', 'bone');
          a.box(s * 9.5, -6, 2.5, 5.4, 3.4, 5.4, '#a89478', 'stone');
        }
        a.box(0, -3, .3, 9.6, 4.8, 6, '#c8b498', 'bone'); a.box(0, -6.2, 1.5, 12, 2.4, 8, '#a89478', 'stone');
        a.far(0, -8.4, -24, 80, 2, 80, '#8a5450', 'sand');
        for (let i = 0; i < 3; i++) a.far(LANE[i], -7.35, -27, i === 1 ? 6 : 5, .2, 44, '#d8a870', 'sand');
        for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1; a.box(s * a.rr(16, 32), -7 + a.rr(0, 2), a.rr(-48, 8), a.rr(1, 4), a.rr(1, 5), a.rr(1, 4), a.pick(['#c8b498', '#8a6a5a', '#a88a6a']), 'bone', a.rr(-.5, .5), a.rr(0, 3), a.rr(-.5, .5)); }
      }
    }),
    make() {
      const GY = -7.3, START = -46, HIT0 = -24, HIT1 = -8, END = -5;
      let carts = [], arms = [], foot, pads = [], swing = [9, 9, 9], cool = new Map();
      const travel = S => (S[6] <= 1 ? 4 : S[1] >= 2 ? 3.4 : S[3] >= 8 ? 1.75 : S[3] >= 4 ? 2.1 : 2.55);
      const zAt = S => START + (S[2] - S[5]) / travel(S) * (END - START);
      const open = S => S[2] >= S[5] && zAt(S) > HIT0 && zAt(S) < HIT1;
      const nextCart = (S, wait = .55) => { S[6]++; S[5] = S[2] + wait; const n = S[6], pick = S[3] < 3 ? (n % 2 ? -1 : 1) : [-1, 0, 1][(noise(n, 5) * 3) | 0]; S[4] = pick; };
      // left side of the head swings the left fist, right side the right; a Roll chomps the middle
      const laneOfHit = h => h.x < -.8 ? -1 : h.x > .8 ? 1 : null;
      const was = new Map(), rammed = { n: 0, hits: 0, lane: 0 };
      const m = piece({
        n: 12, title: 'THE OLD GOD WAKES', how: 'BONK left or right to punch. ROLL to chomp!', color: '#ffd9a0', who: 'Digger Mags', failWord: 'ONE GOT THROUGH!', easier: 'The old boy is waking properly. Slower carts.', winWord: 'BONES SAVED!', winSub: 'He lies back down, very pleased', go: 'WAKE UP!',
        demo: { from: [-1, 0, 1], to: [-3, 0, 0], act: 'bonk', label: 'LEFT SIDE: LEFT FIST' }, cp: () => [0, 0, 1], kill: () => -4, hearts: 4,
        rollback: S => { S[3] = Math.max(0, S[3] - 3); nextCart(S, 1.4); },
        foes: [
          { kind: 'lob', n: 3, every: 3, first: 7, dmg: 10, push: 9, color: '#d8c8ff', word: 'BONK!', ring: '#b06bff', flight: 1.3, arc: 9, scale: 2.2,
            count: (S, h) => S[3] < 2 ? 0 : 1 + Math.floor(h / 3) + (S[3] >= 7 ? 1 : 0), from: S => ({ x: LANE[S[4] + 1], y: -3, z: Math.min(-8, zAt(S)) }),
            look: (b, l) => { b.box(0, 0, 0, .8, .7, .8, '#fff2d8', 'bone'); b.box(0, -.45, .1, .5, .28, .5, '#e8d8b8', 'bone'); for (const s of [-1, 1]) l.box(s * .2, .05, .42, .2, .2, .06, '#b06bff'); } },
          { n: 2, every: 5, speed: 3.2, dmg: 9, push: 9, name: 'GRAVE BATS!', word: 'BITE!', color: '#b06bff', scale: 2.2,
            count: (S, h) => S[3] < 5 ? 0 : h > 2 || S[3] >= 9 ? 2 : 1, from: (S, i) => ({ x: i ? 9 : -9, y: 1, z: -5 }), look: looks.critter('#3a2a4a', '#1a1028') }
        ],
        build(root) {
          LANE.forEach(x => {
            const c = group(root, x, GY, START);
            model(c, (b, l) => {
              b.box(0, 1.4, 0, 4, .8, 3.2, '#5a3a6a', 'wood'); for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(s * 2.1, .8, e * 1.2, .5, 1.6, 1.6, '#2a1a2a', 'metal');
              for (let i = 0; i < 6; i++) b.box(-1.4 + i * .55, 2.4 + (i % 3) * .5, (i % 2) * .8 - .4, 3, .55, .55, '#fff2d8', 'bone', noise(i), noise(i, 2) * 3, noise(i, 3));
              b.box(0, 3.4, -1.9, 1.2, 2.2, .8, '#1a1428', 'cloth'); l.box(0, 4.9, -1.9, 1.1, .8, .7, '#d8c8ff'); b.box(0, 4.6, .9, .25, 4.4, .25, '#c8c8d8', 'metal'); l.box(1.1, 6.2, .9, 2, 1.2, .14, '#b06bff');
            });
            c.userData.now = ring(root, '#8aff6a', 3.2, 20);
            carts.push(c);
          });
          for (const s of [-1, 1]) {                                        // his arms, resting on the ground beside the head
            const g = group(root, s * 10, -5, 2);
            model(g, (b, l) => {
              b.box(0, 0, -3.4, 2.6, 2.6, 7.4, '#b8a488', 'bone', -.08, 0, 0); b.box(0, -.6, -9, 2.3, 2.3, 5, '#c8b498', 'bone');
              b.box(0, -.4, -13, 5, 3.4, 4, '#f4e4c4', 'bone'); for (let i = -1; i <= 1; i++) b.box(i * 1.6, -1, -15.6, 1.2, 1.5, 1.8, '#fff2d8', 'bone');
              l.box(0, 1.32, -13, 2.4, .1, 1.6, '#b06bff');
            });
            arms.push(g);
          }
          foot = group(root, 0, -5, -5);                                     // the jaw, which lunges to chomp the middle
          model(foot, (b, l) => { b.box(0, 0, 0, 7, 2, 3, '#e8d8b8', 'bone'); for (let i = -3; i <= 3; i++) b.box(i * 1, 1.4, -1.1, .7, 1.2, .7, '#fff2d8', 'bone'); l.box(0, 1.05, .4, 5, .1, 1, '#8affd0'); });
          for (const [x, w] of [[-3, 2.6], [0, 1.4], [3, 2.6]]) {
            const g = group(root, x, .06, -.4);
            model(g, (b, l) => {
              if (x) { l.box(0, 0, 0, w * .8, .05, .9, '#b06bff'); for (let i = 0; i < 4; i++) l.box(-w * .3 + i * w * .2, 0, -.75, .3, .05, .6, '#b06bff'); l.box(Math.sign(x) * -w * .48, 0, .15, .4, .05, .5, '#b06bff'); }
              else { l.box(0, 0, 0, .9, .05, 1.3, '#ffd23d'); for (let i = -1; i <= 1; i++) l.box(i * .34, 0, -.9, .24, .05, .34, '#ffd23d'); }
            });
            pads.push(g);
          }
                  },
        host(dt, hits, api) {
          const S = api.S;
          if (!S[6]) nextCart(S, .2);
          let used = null;
          for (const h of hits) { const l = laneOfHit(h); if (l !== null) { S[7]++; S[8] = l; used = used ?? l; if (l === S[4] && open(S)) used = l; } }
          for (const q of party()) { const d = was.get(q.peer); was.set(q.peer, q.dodge); if (q.dodge && !d) { S[7]++; S[8] = 0; if (S[4] === 0 && open(S)) used = 0; } }
          if (S[2] < S[5]) return;
          const hit = open(S) && (S[4] === 0 ? used === 0 : hits.some(h => laneOfHit(h) === S[4]));
          if (hit) { S[3]++; S[9]++; S[10] = S[4]; if (S[3] >= NEED) m.win(); else nextCart(S); }
          else if (zAt(S) >= END) { api.slip(); nextCart(S, 1); }
        },
        local(dt, me, api) {
          const S = api.S;
          if (S[6] !== rammed.n) {                                      // a new cart and no hit: the last one rammed him
            if (rammed.n > 0 && S[9] === rammed.hits) { const l = rammed.lane; api.knock(-l * 12, l ? 3 : 12, .42, 10); ctx.callout('HE SHUDDERS!'); ctx.shake(1); thud(); }
            rammed.n = S[6];
          }
          rammed.hits = S[9]; rammed.lane = S[4];
        },
        react(P, api) {
          const S = api.S;
          if (S[7] > P[7]) { swing[S[8] + 1] = 0; tone(160, 70, .25, 'sawtooth', .1); }
          if (S[9] > P[9]) { const x = LANE[S[10] + 1], z = zAt(P); tone(900, 100, .5, 'square', .14); thud(); ctx.shake(.8); puff(x, GY + 3, z, ['#fff2d8', '#b06bff', '#ffd66a'], 70, 14, 9, .7, 1.3); ctx.floatText(x, GY + 8, z, S[3] + ' OF ' + NEED, '#ffd66a'); if (S[3] === 3) { ctx.callout('UP THE MIDDLE: ROLL!'); ctx.say('Digger Mags', 'One up the middle! ROLL and he chomps!', '#ffd9a0'); } if (S[3] === 8) ctx.callout('FASTER!'); }
          if (S[6] > P[6]) tone(S[4] < 0 ? 330 : S[4] > 0 ? 520 : 420, S[4] < 0 ? 330 : S[4] > 0 ? 520 : 420, .16, 'square', .08);
        },
        view(dt, t, api) {
          const S = api.S, won = S[11] > 0, live = S[0] === 1 && !won && S[6] > 0 && S[2] >= S[5];
          carts.forEach((c, i) => {
            const on = live && S[4] === i - 1;
            c.visible = on; c.userData.now.visible = on && open(S);
            if (on) { c.position.set(LANE[i], GY + Math.abs(Math.sin(t * 14)) * .25, zAt(S)); c.userData.now.position.set(LANE[i], GY + .4, zAt(S)); }
          });
          for (let i = 0; i < 3; i++) swing[i] += dt;
          const k = i => swing[i] < .45 ? Math.sin(swing[i] / .45 * Math.PI) : 0;       // out and back
          arms.forEach((g, i) => { const q = k(i * 2); g.position.set((i ? 1 : -1) * 10, -5 + Math.sin(q * Math.PI) * 5 - (won ? S[11] * 1.2 : 0), 2 - q * 5); g.rotation.x = Math.sin(q * Math.PI) * .25 + (q ? 0 : Math.sin(t * 1.3 + i) * .02); });
          foot.position.set(0, -5 - (won ? S[11] : 0), -5 - k(1) * 7);
          pads.forEach((g, i) => { const on = live && S[4] === i - 1; g.scale.setScalar(on ? 1.25 + Math.sin(t * 12) * .15 : .85); g.position.y = on && open(S) ? .12 : .05; });
        },
        hud: S => { const what = S[4] < 0 ? '<< BONK LEFT' : S[4] > 0 ? 'BONK RIGHT >>' : 'MIDDLE: ROLL!'; return `${S[3]} of ${NEED}   ${S[6] ? what : ''}`; },
        target: () => null,
        centre: () => ({ x: 0, y: -5, z: -12 }),
        camera: () => camera({ x: 0, y: -5, z: -12 }, 29, .92)
      });
      return m;
    }
  };

  /* ============ great_ladle: bowl, handle, pour ============ */
  const HAM = [4.5, -3.5];
  DEFS.great_ladle = {
    name: 'The Giant Ladle', hint: 'Bonk the glow, then pour', items: [], seconds: 70,
    stage: () => stageMap({
      name: 'The World Forge', sky: ['#1a0804', '#8a2a10'], fog: [30, 90], sun: '#ff9a4a', light: [1, .74, .58], floorY: -10, abyss: 'lava', colors: ['#8a1a04', '#ff5a10', '#ffd23a'],
      start: [-4.1, 0, 7.5], pieces: [{ k: 'deck', x: 0, y: 0, z: 0, w: 10, d: 20, open: true }],
      palette: { top: '#6a6a7c', side: '#3e3e4c', under: '#20202a', trim: '#e89a40', pattern: 'metal' },
      art(a) {
        for (const z of [-11.4]) { for (const s of [-1, 1]) a.box(s * 7, 2, z, 2.4, 16, 2, '#5a3a34', 'brick'); a.box(0, 10.5, z, 16, 2, 2, '#5a3a34', 'brick'); }
        for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = -24 + i * 6; a.box(s * 15, -2, z, 5, 16, 5, '#3a2224', 'brick'); a.glow(s * 12.4, -1 + (i % 3) * 2, z, .2, 2.4, 1.8, '#ff8a2a'); a.fire(s * 12, 6.4, z, ['#ff5a10', '#ffd23a'], 1.6); }
        a.smoke(0, 10, -16, ['#6a4a4a'], 5);
      }
    }),
    make() {
      let shapes = [], hammers = [], slats, lever, arm, vat, soup, chains, stem, mark, pourT = 9, was = new Map(), seen = [];
      const beat = S => (S[1] >= 2 ? 2.8 : S[3] >= 4 ? 1.75 : 2.05);
      const phase = S => S[3] < 4 ? 0 : S[3] < 8 ? 1 : 2;
      const speed = S => phase(S) === 1 ? -3.2 : 2.1;
      const lz = S => Math.sign(speed(S)) * (8 - (S[2] * Math.abs(speed(S))) % 16);       // where the piece is on the belt
      const cycle = S => Math.floor(S[2] / beat(S));
      const glowing = S => (S[2] % beat(S)) > .1 && (S[2] % beat(S)) < beat(S) * .58;
      // on the handle shapes the glow jumps between the two ends
      const hot = S => { const z = lz(S); return phase(S) === 1 ? { x: 0, y: 0, z: z + (cycle(S) % 2 ? -3 : 1) } : { x: 0, y: 0, z }; };
      const slam = (S, i) => (S[2] + i * beat(S) / 2) % beat(S);
      const under = (q, i) => Math.abs(q.x) < 3.4 && Math.abs(q.z - HAM[i]) < 1.2;
      const swingX = S => Math.sin(S[2] * (S[1] >= 2 ? 2.3 : 3.4)) * 5.5;
      const LEVER = { x: 0, y: 0, z: 5 };
      const m = piece({
        n: 12, title: 'THE GIANT LADLE', how: 'BONK it while it GLOWS. Dodge the hammers', color: '#ffb347', who: 'Smitty Soot', failWord: 'FLATTENED!', easier: 'The hammers take a longer breath.', winWord: 'FORGED!', winSub: 'A proper helping at last',
        demo: { from: [-3, 0, 8], to: [-1.6, 0, 7], act: 'bonk', label: 'HIT THE GLOW' }, kill: () => -4, cp: () => [-4.2, 0, 7.5], hearts: 4,
        rollback: S => { S[3] = S[3] >= 8 ? 8 : S[3] >= 4 ? 4 : 0; S[8] = 0; },
        foes: [
          { n: 4, every: 3.6, speed: 3.3, dmg: 9, push: 9, name: 'FORGE IMPS!', word: 'SCORCH!', color: '#ff8a2a', ring: '#ff8a2a', scale: 1.6,
            count: (S, h) => S[2] < 5 ? 0 : 1 + Math.floor(h / 2) + (S[3] >= 4 ? 1 : 0),
            from: (S, i) => ({ x: i % 2 ? 8 : -8, y: 0, z: [-7, 6, 1, -2][i] }), look: looks.critter('#ff5a10', '#4a1a10') },
          { kind: 'lob', n: 2, every: 3, dmg: 11, push: 8, color: '#ffd23a', word: 'HOT!', ring: '#ff5a10', flight: 1.2, arc: 6,
            count: (S, h) => S[3] < 4 ? 0 : S[3] >= 8 && h > 1 ? 2 : 1, from: () => ({ x: 0, y: 1, z: -11 }), look: looks.ball('#8a2a10', '#ffd23a') }
        ],
        build(root) {
          slats = scroller(root, 1.5, 13, -10, b => b.box(0, .03, 0, 6.6, .05, .7, '#6a6a7a', 'metal'));
          const made = (fn) => { const g = group(root), cold = model(g, b => fn(b, '#8a8a9a', b), true), lit = model(g, (b, l) => fn(l, '#ffb347', l), true); return { g, cold, lit }; };
          shapes.push(made(q => { q.box(0, .35, 0, 3, .34, 3, q.tint ?? '#ffb347', 'metal'); }));
          shapes.push(made(q => { q.box(0, .25, 0, 2.6, .3, 2.6, '#ffb347', 'metal'); for (const s of [-1, 1]) { q.box(s * 1.45, .75, 0, .34, 1.1, 3.2, '#ffb347', 'metal'); q.box(0, .75, s * 1.45, 2.6, 1.1, .34, '#ffb347', 'metal'); } }));
          shapes.push(made(q => { q.box(0, .25, 0, 2.6, .3, 2.6, '#ffb347', 'metal'); for (const s of [-1, 1]) { q.box(s * 1.45, .8, 0, .34, 1.2, 3.2, '#ffb347', 'metal'); q.box(0, .8, s * 1.45, 2.6, 1.2, .34, '#ffb347', 'metal'); } q.box(0, 1.2, -3.2, .6, .5, 3.6, '#ffb347', 'metal'); q.box(0, 1.6, -5.1, .7, 1.2, .5, '#ffb347', 'metal'); }));
          HAM.forEach(z => {
            const g = group(root, 0, 0, z), h = group(g);
            model(h, (b, l) => { b.box(0, .7, 0, 6.6, 1.4, 2.2, '#54545e', 'metal'); l.box(0, .08, 0, 6.4, .14, 2, '#ff5a2a'); for (const s of [-1, 1]) b.box(s * 3.7, 3, 0, .5, 6, .5, '#2e2e3a', 'metal'); }, false);
            const mark = model(g, (b, l) => { for (const s of [-1, 1]) { l.box(s * 3.4, .09, 0, .2, .04, 2.4, '#ff4d5e'); l.box(0, .09, s * 1.2, 6.9, .04, .2, '#ff4d5e'); } });
            hammers.push({ g, h, mark });
          });
          stem = group(root);
          model(stem, (b, l) => { l.box(0, .9, -.5, .6, .5, 1, '#ffd23a', 'metal'); }, true);
          mark = ring(root, '#fff2a8', 1.3, 16);
          vat = group(root, 0, 0, -4);
          model(vat, b => { for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; b.box(Math.cos(an) * 2.6, .7, Math.sin(an) * 2.6, 1.4, 1.4, .5, '#4a3a40', 'metal', 0, -an + Math.PI / 2, 0); } });
          soup = model(vat, (b, l) => l.box(0, 0, 0, 4.6, .1, 4.6, '#8aff5a'));
          chains = group(root);
          model(chains, b => { for (let k = 0; k < 10; k++) for (const s of [-1, 1]) b.box(s * 1.4, 2 + k * .8, 0, .18, .6, .18, '#3a3a44', 'metal'); });
          lever = group(root, LEVER.x, 0, LEVER.z);
          model(lever, (b, l) => { b.box(0, .2, 0, 1.2, .4, 1.2, '#54586a', 'metal'); l.box(0, .42, 0, 1.3, .06, 1.3, '#ffd23d'); });
          arm = group(lever, 0, .3, 0); model(arm, (b, l) => { b.box(0, .8, 0, .24, 1.6, .24, '#c8c8d8', 'metal'); l.box(0, 1.7, 0, .6, .6, .6, '#ff4d5e'); }, true);
        },
        host(dt, hits, api) {
          const S = api.S, c = cycle(S);
          if (phase(S) < 2) {
            const p = hot(S);
            for (const h of hits) if (Math.hypot(h.x - p.x, h.z - p.z) < 2.9) {
              if (!glowing(S)) S[4]++;
              else if (S[6] !== c + 1) { S[6] = c + 1; S[3]++; if (S[3] === 8) S[7] = S[2]; }
            }
            for (const q of alive()) HAM.forEach((_, i) => { const k = q.peer + i, v = slam(S, i); if (was.get(k) > v && under(q, i) && !q.dodge) S[5]++; was.set(k, v); });
          } else if (S[2] - S[7] > 1) {
            if (hits.some(h => Math.hypot(h.x - LEVER.x, h.z - LEVER.z) < 2.2) && S[2] - S[9] > .8) {
              S[9] = S[2];
              if (Math.abs(swingX(S)) < (S[1] >= 2 ? 2.6 : 1.8)) { if (++S[3] >= 11) m.win(); } else if (++S[8] % 2 === 0) api.slip();
            }
          }
        },
        local(dt, me, api) {
          const S = api.S;
          if (phase(S) === 2) return;
          if (Math.abs(me.x) < 3.3 && me.y < .2) ctx.push(0, speed(S) * .8);
          HAM.forEach((z, i) => {
            const v = slam(S, i), o = seen[i];
            if (o !== undefined && o > v && under(me, i) && !mine().dodge) { ctx.hold(.35); api.knock(me.x >= 0 ? 12 : -12, 0, .42, 14); ctx.callout('FLATTENED!'); }
            seen[i] = v;
          });
        },
        react(P, api) {
          const S = api.S, p = hot(P);
          if (S[3] > P[3] && P[3] < 8) { chime(400 + S[3] * 45, .12); ctx.shake(.3); puff(p.x, 1.4, p.z, ['#ffd23a', '#ff8a2a', '#ffffff'], 40, 8, 6); ctx.floatText(p.x, 3, p.z, S[3] === 4 ? 'A BOWL!' : S[3] === 8 ? 'A LADLE!' : 'CLANG!', '#ffd23a'); }
          if (S[3] === 4 && P[3] < 4) { ctx.callout('NOW THE HANDLE!'); ctx.say('Smitty Soot', 'Belt\'s backwards! Hit whichever END glows!', '#ffb347'); }
          if (S[3] === 8 && P[3] < 8) { ctx.callout('POUR IT!'); ctx.say('Smitty Soot', 'Pull the lever when it swings over the pot!', '#ffb347'); ctx.shake(.6); }
          if (S[3] > P[3] && P[3] >= 8) { pourT = 0; chime(523 + (S[3] - 8) * 120, .13); ctx.shake(.5); puff(0, 2, -4, ['#8aff5a', '#d8ffb0'], 60, 7, 8, .3, 1.2); ctx.floatText(0, 4, -4, 'SPLOSH! ' + (S[3] - 8) + ' OF 3', '#8aff5a'); }
          if (S[8] > P[8]) { pourT = 0; tone(300, 100, .4, 'sawtooth', .1); ctx.floatText(swingX(S), 3, -4, 'MISSED THE POT', '#ff8a8a'); }
          if (S[4] > P[4]) { tone(300, 240, .12, 'square', .1); ctx.floatText(p.x, 2.4, p.z, 'CLANK. Wait for the glow', '#a8a8b8'); }
          if (phase(S) < 2) HAM.forEach((hz, i) => { if (slam(S, i) < slam(P, i) && S[0] === 1) { tone(100, 40, .25, 'sawtooth', .1); ctx.shake(.2); puff(0, .2, hz, ['#ffb347', '#6a6a7a'], 10, 6, 1); } });
        },
        view(dt, t, api) {
          const S = api.S, f = phase(S), b = beat(S), won = S[11] > 0;
          slats(S[2] * speed(S) * .9);
          shapes.forEach((q, i) => {
            q.g.visible = i === f;
            if (i !== f) return;
            if (f < 2) { const z = lz(S), end = f === 1; q.g.position.set(0, 0, z); q.g.rotation.set(0, 0, 0); q.lit.visible = glowing(S) && S[0] === 1; q.cold.visible = !q.lit.visible; q.lit.scale.setScalar(end ? 1 + Math.sin(t * 14) * .03 : 1); }
            else { const x = won ? 0 : swingX(S); pourT += dt; q.g.position.set(x, 3.4 + Math.abs(x) * .12, -4); q.g.rotation.set(pourT < .6 ? Math.sin(pourT / .6 * Math.PI) * 1.1 : won ? .9 : 0, 0, -x * .05); q.lit.visible = true; q.cold.visible = false; }
          });
          const spot = hot(S);
          stem.visible = f === 1; if (f === 1) { stem.position.set(0, 0, lz(S) - 1.4); stem.scale.z = .5 + (S[3] - 4) * 1.1; }
          mark.visible = f < 2 && S[0] === 1 && !won && glowing(S); mark.position.set(0, 1.5, spot.z); mark.rotation.y = t * 3;
          hammers.forEach((h, i) => {
            const v = slam(S, i), y = v < .35 ? 0 : v < 1 ? (v - .35) / .65 * 3 : v < b - .25 ? 3 : 3 * (b - v) / .25;
            h.g.visible = f < 2; h.h.position.y = S[0] === 1 && !won ? y : 4.4; h.mark.visible = S[0] === 1 && v > b - .9 && !won;
          });
          vat.visible = lever.visible = chains.visible = f === 2;
          soup.position.y = .25 + Math.min(3, Math.max(0, S[3] - 8)) * .36;
          if (f === 2) { chains.position.set(won ? 0 : swingX(S), 2.6, -4); arm.rotation.x = pourT < .5 ? -.9 : .4; }
          if (f === 1 && S[0] === 1 && glowing(S) && Math.random() < dt * 30) puff(spot.x, .9, spot.z, ['#fff2a8', '#ffd23a'], 2, 1.5, 2, .2, .5);
        },
        hud: S => phase(S) === 2 ? `Over the pot? BONK the lever! ${S[3] - 8} of 3` : phase(S) === 1 ? `HANDLE: hit the glowing end ${S[3] - 4} of 4` : `BOWL: ${glowing(S) ? 'IT GLOWS, BONK!' : 'wait for the glow'} ${S[3]} of 4`,
        target: S => phase(S) === 2 ? LEVER : hot(S),
        centre: () => ({ x: 0, y: 1, z: -2 }),
        camera: S => phase(S) === 2 ? camera({ x: 0, y: 1.6, z: -1 }, globalThis.innerHeight > globalThis.innerWidth ? 23 : 15, .5) : camera({ x: (ctx.me?.x ?? 0) * .3, y: .5, z: lerp((ctx.me?.z ?? 0), 0, .45) - 1 }, 16, .9)
      });
      return m;
    }
  };

  return DEFS;
}
