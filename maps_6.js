// Packet 6 of the story map catalog: shrine, river_falls, shadow_citadel, clock, eyes, mammoth.
// Each map is solid land (terrain.js) plus a few pieces and art(a). `walks` and `tour` are only for headless tests.
import { surfacesAt } from './layers.js';

const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

/* ================= land: shapes by their corners, and the ops that use them ================= */
const rc = (x0, z0, x1, z1, rough) => ({ rect: [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0], ...(rough ? { rough } : {}) });
const rd = (x, z, r, rough) => ({ at: [x, z], r, ...(rough ? { rough } : {}) });
const poly = (pts, rough) => ({ poly: pts, ...(rough ? { rough } : {}) });
const flat = (shape, y) => ({ op: 'level', shape, y });                       // top exactly y: cuts or fills
const up = (shape, y, o) => ({ op: 'raise', shape, y, edge: 'cliff', ...o });
const down = (shape, y, o) => ({ op: 'dig', shape, y, edge: 'cliff', ...o });
const trail = (pts, w = 4, o) => ({ op: 'trail', pts, w, ...o });             // cuts or banks a walkable way
const bore = (pts, w = 5, h = 5.5, o) => ({ op: 'cave', pts, w, h, rough: .35, ...o });   // a tunnel
const hollow = (shape, y, h, dome = 0, o) => ({ op: 'cave', shape, y, h, dome, rough: .4, ...o });
const roofOp = (shape, y, thick, under = 'flat', o) => ({ op: 'roof', shape, y, thick, under, ...o });
const paint = (shape, skin, o) => ({ op: 'paint', shape, ...(skin ? { skin } : {}), ...o });

/* ================= pieces ================= */
const bridge = (a, b, o) => ({ k: 'bridge', a, b, w: 3, sag: 0, ...o });
const climb = (a, b, y0, y1, yaw, style, o) => ({ k: 'climb', a, b, y0, y1, yaw, style, ...o });
const zip = (a, b, o) => ({ k: 'zip', a, b, speed: 11, shortcut: true, ...o });
const disc = (x, y, z, r, o) => ({ k: 'disc', x, y, z, r, ...o });
const deck = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const hid = (x, y, z, w, h, d, o) => ({ k: 'block', hide: true, x, z, w, d, y0: y, y1: y + h, ...o });   // what a prop blocks

const site = (x, y, z, w = 3, d = 3) => ({ x, y, z, w, d });
// the parts every map shares
function finish(m, gateIn, gateOut) {
  const S = m.sites;
  m.marks = { gate_in: gateIn, gate_out: gateOut };
  for (const [k, q] of Object.entries(S)) m.marks['q_' + k] = [q.x, q.y, q.z];
  m.terraces = ['a', 'b', 'c'].map((k, i) => ({ id: 't' + (i + 1), x: S[k].x, y: S[k].y, z: S[k].z, w: S[k].w, d: S[k].d }));
  m.hazard = null;
  m.arrive ??= { style: 'walk', name: '', prop() {} };
  return m;
}

/* ================= little things that grow and glow, stood on whatever ground is there ================= */
// scatter(a, n, seed, box, ok, draw): draw(x, y, z, i) on ground that passes `ok(y, x, z)`
function scatter(a, n, seed, [x0, z0, x1, z1], ok, draw) {
  for (let i = 0; i < n; i++) {
    const x = x0 + hash(seed, i, 1) * (x1 - x0), z = z0 + hash(i, seed, 2) * (z1 - z0), y = a.ground(x, z);
    if (y > -99 && ok(y, x, z)) draw(x, y, z, i);
  }
}
// a cluster of standing crystals
function crystals(K, x, y, z, cols, s = 1, seed = 1) {
  for (let i = 0; i < 5; i++) {
    const r = hash(seed, i, x), an = i * 1.7 + seed, d = i ? .36 * s + r * .3 * s : 0, h = (i ? .5 + r * .8 : 1.5) * s, w = (i ? .2 : .34) * s;
    K.glow(x + Math.sin(an) * d, y + h / 2, z + Math.cos(an) * d, w, h, w, cols[i % cols.length], an, (r - .5) * .35, (hash(i, seed) - .5) * .35);
  }
}
// glow-capped toadstools
function shrooms(K, x, y, z, cap, s = 1, seed = 1) {
  for (let i = 0; i < 3; i++) {
    const r = hash(seed, i, z), an = i * 2.3 + seed, d = i ? .45 * s : 0, h = (.35 + r * .45) * s * (i ? .8 : 1.3);
    const px = x + Math.sin(an) * d, pz = z + Math.cos(an) * d;
    K.box(px, y + h / 2, pz, .14 * s, h, .14 * s, '#d8d0c0');
    K.glow(px, y + h + .09 * s, pz, .5 * s, .18 * s, .5 * s, cap, an);
    K.glow(px, y + h + .22 * s, pz, .3 * s, .1 * s, .3 * s, cap, an);
  }
}
// a lumpy boulder
function rock(K, x, y, z, s, c1, c2, kind = 'stone', seed = 1) {
  K.box(x, y + s * .35, z, s * 1.3, s * .8, s, c1, kind, seed);
  K.box(x + s * .4, y + s * .2, z + s * .3, s * .7, s * .55, s * .7, c2, kind, seed * 2.3);
  K.box(x - s * .2, y + s * .8, z - s * .1, s * .7, s * .4, s * .6, c2, kind, seed * 3.1);
}

/* ================= drawing ================= */
// A drawing kit that never puts scenery inside the space over a floor (3.2 u), so art needs no collision.
const NONE = [];
function painter(map, a) {
  const floors = new Map();
  const at = (x, z) => {
    if (Math.abs(x) > 47 || Math.abs(z) > 47) return NONE;
    const i = Math.round(x / .75), j = Math.round(z / .75), key = i * 1000 + j;
    let v = floors.get(key);
    if (!v) floors.set(key, v = surfacesAt(map, i * .75, j * .75).map(s => s.y));
    return v;
  };
  const clear = (x, y, z, w, h, d, yaw = 0) => {
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw)), hw = (w * c + d * s) / 2 + .3, hd = (w * s + d * c) / 2 + .3;
    const y0 = y - h / 2, y1 = y + h / 2, nx = Math.max(1, Math.ceil(hw * 2 / 1.1)), nz = Math.max(1, Math.ceil(hd * 2 / 1.1));
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++)
      for (const f of at(x - hw + hw * 2 * i / nx, z - hd + hd * 2 * j / nz)) if (y1 > f + .14 && y0 < f + 3.2) return false;
    return true;
  };
  const K = {
    a, clear,
    box(x, y, z, w, h, d, c, kind = 'plain', ry = 0, rx = 0, rz = 0) { if (clear(x, y, z, w, h, d, ry)) a.box(x, y, z, w, h, d, c, kind, rx, ry, rz); },
    glow(x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) { if (clear(x, y, z, w, h, d, ry)) a.glow(x, y, z, w, h, d, c, rx, ry, rz); },
    // flat paint on a floor
    decal(x, y, z, w, d, c, ry = 0, lift = .03) { a.box(x, y + lift / 2 + .002, z, w, lift, d, c, 'plain', 0, ry, 0); },
    // inlaid rings, spokes and scattered litter: flat, so they may lie on the calm middle of a site
    hoop(x, y, z, r, c, wide = .28, gap = 0, lift = .022) { const n = Math.max(10, Math.round(r * 4.2)), len = TAU * r / n * (gap ? .55 : 1.04); for (let i = 0; i < n; i++) { const an = i / n * TAU; K.decal(x + Math.sin(an) * r, y, z + Math.cos(an) * r, len, wide, c, an, lift + (i % 2) * .002); } },
    spokes(x, y, z, r0, r1, n, c, wide = .22, turn = 0) { for (let i = 0; i < n; i++) { const an = turn + i / n * TAU, r = (r0 + r1) / 2; K.decal(x + Math.sin(an) * r, y, z + Math.cos(an) * r, wide, r1 - r0, c, an, .028); } },
    litter(x, y, z, w, d, cols, n, size = .3, seed = 1) { for (let i = 0; i < n; i++) { const k = hash(seed, i), q = size * (.5 + hash(i, seed, 2)); K.decal(x + (hash(i, seed) - .5) * w, y, z + (hash(seed, i, 5) - .5) * d, q, q * (.4 + k * .6), cols[i % cols.length], k * 6, .012 + (i % 5) * .002); } },
    // a ball or squat lump
    ball(x, y, z, r, c, kind = 'plain', glow = false) {
      const put = glow ? (p, q, s, t, u, v) => K.glow(p, q, s, t, u, v, c) : (p, q, s, t, u, v) => K.box(p, q, s, t, u, v, c, kind);
      put(x, y, z, r * 1.7, r * 1.15, r * 1.15); put(x, y, z, r * 1.15, r * 1.7, r * 1.15); put(x, y, z, r * 1.15, r * 1.15, r * 1.7); put(x, y, z, r * 1.45, r * 1.45, r * 1.45);
    },
    // a run of little things along a line, hung in a sag (lantern strings, bunting, icicles)
    string(p, q, n, sag, draw) { for (let i = 0; i <= n; i++) { const u = i / n; draw(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - sag * 4 * u * (1 - u), p[2] + (q[2] - p[2]) * u, i); } },
    icicles(x, y, z, len, yaw, n, c = '#d8f4ff') {
      for (let i = 0; i < n; i++) { const u = (i / (n - 1) - .5) * len, h = .35 + hash(x + i, z) * 1.1; K.glow(x + Math.cos(yaw) * u, y - h / 2, z - Math.sin(yaw) * u, .18, h, .18, i % 3 ? c : '#ffffff'); K.glow(x + Math.cos(yaw) * u, y - h - .12, z - Math.sin(yaw) * u, .08, .3, .08, c); }
    }
  };
  return K;
}

/* ================================================================================================
   6  The Lantern Moon Shrine: a night mountain in bamboo, the moon pond in a grotto inside it,
   sunken temple yards on its flanks and the pagoda summit above
   ================================================================================================ */
