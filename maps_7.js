// Story maps, packet 7: the Mushroom Rave, the Red Gorge, the Moth Mint, the Mad King's Board,
// the Boneyard of Gods and Stairs to Nowhere. Each is its own ground plan built from layers.js pieces.
// Data for layers.js plus art(a). `walks`, `tour`, `walkSpots` and `walkFlags` are only for the headless walk test.
import { surfacesAt } from './layers.js';

const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const tone = (c, f) => '#' + rgb(c).map(v => Math.round(clamp(v * f, 0, 255)).toString(16).padStart(2, '0')).join('');

/* ================================ building ================================ */
// every link also records the line a goblin walks along it
function plan() {
  const pieces = [], walks = {}, dress = [];
  const add = p => { pieces.push(p); return p; };
  const P = {
    pieces, walks, dress, add,
    // furniture: you bump into it, and draw(art, x, y, z) stays inside its w x h x d footprint
    prop(x, y, z, w, h, d, draw) { add({ k: 'block', x, z, y0: y, y1: y + h, w, d, hide: true }); dress.push(a => draw(a, x, y, z, w, h, d)); },
    deck: (x, y, z, w, d, o = {}) => add({ k: 'deck', x, y, z, w, d, ...o }),
    disc: (x, y, z, r, o = {}) => add({ k: 'disc', x, y, z, r, ...o }),
    room: (x, y, z, w, d, o = {}) => add({ k: 'room', x, y, z, w, d, ...o }),
    st(name, pts, o = {}) { walks[name] = { pts }; return add({ k: 'stairs', pts, w: 3, ...o }); },
    br(name, a, b, o = {}) { walks[name] = { pts: [a, b] }; return add({ k: 'bridge', a, b, w: 3, sag: 0, ...o }); },
    pa(name, pts, o = {}) { walks[name] = { pts }; return add({ k: 'path', pts, w: 3, ...o }); },
    sp(name, o) {                                        // a spiral round (x, z)
      const s = { k: 'helix', w: 3, a0: 0, flat: .25, ...o }, total = Math.abs(s.sweep), dir = Math.sign(s.sweep), n = Math.ceil(total * s.r / 1.3);
      walks[name] = { pts: Array.from({ length: n + 1 }, (_, i) => {
        const f = total * i / n, a = s.a0 + f * dir, y = s.y0 + (s.y1 - s.y0) * clamp((f - s.flat) / Math.max(.001, total - 2 * s.flat), 0, 1);
        return [s.x + Math.sin(a) * s.r, y, s.z + Math.cos(a) * s.r];
      }) };
      return add(s);
    },
    lad(name, o) { walks[name] = { kind: 'ladder', ...o }; return add({ k: 'ladder', ...o }); },
    zip(name, a, b, o = {}) { walks[name] = { kind: 'zip', a, b }; return add({ k: 'zip', a, b, ...o }); },
    lift(name, o) { walks[name] = { kind: 'lift', ...o }; return add({ k: 'lift', mode: 'call', speed: 5, ...o }); },
    pad: (x, y, z, to, o = {}) => add({ k: 'pad', x, y, z, to, ...o }),
    // a solid thing standing on a floor: what you bump into (the art draws it)
    bump(x, y, z, w, h, d) { return add({ k: 'block', x, z, y0: y, y1: y + h, w, d, hide: true }); }
  };
  return P;
}
const site = (x, y, z, w, d) => ({ x, y, z, w, d });
// marks (story ids), terraces (old campaign steps) and the gateways, all from the sites
function finish(map, gateIn, gateOut) {
  const S = map.sites, marks = {};
  for (const [k, q] of Object.entries(S)) marks['q_' + k] = [q.x, q.y, q.z];
  marks.gate_in = gateIn.slice(0, 3); marks.gate_out = gateOut.slice(0, 3);
  map.marks = marks;
  map.portals = { in: { x: gateIn[0], y: gateIn[1], z: gateIn[2], yaw: gateIn[3] }, out: { x: gateOut[0], y: gateOut[1], z: gateOut[2], yaw: gateOut[3] } };
  map.terraces = ['a', 'b', 'c'].map((k, i) => ({ id: 't' + (i + 1), x: S[k].x, y: S[k].y, z: S[k].z, w: S[k].w, d: S[k].d }));
  map.hazard = null;
  map.arrive = { style: 'walk', name: map.arriveName ?? 'The gate', prop() {} };
  map.leave = { style: 'walk', name: 'The home gate', hint: map.homeHint, prop() {} };
  delete map.homeHint; delete map.arriveName;
  return map;
}

/* ================================= furniture ================================= */
// a stack of slices [height, width, depth, colour, kind?, turn?] from the floor up
const stacked = (...slices) => (a, x, y, z) => { let h = y; for (const [tall, w, d, c, kind = 'plain', ry = 0] of slices) { a.box(x, h + tall / 2, z, w, tall, d, c, kind, 0, ry, 0); h += tall; } };
const both = (...draws) => (a, x, y, z) => { for (const f of draws) f(a, x, y, z); };
const lamp = (up, size, c) => (a, x, y, z) => a.glow(x, y + up, z, size, size, size, c, 0, PI / 4, 0);

/* ================================== drawing ================================== */
// A drawing kit that never puts scenery inside the space over a floor (3.2 u), so art needs no collision.
function painter(map, a) {
  const floors = new Map();                            // floor heights on a half-grid of 1 u, asked once each
  const at = (i, j) => {
    const key = i * 512 + j;
    let v = floors.get(key);
    if (!v) floors.set(key, v = surfacesAt(map, i, j).map(s => s.y));
    return v;
  };
  const clear = (x, y, z, w, h, d, yaw = 0) => {
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hw = (w * c + d * s) / 2 + .2, hd = (w * s + d * c) / 2 + .2;
    const y0 = y - h / 2, y1 = y + h / 2;
    for (let i = Math.round(x - hw); i <= Math.round(x + hw); i++)
      for (let j = Math.round(z - hd); j <= Math.round(z + hd); j++)
        for (const f of at(i, j)) if (y1 > f + .14 && y0 < f + 3.2) return false;
    return true;
  };
  const K = {
    a, clear,
    box(x, y, z, w, h, d, c, kind = 'plain', ry = 0, rx = 0, rz = 0) { if (clear(x, y, z, w, h, d, ry)) a.box(x, y, z, w, h, d, c, kind, rx, ry, rz); },
    glow(x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) { if (clear(x, y, z, w, h, d, ry)) a.glow(x, y, z, w, h, d, c, rx, ry, rz); },
    // flat paint on a floor
    decal(x, y, z, w, d, c, ry = 0, lift = .03, kind = 'plain') { a.box(x, y + lift / 2 + .002, z, w, lift, d, c, kind, 0, ry, 0); },
    lit(x, y, z, w, d, c, ry = 0, lift = .03) { a.glow(x, y + lift / 2 + .002, z, w, lift, d, c, 0, ry, 0); },
    ring(n, f) { for (let i = 0; i < n; i++) f(i / n * TAU, i); },
    paintRing(x, y, z, r, c, n = 28, w = .2, lift = .03, glow = false) { for (let i = 0; i < n; i++) { const t = i / n * TAU; (glow ? K.lit : K.decal)(x + Math.sin(t) * r, y, z + Math.cos(t) * r, TAU * r / n * .86, w, c, t, lift + (i % 2) * .004); } },
    // an eight-sided drum from y0 up to y1 (two crossed boxes), in bands
    drum(x, y0, z, y1, r, cols, kind = 'plain', band = 99, glow = false) {
      for (let y = y0, i = 0; y < y1 - .01; y += band, i++) {
        const h = Math.min(band, y1 - y), c = Array.isArray(cols) ? cols[i % cols.length] : cols, put = glow ? (p, q, s, t, u, v, ry) => K.glow(p, q, s, t, u, v, c, ry) : (p, q, s, t, u, v, ry) => K.box(p, q, s, t, u, v, c, kind, ry);
        put(x, y + h / 2, z, r * 1.85, h, r * .78, 0); put(x, y + h / 2 - .003, z, r * .78, h, r * 1.85, 0); put(x, y + h / 2 - .006, z, r * 1.42, h, r * 1.42, 0); put(x, y + h / 2 - .009, z, r * 1.42, h, r * 1.42, PI / 4);
      }
    },
    // a squat round lump
    ball(x, y, z, r, c, kind = 'plain', glow = false) {
      const put = glow ? (p, q, s, t, u, v) => K.glow(p, q, s, t, u, v, c) : (p, q, s, t, u, v) => K.box(p, q, s, t, u, v, c, kind);
      put(x, y, z, r * 1.95, r * 1.15, r * 1.15); put(x, y, z, r * 1.15, r * 1.95, r * 1.15); put(x, y, z, r * 1.15, r * 1.15, r * 1.95); put(x, y, z, r * 1.6, r * 1.6, r * 1.6);
    },
    // a straight run from p to q (rope, pipe, chain, beam)
    beam(p, q, t, c, kind = 'plain', glow = false) {
      const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = Math.hypot(dx, dy, dz);
      if (l < .01) return;
      const n = Math.max(1, Math.ceil(l / 2.5));
      for (let i = 0; i < n; i++) { const u = (i + .5) / n; (glow ? a.glow : a.box)(...[p[0] + dx * u, p[1] + dy * u, p[2] + dz * u, t, t, l / n + .06].concat(glow ? [c, -Math.asin(dy / l), Math.atan2(dx, dz), 0] : [c, kind, -Math.asin(dy / l), Math.atan2(dx, dz), 0])); }
    },
    // little things along a sagging line (lantern strings, bunting, washing)
    string(p, q, n, sag, draw) { for (let i = 0; i <= n; i++) { const u = i / n; draw(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - sag * 4 * u * (1 - u), p[2] + (q[2] - p[2]) * u, i); } },
    // the rock under a floor: rings of blocks with a core, narrowing as it goes down, banded by height
    crag(x, z, w, d, top, bot, cols, kind = 'stone', o = {}) {
      const step = o.step ?? 3, taper = o.taper ?? .22, H = top - bot, round = o.round ?? false;
      for (let y = top, n = 0; y > bot + .01; y -= step, n++) {
        const k = 1 - taper * (top - y) / H, hw = w / 2 * k, hd = d / 2 * k, hh = Math.min(step, y - bot) + .06, cy = y - hh / 2 + .03, col = cols[n % cols.length];
        const per = Math.max(5, Math.round((hw + hd) * 4 / (o.grain ?? 4)));
        for (let i = 0; i < per; i++) {
          const r = hash(x + i, y, z), u = (i + (n % 2) * .5) / per * 4, side = u | 0, f = u - side - .5, t = (i + (n % 2) * .5) / per * TAU;
          const px = round ? x + Math.sin(t) * (hw - 1) : x + (side === 0 ? f * 2 * hw : side === 2 ? -f * 2 * hw : side === 1 ? hw - 1 : -hw + 1);
          const pz = round ? z + Math.cos(t) * (hd - 1) : z + (side === 1 ? f * 2 * hd : side === 3 ? -f * 2 * hd : side === 0 ? -hd + 1 : hd - 1);
          K.box(px, cy - r * .12, pz, 2.2 + r * 1.1, hh, 2.2 + hash(r, i) * 1.1, tone(col, .92 + r * .16), kind, round ? t : (r - .5) * .4);
        }
        if (hw > 2.6 && hd > 2.6) K.box(x, cy, z, hw * (round ? 1.4 : 2) - 2, hh - .1, hd * (round ? 1.4 : 2) - 2, col, kind, round ? PI / 4 : 0);
      }
    }
  };
  return K;
}

/* ================================================================================================
   7  The Mushroom Rave: six heights of giant caps round a lit floor, a mirror ball over the middle
   ================================================================================================ */
