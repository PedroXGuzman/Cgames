// One-off events D: games, rhythm, building and the absurd. Each is its own stage plus a host-run mission.
// State rows: S[0] 0 waiting / 1 running / 2 done, S[1] start time, S[2] fails, S[3] end time, then per event.

export function createEventsD(ctx) {
  const THREE = ctx.THREE, kit = ctx.kit, TAU = Math.PI * 2, INTRO = 4.5;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = v => { const k = clamp(v, 0, 1); return k * k * (3 - 2 * k); };
  const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 999983; return h + 1; };
  const has = id => !!ctx.has?.(id);
  const portrait = () => (globalThis.innerHeight ?? 0) > (globalThis.innerWidth ?? 1);
  const emit = (x, y, z, c, o) => ctx.emit?.(x, y, z, c, o);
  const tone = (...a) => ctx.tone?.(...a);
  const note = (f, d = .2, at = 0, wave = 'triangle', vol = .1) => tone(f, f, d, wave, vol, at);
  const fanfare = () => [392, 523, 659, 784, 1047].forEach((f, i) => note(f, .3, i * .11, 'square', .08));
  const oops = () => [330, 262, 196].forEach((f, i) => note(f, .22, i * .14, 'sawtooth', .09));
  const confetti = (x, y, z, n = 40) => emit(x, y, z, ['#ffd23d', '#ff5a8a', '#4ad8ff', '#8aff8a', '#ffffff'], { n, speed: 6, up: 7, g: 6, life: 1.6, size: .15 });
  const living = party => party.filter(p => p.alive !== false);
  const me = () => ctx.party()[0];
  const sting = (dmg, dx = 0, dz = 0, knock = 0) => { if (!(ctx.me?.dead > 0)) ctx.strike?.(dmg, dx, dz, knock); };

  /* ---------- models ---------- */
  // a group of kit blocks: b lit, l glowing
  function model(build, shadow = true) {
    const g = new THREE.Group(), b = kit.builder(2), l = kit.builder(2);
    build(b, l, g);
    const m = b.mesh(g, kit.MATS.body); if (m) m.castShadow = shadow;
    l.mesh(g, kit.MATS.glow);
    return g;
  }
  const part = (parent, x, y, z, build) => { const g = model(build ?? (() => {})); g.position.set(x, y, z); parent.add(g); return g; };
  // a rounded lump made of crossed blocks
  function orb(b, x, y, z, r, c, kind = 'plain') {
    b.box(x, y, z, r * 1.55, r * 1.55, r * 1.55, c, kind, 0, .785, 0);
    b.box(x, y, z, r * 1.98, r * 1.1, r * 1.1, c, kind); b.box(x, y, z, r * 1.1, r * 1.98, r * 1.1, c, kind); b.box(x, y, z, r * 1.1, r * 1.1, r * 1.98, c, kind);
  }
  // a ring of glowing dashes flat on the floor (opaque, so nothing is see-through)
  function ringMesh(r, color, n = 24, w = .14, fill = .7) {
    return model((b, l) => { for (let i = 0; i < n; i++) { const a = i / n * TAU; l.box(Math.sin(a) * r, 0, Math.cos(a) * r, TAU * r / n * fill, .03, w, color, 'plain', 0, a, 0); } }, false);
  }
  function arrowMesh(len, color) {
    return model((b, l) => {
      for (let d = .5; d < len - .3; d += .5) l.box(0, 0, d, .24, .03, .3, color);
      l.box(.22, 0, len - .22, .16, .03, .62, color, 'plain', 0, -.7, 0); l.box(-.22, 0, len - .22, .16, .03, .62, color, 'plain', 0, .7, 0);
    }, false);
  }
  // a little goblin figure (tokens, drummers, painted pawns)
  function goblinModel(hood, skin = '#5ac84a') {
    return model((b, l) => {
      b.box(-.15, .1, 0, .2, .2, .28, '#4a2f24', 'cloth'); b.box(.15, .1, 0, .2, .2, .28, '#4a2f24', 'cloth');
      b.box(0, .42, 0, .56, .46, .4, hood, 'cloth'); b.box(0, .24, 0, .6, .1, .44, '#3a2418'); b.box(0, .25, .23, .12, .1, .03, '#ffd23d', 'metal');
      b.box(-.36, .44, 0, .16, .36, .18, hood, 'cloth'); b.box(.36, .44, 0, .16, .36, .18, hood, 'cloth'); b.box(-.36, .22, .02, .15, .12, .17, skin); b.box(.36, .22, .02, .15, .12, .17, skin);
      b.box(0, .92, .02, .66, .52, .56, skin); b.box(-.46, .98, 0, .3, .14, .1, skin, 'plain', 0, 0, .25); b.box(.46, .98, 0, .3, .14, .1, skin, 'plain', 0, 0, -.25);
      for (const e of [-1, 1]) { l.box(e * .16, .98, .31, .15, .13, .02, '#fffbe0'); b.box(e * .14, .97, .325, .07, .09, .02, '#20140c'); }
      b.box(0, .86, .33, .12, .12, .1, '#48a83c'); b.box(0, .74, .305, .3, .05, .02, '#2a1408'); l.box(-.09, .755, .32, .06, .06, .02, '#ffffff');
      b.box(0, 1.22, -.02, .72, .14, .62, hood, 'cloth'); b.box(0, 1.34, -.1, .42, .14, .36, hood, 'cloth'); b.box(0, 1.44, -.2, .18, .14, .16, hood, 'cloth');
    });
  }

  /* ---------- the shared mission shell ---------- */
  function mission(m) {
    const S = m.S, root = new THREE.Group(), prev = S.slice();
    let shown = false, warned = false;
    m.root = root;
    m.win = () => { if (S[0] !== 2) { S[0] = 2; S[3] = ctx.time(); } };
    m.fail = () => { S[2]++; };
    return {
      setup() { ctx.stage.add(root); },
      update(dt) {
        const t = ctx.time(), party = ctx.party(), swings = ctx.swings?.() ?? [];
        if (!shown) { shown = true; ctx.banner?.(m.title, m.how, m.color); note(523, .15); note(784, .2, .14); if (m.itemLine) ctx.toast?.(m.itemLine); }
        if (ctx.isHost()) {
          if (S[0] === 0) { if (!S[1]) S[1] = t + INTRO; if (t >= S[1]) { S[0] = 1; m.begin?.(t, party); } }
          else if (S[0] === 1) m.host(dt, t, party, swings);
        }
        if (S[0] === 1 && !warned && prev[0] === 0) { warned = true; ctx.callout?.('GO!'); note(880, .25, 0, 'square', .09); }
        if (S[2] > prev[2]) {                               // a failed try: a little sting, never worse than that
          ctx.callout?.(m.failText ?? 'TRY AGAIN!'); oops(); ctx.shake?.(.3);
          if (ctx.me && !(ctx.me.dead > 0)) ctx.strike?.(22, 0, 0, 0);
          if (prev[2] < 5 && S[2] >= 5) { ctx.toast?.(m.easier); ctx.banner?.('GOING EASIER', m.easier, '#8affea'); }
        }
        const done = S[0] === 2 && prev[0] !== 2;
        if (done) { ctx.callout?.(m.winText); ctx.flash?.('#fff2a8'); ctx.shake?.(.5); fanfare(); }
        m.draw(dt, t, party, prev, done);
        for (let i = 0; i < S.length; i++) prev[i] = S[i];
      },
      state: () => S.map(v => Number.isInteger(v) ? v : Math.round(v * 1000) / 1000),
      apply(a) { if (Array.isArray(a)) for (let i = 0; i < S.length; i++) if (Number.isFinite(a[i])) S[i] = a[i]; },
      done: () => S[0] === 2 && ctx.time() >= S[3] + 2.6,
      setback: m.setback ? () => S[0] === 1 && m.setback(ctx.time()) !== false : undefined,      // the team loses ground
      peek: m.peek,
      hud: () => S[0] === 0 ? m.short : S[0] === 2 ? m.winText : m.hud(ctx.time(), ctx.party()),
      target: () => S[0] === 1 ? m.target?.(ctx.time(), ctx.party()) ?? null : null,
      camera: () => m.camera?.(ctx.time(), ctx.party()) ?? null,
      dispose() {
        ctx.stage.remove(root);
        root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); });
        ctx.pin?.(null); ctx.hideMe?.(false);
      }
    };
  }
  // a fixed north-facing view, centred between the local goblin and a point of the game
  function view(dist_, pitch, x, z, w = .5, y = .6, far = 1.4) {
    const p = me(), tall = portrait();
    return { dist: tall ? dist_ * far : dist_, pitch: tall ? pitch + .06 : pitch, yaw: 0, focus: { x: lerp(p.x, x, w), y: lerp(p.y + 1, y, w), z: lerp(p.z, z, w) } };
  }

  /* ---------- scenery helpers (art context a) ---------- */
  function cypress(a, x, y, z, s, leaf = ['#2f5a44', '#3d7050', '#24483a']) {
    const trunk = '#4a3428';
    for (let i = 0; i < 4; i++) a.box(x, y + i * 1.5 * s + .75 * s, z, (1.3 - i * .22) * s, 1.55 * s, (1.3 - i * .22) * s, trunk, 'bark', 0, i * .5, 0);
    for (let i = 0; i < 4; i++) a.box(x + Math.sin(i * 1.7) * .9 * s, y + .3 * s, z + Math.cos(i * 1.7) * .9 * s, .4 * s, .9 * s, .4 * s, '#3c2a20', 'bark', .4, i * 1.7, 0);
    [[4.2, 5.6], [3.4, 6.7], [2.4, 7.7], [1.2, 8.5]].forEach(([w, h], i) => {
      a.box(x, y + h * s, z, w * s, .9 * s, w * s, leaf[i % 3], 'leaf', 0, i * .6, 0);
      for (let k = 0; k < 6 - i; k++) { const an = k * 1.3 + i; a.box(x + Math.sin(an) * w * .46 * s, y + (h - .95 - (k % 3) * .25) * s, z + Math.cos(an) * w * .46 * s, .2 * s, (1.1 + (k % 3) * .4) * s, .2 * s, '#7aa06a', 'leaf'); }
    });
  }
  function lanternPole(a, x, y, z, h, c = '#ffd27a') {
    a.box(x, y + h / 2, z, .24, h, .24, '#4a3020', 'wood'); a.box(x, y + h + .06, z, .7, .12, .7, '#2a1a14', 'metal');
    a.glow(x, y + h + .4, z, .42, .56, .42, c); a.box(x, y + h + .76, z, .66, .16, .66, '#2a1a14', 'metal'); a.box(x, y + h + .94, z, .3, .2, .3, '#2a1a14', 'metal', 0, .785, 0);
    for (const e of [-1, 1]) for (const f of [-1, 1]) a.box(x + e * .23, y + h + .42, z + f * .23, .06, .62, .06, '#2a1a14', 'metal');
  }
  // bunting strung between two points
  function bunting(a, p, q, n = 14, cols = ['#ff5a6a', '#ffd23d', '#4ac8ff', '#8ae86a']) {
    const yaw = Math.atan2(-(q[2] - p[2]), q[0] - p[0]);
    for (let i = 0; i <= n; i++) {
      const k = i / n, sag = Math.sin(k * Math.PI) * .7, x = lerp(p[0], q[0], k), y = lerp(p[1], q[1], k) - sag, z = lerp(p[2], q[2], k);
      a.box(x, y, z, Math.hypot(q[0] - p[0], q[2] - p[2]) / n + .1, .05, .05, '#6a4a30', 'cloth', 0, yaw, 0);
      if (i < n) { a.box(x + (q[0] - p[0]) / n / 2, y - .25, z + (q[2] - p[2]) / n / 2, .36, .34, .04, cols[i % cols.length], 'cloth', 0, yaw, 0); a.box(x + (q[0] - p[0]) / n / 2, y - .5, z + (q[2] - p[2]) / n / 2, .18, .2, .035, cols[i % cols.length], 'cloth', 0, yaw, 0); }
    }
  }

  /* ================= 1. ogre volleyball ================= */
  // each side of the court climbs in two steps to a spike ledge
  const ledgeY = (x, z) => { const a = Math.abs(x); return z < 1 || z > 9 || a <= 7.5 ? 0 : a <= 8.3 ? .4 : a <= 9.1 ? .8 : 1.2; };
  function volleyStage() {
    return {
      name: 'The Mudge Cup', line: 'One ogre, one net, one very bright ball',
      theme: { sky: ['#33205e', '#ff9a62'], fog: [38, 110], sun: '#ffd08a', light: [1, .84, .7], air: ['#ffe9a0', '#ffb070'], abyss: { type: 'water', colors: ['#123a40', '#1f5a58', '#9ff0c0'] } },
      floorY: -4.5,
      palette: { top: '#c99a5c', side: '#8a5a34', under: '#4a3020', trim: '#f4e2bc', pattern: 'wood' },
      pieces: [
        { k: 'deck', x: 0, y: 0, z: 0, w: 15, d: 22, thick: .8, hold: 'pillar' },
        { k: 'block', x: 0, z: 0, w: 15.4, d: .34, y0: -.4, y1: 1.4, hide: true },
        ...[-1, 1].flatMap(s => [{ k: 'deck', x: s * 7.9, y: .4, z: 5, w: .8, d: 8, thick: 1.2 }, { k: 'deck', x: s * 8.7, y: .8, z: 5, w: .8, d: 8, thick: 1.6 }, { k: 'deck', x: s * 10.3, y: 1.2, z: 5, w: 2.4, d: 8, thick: 2 }])
      ],
      start: [0, 0, 7], checkpoints: [[0, 0, 7]], marks: { ogre: [0, 0, -6], court: [0, 0, 5] },
      art(a) {
        // court paint: two coloured halves and white lines, laid flush
        for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
          const x = -5.5 + i * 2.2;
          a.box(x, .002, 1.35 + j * 2.2, 2.16, .02, 2.16, (i + j) % 2 ? '#e8b868' : '#dca858', 'sand');
          a.box(x, .002, -1.35 - j * 2.2, 2.16, .02, 2.16, (i + j) % 2 ? '#5a9a6a' : '#4e8a5e', 'sand');
        }
        for (const s of [-1, 1]) {
          a.box(0, .012, s * 9.9, 13.5, .022, .18, '#fff6dc'); a.box(0, .013, s * .5, 13.5, .022, .14, '#fff6dc'); a.box(s * 6.7, .014, 0, .18, .022, 20, '#fff6dc');
        }
        // spike ledges: stilts below, a painted star on top, a flag at each end
        for (const s of [-1, 1]) {
          for (const z of [1.6, 8.4]) { a.box(s * 10.9, -3, z, .5, 4.6, .5, '#6a4428', 'wood'); a.box(s * 11.35, 2, z, .12, 1.8, .12, '#6a4428', 'wood'); a.box(s * 11.35, 2.7, z + .35, .06, .4, .6, '#ffd23d', 'cloth'); }
          for (let k = 0; k < 2; k++) a.box(s * 10.3, 1.214 + k * .003, 5, 1.5, .012, .5, '#ffd23d', 'plain', 0, k * 1.571 + .785);
        }
        // the net: posts off the sides, a mesh over the collision block
        for (const s of [-1, 1]) {
          a.box(s * 7.85, .6, 0, .42, 4.2, .42, '#6a4428', 'wood'); a.box(s * 7.85, 2.82, 0, .6, .24, .6, '#f4e2bc', 'wood');
          a.glow(s * 7.85, 3.1, 0, .34, .34, .34, '#ffd27a', .5, .785, .5);
        }
        a.box(0, 1.38, 0, 15.3, .16, .14, '#fff6dc', 'cloth'); a.box(0, .5, 0, 15.3, .07, .08, '#d8c090', 'cloth');
        for (let x = -7.4; x <= 7.41; x += .4) a.box(x, .92, 0, .045, .86, .045, '#e8d8b0', 'cloth');
        for (const y of [.72, .94, 1.16]) a.box(0, y, 0, 15.3, .045, .05, '#e8d8b0', 'cloth');
        for (let x = -7.2; x <= 7.21; x += 1.2) { a.box(x, 1.2, 0, .5, .24, .1, Math.round(x / 1.2) % 2 ? '#ff5a6a' : '#ffd23d', 'cloth'); }
        bunting(a, [-7.85, 3, 0], [-9, 4.2, -12], 16); bunting(a, [7.85, 3, 0], [9, 4.2, -12], 16); bunting(a, [-9, 4.2, -12], [9, 4.2, -12], 22);
        for (const s of [-1, 1]) {
          a.box(s * 9, 0, -12, .4, 9, .4, '#6a4428', 'wood');
          lanternPole(a, s * 8.2, -4.6, 10.6, 5.4);
          // spectator rafts with a tiered stand
          for (let r = 0; r < 3; r++) a.box(s * (13 + r * 1.3), -1.2 + r * .7, -1, 1.35, .5 + r * .05, 12 - r, r % 2 ? '#8a5a34' : '#9a6a3c', 'wood');
          for (let r = 0; r < 3; r++) a.box(s * (13 + r * 1.3), -3.2 + r * .35, -1, 1.2, 3.6 + r * .7, 11 - r, '#4a3020', 'wood');
          for (let k = 0; k < 5; k++) lanternPole(a, s * 17.2, -4.6, -6.4 + k * 2.8, 6.4, k % 2 ? '#ffb070' : '#ffd27a');
        }
        // frog and snail fans who bob along
        for (let s = -1; s <= 1; s += 2) for (let r = 0; r < 3; r++) {
          const g = a.group(0, 0, 0, (b, l) => {
            for (let k = 0; k < 6 - r; k++) {
              const x = s * (13 + r * 1.3), z = -5.6 + k * 2 + r * .4, y = -.9 + r * .72, col = ['#6ac84a', '#c86ab0', '#e8a84a', '#4ab8c8'][(k + r + (s > 0 ? 1 : 0)) % 4];
              b.box(x, y + .25, z, .7, .5, .7, col, 'scale'); b.box(x, y + .6, z, .55, .3, .55, col, 'scale');
              for (const e of [-1, 1]) { b.box(x - s * .2, y + .86, z + e * .17, .24, .24, .24, col); l.box(x - s * .34, y + .88, z + e * .17, .03, .14, .14, '#fffbe0'); b.box(x - s * .36, y + .87, z + e * .17, .03, .07, .07, '#201018'); }
              b.box(x - s * .36, y + .46, z, .03, .07, .34, '#30101c');
              if ((k + r) % 3 === 0) { b.box(x - s * .42, y + .75, z + .42, .06, .8, .06, '#6a4428', 'wood'); b.box(x - s * .42, y + 1.15, z + .66, .04, .34, .44, '#ffd23d', 'cloth'); }
            }
          });
          a.anim((dt, t) => { g.position.y = Math.abs(Math.sin(t * (2.6 + r * .4) + s + r)) * .18; });
        }
        for (const [x, z, s] of [[-19, 6, 1.1], [19, 3, 1.2], [-22, -10, 1.4], [21, -13, 1.3], [-12, -22, 1.5], [13, -25, 1.7], [0, -31, 1.9], [-27, -26, 2], [28, -27, 1.8]]) cypress(a, x, -4.8, z, s);
        // the far shore and the setting sun
        for (const s of [-1, 1]) { a.box(s * 5, -.6, -12.5, .5, 9.4, .4, '#4a3020', 'wood'); a.box(s * 5, 4, -12.5, .8, .3, .6, '#6a4428', 'wood'); }
        for (let i = 0; i < 17; i++) a.far(-40 + i * 5, -3.6 + (i % 3) * .3, -41, 5.2, 2.6 + (i * 7 % 5) * .5, 3, i % 2 ? '#2a3c48' : '#223240', 'leaf');
        for (let i = 0; i < 4; i++) a.glow(0, 6 + i * .02, -44 - i * .1, 7 - i * 1.6, 2 + i * 1.7, .2, ['#ff7a4a', '#ff9a52', '#ffc060', '#ffe08a'][i]);
        for (let i = 0; i < 9; i++) a.sparkle(-14 + i * 3.5, -2.5, -14 + (i % 3) * 5, 2, ['#eaff8a', '#ffd27a'], .5, .3);
      }
    };
  }

  function volley(params, stage, R) {
    // [4] ours, [5] theirs, [6] launch time, [7] flight, [8..10] from x z y, [11,12] to x z, [13] side, [14,15] ogre x z,
    // [16] in flight, [17] power, [18] rally, [19] hits, [20] serve time
    const S = new Array(21).fill(0); S[10] = 3; S[14] = 0; S[15] = -6;
    const boots = has('galoshes'), rnd = Array.from({ length: 96 }, () => R()), extra = new THREE.Group();
    let k = 0; const next = () => rnd[(S[19] * 7 + S[4] * 11 + S[5] * 13 + k++) % 96];
    const solo = () => ctx.party().length < 2, hard = () => solo() || S[2] >= 5;
    const reachR = () => (boots ? 2.7 : 2) + (S[2] >= 5 ? .5 : 0);

    // the ogre
    const ogre = new THREE.Group(), legs = [], arms = [];
    const skin = '#8fae5a', dark = '#6e8c42', shirt = '#d8483a';
    for (const e of [-1, 1]) legs.push(part(ogre, e * .62, 1.25, 0, b => {
      b.box(0, -.45, 0, .7, .95, .75, '#5a4632', 'cloth'); b.box(0, -.98, .05, .6, .3, .65, skin); b.box(0, -1.14, .22, .82, .24, 1.05, dark);
      for (let i = -1; i <= 1; i++) b.box(i * .24, -1.14, .76, .17, .18, .14, '#e8e0c0', 'bone');
    }));
    const torso = part(ogre, 0, 1.25, 0, (b) => {
      b.box(0, .25, 0, 1.95, .55, 1.25, '#5a4632', 'cloth'); b.box(0, .52, 0, 2.05, .2, 1.34, '#3a2a1c'); b.box(0, .52, .69, .4, .3, .06, '#ffd23d', 'metal');
      b.box(0, 1.05, .08, 2.15, .9, 1.4, shirt, 'cloth'); b.box(0, 1.75, 0, 2.4, .6, 1.3, shirt, 'cloth');
      for (const y of [.86, 1.3, 1.74]) b.box(0, y, .02, 2.44, .16, 1.46, '#f4e2bc', 'cloth');
      b.box(0, 1.34, .76, .62, .5, .04, '#f4e2bc', 'cloth'); b.box(0, 1.34, .79, .14, .36, .03, '#3a2a6a'); b.box(-.08, 1.46, .795, .14, .1, .03, '#3a2a6a');
      b.box(0, 2.06, .5, 1.1, .24, .5, skin);
    });
    const head = part(torso, 0, 2.1, .1, (b, l) => {
      b.box(0, .55, 0, 1.45, 1.1, 1.2, skin); b.box(0, .14, .16, 1.62, .5, 1.12, skin); b.box(0, .98, .06, 1.25, .34, 1.05, skin);
      b.box(0, .84, .62, 1.3, .2, .22, dark); b.box(0, .55, .72, .42, .4, .3, dark); b.box(0, .48, .9, .28, .2, .1, '#c87a68');
      for (const e of [-1, 1]) {
        l.box(e * .34, .68, .62, .26, .2, .03, '#fffbe0'); b.box(e * .31, .66, .645, .1, .11, .02, '#20140c');
        b.box(e * .92, .6, -.05, .42, .34, .16, skin, 'plain', 0, 0, e * .35); b.box(e * 1.18, .74, -.05, .22, .2, .12, skin, 'plain', 0, 0, e * .5); b.box(e * .9, .42, .06, .1, .22, .1, '#ffd23d', 'metal');
        b.box(e * .5, .24, .76, .16, .46, .16, '#f4ead0', 'bone', 0, 0, -e * .16); b.box(e * .54, .5, .76, .12, .16, .12, '#f4ead0', 'bone');
      }
      b.box(0, .2, .72, .84, .12, .06, '#3a1420'); b.box(.16, .27, .74, .18, .15, .07, '#f4ead0', 'bone');
      b.box(0, 1.06, .02, 1.56, .22, 1.3, '#4ac8ff', 'cloth'); b.box(0, 1.06, .68, .3, .14, .04, '#ffffff', 'cloth');
      for (let i = -2; i <= 2; i++) b.box(i * .17, 1.32 - Math.abs(i) * .03, .05 - (i % 2) * .1, .12, .36, .14, '#6a3a20', 'fur', .2, 0, -i * .2);
    });
    for (const e of [-1, 1]) {
      const arm = part(torso, e * 1.48, 1.8, 0, b => {
        b.box(0, .02, 0, .72, .6, .84, shirt, 'cloth'); b.box(0, -.5, 0, .58, .75, .62, skin); b.box(0, -1.15, .1, .52, .7, .54, skin); b.box(0, -.9, .06, .66, .2, .66, '#f4e2bc', 'cloth');
        b.box(0, -1.72, .2, .82, .6, .74, dark); for (let i = -1; i <= 1; i++) b.box(i * .25, -2.02, .42, .2, .24, .3, skin); b.box(-e * .46, -1.62, .42, .22, .26, .3, skin);
      });
      arms.push(arm);
    }
    ogre.position.set(0, 0, -6);
    // the ball: a lantern egg with bands
    const ball = model((b, l) => {
      orb(l, 0, 0, 0, .4, '#fff6b0');
      b.box(0, 0, 0, .86, .14, .86, '#2ab8a8', 'metal'); b.box(0, 0, 0, .14, .86, .86, '#2ab8a8', 'metal'); b.box(0, .44, 0, .24, .14, .24, '#d8a830', 'metal'); b.box(0, -.44, 0, .24, .14, .24, '#d8a830', 'metal');
    }, false);
    const shade_ = model(b => { b.box(0, 0, 0, .7, .02, .7, '#3a2a20'); b.box(0, .001, 0, .7, .02, .7, '#3a2a20', 'plain', 0, .785, 0); }, false);
    const ringCol = boots ? '#ffe23d' : '#fff6b0';
    const mark = ringMesh(1.05, ringCol, 20, .16), closing = ringMesh(1, '#ffffff', 28, .1, .55), outer = ringMesh(1, boots ? '#ffc820' : '#6ae0ff', 36, .08, .5);
    const theirs = ringMesh(.9, '#ff6a5a', 16, .14);
    const aim = arrowMesh(2.4, '#8affc8');
    // score lamps over the far side
    const board = part(extra, 0, 4.6, -12.2, b => {
      b.box(0, 0, -.2, 10.4, 1.5, .3, '#4a3020', 'wood'); b.box(0, .85, -.2, 10.8, .2, .5, '#6a4428', 'wood'); b.box(0, -.85, -.2, 10.8, .2, .5, '#6a4428', 'wood');
      b.box(0, 0, 0, .2, 1.1, .08, '#f4e2bc');
      for (let i = 0; i < 5; i++) for (const e of [-1, 1]) b.box(e * (.9 + i * .9), 0, 0, .62, .72, .08, '#241810');
    });
    const lamps = [];
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) lamps.push(part(board, e * (.9 + i * .9), 0, .1, (b, l) => { l.box(0, 0, 0, .46, .56, .08, e < 0 ? '#5affa0' : '#ff6a4a'); l.box(-.08, .12, .05, .14, .14, .02, '#ffffff'); }));
    if (boots) for (const [x, z] of [[-6, 2.2], [6.1, 4.4], [-5.8, 8.4], [5.6, 9]]) part(extra, x, .02, z, (b, l) => {
      b.box(0, 0, 0, 1.3, .02, 1, '#8ad8e8'); l.box(.2, .012, .1, .5, .01, .08, '#eaffff');
      for (const e of [-1, 1]) { b.box(e * .22, .3, -.1, .28, .5, .3, '#ffd23d', 'cloth'); b.box(e * .22, .11, .08, .3, .18, .5, '#ffd23d', 'cloth'); b.box(e * .22, .57, -.1, .32, .07, .34, '#c89a20', 'cloth'); }
    });

    let swing = 0, sad = 0, cheer = 0;

    function launch(t, x0, z0, y0, x1, z1, side, T, power) {
      Object.assign(S, { 6: t, 7: T, 8: x0, 9: z0, 10: y0, 11: x1, 12: z1, 13: side, 16: 1, 17: power });
    }
    // where the ogre stands now (he drifts home while the ball is on your side)
    function ogreAt(t) {
      const u = S[16] ? clamp((t - S[6]) / S[7], 0, 1) : 1;
      if (S[13] === 1) { const d = dist(S[14], S[15], S[11], S[12]), go = Math.min(1, Math.max(0, (t - S[6] - .25)) * ogreSpeed() / Math.max(.01, d - .8)); return [lerp(S[14], S[11], go), lerp(S[15], S[12], go), go]; }
      const e = S[16] ? Math.min(1, u * 1.3) : 1;
      return [lerp(S[14], 0, e * .8), lerp(S[15], -6, e * .8), e];
    }
    const ogreSpeed = () => (hard() ? 2.7 : 3.5) * Math.max(.6, 1 - S[18] * .08);
    const reaches = () => dist(S[14], S[15], S[11], S[12]) <= (hard() ? 1.3 : 1.7) + ogreSpeed() * (S[7] - .35);
    // every third ball drops onto a ledge: climb up and spike it
    const spot = () => S[19] % 6 >= 4 ? [next() < .5 ? -10.2 : 10.2, 3 + next() * 4] : [(next() - .5) * 9, 2.6 + next() * 5];
    function serve(t) {
      const [x, z] = spot(), ox = S[14], oz = S[15];
      S[18] = 0;
      launch(t + 1.1, ox, oz + 1.2, 3.6, x, z, 0, (solo() ? 2.2 : 1.95) + (ledgeY(x, z) ? .6 : 0), 0);
    }
    function point(t, mine) {
      S[mine ? 4 : 5]++; S[16] = 0; S[20] = t + 1.8;
      if (S[4] >= 5) return m.win();
      if (S[5] >= 5) { m.fail(); S[4] = S[5] = 0; S[20] = t + 2.6; }
    }

    const m = {
      title: 'OGRE VOLLEYBALL', color: '#ffb347', S, how: 'Stand in the ring. Bonk the ball as the white ring closes!', short: 'Bonk the ball over. First to 5!',
      winText: 'THE MUDGE CUP IS YOURS!', failText: 'MUDGE TAKES THE SET!', easier: 'Mudge ties one arm behind his back',
      itemLine: boots ? 'Your galoshes splash: much bigger landing rings!' : null,
      begin(t) { serve(t); },
      setback(t) { S[4] = Math.max(0, S[4] - 2); S[16] = 0; S[20] = t + 2.4; m.fail(); },
      host(dt, t, party, swings) {
        if (!S[16]) { if (t >= S[20]) serve(t); return; }
        const land = S[6] + S[7];
        if (S[13] === 0) {
          const hit = swings.find(s => t >= land - .48 && t <= land + .32 && dist(s.x, s.z, S[11], S[12]) <= reachR());
          if (hit) {
            const power = Math.abs(t - land) < .2 || ledgeY(hit.x, hit.z) > 1 ? 1 : 0, [ox, oz] = ogreAt(t);
            const x = clamp(S[11] + (S[11] - hit.x) * 3.6 + (next() - .5) * 2.2, -6, 6), z = clamp(-5.4 - (hit.z - S[12]) * 2.6 + (next() - .5) * 3, -9.4, -2);
            S[14] = ox; S[15] = oz; S[18]++; S[19]++;
            launch(t, S[11], S[12], 1.3 + ledgeY(S[11], S[12]), x, z, 1, power ? 1.3 : 1.85, power);
          } else if (t > land + .34) point(t, false);
        } else if (t >= land) {
          if (reaches()) { const [x, z] = spot(); S[14] = S[11]; S[15] = S[12]; S[19]++; launch(t, S[11], S[12], 2.4, x, z, 0, Math.max(hard() ? 1.75 : 1.5, (solo() ? 2.15 : 1.9) - S[18] * .1) + (ledgeY(x, z) ? .65 : 0), 0); }
          else { S[14] = lerp(S[14], S[11], .7); S[15] = lerp(S[15], S[12], .7); point(t, true); }
        }
      },
      draw(dt, t, party, prev, won) {
        if (!extra.parent) { m.root.add(extra, ogre, ball, shade_, mark, closing, outer, theirs, aim); ctx.say?.('Mudge', 'No goblin has ever beat Mudge! Only one, and Mudge sat on him.', '#8fae5a'); }
        const flying = S[0] === 1 && S[16] === 1, u = flying ? (t - S[6]) / S[7] : 0;
        const [ox, oz] = ogreAt(t);
        ogre.position.x += (ox - ogre.position.x) * Math.min(1, dt * 10); ogre.position.z += (oz - ogre.position.z) * Math.min(1, dt * 10);
        const walking = Math.hypot(ox - ogre.position.x, oz - ogre.position.z) > .15;
        swing = Math.max(0, swing - dt * 2.2); sad = Math.max(0, sad - dt * .7); cheer = Math.max(0, cheer - dt * .6);
        legs.forEach((g, i) => g.rotation.x = walking ? Math.sin(t * 9 + i * Math.PI) * .55 : 0);
        torso.position.y = 1.25 + Math.abs(Math.sin(t * (walking ? 9 : 2.2))) * (walking ? .16 : .09) - sad * .25 + Math.abs(Math.sin(t * 8)) * cheer * .5;
        torso.rotation.x = .06 + sad * .45 - swing * .18; head.rotation.x = sad * .35 + Math.sin(t * 2.2) * .03;
        head.rotation.y = flying ? clamp((ball.position.x - ogre.position.x) * .1, -.6, .6) : Math.sin(t * .7) * .2;
        const oneArm = hard();
        arms.forEach((g, i) => {
          const e = i ? 1 : -1;
          if (oneArm && i === 0) { g.rotation.set(.85, 0, .45); return; }
          let x = -.15 + Math.sin(t * 2.2 + i) * .07, z = e * .16;
          if (flying && S[13] === 1 && u > .55) x = -1.2 - (u - .55) * 2.2;                       // winding up to return
          if (swing) x = -2.7 * swing + .5 * (1 - swing);
          if (cheer) { x = -2.9 + Math.sin(t * 10 + i * 3) * .4; z = e * .5; }
          if (sad) { x = -2.6 * sad; z = -e * .35 * sad; }
          g.rotation.set(x, 0, z);
        });
        // the ball and its telegraphs
        ball.visible = shade_.visible = S[0] === 1 && S[16] === 1;
        if (flying) {
          const k = clamp(u, 0, 1.08), H = S[13] ? 3 : 3.6, y1 = S[13] ? 2 : .5 + ledgeY(S[11], S[12]), ly = ledgeY(S[11], S[12]);
          if (u < 0) ball.position.set(ogre.position.x, 4.4 + Math.sin(t * 8) * .1, ogre.position.z + 1.4);
          else ball.position.set(lerp(S[8], S[11], k), Math.max(.45, lerp(S[10], y1, k) + 4 * H * k * (1 - k)), lerp(S[9], S[12], k));
          ball.rotation.x = t * 5; ball.rotation.z = t * 2;
          if (u > 0 && Math.random() < dt * 30) emit(ball.position.x, ball.position.y, ball.position.z, S[17] ? ['#ff7a3d', '#ffd23d'] : ['#fff6b0', '#8affe0'], { n: 1, speed: .4, up: .2, g: .5, life: .5, size: S[17] ? .22 : .12 });
        }
        shade_.position.set(ball.position.x, ledgeY(ball.position.x, ball.position.z) + .03, ball.position.z); shade_.scale.setScalar(clamp(1.4 - ball.position.y * .1, .45, 1.2));
        const mine = flying && S[13] === 0;
        mark.visible = outer.visible = mine; closing.visible = mine && S[6] + S[7] - t < 1.25;
        theirs.visible = flying && S[13] === 1;
        if (mine) {
          const left = S[6] + S[7] - t, near = Math.abs(left) < .42;
          const ly = ledgeY(S[11], S[12]); mark.position.set(S[11], ly + .05, S[12]); closing.position.set(S[11], ly + .07, S[12]); outer.position.set(S[11], ly + .045, S[12]);
          mark.scale.setScalar(near ? 1.14 : 1); closing.scale.setScalar(1.05 + Math.max(0, left) * 1.25); outer.scale.setScalar(reachR()); outer.rotation.y = t * .6;
        }
        if (theirs.visible) theirs.position.set(S[11], .05, S[12]);
        // show where your bonk would send it
        const p = party[0], d = dist(p.x, p.z, S[11], S[12]);
        aim.visible = mine && d < reachR() && d > .15;
        if (aim.visible) {
          const tx = clamp(S[11] + (S[11] - p.x) * 3.6, -6, 6), tz = clamp(-5.4 - (p.z - S[12]) * 2.6, -9.4, -2);
          aim.position.set(S[11], ledgeY(S[11], S[12]) + .09, S[12]); aim.rotation.y = Math.atan2(tx - S[11], tz - S[12]);
        }
        lamps.forEach((g, i) => g.visible = i < 5 ? i < S[4] : i - 5 < S[5]);
        if (S[6] !== prev[6] && S[16]) {
          if (S[13] === 1) { emit(S[8], 1.3, S[9], ['#fff', '#ffd23d'], { n: 22, speed: 5 }); ctx.ring?.(S[8], .1, S[9], '#fff2a8', 2.4, .35); note(S[17] ? 880 : 620, .12, 0, 'square', .12); if (S[17]) { ctx.floatText?.(S[8], 2.6, S[9], 'SMASH!', '#ff8c32'); ctx.shake?.(.2); } }
          else if (prev[13] === 1) { swing = 1; tone(160, 90, .18, 'square', .14); emit(S[8], 2.2, S[9], ['#fff', '#8fae5a'], { n: 16, speed: 5 }); }
          else { swing = .8; note(440, .12); }
        }
        if (S[4] > prev[4]) { sad = 1; confetti(S[11], 1, S[12], 26); note(784, .2); note(1047, .3, .12); ctx.floatText?.(S[11], 2.4, S[12], 'POINT!', '#5affa0'); ctx.say?.('Mudge', ['Sun was in Mudge eyes!', 'That ball cheated!', 'Mudge was not ready!'][S[4] % 3], '#8fae5a'); }
        if (S[5] > prev[5] && S[13] === 0) {                 // a dropped ball bursts: stand too near and it flings you
          const q = party[0], d = dist(q.x, q.z, S[11], S[12]);
          ctx.ring?.(S[11], .1, S[12], '#ff6a5a', 3.4, .4);
          if (d < 3.4) sting(18, (q.x - S[11]) / (d || 1), (q.z - S[12]) / (d || 1), 16);
        }
        if (S[5] > prev[5]) { cheer = 1; emit(S[11], .3, S[12], ['#9ff0c0', '#ffffff'], { n: 24, speed: 4, up: 4 }); tone(200, 80, .35, 'sawtooth', .1); ctx.floatText?.(S[11], 1.6, S[12], 'DROPPED!', '#ff6a5a'); }
        if (won) { sad = 1.4; for (let i = 0; i < 5; i++) confetti(-6 + i * 3, 3, -2 + (i % 2) * 4, 30); ctx.say?.('Mudge', 'Fine. Keep the ball. Mudge has a bigger one at home.', '#8fae5a'); }
        if (S[0] === 2) { cheer = 0; sad = 1; }
      },
      hud: () => `You ${S[4]} : ${S[5]} Mudge · bonk in the ring`,
      target: () => S[16] ? { x: S[11], y: ledgeY(S[11], S[12]), z: S[12] } : null,
      camera: () => view(15.5, .8, 0, -3, .55, 1.6)
    };
    return mission(m);
  }

  /* ================= 2. troll curling ================= */
  const HOUSE = -10, HACK = 6, FRIC = .55, SR = .68, THROWS = 4;      // troll first, goblins get the last stone
  // the ice: a high hack, a run down into a dip, then a climb to the house. Weak stones slide back.
  const iceY = z => z >= 5.2 ? 2.4 : z > 0 ? 2.4 * z / 5.2 : z >= -2 ? 0 : z > -4.5 ? .9 * (-2 - z) / 2.5 : .9;
  const slopeAt = z => (z > 0 && z < 5.2 ? 2.4 / 5.2 : z < -2 && z > -4.5 ? -.9 / 2.5 : 0) * -2.2;      // pull along z
  // where a straight throw of speed v comes to rest
  const restZ = v => { let z = HACK, vz = -v; for (let i = 0; i < 1500; i++) { const a = slopeAt(z), s = Math.abs(vz); if (s < .07 && Math.abs(a) <= FRIC) break; vz += a / 60; const n = Math.max(0, Math.abs(vz) - FRIC / 60); vz = Math.sign(vz) * n; z += vz / 60; if (z < -19.4) return -20; } return z; };
  const speedFor = tz => { let lo = 1, hi = 6; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (restZ(m) > tz) lo = m; else hi = m; } return (lo + hi) / 2; };
  const pack = (x, z) => Math.round((x + 8) * 100) * 10000 + Math.round((z + 30) * 100);
  const unpack = c => [Math.floor(c / 10000) / 100 - 8, (c % 10000) / 100 - 30];
  function curlStage() {
    return {
      name: 'Glacier Rink of Grunkle', line: 'The troll has never lost on home ice',
      theme: { sky: ['#071233', '#3d7fae'], fog: [40, 120], sun: '#cfeaff', light: [.8, .9, 1], air: ['#ffffff', '#bfe8ff'], abyss: { type: 'water', colors: ['#0a2440', '#12456c', '#a8ecff'] } },
      floorY: -4,
      palette: { top: '#c4e8f4', side: '#6fa8cc', under: '#3a688c', trim: '#ffffff', pattern: 'snow' },
      pieces: [
        { k: 'deck', x: 0, y: 2.4, z: 8.6, w: 12, d: 6.8, thick: 3 }, { k: 'ramp', a: [0, 0, 0], b: [0, 2.4, 5.2], w: 12, thick: 1 },
        { k: 'deck', x: 0, y: 0, z: -1, w: 12, d: 2, thick: 1 }, { k: 'ramp', a: [0, 0, -2], b: [0, .9, -4.5], w: 12, thick: 1 },
        { k: 'deck', x: 0, y: .9, z: -12.25, w: 12, d: 15.5, thick: 1.9 }
      ],
      start: [0, 2.4, 10], checkpoints: [[0, 2.4, 10]], marks: { house: [0, .9, HOUSE], hack: [0, 2.4, HACK] },
      art(a) {
        // the house: flush painted rings built from short arcs
        [[5.2, 4.2, '#3f86c8', 40], [4.2, 2.8, '#2a62b4', 34], [2.8, 1.5, '#f4fbff', 26], [1.5, .55, '#e0484e', 16]].forEach(([r1, r0, c, n], k) => {
          const rm = (r0 + r1) / 2;
          for (let i = 0; i < n; i++) { const an = i / n * TAU; a.box(Math.sin(an) * rm, .902 + k * .001 + (i % 2) * .0004, HOUSE + Math.cos(an) * rm, TAU * r1 / n + .06, .012, r1 - r0, c, 'snow', 0, an, 0); }
        });
        for (let i = 0; i < 3; i++) a.box(0, .908 + i * .0005, HOUSE, 1.02, .012, .42, '#ffd23d', 'snow', 0, i * TAU / 6, 0);
        for (const z of [-1, -5]) a.box(0, iceY(z) + .008, z, 11.4, .012, .16, '#e0484e');
        a.box(0, .007, -1, .07, .012, 2, '#7ab8da'); a.box(0, .907, -12.25, .07, .012, 15.4, '#7ab8da'); a.box(0, 2.407, 8.6, .07, .012, 6.6, '#7ab8da');
        a.box(0, 2.412, HACK + 1.1, 1.8, .02, .34, '#4a3a5a'); a.box(0, 2.413, HACK - .65, 1.8, .02, .12, '#e0484e');
        // arrows on the two slopes, so the hill reads at a glance
        for (const z of [1.3, 3, 4.6]) for (const s of [-1, 1]) a.box(s * .42, iceY(z) + .03, z, 1.1, .03, .2, '#4a9ac8', 'plain', Math.atan(2.4 / 5.2) * -1, s * .5, 0);
        for (let i = 0; i < 46; i++) { const x = a.rr(-5.4, 5.4), z = a.rr(-19, 11); if (Math.abs(z - HOUSE) > 5.6 && slopeAt(z) === 0) a.box(x, iceY(z) + .001, z, .05, .01, a.rr(.5, 1.2), '#e6f8ff', 'plain', 0, a.rr(-.25, .25), 0); }
        // snow banks and lanterns along both sides
        for (const s of [-1, 1]) {
          for (let z = -19; z < 12; z += 1.6) a.box(s * (6.7 + a.rr(0, .25)), -2.4 + a.rr(-.12, .18) + iceY(z), z, 1.3, 4.5, 1.9, a.pick(['#eaf8ff', '#d6eefa', '#ffffff']), 'snow', 0, a.rr(-.2, .2), 0);
          for (let z = -18; z < 12; z += 7) lanternPole(a, s * 8.1, -4, z, 5.2, '#8affd8');
          // waiting-stone racks
          a.box(s * 7.4, 2.2, 8.6, 1.9, .3, 5.4, '#6a4a32', 'wood'); a.box(s * 7.4, -1, 8.6, .4, 6.2, .4, '#4a3020', 'wood');
          for (const z of [6.2, 11]) a.box(s * 7.4, -1, z, .3, 6.2, .3, '#4a3020', 'wood');
          // cheering snow gnomes on ice floes
          const g = a.group(0, 0, 0, (b, l) => {
            for (let k = 0; k < 5; k++) {
              const x = s * (11.4 + (k % 2) * 1.3), z = -17 + k * 3.4;
              orb(b, x, -.6, z, .62, '#f2fbff', 'snow'); orb(b, x, .3, z, .4, '#ffffff', 'snow');
              b.box(x, .76, z, .72, .16, .72, '#d8404a', 'cloth'); b.box(x, .98, z, .46, .3, .46, '#d8404a', 'cloth'); b.box(x, 1.22, z, .2, .24, .2, '#d8404a', 'cloth'); b.box(x, 1.4, z, .2, .2, .2, '#ffffff', 'fur');
              for (const e of [-1, 1]) { b.box(x - s * .4, .36, z + e * .16, .05, .1, .1, '#14202c'); b.box(x, -.3, z + e * .74, .12, .12, .66, '#6a4a32', 'wood', -e * .6, 0, 0); }
              b.box(x - s * .48, .24, z, .26, .1, .1, '#ff8a2a');
              b.box(x, -.06, z, .9, .16, .9, ['#4ac8a0', '#ffd23d', '#9a6ae0'][k % 3], 'cloth', 0, .5, 0);
            }
          });
          a.anim((dt, t) => { g.position.y = Math.abs(Math.sin(t * 3 + s)) * .14; });
          for (let k = 0; k < 5; k++) { const x = s * (11.4 + (k % 2) * 1.3), z = -17 + k * 3.4; a.box(x, -2.9, z, 2.3, 2.6, 2.6, '#8cc8e4', 'snow', 0, k, 0); }
        }
        // an ice arch and a mountain range behind the house
        for (let i = 0; i <= 14; i++) { const an = i / 14 * Math.PI, x = Math.cos(an) * 8.6, y = Math.sin(an) * 6.4 - .6; a.box(x, y, -22.5, 2.2, 1.5, 1.6, i % 2 ? '#9fdcf2' : '#c4f0ff', 'snow', 0, 0, an + Math.PI / 2); if (i % 2 === 0 && i > 0 && i < 14) a.glow(x * .9, y - .95, -22.2, .16, .8 - (i % 4) * .12, .16, '#d8fbff'); }
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) a.box(s * 8.8, -3.4 + i * 1.3, -22.5, 3.2 - i * .4, 1.4, 2.6, i % 2 ? '#8fc8e4' : '#b8e8fa', 'snow', 0, i * .4, 0);
        for (let i = 0; i < 9; i++) {
          const x = -44 + i * 11 + a.rr(-3, 3), h = a.rr(9, 18), z = -40 - (i % 3) * 2;
          for (let k = 0; k < 5; k++) a.far(x, -4 + h * (k + .5) / 5.6, z - k * .1, 13 - k * 2.6, h / 5 + .2, 4 - k * .5, k > 2 ? '#e8f6ff' : ['#2c527a', '#3a6890'][i % 2], k > 2 ? 'snow' : 'stone', 0, a.rr(-.3, .3), 0);
        }
        // aurora ribbons
        for (let band = 0; band < 3; band++) {
          const g = a.group(0, 0, 0, (b, l) => { for (let i = 0; i < 40; i++) { const x = -42 + i * 2.15, y = 17 + band * 4 + Math.sin(i * .33 + band * 2) * 2.6; l.box(x, y, -52 - band, 1.5, 3.4 - band * .7 + Math.sin(i * .9) * 1.2, .2, ['#3affb0', '#4ad8e8', '#9a7aff'][band]); l.box(x, y - 2.4 + band * .3, -52.1 - band, .5, 1.6, .2, ['#1a9a7a', '#2a80a8', '#5a4ab0'][band]); } });
          a.anim((dt, t) => { g.position.x = Math.sin(t * .18 + band * 2) * 3; g.position.y = Math.sin(t * .31 + band) * .8; });
        }
        a.sparkle(0, 3.4, HOUSE, 6, ['#ffffff', '#bfe8ff'], 3, -.3); a.sparkle(0, 3, 2, 7, ['#ffffff'], 3, -.3);
      }
    };
  }

  function curling(params, stage, R) {
    // [4] ours [5] troll [6] end [7] throw 0..5 [8] phase (0 aim, 1 moving, 2 between, 3 scoring) [9] phase start
    // [10] moving stone [11,12] its velocity [13..18] stones packed (0 = not on the ice) [19] bonks [20] swept [21] last result
    const S = new Array(22).fill(0);
    const paddle = has('great_paddle'), rnd = Array.from({ length: 64 }, () => R()), extra = new THREE.Group();
    const stoneOf = n => n % 2 ? n >> 1 : 3 + (n >> 1);
    const houseR = () => S[2] >= 5 ? 5.4 : 4.1;
    const meter = t => .5 - .5 * Math.cos(TAU * (t - S[9]) / 2.3);
    const speed = p => 2.2 + 2.4 * p;
    const aimDir = (g) => { const dx = clamp((0 - g.x) * .17, -.3, .3), L = Math.hypot(dx, 1); return [dx / L, -1 / L]; };
    const aimer = party => living(party).filter(p => dist(p.x, p.z, 0, HACK) <= 2.6).sort((a, b) => dist(a.x, a.z, 0, HACK) - dist(b.x, b.z, 0, HACK))[0];

    function stoneModel(troll, i) {
      return model((b, l) => {
        const body = troll ? '#4a4456' : '#2ab0a8', band = troll ? '#ff5a4a' : '#ffd23d', top = troll ? '#5e566c' : '#44ccc0';
        for (const a of [0, .524, 1.047]) { b.box(0, .2 + a * .001, 0, 1.26, .3, .72, body, 'stone', 0, a, 0); b.box(0, .2 + a * .001, 0, .72, .29, 1.26, body, 'stone', 0, a, 0); }
        for (const a of [0, .785]) { b.box(0, .4 + a * .001, 0, 1.12, .12, 1.12, band, 'metal', 0, a, 0); b.box(0, .5 + a * .001, 0, .9, .1, .9, top, 'stone', 0, a, 0); }
        b.box(0, .66, .22, .18, .24, .16, '#d8d8e0', 'metal'); b.box(0, .8, 0, .22, .14, .6, troll ? '#8a2a2a' : '#e8884a', 'wood'); b.box(0, .66, -.22, .18, .24, .16, '#d8d8e0', 'metal');
        if (troll) { l.box(0, .2, .66, .1, .24, .02, '#ff8a6a'); l.box(0, .28, .665, .28, .08, .02, '#ff8a6a'); }
        else { for (const e of [-1, 1]) { l.box(e * .15, .26, .65, .13, .1, .02, '#fffbe0'); b.box(e * .14, .25, .665, .05, .07, .02, '#102030'); } b.box(0, .12, .65, .3, .05, .02, '#102030'); }
        for (let k = 0; k <= i % 3; k++) l.box(-.2 + k * .2, .555, -.36, .1, .02, .1, '#ffffff');
      });
    }
    const stones = [0, 1, 2, 3, 4, 5].map(i => { const g = stoneModel(i > 2, i); extra.add(g); return g; });
    const dots = Array.from({ length: 24 }, () => part(extra, 0, .05, 0, (b, l) => l.box(0, 0, 0, .18, .03, .3, '#ffd23d')));
    const ghost = ringMesh(.72, '#ffd23d', 16, .14), arrow = arrowMesh(2.6, '#ff8a3a'), hackRing = ringMesh(2.4, '#2ab0a8', 36, .09, .4);
    hackRing.position.set(0, 2.43, HACK);
    const counted = [0, 1, 2].map(() => ringMesh(.95, '#fff2a8', 20, .2)); extra.add(ghost, arrow, hackRing, ...counted);
    const sweepFx = [0, 1, 2, 3].map(() => model((b, l) => { for (let k = -1; k <= 1; k++) l.box(k * .35, 0, -Math.abs(k) * .2, .06, .03, .5, '#ffffff'); }, false)); extra.add(...sweepFx);
    // the great paddle: an enormous, visible best broom
    if (paddle) { const g = part(extra, -5.4, 0, -1, (b, l) => { b.box(0, 1.7, 0, .22, 3.4, .22, '#8a5a30', 'wood'); b.box(0, 3.7, 0, 1.2, 1.5, .24, '#c8883a', 'wood'); b.box(0, 3.7, .13, .8, 1.1, .04, '#ffd23d', 'metal'); l.box(0, 3.7, .17, .24, .5, .02, '#8affe0'); b.box(0, .12, 0, .8, .24, .8, '#5a3a20', 'wood'); }); g.rotation.z = .12; }

    const troll = new THREE.Group(); extra.add(troll);
    const skin = '#7aa0b4', dk = '#5a7e94';
    for (const e of [-1, 1]) part(troll, e * .45, 0, 0, b => { b.box(0, .45, 0, .55, .9, .6, '#4a5a34', 'cloth'); b.box(0, .12, .18, .66, .24, .9, dk); for (let i = -1; i <= 1; i++) b.box(i * .2, .1, .66, .14, .14, .14, '#dfe8e0', 'bone'); });
    const tb = part(troll, 0, .9, 0, b => {
      b.box(0, .6, 0, 1.7, 1.25, 1.1, skin); b.box(0, .25, .06, 1.76, .5, 1.16, '#8a3a3a', 'cloth'); for (const x of [-.55, 0, .55]) b.box(x, .25, .655, .14, .5, .02, '#ffd27a', 'cloth');
      b.box(0, 1.22, -.05, 2, .36, 1.15, skin); for (let i = 0; i < 7; i++) b.box(-.8 + i * .27, 1.45 + (i % 2) * .06, -.2, .26, .2, .5, i % 2 ? '#5a8a4a' : '#6aa05a', 'fur', 0, i * .4, 0);
    });
    const th = part(tb, 0, 1.45, .15, (b, l) => {
      b.box(0, .45, 0, 1.15, .95, 1, skin); b.box(0, .34, .62, .34, .7, .34, dk); b.box(0, .02, .78, .3, .2, .14, '#c8808a');
      for (const e of [-1, 1]) { l.box(e * .3, .62, .52, .22, .16, .03, '#ffe95a'); b.box(e * .28, .61, .545, .08, .1, .02, '#201408'); b.box(e * .3, .77, .56, .4, .14, .1, '#dfeaf0', 'fur', 0, 0, -e * .2); b.box(e * .76, .5, 0, .36, .26, .12, skin, 'plain', 0, 0, e * .4); b.box(e * .36, .02, .52, .12, .3, .12, '#f4ead0', 'bone', 0, 0, -e * .2); }
      for (let i = -2; i <= 2; i++) b.box(i * .22, -.14 - (2 - Math.abs(i)) * .14, .44, .24, .5 + (2 - Math.abs(i)) * .2, .2, i % 2 ? '#e8f0f4' : '#c8d8e0', 'fur');
      b.box(0, 1, -.02, 1.26, .22, 1.12, '#2a7a5a', 'cloth'); b.box(0, 1.2, -.08, .9, .24, .84, '#2a7a5a', 'cloth'); b.box(0, 1.02, -.02, 1.3, .06, 1.16, '#ffd23d', 'cloth'); orb(b, 0, 1.42, -.08, .16, '#d8404a', 'fur');
    });
    const tarms = [-1, 1].map(e => part(tb, e * 1.14, 1.1, 0, b => {
      b.box(0, -.45, 0, .48, 1, .52, skin); b.box(0, -1.15, .08, .44, .6, .46, skin); b.box(0, -1.55, .12, .6, .42, .56, dk);
      if (e > 0) { b.box(0, -1.4, .5, .14, .14, 1.6, '#8a5a30', 'wood', -.5, 0, 0); b.box(0, -2, 1.3, .9, .5, .3, '#d8a84a', 'fur', -.5, 0, 0); b.box(0, -1.74, 1.14, .94, .14, .34, '#c8404a', 'cloth', -.5, 0, 0); }
    }));
    troll.position.set(-4.2, 0, 8.2); troll.rotation.y = 2.6;

    const stonesIn = () => { const l = []; for (let i = 0; i < 6; i++) if (S[13 + i]) l.push([i, ...unpack(S[13 + i])]); return l; };
    let mx = 0, mz = 0;                                       // the host's fine position of the moving stone
    let thrown = false, bonks = 0;                            // bonked a stone this end; stones bonked in all (one stray press never wins)
    function newThrow(t) { const i = stoneOf(S[7]); S[13 + i] = pack(0, HACK); S[10] = i; S[11] = S[12] = 0; S[8] = 0; S[9] = t; S[20] = 0; }
    function shoot(t, dx, dz, v) { [mx, mz] = unpack(S[13 + S[10]]); S[11] = dx * v; S[12] = dz * v; S[8] = 1; S[9] = t; S[19]++; }
    function tally() {
      const at = stonesIn().map(([i, x, z]) => ({ i, d: dist(x, z, 0, HOUSE) })).filter(s => s.d <= houseR() + SR * .5).sort((a, b) => a.d - b.d);
      if (!at.length) return { pts: 0, list: [] };
      const ours = at[0].i < 3, list = [];
      for (const s of at) { if ((s.i < 3) !== ours) break; list.push(s.i); }
      return { pts: ours ? list.length : -list.length, list };
    }

    const m = {
      title: 'TROLL CURLING', color: '#8fe0ff', S, how: 'Bonk your stone when the ring sits in the house, then run ahead!', short: 'Bonk the stone. Run ahead to sweep!',
      winText: 'THE TROLL TAKES HIS CAP OFF!', failText: 'THE TROLL WINS THAT ONE', easier: 'Bigger rings, wobbly Grunkle: 1 point wins it',
      itemLine: paddle ? 'The Great Paddle sweeps from much farther and curves harder!' : null,
      begin(t) { S[7] = 0; newThrow(t); },
      setback() { S[4] = Math.max(0, S[4] - 1); S[5] = 0; m.fail(); },
      host(dt, t, party, swings) {
        const idx = S[10], age = t - S[9];
        if (S[8] === 0) {
          if (idx < 3) {
            const hit = age > .5 && swings.find(s => dist(s.x, s.z, 0, HACK) <= 2.7);
            if (hit) { thrown = true; bonks++; const [dx, dz] = aimDir(hit); shoot(t, dx, dz, speed(meter(t))); }
            else if (age > 22) shoot(t, 0, -1, speed(.12));              // nobody bonked: a timid shove
          } else if (age > 1.1) {                           // Grunkle's kick
            const n = (S[6] * 6 + S[7]) * 3, wob = (S[2] >= 5 ? 4.6 : living(party).length > 1 ? 1.8 : 2.3) + Math.min(1.4, S[6] * .25);   // he tires, slowly
            let tx = (rnd[n % 64] - .5) * wob * 1.5, tz = HOUSE + (rnd[(n + 1) % 64] - .5) * wob * 2;
            const t0 = stonesIn().find(([i, x, z]) => i < 3 && dist(x, z, 0, HOUSE) < 3);
            const push = t0 && S[2] < 5 && rnd[(n + 2) % 64] < .65;
            if (push) { tx = t0[1]; tz = t0[2]; }
            const dx = tx, dz = tz - HACK, d = Math.hypot(dx, dz);
            shoot(t, dx / d, dz / d, speedFor(tz) + (push ? .7 : 0));
          }
        } else if (S[8] === 1) {
          let [px, pz] = unpack(S[13 + idx]);
          if (Math.abs(px - mx) > .05 || Math.abs(pz - mz) > .05) { mx = px; mz = pz; }  // a new host picks it up here
          let vx = S[11], vz = S[12], swept = 0, moving = idx;
          const n = Math.max(1, Math.ceil(dt * 60)), h = dt / n;
          for (let q = 0; q < n; q++) {
            let v = Math.hypot(vx, vz); if (v < .07 && Math.abs(slopeAt(mz)) <= FRIC) break;
            vz += slopeAt(mz) * h; v = Math.max(.001, Math.hypot(vx, vz));
            const ux = vx / v, uz = vz / v;
            let drag = FRIC, curve = 0;
            if (moving < 3) for (const g of living(party)) {
              const f = (g.x - mx) * ux + (g.z - mz) * uz, l = (g.x - mx) * -uz + (g.z - mz) * ux;
              if (f > .4 && f < (paddle ? 10 : 6.5) && Math.abs(l) < (paddle ? 3.8 : 2.6)) { swept = 1; drag = FRIC * (paddle ? .66 : .76); curve += clamp(l / 1.3, -1, 1) * (paddle ? .42 : .28); }
            }
            curve = clamp(curve, -.5, .5);
            vx += -uz * curve * h; vz += ux * curve * h;
            const nv = Math.max(0, v - drag * h), now = Math.hypot(vx, vz); vx *= nv / now; vz *= nv / now;
            mx += vx * h; mz += vz * h;
            for (let j = 0; j < 6; j++) {                   // stone on stone: the push passes on
              if (j === moving || !S[13 + j]) continue;
              const [ox, oz] = unpack(S[13 + j]), d = dist(mx, mz, ox, oz);
              if (d >= SR * 2 || d < .001) continue;
              const nx = (ox - mx) / d, nz = (oz - mz) / d, vn = vx * nx + vz * nz;
              if (vn <= 0) continue;
              S[13 + moving] = pack(ox - nx * SR * 2.02, oz - nz * SR * 2.02);
              moving = j; mx = ox; mz = oz; vx = nx * vn * .92; vz = nz * vn * .92; S[19]++;
              break;
            }
            if (Math.abs(mx) > 5.6 || mz < -19.4 || mz > 11.6) { S[13 + moving] = 0; vx = vz = 0; break; }
            S[13 + moving] = pack(mx, mz);
          }
          S[10] = moving; S[11] = vx; S[12] = vz; S[20] = swept;
          if (!S[13 + moving] || (Math.hypot(vx, vz) < .07 && Math.abs(slopeAt(mz)) <= FRIC) || age > 16) { S[11] = S[12] = 0; S[8] = 2; S[9] = t; }
        } else if (S[8] === 2) {
          if (age < .7) return;
          if (S[7] < THROWS - 1) { S[7]++; newThrow(t); return; }
          const r = tally(); S[21] = r.pts; S[8] = 3; S[9] = t;
          if (r.pts > 0) S[4] += r.pts; else S[5] -= r.pts;
        } else if (age > 2) {
          // first to 2 (1 once eased); then whoever leads after two ends, a tie after three; after four he yawns and concedes
          if (thrown && bonks >= 2 && S[4] >= 1 && (S[4] >= (S[2] >= 5 ? 1 : 2) || (S[6] >= 2 && S[4] > S[5]) || S[6] >= 7)) return m.win();
          if (S[5] >= 3) { m.fail(); S[4] = S[5] = 0; }
          for (let i = 0; i < 6; i++) S[13 + i] = 0;
          S[6]++; S[7] = 0; thrown = false; newThrow(t);
        }
      },
      draw(dt, t, party, prev, won) {
        if (!extra.parent) { m.root.add(extra); ctx.say?.('Grunkle', 'Stones to the rings, little ones. Grunkle goes first. Grunkle is brave.', '#7aa0b4'); }
        const running = S[0] === 1, mine = running && S[8] === 0 && S[10] < 3, moving = running && S[8] === 1;
        stones.forEach((g, i) => {
          if (S[13 + i]) {
            let [x, z] = unpack(S[13 + i]);
            if (g.userData.off) { g.position.set(x, iceY(z), z); g.userData.off = false; }
            if (moving && i === S[10] && !ctx.isHost()) { x += S[11] * .08; z += S[12] * .08; }
            const k = ctx.isHost() ? 1 : Math.min(1, dt * 14);
            g.position.x += (x - g.position.x) * k; g.position.z += (z - g.position.z) * k; g.position.y = iceY(g.position.z);
            if (moving && i === S[10]) g.rotation.y += dt * Math.hypot(S[11], S[12]) * .5;
          } else {                                            // back on its rack, or sunk
            const k = i % 3, waiting = k < THROWS / 2 && ((i < 3 ? 2 * k + 1 : 2 * k) > S[7] || S[0] === 0);
            g.visible = true;
            if (waiting) g.position.set(i < 3 ? 7.4 : -7.4, 2.35, 6.8 + k * 1.7); else g.position.set(0, -20, 0);
            g.rotation.y = i < 3 ? -.6 : .6; g.userData.off = true;
          }
        });
        // aiming: the dotted path ends where the stone would stop without sweeping
        const g = mine ? aimer(party) : null, p = meter(t), [dx, dz] = g ? aimDir(g) : [0, -1], v = speed(p), far = mine ? HACK - restZ(v) : 0;
        hackRing.visible = mine;
        arrow.visible = mine && !!g; ghost.visible = mine;
        dots.forEach((d, i) => {
          const s = 1.2 + i * 1.15; d.visible = mine && s < far - .8;
          if (d.visible) { d.position.set(dx * s, iceY(HACK + dz * s) + .05, HACK + dz * s); d.rotation.y = Math.atan2(dx, dz); }
        });
        if (mine) {
          ghost.position.set(dx * far, iceY(HACK + dz * far) + .08, HACK + dz * far); ghost.scale.setScalar(dist(dx * far, HACK + dz * far, 0, HOUSE) < houseR() ? 1.25 + Math.sin(t * 9) * .08 : .8);
          arrow.position.set(dx * .8, 2.47, HACK + dz * .8); arrow.rotation.y = Math.atan2(dx, dz); arrow.scale.z = .5 + p;
        }
        const swept = moving && S[20] === 1, s = stones[S[10]];
        sweepFx.forEach((f, i) => {
          f.visible = swept;
          if (swept) { const u = (t * 2.4 + i / 4) % 1, L = Math.hypot(S[11], S[12]) || 1; const fz = s.position.z + S[12] / L * (1 + u * 2.6); f.position.set(s.position.x + S[11] / L * (1 + u * 2.6), iceY(fz) + .06, fz); f.rotation.y = Math.atan2(S[11], S[12]); f.scale.setScalar(1 - u * .5); }
        });
        if (swept && Math.random() < dt * 22) emit(s.position.x + (Math.random() - .5), s.position.y + .2, s.position.z - 1, ['#ffffff', '#bfe8ff'], { n: 1, speed: 1, up: 1.4, life: .5, size: .1 });
        // the troll
        const tAim = running && S[8] === 0 && S[10] > 2, age = t - S[9];
        const kick = tAim ? smooth((age - 1.2) / 1.1) : 0;
        const tx = tAim ? -1.9 : -4.2; troll.position.x += (tx - troll.position.x) * Math.min(1, dt * 3); troll.position.y = iceY(troll.position.z);
        troll.rotation.y += ((tAim ? Math.PI : 2.5) - troll.rotation.y) * Math.min(1, dt * 4);
        tb.position.y = .9 + Math.sin(t * 2) * .05; tb.rotation.x = kick * .3; th.rotation.y = tAim ? 0 : Math.sin(t * .6) * .3;
        const cheer = S[8] === 3 && S[21] < 0, sulk = (S[8] === 3 && S[21] > 0) || S[0] === 2;
        th.rotation.x = sulk ? .45 : 0;
        tarms[0].rotation.x = cheer ? -2.7 + Math.sin(t * 9) * .4 : sulk ? -1.9 : -kick * 1.3; tarms[1].rotation.x = cheer ? -2.4 : -.2 - kick * 1.1;
        // scoring: the counting stones light up
        const tl = S[8] === 3 ? tally() : null;
        counted.forEach((c, k) => { const i = tl?.list[k]; c.visible = i !== undefined && age > .5 + k * .5; if (c.visible) { c.position.set(stones[i].position.x, stones[i].position.y + .09, stones[i].position.z); c.rotation.y = t * 2; } });
        if (S[19] > prev[19]) { const h = stones[S[10]].position; tone(140, 80, .14, 'square', .14); emit(h.x, h.y + .5, h.z, ['#ffffff', '#ffd23d'], { n: 18, speed: 4 }); ctx.shake?.(.12); }
        if (S[8] === 1 && prev[8] !== 1 && S[10] < 3) tone(220, 520, .5, 'triangle', .07);
        if (S[20] && !prev[20]) { ctx.floatText?.(s.position.x, s.position.y + 1.6, s.position.z, 'SWEEPING!', '#bfe8ff'); tone(900, 1300, .2, 'sawtooth', .03); }
        if (moving) for (let i = 0; i < 6; i++) if (!S[13 + i] && prev[13 + i]) { const [x, z] = unpack(prev[13 + i]); emit(x, iceY(z) + .2, z, ['#ffffff', '#4ac8ff'], { n: 30, speed: 4, up: 6 }); tone(500, 90, .35, 'sine', .12); ctx.floatText?.(x, iceY(z) + 1.4, z, 'SPLOOSH!', '#8fe0ff'); }
        if (S[8] === 0 && prev[8] !== 0 && running) ctx.floatText?.(0, 4.6, HACK, S[10] < 3 ? 'YOUR STONE' : 'GRUNKLE\'S KICK', S[10] < 3 ? '#8affe0' : '#ff8a6a');
        if (S[8] === 3 && prev[8] !== 3) {
          const n = S[21];
          ctx.callout?.(n > 0 ? `GOBLINS +${n}` : n < 0 ? `GRUNKLE +${-n}` : 'NO SCORE');
          if (n > 0) { fanfare(); confetti(0, 2.4, HOUSE, 50); } else if (n < 0) { oops(); ctx.say?.('Grunkle', 'Hm hm hm. Grunkle stone is very comfortable there.', '#7aa0b4'); }
        }
        if (won) { for (let i = 0; i < 4; i++) confetti((i - 1.5) * 3, 3.4, HOUSE + (i % 2) * 2, 35); ctx.say?.('Grunkle', 'Best ice I seen in three hundred winters. Take the stone. No. Leave the stone.', '#7aa0b4'); }
      },
      hud: () => `Goblins ${S[4]} : ${S[5]} Grunkle · ${S[8] === 3 ? 'counting...' : S[10] < 3 ? `BONK your stone ${(S[10] % 3) + 1}/2` : 'troll stone'}`,
      target: () => S[8] === 1 && S[13 + S[10]] ? { x: unpack(S[13 + S[10]])[0], y: iceY(unpack(S[13 + S[10]])[1]), z: unpack(S[13 + S[10]])[1] } : S[8] === 0 && S[10] < 3 ? { x: 0, y: 2.4, z: HACK } : { x: 0, y: .9, z: HOUSE },
      camera: (t) => {
        if (S[8] === 0 && S[10] < 3) return view(18.5, .88, 0, -2.5, .65, 1.4);
        const s = S[13 + S[10]] ? unpack(S[13 + S[10]]) : [0, HOUSE];
        return S[8] === 3 ? view(13, 1, 0, HOUSE + 1, .78, 1.6) : view(12.5, .9, s[0], s[1] - 1, .5, iceY(s[1]) + .6);
      }
    };
    return mission(m);
  }

  /* ================= 3. tug of worm ================= */
  const knotAt = p => -3 + p * .5;
  const bluffY = z => z < 9 ? 0 : z < 10 ? .4 : z < 11 ? .8 : 1.2;
  function wormStage() {
    return {
      name: 'The Great Worm Pull', line: 'He has the other end of your rope',
      theme: { sky: ['#3a1a48', '#ff8a3e'], fog: [36, 105], sun: '#ffb46a', light: [1, .76, .6], air: ['#ffcf8a', '#d86a3a'], abyss: { type: 'dark', colors: ['#1c0a10', '#5a221c', '#ffb060'] } },
      floorY: -10,
      palette: { top: '#b87448', side: '#7c432c', under: '#4a2418', trim: '#e8b880', pattern: 'sand' },
      pieces: [
        { k: 'block', x: 0, z: 4.5, w: 13, d: 9, y0: -12, y1: 0, top: true },
        { k: 'block', x: 0, z: 9.5, w: 13, d: 1, y0: -12, y1: .4, top: true }, { k: 'block', x: 0, z: 10.5, w: 13, d: 1, y0: -12, y1: .8, top: true },
        { k: 'block', x: 0, z: 13, w: 13, d: 4, y0: -12, y1: 1.2, top: true },
        { k: 'block', x: 0, z: -14, w: 17, d: 14, y0: -12, y1: 0 },
        { k: 'block', x: 4.9, z: 3.6, w: 2.4, d: 2.4, y0: 0, y1: 1.5, hide: true }
      ],
      start: [0, 0, 6], checkpoints: [[0, 0, 6]], marks: { rope: [0, 0, 6], drum: [4.9, 0, 3.6], worm: [0, 0, -11] },
      art(a) {
        for (let i = 0; i < 4; i++) for (const [j, z, d] of [[0, 1.2, 1.9], [1, 3.2, 1.9], [2, 5.2, 1.9], [3, 7.6, 2.7], [4, 9.5, .94], [5, 10.5, .94], [6, 12, 1.9], [7, 14, 1.9]]) a.box(-4.2 + i * 2.8, bluffY(z) + .002, z, 2.74, .014, d, (i + j) % 2 ? '#b06e44' : '#a8663e', 'sand');
        a.box(0, .012, 1, 12.6, .02, .5, '#ffd23d', 'cloth'); for (let i = -6; i <= 6; i += 2) a.box(i, .016, 1, .55, .02, .5, '#3a2418', 'cloth');
        a.box(0, 1.212, 12.4, 4.6, .02, .2, '#e8b880');
        // the far bank: top paving, a rim round the hole, and the dark inside it
        for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if (!(i > 1 && i < 4 && (j === 1 || j === 2))) a.box(-7 + i * 2.8, .002, -18.9 + j * 3.3, 2.74, .014, 3.24, (i + j) % 2 ? '#9a5a3a' : '#8e5034', 'sand');
        for (let i = 0; i < 18; i++) { const an = i / 18 * TAU; a.box(Math.sin(an) * 2.9, .22 + (i % 3) * .05, -11 + Math.cos(an) * 2.9, 1.15, .5 + (i % 3) * .12, .8, i % 2 ? '#6a3222' : '#8a4a2c', 'crack', 0, an, 0); }
        for (let k = 0; k < 4; k++) a.glow(0, .02 + k * .004, -11, 5 - k * 1.1, .01, 5 - k * 1.1, ['#3a1410', '#260c0a', '#160606', '#080203'][k], 0, k * .4, 0);
        // cliff strata
        for (const [z, s] of [[.02, 1], [-6.98, -1]]) for (let k = 0; k < 6; k++) a.box(0, -1.2 - k * 1.5, z, s > 0 ? 13.2 : 17.2, .34, .34, k % 2 ? '#a85c38' : '#5a2c1c', 'sand');
        for (let i = 0; i < 16; i++) a.glow(a.rr(-6, 6), a.rr(-9, -5), a.rr(-6.6, -.4), .1, .1, .1, '#ffb060');
        // mesas, a dead tree, bone arches and torches
        const mesa = (x, z, w, h, f) => { const P = f ? a.far : a.box; let y = -10; [[1.25, .34], [1, .36], [.82, .18], [.92, .08]].forEach(([s, t], i) => { const hh = (h + 10) * t; P(x, y + hh / 2, z, w * s, hh, w * s * .8, ['#6a2c24', '#94442c', '#b8603a', '#d8884a'][i], 'sand', 0, i * .12, 0); y += hh; }); };
        mesa(-21, -8, 8, 6, 0); mesa(22, -14, 9, 9, 0); mesa(-30, -30, 13, 14, 1); mesa(12, -38, 12, 11, 1); mesa(34, -30, 11, 17, 1); mesa(-10, -42, 10, 8, 1); mesa(-24, 14, 9, 4, 0); mesa(25, 10, 8, 5, 0);
        for (const s of [-1, 1]) for (let i = 0; i <= 8; i++) { const an = i / 8 * 1.9; a.box(s * (7.7 - Math.sin(an) * .2 - (1 - Math.cos(an)) * 2.4), Math.sin(an) * 4.4, -19.4, .55 - i * .04, 1.15, .55 - i * .04, '#e8dcc0', 'bone', 0, 0, s * an * .8); }
        for (const [x, z] of [[-7.4, -7.6], [7.4, -7.6], [-7.2, 14.2], [7.2, 14.2]]) { a.box(x, -.9 + (z > 0 ? .1 : 0), z, .34, 4.2, .34, '#4a2c1a', 'wood'); a.box(x, 1.3, z, .7, .22, .7, '#2a1a14', 'metal'); a.fire(x, 1.45, z, ['#ff8c32', '#ffd23d'], .9); }
        for (let i = 0; i < 12; i++) a.far(-44 + i * 8, -11 + (7 + (i * 5 % 4) * 1.6 + (i % 3) * 2) / 2, -46, 9, 7 + (i * 5 % 4) * 1.6 + (i % 3) * 2, 3, i % 2 ? '#5a2430' : '#6e2c34', 'sand');
        a.glow(-13, 9, -44, 7, 7, .3, '#ffd070'); a.glow(-13, 9, -43.8, 7.8, 5, .2, '#ffb050'); a.glow(-13, 9, -43.6, 5, 7.8, .2, '#ffb050');
        // a little crowd of bugs on the side rocks
        for (const s of [-1, 1]) {
          a.box(s * 9.6, -6.2, 6, 3.4, 9, 9, '#7c432c', 'sand'); a.box(s * 9.6, -1.6, 6, 3.7, .3, 9.3, '#b87448', 'sand');
          const g = a.group(0, 0, 0, (b, l) => { for (let k = 0; k < 4; k++) { const x = s * 9.6, z = 2.8 + k * 2.1, c = ['#c8404a', '#3a8ac8', '#8a5ac8', '#4aa85a'][(k + (s > 0 ? 2 : 0)) % 4]; orb(b, x, -.8, z, .5, c, 'scale'); orb(b, x - s * .2, -.15, z, .32, '#2a2030'); for (const e of [-1, 1]) { l.box(x - s * .52, -.08, z + e * .16, .03, .14, .14, '#fffbe0'); b.box(x - s * .2, .3, z + e * .2, .05, .5, .05, '#2a2030', 'plain', e * .35, 0, 0); b.box(x - s * .2, .56, z + e * .3, .14, .14, .14, c); } } });
          a.anim((dt, t) => { g.position.y = Math.abs(Math.sin(t * 3.4 + s * 2)) * .2; });
        }
        a.sparkle(0, -3, -3.5, 4, ['#ffb060', '#ff7a3a'], 3, 1.2);
      }
    };
  }

  function worm(params, stage, R) {
    // [4] rope pull -8..8 (+ is ours) [5] worm sections out [6] beat number [7] beat time [8] heavers on this beat
    // [9] beats judged [10] last change [11] stake notch
    const S = new Array(12).fill(0); S[11] = -8;
    const conch = has('otter_conch'), extra = new THREE.Group();
    const fake = []; for (let i = 0; i < 256; i++) fake[i] = i > 2 && !fake[i - 1] && R() < .36;
    const eased = () => S[2] >= 5 || S[9] >= 110;             // five falls, or a very long struggle
    const isFake = i => fake[i % 256] && !(eased() && i % 2);
    const gap = () => [1.2, 1.05, .95][Math.min(2, S[5])] + (eased() ? .35 : 0);
    const early = () => conch ? .38 : .27, late = () => conch ? .52 : .4;
    const onRope = g => Math.abs(g.x) <= 2.6 && g.z > .2 && g.z < 14;
    const heavers = new Set();

    // the rope: many short twisted lengths
    const seg = model(b => { b.box(0, 0, 0, .24, .24, 1.06, '#d8b070', 'cloth', 0, 0, .6); b.box(0, 0, .2, .3, .1, .2, '#a87a44', 'cloth', 0, 0, -.5); }, false).children[0];
    const rope = new THREE.InstancedMesh(seg.geometry, kit.MATS.body, 46); rope.frustumCulled = false; rope.castShadow = true; extra.add(rope);
    const knot = model((b, l) => { orb(b, 0, 0, 0, .34, '#e0484e', 'cloth'); b.box(0, -.52, 0, .12, .5, .08, '#e0484e', 'cloth'); b.box(.16, -.56, 0, .1, .4, .07, '#ffd23d', 'cloth'); l.box(0, .46, 0, .2, .2, .2, '#fff2a8', 'plain', .6, .785, .6); });
    const post = model((b, l) => { b.box(0, .55, 0, .46, 1.1, .46, '#6a4428', 'bark'); b.box(0, 1.16, 0, .6, .14, .6, '#8a5a34', 'wood'); b.box(0, .7, 0, .62, .24, .62, '#c8a070', 'cloth'); b.box(0, .03, 0, 1.3, .06, 1.3, '#5a3a24', 'wood'); });
    post.position.set(0, 1.2, 12.6);
    const stake = model((b, l) => { b.box(0, .34, 0, .16, .68, .16, '#9aa0b8', 'metal'); b.box(0, .72, 0, .32, .14, .32, '#d8dce8', 'metal'); l.box(.32, .6, 0, .46, .26, .04, '#8affe0'); });
    // the drum, its drummer, and the beat rings
    const drum = model((b, l) => {
      for (const a of [0, .524, 1.047]) { b.box(0, .72, a * .001, 2.1, 1.05, 1.2, '#b8362e', 'wood', 0, a, 0); b.box(0, .72, 0, 1.2, 1.04, 2.1 + a * .001, '#b8362e', 'wood', 0, a, 0); b.box(0, 1.29 + a * .002, 0, 2.16, .12, 1.24, '#e8c878', 'metal', 0, a, 0); b.box(0, .2 + a * .002, 0, 2.16, .12, 1.24, '#e8c878', 'metal', 0, a, 0); }
      for (const a of [0, .524, 1.047]) b.box(0, 1.36 + a * .002, 0, 1.8, .06, 1.04, '#f4e4c4', 'cloth', 0, a, 0);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.box(Math.sin(a) * 1.04, .74, Math.cos(a) * 1.04, .12, 1.1, .08, '#ffd27a', 'cloth', 0, a, .5); }
      b.box(0, .05, 0, 2.2, .1, 2.2, '#4a2c1a', 'wood');
    });
    drum.position.set(4.9, 0, 3.6);
    const drummer = goblinModel('#e8a830'); drummer.position.set(4.9, 1.38, 3.95); drummer.rotation.y = -2.6; drummer.scale.setScalar(.9);
    const sticks = [-1, 1].map(e => part(drummer, e * .42, .62, .15, b => { b.box(0, 0, .42, .09, .09, .85, '#8a5a30', 'wood'); orb(b, 0, 0, .88, .13, '#f4e4c4', 'cloth'); }));
    const shell = conch ? model((b, l) => { [[.9, .34], [.68, .7], [.46, 1], [.26, 1.24]].forEach(([w, y], i) => b.box(i * .09, y, 0, w, .4, w, i % 2 ? '#ffd8c0' : '#ff9a8a', 'bone', 0, i * .5, -.2)); b.box(-.34, .3, .36, .42, .3, .3, '#c8605a', 'bone'); l.box(-.36, .3, .52, .22, .16, .04, '#8affe0'); }) : null;
    if (shell) { shell.position.set(3.5, .5, 1.9); shell.add(model(b => { b.box(0, -.12, 0, 1.3, .5, 1.1, '#6a4428', 'wood'); b.box(0, .14, 0, 1.45, .06, 1.25, '#3a8a8a', 'cloth'); })); shell.rotation.y = -.5; extra.add(shell); }
    const goldIn = ringMesh(1, '#ffd23d', 28, .16, .8), goldAt = ringMesh(.62, '#fff6c8', 16, .1), purpleIn = ringMesh(1, '#c86aff', 14, .2, .5);
    const feet = ringMesh(1, '#ffd23d', 24, .12, .7), feetFake = ringMesh(1, '#c86aff', 12, .16, .5), feetAt = ringMesh(.55, '#fff6c8', 14, .08);
    extra.add(rope, knot, post, stake, drum, drummer, goldIn, goldAt, purpleIn, feet, feetFake, feetAt);
    // the worm: a mouth full of rope, on a long pink neck
    const flesh = ['#d8688a', '#c4547a'];
    const body = Array.from({ length: 11 }, (_, i) => part(extra, 0, -3, -11, b => {
      const c = flesh[i % 2], w = 2.15;
      for (const a of [0, .524, 1.047]) { b.box(0, 0, a * .002, w, w * .55, .86, c, 'scale', 0, 0, a); b.box(0, 0, a * .002, w * .55, w, .86, c, 'scale', 0, 0, a); }
      b.box(0, 0, .44, w * .86, w * .86, .1, '#a83c64', 'scale', 0, 0, .785);
      b.box(0, -.98, 0, 1, .24, .74, '#f0a0b0', 'scale');
      for (const e of [-1, 1]) b.box(e * 1.14, .1, 0, .3, .1, .1, '#7a2a48', 'fur', 0, 0, e * .3);
    }));
    const head = new THREE.Group(); extra.add(head);
    part(head, 0, 0, 0, (b, l) => {
      for (const a of [0, .524, 1.047]) { b.box(0, 0, a * .002, 2.5, 1.45, 1.3, '#e07898', 'scale', 0, 0, a); b.box(0, 0, a * .002, 1.45, 2.5, 1.3, '#e07898', 'scale', 0, 0, a); }
      b.box(0, -.36, .7, 1.5, .72, .16, '#4a1028'); b.box(0, -.04, .78, 1.7, .2, .22, '#f0a0b0', 'scale'); b.box(0, -.74, .76, 1.5, .2, .22, '#f0a0b0', 'scale');
      for (let i = -2; i <= 2; i++) { b.box(i * .3, -.18, .83, .16, .24, .1, '#fff4dc', 'bone'); b.box(i * .28, -.6, .83, .16, .2, .1, '#fff4dc', 'bone'); }
      for (const e of [-1, 1]) b.box(e * .84, -.1, .66, .24, .2, .1, '#ff9ab8');
      b.box(.34, 1.36, -.1, .96, .1, .96, '#241a34', 'cloth', 0, 0, -.14); b.box(.4, 1.76, -.1, .6, .76, .6, '#2e2244', 'cloth', 0, 0, -.14); b.box(.38, 1.5, -.1, .64, .14, .64, '#ffd23d', 'cloth', 0, 0, -.14);
    });
    const lids = [];
    const stalks = [-1, 1].map(e => { const g = part(head, e * .58, .9, .25, (b, l) => { b.box(0, .4, 0, .22, .85, .22, '#c4547a', 'scale'); orb(b, 0, .98, 0, .36, '#fff6ea'); l.box(0, .98, .36, .26, .3, .04, '#ffffff'); b.box(0, .96, .39, .13, .17, .03, '#1a0a14'); }); lids.push(part(g, 0, 1.24, .12, b => b.box(0, 0, 0, .74, .18, .62, '#c4547a', 'scale'))); g.rotation.z = -e * .22; return g; });

    const obj = new THREE.Object3D(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    let shown = 0, lastZ = null, bang = 0, cue = -1, toot = -1, yank = 0;
    const mouth = () => [0, 1.15 + Math.sin(ctx.time() * 2) * .08, -8.4 + shown * .14 + S[5] * .25];

    const m = {
      title: 'TUG OF WORM', color: '#ff9ab8', S, how: 'Stand by the rope. Bonk on GOLD drum rings. Purple is a trick!', short: 'Bonk on gold beats. Not purple!',
      winText: 'POP! WHAT A WHOPPER!', failText: 'DRAGGED TO THE EDGE!', easier: 'Slower drum, fewer tricks, and a stake holds your ground',
      itemLine: conch ? 'The Otter Conch toots before every true beat!' : null,
      begin(t) { S[7] = t + 2.4; },
      setback(t) { S[4] = Math.max(-6, S[4] - 5); S[11] = -8; S[7] = t + 2; heavers.clear(); m.fail(); },
      peek: () => ({ isFake, early, late }),
      host(dt, t, party, swings) {
        for (const s of swings) if (onRope(s) && t >= S[7] - early() && t <= S[7] + late()) heavers.add(s.peer);
        S[8] = heavers.size;
        if (t <= S[7] + late()) return;
        const n = living(party).length || 1, frac = Math.min(1, heavers.size / n);
        const d = isFake(S[6]) ? (frac ? (eased() ? -.5 : -1.3) * frac : .25) : (frac ? .4 + .7 * frac + (eased() ? .4 : 0) : eased() ? -.2 : -.9);
        heavers.clear(); S[8] = 0; S[9]++; S[10] = d;
        S[4] = clamp(S[4] + d, -8, 8);
        if (eased()) { if (S[4] >= 4) S[11] = 4; else if (S[4] >= 0) S[11] = Math.max(S[11], 0); S[4] = Math.max(S[4], S[11]); }
        let wait = gap();
        if (S[4] >= 8) { S[5]++; if (S[5] >= 3) return m.win(); S[4] = 0; S[11] = -8; wait = 3; }
        else if (S[4] <= -8) { m.fail(); S[5] = Math.max(0, S[5] - 1); S[4] = 0; S[11] = -8; wait = 3.4; }
        S[6]++; S[7] += wait;
        if (S[7] < t + .8) S[7] = t + wait;                   // after a host handover, never an instant beat
      },
      draw(dt, t, party, prev, won) {
        if (!extra.parent) { m.root.add(extra); ctx.say?.('Sir Wiggleton', 'Mmf! Mmmf mff. (You are pulling MY rope, sir.)', '#ff9ab8'); }
        shown += (S[4] - shown) * Math.min(1, dt * 5);
        if (S[0] === 2) yank = Math.min(1, yank + dt / 2.2);
        const kz = knotAt(shown), [mx_, my_, mz_] = mouth();
        // the finale: the whole worm comes out of the ground and sails overhead
        const up = smooth(yank), hx = up * 3, hy = my_ + Math.sin(up * Math.PI) * 5 + up * 1.6, hz = lerp(mz_, -4, up);
        head.position.set(hx, hy, hz); head.rotation.set(up * -1.2 + Math.sin(t * 2.3) * .05, Math.sin(t * 1.7) * .1 + up * 3, up * 2.4);
        const out_ = 5 + S[5] * 2 + Math.floor(clamp(shown, 0, 8) / 4);
        A.set(0, -4 + up * 8, -11.4 + up * 4); B.set(0, 3.4 + S[5] * .5 + up * 3.5, -12.4 + up * 5); C.set(hx, hy, hz - .7);
        body.forEach((g, i) => {
          g.visible = i < out_ || S[0] === 2;
          const k = (i + 1) / (out_ + .6), u = Math.min(1, k), v = 1 - u;
          g.position.set(v * v * A.x + 2 * v * u * B.x + u * u * C.x + Math.sin(t * 3 + i * .8) * .16, v * v * A.y + 2 * v * u * B.y + u * u * C.y, v * v * A.z + 2 * v * u * B.z + u * u * C.z);
          g.lookAt(hx, hy, hz);
          g.scale.setScalar(.82 + u * .16 + Math.sin(t * 6 - i) * .03);
        });
        const surprised = S[10] > 0 && !prev[0] ? 0 : S[10];
        stalks.forEach((g, i) => { g.rotation.x = Math.sin(t * 3 + i * 2) * .12 + (surprised > 0 ? -.3 : 0); });
        lids.forEach((g, i) => g.position.y = 1.24 - (isFake(S[6]) && S[7] - t < 1 && i === 0 ? .26 : surprised < 0 ? .2 : 0));   // a sly wink before a trick
        // the rope from the post, through the knot, into his mouth
        const tip = [mx_ + up * 3, hy - .4, hz + .7], pts = [[0, 2.25, 12.6], [0, 2.2, 11], [0, 1.05, 8.6], [0, 1.0, Math.max(5.5, kz + 3)], [0, 1.0 - (S[4] < 0 ? .1 : 0), kz], tip];
        const L = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2])), total = L.reduce((u, v) => u + v, 0), n = rope.count;
        for (let i = 0; i < n; i++) {
          let d = (i + .5) / n * total, q = 0; while (q < L.length - 1 && d > L[q]) d -= L[q++];
          const a = pts[q], b = pts[q + 1], u = d / L[q], sag = Math.sin(u * Math.PI) * (bang > 0 ? .02 : .14);
          obj.position.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag, lerp(a[2], b[2], u));
          obj.lookAt(obj.position.x + b[0] - a[0], obj.position.y + b[1] - a[1], obj.position.z + b[2] - a[2]);
          obj.scale.set(1, 1, total / n); obj.updateMatrix(); rope.setMatrixAt(i, obj.matrix);
        }
        rope.instanceMatrix.needsUpdate = true;
        knot.position.set(0, 1.0, kz); knot.rotation.y = t;
        stake.visible = eased() && S[0] !== 2; stake.position.set(.9, bluffY(knotAt(Math.max(-8, S[11]))), knotAt(Math.max(-8, S[11])) - (S[11] <= -8 ? -.3 : 0));
        stake.visible = stake.visible && S[11] > -8 && stake.position.z > 0;
        // the rope drags whoever holds it
        const p = party[0];
        if (lastZ !== null && dt > 0 && S[0] === 1 && onRope(p)) { const v = clamp((kz - lastZ) / dt * .55, -2, 2); if (Math.abs(v) > .05) ctx.push?.(0, v); }
        lastZ = kz;
        // the beat
        const left = S[7] - t, live = S[0] === 1 && left < 1.15 && left > -.25, trick = isFake(S[6]);
        goldIn.visible = goldAt.visible = feet.visible = live && !trick; purpleIn.visible = feetFake.visible = live && trick; feetAt.visible = live;
        const s = .62 + Math.max(0, left) * 1.5, wob = 1 + Math.sin(t * 24) * .14;
        for (const r of [goldIn, goldAt]) r.position.set(4.9, 1.46, 3.6);
        goldIn.scale.setScalar(s); purpleIn.position.set(4.9, 1.46, 3.6); purpleIn.scale.set(s * wob, 1, s / wob); purpleIn.rotation.y = t * 5;
        const fs = .55 + Math.max(0, left) * 1.6;
        for (const r of [feet, feetFake, feetAt]) r.position.set(p.x, p.y + .07, p.z);
        feet.scale.setScalar(fs); feetFake.scale.set(fs * wob, 1, fs / wob); feetFake.rotation.y = -t * 5;
        if (live && cue !== S[6]) {
          cue = S[6];
          ctx.floatText?.(0, 2.3, kz, trick ? 'TRICK!' : 'READY...', trick ? '#c86aff' : '#ffd23d');
          if (trick) tone(600, 1300, .2, 'square', .05);
        }
        if (conch && live && !trick && left < .7 && toot !== S[6]) { toot = S[6]; tone(330, 392, .3, 'sine', .14); emit(3.5, 2.2, 1.9, ['#8affe0', '#ffffff'], { n: 8, speed: 1.5, up: 2 }); }
        if (live && left <= 0 && bang <= 0) { bang = .3; if (trick) tone(900, 1500, .12, 'square', .07); else { tone(130, 55, .22, 'triangle', .3); ctx.shake?.(.1); emit(4.9, 1.5, 3.6, '#f4e4c4', { n: 8, speed: 3, up: 2 }); } }
        bang = Math.max(0, bang - dt);
        const raise = live && left > 0 ? Math.min(1, (1.15 - left) * 1.6) : 0;
        sticks.forEach((st, i) => st.rotation.x = bang > 0 ? .7 : -.2 - raise * (trick && i ? .3 : 1.5));
        drum.scale.y = 1 - bang * .18; if (shell) shell.scale.setScalar(1 + (live && !trick && left < .7 && left > .4 ? .22 : 0));
        if (S[8] > prev[8]) { ctx.floatText?.(p.x, p.y + 2.2, p.z, 'HEAVE!', '#ffffff'); tone(180, 320, .12, 'sawtooth', .06); emit(0, 1, kz, ['#fff2a8', '#d8b070'], { n: 8, speed: 3 }); }
        if (S[9] === 110 && prev[9] === 109 && S[2] < 5) { ctx.toast?.(m.easier); ctx.banner?.('GOING EASIER', m.easier, '#8affea'); }
        if (S[9] > prev[9]) {
          const d = S[10], was = isFake(prev[6]);
          if (d > .3) { ctx.floatText?.(0, 2, kz, was ? 'NOT FOOLED' : 'PULL!', '#5affa0'); note(440 + S[4] * 30, .14, 0, 'square', .08); }
          else if (d < 0) { ctx.floatText?.(0, 2, kz, was ? 'FOOLED YA!' : 'HE PULLS!', '#ff6a5a'); tone(220, 90, .3, 'sawtooth', .1); ctx.shake?.(.2); }
          else if (was) ctx.floatText?.(0, 2, kz, 'CLEVER!', '#8affe0');
        }
        if (S[5] > prev[5] && S[0] !== 2) { ctx.callout?.(`${S[5]} OF 3: MORE WORM!`); ctx.boom?.(0, 0, -11); ctx.shake?.(.6); emit(0, .5, -11, ['#8a4a2c', '#b87448', '#e8b880'], { n: 60, speed: 7, up: 9, g: 14, life: 1.4, size: .3 }); ctx.say?.('Sir Wiggleton', S[5] === 1 ? 'Mmf?! (That was only my chin!)' : 'MMMFF! (Unhand my middle!)', '#ff9ab8'); }
        if (won) { ctx.boom?.(0, 0, -11); for (let i = 0; i < 4; i++) emit((i - 1.5) * 1.6, 1, -11, ['#8a4a2c', '#b87448', '#ff9ab8', '#ffd23d'], { n: 45, speed: 9, up: 12, g: 14, life: 1.8, size: .3 }); confetti(0, 5, -4, 60); ctx.say?.('Sir Wiggleton', 'Pfah! Keep your rope. I was only holding it for a friend.', '#ff9ab8'); }
      },
      hud: (t, party) => party[0] && !onRope(party[0]) ? 'Get to the rope!' : `Bonk GOLD, not purple · Worm ${Math.min(3, S[5] + 1)}/3 · pull ${Math.round((S[4] + 8) / 16 * 100)}%`,
      target: (t, party) => onRope(party[0]) ? null : { x: 0, y: 0, z: 6 },
      camera: () => S[0] === 2 ? view(18, .66, 0, -5, .8, 3.5) : view(15, .74, 1.2, -1.5, .58, 1.2)
    };
    return mission(m);
  }

  /* ================= 4. the living board ================= */
  const SQ = 2.4, sqX = c => (c % 7 - 3) * SQ, sqZ = c => (Math.floor(c / 7) - 3) * SQ;
  const sqAt = (x, z) => { const i = Math.round(x / SQ) + 3, j = Math.round(z / SQ) + 3; return i >= 0 && i < 7 && j >= 0 && j < 7 ? j * 7 + i : -1; };
  const cellAt = (i, j) => i >= 0 && i < 7 && j >= 0 && j < 7 ? j * 7 + i : -1;
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]], LEAP = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KINDS = ['tower', 'jester', 'hound', 'jester'];
  // the squares a piece will strike this turn
  function strikes(kind, c, turn) {
    const i = c % 7, j = Math.floor(c / 7), out = [], add = (a, b) => { const q = cellAt(i + a, j + b); if (q >= 0) out.push(q); };
    if (kind === 'tower') for (let k = 1; k < 7; k++) for (const e of [-1, 1]) turn % 2 ? add(e * k, 0) : add(0, e * k);
    else if (kind === 'jester') for (const [a, b] of DIAG) for (let k = 1; k <= 2; k++) add(a * k, b * k);
    else for (const [a, b] of LEAP) add(a, b);
    return out;
  }
  const beside = (c, q) => q !== c && Math.abs(q % 7 - c % 7) <= 1 && Math.abs(Math.floor(q / 7) - Math.floor(c / 7)) <= 1;
  const ringLvl = c => [1.2, .8, .4, 0][Math.max(Math.abs(c % 7 - 3), Math.abs(Math.floor(c / 7) - 3))];
  const lvlAt = (x, z) => { const i = Math.round(x / SQ) + 3, j = Math.round(z / SQ) + 3; return i >= 0 && i < 7 && j >= 0 && j < 7 ? ringLvl(j * 7 + i) : 0; };
  function boardStage() {
    return {
      name: 'The Porcelain Board', line: 'The Marchioness plays. You are the pieces.',
      theme: { sky: ['#0d0826', '#55307a'], fog: [46, 130], sun: '#ffe0f4', light: [.95, .86, 1], air: ['#ffe9a0', '#c8a0ff'], abyss: { type: 'stars', colors: ['#0a0620', '#3c1e62', '#ffe9a0'] } },
      floorY: -8,
      palette: { top: '#3a2a52', side: '#6a4a86', under: '#2c1c44', trim: '#ffd98a', pattern: 'stone' },
      pieces: [
        ...Array.from({ length: 49 }, (_, c) => { const i = c % 7, j = Math.floor(c / 7), y = ringLvl(c), ex = i === 0 || i === 6 ? .7 : 0, ez = j === 0 || j === 6 ? .7 : 0; return { k: 'deck', x: sqX(c) + (i === 0 ? -ex / 2 : ex / 2), y, z: sqZ(c) + (j === 0 ? -ez / 2 : ez / 2), w: SQ + ex, d: SQ + ez, thick: y + 1.4 }; }),
        ...[0, 1, 2, 3].map(k => ({ id: 'piece' + k, k: 'column', x: k * 2.4 - 3.6, z: -40, r: .72, y0: -.2, y1: 2.6, hide: true }))
      ],
      start: [0, 0, 7.2], checkpoints: [[0, 0, 7.2]], marks: { centre: [0, 1.2, 0] },
      art(a) {
        for (let c = 0; c < 49; c++) {
          const x = sqX(c), z = sqZ(c), pale = (c % 2) === 0;
          a.box(x, ringLvl(c) + .003, z, SQ - .06, .014, SQ - .06, pale ? '#efe2cc' : '#6e4a80', 'stone');
          a.box(x, ringLvl(c) + .012, z, .34, .006, .34, pale ? '#d8c4a4' : '#8a62a0', 'plain', 0, .785, 0);
        }
        // gilt nosing on every step of the ziggurat
        for (const [r, y] of [[1.5, 1.2], [2.5, .8], [3.5, .4]]) for (const s of [-1, 1]) { a.box(0, y - .06, s * (r * SQ - .02), r * SQ * 2, .1, .08, '#ffd98a', 'metal'); a.box(s * (r * SQ - .02), y - .06, 0, .08, .1, r * SQ * 2, '#ffd98a', 'metal'); }
        for (let i = 0; i < 7; i++) { a.box(sqX(i), .016, 8.75, .5, .01, .14, '#ffe9a0'); for (let k = 0; k <= i % 3; k++) a.box(-8.75, .016, sqZ(i * 7) + (k - (i % 3) / 2) * .34, .14, .01, .2, '#ffe9a0'); }
        // gilded rim, corner spires and hanging chains
        for (const s of [-1, 1]) {
          for (let k = -8; k <= 8; k += 2) { a.box(s * 9.3, -.55, k, .5, .7, .7, '#ffd98a', 'metal', 0, 0, .785); a.box(k, -.55, s * 9.3, .7, .7, .5, '#ffd98a', 'metal', .785, 0, 0); a.glow(s * 9.3, -1.25, k + 1, .18, .34, .18, '#c8a0ff'); }
          for (const f of [-1, 1]) {
            a.box(s * 9.9, -.7, f * 9.9, 1.5, 2.4, 1.5, '#4a3266', 'stone', 0, .785, 0); a.box(s * 9.9, .7, f * 9.9, 1.8, .4, 1.8, '#ffd98a', 'metal', 0, .785, 0);
            a.box(s * 9.9, 1.3, f * 9.9, .9, .9, .9, '#efe2cc', 'bone', .785, .785, 0); a.glow(s * 9.9, 2.3, f * 9.9, .34, .9, .34, '#ffe9a0', 0, .785, 0);
            for (let y = 3; y < 22; y += .8) a.glow(s * 10.3, y, f * 10.3, (y * 1.25 | 0) % 2 ? .14 : .36, .8, (y * 1.25 | 0) % 2 ? .36 : .14, '#6a588a');
            for (let k = 0; k < 4; k++) a.box(s * 9.9, -2.6 - k * 1.1, f * 9.9, 1.1 - k * .24, 1.2, 1.1 - k * .24, k % 2 ? '#3a2658' : '#2c1c44', 'stone', 0, k * .6, 0);
          }
        }
        // the Marchioness's dais and curtains beyond the north edge
        for (let k = 0; k < 4; k++) a.box(0, -3.4 + k * .8, -12.6 - k * .15, 7.4 - k * 1.1, .8, 4.4 - k * .6, k % 2 ? '#8a62a0' : '#5a3a76', 'stone');
        a.box(0, -6, -12.8, 6, 5, 3.6, '#3a2456', 'stone');
        for (const s of [-1, 1]) {
          a.box(s * 6.6, 3.4, -15, .7, 14, .7, '#ffd98a', 'metal');
          for (let k = 0; k < 6; k++) a.box(s * (6 - k * .5), 6.6 - (k % 2) * .25 - k * .28, -15.3, .62, 7.6 - k * 1.1, .4, k % 2 ? '#a82a58' : '#8a1e48', 'cloth');
          a.glow(s * 6.6, 10.9, -15, .8, .8, .8, '#ffe9a0', .6, .785, .6);
        }
        a.box(0, 10.4, -15.2, 14.2, 1, .6, '#a82a58', 'cloth'); a.box(0, 11.05, -15.2, 14.6, .34, .8, '#ffd98a', 'metal');
        for (let i = -6; i <= 6; i++) a.box(i * 1.05, 9.75 - (i % 2 ? .12 : 0), -14.95, .7, .5, .1, '#ffd98a', 'cloth', 0, 0, .785);
        // enormous pieces from older games drifting far off
        for (const [x, z, y, c] of [[-27, -18, 0, '#efe2cc'], [28, -24, 3, '#6e4a80'], [-22, -40, 5, '#6e4a80'], [20, -44, -2, '#efe2cc'], [-34, 6, -5, '#4a3266']]) {
          a.far(x, y - 4, z, 6, 1.4, 6, c, 'stone'); for (let k = 0; k < 30; k++) a.glow(x, y + 7.8 + k * 1.3, z, k % 2 ? .14 : .4, 1.1, k % 2 ? .4 : .14, '#4a3a6a'); a.far(x, y - 2.8, z, 4.4, 1, 4.4, c, 'stone'); a.far(x, y + .4, z, 2.6, 5.4, 2.6, c, 'stone'); a.far(x, y + 3.5, z, 3.8, .9, 3.8, c, 'stone'); a.far(x, y + 5, z, 2.8, 2.2, 2.8, c, 'stone', 0, .785, 0); a.far(x, y + 6.8, z, 1, 1.4, 1, '#ffd98a', 'metal', 0, .785, 0);
        }
        for (let i = 0; i < 10; i++) a.sparkle(Math.sin(i * .628) * 11, 1, Math.cos(i * .628) * 11, 1.4, ['#ffe9a0', '#c8a0ff', '#ffffff'], .7, .5);
      }
    };
  }

  function board(params, stage, R) {
    // [4] turn [5] turn start [6..9] her pieces (-1 gone) [10..13] where they go next [14,15] pawns (-1 none)
    // [16] dazed piece [17] captures [18] pawn hops [19] turns since the board was reset [20] she has cheated
    const S = new Array(21).fill(0);
    for (let k = 6; k < 16; k++) S[k] = -1;
    S[16] = -1;
    const notes = has('thimble_notes'), die = has('loaded_die'), rnd = Array.from({ length: 128 }, () => R()), extra = new THREE.Group();
    const HOMES = [cellAt(1, 1), cellAt(5, 1), cellAt(3, 2), cellAt(3, 0)], PAWN_HOME = [cellAt(2, 6), cellAt(4, 6)];
    const turnLen = () => (living(ctx.party()).length < 2 ? 5.2 : 4.6) + (S[2] >= 5 ? 3 : 0) + (S[19] === 0 ? 3 : 0);
    const need = () => S[2] >= 5 || living(ctx.party()).length < 2 ? 1 : 2;      // a goblin on its own can only be in one place
    const dangerNow = () => { const set = new Set(); for (let k = 0; k < 4; k++) if (S[6 + k] >= 0 && k !== S[16]) for (const q of strikes(KINDS[k], S[6 + k], S[4])) set.add(q); return set; };
    const pawnsAt = () => [S[14], S[15]].filter(c => c >= 0);
    const squaresOf = party => living(party).map(p => sqAt(p.x, p.z)).filter(c => c >= 0);
    const adjacentTo = (c, party) => [...squaresOf(party), ...pawnsAt()].filter(q => beside(c, q));

    /* her three kinds of piece */
    const china = '#f2ecf6', shade_ = '#c9bcd8', gold = '#ffd98a';
    const plinth = (b, c) => { b.box(0, .14, 0, 1.72, .28, 1.72, '#4a3266', 'stone'); b.box(0, .36, 0, 1.44, .18, 1.44, gold, 'metal'); b.box(0, .55, 0, 1.18, .22, 1.18, c, 'bone', 0, .785, 0); };
    const builders = {
      tower: (b, l) => { plinth(b, china); b.box(0, 1.25, 0, .96, 1.3, .96, china, 'brick'); b.box(0, 1.98, 0, 1.3, .24, 1.3, shade_, 'bone'); b.box(0, 2.2, 0, 1.2, .24, 1.2, china, 'brick'); for (const e of [-1, 1]) for (const f of [-1, 1]) { b.box(e * .44, 2.5, f * .44, .34, .42, .34, china, 'bone'); l.box(e * .44, 2.74, f * .44, .16, .08, .16, '#ff6a9a'); } for (const e of [-1, 1]) { l.box(e * .22, 1.45, .49, .18, .28, .02, '#ff4a7a'); } b.box(0, .98, .49, .5, .12, .04, '#4a2a5a'); b.box(0, 1.9, .66, .2, .3, .04, gold, 'metal'); },
      jester: (b, l) => { plinth(b, shade_); b.box(0, 1.05, 0, .86, .8, .72, '#8a2a6a', 'cloth'); b.box(-.22, 1.05, .37, .42, .8, .02, '#2a8a8a', 'cloth'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.box(Math.sin(a) * .48, 1.46, Math.cos(a) * .48, .3, .28, .08, i % 2 ? gold : china, 'cloth', .5, a, .785); } b.box(0, 1.85, 0, .7, .62, .62, china, 'bone'); for (const e of [-1, 1]) { l.box(e * .17, 1.92, .32, .14, .14, .02, '#c85aff'); b.box(e * .24, 1.72, .32, .12, .12, .02, '#ff8aa8'); b.box(e * .38, 2.34, 0, .26, .7, .26, e < 0 ? '#2a8a8a' : '#8a2a6a', 'cloth', 0, 0, -e * .7); l.box(e * .66, 2.58, 0, .18, .18, .18, gold, 'plain', .6, .785, .6); } b.box(0, 1.66, .32, .3, .06, .02, '#8a1a3a'); b.box(0, 2.34, 0, .24, .5, .24, gold, 'cloth'); },
      hound: (b, l) => { plinth(b, china); b.box(0, 1.05, -.05, .82, .85, .7, china, 'bone'); b.box(0, 1.65, .05, .6, .6, .6, china, 'bone', .25, 0, 0); b.box(0, 2.05, .26, .76, .6, .74, china, 'bone'); b.box(0, 1.94, .82, .46, .36, .5, shade_, 'bone'); b.box(0, 2.04, 1.1, .22, .18, .1, '#4a2a5a'); b.box(0, 1.72, .78, .4, .12, .46, china, 'bone', .2, 0, 0); for (const e of [-1, 1]) { l.box(e * .26, 2.18, .64, .14, .14, .03, '#4affd0'); b.box(e * .32, 2.52, .08, .22, .5, .14, shade_, 'bone', 0, 0, -e * .25); b.box(e * .14, 1.76, 1.0, .07, .16, .07, '#ffffff'); b.box(e * .3, .85, .38, .24, .7, .24, china, 'bone'); } for (let i = 0; i < 4; i++) b.box(0, 2.3 - i * .36, -.3 - i * .06, .18, .34, .26, gold, 'metal', -.3, 0, 0); b.box(0, 1.56, .08, .72, .14, .72, '#c8304a', 'cloth'); }
    };
    const men = KINDS.map(kind => { const g = model(builders[kind]); extra.add(g); g.position.set(0, -30, 0); return g; });
    // markers: red struck squares, gold places to stand, lamps over each piece
    const red = Array.from({ length: 49 }, (_, c) => part(extra, sqX(c), .03, sqZ(c), (b, l) => {
      for (const e of [-1, 1]) { l.box(e * 1.02, 0, 0, .14, .02, 2.18, '#ff3a5a'); l.box(0, .002, e * 1.02, 2.18, .02, .14, '#ff3a5a'); }
      l.box(0, .004, 0, 1.3, .016, .2, '#ff3a5a', 'plain', 0, .785, 0); l.box(0, .006, 0, 1.3, .016, .2, '#ff3a5a', 'plain', 0, -.785, 0);
    }));
    const golds = Array.from({ length: 32 }, () => part(extra, 0, .045, 0, (b, l) => { for (const e of [-1, 1]) for (const f of [-1, 1]) { l.box(e * .82, 0, f * .96, .34, .02, .12, '#ffd23d'); l.box(e * .96, 0, f * .82, .12, .02, .34, '#ffd23d'); } }));
    const lamps = KINDS.map(() => [0, 1].map(i => part(extra, 0, 0, 0, (b, l) => { b.box(0, 0, 0, .42, .42, .42, '#2a1a3a', 'metal', .6, .785, 0); l.box(0, 0, 0, .3, .3, .3, '#ffe95a', 'plain', .6, .785, 0); l.box(0, .02, 0, .34, .1, .34, '#ffffff', 'plain', .6, .785, 0); })));
    const unlit = KINDS.map(() => [0, 1].map(() => part(extra, 0, 0, 0, b => b.box(0, 0, 0, .3, .3, .3, '#4a3a5a', 'metal', .6, .785, 0))));
    const ghosts = KINDS.map(() => ringMesh(.85, '#9a7aff', 12, .12, .55)), ways = KINDS.map(() => arrowMesh(1.8, '#9a7aff'));
    extra.add(...ghosts, ...ways);
    const dice = model((b, l) => { b.box(0, 0, 0, .66, .66, .66, '#f4f0e8', 'bone'); for (const [x, y, z] of [[-.18, .18, .34], [0, 0, .34], [.18, -.18, .34]]) l.box(x, y, z, .12, .12, .02, '#c8304a'); b.box(0, .34, 0, .14, .02, .14, '#c8304a'); b.box(.34, .14, .14, .02, .14, .14, '#c8304a'); b.box(.34, -.14, -.14, .02, .14, .14, '#c8304a'); });
    extra.add(dice);
    const pawns = [0, 1].map(i => { const g = new THREE.Group(); part(g, 0, 0, 0, b => { b.box(0, .1, 0, 1.2, .2, 1.2, '#8a5a30', 'wood'); b.box(0, .23, 0, .9, .08, .9, '#c8904a', 'wood'); }); const f = goblinModel(i ? '#e8802a' : '#3a8ae0', '#8ad86a'); f.position.y = .26; f.scale.set(1.05, 1.05, .45); g.add(f); part(g, 0, 1.95, 0, (b, l) => l.box(0, 0, 0, .2, .3, .2, '#8affe0', 'plain', 0, .785, .785)); extra.add(g); g.position.set(0, -30, 0); return g; });
    // the Marchioness herself
    const lady = new THREE.Group(); extra.add(lady); lady.position.set(0, -.2, -12.8); lady.scale.setScalar(1.25);
    [[3.4, .7], [2.9, 1.3], [2.3, 1.85], [1.7, 2.35]].forEach(([w, y], i) => part(lady, 0, y, 0, b => { b.box(0, 0, i * .004, w, .6, w * .66, i % 2 ? '#c8306a' : '#a82458', 'cloth'); b.box(0, -.28, 0, w + .12, .1, w * .66 + .12, gold, 'cloth'); for (let k = -2; k <= 2; k++) b.box(k * w * .19, 0, w * .335, .16, .34, .04, china, 'cloth', 0, 0, .785); }));
    part(lady, 0, 3.25, 0, b => { b.box(0, 0, 0, 1, 1.3, .7, '#8a1e48', 'cloth'); b.box(0, .1, .36, .34, 1, .04, china, 'bone'); for (let k = 0; k < 4; k++) b.box(0, .4 - k * .25, .39, .5 - k * .07, .06, .02, gold, 'metal'); b.box(0, .72, 0, 1.2, .2, .8, gold, 'cloth'); for (let i = -4; i <= 4; i++) b.box(i * .24, 1.2 - Math.abs(i) * .1, -.36, .3, 1.2 - Math.abs(i) * .12, .1, china, 'cloth', 0, 0, -i * .14); b.box(0, .9, 0, .34, .34, .34, china, 'bone'); });
    const lh = part(lady, 0, 4.55, .06, (b, l) => {
      b.box(0, .34, 0, 1, 1.04, .86, china, 'bone'); b.box(0, -.22, .08, .66, .2, .62, china, 'bone');
      for (const e of [-1, 1]) { l.box(e * .22, .44, .44, .22, .09, .02, '#c85aff'); b.box(e * .22, .54, .445, .3, .06, .02, '#3a1a4a', 'plain', 0, 0, e * .2); b.box(e * .3, .22, .44, .2, .18, .02, '#ff8aa8'); b.box(e * .56, .2, 0, .14, .3, .14, gold, 'metal'); b.box(e * .58, .7, -.05, .3, 1, .8, '#3a2458', 'fur'); }
      b.box(0, .06, .44, .24, .14, .02, '#a81a3a'); b.box(.33, .12, .45, .07, .07, .02, '#2a1020');
      [[1.24, .44, 1.0], [1.04, .5, 1.45], [.82, .5, 1.92], [.56, .42, 2.34]].forEach(([w, h, y], i) => b.box(0, y, -.04, w, h, w * .8, i % 2 ? '#4a2e6e' : '#3a2458', 'fur'));
      for (const e of [-1, 0, 1]) { b.box(e * .34, 2.75 - Math.abs(e) * .16, .04, .14, .42, .14, gold, 'metal'); l.box(e * .34, 3.02 - Math.abs(e) * .16, .04, .16, .16, .16, '#ff6a9a', 'plain', .6, .785, .6); }
      l.box(0, 1.3, .48, .22, .3, .06, '#4ad8ff', 'plain', 0, 0, .785);
    });
    const wandArm = part(lady, .72, 3.75, .1, (b, l) => { b.box(.14, -.4, .1, .3, .9, .3, '#8a1e48', 'cloth'); b.box(.2, -.85, .34, .22, .22, .6, china, 'bone'); b.box(.2, -.2, .66, .1, 2.4, .1, gold, 'metal'); l.box(.2, 1.12, .66, .42, .42, .42, '#ff6a9a', 'plain', .6, .785, .6); for (const e of [-1, 1]) l.box(.2 + e * .34, 1.12, .66, .24, .08, .08, '#ffe9a0'); });
    const fan = part(lady, -.72, 3.6, .1, b => { b.box(-.14, -.35, .1, .3, .9, .3, '#8a1e48', 'cloth'); for (let i = -3; i <= 3; i++) b.box(-.2 + Math.sin(i * .3) * .5, -.5 + Math.cos(i * .3) * .5, .5 + i * .004, .24, 1, .04, i % 2 ? gold : china, 'cloth', 0, 0, -i * .3); });

    let flashT = 0, wave = 0, placed = [-9, -9, -9, -9], lastTick = -1;
    const struck = new Set();
    function reset(t) {
      for (let k = 0; k < 4; k++) S[6 + k] = HOMES[k];
      const free = Math.max(0, 3 - ctx.party().length);
      S[14] = free > 0 ? PAWN_HOME[0] : -1; S[15] = free > 1 ? PAWN_HOME[1] : -1;
      S[19] = 0; S[5] = t; plan(t);
    }
    // where each piece will step at the end of this turn: away from your side when it can
    function plan() {
      const taken = new Set([...squaresOf(ctx.party()), ...pawnsAt(), ...[0, 1, 2, 3].map(k => S[6 + k]).filter(c => c >= 0)]);
      S[16] = die ? (() => { const up = [0, 1, 2, 3].filter(k => S[6 + k] >= 0); return up.length ? up[S[4] % up.length] : -1; })() : -1;
      for (let k = 0; k < 4; k++) {
        const c = S[6 + k]; S[10 + k] = c;
        if (c < 0 || k === S[16]) continue;
        const i = c % 7, j = Math.floor(c / 7), moves = KINDS[k] === 'tower' ? [...ORTHO, ...ORTHO.map(([a, b]) => [a * 2, b * 2])] : KINDS[k] === 'jester' ? DIAG : LEAP;
        const options = moves.map(([a, b]) => cellAt(i + a, j + b)).filter(q => q >= 0 && Math.floor(q / 7) < 6 && !taken.has(q));
        if (!options.length || rnd[(S[4] * 4 + k) % 128] < (S[2] >= 5 ? .5 : .1)) continue;
        S[10 + k] = options[Math.floor(rnd[(S[4] * 4 + k + 61) % 128] * options.length)];
        taken.add(S[10 + k]);
      }
    }

    const m = {
      title: 'THE LIVING BOARD', color: '#c8a0ff', S, how: 'End a turn with 2 of your pieces beside hers. Stay off red!', short: '2 beside her piece. Never on red!',
      winText: 'CHECKMATE, MARCHIONESS!', failText: 'SHE RESETS THE BOARD', easier: 'One piece beside hers is now enough',
      itemLine: [notes && 'Thimble Notes show her next steps', die && 'The Loaded Die freezes one piece a turn'].filter(Boolean).join('. ') || null,
      begin(t) { S[4] = 1; reset(t); },
      setback(t) {                                  // she stands a broken piece back up
        const taken = new Set([...squaresOf(ctx.party()), ...pawnsAt(), ...[0, 1, 2, 3].map(k => S[6 + k])]);
        const k = [0, 1, 2, 3].find(k => S[6 + k] < 0 && !taken.has(HOMES[k]));
        if (k !== undefined) { S[6 + k] = HOMES[k]; S[17] = Math.max(0, S[17] - 1); }
        S[19] = 0; S[5] = t; plan(t); m.fail();
      },
      peek: () => ({ dangerNow, turnLen, need, sqX, sqZ, beside, sqAt }),
      host(dt, t, party, swings) {
        // bonk a painted pawn to hop it one square away from you
        for (const s of swings) for (let q = 14; q < 16; q++) {
          if (S[q] < 0 || dist(s.x, s.z, sqX(S[q]), sqZ(S[q])) > 2.3) continue;
          let dx = sqX(S[q]) - s.x, dz = sqZ(S[q]) - s.z;
          if (Math.hypot(dx, dz) < .5) { dx = Math.sin(s.face); dz = Math.cos(s.face); }
          const L = Math.hypot(dx, dz), c = S[q], to = cellAt(c % 7 + Math.round(dx / L * 1.1), Math.floor(c / 7) + Math.round(dz / L * 1.1));
          if (to >= 0 && to !== c && ![0, 1, 2, 3].some(k => S[6 + k] === to) && S[q === 14 ? 15 : 14] !== to) { S[q] = to; S[18]++; }
          break;
        }
        if (t - S[5] < turnLen()) return;
        const danger = dangerNow();
        for (let q = 14; q < 16; q++) if (S[q] >= 0 && danger.has(S[q])) S[q] = PAWN_HOME[q - 14];
        const safe = [...living(party).map(p => sqAt(p.x, p.z)).filter(c => c >= 0 && !danger.has(c)), ...pawnsAt().filter(c => !danger.has(c))];
        for (let k = 0; k < 4; k++) if (S[6 + k] >= 0 && safe.filter(q => beside(S[6 + k], q)).length >= need()) { S[6 + k] = -1; S[10 + k] = -1; S[17]++; }
        if ([0, 1, 2, 3].every(k => S[6 + k] < 0)) return m.win();
        if (!S[20] && S[17] >= 3) {                       // down to her last: she cheats two back onto the board
          const used = new Set([...squaresOf(party), ...pawnsAt(), ...[0, 1, 2, 3].map(k => S[6 + k])]);
          let back = 0;
          for (let k = 0; k < 4 && back < 2; k++) if (S[6 + k] < 0 && !used.has(HOMES[k])) { S[6 + k] = HOMES[k]; used.add(HOMES[k]); back++; }
          if (back) { S[20] = 1; S[19] = 0; }
        }
        S[4]++; S[19]++;
        if (S[19] >= 14) { m.fail(); reset(t); return; }
        const busy = new Set([...squaresOf(party), ...pawnsAt()]);
        for (let k = 0; k < 4; k++) if (S[6 + k] >= 0 && S[10 + k] >= 0 && !busy.has(S[10 + k])) S[6 + k] = S[10 + k];
        S[5] = t; plan(t);
      },
      draw(dt, t, party, prev, won) {
        if (!extra.parent) { m.root.add(extra); ctx.say?.('The Marchioness', 'My board, my rules. Little green pieces do as they are told.', '#c8a0ff'); }
        const run = S[0] === 1, len = turnLen(), left = run ? Math.max(0, len - (t - S[5])) : 0;
        // a turn has just ended: strike with the old positions, then show the new
        if (S[4] > prev[4] && prev[0] === 1) {
          struck.clear();
          for (let k = 0; k < 4; k++) if (prev[6 + k] >= 0 && k !== prev[16]) for (const q of strikes(KINDS[k], prev[6 + k], prev[4])) struck.add(q);
          flashT = .8; wave = 1; tone(200, 700, .2, 'square', .1); note(150, .4, .08, 'sawtooth', .12); ctx.shake?.(.3);
          for (const q of struck) emit(sqX(q), ringLvl(q) + .3, sqZ(q), ['#ff3a5a', '#ffb0c0'], { n: 3, speed: 1.5, up: 4, life: .5, size: .16 });
          const p = party[0], c = sqAt(p.x, p.z);
          if (c >= 0 && struck.has(c) && p.alive !== false) {
            const x = sqX(cellAt(1 + (hash(p.peer) % 5), 6));
            emit(p.x, p.y + 1, p.z, '#ff3a5a', { n: 20, speed: 5 }); ctx.place?.(x, 0, sqZ(48), Math.PI); sting(30); ctx.floatText?.(x, 2.2, sqZ(48), 'TAKEN!', '#ff6a8a');
          }
        }
        flashT = Math.max(0, flashT - dt); wave = Math.max(0, wave - dt);
        const danger = run ? dangerNow() : new Set(), urgent = left < 2.5;
        red.forEach((g, c) => {
          const old = flashT > 0 && struck.has(c);
          g.visible = old || (run && danger.has(c) && (!urgent || Math.floor(t * 8) % 2 === 0));
          if (g.visible) { g.position.y = ringLvl(c) + (old ? .08 + (.8 - flashT) * .5 : .03); g.scale.setScalar(old ? 1.04 : urgent ? .98 : .9); }
        });
        let gi = 0;
        for (let k = 0; k < 4; k++) {
          const c = S[6 + k], g = men[k];
          if (c !== placed[k]) { ctx.layers?.set('piece' + k, c >= 0 ? { x: sqX(c), y: 2.6 + ringLvl(c), z: sqZ(c), on: true } : { on: false }); placed[k] = c; }
          if (c >= 0) {
            const x = sqX(c), z = sqZ(c);
            if (g.position.y < -20) g.position.set(x, 9 + ringLvl(c), z);
            const d = Math.hypot(x - g.position.x, z - g.position.z), k_ = Math.min(1, dt * 6);
            g.position.x += (x - g.position.x) * k_; g.position.z += (z - g.position.z) * k_;
            const floor = Math.min(1.5, d) * .7;
            g.position.y = d > .1 ? ringLvl(c) + floor : g.position.y + (ringLvl(c) - g.position.y) * Math.min(1, dt * 8);
            g.rotation.y = k === S[16] ? Math.sin(t * 2) * .12 : 0; g.rotation.z = k === S[16] ? Math.sin(t * 3) * .1 : 0;
            const count = adjacentTo(c, party).filter(q => !danger.has(q)).length, n = need();
            for (let i = 0; i < 2; i++) {
              const pos = [x + (n === 1 ? 0 : i ? .34 : -.34), ringLvl(c) + 3.35 + Math.sin(t * 3 + k + i) * .08, z];
              lamps[k][i].visible = run && i < n && i < count; unlit[k][i].visible = run && i < n && i >= count;
              lamps[k][i].position.set(...pos); unlit[k][i].position.set(...pos); lamps[k][i].rotation.y = t * 2;
            }
            // gold corners: squares that are beside her and safe
            if (run) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
              const q = cellAt(c % 7 + a, Math.floor(c / 7) + b);
              if ((a || b) && q >= 0 && !danger.has(q) && !men.some((_, j) => S[6 + j] === q) && gi < golds.length) { const s = golds[gi++]; s.visible = true; s.position.set(sqX(q), ringLvl(q) + .045, sqZ(q)); s.scale.setScalar(.9 + Math.sin(t * 4 + q) * .04); }
            }
          } else {
            if (prev[6 + k] >= 0 && g.position.y > -20) { const x = g.position.x, z = g.position.z; emit(x, lvlAt(x, z) + 1.4, z, [china, gold, '#c85aff'], { n: 60, speed: 7, up: 6, g: 12, life: 1.3, size: .24 }); ctx.boom?.(x, lvlAt(x, z), z); ctx.floatText?.(x, lvlAt(x, z) + 3, z, 'SHATTERED!', '#ffd23d'); [700, 900, 1200].forEach((f, i) => note(f, .12, i * .06, 'square', .08)); }
            g.position.y = -30;
            lamps[k].forEach(l => l.visible = false); unlit[k].forEach(l => l.visible = false);
          }
          const nx = S[10 + k], show = notes && run && c >= 0 && nx >= 0 && nx !== c;
          ghosts[k].visible = ways[k].visible = show;
          if (show) { ghosts[k].position.set(sqX(nx), ringLvl(nx) + .07, sqZ(nx)); ghosts[k].rotation.y = t; const L = dist(sqX(nx), sqZ(nx), sqX(c), sqZ(c)); ways[k].position.set(sqX(c), Math.max(ringLvl(c), ringLvl(nx)) + .075, sqZ(c)); ways[k].rotation.y = Math.atan2(sqX(nx) - sqX(c), sqZ(nx) - sqZ(c)); ways[k].scale.z = L / 1.8; }
        }
        for (; gi < golds.length; gi++) golds[gi].visible = false;
        dice.visible = run && S[16] >= 0 && S[6 + S[16]] >= 0;
        if (dice.visible) { dice.position.set(sqX(S[6 + S[16]]), ringLvl(S[6 + S[16]]) + 4.1, sqZ(S[6 + S[16]])); dice.rotation.set(t, t * 1.4, 0); }
        pawns.forEach((g, i) => {
          const c = S[14 + i];
          if (c < 0) { g.position.y = -30; return; }
          if (g.position.y < -20) g.position.set(sqX(c), ringLvl(c), sqZ(c));
          const d = Math.hypot(sqX(c) - g.position.x, sqZ(c) - g.position.z), k_ = Math.min(1, dt * 9);
          g.position.x += (sqX(c) - g.position.x) * k_; g.position.z += (sqZ(c) - g.position.z) * k_; g.position.y = lvlAt(g.position.x, g.position.z) + Math.min(1, d) * .9;
        });
        if (S[18] > prev[18]) { tone(300, 600, .12, 'square', .09); }
        if (S[20] > prev[20]) { ctx.callout?.('CHEATER!'); ctx.say?.('The Marchioness', 'Two of my fallen stand up again. My board, my rules!', '#c8a0ff'); ctx.shake?.(.5); [200, 260, 330].forEach((f, i) => note(f, .3, i * .12, 'sawtooth', .1)); }
        // the Marchioness: fans herself, and sweeps her wand when the turn ends
        lady.position.y = -.2 + Math.sin(t * 1.4) * .12;
        lh.rotation.y = Math.sin(t * .6) * .22; lh.rotation.x = S[0] === 2 ? .5 : left < 3 && run ? .18 : 0;
        wandArm.rotation.z = wave > 0 ? Math.sin(wave * Math.PI) * 1.3 : -.1 + Math.sin(t * 1.3) * .08; wandArm.rotation.x = wave > 0 ? wave * 1.2 : 0;
        fan.rotation.z = Math.sin(t * (run && left < 3 ? 14 : 4)) * .18;
        if (run && left < 3.2 && left > .2 && Math.ceil(left) !== lastTick) { lastTick = Math.ceil(left); note(500 + (3 - lastTick) * 120, .08, 0, 'square', .07); const p = party[0]; ctx.floatText?.(p.x, p.y + 2.3, p.z, String(lastTick), '#ffffff'); }
        if (won) { for (let i = 0; i < 6; i++) confetti(-7 + i * 2.8, 2, -4 + (i % 2) * 6, 30); men.forEach(g => g.position.y = -30); ctx.say?.('The Marchioness', 'Cheating! Teamwork is cheating! ...Play again on Sunday?', '#c8a0ff'); }
        if (S[0] === 2) lady.position.y -= Math.min(1.2, (t - S[3]) * .5);
      },
      hud: (t) => {
        const c = sqAt(me().x, me().z);
        return `${Math.ceil(Math.max(0, turnLen() - (t - S[5])))}s · ${c >= 0 && dangerNow().has(c) ? 'MOVE! You are on red' : `her pieces left: ${[0, 1, 2, 3].filter(k => S[6 + k] >= 0).length}`}`;
      },
      target: () => { const p = me(); let best = null, d = 1e9; for (let k = 0; k < 4; k++) if (S[6 + k] >= 0) { const q = dist(p.x, p.z, sqX(S[6 + k]), sqZ(S[6 + k])); if (q < d) { d = q; best = { x: sqX(S[6 + k]), y: ringLvl(S[6 + k]), z: sqZ(S[6 + k]) }; } } return best; },
      camera: () => view(18, .9, 0, -4.4, .6, 2.4, 1.5)
    };
    return mission(m);
  }

  /* ================= 5. the giant's hide and seek ================= */
  const HOME = [0, -7.6], TOKENS = 16;
  const boardY = z => (z < -4 ? .8 : z < -3 ? .4 : 0);
  function hideStage() {
    return {
      name: 'The Giant\'s Table', line: 'He is counting his goblin pieces. You are not one.',
      theme: { sky: ['#150d14', '#5e3624'], fog: [44, 120], sun: '#ffd08a', light: [1, .82, .62], air: ['#ffd98a', '#ffb060'], abyss: { type: 'dark', colors: ['#120a08', '#2a1a12', '#ffcf7a'] } },
      floorY: -13,
      palette: { top: '#a4703c', side: '#76492a', under: '#4a2c18', trim: '#d8a060', pattern: 'wood' },
      pieces: [{ k: 'deck', x: 0, y: 0, z: 3.15, w: 22, d: 12.3, thick: 1.2 }, { k: 'deck', x: 0, y: .4, z: -3.5, w: 22, d: 1, thick: 1.6 }, { k: 'deck', x: 0, y: .8, z: -6.65, w: 22, d: 5.3, thick: 2 }],
      start: [0, 0, 7.4], checkpoints: [[0, 0, 7.4]], marks: { home: [HOME[0], 0, HOME[1]] },
      art(a) {
        for (let i = 0; i < 11; i++) { const c = i % 2 ? '#a06a38' : '#b07a44'; a.box(-10 + i * 2, .002, 3.1, 1.96, .014, 12.1, c, 'wood'); a.box(-10 + i * 2, .802, -6.6, 1.96, .014, 5.1, c, 'wood'); }
        // the bread board's carved edge and a butter knife lying along it
        a.box(0, .74, -4.03, 22, .12, .1, '#e8c078', 'wood'); a.box(0, .34, -3.03, 22, .12, .1, '#e8c078', 'wood');
        // a checked cloth runner across the middle
        for (let i = 0; i < 12; i++) for (let j = 1; j < 6; j++) a.box(-8.25 + i * 1.5, .012, -3.75 + j * 1.5, 1.5, .012, 1.5, (i + j) % 2 ? '#c8584a' : (i % 2 ? '#e8d8c0' : '#dcc8ac'), 'cloth');
        for (const [z, y] of [[4.62, 0], [-2.8, 0]]) a.box(0, y + .016, z, 18, .016, .18, '#f4e4c4', 'cloth'); for (let i = 0; i < 24; i++) a.box(-8.8 + i * .766, .015, 4.95, .14, .014, .5, '#e8d8c0', 'cloth');
        a.box(0, .02, 7.4, 2.4, .016, 1.6, '#6a8a4a', 'cloth');
        // table legs running down into the dark
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { a.box(sx * 9.6, -7.5, sz * 8, 1.7, 13, 1.7, '#6e4426', 'wood'); for (const y of [-2.6, -9]) a.box(sx * 9.6, y, sz * 8, 2.2, .6, 2.2, '#8a5a34', 'wood'); }
        for (const sz of [-1, 1]) a.box(0, -2, sz * 8.4, 18, 1.2, .5, '#5e3a20', 'wood');
        // candle, mug, spoon and books off the edges
        const candle = (x, z, h) => { a.box(x, -6.5, z, 2.6, 8, 2.6, '#5e3a20', 'wood'); a.box(x, -2.3, z, 3, .4, 3, '#8a5a34', 'wood'); a.box(x, -1.95, z, 2.2, .3, 2.2, '#c8a030', 'metal', 0, .785, 0); a.box(x, -1.8 + h / 2, z, 1.1, h, 1.1, '#f4e8cc', 'cloth'); for (let k = 0; k < 5; k++) a.box(x + Math.sin(k * 2.4) * .58, -1.8 + h - .3 - k * .22, z + Math.cos(k * 2.4) * .58, .22, .6 + k * .12, .22, '#fff4dc', 'cloth'); a.fire(x, -1.7 + h, z, ['#ffb02e', '#fff2a8'], 1.6); };
        candle(-13.4, -4, 4.4); candle(13.6, 3, 3);
        a.box(14, -7, -6, 4.4, 9, 4.4, '#5e3a20', 'wood'); a.box(14, -.9, -6, 3.6, 3.4, 3.6, '#3a6a9a', 'bone'); a.box(14, -.9, -6, 3.7, .5, 3.7, '#e8e0d0', 'bone'); a.box(14, .82, -6, 3.3, .1, 3.3, '#4a2410', 'plain'); for (const [dx, dy, h] of [[2.3, -.2, .5], [2.6, -.9, 1.4], [2.3, -1.7, .5]]) a.box(14 + dx, -.0 + dy, -6, .9, h, .6, '#3a6a9a', 'bone'); a.smoke(14, 1.2, -6, ['#e8dcd0', '#c8b8a8'], 1.6);
        a.box(-14.4, -5, 5, 5, 7, 7, '#5e3a20', 'wood'); for (let k = 0; k < 3; k++) { a.box(-14.4, -1.1 + k * .75, 5, 4.4 - k * .3, .72, 5.6 - k * .5, ['#8a2a34', '#2a5a4a', '#4a3a7a'][k], 'cloth', 0, k * .12 - .1, 0); a.box(-12.25 - k * .15, -1.1 + k * .75, 5, .1, .5, 5.2 - k * .5, '#f4e8cc', 'plain', 0, k * .12 - .1, 0); }
        a.box(12.8, -1.6, 8.4, .8, .24, 6, '#c8c8d8', 'metal', 0, .5, 0); a.box(11.3, -1.55, 5.6, 1.8, .4, 2.4, '#d8d8e8', 'metal', 0, .5, 0); a.box(12.8, -5, 8.4, 3.2, 6.6, 3.2, '#5e3a20', 'wood');
        // the cabin wall behind him, with a moonlit window and shelves
        for (let i = 0; i < 24; i++) a.far(-46 + i * 4, 6 + (i % 2) * .1, -27, 3.94, 38, 1, i % 3 ? '#3c2418' : '#462a1a', 'wood');
        for (const s of [-1, 1]) {
          a.glow(s * 17, 12, -26.3, 6.4, 7.4, .1, '#1c2a5a'); a.glow(s * 17 - 1.2, 13.4, -26.2, 2.2, 2.2, .1, '#fff2c8', 0, 0, .785); for (let k = 0; k < 7; k++) a.glow(s * 17 + Math.sin(k * 2.3) * 2.6, 12 + Math.cos(k * 3.1) * 3, -26.2, .16, .16, .1, '#ffffff');
          a.far(s * 17, 12, -25.9, .4, 7.8, .4, '#8a5a34', 'wood'); a.far(s * 17, 12, -25.9, 6.8, .4, .4, '#8a5a34', 'wood'); for (const e of [-1, 1]) { a.far(s * 17 + e * 3.4, 12, -25.9, .6, 8.2, .6, '#8a5a34', 'wood'); a.far(s * 17, 12 + e * 3.9, -25.9, 7.4, .6, .8, '#8a5a34', 'wood'); }
          for (let r = 0; r < 2; r++) { const y = -.5 + r * 5; a.far(s * 22, y, -25, 10, .5, 2.4, '#6e4426', 'wood'); for (let k = 0; k < 4; k++) { const x = s * (18.4 + k * 2.3), h = 1.6 + (k * 7 + r * 3) % 4 * .35; a.far(x, y + .25 + h / 2, -25, 1.6, h, 1.6, ['#4a8a6a', '#a8603a', '#5a6aa8', '#a8903a'][(k + r) % 4], 'bone'); a.far(x, y + .4 + h, -25, 1.2, .36, 1.2, '#8a5a34', 'wood'); } }
        }
        for (let i = 0; i < 4; i++) a.sparkle(-9 + i * 6, 3, -2 + (i % 2) * 4, 3, ['#ffe9a0'], .5, -.15);
      }
    };
  }

  function hide(params, stage, R) {
    // [4] phase (0 shut, 1 stirring, 2 looking, 3 asleep) [5] since [6] round [7] catches [8] who was caught
    // [9] caught this look [10] first one home [11] rounds needed [12] token layout [13] joker glance
    const S = new Array(14).fill(0);
    const moth = has('moth_cloak'), joker = has('joker_card'), extra = new THREE.Group();
    const layouts = Array.from({ length: 8 }, () => {
      const spots = [], homes = [[-6.4, 4.2], [0, 3.2], [6.4, 4.2], [-6, -.6], [.5, -1.6], [6, -.6], [-5.2, -5], [5.2, -5], [-1, 6], [3.2, -5.6]];
      for (let k = homes.length - 1; k > 0; k--) { const j = R() * (k + 1) | 0; [homes[k], homes[j]] = [homes[j], homes[k]]; }
      const centres = homes.slice(0, 4);
      for (let i = 0; i < TOKENS; i++) { const c = centres[i % 4], an = (i >> 2) * TAU / 4 + R() * .9, r = .85 + R() * .45; spots.push([c[0] + Math.sin(an) * r + (R() - .5) * .3, c[1] + Math.cos(an) * r * .85, R() * TAU]); }
      return spots;
    });
    const paths = Array.from({ length: 16 }, (_, i) => ({ side: i % 2 ? 1 : -1, z0: -4 + R() * 8, z1: -4 + R() * 8, w: R() * TAU }));
    const eased = () => S[2] >= 4 || S[7] >= 12;
    const openFor = () => eased() ? 5.2 : 5.8;
    const shutFor = () => (ctx.party().length < 2 ? 4.6 : 4.2) + (S[6] === 0 ? 2 : 0) + (eased() ? 1.2 : 0);
    const radius = () => eased() ? 4 : 5.2;
    const beam = t => {
      const p = paths[(S[6] + S[2]) % paths.length], u = clamp((t - S[5]) / openFor(), 0, 1);
      const sweep = u * (eased() ? 1 : 1.6);                    // it crosses the table and starts back
      let k = sweep > 1 ? 2 - sweep : sweep;
      if (joker) k = u < .35 ? u / .35 * .4 : u < .65 ? .4 : .4 + (u - .65) / .35 * .6;       // it stops to admire the card
      return [lerp(p.side * 10, -p.side * 10, k), clamp(lerp(p.z0, p.z1, k) + Math.sin(k * 7 + p.w) * 3, -7, 7)];
    };
    const hidden = (g, speed, t) => {
      if (speed > (eased() ? 1.4 : .7) || g.dodge) return false;
      if (moth) return true;
      return layouts[S[12]].some(([x, z]) => dist(g.x, g.z, x, z) < (eased() ? 2.1 : 1.6));
    };
    const seen = new Map();                                   // host memory: where each goblin was, and how long it has been in plain sight
    let nextCatch = 0;

    /* lookalike tokens, instanced */
    const hoods = ['#c8404a', '#3a7ac8', '#d8a030', '#8a4ac0'];
    const herd = hoods.map(c => {
      const proto = goblinModel(c), base = model(b => { b.box(0, -.02, 0, .9, .14, .9, '#8a5a30', 'wood'); b.box(0, -.02, 0, .9, .13, .9, '#8a5a30', 'wood', 0, .785, 0); });
      return [...proto.children, ...base.children].map(m => { const im = new THREE.InstancedMesh(m.geometry, m.material, TOKENS / 4); im.castShadow = m.castShadow; im.frustumCulled = false; extra.add(im); return im; });
    });
    const shown = layouts[0].map(([x, z, r]) => ({ x, z, r }));
    const obj = new THREE.Object3D();

    /* the giant */
    const giant = new THREE.Group(); extra.add(giant); giant.position.set(0, -1, -14.6);
    const flesh = '#d8956a', deep = '#b87450', hair = '#c85a2a';
    const face = part(giant, 0, 0, 0, b => {
      b.box(0, -2, -.6, 7, 6, 3, '#4a6a3a', 'cloth'); b.box(0, -9, -1, 9.5, 8.6, 3, '#3a5a2e', 'cloth'); b.box(0, -5, .55, 7.2, .9, .2, '#5a3a20', 'cloth'); b.box(0, -.2, .2, 12.5, 2.4, 3.4, '#4a6a3a', 'cloth'); b.box(0, .95, 1.6, 3, .5, .7, '#d8a030', 'cloth');
      b.box(0, 5, -.4, 10, 8, 3.6, flesh); b.box(0, 9.3, -.5, 8.6, 1.4, 3.4, flesh); b.box(0, 1.4, .2, 8.2, 1.4, 3.6, flesh);
      for (const e of [-1, 1]) { b.box(e * 5.5, 5.2, -.6, 1.1, 2.6, 1.4, flesh); b.box(e * 5.75, 5.2, .15, .4, 1.6, .3, deep); b.box(e * 3.6, 4.1, 1.45, 1.8, 1.1, .2, '#d87a5a'); b.box(e * 2.45, 7.4, 1.45, 3.2, 1.9, .2, deep); b.box(e * 4.9, 8, .2, 1.2, 3.6, 2.8, hair, 'fur'); }
      b.box(0, 5.2, 2, 1.7, 2.6, 1.4, flesh); b.box(0, 4.2, 2.5, 2.7, 1.3, 1.5, deep); for (const e of [-1, 1]) b.box(e * .7, 3.6, 2.8, .7, .3, .7, '#8a4a34');
      for (let i = -5; i <= 5; i++) { const h = 3.6 - Math.abs(i) * .34; b.box(i * .84, 1.8 - h / 2, 2 - Math.abs(i) * .12, .88, h, 1.2, i % 2 ? hair : '#a84820', 'fur'); }
      for (const e of [-1, 1]) b.box(e * 1.5, 2.95, 2.55, 2.4, .7, .9, '#e8702a', 'fur', 0, 0, -e * .25);
      for (let k = 0; k < 4; k++) b.box(k * .7, 10.4 + k * 1, -.6, 8 - k * 2, 1.2, 3.2 - k * .5, k % 2 ? '#e8d8c0' : '#3a5a9a', 'cloth', 0, 0, -k * .09);
      orb(b, 3.6, 13.8, -.6, .8, '#f4f0e8', 'fur'); b.box(0, 9.75, .2, 8.9, .9, 3, '#f4f0e8', 'fur');
    });
    const mouth = part(face, 0, 2.55, 2.45, b => { b.box(0, 0, 0, 2.6, .5, .3, '#5a1a1a'); b.box(-.4, .14, .08, .5, .34, .2, '#f4ecd0', 'bone'); b.box(.5, .14, .08, .4, .28, .2, '#e8d8a0', 'bone'); });
    const eyes = [-1, 1].map(e => {
      const g = part(face, e * 2.45, 6.1, 1.5, (b, l) => { l.box(0, 0, 0, 2.7, 1.9, .5, '#fff6e0'); l.box(0, .08, -.02, 3.1, 1.5, .45, '#f4e4c8'); });
      const iris = part(g, 0, 0, .3, (b, l) => { l.box(0, 0, 0, 1.15, 1.15, .14, '#3ab86a'); l.box(0, 0, .02, .85, 1.35, .12, '#3ab86a'); l.box(0, 0, .09, .58, .58, .04, '#0c1408'); l.box(-.26, .26, .13, .24, .24, .02, '#ffffff'); });
      const lid = part(face, e * 2.45, 7.2, 2.05, b => { b.box(0, -.5, 0, 3.2, 1, .34, deep); b.box(0, -1.04, .06, 3, .16, .3, '#7a3a1a', 'fur'); });
      const brow = part(face, e * 2.45, 8.05, 2, b => { b.box(0, 0, 0, 3.2, .62, .7, hair, 'fur'); b.box(e * .9, .3, .1, 1.3, .4, .7, '#e8702a', 'fur', 0, 0, e * .3); });
      return { g, iris, lid, brow, e };
    });
    const hands = [-1, 1].map(e => part(giant, e * 7.9, -.1, 4.9, b => {
      b.box(0, .5, -1, 3, 1.4, 2.4, flesh); for (let k = 0; k < 4; k++) { b.box(-1.1 + k * .74, .75, .6, .66, .9, 1.2, k % 2 ? flesh : '#d08c62'); b.box(-1.1 + k * .74, .85, 1.22, .42, .4, .08, '#f0c8a8'); } b.box(-e * 1.9, .35, -.5, .9, .9, 1.6, deep, 'plain', 0, e * .5, 0); b.box(0, .5, -2.6, 2.6, 1.7, 1.2, '#4a6a3a', 'cloth'); b.box(0, .5, -2, 2.8, 1.85, .4, '#d8a030', 'cloth');
    }));
    const lantern = ringMesh(1, '#ffe95a', 44, .16, .75), lantern2 = ringMesh(1, '#ffb02e', 20, .12, .35), spokes = model((b, l) => { for (let i = 0; i < 8; i++) l.box(Math.sin(i / 8 * TAU) * .55, 0, Math.cos(i / 8 * TAU) * .55, .025, .02, .5, '#ffd86a', 'plain', 0, i / 8 * TAU, 0); }, false);
    extra.add(lantern, lantern2, spokes);
    const motes = Array.from({ length: 16 }, () => part(extra, 0, 0, 0, (b, l) => l.box(0, 0, 0, .13, .13, .13, '#ffe95a', 'plain', .6, .785, .6)));
    // home: a wedge of cheese with a mouse door
    const cheese = part(extra, HOME[0], .8, -9.9, b => {
      for (let k = 0; k < 5; k++) { b.box(k * .3, .3 + k * .55, -k * .05, 5 - k * .8, .56, 1.3, k % 2 ? '#ffc83d' : '#f4b82a'); }
      for (const [x, y] of [[-1.7, .6], [1.6, .9], [.2, 2.1], [1.9, .3]]) b.box(x, y, .66, .44, .44, .06, '#c88a18', 'plain', 0, 0, .785);
      b.box(0, -6.5, 0, 5.4, 13, 1.6, '#6e4426', 'wood'); b.box(0, -.12, 0, 5.7, .24, 1.8, '#8a5a34', 'wood'); b.box(0, .72, .66, 1.5, 1.5, .08, '#241408');
    });
    const door = part(cheese, 0, .72, .74, (b, l) => { b.box(0, 0, 0, 1.56, 1.56, .12, '#8a5a30', 'wood'); b.box(0, 0, .07, .2, 1.5, .04, '#5a3a20', 'wood'); b.box(.45, 0, .1, .2, .2, .08, '#ffd23d', 'metal'); });
    const homeRing = ringMesh(1.7, '#8affc8', 24, .18); homeRing.position.set(HOME[0], .85, HOME[1]); extra.add(homeRing);
    const beacon = part(extra, HOME[0], 3.4, -9.2, (b, l) => { l.box(0, 0, 0, .34, 1.1, .2, '#8affc8'); l.box(.28, -.55, 0, .26, .8, .2, '#8affc8', 'plain', 0, 0, .75); l.box(-.28, -.55, 0, .26, .8, .2, '#8affc8', 'plain', 0, 0, -.75); });
    const card = model((b, l) => { b.box(0, 0, 0, 2.2, 3.2, .14, '#f8f0dc', 'cloth'); b.box(0, 0, .09, 1.8, 2.8, .04, '#8a2a9a', 'cloth'); for (const e of [-1, 1]) { b.box(e * .5, .5, .13, .4, 1, .04, e < 0 ? '#2ac8a8' : '#ffd23d', 'cloth', 0, 0, -e * .6); l.box(e * .84, .96, .15, .22, .22, .02, '#fff2a8'); l.box(e * .3, -.2, .15, .2, .16, .02, '#ffffff'); } b.box(0, -.3, .12, .9, .8, .04, '#f8d8b0'); b.box(0, -.55, .15, .5, .1, .02, '#a81a3a'); });
    extra.add(card);
    // moth dust round goblins that the cloak is hiding
    let shut = 1, last = -1, dustT = 0;

    const caughtFx = () => {
      const p = ctx.party()[0];
      if (hash(p.peer) !== S[8]) { const q = ctx.party().find(x => hash(x.peer) === S[8]); if (q) { ctx.floatText?.(q.x, q.y + 2.3, q.z, 'SPOTTED!', '#ff6a5a'); emit(q.x, q.y + 1, q.z, '#ffe95a', { n: 16, speed: 4 }); } return; }
      emit(p.x, p.y + 1, p.z, ['#ffe95a', '#ff6a5a'], { n: 26, speed: 6 });
      ctx.place?.((hash(p.peer) % 5 - 2) * 1.1, 0, 8.2, Math.PI);
      sting(30);
      ctx.floatText?.((hash(p.peer) % 5 - 2) * 1.1, 2.3, 8.2, 'FLICKED!', '#ff6a5a'); tone(900, 200, .3, 'sawtooth', .12); ctx.shake?.(.4);
    };

    const m = {
      title: 'GIANT HIDE AND SEEK', color: '#ffd23d', S, how: 'When his eyes open: stand STILL beside the wooden goblins!', short: 'Eyes open: freeze by the tokens!',
      winText: 'HOME SAFE! HE NEVER COUNTED YOU!', failText: 'HE SAW EVERYONE!', easier: 'He squints: smaller light, and you may twitch a little',
      itemLine: [moth && 'Moth Cloak: stillness hides you anywhere', joker && 'The Joker Card distracts him'].filter(Boolean).join('. ') || null,
      begin(t, party) { S[11] = 5; S[5] = t; },
      setback(t) { S[6] = Math.max(0, S[6] - 2); S[4] = 0; S[5] = t; S[10] = 0; seen.clear(); m.fail(); },
      peek: () => ({ layouts, radius, beam }),
      host(dt, t, party, swings) {
        const age = t - S[5];
        if (S[4] === 0) { if (age >= shutFor()) { S[4] = 1; S[5] = t; } return; }
        if (S[4] === 1) { if (age >= 1.4) { S[4] = 2; S[5] = t; S[9] = 0; seen.clear(); } return; }
        if (S[4] === 2) {
          const [bx, bz] = beam(t), swung = new Set(swings.map(s => s.peer));
          for (const g of living(party)) {
            let h = seen.get(g.peer);
            if (!h) seen.set(g.peer, h = { x: g.x, z: g.z, t, speed: 0, bare: 0, safe: 0 });
            if (t - h.t >= .2) { h.speed = dist(g.x, g.z, h.x, h.z) / (t - h.t); h.x = g.x; h.z = g.z; h.t = t; }
            const lit = dist(g.x, g.z, bx, bz) < radius();
            const caught = lit && age > .3 && t > h.safe && (swung.has(g.peer) || !hidden(g, h.speed, t));
            h.bare = caught ? h.bare + dt + (swung.has(g.peer) ? 1 : 0) : 0;
            if (h.bare > (eased() ? .55 : .35) && t >= nextCatch) { h.bare = 0; h.safe = t + 2; nextCatch = t + .25; S[7]++; S[8] = hash(g.peer); S[9]++; }
          }
          if (age >= openFor()) {
            if (S[9] >= living(party).length) m.fail(); else S[6]++;
            S[4] = S[6] >= S[11] ? 3 : 0; S[5] = t; S[10] = 0;
            if (S[4] === 0) S[12] = (S[12] + 1) % layouts.length;
          }
          return;
        }
        const alive = living(party), in_ = alive.filter(g => dist(g.x, g.z, HOME[0], HOME[1]) < 2.1);
        if (in_.length && !S[10]) S[10] = t;
        if (alive.length && (in_.length === alive.length || (S[10] && t - S[10] > 15))) m.win();
      },
      draw(dt, t, party, prev, won) {
        if (!extra.parent) { m.root.add(extra); ctx.say?.('Giant Ambrose', 'Sixteen wooden goblins. One, two... I shall have a proper LOOK.', '#e8905a'); }
        const run = S[0] === 1, ph = S[4];
        // tokens slide to their new places while his eyes are shut
        layouts[S[12]].forEach(([x, z, r], i) => {
          const q = shown[i], k = Math.min(1, dt * 2.4), d = Math.hypot(x - q.x, z - q.z);
          q.x += (x - q.x) * k; q.z += (z - q.z) * k; q.r = r;
          obj.position.set(q.x, boardY(q.z) + .06 + (d > .15 ? Math.abs(Math.sin(t * 11 + i)) * .35 : 0), q.z); obj.rotation.set(0, q.r, 0); obj.scale.setScalar(1.02); obj.updateMatrix();
          for (const im of herd[i % 4]) im.setMatrixAt(i >> 2, obj.matrix);
        });
        for (const h of herd) for (const im of h) im.instanceMatrix.needsUpdate = true;
        // the giant: eyes shut, stirring, wide open, or dozing
        const want = !run ? (S[0] === 2 ? 1 : .0) : ph === 2 ? 0 : ph === 1 ? .55 + Math.sin(t * 16) * .3 : 1;
        shut += (want - shut) * Math.min(1, dt * 9);
        const open = run && ph === 2, [bx, bz] = beam(t);
        const gaze = joker && open && (t - S[5]) / openFor() > .35 && (t - S[5]) / openFor() < .65;
        eyes.forEach(v => {
          v.lid.scale.y = .2 + shut * 1.75;
          v.iris.position.x = open ? clamp((bx - v.e * 2.45) * .11, -.7, .7) : Math.sin(t * .5) * .1;
          v.iris.position.y = open ? clamp(bz * .05, -.3, .3) - .1 : 0;
          v.brow.position.y = 8.05 + (open ? .35 : ph === 1 ? .2 : 0); v.brow.rotation.z = open ? v.e * .16 : -v.e * .05;
        });
        giant.position.y = -.2 + Math.sin(t * (ph === 3 ? 1.2 : 1.8)) * .16; giant.rotation.y = open ? bx * .012 : 0;
        giant.rotation.z = ph === 3 || S[0] === 2 ? Math.sin(t * .6) * .04 + .08 : 0;
        mouth.scale.y = ph === 3 || S[0] === 2 ? 1 + Math.abs(Math.sin(t * 1.2)) * 1.6 : open ? 1.2 : .7;
        hands.forEach((h, i) => h.position.y = -.1 + (ph === 1 ? Math.abs(Math.sin(t * 9 + i * 2)) * .3 : 0));
        lantern.visible = lantern2.visible = spokes.visible = open || (run && ph === 1);
        if (lantern.visible) {
          const [x, z] = open ? [bx, bz] : beam(S[5]), r = radius() * (open ? 1 : .5 + Math.sin(t * 12) * .08);
          const y = boardY(z); lantern.position.set(x, y + .06, z); lantern2.position.set(x, y + .055, z); spokes.position.set(x, y + .045, z);
          lantern.scale.setScalar(r); lantern2.scale.setScalar(r * .62); spokes.scale.setScalar(r); lantern.rotation.y = t * .5; spokes.rotation.y = -t * .7;
        }
        motes.forEach((d, i) => {
          d.visible = open;
          if (!open) return;
          const e = i % 2 ? 1 : -1, u = ((i >> 1) / 8 + t * .7) % 1, an = i * 2.4;
          d.position.set(lerp(e * 2.45, bx + Math.sin(an) * radius() * .8, u), lerp(6, boardY(bz) + .2, u), lerp(-12.4, bz + Math.cos(an) * radius() * .8, u));
        });
        card.visible = gaze;
        if (gaze) { const [x, z] = beam(t); card.position.set(x, boardY(z) + 3 + Math.sin(t * 5) * .15, z - 1.5); card.rotation.y = Math.sin(t * 4) * .3; }
        // home
        const asleep = run && ph === 3;
        door.position.x = asleep || S[0] === 2 ? Math.min(1.6, door.position.x + dt * 1.4) : 0;
        homeRing.visible = beacon.visible = asleep; homeRing.scale.setScalar(1 + Math.sin(t * 4) * .06); beacon.position.y = 4.4 + Math.sin(t * 3) * .3; beacon.rotation.y = t * 2;
        // cues
        if (run && ph !== prev[4] && prev[0] === 1) {
          if (ph === 1) { ctx.callout?.('HIS EYES...'); note(220, .5, 0, 'sine', .14); note(233, .6, .4, 'sine', .14); ctx.shake?.(.2); }
          else if (ph === 2) { note(880, .2, 0, 'square', .08); tone(90, 70, .6, 'sawtooth', .1); }
          else if (ph === 0) { ctx.floatText?.(0, 3, -6, 'HE BLINKS. MOVE!', '#8affc8'); [523, 440, 349].forEach((f, i) => note(f, .25, i * .12, 'sine', .08)); }
          else { ctx.callout?.('HE IS ASLEEP: GO HOME!'); tone(120, 60, 1.2, 'sine', .14); ctx.say?.('Giant Ambrose', 'Zzz... sixteen... zzz... and a cheese...', '#e8905a'); }
        }
        if (S[6] > prev[6] && S[6] < S[11]) ctx.toast?.(`Survived ${S[6]} of ${S[11]} looks`);
        if (S[7] > prev[7]) { caughtFx(); if (S[7] === 12) ctx.toast?.(m.easier); else if (S[7] === 1) ctx.say?.('Giant Ambrose', 'A wobbly one! Back to the box with you.', '#e8905a'); }
        if (run && ph === 3 && asleep && Math.random() < dt * 3) emit(1.5, 5 + Math.random(), -11.5, '#bfe8ff', { n: 1, speed: .3, up: 2, g: -1, life: 1.6, size: .3 });
        if (run && ph === 0 && t - S[5] > shutFor() - 1.6 && Math.ceil(t * 2.5) !== last) { last = Math.ceil(t * 2.5); note(1400, .03, 0, 'square', .03); }
        dustT -= dt;
        if (moth && run && ph === 2 && dustT <= 0) { dustT = .2; for (const p of party) emit(p.x + Math.sin(t * 5) * .6, p.y + 1 + Math.cos(t * 3) * .4, p.z + Math.cos(t * 5) * .6, ['#c8b8ff', '#eae0ff'], { n: 1, speed: .2, up: .4, g: 0, life: .8, size: .09 }); }
        if (won) { for (let i = 0; i < 4; i++) confetti((i - 1.5) * 3, 1.5, -7, 34); }
      },
      hud: (t) => S[4] === 3 ? 'He sleeps. Run to the cheese door!' : S[4] === 2 ? `FREEZE by the tokens! (${Math.min(S[6] + 1, S[11])}/${S[11]})` : S[4] === 1 ? 'He is waking: hide now!' : `Creep about. Look ${S[6] + 1} of ${S[11]} soon`,
      target: () => { if (S[4] === 3) return { x: HOME[0], y: .8, z: HOME[1] }; if (moth) return null; const p = me(); let best = null, d = 1e9; for (const [x, z] of layouts[S[12]]) { const q = dist(p.x, p.z, x, z); if (q < d) { d = q; best = { x, y: boardY(z), z }; } } return d > 2.4 ? best : null; },
      camera: () => view(22.5, .68, 0, -3.4, .8, 2, 1.85)
    };
    return mission(m);
  }

  /* ================= 6. goblin pinball ================= */
  const TY = -1.5, BR = .58;
  const BUMPERS = [[-3.7, -8.4], [0, -9.9], [3.7, -8.4], [-2.4, -4.8], [2.4, -4.8], [0, -1.5]];
  const PADS = [[-3.4, 8.3], [3.4, 8.3], [0, 9.7]];
  const GEMS = ['#ff5a6a', '#ffb02e', '#ffe95a', '#5affa0', '#4ac8ff', '#c87aff'];
  function pinStage() {
    return {
      name: 'The Boulder Arcade', line: 'One table, two flippers, and a very brave ball',
      theme: { sky: ['#0e0628', '#421270'], fog: [46, 130], sun: '#ffd8ff', light: [.95, .85, 1], air: ['#4af0ff', '#ff6ad0'], abyss: { type: 'stars', colors: ['#0a0418', '#2c0a4e', '#4af0ff'] } },
      floorY: -9,
      palette: { top: '#4a3470', side: '#2e2050', under: '#1c1234', trim: '#ffd23d', pattern: 'metal' },
      pieces: [{ k: 'deck', x: 0, y: 0, z: 8.9, w: 15, d: 3.8, thick: .8 }],
      start: [0, 0, 8.2], checkpoints: [[0, 0, 8.2]], marks: { table: [0, TY, -3] },
      art(a) {
        // control balcony paint
        for (let i = 0; i < 10; i++) a.box(-6.75 + i * 1.5, .002, 8.9, 1.46, .012, 3.5, i % 2 ? '#553c80' : '#4a3470', 'metal');
        // the playfield: dark lacquer with neon lanes and star inlays
        a.box(0, TY - .4, -3.1, 13.8, .72, 18.4, '#1c1040', 'metal');
        for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) a.box(-5.5 + i * 2.2, TY - .035, -10.9 + j * 2.2, 2.16, .012, 2.16, (i + j) % 2 ? '#24164e' : '#2c1a5a', 'metal');
        for (const [x, z] of BUMPERS) for (let i = 0; i < 16; i++) { const an = i / 16 * TAU; a.glow(x + Math.sin(an) * 1.42, TY - .02, z + Math.cos(an) * 1.42, .3, .012, .08, '#6a3ab8', 0, an, 0); }
        for (const s of [-1, 1]) for (let k = 0; k < 6; k++) a.glow(s * 5.6, TY - .02, -10 + k * 2, .1, .012, 1.2, k % 2 ? '#2a90b8' : '#a83a90');
        for (let k = 0; k < 4; k++) { a.glow(-.34, TY - .016, -6.6 + k * 1.3, .9, .012, .16, '#c8a030', 0, .7, 0); a.glow(.34, TY - .016, -6.6 + k * 1.3, .9, .012, .16, '#c8a030', 0, -.7, 0); }
        for (let i = 0; i < 26; i++) a.glow(a.rr(-5.8, 5.8), TY - .025, a.rr(-11.5, 1), .09, .012, .09, a.pick(['#ffffff', '#8ad8ff', '#ffb0e8']), 0, .785, 0);
        a.glow(0, TY - .03, 5.55, 5.2, .012, .6, '#c8204a'); a.glow(0, TY - .024, 5.55, 4.4, .012, .18, '#ff6a7a');
        // cabinet walls
        for (const s of [-1, 1]) {
          a.box(s * 7.15, TY - .15, -3.1, .6, 1.5, 18.4, '#7a2aa8', 'metal'); a.box(s * 7.15, TY + .68, -3.1, .74, .16, 18.4, '#ffd23d', 'metal');
          for (let k = 0; k < 9; k++) a.box(s * 7.47, TY - .3, -11 + k * 2, .06, .7, .7, k % 2 ? '#4af0ff' : '#ff6ad0', 'metal', .785, 0, 0);
          // the slanted guide above each flipper
          a.box(s * 5.5, TY + .2, 1.95, .5, .6, 3.75, '#c85ae8', 'metal', 0, -s * .63, 0); a.glow(s * 5.5, TY + .53, 1.95, .18, .06, 3.7, '#ffd23d', 0, -s * .63, 0);
          a.box(s * 6, TY + .12, 4.6, 1.9, .5, 2.6, '#3a1a6a', 'metal');
          for (const z of [-11.6, 5.4]) { a.box(s * 7.2, -5.6, z, 1, 8.6, 1, '#3a2060', 'metal'); a.box(s * 7.2, TY + 1.05, z, .9, .6, .9, '#ffd23d', 'metal', 0, .785, 0); }
          a.box(s * 7.6, -1.2, 9, .3, 1.6, 3.6, '#7a2aa8', 'metal');
        }
        a.box(0, TY - .15, -12.55, 14.9, 1.5, .6, '#7a2aa8', 'metal'); a.box(0, TY + .68, -12.55, 14.9, .16, .74, '#ffd23d', 'metal');
        // backbox with a grinning goblin
        a.box(0, 2.6, -14.2, 14.6, 8.4, 1.4, '#2a1458', 'metal'); a.box(0, 6.95, -14.1, 15.2, .4, 1.8, '#ffd23d', 'metal'); a.box(0, -1.75, -14.1, 15.2, .4, 1.8, '#ffd23d', 'metal'); a.box(0, -5.8, -14.2, 3, 8, 1.2, '#1c1040', 'metal');
        for (const s of [-1, 1]) { a.box(s * 6, -5.4, 9, .9, 9.2, .9, '#3a2060', 'metal'); a.box(s * 6, -1, 9, 1.5, .4, 1.5, '#ffd23d', 'metal'); }
        a.glow(0, 3.1, -13.45, 5, 3.8, .1, '#5ac84a'); for (const s of [-1, 1]) { a.glow(s * 3.4, 3.9, -13.47, 2.4, 1, .1, '#5ac84a', 0, 0, s * .35); a.glow(s * 1.2, 3.7, -13.36, 1.3, 1.1, .08, '#fffbe0'); a.glow(s * 1.05, 3.6, -13.3, .46, .6, .06, '#1a0a30'); a.glow(s * 1.25, 4.5, -13.34, 1.5, .3, .08, '#2a6a24', 0, 0, s * .3); }
        a.glow(0, 2.6, -13.34, .8, .8, .08, '#3a9a30'); a.glow(0, 1.7, -13.36, 3.4, .9, .08, '#2a0a20'); for (let i = -3; i <= 3; i++) a.glow(i * .46, 2.0 - (i % 2) * .06, -13.3, .34, .34, .06, '#ffffff', 0, 0, .785); a.glow(0, 5.3, -13.4, 3.6, .8, .1, '#c8404a');
        // chasing marquee bulbs
        for (let phase = 0; phase < 3; phase++) {
          const g = a.group(0, 0, 0, (b, l) => { for (let i = phase; i < 57; i += 3) { const [x, y] = i < 24 ? [-6.9 + i * .6, 6.45] : i < 33 ? [6.9, 6.45 - (i - 23) * .8] : [-6.9, 6.45 - (i - 32) * .8]; if (y > -1.2) l.box(x, y, -13.42, .26, .26, .12, ['#fff2a8', '#ff8ad8', '#8af0ff'][phase], 'plain', 0, 0, .785); } });
          a.anim((dt, t) => { g.visible = Math.floor(t * 5) % 3 !== phase; });
        }
        // neon towers, planets and a ringed world
        for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, x = s * (24 + (i % 4) * 5), z = -36 + (i >> 1) * 6, h = 5 + (i * 5 % 7) * 1.7; a.far(x, -9 + h / 2, z, 2.6, h, 2.6, '#22104a', 'metal'); for (let k = 0; k < h - 1; k += 1.7) a.glow(x - s * 1.34, -8 + k, z, .08, .5, 1.8, ['#4af0ff', '#ff6ad0', '#ffd23d'][(i + (k | 0)) % 3]); }
        for (const [x, y, z, r, c] of [[-24, 14, -40, 4, '#ff8a5a'], [26, 20, -46, 6, '#5ab8c8'], [10, 17, -52, 2.4, '#c87aff']]) { for (const q of [0, .785]) { a.far(x, y, z - q * .1, r * 2, r * 1.3, r, c, 'sand', 0, 0, q); a.far(x, y, z - .05 - q * .1, r * 1.3, r * 2, r, c, 'sand', 0, 0, q); } a.glow(x, y, z + r * .55, r * 3.6, .3, .2, '#ffe9a0', 0, 0, .3); }
        a.sparkle(0, 1, -6, 6, ['#4af0ff', '#ff6ad0', '#ffd23d'], 3, .8);
      }
    };
  }

  function pinball(params, stage, R) {
    // [4] live [5] ready since [6,7] ball [8,9] its velocity [10] rider [11] gem levels, two bits each
    // [12,13] flipper fired [14] bumper hits [15] last bumper [16] drains [17] lights left in this ball
    const S = new Array(18).fill(0);
    const level = (v, i) => (v >> (2 * i)) & 3, ALL = 0xaaa, full = (v, i) => level(v, i) >= 2;
    const total = v => [0, 1, 2, 3, 4, 5].reduce((n, i) => n + level(v, i), 0);
    const die = has('loaded_die'), rnd = Array.from({ length: 64 }, () => R()), extra = new THREE.Group();
    const eased = () => S[2] >= 5;
    const tipX = () => eased() ? 1.05 : 1.35;
    const flipper = e => ({ ax: e * 4.5, az: 3.3, bx: e * tipX(), bz: 4.85 });
    const on = [false, false, false];
    const hitAt = [];
    let nudge = 0, still = 0, simX = 0, simZ = 0, age = 0, bumped = 0;

    // the boulder, or the hoop a brave goblin rolls in
    const boulder = model((b, l) => { orb(b, 0, 0, 0, BR, '#8a8494', 'stone'); for (const a of [0, 2.1, 4.2]) { l.box(Math.sin(a) * BR, .1, Math.cos(a) * BR, .14, .34, .05, '#4af0ff', 'plain', 0, a, 0); l.box(Math.sin(a) * BR, .1, Math.cos(a) * BR, .3, .08, .055, '#4af0ff', 'plain', 0, a, 0); } b.box(.1, BR, .06, .3, .08, .2, '#6a6478', 'stone'); });
    const hoop = model((b, l) => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.box(0, Math.sin(a) * .98, Math.cos(a) * .98, .16, .14, .42, i % 2 ? '#d8a848' : '#a87428', 'wood', -a + Math.PI / 2, 0, 0); for (const e of [-1, 1]) if (i % 2 === 0) l.box(e * .1, Math.sin(a) * .98, Math.cos(a) * .98, .05, .1, .1, '#ffe95a'); } });
    extra.add(boulder, hoop);
    const flips = [-1, 1].map(e => { const g = part(extra, e * 4.5, TY + .28, 3.3, (b, l) => { b.box(0, -.04, 0, .9, .56, .9, '#ffd23d', 'metal', 0, .785, 0); b.box(0, 0, 1.7, .56, .46, 3.4, '#f4f0fc', 'metal'); b.box(0, -.01, 3.42, .4, .44, .4, '#f4f0fc', 'metal', 0, .785, 0); l.box(0, .245, 1.7, .16, .02, 3.1, e < 0 ? '#4af0ff' : '#ff6ad0'); l.box(0, .3, 0, .3, .04, .3, '#ffffff', 'plain', 0, .785, 0); }); return g; });
    const bumps = BUMPERS.map(([x, z], i) => {
      const g = part(extra, x, TY, z, b => { b.box(0, .3, 0, 1.45, .6, 1.45, '#5a3a9a', 'metal'); b.box(0, .29, 0, 1.45, .6, 1.45, '#5a3a9a', 'metal', 0, .785, 0); b.box(0, .66, 0, 1.8, .14, 1.8, '#f4f0fc', 'metal'); b.box(0, .655, 0, 1.8, .14, 1.8, '#f4f0fc', 'metal', 0, .785, 0); b.box(0, .8, 0, 1.1, .16, 1.1, '#3a2a6a', 'metal', 0, .39, 0); });
      const dim = part(g, 0, 1.08, 0, b => { b.box(0, 0, 0, .56, .56, .56, '#4a4268', 'stone', .6, .785, .6); });
      const half = part(g, 0, 1.12, 0, (b, l) => { l.box(0, 0, 0, .46, .46, .46, GEMS[i], 'plain', .6, .785, .6); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; l.box(Math.sin(a) * .98, -.39, Math.cos(a) * .98, .3, .07, .1, GEMS[i], 'plain', 0, a, 0); } });
      const lit = part(g, 0, 1.25, 0, (b, l) => { l.box(0, 0, 0, .66, .66, .66, GEMS[i], 'plain', .6, .785, .6); l.box(0, .06, 0, .3, .3, .3, '#ffffff', 'plain', .6, .2, .6); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; l.box(Math.sin(a) * .98, -.52, Math.cos(a) * .98, .24, .08, .12, GEMS[i], 'plain', 0, a, 0); } });
      return { g, dim, half, lit, hit: 0 };
    });
    const pads = PADS.map(([x, z], i) => {
      const col = ['#4af0ff', '#ff6ad0', '#ffd23d'][i];
      const g = part(extra, x, 0, z, b => { b.box(0, .03, 0, 2, .06, i === 2 ? 1.2 : 1.6, '#ffd23d', 'metal'); b.box(0, .05, 0, 1.76, .08, i === 2 ? 1 : 1.36, '#2a1458', 'metal'); });
      const cap = part(g, 0, .1, 0, (b, l) => {
        if (i < 2) { const e = i ? 1 : -1; for (const k of [-.3, .2]) { l.box(e * k + e * .16, .01, -.17, .44, .02, .14, col, 'plain', 0, e * .75, 0); l.box(e * k + e * .16, .01, .17, .44, .02, .14, col, 'plain', 0, -e * .75, 0); } }
        else { l.box(0, .01, .06, .24, .02, .6, col); l.box(.18, .01, -.2, .12, .02, .46, col, 'plain', 0, .75, 0); l.box(-.18, .01, -.2, .12, .02, .46, col, 'plain', 0, -.75, 0); }
      });
      return { g, cap, press: 0 };
    });
    // score gems above the backbox face
    const crown = GEMS.map((c, i) => ({ off: part(extra, -3.75 + i * 1.5, 7.75, -13.9, b => b.box(0, 0, 0, .6, .6, .4, '#3a2a5a', 'stone', 0, 0, .785)), on: part(extra, -3.75 + i * 1.5, 7.75, -13.9, (b, l) => { l.box(0, 0, 0, .7, .7, .5, c, 'plain', 0, 0, .785); l.box(0, 0, .28, .28, .28, .02, '#ffffff', 'plain', 0, 0, .785); }) }));
    const dieMesh = die ? model((b, l) => { b.box(0, 0, 0, .9, .9, .9, '#f4f0e8', 'bone'); for (const [x, y] of [[-.22, .22], [.22, -.22], [0, 0], [-.22, -.22], [.22, .22]]) l.box(x, y, .47, .14, .14, .02, '#c8304a'); }) : null;
    if (dieMesh) { dieMesh.position.set(-8.6, 1, 4); extra.add(dieMesh); }
    const hint = arrowMesh(2.2, '#8affc8'); hint.visible = false; extra.add(hint);

    function launch(t, rider, charge) {
      S[4] = 1; S[10] = rider; S[6] = simX = 5.7; S[7] = simZ = 2;
      S[8] = -1.2 - rnd[(S[14] + S[16] * 5) % 64] * 2; S[9] = -15; S[12] = S[13] = 0; S[17] = charge;                 // a ball nobody launched is dull until flipped
    }
    function dim(n) {                                   // lights go out: ground lost
      for (let k = 0; k < n; k++) { const i = [0, 1, 2, 3, 4, 5].reverse().find(i => level(S[11], i) > 0); if (i !== undefined) S[11] -= 1 << (2 * i); }
    }
    function drain(t) {
      S[4] = 0; S[5] = t; S[10] = 0; S[16]++; dim(1);
      if (S[16] % 2 === 0) m.fail();
    }
    function fire(side, t) {
      const i = side < 0 ? 12 : 13;
      if (t - S[i] < .5) return;
      S[i] = t;
      if (!S[4]) return;
      const f = flipper(side), dx = f.bx - f.ax, dz = f.bz - f.az, u = clamp(((simX - f.ax) * dx + (simZ - f.az) * dz) / (dx * dx + dz * dz), 0, 1.05);
      const px = f.ax + dx * u, pz = f.az + dz * u;
      if (dist(simX, simZ, px, pz) < 1.85 && simZ < pz + .5) { S[17] = 3; S[9] = -11.4 - u * 1.6; S[8] = -side * (-1.1 + u * 5.4) + (rnd[S[14] % 64] - .5) * 1.6; S[7] = simZ = Math.min(simZ, pz - .9); }
    }
    function physics(dt, t) {
      if (Math.abs(S[6] - simX) > .1 || Math.abs(S[7] - simZ) > .1) { simX = S[6]; simZ = S[7]; }
      let x = simX, z = simZ, vx = S[8], vz = S[9];
      const g = eased() ? 4.6 : 7, magnet = (die ? 3.2 : 0) + (eased() ? 3 : 0) + Math.min(3.5, Math.max(0, age - 100) * .08);
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let q = 0; q < n; q++) {
        vz += g * h;
        if (magnet && z < 1.5 && S[17] > 0) { let bi = -1, bd = 5; BUMPERS.forEach(([bx, bz], i) => { if (full(S[11], i)) return; const d = dist(x, z, bx, bz); if (d < bd) { bd = d; bi = i; } }); if (bi >= 0) { vx += (BUMPERS[bi][0] - x) / bd * magnet * h; vz += (BUMPERS[bi][1] - z) / bd * magnet * h; } }
        x += vx * h; z += vz * h;
        if (x > 6.85 - BR) { x = 6.85 - BR; vx = -Math.abs(vx) * .82; } if (x < -6.85 + BR) { x = -6.85 + BR; vx = Math.abs(vx) * .82; }
        if (z < -12.25 + BR) { z = -12.25 + BR; vz = Math.abs(vz) * .7; vx += (rnd[(S[14] + q) % 64] - .5) * 2; }
        const segs = [[-6.85, 1, -4.5, 3.3, .45], [6.85, 1, 4.5, 3.3, .45]];
        for (const e of [-1, 1]) { const f = flipper(e); if (t - S[e < 0 ? 12 : 13] > .3) segs.push([f.ax, f.az, f.bx, f.bz, .15]); }
        for (const [ax, az, bx, bz, bounce] of segs) {
          const dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), px = ax + dx * u, pz = az + dz * u, d = dist(x, z, px, pz);
          if (d >= BR + .26 || d < .001) continue;
          const nx = (x - px) / d, nz = (z - pz) / d, vn = vx * nx + vz * nz;
          x = px + nx * (BR + .26); z = pz + nz * (BR + .26);
          if (vn < 0) { const e = -vn > 2 ? bounce : 0; vx -= (1 + e) * vn * nx; vz -= (1 + e) * vn * nz; }
        }
        BUMPERS.forEach(([bx, bz], i) => {
          const d = dist(x, z, bx, bz);
          if (d >= BR + .92 || d < .001) return;
          const nx = (x - bx) / d, nz = (z - bz) / d, vn = vx * nx + vz * nz, out_ = Math.max(6.4, -vn * .9);
          x = bx + nx * (BR + .94); z = bz + nz * (BR + .94);
          vx += nx * (out_ - vn); vz += nz * (out_ - vn);
          if (S[17] > 0 && !full(S[11], i) && t - (hitAt[i] ?? -9) > .5) { hitAt[i] = t; S[11] += 1 << (2 * i); S[17]--; }
          S[14]++; S[15] = i;
        });
        const v = Math.hypot(vx, vz); if (v > 19) { vx *= 19 / v; vz *= 19 / v; }
        if (z > 5.7) break;
      }
      still = Math.hypot(vx, vz) < .5 ? still + dt : 0;
      if (still > 1.2) { vz = -7; vx = -x * .6 + (rnd[S[14] % 64] - .5) * 4; still = 0; }
      simX = x; simZ = z; S[6] = x; S[7] = z; S[8] = vx; S[9] = vz;
      if (z > 5.7) drain(t);
    }

    let lastT = 0, rode = false, wasF = [0, 0];
    const m = {
      title: 'GOBLIN PINBALL', color: '#4af0ff', S, how: 'Flip with the side pads. Hit every gem TWICE. A flip recharges!', short: 'Flip with the pads. Gems need 2 hits',
      winText: 'JACKPOT! ALL SIX GEMS!', failText: 'DOWN THE DRAIN!', easier: 'Longer flippers, floatier ball, hungrier gems',
      itemLine: die ? 'The Loaded Die nudges the ball toward dark gems!' : null,
      begin(t) { S[5] = t - 3; },
      setback(t) { dim(3); S[4] = 0; S[10] = 0; S[5] = t; m.fail(); },
      host(dt, t, party, swings) {
        const live = living(party);
        PADS.forEach(([x, z], i) => {
          const is = live.some(p => Math.abs(p.x - x) < 1.05 && Math.abs(p.z - z) < .85 && Math.abs(p.y) < .8 && hash(p.peer) !== S[10]);
          if (is && !on[i]) { if (i < 2) fire(i ? 1 : -1, t); }
          on[i] = is;
        });
        for (const s of swings) {
          if (S[4] && hash(s.peer) === S[10]) {
            if (t - nudge < .9) continue;                     // the rider leans toward a dark gem
            nudge = t; let best = null, d = 1e9; BUMPERS.forEach(([x, z], i) => { if (full(S[11], i)) return; const q = dist(simX, simZ, x, z); if (q < d) { d = q; best = [x, z]; } });
            if (best) { S[17] = Math.max(S[17], 1); S[8] += (best[0] - simX) / d * 4.5; S[9] += (best[1] - simZ) / d * 4.5; }
          } else if (s.z > 6 && s.y > -.5) fire(s.x < 0 ? -1 : 1, t);
        }
        if (!S[4]) {
          if (t - S[5] < 1.6) return;
          if (on[2] || t - S[5] > 5) {
            const brave = party.length > 1 && live.find(p => Math.abs(p.x - PADS[2][0]) < 1.05 && Math.abs(p.z - PADS[2][1]) < .85);
            launch(t, brave ? hash(brave.peer) : 0, on[2] ? 2 : 0);
          }
          return;
        }
        age += dt;
        if (S[10] && !party.some(p => hash(p.peer) === S[10])) S[10] = 0;
        physics(Math.min(dt, .05), t);
        if (S[11] === ALL) { S[4] = 0; S[10] = 0; m.win(); }
      },
      draw(dt, t, party, prev, won) {
        if (!extra.parent) { m.root.add(extra); ctx.say?.('Barker Bolt', 'Step right up! Light six gems, win absolutely nothing priceless!', '#4af0ff'); }
        // the ball: the host's numbers, coasted a little on guests
        if (S[6] !== prev[6] || S[7] !== prev[7]) lastT = t;
        const live = S[0] === 1 && S[4] === 1, c = ctx.isHost() ? 0 : clamp(t - lastT, 0, .12);
        const bx = S[6] + S[8] * c, bz = S[7] + S[9] * c, rider = live && S[10];
        boulder.visible = live && !rider; hoop.visible = !!rider;
        if (live) {
          for (const g of [boulder, hoop]) { g.position.x = ctx.isHost() ? bx : g.position.x + (bx - g.position.x) * Math.min(1, dt * 18); g.position.z = ctx.isHost() ? bz : g.position.z + (bz - g.position.z) * Math.min(1, dt * 18); }
          boulder.position.y = TY + BR; hoop.position.y = TY + .98;
          boulder.rotation.x += S[9] * dt / BR; boulder.rotation.z -= S[8] * dt / BR;
          hoop.rotation.y = Math.atan2(S[8], S[9]);
          if (S[17] > 0 && Math.random() < dt * 24) emit(boulder.position.x, TY + .3, boulder.position.z, ['#4af0ff', '#ff6ad0'], { n: 1, speed: .3, up: .5, g: 1, life: .4, size: .12 });
        } else if (S[0] !== 2) { boulder.visible = true; boulder.position.set(5.7, TY + BR, 2 + Math.sin(t * 6) * .06); }
        // the brave goblin rides its own hoop
        const p = party[0], mine = rider && hash(p.peer) === S[10];
        if (mine) { ctx.pin?.({ x: hoop.position.x, y: TY + .25, z: hoop.position.z, face: Math.atan2(S[8], S[9]) }); rode = true; }
        else if (rode) { rode = false; ctx.pin?.(null); ctx.place?.(0, 0, 8.3, Math.PI); }
        flips.forEach((g, i) => {
          const e = i ? 1 : -1, f = flipper(e), up = t - S[12 + i] < .32 && S[12 + i] > 0;
          const rest = Math.atan2(f.bx - f.ax, f.bz - f.az), raised = Math.atan2(f.bx - f.ax, -(f.bz - f.az));
          const want = up ? raised : rest;
          let d = want - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
          g.rotation.y += d * Math.min(1, dt * (up ? 34 : 9));
          g.scale.z = Math.hypot(f.bx - f.ax, f.bz - f.az) / 3.5;
          if (S[12 + i] !== wasF[i]) { wasF[i] = S[12 + i]; if (S[12 + i] > 0 && S[0] === 1) { pads[i].press = .35; tone(240, 90, .1, 'square', .14); emit(f.bx, TY + .6, f.bz, '#ffffff', { n: 8, speed: 4 }); ctx.shake?.(.08); } }
        });
        bumps.forEach((b, i) => {
          b.hit = Math.max(0, b.hit - dt * 4);
          const lit = full(S[11], i);
          b.dim.visible = level(S[11], i) === 0; b.half.visible = level(S[11], i) === 1; b.lit.visible = lit; b.half.rotation.y = t + i;
          b.g.scale.set(1 + b.hit * .25, 1 - b.hit * .2, 1 + b.hit * .25);
          b.lit.rotation.y = t * 2 + i; b.dim.rotation.y = t * .5;
          crown[i].on.visible = lit; crown[i].off.visible = !lit;
          if (level(S[11], i) > level(prev[11], i)) { const [x, z] = BUMPERS[i]; ctx.floatText?.(x, 1, z, lit ? 'LIT!' : 'ONCE MORE', GEMS[i]); emit(x, TY + 1.4, z, [GEMS[i], '#ffffff'], { n: lit ? 36 : 16, speed: lit ? 6 : 4, up: 6 }); ctx.ring?.(x, TY + .8, z, GEMS[i], lit ? 2.6 : 1.8, .5); }
        });
        if (S[14] > prev[14]) { bumps[S[15]].hit = 1; if (t - bumped > .06) { bumped = t; note(520 + S[15] * 110, .1, 0, 'square', .09); } }
        pads.forEach((pd, i) => {
          pd.press = Math.max(0, pd.press - dt);
          const stood = party.some(q => Math.abs(q.x - PADS[i][0]) < 1.05 && Math.abs(q.z - PADS[i][1]) < .85);
          pd.cap.position.y = stood || pd.press > 0 ? .02 : .1;
          pd.cap.visible = i < 2 || !live ? true : Math.floor(t * 2) % 2 === 0;
          pd.g.scale.setScalar(i === 2 && !live && S[0] === 1 ? 1.06 + Math.sin(t * 6) * .05 : 1);
        });
        // which flipper the ball is heading for
        hint.visible = live && !mine && S[7] > -.5 && S[9] > -1;
        if (hint.visible) { const e = bx < 0 ? 0 : 1; hint.position.set(PADS[e][0], .14, PADS[e][1] - 2.2); hint.rotation.y = 0; hint.scale.setScalar(.9 + Math.sin(t * 10) * .08); }
        if (dieMesh) { dieMesh.rotation.set(t * .9, t * 1.3, 0); dieMesh.position.y = 1 + Math.sin(t * 2) * .3; }
        if (S[4] !== prev[4] && S[0] === 1) {
          if (S[4]) { tone(100, 900, .35, 'sawtooth', .13); ctx.callout?.(S[10] ? 'GOBLIN BALL!' : 'LAUNCH!'); emit(5.7, TY + .5, 2.6, ['#ffd23d', '#ffffff'], { n: 24, speed: 5 }); if (mine) ctx.toast?.('You are the ball! Bonk to lean toward a dark gem.'); }
        }
        if (S[16] > prev[16]) { sting(14); emit(S[6], TY + .5, 5.4, ['#ff3a5a', '#ffb0c0'], { n: 30, speed: 5, up: 4 }); tone(300, 60, .5, 'sawtooth', .12); ctx.floatText?.(0, 1, 6, 'DRAIN!', '#ff5a7a'); if (S[16] === 1) ctx.say?.('Barker Bolt', 'Ooh, straight down the middle! The ball is free of charge.', '#4af0ff'); }
        if (won) { for (let i = 0; i < 6; i++) { const [x, z] = BUMPERS[i]; confetti(x, 1.5, z, 30); ctx.boom?.(x, TY, z); } ctx.say?.('Barker Bolt', 'JACKPOT! Nobody has ever... I shall need a bigger hat.', '#4af0ff'); ctx.pin?.(null); if (rode) { rode = false; ctx.place?.(0, 0, 8.3, Math.PI); } }
      },
      hud: (t, party) => { const n = total(S[11]); return S[4] ? `Lights ${n}/12 · ${S[17] > 0 ? 'left or right pad flips' : 'ball is dull: flip it!'}` : `Lights ${n}/12 · ${party.length > 1 ? 'stand on the arrow to be the ball' : 'step on the arrow to launch'}`; },
      target: (t, party) => hash(party[0].peer) === S[10] ? null : S[4] ? { x: PADS[S[6] < 0 ? 0 : 1][0], y: 0, z: PADS[S[6] < 0 ? 0 : 1][1] } : { x: PADS[2][0], y: 0, z: PADS[2][1] },
      camera: () => ({ dist: portrait() ? 30 : 23.5, pitch: portrait() ? 1.06 : .93, yaw: 0, focus: { x: me().x * .1, y: portrait() ? 0 : .6, z: portrait() ? 0 : -.8 } })
    };
    return mission(m);
  }

  /* ================= 7. the frog choir ================= */
  const PAD_R = 6.9, PADS_AT = [[0, PAD_R], [PAD_R, 0], [0, -PAD_R], [-PAD_R, 0]];
  const padOf = g => PADS_AT.findIndex(([x, z]) => dist(g.x, g.z, x, z) < 2);
  const PAD_H = [0, .8, 1.6, .8];                             // south, east, north, west
  const padY = k => PAD_H[k];
  function choirStage() {
    return {
      name: 'Moonlilly Pond', line: 'The choir will not sing until you do',
      theme: { sky: ['#0a1442', '#3c6e92'], fog: [40, 115], sun: '#cfe4ff', light: [.72, .84, 1], air: ['#eaff8a', '#8affd0'], abyss: { type: 'water', colors: ['#0c2438', '#14505a', '#bff7e0'] } },
      floorY: -3.6,
      palette: { top: '#8a6a46', side: '#5a4230', under: '#3a2a20', trim: '#c8a878', pattern: 'wood' },
      skins: { lily: { top: '#4aa84e', side: '#2f7a3c', under: '#1e522c', trim: '#a8e870', pattern: 'leaf' } },
      pieces: [
        ...PAD_H.map((y0, k) => ({ k: 'helix', x: 0, z: 0, r: 5.5, w: 3, y0, y1: PAD_H[(k + 1) % 4], a0: k * TAU / 4, sweep: TAU / 4, flat: .4, look: 'plank' })),
        ...PADS_AT.map(([x, z], k) => ({ k: 'disc', x, y: padY(k) + .06, z, r: 2.15, skin: 'lily', thick: .5 }))
      ],
      start: [0, 0, 6.9], checkpoints: [[0, 0, 6.9]], marks: { stage: [0, 0, 0] },
      art(a) {
        // veins and blossoms on the singing pads
        PADS_AT.forEach(([x, z], k) => {
          const out_ = Math.atan2(x, z);
          for (let i = -2; i <= 2; i++) { const an = out_ + i * .55; a.box(x + Math.sin(an) * .85, padY(k) + .068 + i * .0004, z + Math.cos(an) * .85, .07, .008, 1.5, '#8ad86a', 'leaf', 0, an, 0); }
          const fx = x + Math.sin(out_) * 2.45, fz = z + Math.cos(out_) * 2.45;
          for (let i = 0; i < 6; i++) { const an = i * TAU / 6; a.box(fx + Math.sin(an) * .34, padY(k) - .05, fz + Math.cos(an) * .34, .3, .1, .56, ['#ff8ac8', '#ffe0f0', '#c8a0ff', '#fff2a8'][k], 'cloth', -.5, an, 0); }
          a.glow(fx, padY(k) + .08, fz, .26, .2, .26, '#ffe95a');
          a.box(fx, -1.9 + padY(k) / 2, fz, .16, 3.6 + padY(k), .16, '#2f7a3c', 'leaf'); a.box(x, -2.1 + padY(k) / 2, z, .5, 3.4 + padY(k), .5, '#1e522c', 'bark');
        });
        for (let i = 0; i < 12; i++) { const an = i / 12 * TAU + .26, k = Math.floor(an / (TAU / 4)) % 4, h = lerp(PAD_H[k], PAD_H[(k + 1) % 4], clamp((an % (TAU / 4) - .4) / (TAU / 4 - .8), 0, 1)); a.box(Math.sin(an) * 5.5, -2.1 + h / 2, Math.cos(an) * 5.5, .36, 3.2 + h, .36, '#4a3424', 'wood'); }
        // the conductor's lily in the middle
        for (let k = 0; k < 2; k++) for (const q of [0, .524, 1.047]) a.box(0, -1.5 + k * .14 + q * .004, 0, 4.6 - k * 1.3, .22, 2.6 - k * .7, ['#2f7a3c', '#4aa84e'][k], 'leaf', 0, q, 0);
        a.box(0, -2.6, 0, 1, 2.2, 1, '#1e522c', 'bark');
        // reeds, cattails and drifting little pads
        for (let c = 0; c < 16; c++) {
          const an = c / 16 * TAU + .2, r = 13.4 + (c % 3) * 1.7, x = Math.sin(an) * r, z = Math.cos(an) * r;
          if (Math.abs(x) < 6 && z > 0) continue;
          for (let i = 0; i < 6; i++) { const ox = a.rr(-.9, .9), oz = a.rr(-.9, .9), h = a.rr(1.6, 3.4); a.box(x + ox, -3.6 + h / 2, z + oz, .12, h, .12, i % 2 ? '#3a7a48' : '#5a9a52', 'leaf', a.rr(-.08, .08), 0, a.rr(-.08, .08)); if (i < 3) a.box(x + ox, -3.6 + h + .24, z + oz, .28, .6, .28, '#7a4a2a', 'fur'); }
        }
        for (let i = 0; i < 24; i++) { const an = a.rr(0, TAU), r = a.rr(9.4, 17); const x = Math.sin(an) * r, z = Math.cos(an) * r; a.box(x, -3.5, z, a.rr(.8, 1.7), .1, a.rr(.8, 1.7), i % 2 ? '#2f7a3c' : '#3a8a46', 'leaf', 0, a.rr(0, 3), 0); if (i % 5 === 0) a.glow(x, -3.34, z, .24, .18, .24, '#ffb0e0', 0, .785, 0); }
        // willows
        for (const [x, z, s] of [[-17, -9, 1.2], [17, -11, 1.35], [-20, 8, 1], [20, 7, 1.1], [-9, -23, 1.5], [11, -25, 1.6]]) {
          for (let i = 0; i < 4; i++) a.box(x + i * .2 * Math.sign(-x), -3.6 + i * 1.7 * s, z, (1.6 - i * .26) * s, 1.8 * s, (1.6 - i * .26) * s, '#3a2c28', 'bark', 0, i * .4, 0);
          for (let i = 0; i < 3; i++) a.box(x, (3 + i * 1.1) * s - 1, z, (6.4 - i * 1.8) * s, 1.2 * s, (6.4 - i * 1.8) * s, ['#2c5a52', '#376c5c', '#447e66'][i], 'leaf', 0, i * .7, 0);
          for (let k = 0; k < 16; k++) { const an = k / 16 * TAU, h = (2.6 + (k * 7 % 5) * .55) * s; a.box(x + Math.sin(an) * 3 * s, 2.5 * s - 1 - h / 2, z + Math.cos(an) * 3 * s, .2, h, .2, k % 2 ? '#4a8a6a' : '#6aa87a', 'leaf'); }
        }
        // the great moon and its reflection
        for (let i = 0; i < 3; i++) a.glow(0, 13, -48 - i * .2, 11 - i * 0, 7 + i * 2, .2, '#f4f2d0', 0, 0, i * 1.047);
        for (const [x, y, s] of [[-2, 14.5, 1.8], [2.2, 11.8, 2.4], [1.4, 15.4, .9]]) a.glow(x, y, -47.6, s, s, .1, '#d8d4a8', 0, 0, .785);
        for (let i = 0; i < 9; i++) a.glow(0, -3.52, -12 - i * 3.4, 1.6 + (i % 3) * 1.2, .02, .5, '#dce8c8');
        for (let i = 0; i < 13; i++) a.far(-42 + i * 7, -2 + (i % 4) * .5, -44, 7.4, 4 + (i * 3 % 5), 2, i % 2 ? '#16324a' : '#1c3c52', 'leaf');
        for (let i = 0; i < 12; i++) a.sparkle(Math.sin(i * .52) * 11, -.5 + (i % 3), Math.cos(i * .52) * 11, 2, ['#eaff8a', '#8affd0'], .7, .25);
      }
    };
  }

  function choir(params, stage, R) {
    // [4] verse [5] verse clock [6] beat length [7] voices this verse [8..11] last beat sung per pad [12] sour notes
    // [13] voices needed [14] all voices [15] good notes [16] last pad
    const S = new Array(17).fill(0);
    const cloud = has('pocket_cloud'), extra = new THREE.Group();
    const hush = Array.from({ length: 64 }, () => false); for (let i = 2; i < 64; i++) hush[i] = !hush[i - 1] && R() < .3;
    const turn0 = R() * 4 | 0;
    const early = () => cloud ? .38 : S[2] >= 5 ? .38 : .26, late = () => cloud ? .5 : S[2] >= 5 ? .5 : .36;
    const beatAt = (k, n) => S[5] + k * S[6] / 4 + n * S[6];
    const nextBeat = (k, t) => Math.max(0, Math.ceil((t - late() - S[5] - k * S[6] / 4) / S[6]));
    const isHush = n => S[4] === 1 && hush[n % 64];
    // verse three: the conductor picks which pads may sing
    const awake = (k, n) => {
      if (S[4] !== 2) return true;
      const step = Math.floor((n + k / 4) / 3) + turn0, size = S[13] >= 12 ? 3 : S[13] >= 9 ? 2 : 1;
      if (size === 1) return k === step % 4;
      if (size === 2) return k % 2 === step % 2;
      return k !== step % 4;
    };
    const TUNE = [523, 659, 784, 880, 784, 659, 587, 523, 587, 659, 784, 1047, 988, 880, 784, 1047];
    function verse(t, party) {
      const n = Math.max(1, party.length);
      S[5] = t + 1.6; S[6] = n < 2 ? 2.2 : 1.8; S[7] = 0; S[12] = 0; S[13] = n < 2 ? 6 : 3 + n * 3;
      for (let k = 0; k < 4; k++) S[8 + k] = 0;
    }

    /* the choir */
    function frogModel(skin, belly, big) {
      return model((b, l) => {
        b.box(0, .36, 0, .9, .6, .8, skin, 'scale'); b.box(0, .3, .36, .68, .42, .12, belly);
        for (const e of [-1, 1]) { b.box(e * .5, .2, -.1, .3, .36, .62, skin, 'scale'); b.box(e * .56, .05, .26, .26, .1, .42, belly); b.box(e * .26, .08, .42, .14, .16, .24, skin); b.box(e * .26, .84, .2, .34, .32, .32, skin); l.box(e * .26, .88, .37, .22, .2, .03, '#fffbe0'); b.box(e * .25, .87, .39, .09, .11, .02, '#101820'); }
        b.box(0, .62, .405, .56, .06, .02, '#20301c');
        if (big) { b.box(-.3, .34, .43, .24, .5, .03, '#241a3a', 'cloth'); b.box(.3, .34, .43, .24, .5, .03, '#241a3a', 'cloth'); b.box(0, .56, .45, .26, .12, .03, '#d8304a', 'cloth'); b.box(0, 1.06, .1, .72, .08, .6, '#14101c', 'cloth'); b.box(0, 1.34, .1, .44, .5, .4, '#14101c', 'cloth'); b.box(0, 1.16, .1, .46, .1, .42, '#d8a030', 'cloth'); }
        else b.box(0, .66, .42, .2, .1, .04, '#d8304a', 'cloth', 0, 0, .785);
      });
    }
    const skins = [['#5ac84a', '#e8f0a0'], ['#4ab8a0', '#d8f8d8'], ['#a8c83a', '#fff0b0'], ['#c8783a', '#ffe0b0']];
    const protos = skins.map(([a, b]) => frogModel(a, b));
    const seats = Array.from({ length: 28 }, (_, i) => {
      const ring_ = i < 16 ? 0 : 1, slot = i < 16 ? i : i - 16;
      const an = Math.PI + (slot % 2 ? -1 : 1) * Math.ceil(slot / 2) * (ring_ ? .2 : .235) + (ring_ ? .1 : 0), r = ring_ ? 12.4 : 10;
      return { x: Math.sin(an) * r, z: Math.cos(an) * r, y: ring_ ? -1.9 : -2.9, pop: 0, on: false };
    });
    const pads28 = model(b => { for (const s of seats) { for (const q of [0, .785]) b.box(s.x, s.y - .08 + q * .005, s.z, 1.5, .14, 1.5, '#2f7a3c', 'leaf', 0, q, 0); b.box(s.x, s.y - 1.2, s.z, .24, 2.2, .24, '#1e522c', 'bark'); } }, false);
    extra.add(pads28);
    const singers = protos.map(proto => proto.children.map(src => { const im = new THREE.InstancedMesh(src.geometry, src.material, 7); im.frustumCulled = false; im.castShadow = src.castShadow; im.count = 0; extra.add(im); return im; }));
    const obj = new THREE.Object3D();
    const maestro = frogModel('#6ad85a', '#f4f8b0', true); maestro.position.set(0, -1.3, 0); maestro.scale.setScalar(2.1); extra.add(maestro);
    const baton = part(maestro, .6, .5, .2, (b, l) => { b.box(.1, .1, .1, .16, .4, .18, '#6ad85a'); b.box(.16, .5, .18, .05, .7, .05, '#f4ead0', 'wood'); l.box(.16, .9, .18, .12, .12, .12, '#ffe95a', 'plain', .6, .785, .6); });
    let marksMade = 0;
    const marks = PADS_AT.map(([x, z]) => {
      const at = ringMesh(.82, '#fff6c8', 18, .1), in_ = ringMesh(1, '#ffd23d', 26, .17, .8), no = ringMesh(1, '#c86aff', 12, .2, .5), glow_ = ringMesh(1.95, '#8affc8', 30, .14, .6);
      for (const [i, m_] of [at, in_, no, glow_].entries()) { m_.position.set(x, padY(marksMade) + .11 + i * .008, z); extra.add(m_); }
      marksMade++;
      return { at, in: in_, no, glow: glow_ };
    });
    const raincloud = cloud ? model((b, l) => { for (const [x, y, z, r] of [[0, 0, 0, .9], [.9, -.15, .2, .6], [-.95, -.12, -.1, .65], [.3, .45, -.2, .55]]) orb(l, x, y, z, r, y > .2 ? '#ffffff' : '#d8ecff', 'snow'); for (const e of [-1, 1]) { l.box(e * .28, .02, .92, .14, .22, .05, '#14205a'); b.box(e * .5, -.2, .9, .18, .1, .05, '#ff9ab8'); } }, false) : null;
    if (raincloud) { raincloud.position.set(-4, 3, -1); raincloud.scale.setScalar(.85); extra.add(raincloud); }
    const beatSeen = [-1, -1, -1, -1];
    let sing = 0, flick = 0;

    const m = {
      title: 'THE FROG CHOIR', color: '#8affc8', S, how: 'Stand on a lily pad. Bonk when the ring meets the circle!', short: 'On a pad: bonk when the ring closes',
      winText: 'A STANDING OVATION!', failText: 'THE FROGS ARE SULKING', easier: 'Kinder timing, and sour notes forgiven',
      itemLine: cloud ? 'Your Pocket Cloud drums the beat: much kinder timing!' : null,
      begin(t, party) { S[4] = 0; verse(t, party); },
      setback(t) { S[4] = Math.max(0, S[4] - 1); S[14] = Math.max(0, S[14] - S[7]); verse(t + 1.5, ctx.party()); m.fail(); },
      peek: () => ({ beatAt, nextBeat, isHush, awake, padOf, PADS_AT }),
      host(dt, t, party, swings) {
        for (const s of swings) {
          const k = padOf(s);
          if (k < 0 || t < S[5] - .6) continue;
          const n = Math.max(0, Math.round((t - S[5] - k * S[6] / 4) / S[6])), d = t - beatAt(k, n);
          if (d >= -early() && d <= late() && !isHush(n) && awake(k, n)) {
            if (S[8 + k] === n + 1) continue;                 // that beat already has its voice
            S[8 + k] = n + 1; S[7]++; S[14]++; S[15]++; S[16] = k;
          } else { S[12]++; S[16] = k; if (S[2] < 5 && S[7] > 0) { S[7]--; S[14]--; } }
          if (S[7] >= S[13]) {
            S[4]++;
            if (S[4] >= 3) return m.win();
            verse(t + 2, party); return;
          }
          if (S[12] >= 5 && S[2] < 5) { m.fail(); S[14] -= S[7]; S[14] = Math.max(0, S[14] - (S[4] ? 3 + party.length * 3 : 0)); S[4] = Math.max(0, S[4] - 1); verse(t + 1.5, party); return; }
        }
      },
      draw(dt, t, party, prev, won) {
        if (!extra.parent) { m.root.add(extra); ctx.say?.('Maestro Gulp', 'Ribbit. Three verses. Sing ON the beat or not at all.', '#8affc8'); }
        const run = S[0] === 1;
        sing = Math.max(0, sing - dt * 2.5); flick = Math.max(0, flick - dt * 3);
        marks.forEach((v, k) => {
          let live = false, n = 0, left = 9;
          if (run) { n = nextBeat(k, t); left = beatAt(k, n) - t; live = left < 1.25; }
          const can = run && awake(k, n), quiet = isHush(n), done = S[8 + k] === n + 1;
          v.at.visible = can && !quiet; v.at.scale.setScalar(done ? 1.35 : live && Math.abs(left) < .25 ? 1.18 : 1);
          v.in.visible = live && can && !quiet && !done; v.no.visible = live && can && quiet;
          const s = .82 + Math.max(0, left) * 1.15;
          v.in.scale.setScalar(s); v.no.scale.set(s * (1 + Math.sin(t * 22) * .12), 1, s * (1 - Math.sin(t * 22) * .12)); v.no.rotation.y = t * 4;
          v.glow.visible = run && S[4] === 2 && can; v.glow.rotation.y = t * .7;
          // the pond ticks along with you
          if (live && left <= 0 && beatSeen[k] !== n && can) {
            beatSeen[k] = n;
            const p = party[0];
            if (padOf(p) === k || party.length < 2) { if (quiet) tone(900, 500, .12, 'sine', .05); else tone(cloud ? 110 : 150, 90, cloud ? .16 : .07, 'triangle', cloud ? .16 : .08); }
            flick = 1;
          }
        });
        // frogs pop up with every voice
        const counts = [0, 0, 0, 0];
        seats.forEach((f, i) => {
          const is = i < Math.min(28, S[14]);
          if (is && !f.on) { f.pop = 1; emit(f.x, f.y + 1.4, f.z, ['#8affc8', '#eaff8a'], { n: 14, speed: 3, up: 4 }); }
          f.on = is; f.pop = Math.max(0, f.pop - dt * 2);
          if (!is) return;
          const bounce = Math.max(0, Math.sin((t * (TAU / Math.max(1.2, S[6] || 2.5))) * 2 + i * .7)) * .2;
          obj.position.set(f.x, f.y + bounce + f.pop * 1.4 + sing * .25 * ((i + S[15]) % 3 === 0 ? 1 : .3), f.z);
          obj.rotation.set(0, Math.atan2(-f.x, -f.z), 0);
          obj.scale.set(1.15, 1.15 * (1 + sing * .18 + (S[0] === 2 ? Math.abs(Math.sin(t * 6 + i)) * .2 : 0)), 1.15); obj.updateMatrix();
          const c = i % 4, n = counts[c]++;
          for (const im of singers[c]) im.setMatrixAt(n, obj.matrix);
        });
        singers.forEach((list, c) => { for (const im of list) { im.count = counts[c]; im.instanceMatrix.needsUpdate = true; } });
        const p = party[0];
        maestro.rotation.y = Math.atan2(p.x, p.z); maestro.scale.set(2.1, 2.1 * (1 - flick * .08 + sing * .1), 2.1); maestro.position.y = -1.3 + Math.sin(t * 2.4) * .05;
        baton.rotation.z = S[0] === 2 ? Math.sin(t * 9) * .9 : -.3 + Math.sin(t * Math.PI * 2 / Math.max(1, S[6] || 2.5) * 2) * .6; baton.rotation.x = flick * .6;
        if (raincloud) { raincloud.position.x = -4 + Math.sin(t * .5) * .8; raincloud.position.y = 3 + flick * .25; if (run && flick > .6 && Math.random() < dt * 40) emit(raincloud.position.x + Math.random() * 1.6 - .8, 2.4, raincloud.position.z, '#8ad8ff', { n: 1, speed: .2, up: 0, g: 9, life: .8, size: .08 }); }
        if (S[15] > prev[15]) {
          const f = TUNE[(S[15] - 1) % TUNE.length], [x, z] = PADS_AT[S[16]];
          sing = 1; note(f, .5, 0, 'triangle', .13); note(f / 2, .4, 0, 'sine', .08); note(f * 1.5, .3, .1, 'sine', .04);
          ctx.floatText?.(x, padY(S[16]) + 2.2, z, ['RIBBIT!', 'CROAK!', 'BRAAAP!'][S[15] % 3], '#8affc8'); emit(x, padY(S[16]) + .6, z, ['#8affc8', '#ffd23d', '#ffffff'], { n: 22, speed: 3.5, up: 5, life: 1, size: .12 });
        }
        if (S[12] > prev[12]) { const [x, z] = PADS_AT[S[16]]; tone(160, 90, .3, 'sawtooth', .12); ctx.floatText?.(x, padY(S[16]) + 2.2, z, 'SOUR!', '#ff6a8a'); emit(x, padY(S[16]) + .5, z, '#8a5ac8', { n: 12, speed: 2 }); }
        if (S[4] > prev[4] && S[0] !== 2) {
          ctx.callout?.(S[4] === 1 ? 'VERSE 2: HUSH ON PURPLE' : 'VERSE 3: GLOWING PADS ONLY');
          TUNE.slice(0, 6).forEach((f, i) => note(f, .2, i * .12, 'triangle', .08));
          ctx.say?.('Maestro Gulp', S[4] === 1 ? 'Purple rings are rests. A rest is SILENT, darling.' : 'Now follow my baton. Only the glowing lilies sing.', '#8affc8');
        }
        if (won) { for (let i = 0; i < 6; i++) confetti(Math.sin(i) * 7, 2.5, Math.cos(i) * 7, 30); TUNE.forEach((f, i) => { note(f, .35, i * .16, 'triangle', .09); note(f * .75, .35, i * .16, 'sine', .06); }); ctx.say?.('Maestro Gulp', 'Exquisite. I wept. The pond is mostly my tears now.', '#8affc8'); }
      },
      hud: () => `Bonk as the ring closes · Verse ${Math.min(3, S[4] + 1)}/3 · voices ${S[7]}/${S[13]}${padOf(me()) < 0 ? ' · get on a pad' : ''}`,
      target: () => {
        const p = me(), t = ctx.time(), at = padOf(p);
        if (at >= 0 && awake(at, nextBeat(at, t))) return null;
        let best = null, d = 1e9;
        PADS_AT.forEach(([x, z], k) => { const q = dist(p.x, p.z, x, z); if (awake(k, nextBeat(k, t)) && q < d) { d = q; best = { x, y: padY(k), z }; } });
        return best;
      },
      camera: () => view(13, .92, 0, -2.5, .42, 1.4)
    };
    return mission(m);
  }

  /* ================= 8. the junk bridge ================= */
  const SLOT_D = 1.8, MOUTH = 1.2, SLOTS = 8, slotZ = k => MOUTH - SLOT_D * (k + .5), heavySlot = k => k === 1 || k === 3 || k === 5;
  const ITEMS_AT = [[-4.6, 0, 4.6], [4.6, 0, 7.6], [0, 0, 13.6], [-8.6, 0, 13.6], [8.6, 0, 13.6], [9, 2.4, 3.8], [-9, 2.4, 3.8], [-4.8, 0, 10.2]];
  // each slot sits a short step higher or lower than the last
  const slotY = k => .35 * Math.max(0, Math.min(4, k + 1, SLOTS - k));
  const bridgeY = z => slotY(Math.round((MOUTH - z) / SLOT_D - .5));
  const ITEM_NAMES = ['plank', 'old door', 'ladder', 'giant spoon', 'tabletop', 'piano', 'sleeping knight', 'bathtub'];
  const heavyItem = i => i >= 5, PREFILL = [0, 5];
  function junkStage() {
    const under = (x, z, w, d) => ({ k: 'block', x, z, w, d, y0: -15, y1: -.3 });
    return {
      name: 'Scrapjaw Gorge', line: 'No bridge. Plenty of junk.',
      theme: { sky: ['#2c5266', '#e8c488'], fog: [40, 115], sun: '#ffe0a8', light: [1, .9, .74], air: ['#f4e8c8', '#c8d8d0'], abyss: { type: 'cloud', colors: ['#7e949c', '#bccac4', '#f4ecd8'] } },
      floorY: -10,
      palette: { top: '#9a8a62', side: '#6e5a44', under: '#463828', trim: '#d8c490', pattern: 'sand' },
      pieces: [
        { k: 'block', x: 0, z: 7, w: 14, d: 10, y0: -15, y1: 0, top: true },
        { k: 'block', x: 0, z: 13.5, w: 22, d: 3, y0: -15, y1: 0, top: true },
        { k: 'block', x: 0, z: -18.4, w: 14, d: 9.2, y0: -15, y1: 0, top: true },
        { k: 'deck', x: 0, y: 0, z: 1.7, w: 4, d: 1, hide: true }, { k: 'deck', x: 0, y: 0, z: -13.6, w: 4, d: .8, hide: true },
        ...[-1, 1].flatMap(s => [
          { k: 'ramp', a: [s * 9, 0, 12], b: [s * 9, 2.4, 7], w: 4, look: 'plank' },
          { k: 'block', x: s * 9, z: 4.5, w: 4, d: 5, y0: -15, y1: 2.4, top: true },
          under(s * 9, 9.5, 3.9, 4.9)
        ]),
        ...Array.from({ length: SLOTS }, (_, k) => ({ id: 'slot' + k, k: 'deck', x: 0, y: slotY(k), z: slotZ(k), w: 4, d: SLOT_D + .04, thick: .5, hide: true, on: false }))
      ],
      start: [0, 0, 8.5], checkpoints: [[0, 0, 8.5], [0, 0, -16]], marks: { bridge: [0, 0, MOUTH], far: [0, 0, -17] },
      art(a) {
        // the yard floor: big flagstones, a painted bridge mouth
        for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) a.box(-5.75 + i * 2.3, .002, 3.25 + j * 2.45, 2.24, .012, 2.38, (i + j) % 2 ? '#94845c' : '#8c7c56', 'sand');
        for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) a.box(-5.75 + i * 2.3, .002, -15.4 - j * 2.8, 2.24, .012, 2.72, (i + j) % 2 ? '#94845c' : '#7e8c5a', 'sand');
        a.box(0, -.3, 1.7, 4.1, .58, 1.02, '#7a5432', 'wood'); a.box(0, -.3, -13.6, 4.1, .58, .82, '#7a5432', 'wood');
        for (const z of [1.7, -13.6]) for (const s of [-1, 1]) { a.box(s * 2.3, .2, z, .36, 1.6, .36, '#5a3c24', 'bark'); a.box(s * 2.3, 1.1, z, .5, .2, .5, '#c8a860', 'cloth'); }
        for (let i = -1; i <= 1; i += 2) { a.box(i * .8, .012, 2.6, .24, .012, 1, '#ffd23d', 'plain', 0, -i * .7, 0); }
        // cliff bands and the stone spires under the gold slots
        for (const z of [2.04, -13.84]) for (let k = 0; k < 7; k++) a.box(0, -1 - k * 1.3, z, 14.2, .3, .12, k % 2 ? '#b08858' : '#584430', 'sand');
        for (const k of [1, 3, 5]) { const z = slotZ(k); for (let i = 0; i < 6; i++) a.box(Math.sin(i * 2) * .14, -10 + i * 1.55 + .6, z + Math.cos(i * 3) * .1, 2.4 - i * .2, 1.58, 1.5 - i * .05, i % 2 ? '#8a6c48' : '#76583a', 'stone', 0, i * .2, 0); a.box(0, -.68, z, 2.6, .24, 1.5, '#c8a860', 'stone'); a.box(0, -.56 + (slotY(k) - .6) / 2, z, 1.4, Math.max(.1, slotY(k) - .6), 1, '#8a6c48', 'stone'); }
        // the junk mountains: composed heaps at the sides, never on the floor you walk
        const wheel = (x, y, z, r, c, ry) => { for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, u = Math.cos(an) * r, v = Math.sin(an) * r; a.box(x + Math.cos(ry) * u, y + v, z - Math.sin(ry) * u, r * .56, r * .24, .35, c, 'metal', 0, ry, an + Math.PI / 2); if (i % 3 === 0) a.box(x + Math.cos(ry) * u * .5, y + v * .5, z - Math.sin(ry) * u * .5, r, .14, .14, '#8a8a98', 'metal', 0, ry, an); } a.box(x, y, z, r * .34, r * .34, .5, '#c8a860', 'metal', 0, ry, .785); };
        for (const s of [-1, 1]) {
          for (let k = 0; k < 9; k++) {
            const z = -15 + k * 4, x = s * (15.4 + (k % 3) * 1.1);
            for (let i = 0; i < 6; i++) a.box(x + a.rr(-1.1, 1.1) + s * i * .12, -10 + i * 1.7 + a.rr(0, .5), z + a.rr(-1.4, 1.4), a.rr(2.2, 4) - i * .28, 2, a.rr(2.2, 3.6) - i * .24, a.pick(['#8a5a3a', '#4a7a78', '#9a7a3a', '#6a5a7a', '#a84a3a', '#5a6a52']), a.pick(['metal', 'wood', 'brick']), a.rr(-.2, .2), a.rr(0, 3), a.rr(-.2, .2));
          }
          wheel(s * 13.4, .6, 6, 2.6, '#a84a3a', Math.PI / 2 - s * .3); wheel(s * 13.8, -1.4, -6, 3.4, '#4a7a78', Math.PI / 2 + s * .2);
          a.box(s * 14, 3.4, 11.5, 2.4, 2.4, .6, '#e8dcc0', 'bone', 0, -s * 1.2, .2); for (const [w, rz] of [[.9, .2], [.7, 1.9]]) a.box(s * 13.66, 3.4, 11.4, .16, w, .1, '#241a14', 'metal', 0, -s * 1.2, rz);
          lanternPole(a, s * 11.8, -9, 14.6, 10.6); lanternPole(a, s * 8, -9, -21.6, 12.2, '#8affd8');
          // a crane leaning over the gorge
          a.box(s * 11.6, -1, -10, 1, 18, 1, '#c8902a', 'metal'); for (let y = -8; y < 8; y += 2) a.box(s * 11.6, y, -10, 1.2, .2, 1.2, '#8a5a1a', 'metal', 0, .785, 0);
          for (let i = 0; i < 7; i++) a.box(s * (11 - i * .9), 8.2 + i * .1, -10, 1, .5, .5, i % 2 ? '#c8902a' : '#a87820', 'metal', 0, 0, -s * .1);
          for (let y = 3.4; y < 8.6; y += .5) a.box(s * 5.6, y, -10, .08, .5, .08, '#6a6a78', 'metal'); a.box(s * 5.6, 3.2, -10, .5, .34, .2, '#8a8a98', 'metal'); a.box(s * 5.5, 2.8, -10, .14, .6, .14, '#8a8a98', 'metal');
        }
        // the gate on the far side: what you are building toward
        for (const s of [-1, 1]) { a.box(s * 4.2, -3, -23.75, 1.4, 15, 1.4, '#7a5a3a', 'brick'); a.box(s * 4.2, 4.7, -23.75, 1.8, .5, 1.8, '#c8a860', 'stone'); a.glow(s * 4.2, 5.3, -23.75, .6, .7, .6, '#ffd27a', 0, .785, 0); }
        bunting(a, [-4.2, 4.6, -23.75], [4.2, 4.6, -23.75], 16);
        for (let i = 0; i < 13; i++) {                     // mesas of scrap standing in the clouds
          const x = -48 + i * 8, top = (i * 5 % 7) * 1.3 - 1, c = i % 2 ? '#5a7480' : '#6c8488';
          for (const [w, lo, hi] of [[7.4, -12, top - 6], [6, top - 6, top - 2], [4.6, top - 2, top]]) a.far(x, (lo + hi) / 2, -48, w, hi - lo, 4, c, 'stone', 0, i * .1, 0);
          a.far(x, top + .3, -48, 5.2, .6, 4.6, '#8aa0a0', 'sand', 0, i * .1, 0);
          if (i % 3 === 1) a.far(x + 1, top + 2, -48, .6, 3.4, .6, '#a86a3a', 'metal', 0, 0, .3);
        }
        for (let i = 0; i < 4; i++) a.glow(16, 14, -46 - i * .1, 6 - i * 1.3, 2 + i * 1.3, .2, ['#ffd070', '#ffe090', '#ffedb0', '#fff6d0'][i]);
        a.smoke(-15, 2.4, -2, ['#d8d0c0', '#a8a89a'], 1.2); a.sparkle(0, -4, -6, 5, ['#ffffff', '#ffe9b0'], 1.4, .8);
      }
    };
  }

  function junk(params, stage, R) {
    // [4..11] each item: 0 at home, 1..8 in that slot, 100+ carried by that goblin, negative = falling since
    // [12] solo head start [13] falls [14] finished at [15] placed [16] next sneeze [17] sneeze slot [18] first across
    const S = new Array(19).fill(0);
    const otters = has('otter_conch'), extra = new THREE.Group();
    const pre = k => S[12] === 1 && PREFILL.includes(k);
    const itemIn = k => [0, 1, 2, 3, 4, 5, 6, 7].find(i => S[4 + i] === k + 1);
    const nextSlot = () => { for (let k = 0; k < SLOTS; k++) if (!pre(k) && itemIn(k) === undefined) return k; return -1; };
    const carrying = p => [0, 1, 2, 3, 4, 5, 6, 7].find(i => S[4 + i] === 100 + hash(p.peer));
    const fits = (i, k) => otters || heavyItem(i) === heavySlot(k);
    // may this be picked up? only if some slot still wants that weight and nobody else is already bringing it
    const wanted = i => {
      let n = 0;
      for (let k = 0; k < SLOTS; k++) if (!pre(k) && itemIn(k) === undefined && fits(i, k)) n++;
      for (let q = 0; q < 8; q++) if (S[4 + q] >= 100 && (otters || heavyItem(q) === heavyItem(i))) n--;
      return n > 0;
    };
    let dwell = new Map();

    /* the junk, each modelled to fill one 4 x 1.8 bridge slot */
    const built = [
      b => { for (let k = 0; k < 5; k++) b.box(0, -.16, -.72 + k * .36, 4, .28, .33, k % 2 ? '#a87444' : '#b8844c', 'wood'); for (const x of [-1.6, 1.6]) b.box(x, -.02, 0, .18, .06, 1.8, '#5a3a20', 'wood'); },
      b => { b.box(0, -.16, 0, 4, .28, 1.8, '#3a8a8a', 'wood'); for (const x of [-1.1, .5]) b.box(x, -.012, 0, 1.3, .03, 1.35, '#2a6a6c', 'wood'); b.box(1.6, .06, .5, .2, .16, .2, '#ffd23d', 'metal'); b.box(1.6, -.005, -.3, .4, .02, .1, '#14282c'); },
      b => { for (const z of [-.76, .76]) b.box(0, -.1, z, 4, .18, .22, '#c89a50', 'wood'); for (let x = -1.76; x <= 1.8; x += .44) b.box(x, -.14, 0, .26, .14, 1.5, '#a87a38', 'wood'); },
      b => { b.box(-.55, -.14, 0, 2.9, .24, .62, '#d8d8e8', 'metal'); b.box(1.25, -.14, 0, 1.5, .24, 1.75, '#d8d8e8', 'metal'); b.box(1.3, -.015, 0, 1.1, .02, 1.3, '#a8a8c0', 'metal'); b.box(-1.9, -.13, 0, .24, .22, .9, '#c8c8d8', 'metal'); },
      b => { b.box(0, -.12, 0, 4, .2, 1.78, '#b85a3a', 'wood'); b.box(0, -.012, 0, 3.4, .02, 1.3, '#e8d8c0', 'cloth'); for (let x = -1.4; x <= 1.5; x += .7) b.box(x, -.004, 0, .24, .012, 1.3, '#c8485a', 'cloth'); for (const x of [-1.7, 1.7]) for (const z of [-.65, .65]) b.box(x, -.75, z, .24, 1.1, .24, '#7a3a24', 'wood'); },
      b => { b.box(0, -.5, 0, 4, .96, 1.8, '#241c30', 'metal'); b.box(0, -.03, -.3, 3.9, .04, 1.1, '#342a46', 'metal'); for (let k = 0; k < 20; k++) { b.box(-1.8 + k * .19, -.015, .58, .17, .05, .5, '#f8f4e8', 'bone'); if (k % 7 !== 2 && k % 7 !== 6) b.box(-1.71 + k * .19, .016, .46, .1, .05, .3, '#14101c'); } for (const x of [-1.6, 1.6]) b.box(x, -1.4, 0, .34, .9, .34, '#1a1424', 'wood'); b.box(0, -.008, -.55, 1, .02, .08, '#d8a830', 'metal'); },
      (b, l) => { b.box(-.2, -.28, 0, 2.2, .52, 1.3, '#a8b0c8', 'metal'); b.box(-.4, -.01, 0, .7, .08, .7, '#d8a830', 'metal', 0, .785, 0); for (const z of [-.42, .42]) { b.box(1.4, -.24, z, 1.2, .42, .5, '#9aa2ba', 'metal'); b.box(1.95, -.16, z, .34, .5, .56, '#6a7290', 'metal'); b.box(-.3, -.28, z * 1.75, 1.6, .34, .34, '#b8c0d8', 'metal'); } b.box(-1.62, -.2, 0, .72, .68, .82, '#c8d0e8', 'metal'); b.box(-1.62, -.2, .43, .5, .1, .03, '#14101c'); b.box(-1.62, .2, 0, .14, .22, .9, '#c8404a', 'fur'); l.box(.4, -.01, .2, .2, .02, .12, '#8ad8ff'); },
      b => { b.box(0, -.52, 0, 3.7, .76, 1.6, '#f4f0f8', 'bone'); for (const z of [-.82, .82]) b.box(0, -.1, z, 4, .2, .18, '#ffffff', 'bone'); for (const x of [-1.92, 1.92]) b.box(x, -.1, 0, .18, .2, 1.8, '#ffffff', 'bone'); b.box(0, -.14, 0, 3.6, .06, 1.44, '#6ac8e8', 'plain'); for (const x of [-1.5, 1.5]) for (const z of [-.6, .6]) b.box(x, -1.05, z, .34, .34, .34, '#d8a830', 'metal', 0, .785, 0); b.box(-1.7, .2, -.55, .12, .6, .12, '#d8a830', 'metal'); b.box(-1.55, .46, -.55, .4, .12, .12, '#d8a830', 'metal'); for (let i = 0; i < 6; i++) b.box(.3 + Math.sin(i * 2.2) * .5, -.08 + i * .01, Math.cos(i * 1.7) * .4, .3, .2, .3, '#ffffff', 'snow', 0, i, 0); }
    ];
    const items = built.map((f, i) => { const g = model(f); extra.add(g); g.position.set(ITEMS_AT[i][0], ITEMS_AT[i][1], ITEMS_AT[i][2]); return g; });
    const zzz = part(extra, 0, 0, 0, (b, l) => { for (let k = 0; k < 3; k++) { const x = k * .34, y = k * .42, s = .26 + k * .08; l.box(x, y + s / 2, 0, s, .06, .06, '#ffffff'); l.box(x, y - s / 2, 0, s, .06, .06, '#ffffff'); l.box(x, y, 0, s * 1.3, .06, .06, '#ffffff', 'plain', 0, 0, .785); } });
    // the old pieces a lone builder starts with
    const olds = PREFILL.map(k => { const g = model(b => { for (let q = 0; q < 4; q++) b.box((q % 2 ? .04 : -.04), -.18, -.69 + q * .46, 3.9, .26, .42, q % 2 ? '#7a6248' : '#6e5840', 'wood', 0, (q - 1.5) * .012, 0); if (heavySlot(k)) { b.box(-1.5, -.02, 0, .6, .05, .9, '#4a4a5a', 'metal'); b.box(1.5, -.02, 0, .6, .05, .9, '#4a4a5a', 'metal'); } }); g.position.set(0, slotY(k), slotZ(k)); extra.add(g); return g; });
    const holos = Array.from({ length: SLOTS }, (_, k) => {
      const heavy = heavySlot(k), c = heavy ? '#ffc23d' : '#6ad8ff';
      const g = model((b, l) => {
        for (const x of [-1.9, 1.9]) l.box(x, 0, 0, .14, .06, 1.6, c); for (const z of [-.78, .78]) for (let x = -1.5; x <= 1.6; x += .75) l.box(x, 0, z, .42, .06, .12, c);
        if (heavy) { l.box(0, .01, .1, 1.1, .06, .66, c); l.box(0, .01, -.36, .5, .06, .24, c); l.box(0, .03, .1, .5, .05, .2, '#5a3a10'); } else { for (let q = 0; q < 3; q++) l.box(-.5 + q * .5, .01, -q * .08 + .1, .3, .05, .9 - q * .1, c, 'plain', 0, .5, 0); }
      }, false);
      g.position.set(0, slotY(k) - .05, slotZ(k)); extra.add(g); return g;
    });
    const herd = otters ? Array.from({ length: SLOTS }, (_, k) => { const g = model((b, l) => { b.box(0, 0, 0, .7, 1.1, .6, '#8a5a3a', 'fur'); b.box(0, -6.6, 0, .22, 12, .22, '#5a3c24', 'bark'); b.box(0, -.62, 0, .8, .16, .8, '#8a5a30', 'wood'); b.box(0, .76, .06, .76, .56, .62, '#9a6a44', 'fur'); b.box(0, .66, .42, .38, .26, .16, '#e8c8a0', 'fur'); b.box(0, .76, .51, .14, .1, .06, '#2a1810'); for (const e of [-1, 1]) { l.box(e * .18, .9, .385, .12, .12, .02, '#101010'); b.box(e * .3, 1.12, 0, .18, .18, .14, '#6a4028', 'fur'); b.box(e * .46, .5, .16, .2, .72, .24, '#8a5a3a', 'fur', 0, 0, e * .5); } }); g.position.set((k % 2 ? 1 : -1) * 2.55, slotY(k) - .7, slotZ(k)); g.scale.setScalar(.9); extra.add(g); return g; }) : [];
    // the sneezing gargoyle that rides the west cliff on a chain
    const garg = model((b, l) => { b.box(0, 0, 0, 1.3, 1.1, 1.3, '#7a8a90', 'stone'); b.box(.6, -.1, 0, .6, .7, .9, '#8a9aa0', 'stone'); b.box(.95, .05, 0, .34, .4, .5, '#6a7a80', 'stone'); for (const e of [-1, 1]) { l.box(.66, .34, e * .36, .06, .2, .2, '#8affa0'); b.box(-.2, .72, e * .5, .26, .6, .26, '#5a6a70', 'bone', e * .4, 0, .3); b.box(-.4, .1, e * 1.1, .2, .9, .9, '#6a7a80', 'stone', 0, e * .4, 0); } b.box(.62, -.42, 0, .5, .12, .7, '#2a3438'); for (let y = 1; y < 6; y += .5) b.box(0, y + .1, 0, (y * 2 | 0) % 2 ? .28 : .1, .46, (y * 2 | 0) % 2 ? .1 : .28, '#5a5870', 'metal'); });
    garg.position.set(-6.4, 1.2, -6); extra.add(garg);
    // the test crossing: a snail hauling a cart of cabbages
    const snail = model((b, l) => { b.box(0, .34, -.4, .9, .5, 2, '#d8c8a0', 'scale'); b.box(0, .9, -1.4, .7, .9, .6, '#d8c8a0', 'scale'); for (const e of [-1, 1]) { b.box(e * .22, 1.55, -1.55, .1, .6, .1, '#c8b890'); l.box(e * .22, 1.92, -1.55, .24, .24, .24, '#fffbe0'); b.box(e * .22, 1.92, -1.69, .1, .1, .03, '#101010'); } [[1.6, .95], [1.25, 1.35], [.8, 1.7]].forEach(([w, y], i) => b.box(0, y, .1 + i * .05, 1 - i * .16, w * .6, w, i % 2 ? '#c87a4a' : '#a85a34', 'scale', i * .5, 0, 0)); b.box(0, .5, 1.8, 1.8, .2, 1.4, '#8a5a30', 'wood'); for (const e of [-1, 1]) for (const z of [1.3, 2.3]) b.box(e * .95, .32, z, .18, .64, .64, '#4a3020', 'wood', .785, 0, 0); for (let i = 0; i < 5; i++) b.box((i % 3 - 1) * .5, .86 + (i % 2) * .2, 1.6 + (i % 2) * .5, .5, .46, .5, '#8ac85a', 'leaf', 0, i, 0); });
    snail.position.set(0, -30, 0); extra.add(snail);
    const pile = ITEMS_AT.map(([x, y, z]) => { const g = ringMesh(1.3, '#d8c490', 20, .1, .5); g.position.set(x, y + .02, z); extra.add(g); return g; });

    let set = new Array(SLOTS).fill(null), ride = 0, told = -9;
    const m = {
      title: 'THE JUNK BRIDGE', color: '#ffc85a', S, how: 'Carry junk to the bridge. GOLD slots want heavy, BLUE want light!', short: 'Gold slot: heavy. Blue slot: light',
      winText: 'IT HOLDS! IT ACTUALLY HOLDS!', failText: 'THE BRIDGE REFUSES!', easier: 'The gorge wind drops: no more sneezes',
      itemLine: otters ? 'Your Otter Conch: otters prop up any slot with anything!' : null,
      begin(t, party) { S[12] = party.length < 2 ? 1 : 0; S[16] = t + 10; S[17] = 3; },
      host(dt, t, party, swings) {
        const live = living(party);
        for (let i = 0; i < 8; i++) {
          let v = S[4 + i];
          if (v < 0 && t + v > 1.8) S[4 + i] = v = 0;
          if (v >= 100) {                                     // carried
            const p = party.find(q => 100 + hash(q.peer) === v);
            if (!p || p.alive === false) { S[4 + i] = 0; continue; }
            if (i === 6 && p.dodge) { S[4 + i] = -(t - 1.2); S[13]++; continue; }        // rolling wakes the knight
          }
        }
        for (const p of live) {
          const c = carrying(p), k = nextSlot();
          // walk into junk to lift it; one that fits the next slot swaps with one that does not
          let got = -1;
          for (let i = 0; i < 8; i++) if (S[4 + i] === 0 && dist(p.x, p.z, ITEMS_AT[i][0], ITEMS_AT[i][2]) < 1.35 && Math.abs(p.y - ITEMS_AT[i][1]) < 1) { got = i; break; }
          if (got >= 0 && k >= 0) {
            // with empty hands you lift what the next slot wants; helpers may fetch ahead once someone has that covered
            if (c === undefined) { if (wanted(got) && (fits(got, k) || [0, 1, 2, 3, 4, 5, 6, 7].some(q => S[4 + q] >= 100 && fits(q, k)))) S[4 + got] = 100 + hash(p.peer); }
            else if (!fits(c, k) && fits(got, k)) { S[4 + c] = 0; S[4 + got] = 100 + hash(p.peer); }
          }
          if (c === undefined) continue;
          if (k < 0) continue;
          // the right weight drops in at once; the wrong one only if you insist on standing at the very tip
          const end = MOUTH - k * SLOT_D, good = fits(c, k), there = Math.abs(p.x) < 2.3 && p.z > end - .2 && p.z < end + (good ? 1.5 : .8) && Math.abs(p.y - (k ? slotY(k - 1) : 0)) < .8;
          const d = there ? (dwell.get(p.peer) ?? 0) + dt : 0; dwell.set(p.peer, d);
          if (d > (good ? .25 : 1.5)) {
            dwell.set(p.peer, 0);
            if (fits(c, k)) { S[4 + c] = k + 1; S[15]++; if (nextSlot() < 0) S[14] = t; }
            else { S[4 + c] = -t; S[13]++; if (S[13] % 2 === 0) m.fail(); }
          }
        }
        if (!S[14]) {
          if (t >= S[16] && S[2] < 2) {                        // ah... ah... CHOO across a finished part
            const laid = []; for (let k = 0; k < SLOTS; k++) if (pre(k) || itemIn(k) !== undefined) laid.push(k);
            if (laid.length > 1) { const k = laid[Math.floor(R() * laid.length)]; S[17] = k; ctx.warn({ x: -5.4, z: slotZ(k), y: slotY(k), dir: Math.PI / 2, len: 8.4, width: 1.7, time: 1.6, color: '#9ff0c0', dmg: 5, knock: 7 }); S[16] = t + (live.length > 1 ? 7.5 : 10); }
            else S[16] = t + 2;
          }
          return;
        }
        if (t - S[14] < 5.5) return;                           // the test crossing
        const over = live.filter(p => p.z < -13.9);
        if (over.length && !S[18]) S[18] = t;
        if (over.length && (over.length === live.length || t - S[18] > 15)) m.win();
      },
      draw(dt, t, party, prev, won) {
        if (!extra.parent) { m.root.add(extra); ctx.say?.('Scrapjaw Sal', 'Heavy things on the stone teeth, light things between. Do not wake Sir Dozealot.', '#ffc85a'); }
        const run = S[0] === 1, next = run && !S[14] ? nextSlot() : -1;
        // open each filled slot for walking
        for (let k = 0; k < SLOTS; k++) { const is = pre(k) || itemIn(k) !== undefined; if (set[k] !== is) { set[k] = is; ctx.layers?.set('slot' + k, { on: is }); } }
        olds.forEach((g, q) => g.visible = pre(PREFILL[q]));
        items.forEach((g, i) => {
          const v = S[4 + i], [hx, hy, hz] = ITEMS_AT[i];
          let x = hx, y = hy + (i === 5 ? 1.85 : i === 7 ? 1.22 : i === 4 ? 1.3 : .32), z = hz, s = .55, rz = 0, ry = i * .5 - 1.4;
          if (v >= 100) { const p = party.find(q => 100 + hash(q.peer) === v); if (p) { x = p.x; y = p.y + (heavyItem(i) ? 3.1 : 2.3) + Math.sin(t * 7 + i) * .09; z = p.z; s = .5; ry = 0; rz = Math.sin(t * 5 + i) * .12; } }
          else if (v > 0) { x = 0; y = slotY(v - 1); z = slotZ(v - 1); s = 1; ry = 0; y += Math.sin(t * 2 + v) * .012; }
          else if (v < 0) { const u = t + v, k = nextSlot(); x = Math.sin(u * 3) * .4; z = slotZ(Math.max(0, k)); y = slotY(Math.max(0, k)) + 1 - u * u * 6; s = .9; rz = u * 3; ry = u; }
          const k_ = Math.min(1, dt * (v >= 100 ? 18 : 9));
          g.position.x += (x - g.position.x) * k_; g.position.y += (y - g.position.y) * k_; g.position.z += (z - g.position.z) * k_;
          g.scale.setScalar(g.scale.x + (s - g.scale.x) * k_); g.rotation.z = rz; g.rotation.y += (ry - g.rotation.y) * k_;
          pile[i].visible = run && !S[14] && v === 0 && (next < 0 || heavyItem(i) === heavySlot(next) || otters);
          pile[i].rotation.y = t;
          if (i === 6) { zzz.position.set(g.position.x + .5, g.position.y + .7 + Math.sin(t * 2) * .1, g.position.z); zzz.visible = v >= 0 && S[0] !== 2 && Math.floor(t * 1.2) % 2 === 0; }
          const was = prev[4 + i];
          if (v >= 100 && was === 0) { note(520, .1); note(780, .12, .08); ctx.floatText?.(hx, hy + 1.8, hz, ITEM_NAMES[i].toUpperCase() + (heavyItem(i) ? ' (HEAVY)' : ' (light)'), heavyItem(i) ? '#ffc23d' : '#6ad8ff'); }
          if (v > 0 && v < 100 && was !== v) { const zz = slotZ(v - 1), yy = slotY(v - 1); tone(110, 60, .3, 'square', .16); ctx.shake?.(.25); emit(0, yy + .3, zz, ['#d8c490', '#ffffff', '#ffd23d'], { n: 30, speed: 5 }); ctx.ring?.(0, yy + .05, zz, '#ffd23d', 2.8, .4); if (i === 5) [262, 330, 392, 523].forEach((f, q) => note(f, .7, q * .02, 'triangle', .08)); if (i === 6) { tone(90, 140, .8, 'sawtooth', .08); ctx.say?.('Sir Dozealot', 'Mmnh... five more minutes... yes, step on me...', '#a8b0c8'); } }
          if (v < 0 && was >= 100) { tone(600, 90, .8, 'sine', .14); ctx.floatText?.(0, 2 + slotY(Math.max(0, nextSlot())), slotZ(Math.max(0, nextSlot())), i === 6 && party.some(q => q.dodge) ? 'HE WOKE UP!' : 'WRONG WEIGHT!', '#ff6a5a'); }
        });
        holos.forEach((g, k) => { g.visible = run && !S[14] && !pre(k) && itemIn(k) === undefined; g.position.y = slotY(k) + (k === next ? .05 + Math.abs(Math.sin(t * 3)) * .14 : -.34); g.scale.setScalar(k === next ? 1 : .82); });
        herd.forEach((g, k) => { const holding = itemIn(k) !== undefined || pre(k), e = k % 2 ? 1 : -1; g.position.y = slotY(k) + (holding ? -.62 : -.55 + Math.sin(t * 2 + k) * .18); g.position.x = e * (holding ? 2.35 : 2.6); g.rotation.y = holding ? -e * 1.4 : Math.sin(t + k) * .5; });
        // the gargoyle swings along to its target and winds up
        const winding = run && !S[14] && S[2] < 2 && S[16] - t < 1.8;
        garg.position.z += (slotZ(S[17]) - garg.position.z) * Math.min(1, dt * 5);
        garg.position.y = 1.2 + slotY(S[17]) + Math.sin(t * 1.6) * .15; garg.rotation.z = winding ? .25 : 0; garg.scale.setScalar(winding ? 1.1 + Math.sin(t * 20) * .03 : 1);
        if (S[16] !== prev[16] && prev[16] && S[16] - prev[16] > 5 && run) { ctx.floatText?.(-5, 2.8 + slotY(S[17]), slotZ(S[17]), 'AH... AHH...', '#9ff0c0'); tone(200, 420, .9, 'sine', .08); ride = 1.6; }
        if (ride > 0) { ride -= dt; if (ride <= 0 && run && !S[14]) { tone(900, 120, .35, 'sawtooth', .14); for (let q = 0; q < 6; q++) emit(-4.6 + q * 1.7, 1 + slotY(S[17]), slotZ(S[17]), ['#9ff0c0', '#e8fff0'], { n: 7, speed: 3, up: 1, g: 1, life: .6, size: .22 }); ctx.floatText?.(0, 2 + slotY(S[17]), slotZ(S[17]), 'CHOO!', '#9ff0c0'); } }
        // bumping into the wrong junk explains why it stays put
        if (next >= 0 && t - told > 2.5 && carrying(party[0]) === undefined) {
          const p = party[0];
          ITEMS_AT.forEach(([x, y, z], i) => { if (S[4 + i] === 0 && t - told > 2.5 && !fits(i, next) && dist(p.x, p.z, x, z) < 1.35 && Math.abs(p.y - y) < 1) { told = t; ctx.floatText?.(x, y + 2, z, heavyItem(i) ? 'TOO HEAVY FOR NEXT' : 'TOO LIGHT FOR NEXT', '#ffb0a0'); tone(240, 160, .15, 'square', .06); } });
        }
        // the test load
        if (S[14]) {
          const u = clamp((t - S[14] - .8) / 4.6, 0, 1);
          const sz = lerp(6, -19, u); snail.position.set(0, (bridgeY(sz - .9) + bridgeY(sz + .9)) / 2, sz); snail.visible = u > 0 && u < 1;
          if (u > 0 && u < 1 && Math.random() < dt * 8) { emit(a_(), snail.position.y - .2, snail.position.z + 1, '#d8c490', { n: 3, speed: 2, up: 0, g: 8 }); tone(70 + Math.random() * 30, 50, .2, 'sawtooth', .06); }
          if (!prev[14]) { ctx.callout?.('TEST LOAD!'); ctx.say?.('Scrapjaw Sal', 'Looks finished. Old Gertrude the snail will be the judge of that.', '#ffc85a'); [392, 494, 587].forEach((f, q) => note(f, .3, q * .15)); }
          if (t - S[14] > 5.5 && !ride && S[0] === 1) { ride = -1; ctx.callout?.('NOW CROSS IT!'); }
        }
        if (won) { for (let i = 0; i < 5; i++) confetti((i - 2) * 2, 3, -18, 34); ctx.say?.('Scrapjaw Sal', 'Well bang my gong. A bridge. I shall charge a toll immediately.', '#ffc85a'); }
      },
      hud: () => {
        if (S[14]) return ctx.time() - S[14] < 5.5 ? 'Testing the bridge...' : 'Cross to the far gate!';
        const k = nextSlot(), c = carrying(me()), want = heavySlot(k) ? 'HEAVY' : 'LIGHT';
        if (otters) return c === undefined ? 'Otters below: any junk will do!' : `Take the ${ITEM_NAMES[c]} to the bridge`;
        return c === undefined ? `Next slot wants ${want} junk` : fits(c, k) ? `Take the ${ITEM_NAMES[c]} to the bridge` : `The ${ITEM_NAMES[c]} is ${heavyItem(c) ? 'too heavy' : 'too light'}: needs ${want}`;
      },
      target: () => {
        if (S[14]) return { x: 0, y: 0, z: -16 };
        const p = me(), k = nextSlot(), c = carrying(p);
        if (c !== undefined) return { x: 0, y: k ? slotY(k - 1) : 0, z: MOUTH - k * SLOT_D + .6 };
        let best = null, d = 1e9;
        ITEMS_AT.forEach(([x, y, z], i) => { if (S[4 + i] === 0 && fits(i, k)) { const q = dist(p.x, p.z, x, z); if (q < d) { d = q; best = { x, y, z }; } } });
        return best;
      },
      camera: () => ({ dist: portrait() ? 16 : 12.5, pitch: .86, yaw: 0 })
    };
    const a_ = () => (Math.random() - .5) * 3.4;
    return mission(m);
  }

  /* ================= 9. chicken court ================= */
  const TILES_AT = [[-5.2, 1.4], [-1.9, 3.4], [1.9, 3.4], [5.2, 1.4]];
  // how high each proof tile stands; the raised ones are climbed from the south in .4 steps
  const TILE_H = [1.2, 0, .8, 1.6];
  const courtFloor = () => {
    const flat = (x0, x1, z0, z1) => ({ k: 'deck', x: (x0 + x1) / 2, y: 0, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, thick: 1 });
    const rise = (x0, x1, z0, z1, h) => ({ k: 'block', x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y0: -7, y1: h, top: true });
    const out = [flat(-8.5, 8.5, -7, .1), flat(-8.5, -6.5, .1, 7), flat(-3.9, .6, .1, 7), flat(3.2, 3.9, .1, 7), flat(6.5, 8.5, .1, 7)];
    const column = (x0, x1, a, b, h) => {
      if (a > .15) out.push(flat(x0, x1, .1, a));
      out.push(rise(x0, x1, a, b, h));
      for (let y = h - .4, z = b; y > .1; y -= .4, z += .7) out.push(rise(x0, x1, z, z + .7, +y.toFixed(1)));
      out.push(flat(x0, x1, b + Math.round(h / .4 - 1) * .7, 7));
    };
    column(-6.5, -3.9, .1, 2.7, 1.2); column(.6, 3.2, 2.1, 4.7, .8); column(3.9, 6.5, .1, 2.7, 1.6);
    return out;
  };
  const EVIDENCE = ['CLEAN BOOTS', 'NAP CLOCK', 'BIG CHEESE', 'CRAYON'];
  const PROOF = ['Our boots are spotless!', 'We were asleep all day!', 'We had just eaten a whole cheese!', 'We can only draw, not write!'];
  const CLAIMS = [
    ['I saw muddy goblin footprints right up to the nest!', 'I heard goblin boots stomping about at midnight!'],
    ['They were lurking by my coop at noon precisely!', 'That goblin was up and about all afternoon!'],
    ['They were starving! A hungry goblin eats any egg!', 'I watched one lick its lips and stare at my egg!'],
    ['They left a ransom note in perfect curly writing!', 'A goblin signed this confession. Look at the loops!']
  ];
  function courtStage() {
    return {
      name: 'The Court of Cluck', line: 'You are charged with one (1) missing golden egg',
      theme: { sky: ['#2e1c10', '#e0a862'], fog: [42, 110], sun: '#ffdc9a', light: [1, .86, .64], air: ['#ffe9b0', '#ffffff'], abyss: { type: 'dark', colors: ['#160c06', '#2e1c0e', '#ffd27a'] } },
      floorY: -5,
      palette: { top: '#a8703c', side: '#7a4a28', under: '#4a2c18', trim: '#e8c078', pattern: 'wood' },
      pieces: [
        ...courtFloor(),
        { k: 'block', x: -6.4, z: -4.6, w: 2.4, d: 2.2, y0: -.2, y1: 1.1, hide: true },
        ...TILES_AT.map(([x, z], k) => ({ k: 'block', x, z: z - 1.55, w: .9, d: .8, y0: TILE_H[k] - .2, y1: TILE_H[k] + 1, hide: true }))
      ],
      start: [0, 0, 5], checkpoints: [[0, 0, 5]], marks: { bench: [0, 0, -8.5], stand: [-6.4, 0, -4.6] },
      art(a) {
        for (let i = 0; i < 12; i++) a.box(-7.7 + i * 1.4, .002, 0, 1.37, .012, 13.7, i % 2 ? '#a26a38' : '#ae7640', 'wood');
        a.box(0, .012, -1.6, 2.8, .012, 10.4, '#a8283a', 'cloth'); for (const s of [-1, 1]) a.box(s * 1.5, .016, -1.6, .2, .012, 10.4, '#ffd23d', 'cloth');
        // evidence tiles with their exhibits
        TILES_AT.forEach(([x, z], k) => {
          const col = ['#5a8ac8', '#8a6ac0', '#d8a030', '#4aa870'][k], h = TILE_H[k];
          a.box(x, h + .02, z, 2.3, .012, 2.3, '#f4e4bc', 'cloth'); a.box(x, h + .028, z, 1.98, .012, 1.98, col, 'cloth'); a.box(x, h + .034, z, 1.3, .008, 1.3, '#f4e4bc', 'cloth', 0, .785, 0); a.box(x, h + .04, z, 1.02, .008, 1.02, col, 'cloth', 0, .785, 0);
          const pz = z - 1.55;
          a.box(x, h + .42, pz, .86, .84, .76, '#6a4224', 'wood'); a.box(x, h + .9, pz, 1.04, .14, .94, col, 'cloth');
          if (k === 0) for (const e of [-.22, .22]) { a.box(x + e, h + 1.3, pz - .06, .32, .66, .36, '#4a7ad8', 'cloth'); a.box(x + e, h + 1.1, pz + .2, .34, .28, .34, '#4a7ad8', 'cloth'); a.box(x + e, h + .99, pz + .08, .38, .07, .66, '#2a1c14'); a.glow(x + e - .08, h + 1.5, pz + .13, .08, .16, .02, '#ffffff'); }
          if (k === 1) { a.box(x, h + 1.5, pz, .86, .86, .28, '#e8b830', 'metal', 0, 0, .785); a.box(x, h + 1.5, pz, .86, .86, .27, '#e8b830', 'metal'); a.glow(x, h + 1.5, pz + .16, .66, .66, .02, '#fff8e8'); a.box(x, h + 1.66, pz + .18, .07, .34, .02, '#1a1020'); a.box(x + .1, h + 1.46, pz + .18, .26, .07, .02, '#1a1020'); for (const e of [-1, 1]) a.box(x + e * .42, h + 2, pz, .26, .26, .2, '#c8404a', 'metal', 0, 0, .785); }
          if (k === 2) { a.box(x, h + 1.22, pz, .88, .46, .6, '#ffc83d', 'plain'); a.box(x - .16, h + 1.56, pz, .52, .3, .58, '#ffd860', 'plain'); for (const [dx, dy] of [[-.2, 1.16], [.22, 1.3], [-.1, 1.56]]) a.box(x + dx, h + dy, pz + .31, .18, .18, .03, '#c88a18', 'plain', 0, 0, .785); }
          if (k === 3) { a.box(x, h + 1.45, pz, .26, .9, .26, '#e8403a', 'plain', 0, 0, .6); a.box(x - .3, h + 1.88, pz, .2, .24, .2, '#f4d8b0', 'wood', 0, 0, .6); a.box(x - .37, h + 1.98, pz, .09, .1, .09, '#e8403a', 'plain', 0, 0, .6); a.box(x, h + 1, pz + .1, .84, .02, .6, '#fff8e8', 'cloth'); for (let i = 0; i < 4; i++) a.box(x - .22 + i * .15, h + 1.02, pz + .12 + (i % 2) * .1, .2, .012, .05, '#e8403a', 'plain', 0, i % 2 ? .8 : -.8, 0); }
        });
        // the witness stand
        a.box(-6.4, .45, -4.6, 2.3, .9, 2.1, '#6a4224', 'wood'); a.box(-6.4, .98, -4.6, 2.5, .2, 2.3, '#e8c078', 'wood'); for (let i = -1; i <= 1; i++) a.box(-6.4 + i * .7, .45, -3.53, .44, .6, .05, '#8a5a30', 'wood');
        // the judge's bench, the barn wall and its windows
        a.box(0, -3.6, -9.7, 27, 6.6, 5.3, '#5a3420', 'wood');
        a.box(0, -1, -8.6, 9, 4, 2.6, '#6a4224', 'wood'); a.box(0, 1.14, -8.6, 9.6, .3, 3, '#e8c078', 'wood'); for (let i = -3; i <= 3; i++) a.box(i * 1.25, -.1, -7.27, .9, 1.8, .06, '#8a5a30', 'wood'); a.box(0, .5, -7.22, 1.1, 1.1, .06, '#ffd23d', 'metal', 0, 0, .785); a.box(0, .5, -7.17, .5, .66, .05, '#fff2c8', 'bone');
        for (let i = 0; i < 17; i++) a.box(-16 + i * 2, 2 + (i % 2) * .06, -12.6, 1.95, 14, .6, i % 3 ? '#7a3428' : '#8a3c2c', 'wood');
        for (let k = 0; k < 5; k++) a.box(0, 9.4 + k * 1.2, -12.7, 30 - k * 6.4, 1.2, .8, '#5a2a20', 'roof');
        for (const s of [-1, 1]) {
          a.glow(s * 7.4, 6, -12.26, 3.2, 3.6, .08, '#ffdc90'); a.box(s * 7.4, 6, -12.15, .26, 3.8, .12, '#f4ead0', 'wood'); a.box(s * 7.4, 6, -12.15, 3.4, .26, .12, '#f4ead0', 'wood'); for (const e of [-1, 1]) { a.box(s * 7.4 + e * 1.75, 6, -12.15, .3, 4.1, .18, '#f4ead0', 'wood'); a.box(s * 7.4, 6 + e * 1.95, -12.15, 3.8, .3, .18, '#f4ead0', 'wood'); }
          for (let i = 0; i < 8; i++) a.glow(s * (7.4 - i * .32), 4.2 - i * .5, -12 + i * .5, .08, .08, .08, '#fff2c8');
          a.box(s * 13.4, 3, -8, .9, 16, .9, '#5a3420', 'wood'); a.box(s * 13.4, 3, 7.4, .9, 16, .9, '#5a3420', 'wood'); a.box(s * 13.4, 10.6, -.3, .7, .7, 16.4, '#5a3420', 'wood');
          lanternPole(a, s * 9.6, -5, 7.4, 6.4);
        }
        bunting(a, [-13.4, 9.6, -8], [13.4, 9.6, -8], 30, ['#ffd23d', '#fff8e8', '#c8404a']);
        // hay bales stacked down the west side, the jury's box down the east
        for (const [x, y, z] of [[-11, -2.6, -4], [-11.2, -2.6, -1.4], [-10.9, -.9, -2.8], [-11.1, -2.6, 2.2], [-11, -.9, 3], [-11.3, .8, 2.6], [-11, -2.6, 5]]) { a.box(x, y, z, 2.2, 1.7, 2.5, '#d8b450', 'fur', 0, a.rr(-.1, .1), 0); for (const e of [-.7, .7]) a.box(x, y, z + e, 2.26, 1.76, .12, '#8a6428', 'cloth'); }
        a.box(-11.4, -4.6, .5, 4, 2.6, 12, '#4a2c18', 'wood');
        a.box(10.4, -2.4, -1.2, 3.4, 4.4, 8.4, '#5a3420', 'wood'); a.box(10.4, -.1, -1.2, 3.6, .2, 8.6, '#e8c078', 'wood'); a.box(11.9, .9, -1.2, .4, 1.8, 8.4, '#6a4224', 'wood'); for (let i = -3; i <= 3; i++) a.box(8.76, .4, -1.2 + i * 1.3, .14, .8, .14, '#e8c078', 'wood'); a.box(8.76, .82, -1.2, .24, .14, 8.6, '#e8c078', 'wood');
        for (let i = 0; i < 6; i++) a.sparkle(-9 + i * 3.6, 4, -8 + (i % 3) * 3, 2, ['#fff2c8', '#ffe9b0'], .5, -.2);
      }
    };
  }

  function court(params, stage, R) {
    // [4] round [5] since [6] scales -3..6 [7] verdicts [8] last verdict [9] joker spent [10] 1 while the gavel falls
    const S = new Array(12).fill(0);      // [11] good proofs shown all trial
    const notes = has('thimble_notes'), joker = has('joker_card'), extra = new THREE.Group();
    const cases = []; let lastE = -1;
    for (let i = 0; i < 40; i++) { let e = R() * 4 | 0; if (e === lastE) e = (e + 1 + (R() * 3 | 0)) % 4; lastE = e; cases.push({ e, v: R() * 2 | 0, mood: R() < .5 ? 3 : 4 }); }
    const now = () => cases[S[4] % 40];
    const TALK = 2.6, WIN = 6;
    const actFor = () => (ctx.party().length < 2 ? 10 : 8.5) + (S[2] >= 2 ? 5 : 0);
    const hinted = t => notes || S[2] >= 2 || t - S[5] > TALK + 4.5;
    const onTile = (p, e) => dist(p.x, p.z, TILES_AT[e][0], TILES_AT[e][1]) < 1.45;

    function chicken(body, big) {
      return model((b, l) => {
        for (const e of [-1, 1]) { b.box(e * .18, .14, 0, .08, .3, .08, '#e8a830'); b.box(e * .18, .02, .08, .22, .05, .3, '#e8a830'); b.box(e * .42, .66, -.04, .12, .46, .66, body, 'fur', 0, 0, e * .12); }
        b.box(0, .62, -.04, .76, .66, .86, body, 'fur'); b.box(0, .9, -.54, .5, .5, .24, body, 'fur', -.5, 0, 0); b.box(0, 1.08, -.62, .34, .46, .16, body, 'fur', -.8, 0, 0);
        b.box(0, 1.14, .3, .46, .56, .44, body, 'fur'); b.box(0, 1.1, .6, .2, .14, .2, '#ffb02e'); b.box(0, .92, .55, .14, .24, .1, '#d8303a');
        for (const e of [-1, 1]) { l.box(e * .15, 1.24, .53, .11, .11, .02, '#fffbe0'); b.box(e * .14, 1.235, .545, .05, .06, .02, '#101010'); }
        for (let i = 0; i < 3; i++) b.box(0, 1.5 + (i === 1 ? .06 : 0), .42 - i * .16, .1, big ? .34 : .18, .14, '#e8303a');
      });
    }
    const jurors = Array.from({ length: 6 }, (_, i) => { const g = chicken(['#f4f0e8', '#d8a060', '#f4f0e8', '#8a5a4a', '#e8d8b0', '#6a6a78'][i]); const x = 9.6 + (i % 2) * 1.5, z = -4.2 + i * 1.25; g.position.set(x, i % 2 ? .3 : 0, z); g.rotation.y = -Math.PI / 2 + (i - 2.5) * .08; g.scale.setScalar(1.05); extra.add(g); return { g, y: i % 2 ? .3 : 0, ry: g.rotation.y }; });
    const witness = chicken('#f8e8c8'); part(witness, 0, 1.6, .2, b => { b.box(0, 0, 0, .56, .08, .56, '#c86ab0', 'cloth'); b.box(0, .14, 0, .3, .24, .3, '#c86ab0', 'cloth'); b.box(.16, .3, 0, .16, .16, .16, '#8aff8a', 'leaf'); }); witness.scale.setScalar(1.15); extra.add(witness); witness.position.set(9.6, 0, -5.6);
    const judge = chicken('#f4f4fa', true); judge.position.set(0, 1.3, -8.7); judge.scale.setScalar(2.5); extra.add(judge);
    part(judge, 0, 1.35, .26, b => { for (const e of [-1, 1]) for (let k = 0; k < 4; k++) b.box(e * (.3 + (k % 2) * .03), .12 - k * .22, .04, .2, .2, .34, '#e8e4f0', 'snow', 0, 0, e * .12); b.box(0, .24, -.12, .6, .2, .3, '#e8e4f0', 'snow'); });
    part(judge, 0, .66, .42, b => { b.box(0, 0, 0, .6, .5, .08, '#241a30', 'cloth'); b.box(-.08, .14, .06, .12, .34, .02, '#ffffff', 'cloth', 0, 0, .25); b.box(.08, .14, .06, .12, .34, .02, '#ffffff', 'cloth', 0, 0, -.25); });
    const gavel = part(judge, .62, .66, .3, b => { b.box(0, 0, .2, .12, .14, .5, '#f4f4fa', 'fur'); b.box(0, .2, .46, .07, .56, .07, '#6a4224', 'wood'); b.box(0, .5, .46, .26, .26, .46, '#8a5a30', 'wood'); b.box(0, .5, .46, .29, .29, .1, '#ffd23d', 'metal'); });
    // the mood board
    const board = part(extra, -5.3, 3.6, -8.4, b => { b.box(0, 0, 0, 5.4, 3.8, .24, '#6a4224', 'wood'); b.box(0, 0, .14, 4.8, 3.2, .04, '#2a1c2e', 'cloth'); for (const e of [-1, 1]) { b.box(e * 2.2, 2.6, 0, .12, 1.6, .12, '#5a5870', 'metal'); b.box(e * 2.7, -1.9, .05, .5, .5, .3, '#ffd23d', 'metal', 0, 0, .785); } });
    const haha = part(board, 0, .25, .2, (b, l) => { l.box(0, 0, 0, 2.2, 2.2, .06, '#ffd23d'); for (const q of [-1, 1]) l.box(0, q * 1.14, -.005 * q, 1.5, .24, .05, '#ffd23d'); for (const e of [-1, 1]) { l.box(e * .5, .46, .06, .44, .12, .03, '#2a1408', 'plain', 0, 0, e * .5); l.box(e * .5, .34, .06, .44, .12, .03, '#2a1408', 'plain', 0, 0, -e * .5); } l.box(0, -.42, .06, 1.34, .74, .03, '#5a1420'); l.box(0, -.14, .085, 1.34, .18, .02, '#ffffff'); l.box(0, -.64, .085, .66, .22, .02, '#ff6a7a'); });
    const grr = part(board, 0, .25, .2, (b, l) => { l.box(0, 0, 0, 2.2, 2.2, .06, '#ff5a3a'); for (const q of [-1, 1]) l.box(0, q * 1.14, -.005 * q, 1.5, .24, .05, '#ff5a3a'); for (const e of [-1, 1]) { l.box(e * .48, .52, .07, .68, .2, .03, '#2a0808', 'plain', 0, 0, e * .5); l.box(e * .44, .22, .06, .3, .3, .03, '#2a0808'); } l.box(0, -.52, .06, 1.3, .5, .03, '#2a0808'); for (let i = -2; i <= 2; i++) l.box(i * .26, -.36 - (i % 2 ? .3 : 0), .085, .18, .18, .02, '#ffffff', 'plain', 0, 0, .785); });
    board.scale.setScalar(.86);
    const moodPips = Array.from({ length: WIN }, (_, i) => [part(board, -2 + i * .8, -1.34, .22, b => b.box(0, 0, 0, .3, .3, .06, '#4a3a4e', 'plain', 0, 0, .785)), part(board, -2 + i * .8, -1.34, .25, (b, l) => l.box(0, 0, 0, .44, .44, .06, '#5affa0', 'plain', 0, 0, .785))]);
    const badPips = [0, 1, 2].map(i => part(board, -2.05, .8 - i * .6, .25, (b, l) => { l.box(0, 0, 0, .44, .1, .04, '#ff4a5a', 'plain', 0, 0, .785); l.box(0, 0, .01, .44, .1, .04, '#ff4a5a', 'plain', 0, 0, -.785); }));
    // the scales of justice: our egg of innocence against the hens
    const scales = part(extra, 6.6, 0, -7.6, b => { b.box(0, .2, 0, 1.3, .4, 1, '#8a6a30', 'metal'); b.box(0, 1.9, 0, .22, 3.2, .22, '#d8a830', 'metal'); b.box(0, 3.62, 0, .4, .4, .4, '#ffd23d', 'metal', .6, .785, .6); });
    const beam = part(scales, 0, 3.4, 0, b => b.box(0, 0, 0, 3.4, .14, .14, '#ffd23d', 'metal'));
    const pans = [-1, 1].map(e => part(scales, e * 1.6, 3.4, 0, (b, l) => { for (const q of [-1, 1]) b.box(q * .3, -.55, 0, .05, 1.15, .05, '#c8a040', 'metal', 0, 0, -q * .5); b.box(0, -1.1, 0, 1.3, .12, .9, '#d8a830', 'metal'); if (e < 0) { b.box(0, -.78, 0, .44, .56, .44, '#ffd860', 'bone', 0, .785, 0); l.box(-.1, -.66, .33, .12, .16, .02, '#ffffff'); } else { b.box(0, -.84, 0, .7, .44, .5, '#f4f0e8', 'fur'); b.box(.2, -.52, .2, .3, .3, .3, '#f4f0e8', 'fur'); b.box(.2, -.34, .2, .08, .14, .2, '#e8303a'); } }));
    const marks = TILES_AT.map(([x, z], k) => { const on = ringMesh(1.42, '#fff2a8', 26, .14, .7), yes = ringMesh(1.62, '#5affa0', 30, .16, .55); on.position.set(x, TILE_H[k] + .07, z); yes.position.set(x, TILE_H[k] + .078, z); extra.add(on, yes); return { on, yes }; });
    const arrow = part(extra, 0, 2.9, 0, (b, l) => { l.box(0, .2, 0, .3, .8, .2, '#5affa0'); l.box(.26, -.28, 0, .24, .7, .2, '#5affa0', 'plain', 0, 0, .75); l.box(-.26, -.28, 0, .24, .7, .2, '#5affa0', 'plain', 0, 0, -.75); });
    let bang = 0, spoke = -1, labelAt = 0;

    function rule(t, ok) {
      if (ok < 0 && joker && !S[9]) { S[9] = 1; S[8] = 2; }
      else { if (ok > 0 || S[2] < 2) S[6] += ok; S[8] = ok; if (ok > 0) S[11]++; }
      S[7]++; S[10] = 1; S[5] = t;
    }
    const m = {
      title: 'CHICKEN COURT', color: '#ffd23d', S, how: 'Stand on the proof, and HA-HA or GRRR like the mood board!', short: 'Stand on proof + copy the face',
      winText: 'NOT GUILTY!', failText: 'GUILTY! RETRIAL!', easier: 'Hints at once, more time, and blunders cost nothing',
      itemLine: [notes && 'Thimble Notes point to the right proof', joker && 'The Joker Card forgives one blunder'].filter(Boolean).join('. ') || null,
      begin(t) { S[4] = 0; S[5] = t; },
      host(dt, t, party) {
        if (S[10]) {
          if (t - S[5] < 2.6) return;
          if (S[6] >= (S[2] >= 2 ? 4 : WIN) || (S[7] >= 12 && S[11] >= 4)) return m.win();   // twelve verdicts with four good proofs: the jury wants supper
          if (S[6] <= -3) { m.fail(); S[6] = 0; }
          S[4]++; S[5] = t; S[10] = 0; return;
        }
        const age = t - S[5];
        if (age < TALK) return;
        const c = now(), live = living(party), stood = live.some(p => onTile(p, c.e));
        if (stood && live.some(p => p.emote === c.mood)) rule(t, 1);
        else if (age > TALK + .5 && live.some(p => p.emote === 7 - c.mood)) rule(t, -1);
        else if (age > TALK + actFor()) rule(t, -1);
      },
      draw(dt, t, party, prev, won) {
        if (!extra.parent) { m.root.add(extra); ctx.say?.('Judge Cockerel', 'ORDER! The goblins stand accused of pinching the Golden Egg!', '#ffd23d'); }
        const run = S[0] === 1, c = now(), age = t - S[5], acting = run && !S[10] && age >= TALK;
        if (run && !S[10] && spoke !== S[4]) { spoke = S[4]; ctx.say?.(['Hen Gertie', 'Hen Mavis', 'Hen Poppy', 'Old Biddy'][S[4] % 4], CLAIMS[c.e][c.v], '#ffb0d0'); tone(700, 1100, .1, 'square', .06); tone(900, 700, .14, 'square', .06, .12); }
        // the witness trots to the stand
        const goal = run && !S[10] ? [-6.4, 1.06, -4.6] : run ? [-6.4, 1.06, -4.6] : [9.6, 0, -5.6];
        const k = Math.min(1, dt * 3), d = Math.hypot(goal[0] - witness.position.x, goal[2] - witness.position.z);
        witness.position.x += (goal[0] - witness.position.x) * k; witness.position.z += (goal[2] - witness.position.z) * k;
        witness.position.y += (goal[1] + Math.min(1, d) * .8 + (d > .3 ? Math.abs(Math.sin(t * 12)) * .25 : 0) - witness.position.y) * Math.min(1, dt * 8);
        witness.rotation.y = d > .4 ? -Math.PI / 2 : .7 + Math.sin(t * 2) * .2; witness.rotation.x = run && !S[10] && age < TALK ? Math.abs(Math.sin(t * 9)) * .16 : 0;
        // the mood, the tiles and the hint
        haha.visible = run && c.mood === 3 && (S[10] > 0 || age > 1.2); grr.visible = run && c.mood === 4 && (S[10] > 0 || age > 1.2);
        haha.scale.setScalar(acting ? 1 + Math.sin(t * 7) * .05 : .85); grr.scale.setScalar(acting ? 1 + Math.sin(t * 16) * .04 : .85); grr.position.x = acting ? Math.sin(t * 37) * .04 : 0;
        marks.forEach((v, i) => {
          v.on.visible = run && party.some(p => onTile(p, i)); v.on.rotation.y = t;
          v.yes.visible = run && i === c.e && (S[10] ? true : acting && hinted(t)); v.yes.rotation.y = -t * 1.4; v.yes.scale.setScalar(1 + Math.sin(t * 6) * .04);
        });
        arrow.visible = run && acting && hinted(t); if (arrow.visible) { arrow.position.set(TILES_AT[c.e][0], TILE_H[c.e] + 3.3 + Math.sin(t * 4) * .2, TILES_AT[c.e][1]); arrow.rotation.y = t * 2; }
        if (run && t - labelAt > 1.6) { labelAt = t; const p = party[0]; TILES_AT.forEach(([x, z], i) => { if (dist(p.x, p.z, x, z) < 1.45) ctx.floatText?.(x, TILE_H[i] + 2.6, z, EVIDENCE[i], '#fff2a8'); }); }
        // verdicts
        if (S[7] > prev[7]) {
          bang = 1;
          const v = S[8], e = cases[prev[4] % 40].e;
          if (v === 1) { ctx.callout?.('THE JURY BUYS IT!'); [523, 784, 1047].forEach((f, i) => note(f, .2, i * .1, 'square', .08)); confetti(TILES_AT[e][0], TILE_H[e] + 1.5, TILES_AT[e][1], 26); ctx.say?.('Judge Cockerel', PROOF[e] + ' Hmm. A fine point.', '#ffd23d'); }
          else if (v === 2) { ctx.callout?.('THE JOKER SAVES YOU!'); note(880, .3, 0, 'sawtooth', .07); confetti(0, 3, -4, 30); }
          else { ctx.callout?.('CLUCKS OF OUTRAGE!'); oops(); ctx.shake?.(.3); for (let i = 0; i < 6; i++) emit(10, 1.6, -4.2 + i * 1.25, ['#ffffff', '#f4f0e8'], { n: 6, speed: 3, up: 2, g: 3, life: 1.4, size: .14 }); }
        }
        if (bang > 0) { bang -= dt * 1.4; if (bang < .72 && bang + dt * 1.4 >= .72) { tone(160, 70, .12, 'square', .2); ctx.shake?.(.2); emit(1.6, 3, -7.6, '#e8c078', { n: 10, speed: 4 }); } }
        gavel.rotation.x = bang > 0 ? (bang > .72 ? -1.5 : .5) : Math.sin(t * 1.3) * .06 - .1;
        judge.rotation.y = Math.sin(t * .8) * .16; judge.position.y = 1.3 + Math.sin(t * 2.2) * .04 + (bang > .6 ? .2 : 0);
        jurors.forEach((j, i) => {
          const glad = S[10] && S[8] > 0, mad = S[10] && S[8] < 0;
          j.g.position.y = j.y + (glad || S[0] === 2 ? Math.abs(Math.sin(t * 9 + i)) * .5 : 0);
          j.g.rotation.y = j.ry + (mad ? 2.6 : 0);
          j.g.rotation.x = !S[10] && Math.sin(t * 2.3 + i * 1.9) > .86 ? .55 : 0;                 // pecking
        });
        moodPips.forEach(([off, on], i) => { on.visible = i < S[6]; off.visible = i >= S[6]; });
        badPips.forEach((g, i) => g.visible = i < -S[6]);
        const tilt = clamp(S[6] / WIN, -.7, 1) * .34; beam.rotation.z += (tilt - beam.rotation.z) * Math.min(1, dt * 4);
        pans.forEach((g, i) => { const e = i ? 1 : -1; g.position.set(e * 1.6 * Math.cos(beam.rotation.z), 3.4 + e * 1.6 * Math.sin(beam.rotation.z), 0); });
        if (won) { for (let i = 0; i < 6; i++) confetti(-7 + i * 2.8, 3, -3 + (i % 2) * 4, 34); ctx.say?.('Judge Cockerel', 'NOT GUILTY! ...Oh. The egg was under my wig. Case dismissed!', '#ffd23d'); }
      },
      hud: (t) => {
        if (S[10]) return S[8] > 0 ? 'The jury nods' : 'The jury clucks';
        if (t - S[5] < TALK) return 'Listen to the witness...';
        const c = now(), left = Math.ceil(Math.max(0, TALK + actFor() - (t - S[5])));
        return `${left}s · ${c.mood === 3 ? 'HA-HA' : 'GRRR'} on ${hinted(t) ? EVIDENCE[c.e] : 'the right proof'} (${Math.max(0, S[6])}/${WIN})`;
      },
      target: (t) => !S[10] && t - S[5] >= TALK && hinted(t) ? { x: TILES_AT[now().e][0], y: TILE_H[now().e], z: TILES_AT[now().e][1] } : null,
      camera: () => view(15, .66, -.6, -4.4, .58, 2, 1.6)
    };
    return mission(m);
  }

  const def = (name, hint, items, seconds, stage, make) => ({ name, hint, items, seconds, stage, make });
  return {
    ogre_volley: def('Ogre Volleyball', 'Bonk the glowing ball back. First to 5!', ['galoshes'], 100, volleyStage, volley),
    troll_curling: def('Troll Curling', 'Bonk your stone, then run ahead to sweep', ['great_paddle'], 120, curlStage, curling),
    worm_tug: def('Tug of Worm', 'Bonk on gold drum beats, never on purple', ['otter_conch'], 90, wormStage, worm),
    living_board: def('The Living Board', 'Two of your pieces beside hers. Avoid red', ['thimble_notes', 'loaded_die'], 100, boardStage, board),
    giant_hide_seek: def('Giant Hide and Seek', 'Freeze by the tokens when he looks', ['moth_cloak', 'joker_card'], 70, hideStage, hide),
    goblin_pinball: def('Goblin Pinball', 'Work the flippers: hit every gem twice', ['loaded_die'], 100, pinStage, pinball),
    frog_choir: def('The Frog Choir', 'Bonk in time as the ring closes', ['pocket_cloud'], 90, choirStage, choir),
    junk_bridge: def('The Junk Bridge', 'Heavy on gold slots, light on blue', ['otter_conch'], 80, junkStage, junk),
    chicken_court: def('Chicken Court', 'Stand on proof and copy the mood face', ['thimble_notes', 'joker_card'], 90, courtStage, court),
  };
}
