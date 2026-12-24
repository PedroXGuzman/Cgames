// Events C: chases, races and escapes. Nine one-off set pieces, each its own layered stage.
// State: S[0] 0 waiting 1 running 2 done, S[1] "go" time, S[2] fails, S[3] finale start (0 = not yet).
// The host runs the rules and writes S; every device draws from S and judges only its own goblin.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * clamp(k, 0, 1);
const hyp = Math.hypot;
const hash = p => { let h = 0; for (const c of String(p)) h = (h * 31 + c.charCodeAt(0)) % 999983; return h + 1; };
const num = (v, d = 0) => Number.isFinite(v) ? v : d;

// a polyline [[x, y, z]] measured by its length
function along(pts) {
  const seg = [];
  let len = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[2] - a[2], L = hyp(dx, dz);
    seg.push({ a, b, L, s: len, dx: dx / L, dz: dz / L }); len += L;
  }
  const at = s => {
    const c = clamp(s, 0, len);
    let g = seg[0];
    for (const q of seg) if (c >= q.s) g = q;
    const u = (c - g.s) / g.L;
    return { x: lerp(g.a[0], g.b[0], u), y: lerp(g.a[1], g.b[1], u), z: lerp(g.a[2], g.b[2], u), dx: g.dx, dz: g.dz };
  };
  const near = (x, y, z) => {
    let best = 1e9, s = 0, i = 0;
    seg.forEach((g, n) => {
      const u = clamp(((x - g.a[0]) * g.dx + (z - g.a[2]) * g.dz) / g.L, 0, 1);
      const d = hyp(x - lerp(g.a[0], g.b[0], u), z - lerp(g.a[2], g.b[2], u), (y - lerp(g.a[1], g.b[1], u)) * 1.5);
      if (d < best) { best = d; s = g.s + u * g.L; i = n; }
    });
    return { s, d: best, i };
  };
  return { len, at, near, seg };
}

/* ================= scenery helpers for stage art (the art context `a`) ================= */
// gabled cottage; (x, y, z) is the middle of its floor
function chalet(a, x, y, z, w, wall, roof, lit = '#ffd27a') {
  const h = w * .62, d = w * .82;
  a.box(x, y + h / 2, z, w, h, d, wall, 'plain');
  a.box(x, y + .12, z, w + .14, .26, d + .14, '#6a5a50', 'stone');
  for (const e of [-1, 1]) a.box(x + e * w * .5, y + h / 2, z + d * .5, w * .09, h, w * .09, '#5a3a28', 'wood');
  a.box(x, y + h + w * .1, z, w * .72, w * .2, d, wall);
  a.box(x, y + h + w * .27, z, w * .36, w * .16, d - .02, wall);
  for (const e of [-1, 1]) a.box(x + e * w * .27, y + h + w * .22, z, w * .72, w * .14, d + w * .22, roof, 'roof', 0, 0, -e * .62);
  a.box(x, y + h + w * .47, z, w * .14, w * .12, d + w * .24, roof, 'roof');
  a.box(x + w * .28, y + h + w * .42, z - d * .2, w * .14, w * .34, w * .14, '#8a6a5a', 'brick');
  a.glow(x - w * .2, y + h * .56, z + d * .5 + .03, w * .2, w * .2, .05, lit);
  a.glow(x + w * .5 + .03, y + h * .56, z, .05, w * .2, w * .2, lit);
  a.box(x + w * .2, y + h * .36, z + d * .5 + .03, w * .2, h * .72, .07, '#5a3420', 'wood');
  a.box(x - w * .2, y + h * .42, z + d * .5 + .06, w * .28, w * .07, .1, roof);
}
function pine(a, x, y, z, s, leaf = '#2f6a48', snow = null) {
  a.box(x, y + s * .35, z, s * .22, s * .7, s * .22, '#5a3a28', 'bark');
  for (let i = 0; i < 4; i++) {
    const w = s * (1.15 - i * .24);
    a.box(x, y + s * (.7 + i * .42), z, w, s * .3, w, leaf, 'leaf', 0, i * .6);
    a.box(x, y + s * (.89 + i * .42), z, w * .66, s * .16, w * .66, snow ?? leaf, snow ? 'snow' : 'leaf', 0, i * .6 + .4);
  }
}
function tree(a, x, y, z, s, leaf = '#5a9a4a', trunk = '#6a4428') {
  a.box(x, y + s * .6, z, s * .3, s * 1.2, s * .3, trunk, 'bark');
  for (const [ox, oy, oz, w] of [[0, 1.55, 0, 1.3], [-.55, 1.3, .25, .8], [.55, 1.38, -.2, .85], [.1, 2.15, .1, .75]]) a.box(x + ox * s, y + oy * s, z + oz * s, w * s, w * s * .72, w * s, leaf, 'leaf', 0, ox + oz);
}
// a distant mountain range in stepped blocks
function mountains(a, cz, y, rad, colors, cap) {
  for (let i = 0; i < 22; i++) {
    const t = i / 22 * TAU + .13, x = Math.sin(t) * rad, z = cz + Math.cos(t) * rad, h = a.rr(12, 30), w = a.rr(16, 28), c = colors[i % colors.length];
    for (let k = 0; k < 5; k++) {
      const s = 1 - k * .19;
      a.far(x + a.rr(-1, 1), y + h * k / 5 + h / 10, z, w * s, h / 5 + .1, w * s * .7, c, 'stone', 0, -t);
    }
    if (cap) a.far(x, y + h + h * .06, z, w * .14, h * .14, w * .1, cap, 'snow', 0, -t);
  }
}
function clouds(a, n, cx, y, cz, r, color) {
  for (let i = 0; i < n; i++) {
    const t = i / n * TAU + a.rr(-.2, .2), x = cx + Math.sin(t) * r * a.rr(.85, 1.2), z = cz + Math.cos(t) * r * a.rr(.85, 1.2), h = y + a.rr(-4, 6), s = a.rr(3, 6);
    a.far(x, h, z, s * 2, s * .55, s, color); a.far(x - s * .7, h + s * .3, z, s, s * .5, s * .8, color); a.far(x + s * .55, h + s * .4, z, s * .9, s * .6, s * .7, color);
  }
}
function lantern(a, x, y, z, c = '#ffd27a', h = 2.4) {
  a.box(x, y + h / 2, z, .2, h, .2, '#3a3448', 'metal');
  a.box(x, y + h + .08, z, .56, .1, .56, '#3a3448', 'metal'); a.glow(x, y + h + .36, z, .38, .44, .38, c);
  a.box(x, y + h + .68, z, .6, .16, .6, '#3a3448', 'metal');
}
// a painted ring of little tiles on the floor
function paintRing(a, x, y, z, r, color, n = 24, w = .5) {
  for (let i = 0; i < n; i++) { const t = i / n * TAU; a.box(x + Math.sin(t) * r, y + .012, z + Math.cos(t) * r, w, .016, .22, color, 'plain', 0, t); }
}

/* ================= stage data ================= */
const LANE = (() => {                       // cheese chase: a switchback road, high in the north, low in the south
  const xz = [[-21, -36], [16, -36], [16, -22], [-16, -22], [-16, -8], [16, -8], [16, 6], [-16, 6], [-16, 20], [0, 20], [0, 31]], w = 6.5, q = .7 * w;
  const run = [];
  for (let i = 0; i + 1 < xz.length; i++) run.push(hyp(xz[i + 1][0] - xz[i][0], xz[i + 1][1] - xz[i][1]) - (i > 0 ? q : 0) - (i + 2 < xz.length ? q : 0));
  const total = run.reduce((a, b) => a + b, 0), drop = 16;
  let y = 18;
  const pts = xz.map(([x, z], i) => { if (i) y -= drop * run[i - 1] / total; return [x, i === xz.length - 1 ? 2 : +y.toFixed(3), z]; });
  return { pts, w, path: along(pts) };
})();

const PI = Math.PI;
const HELIX = [{ a0: 0, sweep: PI * 1.6, y0: 0, y1: 7 }, { a0: PI, sweep: PI * 1.6, y0: 10.5, y1: 17.5 }];
const helixY = (h, th) => h.y0 + (h.y1 - h.y0) * clamp((th - h.a0 - .25) / (h.sweep - .5), 0, 1);
const around = (r, th, y = 0) => [+(Math.sin(th) * r).toFixed(3), y, +(Math.cos(th) * r).toFixed(3)];
const GRATES = [PI, PI * 1.75].map((th, k) => ({ th, y: helixY(HELIX[k], th) }));