const rave = (() => {
  const P = plan();
  const cap = (x, y, z, r, skin) => P.disc(x, y, z, r, { skin, hold: 'none', thick: 1 });
  const caps = { S: [34, 4, 0, 6.2], A: [16, 0, 24, 10.4], B: [-18, 8, 24, 9.2], C: [-26, 14, -10, 9.2], T: [0, 20, -30, 6.6], D: [24, 8, -22, 8.6], X: [-29, 8, -30, 5.6] };
  for (const [id, [x, y, z, r]] of Object.entries(caps)) cap(x, y, z, r, id);
  // the root bar under the roots, and the lit floor on top of it: the middle of everything
  P.room(2, -5, 2, 11, 11, { h: 5, roofWalk: true, skin: 'root', doors: [{ side: 's', w: 3 }, { side: 'w', w: 3, h: 3 }] });
  P.pa('H-dock', [[-2.6, -5, 2], [-8, -5, -1], [-14.6, -5, -6]], { skin: 'root', w: 3, hold: 'pillar' });
  P.deck(-13.3, 14, -6, 1.8, 3.4, { skin: 'bounce', hold: 'none' });
  const gill = { skin: 'gill', sag: .12, style: 'planks' };
  P.st('S-A', [[32.4, 4, 6], [33.5, 2, 14], [23.5, 0, 17.5]], { skin: 'stump', under: 'open' });
  P.br('S-D', [32, 4, -5], [27.6, 8, -14.8], { ...gill, sag: .15 });
  P.st('A-B', [[8.8, 0, 29.6], [7, 0, 29], [-8, 8, 21.6], [-10, 8, 20.8]], { skin: 'gill', look: 'planks' });
  P.st('B-C', [[-20, 8, 15.4], [-29, 11, 8], [-25, 14, -1.4]], { skin: 'lace', under: 'open' });
  P.st('C-T', [[-18, 14, -14.5], [-8, 17, -16.5], [-3.7, 20, -25.1]], { skin: 'gill', look: 'planks' });
  P.st('D-T', [[15.6, 8, -22], [12.6, 8, -23], [18, 12, -36], [10, 16, -43], [0, 20, -42], [0, 20, -36]], { skin: 'lace', under: 'open', w: 2.8 });
  P.st('A-H', [[7, 0, 18.8], [-2, -5, 13.5], [2, -5, 9], [2, -5, 7.4]], { skin: 'root', under: 'open' });
  P.br('A-hub', [14, 0, 14.4], [7.3, 0, 5], gill);
  P.zip('T-helix', [-5.4, 20, -32.4], [-9.2, 18, -34]);                  // one way: it cannot be climbed back
  P.sp('T-X', { x: -15.2, z: -34, r: 6, y0: 18, y1: 8, a0: PI / 2, sweep: -3 * PI, skin: 'lace', look: 'stairs' });
  P.br('helix-X', [-21.2, 8, -34], [-24.4, 8, -31.6], { skin: 'lace' });
  P.deck(-29.4, 8, -22, 4.4, 6, { skin: 'root', hold: 'none' });
  P.lad('C-X', { x: -28.55, z: -18.75, y0: 8, y1: 14, yaw: Math.atan2(-.27, -.96), style: 'vine' });
  // the beat caps and the throws
  P.disc(-1.4, .06, -.4, 1.5, { skin: 'bounce', bounce: { vy: 17, every: 2 }, thick: .4 });
  P.disc(-3.8, 6.6, -3.6, 2.2, { skin: 'root', open: true, hold: 'none', thick: .6 });       // behind the mirror ball
  P.disc(23.5, .06, 29.5, 1.5, { skin: 'bounce', bounce: { vy: 17, every: 2, phase: 1 }, thick: .4 });
  P.disc(27.4, 7, 33, 2.4, { skin: 'pink2', open: true, hold: 'none' });
  P.pad(-11.4, 8, 29, [9.6, 0, 28.6], { kind: 'spring' });
  P.pad(-23.2, 14, -2.6, [-20.6, 8, 19.6], { kind: 'spring' });
  P.pad(22.4, 8, -15.4, [19, 0, 17], { kind: 'spring' });
  P.pad(30, 8, -20.6, [33.5, 4, 2], { kind: 'spring', shortcut: true });
  P.zip('T-D', [3.6, 20, -29], [19.2, 8, -22], { shortcut: true });
  P.lift('H-C', { x: -15.9, y: -5, z: -6, w: 3.4, d: 3.4, to: [0, 19, 0], shortcut: true, skin: 'bounce' });

  // rim furniture: speaker towers, stools and a bass throne round every cap, outside the dancing middle
  const tower = (x, y, z, c, h = 2.6) => P.prop(x, y, z, 1.3, h, 1.3, (a, x, y, z) => {
    stacked([h * .52, 1.3, 1.3, '#1c1230', 'wood'], [h * .4, 1.1, 1.1, '#2a1c44', 'wood'], [h * .08, 1.3, 1.3, c, 'metal'])(a, x, y, z);
    for (const [u, k] of [[.27, .72], [.72, .5]]) for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const r = u < .5 ? .66 : .56; a.box(x + dx * r, y + h * u, z + dz * r, dx ? .05 : k, k, dz ? .05 : k, '#5a4a7a', 'metal'); a.glow(x + dx * (r + .03), y + h * u, z + dz * (r + .03), dx ? .04 : k * .36, k * .36, dz ? .04 : k * .36, c); }
  });
  const stool = (x, y, z, c, s = 1) => P.prop(x, y, z, .9 * s, 1.1 * s, .9 * s, both(stacked([.5 * s, .34 * s, .34 * s, '#f4e4d4'], [.3 * s, .9 * s, .9 * s, c, 'cloth'], [.2 * s, .6 * s, .6 * s, tone(c, 1.2), 'cloth', PI / 4]), lamp(1.04 * s, .14 * s, '#ffffff')));
  tower(25.5, 0, 23.4, '#3affea'); tower(16, 0, 33.5, '#ff3aa8', 3); tower(6.3, 0, 22.4, '#ffe83a');
  stool(12, 0, 32.8, '#e83aa8'); stool(20, 0, 32.8, '#3a9ae8'); stool(24.6, 0, 27.6, '#f0a828', 1.2);
  tower(-26.1, 8, 21, '#ff3aa8', 2.2); tower(-26.4, 8, 24, '#3affea', 3.2); tower(-26, 8, 27, '#ffe83a', 2.2);
  stool(-20, 8, 32, '#ffd27a', 1.2); stool(-16.6, 8, 32.2, '#3affea'); stool(-25, 8, 30, '#8a5aff', 1.4);
  for (const [x, z, k] of [[-34, -12.4, 1.7], [-34.2, -9.6, 1.1], [-33.6, -7.4, 1.4], [-31.6, -16.6, 1.3], [-21, -16.9, 1.2]]) stool(x, 14, z, '#d8ff7a', k);
  tower(5.6, 20, -31.2, '#ffd27a', 3); stool(4.8, 20, -26.2, '#ffffff'); stool(-4.8, 20, -28.4, '#ffe83a');
  // the silent disco under the roots: a long counter, two amps and three lit plinths to pose on
  P.prop(6.3, -5, 1.4, .9, 1.15, 4.8, (a, x, y, z) => { a.box(x, y + .55, z, .9, 1.1, 4.8, '#6a3c4a', 'wood'); for (let i = 0; i < 5; i++) a.glow(x - .46, y + .7, z - 1.8 + i * .9, .04, .34, .5, ['#ff3aa8', '#3affea', '#ffe83a', '#8a5aff'][i % 4]); });
  tower(-2.4, -5, -2.3, '#ff3aa8', 2.4); tower(6.2, -5, -2.3, '#3affea', 2.4);

  const sites = {
    a: site(16, 0, 24, 14, 14), b: site(-18, 8, 24, 14, 12), c: site(-26, 14, -10, 14, 12), top: site(0, 20, -30, 8, 8),
    lm: site(0, 20, -27, 3, 3), hide: site(2, -5, 2, 7, 7), npc: site(31.6, 4, 2.6, 2, 2), s0: site(8, 0, 29.3, 1, 1), s1: site(-9.6, 8, 21, 1, 1)
  };
  const map = {
    id: 'rave', name: 'The Mushroom Rave', line: 'Somebody bit out the bass. Climb the caps and find it.', cast: 'rave', arriveName: 'The ring of thumping caps', homeHint: 'Step into the thumping ring',
    theme: { sky: ['#0a0322', '#62207e'], fog: [48, 150], sun: '#e8d0ff', light: [.86, .76, 1], air: ['#ff5ad8', '#5affea', '#ffe86a'], abyss: { type: 'dark', colors: ['#14062e', '#2a0c4a', '#ff5ad8'] } },
    floorY: -16,
    palette: { top: '#7a50b0', side: '#4a2a78', under: '#2a1650', trim: '#ffb0f0', pattern: 'soft' },
    skins: {
      S: { top: '#c89a6a', side: '#7a5236', under: '#4a3020', trim: '#ffe0b0', pattern: 'wood' },
      A: { top: '#241c48', side: '#1d8a9a', under: '#10505e', trim: '#8affea', pattern: 'stone' },
      B: { top: '#e83aa8', side: '#a8207a', under: '#5a1050', trim: '#ffd0f0', pattern: 'cloth' },
      C: { top: '#6ac84a', side: '#2e8a4a', under: '#155030', trim: '#e0ff9a', pattern: 'leaf' },
      T: { top: '#e8402e', side: '#a81c28', under: '#601020', trim: '#fff0d8', pattern: 'cloth' },
      D: { top: '#f0a828', side: '#b86a14', under: '#6a3608', trim: '#fff0a0', pattern: 'sand' },
      X: { top: '#a890f0', side: '#6a52b8', under: '#382668', trim: '#f0e8ff', pattern: 'soft' },
      root: { top: '#6a4a5a', side: '#4a2c3c', under: '#2a1824', trim: '#c890a8', pattern: 'wood', wall: '#543448' },
      stump: { top: '#b8865a', side: '#6e4830', under: '#44281c', trim: '#ffd8a0', pattern: 'wood' },
      gill: { top: '#f0dcc8', side: '#c890b0', under: '#8a5080', trim: '#8affea', pattern: 'wood' },
      lace: { top: '#e0c8f0', side: '#9a78c0', under: '#5a3c80', trim: '#ffb0e8', pattern: 'soft' },
      bounce: { top: '#ff3a7a', side: '#c01c5a', under: '#700c38', trim: '#ffe83a', pattern: 'cloth' },
      pink2: { top: '#ff8ad0', side: '#c84a9a', under: '#7a2060', trim: '#fff0fa', pattern: 'cloth' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [7, 0, 25], 'A-B', '@b', [-19, 8, 16.5], 'B-C', '@c', [-20, 14, -15], 'C-T', '@top', 'T-helix', 'T-X', 'helix-X', '@X'],
    start: [34, 4, 0], exit: [-29, 8, -30],
    checkpoints: [[34, 4, 0], [16, 0, 24], [-18, 8, 24], [-26, 14, -10], [0, 20, -30], [24, 8, -22], [2, 0, 2], [-29, 8, -30]],
    sites, graph: 'a > b|c > top',
    gates: [ { id: 'g1', x: -6, y: 18.5, z: -20.6, w: 3, yaw: Math.atan2(4, -8.1), needs: ['b', 'c'], any: true }, { id: 'g2', x: 15.2, y: 9.7, z: -29.3, w: 2.8, yaw: Math.atan2(5.4, -13), needs: ['b', 'c'], any: true }],
    zones: [{ x: 2, y: -5, z: 2, r: 6, yaw: 0, pitch: .9, dist: 6.2 }, { x: 34, y: 4, z: 0, r: 5, yaw: PI / 2 * .55, pitch: .5, dist: 9.5 }, { x: 2, y: 0, z: 2, r: 6, yaw: null, pitch: .48, dist: 9.6 }, { x: 0, y: 20, z: -30, r: 5, yaw: 0, pitch: .62, dist: 9 }],
    secrets: [[-3.8, 6.6, -3.6], [27.4, 7, 33], [4.6, -5, -.6]],
    chests: [[28.6, 7, 34], [-4.8, 6.6, -4.6], [29, 8, -26.5], [-1, -5, -1.2]],
    props: ['speaker stack', 'glow stick', 'spore balloon', 'snail bouncer rope', 'puffball seat', 'mirror ball'],
    mechanic: { id: 'beat_bounce', family: 'timed launch' },
    find: { id: 'silent_disco', name: 'The Silent Disco', at: [2, -5, 0], r: 2.4, v: 'POSE', p: { poses: ['dance', 'laugh', 'wave'] } }
  };
  finish(map, [39, 4, 0, -PI / 2], [-33, 8, -30, PI / 2]);
  map.art = art => {
    const K = painter(map, art), R = art.R;
    const cream = '#f4e4d4', stemD = '#b89ab8';
    // every cap: a skirt of gills, a fat rim of lumps and a stem going down into the dark
    const stalk = (x, y, z, r, col, spot, stem = true) => {
      const n = Math.round(r * 3.4);
      for (let i = 0; i < n; i++) {
        const t = i / n * TAU, s = Math.sin(t), c = Math.cos(t);
        K.box(x + s * (r + .42), y - .75, z + c * (r + .42), TAU * (r + .42) / n + .12, 1.15, 1, tone(col, i % 2 ? .95 : 1.08), 'cloth', t);
        K.box(x + s * (r + .12), y - 1.55, z + c * (r + .12), TAU * r / n + .1, .7, .8, tone(col, .7), 'cloth', t);
        if (i % 2 === 0) K.glow(x + s * (r + .97), y - .42, z + c * (r + .97), .28, .18, .1, i % 4 ? spot : '#ffffff', t);
        K.box(x + s * r * .66, y - 1.65, z + c * r * .66, .16, .9, r * .62, cream, 'plain', t);
      }
      K.drum(x, y - 2.5, z, y - 1.05, r * .72, tone(col, .55), 'cloth');
      if (!stem) return;
      K.drum(x, -20, z, y - 2.45, r * .24 + .5, [cream, tone(cream, .9), stemD], 'plain', 3);
      K.drum(x, y - 4.6, z, y - 3.9, r * .5 + .5, '#d8b8d8', 'plain');          // the frill
      K.drum(x, -16, z, -13.5, r * .42 + .6, stemD);
    };
    const spots = (x, y, z, r, col, keep = 6.2) => {                           // pale freckles on a cap, away from its middle
      for (let i = 0; i < r * 2.6; i++) { const t = i * 2.4 + r, d = r * (.55 + hash(i, r) * .36), w = .5 + hash(r, i) * 1; if (d < keep * .55) continue; K.decal(x + Math.sin(t) * d, y, z + Math.cos(t) * d, w, w, col, 0, .02); K.decal(x + Math.sin(t) * d, y, z + Math.cos(t) * d, w, w, col, PI / 4, .026); }
    };
    const hue = { S: ['#8a5a3a', '#ffd27a'], A: ['#1a98a8', '#8affea'], B: ['#c02a92', '#ffb0e8'], C: ['#3a9a48', '#d8ff7a'], T: ['#c8242c', '#ffd27a'], D: ['#d88018', '#ffe86a'], X: ['#7a5ac8', '#c8b0ff'] };
    for (const [id, [x, y, z, r]] of Object.entries(caps)) { stalk(x, y, z, r, hue[id][0], hue[id][1], true); if (id !== 'A') spots(x, y, z, r, id === 'T' ? '#fff0e0' : tone(hue[id][0], 1.45), id === 'C' || id === 'B' ? 9 : 4); }
    stalk(27.4, 7, 33, 2.4, '#c84a9a', '#fff0fa'); stalk(-3.8, 6.6, -3.6, 2.2, '#8a3a6a', '#8affea', false);
    // the dance floor: lit squares, and rings that pull toward the hole where the bass went
    const beat = ['#ff3aa8', '#3affea', '#ffe83a', '#8a5aff'];
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (Math.hypot(i, j) < 4.9) {
      const x = 16 + i * 1.9, z = 24 + j * 1.9;
      if ((i + j + 20) % 2) K.lit(x, 0, z, 1.66, 1.66, tone(beat[(i * 3 + j * 5 + 40) % 4], .62), 0, .016); else K.decal(x, 0, z, 1.66, 1.66, '#3a2c6a', 0, .016);
    }
    K.paintRing(16, 0, 24, 9.6, '#8affea', 44, .24, .05, true);
    // the lit floor over the root bar, under the mirror ball
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = 2 + i * 2, z = 2 + j * 2; if (Math.hypot(x + 1.4, z + .4) < 1.9) continue; K.lit(x, 0, z, 1.8, 1.8, (i + j + 10) % 2 ? tone(beat[(i + 2 * j + 12) % 4], .8) : '#4a2c78', 0, .018); }
    // the speaker cap is one great cone: rings and spokes across the floor
    for (const [r, c, w] of [[6.6, '#ffd0f0', .3], [4.6, '#8a1060', .7], [2.6, '#ffd0f0', .26], [1, '#3affea', .5]]) K.paintRing(-18, 8, 24, r, c, Math.round(r * 7), w, .03 + r * .001);
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; K.decal(-18 + Math.sin(t) * 5.6, 8, 24 + Math.cos(t) * 5.6, .26, 1.7, '#ffd0f0', t, .05); }
    // beat caps: rings that show where the throw is
    for (const [x, y, z] of [[-1.4, 0, -.4], [23.5, 0, 29.5]]) { K.paintRing(x, y, z, 1.15, '#ffe83a', 14, .2, .12, true); K.paintRing(x, y, z, .55, '#ffffff', 10, .18, .15, true); }
    // THE LANDMARK: a great stalk bends out from the king cap and dangles a mirror ball over the lit floor
    const bend = [[0, 16, -36.5], [0, 24, -40.5], [.5, 32, -36], [1, 36.5, -26], [1.6, 36.5, -14], [2, 33, -4], [2, 28, 1.5]];
    for (let i = 0; i + 1 < bend.length; i++) { const t = 2.6 - i * .32; K.beam(bend[i], bend[i + 1], t, i % 2 ? cream : '#e8ccd8'); K.ball(...bend[i + 1], t * .62, '#d8b8d8'); }
    stalk(1.2, 39, -22, 5.5, '#c8242c', '#ffd27a', false); K.drum(1.2, 39, -22, 40.2, 4.6, '#e8402e', 'cloth'); K.drum(1.2, 40.2, -22, 41, 2.8, '#e8402e', 'cloth');
    art.box(2, 20.4, 1.6, .18, 14.8, .18, '#2a1c40', 'metal');
    const ball = art.group(2, 9.5, 1.6, (b, l) => {
      for (let lat = -3; lat <= 3; lat++) {
        const r = 3.3 * Math.cos(lat * .43), y = 3.3 * Math.sin(lat * .43), n = Math.max(6, Math.round(r * 5));
        for (let i = 0; i < n; i++) { const t = i / n * TAU + lat * .3, c = ['#e8f4ff', '#a8b8e8', '#c8d8ff', '#8a98d0'][(i + lat + 8) % 4]; (hash(i, lat) > .8 ? l : b).box(Math.sin(t) * r, y, Math.cos(t) * r, TAU * r / n * .92, 1.34, .3, hash(i, lat) > .8 ? '#ffffff' : c, 'metal', 0, t, 0); }
      }
      b.box(0, 3.6, 0, 1, .6, 1, '#c8a85a', 'metal');
    });
    const beams = art.group(2, 9.5, 1.6, (b, l) => { for (let i = 0; i < 8; i++) { const t = i / 8 * TAU, down = .55 + (i % 3) * .2; for (let d = 4.4; d < 9.4; d += 1.2) l.box(Math.sin(t) * d * Math.cos(down), -d * Math.sin(down), Math.cos(t) * d * Math.cos(down), .12, .12, .7, beat[i % 4], 'plain', down, t, 0); } });
    const dots = art.group(2, .06, 2, (b, l) => { for (let i = 0; i < 14; i++) { const t = i * 2.4, d = 1.2 + (i % 5) * .9; l.box(Math.sin(t) * d, i * .001, Math.cos(t) * d, .42, .02, .42, '#ffffff', 'plain', 0, t, 0); } });
    art.anim((dt, t) => { ball.rotation.y = t * .5; beams.rotation.y = -t * .35; dots.rotation.y = t * .5; const s = 1 + Math.max(0, Math.sin(t * PI)) * .03; ball.scale.setScalar(s); });
    art.sparkle(2, 9, 2, 4, ['#ffffff', '#8affea', '#ffb0e8'], 9, -.8);
    // speaker stacks on their own little caps, thumping
    const speaker = (x, y, z, face, col) => {
      stalk(x, y, z, 1.6, col, '#ffffff');
      const g = art.group(x, y, z, (b, l) => {
        for (const [h, w] of [[1.1, 2.3], [3.05, 1.9]]) {
          b.box(0, h, 0, w, 1.9, 1.2, '#1c1230', 'wood', 0, face, 0);
          for (const [dy, s] of [[-.35, .8], [.45, .46]]) { const fx = Math.sin(face) * .62, fz = Math.cos(face) * .62; b.box(fx, h + dy, fz, s, s, .08, '#5a4a7a', 'metal', 0, face, 0); l.box(fx * 1.08, h + dy, fz * 1.08, s * .4, s * .4, .06, col, 'plain', 0, face, .785); }
        }
      });
      art.anim((dt, t) => { const k = Math.max(0, 1 - (t % 1) * 4); g.scale.set(1 + k * .07, 1 + k * .03, 1 + k * .07); });
    };
    speaker(-27.6, 8, 29.4, 2.1, '#ff3aa8'); speaker(-10.2, 8, 34, -2.8, '#3affea'); speaker(34.4, 8, -29, -.9, '#ffe83a');
    // the DJ booth on the orange cap
    K.box(30.5, 9, -24, 1.3, 2, 5, '#2a1844', 'wood'); K.glow(29.82, 9.2, -24, .08, .5, 4.2, '#3affea');
    for (const dz of [-1.5, 1.5]) { K.drum(30.5, 10, -24 + dz, 10.14, .7, '#14101c', 'metal'); K.glow(30.5, 10.17, -24 + dz, .24, .05, .24, '#ff3aa8'); }
    // glow sticks, puffball seats, spore balloons and the snail who holds the bouncer rope
    for (let i = 0; i < 70; i++) {
      const [x, y, z, r] = Object.values(caps)[i % 7], t = i * 2.39, d = r - .45, c = beat[i % 4];
      K.glow(x + Math.sin(t) * d, y + .045, z + Math.cos(t) * d, .09, .09, .62, c, t * 3);
    }
    for (const id of ['B', 'C', 'D', 'X']) {                                   // ankle-high sprouts round the rims
      const [x, y, z, r] = caps[id];
      for (let i = 0; i < r * 2; i++) { const t = i * TAU / (r * 2) + .2, d = r - .55 - hash(i, r) * .5, h = .16 + hash(r, i) * .34, c = beat[(i + id.charCodeAt(0)) % 4], px = x + Math.sin(t) * d, pz = z + Math.cos(t) * d; art.box(px, y + h / 2, pz, .09, h, .09, cream); art.box(px, y + h, pz, h * .9, h * .4, h * .9, c, 'cloth', 0, t); }
    }
    K.paintRing(-26, 14, -10, 6.8, '#d8ff7a', 30, .22, .03); K.paintRing(-26, 14, -10, 3.2, '#d8ff7a', 16, .2, .034);
    for (const [n, list] of [[0, [[25, 11, 14, '#ff3aa8'], [-36, 22, 4, '#ffe83a'], [38, 16, -12, '#3affea']]], [1, [[-8, 16, 36, '#3affea'], [14, 24, -40, '#8a5aff'], [-13, 27, -44, '#ff3aa8']]]]) {
      const g = art.group(0, 0, 0, (b, l) => { for (const [x, y, z, c] of list) { for (const [w, h] of [[1.6, 2.4], [2.4, 1.6]]) l.box(x, y, z, w, h, w, c); b.box(x, y - 3, z, .08, 3.6, .08, cream); b.box(x, y - 5, z, .5, .5, .5, '#c890b0'); } });
      art.anim((dt, t) => { g.position.y = Math.sin(t * .7 + n * 3) * 1.1; });
    }
    {                                                                            // the snail at the door
      const x = 38.4, y = 4, z = 6.2;
      stalk(x, y, z + .6, 1.8, '#8a5a3a', '#ffd27a');
      K.box(x, y + .35, z, .8, .7, 2.6, '#c8e86a', 'soft'); K.ball(x, y + 1.3, z + .5, .9, '#c84a9a', 'cloth'); K.ball(x, y + 1.3, z + .5, .45, '#ffb0e8');
      for (const e of [-.22, .22]) { K.box(x + e, y + 1.05, z - 1.2, .1, .8, .1, '#c8e86a'); K.glow(x + e, y + 1.5, z - 1.22, .2, .2, .2, '#ffffff'); }
      K.string([38.4, 5.6, 5], [39.2, 5.6, -3.2], 14, .7, (px, py, pz) => K.box(px, py, pz, .18, .18, .62, '#ffd27a', 'cloth'));
    }
    // the gate ring of thumping caps at each end
    const ringGate = (x, y, z, yaw) => {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const halves = [0, 1].map(odd => art.group(x, y, z, (b, l) => {
        for (let i = odd; i <= 8; i += 2) {
          const t = -PI / 2 + i / 8 * PI, u = Math.sin(t) * 3.9, h = 2.2 + Math.cos(t) * 4.8, px = c * u, pz = -s * u;
          b.box(px, h - .35, pz, .45, .7, .45, cream); b.box(px, h + .12, pz, 1.25, .42, 1.25, hue[['B', 'D', 'A', 'C'][i % 4]][0], 'cloth'); b.box(px, h + .12, pz, 1.2, .4, 1.2, hue[['B', 'D', 'A', 'C'][i % 4]][0], 'cloth', 0, PI / 4); l.box(px, h + .36, pz, .66, .16, .66, beat[i % 4]);
        }
      }));
      for (const e of [-3.9, 3.9]) K.drum(x + c * e, y, z - s * e, y + 2.2, .36, cream);
      art.anim((dt, t) => halves.forEach((g, i) => { g.position.y = y + Math.max(0, Math.sin(t * TAU + i * PI)) * .25; }));
    };
    ringGate(39, 4, 0, -PI / 2); ringGate(-33, 8, -30, PI / 2);
    for (const f of P.dress) f(art);
    // root bar: lanterns, a lit floor and the three silent dancers on the north wall
    for (let i = 0; i < 3; i++) { const x = -.6 + i * 2.2, c = ['#ff3aa8', '#3affea', '#ffe83a'][i]; K.paintRing(x, -5, -1.4, .72, c, 12, .18, .02, true); K.paintRing(x, -5, -1.4, .36, c, 8, .14, .026, true); }
    for (let i = -2; i <= 2; i++) for (let j = 0; j <= 2; j++) if ((i + j + 9) % 2) K.lit(2 + i * 1.7, -5, 2 + j * 1.7, 1.5, 1.5, tone(['#ff3aa8', '#3affea', '#ffe83a', '#8a5aff'][(i + j + 8) % 4], .46), 0, .014);
    for (const [x, z, c] of [[-1.6, 3.6, '#ff3aa8'], [1.6, 1, '#3affea'], [4.4, 4.4, '#ffe83a'], [5, 0, '#8a5aff']]) { art.box(x, -.9, z, .06, .9, .06, '#c890a8'); art.glow(x, -1.55, z, .42, .5, .42, c, 0, .785, 0); }

    for (const [x, z] of [[-3.2, -3.2], [7.2, -3.2], [7.2, 7.2], [-3.2, 7.2]]) K.beam([x, -.4, z], [x * 1.5 - 1, -18, z * 1.5 - 1], 1.1, '#4a2c3c', 'bark');
    for (const [i, x] of [[0, -.6], [1, 1.6], [2, 3.8]]) {          // thin paint on the inner wall
      const z = -2.86, c = ['#ff3aa8', '#3affea', '#ffe83a'][i], g = (px, py, w, h, rz = 0) => art.glow(px, py, z, w, h, .05, c, 0, 0, rz);
      g(x, -1.9, .56, .56); g(x, -2.85, .3, 1.15); g(x - .24, -3.75, .2, .85, -.3); g(x + .24, -3.75, .2, .85, .3);
      g(x - .48, -2.5 - (i === 2 ? .45 : 0), .7, .2, i ? -.7 : .7); g(x + .48, -2.5 - (i === 0 ? .45 : 0), .7, .2, i === 1 ? .7 : -.7);
    }
    // a forest of little glowing caps far below, and tall dim ones around the edge
    for (let i = 0; i < 56; i++) {
      const x = (hash(i, 1) - .5) * 108, z = (hash(i, 2) - .5) * 108, h = 1 + hash(i, 3) * 4, r = .7 + hash(i, 4) * 1.8, c = beat[i % 4];
      art.far(x, -16 + h / 2, z, r * .4, h, r * .4, '#8a6a9a'); for (const a of [0, PI / 4]) { art.far(x, -16 + h + a * .01, z, r * 1.85, r * .6, r * 1.85, tone(c, .42), 'plain', 0, a); art.far(x, -16 + h + r * .42 + a * .01, z, r * 1.1, r * .34, r * 1.1, tone(c, .6), 'plain', 0, a); }
    }
    for (let i = 0; i < 13; i++) {
      const t = i / 13 * TAU + .2, d = 53 + hash(i, 7) * 6, x = Math.sin(t) * d, z = Math.cos(t) * d, h = -2 + hash(i, 8) * 26, r = 4 + hash(i, 9) * 4;
      const col = [hue.B, hue.X, hue.A, hue.D][i % 4][0];
      art.far(x, (h - 16) / 2, z, 1.6, h + 16, 1.6, '#4a3068');
      for (const a of [0, PI / 8, PI / 4, -PI / 8]) { art.far(x, h + a * .02, z, r * 1.75, 1.3, r * 1.75, tone(col, .42), 'cloth', 0, a); art.far(x, h + 1.2 + a * .02, z, r * 1.3, 1.2, r * 1.3, tone(col, .52), 'cloth', 0, a); art.far(x, h + 2.2 + a * .02, z, r * .7, .9, r * .7, tone(col, .62), 'cloth', 0, a); }
      art.glow(x, h - .8, z, r * 1.2, .16, r * 1.2, beat[i % 4]);
    }
    for (const [x, y, z, r] of Object.values(caps)) art.sparkle(x, y + 1, z, r, ['#ffb0e8', '#8affea'], .7, .4);
  };
  return map;
})();

/* ================================================================================================
   17  The Red Gorge: two cliffs, a mesa between, slung bridges at three heights and the log gate
   ================================================================================================ */
