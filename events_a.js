// One-off events, set A: vehicles and weight. Nine set pieces the whole team rides.
// Each is its own little stage (see layers.js) plus a mission. The host runs the rules, everything a
// guest needs is in a short array of numbers S, and every device draws the same show from those numbers.
// S[0] = 0 waiting, 1 running, 2 done. S[1] = failed tries. The last number is the finale clock.
// Vehicles stay still and the world moves round them. Each journey follows a course that turns, climbs and
// drops (see `course`), so the rules stay in course units (distance, sideways) while the view winds and falls.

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
  function hurtMe(dmg, dx = 0, dz = 0, knock = 0) {         // failing hurts, and can knock you out
    if (dmg > 0 && !(ctx.me?.dead > 0)) ctx.strike(dmg, dx, dz, knock);
  }
  const EASY = 5;                                             // failed tries before a ride eases off

  /* ---------- something behind the ride ----------
     It follows along the course, gains whenever the team stalls, slips or misses, and costs ground if it arrives.
     On screen it is drawn closer than it is, and the camera steps back to show it. */
  const chaseGap = (S, i) => clamp(S[2] - S[i], 0, 40);
  const chaseView = gap => Math.max(0, 16 - gap) * .2;
  // wide screens: it draws up alongside on the left. Upright phones have their room below the ride: it comes from behind
  const tall = () => (globalThis.innerHeight ?? 0) > (globalThis.innerWidth ?? 1);
  function alongside(o, C, F, vd, vx, gap, off, narrow, up) {
    if (tall()) C.put(o, F, vd - narrow - gap * .25, vx - 2.4, up, 120, 40);
    else C.put(o, F, vd - (gap - 7) * .3, vx - off, up, 120, 40);
    o.rotation.y += Math.PI - .5; o.rotation.x = -.6;      // face tipped up at the camera
    o.visible = o.visible && gap < 24;
  }
  function angry(parent, body, trim, s = 1) {
    return model(parent, (b, l) => {
      b.box(0, 2 * s, 0, 3.8 * s, 3.2 * s, 3 * s, body, 'plain'); b.box(0, 2 * s, 0, 3.4 * s, 3.6 * s, 2.6 * s, body, 'plain', 0, .785, 0);
      b.box(0, .2 * s, 0, 3 * s, .5 * s, 2.6 * s, trim, 'metal'); b.box(0, 3.9 * s, 0, 2.2 * s, .5 * s, 1.8 * s, trim, 'metal');
      for (const e of [-1, 1]) {
        l.box(e * .9 * s, 2.6 * s, -1.56 * s, 1.1 * s, .9 * s, .12 * s, '#fff2a8'); l.box(e * .75 * s, 2.5 * s, -1.66 * s, .4 * s, .5 * s, .08 * s, '#c8102a');
        b.box(e * .9 * s, 3.3 * s, -1.66 * s, 1.5 * s, .34 * s, .3 * s, '#201018', 'plain', 0, 0, e * .42);
        b.box(e * 2.3 * s, 1.9 * s, -.6 * s, .8 * s, .6 * s, 2 * s, body, 'plain', 0, e * -.25, 0); b.box(e * 2.6 * s, 1.9 * s, -2 * s, .9 * s, .9 * s, .9 * s, trim);
        l.box(e * 1.1 * s, 4.5 * s, 0, .4 * s, 1 * s, .4 * s, '#ff4a2a', 'plain', 0, 0, e * -.35);
      }
      l.box(0, 1.2 * s, -1.56 * s, 2.2 * s, .8 * s, .1 * s, '#3a0a14'); for (let i = -2; i <= 2; i++) l.box(i * .42 * s, 1.52 * s, -1.66 * s, .24 * s, .34 * s, .06 * s, '#ffffff');
    });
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
  // A winding road through the world. segs: [length, turn (radians, + right), rise]. Distance D runs along it.
  function course(segs) {
    const P = [{ x: 0, y: 0, z: 0, h: 0 }];
    let x = 0, y = 0, z = 0, h = 0;
    for (const [len, turn = 0, rise = 0] of segs) for (let i = 0; i < len; i++) { h += turn / len; y += rise / len; x += Math.sin(h); z -= Math.cos(h); P.push({ x, y, z, h }); }
    const n = P.length - 1;
    function at(D) {
      if (D < 0 || D >= n) { const a = P[D < 0 ? 0 : n], e = D < 0 ? D : D - n; return { x: a.x + Math.sin(a.h) * e, y: a.y, z: a.z - Math.cos(a.h) * e, h: a.h }; }
      const i = D | 0, f = D - i, a = P[i], b = P[i + 1];
      return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), z: lerp(a.z, b.z, f), h: lerp(a.h, b.h, f) };
    }
    // the view from a vehicle at D0, `side` units right of the middle
    function frame(D0, side = 0) { const a = at(D0), c = Math.cos(a.h), s = Math.sin(a.h); return { D: D0, x: a.x + side * c, y: a.y, z: a.z + side * s, h: a.h, c, s }; }
    function spot(F, D, side = 0, up = 0) {
      const a = at(D), dx = a.x + side * Math.cos(a.h) - F.x, dz = a.z + side * Math.sin(a.h) - F.z;
      return { x: dx * F.c + dz * F.s, y: a.y + up - F.y, z: -(dx * F.s - dz * F.c), turn: F.h - a.h };
    }
    function put(o, F, D, side = 0, up = 0, far = 120, back = 30) {
      o.visible = D - F.D < far && D - F.D > -back;
      if (o.visible) { const q = spot(F, D, side, up); o.position.set(q.x, q.y, q.z); o.rotation.y = q.turn; }
    }
    // scenery slices of `len` units laid along the road and recycled as we go
    function ribbon(parent, len, count, behind, build) {
      const list = Array.from({ length: count }, (_, i) => model(parent, (b, l) => build(b, l, i)));
      const span = len * count;
      return F => list.forEach((g, i) => { const from = F.D - behind, D = from + ((((i * len - from) % span) + span) % span); put(g, F, D, 0, (i % 2) * .012, 1e9, 1e9); });
    }
    const bend = D => (at(D + 3).h - at(D - 3).h) / 6;
    return { at, frame, spot, put, ribbon, bend };
  }
  // a tall tower beside a vehicle that climbs round it: ten-unit storeys recycled as height grows
  function spire(parent, x, z, storeys, build) {
    const g = group(parent, x, 0, z), list = Array.from({ length: storeys }, (_, i) => model(g, (b, l) => build(b, l, i)));
    return (h, turn) => { const span = storeys * 10; list.forEach((s, i) => s.position.y = ((((i * 10 - h) % span) + span) % span) - span * .6); g.rotation.y = turn; };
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
            ctx.callout(o.failWord); ctx.flash('#ff4d5e'); ctx.shake(.6); thud(); hurtMe(o.sting ?? 22);
            if (S[1] >= EASY && P[1] < EASY) { ctx.say(o.who, o.easier, GOLD); ctx.toast(o.easier); }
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
      setback: o.setback ? () => S[0] === 1 && !(S[FIN] > 0) && o.setback() : undefined,      // the team loses ground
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
      name: 'The Great Log Run', line: 'Down the winding canyon, over three falls.', floorY: -40, start: [0, 0, 1.5],
      sky: ['#3a62b0', '#ffbe8a'], fog: [46, 135], sun: '#ffe2a8', light: [1, .82, .66], abyss: 'dark', colors: ['#17666e', '#23848a', '#d8fff0'],
      // a low fore deck, steps up, and a high stern where the tiller is
      pieces: [deck('raft', 0, 0, -1.45, 8, 10.1), { k: 'ramp', a: [0, 0, 3.6], b: [0, 1.2, 6.4], w: 8, hide: true }, deck('stern', 0, 1.2, 8, 8, 3.2)], marks: { bow: [0, 0, -5], tiller: [0, 1.2, 8] },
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
    // the canyon twists, and drops over three waterfalls (at about 92, 226 and 318)
    const C = course([[40], [42, .75], [6, 0, -4], [44], [46, -1.2], [42], [6, 0, -4], [52, 1.35], [34, -.3], [6, 0, -4], [70, -1.3], [46, .8], [90]]);
    const FALLS = [88, 226, 318];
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
    const rockViews = [], lanternViews = [], gooseViews = [], arches = [], fallViews = [];
    let banks, boat, paddle, steer, wake, islandView, damView, damLogs, dockView, vd = 0, vx = 0, F = C.frame(0, 0);

    const paddleOn = () => !!ctx.has?.('great_paddle');
    const speed = S => (S[1] >= 2 ? 4.7 : 5.4) * (S[14] > 0 ? 1.9 : 1);
    // a goose that hitches a lift: it sits on one side and its weight drags the boat that way until shooed
    const gooseSpot = k => ({ side: noise(k, 1) < .5 ? -1 : 1, z: Math.round(noise(k, 2) * 6) - 4 });
    const ABOARD = 1.6;
    const atTiller = () => alive().some(q => q.z > 6.2);
    // the team's side-to-side weight, geese included
    const weight = S => {
      let [lx] = lean(3.2, 8);
      for (const i of [7, 9]) if (S[i] > 0 && S[i + 1] > ABOARD) lx += gooseSpot(S[i]).side * (S[1] >= 2 || head() === 1 ? .22 : .38);
      return clamp(lx, -1, 1);
    };

    function gooseModel(p) {
      const g = group(p), neck = group(g, 0, .75, .55);
      g.scale.setScalar(1.3);
      model(g, (b, l) => {
        b.box(0, .55, 0, .9, .72, 1.35, '#f4f2ea', 'fur'); l.box(0, .93, -.05, .7, .08, 1.05, '#ffffff'); l.box(0, .72, -.78, .34, .2, .22, '#ffffff'); b.box(0, .7, -.8, .46, .34, .4, '#dcd8cc', 'fur', .4);
        for (const s of [-1, 1]) { b.box(s * .5, .64, -.1, .14, .46, .95, '#c8c4b8', 'fur', 0, 0, s * .12); b.box(s * .24, .1, .1, .12, .3, .12, '#ff9a2a'); b.box(s * .24, .02, .26, .3, .08, .4, '#ff9a2a'); }
      });
      model(neck, (b, l) => {
        b.box(0, .3, .05, .26, .7, .26, '#f4f2ea', 'fur', .2); b.box(0, .72, .2, .42, .38, .48, '#f4f2ea', 'fur'); b.box(0, .66, .54, .24, .14, .34, '#ff9a2a');
        for (const s of [-1, 1]) l.box(s * .18, .8, .4, .08, .09, .09, '#141020');
        b.box(0, .98, .14, .5, .14, .5, '#d8483a', 'cloth'); b.box(0, 1.1, .14, .3, .14, .3, '#d8483a', 'cloth');   // a little captain's hat
      });
      g.visible = false;
      return { g, neck };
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
      b.box(0, W - 3.02, 0, 34, 6, 11.6, i % 2 ? '#17666e' : '#1a6a72', 'plain');
      for (const s of [-1, 1]) {
        const k = i * 2 + (s > 0 ? 1 : 0), h = 1.2 + noise(k, 1) * 3.6, x0 = s * (16.8 + noise(k, 2) * 1.4), top = h - W - 1.6;
        b.box(x0 + s * 2.2, W - 3, 0, 4.6, 9.2, 11.8, '#c25a48', 'stone');
        b.box(x0 + s * 3, W + 1.6 + top * .3, 0, 5, top * .6, 11, k % 2 ? '#ec9a5e' : '#e08a56', 'stone');
        b.box(x0 + s * 3.1, W + 1.6 + top * .8, 0, 5.2, top * .4, 11.1, '#ffbc78', 'sand');
        b.box(x0 + s * 3.0, W + 1.6 + top * .6, 0, 5.5, .28, 11.4, '#fff0c0', 'sand');
        b.box(x0 + s * 3.1, h + .2, 0, 5.6, .45, 11.3, '#8ac850', 'leaf');
        for (let j = 0; j < 3; j++) {
          const zz = -3.2 + j * 3.2 + (noise(k, j) - .5), y = W + 1.4 + noise(k + 3, j) * (top - 1);
          b.box(x0 + s * .45, y, zz, .7 + noise(k, j + 2) * .5, .8 + noise(k, j + 3), 1.1 + noise(k, j + 4), j % 2 ? '#d87a4c' : '#f2a868', 'stone', 0, noise(k, j) - .5, 0);
          b.box(x0 + s * .25, y + .62 + noise(k, j + 3) * .5, zz, .8, .16, 1.2, '#74b044', 'leaf', 0, noise(k, j) - .5, 0);
        }
        if (noise(k, 9) > .35) pine(b, x0 + s * (1.8 + noise(k, 5) * 2.4), h + .3, (noise(k, 6) - .5) * 6, .9 + noise(k, 7) * .7, k);
        const tall = 5 + noise(k, 12) * 9, mx = s * (26 + noise(k, 13) * 6);
        if (k % 3 === 0) { b.box(mx, W + tall / 2 - 2, 0, 6, tall + 8, 8, '#c86a50', 'stone'); b.box(mx, W + 2 + tall, 0, 6.4, .5, 8.4, '#9ab85a', 'leaf'); }
        else b.box(s * 27, W - 1, 0, 14, 5, 11.4, '#d0764c', 'stone');
        for (let j = 0; j < 3; j++) b.box(x0 - s * .2, W + .1, -3.8 + j * 3.6 + noise(k, j + 40), 1 + noise(k, j + 41), .8, 1.4, '#c08a78', 'stone', 0, noise(k, j + 42) * 3, 0);
      }
      for (let j = 0; j < 11; j++) l.box((noise(i, j) - .5) * 30, W + .03 + (j % 3) * .006, -5 + noise(j, i + 3) * 10, .09 + (j % 4 === 0 ? .07 : 0), .02, .8 + noise(i + 7, j) * 2.2, j % 3 ? '#5ab8b4' : '#c8f4ea');
    }
    // a waterfall you go over: white water down the step, rocks and spray at the lip
    function fallModel(p) {
      return model(p, (b, l) => {
        for (let i = 0; i < 34; i++) l.box(-16.5 + i, W - 1.9 + noise(i, 3) * .3, 0, 1.02, 4.6, .5 + noise(i, 4) * .5, ['#a8e8f0', '#e8ffff', '#c8f4fa', '#7ad0dc'][i % 4], 'plain', -.55, 0, 0);
        for (let i = 0; i < 26; i++) b.box(-16 + i * 1.3, W - 4 + noise(i, 8), -2.6 - noise(i, 9) * 1.6, 1.3, .9, 1.1, '#f0ffff', 'plain', noise(i, 1), noise(i, 2), 0);
        for (const s of [-1, 1]) { b.box(s * 17.4, W + 2.2, .6, 2.4, 4.6, 2.6, '#a86a5a', 'stone'); l.box(s * 17.4, W + 5.1, .6, .8, .9, .8, '#ffd27a'); }
      });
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
    const made = event(S, {
      who: 'Nib', color: '#ffd66a', title: 'THE GREAT LOG RUN', sub: 'Stand left or right to steer', go: 'CAST OFF!',
      lines: ['Stand on one side and we drift that way. Climb to the tiller to turn harder!', 'Follow the lanterns. Geese will climb aboard and weigh us down: shoo them!'],
      failWord: 'SWAMPED!', easier: 'The river takes pity: a gentler current and lighter geese.', winWord: 'LANDFALL!', winSub: 'Not one goblin overboard',
      build(root) {
        boat = group(root);
        deckModel(boat, (b, l) => {
          const planks = ['#b98048', '#a87240', '#c08a50', '#9e6a3a'];
          for (let i = 0; i < 10; i++) {
            const x = -3.6 + i * .8, c = planks[(i * 3) % 4], h = .32 - (i % 2) * .008;
            b.box(x, -.16, -1.45, .775, h, 10.1, c, 'wood'); b.box(x, .44, 5, .775, h, 3.06, c, 'wood', -.433); b.box(x, 1.04, 8, .775, h, 3.2, c, 'wood');
            for (const z of [-6.2, -2, 2]) b.box(x, .004, z + (i % 2) * .3, .09, .02, .09, '#4a3a3a', 'metal');
          }
          for (const z of [-4.3, 0]) b.box(0, .006, z, 7.9, .012, .16, '#8a5c34', 'wood');
          for (let i = 0; i < 5; i++) b.box(0, .1 + i * .26, 3.9 + i * .56, 7.9, .05, .14, '#8a5c34', 'wood');   // the stern steps
          b.box(0, .5, 9.75, 8.4, 1.6, .34, '#6a4228', 'wood');
          for (const s of [-1, 1]) { b.box(s * 4.2, 1.1, 8, .42, .5, 3.6, '#6a4228', 'wood'); b.box(s * 4.2, 1.45, 8, .54, .12, 3.7, '#e0b070', 'wood'); b.box(s * 4.0, .2, 8, .5, 1.6, 3.4, '#8a5630', 'wood'); b.box(s * 3.2, 2, 9.4, .2, 1.6, .2, '#4a3a3a', 'metal'); l.box(s * 3.2, 2.95, 9.4, .4, .5, .4, '#ffc45a'); }
          for (const s of [-1, 1]) {
            b.box(s * 4.2, .02, -1.45, .42, .52, 10.3, '#6a4228', 'wood'); b.box(s * 4.2, .33, -1.45, .54, .12, 10.4, '#e0b070', 'wood');
            for (let z = -5.4; z <= 2; z += 1.8) b.box(s * 4.43, .08, z, .1, .5, .16, '#c8a060', 'metal');
            for (const z of [-6.45]) { b.box(s * 4.2, .7, z, .3, .9, .3, '#7a4a2a', 'wood'); b.box(s * 4.2, 1.2, z, .46, .1, .46, '#4a3a3a', 'metal'); l.box(s * 4.2, 1.47, z, .32, .42, .32, '#ffc45a'); b.box(s * 4.2, 1.74, z, .46, .14, .46, '#a84a3a', 'roof'); }
          }
          b.box(0, .02, -6.62, 8.3, .36, .3, '#6a4228', 'wood');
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
        paddle = group(boat, 0, 1.7, 9.7);
        model(paddle, (b, l) => { b.box(0, -.2, .9, .24, .24, 2.6, '#c8a060', 'wood', .55); b.box(0, -1.5, 2.2, 1.7, .16, 1.5, '#e8b84a', 'wood', .55); l.box(0, -1.4, 2.2, 1.9, .05, .16, '#fff2a8', 'plain', .55); l.box(0, .46, -.3, .34, .34, .34, '#fff2a8'); });
        steer = group(root, 0, .03, -4.9);
        arrow(steer, '#fff2a8', 1.1);
        wake = model(root, (b, l) => { for (let k = 0; k < 9; k++) for (const s of [-1, 1]) l.box(s * (4.6 + k * .55), W + .1 + k * .003, -4 + k * 1.9, .5 - k * .03, .03, 1.7, k % 2 ? '#e8fff8' : '#a8e8e0', 'plain', 0, s * .34, 0); });

        banks = C.ribbon(root, 10, 19, 40, bankSlice);
        FALLS.forEach(() => fallViews.push(fallModel(root)));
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
        for (let i = 0; i < 2; i++) gooseViews.push(gooseModel(root));
      },
      host(dt, hits) {
        const n = head(), easy = S[1] >= 2;
        // steer: the whole team's average side
        const lx = weight(S), helm = (paddleOn() ? 6.6 : 4.8) * (atTiller() ? 1.45 : 1);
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
        // geese: swim up, hop aboard, sit and weigh, until shooed or bored
        S[12] += dt;
        const every = n > 1 ? 7 : 14, slots = n > 2 ? [7, 9] : [7];
        if (S[12] > every && d > 14 && d < END - 24) {
          const free = slots.find(i => S[i] === 0);
          if (free !== undefined) { S[11]++; S[free] = S[11]; S[free + 1] = 0; S[12] = 0; }
        }
        for (const i of [7, 9]) {
          if (!S[i]) continue;
          S[i + 1] += dt;
          if (S[i] < 0) { if (S[i + 1] > .9) S[i] = 0; continue; }
          const q = gooseSpot(S[i]);
          if (S[i + 1] > ABOARD && hits.some(h => Math.hypot(h.x - q.side * 3.4, h.z - q.z) < 2.4)) { S[i] = -S[i]; S[i + 1] = 0; S[13]++; }
          else if (S[i + 1] > 14) { S[i] = -S[i]; S[i + 1] = 0; }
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
          if (S[i] > 0 && P[i] !== S[i]) { const q = gooseSpot(S[i]); tone(500, 300, .18, 'sawtooth', .1); puff(q.side * 6, W, q.z, ['#e8fff8', '#8ae0d8'], 14, 3, 4, .16); }
          if (S[i] > 0 && P[i] === S[i] && P[i + 1] <= ABOARD && S[i + 1] > ABOARD) { const q = gooseSpot(S[i]); tone(380, 260, .25, 'square', .1); tone(380, 250, .2, 'square', .08, .28); ctx.floatText(q.side * 3.4, 2.2, q.z, 'HONK! (shoo it)', '#ffd6a0'); puff(q.side * 3.4, .4, q.z, [WHITE, '#8ae0d8'], 16, 3, 3); }
          if (S[i] < 0 && P[i] > 0) { const q = gooseSpot(-S[i]); ctx.floatText(q.side * 4, 1.8, q.z, 'SHOO!', GOLD); tone(700, 1100, .15, 'square', .09); puff(q.side * 3.6, .9, q.z, [WHITE, '#e8e4d8'], 22, 5, 4); }
        }
        if (S[15] > P[15]) { const q = gaps[S[15] - 1]; if (q && Math.abs(q.x - S[3]) < 3) { chime(660, .08); puff(0, 1.2, -3, ['#ffd27a', '#fff2a8'], 20, 3, 4); ctx.floatText(0, 2.6, -3, 'CLEAN LINE!', GOLD); } }
        if (S[14] > P[14] + 1) { ctx.callout('SMASHED THROUGH!'); ctx.shake(.7); thud(); whoosh(); puff(0, 1, -7, ['#a87240', '#e0b070', WHITE, '#8ae0d8'], 60, 9, 7, .26); }
        if (P[2] < island[0] - 46 && S[2] >= island[0] - 46) { ctx.callout('ISLAND! PICK A SIDE'); beep(440); }
        if (P[2] < dam - 46 && S[2] >= dam - 46) { ctx.say('Nib', paddleOn() ? 'A beaver dam! The great paddle can smash it. Hold the middle!' : 'A beaver dam! Go wide, left or right!', GOLD); beep(440); }
        for (const f of FALLS) {
          if (P[2] < f - 20 && S[2] >= f - 20) { ctx.callout('WATERFALL!'); tone(90, 160, 1.6, 'sawtooth', .1); }
          if (P[2] < f + 3 && S[2] >= f + 3) { ctx.shake(.6); thud(); for (const s of [-1, 1]) puff(s * 4.4, -.6, -3, [WHITE, '#a8e8f0'], 34, 7, 8, .26); }
        }
        if (RAFT.CP.some(c => c > 0 && P[2] < c && S[2] >= c)) { ctx.callout('RIVER GATE'); chime(523); }
      },
      view(dt, t) {
        vd = Math.abs(S[2] - vd) > 9 ? S[2] : damp(vd + speed(S) * dt * (S[0] === 1 && S[2] < END ? 1 : 0), S[2], 6, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 10, dt);
        F = C.frame(vd, vx);
        banks(F);
        FALLS.forEach((f, i) => C.put(fallViews[i], F, f + 3, 0, 1.8, 130, 24));
        rocks.forEach((r, k) => C.put(rockViews[k], F, r.D, r.x, W, 110, 24));
        gaps.forEach((q, k) => C.put(lanternViews[k], F, q.D, q.x, W + Math.sin(t * 2.4 + k) * .12, 100, 9));
        C.put(islandView, F, (island[0] + island[1]) / 2, 0, W, 140, 40);
        C.put(damView, F, dam, 0, W, 120, 30); C.put(damLogs, F, dam, 0, W, 120, 30); damLogs.visible &&= !S[17];
        arches.forEach((a, i) => C.put(a, F, RAFT.CP[i + 1] + 8, 0, 0, 130, 24));
        C.put(dockView, F, END + 9, 0, 0, 170, 40);
        const lx = weight(S);
        paddle.visible = paddleOn(); paddle.rotation.y = Math.sin(t * 2) * .1 - lx * .5;
        steer.visible = Math.abs(lx) > .12 && S[0] < 2; steer.rotation.y = lx > 0 ? Math.PI / 2 : -Math.PI / 2; steer.scale.setScalar(.6 + Math.abs(lx) * .7); steer.position.x = lx * 1.4;
        wake.visible = S[0] === 1 && S[2] < END; wake.position.z = Math.sin(t * 9) * .25;
        boat.position.y = Math.sin(t * 1.7) * .02;
        [7, 9].forEach((i, k) => {
          const v = gooseViews[k], id = S[i];
          v.g.visible = id !== 0;
          if (!id) return;
          const q = gooseSpot(Math.abs(id)), a = S[i + 1];
          if (id > 0) {
            const u = clamp((a - .8) / (ABOARD - .8), 0, 1), swim = clamp(a / .8, 0, 1);
            v.g.position.set(q.side * lerp(lerp(12, 6.2, swim), 3.4, u), lerp(W + .1, 0, u) + Math.sin(u * Math.PI) * 2, q.z);
            v.g.rotation.set(0, -q.side * Math.PI / 2, a > ABOARD ? Math.sin(t * 9) * .1 : 0);
            v.neck.rotation.x = a > ABOARD ? Math.max(0, Math.sin(t * 5 + k)) * .6 : -.2;
          } else { v.g.position.set(q.side * (3.4 + a * 9), Math.sin(Math.min(1, a / .9) * Math.PI) * 3.4 - a, q.z); v.g.rotation.set(0, q.side * Math.PI / 2, Math.sin(t * 30) * .4); }
        });
      },
      hud() { const geese = [7, 9].some(i => S[i] > 0 && S[i + 1] > ABOARD); return `${geese ? 'Shoo the goose!' : 'Lean to steer'} - ${Math.round(S[2] / END * 100)}%${S[4] ? ' - knocks ' + S[4] + '/3' : ''}`; },
      target() {
        const i = [7, 9].find(i => S[i] > 0 && S[i + 1] > ABOARD);
        if (i !== undefined) { const q = gooseSpot(S[i]); return { x: q.side * 3.4, y: 0, z: q.z }; }
        const q = gaps.find(q => q.D > S[2] - 6.5);
        return q && q.D - S[2] < 40 ? C.spot(F, q.D, q.x, W + 1) : { x: 0, y: 1, z: -12 };
      },
      centre: () => ({ x: 0, y: 0, z: -6 }),
      camera: () => view(0, (ctx.me?.y ?? 0) * .6, .4, 17.5, .84, .25)
    });
    made.peek = { C, gaps, rocks, dam, island, gooseSpot, ABOARD };
    return made;
  }
  DEFS.log_raft = { name: 'The Great Log Run', hint: 'Stand left or right to steer down a winding river of falls', items: ['great_paddle'], seconds: 100, stage: raftStage, make: raftMake };

  /* ================= 2. bean_ride: ride the tip of a growing beanstalk ================= */
  const BEAN = { END: 262, REST: [0, 90, 180], DEEP: 36 };
  // where a stone hook can pass: six places round the main leaf, one on the high side leaf, one on the low one
  const NOTCH = [[0, 0, 3.7], [3.3, 0, 1.7], [3.1, 0, -2.4], [0, 0, -3.7], [-3.1, 0, -2.4], [-3.3, 0, 1.7], [9.6, 1.8, 0], [-9.6, -1.8, 0]];
  function beanStage() {
    return stageMap({
      name: 'Ride the Sprout', line: 'Up and round the old sky tower, hook by hook.', floorY: -BEAN.DEEP, start: [0, 0, 1.5],
      sky: ['#3a62c8', '#ffcfd8'], fog: [40, 120], sun: '#fff2c0', light: [1, .9, .86], abyss: 'dark', colors: ['#9fb6ee', '#e9ecff', '#ffffff'],
      pieces: [
        { k: 'disc', id: 'leafdeck', x: 0, y: 0, z: 0, r: 4.6, hide: true },
        { k: 'ramp', a: [4.2, 0, 0], b: [8.4, 1.8, 0], w: 3, hide: true }, { k: 'deck', x: 9.8, y: 1.8, z: 0, w: 2.8, d: 4.6, hide: true },
        { k: 'ramp', a: [-4.2, 0, 0], b: [-8.4, -1.8, 0], w: 3, hide: true }, { k: 'deck', x: -9.8, y: -1.8, z: 0, w: 2.8, d: 4.6, hide: true }
      ], marks: { high: [9.8, 1.8, 0], low: [-9.8, -1.8, 0] },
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
    const hooks = [];
    let last = -1;
    for (let H = 17, k = 0; H < END - 8; H += 13, k++) {
      let n = R() * 8 | 0;
      if (k < 2) n = [3, 1][k]; else if (n === last) n = (n + 3) % 8;
      last = n; hooks.push({ H, n });
    }
    const S = new Array(13).fill(0);
    const hookViews = [], stems = [], clouds = [];
    let platform, cushion, garden, goRing, waitRing, aphid, tower, vh = 0;

    const speed = () => ((S[1] >= 2 ? 2.5 : head() === 1 ? 2.7 : 3.1) + (S[10] > 0 ? 1.4 : 0)) * (S[4] ? .5 : 1);
    const span = () => S[1] >= 2 ? 3.8 : 2.9;                  // how long a hook stays in reach, in height
    const cloudOn = () => !!ctx.has?.('pocket_cloud');
    const spotOf = n => NOTCH[n];

    function leafBlade(w, x, y, z, yaw, len, wid, c, tip = 0) {      // a broad leaf made of stepped strips with a bright rib
      const steps = 6, dx = Math.sin(yaw), dz = Math.cos(yaw);
      for (let i = 0; i < steps; i++) {
        const u = (i + .5) / steps, ww = wid * Math.sin(Math.PI * Math.min(.94, u * .9 + .08)), d = len * u;
        w.box(x + dx * d, y - u * u * tip - (i % 2) * .012, z + dz * d, ww, .2, len / steps + .12, shade(c, .9 + u * .28), 'leaf', 0, yaw, 0);
      }
      for (let i = 0; i < steps; i++) { const u = (i + .5) / steps; w.box(x + dx * len * u, y - u * u * tip + .12, z + dz * len * u, .14, .08, len / steps + .1, '#d8f59a', 'plain', 0, yaw, 0); }
    }
    function hookModel(p, k) {                             // a stone arm off the old tower with a brass ring on the end
      return model(p, (b, l) => {
        const n = hooks[k].n, [nx, , nz] = NOTCH[n], dx = -nx, dz = -17 - nz, len = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
        for (let i = 1; i < len / 1.4; i++) b.box(dx / len * i * 1.4, .9 + i * .03, dz / len * i * 1.4, .5, .5, 1.45, i % 2 ? '#c8b8a8' : '#b0a090', 'stone', 0, a, 0);
        loop(l, 0, 0, 0, .85, 16, .2, GOLD, 'plain', true);
        b.box(0, .95, 0, .34, .5, .34, '#8a7a6a', 'stone'); l.box(0, -1, 0, .1, .9, .1, '#8ad85a'); l.box(0, -1.55, 0, .34, .24, .34, '#ff8ab8', 'plain', 0, .785, 0);
      });
    }
    function skyTower(parent) {
      return spire(parent, 0, -17, 9, (b, l, i) => {
        const c = i % 2 ? '#d8c8d8' : '#cbb8cc';
        b.box(0, 5, 0, 7.4, 10, 7.4, c, 'brick'); b.box(0, 5, 0, 6.6, 10.02, 6.6, shade(c, .9), 'brick', 0, .785, 0);
        b.box(0, 9.7, 0, 9, .6, 9, '#8a78a0', 'stone'); b.box(0, .5, 0, 8, .34, 8, '#8a78a0', 'stone');
        for (let f = 0; f < 4; f++) { const a = f * TAU / 4; l.box(Math.sin(a) * 3.75, 5.2, Math.cos(a) * 3.75, 1.3, 2.4, .12, (f + i) % 3 ? '#ffd27a' : '#2a2050', 'plain', 0, a, 0); b.box(Math.sin(a) * 3.85, 6.6, Math.cos(a) * 3.85, 1.9, .34, .4, '#8a78a0', 'stone', 0, a, 0); }
        for (let v = 0; v < 12; v++) { const a = v * .5 + i; b.box(Math.sin(a) * 4.5, v * .84, Math.cos(a) * 4.5, 1.6, .4, .5, '#4a9a3c', 'leaf', 0, a, 0); }
      });
    }
    function aphidModel(p) {
      return model(p, (b, l) => {
        b.box(0, .62, 0, 1.2, .9, 1.5, '#b8e048', 'scale'); b.box(0, .7, -.7, .9, .66, .6, '#a0c838', 'scale'); b.box(0, .5, .95, .8, .7, .55, '#8ab028', 'scale');
        for (const s of [-1, 1]) { l.box(s * .26, .66, 1.24, .26, .28, .08, WHITE); l.box(s * .26, .64, 1.3, .12, .14, .04, '#201018'); b.box(s * .3, 1.2, 1.1, .08, .6, .08, '#5a7018', 'bark', .5, 0, s * -.4); for (let k = -1; k <= 1; k++) b.box(s * .72, .2, k * .5, .5, .12, .12, '#5a7018', 'bark', 0, 0, s * -.5); }
      });
    }

    const made = event(S, {
      who: 'Nib', color: '#8aff9a', title: 'RIDE THE SPROUT', sub: 'Lasso the stone hooks as they pass. Shoo the aphids', go: 'IT IS GROWING!', wait: 4.5,
      lines: ['The sprout can only climb if it holds on. Stand by a hook and swing!', 'Green ring means NOW. Aphids slow us down, so bonk them off the leaf.'],
      failWord: 'THE SPROUT WILTS!', easier: 'The sprout slows down, so every hook lingers. You have got this.', winWord: 'CLOUD TOP!', winSub: 'The sprout sighs happily',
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
          for (const [s, y] of [[1, 1.8], [-1, -1.8]]) {      // the stems up and down to the side leaves
            const tilt = Math.atan2(y, 4.2), len = Math.hypot(4.2, y);
            b.box(s * 6.3, y / 2 - .2, 0, len, .36, 3.1, '#4fa83c', 'leaf', 0, 0, s * tilt);
            for (let k = 0; k < 4; k++) b.box(s * (4.9 + k), y * (k * 1 + .7) / 4.2 + .02, 0, .18, .05, 3, '#d8f59a', 'plain', 0, 0, s * tilt);
            b.box(s * 9.8, y - .2, 0, 2.9, .4, 4.6, '#66c24a', 'leaf'); b.box(s * 9.8, y - .5, 0, 2.2, .3, 3.6, '#3f9236', 'leaf');
            b.box(s * 9.8, y + .006, 0, 2.6, .012, .24, '#d8f59a'); for (const z of [-2.35, 2.35]) b.box(s * 9.8, y + .12, z, 3, .5, .3, '#46a83c', 'leaf'); b.box(s * 11.3, y + .12, 0, .3, .5, 4.9, '#46a83c', 'leaf');
          }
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
        hooks.forEach((q, k) => hookViews.push(hookModel(root, k)));
        tower = skyTower(root);
        goRing = marker(root, '#8aff9a', 1.5, 22); waitRing = marker(root, '#ffd23d', 1.2, 18);
        aphid = aphidModel(root); aphid.visible = false;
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
      host(dt, hits) {
        const at = (h, n, r) => Math.hypot(h.x - spotOf(n)[0], h.z - spotOf(n)[2]) < r && Math.abs(h.y - spotOf(n)[1]) < 1.6;
        if (S[10] > 0) S[10] = Math.max(0, S[10] - dt);
        const was = S[2];
        S[2] = Math.min(END, S[2] + speed() * dt);
        if (BEAN.REST.some(c => c > 0 && was < c && S[2] >= c)) { S[5] = 0; if (cloudOn()) S[9] = 1; }
        if (was === 0 && cloudOn()) S[9] = 1;
        const q = hooks[S[8]];
        if (q) {
          if (Math.abs(S[2] - q.H) <= span() && hits.some(h => at(h, q.n, 3))) { S[7]++; S[8]++; S[10] = 1.6; }
          else if (S[2] > q.H + span()) { S[8]++; if (S[9] > 0) S[9] = 0; else { S[5]++; S[6]++; } }
        }
        // aphids climb aboard and suck the growth out of it
        if (!S[4]) { if ((S[11] += dt) > (head() === 1 ? 19 : 13) && S[2] < END - 30) { S[4] = 1 + (noise(S[2], 3) * 6 | 0); S[11] = 0; } }
        else if (hits.some(h => at(h, S[4] - 1, 2.6))) { S[4] = 0; S[11] = 0; }
        if (S[5] >= 3 && S[1] >= 4) S[5] = 0;             // a very patient sprout stops wilting
        if (S[5] >= 3) {                                  // three lost holds: droop back to the last resting leaf
          const c = [...BEAN.REST].reverse().find(v => v <= S[2]) ?? 0;
          S[1]++; S[2] = c; S[5] = 0; S[10] = 0; S[4] = 0; S[11] = 0; if (cloudOn()) S[9] = 1;
          S[8] = hooks.filter(v => v.H <= c + 6).length;
        }
        if (S[2] >= END && !S[12]) S[12] = .01;
      },
      react(P) {
        const q = hooks[P[8]];
        if (S[7] > P[7] && q) { const [x, y, z] = spotOf(q.n); chime(660 + S[7] * 30, .1); ctx.floatText(x, y + 2.6, z, 'LASSOED!', GOLD); puff(x, y + 1.6, z, [GOLD, '#8aff9a', WHITE], 30, 5, 4, .16); }
        if (S[6] > P[6]) { ctx.shake(.5); thud(); ctx.floatText(0, 2.6, 0, S[5] >= 2 ? 'ONE MORE AND IT WILTS!' : 'MISSED THE HOLD!', RED); }
        else if (S[9] < P[9] && S[1] === P[1]) { ctx.floatText(0, 2.6, 0, 'CLOUD CUSHION!', WHITE); whoosh(); puff(0, .6, 0, [WHITE, '#e8f0ff'], 40, 7, 3, .3, 1, 3); }
        if (S[4] && !P[4]) { const [x, y, z] = spotOf(S[4] - 1); ctx.callout('APHID! BONK IT'); beep(330); puff(x, y + .5, z, ['#b8e048', '#8ab028'], 18, 3, 4); }
        if (!S[4] && P[4] && S[1] === P[1]) { const [x, y, z] = spotOf(P[4] - 1); beep(880); ctx.floatText(x, y + 2, z, 'SPLAT!', '#c8f08a'); puff(x, y + .6, z, ['#b8e048', '#e8ffb0'], 34, 7, 4, .2); }
        if (BEAN.REST.some(c => c > 0 && P[2] < c && S[2] >= c)) { ctx.callout('A RESTING LEAF'); chime(523); }
      },
      view(dt, t) {
        const go = S[0] === 1 && S[2] < END ? 1 : 0;
        vh = Math.abs(S[2] - vh) > 8 ? S[2] : damp(vh + speed() * dt * go, S[2], 6, dt);
        const sway = Math.sin(vh * .07) * 2.2;
        const gap = 2.7, len = gap * stems.length;
        stems.forEach((g, i) => {
          const depth = (((i * gap + vh) % len) + len) % len, u = depth / len;
          g.position.set(-sway * u * u, -3.6 - depth, -u * u * 3); g.rotation.z = sway * u * .05;
        });
        tower(vh * 1.2, vh * .035);
        for (const c of clouds) {
          const i = c.i, y = 16 - ((((noise(i, 21) * 46 + vh * (.8 + noise(i, 22) * .5)) % 46) + 46) % 46) - 6;
          const a = i * 2.4, r = 24 + noise(i, 23) * 24;
          c.g.position.set(Math.sin(a + vh * .02) * r, y - 8, -Math.abs(Math.cos(a + vh * .02) * r) + 6);
        }
        hooks.forEach((q, k) => {
          const up = q.H - vh, v = hookViews[k], [x, y, z] = spotOf(q.n);
          v.visible = k >= S[8] && k < S[8] + 2 && up < 18;
          if (v.visible) v.position.set(x, y + 1.2 + up * .7, z);
        });
        const q = hooks[S[8]], up = q ? q.H - vh : 99, now = q && Math.abs(q.H - S[2]) <= span();
        goRing.visible = !!now && S[0] === 1; waitRing.visible = !now && up < 14 && up > 0;
        for (const m of [goRing, waitRing]) if (m.visible) { const [x, y, z] = spotOf(q.n); m.position.set(x, y + .1, z); m.scale.setScalar(m === goRing ? 1 + Math.sin(t * 12) * .1 : 1.5 - up / 28); m.rotation.y = t; }
        aphid.visible = !!S[4];
        if (S[4]) { const [x, y, z] = spotOf(S[4] - 1); aphid.position.set(x, y + Math.abs(Math.sin(t * 9)) * .1, z); aphid.rotation.y = Math.atan2(-x, -z); }
        cushion.visible = cloudOn(); cushion.rotation.y = t * .25; cushion.scale.setScalar(S[9] > 0 ? 1 : .8);
        garden.visible = END - vh < 40; garden.position.y = (END - vh) * .9;
        platform.rotation.set(0, 0, -sway * .003);
      },
      hud() { const q = hooks[S[8]]; return `${S[4] ? 'Bonk the aphid!' : q && Math.abs(q.H - S[2]) <= span() ? 'SWING NOW!' : 'Wait by the yellow ring'} - ${Math.round(S[2] / END * 100)}%${S[5] ? '  slips ' + S[5] + '/3' : ''}`; },
      target() { if (S[4]) { const [x, y, z] = spotOf(S[4] - 1); return { x, y, z }; } const q = hooks[S[8]]; if (!q || q.H - S[2] > 14) return null; const [x, y, z] = spotOf(q.n); return { x, y, z }; },
      centre: () => ({ x: 0, y: 0, z: -3 }),
      camera: () => S[12] > 0 ? view(0, 1.5, -7, 21, .52, 0) : view(0, ctx.me?.y ?? 0, -1.8, globalThis.innerHeight > globalThis.innerWidth ? 23 : 17.5, .72, .3)      // the side leaves must fit a tall screen
    });
    made.peek = { hooks, NOTCH, span };                       // for tests and curious integrators
    return made;
  }
  DEFS.bean_ride = { name: 'Ride the Sprout', hint: 'Swing by each stone hook as it passes. Bonk aphids', items: ['pocket_cloud'], seconds: 90, stage: beanStage, make: beanMake };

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
    // the race weaves: every few hoops the sky road swings round another range
    const C = course([[60], ...Array.from({ length: 14 }, (_, i) => [[50, i % 2 ? -1.15 : 1.15], [45]]).flat()]);
    const rings = [], peaks = [];
    let x = 0, alt = 8;
    for (let i = 0; i < 44; i++) {
      x = clamp(x + (R() < .5 ? -1 : 1) * rr(2.5, 7), -10, 10);
      alt = clamp(alt + (i % 2 ? 1 : -1) * rr(2, 7), 3, 17);
      rings.push({ D: 36 + i * 30, x, alt });
      if (i % 3 === 2) peaks.push({ D: 36 + i * 30 + 15, x: clamp(x + rr(-3, 3), -9, 9), h: rr(3, 6.5) });
    }
    const S = new Array(16).fill(0);      // 13 the storm crow behind us, 15 finale
    let chaser;
    S[13] = -30;
    let lit = [0, 0];                                     // burner bonks at the last two hoops (host only)
    const ringViews = [], peakViews = [], clouds = [], rivals = [];
    let basket, envelope, flame, ventFlap, cushion, hint, gauge, needles, vd = 0, vx = 0, va = 6, flare = 0, F = C.frame(0, 0);

    const cloudOn = () => !!ctx.has?.('pocket_cloud');
    const speed = () => S[1] >= EASY ? 5.6 : head() === 1 ? 6.4 : 6.9;
    const tol = () => { const help = Math.min(5, Math.max(0, S[8] - 3) * .3); return S[1] >= EASY ? [4.4 + help, 3.5 + help] : [3.4 + help, 2.6 + help]; };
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

    const made = event(S, {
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
        chaser = group(root); angry(chaser, '#2a2038', '#54486a', .8);
        envelope = group(root);
        model(envelope, (b, l) => {
          balloonShape(b, l, 7, 15.4, ['#e8484a', '#ffd66a', '#2ab0a8', '#fff2d8']);
          for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(Math.sin(a) * 3.2, 8.2, Math.cos(a) * 3.2, 1.75, .8, .3, i % 2 ? '#2a5ab8' : '#ffd66a', 'cloth', 0, a, 0); }
        });
        hint = { up: group(root, 0, 2.6, -4.6), down: group(root, 0, 2.6, -4.6), left: group(root, -3.4, 2.4, -4.6), right: group(root, 3.4, 2.4, -4.6) };
        for (const [key, turn, c] of [['up', Math.PI, '#ffd23d'], ['down', 0, '#6ad0ff'], ['left', -Math.PI / 2, '#ffd23d'], ['right', Math.PI / 2, '#ffd23d']]) model(hint[key], (b, l) => { for (let k = 0; k < 2; k++) for (const e of [-1, 1]) l.box(e * .32, (k * .55 - .2) - Math.abs(e) * .1, 0, .84, .2, .1, c, 'plain', 0, 0, e * .68); }).rotation.z = turn;
        needles = C.ribbon(root, 24, 7, 36, (b, l, i) => {       // stone needles that mark the bends
          for (const s of [-1, 1]) {
            const k = i * 2 + (s > 0 ? 1 : 0), x = s * (17 + noise(k, 1) * 6), top = 4 + noise(k, 2) * 15, z = noise(k, 3) * 14 - 7;
            for (let j = 0; j < 8; j++) { const w = 2 + j * .65; b.box(x + noise(k, j + 5) * .6 - .3, top - 2.2 - j * 4, z, w, 4.1, w * .9, j % 2 ? '#7a7498' : '#8a84a8', 'stone', 0, noise(j, k), 0); }
            b.box(x, top + .2, z, 2.4, .5, 2.2, k % 3 ? '#f4f8ff' : '#7aa858', k % 3 ? 'snow' : 'leaf', 0, noise(k, 4), 0);
            if (k % 4 === 1) { b.box(x, top + 1.1, z, 1.6, 1.3, 1.6, '#e8d8c0', 'brick'); b.box(x, top + 2.1, z, 2, .7, 2, '#c84a4a', 'roof'); l.box(x - s * .83, top + 1.1, z, .06, .6, .5, '#ffd27a'); }
          }
        });
        rings.forEach((r, k) => ringViews.push(ringModel(root, k)));
        peaks.forEach(q => peakViews.push(peakModel(root, q)));
        for (let i = 0; i < 24; i++) clouds.push(model(root, (b, l) => cloud(l, 0, 0, 0, 2 + noise(i, 2) * 3.2, i)));
        for (let i = 0; i < 3; i++) rivals.push(model(root, (b, l) => {
          balloonShape(b, l, 2.6, 4.6, [['#8a4ac8', '#ffd66a'], ['#3a8a4a', '#fff2d8'], ['#e86a2a', '#2a4a8a']][i]);
          b.box(0, 0, 0, 1.6, 1.1, 1.6, '#a8743a', 'bark'); for (const s of [-1, 1]) b.box(s * .7, 1.5, 0, .07, 2.4, .07, '#d8c8a0', 'cloth', 0, 0, -s * .2);
          b.box(0, .95, .2, .6, .55, .55, '#5ac84a'); l.box(-.15, 1.02, .5, .13, .1, .03, WHITE); l.box(.15, 1.02, .5, .13, .1, .03, WHITE);
        }));
      },
      setback() {
        S[1]++; S[6] = Math.max(0, S[6] - 3); S[4] = 6; S[5] = 0; S[13] = S[2] - 30;
        return true;
      },
      host(dt, hits) {
        const [lx] = lean(2.8, 3);
        S[3] = clamp(S[3] + lx * 6.2 * dt, -11, 11);
        // the burner: any attack next to it
        for (const h of hits) if (Math.hypot(h.x, h.z + 3.55) < 3.2 && Math.abs(h.y) < 2) { S[5] = Math.min(4.4, S[5] + 2); S[10]++; }
        if (head() === 1) { if (near(0, 2.3, 1.15).length) S[9] = 4; }
        else S[9] = near(0, 2.3, 1.15).length ? .2 : 0;
        S[9] = Math.max(0, S[9] - dt);
        S[5] = Math.max(0, S[5] - 1.25 * dt);
        const sink = cloudOn() ? .3 : .65, down = venting() ? 2.8 : 0;
        S[4] = clamp(S[4] + (Math.min(3.4, S[5]) - sink - down) * 1.45 * dt, 0, BAL.TOP);
        S[2] += speed() * dt;
        S[13] = Math.max(S[13] + speed() * .9 * dt, S[2] - 34);
        if (S[2] - S[13] < 4) { S[1]++; S[6] = Math.max(0, S[6] - 2); S[13] = S[2] - 28; }      // struck: two hoops blown away
        const r = rings[S[7]];
        if (r && S[2] >= r.D) {
          S[7]++;
          const [tx, ty] = tol();
          const flew = S[10] > lit[1] && S[4] > .5; lit = [S[10], lit[0]];
          if (flew && Math.abs(r.x - S[3]) < tx && Math.abs(r.alt - S[4]) < ty) S[6]++; else { S[13] += 8; if (++S[8] % 6 === 0) S[1]++; }
          if (S[7] >= rings.length - 1) S[13] -= S[2], S[7] = 0, S[2] = 0, S[12] = 0;      // the course loops if need be
        }
        const q = peaks[S[12]];
        if (q && S[2] >= q.D) {
          S[12]++;
          if (Math.abs(q.x - S[3]) < 4.2 && S[4] < q.h - (S[1] >= EASY ? 1 : 0)) { S[13] += 8; S[11]++; S[5] = 4; S[4] = Math.min(BAL.TOP, q.h + 1.5); if (S[11] % 2 === 0) S[1]++; }
          // (a fail only costs a little health, never the hoops already flown)
        }
        if (S[6] >= BAL.NEED && !S[15]) S[15] = .01;
      },
      react(P) {
        if (S[10] > P[10]) { flare = .55; tone(90, 220, .35, 'sawtooth', .13); puff(0, 2.6, -3.55, ['#ff8a2a', GOLD, '#fff2a8'], 16, 2, 5, .2, .7, -2); }
        if (S[6] > P[6]) { chime(523 * Math.pow(1.06, S[6]), .11); ctx.floatText(0, 3, 0, 'HOOP ' + S[6] + ' OF ' + BAL.NEED, GOLD); puff(0, 2, 0, [GOLD, '#fff2a8', '#5aff8a'], 40, 8, 3, .2, 1, 4); }
        else if (S[8] > P[8]) { tone(300, 180, .25, 'triangle', .1); ctx.floatText(0, 3, 0, 'MISSED: IT GAINS!', '#ff8a8a'); }
        if (chaseGap(S, 13) < 13 && chaseGap(P, 13) >= 13) { ctx.callout('THE STORM CROW!'); ctx.say('Nib', 'It gains every time we miss. Make the next hoops!', RED); tone(600, 140, .6, 'sawtooth', .12); }
        if (S[11] > P[11]) { ctx.shake(.7); thud(); puff(0, -1, 0, ['#ffffff', '#a8a0c0'], 36, 6, 5, .28); if (S[1] === P[1]) { ctx.floatText(0, 3, 0, 'BONK! A PEAK!', RED); hurtMe(16); } }
        if (venting() && S[9] > 0 && !(P[9] > 0)) { whoosh(); }
      },
      view(dt, t) {
        const go = S[0] === 1 && !S[15] ? 1 : 0;
        vd = Math.abs(S[2] - vd) > 8 ? S[2] : damp(vd + speed() * dt * go, S[2], 6, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 9, dt); va = Math.abs(S[4] - va) > 8 ? S[4] : damp(va, S[4], 8, dt);
        F = C.frame(vd, vx);
        needles({ ...F, y: va - 2 });
        alongside(chaser, C, F, vd, vx, chaseGap(S, 13), 8.2, 4.6, -.6 + Math.sin(t * 3) * .8);
        chaser.visible &&= S[0] === 1 && !S[15];
        rings.forEach((r, k) => {
          const v = ringViews[k];
          v.g.visible = k >= S[7] - 1 && r.D - vd < 100 && r.D - vd > -5 && k < S[7] + 3;
          if (!v.g.visible) return;
          const q = C.spot(F, r.D, r.x);
          v.g.position.set(q.x, r.alt - va + 1, q.z); v.g.rotation.y = q.turn;
          const [tx, ty] = tol(), ok = Math.abs(r.x - S[3]) < tx && Math.abs(r.alt - S[4]) < ty;
          v.gold.visible = !ok; v.green.visible = ok;
          v.g.scale.setScalar((tx / 3.4) * (k === S[7] ? 1 + Math.sin(t * 5) * .02 : 1));
          v.g.rotation.z = Math.sin(t + k) * .03;
        });
        const next = rings[S[7]];
        const show = next && S[0] === 1 && !S[15];
        hint.up.visible = show && next.alt - S[4] > 1.8; hint.down.visible = show && next.alt - S[4] < -1.8;
        hint.left.visible = show && next.x - S[3] < -2.4; hint.right.visible = show && next.x - S[3] > 2.4;
        for (const key of ['up', 'down', 'left', 'right']) hint[key].scale.setScalar(1 + Math.sin(t * 7) * .12);
        peaks.forEach((q, k) => { C.put(peakViews[k], F, q.D, q.x, 0, 110, 10); peakViews[k].position.y = q.h - va - 1; });
        clouds.forEach((g, i) => {
          const span = 180, z = 24 - ((((noise(i, 31) * span - vd * (1 + noise(i, 32) * .3)) % span) + span) % span);
          g.position.set((i % 2 ? 1 : -1) * (24 + noise(i, 33) * 30) - vx, -18 + noise(i, 34) * 22 - va * .9, z);
          if (i % 6 === 0) g.position.set((noise(i, 35) - .5) * 30 - vx, -16 - va, z);
        });
        rivals.forEach((g, i) => g.position.set([-21, 19, 8][i] - vx * .5 + Math.sin(t * .3 + i * 2) * 2, [1, -2, -9][i] - va * .5 + Math.sin(t * .7 + i) * .8, [-30, -44, -62][i] + Math.sin(t * .21 + i) * 5));
        // the whole envelope only shows while the camera is stepped back
        envelope.visible = S[0] === 0 || S[15] > 0;
        flare = Math.max(0, flare - dt);
        flame.scale.set(1, .35 + Math.min(1, S[5] / 2.5) * .75 + flare * 1.6 + Math.sin(t * 23) * .06, 1);
        ventFlap.position.y = venting() ? .02 : .07 + Math.sin(t * 4) * .012;
        cushion.visible = cloudOn();
        basket.rotation.z = -lean(2.8, 3)[0] * .012;
      },
      hud() { return `Hoops ${S[6]}/${BAL.NEED}  height ${Math.round(S[4])}${S[9] > 0 && head() === 1 ? '  vent open' : S[4] < 1 ? '  BONK the burner!' : ''}${chaseGap(S, 13) < 20 ? '  CROW ' + Math.round(chaseGap(S, 13)) + ' behind' : ''}`; },
      target() { const r = rings[S[7]]; if (!r) return null; const q = C.spot(F, r.D, r.x); return { x: q.x, y: r.alt - S[4] + 1, z: q.z }; },
      centre: () => ({ x: 0, y: 2, z: -5 }),
      camera: () => S[0] === 0 || S[15] > 0 ? view(0, 6, -1, 34, .18, 0) : view(0, -.2, -2.4 + chaseView(chaseGap(S, 13)) * .6, 14 + chaseView(chaseGap(S, 13)), .7, .25)
    });
    made.peek = { rings };
    return made;
  }
  DEFS.balloon_basket = { name: 'Balloon Ring Race', hint: 'Bonk the burner to rise, stand on the vent to sink', items: ['pocket_cloud'], seconds: 90, stage: balloonStage, make: balloonMake };

  /* ================= 4. teacup_slide: a giant saucer down the longest tablecloth ================= */
  const CUP = { END: 560, CP: [0, 190, 385], HALF: 6.4, GAPS: [74, 140, 236, 312, 430, 512], CLOTH: -1.7 };
  function cupStage() {
    return stageMap({
      name: 'Saucer Run', line: 'Down the cake mountain. No rails.', floorY: -60, start: [0, 0, .5],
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
    const { rr } = seeded(R), END = CUP.END, Y = CUP.CLOTH;
    // corner after corner, dropping all the way down
    const C = course([[36], [46, 1.5, -5], [30, -.2, -2], [48, -1.7, -6], [26, 0, -2], [50, 1.9, -6], [38, -1.2, -4], [46, -1.6, -6], [52, 1.6, -5], [38, -1.3, -4], [60, 1.3, -6], [52, -.4, -3], [80]]);
    const lumps = [];
    for (let D = 30; D < END - 20; D += 15) lumps.push({ D, x: clamp(C.bend(D) * 90 + rr(-4, 4), -5, 5) });
    const S = new Array(17).fill(0);      // 14 the teapot behind us, 15 how long we wobble, 16 finale
    let chaser;
    S[14] = -30;
    const lumpViews = [], gapViews = [];
    let saucer, track, spoon, rollSign, bendSign, goalView, vd = 0, vx = 0, dust = 0, F = C.frame(0, 0);

    const paddle = () => !!ctx.has?.('great_paddle');
    const pace = () => S[1] >= EASY ? 9 : head() === 1 ? 9.8 : 10.6;
    const speed = () => pace() * (S[15] > 0 ? .45 : 1);      // a chipped saucer wobbles, and the teapot gains
    const need = () => Math.max(1, Math.ceil(head() * .6));
    const gapAt = () => CUP.GAPS[S[7]] ?? 1e9;
    const rolled = () => { let n = 0; for (let m = S[8]; m > 0; m = Math.floor(m / 2)) n += m % 2; return n; };
    // the pull toward the outside of a corner, in units a second (+ is right)
    const fling = D => -C.bend(D) * speed() ** 2 * (S[1] >= EASY ? .85 : 1.12);

    function pot(b, l, x, y, z, s, c) {                  // a giant teapot
      b.box(x, y + 2.2 * s, z, 4.4 * s, 3.4 * s, 4.4 * s, c, 'plain'); b.box(x, y + 2.2 * s, z, 3.9 * s, 3.9 * s, 3.9 * s, c, 'plain', 0, .785, 0);
      b.box(x, y + .25 * s, z, 3.2 * s, .5 * s, 3.2 * s, GOLD, 'metal'); b.box(x, y + 4.4 * s, z, 2.6 * s, .6 * s, 2.6 * s, '#ffffff', 'plain'); b.box(x, y + 5.1 * s, z, .8 * s, .8 * s, .8 * s, GOLD, 'metal', 0, .785, 0);
      const d = x > 0 ? -1 : 1;
      for (let i = 0; i < 4; i++) b.box(x + d * (2.2 + i * .55) * s, y + (1.8 + i * .7) * s, z, .9 * s, 1 * s, .9 * s, c, 'plain', 0, 0, d * -.6);
      for (const [dx, dy, w, h] of [[2.9, 3.4, .5, 2], [2.5, 4.3, 1, .5], [2.5, 2.3, 1, .5]]) b.box(x - d * dx * s, y + dy * s, z, w * s, h * s, .6 * s, GOLD, 'metal');
      for (let i = -1; i <= 1; i++) { l.box(x + i * 1.3 * s, y + 2.4 * s, z + 2.23 * s, .7 * s, .7 * s, .06, '#ff8ab8', 'plain', 0, 0, .785); l.box(x + i * 1.3 * s, y + 2.4 * s, z + 2.28 * s, .26 * s, .26 * s, .06, '#fff2a8'); }
    }
    function trackSlice(b, l, i) {
      for (let cx = 0; cx < 4; cx++) for (let cz = 0; cz < 3; cz++) b.box(-6 + cx * 4, Y - .5, -4 + cz * 4, 4.01, 1, 4.3, ['#ffffff', '#ffd0e0', '#ff9cc0'][(cx % 2) + ((cz + i) % 2)], 'cloth');
      for (const s of [-1, 1]) {
        for (let j = 0; j < 5; j++) { const z = -4.8 + j * 2.4; b.box(s * 8.15, Y - .1, z, .5, .34, 2.45, '#fff8f0', 'snow'); b.box(s * 8.28, Y - .7 - (j % 3) * .25, z, .34, .9 + (j % 3) * .5, .8, '#fff8f0', 'snow'); }
        const k = i * 2 + (s > 0 ? 1 : 0), x = s * (17 + noise(k, 1) * 7), low = Y - 9 - noise(k, 2) * 7, z = noise(k, 3) * 4 - 2;
        if (k % 4 === 0) pot(b, l, x, low + 2, z, 1.2, ['#8ac8e8', '#c8a0e8', '#a8e0b8'][i % 3]);
        else if (k % 4 === 2) for (let n = 0; n < 6; n++) b.box(x + (n % 2) * .4, low + n * 1.5, z, 3.6, 1.1, 3.6, n % 2 ? '#c8854a' : '#fff0d8', 'sand', 0, n * .4, 0);
        else for (let n = 0; n < 3; n++) { const w = 7 - n * 1.9; b.box(x, low + n * 2.6, z, w, 2.2, w, ['#f8c890', '#f4a0c0', '#c8a0e8'][n], 'sand'); b.box(x, low + n * 2.6 + 1.2, z, w + .5, .4, w + .5, '#fff8f0', 'snow'); }
        b.box(x, low - 12, z, 1.2, 22, 1.2, '#d8b870', 'metal');
      }
      // the tiers of cake under the road
      for (let n = 0; n < 4; n++) b.box(0, Y - 2.2 - n * 3.6, 0, 13 - n * 2.2, 2.6, 11.9, ['#f4a0c0', '#f8c890', '#c8a0e8', '#a8d8c8'][(n + i) % 4], 'sand');
      for (let j = 0; j < 6; j++) l.box((noise(i, j) - .5) * 14, Y + .03 + j * .001, -5 + noise(j, i) * 10, .12, .02, 1 + noise(i + j, 4) * 2.4, '#ffffff');
    }
    const made = event(S, {
      who: 'Nib', color: '#ff9ac8', title: 'SAUCER RUN', sub: 'Lean INTO the corners. Roll to hop the tea rivers!', go: 'PUSH OFF!', wait: 4.5,
      lines: ['No rails! Corners fling us out, so everybody lean INTO the bend.', 'When a river of tea comes up, everybody ROLL at once to hop it!'],
      failWord: 'CRASH LANDING!', easier: 'Someone buttered less. We slide slower, and corners pull less.', winWord: 'TEA TIME!', winSub: 'Not a single chip in the china',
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
        track = C.ribbon(root, 12, 14, 30, trackSlice);
        lumps.forEach(() => lumpViews.push(model(root, (b, l) => { b.box(0, .9, 0, .9, .9, .9, '#fffaf0', 'snow', .6, .6, 0); for (let i = 0; i < 4; i++) l.box(Math.sin(i * 1.57) * .9, .9 + (i % 2) * .4, Math.cos(i * 1.57) * .9, .14, .14, .14, '#fff2a8', 'plain', .785, .785, 0); })));
        bendSign = group(root, 0, .05, -3.8); arrow(bendSign, '#ffd23d', 1.4);
        CUP.GAPS.forEach((D, k) => gapViews.push(model(root, (b, l) => {
          b.box(0, Y + .02, 0, 16.4, .06, 3.6, '#a8582a', 'sand');
          for (let i = 0; i < 13; i++) l.box(-7.7 + i * 1.28, Y + .07 + (i % 3) * .004, (noise(k, i) - .5) * 2.6, .8 + noise(i, k), .02, .2, i % 2 ? '#e8a860' : '#c87a3a');
          for (let i = 0; i < 12; i++) for (const s of [-1, 1]) b.box(-7.7 + i * 1.4, Y + .2 + noise(i, s) * .25, s * 2.1, 1.2, .5, .7, '#ffffff', 'plain', noise(k, i + s) - .5, noise(i, k + s) - .5, noise(s, i) - .5);
          for (const s of [-1, 1]) { b.box(s * 9, Y + 2, 2.6, .3, 4, .3, '#c8854a', 'wood'); l.box(s * 9, Y + 4.4, 2.6, 2, 1.4, .2, '#fff2a8'); for (let i = 0; i < 2; i++) for (const e of [-1, 1]) l.box(s * 9 + e * .34, Y + 4.7 - i * .55, 2.72, .8, .18, .06, '#ff4a7a', 'plain', 0, 0, e * -.6); }
        })));
        rollSign = group(root, 0, 2.7, -5.6);
        model(rollSign, (b, l) => { loop(l, 0, 0, 0, 1.25, 20, .24, '#fff2a8', 'plain', true, -.3, TAU - 1.1); for (const e of [-1, 1]) l.box(1.02 + e * .28, -.78, 0, .26, .72, .14, '#ff5aa0', 'plain', 0, 0, e * .7); });
        chaser = group(root); angry(chaser, '#8ac8e8', '#ffd66a', .85);
        goalView = model(root, (b, l) => {                // a doily, a great pot pouring, and a cake waiting
          for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; b.box(Math.sin(a) * 9, Y + .05, Math.cos(a) * 9, 1.6, .1, 1.1, '#ffffff', 'cloth', 0, a, 0); }
          pot(b, l, -12, Y, -9, 1.7, '#8ac8e8'); pot(b, l, 12, Y, -9, 1.5, '#c8a0e8');
          for (let n = 0; n < 3; n++) { const w = 9 - n * 2.4; b.box(0, Y + 1.3 + n * 2.4, -13, w, 2.2, w * .7, ['#f8c890', '#f4a0c0', '#c8a0e8'][n], 'sand'); b.box(0, Y + 2.5 + n * 2.4, -13, w + .4, .34, w * .7 + .4, '#fff8f0', 'snow'); for (let m = -2; m <= 2; m++) { b.box(m * w * .2, Y + 3 + n * 2.4, -13 + w * .34, .16, .7, .16, '#8ac8e8'); l.box(m * w * .2, Y + 3.55 + n * 2.4, -13 + w * .34, .2, .3, .2, '#ffb02e'); } }
        });
      },
      setback() {
        rewind([...CUP.CP].reverse().find(q => q <= Math.max(0, S[2] - 60)) ?? 0);
        S[1]++;
        return true;
      },
      host(dt) {
        const [lx] = lean(3.8, 3.8), helm = paddle() ? 10.2 : 7.8;
        const bump = side => { S[4]++; S[5]++; S[12] = side; S[15] = 2.2; };
        if (S[15] > 0) S[15] = Math.max(0, S[15] - dt);
        const was = S[2], v = speed();
        S[14] = Math.max(S[14] + pace() * .9 * dt, S[2] - 34);      // the teapot never tires
        if (S[2] - S[14] < 4 && S[2] < END) { S[1]++; rewind(Math.max(0, S[2] - 45)); return; }      // caught: thrown back up the hill
        S[2] = Math.min(END, S[2] + v * dt);
        const d = S[2];
        S[3] += (lx * helm + (S[9] > 0 ? 0 : fling(d))) * dt;
        if (Math.abs(S[3]) > CUP.HALF) { const s = Math.sign(S[3]); bump(s); S[3] = s * 1.5; }     // over the edge, and back
        if (CUP.CP.some(c => c > 0 && was < c && d >= c)) S[4] = 0;
        if (S[9] > 0 && (S[9] += dt) > 1.15) S[9] = 0;
        const q = lumps[S[6]];
        if (q && d >= q.D) { S[6]++; if (Math.abs(q.x - S[3]) < 3.4 && ++S[13] % 5 === 0) S[4] = Math.max(0, S[4] - 1); }   // sugar mends chips
        // tea rivers: enough goblins rolling in the window makes the saucer leap
        const G = gapAt(), ahead = G - d, wide = paddle() || S[1] >= EASY ? 1.3 : 1;
        if (ahead < v * .65 * wide && ahead > -v * .25 && S[9] === 0) {
          const seats = alive().map(q => String(q.peer)).sort();    // one bit per goblin who has rolled
          for (const q of alive()) if (q.dodge) { const bit = 2 ** seats.indexOf(String(q.peer)); if (!(Math.floor(S[8] / bit) % 2)) S[8] += bit; }
          if (rolled() >= need()) { S[9] = .001; S[10]++; S[7]++; S[8] = 0; }
        }
        if (d > gapAt() + v * .25) { S[7]++; S[8] = 0; S[11]++; bump(0); }
        if (S[4] >= 3 && S[1] >= 9) S[4] = 0;             // after nine crashes the china stops breaking
        if (S[4] >= 3) { S[1]++; rewind([...CUP.CP].reverse().find(q => q <= d) ?? 0); }
        if (S[2] >= END && !S[16]) {
          if (S[10] >= 2) S[16] = .01;                     // nobody is carried home: at least two hops are yours
          else { S[2] = S[3] = S[4] = S[6] = S[7] = S[8] = S[9] = 0; S[14] = -30; }
        }
      },
      react(P) {
        if (S[11] > P[11]) { hurtMe(14); ctx.floatText(0, 2.6, 0, 'SPLOSH! ROLL TOGETHER!', '#ffb870'); puff(0, 0, -2, ['#a8582a', '#e8a860', '#fff2d8'], 70, 8, 8, .26); }
        if (S[5] > P[5] && S[11] === P[11]) { hurtMe(16); ctx.shake(.55); thud(); tone(1400, 500, .2, 'triangle', .1); puff(S[12] * 4.6, .4, -1, [WHITE, '#ffd8e8', '#e8b84a'], 34, 7, 5, .22); if (S[4] < 3 && S[11] === P[11]) ctx.floatText(S[12] * 3, 2.4, 0, S[4] === 2 ? 'ONE MORE CHIP!' : 'OVER THE EDGE!', RED); }
        if (chaseGap(S, 14) < 13 && chaseGap(P, 14) >= 13) { ctx.callout('THE TEAPOT IS ON US!'); ctx.say('Nib', 'Stay on the cloth! Every slip lets it catch up!', RED); tone(160, 320, .5, 'sawtooth', .12); }
        if (S[10] > P[10]) { whoosh(); chime(784, .1); ctx.floatText(0, 3, 0, 'WHEEE!', GOLD); puff(0, -.6, 3, [WHITE, '#ffd8e8'], 30, 6, 2, .18); }
        if (P[2] - S[2] > END / 2 && S[1] === P[1]) ctx.callout('ROUND AGAIN! ROLL over 2 tea rivers');
        if (S[13] > P[13]) { beep(700 + (S[13] % 5) * 90); puff(0, .8, -2, [WHITE, '#fff2a8'], 10, 3, 3, .12); }
        if (Math.abs(C.bend(P[2] + 9)) < .012 && Math.abs(C.bend(S[2] + 9)) >= .012) { ctx.callout(C.bend(S[2] + 9) > 0 ? 'BEND! LEAN RIGHT' : 'BEND! LEAN LEFT'); beep(520); }
        const G = gapAt(), t = (G - S[2]) / speed();
        for (const at_ of [2.1, 1.4, .7]) if ((G - P[2]) / speed() > at_ && t <= at_) { beep(at_ < 1 ? 990 : 660); if (at_ === 2.1) ctx.callout('TEA RIVER! GET READY'); if (at_ < 1) ctx.callout('ROLL!'); }
      },
      view(dt, t) {
        const go = S[0] === 1 && S[2] < END ? 1 : 0;
        vd = Math.abs(S[2] - vd) > 10 ? S[2] : damp(vd + speed() * dt * go, S[2], 6, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 10, dt);
        const hop = S[9] > 0 ? Math.sin(Math.min(1, S[9] / 1.15) * Math.PI) * 2.6 : 0;
        F = C.frame(vd, vx);
        const G_ = { ...F, y: F.y + hop };                  // hopping drops the whole world a little
        track(G_);
        alongside(chaser, C, G_, vd, vx, chaseGap(S, 14), 8.4, 6, Y);
        chaser.visible &&= S[0] === 1 && S[2] < END;
        chaser.position.y += Math.abs(Math.sin(t * 7)) * .5; chaser.rotation.z = Math.sin(t * 7) * .12;
        lumps.forEach((q, k) => { C.put(lumpViews[k], G_, q.D, q.x, Y, 90, 8); lumpViews[k].visible &&= k >= S[6]; lumpViews[k].rotation.y += t * 2; });
        CUP.GAPS.forEach((D, k) => C.put(gapViews[k], G_, D, 0, 0, 120, 24));
        C.put(goalView, G_, END + 1, 0, 0, 150, 40);
        const ahead = gapAt() - S[2], k = C.bend(S[2] + 5);
        rollSign.visible = S[0] === 1 && S[9] === 0 && ahead < speed() * 2.2 && ahead > -2;
        rollSign.scale.setScalar(ahead < speed() * .7 ? 1.25 + Math.sin(t * 18) * .12 : .8); rollSign.rotation.z = -t * 5;
        bendSign.visible = S[0] === 1 && Math.abs(k) > .012 && S[2] < END; bendSign.rotation.y = k > 0 ? Math.PI / 2 : -Math.PI / 2; bendSign.position.x = Math.sign(k) * (1.6 + Math.sin(t * 8) * .3);
        saucer.rotation.z = -lean(3.8, 3.8)[0] * .02 + clamp(k * 2, -.08, .08); saucer.position.y = Math.sin(t * 11) * .012 * go;
        spoon.visible = paddle(); spoon.rotation.y = lean(3.8, 3.8)[0] * .5;
        dust += dt * go;
        if (dust > .09) { dust = 0; puff((Math.random() - .5) * 7, -1.2 - hop, 5.2, [WHITE, '#ffd8e8'], 2, 1.5, 1.5, .2, .5, 2); }
      },
      hud() { const ahead = gapAt() - S[2], k = C.bend(S[2] + 5); return ahead < speed() * 2.2 && ahead > 0 ? `ROLL over the tea! (${rolled()}/${need()})` : `${Math.abs(k) > .012 ? (k > 0 ? 'Lean RIGHT >' : '< Lean LEFT') : 'Hold the middle'} - ${Math.round(S[2] / END * 100)}%${S[4] ? '  chips ' + S[4] + '/3' : ''}${chaseGap(S, 14) < 20 ? '  TEAPOT ' + Math.round(chaseGap(S, 14)) + ' behind' : ''}`; },
      target() { const q = lumps.find(q => q.D > S[2] - 1); return q && q.D - S[2] < 45 ? C.spot(F, q.D, q.x) : { x: 0, y: 0, z: -12 }; },
      centre: () => ({ x: 0, y: 0, z: -7 }),
      camera: () => view(0, 0, -3.2 + chaseView(chaseGap(S, 14)) * .6, 14.8 + chaseView(chaseGap(S, 14)), .84, .28)
    });
    function rewind(c) {
      S[2] = c; S[3] = 0; S[4] = 0; S[8] = 0; S[9] = 0; S[15] = 0; S[14] = c - 28;
      S[6] = lumps.findIndex(q => q.D > c + 4); if (S[6] < 0) S[6] = lumps.length;
      S[7] = CUP.GAPS.filter(q => q <= c + 2).length;
    }
    made.peek = { C, lumps, fling };
    return made;
  }
  DEFS.teacup_slide = { name: 'Saucer Run', hint: 'Lean into the corners. Roll together over tea rivers', items: ['great_paddle'], seconds: 90, stage: cupStage, make: cupMake };

  /* ================= 5. seesaw_ferry: two tipping planks climbing out over a river of fire ================= */
  // Each plank leaves its near end (nx, nz), runs along (dx, dz) and climbs from yN to yF. s is its extra tip:
  // positive drops the near end. The first goes north up to an island, the second turns east up to a tower.
  const PLANK = [{ nx: 0, nz: 23, dx: 0, dz: -1, yN: 0, yF: 2.4 }, { nx: 6.5, nz: 0, dx: 1, dz: 0, yN: 2.4, yF: 4.8 }];
  const SEE = { SEG: 16, W: 4.6, LEN: 18, MID: 9, FARX: 24.8, STEEP: .15 };
  const BOULDERS = [[-5.6, 31.8], [5.6, 31.8], [-5.6, -3.6], [-5.6, 0], [-5.6, 3.6]], PIE = [0, 32], PIEHOME = [[0, 32], [3.6, 0]];
  const rise = p => (p.yF - p.yN) / SEE.LEN;
  const along = (p, x, z) => (x - p.nx) * p.dx + (z - p.nz) * p.dz;
  const across = (p, x, z) => Math.abs((x - p.nx) * p.dz - (z - p.nz) * p.dx);
  const spotOn = (p, u, side = 0) => [p.nx + p.dx * u - p.dz * side, p.nz + p.dz * u + p.dx * side];
  function seesawStage() {
    const pieces = [
      { k: 'block', x: 0, z: 28, w: 13, d: 10, y0: -17, y1: 0, top: true },
      { k: 'block', x: 0, z: 0, w: 13, d: 10, y0: -17, y1: 2.4, top: true },
      { k: 'block', x: 29.5, z: 0, w: 10, d: 13, y0: -17, y1: 4.8, top: true }
    ];
    PLANK.forEach((p, i) => {
      const len = SEE.LEN / SEE.SEG;
      for (let k = 0; k < SEE.SEG; k++) { const u = len * (k + .5), [x, z] = spotOn(p, u); pieces.push(deck('plank' + i + '_' + k, x, p.yN + rise(p) * u, z, p.dx ? len : SEE.W, p.dx ? SEE.W : len, { dynamic: true, thick: .5 })); }
    });
    return stageMap({
      name: 'The Seesaw Crossing', line: 'Up and over the fire. Everything weighs something.', floorY: -15, start: [0, 0, 29.5], checkpoints: [[0, 0, 29.5], [0, 2.4, 0], [29, 4.8, 0]],
      sky: ['#3a1c52', '#ff9a5a'], fog: [44, 130], sun: '#ffd08a', light: [1, .74, .6], abyss: 'lava', colors: ['#3a0c10', '#e8501a', '#ffd23a'], air: ['#ffb04a', '#ff6a2a'],
      palette: { top: '#d8a070', side: '#a85a44', under: '#5a2a28', trim: '#f0c890', pattern: 'stone' }, pieces, marks: { far: [29, 4.8, 0] },
      art(a) {
        for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {   // canyon walls, stepped back from the crossing
          const z = -48 + i * 8 + a.rr(-1.5, 1.5), x = s < 0 ? -20 - a.rr(0, 4) : 44 + a.rr(0, 4), h = a.rr(4, 11);
          a.box(x, -14 + (h + 8) / 2, z, 7, h + 8, 8.4, a.pick(['#d0705c', '#bc6256', '#de7e60']), 'stone');
          a.box(x - s * .3, h - 6 + .3, z, 7.4, .6, 8.6, '#ffb47a', 'sand').box(x - s * 2.4, -10, z + a.rr(-2, 2), 2.6, 9, 3, '#a85050', 'crack').box(x - s * 3.6, -5 - a.rr(0, 2), z + a.rr(-2.5, 2.5), .5, .4, 3.4, '#f09868', 'sand');
          a.far(x + s * (13 + a.rr(0, 6)), -6, z, 10, 22 + a.rr(0, 12), 9, '#6a3044', 'stone');
          if (i % 4 === 1) {                             // a lava fall with its spout and splash
            for (let k = 0; k < 6; k++) a.glow(x - s * (3.55 + (k % 2) * .08), -9.3, z - 1.25 + k * .5, .2, 10.6 + (k % 3) * .3, .46, ['#e8501a', '#ff8a1a', '#ffc23a'][k % 3]);
            a.box(x - s * 3.5, -3.6, z, .9, .9, 3.8, '#8a3e3c', 'stone');
            a.sparkle(x - s * 4, -13.5, z, 1.4, ['#ffd23a', '#ff6a2a'], 2.5, 2);
          }
        }
        for (let i = 0; i < 9; i++) { const x = -50 + i * 15 + a.rr(-4, 4), h = a.rr(18, 34); a.far(x, -14 + h / 2, -96 - a.rr(0, 20), a.rr(8, 14), h, 7, '#5a2848', 'stone'); }
        for (const z of [-5.4, 5.4]) { a.box(34, 6.1, z, .5, 2.6, .5, '#6a3a30', 'wood').box(34, 7.6, z, 1, .4, 1, '#8a5a3a', 'metal'); a.fire(34, 7.8, z, ['#ff8a2a', '#ffd23a'], 1.3); }
        a.box(34.4, 8.2, 0, .4, .5, 8, '#6a3a30', 'wood'); for (let i = -3; i <= 3; i++) a.box(34.4, 7.5, i, .12, 1, .7, i % 2 ? '#ffd66a' : '#e85a3a', 'cloth');
        for (const z of [-4, 4]) a.box(34.4, 6.5, z, .34, 3.4, .34, '#6a3a30', 'wood');
      }
    });
  }
  function seesawMake(params, stage, R) {
    const S = new Array(24).fill(0);
    BOULDERS.forEach(([x, z], i) => { S[4 + i * 3] = x; S[5 + i * 3] = z; });
    S[19] = PIE[0]; S[20] = PIE[1];
    const loads = [0, 1, 2, 3, 4].map(i => 4 + i * 3).concat(19), PIE_AT = 19;
    const planks = [], stones = [], lamps = [], spots = [];
    let pieView, seen = [null, null], hopT = 0, was = null;
    const L = ctx.layers, boots = () => !!ctx.has?.('galoshes');
    const gentle = () => boots() || S[1] >= 2;
    const plankAt = (x, z) => PLANK.findIndex(p => { const u = along(p, x, z); return u > 0 && u < SEE.LEN && across(p, x, z) <= SEE.W / 2 + .4; });
    const groundY = (x, z) => x > 24.5 ? 4.8 : Math.abs(x) <= 6.6 && Math.abs(z) <= 5.1 ? 2.4 : 0;
    const topAt = (x, z) => { const i = plankAt(x, z); if (i < 0) return groundY(x, z); const p = PLANK[i], u = along(p, x, z); return p.yN + rise(p) * u + S[2 + i] * (u - SEE.MID); };
    const level = i => Math.abs(S[2 + i] * (SEE.LEN - SEE.MID)) <= .42;   // does the far end meet its ledge?
    const carried = peer => loads.find(j => S[j + 2] === hash(peer));
    const resting = i => loads.filter(j => !S[j + 2] && plankAt(S[j], S[j + 1]) === i && along(PLANK[i], S[j], S[j + 1]) < SEE.MID).length;
    const needed = i => (i ? 2 : 1) + (S[21] || plankAt(S[19], S[20]) === i ? 1 : 0);

    const made = event(S, {
      who: 'Nib', color: '#ff9a4a', title: 'THE SEESAW CROSSING', sub: 'Carry boulders to weigh down the near end', go: 'MIND THE LAVA!', wait: 4.5,
      lines: ['The planks tip! Attack beside a boulder to lift it, attack again to drop it.', 'Weigh down the near end, then climb across. Bring the golden pie to the tower!'],
      failWord: 'OFF INTO THE FIRE!', easier: 'The planks settle down a bit. Heavier wood, gentler tipping.', winWord: 'PIE DELIVERED!', winSub: 'Still warm. Suspiciously warm.',
      build(root) {
        PLANK.forEach((p, i) => {
          const [px, pz] = spotOn(p, SEE.MID), py = p.yN + rise(p) * SEE.MID, turn = group(root, px, py, pz), g = group(turn), a = -SEE.MID, b_ = SEE.LEN - SEE.MID, len = SEE.LEN;
          turn.rotation.y = Math.atan2(p.dx, p.dz);
          deckModel(g, (b, l) => {
            for (let k = 0; k < 16; k++) { const z = a + len * (k + .5) / 16; b.box(0, -.22 - (k % 2) * .006, z, SEE.W, .4, len / 16 - .02, k % 2 ? '#b87a44' : '#a86a3a', 'wood'); }
            for (const s of [-1, 1]) { b.box(s * 2.36, -.16, (a + b_) / 2, .22, .5, len - .2, '#6a3a26', 'wood'); for (let k = 0; k <= 8; k++) b.box(s * 2.36, .12, a + .25 + (len - .5) * k / 8, .34, .12, .34, '#8a8a98', 'metal'); }
            for (const z of [a + .2, 0, b_ - .2]) b.box(0, -.2, z, SEE.W + .3, .46, .36, '#5a5a6a', 'metal');
            for (const z of [a + 1.6, b_ - 1.6]) { b.box(-1.5, .006, z, .9, .014, .9, '#8a4a2a', 'rune', 0, .785, 0); b.box(1.5, .006, z, .9, .014, .9, '#8a4a2a', 'rune', 0, .785, 0); }
          });
          planks.push(g);
          model(turn, (b, l) => {                        // the axle pillar rising out of the lava, and the stop under the near end
            for (let k = 0; k < 8; k++) b.box(0, -2 - k * 2.1, 0, 1.8 + k * .3, 2.12, 2.2 + k * .34, k % 2 ? '#8a4a40' : '#7a3e3a', 'stone', 0, k * .2, 0);
            b.box(0, -.95, 0, 5.6, .5, .5, '#8a8a98', 'metal'); for (const s of [-1, 1]) { b.box(s * 2.9, -.95, 0, .5, .9, .9, '#c8a050', 'metal'); l.box(s * 3.17, -.95, 0, .06, .3, .3, '#ffd66a', 'plain', .785); }
            b.box(0, -1.2 - rise(p) * SEE.MID, a + .5, 3.6, .55, .8, boots() ? '#ffd23d' : '#9a6a58', 'stone');
          });
          const [lx, lz] = spotOn(p, SEE.LEN + .5, 3.2), lamp = group(root, lx, p.yF, lz);
          model(lamp, b => { b.box(0, .9, 0, .24, 1.8, .24, '#6a3a30', 'wood'); b.box(0, 1.9, 0, .6, .14, .6, '#8a8a98', 'metal'); });
          const ok = model(lamp, (b, l) => l.box(0, 2.25, 0, .5, .56, .5, '#5aff7a')), no = model(lamp, (b, l) => { l.box(0, 2.25, 0, .5, .56, .5, '#ff4a4a'); });
          lamps.push({ ok, no });
          spots.push(marker(root, '#ffe27a', 1.15, 16));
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
        const sign = (x, y, z, n) => model(root, (b, l) => { b.box(x, y + .8, z, .22, 1.6, .22, '#6a3a30', 'wood'); b.box(x, y + 1.75, z, 2, 1, .18, '#c89458', 'wood'); for (let k = 0; k < n; k++) l.box(x - (n - 1) * .25 + k * .5, y + 1.75, z + .12, .36, .36, .04, '#3a2a3a', 'plain', 0, 0, .785); });
        sign(-4.9, 0, 24.2, 2); sign(5, 2.4, -4.2, 3);
      },
      host(dt, hits, clock) {
        const party = crew(), k = gentle() ? .0085 : .0112, heft = 1 + .35 * (head() - 1);
        if (clock > 160 && S[22] >= 0) S[22] = -1;           // after a long struggle the planks get wedged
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
          for (const q of party) if (q.alive && plankAt(q.x, q.z) === i) { torque += SEE.MID - along(p, q.x, q.z); riders++; }
          for (const j of loads) if (plankAt(S[j], S[j + 1]) === i) torque += (SEE.MID - along(p, S[j], S[j + 1])) * heft;
          const want = S[22] < 0 ? 0 : clamp(torque * k, -SEE.STEEP, .4 / SEE.MID), d = want - S[2 + i];    // loading the near end never lifts the far end out of reach
          S[2 + i] += clamp(d, -.1 * dt, .1 * dt);
          // weight left on the far half of an empty plank rolls back to the middle, so nothing gets stuck
          if (!riders) for (const j of loads) if (!S[j + 2] && plankAt(S[j], S[j + 1]) === i && along(p, S[j], S[j + 1]) > SEE.MID + .2) { S[j] -= p.dx * 1.8 * dt; S[j + 1] -= p.dz * 1.8 * dt; }
        });
        // tipped right over for too long: whatever lies on the low end slides into the lava
        const steep = [0, 1].find(i => S[2 + i] <= -SEE.STEEP + .004 && loads.some(j => !S[j + 2] && plankAt(S[j], S[j + 1]) === i && along(PLANK[i], S[j], S[j + 1]) > SEE.MID));
        if (S[22] >= 0) S[22] = steep !== undefined && !gentle() ? S[22] + dt : 0;
        if (S[22] > 2.2) {
          for (const j of loads) if (!S[j + 2] && plankAt(S[j], S[j + 1]) === steep && along(PLANK[steep], S[j], S[j + 1]) > SEE.MID) {
            const home = j === PIE_AT ? PIEHOME[steep] : BOULDERS[(j - 4) / 3];
            S[j] = home[0]; S[j + 1] = home[1];
          }
          S[22] = 0; S[1]++;
        }
        if (!S[21] && S[19] > SEE.FARX && alive().every(q => q.x > SEE.FARX - .5) && !S[23]) S[23] = .01;
      },
      react(P) {
        for (const j of loads) {
          if (S[j + 2] && !P[j + 2]) { beep(440); tone(300, 520, .12, 'square', .08); puff(S[j], topAt(S[j], S[j + 1]) + 1, S[j + 1], ['#e8d8c8', '#c8a890'], 10, 2, 2); }
          if (!S[j + 2] && P[j + 2]) { thud(); puff(S[j], topAt(S[j], S[j + 1]) + .2, S[j + 1], ['#e8d8c8', '#c8a890', '#8a6a5a'], 18, 3, 2); ctx.shake(.15); }
        }
        PLANK.forEach((p, i) => {
          const was = Math.abs(P[2 + i] * (SEE.LEN - SEE.MID)) <= .42, [x, z] = spotOn(p, SEE.LEN - .5);
          if (level(i) && !was) { chime(659, .08); ctx.floatText(x, p.yF + 2.4, z, 'LEVEL!', GREEN); }
          if (Math.abs(P[2 + i]) < .09 && Math.abs(S[2 + i]) >= .09) tone(90, 60, .5, 'sawtooth', .09);
        });
        const me = ctx.me;
        PLANK.forEach((p, i) => {                        // stuck at a low far end: say what to do
          const u = me ? along(p, me.x, me.z) : -1;
          if (me && u > 0 && u < 3 && plankAt(me.x, me.z) === i && !level(i) && S[2 + i] < 0 && hopT <= 0) { ctx.toast(head() > 1 ? 'Too heavy! Cross one at a time, or leave a friend behind as weight.' : 'Too heavy at this end! Stack more weight on the other end.'); hopT = 240; }
        });
        hopT--;
        if (S[22] < 0 && !(P[22] < 0)) { ctx.say('Nib', 'I wedged the planks with spoons. Climb across, quickly!', GOLD); ctx.callout('PLANKS WEDGED'); chime(523); }
        if (S[22] > 0 && !(P[22] > 0)) { ctx.callout('TOO STEEP! IT IS SLIDING!'); beep(330); }
        if (!P[21] && S[21]) ctx.say('Nib', 'Careful! You and the pie weigh double. Stack more boulders first.', GOLD);
      },
      view(dt, t) {
        const me = ctx.me;                               // a boulder on your head slows you down
        if (me && S[0] === 1 && carried(crew()[0]?.peer) !== undefined) { const moved = was && Math.hypot(me.x - was[0], me.z - was[1]) / Math.max(dt, .001); if (moved > .5 && moved < 8) ctx.push(-(me.x - was[0]) / dt * .25, -(me.z - was[1]) / dt * .25); }
        if (me) was = [me.x, me.z];
        PLANK.forEach((p, i) => {
          const s = seen[i] === null || Math.abs(S[2 + i] - seen[i]) > .08 ? S[2 + i] : damp(seen[i], S[2 + i], 14, dt);
          planks[i].rotation.x = -Math.atan(rise(p) + s);
          if (seen[i] === null || Math.abs(s - seen[i]) > .0004) {
            seen[i] = s;
            const len = SEE.LEN / SEE.SEG;
            for (let k = 0; k < SEE.SEG; k++) { const u = len * (k + .5); L?.set('plank' + i + '_' + k, { y: p.yN + rise(p) * u + s * (u - SEE.MID) }); }
          } else seen[i] = s;
          lamps[i].ok.visible = level(i); lamps[i].no.visible = !level(i);
          const [x, z] = spotOn(p, 1.3);
          spots[i].position.set(x, topAt(x, z) + .1, z); spots[i].visible = S[0] < 2 && resting(i) < needed(i);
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
        const me = ctx.me, i = me && me.y > 1.6 ? 1 : 0;
        return `Counterweight ${resting(i)}/${needed(i)}${S[21] ? ' (pie counts)' : ''} - ${level(i) ? 'far end meets the ledge' : 'far end dipped'}`;
      },
      target() {
        const me = ctx.me;
        if (!me) return null;
        const i = me.y > 1.6 ? 1 : 0, p = PLANK[i], mine = carried(crew()[0]?.peer);
        const [x, z] = spotOn(p, 1.3), loadSpot = { x, y: topAt(x, z), z };
        if (mine === PIE_AT) return { x: 29, y: 4.8, z: 0 };
        if (mine !== undefined) return loadSpot;
        if (me.x < SEE.FARX && resting(i) < needed(i)) {
          const side = loads.filter(j => j !== PIE_AT && !S[j + 2] && plankAt(S[j], S[j + 1]) < 0 && Math.abs(topAt(S[j], S[j + 1]) - me.y) < 1.5).sort((a, b) => Math.hypot(S[a] - me.x, S[a + 1] - me.z) - Math.hypot(S[b] - me.x, S[b + 1] - me.z))[0];
          if (side !== undefined) return { x: S[side], y: topAt(S[side], S[side + 1]), z: S[side + 1] };
        }
        if (S[19] < SEE.FARX && !S[21]) return { x: S[19], y: topAt(S[19], S[20]), z: S[20] };
        return { x: 29, y: 4.8, z: 0 };
      },
      centre: () => ({ x: 29, y: 4.8, z: 0 }),
      camera: () => view(ctx.me?.x ?? 0, ctx.me?.y ?? 0, (ctx.me?.z ?? 20) - 2, 15, .86, .5)
    });
    made.peek = { PLANK, loads, plankAt, resting, needed, level, spotOn, topAt };
    return made;
  }
  DEFS.seesaw_ferry = { name: 'The Seesaw Crossing', hint: 'Attack to lift boulders. Weigh the near end, then climb', items: ['galoshes'], seconds: 120, stage: seesawStage, make: seesawMake };

  /* ================= 6. leaky_barge: plug, bail and stay afloat across the moon lake ================= */
  const BARGE = { END: 260, CP: [0, 90, 175], WATER: -3.6, LOCKS: [86, 172], HOLD: -1.5 };
  // the hold is sunk below the side walks, with a ramp down at each end
  const holdY = (x, z) => Math.abs(x) > 3 ? 0 : BARGE.HOLD * clamp((5.5 - Math.abs(z)) / 3, 0, 1);
  const LEAKS = [[-2, -4], [1.6, -3.2], [-.4, -1.4], [2.2, .6], [-2.4, 1.4], [.8, 2.2], [-1.4, 4.2], [2, 4.4]];
  const PAILS = [[-3.9, -.3], [3.9, -.3]];
  function bargeStage() {
    return stageMap({
      name: 'Leaky Barge', line: 'Down the locks of the sleeping town. She floats. Mostly.', floorY: -30, start: [0, 0, 7],
      sky: ['#0c1240', '#5a68b8'], fog: [44, 128], sun: '#dff0ff', light: [.68, .72, .95], abyss: 'dark', colors: ['#10305c', '#1c4c80', '#c8ecff'], air: ['#c8ecff', '#fff2a8'],
      pieces: [
        deck('hold', 0, BARGE.HOLD, 0, 6, 5), { k: 'ramp', a: [0, 0, -5.5], b: [0, BARGE.HOLD, -2.5], w: 6, hide: true }, { k: 'ramp', a: [0, 0, 5.5], b: [0, BARGE.HOLD, 2.5], w: 6, hide: true },
        deck('port', -4.1, 0, 0, 1.8, 11), deck('starboard', 4.1, 0, 0, 1.8, 11),
        { k: 'block', x: -3.1, z: 0, w: .2, d: 11, y0: -1.7, y1: .6, hide: true }, { k: 'block', x: 3.1, z: 0, w: .2, d: 11, y0: -1.7, y1: .6, hide: true }, deck('bow', 0, 0, -7.25, 10, 3.5), deck('stern', 0, 0, 7.25, 10, 3.5)
      ], marks: { wheel0: [-4, 0, -7.6], wheel1: [4, 0, -7.6] },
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
    // the canal winds through town and steps down at two locks
    const C = course([[30], [40, .9], [18], [4, 0, -4], [40, -1.3], [40], [4, 0, -4], [46, 1.2], [50, -.8], [50]]);
    const WHEELS = [[-4, -7.6], [4, -7.6]];
    for (let i = 7; i > 0; i--) { const j = rand() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
    const S = new Array(21).fill(0);
    const spouts = [], patches = [], pails = [], slosh = [0, 0];
    const gates = [], wheels = [];
    let barge, flood, lake, otter, goalView, vd = 0, vw = 0, F = C.frame(0, 0);

    const otters = () => !!ctx.has?.('otter_conch');
    const winds = () => head() === 1 ? 3 : 5;
    const atLock = S => S[16] < BARGE.LOCKS.length && S[2] >= BARGE.LOCKS[S[16]] - .01;
    const open = () => LEAKS.map((q, i) => i).filter(i => S[8 + i] > 0);
    const plugged = i => near(LEAKS[i][0], LEAKS[i][1], 1).length > 0;

    function lakeSlice(b, l, i) {
      b.box(0, W - 3.02, 0, 44, 6, 15.4, i % 2 ? '#10305c' : '#133664', 'plain');
      for (const s of [-1, 1]) {
        { const h = 4 + noise(i, s + 60) * 5, x = s * 25, c = ['#4a4668', '#5a4660', '#3e5070'][(i + s + 9) % 3];
          b.box(x, W - 2, 0, 5, 6, 14.4, '#3a3a52', 'brick'); b.box(x + s * .4, W + 1 + h / 2, 0, 3.6, h, 9, c, 'brick'); b.box(x + s * .4, W + 1.5 + h, 0, 4.4, 1, 9.8, '#8a3a4a', 'roof'); b.box(x + s * .4, W + 2.4 + h, 0, 2.6, .9, 7, '#8a3a4a', 'roof');
          for (let k = 0; k < 3; k++) l.box(x - s * 1.45, W + 2.4 + (k % 2) * 1.6, -3 + k * 3, .1, .9, .8, noise(i + k, s) > .35 ? '#ffd27a' : '#2a3050'); }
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

    const made = event(S, {
      who: 'Nib', color: '#8ac8ff', title: 'LEAKY BARGE', sub: 'Stand on leaks. Attack by a bucket to bail', go: 'SHOVE OFF!', wait: 4.5,
      lines: ['Down in the hold! Stand on a leak to plug it until it is patched.', 'Attack by a bucket up top to bail. At a lock, wind the wheels on the bow!'],
      failWord: 'SHE SANK!', easier: 'Somebody found better corks. The leaks are slower now.', winWord: 'MADE IT!', winSub: 'Only slightly soggy',
      build(root) {
        barge = group(root);
        deckModel(barge, (b, l) => {
          const wood = ['#9a6c48', '#8a5c3c', '#a47650'];
          for (let i = 0; i < 8; i++) {                    // the hold floor and its two ramps
            const x = -2.625 + i * .75, c = wood[i % 3], tilt = Math.atan2(1.5, 3);
            b.box(x, BARGE.HOLD - .16 - (i % 2) * .003, 0, .73, .32, 5, c, 'wood');
            for (const s of [-1, 1]) b.box(x, BARGE.HOLD / 2 - .16, s * 4, .73, .3, 3.36, c, 'wood', s * -tilt);
          }
          for (const z of [-1.6, 0, 1.6]) b.box(0, BARGE.HOLD + .005, z, 6, .01, .12, '#5a3c2c', 'wood');
          for (const s of [-1, 1]) {
            for (let i = 0; i < 3; i++) b.box(s * (3.34 + i * .665), -.16, 0, .65, .32, 11, wood[(i + 1) % 3], 'wood');
            b.box(s * 3.1, (BARGE.HOLD + .5) / 2, 0, .2, .5 - BARGE.HOLD, 11, '#54362c', 'wood'); b.box(s * 3.1, .55, 0, .28, .12, 11.1, '#c89a68', 'wood');
            b.box(s * 5.2, .06, 0, .44, .56, 17.4, '#5a3a2c', 'wood'); b.box(s * 5.2, .4, 0, .56, .14, 17.5, '#c89a68', 'wood');
            b.box(s * 5.15, -1.1, 0, .7, 1.9, 17.6, '#6a4434', 'wood'); b.box(s * 4.8, -2.6, 0, .7, 1.4, 17, '#54362c', 'wood');
            for (let z = -7.5; z <= 7.5; z += 2.5) b.box(s * 5.53, -.7, z, .1, 2.2, .24, '#8a8a98', 'metal');
            for (const z of [-8.6, 8.6]) { b.box(s * 5.2, .9, z, .34, 1.4, .34, '#5a3a2c', 'wood'); l.box(s * 5.2, 1.85, z, .44, .5, .44, '#ffc86a'); b.box(s * 5.2, 2.2, z, .6, .2, .6, '#8a3a3a', 'roof'); }
          }
          for (const s of [-1, 1]) {
            for (let i = 0; i < 14; i++) b.box(-4.68 + i * .72, -.16 - (i % 3) * .003, s * 7.25, .7, .32, 3.5, wood[i % 3], 'wood');
            b.box(0, .02, s * 9.1, 10.8, .5, .42, '#5a3a2c', 'wood');
            for (let k = 0; k < 4; k++) b.box(0, -.3 - k * .2, s * (9.45 + k * .42), 10 - k * 1.3, 1.8 - k * .24, .5, k % 2 ? '#6a4434' : '#7a5040', 'wood');
          }
          b.box(0, -3, 0, 9.4, 1.6, 17.6, '#3a2620', 'wood');
          b.box(0, 1.3, -10.6, .24, 2.6, .24, '#5a3a2c', 'wood'); l.box(0, 2.75, -10.6, .5, .5, .5, '#c8ffd8', 'plain', .785, .785, 0);
        });
        WHEELS.forEach(([x, z], k) => {                   // the lock wheels on the bow
          model(barge, (b) => b.box(x, .5, z, .5, 1, .5, '#5a3a2c', 'wood'), true);
          const g = group(barge, x, 1.35, z);
          model(g, (b, l) => { loop(b, 0, 0, 0, .55, 12, .14, '#c8a050', 'metal', true); b.box(0, 0, 0, 1.1, .1, .1, '#c8a050', 'metal'); b.box(0, 0, 0, .1, 1.1, .1, '#c8a050', 'metal'); l.box(0, 0, .1, .2, .2, .1, '#ffd66a'); }, true);
          const ring = marker(barge, '#ffd23d', 1, 16); ring.position.set(x * .92, .05, z + .5); wheels.push({ g, ring });
        });
        PAILS.forEach(([x, z]) => {
          const g = group(barge, x, 0, z);
          deckModel(g, (b, l) => { b.box(0, .36, 0, .8, .72, .8, '#8a8a9a', 'metal'); b.box(0, .36, 0, .76, .7, .76, '#9a9aac', 'metal', 0, .785, 0); b.box(0, .74, 0, .9, .1, .9, '#c8a050', 'metal'); l.box(0, .76, 0, .66, .06, .66, '#4ab0e8'); for (const s of [-1, 1]) b.box(s * .44, 1, 0, .07, .5, .07, '#c8c8d8', 'metal'); b.box(0, 1.24, 0, .96, .07, .07, '#c8c8d8', 'metal'); });
          const ring = marker(barge, '#8ae8ff', 1.25, 18); ring.visible = true; ring.position.set(x * .86, .045, z); pails.push({ g, ring });
        });
        LEAKS.forEach(([x, z], i) => {
          const y = holdY(x, z), hole = group(barge, x, y, z), jet = group(hole);
          model(hole, (b) => { b.box(0, .012, 0, .9, .02, .7, '#1a1420', 'plain', 0, i, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i; b.box(Math.sin(a) * .55, .06, Math.cos(a) * .55, .5, .1, .16, '#c89a68', 'wood', .4 * Math.cos(a), a, -.4 * Math.sin(a)); } }, true);
          model(jet, (b, l) => { l.box(0, .5, 0, .34, 1, .34, '#8adcff'); l.box(0, .9, 0, .22, .7, .22, '#e8faff', 'plain', 0, .785, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; l.box(Math.sin(a) * .42, 1.05, Math.cos(a) * .42, .18, .18, .18, '#c8f0ff', 'plain', .6, a, 0); l.box(Math.sin(a) * .66, .55, Math.cos(a) * .66, .14, .14, .14, '#8adcff'); } });
          const patch = model(barge, (b, l) => { b.box(x, y + .08, z, 1.15, .06, .9, '#d8aa70', 'wood', 0, i * .7, 0); for (const s of [-1, 1]) b.box(x + s * .34, y + .12, z, .12, .04, .12, '#4a4a5a', 'metal'); }, true);
          const bar = group(barge, x, y + 1.9, z); model(bar, (b, l) => l.box(0, 0, 0, 1, .16, .16, GREEN));
          spouts.push({ hole, jet, bar }); patches.push(patch);
        });
        flood = group(root);
        model(flood, (b, l) => {
          for (let i = 0; i < 6; i++) for (let j = 0; j < 11; j++) l.box(-2.5 + i, -.05 - ((i + j) % 2) * .012, -5 + j, 1.002, .1, 1.002, (i + j) % 2 ? '#4292cc' : '#4696d0');
          for (let k = 0; k < 26; k++) l.box((noise(k, 1) - .5) * 5, .006 + k * .0004, (noise(k, 2) - .5) * 9, .1, .012, .5 + noise(k, 3), '#c8ecff', 'plain', 0, noise(k, 4), 0);
        });
        lake = C.ribbon(root, 15, 11, 36, lakeSlice);
        BARGE.LOCKS.forEach(() => {                        // lock gates with the drop beyond
          const g = group(root), doors = [-1, 1].map(s => model(g, (b, l) => { for (let k = 0; k < 9; k++) b.box(s * (1.1 + k * 1.2), W + 2.4, 0, 1.18, 4.6, .7, k % 2 ? '#6a4434' : '#7a5040', 'wood'); b.box(s * 5.5, W + 4.2, .4, 11, .4, .3, '#8a8a98', 'metal'); }));
          model(g, (b, l) => { for (const s of [-1, 1]) { b.box(s * 13.5, W + 1.5, 0, 5, 9, 3, '#8a7a90', 'brick'); b.box(s * 13.5, W + 6.3, 0, 5.6, .7, 3.6, '#c8b0a0', 'stone'); l.box(s * 13.5, W + 7.4, 0, 1, 1.2, 1, '#ffd27a'); } for (let i = 0; i < 22; i++) l.box(-10.5 + i, W - 2, -1.6, .9, 4.4, .4, i % 2 ? '#a8d8ff' : '#e8faff'); });
          gates.push({ g, doors });
        });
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
        const gapT = (n === 1 ? 10 : n === 2 ? 7 : 5.4) * (easy ? 1.35 : 1), most = n === 1 ? 2 : Math.min(5, 2 + n);
        if (S[4] > (S[5] ? gapT : 1) && open().length < most && S[2] < END - 14) {
          for (let k = 0; k < 8; k++) { const i = order[(S[5] + k) % 8]; if (!S[8 + i] && !near(LEAKS[i][0], LEAKS[i][1], 1.2).length) { S[8 + i] = 1; S[5]++; S[4] = 0; break; } }
        }
        let inflow = 0;
        for (const i of open()) {
          if (plugged(i)) { S[8 + i] += dt / (n === 1 ? 2 : 2.6); if (S[8 + i] >= 2) { S[8 + i] = 0; S[6]++; } }
          else inflow += n === 1 ? .012 : .017;
        }
        // bailing from the side walks, and winding open the locks from the bow
        for (const h of hits) {
          if (PAILS.some(([x, z]) => Math.hypot(h.x - x, h.z - z) < 1.9) && h.y > -.8 && S[3] > 0) { S[3] = Math.max(0, S[3] - (n === 1 ? .13 : .08)); S[7]++; }
          if (atLock(S) && WHEELS.some(([x, z]) => Math.hypot(h.x - x, h.z - z) < 1.9)) S[17]++;
        }
        if (atLock(S) && S[17] >= winds()) { S[16]++; S[17] = 0; }
        // the conch calls an otter who nails one leak shut
        if (otters()) {
          S[18] += dt;
          if (S[18] > 8 && !S[19]) { const i = open().find(i => !plugged(i)); if (i !== undefined) { S[19] = i + 1; S[18] = 0; } }
          else if (S[19] && S[18] > 1.6) { if (S[8 + S[19] - 1]) { S[8 + S[19] - 1] = 0; S[6]++; } S[19] = 0; S[18] = 0; }
        }
        S[3] = clamp(S[3] + inflow * (easy ? .7 : 1) * dt, 0, S[1] >= 4 ? .9 : 1);    // unsinkable in the end
        S[2] = Math.min(END, S[2] + (3.4 - S[3] * 2) * dt);
        if (S[16] < BARGE.LOCKS.length) S[2] = Math.min(S[2], BARGE.LOCKS[S[16]]);      // a shut lock stops us
        if (S[3] >= 1) {
          const c = [...BARGE.CP].reverse().find(q => q <= S[2]) ?? 0;
          S[1]++; S[2] = c; S[3] = .2; for (let i = 0; i < 8; i++) S[8 + i] = 0; S[4] = 0; S[17] = 0;
          S[16] = BARGE.LOCKS.filter(q => q < c).length;
        }
        if (S[2] >= END && !S[20]) S[20] = .01;
      },
      react(P) {
        for (let i = 0; i < 8; i++) {
          const [x, z] = LEAKS[i];
          if (S[8 + i] && !P[8 + i]) { tone(160, 420, .3, 'sawtooth', .1); puff(x, holdY(x, z) + .3, z, ['#8adcff', WHITE, '#c89a68'], 26, 4, 6, .2); ctx.floatText(x, 2, z, 'LEAK!', CYAN); }
          if (!S[8 + i] && P[8 + i] && S[1] === P[1]) { beep(587); tone(200, 90, .15, 'square', .12, .05); puff(x, holdY(x, z) + .3, z, ['#d8aa70', GOLD], 16, 3, 3); ctx.floatText(x, 1.8, z, 'PATCHED!', GOLD); }
        }
        if (S[7] > P[7]) { whoosh(); PAILS.forEach(([x, z], k) => { if (near(x, z, 2.1).length) { slosh[k] = .6; puff(x * 1.25, 1.2, z, ['#8adcff', '#e8faff'], 26, 5, 5, .2); } }); }
        if (atLock(S) && !(P[2] >= BARGE.LOCKS[P[16]] - .01)) { ctx.callout('LOCK SHUT! WIND THE WHEELS'); ctx.say('Nib', 'Up to the bow! Attack the gold wheels to open the lock.', GOLD); beep(330); }
        if (S[17] > P[17]) { beep(400 + S[17] * 80); tone(120, 90, .2, 'square', .1); }
        if (S[16] > P[16] && S[1] === P[1]) { ctx.shake(.7); thud(); ctx.callout('DOWN WE GO!'); chime(392, .1); for (const s of [-1, 1]) puff(s * 6, -1, -6, ['#8adcff', '#e8faff', '#4a9ad8'], 50, 8, 7, .3); }
        if (S[19] && !P[19]) { ctx.floatText(LEAKS[S[19] - 1][0], 2.4, LEAKS[S[19] - 1][1], 'OTTER!', '#ffd6a0'); chime(784, .07); }
        if (S[3] > .7 && P[3] <= .7) { ctx.callout('BAIL! BAIL!'); beep(880); }
      },
      view(dt, t) {
        const go = S[0] === 1 && S[2] < END ? 1 : 0;
        vd = Math.abs(S[2] - vd) > 7 ? S[2] : damp(vd + (3.4 - S[3] * 2) * dt * go * (atLock(S) ? 0 : 1), S[2], 5, dt);
        vw = Math.abs(S[3] - vw) > .5 ? S[3] : damp(vw, S[3], 5, dt);
        F = C.frame(vd);
        lake({ ...F, y: F.y + vw * .5 });
        flood.visible = vw > .03; flood.position.y = BARGE.HOLD + .06 + vw * 1.3 + Math.sin(t * 2.6) * .016 * vw;
        BARGE.LOCKS.forEach((D, i) => {
          const v = gates[i]; C.put(v.g, F, D + 12.5, 0, 0, 130, 20);
          v.doors.forEach((d, k) => d.rotation.y = damp(d.rotation.y, S[16] > i ? (k ? 1.4 : -1.4) : 0, 3, dt));
        });
        wheels.forEach((w, k) => { w.g.rotation.z = S[17] * (k ? 1.1 : -1.1); w.ring.visible = atLock(S); w.ring.rotation.y = t; });
        LEAKS.forEach((q, i) => {
          const s = spouts[i], v = S[8 + i], on = v > 0;
          s.hole.visible = on; s.bar.visible = on && v > 1.02; patches[i].visible = !on && S[5] > 0 && order.indexOf(i) < S[5];
          if (!on) return;
          const stopped = plugged(i), y = holdY(q[0], q[1]);
          s.jet.visible = !stopped; s.jet.scale.set(1 + Math.sin(t * 17 + i) * .12, 1 + Math.sin(t * 11 + i * 2) * .25 + vw * .4, 1 + Math.cos(t * 17 + i) * .12); s.jet.rotation.y = t * 4;
          s.bar.scale.x = Math.max(.05, v - 1) * 1.3;
          if (dt && stopped && Math.random() < dt * 8) puff(q[0], y + .5, q[1], [WHITE, '#8adcff'], 2, 2, 2, .1, .5);
        });
        pails.forEach((p, k) => { slosh[k] = Math.max(0, slosh[k] - dt); p.g.rotation.z = Math.sin(slosh[k] * 10) * slosh[k] * (k ? -1.4 : 1.4); p.g.position.y = slosh[k] * 1.2; p.ring.visible = vw > .12; p.ring.rotation.y = t; });
        const spot = S[19] ? LEAKS[S[19] - 1] : null;
        otter.visible = !!spot || otters();
        if (spot) { const u = clamp(S[18] / .7, 0, 1); otter.position.set(lerp(-6, spot[0], u), Math.sin(u * Math.PI) * 2 + lerp(W, holdY(spot[0], spot[1]), u), lerp(5, spot[1] - .75, u)); otter.rotation.set(S[18] > .8 ? .25 + Math.abs(Math.sin(t * 16)) * .3 : 0, 0, 0); }
        else { otter.position.set(-6.8, W + Math.sin(t * 2) * .12, 4.6); otter.rotation.set(0, .8, 0); }
        C.put(goalView, F, END + 14, 0, vw * .5, 150, 30);
        barge.rotation.z = Math.sin(t * .9) * .006;
      },
      hud() { const k = Math.round(S[3] * 10); if (atLock(S)) return `Wind the bow wheels ${S[17]}/${winds()}`; return `Water [${'|'.repeat(k)}${'.'.repeat(10 - k)}]  ${Math.round(S[2] / END * 100)}%`; },
      target() {
        const i = open().filter(i => !plugged(i)).sort((a, b) => Math.hypot(LEAKS[a][0] - ctx.me.x, LEAKS[a][1] - ctx.me.z) - Math.hypot(LEAKS[b][0] - ctx.me.x, LEAKS[b][1] - ctx.me.z))[0];
        if (S[3] > .55) return { x: PAILS[ctx.me.x > 0 ? 1 : 0][0], y: 0, z: PAILS[0][1] };
        if (atLock(S)) return { x: WHEELS[ctx.me.x > 0 ? 1 : 0][0], y: 0, z: WHEELS[0][1] };
        return i === undefined ? null : { x: LEAKS[i][0], y: holdY(LEAKS[i][0], LEAKS[i][1]), z: LEAKS[i][1] };
      },
      centre: () => ({ x: 0, y: 0, z: -5 }),
      camera: () => view(0, (ctx.me?.y ?? 0) * .5, atLock(S) ? -3 : -.5, 17, .96, .25)
    });
    made.peek = { LEAKS, PAILS, WHEELS, atLock };
    return made;
  }
  DEFS.leaky_barge = { name: 'Leaky Barge', hint: 'Patch leaks in the hold, bail, and wind open the locks', items: ['otter_conch'], seconds: 100, stage: bargeStage, make: bargeMake };

  /* ================= 7. kite_lift: reel a giant kite up round the storm tower ================= */
  // Reel on the front spool to climb; the string tightens. Gusts tighten it fast, unless the sail leans into them.
  const KITE = { END: 300, CP: [0, 100, 200], REEL: [0, 0, -3], SLACK: [0, -2, 12] };
  function kiteStage() {
    return stageMap({
      name: 'Storm Kite', line: 'Reel in, let out. Do not snap the string.', floorY: -34, start: [0, 0, 1.4],
      sky: ['#171034', '#8a6aa8'], fog: [42, 130], sun: '#d8c8ff', light: [.72, .68, .95], abyss: 'dark', colors: ['#1c1636', '#40356a', '#b8a0f0'], air: ['#c8b8ff', '#ffffff'],
      pieces: [deck('kite', 0, 0, 0, 8, 8, { yaw: Math.PI / 4 }), { k: 'ramp', a: [0, 0, 4.2], b: [0, -2, 10.2], w: 3, flatA: 1.5, hide: true }, deck('tail', 0, -2, 12.1, 5, 3.8)],
      marks: { reel: KITE.REEL, slack: KITE.SLACK },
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
    const END = KITE.END;
    const S = new Array(14).fill(0);
    const drums = [], lamps = [], streaks = [];
    let kite, sheets, tail = [], mast, pointer, goalView, boots, tower, windSign, vh = 0, vs = 0;

    const calm = () => (head() === 1 ? 4.2 : 3.6) + noise(S[11], 5) * 2;
    const WARN = 1.5, BLOW = 2.8;
    const onReel = () => near(KITE.REEL[0], KITE.REEL[2], 1.3).length > 0;
    const onSlack = () => near(KITE.SLACK[0], KITE.SLACK[2], 1.8).length > 0;
    const sailLean = () => lean(3.2, 4, 0, 0)[0];
    const spilling = () => S[3] * S[7] > .25;

    function skyTower(parent) {                          // the old lighthouse of the storm, climbed round and round
      return spire(parent, 0, -31, 9, (b, l, i) => {
        const c = i % 2 ? '#4a3c68' : '#564676';
        b.box(0, 5, 0, 9, 10, 9, c, 'stone'); b.box(0, 5, 0, 8, 10.02, 8, shade(c, .86), 'stone', 0, .785, 0);
        b.box(0, 9.6, 0, 12, .7, 12, '#7a68a0', 'stone'); for (let k = 0; k < 12; k++) b.box(Math.sin(k * TAU / 12) * 6, 10.6, Math.cos(k * TAU / 12) * 6, .4, 1.4, .4, '#8a78b0', 'metal');
        for (let f = 0; f < 4; f++) { const a = f * TAU / 4 + i * .5; l.box(Math.sin(a) * 4.6, 4.6, Math.cos(a) * 4.6, 1.5, 2.6, .12, (f + i) % 3 ? '#ffd27a' : '#201838', 'plain', 0, a, 0); }
        for (let k = 0; k < 9; k++) { const a = k * .7 + i; b.box(Math.sin(a) * 5.4, k * 1.1, Math.cos(a) * 5.4, 2, .34, 1.4, '#6a5890', 'stone', 0, a, 0); }
        if (i % 3 === 1) { b.box(7.5, 3, 0, 4, .4, .4, '#c8a050', 'metal'); l.box(9.8, 3, 0, 1.2, 1.5, 1.2, '#8aff9a'); }
      });
    }

    const made = event(S, {
      who: 'Nib', color: '#c8b8ff', title: 'STORM KITE', sub: 'Stand on the front spool to reel. Get off before it snaps', go: 'LET OUT THE STRING!', wait: 4.5,
      lines: ['Stand on the FRONT spool to climb. The lamps show how tight the string is.', 'Gusts! Lean INTO them, or step off. The tail spool slackens the string.'],
      failWord: 'BLOWN BACK!', easier: 'This string is stretchier. Gusts hardly bother it.', winWord: 'THE EYE OF THE STORM!', winSub: 'Calm, gold, and very pretty',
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
        model(kite, (b, l) => {                           // the string ladder down to the tail basket
          const tilt = Math.atan2(2, 4.3);
          b.box(0, -.2, 4.9, 3, .3, 1.7, '#c89458', 'wood');
          for (let k = 0; k < 9; k++) b.box(0, -.12 - (k + .5) * 2 / 9, 5.7 + (k + .5) * 4.3 / 9, 3, .16, .5, k % 2 ? '#c89458' : '#b8844a', 'wood', tilt);
          for (const s of [-1, 1]) { b.box(s * 1.55, -1, 7.85, .12, .14, 4.8, '#e8dcc0', 'cloth', tilt); b.box(s * 2.4, -1.5, 12.1, .2, 1.2, 3.9, '#8a3a5a', 'cloth'); }
          for (let i = 0; i < 7; i++) b.box(-2.1 + i * .7, -2.16 - (i % 2) * .005, 12.1, .69, .3, 3.8, i % 2 ? '#ffc23a' : '#2ab8a8', 'cloth');
          b.box(0, -1.5, 14, 5, 1.2, .2, '#8a3a5a', 'cloth');
        });
        for (const [spot, color, n] of [[KITE.REEL, '#8aff9a', 1], [KITE.SLACK, '#6ad0ff', -1]]) {
          const g = group(kite, spot[0], spot[1], spot[2]);
          deckModel(g, (b) => { loop(b, 0, .03, 0, .95, 16, .14, color); for (const s of [-1, 1]) b.box(s * 1.18, .4, 0, .2, .8, .34, '#7a5a3a', 'wood'); });
          const drum = group(g, 0, .72, 0);
          model(drum, (b, l) => { for (const s of [-1, 1]) { b.box(s * 1.02, 0, 0, .14, .66, .66, '#c89458', 'wood'); b.box(s * 1.02, 0, 0, .14, .66, .66, '#c89458', 'wood', .785); } b.box(0, 0, 0, 1.9, .14, .14, '#c8c8d8', 'metal'); for (let k = -2; k <= 2; k++) b.box(k * .32, 0, 0, .26, .3, .3, '#e8dcc0', 'cloth'); l.box(1.2, 0, 0, .1, .26, .26, color); }, true);
          const badge = group(g, 1.7, 0, 0);
          model(badge, (b, l) => { b.box(0, .6, 0, .12, 1.2, .12, '#7a5a3a', 'wood'); for (const e of [-1, 1]) l.box(e * .2, 1.4, 0, .5, .12, .08, color, 'plain', 0, 0, -e * n * .7); });
          drums.push({ drum, n, ring: marker(g, color, 1.3, 22) });
        }
        mast = group(root, -4.6, 0, -4.2);
        model(mast, (b) => { b.box(0, 1.9, 0, .26, 3.8, .26, '#c89458', 'wood'); for (const y of [1, 2.2, 3.4]) b.box(0, y, 0, .9, .9, .34, '#3a3050', 'metal'); });
        for (const y of [1, 2.2, 3.4]) lamps.push({ ok: model(mast, (b, l) => l.box(0, y, .2, .6, .6, .1, '#4aff7a')), no: model(mast, (b, l) => { l.box(0, y, .2, .6, .6, .1, '#ff3a4a'); for (const e of [-1, 1]) l.box(0, y, .27, .56, .12, .04, '#ffffff', 'plain', 0, 0, e * .785); }) });
        pointer = group(mast, .95, 1, .2);
        model(pointer, (b, l) => { l.box(.1, 0, 0, .5, .2, .14, '#fff2a8'); l.box(-.2, 0, 0, .3, .3, .14, '#fff2a8', 'plain', 0, 0, .785); });
        for (let i = 0; i < 9; i++) tail.push(model(root, (b, l) => { b.box(0, 0, 0, .1, .1, 1.5, '#e8dcc0', 'cloth'); for (const e of [-1, 1]) l.box(e * .42, 0, .7, .7, .34, .3, ['#ffc23a', '#2ab8a8', '#e8485a'][i % 3], 'plain', 0, e * .4, 0); }));
        for (let i = 0; i < 14; i++) streaks.push(model(root, (b, l) => { l.box(0, 0, 0, 2.4, .08, .08, '#e8e0ff'); l.box(1.5, .2, 0, .9, .07, .07, '#c8b8ff', 'plain', 0, 0, .5); }));
        windSign = group(root, 0, 3.4, -5); arrow(windSign, '#fff2a8', 1.5).rotation.x = 0;
        sheets = scroller(root, 30, 6, 30, (b, l, i) => {      // rain streaks and dim side clouds drifting by
          for (let j = 0; j < 34; j++) { const x = (noise(i, j) - .5) * 60, y = (noise(j, i) - .6) * 26, z = (noise(i + 2, j) - .5) * 30; if (Math.abs(x) > 8 || y < -5) l.box(x, y, z, .05, 1.3, .05, '#8a80c8', 'plain', .25, 0, .12); }
          for (const s of [-1, 1]) cloud(l, s * (22 + noise(i, s + 4) * 10), -12 + noise(i, s + 6) * 14, noise(i, s + 8) * 20 - 10, 3.6 + noise(i, s) * 2, i + s, ['#2c2450', '#43386c', '#5a4c86']);
          cloud(l, noise(i, 12) * 30 - 15, -22, noise(i, 13) * 20 - 10, 6, i * 3, ['#1e1838', '#2e2650', '#3e3466']);
        });
        tower = skyTower(root);
        boots = group(root);
        model(boots, b => { for (const s of [-1, 1]) { b.box(s * 4.6, .3, 1.6, .34, .6, .34, '#ffd23d', 'cloth'); b.box(s * 4.6, .1, 1.85, .36, .2, .3, '#ffd23d', 'cloth'); } });
        goalView = model(root, (b, l) => {                // a ring of golden cloud around a low warm sun
          for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; cloud(l, Math.cos(a) * 17, Math.sin(a) * 12, (i % 2) * 2, 4.2, i, ['#c87a6a', '#ffb884', '#ffe2b0']); }
          for (const [w, h, z] of [[10, 7, 0], [7, 10, .2], [8.6, 8.6, .4]]) l.box(0, 0, -8 + z, w, h, .4, '#fff0a8');
          for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; l.box(Math.cos(a) * 9, Math.sin(a) * 9, -9, 5, .5, .2, '#ffd27a', 'plain', 0, 0, a); }
        });
      },
      host(dt) {
        const easy = S[1] >= 2 || !!ctx.has?.('galoshes');
        S[3] = damp(S[3], sailLean(), 8, dt);
        // calm, a warning with a side, then the gust
        S[5] += dt;
        if (S[6] === 0 && S[5] > calm()) { S[6] = 1; S[5] = 0; S[7] = noise(S[11], 3) < .5 ? -1 : 1; }
        else if (S[6] === 1 && S[5] > WARN) { S[6] = 2; S[5] = 0; }
        else if (S[6] === 2 && S[5] > BLOW) { S[6] = 0; S[5] = 0; S[11]++; }
        const gust = S[6] === 2, spill = gust && spilling(), reel = onReel(), slack = onSlack();
        S[10] = reel ? 1 : slack ? -1 : 0;
        let pull = 0, up = 0;
        if (reel) { pull += (gust ? (spill ? .2 : .5) : .06) * (easy ? .65 : 1); up += gust ? (spill ? 7 : 5.5) : 4.6; }
        else if (gust) { pull += spill ? .02 : .13; up += spill ? 1.8 : 0; }
        else pull -= .12;
        if (slack) { pull -= .55; up -= .5; }
        S[4] = clamp(S[4] + pull * dt, 0, 1);
        const was = S[2];
        S[2] = clamp(S[2] + up * dt, 0, END);
        if (KITE.CP.some(c => c > 0 && was < c && S[2] >= c)) S[8] = 0;
        if (S[4] >= 1) {                                  // the string slips: down we go
          S[9]++; S[8]++; S[4] = .35;
          const c = [...KITE.CP].reverse().find(q => q <= was) ?? 0;
          S[2] = Math.max(c, S[2] - 16);
          if (S[8] >= 3) { if (S[1] < 4) S[1]++; S[2] = c; S[8] = 0; S[4] = 0; }
        }
        if (S[2] >= END && !S[13]) S[13] = .01;
      },
      react(P) {
        const side = S[7] > 0 ? 'RIGHT' : 'LEFT';
        if (S[6] === 1 && P[6] !== 1) { ctx.callout('GUST FROM THE ' + side + '!'); tone(200, 600, 1.4, 'sine', .1); }
        if (S[6] === 2 && P[6] !== 2) { whoosh(); tone(120, 70, 2.4, 'sawtooth', .09); ctx.shake(.3); }
        if (S[9] > P[9]) { ctx.shake(.7); thud(); ctx.flash('#8a6aff'); puff(0, 1, -3, ['#c8b8ff', WHITE, '#e8dcc0'], 50, 8, 4, .24, 1); if (S[1] === P[1]) ctx.floatText(0, 3, 0, 'TWANG! THE STRING SLIPPED!', RED); }
        if (S[10] !== P[10] && S[10]) beep(S[10] > 0 ? 700 : 420);
        if (S[4] > .75 && P[4] <= .75) { ctx.callout('TOO TIGHT! STEP OFF'); beep(980); }
        if (KITE.CP.some(c => c > 0 && P[2] < c && S[2] >= c)) { ctx.callout('A HIGHER LEDGE'); chime(523); }
      },
      view(dt, t) {
        vh = Math.abs(S[2] - vh) > 10 ? S[2] : damp(vh, S[2], 7, dt);
        vs = damp(vs, S[3], 6, dt);
        sheets(vh * 1.6, -vs * 2, -((vh % 30) - 15) * .12);
        tower(vh, vh * .045);
        const gust = S[6] === 2, warn = S[6] === 1;
        streaks.forEach((g, i) => {
          g.visible = gust || (warn && i < 5);
          if (!g.visible) return;
          const u = (((t * (gust ? 22 : 6) + noise(i, 40) * 40) % 40) + 40) % 40;
          g.position.set(S[7] * (20 - u), .6 + noise(i, 41) * 4, -7 + noise(i, 42) * 14); g.scale.x = gust ? 1.3 : .7;
        });
        windSign.visible = (warn || gust) && S[0] === 1;
        windSign.rotation.y = S[7] > 0 ? Math.PI / 2 : -Math.PI / 2; windSign.position.x = S[7] * (2.4 + Math.sin(t * 9) * .3);
        lamps.forEach((m, l) => { const bad = S[4] > [.3, .6, .8][l]; m.ok.visible = !bad; m.no.visible = bad; });
        pointer.position.y = .5 + S[4] * 3.3 + (S[4] > .75 ? Math.sin(t * 30) * .08 : 0);
        drums.forEach(d => { d.drum.rotation.x += dt * (S[10] === d.n ? 9 * d.n : .6); d.ring.visible = S[10] === d.n; d.ring.position.y = .08; d.ring.rotation.y = t * 1.5; });
        tail.forEach((g, i) => { const w = Math.sin(t * 4 - i * .7); g.position.set(w * (.3 + i * .16), -2.6 - i * .5, 14.4 + i * 1.3); g.rotation.set(Math.cos(t * 4 - i * .7) * .2, Math.cos(t * 4 - i * .7) * .34, 0); });
        kite.rotation.z = -vs * .025 - (gust ? S[7] * .02 : 0) + Math.sin(t * 1.3) * .006; kite.position.y = Math.sin(t * 2.1) * .025;
        boots.visible = !!ctx.has?.('galoshes');
        goalView.visible = END - vh < 110; goalView.position.set(0, 4 + (END - vh) * .5, -34 - (END - vh) * .5);
      },
      hud() { const k = Math.round(S[4] * 8); return `Height ${Math.round(S[2] / END * 100)}%  string [${'|'.repeat(k)}${'.'.repeat(8 - k)}]${S[6] ? '  GUST ' + (S[7] > 0 ? '>' : '<') : ''}`; },
      target() { const s = S[4] > .7 ? KITE.SLACK : KITE.REEL; return { x: s[0], y: s[1], z: s[2] }; },
      centre: () => ({ x: 0, y: 0, z: -8 }),
      camera: () => S[13] > 0 ? view(0, 1.5, -8, 19, .42, 0) : view(0, (ctx.me?.y ?? 0) * .6, -1, 17, .72, .3)
    });
    return made;
  }
  DEFS.kite_lift = { name: 'Storm Kite', hint: 'Reel the front spool to climb. Ease off before it snaps', items: ['galoshes'], seconds: 90, stage: kiteStage, make: kiteMake };

  /* ================= 8. snail_taxi: a vast snail that will do anything for lettuce ================= */
  const SNAIL = { END: 262, CP: [0, 90, 175], HALF: 11, G: -9.6, BASE: [0, -3.2] };
  function snailStage() {
    return stageMap({
      name: 'Snail Taxi', line: 'Round and up the terrace gardens. Fares paid in lettuce.', floorY: -40, start: [0, 0, 1.2],
      sky: ['#46b0e8', '#eefcd0'], fog: [48, 135], sun: '#fff2a8', light: [1, .98, .86], abyss: 'dark', colors: ['#3a7a3a', '#5a9a44', '#c8f08a'], air: ['#fff2a8', '#ffffff'],
      pieces: [{ k: 'disc', id: 'howdah', x: 0, y: 0, z: 0, r: 4.4, hide: true }, { k: 'ramp', a: [0, 0, 4.1], b: [0, 1.8, 8.1], w: 3, hide: true }, deck('perch', 0, 1.8, 9.3, 4, 2.4)], marks: { perch: [0, 1.8, 9.3] },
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
    // the lane corkscrews up the garden hill
    const C = course([[30], [40, .9, 4], [24, 0, 3], [46, -1.5, 5], [28, 0, -2], [44, 1.3, 4], [50, -1.1, 5], [60, .5, 3], [50]]);
    const lookout = () => near(0, 9.3, 2).length > 0;
    const things = [];
    let g = 0, k = 0;
    for (let D = 34; D < END - 18; D += 23, k++) {
      if (k % 4 === 3) { things.push({ D, type: 'bramble' }); continue; }
      g = clamp(g + side() * rr(5, 9), -7, 7);
      for (const s of [-1, 1]) { const x = g + s * rr(6.6, 8); if (Math.abs(x) <= 14) things.push({ D: D + rr(-1.5, 1.5), type: 'salt', x, r: rr(1.3, 1.8), lane: g }); }
    }
    things.sort((a, b) => a.D - b.D);
    const S = new Array(16).fill(0);      // 13 the salt ogre behind us, 15 finale
    let chaser;
    S[13] = -28;
    const views = [];
    let snail, head_, stalks = [], rod, lettuce, ground, shell, goalView, raincloud, chevrons, vd = 0, vx = 0, vr = 0, chew = 0, F = C.frame(0, 0);

    const cloudOn = () => !!ctx.has?.('pocket_cloud');
    const pace = () => S[1] >= EASY ? 4.2 : head() === 1 ? 4.7 : 5.2;
    const speed = () => pace() * (cloudOn() ? 1.15 : 1) * (lookout() ? 1.15 : 1);
    // chops needed for a hedge: more goblins, more thorns; the same answer on every device
    const toughness = () => (cloudOn() || S[1] >= EASY ? 1 : 1 + Math.min(3, head())) + (head() > 1 ? 1 : 0);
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
      b.box(0, G - 3, 0, 30, 6, 13.8, '#a87a52', 'sand');
      for (let j = 0; j < 16; j++) { const x = (noise(i, j) - .5) * 28, z = noise(j, i) * 16 - 8; b.box(x, G + .04 + j * .002, z, .5 + noise(i + j, 3) * .8, .1, .4 + noise(j, 4) * .7, j % 2 ? '#8a6040' : '#c89a6a', 'stone', 0, j, 0); }
      for (const s of [-1, 1]) {
        b.box(s * 29, G - 3.4, 0, 28.2, 7.4, 13.6, '#6ab048', 'leaf'); b.box(s * 43.4, G - 6, 0, 1.2, 6, 13.6, '#c8a880', 'brick');
        for (let j = 0; j < 6; j++) { const z = -7.5 + j * 3; b.box(s * 15.4, G + .5, z, 1, 1.1, 2.6, '#c8a880', 'stone', 0, noise(i, j + s) * .3 - .15, 0); for (let m = 0; m < 3; m++) b.box(s * (16.4 + noise(j, m + i)), G + .9, z + m - 1, .16, 1.3 + noise(m, j), .16, '#4a9a3a', 'leaf', 0, 0, s * (m - 1) * .2); }
        const kind = Math.floor(noise(i, s + 8) * 5); veg(b, l, kind, s * (20.5 + noise(i, s + 9) * 2), noise(i, s + 10) * 8 - 4, i + s + 3);
        veg(b, l, (kind + 2) % 5, s * (29 + noise(i, s + 12) * 3), noise(i, s + 13) * 10 - 5, i + 1);
        for (let j = 0; j < 5; j++) { const x = s * (17.5 + noise(j, i + s) * 16), z = noise(i + s, j) * 16 - 8; b.box(x, G + .8, z, .12, 1.2, .12, '#4a9a3a'); l.box(x, G + 1.5, z, .6, .3, .6, ['#ff7ab8', '#fff2a8', '#8ae0ff'][j % 3], 'plain', 0, j, 0); }
      }
    }

    const made = event(S, {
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
        ground = C.ribbon(root, 12, 15, 45, slice);
        chaser = group(root); angry(chaser, '#f4f8ff', '#8a9ab0', 2.3);
        model(snail, (b, l) => {                           // the ramp up to the look-out on the tip of the shell
          const tilt = Math.atan2(1.8, 4);
          for (let k = 0; k < 8; k++) b.box(0, -.12 + (k + .5) * 1.8 / 8, 4.1 + (k + .5) * .5, 3, .18, .52, k % 2 ? '#c89454' : '#b8844a', 'wood', -tilt);
          for (const s of [-1, 1]) { b.box(s * 1.6, .95, 6.1, .12, .14, 4.4, '#e85a5a', 'cloth', -tilt); b.box(s * 2.05, 2.3, 9.3, .12, 1, 2.4, '#8a5a3a', 'wood'); b.box(s * 1.7, .2, 9.6, .36, 3, .36, '#7a5a3a', 'wood'); }
          for (let i = 0; i < 6; i++) b.box(-1.67 + i * .67, 1.66 - (i % 2) * .005, 9.3, .65, .28, 2.4, i % 2 ? '#d0a064' : '#c89458', 'wood');
          b.box(0, 3.4, 10.4, .14, 3.2, .14, '#8a5a3a', 'wood'); l.box(.6, 4.7, 10.4, 1.1, .6, .06, '#ffd23a');
        }, true);
        things.forEach((q, i) => views.push(q.type === 'salt' ? salt(root, q, i) : bramble(root)));
        goalView = model(root, (b, l) => {                // Cabbage Central: a mountain of greens under bunting
          veg(b, l, 0, -5, -6, 1); veg(b, l, 0, 5, -7, 2); veg(b, l, 0, 0, -10, 3); veg(b, l, 0, -10, -10, 4); veg(b, l, 0, 10, -10, 5);
          b.box(0, G + 6, -9, 4, 3, 4, '#a8dc70', 'leaf', 0, .6, 0);
          for (const s of [-1, 1]) b.box(s * 14, G + 6, -2, .7, 12, .7, '#e8d8b8', 'wood');
          for (let i = 0; i < 19; i++) { const x = -13.5 + i * 1.5; b.box(x, G + 11.4 - Math.sin(i / 18 * Math.PI) * 1.4, -2, .9, 1.1, .12, ['#e85a5a', '#ffd23a', '#5ab8e8'][i % 3], 'cloth', 0, 0, .785); }
        });
      },
      setback() {
        S[1]++; rewind([...SNAIL.CP].reverse().find(v_ => v_ <= Math.max(0, S[2] - 45)) ?? 0);
        return true;
      },
      host(dt, hits) {
        const n = head(), [bx, bz] = SNAIL.BASE;
        for (const h of hits) {
          if (h.z < -1.2 && inReach()) S[9]++, S[10]++;          // at a hedge every swing up front chops, rod or no rod
          else if (Math.hypot(h.x - bx, h.z - bz) < 2.3) { S[4] = clamp(S[4] + (h.x < bx ? 1 : -1), -1, 1); S[11]++; S[5] = 0; }
        }
        if (n > 1) { if (near(bx, bz, 2.4).length) S[5] = 0; else if ((S[5] += dt) > 3.5) S[4] = 0; }
        const q = things[S[8]], was = S[2];
        S[3] = clamp(S[3] + S[4] * 4.5 * dt, -SNAIL.HALF, SNAIL.HALF);
        let v = speed();
        const hp = toughness(), stuck = q?.type === 'bramble' && S[9] < hp && S[2] >= q.D - 3;
        if (stuck) v = 0;                                // it waits until somebody chops
        S[2] = Math.min(END, S[2] + v * dt);
        S[13] = Math.max(S[13] + pace() * .68 * dt, S[2] - 34);      // it walks while we sit at a hedge
        if (S[2] - S[13] < 4 && S[2] < END) { S[1]++; rewind(Math.max(0, S[2] - 35)); return; }
        if (SNAIL.CP.some(c => c > 0 && was < c && S[2] >= c)) S[6] = 0;
        if (q) {
          if (q.type === 'salt' && S[2] >= q.D - 6) { S[8]++; if (Math.abs(q.x - S[3]) < (S[1] >= EASY ? q.r * .5 : q.r) + 3) { S[6]++; S[7]++; S[13] += 4; } }
          else if (q.type === 'bramble' && S[2] >= q.D - 2.9 && S[9] >= hp) { S[8]++; S[9] = 0; S[12] = 0; }
        }
        if (S[6] >= 3 && S[1] >= 9) S[6] = 0;             // a snail past caring about salt
        if (S[6] >= 3) { S[1]++; rewind([...SNAIL.CP].reverse().find(v_ => v_ <= S[2]) ?? 0); }
        if (S[2] >= END && !S[15]) S[15] = .01;
      },
      react(P) {
        if (S[11] > P[11]) { beep(S[4] > 0 ? 700 : 520); tone(200, 340, .2, 'sine', .1); ctx.floatText(0, 2.8, SNAIL.BASE[1], S[4] > 0 ? 'RIGHT >' : S[4] < 0 ? '< LEFT' : 'AHEAD', '#c8f08a'); puff(vr * 3, 2.4, -9.6, ['#a8e060', '#f0ffc8'], 12, 3, 2, .2); }
        if (S[10] > P[10]) { tone(500, 160, .14, 'sawtooth', .13); ctx.shake(.2); puff(0, 0, -9, ['#6a3a5a', '#3a8a44', '#f4e8d0'], 26, 6, 4, .22); const q = things[S[8]]; if (q && S[9] >= toughness()) { chime(523); ctx.floatText(0, 3.4, -7, 'CHOPPED!', GOLD); puff(0, 1, -8, ['#ff3a6a', '#6a3a5a', '#3a8a44'], 60, 9, 6, .3); } }
        if (chaseGap(S, 13) < 13 && chaseGap(P, 13) >= 13) { ctx.callout('THE OGRE IS HERE!'); ctx.say('Nib', 'He is right behind! Chop fast and keep her on course!', RED); tone(160, 320, .5, 'sawtooth', .12); }
        if (S[7] > P[7]) { hurtMe(14); ctx.shake(.6); thud(); tone(300, 90, .6, 'triangle', .12); puff(0, -2, -5, [WHITE, '#d8f4d0'], 40, 7, 4, .26); if (S[1] === P[1]) ctx.floatText(0, 3, -2, P[12] > 3 ? 'OUCH, THORNS!' : 'SALT! EEK!', RED); }
        const q = things[S[8]];
        if (q?.type === 'bramble' && q.D - P[2] > 16 && q.D - S[2] <= 16) { ctx.callout('BRAMBLES AHEAD!'); beep(880); ctx.say('Nib', 'Get to the front and chop!', GOLD); }
      },
      view(dt, t) {
        const q = things[S[8]], stuck = q?.type === 'bramble' && S[9] < toughness() && S[2] >= q.D - 3.05;
        const go = S[0] === 1 && S[2] < END && !stuck ? 1 : 0;
        vd = Math.abs(S[2] - vd) > 8 ? S[2] : damp(vd + speed() * dt * go, S[2], 5, dt);
        vx = Math.abs(S[3] - vx) > 6 ? S[3] : damp(vx, S[3], 8, dt); vr = damp(vr, S[4], 6, dt);
        F = C.frame(vd, vx);
        ground(F);
        alongside(chaser, C, F, vd, vx, chaseGap(S, 13), 9.6, 10, G + 1.5);
        chaser.visible &&= S[0] === 1 && S[2] < END;
        chaser.position.y += Math.abs(Math.sin(t * 5)) * .9; chaser.rotation.z = Math.sin(t * 5) * .08;
        things.forEach((o, i) => {
          const v = o.type === 'salt' ? views[i] : views[i].g;
          C.put(v, F, o.D + (o.type === 'salt' ? 6.5 : 6.1), o.x ?? vx, o.type === 'salt' ? G : -3.4, 115, 14);
          if (!v.visible) return;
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
        C.put(goalView, F, END + 14, 0, 0, 150, 30);
        raincloud.visible = cloudOn();
        chevrons.visible = S[0] < 2;
      },
      hud() { const q = hedge(); return inReach() ? `Chop the brambles! (${toughness() - S[9]} left)` : `Rod: ${S[4] > 0 ? 'right >' : S[4] < 0 ? '< left' : 'ahead'} - ${Math.round(S[2] / END * 100)}%${S[6] ? '  sulk ' + S[6] + '/3' : ''}${chaseGap(S, 13) < 20 ? '  OGRE ' + Math.round(chaseGap(S, 13)) + ' behind' : ''}`; },
      target() {
        const q = things[S[8]];
        if (!q) return { x: 0, y: 1, z: -12 };
        if (q.type === 'bramble') return q.D - S[2] < 16 ? { x: 0, y: 1, z: -8 } : { x: 0, y: 1, z: -12 };
        return C.spot(F, q.D + 6, q.lane, G + 1);
      },
      centre: () => ({ x: 0, y: 0, z: -9 }),
      camera: () => S[15] > 0 ? view(0, 0, -7, 22, .48, 0) : view(0, -.5 + (ctx.me?.y ?? 0) * .4, -3 + chaseView(chaseGap(S, 13)) * .7, 17 + chaseView(chaseGap(S, 13)), .76, .28)
    });
    function rewind(c) {
      S[2] = c; S[3] = 0; S[4] = 0; S[6] = 0; S[9] = 0; S[12] = 0; S[13] = c - 26;
      S[8] = things.findIndex(t => t.D > c + 8);
      if (S[8] < 0) S[8] = things.length;
    }
    made.peek = { things };
    return made;
  }
  DEFS.snail_taxi = { name: 'Snail Taxi', hint: 'Bonk the lettuce rod to steer. Chop brambles up front', items: ['pocket_cloud'], seconds: 100, stage: snailStage, make: snailMake };

  /* ================= 9. marble_roll: walk a giant marble up over the table, the ruler bridge and the high shelf ================= */
  const MARB = { HOOPS: 10, R: 5.4, G: -11.4, M: 3.2 };
  // the playroom, in marble coordinates: flat floors (y) and ramps (y0 to y1 along x or z). `open` has no skirting.
  const ROOM = [
    { x0: -18, x1: 18, z0: -40, z1: 12, y: 0 },                                   // the rug
    { x0: 18, x1: 42, z0: -40, z1: -22, y0: 0, y1: 7, axis: 'x' },                // up the leaning book
    { x0: 42, x1: 66, z0: -58, z1: -22, y: 7 },                                   // the table top
    { x0: 12, x1: 42, z0: -58, z1: -45, y: 7, open: true },                       // the ruler bridge: no edges!
    { x0: -14, x1: 12, z0: -66, z1: -40, y: 7 },                                  // the piano lid
    { x0: -40, x1: -14, z0: -64, z1: -46, y0: 14, y1: 7, axis: 'x' },             // up the xylophone
    { x0: -66, x1: -40, z0: -66, z1: -32, y: 14 },                                // the top shelf
    { x0: -64, x1: -46, z0: -32, z1: 2, y0: 14, y1: 0, axis: 'z' },               // the long slide down
    { x0: -66, x1: -22, z0: 2, z1: 30, y: 0 }                                     // the toy chest corner
  ];
  const inRoom = (q, x, z) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1;
  const roomY = (q, x, z) => q.axis ? lerp(q.y0, q.y1, clamp(q.axis === 'x' ? (x - q.x0) / (q.x1 - q.x0) : (z - q.z0) / (q.z1 - q.z0), 0, 1)) : q.y;
  // the floor under (x, z) nearest to height y
  function floorAt(x, z, y) {
    let best = null;
    for (const q of ROOM) if (inRoom(q, x, z)) { const h = roomY(q, x, z); if (!best || Math.abs(h - y) < Math.abs(best.y - y)) best = { y: h, q }; }
    return best;
  }
  const HOOPS = [[0, 0], [0, -22], [8, -31], [31, -31], [54, -35], [27, -51.5], [-2, -53], [-28, -55], [-53, -49], [-55, -12], [-44, 16]];
  // the way round, one list of corners before each hoop
  const VIAS = [[], [], [], [[18, -31]], [[45, -31]], [[54, -51.5], [40, -51.5]], [[10, -51.5]], [[-14, -55]], [[-44, -55]], [[-55, -36]], [[-55, 8]]];
  const DRAINS = [[-11, -8], [-10, -34], [61, -48], [-9, -62], [-61, -61], [-33, 8], [-60, 24]];
  const BUMPS = [[-13, -24, 'block', 0], [46, -52, 'top', 3], [-46, -39, 'duck', 7], [-30, 24, 'block', 9]];
  function marbleStage() {
    return stageMap({
      name: 'Marble Walk', line: 'Across the rug, up the table, along the ruler and down the slide.', floorY: -40, start: [0, 0, 0],
      sky: ['#221648', '#d88a7a'], fog: [55, 150], sun: '#ffe2b0', light: [.95, .84, .86], abyss: 'dark', colors: ['#2a1c30', '#3a2840', '#6a4a60'], air: ['#ffe2b0', '#c8b8ff'],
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
    const G = MARB.G, N = MARB.HOOPS;
    const hoops = HOOPS.map(([x, z]) => ({ x, z, y: floorAt(x, z, x < -20 && z > 0 ? 0 : 99).y }));
    const drains = DRAINS.map(([x, z]) => ({ x, z })), bumps = BUMPS.map(([x, z, kind, seg]) => ({ x, z, kind, seg }));
    // S: 2 x, 3 z, 4 vx, 5 vz, 6 hoops passed, 7 boings, 8 time on this hoop, 9 corner of the way, 10 the cat, 12 finale
    const S = new Array(13).fill(0);
    // the way round as one line, so the cat can walk it: how far along each hoop is, and any distance back to a spot
    const way = [hoops[0]], hoopAt = [0];
    let long = 0, chaser;
    const stretch = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
    for (let k = 1; k <= N; k++) {
      for (const [x, z] of VIAS[k]) { long += stretch(way.at(-1), { x, z }); way.push({ x, z, y: floorAt(x, z, hoops[k - 1].y)?.y ?? hoops[k - 1].y }); }
      long += stretch(way.at(-1), hoops[k]); way.push(hoops[k]); hoopAt.push(long);
    }
    function onWay(d) {
      let left = Math.max(0, d);
      for (let i = 0; i + 1 < way.length; i++) { const a = way[i], b = way[i + 1], len = stretch(a, b); if (left <= len) { const u = left / len; return { x: lerp(a.x, b.x, u), z: lerp(a.z, b.z, u), y: lerp(a.y, b.y, u), h: Math.atan2(b.x - a.x, b.z - a.z) }; } left -= len; }
      return { ...way.at(-1), h: 0 };
    }
    // how far round the marble has come
    function along() {
      const k = S[6], leg = k < N ? hoopAt[k + 1] - hoopAt[k] : 0;
      let at = { x: S[2], z: S[3] }, rest = 0;
      for (const [x, z] of (VIAS[k + 1] ?? []).slice(S[9])) { rest += stretch(at, { x, z }); at = { x, z }; }
      if (k < N) rest += stretch(at, hoops[k + 1]);
      return hoopAt[k] + clamp(leg - rest, 0, leg);
    }
    const catGap = () => clamp(along() - S[10], 0, 99);
    function toHoop(k) { const h = hoops[k]; S[6] = k; S[2] = h.x; S[3] = h.z; S[4] = S[5] = 0; S[8] = 0; S[9] = 0; high = h.y; }
    S[10] = -34;
    const hoopViews = [], drainViews = [], bumpViews = [], dots = [];
    let marble, saddle, pointer, goalView, world, vx = 0, vz = 0, vh = 0, high = 0, spinX = null;

    const loaded = () => !!ctx.has?.('loaded_die');
    const tol = () => (loaded() ? 6 : 4.4) + (S[1] >= EASY ? 1.4 : 0) + clamp((S[8] - 60) * .06, 0, 3);
    const next = () => hoops[Math.min(N, S[6] + 1)];
    const waypoint = () => { const v = VIAS[Math.min(N, S[6] + 1)]?.[S[9]]; return v ? { x: v[0], z: v[1] } : next(); };
    // may the marble's middle be at (x, z), coming from height y? Walled floors hold it a little back from their edges.
    function fits(x, z, y) {
      const f = floorAt(x, z, y);
      if (!f || Math.abs(f.y - y) > 1) return null;
      if (!f.q.open) for (const [dx, dz] of [[MARB.M, 0], [-MARB.M, 0], [0, MARB.M], [0, -MARB.M]]) { const o = floorAt(x + dx, z + dz, f.y); if (!o || Math.abs(o.y - f.y) > 1.6) return null; }
      return f;
    }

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

    function playroom(b, l) {
      ROOM.forEach((q, i) => {
        const w = q.x1 - q.x0, d = q.z1 - q.z0, x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2;
        if (q.axis) {                                     // a ramp: slats laid along the slope, each with its own look
          const along = q.axis === 'x' ? w : d, n = Math.round(along / 3), step = along / n, tilt = Math.atan2(q.y1 - q.y0, along);
          for (let k = 0; k < n; k++) {
            const u = (k + .5) * step, y = lerp(q.y0, q.y1, u / along), c = ['#e85a5a', '#ffd23a', '#6ac86a', '#5ab8e8', '#c88aff'][(k + i) % 5];
            if (q.axis === 'x') b.box(q.x0 + u, y - .5, z, step / Math.cos(tilt) - .08, 1, d, c, 'wood', 0, 0, tilt);
            else b.box(x, y - .5, q.z0 + u, w, 1, step / Math.cos(tilt) - .08, c, 'wood', -tilt, 0, 0);
          }
          return;
        }
        const top = ['#7a4a8a', '#b87a48', '#c89458', '#e8d8b0', '#3a3040', '#b87a48', '#8a5a3a', '#c89458', '#5a8ab0'][i];
        b.box(x, q.y - .6, z, w, 1.2, d, top, i ? 'wood' : 'cloth');
        if (i === 0 || i === 8) { b.box(x, .012, z, w - 6, .02, d - 6, '#e8c878', 'cloth'); b.box(x, .022, z, w - 10, .02, d - 10, '#c85a6a', 'cloth'); }
        if (i === 3) for (let k = 0; k < 15; k++) b.box(q.x0 + 1 + k * 2, q.y + .012, q.z0 + 1.6 + (k % 5 === 0 ? .7 : 0), .24, .02, k % 5 ? 1.6 : 3, '#4a3a2a', 'wood');   // ruler marks
        if (i === 4) for (let k = 0; k < 12; k++) { b.box(q.x0 + 1.6 + k * 2.1, q.y + .02, q.z1 - 3, 1.9, .04, 5, '#f8f4ea'); if (k % 7 !== 2 && k % 7 !== 6) b.box(q.x0 + 2.6 + k * 2.1, q.y + .06, q.z1 - 4, 1, .06, 3, '#1c1824'); }
        // legs and boxes holding the high places up
        if (q.y > 1 && !q.open) for (const [lx, lz] of [[q.x0 + 2, q.z0 + 2], [q.x1 - 2, q.z0 + 2], [q.x0 + 2, q.z1 - 2], [q.x1 - 2, q.z1 - 2]]) b.box(lx, (q.y - 1.2) / 2 - .6, lz, 2.4, q.y, 2.4, i === 6 ? '#8a5a4a' : '#a87a48', 'wood');
        if (q.y > 1 && !q.open) b.box(x, q.y - 1.5, z, w - 3, .7, d - 3, '#6a4a3a', 'wood');
      });
      // the floor far below everything
      for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) b.box(-77 + i * 22, -3, -80 + j * 24, 22, 1, 24, (i + j) % 2 ? '#4a2c58' : '#56346a', 'cloth');
      // skirting rails wherever a floor has nothing beside it
      for (const q of ROOM) {
        if (q.open) continue;
        for (const [ax, az, bx, bz, ox, oz] of [[q.x0, q.z0, q.x1, q.z0, 0, -1], [q.x0, q.z1, q.x1, q.z1, 0, 1], [q.x0, q.z0, q.x0, q.z1, -1, 0], [q.x1, q.z0, q.x1, q.z1, 1, 0]]) {
          const n = Math.round(Math.hypot(bx - ax, bz - az) / 2);
          for (let k = 0; k < n; k++) {
            const u = (k + .5) / n, x = lerp(ax, bx, u), z = lerp(az, bz, u), y = roomY(q, x, z), o = floorAt(x + ox * 1.2, z + oz * 1.2, y);
            if (!o || Math.abs(o.y - y) > 1.6) b.box(x - ox * .25, y + .3, z - oz * .25, ox ? .5 : 1.4, .7, oz ? .5 : 1.4, k % 2 ? '#ffd23a' : '#e85a5a', 'wood');
          }
        }
      }
    }

    const made = event(S, {
      who: 'Nib', color: '#8ae8ff', title: 'MARBLE WALK', sub: 'Stand on a side and the marble rolls that way', go: 'ROLL OUT!', wait: 4.5,
      lines: ['We are on a marble! Walk to one side and it rolls that way.', 'Up to the table, over the ruler, up to the top shelf. Mind the edges and drains!'],
      failWord: 'DOWN YOU GO!', easier: 'The hoops stretch a little wider now.', winWord: 'SWISH!', winSub: 'The marble is returned, barely scratched',
      build(root) {
        world = group(root);
        model(world, playroom);
        marble = group(root, 0, -MARB.R - .3, 0);
        model(marble, (b, l) => sphere(b, l, MARB.R));
        chaser = group(world); angry(chaser, '#e8943a', '#fff2d8', 1.7);
        saddle = group(root);
        deckModel(saddle, (b, l) => {                     // a level little deck riding on brass rollers
          roundDeck(b, 3.55, 0, .26, ['#d8a864', '#c89454'], 'wood', .71);
          for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; b.box(Math.sin(a) * 3.78, .02, Math.cos(a) * 3.78, 1.02, .3, .34, i % 2 ? '#c8a050' : '#e0b860', 'metal', 0, a, 0); if (i % 6 === 3) { b.box(Math.sin(a) * 3.7, -.6, Math.cos(a) * 3.7, .3, 1.1, .3, '#8a6a3a', 'metal', -.3, a, 0); b.box(Math.sin(a) * 3.55, -1.25, Math.cos(a) * 3.55, .7, .7, .45, '#4a4a5a', 'metal', .5, a, 0); l.box(Math.sin(a) * 3.95, .32, Math.cos(a) * 3.95, .24, .24, .24, '#fff2a8', 'plain', .785, a, .785); } }
          loop(b, 0, .007, 0, 2.55, 30, .12, '#8a5a3a');
          for (let i = 0; i < 4; i++) l.box(Math.sin(i * TAU / 4) * 3.1, .008, Math.cos(i * TAU / 4) * 3.1, .34, .008, .34, '#8ae8ff', 'plain', 0, .785, 0);
        });
        pointer = group(root, 0, .06, 0);
        arrow(pointer, '#fff2a8', 1.2).position.z = 2.2;
        for (let k = 1; k <= N; k++) {
          const v = hoopModel(world, k), q = hoops[k], last = VIAS[k].at(-1), from = last ? { x: last[0], z: last[1] } : hoops[k - 1];
          v.g.position.set(q.x, G * 0 + q.y, q.z); v.g.rotation.y = Math.atan2(q.x - from.x, q.z - from.z);
          hoopViews.push(v);
        }
        drains.forEach((q, i) => drainViews.push(model(world, (b, l) => {
          b.box(0, .06, 0, 5.4, .05, 5.4, '#1a1020', 'plain'); b.box(0, .065, 0, 5.4, .05, 5.4, '#1a1020', 'plain', 0, .785, 0); b.box(0, .1, 0, 3.6, .05, 3.6, '#000008', 'plain', 0, i, 0);
          for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; b.box(Math.sin(a) * 3.55, .22, Math.cos(a) * 3.55, 1.5, .34, .8, k % 2 ? '#8a8a9a' : '#6a6a7a', 'metal', 0, a, 0); }
          for (let k = -2; k <= 2; k++) b.box(k * 1.2, .2, 0, .22, .14, 6 - Math.abs(k) * 1.2, '#9a9aaa', 'metal');
          for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; l.box(Math.sin(a) * 4.3, .08, Math.cos(a) * 4.3, .9, .04, .3, '#ff4a6a', 'plain', 0, a, 0); }
        })));
        bumps.forEach((q, i) => bumpViews.push(model(world, (b, l) => {
          if (q.kind === 'block') for (const [x_, y, z, c] of [[-1.2, 1.5, 0, '#e85a5a'], [1.6, 1.3, .6, '#5ab8e8'], [.1, 4.2, .2, '#ffd23a']]) { b.box(x_, y, z, 2.8, 2.8, 2.8, c, 'wood', 0, x_ * .3, 0); b.box(x_, y, z + 1.42, 1.7, 1.7, .08, '#fff2d8', 'wood'); l.box(x_, y, z + 1.5, .5, 1.2, .04, shade(c, .8)); }
          else if (q.kind === 'top') { for (let k = 0; k < 9; k++) { const w = k < 6 ? .6 + k * .85 : 5.6 - (k - 5) * 1.3; b.box(0, .4 + k * .6, 0, w, .6, w, ['#c88aff', '#ffd23a', '#6ac86a'][k % 3], 'metal', 0, k * .4, 0); } b.box(0, 6.6, 0, .5, 2, .5, '#8a5a3a', 'wood'); }
          else { b.box(0, 2, 0, 4.4, 3.4, 5, '#ffd23a', 'cloth'); b.box(0, 5, 1.2, 2.8, 2.8, 2.8, '#ffd23a', 'cloth'); b.box(0, 4.7, 3, 1.6, .7, 1.2, '#ff8a2a'); for (const s of [-1, 1]) { l.box(s * .7, 5.6, 2.62, .45, .55, .08, '#201018'); b.box(s * 2.35, 2.2, -.3, .4, 2, 3, '#f8c01a', 'cloth'); } b.box(0, 3.4, -2.8, 2, 1.4, .8, '#ffd23a', 'cloth', -.5); }
        })));
        drains.forEach((q, i) => drainViews[i].position.set(q.x, floorAt(q.x, q.z, 0 + (i === 2 ? 7 : i === 3 ? 7 : i === 4 ? 14 : 0)).y, q.z));
        bumps.forEach((q, i) => bumpViews[i].position.set(q.x, floorAt(q.x, q.z, [0, 7, 14, 0][i]).y, q.z));
        for (let i = 0; i < 14; i++) dots.push(model(world, (b, l) => l.box(0, .12, 0, .55, .1, .55, '#fff2a8', 'plain', 0, .785, 0)));
        goalView = model(world, (b, l) => {                // the toy chest the marble lives in
          b.box(0, 3.5, -9, 16, 7, 8, '#c8704a', 'wood'); for (const s of [-1, 0, 1]) b.box(s * 7.4, 3.5, -9, 1, 7.4, 8.4, '#e0b040', 'metal'); b.box(0, 7.2, -9, 16.6, .5, 8.6, '#e0b040', 'metal');
          b.box(0, 11, -13.6, 16.4, 7.4, 1, '#d8805a', 'wood', -.35); l.box(0, 5, -4.95, 1.6, 2, .1, '#ffd23a'); l.box(0, 7.6, -9, 14, .5, 6, '#fff2a8');
          for (const [x_, c] of [[-5, '#5ab8e8'], [0, '#e85a8a'], [5, '#6ac86a']]) { b.box(x_, 8.4, -9, 2.6, 2.6, 2.6, c, 'cloth', .3, x_, .2); l.box(x_ - .5, 8.8, -7.6, .4, .4, .08, WHITE); l.box(x_ + .5, 8.8, -7.6, .4, .4, .08, WHITE); }
        });
        goalView.position.set(-57, 0, 24); goalView.scale.setScalar(.8);
      },
      setback() {
        S[1]++; toHoop(Math.max(0, S[6] - 2)); S[10] = hoopAt[S[6]] - 30;
        return true;
      },
      host(dt) {
        const [lx, lz] = lean(2.5, 2.5);
        const here = floorAt(S[2], S[3], high) ?? floorAt(0, 0, 0);
        high = here.y;
        // lean pushes, ramps pull downhill
        const gx = here.q.axis === 'x' ? (here.q.y1 - here.q.y0) / (here.q.x1 - here.q.x0) : 0, gz = here.q.axis === 'z' ? (here.q.y1 - here.q.y0) / (here.q.z1 - here.q.z0) : 0;
        S[4] += (lx * 15 - gx * 9) * dt; S[5] += (lz * 15 - gz * 9) * dt;
        const drag = Math.exp(-1.15 * dt); S[4] *= drag; S[5] *= drag;
        const v = Math.hypot(S[4], S[5]), top = S[1] >= EASY ? 8.6 : 10.4;
        if (v > top) { S[4] *= top / v; S[5] *= top / v; }
        for (const q of bumps) {
          const dx = S[2] - q.x, dz = S[3] - q.z, d = Math.hypot(dx, dz), min = 5.2;
          if (d < min && d > .01) { S[4] = dx / d * 6.5; S[5] = dz / d * 6.5; S[7]++; }
        }
        let fell = false;
        const nx = S[2] + S[4] * dt, nz = S[3] + S[5] * dt;
        if (fits(nx, nz, high)) { S[2] = nx; S[3] = nz; }
        else if (here.q.open && !floorAt(nx, nz, high)) fell = true;            // off the side of the ruler
        else if (fits(nx, S[3], high)) { S[2] = nx; S[5] *= -.4; }
        else if (fits(S[2], nz, high)) { S[3] = nz; S[4] *= -.4; }
        else { S[4] *= -.4; S[5] *= -.4; }
        if (drains.some((q, i) => Math.hypot(S[2] - q.x, S[3] - q.z) < (S[1] >= EASY ? 2.4 : 3.1) && Math.abs(high - drainViews[i].position.y) < 1)) fell = true;
        if (fell) { S[1]++; toHoop(Math.max(0, S[6] - 1)); S[10] = Math.min(S[10] + 8, hoopAt[S[6]] - 16); }      // a fall costs a hoop, and the cat closes in
        // the cat pads round the same way, faster if the team dawdles
        S[10] = Math.max(S[10] + (S[1] >= EASY ? 3 : head() === 1 ? 3.5 : 4.1) * dt, along() - 46);
        if (catGap() < 5 && !S[12]) { S[1]++; toHoop(Math.max(0, S[6] - 1)); S[10] = hoopAt[S[6]] - 26; }
        const w = waypoint(), h = next();
        S[8] += dt;
        if (w !== h && Math.hypot(S[2] - w.x, S[3] - w.z) < 5) S[9]++;
        if (Math.hypot(S[2] - h.x, S[3] - h.z) < tol() && Math.abs(high - h.y) < 2.5 && S[6] < N) { S[6]++; S[8] = 0; S[9] = 0; }
        if (S[6] >= N && !S[12]) S[12] = .01;
      },
      react(P) {
        if (S[6] > P[6]) { chime(440 * Math.pow(1.07, S[6]), .11); ctx.floatText(0, 3.2, 0, S[6] + ' OF ' + N, GOLD); puff(0, 1, -3, [GOLD, '#fff2a8', '#8ae8ff', '#ff8ab8'], 50, 9, 6, .22, 1.1, 6); }
        if (S[8] > 40 && P[8] <= 40) ctx.toast('That hoop seems to be getting bigger...');
        if (S[6] === 4 && P[6] === 3) { ctx.callout('THE RULER: NO EDGES!'); beep(440); }
        const near = hoopAt[S[6]] - S[10], was = hoopAt[P[6]] - P[10];
        if (near < 14 && was >= 14 && S[1] === P[1]) { ctx.callout('THE CAT IS COMING!'); ctx.say('Nib', 'Do not dawdle! If the cat reaches us we lose a hoop!', RED); tone(700, 420, .5, 'sawtooth', .12); }
        if (S[7] > P[7]) { tone(220, 660, .18, 'square', .12); ctx.shake(.35); puff(0, -3, 0, ['#ffd23a', WHITE], 20, 7, 3, .22); ctx.floatText(0, 2.8, 0, 'BOING!', '#ffd6a0'); }
        if (S[1] > P[1]) { tone(600, 80, .8, 'sine', .14); puff(0, -9, 0, ['#8ae8ff', '#1a1020'], 40, 6, 6, .3); }
      },
      view(dt, t) {
        const snap = Math.hypot(S[2] - vx, S[3] - vz) > 8;
        const ox = vx, oz = vz;
        if (snap) { vx = S[2]; vz = S[3]; }
        else { vx = damp(vx + S[4] * dt, S[2], 7, dt); vz = damp(vz + S[5] * dt, S[3], 7, dt); }
        const under = floorAt(vx, vz, vh) ?? floorAt(S[2], S[3], vh);
        if (under) vh = snap ? under.y : damp(vh, under.y, 8, dt);
        const dx = snap ? 0 : vx - ox, dz = snap ? 0 : vz - oz, d = Math.hypot(dx, dz);
        if (d > 1e-4) { spinX ??= new THREE.Vector3(); spinX.set(dz / d, 0, -dx / d); marble.rotateOnWorldAxis(spinX, d / MARB.R); }
        world.position.set(-vx, G - vh, -vz);
        const cat = onWay(S[10]);
        chaser.visible = S[0] === 1 && !S[12];
        const near = catGap(), hop = Math.abs(Math.sin(t * 8)) * .7;
        if (near < 22) { chaser.position.set(vx - (tall() ? 3 : 10), vh + hop, vz + (tall() ? 9 + near * .25 : (near - 9) * .3)); chaser.rotation.y = Math.PI - .5; chaser.rotation.x = -.6; }      // drawn up beside us
        else { chaser.position.set(cat.x, cat.y + hop, cat.z); chaser.rotation.y = cat.h + Math.PI; chaser.rotation.x = 0; }
        chaser.rotation.z = Math.sin(t * 4) * .06;
        hoopViews.forEach((h, i) => {
          const k = i + 1;
          h.g.visible = k >= S[6] - 1 && k <= S[6] + 3;
          h.idle.visible = k > S[6] + 1; h.now.visible = k === S[6] + 1; h.done.visible = k <= S[6];
          h.g.scale.setScalar(loaded() && k > S[6] ? 1.14 : 1);
        });
        bumps.forEach((q, i) => { if (q.kind === 'top') bumpViews[i].rotation.y = t * 3; });
        const w = waypoint(), ax = w.x - vx, az = w.z - vz, ad = Math.hypot(ax, az);
        pointer.visible = S[0] < 2 && S[12] === 0; pointer.rotation.y = Math.atan2(ax, az);
        dots.forEach((g, i) => {
          const u = (i + (t * 1.6) % 1) * 2.6 + 6.5;
          g.visible = loaded() && u < ad; if (g.visible) { const x = vx + ax / ad * u, z = vz + az / ad * u; g.position.set(x, floorAt(x, z, vh)?.y ?? vh, z); }
        });
        saddle.rotation.set(vz === oz ? 0 : clamp(S[5] * .003, -.02, .02), 0, clamp(-S[4] * .003, -.02, .02));
      },
      hud() { return `Hoop ${Math.min(N, S[6] + 1)} of ${N} - lean to roll${catGap() < 22 ? '  CAT ' + Math.round(catGap()) + ' behind' : ''}`; },
      target() { const w = waypoint(); return { x: w.x - S[2], y: G + 4 + (floorAt(w.x, w.z, high)?.y ?? high) - high, z: w.z - S[3] }; },
      centre: () => ({ x: 0, y: 1, z: -5 }),
      camera: () => { const v = Math.max(0, 22 - catGap()) * .45; return S[12] > 0 ? view(0, -4, -6, 30, .52, 0) : view(0, -2.4, -3.4 + v * .7, 19.5 + v, .8, .2); }
    });
    made.peek = { ROOM, HOOPS, waypoint, floorAt };
    return made;
  }
  DEFS.marble_roll = { name: 'Marble Walk', hint: 'Walk to one side of the marble to roll it up and round', items: ['loaded_die'], seconds: 110, stage: marbleStage, make: marbleMake };

  return DEFS;
}