const shrine = (() => {
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: 0, seed: 61, skin: 'moss', rock: 'crag',
    ops: [
      // the mountain: a body, its shoulder, the knob over the grotto and three peaks
      up(rc(-44, -44, 44, 26, .45), 10),
      up(rc(-30, -44, 26, 2, .5), 18),
      up(rd(0, 8, 15, .4), 17.5),
      { op: 'mount', at: [-37, -36], r: 12, y: 30, r1: 3 },
      { op: 'mount', at: [30, -37], r: 13, y: 28, r1: 3 },
      { op: 'mount', at: [39, 8], r: 9, y: 22, r1: 2 },
      paint(rc(-44, -44, 44, 27), null, { walk: false }),                       // its back is crag, not a floor
      // the forecourt's two shoulders
      up(rc(-44, 39, -27, 44, .3), 8), up(rc(27, 32, 44, 44, .4), 9),
      // two sunken yards open to the sky: the bell yard and the mirror garden
      flat(rc(-32, 4, -11, 24), 4),
      flat(rc(14, 1, 31, 19), 4),
      // the moon grotto: a domed cavern, a black pond, an isle and a hole for the moon
      hollow(rd(1, 8, 11), 0, 10, 3),
      hollow(rd(1, 9, 8.3), -3, 6),
      hollow(rc(-10, 8, -3, 12), -3, 6),
      paint(rd(1, 9, 8.3), null, { walk: false, y: -3 }), paint(rc(-10, 8, -5, 12), null, { walk: false, y: -3 }),
      up(rd(2, 10, 4.6), 0),
      up(rc(0, 12, 3, 19), 0),
      down(rd(2, 10, 2.6), 12),
      bore([[0, 0, 30], [0, 0, 17]], 7, 6.5),                                   // the mouth of the mountain
      bore([[-13.5, 4, 10], [-11, 4, 10]], 4, 5),                               // bell yard to the moon bridge
      bore([[7, 0, 13], [15.5, 4, 16]], 4.4, 5),                                // grotto to mirror garden
      // the Hall of Lanterns, its balcony over the water, and the ways into it
      hollow(rc(11, -14, 21, -3), 8, 7),
      hollow(rc(8, -4, 15, 4), 8, 6),
      bore([[24, 4, 3], [24, 4, 1], [20.5, 6.5, -4], [18, 8, -7]], 4.6, 5.5),
      // behind the great gate: up to the moon terrace
      flat(rc(-15, -26, 3, -9), 12),
      bore([[14, 8, -11], [8, 8, -11], [3, 11, -13], [1, 12, -14]], 4.4, 5.8),
      // the summit crag and the lantern stair-road cut round the back of it
      up(rd(-4, -35, 6.5), 24),
      trail([[-10, 12, -24], [-10, 12, -29.5], [-19, 16.5, -30.5], [-22, 17, -34], [-14.5, 21, -41.5], [-8, 24, -41], [-5, 24, -37]], 4.2, { skin: 'temple' }),
      // the writing pavilion and the dark way to it, and the ledge its drawer-rope hangs from
      flat(rc(-38, -24, -26, -12), 12),
      bore([[-13, 12, -19], [-28, 12, -19]], 4.6, 4.5),
      // the moon-kite line's hole, from the terrace down into the grotto (no floor in it: only the line)
      bore([[-4.6, 11, -9], [-2.4, 6.6, -3]], 3.2, 4.8),
      paint(rc(-7, -9, 0, -3.4), null, { walk: false, y: 8 }),
      // the nook high on the grotto's west wall
      hollow(rc(-11, 2, -6, 7), 8, 5),
      // the grotto of stones, the frog cellar below it and the old drain back to the gate
      bore([[29, 4, 4], [34, 4, 1], [34, -2, -11], [33, -2, -15]], 4, 5),
      hollow(rc(27, -23, 37, -13), -2, 6),
      bore([[32, -2, -22], [32, -4, -30]], 4.4, 5),
      hollow(rc(28, -40, 36, -29), -4, 5),
      bore([[36, -2, -16], [40, -2, -9], [37, -1, 2], [40, 0, 14], [34, 0, 29]], 4, 4.5),
      // lantern trails from the foot of the mountain
      trail([[-9, 0, 34], [-19, 0, 34], [-22, 4, 23], [-22, 4, 20]], 4.4, { skin: 'gravel' }),
      trail([[9, 0, 34], [20, 0, 33], [23, 4, 20], [23, 4, 17]], 4.4, { skin: 'gravel' }),
      // nooks: the crow ledge and the moon-view pinnacle
      trail([[-29, 4, 19], [-34, 4, 19], [-34, 7, 26.5]], 4),
      flat(rc(-37, 26, -31, 33), 7),
      up(rd(12, -40, 3.2), 23),
      paint(rc(-31, 5, -11, 23), 'temple', { y: 4 }), paint(rc(14, 1, 31, 19), 'gravel', { y: 4 }),
      paint(rd(-4, -35, 6.6), 'lacquer', { y: 24 })
    ]
  };

  const pieces = [
    bridge([-9, 4, 10], [-2, 0, 10], { skin: 'lacquer' }),                      // the moon bridge: s0 to s1
    climb([8, 0], [8, 3], 0, 8, -PI / 2, 'cloth', { when: { flag: 'moonlamp' } }),   // the moon lantern lets its ropes down
    bridge([8.4, 8, 3.4], [-6.4, 8, 4.6], { w: 2.6, skin: 'lacquer' }),            // a high rope walk over the pond
    bridge([1.5, 24, -37], [10.4, 23, -39.4], { w: 2.6, skin: 'walk' }),
    zip([-1, 24, -31], [0, 12, -12], {}),                                        // a paper kite line off the summit
    zip([-5, 12, -10], [1.4, 0, 8], { when: { flag: 'drawer' } }),               // and on through the mountain to the isle
    // standing lanterns round the moon terrace, stones in the grotto of stones
    ...[[-13.6, -10.4], [-13.6, -24], [1.6, -24]].map(([x, z]) => hid(x, 12, z, .9, 3, .9))
  ];

  const sites = {
    a: site(-20, 4, 14, 16, 14), b: site(22, 4, 10, 16, 16), c: site(-6, 12, -17, 16, 16), top: site(-4, 24, -34, 6, 6),
    lm: site(-6, 12, -23, 3, 2), hide: site(32, -2, -18, 6, 6), npc: site(3.2, 0, 33.6, 2, 2), s0: site(-11.5, 4, 10, 1, 1), s1: site(-2.8, .5, 10, 1, 1)
  };
  const map = finish({
    id: 'shrine', name: 'The Lantern Moon Shrine', line: 'Ask the moon to supper. Ask nicely.', cast: 'shrine', feel: 'enclosed',
    theme: { sky: ['#030718', '#31528c'], fog: [46, 150], sun: '#cdd8ff', light: [.66, .72, 1], air: ['#ffb0c8', '#ffd27a'], abyss: { type: 'dark', colors: ['#060c22', '#0e1a3a', '#8ab0ff'] } },
    floorY: -14,
    palette: { top: '#8c96ac', side: '#4c5470', under: '#2c3252', trim: '#d8d0c8', pattern: 'stone' },
    skins: {
      moss: { top: '#548a70', side: '#4c5680', under: '#232848', trim: '#8ab8a0', pattern: 'leaf' },
      crag: { top: '#6a749a', side: '#5c6690', under: '#343c60', trim: '#9aa8c8', pattern: 'stone' },
      peak: { top: '#8a94b8', side: '#59638a', under: '#333a5c', trim: '#d8e0f8', pattern: 'stone' },
      temple: { top: '#8c96ac', side: '#4c5470', under: '#2c3252', trim: '#c8cce0', pattern: 'stone' },
      walk: { top: '#9a6a48', side: '#5c3a30', under: '#3a2430', trim: '#e8b878', pattern: 'wood' },
      lacquer: { top: '#a43a30', side: '#6a2430', under: '#3a1420', trim: '#ffd27a', pattern: 'wood' },
      gravel: { top: '#b4b0a4', side: '#4c4c64', under: '#2c2e46', trim: '#e8e4d8', pattern: 'sand' },
      cave: { top: '#5c6c80', side: '#3a3e58', under: '#262a40', trim: '#8ab0c8', pattern: 'stone' }
    },
    land: Object.assign(land, { bands: [{ above: 21, skin: 'peak' }] }),
    pieces,
    walks: {},
    start: [0, 0, 36], exit: [-32, 12, -18],
    flags: ['moonlamp', 'drawer', 'lamp1', 'lamp2', 'lamp3'],
    switches: [
      { flag: 'moonlamp', k: 'brazier', at: [4.4, 0, 8.4], mode: 'once' },
      { flag: 'drawer', k: 'lever', at: [-35.6, 12, -14.6], mode: 'once' },
      { flag: 'lamp1', k: 'brazier', at: [-25.6, 4, 9], mode: 'timed', secs: 25 },
      { flag: 'lamp2', k: 'brazier', at: [28.6, 4, 16], mode: 'timed', secs: 25 },
      { flag: 'lamp3', k: 'brazier', at: [-12, 12, -13], mode: 'timed', secs: 25 }
    ],
    volumes: [
      { k: 'water', id: 'pond', x: -.5, z: 9, w: 21, d: 17, bed: -3, levels: [-.8], deep: 'swim', kind: 'cave' },
      { k: 'dark', x: 0, y: -10, z: 0, w: 90, h: 56, d: 90, ambient: .66 }
    ],
    lights: [
      { at: [6, 2, 38], r: 12 }, { at: [-6, 2, 38], r: 12 }, { at: [0, 3, 27], r: 10 }, { at: [2, 5, 10], r: 12 }, { at: [-9, 5.5, 10], r: 8 }, { at: [-8.6, 10.5, 4.4], r: 7 }, { at: [8, 11, 2], r: 8 }, { at: [-10, 3, 6], r: 8 }, { at: [8, 3, 16], r: 8 },
      { at: [-29, 6, 21.5], r: 12 }, { at: [-12, 6, 6], r: 11 }, { at: [30, 6, 18], r: 12 }, { at: [15, 6, 2], r: 10 }, { at: [16, 11, -8], r: 12 }, { at: [11, 11, -2], r: 9 }, { at: [21, 8, -3], r: 9 }, { at: [6, 12, -12], r: 9 },
      { at: [-14, 14, -10], r: 11 }, { at: [2, 14, -10], r: 11 }, { at: [-10, 15, -25.5], r: 8 }, { at: [-21, 20, -33], r: 9 }, { at: [-4, 27.4, -34], r: 13 }, { at: [-21, 15, -19], r: 8 },
      { at: [-36, 14, -13], r: 11 }, { at: [-27, 14, -23], r: 11 }, { at: [34, 3, -6], r: 8 }, { at: [33, 1, -16], r: 10 }, { at: [32, -1, -35], r: 9 }, { at: [40, 2, 2], r: 8 }, { at: [37, 3, 24], r: 8 }, { at: [12, 26, -40], r: 6 },
      { at: [-23, 6, 11], r: 13, flag: 'lamp1' }, { at: [25, 6, 12], r: 13, flag: 'lamp2' }, { at: [-7, 14, -14], r: 14, flag: 'lamp3' }, { at: [6, 4, 4], r: 14, flag: 'moonlamp' },
      { at: [0, .9, 39], r: 7, carry: true }
    ],
    checkpoints: [[0, 0, 36], [-20, 4, 14], [22, 4, 10], [2, 0, 10], [16, 8, -8], [-6, 12, -17], [-4, 24, -34], [-32, 12, -18], [32, -2, -18]],
    sites, graph: 'a+b > c > top',
    gates: [{ id: 'g1', x: -10, y: 12, z: -27.2, w: 4, yaw: 0, needs: ['c'] }, { id: 'g2', x: 10, y: 8, z: -11, w: 4, yaw: PI / 2, needs: ['a', 'b'] }],
    portals: { in: { x: 0, y: 0, z: 39.4, yaw: PI }, out: { x: -35.4, y: 12, z: -20.5, yaw: PI / 2 } },
    zones: [
      { x: 0, y: 0, z: 35, r: 5.5, yaw: null, pitch: .2, dist: 10.5 },
      { x: 2, y: 0, z: 10, r: 7, yaw: null, pitch: .48, dist: 7.6 }
    ],
    secrets: [[12, 23, -40], [-34, 7, 31], [33, -4, -37]],
    chests: [[35.4, -2, -21.4], [-1.4, 24, -36.6], [-9.4, 8, 5.4], [-36, 12, -22]],
    nooks: [[12, 23, -40], [-34, 7, 31], [33, -4, -37], [35.4, -2, -21.4], [13.6, 8, 2.4], [-9.4, 8, 5.4]],
    props: ['stone frog', 'paper lantern string', 'bamboo clump', 'raked gravel spiral', 'koi under glass', 'five-roof pagoda'],
    mechanic: { id: 'dark_lanterns', family: 'darkness' },
    find: { id: 'frog_chimes', name: 'The Frog Chimes', at: [32, -4, -35], r: 2, v: 'HIT', p: { order: true, targets: [{ x: 30, y: -4, z: -33 }, { x: 30, y: -4, z: -37 }, { x: 34, y: -4, z: -37 }, { x: 34, y: -4, z: -33 }] } },
    leave: { style: 'walk', name: 'The home gate', hint: 'Walk under the paper lanterns', prop() {} }
  }, [0, 0, 39.4], [-35.4, 12, -20.5]);

  map.art = a => {
    const K = painter(map, a), red = '#c0392c', dk = '#1c1018', warm = '#ffd27a', pink = '#ffb0c8';
    const bamboo = ['#3a7a4a', '#2a6a3a', '#4a8a54'], stone = '#6a7496';

    // bamboo groves and crags on the mountain's back (never near the skylight or over the trails' mouths)
    const bam = (x, y, z, i) => {
      for (let k = 0; k < 4; k++) {
        const bx = x + (hash(i, k) - .5) * 2.4, bz = z + (hash(k, i) - .5) * 2.4, h = 3 + hash(i, k, 3) * 4.5;
        K.box(bx, y + h / 2, bz, .24, h, .24, bamboo[k % 3], 'wood');
        for (let q = 1; q * 1.9 < h; q++) K.box(bx, y + q * 1.9, bz, .32, .1, .32, '#8ac070');
        for (let q = 0; q < 2; q++) K.box(bx + (q - .5) * .7, y + h - .1 - q * .35, bz + .2, 1, .16, .36, bamboo[(k + q) % 3], 'leaf', q * 1.7 + k, 0, .3);
      }
    };
    scatter(a, 230, 3, [-43, -43, 43, 25], (y, x, z) => y >= 9 && y < 20 && Math.hypot(x - 2, z - 10) > 4.5 && !(x > -16 && x < 4 && z > -31 && z < -8), bam);
    scatter(a, 120, 5, [-43, -43, 43, 25], (y, x, z) => y >= 19, (x, y, z, i) => {
      if (i % 3) { rock(K, x, y - .2, z, .7 + hash(i, 4), '#59638a', '#444c6e', 'stone', i); return; }
      const h = 2 + hash(i, 7) * 2;
      K.box(x, y + h / 2, z, .4, h, .4, '#4a3428', 'bark');
      for (let k = 0; k < 3; k++) K.box(x + (k - 1) * .3, y + h + k * .45, z, 2.6 - k * .7, .5, 2.2 - k * .6, k % 2 ? '#24503c' : '#1c4434', 'leaf', k + i);
    });
    // fireflies over the tops
    for (const [x, y, z] of [[-24, 20, -30], [20, 20, -26], [-30, 13, 24], [30, 13, 22], [0, 20, -2]]) a.sparkle(x, y, z, 6, [warm, '#c8ffb0'], 1.4, .2);

    /* the gates: great vermilion torii set into the rock, their lanterns hung across */
    const torii = (x, y, z, yaw, w, h) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), at = u => [x + c * u, z - s * u];
      for (const e of [-1, 1]) { const [px, pz] = at(e * (w / 2 + 1.05)); a.box(px, y + h / 2, pz, .66, h, .82, red, 'wood', 0, yaw, 0); a.box(px, y + .2, pz, .9, .4, 1.06, dk, 'stone', 0, yaw, 0); }
      a.box(x, y + h - .7, z, w + 2.6, .34, .5, red, 'wood', 0, yaw, 0); a.box(x, y + h + .1, z, w + 3.8, .48, .86, red, 'wood', 0, yaw, 0); a.box(x, y + h + .5, z, w + 4.3, .3, 1.02, dk, 'wood', 0, yaw, 0);
      for (let i = -2; i <= 2; i++) { const [px, pz] = at(i * w / 4.6); a.glow(px, y + h - 1.25 - Math.abs(i) * .08, pz, .42, .56, .42, i % 2 ? pink : warm, 0, yaw, 0); a.box(px, y + h - .92, pz, .2, .14, .2, dk); }
      a.box(x, y + h - .28, z, 1.1, .7, .6, '#d8a83a', 'metal', 0, yaw, 0);
    };
    torii(10, 8, -11, PI / 2, 4, 5.4); torii(-10, 12, -27.2, 0, 4, 5.8);
    // smaller torii marking the ways: the mouth of the mountain, the trail heads, the summit road
    const small = (x, y, z, yaw, w, h) => {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (const e of [-1, 1]) a.box(x + c * e * w / 2, y + h / 2, z - s * e * w / 2, .44, h, .44, red, 'wood', 0, yaw, 0);
      a.box(x, y + h, z, w + 1.6, .34, .6, red, 'wood', 0, yaw, 0); a.box(x, y + h + .3, z, w + 2.1, .22, .74, dk, 'wood', 0, yaw, 0); a.box(x, y + h - .6, z, w + .5, .22, .3, red, 'wood', 0, yaw, 0);
      a.glow(x, y + h - 1, z, .46, .6, .46, warm, 0, yaw, 0);
    };
    small(0, 0, 26.6, 0, 7.2, 6.2); small(-19, 0, 34, PI / 2, 4.8, 4.4); small(19.6, 0, 33, PI / 2, 4.8, 4.4);
    for (const [x, y, z, yaw] of [[-14, 14, -30.2, PI / 2], [-21, 16.9, -32.6, .7], [-11, 22.5, -41.3, PI / 2]]) small(x, y, z, yaw, 4.2, 4.4);

    /* the five-roof pagoda on its own pinnacle behind the summit, and the low huge moon behind it */
    const px = -13, pz = -50;
    for (let y = -10; y < 30; y += 3) K.box(px, y + 1.5, pz, 6, 3.05, 6, y % 6 ? '#8a3a34' : '#9a4438', 'wood');
    for (let y = 16; y < 30; y += 4) for (const [dx, dz] of [[0, 3.1], [3.1, 0]]) { a.glow(px + dx, y + 1, pz + dz, dx ? .12 : 2.2, 2, dz ? .12 : 2.2, warm); a.box(px + dx * 1.3, y + 2.6, pz + dz * 1.3, dx ? 1.4 : 4.6, .3, dz ? 1.4 : 4.6, '#38466c', 'roof'); }
    [[22, 5.6], [27, 5], [31, 6.2], [34.4, 4.6], [37.4, 3.2]].forEach(([y, r]) => {
      for (const yaw of [0, PI / 4]) { a.box(px, y, pz, r * 1.62, .34, r * 1.62, '#2c3858', 'roof', 0, yaw, 0); a.box(px, y + .36, pz, r * 1.24, .4, r * 1.24, '#38466c', 'roof', 0, yaw, 0); }
      for (let i = 0; i < 8; i++) { const an = i * PI / 4; a.glow(px + Math.sin(an) * r, y - .5, pz + Math.cos(an) * r, .34, .55, .34, i % 2 ? warm : '#ff8a6a', 0, an, 0); }
    });
    for (let y = 38; y < 43; y += .9) a.glow(px, y, pz, .5 - (y - 38) * .06, .5, .5 - (y - 38) * .06, warm);
    const mx = -4, my = 30, mz = -66, R = 15;
    for (let i = -7; i <= 7; i++) { const w = 2 * Math.sqrt(Math.max(1, R * R - (i * 2) * (i * 2))); a.far(mx, my + i * 2, mz - (Math.abs(i) % 2) * .2, w, 2.04, 1, i > 3 ? '#fffaea' : '#fff0cc'); a.glow(mx, my + i * 2, mz + .6, w - .6, 2.02, .2, i > 3 ? '#fffaea' : '#fff0cc'); }
    for (const [dx, dy, s] of [[-5, 4, 3.4], [4, -2, 2.6], [1, 6, 1.8], [-2, -6, 2.2], [6, 4, 1.5]]) a.glow(mx + dx, my + dy, mz + .9, s, s * .8, .3, '#e8d4a8');
    for (let i = 0; i < 9; i++) { const x = -56 + i * 14, h = 12 + hash(i, 4) * 16, z = -70 - (i % 2) * 6; for (let k = 0; k < 4; k++) a.far(x, -12 + h * (k + .5) / 4, z, 18 - k * 4.4, h / 4 + .1, 3, k === 3 ? '#3a5488' : '#1a2c54', 'stone'); }

    /* temple fronts built into the yards' north walls: posts, paper screens, a tiled eave, hanging lanterns */
    const front = (x0, x1, y, z, screens = true) => {
      const n = Math.max(2, Math.round((x1 - x0) / 3.2)), w = (x1 - x0) / n;
      for (let i = 0; i <= n; i++) a.box(x0 + i * w, y + 2.1, z + .12, .42, 4.2, .42, red, 'wood');
      for (let i = 0; i < n; i++) {
        const x = x0 + (i + .5) * w;
        if (screens) { a.glow(x, y + 1.7, z + .04, w - .9, 2.2, .06, i % 2 ? '#ffe8b8' : '#ffd8a0'); for (const dx of [-.3, .3]) a.box(x + dx * (w - .9), y + 1.7, z + .09, .07, 2.2, .06, dk); a.box(x, y + 1.7, z + .09, w - .9, .07, .06, dk); }
        a.box(x + w / 2 - .1, y + 3.1, z + .62, .06, .5, .06, dk); a.glow(x + w / 2 - .1, y + 2.6, z + .62, .42, .54, .42, i % 2 ? warm : '#ff8a6a');
      }
      a.box((x0 + x1) / 2, y + 3.9, z + .3, x1 - x0 + .6, .3, .5, dk, 'wood');
      a.box((x0 + x1) / 2, y + 4.35, z + .62, x1 - x0 + 1.4, .26, 1.3, '#38466c', 'roof', .2); a.box((x0 + x1) / 2, y + 4.7, z + .2, x1 - x0 + .6, .34, .7, '#2c3858', 'roof');
      for (const e of [x0 - .7, x1 + .7]) a.box(e, y + 4.7, z + 1.1, .4, .3, .4, '#d8a83a', 'metal');
    };
    front(-27, -13, 4, 4.02); front(12.2, 20.8, 8, -13.98, true); front(-9, 1.5, 12, -25.98, false); front(-37, -28, 12, -23.98);
    // ropes with paper streamers across the mouth of the mountain and the yards
    const shime = (p, q, n) => { K.string(p, q, n * 3, .5, (x, y, z) => a.box(x, y, z, .34, .2, .2, '#d8c89a', 'cloth')); for (let i = 1; i < n; i++) { const u = i / n, x = p[0] + (q[0] - p[0]) * u, y = p[1] - .5 * 4 * u * (1 - u), z = p[2] + (q[2] - p[2]) * u; for (let k = 0; k < 3; k++) a.glow(x + (k % 2) * .14 - .07, y - .26 - k * .24, z + .03, .22, .24, .06, '#f4f0ff'); } };
    shime([-5.6, 8.2, 27.6], [5.6, 8.2, 27.6], 6); shime([-30, 9.6, 5], [-13, 9.6, 5], 7);
    // the face of the mountain at the gate: ledges, hanging moss, lamps set in niches
    const face = x => { for (let z = 31; z > 20; z -= .5) if (a.ground(x, z) > 8) return z + .25; return null; };
    for (let x = -26; x <= 26; x += 1.6) {
      const z = face(x); if (z === null || Math.abs(x) < 5.2) continue;
      const r = hash(x, 9), y = 3.6 + r * 5.4;
      a.box(x, y, z - .1, 1.9, .5 + r * .9, .9, r > .5 ? '#6a749a' : '#59638a', 'stone', 0, 0, (r - .5) * .2); a.box(x, y + .3 + r * .45, z - .05, 1.9, .16, 1, '#548a70', 'leaf', 0, 0, (r - .5) * .2);
      if (hash(9, x) > .7) { a.box(x + .6, y - 1.5, z + .2, .14, 2.4, .1, '#3a7a5a', 'leaf'); }
      if (hash(x, 31) > .78) { a.box(x, 2.4, z + .05, 1.2, 1.5, .4, '#343c60', 'stone'); a.glow(x, 2.3, z + .27, .62, .8, .06, warm); a.box(x, 3.25, z + .2, 1.6, .26, .7, '#38466c', 'roof'); }
    }
    // crystals glowing in the dark along every wall that has room for them
    for (const [x, y, z, i] of [[-31.4, 4, 22.6, 1], [-12, 4, 23.4, 2], [-31.4, 4, 6, 3], [14.8, 4, 17.8, 4], [30.4, 4, 3, 5], [11.6, 8, -4, 6], [20.4, 8, -4, 7], [20.4, 8, -13, 8], [-14.4, 12, -9.6, 9], [2.4, 12, -25.4, 10], [-14.4, 12, -25, 11], [-18.4, 16, -28.6, 12], [-23.6, 17.2, -34, 13], [-13, 21.6, -43, 14], [-10.6, 4, 23.2, 15], [-37.2, 12, -13, 16], [29, -2, -13.8, 17], [36.2, -2, -22.2, 18], [-10.4, 8, 6.4, 19]])
      crystals(K, x, y, z, i % 3 ? ['#8ae8ff', '#b8a0ff', '#e0f8ff'] : ['#ffb0e0', '#ffd27a', '#fff0c8'], .85, i);

    // little lit shrines in niches up the summit road, each with its paper flag
    const niche = (x, y, z) => { a.box(x, y + .5, z, 1.3, 1, .5, '#343c60', 'stone'); a.box(x, y + 1.55, z, 1, 1.1, .34, red, 'wood'); a.glow(x, y + 1.55, z + .19, .56, .7, .05, warm); a.box(x, y + 2.3, z + .1, 1.7, .24, .8, '#38466c', 'roof'); a.box(x + .9, y + 1.7, z + .1, .07, 2.4, .07, dk); a.glow(x + 1.2, y + 2.4, z + .1, .5, .9, .05, pink); };
    for (const [x, y, z] of [[-12.6, 13.2, -31.75], [-17.4, 15.7, -32.35], [-12, 21.8, -43.4]]) niche(x, y, z);

    /* the grotto: moonlight on black water, crystals, toadstools and koi */
    for (let i = -3; i <= 3; i++) a.glow(1.4 + i * .12, -.74 + Math.abs(i) * .001, 2.6 + i * .5, 3 - Math.abs(i) * .6, .02, .34, '#fff0cc');
    for (let i = 0; i < 26; i++) {
      const an = i / 26 * TAU, x = 1 + Math.sin(an) * 10.4, z = 8 + Math.cos(an) * 10.4;
      if (Math.abs(x) < 4.5 && z > 14 || x > 7 || x < -7 && Math.abs(z - 10) < 3.5) continue;
      if (i % 2) crystals(K, x, 0, z, ['#8ae8ff', '#b8a0ff', '#e0f8ff'], .9, i); else shrooms(K, x, 0, z, i % 4 ? '#6affd0' : '#ffb0e0', 1.1, i);
    }
    for (let i = 0; i < 16; i++) { const an = i / 16 * TAU + .2; K.box(1 + Math.sin(an) * 7.6, -.72, 9 + Math.cos(an) * 7.6, .9, .06, .8, i % 3 ? '#3a8a5a' : '#2a7048', 'leaf', i); if (i % 5 === 0) K.glow(1 + Math.sin(an) * 7.6, -.6, 9 + Math.cos(an) * 7.6, .34, .24, .34, pink, .7); }
    for (let k = 0; k < 5; k++) {
      const g = a.group(1, -1.2, 9, (b, l) => { const c = ['#ff8a3a', '#fff4e8', '#ff5a3a', '#ffd23a', '#fff4e8'][k]; l.box(0, 0, 0, .34, .18, .95, c); l.box(0, 0, -.62, .5, .08, .3, c); });
      a.anim((dt, t) => { const an = t * (.3 + k * .04) * (k % 2 ? 1 : -1) + k * 1.3, r = 5.6 + (k % 3) * .8; g.position.set(1 + Math.sin(an) * r, -1.05, 9 + Math.cos(an) * r); g.rotation.y = an + (k % 2 ? PI / 2 : -PI / 2); });
    }
    a.sparkle(2, 5, 10, 3, ['#e8f4ff', '#c8e0ff'], 4, -.8);
    for (const [x, z] of [[-6.6, 1], [8.6, 7], [-7.4, 15]]) a.sparkle(x, 2, z, 2, ['#8affd0', '#b8a0ff'], 1, .3);
    K.hoop(2, 0, 10, 3.3, '#d8d4c0', .26); K.hoop(2, 0, 10, 2.2, '#8ab0c8', .18, 1);

    // stone lamps where the ways turn
    const lamp = (x, y, z) => { K.box(x, y + .3, z, .5, .6, .5, stone, 'stone'); K.box(x, y + .7, z, 1, .24, 1, '#8a90a8', 'stone'); K.glow(x, y + 1.12, z, .6, .6, .6, warm); K.box(x, y + 1.55, z, 1.2, .22, 1.2, stone, 'stone'); K.box(x, y + 1.78, z, .5, .28, .5, stone, 'stone'); };
    for (const [x, y, z] of [[6, 0, 38], [-6, 0, 38], [-29.6, 4, 21.6], [-12.4, 4, 6.4], [30, 4, 18], [15, 4, 2], [-14, 12, -10], [2, 12, -10], [-36.8, 12, -13], [-27.2, 12, -23], [-4.4, 24, -40], [-36, 7, 27]]) { lamp(x, y, z); a.sparkle(x, y + 1.3, z, .2, [warm, '#fff0c8'], .8, .4); }
    // lanterns hung along the tunnels and the hall
    const hung = (x, y, z, c = warm) => { K.glow(x, y, z, .44, .56, .44, c); K.box(x, y + .4, z, .22, .16, .22, dk); K.box(x, y + .7, z, .05, .6, .05, dk); };
    for (const [x, y, z] of [[-2.6, 4.6, 24], [2.6, 4.6, 24], [-2.6, 4.4, 19], [2.6, 4.4, 19], [13, 12.6, -12], [13, 12.6, -5], [19.6, 12.6, -12], [19.6, 12.6, -5], [16.4, 12.8, -8.6], [-16, 15.6, -17.6], [-23, 15.6, -20.4], [34, 3.4, -4], [32.2, 2.8, -10], [38.6, 1.8, -4], [41.4, 2.2, 8], [37, 3.4, 22], [22.6, 9.6, -2], [10, 4.4, 15.6]]) hung(x, y, z, hash(x, z) > .5 ? warm : '#ff8a6a');
    // the hall of lanterns: a painted floor and paper screens
    K.hoop(16, 8, -8.6, 3.6, '#c8a040', .28); K.hoop(16, 8, -8.6, 2.4, '#a43a30', .5); K.spokes(16, 8, -8.6, .4, 2, 8, '#c8a040', .2);

    // floors: a moon inlaid in the bell yard, rings round the gong, petals everywhere
    K.hoop(-20, 4, 14, 5.2, '#d8d4c0', .34); K.hoop(-20, 4, 14, 3.9, '#6a7496', .5); K.spokes(-20, 4, 14, 4.2, 5, 16, '#6a7496', .3);
    for (let dz = -2.7; dz <= 2.7; dz += .4) {
      const w = Math.sqrt(Math.max(0, 7.8 - dz * dz)), cut = Math.sqrt(Math.max(0, 5.6 - (dz + .3) * (dz + .3))), rr = cut ? Math.min(w, 1.2 - cut) : w;
      if (rr + w > .2) K.decal(-20 + (rr - w) / 2, 4, 14 + dz, rr + w, .41, '#f4ecd0', 0, .034);
    }
    K.hoop(-6, 12, -17, 5.6, '#b8903a', .26); K.hoop(-6, 12, -17, 4.1, '#d8d0c0', .16, 1); K.hoop(-6, 12, -17, 2.4, '#b8903a', .26); K.spokes(-6, 12, -17, 2.6, 5.4, 8, '#8a6a3a', .2, PI / 8);
    K.litter(0, 0, 36, 14, 8, [pink, '#ffd0dc'], 30, .26, 3); K.litter(-20, 4, 14, 18, 16, [pink, '#ffd0dc', '#e890b0'], 26, .26, 4); K.litter(-6, 12, -17, 16, 16, [pink, '#ffd0dc'], 20, .26, 5);
    // the bell yard: the great bronze bell hung by the west wall
    for (const z of [9, 17]) a.box(-31.3, 7.6, z, .6, 7.2, .6, red, 'wood');
    a.box(-31.3, 11.2, 13, .8, .5, 9.6, dk, 'wood'); a.box(-31.3, 11.7, 13, 1.3, .4, 10.6, red, 'wood');
    for (let i = 0; i < 4; i++) a.box(-31.2, 10.2 - i * .75, 13, 1.3 + i * .3, .78, 1.6 + i * .34, i % 2 ? '#b8903a' : '#a87c30', 'metal');
    // the mirror garden: raked gravel, tall mirrors on the walls, stone frogs
    for (let i = 0; i < 90; i++) { const t = i * .27, r = .8 + i * .07; K.decal(22 + Math.sin(t) * r, 4, 10 + Math.cos(t) * r, .7, .16, i % 2 ? '#8a8678' : '#dcd8cc', t + PI / 2, .018); }
    for (const x of [16.6, 19.4, 27.4, 30]) { a.box(x, 6, 1.12, 1.3, 3, .12, '#d8b45a', 'metal'); a.glow(x, 6, 1.2, 1, 2.7, .08, '#cfe8ff'); }
    const frog = (x, y, z, yaw) => { const g = '#6a9a78'; K.box(x, y + .3, z, .9, .6, .8, g, 'stone', yaw); K.box(x, y + .72, z, .7, .34, .5, g, 'stone', yaw); for (const s of [-1, 1]) { K.glow(x + Math.cos(yaw) * s * .24, y + .98, z - Math.sin(yaw) * s * .24, .18, .18, .18, '#ffe86a', yaw); K.box(x + Math.cos(yaw) * s * .5, y + .12, z - Math.sin(yaw) * s * .5, .34, .24, .7, g, 'stone', yaw); } };
    frog(30.2, 4, 6, -1.57); frog(30.2, 4, 14, -1.57); frog(-5.4, 0, 31, .4); frog(35.6, -4, -35, -1.57); frog(28.8, -4, -35, 1.57); frog(30, -4, -39, 0);
    // the moon terrace: the gong, and lanterns on posts
    for (const x of [-4.4, .4]) a.box(x, 14.2, -25.2, .4, 4.4, .4, red, 'wood');
    a.box(-2, 16.5, -25.2, 6, .4, .5, dk, 'wood');
    for (const [w, c] of [[3, '#c8a040'], [2, '#e0b850'], [.9, '#c8a040']]) { a.box(-2, 14.5, -25.3, w, w * .7, .3 + (3 - w) * .08, c, 'metal'); a.box(-2, 14.5, -25.3, w * .7, w, .28 + (3 - w) * .08, c, 'metal'); }
    for (const [x, z] of [[-13.6, -10.4], [-13.6, -24], [1.6, -24]]) { a.box(x, 13.1, z, .7, 2.2, .7, stone, 'stone'); a.glow(x, 14.55, z, .62, .7, .62, warm); a.box(x, 15.05, z, 1.1, .26, 1.1, '#3a4264', 'roof'); }
    // the writing pavilion: four posts and a sweeping roof high over it, and a desk drawer
    for (const [dx, dz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) K.box(-32 + dx, 16, -18 + dz, .46, 8, .46, red, 'wood');
    K.box(-32, 20.2, -18, 12.6, .4, 12.6, '#2c3858', 'roof'); K.box(-32, 20.8, -18, 9, .8, 9, '#38466c', 'roof'); K.box(-32, 21.6, -18, 5, .8, 5, '#2c3858', 'roof'); K.glow(-32, 19.6, -18, .8, .9, .8, warm);
    K.box(-37, 12.6, -15.6, 1.4, 1.2, 2.2, '#7a4a32', 'wood'); K.glow(-36.26, 12.8, -15.6, .06, .24, .5, warm);
    // the grotto of stones and the frog cellar
    for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1; crystals(K, 32 + side * 4.3, -2, -22 + hash(i, 1) * 8, ['#8ae8ff', '#b8a0ff'], .7, i + 40); }
    for (const [x, z, i] of [[29, -30, 1], [35, -31, 2], [29, -39, 3], [35, -39, 4]]) shrooms(K, x, -4, z, i % 2 ? '#6affd0' : '#ffd27a', 1.3, i);
    a.sparkle(32, -2, -35, 5, ['#c8ffb0', warm], 1.6, .2);
  };
  return map;
})();

/* ================================================================================================
   16  The Great Falls: a frozen cliff in three drops, ice caves behind each curtain, a black plunge basin
   ================================================================================================ */