const gorge = (() => {
  const P = plan();
  const rock = (x, y, z, w, d, skin = 'ledge', o = {}) => P.deck(x, y, z, w, d, { skin, hold: 'none', thick: .8, ...o });
  rock(-34, 12, 30, 10, 10, 'rim');                                            // S  rim trail
  rock(-32, 4, -2, 18, 18);                                                    // A  raider shelf
  rock(31.5, 4, 6, 17, 18);                                                    // B  east shelf
  rock(0, 16, -8, 18, 14, 'high');                                             // C  mesa
  rock(2, 26, -34, 10, 10, 'wharf');                                           // T  gate winch
  rock(26, 12, 34, 12, 10, 'rim');                                             // K  hawk perch
  rock(-30, 14, -34, 12, 10, 'wharf');                                         // X  downstream dock
  P.room(0, -4, 22, 10, 9, { skin: 'wreck', walls: 'ns', roof: 'cave', h: 4, doors: [{ side: 'n', w: 2.6, h: 2.4, at: -2 }] });   // H  under the arch
  // S-K: the high tier, three slings between two rock stacks
  const sway = (amp, period, phase = 0) => ({ skin: 'plank', style: 'rope', sag: .35, sway: { amp, period, phase } });
  rock(-11, 12, 38, 5, 5, 'rim'); rock(8, 12, 34, 5, 5, 'rim');
  P.br('S-K1', [-29.4, 12, 31.5], [-12.6, 12, 38], sway(.7, 7));
  P.br('S-K2', [-9.4, 12, 38], [6.4, 12, 34], sway(.8, 6, 2));
  P.br('S-K3', [10, 12, 34], [20.6, 12, 34], sway(.6, 5, 1));
  // A-B: the low tier, round the foot of the mesa
  rock(-8, 4, 2, 5, 4, 'wharf'); rock(9, 4, -3, 5, 4, 'wharf');
  P.br('A-B1', [-23.4, 4, -5.6], [-9.8, 4, 1.4], sway(.7, 8, 3));
  P.br('A-B2', [-6, 4, 2], [7, 4, -2.4], sway(.5, 6, 1));
  P.br('A-B3', [11, 4, -2.4], [23.4, 4, 6], sway(.7, 7, 4));
  const wood = { skin: 'wharf', under: 'open' }, cut = { skin: 'ledge', under: 'open' };
  P.st('S-A', [[-34, 12, 25.4], [-38.5, 8, 16], [-31, 4, 6.6]], { ...cut, rail: 'left' });
  P.st('K-B', [[23, 12, 31], [26, 12, 29], [35, 8, 23], [33, 4, 14.6]], wood);
  P.st('A-C', [[-26, 4, -10.6], [-26, 8, -22], [-15, 11.6, -24], [-12, 16, -11], [-8.6, 16, -10]], wood);
  P.st('B-C', [[30, 4, -2.6], [28, 8, -18], [18, 12, -8], [8.6, 16, -8]], wood);
  P.st('C-T', [[-2, 16, -14.6], [-2, 19, -24], [10, 22.5, -24], [10, 26, -34], [6.6, 26, -34]], { ...wood, w: 3 });
  P.br('B-T1', [26, 4, -2.6], [22, 4, -22.4], sway(.4, 7));
  // the winch crag: a long flight, a lookout ledge, a rope ladder, a second ledge and the last flight
  P.st('B-T', [[22, 4, -22.6], [36, 11, -22.6], [36, 11, -28]], wood);
  rock(36, 11, -29.5, 8, 6, 'ledge');
  P.lad('B-Tl', { x: 34, z: -32.8, y0: 11, y1: 19, yaw: 0, style: 'rope' });
  rock(34, 19, -36, 8, 6, 'high');
  P.st('B-T3', [[30.6, 19, -37.2], [18, 26, -37.6]], wood);
  P.br('B-T2', [18, 26, -37.6], [6.6, 26, -38], { ...sway(.35, 6, 2), sag: .25 });
  P.st('T-X', [[-2.6, 26, -36], [-14, 22, -36], [-17, 18, -24], [-28, 14, -22], [-28, 14, -29.4]], wood);
  P.st('A-X', [[-34, 4, -10.6], [-41, 9, -19], [-36, 14, -28], [-33, 14, -29.4]], cut);
  P.st('A-H', [[-26, 4, 6.6], [-18, 0, 18], [-4.6, -4, 22]], wood);
  P.st('H-B', [[4.6, -4, 22], [18, 4, 13], [23.4, 4, 13]], wood);
  P.zip('C-S', [-7, 16, -2.6], [-31, 12, 27], { shortcut: true });
  P.zip('T-K', [3.6, 26, -30.6], [22, 12, 31.6], { shortcut: true });
  // the three finds: behind the log gate, the nest a sling-width off the low tier, and past the dock
  P.deck(0, 20, -42, 6, 4.8, { skin: 'wharf', hold: 'none' });
  P.lad('T-behind', { x: 0, z: -39.2, y0: 20, y1: 26, yaw: PI, style: 'rope' });
  rock(13.5, 4, -12, 4.4, 4.4, 'high', { open: true });
  P.br('nest', [10, 4, -4.6], [12.8, 4, -10.4], sway(.9, 4, 1));
  rock(-42, 14, -34, 4.4, 5, 'ledge');
  P.br('X-ledge', [-35.6, 14, -34], [-40.2, 14, -34], { skin: 'plank', style: 'rope', sag: 0 });

  // furniture on the shelves: raider tents, fish racks, totems, braziers and the wreck's cargo
  const tentP = (x, z, c) => P.prop(x, 4, z, 2.8, 2.6, 3, (a, x, y, z) => {
    for (const e of [-1, 1]) a.box(x + e * .62, y + 1.2, z, .18, 2.7, 3, c, 'cloth', 0, 0, e * .5);
    a.box(x, y + 2.5, z, .18, .18, 3.1, '#5a3a22', 'wood'); a.box(x, y + .06, z, 2.6, .12, 2.8, '#c8a060', 'cloth'); a.glow(x + .9, y + .35, z + 1.2, .3, .5, .2, '#ffb347');
  });
  const rackP = (x, y, z) => P.prop(x, y, z, .7, 2.4, 3.4, (a, x, y, z) => {
    for (const e of [-1.55, 1.55]) a.box(x, y + 1.2, z + e, .22, 2.4, .22, '#74492e', 'wood'); a.box(x, y + 2.25, z, .16, .16, 3.4, '#a87850', 'wood');
    for (let i = 0; i < 6; i++) { a.box(x, y + 1.7, z - 1.25 + i * .5, .12, .85, .32, i % 2 ? '#8ac0c8' : '#e0e8e0', 'scale'); a.box(x, y + 1.18, z - 1.25 + i * .5, .1, .24, .48, '#8ac0c8', 'scale'); }
  });
  const totemP = (x, y, z) => P.prop(x, y, z, .9, 3.4, .9, (a, x, y, z) => {
    a.box(x, y + 1.6, z, .34, 3.2, .34, '#5a3a22', 'bark'); for (let i = 0; i < 3; i++) a.box(x, y + 1.1 + i * .6, z, 1.3 - i * .22, .14, .2, '#e8ddc4', 'bone');
    a.box(x, y + 3.05, z, .8, .66, .6, '#e8ddc4', 'bone'); for (const e of [-.19, .19]) a.glow(x + e, y + 3.12, z + .31, .18, .18, .06, '#3affd8'); a.box(x, y + 3.5, z, .18, .5, .7, '#c8303a', 'cloth');
  });
  const brazier = (x, y, z) => P.prop(x, y, z, .9, 1.5, .9, both(stacked([.9, .3, .3, '#5a3a22', 'wood'], [.4, .85, .85, '#3c2e30', 'metal']), lamp(1.45, .46, '#ffb347'), lamp(1.75, .24, '#ffe08a')));
  const crate = (x, y, z, s, c = '#8a5a38') => P.prop(x, y, z, s, s, s, stacked([s * .86, s, s, c, 'wood'], [s * .14, s * .8, s * .8, '#c8a878', 'wood', .4]));
  tentP(-39.3, -5.4, '#e8d0a0'); tentP(-39.3, 2.2, '#c8503a'); totemP(-38.2, 4, -10.2); rackP(-39.6, 4, 6.2);
  rackP(39, 4, 2.6); rackP(39, 4, 9.2); crate(38.6, 4, 13.8, 1.5); crate(38.9, 4, -2.2, 1.1);
  totemP(-8.4, 16, -14.4); totemP(8.4, 16, -14.4); brazier(-8.4, 16, -1.6); brazier(8.4, 16, -1.6);
  totemP(-30.4, 4, -10.1); brazier(-28.8, 4, -10.1); totemP(34.6, 4, -2.1); brazier(36.4, 4, -2.1);
  crate(38.4, 11, -30.8, 1.5); totemP(37, 19, -38.2);
  crate(-3.9, -4, 24.9, 1.4); crate(-4.1, -4, 23.3, 1); crate(3.9, -4, 24.9, 1.6, '#74492e'); crate(4, -4, 19, 1.2);

  const sites = {
    a: site(-30, 4, -2, 14, 16), b: site(30, 4, 6, 14, 16), c: site(0, 16, -8, 16, 13), top: site(2, 26, -34, 7, 7),
    lm: site(0, 16, -13, 4, 2), hide: site(0, -4, 22, 7, 6), npc: site(-31, 12, 28, 2, 2), s0: site(-29, 12, 31.6, 1, 1), s1: site(-12.6, 12, 38, 1, 1)
  };
  const map = {
    id: 'river_gorge', name: 'The Red Gorge', line: 'The log gate is shut and the egg is getting chilly. Climb.', cast: 'titanwalk',
    arriveName: 'The hauling winch', homeHint: 'Walk through the winch frame',
    theme: { sky: ['#2560b0', '#ffc88a'], fog: [52, 160], sun: '#ffe6b0', light: [.98, .82, .68], air: ['#ffe0b0', '#ffffff'], abyss: { type: 'water', colors: ['#155866', '#22808c', '#b0f0e4'] } },
    floorY: -16,
    palette: { top: '#dc9866', side: '#b0502e', under: '#72291e', trim: '#ffe2a8', pattern: 'stone' },
    skins: {
      ledge: { top: '#e2a06c', side: '#b85434', under: '#7c3024', trim: '#ffe2a8', pattern: 'sand' },
      high: { top: '#f0c088', side: '#cc6c42', under: '#963c28', trim: '#fff0c4', pattern: 'stone' },
      rim: { top: '#d08a54', side: '#a4462c', under: '#6c261c', trim: '#f8d498', pattern: 'sand' },
      wharf: { top: '#a87850', side: '#74492e', under: '#4c2e20', trim: '#e8c890', pattern: 'wood' },
      plank: { top: '#c89460', side: '#8a5a38', under: '#5c3822', trim: '#f0d8a0', pattern: 'wood' },
      wreck: { top: '#7a5a40', side: '#5a3a2a', under: '#3a241a', trim: '#c8a878', pattern: 'wood', wall: '#8a5a3a' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', 'A-B1', 'A-B2', 'A-B3', '@b', [30, 4, -3], 'B-C', '@c', [-2, 16, -14], 'C-T', '@top', 'T-X', [-28, 14, -33], '@X', '~A-X', '~S-A'],
    start: [-34, 12, 30], exit: [-30, 14, -34],
    flags: ['gate'],
    switches: [{ flag: 'gate', k: 'crank', at: [5.6, 26, -36.6], mode: 'once' }],
    volumes: [{ k: 'water', id: 'river', x: 0, z: 0, w: 66, d: 96, bed: -15, levels: [-9.5, -7], level: { flag: 'gate' }, kind: 'water', deep: 'reset' }],
    checkpoints: [[-34, 12, 30], [-30, 4, -2], [30, 4, 6], [0, 16, -8], [2, 26, -34], [-30, 14, -34], [26, 12, 34], [0, -4, 22]],
    sites, graph: 'a+b > c > top',
    gates: [{ id: 'g1', x: -2, y: 17, z: -18, w: 3, yaw: 0, needs: ['a', 'b'] }, { id: 'g2', x: 11.4, y: 25.9, z: -37.8, w: 3, yaw: PI / 2, needs: ['a', 'b'] }, { id: 'g3', x: -4.6, y: 25.3, z: -36, w: 3, yaw: PI / 2, needs: ['a', 'b'] }],
    zones: [{ x: -34, y: 12, z: 30, r: 4.5, yaw: -PI / 4, pitch: .46, dist: 9.6 }, { x: 0, y: 16, z: -10, r: 5.5, yaw: 0, pitch: .5, dist: 10 }, { x: -8, y: 4, z: 2, r: 4, yaw: null, pitch: .5, dist: 9 }],
    secrets: [[0, 20, -42.6], [13.5, 4, -12], [-42.6, 14, -34]],
    chests: [[-1.8, 20, -43.4], [14.6, 4, -13.2], [-43, 14, -35.6], [29.6, 12, 37.4]],
    props: ['log raft', 'drying rack', 'net float', 'rope coil', 'raider fish-bone totem', 'timber log gate'],
    mechanic: { id: 'swaying_bridges', family: 'sway' },
    find: { id: 'echo_point', name: 'The Echo Arch', at: [2.6, -4, 22], r: 2, v: 'CALL', p: { emote: 'wave' } }
  };
  finish(map, [-38, 12, 30, PI / 2], [-34.6, 14, -34, PI / 2]);
  map.art = art => {
    const K = painter(map, art);
    const strata = ['#b85434', '#cc6c42', '#a4422c', '#e0915a', '#8c3424', '#c46038'], deep = ['#8c3424', '#7c2c20', '#963c28'];
    // every shelf stands on its own banded stack, down into the river
    for (const [x, z, w, d, top] of [[-34, 30, 9, 9, 11.2], [-32, -2, 17, 17, 3.2], [31.5, 6, 16, 17, 3.2], [36, -29.5, 7, 5.4, 10.2], [34, -36, 7, 5.4, 18.2], [-11, 38, 4.4, 4.4, 11.2], [8, 34, 4.4, 4.4, 11.2], [26, 34, 11, 9, 11.2], [-42, -34, 4, 4.6, 13.2]]) K.crag(x, z, w, d, top, -16, strata, 'stone', { grain: 5.8, taper: .2, step: 3.6 });
    K.crag(0, -10, 14, 11, 15.2, -16, strata, 'stone', { grain: 5.2, taper: .12, round: true, step: 3.6 });
    K.crag(-30, -34, 10, 8, 13.2, -16, strata, 'stone', { grain: 5.8, step: 3.6 });
    for (const [x, z] of [[-8, 2], [9, -3], [13.5, -12]]) K.drum(x, -16, z, 3.2, 1.3, deep, 'stone', 3);
    // the canyon walls, stepped and banded, with green on top
    for (const side of [-1, 1]) for (let i = 0; i < 16; i++) {
      const z = -48 + i * 6.6 + hash(i, side) * 2, x = side * (50 + hash(side, i) * 5), h = 8 + hash(i * 3, side) * 22 + (i % 3 === 0 ? 8 : 0), w = 9 + hash(i, 5) * 5;
      for (let y = -16, n = 0; y < h; y += 4, n++) { const k = 1 - (y + 16) / (h + 16) * .38; art.far(x + side * (1 - k) * 4, y + 2, z, w * k, 4.04, 7 * (k + .12), strata[(n + (i % 2)) % strata.length], 'stone'); }
      art.far(x + side * 2, h + .3, z, w * .6, .7, 5, '#7a9a48', 'leaf');
      if (i % 4 === 1) { art.far(x, h + 2.4, z, .6, 4, .6, '#5a3a22', 'bark'); art.far(x, h + 4.6, z, 3.6, 1.6, 3.6, '#4a7a38', 'leaf'); art.far(x, h + 5.8, z, 2, 1.2, 2, '#5a9444', 'leaf'); }
    }
    // the arch over the wreck: two legs and a lintel of red rock
    for (const x of [-7.6, 7.6]) K.crag(x, 22, 4, 8, .4, -16, strata, 'stone', { grain: 4.6, taper: .08, step: 3.4 });
    for (const [x, y, w] of [[-6, 1.2, 4.6], [-2.6, 2.2, 4], [1.2, 2.5, 4.4], [5, 1.4, 4.8]]) K.box(x, y, 22, w, 1.7, 7.2, strata[(x + 9) % 6 | 0], 'stone');
    // the wreck: ribs and a broken prow round the room
    for (const z of [18.2, 20.4, 22.8, 25.4]) for (const e of [-1, 1]) { K.box(e * 5.5, -2.6, z, .34, 3.4, .34, '#6a4028', 'bark', 0, 0, -e * .25); K.box(e * 5.2, -4.5, z, .9, .3, .3, '#6a4028', 'bark'); }
    K.box(-6.2, -3.4, 26.4, 1, .8, 3.4, '#8a5a38', 'wood', .7, .3);
    // THE LANDMARK: the red timber log gate across the whole gorge, holding the river back
    const logC = ['#a8301c', '#bc3c22', '#94261a'];
    for (let i = 0; i < 19; i++) {
      const x = -30 + i * 3.34, top = 29 + Math.sin(i * 1.7) * 1.2 + (Math.abs(i - 9) < 2 ? -3.4 : 0);
      for (const a of [0, PI / 4]) { art.box(x, (top - 16) / 2, -48, 2.5, top + 16, 2.5, logC[i % 3], 'bark', 0, a); }
      art.box(x, top + .2, -48, 1.8, .4, 1.8, '#e8b878', 'wood', 0, PI / 4); art.box(x, top + .9, -48, 1, 1.2, 1, logC[(i + 1) % 3], 'bark', 0, PI / 4);
    }
    for (const y of [-2, 11, 23]) { art.box(0, y, -46.3, 63, 1.5, .7, '#3c2e30', 'metal'); for (let x = -29; x <= 30; x += 4.2) art.box(x, y, -45.85, .5, .5, .3, '#c8a85a', 'metal'); }
    // river water standing high behind the gate, spilling at the notch
    art.far(0, 4, -53.6, 66, 36, 7, '#1c7a8c'); art.glow(0, 22.2, -52.6, 66, .2, 5, '#8ae8e0');
    for (let i = 0; i < 7; i++) art.glow(-4.6 + i * 1.5, 14, -46.2 + (i % 2) * .1, .5, 22 - (i % 3) * 4, .2, i % 2 ? '#b0f0e4' : '#e8fffa');
    art.sparkle(0, 3, -45, 5, ['#e8fffa', '#b0f0e4'], 24, 1.2); art.sparkle(0, -8.4, -42, 9, ['#e8fffa', '#b0f0e4'], 14, .6);
    // the two gate towers and the giant winch that would lift it
    for (const x of [-33, 33]) {
      for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) art.box(x + dx, 9, -46 + dz, .9, 50, .9, '#8a2a1a', 'wood');
      for (let y = -6; y < 32; y += 7) { art.box(x, y, -44, 5, .5, .5, '#a83c24', 'wood'); art.box(x, y + 3.5, -44, 6.2, .34, .34, '#8a2a1a', 'wood', 0, 0, .72); }
      art.box(x, 34.4, -46, 6.4, .8, 6.4, '#bc3c22', 'wood'); art.box(x, 36, -46, 4.6, 2.4, 4.6, '#c8a85a', 'roof', 0, PI / 4);
    }
    const wheel = art.group(12.6, 31.6, -42.6, (b, l) => {
      for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; b.box(Math.cos(t) * 5.2, Math.sin(t) * 5.2, 0, 1.45, .9, 1.1, i % 2 ? '#8a2a1a' : '#a83c24', 'wood', 0, 0, t + PI / 2); }
      for (let i = 0; i < 4; i++) b.box(0, 0, i * .02, 10.2, .55, .55, '#c8905a', 'wood', 0, 0, i * PI / 4);
      for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; b.box(Math.cos(t) * 6.4, Math.sin(t) * 6.4, 0, .4, 1.6, .4, '#e8c890', 'wood', 0, 0, t - PI / 2); }
      b.box(0, 0, .3, 1.7, 1.7, 1.2, '#c8a85a', 'metal', 0, 0, .785);
    });
    art.anim((dt, t) => { wheel.rotation.z = Math.sin(t * .4) * .06; });
    for (const x of [10.6, 14.6]) { art.box(x, 25.6, -43.4, .8, 12, .8, '#74492e', 'wood'); }
    K.beam([12.6, 28, -43], [20, 30, -46.6], .26, '#d8b070', 'cloth'); K.beam([12.6, 35, -43], [-14, 30, -46.6], .26, '#d8b070', 'cloth');
    // the raiders' things on the shelves, and two more totems over the water
    for (const f of P.dress) f(art);
    const totem = (x, y, z) => { K.box(x, y - 2, z, .5, 10, .5, '#5a3a22', 'bark'); for (let i = 0; i < 4; i++) { const w = 2.6 - i * .4; K.box(x, y + 1.2 + i * .75, z, w, .16, .16, '#e8ddc4', 'bone'); for (const e of [-1, 1]) K.box(x + e * w / 2, y + 1.45 + i * .75, z, .16, .5, .16, '#e8ddc4', 'bone', 0, 0, -e * .4); } K.ball(x, y + 4.6, z, .62, '#e8ddc4', 'bone'); K.glow(x, y + 4.7, z + .66, .26, .26, .1, '#3affd8'); };
    totem(-24.6, 12, 37.6); totem(-43.4, 4, -11);
    for (const [x, y, z] of [[-42.4, 14, -40]]) {
      for (const e of [-1.6, 1.6]) K.box(x, y - 2, z + e, .24, 8, .24, '#74492e', 'wood'); K.box(x, y + 2, z, .18, .18, 3.6, '#a87850', 'wood');
      for (let i = 0; i < 6; i++) { K.box(x, y + 1.3, z - 1.3 + i * .52, .12, .9, .34, i % 2 ? '#8ac0c8' : '#c8d8d0', 'scale'); }
    }
    // trodden paint on the shelves: a cold fire ring and footpaths, drying mats, the fish-bone mark on the mesa
    K.paintRing(-30, 4, -2, 2.1, '#5a3424', 18, .5, .016); K.decal(-30, 4, -2, 1.6, 1.6, '#3c2218', .4, .02); K.decal(-30, 4, -2, 2.6, .3, '#8a5a38', .8, .05); K.decal(-30, 4, -2, 2.6, .3, '#6a4028', -.6, .056);
    for (const [dx, dz, ry] of [[-3.6, -4.2, .2], [3.8, 3.4, -.3], [-3.2, 4.8, .1]]) { K.decal(30 + dx, 4, 6 + dz, 2.4, 3, '#c8a060', ry, .02, 'cloth'); for (let i = -1; i <= 1; i++) K.decal(30 + dx, 4, 6 + dz + i * .8, 1.8, .24, '#8ac0c8', ry, .03, 'scale'); }
    K.decal(0, 16, -8, .5, 8, '#a8301c', 0, .02); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) K.decal(e * (1.5 - i * .2), 16, -10.6 + i * 1.6, 2.8 - i * .4, .42, '#a8301c', e * .5, .024); K.paintRing(0, 16, -12.6, 1.1, '#a8301c', 12, .42, .02); K.decal(0, 16, -3.4, 2.6, .5, '#a8301c', .7, .028); K.decal(0, 16, -3.4, 2.6, .5, '#a8301c', -.7, .032);
    for (const [x, y, z, w, d] of [[-30, 4, -2, 13, 17], [30, 4, 6, 13, 17], [0, 16, -8, 17, 13], [-34, 12, 30, 9, 9], [26, 12, 34, 11, 9]]) for (let i = 0; i < 26; i++) { const px = x + (hash(i, x) - .5) * (w - 1), pz = z + (hash(z, i) - .5) * (d - 1), k = hash(i, y, x); K.decal(px, y, pz, .2 + k * .5, .2 + hash(k, i) * .4, k > .5 ? '#f4c890' : '#9a4a2c', k * 3, .02 + (i % 5) * .002); }
    // the big net spread over the east shelf to be mended, floats along its hem
    for (let i = 0; i <= 8; i++) { K.decal(30 - 4.8 + i * 1.2, 4, 7, .09, 8.4, '#f0d8a0', 0, .04); K.decal(30, 4, 7 - 4.2 + i * 1.05, 9.6, .09, '#f0d8a0', 0, .046); }
    for (let i = 0; i <= 8; i++) { K.decal(30 - 4.8 + i * 1.2, 4, 2.6, .5, .5, i % 2 ? '#3aa89a' : '#e8e0c8', PI / 4, .1); K.decal(30 - 4.8 + i * 1.2, 4, 11.4, .5, .5, i % 2 ? '#e8e0c8' : '#c8303a', PI / 4, .1); }
    // rope coils and net floats on the planks, log rafts rocking on the river
    const coil = (x, y, z) => { for (let i = 0; i < 3; i++) K.paintRing(x, y, z, .55 - i * .12, i % 2 ? '#d8b070' : '#b88c54', 12, .14, .06 + i * .05); };
    coil(-36.2, 12, 26.4); coil(-35.6, 14, -30.2); coil(35.4, 4, -1.4); coil(5.4, 26, -30.4); coil(-35.4, 4, -9);
    for (const [x, y, z] of [[-37, 11, 33], [31, 11.2, 39], [-25, 13.2, -39.4], [36.6, 3.2, 12]]) for (let i = 0; i < 3; i++) { K.ball(x + i * .5, y - i * .4, z, .42, i % 2 ? '#3aa89a' : '#e8e0c8', 'cloth'); }
    // log rafts hauled up on rope davits, waiting for the gate to lift
    for (const [x, y, z, r] of [[-40.6, 2.4, 9.6, .2], [40.4, 2.6, -1.4, -.25], [-41.4, 12.4, -27.4, .5], [32.6, 9.8, 42.4, 1.5]]) {
      const c = Math.cos(r), n = Math.sin(r), at = (a, d) => [x + c * a + n * d, z - n * a + c * d];
      for (let i = 0; i < 5; i++) K.box(...[at((i - 2) * .66, 0)].flatMap(q => [q[0], y + (i % 2) * .08, q[1]]), .6, .6, 4.2, i % 2 ? '#8a5a38' : '#a06a40', 'bark', r);
      for (const d of [-1.5, 1.5]) { const [bx, bz] = at(0, d); K.box(bx, y + .36, bz, 3.5, .18, .26, '#d8b070', 'cloth', r); for (const a of [-1.5, 1.5]) { const [px, pz] = at(a, d); K.box(px, y + 2, pz, .07, 3.4, .07, '#c8a878', 'cloth'); } }
    }
    // the hawk and its dead tree
    K.box(32.6, 13.5, 39.4, .7, 7, .7, '#6a4a32', 'bark'); K.box(31.4, 16.4, 39.4, 2.8, .3, .3, '#6a4a32', 'bark', 0, 0, .35); K.box(33.6, 17.2, 39.4, 2, .26, .26, '#6a4a32', 'bark', 0, 0, -.6);
    { const hawk = art.group(32.6, 17.7, 39.4, b => { b.box(0, 0, 0, .7, .9, 1, '#7a4a28', 'fur'); b.box(0, .65, .3, .55, .55, .55, '#f0e8d8', 'fur'); b.box(0, .6, .68, .18, .2, .34, '#e8b82a', 'metal'); for (const e of [-1, 1]) b.box(e * .55, .05, -.15, .5, .14, 1.1, '#5a3420', 'fur', 0, 0, e * .5); }); art.anim((dt, t) => { hawk.rotation.y = Math.sin(t * .5) * 1.4; }); }
    // red pennants strung across the gorge
    for (const [p, q] of [[[-37, 17, 24], [-16, 18, 40]], [[-24, 30.5, -43], [24, 31, -44]]]) K.string(p, q, 16, 1.6, (x, y, z, i) => { art.box(x, y, z, .14, .14, 1.4, '#e8c890', 'cloth', 0, PI / 4); art.box(x, y - .55, z, .7, .9, .08, ['#c8303a', '#ffd23a', '#3aa89a'][i % 3], 'cloth'); });
    for (const [x, y, z] of [[-30, 5, -2], [30, 5, 6], [0, 17, -8]]) art.sparkle(x, y, z, 7, ['#ffe0b0'], .8, .3);
  };
  return map;
})();

/* ================================================================================================
   27  The Moth Mint: two brass rings that turn over a deep vault, round the counting engine
   ================================================================================================ */