/* ================= the nine events ================= */
export function createEventsC(ctx) {
  const { THREE, kit } = ctx;
  const tone = (f0, f1, t = .15, w = 'square', v = .09, d = 0) => ctx.tone?.(f0, f1, t, w, v, d);
  const tune = (notes, wave = 'square', gap = .09, vol = .09) => notes.forEach((f, i) => tone(f, f * 1.01, .18, wave, vol, i * gap));
  const emit = (x, y, z, c, o) => ctx.emit?.(x, y, z, c, o);
  const ring = (x, y, z, c, r, t) => ctx.ring?.(x, y, z, c, r, t);
  const float = (x, y, z, s, c) => ctx.floatText?.(x, y, z, s, c);
  const shake = v => ctx.shake?.(v);
  const thud = () => { tone(130, 40, .35, 'sawtooth', .16); tone(70, 35, .4, 'square', .1); };
  const boing = () => tone(220, 660, .22, 'sine', .14);
  const pop = () => tone(700, 1200, .09, 'square', .08);
  const confetti = (x, y, z, n = 70) => emit(x, y, z, ['#ff5a8a', '#ffd23d', '#5ad8ff', '#7aff9a', '#c88aff'], { n, speed: 6, up: 6, g: 6, life: 1.8, size: .17 });

  // a group of blocks: draw(lit, glowing). `see` lets it dissolve when it stands between camera and goblin
  function model(parent, draw, see = false, x = 0, y = 0, z = 0) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const b = kit.builder(2), l = kit.builder(2);
    draw?.(b, l);
    const m = b.mesh(g, see ? kit.MATS.world : kit.MATS.body); if (m) { m.castShadow = true; m.receiveShadow = true; }
    l.mesh(g, see ? kit.MATS.worldGlow : kit.MATS.glow);
    parent?.add(g);
    return g;
  }
  // a flat glowing ring to mark something you can use
  const marker = (parent, r, color, n = 14) => model(parent, (b, l) => { for (let i = 0; i < n; i++) { const t = i / n * TAU; l.box(Math.sin(t) * r, .05, Math.cos(t) * r, r * 3.4 / n, .05, .14, color, 'plain', 0, t); } });
  // a big bouncing arrow over a goal
  const arrow = (parent, color = '#ffd23d') => model(parent, (b, l) => { l.box(0, .5, 0, .3, .7, .3, color); l.box(0, .08, 0, .9, .24, .3, color); l.box(0, -.14, 0, .56, .24, .3, color); l.box(0, -.34, 0, .24, .2, .3, color); });

  /* ---------- the frame every event shares ---------- */
  function mission(info, size, build) {
    const S = new Array(size).fill(0);
    const root = new THREE.Group(), seen = new Map(), own = [];
    const M = { S, root, own, info, hud: () => '', target: () => null, camera: () => null };
    M.solo = () => ctx.party().length < 2;
    M.easy = () => S[2] >= 5;                  // five failed tries before anything eases
    M.watch = (key, v, fn, first = 0) => { const o = seen.has(key) ? seen.get(key) : first; if (o !== v) { seen.set(key, v); fn(v, o); } };
    M.win = () => { if (!S[3]) S[3] = ctx.time(); };
    M.fail = () => { S[2]++; };
    M.me = () => ctx.party()[0];
    M.alive = () => ctx.party().filter(p => p.alive);
    const edges = new Map();
    // rising edge of a roll, per goblin
    M.rolled = p => { const was = edges.get(p.peer), is = !!p.dodge; edges.set(p.peer, is); return is && !was; };
    build(M);

    M.setup = () => { ctx.stage.add(root); M.built?.(); };
    M.update = dt => {
      const t = ctx.time(), P = ctx.party(), swings = ctx.swings?.() ?? [], host = ctx.isHost();
      M.swings = swings;
      if (host) {
        if (S[0] === 0) { S[0] = 1; S[1] = t + info.intro; M.begin?.(t, P); }
        if (S[0] === 1 && t >= S[1] && !S[3]) M.host?.(dt, t, P, swings);
        if (S[0] === 1 && S[3] && t - S[3] >= info.finale) S[0] = 2;
      }
      M.watch('phase', Math.min(1, S[0]), v => {
        if (!v) return;
        ctx.banner?.(info.name, info.hint, info.color);
        ctx.say?.(info.speaker, info.line, info.color);
        tune([392, 523, 659], 'square', .11);
      });
      if (S[0] === 1 && !S[3]) {
        const left = Math.ceil(S[1] - t);
        M.watch('count', clamp(left, 0, 3), v => {
          const p = P[0];
          if (v > 0) { float(p.x, p.y + 2.8, p.z, String(v), '#ffffff'); tone(440, 440, .12, 'square', .09); }
          else { float(p.x, p.y + 2.8, p.z, 'GO!', '#7aff9a'); tone(880, 880, .3, 'square', .1); }
        }, -1);
      }
      M.watch('fails', S[2], (v, o) => {
        if (v > o && v === 5) { ctx.toast?.(info.easier); ctx.say?.(info.speaker, info.easier, '#8affea'); }
      });
      M.watch('finale', S[3] ? 1 : 0, v => {
        if (!v) return;
        ctx.callout?.(info.cheer); ctx.flash?.('#fff4c0'); shake(.4);
        tune([523, 659, 784, 1046, 784, 1046], 'square', .11, .1);
      });
      M.revived = P[0].alive && M.wasDown;            // just back from a knock-out
      M.wasDown = !P[0].alive;
      M.view?.(dt, t, P, swings);
    };
    M.state = () => S.map(v => Math.round(num(v) * 100) / 100);
    M.apply = a => { if (a) for (let i = 0; i < S.length; i++) S[i] = num(a[i], S[i]); };
    M.done = () => S[0] === 2;
    M.dispose = () => {
      M.closing?.();
      ctx.stage.remove(root);
      root.traverse(o => o.geometry?.dispose());
      for (const m of own) m.dispose();
    };
    return M;
  }

  // HP loss for the local goblin only. A mistake can knock a goblin out: that is what a full knocks meter costs ground for
  const hurt = (dmg, dx = 0, dz = 0, knock = 0) => { if (dmg > 0 && !(ctx.me?.dead > 0)) ctx.strike?.(dmg, dx, dz, knock); };
  const view3 = (dist, pitch, yaw, x, y, z) => ({ dist, pitch, yaw, focus: { x, y, z } });
  // lean the view toward something, but never so far that a phone held upright loses your goblin
  const lean = (me, x, z, k) => [me.x + clamp((x - me.x) * k, -3.2, 3.2), me.z + clamp((z - me.z) * k, -6, 6)];

  /* =====================================================================================
     1. THE GREAT CHEESE CHASE: run down a switchback road, bonk barrels back into the wheel
     ===================================================================================== */
  const BARRELS = [31, 53, 70, 88, 108, 126, 147, 170, 192].map((s, i) => ({ s, side: i % 2 ? 1.9 : -1.9 }));
  const lanePos = (s, side = 0) => { const p = LANE.path.at(s); return { x: p.x + p.dz * side, y: p.y, z: p.z - p.dx * side, dx: p.dx, dz: p.dz }; };

  function cheeseStage(params) {
    const map = {
      name: 'The Great Cheese Chase', line: 'It is very big and it is very ripe.',
      theme: { sky: ['#3f68c0', '#ffc890'], fog: [38, 135], sun: '#fff0c0', light: [.78, .68, .55], air: ['#fff2c8', '#ffd27a'], abyss: { type: 'cloud', colors: ['#c89ab8', '#ffd8c0', '#fff4e4'] } },
      floorY: -9,
      palette: { top: '#c2ae92', side: '#94785e', under: '#66503e', trim: '#f0dcae', pattern: 'stone' },
      skins: { plank: { top: '#c89858', side: '#8a5c34', under: '#5c3c24', trim: '#ffe2a0', pattern: 'wood' } },
      pieces: [
        { k: 'path', pts: LANE.pts, w: LANE.w },
        { k: 'disc', x: 0, y: 2, z: 37, r: 7.5 },
        { id: 'joker', k: 'ramp', a: [0, LANE.path.at(LANE.path.near(0, 13, -22).s).y, -19.4], b: [0, LANE.path.at(LANE.path.near(0, 11, -8).s).y, -10.6], w: 4.4, skin: 'plank', look: 'plank', on: false, flatA: 3.4, flatB: 3.4 }
      ],
      start: [], checkpoints: [], marks: {}
    };
    // the plank bridge starts and ends on the two roads it joins
    const j = map.pieces[2];
    j.a = [0, LANE.path.at(LANE.path.near(0, 14, -22).s).y, -22]; j.b = [0, LANE.path.at(LANE.path.near(0, 11, -8).s).y, -8];
    const at = lanePos(16);
    map.start = [at.x, at.y, at.z];
    map.checkpoints = [map.start, ...[60, 105, 150, 190].map(s => { const p = lanePos(s); return [p.x, p.y, p.z]; })];
    map.marks = { start: map.start, boss: [0, 2, 37] };
    map.art = a => {
      // terraced mountainside: a grassy shelf under each road, with chalets and pines
      const rows = [[-36, -16.3, 16.3], [-22, -18, 18], [-8, -18, 18], [6, -18, 18], [20, -18, 7]];
      const greens = ['#6a9a48', '#769e4a', '#5e9248', '#80a24c', '#6c9444'];
      rows.forEach(([z, x0, x1], r) => {
        let low = 99;
        for (let x = -16; x <= 16; x += 2) low = Math.min(low, LANE.path.at(LANE.path.near(x, 18 - r * 3.4, z).s).y);
        const top = low - 1.6, cx = (x0 + x1) / 2, w = x1 - x0 + 6, deep = r === 4 ? 9 : 14.15, cz = z + deep / 2 - 3.4;
        a.box(cx, (top - .5 - 12) / 2, cz, w, top - .5 + 12, deep, '#8a6a58', 'stone');
        a.box(cx, top - .25, cz, w + .5, .5, deep + .5, greens[r], 'leaf');
        a.box(cx, top - 3.4, cz, w + .24, .4, deep + .24, '#a8846a', 'stone');
        for (const [dy, hh, c, m] of [[1.7, .7, '#9c7a64', .12], [6.4, 1.1, '#b08c70', .2], [9.2, .5, '#c8a482', .28], [12.6, 1.4, '#96745e', .16]]) if (top - dy > -11) a.box(cx, top - dy, cz, w + m, hh, deep + m, c, 'stone');
        for (let x = x0; x <= x1; x += 5.2) a.box(x + a.rr(-1, 1), top - a.rr(2.6, 5.4), cz + deep / 2, a.rr(1.2, 2.6), a.rr(1.4, 3), .7, '#a2806a', 'stone');
        // the stone wall that carries the road
        for (let x = -15; x <= 15; x += 3) {
          const y = LANE.path.at(LANE.path.near(x, 18 - r * 3.4, z).s).y;
          if (r === 4 && x > 2) continue;
          a.box(x, (top + y - .7) / 2, z, 3.02, Math.max(.2, y - .7 - top), 4.6, '#a48a6e', 'brick');
          a.box(x, (top + y - .9) / 2, z + 2.45, .5, Math.max(.2, y - .9 - top), .4, '#8a705a', 'stone');
        }
        const gz = z + 6.8;
        if (r < 4) for (let k = 0; k < 4; k++) {
          const x = -10.5 + k * 7 + a.rr(-1, 1);
          if (r === 1 && Math.abs(x) < 3.5) continue;
          if ((k + r) % 3 === 1) pine(a, x, top, gz, a.rr(1, 1.4));
          else chalet(a, x, top, gz, a.rr(2.3, 2.9), a.pick(['#f4e8d0', '#f0d8b8', '#e8ecf0', '#f4d0b0']), a.pick(['#c84a3a', '#a8423a', '#3a6a9a', '#7a4a8a']));
          for (let f = 0; f < 3; f++) a.box(x + a.rr(-3, 3), top + .12, gz + a.rr(-2.4, 2.4), .24, .22, .24, a.pick(['#ffffff', '#ffd23d', '#ff7a9a']));
        }
      });
      // rock under the run-in and the bottom square, right down to the cloud
      a.box(0, -5.6, 27.5, 4.4, 12, 7, '#8a6a58', 'stone');
      a.box(0, -5.35, 37, 9.6, 13.3, 9.6, '#8a6a58', 'stone'); a.box(0, -5.35, 37, 9.6, 13.29, 9.6, '#94745e', 'stone', 0, PI / 4);
      for (const y of [-.2, -3.4, -6.8]) a.box(0, y, 37, 10, .6, 10, '#a8866c', 'stone', 0, PI / 8);
      a.box(0, -9.4, 50.5, 7, 4.2, 7, '#7a5a48', 'stone');
      // the cheese barn the wheel burst out of
      const hy = LANE.pts[0][1];
      a.box(-25.6, (hy - 12) / 2, -36, 7, hy + 12, 10, '#8a6a58', 'stone');
      for (let y = hy - 3; y > -8; y -= 4.2) a.box(-25.6, y, -36, 7.3, .7, 10.3, y % 2 > 1 ? '#a8866c' : '#9a7660', 'stone');
      for (const e of [-1, 1]) { a.box(-25.4, hy + 3.4, -36 + e * 4.4, 5, 7, 1, '#a8423a', 'wood'); a.box(-23, hy + 3.4, -36 + e * 4.1, .5, 7, .5, '#5a3420', 'wood'); }
      a.box(-28, hy + 3.4, -36, .8, 7, 9, '#8a3430', 'wood');
      for (const e of [-1, 1]) a.box(-25.4, hy + 8.2, -36 + e * 2.6, 6.4, .6, 6.4, '#5a3a4a', 'roof', e * .55);
      a.box(-25.4, hy + 9.9, -36, 6.6, .6, 1, '#4a2a3a', 'roof');
      a.glow(-27.5, hy + 3, -36, .1, 4, 6, '#ffb85a');
      a.box(-22.9, hy + 7.1, -36, .3, 1.3, 3.6, '#f0d8a0', 'wood'); a.glow(-22.72, hy + 7.1, -36, .06, .7, 1.1, '#ffd23d'); a.box(-22.66, hy + 7.2, -35.7, .06, .2, .2, '#b88a2a');
      // the fondue cauldron waiting at the bottom
      const py = -3.6, pz = 50.5;
      if (params?.stove) {                                  // the giant's cold iron stove, door open, waiting for something to burn
        a.box(0, py - 3.4, pz, 11, 3, 11, '#4a4a5a', 'metal');
        for (const e of [-1, 1]) { a.box(e * 4.6, py + .2, pz, 1.2, 5, 10.4, '#5a5a6e', 'metal'); a.box(0, py + .2, pz + e * 4.6, 8, 5, 1.2, '#54546a', 'metal'); a.box(e * 4.6, py + 2.9, pz, 1.6, .5, 11, '#c8ccd8', 'metal'); a.box(0, py + 2.9, pz + e * 4.6, 8, .5, 1.6, '#c8ccd8', 'metal'); a.glow(e * 2.4, py - .2, pz - 5.3, 3, 2.2, .1, '#ff8a2a'); a.box(e * 2.4, py - .2, pz - 5.36, .3, 2.2, .1, '#2a2a3a', 'metal'); a.box(e * 4.6, py - 5.6, pz - 4, 1.6, 1.6, 1.6, '#3a3a4a', 'metal'); }
        a.box(0, py + 6.4, pz + 6.2, 3, 12, 3, '#4a4a5a', 'metal'); a.box(0, py + 12.6, pz + 6.2, 3.8, .8, 3.8, '#c8ccd8', 'metal');
        for (let i = 0; i < 2; i++) a.glow(0, py + .4 + i * .012, pz, 7.6, .1, 7.6, i ? '#ff6a1a' : '#ff9a3a', 0, 0);
        for (const e of [-1, 1]) a.fire(e * 2, py + .6, pz, ['#ff7a2a', '#ffd23d'], 2.4);
      } else {
        a.box(0, py - 3.4, pz, 9, 3, 9, '#6a4a3a', 'stone'); a.box(0, py - 1.7, pz, 10, .5, 10, '#8a6a4a', 'stone');
        for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; a.box(Math.sin(t) * 3.9, py + .6, pz + Math.cos(t) * 3.9, 1.7, 4.4, .7, i % 2 ? '#c8743a' : '#b8642e', 'metal', 0, t); a.box(Math.sin(t) * 4.25, py + 2.85, pz + Math.cos(t) * 4.25, 1.8, .4, .5, '#e89a4a', 'metal', 0, t); }
        for (let i = 0; i < 2; i++) a.glow(0, py + 2.3 + i * .012, pz, 6.6, .1, 6.6, '#ffcc3a', 0, i * .785);
        for (const e of [-1, 1]) { a.box(e * 4.8, py + 1.6, pz, .5, 1.6, 1.6, '#8a4a22', 'metal'); a.fire(e * 2.6, py - 1.4, pz - 4.6, ['#ff7a2a', '#ffd23d'], 2); }
      }
      a.smoke(0, py + 3, pz, ['#fff0c0', '#ffffff'], 3); a.sparkle(0, py + 3, pz, 2.6, ['#ffe070'], 4, 1);
      paintRing(a, 0, 2, 37, 6.2, '#e8c870', 30, .7); paintRing(a, 0, 2, 37, 3, '#e8c870', 16, .6);
      for (const e of [-1, 1]) { lantern(a, e * 8.3, 1.2, 33, '#ffd27a', 2.6); lantern(a, e * 8.3, 1.2, 41, '#ffd27a', 2.6); a.box(e * 8.3, -5, 33, 1.2, 12, 1.2, '#8a6a58', 'stone'); a.box(e * 8.3, -5, 41, 1.2, 12, 1.2, '#8a6a58', 'stone'); }
      mountains(a, 0, -14, 92, ['#7a68a8', '#8a74ac', '#6a5a98'], '#fff4f0');
      clouds(a, 9, 0, 24, 0, 70, '#ffe8e0');
    };
    return map;
  }

  function cheeseEvent(params, stage) {
    const info = { name: 'The Great Cheese Chase', hint: 'Run! Bonk barrels back into the cheese', color: '#ffd23d', speaker: 'Dairy Farmer Mo', intro: 4, finale: 4.5,
      line: 'My prize wheel is loose! Run down the hill and bowl barrels back at it!', easier: 'The cheese is getting soft. It rolls slower now!', cheer: 'INTO THE FONDUE!' };
    const RAD = 2.35, LEN = LANE.path.len;
    const CPS = [16, 60, 105, 150, 190];
    return mission(info, 20, M => {
      const S = M.S;            // 4 cheese s, 5 stalled until, 6..14 barrels, 15 last squash, 16 first goblin down, 17 shoves at the rim, 18 road lost (times), 19 back to where
      let lost = 0, pushedAt = 0, was = 0;
      let cs = 1.5, spin = 0, camYaw = null, invuln = 0, seenSquash = 0, jokerOn = false, splashed = false;
      const shoved = new Map(), shoves = () => (M.solo() ? 10 : 15) - (M.easy() ? 3 : 0);
      /* the wheel: a fat rind drum, two waxed faces and a face that stays upright */
      const wheel = new THREE.Group(); M.root.add(wheel);
      const roll = new THREE.Group(); wheel.add(roll);
      model(roll, (b, l) => {
        const n = 18, c = TAU * RAD / n + .06;
        for (let i = 0; i < n; i++) {
          const t = i / n * TAU, y = Math.cos(t) * (RAD - .26), z = Math.sin(t) * (RAD - .26);
          b.box(0, y, z, 3.1, .52, c, i % 2 ? '#e8a82a' : '#f4b832', 'sand', t);
          for (const e of [-1, 1]) b.box(e * 1.62, Math.cos(t) * (RAD - .2), Math.sin(t) * (RAD - .2), .3, .5, c, '#c8342a', 'cloth', t);
          if (i % 3 === 0) b.box(((i * 7) % 5 - 2) * .42, Math.cos(t) * RAD, Math.sin(t) * RAD, .5, .06, .42, '#a86a18', 'plain', t);
        }
        for (const e of [-1, 1]) {
          for (let k = 0; k < 4; k++) b.box(e * (1.5 + k * .006), 0, 0, .14, RAD * 1.84, RAD * .76, '#ffd85a', 'sand', k * PI / 4);
          for (const [y, z, s] of [[.9, .3, .6], [-.7, .8, .42], [-.4, -1, .7], [.6, -.9, .34], [-1.3, -.1, .3]]) { b.box(e * 1.59, y, z, .06, s, s, '#c88a1a'); b.box(e * 1.61, y - s * .08, z, .06, s * .66, s * .66, '#a86a12'); }
          b.box(e * 1.62, 0, 0, .1, .66, .66, '#c8342a', 'cloth', PI / 4);
        }
      });
      const face = model(wheel, (b, l) => {
        for (const e of [-1, 1]) {
          l.box(e * .68, .5, 0, .72, .66, .12, '#ffffff'); l.box(e * .6, .38, .08, .32, .34, .06, '#2a1420'); l.box(e * .52, .48, .12, .1, .1, .04, '#ffffff');
          b.box(e * .7, 1.0, .06, .9, .24, .22, '#7a3a10', 'plain', 0, 0, e * .42);
        }
        b.box(0, -.52, -.02, 1.7, .68, .2, '#4a1418'); l.box(0, -.72, .09, .9, .18, .04, '#ff6a7a');
        for (let i = 0; i < 5; i++) l.box(-.62 + i * .31, -.28, .11, .2, .22, .06, '#fff8e0');
        for (const i of [0, 1, 2]) l.box(-.34 + i * .34, -.82, .11, .18, .16, .05, '#fff8e0');
      });
      face.position.set(0, -.1, RAD + .12);
      /* barrels with a "bonk me" ring */
      const barrels = BARRELS.map(d => {
        const at = lanePos(d.s, d.side), g = new THREE.Group(); M.root.add(g);
        const body = new THREE.Group(); g.add(body);
        model(body, (b) => {
          for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; b.box(0, Math.cos(t) * .5, Math.sin(t) * .5, 1.3, .18, .34, i % 2 ? '#a86a34' : '#94592a', 'wood', t); for (const x of [-.45, .45]) b.box(x, Math.cos(t) * .57, Math.sin(t) * .57, .14, .08, .38, '#5a5a6a', 'metal', t); }
          b.box(0, 0, 0, 1.24, .76, .76, '#7a4a22', 'wood'); b.box(0, 0, 0, 1.24, .76, .76, '#7a4a22', 'wood', PI / 4);
          for (const x of [-.68, .68]) b.box(x, 0, 0, .06, .34, .34, '#ffd23d', 'plain', PI / 4);
        });
        const mk = marker(g, .95, '#7aff9a'), ar = arrow(g, '#7aff9a'); ar.scale.setScalar(.7);
        g.position.set(at.x, at.y, at.z);
        return { d, g, body, mk, ar, at };
      });
      /* the joker card shortcut: a jester signpost beside the new planks */
      const jp = stage.pieces[2].a;
      const sign = model(M.root, (b, l) => {
        b.box(0, 1, 0, .22, 2, .22, '#6a4428', 'wood'); b.box(0, 2.3, 0, 1.3, 1.7, .14, '#f4ecd8', 'cloth');
        l.box(0, 2.3, .09, .5, .5, .03, '#c83a8a', 0, 0, PI / 4); for (const e of [-1, 1]) { l.box(e * .4, 2.95, .09, .18, .18, .03, '#3a5ad8'); l.box(e * .4, 1.65, .09, .18, .18, .03, '#c83a8a'); }
        l.box(0, 3.28, 0, .3, .3, .2, '#ffd23d', 0, 0, PI / 4);
      }, false, jp[0] + 2.5, jp[1], jp[2]);
      sign.visible = false;
      const splat = model(M.root, (b, l) => { for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; l.box(Math.sin(t) * (1.5 + i % 3 * .6), 0, Math.cos(t) * (1.5 + i % 3 * .6), .5, .2 + i % 4 * .14, .5, '#ffe070', 0, t); } }, false, 0, -1.2, 50.5);
      splat.visible = false;

      M.begin = () => { S[4] = 1.5; };
      const prog = p => LANE.path.near(p.x, p.y, p.z).s;
      const down = p => hyp(p.x, p.z - 37) < 8.2 && p.z > 29;          // safe on the bottom plaza
      // the team loses ground: back up the road to the last lantern, with the wheel close behind
      M.setback = () => {
        if (S[0] !== 1 || S[3]) return false;
        const c = [...CPS].reverse().find(v => v <= S[4] - 8) ?? CPS[0], t = ctx.time();
        S[4] = Math.max(1.5, c - 13); S[5] = t + 2.6; S[16] = 0; S[17] = 0; S[19] = c; S[18]++;
        BARRELS.forEach((d, i) => { if (d.s > S[4] + 3) S[6 + i] = 0; });
        M.fail();
        return true;
      };
      M.host = (dt, t, P, swings) => {
        const alive = M.alive();
        if (!alive.length) return;
        const gap = Math.min(...alive.map(p => down(p) ? 99 : prog(p) - S[4]));
        let v = (M.solo() ? 4.5 : 4.8) + 1.25 * clamp(S[4] / LEN, 0, 1);      // it gathers speed all the way down
        if (M.easy()) v *= .86;
        if (gap > 11) v = 8.4; else if (gap < 4) v *= .9;
        if (t < S[5]) v = 0;
        S[4] = Math.min(LEN - 2, S[4] + v * dt);
        if (gap < RAD + .5 && t - S[15] > 2.2) { S[15] = t; S[5] = t + .9; }      // squashed: only road lost counts as a failed try
        // bonks
        for (const w of swings) BARRELS.forEach((d, i) => {
          if (S[6 + i] !== 0 || d.s < S[4] + 3) return;
          const at = lanePos(d.s, d.side);
          if (hyp(w.x - at.x, w.z - at.z) < 2.4 && Math.abs(w.y - at.y) < 2) S[6 + i] = t;
        });
        BARRELS.forEach((d, i) => {
          if (S[6 + i] > 0 && d.s - 11 * (t - S[6 + i]) <= S[4] + RAD) { S[6 + i] = -1; S[5] = t + 2; S[4] = Math.max(1.5, S[4] - 2.5); }
          else if (S[6 + i] === 0 && d.s < S[4] + .5) S[6 + i] = -2;
        });
        const landed = alive.filter(down).length;
        if (landed && !S[16]) S[16] = t;
        // the wheel balks at the rim: shove it in, all together
        const rim = lanePos(S[4]);
        if (S[4] > LEN - 3) for (const w of swings) if (hyp(w.x - rim.x, w.z - rim.z) < RAD + 2.6 && t - (shoved.get(w.peer) ?? -9) > .4) { shoved.set(w.peer, t); S[17]++; }
        // left alone at the rim, it rolls back
        if (S[17] > was) pushedAt = t;
        else if (S[17] > 0 && S[4] > LEN - 3 && t - pushedAt > 2.5) { S[17]--; pushedAt = t; }
        was = S[17];
        if (S[17] >= shoves() || (S[16] && t - S[16] > 100)) M.win();
      };

      M.view = (dt, t, P) => {
        const me = P[0];
        if (!jokerOn && ctx.has?.('joker_card')) {
          jokerOn = true; ctx.layers.set('joker', { on: true }); sign.visible = true;
          ctx.toast?.('The Joker Card: a plank shortcut appears!'); tune([784, 988, 784, 1175], 'triangle');
          emit(0, jp[1] + 1, -15, ['#c83a8a', '#ffd23d', '#ffffff'], { n: 50, speed: 5, up: 4 });
        }
        // the wheel
        const goal = num(S[4], 1.5);
        const step = goal - cs;
        cs = Math.abs(step) > 9 ? goal : cs + step * Math.min(1, dt * 9);
        spin += Math.max(0, step * Math.min(1, dt * 9)) / RAD;
        const p = lanePos(cs);
        wheel.position.set(p.x, p.y + RAD, p.z);
        wheel.rotation.y = turnTo(wheel.rotation.y, Math.atan2(p.dx, p.dz), dt * 7);
        roll.rotation.x = spin;
        const stalled = t < S[5] || (S[4] > LEN - 3 && !S[3]);
        M.watch('rim', S[4] > LEN - 3 && !S[3] ? 1 : 0, v => { if (v) ctx.say?.(info.speaker, 'It stuck at the rim! Whack it till it tips into the pot!', info.color); });
        M.watch('shove', S[17], (v, o) => { if (v > o) { thud(); float(p.x, p.y + 5.4, p.z, `HEAVE ${v}/${shoves()}`, '#ffd23d'); wheel.position.y += .3; } });
        face.rotation.z = stalled ? Math.sin(t * 22) * .2 : Math.sin(t * 3) * .03;
        face.position.y = -.1 + (stalled ? 0 : Math.abs(Math.sin(spin * 2)) * .08);
        if (S[3]) {                                       // the great leap into the pot
          const u = clamp((t - S[3]) / 1.9, 0, 1), from = lanePos(S[4]);
          wheel.position.set(lerp(from.x, 0, u), lerp(from.y + RAD, -1.4, u) + Math.sin(u * PI) * 13, lerp(from.z, 50.5, u));
          wheel.visible = u < 1; wheel.rotation.y = turnTo(wheel.rotation.y, 0, dt * 6); roll.rotation.x = spin + u * 16;
          if (u >= 1) {
            if (!splashed) { splashed = true; splat.visible = true; shake(.8); thud(); emit(0, 0, 50.5, ['#ffcc3a', '#ffe070', '#fff4c0'], { n: 140, speed: 9, up: 11, g: 10, life: 1.6, size: .3 }); float(0, 6, 46, 'SPLOOSH!', '#ffd23d'); ctx.say?.('Dairy Farmer Mo', 'Best fondue of my life. Dinner is served!', '#ffd23d'); }
            const k = clamp((t - S[3] - 1.9) / 1.4, 0, 1);
            splat.position.y = -1.3 + Math.sin(k * PI) * 2.6; splat.scale.setScalar(1 + k);
            if (Math.random() < dt * 14) confetti(Math.random() * 10 - 5, 8, 38 + Math.random() * 6, 6);
          }
        } else if (S[0] === 1) {
          if (!stalled && t > S[1] && Math.random() < dt * 22) emit(p.x - p.dx * 1.4, p.y + .15, p.z - p.dz * 1.4, ['#d8c8a8', '#fff2d0'], { n: 2, speed: 3, up: 1.6, life: .7, size: .24 });
          const d = hyp(me.x - p.x, me.z - p.z);
          if (!stalled && d < 14) shake(Math.max(0, .09 - d * .006));
          M.watch('rumble', Math.floor(t * 2.2), () => { if (!stalled && t > S[1] && d < 24) tone(70, 45, .2, 'sawtooth', .1 * (1 - d / 26)); });
          // squashed (the host saw it, or you are somehow behind the wheel): tossed ahead, never lost
          const s = prog(me), hit = S[15] !== seenSquash;
          seenSquash = S[15];
          const where = hit ? S[4] : cs;
          if (S[18] !== lost) {                            // road lost: everybody back to the lantern
            if (S[18] > lost) { const ids = P.map(p => p.peer).sort(), k = ids.indexOf(me.peer), to = lanePos(S[19] + 1, (k - (ids.length - 1) / 2) * 1.2); ctx.place?.(to.x, to.y, to.z, Math.atan2(to.dx, to.dz)); ctx.say?.(info.speaker, 'It got past you! Back up the hill, and RUN!', info.color); invuln = t + 2; }
            lost = S[18];
          } else if (t > S[1] && me.alive && !down(me) && (M.revived && s < cs + RAD + 3 || t > invuln && (hit ? s < where + RAD + 1.3 : s < cs - 1 && s > cs - 40))) {
            const back = M.revived;                        // squashed: flattened, thrown just clear of it, and it is still coming
            invuln = t + 1.9;
            const to = lanePos(Math.min(LEN - 3, where + RAD + 3.6));
            ctx.place?.(to.x, to.y, to.z, Math.atan2(to.dx, to.dz));
            if (!back) { hurt(34); ctx.hold?.(.55); float(to.x, to.y + 2.6, to.z, 'SQUELCH!', '#ffd23d'); ring(to.x, to.y, to.z, '#ffd23d', 3, .5); shake(.6); thud(); }
          }
        }
        M.watch('stall', S[5], v => { if (v > t + 1.8) { shake(.35); thud(); float(p.x, p.y + 5.4, p.z, 'DOINK!', '#ffffff'); emit(p.x + p.dx * 2.4, p.y + 1.4, p.z + p.dz * 2.4, ['#a86a34', '#c89858', '#ffd23d'], { n: 40, speed: 6, up: 5, size: .26 }); } });
        barrels.forEach((q, i) => {
          const v = S[6 + i];
          M.watch('b' + i, v > 0 ? 1 : v, n => {
            if (n === 1) { boing(); float(q.at.x, q.at.y + 2.2, q.at.z, 'BONK!', '#7aff9a'); }
            if (n === -2) emit(q.at.x, q.at.y + .5, q.at.z, ['#a86a34', '#c89858'], { n: 18, speed: 4, up: 3 });
          });
          q.g.visible = v >= 0;
          const idle = v === 0;
          q.mk.visible = q.ar.visible = idle;
          q.ar.position.y = 2 + Math.sin(t * 4 + i) * .18;
          if (v > 0) {
            const s = q.d.s - 11 * (t - v), side = q.d.side * clamp((s - cs) / Math.max(1, q.d.s - cs), 0, 1), b = lanePos(s, side);
            q.g.position.set(b.x, b.y, b.z); q.g.rotation.y = Math.atan2(b.dx, b.dz);
            q.body.position.y = .6 + Math.abs(Math.sin((t - v) * 9)) * .2; q.body.rotation.x = -(t - v) * 12;
          } else if (idle) { q.g.position.set(q.at.x, q.at.y, q.at.z); q.g.rotation.y = Math.atan2(q.at.dx, q.at.dz); q.body.position.y = .6; q.body.rotation.x = 0; }
        });
        // look back up the road at the wheel while you run toward the camera
        const s = prog(me), lp = LANE.path.at(clamp(s + 2.5, 0, LEN));
        // half down the road, half straight away from the wheel, so both stay on a narrow screen
        const ax = me.x - wheel.position.x, az = me.z - wheel.position.z, al = Math.max(1, hyp(ax, az));
        const want = al < 26 ? Math.atan2(lp.dx + ax / al * 1.6, lp.dz + az / al * 1.6) : Math.atan2(lp.dx, lp.dz);
        camYaw = camYaw === null ? want : turnTo(camYaw, want, dt * 2.2);
      };
      M.camera = () => {
        const me = M.me();
        if (S[3]) return view3(26, .52, 1.25, 0, 3, 41);
        if (hyp(me.x, me.z - 37) < 8.5 && me.z > 29) return view3(15, .7, 0, 0, 2, 36);
        const y = camYaw ?? PI / 2, c = wheel.position, ahead = (c.x - me.x) * Math.sin(y) + (c.z - me.z) * Math.cos(y);
        const k = clamp(ahead * .35, -4.5, 1.5);
        return view3(13.5, .58, y, me.x + Math.sin(y) * k, me.y + .7, me.z + Math.cos(y) * k);
      };
      M.target = () => {
        const me = M.me(), s = prog(me);
        if (S[4] > LEN - 3) { const c = lanePos(S[4]); return { x: c.x, y: c.y, z: c.z }; }
        const b = barrels.find((q, i) => S[6 + i] === 0 && q.d.s > s - 1 && q.d.s < s + 14 && q.d.s > S[4] + 4);
        if (b) return { x: b.at.x, y: b.at.y, z: b.at.z };
        if (s > LEN - 8) return { x: 0, y: 2, z: 37 };
        const p = LANE.path.at(s + 8); return { x: p.x, y: p.y, z: p.z };
      };
      M.hud = () => S[3] ? 'Splash!' : S[4] > LEN - 3 ? `Shove the cheese in! ${S[17]}/${shoves()}` : `Get to the bottom: ${clamp(Math.round(prog(M.me()) / (LEN - 4) * 100), 0, 100)}%`;
    });
  }

  /* =====================================================================================
     2. CATCH THAT COTTAGE: a hut on chicken legs; bonk its ankles until it sits down
     ===================================================================================== */
  const MUD = [[-11.7, 11.7, 2.3], [11.7, -11.7, 2.3], [8.8, 8.9, 1.4], [-8.8, -8.9, 1.4]], YARD = 19;
  // the yard is a hill of five terraces: [inner radius, outer radius, height]
  const TERRACES = [[0, 5, 1.6], [5, 8, 1.2], [8, 11, .8], [11, 14, .4], [14, YARD, 0]];
  const hillY = (x, z) => (TERRACES.find(q => hyp(x, z) < q[1]) ?? TERRACES[4])[2];

  function houseStage() {
    const map = {
      name: 'Catch That Cottage', line: 'It has legs and it knows how to use them.',
      theme: { sky: ['#241a48', '#ff9472'], fog: [34, 105], sun: '#ffd0a0', light: [.7, .58, .6], air: ['#fff0a8', '#ffb070'], abyss: { type: 'dark', colors: ['#2a2440', '#3a3050', '#ffd27a'] } },
      floorY: -6,
      palette: { top: '#9a9450', side: '#7a5a3a', under: '#4a3628', trim: '#d8c078', pattern: 'leaf' },
      pieces: [
        ...TERRACES.map(([r0, r, y]) => ({ k: 'disc', x: 0, y, z: 0, r0, r, thick: y + 1 })),
        // two sprung haystacks that throw you to the summit, to head the house off
        ...[-1, 1].map(e => ({ k: 'pad', x: e * 15.8, y: 0, z: 5, to: [e * 2.5, 1.6, 1], h: 2.5 }))
      ],
      start: [0, 0, 16], checkpoints: [[0, 0, 16]], marks: { boss: [0, 1.6, 0] }
    };
    map.art = a => {
      a.far(0, -2, -5, 120, 2, 120, '#5a7040', 'leaf');
      // worn earth and a few painted paths, all flush with the floor
      for (const [r, c] of [[4.4, '#b09458'], [6.5, '#a89050'], [9.5, '#b09458'], [12.5, '#a89050']]) paintRing(a, 0, hillY(r, 0), 0, r, c, Math.round(r * 5), .9);
      for (const [x, z, m] of MUD) {
        const y = hillY(x, z);
        for (let k = 0; k < 4; k++) a.box(x, y + .006 + k * .002, z, m * 1.72, .012, m * .9, k % 2 ? '#5a3c28' : '#664630', 'sand', 0, k * PI / 4);
        for (let k = 0; k < 7; k++) { const t = k * 2.4, r = a.rr(.2, m * .7); a.glow(x + Math.sin(t) * r, y + .022, z + Math.cos(t) * r, .34, .006, .2, '#8a6a58', 0, t); }
      }
      for (let i = 0; i < 64; i++) {                       // a rail fence round the yard
        const t = i / 64 * TAU, r = YARD + .7, x = Math.sin(t) * r, z = Math.cos(t) * r;
        a.box(x, -.2, z, .28, 2, .28, '#8a6440', 'wood', 0, t);
        const t2 = t + TAU / 128, r2 = r * Math.cos(TAU / 128);
        for (const y of [.25, .65]) a.box(Math.sin(t2) * r2, y, Math.cos(t2) * r2, r * TAU / 64, .12, .1, '#a87c50', 'wood', 0, t2);
        if (i % 8 === 4) lantern(a, Math.sin(t) * (r + .8), -1, Math.cos(t) * (r + .8), '#ffd27a', 2.4);
      }
      // windmill to the north: the landmark
      a.box(0, 2, -31, 7, 6, 7, '#c8b8a0', 'brick'); a.box(0, 7.5, -31, 5.6, 5, 5.6, '#d8c8b0', 'brick'); a.box(0, 11.5, -31, 4.4, 3, 4.4, '#e0d0b8', 'brick');
      a.box(0, 13.6, -31, 5.6, 1.2, 5.6, '#8a3a4a', 'roof'); a.box(0, 14.8, -31, 4, 1.2, 4, '#8a3a4a', 'roof'); a.box(0, 16, -31, 2, 1.2, 2, '#8a3a4a', 'roof');
      for (const x of [-1.3, 1.3]) a.glow(x, 7.6, -28.15, .9, 1.3, .06, '#ffd27a');
      a.glow(0, .9, -27.44, 1.6, 2.6, .06, '#ffb85a');
      const sails = a.group(0, 11.6, -28.2, (b) => {
        for (let k = 0; k < 4; k++) { const t = k * PI / 2; for (let i = 1; i <= 6; i++) b.box(Math.cos(t) * i * 1.15, Math.sin(t) * i * 1.15, k * .01, 1.16, .2, .2, '#6a4428', 'wood', 0, 0, t); for (let i = 2; i <= 6; i++) b.box(Math.cos(t) * i * 1.15 - Math.sin(t) * .7, Math.sin(t) * i * 1.15 + Math.cos(t) * .7, .06 + k * .01, 1.0, 1.2, .08, i % 2 ? '#f4e8d0' : '#e8d4b8', 'cloth', 0, 0, t); }
        b.box(0, 0, .2, .8, .8, .5, '#5a3420', 'wood');
      });
      a.anim((dt, t) => { sails.rotation.z = t * .35; });
      for (const [x, z, s] of [[-27, -14, 2.3], [27, -12, 2.6], [-29, 6, 1.9], [29, 8, 2.1], [-18, -26, 2], [18, -27, 2.3]]) tree(a, x, -1, z, s, a.pick(['#c87a3a', '#b85a3a', '#d89a3a', '#8a9a3a']), '#4a3020');
      for (const [x, z] of [[-23, 1], [-23.4, 3.4], [-22.6, 2.1], [23, -3], [23.6, -.6], [13, -22.5], [-14, 21], [15, 21.5]]) { a.box(x, -.1, z, 2.2, 1.8, 1.7, '#d8b048', 'sand', 0, a.rr(0, 1)); a.box(x, -.1, z, 2.26, .2, 1.76, '#a87c30', 'wood', 0, 0); }
      chalet(a, -30, -1, -28, 5, '#e8d8c0', '#6a4a7a'); chalet(a, 31, -1, -25, 4.4, '#f0d8b8', '#a8423a');
      // a fat harvest moon and fireflies
      for (let k = 0; k < 4; k++) a.glow(30, 24 + k * .001, -62 - k * .01, 11, 4.6, .4, '#ffe8b0', 0, 0, k * PI / 4);
      mountains(a, -4, -8, 85, ['#3a2c58', '#46325e', '#322648']);
      clouds(a, 8, 0, 22, 0, 68, '#c86a80');
      for (let i = 0; i < 6; i++) { const t = i * 1.05; a.sparkle(Math.sin(t) * 21, 1.5, Math.cos(t) * 21, 3, ['#fff0a8', '#c8ff8a'], 2, .3); }
    };
    return map;
  }

  function houseEvent() {
    const info = { name: 'Catch That Cottage', hint: 'Bonk its ankles! Then board by the door', color: '#ffb070', speaker: 'Granny Brindle', intro: 4, finale: 5,
      line: 'My house has run off again! Smack its ankles till it sits down.', easier: 'The house is puffing. Its old legs are tiring!', cheer: 'ALL ABOARD!' };
    return mission(info, 19, M => {
      const S = M.S;            // 4,5 position, 6 facing, 7 mode, 8 mode until, 9 hits, 10 trips, 11 next egg, 12 boarding, 13 next rest, 14 hits needed, 15 trips needed, 16,17 golden egg, 18 egg: 0 none, 1 whole, else cracked at
      const view = { x: 0, y: 1.6, z: -4, yaw: 0 };
      const lastHit = new Map();
      let sprint = -9, hitAt = 0, trodden = 0;
      let gait = 0, boots = [], last = null;
      const house = new THREE.Group(); M.root.add(house);
      const body = new THREE.Group(); house.add(body);
      model(body, (b, l) => {
        const W = '#f0e2c4', BEAM = '#5a3822';
        b.box(0, 1.35, 0, 4.2, 2.7, 3.6, W);
        b.box(0, -.1, 0, 4.6, .36, 4, '#8a5c34', 'wood'); b.box(0, -.4, 0, 3.4, .34, 3, '#6a4428', 'wood');
        b.box(0, -.72, 0, 2.6, .4, 2.2, '#d8a848', 'fur');
        for (const x of [-2.1, 2.1]) for (const z of [-1.8, 1.8]) b.box(x, 1.35, z, .28, 2.8, .28, BEAM, 'wood');
        for (const z of [-1.82, 1.82]) { b.box(0, 2.68, z, 4.3, .22, .1, BEAM, 'wood'); b.box(0, .12, z, 4.3, .22, .1, BEAM, 'wood'); for (const x of [-1.45, 1.45]) b.box(x, .8, z + Math.sign(z) * .004, .16, 1.55, .08, BEAM, 'wood', 0, 0, x > 0 ? .7 : -.7); }
        for (const x of [-2.12, 2.12]) { b.box(x, 2.68, 0, .1, .22, 3.6, BEAM, 'wood'); b.box(x, 1.35, 0, .1, .18, 3.6, BEAM, 'wood'); l.box(x * 1.012, 1.9, 0, .06, .7, .8, '#ffd27a'); b.box(x * 1.022, 1.9, 0, .06, .1, .86, BEAM); }
        // door and porch
        b.box(0, .95, 1.84, 1.3, 1.75, .12, '#8a4a2a', 'wood'); b.box(0, 1.92, 1.85, 1.6, .24, .2, BEAM, 'wood'); l.box(.42, .9, 1.93, .16, .16, .06, '#ffd23d');
        b.box(0, -.02, 2.35, 2.6, .18, 1.1, '#a87444', 'wood');
        for (const x of [-1.2, 1.2]) b.box(x, .3, 2.8, .14, .7, .14, BEAM, 'wood');
        // thatched roof
        for (let i = 0; i < 5; i++) {
          const y = 2.9 + i * .42, half = 2.75 - i * .55, w = .8;
          for (const e of [-1, 1]) b.box(e * (half - .2), y, 0, w, .5, 4.5 - i * .1, i % 2 ? '#c89838' : '#dcae46', 'fur', 0, 0, -e * .5);
          b.box(0, y - .1, 0, Math.max(.2, half * 1.7 - .6), .46, 3.56 - i * .02, W);
        }
        b.box(0, 5.08, 0, .9, .34, 4.3, '#a87828', 'fur');
        b.box(1.35, 4.6, -.8, .6, 1.5, .6, '#a8584a', 'brick'); b.box(1.35, 5.42, -.8, .8, .2, .8, '#6a4a4a', 'stone');
        b.box(0, 5.6, 1.4, .08, .8, .08, '#4a4a5a', 'metal'); l.box(0, 6.05, 1.4, .6, .34, .1, '#ffd23d'); l.box(.36, 6.25, 1.4, .24, .24, .1, '#ffd23d'); l.box(.36, 6.44, 1.4, .12, .16, .08, '#ff4a4a'); l.box(-.36, 6.2, 1.4, .24, .4, .08, '#ff8a3a');
        // a proud tail of feathers
        ['#c8342a', '#e8862a', '#2a8a7a', '#3a5ab8', '#7a3a9a'].forEach((c, i) => { const a = (i - 2) * .36; b.box(Math.sin(a) * 1.1, 1.7 + Math.cos(a) * .7, -2.45, .46, 2.3, .16, c, 'fur', -.55, 0, -a * 1.1); });
      }, true);
      // window eyes that watch whoever is nearest
      const eyes = [-1.4, 1.4].map(x => {
        model(body, (b, l) => { for (let k = 0; k < 2; k++) l.box(0, 0, k * .004, .82, .82, .05, '#fff2c0', 0, 0, k * PI / 4); b.box(0, .56, .04, 1.05, .2, .2, '#5a3822', 'wood'); }, true, x, 1.75, 1.84);
        return model(body, (b, l) => { l.box(0, 0, 0, .34, .4, .05, '#2a1420'); l.box(.08, .1, .03, .1, .1, .03, '#ffffff'); }, false, x, 1.72, 1.91);
      });
      const legs = [-1.15, 1.15].map(x => {
        const hip = new THREE.Group(); hip.position.set(x, 2.75, -.1); house.add(hip);
        model(hip, b => { b.box(0, -.35, 0, .82, .95, .82, '#d89a44', 'fur'); b.box(0, -1.05, 0, .46, .9, .46, '#e8b83a', 'scale'); }, true);
        const knee = new THREE.Group(); knee.position.set(0, -1.5, 0); hip.add(knee);
        model(knee, b => { b.box(0, 0, 0, .52, .4, .52, '#d89a2a', 'scale'); b.box(0, -.75, 0, .34, 1.5, .34, '#f0c23a', 'scale'); }, true);
        const foot = new THREE.Group(); foot.position.set(0, -1.5, 0); knee.add(foot);
        model(foot, b => {
          b.box(0, 0, 0, .5, .34, .5, '#e8b02a', 'scale');
          for (const a of [-.55, 0, .55]) { b.box(Math.sin(a) * .65, -.1, Math.cos(a) * .65, .26, .2, 1.0, '#f0c23a', 'scale', 0, a); b.box(Math.sin(a) * 1.22, -.16, Math.cos(a) * 1.22, .18, .14, .3, '#5a3a28', 'bone', .25, a); }
          b.box(0, -.1, -.55, .22, .18, .6, '#f0c23a', 'scale');
        });
        const halo = marker(house, .85, '#7aff9a'); halo.position.set(x, 0, .3);
        return { hip, knee, foot, halo, x };
      });
      const stars = model(house, (b, l) => { for (let i = 0; i < 5; i++) { const t = i / 5 * TAU; for (const r of [0, PI / 4]) l.box(Math.sin(t) * 1.8, 0, Math.cos(t) * 1.8, .42, .42, .1, '#ffe86a', 0, t, r); } });
      const ladder = model(house, b => { for (const x of [-.6, .6]) b.box(x, .5, 3.55, .14, .14, 2.1, '#6a4428', 'wood', .5); for (let i = 0; i < 4; i++) b.box(0, .12 + i * .25, 4.34 - i * .45, 1.4, .1, .2, '#c89858', 'wood'); });
      const door = marker(M.root, 1.3, '#ffd23d', 18), doorArrow = arrow(M.root);
      const egg = model(M.root, (b, l) => { l.box(0, .5, 0, .7, .8, .7, '#ffd23d'); l.box(0, .52, 0, .5, 1.04, .5, '#ffe070'); l.box(.16, .66, .37, .14, .24, .03, '#ffffff'); });
      const slick = model(M.root, (b, l) => { for (let k = 0; k < 4; k++) l.box(0, .03 + k * .003, 0, 4, .012, 1.7, '#ffc83a', 0, k * PI / 4); l.box(0, .06, 0, 1.3, .1, 1.3, '#ff9a2a', 0, PI / 4); });

      const spot = (x, z, yaw, lx, lz) => [x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz];
      const inMud = (x, z) => MUD.some(([a, b, m]) => hyp(x - a, z - b) < m);
      M.begin = (t, P) => { S[4] = 0; S[5] = -4; S[13] = t + 8; S[14] = P.length > 1 ? 6 : 3; S[15] = P.length > 1 ? 4 : 3; S[11] = t + 6; hitAt = t; };
      M.setback = () => {                            // it gets back on its feet
        if (S[0] !== 1 || S[3]) return false;
        S[10] = Math.max(0, S[10] - 1); S[9] = 0; S[12] = 0; S[7] = 0; S[18] = 0; S[13] = ctx.time() + 6;
        M.fail();
        return true;
      };
      M.host = (dt, t, P, swings) => {
        const alive = M.alive();
        if (S[7] === 1 && t >= S[8]) { S[7] = 0; S[13] = t + 6; hitAt = t; }
        if (S[7] === 0) {
          if (S[9] > 0 && t - hitAt > 7) { S[9]--; hitAt = t - 3; }      // it shakes off old bruises
          const resting = t >= S[13];
          if (t >= S[13] + 1.35) S[13] = t + (M.easy() ? 4.5 : 6);
          if (!resting) {
            let vx = 0, vz = 0;
            for (const p of alive) { const dx = S[4] - p.x, dz = S[5] - p.z, d = Math.max(.8, hyp(dx, dz)); vx += dx / d / d; vz += dz / d / d; }
            let m = hyp(vx, vz) || 1; vx /= m; vz /= m;
            const r = hyp(S[4], S[5]);
            if (r > 10) {                                  // curve round the fence instead of hugging it
              const nx = S[4] / r, nz = S[5] / r, side = vx * nz - vz * nx >= 0 ? 1 : -1, k = clamp((r - 10) / 4.5, 0, 1);
              vx = lerp(vx, side * nz - nx * .35, k); vz = lerp(vz, -side * nx - nz * .35, k);
              m = hyp(vx, vz) || 1; vx /= m; vz /= m;
            }
            let v = [4.7, 5.1, 5.5, 5.8][Math.min(3, S[10])];
            if (t - sprint < .7) v = 7.6;
            if (M.easy()) v *= .82;
            if (inMud(S[4], S[5])) v *= ctx.has?.('galoshes') ? .45 : .7;
            S[4] += vx * v * dt; S[5] += vz * v * dt;
            const out = hyp(S[4], S[5]) / 15;
            if (out > 1) { S[4] /= out; S[5] /= out; }
            S[6] = turnTo(S[6], Math.atan2(vx, vz), dt * 6);
          }
          // flustered, it drops golden eggs: crack one and the house skids on the yolk
          if (S[10] > 0 && S[18] === 0 && t >= S[11]) { S[18] = 1; S[16] = S[4] - Math.sin(S[6]) * 2.5; S[17] = S[5] - Math.cos(S[6]) * 2.5; S[11] = t + 9; }
          if (S[18] === 1 && swings.some(w => hyp(w.x - S[16], w.z - S[17]) < 2.2)) S[18] = t;
          if (S[18] > 1 && t - S[18] > 8) { S[18] = 0; S[11] = t + 5; }
          if (S[18] > 1 && hyp(S[4] - S[16], S[5] - S[17]) < 2.4) {
            S[18] = 0; S[11] = t + 8; S[9] = 0; S[10]++;
            if (S[10] >= S[15]) { S[7] = 2; S[12] = 0; } else { S[7] = 1; S[8] = t + 3.4; }
          }
          for (const w of swings) {
            if (t - (lastHit.get(w.peer) ?? -9) < .35) continue;
            const near = [-1.15, 1.15].some(x => { const [a, b] = spot(S[4], S[5], S[6], x, .3); return hyp(w.x - a, w.z - b) < 2.5 && w.y < hillY(S[4], S[5]) + 2; });
            if (!near && hyp(w.x - S[4], w.z - S[5]) > 2.4) continue;
            lastHit.set(w.peer, t);
            S[9]++; sprint = t; hitAt = t; S[13] = Math.max(S[13], t + 2.4);
            if (S[9] >= (M.easy() ? Math.max(1, S[14] - 1) : S[14])) {
              S[9] = 0; S[10]++;
              if (S[10] >= S[15]) { S[7] = 2; S[12] = 0; } else { S[7] = 1; S[8] = t + 3.4; }
              break;
            }
          }
        } else if (S[7] === 2) {
          const [dx, dz] = spot(S[4], S[5], S[6], 0, 4.2);
          const there = alive.some(p => hyp(p.x - dx, p.z - dz) < 1.7 || hyp(p.x - S[4], p.z - S[5]) < 2.2);
          S[12] = clamp(S[12] + (there ? dt : -dt), 0, 1);
          if (S[12] >= .8) { S[7] = 3; M.win(); }
        }
        if (t - S[1] > 100 * (S[2] + 1)) M.fail();                   // only a very long chase tires it out
      };
      M.view = (dt, t, P) => {
        const me = P[0];
        if (S[3]) {                                       // victory lap with everyone on the porch
          const u = t - S[3], a = Math.atan2(S[4], S[5]) + u * .55, r = clamp(hyp(S[4], S[5]), 5, 11);
          view.x = lerp(view.x, Math.sin(a) * r, Math.min(1, dt * 3)); view.z = lerp(view.z, Math.cos(a) * r, Math.min(1, dt * 3));
          view.yaw = turnTo(view.yaw, a + PI / 2, dt * 5);
          if (Math.random() < dt * 12) confetti(view.x, 8, view.z, 10);
        } else {
          view.x = lerp(view.x, num(S[4]), Math.min(1, dt * 10)); view.z = lerp(view.z, num(S[5], -4), Math.min(1, dt * 10));
          if (hyp(view.x - S[4], view.z - S[5]) > 6) { view.x = S[4]; view.z = S[5]; }
          view.yaw = turnTo(view.yaw, S[6], dt * 9);
        }
        const moved = hyp(view.x - house.position.x, view.z - house.position.z), running = moved > dt * .7 && S[0] > 0;
        view.y = lerp(view.y, hillY(view.x, view.z), Math.min(1, dt * 7));
        house.position.set(view.x, view.y, view.z); house.rotation.y = view.yaw;
        egg.visible = S[18] === 1 && !S[3]; slick.visible = S[18] > 1 && !S[3];
        if (S[18]) { const y = hillY(S[16], S[17]); egg.position.set(S[16], y, S[17]); slick.position.set(S[16], y, S[17]); egg.rotation.y = t * 2; }
        M.watch('egg', S[18] === 1 ? 1 : S[18] > 1 ? 2 : 0, v => {
          if (v === 1) { boing(); float(S[16], hillY(S[16], S[17]) + 2.2, S[17], 'GOLDEN EGG!', '#ffd23d'); if (S[10] === 1) ctx.say?.(info.speaker, 'Crack that golden egg in its path and watch it skid!', info.color); }
          else if (v === 2) { pop(); emit(S[16], hillY(S[16], S[17]) + .5, S[17], ['#ffd23d', '#ffffff'], { n: 30, speed: 5, up: 4 }); float(S[16], hillY(S[16], S[17]) + 2, S[17], 'SPLAT!', '#ffd23d'); }
        });
        gait += moved * 1.5;
        const mode = S[3] ? 0 : S[7], sit = mode >= 2 ? 1 : 0, trip = mode === 1 ? 1 : 0, resting = mode === 0 && !S[3] && t >= S[13] && t > S[1];
        const k = Math.min(1, dt * 7);
        body.position.y = lerp(body.position.y, sit ? .8 : trip ? 1.7 : 3 + (running ? Math.abs(Math.sin(gait)) * .22 : Math.sin(t * 2.2) * .06), k);
        body.rotation.x = lerp(body.rotation.x, trip ? .42 : resting ? .2 + Math.max(0, Math.sin(t * 9)) * .12 : running ? .06 : 0, k);
        body.rotation.z = lerp(body.rotation.z, trip ? Math.sin(t * 7) * .1 : running ? Math.sin(gait) * .07 : 0, k);
        legs.forEach((g, i) => {
          const ph = gait + i * PI, sw = running ? Math.sin(ph) * .6 : 0, lift = running ? Math.max(0, Math.cos(ph)) * .8 : 0;
          const hx = sit ? -1.35 : trip ? -.95 + Math.sin(t * 16 + i * 3) * .35 : -.42 + sw, kx = sit ? 2.5 : trip ? 1.2 : .84 + lift;
          g.hip.position.y = lerp(g.hip.position.y, sit ? .85 : trip ? 1.7 : 2.75 + (running ? Math.abs(Math.sin(gait)) * .18 : 0), k);
          g.hip.position.x = lerp(g.hip.position.x, g.x * (sit ? 1.75 : trip ? 1.3 : 1), k);
          g.hip.rotation.x = lerp(g.hip.rotation.x, hx, Math.min(1, dt * 14)); g.knee.rotation.x = lerp(g.knee.rotation.x, kx, Math.min(1, dt * 14));
          g.foot.rotation.x = -(g.hip.rotation.x + g.knee.rotation.x) * (sit ? .2 : 1);
          g.halo.visible = !S[3] && mode === 0 && S[0] === 1;
          g.halo.rotation.y = t * 2;
        });
        eyes.forEach((e, i) => {
          const near = Math.atan2(me.x - view.x, me.z - view.z) - view.yaw;
          e.position.x = (i ? 1.4 : -1.4) + clamp(Math.sin(near) * .18, -.18, .18);
          e.scale.y = sit && !S[3] ? .3 : trip ? Math.abs(Math.sin(t * 20)) : (Math.sin(t * 1.3) > .97 ? .1 : 1);
        });
        stars.visible = trip > 0; stars.position.set(0, 6.3, .5); stars.rotation.y = t * 4;
        const [dx, dz] = spot(view.x, view.z, view.yaw, 0, 4.2), dy = hillY(dx, dz);
        ladder.visible = sit > 0 && !S[3];
        door.visible = doorArrow.visible = mode === 2;
        door.position.set(dx, dy, dz); door.rotation.y = -t; door.scale.setScalar(1 - S[12] * .4);
        doorArrow.position.set(dx, dy + 2.6 + Math.sin(t * 5) * .2, dz);
        M.watch('hits', S[9] + S[10] * 10, (v, o) => { if (v > o) { pop(); tone(900, 300, .14, 'sawtooth', .1); float(view.x, view.y + 4.6, view.z, v % 10 ? 'BAWK!' : 'TIMBER!', '#ffe86a'); emit(view.x, view.y + .7, view.z, ['#d89a44', '#fff0c0', '#ffffff'], { n: 22, speed: 5, up: 3, life: 1, size: .18 }); } });
        M.watch('trips', S[10], (v, o) => {
          if (v <= o) return;
          shake(.5); thud(); tune([300, 240, 180], 'square', .1);
          if (v >= S[15]) { ctx.say?.(info.speaker, 'It gave up! Quick, climb aboard by the door.', info.color); ctx.callout?.('BOARD BY THE DOOR'); }
          
        });
        // get under its feet while it is running and you are trodden on
        const under = hyp(me.x - view.x, me.z - view.z);
        if (running && mode === 0 && !S[3] && me.alive && under < 1.9 && Math.abs(me.y - view.y) < 1.4 && ctx.time() > trodden) {
          trodden = ctx.time() + 2;
          hurt(18, (me.x - view.x) / (under || 1), (me.z - view.z) / (under || 1), 17);
          float(me.x, me.y + 2.4, me.z, 'TRAMPLED!', '#ff6a5a'); shake(.4);
        }
        // mud: slow going, unless somebody brought galoshes
        const shod = !!ctx.has?.('galoshes');
        if (last && me.alive && !S[3]) {
          const vx = (me.x - last.x) / Math.max(dt, .001), vz = (me.z - last.z) / Math.max(dt, .001), v = hyp(vx, vz);
          if (inMud(me.x, me.z) && Math.abs(me.y - hillY(me.x, me.z)) < .5 && v > .5 && v < 9) {
            if (!shod) ctx.push?.(-vx * .45, -vz * .45);
            if (Math.random() < dt * 14) emit(me.x, me.y + .1, me.z, shod ? ['#ffd23d', '#8a6a48'] : ['#6a4a30', '#8a6a48'], { n: 3, speed: 2, up: 2.6, life: .5 });
          }
        }
        last = { x: me.x, z: me.z };
        if (inMud(view.x, view.z) && running && Math.random() < dt * 20) emit(view.x, view.y + .1, view.z, ['#6a4a30', '#8a6a48'], { n: 5, speed: 4, up: 4, life: .6, size: .22 });
        if (shod) {                                      // yellow boots on every goblin
          while (boots.length < P.length) boots.push(model(M.root, b => { for (const x of [-.16, .16]) { b.box(x, .16, .02, .26, .32, .3, '#ffd23d', 'cloth'); b.box(x, .07, .13, .28, .15, .4, '#f0b82a'); b.box(x, .33, .02, .3, .07, .34, '#fff0a0'); } }));
          boots.forEach((g, i) => { const p = P[i]; g.visible = !!p && p.alive; if (p) { g.position.set(p.x, p.y, p.z); g.rotation.y = p.face ?? 0; } });
        }
        if (running && !S[3]) {
          M.watch('step', Math.floor(gait / PI), () => { const d = hyp(me.x - view.x, me.z - view.z); if (d < 14) { tone(95, 55, .1, 'triangle', .12 * (1 - d / 16)); shake(Math.max(0, .07 - d * .006)); } emit(view.x, view.y + .1, view.z, ['#c8b078', '#e8d8a8'], { n: 6, speed: 2.5, up: 1, life: .5 }); });
        }
        if (S[3] && me.alive) {
          const i = P.map(p => p.peer).sort().indexOf(me.peer), [px, pz] = spot(view.x, view.z, view.yaw, -1.35 + i * .9, 2.45);
          ctx.pin?.({ x: px, y: view.y + body.position.y + .08, z: pz, face: view.yaw });
        }
      };
      M.camera = () => {
        const me = M.me();
        if (S[3]) return view3(19, .55, 0, view.x, view.y + 3, view.z);
        if (ctx.time() < S[1] - .8) return view3(17, .52, 0, view.x, view.y + 1.6, view.z);
        const [fx, fz] = lean(me, view.x, view.z, .45);
        return view3(16, .84, 0, fx, me.y + .8, fz - .6);
      };
      M.target = () => {
        if (S[7] === 2) { const [x, z] = spot(S[4], S[5], S[6], 0, 4.2); return { x, y: hillY(x, z), z }; }
        return { x: num(S[4]), y: hillY(num(S[4]), num(S[5])), z: num(S[5]) };
      };
      M.hud = () => S[3] ? 'Riding home!' : S[7] === 2 ? 'Board by the door!' : `Ankle bonks ${S[9]}/${Math.max(1, S[14] - (M.easy() ? 1 : 0))} · Trips ${S[10]}/${S[15]}`;
    });
  }

  /* =====================================================================================
     3. GIANTS FOR A DAY: herd the tiny thieves who took the pot into the basket trap
     ===================================================================================== */
  const PEN = { x: 0, z: -8.5 }, HOLES = [[-15.4, 2], [15.4, 2]], JACK = { x: -17, z: -6 };

  const townY = z => (z < -6 ? .8 : z < -3 ? .4 : 0);
  function tinyStage(params) {
    const map = {
      name: 'Giants for a Day', line: 'In Thimbleton, you are the monster.',
      theme: { sky: ['#4a9ae0', '#eaf6ff'], fog: [40, 130], sun: '#fff8d8', light: [.85, .82, .72], air: ['#ffffff', '#ffd0e0'], abyss: { type: 'water', colors: ['#3a8ac8', '#5ab0e0', '#e8fbff'] } },
      floorY: -8,
      palette: { top: '#dccaa4', side: '#b0946e', under: '#7a624a', trim: '#f4e4bc', pattern: 'stone' },
      pieces: [{ k: 'deck', x: 0, y: 0, z: 6, w: 32, d: 18, thick: 1.2 }, { k: 'deck', x: 0, y: .4, z: -4.5, w: 32, d: 3, thick: 1.6 }, { k: 'deck', x: 0, y: .8, z: -10.5, w: 32, d: 9, thick: 2 }],
      start: [0, 0, 11], checkpoints: [[0, 0, 11]], marks: { boss: [0, .8, -8.5] }
    };
    map.art = a => {
      // streets painted flat on the square, a whole town's plaza under your boots
      for (const z of [-11.8, 7]) a.box(0, townY(z) + .006, z, 31, .012, 1.6, '#b89c78', 'stone');
      for (const x of [-8, 8]) for (const [z, d] of [[6, 17.6], [-4.5, 2.6], [-10.5, 8.6]]) a.box(x, townY(z) + .012, z, 1.6, .012, d, '#b89c78', 'stone');
      for (let x = -15; x <= 15; x += 2.4) for (const z of [-11.8, 7]) a.box(x, townY(z) + .016, z, .8, .012, .14, '#fff4d8');
      paintRing(a, PEN.x, .8, PEN.z, 2.3, '#c8506a', 22, .55);
      for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, long = i % 2 ? 1.5 : 2.3; a.box(Math.sin(t) * long / 2, .02 + i % 2 * .002, 2 + Math.cos(t) * long / 2, .34, .012, long, i % 2 ? '#c8506a' : '#4a80b8', 'plain', 0, t); }
      paintRing(a, 0, .004, 2, 2.7, '#e8b84a', 30, .4);
      for (const [x, z] of [[-12, 11], [12, 11], [-12, -9], [12, -9]]) { paintRing(a, x, townY(z), z, 1.3, '#6aa05a', 14, .5); for (let k = 0; k < 8; k++) a.box(x + Math.sin(k * .8) * .6, townY(z) + .024 + k * .001, z + Math.cos(k * .8) * .6, .24, .012, .24, k % 2 ? '#ff7a9a' : '#ffd23d', 'plain', 0, k); }
      for (const [hx, hz] of HOLES) paintRing(a, hx + (hx < 0 ? .9 : -.9), 0, hz, .9, '#6a4a5a', 12, .34);
      // the toy town below: rows of roofs no taller than your knee
      a.far(0, -3.4, 0, 90, 3, 90, '#7ac05a', 'leaf');
      a.box(0, -2, 0, 33, 2, 31, '#c0a47c', 'brick');
      const walls = ['#fff0e0', '#f8e0c0', '#e0f0ff', '#ffe0e8', '#f0ffe0'], roofs = ['#d8503a', '#c8434a', '#3a78c8', '#e8862a', '#7a5ab8'];
      for (let i = 0; i < 150; i++) {
        const gx = -23 + (i % 16) * 3.05 + a.rr(-.4, .4), gz = -23 + Math.floor(i / 16) * 4.4 + a.rr(-.5, .5);
        if (Math.abs(gx) < 18 && Math.abs(gz) < 17) continue;
        if (i % 9 === 4) { tree(a, gx, -1.9, gz, .55, '#4a9a4a'); continue; }
        chalet(a, gx, -1.9, gz, a.rr(1.1, 1.6), a.pick(walls), a.pick(roofs));
      }
      // walls with mouse-hole arches left and right
      for (const e of [-1, 1]) {
        for (let z = -14.5; z <= 14.5; z += 1.45) {
          if (Math.abs(z - 2) < 1.2) continue;
          a.box(e * 16.6, townY(z) + .2, z, .9, 1.4, 1.43, '#c8b090', 'brick'); a.box(e * 16.6, townY(z) + 1.0, z, 1.0, .22, .6, '#e8d8b0', 'stone');
        }
        a.box(e * 16.6, 1.2, 2, 1.1, .6, 2.8, '#a88c6c', 'brick'); a.box(e * 17.1, .1, 2, .2, 1.7, 2.3, '#241420');
      }
      // a clock tower that only comes up to your chin from here, and the church behind it
      a.box(0, 0, -21, 3.4, 5, 3.4, '#f0dcc0', 'brick'); a.box(0, 3.1, -21, 4, .5, 4, '#c8a888', 'stone');
      a.box(0, 3.9, -21, 2.8, 1.2, 2.8, '#f8e8d0'); a.box(0, 5.1, -21, 3.2, 1.2, 3.2, '#d8503a', 'roof'); a.box(0, 6.2, -21, 2, 1.1, 2, '#d8503a', 'roof'); a.box(0, 7.1, -21, .9, .9, .9, '#d8503a', 'roof'); a.glow(0, 7.9, -21, .35, .6, .35, '#ffd23d');
      for (let k = 0; k < 2; k++) a.glow(0, 1.6, -19.26 + k * .01, 1.7, 1.7, .05, '#fffdf0', 0, 0, k * PI / 4);
      a.box(0, 1.95, -19.18, .14, .8, .04, '#2a2030'); a.box(.28, 1.6, -19.17, .6, .14, .04, '#2a2030');
      for (const [x, z] of [[-11, -20], [12, -21]]) { chalet(a, x, -1.9, z, 3.4, '#fff0e0', '#3a78c8'); tree(a, x + 3.2, -1.9, z + 1, 1, '#4a9a4a'); }
      for (let i = 0; i < 11; i++) { const x = -15 + i * 3; a.box(x, .5, -16.6, .1, 2.2, .1, '#8a6a4a', 'wood'); a.glow(x + .4, 1.35, -16.6, .7, .4, .04, i % 2 ? '#ff6a8a' : '#ffd23d'); }
      mountains(a, -2, -9, 80, ['#8ab8d8', '#9ac8e0', '#7aa8c8'], '#ffffff');
      // clouds at ankle height: you are very, very big
      clouds(a, 10, 0, 1, 0, 38, '#ffffff');
    };
    if (params?.moon) {                                   // the same plaza and pen, as a very small moon
      map.name = 'The Little Moon';
      map.theme = { sky: ['#02030c', '#1a1c48'], fog: [46, 140], sun: '#e8ecff', light: [.78, .8, .96], air: ['#ffffff'], abyss: { type: 'stars', colors: ['#02030c', '#10123a', '#e8e8ff'] } };
      map.palette = { top: '#c8c8d4', side: '#8a8aa0', under: '#54546a', trim: '#e8e8f4', pattern: 'stone' };
      map.art = a => {
        paintRing(a, PEN.x, .8, PEN.z, 2.3, '#ffd23d', 22, .55);
        for (const [hx, hz] of HOLES) paintRing(a, hx + (hx < 0 ? .9 : -.9), 0, hz, .9, '#3a3a52', 14, .5);                 // the craters they pop out of
        for (const [x, z, r] of [[-9, 8, 2.4], [8, 11, 1.6], [3, -1, 1.2], [-4, -11, 1.8], [11, -10, 2.2], [-12, -2, 1.3], [0, 7, 3.4]]) { paintRing(a, x, townY(z), z, r, '#9a9ab0', 20, .5); paintRing(a, x, townY(z) + .006, z, r * .6, '#aeaec2', 14, .5); }
        for (let i = 0; i < 70; i++) { const t = a.rr(0, TAU), r = a.rr(18, 30), h = a.rr(.6, 3); a.box(Math.sin(t) * r, -2 + h / 2, Math.cos(t) * r, a.rr(1, 4), h, a.rr(1, 4), a.pick(['#a8a8bc', '#8a8aa0', '#c8c8d4']), 'stone', 0, t, 0); }
        a.far(0, -5, 0, 56, 6, 56, '#8a8aa0', 'stone');
        for (let i = 0; i < 90; i++) a.glow(a.rr(-60, 60), a.rr(4, 40), -55, .25, .25, .25, '#ffffff');
        for (const [w, h] of [[11, 7], [7, 11], [9.6, 9.6]]) a.glow(-20, 15, -46 - w * .01, w, h, 1, '#4a8ae8');            // home, hanging in the black
        for (const [x, y, w, h] of [[-22, 17, 3.6, 2.6], [-18.6, 13, 2.8, 3.4], [-21, 12, 2, 1.6]]) a.glow(x, y, -45.3, w, h, .2, '#6ac860');
        a.box(-13, 2.2, -13, .14, 3, .14, '#c8c8d8', 'metal'); a.box(-12, 3.3, -13, 1.9, 1.1, .1, '#d8483a', 'cloth');
      };
    }
    return map;
  }

  function tinyEvent(params, stage, R) {
    const info = { name: 'Giants for a Day', hint: 'Herd the tiny thieves into the basket', color: '#7ad8ff', speaker: 'Mayor Pip', intro: 4, finale: 4,
      line: 'Tiny crooks took our stew pot! Chase them into the basket, big ones!', easier: 'We corked their mouse holes. And their little legs are tired!', cheer: 'THE POT IS SAVED!' };
    const spots = Array.from({ length: 24 }, () => [(R() - .5) * 24, (R() - .5) * 20]);
    return mission(info, 23, M => {
      const S = M.S;            // 4 caught mask, 5 how many thieves, 6 last escape, 7..16 positions, 17..21 stunned until, 22 the cousins are out
      const view = [], bit = new Map();
      let alone = 0;
      let jackOn = false, jackPunch = 0;
      const clothes = ['#c83a4a', '#3a6ac8', '#4a9a4a', '#8a4ab8', '#d88a2a'];
      const thieves = clothes.map((c, i) => {
        const g = new THREE.Group(); M.root.add(g);
        const body = new THREE.Group(); g.add(body);
        model(body, (b, l) => {
          b.box(0, .5, 0, .46, .42, .34, c, 'cloth'); b.box(0, .34, 0, .5, .1, .38, '#3a2418', 'cloth');
          b.box(0, .92, 0, .54, .44, .46, '#8ac85a'); b.box(0, 1.16, -.02, .6, .22, .54, c, 'cloth'); b.box(0, 1.34, -.14, .3, .24, .3, c, 'cloth', -.5);
          b.box(0, .97, .235, .56, .13, .02, '#241420');
          for (const e of [-1, 1]) { l.box(e * .13, .97, .252, .1, .09, .02, '#ffffff'); b.box(e * .36, .98, 0, .24, .09, .08, '#8ac85a', 'plain', 0, 0, e * .35); b.box(e * .29, .52, .03, .11, .34, .13, c, 'cloth', 0, 0, e * .2); }
          b.box(0, .8, .25, .2, .05, .02, '#3a2430');
        });
        const legs = [-.13, .13].map(x => { const p = new THREE.Group(); p.position.set(x, .3, 0); body.add(p); model(p, b => { b.box(0, -.14, 0, .15, .28, .17, '#4a3a5a'); b.box(0, -.27, .06, .18, .1, .28, '#3a2418'); }); return p; });
        const pot = model(body, (b, l) => {
          if (params?.moon) { b.box(0, .08, 0, .9, .5, .7, '#ffd23d', 'sand'); b.box(0, .36, -.14, .6, .24, .4, '#ffe27a', 'sand'); for (const [x, y] of [[-.22, .1], [.2, .2], [.05, -.05]]) l.box(x, y, .36, .14, .14, .02, '#c89a20'); return; }
          b.box(0, 0, 0, .72, .46, .72, '#4a4a5a', 'metal'); b.box(0, 0, 0, .72, .46, .72, '#4a4a5a', 'metal', 0, PI / 4); b.box(0, .27, 0, .84, .09, .84, '#6a6a7a', 'metal');
          l.box(0, .33, 0, .6, .05, .6, '#ffb03a'); l.box(.14, .37, .1, .14, .08, .14, '#ff7a2a'); l.box(-.16, .37, -.08, .12, .08, .12, '#8ad84a');
          for (const e of [-1, 1]) b.box(e * .52, .08, 0, .14, .14, .3, '#6a6a7a', 'metal');
        });
        pot.position.y = 1.7;
        const stars = model(g, (b, l) => { for (let k = 0; k < 3; k++) { const t = k / 3 * TAU; l.box(Math.sin(t) * .4, 0, Math.cos(t) * .4, .14, .14, .14, '#ffe86a', 0, t, PI / 4); } }); stars.position.y = 1.55;
        const spotlight = marker(g, .55, c, 10); spotlight.position.y = .02;
        return { g, body, legs, pot, stars, spotlight, gait: i };
      });
      // the trap: a great wicker basket propped on a stick
      const trap = new THREE.Group(); trap.position.set(PEN.x, .8, PEN.z); M.root.add(trap);
      const basket = new THREE.Group(); trap.add(basket); basket.position.set(0, 0, -2.3);
      model(basket, b => {
        for (let k = 0; k < 4; k++) { const r = 2.3 - k * .36, y = k * .36; for (let i = 0; i < 14; i++) { const t = i / 14 * TAU; b.box(Math.sin(t) * r, y, Math.cos(t) * r + 2.3, r * .5, .3, .2, (i + k) % 2 ? '#c89848' : '#a87830', 'wood', 0, t); } }
        b.box(0, 1.5, 2.3, 1.9, .2, 1.9, '#b88838', 'wood'); b.box(0, 1.5, 2.3, 1.9, .18, 1.9, '#c89848', 'wood', 0, PI / 4);
        b.box(0, 1.72, 2.3, .6, .24, .24, '#8a5c28', 'wood');
      }, true);
      const stick = model(trap, b => { b.box(0, .85, 2.0, .18, 1.9, .18, '#7a5028', 'bark', .12); });
      const goal = marker(trap, 2.1, '#7aff9a', 24);
      const jar = model(M.root, b => { b.box(0, .1, 0, 2.4, .2, 1.4, '#a87830', 'wood'); for (let x = -1.1; x <= 1.1; x += .44) b.box(x, .65, .65, .08, 1.1, .08, '#6a6a7a', 'metal'); b.box(0, 1.22, .65, 2.4, .1, .14, '#8a8a9a', 'metal'); }, false, 5.4, .8, -13.6);
      const jack = new THREE.Group(); jack.position.set(JACK.x, .8, JACK.z); M.root.add(jack); jack.visible = false;
      model(jack, b => { b.box(0, .2, 0, 2.2, 2.2, 2.2, '#c83a8a', 'cloth'); for (const e of [-1, 1]) { b.box(e * 1.12, .2, 0, .06, .7, .7, '#ffd23d', 'plain', PI / 4); b.box(0, .2, e * 1.12, .7, .7, .06, '#ffd23d', 'plain', 0, 0, PI / 4); } });
      const clown = new THREE.Group(); jack.add(clown);
      model(clown, (b, l) => {
        for (let i = 0; i < 5; i++) b.box(0, 1.4 + i * .22, 0, .7 - (i % 2) * .2, .12, .7 - (i % 2) * .2, '#c8ccd8', 'metal');
        b.box(0, 2.95, 0, 1.2, 1.1, 1.1, '#fff4e8'); b.box(0, 3.62, 0, 1.3, .3, 1.2, '#3a5ad8', 'cloth');
        for (const e of [-1, 1]) { b.box(e * .5, 3.95, 0, .5, .6, .4, '#c83a8a', 'cloth', 0, 0, -e * .5); l.box(e * .72, 4.3, 0, .24, .24, .24, '#ffd23d'); l.box(e * .26, 3.1, .57, .2, .26, .04, '#2a1420'); }
        l.box(0, 2.84, .62, .28, .28, .1, '#ff4a5a'); l.box(0, 2.56, .57, .66, .14, .04, '#c8344a');
      });
      const glove = model(jack, b => { b.box(.9, 1.7, 0, 1.8, .2, .2, '#c8ccd8', 'metal'); b.box(2.1, 1.7, 0, .9, .8, .8, '#e8343a', 'cloth'); b.box(2.0, 2.15, .2, .4, .3, .35, '#e8343a', 'cloth'); });

      const n = () => S[5] || 3, caught = i => (S[4] >> i & 1) === 1, carrier = () => { for (let i = 0; i < n(); i++) if (!caught(i)) return i; return -1; };
      const posOf = i => ({ x: S[7 + i * 2], z: S[8 + i * 2] });
      M.begin = (t, P) => {
        S[5] = Math.min(5, 2 + Math.max(1, P.length));
        for (let i = 0; i < 5; i++) { const a = (i - (S[5] - 1) / 2) * .75; S[7 + i * 2] = Math.sin(a) * 9; S[8 + i * 2] = 2 - Math.cos(a) * 3; }
      };
      const count = () => { let c = 0; for (let i = 0; i < n(); i++) c += caught(i); return c; };
      // one climbs out of the basket
      function climbOut(t) {
        for (let i = n() - 1; i >= 0; i--) if (caught(i)) { S[4] &= ~(1 << i); S[7 + i * 2] = PEN.x + (i % 2 ? 3.6 : -3.6); S[8 + i * 2] = PEN.z + 2.5; S[17 + i] = t + .8; return true; }
        return false;
      }
      M.setback = () => {
        if (S[0] !== 1 || S[3]) return false;
        const t = ctx.time(); climbOut(t); climbOut(t); S[6] = t; M.fail();
        return true;
      };
      M.host = (dt, t, P, swings) => {
        const alive = M.alive(), rolls = alive.filter(p => M.rolled(p)), lead = carrier();
        // leave the basket unwatched and they help each other out of it
        if (count() > 0 && !alive.some(p => hyp(p.x - PEN.x, p.z - PEN.z) < 7)) { if ((alone += dt) > (M.easy() ? 14 : 8)) { alone = 0; climbOut(t); S[6] = t; } }
        else alone = 0;
        for (let i = 0; i < n(); i++) {
          if (caught(i)) continue;
          let x = S[7 + i * 2], z = S[8 + i * 2];
          for (const p of rolls) if (hyp(x - p.x, z - p.z) < 4.2) S[17 + i] = t + 1.1;
          for (const w of swings) {                        // BOO: a swing sends them scurrying
            const dx = x - w.x, dz = z - w.z, d = hyp(dx, dz);
            if (d < 4.6 && (dx * Math.sin(w.face ?? 0) + dz * Math.cos(w.face ?? 0)) > d * .25) { x += dx / d * 1.3; z += dz / d * 1.3; }
          }
          let vx = 0, vz = 0, fear = 0;
          for (const p of alive) { const dx = x - p.x, dz = z - p.z, d = Math.max(.3, hyp(dx, dz)); if (d < 6) { const k = (6 - d) / 6; vx += dx / d * k; vz += dz / d * k; fear = Math.max(fear, k); } }
          if (jackOn && jackPunch > 0 && hyp(x - JACK.x - 3, z - JACK.z) < 6) { vx += (PEN.x - x) * .12; vz += (PEN.z - z) * .12; fear = 1; }
          let speed = 0;
          const pd = hyp(x - PEN.x, z - PEN.z);
          if (fear > 0 && pd < 7) { const k = (7 - pd) / 7 * 1.6 + .35; vx += (PEN.x - x) / Math.max(.5, pd) * k; vz += (PEN.z - z) / Math.max(.5, pd) * k; }
          if (fear > 0) { speed = 3.3 + fear * 1.9; }
          else if (i === lead && !M.easy()) { const h = HOLES[(Math.floor(t / 8) + i) % 2]; vx = h[0] - x; vz = h[1] - z; speed = 1.6; }
          else { const s = spots[(Math.floor(t / 3 + i * 1.7) * 5 + i * 7) % 24]; vx = s[0] - x; vz = s[1] - z; speed = hyp(vx, vz) > .6 ? 1.7 : 0; }
          let m = hyp(vx, vz) || 1; vx /= m; vz /= m;
          if (fear < .05) { const d = hyp(x - PEN.x, z - PEN.z); if (d < 5) { vx += (x - PEN.x) / d * 1.5; vz += (z - PEN.z) / d * 1.5; speed = Math.max(speed, 1.2); } }
          // walls: slide along them and drift back toward the middle
          if (Math.abs(x) > 12.5 && vx * x > 0) { vx *= .1; vz += (vz >= 0 ? .8 : -.8) * (z > 10 ? -1 : z < -10 ? -1 : 1); }
          if (Math.abs(z) > 11.5 && vz * z > 0) { vz *= .1; vx += (vx >= 0 ? .8 : -.8) * (Math.abs(x) > 10 ? -1 : 1); }
          for (let j = 0; j < n(); j++) if (j !== i && !caught(j)) { const dx = x - S[7 + j * 2], dz = z - S[8 + j * 2], d = hyp(dx, dz); if (d < 1.4 && d > .01) { vx += dx / d * .6; vz += dz / d * .6; } }
          m = hyp(vx, vz) || 1;
          if (M.easy()) speed *= .72;
          if (t - S[1] > 110) speed *= clamp(1 - (t - S[1] - 110) / 180, .65, 1);    // little legs tire
          if (alive.length > 1) speed *= 1.1;
          if (t < S[17 + i]) speed = 0;
          // cornered: one dash back out between your ankles
          if (fear > 0 && Math.abs(x) > 11.5 && Math.abs(z) > 10.5 && -S[17 + i] < t && t >= S[17 + i]) S[17 + i] = -(t + 1.1);
          if (-S[17 + i] > t) { vx = -x; vz = -z * 1.15; m = hyp(vx, vz) || 1; speed = 6.2; }
          x = clamp(x + vx / m * speed * dt, -15, 15); z = clamp(z + vz / m * speed * dt, -14, 14);
          S[7 + i * 2] = x; S[8 + i * 2] = z;
          if (hyp(x - PEN.x, z - PEN.z) < 2.45) { S[4] |= 1 << i; }
          else if (i === lead && fear < .05 && !M.easy() && t - S[6] > 4 && HOLES.some(h => hyp(x - h[0], z - h[1]) < 1.2)) {
            S[6] = t; M.fail();                            // out one hole, in the other
            const other = x < 0 ? HOLES[1] : HOLES[0]; S[7 + i * 2] = other[0] * .9; S[8 + i * 2] = other[1];
          }
        }
        if (count() >= n()) {
          if (S[22]) M.win();
          else {                                             // their cousins burst out of the mouse holes
            S[22] = 1; S[4] = 0;
            for (let i = 0; i < 5; i++) { const h = HOLES[i % 2]; S[7 + i * 2] = h[0] * .85; S[8 + i * 2] = h[1] + (i - 2) * 1.6; S[17 + i] = t + 1.5 + i * .4; }
          }
        }
      };
      M.view = (dt, t, P) => {
        const me = P[0], c = S[0] ? count() : 0, lead = carrier();
        thieves.forEach((q, i) => {
          if (i >= n()) { q.g.visible = false; return; }
          q.g.visible = true;
          const got = caught(i), goal = got ? { x: 4.6 + (i % 5) * .46, z: -13.6 } : S[0] ? posOf(i) : { x: (i - 2) * 2, z: -1 };
          const v = view[i] ??= { x: goal.x, z: goal.z, yaw: 0 };
          const dx = goal.x - v.x, dz = goal.z - v.z, far = hyp(dx, dz);
          if (far > 5) { v.x = goal.x; v.z = goal.z; } else { v.x += dx * Math.min(1, dt * 11); v.z += dz * Math.min(1, dt * 11); }
          const speed = far < 5 && dt > 0 ? far * Math.min(1, dt * 11) / dt : 0;
          if (speed > .4) v.yaw = Math.atan2(dx, dz);
          q.gait += speed * dt * 5.5;
          q.g.position.set(v.x, townY(v.z) + (got ? .2 : 0), v.z); q.g.rotation.y = got ? 0 : v.yaw;
          q.g.scale.setScalar(got ? .75 : 1.12);
          q.legs.forEach((leg, k) => leg.rotation.x = speed > .4 ? Math.sin(q.gait + k * PI) * .9 : 0);
          q.body.position.y = speed > .4 ? Math.abs(Math.sin(q.gait)) * .12 : got ? Math.abs(Math.sin(t * 3 + i)) * .04 : 0;
          q.body.rotation.x = speed > 2 ? .22 : 0;
          q.pot.visible = i === lead && !S[3];
          q.pot.rotation.z = Math.sin(q.gait) * .12;
          q.stars.visible = !got && t < S[17 + i]; q.stars.rotation.y = t * 6;
          q.spotlight.visible = !got;
          // they bite ankles and shove past
          if (!got && S[0] === 1 && !S[3] && me.alive && t >= S[17 + i] && t > (bit.get(i) ?? 0)) {
            const d = hyp(me.x - v.x, me.z - v.z);
            if (d < .95 && Math.abs(me.y - townY(v.z)) < 1.2) { bit.set(i, t + 2); hurt(11, (me.x - v.x) / (d || 1), (me.z - v.z) / (d || 1), 13); float(me.x, me.y + 2.2, me.z, 'BITTEN!', '#ff6a5a'); }
          }
          if (speed > 2.4 && Math.random() < dt * .8) float(v.x, townY(v.z) + 1.9, v.z, i % 2 ? 'eek!' : 'help!', '#ffffff');
          if (speed > 1.5 && Math.random() < dt * 9) emit(v.x, townY(v.z) + .1, v.z, ['#ffffff', '#e8d8b0'], { n: 2, speed: 1, up: .8, life: .4, size: .1 });
        });
        M.watch('got', S[4], (v, o) => {
          if (v <= o) return;
          shake(.3); thud(); tune([659, 880, 1175], 'square', .08);
          float(PEN.x, 4.1, PEN.z, `GOTCHA ${c}/${n()}`, '#7aff9a'); confetti(PEN.x, 2.3, PEN.z, 40); ring(PEN.x, .8, PEN.z, '#7aff9a', 3, .5);
          jar.userData.clank = t;
        });
        const slam = jar.userData.clank !== undefined && t - jar.userData.clank < .9;
        basket.rotation.x = lerp(basket.rotation.x, slam || S[3] ? 0 : -.62, Math.min(1, dt * 16));
        stick.visible = !slam && !S[3];
        goal.rotation.y = t * .6; goal.visible = !S[3];
        M.watch('cousins', S[22], v => { if (v) { ctx.callout?.('THEIR COUSINS!'); ctx.say?.(info.speaker, 'Their cousins! Out of the mouse holes! Once more, big ones!', info.color); tune([400, 500, 400, 600], 'square', .1); } });
        M.watch('tired', S[0] === 1 && !S[3] && t > S[1] + 60 ? 1 : 0, v => { if (v) ctx.toast?.('The little thieves are getting tired!'); });
        M.watch('tip', S[0] === 1 && t > S[1] + 7 ? 1 : 0, v => { if (v) ctx.say?.(info.speaker, 'Scared crooks dive for cover. Chase them toward my basket!', info.color); });
        M.watch('escape', S[6], v => { if (!v) return; ctx.say?.(info.speaker, 'One got away! Keep somebody by the basket!', info.color); tune([400, 300, 200], 'sawtooth', .1); shake(.3); });
        if (M.easy()) M.watch('cork', 1, () => { for (const [x, z] of HOLES) { model(M.root, b => { for (let k = 0; k < 2; k++) b.box(0, .6, 0, .9, 1.3, 1.6 - k * .3, '#c89060', 'sand', k * PI / 4); b.box(.02, .6, 0, 1.0, .2, 1.7, '#8a5c34', 'wood'); }, false, x + (x < 0 ? -.3 : .3), 0, z); emit(x, 1, z, '#c89060', { n: 20, speed: 3 }); } });
        if (M.rolled({ peer: 'me-stomp', dodge: me.dodge }) && S[0] === 1) { ring(me.x, me.y, me.z, '#fff4c0', 4.2, .4); shake(.3); tone(90, 40, .25, 'sawtooth', .14); emit(me.x, .15, me.z, ['#e8d8b0', '#ffffff'], { n: 22, speed: 7, up: 1, life: .4 }); }
        if (!jackOn && ctx.has?.('joker_card')) { jackOn = true; jack.visible = true; ctx.toast?.('The Joker Card: a giant jack-in-the-box helps out!'); tune([523, 494, 523, 784], 'triangle'); confetti(JACK.x, 3, JACK.z, 60); }
        if (jackOn) {
          const k = t % 4.5;
          jackPunch = k < 1.1 ? 1 : 0;
          clown.position.y = Math.abs(Math.sin(t * 5)) * .18 + (jackPunch ? .5 : 0); clown.rotation.y = .7 + Math.sin(t * 2) * .3;
          glove.scale.x = jackPunch ? 1 + Math.sin(k / 1.1 * PI) * 1.9 : 1;
          M.watch('punch', jackPunch, v => { if (v) { boing(); float(JACK.x + 4, 3, JACK.z, 'BOING!', '#ff7ab8'); } });
        }
        if (S[3]) { const u = t - S[3]; basket.rotation.x = 0; if (Math.random() < dt * 16) confetti(Math.random() * 16 - 8, 6, -8 + Math.random() * 6, 8); thieves[0].pot.visible = false; if (!trap.userData.pot) { trap.userData.pot = thieves[0].pot.clone(); trap.add(trap.userData.pot); trap.userData.pot.visible = true; } trap.userData.pot.position.set(0, 2.2 + Math.min(2.6, u * 2), 1); trap.userData.pot.scale.setScalar(1 + Math.min(1.6, u)); trap.userData.pot.rotation.y = u * 2; }
      };
      M.camera = () => {
        const me = M.me();
        if (S[3]) return view3(14, .7, 0, 0, 3, -7);
        const [fx, fz] = lean(me, 0, -3.5, .4);
        return view3(14, .8, 0, fx, me.y, fz);
      };
      M.target = () => {
        const me = M.me();
        let best = null, d = 1e9;
        for (let i = 0; i < n(); i++) if (!caught(i)) { const p = posOf(i), k = hyp(p.x - me.x, p.z - me.z); if (k < d) { d = k; best = { x: p.x, y: townY(p.z), z: p.z }; } }
        return best ?? { x: PEN.x, y: .8, z: PEN.z };
      };
      M.hud = () => `${S[22] ? 'Cousins' : 'Thieves'} in the basket ${count()}/${n()}`;
    });
  }

  /* =====================================================================================
     4. SHADOW ECHO: your shadow repeats your walk 3 s late. It must fill the moon circle
        at the same moment a goblin stands at the bell. Nothing chases you: plan two steps.
     ===================================================================================== */
  const LAG = 3;
  // moon circle then bell, [x, y, z] each: close enough to walk (or spring) from one to the other in 3 s
  const ECHOES = [
    [[-5, 0, 4], [-13.25, 2.2, 0]], [[5, 0, -3], [13.25, 3, 1]], [[0, 0, -6], [0, 1.2, -13.8]], [[-6, 0, -7], [-2, 1.2, -13.8]],
    [[7, 0, 1], [13.25, 3, 2]], [[3.5, 1.2, -13.8], [5, 0, -6]], [[-6, 0, 7], [-13.25, 2.2, -1]], [[-3, 1.2, -13.8], [-7, 0, -8]]
  ];
  const SPRINGS = [[[-9.5, 0, 4], [-13.25, 2.2, 1.5]], [[9.5, 0, -4], [13.25, 3, -1.5]]];

  function shadowStage() {
    const map = {
      name: 'Shadow Echo', line: 'It does everything you did. A moment later.',
      theme: { sky: ['#080c26', '#3c4a86'], fog: [32, 100], sun: '#dce6ff', light: [.55, .6, .8], air: ['#c8d8ff', '#ffe8a0'], abyss: { type: 'stars', colors: ['#0c1030', '#26306a', '#e8f0ff'] } },
      floorY: -10,
      palette: { top: '#c4cade', side: '#6a6c94', under: '#40406a', trim: '#eef0ff', pattern: 'stone' },
      pieces: [
        { k: 'deck', x: 0, y: 0, z: 0, w: 22, d: 22, thick: 1.4 },
        // west and east galleries, each with its own stair; a three-step dais to the north
        { k: 'deck', x: -13.25, y: 2.2, z: -4, w: 4.5, d: 14 },
        { k: 'ramp', a: [-13.25, 0, 11], b: [-13.25, 2.2, 3], w: 4.5, look: 'stairs', flatA: 1.6, flatB: 1.6 },
        { k: 'deck', x: 13.25, y: 3, z: 3, w: 4.5, d: 12 },
        { k: 'ramp', a: [13.25, 0, -11], b: [13.25, 3, -3], w: 4.5, look: 'stairs', flatA: 1.6 },
        { k: 'deck', x: 0, y: .4, z: -11.5, w: 10, d: 1 }, { k: 'deck', x: 0, y: .8, z: -12.5, w: 10, d: 1 }, { k: 'deck', x: 0, y: 1.2, z: -14.25, w: 10, d: 2.5 },
        ...SPRINGS.map(([a, b]) => ({ k: 'pad', x: a[0], y: a[1], z: a[2], to: b, h: 2 }))
      ],
      start: [0, 0, 6], checkpoints: [[0, 0, 6]], marks: { boss: [0, 0, 0] }
    };
    map.art = a => {
      a.far(0, -8, 0, 19, 14, 19, '#2a2a4a', 'brick'); a.far(0, -17, 0, 14, 6, 14, '#222240', 'stone');
      // piers under the galleries and the dais
      for (const [x, z, h] of [[-13.25, -9, 2.2], [-13.25, -2, 2.2], [13.25, 1, 3], [13.25, 7.5, 3]]) { a.box(x, h - 6.2, z, 1.6, 10.6, 1.6, '#55557a', 'brick'); a.box(x, h - .95, z, 2.4, .5, 2.4, '#8a8cb4', 'stone'); }
      a.box(0, -4, -14.3, 8, 7, 2, '#55557a', 'brick');
      // a great moon dial set into the paving
      for (const [r, n, c] of [[10, 48, '#8890c0'], [6.4, 34, '#98a0cc'], [2.6, 20, '#8890c0']]) paintRing(a, 0, 0, 0, r, c, n, .8);
      for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; a.box(Math.sin(t) * 8.2, .01, Math.cos(t) * 8.2, .3, .012, 1.4, '#a8aed4', 'plain', 0, t); }
      for (let k = 0; k < 4; k++) a.box(0, .016 + k * .002, 0, 4.2, .012, 1.74, '#4a4e96', 'plain', 0, k * PI / 4);
      for (let k = 0; k < 4; k++) a.box(0, .03 + k * .001, 0, .5, .012, 3.4 - (k % 2) * 1.2, '#ffd86a', 'plain', 0, k * PI / 4);
      for (let x = -12; x <= 12; x += 6) { a.box(x, 4.2, -15.9, 1.6, 3.8, .1, '#7a3aa8', 'cloth'); a.glow(x, 4.8, -15.82, .6, .6, .04, '#ffe8a0', 0, 0, PI / 4); a.box(x, 6.2, -15.9, 2, .2, .2, '#c8a85a', 'metal'); }
      for (const e of [-1, 1]) for (let z = -15; z <= 15; z += 5) { a.box(e * 17.4, 1.2, z, 1.6, 4.6, 1.6, '#6a6c94', 'brick'); a.box(e * 17.4, 3.7, z, 2, .4, 2, '#c8ccec', 'stone'); lantern(a, e * 17.4, 3.9, z, '#ffd27a', .4); }
      for (let x = -15; x <= 15; x += 6) { a.box(x, 2.6, -16.8, 1.8, 7.4, 1.8, '#6a6c94', 'brick'); a.box(x, 6.5, -16.8, 2.3, .5, 2.3, '#c8ccec', 'stone'); if (x < 15) a.box(x + 3, 7.2, -16.8, 6, 1, 1.4, '#7a7ca8', 'brick'); }
      for (let x = -12; x <= 12; x += 12) { a.box(x, 10, -19, 4.4, 5, 3, '#4c4c78', 'brick'); a.box(x, 13, -19, 5, 1, 3.6, '#34345c', 'roof'); a.box(x, 14, -19, 3.4, 1, 2.6, '#34345c', 'roof'); a.box(x, 15, -19, 1.8, 1, 1.8, '#34345c', 'roof'); a.glow(x, 10, -17.45, 1, 1.8, .06, '#ffd27a'); }
      for (let k = 0; k < 4; k++) a.glow(-20, 26 + k * .001, -55 - k * .01, 15, 6.3, .4, '#e8eeff', 0, 0, k * PI / 4);
      mountains(a, 0, -26, 82, ['#1c2250', '#242a5c', '#181c44']);
      for (const [x, z] of [[-21, -10], [21, 4], [-22, 12], [22, -14]]) { a.box(x, -5, z, 2.4, 10, 2.4, '#40406a', 'stone'); tree(a, x, 0, z, 1.5, '#3a5a8a', '#2a2440'); }
      a.sparkle(0, 3, 0, 13, ['#c8d8ff', '#fff0a8'], 7, -.15);
    };
    return map;
  }

  function shadowEvent(params, stage, R) {
    const info = { name: 'Shadow Echo', hint: 'Shadow in the circle + a goblin at the bell', color: '#c8a8ff', speaker: 'Lamplighter Ode', intro: 4.5, finale: 4,
      line: 'Your shadow repeats you, three seconds late. Stand in the moon, then ring the bell!', easier: 'I turned up the wick: circles and bells are wider now.', cheer: 'EVERY SHADOW CAUGHT!' };
    const order = [...ECHOES.keys()];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.min(i, R() * (i + 1) | 0); [order[i], order[j]] = [order[j], order[i]]; }
    return mission(info, 8, M => {
      const S = M.S;            // 4 caught, 5 both held since, 6 how many needed, 7 last catch
      const hist = new Map(), ghosts = new Map();
      const pair = k => ECHOES[order[k % order.length]];
      const wide = () => (M.easy() ? 2.3 : 1.6);
      const near = (p, q, r) => hyp(p.x - q[0], p.z - q[2]) < r && Math.abs(p.y - q[1]) < 1.1;
      const past = (peer, t) => {                          // where that goblin was at time t
        const list = hist.get(peer);
        if (!list?.length || t < list[0].t) return null;
        let i = list.length - 1;
        while (i > 0 && list[i].t > t) i--;
        const a = list[i], b = list[Math.min(list.length - 1, i + 1)], u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
        return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u) };
      };
      const shadow = (peer, t) => (S[0] === 1 && t - LAG >= S[1] ? past(peer, t - LAG) : null);
      const shadowIn = (t, P, A) => P.some(p => { const s = p.alive && shadow(p.peer, t); return s && near(s, A, wide()); });
      const belled = (P, B) => P.some(p => p.alive && near(p, B, wide()));
      function shadowModel() {
        const g = new THREE.Group(); M.root.add(g);
        const body = new THREE.Group(); g.add(body);
        model(body, (b, l) => {
          const C = '#22123e', D = '#160a2c';
          b.box(0, .48, 0, .52, .46, .34, C); b.box(0, 1.02, 0, .72, .6, .6, C); b.box(0, 1.4, 0, .5, .2, .46, D);
          for (const e of [-1, 1]) { b.box(e * .5, 1.14, 0, .34, .14, .1, C, 'plain', 0, 0, e * .35); b.box(e * .34, .5, .04, .14, .38, .16, D, 'plain', 0, 0, e * .25); l.box(e * .17, 1.06, .31, .16, .11, .02, '#d8a8ff'); }
          l.box(0, .86, .305, .3, .05, .02, '#8a5ad8');
        });
        const legs = [-.14, .14].map(x => { const p = new THREE.Group(); p.position.set(x, .26, 0); body.add(p); model(p, b => b.box(0, -.12, .03, .18, .26, .26, '#160a2c')); return p; });
        const pool = model(g, (b, l) => { for (let k = 0; k < 3; k++) b.box(0, .02 + k * .003, 0, .9, .012, .48, '#3a1c6a', 'plain', 0, k * PI / 3); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; l.box(Math.sin(t) * .62, .03, Math.cos(t) * .62, .2, .02, .06, '#a05aff', 0, t); } });
        const dots = model(M.root, (b, l) => { l.box(0, 0, 0, .34, .34, .34, '#ffd23d', 0, PI / 4, PI / 4); l.box(0, -.2, 0, .5, .03, .5, '#ffb347', 0, PI / 4); });
        const trail = [dots, ...Array.from({ length: 8 }, () => { const d = dots.clone(); M.root.add(d); return d; })];
        return { g, body, legs, pool, trail, gait: 0, x: 0, z: 0, yaw: 0 };
      }
      // the moon circle on the floor
      const circle = new THREE.Group(); M.root.add(circle);
      const lit = model(circle, (b, l) => {
        for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; l.box(Math.sin(t) * 1.45, .05, Math.cos(t) * 1.45, .4, .03, .2, '#ffd23d', 0, t); }
        for (let k = 0; k < 4; k++) l.box(0, .024 + k * .003, 0, 2.2, .012, .9, '#ffe9a0', 0, k * PI / 4);
      });
      const dim = model(circle, (b, l) => { for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; l.box(Math.sin(t) * 1.45, .045, Math.cos(t) * 1.45, .34, .03, .2, i % 2 ? '#8a5ae0' : '#4a2a8a', 0, t); } for (let k = 0; k < 4; k++) b.box(0, .024 + k * .003, 0, 2.2, .012, .9, '#4a3a78', 'plain', 0, k * PI / 4); });
      // the bell: a ring to stand in under a golden bell on a bent post
      const bell = new THREE.Group(); M.root.add(bell);
      const ringOn = model(bell, (b, l) => { for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; l.box(Math.sin(t) * 1.1, .05, Math.cos(t) * 1.1, .4, .04, .18, '#7aff9a', 0, t); } });
      const ringOff = model(bell, (b, l) => { for (let i = 0; i < 18; i += 2) { const t = i / 18 * TAU; l.box(Math.sin(t) * 1.1, .048, Math.cos(t) * 1.1, .4, .04, .18, '#e8b83a', 0, t); } });
      const swing = new THREE.Group(); swing.position.set(0, 3.2, 0); bell.add(swing);
      model(swing, (b, l) => { b.box(0, -.15, 0, .12, .3, .12, '#8a8ab0', 'metal'); b.box(0, -.6, 0, .7, .6, .7, '#e8b83a', 'metal'); b.box(0, -.95, 0, .95, .16, .95, '#c8942a', 'metal'); l.box(0, -1.12, 0, .2, .2, .2, '#fff2a8'); });
      const pointer = arrow(M.root, '#ffd23d');
      const prisoner = shadowModel(); prisoner.pool.visible = false; prisoner.trail.forEach(d => d.visible = false);
      let shownAt = 0, caughtT = -9, caughtAt = null;

      M.begin = (t, P) => { S[6] = P.length > 1 ? 8 : 6; };
      M.host = (dt, t, P) => {
        if (t - Math.max(S[7], S[1]) > 40 * (S[2] + 1)) M.fail();       // stuck: everything gets wider
        if (t - S[7] < 1.2) return;
        const [A, B] = pair(S[4]);
        if (!(shadowIn(t, P, A) && belled(P, B))) { S[5] = 0; return; }
        if (!S[5]) S[5] = t;
        else if (t - S[5] >= .3) { S[4]++; S[7] = t; S[5] = 0; if (S[4] >= S[6]) M.win(); }
      };
      M.view = (dt, t, P) => {
        const me = P[0];
        for (const p of P) {
          let list = hist.get(p.peer);
          if (!list) hist.set(p.peer, list = []);
          list.push({ t, x: p.x, y: p.y, z: p.z });
          while (list.length > 2 && list[1].t < t - LAG - 1) list.shift();
        }
        const notes = !!ctx.has?.('thimble_notes');
        for (const [peer, q] of ghosts) if (!P.some(p => p.peer === peer)) { q.g.visible = false; q.trail.forEach(d => d.visible = false); }
        for (const p of P) {
          let q = ghosts.get(p.peer);
          if (!q) ghosts.set(p.peer, q = shadowModel());
          const s = !S[3] && p.alive ? shadow(p.peer, t) : null;
          q.g.visible = !!s;
          if (s) {
            const moved = hyp(s.x - q.x, s.z - q.z), v = dt > 0 ? moved / dt : 0;
            if (v > .5 && moved < 2) { q.yaw = Math.atan2(s.x - q.x, s.z - q.z); q.gait += moved * 3.4; }
            q.x = s.x; q.z = s.z;
            q.g.position.set(s.x, s.y, s.z); q.body.rotation.y = q.yaw; q.body.position.y = Math.sin(t * 6) * .04;
            q.legs.forEach((leg, k) => leg.rotation.x = v > .5 ? Math.sin(q.gait + k * PI) * .8 : 0);
            q.pool.rotation.y = t * 1.5;
            if (Math.random() < dt * 8) emit(s.x, s.y + .3, s.z, ['#7a3aca', '#2a1450'], { n: 2, speed: .6, up: 1, g: -1, life: .7, size: .12 });
          }
          // the thimble notes: the path your own shadow is about to take
          q.trail.forEach((d, k) => {
            const at = notes && p.peer === me.peer && s ? past(p.peer, t - LAG + .3 * (k + 1)) : null;
            d.visible = !!at;
            if (at) { d.position.set(at.x, at.y + .25 + Math.sin(t * 7 - k) * .05, at.z); d.scale.setScalar(1 - k * .07); }
          });
        }
        M.watch('noted', notes ? 1 : 0, v => { if (v) { ctx.toast?.('Thimble Notes: you can read where your shadow goes next!'); tune([784, 1046], 'triangle'); } });
        const [A, B] = pair(S[4] || 0), inA = shadowIn(t, P, A), atB = belled(P, B);
        if (S[4] !== shownAt) {
          if (S[4] > shownAt) { caughtT = t; caughtAt = pair(shownAt)[0]; const [x, y, z] = caughtAt; float(x, y + 3.6, z, `GOT ONE ${S[4]}/${S[6]}`, '#ffd23d'); shake(.35); thud(); tune([1046, 784, 1318], 'triangle'); ring(x, y, z, '#ffd23d', 3.4, .5); confetti(x, y + 2, z, 36); }
          shownAt = S[4];
        }
        const show = !S[3] && S[0] === 1;
        circle.position.set(A[0], A[1], A[2]); circle.scale.setScalar(wide() / 1.6);
        bell.position.set(B[0], B[1], B[2]);
        circle.visible = bell.visible = !S[3];
        lit.visible = inA; dim.visible = !inA; ringOn.visible = atB; ringOff.visible = !atB;
        swing.rotation.z = inA && atB ? Math.sin(t * 22) * .5 : atB ? Math.sin(t * 6) * .12 : 0;
        M.watch('ina', show && inA ? 1 : 0, v => { if (v) tune([660, 880], 'sine', .06, .07); });
        M.watch('atb', show && atB ? 1 : 0, v => { if (v) tone(1318, 1318, .3, 'triangle', .08); });
        const want = atB ? A : near(me, A, 2) || inA ? B : A;
        pointer.visible = show; pointer.position.set(want[0], want[1] + (want === B ? 4.2 : 2.4) + Math.sin(t * 5) * .2, want[2]);
        M.watch('tip', S[0] === 1 && t > S[1] + 9 && !S[4] ? 1 : 0, v => { if (v) ctx.say?.(info.speaker, 'Linger in the moon, then run to the bell. Your shadow lingers too!', info.color); });
        prisoner.g.visible = !!caughtAt && t - caughtT < 1.2;
        if (prisoner.g.visible) { prisoner.g.position.set(caughtAt[0], caughtAt[1] + (t - caughtT) * 2.4, caughtAt[2]); prisoner.body.rotation.y = t * 14; prisoner.body.scale.setScalar(Math.max(.1, 1 - (t - caughtT) * .7)); }
        if (S[3] && Math.random() < dt * 14) confetti(Math.random() * 20 - 10, 7, Math.random() * 16 - 8, 8);
      };
      M.camera = () => {
        const me = M.me(), [A, B] = pair(S[4] || 0);
        if (S[3]) return view3(20, .85, 0, 0, 1, -1);
        const [fx, fz] = lean(me, (A[0] + B[0]) / 2, (A[2] + B[2]) / 2, .35);
        return view3(14.5, 1, 0, fx, me.y, fz - .5);
      };
      M.target = () => { const me = M.me(), [A, B] = pair(S[4] || 0), q = hyp(me.x - A[0], me.z - A[2]) < 2 ? B : A; return { x: q[0], y: q[1], z: q[2] }; };
      M.hud = () => {
        const [A, B] = pair(S[4] || 0), P = ctx.party(), t = ctx.time();
        return `Shadows ${S[4]}/${S[6] || 6} · ${shadowIn(t, P, A) ? 'shadow IN' : 'shadow → moon'} · ${belled(P, B) ? 'bell HELD' : 'goblin → bell'}`;
      };
    });
  }

  /* =====================================================================================
     5. THE LAUNDRY UPDRAFT: chase the Duke's flying bloomers up the rooftops
     ===================================================================================== */
  const SNAGS = [[18, 4, 6], [5.5, 5.5, 5], [-21, 12, 0], [-20, 15, -19], [7.07, 19, -12.93], [0, 23, -39]];
  // a chimney bellows near each later snag: tread it and its puff blows the bloomers down into reach
  const BELLOWS = [null, [13, 4, 11], [-16, 12, 5], [-15, 15, -15], [1.99, 17.9, -10.2], [-3.5, 23, -35.5]];
  const ROOFS = [[0, 0, 26, 14, 10], [16, 4, 8, 10, 10], [-4, 7, 1, 8, 8], [-19, 12, 2, 10, 10], [-18, 15, -18, 10, 10], [0, 23, -38, 10, 8]];

  function laundryStage() {
    const map = {
      name: 'The Laundry Updraft', line: 'Those are the Duke’s best pair.',
      theme: { sky: ['#5a80e0', '#ffd4bc'], fog: [40, 130], sun: '#fff0d0', light: [.85, .75, .68], air: ['#ffffff', '#ffd8e8'], abyss: { type: 'cloud', colors: ['#d8a8c8', '#ffe0d4', '#ffffff'] } },
      floorY: -12,
      palette: { top: '#cc7456', side: '#a8543c', under: '#6e3a34', trim: '#ffe8cc', pattern: 'brick' },
      skins: { slate: { top: '#6a86b0', side: '#4a6090', under: '#32406a', trim: '#e8f0ff', pattern: 'stone' }, line: { top: '#c89a64', side: '#8a6038', under: '#5c3e26', trim: '#f4dcae', pattern: 'wood' }, white: { top: '#ece4da', side: '#c8b8b0', under: '#8a7a80', trim: '#ffffff', pattern: 'stone' } },
      pieces: [
        ...ROOFS.map(([x, y, z, w, d], i) => ({ k: 'deck', x, y, z, w, d, skin: i === 2 || i === 5 ? 'white' : i % 2 ? 'slate' : undefined, thick: .7 })),
        { k: 'ramp', a: [6.05, 0, 25.16], b: [16.95, 4, 11.84], w: 4, look: 'stairs', flatA: 1.6, flatB: 1.6 },
        { k: 'ramp', a: [12.32, 4, 8.72], b: [-1.32, 7, 1.28], w: 4, look: 'rope', skin: 'line', flatA: 1.6, flatB: 1.6 },
        { k: 'ramp', a: [-19, 12, -3], b: [-19, 15, -13], w: 4, look: 'stairs' },
        { k: 'ramp', a: [-14, 15, -19], b: [-9, 15, -19], w: 4, look: 'plank', skin: 'line' },
        { k: 'helix', x: 0, z: -20, r: 10, w: 4, y0: 15, y1: 23, a0: -PI / 2, sweep: PI * 1.5, look: 'stairs', skin: 'slate' },
        { k: 'ramp', a: [1.5, 23, -30], b: [1.5, 23, -34.5], w: 4, look: 'plank', skin: 'line' },
        { k: 'pad', x: -6, y: 7, z: 0, to: [-17, 12, 3], h: 3.4, kind: 'gust' },
        { id: 'cloud', k: 'pad', x: -5, y: 0, z: 23.5, to: [-5, 7, 3], h: 3, kind: 'gust', on: false }
      ],
      start: [0, 0, 28], checkpoints: [[0, 0, 28], [16, 4, 8], [-4, 7, 3], [-19, 12, 3], [-18, 15, -18], [0, 23, -38]],
      zones: [{ x: 0, y: 19, z: -20, r: 13, h: 5, yaw: 'path' }], marks: { boss: [0, 23, -38] }
    };
    map.art = a => {
      // a house under every roof terrace
      const walls = ['#f4d0a8', '#d8e4ec', '#f0c0b8', '#e8dcb8', '#c8d8c0', '#f4e4d0'];
      ROOFS.forEach(([x, y, z, w, d], i) => {
        const top = y - .72, c = walls[i], h = top + 16;
        a.box(x, top - h / 2, z, w - .7, h, d - .7, c, 'brick');
        a.box(x, top - .2, z, w - .2, .4, d - .2, '#fff0dc', 'stone');
        a.box(x, top - 3.4, z, w - .4, .3, d - .4, '#c89a8a', 'stone');
        for (let fy = top - 1.9; fy > -10; fy -= 3.1) for (let k = -1; k <= 1; k++) {
          const lit = (k + Math.floor(fy)) % 3 === 0;
          a.box(x + k * w * .27, fy, z + d / 2 - .34, 1.1, 1.5, .1, '#6a4a5a', 'wood');
          a.glow(x + k * w * .27, fy, z + d / 2 - .28, .8, 1.2, .05, lit ? '#ffd27a' : '#8ac8e8');
          a.box(x + k * w * .27, fy - .86, z + d / 2 - .22, 1.3, .16, .3, '#fff0dc', 'stone');
        }
      });
      // washing lines strung between the houses, well under every walkway
      const shirt = ['#ff6a7a', '#5ac8ff', '#ffd23d', '#7ae08a', '#ffffff', '#c88aff'];
      const lines = [[[-4, -3, 27], [-4, 1.6, 4]], [[12, 0, 20], [2, 2.6, 12]], [[-8, 3.6, 1], [-16, 6.5, 8]], [[14, -.6, 4], [2, 1.4, -10]], [[-14, 7, -5], [-7, 9.5, -12]]];
      for (const [p, q] of lines) {
        const len = hyp(q[0] - p[0], q[2] - p[2]), yaw = Math.atan2(q[0] - p[0], q[2] - p[2]), n = Math.floor(len / 2.2);
        a.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, .06, .06, hyp(len, q[1] - p[1]), '#8a7a6a', 'cloth', -Math.atan2(q[1] - p[1], len), yaw);
        for (let i = 0; i < n; i++) {
          const u = (i + .6) / n, x = lerp(p[0], q[0], u), y = lerp(p[1], q[1], u), z = lerp(p[2], q[2], u), c = a.pick(shirt);
          a.box(x, y - .55, z, .09, 1, a.rr(.7, 1.3), c, 'cloth', 0, yaw); a.box(x, y - .2, z, .1, .28, 1.7, c, 'cloth', 0, yaw); a.box(x, y + .02, z, .14, .18, .1, '#8a5c34', 'wood', 0, yaw);
        }
      }
      // chimneys outside the walking room
      for (const [x, y, z] of [[9, 0, 30], [22.6, 4, 2], [-10, 0, 30], [-26, 12, 8], [-26, 15, -22], [7, 23, -43], [-7, 23, -43]]) {
        a.box(x, y - 6, z, 1.6, 15, 1.6, '#a8544a', 'brick'); a.box(x, y + 1.7, z, 2, .4, 2, '#6e3a34', 'stone'); a.box(x, y + 2.15, z, .8, .6, .8, '#4a3040', 'metal'); a.smoke(x, y + 2.8, z, ['#ffffff', '#e8e0f0'], 1.2);
      }
      // the bell tower the stairs wind round
      const tx = 0, tz = -20;
      a.box(tx, 4, tz, 8.4, 40, 8.4, '#e8d4bc', 'brick'); a.box(tx, 4, tz, 7.6, 39.8, 7.6, '#d8bca4', 'brick', 0, PI / 4);
      for (let y = 2; y < 22; y += 5) a.box(tx, y, tz, 9, .4, 9, '#fff0dc', 'stone');
      a.box(tx, 24.4, tz, 10, .9, 10, '#fff0dc', 'stone');
      for (const [x, z] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) a.box(tx + x, 26.8, tz + z, 1.2, 4, 1.2, '#e8d4bc', 'brick');
      a.box(tx, 27.6, tz, .3, .3, 7, '#6a4428', 'wood'); a.box(tx, 26.2, tz, 2.6, 2.2, 2.6, '#e8b83a', 'metal'); a.box(tx, 25.1, tz, 3.2, .4, 3.2, '#c8942a', 'metal');
      for (let i = 0; i < 6; i++) a.box(tx, 29.2 + i * .9, tz, 9.6 - i * 1.55, .95, 9.6 - i * 1.55, i % 2 ? '#3a78a8' : '#4a8ab8', 'roof');
      a.glow(tx, 35, tz, .5, 1.2, .5, '#ffd23d');
      for (let k = 0; k < 4; k++) { const t = k * PI / 2; a.glow(tx + Math.sin(t) * 4.23, 20.6, tz + Math.cos(t) * 4.23, 2.6, 2.6, .06, '#fff8e8', 0, t); a.box(tx + Math.sin(t) * 4.3, 21.1, tz + Math.cos(t) * 4.3, .16, 1.1, .04, '#3a2a3a', 'plain', 0, t); }
      for (const [x, y, z] of [[26, -2, -14], [-30, 2, -6], [24, 6, -34], [-22, 8, -38], [22, -6, 28], [-24, -6, 26]]) { a.box(x, y - 8, z, 5, 16, 5, a.pick(walls), 'brick'); a.box(x, y + .5, z, 5.8, 1, 5.8, '#c85a48', 'roof'); a.box(x, y + 1.5, z, 4, 1, 4, '#c85a48', 'roof'); a.box(x, y + 2.5, z, 2.2, 1, 2.2, '#c85a48', 'roof'); }
      mountains(a, -6, -18, 90, ['#9a88c0', '#a896c8', '#8a7ab4'], '#fff4f4');
      clouds(a, 11, 0, 14, -8, 58, '#ffffff'); clouds(a, 7, 0, 30, -8, 72, '#ffe4ec');
    };
    return map;
  }

  function laundryEvent() {
    const info = { name: 'The Laundry Updraft', hint: 'Climb after the bloomers and bonk them', color: '#ff8aa8', speaker: 'Washer Wenda', intro: 4, finale: 4,
      line: 'The Duke’s bloomers blew away! Climb up and whack them where they snag.', easier: 'I greased the bellows. One puff lasts much longer now.', cheer: 'BLOOMERS RECOVERED!' };
    return mission(info, 11, M => {
      const S = M.S;            // 4 which snag, 5 bonks there, 6 bonks needed, 7 when it took off, 9 blown down until, 10 when this snag began
      const at = { x: 18, y: 6, z: 6 }, lastHit = new Map();
      let cloudOn = false, wob = 0, lift = 0;
      const low = t => !BELLOWS[S[4]] || t < S[9];
      const pants = new THREE.Group(); M.root.add(pants); pants.scale.setScalar(1.35);
      const inner = new THREE.Group(); pants.add(inner);
      model(inner, (b, l) => {
        b.box(0, .62, 0, 1.9, .28, .8, '#e8405a', 'cloth'); b.box(0, .8, 0, 1.96, .12, .86, '#ffffff', 'cloth');
        b.box(0, .22, 0, 1.8, .56, .74, '#fff4ec', 'cloth');
        for (let i = 0; i < 4; i++) b.box(-.66 + i * .44, .22, 0, .18, .565, .75, '#ff7a8a', 'cloth');
        for (const [x, y] of [[-.45, .3], [.45, .14]]) { l.box(x, y, .39, .26, .2, .03, '#e8204a'); l.box(x - .08, y + .12, .39, .14, .14, .03, '#e8204a'); l.box(x + .08, y + .12, .39, .14, .14, .03, '#e8204a'); }
        l.box(0, .62, .42, .24, .2, .06, '#ffd23d', 0, 0, PI / 4);
      });
      const legs = [-.48, .48].map((x, i) => {
        const p = new THREE.Group(); p.position.set(x, -.04, 0); inner.add(p);
        model(p, b => { b.box(0, -.34, 0, .78, .66, .66, '#fff4ec', 'cloth'); b.box(-.18, -.34, 0, .18, .665, .67, '#ff7a8a', 'cloth'); b.box(.18, -.34, 0, .18, .665, .67, '#ff7a8a', 'cloth'); b.box(0, -.74, 0, .92, .2, .8, '#ffffff', 'cloth'); b.box(i ? .1 : -.1, -.9, .1, .3, .14, .5, '#ffffff', 'cloth'); });
        return p;
      });
      const halo = marker(M.root, 1.5, '#ff8aa8', 18), pointer = arrow(M.root, '#ff8aa8');
      const peg = model(M.root, b => { for (const e of [-1, 1]) b.box(e * .12, 0, 0, .16, 1.1, .24, '#c89858', 'wood', 0, 0, e * .06); b.box(0, .1, 0, .46, .14, .3, '#8a8a9a', 'metal'); }); peg.scale.setScalar(.8);
      const puff = model(M.root, b => { for (const [x, y, z, s] of [[0, 0, 0, 1.3], [-.8, .1, .1, .8], [.8, .05, -.1, .9], [.1, .3, -.2, .8]]) b.box(x, y, z, s, s * .6, s * .8, '#ffffff', 'snow'); });
      // the bellows: a fat accordion with a brass nozzle
      const bellows = BELLOWS.map(q => {
        if (!q) return null;
        const g = new THREE.Group(); g.position.set(...q); M.root.add(g);
        const bag = new THREE.Group(); g.add(bag);
        model(bag, b => { for (let i = 0; i < 4; i++) b.box(0, .16 + i * .2, 0, 1.3 - (i % 2) * .34, .2, 1.3 - (i % 2) * .34, i % 2 ? '#6a3a2a' : '#a85a3a', 'cloth'); b.box(0, .98, 0, 1.44, .14, 1.44, '#c89858', 'wood'); });
        model(g, b => { b.box(0, .14, .95, .3, .26, .7, '#e8b83a', 'metal'); b.box(0, .06, 0, 1.5, .1, 1.5, '#8a5c34', 'wood'); });
        const mk = marker(g, 1.15, '#ffd23d');
        return { g, bag, mk, q };
      });
      const snag = k => ({ x: SNAGS[k][0], y: SNAGS[k][1], z: SNAGS[k][2] });
      const flying = t => t - S[7] < 2.2;
      M.begin = (t, P) => { S[4] = 0; S[6] = P.length > 1 ? 5 : 4; S[7] = -9; S[9] = -9; S[10] = t; };
      M.host = (dt, t, P, swings) => {
        const k = S[4], b = BELLOWS[k];
        if (flying(t)) return;
        const s = snag(k);
        if (t - S[10] > 50 * (S[2] + 1)) M.fail();
        if (b && M.alive().some(p => hyp(p.x - b[0], p.z - b[2]) < 1.5 && Math.abs(p.y - b[1]) < 1.3)) S[9] = t + (M.easy() ? 11 : 6) * (ctx.has?.('pocket_cloud') ? 1.6 : 1);
        for (const w of swings) {
          if (!low(t) || t - (lastHit.get(w.peer) ?? -9) < .35 || hyp(w.x - s.x, w.z - s.z) > 3 || Math.abs(w.y - s.y) > 2) continue;
          lastHit.set(w.peer, t); S[5]++;
          if (S[5] >= S[6] - (M.easy() ? 1 : 0)) {
            S[5] = 0;
            if (k >= SNAGS.length - 1) { M.win(); return; }
            S[4] = k + 1; S[7] = t; S[9] = -9; S[10] = t;
            return;
          }
        }
      };
      M.view = (dt, t, P) => {
        const k = S[4], s = snag(k), me = P[0];
        if (!cloudOn && ctx.has?.('pocket_cloud')) {
          cloudOn = true; ctx.layers.set('cloud', { on: true }); ctx.toast?.('The Pocket Cloud: longer puffs, and a lift from the start!'); tune([659, 880, 1318], 'sine');
          emit(-5, .4, 23.5, ['#ffffff', '#c8e8ff'], { n: 40, speed: 4, up: 3 });
        }
        const u = clamp((t - S[7]) / 2.2, 0, 1), from = k > 0 ? snag(k - 1) : s;
        // fly from the last snag in a looping arc, then flap where caught
        const same = from.x === s.x && from.z === s.z;
        at.x = lerp(from.x, s.x, smooth(u)) + (same && u < 1 ? Math.sin(u * TAU) * 4 : 0);
        at.z = lerp(from.z, s.z, smooth(u)) + (same && u < 1 ? (1 - Math.cos(u * TAU)) * 2 : 0);
        lift = lerp(lift, u >= 1 && !low(t) ? 3.6 : 0, Math.min(1, dt * 4));
        at.y = lerp(from.y, s.y, smooth(u)) + 2 + lift + Math.sin(u * PI) * 4;
        wob = Math.max(0, wob - dt * 3);
        if (S[3]) {
          const v = clamp((t - S[3]) / 1.4, 0, 1);
          pants.position.set(s.x, s.y + 2.4 + Math.sin(v * PI) * 1.5 - v * .8, s.z + v * .5); inner.rotation.set(0, v * TAU * 2, 0);
          if (Math.random() < dt * 18) confetti(s.x + Math.random() * 8 - 4, s.y + 5, s.z + Math.random() * 6 - 3, 9);
        } else {
          pants.position.set(at.x, at.y + Math.sin(t * 3.4) * .2, at.z);
          inner.rotation.set(Math.sin(t * 5) * .14 + (u < 1 ? u * TAU * 2 : 0), Math.sin(t * 1.3) * .5, Math.sin(t * 7) * (.14 + wob * .5));
          inner.scale.setScalar(1 + wob * .25);
        }
        legs.forEach((l, i) => { l.rotation.x = Math.sin(t * (u < 1 ? 16 : 8) + i * 2) * (u < 1 ? .9 : .4); l.rotation.z = (i ? 1 : -1) * (.12 + Math.sin(t * 5 + i) * .1); });
        halo.visible = pointer.visible = !S[3] && u >= 1 && S[0] === 1;
        halo.position.set(s.x, s.y + .02, s.z); halo.rotation.y = t * 2;
        pointer.position.set(s.x, s.y + 4.4 + Math.sin(t * 5) * .2, s.z);
        bellows.forEach((q, i) => {
          if (!q) return;
          const mine = i === k && !S[3], pressed = mine && t < S[9];
          q.g.visible = i >= k;
          q.bag.scale.y = lerp(q.bag.scale.y, pressed ? .35 : 1 + (mine ? Math.sin(t * 5) * .08 : 0), Math.min(1, dt * 9));
          q.mk.visible = mine && !pressed; q.mk.rotation.y = t * 2;
          if (mine && !low(t) && u >= 1) pointer.position.set(q.q[0], q.q[1] + 3 + Math.sin(t * 5) * .2, q.q[2]);
        });
        M.watch('puff', !S[3] && BELLOWS[k] && t < S[9] ? 1 : 0, v => { if (v) { const b = BELLOWS[k]; tone(90, 500, .5, 'sine', .14); emit(b[0], b[1] + 1.4, b[2], ['#ffffff', '#c8e8ff'], { n: 30, speed: 3, up: 8, g: -1 }); float(at.x, at.y + 1.6, at.z, 'FWOOMP!', '#c8e8ff'); } });
        M.watch('high', !S[3] && u >= 1 && BELLOWS[k] ? k : 0, v => { if (v === 1) ctx.say?.(info.speaker, 'Too high to reach! Tread that bellows to puff them down.', info.color); });
        peg.visible = !S[3] && u >= 1 && k < SNAGS.length - 1; peg.position.set(at.x, at.y + 1.1 + Math.sin(t * 3.4) * .2, at.z);
        puff.visible = cloudOn && !S[3]; puff.position.set(at.x, at.y - 1.35 + Math.sin(t * 2) * .1, at.z);
        M.watch('bonk', S[5] + S[4] * 20, (v, o) => { if (v <= o) return; wob = 1; pop(); tone(500, 900, .12, 'triangle', .1); emit(at.x, at.y, at.z, ['#ff8aa8', '#ffffff'], { n: 16, speed: 4 }); float(at.x, at.y + 1.6, at.z, v % 20 ? 'THWAP!' : 'AWAY!', '#ffffff'); });
        M.watch('flew', S[7], v => { if (v > 0) { tune([523, 659, 880, 1175], 'sine', .07); emit(at.x, at.y, at.z, ['#ffffff', '#c8e8ff'], { n: 24, speed: 4, up: 2 }); } });
        if (S[0] === 1 && !S[3] && Math.random() < dt * 10) emit(at.x, at.y - .6, at.z, ['#ffffff', '#ffe0ec'], { n: 1, speed: .5, up: .2, g: .6, life: 1.2, size: .1 });
      };
      M.camera = () => {
        const me = M.me();
        if (S[3]) { const s = snag(SNAGS.length - 1); return view3(9.5, .42, .35, s.x, s.y + 1.4, s.z + .8); }
        const d = hyp(at.x - me.x, at.z - me.z), k = d < 24 ? .32 : .12;
        const helix = me.y > 15.4 && hyp(me.x, me.z + 20) < 13 && me.z > -33;
        const [fx, fz] = lean(me, at.x, at.z, k);
        return view3(helix ? 11.5 : 12, helix ? .62 : .68, undefined, fx, me.y + clamp((at.y - me.y) * .18, -1.5, 1.5) + .8, fz);
      };
      M.target = () => { const k = S[4] || 0, b = BELLOWS[k]; return b && !low(ctx.time()) ? { x: b[0], y: b[1], z: b[2] } : snag(k); };
      M.hud = () => S[3] ? 'Got them!' : !low(ctx.time()) ? `Snag ${S[4] + 1}/${SNAGS.length} · tread the bellows!` : `Snag ${S[4] + 1}/${SNAGS.length} · bonks ${S[5]}/${Math.max(1, (S[6] || 3) - (M.easy() ? 1 : 0))}`;
    });
  }

  /* =====================================================================================
     6. BATH TIME ESCAPE: climb the great drain before the bathwater reaches you
     ===================================================================================== */
  // two soap rafts, each rides the water you pump: [from angle, to angle, from radius, to radius, from y, to y]
  const SOAP = [{ a0: PI * 1.55, a1: PI * 1.1, r0: 14, r1: 14, y0: 7, y1: 10.5 }, { a0: PI * .55, a1: PI * .55, r0: 14, r1: 8.2, y0: 17.5, y1: 22 }];
  const soapAt = (i, y) => { const q = SOAP[i], u = clamp((y - q.y0) / (q.y1 - q.y0), 0, 1); return around(lerp(q.r0, q.r1, u), lerp(q.a0, q.a1, u), lerp(q.y0, q.y1, u)); };

  function drainStage(params) {
    const map = {
      name: 'Bath Time Escape', line: 'The only way out is up, and the stairs stop halfway.',
      theme: { sky: ['#1c4a70', '#a8ece4'], fog: [36, 110], sun: '#f0ffff', light: [.72, .82, .85], air: ['#ffffff', '#a8f0ff'], abyss: { type: 'water', colors: ['#1a5a80', '#2a8aa8', '#c8ffff'] } },
      floorY: -9,
      palette: { top: '#d88a4e', side: '#a85c34', under: '#6e3c2a', trim: '#ffd8a0', pattern: 'metal' },
      skins: { china: { top: '#eef4f4', side: '#b8d0d8', under: '#7a98a8', trim: '#ffffff', pattern: 'stone' }, soap: { top: '#f4a8c0', side: '#d87a9a', under: '#a8506a', trim: '#ffe0ea', pattern: 'snow' } },
      pieces: [
        { k: 'deck', x: 0, y: 0, z: 14, w: 10, d: 8, skin: 'china', thick: 1 },
        ...HELIX.map(h => ({ k: 'helix', x: 0, z: 0, r: 10, w: 4.6, y0: h.y0, y1: h.y1, a0: h.a0, sweep: h.sweep })),
        { k: 'disc', x: 0, y: 22, z: 0, r: 6, skin: 'china' },
        { k: 'column', x: 0, z: 0, r: 3.2, y0: -9, y1: 21.4 },
        ...GRATES.map((g, i) => ({ id: 'grate' + i, k: 'block', x: around(10, g.th)[0], z: around(10, g.th)[2], w: 5, d: .5, y0: g.y - .25, y1: g.y + 3, yaw: g.th - PI / 2, hide: true })),
        ...SOAP.map((q, i) => { const [x, y, z] = soapAt(i, q.y0); return { id: 'soap' + i, k: 'deck', x, y, z, w: 5, d: 5, skin: 'soap', thick: .8 }; })
      ],
      start: [0, 0, 16], checkpoints: [[0, 0, 14], around(10, PI * 1.02, 10.5), [0, 22, 4]], marks: { boss: [0, 22, 0] }
    };
    map.art = a => {
      // the tiled walls of an enormous bathtub
      for (let i = 0; i < 40; i++) {
        const t = i / 40 * TAU, x = Math.sin(t) * 30, z = Math.cos(t) * 30;
        for (let k = 0; k < 8; k++) a.far(x, -8 + k * 4.6, z, 4.76, 4.56, 1, (i + k) % 2 ? '#d8f0f0' : '#a8dce0', 'plain', 0, t);
        a.far(x * .985, 28.6, z * .985, 4.7, 1, 1.6, '#f8ffff', 'stone', 0, t);
        a.far(x * .994, 5.6, z * .994, 4.7, .5, 1.1, '#3a9ab0', 'plain', 0, t);
        if (i % 5 === 0) a.far(x * .975, -9 + 20, z * .975, .7, 40, .7, '#8ab8c0', 'metal', 0, t);
      }
      // the great central drainpipe with collars, and the tap far above
      for (let y = -6; y < 21; y += 4) { a.box(0, y, 0, 7.2, .7, 3.2, '#ffc890', 'metal'); a.box(0, y + .004, 0, 7.2, .69, 3.2, '#ffc890', 'metal', 0, PI / 2); a.box(0, y - .004, 0, 7.2, .68, 3.2, '#f0b478', 'metal', 0, PI / 4); a.box(0, y + .008, 0, 7.2, .67, 3.2, '#f0b478', 'metal', 0, -PI / 4); }
      for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + .5; a.glow(Math.sin(t) * 3.24, 3 + i * 3.1, Math.cos(t) * 3.24, .5, .9, .08, '#8af0e8', 0, t); }
      a.far(0, 34, -20, 3.4, 3.4, 16, '#c8d8e0', 'metal'); a.far(0, 34, -29, 3, 14, 3, '#b8c8d0', 'metal'); a.far(0, 32, -12.6, 4, 2.4, 3, '#d8e8f0', 'metal');
      for (const e of [-1, 1]) { a.far(e * 6, 33, -26, 1.4, 5, 1.4, '#c8d8e0', 'metal'); a.far(e * 6, 36, -26, 6, 1.2, 1.2, '#f0f8ff', 'metal'); a.far(e * 6, 36, -26, 1.2, 1.2, 6, '#f0f8ff', 'metal'); a.far(e * 6, 36.8, -26, 1.4, .6, 1.4, e < 0 ? '#e85a6a' : '#5a9ae8'); }
      // shelves on the walls: bottles and a giant toothbrush
      for (const [t, y, c] of [[2.4, 8, '#e87aa8'], [4, 15, '#8ae86a'], [1.2, 18, '#ffd23d'], [5.3, 6, '#8a8af0'], [3.1, 24, '#ff9a5a']]) {
        const x = Math.sin(t) * 28.2, z = Math.cos(t) * 28.2;
        a.far(x, y, z, 7, .6, 3, '#f8ffff', 'stone', 0, t);
        a.far(x - Math.cos(t) * 1.6, y + 2.2, z + Math.sin(t) * 1.6, 1.8, 3.8, 1.4, c, 'plain', 0, t); a.far(x - Math.cos(t) * 1.6, y + 4.6, z + Math.sin(t) * 1.6, .8, 1, .8, '#ffffff', 'plain', 0, t);
        a.far(x + Math.cos(t) * 1.4, y + 1.2, z - Math.sin(t) * 1.4, 2.4, 1.8, 1.8, '#fff4e0', 'snow', 0, t);
      }
      for (let i = 0; i < 26; i++) a.sparkle(a.rr(-18, 18), a.rr(2, 26), a.rr(-18, 18), 1, ['#ffffff', '#c8f8ff'], .7, .5);
    };
    if (params?.choco) map.art = a => {                   // brick vat walls, fat brown pipes and a tap pouring into it all
      for (let i = 0; i < 40; i++) {
        const t = i / 40 * TAU, x = Math.sin(t) * 30, z = Math.cos(t) * 30;
        for (let k = 0; k < 8; k++) a.far(x, -8 + k * 4.6, z, 4.76, 4.56, 1, (i + k) % 2 ? '#8a4a2a' : '#6e3820', 'brick', 0, t);
        a.far(x * .985, 28.6, z * .985, 4.7, 1, 1.6, '#ffe8c8', 'stone', 0, t);
        a.far(x * .994, 5.6, z * .994, 4.7, .8, 1.1, '#ffd23a', 'metal', 0, t);
        if (i % 5 === 0) a.far(x * .97, 11, z * .97, 1.4, 40, 1.4, '#c87a3a', 'metal', 0, t);
      }
      for (let y = -6; y < 21; y += 4) { a.box(0, y, 0, 7.2, .7, 3.2, '#ffc890', 'metal'); a.box(0, y + .004, 0, 7.2, .69, 3.2, '#ffc890', 'metal', 0, PI / 2); a.box(0, y - .004, 0, 7.2, .68, 3.2, '#f0b478', 'metal', 0, PI / 4); a.box(0, y + .008, 0, 7.2, .67, 3.2, '#f0b478', 'metal', 0, -PI / 4); }
      a.far(0, 34, -20, 3.4, 3.4, 16, '#c87a3a', 'metal'); a.far(0, 34, -29, 3, 14, 3, '#a8622a', 'metal'); a.far(0, 32, -12.6, 4, 2.4, 3, '#d88a4a', 'metal');
      a.far(0, 13, -12.6, 1.6, 36, 1.6, '#7a4420', 'sand');                                                               // the tap that will not stop
      for (const e of [-1, 1]) { a.far(e * 6, 33, -26, 1.4, 5, 1.4, '#c87a3a', 'metal'); a.far(e * 6, 36, -26, 6, 1.2, 1.2, '#ff6a5a', 'metal'); a.far(e * 6, 36, -26, 1.2, 1.2, 6, '#ff6a5a', 'metal'); }
      for (const [t, y, c] of [[2.4, 8, '#ff8ab8'], [4, 15, '#8ae86a'], [1.2, 18, '#ffd23d'], [5.3, 6, '#f4f0ff'], [3.1, 24, '#ff9a5a']]) {          // shelves of sweets
        const x = Math.sin(t) * 28.2, z = Math.cos(t) * 28.2;
        a.far(x, y, z, 7, .6, 3, '#c8905a', 'wood', 0, t);
        for (const e of [-2, 0, 2]) a.far(x + Math.cos(t) * e, y + 1.3, z - Math.sin(t) * e, 1.5, 2, 1.5, e ? c : '#fff4e0', 'snow', 0, t);
      }
    };
    return map;
  }

  function drainEvent(params) {
    const info = { name: 'Bath Time Escape', hint: 'Open grates, pump water, ride the soap', color: '#6ae8ff', speaker: 'Drip the Plumber', intro: 4, finale: 4.5,
      line: 'The stairs stop halfway! Hop on the soap and whack its tap to float up.', easier: 'I fitted a bigger tap. Every whack pumps more water now.', cheer: 'PLUG PULLED!' };
    return mission(info, 14, M => {
      const S = M.S;            // 4 water height, 5,6 valve bonks, 7 plug bonks, 8 needed, 9,10 soap pumps, 11 straggler waiting since, 12 last progress, 13 the rising tide
      let water = -3.5, washed = -9, warned = false;
      // a spot on the stairs just above the tide
      const above = tide => {
        const y = tide + 1.7, on = (h, yy) => { const th = h.a0 + .25 + clamp((yy - h.y0) / (h.y1 - h.y0), 0, 1) * (h.sweep - .5); return around(10, th, helixY(h, th)); };
        if (y <= HELIX[0].y1) return on(HELIX[0], Math.max(.3, y));
        if (y <= HELIX[1].y1) return on(HELIX[1], Math.max(HELIX[1].y0 + .2, y));
        return [0, 22, 4];
      };
      const soapY = [7, 17.5], soapSet = [7, 17.5];
      const pumps = () => Math.max(2, (M.solo() ? 6 : 7) - (M.easy() ? 1 : 0) - (ctx.has?.('pocket_cloud') ? 2 : 0));
      const aboard = (p, i) => { const [x, y, z] = soapAt(i, soapY[i]); return Math.abs(p.x - x) < 2.8 && Math.abs(p.z - z) < 2.8 && Math.abs(p.y - y) < 1.4; };
      const open = [false, false], lastHit = new Map();
      const sea = new THREE.Group(); M.root.add(sea);
      model(sea, (b, l) => {
        for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
          const x = i * 6.4, z = j * 6.4;
          if (hyp(x, z) > 31) continue;
          b.box(x, -.5 + ((i + j) & 1) * .006, z, 6.42, 1, 6.42, (i + j) & 1 ? '#2a9ab8' : '#32a8c4', 'sand');
        }
        for (let i = 0; i < 90; i++) { const t = i * 2.39, r = 4 + (i * 7.3) % 22; l.box(Math.sin(t) * r, .03 + i % 3 * .004, Math.cos(t) * r, .5 + i % 4 * .3, .02, .16, i % 3 ? '#a8f0ff' : '#ffffff', 0, t * 3); }
      });
      const foam = model(M.root, (b, l) => { for (let i = 0; i < 40; i++) { const t = i / 40 * TAU, r = 3.6 + (i % 3) * .35; l.box(Math.sin(t) * r, (i % 4) * .04, Math.cos(t) * r, .7, .12, .5, i % 2 ? '#ffffff' : '#d0fcff', 0, t); } });
      const ducks = [0, 1, 2].map(i => model(M.root, (b, l) => {
        if (params?.choco) { b.box(0, .6, 0, 2, 1.1, 2, '#fff6f4', 'snow'); b.box(0, 1.3, 0, 1.6, .4, 1.6, '#ffc8dc', 'snow'); for (const e of [-1, 1]) l.box(e * .35, .8, 1.02, .2, .24, .04, '#2a1420'); return; }
        b.box(0, .55, 0, 1.7, 1, 2.2, '#ffd83a', 'cloth'); b.box(0, .9, -1.2, .9, .5, .5, '#ffd83a', 'cloth', -.4); b.box(0, 1.7, .7, 1.2, 1.1, 1.1, '#ffe050', 'cloth'); b.box(0, 1.55, 1.5, .8, .24, .6, '#ff8a2a'); b.box(0, 1.34, 1.42, .66, .16, .44, '#e8702a');
        for (const e of [-1, 1]) { l.box(e * .34, 1.95, 1.26, .2, .24, .04, '#2a1420'); b.box(e * .9, .65, -.1, .16, .6, 1.2, '#f0c42a'); }
      }, true));
      // grates and their valve wheels
      const gates = GRATES.map((g, i) => {
        const [x, , z] = around(10, g.th), root = new THREE.Group(); root.position.set(x, g.y, z); root.rotation.y = g.th - PI / 2; M.root.add(root);
        const bars = model(root, (b, l) => {
          for (let k = -4; k <= 4; k++) b.box(k * .55, 1.4, 0, .16, 2.8, .16, '#c86a3a', 'metal');
          for (const y of [.35, 1.5, 2.75]) b.box(0, y, .002, 4.9, .2, .24, '#8a4428', 'metal');
          l.box(0, 2.1, .14, .5, .5, .05, '#ff5a4a', 0, 0, PI / 4);
        }, true);
        for (const e of [-1, 1]) model(root, b => { b.box(e * 2.55, 1.6, 0, .4, 3.4, .5, '#ffc890', 'metal'); b.box(e * 2.55, 3.45, 0, .6, .3, .7, '#ffd8a0', 'metal'); });
        const th = g.th - .2, wy = helixY(HELIX[i], th), [wx, , wz] = around(11.3, th);
        const wheel = new THREE.Group(); wheel.position.set(wx, wy + 1.05, wz); wheel.rotation.y = th + PI; M.root.add(wheel);
        const disc = new THREE.Group(); wheel.add(disc);
        model(disc, b => { for (let k = 0; k < 12; k++) { const t = k / 12 * TAU; b.box(Math.cos(t) * .72, Math.sin(t) * .72, 0, .2, .4, .18, '#e8343a', 'metal', 0, 0, t); } for (let k = 0; k < 4; k++) b.box(0, 0, k * .003, 1.4, .14, .1, '#ff6a5a', 'metal', 0, 0, k * PI / 4); b.box(0, 0, .08, .34, .34, .2, '#ffd23d', 'metal'); });
        model(wheel, b => b.box(0, -.6, -.2, .26, 1.1, .26, '#c8d0d8', 'metal'));
        const mk = marker(M.root, .9, '#7aff9a'); mk.position.set(wx, wy, wz);
        return { g, root, bars, wheel, disc, mk, wx, wy, wz };
      });
      // the plug on its chain, the grand finish
      const plug = new THREE.Group(); plug.position.set(0, 22, -1.5); M.root.add(plug);
      model(plug, b => { b.box(0, .12, 0, 2.6, .24, 2.6, '#3a3a4a', 'metal'); b.box(0, .14, 0, 2.6, .22, 2.6, '#444458', 'metal', 0, PI / 4); });
      const chain = new THREE.Group(); plug.add(chain);
      model(chain, (b, l) => { for (let i = 0; i < 9; i++) b.box(0, .45 + i * .34, 0, i % 2 ? .1 : .34, .42, i % 2 ? .34 : .1, '#d8e0e8', 'metal'); for (let k = 0; k < 12; k++) { const t = k / 12 * TAU; l.box(Math.cos(t) * .55, 3.9 + Math.sin(t) * .55, 0, .2, .34, .2, '#ffd23d', 0, 0, t); } });
      const plugMark = marker(M.root, 1.8, '#ffd23d', 18); plugMark.position.set(0, 22.02, -1.5);
      const pointer = arrow(M.root);
      const whirl = model(M.root, (b, l) => { for (let i = 0; i < 46; i++) { const t = i * .55, r = 3.6 + i * .28; l.box(Math.sin(t) * r, 0, Math.cos(t) * r, .5 + i * .03, .1, .26, i % 2 ? '#ffffff' : '#a8f0ff', 0, t + PI / 2); } });

      // a tap rides on each soap raft, on its far side
      const taps = SOAP.map((q, i) => {
        const g = new THREE.Group(); M.root.add(g);
        const disc = new THREE.Group(); disc.position.set(0, 1.25, 0); g.add(disc);
        model(disc, b => { for (let k = 0; k < 10; k++) { const t = k / 10 * TAU; b.box(Math.cos(t) * .55, 0, Math.sin(t) * .55, .24, .16, .34, '#ffd23d', 'metal', 0, -t); } b.box(0, 0, 0, 1.1, .1, .14, '#e8b83a', 'metal'); b.box(0, 0, 0, .14, .1, 1.1, '#e8b83a', 'metal'); });
        model(g, b => { b.box(0, .6, 0, .26, 1.2, .26, '#c8d0d8', 'metal'); b.box(0, .12, 0, .7, .24, .7, '#8a98a8', 'metal'); });
        const mk = marker(g, .85, '#7aff9a');
        return { g, disc, mk };
      });
      const tapAt = (i, y) => { const q = SOAP[i], u = clamp((y - q.y0) / (q.y1 - q.y0), 0, 1), th = lerp(q.a0, q.a1, u), [x, , z] = soapAt(i, y); return [x + Math.sin(th) * 1.7, y, z + Math.cos(th) * 1.7]; };

      M.begin = (t, P) => { S[4] = -3.5; S[8] = P.length > 1 ? 4 : 3; S[11] = 0; S[12] = t; S[13] = -3.5; };
      M.setback = () => {                            // the pumps slip; the tide falls back far enough to start again
        if (S[0] !== 1 || S[3]) return false;
        S[13] = Math.max(-3.5, S[13] - 8); S[9] = Math.max(0, S[9] - 3); S[10] = Math.max(0, S[10] - 3); S[7] = 0; M.fail();
        return true;
      };
      M.host = (dt, t, P, swings) => {
        const alive = M.alive(), need = pumps();
        if (t - S[12] > 55 * (S[2] + 1)) M.fail();
        for (const w of swings) {
          if (t - (lastHit.get(w.peer) ?? -9) < .5) continue;
          gates.forEach((q, i) => { if (S[5 + i] < S[8] && hyp(w.x - q.wx, w.z - q.wz) < 2.5 && Math.abs(w.y - q.wy) < 1.6) { lastHit.set(w.peer, t); S[5 + i]++; S[12] = t; } });
          SOAP.forEach((q, i) => {
            const [x, y, z] = tapAt(i, soapY[i]);
            if (S[9 + i] < need && hyp(w.x - x, w.z - z) < 2.3 && Math.abs(w.y - y) < 1.6) { lastHit.set(w.peer, t); S[9 + i]++; S[12] = t; }
          });
          if (hyp(w.x, w.z + 1.5) < 2.8 && Math.abs(w.y - 22) < 1.6) { lastHit.set(w.peer, t); if (++S[7] >= S[8]) M.win(); }
        }
        // the tide never stops coming
        if (t > S[1] + 9) S[13] = Math.min(20.6, S[13] + (M.easy() ? .2 : M.solo() ? .27 : .31) * dt);
        // the water stands where the pumps put it: never higher
        S[4] = S[10] > 0 ? lerp(17.2, 21.7, Math.min(1, S[10] / need)) : S[9] > 0 ? lerp(6.7, 10.2, Math.min(1, S[9] / need)) : -3.5;
        // a friend left at the foot of a raised raft: it drains back for them
        const i = S[10] > 0 ? 1 : S[9] > 0 ? 0 : -1;
        if (i < 0) { S[11] = 0; return; }
        const [hx, hy, hz] = soapAt(i, SOAP[i].y0);
        const left = alive.some(p => hyp(p.x - hx, p.z - hz) < 6 && Math.abs(p.y - hy) < 1) && !alive.some(p => aboard(p, i));
        S[11] = left ? S[11] || t : 0;
        if (S[11] && t - S[11] > 3) { S[9 + i] = 0; S[11] = 0; }
      };
      M.view = (dt, t, P) => {
        const me = P[0];
        const goal = S[0] ? num(S[4], -3.5) : -3.5;
        water += clamp(goal - water, -dt * 6, dt * (goal - water > 4 ? 7 : 1.6));
        const tide = S[0] ? num(S[13], -3.5) : -3.5;
        SOAP.forEach((q, i) => {
          soapY[i] = clamp(water + .3, q.y0, q.y1);
          const [x, y, z] = soapAt(i, soapY[i]), [tx, ty, tz] = tapAt(i, soapY[i]);
          if (Math.abs(soapSet[i] - y) > .001) { soapSet[i] = y; ctx.layers.set('soap' + i, { x, y, z }); }
          const tap = taps[i], done = S[9 + i] >= pumps();
          tap.g.position.set(tx, ty, tz); tap.mk.visible = !done && !S[3]; tap.mk.rotation.y = t * 2;
          tap.disc.rotation.y = lerp(tap.disc.rotation.y, S[9 + i] * 2.2, Math.min(1, dt * 8));
          M.watch('pump' + i, S[9 + i], (v, o) => { if (v <= o) { if (v < o) float(x, y + 2.6, z, 'DRAINING...', '#6ae8ff'); return; } tone(120 + v * 60, 480, .3, 'sine', .14); float(x, y + 2.8, z, v >= pumps() ? 'FULL!' : 'GLUG!', '#6ae8ff'); emit(tx, ty + 1.4, tz, ['#ffffff', '#6ae8ff'], { n: 18, speed: 4, up: 3 }); });
        });
        if (S[3]) {                                     // the great glug
          const u = t - S[3];
          water = Math.max(-8.5, num(S[4]) - u * u * 2.4);
          chain.position.y = Math.min(4, u * 6); plug.rotation.z = Math.min(.7, u);
          if (Math.random() < dt * 30) emit((Math.random() - .5) * 20, water + .5, (Math.random() - .5) * 20, ['#ffffff', '#a8f0ff'], { n: 8, speed: 5, up: 3 });
          M.watch('glug', Math.floor(u * 5), () => { tone(220 - u * 30, 60, .25, 'sine', .16); shake(.25); });
          ducks.forEach(d => d.rotation.y += dt * 5);
        } else chain.position.y = 0;
        sea.position.y = S[3] ? water : Math.max(water, tide); sea.rotation.y = S[3] ? t * 1.6 : Math.sin(t * .2) * .05;
        foam.position.y = sea.position.y + .05 + Math.sin(t * 2) * .03; foam.rotation.y = t * .25;
        whirl.visible = !!S[3]; whirl.position.y = water + .12; whirl.rotation.y = -t * 5;
        ducks.forEach((d, i) => { const th = i * 2.2 + t * (S[3] ? 1.8 : .09), r = S[3] ? 15 - (t - S[3]) * 2 : 17 + i; d.position.set(Math.sin(th) * r, water + Math.sin(t * 1.7 + i) * .12, Math.cos(th) * r); if (!S[3]) d.rotation.set(Math.sin(t * 1.3 + i) * .08, th + PI / 2, 0); });
        if (Math.random() < dt * 9 && !S[3]) { const th = Math.random() * TAU, r = 4 + Math.random() * 14; emit(Math.sin(th) * r, water + .2, Math.cos(th) * r, ['#ffffff', '#d0fcff'], { n: 1, speed: .2, up: 1.6, g: -.5, life: 1.2, size: .2 }); }
        gates.forEach((q, i) => {
          const need = S[8] || 3, done = S[5 + i] >= need;
          if (done && !open[i]) { open[i] = true; ctx.layers.set('grate' + i, { on: false }); }
          q.bars.position.y = lerp(q.bars.position.y, done ? 3.2 : 0, Math.min(1, dt * 4));
          q.bars.visible = q.bars.position.y < 3.1;
          q.disc.rotation.z = lerp(q.disc.rotation.z, -S[5 + i] * 2.1, Math.min(1, dt * 8));
          q.mk.visible = !done; q.mk.rotation.y = t * 2;
          M.watch('v' + i, S[5 + i], (v, o) => { if (v <= o) return; tone(180, 420, .2, 'square', .1); emit(q.wx, q.wy + 1.2, q.wz, ['#ffffff', '#ffd23d'], { n: 14, speed: 4 }); float(q.wx, q.wy + 2.6, q.wz, v >= need ? 'OPEN!' : 'CREAK!', '#7aff9a'); if (v >= need) { shake(.3); tune([392, 523, 784], 'triangle'); } });
        });
        M.watch('plug', S[7], (v, o) => { if (v > o) { thud(); float(0, 26, -1.5, v >= S[8] ? 'PLOP!' : 'HEAVE!', '#ffd23d'); shake(.3); chain.position.y = .5; } });
        const top = me.y > 20;
        plugMark.visible = !S[3] && S[0] === 1; plugMark.rotation.y = t;
        const next = goalNow(me);
        pointer.visible = !S[3] && S[0] === 1;
        pointer.position.set(next.x, next.y + 3.2 + Math.sin(t * 5) * .2, next.z);
        M.watch('cloud', ctx.has?.('pocket_cloud') ? 1 : 0, v => { if (v) { ctx.toast?.('The Pocket Cloud: each whack pumps more water!'); tune([659, 880, 1318], 'sine'); } });
        // caught by the tide: a mouthful of it, and thrown a little way up the stairs
        const surface = sea.position.y, gap = me.y - surface;
        if (S[0] === 1 && !S[3] && t > S[1] && me.alive) {
          if (gap > 3.5) warned = false;
          else if (gap < 2 && !warned && tide > water) { warned = true; ctx.callout?.(params?.choco ? 'THE CHOCOLATE!' : 'THE TIDE!'); tone(200, 500, .4, 'sawtooth', .1); }
          if (M.revived && gap < .2 || gap < -.45 && t - washed > 2.6) {
            const back = M.revived; washed = t;
            const [x, y, z] = above(surface);
            ctx.place?.(x, y, z, PI);
            if (!back) { hurt(26); float(x, y + 2.6, z, 'GLUG!', '#ff6a5a'); shake(.4); }
            emit(x, y + .4, z, params?.choco ? ['#7a4420', '#c8905a'] : ['#ffffff', '#6ae8ff'], { n: 30, speed: 4, up: 4 }); tone(600, 150, .4, 'sine', .14);
          }
        }
        if (top) pointer.visible = !S[3];
      };
      // what this goblin should do next, by how high it has got
      const goalNow = me => {
        const at = (x, y, z) => ({ x, y, z });
        if (me.y > 21 && S[10] >= pumps()) return at(0, 22, -1.5);
        const i = me.y > 10 ? 1 : 0;
        if (S[5 + i] < S[8] && me.y < gates[i].g.y + .6) return at(gates[i].wx, gates[i].wy, gates[i].wz);
        const need = pumps();
        if (S[9 + i] < need) { const [x, y, z] = tapAt(i, soapY[i]); return at(x, y, z); }
        const [x, y, z] = soapAt(i, soapY[i]); return at(x, y, z);
      };
      M.camera = () => {
        const me = M.me();
        if (S[3]) return view3(19, .62, 0, 0, 19, 0);
        const r = hyp(me.x, me.z);
        if (me.y > 20.5 && r < 6.5) return view3(12, .75, 0, me.x, me.y + 1, me.z);
        return view3(11, .5, Math.atan2(me.x, me.z), me.x * .92, me.y + .9, me.z * .92);
      };
      M.target = () => goalNow(M.me());
      M.hud = () => {
        if (S[3]) return 'Glug glug glug!';
        const me = M.me();
        if (me.y > 21 && S[10] >= pumps()) return `Heave the plug ${S[7]}/${S[8] || 3}`;
        const i = me.y > 10 ? 1 : 0;
        return S[5 + i] < (S[8] || 3) && me.y < GRATES[i].y + .6 ? `Whack the grate valve ${S[5 + i]}/${S[8] || 3}` : S[9 + i] < pumps() ? `Board the soap, whack its tap ${S[9 + i]}/${pumps()}` : 'Ride the soap up!';
      };
    });
  }

  /* =====================================================================================
     7. LILY PAD DERBY: ride a frog twice round the pond; Roll leaps logs, attack tongues pegs
     ===================================================================================== */
  const TRACK = { r0: 13, r1: 22, mid: 17.5 }, LAPS = 3;
  const LOGS = [[1.35, 17.5, 22], [2.9, 13, 17.5], [4.3, 17.5, 22], [5.5, 13, 17.5]];
  const PUDDLES = [[1.62, 19.5], [4.75, 15]];
  // the boards climb two humpbacks: each quarter is [from height, to height]
  const HUMPS = [[0, 2.5], [2.5, 0], [0, 4], [4, 0]];
  const trackY = th => { const a = ((th % TAU) + TAU) % TAU, k = Math.min(3, a / (PI / 2) | 0), [y0, y1] = HUMPS[k]; return lerp(y0, y1, clamp((a - k * PI / 2 - .25) / (PI / 2 - .5), 0, 1)); };
  const PEGS = Array.from({ length: 8 }, (_, k) => ({ th: .5 + k * PI / 4, r: k % 2 ? 21.2 : 13.8 }));
  const RIVALS = [{ name: 'Sir Croak', w: .268, r: 14.8, skin: '#c86a3a', hat: '#5a3a8a' }, { name: 'Big Berta', w: .25, r: 19, skin: '#8a5aba', hat: '#e8b83a' }, { name: 'Little Pim', w: .234, r: 16.8, skin: '#d8c04a', hat: '#c83a4a' }];

  function frogStage() {
    const map = {
      name: 'Lily Pad Derby', line: 'Hold on. Frogs do not have brakes.',
      theme: { sky: ['#1e5460', '#ffdc9a'], fog: [34, 110], sun: '#ffe8b0', light: [.75, .76, .6], air: ['#c8ff8a', '#fff0a8'], abyss: { type: 'water', colors: ['#0e3a40', '#1c5a54', '#a8ffd8'] } },
      floorY: -6,
      palette: { top: '#b89a62', side: '#80603c', under: '#54402a', trim: '#e8d89a', pattern: 'wood' },
      pieces: HUMPS.map(([y0, y1], k) => ({ k: 'helix', x: 0, z: 0, r: TRACK.mid, w: TRACK.r1 - TRACK.r0, y0, y1, a0: k * PI / 2, sweep: PI / 2, thick: 1 })),
      start: [0, 0, TRACK.mid], checkpoints: [[0, 0, TRACK.mid], [0, 0, -TRACK.mid], [TRACK.mid, 2.5, 0], [-TRACK.mid, 4, 0]], marks: { boss: [0, 0, 0] }
    };
    map.art = a => {
      a.far(0, -1.6, 0, 110, 1.6, 110, '#1e6058', 'sand');
      // bamboo stilts carrying the humps
      for (let i = 0; i < 48; i++) {
        const t = (i + .5) / 48 * TAU, h = trackY(t);
        if (h < 1) continue;
        for (const r of [14.2, 20.8]) { a.box(Math.sin(t) * r, (h - 1.3 - 1) / 2, Math.cos(t) * r, .34, h - 1.3 + 1, .34, '#8a7a3a', 'wood'); a.box(Math.sin(t) * r, h - 1.2, Math.cos(t) * r, .6, .2, .6, '#6a5a2a', 'wood', 0, t); }
      }
      for (let i = 0; i < 150; i++) { const t = a.rr(0, TAU), r = a.R() < .45 ? a.rr(4, 12.2) : a.rr(23, 46); a.glow(Math.sin(t) * r, -.77 + i % 5 * .002, Math.cos(t) * r, a.rr(.5, 1.6), .012, .09, a.pick(['#58b8a0', '#8ae0c0', '#3a9088']), 0, a.rr(-.2, .2)); }
      const pad = (x, z, s, bloom) => {
        for (let k = 0; k < 3; k++) a.box(x, -.73 + k * .004, z, s * 1.7, .1, s * .75, k % 2 ? '#4a9a3a' : '#54a842', 'leaf', 0, k * PI / 3);
        if (bloom) { for (let k = 0; k < 4; k++) a.glow(x, -.52 + k * .002, z, s * .9, .14, s * .24, k % 2 ? '#ff9ac8' : '#ffc0dc', 0, k * PI / 4); a.glow(x, -.36, z, s * .24, .24, s * .24, '#ffe86a'); }
      };
      for (let i = 0; i < 26; i++) { const t = i * 2.4, r = i % 2 ? a.rr(8, 11.6) : a.rr(23.6, 30); pad(Math.sin(t) * r, Math.cos(t) * r, a.rr(.7, 1.5), i % 3 === 0); }
      // the great willow on its island
      a.box(0, -.5, 0, 10, 1.2, 7, '#5a7a3a', 'leaf'); a.box(0, -.5, 0, 7, 1.21, 10, '#5a7a3a', 'leaf'); a.box(0, .2, 0, 6.4, .6, 6.4, '#6a8a40', 'leaf', 0, PI / 4);
      a.box(0, 3, 0, 2.6, 6, 2.6, '#6a4a30', 'bark'); a.box(0, 3, 0, 2.4, 5.8, 2.4, '#5a3e28', 'bark', 0, PI / 4); a.box(.5, 6.6, -.3, 1.6, 2.6, 1.6, '#6a4a30', 'bark', 0, .5, -.3);
      for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; a.box(Math.sin(t) * 1.9, .4, Math.cos(t) * 1.9, .6, .5, 2.4, '#5a3e28', 'bark', .2, t); }
      for (const [x, y, z, w] of [[0, 9.4, 0, 9], [-3.6, 8, 2, 5], [3.8, 8.3, -1.6, 5.4], [1, 11, 1, 6], [-1.6, 8.2, -3.6, 5]]) { a.box(x, y, z, w, w * .34, w * .84, '#6aaa4a', 'leaf', 0, x); a.box(x, y + w * .2, z, w * .6, w * .24, w * .56, '#82c058', 'leaf', 0, x + .7); }
      for (let i = 0; i < 34; i++) { const t = i / 34 * TAU, r = 4.4 + (i % 3) * 1.2, len = a.rr(2.4, 5); a.box(Math.sin(t) * r, 8.3 - len / 2, Math.cos(t) * r, .28, len, .28, i % 2 ? '#7ab84a' : '#94cc5a', 'leaf', 0, t); if (i % 5 === 0) a.glow(Math.sin(t) * r, 8 - len, Math.cos(t) * r, .34, .4, .34, '#fff0a8'); }
      // the bank: reeds, toadstools, lantern posts and a grandstand of frogs
      for (let i = 0; i < 56; i++) {
        const t = i / 56 * TAU + .03, r = a.rr(24, 27.5), x = Math.sin(t) * r, z = Math.cos(t) * r;
        for (let k = 0; k < 3; k++) { const h = a.rr(.9, 2.3), ox = a.rr(-.6, .6), oz = a.rr(-.6, .6); a.box(x + ox, -.8 + h / 2, z + oz, .12, h, .12, '#6a9a3a', 'leaf'); if (k === 0) a.box(x + ox, -.7 + h, z + oz, .26, .6, .26, '#8a5030', 'fur'); }
      }
      for (const [t, s, c] of [[.9, 2.2, '#e85a5a'], [2.3, 3, '#a86ae0'], [3.9, 2.5, '#e8a83a'], [5.4, 3.2, '#e85a8a']]) { const x = Math.sin(t) * 30, z = Math.cos(t) * 30; a.box(x, -.8 + s * .8, z, s * .5, s * 1.6, s * .5, '#f0e8d0', 'cloth'); a.box(x, -.8 + s * 1.75, z, s * 2, s * .42, s * 2, c); a.box(x, -.8 + s * 2.1, z, s * 1.3, s * .34, s * 1.3, c); for (let k = 0; k < 5; k++) a.glow(x + Math.sin(k * 1.3) * s * .7, -.8 + s * (k % 2 ? 2.3 : 1.98), z + Math.cos(k * 1.3) * s * (k % 2 ? .4 : .9), s * .22, .06, s * .22, '#fff4e0'); }
      for (let i = 0; i < 12; i++) { const t = i / 12 * TAU + .26; lantern(a, Math.sin(t) * 23.2, -1, Math.cos(t) * 23.2, i % 2 ? '#fff0a8' : '#8affd8', 2.2); }
      for (let row = 0; row < 3; row++) {
        a.box(-31 - row * 2, -1 + row * 1.2, 0, 2.2, 1 + row * .4, 18, '#8a6440', 'wood');
        for (let k = 0; k < 7; k++) { const x = -31 - row * 2, y = -.2 + row * 1.5, z = -7.5 + k * 2.5 + (row % 2); a.box(x, y + .4, z, 1, .8, 1, a.pick(['#5ab84a', '#8ac83a', '#4a9a7a']), 'scale'); for (const e of [-1, 1]) { a.box(x + .3, y + .98, z + e * .28, .34, .34, .34, '#d8f0a0'); a.glow(x + .49, y + 1, z + e * .28, .04, .16, .16, '#10241a'); } }
      }
      // finish arch over the start line
      for (const z of [12.4, 22.6]) { a.box(0, 1.6, z, .5, 5.6, .5, '#8a5c34', 'bark'); a.box(0, 4.6, z, .8, .4, .8, '#e8b83a', 'metal'); }
      a.box(0, 4.55, 17.5, .3, .9, 9.7, '#f4ecd8', 'cloth');
      for (let k = 0; k < 14; k++) for (let j = 0; j < 2; j++) if ((k + j) % 2) for (const e of [-.17, .17]) a.glow(e, 4.33 + j * .44, 13 + k * .68, .03, .42, .66, '#241a30');
      // the chequered line painted on the boards
      for (let k = 0; k < 15; k++) for (let j = 0; j < 2; j++) a.box(-.3 + j * .6, .014, 13.35 + k * .6, .6, .012, .6, (k + j) % 2 ? '#fff8e8' : '#3a2c28');
      mountains(a, 0, -10, 86, ['#2a5a58', '#35685c', '#24504e']);
      clouds(a, 9, 0, 22, 0, 70, '#ffc8a0');
      for (let i = 0; i < 9; i++) { const t = i * .7; a.sparkle(Math.sin(t) * 25, 2, Math.cos(t) * 25, 3, ['#e8ff8a', '#fff0a8'], 2.4, .15); }
      a.sparkle(0, 4, 0, 7, ['#e8ff8a', '#fff0a8'], 4, .1);
    };
    return map;
  }

  function frogEvent() {
    const info = { name: 'Lily Pad Derby', hint: 'Steer! Roll leaps logs, attack tongues pegs', color: '#8aff7a', speaker: 'Old Ribbet', intro: 4.5, finale: 4.5,
      line: 'Three laps! Frogs hop on their own. Steer, leap the logs, grab the glow pegs.', easier: 'The toads ate a big lunch. They are slower now!', cheer: 'YOU WIN THE DERBY!' };
    return mission(info, 12, M => {
      const S = M.S;            // 4..11 (goblin, how far round) x4
      const me3 = { x: 0, z: TRACK.mid, h: PI / 2, air: 0, boost: 0, stun: 0, cool: 0, gait: 0, prog: 0, th: 0, go: -1, pinned: null, face: null };
      const tongue = model(M.root, b => { b.box(0, 0, .5, .22, .14, 1, '#ff6a8a', 'cloth'); });
      const tip = model(M.root, b => b.box(0, 0, 0, .46, .34, .46, '#ff8aa8', 'cloth'));
      tongue.visible = tip.visible = false;
      let tongueT = 0, tongueTo = null;
      function frogModel(skin, belly, rider) {
        const g = new THREE.Group(); M.root.add(g);
        const body = new THREE.Group(); g.add(body);
        const dark = '#' + new THREE.Color(skin).multiplyScalar(.7).getHexString();
        model(body, (b, l) => {
          b.box(0, .52, -.1, 1.3, .6, 1.4, skin, 'scale'); b.box(0, .34, -.02, 1.14, .34, 1.3, belly);
          b.box(0, .76, -.3, .9, .28, .9, skin, 'scale'); b.box(0, .7, .72, 1.2, .5, .7, skin, 'scale'); b.box(0, .48, .8, 1.14, .14, .66, belly);
          b.box(0, .55, 1.08, 1.0, .06, .06, '#5a1a2a');
          for (const e of [-1, 1]) { b.box(e * .4, 1.06, .72, .48, .46, .46, skin, 'scale'); l.box(e * .4, 1.1, .96, .34, .34, .04, '#fff8c8'); l.box(e * .38, 1.08, .99, .14, .24, .03, '#141024'); l.box(e * .16, .76, 1.08, .09, .07, .03, '#2a3a1a'); }
          for (const [x, z, s] of [[.4, -.5, .26], [-.35, -.2, .2], [.15, -.75, .18], [-.45, -.65, .22]]) b.box(x, .83, z, s, .06, s, dark);
          b.box(0, .86, .05, .86, .14, .6, '#8a4a2a', 'cloth'); b.box(0, .96, .38, .5, .14, .1, '#a86034', 'cloth');
        });
        const hind = new THREE.Group(); hind.position.set(0, .46, -.55); body.add(hind);
        model(hind, b => { for (const e of [-1, 1]) { b.box(e * .82, 0, .12, .34, .42, .8, dark, 'scale'); b.box(e * .92, -.26, -.1, .24, .22, .82, skin, 'scale'); b.box(e * .98, -.4, .3, .4, .1, .56, skin); } });
        model(body, b => { for (const e of [-1, 1]) { b.box(e * .58, .22, .6, .2, .4, .22, skin, 'scale'); b.box(e * .62, .02, .72, .34, .1, .42, skin); } });
        if (rider) model(body, (b, l) => { b.box(0, 1.24, -.05, .5, .5, .34, rider, 'cloth'); b.box(0, 1.72, -.02, .66, .5, .54, '#7aa85a'); b.box(0, 2.06, -.04, .72, .2, .6, rider, 'cloth'); b.box(0, 2.26, -.04, .4, .24, .34, rider, 'cloth'); for (const e of [-1, 1]) { l.box(e * .16, 1.76, .26, .16, .14, .02, '#ffffff'); l.box(e * .16, 1.75, .28, .07, .08, .02, '#141024'); b.box(e * .3, 1.2, .2, .14, .14, .5, '#7aa85a'); } });
        const paddle = model(body, b => { for (const e of [-1, 1]) { b.box(e * .82, .75, -.15, .1, .1, 1.3, '#8a5c34', 'wood', .5); b.box(e * .82, .36, -.85, .1, .5, .34, '#e8b83a', 'wood', .5); } });
        paddle.visible = false;
        const shade = model(g, b => { for (let k = 0; k < 2; k++) b.box(0, .02 + k * .002, 0, 1.3, .01, .9, '#5a4428', 'plain', 0, k * PI / 2); });
        return { g, body, hind, paddle, shade, gait: 0, x: 0, z: 0 };
      }
      const skins = [['#4ab84a', '#e8f0a0'], ['#3aa8a0', '#d8f8e8'], ['#a8c83a', '#fff0b0'], ['#4a86d8', '#d8ecff']];
      const mounts = new Map();
      const rivals = RIVALS.map(r => frogModel(r.skin, '#f4e0b0', r.hat));
      // logs, water patches and glowing tongue pegs, all merged: they never move
      model(M.root, (b, l) => {
        for (const [th, r0, r1] of LOGS) {
          const L = r1 - r0 - .6, [x, , z] = around((r0 + r1) / 2, th), sx = Math.sin(th), sz = Math.cos(th), ty = trackY(th);
          b.box(x, ty + .38, z, .76, .7, L, '#7a5030', 'bark', 0, th); b.box(x, ty + .381, z, .76, .7, L - .02, '#6a4428', 'bark', 0, th, PI / 4);
          for (const e of [-1, 1]) b.box(x + sx * e * L / 2, ty + .38, z + sz * e * L / 2, .62, .56, .1, '#d8b078', 'wood', 0, th);
          b.box(x + sx * L * .2, ty + .82, z + sz * L * .2, .3, .34, .3, '#6a9a3a', 'leaf', 0, th);
        }
        for (const [th, r] of PUDDLES) {
          const [x, , z] = around(r, th), ty = trackY(th);
          for (let k = 0; k < 4; k++) b.box(x, ty + .012 + k * .003, z, 3.6, .012, 1.9, '#2a8a90', 'sand', 0, k * PI / 4);
          for (let k = 0; k < 8; k++) l.box(x + Math.sin(k * 2.4) * (k % 3 * .5 + .3), ty + .03, z + Math.cos(k * 2.4) * (k % 3 * .5 + .3), .5, .006, .1, '#a8f8f0', 0, k);
        }
        for (const q of PEGS) {
          const [x, , z] = around(q.r, q.th);
          const y = trackY(q.th);
          b.box(x, y + .5, z, .3, 1, .3, '#f0e8d0', 'cloth'); l.box(x, y + 1.12, z, .9, .26, .9, '#ff7ae0'); l.box(x, y + 1.34, z, .6, .22, .6, '#ffb0f0'); l.box(x + .2, y + 1.47, z + .1, .2, .05, .2, '#ffffff');
          for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; l.box(x + Math.sin(t) * .8, trackY(q.th) + .05, z + Math.cos(t) * .8, .27, .05, .14, '#ff7ae0', 0, t); }
        }
      });
      // one halo bobs over the peg your tongue can reach
      const reachHalo = marker(M.root, 1.05, '#ffffff', 10);

      const thOf = (x, z) => Math.atan2(x, z);
      const wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
      const progOf = peer => { const h = hash(peer); for (let i = 4; i < 12; i += 2) if (S[i] === h) return S[i + 1]; return 0; };
      const setProg = (peer, v) => { const h = hash(peer); for (let i = 4; i < 12; i += 2) if (S[i] === h || !S[i]) { S[i] = h; S[i + 1] = v; return; } };
      const rivalProg = (i, t) => Math.max(0, t - S[1] - .25 * i) * RIVALS[i].w * (M.easy() ? .83 : 1) * (1 + Math.sin(t * .9 + i * 2) * .015);
      const prevTh = new Map();
      M.host = (dt, t, P) => {
        for (const p of P) {
          const th = thOf(p.x, p.z), was = prevTh.get(p.peer);
          prevTh.set(p.peer, th);
          if (was === undefined) continue;
          const d = wrap(th - was);
          if (Math.abs(d) < .9 && hyp(p.x, p.z) > 12) setProg(p.peer, progOf(p.peer) + d);
          if (progOf(p.peer) >= LAPS * TAU - .05) { M.win(); return; }
        }
        if (RIVALS.some((r, i) => rivalProg(i, t) >= LAPS * TAU)) {         // the toads got there first: race again
          M.fail(); S[1] = t + 4.5; for (let i = 4; i < 12; i += 2) S[i + 1] = 0; prevTh.clear();
        }
      };
      const poseFrog = (q, x, z, y, h, moving, air, t, dt) => {
        q.g.position.set(x, trackY(thOf(x, z)), z); q.g.rotation.y = h;
        if (moving) q.gait += dt * 9;
        const hop = air > 0 ? y : moving ? Math.abs(Math.sin(q.gait * .5)) * .5 : 0;
        q.body.position.y = hop;
        q.body.rotation.x = air > 0 ? -.2 + (1 - air / .8) * .4 : moving ? -Math.cos(q.gait * .5) * .14 : 0;
        q.body.scale.y = !moving && air <= 0 ? 1 + Math.sin(t * 4) * .04 : 1;
        const ext = clamp(hop * 2.2, 0, 1);
        q.hind.rotation.x = ext;
        q.shade.scale.setScalar(1 - hop * .25);
        return hop;
      };
      M.view = (dt, t, P) => {
        const me = P[0];
        const ids = P.map(p => p.peer).sort(), slot = Math.max(0, ids.indexOf(me.peer));
        const paddled = !!ctx.has?.('great_paddle');
        M.watch('paddle', paddled ? 1 : 0, v => { if (v) { ctx.toast?.('The Great Paddle: your frog rows through the water patches!'); tune([523, 784], 'triangle'); } });
        const F = me3;
        if (F.go !== S[1] || !S[0]) {                    // back on the grid
          F.go = S[1]; F.th = -.03 - (slot > 1 ? .06 : 0); F.prog = 0; F.air = F.boost = F.stun = 0;
          const p = around([17.5, 15.6, 19.6, 16.6][slot % 4], F.th); F.x = p[0]; F.z = p[2]; F.h = F.th + PI / 2; F.pinned = null;
        }
        const racing = S[0] === 1 && t >= S[1] && !S[3];
        // which way is the goblin trying to walk? (it is pinned, so any drift since the last frame is the stick)
        let want = null;
        if (F.pinned) {
          const dx = me.x - F.pinned.x, dz = me.z - F.pinned.z, d = hyp(dx, dz);
          if (d > dt * 1.2 && d < dt * 16) want = Math.atan2(dx, dz);
          else if (me.face !== undefined && Math.abs(wrap(me.face - F.face)) > .05) want = me.face;
        }
        let th = thOf(F.x, F.z), r = hyp(F.x, F.z);
        const tan = th + PI / 2;
        const roll = M.rolled({ peer: 'me-hop', dodge: me.dodge });
        if (racing) {
          if (roll && F.air <= 0 && F.stun <= 0) { F.air = .8; boing(); emit(F.x, trackY(th) + .1, F.z, ['#ffffff', '#c8f0a0'], { n: 10, speed: 3, up: 1, life: .4 }); }
          F.cool -= dt;
          for (const w of M.swings) if (w.peer === me.peer && F.cool <= 0) {
            let best = null, bd = 9;
            PEGS.forEach((q, i) => { const d = wrap(q.th - th); if (d > .06 && d < .85 && d < bd) { bd = d; best = i; } });
            tongueT = .28; tongueTo = best === null ? null : around(PEGS[best].r, PEGS[best].th, trackY(PEGS[best].th) + 1.1);
            F.cool = .9;
            if (best !== null) { F.boost = 1.5; tone(300, 1300, .2, 'sine', .14); float(F.x, trackY(th) + 2.8, F.z, 'SLURP!', '#ff8ae0'); }
            else tone(300, 200, .1, 'sine', .08);
          }
          let aim = tan;
          if (want !== null) aim = tan + clamp(wrap(want - tan), -1.15, 1.15);
          else aim = tan + clamp((r - TRACK.mid) * .12, -.5, .5);
          if (r > TRACK.r1 - 1.6) aim = tan + Math.max(.25, wrap(aim - tan));
          if (r < TRACK.r0 + 1.6) aim = tan + Math.min(-.25, wrap(aim - tan));
          F.h = turnTo(F.h, aim, dt * 5);
          const climb = trackY(th + .08) - trackY(th);
          let v = climb > .01 ? 4.3 : climb < -.01 ? 6 : 5.1;       // puff uphill, whoosh down
          if (F.boost > 0) v *= 1.7;
          if (F.air > 0) v *= 1.12;
          if (!paddled && F.air <= 0 && PUDDLES.some(([a, b]) => { const p = around(b, a); return hyp(F.x - p[0], F.z - p[2]) < 1.8; })) { v *= .55; if (Math.random() < dt * 16) emit(F.x, trackY(th) + .1, F.z, ['#a8f8f0', '#ffffff'], { n: 3, speed: 2.5, up: 2, life: .4 }); }
          if (F.stun > 0) v = 0;
          const nx = F.x + Math.sin(F.h) * v * dt, nz = F.z + Math.cos(F.h) * v * dt;
          let nr = clamp(hyp(nx, nz), TRACK.r0 + .8, TRACK.r1 - .8);
          const nth = thOf(nx, nz);
          const hit = F.air <= 0 && LOGS.some(([a, r0, r1]) => wrap(a - th) > 0 && wrap(a - nth) <= 0 && nr > r0 - .3 && nr < r1 + .3);
          if (hit) { F.stun = .9; F.boost = 0; thud(); shake(.35); float(F.x, trackY(th) + 2.6, F.z, 'BONK!', '#ffd23d'); F.air = 0; F.x -= Math.sin(th + PI / 2) * .2; F.z -= Math.cos(th + PI / 2) * .2; }
          else { F.x = Math.sin(nth) * nr; F.z = Math.cos(nth) * nr; F.prog += wrap(nth - th); }
          // after a bonk you scramble over the log
          if (F.stun > 0) { F.stun -= dt; if (F.stun <= 0) { F.air = .8; boing(); } }
          F.boost = Math.max(0, F.boost - dt);
          F.air = Math.max(0, F.air - dt);
        }
        const arc = F.air > 0 ? Math.sin((1 - F.air / .8) * PI) * 1.7 : 0;
        // one frog under every goblin
        for (const [peer, q] of mounts) if (!ids.includes(peer)) q.g.visible = false;
        P.forEach(p => {
          let q = mounts.get(p.peer);
          if (!q) { const k = ids.indexOf(p.peer) % skins.length; mounts.set(p.peer, q = frogModel(...skins[k])); q.x = p.x; q.z = p.z; q.h = PI / 2; q.last = 0; }
          q.g.visible = true; q.paddle.visible = paddled;
          const own = p.peer === me.peer;
          const x = own ? F.x : lerp(q.x, p.x, Math.min(1, dt * 14)), z = own ? F.z : lerp(q.z, p.z, Math.min(1, dt * 14));
          const moving = racing && hyp(x - q.x, z - q.z) > dt * 1.2;
          const up = own ? arc : Math.max(0, p.y - trackY(thOf(x, z)) - .85);
          q.x = x; q.z = z;
          const hop = poseFrog(q, x, z, up, own ? F.h : p.face ?? q.h, moving, own ? F.air : up > .5 ? .4 : 0, t, dt);
          if (own && me.alive && S[0] >= 1) {
            const face = F.h;
            const at = { x, y: trackY(thOf(x, z)) + .92 + hop, z, face };
            F.pinned = at; F.face = face; ctx.pin?.(at);
          }
        });
        rivals.forEach((q, i) => {
          const prog = racing || S[3] ? rivalProg(i, S[3] || t) : 0, th2 = prog + .02, rad = RIVALS[i].r + Math.sin(prog * 3 + i * 2) * 1.4;
          const p = around(rad, th2);
          const near = LOGS.some(([a, r0, r1]) => { const d = wrap(a - th2); return d > -.12 && d < .16 && rad > r0 - .3 && rad < r1 + .3; });
          const air = near ? .4 : 0, moving = racing && prog < LAPS * TAU;
          poseFrog(q, p[0], p[2], near ? 1.4 : 0, th2 + PI / 2, moving, air, t, dt);
          q.paddle.visible = false;
        });
        tongueT -= dt;
        tongue.visible = tip.visible = tongueT > 0;
        if (tongue.visible) {
          const fy = trackY(thOf(F.x, F.z)), from = [F.x + Math.sin(F.h) * 1.1, fy + .6 + arc, F.z + Math.cos(F.h) * 1.1], to = tongueTo ?? [F.x + Math.sin(F.h) * 4, fy + .7, F.z + Math.cos(F.h) * 4];
          const k = Math.sin(clamp(tongueT / .28, 0, 1) * PI), dx = (to[0] - from[0]) * k, dy = (to[1] - from[1]) * k, dz = (to[2] - from[2]) * k, len = Math.max(.05, hyp(dx, dy, dz));
          tongue.position.set(...from); tongue.rotation.set(-Math.asin(clamp(dy / len, -1, 1)), Math.atan2(dx, dz), 0, 'YXZ'); tongue.scale.set(1, 1, len);
          tip.position.set(from[0] + dx, from[1] + dy, from[2] + dz);
        }
        if (F.boost > 0 && Math.random() < dt * 30) emit(F.x - Math.sin(F.h), trackY(thOf(F.x, F.z)) + .5 + arc, F.z - Math.cos(F.h), ['#ff8ae0', '#fff0a8'], { n: 2, speed: 1, up: 1, life: .5 });
        const thF = thOf(F.x, F.z), next = PEGS.find(q => { const d = wrap(q.th - thF); return d > .06 && d < .85; });
        reachHalo.visible = !!next && F.cool <= 0 && !S[3];
        if (next) { const [x, , z] = around(next.r, next.th); reachHalo.position.set(x, trackY(next.th) + 1.6 + Math.sin(t * 6) * .15, z); reachHalo.rotation.y = t * 3; }
        M.watch('lap', Math.floor(Math.max(0, F.prog + .1) / TAU), v => { if (v === LAPS - 1 && !S[3]) { float(F.x, trackY(thOf(F.x, F.z)) + 3.2, F.z, 'LAST LAP!', '#ffd23d'); tune([784, 1046, 1318], 'square', .08); } });
        M.watch('rematch', S[2], (v, o) => { if (v > o) { ctx.say?.(info.speaker, 'The toads got there first. Back to the line!', info.color); tune([300, 220, 160], 'sawtooth', .12); hurt(5); } });
        if (S[3] && Math.random() < dt * 16) confetti(Math.random() * 10 - 5, 6, 14 + Math.random() * 7, 9);
      };
      M.camera = () => {
        const F = me3, th = thOf(F.x, F.z), tan = th + PI / 2;
        if (S[3]) return view3(12, .55, th - PI / 2 + .9, F.x, trackY(th) + 1.4, F.z);
        return view3(11, .66, tan + PI, F.x + Math.sin(tan) * 3, lerp(trackY(th), trackY(th + .17), .6) + .8, F.z + Math.cos(tan) * 3);
      };
      M.target = () => {
        const th = thOf(me3.x, me3.z), ahead = PEGS.find(q => { const d = wrap(q.th - th); return d > .1 && d < .85; });
        const p = ahead ? around(ahead.r, ahead.th) : around(TRACK.mid, th + .6);
        return { x: p[0], y: trackY(thOf(p[0], p[2])), z: p[2] };
      };
      M.hud = () => {
        const me = M.me(), t = ctx.time(), mine = Math.max(me3.prog, progOf(me.peer));
        const place = 1 + RIVALS.filter((r, i) => rivalProg(i, t) > mine).length;
        return S[3] ? 'Winner!' : `Lap ${Math.min(LAPS, 1 + Math.floor(Math.max(0, mine) / TAU))}/${LAPS} · ${['1st', '2nd', '3rd', '4th'][place - 1]}`;
      };
    });
  }

  /* =====================================================================================
     8. GULPED: ride the junk rafts inside a pelican and tickle its uvula until it sneezes
     ===================================================================================== */
  function pelicanStage() {
    const map = {
      name: 'Gulped!', line: 'It is taller in here than you would expect.',
      theme: { sky: ['#2c0818', '#a84460'], fog: [32, 95], sun: '#ffc8c0', light: [.8, .6, .6], air: ['#ffd0e0', '#a8f8f0'], abyss: { type: 'water', colors: ['#1c4a50', '#2a6a68', '#ff9ab0'] } },
      floorY: -7,
      palette: { top: '#c89a5a', side: '#8a6036', under: '#5a3c24', trim: '#f4d89a', pattern: 'wood' },
      skins: {
        crate: { top: '#d8a858', side: '#9a6a30', under: '#60401e', trim: '#ffe0a0', pattern: 'wood' }, tin: { top: '#a8bcc8', side: '#6a8090', under: '#465662', trim: '#e8f4ff', pattern: 'metal' },
        box: { top: '#e8c890', side: '#b89058', under: '#7a5c38', trim: '#e8503a', pattern: 'cloth' }, tongue: { top: '#e06a80', side: '#b84460', under: '#7a2840', trim: '#ffb0b8', pattern: 'scale' }
      },
      pieces: [
        { k: 'deck', x: 0, y: 0, z: 21, w: 12, d: 8 },
        // a crate raft she sucks toward the tin roof with every breath
        { k: 'deck', x: 0, y: 0, z: 14.5, w: 5, d: 5, skin: 'crate', move: { to: [0, 0, -6.5], period: 6, hold: 1.6 } },
        { k: 'deck', x: -4, y: 0, z: 1.5, w: 10, d: 8, skin: 'tin' },
        // oars up to the lid of a swallowed teapot, a box raft across, then her teeth up to the ledge
        { k: 'ramp', a: [-7, 0, -2], b: [-10, 3, -10.5], w: 3.6, flatA: .8, flatB: .8, look: 'plank' },
        { k: 'deck', x: -10, y: 3, z: -13, w: 8, d: 6, skin: 'tin' },
        { k: 'deck', x: -3.5, y: 3, z: -13, w: 5, d: 5, skin: 'box', move: { to: [7, 0, 0], period: 6, hold: 1.6, phase: 3 } },
        { k: 'deck', x: 10, y: 3, z: -13, w: 8, d: 6, skin: 'crate' },
        { k: 'ramp', a: [10, 3, -16], b: [4.5, 6, -24], w: 3.6, flatA: .8, flatB: .8, look: 'stairs' },
        { k: 'deck', x: -1.5, y: 6, z: -24, w: 10, d: 8, skin: 'tongue' },
        { id: 'plank', k: 'deck', x: 0, y: 0, z: 11.25, w: 2.2, d: 11.5, skin: 'crate', on: false }
      ],
      start: [0, 0, 22], checkpoints: [[0, 0, 22], [-4, 0, 1.5], [-10, 3, -13], [10, 3, -13], [-1.5, 6, -23]], marks: { boss: [0, 6, -27] }
    };
    map.art = a => {
      // the pouch: soft pink walls in overlapping folds, with a great ridge of bill above
      for (const e of [-1, 1]) for (let i = 0; i < 17; i++) {
        const z = -30 + i * 4, x = e * (17.5 + Math.sin(i * 1.3) * 1.2);
        a.far(x, -2, z, 3, 8, 4.3, i % 2 ? '#c85a6a' : '#d86a74', 'scale');
        a.far(x + e * 1.6, 4.6, z, 3, 7, 4.3, i % 2 ? '#b84a62' : '#c8586a', 'scale', 0, 0, -e * .12);
        a.far(x + e * 2.8, 11, z, 3, 7, 4.3, i % 2 ? '#a03a58' : '#b04460', 'scale', 0, 0, -e * .3);
        if (i % 3 === 1) { a.far(x - e * 1.7, 2, z, .8, 12, .9, '#f4a8a0', 'bone', 0, 0, -e * .14); a.far(x + e * .4, 9.4, z, .8, 5, .9, '#f4a8a0', 'bone', 0, 0, -e * .5); }
        a.far(x + e * 1, 15.4, z, 4, 2.6, 4.3, '#e8a83a', 'bone', 0, 0, -e * .5);
      }
      // the throat: a dark well ringed in soft folds
      for (let x = -18; x <= 18; x += 4) a.far(x, 3 + Math.abs(x) * .12, -36, 4.2, 22, 2, x % 8 ? '#b84a62' : '#a84058', 'scale');
      for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; a.far(Math.sin(t) * 6.4, 2 + Math.cos(t) * 6.4, -34.4, 2.6, 2.2, 1.6, i % 2 ? '#e87a88' : '#d8687a', 'scale', 0, 0, -t); }
      for (let k = 0; k < 2; k++) a.far(0, 2, -34.9 + k * .02, 10, 10, .4, '#240610', 'plain', 0, 0, k * PI / 4);
      a.far(0, 2, -34.6, 5.4, 5.4, .1, '#12030a', 'plain', 0, 0, .4);
      // what the climb stands on: the teapot, a tower of hat boxes, two great molars
      a.box(-10, .4, -13, 5.4, 3, 4.6, '#5ab0d8', 'metal'); a.box(-10, .4, -13, 4.6, 3.01, 5.4, '#5ab0d8', 'metal'); a.box(-10, 2, -13, 3, .3, 3, '#f4f0e0'); a.box(-13.6, .8, -13, 2.2, .7, .7, '#5ab0d8', 'metal', 0, 0, .7);
      for (let k = 0; k < 3; k++) a.box(10, -.6 + k * .95, -13, 5.2 - k * .5, .92, 4.6 - k * .4, ['#c83a6a', '#3a8a8a', '#e8b83a'][k], 'cloth', 0, k * .25);
      for (const x of [-4.6, 1.6]) { a.box(x, 1.4, -24, 2.6, 7.4, 3, '#fff4e0', 'bone'); a.box(x, -1.6, -24, 3.2, 1.6, 3.6, '#e87a88', 'scale'); }
      // supper floating about: boots, a teapot, fish, an anchor and a lamp post
      const bob = (x, z, f) => { const g = a.group(x, -.55, z, f); a.anim((dt, t) => { g.position.y = -.55 + Math.sin(t * 1.3 + x) * .16; g.rotation.z = Math.sin(t * .9 + z) * .07; }); };
      bob(-10, 17, b => { b.box(0, .4, 0, 1.4, 1, 2.4, '#8a4a2a', 'cloth'); b.box(0, 1.6, -.6, 1.4, 1.8, 1.2, '#9a5a34', 'cloth'); b.box(0, 2.55, -.6, 1.5, .2, 1.3, '#5a2c18'); b.box(0, -.1, .1, 1.6, .3, 2.6, '#3a2418', 'wood'); });
      bob(11, 8, b => { b.box(0, .9, 0, 2.6, 1.8, 2.6, '#5ab0d8', 'metal'); b.box(0, .9, 0, 2.6, 1.8, 2.6, '#5ab0d8', 'metal', 0, PI / 4); b.box(0, 2, 0, 1.6, .5, 1.6, '#f4f0e0'); b.box(0, 2.45, 0, .6, .4, .6, '#ffd23d'); b.box(2, 1.2, 0, 1.6, .4, .4, '#5ab0d8', 'metal', 0, 0, .7); });
      bob(-12, -8, b => { b.box(0, .5, 0, 1, 1.2, 2.6, '#ffa03a', 'scale'); b.box(0, .5, -1.8, .3, 1.8, 1, '#e8702a', 'scale'); for (const e of [-1, 1]) { b.box(e * .52, .8, .8, .08, .42, .42, '#ffffff'); b.box(e * .57, .8, .9, .06, .2, .2, '#1a1020'); } b.box(0, .3, 1.34, .8, .14, .1, '#a84030'); });
      bob(11.5, -19, b => { b.box(0, 1, 0, .4, 3, .4, '#5a6a7a', 'metal', 0, 0, .3); b.box(-.1, -.3, 0, 2.4, .4, .4, '#5a6a7a', 'metal', 0, 0, .3); for (const e of [-1, 1]) b.box(e * 1.1, .2 + e * .34, 0, .4, .9, .4, '#5a6a7a', 'metal', 0, 0, .3 - e * .5); b.box(-.45, 2.5, 0, 1.4, .3, .3, '#c8a85a', 'metal', 0, 0, .3); });
      bob(-11, -20, (b, l) => { b.box(0, 1.6, 0, .3, 4, .3, '#3a4a4a', 'metal', 0, 0, -.2); l.box(.45, 3.8, 0, .7, .8, .7, '#ffd27a'); b.box(.45, 4.3, 0, .9, .2, .9, '#3a4a4a', 'metal'); });
      bob(12, 22, b => { b.box(0, .3, 0, 2.4, .8, 3.2, '#e8e8f0', 'stone'); b.box(0, .8, 0, 2.1, .3, 2.9, '#a8d8e8'); for (const e of [-1, 1]) b.box(e * 1.25, .9, 0, .3, .3, 3.3, '#ffffff', 'stone'); b.box(.6, 1.3, 1, .8, .8, .8, '#ffd83a', 'cloth'); });
      a.sparkle(0, 2, 2, 13, ['#ffd0e0', '#a8f8f0'], 8, .5); a.drip(-6, 9, -14, '#ffb0c8'); a.drip(7, 9, 4, '#ffb0c8');
    };
    return map;
  }

  function pelicanEvent() {
    const info = { name: 'Gulped!', hint: 'Ride her breaths up to the dangly thing', color: '#ffb04a', speaker: 'Skipper Barnacle', intro: 4, finale: 5,
      line: 'Gulped! Ride her breaths, climb the junk, and whack that dangly thing!', easier: 'She is ticklish now. It takes fewer whacks!', cheer: 'AAAH-CHOOO!' };
    return mission(info, 8, M => {
      const S = M.S;            // 4 tickles, 5 needed, 7 uvula hidden until
      const gulpU = t => (((t % 5.6) + 5.6) % 5.6 - 1.6) / 1.35;  // 0..1 while a gulp sweeps through
      const sway = t => S[4] ? Math.sin(t * 2.2) * 2.6 : 0;        // once tickled it swings about
      let swept = -1;
      let wig = 0, otter = false, sneezed = false;
      const lastHit = new Map();
      // the sea she swallowed
      const sea = new THREE.Group(); M.root.add(sea); sea.position.y = -.8;
      model(sea, (b, l) => {
        for (let x = -12.8; x <= 13; x += 6.4) for (let z = -28.8; z <= 30; z += 6.4) b.box(x, -.5, z, 6.42, .9 + ((Math.round(x + z) & 1) ? .006 : 0), 6.42, Math.round((x + z) / 6.4) & 1 ? '#3c8a86' : '#479a94', 'sand');
        for (let i = 0; i < 80; i++) { const t = i * 2.39, r = 3 + (i * 5.3) % 24; l.box(Math.sin(t) * r * .6, -.03 + i % 3 * .003, Math.cos(t) * r, .5 + i % 4 * .3, .02, .14, i % 3 ? '#a8e8f0' : '#ffd8e8'); }
      });
      const uvula = new THREE.Group(); uvula.position.set(0, 13.5, -28.4); M.root.add(uvula);
      model(uvula, (b, l) => {
        b.box(0, -1.4, 0, 1.0, 3, 1.0, '#e8607a', 'scale'); b.box(0, -3.4, 0, .7, 1.6, .7, '#e8607a', 'scale');
        b.box(0, -5.1, 0, 2.0, 2.0, 1.9, '#ff6a8a', 'scale'); b.box(0, -5.1, 0, 2.35, 1.3, 1.5, '#ff6a8a', 'scale'); b.box(0, -6.3, 0, 1.2, .6, 1.1, '#ff86a0', 'scale');
        for (const e of [-1, 1]) l.box(e * .5, -4.65, .98, .4, .5, .05, '#ffc8d8');
        b.box(0, .2, 0, 2.6, .8, 2, '#d8506a', 'scale');
      });
      const uvMark = marker(M.root, 2.3, '#ffd23d', 18); uvMark.position.set(0, 6.02, -26.6);
      const pointer = arrow(M.root);
      // the bill: it swings open on the sneeze to show the sky outside
      const bill = new THREE.Group(); bill.position.set(0, 9, 33); M.root.add(bill);
      model(bill, (b) => {
        for (let x = -16; x <= 16; x += 4) { b.box(x, -5.4 - Math.abs(x) * .08, 0, 4.05, 10.6, 1.4, x % 8 ? '#e8982a' : '#f0a836', 'bone'); b.box(x, -.3, .1, 4.1, .8, 1.8, '#c8741a', 'bone'); }
        for (let x = -14; x <= 14; x += 7) b.box(x, -5.6, -.75, .5, 9.6, .3, '#ffc860', 'bone');
      }, true);
      model(M.root, b => { for (let x = -18; x <= 18; x += 4) { b.box(x, -3, 33, 4.1, 5.4, 2.4, '#d8881a', 'bone'); b.box(x, -.1, 33.2, 4.1, .6, 3, '#f0a836', 'bone'); } }, true);
      const outside = model(M.root, (b, l) => {
        for (let k = 0; k < 4; k++) l.box(0, 2 + k * 5, 52 - k * .02, 62, 5.02, .2, ['#8ad0ff', '#6ab8ff', '#58a4f8', '#4890e8'][k]);
        for (const [x, y, s] of [[-12, 9, 3], [9, 13, 4], [2, 6, 2], [18, 5, 3]]) { l.box(x, y, 51.6, s * 2.2, s * .7, .3, '#ffffff'); l.box(x - s * .4, y + s * .5, 51.5, s, s * .7, .3, '#ffffff'); }
        l.box(-20, 16, 51.4, 4, 4, .3, '#fff2a8', 0, 0, PI / 4); l.box(-20, 16, 51.3, 4, 4, .3, '#fff2a8');
      });
      outside.visible = false;
      const wave = model(M.root, (b, l) => { for (let x = -15; x <= 15; x += 1.6) { const h = 1.1 + Math.sin(x * 1.7) * .3; b.box(x, h / 2 - .7, 0, 1.62, h, 1.2, '#52a8a0', 'sand'); l.box(x, h - .62, -.2, 1.5, .22, .9, '#e8fbff'); } });
      wave.visible = false;
      const friend = model(M.root, (b, l) => {
        b.box(0, .45, 0, .9, .7, 1.3, '#8a5a34', 'fur'); b.box(0, .5, .2, .7, .6, .8, '#d8b088', 'fur'); b.box(0, 1.15, .45, .8, .66, .7, '#8a5a34', 'fur'); b.box(0, 1.05, .84, .5, .36, .2, '#d8b088', 'fur');
        for (const e of [-1, 1]) { l.box(e * .22, 1.28, .82, .12, .14, .03, '#1a1020'); b.box(e * .36, 1.52, .4, .2, .2, .14, '#6a4020'); for (const y of [1.0, 1.08]) l.box(e * .5, y, .92, .34, .03, .02, '#ffffff'); }
        l.box(0, 1.14, .96, .16, .12, .04, '#1a1020'); b.box(0, .3, -1, .34, .2, .9, '#6a4020', 'fur'); b.box(.3, 1.0, .95, .3, .34, .7, '#f4c8a0', 'bone', -.5); l.box(.3, 1.2, 1.28, .2, .2, .1, '#ff9aa8');
      });
      friend.visible = false;
      M.begin = (t, P) => { S[4] = 0; S[5] = P.length > 1 ? Math.min(9, 6 + P.length) : 7; };
      const hidden = t => t < S[7];
      M.setback = () => {                            // she gets her breath back
        if (S[0] !== 1 || S[3]) return false;
        S[4] = Math.max(0, S[4] - 2); S[7] = ctx.time() + 2; M.fail();
        return true;
      };
      M.host = (dt, t, P, swings) => {
        if (t - S[1] > 110 * (S[2] + 1)) M.fail();
        for (const w of swings) {
          if (hidden(t) || t - (lastHit.get(w.peer) ?? -9) < .4) continue;
          if (hyp(w.x - sway(t), w.z + 27) > 3 || Math.abs(w.y - 6) > 1.6) continue;
          lastHit.set(w.peer, t); S[4]++; S[7] = t + (S[4] % 2 ? 2.2 : 5);      // two quick hees, then she needs a breath
          if (S[4] >= S[5] - (M.easy() ? 2 : 0)) M.win();
          break;
        }
      };
      M.view = (dt, t, P) => {
        const me = P[0];
        if (!otter && ctx.has?.('otter_conch')) { otter = true; friend.visible = true; ctx.toast?.('The Otter Conch: an otter floats a plank across the first gap!'); tune([392, 494, 587, 784], 'sine', .16, .14); }
        const u0 = gulpU(t), gulping = !S[3] && S[0] === 1 && u0 >= 0 && u0 < 1;
        const soon = !S[3] && S[0] === 1 && u0 < 0 && u0 > -1;
        M.watch('plank', otter ? 1 : 0, v => { if (v) ctx.layers.set('plank', { on: true }); });
        M.watch('gulp', gulping ? 1 : 0, v => { if (v) { tone(300, 40, 1.2, 'sawtooth', .12); shake(.25); if (me.y < 1 && me.z > 6) float(me.x, me.y + 3, me.z, 'GULP!', '#ffb04a'); } });
        wave.visible = gulping;
        if (gulping) { const u = u0; wave.position.set(0, -.5 + Math.sin(u * PI) * .5, 28 - u * 58); wave.scale.y = .5 + Math.sin(u * PI) * .8; if (Math.random() < dt * 30) emit(Math.random() * 24 - 12, .2, 28 - u * 58, ['#ffffff', '#a8e8f0'], { n: 3, speed: 2, up: 3 }); }
        // the gulp sweeps the low decks: roll through it or be washed down her throat
        if (gulping && me.alive && me.y < 1.3 && swept !== Math.floor(t / 5.6) && Math.abs(me.z - wave.position.z) < 1.2) {
          swept = Math.floor(t / 5.6);
          hurt(18, 0, -1, 20); float(me.x, me.y + 2.4, me.z, 'SWEPT!', '#ff6a5a');
        }
        sea.position.y = -.8 + Math.sin(t * 1.7) * .06 + (soon ? -.3 : 0);
        sea.position.z = Math.sin(t * .6) * .4;
        wig = Math.max(0, wig - dt * .8);
        const up = hidden(t) && !S[3];
        uvula.position.y = lerp(uvula.position.y, up ? 18.5 : 13.5, Math.min(1, dt * 5));
        uvula.position.x = S[3] ? 0 : sway(t); uvMark.position.x = pointer.position.x = uvula.position.x;
        uvula.rotation.z = Math.sin(t * 14) * wig * .5 + Math.sin(t * 1.4) * .05; uvula.rotation.x = Math.sin(t * 11) * wig * .25;
        uvula.scale.setScalar(1 + wig * .18);
        uvMark.visible = pointer.visible = !up && !S[3] && S[0] === 1; uvMark.rotation.y = t;
        pointer.position.set(uvula.position.x, 10.2 + Math.sin(t * 5) * .2, -26.8);
        friend.position.set(-3.6 + Math.sin(t * .7) * .3, -.55 + Math.sin(t * 2) * .1, 27); friend.rotation.y = PI - .4;
        if (otter && soon && Math.random() < dt * 10) emit(-3.3, .9, 26, ['#ff9aa8', '#ffffff'], { n: 1, speed: .3, up: 1.4, g: -.6, life: 1, size: .14 });
        M.watch('tickle', S[4], (v, o) => {
          if (v <= o) return;
          wig = 1; shake(.5); tune([784, 988, 1318], 'triangle', .07); thud();
          float(0, 10.5, -26, v >= S[5] ? 'AH... AH...' : ['Hee!', 'HEE HEE!', 'Ah...', 'AH...'][Math.min(3, v - 1)], '#ffd23d');
          emit(0, 8.4, -27.6, ['#ff9ab0', '#ffffff', '#ffd23d'], { n: 40, speed: 6, up: 3 });
          if (v === 1) ctx.say?.(info.speaker, 'She felt that! Again, when it swings back down!', info.color);
        });
        if (S[3]) {                                       // the sneeze: everybody out through the bill
          const u = t - S[3];
          uvula.rotation.z = Math.sin(t * 30) * .4;
          if (u > 1.1) {
            if (!sneezed) { sneezed = true; outside.visible = true; ctx.flash?.('#ffffff'); shake(1); tone(200, 1600, .5, 'sawtooth', .2); tone(1600, 80, .9, 'square', .14, .4); float(0, 6, 8, 'CHOOOO!', '#ffffff'); }
            const v = clamp((u - 1.1) / 3, 0, 1);
            bill.rotation.x = -Math.min(1.1, v * 4); bill.position.y = 9 + smooth(v * 2.4) * 17;
            const ids = P.map(p => p.peer).sort(), k = Math.max(0, ids.indexOf(me.peer));
            if (me.alive) ctx.pin?.({ x: -2.4 + k * 1.6, y: 6 * (1 - v) + Math.sin(v * PI * .72) * 9, z: lerp(-24, 44, v), face: t * 9 });
            if (Math.random() < dt * 40) emit(Math.random() * 10 - 5, 1 + Math.random() * 6, -22 + v * 55, ['#ffffff', '#d0f8ff', '#ffd23d'], { n: 6, speed: 4, up: 1, g: 2, life: .8, size: .26 });
          } else { shake(.12); if (me.alive) ctx.hold?.(.2); }
        }
      };
      M.camera = () => {
        const me = M.me(), t = ctx.time();
        if (S[3] && t - S[3] > 1.1) return view3(27, .36, PI + .45, 0, 3, 24);
        if (t < S[1] - 1) return view3(24, .5, 0, 0, 4, -14);
        const near = clamp((me.y - 3) / 3, 0, 1) * clamp((-18 - me.z) / 6, 0, 1);
        return view3(12.5 + near * 2, .82 - near * .2, 0, me.x * .8, me.y + .5 + near * 2, me.z - 3);
      };
      M.target = () => {
        const me = M.me(), at = (x, y, z) => ({ x, y, z });
        if (me.y > 5) return at(sway(ctx.time()), 6, -26.6);
        if (me.y > 2) return me.x > 5 ? (me.z > -16.5 && me.y < 3.5 ? at(10, 3, -16) : at(4.5, 6, -24)) : at(-3.5, 3, -13);
        if (me.z > 6) return me.z < 11.5 ? at(-4, 0, 1.5) : at(0, 0, 14.5);      // aboard the raft at its far end, the way is onward
        return me.z < -2 ? at(-10, 3, -12) : at(-7, 0, -2);
      };
      M.hud = () => S[3] ? 'Bless you!' : `Tickles ${S[4]}/${S[5] || 3}${hidden(ctx.time()) ? ' · wait for it' : ''}`;
    });
  }

  /* =====================================================================================
     9. THE COLOUR KNOT: a yarn maze over the gorge. Only one colour of bridge holds at a
        time; bonk a yarn ball to choose it. Fetch three golden buttons for the great sheep.
     ===================================================================================== */
  const YARN = [['#e85a6a', '#ff8a96', 'RED'], ['#4aa0e0', '#8ad0ff', 'BLUE'], ['#f4c840', '#ffeb8a', 'GOLD']];
  // platforms: [x, y, z, w, d]. 0 start cliff, 6 the sheep's cliff
  const PLATS = [[0, 0, 30, 14, 10], [-13, 3, 12, 6, 6], [13, 2, 10, 6, 6], [0, 5, -4, 7, 7], [-14, 6, -14, 6, 6], [14, 4, -14, 6, 6], [0, 8, -30, 14, 10]];
  // bridges: from, to, colour, end points
  const YARNS = [
    [0, 1, 0, [-5, 0, 25.6], [-12, 3, 14.4]], [0, 2, 1, [5, 0, 25.6], [12.2, 2, 12.6]],
    [1, 3, 1, [-10.6, 3, 10], [-2.8, 5, -1.2]], [1, 4, 2, [-13.2, 3, 9.6], [-14, 6, -11.6]],
    [2, 3, 0, [10.6, 2, 8.6], [2.8, 5, -1.2]], [2, 5, 2, [13.2, 2, 7.6], [14, 4, -11.6]],
    [3, 6, 2, [0, 5, -7], [0, 8, -25.6]], [4, 6, 0, [-12.8, 6, -16.6], [-5.2, 8, -25.6]], [5, 6, 1, [12.8, 4, -16.6], [5.2, 8, -25.6]]
  ];
  const BUTTONS = [4, 5, 3];
  // the yarn balls on each platform: [platform, colour, x, z]
  const SPOOLS = [[0, 0, -4.5, 29], [0, 1, 4.5, 29], [1, 0, -11.2, 13.8], [1, 1, -11.2, 10.4], [1, 2, -15, 10.4], [2, 1, 14.6, 11.8], [2, 0, 11.2, 11.6], [2, 2, 15, 8.6],
    [3, 1, -2.6, -3], [3, 0, 2.6, -3], [3, 2, 0, -1.6], [4, 2, -15.8, -12.4], [4, 0, -12.2, -12.4], [5, 2, 15.8, -12.4], [5, 1, 12.2, -12.4], [6, 2, 0, -27], [6, 0, -4.5, -29], [6, 1, 4.5, -29]];

  function knitStage() {
    const map = {
      name: 'The Colour Knot', line: 'Grandma only has one pair of hands. One colour at a time.',
      theme: { sky: ['#1c2860', '#f4a8c4'], fog: [40, 125], sun: '#ffd8e8', light: [.68, .68, .85], air: ['#ffffff', '#ffd0e8'], abyss: { type: 'cloud', colors: ['#5a5a9a', '#a890c8', '#f0d0e8'] } },
      floorY: -14,
      palette: { top: '#eef2ff', side: '#8a8ab8', under: '#55557e', trim: '#ffffff', pattern: 'snow' },
      pieces: [
        ...PLATS.map(([x, y, z, w, d]) => ({ k: 'deck', x, y, z, w, d, thick: 1.2 })),
        ...YARNS.map(([, , c, a, b], i) => ({ id: 'y' + i, k: 'ramp', a, b, w: 3.2, flatA: 1.4, flatB: 1.4, hide: true, thick: .35, on: c === 0 }))
      ],
      start: [0, 0, 31], checkpoints: PLATS.map(([x, y, z]) => [x, y, z]), marks: { boss: [0, 8, -30] }
    };
    map.art = a => {
      // every island rests on a yarn ball skewered by a pair of knitting needles
      PLATS.forEach(([x, y, z, w, d], i) => {
        const c = YARN[i % 3], s = Math.min(w, d) * .62, top = y - 1.25;
        a.box(x, top - s * .5, z, s, s, s, c[0], 'cloth'); a.box(x, top - s * .5, z, s * 1.14, s * .7, s * .7, c[1], 'cloth', .5, .4); a.box(x, top - s * .5, z, s * .7, s * 1.14, s * .72, c[0], 'cloth', 0, .7, .5);
        for (const e of [-1, 1]) { a.box(x + e * s * .2, top - s * .5 - 7, z, .34, 16, .34, '#d8a85a', 'wood', 0, 0, e * .16); }
        a.box(x, y - 1.22, z, w + .3, .1, d + .3, '#ffffff', 'snow');
      });
      for (const e of [-1, 1]) { pine(a, e * 8.6, -.6, 33, 2, '#2a5a6a', '#f4faff'); lantern(a, e * 7.6, 0, 25.4, '#ffd27a', 2.2); lantern(a, e * 7.6, 8, -34.6, '#ffd27a', 2.2); }
      // Grandma's giant sheep behind the far island, holding the end of the yarn
      const bx = 0, by = 10, bz = -43;
      a.box(bx, by - 9, bz, 18, 12, 8, '#6a6a9a', 'stone'); a.box(bx, by - 2.8, bz, 18.6, .6, 8.6, '#ffffff', 'snow');
      for (const [x, y, z, s] of [[0, 3, 0, 9], [-4.6, 2, .6, 5.4], [4.6, 2.2, .4, 5.6], [-2.4, 6.4, -.6, 5], [2.8, 6.2, -.8, 4.6], [0, 1, 2.6, 6]]) { a.box(bx + x, by + y, bz + z, s, s * .76, s * .8, '#ffffff', 'snow'); a.box(bx + x, by + y, bz + z, s * .8, s * .86, s * .72, '#fff4fa', 'snow', 0, PI / 4); }
      a.box(bx, by + 7.6, bz + 4.2, 4, 4.2, 3, '#4a3a56', 'fur'); a.box(bx, by + 10, bz + 4.2, 4.6, 1.6, 3.4, '#ffffff', 'snow');
      for (const e of [-1, 1]) {
        a.glow(bx + e * .95, by + 8.2, bz + 5.74, .9, 1, .06, '#ffffff'); a.glow(bx + e * .9, by + 8.1, bz + 5.8, .4, .5, .04, '#1a1030');
        a.box(bx + e * 2.8, by + 8.2, bz + 4, 2, .8, 1.2, '#4a3a56', 'fur', 0, 0, -e * .4);
      }
      a.glow(bx, by + 6.5, bz + 5.74, 1.2, .7, .05, '#e88aa8');
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const z = 24 - i * 11 + a.rr(-2, 2), h = a.rr(8, 17), x = e * a.rr(25, 33); a.box(x, -15 + h / 2, z, 8, h, 8, i % 2 ? '#6a6aa0' : '#7676ac', 'stone'); a.box(x, -14.6 + h, z, 8.6, .9, 8.6, '#ffffff', 'snow'); pine(a, x, -14.2 + h, z, a.rr(1.6, 2.6), '#2a5a6a', '#f4faff'); }
      mountains(a, -4, -20, 88, ['#54509a', '#645aa4', '#48468a'], '#ffffff');
      clouds(a, 8, 0, 20, -4, 68, '#e8b8d8');
      for (let i = 0; i < 16; i++) a.sparkle(a.rr(-18, 18), a.rr(9, 13), a.rr(-34, 30), 3, ['#ffffff', '#e8f0ff'], 1.3, -.6);
    };
    return map;
  }

  function knitEvent() {
    const info = { name: 'The Colour Knot', hint: 'One colour holds at a time. Fetch 3 buttons', color: '#ff8ab8', speaker: 'Granny Purl', intro: 4.5, finale: 4,
      line: 'Only one colour of my bridges holds at once! Bonk a yarn ball to pick it.', easier: 'Look for my needle: it points at a ball worth bonking.', cheer: 'ALL BUTTONED UP!' };
    return mission(info, 10, M => {
      const S = M.S;            // 4 colour, 5 buttons mask, 6 the colour before (otters keep it), 7 last button, 8 first at the sheep, 9 switches
      const lastHit = new Map(), on = YARNS.map(q => q[2] === 0);
      const otter = () => !!ctx.has?.('otter_conch');
      const held = i => { const c = YARNS[i][2]; return c === S[4] || (otter() && c === S[6]); };
      // how far along bridge i this goblin is, or null
      const along_ = (i, p) => {
        const [, , , a, b] = YARNS[i], dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz, u = ((p.x - a[0]) * dx + (p.z - a[2]) * dz) / L2;
        if (u < .08 || u > .92 || Math.abs((p.x - a[0]) * dz - (p.z - a[2]) * dx) / Math.sqrt(L2) > 1.9) return null;
        const L = Math.sqrt(L2), k = clamp((u * L - 1.4) / (L - 2.8), 0, 1);
        return Math.abs(p.y - lerp(a[1], b[1], k)) < 1.2 ? u : null;
      };
      const platOf = p => PLATS.findIndex(([x, y, z, w, d]) => Math.abs(p.x - x) < w / 2 + .5 && Math.abs(p.z - z) < d / 2 + .5 && Math.abs(p.y - y) < 1);
      const have = k => (S[5] >> k & 1) === 1;
      const goalPlat = from => { let k = BUTTONS.findIndex((pl, i) => !have(i)); return k < 0 ? 6 : BUTTONS[k]; };
      // the first bridge of the shortest walk from one platform to another
      const firstStep = (from, to) => {
        const seen = new Map([[from, null]]), q = [from];
        while (q.length) {
          const u = q.shift();
          if (u === to) break;
          YARNS.forEach(([a, b], i) => { for (const [x, y] of [[a, b], [b, a]]) if (x === u && !seen.has(y)) { seen.set(y, seen.get(u) ?? i); q.push(y); } });
        }
        return seen.get(to) ?? null;
      };
      /* bridges: a knitted deck when held, a thin glowing thread when not */
      const bridges = YARNS.map(([, , c, a, b]) => {
        const dx = b[0] - a[0], dz = b[2] - a[2], L = hyp(dx, dz), yaw = Math.atan2(dx, dz), flat = 1.4, rise = b[1] - a[1];
        const yAt = s => a[1] + rise * clamp((s - flat) / (L - 2 * flat), 0, 1);
        const g = new THREE.Group(); g.position.set(a[0], 0, a[2]); g.rotation.y = yaw; M.root.add(g);
        const solid = model(g, bl => {
          const n = Math.ceil(L / .5);
          for (let i = 0; i < n; i++) {
            const s = (i + .5) * L / n, y = yAt(s);
            bl.box(0, y - .16 - (i % 2) * .004, s, 3.2, .32, L / n + .06, YARN[c][i % 2], 'cloth');
            if (i % 3 === 0) for (const e of [-1, 1]) { bl.box(e * 1.66, y + .2, s, .2, .5, .2, '#d8a85a', 'wood'); bl.box(e * 1.66, y + .52, s, .28, .28, .28, YARN[c][0], 'cloth', .5, .5); }
          }
        });
        const thread = model(g, (bl, l) => { for (let s = .6; s < L - .4; s += 1.1) for (const e of [-1, 1]) l.box(e * 1.3, yAt(s) - .1, s, .09, .07, .55, YARN[c][0]); });
        return { solid, thread };
      });
      const balls = SPOOLS.map(([pl, c, x, z]) => {
        const g = new THREE.Group(); g.position.set(x, PLATS[pl][1], z); M.root.add(g);
        const ball = new THREE.Group(); ball.position.y = .95; g.add(ball);
        model(ball, b => { b.box(0, 0, 0, .7, .7, .7, YARN[c][0], 'cloth'); b.box(0, 0, 0, .8, .5, .5, YARN[c][1], 'cloth', .5, .4); b.box(0, 0, 0, .5, .8, .52, YARN[c][0], 'cloth', 0, .8, .5); });
        model(g, b => { b.box(0, .34, 0, .16, .7, .16, '#d8a85a', 'wood'); b.box(0, .06, 0, .6, .12, .6, '#a87830', 'wood'); });
        const mk = marker(g, .8, YARN[c][1]);
        return { pl, c, x, z, y: PLATS[pl][1], g, ball, mk };
      });
      const buttons = BUTTONS.map(pl => { const [x, y, z] = PLATS[pl]; const g = model(M.root, (b, l) => { for (let k = 0; k < 2; k++) l.box(0, 0, k * .004, 1, 1, .18, '#ffd23d', 0, 0, k * PI / 4); for (const e of [-1, 1]) b.box(e * .18, 0, .12, .16, .16, .06, '#8a5a20', 'metal'); }, false, x, y + 1.2, z - .6); return { x, y, z: z - .6, g }; });
      const needle = arrow(M.root, '#ffffff'), pointer = arrow(M.root, '#ffd23d');

      M.begin = () => { S[4] = 0; S[6] = -1; };
      M.host = (dt, t, P, swings) => {
        const alive = M.alive();
        if (t - Math.max(S[7], S[1]) > 45 * (S[2] + 1)) M.fail();      // a long search: show the way
        for (const w of swings) {
          if (t - (lastHit.get(w.peer) ?? -9) < .45) continue;
          const q = balls.find(q => hyp(w.x - q.x, w.z - q.z) < 2 && Math.abs(w.y - q.y) < 1.4 && q.c !== S[4]);
          if (!q) continue;
          lastHit.set(w.peer, t);
          // never pull the yarn from under a friend
          if (YARNS.some(([, , c], i) => held(i) && c !== q.c && !(otter() && c === S[4]) && alive.some(p => along_(i, p) !== null))) continue;
          S[6] = S[4]; S[4] = q.c; S[9]++;
        }
        buttons.forEach((b, k) => { if (!have(k) && alive.some(p => hyp(p.x - b.x, p.z - b.z) < 1.3 && Math.abs(p.y - b.y) < 1.2)) { S[5] |= 1 << k; S[7] = t; } });
        if (S[5] === 7) {
          const there = alive.filter(p => platOf(p) === 6).length;
          if (there && !S[8]) S[8] = t;
          if (there && (there === alive.length || t - S[8] > 12)) M.win();
        }
      };
      M.view = (dt, t, P) => {
        const me = P[0];
        YARNS.forEach((q, i) => {
          const want = !S[0] ? q[2] === 0 : S[3] ? true : held(i);
          if (want !== on[i]) { on[i] = want; ctx.layers.set('y' + i, { on: want }); }
          bridges[i].solid.visible = want; bridges[i].thread.visible = !want;
        });
        balls.forEach((q, i) => {
          const cur = q.c === S[4];
          q.mk.visible = !cur && S[0] === 1 && !S[3]; q.mk.rotation.y = t * 2;
          q.ball.rotation.y = t * (cur ? 3 : .5) + i; q.ball.position.y = .95 + (cur ? Math.abs(Math.sin(t * 5)) * .25 : 0);
        });
        buttons.forEach((b, k) => { b.g.visible = !have(k); b.g.rotation.y = t * 2 + k; b.g.position.y = b.y + 1.2 + Math.sin(t * 3 + k) * .15; });
        M.watch('colour', S[9], (v, o) => { if (v > o) { pop(); boing(); tune([523, 659, 784].map(f => f * (1 + S[4] * .12)), 'triangle', .08); float(me.x, me.y + 2.8, me.z, `${YARN[S[4]][2]} HOLDS!`, YARN[S[4]][1]); shake(.2); } });
        M.watch('got', S[5], (v, o) => { if (v <= o) return; const n = [0, 1, 2].filter(have).length; tune([784, 1046, 1318], 'square', .09); float(me.x, me.y + 3, me.z, `BUTTON ${n}/3`, '#ffd23d'); confetti(me.x, me.y + 2, me.z, 24); if (n === 3) ctx.say?.(info.speaker, 'All three! Now up to my sheep on the high cliff.', info.color); });
        const otters = otter();
        M.watch('otters', otters ? 1 : 0, v => { if (v) { ctx.toast?.('The Otter Conch: otters hold your last colour too!'); tune([392, 494, 587, 784], 'sine', .14); } });
        const to = goalPlat(), at = buttons[BUTTONS.indexOf(to)] ?? { x: 0, y: 8, z: -30 };
        pointer.visible = !S[3] && S[0] === 1; pointer.position.set(at.x, at.y + (to === 6 ? 4 : 2.8) + Math.sin(t * 5) * .2, at.z);
        // eased: a white needle over the ball that opens the next step
        const from = platOf(me), step = M.easy() && from >= 0 && from !== to ? firstStep(from, to) : null;
        const ball = step !== null && !held(step) ? balls.find(q => q.pl === from && q.c === YARNS[step][2]) : null;
        needle.visible = !!ball && !S[3]; if (ball) needle.position.set(ball.x, ball.y + 2.6 + Math.sin(t * 7) * .2, ball.z);
        if (S[3]) { if (Math.random() < dt * 20) confetti(Math.random() * 30 - 15, 10, Math.random() * 40 - 30, 12); M.watch('baa', 1, () => { tune([330, 311, 330, 311, 294], 'sawtooth', .12); float(0, 24, -38, 'BAAAA!', '#ffffff'); }); }
      };
      M.camera = () => {
        const me = M.me();
        if (S[3]) return view3(27, .36, 0, 0, 11, -36);
        if (ctx.time() < S[1] - 1.2) return view3(40, .95, 0, 0, 3, 0);
        return view3(16, .92, 0, me.x, me.y, me.z - 2.5);
      };
      M.target = () => { const to = goalPlat(), [x, y, z] = PLATS[to]; return { x, y, z }; };
      M.hud = () => S[3] ? 'Buttoned!' : S[5] === 7 ? `${YARN[S[4]][2]} holds · up to the sheep!` : `${YARN[S[4]][2]} holds · buttons ${[0, 1, 2].filter(have).length}/3`;
    });
  }

  /* ---------- the nine, in one table ---------- */
  const def = (name, hint, items, seconds, stage, make) => ({ name, hint, items, seconds, stage, make });
  return {
    cheese_chase: def('The Great Cheese Chase', 'Run! Bonk barrels back into the cheese', ['joker_card'], 90, cheeseStage, cheeseEvent),
    house_chase: def('Catch That Cottage', 'Bonk its ankles, then board by the door', ['galoshes'], 90, houseStage, houseEvent),
    reverse_chase: def('Giants for a Day', 'Herd the tiny thieves into the basket', ['joker_card'], 100, tinyStage, tinyEvent),
    shadow_sprint: def('Shadow Echo', 'Shadow in the circle, goblin at the bell', ['thimble_notes'], 80, shadowStage, shadowEvent),
    laundry_updraft: def('The Laundry Updraft', 'Climb after the bloomers and bonk them', ['pocket_cloud'], 90, laundryStage, laundryEvent),
    drain_race: def('Bath Time Escape', 'Open grates, pump water, ride the soap', ['pocket_cloud'], 75, drainStage, drainEvent),
    frog_race: def('Lily Pad Derby', 'Steer! Roll leaps logs, attack tongues pegs', ['great_paddle'], 60, frogStage, frogEvent),
    pelican_gulp: def('Gulped!', 'Ride her breaths up to the dangly thing', ['otter_conch'], 75, pelicanStage, pelicanEvent),
    knit_bridge: def('The Colour Knot', 'One colour holds at a time: fetch 3 buttons', ['otter_conch'], 90, knitStage, knitEvent)
  };
}