const falls = (() => {
  const head = rc(-44, -44, 44, -18), west = poly([[-44, -18], [-18, -18], [-18, -3], [-14, -3], [-14, 24], [-44, 24]]), east = rc(22, -18, 44, -1);
  const basin = rc(-12, 8, 14, 18, .25);
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: 0, seed: 16, skin: 'snow', rock: 'glacier',
    ops: [
      // the three drops, and the walls of the gorge to either side
      up(head, 30),
      up(rc(-18, -18, 22, -3), 20),
      up(rc(-14, -3, 20, 6), 10),
      up(west, 20), up(east, 24),
      up(rc(39, -1, 44, 44, .3), 15), up(rc(-44, 24, -38, 44, .3), 13),
      { op: 'mount', at: [-40, -38], r: 9, y: 41, r1: 2 }, { op: 'mount', at: [38, -36], r: 11, y: 39, r1: 2 },
      // the tops are bare rock and drift: nobody walks up there
      paint(head, null, { walk: false }), paint(west, null, { walk: false }), paint(east, null, { walk: false }),
      // frozen pinnacles standing in the gorge's mouth
      up(rd(-24, 35, 3.4, .4), 9), up(rd(-9.6, 23.6, 2.4, .3), 7), up(rd(20, 40, 3, .4), 8), up(rd(14.5, 33, 3.2, .4), 8), up(rc(37, 12, 44, 30, .3), 14),
      // the falls head itself, where the river froze as it went over
      flat(rc(-23, -40, 14, -18), 30),
      // a spire of ice on the head, another on the first shelf
      up(rd(3, -31.8, 2.4, .3), 36), up(rd(13.4, 1.8, 2, .3), 15), up(rd(17.4, 19, 2.6, .3), 7),
      // the plunge basin, deep and black
      { op: 'dig', shape: basin, y: -4, edge: 'cliff' }, paint(basin, null, { walk: false }),
      // the east bank jetty, and the ledge behind it under the chime grotto
      flat(rc(26, -10, 39, 9), 6),
      // behind the first curtain
      hollow(rc(-5, -7, 8, 7), 0, 6.2),
      // the whistling ice cave in the west wall, its way out onto the first shelf and down to the wool nook
      hollow(rc(-32, -3, -17, 18), 10, 7),
      bore([[-18, 10, 3], [-12, 10, 2]], 4.4, 5.6),
      hollow(rc(-39, -25, -30, -17), 2, 5),
      bore([[-28, 10, -1], [-28, 5, -13], [-29, 3, -18], [-33, 2, -20]], 4.4, 5),
      // behind the second curtain
      hollow(rc(-1, -13, 11, -2), 10, 6),
      // the chime grotto
      hollow(rc(22, -26, 39, -10), 14, 7),
      // behind the third curtain: the frozen chimney up to the falls head
      bore([[8, 20, -15], [8, 20, -23]], 4.4, 6),
      bore([[8, 20, -23], [17, 24.5, -24], [19, 28, -32], [10, 30, -36]], 4.4, 5.5),
      // the icicle ledge up to the cave mouth (narrow), the east bank path, and the snow chute out of the grotto
      trail([[-3, 0, 23], [-8, 0, 28], [-13, 0, 30], [-19, 2.4, 28], [-27, 6.6, 24.6], [-28.4, 6.6, 22.4], [-28, 10, 15.4]], 3.4, { skin: 'ice', surf: 'ice' }),
      trail([[13, 0, 30], [24, 3, 22], [31, 6, 9]], 4.4),
      trail([[24, 14, -12], [24, 6, 4], [27, 6, 5]], 3.4, { skin: 'ice', surf: 'slide' }),
      paint(rc(-30, 1, -19, 15), 'ice', { surf: 'ice', y: 10 }),
      paint(rc(22, -26, 39, -10), 'ice', { y: 14 }), paint(rc(-1, -13, 11, -2), 'ice', { y: 10 }), paint(rc(-5, -7, 8, 6), 'ice', { y: 0 }),
      paint(rc(-14, -1, -1, 6), 'ice', { surf: 'ice', y: 10 })
    ]
  };

  // the hanging icicles that a good knock brings down into a stair up to the second shelf
  const ICE = Array.from({ length: 10 }, (_, i) => ({ x: -.6 - i * 1.45, top: +(10 + (i + 1) * .96).toFixed(2) }));
  const pieces = [
    climb([16, 6], [19.6, 6], 0, 10, 0, 'ice'),               // shore to the first shelf
    climb([14, -3], [18, -3], 10, 20, 0, 'ice'),              // first shelf to the second
    climb([30, -10], [34, -10], 6, 14, 0, 'ice'),             // the jetty to the chime grotto
    ...ICE.map(q => ({ k: 'block', x: q.x, z: -1.9, y0: 10 + 13, y1: q.top + 13, w: 1.45, d: 2.2, top: true, skin: 'ice', when: { flag: 'icefall', to: [0, -13, 0], secs: .9 } })),
    zip([-6, 30, -18.6], [-7, 0, 36], {}),                      // the long chute from the falls head
    zip([1.5, 20, -3.6], [1.5, 0, 22], {}),
    zip([10.5, 20, -3.6], [29.6, 0, 32], {}),
    zip([-6, 30, -18.6], [2, 20, -8], {}),
    hid(-12, 20, -16, 1.2, 3, 1.2)
  ];

  const sites = {
    a: site(4, 0, 27, 16, 14), b: site(-24.5, 10, 8, 14, 18), c: site(8, 20, -10, 18, 14), top: site(-12, 30, -31, 8, 8),
    lm: site(1, 0, 21, 3, 2), hide: site(-34, 2, -20.5, 5, 5), npc: site(26.5, 0, 33, 2, 2), s0: site(-3.5, 0, 23, 1, 1), s1: site(-28, 9.2, 17, 1, 1)
  };
  const map = finish({
    id: 'river_falls', name: 'The Great Falls', line: 'Climb the frozen song. Keep the egg warm.', cast: 'mammoth', feel: 'enclosed',
    theme: { sky: ['#14407c', '#cdeee8'], fog: [50, 150], sun: '#fff4e0', light: [.76, .88, 1], air: ['#ffffff', '#c8fff0'], abyss: { type: 'water', colors: ['#14505c', '#247a80', '#a8ecdc'] } },
    floorY: -14,
    palette: { top: '#e4ecfa', side: '#64749c', under: '#424e78', trim: '#ffffff', pattern: 'snow' },
    skins: {
      snow: { top: '#e4eefa', side: '#6c7ca6', under: '#465478', trim: '#ffffff', pattern: 'snow' },
      glacier: { top: '#b8d4ee', side: '#557cb0', under: '#2c4c80', trim: '#e8ffff', pattern: 'stone' },
      ice: { top: '#9cd4f2', side: '#4c8cc0', under: '#2c5c94', trim: '#e8ffff', pattern: 'stone' }
    },
    land, pieces, walks: {},
    start: [30, 0, 33], exit: [33, 6, 4],
    flags: ['icefall'],
    switches: [{ flag: 'icefall', k: 'boulder', at: [2.4, 10, 3.6] }],
    volumes: [
      { k: 'water', id: 'pool', x: 1, z: 13, w: 30, d: 12, bed: -5, levels: [-.9], deep: 'swim', kind: 'water' },
      { k: 'dark', x: -30, y: -2, z: -6, w: 30, h: 22, d: 48, ambient: .66 },
      { k: 'dark', x: 3, y: -2, z: -6, w: 16, h: 17.5, d: 25, ambient: .66 },
      { k: 'dark', x: 31, y: 13, z: -18, w: 19, h: 8.5, d: 17, ambient: .62 },
      { k: 'dark', x: 13, y: 19, z: -27, w: 18, h: 9, d: 18, ambient: .66 }
    ],
    lights: [
      { at: [-29, 12.5, 14], r: 9 }, { at: [-20, 12.5, 12], r: 8 }, { at: [-29, 12.5, 1], r: 9 }, { at: [-19, 12.5, -1], r: 8 }, { at: [-24, 15, 8], r: 11 }, { at: [-28, 8, -10], r: 7 }, { at: [-34, 4.5, -20], r: 9 },
      { at: [-3, 2.5, -4], r: 8 }, { at: [6, 2.5, -4], r: 8 }, { at: [1.5, 3, 4], r: 8 }, { at: [1, 12.5, -10], r: 8 }, { at: [9, 12.5, -10], r: 8 }, { at: [5, 13, -3], r: 8 },
      { at: [26, 17, -14], r: 9 }, { at: [35, 17, -14], r: 9 }, { at: [30, 17, -23], r: 9 }, { at: [8, 23, -19], r: 8 }, { at: [14, 26, -24], r: 8 }, { at: [18.5, 29, -30], r: 8 },
      { at: [-16, 13, 2], r: 8 }, { at: [-8, 13, 2], r: 7 }, { at: [-28, 12, 20], r: 8 }
    ],
    checkpoints: [[30, 0, 33], [4, 0, 27], [-24, 10, 10], [8, 20, -10], [-12, 30, -31], [30, 14, -18], [33, 6, 4], [-34, 2, -20]],
    sites, graph: 'b|a > c > top',
    gates: [{ id: 'g1', x: 8, y: 20, z: -20, w: 4, yaw: 0, needs: ['c'] },
      { id: 'g2', x: 16, y: 10, z: -2.3, w: 4.6, yaw: 0, needs: ['a', 'b'], any: true },            // the ice climb to the second shelf
      { id: 'g3', x: -12.8, y: 20, z: -3.35, w: 3.8, yaw: 0, needs: ['a', 'b'], any: true }],       // and the head of the icicle steps
    portals: { in: { x: 30, y: 0, z: 37.6, yaw: PI }, out: { x: 36.6, y: 6, z: 4, yaw: -PI / 2 } },
    zones: [
      { x: 30, y: 0, z: 33, r: 6, yaw: .7, pitch: .3, dist: 10.5 },
      { x: 4, y: 0, z: 25, r: 8, yaw: null, pitch: .42, dist: 10 }
    ],
    secrets: [[1.5, 0, -5], [5, 10, -11.6], [37.4, 6, -7.6]],
    chests: [[-37.2, 2, -23.4], [9.4, 10, -11], [36.8, 14, -23.6], [-21, 30, -37]],
    nooks: [[1.5, 0, -5], [5, 10, -11.6], [37.4, 6, -7.6], [-37.2, 2, -23.4], [36.8, 14, -23.6]],
    props: ['icicle chime', 'wool tuft', 'supply sled', 'frozen fish block', 'reed raft'],
    mechanic: { id: 'ice', family: 'ice' },
    find: { id: 'frozen_fish', name: 'The Fish That Looks', at: [-14.5, 0, 14], r: 2, v: 'HIT', p: { targets: [{ x: -16.2, y: 0, z: 13 }], n: 1, times: 3 } },
    leave: { style: 'sail', name: 'The egg raft', hint: 'Board the reed raft', prop(b, l) { for (let i = -2; i <= 2; i++) b.box(i * .62, .12, 0, .58, .26, 3.4, i % 2 ? '#c8a868' : '#b89050', 'wood'); for (const z of [-1.2, 1.2]) b.box(0, .3, z, 3.3, .14, .22, '#6a4a2a', 'wood'); b.box(0, 1.3, 1.3, .14, 2.2, .14, '#6a4a2a', 'wood'); l.box(0, 2.4, 1.3, .4, .5, .4, '#ffd27a'); } }
  }, [30, 0, 37.6], [36.6, 6, 4]);

  map.art = a => {
    const K = painter(map, a), blue = ['#7cc8ec', '#5aa8e0', '#98dcf4', '#74bce8'], white = '#f4ffff', warm = '#ffcf7a';
    /* the three curtains, frozen mid-pour and lit from inside: full columns at their sides, fringes over the mouths */
    const column = (x, z, top, bot, w, i) => {
      for (let y = top, n = 0; y > bot + .05; y -= 2.6, n++) { const h = Math.min(2.6, y - bot), q = w * (1 - n * .05); a.glow(x, y - h / 2, z + n * .05, q, h + .05, .6, blue[(i + n) % 4]); }
      a.glow(x, top + .1, z - .5, w * 1.1, .34, 1.4, '#d8fbff'); a.glow(x, (top + bot) / 2, z + .4, .12, (top - bot) * .6, .1, white);
    };
    const icicle = (x, y, z, h, c) => { a.glow(x, y - h / 2, z, .24, h, .24, c); a.glow(x, y - h - .16, z, .12, .34, .12, white); };
    const fringe = (x0, x1, z, y, len, seed) => { for (let x = x0; x <= x1; x += .55) icicle(x, y, z + hash(seed, x) * .25, .4 + hash(x, seed) * len, blue[(x * 2 | 0) & 3]); };
    // the top drop, over the falls head's lip and the chimney mouth
    for (let i = 0; i < 26; i++) { const x = -17 + i * 1.3, mouth = Math.abs(x - 8) < 3.4; column(x, -17.6 + (i % 3) * .22, 30.2, mouth ? 26.4 : 20 + hash(i, 1) * 1.2, 1.34, i); }
    // the middle drop, over the second cave
    for (let i = 0; i < 17; i++) { const x = -4 + i * 1.1, side = x < -1.6 || x > 11.2; column(x, -2.6 + (i % 3) * .2, 20.2, side ? 10 + hash(i, 2) * .8 : 16.2 + hash(i, 3) * 1.2, 1.14, i + 1); }
    // the bottom drop, into the basin: you duck behind it
    for (let i = 0; i < 18; i++) { const x = -8 + i * 1.1, side = x < -5.4 || x > 8.6; column(x, 6.4 + (i % 3) * .2, 10.2, side ? -1 + hash(i, 4) : 6.3 + hash(i, 5) * 1.4, 1.14, i + 2); }
    fringe(-14, -8.6, 6.3, 9.8, 1.6, 3); fringe(12.5, 15.6, 6.3, 9.8, .5, 4); fringe(-18, -5, -2.8, 19.6, 1.4, 5); fringe(-31, -17, -3.2, 17, 1, 6); fringe(-31, -18, 17.6, 17, .9, 7); fringe(22.6, 38, -10.4, 21, .9, 8); fringe(-38, -29, -16.4, 7, .8, 9);
    // the dark pool under frozen foam
    for (let i = 0; i < 46; i++) { const x = -11.4 + hash(i, 1) * 25, z = 8.6 + hash(i, 2) * 9, s = .5 + hash(i, 3) * 1.3; if (i % 3 === 0 || z < 10) K.box(x, -.95, z, s, .22, s, i % 2 ? '#d8f4fc' : '#a8e0f0', 'snow', i); }
    for (let i = 0; i < 14; i++) rock(K, -12.6 + i * 2, 0, 19 + hash(i, 8) * .5, .5 + hash(i, 9) * .4, '#e4f4ff', '#a8d0ec', 'snow', i);

    // icicle teeth under every roof
    const under = (x0, z0, x1, z1, y, n, seed) => { for (let i = 0; i < n; i++) icicle(x0 + hash(seed, i) * (x1 - x0), y, z0 + hash(i, seed) * (z1 - z0), .3 + hash(i, seed, 2) * 1.1, i % 3 ? '#a8f0ff' : '#d8c8ff'); };
    under(-31, -2, -18, 17, 17, 44, 1); under(-4, -6, 7, 5, 6.2, 16, 2); under(0, -12, 10, -4, 16, 16, 3); under(23, -25, 38, -11, 21, 30, 4);
    // glowing crystals along the walls of the caves
    const glows = [['#8ae8ff', '#c8f4ff', '#b8a0ff'], ['#a8f0ff', '#ffffff', '#78c8ff']];
    for (const [x, y, z, i] of [[-31.2, 10, -2, 1], [-31.2, 10, 16.8, 2], [-18, 10, 16.8, 3], [-18, 10, -1.8, 4], [-31.2, 10, 8, 5], [-4.2, 0, -6, 6], [7, 0, -6, 7], [-4.2, 0, 2, 8], [0, 10, -12, 9], [10, 10, -12.2, 10], [10, 10, -4, 11], [23, 14, -25, 12], [38, 14, -25, 13], [38, 14, -11.4, 14], [23, 14, -20, 15], [-38, 2, -17, 16], [-29, 2, -24, 17], [-38, 2, -24, 18], [6.4, 20, -18, 19], [20.6, 26.6, -28, 20]]) crystals(K, x, y, z, glows[i % 2], .9, i);
    // the whistling cave: a frozen organ of pipes at its back and a ring cut in the floor
    for (let i = 0; i < 11; i++) { const h = 2.2 + Math.sin(i / 10 * PI) * 2.6; a.glow(-29.6 + i * 1.05, 10 + h / 2, -2.6, .7, h, .5, blue[i % 4]); a.box(-29.6 + i * 1.05, 10 + h + .15, -2.6, .86, .3, .66, white, 'snow'); }
    K.hoop(-24.5, 10, 8, 4.6, '#e8fbff', .24, 1); K.hoop(-24.5, 10, 8, 2.4, '#3c74b0', .5); K.spokes(-24.5, 10, 8, .4, 2.2, 6, '#e8fbff', .18);
    // the second shelf: a frost flower; the falls head: the river's last ripples, frozen
    K.hoop(8, 20, -10, 5.4, '#e8fff8', .2, 1); K.hoop(8, 20, -10, 3.6, '#5ca8c8', .5); K.spokes(8, 20, -10, .4, 3.4, 6, '#c8f4ff', .2); K.spokes(8, 20, -10, 1.6, 2.6, 12, '#c8f4ff', .14, .26);
    for (let i = 0; i < 9; i++) { const x = -19 + i * 3.4; K.decal(x, 30, -31 + Math.sin(i) * 2, 2.2, .2, '#7ab8e4', .4 * Math.cos(i)); K.decal(x + 1, 30, -35 + Math.cos(i) * 2, 1.8, .16, '#7ab8e4', -.3); }
    // standing ice at the head, the great spout the river left behind
    for (let i = 0; i < 9; i++) { const x = -22 + i * 3.8, h = 3 + Math.sin(i / 8 * PI) * 5; a.glow(x, 30 + h / 2, -42.4 - (i % 2), 2.4, h, 1.6, blue[i % 4]); a.box(x, 30 + h + .3, -42.4 - (i % 2), 2.8, .6, 2, white, 'snow'); }

    // the chime grotto: a frozen ring dance floor and crystal thickets along its walls
    K.hoop(30.5, 14, -18, 5, '#e8ffff', .22); K.hoop(30.5, 14, -18, 3.2, '#3c74b0', .4, 1); K.spokes(30.5, 14, -18, .5, 3, 8, '#e8ffff', .14);
    for (let i = 0; i < 14; i++) crystals(K, i % 2 ? 22.7 : 38.3, 14, -25 + i * 1.05, ['#8ae8ff', '#b8a0ff', '#e0f8ff'], .7 + hash(i, 12) * .5, i + 60);

    // the camp: two tents, a fire, the sled, wool tufts, a signpost of skis
    const tent = (x, z, c) => { for (let i = 0; i < 4; i++) K.box(x, .4 + i * .6, z, 3 - i * .7, .62, 2.6, i % 2 ? c : '#e8d8b8', 'cloth'); K.box(x, 2.8, z, .2, .8, .2, '#5a3a2a', 'wood'); K.glow(x - 1.52, .5, z, .06, .8, .7, warm); };
    tent(36.4, 29, '#a85848'); tent(36.4, 37.4, '#487890');
    for (const s of [-1, 1]) K.box(21 + s * .7, .1, 37, .18, .2, 2.8, '#7a4a2a', 'wood'); K.box(21, .42, 37.2, 1.6, .2, 2, '#b07848', 'wood'); K.box(21, .9, 37.3, 1.2, .8, 1.2, '#c83a4a', 'cloth');
    a.fire(35, .2, 33, ['#ffb347', '#ff7a3d']); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; a.box(35 + Math.sin(q) * .5, .1, 33 + Math.cos(q) * .5, .3, .2, .3, '#4a4458', 'stone'); }
    for (const [x, y, z] of [[23, 0, 38.6], [-33, 10, 14], [-29.4, 2, -23], [33, 14, -12], [-6, 10, 4.4]]) { K.ball(x, y + .2, z, .42, '#f4e8d0', 'fur'); K.ball(x + .5, y + .1, z + .3, .28, '#d8b890', 'fur'); }
    // lanterns the last expedition left, marking the ways up
    const lantern = (x, y, z) => { a.box(x, y + .9, z, .14, 1.8, .14, '#6a4a32', 'wood'); a.glow(x, y + 2, z, .4, .46, .4, warm); a.box(x, y + 2.3, z, .56, .12, .56, '#3a2a22', 'wood'); };
    for (const [x, y, z] of [[11, 0, 7.6], [20.6, 0, 7.6], [13, 10, -2.4], [19.4, 10, -2.4], [29, 6, -9.4], [35, 6, -9.4], [14, 0, 33], [28.4, 6, 8.4], [-4, 0, 20.4], [-14.6, 30, -24.6], [6, 30, -39.4]]) lantern(x, y, z);
    // frozen fish in clear blocks round the basin
    const fish = (x, y, z, yaw) => { a.glow(x, y + .5, z, 1.3, 1, .16, '#b8ecff', 0, yaw, 0); a.glow(x, y + 1.02, z, 1.36, .08, .3, white, 0, yaw, 0); a.box(x, y + .5, z, .7, .34, .24, '#e86a4a', 'scale', 0, yaw, 0); a.box(x - Math.cos(yaw) * .45, y + .5, z + Math.sin(yaw) * .45, .2, .5, .14, '#c8483a', 'scale', 0, yaw, 0); };
    fish(-16.2, 0, 12, 1.4); fish(-15.4, 0, 17.6, .3); fish(16.4, 0, 14, -1.2); fish(-24, 10, 16.6, .2);
    // the chime grotto: a beam of tuned icicles
    for (const x of [24, 37]) a.box(x, 16.6, -24.6, .4, 5.2, .4, '#7a5238', 'wood');
    a.box(30.5, 19.2, -24.6, 13.6, .4, .4, '#7a5238', 'wood');
    for (let i = 0; i < 9; i++) { const h = 1.1 + i * .2; a.glow(25.5 + i * 1.25, 19 - h / 2, -24.6, .34, h, .34, blue[i % 4]); }
    // pines and drifts on the gorge's shoulders, and the far white range
    const pine = (x, y, z, s) => { a.box(x, y + .7 * s, z, .5 * s, 1.4 * s, .5 * s, '#5a3a28', 'bark'); for (let i = 0; i < 4; i++) { const w = (3 - i * .65) * s; a.box(x, y + (1.6 + i * .9) * s, z, w, .7 * s, w, '#2c5c58', 'leaf', 0, i * .5, 0); a.box(x, y + (1.98 + i * .9) * s, z, w * .75, .14, w * .75, '#f4faff', 'snow', 0, i * .5, 0); } };
    scatter(a, 110, 21, [-43, -43, 43, 43], (y, x, z) => y >= 13 && !(x > -24 && x < 15 && z < -23) && !(y === 20 && x > -18 && x < 22 && z > -18 && z < -3), (x, y, z, i) => { if (i % 3) pine(x, y, z, .7 + hash(i, 3) * .7); else rock(K, x, y - .2, z, 1 + hash(i, 5), '#f4faff', '#a8c8e8', 'snow', i); });
    for (const [x, z] of [[-13, 34], [14.4, 40], [-20, 36], [-30, 33], [24, 42], [-9, 41]]) pine(x, 0, z, .9);
    // the river's splash, frozen in a crown of spikes round the falls head
    for (let i = 0; i < 46; i++) {
      const u = i / 46, side = i % 3, x = side === 0 ? -23.8 : side === 1 ? 14.8 : -23 + hash(i, 4) * 37, z = side === 2 ? -40.8 : -39 + hash(i, 6) * 19;
      if (x > 6 && x < 22 && z < -33) continue;
      const h = .6 + hash(i, 7) * 1.8; a.glow(x, 30 + h / 2, z, .34, h, .34, blue[i % 4], 0, u * 7, (hash(i, 8) - .5) * .7); a.box(x, 30.1, z, 1.2, .24, 1.2, white, 'snow', 0, u * 9, 0);
    }
    // drifts, tracks and broken ice underfoot
    for (const [x, y, z, w, d, n, seed] of [[30, 0, 34, 12, 9, 26, 51], [4, 0, 27, 16, 12, 34, 52], [-12, 30, -31, 20, 14, 30, 53], [8, 20, -10, 16, 13, 18, 54], [3, 10, 2, 22, 6, 24, 55], [30.5, 14, -18, 14, 13, 22, 56], [32, 6, 1, 11, 16, 16, 57]]) K.litter(x, y, z, w, d, ['#ffffff', '#cfe4f8', '#a8cbea'], n, .5, seed);
    for (let i = 0; i < 18; i++) { const u = i / 18; for (const e of [-.24, .24]) K.decal(27 + e - u * 17, 0, 32.4 - u * 6 + Math.sin(u * 7) + (e > 0 ? .34 : 0), .26, .34, '#9cb4d8', 1.2, .036); }
    for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1; rock(K, 30.5 + side * 8.2, 14, -25 + hash(i, 3) * 14, .5 + hash(i, 5) * .5, '#e4f4ff', '#8ab8e4', 'snow', i); }

    for (const [x, y, z] of [[1, 2, 7], [8, 23, -4], [-12, 33, -36], [-24, 14, 8], [30, 17, -18], [1, 1.5, -3]]) a.sparkle(x, y, z, 7, [white, '#c8fff8'], 1.8, .3);
    for (let i = 0; i < 22; i++) { const x = -52 + i * 5, h = 34 + hash(i, 6) * 22; a.far(x, -14 + h / 2, -58 - hash(i) * 6, 7, h, 4, '#7c98c0', 'stone'); a.far(x, -13.6 + h, -58 - hash(i) * 6, 7.2, 1, 4.2, '#e8f4ff', 'snow'); }
  };
  return map;
})();