const mint = (() => {
  const P = plan(), OZ = -20;                          // the middle of the iris: the engine stands on it
  const felt = (x, y, z, w, d, o = {}) => P.deck(x, y, z, w, d, { skin: 'felt', hold: 'none', thick: .8, ...o });
  felt(31.5, 18, 30, 15, 10);                                                  // S  coin slot
  felt(0, 12, 28, 18, 14);                                                     // A  outer ring south: the counting house
  felt(-30, 6, 0, 14, 18);                                                     // B  middle ring west: the stamping floor
  P.deck(0, -4, 2, 16, 14, { skin: 'vault', hold: 'none', thick: 1 });         // C  vault floor
  P.deck(20, 14, -37.5, 10, 10, { skin: 'coin', hold: 'none' });                 // T  first jar plinth
  felt(30.5, 8, -4, 17, 18);                                                   // E  gear east
  felt(36, 14, -30, 10, 10);                                                   // X  brass iris
  P.room(-30, 0, -32, 9, 9, { skin: 'den', roof: 'flat', h: 4, doors: [{ side: 's', w: 3 }, { side: 'e', w: 5.4, h: 3 }] });   // H  counterfeit den
  // the two turning rings (a ring is an arc with a gap; its dial swings the gap round)
  P.add({ k: 'helix', id: 'ringo', x: 0, z: OZ, r: 16.5, w: 3.4, y0: 8, y1: 8, a0: 1.25 * PI, sweep: 1.55 * PI, flat: .25, skin: 'ring', hold: 'none', when: { flag: 'ringo', yaw: PI / 2, secs: 3 } });
  P.add({ k: 'helix', id: 'ringi', x: 0, z: OZ, r: 11.5, w: 3.2, y0: 2.35, y1: 2.35, a0: .75 * PI, sweep: 1.55 * PI, flat: .25, skin: 'ring', hold: 'none', when: { flag: 'ringi', yaw: PI, secs: 3 } });
  const coin = { skin: 'coin', under: 'open' };
  P.st('S-A', [[24.4, 18, 32], [17.6, 15.6, 37.6], [11, 12, 33], [8.6, 12, 33]], { ...coin, look: 'planks' });
  P.st('S-E', [[33, 18, 25.4], [36, 13, 15], [33, 8, 4.6]], coin);
  P.st('A-B', [[-8.6, 12, 31], [-27.5, 9, 29.5], [-33, 6, 8.6]], coin);
  // the coin chute: a wire off the counting house down to the corner of the west stair
  P.zip('A-C', [-8, 12, 26.6], [-24.8, 2, 18.8], { shortcut: true });
  P.st('E-C', [[25, 8, 4.6], [26, 4, 14], [18, 0, 19], [12, -4, 11], [7.6, -4, 6]], coin);
  P.st('B-C', [[-26, 6, 8.6], [-25, 2, 19], [-14, -2, 18], [-11, -4, 10], [-7.6, -4, 6]], coin);
  P.pa('C-east', [[7.6, -4, -4], [19, -4, -4.6], [23.5, -4, -18.4]], { skin: 'vault' });
  // the coin stair: two long flights doubling back up the side of the pit
  P.st('C-T', [[23.5, -4, -18.4], [26.6, -4, -18.4], [43.4, 4.6, -18.4], [43.4, 4.6, -23.6], [23, 14, -23.6], [23, 14, -34]], { ...coin, look: 'stairs' });
  P.br('T-X', [24.6, 14, -36], [31.4, 14, -32], { skin: 'plank', style: 'rope', sag: .15, w: 2.6 });
  P.st('X-E', [[36, 14, -25.4], [34, 8, -12.6]], coin);
  P.st('B-H', [[-33, 6, -8.6], [-33, 2.35, -17.5], [-30, 0, -27.2]], coin);
  P.br('B-ringi', [-31.8, 2.35, -17.6], [-11.6, 2.35, -20], { skin: 'plank', w: 2.6 });
  P.br('H-ringi', [-25.6, 0, -30.5], [-8.9, 2.35, -28.8], { skin: 'plank', w: 2.6 });
  P.br('E-ringo', [22.4, 8, -11], [15.2, 8, -12.6], { skin: 'coin', w: 2.8 });
  P.br('B-ringo', [-24, 6, -8.6], [-15.4, 8, -13], { skin: 'coin', w: 2.8 });
  // the shelf run behind the engine climbs over itself and drops again, to the chain ladder
  P.st('H-T', [[-25.8, 0, -34], [-19.6, 0, -40.6], [-10, 4.4, -43.2], [-1, 4.4, -40.8], [8, 1, -43.2], [14, 0, -42.6]], { skin: 'den', under: 'open' });
  P.lad('H-Tl', { x: 11.6, z: -42, y0: .4, y1: 14, yaw: PI, style: 'chain' });
  P.deck(11.6, 14, -39.6, 3.4, 4.4, { skin: 'den', hold: 'none' });
  P.pa('T-ledge', [[11.6, 14, -38.6], [11.8, 14, -30.6], [23, 14, -23.6]], { skin: 'den' });
  P.lift('E-S', { x: 40.6, y: 8, z: 0, w: 3, d: 3, to: [0, 10, 30], shortcut: true, skin: 'coin' });
  P.deck(42.9, 8, 0, 1.8, 3, { skin: 'coin', hold: 'none' }); P.deck(42.9, 18, 30, 1.8, 3, { skin: 'coin', hold: 'none' });
  P.lift('C-S', { x: 9.5, y: -4, z: 2, w: 3, d: 3, to: [13, 22, 24.5], shortcut: true, skin: 'ring' });
  P.deck(11.9, -4, 2, 1.8, 3, { skin: 'vault', hold: 'none' });                     // the moth lift from the vault floor to the coin slot
  P.zip('T-B', [16, 14, -35], [-27, 6, -6], { shortcut: true });
  // what the rings reveal
  P.deck(0, 8, -39.9, 5, 4, { skin: 'coin', hold: 'none', open: true });       // north: reached when the outer ring's gap moves west
  P.deck(14.4, 2.35, OZ, 3, 4, { skin: 'coin', hold: 'none', open: true });    // east: reached when the inner ring swings round

  // furniture: coin stacks as tall as a goblin, jar racks, the counting desk and the forger's press
  const stackP = (x, y, z, n, r = .5) => P.prop(x, y, z, r * 2, n * .24, r * 2, (a, x, y, z) => { for (let i = 0; i < n; i++) a.box(x + Math.sin(i * 2) * .04, y + i * .24 + .11, z + Math.cos(i * 3) * .04, r * 1.84, .2, r * 1.84, i % 2 ? '#ffd66a' : '#d8a838', 'metal', 0, i * .4, 0); });
  const jarsP = (x, y, z, along) => P.prop(x, y, z, along ? 3 : .9, 2.6, along ? .9 : 3, (a, x, y, z) => {
    for (const dy of [.1, 1.2, 2.3]) a.box(x, y + dy, z, along ? 3 : .9, .16, along ? .9 : 3, '#6a4a3a', 'wood');
    for (const dy of [.18, 1.28]) for (let i = 0; i < 3; i++) { const u = (i - 1) * .95, px = x + (along ? u : 0), pz = z + (along ? 0 : u), c = ['#2a8a7a', '#6a4ab0', '#3a6aa8'][(i + (dy | 0)) % 3]; a.box(px, y + dy + .36, pz, .6, .7, .6, c, 'metal'); a.box(px, y + dy + .8, pz, .36, .16, .36, '#d8a838', 'metal'); a.glow(px, y + dy + .36, pz + (along ? .31 : 0), .2, .26, along ? .02 : .62, '#e8d8ff'); }
  });
  const scales = (x, y, z) => P.prop(x, y, z, 3.6, 2.4, .9, (a, x, y, z) => {
    a.box(x, y + .5, z, 3.6, 1, .9, '#5a3a2a', 'wood'); a.box(x, y + 1.06, z, 3.7, .12, 1, '#e8bc50', 'metal'); a.box(x, y + 1.7, z, .16, 1.2, .16, '#d8a838', 'metal'); a.box(x, y + 2.26, z, 2.4, .12, .12, '#d8a838', 'metal');
    for (const [e, drop] of [[-1.15, .72], [1.15, .5]]) { a.box(x + e, y + 2.26 - drop / 2, z, .04, drop, .04, '#c8c8a0'); a.box(x + e, y + 2.26 - drop, z, .9, .1, .7, '#ffd66a', 'metal'); }
  });
  stackP(-8.5, 12, 22, 9); stackP(8.5, 12, 22, 13); stackP(-8.5, 12, 34.5, 7); scales(0, 12, 34.5); stackP(2.6, 12, 34.5, 5, .4);
  jarsP(-36.6, 6, -4.4); jarsP(-36.6, 6, 4.4);
  P.prop(-36.7, 6, 0, 1.2, 2.6, 1.8, (a, x, y, z) => { stacked([.9, 1.2, 1.8, '#5a5a6a', 'metal'])(a, x, y, z); for (const e of [-.7, .7]) a.box(x, y + 1.6, z + e, .2, 1.4, .2, '#8a661c', 'metal'); a.box(x, y + 2.4, z, .9, .34, 1.8, '#d8a838', 'metal'); a.box(x, y + 1.7, z, .7, .9, .7, '#7a7a8a', 'metal'); a.glow(x, y + .96, z, .7, .06, .7, '#ffb347'); });
  stackP(-7.5, -4, 1.2, 8); stackP(7.5, -4, 2.4, 11); jarsP(-4.6, -4, -4.5, true); jarsP(4.6, -4, -4.5, true);
  P.prop(-33, 0, -30, 1.4, 3, 1.4, (a, x, y, z) => { stacked([1.4, 1.4, 1.4, '#5a5a6a', 'metal'], [.5, 1, 1, '#7a7a8a', 'metal'], [1, .3, .3, '#8a661c', 'metal'])(a, x, y, z); a.box(x, y + 2.9, z, 1.3, .16, .16, '#8a661c', 'metal'); });
  P.prop(-33.4, 0, -28.6, 1.4, 1.2, 1.4, both(stacked([1, 1.3, 1.3, '#3a3440', 'metal']), (a, x, y, z) => { a.box(x, y + 1.05, z, 1.4, .1, 1.4, '#6a6070', 'metal'); a.glow(x, y + 1.12, z, .8, .06, .8, '#ffb347', 0, PI / 4); }));
  stackP(-27.3, 0, -28.6, 6, .45); stackP(-28.5, 0, -28.4, 3, .35);

  const sites = {
    a: site(0, 12, 28, 16, 12), b: site(-30, 6, 0, 12, 16), c: site(0, -4, 2, 14, 12), top: site(20, 14, -38, 8, 8),
    lm: site(0, -4, -4, 4, 2), hide: site(-30, 0, -32, 6, 6), npc: site(28.5, 18, 28, 2, 2), s0: site(-31.4, 2.35, -17.7, 1, 1), s1: site(-11.6, 2.35, -20, 1, 1)
  };
  const map = {
    id: 'shadow_mint', name: 'The Moth Mint', line: 'Where every shadow is counted, stamped and jarred.', cast: 'eyes',
    arriveName: 'The brass iris', homeHint: 'Walk through the coin iris',
    theme: { sky: ['#03060e', '#1e4a48'], fog: [50, 150], sun: '#d8fff0', light: [.72, .9, .9], air: ['#bfe8ff', '#ffe86a'], abyss: { type: 'dark', colors: ['#040a0e', '#0e2a2c', '#ffd66a'] } },
    floorY: -18,
    palette: { top: '#3c6a62', side: '#254442', under: '#142a28', trim: '#e0b44a', pattern: 'stone' },
    skins: {
      ring: { top: '#8a7434', side: '#54441e', under: '#2c2410', trim: '#ffe08a', pattern: 'metal' },
      coin: { top: '#9a8440', side: '#5c4a20', under: '#2e2610', trim: '#ffe08a', pattern: 'metal' },
      felt: { top: '#2e7a62', side: '#3a3a4c', under: '#1c2430', trim: '#e8bc50', pattern: 'cloth' },
      vault: { top: '#5a6874', side: '#333c48', under: '#1a2028', trim: '#ffd66a', pattern: 'metal' },
      plank: { top: '#6a4a3a', side: '#4a3028', under: '#2a1a18', trim: '#e0b44a', pattern: 'wood' },
      den: { top: '#4a4458', side: '#332e44', under: '#1c1828', trim: '#a890d8', pattern: 'brick', wall: '#453c5c' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [-8, 12, 31], 'A-B', [-32, 6, 6], '@b', [-27, 6, 8], 'B-C', '@c', [7, -4, -4], 'C-east', 'C-T', '@top', [24, 14, -36], 'T-X', '@X', 'X-E', [30, 8, -4], [33, 8, 4], '~S-E'],
    start: [31.5, 18, 30], exit: [36, 14, -30],
    flags: ['ringo', 'ringi'],
    switches: [{ flag: 'ringo', k: 'valve', at: [36, 8, 3], mode: 'toggle' }, { flag: 'ringi', k: 'valve', at: [-35.4, 6, -7.4], mode: 'toggle' }],
    checkpoints: [[31.5, 18, 30], [0, 12, 28], [-30, 6, 0], [0, -4, 2], [20, 14, -38], [30.5, 8, -4], [36, 14, -30], [-30, 0, -32]],
    sites, graph: 'a+b > c > top',
    gates: [{ id: 'g1', x: -19.5, y: 0, z: 18.5, w: 3, yaw: Math.atan2(11, -1), needs: ['a', 'b'] }, { id: 'g2', x: 15, y: -2, z: 15, w: 3, yaw: Math.atan2(-6, -8), needs: ['a', 'b'] }, { id: 'g3', x: 23, y: 14, z: -30, w: 3, yaw: 0, needs: ['c'] }, { id: 'g4', x: 28, y: 14, z: -34, w: 2.6, yaw: Math.atan2(6.8, 4), needs: ['c'] } ],
    zones: [{ x: 31, y: 18, z: 29, r: 5, yaw: PI / 6, pitch: .55, dist: 9.6 }, { x: 0, y: -4, z: 0, r: 6, yaw: 0, pitch: .42, dist: 10.5 }, { x: 0, y: 12, z: 26, r: 5, yaw: 0, pitch: .62, dist: 9.4 }],
    secrets: [[0, 8, -40.6], [14.8, 2.35, -20], [-33.2, 0, -35]],
    chests: [[1.4, 8, -40.8], [15, 2.35, -21.2], [-27.2, 0, -34.8], [26, 18, 33.4]],
    props: ['coin stack', 'dial lock', 'moth lamp', 'jar rack', 'brass tooth gear', 'counting engine'],
    mechanic: { id: 'ring_align', family: 'rotate to rewire' },
    find: { id: 'edge_coin', name: 'The Coin That Lands on Edge', at: [-30, 0, -31], r: 2.6, v: 'PUSH', p: { to: [-32.6, 0, -34.2] } }
  };
  finish(map, [36, 18, 30, -PI / 2], [39.4, 14, -30, -PI / 2]);
  map.art = art => {
    const K = painter(map, art);
    const brass = '#d8a838', brassD = '#8a661c', gold = '#ffd66a', ink = '#162428';
    // decks stand on giant coin stacks
    const stack = (x, z, top, rad) => {
      for (let y = -18, i = 0; y < top - .1; y += 2.4, i++) { const h = Math.min(2.4, top - y), r = rad * (i % 2 ? .94 : 1); for (const a of [0, PI / 4]) art.box(x + Math.sin(i * 2.3) * .3, y + h / 2 + a * .004, z + Math.cos(i * 1.7) * .3, r * 1.72, h - .14, r * 1.72, i % 3 ? '#9a7a28' : '#b8922e', 'metal', 0, a); }
    };
    stack(31.5, 31, 17.1, 3.4); stack(-3, 31, 11.1, 3); stack(5, 31.5, 11.1, 2.2); stack(-31, 1, 5.1, 4.4); stack(32, -5, 7.1, 4.6); stack(36, -30, 13.1, 3); stack(21, -38, 13.3, 3); stack(-30, -32, -.8, 3.6); stack(0, 3, -5.2, 5.6);
    // THE LANDMARK: the counting engine, wheel on wheel up out of the pit
    const wheels = [[-13, 8.2, 2, '#6a5018', 30], [-8.6, 6.6, 1.4, '#a88028', 22], [-4.6, 7.6, 1.2, '#8a661c', 26], [-.4, 4.6, 1.8, '#c09030', 16], [3.6, 6.8, 1, '#a88028', 24], [7.6, 3.8, 1.6, '#d8a838', 14], [11.4, 5.4, 1, '#a88028', 20]];
    for (const odd of [0, 1]) {                        // every other wheel turns the other way, a tick at a time
      const g = art.group(0, 0, OZ, (b, l) => {
        wheels.forEach(([y, rad, thick, col, teeth], n) => {
          if (n % 2 !== odd) return;
          for (const a of [0, PI / 8, PI / 4, -PI / 8]) b.box(0, y + a * .004, 0, rad * 1.7, thick, rad * 1.7, col, 'metal', 0, a);
          for (let i = 0; i < teeth; i++) { const t = i / teeth * TAU; b.box(Math.sin(t) * (rad + .34), y, Math.cos(t) * (rad + .34), TAU * rad / teeth * .55, thick * .85, .8, brass, 'metal', 0, t); if (i % 2) l.box(Math.sin(t) * rad * .93, y + thick / 2 + .03, Math.cos(t) * rad * .93, .26, .05, .5, i % 3 ? gold : '#8affd0', 'plain', 0, t); }
          for (let i = 0; i < 6; i += 2) b.box(0, y + thick / 2 + .06 + i * .002, 0, rad * 1.7, .1, .34, brassD, 'metal', 0, i * PI / 6);
        });
      });
      art.anim((dt, t) => { g.rotation.y = Math.floor(t * 2) * (odd ? -.05 : .035); });
    }
    K.drum(0, -18, OZ, 14.6, 1.7, ['#54441e', '#8a661c'], 'metal', 2.2);
    for (let i = 0; i < 4; i++) { const t = i * PI / 2 + PI / 4; K.box(Math.sin(t) * 2.6, -1, OZ + Math.cos(t) * 2.6, .6, 30, .6, '#8a661c', 'metal', t); }
    // the great jar of bottled shadows on top of it
    K.drum(0, 14.6, OZ, 15.6, 3.8, brass, 'metal');
    for (const [y0, y1, rr] of [[15.6, 21.4, 3.3], [21.4, 22.4, 2.4]]) for (let i = 0; i < 14; i++) { const t = i / 14 * TAU; art.box(Math.sin(t) * rr, (y0 + y1) / 2, OZ + Math.cos(t) * rr, .24, y1 - y0, .24, '#a8e8e0', 'metal'); }
    for (const y of [15.9, 21.3]) K.paintRing(0, y, OZ, 3.3, '#c8fff0', 20, .3, .04, true);
    K.drum(0, 22.4, OZ, 23.6, 2.2, brass, 'metal'); K.ball(0, 24.4, OZ, .8, gold, 'metal');
    const shades = art.group(0, 18.4, OZ, (b, l) => { for (let i = 0; i < 7; i++) { const t = i / 7 * TAU, h = (i % 3) * 1.1 - 1.2; b.box(Math.sin(t) * 1.8, h, Math.cos(t) * 1.8, .7, 1.1, .7, '#2a1a4a', 'plain', 0, t); l.box(Math.sin(t) * 2.18, h + .2, Math.cos(t) * 2.18, .36, .14, .08, '#e8d8ff', 'plain', 0, t); } });
    art.anim((dt, t) => { shades.rotation.y = -t * .3; shades.position.y = 18.4 + Math.sin(t * .8) * .5; });
    art.sparkle(0, 19, OZ, 3.6, ['#c8a8ff', '#ffe86a'], 8, .2);
    // shelves of jars walling the vault, north, east and west
    const shelfRun = (cx, cz, along, len, seed) => {
      const ux = along ? 1 : 0, uz = along ? 0 : 1;
      for (let lvl = 0; lvl < 5; lvl++) {
        const y = -13 + lvl * 8;
        art.far(cx, y, cz, along ? len : 3, .5, along ? 3 : len, '#3a2a24', 'wood');
        for (let u = -len / 2 + 2; u < len / 2 - 1; u += 5.4) {
          const k = hash(u, lvl, seed); if (k > .86) continue;
          const x = cx + ux * u, z = cz + uz * u, h = 1.6 + k * 2, c = ['#2a8a7a', '#6a4ab0', '#3a6aa8', '#2a7a5a'][(lvl + (u * 2 | 0) + 40) % 4];
          art.far(x, y + .25 + h / 2, z, 1.9, h, 1.9, c, 'metal', 0, k); art.far(x, y + .5 + h, z, 1.2, .5, 1.2, brass, 'metal', 0, k);
          if (k < .28) art.glow(x + (along ? 0 : -Math.sign(cx) * 1), y + .25 + h * .5, z + (along ? 1 : 0), .5, .7, .5, k < .17 ? '#c8a8ff' : '#ffe08a');
        }
      }
      for (let u = -len / 2; u <= len / 2; u += len / 4) art.far(cx + ux * u, 3, cz + uz * u, 1.2, 46, 1.2, '#2a1c18', 'wood');
    };
    shelfRun(0, -55, true, 92, 1); shelfRun(-52, -16, false, 72, 2); shelfRun(54, -14, false, 72, 3);
    // the vault floor: an iris of coin inlay, and dial marks on the other floors
    K.paintRing(0, -4, 2, 6.4, gold, 36, .24, .016); K.paintRing(0, -4, 2, 4.6, '#8a7434', 26, .7, .012); K.paintRing(0, -4, 2, 2.2, gold, 16, .2, .02);
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; K.decal(Math.sin(t) * 3.4, -4, 2 + Math.cos(t) * 3.4, .2, 1.5, i % 3 ? '#8a7434' : gold, t, .022); }
    const dialPaint = (x, y, z, rad) => { K.paintRing(x, y, z, rad, gold, 24, .2, .02); K.paintRing(x, y, z, rad * .55, '#1c5a4a', 14, rad * .3, .014); for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; K.decal(x + Math.sin(t) * rad * .84, y, z + Math.cos(t) * rad * .84, .12, i % 4 ? .34 : .7, gold, t, .026); } };
    dialPaint(0, 12, 28, 5); dialPaint(-30, 6, 0, 4.6); dialPaint(30, 8, -4, 5.2);
    // dial locks on posts by the valves that turn the rings
    const dial = (x, y, z, ry) => { const K = { box: (x, y, z, w, h, d, c, kind, ry = 0, rx = 0, rz = 0) => art.box(x, y, z, w, h, d, c, kind, rx, ry, rz) }; K.box(x, y - 1.6, z, .5, 6, .5, brassD, 'metal'); for (const a of [0, PI / 4]) K.box(x, y + 2.3, z, 2.1, 2.1, .4 - a * .02, brass, 'metal', ry, 0, a); K.box(x, y + 2.3, z, 1.4, 1.4, .5, '#e8e0c8', 'bone', ry, 0, PI / 8); const hand = art.group(x, y + 2.3, z, b => b.box(0, .34, 0, .14, .8, .14, ink, 'metal')); hand.rotation.y = ry; art.anim((dt, t) => { hand.rotation.z = -Math.floor(t) * PI / 6; }); };
    dial(40.2, 8, 3.6, -PI / 2); dial(-38.2, 6, -8, PI / 2);
    for (const f of P.dress) f(art);
    // moth lamps: brass cages with pale moths beating round them
    const moths = [];
    for (const [x, y, z] of [[-10.6, 16, 22], [10.6, 16, 35.6], [-38.4, 10, 6], [39.8, 12, -13], [-9.6, 1, 10], [9.6, 1, -6], [14, 18, -44], [23, 22, 24]]) {
      K.box(x, y + 3.4, z, .1, 5.4, .1, brassD, 'metal'); K.glow(x, y, z, .7, .9, .7, '#fff0a8'); for (const [dx, dz] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]]) K.box(x + dx, y, z + dz, .1, 1.2, .1, brass, 'metal'); K.box(x, y + .7, z, 1.2, .18, 1.2, brass, 'metal'); K.box(x, y - .7, z, 1.1, .16, 1.1, brass, 'metal');
      moths.push([x, y, z]);
    }
    for (const part of [0, 1]) {
      const g = art.group(0, 0, 0, (b, l) => { for (const [i, [x, y, z]] of moths.entries()) for (let k = 0; k < 2; k++) if ((i + k) % 2 === part) { const t = k * 2.1 + i, px = x + Math.sin(t) * 1.3, pz = z + Math.cos(t) * 1.3, py = y + Math.sin(k + i) * .6; b.box(px, py, pz, .14, .14, .34, '#d8c8f0', 'fur', 0, t); for (const e of [-1, 1]) l.box(px + Math.cos(t) * e * .24, py + .08, pz - Math.sin(t) * e * .24, .38, .05, .3, '#e8e0ff', 'plain', 0, t, e * .5); } });
      art.anim((dt, t) => { g.position.y = Math.sin(t * 9 + part * PI) * .14; });
    }
    // coin stacks, tooth gears and jar racks round the floors
    const little = (x, y, z, n, r = .5) => { K.box(x, y - 2.5, z, r * 2.8, .24, r * 2.8, brassD, 'metal'); for (let i = 0; i < n; i++) K.box(x + Math.sin(i * 2) * .08, y - 2.35 + i * .24, z + Math.cos(i * 3) * .08, r * 2, .2, r * 2, i % 2 ? gold : brass, 'metal', i * .4); };
    for (const [x, y, z, n] of [[-10.4, 12, 27, 13], [-10.2, 12, 34.6, 19], [10.2, 12, 23, 9], [24, 18, 24, 11], [40.4, 8, 7, 16], [-38.4, 6, -2, 15], [-38.2, 6, 2.6, 9], [-9.6, -4, -3.6, 20], [-10.4, -4, -1.2, 14]]) little(x, y, z, n);
    for (const [x, y, z, rad] of [[-38.8, 5.4, 10.4, 1.6], [40.4, 7.2, -8, 1.3], [26.4, 17.4, 36.6, 1.2]]) { for (const a of [0, PI / 4]) K.box(x, y, z, rad * 1.6, .6, rad * 1.6, brass, 'metal', a); for (let i = 0; i < 10; i++) K.box(x + Math.sin(i / 10 * TAU) * rad, y, z + Math.cos(i / 10 * TAU) * rad, .4, .54, .4, brass, 'metal', i / 10 * TAU); K.box(x, y + .34, z, .5, .1, .5, ink, 'metal'); }
    const rack = (x, y, z) => { for (const dy of [0, 1.3, 2.6]) { K.box(x, y + dy - .3, z, 1, .16, 3.6, '#6a4a3a', 'wood'); for (let i = 0; i < 4; i++) { K.box(x, y + dy + .14, z - 1.3 + i * .86, .56, .74, .56, ['#2a8a7a', '#6a4ab0', '#3a6aa8'][(i + dy * 3 | 0) % 3], 'metal'); K.box(x, y + dy + .58, z - 1.3 + i * .86, .34, .16, .34, brass, 'metal'); } } for (const e of [-1.8, 1.8]) K.box(x, y - .4, z + e, .24, 8, .24, '#4a3028', 'wood'); };
    rack(42.4, 14, -34); rack(27, 14, -43);
    // crooked coins on the den floor, and jar lanterns along the shelf run
    for (let i = 0; i < 16; i++) K.decal(-30 + (hash(i, 4) - .5) * 7, 0, -32 + (hash(4, i) - .5) * 7, .42, .42, i % 3 ? '#c8a838' : '#7a8a6a', i, .02 + i * .001);
    for (const [x, y, z] of [[-19.6, 0, -43.2], [-10, 4.4, -45.6], [-1, 4.4, -43.2], [8, 1, -45.6]]) { art.box(x, y - 3, z, .5, 8, .5, '#4a3028', 'wood'); art.box(x, y + 1.6, z, 1, 1.3, 1, '#3a6aa8', 'metal'); art.glow(x, y + 1.6, z, .6, .8, 1.04, '#ffe86a'); art.box(x, y + 2.4, z, .6, .3, .6, '#d8a838', 'metal'); }
    // the coin irises at the two gateways
    for (const [x, y, z, yaw] of [[36.4, 18, 30, PI / 2], [40, 14, -30, PI / 2]]) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (let i = 0; i < 24; i++) { const t = i / 24 * TAU, u = Math.cos(t) * 4.3, h = 3.2 + Math.sin(t) * 4.3; K.box(x + c * u, y + h, z - s * u, 1.3, .8, .7, i % 2 ? brass : '#b08a28', 'metal', yaw, 0, t + PI / 2); if (i % 3 === 0) K.glow(x + c * u * 1.14, y + 3.2 + Math.sin(t) * 4.9, z - s * u * 1.14, .34, .34, .34, '#c8a8ff', yaw); }
      K.box(x + c * 4.3, y + 1, z - s * 4.3, .9, 6, .9, brassD, 'metal'); K.box(x - c * 4.3, y + 1, z + s * 4.3, .9, 6, .9, brassD, 'metal');
    }
    for (const [x, y, z, r] of [[0, 13, 28, 8], [-30, 7, 0, 7], [0, -3, 2, 7], [30, 9, -4, 8]]) art.sparkle(x, y, z, r, ['#ffe86a', '#c8a8ff'], .9, .5);
  };
  return map;
})();

