// Weird but solvable puzzles. The host moves them on using only where goblins stand, what they emote and the
// clock; guests redraw from a short list of numbers. Mistakes cost a bump or a monster, never the puzzle.
export function createPuzzleMissions(ctx) {
  const { THREE, scene, kit } = ctx;
  const TAU = Math.PI * 2, far = Math.hypot;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const count = (v, fallback, a, b) => clamp(Math.round(Number.isFinite(v) ? v : fallback), a, b);
  const round2 = v => Math.round(v * 100) / 100;
  const ones = m => { let n = 0; for (; m; m >>>= 1) n += m & 1; return n; };
  const mix = (list, R) => { for (let i = list.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const tune = (notes, wave = 'square', vol = .09, gap = .09) => notes.forEach((f, i) => ctx.tone?.(f, f * 1.01, .16, wave, vol, i * gap));
  const thud = () => ctx.tone?.(150, 50, .35, 'sawtooth', .16);
  const word = (v, fallback) => typeof v === 'string' && v ? v.slice(0, 24) : fallback;
  const Cap = t => t[0].toUpperCase() + t.slice(1);
  const EMOTE = ['', 'DANCE', 'WAVE', 'LAUGH', 'RAGE'];          // the names on the emote buttons

  /* ---------- 7x7 pixel symbols, readable from far away ---------- */
  const ICON = {
    note: '...####|...#..#|...#..#|...#...|.###...|####...|.##....', star: '...#...|..###..|#######|.#####.|..###..|.##.##.|##...##',
    moon: '..####.|.###...|###....|###....|###....|.###...|..####.', heart: '.##.##.|#######|#######|#######|.#####.|..###..|...#...',
    skull: '.#####.|#######|#..#..#|#..#..#|#######|.#####.|.#.#.#.', fish: '.......|#..###.|##.##.#|#######|##.####|#..###.|.......',
    cheese: '.....##|...####|.######|#######|##.####|####.##|#######', boot: '.###...|.###...|.###...|.###...|.####..|.######|.######',
    egg: '..###..|.#####.|.#####.|#######|#######|.#####.|..###..', candle: '...#...|..##...|...#...|..###..|..###..|..###..|.#####.',
    key: '.......|.##....|#..#...|#..####|#..#.#.|.##....|.......', bone: '.......|##...##|###.###|#######|###.###|##...##|.......',
    crown: '.......|#..#..#|##.#.##|#######|#######|#.#.#.#|#######', bell: '...#...|..###..|.#####.|.#####.|.#####.|#######|...#...',
    mushroom: '..###..|.#####.|##.##.#|#######|..###..|..###..|..###..', eye: '.......|..###..|.#...#.|#..#..#|.#...#.|..###..|.......',
    dance: '#..#..#|.#.#.#.|..###..|...#...|..###..|.##.##.|##...##', wave: '.#.#.#.|.#.#.#.|.#.#.#.|.######|#######|.#####.|..###..',
    laugh: '.#####.|#######|#.###.#|#######|#.....#|##...##|.#####.', rage: '#.....#|###.###|#######|##.#.##|#######|#.#.#.#|.#####.',
    ask: '..###..|.#...#.|.....#.|....#..|...#...|.......|...#...',
    x: '#.....#|.#...#.|..#.#..|...#...|..#.#..|.#...#.|#.....#', zed: '.#####.|....##.|...##..|..##...|.##....|.#####.|.......'
  };
  // a symbol as blocks: standing up (facing south) or lying flat on the ground (top row to the north)
  function icon(b, name, s, color, flat, x = 0, y = 0, z = 0) {
    ICON[name].split('|').forEach((row, r) => {
      for (let c = 0; c < row.length; c++) if (row[c] === '#') {
        if (flat) b.box(x + (c - 3) * s, y, z + (r - 3) * s, s, .07, s, color, 'plain');
        else b.box(x + (c - 3) * s, y + (3 - r) * s, z, s, s, s * 1.1, color, 'plain');
      }
    });
  }

  /* ---------- a patch of open ground to play on ---------- */
  function centre(area) {
    const clear = (i, j, h) => { for (let a = -h; a <= h; a++) for (let b = -h; b <= h; b++) if (ctx.solid(i + a, j + b)) return false; return true; };
    const [mi, mj] = area.middle ?? area.cells[0];
    if (clear(mi, mj, 4)) return [mi, mj];
    const near = [...area.cells].sort((a, b) => far(a[0] - mi, a[1] - mj) - far(b[0] - mi, b[1] - mj));
    for (const h of [4, 3, 2]) { const c = near.find(c => clear(c[0], c[1], h)); if (c) return c; }
    return [mi, mj];
  }

  function stage(area) {
    const [ci, cj] = centre(area), cx = ctx.toWorld(ci), cz = ctx.toWorld(cj);
    const root = new THREE.Group(); scene.add(root);
    const at = (dx, dz, up = 0) => { const x = cx + dx, z = cz + dz; return { x, z, y: ctx.heightAt(x, z) + up }; };
    // make(parent, x, y, z, draw(lit, glow), tall): tall things fade when they stand between camera and goblin
    function make(parent, x, y, z, draw, tall) {
      const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
      const b = kit.builder(2), l = kit.builder(2); draw(b, l);
      const m = b.mesh(g, tall ? kit.MATS.world : kit.MATS.body); l.mesh(g, tall ? kit.MATS.worldGlow : kit.MATS.glow);
      if (m && tall) m.castShadow = true;
      return g;
    }
    const piece = (dx, dz, draw, up = 0, tall = false) => { const p = at(dx, dz, up); return make(root, p.x, p.y, p.z, draw, tall); };
    // many small things spread over the ground, merged into one mesh
    function spread(spots, draw, up = 0, tall = false) {
      const o = at(0, 0, up);
      return make(root, o.x, o.y, o.z, (b, l) => spots.forEach(([dx, dz], i) => draw(b, l, dx, at(dx, dz, up).y - o.y, dz, i)), tall);
    }
    const s = {
      ci, cj, cx, cz, root, at, make, piece, spread,
      put(g, dx, dz, up = 0) { const p = at(dx, dz, up); g.position.set(p.x, p.y, p.z); return g; },
      rel: q => [q.x - cx, q.z - cz],
      near: (q, dx, dz, r) => far(q.x - cx - dx, q.z - cz - dz) < r,
      // a ring of ten little lights around a spot, to show time or filling up
      gauge(dx, dz, radius, color, up = .16) {
        const lamps = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return piece(dx + Math.sin(a) * radius, dz + Math.cos(a) * radius, (b, l) => l.box(0, 0, 0, .2, .2, .2, color), up); });
        const set = f => lamps.forEach((g, i) => g.visible = i < Math.round(clamp(f, 0, 1) * 10));
        set(0);
        const move = (nx, nz) => lamps.forEach((g, i) => { const a = i / 10 * TAU; s.put(g, nx + Math.sin(a) * radius, nz + Math.cos(a) * radius, up); });
        return { set, move };
      },
      // a signpost at the back with one lamp for each step of the puzzle
      pips(n, dz = -5.3, color = '#ffd23d', up = 2.1, post = true) {
        const w = n * .6;
        if (post) piece(0, dz, b => { for (const e of [-1, 1]) b.box(e * (w / 2 + .2), up / 2, 0, .22, up + .3, .22, '#5a4030', 'bark'); b.box(0, up, -.1, w + .7, .6, .16, '#3a2a22', 'wood'); }, 0, true);
        const off = [], on = [];
        for (let i = 0; i < n; i++) {
          off.push(piece(i * .6 - w / 2 + .3, dz, b => b.box(0, 0, .02, .34, .34, .16, '#4a4450', 'stone'), up, true));
          on.push(piece(i * .6 - w / 2 + .3, dz, (b, l) => { l.box(0, 0, .06, .4, .4, .2, color); l.box(0, 0, .18, .18, .18, .06, '#ffffff'); }, up, true));
        }
        const set = k => on.forEach((g, i) => { g.visible = i < k; off[i].visible = i >= k; });
        set(0);
        return set;
      },
      // flat edging so a board reads as one thing
      frame(w, d, color = '#8a8496', z0 = 0) {
        const spots = [];
        for (let x = -w; x <= w + .01; x += w / Math.ceil(w)) for (const z of [-d, d]) spots.push([x, z0 + z, .6, .34]);
        for (let z = -d + 1; z <= d - .99; z += 1) for (const x of [-w, w]) spots.push([x, z0 + z, .34, .6]);
        spread(spots, (b, l, x, y, z, i) => b.box(x, y, z, spots[i][2], .1, spots[i][3], color, 'stone'), .02);
      },
      dispose() { scene.remove(root); kit.dispose(root); }
    };
    return s;
  }

  // fires when a goblin walks onto a new spot; where(goblin) -> spot number or -1
  function stepper(where) {
    const last = new Map();
    return (crew, fire) => {
      for (const q of crew) {
        const i = where(q), was = last.get(q.peer);
        last.set(q.peer, i);
        if (was !== undefined && i >= 0 && i !== was) fire(i, q);
      }
    };
  }
  // fires when a goblin stands still on a spot for a moment; fill[i] says how far along each spot is
  function dweller(where, need) {
    const memo = new Map(), fill = [];
    const run = (dt, crew, fire) => {
      fill.length = 0;
      for (const q of crew) {
        const i = where(q);
        let m = memo.get(q.peer);
        if (!m || m.i !== i) memo.set(q.peer, m = { i, t: 0, x: q.x, z: q.z, done: false });
        if (i < 0 || m.done) continue;
        if (far(q.x - m.x, q.z - m.z) > .3) { m.t = 0; m.x = q.x; m.z = q.z; } else m.t += dt;
        fill[i] = Math.max(fill[i] ?? 0, m.t / need);
        if (m.t >= need && (!fire || fire(i, q) !== false)) m.done = true;    // guests only watch
      }
      return fill;
    };
    // a new question: whoever is standing on a pad has to step off and on again before it counts
    run.hold = () => memo.forEach(m => { m.done = true; });
    return run;
  }

  // seconds since each goblin last moved, so a friend who has wandered off for a snack cannot jam anything
  function idler() {
    const memo = new Map();
    return q => {
      let m = memo.get(q.peer);
      if (!m || far(q.x - m.x, q.z - m.z) > .15) memo.set(q.peer, m = { x: q.x, z: q.z, t: ctx.time() });
      return ctx.time() - m.t;
    };
  }

  /* ---------- what every puzzle shares ---------- */
  function mission(S, spec) {
    let won = false, synced = false, told = false, seen = {};
    const live = {
      win() {
        if (won) return;
        won = true;
        const p = S.at(0, spec.prize ?? 0);
        ctx.drop?.(p.x, p.z, [43, 43, 43, 40]);
      },
      watch(key, value, fn) {                       // feedback when a number changes, on every device
        if (!(key in seen)) { seen[key] = value; return; }
        if (seen[key] === value) return;
        const old = seen[key]; seen[key] = value; fn(value, old);
      },
      burst(dx, dz, colors, up = .8, n = 24, speed = 4) { const p = S.at(dx, dz, up); ctx.emit(p.x, p.y, p.z, colors, { n, speed, up: 4, size: .16 }); },
      ring(dx, dz, color, r, time = .5) { const p = S.at(dx, dz, .05); ctx.ring(p.x, p.y, p.z, color, r, time); },
      say(dx, dz, text, color, up = 1.8) { const p = S.at(dx, dz, up); ctx.floatText(p.x, p.y, p.z, text, color); },
      shimmer(dt, dx, dz, color, up = .3) { if (Math.random() < dt * 14) { const p = S.at(dx + Math.random() - .5, dz + Math.random() - .5, up); ctx.emit(p.x, p.y, p.z, color, { n: 1, speed: .15, up: 1.6, g: -.6, life: .9, size: .11 }); } },
      blast(dx, dz, r, dmg, knock = 9) { const p = S.at(dx, dz); ctx.blast({ x: p.x, z: p.z, r, dmg, knock }); },
      monster(dx, dz) {                             // host: a grumpy local comes to see what the noise is
        if ((ctx.mobs?.('puzzle')?.length ?? 0) >= 3) return;
        const list = (ctx.roster?.() ?? []).filter(t => t !== 'brute' && t !== 'nest' && t !== 'cage' && t !== 'mole');
        const p = S.at(dx, dz), i = ctx.toCell(p.x), j = ctx.toCell(p.z);
        if (list.length && !ctx.solid(i, j)) ctx.spawn(list[Math.random() * list.length | 0], i, j, { tag: 'puzzle' });
      }
    };
    spec.wire(live);
    const party = () => ctx.party().filter(q => q.alive !== false);
    return {
      setup() {},
      update(dt) {
        const crew = party();
        if (ctx.isHost() && !won) spec.host(dt, crew);
        spec.draw(dt, crew, won);
        live.watch('won', won ? 1 : 0, v => {
          if (!v) return;
          tune([523, 659, 784, 1046, 1319], 'square', .09, .1);
          live.say(0, 0, 'SOLVED!', '#ffd23d', 2.6); ctx.shake?.(.25);
          for (let k = 0; k < 3; k++) live.ring(0, 0, ['#ffd23d', '#ffffff', '#5affb0'][k], 2.5 + k * 2, .5 + k * .2);
          for (const [dx, dz] of [[-3, -3], [3, -3], [0, 0], [-3, 3], [3, 3]]) live.burst(dx, dz, ['#ffd23d', '#ff5ad8', '#5affea', '#ffffff'], 1.5, 26, 6);
          const p = S.at(0, 0); ctx.fx?.pillar?.(p.x, p.y, p.z, '#ffd23d', 2, 12, 1.1);
        });
        if (!told && !won && ctx.me && far(ctx.me.x - S.cx, ctx.me.z - S.cz) < 7.5) { told = true; const t = spec.how?.(); if (t) ctx.toast?.(t); }
      },
      state: () => [won ? 1 : 0, ...spec.vals()].map(v => Number.isFinite(v) ? round2(v) + 0 : 0),       // + 0: no minus zero
      apply(a) {
        if (!Array.isArray(a) || a.length !== spec.vals().length + 1 || !a.every(Number.isFinite)) return;
        if (!synced) { synced = true; seen = {}; }   // joining late: do not replay old noises
        won = a[0] === 1;
        spec.load(a.slice(1));
      },
      done: () => won,
      hud: () => won ? 'Solved!' : spec.hud(),
      target: () => won ? null : spec.target(),
      dispose: () => S.dispose(),
      peek: () => spec.peek?.()                     // the answers, for tests
    };
  }
  const spot = (S, dx, dz) => ({ x: S.cx + dx, z: S.cz + dz });
  const closest = (S, list) => { let best = null, d = 1e9; for (const [dx, dz] of list) { const q = far(S.cx + dx - ctx.me.x, S.cz + dz - ctx.me.z); if (q < d) { d = q; best = spot(S, dx, dz); } } return best; };
  const anyNear = (S, crew, r) => crew.some(q => far(q.x - S.cx, q.z - S.cz) < r);

  /* ================= 1. the toadstool choir: watch the song, then step it ================= */
  function sequence(params = {}, area, R) {
    const S = stage(area), rounds = count(params.rounds, 3, 1, 4), first = count(params.length, 3, 2, 5);
    const PADS = [[-2.7, -2.3, '#ff5a6a', 'star', 523], [2.7, -2.3, '#45b7ff', 'moon', 659], [-2.7, 2.3, '#ffc83d', 'note', 784], [2.7, 2.3, '#5ad87a', 'heart', 988]];
    const songs = Array.from({ length: rounds }, (_, r) => { const song = []; for (let k = 0; k < Math.min(6, first + r); k++) { let p = R() * 4 | 0; if (p === song[k - 1]) p = (p + 1 + (R() * 3 | 0)) % 4; song.push(p); } return song; });
    let turn = 0, phase = 0, start = 0, pos = 0, last = -1, presses = 0, misses = 0, idle = 0, live;
    const flash = [0, 0, 0, 0];
    const gap = () => misses >= 3 ? 1 : .75;
    const song = () => songs[Math.min(turn, rounds - 1)];
    const singing = () => { if (phase !== 1) return -1; const t = (ctx.time() - start) / gap(), k = Math.floor(t); return t >= 0 && k < song().length && t - k < .7 ? song()[k] : -1; };
    const pads = PADS.map(([dx, dz, c, name]) => ({
      dim: S.piece(dx, dz, b => { for (const a of [0, .785]) b.box(0, .03, 0, 1.9, .14, 1.9, '#4a3a5a', 'stone', 0, a); b.box(0, .09, 0, 1.6, .1, 1.6, '#6a5a7a', 'wood'); icon(b, name, .2, c, true, 0, .17); }),
      lit: S.piece(dx, dz, (b, l) => { for (const a of [0, .785]) l.box(0, .06, 0, 2.1, .14, 2.1, c, 'plain', 0, a); icon(l, name, .2, '#ffffff', true, 0, .19); icon(l, name, .15, c, false, 0, 2, -.6); }, 0)
    }));
    // the conductor: a very large frog
    const frog = S.piece(0, -4.9, (b, l) => { b.box(0, .7, 0, 2.6, 1.4, 1.4, '#4a9a4a', 'scale'); b.box(0, 1.7, .1, 2.2, .8, 1.2, '#5ab85a', 'scale'); for (const e of [-1, 1]) { b.box(e * .7, 2.35, .2, .7, .6, .7, '#5ab85a', 'scale'); l.box(e * .7, 2.4, .58, .4, .36, .06, '#fff6c8'); l.box(e * .7, 2.4, .63, .16, .26, .05, '#1a1020'); b.box(e * 1.5, .25, .6, .9, .5, .9, '#3a8a3a', 'scale'); } b.box(0, .8, .72, 1.6, .9, .08, '#e8d8a0', 'cloth'); }, 0, true);
    const mouth = S.make(frog, 0, 1.45, .75, (b, l) => { b.box(0, 0, 0, 1.5, .3, .1, '#3a1020'); l.box(0, -.04, .05, .7, .12, .04, '#ff6a8a'); }, true);
    const pips = S.pips(rounds, -4.9, '#8dff8a', 3.3, false);
    const step = stepper(q => PADS.findIndex(p => S.near(q, p[0], p[1], 1.1)));
    return mission(S, {
      wire: l => live = l,
      how: () => 'Watch the stumps sing, then step on them in the same order',
      vals: () => [turn, phase, start, pos, last, presses, misses],
      load: a => [turn, phase, start, pos, last, presses, misses] = a,
      host(dt, crew) {
        const t = ctx.time();
        if (phase === 0 && anyNear(S, crew, 5.5)) { phase = 1; start = t + 1.2; }
        if (phase === 1 && t > start + song().length * gap()) { phase = 2; pos = 0; idle = t; }
        step(crew, i => {
          if (phase !== 2) return;
          last = i; presses++; idle = t;
          if (song()[pos] === i) {
            if (++pos < song().length) return;
            turn++; phase = 1; start = t + 1.6;
            if (turn >= rounds) { phase = 3; live.win(); }
          } else { misses++; phase = 1; start = t + 1.8; live.blast(PADS[i][0], PADS[i][1], 1.2, 7); }
        });
        if (phase === 2 && t - idle > 12) { phase = 1; start = t + .5; }          // forgot it? hear it again
      },
      draw(dt, crew) {
        const sing = singing();
        live.watch('sing', sing, v => { if (v >= 0) { tune([PADS[v][4]], 'triangle', .14); live.say(PADS[v][0], PADS[v][1], '♪', PADS[v][2]); } });
        live.watch('press', presses, () => { if (last < 0) return; const [dx, dz, c, , f] = PADS[last]; flash[last] = .45; tune([f], 'triangle', .14); live.ring(dx, dz, c, 1.8); live.burst(dx, dz, [c, '#ffffff'], .4, 12); });
        live.watch('miss', misses, () => { thud(); live.say(0, -4.9, 'RIBBIT! WRONG!', '#ff5a6a', 3.6); });
        live.watch('turn', turn, v => { if (v > 0 && v < rounds) { tune([659, 784, 1046]); live.say(0, -4.9, 'ENCORE!', '#8dff8a', 3.6); } });
        pads.forEach((p, i) => { flash[i] = Math.max(0, flash[i] - dt); const on = sing === i || flash[i] > 0 || phase === 3; p.lit.visible = on; p.dim.visible = !on; });
        mouth.scale.y = sing >= 0 ? 2.6 : 1;
        frog.scale.setScalar(1 + (sing >= 0 ? .05 : Math.sin(ctx.time() * 2) * .015));
        pips(turn);
        if (phase === 2 && misses >= 3) { const p = PADS[song()[pos]]; live.shimmer(dt, p[0], p[1], '#ffffff'); }        // mercy
      },
      hud: () => phase === 0 ? 'Visit the singing stumps' : phase === 1 ? `Listen... song ${turn + 1} of ${rounds}` : `Your turn: ${pos} of ${song().length}`,
      target: () => spot(S, 0, 0),
      peek: () => ({ phase, pads: PADS.map(p => spot(S, p[0], p[1])), next: song()[pos], wrong: (song()[pos] + 1) % 4 })
    });
  }

  /* ================= 2. stubborn stones: all of them down at once ================= */
  function plates(params = {}, area, R) {
    const S = stage(area), rot = R() * TAU, REACH = 3.9;
    let n = 0, hold = 7, fails = 0, peak = 0, live;
    const until = [0, 0, 0, 0, 0];
    const place = (i, m) => { const a = rot + i * TAU / (m || 3); return [round2(Math.cos(a) * REACH), round2(Math.sin(a) * REACH)]; };
    const stones = until.map(() => {
      const up = S.piece(0, 0, (b, l) => { b.box(0, .06, 0, 2, .14, 2, '#5a5468', 'brick'); b.box(0, .2, 0, 1.6, .18, 1.6, '#8a8496', 'stone'); icon(b, 'x', .13, '#4a3a5a', true, 0, .31); });
      const down = S.piece(0, 0, (b, l) => { b.box(0, .03, 0, 2, .1, 2, '#5a5468', 'brick'); l.box(0, .11, 0, 1.6, .08, 1.6, '#ffc83d'); icon(l, 'star', .18, '#fff6c8', true, 0, .17); });
      return { up, down, clock: S.gauge(0, 0, 1.45, '#ffe08a') };
    });
    const pips = S.pips(5, -5.6);
    const hum = [0, 0, 0, 0, 0];
    const charged = i => until[i] > ctx.time();
    const tally = () => { let k = 0; for (let i = 0; i < n; i++) if (charged(i)) k++; return k; };
    return mission(S, {
      wire: l => live = l,
      how: () => ctx.party().length > 1 ? 'Split up! Every stone must be down at the same time' : 'Stones stay down a few seconds after you leave. Run!',
      vals: () => [n, hold, fails, ...until],
      load(a) { n = a[0]; hold = a[1]; fails = a[2]; a.slice(3).forEach((v, i) => until[i] = v); },
      host(dt, crew) {
        if (!crew.length) return;
        const t = ctx.time(), want = clamp(crew.length + 1, 3, 5);
        if (!n || want < n) n = want;               // fewer goblins: fewer stones
        // long enough for one goblin to run the whole round, a bit longer after every flop
        hold = (n - 1) * 2 * REACH * Math.sin(Math.PI / n) / 4.3 + 3.4 + Math.min(5, fails) * .8;
        for (let i = 0; i < n; i++) { const [dx, dz] = place(i, n); if (crew.some(q => S.near(q, dx, dz, 1.15))) until[i] = t + hold; }
        const k = tally();
        peak = Math.max(peak, k);
        if (k === n) live.win();
        else if (!k && peak >= 2) { peak = 0; if (++fails % 2 === 0) live.monster(0, 0); }
      },
      draw(dt, crew, won) {
        stones.forEach((s, i) => {
          const m = n || 3, shown = i < m, [dx, dz] = place(i, m), down = shown && (won || charged(i));
          if (s.m !== m) { s.m = m; S.put(s.up, dx, dz); S.put(s.down, dx, dz); s.clock.move(dx, dz); }
          s.up.visible = shown && !down; s.down.visible = down;
          const left = until[i] - ctx.time();
          s.clock.set(!shown || won ? 0 : left / hold);
          live.watch('down' + i, down ? 1 : 0, v => { if (won) return; if (v) { tune([220 + i * 70, 330 + i * 90]); live.ring(dx, dz, '#ffc83d', 1.8); } else { ctx.tone?.(300, 120, .2, 'triangle', .1); live.burst(dx, dz, ['#8a8496'], .2, 8, 2); } });
          const sec = down && !won && left < 3 ? Math.ceil(left) : 0;
          if (sec !== hum[i]) { if (sec) ctx.tone?.(900, 900, .05, 'square', .05); hum[i] = sec; }
        });
        live.watch('fails', fails, () => live.say(0, 0, 'Too slow! Again!', '#ff8c6a'));
        pips(won ? n : tally());
      },
      hud: () => `Stones down at once: ${tally()} of ${n || 3}`,
      target: () => closest(S, Array.from({ length: n || 3 }, (_, i) => i).filter(i => !charged(i)).map(i => place(i, n || 3))),
      peek: () => ({ n, hold, plates: Array.from({ length: n || 3 }, (_, i) => spot(S, ...place(i, n || 3))) })
    });
  }

  /* ================= 3. the great roll: shove the wheels into their own holes ================= */
  // what a wheel is made of, picked from its name: [body, pattern, spots, lid]
  const WHEEL = [[/toy/, ['#3a78d8', 'wood', '#e8b82a', '#fff0d0']], [/antacid|medicine|pill/, ['#e8eef4', 'plain', '#8ab8e8', '#ffffff']], [/paper|weight|stone|rock/, ['#8a8496', 'stone', '#bfe8ff', '#d8d4e0']],
    [/lava|plug|cork/, ['#4a2e30', 'crack', '#ff8a2a', '#c8a888']], [/./, ['#ffcf4a', 'sand', '#c8902a', '#fff0c0']]];
  function push(params = {}, area, R) {
    const S = stage(area), thing = word(params.thing, 'cheese wheels'), LIMIT = 4.5, [BODY, GRAIN, SPOT, LID] = WHEEL.find(w => w[0].test(thing))[1];
    const KIND = [['#ff5a6a', 'star'], ['#45b7ff', 'moon'], ['#5ad87a', 'heart']];
    const holes = mix([0, 1, 2], R).map(k => [(k - 1) * 3.3, -3.2]);
    const starts = mix([0, 1, 2], R).map(k => [(k - 1) * 2.9 + (R() - .5) * .6, 1.4 + R() * 1.4]);
    let n = 0, locked = 0, bounces = 0, live;
    const pos = starts.map(p => [...p]), shown = starts.map(p => [...p]);
    const count3 = () => n || 2;
    const list = () => Array.from({ length: count3() }, (_, i) => i);
    const socket = holes.map(([dx, dz], i) => {
      const [c, name] = KIND[i], round = (b, col, up) => { for (let q = 0; q < 12; q++) { const a = q / 12 * TAU; b.box(Math.sin(a) * 1.15, up, Math.cos(a) * 1.15, .62, .16, .34, col, 'plain', 0, a); } };
      return {
        dim: S.piece(dx, dz, b => { b.box(0, .02, 0, 1.7, .06, 1.7, '#2a2030', 'crack'); round(b, c, .08); icon(b, name, .19, c, true, 0, .1); }),
        lit: S.piece(dx, dz, (b, l) => { round(l, c, .12); l.box(0, .06, 0, 1.8, .06, 1.8, '#fff6c8'); })
      };
    });
    const wheels = KIND.map(([c, name]) => {
      const g = S.piece(0, 0, () => {});
      const body = S.make(g, 0, 0, 0, (b, l) => { for (const a of [0, .524, 1.047]) b.box(0, .5, 0, 1.45, .8, 1.45, BODY, GRAIN, 0, a); for (const [x, z, y] of [[.5, .55, .6], [-.62, .3, .4], [.2, -.7, .55], [-.35, -.55, .72]]) b.box(x, y, z, .24, .24, .24, SPOT); for (const a of [0, .524, 1.047]) b.box(0, .5, 0, 1.52, .22, 1.52, c, 'cloth', 0, a); b.box(0, .93, 0, 1.15, .08, 1.15, LID, 'plain'); icon(b, name, .14, c, true, 0, 1); }, true);
      return { g, body };
    });
    const pips = S.pips(3, -5.4), still = idler();
    const put = (i, dx, dz) => { pos[i][0] = clamp(dx, -LIMIT, LIMIT); pos[i][1] = clamp(dz, -LIMIT, LIMIT); };
    return mission(S, {
      wire: l => live = l,
      how: () => 'Walk into a wheel to shove it. Match the symbols!',
      vals: () => [n, locked, bounces, ...pos.flat()],
      load(a) { n = a[0]; locked = a[1]; bounces = a[2]; pos.forEach((p, i) => { p[0] = a[3 + i * 2]; p[1] = a[4 + i * 2]; }); },
      host(dt, crew) {
        if (!crew.length) return;
        if (!n) n = crew.length >= 3 ? 3 : 2;
        const movers = crew.filter(q => still(q) < .7);          // standing about shoves nothing
        for (let i = 0; i < n; i++) {
          if (locked >> i & 1) continue;
          let [x, z] = pos[i];
          for (const q of movers) {                 // a goblin's belly does the pushing
            const [gx, gz] = S.rel(q), d = far(x - gx, z - gz);
            if (d >= 1.2) continue;
            const by = Math.min(.5, 1.2 - d), ux = d > .02 ? (x - gx) / d : 0, uz = d > .02 ? (z - gz) / d : -1;
            x += ux * by; z += uz * by;
          }
          for (let k = 0; k < n; k++) if (k !== i) { const d = far(x - pos[k][0], z - pos[k][1]); if (d < 1.5 && d > .02) { x += (x - pos[k][0]) / d * (1.5 - d); z += (z - pos[k][1]) / d * (1.5 - d); } }
          put(i, x, z);
          for (let k = 0; k < n; k++) {
            if (far(pos[i][0] - holes[k][0], pos[i][1] - holes[k][1]) > .8) continue;
            if (k === i) { locked |= 1 << i; put(i, ...holes[i]); }
            else { bounces++; put(i, holes[k][0], holes[k][1] + 2.3); }   // wrong hole: it burps it back out
          }
        }
        if (locked === (1 << n) - 1) live.win();
      },
      draw(dt) {
        wheels.forEach((w, i) => {
          const on = i < count3(), s = shown[i], k = Math.min(1, dt * 16);
          const mx = (pos[i][0] - s[0]) * k, mz = (pos[i][1] - s[1]) * k;
          s[0] += mx; s[1] += mz;
          w.g.visible = on; S.put(w.g, s[0], s[1], locked >> i & 1 ? -.25 : 0);
          w.body.rotation.y += (mx - mz) * 1.3;
          w.body.position.y = Math.abs(Math.sin((s[0] + s[1]) * 3)) * .12;
          if (on && far(mx, mz) > .02 && Math.random() < dt * 12) live.burst(s[0], s[1], ['#c8b8a0'], .1, 2, 1.5);
          const t = socket[i]; t.dim.visible = on; t.lit.visible = on && !!(locked >> i & 1);
          if (locked >> i & 1) live.shimmer(dt, holes[i][0], holes[i][1], KIND[i][0]);
        });
        live.watch('locked', locked, (v, old) => { const i = Math.log2(v & ~old); if (!Number.isInteger(i)) return; tune([392, 523, 784]); live.ring(...holes[i], KIND[i][0], 2.4); live.burst(...holes[i], [KIND[i][0], '#ffffff']); live.say(...holes[i], 'PLOP!', KIND[i][0]); });
        live.watch('bounces', bounces, () => { ctx.tone?.(90, 260, .3, 'square', .14); live.say(0, -3.2, 'BURP! Wrong hole', '#c8ff7a'); });
        pips(ones(locked));
      },
      hud: () => `${Cap(thing)} in matching holes: ${ones(locked)} of ${count3()}`,
      target() {
        const open = list().filter(i => !(locked >> i & 1));
        const mine = open.find(i => S.near(ctx.me, ...pos[i], 2));
        return mine === undefined ? closest(S, open.map(i => pos[i])) : spot(S, ...holes[mine]);
      },
      peek: () => ({ n, locked, wheels: list().map(i => spot(S, ...pos[i])), holes: list().map(i => spot(S, ...holes[i])) })
    });
  }

  /* ================= 4. wake the fireflies: each jar flips itself and its neighbours ================= */
  function lights(params = {}, area, R) {
    const S = stage(area), GAP = 2.6, ALL = 511;
    const at = i => [(i % 3 - 1) * GAP, (Math.floor(i / 3) - 1) * GAP];
    const toggle = Array.from({ length: 9 }, (_, i) => { const x = i % 3, y = i / 3 | 0; let m = 0; for (let k = 0; k < 9; k++) if (Math.abs(k % 3 - x) + Math.abs((k / 3 | 0) - y) <= 1) m |= 1 << k; return m; });
    // start from all lit and undo a few presses: pressing those same jars again always solves it
    let need = 0, lamps = ALL, presses = 0, last = -1, quiet = 0, live, fill = [];
    for (const i of mix([0, 1, 2, 3, 4, 5, 6, 7, 8], R).slice(0, count(params.presses, 3, 2, 5))) { need |= 1 << i; lamps ^= toggle[i]; }
    const jars = toggle.map((_, i) => {
      const [dx, dz] = at(i);
      return {
        dim: S.piece(dx, dz, b => { b.box(0, .04, 0, 2, .12, 2, '#3a3450', 'stone'); b.box(0, .32, 0, .62, .46, .62, '#5a6478', 'metal'); b.box(0, .62, 0, .4, .16, .4, '#6a4a30', 'wood'); for (const e of [-1, 1]) b.box(e * .7, .11, 0, .24, .06, .24, '#6a6480'), b.box(0, .11, e * .7, .24, .06, .24, '#6a6480'); }),
        lit: S.piece(dx, dz, (b, l) => { b.box(0, .04, 0, 2, .12, 2, '#8a7a30', 'stone'); l.box(0, .12, 0, 1.7, .06, 1.7, '#e8c040'); l.box(0, .36, 0, .66, .5, .66, '#fff6a0'); b.box(0, .66, 0, .4, .14, .4, '#6a4a30', 'wood'); for (const e of [-1, 1]) l.box(e * .7, .17, 0, .24, .06, .24, '#ffffff'), l.box(0, .17, e * .7, .24, .06, .24, '#ffffff'); }),
        ring: S.gauge(dx, dz, .72, '#8ae8ff', .24)
      };
    });
    S.frame(4.1, 4.1, '#6a6480');
    const pips = S.pips(9, -5.3, '#fff6a0');
    const dwell = dweller(q => { for (let i = 0; i < 9; i++) { const [dx, dz] = at(i), [x, z] = S.rel(q); if (Math.abs(x - dx) < .95 && Math.abs(z - dz) < .95) return i; } return -1; }, .6);
    const hint = () => quiet > 30 || presses >= 8;
    return mission(S, {
      wire: l => live = l,
      how: () => 'Stand STILL on a jar: it flips that jar and the ones beside it',
      vals: () => [lamps, need, presses, last],
      load: a => [lamps, need, presses, last] = a,
      host(dt, crew) {
        fill = dwell(dt, crew, i => {
          if (lamps === ALL) return false;
          lamps ^= toggle[i]; need ^= 1 << i; presses++; last = i;
          if (lamps === ALL) live.win();
          else if (presses % 10 === 0) live.monster(...at(i));
        });
      },
      draw(dt, crew, won) {
        if (!ctx.isHost()) fill = dwell(dt, crew);
        quiet += dt;
        live.watch('presses', presses, () => {
          quiet = 0;
          if (last < 0) return;
          tune([440 + ones(lamps) * 60], 'triangle', .13);
          for (let i = 0; i < 9; i++) if (toggle[last] >> i & 1) live.ring(...at(i), lamps >> i & 1 ? '#fff6a0' : '#6a8aff', 1.2, .35);
        });
        jars.forEach((j, i) => {
          const on = !!(lamps >> i & 1);
          j.lit.visible = on; j.dim.visible = !on;
          j.ring.set(won ? 0 : fill[i] ?? 0);
          if (on) live.shimmer(dt * (won ? 1 : .25), ...at(i), '#fff6a0', .8);
        });
        if (!won && hint()) { const i = [0, 1, 2, 3, 4, 5, 6, 7, 8].find(i => need >> i & 1); if (i !== undefined) live.shimmer(dt, ...at(i), '#8affea', .6); }
        pips(ones(lamps));
      },
      hud: () => `Jars lit: ${ones(lamps)} of 9 ${hint() ? '(try the sparkle)' : '(stand still)'}`,
      target() { const i = [0, 1, 2, 3, 4, 5, 6, 7, 8].find(i => need >> i & 1); return hint() && i !== undefined ? spot(S, ...at(i)) : spot(S, 0, 0); },
      peek: () => ({ need, lamps, jars: toggle.map((_, i) => spot(S, ...at(i))) })
    });
  }

  /* ================= 5. memory mushrooms: flip two caps, find the twins ================= */
  function match(params = {}, area, R) {
    const S = stage(area), ALL = 255;
    const names = mix(['skull', 'fish', 'cheese', 'star', 'boot', 'key', 'crown', 'moon', 'bell', 'bone'], R).slice(0, 4);
    const faces = mix([0, 0, 1, 1, 2, 2, 3, 3], R);
    const COLOR = ['#ff5a6a', '#45b7ff', '#ffd23d', '#6aff8a'];
    const at = i => [(i % 4 - 1.5) * 2.2, i < 4 ? -1.6 : 1.8];
    let found = 0, a = -1, b2 = -1, until = 0, misses = 0, peek = 0, live;
    const caps = faces.map((face, i) => {
      const [dx, dz] = at(i), c = COLOR[face];
      return {
        shut: S.piece(dx, dz, (b, l) => { b.box(0, .14, 0, .8, .26, .8, '#e8dcc0', 'bone'); b.box(0, .38, 0, 1.7, .26, 1.7, '#8a3aa8', 'cloth'); b.box(0, .57, 0, 1.2, .18, 1.2, '#9a4ab8', 'cloth'); for (const [x, z] of [[-.62, .62], [.62, -.62], [.62, .62], [-.62, -.62]]) b.box(x, .53, z, .2, .08, .2, '#f0d8ff'); icon(l, 'ask', .13, '#f0d8ff', true, 0, .7); }),
        open: S.piece(dx, dz, (bb, l) => { bb.box(0, .08, 0, 1.7, .14, 1.7, '#3a2a48', 'cloth'); l.box(0, .17, 0, 1.45, .05, 1.45, '#fff6e0'); icon(bb, names[face], .19, c, true, 0, .22); icon(bb, names[face], .22, c, false, 0, i < 4 ? 3.3 : 1.7, -.3); }),        // the back row stands taller
        ring: S.gauge(dx, dz, 1.05, '#ffffff', .2)
      };
    });
    const pips = S.pips(4, -4.7, '#ff8ae8');
    const dwell = dweller(q => faces.findIndex((_, i) => S.near(q, ...at(i), 1)), .45);
    const up = i => !!(found >> i & 1) || i === a || i === b2 || ctx.time() < peek;
    let fill = [];
    return mission(S, {
      wire: l => live = l,
      how: () => 'Stand still on a mushroom to flip it. Find the pairs!',
      vals: () => [found, a, b2, until, misses, peek],
      load: v => [found, a, b2, until, misses, peek] = v,
      host(dt, crew) {
        const t = ctx.time();
        if (!peek && anyNear(S, crew, 6)) peek = t + 6;                     // one look for free
        if (until && t >= until) { a = b2 = -1; until = 0; }
        fill = dwell(dt, crew, i => {
          if (!peek || t < peek || until || found >> i & 1 || i === a) return false;
          if (a < 0) { a = i; return; }
          if (faces[a] === faces[i]) { found |= 1 << a | 1 << i; a = -1; if (found === ALL) live.win(); }
          else { b2 = i; until = t + 1.6; if (++misses % 3 === 0) live.monster(...at(i)); }
        });
      },
      draw(dt, crew, won) {
        if (!ctx.isHost()) fill = dwell(dt, crew);
        caps.forEach((cap, i) => {
          const open = up(i);
          cap.open.visible = open; cap.shut.visible = !open;
          cap.ring.set(won || open ? 0 : fill[i] ?? 0);
          if (found >> i & 1) live.shimmer(dt * .4, ...at(i), COLOR[faces[i]], .6);
          live.watch('cap' + i, open ? 1 : 0, () => { if (won || ctx.time() < peek) return; ctx.tone?.(open ? 500 : 420, open ? 900 : 200, .12, 'sine', .14); live.burst(...at(i), ['#f0d8ff'], .5, 8, 2); });
        });
        live.watch('found', found, (v, old) => { tune([659, 988]); for (let i = 0; i < 8; i++) if (v >> i & 1 && !(old >> i & 1)) { live.ring(...at(i), COLOR[faces[i]], 2); live.say(...at(i), 'PAIR!', COLOR[faces[i]]); } });
        live.watch('misses', misses, () => thud());
        pips(ones(found) / 2 | 0);
      },
      hud: () => ctx.time() < peek ? 'Memorise the mushrooms!' : `Pairs: ${ones(found) / 2 | 0} of 4 (stand still)`,
      target: () => closest(S, faces.map((_, i) => i).filter(i => !up(i)).map(at)) ?? spot(S, 0, 0),
      peek: () => ({ faces, found, a, shut: ctx.time() >= peek && !until && peek > 0, caps: faces.map((_, i) => spot(S, ...at(i))) })
    });
  }

  /* ================= 6. trick stones: only one way across is real ================= */
  function path(params = {}, area, R) {
    const S = stage(area), W = 4, H = 5, GAP = 1.75, EYE = [-5, 3.4];
    const at = i => [(i % W - 1.5) * GAP, (2 - Math.floor(i / W)) * GAP];
    // walk north row by row, sometimes stepping one stone sideways
    let c = R() * W | 0;
    const way = [c];
    for (let r = 0; r < H; r++) {
      const next = clamp(c + (R() * 3 | 0) - 1, 0, W - 1);
      if (next !== c) way.push(r * W + next);
      c = next;
      if (r < H - 1) way.push((r + 1) * W + c);
    }
    let progress = 0, cracked = 0, show = 0, misses = 0, live;
    const zapped = new Map();
    const tiles = Array.from({ length: W * H }, (_, i) => {
      const [dx, dz] = at(i), slab = (b, c, kind) => b.box(0, .05, 0, 1.45, .14, 1.45, c, kind);
      return [
        S.piece(dx, dz, b => { slab(b, i % 2 ? '#7a7488' : '#6e687c', 'stone'); b.box(0, .13, 0, .5, .04, .5, '#565064', 'rune'); }),
        S.piece(dx, dz, (b, l) => { l.box(0, .07, 0, 1.45, .14, 1.45, '#5ae8ff'); l.box(0, .16, 0, .5, .04, .5, '#ffffff'); }),
        S.piece(dx, dz, (b, l) => { slab(b, '#4a8a5a', 'stone'); l.box(0, .15, 0, .9, .04, .9, '#6aff9a'); }),
        S.piece(dx, dz, (b, l) => { slab(b, '#6a2a34', 'crack'); icon(l, 'x', .15, '#ff4a5a', true, 0, .16); })
      ];
    });
    S.frame(3.7, 4.6, '#c8a85a');
    S.piece(...EYE, (b, l) => { b.box(0, .06, 0, 1.6, .16, 1.6, '#8a6a3a', 'brick'); b.box(0, .17, 0, 1.3, .08, 1.3, '#c8a85a', 'metal'); icon(l, 'eye', .17, '#ffffff', true, 0, .24); });
    const eyeUp = S.piece(EYE[0] - 1, EYE[1], (b, l) => { b.box(0, 1, 0, .24, 2, .24, '#5a4030', 'bark'); icon(l, 'eye', .15, '#8affff', false, 0, 2.6); }, 0, true);
    const end = way[way.length - 1], flag = S.piece(at(end)[0], at(end)[1] - .9, (b, l) => { b.box(0, 1.1, 0, .14, 2.2, .14, '#e8dcc0', 'bone'); b.box(.55, 1.95, 0, 1, .6, .08, '#ff5a6a', 'cloth'); icon(l, 'crown', .09, '#ffd23d', false, .55, 1.95, .1); }, 0, true);
    const step = stepper(q => { const [x, z] = S.rel(q); for (let i = 0; i < W * H; i++) { const [dx, dz] = at(i); if (Math.abs(x - dx) < .68 && Math.abs(z - dz) < .68) return i; } return -1; });
    const lit = () => ctx.time() < show;
    let flop = 0;
    return mission(S, {
      prize: -5,
      wire: l => live = l,
      how: () => ctx.party().length > 1 ? 'One of you stand on the EYE: the true way lights up for all' : 'The true way flashes. Remember it! The EYE stone shows it again',
      vals: () => [progress, cracked, show, misses],
      load: a => [progress, cracked, show, misses] = a,
      host(dt, crew) {
        const t = ctx.time(), close = anyNear(S, crew, 7);
        if (crew.some(q => S.near(q, ...EYE, 1.1))) show = Math.max(show, t + 2.6);
        else if (close && (!show || t - show > 7)) show = t + (show ? 1.8 : 4);
        step(crew, (i, q) => {
          if (way.includes(i)) { if (way[progress] === i && ++progress === way.length) live.win(); return; }
          cracked |= 1 << i; show = Math.max(show, t + 2.2);
          if (t - (zapped.get(q.peer) ?? -9) < 1.5) return;          // one zap at a time
          zapped.set(q.peer, t); misses++; live.blast(...at(i), .9, 7, 10);
        });
      },
      draw(dt, crew, won) {
        const seen = lit();
        tiles.forEach((v, i) => {
          const k = way.indexOf(i), kind = won && k >= 0 || k >= 0 && k < progress ? 2 : seen && k >= 0 ? 1 : cracked >> i & 1 ? 3 : 0;
          v.forEach((g, n) => g.visible = n === kind);
          if (kind === 1) live.shimmer(dt * .25, ...at(i), '#8affff');
        });
        live.watch('lit', seen && !won ? 1 : 0, v => { if (v) tune([880, 1175], 'sine', .1, .08); else ctx.tone?.(600, 250, .2, 'sine', .07); });
        live.watch('progress', progress, (v, old) => { if (v <= old) return; const [dx, dz] = at(way[v - 1]); tune([330 + v * 55], 'triangle', .14); live.ring(dx, dz, '#6aff9a', 1.2, .35); });
        live.watch('misses', misses, () => { thud(); flop = .4; });
        flop = Math.max(0, flop - dt);
        flag.rotation.z = Math.sin(ctx.time() * 3) * .05 + flop * .5;
        eyeUp.scale.setScalar(1 + (seen ? Math.sin(ctx.time() * 8) * .05 : 0));
      },
      hud: () => `Safe stones: ${progress} of ${way.length} ${lit() ? '· look now!' : ''}`,
      target: () => progress ? spot(S, ...at(end)) : spot(S, at(way[0])[0], at(way[0])[1] + 1.5),
      peek: () => ({ way, progress, eye: spot(S, ...EYE), tiles: tiles.map((_, i) => spot(S, ...at(i))) })
    });
  }

  /* ================= 7. the old toad asks riddles ================= */
  const RIDDLES = [
    ['candle', 'The longer I burn, the shorter I get.', '#fff0c0'], ['egg', 'You must break me before you use me.', '#fff6e8'],
    ['boot', 'I have a tongue but never taste.', '#c87a40'], ['cheese', 'Full of holes, and goblins still love me.', '#ffd23d'],
    ['key', 'I have teeth but never bite.', '#e8c860'], ['bell', 'I only speak when you hit me.', '#ffb02e'],
    ['moon', 'I follow you all night and never say hi.', '#d8e8ff'], ['fish', 'I live in the bath and still stink.', '#5ac8ff'],
    ['mushroom', 'I wear a cap but have no head.', '#ff6a7a'], ['crown', 'Kings wear me. Goblins borrow me.', '#ffe86a'],
    ['bone', 'Dogs love me. Skeletons need me.', '#f0e8d0'], ['heart', 'I beat all day but never win.', '#ff5a9a']
  ];
  function riddle(params = {}, area, R) {
    const S = stage(area), total = count(params.count, 3, 1, 4);
    const rounds = mix(RIDDLES.map((_, i) => i), R).slice(0, total).map(answer => {
      const others = mix(RIDDLES.map((_, i) => i).filter(i => i !== answer && !(RIDDLES[answer][0] === 'bone' && RIDDLES[i][0] === 'skull')), R).slice(0, 2);
      return { answer, options: mix([answer, ...others], R) };
    });
    const at = i => [(i - 1) * 2.7, .6];                 // close enough to read all three on a narrow screen
    let turn = 0, elim = 0, asked = 0, misses = 0, talk = 0, live, fill = [];
    const toad = S.piece(0, -4.6, (b, l) => { b.box(0, 1, 0, 4, 2, 2, '#7a8a3a', 'scale'); b.box(0, 2.6, .1, 3.4, 1.3, 1.8, '#8a9a42', 'scale'); for (const e of [-1, 1]) { b.box(e * 1.15, 3.5, .3, 1, .9, 1, '#8a9a42', 'scale'); l.box(e * 1.15, 3.55, .83, .62, .5, .06, '#ffd23d'); l.box(e * 1.15, 3.55, .88, .14, .46, .05, '#1a1020'); b.box(e * 2.3, .4, .7, 1.1, .8, 1.3, '#6a7a30', 'scale'); b.box(e * 1.4, 2.5, 1.05, .2, .2, .1, '#5a6a28'); } for (const [x, y] of [[-1.5, 1.4], [1.3, .8], [.2, 3.05], [1.55, 2.2]]) b.box(x, y, 1.02, .34, .34, .2, '#b8a040'); b.box(0, 3.55, -.1, 1.2, .24, 1.2, '#5a3a8a', 'cloth'); for (let q = 0; q < 4; q++) b.box(0, 3.85 + q * .34, -.1 - q * .06, 1 - q * .24, .36, 1 - q * .24, '#5a3a8a', 'cloth'); l.box(0, 5.2, -.3, .24, .24, .24, '#ffd23d'); }, 0, true);
    const jaw = S.make(toad, 0, 1.75, 1.05, (b, l) => { b.box(0, -.25, 0, 3, .34, .2, '#c8c070', 'scale'); b.box(0, -.02, -.05, 2.8, .2, .12, '#3a1020'); }, true);
    const pads = [0, 1, 2].map(i => {
      const [dx, dz] = at(i);
      return {
        base: S.piece(dx, dz, b => { b.box(0, .06, 0, 2.2, .16, 2.2, '#5a5468', 'brick'); b.box(0, .16, 0, 1.7, .08, 1.7, '#8a8496', 'rune'); }),
        ring: S.gauge(dx, dz, 1.3, '#8dff8a', .24),
        gone: S.piece(dx, dz - 1.1, (b, l) => icon(l, 'x', .2, '#ff4a5a', false, 0, 1.8), 0, true),
        signs: rounds.map(r => { const [name, , c] = RIDDLES[r.options[i]]; return S.piece(dx, dz - 1.1, (b, l) => { b.box(0, 1.7, -.2, 1.75, 1.75, .12, '#2a2436', 'wood'); icon(l, name, .22, c, false, 0, 1.7); b.box(0, .5, -.2, .18, .7, .18, '#5a4030', 'bark'); }, 0, true); })
      };
    });
    const pips = S.pips(total, -2.9, '#8dff8a', .35, false);
    const dwell = dweller(q => [0, 1, 2].findIndex(i => S.near(q, ...at(i), 1.15)), 1.2);
    const now = () => rounds[Math.min(turn, total - 1)];
    return mission(S, {
      prize: 3,
      wire: l => live = l,
      how: () => 'Old Toad asks, you answer: stand still on the right picture',
      vals: () => [turn, elim, asked, misses],
      load: a => [turn, elim, asked, misses] = a,
      host(dt, crew) {
        const t = ctx.time();
        if (!asked && anyNear(S, crew, 6)) asked = t;
        else if (asked && t - asked > 20) asked = t;                                 // the toad repeats himself
        fill = dwell(dt, crew, i => {
          if (!asked || t - asked < 1.2 && !elim || elim >> i & 1) return false;
          if (now().options[i] === now().answer) { turn++; elim = 0; asked = t + .01; if (turn >= total) live.win(); }
          else { elim |= 1 << i; misses++; live.blast(...at(i), 1.3, 8); }
        });
      },
      draw(dt, crew, won) {
        if (!ctx.isHost()) fill = dwell(dt, crew);
        live.watch('asked', asked, v => { if (!v || won) return; ctx.say?.('Old Toad', RIDDLES[now().answer][1], '#8dff8a'); talk = 2; tune([110, 98, 120], 'sawtooth', .1, .18); });
        live.watch('turn', turn, v => {
          tune([523, 784, 1046]); live.say(0, -4.6, v < total ? 'CORRECT!' : 'Hmph. CORRECT.', '#8dff8a', 4.6); live.burst(0, -3, ['#8dff8a', '#ffffff'], 3);
          dwell.hold();                        // standing where you were picks nothing on the next riddle
          const on = ctx.me ? [0, 1, 2].findIndex(i => S.near(ctx.me, ...at(i), 1.15)) : -1;
          if (on >= 0 && v < total) live.say(...at(on), 'Step off, then on, to pick again', '#ffffff', 1.2);
        });
        live.watch('misses', misses, () => { thud(); live.say(0, -4.6, 'WRONG! *BURP*', '#ff5a6a', 4.6); talk = 1; live.burst(0, -3, ['#c8ff7a', '#7a8a3a'], 2); });
        talk = Math.max(0, talk - dt);
        jaw.position.y = 1.75 - (talk ? Math.abs(Math.sin(ctx.time() * 14)) * .35 : 0);
        toad.scale.y = 1 + Math.sin(ctx.time() * 1.6) * .02;
        const r = Math.min(turn, total - 1);
        pads.forEach((p, i) => {
          const out = !!(elim >> i & 1);
          p.signs.forEach((g, k) => g.visible = !!asked && k === r && !out);
          p.gone.visible = out;
          p.ring.set(won || out ? 0 : fill[i] ?? 0);
          if (won && now().options[i] === now().answer) live.shimmer(dt, ...at(i), '#8dff8a');
        });
        pips(turn);
      },
      hud: () => asked ? `Riddle ${turn + 1}/${total}: ${RIDDLES[now().answer][1]}` : 'Visit the Old Toad',
      target: () => spot(S, 0, asked ? .6 : -2),
      peek: () => ({ asked, turn, right: now().options.indexOf(now().answer), elim, pads: [0, 1, 2].map(i => spot(S, ...at(i))) })
    });
  }

  /* ================= 8. dance-off with a grumpy idol ================= */
  function dance(params = {}, area, R) {
    const S = stage(area), total = count(params.moves ?? params.count, 5, 2, 8), RING = .6, WIDE = 3.4;
    const calls = [];
    for (let k = 0; k < total; k++) { let e = 1 + (R() * 4 | 0); if (e === calls[k - 1]) e = e % 4 + 1; calls.push(e); }
    const SIGN = [null, ['dance', '#ff5ad8'], ['wave', '#5affea'], ['laugh', '#ffd23d'], ['rage', '#ff5a3a']];
    let step = 0, open = 0, deadline = 0, from = 0, danced = 0, inside = 0, fails = 0, live, cheer = 0, stomp = 0;
    const latched = new Set();
    const span = () => Math.min(15, 9 + fails * 2);
    const edge = Array.from({ length: 28 }, (_, q) => q / 28 * TAU);
    S.spread(edge.map(a => [Math.sin(a) * WIDE, RING + Math.cos(a) * WIDE]), (bb, l, x, y, z, i) => bb.box(x, y, z, .55, .1, .3, i % 2 ? '#ff5ad8' : '#5affea', 'plain', 0, edge[i]), .04);
    const idol = S.piece(0, -4.7, (b, l) => {
      b.box(0, .4, 0, 3, .8, 2, '#5a5468', 'brick'); b.box(0, 2.1, 0, 2.4, 2.8, 1.5, '#a86a3a', 'wood'); b.box(0, 3.5, .1, 3, .5, 1.7, '#8a5028', 'wood');
      for (const e of [-1, 1]) { b.box(e * .6, 2.8, .8, .8, .66, .14, '#3a1c10', 'wood'); b.box(e * 1.55, 2.2, 0, .6, 1.3, .9, '#8a5028', 'wood'); b.box(e * .5, 1.05, .86, .26, .42, .2, '#fff6e0', 'bone'); for (let q = 0; q < 3; q++) b.box(e * (.4 + q * .45), 4 + (q === 1 ? .3 : 0), -.1, .34, .7, .34, ['#ff5a6a', '#ffd23d', '#45b7ff'][q], 'cloth', 0, 0, -e * q * .2); }
      b.box(0, 2.2, .9, .5, .9, .4, '#c8864a', 'wood'); b.box(0, 1.35, .8, 1.5, .5, .1, '#3a1c10');
    }, 0, true);
    const eyes = [['#ffd23d', 0], ['#6aff8a', 1], ['#ff3a3a', 2]].map(([c]) => S.make(idol, 0, 2.8, .9, (b, l) => { for (const e of [-1, 1]) l.box(e * .6, 0, 0, .46, .36, .08, c); }, true));
    // the move to copy: painted across the dance floor, with a small copy on the idol's belly
    const signs = SIGN.map(sg => sg && [
      S.piece(0, RING, (b, l) => icon(l, sg[0], .5, sg[1], true), .14),
      S.piece(0, -3.6, (b, l) => { b.box(0, 1, -.08, 1.5, 1.5, .1, '#1c1428', 'cloth'); icon(l, sg[0], .18, sg[1], false, 0, 1, 0); }, 0, true)
    ]);
    const clock = S.gauge(0, RING, WIDE + .45, '#ffffff', .2);
    const pips = S.pips(total, -3.6, '#ff8ae8', .45, false);
    const floor = q => S.near(q, 0, RING, WIDE);
    const want = () => calls[Math.min(step, total - 1)];
    const calling = () => open && ctx.time() >= from && step < total;
    return mission(S, {
      prize: RING,
      wire: l => live = l,
      how: () => 'Copy the idol inside the ring: tap the emote button (or keys 1-4)',
      vals: () => [step, open, deadline, from, danced, inside, fails],
      load: a => [step, open, deadline, from, danced, inside, fails] = a,
      host(dt, crew) {
        const t = ctx.time(), ring = crew.filter(floor);
        if (!open && ring.length) { open = 1; from = t + 1.5; }
        inside = ring.length;
        if (!open || t < from) return;
        for (const q of ring) if (q.emote === want()) latched.add(q.peer);
        danced = ring.filter(q => latched.has(q.peer)).length;
        const needed = fails >= 3 ? Math.ceil(ring.length / 2) : ring.length;     // mercy: a sleepy friend cannot stall it
        if (!ring.length) { deadline = 0; return; }
        if (!deadline) deadline = t + span();
        if (danced >= needed) { step++; latched.clear(); danced = 0; deadline = 0; from = t + 1.4; if (step >= total) live.win(); }
        else if (t > deadline) { fails++; latched.clear(); danced = 0; deadline = 0; from = t + 2; live.blast(0, RING, WIDE, 6, 0); }        // no shove: it would push dancers out
      },
      draw(dt, crew, won) {
        const t = ctx.time(), going = calling() && !won;
        live.watch('call', going ? step + 1 + fails * 100 : 0, v => { if (!v) return; const e = want(); tune([[523, 659, 784], [700, 900, 700], [880, 660, 880], [160, 130, 100]][e - 1], 'square', .1, .12); live.say(0, -3.5, EMOTE[e] + '!', SIGN[e][1], 4); });
        live.watch('step', step, () => { cheer = 1.2; tune([784, 1046]); live.ring(0, RING, '#6aff8a', WIDE + .4); live.burst(0, RING, ['#ff5ad8', '#5affea', '#ffd23d'], 1, 40, 6); });
        live.watch('fails', fails, () => { stomp = .8; thud(); ctx.shake?.(.4); live.say(0, -3.5, 'BOO! Together now!', '#ff5a3a', 4); live.ring(0, RING, '#ff5a3a', WIDE); });
        cheer = Math.max(0, cheer - dt); stomp = Math.max(0, stomp - dt);
        eyes.forEach((g, i) => g.visible = i === (stomp ? 2 : cheer || won ? 1 : 0));
        signs.forEach((g, e) => g?.forEach(m => m.visible = going && e === want()));
        clock.set(!going ? 0 : deadline ? (deadline - t) / span() : 1);
        idol.rotation.z = cheer || won ? Math.sin(t * 12) * .1 : Math.sin(t * 2) * .025;
        idol.scale.set(.82, .82 * (1 - (stomp ? Math.sin(stomp * 12) * .08 : 0)), .82);
        pips(step);
      },
      hud: () => !open ? 'Step into the dance ring' : ctx.me && (!floor(ctx.me) || calling() && !inside) ? 'Get back in the ring!' : !calling() ? `Watch the idol: ${step} of ${total}` : `All do ${EMOTE[want()]}! Move ${step + 1} of ${total}${inside > 1 ? ` (${danced}/${inside})` : ''}`,
      target: () => spot(S, 0, RING),
      peek: () => ({ calling: calling(), want: want(), ring: spot(S, 0, RING), step })
    });
  }

  /* ================= 9. herd the runaways into the pen ================= */
  function herd(params = {}, area, R) {
    const S = stage(area), n = count(params.count, 4, 3, 6), thing = word(params.thing, 'runaway dumplings');
    const PEN = [0, -3.3], LIMIT = 4.6, SIZE = 1.75;
    const pos = Array.from({ length: 6 }, (_, i) => [((i % 3) - 1) * 2.8 + (R() - .5) * 1.4, (i < 3 ? 1 : 3.2) + (R() - .5) * 1.2]);
    const shown = pos.map(p => [...p, 0]);
    let caught = 0, t0 = 0, live;
    const posts = Array.from({ length: 16 }, (_, q) => q / 16 * TAU).filter(a => a > .6 && a < TAU - .6);      // open to the south
    S.spread(posts.map(a => [PEN[0] + Math.sin(a) * 2, PEN[1] + Math.cos(a) * 2]), (b, l, x, y, z, i) => { b.box(x, y + .35, z, .2, .8, .2, '#8a6240', 'bark'); for (const h of [.55, .28]) b.box(x, y + h, z, .82, .12, .08, '#a87a4a', 'wood', 0, posts[i]); }, 0, true);
    const sign = S.piece(PEN[0], PEN[1] - 2.4, (b, l) => { b.box(0, .5, 0, .2, 1, .2, '#5a4030', 'bark'); b.box(0, 1.6, 0, 1.4, 1.4, .14, '#3a2a22', 'wood'); icon(l, 'heart', .16, '#ff8ab0', false, 0, 1.6, .12); }, 0, true);
    const kind = /bee/.test(thing) ? 'bee' : /penguin/.test(thing) ? 'penguin' : /snail/.test(thing) ? 'snail' : 'dumpling';
    const eyes = (b, l, y, z, gap) => { for (const e of [-1, 1]) { l.box(e * gap, y, z, .24, .26, .08, '#ffffff'); l.box(e * gap, y - .02, z + .05, .12, .16, .04, '#1a1020'); } };
    const SHAPE = {
      bee(b, l) { b.box(0, .62, 0, .8, .7, 1, '#ffd23d', 'fur'); for (const z of [-.3, .06]) b.box(0, .62, z, .84, .74, .18, '#2a1c14', 'fur'); b.box(0, .6, -.62, .2, .2, .3, '#2a1c14'); for (const e of [-1, 1]) { l.box(e * .55, 1.08, -.1, .66, .08, .46, '#e8f8ff', 'plain', 0, 0, e * .35); b.box(e * .2, 1.12, .42, .07, .3, .07, '#2a1c14'); } eyes(b, l, .72, .52, .2); },
      penguin(b, l) { b.box(0, .66, 0, .8, 1, .7, '#4a5a8a', 'cloth'); b.box(0, .56, .33, .56, .72, .1, '#f4f4f8', 'cloth'); b.box(0, .96, 0, .86, .16, .76, '#ff4a5a', 'cloth'); b.box(.22, .76, -.4, .2, .46, .08, '#ff4a5a', 'cloth'); b.box(0, 1.22, 0, .34, .16, .34, '#f4f4f8', 'fur'); b.box(0, .86, .44, .24, .14, .24, '#ff9a2e'); for (const e of [-1, 1]) { b.box(e * .48, .56, 0, .14, .62, .36, '#4a5a8a', 'cloth', 0, 0, e * .25); b.box(e * .2, .14, .2, .26, .1, .42, '#ff9a2e'); } eyes(b, l, 1.02, .34, .18); },
      snail(b, l) { b.box(0, .26, .1, .56, .3, 1.3, '#c8e08a', 'scale'); b.box(0, .5, .6, .5, .5, .4, '#c8e08a', 'scale'); b.box(0, .84, -.2, .72, .9, .82, '#c8603a', 'scale'); b.box(0, .84, -.2, .8, .56, .52, '#e8905a', 'scale'); b.box(0, .84, -.2, .86, .24, .24, '#ffd0a0'); for (const e of [-1, 1]) b.box(e * .18, .9, .68, .08, .4, .08, '#c8e08a'); eyes(b, l, 1.16, .7, .18); }
    };
    const beasts = pos.map((_, i) => {
      const c = ['#ffe8c8', '#ffd0d8', '#e8f0c8', '#d8e8ff', '#ffe0a8', '#e8d8ff'][i], g = S.piece(0, 0, () => {});
      const body = S.make(g, 0, 0, 0, SHAPE[kind] ?? ((b, l) => { b.box(0, .5, 0, .9, .62, .9, c, 'cloth'); b.box(0, .5, 0, 1.06, .42, .72, c, 'cloth'); b.box(0, .5, 0, .72, .42, 1.06, c, 'cloth'); b.box(0, .9, 0, .5, .2, .5, c, 'cloth'); b.box(0, 1.08, .02, .22, .22, .22, '#c8905a'); for (const e of [-1, 1]) { l.box(e * .2, .68, .57, .24, .26, .08, '#ffffff'); l.box(e * .2, .66, .62, .12, .16, .04, '#1a1020'); b.box(e * .36, .46, .54, .18, .1, .06, '#ff8a9a'); } b.box(0, .44, .56, .22, .08, .06, '#8a2a3a'); b.box(0, .7, -.58, .14, .34, .14, '#c8905a'); }), true);
      const legs = kind === 'dumpling' ? [-1, 1].map(e => S.make(g, e * .24, .22, 0, b => b.box(0, -.1, 0, .18, .28, .22, '#8a5a3a', 'fur'), true)) : [];
      return { g, body, legs };
    });
    const pips = S.pips(n, PEN[1] - 2.4, '#ff8ab0', 2.65, false);
    return mission(S, {
      wire: l => live = l,
      how: () => 'They run away from goblins. WAVE and they will follow you!',
      vals: () => [caught, t0, ...pos.flat()],
      load(a) { caught = a[0]; t0 = a[1]; pos.forEach((p, i) => { p[0] = a[2 + i * 2]; p[1] = a[3 + i * 2]; }); },
      host(dt, crew) {
        const t = ctx.time();
        if (!t0) { if (anyNear(S, crew, 8)) t0 = t || .1; }
        const age = t0 ? t - t0 : 0, calm = age > 80 ? .55 : 1, step = Math.min(dt, .1);
        for (let i = 0; i < n; i++) {
          if (caught >> i & 1) continue;
          const [x, z] = pos[i];
          let vx = Math.sin(t * 1.3 + i * 2.4) * .35, vz = Math.cos(t * 1.1 + i * 1.7) * .35, scared = false, friend = null, best = 7;
          for (const q of crew) { const [gx, gz] = S.rel(q), d = far(x - gx, z - gz); if (q.emote === 2 && d < best) { best = d; friend = [gx, gz]; } }
          if (friend) { if (best > 1) { vx = (friend[0] - x) / best * 2.6; vz = (friend[1] - z) / best * 2.6; } }
          else for (const q of crew) {
            const [gx, gz] = S.rel(q), d = far(x - gx, z - gz);
            if (d >= 3 || far(gx - PEN[0], gz - PEN[1]) < 2.2) continue;     // a goblin in the pen is just company
            const f = (3 - d) / 3 * 5.5 * calm / Math.max(.1, d);
            vx += (x - gx) * f; vz += (z - gz) * f; scared = true;
          }
          if (Math.abs(x) > 3.6) vx -= Math.sign(x) * (Math.abs(x) - 3.6) * 1.6;       // shy of the edges
          if (Math.abs(z) > 3.6) vz -= Math.sign(z) * (Math.abs(z) - 3.6) * 1.6;
          const px = PEN[0] - x, pz = PEN[1] - z, pd = far(px, pz) || 1;
          if (scared && Math.abs(x) > 3.6 && Math.abs(z) > 3.6) { vx += px / pd * 2; vz += pz / pd * 2; }   // squirm out of corners
          const pull = age > 80 ? 1.2 : age > 40 ? .55 : 0;                             // getting sleepy
          vx += px / pd * pull; vz += pz / pd * pull;
          const v = far(vx, vz), cap = v > 3.1 ? 3.1 / v : 1;
          pos[i][0] = clamp(x + vx * cap * step, -LIMIT, LIMIT); pos[i][1] = clamp(z + vz * cap * step, -LIMIT, LIMIT);
          if (far(PEN[0] - pos[i][0], PEN[1] - pos[i][1]) < SIZE) caught |= 1 << i;
        }
        if (caught === (1 << n) - 1) live.win();
      },
      draw(dt) {
        const t = ctx.time();
        beasts.forEach((o, i) => {
          o.g.visible = i < n;
          if (i >= n) return;
          const home = !!(caught >> i & 1), s = shown[i], a = i / n * TAU + t * .5;
          const tx = home ? PEN[0] + Math.sin(a) * 1.05 : pos[i][0], tz = home ? PEN[1] + Math.cos(a) * .9 : pos[i][1];
          const k = Math.min(1, dt * (home ? 4 : 14)), mx = (tx - s[0]) * k, mz = (tz - s[1]) * k, speed = far(mx, mz) / Math.max(.001, dt);
          s[0] += mx; s[1] += mz; s[2] += dt * (4 + speed * 4);
          const face = speed > .6 ? Math.atan2(mx, mz) : 0;       // dawdlers turn to stare at you
          o.g.rotation.y += Math.atan2(Math.sin(face - o.g.rotation.y), Math.cos(face - o.g.rotation.y)) * Math.min(1, dt * 8);
          S.put(o.g, s[0], s[1]);
          o.body.position.y = kind === 'bee' ? .25 + Math.sin(s[2] * 2) * .12 : Math.abs(Math.sin(s[2])) * (kind === 'snail' ? .05 : speed > 1.5 ? .28 : .08);
          o.body.rotation.z = kind === 'penguin' ? Math.sin(s[2]) * .18 : 0;
          o.legs.forEach((g, e) => g.rotation.x = Math.sin(s[2] + e * Math.PI) * Math.min(1, speed) * .9);
          if (speed > 2 && Math.random() < dt * 5) live.burst(s[0], s[1], ['#c8b8a0'], .1, 2, 1.5);
        });
        live.watch('caught', caught, (v, old) => { tune([784, 1046, 784]); live.ring(...PEN, '#ff8ab0', 2.4); live.burst(...PEN, ['#ff8ab0', '#ffffff'], 1); live.say(...PEN, v > old ? 'SQUEE!' : '', '#ff8ab0'); });
        sign.scale.setScalar(1 + Math.sin(t * 3) * .03);
        pips(ones(caught));
      },
      hud: () => `${Cap(thing)} in the pen: ${ones(caught)} of ${n}`,
      target: () => closest(S, pos.slice(0, n).filter((_, i) => !(caught >> i & 1))),
      peek: () => ({ n, caught, pen: spot(S, ...PEN), beasts: pos.slice(0, n).map(p => spot(S, p[0], p[1])) })
    });
  }

  /* ================= 10. catch supper as it falls, dodge the rotten ones ================= */
  function catcher(params = {}, area, R) {
    const S = stage(area), goal = count(params.count, 8, 3, 20), thing = word(params.thing, 'falling moon-cheese');
    const FALL = 2.5, HIGH = 4.8, POT = [0, -5], balls = /gum|ball|candy/.test(thing);
    let got = 0, rotten = 0, live, next = 0, made = 0, run = 0, spat = [0, 0];
    const slots = Array.from({ length: 4 }, () => [0, 0, 0, 0]);       // code (id * 2 + rotten), x, z, start time
    const pot = S.piece(...POT, (b, l) => { for (let q = 0; q < 10; q++) { const a = q / 10 * TAU; b.box(Math.sin(a) * 1.05, .75, Math.cos(a) * 1.05, .72, 1.2, .3, '#2a2836', 'metal', 0, a); b.box(Math.sin(a) * 1.15, 1.4, Math.cos(a) * 1.15, .76, .22, .34, '#4a4860', 'metal', 0, a); } b.box(0, .2, 0, 1.7, .2, 1.7, '#2a2836', 'metal'); l.box(0, 1.2, 0, 1.8, .14, 1.8, '#8aff5a'); for (const [x, z] of [[-.8, .9], [.8, .9], [0, -1]]) b.box(x, .15, z, .3, .3, .3, '#4a4860', 'metal'); }, 0, true);
    const things = slots.map((_, i) => ({
      good: S.piece(0, 0, (b, l) => {
        const [c, d] = balls ? [['#ff5a6a', '#ff8a9a'], ['#45b7ff', '#8ad8ff'], ['#ff7ad1', '#ffb0e8'], ['#ffd23d', '#ffe98a']][i] : ['#ffd23d', '#ffe08a'];
        l.box(0, 0, 0, .8, .56, .8, c); l.box(0, 0, 0, .56, .8, .56, d);
        if (balls) l.box(-.18, .22, .4, .18, .18, .04, '#ffffff'); else for (const [x, y] of [[-.18, .12], [.2, -.1]]) b.box(x, y, .41, .18, .18, .04, '#c8902a');
        l.box(0, .66, 0, .1, .4, .1, '#ffffff');
      }),
      bad: S.piece(0, 0, (b, l) => { b.box(0, 0, 0, .74, .74, .74, '#4a2a5a', 'crack'); for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) b.box(x * .55, y * .55, z * .55, .2, .2, .2, '#8aff3a'); l.box(-.17, .08, .39, .16, .12, .04, '#ff3a3a'); l.box(.17, .08, .39, .16, .12, .04, '#ff3a3a'); }),
      mark: [['#6aff8a', 0], ['#ff4a5a', 1]].map(([c, kind]) => S.piece(0, 0, (b, l) => { for (let q = 0; q < 12; q++) { const a = q / 12 * TAU; l.box(Math.sin(a), 0, Math.cos(a), .4, .06, .14, c, 'plain', 0, a); } if (kind) icon(l, 'x', .13, c, true); }, .1))
    }));
    const pips = S.pips(Math.min(goal, 10), -6, '#ffd23d', 2.4);
    const last = slots.map(() => [0, 0, 0]);
    const landing = () => slots.filter(s => s[0] && !(s[0] & 1)).sort((a, b) => a[3] - b[3])[0];
    return mission(S, {
      prize: 0,
      wire: l => live = l,
      how: () => 'Stand in a GREEN ring to catch it. Stay out of the red ones!',
      vals: () => [got, rotten, ...slots.flat()],
      load(a) { got = a[0]; rotten = a[1]; slots.forEach((s, i) => { for (let k = 0; k < 4; k++) s[k] = a[2 + i * 4 + k]; made = Math.max(made, s[0] >> 1); }); },
      host(dt, crew) {
        const t = ctx.time(), busy = slots.filter(s => s[0]).length;
        if (anyNear(S, crew, 8) && t >= next && busy < Math.min(4, 1 + crew.length)) {
          const free = slots.find(s => !s[0]), bad = run > 1 && Math.random() < .3 ? 1 : 0;
          // the next one lands within an easy run of the last good one, clear of the pot
          let x = 0, z = 0;
          for (let k = 0; k < 12; k++) {
            x = (Math.random() - .5) * 8.4; z = Math.random() * 7 - 2.8;
            const d = far(x - spat[0], z - spat[1]);
            if (d < 5.5 && d > 1.5 && slots.every(s => !s[0] || far(s[1] - x, s[2] - z) > 2.4)) break;
          }
          free[0] = ++made * 2 + bad; free[1] = round2(x); free[2] = round2(z); free[3] = round2(t);
          run = bad ? 0 : run + 1;
          if (!bad) spat = [x, z];
          next = t + Math.max(.9, 1.9 - .3 * (crew.length - 1));
        }
        for (const s of slots) {
          if (!s[0] || t - s[3] < FALL) continue;
          const bad = s[0] & 1, hit = crew.some(q => S.near(q, s[1], s[2], 1.2));
          if (hit && bad) { got = Math.max(0, got - 1); rotten++; live.blast(s[1], s[2], 1.3, 8); }
          else if (hit) got++;
          s[0] = 0;
        }
        if (got >= goal) { slots.forEach(s => s[0] = 0); live.win(); }
      },
      draw(dt) {
        const t = ctx.time();
        things.forEach((o, i) => {
          const [code, x, z, start] = slots[i], on = !!code, bad = code & 1, f = clamp((t - start) / FALL, 0, 1);
          o.good.visible = on && !bad; o.bad.visible = on && !!bad;
          o.mark.forEach((g, k) => g.visible = on && bad === k);
          live.watch('item' + i, code, (v, old) => {
            if (v) ctx.tone?.(1400, 700, .5, 'sine', .05);
            if (old) { const [lx, lz, lbad] = last[i]; live.burst(lx, lz, lbad ? ['#8aff3a', '#4a2a5a'] : ['#ffd23d', '#ffffff'], .5, 14); }
          });
          if (!on) return;
          last[i] = [x, z, bad];
          const g = bad ? o.bad : o.good;
          S.put(g, x, z, .5 + HIGH * (1 - f));
          g.rotation.y = t * 2 + i;
          S.put(o.mark[bad], x, z, .1);
          o.mark[bad].scale.set(1.5 - f * .5, 1, 1.5 - f * .5);
        });
        live.watch('got', got, (v, old) => { if (v > old) { tune([880 + v * 40, 1320 + v * 40]); live.burst(...POT, ['#8aff5a', '#ffd23d'], 1.8, 20); live.say(...POT, `${v}!`, '#ffd23d', 2.8); pot.userData.glug = .4; } });
        live.watch('rotten', rotten, () => { thud(); live.say(...POT, 'EWW! Rotten!', '#8aff3a', 2.8); });
        pot.userData.glug = Math.max(0, (pot.userData.glug ?? 0) - dt);
        pot.scale.setScalar(1 + Math.sin(pot.userData.glug * 16) * .12);
        live.shimmer(dt * .4, ...POT, '#8aff5a', 1.4);
        pips(Math.floor(got / goal * Math.min(goal, 10)));
      },
      hud: () => `Caught ${thing}: ${got} of ${goal}`,
      target: () => { const s = landing(); return s ? spot(S, s[1], s[2]) : spot(S, 0, 0); },
      peek: () => ({ got, goal, items: slots.filter(s => s[0]).map(s => ({ ...spot(S, s[1], s[2]), bad: s[0] & 1, land: s[3] + FALL })) })
    });
  }

  /* ================= 11. steal it from under the snoring ogre's nose ================= */
  function sneak(params = {}, area, R) {
    const S = stage(area), thing = word(params.thing, 'golden sock');
    // the mat is a long way off (nearer only if a wall is there); a delivery counts only once the carrier has frozen
    // through a look out in the open, so dashing or rolling to the mat first is not enough
    const open = dz => [-1.4, 0, 1.4].every(dx => [-1, 0, 1].every(e => !ctx.solid(ctx.toCell(S.cx + dx), ctx.toCell(S.cz + dz + e))));
    const MAT = [0, [7, 6.2, 5.4].find(open) ?? 4.7], SAFE = 1.5;
    const naps = Array.from({ length: 8 }, () => [2.6 + R() * 1.8, 1.1, 1.8 + R() * .8]);
    const round = naps.reduce((s, c) => s + c[0] + c[1] + c[2], 0);
    const home = [[0, -2.6], [-1.9, -2.6]];
    let n = 0, t0 = 0, got = 0, caught = 0, dozed = 0, live;
    const loot = home.map(([x, z]) => [x, z, 0]);          // x, z, carried
    const look = [0, 0];                                   // since each lift: 0 not looked yet, 1 looking, 2 has looked
    const onMat = l => far(l[0] - MAT[0], l[1] - MAT[1]) < SAFE;
    const holder = [null, null], trail = new Map(), busted = new Map(), lazy = new Set(), still = idler();
    // 0 asleep, 1 stirring, 2 watching; the same answer on every device
    function mood() {
      if (!t0) return { k: 0, into: 0, lap: 0 };
      let t = Math.max(0, ctx.time() - t0), lap = 8 * Math.floor(t / round);
      t %= round;
      for (const c of naps) { for (let k = 0; k < 3; k++) { if (t < c[k]) return { k, into: t, lap }; t -= c[k]; } lap++; }
      return { k: 0, into: 0, lap };
    }
    // lifting one disturbs it: skip to the stirring (a beat short of the usual one)
    function disturb() {
      t0 = ctx.time() - naps[0][0] - .25 || .1;
      busted.clear();
    }
    const ogre = S.piece(0, -4.5, (b, l) => {
      b.box(0, .7, -.3, 6, 1.4, 1.8, '#4a6a4a', 'cloth'); b.box(0, 2.4, 0, 3.6, 2.6, 2, '#7a9a5a', 'fur');
      for (const e of [-1, 1]) { b.box(e * 2.1, 2.7, -.1, .7, .9, .5, '#7a9a5a', 'fur'); b.box(e * 2.8, 2.9, -.1, .7, .5, .4, '#6a8a4a'); b.box(e * 2.6, .9, .8, 1.3, 1, 1.2, '#7a9a5a', 'fur'); b.box(e * .7, 1.55, 1.05, .26, .5, .24, '#fff6e0', 'bone'); b.box(e * .85, 3.5, 1.02, 1.1, .26, .2, '#4a5a30', 'fur', 0, 0, -e * .15); }
      b.box(0, 2.35, 1.2, .8, .9, .6, '#8aaa62', 'fur'); b.box(0, 1.65, 1.0, 1.9, .34, .14, '#3a1a20');
      b.box(0, 3.95, -.1, 3.2, .5, 1.8, '#c8405a', 'cloth'); b.box(.4, 4.5, -.1, 2, .7, 1.4, '#c8405a', 'cloth'); b.box(1.5, 4.9, -.1, 1.2, .5, .8, '#c8405a', 'cloth'); b.box(2.3, 4.6, -.1, .6, .6, .6, '#ffffff', 'fur');
    }, -.45, true);
    const shut = S.make(ogre, 0, 3, 1.05, b => { for (const e of [-1, 1]) b.box(e * .85, -.05, 0, .76, .14, .08, '#3a4a20'); }, true);
    const half = S.make(ogre, 0, 3, 1.05, (b, l) => { for (const e of [-1, 1]) l.box(e * .85, -.04, 0, .7, .2, .08, '#ffd23d'); }, true);
    const wide = S.make(ogre, 0, 3, 1.05, (b, l) => { for (const e of [-1, 1]) { l.box(e * .85, .04, 0, .8, .62, .08, '#fff6c8'); l.box(e * .85, .02, .06, .3, .42, .04, '#ff2a2a'); } }, true);
    const zeds = [0, 1, 2].map(i => S.piece(2.4 + i * .6, -4, (b, l) => icon(l, 'zed', .08 + i * .03, '#ffffff', false, 0, 0), 2.4 + i * .6, true));
    const warnEye = ['#ffd23d', '#ff3a3a'].map(c => S.piece(0, .9, (b, l) => icon(l, 'eye', .55, c, true), .13));
    const prizes = home.map(([dx, dz]) => {
      const stand = S.piece(dx, dz, b => { b.box(0, .08, 0, 1.2, .2, 1.2, '#c8a85a', 'metal'); b.box(0, .2, 0, .9, .1, .9, '#8a2a4a', 'cloth'); });
      const g = S.piece(dx, dz, (b, l) => {
        if (/jar|bottle/.test(thing)) {
          l.box(0, .55, 0, .62, .66, .62, '#8affea'); b.box(0, .96, 0, .46, .18, .46, '#8a5a2a', 'wood'); for (const x of [-.33, .33]) for (const z of [-.33, .33]) b.box(x, .55, z, .08, .7, .08, '#c8ccd8', 'metal');
          if (/blink|eye/.test(thing)) for (const e of [-1, 1]) { l.box(e * .14, .6, .33, .2, .18, .04, '#ffffff'); l.box(e * .14, .6, .36, .08, .1, .02, '#1a1020'); } else icon(l, 'zed', .065, '#ffffff', false, 0, .55, .35);
        } else if (/lens|glass/.test(thing)) {
          for (let q = 0; q < 10; q++) { const a = q / 10 * TAU; b.box(Math.sin(a) * .42, .72 + Math.cos(a) * .42, 0, .3, .16, .2, '#d8a830', 'metal', 0, 0, -a); }
          l.box(0, .72, 0, .6, .6, .06, '#bfe8ff'); l.box(-.12, .84, .05, .14, .3, .02, '#ffffff', 'plain', 0, 0, -.7); b.box(0, .12, 0, .14, .3, .14, '#8a5a2a', 'wood');
        } else if (/spoon|ladle/.test(thing)) {
          l.box(0, .42, 0, .16, .76, .12, '#ffd23d'); l.box(0, 1.02, 0, .5, .56, .16, '#ffd23d'); l.box(0, 1.02, .09, .28, .34, .03, '#fff6c8');
        } else { l.box(0, .62, 0, .34, .62, .34, '#ffd23d'); l.box(.2, .3, 0, .62, .3, .36, '#ffd23d'); l.box(0, .98, 0, .42, .14, .42, '#ffffff'); l.box(0, .7, 0, .36, .1, .36, '#ff5a8a'); }
      });
      g.scale.setScalar(1.4);
      return { stand, g };
    });
    S.piece(...MAT, (b, l) => { b.box(0, .04, 0, 2.8, .12, 2.2, '#3a78d8', 'cloth'); b.box(0, .11, 0, 2.2, .04, 1.6, '#5a98f8', 'cloth'); icon(l, 'star', .18, '#ffd23d', true, 0, .16); });
    const pips = S.pips(2, -3.6, '#ffd23d', .4, false);
    const moved = (q, t) => {                              // has this goblin shifted in the last quarter second?
      let h = trail.get(q.peer); if (!h) trail.set(q.peer, h = []);
      h.push([t, q.x, q.z]);
      while (h.length > 2 && h[1][0] <= t - .25) h.shift();
      return far(q.x - h[0][1], q.z - h[0][2]) > .3;
    };
    const mine = () => loot.findIndex(l => l[2] && far(S.cx + l[0] - ctx.me.x, S.cz + l[1] - ctx.me.z) < 1.2);
    return mission(S, {
      prize: 4.7,
      wire: l => live = l,
      how: () => `Lifting the ${thing} stirs the ogre. FREEZE when it looks, then reach the blue mat!`,
      vals: () => [n, t0, got, caught, ...loot.flat(), ...look, dozed],
      load(a) { [n, t0, got, caught] = a; loot.forEach((l, i) => { l[0] = a[4 + i * 3]; l[1] = a[5 + i * 3]; l[2] = a[6 + i * 3]; look[i] = a[10 + i]; }); dozed = a[12]; },
      host(dt, crew) {
        if (!crew.length) return;
        const t = ctx.time(), want = clamp(crew.length, 1, 2);
        if (!n || want < n) n = want;
        if (!t0 && anyNear(S, crew, 8)) t0 = t || .1;
        for (const q of crew) if (still(q) < 1) lazy.delete(q.peer);
        for (let i = 0; i < n; i++) {
          if (got >> i & 1) continue;
          const l = loot[i];
          if (l[2]) {
            let q = crew.find(q => q.peer === holder[i]);
            if (!q && !holder[i]) q = crew.find(q => S.near(q, l[0], l[1], 2));       // picked up from another host
            if (!q) { l[2] = 0; holder[i] = null; continue; }                         // dropped where it fell
            // nodded off (waiting out a look, or on the mat, is no nap for a good while) or ran off
            if (still(q) > (mood().k === 2 || onMat(S.rel(q)) ? 40 : 11) || far(...S.rel(q)) > 14) { lazy.add(q.peer); dozed++; loot[i] = [...home[i], 0]; holder[i] = null; continue; }
            holder[i] = q.peer; [l[0], l[1]] = S.rel(q);
            const m = mood(), open = !onMat(l) && far(l[0], l[1]) <= 9.5;       // where it can see them
            if (!look[i] && m.k === 2 && m.into >= .5 && open) look[i] = 1; else if (look[i] === 1 && m.k !== 2) look[i] = 2;
            if (look[i] === 2 && onMat(l)) { got |= 1 << i; l[2] = 0; holder[i] = null; l[0] = MAT[0] + (i ? .7 : -.7); l[1] = MAT[1]; }
          } else {
            // nothing can be lifted from under its nose while it is looking
            const q = mood().k !== 2 && crew.find(q => S.near(q, l[0], l[1], .9) && !holder.includes(q.peer) && !lazy.has(q.peer));
            if (q) { l[2] = 1; holder[i] = q.peer; look[i] = 0; disturb(); }
          }
        }
        const m = mood();
        for (const q of crew) {
          const shifted = moved(q, t);
          if (!shifted || m.k !== 2 || m.into < .5 || busted.get(q.peer) === m.lap + 1) continue;
          const [x, z] = S.rel(q);
          if (far(x, z) > 9.5 || far(x - MAT[0], z - MAT[1]) < SAFE) continue;         // the mat is safe
          busted.set(q.peer, m.lap + 1); caught++; live.blast(x, z, .8, 8, 12);
          const i = holder.indexOf(q.peer);
          if (i >= 0) { holder[i] = null; loot[i] = [...home[i], 0]; }
        }
        if (got === (1 << n) - 1) live.win();
      },
      draw(dt, crew, won) {
        const m = won ? { k: 0 } : mood(), t = ctx.time();
        shut.visible = m.k === 0; half.visible = m.k === 1; wide.visible = m.k === 2;
        zeds.forEach((g, i) => { g.visible = m.k === 0; g.position.y = ctx.heightAt(g.position.x, g.position.z) + 2.4 + i * .6 + Math.sin(t * 1.5 - i) * .25; });
        warnEye.forEach((g, i) => { g.visible = m.k === i + 1; g.scale.setScalar(1 + Math.sin(t * (i ? 14 : 6)) * .06); });
        ogre.scale.y = 1 + (m.k === 0 ? Math.sin(t * 1.8) * .03 : 0);
        ogre.rotation.z = m.k === 1 ? Math.sin(t * 30) * .02 : 0;
        live.watch('mood', m.k, v => { if (won) return; if (v === 1) { ctx.tone?.(70, 130, .8, 'sawtooth', .16); live.say(0, -3.6, 'snrrk...?', '#ffd23d', 4.5); } if (v === 2) { tune([200, 190], 'square', .12, .1); live.say(0, -3.6, 'WHO GOES THERE', '#ff4a4a', 4.5); } if (v === 0) ctx.tone?.(120, 70, .9, 'sine', .14); });
        live.watch('caught', caught, () => { thud(); ctx.shake?.(.45); live.say(0, -3, 'SAW YOU!', '#ff4a4a', 4); live.ring(0, -3.5, '#ff4a4a', 7, .5); });
        prizes.forEach((p, i) => {
          const on = i < (n || 1), [x, z, carried] = loot[i];
          p.stand.visible = on; p.g.visible = on;
          if (!on) return;
          S.put(p.g, x, z, carried ? 1.7 : got >> i & 1 ? .15 : .15 + Math.abs(Math.sin(t * 2)) * .15);
          p.g.rotation.y += dt * (carried ? 4 : 1);
          if (!carried && !(got >> i & 1)) live.shimmer(dt * .3, x, z, '#ffd23d', .5);
          live.watch('carry' + i, carried, v => { if (v) { tune([660, 880]); live.say(x, z, 'Got it!', '#ffd23d', 2.6); } });
          live.watch('wait' + i, carried && !look[i] && onMat(loot[i]) ? 1 : 0, v => { if (v) live.say(...MAT, 'Too soon! It has not peeked', '#9ad8ff', 2.6); });
        });
        live.watch('dozed', dozed, () => { ctx.tone?.(300, 120, .4, 'triangle', .1); live.say(0, -2.6, `Left too long! The ${thing} crept back`, '#9ad8ff', 2.6); });
        live.watch('got', got, () => { tune([523, 784, 1046]); live.burst(...MAT, ['#ffd23d', '#5a98f8'], 1); });
        pips(ones(got));
      },
      hud() {
        const m = mood().k, tail = `${ones(got)} of ${n || 1}`, i = mine();
        if (i >= 0 && onMat(loot[i])) {
          if (!look[i]) return m === 2 ? `Wait for it to look away, then step off: ${tail}` : `Too soon! Step off the mat: ${tail}`;
          if (look[i] === 1) return `Safe on the mat! Stay: ${tail}`;
        }
        return m === 2 ? `FREEZE! It is looking! ${tail}` : m === 1 ? `It is stirring... ${tail}` : i >= 0 ? `Sneak to the blue mat: ${tail}` : `Grab the ${thing}: ${tail}`;
      },
      target() {
        const i = mine();
        if (i >= 0) return spot(S, MAT[0], MAT[1] - (!look[i] && onMat(loot[i]) ? 2.6 : 0));
        return closest(S, loot.slice(0, n || 1).filter((l, i) => !l[2] && !(got >> i & 1))) ?? spot(S, ...MAT);
      },
      peek: () => ({ mood: mood().k, n, got, caught, mat: spot(S, ...MAT), loot: loot.slice(0, n || 1).map((l, i) => ({ ...spot(S, l[0], l[1]), carried: l[2], done: got >> i & 1 })) })
    });
  }

  /* ================= 12. mirror statues: bend the moonbeam into the gong ================= */
  function statues(params = {}, area, R) {
    const S = stage(area), GAP = 2.2, turns = count(params.mirrors, 3, 2, 4);
    const at = (c, r) => [(c - 1.5) * GAP, (r - 1.5) * GAP];
    const inside = (c, r) => c >= 0 && r >= 0 && c < 4 && r < 4;
    // slash mirror '/' is 0, backslash '\' is 1
    const bounce = (dc, dr, o) => o ? [dr, dc] : [-dr, -dc];
    function trace(mirrors, mask, row) {
      let c = -1, r = row, dc = 1, dr = 0;
      const pts = [[c, r]], met = new Set();
      for (let k = 0; k < 30; k++) {
        c += dc; r += dr;
        if (!inside(c, r)) break;
        const i = mirrors.findIndex(m => m[0] === c && m[1] === r);
        if (i >= 0) { met.add(i); pts.push([c, r]); [dc, dr] = bounce(dc, dr, mask >> i & 1); }
      }
      pts.push([c, r]);
      return { pts, end: [c, r], met };
    }
    // lay the answer first, so there always is one
    let row = 0, mirrors = [], answer = 0, goal = [4, 0], laid = false;
    for (let tries = 0; tries < 400; tries++) {
      row = R() * 4 | 0;
      let c = -1, r = row, dc = 1, dr = 0, good = true;
      mirrors = []; answer = 0;
      const used = new Set();
      for (let k = 0; k < turns && good; k++) {
        const open = [];
        for (let s = 1; s < 5; s++) { const x = c + dc * s, y = r + dr * s; if (!inside(x, y)) break; if (!used.has(x + ',' + y)) open.push([x, y]); }
        if (!open.length) { good = false; break; }
        [c, r] = open[R() * open.length | 0];
        used.add(c + ',' + r);
        const side = R() < .5 ? 1 : -1, nc = dc ? 0 : side, nr = dr ? 0 : side;
        answer |= (bounce(dc, dr, 0)[0] === nc && bounce(dc, dr, 0)[1] === nr ? 0 : 1) << k;
        dc = nc; dr = nr; mirrors.push([c, r]);
      }
      if (!good) continue;
      const run = trace(mirrors, answer, row);
      if (run.met.size !== turns || inside(...run.end) || run.end[0] === -1 && run.end[1] === row) continue;
      goal = run.end; laid = true;
      break;
    }
    if (!laid) { row = 1; mirrors = [[2, 1], [2, 3]]; answer = 3; goal = [4, 3]; }
    const hits = mask => { const e = trace(mirrors, mask, row).end; return e[0] === goal[0] && e[1] === goal[1]; };
    // one spare statue off the path, to be a nuisance
    const onPath = new Set();
    { const p = trace(mirrors, answer, row).pts; for (let k = 0; k + 1 < p.length; k++) { let [c, r] = p[k]; onPath.add(c + ',' + r); while (c !== p[k + 1][0] || r !== p[k + 1][1]) { c += Math.sign(p[k + 1][0] - c); r += Math.sign(p[k + 1][1] - r); onPath.add(c + ',' + r); } } }
    const spare = mix(Array.from({ length: 16 }, (_, i) => [i % 4, i / 4 | 0]), R).find(([c, r]) => !onPath.has(c + ',' + r));
    const main = mirrors.length;
    if (spare) mirrors.push(spare);
    let mask = 0;
    for (let k = 0; k < 40; k++) { mask = R() * (1 << mirrors.length) | 0; if (!hits(mask)) break; mask = 0; }
    if (hits(mask)) mask = answer ^ 1;
    let flips = 0, live, quiet = 0, fill = [], swing = 0;
    const where = mirrors.map(([c, r]) => at(c, r));
    const views = where.map(([dx, dz], i) => {
      S.piece(dx, dz, b => { b.box(0, .05, 0, 1.6, .14, 1.6, '#5a5468', 'brick'); b.box(0, .2, 0, 1.15, .18, 1.15, '#8a8496', 'rune'); b.box(0, .42, 0, .66, .3, .66, '#6a8a7a', 'stone'); });
      const pane = S.piece(dx, dz, (b, l) => { b.box(0, .9, 0, 1.5, .84, .14, '#c8a85a', 'metal'); l.box(0, .9, 0, 1.3, .66, .18, '#bfe8ff'); l.box(-.25, 1, 0, .16, .4, .2, '#ffffff', 'plain', 0, 0, -.7); for (const e of [-1, 1]) { b.box(e * .78, .9, 0, .2, 1.04, .26, '#8a8496', 'stone'); b.box(e * .78, 1.52, 0, .3, .26, .3, '#6a8a7a', 'stone'); l.box(e * .78, 1.54, .16, .1, .08, .04, '#8affea'); l.box(e * .78, 1.54, -.16, .1, .08, .04, '#8affea'); } });
      return { pane, ring: S.gauge(dx, dz, 1, '#8ae8ff', .24), angle: null };
    });
    const [sx, sz] = at(-1, row), [gx, gz] = at(...goal);
    S.piece(sx, sz, (b, l) => { b.box(0, .4, 0, .9, .8, .9, '#5a5468', 'brick'); l.box(0, 1.15, 0, .6, .6, .6, '#bfe8ff', 'plain', 0, .785); l.box(0, 1.15, 0, .36, .9, .36, '#ffffff'); icon(l, 'moon', .1, '#fff6c8', false, 0, 2.2); }, 0, true);
    const gong = S.piece(gx, gz, (b, l) => { for (const e of [-1, 1]) b.box(e * .85, 1.1, 0, .2, 2.2, .2, '#8a2a2a', 'wood'); b.box(0, 2.25, 0, 2.1, .22, .26, '#8a2a2a', 'wood'); for (const a of [0, .785]) b.box(0, 1.1, 0, 1.1, 1.1, .16, '#d8a830', 'metal', 0, 0, a); l.box(0, 1.1, .1, .3, .3, .06, '#fff0a0'); l.box(0, 1.1, -.1, .3, .3, .06, '#fff0a0'); }, 0, true);
    if (goal[0] === -1 || goal[0] === 4) gong.rotation.y = Math.PI / 2;
    S.piece(gx, gz, (b, l) => { for (let q = 0; q < 14; q++) { const a = q / 14 * TAU; l.box(Math.sin(a) * 1.15, 0, Math.cos(a) * 1.15, .36, .08, .18, '#ffd23d', 'plain', 0, a); } }, .08);
    const beams = Array.from({ length: 12 }, () => S.piece(0, 0, (b, l) => { l.box(0, 0, 0, 1, .12, .12, '#e8f8ff'); l.box(0, 0, 0, 1, .05, .24, '#8ae8ff'); }, 1));
    const pips = S.pips(main, -6.3, '#8ae8ff', 2.7);
    const dwell = dweller(q => where.findIndex(p => S.near(q, p[0], p[1], 1.05)), .65);
    const hint = () => quiet > 35 || flips >= 10;
    const wrong = () => { for (let i = 0; i < main; i++) if ((mask ^ answer) >> i & 1) return i; return -1; };
    let shown = -1, sound = 0;
    return mission(S, {
      wire: l => live = l,
      how: () => 'Stand still by a mirror statue to turn it. Ring the gong with light!',
      vals: () => [mask, flips],
      load: a => [mask, flips] = a,
      host(dt, crew) {
        fill = dwell(dt, crew, i => {
          mask ^= 1 << i; flips++;
          if (hits(mask)) live.win();
          else if (flips % 8 === 0) live.monster(...where[i]);
        });
      },
      draw(dt, crew, won) {
        if (!ctx.isHost()) fill = dwell(dt, crew);
        quiet += dt;
        live.watch('flips', flips, () => { quiet = 0; ctx.tone?.(180, 320, .25, 'triangle', .14); sound = .25; });
        if (sound > 0 && (sound -= dt) <= 0) tune([500 + trace(mirrors, mask, row).met.size * 160], 'sine', .14);
        views.forEach((v, i) => {
          const goalAngle = (mask >> i & 1 ? -1 : 1) * Math.PI / 4;
          v.angle = v.angle === null ? goalAngle : v.angle + (goalAngle - v.angle) * Math.min(1, dt * 10);
          v.pane.rotation.y = v.angle;
          v.ring.set(won ? 0 : fill[i] ?? 0);
        });
        const run = trace(mirrors, mask, row);
        if (shown !== mask) {
          shown = mask;
          beams.forEach((g, k) => {
            const a = run.pts[k], b = run.pts[k + 1];
            g.visible = !!b && (a[0] !== b[0] || a[1] !== b[1]);
            if (!g.visible) return;
            const [ax, az] = at(...a), [bx, bz] = at(...b);
            S.put(g, (ax + bx) / 2, (az + bz) / 2, .95);
            g.rotation.y = ax === bx ? Math.PI / 2 : 0;
            g.scale.x = Math.max(.1, far(bx - ax, bz - az));
          });
        }
        for (const g of beams) g.scale.y = g.scale.z = 1 + Math.sin(ctx.time() * 9) * .15;
        live.shimmer(dt, ...at(...run.end), '#e8f8ff', .9);
        const i = wrong();
        if (!won && hint() && i >= 0) live.shimmer(dt, ...where[i], '#ffd23d', 1.8);
        live.watch('rung', won ? 1 : 0, v => { if (v) { swing = 3; tune([196, 147, 98], 'sine', .25, .04); live.say(gx, gz, 'BONNNG!', '#ffd23d', 3); live.ring(gx, gz, '#ffd23d', 4, .9); } });
        swing = Math.max(0, swing - dt);
        gong.rotation.z = Math.sin(swing * 14) * swing * .05;
        let met = 0; for (const k of run.met) if (k < main && !((mask ^ answer) >> k & 1)) met++;
        pips(won ? main : Math.min(met, main - 1));
      },
      hud: () => `Light up the gong ${hint() ? '(turn the sparkle)' : '(stand by a mirror)'}`,
      target() { const i = wrong(); return hint() && i >= 0 ? spot(S, ...where[i]) : spot(S, gx, gz); },
      peek: () => ({ mask, answer, main, mirrors: where.map(p => spot(S, ...p)) })
    });
  }

  const all = { sequence, plates, push, lights, match, path, riddle, dance, herd, catcher, sneak, statues };
  return Object.fromEntries(Object.entries(all).map(([name, make]) => [name, (params, area, R) => make(params ?? {}, area, R)]));
}