/* ================================================================================================
   26  The Thorn Citadel: a black crag keep in a dry moat, two bastions, a bone-pale chapel and
   thorn hedges that creep shut; the keep roof is only reached from inside the crag
   ================================================================================================ */
const citadel = (() => {
  const hedge = (pts, w = 1.6, y = 3) => up({ line: pts, w, rough: .2 }, y);
  const HEDGES = [[[[19, 9], [25, 9], [25, 12]], 1.6, 3], [[[-22, 22], [-27, 22]], 1.6, 3], [[[-27, -23], [-27, -31]], 1.8, 4], [[[-33, -20], [-33, -28], [-28, -36]], 1.8, 4], [[[30, -22], [34, -30], [28, -38]], 1.8, 4]];
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: 0, seed: 26, skin: 'moor', rock: 'blackrock',
    ops: [
      // the dry moat, then the ward it guards
      { op: 'gorge', pts: [[-41, -14], [-41, 22], [-34, 27], [14, 27]], w: 7, y: -4, rough: .3 },
      flat(rc(-16, 4, 16, 24), 4), flat(rc(-4, 30.4, 4, 34), 0),
      // the two bastions and the crag the keep grows out of
      up(rd(-28, -6, 10.5, .2), 12), up(rd(28, -8, 10.5, .2), 12),
      up(rd(0, -15, 13.5, .2), 22),
      flat(rc(21, -1, 35, 4), 12),
      // the chapel terrace and the garden gate
      flat(rc(-11, -44, 11, -30), 8), flat(rc(24, 20, 40, 38), 8),
      // the causeway into the crag's side, on its arch
      flat(rc(-19, -10, -6, -6), 12),
      hollow(rc(-18, -11, -14, -5), 0, 9.4),
      // cliff paths round the crag
      trail([[-14, 4, 14], [-22, 6, 17], [-32, 10, 14], [-34, 12, 6], [-30, 12, 0]], 4.6, { skin: 'aisle' }),
      trail([[11.4, 4, 15.5], [20, 0, 16]], 4.4),
      trail([[20, 0, 16], [27.4, 3, 16], [34, 6, 13], [38, 6, 10], [38.4, 10, 0], [37.4, 12, -7]], 4.6, { skin: 'aisle' }),
      trail([[37.4, 6, 12.6], [36.8, 6, 15], [34, 8, 22]], 4.6, { skin: 'aisle' }),
      trail([[26, 8, 30], [20, 5, 36], [10, 0, 37]], 4.4, { skin: 'aisle' }),
      trail([[-24, 12, -14], [-20, 11, -28], [-16, 9, -36], [-9, 8, -38]], 4.6, { skin: 'aisle' }),
      trail([[24, 12, -16], [22, 11, -28], [16, 9, -36], [9, 8, -38]], 4.6, { skin: 'aisle' }),
      // the chapel stair-road: a notch into the back of the crag and round inside it to the roof
      trail([[0, 8, -32], [0, 8, -23], [8, 12, -23], [11.4, 16.2, -15], [8.4, 20, -8], [2.6, 22, -7]], 4.2, { skin: 'aisle' }),
      // ways out of the moat
      trail([[-41, -4, -3], [-41, 0, -16.5]], 6), trail([[5, -4, 27], [18.5, 0, 27]], 6),
      // the crypt under the chapel, open at both its ends
      hollow(rc(-8, -42, 8, -33), 0, 6), bore([[-6, 0, -34], [-6, 0, -29]], 4.4, 5), bore([[6, 0, -34], [6, 0, -29]], 4.4, 5),
      // a lookout past the wall
      flat(rd(-40, -24.5, 3), 12),
      ...HEDGES.map(([p, w, y]) => hedge(p, w, y)),
      ...HEDGES.map(([p, w, y]) => paint({ line: p, w: w + .4 }, 'thorn', { walk: false, y })),
      paint(rc(-16, 4, 16, 23), 'court', { y: 4 }), paint(rc(-18.4, -10, -6, -6), 'aisle', { y: 12 }), paint(rd(-28, -6, 10.6), 'court', { y: 12 }), paint(rd(28, -8, 10.6), 'court', { y: 12 }),
      paint(rd(0, -15, 13.6), 'slate', { y: 22 })
    ]
  };

  // thorn walls creep shut across the paths and wither open; the moon bell withers them all for a while
  const thorn = (x, y, z, w, d, phase) => ({ k: 'block', x, z, y0: y - .6, y1: y + 2.6, w, d, skin: 'thorn', cycle: { open: 7, shut: 3.5, phase }, when: { flag: 'moon', not: true, on: true, secs: .6 } });
  const bloom = (x, y, z) => disc(x, y, z, 1.9, { skin: 'bloom', hold: 'none', open: true, when: { flag: 'moon', on: true, secs: .8 } });
  const pieces = [
    bridge([0, 0, 31.2], [0, 4, 23.9], { w: 3.6, skin: 'aisle' }),                 // the drawbridge: s0 to s1
    climb([24, 4], [28, 4], 0, 12, 0, 'vine'),                                    // up the east bastion
    climb([-6, -6], [-6, -10], 12, 22, -PI / 2, 'vine'),                          // the thorn vine inside the crag
    { k: 'pad', x: -10, y: -4, z: 27.8, to: [-10, 4, 18], h: 3.5, kind: 'mushroom', r: 1.2 },  // a night-bloom springs you up
    zip([0, 22, -1.9], [-9.5, 4, 20.5], {}),
    thorn(-27, 8, 15.6, .9, 5, 0), thorn(38, 8, 5, 5, .9, 4), thorn(-22.2, 11.5, -21, 5, .9, 2), thorn(23, 11.5, -22, 5, .9, 6), thorn(15.5, 2.6, 36.5, .9, 5, 1),
    // moon-bell blooms past the east bastion
    bloom(34.8, 12, -17.4), bloom(37.4, 12, -20.8), bloom(39.2, 12.4, -23.8), bloom(39.2, 12.8, -27.2),
    disc(37.6, 13, -31.6, 3, { skin: 'bloom', hold: 'pillar', open: true }),
    bridge([-35.6, 12, -12.8], [-40, 12, -22.4], { w: 2.6, skin: 'wall' }),
    bridge([6, 8, -42], [17, 9, -42], { w: 2.4, sag: .1, skin: 'aisle' }),
    deck(19.4, 9, -42, 5, 4.6, { skin: 'aisle', hold: 'pillar' }),
    ...[[-14.6, 5.4], [14.6, 5.4], [-14.6, 21.6], [14.6, 21.6]].map(([x, z]) => hid(x, 4, z, .7, 2.6, .7))
  ];

  const sites = {
    a: site(0, 4, 14, 18, 14), b: site(-28, 12, -6, 14, 16), c: site(28, 12, -8, 14, 16), top: site(0, 22, -14, 10, 8),
    lm: site(0, 8, -37, 3, 3), hide: site(-30, -4, 27, 6, 6), npc: site(3.8, 0, 35, 2, 2), s0: site(0, 0, 32.3, 1, 1), s1: site(0, 4, 22.2, 1, 1)
  };
  const map = finish({
    id: 'shadow_citadel', name: 'The Thorn Citadel', line: 'Two families. One table. Mind the thorns.', cast: 'wedding', feel: 'open',
    theme: { sky: ['#140826', '#b0506e'], fog: [50, 160], sun: '#ffd6ea', light: [.84, .76, .92], air: ['#ffd0e8', '#ffffff'], abyss: { type: 'water', colors: ['#0e0a22', '#1c1032', '#54285e'] } },
    floorY: -14,
    palette: { top: '#8a7a9e', side: '#524264', under: '#2e2440', trim: '#d4b8e2', pattern: 'stone' },
    skins: {
      moor: { top: '#5e7058', side: '#4a3658', under: '#2a1e34', trim: '#a8b080', pattern: 'leaf' },
      blackrock: { top: '#3a2e4c', side: '#453458', under: '#20162c', trim: '#8a70a0', pattern: 'stone' },
      court: { top: '#c4aecc', side: '#645076', under: '#382c4a', trim: '#ffd27a', pattern: 'stone' },
      wall: { top: '#8e809e', side: '#564668', under: '#30283e', trim: '#d4b8e2', pattern: 'brick' },
      aisle: { top: '#a8486a', side: '#4c3654', under: '#2a1e34', trim: '#ffd27a', pattern: 'cloth' },
      slate: { top: '#74749c', side: '#46406a', under: '#282444', trim: '#ffd27a', pattern: 'roof' },
      thorn: { top: '#4a2444', side: '#3a1c34', under: '#1a0c18', trim: '#c83a6a', pattern: 'bark' },
      bloom: { top: '#e8b8ff', side: '#7a4ca0', under: '#4a2c6a', trim: '#ffffff', pattern: 'leaf' }
    },
    land, pieces, walks: {},
    start: [0, 0, 36], exit: [32, 8, 28],
    flags: ['moon'],
    switches: [{ flag: 'moon', k: 'bell', at: [35, 12, -14.2], mode: 'timed', secs: 20 }],
    checkpoints: [[0, 0, 36], [0, 4, 14], [-28, 12, -6], [28, 12, -8], [0, 22, -14], [0, 8, -36], [32, 8, 28], [-30, -4, 27]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: 0, y: 8, z: -26, w: 4, yaw: 0, needs: ['c'] }, { id: 'g2', x: -10, y: 12, z: -8, w: 4, yaw: PI / 2, needs: ['c'] },
      { id: 'g3', x: 26, y: 0, z: 4.7, w: 4.6, yaw: 0, needs: ['a', 'b'], any: true },              // the thorn climb to the east bastion
      { id: 'g4', x: 37.8, y: 7.6, z: 6, w: 7, yaw: 0, needs: ['a', 'b'], any: true },                // the cliff path round the back of it
      { id: 'g5', x: 22, y: 11.2, z: -25.5, w: 6, yaw: .6, needs: ['a', 'b'], any: true }],         // and the wall walk from the north
    portals: { in: { x: 0, y: 0, z: 39.8, yaw: PI }, out: { x: 36.4, y: 8, z: 28, yaw: -PI / 2 } },
    zones: [
      { x: 0, y: 0, z: 35, r: 5.5, yaw: null, pitch: .2, dist: 11 },
      { x: 0, y: 4, z: 15, r: 8, yaw: null, pitch: .5, dist: 9.4 },
      { x: 0, y: 8, z: -32, r: 3.6, yaw: PI, pitch: .42, dist: 8.6 },          // turn to face the chapel gate
      { x: -17, y: 12, z: -8, r: 3, yaw: -1.25, pitch: .42, dist: 8.6 }        // and the one in the crag's side
    ],
    secrets: [[-40.6, 12, -25.4], [37.6, 13, -32.4], [20, 9, -42]],
    chests: [[-33.6, -4, 28.6], [-35, 12, -1.4], [5.6, 8, -42], [-41, -4, 16]],
    nooks: [[-40.6, 12, -25.4], [37.6, 13, -32.4], [20, 9, -42], [-33.6, -4, 28.6], [-41, -4, 16]],
    props: ['long bench', 'place card', 'wedding shears', 'moon bell', 'night-bloom pad', 'wedding cake table'],
    mechanic: { id: 'thorn_growth', family: 'growth' },
    find: { id: 'biting_rose', name: 'The Rose That Bites', at: [19.4, 9, -42], r: 2, v: 'POSE', p: { at: { x: 19.4, y: 9, z: -42 }, seq: [1, 4, 0] } },
    leave: { style: 'walk', name: 'The garden gate', hint: 'Step through the roses', prop() {} }
  }, [0, 0, 39.8], [36.4, 8, 28]);

  map.art = a => {
    const K = painter(map, a);
    const keep = ['#6a5880', '#5c4c74', '#74628a'], vine = ['#2c1a30', '#3a2038', '#241428'], rose = ['#e83a6a', '#c8285a', '#ff6a8a'], gold = '#ffd27a', ivory = '#f4ecd8';
    const spire = (x, y, z, s, flag) => {
      for (let i = 0; i < 6; i++) a.box(x, y + i * .9 * s, z, (3.4 - i * .52) * s, .94 * s, (3.4 - i * .52) * s, i % 2 ? '#8a2c58' : '#a8386a', 'roof', 0, i % 2 ? PI / 4 : 0, 0);
      a.glow(x, y + 5.7 * s, z, .3, 1.1, .3, gold); a.box(x + .7 * s, y + 6 * s, z, 1.3 * s, .7 * s, .06, flag ? ivory : '#c83a5a', 'cloth');
    };
    const turret = (x, z, y0, y1, r, i) => { for (let y = y0; y < y1; y += 3) { const h = Math.min(3, y1 - y) + .05; a.box(x, y + h / 2, z, r * 2, h, r * 2, keep[(y + 30) / 3 % 3 | 0], 'brick'); a.box(x, y + h / 2, z, r * 1.95, h - .03, r * 1.95, keep[2], 'brick', 0, PI / 4, 0); } a.box(x, y1 + .2, z, r * 2.5, .4, r * 2.5, '#d4b8e2', 'stone', 0, PI / 4, 0); spire(x, y1 + .8, z, r / 1.5, i % 2); };

    /* THE KEEP: the crag dressed as a castle, turrets on its rim, lit windows, the heart window over the ward */
    turret(-9.6, -5, 19, 28, 1.5, 0); turret(9.8, -21, 19, 30, 1.6, 1); turret(-10, -24.6, 19, 31, 1.7, 2); turret(12.4, -6.4, 0, 25, 1.4, 3);
    const face = (x, from) => { for (let z = from; z > -16; z -= .25) if (a.ground(x, z) >= 21) return z + .25; return null; };
    for (let x = -10.5; x <= 10.5; x += 3) {
      const z = face(x, 2); if (z === null) continue;
      a.box(x + 1.5, 11, z - .1, .9, 22, .7, '#564668', 'brick'); a.box(x + 1.5, 21.6, z, 1.2, .8, 1.1, '#d4b8e2', 'stone');
      for (const y of [6.4, 12, 17.4]) if (hash(x, y) > .3 && !(Math.abs(x) < 3 && y > 14)) { a.glow(x, y, z + .06, 1, 1.9, .12, hash(y, x) > .5 ? gold : '#ff9a70'); a.box(x, y + 1.15, z + .1, 1.45, .34, .4, '#d4b8e2', 'stone'); a.box(x, y, z + .14, .1, 1.9, .06, '#2a1e34'); }
      a.box(x, 22.5, z - .3, 1.3, 1, .8, keep[1], 'brick');
    }
    const hz = (face(0, 2) ?? -1.5) + .12;
    for (const [dx, dy, w, h] of [[-.9, .7, 1.7, 1.4], [.9, .7, 1.7, 1.4], [0, -.2, 3.4, 1.4], [0, -1.4, 2, 1.2], [0, -2.4, .8, .9]]) a.glow(dx, 17.2 + dy, hz, w, h, .2, '#ff5a8a');
    // thorn vines coiling up the crag and the bastions, with roses
    const climbing = (x, z, y0, y1, nx, nz, seed) => { for (let i = 0; i <= (y1 - y0) * 1.4; i++) { const y = y0 + i / 1.4, o = Math.sin(i * .5 + seed) * 1.1, px = x + nz * o, pz = z + nx * o; a.box(px, y, pz, .5, .8, .5, vine[i % 3], 'bark', 0, i, .5 * Math.cos(i)); if (i % 4 === 1) a.box(px + nx * .4, y, pz + nz * .4, .14, .6, .14, '#8a4868', 'bone', .7, 0, .7); if (i % 9 === 5) K.ball(px + nx * .5, y, pz + nz * .5, .38, rose[i % 3], 'leaf'); } };
    for (const x of [-7.5, 5.5]) { const z = face(x, 2); if (z !== null) climbing(x, z + .35, 1, 21, 0, 1, x); }
    climbing(-28, 4.7, 0, 11, 0, 1, 2); climbing(17.3, -8, 0, 11, -1, 0, 3); climbing(32, 4.4, 0, 11, 0, 1, 5);
    // bunting from the keep to the bastion towers and over the ward
    const bunting = (p, q, n, sag) => K.string(p, q, n, sag, (x, y, z, i) => { a.box(x, y - .34, z, .42, .56, .08, [ivory, '#c83a5a', '#ffd23d', '#8ac8ff'][i % 4], 'cloth'); a.box(x, y, z, .95, .05, .05, '#4a3040'); });
    bunting([-9.6, 28, -4.4], [-30, 20, -10], 22, 2.4); bunting([12.4, 26, -6.4], [30, 20, -11], 20, 2.4); bunting([-9.6, 27, -4], [12.4, 24.6, -5.8], 26, 2);

    // the bastion towers: a slim spire at the back of each, merlons round the rims
    turret(-36.4, -12.4, 0, 18, 1.5, 4); turret(36.6, 0.6, 0, 18, 1.5, 5);
    for (const [cx, cz] of [[-28, -6], [28, -8]]) for (let i = 0; i < 30; i++) { const an = i / 30 * TAU; K.box(cx + Math.sin(an) * 11.2, 11.6, cz + Math.cos(an) * 11.2, 1.2, 1.9, .8, keep[i % 3], 'brick', an); }
    // the gatehouses: towers, pointed arches and portcullis teeth over each great gate
    const gatehouse = (x, y, z, yaw, h) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), at = u => [x + c * u, z - s * u];
      for (const e of [-1, 1]) { const [px, pz] = at(e * 3); a.box(px, y + h / 2, pz, 1.8, h, 2, keep[1], 'brick', 0, yaw, 0); a.box(px, y + h + .2, pz, 2.2, .4, 2.4, '#d4b8e2', 'stone', 0, yaw, 0); spire(px, y + h + .8, pz, .6, e > 0); a.glow(px + s * 1.04, y + 3, pz + c * 1.04, .34, .8, .1, gold, 0, yaw, 0); }
      a.box(x, y + h - .7, z, 4.4, 1.4, 1.2, keep[0], 'brick', 0, yaw, 0);
      for (let i = -3; i <= 3; i++) { const [px, pz] = at(i * .58); a.box(px, y + h - 1.75, pz, .18, .8, .18, '#2a2438', 'metal', 0, yaw, 0); }
      for (let i = 0; i <= 10; i++) { const u = i / 10 * 2 - 1, [px, pz] = at(u * 2.4); K.ball(px, y + h + .3 - u * u * .5, pz, .36, i % 2 ? rose[i % 3] : vine[i % 3], 'leaf'); }
    };
    gatehouse(0, 8, -26, 0, 6.4); gatehouse(-10, 12, -8, PI / 2, 6.4);

    // the crypt: the wedding feast nobody cleared, by candlelight
    a.box(0, .5, -40.4, 9, .2, 1.6, '#8a5a3a', 'wood'); a.box(0, .66, -40.4, 9.2, .08, 1.8, ivory, 'cloth');
    for (let i = -3; i <= 3; i++) { a.box(i * 1.3, .9, -40.4, .5, .4, .5, i % 2 ? '#d8a83a' : ivory, 'metal'); a.box(i * 1.3 + .6, 1.05, -40.2, .1, .7, .1, ivory); a.glow(i * 1.3 + .6, 1.5, -40.2, .14, .24, .14, gold); }
    for (const x of [-7.4, -3.7, 3.7, 7.4]) { a.box(x, 3, -41.6, .7, 6, .7, '#d8d0c8', 'bone'); a.glow(x, 3.4, -41, .34, .5, .34, '#b8ffda'); }
    for (let i = 0; i < 14; i++) crystals(K, -7.4 + i * 1.1, 0, -33.6 - (i % 3) * .2, ['#c890ff', '#ff9ac8'], .5, i + 90);

    /* the ward: a carpet of petals, a love knot, candles, benches and place cards */
    K.hoop(-2.4, 4, 14, 3.2, '#c8385e', .42); K.hoop(2.4, 4, 14, 3.2, '#e8b850', .42, 0, .03); K.litter(0, 4, 14, 28, 17, ['#ff8ab0', '#ffd0dc', '#e83a6a', '#ffffff'], 60, .26, 31);
    for (const [x, z] of [[-14.6, 5.4], [14.6, 5.4], [-14.6, 21.6], [14.6, 21.6]]) { a.box(x, 5.2, z, .6, 2.4, .6, ivory, 'bone'); a.box(x, 4.15, z, 1, .3, 1, gold, 'metal'); a.glow(x, 6.7, z, .3, .6, .3, gold); }
    const bench = (x, y, z, yaw) => { a.box(x, y + .45, z, 3.2, .18, .8, '#8a5a3a', 'wood', 0, yaw, 0); a.box(x, y + .9, z, 3.2, .5, .16, '#a8704a', 'wood', 0, yaw, 0); for (const s of [-1.3, 1.3]) a.box(x + Math.cos(yaw) * s, y + .2, z - Math.sin(yaw) * s, .2, .4, .7, '#5a3a2a', 'wood', 0, yaw, 0); };
    for (const [x, z] of [[-12.6, 9], [-12.6, 19], [12.6, 9], [12.6, 19]]) bench(x, 3.8, z, PI / 2);
    // bastion floors: a crest on one, a compass on the other
    K.hoop(-28, 12, -6, 5.4, '#d8c0e8', .24); K.hoop(-28, 12, -6, 4.3, '#8a2c58', .7); for (const [dx, dz, w, d] of [[0, 0, 1, 5.4], [0, -1, 4, 1], [-1.6, 1.6, 1, 1.6], [1.6, 1.6, 1, 1.6]]) K.decal(-28 + dx, 12, -6 + dz, w, d, gold, 0, .03 + w * .001);
    K.hoop(28, 12, -8, 5.6, gold, .22); K.spokes(28, 12, -8, 1, 5.2, 4, '#e8d8ff', .7); K.spokes(28, 12, -8, 1, 3.8, 4, '#8a2c58', .5, PI / 4); K.hoop(28, 12, -8, 1.1, gold, .4);
    K.hoop(0, 22, -14, 3.6, gold, .26); K.spokes(0, 22, -14, .6, 3.4, 8, '#8a2c58', .3);
    // the chapel: tall coloured windows standing behind it and candles
    for (let x = -9; x <= 9; x += 3.6) { a.box(x, 8, -44.4, .8, 16, .8, keep[0], 'brick'); if (x < 9) { a.glow(x + 1.8, 13.4, -44.6, 1.8, 4.4, .14, ['#ff6a9a', '#6ac8ff', gold, '#b080ff', '#6affb0'][Math.abs(Math.round(x / 3.6)) % 5]); a.box(x + 1.8, 16, -44.5, 2.9, .7, .6, '#d4b8e2', 'stone'); a.box(x + 1.8, 10.8, -44.5, 2.9, .5, .6, '#d4b8e2', 'stone'); } }
    a.box(0, 17, -44.4, 19, .8, 1, keep[1], 'brick'); for (let i = 0; i < 5; i++) a.box(0, 17.8 + i * .7, -44.4, 11 - i * 2.4, .72, .8, keep[i % 3], 'brick');
    for (const x of [-8.4, 8.4]) for (const z of [-33, -40]) { a.box(x, 8.9, z, .24, 1.8, .24, ivory, 'bone'); a.glow(x, 10.1, z, .24, .5, .24, gold); }
    K.litter(0, 8, -37, 18, 12, ['#ffd0dc', '#ffffff'], 40, .2, 32); K.hoop(0, 8, -37, 3, '#c8385e', .3);
    // the moon bell in its frame, the night blooms' moonlight
    for (const z of [-16.2, -12.2]) a.box(36.2, 14.4, z, .5, 4.8, .5, keep[1], 'brick');
    a.box(36.2, 17, -14.2, .7, .5, 5.2, vine[1], 'wood'); for (let i = 0; i < 3; i++) a.box(36.2, 16.2 - i * .55, -14.2, 1 + i * .34, .56, 1 + i * .34, i % 2 ? '#c8ccd8' : '#e8ecff', 'metal'); a.glow(36.2, 14.7, -14.2, .3, .3, .3, '#e8e0ff');
    for (const [x, y, z] of [[37.4, 12, -20.8], [39.2, 12.4, -23.8], [39.2, 12.8, -27.2]]) { a.glow(x, y - 1.4, z, .3, 1.6, .3, '#c890ff'); a.sparkle(x, y + .6, z, 1, ['#e8b8ff', '#ffffff'], 1, .2); }
    // the wedding cake table beside the garden gate
    [[3, 1, ivory], [2.2, .9, '#ffd8e8'], [1.4, .8, ivory]].reduce((y, [w, h, c]) => { a.box(38, y + h / 2, 21.8, w, h, w, c, 'cloth'); a.box(38, y + h, 21.8, w + .16, .14, w + .16, '#e83a6a'); return y + h; }, 8);
    // roses on an arch at the foot of the drawbridge
    for (let i = 0; i <= 22; i++) { const an = i / 22 * PI, x = -Math.cos(an) * 3.6, y = Math.pow(Math.sin(an), .75) * 6.2, z = 33.4; a.box(x, y, z, 1, 1, .9, vine[i % 3], 'bark', 0, 0, an); if (i % 3 === 1) K.ball(x, y + .3, z + .6, .46, rose[i % 3], 'leaf'); }
    // thorns: hedge tops bristle, the moat is choked at its far reaches, briars in the meadow
    const bramble = (x, y, z, i, s = 1) => { for (let k = 0; k < 5; k++) { const an = k / 5 * TAU + i; a.box(x + Math.sin(an) * .7 * s, y + (.4 + (k % 3) * .3) * s, z + Math.cos(an) * .7 * s, 1.1 * s, .16, .16, vine[k % 3], 'bark', 0, an, .6); } if (i % 3 === 0) K.ball(x, y + 1.1 * s, z, .34 * s, rose[i % 3], 'leaf'); };
    HEDGES.forEach(([pts, w, h], n) => { for (let s = 0; s + 1 < pts.length; s++) { const [x0, z0] = pts[s], [x1, z1] = pts[s + 1], len = Math.hypot(x1 - x0, z1 - z0); for (let u = 0; u <= len; u += 1.1) bramble(x0 + (x1 - x0) * u / len, h, z0 + (z1 - z0) * u / len, (u * 3 + n) | 0, .8); } });
    for (let i = 0; i < 46; i++) { const side = i % 3, x = side === 0 ? -43.6 + hash(i, 1) * 1.6 : side === 1 ? -34 + hash(i, 2) * 26 : -38.8 + hash(i, 2) * .8, z = side === 1 ? 29.6 + hash(i, 3) * .8 : -10 + hash(i, 4) * 30; bramble(x, -4, z, i); }
    // the moat: briars crowding its walls, and pale flowers that open in the dark
    for (let i = 0; i < 40; i++) { const x = -33 + i * 1.2, z = i % 2 ? 24.1 : 29.9; if (Math.abs(x) < 3 || Math.abs(x + 10) < 2) continue; a.box(x, -3.75, z, .12, .5, .12, '#8aa870', 'leaf'); a.glow(x, -3.4, z, .3, .16, .3, ['#e8d8ff', '#ff8ab0', '#b8ffda'][i % 3], 0, i, 0); for (let k = 0; k < 3; k++) a.box(x + .5, -3.6 + k * .5, z + (i % 2 ? -.15 : .15), 1.2, .14, .14, vine[k % 3], 'bark', 0, i + k, .5); }
    for (let i = 0; i < 22; i++) { const x = -44 + (i % 2) * 5.6, z = -8 + (i >> 1) * 2.9; a.glow(x + (i % 2 ? -.3 : .3), -3.6, z, .26, .26, .26, '#e8d8ff', 0, i, 0); a.box(x + (i % 2 ? -.3 : .3), -3.85, z, .1, .3, .1, '#8aa870', 'leaf'); }
    // briars and night flowers dotted over the meadows, clear of the ways
    scatter(a, 150, 26, [-37, -43, 43, 43], (y, x, z) => y === 0 && !(Math.abs(x) < 6 && z > 29), (x, y, z, i) => {
      if (i % 4 === 0) { if (K.clear(x, y + .8, z, 2, 1.2, 2)) bramble(x, y, z, i, .8); }
      else { a.box(x, y + .12, z, .12, .24, .12, '#8aa870', 'leaf'); a.glow(x, y + .3, z, .2, .12, .2, ['#ff8ab0', '#e8d8ff', '#ffd27a'][i % 3], 0, i, 0); }
    });
    // the outer curtain wall right round the grounds, low in front so it never walls off the eye
    const ring = [[-45.5, 45.5], [-45.5, -45.5], [45.5, -45.5], [45.5, 45.5], [-45.5, 45.5]];
    for (let k = 0; k < 4; k++) {
      const [x0, z0] = ring[k], [x1, z1] = ring[k + 1], n = 36, an = Math.atan2(x1 - x0, z1 - z0), high = k === 3 ? 1.4 : 9;
      for (let i = 0; i < n; i++) { const u = (i + .5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; for (let y = -10; y < high; y += 5) { const h = Math.min(5, high - y); a.box(x, y + h / 2, z, 1.6, h + .05, 91 / n + .08, keep[(i + (y + 10) / 5) % 3 | 0], 'brick', 0, an, 0); } if (i % 2) a.box(x, high + .5, z, 1.9, 1, 1.7, '#8e809e', 'brick', 0, an, 0); if (i % 6 === 3 && k < 3) a.glow(x - Math.sign(x) * (k === 1 ? 0 : .85), high - 3, z - (k === 1 ? Math.sign(z) * .85 : 0), k === 1 ? .5 : .2, 1.2, k === 1 ? .2 : .5, gold); }
      turret(x0, z0, -10, k === 0 || k === 3 ? 4 : 17, 2.6, k);
    }
    for (const [x, y, z] of [[0, 7, 14], [-28, 15, -6], [28, 15, -8], [0, 12, -36], [32, 11, 28], [0, 24, -14]]) a.sparkle(x, y, z, 7, ['#ffd0e8', '#ff6a8a', '#ffffff'], 1.4, -.2);
    // the far town, its walls and lit windows
    for (let i = 0; i < 13; i++) {
      const x = -54 + i * 9, h = 14 + hash(i, 8) * 20, w = 5 + hash(i, 9) * 3, z = -66 - (i % 2) * 7;
      a.far(x, -12 + h / 2, z, w, h, 3, i % 2 ? '#3c1e4c' : '#4a2858', 'brick');
      for (let k = 0; k < 4; k++) a.far(x, -12 + h + .5 + k * .8, z, w * (.9 - k * .24), .85, 3.2, '#6a2a58', 'roof');
      for (let k = 0; k < 2; k++) a.glow(x + (hash(i, k) - .5) * (w - 2), -12 + h - 3 - k * 3.4, z + 1.6, .8, 1.3, .1, '#ffc87a');
    }
  };
  return map;
})();