/* ================================================================================================
   37  The Mad King's Board: two boards at two heights, rook towers, and a checkered world below
   ================================================================================================ */
const chess = (() => {
  const P = plan();
  const slab = (x, y, z, w, d, skin, o = {}) => P.deck(x, y, z, w, d, { skin, hold: 'none', thick: 1, ...o });
  slab(-32, 6, 32, 10, 10, 'box');                                             // S  box lid
  slab(-18, 0, 8, 18.6, 19.4, 'board');                                            // A  low board
  slab(20, 8, 12, 16, 16, 'yard');                                             // B  rook yard
  slab(6, 14, -20, 21.4, 17.4, 'board');                                           // C  high board
  slab(-22, 24, -26, 10, 10, 'ebony');                                         // T  king tower
  slab(34, 20, -32, 10, 10, 'ivory');                                          // Q  queen turret
  slab(6, 8, 34, 10, 10, 'box');                                               // X  clock desk
  P.room(30, -6, -4, 9, 9, { skin: 'pit', roof: 'flat', h: 4, doors: [{ side: 'e', w: 3.4, h: 3 }, { side: 'w', w: 3.4, h: 3 }] });   // H  captured pit
  const red = { skin: 'runner', under: 'open' };
  P.st('S-A', [[-32, 6, 27.4], [-36, 2.5, 17], [-30, 0, 12], [-26.6, 0, 12]], red);
  P.st('A-B', [[-9.4, 0, 10], [1, 4, 15], [12.4, 8, 12]], red);
  P.st('B-C', [[16, 8, 4.4], [21.5, 11, -6], [19.5, 14, -15.4], [15.4, 14, -16]], red);
  // the bishop's climb: three long diagonals
  P.st('A-C', [[-11, 0, 1], [-11, 0, -3.5], [-4, 4.5, -11], [-15, 9.5, -19], [-6, 14, -26], [-2.4, 14, -26]], { skin: 'ebony', under: 'open' });
  P.st('C-T', [[0, 14, -27.6], [0, 14, -32], [-11, 19, -39], [-23, 24, -37.4], [-22, 24, -30.6]], red);
  // the knight's ladder to the king: long legs and short sideways hops
  P.st('A-T', [[-17, 0, .4], [-17, 0, -5], [-36, 9, -5], [-36, 9, -10], [-18, 16, -10], [-18, 16, -14.8], [-34.5, 22.5, -14.8], [-34.5, 22.5, -19.4], [-27, 24, -19.4], [-23.6, 24, -22]], { skin: 'ivory', under: 'open' });
  P.st('C-Q', [[15.6, 14, -22], [25, 17, -22], [25, 20, -32], [29.4, 20, -32]], { skin: 'ivory', under: 'open' });   // a knight's move
  P.pa('B-n', [[26, 8, 4.4], [29, 8, -9], [36, 8, -9]], { skin: 'yard' });
  P.sp('B-Q', { x: 36, z: -14, r: 5, y0: 8, y1: 20, sweep: 3 * PI, skin: 'ebony', look: 'stairs' });
  P.br('B-Qb', [36, 20, -19], [35, 20, -27.4], { skin: 'ebony' });
  P.pa('B-e', [[27.6, 8, 8], [33.5, 8, 5.5]], { skin: 'yard' });
  // down into the pit: out past the yard, along its flank and back underneath
  P.st('B-H', [[33, 8, 5.6], [40.6, 8, 4.4], [40.6, 1.4, 20], [35.2, 1.4, 20.8], [35.2, -6, 4.4], [37.6, -6, 1.4]], { skin: 'ivory', under: 'open' });
  P.pa('H-e', [[37.5, -6, 1.5], [37.5, -6, -3.4], [34.2, -6, -4]], { skin: 'pit' });
  P.lift('H-C', { x: 23.7, y: -6, z: -4, w: 3.4, d: 3.4, to: [-5.9, 20, -23], shortcut: true, skin: 'box' });
  P.deck(20.2, 14, -27, 1.8, 3.4, { skin: 'ebony', hold: 'none' });
  P.pa('B-X', [[16, 8, 19.6], [14, 8, 30], [10.6, 8, 33]], { skin: 'yard' });
  slab(-12, 7, 37, 5, 5, 'yard');
  P.br('X-S1', [1.4, 8, 35], [-9.8, 7, 37], { skin: 'runner', sag: .2 });
  P.br('X-S2', [-14.2, 7, 37], [-27.4, 6, 34], { skin: 'runner', sag: .2 });
  P.zip('T-S', [-19.2, 24, -22.8], [-30, 6, 29], { shortcut: true });
  P.zip('Q-X', [30.6, 20, -29], [8, 8, 31], { shortcut: true });
  // secrets: behind the king's tower, under the queen's turret, and off the box lid
  P.deck(-33, 24, -26, 4, 4, { skin: 'ebony', hold: 'none', open: true });
  P.br('T-king', [-26.6, 24, -26], [-31.4, 24, -26], { skin: 'ebony' });
  P.deck(-41, 6, 36, 4, 4, { skin: 'box', hold: 'none' });
  P.br('S-nook', [-36.6, 6, 35], [-39.4, 6, 36], { skin: 'runner' });

  // the pieces that stomp, on the two boards (squares by file 0..7, rank 0..7 from the north-west)
  const sq = (ox, oy, oz, size, list) => list.map(([i, j]) => [ox + size * (i + .5), oy, oz + size * (j + .5), size * .5]);
  const stompA = sq(-27, 0, -1, 2.25, [[2, 3], [4, 4], [5, 2], [3, 5], [1, 4], [4, 1], [6, 5], [2, 6], [5, 5], [3, 2]]);
  const stompC = sq(-4, 14, -28, 2, [[3, 3], [5, 4], [6, 2], [4, 1], [2, 4], [7, 5], [5, 6], [3, 2], [8, 3], [4, 5]]);

  P.bump(13, 8, 19.2, 1.4, 2.2, 1); P.bump(26.8, 8, 19, 1.4, 2.2, 1);              // bishop mitres to hide behind
  // chessmen still standing round the rims of both boards, and the heaps of the taken
  const man = (x, y, z, kind, c) => P.prop(x, y, z, 1.3, kind === 'pawn' ? 2.7 : 3.6, 1.3, (art, x, y, z) => {
    const trim = '#e8c86a', S = 1.5, a = { box: (px, py, pz, w, h, d, ...rest) => art.box(x + (px - x) * S, y + (py - y) * S, z + (pz - z) * S, w * S, h * S, d * S, ...rest) };
    stacked([.22, 1, 1, c, 'stone'], [.14, .8, .8, trim, 'metal'], [kind === 'pawn' ? .6 : .9, .42, .42, c, 'stone'], [.14, .72, .72, c, 'stone'])(a, x, y, z);
    const top = y + (kind === 'pawn' ? 1.1 : 1.4);
    if (kind === 'pawn') { a.box(x, top + .3, z, .6, .6, .6, c, 'stone'); a.box(x, top + .3, z, .6, .56, .6, c, 'stone', 0, PI / 4, 0); }
    else if (kind === 'knight') { a.box(x, top + .34, z, .5, .7, .6, c, 'stone', -.2, 0, 0); a.box(x, top + .7, z + .24, .46, .4, .9, c, 'stone', .35, 0, 0); for (const e of [-.16, .16]) a.box(x + e, top + .98, z - .1, .12, .3, .12, c, 'stone'); a.box(x, top + .5, z - .34, .16, .8, .2, trim, 'metal'); }
    else { a.box(x, top + .32, z, .68, .6, .68, c, 'stone', 0, PI / 4, 0); a.box(x, top + .74, z, .42, .3, .42, c, 'stone'); a.box(x, top + .98, z, .18, .22, .18, trim, 'metal'); a.box(x, top + .34, z, .74, .12, .2, trim, 'metal', 0, 0, .6); }
  });
  const IV = '#ece4d0', EB = '#4a4058';
  for (const [x, z, k, c] of [[-23.6, 16.9, 'bishop', IV], [-20.6, 17, 'pawn', IV], [-18.4, 17, 'knight', IV], [-14.8, 17, 'pawn', IV], [-9.2, 16.9, 'bishop', EB], [-26.8, 3, 'pawn', IV], [-26.8, 6.4, 'knight', IV], [-9.2, 2.6, 'pawn', EB], [-9.2, 5.4, 'pawn', EB], [-21, -1, 'knight', EB]]) man(x, 0, z, k, c);
  for (const [x, z, k, c] of [[-1.8, -11.8, 'knight', IV], [1.6, -11.8, 'pawn', IV], [7, -11.8, 'bishop', IV], [12.4, -11.8, 'pawn', IV], [-4, -18, 'pawn', EB], [5, -28.1, 'bishop', EB], [9.4, -28.1, 'pawn', EB], [16, -28.1, 'knight', EB]]) man(x, 14, z, k, c);
  man(29, -6, -7.8, 'pawn', EB); man(33.4, -6, -7.3, 'knight', IV); man(33.4, -6, -.7, 'bishop', EB);
  P.prop(31.6, -6, -7.6, 3, .8, 1.2, (a, x, y, z) => { a.box(x, y + .4, z, 2.4, .7, .7, IV, 'stone', 0, .2, 0); a.box(x + 1.2, y + .42, z + .26, .8, .8, .8, IV, 'stone', .7, .2, 0); a.box(x - 1.1, y + .4, z - .22, .3, .9, 1, '#e8c86a', 'metal', 0, .2, 0); });

  const sites = {
    a: site(-18, 0, 8, 16, 16), b: site(20, 8, 12, 14, 14), c: site(6, 14, -20, 18, 14), top: site(-22, 24, -26, 8, 8),
    lm: site(-22, 24, -29, 4, 2), hide: site(30, -6, -4, 7, 7), npc: site(-30, 6, 29, 2, 2), s0: site(-11, 0, -3, 1, 1), s1: site(-4, 14, -13, 1, 1)
  };
  const map = {
    id: 'chess', name: 'The Mad King’s Board', line: 'He cheats.', cast: 'chess',
    arriveName: 'The split rook', homeHint: 'Walk between the halves of the rook',
    theme: { sky: ['#150f26', '#96809e'], fog: [56, 170], sun: '#ffeede', light: [.92, .86, .98], air: ['#e8e0d0', '#ffd27a'], abyss: { type: 'dark', colors: ['#171022', '#2a2036', '#c8a85a'] } },
    floorY: -18,
    palette: { top: '#c8bca8', side: '#8a7c6c', under: '#564a44', trim: '#e8c86a', pattern: 'stone' },
    skins: {
      board: { top: '#8a7668', side: '#6a4a32', under: '#3e2a1e', trim: '#e8c86a', pattern: 'wood' },
      yard: { top: '#9a988a', side: '#6e6a66', under: '#46423e', trim: '#d8d4c4', pattern: 'brick' },
      box: { top: '#8a5a34', side: '#5a3620', under: '#3a2214', trim: '#e8c86a', pattern: 'wood' },
      ebony: { top: '#453c52', side: '#2e2838', under: '#1c1824', trim: '#c8a85a', pattern: 'stone' },
      ivory: { top: '#e8e0cc', side: '#b8aa90', under: '#7a6e5c', trim: '#fff4d0', pattern: 'stone' },
      runner: { top: '#a8303a', side: '#6a1c2a', under: '#40101a', trim: '#e8c86a', pattern: 'cloth' },
      pit: { top: '#584c58', side: '#3e3442', under: '#261e2a', trim: '#a89878', pattern: 'brick', wall: '#5a4a5c' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [-10, 0, 10], 'A-B', '@b', [16, 8, 5], 'B-C', '@c', [0, 14, -26], 'C-T', [-22, 24, -28], '@top', 'T-king', '~T-king', [-23, 24, -23], '~A-T', [-16, 0, 16], [-10, 0, 10], 'A-B', [14, 8, 14], 'B-X', '@X'],
    start: [-32, 6, 32], exit: [6, 8, 34],
    checkpoints: [[-32, 6, 32], [-18, 0, 8], [20, 8, 12], [6, 14, -20], [-22, 24, -26], [6, 8, 34], [30, -6, -4], [34, 20, -32]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: 18.8, y: 9.5, z: -.9, w: 3, yaw: Math.atan2(5.5, -10.4), needs: ['a', 'b'], any: true }, { id: 'g2', x: -25, y: 24, z: -21, w: 3, yaw: Math.atan2(3.4, -2.6), needs: ['c'] }, { id: 'g3', x: 0, y: 14, z: -30, w: 3, yaw: 0, needs: ['c'] } ],
    volumes: [
      { k: 'strike', site: 'a', squares: stompA, cycle: { period: 3.2, warn: 1.4 }, look: 'piece' },
      { k: 'strike', site: 'c', squares: stompC, cycle: { period: 2.9, warn: 1.3, phase: 1.1 }, look: 'piece' }
    ],
    zones: [{ x: -32, y: 6, z: 31, r: 5, yaw: -PI / 5, pitch: .46, dist: 10 }, { x: -18, y: 0, z: 8, r: 7, yaw: null, pitch: .66, dist: 9.6 }, { x: 6, y: 14, z: -20, r: 7, yaw: null, pitch: .66, dist: 9.6 }],
    secrets: [[-33, 24, -26], [-41, 6, 36], [27.4, -6, -7]],
    chests: [[-33.6, 24, -27], [-41.8, 6, 37], [28, -6, -.6], [37.4, 20, -35]],
    props: ['captured pawn heap', 'rook battlement', 'chess clock', 'bishop mitre', 'king lunch box', 'knight stepping stone'],
    mechanic: { id: 'piece_stomp', family: 'falling strike fixed' },
    find: { id: 'promotion', name: 'The Promotion Square', at: [-25.8, 0, 15.8], r: 1.6, v: 'PUSH', p: { to: [-10.2, 0, .2] } }
  };
  finish(map, [-35.8, 6, 32, PI / 2], [6, 8, 37.6, 0]);
  map.art = art => {
    const K = painter(map, art);
    const ivory = '#ece4d0', ivoryD = '#c8bca4', ebony = '#332c40', ebonyL = '#4a4058', gold = '#e8c86a';
    // the two boards
    const checker = (ox, y, oz, size, nx, nz) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.decal(ox + size * (i + .5), y, oz + size * (j + .5), size - .05, size - .05, (i + j) % 2 ? ebonyL : ivory, 0, .016, 'stone'); };
    checker(-27, 0, -1, 2.25, 8, 8); checker(-4, 14, -28, 2, 10, 8); checker(-27, 24, -31, 2.5, 4, 4); checker(29, 20, -37, 2.5, 4, 4);
    for (const [x, y, z, w, d] of [[-18, 0, 8, 18.2, 18.2], [6, 14, -20, 20.2, 16.2]]) for (const [dx, dz, a, b] of [[0, -d / 2, w, .34], [0, d / 2, w, .34], [-w / 2, 0, .34, d], [w / 2, 0, .34, d]]) K.decal(x + dx, y, z + dz, a, b, gold, 0, .03);
    // a chessman turned on a lathe: [height, radius] pairs from the foot up
    const turned = (x, y, z, slices, col, far) => { let h = y; for (const [tall, rad, c] of slices) { if (far) for (const a of [0, PI / 4]) art.far(x, h + tall / 2 + a * .003, z, rad * 1.8, tall, rad * 1.8, c ?? col, 'stone', 0, a); else K.drum(x, h, z, h + tall, rad, c ?? col, 'stone'); h += tall; } return h; };
    const pawn = (x, y, z, c, s = 1) => { const top = turned(x, y, z, [[.3 * s, .62 * s], [.2 * s, .5 * s], [.8 * s, .26 * s], [.16 * s, .46 * s]], c); K.ball(x, top + .34 * s, z, .36 * s, c, 'stone'); };
    // every floor stands on a turned plinth that goes down to the board far below
    const plinth = (x, z, top, r, c, cd) => { turned(x, -18, z, [[1.6, r * 1.35, cd], [1, r * 1.1], [Math.max(.5, top - -18 - 5.6), r * .62, c], [.8, r * .9, gold], [.6, r * .78, cd], [1.6, r * 1.18]], c); };
    plinth(-32, 32, 4.9, 3.6, '#8a5a34', '#5a3620'); plinth(-18, 8, -1.05, 7, ivoryD, '#8a7c6c'); plinth(20, 12, 6.9, 6, ebonyL, ebony); plinth(6, -20, 12.9, 6.4, ivoryD, '#8a7c6c'); plinth(6, 34, 6.9, 3.4, '#8a5a34', '#5a3620'); plinth(-12, 37, 5.9, 1.8, ebonyL, ebony); plinth(34, -32, 18.9, 3.6, ivory, ivoryD); plinth(30, -4, -7, 3.6, ebonyL, ebony); plinth(-41, 36, 4.9, 1.4, ivoryD, ivory); plinth(-33, -26, 22.9, 1.5, ebonyL, ebony);
    // the king's tower: a rook, with battlements round the platform and a gate in its face
    turned(-22, -18, -26, [[2, 7, ebony], [1.4, 6, gold], [34, 4.4, ebonyL], [1.2, 5.4, gold], [1.4, 6.4, ebony]], ebonyL);
    for (let y = 2; y < 18; y += 6) for (const [dx, dz] of [[4.3, 0], [0, 4.3], [3, 3]]) K.glow(-22 + dx, y, -26 + dz, .7, 1.6, .7, '#ffb347');
    const merlon = (x, y, z, c) => { art.box(x, y + .7, z, 1.3, 1.4, 1.3, c, 'brick'); art.box(x, y + 1.5, z, 1.55, .24, 1.55, gold, 'metal'); };
    for (const [x, z] of [[-27.9, -31.9], [-16.1, -31.9], [-16.1, -20.1], [-16.1, -26]]) merlon(x, 23.4, z, ebony);
    for (const [x, z] of [[28.1, -37.9], [39.9, -37.9], [39.9, -26.1], [34, -38.3]]) merlon(x, 19.4, z, ivory);
    // rook towers at the corners of the boards
    const rook = (x, z, top, r, c, cd) => { turned(x, -18, z, [[1.4, r * 1.3, cd], [top + 18 - 3.2, r * .8, c], [.6, r, gold], [1.2, r * 1.15, cd]], c); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; K.box(x + Math.sin(t) * r * .9, top + .5, z + Math.cos(t) * r * .9, r * .5, 1.1, r * .5, c, 'brick', t); } };
    rook(-28.8, 19.4, 3.4, 1.7, ivory, ivoryD); rook(-7.4, 19.6, 4.4, 1.6, ebonyL, ebony); rook(30, 22, 12, 2, ivory, ivoryD); rook(-6, -8, 17.6, 1.4, ivory, ivoryD); rook(20.4, -36, 19, 1.8, ebonyL, ebony); rook(-7.4, -30.6, 18, 1.5, ebonyL, ebony);
    // THE MAD KING and THE QUEEN, colossal, glaring across the boards from the two far corners
    const oct = (x, y, z, r, h, c, kind = 'stone') => { for (const a of [0, PI / 4]) art.far(x, y + h / 2 + a * .004, z, r * 1.85, h, r * 1.85, c, kind, 0, a); return y + h; };
    const monarch = (x, z, c, cd, eyes, king) => {
      let y = -18;
      for (const [h, r, col] of [[3, 11, cd], [1.6, 9.6, gold], [3, 8.4, c], [2.4, 6.8, c], [3, 5.2, c], [5, 3.9, c], [6, 3, c], [5, 2.6, c], [1.4, 5.6, gold], [1, 4.4, cd], [1, 5.2, c], [2, 2.6, c]]) y = oct(x, y, z, r, h, col, col === gold ? 'metal' : 'stone');
      // the head
      y = oct(x, y, z, 3.6, 1.4, c); y = oct(x, y, z, 4.8, 5.4, c); y = oct(x, y, z, 5.6, 1.2, gold, 'metal');
      const face = Math.atan2(6 - x, 0 - z), fx = Math.sin(face), fz = Math.cos(face), rx = Math.cos(face), rz = -Math.sin(face), ey = y - 3.6;
      for (const e of [-1, 1]) {
        art.glow(x + fx * 5.1 + rx * e * 1.7, ey, z + fz * 5.1 + rz * e * 1.7, 1.7, .9, .3, eyes, 0, face, e * (king ? .34 : -.12));
        art.far(x + fx * 5 + rx * e * 1.8, ey + 1.2, z + fz * 5 + rz * e * 1.8, 2.8, .7, .8, cd, 'stone', 0, face, e * (king ? .42 : -.16));
      }
      art.glow(x + fx * 4.95, ey - 2.2, z + fz * 4.95, king ? 3.4 : 2, .5, .24, '#3a0a14', 0, face, 0);
      for (let i = 0; i < 8; i++) {
        const t = i / 8 * TAU, tall = king ? 2.2 : 3.4 + (i % 2);
        art.far(x + Math.sin(t) * 4.9, y + tall / 2, z + Math.cos(t) * 4.9, 1.3, tall, 1.3, gold, 'metal', 0, t);
        art.glow(x + Math.sin(t) * 4.9, y + tall + .6, z + Math.cos(t) * 4.9, .9, .9, .9, i % 2 ? '#ff3a5a' : '#8ae8ff', 0, t, .785);
      }
      if (king) { y = oct(x, y, z, 3.4, 3, c); art.far(x, y + 4.4, z, 1.8, 9, 1.8, gold, 'metal', 0, face); art.far(x, y + 5.6, z, 7, 1.8, 1.7, gold, 'metal', 0, face); }
      else { y = oct(x, y, z, 3.2, 2.6, c); y = oct(x, y, z, 1.8, 1.4, gold, 'metal'); art.far(x, y + 1.6, z, 3, 3, 3, gold, 'metal', .785, .785); }
    };
    monarch(-46, -47, ebonyL, ebony, '#ff3a3a', true); monarch(50, -42, ivory, ivoryD, '#8ae8ff', false);
    for (const f of P.dress) f(art);
    // the checkered world far below
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) art.far(-60.5 + i * 11, -16.6, -60.5 + j * 11, 11, 1.6, 11, (i + j) % 2 ? '#2c2438' : '#8a7e78', 'stone');
    for (const [x, z, c, cd] of [[-48, 6, ivory, ivoryD], [-44, -12, ivory, ivoryD], [48, -6, ebonyL, ebony], [45, 16, ebonyL, ebony], [-22, -50, ebonyL, ebony], [2, -52, ebonyL, ebony], [24, -48, ivory, ivoryD], [-18, 50, ivory, ivoryD], [24, 48, ebonyL, ebony]]) { const top = turned(x, -18, z, [[1.4, 4, cd], [1, 3.2, gold], [6 + hash(x, z) * 8, 1.7], [1, 3]], c, true); for (const a of [0, PI / 4]) art.far(x, top + 1.8, z, 3.8, 3.6 - a * .02, 3.8, c, 'stone', 0, a); }
    // the taken, spilling down round the pit
    for (let i = 0; i < 22; i++) { const t = i * 2.4, rad = 6.4 + (i % 4), x = 30 + Math.sin(t) * rad, z = -4 + Math.cos(t) * rad, c = i % 2 ? ivory : ebonyL; K.box(x, -13 - (i % 5) * .8, z, 2.6, .9, .9, c, 'stone', t, 0, (i % 3) * .2); K.ball(x + Math.cos(t) * 1.6, -13 - (i % 5) * .8, z - Math.sin(t) * 1.6, .55, c, 'stone'); K.box(x - Math.cos(t) * 1.4, -13 - (i % 5) * .8, z + Math.sin(t) * 1.4, .5, 1.5, 1.5, c, 'stone', t); }
    // bishop mitres for cover on the yard, the king's lunch box, the chess clock
    const mitre = (x, y, z, c, ry) => { K.box(x, y + .4, z, 1.5, .8, 1, c, 'stone', ry); K.box(x, y + 1.15, z, 1.2, .7, .9, c, 'stone', ry); K.box(x, y + 1.7, z, .8, .5, .8, c, 'stone', ry); K.box(x, y + 2.1, z, .4, .4, .6, c, 'stone', ry); K.box(x, y + 1.2, z, .18, 1.5, 1.05, gold, 'metal', ry, 0, .6); };
    for (const [x, z, c] of [[13, 19.2, ivory], [26.8, 19, ebonyL]]) art.group(0, 0, 0, b => { b.box(x, 8.45, z, 1.1, .9, .8, c, 'stone'); b.box(x, 9.2, z, .9, .6, .7, c, 'stone'); b.box(x, 9.7, z, .55, .4, .55, c, 'stone'); b.box(x, 9.2, z, .14, 1.2, .84, gold, 'metal', 0, 0, .6); });
    mitre(-41, 2.6, 2, ivory, .3); mitre(36.5, 8, 16, ebonyL, -.4);
    K.box(-28.6, -.9, 1.8, 1.8, 1.1, 1.2, '#b8282c', 'metal'); K.box(-28.6, -.2, 1.8, 1.9, .34, 1.3, '#e8e0d0', 'metal'); K.box(-28.6, .2, 1.8, .9, .16, .18, gold, 'metal');
    {
      const x = 6, z = 41.2;
      K.box(x, 9.4, z, 9, 4, 1.8, '#5a3620', 'wood'); K.box(x, 11.6, z, 9.4, .5, 2.2, gold, 'metal'); turned(x, -18, z, [[24, 1.4, '#3a2214'], [1.6, 4.4, '#5a3620']], '#5a3620');
      const hands = [];
      for (const e of [-1, 1]) { K.box(x + e * 2.2, 9.6, z - 1, 3.4, 3.4, .2, ivory, 'bone'); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; art.box(x + e * 2.2 + Math.sin(t) * 1.4, 9.6 + Math.cos(t) * 1.4, z - 1.12, .12, .26, .06, ebony, 'plain', 0, 0, -t); } const h = art.group(x + e * 2.2, 9.6, z - 1.16, b => b.box(0, .55, 0, .16, 1.2, .08, '#8a1a2a', 'metal')); hands.push(h); K.box(x + e * 2.2, 12.3, z, 1, .8, 1, gold, 'metal'); }
      art.anim((dt, t) => hands.forEach((h, i) => { h.rotation.z = -(Math.floor(t + i * .5) / 2) * PI / 6 * (i ? 1 : .5); }));
    }
    // horses' heads watching the knight's move
    const horse = (x, y, z, c, ry) => { const cc = Math.cos(ry), ss = Math.sin(ry), at = (a, b) => [x + ss * a, y + b, z + cc * a]; turned(x, -18, z, [[1, 2, c], [y + 18 - 2, .9, c], [1, 1.6, gold]], c); K.box(...at(-.1, 1.3), 1.3, 2.6, 1.6, c, 'stone', ry, -.2); K.box(...at(.6, 2.8), 1.2, 1.5, 2.6, c, 'stone', ry, .35); K.box(...at(-.8, 2.3), .3, 2.4, .8, gold, 'metal', ry, -.25); for (const e of [-.4, .4]) K.box(x + ss * -.2 + cc * e, y + 4, z + cc * -.2 - ss * e, .3, .8, .3, c, 'stone', ry); K.glow(x + ss * 1 + cc * .62, y + 3.1, z + cc * 1 - ss * .62, .08, .24, .3, '#ffb347', ry); };
    horse(28.8, 15, -18.6, ivory, -2.4); horse(21.4, 18, -34.8, ebonyL, .9); horse(20.5, 13, -3.6, ivory, -.6);
    // the two halves of a marble rook at each gateway, with checks spilling out
    for (const [x, y, z, yaw] of [[-36.6, 6, 32, PI / 2], [6, 8, 38.4, 0]]) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (const e of [-1, 1]) { const px = x + c * e * 3.9, pz = z - s * e * 3.9; K.box(px, y + 2.8, pz, 1.5, 6.6, 2, ivory, 'brick', yaw); K.box(px, y - .3, pz, 2, .6, 2.5, ivoryD, 'stone', yaw); K.box(px, y + 6.4, pz, 2.1, .6, 2.6, gold, 'metal', yaw); for (const d of [-.8, .8]) K.box(px + s * d, y + 7.3, pz + c * d, 1.6, 1.2, .8, ivory, 'brick', yaw); K.box(px - c * e * .5, y + 6.9, pz + s * e * .5, .8, .4, 2.2, ivory, 'brick', yaw, 0, e * .4); }
    }
    for (let i = 0; i < 12; i++) K.decal(-33.4 + (i % 4) * .8, 6, 30.6 + (i * 5 % 4) * .8, .7, .7, i % 2 ? ivory : ebony, 0, .03 + (i % 3) * .002);
        // velvet inside the box lid, and the flags of the yard
    K.decal(-32, 6, 32, 8, 8, '#6a1c3a', 0, .014, 'cloth'); K.paintRing(20, 8, 12, 5.6, '#d8d4c4', 30, .26, .02); K.paintRing(20, 8, 12, 2.4, gold, 16, .2, .026);
    // red banners in the grey air
    const banners = [[-40, 22, -30], [-9, 30, -44], [16, 31, -44], [42, 25, -20]];
    const flags = art.group(0, 0, 0, b => { for (const [x, y, z] of banners) { b.box(x, y, z, 4.4, .3, .3, gold, 'metal'); b.box(x, y - 3.6, z, 3.8, 6.8, .18, '#8a1c2c', 'cloth'); b.box(x, y - 3.4, z + .1, 1.4, 1.4, .12, gold, 'metal', 0, 0, .785); for (const e of [-1, 1]) b.box(x + e * .95, y - 7.4, z, 1.7, 1, .18, '#8a1c2c', 'cloth', 0, 0, e * .5); } });
    art.anim((dt, t) => { flags.position.y = Math.sin(t * .6) * .25; });
    for (const [x, y, z, r] of [[-18, 2, 8, 9], [6, 16, -20, 9], [20, 10, 12, 7]]) art.sparkle(x, y, z, r, ['#ffd27a', '#e8e0d0'], .7, .4);
  };
  return map;
})();

