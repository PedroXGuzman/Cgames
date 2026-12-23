// One-off events, set A: vehicles and weight. Nine set pieces the whole team rides.
// Each is its own little stage (see layers.js) plus a mission. The host runs the rules, everything a
// guest needs is in a short array of numbers S, and every device draws the same show from those numbers.
// S[0] = 0 waiting, 1 running, 2 done. S[1] = failed tries. The last number is the finale clock.
// Vehicles stay still and the world scrolls past them, so nobody slides around by accident.

export function createEventsA(ctx) {
  const { THREE, kit } = ctx;
  const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const WHITE = '#ffffff', GOLD = '#ffd66a', RED = '#ff4d5e', CYAN = '#8ae8ff', GREEN = '#8aff9a';
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const shade = (c, f) => '#' + rgb(c).map(v => Math.round(clamp(v * f, 0, 255)).toString(16).padStart(2, '0')).join('');
  const hash = v => { let h = 7; for (const c of String(v)) h = (h * 31 + c.charCodeAt(0)) % 99991; return h + 1; };
  const noise = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const seeded = R => ({ R, rr: (a, b) => a + R() * (b - a), pick: list => list[R() * list.length | 0], side: () => R() < .5 ? -1 : 1 });

  /* ---------- sound and feedback ---------- */
  const tone = (a, b, t = .15, w = 'square', v = .09, d = 0) => ctx.tone(a, b, t, w, v, d);
  const chime = (base = 523, v = .1) => [1, 1.26, 1.5, 2].forEach((f, i) => tone(base * f, base * f, .16, 'triangle', v, i * .08));
  const thud = () => { tone(130, 45, .35, 'sawtooth', .18); tone(80, 40, .4, 'square', .1, .04); };
  const whoosh = () => tone(240, 620, .28, 'sine', .08);
  const beep = (f = 660) => tone(f, f, .09, 'square', .08);
  const puff = (x, y, z, colors, n = 14, speed = 3, up = 3, size = .14, life = .8, g = 9) => ctx.emit(x, y, z, colors, { n, speed, up, size, life, g });

  /* ---------- the team ---------- */
  const crew = () => ctx.party();
  const alive = () => ctx.party().filter(q => q.alive);
  const head = () => Math.max(1, alive().length);
  // average offset from the deck centre, each part in -1..1: the team's "lean"
  function lean(hx, hz, cx = 0, cz = 0) {
    const a = alive();
    let x = 0, z = 0;
    for (const q of a) { x += clamp((q.x - cx) / hx, -1, 1); z += clamp((q.z - cz) / hz, -1, 1); }
    return a.length ? [x / a.length, z / a.length] : [0, 0];
  }
  const near = (x, z, r, list = alive()) => list.filter(q => Math.hypot(q.x - x, q.z - z) < r);
  function hurtMe(dmg, dx = 0, dz = 0, knock = 0) {         // failing stings but never knocks anyone out
    const me = ctx.me, hp = me?.hp ?? 100, d = Math.min(dmg, Math.max(0, Math.floor(hp - 1)));
    if (d > 0 && !me?.dead) ctx.strike(d, dx, dz, knock);
  }

  /* ---------- models ---------- */
  // fn(lit, glowing) writes blocks: box(x, y, z, w, h, d, colour, pattern, rx, ry, rz)
  function model(parent, fn, solid) {
    const g = new THREE.Group(), b = kit.builder(1.6), l = kit.builder(1.6);
    fn(b, l);
    const m = b.mesh(g, solid ? kit.MATS.body : kit.MATS.world);
    l.mesh(g, solid ? kit.MATS.glow : kit.MATS.worldGlow);
    if (m) { m.receiveShadow = true; m.castShadow = true; }
    parent?.add(g);
    return g;
  }
  const deckModel = (parent, fn) => model(parent, fn, true);  // under the goblins' feet: never dissolves
  const at = (g, x, y, z) => { g.position.set(x, y, z); return g; };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = at(new THREE.Group(), x, y, z); parent.add(g); return g; };
  // a ring of blocks, lying flat (axis y) or standing (axis z)
  function loop(w, cx, cy, cz, r, n, thick, color, kind = 'plain', stand = false, from = 0, to = TAU) {
    const len = r * (to - from) / n * 1.08;
    for (let i = 0; i < n; i++) {
      const a = from + (to - from) * (i + .5) / n;
      if (stand) w.box(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz, thick, len, thick, color, kind, 0, 0, a);
      else w.box(cx + Math.sin(a) * r, cy, cz + Math.cos(a) * r, len, thick, thick, color, kind, 0, a, 0);
    }
  }
  // a round slab made of long boards
  function roundDeck(w, r, y, thick, colors, kind = 'wood', step = .7) {
    const n = Math.ceil(r * 2 / step), s = r * 2 / n;
    for (let i = 0; i < n; i++) {
      const x = -r + s * (i + .5), half = Math.sqrt(Math.max(0, r * r - x * x));
      w.box(x, y - thick / 2 - (i % 2) * .004, 0, s - .03, thick, half * 2 + .3, colors[i % colors.length], kind);
    }
  }
  // scenery that repeats: `count` slices of `len` units, recycled as distance d grows. north is ahead.
  function scroller(parent, len, count, behind, build, mat) {
    const list = [];
    for (let i = 0; i < count; i++) list.push(model(parent, (b, l) => build(b, l, i), mat));
    return (d, x = 0, y = 0) => {
      const span = len * count;
      list.forEach((g, i) => { g.position.set(x, y, behind - ((((i * len - d + behind) % span) + span) % span)); });
    };
  }
  // a soft cloud, unlit so it stays bright: blue belly, white crown
  function cloud(w, x, y, z, s, seed, tones = ['#cdd6f6', '#eceeff', '#ffffff']) {
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + seed, r = k ? s * (.55 + noise(seed, k) * .55) : 0, q = s * (k ? .55 + noise(k, seed) * .45 : 1.15), px = x + Math.cos(a) * r * 1.25, pz = z + Math.sin(a) * r * .75;
      for (const yaw of [a, a + .785]) {
        const lift = yaw === a ? 0 : .012;
        w.box(px, y - q * .12 - lift, pz, q * 1.25, q * .3, q * 1.05, tones[0], 'plain', 0, yaw, 0);
        w.box(px, y + q * .14 + lift, pz, q * 1.08, q * .28, q * .9, tones[1], 'plain', 0, yaw, 0);
        w.box(px, y + q * .37 + lift * 2, pz, q * .72, q * .24, q * .62, tones[2], 'plain', 0, yaw, 0);
      }
    }
  }
  // a flat warning ring on the deck (additive colour, gone when not wanted)
  function marker(parent, color, r = 1.3, n = 20) {
    const g = model(parent, (b, l) => { loop(l, 0, 0, 0, r, n, .12, color); for (let i = 0; i < 4; i++) l.box(Math.sin(i * TAU / 4) * r * .6, 0, Math.cos(i * TAU / 4) * r * .6, .14, .03, r * .34, color, 'plain', 0, i * TAU / 4, 0); });
    g.visible = false;
    return g;
  }
  // a chevron arrow lying flat, pointing +z at rotation 0
  const arrow = (parent, color, s = 1) => model(parent, (b, l) => { for (let k = 0; k < 2; k++) for (const e of [-1, 1]) l.box(e * .3 * s, 0, (.45 - k * .6) * s - Math.abs(e) * .12 * s, .8 * s, .07, .2 * s, color, 'plain', 0, e * .75, 0); });
  // a small figure of weight on a stick, so players learn "stand on that side"
  function fireworks(x, y, z, colors, k) {
    const a = noise(k, 3) * TAU, r = 2 + noise(k, 5) * 4;
    const px = x + Math.cos(a) * r, py = y + 3 + noise(k, 7) * 4, pz = z + Math.sin(a) * r * .6;
    puff(px, py, pz, [colors[k % colors.length], WHITE], 34, 6, 2, .2, 1.1, 5);
    tone(300 + noise(k) * 500, 900, .12, 'square', .06);
  }

  /* ---------- the shell every event shares ---------- */
  // S is the event's own state array (all zeros), so its code can read and write it by index
  function event(S, o) {
    const root = new THREE.Group(), n = S.length, FIN = n - 1, own = [];
    let P = S.slice(), built = false, told = false, synced = false, clock = 0, wait = 0, shots = 0, shotT = 0;
    const m = {
      S, root,
      setup() {
        if (built) return;
        built = true;
        o.build(root, S, own);
        ctx.stage.add(root);
        o.view(0, 0, []);
      },
      update(dt) {
        if (!built) return;
        clock += dt;
        const hits = ctx.swings?.() ?? [];              // drained every frame on every device
        if (!told) {
          told = true;
          if (S[0] === 0) { ctx.banner(o.title, o.sub, o.color); for (const line of o.lines) ctx.say(o.who, line, o.color); chime(392); }
        }
        if (ctx.isHost() && S[0] < 2) {
          if (S[0] === 0) { if ((wait += dt) > (o.wait ?? 4)) S[0] = 1; }
          else if (S[FIN] > 0) { S[FIN] += dt; if (S[FIN] > 4) S[0] = 2; }
          else o.host(dt, hits, clock);
        }
        if (synced) {
          if (P[0] === 0 && S[0] === 1) { ctx.callout(o.go ?? 'GO!'); beep(880); }
          if (S[1] > P[1]) {                            // a failed try: a sting, then carry on
            ctx.callout(o.failWord); ctx.flash('#ff4d5e'); ctx.shake(.6); thud(); hurtMe(6);
            if (S[1] >= 2 && P[1] < 2) { ctx.say(o.who, o.easier, GOLD); ctx.toast(o.easier); }
          }
          if (S[FIN] > 0 && !(P[FIN] > 0)) { ctx.callout(o.winWord); ctx.banner(o.winWord, o.winSub, GOLD); ctx.flash('#fff2a8'); ctx.shake(.35); chime(523, .13); chime(784, .08); o.won?.(); }
          o.react?.(P);
        }
        synced = true;
        if (S[FIN] > 0 && S[0] < 2) {
          shotT -= dt;
          if (shotT <= 0 && shots < 14) { shotT = .24; const p = o.centre(); fireworks(p.x, p.y, p.z, o.party ?? [GOLD, CYAN, '#ff7ad0', GREEN], shots++); }
        }
        o.view(dt, clock, hits);
        P = S.slice();
      },
      state: () => S.map(v => Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0),
      apply(a) { for (let i = 0; i < n; i++) if (Number.isFinite(a?.[i])) S[i] = a[i]; },
      done: () => S[0] === 2,
      hud: () => S[FIN] > 0 || S[0] === 2 ? o.winWord : o.hud(),
      target: () => S[0] === 2 || S[FIN] > 0 ? null : o.target?.() ?? null,
      camera: () => o.camera(),
      dispose() {
        ctx.stage.remove(root);
        root.traverse(q => q.geometry?.dispose());
        for (const q of own) q.dispose();
      }
    };
    return m;
  }
  // frame a vehicle but never lose your own goblin
  function view(cx, cy, cz, dist, pitch, share = .35) {
    const me = ctx.me;
    return { dist, pitch, yaw: 0, focus: { x: lerp(cx, me?.x ?? cx, share), y: cy, z: lerp(cz, me?.z ?? cz, share) } };
  }

  const stageMap = (o) => ({
    name: o.name, line: o.line, floorY: o.floorY, start: o.start, marks: o.marks ?? {}, pieces: o.pieces, checkpoints: o.checkpoints ?? [o.start],
    theme: { sky: o.sky, fog: o.fog, sun: o.sun, light: o.light ?? [.8, .75, .75], air: o.air ?? ['#ffffff'], abyss: { type: o.abyss, colors: o.colors } },
    palette: { top: '#a87a4a', side: '#7a5232', under: '#4a3020', trim: '#e0b878', pattern: 'wood', ...o.palette },
    art: o.art
  });
  const deck = (id, x, y, z, w, d, more) => ({ k: 'deck', id, x, y, z, w, d, hide: true, ...more });
  const DEFS = {};

  /* ================= 1. log_raft: a giant boat down the canyon river ================= */
  const RAFT = { END: 470, CP: [0, 165, 325], HALF: 12, WATER: -3.4 };
  function raftStage() {
    return stageMap({
      name: 'The Great Log Run', line: 'Shift your weight. The river does the rest.', floorY: RAFT.WATER, start: [0, 0, 2.5],
      sky: ['#3a62b0', '#ffbe8a'], fog: [46, 135], sun: '#ffe2a8', light: [1, .82, .66], abyss: 'dark', colors: ['#17666e', '#23848a', '#d8fff0'],
      pieces: [deck('raft', 0, 0, 0, 8, 13)], marks: { bow: [0, 0, -5] },
      art(a) {
        for (let i = 0; i < 17; i++) {                   // far mesas and a low sun
          const x = -104 + i * 13 + a.rr(-3, 3), h = a.rr(14, 34), z = -138 - a.rr(0, 18), w = a.rr(9, 16), c = a.pick(['#8a4a5a', '#9a5660', '#7a4258']);
          a.far(x, h / 2 - 8, z, w, h, 8, c, 'stone').far(x, h - 7, z, w * .66, 4, 6, shade(c, 1.18), 'stone').far(x, h - 4.4, z, w * .34, 2, 5, shade(c, 1.35), 'sand');
        }
        a.glow(-28, 26, -160, 12, 9, 1, '#ffe6a0').glow(-28, 26, -159.6, 8, 14, 1, '#ffe6a0').glow(-28, 26, -159.2, 15, 5, 1, '#ffdc90');
        for (let i = 0; i < 4; i++) a.sparkle(-14 + i * 9, 1, -16, 8, ['#fff2a8', '#ffd66a'], .9, .15);
      }
    });
  }
  function raftMake(params, stage, R) {
    const { rr } = seeded(R), END = RAFT.END, W = RAFT.WATER;
    // the river: rows of rocks with one safe way through, a fork round an island, and a beaver dam
    const rocks = [], gaps = [], island = [186, 214], dam = 362;
    let g = 0;
    for (let D = 46, i = 0; D < END - 26; D += 23, i++) {
      if ((D > island[0] - 24 && D < island[1] + 18) || (D > dam - 22 && D < dam + 24)) continue;
      g = clamp(g + (i % 2 ? 1 : -1) * rr(4, 12), -9.5, 9.5);
      gaps.push({ D, x: g });
      for (const side of [-1, 1]) {
        const x = g + side * rr(7.1, 9);
        if (Math.abs(x) <= 15.2) rocks.push({ D: D + rr(-1.5, 1.5), x, r: rr(1.3, 2.1) });
        const far = x + side * rr(3.5, 5);
        if (Math.abs(far) <= 15.2 && R() < .55) rocks.push({ D: D + rr(-3, 3), x: far, r: rr(1, 1.7) });
      }
    }
    rocks.sort((a, b) => a.D - b.D);
    const rockViews = [], lanternViews = [], fishViews = [], arches = [];
    let banks, boat, paddle, steer, wake, islandView, damView, damLogs, dockView, fishMarks, vd = 0, vx = 0;

    const paddleOn = () => !!ctx.has?.('great_paddle');
    const speed = S => (S[1] >= 2 ? 4.7 : 5.4) * (S[14] > 0 ? 1.9 : 1);
    const fishSpot = k => ({ side: noise(k, 1) < .5 ? -1 : 1, z: Math.round((noise(k, 2) - .5) * 8) });
    const snapAt = S => S[1] >= 2 ? 2.6 : 1.9;

    function fishModel(p) {
      const f = group(p), body = model(f, (b, l) => {
        b.box(0, 0, .1, 1.1, 1.0, 1.9, '#3f7fb8', 'scale'); b.box(0, -.36, .2, .9, .42, 1.6, '#d8ecd0', 'scale'); b.box(0, .62, -.3, .18, .5, .8, '#e85a3a', 'cloth', .5);
        for (const e of [-1, 1]) { b.box(e * .7, -.1, .1, .42, .12, .7, '#e85a3a', 'cloth', 0, 0, e * -.5); l.box(e * .4, .34, .88, .34, .34, .2, WHITE); l.box(e * .4, .34, 1.0, .16, .2, .04, '#141020'); b.box(e * .4, .6, .86, .44, .12, .3, '#2a5a8a', 'scale', 0, 0, e * .35); }
        b.box(0, 0, -1.1, .5, .5, .7, '#3f7fb8', 'scale'); for (const e of [-1, 1]) b.box(0, e * .42, -1.6, .14, .66, .5, '#e85a3a', 'cloth', e * .7);
        for (let i = 0; i < 4; i++) l.box(-.33 + i * .22, -.02, 1.06, .1, .2, .06, WHITE);
      });
      const jaw = group(f, 0, -.2, .3);
      model(jaw, (b, l) => { b.box(0, -.14, .45, .96, .24, 1.0, '#2f6a9a', 'scale'); b.box(0, -.01, .5, .78, .04, .8, '#b8344a', 'cloth'); for (let i = 0; i < 4; i++) l.box(-.3 + i * .2, .1, .92, .09, .2, .07, WHITE); });
      f.visible = false; body.userData.jaw = jaw;
      return { f, jaw };
    }
    function rockModel(p, rock, k) {
      return model(p, (b, l) => {
        const r = rock.r, c = ['#7a6a70', '#8a7670', '#6a5a66'][k % 3];
        b.box(0, .5, 0, r * 1.8, 1.7, r * 1.6, c, 'stone', 0, noise(k) * 3, 0); b.box(r * .15, 1.55, -r * .1, r * 1.15, 1.2, r * 1.05, shade(c, 1.14), 'stone', 0, noise(k, 2) * 3, .12);
        b.box(-r * .1, 2.25, 0, r * .7, .5, r * .7, shade(c, 1.3), 'crack', .1, noise(k, 3) * 3, 0); b.box(r * .2, 2.52, -r * .05, r * .6, .18, r * .62, '#7ab048', 'leaf', 0, noise(k, 4) * 3, 0);
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; l.box(Math.sin(a) * r * 1.3, .06 + (i % 2) * .02, Math.cos(a) * r * 1.3, r * .75, .08, .24, i % 3 ? '#e8fff8' : '#b8f0ea', 'plain', 0, a, 0); }
      });
    }
    function pine(b, x, y, z, s, k) {
      b.box(x, y + .6 * s, z, .34 * s, 1.2 * s, .34 * s, '#5a3a2a', 'bark');
      for (let i = 0; i < 4; i++) b.box(x, y + (1.2 + i * .62) * s, z, (1.9 - i * .42) * s, .62 * s, (1.9 - i * .42) * s, ['#2f6a44', '#3a7a48', '#48884a', '#58984c'][i], 'leaf', 0, k + i * .5, 0);
    }
    function bankSlice(b, l, i) {
      for (const s of [-1, 1]) {
        const k = i * 2 + (s > 0 ? 1 : 0), h = 1.2 + noise(k, 1) * 3.2, x0 = s * (16.6 + noise(k, 2) * 1.2);
        // canyon wall in bright strata with jutting ledges, plateau behind it
        for (let t = 0; t < 2; t++) {
          const z = -5 + t * 10, hh = h + noise(k, t + 4) * 2, top = hh - W - 1.6;
          b.box(x0 + s * 2.2, W - .2, z, 4.6, 3.6, 10.04, '#c25a48', 'stone');
          b.box(x0 + s * 3, W + 1.6 + top * .3, z, 5, top * .6, 9.4, t ? '#ec9a5e' : '#e08a56', 'stone');
          b.box(x0 + s * 3.1, W + 1.6 + top * .8, z, 5.2, top * .4, 9.5, '#ffbc78', 'sand');
          b.box(x0 + s * 3.0, W + 1.6 + top * .6, z, 5.5, .28, 9.7, '#fff0c0', 'sand');
          b.box(x0 + s * 3.1, hh + .2, z, 5.6, .45, 9.9, '#8ac850', 'leaf');
          for (let j = 0; j < 3; j++) {                  // crags and hanging moss break up the face
            const zz = z - 3.2 + j * 3.2 + (noise(k, j + t * 7) - .5), y = W + 1.4 + noise(k + 3, j + t) * (top - 1);
            b.box(x0 + s * .45, y, zz, .7 + noise(k, j + 2) * .5, .8 + noise(k, j + 3), 1.1 + noise(k, j + 4), j % 2 ? '#d87a4c' : '#f2a868', 'stone', 0, noise(k, j) - .5, 0);
            b.box(x0 + s * .25, y + .62 + noise(k, j + 3) * .5, zz, .8, .16, 1.2, '#74b044', 'leaf', 0, noise(k, j) - .5, 0);
          }
          for (let j = 0; j < 4; j++) b.box(x0 + s * .42, hh - .35 - noise(k, j + 60 + t) * .7, z - 3.8 + j * 2.5, .14, .5 + noise(k, j + 61) * 1.2, .5, '#6aa83c', 'leaf');
          if (noise(k, t + 9) > .35) pine(b, x0 + s * (1.8 + noise(k, t) * 2.4), hh + .3, z + (noise(k, t + 1) - .5) * 6, .9 + noise(k, t + 2) * .7, k);
        }
        b.box(s * 33, W + 1.1, 0, 26, 3.2, 20.04, '#d0764c', 'stone'); b.box(s * 33, W + 2.8, 0, 26, .3, 20.04, '#9ab85a', 'leaf');
        const tall = 5 + noise(k, 12) * 9, mx = s * (27 + noise(k, 13) * 6), mz = noise(k, 14) * 8 - 4;
        b.box(mx, W + 2.8 + tall / 2, mz, 6, tall, 8, '#c86a50', 'stone'); b.box(mx, W + 2.8 + tall * .7, mz, 6.3, .5, 8.3, '#ffd8a0', 'sand'); b.box(mx, W + 2.9 + tall, mz, 6.4, .4, 8.4, '#9ab85a', 'leaf');
        pine(b, s * (22 + noise(k, 15) * 4), h + 1.5, noise(k, 16) * 10 - 5, 1.2, k);
        for (let j = 0; j < 7; j++) { const z = -9 + noise(k, 20 + j) * 18, x = x0 - s * (.1 + noise(k, 30 + j) * .5); b.box(x, W + .35, z, .09, .7 + noise(k, j) * .8, .09, '#8ac84a', 'leaf', 0, 0, s * .15); b.box(x, W + .8 + noise(k, j) * .4, z, .18, .34, .18, '#8a5030', 'fur'); }
        for (let j = 0; j < 4; j++) b.box(x0 - s * .2, W + .1, -7 + j * 4.6 + noise(k, j + 40) * 2, 1 + noise(k, j + 41), .8, 1.4, '#c08a78', 'stone', 0, noise(k, j + 42) * 3, 0);
        if (noise(k, 50) > .74) {                        // a waterfall spilling off the wall
          const top = h + noise(k, 4) * 2;
          for (let j = 0; j < 5; j++) l.box(x0 + s * (.28 + (j % 2) * .06), (W + top) / 2 + .1, -6.1 + j * .5, .14, top - W, .46, ['#a8e8f0', '#e8ffff', '#c8f4fa'][j % 3]);
          l.box(x0 + s * 1.4, top + .46, -5.1, 2.4, .1, 2.2, '#c8f4fa');
          for (let j = 0; j < 6; j++) b.box(x0 - s * (.2 + noise(k, j + 70) * .7), W + .2, -6.4 + j * .55, .7, .5, .6, '#f0ffff', 'plain', 0, j, 0);
        }
      }
      for (let j = 0; j < 22; j++) {                     // foam on the water: this is what sells the speed
        const x = (noise(i, j) - .5) * 30, z = -10 + noise(j, i + 3) * 20, len = .8 + noise(i + 7, j) * 2.2;
        l.box(x, W + .05 + (j % 3) * .006, z, .09 + (j % 4 === 0 ? .07 : 0), .02, len, j % 3 ? '#5ab8b4' : '#c8f4ea');
      }
    }
    function arch(parent, label) {
      return model(parent, (b, l) => {
        for (const s of [-1, 1]) {
          for (let k = 0; k < 5; k++) b.box(s * 17.2, W + 1 + k * 2, 0, 2.2 - k * .12, 2.04, 2.2 - k * .12, k % 2 ? '#c8b098' : '#b89a84', 'brick');
          b.box(s * 17.2, W + 11.2, 0, 2.4, .5, 2.4, '#e8d0a8', 'stone'); l.box(s * 17.2, W + 12, 0, .8, 1, .8, '#ffb347'); b.box(s * 17.2, W + 12.75, 0, 1.3, .4, 1.3, '#a84a3a', 'roof');
        }
        b.box(0, W + 9.8, 0, 33, .5, .5, '#6a4228', 'wood');
        for (let i = 0; i < 15; i++) { const x = -14 + i * 2; b.box(x, W + 9.1, 0, .9, 1, .12, ['#e85a3a', '#ffd66a', '#3aa8a0'][i % 3], 'cloth'); b.box(x, W + 8.45, 0, .42, .4, .1, ['#e85a3a', '#ffd66a', '#3aa8a0'][i % 3], 'cloth', 0, 0, .785); }
        for (let i = -2; i <= 2; i++) l.box(i * 6.4, W + 9.35 - Math.abs(i) * .05, .4, .6, .7, .6, label ? '#fff2a8' : '#ff9a4a');
      });
    }

    const S = new Array(19).fill(0);
    return event(S, {
      who: 'Nib', color: '#ffd66a', title: 'THE GREAT LOG RUN', sub: 'Stand left or right to steer', go: 'CAST OFF!',
      lines: ['All aboard! Stand on one side and the boat drifts that way.', 'Follow the paper lanterns past the rocks. Bonk any fish that climbs on!'],
      failWord: 'SWAMPED!', easier: 'The river takes pity: a gentler current and slower fish.', winWord: 'LANDFALL!', winSub: 'Not one goblin overboard',
      build(root) {
        boat = group(root);
        deckModel(boat, (b, l) => {
          const planks = ['#b98048', '#a87240', '#c08a50', '#9e6a3a'];
          for (let i = 0; i < 10; i++) { const x = -3.6 + i * .8; b.box(x, -.16, 0, .775, .32 - (i % 2) * .008, 13, planks[(i * 3) % 4], 'wood'); for (const z of [-6.2, -2, 2, 6.2]) b.box(x, .004, z + (i % 2) * .3, .09, .02, .09, '#4a3a3a', 'metal'); }
          for (const z of [-4.3, 0, 4.3]) b.box(0, .006, z, 7.9, .012, .16, '#8a5c34', 'wood');
          for (const s of [-1, 1]) {
            b.box(s * 4.2, .02, 0, .42, .52, 13.4, '#6a4228', 'wood'); b.box(s * 4.2, .33, 0, .54, .12, 13.5, '#e0b070', 'wood');
            for (let z = -5.4; z <= 5.5; z += 1.8) b.box(s * 4.43, .08, z, .1, .5, .16, '#c8a060', 'metal');
            for (const z of [-6.45, 6.45]) { b.box(s * 4.2, .7, z, .3, .9, .3, '#7a4a2a', 'wood'); b.box(s * 4.2, 1.2, z, .46, .1, .46, '#4a3a3a', 'metal'); l.box(s * 4.2, 1.47, z, .32, .42, .32, '#ffc45a'); b.box(s * 4.2, 1.74, z, .46, .14, .46, '#a84a3a', 'roof'); }
          }
          b.box(0, .02, 6.62, 8.3, .36, .3, '#6a4228', 'wood'); b.box(0, .02, -6.62, 8.3, .36, .3, '#6a4228', 'wood');
          // the hull: stacked strakes, narrower toward the keel
          for (let k = 0; k < 5; k++) {
            const y = -.66 - k * .66, w = 8.7 - k * k * .12 - k * .22, d = 13.5 - k * .5;
            b.box(0, y, 0, w, .68, d, ['#7a4a2a', '#8a5630', '#6e4226', '#7a4a2a', '#5a3620'][k], 'wood');
            for (const s of [-1, 1]) b.box(s * (w / 2 + .03), y + .3, 0, .08, .09, d + .05, '#c89458', 'wood');
          }
          for (let k = 0; k < 6; k++) { const z = -6.8 - k * .48, w = 8.2 - k * 1.45; b.box(0, -1.5 + k * .2, z, w, 2.6 - k * .16, .5, k % 2 ? '#8a5630' : '#7a4a2a', 'wood'); }
          for (const s of [-1, 1]) for (let k = 0; k < 5; k++) b.box(s * (3.9 - k * .72), .1 + k * .1, -6.9 - k * .48, .26, .5, .7, '#e0b070', 'wood', 0, s * .98, 0);
          // a friendly river-drake figurehead
          b.box(0, .3, -9.6, .6, 1.5, .6, '#3a9a6a', 'scale', -.35); b.box(0, 1.15, -10.1, 1.1, .8, 1.1, '#48b47a', 'scale'); b.box(0, .86, -10.6, .8, .36, .8, '#48b47a', 'scale'); b.box(0, .62, -10.45, .7, .14, .7, '#2a7a58', 'scale', .25);
          for (const s of [-1, 1]) { l.box(s * .32, 1.36, -10.55, .26, .26, .2, '#fff2a8'); l.box(s * .32, 1.36, -10.67, .1, .16, .04, '#201018'); b.box(s * .42, 1.7, -9.85, .18, .7, .18, '#f0e0b0', 'bone', .6, 0, s * -.4); l.box(s * .2, .76, -11.0, .12, .2, .08, WHITE); }
          for (const s of [-1, 1]) b.box(s * 4.0, -.9, 7.1, .34, 1.8, .34, '#6a4228', 'wood');
          b.box(0, -2.2, 7.3, .2, 1.8, 1.3, '#7a4a2a', 'wood');
        });
        model(boat, (b, l) => {                          // bow mast with a pennant
          b.box(0, 2.3, -7.6, .26, 4.6, .26, '#6a4228', 'wood');
          for (let i = 0; i < 6; i++) b.box(.42 + i * .36, 4.3 - i * .03, -7.6, .36, 1.1 - i * .16, .07, i % 2 ? '#e85a3a' : '#ffd66a', 'cloth');
          l.box(0, 4.75, -7.6, .34, .34, .34, '#fff2a8', 'plain', .7, .7, 0);
        });
        paddle = group(boat, 0, .5, 7.0);
        model(paddle, (b, l) => { b.box(0, -.2, .9, .24, .24, 2.6, '#c8a060', 'wood', .55); b.box(0, -1.5, 2.2, 1.7, .16, 1.5, '#e8b84a', 'wood', .55); l.box(0, -1.4, 2.2, 1.9, .05, .16, '#fff2a8', 'plain', .55); l.box(0, .46, -.3, .34, .34, .34, '#fff2a8'); });
        steer = group(root, 0, .03, -4.9);
        arrow(steer, '#fff2a8', 1.1);
        wake = model(root, (b, l) => { for (let k = 0; k < 9; k++) for (const s of [-1, 1]) l.box(s * (4.6 + k * .55), W + .1 + k * .003, -4 + k * 1.9, .5 - k * .03, .03, 1.7, k % 2 ? '#e8fff8' : '#a8e8e0', 'plain', 0, s * .34, 0); });

        banks = scroller(root, 20, 10, 50, bankSlice);
        rocks.forEach((r, k) => rockViews.push(at(rockModel(root, r, k), 0, W, 0)));
        gaps.forEach(() => lanternViews.push(model(root, (b, l) => { b.box(0, .1, 0, .8, .18, .8, '#6a8a3a', 'leaf'); l.box(0, .56, 0, .56, .66, .56, '#ffd27a'); l.box(0, .56, 0, .62, .1, .62, '#ff8a3a'); b.box(0, .98, 0, .7, .14, .7, '#a84a3a', 'roof'); l.box(0, 2.6, 0, .24, .24, .24, '#fff2a8', 'plain', .785, .785, 0); })));
        const len = island[1] - island[0];
        islandView = model(root, (b, l) => {
          for (let k = 0; k < 8; k++) { const z = len / 2 - (k + .5) * len / 8, w = 6.6 - Math.abs(k - 3.5) * .9; b.box(0, .6, z, w, 2.6, len / 8 + .1, k % 2 ? '#a85c44' : '#b86a48', 'stone'); b.box(0, 2.05, z, w - .5, .36, len / 8, '#7aa844', 'leaf'); if (k % 2) pine(b, noise(k) * 2 - 1, 2.2, z, 1.25, k); }
          for (let i = 0; i < 10; i++) l.box((noise(i, 8) - .5) * 4, .1 + W * .0, len / 2 + 1 + noise(i, 9) * 3, .5, .06, .3, '#e8fff8');
          for (const s of [-1, 1]) { b.box(0, 3, len / 2 + .5, .3, 2.4, .3, '#6a4228', 'wood'); for (let i = 0; i < 3; i++) l.box(s * (.7 + i * .48), 4 - i * .0, len / 2 + .5, .3, .9 - i * .28, .14, '#ffd66a'); }
        });
        damView = model(root, (b) => {                   // the beaver dam: two stumpy ends and a woven middle
          for (const s of [-1, 1]) { for (let k = 0; k < 5; k++) b.box(s * (4 + (k % 2) * .4), .2 + k * .55, (k % 3) * .4 - .4, 3.4 - k * .4, .55, .9, k % 2 ? '#8a5a30' : '#9a6a3a', 'bark', 0, noise(k, s + 2) - .5, 0); b.box(s * 4.6, 1.8, 0, .8, 3.6, .8, '#7a4a2a', 'bark'); }
        });
        damLogs = model(root, (b, l) => {
          for (let k = 0; k < 9; k++) b.box((noise(k, 6) - .5) * 2, .0 + k * .3, (noise(k, 7) - .5) * 1.4, 5.6, .42, .5, k % 2 ? '#a87240' : '#8a5a30', 'bark', 0, (noise(k, 8) - .5) * .7, (noise(k, 9) - .5) * .3);
          b.box(0, 3.3, .2, 1.3, 1, .9, '#8a5a3a', 'fur'); for (const s of [-1, 1]) { l.box(s * .3, 3.5, .7, .2, .2, .06, '#201018'); b.box(s * .46, 3.95, .2, .3, .26, .2, '#6a4228', 'fur'); } b.box(0, 3.05, .72, .34, .3, .08, '#fff2c8', 'bone');
        });
        arches.push(arch(root), arch(root));
        dockView = group(root);
        arch(dockView, true);
        model(dockView, (b, l) => {
          for (let i = 0; i < 17; i++) b.box(-16 + i * 2, W + 2.2, -5, 1.94, .4, 6, i % 2 ? '#b98048' : '#a87240', 'wood');
          for (let i = 0; i < 9; i++) b.box(-16 + i * 4, W + .8, -2.2, .5, 3.2, .5, '#6a4228', 'bark');
          for (let i = 0; i < 7; i++) { const x = -12 + i * 4; b.box(x, W + 3, -5, .7, 1.2, .5, ['#5ac84a', '#ffd66a', '#e85a3a'][i % 3], 'cloth'); b.box(x, W + 3.95, -5, .8, .7, .7, '#5ac84a'); l.box(x - .18, W + 4.02, -4.62, .16, .14, .04, WHITE); l.box(x + .18, W + 4.02, -4.62, .16, .14, .04, WHITE); }
        });
        fishMarks = [marker(root, '#ff6a5a', 1.35), marker(root, '#ff6a5a', 1.35)];
        for (let i = 0; i < 2; i++) fishViews.push(fishModel(root));
      },
      host(dt, hits) {
        const n = head(), easy = S[1] >= 2;
        // steer: the whole team's average side
        const [lx] = lean(3.2, 6), helm = paddleOn() ? 7.2 : 4.8;
        S[3] = clamp(S[3] + (lx * helm + Math.sin(S[2] * .045) * (easy ? .5 : 1.1)) * dt, -RAFT.HALF, RAFT.HALF);
        if (S[14] > 0) S[14] = Math.max(0, S[14] - dt);
        const was = S[2];
        S[2] = Math.min(END, S[2] + speed(S) * dt);
        const d = S[2];
        if (RAFT.CP.some(c => c > 0 && was < c && d >= c)) S[4] = 0;      // a river gate mends the hull
        const bump = side => { S[4]++; S[5]++; S[16] = side; };
        for (let k = Math.max(0, S[6]); k < rocks.length; k++) {
          const r = rocks[k];
          if (r.D - d > 7.4) break;
          if (d - r.D > 6) continue;
          if (Math.abs(r.x - S[3]) < (easy ? r.r * .75 : r.r) + 3.5) { bump(r.x > S[3] ? 1 : -1); S[6] = k + 1; break; }
        }
        // the island: the nose glances off it and is shoved to the nearer side
        if (d > island[0] - 7 && d < island[1] + 6 && Math.abs(S[3]) < 6.9) { bump(S[3] >= 0 ? -1 : 1); S[3] = S[3] >= 0 ? 7.1 : -7.1; }
        // the dam: the great paddle smashes straight through to the rapids beyond
        if (d > dam - 7 && d < dam + 2 && !S[17]) {
          if (Math.abs(S[3]) < 3.2 && paddleOn()) { S[17] = 1; S[14] = 4.5; }
          else if (Math.abs(S[3]) < 7.4) { bump(S[3] >= 0 ? -1 : 1); S[3] = S[3] >= 0 ? 7.6 : -7.6; }
        }
        if (S[15] < gaps.length && d >= gaps[S[15]].D) S[15]++;
        // fish: spawn, rear up, snap, or get bonked
        S[12] += dt;
        const every = n > 1 ? 6.5 : 9, slots = n > 2 ? [7, 9] : [7];
        if (S[12] > every && d > 18 && d < END - 24) {
          const free = slots.find(i => S[i] === 0);
          if (free !== undefined) { S[11]++; S[free] = S[11]; S[free + 1] = 0; S[12] = 0; }
        }
        for (const i of [7, 9]) {
          if (!S[i]) continue;
          const before = S[i + 1];
          S[i + 1] += dt;
          if (S[i] < 0) { if (S[i + 1] > .9) S[i] = 0; continue; }
          const p = fishSpot(S[i]), t = snapAt(S);
          if (before < t && S[i + 1] >= t) ctx.blast({ x: p.side * 3.3, y: 0, z: p.z, r: 1.6, dmg: 7, knock: 3 });
          else if (S[i + 1] < t && S[i + 1] > .25 && hits.some(h => Math.hypot(h.x - p.side * 3.8, h.z - p.z) < 2.6 && Math.abs(h.y) < 2)) { S[i] = -S[i]; S[i + 1] = 0; S[13]++; }
          if (S[i] > 0 && S[i + 1] > t + .8) S[i] = 0;
        }
        if (S[4] >= 3 && S[1] >= 4) S[4] = 0;             // after four swampings the boat just shrugs it off
        if (S[4] >= 3) {                                  // three knocks: back to the last river gate
          const cp = [...RAFT.CP].reverse().find(c => c <= d) ?? 0;
          S[1]++; S[2] = cp; S[3] = 0; S[4] = 0; S[7] = S[9] = 0; S[12] = 0; S[14] = 0;
          S[6] = rocks.findIndex(r => r.D > cp + 8); if (S[6] < 0) S[6] = rocks.length;
          S[15] = gaps.filter(q => q.D <= cp).length;
          if (dam > cp) S[17] = 0;
        }
        if (S[2] >= END && !S[18]) S[18] = .01;
      },
      react(P) {
        if (S[5] > P[5]) { const s = S[16]; ctx.shake(.55); thud(); puff(s * 4.4, -.4, -2, ['#e8fff8', '#8ae0d8', WHITE], 36, 6, 7, .24); puff(s * 3.8, .6, -2, ['#a87240', '#e0b070'], 12, 4, 4, .14); if (S[4] < 3) ctx.floatText(s * 3, 2.2, -2, S[4] === 2 ? 'ONE MORE AND WE SINK!' : 'BUMP!', RED); }
        for (const i of [7, 9]) {
          if (S[i] > 0 && P[i] !== S[i]) { const p = fishSpot(S[i]); tone(200, 500, .2, 'sine', .12); puff(p.side * 5, W, p.z, ['#e8fff8', '#8ae0d8'], 20, 4, 6, .2); }
          if (S[i] < 0 && P[i] > 0) { const p = fishSpot(-S[i]); ctx.floatText(p.side * 4, 1.8, p.z, 'BONK!', GOLD); beep(520); tone(700, 1100, .15, 'square', .09, .05); puff(p.side * 4, .8, p.z, [GOLD, WHITE], 18, 5, 4); }
          else if (S[i] > 0 && P[i] === S[i] && P[i + 1] < snapAt(S) && S[i + 1] >= snapAt(S)) { const p = fishSpot(S[i]); tone(300, 90, .18, 'sawtooth', .14); puff(p.side * 3.3, .5, p.z, [WHITE, '#ff6a5a'], 14, 4, 3); }
        }
        if (S[15] > P[15]) { const q = gaps[S[15] - 1]; if (q && Math.abs(q.x - S[3]) < 3) { chime(660, .08); puff(0, 1.2, -3, ['#ffd27a', '#fff2a8'], 20, 3, 4); ctx.floatText(0, 2.6, -3, 'CLEAN LINE!', GOLD); } }
        if (S[14] > P[14] + 1) { ctx.callout('SMASHED THROUGH!'); ctx.shake(.7); thud(); whoosh(); puff(0, 1, -7, ['#a87240', '#e0b070', WHITE, '#8ae0d8'], 60, 9, 7, .26); }
        if (P[2] < island[0] - 46 && S[2] >= island[0] - 46) { ctx.callout('ISLAND! PICK A SIDE'); beep(440); }
        if (P[2] < dam - 46 && S[2] >= dam - 46) { ctx.say('Nib', paddleOn() ? 'A beaver dam! The great paddle can smash it. Hold the middle!' : 'A beaver dam! Go wide, left or right!', GOLD); beep(440); }
        if (RAFT.CP.some(c => c > 0 && P[2] < c && S[2] >= c)) { ctx.callout('RIVER GATE'); chime(523); }
      },
      view(dt, t) {
        vd = Math.abs(S[2] - vd) > 9 ? S[2] : damp(vd + speed(S) * dt * (S[0] === 1 && S[2] < END ? 1 : 0), S[2], 6, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 10, dt);
        banks(vd, -vx, 0);
        const place = (o, D, x, y, far = 130, back = 34) => { const z = -(D - vd); o.visible = z > -far && z < back; if (o.visible) o.position.set(x - vx, y, z); };
        rocks.forEach((r, k) => place(rockViews[k], r.D, r.x, W, 110, 24));
        gaps.forEach((q, k) => { place(lanternViews[k], q.D, q.x, W + Math.sin(t * 2.4 + k) * .12, 100, 9); });
        place(islandView, (island[0] + island[1]) / 2, 0, W, 140, 40);
        place(damView, dam, 0, W, 120, 30); place(damLogs, dam, 0, W, 120, 30); damLogs.visible &&= !S[17];
        arches.forEach((a, i) => place(a, RAFT.CP[i + 1] + 8, 0, 0, 130, 24));
        place(dockView, END + 9, 0, 0, 170, 40);
        paddle.visible = paddleOn(); paddle.rotation.y = Math.sin(t * 2) * .1 - lean(3.2, 6)[0] * .5;
        const [lx] = lean(3.2, 6);
        steer.visible = Math.abs(lx) > .12 && S[0] < 2; steer.rotation.y = lx > 0 ? Math.PI / 2 : -Math.PI / 2; steer.scale.setScalar(.6 + Math.abs(lx) * .7); steer.position.x = lx * 1.4;
        wake.visible = S[0] === 1 && S[2] < END; wake.position.z = Math.sin(t * 9) * .25;
        boat.position.y = Math.sin(t * 1.7) * .02;
        [7, 9].forEach((i, k) => {
          const fish = fishViews[k], mark = fishMarks[k], id = S[i];
          fish.f.visible = id !== 0; mark.visible = id > 0 && S[i + 1] < snapAt(S);
          if (!id) return;
          const p = fishSpot(Math.abs(id)), a = S[i + 1], u = id > 0 ? clamp(a / snapAt(S), 0, 1) : 1;
          fish.f.rotation.set(0, -p.side * Math.PI / 2, 0);
          if (id > 0) {
            const snap = a > snapAt(S) ? clamp((a - snapAt(S)) / .2, 0, 1) : 0, gone = clamp((a - snapAt(S) - .35) / .45, 0, 1);
            fish.f.position.set(p.side * (6 - u * .5 - snap * 1.6 + gone * 2.4), W + .2 + Math.min(1, u * 1.8) * (-W + .5) - gone * 4, p.z);
            fish.jaw.rotation.x = snap ? .05 : .25 + u * .55 + Math.sin(t * 16) * .08 * u;
            fish.f.rotation.z = Math.sin(t * 12) * .08;
            mark.position.set(p.side * 3.2, .06, p.z); mark.scale.setScalar(1.25 - u * .35 + Math.sin(t * 14) * .05 * u);
          } else { fish.f.position.set(p.side * (5 + a * 7), .9 + Math.sin(Math.min(1, a / .9) * Math.PI) * 3 - a * 2, p.z); fish.f.rotation.z = a * 9; fish.jaw.rotation.x = .9; }
        });
      },
      hud() { return `Lean to steer - ${Math.round(S[2] / END * 100)}%${S[4] ? ' - knocks ' + S[4] + '/3' : ''}`; },
      target() { const q = gaps.find(q => q.D > S[2] - 6.5); return q && q.D - S[2] < 40 ? { x: q.x - S[3], y: W + 1, z: -(q.D - S[2]) } : { x: 0, y: 1, z: -12 }; },
      centre: () => ({ x: 0, y: 0, z: -6 }),
      camera: () => view(0, 0, -3, 14.5, .84, .3)
    });
  }
  DEFS.log_raft = { name: 'The Great Log Run', hint: 'Stand left or right to steer the boat past the rocks', items: ['great_paddle'], seconds: 100, stage: raftStage, make: raftMake };

  /* ================= 2. bean_ride: ride the tip of a growing beanstalk ================= */
  const BEAN = { END: 270, REST: [0, 90, 180], DEEP: 36 };
  function beanStage() {
    return stageMap({
      name: 'Ride the Sprout', line: 'It grows whether you are ready or not.', floorY: -BEAN.DEEP, start: [0, 0, 1.5],
      sky: ['#3a62c8', '#ffcfd8'], fog: [40, 120], sun: '#fff2c0', light: [1, .9, .86], abyss: 'dark', colors: ['#9fb6ee', '#e9ecff', '#ffffff'],
      pieces: [{ k: 'disc', id: 'leafdeck', x: 0, y: 0, z: 0, r: 4.6, hide: true }],
      art(a) {
        for (let i = 0; i < 15; i++) {                   // cloud towers on the horizon and the morning sun
          const x = -98 + i * 14 + a.rr(-4, 4), z = -105 - a.rr(0, 30), y = a.rr(-30, -12), w = a.rr(12, 22);
          a.far(x, y, z, w, 8, 8, '#e4e2fa', 'snow').far(x + 2, y + 6, z + 1, w * .66, 6, 7, '#f2eefc', 'snow').far(x - 1, y + 10.6, z + 2, w * .36, 4, 6, '#ffffff', 'snow');
        }
        a.glow(30, 14, -150, 13, 9, 1, '#fff2b0').glow(30, 14, -149.6, 9, 13, 1, '#fff2b0').glow(30, 14, -149.2, 16, 5, 1, '#ffe6a8');
        a.sparkle(0, 2, 0, 9, ['#c8ffd0', '#fff2a8'], 2, .5);
      }
    });
  }
  function beanMake(params, stage, R) {
    const { rr } = seeded(R), END = BEAN.END, DEEP = BEAN.DEEP;
    const boughs = [], dews = [];
    let side = R() < .5 ? -1 : 1;
    for (let H = 20; H < END - 10; H += 14) {
      boughs.push({ H, x: side * rr(.4, 3.6), z: rr(-3.2, 3.2), r: rr(1.9, 2.7) });
      dews.push({ H: H + 7, x: -side * rr(3, 6.5), z: rr(-4.5, 4.5) });
      side = R() < .25 ? side : -side;
    }
    const S = new Array(13).fill(0);
    const boughViews = [], dewViews = [], ringViews = [], stems = [], clouds = [];
    let platform, cushion, garden, glowRing, dewRing, vh = 0, vx = 0, vz = 0;

    const speed = () => (S[1] >= 2 ? 2.6 : head() === 1 ? 2.9 : 3.3) + (S[10] > 0 ? 1.7 : 0);
    const reach = () => S[1] >= 2 ? 2.4 : 3.1;
    const cloudOn = () => !!ctx.has?.('pocket_cloud');

    function leafBlade(w, x, y, z, yaw, len, wid, c, tip = 0) {      // a broad leaf made of stepped strips with a bright rib
      const steps = 6, dx = Math.sin(yaw), dz = Math.cos(yaw);
      for (let i = 0; i < steps; i++) {
        const u = (i + .5) / steps, ww = wid * Math.sin(Math.PI * Math.min(.94, u * .9 + .08)), d = len * u;
        w.box(x + dx * d, y - u * u * tip - (i % 2) * .012, z + dz * d, ww, .2, len / steps + .12, shade(c, .9 + u * .28), 'leaf', 0, yaw, 0);
      }
      for (let i = 0; i < steps; i++) { const u = (i + .5) / steps; w.box(x + dx * len * u, y - u * u * tip + .12, z + dz * len * u, .14, .08, len / steps + .1, '#d8f59a', 'plain', 0, yaw, 0); }
    }
    function boughModel(p, b0, k) {
      const away = Math.atan2(b0.x || .1, b0.z) + 0;                   // the wood leaves toward the outside
      return model(p, (b, l) => {
        const dx = Math.sin(away), dz = Math.cos(away), r = b0.r;
        for (let i = 0; i < 7; i++) { const d = r * .3 + i * 2.1; b.box(dx * d, -.3 - i * .08, dz * d, 1.2 - i * .06, 1.0 - i * .05, 2.3, i % 2 ? '#5a8a3a' : '#4e7c34', 'bark', 0, away + Math.sin(i + k) * .12, 0); }
        for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + k; leafBlade(b, 0, -.14 + (i % 3) * .1, 0, a, r * (.95 + (i % 2) * .12), r * .72, ['#4aa83a', '#6cc44a', '#3a9438'][i % 3], .35); }
        b.box(0, .3, 0, r * .7, .5, r * .7, '#388a34', 'leaf', 0, k, 0);
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.box(Math.sin(a) * r * .3, .72, Math.cos(a) * r * .3, .42, .2, .42, '#ff8ab8', 'cloth', 0, a, 0); }
        l.box(0, .82, 0, .34, .2, .34, '#ffe06a', 'plain', 0, .785, 0);
        for (let i = 0; i < 4; i++) l.box(Math.sin(i * 1.7 + k) * r * .7, -.7 - i * .1, Math.cos(i * 1.7 + k) * r * .7, .16, .7, .16, '#c8f08a');
      });
    }
    function dewModel(p) {
      return model(p, (b, l) => { l.box(0, 0, 0, .9, .9, .9, '#7ae0ff', 'plain', 0, .785, 0); l.box(0, 0, 0, 1.14, .5, .5, '#a8ecff'); l.box(0, 0, 0, .5, .5, 1.14, '#a8ecff'); l.box(0, .66, 0, .5, .46, .5, '#8ae4ff', 'plain', 0, .785, 0); l.box(0, 1.02, 0, .24, .34, .24, '#c8f4ff'); l.box(-.2, .26, .5, .2, .3, .06, WHITE); });
    }

    const made = event(S, {
      who: 'Nib', color: '#8aff9a', title: 'RIDE THE SPROUT', sub: 'Stand on a side to bend the stalk', go: 'IT IS GROWING!', wait: 4.5,
      lines: ['Hold on! Stand on one side and the sprout bends that way.', 'Red circles show where branches will hit. Bend until they turn green!'],
      failWord: 'THE SPROUT WILTS!', easier: 'The sprout slows down and ducks a little. You have got this.', winWord: 'CLOUD TOP!', winSub: 'The sprout sighs happily',
      build(root) {
        platform = group(root);
        deckModel(platform, (b, l) => {
          const n = 14;
          for (let i = 0; i < n; i++) { const x = -4.6 + 9.2 / n * (i + .5), half = Math.sqrt(Math.max(.2, 4.75 * 4.75 - x * x)); b.box(x, -.2 - (i % 2) * .005, 0, 9.2 / n + .01, .4, half * 2, i % 2 ? '#5cb844' : '#66c24a', 'leaf'); }
          b.box(0, .004, 0, .26, .012, 8.6, '#d8f59a');
          for (let k = -3; k <= 3; k++) for (const e of [-1, 1]) b.box(e * 1.5, .008 + (k + 3) * .0005, k * 1.15 - .2, 3.2 - Math.abs(k) * .4, .008, .09, '#b8e878', 'plain', 0, e * -.5, 0);
          for (let i = 0; i < 26; i++) {                  // the curled rim of the leaf cup
            const a = i / 26 * TAU, x = Math.sin(a) * 4.95, z = Math.cos(a) * 4.95;
            b.box(x, .02, z, 1.26, .5 + (i % 2) * .14, .42, i % 2 ? '#3a9838' : '#46a83c', 'leaf', Math.cos(a) * .0, a, 0);
            b.box(x * 1.07, .24, z * 1.07, .8, .2, .5, '#8ad85a', 'leaf', .35, a, 0);
          }
          for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; l.box(Math.sin(a) * 5.2, .5, Math.cos(a) * 5.2, .2, .2, .2, '#fff2a8', 'plain', .785, .785, 0); b.box(Math.sin(a) * 5.2, .28, Math.cos(a) * 5.2, .07, .4, .07, '#6ab040'); }
          for (let i = 0; i < 4; i++) b.box(0, -.8 - i * .5, 0, 5.4 - i * 1.15, .55, 5.4 - i * 1.15, i % 2 ? '#3f9236' : '#4aa03a', 'leaf', 0, i * .39, 0);
        });
        cushion = model(root, (b, l) => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; cloud(l, Math.sin(a) * 5.5, -1.2 - (i % 2) * .35, Math.cos(a) * 5.5, 1.3, i); } });
        for (let i = 0; i < 15; i++) stems.push(model(root, (b, l) => {
          const c = i % 2 ? '#4f9438' : '#468a34';
          b.box(0, 0, 0, 2.7, 2.75, 2.7, c, 'bark', 0, i * .5, 0); b.box(0, 0, 0, 2.4, 2.77, 2.4, shade(c, 1.16), 'bark', 0, i * .5 + .785, 0);
          for (let k = 0; k < 4; k++) l.box(Math.sin(k * 1.57 + i) * 1.42, -.9 + k * .55, Math.cos(k * 1.57 + i) * 1.42, .16, .42, .16, '#a8e870', 'plain', 0, k + i, 0);
          if (i % 2) { const a = i * 2.4; leafBlade(b, Math.sin(a) * 1.3, 0, Math.cos(a) * 1.3, a, 4.6, 2.6, '#54b040', 1.6); }
          else { const a = i * 2.4 + 1; for (let k = 0; k < 8; k++) b.box(Math.sin(a + k * .5) * (1.6 + k * .18), -.5 + k * .24, Math.cos(a + k * .5) * (1.6 + k * .18), .24, .24, .9, '#8ac850', 'leaf', 0, a + k * .5 + 1.57, 0); }
        }));
        for (let i = 0; i < 22; i++) clouds.push({ i, g: model(root, (b, l) => cloud(l, 0, 0, 0, 1.8 + noise(i, 1) * 2.6, i, i % 3 ? undefined : ['#e8c8e8', '#fbe4f0', '#fff8fc'])) });
        boughs.forEach((q, k) => boughViews.push(boughModel(root, q, k)));
        dews.forEach(() => dewViews.push(dewModel(root)));
        glowRing = []; for (let i = 0; i < 2; i++) glowRing.push({ red: marker(root, '#ff4a5a', 1, 24), green: marker(root, '#8aff9a', 1, 24) });
        dewRing = marker(root, '#7ae0ff', 1, 16);
        garden = model(root, (b, l) => {                 // the cloud garden where the ride ends
          for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; cloud(l, Math.sin(a) * 7.8, -1.5 - (i % 2) * .5, Math.cos(a) * 7.8, 2.1, i); }
          for (let i = 0; i < 9; i++) cloud(l, -12 + i * 3, -3.2, -14 - (i % 3) * 2, 3, i + 20);
          l.box(0, -2.6, -15, 25, 1.2, 12, '#eceeff');
          for (const [x, h, w] of [[-9, 9, 3], [-4.5, 13, 3.4], [0, 17, 4.2], [4.5, 11, 3.4], [9, 8, 3]]) {
            b.box(x, -2 + h / 2, -18, w, h, w, '#e8d8f0', 'brick'); b.box(x, -2 + h + .3, -18, w + .7, .6, w + .7, '#c8a8e0', 'stone');
            for (let k = 0; k < 5; k++) b.box(x, -1.2 + h + k * .7, -18, w * (1 - k * .19), .72, w * (1 - k * .19), k % 2 ? '#e86a8a' : '#d0567a', 'roof');
            b.box(x, -1 + h + 4, -18, .14, 1.6, .14, '#8a6a4a', 'wood'); l.box(x + .55, -.4 + h + 4, -18, 1, .55, .06, GOLD);
            for (let k = 2; k < h - 1; k += 3) l.box(x, -2 + k, -18 + w / 2 + .03, .6, 1, .05, '#ffd27a');
          }
          b.box(0, -.4, -18, 18, 4, 1.6, '#dcc8ea', 'brick'); for (let x = -8; x <= 8; x += 2) b.box(x, 2, -18, 1, .9, 1.7, '#dcc8ea', 'brick');
          l.box(0, -.9, -17.1, 2.4, 2.8, .1, '#ffe6a0');
          for (let i = 0; i < 14; i++) { const x = -11 + i * 1.7, z = -9 - noise(i) * 2; b.box(x, -1.4, z, .1, 1, .1, '#5aa040'); l.box(x, -.8, z, .5, .4, .5, ['#ff8ab8', '#ffe06a', '#8ae0ff'][i % 3], 'plain', 0, .785, 0); }
        });
      },
      host(dt) {
        const [lx, lz] = lean(3.4, 3.4), k = Math.min(1, 1 / Math.max(1, Math.hypot(lx, lz)));
        const gx = lx * k * 9, gz = lz * k * 9, d = Math.hypot(gx - S[3], gz - S[4]);
        if (d > 0) { const step = Math.min(d, 4.6 * dt); S[3] += (gx - S[3]) / d * step; S[4] += (gz - S[4]) / d * step; }
        if (S[10] > 0) S[10] = Math.max(0, S[10] - dt);
        const was = S[2];
        S[2] = Math.min(END, S[2] + speed() * dt);
        if (BEAN.REST.some(c => c > 0 && was < c && S[2] >= c)) { S[5] = 0; if (cloudOn()) S[9] = 1; }
        if (was === 0 && cloudOn()) S[9] = 1;
        const b = boughs[S[8]];
        if (b && S[2] >= b.H) {
          S[8]++;
          if (Math.hypot(S[3] - b.x, S[4] - b.z) < b.r + reach()) {
            if (S[9] > 0) S[9] = 0;
            else { S[5]++; S[6]++; }
          }
        }
        const q = dews[S[11]];
        if (q && S[2] >= q.H) { S[11]++; if (Math.hypot(S[3] - q.x, S[4] - q.z) < 3.4) { S[7]++; S[10] = 2.6; } }
        if (S[5] >= 3 && S[1] >= 4) S[5] = 0;             // a very patient sprout stops wilting
        if (S[5] >= 3) {                                  // three whacks: droop back to the last resting leaf
          const c = [...BEAN.REST].reverse().find(v => v <= S[2]) ?? 0;
          S[1]++; S[2] = c; S[5] = 0; S[10] = 0; if (cloudOn()) S[9] = 1;
          S[8] = boughs.filter(v => v.H <= c + 6).length; S[11] = dews.filter(v => v.H <= c).length;
        }
        if (S[2] >= END && !S[12]) S[12] = .01;
      },
      react(P) {
        if (S[6] > P[6]) { ctx.shake(.6); thud(); ctx.floatText(0, 2.6, 0, S[5] >= 2 ? 'ONE MORE AND IT WILTS!' : 'THWACK!', RED); puff(0, 1.4, 0, ['#4aa83a', '#8ad85a', '#ff8ab8'], 46, 8, 3, .28, 1.1, 6); }
        else if (S[9] < P[9] && S[1] === P[1]) { ctx.floatText(0, 2.6, 0, 'CLOUD CUSHION!', WHITE); whoosh(); puff(0, .6, 0, [WHITE, '#e8f0ff'], 40, 7, 3, .3, 1, 3); }
        if (S[8] > P[8] && S[6] === P[6] && S[1] === P[1]) { whoosh(); }
        if (S[7] > P[7]) { chime(880, .1); ctx.floatText(0, 2.4, 0, 'DEW BOOST!', CYAN); puff(0, .4, 0, [CYAN, WHITE], 30, 4, 6, .16); }
        if (BEAN.REST.some(c => c > 0 && P[2] < c && S[2] >= c)) { ctx.callout('A RESTING LEAF'); chime(523); }
      },
      view(dt, t) {
        const go = S[0] === 1 && S[2] < END ? 1 : 0;
        vh = Math.abs(S[2] - vh) > 8 ? S[2] : damp(vh + speed() * dt * go, S[2], 6, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 10, dt); vz = Math.abs(S[4] - vz) > 6 ? S[4] : damp(vz, S[4], 10, dt);
        // the stalk under us bends from its root to the leaf we stand on
        const gap = 2.7, span = gap * stems.length;
        stems.forEach((g, i) => {
          const depth = (((i * gap + vh) % span) + span) % span, u = depth / span;
          g.position.set(-vx * u * u, -3.6 - depth, -vz * u * u); g.rotation.z = vx * u * .05; g.rotation.x = -vz * u * .05;
        });
        for (const c of clouds) {
          const i = c.i, y = 16 - ((((noise(i, 21) * 46 + vh * (.8 + noise(i, 22) * .5)) % 46) + 46) % 46) - 6;
          const a = i * 2.4, r = 17 + noise(i, 23) * 26;
          c.g.position.set(Math.sin(a) * r - vx * .7, y - 8, -Math.abs(Math.cos(a) * r) + 6 - vz * .7);
        }
        // they swing in from ahead and above, so you can see them coming
        const fit = (q, v) => { const up = q.H - vh, u = Math.max(0, up); v.visible = up > -12 && up < 22; if (v.visible) v.position.set(q.x - vx, up * .55 + .6, q.z - vz - u * 1.15); return up; };
        boughs.forEach((q, k) => { fit(q, boughViews[k]); boughViews[k].rotation.y = Math.sin(t * .8 + k) * .04; });
        dews.forEach((q, k) => { const up = fit(q, dewViews[k]); dewViews[k].visible &&= up > -.6; dewViews[k].rotation.y = t * 2; });
        // circles on the leaf: where the next two boughs will pass
        const first = boughs.findIndex(q => q.H > vh - .2);
        glowRing.forEach((ring, i) => {
          const q = first >= 0 ? boughs[first + i] : null, up = q ? q.H - vh : 99;
          const hit = q && Math.hypot(S[3] - q.x, S[4] - q.z) < q.r + reach();
          ring.red.visible = !!q && up < (i ? 9 : 15) && hit; ring.green.visible = !!q && up < (i ? 9 : 15) && !hit;
          for (const m of [ring.red, ring.green]) if (m.visible) { m.position.set(q.x - vx, .09 + i * .02, q.z - vz); m.scale.setScalar(q.r * (i ? .8 : 1 + Math.sin(t * 9) * .04 * (hit ? 1 : 0))); }
        });
        const dq = dews.find(q => q.H > vh);
        dewRing.visible = !!dq && dq.H - vh < 9; if (dewRing.visible) { dewRing.position.set(dq.x - vx, .12, dq.z - vz); dewRing.scale.setScalar(1.1 + Math.sin(t * 6) * .1); }
        cushion.visible = cloudOn(); cushion.rotation.y = t * .25; cushion.scale.setScalar(S[9] > 0 ? 1 : .8);
        garden.visible = END - vh < 40; garden.position.y = (END - vh) * .9;
        platform.rotation.set(vz * .002, 0, -vx * .002);
      },
      hud() { return `Bend the sprout - ${Math.round(S[2] / END * 100)}%  dew ${S[7]}${S[5] ? '  bumps ' + S[5] + '/3' : ''}`; },
      target() { const q = dews[S[11]]; return q && q.H - S[2] < 9 ? { x: q.x - S[3], y: .5, z: q.z - S[4] } : null; },
      centre: () => ({ x: 0, y: 0, z: -3 }),
      camera: () => S[12] > 0 ? view(0, 1.5, -7, 21, .52, 0) : view(0, -.3, -.8, 15, .76, .22)
    });
    made.peek = { boughs, dews };                       // for tests and curious integrators
    return made;
  }
  DEFS.bean_ride = { name: 'Ride the Sprout', hint: 'Stand on a side to bend away from the branches', items: ['pocket_cloud'], seconds: 90, stage: beanStage, make: beanMake };

  /* ================= 3. balloon_basket: burner, vent and a course of sky hoops ================= */
  const BAL = { NEED: 9, TOP: 20, DEEP: 32 };
  function balloonStage() {
    return stageMap({
      name: 'Balloon Ring Race', line: 'Hot air up, rope vent down.', floorY: -BAL.DEEP, start: [0, 0, .5],
      sky: ['#2668d0', '#c4eaff'], fog: [48, 150], sun: '#fff6c8', light: [1, .96, .9], abyss: 'dark', colors: ['#7aa8e8', '#d8e8ff', '#ffffff'],
      pieces: [deck('basket', 0, 0, 0, 7, 7)],
      art(a) {
        for (let i = 0; i < 13; i++) {                   // snowy ranges far below and ahead
          const x = -96 + i * 16 + a.rr(-5, 5), z = -128 - a.rr(0, 24), h = a.rr(16, 34), w = a.rr(14, 22);
          a.far(x, -34 + h * .3, z, w, h * .6, 8, '#6a78b0', 'stone').far(x + 1, -34 + h * .72, z + .5, w * .6, h * .32, 7, '#8290c4', 'stone').far(x + 1.5, -34 + h * .97, z + 1, w * .3, h * .2, 6, '#f4f8ff', 'snow');
        }
        a.glow(-40, 20, -150, 11, 8, 1, '#fff6b8').glow(-40, 20, -149.6, 8, 11, 1, '#fff6b8');
      }
    });
  }
  function balloonMake(params, stage, R) {
    const { rr } = seeded(R);
    const rings = [], peaks = [];
    let x = 0, alt = 8;
    for (let i = 0; i < 44; i++) {
      x = clamp(x + (R() < .5 ? -1 : 1) * rr(2.5, 7), -10, 10);
      alt = clamp(alt + (i % 2 ? 1 : -1) * rr(2, 7), 3, 17);
      rings.push({ D: 36 + i * 30, x, alt });
      if (i % 3 === 2) peaks.push({ D: 36 + i * 30 + 15, x: clamp(x + rr(-3, 3), -9, 9), h: rr(3, 6.5) });
    }
    const S = new Array(14).fill(0);
    const ringViews = [], peakViews = [], clouds = [], rivals = [];
    let basket, envelope, flame, ventFlap, cushion, hint, gauge, vd = 0, vx = 0, va = 6, flare = 0;

    const cloudOn = () => !!ctx.has?.('pocket_cloud');
    const speed = () => S[1] >= 2 ? 3.9 : 4.3;
    const tol = () => { const help = Math.min(5, Math.max(0, S[8] - 3) * .3); return S[1] >= 2 ? [4.4 + help, 3.5 + help] : [3.4 + help, 2.6 + help]; };
    const venting = () => S[9] > 0 || near(0, 2.3, 1.15).length > 0;

    function ringModel(p, k) {
      const g = group(p);
      const make = c => model(g, (b, l) => {
        for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; l.box(Math.cos(a) * 4.1, Math.sin(a) * 4.1, 0, .62, 1.24, .62, i % 2 ? '#fff6e4' : c, 'plain', 0, 0, a); }
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; l.box(Math.cos(a) * 4.75, Math.sin(a) * 4.75, 0, .34, .34, .34, '#fff2a8', 'plain', 0, 0, a + .785); }
        for (let j = 0; j < 3; j++) b.box((j - 1) * .5, -5.2 - j * .35, 0, .3, 1.3, .08, ['#e85a3a', '#ffd66a', '#3ac8b0'][j], 'cloth', 0, 0, (j - 1) * .25);
      });
      return { g, gold: make(k % 2 ? '#ff8a3a' : '#ffc02a'), green: make('#5aff8a') };
    }
    function peakModel(p, q) {
      return model(p, b => {                             // built with its summit at y 0
        for (let k = 0; k < 9; k++) {
          const y = -.6 - k * 2.6, w = 1.2 + k * 1.15;
          b.box(noise(q.D, k) * .5 - .25, y - .7, 0, w, 2.7, w * .9, k < 2 ? '#f4f8ff' : k % 2 ? '#7a7498' : '#8a84a8', k < 2 ? 'snow' : 'stone', 0, noise(k, q.D) * 1.2, 0);
          if (k === 2) for (let i = 0; i < 4; i++) b.box(Math.sin(i * 1.6) * w * .46, y + .4, Math.cos(i * 1.6) * w * .44, .9, .9, .9, '#f4f8ff', 'snow', 0, i, .78);
        }
        b.box(0, .5, 0, .14, 1.4, .14, '#6a4228', 'wood'); b.box(.42, 1, 0, .8, .45, .07, '#e85a3a', 'cloth');
      });
    }
    function balloonShape(w, l, r, cy, stripes) {
      const rows = 11;
      for (let k = 0; k < rows; k++) {
        const u = (k + .5) / rows, ang = -1.15 + u * 2.6, rad = r * Math.cos(ang) * (ang < 0 ? 1 + ang * .14 : 1), y = cy + r * Math.sin(ang) * 1.05;
        const n = 24;
        for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU; w.box(Math.sin(a) * rad, y, Math.cos(a) * rad, rad * TAU / n * 1.12, r * 2.7 / rows, .5, stripes[((i >> 1) + (k === 5 ? 1 : 0)) % stripes.length], 'cloth', 0, a, 0); }
      }
      w.box(0, cy + r * 1.09, 0, r * .6, .4, r * .6, stripes[0], 'cloth', 0, .4, 0); l.box(0, cy + r * 1.09 + .5, 0, .6, .6, .6, GOLD, 'plain', .785, .785, 0);
    }

    return event(S, {
      who: 'Nib', color: '#ffb347', title: 'BALLOON RING RACE', sub: 'Bonk the burner to rise, stand on the red vent to sink', go: 'UP WE GO!', wait: 5,
      lines: ['Bonk the burner to go up. Stand on the red rope vent to come down.', 'Stand left or right to drift. Fly through ' + BAL.NEED + ' hoops!'],
      failWord: 'ROUGH FLYING!', easier: 'A kind wind: the hoops look bigger now.', winWord: 'CHAMPIONS!', winSub: 'First balloon home, by a nose',
      build(root) {
        basket = group(root);
        deckModel(basket, (b, l) => {
          for (let i = 0; i < 10; i++) b.box(-3.15 + i * .7, -.14 - (i % 2) * .004, 0, .69, .28, 7, i % 2 ? '#c89a58' : '#b8884a', 'wood');
          const wicker = (x, z, w, d, h) => { for (let k = 0; k < Math.round(h / .22); k++) b.box(x, .02 + k * .22, z, w + (w > d ? 0 : (k % 2) * .08), .21, d + (w > d ? (k % 2) * .08 : 0), k % 2 ? '#a8743a' : '#c08c4c', 'bark'); b.box(x, h + .08, z, w + .16, .16, d + .16, '#8a3a2a', 'cloth'); };
          wicker(-3.75, 0, .36, 7.6, .8); wicker(3.75, 0, .36, 7.6, .8); wicker(0, -3.75, 7.6, .36, .8); wicker(0, 3.75, 7.6, .36, .34);
          for (let k = 0; k < 7; k++) { const w = 7.6 - k * .34; b.box(0, -.5 - k * .46, 0, w, .47, w, k % 2 ? '#a8743a' : '#bc8848', 'bark'); if (k === 2) b.box(0, -.5 - k * .46, 0, w + .14, .2, w + .14, '#8a3a2a', 'cloth'); }
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            b.box(sx * 3.75, 1, sz * 3.75, .42, .8, .42, '#7a4a2a', 'wood'); l.box(sx * 3.75, 1.52, sz * 3.75, .28, .28, .28, GOLD, 'plain', 0, .785, 0);
            for (let i = 0; i < 3; i++) b.box(sx * (4.0 + i * .16), -.9 - i * .5, sz * (2.2 - i * .3), .5, .62, .5, '#c8b890', 'cloth', 0, i, .2 * sx);
          }
          for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.box(Math.sin(a) * 1.02, .02 + (i % 2) * .003, 2.3 + Math.cos(a) * 1.02, .42, .03, .16, i % 2 ? '#f4ecd8' : '#c8383a', 'cloth', 0, a, 0); }
        });
        ventFlap = group(basket, 0, .06, 2.3);
        deckModel(ventFlap, (b, l) => { b.box(0, 0, 0, 1.5, .1, 1.5, '#d8404a', 'cloth'); b.box(0, .06, 0, .9, .05, .9, '#e85a62', 'cloth', 0, .785, 0); arrow(ventFlap, '#fff2a8', .7).position.set(0, .12, 0); });
        model(basket, (b, l) => {                         // the burner on its brass neck
          b.box(0, .6, -3.62, .7, 1.4, .5, '#a8743a', 'metal'); b.box(0, 1.45, -3.55, 1.5, .34, 1.1, '#d8a84a', 'metal'); b.box(0, 1.68, -3.55, 1.7, .14, 1.3, '#f0c060', 'metal');
          for (const s of [-1, 1]) { b.box(s * .7, 1.98, -3.55, .14, .6, .14, '#8a6a3a', 'metal'); b.box(s * .95, .9, -3.62, .45, 1, .45, '#c8383a', 'metal'); b.box(s * .95, 1.46, -3.62, .2, .18, .2, '#f0c060', 'metal'); }
          l.box(0, 1.79, -3.55, 1.1, .06, .8, '#ff7a2a'); l.box(0, .9, -3.34, .34, .34, .05, GOLD, 'plain', 0, 0, .785);
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let i = 0; i < 12; i++) b.box(sx * (3.75 + i * .1), 1.6 + i * .6, sz * (3.75 - i * .06), .09, .66, .09, '#d8c8a0', 'cloth', sz * .09, 0, -sx * .16);
        });
        flame = group(basket, 0, 1.9, -3.55);
        model(flame, (b, l) => { l.box(0, .35, 0, .7, .7, .5, '#ff8a2a'); l.box(0, .8, 0, .48, .6, .36, '#ffc23a', 'plain', 0, .785, 0); l.box(0, 1.25, 0, .24, .5, .24, '#fff2a8', 'plain', 0, .4, 0); });
        cushion = model(basket, (b, l) => { cloud(l, -1.6, -4.6, .5, 2.1, 3); cloud(l, 1.8, -4.8, -.4, 2, 8); });
        envelope = group(root);
        model(envelope, (b, l) => {
          balloonShape(b, l, 7, 15.4, ['#e8484a', '#ffd66a', '#2ab0a8', '#fff2d8']);
          for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(Math.sin(a) * 3.2, 8.2, Math.cos(a) * 3.2, 1.75, .8, .3, i % 2 ? '#2a5ab8' : '#ffd66a', 'cloth', 0, a, 0); }
        });
        hint = { up: group(root, 0, 2.6, -4.6), down: group(root, 0, 2.6, -4.6), left: group(root, -3.4, 2.4, -4.6), right: group(root, 3.4, 2.4, -4.6) };
        for (const [key, turn, c] of [['up', Math.PI, '#ffd23d'], ['down', 0, '#6ad0ff'], ['left', -Math.PI / 2, '#ffd23d'], ['right', Math.PI / 2, '#ffd23d']]) model(hint[key], (b, l) => { for (let k = 0; k < 2; k++) for (const e of [-1, 1]) l.box(e * .32, (k * .55 - .2) - Math.abs(e) * .1, 0, .84, .2, .1, c, 'plain', 0, 0, e * .68); }).rotation.z = turn;
        rings.forEach((r, k) => ringViews.push(ringModel(root, k)));
        peaks.forEach(q => peakViews.push(peakModel(root, q)));
        for (let i = 0; i < 24; i++) clouds.push(model(root, (b, l) => cloud(l, 0, 0, 0, 2 + noise(i, 2) * 3.2, i)));
        for (let i = 0; i < 3; i++) rivals.push(model(root, (b, l) => {
          balloonShape(b, l, 2.6, 4.6, [['#8a4ac8', '#ffd66a'], ['#3a8a4a', '#fff2d8'], ['#e86a2a', '#2a4a8a']][i]);
          b.box(0, 0, 0, 1.6, 1.1, 1.6, '#a8743a', 'bark'); for (const s of [-1, 1]) b.box(s * .7, 1.5, 0, .07, 2.4, .07, '#d8c8a0', 'cloth', 0, 0, -s * .2);
          b.box(0, .95, .2, .6, .55, .55, '#5ac84a'); l.box(-.15, 1.02, .5, .13, .1, .03, WHITE); l.box(.15, 1.02, .5, .13, .1, .03, WHITE);
        }));
      },
      host(dt, hits) {
        const [lx] = lean(2.8, 3);
        S[3] = clamp(S[3] + lx * 4.2 * dt, -11, 11);
        // the burner: any attack next to it
        for (const h of hits) if (Math.hypot(h.x, h.z + 3.55) < 3.2 && Math.abs(h.y) < 2) { S[5] = Math.min(4.4, S[5] + 2); S[10]++; }
        if (head() === 1) { if (near(0, 2.3, 1.15).length) S[9] = 4; }
        else S[9] = near(0, 2.3, 1.15).length ? .2 : 0;
        S[9] = Math.max(0, S[9] - dt);
        S[5] = Math.max(0, S[5] - 1.25 * dt);
        const sink = cloudOn() ? .3 : .65, down = venting() ? 2.8 : 0;
        S[4] = clamp(S[4] + (Math.min(3.4, S[5]) - sink - down) * dt, 0, BAL.TOP);
        S[2] += speed() * dt;
        const r = rings[S[7]];
        if (r && S[2] >= r.D) {
          S[7]++;
          const [tx, ty] = tol();
          if (S[8] >= 20 || (Math.abs(r.x - S[3]) < tx && Math.abs(r.alt - S[4]) < ty)) S[6]++; else if (++S[8] % 6 === 0) S[1]++;
          if (S[7] >= rings.length - 1) S[7] = 0, S[2] = 0, S[12] = 0;      // the course loops if need be
        }
        const q = peaks[S[12]];
        if (q && S[2] >= q.D) {
          S[12]++;
          if (Math.abs(q.x - S[3]) < 4.2 && S[4] < q.h - (S[1] >= 2 ? 1 : 0)) { S[11]++; S[5] = 4; S[4] = Math.min(BAL.TOP, q.h + 1.5); if (S[11] % 2 === 0) S[1]++; }
          // (a fail only costs a little health, never the hoops already flown)
        }
        if (S[6] >= BAL.NEED && !S[13]) S[13] = .01;
      },
      react(P) {
        if (S[10] > P[10]) { flare = .55; tone(90, 220, .35, 'sawtooth', .13); puff(0, 2.6, -3.55, ['#ff8a2a', GOLD, '#fff2a8'], 16, 2, 5, .2, .7, -2); }
        if (S[6] > P[6]) { chime(523 * Math.pow(1.06, S[6]), .11); ctx.floatText(0, 3, 0, 'HOOP ' + S[6] + ' OF ' + BAL.NEED, GOLD); puff(0, 2, 0, [GOLD, '#fff2a8', '#5aff8a'], 40, 8, 3, .2, 1, 4); }
        else if (S[8] > P[8]) { tone(300, 180, .25, 'triangle', .1); ctx.floatText(0, 3, 0, 'MISSED', '#c8d8ff'); }
        if (S[11] > P[11]) { ctx.shake(.7); thud(); puff(0, -1, 0, ['#ffffff', '#a8a0c0'], 36, 6, 5, .28); if (S[1] === P[1]) { ctx.floatText(0, 3, 0, 'BONK! A PEAK!', RED); hurtMe(3); } }
        if (venting() && S[9] > 0 && !(P[9] > 0)) { whoosh(); }
      },
      view(dt, t) {
        const go = S[0] === 1 && !S[13] ? 1 : 0;
        vd = Math.abs(S[2] - vd) > 8 ? S[2] : damp(vd + speed() * dt * go, S[2], 6, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 9, dt); va = Math.abs(S[4] - va) > 8 ? S[4] : damp(va, S[4], 8, dt);
        rings.forEach((r, k) => {
          const z = -(r.D - vd), v = ringViews[k];
          v.g.visible = k >= S[7] - 1 && z > -100 && z < 5 && k < S[7] + 3;
          if (!v.g.visible) return;
          v.g.position.set(r.x - vx, r.alt - va + 1, z);
          const [tx, ty] = tol(), ok = Math.abs(r.x - S[3]) < tx && Math.abs(r.alt - S[4]) < ty;
          v.gold.visible = !ok; v.green.visible = ok;
          v.g.scale.setScalar((tx / 3.4) * (k === S[7] ? 1 + Math.sin(t * 5) * .02 : 1));
          v.g.rotation.z = Math.sin(t + k) * .03;
        });
        const next = rings[S[7]];
        const show = next && S[0] === 1 && !S[13];
        hint.up.visible = show && next.alt - S[4] > 1.8; hint.down.visible = show && next.alt - S[4] < -1.8;
        hint.left.visible = show && next.x - S[3] < -2.4; hint.right.visible = show && next.x - S[3] > 2.4;
        for (const key of ['up', 'down', 'left', 'right']) hint[key].scale.setScalar(1 + Math.sin(t * 7) * .12);
        peaks.forEach((q, k) => { const z = -(q.D - vd); peakViews[k].visible = z > -110 && z < 10; if (peakViews[k].visible) peakViews[k].position.set(q.x - vx, q.h - va - 1, z); });
        clouds.forEach((g, i) => {
          const span = 180, z = 24 - ((((noise(i, 31) * span - vd * (1 + noise(i, 32) * .3)) % span) + span) % span);
          g.position.set((i % 2 ? 1 : -1) * (13 + noise(i, 33) * 30) - vx, -18 + noise(i, 34) * 22 - va * .9, z);
          if (i % 6 === 0) g.position.set((noise(i, 35) - .5) * 30 - vx, -16 - va, z);
        });
        rivals.forEach((g, i) => g.position.set([-21, 19, 8][i] - vx * .5 + Math.sin(t * .3 + i * 2) * 2, [1, -2, -9][i] - va * .5 + Math.sin(t * .7 + i) * .8, [-30, -44, -62][i] + Math.sin(t * .21 + i) * 5));
        // the whole envelope only shows while the camera is stepped back
        envelope.visible = S[0] === 0 || S[13] > 0;
        flare = Math.max(0, flare - dt);
        flame.scale.set(1, .35 + Math.min(1, S[5] / 2.5) * .75 + flare * 1.6 + Math.sin(t * 23) * .06, 1);
        ventFlap.position.y = venting() ? .02 : .07 + Math.sin(t * 4) * .012;
        cushion.visible = cloudOn();
        basket.rotation.z = -lean(2.8, 3)[0] * .012;
      },
      hud() { return `Hoops ${S[6]}/${BAL.NEED}  height ${Math.round(S[4])}${S[9] > 0 && head() === 1 ? '  vent open' : ''}`; },
      target() { const r = rings[S[7]]; return r ? { x: r.x - S[3], y: r.alt - S[4] + 1, z: -(r.D - S[2]) } : null; },
      centre: () => ({ x: 0, y: 2, z: -5 }),
      camera: () => S[0] === 0 || S[13] > 0 ? view(0, 6, -1, 34, .18, 0) : view(0, -.2, -2.4, 14, .7, .25)
    });
  }
  DEFS.balloon_basket = { name: 'Balloon Ring Race', hint: 'Bonk the burner to rise, stand on the vent to sink', items: ['pocket_cloud'], seconds: 90, stage: balloonStage, make: balloonMake };

  /* ================= 4. teacup_slide: a giant saucer down the longest tablecloth ================= */
  const CUP = { END: 580, CP: [0, 190, 385], HALF: 11, GAPS: [74, 140, 236, 312, 430, 512], CLOTH: -1.7 };
  function cupStage() {
    return stageMap({
      name: 'Saucer Run', line: 'Tea is served. At great speed.', floorY: -9, start: [0, 0, .5],
      sky: ['#d86aa8', '#ffe8cc'], fog: [46, 125], sun: '#fff2c8', light: [1, 1, .96], abyss: 'dark', colors: ['#e8a0c0', '#ffd8e4', '#ffffff'],
      pieces: [{ k: 'disc', id: 'saucer', x: 0, y: 0, z: 0, r: 5, hide: true }],
      art(a) {
        for (let i = 0; i < 12; i++) {                   // cake hills on the horizon
          const x = -90 + i * 16.5 + a.rr(-4, 4), z = -122 - a.rr(0, 26), w = a.rr(13, 20), c = a.pick(['#f4a0c0', '#c8a0e8', '#a8d8c8', '#f8c890']);
          a.far(x, -3, z, w, 14, 8, c, 'sand').far(x, 5, z + .4, w * 1.08, 2, 8.4, '#fff4e8', 'snow').far(x, 8, z + .8, w * .6, 4, 6, shade(c, 1.1), 'sand').far(x, 10.6, z + 1.2, w * .66, 1.2, 6.4, '#fff4e8', 'snow').far(x, 12, z + 1.6, 1.8, 1.8, 1.8, '#e8384a', 'plain');
        }
        a.glow(34, 26, -150, 12, 8, 1, '#fff2c0').glow(34, 26, -149.6, 8, 12, 1, '#fff2c0');
        a.sparkle(0, 6, -20, 16, ['#ffffff', '#ffd8e8'], 3, -.3);
      }
    });
  }
  function cupMake(params, stage, R) {
    const { rr, pick } = seeded(R), END = CUP.END, Y = CUP.CLOTH;
    const things = [], lane = [];
    let g = 0;
    for (let D = 40, i = 0; D < END - 30; D += 27, i++) {
      if (CUP.GAPS.some(q => Math.abs(q - D) < 17)) continue;
      g = clamp(g + (i % 2 ? 1 : -1) * rr(5, 12), -9, 9);
      lane.push({ D, x: g });
      for (const side of [-1, 1]) {
        const x = g + side * rr(8, 9.8);
        if (Math.abs(x) <= 14.5) things.push({ D: D + rr(-2, 2), x, r: rr(1.2, 1.7), kind: pick(['sugar', 'jam', 'lemon', 'muffin']) });
      }
    }
    things.sort((a, b) => a.D - b.D);
    const S = new Array(14).fill(0);
    const thingViews = [], gapViews = [], sprinkles = [];
    let saucer, cloth, spoon, rollSign, goalView, vd = 0, vx = 0, dust = 0;

    const paddle = () => !!ctx.has?.('great_paddle');
    const speed = () => S[1] >= 2 ? 6 : head() === 1 ? 6.6 : 7.2;
    const need = () => Math.max(1, Math.ceil(head() * .6));
    const gapAt = () => CUP.GAPS[S[7]] ?? 1e9;
    const rolled = () => { let n = 0; for (let m = S[8]; m > 0; m = Math.floor(m / 2)) n += m % 2; return n; };

    function thing(p, q) {
      return model(p, (b, l) => {
        const r = q.r;
        if (q.kind === 'sugar') for (const [x, y, z, s] of [[-.6, .6, .2, 1.2], [.65, .55, -.3, 1.1], [0, 1.65, 0, 1], [.2, .4, .8, .8]]) { b.box(x * r * .8, y * r * .8, z * r * .8, s * r * .8, s * r * .8, s * r * .8, '#fffaf0', 'snow', 0, x + s, 0); l.box(x * r * .8, (y + s * .45) * r * .8, z * r * .8 + .02, .12, .1, .12, '#ffffff'); }
        else if (q.kind === 'jam') { b.box(0, r, 0, r * 1.6, r * 2, r * 1.6, '#c8204a', 'cloth'); b.box(0, r, 0, r * 1.5, r * 1.9, r * 1.5, '#d8305a', 'cloth', 0, .785, 0); b.box(0, r * 2.15, 0, r * 1.8, r * .34, r * 1.8, '#e8d8b0', 'cloth'); b.box(0, r * 2.4, 0, r * 1.2, r * .2, r * 1.2, '#e84a5a', 'cloth', 0, .5, 0); b.box(0, r * 1.05, r * .84, r * .9, r * .8, .08, '#fff2d8', 'bone'); l.box(0, r * 1.05, r * .9, r * .34, r * .34, .04, '#ff4a6a', 'plain', 0, 0, .785); }
        else if (q.kind === 'lemon') { for (let k = 0; k < 9; k++) { const a = k / 8 * Math.PI; b.box(Math.cos(a) * r * 1.2, .2 + Math.sin(a) * r * 1.4, 0, .5 * r, .5 * r, r * .9, '#ffd21a', 'sand', 0, 0, a); l.box(Math.cos(a) * r * .7, .2 + Math.sin(a) * r * .84, r * .46, r * .14, r * .9, .06, '#fff6b0', 'plain', 0, 0, a - 1.57); } b.box(0, r * .6, 0, r * 2, r * .9, r * .7, '#ffea70', 'sand'); }
        else { b.box(0, r * .6, 0, r * 1.5, r * 1.2, r * 1.5, '#d89a50', 'wood'); b.box(0, r * 1.45, 0, r * 1.9, r * .6, r * 1.9, '#8a4a2a', 'sand'); b.box(0, r * 1.95, 0, r * 1.25, r * .5, r * 1.25, '#9a5630', 'sand', 0, .6, 0); for (let k = 0; k < 6; k++) l.box(Math.sin(k) * r * .6, r * 2.22, Math.cos(k * 2) * r * .5, .2, .1, .2, ['#8affea', '#ff7ad0', '#ffe06a'][k % 3], 'plain', 0, k, 0); }
        for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; b.box(Math.sin(a) * r * 1.5, .05, Math.cos(a) * r * 1.5, r * .8, .06, r * .8, '#fff4f8', 'cloth', 0, a + .785, 0); }
      });
    }
    function pot(b, l, x, y, z, s, c) {                  // a giant teapot
      b.box(x, y + 2.2 * s, z, 4.4 * s, 3.4 * s, 4.4 * s, c, 'plain'); b.box(x, y + 2.2 * s, z, 3.9 * s, 3.9 * s, 3.9 * s, c, 'plain', 0, .785, 0);
      b.box(x, y + .25 * s, z, 3.2 * s, .5 * s, 3.2 * s, GOLD, 'metal'); b.box(x, y + 4.4 * s, z, 2.6 * s, .6 * s, 2.6 * s, '#ffffff', 'plain'); b.box(x, y + 5.1 * s, z, .8 * s, .8 * s, .8 * s, GOLD, 'metal', 0, .785, 0);
      const d = x > 0 ? -1 : 1;
      for (let i = 0; i < 4; i++) b.box(x + d * (2.2 + i * .55) * s, y + (1.8 + i * .7) * s, z, .9 * s, 1 * s, .9 * s, c, 'plain', 0, 0, d * -.6);
      for (const [dx, dy, w, h] of [[2.9, 3.4, .5, 2], [2.5, 4.3, 1, .5], [2.5, 2.3, 1, .5]]) b.box(x - d * dx * s, y + dy * s, z, w * s, h * s, .6 * s, GOLD, 'metal');
      for (let i = -1; i <= 1; i++) { l.box(x + i * 1.3 * s, y + 2.4 * s, z + 2.23 * s, .7 * s, .7 * s, .06, '#ff8ab8', 'plain', 0, 0, .785); l.box(x + i * 1.3 * s, y + 2.4 * s, z + 2.28 * s, .26 * s, .26 * s, .06, '#fff2a8'); }
    }
    function clothSlice(b, l, i) {
      const tile = 4.25;
      for (let cx = 0; cx < 8; cx++) for (let cz = 0; cz < 5; cz++) {
        const x = -17 + tile * (cx + .5), z = -10 + 4 * (cz + .5), k = (cx % 2) + ((cz + i * 5) % 2);
        b.box(x, Y - .5, z, tile + .01, 1, 4.01, ['#ffffff', '#ffd0e0', '#ff9cc0'][k], 'cloth');
      }
      for (let j = 0; j < 9; j++) l.box((noise(i, j) - .5) * 30, Y + .03 + j * .001, -10 + noise(j, i) * 20, .12, .02, 1 + noise(i + j, 4) * 2.4, '#ffffff');
      for (const s of [-1, 1]) {
        for (let j = 0; j < 8; j++) { const z = -8.75 + j * 2.5; b.box(s * 17.4, Y + .5, z, .9, 1.6, 2.2, '#e8b870', 'sand', 0, 0, s * .08); b.box(s * 17.4, Y + 1.42, z, 1, .34, 2.3, '#fff0d8', 'snow'); for (let k = 0; k < 3; k++) b.box(s * 16.92, Y + .25 + k * .42, z + (k % 2) * .5 - .25, .06, .14, .14, '#b8844a'); }
        b.box(s * 33, Y - .6, 0, 30, 1.2, 20.02, '#fff0f6', 'cloth');
        for (let j = 0; j < 4; j++) b.box(s * (20 + j * 6), Y + .03, 0, 1.2, .05, 20, '#ffc0d6', 'cloth');
        const k = Math.floor(noise(i, s + 5) * 4), x = s * (23 + noise(i, s + 9) * 3), z = noise(i, s + 11) * 8 - 4;
        if (k === 0) pot(b, l, x, Y, z, 1.25, ['#8ac8e8', '#c8a0e8', '#a8e0b8'][i % 3]);
        else if (k === 1) for (let n = 0; n < 4; n++) { const xx = x + (n % 2 ? .4 : -.3), y = Y + .9 + n * 2.1; b.box(xx, y - .85, z, 5.2 - n * .2, .3, 5.2 - n * .2, '#ffffff', 'plain'); b.box(xx, y, z, 3 - n * .1, 1.6, 3 - n * .1, n % 2 ? '#ff9ab8' : '#9ad0f0', 'bone', 0, n * .5, 0); b.box(xx, y + .72, z, 3.3 - n * .1, .22, 3.3 - n * .1, GOLD, 'metal', 0, n * .5, 0); b.box(xx + s * 1.9, y, z, .8, .9, .34, '#ffffff', 'plain'); }
        else if (k === 2) { for (let n = 0; n < 3; n++) { const w = 7 - n * 1.9, y = Y + 1.2 + n * 2.6; b.box(x, y, z, w, 2.2, w, ['#f8c890', '#f4a0c0', '#c8a0e8'][n], 'sand'); b.box(x, y + 1.2, z, w + .5, .4, w + .5, '#fff8f0', 'snow'); for (let m = 0; m < 6; m++) b.box(x + Math.sin(m) * w * .52, y + .7 - (m % 3) * .3, z + Math.cos(m) * w * .52, .5, .9, .5, '#fff8f0', 'snow'); } b.box(x, Y + 9, z, 1.4, 1.4, 1.4, '#e8384a', 'plain', .6, .6, 0); l.box(x, Y + 10.1, z, .16, .9, .16, '#8ad85a'); }
        else { for (let n = 0; n < 7; n++) b.box(x + n * .12, Y + .35 + n * .66, z, 3.4, .5, 3.4, n % 2 ? '#c8854a' : '#fff0d8', 'sand', 0, n * .4, 0); }
      }
    }
    return event(S, {
      who: 'Nib', color: '#ff9ac8', title: 'SAUCER RUN', sub: 'Stand left or right to turn. Roll to hop the tea rivers!', go: 'PUSH OFF!', wait: 4.5,
      lines: ['Hop on the saucer! Stand left or right to turn it.', 'When a river of tea comes up, everybody ROLL at once to hop it!'],
      failWord: 'CRASH LANDING!', easier: 'Someone buttered less. We slide a little slower now.', winWord: 'TEA TIME!', winSub: 'Not a single chip in the china',
      build(root) {
        saucer = group(root);
        deckModel(saucer, (b, l) => {
          const n = 16;
          for (let i = 0; i < n; i++) { const x = -5 + 10 / n * (i + .5), half = Math.sqrt(Math.max(.2, 5.1 * 5.1 - x * x)); b.box(x, -.19 - (i % 2) * .004, 0, 10 / n + .01, .38, half * 2, '#ffffff', 'plain'); }
          for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; b.box(Math.sin(a) * 5.3, .06, Math.cos(a) * 5.3, 1.16, .42, .56, '#ffffff', 'plain', .3, a, 0); b.box(Math.sin(a) * 5.55, .26, Math.cos(a) * 5.55, 1.2, .12, .14, '#e8b84a', 'metal', .3, a, 0); }
          loop(b, 0, .006, 0, 4.1, 36, .24, '#4a78d8'); loop(b, 0, .007, 0, 3.55, 30, .09, '#4a78d8'); loop(b, 0, .009, 0, 1.45, 20, .12, '#7aa8f0');
          for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(Math.sin(a) * 3.82, .012, Math.cos(a) * 3.82, .34, .006, .34, i % 2 ? '#ff8ab8' : '#4a78d8', 'plain', 0, a + .785, 0); }
          for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.box(Math.sin(a) * .7, .014 + i * .0006, Math.cos(a) * .7, .5, .006, .9, '#ff9ac0', 'cloth', 0, a, 0); }
          b.box(0, .02, 0, .5, .012, .5, '#ffd66a', 'plain', 0, .785, 0);
          for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; b.box(Math.sin(a) * 3.9, -.75, Math.cos(a) * 3.9, 1.14, .8, .9, '#f4ecff', 'plain', -.5, a, 0); }
        });
        spoon = group(saucer, 0, .3, 5.2);
        model(spoon, (b, l) => { b.box(0, .1, 1.1, .34, .24, 2.4, '#d8dce8', 'metal', .3); b.box(0, -.5, 2.7, 1.5, .3, 1.7, '#e8ecf8', 'metal', .4); l.box(0, .5, -.1, .4, .4, .4, GOLD, 'plain', .785, .785, 0); });
        cloth = scroller(root, 20, 11, 50, clothSlice);
        things.forEach(q => thingViews.push(thing(root, q)));
        CUP.GAPS.forEach((D, k) => gapViews.push(model(root, (b, l) => {
          b.box(0, Y + .02, 0, 33.6, .06, 3.6, '#a8582a', 'sand');
          for (let i = 0; i < 26; i++) l.box(-16 + i * 1.28, Y + .07 + (i % 3) * .004, (noise(k, i) - .5) * 2.6, .8 + noise(i, k), .02, .2, i % 2 ? '#e8a860' : '#c87a3a');
          for (let i = 0; i < 24; i++) for (const s of [-1, 1]) b.box(-16.1 + i * 1.4, Y + .2 + noise(i, s) * .25, s * 2.1, 1.2, .5, .7, '#ffffff', 'plain', noise(k, i + s) - .5, noise(i, k + s) - .5, noise(s, i) - .5);
          for (const s of [-1, 1]) { b.box(s * 14.5, Y + 2, 2.6, .3, 4, .3, '#c8854a', 'wood'); l.box(s * 14.5, Y + 4.4, 2.6, 2, 1.4, .2, '#fff2a8'); for (let i = 0; i < 2; i++) for (const e of [-1, 1]) l.box(s * 14.5 + e * .34, Y + 4.7 - i * .55, 2.72, .8, .18, .06, '#ff4a7a', 'plain', 0, 0, e * -.6); }
        })));
        lane.forEach((q, k) => sprinkles.push(model(root, (b, l) => { for (let i = 0; i < 9; i++) l.box((noise(k, i) - .5) * 2.6, .08 + i * .002, (i - 4) * 1.3, .26, .1, .62, ['#8affea', '#ff5aa0', '#ffd23d', '#8a7aff'][i % 4], 'plain', 0, noise(i, k) * 3, 0); })));
        rollSign = group(root, 0, 2.7, -5.6);
        model(rollSign, (b, l) => { loop(l, 0, 0, 0, 1.25, 20, .24, '#fff2a8', 'plain', true, -.3, TAU - 1.1); for (const e of [-1, 1]) l.box(1.02 + e * .28, -.78, 0, .26, .72, .14, '#ff5aa0', 'plain', 0, 0, e * .7); });
        goalView = model(root, (b, l) => {                // a doily, a great pot pouring, and a cake waiting
          for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; b.box(Math.sin(a) * 9, Y + .05, Math.cos(a) * 9, 1.6, .1, 1.1, '#ffffff', 'cloth', 0, a, 0); }
          pot(b, l, -12, Y, -9, 1.7, '#8ac8e8'); pot(b, l, 12, Y, -9, 1.5, '#c8a0e8');
          for (let n = 0; n < 3; n++) { const w = 9 - n * 2.4; b.box(0, Y + 1.3 + n * 2.4, -13, w, 2.2, w * .7, ['#f8c890', '#f4a0c0', '#c8a0e8'][n], 'sand'); b.box(0, Y + 2.5 + n * 2.4, -13, w + .4, .34, w * .7 + .4, '#fff8f0', 'snow'); for (let m = -2; m <= 2; m++) { b.box(m * w * .2, Y + 3 + n * 2.4, -13 + w * .34, .16, .7, .16, '#8ac8e8'); l.box(m * w * .2, Y + 3.55 + n * 2.4, -13 + w * .34, .2, .3, .2, '#ffb02e'); } }
        });
      },
      host(dt) {
        const [lx] = lean(3.8, 3.8), helm = paddle() ? 9.5 : 6.8;
        S[3] = clamp(S[3] + lx * helm * dt, -CUP.HALF, CUP.HALF);
        const was = S[2], v = speed();
        S[2] = Math.min(END, S[2] + v * dt);
        const d = S[2];
        if (CUP.CP.some(c => c > 0 && was < c && d >= c)) S[4] = 0;
        if (S[9] > 0 && (S[9] += dt) > 1.15) S[9] = 0;
        const bump = side => { S[4]++; S[5]++; S[12] = side; };
        for (let k = S[6]; k < things.length; k++) {
          const q = things[k];
          if (q.D - d > 5) break;
          if (d - q.D > 3.5) continue;
          if (S[9] === 0 && Math.abs(q.x - S[3]) < (S[1] >= 2 ? q.r * .5 : q.r) + 4.7) { bump(q.x > S[3] ? 1 : -1); S[6] = k + 1; break; }
        }
        // tea rivers: enough goblins rolling in the window makes the saucer leap
        const G = gapAt(), ahead = G - d, wide = paddle() || S[1] >= 2 ? 1.3 : 1;
        if (ahead < v * .65 * wide && ahead > -v * .25 && S[9] === 0) {
          const seats = alive().map(q => String(q.peer)).sort();    // one bit per goblin who has rolled
          for (const q of alive()) if (q.dodge) { const bit = 2 ** seats.indexOf(String(q.peer)); if (!(Math.floor(S[8] / bit) % 2)) S[8] += bit; }
          if (rolled() >= need()) { S[9] = .001; S[10]++; S[7]++; S[8] = 0; }
        }
        if (d > gapAt() + v * .25) { S[7]++; S[8] = 0; S[11]++; bump(0); }
        if (S[4] >= 3 && S[1] >= 4) S[4] = 0;             // after four crashes the china stops breaking
        if (S[4] >= 3) {
          const c = [...CUP.CP].reverse().find(q => q <= d) ?? 0;
          S[1]++; S[2] = c; S[3] = 0; S[4] = 0; S[8] = 0; S[9] = 0;
          S[6] = things.findIndex(q => q.D > c + 8); if (S[6] < 0) S[6] = things.length;
          S[7] = CUP.GAPS.filter(q => q <= c + 2).length;
        }
        if (S[2] >= END && !S[13]) S[13] = .01;
      },
      react(P) {
        if (S[11] > P[11]) { ctx.floatText(0, 2.6, 0, 'SPLOSH! ROLL TOGETHER!', '#ffb870'); puff(0, 0, -2, ['#a8582a', '#e8a860', '#fff2d8'], 70, 8, 8, .26); }
        if (S[5] > P[5]) { ctx.shake(.55); thud(); tone(1400, 500, .2, 'triangle', .1); puff(S[12] * 4.6, .4, -1, [WHITE, '#ffd8e8', '#e8b84a'], 34, 7, 5, .22); if (S[4] < 3 && S[11] === P[11]) ctx.floatText(S[12] * 3, 2.4, 0, S[4] === 2 ? 'ONE MORE CHIP!' : 'CLINK!', RED); }
        if (S[10] > P[10]) { whoosh(); chime(784, .1); ctx.floatText(0, 3, 0, 'WHEEE!', GOLD); puff(0, -.6, 3, [WHITE, '#ffd8e8'], 30, 6, 2, .18); }
        const G = gapAt(), t = (G - S[2]) / speed();
        for (const at_ of [2.1, 1.4, .7]) if ((G - P[2]) / speed() > at_ && t <= at_) { beep(at_ < 1 ? 990 : 660); if (at_ === 2.1) ctx.callout('TEA RIVER! GET READY'); if (at_ < 1) ctx.callout('ROLL!'); }
      },
      view(dt, t) {
        const go = S[0] === 1 && S[2] < END ? 1 : 0;
        vd = Math.abs(S[2] - vd) > 10 ? S[2] : damp(vd + speed() * dt * go, S[2], 6, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 10, dt);
        const hop = S[9] > 0 ? Math.sin(Math.min(1, S[9] / 1.15) * Math.PI) * 2.6 : 0;
        cloth(vd, -vx, -hop);
        const place = (o, D, x, far, back) => { const z = -(D - vd); o.visible = z > -far && z < back; if (o.visible) o.position.set(x - vx, (o === goalView ? 0 : 0) - hop, z); };
        things.forEach((q, k) => { place(thingViews[k], q.D, q.x, 110, 16); thingViews[k].position.y += Y; });
        CUP.GAPS.forEach((D, k) => place(gapViews[k], D, 0, 120, 24));
        lane.forEach((q, k) => { place(sprinkles[k], q.D, q.x, 90, 6); sprinkles[k].position.y += Y; });
        place(goalView, END + 1, 0, 150, 40);
        const ahead = gapAt() - S[2];
        rollSign.visible = S[0] === 1 && S[9] === 0 && ahead < speed() * 2.2 && ahead > -2;
        rollSign.scale.setScalar(ahead < speed() * .7 ? 1.25 + Math.sin(t * 18) * .12 : .8); rollSign.rotation.z = -t * 5;
        saucer.rotation.z = -lean(3.8, 3.8)[0] * .02; saucer.position.y = Math.sin(t * 11) * .012 * go;
        spoon.visible = paddle(); spoon.rotation.y = lean(3.8, 3.8)[0] * .5;
        dust += dt * go;
        if (dust > .09) { dust = 0; puff((Math.random() - .5) * 7, -1.2 - hop, 5.2, [WHITE, '#ffd8e8'], 2, 1.5, 1.5, .2, .5, 2); }
      },
      hud() { const ahead = gapAt() - S[2]; return ahead < speed() * 2.2 && ahead > 0 ? `ROLL over the tea! (${rolled()}/${need()})` : `Lean to turn - ${Math.round(S[2] / END * 100)}%${S[4] ? '  chips ' + S[4] + '/3' : ''}`; },
      target() { const q = lane.find(q => q.D > S[2] - 3); return q && q.D - S[2] < 45 ? { x: q.x - S[3], y: 0, z: -(q.D - S[2]) } : { x: 0, y: 0, z: -12 }; },
      centre: () => ({ x: 0, y: 0, z: -7 }),
      camera: () => view(0, 0, -3.2, 14.8, .84, .28)
    });
  }
  DEFS.teacup_slide = { name: 'Saucer Run', hint: 'Lean to turn the saucer and Roll together over tea rivers', items: ['great_paddle'], seconds: 90, stage: cupStage, make: cupMake };

  /* ================= 5. seesaw_ferry: two tipping planks over a river of fire ================= */
  // z0..z1 is the plank, pivot the axle. Positive slope drops the south end.
  const PLANK = [{ z0: 4, z1: 24, pivot: 14 }, { z0: -24, z1: -4, pivot: -13 }];
  const SEE = { SEG: 8, W: 4.6, FAR: -24.3, STEEP: .16 };
  const BOULDERS = [[-4.4, 27.5], [4.4, 27.5], [-4.6, -1], [4.6, -1], [4.6, 2.2]], PIE = [-3.6, 31.5];
  function seesawStage() {
    const pieces = [
      { k: 'block', x: 0, z: 29, w: 13, d: 10, y0: -17, y1: 0, top: true },
      { k: 'block', x: 0, z: 0, w: 13, d: 8, y0: -17, y1: 0, top: true },
      { k: 'block', x: 0, z: -29, w: 13, d: 10, y0: -17, y1: 0, top: true }
    ];
    PLANK.forEach((p, i) => { const len = (p.z1 - p.z0) / SEE.SEG; for (let k = 0; k < SEE.SEG; k++) pieces.push(deck('plank' + i + '_' + k, 0, 0, p.z0 + len * (k + .5), SEE.W, len, { dynamic: true, thick: .5 })); });
    return stageMap({
      name: 'The Seesaw Crossing', line: 'Everything weighs something. Especially goblins.', floorY: -15, start: [0, 0, 29.5], checkpoints: [[0, 0, 29.5], [0, 0, 0], [0, 0, -29]],
      sky: ['#3a1c52', '#ff9a5a'], fog: [44, 130], sun: '#ffd08a', light: [1, .74, .6], abyss: 'lava', colors: ['#3a0c10', '#e8501a', '#ffd23a'], air: ['#ffb04a', '#ff6a2a'],
      palette: { top: '#d8a070', side: '#a85a44', under: '#5a2a28', trim: '#f0c890', pattern: 'stone' }, pieces, marks: { far: [0, 0, -29] },
      art(a) {
        for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {   // canyon walls, stepped back from the crossing
          const z = -48 + i * 8 + a.rr(-1.5, 1.5), x = s * (21 + a.rr(0, 4)), h = a.rr(4, 11);
          a.box(x, -14 + (h + 8) / 2, z, 7, h + 8, 8.4, a.pick(['#d0705c', '#bc6256', '#de7e60']), 'stone');
          a.box(x - s * .3, h - 6 + .3, z, 7.4, .6, 8.6, '#ffb47a', 'sand').box(x - s * 2.4, -10, z + a.rr(-2, 2), 2.6, 9, 3, '#a85050', 'crack').box(x - s * 3.6, -5 - a.rr(0, 2), z + a.rr(-2.5, 2.5), .5, .4, 3.4, '#f09868', 'sand');
          a.far(s * (34 + a.rr(0, 6)), -6, z, 10, 22 + a.rr(0, 12), 9, '#6a3044', 'stone');
          if (i % 4 === 1) {                             // a lava fall with its spout and splash
            for (let k = 0; k < 6; k++) a.glow(x - s * (3.55 + (k % 2) * .08), -9.3, z - 1.25 + k * .5, .2, 10.6 + (k % 3) * .3, .46, ['#e8501a', '#ff8a1a', '#ffc23a'][k % 3]);
            a.box(x - s * 3.5, -3.6, z, .9, .9, 3.8, '#8a3e3c', 'stone');
            for (let k = 0; k < 7; k++) a.glow(x - s * (4 + (k % 3) * .5), -14.4 + (k % 2) * .25, z - 1.8 + k * .6, .7, .5, .6, k % 2 ? '#ffd23a' : '#ff8a1a');
            a.sparkle(x - s * 4, -13.5, z, 1.4, ['#ffd23a', '#ff6a2a'], 2.5, 2);
          }
          if (i % 3 === 0) { const y = h - 5.6; a.box(x - s * 2, y + 1, z, .4, 2.4, .4, '#e8d8b8', 'bone').box(x - s * 2, y + 2.6, z, 1.3, 1, 1.1, '#f4e8cc', 'bone'); a.glow(x - s * 2.6, y + 2.7, z - .26, .12, .3, .28, '#ff8a2a').glow(x - s * 2.6, y + 2.7, z + .26, .12, .3, .28, '#ff8a2a'); }
        }
        for (let i = 0; i < 9; i++) { const x = -60 + i * 15 + a.rr(-4, 4), h = a.rr(18, 34); a.far(x, -14 + h / 2, -96 - a.rr(0, 20), a.rr(8, 14), h, 7, '#5a2848', 'stone'); }
        for (const x of [-5.6, 5.6]) for (const z of [33, -33]) { a.box(x, 1.3, z, .5, 2.6, .5, '#6a3a30', 'wood').box(x, 2.8, z, 1, .4, 1, '#8a5a3a', 'metal'); a.fire(x, 3, z, ['#ff8a2a', '#ffd23a'], 1.3); }
        a.box(0, 3.4, -33.4, 8, .5, .4, '#6a3a30', 'wood'); for (let i = -3; i <= 3; i++) a.box(i, 2.7, -33.4, .7, 1, .12, i % 2 ? '#ffd66a' : '#e85a3a', 'cloth');
        for (const x of [-4, 4]) a.box(x, 1.7, -33.4, .34, 3.4, .34, '#6a3a30', 'wood');
      }
    });
  }
  function seesawMake(params, stage, R) {
    const S = new Array(24).fill(0);
    BOULDERS.forEach(([x, z], i) => { S[4 + i * 3] = x; S[5 + i * 3] = z; });
    S[19] = PIE[0]; S[20] = PIE[1];
    const loads = [0, 1, 2, 3, 4].map(i => 4 + i * 3).concat(19), PIE_AT = 19;
    const planks = [], stones = [], lamps = [], spots = [];
    let pieView, seen = [null, null], hopT = 0;
    const L = ctx.layers, boots = () => !!ctx.has?.('galoshes');
    const gentle = () => boots() || S[1] >= 2;
    const plankAt = (x, z) => Math.abs(x) <= SEE.W / 2 + .4 ? PLANK.findIndex(p => z > p.z0 && z < p.z1) : -1;
    const topAt = (x, z) => { const i = plankAt(x, z); return i < 0 ? 0 : -S[2 + i] * (z - PLANK[i].pivot); };
    const level = i => Math.abs(S[2 + i] * (PLANK[i].pivot - PLANK[i].z0)) <= .42;   // is the far end walkable?
    const carried = peer => loads.find(j => S[j + 2] === hash(peer));
    const resting = (i, half) => loads.filter(j => !S[j + 2] && plankAt(S[j], S[j + 1]) === i && (S[j + 1] - PLANK[i].pivot) * half > 0).length;

    return event(S, {
      who: 'Nib', color: '#ff9a4a', title: 'THE SEESAW CROSSING', sub: 'Carry boulders to weigh down the near end', go: 'MIND THE LAVA!', wait: 4.5,
      lines: ['The planks tip! Attack beside a boulder to lift it, attack again to drop it.', 'Stack weight on the near end, then cross. Bring the golden pie!'],
      failWord: 'OFF INTO THE FIRE!', easier: 'The planks settle down a bit. Heavier wood, gentler tipping.', winWord: 'PIE DELIVERED!', winSub: 'Still warm. Suspiciously warm.',
      build(root) {
        PLANK.forEach((p, i) => {
          const g = group(root, 0, 0, p.pivot), a = p.z0 - p.pivot, b_ = p.z1 - p.pivot, len = p.z1 - p.z0;
          deckModel(g, (b, l) => {
            for (let k = 0; k < 16; k++) { const z = a + len * (k + .5) / 16; b.box(0, -.22 - (k % 2) * .006, z, SEE.W, .4, len / 16 - .04, k % 2 ? '#b87a44' : '#a86a3a', 'wood'); }
            for (const s of [-1, 1]) { b.box(s * 2.36, -.16, (a + b_) / 2, .22, .5, len - .2, '#6a3a26', 'wood'); for (let k = 0; k <= 8; k++) b.box(s * 2.36, .12, a + .25 + (len - .5) * k / 8, .34, .12, .34, '#8a8a98', 'metal'); }
            for (const z of [a + .2, 0, b_ - .2]) b.box(0, -.2, z, SEE.W + .3, .46, .36, '#5a5a6a', 'metal');
            for (const z of [a + 1.6, b_ - 1.6]) { b.box(-1.5, .006, z, .9, .014, .9, '#8a4a2a', 'rune', 0, .785, 0); b.box(1.5, .006, z, .9, .014, .9, '#8a4a2a', 'rune', 0, .785, 0); }
          });
          planks.push(g);
          model(root, (b, l) => {                        // the axle pillar rising out of the lava, and the stop under the near end
            for (let k = 0; k < 7; k++) b.box(0, -2 - k * 2.1, p.pivot, 2.2 + k * .34, 2.12, 1.8 + k * .3, k % 2 ? '#8a4a40' : '#7a3e3a', 'stone', 0, k * .2, 0);
            b.box(0, -.95, p.pivot, 5.6, .5, .5, '#8a8a98', 'metal'); for (const s of [-1, 1]) { b.box(s * 2.9, -.95, p.pivot, .5, .9, .9, '#c8a050', 'metal'); l.box(s * 3.17, -.95, p.pivot, .06, .3, .3, '#ffd66a', 'plain', .785); }
            b.box(0, -1.2, p.z1 - .5, 3.6, .55, .8, boots() ? '#ffd23d' : '#9a6a58', 'stone');
            for (const s of [-1, 1]) b.box(s * 1.6, -2.3, p.z1 - .1, .5, 2, .5, '#6a3a30', 'wood', -.3);
          });
          const lamp = group(root, 3.3, 0, p.z0 - .5);
          model(lamp, b => { b.box(0, .9, 0, .24, 1.8, .24, '#6a3a30', 'wood'); b.box(0, 1.9, 0, .6, .14, .6, '#8a8a98', 'metal'); });
          const ok = model(lamp, (b, l) => l.box(0, 2.25, 0, .5, .56, .5, '#5aff7a')), no = model(lamp, (b, l) => { l.box(0, 2.25, 0, .5, .56, .5, '#ff4a4a'); });
          lamps.push({ ok, no });
          const spot = marker(root, '#ffe27a', 1.15, 16); spot.position.set(0, .1, p.z1 - 1.3); spots.push(spot);
        });
        BOULDERS.forEach((q, i) => stones.push(model(root, (b, l) => {
          const c = ['#9a8a9a', '#8a94a0', '#a89088', '#8a9a88', '#9c8ca8'][i];
          b.box(0, .55, 0, 1.15, 1.0, 1.05, c, 'stone', 0, i, 0); b.box(0, .58, 0, .95, 1.2, .9, shade(c, 1.12), 'stone', 0, i + .785, 0); b.box(0, 1.18, 0, .62, .24, .6, shade(c, 1.25), 'crack', 0, i * 2, 0);
          for (const e of [-1, 1]) { l.box(e * .24, .72, .6, .22, .06, .04, '#2a1a2a', 'plain', 0, 0, e * -.12); }
          l.box(0, .45, .6, .2, .05, .04, '#2a1a2a'); b.box(.3, 1.22, -.1, .22, .18, .22, '#8ab04a', 'leaf');
        })));
        pieView = model(root, (b, l) => {
          b.box(0, .14, 0, 1.3, .14, 1.3, '#d8a83a', 'metal', 0, .4, 0); b.box(0, .36, 0, 1.16, .34, 1.16, '#e89a3a', 'sand'); b.box(0, .36, 0, 1.16, .33, 1.16, '#e89a3a', 'sand', 0, .785, 0);
          b.box(0, .6, 0, .98, .16, .98, '#ffd66a', 'sand', 0, .39, 0); for (let k = -1; k <= 1; k++) { b.box(k * .3, .7, 0, .12, .08, .92, '#c87a2a', 'wood'); b.box(0, .72, k * .3, .92, .08, .12, '#c87a2a', 'wood'); }
          l.box(0, .92, 0, .24, .24, .24, '#ff4a6a', 'plain', .6, .7, 0); for (let k = 0; k < 6; k++) l.box(Math.sin(k) * .7, .9 + (k % 3) * .2, Math.cos(k) * .7, .07, .07, .07, '#fff2a8');
        });
        const sign = (z, n) => model(root, (b, l) => { b.box(-4.9, .8, z, .22, 1.6, .22, '#6a3a30', 'wood'); b.box(-4.9, 1.75, z, 2, 1, .18, '#c89458', 'wood'); for (let k = 0; k < n; k++) l.box(-4.9 - (n - 1) * .25 + k * .5, 1.75, z + .12, .36, .36, .04, '#3a2a3a', 'plain', 0, 0, .785); });
        sign(24.6, 2); sign(-3.4, 3);
      },
      host(dt, hits, clock) {
        const party = crew(), k = gentle() ? .0085 : .0112;
        if (clock > 200 && S[22] >= 0) S[22] = -1;           // after a long struggle the planks get wedged level
        // lifting and dropping
        for (const h of hits) {
          const j = carried(h.peer);
          if (j !== undefined) { S[j] = h.x; S[j + 1] = h.z; S[j + 2] = 0; continue; }
          let best = null, bd = 2.1;
          for (const q of loads) { const d = Math.hypot(S[q] - h.x, S[q + 1] - h.z); if (!S[q + 2] && d < bd && Math.abs(topAt(S[q], S[q + 1]) - h.y) < 1.2) { best = q; bd = d; } }
          if (best !== null) S[best + 2] = hash(h.peer);
        }
        for (const j of loads) {
          if (!S[j + 2]) continue;
          const q = party.find(p => hash(p.peer) === S[j + 2]);
          if (!q || !q.alive) S[j + 2] = 0; else { S[j] = q.x; S[j + 1] = q.z; }
        }
        // weigh each plank
        PLANK.forEach((p, i) => {
          let torque = 0, riders = 0;
          for (const q of party) if (q.alive && plankAt(q.x, q.z) === i) { torque += q.z - p.pivot; riders++; }
          for (const j of loads) if (plankAt(S[j], S[j + 1]) === i) torque += S[j + 1] - p.pivot;
          const want = S[22] < 0 ? 0 : clamp(torque * k, -SEE.STEEP, .4 / Math.max(p.z1 - p.pivot, p.pivot - p.z0)), d = want - S[2 + i];    // loading the near end never lifts the far end out of reach
          S[2 + i] += clamp(d, -.11 * dt, .11 * dt);
          // weight left on the far half of an empty plank rolls back to the middle, so nothing gets stuck
          if (!riders) for (const j of loads) if (!S[j + 2] && plankAt(S[j], S[j + 1]) === i && S[j + 1] < p.pivot - .2) S[j + 1] = Math.min(p.pivot - .2, S[j + 1] + 1.8 * dt);
        });
        // tipped right over for too long: whatever lies on the low end slides into the lava
        const steep = [0, 1].find(i => S[2 + i] <= -SEE.STEEP + .004 && resting(i, -1));
        if (S[22] >= 0) S[22] = steep !== undefined && !gentle() ? S[22] + dt : 0;
        if (S[22] > 2.2) {
          for (const j of loads) if (!S[j + 2] && plankAt(S[j], S[j + 1]) === steep && S[j + 1] < PLANK[steep].pivot) {
            const home = j === PIE_AT ? (steep ? [3.6, 0] : PIE) : BOULDERS[(j - 4) / 3];
            S[j] = home[0]; S[j + 1] = home[1];
          }
          S[22] = 0; S[1]++;
        }
        if (!S[21] && S[20] < SEE.FAR && alive().every(q => q.z < SEE.FAR + .5) && !S[23]) S[23] = .01;
      },
      react(P) {
        for (const j of loads) {
          if (S[j + 2] && !P[j + 2]) { beep(440); tone(300, 520, .12, 'square', .08); puff(S[j], topAt(S[j], S[j + 1]) + 1, S[j + 1], ['#e8d8c8', '#c8a890'], 10, 2, 2); }
          if (!S[j + 2] && P[j + 2]) { thud(); puff(S[j], topAt(S[j], S[j + 1]) + .2, S[j + 1], ['#e8d8c8', '#c8a890', '#8a6a5a'], 18, 3, 2); ctx.shake(.15); }
        }
        PLANK.forEach((p, i) => {
          const was = Math.abs(P[2 + i] * (p.pivot - p.z0)) <= .42;
          if (level(i) && !was) { chime(659, .08); ctx.floatText(0, 2.4, p.z0 + .5, 'LEVEL!', GREEN); }
          if (Math.abs(P[2 + i]) < .09 && Math.abs(S[2 + i]) >= .09) tone(90, 60, .5, 'sawtooth', .09);
        });
        const me = ctx.me;
        PLANK.forEach((p, i) => {                        // stuck at a low far end: say what to do
          if (me && me.z > p.z0 && me.z < p.z0 + 3 && plankAt(me.x, me.z) === i && !level(i) && S[2 + i] < 0 && hopT <= 0) { ctx.toast(head() > 1 ? 'Too heavy! Cross one at a time, or leave a friend behind as weight.' : 'Too heavy at this end! Stack more weight on the other end.'); hopT = 240; }
        });
        hopT--;
        if (S[22] < 0 && !(P[22] < 0)) { ctx.say('Nib', 'I wedged the planks flat with spoons. Walk across, quickly!', GOLD); ctx.callout('PLANKS WEDGED'); chime(523); }
        if (S[22] > 0 && !(P[22] > 0)) { ctx.callout('TOO STEEP! IT IS SLIDING!'); beep(330); }
        if (!P[21] && S[21]) ctx.say('Nib', 'Careful! You and the pie weigh double. Stack more boulders first.', GOLD);
      },
      view(dt, t) {
        PLANK.forEach((p, i) => {
          const s = seen[i] === null || Math.abs(S[2 + i] - seen[i]) > .08 ? S[2 + i] : damp(seen[i], S[2 + i], 14, dt);
          planks[i].rotation.x = Math.atan(s);
          if (seen[i] === null || Math.abs(s - seen[i]) > .0004) {
            seen[i] = s;
            const len = (p.z1 - p.z0) / SEE.SEG;
            for (let k = 0; k < SEE.SEG; k++) L?.set('plank' + i + '_' + k, { y: -s * (p.z0 + len * (k + .5) - p.pivot) });
          } else seen[i] = s;
          lamps[i].ok.visible = level(i); lamps[i].no.visible = !level(i);
          spots[i].position.y = -S[2 + i] * (p.z1 - 1.3 - p.pivot) + .1; spots[i].visible = S[0] < 2 && resting(i, 1) < (i ? 2 : 1);
          spots[i].rotation.y = t;
        });
        const party = crew();
        loads.forEach((j, n) => {
          const view_ = j === PIE_AT ? pieView : stones[n], q = S[j + 2] ? party.find(p => hash(p.peer) === S[j + 2]) : null;
          if (q) { view_.position.set(q.x, q.y + 1.55 + Math.sin(t * 8) * .05, q.z); view_.scale.setScalar(.72); }
          else { view_.position.set(S[j], topAt(S[j], S[j + 1]), S[j + 1]); view_.scale.setScalar(1); }
          if (j === PIE_AT) view_.rotation.y = t * .8;
        });
        if (S[22] > 0) ctx.shake?.(.04);
      },
      hud() {
        const me = ctx.me, i = me && me.z < 3 ? 1 : 0;
        return `Counterweight ${resting(i, 1)}/${i ? 2 : 1}${S[21] ? ' (+1 with pie)' : ''} - ${level(i) ? 'far end level' : 'far end tipped'}`;
      },
      target() {
        const me = ctx.me;
        if (!me) return null;
        const i = me.z < 3 ? 1 : 0, p = PLANK[i], mine = loads.find(j => S[j + 2] === hash(crew()[0]?.peer));
        const loadSpot = { x: 0, y: -S[2 + i] * (p.z1 - 1.3 - p.pivot), z: p.z1 - 1.3 };
        if (mine === PIE_AT) return { x: 0, y: 0, z: -29 };
        if (mine !== undefined) return loadSpot;
        const need = (i ? 2 : 1) + (S[21] || plankAt(S[19], S[20]) === i || (S[20] > p.z1) ? 1 : 0);
        if (me.z > SEE.FAR && resting(i, 1) < need) {
          const side = loads.filter(j => j !== PIE_AT && !S[j + 2] && plankAt(S[j], S[j + 1]) < 0 && (i ? S[j + 1] > -5 && S[j + 1] < 5 : S[j + 1] > 20)).sort((a, b) => Math.hypot(S[a] - me.x, S[a + 1] - me.z) - Math.hypot(S[b] - me.x, S[b + 1] - me.z))[0];
          if (side !== undefined) return { x: S[side], y: 0, z: S[side + 1] };
        }
        if (S[20] > SEE.FAR && !S[21]) return { x: S[19], y: topAt(S[19], S[20]), z: S[20] };
        return { x: 0, y: 0, z: -29 };
      },
      centre: () => ({ x: 0, y: 0, z: -29 }),
      camera: () => view(0, ctx.me?.y ?? 0, (ctx.me?.z ?? 20) - 2.5, 14, .86, .5)
    });
  }
  DEFS.seesaw_ferry = { name: 'The Seesaw Crossing', hint: 'Attack to lift boulders. Weigh down the near end, then cross', items: ['galoshes'], seconds: 130, stage: seesawStage, make: seesawMake };

  /* ================= 6. leaky_barge: plug, bail and stay afloat across the moon lake ================= */
  const BARGE = { END: 260, CP: [0, 90, 175], WATER: -3.2 };
  const LEAKS = [[-2, -4], [1.6, -3.2], [-.4, -1.4], [2.2, .6], [-2.4, 1.4], [.8, 2.2], [-1.4, 4.2], [2, 4.4]];
  const PAILS = [[-3.45, -.3], [3.45, -.3]];
  function bargeStage() {
    return stageMap({
      name: 'Leaky Barge', line: 'She floats. Mostly.', floorY: BARGE.WATER, start: [0, 0, 1],
      sky: ['#0c1240', '#5a68b8'], fog: [44, 128], sun: '#dff0ff', light: [.68, .72, .95], abyss: 'dark', colors: ['#10305c', '#1c4c80', '#c8ecff'], air: ['#c8ecff', '#fff2a8'],
      pieces: [deck('barge', 0, 0, 0, 8, 12)],
      art(a) {
        for (let i = 0; i < 16; i++) {                   // the far shore: pine hills with village windows
          const x = -105 + i * 14 + a.rr(-4, 4), z = -118 - a.rr(0, 20), h = a.rr(9, 20), w = a.rr(12, 20);
          a.far(x, -3 + h * .25, z, w, h * .5, 8, '#1c2450', 'leaf').far(x, -3 + h * .62, z + .4, w * .66, h * .3, 7, '#232c5e', 'leaf').far(x, -3 + h * .86, z + .8, w * .34, h * .2, 6, '#2a346a', 'leaf');
          for (let k = 0; k < 5; k++) a.glow(x + a.rr(-w / 3, w / 3), -2 + a.rr(.5, h * .4), z + 4.2, .5, .6, .1, '#ffd27a');
        }
        a.glow(26, 30, -150, 10, 14, 1, '#f4faff').glow(26, 30, -149.8, 14, 10, 1, '#f4faff').glow(26, 30, -149.6, 12, 12, 1, '#f4faff').glow(29, 32, -149, 3, 3, 1, '#cfe0f4').glow(23, 27, -149, 4, 2, 1, '#cfe0f4');
        for (let i = 0; i < 6; i++) a.sparkle(-20 + i * 8, .5, -12 + (i % 2) * 10, 4, ['#fff2a8', '#c8ffa8'], .8, .1);
      }
    });
  }
  function bargeMake(params, stage, R) {
    const { R: rand } = seeded(R), END = BARGE.END, W = BARGE.WATER;
    const order = [0, 1, 2, 3, 4, 5, 6, 7];
    for (let i = 7; i > 0; i--) { const j = rand() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
    const S = new Array(21).fill(0);
    const spouts = [], patches = [], pails = [], slosh = [0, 0];
    let barge, flood, lake, wave, otter, goalView, vd = 0, vw = 0;

    const otters = () => !!ctx.has?.('otter_conch');
    const open = () => LEAKS.map((q, i) => i).filter(i => S[8 + i] > 0);
    const plugged = i => near(LEAKS[i][0], LEAKS[i][1], 1).length > 0;

    function lakeSlice(b, l, i) {
      for (const s of [-1, 1]) {
        const k = i * 2 + (s > 0 ? 1 : 0), x = s * (12 + noise(k, 1) * 5), z = noise(k, 2) * 12 - 6;
        if (noise(k, 3) > .45) {                         // a willow islet with a paper lantern
          b.box(x + s * 3, W + .2, z, 5.6, .9, 5, '#4a6a4a', 'leaf'); b.box(x + s * 3, W - .3, z, 6.4, .7, 5.8, '#4a4a68', 'stone');
          b.box(x + s * 3.6, W + 2.4, z, .8, 3.8, .8, '#5a4048', 'bark', 0, 0, s * .1);
          for (let j = 0; j < 4; j++) b.box(x + s * 3.4, W + 4.3 + j * .5, z, 4.2 - j * .9, .6, 4.2 - j * .9, ['#3a8a7a', '#48a088', '#56b498', '#68c8a8'][j], 'leaf', 0, j + k, 0);
          for (let j = 0; j < 10; j++) { const a = j / 10 * TAU; b.box(x + s * 3.4 + Math.sin(a) * 1.9, W + 3.1 - noise(k, j) * .8, z + Math.cos(a) * 1.9, .2, 1.6 + noise(j, k), .2, '#48a088', 'leaf'); }
          b.box(x + s * 1, W + 1.5, z + 1.8, .16, 1.9, .16, '#3a2a30', 'wood'); l.box(x + s * 1, W + 2.7, z + 1.8, .66, .8, .66, '#ffb85a'); b.box(x + s * 1, W + 3.18, z + 1.8, .8, .18, .8, '#8a3a3a', 'roof');
        }
        for (let j = 0; j < 4; j++) {                     // lily pads and blooms
          const px = s * (7.5 + noise(k, j + 6) * 14), pz = noise(j, k + 7) * 14 - 7, r = .7 + noise(k, j + 8) * .8;
          b.box(px, W + .06 + j * .004, pz, r * 1.5, .1, r * 1.1, '#3a8a58', 'leaf', 0, noise(j, k) * 3, 0); b.box(px, W + .07 + j * .004, pz, r * 1.05, .1, r * 1.45, '#46a066', 'leaf', 0, noise(j, k) * 3, 0);
          if (j % 2) { for (let m = 0; m < 4; m++) l.box(px, W + .3, pz, .7, .18, .24, '#ffa8d8', 'plain', 0, m * .785, 0); l.box(px, W + .46, pz, .24, .2, .24, '#fff2a8'); }
        }
        for (let j = 0; j < 9; j++) { const px = s * (20 + noise(k, j + 20) * 7), pz = noise(j, k + 21) * 14 - 7; b.box(px, W + .8, pz, .12, 1.8 + noise(k, j), .12, '#5a8a6a', 'leaf'); b.box(px, W + 1.8 + noise(k, j) * .5, pz, .26, .6, .26, '#6a4a3a', 'fur'); }
      }
      for (let j = 0; j < 15; j++) { const x = (noise(i, j + 30) - .5) * 34, z = -7 + noise(j, i + 31) * 14; l.box(x, W + .03 + j * .002, z, .1, .02, .6 + noise(i + j, 32) * 1.6, j % 3 ? '#3a78b0' : '#cfeeff'); }
      if (noise(i, 40) > .3) { const x = (noise(i, 41) > .5 ? 1 : -1) * (6.4 + noise(i, 42) * 2), z = noise(i, 43) * 8 - 4; b.box(x, W + .12, z, .8, .14, .8, '#8a5a3a', 'wood'); l.box(x, W + .5, z, .44, .56, .44, '#ffd27a'); b.box(x, W + .84, z, .56, .12, .56, '#c84a4a', 'roof'); }
    }

    return event(S, {
      who: 'Nib', color: '#8ac8ff', title: 'LEAKY BARGE', sub: 'Stand on leaks. Attack by a bucket to bail', go: 'SHOVE OFF!', wait: 4.5,
      lines: ['Water is coming in! Stand on a leak to plug it until it is patched.', 'Attack next to a bucket to throw water back out. Keep her afloat!'],
      failWord: 'SHE SANK!', easier: 'Somebody found better corks. The leaks are slower now.', winWord: 'MADE IT!', winSub: 'Only slightly soggy',
      build(root) {
        barge = group(root);
        deckModel(barge, (b, l) => {
          for (let i = 0; i < 11; i++) { const x = -3.73 + i * .745; b.box(x, -.16 - (i % 3) * .003, 0, .72, .32, 12, ['#9a6c48', '#8a5c3c', '#a47650'][i % 3], 'wood'); }
          for (const z of [-4.8, -1.6, 1.6, 4.8]) { b.box(0, .005, z, 8, .01, .12, '#5a3c2c', 'wood'); for (let i = 0; i < 6; i++) b.box(-3 + i * 1.2, .013, z, .1, .01, .1, '#c8c8d8', 'metal'); }
          for (const s of [-1, 1]) {
            b.box(s * 4.2, .06, 0, .44, .56, 12.6, '#5a3a2c', 'wood'); b.box(s * 4.2, .4, 0, .56, .14, 12.7, '#c89a68', 'wood');
            b.box(s * 4.2, -1, 0, .7, 1.7, 12.8, '#6a4434', 'wood'); b.box(s * 3.9, -2.4, 0, .7, 1.4, 12, '#54362c', 'wood');
            for (let z = -5; z <= 5; z += 2.5) b.box(s * 4.58, -.7, z, .1, 2.2, .24, '#8a8a98', 'metal');
            for (const z of [-6.15, 6.15]) { b.box(s * 4.2, .9, z, .34, 1.4, .34, '#5a3a2c', 'wood'); l.box(s * 4.2, 1.85, z, .44, .5, .44, '#ffc86a'); b.box(s * 4.2, 2.2, z, .6, .2, .6, '#8a3a3a', 'roof'); }
          }
          for (const s of [-1, 1]) {
            b.box(0, .02, s * 6.2, 8.8, .5, .42, '#5a3a2c', 'wood');
            for (let k = 0; k < 4; k++) b.box(0, -.3 - k * .2, s * (6.6 + k * .42), 8.2 - k * 1.1, 1.8 - k * .24, .5, k % 2 ? '#6a4434' : '#7a5040', 'wood');
          }
          b.box(0, -2.4, 0, 7.2, 1.6, 12.4, '#3a2620', 'wood');
          for (let i = 0; i < 3; i++) b.box(-2.2 + i * 1.9, .4, -7.2 - (i % 2) * .4, 1.1, 1, 1.1, '#a87a4a', 'wood', 0, i * .5, 0);
          b.box(2.9, .55, -7.3, .9, 1.3, .9, '#7a4a3a', 'bark'); b.box(0, 1.3, -8.1, .24, 2.6, .24, '#5a3a2c', 'wood'); l.box(0, 2.75, -8.1, .5, .5, .5, '#c8ffd8', 'plain', .785, .785, 0);
        });
        PAILS.forEach(([x, z]) => {
          const g = group(barge, x, 0, z);
          deckModel(g, (b, l) => { b.box(0, .36, 0, .8, .72, .8, '#8a8a9a', 'metal'); b.box(0, .36, 0, .76, .7, .76, '#9a9aac', 'metal', 0, .785, 0); b.box(0, .74, 0, .9, .1, .9, '#c8a050', 'metal'); l.box(0, .76, 0, .66, .06, .66, '#4ab0e8'); for (const s of [-1, 1]) b.box(s * .44, 1, 0, .07, .5, .07, '#c8c8d8', 'metal'); b.box(0, 1.24, 0, .96, .07, .07, '#c8c8d8', 'metal'); });
          const ring = marker(barge, '#8ae8ff', 1.25, 18); ring.visible = true; ring.position.set(x * .86, .045, z); pails.push({ g, ring });
        });
        LEAKS.forEach(([x, z], i) => {
          const hole = group(barge, x, 0, z), jet = group(hole);
          model(hole, (b) => { b.box(0, .012, 0, .9, .02, .7, '#1a1420', 'plain', 0, i, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i; b.box(Math.sin(a) * .55, .06, Math.cos(a) * .55, .5, .1, .16, '#c89a68', 'wood', .4 * Math.cos(a), a, -.4 * Math.sin(a)); } }, true);
          model(jet, (b, l) => { l.box(0, .5, 0, .34, 1, .34, '#8adcff'); l.box(0, .9, 0, .22, .7, .22, '#e8faff', 'plain', 0, .785, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; l.box(Math.sin(a) * .42, 1.05, Math.cos(a) * .42, .18, .18, .18, '#c8f0ff', 'plain', .6, a, 0); l.box(Math.sin(a) * .66, .55, Math.cos(a) * .66, .14, .14, .14, '#8adcff'); } });
          const patch = model(barge, (b, l) => { b.box(x, .03, z, 1.15, .06, .9, '#d8aa70', 'wood', 0, i * .7, 0); for (const s of [-1, 1]) b.box(x + s * .34, .07, z, .12, .04, .12, '#4a4a5a', 'metal'); }, true);
          const bar = group(barge, x, 1.9, z); model(bar, (b, l) => l.box(0, 0, 0, 1, .16, .16, GREEN));
          spouts.push({ hole, jet, bar }); patches.push(patch);
        });
        flood = group(root);
        model(flood, (b, l) => {
          for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) l.box(-3.5 + i, -.05 - ((i + j) % 2) * .012, -5.5 + j, 1.002, .1, 1.002, (i + j) % 2 ? '#4292cc' : '#4696d0');
          for (let k = 0; k < 34; k++) l.box((noise(k, 1) - .5) * 7, .006 + k * .0004, (noise(k, 2) - .5) * 11, .1, .012, .5 + noise(k, 3), '#c8ecff', 'plain', 0, noise(k, 4), 0);
        });
        lake = scroller(root, 16, 11, 40, lakeSlice);
        wave = model(root, (b, l) => { for (let k = 0; k < 16; k++) { const z = -6.4 + k * .86, h = 1.6 + Math.sin(k * 1.3) * .5; l.box(0, h / 2, z, 1.3, h, .9, k % 2 ? '#3a78c0' : '#4a8ad0'); l.box(.25, h + .16, z, 1.1, .34, .9, '#e8faff'); l.box(.8, h - .2, z, .4, .26, .7, '#c8ecff'); } });
        otter = model(root, (b, l) => { b.box(0, .4, 0, .6, .8, .5, '#8a5a3a', 'fur'); b.box(0, .34, .24, .38, .54, .06, '#e8d0a8', 'fur'); b.box(0, 1.02, .04, .62, .52, .54, '#8a5a3a', 'fur'); b.box(0, .92, .34, .34, .24, .14, '#e8d0a8', 'fur'); l.box(0, 1, .42, .12, .1, .06, '#201018'); for (const s of [-1, 1]) { l.box(s * .17, 1.12, .33, .1, .12, .04, '#141020'); b.box(s * .27, 1.33, 0, .18, .18, .14, '#6a4228', 'fur'); b.box(s * .36, .62, .22, .16, .16, .4, '#6a4228', 'fur'); } b.box(0, .66, .46, .92, .12, .34, '#d8aa70', 'wood'); b.box(0, .12, -.5, .22, .18, .7, '#6a4228', 'fur', .3); });
        goalView = model(root, (b, l) => {
          for (let i = 0; i < 16; i++) b.box(-15 + i * 2, W + 2.2, 0, 1.94, .4, 7, i % 2 ? '#8a6448' : '#9a7454', 'wood');
          for (let i = 0; i < 9; i++) b.box(-14 + i * 3.5, W + .9, 3.2, .5, 2.8, .5, '#4a3430', 'bark');
          for (let i = 0; i < 9; i++) { const x = -12 + i * 3; b.box(x, W + 3.6, 2, .18, 2.4, .18, '#4a3430', 'wood'); l.box(x, W + 5.1, 2, .7, .8, .7, ['#ff8a5a', '#ffd27a', '#ff7ab8'][i % 3]); }
          for (const [x, w, c] of [[-10, 5, '#8a4a6a'], [0, 7, '#4a6a9a'], [10, 5.4, '#6a8a5a']]) { b.box(x, W + 4.4, -4.5, w, 4, 3, '#c8b0a0', 'brick'); for (let k = 0; k < 4; k++) b.box(x, W + 6.6 + k * .6, -4.5, w + 1 - k * 1.5, .66, 4 - k * .7, c, 'roof'); l.box(x, W + 3.6, -2.95, 1.4, 2.2, .1, '#ffd27a'); for (const s of [-1, 1]) l.box(x + s * w * .32, W + 5, -2.95, .8, .9, .1, '#ffe6a0'); }
        });
      },
      host(dt, hits) {
        const n = head(), easy = S[1] >= 2;
        // new leaks
        S[4] += dt;
        const gapT = (n === 1 ? 7.5 : n === 2 ? 5.6 : 4.6) * (easy ? 1.35 : 1), most = Math.min(5, 2 + n);
        if (S[4] > (S[5] ? gapT : 1) && open().length < most && S[2] < END - 14) {
          for (let k = 0; k < 8; k++) { const i = order[(S[5] + k) % 8]; if (!S[8 + i] && !near(LEAKS[i][0], LEAKS[i][1], 1.2).length) { S[8 + i] = 1; S[5]++; S[4] = 0; break; } }
        }
        let inflow = 0;
        for (const i of open()) {
          if (plugged(i)) { S[8 + i] += dt / (n === 1 ? 2 : 2.6); if (S[8 + i] >= 2) { S[8 + i] = 0; S[6]++; } }
          else inflow += n === 1 ? .017 : .021;
        }
        // bailing
        for (const h of hits) if (PAILS.some(([x, z]) => Math.hypot(h.x - x, h.z - z) < 1.9) && S[3] > 0) { S[3] = Math.max(0, S[3] - (n === 1 ? .085 : .06)); S[7]++; }
        // a big wave every so often
        S[16] += dt;
        if (S[16] > 24 && !S[17]) { S[17] = rand() < .5 ? -1 : 1; S[16] = 0; }
        if (S[17] && S[16] > 3) { S[3] += easy ? .08 : .13; S[17] = 0; S[16] = 0; }
        // the conch calls an otter who nails one leak shut
        if (otters()) {
          S[18] += dt;
          if (S[18] > 8 && !S[19]) { const i = open().find(i => !plugged(i)); if (i !== undefined) { S[19] = i + 1; S[18] = 0; } }
          else if (S[19] && S[18] > 1.6) { if (S[8 + S[19] - 1]) { S[8 + S[19] - 1] = 0; S[6]++; } S[19] = 0; S[18] = 0; }
        }
        S[3] = clamp(S[3] + inflow * (easy ? .7 : 1) * dt, 0, S[1] >= 4 ? .9 : 1);    // unsinkable in the end
        S[2] = Math.min(END, S[2] + (3.4 - S[3] * 2) * dt);
        if (S[3] >= 1) {
          const c = [...BARGE.CP].reverse().find(q => q <= S[2]) ?? 0;
          S[1]++; S[2] = c; S[3] = .2; for (let i = 0; i < 8; i++) S[8 + i] = 0; S[4] = 0; S[16] = 0; S[17] = 0;
        }
        if (S[2] >= END && !S[20]) S[20] = .01;
      },
      react(P) {
        for (let i = 0; i < 8; i++) {
          const [x, z] = LEAKS[i];
          if (S[8 + i] && !P[8 + i]) { tone(160, 420, .3, 'sawtooth', .1); puff(x, .3, z, ['#8adcff', WHITE, '#c89a68'], 26, 4, 6, .2); ctx.floatText(x, 2, z, 'LEAK!', CYAN); }
          if (!S[8 + i] && P[8 + i] && S[1] === P[1]) { beep(587); tone(200, 90, .15, 'square', .12, .05); puff(x, .3, z, ['#d8aa70', GOLD], 16, 3, 3); ctx.floatText(x, 1.8, z, 'PATCHED!', GOLD); }
        }
        if (S[7] > P[7]) { whoosh(); PAILS.forEach(([x, z], k) => { if (near(x, z, 2.1).length) { slosh[k] = .6; puff(x * 1.25, 1.2, z, ['#8adcff', '#e8faff'], 26, 5, 5, .2); } }); }
        if (S[17] && !P[17]) { ctx.callout('BIG WAVE!'); beep(330); tone(70, 130, 3, 'sawtooth', .1); }
        if (!S[17] && P[17] && S[1] === P[1]) { ctx.shake(.8); thud(); puff(P[17] * 4, 1, 0, ['#8adcff', '#e8faff', '#4a9ad8'], 90, 9, 6, .3); }
        if (S[19] && !P[19]) { ctx.floatText(LEAKS[S[19] - 1][0], 2.4, LEAKS[S[19] - 1][1], 'OTTER!', '#ffd6a0'); chime(784, .07); }
        if (S[3] > .7 && P[3] <= .7) { ctx.callout('BAIL! BAIL!'); beep(880); }
      },
      view(dt, t) {
        const go = S[0] === 1 && S[2] < END ? 1 : 0;
        vd = Math.abs(S[2] - vd) > 7 ? S[2] : damp(vd + (3.4 - S[3] * 2) * dt * go, S[2], 5, dt);
        vw = Math.abs(S[3] - vw) > .5 ? S[3] : damp(vw, S[3], 5, dt);
        lake(vd, Math.sin(vd * .035) * 1.5, vw * .5);
        flood.visible = vw > .03; flood.position.y = .045 + Math.min(.5, vw * .55) + Math.sin(t * 2.6) * .016 * vw;      // always clear of the planks
        LEAKS.forEach((q, i) => {
          const s = spouts[i], v = S[8 + i], on = v > 0;
          s.hole.visible = on; s.bar.visible = on && v > 1.02; patches[i].visible = !on && S[5] > 0 && order.indexOf(i) < S[5];
          if (!on) return;
          const stopped = plugged(i);
          s.jet.visible = !stopped; s.jet.scale.set(1 + Math.sin(t * 17 + i) * .12, 1 + Math.sin(t * 11 + i * 2) * .25 + vw * .4, 1 + Math.cos(t * 17 + i) * .12); s.jet.rotation.y = t * 4;
          s.bar.scale.x = Math.max(.05, v - 1) * 1.3;
          if (dt && stopped && Math.random() < dt * 8) puff(q[0], .5, q[1], [WHITE, '#8adcff'], 2, 2, 2, .1, .5);
        });
        pails.forEach((p, k) => { slosh[k] = Math.max(0, slosh[k] - dt); p.g.rotation.z = Math.sin(slosh[k] * 10) * slosh[k] * (k ? -1.4 : 1.4); p.g.position.y = slosh[k] * 1.2; p.ring.visible = vw > .12; p.ring.rotation.y = t; });
        wave.visible = S[17] !== 0;
        if (wave.visible) { const u = clamp(S[16] / 3, 0, 1); wave.position.set(-S[17] * (22 - u * 17), W + u * 1.2, 0); wave.scale.y = .5 + u * 1.3; wave.rotation.y = S[17] > 0 ? 0 : Math.PI; if (S[16] > 2.45) ctx.push(S[17] * 3.4, 0); }
        const spot = S[19] ? LEAKS[S[19] - 1] : null;
        otter.visible = !!spot || otters();
        if (spot) { const u = clamp(S[18] / .7, 0, 1); otter.position.set(lerp(-6, spot[0], u), Math.sin(u * Math.PI) * 2 + lerp(W, 0, u), lerp(5, spot[1] - .75, u)); otter.rotation.set(S[18] > .8 ? .25 + Math.abs(Math.sin(t * 16)) * .3 : 0, 0, 0); }
        else { otter.position.set(-5.8, W + Math.sin(t * 2) * .12, 4.6); otter.rotation.set(0, .8, 0); }
        const z = -(END - vd) - 10.5; goalView.visible = z > -150; goalView.position.set(0, vw * .5, z);
        barge.rotation.z = Math.sin(t * .9) * .006;
      },
      hud() { const k = Math.round(S[3] * 10); return `Water [${'|'.repeat(k)}${'.'.repeat(10 - k)}]  ${Math.round(S[2] / END * 100)}%`; },
      target() {
        const i = open().filter(i => !plugged(i)).sort((a, b) => Math.hypot(LEAKS[a][0] - ctx.me.x, LEAKS[a][1] - ctx.me.z) - Math.hypot(LEAKS[b][0] - ctx.me.x, LEAKS[b][1] - ctx.me.z))[0];
        if (S[3] > .55) return { x: PAILS[ctx.me.x > 0 ? 1 : 0][0], y: 0, z: PAILS[0][1] };
        return i === undefined ? null : { x: LEAKS[i][0], y: 0, z: LEAKS[i][1] };
      },
      centre: () => ({ x: 0, y: 0, z: -5 }),
      camera: () => view(0, 0, -1, 13.6, .92, .25)
    });
  }
  DEFS.leaky_barge = { name: 'Leaky Barge', hint: 'Stand on leaks to patch them. Attack by a bucket to bail', items: ['otter_conch'], seconds: 100, stage: bargeStage, make: bargeMake };

  /* ================= 7. kite_lift: ride a giant kite through a grumpy storm ================= */
  const KITE = { END: 345, CP: [0, 120, 235], LIFT: 6.5, SPOOLS: [[0, -3, 2, '#ffd23d'], [0, 0, 1, '#8aff9a'], [0, 3, 0, '#6ad0ff']] };
  function kiteStage() {
    return stageMap({
      name: 'Storm Kite', line: 'Hold the string. Do not be the string.', floorY: -34, start: [0, 0, 1.4],
      sky: ['#171034', '#8a6aa8'], fog: [42, 130], sun: '#d8c8ff', light: [.72, .68, .95], abyss: 'dark', colors: ['#1c1636', '#40356a', '#b8a0f0'], air: ['#c8b8ff', '#ffffff'],
      pieces: [deck('kite', 0, 0, 0, 8, 8, { yaw: Math.PI / 4 })],
      art(a) {
        for (let i = 0; i < 14; i++) {                   // thunderheads piled up on the horizon
          const x = -100 + i * 15.5 + a.rr(-4, 4), z = -120 - a.rr(0, 26), y = a.rr(-22, -4), w = a.rr(14, 22), c = a.pick(['#3a2c5c', '#463468', '#32264e']);
          a.far(x, y, z, w, 9, 8, c, 'snow').far(x + 2, y + 7, z + 1, w * .66, 7, 7, shade(c, 1.2), 'snow').far(x, y + 12, z + 2, w * .36, 4, 6, shade(c, 1.45), 'snow');
          if (i % 3 === 1) a.glow(x, y - 3, z + 4.2, .7, 5, .1, '#e8d8ff', 0, 0, .5).glow(x + 1.3, y - 7, z + 4.2, .5, 4.6, .1, '#c8b8ff', 0, 0, -.4);
        }
      }
    });
  }
  function kiteMake(params, stage, R) {
    const { R: rand, rr, side } = seeded(R), END = KITE.END, H = KITE.LIFT;
    const rows = [];
    let lv = 1, sx = 0;
    for (let D = 34; D < END - 20; D += 29) {
      const nl = clamp(lv + (lv === 0 ? 1 : lv === 2 ? -1 : side()), 0, 2), nx = clamp(sx + side() * rr(0, 5), -5, 5), clouds = [];
      for (let l = 0; l < 3; l++) if (l !== nl) clouds.push({ x: clamp(sx + rr(-1.5, 1.5), -9, 9), l });
      clouds.push({ x: nx + (nx > 0 ? -1 : 1) * rr(7.6, 9), l: nl });
      rows.push({ D, l: nl, x: nx, clouds });
      lv = nl; sx = nx;
    }
    const S = new Array(14).fill(0);
    S[4] = 1; S[5] = 1;
    const rowViews = [], spools = [], lamps = [];
    let kite, sheets, tail = [], bolt, ring, mast, pointer, goalView, sky, boots, vd = 0, vx = 0, va = 1;

    const stay = () => head() === 1 || !!ctx.has?.('galoshes');
    const speed = () => S[1] >= 2 ? 4 : 4.7;
    const hitBy = (c, bx, al) => Math.abs(c.x - bx) < (S[1] >= 2 ? 3.8 : 4.5) && Math.abs(c.l - al) < .65;

    function grump(p, k) {                               // a storm cloud with a face
      return model(p, (b, l) => {
        cloud(l, 0, 0, 0, 2.5, k, ['#2a2048', '#46386e', '#64548e']);
        for (const s of [-1, 1]) { l.box(s * .8, .25, 2.05, .66, .34, .14, '#ffe27a'); l.box(s * .8, .22, 2.14, .2, .32, .06, '#2a1a30'); l.box(s * .82, .66, 2.14, 1, .2, .12, '#1a1230', 'plain', 0, 0, s * .34); }
        for (let i = 0; i < 5; i++) l.box(-.8 + i * .4, -.6 + (i % 2) * .22, 2.1, .46, .14, .1, '#1a1230', 'plain', 0, 0, i % 2 ? -.55 : .55);
        for (let i = 0; i < 3; i++) l.box(-1.4 + i * 1.4, -1.55 - (i % 2) * .4, .3, .18, .9, .18, '#c8b8ff', 'plain', 0, 0, .35);
      });
    }

    return event(S, {
      who: 'Nib', color: '#c8b8ff', title: 'STORM KITE', sub: 'Stand on a spool to set height. Stand left or right to swerve', go: 'LET OUT THE STRING!', wait: 4.5,
      lines: ['The spools set our height: front is HIGH, middle is MID, back is LOW.', 'Stand left or right to swerve. Green lamps on the mast mean a clear path!'],
      failWord: 'BLOWN BACK!', easier: 'The clouds are getting sleepy. Slower and smaller now.', winWord: 'THE EYE OF THE STORM!', winSub: 'Calm, gold, and very pretty',
      build(root) {
        kite = group(root);
        deckModel(kite, (b, l) => {
          const cols = ['#e8485a', '#ffc23a', '#2ab8a8', '#8a5ac8'];
          for (let i = 0; i < 22; i++) {                  // the sail: strips of a diamond in four colours
            const z = -5.5 + i * .5, w = Math.max(.3, 5.85 - Math.abs(z));
            for (const s of [-1, 1]) b.box(s * w / 2, -.13 - (i % 2) * .005, z, w, .26, .505, cols[(s > 0 ? 1 : 0) + (z > 0 ? 2 : 0)], 'cloth');
          }
          for (let i = 0; i < 16; i++) { const u = (i + .5) / 16; for (const [ax, az, bx_, bz] of [[0, -5.8, 5.9, 0], [5.9, 0, 0, 5.8], [0, 5.8, -5.9, 0], [-5.9, 0, 0, -5.8]]) b.box(lerp(ax, bx_, u), .02, lerp(az, bz, u), .34, .2, .56, '#f4e8c8', 'wood', 0, Math.atan2(bx_ - ax, bz - az), 0); }
          b.box(0, .004, 0, .22, .012, 11.4, '#c89458', 'wood'); b.box(0, .007, 0, 11.4, .012, .22, '#c89458', 'wood');
          for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; l.box(Math.sin(a) * 2.1, .012 + (i % 2) * .001, Math.cos(a) * 2.1, .16, .006, .5, '#fff2a8', 'plain', 0, a, 0); }
          for (const [x, z] of [[0, -5.9], [5.95, 0], [0, 5.9], [-5.95, 0]]) { b.box(x, .14, z, .42, .42, .42, '#c8a050', 'metal', 0, .785, 0); l.box(x, .46, z, .2, .2, .2, '#fff2a8', 'plain', .785, .785, 0); }
          for (let i = 0; i < 10; i++) { const w = 5.2 - i * .52; b.box(0, -.34 - i * .09, 0, w, .1, w, '#8a3a5a', 'cloth', 0, .785, 0); }
        });
        KITE.SPOOLS.forEach(([x, z, l_, c]) => {
          const g = group(kite, x, 0, z);
          deckModel(g, (b) => { loop(b, 0, .03, 0, .95, 16, .14, c); for (const s of [-1, 1]) b.box(s * 1.18, .4, 0, .2, .8, .34, '#7a5a3a', 'wood'); });
          const drum = group(g, 0, .72, 0);
          model(drum, (b, l) => { for (const s of [-1, 1]) { b.box(s * 1.02, 0, 0, .14, .66, .66, '#c89458', 'wood'); b.box(s * 1.02, 0, 0, .14, .66, .66, '#c89458', 'wood', .785); } b.box(0, 0, 0, 1.9, .14, .14, '#c8c8d8', 'metal'); for (let k = -2; k <= 2; k++) { b.box(k * .32, 0, 0, .26, .3, .3, '#e8dcc0', 'cloth'); } l.box(1.2, 0, 0, .1, .26, .26, c); }, true);
          const badge = group(g, 1.7, 0, 0);
          model(badge, (b, l) => { b.box(0, .6, 0, .12, 1.2, .12, '#7a5a3a', 'wood'); for (let k = 0; k <= l_; k++) for (const e of [-1, 1]) l.box(e * .2, 1.2 + k * .34, 0, .5, .12, .08, c, 'plain', 0, 0, -e * .7); });
          const glowRing = marker(g, c, 1.3, 22);
          spools.push({ drum, glowRing, z, l: l_ });
        });
        mast = group(root, -4.6, 0, -4.2);
        model(mast, (b) => { b.box(0, 1.9, 0, .26, 3.8, .26, '#c89458', 'wood'); for (const y of [1, 2.2, 3.4]) b.box(0, y, 0, .9, .9, .34, '#3a3050', 'metal'); });
        for (const y of [1, 2.2, 3.4]) lamps.push({ ok: model(mast, (b, l) => l.box(0, y, .2, .6, .6, .1, '#4aff7a')), no: model(mast, (b, l) => { l.box(0, y, .2, .6, .6, .1, '#ff3a4a'); for (const e of [-1, 1]) l.box(0, y, .27, .56, .12, .04, '#ffffff', 'plain', 0, 0, e * .785); }) });
        pointer = group(mast, .95, 1, .2);
        model(pointer, (b, l) => { l.box(.1, 0, 0, .5, .2, .14, '#fff2a8'); l.box(-.2, 0, 0, .3, .3, .14, '#fff2a8', 'plain', 0, 0, .785); });
        for (let i = 0; i < 9; i++) tail.push(model(root, (b, l) => { b.box(0, 0, 0, .1, .1, 1.5, '#e8dcc0', 'cloth'); for (const e of [-1, 1]) l.box(e * .42, 0, .7, .7, .34, .3, ['#ffc23a', '#2ab8a8', '#e8485a'][i % 3], 'plain', 0, e * .4, 0); }));
        rows.forEach((q, k) => rowViews.push(q.clouds.map((c, j) => grump(root, k * 3 + j))));
        sheets = scroller(root, 30, 6, 30, (b, l, i) => {      // rain streaks and dim side clouds drifting by
          for (let j = 0; j < 34; j++) { const x = (noise(i, j) - .5) * 60, y = (noise(j, i) - .6) * 26, z = (noise(i + 2, j) - .5) * 30; if (Math.abs(x) > 7 || y < -4) l.box(x, y, z, .05, 1.3, .05, '#8a80c8', 'plain', .25, 0, .12); }
          for (const s of [-1, 1]) cloud(l, s * (20 + noise(i, s + 4) * 10), -12 + noise(i, s + 6) * 14, noise(i, s + 8) * 20 - 10, 3.6 + noise(i, s) * 2, i + s, ['#2c2450', '#43386c', '#5a4c86']);
          cloud(l, noise(i, 12) * 30 - 15, -22, noise(i, 13) * 20 - 10, 6, i * 3, ['#1e1838', '#2e2650', '#3e3466']);
        });
        bolt = model(root, (b, l) => { let x = 0, y = 0; for (let k = 0; k < 8; k++) { const nx = k === 7 ? 0 : (noise(k, 9) - .5) * 1.8, ny = y + 2; l.box((x + nx) / 2, y + 1, 0, .28, Math.hypot(2, nx - x) + .1, .28, k % 2 ? '#ffffff' : '#e8d8ff', 'plain', 0, 0, Math.atan2(x - nx, 2)); x = nx; y = ny; } l.box(0, .05, 0, 2, .08, 2, '#c8b8ff', 'plain', 0, .785, 0); });
        bolt.visible = false;
        ring = marker(root, '#d8c8ff', 1.5, 22);
        boots = group(root);
        model(boots, b => { for (const s of [-1, 1]) { b.box(s * 4.6, .3, 1.6, .34, .6, .34, '#ffd23d', 'cloth'); b.box(s * 4.6, .1, 1.85, .36, .2, .3, '#ffd23d', 'cloth'); } });
        goalView = model(root, (b, l) => {                // a ring of golden cloud around a low warm sun
          for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; cloud(l, Math.cos(a) * 17, Math.sin(a) * 12, (i % 2) * 2, 4.2, i, ['#c87a6a', '#ffb884', '#ffe2b0']); }
          for (const [w, h, z] of [[10, 7, 0], [7, 10, .2], [8.6, 8.6, .4]]) l.box(0, 0, -8 + z, w, h, .4, '#fff0a8');
          for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; l.box(Math.cos(a) * 9, Math.sin(a) * 9, -9, 5, .5, .2, '#ffd27a', 'plain', 0, 0, a); }
        });
      },
      host(dt) {
        const [lx] = lean(3.2, 4);
        S[3] = clamp(S[3] + lx * 4.6 * dt, -9, 9);
        const votes = KITE.SPOOLS.map(([x, z]) => near(x, z, 1.15).length), best = Math.max(...votes);
        if (best > 0) { const i = votes.indexOf(best); if (votes.filter(v => v === best).length === 1) S[5] = KITE.SPOOLS[i][2]; S[12] = 0; }
        else if (!stay()) { S[12] += dt; if (S[12] > 2.5) S[5] = 1; }
        S[4] += clamp(S[5] - S[4], -.95 * dt, .95 * dt);
        const was = S[2];
        S[2] = Math.min(END, S[2] + speed() * dt);
        if (KITE.CP.some(c => c > 0 && was < c && S[2] >= c)) S[6] = 0;
        const row = rows[S[8]];
        if (row && S[2] >= row.D) { S[8]++; if (row.clouds.some(c => hitBy(c, S[3], S[4]))) { S[6]++; S[7]++; } }
        // lightning picks a spot near somebody
        S[9] += dt;
        const every = head() > 1 ? 9 : 12;
        if (S[9] > every && S[2] < END - 20) {
          const a = alive(), q = a[(rand() * a.length) | 0];
          if (q) {
            S[9] = 0; S[10] = clamp(q.x + rr(-.5, .5), -4, 4); S[11] = clamp(q.z + rr(-.5, .5), -4, 4);
            ctx.warn({ x: S[10], y: 0, z: S[11], r: 1.5, time: 1.6, color: '#c8b8ff', dmg: ctx.has?.('galoshes') ? 0 : 7, knock: 3 });
          }
        }
        if (S[6] >= 3 && S[1] >= 4) S[6] = 0;             // after four blow-backs the kite holds its course
        if (S[6] >= 3) {
          const c = [...KITE.CP].reverse().find(q => q <= S[2]) ?? 0;
          S[1]++; S[2] = c; S[6] = 0; S[3] = 0; S[4] = S[5] = 1; S[9] = 0;
          S[8] = rows.filter(q => q.D <= c + 6).length;
        }
        if (S[2] >= END && !S[13]) S[13] = .01;
      },
      react(P) {
        if (S[7] > P[7]) { ctx.shake(.7); thud(); ctx.flash('#8a6aff'); puff(0, 1, -2, ['#46386e', '#c8b8ff', WHITE], 60, 8, 4, .3, 1); if (S[1] === P[1]) ctx.floatText(0, 3, 0, S[6] >= 2 ? 'ONE MORE GUST!' : 'BOOF!', RED); }
        if (S[8] > P[8] && S[7] === P[7] && S[1] === P[1]) { whoosh(); ctx.floatText(0, 3, -3, 'CLEAR!', GREEN); }
        if (S[5] !== P[5]) { beep([440, 560, 700][S[5]]); ctx.callout(['LOW', 'MID', 'HIGH'][S[5]]); }
        if (S[11] !== P[11] || S[10] !== P[10]) tone(1200, 300, .5, 'sine', .05);
        if (S[9] >= 1.6 && P[9] < 1.6 && P[9] > 0) { ctx.flash('#ffffff'); ctx.shake(.4); tone(90, 40, .5, 'sawtooth', .2); puff(S[10], .2, S[11], [WHITE, '#c8b8ff', '#ffe27a'], 30, 7, 5, .16); }
      },
      view(dt, t) {
        const go = S[0] === 1 && S[2] < END ? 1 : 0;
        vd = Math.abs(S[2] - vd) > 8 ? S[2] : damp(vd + speed() * dt * go, S[2], 6, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 9, dt);
        va = Math.abs(S[4] - va) > 1.2 ? S[4] : damp(va, S[4], 9, dt);
        sheets(vd * 1.6, -vx, -(va - 1) * H * .7);
        rows.forEach((q, k) => q.clouds.forEach((c, j) => {
          const g = rowViews[k][j], z = -(q.D - vd);
          g.visible = k >= S[8] - 1 && k < S[8] + 3 && z > -100 && z < 8;
          if (g.visible) { g.position.set(c.x - vx, (c.l - va) * H + 1.4 + Math.sin(t * 2 + k + j) * .2, z); g.scale.setScalar(S[1] >= 2 ? .84 : 1); }
        }));
        const row = rows[S[8]];
        lamps.forEach((m, l) => { const bad = !!row && row.clouds.some(c => hitBy(c, S[3], l)); m.ok.visible = !bad; m.no.visible = bad; });
        pointer.position.y = 1 + va * 1.2;
        spools.forEach((s, i) => { s.drum.rotation.x += dt * (S[5] !== S[4] ? 9 : .6); s.glowRing.visible = S[5] === s.l; s.glowRing.position.y = .08; s.glowRing.rotation.y = t * 1.5; });
        tail.forEach((g, i) => { const w = Math.sin(t * 4 - i * .7); g.position.set(w * (.3 + i * .16), -.6 - i * .34 - Math.max(0, va - S[5]) * i * .3, 6.6 + i * 1.45); g.rotation.set(Math.cos(t * 4 - i * .7) * .2, Math.cos(t * 4 - i * .7) * .34, 0); });
        const [lx] = lean(3.2, 4);
        kite.rotation.z = -lx * .022 + Math.sin(t * 1.3) * .006; kite.position.y = Math.sin(t * 2.1) * .025;
        const armed = S[9] < 1.6 && (S[10] !== 0 || S[11] !== 0) && S[0] === 1;
        ring.visible = armed; if (armed) { ring.position.set(S[10], .1, S[11]); ring.scale.setScalar(1.3 - S[9] * .2 + Math.sin(t * 20) * .04); }
        bolt.visible = S[9] >= 1.6 && S[9] < 1.85 && (S[10] !== 0 || S[11] !== 0);
        if (bolt.visible) { bolt.position.set(S[10], 0, S[11]); bolt.rotation.y = t * 30; }
        boots.visible = !!ctx.has?.('galoshes');
        const gz = -(END - vd) - 34; goalView.visible = gz > -190; goalView.position.set(-vx, 2 - (va - 1) * H * .5, gz);
      },
      hud() { const n = rows[S[8]]; return `${['LOW', 'MID', 'HIGH'][S[5]]} - ${n ? 'clear: ' + [0, 1, 2].filter(l => !n.clouds.some(c => hitBy(c, S[3], l))).map(l => ['low', 'mid', 'high'][l]).join(' ') : 'blue sky ahead'} - ${Math.round(S[2] / END * 100)}%`; },
      target() { const n = rows[S[8]]; if (!n || n.D - S[2] > 26) return null; const s = KITE.SPOOLS.find(q => q[2] === n.l); return S[5] === n.l ? { x: n.x - S[3], y: (n.l - S[4]) * H + 1, z: -(n.D - S[2]) } : { x: s[0], y: 0, z: s[1] }; },
      centre: () => ({ x: 0, y: 0, z: -8 }),
      camera: () => S[13] > 0 ? view(0, 1.5, -8, 19, .42, 0) : view(0, 0, -2.6, 15, .66, .25)
    });
  }
  DEFS.kite_lift = { name: 'Storm Kite', hint: 'Stand on a spool to set height, lean to dodge clouds', items: ['galoshes'], seconds: 80, stage: kiteStage, make: kiteMake };

  /* ================= 8. snail_taxi: a vast snail that will do anything for lettuce ================= */
  const SNAIL = { END: 262, CP: [0, 90, 175], HALF: 11, G: -9.6, BASE: [0, -3.2] };
  function snailStage() {
    return stageMap({
      name: 'Snail Taxi', line: 'Fares are paid in lettuce.', floorY: -12, start: [0, 0, 1.2],
      sky: ['#46b0e8', '#eefcd0'], fog: [48, 135], sun: '#fff2a8', light: [1, .98, .86], abyss: 'dark', colors: ['#3a7a3a', '#5a9a44', '#c8f08a'], air: ['#fff2a8', '#ffffff'],
      pieces: [{ k: 'disc', id: 'howdah', x: 0, y: 0, z: 0, r: 4.4, hide: true }],
      art(a) {
        for (let i = 0; i < 12; i++) {                   // a garden fence and huge sunflowers on the horizon
          const x = -96 + i * 17 + a.rr(-4, 4), z = -112 - a.rr(0, 16), h = a.rr(12, 24);
          a.far(x, -12 + h / 2, z, 1.6, h, 1.6, '#5a9a44', 'leaf').far(x, -12 + h, z + 1, 7.6, 7.6, 1.4, '#ffd23a', 'leaf', 0, 0, .4).far(x, -12 + h, z + 1.4, 7.6, 7.6, 1.4, '#ffc41a', 'leaf', 0, 0, 1.18).far(x, -12 + h, z + 2.2, 4, 4, 1.4, '#7a4a2a', 'sand', 0, 0, .785);
          a.far(x + 8, -6, z - 8, 3, 14, 1, '#e8d8b8', 'wood').far(x + 8, 2, z - 8, 2.1, 2.1, 1, '#e8d8b8', 'wood', 0, 0, .785);
        }
        a.far(0, -7, -121, 220, 1.2, 1, '#d8c8a8', 'wood').far(0, -2, -121, 220, 1.2, 1, '#d8c8a8', 'wood');
        a.sparkle(0, -2, -14, 14, ['#ffffff', '#fff2a8'], 3, .2);
      }
    });
  }
  function snailMake(params, stage, R) {
    const { rr, side } = seeded(R), END = SNAIL.END, G = SNAIL.G;
    const things = [];
    let g = 0, k = 0;
    for (let D = 34; D < END - 18; D += 23, k++) {
      if (k % 4 === 3) { things.push({ D, type: 'bramble' }); continue; }
      g = clamp(g + side() * rr(5, 9), -7, 7);
      for (const s of [-1, 1]) { const x = g + s * rr(6.6, 8); if (Math.abs(x) <= 14) things.push({ D: D + rr(-1.5, 1.5), type: 'salt', x, r: rr(1.3, 1.8), lane: g }); }
    }
    things.sort((a, b) => a.D - b.D);
    const S = new Array(14).fill(0);
    const views = [];
    let snail, head_, stalks = [], rod, lettuce, ground, shell, goalView, raincloud, chevrons, vd = 0, vx = 0, vr = 0, chew = 0;

    const cloudOn = () => !!ctx.has?.('pocket_cloud');
    const speed = () => (S[1] >= 2 ? 2.7 : 3.1) * (cloudOn() ? 1.2 : 1);
    // chops needed for a hedge: more goblins, more thorns; the same answer on every device
    const toughness = () => (cloudOn() || S[1] >= 2 ? 1 : 1 + Math.min(3, head())) + (head() > 1 ? 1 : 0);
    const hedge = () => { const q = things[S[8]]; return q?.type === 'bramble' ? q : null; };
    const inReach = () => { const q = hedge(); return !!q && q.D - S[2] < 9.5 && S[9] < toughness(); };

    function salt(p, q, i) {
      return model(p, (b, l) => {
        const r = q.r;
        for (let j = 0; j < 5; j++) b.box(0, .25 + j * r * .34, 0, r * (2.2 - j * .42), r * .36, r * (2.2 - j * .42), j % 2 ? '#f4f8ff' : '#ffffff', 'snow', 0, j * .5 + i, 0);
        for (let j = 0; j < 8; j++) { const a = j / 8 * TAU + i; l.box(Math.sin(a) * r * 1.35, .2 + (j % 3) * .12, Math.cos(a) * r * 1.35, .22, .22, .22, '#ffffff', 'plain', .6, a, .6); }
        b.box(r * .7, r * 2.1, 0, .9, 1.7, .9, '#c8d8e8', 'metal', 0, .5, .9); b.box(r * 1.35, r * 2.55, 0, 1, .5, 1, '#8a9ab0', 'metal', 0, .5, .9);
        for (const e of [-1, 1]) l.box(e * .34, .9, r * 1.02, .3, .3, .06, '#ff4a5a'); l.box(0, .46, r * 1.14, .8, .12, .06, '#ff4a5a');
      });
    }
    function bramble(p) {
      const g_ = group(p), halves = [-1, 1].map(s => model(g_, (b, l) => {
        for (let j = 0; j < 30; j++) {
          const x = s * (.3 + noise(j, s + 3) * 14), y = noise(j, s + 5) * 5.4, z = (noise(j, s + 7) - .5) * 1.6;
          b.box(x, y, z, 2.6 + noise(s, j) * 1.6, .36, .4, j % 2 ? '#6a3a5a' : '#7a4868', 'bark', 0, (noise(j, 9) - .5) * .8, (noise(j, 11) - .5) * 1.8);
          l.box(x + (noise(j, 13) - .5), y + .3, z + .3, .14, .5, .14, '#f4e8d0', 'plain', .5, 0, (noise(j, 15) - .5) * 2);
          if (j % 3 === 0) b.box(x, y + .1, z + .4, .9, .55, .12, '#3a8a44', 'leaf', 0, j, .4);
        }
        for (let j = 0; j < 9; j++) { b.box(s * (1.2 + j * 1.6), 2.3 + noise(j, s) * .6, 0, 1.8, 4.6 + noise(j, s + 1), 1.2, '#4e2c46', 'bark'); b.box(s * (1.2 + j * 1.6), 4.9 + noise(j, s), 0, 1.9, .7, 1.4, '#3a8a44', 'leaf'); }
      }));
      const berries = [0, 1, 2, 3].map(i => model(g_, (b, l) => { l.box((i - 1.5) * 1.1, 6.6, 0, .6, .6, .6, '#ff3a6a', 'plain', .6, .7, 0); b.box((i - 1.5) * 1.1, 7.1, 0, .14, .4, .14, '#3a8a44'); }));
      return { g: g_, halves, berries };
    }
    function veg(b, l, kind, x, z, k_) {
      if (kind === 0) { b.box(x, G + 2.2, z, 4.4, 3.8, 4.4, '#8ac85a', 'leaf'); b.box(x, G + 2.4, z, 3.6, 4.6, 3.6, '#a8dc70', 'leaf', 0, .785, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + k_; b.box(x + Math.sin(a) * 2.8, G + 1.4, z + Math.cos(a) * 2.8, 3, 2.6, .5, '#68a844', 'leaf', -.55, a, 0); } l.box(x, G + 4.75, z, .7, .2, .7, '#e8f8b0'); }
      else if (kind === 1) { for (let i = -1; i <= 1; i++) b.box(x + i * 1.3, G + 1.8, z, 2.2, 3.4 - Math.abs(i) * .5, 3.8 - Math.abs(i), i ? '#f08a2a' : '#ffa03a', 'wood'); b.box(x, G + 4, z, .6, 1.4, .6, '#6a8a3a', 'bark', 0, 0, .3); b.box(x + 1.4, G + 3.8, z, 2, .25, 1.4, '#5aa044', 'leaf', 0, .5, .2); }
      else if (kind === 2) { for (let i = 0; i < 3; i++) { const xx = x + (i - 1) * 2, zz = z + (i % 2) * 2; b.box(xx, G + 1, zz, 1.1, 2, 1.1, '#ff8a2a', 'bark'); b.box(xx, G + 2.2, zz, .8, .5, .8, '#ffa04a', 'bark'); for (const a of [-.45, 0, .45]) b.box(xx + a * 1.4, G + 3.6, zz, .5, 2.6, .5, '#4ab83a', 'leaf', 0, 0, -a); } }
      else if (kind === 3) { b.box(x, G + 3, z, .5, 6, .5, '#5a9a44', 'leaf'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.box(x + Math.cos(a) * 1.7, G + 6.2, z + Math.sin(a) * 1.7, 1.8, .4, 1.1, ['#ff7ab8', '#c88aff', '#ffffff'][k_ % 3], 'cloth', 0, -a, 0); } l.box(x, G + 6.45, z, 1.5, .4, 1.5, '#ffd23a', 'plain', 0, .785, 0); b.box(x + 1.4, G + 2.6, z, 2.4, .2, 1.1, '#5aa044', 'leaf', 0, 0, .4); }
      else { b.box(x, G + 2.3, z, 4, 4.2, 3.4, '#5aa8c8', 'metal'); b.box(x, G + 4.6, z, 4.3, .4, 3.7, '#c8e8f0', 'metal'); for (let i = 0; i < 4; i++) b.box(x - Math.sign(x) * (2.3 + i * .8), G + 2.4 + i * .7, z, 1.1, .8, .8, '#5aa8c8', 'metal', 0, 0, -Math.sign(x) * -.7); for (let i = -2; i <= 2; i++) b.box(x + i * .8, G + 6 - i * i * .22, z, .9, .4, .5, '#4a90b0', 'metal'); }
    }
    function slice(b, l, i) {
      b.box(0, G - .6, 0, 30, 1.2, 18.02, '#a87a52', 'sand');
      for (let j = 0; j < 16; j++) { const x = (noise(i, j) - .5) * 28, z = noise(j, i) * 16 - 8; b.box(x, G + .04 + j * .002, z, .5 + noise(i + j, 3) * .8, .1, .4 + noise(j, 4) * .7, j % 2 ? '#8a6040' : '#c89a6a', 'stone', 0, j, 0); }
      for (const s of [-1, 1]) {
        b.box(s * 29, G - .4, 0, 28.2, 1.4, 18.02, '#6ab048', 'leaf'); b.box(s * 63, G - .45, 0, 40, 1.4, 18.02, '#5ea444', 'leaf');
        for (let j = 0; j < 6; j++) { const z = -7.5 + j * 3; b.box(s * 15.4, G + .5, z, 1, 1.1, 2.6, '#c8a880', 'stone', 0, noise(i, j + s) * .3 - .15, 0); for (let m = 0; m < 3; m++) b.box(s * (16.4 + noise(j, m + i)), G + .9, z + m - 1, .16, 1.3 + noise(m, j), .16, '#4a9a3a', 'leaf', 0, 0, s * (m - 1) * .2); }
        const kind = Math.floor(noise(i, s + 8) * 5); veg(b, l, kind, s * (20.5 + noise(i, s + 9) * 2), noise(i, s + 10) * 8 - 4, i + s + 3);
        veg(b, l, (kind + 2) % 5, s * (29 + noise(i, s + 12) * 3), noise(i, s + 13) * 10 - 5, i + 1);
        for (let j = 0; j < 5; j++) { const x = s * (17.5 + noise(j, i + s) * 16), z = noise(i + s, j) * 16 - 8; b.box(x, G + .8, z, .12, 1.2, .12, '#4a9a3a'); l.box(x, G + 1.5, z, .6, .3, .6, ['#ff7ab8', '#fff2a8', '#8ae0ff'][j % 3], 'plain', 0, j, 0); }
      }
    }

    return event(S, {
      who: 'Nib', color: '#c8f08a', title: 'SNAIL TAXI', sub: 'Bonk the lettuce rod to steer. Chop the brambles', go: 'TAXI!', wait: 4.5,
      lines: ['Bonk the rod from the LEFT and lettuce swings right. From the right, left.', 'Keep off the salt! Stand at the front and attack to chop bramble hedges.'],
      failWord: 'SNAIL SULKS!', easier: 'The snail had a nap. It takes more care now.', winWord: 'CABBAGE CENTRAL!', winSub: 'The driver accepts her tip',
      build(root) {
        snail = group(root);
        deckModel(snail, (b, l) => {                     // the howdah on top of the shell
          roundDeck(b, 4.45, 0, .34, ['#c89458', '#b8844a', '#d0a064'], 'wood', .74);
          for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; b.box(Math.sin(a) * 4.7, .1, Math.cos(a) * 4.7, 1.26, .34, .32, i % 2 ? '#e85a5a' : '#fff2d8', 'cloth', 0, a, 0); if (i % 3 === 0 && !(i > 9 && i < 15)) { b.box(Math.sin(a) * 4.75, .6, Math.cos(a) * 4.75, .18, .8, .18, '#c8a050', 'metal'); l.box(Math.sin(a) * 4.75, 1.1, Math.cos(a) * 4.75, .26, .26, .26, '#fff2a8', 'plain', .785, .785, 0); } }
          loop(b, 0, .006, 0, 2.2, 28, .14, '#8a5a3a');
        });
        chevrons = group(snail, 0, .03, -2.2);
        for (const s of [-1, 1]) { const c = arrow(chevrons, s < 0 ? '#ffd23d' : '#6ad0ff', .9); c.position.set(s * 1.9, 0, -.3); c.rotation.y = -s * Math.PI / 2; }
        shell = group(root);
        model(shell, (b, l) => {                         // a great spiral shell under the deck
          b.box(0, -.75, .2, 8, .9, 8, '#c87a48', 'bone', 0, .785, 0); b.box(0, -.76, .2, 8, .9, 8, '#c87a48', 'bone');
          const wide = z => 11 * Math.sqrt(1 - Math.min(.8, ((z - .6) / 6.4) ** 2));
          for (let i = 0; i < 12; i++) {                 // rounded in slices, banded like a real shell
            const z = -4.4 + i * .91, w = wide(z), h = 7.6 * (w / 11) ** 1.7;
            b.box(0, -.75 - h / 2 - (i % 2) * .006, z, w, h, .93, i % 3 === 1 ? '#c07040' : '#dc9054', 'bone');
            b.box(0, -.95 - h - .2, z, w * .7, .46, .9, '#c07040', 'bone'); b.box(0, -1.9 - (i % 2) * .05, z, w + .24, .3, .34, '#ffd8a0', 'bone');
          }
          for (const s of [-1, 1]) { for (let i = 0; i < 44; i++) { const a = i * .36, r = .3 + i * .072, z = .6 + Math.cos(a) * r; b.box(s * (wide(z) / 2 + .14 + (i % 2) * .02 + i * .001), -3.9 + Math.sin(a) * r, z, .34, .7, .86 + r * .1, i % 2 ? '#8a4a30' : '#a05a38', 'bone', -a, 0, 0); } l.box(s * 5.72, -3.9, .6, .2, .7, .7, '#ffd27a', 'plain', .785); }
        });
        const skin = '#8ad0a8', belly = '#d8f4d0';
        model(root, (b) => {                             // the soft long foot and tail
          for (let i = 0; i < 12; i++) { const z = -5.6 + i * 1.35, w = 6 - Math.max(0, i - 6) * .8; b.box(0, G + 1.3 - Math.max(0, i - 7) * .14, z, w, 2.4 - Math.max(0, i - 6) * .28, 1.4, i % 2 ? skin : '#7cc49c', 'fur'); b.box(0, G + .25, z, w + 1, .4, 1.42, belly, 'fur'); }
          for (let i = 0; i < 14; i++) b.box((noise(i, 1) - .5) * 5.2, G + 2.5, -5 + i * .7, .5, .16, .5, '#68a884', 'fur', 0, i, 0);
        }, false);
        head_ = group(root, 0, G + 3, -7.2);
        model(head_, (b, l) => {
          b.box(0, 1.2, -.6, 3.8, 3.2, 2.6, skin, 'fur'); b.box(0, 3, -1.4, 4.2, 2.6, 3, skin, 'fur'); b.box(0, 2.3, -3, 3.4, 1.2, .5, belly, 'fur');
          l.box(0, 2.6, -2.95, 2, .2, .1, '#3a5a48'); for (const s of [-1, 1]) { l.box(s * 1.1, 2.8, -2.95, .3, .44, .1, '#3a5a48'); l.box(s * 1.5, 2.45, -2.93, .7, .34, .08, '#ff9ab0'); }
        });
        stalks = [-1, 1].map(s => {
          const g_ = group(head_, s * 1.2, 4.2, -1.6);
          model(g_, (b, l) => { b.box(0, 1.1, 0, .5, 2.2, .5, skin, 'fur'); b.box(0, 2.6, 0, 1.3, 1.3, 1.3, '#ffffff'); l.box(0, 2.6, -.68, .7, .8, .08, '#1a1024'); l.box(.18, 2.85, -.74, .22, .22, .04, WHITE); l.box(0, 2.6, .68, .5, .5, .08, '#1a1024'); b.box(0, 3.3, 0, 1.45, .3, 1.45, skin, 'fur'); });
          return g_;
        });
        rod = group(root, 0, 0, SNAIL.BASE[1]);
        model(rod, (b) => { b.box(0, .5, 0, .9, 1, .9, '#7a5a3a', 'wood'); b.box(0, 1.2, 0, .4, .6, .4, '#c8a050', 'metal'); for (let i = 0; i < 11; i++) b.box(0, 1.4 + i * .2 - i * i * .004, -i * .62, .24 - i * .012, .24 - i * .012, .78, '#c89458', 'wood', .3 - i * .024, 0, 0); });
        lettuce = group(rod, 0, 2.6, -6.6);
        model(lettuce, (b, l) => { b.box(0, .7, 0, .05, 1.5, .05, '#f4ecd8', 'cloth'); b.box(0, -.4, 0, 1.3, 1.2, 1.3, '#a8e060', 'leaf'); b.box(0, -.4, 0, 1.1, 1.4, 1.1, '#c0ec78', 'leaf', 0, .785, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.box(Math.sin(a) * .8, -.6, Math.cos(a) * .8, .9, 1, .2, '#7ac844', 'leaf', -.4, a, 0); } l.box(0, .4, 0, .3, .16, .3, '#f0ffc8'); });
        raincloud = model(root, (b, l) => { cloud(l, -6.5, 4.6, -7, 1.6, 2, ['#8aa8e0', '#c0d4f8', '#eef4ff']); for (let i = 0; i < 12; i++) l.box(-8 + noise(i, 2) * 3.4, 2.6 - noise(i, 3) * 3, -8 + noise(i, 4) * 2.4, .07, .5, .07, '#8ad8ff'); });
        ground = scroller(root, 18, 10, 45, slice);
        things.forEach((q, i) => views.push(q.type === 'salt' ? salt(root, q, i) : bramble(root)));
        goalView = model(root, (b, l) => {                // Cabbage Central: a mountain of greens under bunting
          veg(b, l, 0, -5, -6, 1); veg(b, l, 0, 5, -7, 2); veg(b, l, 0, 0, -10, 3); veg(b, l, 0, -10, -10, 4); veg(b, l, 0, 10, -10, 5);
          b.box(0, G + 6, -9, 4, 3, 4, '#a8dc70', 'leaf', 0, .6, 0);
          for (const s of [-1, 1]) b.box(s * 14, G + 6, -2, .7, 12, .7, '#e8d8b8', 'wood');
          for (let i = 0; i < 19; i++) { const x = -13.5 + i * 1.5; b.box(x, G + 11.4 - Math.sin(i / 18 * Math.PI) * 1.4, -2, .9, 1.1, .12, ['#e85a5a', '#ffd23a', '#5ab8e8'][i % 3], 'cloth', 0, 0, .785); }
        });
      },
      host(dt, hits) {
        const n = head(), [bx, bz] = SNAIL.BASE;
        for (const h of hits) {
          if (Math.hypot(h.x - bx, h.z - bz) < 2.3) { S[4] = clamp(S[4] + (h.x < bx ? 1 : -1), -1, 1); S[11]++; S[5] = 0; }
          else if (h.z < -1.2 && inReach()) S[9]++, S[10]++;
        }
        if (n > 1) { if (near(bx, bz, 2.4).length) S[5] = 0; else if ((S[5] += dt) > 3.5) S[4] = 0; }
        const q = things[S[8]], was = S[2];
        S[3] = clamp(S[3] + S[4] * 2.7 * dt, -SNAIL.HALF, SNAIL.HALF);
        let v = speed();
        const hp = toughness(), stuck = q?.type === 'bramble' && S[9] < hp && S[2] >= q.D - 3;
        if (stuck) { v = 0; if ((S[12] += dt) > 5) { S[12] = 0; S[6]++; S[7]++; S[9] = hp; } }
        S[2] = Math.min(END, S[2] + v * dt);
        if (SNAIL.CP.some(c => c > 0 && was < c && S[2] >= c)) S[6] = 0;
        if (q) {
          if (q.type === 'salt' && S[2] >= q.D - 6) { S[8]++; if (Math.abs(q.x - S[3]) < (S[1] >= 2 ? q.r * .5 : q.r) + 3) { S[6]++; S[7]++; } }
          else if (q.type === 'bramble' && S[2] >= q.D - 2.9 && S[9] >= hp) { S[8]++; S[9] = 0; S[12] = 0; }
        }
        if (S[6] >= 3 && S[1] >= 4) S[6] = 0;             // a snail past caring about salt
        if (S[6] >= 3) {
          const c = [...SNAIL.CP].reverse().find(v_ => v_ <= S[2]) ?? 0;
          S[1]++; S[2] = c; S[3] = 0; S[4] = 0; S[6] = 0; S[9] = 0; S[12] = 0;
          S[8] = things.findIndex(t => t.D > c + 8);
        }
        if (S[2] >= END && !S[13]) S[13] = .01;
      },
      react(P) {
        if (S[11] > P[11]) { beep(S[4] > 0 ? 700 : 520); tone(200, 340, .2, 'sine', .1); ctx.floatText(0, 2.8, SNAIL.BASE[1], S[4] > 0 ? 'RIGHT >' : S[4] < 0 ? '< LEFT' : 'AHEAD', '#c8f08a'); puff(vr * 3, 2.4, -9.6, ['#a8e060', '#f0ffc8'], 12, 3, 2, .2); }
        if (S[10] > P[10]) { tone(500, 160, .14, 'sawtooth', .13); ctx.shake(.2); puff(0, 0, -9, ['#6a3a5a', '#3a8a44', '#f4e8d0'], 26, 6, 4, .22); const q = things[S[8]]; if (q && S[9] >= toughness()) { chime(523); ctx.floatText(0, 3.4, -7, 'CHOPPED!', GOLD); puff(0, 1, -8, ['#ff3a6a', '#6a3a5a', '#3a8a44'], 60, 9, 6, .3); } }
        if (S[7] > P[7]) { ctx.shake(.6); thud(); tone(300, 90, .6, 'triangle', .12); puff(0, -2, -5, [WHITE, '#d8f4d0'], 40, 7, 4, .26); if (S[1] === P[1]) ctx.floatText(0, 3, -2, P[12] > 3 ? 'OUCH, THORNS!' : 'SALT! EEK!', RED); }
        const q = things[S[8]];
        if (q?.type === 'bramble' && q.D - P[2] > 16 && q.D - S[2] <= 16) { ctx.callout('BRAMBLES AHEAD!'); beep(880); ctx.say('Nib', 'Get to the front and chop!', GOLD); }
      },
      view(dt, t) {
        const q = things[S[8]], stuck = q?.type === 'bramble' && S[9] < toughness() && S[2] >= q.D - 3.05;
        const go = S[0] === 1 && S[2] < END && !stuck ? 1 : 0;
        vd = Math.abs(S[2] - vd) > 8 ? S[2] : damp(vd + speed() * dt * go, S[2], 5, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 8, dt); vr = damp(vr, S[4], 6, dt);
        ground(vd, -vx, 0);
        things.forEach((o, i) => {
          const z = -(o.D - vd) - 3.5, v = o.type === 'salt' ? views[i] : views[i].g;
          v.visible = z > -115 && z < 14;
          if (!v.visible) return;
          v.position.set((o.x ?? vx) - vx, o.type === 'salt' ? G : -3.4, z - (o.type === 'salt' ? 3 : 2.6));
          if (o.type === 'bramble') {
            const done = i < S[8] || (i === S[8] && S[9] >= toughness()), open = clamp(done ? .25 + (vd - (o.D - 3)) * .5 : 0, 0, 1);
            views[i].halves.forEach((h, k_) => { h.position.set((k_ ? 1 : -1) * open * 9, -open * 3, 0); h.rotation.z = (k_ ? -1 : 1) * open * .7; });
            const left = toughness() - (i === S[8] ? S[9] : 0);
            views[i].berries.forEach((b_, j) => b_.visible = !done && j < left);
          }
        });
        rod.rotation.y = -vr * .42; lettuce.rotation.z = Math.sin(t * 2.2) * .12 - (S[4] - vr) * .5;
        chew += dt * (go ? 1 : 3);
        head_.rotation.y = -vr * .3; head_.position.z = -7.2 + Math.sin(chew * 3) * .18; head_.position.x = vr * .8;
        stalks.forEach((s, i) => { s.rotation.z = (i ? -1 : 1) * .2 - vr * .25 + Math.sin(t * 1.7 + i * 2) * .1; s.rotation.x = -.25 + Math.sin(t * 2.3 + i) * .12 + (stuck ? .4 : 0); });
        shell.position.y = Math.sin(vd * 1.4) * .05; shell.rotation.z = Math.sin(vd * .7) * .006;
        const z = -(END - vd) - 12; goalView.visible = z > -150; goalView.position.set(-vx * clamp((END - vd) / 40, 0, 1), 0, z);
        raincloud.visible = cloudOn();
        chevrons.visible = S[0] < 2;
      },
      hud() { const q = hedge(); return inReach() ? `Chop the brambles! (${toughness() - S[9]} left)` : `Rod: ${S[4] > 0 ? 'right >' : S[4] < 0 ? '< left' : 'ahead'} - ${Math.round(S[2] / END * 100)}%${S[6] ? '  sulk ' + S[6] + '/3' : ''}`; },
      target() {
        const q = things[S[8]];
        if (!q) return { x: 0, y: 1, z: -12 };
        if (q.type === 'bramble') return q.D - S[2] < 16 ? { x: 0, y: 1, z: -8 } : { x: 0, y: 1, z: -12 };
        return { x: q.lane - S[3], y: G + 1, z: -(q.D - S[2]) - 6 };
      },
      centre: () => ({ x: 0, y: 0, z: -9 }),
      camera: () => S[13] > 0 ? view(0, 0, -7, 22, .48, 0) : view(0, -.5, -3.4, 16.5, .74, .25)
    });
  }
  DEFS.snail_taxi = { name: 'Snail Taxi', hint: 'Bonk the lettuce rod to steer. Chop brambles up front', items: ['pocket_cloud'], seconds: 100, stage: snailStage, make: snailMake };

  /* ================= 9. marble_roll: walk a giant marble round a sleeping child's floor ================= */
  const MARB = { HOOPS: 10, GAP: 27, R: 5.4, G: -11.4 };
  function marbleStage() {
    return stageMap({
      name: 'Marble Walk', line: 'Best marble in the whole toy box. Borrow it.', floorY: -16, start: [0, 0, 0],
      sky: ['#221648', '#d88a7a'], fog: [50, 140], sun: '#ffe2b0', light: [.95, .84, .86], abyss: 'dark', colors: ['#2a1c30', '#3a2840', '#6a4a60'], air: ['#ffe2b0', '#c8b8ff'],
      pieces: [{ k: 'disc', id: 'saddle', x: 0, y: 0, z: 0, r: 3.5, hide: true }],
      art(a) {
        for (let i = 0; i < 9; i++) {                    // the far wall: shelves of toys, and a window with the moon
          const x = -88 + i * 22 + a.rr(-3, 3), z = -116;
          if (i === 4) {
            a.far(x, 8, z - 1, 26, 34, 1, '#e8d8c0', 'wood').glow(x, 8, z - .3, 22, 30, .4, '#2a3a7a').far(x, 8, z + .4, 1, 31, .6, '#e8d8c0', 'wood').far(x, 8, z + .4, 23, 1, .6, '#e8d8c0', 'wood');
            a.glow(x + 6, 16, z + .2, 5, 7, .3, '#fff6d0').glow(x + 6, 16, z + .3, 7, 5, .3, '#fff6d0');
            for (let k = 0; k < 14; k++) a.glow(x + a.rr(-10, 10), a.rr(-4, 21), z + .1, .5, .5, .1, '#ffffff', 0, 0, .785);
            continue;
          }
          a.far(x, 4, z - 1, 17, 36, 2, '#8a5a4a', 'wood');
          for (let s = 0; s < 4; s++) {
            const y = -10 + s * 9;
            a.far(x, y, z + .6, 18, .9, 3, '#c89458', 'wood');
            for (let k = 0; k < 4; k++) { const c = a.pick(['#e85a5a', '#5ab8e8', '#ffd23a', '#6ac86a', '#c88aff']), h = a.rr(2, 6.4); a.far(x - 6 + k * 4, y + .5 + h / 2, z + .8, a.rr(1.6, 3), h, 2, c, a.pick(['cloth', 'wood', 'metal'])); if (k % 2) a.far(x - 6 + k * 4, y + 1.3 + h, z + .8, 1.8, 1.8, 1.8, shade(c, 1.2), 'fur'); }
          }
        }
        a.sparkle(0, 1, -10, 12, ['#ffe2b0', '#c8b8ff'], 2, -.15);
      }
    });
  }
  function marbleMake(params, stage, R) {
    const { rr, side, pick } = seeded(R), G = MARB.G, N = MARB.HOOPS;
    const hoops = [{ x: 0, z: 0 }], drains = [], bumps = [];
    let x = 0, turn = side();
    for (let k = 0; k < N; k++) {
      const px = x, z = -MARB.GAP * (k + 1);
      x = clamp(x + turn * rr(6, 13), -22, 22); turn = R() < .75 ? -turn : turn;
      hoops.push({ x, z });
      const mx = (px + x) / 2, mz = z + MARB.GAP / 2, dx = x - px, dz = -MARB.GAP, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
      if (k > 0) for (const s of [-1, 1]) drains.push({ x: mx + nx * s * rr(9, 10.5), z: mz + nz * s * rr(9, 10.5) });
      bumps.push({ x: x + side() * rr(10, 12), z: z + rr(-3, 6), kind: pick(['block', 'top', 'duck']), seg: k });
    }
    const S = new Array(10).fill(0);
    const hoopViews = [], drainViews = [], bumpViews = [], tiles = [], dots = [];
    let marble, saddle, pointer, goalView, vx = 0, vz = 0, spinX = null;

    const loaded = () => !!ctx.has?.('loaded_die');
    const tol = () => (loaded() ? 6 : 4.4) + (S[1] >= 2 ? 1.4 : 0) + clamp((S[8] - 30) * .1, 0, 5);
    const next = () => hoops[Math.min(N, S[6] + 1)];

    function sphere(w, l, r) {                           // a glass marble: banded shell with swirls inside the glaze
      const lats = 16, lons = 26;
      for (let i = 0; i < lats; i++) {
        const a = -Math.PI / 2 + (i + .5) / lats * Math.PI, y = Math.sin(a) * r, rad = Math.cos(a) * r, n = Math.max(6, Math.round(lons * Math.cos(a)));
        for (let j = 0; j < n; j++) {
          const b = (j + .5) / n * TAU, swirl = Math.sin(b * 2 + a * 4.2), ribbon = Math.sin(b * 3 - a * 5 + 1.7);
          const c = swirl > .72 ? '#fff6e8' : swirl > .4 ? '#ff8a4a' : ribbon > .8 ? '#ffd23a' : (i + j) % 2 ? '#1a9ab0' : '#20a8bc';
          w.box(Math.sin(b) * rad * .97, y * .97, Math.cos(b) * rad * .97, rad * TAU / n * 1.08 + .1, r * Math.PI / lats * 1.12, r * .12, c, 'plain', -a, b, 0);
        }
      }
      for (const [a, b] of [[.9, .6], [-.5, 3.4], [.2, 5]]) l.box(Math.sin(b) * Math.cos(a) * r * 1.035, Math.sin(a) * r * 1.035, Math.cos(b) * Math.cos(a) * r * 1.035, .7, .9, .08, '#ffffff', 'plain', -a, b, .4);
    }
    function hoopModel(p, k) {
      const g = group(p);
      const make = (c, lit) => model(g, (b, l) => {
        for (let i = 0; i < 22; i++) { const a = (i + .5) / 22 * Math.PI; (lit || i % 2 === 0 ? l : b).box(Math.cos(a) * 8.2, Math.sin(a) * 12.4, 0, .9, 1.9, .9, i % 2 ? c : '#ffffff', 'plain', 0, 0, Math.atan2(Math.cos(a) * 12.4, -Math.sin(a) * 8.2) + 0); }
        for (const s of [-1, 1]) { b.box(s * 8.2, .5, 0, 2, 1, 2, '#c84a4a', 'wood'); b.box(s * 8.2, 1.2, 0, 1.4, .5, 1.4, '#ffd23a', 'wood'); }
        b.box(0, 13.4, 0, 2.8, 2, .4, '#8a5a3a', 'wood');
        for (let d = 0; d < k; d++) l.box(-1 + (d % 5) * .5 + (k < 5 ? (5 - k) * .25 : 0), 13.8 - Math.floor(d / 5) * .8 - (k < 6 ? .4 : 0), .26, .32, .32, .08, c, 'plain', 0, 0, .785);
      });
      return { g, idle: make('#8a8ab8', false), now: make('#ffd23a', true), done: make('#5aff8a', false) };
    }

    return event(S, {
      who: 'Nib', color: '#8ae8ff', title: 'MARBLE WALK', sub: 'Stand on a side and the marble rolls that way', go: 'ROLL OUT!', wait: 4.5,
      lines: ['We are on a marble! Walk to one side and it rolls that way.', 'Roll through all ' + N + ' hoops in order. Keep away from the floor drains!'],
      failWord: 'DOWN THE DRAIN!', easier: 'The hoops stretch a little wider now.', winWord: 'SWISH!', winSub: 'The marble is returned, barely scratched',
      build(root) {
        for (let i = 0; i < 36; i++) tiles.push(model(root, (b, l) => {
          const col = i % 6, row = Math.floor(i / 6), rug = (col + row) % 2;
          if (rug) { b.box(0, -.3, 0, 30, .6, 30, '#b87a48', 'wood'); for (let k = 0; k < 6; k++) { b.box(-12.5 + k * 5, .012, 0, .16, .02, 30, '#7a4a2a', 'wood'); b.box(-10 + k * 5, .014, -13 + noise(i, k) * 26, 4.8, .02, .16, '#7a4a2a', 'wood'); } }
          else {
            b.box(0, -.3, 0, 30, .6, 30, '#7a4a8a', 'cloth'); b.box(0, .012, 0, 24, .02, 24, '#e8c878', 'cloth'); b.box(0, .02, 0, 20, .02, 20, '#c85a6a', 'cloth'); b.box(0, .03, 0, 9, .02, 9, '#e8c878', 'cloth', 0, .785, 0); b.box(0, .04, 0, 5, .02, 5, '#4a8ab0', 'cloth', 0, .785, 0);
            for (let k = 0; k < 10; k++) for (const s of [-1, 1]) b.box(-13.5 + k * 3, .02, s * 15.0 - s * .5, 1.4, .02, 1, '#e8c878', 'cloth');
          }
          if (noise(i, 7) > .55) { const x_ = noise(i, 8) * 20 - 10, z = noise(i, 9) * 20 - 10; b.box(x_, .25, z, 3.4, .5, .5, ['#ffd23a', '#6ac86a', '#5ab8e8'][i % 3], 'wood', 0, i, 0); b.box(x_ + Math.cos(i) * 1.9, .25, z - Math.sin(i) * 1.9, .6, .4, .4, '#e8d0a0', 'wood', 0, i, 0); }
        }));
        marble = group(root, 0, -MARB.R - .3, 0);
        model(marble, (b, l) => sphere(b, l, MARB.R));
        saddle = group(root);
        deckModel(saddle, (b, l) => {                     // a level little deck riding on brass rollers
          roundDeck(b, 3.55, 0, .26, ['#d8a864', '#c89454'], 'wood', .71);
          for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; b.box(Math.sin(a) * 3.78, .02, Math.cos(a) * 3.78, 1.02, .3, .34, i % 2 ? '#c8a050' : '#e0b860', 'metal', 0, a, 0); if (i % 6 === 3) { b.box(Math.sin(a) * 3.7, -.6, Math.cos(a) * 3.7, .3, 1.1, .3, '#8a6a3a', 'metal', -.3, a, 0); b.box(Math.sin(a) * 3.55, -1.25, Math.cos(a) * 3.55, .7, .7, .45, '#4a4a5a', 'metal', .5, a, 0); l.box(Math.sin(a) * 3.95, .32, Math.cos(a) * 3.95, .24, .24, .24, '#fff2a8', 'plain', .785, a, .785); } }
          loop(b, 0, .007, 0, 2.55, 30, .12, '#8a5a3a');
          for (let i = 0; i < 4; i++) l.box(Math.sin(i * TAU / 4) * 3.1, .008, Math.cos(i * TAU / 4) * 3.1, .34, .008, .34, '#8ae8ff', 'plain', 0, .785, 0);
        });
        pointer = group(root, 0, .06, 0);
        arrow(pointer, '#fff2a8', 1.2).position.z = 2.2;
        for (let k = 1; k <= N; k++) hoopViews.push(hoopModel(root, k));
        drains.forEach((q, i) => drainViews.push(model(root, (b, l) => {
          b.box(0, .06, 0, 5.4, .05, 5.4, '#1a1020', 'plain'); b.box(0, .065, 0, 5.4, .05, 5.4, '#1a1020', 'plain', 0, .785, 0); b.box(0, .1, 0, 3.6, .05, 3.6, '#000008', 'plain', 0, i, 0);
          for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; b.box(Math.sin(a) * 3.55, .22, Math.cos(a) * 3.55, 1.5, .34, .8, k % 2 ? '#8a8a9a' : '#6a6a7a', 'metal', 0, a, 0); }
          for (let k = -2; k <= 2; k++) b.box(k * 1.2, .2, 0, .22, .14, 6 - Math.abs(k) * 1.2, '#9a9aaa', 'metal');
          for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; l.box(Math.sin(a) * 4.3, .08, Math.cos(a) * 4.3, .9, .04, .3, '#ff4a6a', 'plain', 0, a, 0); }
        })));
        bumps.forEach((q, i) => bumpViews.push(model(root, (b, l) => {
          if (q.kind === 'block') for (const [x_, y, z, c] of [[-1.2, 1.5, 0, '#e85a5a'], [1.6, 1.3, .6, '#5ab8e8'], [.1, 4.2, .2, '#ffd23a']]) { b.box(x_, y, z, 2.8, 2.8, 2.8, c, 'wood', 0, x_ * .3, 0); b.box(x_, y, z + 1.42, 1.7, 1.7, .08, '#fff2d8', 'wood'); l.box(x_, y, z + 1.5, .5, 1.2, .04, shade(c, .8)); }
          else if (q.kind === 'top') { for (let k = 0; k < 9; k++) { const w = k < 6 ? .6 + k * .85 : 5.6 - (k - 5) * 1.3; b.box(0, .4 + k * .6, 0, w, .6, w, ['#c88aff', '#ffd23a', '#6ac86a'][k % 3], 'metal', 0, k * .4, 0); } b.box(0, 6.6, 0, .5, 2, .5, '#8a5a3a', 'wood'); }
          else { b.box(0, 2, 0, 4.4, 3.4, 5, '#ffd23a', 'cloth'); b.box(0, 5, 1.2, 2.8, 2.8, 2.8, '#ffd23a', 'cloth'); b.box(0, 4.7, 3, 1.6, .7, 1.2, '#ff8a2a'); for (const s of [-1, 1]) { l.box(s * .7, 5.6, 2.62, .45, .55, .08, '#201018'); b.box(s * 2.35, 2.2, -.3, .4, 2, 3, '#f8c01a', 'cloth'); } b.box(0, 3.4, -2.8, 2, 1.4, .8, '#ffd23a', 'cloth', -.5); }
        })));
        for (let i = 0; i < 14; i++) dots.push(model(root, (b, l) => l.box(0, .12, 0, .55, .1, .55, '#fff2a8', 'plain', 0, .785, 0)));
        goalView = model(root, (b, l) => {                // the toy chest the marble lives in
          b.box(0, 3.5, -9, 16, 7, 8, '#c8704a', 'wood'); for (const s of [-1, 0, 1]) b.box(s * 7.4, 3.5, -9, 1, 7.4, 8.4, '#e0b040', 'metal'); b.box(0, 7.2, -9, 16.6, .5, 8.6, '#e0b040', 'metal');
          b.box(0, 11, -13.6, 16.4, 7.4, 1, '#d8805a', 'wood', -.35); l.box(0, 5, -4.95, 1.6, 2, .1, '#ffd23a'); l.box(0, 7.6, -9, 14, .5, 6, '#fff2a8');
          for (const [x_, c] of [[-5, '#5ab8e8'], [0, '#e85a8a'], [5, '#6ac86a']]) { b.box(x_, 8.4, -9, 2.6, 2.6, 2.6, c, 'cloth', .3, x_, .2); l.box(x_ - .5, 8.8, -7.6, .4, .4, .08, WHITE); l.box(x_ + .5, 8.8, -7.6, .4, .4, .08, WHITE); }
        });
      },
      host(dt) {
        const [lx, lz] = lean(2.5, 2.5);
        S[4] += lx * 10 * dt; S[5] += lz * 10 * dt;
        const drag = Math.exp(-1.15 * dt); S[4] *= drag; S[5] *= drag;
        const v = Math.hypot(S[4], S[5]), top = S[1] >= 2 ? 6 : 7;
        if (v > top) { S[4] *= top / v; S[5] *= top / v; }
        S[2] += S[4] * dt; S[3] += S[5] * dt;
        // stay on the bedroom floor
        const lo = next().z - 14, hi = hoops[S[6]].z + 14;
        if (Math.abs(S[2]) > 30) { S[2] = clamp(S[2], -30, 30); S[4] *= -.5; }
        if (S[3] > hi || S[3] < lo) { S[3] = clamp(S[3], lo, hi); S[5] *= -.5; }
        for (const q of bumps) {
          const dx = S[2] - q.x, dz = S[3] - q.z, d = Math.hypot(dx, dz), min = 5.2;
          if (d < min && d > .01) { S[2] = q.x + dx / d * min; S[3] = q.z + dz / d * min; S[4] = dx / d * 7; S[5] = dz / d * 7; S[7]++; }
        }
        if (drains.some(q => Math.hypot(S[2] - q.x, S[3] - q.z) < (S[1] >= 2 ? 2.4 : 3.3))) {
          const h = hoops[S[6]]; S[1]++; S[2] = h.x; S[3] = h.z; S[4] = S[5] = 0;
        }
        const h = next();
        S[8] += dt;
        if (Math.hypot(S[2] - h.x, S[3] - h.z) < tol() && S[6] < N) { S[6]++; S[8] = 0; }
        if (S[6] >= N && !S[9]) S[9] = .01;
      },
      react(P) {
        if (S[6] > P[6]) { chime(440 * Math.pow(1.07, S[6]), .11); ctx.floatText(0, 3.2, 0, S[6] + ' OF ' + N, GOLD); puff(0, 1, -3, [GOLD, '#fff2a8', '#8ae8ff', '#ff8ab8'], 50, 9, 6, .22, 1.1, 6); }
        if (S[8] > 30 && P[8] <= 30) ctx.toast('That hoop seems to be getting bigger...');
        if (S[7] > P[7]) { tone(220, 660, .18, 'square', .12); ctx.shake(.35); puff(0, -3, 0, ['#ffd23a', WHITE], 20, 7, 3, .22); ctx.floatText(0, 2.8, 0, 'BOING!', '#ffd6a0'); }
        if (S[1] > P[1]) { tone(600, 80, .8, 'sine', .14); puff(0, -9, 0, ['#8ae8ff', '#1a1020'], 40, 6, 6, .3); }
      },
      view(dt, t) {
        const snap = Math.hypot(S[2] - vx, S[3] - vz) > 8;
        const ox = vx, oz = vz;
        if (snap) { vx = S[2]; vz = S[3]; }
        else { vx = damp(vx + S[4] * dt, S[2], 7, dt); vz = damp(vz + S[5] * dt, S[3], 7, dt); }
        const dx = snap ? 0 : vx - ox, dz = snap ? 0 : vz - oz, d = Math.hypot(dx, dz);
        if (d > 1e-4) { spinX ??= new THREE.Vector3(); spinX.set(dz / d, 0, -dx / d); marble.rotateOnWorldAxis(spinX, d / MARB.R); }
        tiles.forEach((g, i) => {
          const wrap = v => ((v % 180) + 180) % 180 - 90;
          g.position.set(wrap((i % 6) * 30 - vx), G, wrap(Math.floor(i / 6) * 30 - vz + 30) - 30);
        });
        const place = (o, q, far = 90) => { const x_ = q.x - vx, z = q.z - vz; o.visible = z > -far && z < 24 && Math.abs(x_) < 60; if (o.visible) o.position.set(x_, G, z); };
        hoopViews.forEach((h, i) => {
          const k = i + 1; place(h.g, hoops[k], 120);
          h.idle.visible = k > S[6] + 1; h.now.visible = k === S[6] + 1; h.done.visible = k <= S[6];
          h.g.scale.setScalar(loaded() && k > S[6] ? 1.14 : 1);
        });
        drains.forEach((q, i) => place(drainViews[i], q));
        bumps.forEach((q, i) => { place(bumpViews[i], q); bumpViews[i].rotation.y = q.kind === 'top' ? t * 3 : Math.atan2(-(q.x - vx), -(q.z - vz)) * .25; });
        const h = next(), ax = h.x - vx, az = h.z - vz, ad = Math.hypot(ax, az);
        pointer.visible = S[0] < 2 && S[9] === 0; pointer.rotation.y = Math.atan2(ax, az);
        dots.forEach((g, i) => {
          const u = (i + (t * 1.6) % 1) * 2.6 + 6.5;
          g.visible = loaded() && u < ad; if (g.visible) g.position.set(ax / ad * u, G, az / ad * u);
        });
        const gz = hoops[N].z - vz - 12; goalView.visible = gz > -130; goalView.position.set(hoops[N].x - vx, G, gz);
        saddle.rotation.set(vz === oz ? 0 : clamp(S[5] * .003, -.02, .02), 0, clamp(-S[4] * .003, -.02, .02));
      },
      hud() { return `Hoop ${Math.min(N, S[6] + 1)} of ${N} - lean to roll`; },
      target() { const h = next(); return { x: h.x - S[2], y: G + 4, z: h.z - S[3] }; },
      centre: () => ({ x: 0, y: 1, z: -5 }),
      camera: () => S[9] > 0 ? view(0, -4, -6, 30, .52, 0) : view(0, -2.4, -3.4, 19, .76, .2)
    });
  }
  DEFS.marble_roll = { name: 'Marble Walk', hint: 'Walk to one side of the marble to roll it through the hoops', items: ['loaded_die'], seconds: 90, stage: marbleStage, make: marbleMake };

  return DEFS;
}