/* ================================================================================================
   36  The Clockwork Heart: inside the case. Brass walls close round, gear floors stand at five
   heights, a pendulum swings over its well and the great face looks down the north wall
   ================================================================================================ */
const clockwork = (() => {
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -12, y: 0, seed: 36, skin: 'board', rock: 'case',
    ops: [
      // the case: three tall walls and a low one in front, where the door is
      up(rc(-44, -44, -40, 44), 28), up(rc(40, -44, 44, 44), 30), up(rc(-40, -44, 40, -40), 34), up(rc(-40, 42, 40, 44), 3),
      paint(rc(-44, -44, -40, 44), null, { walk: false }), paint(rc(40, -44, 44, 44), null, { walk: false }), paint(rc(-40, -44, 40, -40), null, { walk: false }),
      // the winding door, the escapement loft, the gear gallery, the face room, the cuckoo's floor, the bell cote
      flat(rc(-40, 25, -28, 37), 4),
      flat(rd(22, 20, 9.6), 10),
      flat(rd(-28, -8, 9.6), 10),
      flat(rc(0, -22, 20, -2), 18),
      flat(rc(-26, -40, -8, -20), 28),
      flat(rc(24, -5, 37, 9), 26),
      // ledges: from the loft to the face room's foot, from the face room to the bell cote
      flat(rc(8, -2, 16, 13), 10), flat(rc(20, -5, 24, 7), 18),
      // the gear housing between the face room and the cuckoo, its one door, and the ledge beyond
      up(rc(-8, -40, -3, -10), 36), paint(rc(-8, -40, -3, -10), null, { walk: false }),
      bore([[1, 18, -16], [-9, 18, -16]], 4.6, 6),
      roofOp(rc(-19, -20, -8, -12), 16.4, 1.6, 'ribs'),
      // the pendulum well, with a counterweight standing in it
      down(rc(17, -40, 38, -18), -6), flat(rd(30, -29, 4.6), -2),
      trail([[20, -6, -19], [28.4, -2, -27.6]], 4.4), trail([[19.5, -6, -37], [6, 0, -37]], 4.6),
      // ramps: two down from the winding door, one up from the mainspring floor to the loft, one to the gallery
      trail([[-31, 4, 29], [-21, 0, 28]], 4.6, { skin: 'brass' }), trail([[-34, 4, 26], [-34, 4, 24], [-25, 0, 19]], 4.4, { skin: 'brass' }),
      trail([[-9, 0, 23], [-2, 3, 28], [6, 6.6, 28], [13.6, 10, 22]], 4.6, { skin: 'brass' }),
      trail([[-27, 0, 12], [-36.5, 3, 11], [-36.5, 6.4, 4], [-32, 10, -4]], 4.4, { skin: 'iron' }),
      // a slow gear's hatch, the loose tooth's shelf, the oil can's niche in the west wall
      down(rd(-33.6, 16, 3.4), -.4), flat(rd(36, 36, 3.6), 11.5),
      hollow(rc(-44, -12, -40, -5), 11, 5),
      paint(rd(22, 20, 9.7), 'copper', { y: 10 }), paint(rd(-28, -8, 9.7), 'iron', { y: 10 }), paint(rc(0, -22, 20, -2), 'face', { y: 18 }),
      paint(rc(-26, -40, -8, -20), 'oak', { y: 28 }), paint(rc(24, -5, 37, 9), 'copper', { y: 26 })
    ]
  };

  const tick = (x, y, z, r, dir, phase, o) => disc(x, y, z, r, { skin: 'gear', hold: 'none', spin: { period: 24, notches: 12, hold: 1.4, dir, phase }, freeze: 'escape', ...o });
  const pieces = [
    // the great minute hand, a narrow way from the gallery up to the face room: s0 to s1
    { k: 'ramp', a: [-19.4, 10, -8], b: [1.2, 18, -8], w: 3, flatA: 1.4, flatB: 1.2, skin: 'hand' },
    climb([10, -2], [14, -2], 10, 18, 0, 'bone'),                      // the tooth ladder up to the face room
    climb([24, -1], [24, 3], 18, 26, -PI / 2, 'cloth'),                // the bell rope up to the cote
    climb([-16, -20], [-12, -20], 18, 28, 0, 'bone'),                  // beyond the gate: up to the cuckoo
    // weights do the lifting
    { k: 'lift', x: -23.4, y: 0, z: 1.8, w: 3.6, d: 3.6, pts: [[-23.4, 10, 1.8]], mode: 'rider', speed: 4, skin: 'brass', look: 'basket' },
    { k: 'lift', x: 10.6, y: 0, z: 20, w: 3.6, d: 3.6, pts: [[10.6, 10, 20]], mode: 'rider', speed: 4, skin: 'brass', look: 'basket' },
    // the pendulum: take hold and swing across its well
    { k: 'vineswing', pivot: [27.5, 17, -23], a: [16, 0, -23], b: [39.1, 0, -23], dur: 2.4, style: 'chain' },
    // gears that tick round and carry whoever stands on them; the escapement lever stops them all
    tick(-5, .2, 8, 3.4, 1, 0), tick(2.6, .2, 4.6, 3, -1, 1), tick(-31, 10.2, -15.4, 3, 1, .5, { open: true }),
    tick(-33.6, -.2, 16, 2.8, -1, .3, { spin: { period: 48, notches: 12, hold: 3.2 } }),
    bridge([28, 10, 27], [34, 11.5, 34.6], { w: 2.6, skin: 'oak' }),
    bridge([-36.4, 10, -8], [-40.8, 11, -8.5], { w: 2.6, skin: 'oak' }),
    zip([-25, 28, -20.6], [-37, 4, 30], {}),                              // the cuckoo's line home to the door
    zip([-20, 28, -20.6], [18, 10, 17], {}),                            // and another down to the loft
    ...[[-24.4, 23.4], [37.4, 16], [-37.4, -36]].map(([x, z]) => hid(x, 0, z, 1.6, 2.4, 1.6))
  ];

  const sites = {
    a: site(-16, 0, 14, 16, 14), b: site(22, 10, 20, 14, 14), c: site(10, 18, -12, 18, 16), top: site(-18, 28, -29, 8, 8),
    lm: site(10, 18, -19, 4, 2), hide: site(30, -2, -29, 5, 5), npc: site(-31, 4, 27.6, 2, 2), s0: site(-20.6, 10, -8, 1, 1), s1: site(2.4, 18, -8, 1, 1)
  };
  const map = finish({
    id: 'clock', name: 'The Clockwork Heart', line: 'Give it back its tooth, and its minute.', cast: 'clock', feel: 'enclosed',
    theme: { sky: ['#140b18', '#6a4a38'], fog: [48, 150], sun: '#ffd8a0', light: [1, .86, .68], air: ['#ffd27a', '#c8a060'], abyss: { type: 'dark', colors: ['#140c14', '#2a1a18', '#ffb040'] } },
    floorY: -16,
    palette: { top: '#b89256', side: '#76522e', under: '#46301e', trim: '#f0d488', pattern: 'metal' },
    skins: {
      board: { top: '#8a5c3a', side: '#76522e', under: '#3c281a', trim: '#e8b870', pattern: 'wood' },
      case: { top: '#5e3a28', side: '#6a4430', under: '#38221a', trim: '#e8b870', pattern: 'wood' },
      brass: { top: '#c29c5c', side: '#80602e', under: '#4a361c', trim: '#f8e098', pattern: 'metal' },
      copper: { top: '#b87450', side: '#7a4434', under: '#48281e', trim: '#8ad8c0', pattern: 'metal' },
      oak: { top: '#a87048', side: '#5e3a28', under: '#38221a', trim: '#e8b870', pattern: 'wood' },
      iron: { top: '#8a889a', side: '#48465a', under: '#2c2a3a', trim: '#c8a060', pattern: 'metal' },
      face: { top: '#e8dcc0', side: '#80602e', under: '#4a361c', trim: '#f8e098', pattern: 'cloth' },
      gear: { top: '#d8b060', side: '#8a6428', under: '#503a18', trim: '#fff0b0', pattern: 'metal' },
      hand: { top: '#3c2e34', side: '#2c1e24', under: '#1c1016', trim: '#e8b83a', pattern: 'metal' }
    },
    land, pieces, walks: {},
    start: [-34, 4, 31], exit: [31, 26, 2],
    flags: ['escape'],
    switches: [{ flag: 'escape', k: 'lever', at: [17.4, 18, -5], mode: 'toggle' }],
    volumes: [{ k: 'dark', x: 0, y: -12, z: 0, w: 90, h: 60, d: 90, ambient: .8 }],
    lights: [
      { at: [-34, 6, 30], r: 11 }, { at: [-24, 3, 22], r: 10 }, { at: [-16, 5, 14], r: 13 }, { at: [-2, 4, 6], r: 10 }, { at: [2, 6, 26], r: 10 }, { at: [22, 13, 20], r: 13 },
      { at: [-28, 13, -8], r: 13 }, { at: [12, 13, 4], r: 9 }, { at: [6, 21, -12], r: 12 }, { at: [16, 21, -12], r: 12 }, { at: [-6, 21, -16], r: 8 }, { at: [-14, 21, -16], r: 9 },
      { at: [-18, 31, -29], r: 13 }, { at: [30, 29, 2], r: 12 }, { at: [30, 1, -29], r: 10 }, { at: [20, -3, -34], r: 9 }, { at: [-33, 3, 16], r: 8 }, { at: [36, 13, 36], r: 7 },
      { at: [-41, 13, -8], r: 7 }, { at: [-36, 8, 6], r: 9 }, { at: [2, 3, -30], r: 11 }, { at: [-24, 3, -26], r: 11 }, { at: [32, 3, 36], r: 10 }, { at: [22, 2, -6], r: 10 }
    ],
    checkpoints: [[-34, 4, 31], [-16, 0, 14], [22, 10, 20], [10, 18, -12], [-18, 28, -29], [-28, 10, -8], [30, -2, -29], [31, 26, 2]],
    sites, graph: 'a+b > c > top',
    gates: [{ id: 'g1', x: -5.5, y: 18, z: -16, w: 4, yaw: PI / 2, needs: ['c'] },
      { id: 'g2', x: -12, y: 12.9, z: -8, w: 4, yaw: PI / 2, needs: ['a', 'b'] },                   // across the hour hand
      { id: 'g3', x: 12, y: 10, z: -1.3, w: 4.6, yaw: 0, needs: ['a', 'b'] }],                      // and at the foot of the tooth ladder
    portals: { in: { x: -34, y: 4, z: 34.4, yaw: PI }, out: { x: 34.6, y: 26, z: 2, yaw: -PI / 2 } },
    zones: [
      { x: -34, y: 4, z: 30, r: 5.5, yaw: -.75, pitch: .42, dist: 10 },
      { x: -16, y: 0, z: 14, r: 7, yaw: null, pitch: .56, dist: 9.6 },
      { x: 10, y: 18, z: -14, r: 7, yaw: null, pitch: .44, dist: 10 },
      { x: -18, y: 28, z: -30, r: 7, yaw: null, pitch: .34, dist: 10 },          // look the cuckoo in the eye
      { x: 1, y: 18, z: -16, r: 3, yaw: 1.3, pitch: .4, dist: 8 }            // turn to face the housing's door
    ],
    secrets: [[-33.6, -.4, 16], [36.6, 11.5, 37.6], [-42.4, 11, -10.4]],
    chests: [[33.4, -2, -29], [-33, 10, -13], [33.6, 26, -2.6], [-23, 28, -25]],
    nooks: [[-33.6, -.4, 16], [36.6, 11.5, 37.6], [-42.4, 11, -10.4], [33.4, -2, -29], [38.6, 0, -23]],
    props: ['spring trampoline', 'brass chime bells', 'cuckoo trellis', 'oil can', 'loose gear tooth'],
    mechanic: { id: 'tick_gears', family: 'step' },
    find: { id: 'late_tick', name: 'The Late Tick', at: [-33.6, -.4, 16], r: 2, v: 'HOLD', p: { pads: [{ x: -33.6, y: -.4, z: 16 }] } },
    leave: { style: 'rise', name: 'The great bell', hint: 'Ring yourself home', prop() {} }
  }, [-34, 4, 34.4], [34.6, 26, 2]);

  map.art = a => {
    const K = painter(map, a);
    const br = ['#8a6a34', '#76582a', '#a07e40'], cu = ['#8a4c38', '#743c2e'], dk = '#2c1e18', gold = '#ffd27a', ivory = '#f0e4c4', steel = '#c8ccd8';
    // a cog wheel standing out from a wall or lying flat, ticking round
    const wheel = (x, y, z, r, c, speed, plane) => {
      const draw = (b, l) => {
        const n = Math.max(10, Math.round(r * 3));
        for (let i = 0; i < n; i++) { const an = i / n * TAU, cs = Math.cos(an), sn = Math.sin(an);
          if (plane === 'x') { b.box(0, sn * r * .86, cs * r * .86, .8, r * .34, r * .34, c, 'metal', -an, 0, 0); if (i % 2) b.box(0, sn * r * 1.12, cs * r * 1.12, .66, r * .14, r * .2, c, 'metal', -an, 0, 0); }
          else { b.box(cs * r * .86, sn * r * .86, 0, r * .34, r * .34, .8, c, 'metal', 0, 0, an); if (i % 2) b.box(cs * r * 1.12, sn * r * 1.12, 0, r * .2, r * .14, .66, c, 'metal', 0, 0, an); }
        }
        for (let i = 0; i < 3; i++) { const an = i / 3 * PI; if (plane === 'x') b.box(.02 * i, 0, 0, .5, r * .13, r * 1.7, c, 'metal', an, 0, 0); else b.box(0, 0, .02 * i, r * 1.7, r * .13, .5, c, 'metal', 0, 0, an); }
        l.box(plane === 'x' ? .5 : 0, 0, plane === 'x' ? 0 : .5, plane === 'x' ? .2 : r * .22, r * .22, plane === 'x' ? r * .22 : .2, gold);
        l.box(plane === 'x' ? -.5 : 0, 0, plane === 'x' ? 0 : -.5, plane === 'x' ? .2 : r * .22, r * .22, plane === 'x' ? r * .22 : .2, gold);
      };
      // only every third wheel turns (each turning one costs the phone a draw call): the rest are set still
      if (turning++ % 3) {
        const put = f => (px, py, pz, w, h, d, col, kind, rx = 0, ry = 0, rz = 0) => f(x + px, y + py, z + pz, w, h, d, col, kind ?? 'plain', rx, ry, rz);
        draw({ box: put(a.box) }, { box: (px, py, pz, w, h, d, col) => a.glow(x + px, y + py, z + pz, w, h, d, col) });
        return;
      }
      const g = a.group(x, y, z, draw);
      a.anim((dt, t) => { const q = t * speed, s = Math.floor(q) + Math.min(1, (q % 1) * 3); if (plane === 'x') g.rotation.x = s * .26; else g.rotation.z = s * .26; });
    };
    // the works set into the walls of the case
    let turning = 0;
    for (const [z, y, r, i] of [[-30, 12, 6, 0], [-17, 21, 4.4, 1], [-2, 19, 5.6, 2], [16, 6, 6.4, 3], [27, 17, 4, 4], [38, 9, 5, 5]]) wheel(-39.4, y, z, r, i % 2 ? cu[0] : br[i % 3], i % 2 ? .5 : -.5, 'x');
    for (const [z, y, r, i] of [[-32, 8, 6, 1], [-12, 6, 5, 2], [6, 13, 6.6, 3], [20, 23, 5, 4], [33, 6, 5.4, 5]]) wheel(39.4, y, z, r, i % 2 ? cu[0] : br[i % 3], i % 2 ? .5 : -.5, 'x');
    for (const [x, y, r, i] of [[-32, 8, 6, 0], [-19, 16, 4.6, 1], [-12, 6, 5, 2], [4, 7, 6.4, 3], [24, 14, 5, 4], [34, 30, 4.4, 5]]) wheel(x, y, -39.4, r, i % 2 ? cu[0] : br[i % 3], i % 2 ? .5 : -.5, 'z');
    // ribs of the case, and rails of brass round it
    for (let z = -36; z <= 36; z += 12) for (const s of [-1, 1]) { a.box(s * 39.6, 13, z + 6, .8, 30, 1.2, dk, 'wood'); a.glow(s * 39.1, 4.4, z + 6, .12, .9, .5, gold); }
    for (let x = -36; x <= 36; x += 12) { a.box(x + 6, 16, -39.6, 1.2, 36, .8, dk, 'wood'); a.glow(x + 6, 4.4, -39.1, .5, .9, .12, gold); }
    for (const y of [2.2, 25]) { a.box(-39.7, y, 0, .7, .4, 78, '#c8a060', 'metal'); a.box(39.7, y, 0, .7, .4, 78, '#c8a060', 'metal'); a.box(0, y + .02, -39.7, 78, .4, .7, '#c8a060', 'metal'); }
    /* the giant face on the north wall, lit from within, its hands going round */
    const fx = 9, fy = 31, fz = -38.8, R = 12;
    for (let i = 0; i < 48; i++) { const an = i / 48 * TAU; a.box(fx + Math.cos(an) * R, fy + Math.sin(an) * R, fz, 1.9, 1.9, 1.4, br[i % 3], 'metal', 0, 0, an); if (i % 2) a.box(fx + Math.cos(an) * (R + 1.4), fy + Math.sin(an) * (R + 1.4), fz - .2, 1.2, 1, 1, gold, 'metal', 0, 0, an); }
    for (let i = -5; i <= 5; i++) { const w = 2 * Math.sqrt(Math.max(1, (R - .8) * (R - .8) - i * i * 4.6)); a.glow(fx, fy + i * 2.15, fz - .5, w, 2.19, .3, i % 2 ? '#d8c8a0' : '#e4d6b0'); }
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, big = i % 3 === 0; a.box(fx + Math.sin(an) * 9.4, fy + Math.cos(an) * 9.4, fz - .2, big ? .9 : .5, big ? 2.2 : 1.3, .4, dk, 'metal', 0, 0, -an); }
    for (const [len, w, speed, z] of [[9.6, .5, .42, .5], [6.6, .8, .035, .1]]) {
      const g = a.group(fx, fy, fz + z, (b, l) => { b.box(0, len / 2 - .6, 0, w, len, .3, dk, 'metal'); b.box(0, len - .4, 0, w * 2.4, w * 2.4, .3, dk, 'metal', 0, 0, .785); l.box(0, 0, .2, 1.1, 1.1, .2, gold, 'plain', 0, 0, .785); });
      a.anim((dt, t) => { g.rotation.z = -(Math.floor(t) + Math.min(1, (t % 1) * 5)) * speed * (len > 9 ? .25 : 1); });
    }
    /* the pendulum's beam and its bob swinging deep in the well */
    a.box(27.5, 17.6, -23, 23, .9, .9, br[2], 'metal'); a.box(27.5, 17.6, -23, 1.6, 1.6, 1.6, gold, 'metal');
    for (const x of [16, 39]) a.box(x, 9.6, -21, .9, 16, .9, br[0], 'metal');
    const pend = a.group(27.5, 17, -34, (b, l) => { b.box(0, -8, 0, .5, 16, .5, '#c8a060', 'metal'); for (const [w, h] of [[5, 3], [3, 5], [4.2, 4.2]]) b.box(0, -18, 0, w, h, .8, '#d8b460', 'metal'); l.box(0, -18, .5, 1.6, 1.6, .1, gold, 'plain', 0, 0, .785); });
    a.anim((dt, t) => { pend.rotation.z = Math.sin(t * PI / 2) * .42; });
    for (let i = 0; i < 26; i++) { const x = 19 + hash(i, 3) * 17, z = -39 + hash(i, 4) * 20; if (Math.hypot(x - 30, z + 29) < 6) continue; a.box(x, -5.9, z, 1.1, .14, .5, i % 2 ? steel : '#d8b460', 'metal', 0, i, 0); }
    // the counterweight the pit island is: brass bands round it
    for (let i = 0; i < 24; i++) { const an = i / 24 * TAU; a.box(30 + Math.sin(an) * 4.6, -3.2, -29 + Math.cos(an) * 4.6, 1.3, .5, .3, gold, 'metal', 0, an, 0); }

    // weights and chains for the lifts, great springs under the floors
    const chain = (x, z, y0, y1) => { for (let y = y0; y < y1; y += .55) a.box(x, y, z, (y * 2 | 0) % 2 ? .12 : .34, .56, (y * 2 | 0) % 2 ? .34 : .12, '#8a8498', 'metal'); };
    for (const [x, z] of [[-25.6, 3.8], [-21.2, 3.8]]) { chain(x, z, 10, 36); a.box(x, 10.4, z, .5, .5, .5, gold, 'metal'); }
    for (const [x, z] of [[8.4, 17.8], [8.4, 22.2]]) { chain(x, z, 10, 36); a.box(x, 10.4, z, .5, .5, .5, gold, 'metal'); }
    for (const [x, z, y0] of [[-2, -26, 7], [-20, 34, 9], [32, -14, 14]]) { chain(x, z, y0, 40); a.box(x, y0 - 1.4, z, 1.8, 2.8, 1.8, '#c8a060', 'metal', 0, .5, 0); }
    // the mainspring's coil inlaid in the floor, cogs painted on every floor
    for (let i = 0; i < 120; i++) { const t = i * .2, rr = 1 + i * .044; K.decal(-16 + Math.sin(t) * rr, 0, 14 + Math.cos(t) * rr, rr * .21 + .1, .22, i % 2 ? '#e8c878' : '#f8e098', t, .024); }
    K.hoop(22, 10, 20, 5.2, '#e8a878', .5); K.hoop(22, 10, 20, 2, '#8ad8c0', .34); K.spokes(22, 10, 20, 2, 5, 6, '#e8a878', .5); K.spokes(22, 10, 20, 5.4, 6, 24, '#8ad8c0', .5);
    K.hoop(-28, 10, -8, 3.8, '#c8a060', .6); K.spokes(-28, 10, -8, 4, 5, 14, '#c8a060', .7); K.hoop(-28, 10, -8, 1.3, '#c8a060', .5); K.spokes(-28, 10, -8, 1.3, 3.6, 5, '#c8a060', .4);
    K.hoop(10, 18, -12, 7.4, '#8a6428', .22); K.hoop(10, 18, -12, 1.2, '#8a6428', .4);
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; K.decal(10 + Math.sin(an) * 6.4, 18, -12 + Math.cos(an) * 6.4, .34, 1.3, '#5a4020', an, .02); }
    // flat cogs let into the boards, teeth and all, and the brass rails between them
    const inlay = (x, y, z, r, c, c2, n = Math.round(r * 3.4)) => { K.hoop(x, y, z, r, c, .6); K.spokes(x, y, z, r + .2, r + .85, n, c, .55); K.spokes(x, y, z, .6, r - .4, 5, c2, .4); K.hoop(x, y, z, .75, gold, .3); };
    for (const [x, z, r] of [[-20, 36, 3.4], [6, 37, 4], [30, -12, 4.2], [-24, -29, 5], [6, -31, 4.4], [32, 34, 3], [-10, -1, 3.2], [-35, -24, 3], [33, 18, 3.6], [-6, -33, 2.2], [-14, 37, 2.4], [20, 33, 2.6]]) inlay(x, 0, z, r, '#c8a060', '#a07e40');
    for (const [x0, z0, x1, z1] of [[-6.5, -1, 1, -29], [-21, 36, 2, 37], [33.6, 14.6, 30, -8], [-27.6, -26.5, -11, -32]]) { const len = Math.hypot(x1 - x0, z1 - z0), an = Math.atan2(x1 - x0, z1 - z0); for (const e of [-.35, .35]) K.decal((x0 + x1) / 2 + Math.cos(an) * e, 0, (z0 + z1) / 2 - Math.sin(an) * e, .16, len, '#e8c878', an, .024); }
    K.litter(-12, 0, 0, 30, 30, [steel, '#d8b460', '#8a6a34'], 46, .34, 61); K.litter(10, 0, 30, 40, 18, [steel, '#d8b460', '#8a6a34'], 40, .34, 62); K.litter(-22, 0, -30, 30, 16, [steel, '#d8b460'], 30, .34, 63);
    // the cuckoo's own front, standing at the back of its floor: a door, two shutters, hanging pine-cone weights
    a.box(-17.8, 31.6, -40.3, 15, 7.4, .5, '#8a5434', 'wood');
    a.box(-17.8, 30.4, -39.9, 3, 4.8, .3, '#5e3a28', 'wood'); a.glow(-17.8, 31.2, -39.7, 1.6, 1.8, .1, gold); a.box(-17.8, 33, -39.8, 3.6, .4, .5, '#e8b870', 'wood');
    for (const s of [-1, 1]) { a.glow(-17.8 + s * 4.6, 31.4, -40, 2.2, 2.2, .1, '#ffe0a0'); a.box(-17.8 + s * 4.6, 31.4, -39.9, .2, 2.4, .1, dk); a.box(-17.8 + s * 4.6, 31.4, -39.9, 2.4, .2, .1, dk); for (const e of [-1, 1]) a.box(-17.8 + s * 4.6 + e * 1.7, 31.4, -39.9, .9, 2.4, .2, '#a8383a', 'wood'); }
    for (const [x, low] of [[-24.6, 29.6], [-23.2, 30.6], [-12.4, 29.8]]) { for (let y = low + 1.4; y < 35; y += .5) a.box(x, y, -39.6, (y * 2 | 0) % 2 ? .08 : .24, .5, (y * 2 | 0) % 2 ? .24 : .08, '#c8a060', 'metal'); for (let k = 0; k < 4; k++) a.box(x, low + 1.2 - k * .34, -39.6, .8 - k * .14, .36, .8 - k * .14, k % 2 ? '#6a4428' : '#7a5030', 'bark', 0, k * .7, 0); }
    // standing arbors: tall screws with little cogs on them, at the edges of the floor
    for (const [x, z, h] of [[-38.4, 40, 9], [38.6, -12, 14], [38.6, 24, 8], [-38.6, -20, 12], [-38.6, -40 + 2, 16], [38.4, 40, 7]]) { a.box(x, h / 2, z, .8, h, .8, br[1], 'metal'); for (let y = 1; y < h; y += 1.1) a.box(x, y, z, 1.1, .24, 1.1, br[2], 'metal', 0, y, 0); a.box(x, h + .2, z, 2.2, .4, 2.2, br[0], 'metal', 0, .4, 0); a.glow(x, h + .7, z, .5, .6, .5, gold); }
    // springs, oil cans and loose teeth standing about the floors
    const spring = (x, y, z) => { for (let i = 0; i < 6; i++) K.box(x, y + .15 + i * .24, z, 1.3, .1, 1.3, i % 2 ? steel : '#9aa0b0', 'metal', i * .5); K.box(x, y + 1.7, z, 1.5, .24, 1.5, '#d8483a', 'cloth'); };
    for (const [x, y, z] of [[-24.4, 0, 23.4], [37.4, 0, 16], [-37.4, 0, -36]]) spring(x, y, z);
    const oilcan = (x, y, z, c) => { a.box(x, y + .6, z, 1.3, 1.2, 1.3, c, 'metal'); a.box(x, y + 1.35, z, .7, .3, .7, c, 'metal'); a.box(x + .9, y + 1.5, z, 1.4, .18, .18, steel, 'metal', 0, 0, .45); a.box(x - .85, y + .7, z, .2, .9, .4, dk, 'metal'); };
    oilcan(-42.6, 11, -6.6, '#4a8a7a'); oilcan(34, 0, 12, '#d8483a'); oilcan(-37.6, 0, -30, '#4a6aa8'); oilcan(35, 0, 38.6, '#4a8a7a');
    const tooth = (x, y, z, s) => { a.box(x, y + .4 * s, z, 1.6 * s, .8 * s, 1.1 * s, '#d8b460', 'metal', 0, .7, 0); a.box(x, y + 1 * s, z, .9 * s, .6 * s, 1 * s, '#e8c878', 'metal', 0, .7, 0); };
    for (const [x, y, z, s] of [[36, 0, -6, 1.4], [-30, 0, -28, 1.8], [38, 11.5, 34, 1], [-12, 0, -34, 1.5], [18, 0, 36, 1.3], [-38, 0, 37, 1.6]]) tooth(x, y, z, s);
    // the cuckoo house, the bell cote and their trimmings
    for (const x of [-24.6, -11]) a.box(x, 33, -38.4, .5, 10, .5, '#5e3a28', 'wood');
    for (let y = 31; y < 37; y += 1.3) a.box(-17.8, y, -38.6, 13.8, .2, .3, '#8a5434', 'wood');
    a.box(-17.8, 38.2, -38, 15, .5, 3, '#a8383a', 'roof', .2); a.box(-17.8, 39, -38.8, 11, .7, 2, '#8a2c30', 'roof');
    K.ball(-17.8, 34.6, -37.6, 1.1, '#ffd23d', 'fur'); a.box(-17.8, 34.3, -36.4, .5, .4, .9, '#ff7a3a'); for (const s of [-1, 1]) a.glow(-17.8 + s * .45, 35.1, -36.6, .24, .24, .2, '#fff4e0');
    for (const [dx, dz] of [[-5.8, -6.2], [5.8, -6.2], [5.8, 6.2], [-5.8, 6.2]]) a.box(30.5 + dx, 29.4, 2 + dz, .4, 6.8, .4, br[2], 'metal');
    a.box(30.5, 33, 2, 12.4, .5, 13, '#a8383a', 'roof'); a.box(30.5, 33.8, 2, 8, 1.1, 9, '#8a2c30', 'roof'); a.box(30.5, 35, 2, 4, 1.3, 4, '#a8383a', 'roof'); a.glow(30.5, 36.2, 2, .6, 1.2, .6, gold);
    for (const z of [-1.6, 2, 5.6]) { a.box(36.2, 31.6, z, .2, 1.6, .2, dk); a.box(36.2, 30.6, z, 1, .8, 1, '#e8b83a', 'metal'); a.box(36.2, 30.1, z, 1.3, .3, 1.3, '#d8a828', 'metal'); }
    // candles of light along the face room's back
    for (const x of [1.4, 6.6, 13.4, 18.6]) { a.box(x, 20, -22.6, .5, 4, .5, br[2], 'metal'); a.glow(x, 22.4, -22.6, .7, .7, .7, gold); }
    for (const [x, y, z] of [[-16, 4, 14], [10, 22, -12], [22, 13, 20], [-28, 13, -8], [30, 29, 2], [30, -3, -29]]) a.sparkle(x, y, z, 6, ['#ffd27a', '#fff0c8'], 1.3, .25);
  };
  return map;
})();