/* ================================================================================================
   47  The Boneyard of Gods: walk a fallen god from the hand to the brow, under its ribs, on its spine
   ================================================================================================ */
const boneyard = (() => {
  const P = plan();
  const slab = (x, y, z, w, d, skin, o = {}) => P.deck(x, y, z, w, d, { skin, hold: 'none', thick: .9, ...o });
  slab(-34, 0, 30, 10, 10, 'camp');                                            // S  dig camp
  slab(-12.2, 0, 19.65, 17, 14.9, 'sand');                                            // A  the fallen hand
  slab(22, 8, 16, 16, 16.4, 'sand');                                             // B  rib cage
  slab(14, 16, -18, 18, 16.6, 'bone');                                           // C  skull floor
  slab(-14, 26, -30, 10, 10, 'bone');                                          // T  brow ridge
  slab(-30, 10, -6, 14, 14, 'hip');                                            // V  pelvis bowl
  slab(10, 10, -7, 10, 10, 'hip');                                             // X  spine end
  P.room(34, -6, -6, 9, 9, { skin: 'marrow', roof: 'cave', h: 4, doors: [{ side: 's', w: 3 }, { side: 'w', w: 3.4, h: 3 }] });   // H  marrow nook
  const stair = { skin: 'spine', under: 'open' }, plank = { skin: 'camp', style: 'planks', sag: .25 };
  P.pa('S-A', [[-29.4, 0, 29], [-24.5, 0, 27], [-19.6, 0, 23]], { skin: 'camp' });
  P.st('A-B', [[-4.4, 0, 19], [5, 4, 23.5], [14.4, 8, 17]], { ...stair, w: 2.6, rail: 'none' });   // the spine ridge
  P.st('A-V', [[-11, 0, 13.4], [-11, 4, 1], [-12, 7, -7], [-23.4, 10, -4]], stair);
  P.st('S-V', [[-34, 0, 25.4], [-39.5, 5, 13], [-33, 10, .6]], { skin: 'camp', under: 'open' });
  P.br('V-C1', [-23.4, 10, -11], [-9.8, 13, -11.4], plank);
  P.disc(-8, 13, -11.4, 2.6, { skin: 'hip', hold: 'none' });
  P.br('V-C2', [-6.2, 13, -11.6], [5.4, 16, -12], plank);
  P.st('B-C', [[27, 8, 8.4], [21.5, 16, -10.4]], stair);
  P.pa('C-n', [[5.6, 16, -13.8], [1.8, 16, -17.8], [2, 16, -36.1]], { skin: 'bone' });
  P.sp('C-T', { x: -2, z: -36, r: 4, y0: 16, y1: 26, a0: PI / 2, sweep: 3 * PI, skin: 'spine', look: 'stairs' });
  P.br('C-Tb', [-6, 26, -36], [-9.4, 26, -33], { skin: 'spine' });
  // up the god's arm: two long bones with a knuckle to rest on, then the shoulder
  P.st('V-T', [[-25, 10, -12.6], [-25, 10, -19.6], [-39, 16, -24], [-36, 20.4, -36], [-22.4, 26, -33.4], [-17.6, 26, -30.4]], { skin: 'spine', under: 'open' });
  P.pa('B-e', [[29.6, 8, 8.4], [31.6, 8, 4.5]], { skin: 'sand' });
  // down to the marrow nook: two rope ladders off the rib cage, ledge to ledge
  P.deck(34.2, 8, 4.5, 4.6, 3.4, { skin: 'spine', hold: 'none' });
  P.lad('B-H1', { x: 36.8, z: 4.5, y0: 1, y1: 8, yaw: PI / 2, style: 'rope' });
  P.deck(39.3, 1, 4.5, 4.4, 7, { skin: 'spine', hold: 'none' });
  P.lad('B-H2', { x: 39.3, z: 8.2, y0: -6, y1: 1, yaw: 0, style: 'rope' });
  P.deck(39.3, -6, 10.4, 4.4, 4.2, { skin: 'marrow', hold: 'none' });
  P.pa('H-n', [[39, -6, 10.4], [36, -6, 7], [36, -6, 0], [35, -6, -2.6]], { skin: 'marrow' });
  P.lift('H-C', { x: 27.7, y: -6, z: -7, w: 3.4, d: 3.4, to: [-3, 22, -7], shortcut: true, skin: 'spine' });
  P.deck(26.9, 16, -14, 1.2, 3.4, { skin: 'bone', hold: 'none' });
  P.lad('C-X', { x: 12, z: -10, y0: 10, y1: 16, yaw: 0, style: 'rope' });
  P.br('X-B', [14.6, 10, -4], [18, 8, 8.4], plank);
  P.zip('T-A', [-14, 26, -26], [-31, 0, 27], { shortcut: true });
  // the finds: inside the eye socket behind the brow, and under the see-saw that dips when you walk out on it
  P.st('T-eye', [[-14, 26, -34.6], [-14, 23, -41]], { skin: 'spine', under: 'open', w: 2.6 });
  P.deck(-14, 23, -42.6, 5, 3.4, { skin: 'spine', hold: 'none' });
  P.deck(-9, 0, 31.6, 3.4, 9, { id: 'seesaw', skin: 'rib', hold: 'none', tilt: { max: .5, by: 'weight', pivot: 'n' } });
  P.deck(-9, -4.5, 38.2, 5, 4.4, { skin: 'marrow', hold: 'none' });
  P.pad(-7.4, -4.5, 39.4, [-10, 0, 23], { kind: 'spring' });              // the way back up: the plank has swung away
  // a great bone see-saw from the pelvis, rocking about its middle, out to a perch
  P.deck(-40.8, 10, -6, 7.6, 3, { id: 'rocker', skin: 'rib', hold: 'none', tilt: { max: .12, by: 'weight', axis: 'x' } });

  // bones and dig gear round the rims: knuckles on the hand, broken ribs in the cage, skull lamps at the brow
  const knuckle = (x, y, z, h) => P.prop(x, y, z, .96, h, .96, stacked([.45, .96, .96, '#b8a888', 'bone'], [h - .95, .6, .6, '#e6dcc0', 'bone', .4], [.5, .9, .9, '#e6dcc0', 'bone', .8]));
  const stub = (x, y, z, e) => P.prop(x, y, z, 1, 2.8, 1, (a, x, y, z) => { a.box(x, y + .25, z, 1, .5, 1, '#8a7a60', 'bone'); a.box(x - e * .08, y + 1.15, z, .56, 1.5, .56, '#e6dcc0', 'bone', 0, 0, e * .1); a.box(x - e * .2, y + 2.3, z, .4, .9, .4, '#f0e8d0', 'bone', 0, .5, e * .25); });
  const skullLamp = (x, y, z) => P.prop(x, y, z, 1.1, 2, 1.1, (a, x, y, z) => { stacked([.7, .7, .7, '#6a4428', 'wood'], [.8, 1.05, .95, '#e6dcc0', 'bone'], [.3, .7, .7, '#e6dcc0', 'bone'])(a, x, y, z); for (const e of [-.24, .24]) a.glow(x + e, y + 1.15, z + .49, .28, .3, .05, '#ffb347'); a.glow(x, y + 2.02, z, .3, .4, .3, '#ffd27a'); });
  const crateB = (x, y, z, s) => P.prop(x, y, z, s, s, s, stacked([s * .86, s, s, '#a87c52', 'wood'], [s * .14, s * .7, s * .7, '#d8c498', 'cloth', .5]));
  knuckle(-20.1, 0, 13.3, 2.6); knuckle(-20.1, 0, 26.3, 1.8); knuckle(-15, 0, 26.6, 1.3); knuckle(-4.3, 0, 26.3, 2.2); knuckle(-4.3, 0, 13.3, 1.6);
  stub(14.55, 8, 23.6, -1); stub(29.45, 8, 23.6, 1); stub(14.55, 8, 12, -1); stub(29.45, 8, 17.5, 1); stub(22, 8, 23.6, 1);
  skullLamp(5.6, 16, -10.6); skullLamp(22.4, 16, -25.6); skullLamp(5.6, 16, -25.6);
  crateB(-38.2, 0, 26.2, 1.2); crateB(-38.3, 0, 27.6, .9); crateB(-30, 0, 34.2, 1.1);
  P.prop(30.8, -6, -3, 1.6, 1.4, 2, (a, x, y, z) => { for (let i = 0; i < 6; i++) a.box(x + (hash(i, 2) - .5) * .4, y + .18 + i * .17, z + (hash(2, i) - .5) * .9, 1.2 - i * .12, .26, .3, i % 2 ? '#e6dcc0' : '#b8a888', 'bone', 0, i * 1.1, 0); a.box(x, y + 1.2, z, .5, .45, .45, '#f0e8d0', 'bone'); });
  P.prop(30.4, -6, -9.6, 1, 1.8, 1, both(stacked([.7, .9, .9, '#5e2e28', 'stone'], [.9, .5, .5, '#e6dcc0', 'bone']), lamp(1.7, .44, '#ff9a5a')));

  const sites = {
    a: site(-12, 0, 20, 16, 13), b: site(22, 8, 16, 14, 14), c: site(14, 16, -18, 16, 14), top: site(-14, 26, -30, 8, 8),
    lm: site(14, 16, -25, 4, 2), hide: site(34, -6, -6, 7, 7), npc: site(-31, 0, 28, 2, 2), s0: site(-4.8, 0, 19, 1, 1), s1: site(14.4, 8, 17, 1, 1)
  };
  const map = {
    id: 'boneyard', name: 'The Boneyard of Gods', line: 'Something worshipped here fell very far.', cast: 'boneyard',
    arriveName: 'The rib tunnel', homeHint: 'Walk through the ribs',
    theme: { sky: ['#38182c', '#eca862'], fog: [52, 160], sun: '#ffdcaa', light: [1, .84, .68], air: ['#e8c890', '#fff0d8'], abyss: { type: 'cloud', colors: ['#7a4a34', '#b87a4c', '#eab878'] } },
    floorY: -18,
    palette: { top: '#d8b078', side: '#a0704a', under: '#6a442e', trim: '#f4e8c8', pattern: 'sand' },
    skins: {
      sand: { top: '#d4a46c', side: '#9a6a44', under: '#62402a', trim: '#f4e0b8', pattern: 'sand' },
      camp: { top: '#a87c52', side: '#6e4a30', under: '#442c1c', trim: '#e8c890', pattern: 'wood' },
      bone: { top: '#d8cbaa', side: '#b8a888', under: '#7a6a52', trim: '#fff4dc', pattern: 'bone' },
      spine: { top: '#e0d4b4', side: '#a8967a', under: '#6c5c46', trim: '#fff6e0', pattern: 'bone' },
      hip: { top: '#c4b090', side: '#8a765c', under: '#564634', trim: '#f4e8c8', pattern: 'stone' },
      rib: { top: '#ece2c4', side: '#b4a284', under: '#74644c', trim: '#c8823c', pattern: 'bone' },
      marrow: { top: '#8a4a3a', side: '#5e2e28', under: '#3a1a18', trim: '#e8c890', pattern: 'crack', wall: '#6e3830' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [-5, 0, 19], 'A-B', '@b', 'B-C', '@c', [5.6, 16, -13.8], 'C-n', 'C-T', 'C-Tb', '@top', 'T-eye', '~T-eye', [-10, 26, -31], '~C-Tb', '~C-T', '~C-n', [12, 16, -13], '~C-X', '@X'],
    start: [-34, 0, 30], exit: [10, 10, -7],
    checkpoints: [[-34, 0, 30], [-12, 0, 20], [22, 8, 16], [14, 16, -18], [-14, 26, -30], [-30, 10, -6], [10, 10, -7], [34, -6, -6]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: 24.4, y: 11.8, z: .5, w: 3, yaw: Math.atan2(-5.5, -18.8), needs: ['a', 'b'], any: true }, { id: 'g2', x: -7.6, y: 26, z: -34.6, w: 3, yaw: Math.atan2(-3.4, 3), needs: ['c'] }, { id: 'g3', x: -20.6, y: 26, z: -32.3, w: 3, yaw: Math.atan2(4.8, 3), needs: ['c'] }],
    zones: [{ x: -34, y: 0, z: 30, r: 5, yaw: -PI / 4, pitch: .44, dist: 10 }, { x: 14, y: 16, z: -18, r: 7, yaw: null, pitch: .56, dist: 9.8 }, { x: -12, y: 0, z: 20, r: 6, yaw: null, pitch: .58, dist: 9.4 }],
    secrets: [[-14, 23, -42.8], [-9, -4.5, 39], [37, -6, -8.6]],
    chests: [[-15.6, 23, -43], [-10.6, -4.5, 39.4], [37.2, -6, -3.2], [-43.4, 10, -6]],
    props: ['giant finger bone', 'rib see-saw', 'sun disc', 'brush and pick camp', 'rib chime', 'god skull'],
    mechanic: { id: 'seesaw', family: 'weight tilt' },
    find: { id: 'earring', name: 'A God’s Lost Earring', at: [31.6, -6, -8.6], r: 1.8, v: 'PUSH', p: { to: [37, -6, -3.4] } }
  };
  finish(map, [-37.8, 0, 30, PI / 2], [6, 10, -7, PI / 2]);
  map.art = art => {
    const K = painter(map, art);
    const bn = '#e6dcc0', bnD = '#b8a888', bnS = '#8a7a60', sand = ['#a8744a', '#94603c', '#b88456', '#7e4e32'];
    for (const f of P.dress) f(art);
    const bbox = (x, y, z, w, h, d, c = bn, ry = 0, rz = 0, rx = 0) => K.box(x, y, z, w, h, d, c, 'bone', ry, rx, rz);
    // a long bone from p to q: a shaft with knuckled ends
    const long = (p, q, t, c = bn) => { K.beam(p, q, t, c, 'bone'); for (const e of [p, q]) K.ball(e[0], e[1], e[2], t * .82, c === bn ? bnD : c, 'bone'); };
    // rock stacks under every floor
    for (const [x, z, w, d, top] of [[-34, 30, 9, 9, -.9], [-12, 20, 14, 12, -.9], [22, 16, 13, 13, 7.1], [-30, -6, 12, 12, 9.1], [10, -7, 6, 6, 9.1], [34, -6, 9, 9, -6.6], [-9, 38.2, 4, 3.6, -5.4]]) K.crag(x, z, w, d, top, -18, sand, 'stone', { grain: 5.4, step: 3.8, taper: .18 });
    K.crag(15, -20, 14, 12, 15.1, -18, ['#b8a888', '#a08e70', '#8a7a60'], 'bone', { grain: 5.2, step: 4, taper: .3, round: true });
    K.crag(-14, -30, 7, 7, 25.1, -18, ['#b8a888', '#a08e70', '#8a7a60'], 'bone', { grain: 5, step: 4.6, taper: -.2, round: true });
    // THE LANDMARK: the vast skull, leaning out behind the brow, with lamplight in its sockets
    const sk = (x, y, z, w, h, d, c = bn, a = 0) => art.far(x, y, z, w, h, d, c, 'bone', 0, 0, a);
    sk(0, 36, -57, 34, 20, 12); sk(0, 46.5, -57, 28, 4, 11, '#f0e8d0'); sk(0, 50, -57.5, 19, 3.4, 10, '#f0e8d0'); sk(0, 24, -57, 30, 6, 11);        // the dome
    for (const e of [-1, 1]) {
      sk(e * 19, 33, -56.5, 6, 18, 9, bnD); sk(e * 17.5, 21, -53, 7, 7, 10, bn, e * -.25);                                                       // temples and cheeks
      sk(e * 14.5, 12.5, -51.5, 5.4, 14, 6, bnD, e * .12); sk(e * 12, 3.5, -50, 6, 6, 7);                                                          // the hinge of the jaw
      // a socket: a deep dark hollow, a ring of bone, and a lamp inside
      art.far(e * 9.4, 34, -50.9, 10.4, 9.4, .5, '#1c1018', 'stone'); art.far(e * 9.4, 34, -50.8, 8.4, 11.4, .4, '#1c1018', 'stone');
      for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; sk(e * 9.4 + Math.cos(t) * 5.9, 34 + Math.sin(t) * 5.9, -50.3, 2.6, 2, 2.2, i % 2 ? bn : '#f0e8d0', t + PI / 2); }
    }
    for (const e of [-1, 1]) { sk(e * 14.6, 44, -56.6, 7.4, 7.4, 11.4, bn, PI / 4); sk(e * 10, 48.4, -56.8, 5, 5, 9.6, '#f0e8d0', PI / 4); sk(e * 17.4, 41, -56.4, 4.6, 7, 9, bnD, e * .5); }   // the round of the crown
    for (let i = -3; i <= 3; i++) sk(i * 4.4, 41.2 - Math.abs(i) * .25, -50.8, 4.7, 2.4, 1.4, i % 2 ? bn : '#f4ecd4', -i * .05);                                        // the heavy brow
    for (const [y, w] of [[26.4, 1.8], [24.4, 3.4], [22.4, 5]]) art.far(0, y, -50.8, w, 2.1, 1, '#1c1018', 'stone');                             // the nose
    for (let i = -6; i <= 6; i++) { sk(i * 2.1, 18.4 - Math.abs(i) * .12, -51.4, 1.8, 3.8, 2, i % 2 ? '#f4ecd4' : bn); sk(i * 2.1, 10.2 + Math.abs(i) * .1, -50.6, 1.7, 3.4, 2, i % 2 ? bn : '#f4ecd4'); }
    sk(0, 21, -55, 26, 3, 8, bnD); sk(0, 6.4, -53, 28, 5, 8); sk(0, 3, -51, 20, 3, 6, bnD); art.far(0, 14.4, -55, 24, 9, 3, '#24141c', 'stone');
    for (let i = 0; i < 9; i++) sk(-7 + hash(i, 3) * 15, 39 + hash(3, i) * 9, -50.8, .34, 3 + hash(i, i) * 3, .3, bnS, (hash(i, 9) - .5) * 1.6);   // cracks
    for (const [y, rr] of [[-2, 9], [-12, 12]]) { sk(0, y, -58, rr * 2, 10, 10, '#8a7a60'); }
    const lamps = art.group(0, 34, -50.4, (b, l) => { for (const e of [-1, 1]) { l.box(e * 9.4, 0, 0, 3, 4.2, .2, '#ffb347'); l.box(e * 9.4, -.3, .12, 1.6, 2.6, .2, '#ffe8a0'); b.box(e * 9.4, 3.4, .2, .4, 3, .3, '#4a3020'); for (const d of [-1.8, 1.8]) b.box(e * 9.4 + d, 0, .25, .3, 5, .3, '#4a3020'); } });
    art.anim((dt, t) => { lamps.scale.y = 1 + Math.sin(t * 7) * .025 + Math.sin(t * 2.3) * .04; });
    art.sparkle(-9.4, 34, -49.6, 1.6, ['#ffd27a', '#fff0c0'], 6, .8); art.sparkle(9.4, 34, -49.6, 1.6, ['#ffd27a', '#fff0c0'], 6, .8);
    // the ribs, curving up and over the rib cage from both sides, and the great spine above them
    for (const z of [9.5, 16, 22.5]) {
      for (const e of [-1, 1]) {
        const pts = [[22 + e * 10, -2, z], [22 + e * 11.6, 8, z], [22 + e * 11, 14.6, z], [22 + e * 7.6, 19.4, z], [22 + e * 2.4, 21.4, z]];
        for (let i = 0; i + 1 < pts.length; i++) { K.beam(pts[i], pts[i + 1], 1.15 - i * .14, i % 2 ? bn : '#f0e8d0', 'bone'); K.ball(...pts[i + 1], .62 - i * .07, bnD, 'bone'); }
      }
      K.box(22, 21.8, z, 3, 2.2, 2.6, bnD, 'bone'); K.box(22, 23.4, z, .9, 1.8, 1.6, bn, 'bone');
    }
    K.beam([22, 21.6, 6], [22, 21.6, 26], 1.1, bn, 'bone');
    // the spine: vertebrae under the ridge you walk, and stepping down from the pelvis to the skull
    const vert = (x, y, z, s, ry) => { bbox(x, y, z, 2.6 * s, 1.2 * s, 1.5 * s, bn, ry); bbox(x, y - .9 * s, z, 1.3 * s, .9 * s, 1.1 * s, bnD, ry); for (const e of [-1, 1]) bbox(x + Math.cos(ry) * e * 1.7 * s, y - .1, z - Math.sin(ry) * e * 1.7 * s, 1.1 * s, .6 * s, .7 * s, bnD, ry, e * .3); };
    for (let i = 0; i <= 9; i++) { const u = i / 9, x = u < .5 ? -4.4 + u * 18.8 : 5 + (u - .5) * 18.8, z = u < .5 ? 19 + u * 9 : 23.5 - (u - .5) * 13, y = u * 8 - 1.3; vert(x, y, z, 1, u < .5 ? 1.13 : 2.18); K.box(x, (y - 2 - 18) / 2 - .6, z, .7, y + 16, .7, bnS, 'bone'); }
    for (let i = 0; i < 6; i++) vert(-25 + i * 7, -7 + Math.sin(i) * 1.4, -2 - i * 2.6, 1.6, 1.9);
    // the fallen hand: four fingers and a thumb curled round the palm, outside the floor
    for (const [x, z, dz] of [[-17.6, 12, -1], [-13, 12, -1], [-7.6, 12, -1]]) { const k = [[x, -1.4, z + .4], [x, .2, z - 3.6], [x + .3, 3.4, z - 6.4], [x + .5, 7.2, z - 5.8]]; if (x < -12) for (let i = 0; i < 3; i++) long(k[i], k[i + 1], 1.5 - i * .32); }
    for (let i = 0; i < 3; i++) { const k = [[-21.6, -1.4, 24], [-24, .4, 20], [-24.6, 3.6, 16.6], [-23, 6.6, 15]]; long(k[i], k[i + 1], 1.5 - i * .3); }
    for (let i = 0; i < 3; i++) { const k = [[-4, -1.6, 12.4], [-1, -.4, 9], [1.8, 1.4, 8], [4.2, 2.6, 9.6]]; long(k[i], k[i + 1], 1.4 - i * .3); }
    K.paintRing(-12, 0, 20, 4.6, '#a86a3c', 30, .3, .016); K.paintRing(-12, 0, 20, 2.4, '#a86a3c', 18, .24, .02); for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; K.decal(-12 + Math.sin(t) * 3.5, 0, 20 + Math.cos(t) * 3.5, .24, 1.8, '#a86a3c', t, .024); }
    // the pelvis bowl under its floor, two great wings of hip bone
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const t = i / 5; K.box(-30 + e * (7.6 + Math.sin(t * PI) * 2.6), 2 + t * 6.8, -6 - 6 + t * 3, 1.4, 1.8, 6 + Math.sin(t * PI) * 4, i % 2 ? bn : bnD, 'bone', e * (.3 - t * .2), 0, e * -.35); }
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; bbox(-30 + Math.sin(t) * 8.4, 7.6, -6 + Math.cos(t) * 8.4, 3, 1.3, 1.2, i % 2 ? bn : bnD, t); }
    long([-43.8, -18, -6], [-40.8, 8.2, -6], 1.5, bnD); long([-33, -18, 3], [-30, 7, -4], 2.2, bnD); long([10, -18, -7], [12, 7.6, -7], 2, bnD);
    // the rib cage floor: the god's own sun, inlaid in old gold
    for (const [r, c, w] of [[5.6, '#e8b84a', .34], [3.4, '#8a5a2c', .5], [1.6, '#e8b84a', 1]]) K.paintRing(22, 8, 16, r, c, Math.round(r * 6), w, .03 + r * .001);
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; K.decal(22 + Math.sin(t) * 4.5, 8, 16 + Math.cos(t) * 4.5, i % 2 ? .3 : .6, i % 2 ? 1.2 : 1.9, '#e8b84a', t, .05); }
    // the skull floor: the carving of a round table with no head
    K.paintRing(14, 16, -18, 4.4, '#8a5a3c', 34, .34, .016); K.paintRing(14, 16, -18, 6, '#8a5a3c', 40, .16, .02);
    for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; const x = 14 + Math.sin(t) * 5.2, z = -18 + Math.cos(t) * 5.2; K.decal(x, 16, z, .9, .9, '#8a5a3c', t + PI / 4, .024); K.decal(x, 16, z, .4, .4, '#e8c890', t, .03); }
    for (let i = -5; i <= 5; i++) { if (Math.abs(i) < 2) continue; bbox(14 + i * 1.75, 15, -27.6, 1.1, 2.6, .9, i % 2 ? '#f4ecd4' : bn); }
    // rib chimes hung along the skull floor's east edge
    const chimes = art.group(24, 19.6, -20, (b) => { b.box(0, .2, 0, .3, .3, 9, '#6a4428', 'wood'); for (let i = 0; i < 7; i++) { const h = 1.1 + (i % 3) * .45; b.box(0, -h / 2, -3.6 + i * 1.2, .08, h, .08, '#c8823c', 'cloth'); b.box(0, -h - .55, -3.6 + i * 1.2, .3, 1.2, .3, bn, 'bone'); } });
    for (const z of [-25, -15]) K.box(24, 14.5, z, .5, 11, .5, '#6a4428', 'wood');
    art.anim((dt, t) => { chimes.rotation.z = Math.sin(t * 1.4) * .07; });
    // sun discs on posts round the rib cage
    for (const [x, y, z, ry] of [[13, 8, 7.4, .7], [31.4, 8, 23, -2.4], [13.2, 8, 25.6, 2.4]]) { K.box(x, y - 1, z, .4, 6, .4, '#6a4428', 'wood'); for (const a of [0, PI / 4]) K.box(x, y + 2.6, z, 2, 2, .22 - a * .02, '#d8a838', 'metal', ry, 0, a); K.glow(x + Math.sin(ry) * .16, y + 2.6, z + Math.cos(ry) * .16, 1.1, 1.1, .06, '#fff0b0', ry, 0, PI / 8); }
    // trodden sand and old marks: ruts round the rib cage, the socket the hip once turned in
    K.paintRing(-30, 10, -6, 4.6, '#6e563e', 30, .5, .016); K.paintRing(-30, 10, -6, 2.6, '#e0cca4', 18, .34, .02); K.paintRing(-30, 10, -6, 1, '#6e563e', 8, .5, .024);
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU + .3; K.decal(-30 + Math.sin(t) * 5.8, 10, -6 + Math.cos(t) * 5.8, .3, 1.6, '#e0cca4', t, .026); }
    for (const [x, y, z, w, d] of [[22, 8, 16, 14, 14], [-12, 0, 20, 14, 12], [-30, 10, -6, 12, 12], [14, 16, -18, 16, 14], [-14, 26, -30, 8, 8], [10, 10, -7, 8, 8]]) for (let i = 0; i < 22; i++) { const px = x + (hash(i, x, y) - .5) * w, pz = z + (hash(z, i, y) - .5) * d, k = hash(i, y, x); K.decal(px, y, pz, .16 + k * .34, .16 + hash(k, i) * .5, k > .5 ? '#f4e4c0' : '#8a6444', k * 3, .02 + (i % 5) * .002, 'bone'); }
    for (const [dx, dz, ry] of [[-3, -3.4, .4], [3.6, 1, -.5], [-1.4, 4, .1]]) for (let i = 0; i < 5; i++) K.decal(22 + dx + Math.sin(ry) * i * .9, 8, 16 + dz + Math.cos(ry) * i * .9, .34, .5, '#8a5a38', ry + (i % 2 ? .3 : -.3), .018);
    // the dig camp: tents, a rope grid, lamps, brushes and picks, and a half-dug tooth
    const tent = (x, y, z, c, ry) => { for (const e of [-1, 1]) K.box(x + Math.cos(ry) * e * .95, y + 1.3, z - Math.sin(ry) * e * .95, .18, 3.2, 3.4, c, 'cloth', ry, 0, e * .62); K.box(x, y + 2.8, z, .18, .18, 3.8, '#5a3a22', 'wood', ry); K.glow(x - Math.sin(ry) * 1.6, y + .7, z - Math.cos(ry) * 1.6, .4, .5, .1, '#ffb347', ry); };
    for (const [x, z, c, ry] of [[-43, 33, '#d8c498', .2], [-35, 39.6, '#b8563c', 1.7]]) { K.crag(x, z, 5.6, 5.6, -.4, -10, sand, 'stone', { grain: 4 }); K.box(x, -.2, z, 5.4, .4, 5.4, '#d4a46c', 'sand'); tent(x, 0, z, c, ry); }
    for (let i = -1; i <= 1; i++) { K.decal(-34 + i * 2.6, 0, 30, .07, 8, '#e8d8b0', 0, .022); K.decal(-34, 0, 30 + i * 2.6, 8, .07, '#e8d8b0', 0, .026); }
    for (const [x, y, z] of [[-38.6, 0, 26], [-29.6, 0, 34.4], [-24.6, 10, .4], [6, 10, -2.6], [29.6, 8, 8.8]]) { K.box(x, y + .7, z, .18, 1.6, .18, '#5a3a22', 'wood'); K.box(x, y + 1.6, z, .5, .5, .5, '#3a2a1a', 'metal'); K.glow(x, y + 1.6, z, .36, .36, .54, '#ffd27a'); }
    K.box(-38.2, .2, 33.6, 1.6, .16, .2, '#8a5a32', 'wood', .5); K.box(-37.6, .26, 33.9, .3, .3, .9, '#8a8a96', 'metal', .5); K.box(-31, .14, 25.8, .9, .2, .4, '#8a5a32', 'wood', -.6); K.box(-31.5, .14, 26.1, .34, .18, .5, '#e8d8a0', 'fur', -.6);
    // the marrow nook's glow, and smaller bones strewn far below in the sand haze
    for (let i = 0; i < 7; i++) K.glow(31 + hash(i, 2) * 6.4, -5.2 - hash(2, i), -9.6 + (i % 2) * .1, .26, .4 + hash(i, 1) * .6, .26, '#ff9a5a');
    for (let i = 0; i < 26; i++) { const x = (hash(i, 11) - .5) * 100, z = (hash(11, i) - .5) * 100, t = hash(i, 5) * PI, l = 2 + hash(5, i) * 5; art.far(x, -15.4, z, l, .9, .9, bnS, 'bone', 0, t, hash(i, 8) * .3); for (const e of [-1, 1]) art.far(x + Math.cos(t) * e * l / 2, -15.4, z - Math.sin(t) * e * l / 2, 1.4, 1.3, 1.4, '#a08e70', 'bone', 0, t); }
    for (let i = 0; i < 20; i++) { const t = i / 20 * TAU, d = 52 + hash(i, 4) * 10, x = Math.sin(t) * d, z = Math.cos(t) * d; if (z < -40 && Math.abs(x) < 34) continue; const h = 6 + hash(4, i) * 18; art.far(x, -18 + h / 2, z, 11, h, 11, sand[i % 4], 'stone', 0, t); art.far(x, -18 + h + 1.4, z, 7, 2.8, 7, sand[(i + 1) % 4], 'stone', 0, t + .5); }
    for (const [x, y, z, r] of [[-12, 1, 20, 8], [22, 9, 16, 8], [14, 17, -18, 8], [-30, 11, -6, 7]]) art.sparkle(x, y, z, r, ['#f0d8a8', '#ffffff'], 1, .2);
  };
  return map;
})();