/* ================================================================================================
   46  The Forest of Watching Eyes: a hollow in a wood too old to have a sky. Root banks, trunks
   like towers, a tree you walk into, a cellar under the great stump and leaves for a roof
   ================================================================================================ */
const forest = (() => {
  // the great trunks that stand about the floor: [x, z, r, height]
  const TRUNKS = [[-7, 26.6, 2.4, 18], [-18, 27, 1.8, 20], [8.9, 20.7, 2.4, 22], [-37.6, 2, 2.4, 18], [33, 32, 3, 18]];
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -12, y: 0, seed: 46, skin: 'moss', rock: 'bark',
    ops: [
      // the root banks that close the hollow in: tall behind, low by the way you came
      up(rc(-44, -44, -40, 14, .2), 14), up(rc(-40, -44, 40, -41, .2), 17), up(rc(40, -44, 44, 44, .2), 14), up(rc(-44, 38, -26, 46, .4), 9), up(rc(12, 39, 40, 46, .4), 7),   // past the edge: a dash ended in a slot along it
      paint(rc(-44, -44, -39, 15), null, { walk: false }), paint(rc(-40, -44, 40, -39.6), null, { walk: false }), paint(rc(39, -44, 44, 44), null, { walk: false }),
      // the hollow tree: a trunk as wide as a house, walked into at its mouth
      up(rc(14, -18, 34, 1, .15), 22), paint(rc(13, -19, 35, 2), null, { walk: false }),
      // the east nest, the great stump, the moss gate's knoll
      flat(rd(20, 18, 9.6), 10),
      flat(rc(-20, -25, 1, -8), 18), flat(rd(-10, -16, 11.2), 18),
      flat(rc(-44, 15, -35, 29), 12),
      // a root shelf half way up the stump's face
      flat(rc(-20, -8, -12, -2), 8),
      // the shelf the hollow's shaft climbs to, and the branch head beyond it
      flat(rc(7, -23, 16, -15), 18),
      // the thorn-root wall with one door in it, the dark ledge behind, and the eyed crown
      up(rc(-7, -30, 8, -25), 30), paint(rc(-7, -30, 8, -25), null, { walk: false }),
      flat(rc(-6, -37, 8, -30), 18),
      flat(rc(8, -37, 20, -25), 28),
      bore([[1, 18, -21], [1, 18, -32]], 4.4, 6),
      // inside the hollow tree: the chamber and the shaft that climbs out of it
      hollow(rc(17, -14, 31, -1), 6, 7, 0, { rough: .15 }), hollow(rc(8, -15, 18, -9), 6, 18),
      bore([[22, 6, 4], [21, 6, -3]], 4.4, 6),
      // root walks: nest down to the mouth, the floor up into the tree, the narrow root from the glade
      trail([[15, 10, 10.6], [18, 8, 6], [22, 6, 2.6]], 4.4, { skin: 'root' }),
      trail([[-13, 0, 12], [-3, 0, 7], [5, 3, 1], [8.6, 6, -7], [12, 6, -11]], 3.2, { skin: 'root' }),
      trail([[-2, 0, 30], [8, 3.6, 33], [19, 7, 31], [27, 10, 26], [28.4, 10, 22]], 4.4, { skin: 'root' }),
      trail([[-20, 0, 34], [-30, 4, 33], [-30, 8, 24], [-38, 12, 22]], 4.4, { skin: 'root' }),
      // the burrow under a root mound, its mouth and its far way out
      up(rd(-33, -18, 9, .4), 4),
      hollow(rc(-38, -23, -29, -13), -5, 4.4),
      trail([[-27, 0, 0], [-31, -2, -5], [-33, -5, -11], [-33, -5, -15]], 4.4, { skin: 'burrow' }),
      trail([[-31, -5, -18], [-20.5, 0, -19]], 4.4, { skin: 'burrow' }),
      // the root cellar under the great stump
      hollow(rc(-10, -19, -2, -11), -3, 4.6), bore([[-6, -3, -13], [-6, 0, -4]], 4.4, 4.6),
      // the winking eye's nest and the Clearer's perch
      flat(rd(36.6, 6, 3), 11), flat(rd(-14, -37.6, 3), 19),
      ...TRUNKS.map(([x, z, r, h]) => up(rd(x, z, r, .25), h)),
      // leaf roofs: the canopy hangs low over the glade, the burrow path and the root walk
      roofOp(rd(-22, 14, 11, .35), 11, 1, 'ribs', { skin: 'leaf' }), roofOp(rd(-3, 6, 7, .3), 11, 1, 'ribs', { skin: 'leaf' }),
      paint(rd(-22, 14, 11, .35), 'leaf', { walk: false, y: 12 }), paint(rd(-3, 6, 7, .3), 'leaf', { walk: false, y: 12 })
    ]
  };

  const pieces = [
    climb([-18, -2], [-14, -2], 0, 8, 0, 'vine'),                        // the trunk climb: glade to root shelf
    climb([-18, -8], [-14, -8], 8, 18, 0, 'vine'),                      // and on to the great stump
    climb([10, -15], [14, -15], 6, 18, 0, 'bone'),                      // up the inside of the hollow tree
    climb([8, -34], [8, -31], 18, 28, -PI / 2, 'vine'),                 // past the door: up to the crown
    bridge([0, 18, -18], [8, 18, -19], { w: 2.6, skin: 'branch' }),      // the branch from the stump to the hollow tree
    // the long branches that reach over to the moss gate
    bridge([-20.8, 18, -13], [-30, 15, -4], { w: 2.6, sag: .3, skin: 'branch' }),
    disc(-30.6, 15, -3, 2.6, { skin: 'branch', hold: 'pillar' }),
    bridge([-31, 15, -2], [-38.6, 12, 17], { w: 2.6, sag: .4, skin: 'branch' }),
    // a basket the spiders lower, from the floor to the stump's west side
    { k: 'lift', x: -22.8, y: 0, z: -14, w: 3.6, d: 3.6, pts: [[-22.8, 18, -14]], mode: 'rider', speed: 4, skin: 'branch', look: 'basket' },
    // swing on a hanging root from the nest over to the great eye's perch
    { k: 'vineswing', pivot: [30.5, 24, 9], a: [27, 10, 15], b: [35, 11, 7], dur: 1.8, style: 'vine' },
    bridge([-14, 18, -26], [-14, 19, -35.4], { w: 2.4, sag: .4, skin: 'branch' }),
    zip([11, 28, -25.6], [2, 0, 37], {}),
    hid(-12.4, 0, 24.8, 7, 1.7, 1.3, { yaw: PI / 4 })
  ];

  const sites = {
    a: site(-22, 0, 14, 16, 14), b: site(20, 10, 18, 14, 14), c: site(-10, 18, -16, 18, 14), top: site(14, 28, -31, 6, 6),
    lm: site(-10, 18, -21.6, 4, 2), hide: site(-33.5, -5, -18, 5, 5), npc: site(-3.4, 0, 35, 2, 2), s0: site(-13, 0, 12, 1, 1), s1: site(19.4, 6, -6, 1, 1)
  };
  const map = finish({
    id: 'eyes', name: 'The Forest of Watching Eyes', line: 'When they look, stop.', cast: 'eyes', feel: 'enclosed',
    theme: { sky: ['#02050a', '#163830'], fog: [30, 112], sun: '#c8ffe0', light: [.7, .94, .86], air: ['#8affb0', '#ffe86a'], abyss: { type: 'dark', colors: ['#04100e', '#0c2620', '#8affb0'] } },
    floorY: -16,
    palette: { top: '#5a3c50', side: '#3a2638', under: '#241826', trim: '#8a6a7a', pattern: 'bark' },
    skins: {
      moss: { top: '#4a9a70', side: '#3c4a46', under: '#1c2a2c', trim: '#8ad89a', pattern: 'leaf' },
      bark: { top: '#6a4c60', side: '#6c4a62', under: '#342438', trim: '#a88a98', pattern: 'bark' },
      root: { top: '#946a7c', side: '#4e3448', under: '#2a1c2e', trim: '#c09ab0', pattern: 'bark' },
      branch: { top: '#a07488', side: '#56384c', under: '#2c1e30', trim: '#c8a0b8', pattern: 'bark' },
      nest: { top: '#b09c60', side: '#5e4844', under: '#2e2228', trim: '#e8d888', pattern: 'leaf' },
      stump: { top: '#b88c68', side: '#5a3c34', under: '#362420', trim: '#e8c08a', pattern: 'wood' },
      burrow: { top: '#5c7470', side: '#3a424a', under: '#1c2028', trim: '#7ac0a8', pattern: 'stone' },
      leaf: { top: '#1c4438', side: '#14362e', under: '#1a3c30', trim: '#347a54', pattern: 'leaf' }
    },
    land: (land.ops.push(paint(rd(20, 18, 9.7), 'nest', { y: 10 }), paint(rd(-10, -16, 11.3), 'stump', { y: 18 }), paint(rc(17, -14, 31, -1), 'stump', { y: 6 })), land),
    pieces, walks: {},
    start: [0, 0, 36], exit: [-40, 12, 20],
    volumes: [
      { k: 'watch', x: -6, y: 0, z: 7, w: 12, h: 6, d: 8, cycle: { open: 2.6, closed: 4.4 }, back: 4, cover: [[-2, 1, 3, 1.5], [-9, 1, 10, 1.6]] },
      { k: 'watch', x: 8, y: 2, z: -5, w: 9, h: 8, d: 10, cycle: { open: 2.4, closed: 4.2, phase: 3 }, back: 4, cover: [[5, 3, 1, 1.7], [12, 6, -11, 1.7]] },
      { k: 'dark', x: 0, y: -12, z: 0, w: 90, h: 58, d: 90, ambient: .82 }
    ],
    lights: [
      { at: [-5, 2, 37], r: 9 }, { at: [6, 2, 34], r: 9 }, { at: [-14, 2, 30], r: 9 }, { at: [-22, 3, 14], r: 13 }, { at: [-13, 2, 6], r: 9 }, { at: [-1, 3, 6], r: 9 }, { at: [8, 7, -4], r: 9 },
      { at: [20, 13, 18], r: 13 }, { at: [20, 8, 4], r: 9 }, { at: [24, 9, -7], r: 12 }, { at: [12, 10, -12], r: 9 }, { at: [12, 21, -19], r: 9 }, { at: [-10, 21, -16], r: 14 }, { at: [1, 21, -30], r: 9 },
      { at: [14, 31, -31], r: 11 }, { at: [-30, 3, -4], r: 8 }, { at: [-33, -2, -18], r: 10 }, { at: [-22, 2, -19], r: 9 }, { at: [-6, -1, -15], r: 8 }, { at: [-39, 15, 22], r: 11 },
      { at: [-30, 17, -3], r: 7 }, { at: [36, 14, 6], r: 7 }, { at: [-14, 22, -38], r: 7 }, { at: [30, 3, 30], r: 10 }, { at: [2, 3, -30], r: 9 }, { at: [-16, 11, -5], r: 8 }
    ],
    checkpoints: [[0, 0, 36], [-22, 0, 14], [20, 10, 18], [24, 6, -7], [-10, 18, -16], [14, 28, -31], [-33, -5, -18], [-40, 12, 22]],
    sites, graph: 'a+b > c > top',
    gates: [{ id: 'g1', x: 1, y: 18, z: -27.4, w: 4, yaw: 0, needs: ['c'] },
      { id: 'g2', x: -16, y: 8, z: -7.3, w: 6, yaw: 0, needs: ['a', 'b'] },                        // the second trunk climb
      { id: 'g3', x: 12, y: 6, z: -14.3, w: 4.6, yaw: 0, needs: ['a', 'b'] },                      // the eastern trunk
      { id: 'g4', x: -22.6, y: 0, z: -11.5, w: 5.6, yaw: 0, needs: ['a', 'b'] },                    // the root lift, from the hollow
      { id: 'g5', x: -22.6, y: 0, z: -16.4, w: 5.6, yaw: 0, needs: ['a', 'b'] },                    // and from the cellar side
      { id: 'g6', x: -25, y: 16.2, z: -8, w: 4, yaw: -.82, needs: ['a', 'b'] }],                    // across the high branch walk
    portals: { in: { x: 0, y: 0, z: 39.4, yaw: PI }, out: { x: -42.6, y: 12, z: 20, yaw: PI / 2 } },
    zones: [
      { x: 0, y: 0, z: 35, r: 5.5, yaw: .34, pitch: .24, dist: 11 },
      { x: -10, y: 18, z: -18, r: 7, yaw: null, pitch: .5, dist: 9.6 }
    ],
    secrets: [[36.6, 11, 4.6], [-14, 19, -38.6], [-8.4, -3, -17]],
    chests: [[-36.4, -5, -21.2], [18, 28, -35], [29.4, 6, -12], [-41, 12, 26.4]],
    nooks: [[36.6, 11, 4.6], [-14, 19, -38.6], [-8.4, -3, -17], [-36.4, -5, -21.2], [29.4, 6, -12]],
    props: ['eye knot', 'chime seed pod', 'glow lamp', 'moss blanket', 'dropped clearer tray'],
    mechanic: { id: 'gaze', family: 'sight' },
    find: { id: 'winking_eye', name: 'The Eye That Winks', at: [36.6, 11, 6], r: 2, v: 'POSE', p: { at: { x: 36.6, y: 11, z: 6 }, seq: [1] } },
    leave: { style: 'walk', name: 'The moss gate', hint: 'Walk between the trunks', prop() {} }
  }, [0, 0, 39.4], [-42.6, 12, 20]);

  map.art = a => {
    const K = painter(map, a);
    const bark = ['#5a3e58', '#4a3450', '#6e4a68'], leaf = ['#1c4a3a', '#265a44', '#143c34', '#2e684c'], mossC = ['#3a8a5a', '#48a064'], gold = '#ffe86a', red = '#ff3a5a';
    // an eye in the bark: a knot with a lid that blinks
    const stare = (x, y, z, s, yaw, ph) => {
      const g = a.group(x, y, z, (b, l) => { b.box(0, 0, -.1, s * 2.5, s * 1.8, .24, '#8a6a7a', 'bark'); l.box(0, 0, .06, s * 2, s * 1.2, .12, '#fff4c8'); l.box(0, 0, .14, s * .95, s * 1.1, .08, red); l.box(0, 0, .2, s * .28, s, .06, '#14060a'); l.box(s * .5, s * .3, .24, s * .24, s * .24, .04, '#ffffff'); });
      g.rotation.y = yaw;
      a.anim((dt, t) => { g.scale.y = Math.sin(t * .8 + ph) > .94 ? .1 : 1; });
    };
    // and the cheaper kind, two lights in the dark
    const peer = (x, y, z, nx, nz, c, i) => { const yaw = Math.atan2(nx, nz); a.box(x, y, z, 1.2, .8, .3, bark[i % 3], 'bark', 0, yaw, 0); for (const e of [-.3, .3]) a.glow(x + Math.cos(yaw) * e + nx * .18, y + .04, z - Math.sin(yaw) * e + nz * .18, .34, .22, .08, c, 0, yaw, 0); };
    // the face of a bank at (x, z) looking from the floor side along (dx, dz)
    const bankAt = (x, z, dx, dz, h) => { for (let k = 0; k < 14; k++) { const y = a.ground(x - dx * k * .5, z - dz * k * .5); if (y > h) return [x - dx * (k * .5 - .3), z - dz * (k * .5 - .3)]; } return null; };
    const EC = [gold, '#ff6a7a', '#8affd0'];
    for (let i = 0; i < 26; i++) {
      const west = bankAt(-37.4, -40 + i * 2.1, 1, 0, 14); if (west && i % 2) peer(west[0], 2 + hash(i, 1) * 9, west[1], 1, 0, EC[i % 3], i);
      const east = bankAt(37.4, -40 + i * 3.1, -1, 0, 12); if (east) peer(east[0], 2 + hash(i, 2) * 11, east[1], -1, 0, EC[(i + 1) % 3], i);
      const north = bankAt(-38 + i * 3, -38.4, 0, 1, 18); if (north && i % 2 === 0) peer(north[0], 3 + hash(i, 3) * 15, north[1], 0, 1, EC[(i + 2) % 3], i);
    }
    // the trunks: buttress roots at their feet, knots, and some that stare
    TRUNKS.forEach(([x, z, r, h], i) => {
      for (let k = 0; k < 6; k++) { const an = k / 6 * TAU + i; a.box(x + Math.sin(an) * (r + .2), .5, z + Math.cos(an) * (r + .2), .6, 1.1, 1.5, bark[k % 3], 'bark', 0, an, 0); }
      for (let y = 3; y < h - 2; y += 4) a.box(x, y, z, r * 2 + .3, .5, r * 2 + .3, bark[(y | 0) % 3], 'bark', 0, PI / 4, 0);
      for (let k = 0; k < 4; k++) a.box(x + Math.sin(k * 1.6) * r, h + .4 + (k % 2) * .5, z + Math.cos(k * 1.6) * r, r * 2, 1.2, r * 1.7, leaf[(i + k) % 4], 'leaf', 0, k, 0);
      stare(x, 3 + (i % 3) * 1.6, z + r * 1.05 + .15, .34 + (i % 2) * .1, 0, i * 1.9);
    });
    // the great eyed tree: the eyed crown's own face
    stare(10.6, 34, -37.4, 1.6, .1, 0); stare(17.4, 34, -37.4, 1.6, -.1, 0);
    for (let y = 28; y < 44; y += 3) a.box(14, y + 1.5, -40, 11 - (y - 28) * .25, 3.05, 4, bark[(y / 3 | 0) % 3], 'bark');
    for (let i = 0; i < 7; i++) { const q = -1.4 + i * .47; a.box(14 + Math.sin(q) * 9, 43 + Math.cos(q) * 4, -40, 7, 3, 5, leaf[i % 4], 'leaf', 0, 0, -q * .4); }
    // the fallen giant across the short way, with a mossy back
    a.box(-12.4, .75, 24.8, 7.4, 1.6, 1.5, bark[0], 'bark', 0, PI / 4, 0); a.box(-12.4, .75, 24.8, 7.2, 1.2, 1.8, bark[2], 'bark', 0, PI / 4, 0);
    for (let i = -2; i <= 2; i++) a.box(-12.4 + i * 1, 1.6, 24.8 - i * 1, 1.1, .22, 1.3, mossC[(i + 2) % 2], 'leaf', 0, PI / 4, 0);
    // the hollow tree: its mouth framed in roots, and an eye above it; wood rings inside
    for (let i = 0; i <= 12; i++) { const an = i / 12 * PI, x = 20 - Math.cos(an) * 3, y = 6 + Math.sin(an) * 5.8; a.box(x, y, 1.6, 1.1, 1.1, .9, bark[i % 3], 'bark', 0, 0, an); }
    stare(22, 14.6, 1.9, 1.3, 0, 2);
    for (const r of [1.6, 3.2, 5]) K.hoop(24, 6, -7.6, r, '#e8c08a', .2);
    for (let i = 0; i < 9; i++) { const x = 18 + i * 1.6; a.glow(x, 12.4 - (i % 3) * .5, -13.4, .3, .5, .3, i % 2 ? '#ffd27a' : '#8affb0'); }
    // the roots over the thorn door: two trunks leaning together whose knots open as eyes
    for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) a.box(1 + s * (3.4 - i * .42), 18 + i * .95, -24.6, 1.3 - i * .06, 1.2, 1.1, bark[i % 3], 'bark', 0, 0, s * .4); stare(1 + s * 3.3, 22.6, -24.2, .6, 0, s * 2 + 3); }
    for (let i = 0; i < 7; i++) a.box(1 + (i - 3) * .7, 25.6 - Math.abs(i - 3) * .24, -24.6, .5, 1.4, .5, i % 2 ? '#6a3858' : bark[1], 'bone', 0, 0, (i - 3) * .2);
    // the banks and the great trunk's flanks are old wood: standing ribs of root, ledges of moss, fungus shelves
    const rib = (x, z, nx, nz, h, i) => {
      const yaw = Math.atan2(nx, nz), r = hash(i, x, z);
      a.box(x + nx * .2, h / 2 - .5, z + nz * .2, .8 + r, h, .5, bark[i % 3], 'bark', 0, yaw, (r - .5) * .12);
      a.box(x + nx * .55, .6 + r * 1.2, z + nz * .55, .5 + r * .6, 1.2 + r, .8, bark[(i + 1) % 3], 'bark', -.35, yaw, 0);
      if (i % 3 === 0) { const y = 3 + r * (h - 6); a.box(x + nx * .7, y, z + nz * .7, 1.6, .24, .9, mossC[i % 2], 'leaf', 0, yaw, 0); a.glow(x + nx * .8, y + .24, z + nz * .8, .34, .2, .34, i % 2 ? '#6affd0' : '#d88aff', 0, i, 0); }
      if (i % 5 === 2) for (let k = 0; k < 4; k++) a.box(x + nx * .5 + nz * (k - 1.5) * .3, h - 2 - k % 2, z + nz * .5 + nx * (k - 1.5) * .3, .16, 2.4 + (k % 3), .16, mossC[k % 2], 'leaf');
    };
    for (let i = 0; i < 24; i++) {
      const z = -38 + i * 2.25, w = bankAt(-37.4, z, 1, 0, 11); if (w) rib(w[0] - .2, w[1], 1, 0, 13.5, i);
      const e = bankAt(37.4, z * 1.07, -1, 0, 11); if (e) rib(e[0] + .2, e[1], -1, 0, 13.5, i + 1);
      const n = bankAt(-38 + i * 3.3, -38.4, 0, 1, 15); if (n && !(n[0] > 6 && n[0] < 22)) rib(n[0], n[1] - .2, 0, 1, 16.5, i + 2);
    }
    for (let i = 0; i < 9; i++) { const x = 15.5 + i * 2.1; if (Math.abs(x - 22) > 3.6) rib(x, 1.1, 0, 1, 23, i + 7); }
    for (let i = 0; i < 7; i++) { rib(13.9, -16 + i * 2.6, -1, 0, 23, i + 11); }
    // hanging roots and crystals in the cellar, a nest's woven rim round the crown
    for (let i = 0; i < 16; i++) { const x = -9.6 + hash(i, 5) * 7.2, z = -18.6 + hash(i, 6) * 7, h = .3 + hash(i, 7) * .9; a.box(x, 1.55 - h / 2, z, .12, h, .12, bark[i % 3], 'bark'); if (i % 4 === 0) a.glow(x, 1.5 - h, z, .2, .2, .2, gold); }
    for (const [x, z, i] of [[-9.4, -18.4, 1], [-2.6, -12, 2], [-9.4, -11.6, 3]]) crystals(K, x, -3, z, ['#8affd0', '#c8ffb0', '#d88aff'], .7, i + 50);
    for (let i = 0; i < 40; i++) { const side = i % 4, u = (i >> 2) / 10, x = side < 2 ? 8 + u * 12 : side === 2 ? 8 : 20, z = side === 0 ? -37.2 : side === 1 ? -24.9 : -37 + u * 12; if (side === 2 && Math.abs(z + 32.5) < 2.4) continue; a.box(x, 28.3 + (i % 3) * .2, z, 1.8, .34, .4, ['#8a7a48', '#a89458', '#6a5638'][i % 3], 'wood', 0, (side < 2 ? 0 : PI / 2) + (i % 2 ? .4 : -.4), 0); }
    for (const r of [1.4, 3]) K.hoop(14, 28, -31, r, gold, .2);

    // inside the hollow tree: heartwood ribs round the chamber, two eyes that never shut, shelf fungus glowing
    for (let i = 0; i < 8; i++) { const x = 18 + i * 1.75; a.box(x, 9.4, -13.75, .5, 6.8, .3, i % 2 ? '#a87858' : '#7a5040', 'wood', 0, 0, (hash(i, 3) - .5) * .1); if (i % 3 === 1) a.glow(x + .8, 7.4 + (i % 2) * 1.6, -13.7, 1, .22, .5, i % 2 ? '#ffd27a' : '#8affb0'); }
    for (let i = 0; i < 7; i++) { const z = -12.6 + i * 1.8; a.box(30.8, 9.4, z, .3, 6.8, .5, i % 2 ? '#a87858' : '#7a5040', 'wood'); if (i % 3 === 0) a.glow(30.6, 8 + (i % 2) * 1.8, z, .5, .22, 1, '#ffd27a'); }
    stare(20.6, 11.2, -13.55, .55, 0, 1.3); stare(27.4, 11.2, -13.55, .55, 0, 1.3);
    // fat root stumps to freeze behind where the eyes look
    const stump = (x, y, z, i) => { a.box(x, y + .5, z, 1.3, 1, 1.1, '#6e4a68', 'bark', 0, i, 0); a.box(x + .1, y + 1.06, z, .9, .14, .8, '#e8c08a', 'wood', 0, i, 0); for (let k = 0; k < 3; k++) a.box(x + Math.sin(k * 2.1 + i) * .8, y + .14, z + Math.cos(k * 2.1 + i) * .8, .3, .28, .9, '#4a3450', 'bark', 0, k * 2.1 + i, 0); };
    for (const [x, y, z, i] of [[-3.4, 0, 2.2, 1], [-9.2, 0, 10.6, 2], [3.6, 3, 2.8, 3]]) if (K.clear(x, y + 1.3, z, 1, .6, 1)) stump(x, y, z, i);

    // glow lamps on stalks beside the ways
    const lamp = (x, y, z) => { K.box(x, y + .7, z, .16, 1.4, .16, '#5a8a6a', 'leaf'); K.glow(x, y + 1.6, z, .56, .66, .56, gold); K.box(x, y + 2.1, z, .86, .22, .86, '#3a8a5a', 'leaf', .6); };
    for (const [x, y, z] of [[4.4, 0, 36], [-5.8, 0, 32], [-11, 0, 15], [-30, 0, 20], [-15, 0, 9], [-28.6, 0, -1], [26.6, 10, 24], [13, 10, 13], [16.4, 6, -2], [-2, 18, -10], [-18.6, 18, -23], [11, 18, -21.6], [-4.6, 18, -35.6], [18.4, 28, -27], [-36, 12, 16], [-37, 12, 27.4], [-30, -5, -21]]) { lamp(x, y, z); a.sparkle(x, y + 1.8, z, .3, [gold, '#fff0c8'], .7, .3); }
    // chime seed pods hanging on long stems
    for (const [x, y, z] of [[-27, 6, 18], [28, 17, 12], [-3, 24, -18], [6, 9, 2], [-35, 18, 4]]) for (let i = 0; i < 3; i++) { a.box(x + i * .9, y + 1.8 - i * .4, z, .06, 3.4, .06, '#3a6a52'); K.ball(x + i * .9, y - i * .4, z, .34, ['#ffb05a', '#8ae8ff', '#c8a0ff'][i], 'plain', true); }
    // toadstools and ferns over the whole floor, thick in the dark corners
    scatter(a, 210, 46, [-40, -40, 39, 40], (y, x, z) => y < 1 && y > -6 && !(Math.hypot(x + 22, z - 14) < 6), (x, y, z, i) => {
      if (i % 7 === 0) shrooms(K, x, y, z, i % 2 ? '#6affd0' : '#d88aff', 1 + hash(i, 3), i);
      else for (let k = 0; k < 3; k++) K.box(x + (k - 1) * .22, y + .16, z + (k % 2) * .2, .5, .06, .16, mossC[(i + k) % 2], 'leaf', k * 1.3 + i, 0, (k - 1) * .5);
    });
    for (const [x, z, i] of [[-9.6, -12, 1], [-2.6, -17.6, 2], [-8, -18.4, 3]]) shrooms(K, x, -3, z, i % 2 ? '#d88aff' : '#6affd0', 1.4, i + 7);
    for (let i = 0; i < 6; i++) crystals(K, -37.4 + i * 1.6, -5, -22.3, ['#8affd0', '#c8ffb0'], .6, i + 20);
    // the carved eyes on the three floors you fight on
    for (const [x, y, z, c] of [[-22, 0, 14, '#b8f0c0'], [20, 10, 18, gold], [-10, 18, -16, '#ff9a8a']]) {
      for (let i = -9; i <= 9; i++) { const u = i / 9, h = (1 - u * u) * 2.3; for (const e of [-1, 1]) K.decal(x + u * 5, y, z + e * h, .62, .24, c, -Math.atan(e * -2 * u * 2.3 / 5), .03); }
      K.hoop(x, y, z, 1.7, c, .3); K.decal(x, y, z, .5, 2.2, c, 0, .034);
    }
    for (const [x, y, z, w, d, seed] of [[-22, 0, 14, 16, 14, 41], [20, 10, 18, 13, 13, 42], [-10, 18, -16, 18, 14, 43], [0, 0, 34, 14, 9, 44], [2, 0, 12, 14, 12, 45]]) K.litter(x, y, z, w, d, ['#8a5a3a', '#a87838', '#6a9a48', '#6a4a50'], 30, .42, seed);
    // moss blankets hung from the leaf roofs, fireflies everywhere
    for (const [cx, y, cz, r] of [[-22, 11, 14, 10], [-1, 12, 6, 8], [-27, 9, -4, 7]]) for (let i = 0; i < 24; i++) { const an = i / 24 * TAU, h = .5 + hash(i, cx) * 1.8; K.box(cx + Math.sin(an) * r * (.7 + hash(i, 2) * .25), y - h / 2, cz + Math.cos(an) * r * (.7 + hash(2, i) * .25), .4, h, .4, mossC[i % 2], 'leaf'); }
    for (const [x, y, z] of [[-22, 3, 14], [0, 3, 34], [20, 13, 18], [-10, 21, -16], [14, 31, -30], [2, 4, 6], [-30, 2, -4], [24, 9, -7]]) a.sparkle(x, y, z, 7, ['#8affb0', gold], 1.8, .2);
    // the Clearer's dropped tray on its perch
    a.box(-14.6, 19.08, -38.8, 2.2, .14, 1.4, '#c8ccd8', 'metal', 0, .3, 0); a.box(-15, 19.4, -38.8, .5, .5, .5, '#f4f0e8', 'cloth'); a.box(-14.1, 19.3, -38.6, .7, .24, .5, '#e8b0c0', 'cloth', 0, .5, 0);
  };
  return map;
})();

/* ================================================================================================
   56  The Great Thaw: a glacier valley split by crevasses, a lake of floes, ice caves at two
   depths, and a mammoth so big that her back is a meadow and you can walk under her belly
   ================================================================================================ */
const thaw = (() => {
  const LAKE = [rc(-43, -4, -31, 43), rc(-32, 19, -20, 43)];     // a bank stays along the edge of the world: there is nothing past it
  const FLOES = [[-38.6, 12, 3.2], [-37.6, 30, 3], [-27.6, 29, 2.8], [-24, 38, 2.4]];
  const LEGS = [[-.6, -20.6], [12.6, -20.6], [-.6, -7.4], [12.6, -7.4]];
  const land = {
    cell: 1, box: [-44, -44, 44, 44], base: -10, y: 0, seed: 56, skin: 'snow', rock: 'glacier',
    ops: [
      // the floe lake
      ...LAKE.map(s => down(s, -4)), ...LAKE.map(s => paint(s, null, { walk: false })),
      // the valley floor, and the stone ledge across the crevasse from it
      up(rc(-10, -30, 29.6, 15), 8), up(rc(-10, -40, 40, -6), 8), up(rd(16, 23, 10.6, .2), 8),
      { op: 'gorge', pts: [[-10, 17.5], [-1, 14.6], [13, 11], [29, 15.2]], w: 4, y: 2, rough: .3 },
      { op: 'gorge', pts: [[-6, -28], [4, -30], [12, -27.6]], w: 3.6, y: 2, rough: .3 },
      // the mountains that hold the valley
      up(rc(-44, -44, -16, -12, .2), 16), up(rc(-16, -44, 44, -40, .3), 22), up(poly([[40, -44], [46, -44], [46, 44], [40, 44], [40, -6.8], [37.6, -6.8], [37.6, -8.2], [38.8, -8.2], [38.8, -13], [40, -13]], .3), 14), up(rc(-4, 40, 24, 44, .3), 5),   // the spur fills a slot a roll ended in for good
      { op: 'mount', at: [-38, -36], r: 13, y: 31, r1: 2 }, { op: 'mount', at: [40, -40], r: 14, y: 36, r1: 2 },
      paint(rc(-44, -44, -16, -12, .2), null, { walk: false }),
      // the mammoth: her body is a span over the snow, her legs stand under it
      roofOp(rc(-3, -23, 15, -5), 12, 4, 'ribs', { skin: 'fur' }),
      ...LEGS.map(([x, z]) => up(rd(x, z, 2.2), 16)),
      // the only way up onto her: two ways climb to the shoulder ledge, one door in the ice from there to her side
      flat(rc(17, -12, 24, -2), 12), flat(rc(15, -10, 17, -4), 12),
      up(rc(15, -14, 17, -10), 19), up(rc(15, -4, 17, 0), 19),
      trail([[22, 8, 7.8], [21, 12, -3]], 4.2, { skin: 'ivory' }),
      trail([[30, 10, -5.6], [23, 12, -6.4]], 4.2, { skin: 'ivory' }),
      // the tusk: a narrow ivory walk up to its tip, and the chute down the far side
      up(rd(27, -33, 5.4, .2), 26),
      trail([[11, 16, -17], [16, 16, -19], [18.1, 19, -24.9], [17.6, 22.5, -32], [24.4, 26, -34]], 3.6, { skin: 'ivory' }),
      trail([[30.6, 26, -36], [39, 20, -26], [38, 15, -15], [37, 12.6, -8.6]], 3.4, { skin: 'ice', surf: 'slide' }),
      trail([[6, 2, -29.4], [0, 5, -34], [-4.4, 8, -39]], 3.6),
      // the pass home
      flat(rc(29, -7, 44, 4), 10), trail([[25.8, 8, 5], [30.5, 10, 1]], 4),
      // the lake shore up round to the stone ledge
      trail([[-17, 0, 14], [-16, 2.4, 25], [-6, 5.6, 29], [7, 8, 25]], 4.4),
      // the first table's cave, the way from it up to the fallen tree's ledge, and down to the valley
      bore([[-29, 0, -6], [-30, 0, -12], [-32, 4, -22]], 4.4, 5.4),
      hollow(rc(-37, -31, -27, -21), 4, 6),
      bore([[-32, 4, -28], [-27, 7, -34.5], [-23, 9, -36], [-18.6, 11, -35]], 4.4, 5.4),
      flat(rc(-18, -40.6, -6, -30), 11),       // back into the mountain: no slot behind it to fall down
      trail([[-9, 11, -32], [-8, 9.5, -26.4], [-7, 8, -21]], 4),
      // a snow cave high in the west wall
      hollow(rc(-25, -17, -18, -12), 10, 4.6),
      // the far lookout, and the way out of the near crevasse
      flat(rd(30, 39.6, 3.2), 10), trail([[-9.6, 2, 17], [-12.6, 0, 21.4]], 3.8),
      ...FLOES.map(([x, z, r]) => up(rd(x, z, r, .3), 0)),
      paint(rc(-31, -1, -13, 17), 'ice', { surf: 'ice', y: 0 }),
      paint(rd(16, 23, 10.6, .2), 'ledge', { y: 8 })
    ]
  };

  const pieces = [
    bridge([1, 8, 7.4], [12.6, 8, 15.6], { w: 2.8, skin: 'log' }),                  // the icicle span: s0 to s1
    bridge([21, 8, 17], [25.6, 8, 8.6], { w: 2.8, skin: 'log' }),                   // and a second log to the east
    climb([-10, -3], [-10, 1], 0, 8, -PI / 2, 'ice'),                              // up the valley's ice face
    climb([-23, -12], [-20, -12], 0, 10, 0, 'ice'),                                // and into the snow cave
    climb([15, -9], [15, -5], 12, 16, PI / 2, 'bone'),                             // past the door: up her side
    // the thawed calf carries you up to the camp
    // the crevasse under the door has no walk back up: a puff of steam at its foot throws you out
    { k: 'pad', x: 4, y: 2, z: -28.5, to: [0.8, 8, -25.5], h: 6, kind: 'geyser' },
    { k: 'lift', x: -11.7, y: 0, z: 8, w: 3.6, d: 3.6, pts: [[-11.7, 8.1, 8]], mode: 'rider', speed: 3, skin: 'fur', look: 'creature', color: '#8a5a40' },
    zip([25, 26, -28.6], [21, 12, -3.4], {}),                                            // the drag rope off the tusk
    zip([-2.4, 16, -6], [-18, 0, 10], {}),                                          // and off her back to the lake
    zip([2, 16, -5.6], [-.4, 8, 3.4], {}),                                         // or down her trunk to the camp
    bridge([-36.2, 0, 12], [-31, 0, 12], { w: 2.4, skin: 'log' }),
    disc(-33, 0, 22, 2.6, { skin: 'ice', hold: 'none', surf: 'ice', orbit: { cx: -33, cz: 18.4, r: 3.6, period: 14 } }),
    bridge([22, 8, 31], [28.5, 10, 38], { w: 2.4, sag: .3, skin: 'log' }),
    hid(3.6, 8, -2, 4.4, 2.4, 2.8), hid(4.2, 8, 1.8, 2, 2.4, 4.8),                 // her chin and her trunk
    ...[[8.6, 17.6], [8.6, 28.6], [24, 24.4], [15, 30.4]].map(([x, z]) => hid(x, 8, z, .9, 2.8, .9)),
    ...[[-2, -19.6], [13.8, -14], [-2, -8.6]].map(([x, z]) => hid(x, 16, z, 1.8, 1.4, 1.8))
  ];

  const sites = {
    a: site(-22, 0, 8, 16, 16), b: site(16, 8, 22, 16, 14), c: site(6, 16, -14, 18, 16), top: site(27, 26, -33, 6, 6),
    lm: site(9, 8, -18.6, 2, 2), hide: site(-32, 4, -26, 5, 5), npc: site(-2.8, 8, .6, 2, 2), s0: site(.6, 8, 7, 1, 1), s1: site(13, 8, 16, 1, 1)
  };
  const map = finish({
    id: 'mammoth', name: 'The Great Thaw', line: 'Wake it gently. It remembers that winter.', cast: 'mammoth', feel: 'open',
    theme: { sky: ['#061a4a', '#86c0dc'], fog: [52, 164], sun: '#ffe8d0', light: [.8, .88, 1], air: ['#ffffff', '#c8e8ff'], abyss: { type: 'water', colors: ['#10385c', '#1c587c', '#a0e0f8'] } },
    floorY: -14,
    palette: { top: '#e8f2fc', side: '#6a86b4', under: '#465c8c', trim: '#ffffff', pattern: 'snow' },
    skins: {
      snow: { top: '#e0ecfa', side: '#7492bc', under: '#48608c', trim: '#ffffff', pattern: 'snow' },
      glacier: { top: '#b4d8f4', side: '#5a92c8', under: '#2c5890', trim: '#e8ffff', pattern: 'stone' },
      ice: { top: '#9cd4f2', side: '#4a86bc', under: '#2c5890', trim: '#e8ffff', pattern: 'stone' },
      ledge: { top: '#a8b0c0', side: '#5c647c', under: '#3c4258', trim: '#e8f0fa', pattern: 'stone' },
      fur: { top: '#a8744e', side: '#7a4c36', under: '#482c22', trim: '#e0b890', pattern: 'fur' },
      ivory: { top: '#f4e8c8', side: '#c0a880', under: '#8c7658', trim: '#fffaf0', pattern: 'bone' },
      log: { top: '#a87850', side: '#6c462e', under: '#48301e', trim: '#e8c090', pattern: 'wood' }
    },
    land, pieces, walks: {},
    start: [0, 8, 3], exit: [34, 10, -2],
    volumes: [{ k: 'water', id: 'melt', x: -32, z: 20, w: 25, d: 48, bed: -4, levels: [-.9], deep: 'swim', kind: 'water' }],
    checkpoints: [[0, 8, 3], [-22, 0, 8], [16, 8, 22], [6, 16, -14], [27, 26, -33], [34, 10, -2], [-12, 11, -34], [-32, 4, -26]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: 16.7, y: 12, z: -7, w: 6, yaw: PI / 2, needs: ['a', 'b'], any: true },
      { id: 'g2', x: 17.1, y: 17.5, z: -22.2, w: 4.8, yaw: 2.8, needs: ['c'] }],   // across the tusk walk
    portals: { in: { x: 0, y: 8, z: 6.4, yaw: PI }, out: { x: 37.6, y: 10, z: .6, yaw: -PI / 2 } },
    zones: [
      { x: 0, y: 8, z: 3, r: 5, yaw: -.5, pitch: .2, dist: 12 },
      { x: -22, y: 0, z: 8, r: 8, yaw: null, pitch: .54, dist: 9.6 },
      { x: 20.5, y: 12, z: -7, r: 4, yaw: 1.3, pitch: .4, dist: 9 }
    ],
    secrets: [[-21.6, 10, -15], [30, 10, 41], [-38.6, 0, 12]],
    chests: [[-35.4, 4, -29.6], [-7.6, 11, -37.6], [22, 8, 28.6], [41.4, 10, 2]],
    nooks: [[-21.6, 10, -15], [30, 10, 41], [-38.6, 0, 12], [-35.4, 4, -29.6], [-24, 0, 38]],
    props: ['ice lens', 'warm stone', 'fur tent', 'frozen banquet setting', 'drag rope'],
    mechanic: { id: 'glacier_ice', family: 'ice' },
    find: { id: 'thin_winter_table', name: 'The Frozen Table', at: [-32, 4, -26], r: 2, v: 'HOLD', p: { pads: [{ x: -32, y: 4, z: -27.4 }] } },
    leave: { style: 'walk', name: 'The pass', hint: 'Walk through the tusks', prop() {} }
  }, [0, 8, 6.4], [37.6, 10, .6]);

  map.art = a => {
    const K = painter(map, a);
    const glac = ['#7ab8e4', '#64a0d4', '#94ccf0'], fur = ['#8a5c40', '#764a34', '#9a6a4a'], deep = '#4c2c1e', tusk = '#fff0d0', warm = '#ffb347', white = '#f4faff';

    /* THE MAMMOTH: shag over her flanks and legs, ears, the great head bowed over the camp, tusks, tail */
    for (let i = 0; i < 150; i++) {
      const side = i % 4, u = hash(i, 71), x = side === 0 ? -3.2 : side === 1 ? 15.2 : -3 + u * 18, z = side === 2 ? -4.8 : side === 3 ? -23.2 : -23 + u * 18;
      if (side === 2 && x > 12) continue;
      if (side === 1 && z > -13 && z < -7) continue;
      const h = 1.4 + hash(i, 72) * 2.2, y = 15.4 - hash(i, 73) * 2;
      a.box(x, y - h / 2, z, side < 2 ? .5 : 1, h, side < 2 ? 1 : .5, fur[i % 3], 'fur', 0, 0, (hash(i, 74) - .5) * .12);
    }
    for (const [x, z] of LEGS) {
      for (let y = 8.6, i = 0; y < 12; y += 1.5, i++) a.box(x, y, z, 4.7 - i * .1, 1.55, 4.7 - i * .1, fur[i % 3], 'fur', 0, .2 * i, 0);
      for (let k = -1; k <= 1; k++) a.box(x + k * 1.2, 8.4, z + 2.4, .9, .8, .5, tusk, 'bone');
    }
    // the head stands out of her chest to the south-west, looking at the camp, ice still on her brows
    const hx = 3.6, hz = -3.2;
    for (const [x, y, z, w, h, d] of [[hx, 13, hz, 8, 6.4, 3.6], [hx, 17.2, hz - .6, 6, 2.2, 3], [hx, 19, hz - 1, 3.6, 1.6, 2.2], [hx, 10.6, hz + 1.2, 4.2, 3, 2.6]]) a.box(x, y, z, w, h, d, fur[1], 'fur');
    for (const s of [-1, 1]) {
      a.box(hx + s * 5.6, 13.4, hz - 1, 3, 7.4, 1, deep, 'fur', 0, 0, s * .2); a.box(hx + s * 5.6, 13.2, hz - .45, 1.9, 5, .3, '#c88878', 'fur', 0, 0, s * .2);
      a.glow(hx + s * 2.1, 14.2, hz + 1.85, 1.2, .8, .12, '#fff4dc'); a.glow(hx + s * 1.95, 14.1, hz + 1.94, .5, .6, .1, '#1a100c'); a.glow(hx + s * 1.8, 14.3, hz + 2.02, .16, .16, .06, '#ffffff');
      a.box(hx + s * 2.1, 15.3, hz + 1.8, 2.2, .6, .6, deep, 'fur', 0, 0, s * .22); a.box(hx + s * 2.2, 15.7, hz + 1.85, 1.6, .26, .5, white, 'snow', 0, 0, s * .22);
      for (let i = 0; i < 20; i++) { const u = i / 19, q = 1.7 - u * 1.1; a.box(hx + s * (2.6 + Math.sin(u * 2.6) * 3.2), 12.2 - Math.sin(u * 2.5) * 1.7 + u * u * 2.4, hz + 1.2 + u * 6.6, q, q + .15, q + .3, tusk, 'bone', 0, -.3, s * u * 1.2); }
    }
    for (let i = 0; i < 12; i++) { const u = i / 11; a.box(hx + Math.sin(u * 2.4) * .8, 10 - u * 1.9 + u * u * 1.6, hz + 2.4 + u * 5.2 - u * u * 2, 2.1 - u * 1.2, 1, 2 - u * 1.2, fur[i % 3], 'fur'); }
    for (let i = 0; i < 8; i++) a.box(-3.6 - i * .5, 15 - i * .9, -14 + Math.sin(i) * .4, .9 - i * .06, 1.3, .9 - i * .06, fur[i % 3], 'fur', 0, 0, -.45);
    K.ball(-7.8, 7.6, -14, .9, deep, 'fur');
    // hummocks of shag on the back, and the woven blanket somebody tied there long ago
    for (const [x, z] of [[-2, -19.6], [13.8, -14], [-2, -8.6]]) { a.box(x, 16.6, z, 2.2, 1.2, 2.2, fur[1], 'fur', 0, .4, 0); a.box(x, 17.4, z, 1.4, .8, 1.4, fur[2], 'fur', 0, .9, 0); }
    K.decal(6, 16, -14, 9, 7.4, '#a83a48', 0, .016); K.decal(6, 16, -14, 7.8, 6.2, '#e8c070', 0, .022); K.decal(6, 16, -14, 6.8, 5.2, '#2c5a78', 0, .028);
    for (let i = -2; i <= 2; i++) K.decal(6 + i * 1.3, 16, -14, .8, .8, i % 2 ? '#e8c070' : '#a83a48', PI / 4, .036);
    for (let i = 0; i < 18; i++) for (const e of [-1, 1]) K.decal(6 + (i / 17 - .5) * 8.8, 16, -14 + e * 4.1, .16, .7, '#e8c070', 0, .02);
    K.litter(6, 16, -14, 17, 17, [fur[0], fur[2], '#c89a70'], 80, .5, 71);

    /* the gate's two ice towers, crowned, with a lintel of ivory and icicles over the door */
    for (const z of [-12, -2]) { for (let i = 0; i < 4; i++) a.glow(16 + (i % 2) * .1, 19.6 + i * 1.1, z, 2.2 - i * .5, 1.15, 2.6 - i * .55, glac[i % 3], 0, i * .7, 0); for (let y = 13; y < 19; y += 2.6) a.glow(17.06, y, z, .1, 1.4, .5, '#c8f4ff'); }
    for (let i = 0; i <= 14; i++) { const u = i / 14 * 2 - 1, z = -7 + u * 4.6; a.box(16.9, 18.6 - u * u * 1.4, z, .9, .9, 1, tusk, 'bone', u * .4, 0, 0); if (i % 2) a.glow(16.9, 17.7 - u * u * 1.4, z, .2, 1 + hash(i, 3), .2, '#c8f4ff'); }
    // the tusk's tip curling over the top, and ivory posts marking the walk
    for (let i = 0; i < 18; i++) { const u = i / 17, q = 3.6 - u * 2.6; a.box(33.4 - u * u * 5.4, 24 + u * 12 - u * u * 3, -35.4 - Math.sin(u * 3) * .8, q, 1.5, q, tusk, 'bone', 0, 0, u * u * 1.1); }
    for (const [x, y, z] of [[13.6, 16, -21.6], [15.4, 19.4, -26.4], [15.4, 22.6, -33], [23.6, 26, -37.4]]) { a.box(x, y + .4, z, .4, 2, .4, tusk, 'bone', 0, 0, .15); a.glow(x, y + 1.6, z, .3, .4, .3, '#ffd27a'); }

    // the camp: two fur tents, a fire, hung nets and the warm stones
    const tent = (x, y, z) => { for (let i = 0; i < 4; i++) a.box(x, y + .35 + i * .55, z, 2.8 - i * .65, .57, 2.8 - i * .65, i % 2 ? '#8a5e42' : '#a87a52', 'fur'); a.box(x, y + 2.6, z, .18, .7, .18, '#3a2418', 'wood'); a.glow(x, y + .45, z + 1.42, .7, .8, .08, warm); };
    tent(-7.6, 8, 8.6); tent(8.4, 8, 3.6);
    a.fire(-6.4, 8.2, 2.6, ['#ffb347', '#ff7a3d']); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; a.box(-6.4 + Math.sin(q) * .55, 8.1, 2.6 + Math.cos(q) * .55, .34, .22, .34, '#4a4458', 'stone'); }
    for (const [x, y, z] of [[11, 8, 29.6], [23.4, 8, 27.4], [-7.6, 8, 12], [-19, 0, 1], [-14.6, 11, -37], [33, 10, 2.4]]) { a.box(x, y + .3, z, 1, .6, .8, '#c8685a', 'stone', 0, x, 0); a.glow(x, y + .64, z, .34, .1, .3, warm, 0, x, 0); a.sparkle(x, y + .9, z, .4, ['#ffd2a0', '#ffffff'], .6, .5); }
    // standing stones on the ledge, the frozen lenses round the lake
    for (const [i, [x, z]] of [[8.6, 17.6], [8.6, 28.6], [24, 24.4], [15, 30.4]].entries()) { a.box(x, 9.3, z, .9, 2.6, .8, '#5c647c', 'stone', 0, i * .7, .06); a.box(x, 10.8, z, 1.1, .4, 1, white, 'snow', 0, i * .7, 0); a.glow(x, 9.6, z + .46, .2, .7, .06, '#8ae8ff'); }
    const lens = (x, y, z, yaw) => { a.box(x, y + .7, z, .3, 1.6, .3, '#6c462e', 'wood'); for (const [w, h] of [[1.7, 1.1], [1.1, 1.7], [1.45, 1.45]]) a.glow(x, y + 2.2, z, w, h, .2, '#c8f4ff', 0, yaw, 0); a.glow(x, y + 2.2, z, .5, .5, .26, white, 0, yaw, 0); };
    lens(-30.4, 0, -2, .5); lens(-13, 0, 3.6, -.5); lens(-30.4, 0, 17.6, 1.2); lens(-19, 0, 17.4, -.9);
    K.hoop(-22, 0, 8, 5.6, '#e8fbff', .2, 1); K.hoop(-22, 0, 8, 2.6, '#e8fbff', .16);
    for (let k = 0; k < 9; k++) { const x = -29 + hash(k, 51) * 14, z = 1 + hash(k, 52) * 14; for (let i = 0; i < 4; i++) K.decal(x + Math.cos(i * 1.7 + k) * .8, 0, z + Math.sin(i * 1.7 + k) * .8, .09, 1.6 + hash(k, i) * 1.6, '#e8fbff', i * 1.7 + k + 1.57, .02 + i * .002); }
    // broken floes adrift on the lake, clear of where you might stand
    for (let i = 0; i < 70; i++) { const x = -43 + hash(i, 1) * 22, z = -3 + hash(i, 2) * 45, s = .8 + hash(i, 3) * 2; if (x > -31.6 && z < 19.6) continue; K.box(x, -1.05, z, s, .2, s * .8, i % 3 ? '#e4f4fc' : '#a8d8f0', 'snow', hash(i, 4) * 3); }
    // blue light and icicles in the crevasses and the caves
    // shards grow out of the crevasse walls themselves
    const shard = (x, z, nz, i) => { for (let k = 0; k < 3; k++) { const h = (k === 1 ? 1.5 : .7) + hash(k, i) * .7; a.glow(x + (k - 1) * .28, 2 + h / 2, z + nz * (.14 + k * .03), k === 1 ? .32 : .2, h, k === 1 ? .32 : .2, ['#8ae8ff', '#c8f4ff', '#b8a0ff'][(i + k) % 3], nz * .16, k, (k - 1) * .28); } };
    for (const [x0, z0, x1, z1] of [[-8, 16.9, -1, 14.6], [-1, 14.6, 13, 11], [13, 11, 28, 14.9], [-5, -28.2, 4, -30], [4, -30, 11, -28]]) for (let i = 0; i < 6; i++) {
      const u = (i + .5) / 6, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, nz = i % 2 ? 1 : -1;
      for (let d = .6; d < 3.6; d += .25) if (a.ground(x, z + nz * d) > 5) { shard(x, z + nz * (d - .25), -nz, i * 7 + (x | 0)); break; }
    }
    for (const [x, y, z, i] of [[-36.2, 4, -30.2, 1], [-27.8, 4, -30.2, 2], [-36.2, 4, -22, 3], [-27.8, 4, -22.4, 4], [-24.4, 10, -16.4, 5], [-18.6, 10, -16.4, 6], [-28, 0, -8, 7], [-22, 9.4, -35.6, 8]]) crystals(K, x, y, z, ['#a8f0ff', '#ffffff', '#d8c8ff'], .8, i + 30);
    K.icicles(-32, 9.6, -21.4, 9, 0, 12); K.icicles(-21.6, 14.4, -12.2, 6, 0, 9); K.icicles(6, 12, -23, 16, 0, 18); K.icicles(6, 12, -5, 12, 0, 12);
    // the frozen banquet places in the first-table cave
    a.box(-32, 4.4, -30, 7, .8, 1.4, '#c8e4f4', 'stone'); for (let i = -2; i <= 2; i++) { a.box(-32 + i * 1.3, 4.9, -30, .9, .12, .9, '#e8c860', 'metal'); a.glow(-32 + i * 1.3 + .4, 5.3, -30.2, .2, .6, .2, '#d8f4ff'); }
    // the fallen giant tree along the back of its ledge, a drag rope hung beside it
    for (let i = 0; i < 6; i++) a.box(-17 + i * 2.2, 12, -39.6, 2.26, 2.4 - i * .1, 1.6, i % 2 ? '#6c462e' : '#7a5236', 'bark', 0, 0, i * .02);
    for (const [p, q] of [[[-17.6, 14.4, -38.6], [-6.4, 14.4, -38.6]], [[-17, 13.6, -30.6], [-10, 14, -30.6]]]) K.string(p, q, 22, .8, (x, y, z) => a.box(x, y, z, .5, .14, .14, '#d8b888', 'cloth'));
    // tusk arches at the cave mouth and over the pass
    const arch = (x, y, z, yaw, r) => { for (const s of [-1, 1]) for (let i = 0; i <= 9; i++) { const u = i / 9, off = s * (r - u * u * r * .8), h = y - .4 + u * r * 1.7, w = 1.2 - u * .7; a.box(x + Math.cos(yaw) * off, h, z - Math.sin(yaw) * off, w, r * .24, w, tusk, 'bone', 0, yaw, s * u * .8); } };
    arch(-29.4, 0, -10.6, 0, 3.2); arch(31, 10, -1.6, PI / 2, 3.4);
    // pines and snowed rocks on the heights, drifts on the floors
    const pine = (x, y, z, s) => { a.box(x, y + .6 * s, z, .5 * s, 1.2 * s, .5 * s, '#4c3224', 'bark'); for (let i = 0; i < 4; i++) { const w = (3 - i * .65) * s; a.box(x, y + (1.5 + i * .9) * s, z, w, .7 * s, w, '#24546a', 'leaf', 0, i * .5, 0); a.box(x, y + (1.9 + i * .9) * s, z, w * .75, .14, w * .75, white, 'snow', 0, i * .5, 0); } };
    scatter(a, 120, 56, [-43, -43, 43, 43], (y, x, z) => y >= 13.5 && !(x > -5 && x < 29 && z > -40 && z < 6), (x, y, z, i) => { if (i % 3) pine(x, y, z, .7 + hash(i, 3) * .7); else rock(K, x, y - .2, z, 1 + hash(i, 5), white, '#a8c8e8', 'snow', i); });
    for (const [x, y, z, w, d, n, seed] of [[2, 8, 2, 20, 16, 40, 81], [16, 8, 23, 18, 15, 40, 82], [6, 8, -13, 20, 18, 24, 83], [-22, 0, 9, 17, 17, 14, 84], [34, 10, -1, 12, 10, 14, 85]]) K.litter(x, y, z, w, d, ['#ffffff', '#cfe0f4', '#bcd0e8'], n, .6, seed);
    for (let i = 0; i < 16; i++) { const u = i / 15; for (const e of [-.24, .24]) K.decal(-4 - u * 3 + e, 8, 1 + u * 9 + (e > 0 ? .34 : 0), .26, .34, '#9cb4d8', -.3, .036); }
    for (const [x, y, z] of [[0, 11, 2], [-22, 3, 8], [16, 11, 22], [6, 19, -14], [27, 29, -32], [-32, 6, -26]]) a.sparkle(x, y, z, 9, ['#ffffff', '#c8e8ff'], 2.2, -.3);
    for (let i = 0; i < 14; i++) { const x = -58 + i * 9, h = 24 + hash(i, 6) * 30; for (let k = 0; k < 4; k++) a.far(x, -10 + h * (k + .5) / 4, -66 - hash(i) * 4, 11 - k * 2.6, h / 4 + .1, 4, k === 3 ? '#e8f4ff' : '#6888b8', k === 3 ? 'snow' : 'stone'); }
  };
  return map;
})();