/* ================================================================================================
   57  Stairs to Nowhere: an impossible house with its rooms taken apart and hung in a pink dusk
   ================================================================================================ */
const stairs = (() => {
  const P = plan();
  const landing = (x, y, z, w, d, skin, o = {}) => P.deck(x, y, z, w, d, { skin, hold: 'none', thick: .6, ...o });
  landing(0, 8, 36, 12, 8, 'now');                                             // S  doorstep
  landing(-26, 0, 14, 16, 14, 'now');                                          // A  now landing
  landing(26, 16, 12, 14, 16, 'upside');                                       // B  upside gallery
  landing(-18, 24, -20, 18, 14, 'memory');                                     // C  the kitchen as it was
  landing(12, 34, -30, 10, 10, 'door');                                        // T  the top door
  landing(-34, 16, -24, 10, 10, 'door');                                       // X  lamp door
  P.disc(2, 12, 0, 8, { r0: 3.2, skin: 'loop', hold: 'none' });                // L  the loop well
  P.room(30, -6, 34, 9, 9, { skin: 'cupboard', roof: 'flat', h: 4, doors: [{ side: 'n', w: 3.4, h: 3 }] });    // H  cupboard under
  const fly = { rail: 'none', under: 'open' };
  P.st('S-A', [[-5.6, 8, 36], [-20, 4, 34], [-26, 0, 23], [-26, 0, 20.6]], { ...fly, skin: 'now' });
  P.st('A-L', [[-18.4, 0, 12], [-5, 6, 15], [-10, 12, 1], [-5.2, 12, 1]], { ...fly, skin: 'flight' });
  P.st('L-B', [[9.4, 12, .6], [19.4, 16, 8]], { ...fly, id: 'q_swapA', skin: 'flight', when: { flag: 'then', on: false, secs: .8 } });
  P.st('S-B-then', [[5.6, 8, 35], [22, 12, 33], [24, 16, 19.6]], { ...fly, id: 'q_swapB', skin: 'then', when: { flag: 'then', on: true, secs: .8 } });
  P.pa('L-n', [[-.6, 12, -6], [-3, 12, -9.8]], { skin: 'loop' });
  P.sp('L-C', { x: -3, z: -14, r: 4.5, y0: 12, y1: 24, sweep: 3.5 * PI, skin: 'flight', look: 'stairs' });
  P.br('L-Cb', [-7.4, 24, -14], [-9.6, 24, -16], { skin: 'memory' });
  P.pa('C-n', [[-9.4, 24, -26], [-5.5, 24, -33.2]], { skin: 'memory' });
  // the stair that cannot be: climb round a square and finish by walking across the top of where you began
  P.st('C-T', [[-5.5, 24, -33.2], [5, 27.6, -33.2], [5, 31, -43], [-9, 34, -43], [-9, 34, -36], [9, 34, -29]], { skin: 'flight', under: 'open' });
  P.st('X-L', [[-32, 16, -19.4], [-24, 14, -6], [-10, 12, -6], [-4.2, 12, -3.4]], { skin: 'flight', under: 'open', rail: 'right' });
  P.deck(-28, 16, -24, 2.2, 3.4, { skin: 'door', hold: 'none' });
  P.lad('C-X', { x: -27, z: -24, y0: 16, y1: 24, yaw: -PI / 2 });
  // lifts, each with a step beside it for its call post
  P.lift('L-T', { x: 6, y: 12, z: -12, w: 3.5, d: 3.5, to: [6, 22, -11], skin: 'door' });
  P.deck(6, 12, -8.4, 3, 3.7, { skin: 'loop', hold: 'none' });           // the neck out to it, where the gate stands
  P.deck(8.6, 12, -12, 1.8, 3.5, { skin: 'loop', hold: 'none' }); P.deck(14.6, 34, -23, 1.8, 3.5, { skin: 'door', hold: 'none' });
  P.lift('H-B', { x: 30, y: -6, z: 27.5, w: 3.4, d: 3.4, to: [-3, 22, -5.5], skin: 'door' });
  P.deck(32.3, -6, 27.5, 1.2, 3.4, { skin: 'cupboard', hold: 'none' }); P.deck(29.3, 16, 22, 1.4, 3.4, { skin: 'upside', hold: 'none' });
  // the doorways: blue-lit ones go where they look, the violet-lit one changes its mind when the hourglass turns
  P.add({ k: 'door', a: [5.4, 8, 39], ayaw: PI, b: [30.6, 16, 18.6], byaw: PI, color: '#8ae8ff' });                         // S - B
  P.add({ k: 'door', a: [22, 16, 5], ayaw: 0, b: [-12, 24, -13.8], byaw: PI, color: '#c89aff', alt: { flag: 'then', b: [33, 24, -16], byaw: -PI / 2 } });   // B - C
  P.add({ k: 'door', a: [-33.2, 0, 9], ayaw: PI / 2, b: [33.6, -6, 34], byaw: -PI / 2, color: '#ffd27a' });                  // A - H
  P.add({ k: 'door', a: [16.2, 34, -27], ayaw: -PI / 2, b: [-4.8, 8, 39], byaw: PI / 2, color: '#ff9ad0', oneWay: true, shortcut: true });   // T - S
  P.zip('B-A', [20.4, 16, 18.4], [-20, 0, 19], { shortcut: true });
  P.zip('X-S', [-33, 16, -28], [-3.6, 8, 34], { shortcut: true });             // a washing line home from the lamp door
  // the landing that is only there "then", with its own door home, and two odder nooks
  P.deck(31, 24, -16, 6, 6, { skin: 'then', hold: 'none' });
  P.add({ k: 'door', a: [28.6, 24, -16], ayaw: PI / 2, b: [1.6, 12, 6.4], byaw: 0, color: '#c89aff', oneWay: true });
  P.st('T-behind', [[12, 34, -34.6], [12, 31, -41]], { skin: 'door', under: 'open', w: 2.6 });
  P.deck(12, 31, -42.6, 5, 3.4, { skin: 'door', hold: 'none' });
  P.br('A-nook', [-33.6, 0, 18], [-37.8, 0, 18], { skin: 'then', sag: 0 });
  P.deck(-40, 0, 18, 5, 5, { skin: 'then', hold: 'none' });

  P.walks['S-B-then'].flag = 'then';
  P.walks['B-C'] = { kind: 'door', a: [22, 16, 5], from: [22, 16, 8] };
  P.walks['S-B'] = { kind: 'door', a: [5.4, 8, 39], from: [3, 8, 37] };
  P.walks['A-H'] = { kind: 'door', a: [-33.2, 0, 9], from: [-30, 0, 9] };
  P.walks['T-S'] = { kind: 'door', a: [16.2, 34, -27], from: [12, 34, -27] };
  // the house's own furniture, left on the landings and under the stairs
  const clock = (x, y, z) => P.prop(x, y, z, 1.1, 3.4, .9, (a, x, y, z) => { stacked([.4, 1.1, .9, '#5a3424', 'wood'], [1.5, .7, .6, '#8a5636', 'wood'], [1.1, 1.1, .8, '#8a5636', 'wood'], [.3, .8, .7, '#5a3424', 'wood'])(a, x, y, z); a.glow(x, y + 2.45, z + .42, .66, .66, .04, '#fff0d8'); a.box(x, y + 2.57, z + .46, .06, .3, .02, '#2a1c30'); a.box(x + .12, y + 2.45, z + .46, .28, .06, .02, '#2a1c30'); a.glow(x, y + 1.1, z + .31, .2, .2, .04, '#ffd27a'); });
  const seat = (x, y, z, c, ry) => P.prop(x, y, z, 1.3, 1.9, 1.3, (a, x, y, z) => { const s = Math.sin(ry), k = Math.cos(ry); a.box(x, y + .7, z, 1, .18, 1, c, 'wood', 0, ry, 0); a.box(x - s * .42, y + 1.3, z - k * .42, 1, 1.1, .16, c, 'wood', 0, ry, 0); for (const [dx, dz] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) a.box(x + k * dx + s * dz, y + .34, z - s * dx + k * dz, .14, .68, .14, c, 'wood', 0, ry, 0); a.box(x, y + .86, z, .8, .14, .8, '#c8506a', 'cloth', 0, ry, 0); });
  const books = (x, y, z, n) => P.prop(x, y, z, .92, n * .26, .92, (a, x, y, z) => { for (let i = 0; i < n; i++) a.box(x, y + i * .26 + .12, z, .9, .24, .7, ['#c8506a', '#4a8ab0', '#d8a83a', '#6a5aa8'][i % 4], 'cloth', 0, i * .7, 0); });
  const standP = (x, y, z) => P.prop(x, y, z, 1, 2.6, 1, (a, x, y, z) => { a.box(x, y + .35, z, .8, .7, .8, '#4a6a90', 'metal'); for (const [dx, c] of [[-.2, '#ff5a6a'], [.22, '#ffd23a']]) { a.box(x + dx, y + 1.3, z, .1, 1.5, .1, '#2a1c30', 'wood', 0, 0, -dx * .8); a.box(x + dx * 1.7, y + 1.9, z, .34, .9, .34, c, 'cloth', 0, 0, -dx * .8); } });
  clock(-29, 0, 7.45); seat(-23, 0, 7.3, '#8a5636', .3); books(-19, 0, 7.6, 6); books(-33.4, 0, 14.4, 4);
  standP(32.65, 16, 9.6); books(32.65, 16, 13.4, 7); seat(19.34, 16, 14, '#4a6a90', PI / 2); clock(19.4, 16, 18.2);
  seat(-25.8, 24, -14.4, '#8a5636', 2.3); seat(-22.6, 24, -13.3, '#8a5636', PI); clock(-15.4, 24, -26.5); books(-10, 24, -20.6, 9);
  P.prop(-24.8, 24, -14.2, 1.3, 1.1, 1.1, (a, x, y, z) => { a.box(x, y + 1, z, 1.3, .16, 1.1, '#a86838', 'wood'); a.box(x, y + .5, z, .2, 1, .2, '#683c24', 'wood'); a.glow(x, y + 1.18, z, .24, .2, .24, '#fff0b0'); });
  P.prop(26.8, -6, 37.2, 1.8, 1.3, 1.4, stacked([.9, 1.8, 1.3, '#6a3a5a', 'wood'], [.4, 1.9, 1.4, '#c8a85a', 'metal']));
  books(26.4, -6, 34.4, 6); seat(26.6, -6, 31.4, '#8a5636', PI / 2);
  P.prop(33.4, -6, 30.8, .9, 2.8, .9, (a, x, y, z) => { for (const [dx, tilt] of [[-.2, .14], [.2, -.1]]) { a.box(x + dx, y + 1.5, z, .12, 2.6, .12, '#8a5636', 'wood', 0, 0, tilt); a.box(x + dx - tilt * 1.3, y + .3, z, .5, .6, .3, '#d8a860', 'fur'); } });

  const sites = {
    a: site(-26, 0, 14, 14, 13), b: site(26, 16, 12, 12, 14), c: site(-18, 24, -20, 14, 12), top: site(12, 34, -30, 8, 8),
    lm: site(12, 34, -33, 4, 2), hide: site(30, -6, 34, 7, 7), npc: site(3, 8, 34.4, 2, 2), s0: site(-5.8, 8, 36, 1, 1), s1: site(-26, 0, 20.8, 1, 1)
  };
  const map = {
    id: 'stairs', name: 'Stairs to Nowhere', line: 'You have been here before. Find out when.', cast: 'stairs',
    arriveName: 'The folding stair', homeHint: 'Walk under the folded stair',
    theme: { sky: ['#1e083e', '#e8729a'], fog: [52, 165], sun: '#ffd8e8', light: [.96, .82, 1], air: ['#ffffff', '#ffb0e0'], abyss: { type: 'stars', colors: ['#14062c', '#3a1258', '#ffd0f0'] } },
    floorY: -18,
    palette: { top: '#d8c8f0', side: '#8a70c0', under: '#4c3878', trim: '#ffe8b0', pattern: 'stone' },
    skins: {
      now: { top: '#c4b4e4', side: '#7a60b4', under: '#44306e', trim: '#ffe8b0', pattern: 'stone' },
      flight: { top: '#e0d2f8', side: '#9a80d0', under: '#5a448c', trim: '#ffffff', pattern: 'brick' },
      then: { top: '#e8a860', side: '#a86838', under: '#683c24', trim: '#fff0c0', pattern: 'wood' },
      upside: { top: '#8ab0c8', side: '#4a6a90', under: '#2c3c60', trim: '#e0f4ff', pattern: 'wood' },
      memory: { top: '#c88a5a', side: '#8a4a38', under: '#4e2822', trim: '#ffd8a0', pattern: 'wood' },
      loop: { top: '#a88ad8', side: '#6a4aa8', under: '#3a2668', trim: '#c8fff0', pattern: 'stone' },
      door: { top: '#f0e4d0', side: '#a898c0', under: '#5c4c7c', trim: '#ffd27a', pattern: 'stone' },
      cupboard: { top: '#7a5a48', side: '#4e3630', under: '#2e1e22', trim: '#d8a878', pattern: 'wood', wall: '#5e4440' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [-18.4, 0, 12], 'A-L', [-1, 12, 6], [6, 12, 2], 'L-B', '@b', 'B-C', '@c', 'C-n', 'C-T', '@top', '~C-T', '~C-n', [-24, 24, -24], '~C-X', '@X'],
    start: [0, 8, 36], exit: [-34, 16, -24],
    flags: ['then'],
    switches: [{ flag: 'then', k: 'bell', at: [-32.4, 0, 19], mode: 'toggle' }],
    checkpoints: [[0, 8, 36], [-26, 0, 14], [26, 16, 12], [-18, 24, -20], [12, 34, -30], [2, 12, 5.6], [-34, 16, -24], [30, -6, 34]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: -1.8, y: 12, z: -7.9, w: 3, yaw: Math.atan2(-2.4, -3.8), needs: ['a', 'b'], any: true }, { id: 'g2', x: 6, y: 12, z: -8.8, w: 3, yaw: 0, needs: ['c'] }, { id: 'g3', x: -4, y: 34, z: -34.1, w: 3, yaw: Math.atan2(18, 7), needs: ['c'] } ],
    zones: [{ x: 0, y: 8, z: 36, r: 5, yaw: PI / 6, pitch: .5, dist: 9.8 }, { x: 2, y: 12, z: 0, r: 8, yaw: null, pitch: .7, dist: 9.6 }, { x: 12, y: 34, z: -30, r: 5, yaw: 0, pitch: .42, dist: 9.4 }],
    secrets: [[12, 31, -42.8], [31.6, 24, -16], [-40, 0, 18]],
    chests: [[10.4, 31, -43], [33, 24, -18.2], [-41.4, 0, 19.4], [33, -6, 37]],
    props: ['hourglass post', 'child height marks', 'hanging chair', 'memory pad', 'ceiling umbrella stand', 'lamp door'],
    mechanic: { id: 'loop_doors', family: 'loop doors' },
    find: { id: 'third_time', name: 'The Third Time Round', at: [2, 12, 5.6], r: 1.8, v: 'WIND', p: { center: [2, 12, 0], turns: 3 } }
  };
  finish(map, [0, 8, 39.8, PI], [-38.4, 16, -24, PI / 2]);
  map.art = art => {
    const K = painter(map, art);
    const lav = '#c8b4ee', lavD = '#8a70c0', lavS = '#5a448c', cream = '#f4e8d8', gold = '#ffd27a', wood = '#8a5636';
    // every landing hangs on a broken-off piece of the house below it
    const stub = (x, y, z, w, d, c) => { for (const [k, dy, h] of [[.82, -1.5, 1.8], [.6, -3.2, 1.6], [.36, -4.7, 1.4]]) K.box(x, y + dy, z, w * k, h, d * k, c, 'brick'); for (let i = 0; i < 5; i++) K.box(x + (hash(i, x) - .5) * w * .7, y - 5.6 - hash(x, i) * 4, z + (hash(i, z) - .5) * d * .7, .5 + hash(i, 2) * .9, .5 + hash(2, i) * .9, .5 + hash(i, 3), c, 'brick', i, i * .7, i * .3); };
    stub(0, 8, 36, 12, 8, lavD); stub(-26, 0, 14, 16, 14, lavD); stub(26, 16, 12, 14, 16, '#4a6a90'); stub(-18, 24, -20, 18, 14, '#8a4a38'); stub(12, 34, -30, 10, 10, '#a898c0'); stub(-34, 16, -24, 10, 10, '#a898c0'); stub(2, 12, -5.6, 5, 4, lavS); stub(-40, 0, 18, 5, 5, '#a86838'); stub(31, 24, -16, 6, 6, '#a86838');
    // a flight of loose steps, going any way it likes (scenery only)
    const flight = (x, y, z, ry, n, rise, w, c, far = false, roll = 0) => {
      const sx = Math.sin(ry), sz = Math.cos(ry);
      for (let i = 0; i < n; i++) {
        const px = x + sx * i * 1.25, py = y + i * rise, pz = z + sz * i * 1.25;
        if (far) { art.far(px, py, pz, w, .5, .9, c, 'brick', 0, ry, roll); art.far(px, py + .3, pz, w + .2, .12, .5, '#fff0f8', 'plain', 0, ry, roll); }
        else { K.box(px, py, pz, w, .4, 1.1, c, 'brick', ry); K.box(px, py - .45, pz, w * .7, .5, .7, tone(c, .7), 'brick', ry); }
      }
    };
    // a doorframe hung in the air with its own lit doorway
    const frame = (x, y, z, ry, w, h, c, glow, far = false) => {
      const cc = Math.cos(ry), ss = Math.sin(ry), put = far ? art.far : K.box;
      for (const e of [-1, 1]) put(x + cc * e * (w / 2 + .3), y + h / 2, z - ss * e * (w / 2 + .3), .6, h + .2, .6, c, 'wood', ...(far ? [0, ry] : [ry]));
      put(x, y + h + .35, z, w + 1.4, .6, .8, c, 'wood', ...(far ? [0, ry] : [ry])); put(x, y - .2, z, w + 1.4, .4, 1, c, 'wood', ...(far ? [0, ry] : [ry]));
      art.glow(x, y + h / 2, z, w, h, .12, glow, 0, ry);
    };
    // THE LANDMARK: the small door at the top of all the stairs, under a lantern the size of a room
    for (const e of [-1, 1]) { art.box(12 + e * 2.1, 36.2, -35.4, .8, 4.6, .8, wood, 'wood'); art.glow(12 + e * 1.66, 36, -35.4, .1, 3.8, .3, '#ffd8a0'); art.box(12 + e * 2.1, 33.6, -35.4, 1.1, .6, 1.1, '#c8a85a', 'metal'); }
    art.box(12, 38.8, -35.4, 5.6, .7, 1, wood, 'wood'); art.box(12, 39.4, -35.4, 4.4, .5, .9, '#c8a85a', 'metal'); art.glow(12, 38.4, -35.4, 3.2, .1, .3, '#ffd8a0');
    art.box(12.2, 36, -37.4, 3.1, 4, .24, wood, 'wood', 0, -.9, 0);                       // the door, standing open
    for (const [y, w] of [[40.4, .5], [41.2, .34]]) art.box(12, y, -35.4, w, .9, w, '#3a2a30', 'metal');
    const lantern = art.group(12, 44, -35.4, (b, l) => {
      for (const a of [0, PI / 4]) l.box(0, 0, 0, 3, 3.6, 3 - a * .02, a ? '#ffd27a' : '#fff0b0', 0, a, 0);
      for (const [dx, dz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) b.box(dx, 0, dz, .34, 4.4, .34, '#c8a85a', 'metal');
      for (const [y, w] of [[2.3, 4.6], [-2.3, 4.2]]) b.box(0, y, 0, w, .4, w, '#c8a85a', 'metal');
      b.box(0, 3.2, 0, 3, 1.4, 3, '#6a3a5a', 'roof', 0, PI / 4, 0); b.box(0, 4.2, 0, 1.4, 1, 1.4, '#6a3a5a', 'roof', 0, PI / 4, 0); b.box(0, 5.2, 0, .4, 1.2, .4, '#c8a85a', 'metal');
    });
    art.anim((dt, t) => { lantern.rotation.y = Math.sin(t * .7) * .25; const k = 1 + Math.sin(t * 2.2) * .03; lantern.scale.set(k, k, k); });
    art.sparkle(12, 44, -33.4, 3, ['#fff0b0', '#ffd27a'], 8, .3);
    for (const f of P.dress) f(art);
    // round it the whole stair goes up in a ring, too big to be true
    for (let i = 0; i < 46; i++) {
      const t = -2.45 + i * .107, R = 17, x = 12 + Math.sin(t) * R, y = 39 + Math.cos(t) * R, z = -54;
      art.far(x, y, z, 2.7, 1.1, 5, i % 2 ? lav : cream, 'brick', 0, 0, -t); art.far(x - Math.sin(t) * 1.1, y - Math.cos(t) * 1.1, z, 1.9, 1.3, 3.6, lavD, 'brick', 0, 0, -t);
      if (i % 9 === 4) art.glow(x + Math.sin(t) * 1.2, y + Math.cos(t) * 1.2, z + 2.6, .8, .8, .2, gold, 0, 0, .785 - t);
    }
    flight(-4, 20, -54, PI / 2, 22, .55, 4, lav, true); flight(28, 14, -53, -PI / 2, 26, .5, 3.4, lavD, true); flight(46, 2, -40, 0, 28, .8, 4, lav, true); flight(-52, 4, -6, 0, 24, .9, 4, lavD, true); flight(-50, 40, 30, PI, 30, -.8, 3.6, lav, true); flight(48, 40, 30, PI, 24, -1.1, 3.4, cream, true, PI); flight(-30, -8, -52, PI / 2, 40, .25, 5, lavD, true); flight(52, -6, -34, 0, 46, .1, 5, lavD, true); flight(-24, 46, -52, PI / 2, 26, -.3, 3, cream, true, PI);
    for (const [x, y, z, ry, c] of [[-46, 24, -34, .9, '#8ae8ff'], [44, 30, -38, -.8, '#ff9ad0'], [-50, 6, 34, 1.8, gold], [50, 8, 4, -1.6, '#c89aff'], [-8, 8, -52, 0, gold], [34, 46, -48, -.3, '#8ae8ff']]) frame(x, y, z, ry, 3, 4.6, lavS, c, true);
    // the rest of the house, in pieces: room corners with lit windows, chimneys, a bath, a stopped clock
    const chunk = (x, y, z, ry, c, lit) => {
      const cc = Math.cos(ry), ss = Math.sin(ry), at = (a, b, d) => [x + cc * a + ss * d, y + b, z - ss * a + cc * d], put = (a, b, d, w, h, t, col, kind = 'brick') => art.far(...at(a, b, d), w, h, t, col, kind, 0, ry);
      put(0, 4, -3.4, 10, 8, .8, c); put(-4.6, 4, 0, .8, 8, 6, tone(c, .82)); put(0, -.4, 0, 10.6, .8, 7.6, wood, 'wood'); put(.4, 8.6, -1, 11, .7, 5.4, '#6a3a5a', 'roof'); put(.4, 9.6, -2, 11, 1.4, 2.6, '#7a4466', 'roof'); put(3.4, 11.2, -2.6, 1.4, 3, 1.4, '#8a4a44');
      for (const a of [-1.8, 2.2]) { art.glow(...at(a, 4.4, -2.9), 2, 2.6, .12, lit, 0, ry); put(a, 4.4, -2.8, .2, 2.6, .16, wood, 'wood'); put(a, 4.4, -2.8, 2, .2, .16, wood, 'wood'); }
      for (let i = 0; i < 6; i++) put((hash(i, x) - .5) * 9, -1.6 - hash(x, i) * 3, (hash(i, z) - .5) * 5, .7 + hash(i, 1), .6 + hash(1, i), .8, tone(c, .7));
    };
    chunk(-44, 14, -40, .7, '#b07a94', '#ffd27a'); chunk(46, 20, -26, -1, '#8a7ab8', '#ffe8a0'); chunk(-50, 28, 8, 1.6, '#a86a6a', '#ffd27a'); chunk(48, -4, 24, -1.9, '#7a8ab8', '#c8f0ff'); chunk(-42, -10, 40, 2.4, '#8a6aa8', '#ffd27a'); chunk(20, -12, -50, 0, '#a87a8a', '#ffd27a');
    { const x = 40, y = 40, z = 2; for (const [dx, dy, dz, w, h, d] of [[0, 0, 0, 7, .6, 3.4], [-3.4, 1.4, 0, .6, 2.6, 3.4], [3.4, 1.1, 0, .6, 2, 3.4], [0, 1.2, -1.6, 7, 2.2, .5], [0, 1.2, 1.6, 7, 2.2, .5]]) art.far(x + dx, y + dy, z + dz, w, h, d, cream, 'stone', 0, 0, .14); for (const e of [-2.6, 2.6]) art.far(x + e, y - .8, z, .7, 1.2, 2.6, gold, 'metal', 0, 0, .14); art.sparkle(x - 1, y + 2.6, z, 2.4, ['#c8f0ff', '#ffffff'], 5, .5); }
    { const x = -30, y = 44, z = -50; art.far(x, y, z, 9, 9, .8, wood, 'wood'); art.far(x, y, z - .02, 9, 9, .76, wood, 'wood', 0, 0, PI / 4); art.glow(x, y, z + .5, 7, 7, .1, '#fff0d8'); art.glow(x, y, z + .5, 7, 7, .08, '#fff0d8', 0, 0, PI / 4); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; art.far(x + Math.sin(t) * 3.6, y + Math.cos(t) * 3.6, z + .66, .34, .9, .1, '#2a1c30', 'plain', 0, 0, -t); } art.far(x, y + 1.4, z + .72, .4, 3.2, .1, '#2a1c30'); art.far(x + 1.1, y - .5, z + .72, 2.4, .5, .1, '#2a1c30', 'plain', 0, 0, -.4); }
    // small drifting stairs near the landings
    for (const [i, x, y, z, ry, rise] of [[0, 13, 2, 26, .6, .5], [1, -42, 8, -2, 0, .7], [2, 40, 6, -4, PI, .6], [3, -16, 34, -42, 1.9, .5], [4, 24, 30, -6, -.7, -.5], [5, -14, -8, 2, 1.2, .5]]) { const g = art.group(x, y, z, b => { for (let k = 0; k < 7; k++) { b.box(Math.sin(ry) * k * 1.1, k * rise, Math.cos(ry) * k * 1.1, 2.4, .4, 1, i % 2 ? lav : cream, 'brick', 0, ry, 0); b.box(Math.sin(ry) * k * 1.1, k * rise - .45, Math.cos(ry) * k * 1.1, 1.6, .5, .7, lavD, 'brick', 0, ry, 0); } }); art.anim((dt, t) => { g.position.y = y + Math.sin(t * .5 + i * 2) * .7; }); }
    // the doorstep: a mat, two boot prints, and the folded stair over the way in and the way home
    K.decal(0, 8, 37.6, 3.6, 1.8, '#8a3a4a', 0, .02, 'cloth'); K.decal(0, 8, 37.6, 2.8, 1.1, gold, 0, .026, 'cloth');
    const folded = (x, y, z, yaw) => {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (let i = 0; i <= 14; i++) { const u = (i - 7) * .6, h = 7.4 - Math.abs(i - 7) * .62; K.box(x + c * u, y + h, z - s * u, .9, .34, 1.3, i % 2 ? cream : lav, 'brick', yaw); if (i % 2 === 0) K.glow(x + c * u, y + h - .3, z - s * u, .3, .14, 1.36, gold, yaw); }
      for (const e of [-4.3, 4.3]) { K.box(x + c * e, y + 1, z - s * e, .8, 5.4, 1, lavD, 'brick', yaw); K.glow(x + c * e, y + 3.9, z - s * e, .5, .5, .5, gold, yaw); }
    };
    folded(0, 8, 40.6, 0); folded(-39.4, 16, -24, PI / 2);
    // the now landing: a doorpost ruled with a child's height, the hourglass, paper stars
    K.box(-34.8, 2.4, 14, .8, 6.4, 1.2, wood, 'wood'); for (let i = 0; i < 9; i++) K.box(-34.34, .5 + i * .42, 14.1 - (i % 3 ? .2 : 0), .06, .08, i % 3 ? .5 : .9, cream); K.glow(-34.3, 3.9, 13.8, .06, .36, .36, '#ff9ad0');
    const hourglass = (x, y, z) => { const K = { box: (x, y, z, w, h, d, c, kind) => art.box(x, y, z, w, h, d, c, kind), glow: (x, y, z, w, h, d, c) => art.glow(x, y, z, w, h, d, c) }; K.box(x, y - .9, z, .7, 2.6, .7, lavD, 'brick'); for (const h of [.5, 2.6]) K.box(x, y + h, z, 1.6, .24, 1.6, '#c8a85a', 'metal'); for (const [dx, dz] of [[-.65, -.65], [.65, -.65], [-.65, .65], [.65, .65]]) K.box(x + dx, y + 1.55, z + dz, .14, 2.1, .14, '#c8a85a', 'metal'); for (const [h, w, c] of [[.8, 1.1, '#e8b060'], [1.2, .7, '#e8b060'], [1.55, .24, '#ffd8a0'], [1.9, .7, '#c8f0ff'], [2.3, 1.1, '#c8f0ff']]) K.glow(x, y + h, z, w, .34, w, c); };
    hourglass(-35.3, 0, 19.6);
    K.paintRing(-26, 0, 14, 4.8, gold, 30, .2, .02); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; K.decal(-26 + Math.sin(t) * 4.2, 0, 14 + Math.cos(t) * 4.2, .2, .8, gold, t, .024); } K.decal(-26, 0, 12, .24, 3.8, '#ffffff', 0, .03); K.decal(-24.9, 0, 14, .24, 2.6, '#ffffff', PI / 2, .034);
    // the upside gallery: its floor has memory pads, its furniture hangs over your head
    for (const [x, z, c] of [[22.4, 9, '#8affea'], [29.4, 13.6, '#ffd0f0'], [23.6, 17, '#fff0a0']]) { K.paintRing(x, 16, z, 1.2, c, 14, .24, .03, true); K.paintRing(x, 16, z, .5, c, 8, .18, .036, true); }
    const chair = (b, x, y, z, ry, c) => { const cc = Math.cos(ry), ss = Math.sin(ry); b.box(x, y, z, 1.2, .2, 1.2, c, 'wood', 0, ry, 0); b.box(x - ss * .5, y - .7, z - cc * .5, 1.2, 1.3, .18, c, 'wood', 0, ry, 0); for (const [dx, dz] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]]) b.box(x + cc * dx + ss * dz, y + .6, z - ss * dx + cc * dz, .16, 1.1, .16, c, 'wood', 0, ry, 0); };
    const roofed = art.group(0, 0, 0, (b, l) => {
      b.box(25, 27, 10, 6, .4, 4, wood, 'wood'); for (const [dx, dz] of [[-2.7, -1.7], [2.7, -1.7], [-2.7, 1.7], [2.7, 1.7]]) b.box(25 + dx, 25.9, 10 + dz, .35, 2, .35, wood, 'wood');
      chair(b, 20.5, 26.4, 8, 1.6, '#b86a4a'); chair(b, 29.6, 26.2, 12.4, -1.5, '#b86a4a');
      b.box(31, 27, 17, 1.2, .2, 1.2, '#c8a85a', 'metal', 0, 0, 0); b.box(31, 26, 17, .7, 1.8, .7, '#4a6a90', 'metal'); for (const [dx, c] of [[-.22, '#ff5a6a'], [.24, '#ffd23a']]) { b.box(31 + dx, 24.8, 17, .1, 1.4, .1, '#2a1c30', 'wood', 0, 0, dx); b.box(31 + dx * 2.2, 24.6, 17, .5, .7, .5, c, 'cloth', 0, 0, dx); }
      b.box(26, 27.3, 17, 7, .12, 5, '#a8486a', 'cloth'); b.box(26, 27.2, 17, 5.6, .12, 3.8, gold, 'cloth');
      l.box(25, 26.6, 10, .5, .5, .5, '#fff0b0');
    });
    art.anim((dt, t) => { roofed.position.y = Math.sin(t * .4) * .2; });
    for (const [x, y, z] of [[34.8, 20, 6], [-8, 32, -8]]) { const g = art.group(x, y, z, b => { b.box(0, 5, 0, .08, 8.6, .08, '#e8d8ff', 'metal'); chair(b, 0, 0, 0, 0, '#c87a5a'); }); g.rotation.z = Math.PI; art.anim((dt, t) => { g.rotation.x = Math.sin(t * .8 + x) * .14; g.rotation.z = Math.PI + Math.sin(t * .6 + z) * .12; }); }
    // the kitchen as it was: its wall, the stove with one pot, a window full of snow, onions
    for (let i = 0; i < 9; i++) { if (i === 6 || i === 7) continue; art.box(-26 + i * 2, 26.2, -27.6, 2.02, 5.4, .7, i % 2 ? '#c87a58' : '#b86a4c', 'brick'); }
    for (let i = 0; i < 9; i++) art.box(-26 + i * 2, 29.2, -27.7, 2.2, .6, 1.2, '#5a3428', 'wood');
    art.box(-23, 25, -28.6, 3.4, 2, 1.6, '#3a3444', 'metal'); art.glow(-23, 24.7, -27.76, 1.6, .9, .06, '#ff8a3a'); K.drum(-23, 26, -28.8, 27.2, 1, '#4a4a5a', 'metal'); art.box(-23, 27.34, -28.8, 1.7, .16, 1.7, '#6a6a7a', 'metal'); art.box(-23, 30.6, -28.8, .7, 3, .7, '#3a3444', 'metal'); art.smoke(-23, 27.6, -28.4, ['#fff0e0', '#e8d8d0'], 3); art.fire(-23, 24.3, -27.6, ['#ff8a3a', '#ffd23a'], .6);
    art.box(-17, 26.6, -27.2, 3.4, 3, .2, '#5a3428', 'wood'); art.glow(-17, 26.6, -27.08, 2.8, 2.4, .08, '#8ab0ff'); art.box(-17, 26.6, -27, .16, 2.4, .08, '#5a3428'); art.box(-17, 26.6, -27, 2.8, .16, .08, '#5a3428'); art.sparkle(-17, 27.6, -26.8, 1.3, ['#ffffff'], 10, -.6);
    for (let i = 0; i < 5; i++) art.box(-20.4 + i * .3, 28 - i * .34, -27.1, .34, .34, .34, i % 2 ? '#d8a04a' : '#b87a3a', 'plain', 0, i);
    art.box(-27.7, 26, -19, .7, 5, 3, '#b86a4c', 'brick'); art.box(-27.3, 27, -19, .2, 1.6, 2, '#e8c890', 'wood');
    K.decal(-18, 24, -20, 9, 6.4, '#8a3a4a', 0, .016, 'cloth'); K.decal(-18, 24, -20, 7.4, 4.8, '#c87a58', 0, .022, 'cloth'); K.decal(-18, 24, -20, 5.8, 3.2, '#8a3a4a', 0, .028, 'cloth');
    art.sparkle(-18, 29, -20, 8, ['#ffffff', '#e0e8ff'], 5, -.7);
    // the loop well: rings of light sinking into it
    K.paintRing(2, 12, 0, 6.6, '#c8fff0', 36, .14, .02); K.paintRing(2, 12, 0, 4.1, '#c8fff0', 24, .14, .02);
    const rings = [0, 1, 2].map(n => art.group(2, 10 - n * 4, 0, (b, l) => { for (let i = 0; i < 18; i++) { const t = i / 18 * TAU; l.box(Math.sin(t) * (2.7 - n * .5), 0, Math.cos(t) * (2.7 - n * .5), .6, .14, .14, ['#c8fff0', '#c89aff', '#ff9ad0'][n], 'plain', 0, t, 0); } }));
    art.anim((dt, t) => rings.forEach((g, n) => { g.position.y = 10.5 - ((t * 1.6 + n * 4) % 12); g.rotation.y = t * (n % 2 ? .5 : -.5); }));
    // the cupboard under the stairs: a sloping ceiling of treads and one bare bulb
    for (let i = 0; i < 6; i++) K.box(27 + i * 1.2, -1.2 + i * .5, 34, 1.3, .4, 9, i % 2 ? lav : lavD, 'brick');
    art.box(30, -1.6, 34, .06, 1.2, .06, '#2a1c30'); art.glow(30, -2.3, 34, .4, .5, .4, '#fff0b0');
    for (const [x, y, z, r] of [[-26, 1, 14, 7], [26, 17, 12, 7], [0, 9, 36, 5], [2, 13, 0, 8]]) art.sparkle(x, y, z, r, ['#ffffff', '#ffb0e0'], .8, .4);
  };
  return map;
})();

export const MAPS = { rave, river_gorge: gorge, shadow_mint: mint, chess, boneyard, stairs };