/* ---------- phones: the dark places get their stone and timber lifted a step (glows are left alone) ---------- */
function brighten(map, k, tint = [1, 1, 1]) {
  const up = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
    ? '#' + [1, 3, 5].map((i, n) => Math.round(Math.min(255, 255 * (1 - (1 - parseInt(c.slice(i, i + 2), 16) / 255) ** k) * tint[n])).toString(16).padStart(2, '0')).join('') : c;
  for (const s of [map.palette, ...Object.values(map.skins ?? {})]) for (const key of ['top', 'side', 'under']) if (s?.[key]) s[key] = up(s[key]);
  const art = map.art, paintWith = w => (x, y, z, sx, sy, sz, c, ...r) => w(x, y, z, sx, sy, sz, up(c), ...r);
  map.art = a => art({ ...a, box: paintWith(a.box), far: paintWith(a.far), group: (x, y, z, build) => a.group(x, y, z, (b, l) => build?.({ ...b, box: paintWith(b.box) }, l)) });
}
export const MAPS = { shrine, river_falls: falls, shadow_citadel: citadel, clock: clockwork, eyes: forest, mammoth: thaw };
brighten(MAPS.shrine, 1.2);
brighten(MAPS.shadow_citadel, 1.3);
brighten(MAPS.clock, 1.35, [1.08, 1, .82]);
brighten(MAPS.eyes, 1.35);
