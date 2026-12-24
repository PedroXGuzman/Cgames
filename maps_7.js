// Story maps, packet 7: the Mushroom Rave, the Red Gorge, the Moth Mint, the Mad King's Board,
// the Boneyard of Gods and Stairs to Nowhere. The first five stand on solid land (map.land, see terrain.js)
// with pieces for what moves or spans; Stairs to Nowhere stays a house of flights and doors over nothing.
// Data for layers.js plus art(a). Stairs' `walks` and `tour` are only for a headless walk test.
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

// things scattered over the land: put(x, z, ground y, i) where the ground is between lo and hi and keep(x, z) allows it
const scatter = (a, seed, n, box, lo, hi, keep, put) => {
  for (let i = 0; i < n; i++) {
    const x = box[0] + hash(i, seed, 1) * (box[2] - box[0]), z = box[1] + hash(i, seed, 2) * (box[3] - box[1]);
    if (keep && !keep(x, z)) continue;
    const y = a.ground(x, z);
    if (!Number.isFinite(y) || y < lo || y > hi) continue;
    if (Math.abs(a.ground(x + .5, z) - y) > .3 || Math.abs(a.ground(x, z + .5) - y) > .3 || Math.abs(a.ground(x - .5, z) - y) > .3) continue;
    put(x, z, y, i);
  }
};
const clearOf = (list, r) => (x, z) => list.every(p => Math.hypot(x - p[0], z - p[1]) > (p[2] ?? r));

/* ================================================================================================
   7  The Mushroom Rave: a sunken mushroom cavern. Giant caps are mesas you walk on and dance under.
   ================================================================================================ */
const rave = (() => {
  const P = plan();
  // the giant caps: [x, top, z, radius, stem radius]
  const caps = { b: [-18, 8, 24, 10.4, 1.9], c: [-26, 13, -10, 10.2, 2.1], top: [0, 20, -30, 7.6, 2.4], dj: [24, 8, -22, 8.6, 1.8], door: [-29, 8, -31, 6.2, 1.4] };
  for (const [x, y, z, r, s] of Object.values(caps)) P.add({ k: 'column', x, z, y0: -.5, y1: y - 1.1, r: s, hide: true });
  // the silent disco: a root bar sunk under the lit floor in the middle of everything
  P.room(2, -5, 2, 12, 12, { h: 5, roofWalk: true, skin: 'root', doors: [{ side: 's', w: 3.2 }] });
  // the beat caps: they throw you only on the beat
  P.disc(-1.4, .06, -.4, 1.5, { skin: 'bounce', bounce: { vy: 17, every: 2 }, thick: .4 });
  P.disc(-3.8, 6.6, -3.6, 2.2, { skin: 'root', open: true, hold: 'none', thick: .6 });       // behind the mirror ball
  P.disc(27.5, .06, 29.5, 1.5, { skin: 'bounce', bounce: { vy: 17, every: 2, phase: 1 }, thick: .4 });
  P.disc(31.6, 7, 34, 2.4, { skin: 'pink2', open: true, hold: 'none' });
  // bounce mushrooms on the beat
  P.pad(-3, 0, 31, [-11.6, 8, 28], { kind: 'mushroom', every: 2 });
  P.pad(13.5, 0, -12.5, [20.5, 8, -19], { kind: 'mushroom', every: 2, phase: 1 });
  // vines up the rims of the caps
  P.add({ k: 'climb', a: [-7.35, 21], b: [-7.35, 27], y0: 0, y1: 8, yaw: PI / 2, style: 'vine' });
  P.add({ k: 'climb', a: [-22.6, -28], b: [-22.6, -34], y0: 0, y1: 8, yaw: PI / 2, style: 'vine' });
  P.add({ k: 'climb', a: [32.85, -25], b: [32.85, -19], y0: 0, y1: 8, yaw: PI / 2, style: 'vine' });
  // a tongue of silk from the speaker cap up to the bounce garden
  P.add({ k: 'vineswing', pivot: [-22, 40, 6], a: [-20.6, 8, 15], b: [-23.6, 13, -.9], dur: 1.9, style: 'vine' });
  // the snail: a slow, friendly ride from the floor up to the bounce garden
  P.add({ k: 'lift', id: 'snail', x: -7.5, y: 0, z: -2, w: 3, d: 3, look: 'creature', color: '#c8e86a', speed: 4.5, mode: 'rider', pts: [[-11.5, 5, -6], [-15.6, 13, -9.4]] });
  // the last two climbs to the king cap, each a gill bridge with its gate
  P.disc(-5.9, 20, -26.2, 1.8, { skin: 'gill', hold: 'none', thick: .5 });
  P.br('c-T', [-19.2, 13, -17.4], [-7.1, 20, -25.4], { skin: 'gill', w: 3.2, sag: .1, style: 'planks' });
  P.br('E-T', [17.6, 17, -40.4], [5.6, 20, -34], { skin: 'gill', w: 3.2, sag: .1, style: 'planks' });
  // one way home
  P.zip('T-D', [6.6, 20, -28.5], [19.5, 8, -22.5], { shortcut: true });
  P.zip('T-X', [-5.6, 20, -31.6], [-25.6, 8, -31], { shortcut: true });
  P.zip('D-S', [28, 8, -14.8], [33.5, 4, -3], { shortcut: true });

  // rim furniture: speaker towers and stools on the caps, outside the dancing middle
  const tower = (x, y, z, c, h = 2.6) => P.prop(x, y, z, 1.3, h, 1.3, (a, x, y, z) => {
    stacked([h * .52, 1.3, 1.3, '#1c1230', 'wood'], [h * .4, 1.1, 1.1, '#2a1c44', 'wood'], [h * .08, 1.3, 1.3, c, 'metal'])(a, x, y, z);
    for (const [u, k] of [[.27, .72], [.72, .5]]) for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const r = u < .5 ? .66 : .56; a.box(x + dx * r, y + h * u, z + dz * r, dx ? .05 : k, k, dz ? .05 : k, '#5a4a7a', 'metal'); a.glow(x + dx * (r + .03), y + h * u, z + dz * (r + .03), dx ? .04 : k * .36, k * .36, dz ? .04 : k * .36, c); }
  });
  const stool = (x, y, z, c, s = 1) => P.prop(x, y, z, .9 * s, 1.1 * s, .9 * s, both(stacked([.5 * s, .34 * s, .34 * s, '#f4e4d4'], [.3 * s, .9 * s, .9 * s, c, 'cloth'], [.2 * s, .6 * s, .6 * s, tone(c, 1.2), 'cloth', PI / 4]), lamp(1.04 * s, .14 * s, '#ffffff')));
  tower(25.5, 0, 22.4, '#3affea'); tower(16, 0, 34.5, '#ff3aa8', 3); tower(6.3, 0, 21.4, '#ffe83a');
  stool(10, 0, 33.8, '#e83aa8'); stool(21, 0, 33.8, '#3a9ae8'); stool(25, 0, 27, '#f0a828', 1.2);
  tower(-26, 8, 21, '#ff3aa8', 2.2); tower(-26.4, 8, 24.5, '#3affea', 3.2); tower(-25.8, 8, 28, '#ffe83a', 2.2);
  stool(-20, 8, 32.6, '#ffd27a', 1.2); stool(-16, 8, 32.4, '#3affea');
  stool(-34, 13, -12, '#d8ff7a', 1.7); stool(-33.4, 13, -6.4, '#d8ff7a', 1.2); stool(-29, 13, -17.6, '#d8ff7a', 1.1);
  tower(5.6, 20, -30, '#ffd27a', 3); stool(-4.6, 20, -34, '#ffe83a');
  P.prop(6.3, -5, 1.4, .9, 1.15, 4.8, (a, x, y, z) => { a.box(x, y + .55, z, .9, 1.1, 4.8, '#6a3c4a', 'wood'); for (let i = 0; i < 5; i++) a.glow(x - .46, y + .7, z - 1.8 + i * .9, .04, .34, .5, ['#ff3aa8', '#3affea', '#ffe83a', '#8a5aff'][i % 4]); });
  tower(-2.4, -5, -2.3, '#ff3aa8', 2.4); tower(6.2, -5, -2.3, '#3affea', 2.4);
  // clumps of fat mushrooms on the glade floor to walk round (they are solid)
  // a great bouquet of stalks in the middle of the south glade
  P.add({ k: 'column', x: 0, z: 24.5, y0: 0, y1: 5.6, r: 3.4, hide: true });
  const clumps = [[9, 0, 9], [-8, 0, 14], [30, 0, 14], [-31, 0, 8], [12, 0, -4], [-14, 0, -24], [33, 0, -36]];
  for (const [x, y, z] of clumps) P.bump(x, y, z, 2.2, 3, 2.2);

  const sites = {
    a: site(16, 0, 24, 14, 14), b: site(-18, 8, 24, 14, 12), c: site(-26, 13, -10, 14, 12), top: site(0, 20, -30, 8, 8),
    lm: site(0, 20, -27, 3, 3), hide: site(2, -5, 2, 7, 7), npc: site(31.6, 4, 2.6, 2, 2), s0: site(8, 0, 29.3, 1, 1), s1: site(-9.6, 8, 24, 1, 1)
  };
  const map = {
    id: 'rave', name: 'The Mushroom Rave', line: 'Somebody bit out the bass. Climb the caps and find it.', cast: 'rave', arriveName: 'The ring of thumping caps', homeHint: 'Step into the thumping ring', feel: 'wacky',
    theme: { sky: ['#0a0322', '#62207e'], fog: [48, 150], sun: '#e8d0ff', light: [.86, .76, 1], air: ['#ff5ad8', '#5affea', '#ffe86a'], abyss: { type: 'dark', colors: ['#14062e', '#2a0c4a', '#ff5ad8'] } },
    floorY: -16,
    palette: { top: '#4c3a78', side: '#3a2760', under: '#22143c', trim: '#a878e8', pattern: 'leaf' },
    skins: {
      moss: { top: '#453a7a', side: '#3a2760', under: '#22143c', trim: '#9a7ae8', pattern: 'leaf' },
      rimrock: { top: '#3c2456', side: '#3e2258', under: '#24123a', trim: '#8a5ac0', pattern: 'stone' },
      knoll: { top: '#3c6a78', side: '#3a2760', under: '#22143c', trim: '#7ae8e0', pattern: 'leaf' },
      crest: { top: '#4a8a80', side: '#3a2760', under: '#22143c', trim: '#a8ffe8', pattern: 'leaf' },
      plum: { top: '#6a3478', side: '#3a2760', under: '#22143c', trim: '#c878e8', pattern: 'leaf' },
      teal: { top: '#2a5a70', side: '#3a2760', under: '#22143c', trim: '#6ac8d8', pattern: 'leaf' },
      lilac: { top: '#5a3a72', side: '#4a2a64', under: '#2a1640', trim: '#c890f0', pattern: 'stone' },
      B: { top: '#e83aa8', side: '#a8207a', under: '#5a1050', trim: '#ffd0f0', pattern: 'cloth' },
      C: { top: '#5ab844', side: '#2e8a4a', under: '#155030', trim: '#e0ff9a', pattern: 'leaf' },
      T: { top: '#e8402e', side: '#a81c28', under: '#601020', trim: '#fff0d8', pattern: 'cloth' },
      D: { top: '#f0a828', side: '#b86a14', under: '#6a3608', trim: '#fff0a0', pattern: 'sand' },
      X: { top: '#a890f0', side: '#6a52b8', under: '#382668', trim: '#f0e8ff', pattern: 'soft' },
      stump: { top: '#b8865a', side: '#6e4830', under: '#44281c', trim: '#ffd8a0', pattern: 'wood' },
      trail: { top: '#9a6a7a', side: '#5a3448', under: '#2a1824', trim: '#e8b0c8', pattern: 'wood' },
      root: { top: '#6a4a5a', side: '#4a2c3c', under: '#2a1824', trim: '#c890a8', pattern: 'wood', wall: '#543448' },
      gill: { top: '#f0dcc8', side: '#c890b0', under: '#8a5080', trim: '#8affea', pattern: 'wood' },
      bounce: { top: '#ff3a7a', side: '#c01c5a', under: '#700c38', trim: '#ffe83a', pattern: 'cloth' },
      pink2: { top: '#ff8ad0', side: '#c84a9a', under: '#7a2060', trim: '#fff0fa', pattern: 'cloth' }
    },
    land: {
      cell: 1, box: [-45, -45, 45, 45], base: -10, y: 0, seed: 17, skin: 'moss', rock: 'rimrock', bands: [{ above: 1.1, skin: 'knoll' }, { above: 2.4, skin: 'crest' }, { above: 11, skin: 'lilac' }],
      ops: [
        // the cavern wall all round, and its crags cannot be stood on
        { op: 'raise', shape: { line: [[-45, -46], [45, -46], [45, 46], [-45, 46], [-45, -46]], w: 14, rough: .8 }, y: 17 },
        { op: 'paint', shape: { line: [[-45, -46], [45, -46], [45, 46], [-45, 46], [-45, -46]], w: 14, rough: .8 }, walk: false },
        { op: 'bumps', shape: { rect: [0, 0, 70, 70] }, amp: .1, freq: .2 },
        { op: 'hill', at: [-31, 34], r: 9, y: 3.5 },
        { op: 'hill', at: [30, -34], r: 8, y: 2.6 },
        { op: 'hill', at: [19, -6], r: 8, y: 3.2, r1: 1.5 },
        { op: 'hill', at: [-22, 5], r: 8, y: 3, r1: 1 },
        { op: 'hill', at: [3, -21], r: 7, y: 2.6, r1: 1 },
        { op: 'level', site: 'a', margin: 2 },
        // flat standing places for the snail and the beat caps (the floor is bumpy elsewhere)
        { op: 'level', shape: { at: [-7.5, -2], r: 2.8 }, y: 0 }, { op: 'level', shape: { at: [-1.4, -.4], r: 2.2 }, y: 0 }, { op: 'level', shape: { at: [27.5, 29.5], r: 2 }, y: 0 },
        { op: 'paint', shape: { at: [-20, -18], r: 13, rough: .6 }, skin: 'teal' },
        { op: 'paint', shape: { at: [24, 6], r: 12, rough: .6 }, skin: 'plum' },
        { op: 'paint', shape: { at: [-30, 12], r: 9, rough: .6 }, skin: 'plum' },
        { op: 'paint', shape: { at: [10, -28], r: 10, rough: .6 }, skin: 'plum' },
        { op: 'paint', shape: { line: [[24, 18], [14, 10], [12, -4], [-2, -10], [-18, -4], [-26, 10], [-20, 14]], w: 3, rough: .4 }, skin: 'trail' },
        // the door stump: a shelf on the east wall, with a root slope down to the floor
        { op: 'level', shape: { rect: [35.5, 1, 11, 14] }, y: 4 },
        { op: 'paint', shape: { rect: [35.5, 1, 11, 14] }, skin: 'stump' },
        { op: 'trail', w: 4.4, skin: 'trail', pts: [[31.5, 4, 5], [28.5, 2, 12], [25, 0, 17]] },
        // hollows in the wall worth poking into
        { op: 'cave', pts: [[-33, 0, 3], [-41, 0, 2]], w: 4.5, h: 3.8 },
        { op: 'cave', shape: { at: [-40.6, 2], r: 3.6 }, y: 0, h: 4.6 },
        { op: 'cave', pts: [[0, 0, 36], [0, 0, 41.5]], w: 5, h: 3.8 },
        { op: 'cave', pts: [[36, 0, 22], [41, 0, 21]], w: 4.5, h: 3.6 },
        // the pit of the silent disco and the trench down into it
        { op: 'level', shape: { rect: [2, 2, 11, 11] }, y: -5 },
        { op: 'trail', w: 3.6, skin: 'trail', pts: [[2, -5, 7.4], [2, -5, 9.4], [2, 0, 21]] },
        // the giant caps: each a floor of its own, high over the glade
        { op: 'roof', shape: { at: [-18, 24], r: 10.4 }, y: 6.9, thick: 1.1, skin: 'B', under: 'ribs' },
        { op: 'roof', shape: { at: [-26, -10], r: 10.2 }, y: 11.8, thick: 1.2, skin: 'C', under: 'ribs' },
        { op: 'roof', shape: { at: [24, -22], r: 8.6 }, y: 6.9, thick: 1.1, skin: 'D', under: 'ribs' },
        { op: 'roof', shape: { at: [0, -30], r: 7.6 }, y: 18.6, thick: 1.4, skin: 'T', under: 'ribs' },
        { op: 'roof', shape: { at: [-29, -31], r: 6.2 }, y: 7, thick: 1, skin: 'X', under: 'ribs' },
        // the north wall stands well over the back way, so nobody steps off it onto the rock and round the gate
        { op: 'raise', shape: { rect: [2.25, -42.5, 23.5, 9] }, y: 23 }, { op: 'raise', shape: { rect: [28.75, -45, 32.5, 4] }, y: 23 },
        { op: 'paint', shape: { rect: [2.25, -42.5, 23.5, 9] }, walk: false }, { op: 'paint', shape: { rect: [28.75, -45, 32.5, 4] }, walk: false },
        // from the dj cap a root shelf winds up the north-east wall to the back way onto the king
        { op: 'trail', w: 4.4, skin: 'trail', pts: [[27, 8, -28], [33, 11, -32.5], [30, 14, -40], [23, 17, -41.5], [17, 17, -40.6]] }
      ]
    },
    pieces: P.pieces,
    start: [34, 4, 0], exit: [-29, 8, -31],
    checkpoints: [[34, 4, 0], [16, 0, 24], [-18, 8, 24], [-26, 13, -10], [0, 20, -30], [24, 8, -22], [2, 0, 2], [-29, 8, -31]],
    sites, graph: 'a > b|c > top',
    gates: [{ id: 'g1', x: -13.1, y: 16.4, z: -21.6, w: 3.2, yaw: Math.atan2(15, -10), needs: ['b', 'c'], any: true }, { id: 'g2', x: 11.6, y: 18.4, z: -37.2, w: 3.2, yaw: Math.atan2(-12, 6.4), needs: ['b', 'c'], any: true }],
    volumes: [{ k: 'wind', id: 'spores', x: -13.6, y: 0, z: -13, w: 4, d: 4, h: 12.6, v: [-1.6, 9, .4] }],
    zones: [{ x: 2, y: -5, z: 2, r: 6, yaw: 0, pitch: .9, dist: 6.2 }, { x: 34, y: 4, z: 0, r: 5, yaw: PI / 2 * .55, pitch: .5, dist: 9.5 }, { x: 2, y: 0, z: 2, r: 6, yaw: null, pitch: .48, dist: 9.6 }, { x: 0, y: 20, z: -30, r: 5, yaw: 0, pitch: .62, dist: 9 }],
    secrets: [[-3.8, 6.6, -3.6], [31.6, 7, 34], [-40.6, 0, 2], [4.6, -5, -.6]],
    chests: [[32.6, 7, 35], [-4.8, 6.6, -4.6], [0, 0, 40.4], [-1, -5, -1.2]],
    nooks: [[-3.8, 6.6, -3.6], [31.6, 7, 34], [-40.6, 0, 2], [0, 0, 40.4], [40.4, 0, 21], [-1, -5, -1.2]],
    props: ['speaker stack', 'glow stick', 'spore balloon', 'snail bouncer rope', 'puffball seat', 'mirror ball'],
    mechanic: { id: 'beat_bounce', family: 'timed launch' },
    find: { id: 'silent_disco', name: 'The Silent Disco', at: [2, -5, 0], r: 2.4, v: 'POSE', p: { poses: ['dance', 'laugh', 'wave'] } }
  };
  finish(map, [39, 4, 0, -PI / 2], [-33.6, 8, -31, PI / 2]);
  map.art = art => {
    const K = painter(map, art), R = art.R;
    const cream = '#f4e4d4', stemD = '#b89ab8', beat = ['#ff3aa8', '#3affea', '#ffe83a', '#8a5aff'];
    const hue = { b: ['#c02a92', '#ffb0e8'], c: ['#3a9a48', '#d8ff7a'], top: ['#c8242c', '#ffd27a'], dj: ['#d88018', '#ffe86a'], door: ['#7a5ac8', '#c8b0ff'] };
    // an eight-sided drum drawn outright (the stems stand in their own solid columns)
    const drum = (x, y0, z, y1, r, c, kind = 'plain') => { const h = y1 - y0, y = (y0 + y1) / 2; art.box(x, y, z, r * 1.85, h, r * .78, c, kind); art.box(x, y - .003, z, r * .78, h, r * 1.85, c, kind); art.box(x, y - .006, z, r * 1.42, h, r * 1.42, c, kind); art.box(x, y - .009, z, r * 1.42, h, r * 1.42, c, kind, 0, PI / 4); };
    // every cap: a fat rim of lumps, a skirt of gills and a stem
    for (const [id, [x, y, z, r, s]] of Object.entries(caps)) {
      const [col, spot] = hue[id], n = Math.round(r * 4);
      for (let i = 0; i < n; i++) {
        const t = i / n * TAU, sn = Math.sin(t), cs = Math.cos(t);
        K.box(x + sn * (r + .5), y - .72, z + cs * (r + .5), TAU * (r + .5) / n + .14, 1.1, 1.1, tone(col, i % 2 ? .95 : 1.1), 'cloth', t);
        K.box(x + sn * (r + .2), y - 1.6, z + cs * (r + .2), TAU * r / n + .1, .75, .9, tone(col, .7), 'cloth', t);
        if (i % 2 === 0) K.glow(x + sn * (r + 1.1), y - .5, z + cs * (r + 1.1), .32, .2, .1, i % 4 ? spot : '#ffffff', t);
        K.box(x + sn * r * .66, y - 1.45, z + cs * r * .66, .18, .66, r * .6, cream, 'plain', t);
      }
      const base = y - 1.2;
      for (let h = -.2, i = 0; h < base - .01; h += 2.4, i++) drum(x, h, z, Math.min(base, h + 2.4), s + (i === 0 ? .25 : 0), i % 2 ? tone(cream, .86) : cream, 'soft');
      if (y > 9) drum(x, base - 3.4, z, base - 2.6, s + .55, '#d8b8d8');
      drum(x, -.1, z, .5, s + .7, stemD);
      for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + r; art.glow(x + Math.sin(t) * (s + .06), 1.6 + (i % 3) * 1.3, z + Math.cos(t) * (s + .06), .3, .3, .08, spot, 0, t); }
      for (let i = 0; i < r * 2.6; i++) { const t = i * 2.4 + r, d = r * (.55 + hash(i, r) * .36), w = .5 + hash(r, i) * 1; if (d < 3.2) continue; K.decal(x + Math.sin(t) * d, y, z + Math.cos(t) * d, w, w, tone(col, 1.45), 0, .02); K.decal(x + Math.sin(t) * d, y, z + Math.cos(t) * d, w, w, tone(col, 1.45), PI / 4, .026); }
    }
    // the dance floor: lit squares, and rings that pull toward the hole where the bass went
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (Math.hypot(i, j) < 4.9) {
      const x = 16 + i * 1.9, z = 24 + j * 1.9;
      if ((i + j + 20) % 2) K.lit(x, 0, z, 1.66, 1.66, tone(beat[(i * 3 + j * 5 + 40) % 4], .62), 0, .016); else K.decal(x, 0, z, 1.66, 1.66, '#3a2c6a', 0, .016);
    }
    K.paintRing(16, 0, 24, 9.6, '#8affea', 44, .24, .05, true);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = 2 + i * 2, z = 2 + j * 2; if (Math.hypot(x + 1.4, z + .4) < 1.9) continue; K.lit(x, 0, z, 1.8, 1.8, (i + j + 10) % 2 ? tone(beat[(i + 2 * j + 12) % 4], .8) : '#4a2c78', 0, .018); }
    // the speaker cap is one great cone
    for (const [r, c, w] of [[6.6, '#ffd0f0', .3], [4.6, '#8a1060', .7], [2.6, '#ffd0f0', .26], [1, '#3affea', .5]]) K.paintRing(-18, 8, 24, r, c, Math.round(r * 7), w, .03 + r * .001);
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; K.decal(-18 + Math.sin(t) * 5.6, 8, 24 + Math.cos(t) * 5.6, .26, 1.7, '#ffd0f0', t, .05); }
    for (const [x, y, z] of [[-1.4, 0, -.4], [27.5, 0, 29.5]]) { K.paintRing(x, y, z, 1.15, '#ffe83a', 14, .2, .12, true); K.paintRing(x, y, z, .55, '#ffffff', 10, .18, .15, true); }
    K.paintRing(-26, 13, -10, 6.8, '#d8ff7a', 30, .22, .03); K.paintRing(-26, 13, -10, 3.2, '#d8ff7a', 16, .2, .034);
    // THE LANDMARK: a great stalk bends out from behind the king cap and dangles a mirror ball over the lit floor
    const bend = [[0, 17, -43], [0, 26, -44], [.5, 33, -38], [1, 37, -28], [1.6, 37, -15], [2, 33.5, -4], [2, 28, 1.5]];
    for (let i = 0; i + 1 < bend.length; i++) { const t = 2.6 - i * .32; K.beam(bend[i], bend[i + 1], t, i % 2 ? cream : '#e8ccd8'); K.ball(...bend[i + 1], t * .62, '#d8b8d8'); }
    drum(1.2, 38, -23, 39.4, 5.5, '#c8242c', 'cloth'); drum(1.2, 39.4, -23, 40.2, 4.6, '#e8402e', 'cloth'); drum(1.2, 40.2, -23, 41, 2.8, '#e8402e', 'cloth');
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
    art.anim((dt, t) => { ball.rotation.y = t * .5; beams.rotation.y = -t * .35; dots.rotation.y = t * .5; ball.scale.setScalar(1 + Math.max(0, Math.sin(t * PI)) * .03); });
    art.sparkle(2, 9, 2, 4, ['#ffffff', '#8affea', '#ffb0e8'], 9, -.8);
    // speaker stacks thumping on the wall
    const speaker = (x, y, z, face, col) => {
      const g = art.group(x, y, z, (b, l) => {
        for (const [h, w] of [[1.1, 2.3], [3.05, 1.9]]) {
          b.box(0, h, 0, w, 1.9, 1.2, '#1c1230', 'wood', 0, face, 0);
          for (const [dy, s] of [[-.35, .8], [.45, .46]]) { const fx = Math.sin(face) * .62, fz = Math.cos(face) * .62; b.box(fx, h + dy, fz, s, s, .08, '#5a4a7a', 'metal', 0, face, 0); l.box(fx * 1.08, h + dy, fz * 1.08, s * .4, s * .4, .06, col, 'plain', 0, face, .785); }
        }
      });
      art.anim((dt, t) => { const k = Math.max(0, 1 - (t % 1) * 4); g.scale.set(1 + k * .07, 1 + k * .03, 1 + k * .07); });
    };
    for (const [x, z, face, c] of [[-38, 28, 2, '#ff3aa8'], [-10, 39, 3.14, '#3affea'], [38, -12, -1.57, '#ffe83a'], [-38, -20, 1.4, '#8a5aff'], [13, 39, 3.14, '#ff3aa8']]) speaker(x, a_ground(x, z), z, face, c);
    function a_ground(x, z) { const y = art.ground(x, z); return Number.isFinite(y) ? y : 0; }
    // the DJ booth on the orange cap
    K.box(30, 9, -23, 1.3, 2, 5, '#2a1844', 'wood'); K.glow(29.32, 9.2, -23, .08, .5, 4.2, '#3affea');
    for (const dz of [-1.5, 1.5]) { K.drum(30, 10, -23 + dz, 10.14, .7, '#14101c', 'metal'); K.glow(30, 10.17, -23 + dz, .24, .05, .24, '#ff3aa8'); }
    // glow sticks on the caps
    for (let i = 0; i < 60; i++) {
      const [x, y, z, r] = Object.values(caps)[i % 5], t = i * 2.39, d = r - .45;
      K.glow(x + Math.sin(t) * d, y + .045, z + Math.cos(t) * d, .09, .09, .62, beat[i % 4], t * 3);
    }
    // a mushroom: cream stalk and a squat glowing cap, standing on the land
    const shroom = (x, y, z, h, r, c, glow) => {
      art.box(x, y + h / 2, z, r * .5, h, r * .5, cream, 'plain', 0, .4);
      (glow ? art.glow : art.box)(x, y + h + r * .18, z, r * 1.8, r * .5, r * 1.8, c, glow ? 0 : 'cloth', 0, glow ? .5 : 0, 0);
      art.box(x, y + h + r * .52, z, r * 1.1, r * .3, r * 1.1, tone(c, .8), 'cloth', 0, .785);
    };
    { // the bouquet: fat stalks and a crown of caps you walk round
      for (const [dx, dz, h, r, c] of [[0, 0, 7.2, 3.6, '#c02a92'], [2, 1.6, 4.2, 2, '#8affea'], [-2.2, 1, 3.4, 1.7, '#ffe83a'], [-1, -2.2, 5, 2.2, '#8a5aff'], [1.8, -1.8, 2.6, 1.3, '#ff3aa8']]) {
        const x = dx, z = 24.5 + dz;
        drum(x, 0, z, h, r * .36, cream, 'soft'); drum(x, h, z, h + .7, r, tone(c, .7), 'cloth'); drum(x, h + .7, z, h + 1.3, r * .66, tone(c, .85), 'cloth');
        for (let k = 0; k < 6; k++) art.glow(x + Math.sin(k + r) * r * .8, h - .06, z + Math.cos(k + r) * r * .8, .22, .1, .22, '#ffffff', 0, k);
      }
      art.sparkle(0, 7, 24.5, 4, ['#ffb0e8', '#8affea'], 4, .6);
    }
    for (const [i, [x, y, z]] of clumps.entries()) { const c = beat[i % 4]; shroom(x, y, z, 2.2, 1.15, tone(c, .75), false); shroom(x + .8, y, z + .7, 1.1, .7, c, false); shroom(x - .8, y, z - .5, .7, .55, c, false); for (let k = 0; k < 5; k++) art.glow(x + Math.sin(k * 1.9) * 1.3, y + 2.55, z + Math.cos(k * 1.9) * 1.3, .2, .14, .2, '#ffffff'); }
    const calm = clearOf([[16, 24, 9], [2, 2, 8], [-24, -34, 4.4], [33, 8, 3.8], [-32, 20, 4], [8, -27, 3.6], [22, 9, 3.2], [-1.4, -.4, 3], [34, 0, 7], [2, 14, 5], [28, 11, 4]], 3);
    scatter(art, 3, 520, [-38, -38, 38, 39], -.5, 4.5, calm, (x, z, y, i) => {
      const c = beat[i % 4], h = .14 + hash(i, 5) * .34;
      art.box(x, y + h / 2, z, .08, h, .08, cream); art.glow(x, y + h + .05, z, h * .85, .12, h * .85, c, 0, i);
      if (i % 3 === 0) { art.box(x + .3, y + h * .3, z + .2, .06, h * .6, .06, cream); art.glow(x + .3, y + h * .65, z + .2, h * .5, .1, h * .5, c); }
    });
    // the wall of the cavern: shelf fungi, glowing veins, and caps growing on the crags
    for (let i = 0; i < 90; i++) {
      const side = i % 4, u = -40 + hash(i, 31) * 80, d = 38.2 + hash(i, 32) * 1.4;
      const x = side === 0 ? u : side === 1 ? u : side === 2 ? -d : d, z = side === 0 ? -d : side === 1 ? d : u;
      const y = 2 + hash(i, 33) * 13, c = beat[i % 4];
      if (side === 3 && Math.abs(z) < 12 && y < 9) continue;
      if (i % 3 === 0) { K.box(x, y, z, 2.6, .5, 2.6, tone(c, .5), 'cloth', i); K.glow(x, y - .32, z, 1.8, .14, 1.8, tone(c, .9), i); }
      else K.glow(x, y, z, .22, 1 + hash(i, 34) * 2.4, .22, tone(c, .8), i);
    }
    for (let i = 0; i < 34; i++) {
      const t = i / 34 * TAU + .1, x = Math.max(-42, Math.min(42, Math.sin(t) * 56)), z = Math.max(-42, Math.min(42, Math.cos(t) * 56)), y = art.ground(x, z);
      if (!Number.isFinite(y) || y < 8) continue;
      shroom(x, y, z, 2 + hash(i, 41) * 5, 1.6 + hash(i, 42) * 2.4, tone(beat[i % 4], .62), false);
    }
    // glow ponds, fairy rings and fallen logs: things to find your way by across the glade
    for (const [x, z, r, c] of [[-24, -34, 3.4, '#3affea'], [33, 8, 2.8, '#ff3aa8'], [-32, 20, 3, '#8a5aff'], [8, -27, 2.6, '#ffe83a'], [22, 9, 2.2, '#3affea']]) {
      const y = art.ground(x, z);
      for (let k = 0; k < 4; k++) K.lit(x, y, z, r * (1.7 - k * .35), r * (1.7 - k * .35), tone(c, .28 + k * .13), k * PI / 8, .02 + k * .006);
      for (let k = 0; k < 14; k++) { const t = k / 14 * TAU; shroom(x + Math.sin(t) * (r + .7), art.ground(x + Math.sin(t) * (r + .7), z + Math.cos(t) * (r + .7)), z + Math.cos(t) * (r + .7), .3 + hash(k, x) * .35, .2 + hash(k, z) * .14, c, true); }
      art.sparkle(x, y + .3, z, r, [c, '#ffffff'], 3, .8);
    }
    for (const [x, z, c] of [[19, -6, '#ff3aa8'], [-22, 5, '#ffe83a'], [3, -21, '#8affea']]) {
      const y = art.ground(x, z);
      shroom(x, y, z, .5, .5, c, true);
      for (let k = 0; k < 11; k++) { const t = k / 11 * TAU, px = x + Math.sin(t) * 2.6, pz = z + Math.cos(t) * 2.6; shroom(px, art.ground(px, pz), pz, .35, .26, c, true); }
    }
    // the snail at the door, holding the bouncer rope
    {
      const x = 39.2, y = 4, z = 5.6;
      K.box(x, y + .35, z, .8, .7, 2.6, '#c8e86a', 'soft'); K.ball(x, y + 1.3, z + .5, .9, '#c84a9a', 'cloth'); K.ball(x, y + 1.3, z + .5, .45, '#ffb0e8');
      for (const e of [-.22, .22]) { art.box(x + e, y + 1.05, z - 1.2, .1, .8, .1, '#c8e86a'); art.glow(x + e, y + 1.5, z - 1.22, .2, .2, .2, '#ffffff'); }
    }
    // the gate ring of thumping caps at each end
    const ringGate = (x, y, z, yaw) => {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const halves = [0, 1].map(odd => art.group(x, y, z, (b, l) => {
        for (let i = odd; i <= 8; i += 2) {
          const t = -PI / 2 + i / 8 * PI, u = Math.sin(t) * 3.4, h = 2.2 + Math.cos(t) * 4.2, px = c * u, pz = -s * u;
          const col = [hue.b, hue.dj, hue.c, hue.door][i % 4][0];
          b.box(px, h - .35, pz, .45, .7, .45, cream); b.box(px, h + .12, pz, 1.15, .42, 1.15, col, 'cloth'); b.box(px, h + .12, pz, 1.1, .4, 1.1, col, 'cloth', 0, PI / 4); l.box(px, h + .36, pz, .62, .16, .62, beat[i % 4]);
        }
      }));
      for (const e of [-3.4, 3.4]) K.drum(x + c * e, y, z - s * e, y + 2.2, .36, cream);
      art.anim((dt, t) => halves.forEach((g, i) => { g.position.y = y + Math.max(0, Math.sin(t * TAU + i * PI)) * .25; }));
    };
    ringGate(39, 4, 0, -PI / 2); ringGate(-33.6, 8, -31, PI / 2);
    for (const f of P.dress) f(art);
    // root bar: lanterns, a lit floor and the three silent dancers on the north wall
    for (let i = 0; i < 3; i++) { const x = -.6 + i * 2.2, c = ['#ff3aa8', '#3affea', '#ffe83a'][i]; K.paintRing(x, -5, -1.4, .72, c, 12, .18, .02, true); K.paintRing(x, -5, -1.4, .36, c, 8, .14, .026, true); }
    for (let i = -2; i <= 2; i++) for (let j = 0; j <= 2; j++) if ((i + j + 9) % 2) K.lit(2 + i * 1.7, -5, 2 + j * 1.7, 1.5, 1.5, tone(beat[(i + j + 8) % 4], .46), 0, .014);
    for (const [x, z, c] of [[-1.6, 3.6, '#ff3aa8'], [1.6, 1, '#3affea'], [4.4, 4.4, '#ffe83a'], [5, 0, '#8a5aff']]) { art.box(x, -.9, z, .06, .9, .06, '#c890a8'); art.glow(x, -1.55, z, .42, .5, .42, c, 0, .785, 0); }
    for (const [i, x] of [[0, -.6], [1, 1.6], [2, 3.8]]) {
      const z = -2.86, c = ['#ff3aa8', '#3affea', '#ffe83a'][i], g = (px, py, w, h, rz = 0) => art.glow(px, py, z, w, h, .05, c, 0, 0, rz);
      g(x, -1.9, .56, .56); g(x, -2.85, .3, 1.15); g(x - .24, -3.75, .2, .85, -.3); g(x + .24, -3.75, .2, .85, .3);
      g(x - .48, -2.5 - (i === 2 ? .45 : 0), .7, .2, i ? -.7 : .7); g(x + .48, -2.5 - (i === 0 ? .45 : 0), .7, .2, i === 1 ? .7 : -.7);
    }
    for (const [x, y, z, r] of Object.values(caps)) art.sparkle(x, y + 1, z, r, ['#ffb0e8', '#8affea'], .7, .4);
    for (const [x, z] of [[-13.6, -13]]) { for (let k = 0; k < 10; k++) art.glow(x + Math.sin(k * 2.4) * 1.4, .8 + k * 1.15, z + Math.cos(k * 2.4) * 1.4, .18, .18, .18, k % 2 ? '#d8ff7a' : '#8affea'); art.sparkle(x, 1, z, 2, ['#d8ff7a', '#8affea'], 14, 6); K.paintRing(x, 0, z, 1.9, '#d8ff7a', 18, .3, .06, true); }
  };
  return map;
})();

/* ================================================================================================
   17  The Red Gorge: a red canyon floor with a river slot, a mesa island, natural arches, wall ledges.
   ================================================================================================ */
const gorge = (() => {
  const P = plan();
  const sway = (amp, period, phase = 0) => ({ skin: 'plank', style: 'rope', sag: .3, sway: { amp, period, phase } });
  // the wreck under the arch
  P.room(0, 4, 22, 10, 9, { skin: 'wreck', walls: 'ns', roof: 'cave', h: 4, doors: [{ side: 'n', w: 2.6, h: 2.6, at: -2 }, { side: 's', w: 3, h: 2.8, at: 2 }] });
  // slung bridges: high from the rim trail to the lone stack, low across the river slot
  P.br('s0-s1', [-27.4, 12, 32.4], [-13.4, 12, 38], sway(.7, 7));
  P.br('low-1', [-17.4, 0, 3.2], [-6.4, 0, 2.6], sway(.35, 6, 1));
  P.br('low-2', [-16.4, 0, 14.6], [-5.6, 0, 12.4], sway(.4, 7, 3));
  // the three bridges to the gate winch, each barred
  P.br('C-T', [-1, 14, -14.6], [-1, 22, -30.4], { skin: 'plank', w: 3.2, sag: .1, style: 'rope' });
  P.br('E-T', [16.4, 18, -37], [7.6, 22, -37], { skin: 'plank', w: 3.2, sag: .08, style: 'rope' });
  P.br('W-T', [-14.8, 18, -37], [-3.6, 22, -37], { skin: 'plank', w: 3.2, sag: .08, style: 'rope' });
  // ways up that are not stairs
  P.add({ k: 'climb', a: [-6, -.75], b: [-.5, -.75], y0: 0, y1: 14, yaw: 0, style: 'rock' });          // the face of the mesa
  P.add({ k: 'climb', a: [-33, -29.75], b: [-28, -29.75], y0: 0, y1: 14, yaw: 0, style: 'vine' });    // up to the dock
  P.add({ k: 'lift', id: 'haul', x: 10.6, y: 0, z: -6, w: 3.2, d: 3.2, look: 'basket', speed: 4.5, mode: 'rider', pts: [[10.6, 14, -6]] });
  P.add({ k: 'vineswing', pivot: [19.4, 34, -1], a: [23.6, 4, .5], b: [16, 7, -2.6], dur: 1.4, style: 'rope' });     // to the nest
  // one way home
  P.zip('C-S', [-8.2, 14, -1.5], [-31, 12, 27], { shortcut: true });
  P.zip('T-K', [3.6, 22, -30.4], [23.6, 12, 31], { shortcut: true });

  // furniture on the shelves: raider tents, fish racks, totems, braziers and the wreck's cargo
  const tentP = (x, y, z, c) => P.prop(x, y, z, 2.8, 2.6, 3, (a, x, y, z) => {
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
  tentP(-37.8, 4, -6.4, '#e8d0a0'); tentP(-37.8, 4, 2, '#c8503a'); totemP(-38.4, 4, -9.8); rackP(-23.6, 4, -9);
  rackP(38.6, 4, 1); rackP(38.6, 4, 8.4); crate(25, 4, 15.4, 1.3); crate(23.6, 4, -2, 1.1); tentP(28, 4, 14.8, '#d8a860');
  totemP(-8.2, 14, -13.8); totemP(8.2, 14, -13.8); brazier(-8, 14, -2.2); brazier(8, 14, -2.2);
  totemP(-30, 4, -10); brazier(-28.4, 4, -10);
  totemP(-37, 14, -38.6); brazier(-25.6, 14, -31.6); crate(-36.4, 14, -31.6, 1.3);
  crate(32.6, 12, 37.4, 1.2);
  totemP(22.8, 18, -40); totemP(-20.4, 18, -40.2); brazier(-3, 22, -40); brazier(7, 22, -40);
  crate(-3.9, 4, 24.9, 1.4); crate(-4.1, 4, 23.3, 1); crate(3.9, 4, 19.4, 1.2, '#74492e');
  // boulders fallen on the canyon floor: things to walk round
  const rocks = [[23, -17, 4, 4.4], [-24, -17, 3, 2.6], [-20, 26, 3.4, 3.4], [18, -30, 2.6, 2.2], [30, -12, 2.4, 2.4], [-30, 17, 2.2, 1.8], [33, -30, 2, 1.6]];
  for (const [x, z, s, h] of rocks) P.prop(x, 0, z, s, h, s, (a, x, y, z) => { a.box(x, y + h * .4, z, s, h * .8, s, '#b85434', 'stone'); a.box(x - s * .1, y + h * .85, z + s * .08, s * .7, h * .32, s * .66, '#d88050', 'stone', 0, .4); a.box(x + s * .48, y + .3, z - s * .3, s * .34, .6, s * .4, '#a4422c', 'stone', 0, .7); });
  P.add({ k: 'block', x: -10, z: -41.5, y0: -6, y1: 17, w: 7, d: 2, hide: true });                  // the log gate fills the slot

  const sites = {
    a: site(-30, 4, -2, 14, 16), b: site(30, 4, 6, 14, 16), c: site(0, 14, -8, 16, 13), top: site(2, 22, -34, 7, 7),
    lm: site(0, 14, -12, 4, 2), hide: site(0, 4, 22, 7, 6), npc: site(-31, 12, 28, 2, 2), s0: site(-29, 12, 31.6, 1, 1), s1: site(-12.6, 12, 38, 1, 1)
  };
  const slot = [[-9, -46], [-10, -26], [-12.5, -8], [-11.5, 8], [-7, 22], [7, 32], [14, 46]];
  // three rocks where a ramp's side rose about knee high: a goblin stepping on there dropped down inside the stone for good
  for (const [x, z, w, d] of [[-36.6, 7.8, 1.8, 2], [15.8, -21.3, 1.8, 2], [-32.9, -9, 2, 1.6]]) P.add({ k: 'block', x, z, w, d, y0: 3.4, y1: 5.7, skin: 'cliff' });
  const ledge = (x, z, w, d, y) => [{ op: 'level', shape: { rect: [x, z, w, d] }, y }];       // the bands colour them by height
  const map = {
    id: 'river_gorge', name: 'The Red Gorge', line: 'The log gate is shut and the egg is getting chilly. Climb.', cast: 'titanwalk',
    arriveName: 'The hauling winch', homeHint: 'Walk through the winch frame', feel: 'open',
    theme: { sky: ['#2560b0', '#ffc88a'], fog: [52, 160], sun: '#ffe6b0', light: [.98, .82, .68], air: ['#ffe0b0', '#ffffff'], abyss: { type: 'water', colors: ['#155866', '#22808c', '#b0f0e4'] } },
    floorY: -16,
    palette: { top: '#dc9866', side: '#b0502e', under: '#72291e', trim: '#ffe2a8', pattern: 'stone' },
    skins: {
      sand: { top: '#ecc486', side: '#a8482c', under: '#6c261c', trim: '#ffe2a8', pattern: 'sand' },
      cliff: { top: '#9a5a3a', side: '#a8482c', under: '#6c261c', trim: '#e8a878', pattern: 'stone' },
      mid: { top: '#d28c5c', side: '#c8663e', under: '#8c3424', trim: '#ffd8a0', pattern: 'stone' },
      cream: { top: '#f0c48c', side: '#dc905c', under: '#963c28', trim: '#fff0c4', pattern: 'stone' },
      red: { top: '#c4643c', side: '#983820', under: '#6c261c', trim: '#f0b080', pattern: 'stone' },
      green: { top: '#8a9a48', side: '#a8482c', under: '#6c261c', trim: '#c8d870', pattern: 'leaf' },
      ledge: { top: '#eab47c', side: '#b85434', under: '#7c3024', trim: '#ffe2a8', pattern: 'sand' },
      high: { top: '#f0c088', side: '#cc6c42', under: '#963c28', trim: '#fff0c4', pattern: 'stone' },
      trail: { top: '#c8885a', side: '#a4462c', under: '#6c261c', trim: '#f8d498', pattern: 'sand' },
      wharf: { top: '#a87850', side: '#74492e', under: '#4c2e20', trim: '#e8c890', pattern: 'wood' },
      plank: { top: '#c89460', side: '#8a5a38', under: '#5c3822', trim: '#f0d8a0', pattern: 'wood' },
      wreck: { top: '#7a5a40', side: '#5a3a2a', under: '#3a241a', trim: '#c8a878', pattern: 'wood', wall: '#8a5a3a' }
    },
    land: {
      cell: 1, box: [-45, -45, 45, 45], base: -10, y: 0, seed: 29, skin: 'sand', rock: 'cliff',
      bands: [{ above: 3, skin: 'mid' }, { above: 8, skin: 'cream' }, { above: 12.5, skin: 'red' }, { above: 18, skin: 'mid' }, { above: 24.5, skin: 'green' }],
      ops: [
        // the canyon walls
        { op: 'raise', shape: { line: [[-46, 46], [-46, -46], [46, -46], [46, 46], [-46, 46]], w: 13, rough: .9 }, y: 19 },
        { op: 'raise', shape: { line: [[-46, -47], [46, -47]], w: 15, rough: .7 }, y: 28 },
        { op: 'paint', shape: { line: [[-46, 46], [-46, -46], [46, -46], [46, 46], [-46, 46]], w: 15, rough: .9 }, walk: false },
        { op: 'bumps', shape: { rect: [0, 0, 74, 74] }, amp: .12, freq: .17 },
        // the river slot
        { op: 'gorge', pts: slot, w: 6.4, y: -4, rough: 0 },
        { op: 'paint', shape: { line: slot, w: 6.4 }, walk: false },                     // under water: you swim it
        // cracks along the walls that a goblin could jump into and never leave, and the river's way off the map
        // (ahead of the trails, which cut their own way through)
        ...[[-38, -29.5, 2, 1, 4], [27, -36.5, 6, 7, 14], [-23, -39.5, 2, 1, 17], [39.5, -20.5, 1, 1, 19], [11, 45, 18, 2, 6]].map(([x, z, w, d, y]) => ({ op: 'raise', shape: { rect: [x, z, w, d] }, y })),
        // shelves, rims and docks
        ...ledge(-32, -2, 17, 18, 4), ...ledge(31.5, 6, 17, 22, 4),
        // fill the slots behind the two trails so nothing can be dropped into and left there
        ...ledge(-40, 16, 10, 20, 4), ...ledge(40, 27, 11, 28, 4),
        { op: 'trail', w: 4.6, skin: 'trail', pts: [[-18, 0, 13], [-21, 2, 9.5], [-25, 4, 6]] },
        { op: 'trail', w: 4.6, skin: 'trail', pts: [[12, 0, 15.2], [22, 4, 10]] },
        ...ledge(-32.75, 32.5, 15.5, 15, 12),
        { op: 'trail', w: 4.4, skin: 'trail', pts: [[-36.5, 12, 26], [-38, 8, 16.5], [-34, 4, 7]] },
        ...ledge(-11, 38, 6, 6, 12),
        ...ledge(28, 34, 13, 10, 12),
        { op: 'trail', w: 4.4, skin: 'trail', pts: [[31, 12, 30], [37.5, 8, 22], [35, 4, 13]] },
        // the great natural arch from the lone stack to the hawk perch: walk over it or under it
        { op: 'roof', shape: { line: [[-9.5, 38], [3, 34.6], [15, 33.6], [23, 34]], w: 4.8 }, y: 10.2, thick: 1.8, skin: 'high' },
        // the lesser arch over the wreck
        { op: 'level', shape: { at: [-7, 15.6], r: 1.9 }, y: 12.6 }, { op: 'level', shape: { at: [-6.8, 29], r: 2.2 }, y: 12.6 },
        { op: 'roof', shape: { line: [[-7, 15.6], [-1, 22], [-6.8, 29]], w: 3.6 }, y: 10.8, thick: 1.8, skin: 'cliff' },
        { op: 'paint', shape: { line: [[-7, 15.6], [-1, 22], [-6.8, 29]], w: 6 }, y: 12.6, walk: false },
        // a lone pinnacle on the canyon floor
        { op: 'mount', at: [4.5, 2], r: 3.6, y: 10, r1: 1.4, crag: .5, rough: .3 },    // you may land on its tip (a bare one wedged goblins)
        // the wreck stands on a shelf of its own
        ...ledge(0, 22, 11, 10, 4),
        { op: 'trail', w: 4.2, skin: 'trail', pts: [[1, 0, 7.5], [1.6, 2, 12], [1.2, 4, 17.5]] },
        // the mesa, and the rib of rock that winds up its north side
        ...ledge(0, -8, 18, 14, 14),
        { op: 'trail', w: 4.4, skin: 'trail', pts: [[18, 0, -12], [17, 4.5, -22], [6, 9, -24], [-6.8, 12, -22], [-6.8, 14, -15.5]] },
        // the rock the nest sits on
        ...ledge(14.5, -3, 4, 4.6, 7),
        // the dock (the way home) and the two high ledges beside the winch
        ...ledge(-34.75, -35.5, 20.5, 11, 14), { op: 'paint', shape: { rect: [-31, -35, 13, 10] }, skin: 'wharf' },
        ...ledge(-40.5, -19, 9.5, 20, 4),
        { op: 'trail', w: 4.4, skin: 'trail', pts: [[-30, 4, -9], [-38, 8.5, -17], [-35, 14, -30.5]] },
        ...ledge(-18, -37, 7, 8, 18),
        { op: 'trail', w: 4.4, skin: 'trail', pts: [[-28, 14, -37], [-20, 18, -37]] },
        ...ledge(20, -37, 8, 8, 18),
        ...ledge(37, -32, 14, 16, 14),
        { op: 'trail', w: 4.4, skin: 'trail', pts: [[38, 4, -3.5], [38.5, 9, -14], [36, 14, -26], [27.5, 18, -35], [22, 18, -37]] },
        ...ledge(2, -35.5, 12, 11, 22),
        // nooks: a cave behind the winch, one in the west wall, one under the hawk
        { op: 'cave', pts: [[2, 22, -40], [3, 22, -44]], w: 4.2, h: 4 },
        { op: 'cave', pts: [[-36, 0, 17], [-41.5, 0, 19]], w: 4.6, h: 5.4 },     // (tall: the risen river floats you in them)
        { op: 'cave', shape: { at: [-41, 19], r: 3.4 }, y: 0, h: 5.4 },
        { op: 'cave', pts: [[24, 0, 29], [27, 0, 37]], w: 4.4, h: 5.4 }
      ]
    },
    pieces: P.pieces,
    start: [-34, 12, 30], exit: [-30, 14, -34],
    flags: ['gate'],
    switches: [{ flag: 'gate', k: 'crank', at: [5.8, 22, -39.6], mode: 'once' }],
    volumes: [{ k: 'water', id: 'river', x: 0, z: 0, w: 84, d: 90, bed: -4.4, levels: [-.8, 3.1], level: { flag: 'gate' }, kind: 'water', deep: 'swim' }],
    checkpoints: [[-34, 12, 30], [-30, 4, -2], [30, 4, 6], [0, 14, -8], [2, 22, -34], [-30, 14, -34], [26, 12, 34], [0, 4, 22]],
    sites, graph: 'a+b > c > top',
    gates: [{ id: 'g1', x: -1, y: 18, z: -22.6, w: 3.2, yaw: PI, needs: ['a', 'b'] }, { id: 'g2', x: 12, y: 20, z: -37, w: 3.2, yaw: -PI / 2, needs: ['a', 'b'] }, { id: 'g3', x: -9.2, y: 20, z: -37, w: 3.2, yaw: PI / 2, needs: ['a', 'b'] }],
    zones: [{ x: -34, y: 12, z: 30, r: 4.5, yaw: -PI / 4, pitch: .46, dist: 9.6 }, { x: 0, y: 14, z: -8, r: 6, yaw: 0, pitch: .55, dist: 9.6 }, { x: -20, y: 0, z: 0, r: 5, yaw: null, pitch: .55, dist: 9 }],
    secrets: [[3, 22, -43], [15, 7, -3.4], [-41, 0, 19]],
    chests: [[2, 22, -43.6], [14.4, 7, -4.4], [-41.6, 0, 20], [29.6, 12, 37]],
    nooks: [[3, 22, -43], [15, 7, -3.4], [-41, 0, 19], [27, 0, 36.4], [29.6, 12, 37], [-37, 14, -36], [38, 14, -30]],
    props: ['log raft', 'drying rack', 'net float', 'rope coil', 'raider fish-bone totem', 'timber log gate'],
    mechanic: { id: 'swaying_bridges', family: 'sway' },
    find: { id: 'echo_point', name: 'The Echo Arch', at: [2.6, 4, 22], r: 2, v: 'CALL', p: { emote: 'wave' } }
  };
  finish(map, [-38, 12, 30, PI / 2], [-34.6, 14, -34, PI / 2]);
  map.art = art => {
    const K = painter(map, art);
    // the raiders' things on the shelves
    for (const f of P.dress) f(art);
    // THE LANDMARK: the red timber log gate across the river slot, with the giant winch above it
    const logC = ['#a8301c', '#bc3c22', '#94261a'];
    for (let i = 0; i < 4; i++) {
      const x = -12.7 + i * 1.8, top = 19 + Math.sin(i * 1.7) * 1.2;
      for (const a of [0, PI / 4]) art.box(x, (top - 5) / 2, -41.5, 1.6, top + 5, 1.6, logC[i % 3], 'bark', 0, a);
      art.box(x, top + .2, -41.5, 1.2, .4, 1.2, '#e8b878', 'wood', 0, PI / 4); art.box(x, top + .9, -41.5, .8, 1.2, .8, logC[(i + 1) % 3], 'bark', 0, PI / 4);
    }
    for (const y of [1, 8, 15]) { art.box(-10, y, -40.4, 7.4, .8, .5, '#3c2e30', 'metal'); for (let x = -13; x <= -7; x += 1.5) art.box(x, y, -40.1, .3, .3, .2, '#c8a85a', 'metal'); }
    for (let i = 0; i < 4; i++) art.glow(-12.2 + i * 1.6, 7, -40.55, .24, 15 - (i % 3) * 3, .12, i % 2 ? '#b0f0e4' : '#e8fffa');
    art.sparkle(-10, .4, -39, 3, ['#e8fffa', '#b0f0e4'], 16, 1.6);
    for (const [x, z] of [[-15, -43], [-5, -43]]) { art.box(x, 20, z, .9, 16, .9, '#8a2a1a', 'wood'); art.box(x, 28.6, z, 1.6, 1.2, 1.6, '#c8a85a', 'roof', 0, PI / 4); }
    art.box(-10, 26.4, -43, 11, .7, .7, '#a83c24', 'wood');
    const wheel = art.group(-10, 24, -42.2, (b) => {
      for (let i = 0; i < 20; i++) { const t = i / 20 * TAU; b.box(Math.cos(t) * 3.6, Math.sin(t) * 3.6, 0, 1.18, .7, .9, i % 2 ? '#8a2a1a' : '#a83c24', 'wood', 0, 0, t + PI / 2); }
      for (let i = 0; i < 4; i++) b.box(0, 0, i * .02, 7.1, .4, .4, '#c8905a', 'wood', 0, 0, i * PI / 4);
      for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; b.box(Math.cos(t) * 4.5, Math.sin(t) * 4.5, 0, .3, 1.2, .3, '#e8c890', 'wood', 0, 0, t - PI / 2); }
      b.box(0, 0, .25, 1.3, 1.3, 1, '#c8a85a', 'metal', 0, 0, .785);
    });
    art.anim((dt, t) => { wheel.rotation.z = Math.sin(t * .4) * .06; });
    K.beam([-7, 24, -42.2], [5.8, 23.4, -39.6], .22, '#d8b070', 'cloth');
    // the wreck: ribs and a broken prow round the room, on its shelf
    for (const z of [18.2, 20.4, 22.8, 25.4]) for (const e of [-1, 1]) { K.box(e * 5.4, 5.4, z, .34, 3.4, .34, '#6a4028', 'bark', 0, 0, -e * .25); K.box(e * 5.1, 4.1, z, .9, .3, .3, '#6a4028', 'bark'); }
    K.box(-6.4, 5, 26.6, 1, .8, 3.4, '#8a5a38', 'wood', .7, .3);
    // trodden paint: a fire ring, drying mats, the fish-bone mark on the mesa
    K.paintRing(-30, 4, -2, 2.1, '#5a3424', 18, .5, .016); K.decal(-30, 4, -2, 1.6, 1.6, '#3c2218', .4, .02); K.decal(-30, 4, -2, 2.6, .3, '#8a5a38', .8, .05); K.decal(-30, 4, -2, 2.6, .3, '#6a4028', -.6, .056);
    for (const [dx, dz, ry] of [[-3.6, -4.2, .2], [3.8, 3.4, -.3], [-3.2, 4.8, .1]]) { K.decal(30 + dx, 4, 6 + dz, 2.4, 3, '#c8a060', ry, .02, 'cloth'); for (let i = -1; i <= 1; i++) K.decal(30 + dx, 4, 6 + dz + i * .8, 1.8, .24, '#8ac0c8', ry, .03, 'scale'); }
    K.decal(0, 14, -8, .5, 8, '#a8301c', 0, .02); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) K.decal(e * (1.5 - i * .2), 14, -10.6 + i * 1.6, 2.8 - i * .4, .42, '#a8301c', e * .5, .024); K.paintRing(0, 14, -12.4, 1.1, '#a8301c', 12, .42, .02);
    // the big net spread over the east shelf to be mended, floats along its hem
    for (let i = 0; i <= 8; i++) { K.decal(30 - 4.8 + i * 1.2, 4, 7, .09, 8.4, '#f0d8a0', 0, .04); K.decal(30, 4, 7 - 4.2 + i * 1.05, 9.6, .09, '#f0d8a0', 0, .046); }
    for (let i = 0; i <= 8; i++) { K.decal(30 - 4.8 + i * 1.2, 4, 2.6, .5, .5, i % 2 ? '#3aa89a' : '#e8e0c8', PI / 4, .1); K.decal(30 - 4.8 + i * 1.2, 4, 11.4, .5, .5, i % 2 ? '#e8e0c8' : '#c8303a', PI / 4, .1); }
    const coil = (x, y, z) => { for (let i = 0; i < 3; i++) K.paintRing(x, y, z, .55 - i * .12, i % 2 ? '#d8b070' : '#b88c54', 12, .14, .06 + i * .05); };
    coil(-36.2, 12, 26.4); coil(-35.6, 14, -30.2); coil(35.4, 4, -1.4); coil(5.4, 22, -30.4); coil(-35.4, 4, -9);
    // log rafts hauled up on the river bank, waiting for the gate to lift
    for (const [x, z, r] of [[-4.6, 17.6, .5], [-18.6, -22, -.2], [-3.4, 33, 1.2]]) {
      const c = Math.cos(r), n = Math.sin(r), at = (a, d) => [x + c * a + n * d, z - n * a + c * d], y = art.ground(x, z);
      for (let i = 0; i < 4; i++) { const [px, pz] = at((i - 1.5) * .62, 0); art.box(px, y + .26 + (i % 2) * .06, pz, .56, .5, 3.4, i % 2 ? '#8a5a38' : '#a06a40', 'bark', 0, r); }
      for (const d of [-1.2, 1.2]) { const [bx, bz] = at(0, d); art.box(bx, y + .54, bz, 2.7, .12, .2, '#d8b070', 'cloth', 0, r); }
    }
    // the hawk and its dead tree on the perch
    K.box(33.6, 15.5, 38.4, .7, 7, .7, '#6a4a32', 'bark'); K.box(32.4, 18.4, 38.4, 2.8, .3, .3, '#6a4a32', 'bark', 0, 0, .35); K.box(34.4, 19.2, 38.4, 2, .26, .26, '#6a4a32', 'bark', 0, 0, -.6);
    { const hawk = art.group(33.6, 19.7, 38.4, b => { b.box(0, 0, 0, .7, .9, 1, '#7a4a28', 'fur'); b.box(0, .65, .3, .55, .55, .55, '#f0e8d8', 'fur'); b.box(0, .6, .68, .18, .2, .34, '#e8b82a', 'metal'); for (const e of [-1, 1]) b.box(e * .55, .05, -.15, .5, .14, 1.1, '#5a3420', 'fur', 0, 0, e * .5); }); art.anim((dt, t) => { hawk.rotation.y = Math.sin(t * .5) * 1.4; }); }
    // red pennants strung across the gorge
    for (const [p, q] of [[[-39, 21, 22], [-12, 20, 43]], [[-39, 27, -36], [-16, 29, -40]], [[14, 29, -40], [39, 27, -30]]]) K.string(p, q, 16, 1.6, (x, y, z, i) => { art.box(x, y, z, .14, .14, 1.4, '#e8c890', 'cloth', 0, PI / 4); art.box(x, y - .55, z, .7, .9, .08, ['#c8303a', '#ffd23a', '#3aa89a'][i % 3], 'cloth'); });
    // scrub, cactus and pale stones over the canyon floor and ledges
    const keep = clearOf([[-30, -2, 7], [30, 6, 7], [0, -8, 6], [2, -34, 6], [-34, 30, 4]], 3);
    scatter(art, 7, 420, [-39, -39, 39, 39], -.5, 22.5, keep, (x, z, y, i) => {
      const k = hash(i, 11);
      if (k < .45) { for (let j = 0; j < 4; j++) art.box(x + Math.sin(j * 2.2) * .18, y + .16 + (j % 2) * .08, z + Math.cos(j * 2.2) * .18, .07, .36 + (j % 3) * .1, .07, j % 2 ? '#8a9a48' : '#b0a850', 'leaf', 0, j, Math.sin(j) * .3); }
      else if (k < .55 && y < 1) { art.box(x, y + .7, z, .34, 1.4, .34, '#4a7a48', 'leaf'); art.box(x + .34, y + .8, z, .4, .2, .24, '#4a7a48', 'leaf'); art.box(x + .48, y + 1.05, z, .2, .5, .2, '#5a8a50', 'leaf'); art.box(x, y + 1.46, z, .2, .14, .2, '#e8508a'); }
      else art.box(x, y + .06, z, .22 + k * .3, .12, .2 + hash(i, 12) * .3, k > .8 ? '#f4c890' : '#a4523a', 'stone', 0, k * 7);
    });
    // trees and tufts along the canyon rim
    for (let i = 0; i < 60; i++) {
      const side = i % 4, u = -42 + hash(i, 51) * 84, d = 41 + hash(i, 52) * 3, x = side === 0 ? u : side === 1 ? u : side === 2 ? -d : d, z = side === 0 ? -d : side === 1 ? d : u, y = art.ground(x, z);
      if (!Number.isFinite(y) || y < 15 || Math.abs(x + 10) < 6) continue;
      const h = 1 + hash(i, 53) * 2.2;
      art.box(x, y + h / 2, z, .35, h, .35, '#5a3a22', 'bark'); art.box(x, y + h + .4, z, 2.2, .9, 2.2, '#4a7a38', 'leaf', 0, i); art.box(x, y + h + 1.1, z, 1.3, .7, 1.3, '#5a9444', 'leaf', 0, i + .7);
    }
    for (const [x, y, z] of [[-30, 5, -2], [30, 5, 6], [0, 15, -8]]) art.sparkle(x, y, z, 7, ['#ffe0b0'], .8, .3);
  };
  return map;
})();

/* ================================================================================================
   27  The Moth Mint: a vault cavern deep in the rock. Chambers hewn round a great dome, a sea of coin
       below, and two brass rings turning round the counting engine.
   ================================================================================================ */
const mint = (() => {
  const P = plan(), OZ = -16;                          // the middle of the iris
  // the two turning rings (a ring is an arc with a gap; its dial swings the gap round)
  P.add({ k: 'helix', id: 'ringo', x: 0, z: OZ, r: 16.5, w: 4.6, y0: 8, y1: 8, a0: 1.25 * PI, sweep: 1.55 * PI, flat: .25, skin: 'ring', hold: 'none', when: { flag: 'ringo', yaw: PI / 2, secs: 3 } });
  P.add({ k: 'helix', id: 'ringi', x: 0, z: OZ, r: 11.5, w: 4.6, y0: 2.35, y1: 2.35, a0: .75 * PI, sweep: 1.55 * PI, flat: .25, skin: 'ring', hold: 'none', when: { flag: 'ringi', yaw: PI, secs: 3 } });
  P.add({ k: 'column', x: 0, z: OZ, y0: -9.5, y1: 13, r: 6, hide: true });                       // the counting engine itself
  // gangways from the chambers out to the rings
  P.br('B-ringo', [-21.2, 7, -10.1], [-17.9, 8, -12.6], { skin: 'coin', w: 3, sag: 0 });
  P.br('E-ringo', [23, 8, -13], [16.6, 8, -14.6], { skin: 'coin', w: 3, sag: 0 });
  P.br('B-ringi', [-27, 2.35, -18.6], [-11.4, 2.35, -17.4], { skin: 'plank', w: 3, sag: 0 });
  P.br('H-ringi', [-22.6, 0, -29.2], [-9.4, 2.35, -23.2], { skin: 'plank', w: 3, sag: 0 });
  // what the rings reveal
  P.deck(0, 8, -36.9, 5, 4, { skin: 'coin', hold: 'none', open: true });       // north: reached when the outer ring's gap moves west
  P.deck(14.8, 2.35, OZ, 3, 4, { skin: 'coin', hold: 'none', open: true });    // east: reached when the inner ring swings round
  // the coin-bucket lift from the gear floor up to the gallery over the chute
  P.add({ k: 'lift', id: 'bucket', x: 29, y: 8, z: 7.4, w: 3.4, d: 3.6, look: 'basket', color: '#d8a838', speed: 3.6, mode: 'rider', pts: [[29, 18, 7.4]] });
  // chains to the odd corners
  P.add({ k: 'climb', a: [-32, -37.4], b: [-28, -37.4], y0: 0, y1: 5, yaw: 0, style: 'web' });     // the forger's loft
  P.add({ k: 'climb', a: [35.9, -4.3], b: [35.9, .2], y0: 8, y1: 12.5, yaw: -PI / 2, style: 'rock' });    // the counter's perch
  // one-way doors home
  P.add({ k: 'door', a: [15.5, 14, -42], ayaw: 0, b: [-36.5, 6, 6.5], byaw: PI / 2, color: '#ffd66a', oneWay: true, shortcut: true });
  P.add({ k: 'door', a: [7.8, -4, 4.4], ayaw: -PI / 2, b: [30.4, 18, 33.2], byaw: PI, color: '#c8a8ff', oneWay: true, shortcut: true });

  // the great gear hoard on the gear floor: walk round it
  P.prop(27, 8, -6.5, 4.8, 2.6, 4.8, (a, x, y, z) => { for (let k = 0; k < 3; k++) { const r = 2.2 - k * .5; for (const q of [0, PI / 4]) a.box(x, y + .35 + k * .8 + q * .004, z, r * 1.75, .6, r * 1.75, k % 2 ? '#b08a28' : '#d8a838', 'metal', 0, q); for (let i = 0; i < 10; i++) a.box(x + Math.sin(i / 10 * TAU + k) * r, y + .35 + k * .8, z + Math.cos(i / 10 * TAU + k) * r, .4, .54, .4, '#d8a838', 'metal', 0, i / 10 * TAU + k); } a.box(x, y + 2.7, z, .7, .3, .7, '#ffd66a', 'metal', 0, PI / 4); });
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
  // the counting house
  stackP(-11, 12, 22, 9); stackP(10.8, 12, 22, 13); stackP(-11, 12, 39, 6); scales(0, 12, 39.2); stackP(10.8, 12, 39, 11); jarsP(5, 12, 39.2, true);
  // the stamping floor and its press
  jarsP(-37.8, 6, -5); jarsP(-37.8, 6, 1);
  P.prop(-37.6, 6, -2, 1.2, 2.6, 1.8, (a, x, y, z) => { stacked([.9, 1.2, 1.8, '#5a5a6a', 'metal'])(a, x, y, z); for (const e of [-.7, .7]) a.box(x, y + 1.6, z + e, .2, 1.4, .2, '#8a661c', 'metal'); a.box(x, y + 2.4, z, .9, .34, 1.8, '#d8a838', 'metal'); a.box(x, y + 1.7, z, .7, .9, .7, '#7a7a8a', 'metal'); a.glow(x, y + .96, z, .7, .06, .7, '#ffb347'); });
  stackP(-24.5, 6, -7.4, 8); stackP(-36, 6, 9.4, 12); stackP(-23.8, 6, 8.2, 14, .9);
  // the gear floor, the vault, the den and the jar plinth
  stackP(38.6, 8, -11.6, 10); jarsP(39.2, 8, -6, false); stackP(24, 8, -11.6, 6);
  stackP(-7.6, -4, 3.6, 8); stackP(7.8, -4, 3, 11); jarsP(0, -4, -8.6, true);
  P.prop(-33.4, 0, -33, 1.4, 3, 1.4, (a, x, y, z) => { stacked([1.4, 1.4, 1.4, '#5a5a6a', 'metal'], [.5, 1, 1, '#7a7a8a', 'metal'], [1, .3, .3, '#8a661c', 'metal'])(a, x, y, z); a.box(x, y + 2.9, z, 1.3, .16, .16, '#8a661c', 'metal'); });
  P.prop(-33.8, 0, -30.6, 1.4, 1.2, 1.4, both(stacked([1, 1.3, 1.3, '#3a3440', 'metal']), (a, x, y, z) => { a.box(x, y + 1.05, z, 1.4, .1, 1.4, '#6a6070', 'metal'); a.glow(x, y + 1.12, z, .8, .06, .8, '#ffb347', 0, PI / 4); }));
  stackP(-26, 0, -35.8, 6, .45); stackP(-27.2, 0, -36, 3, .35);
  stackP(14.8, 14, -33.6, 9); jarsP(22, 14, -42.4, true); stackP(39.6, 14, -26.6, 7);

  const sites = {
    a: site(0, 12, 28, 16, 12), b: site(-30, 6, 0, 12, 16), c: site(0, -4, 2, 14, 12), top: site(20, 14, -38, 8, 8),
    lm: site(0, -4, -6, 4, 2), hide: site(-30, 0, -32, 6, 6), npc: site(28.5, 18, 28, 2, 2), s0: site(-31.4, 2.35, -18.4, 1, 1), s1: site(-11.6, 2.35, -17.4, 1, 1)
  };
  const dome = [[-23, -29], [-13, -40.6], [12, -40.6], [24, -30], [28, -12], [27, 15], [18, 23.6], [-17, 23.6], [-26, 14], [-28, -12]];
  const tunnel = (pts, w, h = 5.4) => ({ op: 'cave', pts, w, h, rough: .35, under: 'flat' });
  const chamber = (x, z, w, d, y, h, skin) => ({ op: 'cave', shape: { rect: [x, z, w, d] }, y, h, skin, under: 'flat' });
  const map = {
    id: 'shadow_mint', name: 'The Moth Mint', line: 'Where every shadow is counted, stamped and jarred.', cast: 'eyes',
    arriveName: 'The brass iris', homeHint: 'Walk through the coin iris', feel: 'enclosed',
    theme: { sky: ['#03060e', '#1e4a48'], fog: [46, 135], sun: '#d8fff0', light: [.78, .94, .92], air: ['#bfe8ff', '#ffe86a'], abyss: { type: 'dark', colors: ['#040a0e', '#0e2a2c', '#ffd66a'] } },
    floorY: -18, lantern: [4.5, 9],
    palette: { top: '#3c6a62', side: '#2c4a48', under: '#183030', trim: '#e0b44a', pattern: 'stone' },
    skins: {
      rock: { top: '#284442', side: '#2e4e4a', under: '#1a3436', trim: '#4a7a72', pattern: 'stone' },
      hewn: { top: '#4a706a', side: '#35585a', under: '#1c3434', trim: '#e0b44a', pattern: 'brick' },
      felt: { top: '#2e8a6a', side: '#35585a', under: '#1c2430', trim: '#e8bc50', pattern: 'cloth' },
      vault: { top: '#6a7884', side: '#3c4a56', under: '#1a2028', trim: '#ffd66a', pattern: 'metal' },
      brick: { top: '#7a5a58', side: '#35585a', under: '#2a1a18', trim: '#e0b44a', pattern: 'brick' },
      den: { top: '#5a5270', side: '#332e44', under: '#1c1828', trim: '#a890d8', pattern: 'brick', wall: '#453c5c' },
      ring: { top: '#a08a3c', side: '#54441e', under: '#2c2410', trim: '#ffe08a', pattern: 'metal' },
      coin: { top: '#b09648', side: '#5c4a20', under: '#2e2610', trim: '#ffe08a', pattern: 'metal' },
      plank: { top: '#6a4a3a', side: '#4a3028', under: '#2a1a18', trim: '#e0b44a', pattern: 'wood' }
    },
    land: {
      cell: 1.5, box: [-45, -45, 45, 45], base: -10, y: 26, seed: 41, skin: 'hewn', rock: 'rock',
      bands: [{ above: 16.5, skin: 'brick' }],
      ops: [
        { op: 'paint', shape: { rect: [0, 0, 90, 90] }, walk: false },
        // the great dome and the pit under it
        { op: 'cave', shape: { poly: dome }, y: -9, h: 26, dome: 4, under: 'flat' },
        // chambers hewn round it
        chamber(0, 29.5, 24, 21, 12, 7, 'felt'),              // a: the counting house
        // a balustrade: nobody hops from the counting house down onto the causeways
        { op: 'raise', shape: { line: [[-12.6, 25], [-12.6, 19.2], [12.6, 19.2], [12.6, 25]], w: 1.3 }, y: 14 },
        chamber(-30, 0, 18, 22, 6, 8, 'brick'),             // b: the stamping floor
        chamber(31, -4, 18, 20, 8, 8, 'hewn'),              // E: the gear floor
        chamber(31.5, 30, 14, 11, 18, 6, 'felt'),           // S: the coin slot
        chamber(-30, -32, 11, 11, 0, 7, 'den'),             // H: the counterfeit den
        chamber(20, -38, 14, 11, 14, 6, 'felt'),            // T: the first jar plinth
        chamber(36, -30, 10, 10, 14, 6, 'felt'),            // X: the brass iris
        // the vault floor: an island in the sea of coin
        { op: 'raise', shape: { at: [0, 0], r: 10.6 }, y: -4 },
        { op: 'paint', shape: { at: [0, 0], r: 10.6 }, y: -4, skin: 'vault' },
        // two causeways down to it
        { op: 'ridge', w: 4.2, pts: [[-25.6, 6, -7], [-22.6, 7, -9.4], [-21.2, 7, -10.1]] },        // the sill of the west gangway
        { op: 'ridge', w: 5.6, pts: [[-23, 6, 5], [-20, 6, 9], [-15.8, 2.4, 15], [-12.4, 1.8, 16.2], [-5.6, -1.4, 14.6], [-3.6, -2.8, 12.2], [-4.6, -4, 9.2]] },
        { op: 'ridge', w: 5.6, pts: [[24, 8, 4], [23, 8, 9], [18.2, 4, 16.4], [14.8, 3.4, 17.8], [6, -.8, 16], [3.8, -2.6, 13], [4.6, -4, 9.6]] },
        { op: 'raise', shape: { rect: [-9.75, 9.75, 4.4, 4.4] }, y: 9 }, { op: 'paint', shape: { rect: [-9.75, 9.75, 4.4, 4.4] }, walk: false },
        // tunnels
        tunnel([[27, 18, 31], [18, 15, 37], [9, 12, 33]], 5.6),                 // coin slot to counting house
        tunnel([[-9, 12, 29], [-22, 9, 24], [-30, 6, 9]], 5.6),                 // counting house to stamping floor
        tunnel([[-33, 6, -9], [-35, 2.35, -19], [-31, 0, -28]], 5),             // down to the den
        tunnel([[-35, 2.35, -19], [-25.6, 2.35, -18.5]], 4.6, 4.6),             // the peephole onto the inner ring
        tunnel([[-26, 0, -30.4], [-22.4, 0, -29.2]], 4.4, 4.4),
        tunnel([[34, 18, 27], [39, 13, 16], [35, 8, 3]], 5.2),                  // the coin chute
        { op: 'paint', shape: { line: [[34, 24], [39, 16], [36, 8]], w: 4.4 }, surf: 'slide', skin: 'coin' },
        { op: 'cave', shape: { rect: [29, 7, 5.4, 5] }, y: 8, h: 15, under: 'flat' },     // the bucket shaft
        tunnel([[29, 18, 10], [26.6, 18, 18], [29, 18, 27]], 5.2),                                // the gallery
        tunnel([[36, 8, -12], [37, 14, -26]], 5.4),                             // gear floor up to the iris
        tunnel([[29, 8, -13], [26.5, 11, -23], [24, 14, -33]], 5.2),            // gear floor up to the jar (barred)
        tunnel([[33, 14, -33], [25, 14, -37.5]], 4.8, 4.6),                     // iris to the jar (barred)
        // odd corners
        chamber(-30, -39.6, 6, 4.4, 5, 4, 'den'),
        { op: 'raise', shape: { rect: [38, -2, 4, 5] }, y: 12.5 },
        // a buttress out of the pit beside g3: the tunnel has no west wall there, and a turning roll went round the doors
        { op: 'raise', shape: { rect: [20.5, -27.8, 4, 3.6] }, y: 16.8 }, { op: 'paint', shape: { rect: [20.5, -27.8, 4, 3.6] }, walk: false }
      ]
    },
    pieces: P.pieces,
    start: [31.5, 18, 30], exit: [36, 14, -30],
    flags: ['ringo', 'ringi'],
    switches: [{ flag: 'ringo', k: 'valve', at: [36, 8, 1.6], mode: 'toggle' }, { flag: 'ringi', k: 'valve', at: [-35.4, 6, -8.4], mode: 'toggle' }],
    volumes: [{ k: 'water', id: 'coins', x: 0, z: -9, w: 58, d: 64, bed: -9, levels: [-5.6], kind: 'sand', deep: 'reset' }],
    checkpoints: [[31.5, 18, 30], [0, 12, 28], [-30, 6, 0], [0, -4, 2], [20, 14, -38], [30.5, 8, -4], [36, 14, -30], [-30, 0, -32]],
    sites, graph: 'a+b > c > top',
    gates: [
      { id: 'g1', x: -8.9, y: .15, z: 15.4, w: 7.8, yaw: Math.atan2(6.8, -1.6), needs: ['a', 'b'] }, { id: 'g2', x: 10.4, y: 1.3, z: 16.9, w: 7.8, yaw: Math.atan2(-8.8, -1.8), needs: ['a', 'b'] },
      { id: 'g3', x: 25.3, y: 12.4, z: -27.8, w: 5.8, yaw: Math.atan2(-2.5, -10), needs: ['c'] }, { id: 'g4', x: 29.6, y: 14, z: -35, w: 5.4, yaw: Math.atan2(-8, -4.5), needs: ['c'] },
      // the three ways on from the counting house (the chute, the gallery, the west tunnel): a goblin already out on the
      // rings or a chamber floor can leap down to the vault past g1 and g2, so nobody gets out there before room a is won
      { id: 'g5', x: 35.6, y: 16, z: 22.4, w: 7, yaw: Math.atan2(5, -8), needs: ['a'] }, { id: 'g6', x: 28, y: 18, z: 22.4, w: 6, yaw: Math.atan2(-2.4, -9), needs: ['a'] },
      { id: 'g7', x: -14.6, y: 10.8, z: 26.8, w: 6.4, yaw: Math.atan2(-13, -5), needs: ['a'] }
    ],
    zones: [{ x: 31, y: 18, z: 29, r: 5, yaw: PI / 6, pitch: .55, dist: 8 }, { x: 0, y: -4, z: 2, r: 8, yaw: 0, pitch: .42, dist: 10.5 }, { x: 0, y: 8, z: -36, r: 3, yaw: PI, pitch: .6, dist: 8 }],
    secrets: [[0, 8, -37], [15, 2.35, -16], [-31, 5, -40]],
    chests: [[1.4, 8, -37.6], [15.4, 2.35, -17], [-29, 5, -40.4], [38.6, 12.5, -2]],
    nooks: [[0, 8, -37], [15, 2.35, -16], [-31, 5, -40], [38.6, 12.5, -2], [-30, 0, -32]],
    props: ['coin stack', 'dial lock', 'moth lamp', 'jar rack', 'brass tooth gear', 'counting engine'],
    mechanic: { id: 'ring_align', family: 'rotate to rewire' },
    find: { id: 'edge_coin', name: 'The Coin That Lands on Edge', at: [-30, 0, -31], r: 2.6, v: 'PUSH', p: { to: [-32.6, 0, -34.6] } }
  };
  finish(map, [36.4, 18, 30, -PI / 2], [39.6, 14, -30, -PI / 2]);
  map.art = art => {
    const K = painter(map, art), R = art.R;
    const brass = '#d8a838', brassD = '#8a661c', gold = '#ffd66a', ink = '#162428';
    // THE LANDMARK: the counting engine, wheel on wheel up out of the sea of coin
    const wheels = [[-6, 8, 1.8, '#6a5018', 30], [-2.4, 6.6, 1.3, '#a88028', 22], [1, 7.6, 1.2, '#8a661c', 26], [4.6, 4.6, 1.6, '#c09030', 16], [7.6, 6.8, 1, '#a88028', 24], [10.8, 3.8, 1.3, '#d8a838', 14]];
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
    for (let y = -9; y < 12; y += 2.2) for (const a of [0, PI / 4]) art.box(0, y + 1.1 + a * .003, OZ, 4, 2.2, 4, (y / 2.2 & 1) ? '#54441e' : '#8a661c', 'metal', 0, a);
    // the great jar of bottled shadows on top of it
    const drum = (y0, y1, r, c) => { for (const a of [0, PI / 4]) art.box(0, (y0 + y1) / 2 + a * .004, OZ, r * 1.75, y1 - y0, r * 1.75, c, 'metal', 0, a); };
    drum(11.4, 12.2, 3.3, brass);
    for (let i = 0; i < 14; i++) { const t = i / 14 * TAU; art.box(Math.sin(t) * 2.9, 14.8, OZ + Math.cos(t) * 2.9, .22, 5.2, .22, '#a8e8e0', 'metal'); }
    drum(17.4, 18.4, 3.1, brass); drum(18.4, 19.2, 1.6, brass);
    const shades = art.group(0, 14.6, OZ, (b, l) => { for (let i = 0; i < 7; i++) { const t = i / 7 * TAU, h = (i % 3) * .9 - 1; b.box(Math.sin(t) * 1.6, h, Math.cos(t) * 1.6, .7, 1.1, .7, '#2a1a4a', 'plain', 0, t); l.box(Math.sin(t) * 1.98, h + .2, Math.cos(t) * 1.98, .36, .14, .08, '#e8d8ff', 'plain', 0, t); } });
    art.anim((dt, t) => { shades.rotation.y = -t * .3; shades.position.y = 14.6 + Math.sin(t * .8) * .4; });
    art.sparkle(0, 15, OZ, 3.4, ['#c8a8ff', '#ffe86a'], 8, .2);
    // heaps of coin in the pit, and drifts of it breaking the surface (ground below -3: the dome is over it all)
    for (let i = 0; i < 620; i++) {
      const x = -28 + hash(i, 61) * 56, z = -41 + hash(i, 62) * 64;
      if (art.ground(x, z, -3) > -8.5) continue;
      const s = .4 + hash(i, 63) * 1.1, lit = i % 9 === 0, col = lit ? '#ffe89a' : ['#8a6a1e', '#d8a838', '#a88028'][i % 3];
      for (let k = 0; k <= (i % 5 === 0 ? 2 : 0); k++) (lit ? art.glow : art.box)(x + k * .07, -5.52 + hash(i, 64) * .16 + k * .17, z - k * .05, s * (1 - k * .22), .16, s * .8 * (1 - k * .22), col, lit ? 0 : 'metal', 0, i + k, 0);
    }
    // shelves of jars hung on the dome walls
    const shelf = (x, z, ry, y, seed) => {
      const c = Math.cos(ry), s = Math.sin(ry);
      art.box(x, y, z, 7, .35, 1.2, '#3a2a24', 'wood', 0, ry);
      for (let k = 0; k < 4; k++) { const u = -2.6 + k * 1.7, h = .9 + hash(k, seed) * .9, px = x + c * u, pz = z - s * u, col = ['#2a8a7a', '#6a4ab0', '#3a6aa8', '#2a7a5a'][(k + seed) % 4];
        art.box(px, y + .18 + h / 2, pz, .9, h, .9, col, 'metal', 0, ry); art.box(px, y + .3 + h, pz, .55, .22, .55, brass, 'metal', 0, ry); if (hash(seed, k) < .4) art.glow(px + s * .47, y + .18 + h / 2, pz + c * .47, .24, .34, .06, k % 2 ? '#c8a8ff' : '#ffe08a', 0, ry); }
    };
    for (let i = 0; i < dome.length; i++) {
      const [ax, az] = dome[i], [bx, bz] = dome[(i + 1) % dome.length], len = Math.hypot(bx - ax, bz - az);
      for (let u = 4; u < len - 2; u += 8.5) {
        const x = ax + (bx - ax) * u / len, z = az + (bz - az) * u / len, inx = -x, inz = OZ + 7 - z, l = Math.hypot(inx, inz);
        for (let lv = 0; lv < 3; lv++) { const px = x + inx / l * .7, pz = z + inz / l * .7, y = -4 + lv * 7 + hash(i, lv) * 2; if (K.clear(px, y + 1, pz, 7, 2.6, 2)) shelf(px, pz, Math.atan2(inx, inz), y, i + lv * 3); }
      }
    }
    // the vault floor: an iris of coin inlay, and dial marks on the other floors
    K.paintRing(0, -4, 2, 6.4, gold, 36, .24, .016); K.paintRing(0, -4, 2, 4.6, '#8a7434', 26, .7, .012); K.paintRing(0, -4, 2, 2.2, gold, 16, .2, .02);
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; K.decal(Math.sin(t) * 3.4, -4, 2 + Math.cos(t) * 3.4, .2, 1.5, i % 3 ? '#8a7434' : gold, t, .022); }
    const dialPaint = (x, y, z, rad) => { K.paintRing(x, y, z, rad, gold, 24, .2, .02); K.paintRing(x, y, z, rad * .55, '#1c5a4a', 14, rad * .3, .014); for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; K.decal(x + Math.sin(t) * rad * .84, y, z + Math.cos(t) * rad * .84, .12, i % 4 ? .34 : .7, gold, t, .026); } };
    dialPaint(0, 12, 28, 5); dialPaint(-30, 6, 0, 4.6); dialPaint(31, 8, -4, 5.2);
    // dial locks on the walls by the valves that turn the rings
    const dial = (x, y, z, ry) => { for (const a of [0, PI / 4]) art.box(x, y, z, 2.1, 2.1, .4 - a * .02, brass, 'metal', 0, ry, a); art.box(x, y, z, 1.4, 1.4, .5, '#e8e0c8', 'bone', 0, ry, PI / 8); art.box(x, y + .34, z, ry > 0 ? .56 : .14, .8, ry > 0 ? .14 : .56, ink, 'metal'); };
    dial(39.7, 11, 1.6, -PI / 2); dial(-38.6, 9, -8.4, PI / 2);
    for (const f of P.dress) f(art);
    // moth lamps: brass cages with pale moths beating round them
    const moths = [[-10, 16, 27], [10, 16, 31], [-37.6, 10.4, 7], [39.2, 12, -8], [-9.6, .6, -3], [9.6, .6, -3], [15, 17.6, -38], [37, 21.4, 30], [-25.6, 4.4, -28], [27.6, 21.4, 20], [-21, 14, 26], [19, 19.4, 35], [-34.6, 8, -17], [37.6, 14, -19]];
    for (const [x, y, z] of moths) {
      art.box(x, y + .9, z, .08, .6, .08, brassD, 'metal'); art.glow(x, y, z, .5, .66, .5, '#fff0a8'); for (const [dx, dz] of [[-.32, -.32], [.32, -.32], [-.32, .32], [.32, .32]]) art.box(x + dx, y, z + dz, .08, .9, .08, brass, 'metal'); art.box(x, y + .52, z, .9, .14, .9, brass, 'metal'); art.box(x, y - .52, z, .8, .12, .8, brass, 'metal');
    }
    for (const part of [0, 1]) {
      const g = art.group(0, 0, 0, (b, l) => { for (const [i, [x, y, z]] of moths.entries()) for (let k = 0; k < 2; k++) if ((i + k) % 2 === part) { const t = k * 2.1 + i, px = x + Math.sin(t) * 1, pz = z + Math.cos(t) * 1, py = y + Math.sin(k + i) * .5; b.box(px, py, pz, .14, .14, .34, '#d8c8f0', 'fur', 0, t); for (const e of [-1, 1]) l.box(px + Math.cos(t) * e * .24, py + .08, pz - Math.sin(t) * e * .24, .38, .05, .3, '#e8e0ff', 'plain', 0, t, e * .5); } });
      art.anim((dt, t) => { g.position.y = Math.sin(t * 9 + part * PI) * .14; });
    }
    // spilt coins and glow-fungus along the foot of every wall
    const calm = clearOf([[0, 28, 7], [-30, 0, 6], [0, 2, 6], [20, -38, 4]], 3);
    scatter(art, 23, 680, [-42, -44, 42, 42], -4.2, 19, calm, (x, z, y, i) => {
      const wall = [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].some(([dx, dz]) => art.ground(x + dx, z + dz, y + 6) > y + 2.5);
      if (wall && i % 2) { const h = .25 + hash(i, 71) * .7, c = i % 3 ? '#8affd0' : '#c8a8ff'; art.box(x, y + h / 2, z, .1, h, .1, '#3a5a54'); art.glow(x, y + h + .06, z, .3, .14, .3, c, 0, i); if (i % 5 === 0) { art.glow(x + .25, y + h * .6, z + .15, .2, .1, .2, c); } }
      else if (i % 3 === 0) for (let k = 0; k < 3; k++) art.box(x + Math.sin(k * 2 + i) * .3, y + .03 + k * .004, z + Math.cos(k * 2 + i) * .3, .26, .05, .26, k % 2 ? '#e8bc50' : '#c89830', 'metal', 0, k + i);
    });
    // the coin irises at the two gateways
    for (const [x, y, z, yaw] of [[37.4, 18, 30, PI / 2], [40.4, 14, -30, PI / 2]]) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (let i = 0; i < 20; i++) { const t = i / 20 * TAU, u = Math.cos(t) * 2.6, h = 2.5 + Math.sin(t) * 2.6; art.box(x + c * u, y + h, z - s * u, .9, .6, .6, i % 2 ? brass : '#b08a28', 'metal', 0, yaw, t + PI / 2); if (i % 3 === 0) art.glow(x + c * u * 1.1, y + 2.5 + Math.sin(t) * 2.9, z - s * u * 1.1, .28, .28, .28, '#c8a8ff', 0, yaw); }
    }
    for (const [x, y, z, r] of [[0, 13, 28, 8], [-30, 7, 0, 7], [0, -3, 2, 7], [30, 9, -4, 8]]) art.sparkle(x, y, z, r, ['#ffe86a', '#c8a8ff'], .9, .5);
  };
  return map;
})();

/* ================================================================================================
   37  The Mad King's Board: two checkered plateaus facing across a board valley strewn with the taken,
       the king's tower in its robe, and the captured pit under the floor.
   ================================================================================================ */
const chess = (() => {
  const P = plan();
  const red = { skin: 'runner' };
  // the king's robe: cloth you climb, in two falls
  P.add({ k: 'climb', a: [-33.4, -8.6], b: [-33.4, -2], y0: 0, y1: 10, yaw: PI / 2, style: 'cloth' });
  P.add({ k: 'climb', a: [-39.6, -21.85], b: [-35.6, -21.85], y0: 10, y1: 20, yaw: 0, style: 'cloth' });
  // the last two ways to the king, each barred
  P.br('W-T', [-35, 20, -26], [-28, 24, -26], { skin: 'ebony', w: 3.2, sag: 0 });
  // the knight's leap: pads that throw you up onto the boards
  P.pad(-3, 0, 6, [-12.5, 4, 6], { kind: 'spring' });
  P.pad(-1, 0, 17, [13.5, 8, 15], { kind: 'spring' });
  P.pad(33, -6, -5, [31, 0, -12], { kind: 'spring' });
  // the east valley is walled in by the yard and the ramp: this spring is the way back up out of it
  P.pad(27, 0, -12, [24, 8, 8], { kind: 'spring' });
  // rook lifts: a tower that carries you
  const rookLift = (x, y, z, to, col) => P.add({ k: 'lift', x, y, z, w: 3.2, d: 3.2, mode: 'rider', speed: 3.5, color: col, pts: [to], draw: b => {
    for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) { b.box(dx, .35, dz, .5, .7, .5, col, 'brick'); b.box(dx, .76, dz, .64, .14, .64, '#e8c86a', 'metal'); }
    b.box(0, -.7, 0, 2.6, .7, 2.6, col, 'brick'); b.box(0, -1.2, 0, 3, .34, 3, '#e8c86a', 'metal');
  } });
  rookLift(27.5, 0, 24.2, [27.5, 8, 24.2], '#ece4d0');
  rookLift(33.2, 0, 14, [33.2, 8, 14], '#4a4058');
  // the runner from the box lid to the clock desk, high over nothing much, and a bishop's span across the valley
  P.br('S-X', [-27.4, 6, 34], [-13, 7, 36], { ...red, w: 4, sag: .2 });
  P.br('X-S', [-13, 7, 36], [1.4, 8, 35], { ...red, w: 4, sag: .2 });
  P.br('A-B', [-9.4, 4, 13.4], [11.4, 8, 13.6], { ...red, w: 3.6, sag: .25 });
  P.br('C-Q', [17.6, 14, -26], [29.3, 20, -30.4], { skin: 'ivory', w: 3.2, sag: .1 });
  // one way home
  P.zip('T-S', [-19.4, 24, -21.4], [-31, 6, 28], { shortcut: true });
  P.zip('Q-X', [30, 20, -28], [9, 8, 31], { shortcut: true });
  // secrets: behind the king's tower, off the box lid
  P.deck(-12, 24, -23.6, 4, 4, { skin: 'ebony', hold: 'none', open: true });
  P.br('T-king', [-16.4, 24, -23.6], [-13.8, 24, -23.6], { skin: 'ebony', sag: 0 });
  P.deck(-41, 6, 37, 4, 4, { skin: 'box', hold: 'none' });
  P.br('S-nook', [-36.6, 6, 36], [-39.4, 6, 37], { skin: 'runner' });

  // the pieces that stomp, on the two boards (squares by file 0..7, rank 0..7 from the north-west)
  const sq = (ox, oy, oz, size, list) => list.map(([i, j]) => [ox + size * (i + .5), oy, oz + size * (j + .5), size * .5]);
  const stompA = sq(-27, 4, -1, 2.25, [[2, 3], [4, 4], [5, 2], [3, 5], [1, 4], [4, 1], [6, 5], [2, 6], [5, 5], [3, 2]]);
  const stompC = sq(-4, 14, -28, 2, [[3, 3], [5, 4], [6, 2], [4, 1], [2, 4], [7, 5], [5, 6], [3, 2], [8, 3], [4, 5]]);

  // bishop mitres on the yard, chessmen standing round the rims, and the fallen lying about the valley
  const man = (x, y, z, kind, c) => P.prop(x, y, z, 1.3, kind === 'pawn' ? 2.7 : 3.6, 1.3, (art, x, y, z) => {
    const trim = '#e8c86a', S = 1.5, a = { box: (px, py, pz, w, h, d, ...rest) => art.box(x + (px - x) * S, y + (py - y) * S, z + (pz - z) * S, w * S, h * S, d * S, ...rest) };
    stacked([.22, 1, 1, c, 'stone'], [.14, .8, .8, trim, 'metal'], [kind === 'pawn' ? .6 : .9, .42, .42, c, 'stone'], [.14, .72, .72, c, 'stone'])(a, x, y, z);
    const top = y + (kind === 'pawn' ? 1.1 : 1.4);
    if (kind === 'pawn') { a.box(x, top + .3, z, .6, .6, .6, c, 'stone'); a.box(x, top + .3, z, .6, .56, .6, c, 'stone', 0, PI / 4, 0); }
    else if (kind === 'knight') { a.box(x, top + .34, z, .5, .7, .6, c, 'stone', -.2, 0, 0); a.box(x, top + .7, z + .24, .46, .4, .9, c, 'stone', .35, 0, 0); for (const e of [-.16, .16]) a.box(x + e, top + .98, z - .1, .12, .3, .12, c, 'stone'); a.box(x, top + .5, z - .34, .16, .8, .2, trim, 'metal'); }
    else { a.box(x, top + .32, z, .68, .6, .68, c, 'stone', 0, PI / 4, 0); a.box(x, top + .74, z, .42, .3, .42, c, 'stone'); a.box(x, top + .98, z, .18, .22, .18, trim, 'metal'); a.box(x, top + .34, z, .74, .12, .2, trim, 'metal', 0, 0, .6); }
  });
  const IV = '#ece4d0', EB = '#4a4058';
  for (const [x, z, k, c] of [[-28.2, 19.9, 'bishop', IV], [-22.6, 20, 'pawn', IV], [-18.4, 20, 'knight', IV], [-13.8, 20, 'pawn', IV], [-28.2, .2, 'pawn', IV], [-28.2, 7, 'knight', IV], [-9.8, 1, 'pawn', EB], [-9.8, 7, 'pawn', EB]]) man(x, 4, z, k, c);
  for (const [x, z, k, c] of [[-5, -13, 'knight', IV], [-1, -28.8, 'pawn', IV], [5, -28.8, 'bishop', EB], [10, -28.8, 'pawn', EB], [16, -13.4, 'knight', EB], [-5, -20, 'pawn', EB]]) man(x, 14, z, k, c);
  // the taken: toppled giants across the valley floor, solid to walk round and hide behind
  const fallen = [[2, -5, 6, 1.6, .2, IV], [-6.5, -11, 4.6, 4, 0, IV], [6, 2, 1.8, 5, 0, EB], [-14, -15, 5.4, 1.8, 0, EB], [-24, -12, 1.8, 4.6, 0, IV], [-18, 27, 1.7, 1.7, 0, EB], [22, -6, 4.4, 1.8, 0, IV], [38, 26, 2, 5, 0, EB], [24, 30, 5.6, 1.8, 0, IV], [-36, 14, 1.8, 6, 0, EB]];
  for (const [x, z, w, d, , c] of fallen) P.prop(x, 0, z, w, 1.6, d, (a, x, y, z) => {
    const along = w > d, L = along ? w : d;
    for (let i = 0; i < 4; i++) { const u = -L / 2 + L * (i + .5) / 4, r = [1.5, 1.05, 1.15, 1.35][i]; a.box(x + (along ? u : 0), y + r / 2, z + (along ? 0 : u), along ? L / 4 + .05 : r, r, along ? r : L / 4 + .05, c, 'stone'); }
    a.box(x + (along ? -L / 2 + .25 : 0), y + .8, z + (along ? 0 : -L / 2 + .25), along ? .3 : 1.7, 1.7, along ? 1.7 : .3, '#e8c86a', 'metal', 0, 0, 0);
  });
  P.bump(13, 8, 19.2, 1.4, 2.2, 1); P.bump(26.8, 8, 19, 1.4, 2.2, 1);              // bishop mitres to hide behind
  man(29, -6, -7, 'pawn', EB); man(33.4, -6, -1.2, 'bishop', EB);
  P.prop(31.6, -6, -7.6, 3, .8, 1.2, (a, x, y, z) => { a.box(x, y + .4, z, 2.4, .7, .7, IV, 'stone', 0, .2, 0); a.box(x + 1.2, y + .42, z + .26, .8, .8, .8, IV, 'stone', .7, .2, 0); a.box(x - 1.1, y + .4, z - .22, .3, .9, 1, '#e8c86a', 'metal', 0, .2, 0); });

  const sites = {
    a: site(-18, 4, 8, 16, 16), b: site(20, 8, 12, 14, 14), c: site(6, 14, -20, 18, 14), top: site(-22, 24, -26, 8, 8),
    lm: site(-22, 24, -29, 4, 2), hide: site(30, -6, -4, 7, 7), npc: site(-30, 6, 29, 2, 2), s0: site(-11, 0, -3, 1, 1), s1: site(-4, 14, -13, 1, 1)
  };
  const map = {
    id: 'chess', name: 'The Mad King’s Board', line: 'He cheats.', cast: 'chess',
    arriveName: 'The split rook', homeHint: 'Walk between the halves of the rook', feel: 'open',
    theme: { sky: ['#150f26', '#96809e'], fog: [56, 170], sun: '#ffeede', light: [.92, .86, .98], air: ['#e8e0d0', '#ffd27a'], abyss: { type: 'dark', colors: ['#171022', '#2a2036', '#c8a85a'] } },
    floorY: -18,
    palette: { top: '#c8bca8', side: '#8a7c6c', under: '#564a44', trim: '#e8c86a', pattern: 'stone' },
    skins: {
      valley: { top: '#776a78', side: '#564a56', under: '#3a3040', trim: '#c8b8c0', pattern: 'stone' },
      rock: { top: '#6c6270', side: '#665a62', under: '#3e3440', trim: '#a898a8', pattern: 'stone' },
      board: { top: '#8a7668', side: '#7a5a42', under: '#3e2a1e', trim: '#e8c86a', pattern: 'wood' },
      yard: { top: '#a8a596', side: '#6e6a66', under: '#46423e', trim: '#d8d4c4', pattern: 'brick' },
      box: { top: '#8a5a34', side: '#5a3620', under: '#3a2214', trim: '#e8c86a', pattern: 'wood' },
      ebony: { top: '#4c4358', side: '#2e2838', under: '#1c1824', trim: '#c8a85a', pattern: 'stone' },
      ivory: { top: '#e8e0cc', side: '#b8aa90', under: '#7a6e5c', trim: '#fff4d0', pattern: 'stone' },
      runner: { top: '#a8303a', side: '#6a1c2a', under: '#40101a', trim: '#e8c86a', pattern: 'cloth' },
      pit: { top: '#584c58', side: '#3e3442', under: '#261e2a', trim: '#a89878', pattern: 'brick' }
    },
    land: {
      cell: 1, box: [-45, -45, 45, 45], base: -10, y: 0, seed: 37, skin: 'valley', rock: 'rock',
      bands: [{ above: 3, skin: 'board' }, { above: 11, skin: 'yard' }, { above: 19, skin: 'ebony' }],
      ops: [
        // the wooden frame round the whole board
        { op: 'raise', shape: { line: [[-46, 46], [-46, -46], [46, -46], [46, 46], [-46, 46]], w: 7 }, y: 4 },
        { op: 'paint', shape: { line: [[-46, 46], [-46, -46], [46, -46], [46, 46], [-46, 46]], w: 7 }, skin: 'box' },
        { op: 'paint', shape: { rect: [-43, 37, 3, 5] }, walk: false },
        // the box lid and the clock desk in the south
        { op: 'level', shape: { rect: [-32, 32, 11, 11] }, y: 6 }, { op: 'paint', shape: { rect: [-32, 32, 11, 11] }, skin: 'box' },
        { op: 'level', shape: { rect: [6, 34, 12, 11] }, y: 8 }, { op: 'paint', shape: { rect: [6, 34, 12, 11] }, skin: 'box' },
        // the two boards, and the rook yard between them
        { op: 'level', shape: { rect: [-19.5, 10, 20, 23] }, y: 4 },
        { op: 'level', shape: { rect: [6, -21, 24, 18] }, y: 14 }, { op: 'paint', shape: { rect: [6, -21, 24, 18] }, skin: 'board' },
        { op: 'level', shape: { rect: [21.5, 13, 21, 19] }, y: 8 }, { op: 'paint', shape: { rect: [21.5, 13, 21, 19] }, skin: 'yard' },
        // easy slopes between them
        { op: 'trail', w: 4.6, skin: 'runner', pts: [[-31, 6, 27], [-27.5, 5, 23.6], [-25, 4, 20]] },
        { op: 'trail', w: 4.6, skin: 'runner', pts: [[-19, 4, -1], [-19, 0, -10]] },
        { op: 'ridge', w: 5.4, pts: [[14, 8, 21], [9, 8, 30]] },
        // the king's gambit ramp: the only way up to the high board (barred half way)
        { op: 'trail', w: 4.4, skin: 'runner', pts: [[17, 8, 5], [20.6, 11, -4], [19.6, 14, -14], [15, 14, -16]] },
        { op: 'trail', w: 4.6, skin: 'trail', pts: [[-2, 0, -7], [5.5, 4, -1.5], [13, 8, 4]] },
        // the robe ledges and the king's tower
        { op: 'level', shape: { rect: [-38, -11, 9, 22] }, y: 10 },
        { op: 'level', shape: { rect: [-39, -26, 8, 8] }, y: 20 },
        { op: 'level', shape: { rect: [-22, -26, 12, 10] }, y: 24 }, { op: 'paint', shape: { rect: [-22, -26, 12, 10] }, skin: 'ebony' },
        // the back shelf from the high board round to the tower (barred at its start)
        { op: 'trail', w: 4.4, skin: 'runner', pts: [[0, 14, -28], [0, 14, -34], [-7, 17, -38.4], [-19, 21, -38], [-22, 24, -30]] },
        // the queen's turret
        { op: 'level', shape: { rect: [34, -32, 10, 10] }, y: 20 }, { op: 'paint', shape: { rect: [34, -32, 10, 10] }, skin: 'ivory' },
        // the captured pit, sunk in the valley, with its two trenches
        { op: 'level', shape: { rect: [31, -4, 11, 11] }, y: -6 }, { op: 'paint', shape: { rect: [31, -4, 11, 11] }, skin: 'pit' },
        { op: 'trail', w: 4.2, skin: 'pit', pts: [[36, -6, -4], [40, -3, -12], [34, 0, -19]] },
        { op: 'roof', shape: { rect: [28, -4, 6.4, 8] }, y: -2.2, thick: 2.2, skin: 'valley' },
        // scree and rubble: mounds of broken men
        { op: 'hill', at: [-12, -28], r: 9, y: 3.4, r1: 1.4, rough: .5 },
        { op: 'hill', at: [30, 34], r: 8, y: 2.8, r1: 1, rough: .5 },
        { op: 'hill', at: [-34, -34], r: 8, y: 3, r1: 1, rough: .5 },
        { op: 'hill', at: [39, -23], r: 6, y: 2.2, r1: 1, rough: .4 }
      ]
    },
    pieces: P.pieces,
    start: [-32, 6, 32], exit: [6, 8, 34],
    checkpoints: [[-32, 6, 32], [-18, 4, 8], [20, 8, 12], [6, 14, -20], [-22, 24, -26], [6, 8, 34], [30, -6, -4], [34, 20, -32]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: 19.8, y: 10.3, z: -1.6, w: 6.4, yaw: Math.atan2(3.6, -9), needs: ['a', 'b'], any: true }, { id: 'g2', x: -31.5, y: 22, z: -26, w: 3.2, yaw: PI / 2, needs: ['c'] }, { id: 'g3', x: -.6, y: 14.4, z: -34.6, w: 7, yaw: Math.atan2(-7, -4.4), needs: ['c'] }],
    volumes: [
      { k: 'strike', site: 'a', squares: stompA, cycle: { period: 3.2, warn: 1.4 }, look: 'piece' },
      { k: 'strike', site: 'c', squares: stompC, cycle: { period: 2.9, warn: 1.3, phase: 1.1 }, look: 'piece' }
    ],
    zones: [{ x: -32, y: 6, z: 31, r: 5, yaw: -PI / 5, pitch: .46, dist: 10 }, { x: -18, y: 4, z: 8, r: 7, yaw: null, pitch: .66, dist: 9.6 }, { x: 6, y: 14, z: -20, r: 7, yaw: null, pitch: .66, dist: 9.6 }, { x: 30, y: -6, z: -4, r: 6, yaw: null, pitch: .8, dist: 6.5 }],
    secrets: [[-12, 24, -23.6], [-41, 6, 37], [27.4, -6, -7]],
    chests: [[-11.4, 24, -24.6], [-41.8, 6, 37.8], [28, -6, -.6], [37.4, 20, -35]],
    nooks: [[-12, 24, -23.6], [-41, 6, 37], [27.4, -6, -7], [37.4, 20, -35], [-37, 10, -16]],
    props: ['captured pawn heap', 'rook battlement', 'chess clock', 'bishop mitre', 'king lunch box', 'knight stepping stone'],
    mechanic: { id: 'piece_stomp', family: 'falling strike fixed' },
    find: { id: 'promotion', name: 'The Promotion Square', at: [-25.8, 4, 15.8], r: 1.6, v: 'PUSH', p: { to: [-10.2, 4, .2] } }
  };
  finish(map, [-35.8, 6, 32, PI / 2], [6, 8, 37.6, 0]);
  map.art = art => {
    const K = painter(map, art);
    const ivory = '#ece4d0', ivoryD = '#c8bca4', ebony = '#332c40', ebonyL = '#4a4058', gold = '#e8c86a';
    // the squares: on the two boards, the king's floor, the turret, and huge ones across the valley
    const checker = (ox, y, oz, size, nx, nz, a = ivory, b = ebonyL) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) K.decal(ox + size * (i + .5), y, oz + size * (j + .5), size - .05, size - .05, (i + j) % 2 ? b : a, 0, .016, 'stone'); };
    checker(-27, 4, -1, 2.25, 8, 8); checker(-4, 14, -28, 2, 10, 8); checker(-27, 24, -30, 2.5, 4, 3); checker(30, 20, -36, 2, 4, 4);
    for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) if ((i + j) % 2) {
      const x = -40 + i * 5, z = -40 + j * 5;
      if ([[0, 0], [2.3, 2.3], [-2.3, 2.3], [2.3, -2.3], [-2.3, -2.3]].every(([dx, dz]) => Math.abs(art.ground(x + dx, z + dz)) < .06)) K.decal(x, 0, z, 4.96, 4.96, '#a0929c', 0, .012, 'stone');
    }
    for (const [x, y, z, w, d] of [[-18, 4, 8, 18.2, 18.2], [6, 14, -20, 20.2, 16.2]]) for (const [dx, dz, a, b] of [[0, -d / 2, w, .34], [0, d / 2, w, .34], [-w / 2, 0, .34, d], [w / 2, 0, .34, d]]) K.decal(x + dx, y, z + dz, a, b, gold, 0, .03);
    // a chessman turned on a lathe: [height, radius] pairs from the foot up
    const turned = (x, y, z, slices, col, far) => { let h = y; for (const [tall, rad, c] of slices) { if (far) for (const a of [0, PI / 4]) art.far(x, h + tall / 2 + a * .003, z, rad * 1.8, tall, rad * 1.8, c ?? col, 'stone', 0, a); else K.drum(x, h, z, h + tall, rad, c ?? col, 'stone'); h += tall; } return h; };
    // rook towers at the corners of the frame, each on the wood
    const rook = (x, z, top, r, c, cd) => { turned(x, -10, z, [[1.4, r * 1.3, cd], [top + 10 - 3.2, r * .8, c], [.6, r, gold], [1.2, r * 1.15, cd]], c, true); for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; art.far(x + Math.sin(t) * r * .9, top + .5, z + Math.cos(t) * r * .9, r * .5, 1.1, r * .5, c, 'brick', 0, t); } };
    rook(-44, 44, 16, 3, ivory, ivoryD); rook(44, 44, 16, 3, ebonyL, ebony); rook(-44, -44, 30, 3, ebonyL, ebony); rook(44, -44, 26, 3, ivory, ivoryD);
    // THE MAD KING and THE QUEEN, colossal, glaring across the boards from beyond the far corners
    const oct = (x, y, z, r, h, c, kind = 'stone') => { for (const a of [0, PI / 4]) art.far(x, y + h / 2 + a * .004, z, r * 1.85, h, r * 1.85, c, kind, 0, a); return y + h; };
    const monarch = (x, z, c, cd, eyes, king) => {
      let y = -14;
      for (const [h, r, col] of [[3, 11, cd], [1.6, 9.6, gold], [3, 8.4, c], [2.4, 6.8, c], [3, 5.2, c], [5, 3.9, c], [6, 3, c], [5, 2.6, c], [1.4, 5.6, gold], [1, 4.4, cd], [1, 5.2, c], [2, 2.6, c]]) y = oct(x, y, z, r, h, col, col === gold ? 'metal' : 'stone');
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
    monarch(-52, -50, ebonyL, ebony, '#ff3a3a', true); monarch(54, -46, ivory, ivoryD, '#8ae8ff', false);
    for (const f of P.dress) f(art);
    // the king's robe hanging down the climbs: purple velvet with a gold hem and ermine
    for (const [x, y0, y1, z, along] of [[-33.54, 0, 10, -5.3, true], [-37.6, 10, 20, -21.96, false]]) {
      for (let u = -3.3; u <= 3.4; u += 1.32) art.box(x + (along ? 0 : u * .7), (y0 + y1) / 2, z + (along ? u : 0), along ? .12 : .86, y1 - y0 - .2, along ? 1.24 : .12, (Math.round(u * 3) % 2 ? '#5a1c68' : '#6c2478'), 'cloth');
      for (let u = -3.3; u <= 3.4; u += .9) { art.box(x + (along ? .06 : u * .7), y1 - .45, z + (along ? u : .06), along ? .2 : .5, .6, along ? .6 : .2, '#f4ecdc', 'fur'); art.box(x + (along ? .12 : u * .7), y1 - .45, z + (along ? u : .12), along ? .1 : .12, .24, along ? .14 : .1, '#1c1420', 'fur'); }
    }
    // bishop mitres for cover on the yard, the king's lunch box, the chess clock on its desk
    for (const [x, z, c] of [[13, 19.2, ivory], [26.8, 19, ebonyL]]) { art.box(x, 8.45, z, 1.1, .9, .8, c, 'stone'); art.box(x, 9.2, z, .9, .6, .7, c, 'stone'); art.box(x, 9.7, z, .55, .4, .55, c, 'stone'); art.box(x, 9.2, z, .14, 1.2, .84, gold, 'metal', 0, 0, .6); }
    K.box(-28.6, 4.6, 1.8, 1.8, 1.1, 1.2, '#b8282c', 'metal'); K.box(-28.6, 5.3, 1.8, 1.9, .34, 1.3, '#e8e0d0', 'metal'); K.box(-28.6, 5.55, 1.8, .9, .16, .18, gold, 'metal');
    {
      const x = 6, z = 41;
      art.box(x, 10, z, 9, 4, 1.8, '#5a3620', 'wood'); art.box(x, 12.2, z, 9.4, .5, 2.2, gold, 'metal');
      const hands = [];
      for (const e of [-1, 1]) { art.box(x + e * 2.2, 10.2, z - 1, 3.4, 3.4, .2, ivory, 'bone'); for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; art.box(x + e * 2.2 + Math.sin(t) * 1.4, 10.2 + Math.cos(t) * 1.4, z - 1.12, .12, .26, .06, ebony, 'plain', 0, 0, -t); } const h = art.group(x + e * 2.2, 10.2, z - 1.16, b => b.box(0, .55, 0, .16, 1.2, .08, '#8a1a2a', 'metal')); hands.push(h); art.box(x + e * 2.2, 12.9, z, 1, .8, 1, gold, 'metal'); }
      art.anim((dt, t) => hands.forEach((h, i) => { h.rotation.z = -(Math.floor(t + i * .5) / 2) * PI / 6 * (i ? 1 : .5); }));
    }
    // horses' heads watching the knight's move
    const horse = (x, z, c, ry) => { const cc = Math.cos(ry), ss = Math.sin(ry), y = art.ground(x, z), at = (a, b) => [x + ss * a, y + b, z + cc * a]; K.drum(x, y, z, y + 1, 1.4, gold, 'metal'); K.box(...at(-.1, 2.3), 1.3, 2.6, 1.6, c, 'stone', ry, -.2); K.box(...at(.6, 3.8), 1.2, 1.5, 2.6, c, 'stone', ry, .35); K.box(...at(-.8, 3.3), .3, 2.4, .8, gold, 'metal', ry, -.25); for (const e of [-.4, .4]) K.box(x + ss * -.2 + cc * e, y + 5, z + cc * -.2 - ss * e, .3, .8, .3, c, 'stone', ry); K.glow(x + ss * 1 + cc * .62, y + 4.1, z + cc * 1 - ss * .62, .08, .24, .3, '#ffb347', ry); };
    horse(-12, -28, ivory, .7); horse(30, 34, ebonyL, -2.4); horse(39, -23, ivory, -1.4);
    // broken chips of marble all over the valley and the mounds
    const calm = clearOf([[-18, 8, 10], [20, 12, 9], [6, -20, 11], [-22, -26, 6], [-3, 6, 2], [-1, 17, 2]], 3);
    scatter(art, 9, 520, [-40, -40, 40, 40], -6.5, 4.5, calm, (x, z, y, i) => {
      const c = i % 2 ? ivory : ebonyL, s = .14 + hash(i, 13) * .4;
      art.box(x, y + s * .25, z, s, s * .5, s * .8, c, 'stone', 0, i);
      if (i % 9 === 0) art.box(x + .4, y + .08, z + .3, .7, .16, .22, c, 'stone', 0, i * 2);
      if (i % 31 === 0) art.glow(x, y + s * .55, z, .18, .1, .18, '#ffd27a');
    });
    // the two halves of a marble rook at each gateway, with checks spilling out
    for (const [x, y, z, yaw] of [[-36.6, 6, 32, PI / 2], [6, 8, 38.4, 0]]) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (const e of [-1, 1]) { const px = x + c * e * 3.4, pz = z - s * e * 3.4; K.box(px, y + 2.8, pz, 1.3, 6.6, 1.8, ivory, 'brick', yaw); K.box(px, y + 6.4, pz, 1.9, .6, 2.4, gold, 'metal', yaw); for (const d of [-.7, .7]) K.box(px + s * d, y + 7.3, pz + c * d, 1.4, 1.2, .8, ivory, 'brick', yaw); }
    }
    for (let i = 0; i < 12; i++) K.decal(-34.4 + (i % 4) * .8, 6, 30.6 + (i * 5 % 4) * .8, .7, .7, i % 2 ? ivory : ebony, 0, .03 + (i % 3) * .002);
    K.decal(-32, 6, 32, 8, 8, '#6a1c3a', 0, .014, 'cloth'); K.paintRing(20, 8, 12, 5.6, '#e8e4d4', 30, .26, .02); K.paintRing(20, 8, 12, 2.4, gold, 16, .2, .026);
    // red banners in the grey air
    const banners = [[-40, 22, -30], [-9, 30, -48], [16, 31, -48], [42, 25, -20]];
    const flags = art.group(0, 0, 0, b => { for (const [x, y, z] of banners) { b.box(x, y, z, 4.4, .3, .3, gold, 'metal'); b.box(x, y - 3.6, z, 3.8, 6.8, .18, '#8a1c2c', 'cloth'); b.box(x, y - 3.4, z + .1, 1.4, 1.4, .12, gold, 'metal', 0, 0, .785); for (const e of [-1, 1]) b.box(x + e * .95, y - 7.4, z, 1.7, 1, .18, '#8a1c2c', 'cloth', 0, 0, e * .5); } });
    art.anim((dt, t) => { flags.position.y = Math.sin(t * .6) * .25; });
    for (const [x, y, z, r] of [[-18, 6, 8, 9], [6, 16, -20, 9], [20, 10, 12, 7]]) art.sparkle(x, y, z, r, ['#ffd27a', '#e8e0d0'], .7, .4);
  };
  return map;
})();

/* ================================================================================================
   47  The Boneyard of Gods: a desert wash with a god half buried in it. Dunes and mesas, a rib tunnel
       under the rib cage, the raised forearm that lifts you, and the skull mountain over everything.
   ================================================================================================ */
const boneyard = (() => {
  const P = plan();
  const plank = { skin: 'camp', style: 'planks', sag: .25 };
  // the vertebrae: faces of bone you climb
  P.add({ k: 'climb', a: [-28.6, 1.25], b: [-24.4, 1.25], y0: 0, y1: 10, yaw: 0, style: 'bone' });
  P.add({ k: 'climb', a: [5.3, -6.8], b: [5.3, -3.2], y0: 0, y1: 10, yaw: -PI / 2, style: 'bone' });
  // the raised forearm: the great hand lifts you from the sand
  P.add({ k: 'lift', id: 'forearm', x: 34.4, y: 0, z: -2.1, w: 3.6, d: 3.4, mode: 'rider', speed: 3.6, pts: [[34.4, 12, -2.1]], draw: b => {
    for (const x of [-1.5, -.5, .5, 1.5]) { b.box(x, -.45, 0, .7, .5, 3.3, '#e6dcc0', 'bone'); b.box(x, -.1, 1.85, .6, .9, .5, '#e6dcc0', 'bone', .25); b.box(x, .45, 2.15, .5, .5, .5, '#f0e8d0', 'bone', .5); }
    b.box(2.15, -.1, -.5, .5, .5, 1.8, '#e6dcc0', 'bone', 0, .4); b.box(0, -1, -.8, 3.4, .9, 1.6, '#b8a888', 'bone');
    for (let k = 0; k < 6; k++) b.box(0, -2.1 - k * 2.1, -1, 1.5 - k * .04, 2, 1.3, k % 2 ? '#e6dcc0' : '#d8cbaa', 'bone');
  } });
  // see-saws: the rib plank that dips into the old dig, and the great hip bone rocking over nothing
  P.deck(-9, 0, 31.4, 3.4, 9, { id: 'seesaw', skin: 'rib', hold: 'none', tilt: { max: .5, by: 'weight', pivot: 'n' } });
  P.pad(-7.2, -4.5, 39.6, [-11.4, 0, 27], { kind: 'spring' });              // the way back up: the plank has swung away
  P.deck(-19.2, 10, -2.6, 7.6, 3, { id: 'rocker', skin: 'rib', hold: 'none', tilt: { max: .12, by: 'weight', axis: 'x' } });
  // rib planks from the pelvis to the end of the spine
  P.br('V-X1', [-23.4, 10, -9.4], [-10.2, 10.6, -14], plank);
  P.disc(-8.4, 10.6, -14, 2.6, { skin: 'hip', hold: 'none' });
  P.br('V-X2', [-6.8, 10.6, -13.4], [5.6, 10, -8], plank);
  // one way home
  P.zip('T-A', [-14.6, 26, -25.4], [-30.5, 0, 25.5], { shortcut: true });
  P.zip('C-S', [4.8, 16, -12.4], [-28, 0, 29], { shortcut: true });

  // bones and dig gear: knuckles on the hand, broken ribs round the cage, skull lamps at the brow
  const knuckle = (x, y, z, h) => P.prop(x, y, z, .96, h, .96, stacked([.45, .96, .96, '#b8a888', 'bone'], [h - .95, .6, .6, '#e6dcc0', 'bone', .4], [.5, .9, .9, '#e6dcc0', 'bone', .8]));
  const stub = (x, y, z, e) => P.prop(x, y, z, 1, 2.8, 1, (a, x, y, z) => { a.box(x, y + .25, z, 1, .5, 1, '#8a7a60', 'bone'); a.box(x - e * .08, y + 1.15, z, .56, 1.5, .56, '#e6dcc0', 'bone', 0, 0, e * .1); a.box(x - e * .2, y + 2.3, z, .4, .9, .4, '#f0e8d0', 'bone', 0, .5, e * .25); });
  const skullLamp = (x, y, z) => P.prop(x, y, z, 1.1, 2, 1.1, (a, x, y, z) => { stacked([.7, .7, .7, '#6a4428', 'wood'], [.8, 1.05, .95, '#e6dcc0', 'bone'], [.3, .7, .7, '#e6dcc0', 'bone'])(a, x, y, z); for (const e of [-.24, .24]) a.glow(x + e, y + 1.15, z + .49, .28, .3, .05, '#ffb347'); a.glow(x, y + 2.02, z, .3, .4, .3, '#ffd27a'); });
  const crateB = (x, y, z, s) => P.prop(x, y, z, s, s, s, stacked([s * .86, s, s, '#a87c52', 'wood'], [s * .14, s * .7, s * .7, '#d8c498', 'cloth', .5]));
  knuckle(-20.6, 0, 13.4, 2.6); knuckle(-20.6, 0, 26.6, 1.8); knuckle(-14, 0, 27.6, 1.3); knuckle(-3.4, 0, 26.6, 2.2); knuckle(-3.4, 0, 13.4, 1.6);
  stub(15, 8, 24, -1); stub(30.6, 8, 24, 1); stub(19, 8, 8.2, -1); stub(30.6, 8, 16.4, 1);
  skullLamp(5.6, 16, -12.8); skullLamp(22.4, 16, -26.4); skullLamp(5.6, 16, -26.4);
  crateB(-38.2, 0, 26.2, 1.2); crateB(-38.3, 0, 27.6, .9); crateB(-30, 0, 34.6, 1.1);
  P.prop(32, -6, -12.6, 1.6, 1.4, 2, (a, x, y, z) => { for (let i = 0; i < 6; i++) a.box(x + (hash(i, 2) - .5) * .4, y + .18 + i * .17, z + (hash(2, i) - .5) * .9, 1.2 - i * .12, .26, .3, i % 2 ? '#e6dcc0' : '#b8a888', 'bone', 0, i * 1.1, 0); a.box(x, y + 1.2, z, .5, .45, .45, '#f0e8d0', 'bone'); });
  P.prop(34.2, -6, -13.4, 1, 1.8, 1, both(stacked([.7, .9, .9, '#5e2e28', 'stone'], [.9, .5, .5, '#e6dcc0', 'bone']), lamp(1.7, .44, '#ff9a5a')));
  // hoodoos standing out of the sand
  const hoodoos = [[-3, -16, 2.6, 6.4], [-20, -18, 2.2, 5], [3, 34, 2.4, 4.6], [22, 34, 3, 7.4], [-24, 9, 1.8, 3.6], [38, 26, 2.6, 6], [-35, -22, 2.8, 8]];
  for (const [x, z, s, h] of hoodoos) P.add({ k: 'block', x, z, y0: -1, y1: h, w: s, d: s, hide: true });

  const sites = {
    a: site(-12, 0, 20, 16, 13), b: site(22, 8, 16, 14, 14), c: site(14, 16, -18, 16, 14), top: site(-14, 26, -30, 8, 8),
    lm: site(14, 16, -25, 4, 2), hide: site(36, -6, -9, 7, 7), npc: site(-31, 0, 28, 2, 2), s0: site(-4.8, 0, 19, 1, 1), s1: site(14.6, 8, 17, 1, 1)
  };
  const map = {
    id: 'boneyard', name: 'The Boneyard of Gods', line: 'Something worshipped here fell very far.', cast: 'boneyard',
    arriveName: 'The rib tunnel', homeHint: 'Walk through the ribs', feel: 'open',
    theme: { sky: ['#38182c', '#eca862'], fog: [52, 160], sun: '#ffdcaa', light: [1, .84, .68], air: ['#e8c890', '#fff0d8'], abyss: { type: 'cloud', colors: ['#7a4a34', '#b87a4c', '#eab878'] } },
    floorY: -18,
    palette: { top: '#d8b078', side: '#a0704a', under: '#6a442e', trim: '#f4e8c8', pattern: 'sand' },
    skins: {
      sand: { top: '#e0b478', side: '#a0704a', under: '#62402a', trim: '#f4e0b8', pattern: 'sand' },
      rock: { top: '#a8744a', side: '#9a6440', under: '#5e3a26', trim: '#d8a878', pattern: 'stone' },
      mesa: { top: '#c89460', side: '#a86c44', under: '#62402a', trim: '#f0cc98', pattern: 'stone' },
      high: { top: '#d8cbaa', side: '#b8a888', under: '#7a6a52', trim: '#fff4dc', pattern: 'bone' },
      camp: { top: '#a87c52', side: '#6e4a30', under: '#442c1c', trim: '#e8c890', pattern: 'wood' },
      bone: { top: '#e4d8b8', side: '#b8a888', under: '#7a6a52', trim: '#fff4dc', pattern: 'bone' },
      hip: { top: '#c4b090', side: '#8a765c', under: '#564634', trim: '#f4e8c8', pattern: 'stone' },
      rib: { top: '#ece2c4', side: '#b4a284', under: '#74644c', trim: '#c8823c', pattern: 'bone' },
      marrow: { top: '#8a4a3a', side: '#5e2e28', under: '#3a1a18', trim: '#e8c890', pattern: 'crack' }
    },
    land: {
      cell: 1, box: [-45, -45, 45, 45], base: -10, y: 0, seed: 47, skin: 'sand', rock: 'rock',
      bands: [{ above: 3.5, skin: 'mesa' }, { above: 13, skin: 'high' }],
      ops: [
        // the walls of the wash, far round the edge
        { op: 'raise', shape: { line: [[-46, 46], [-46, -46], [46, -46], [46, 46], [-46, 46]], w: 8, rough: .9 }, y: 8 },
        { op: 'bumps', shape: { rect: [0, 0, 76, 76] }, amp: .14, freq: .15 },
        // dunes
        { op: 'hill', at: [-27, -34], r: 11, y: 4.6, r1: 1 },
        { op: 'hill', at: [-6, 3], r: 9, y: 2.6, r1: 1.4 },
        { op: 'hill', at: [31, 37], r: 9, y: 3.6, r1: 1 },
        { op: 'level', site: 'a', margin: 1.5 }, { op: 'level', shape: { rect: [-34, 30, 10, 10] }, y: 0 },
        // no slot between the wash wall and the pelvis
        { op: 'raise', shape: { rect: [-42, 6, 2.2, 18] }, y: 8 },
        // the rib cage mesa, and the tunnel of ribs right through it
        { op: 'level', shape: { rect: [23, 16, 18, 18] }, y: 8 },
        { op: 'cave', pts: [[12, 0, 12], [23, 0, 13], [34, 0, 12]], w: 5.6, h: 4.8, rough: .2, under: 'ribs' },
        // a sandslide up to it from the south, and the one thin way: the spine ridge from the hand
        { op: 'trail', w: 4.6, skin: 'sand', pts: [[6, 0, 29], [14, 4, 31], [22, 8, 27], [22, 8, 24]] },
        { op: 'ridge', w: 3.6, pts: [[-4.4, 0, 19.2], [5, 4, 22.5], [14.6, 8, 18]] },
        // the pelvis bowl and the long slope up its west side
        { op: 'level', shape: { rect: [-39.7, -11, 11.4, 18] }, y: 10 },
        { op: 'level', shape: { rect: [-30, -6, 14, 14] }, y: 10 },
        { op: 'trail', w: 4.6, pts: [[-35, 0, 17], [-40, 5, 7], [-38.4, 10, -4], [-35, 10, -6]] },
        // the high sand banked against the north-west wall, under the god's arm
        { op: 'level', shape: { poly: [[-45, -19], [-39, -20], [-33, -29], [-19, -29], [-19, -45], [-45, -45]] }, y: 14 },
        // the end of the spine
        { op: 'level', shape: { rect: [10.5, -5, 10, 9] }, y: 10 },
        { op: 'ridge', w: 4.6, pts: [[14.6, 8, 8], [12.6, 10, -.5]] },
        // the old dig under the see-saw
        { op: 'level', shape: { rect: [-9, 38.6, 8, 6] }, y: -4.5 }, { op: 'paint', shape: { rect: [-9, 38.6, 8, 6] }, skin: 'marrow' },
        // the marrow nook at the bottom of a cutting, with a long ramp down into it
        { op: 'level', shape: { rect: [36, -9.5, 11, 10] }, y: -6 }, { op: 'paint', shape: { rect: [36, -9.5, 11, 10] }, skin: 'marrow' },
        { op: 'trail', w: 4.4, skin: 'marrow', pts: [[38.8, -6, -7], [40.8, -3, 3.5], [38.6, 0, 14]] },
        // out of the far side of the cutting into the quiet corner behind the skull
        { op: 'trail', w: 4.4, skin: 'marrow', pts: [[38.4, -6, -12], [38.4, 0, -25]] },
        // the ledge below the skull floor, the way up to it, and the skull floor itself
        { op: 'level', shape: { rect: [29, -6, 7, 8] }, y: 12 },
        { op: 'ridge', w: 4.6, pts: [[26, 8, 9.5], [29, 12, -2.6]] },
        { op: 'level', shape: { rect: [14, -19.5, 20, 17] }, y: 16 },
        { op: 'trail', w: 4.6, skin: 'bone', pts: [[29, 12, -7], [29.4, 14, -13.6], [23.4, 16, -16]] },
        // the skull's own crag behind it, with an eye of a cave
        { op: 'level', shape: { rect: [15, -35, 20, 14] }, y: 25 }, { op: 'paint', shape: { rect: [15, -35, 20, 14] }, walk: false, skin: 'high' },
        { op: 'cave', pts: [[9, 16, -27], [8, 16, -34]], w: 4.4, h: 4 },
        { op: 'level', shape: { poly: [[5, -24.6], [-1, -34], [-7, -40.4], [-7, -45], [6, -45], [6, -28]] }, y: 16 },
        { op: 'trail', w: 4.4, skin: 'bone', pts: [[5, 16, -25], [-1, 19, -34], [-7, 22, -40.4], [-16, 26, -40.4], [-14, 26, -34]] },
        { op: 'raise', shape: { rect: [-17.5, -38.75, 3, 8.5] }, y: 14 },
        { op: 'raise', shape: { rect: [-35.5, -21.5, 3, 3] }, y: 14 }, { op: 'raise', shape: { rect: [20, -42.5, 14, 1.5] }, y: 8 },
        { op: 'level', shape: { rect: [-13, -44, 14, 2] }, y: 26 },
        // the brow ridge: the highest floor, with the two ways up to it (each barred)
        { op: 'level', shape: { rect: [-14, -30, 10, 10] }, y: 26 },
        { op: 'trail', w: 4.6, skin: 'bone', pts: [[-34, 10, -11], [-40, 14, -21], [-32, 20, -30], [-18, 26, -30]] },
        { op: 'cave', pts: [[-14, 0, -23], [-14, 0, -31]], w: 4.4, h: 4 }
      ]
    },
    pieces: P.pieces,
    start: [-34, 0, 30], exit: [10, 10, -7],
    checkpoints: [[-34, 0, 30], [-12, 0, 20], [22, 8, 16], [14, 16, -18], [-14, 26, -30], [-30, 10, -6], [10, 10, -7], [36, -6, -9]],
    sites, graph: 'a|b > c > top',
    gates: [{ id: 'g1', x: 29.5, y: 13, z: -10, w: 7.4, yaw: Math.atan2(.4, -6.6), needs: ['a', 'b'], any: true }, { id: 'g2', x: 2, y: 17.5, z: -29.5, w: 5, yaw: Math.atan2(-6, -9), needs: ['c'] }, { id: 'g3', x: -25, y: 23, z: -30, w: 5.2, yaw: PI / 2, needs: ['c'] }],
    zones: [{ x: -34, y: 0, z: 30, r: 5, yaw: -PI / 4, pitch: .44, dist: 10 }, { x: 14, y: 16, z: -18, r: 7, yaw: null, pitch: .56, dist: 9.8 }, { x: -12, y: 0, z: 20, r: 6, yaw: null, pitch: .58, dist: 9.4 }, { x: 23, y: 0, z: 12.5, w: 22, d: 6, h: 3, yaw: null, pitch: .42, dist: 6 }],
    secrets: [[-14, 0, -30], [-9, -4.5, 39.4], [39.6, -6, -13]],
    chests: [[-15, 0, -30.4], [-10.6, -4.5, 39.8], [34.6, 0, -39], [-43.2, 10, -6]],
    nooks: [[-14, 0, -30], [-9, -4.5, 39.4], [39.6, -6, -13], [8, 16, -33], [-43, 10, -6], [34, 0, -38]],
    props: ['giant finger bone', 'rib see-saw', 'sun disc', 'brush and pick camp', 'rib chime', 'god skull'],
    mechanic: { id: 'seesaw', family: 'weight tilt' },
    find: { id: 'earring', name: 'A God’s Lost Earring', at: [33, -6, -9.6], r: 1.8, v: 'PUSH', p: { to: [38.6, -6, -6.4] } }
  };
  finish(map, [-37.8, 0, 30, PI / 2], [6.6, 10, -7, PI / 2]);
  map.art = art => {
    const K = painter(map, art);
    const bn = '#e6dcc0', bnD = '#b8a888', bnS = '#8a7a60';
    for (const f of P.dress) f(art);
    const bbox = (x, y, z, w, h, d, c = bn, ry = 0, rz = 0, rx = 0) => K.box(x, y, z, w, h, d, c, 'bone', ry, rx, rz);
    const long = (p, q, t, c = bn) => { K.beam(p, q, t, c, 'bone'); for (const e of [p, q]) K.ball(e[0], e[1], e[2], t * .82, c === bn ? bnD : c, 'bone'); };
    // THE LANDMARK: the vast skull on its crag, with lamplight in its sockets
    const OX = 12, OY = -5, OZ = 9;
    const sk = (x, y, z, w, h, d, c = bn, a = 0) => art.far(x + OX, y + OY, z + OZ, w, h, d, c, 'bone', 0, 0, a);
    sk(0, 40, -57, 30, 18, 12); sk(0, 49.5, -57, 24, 4, 11, '#f0e8d0'); sk(0, 53, -57.5, 16, 3.4, 10, '#f0e8d0'); sk(0, 30, -57, 27, 6, 11);
    for (const e of [-1, 1]) {
      sk(e * 16, 36, -56.5, 6, 14, 9, bnD); sk(e * 15, 27, -53, 6.4, 6.4, 10, bn, e * -.25);
      art.far(e * 8.4 + OX, 37 + OY, -50.9 + OZ, 9, 8, .5, '#1c1018', 'stone'); art.far(e * 8.4 + OX, 37 + OY, -50.8 + OZ, 7.2, 10, .4, '#1c1018', 'stone');
      for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; sk(e * 8.4 + Math.cos(t) * 5, 37 + Math.sin(t) * 5, -50.3, 2.3, 1.8, 2.2, i % 2 ? bn : '#f0e8d0', t + PI / 2); }
    }
    for (let i = -3; i <= 3; i++) sk(i * 3.9, 43.6 - Math.abs(i) * .25, -50.8, 4.2, 2.2, 1.4, i % 2 ? bn : '#f4ecd4', -i * .05);
    for (const [y, w] of [[31.4, 1.6], [29.8, 3], [28.2, 4.4]]) art.far(OX, y + OY, -50.8 + OZ, w, 1.7, 1, '#1c1018', 'stone');
    for (let i = -6; i <= 6; i++) sk(i * 1.9, 25 - Math.abs(i) * .12, -51.4, 1.6, 3.4, 2, i % 2 ? '#f4ecd4' : bn);
    for (let i = 0; i < 9; i++) sk(-7 + hash(i, 3) * 15, 45 + hash(3, i) * 6, -50.8, .34, 2 + hash(i, i) * 2.4, .3, bnS, (hash(i, 9) - .5) * 1.6);
    const lamps = art.group(OX, 37 + OY, -50.4 + OZ, (b, l) => { for (const e of [-1, 1]) { l.box(e * 8.4, 0, 0, 2.6, 3.6, .2, '#ffb347'); l.box(e * 8.4, -.3, .12, 1.4, 2.2, .2, '#ffe8a0'); } });
    art.anim((dt, t) => { lamps.scale.y = 1 + Math.sin(t * 7) * .025 + Math.sin(t * 2.3) * .04; });
    art.sparkle(OX - 8.4, 33, -41, 1.6, ['#ffd27a', '#fff0c0'], 6, .8); art.sparkle(OX + 8.4, 33, -41, 1.6, ['#ffd27a', '#fff0c0'], 6, .8);
    // the ribs, curving up and over the rib cage from both sides, and the great spine above them
    for (const z of [10.5, 16.5, 23]) {
      for (const e of [-1, 1]) {
        const pts = [[23 + e * 11, -1, z], [23 + e * 12.6, 8, z], [23 + e * 11.6, 14.6, z], [23 + e * 7.6, 19.4, z], [23 + e * 2.4, 21.4, z]];
        for (let i = 0; i + 1 < pts.length; i++) { K.beam(pts[i], pts[i + 1], 1.15 - i * .14, i % 2 ? bn : '#f0e8d0', 'bone'); K.ball(...pts[i + 1], .62 - i * .07, bnD, 'bone'); }
      }
      K.box(23, 21.8, z, 3, 2.2, 2.6, bnD, 'bone'); K.box(23, 23.4, z, .9, 1.8, 1.6, bn, 'bone');
    }
    K.beam([23, 21.6, 6], [23, 21.6, 27], 1.1, bn, 'bone');
    // inside the tunnel: ribs against both walls, meeting overhead
    for (let x = 15.5; x < 32; x += 3.6) {
      for (const e of [-1, 1]) { art.box(x, 1.7, 12.6 + e * 2.7, .55, 3.6, .45, bn, 'bone', e * .08, 0, 0); art.box(x, 3.9, 12.6 + e * 1.9, .5, .45, 1.8, '#f0e8d0', 'bone', e * .42, 0, 0); }
      art.box(x, 4.5, 12.6, .9, .5, 1, bnD, 'bone');
      art.glow(x + 1.8, 2.2, 14.9, .24, .36, .1, '#ffb347');
    }
    // the vertebrae along the spine ridge and marching across the sand
    const vert = (x, y, z, s, ry) => { art.box(x, y, z, 2.2 * s, .5 * s, .9 * s, bn, 'bone', 0, ry); art.box(x, y + .28 * s, z, .7 * s, .3 * s, .7 * s, bnD, 'bone', 0, ry); };
    for (let i = 1; i < 9; i++) { const u = i / 9, x = u < .5 ? -4.4 + u * 18.8 : 5 + (u - .5) * 19.2, z = u < .5 ? 19.2 + u * 6.6 : 22.5 - (u - .5) * 9, y = u * 8; vert(x, y - .16, z, .8, u < .5 ? 1.23 : 2.0); }
    for (let i = 0; i < 9; i++) { const x = -24 + i * 6.2, z = -15 + Math.sin(i * .9) * 2.4, y = art.ground(x, z); if (y > 2) continue; bbox(x, y - .2, z, 3.6, 1.4, 2.2, bn, 1.9); bbox(x, y + 1.2, z, 1.4, 2.2, 1.1, bnD, 1.9, .2); }
    // the fallen hand: fingers curled out of the sand round the floor
    for (const [x, z] of [[-17.6, 11], [-13, 10.4], [-8, 11]]) { const k = [[x, -.6, z + .4], [x, 1.2, z - 2.6], [x + .3, 3.8, z - 4.4], [x + .5, 6.4, z - 3.4]]; for (let i = 0; i < 3; i++) long(k[i], k[i + 1], 1.4 - i * .3); }
    for (let i = 0; i < 3; i++) { const k = [[-23, -1, 27], [-26, 1, 23], [-27, 4, 19.6], [-25.6, 6.4, 17.6]]; long(k[i], k[i + 1], 1.4 - i * .28); }
    K.paintRing(-12, 0, 20, 4.6, '#a86a3c', 30, .3, .016); K.paintRing(-12, 0, 20, 2.4, '#a86a3c', 18, .24, .02); for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; K.decal(-12 + Math.sin(t) * 3.5, 0, 20 + Math.cos(t) * 3.5, .24, 1.8, '#a86a3c', t, .024); }
    // the pelvis: wings of hip bone over the bowl
    for (let i = 0; i < 16; i++) { const t = i / 16 * TAU; bbox(-30 + Math.sin(t) * 8.6, 9, -6 + Math.cos(t) * 8.6, 3, 1.6, 1.3, i % 2 ? bn : bnD, t); }
    for (let i = 0; i < 6; i++) { const t = i / 5; art.box(-30 + Math.sin(t * PI) * 1.4 - 8.2, 11 + t * 4, -10 + t * 7, 1.2, 1.6, 2.6, i % 2 ? bn : bnD, 'bone', -.3, .2, 0); }
    // the god's own sun, inlaid in old gold on the rib cage floor
    for (const [r, c, w] of [[5.6, '#e8b84a', .34], [3.4, '#8a5a2c', .5], [1.6, '#e8b84a', 1]]) K.paintRing(22, 8, 16, r, c, Math.round(r * 6), w, .03 + r * .001);
    for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; K.decal(22 + Math.sin(t) * 4.5, 8, 16 + Math.cos(t) * 4.5, i % 2 ? .3 : .6, i % 2 ? 1.2 : 1.9, '#e8b84a', t, .05); }
    // the skull floor: the carving of a round table with no head, and a row of teeth over its far side
    K.paintRing(14, 16, -18, 4.4, '#8a5a3c', 34, .34, .016); K.paintRing(14, 16, -18, 6, '#8a5a3c', 40, .16, .02);
    for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; const x = 14 + Math.sin(t) * 5.2, z = -18 + Math.cos(t) * 5.2; K.decal(x, 16, z, .9, .9, '#8a5a3c', t + PI / 4, .024); K.decal(x, 16, z, .4, .4, '#e8c890', t, .03); }
    for (let i = -4; i <= 5; i++) { const x = 15 + i * 1.9; if (Math.abs(x - 8.6) < 3) continue; art.box(x, 19.6 - Math.abs(i) * .1, -28.3, 1.2, 3, .9, i % 2 ? '#f4ecd4' : bn, 'bone'); art.box(x, 17.6, -28.3, .7, 1.2, .7, bnD, 'bone'); }
    // rib chimes on posts at the skull floor's west edge
    const chimes = art.group(4.4, 19.6, -20, (b) => { b.box(0, .2, 0, .3, .3, 7, '#6a4428', 'wood'); for (let i = 0; i < 6; i++) { const h = .8 + (i % 3) * .35; b.box(0, -h / 2, -3 + i * 1.2, .08, h, .08, '#c8823c', 'cloth'); b.box(0, -h - .45, -3 + i * 1.2, .26, 1, .26, bn, 'bone'); } });
    for (const z of [-23.6, -16.4]) art.box(4.3, 17.9, z, .34, 3.8, .34, '#6a4428', 'wood');
    art.anim((dt, t) => { chimes.rotation.x = Math.sin(t * 1.4) * .05; });
    // sun discs on posts round the rib cage
    for (const [x, y, z, ry] of [[15, 8, 8, .7], [31, 8, 23.6, -2.4], [15.4, 8, 24, 2.4]]) { K.box(x, y + 1.2, z, .3, 2.4, .3, '#6a4428', 'wood'); for (const a of [0, PI / 4]) K.box(x, y + 3, z, 1.6, 1.6, .22 - a * .02, '#d8a838', 'metal', ry, 0, a); K.glow(x + Math.sin(ry) * .16, y + 3, z + Math.cos(ry) * .16, .9, .9, .06, '#fff0b0', ry, 0, PI / 8); }
    // old marks on the pelvis
    K.paintRing(-30, 10, -6, 4.6, '#6e563e', 30, .5, .016); K.paintRing(-30, 10, -6, 2.6, '#e0cca4', 18, .34, .02); K.paintRing(-30, 10, -6, 1, '#6e563e', 8, .5, .024);
    // the hoodoos
    for (const [x, z, s, h] of hoodoos) for (let y = -.4, i = 0; y < h - .2; y += 1.3, i++) { const hh = Math.min(1.3, h - y), w = s * (i % 2 ? .86 : 1.04) * (y > h - 1.4 ? 1.35 : 1); art.box(x + Math.sin(i * 2 + x) * .12, y + hh / 2, z + Math.cos(i * 3 + z) * .12, w, hh + .02, w, ['#a8744a', '#c08858', '#8e5c3a', '#d09a68'][i % 4], 'stone', 0, i * .4); }
    // the dig camp: tents, a rope grid, lamps, brushes and picks
    const tent = (x, z, c, ry) => { const y = art.ground(x, z); for (const e of [-1, 1]) art.box(x + Math.cos(ry) * e * .95, y + 1.3, z - Math.sin(ry) * e * .95, .18, 3.2, 3.4, c, 'cloth', 0, ry, e * .62); art.box(x, y + 2.8, z, .18, .18, 3.8, '#5a3a22', 'wood', 0, ry); art.glow(x - Math.sin(ry) * 1.6, y + .7, z - Math.cos(ry) * 1.6, .4, .5, .1, '#ffb347', 0, ry); };
    tent(-40, 37, '#d8c498', .5); tent(-29, 40, '#b8563c', 1.7); tent(-41, 24, '#c87a4a', 1.3);
    for (let i = -1; i <= 1; i++) { K.decal(-34 + i * 2.6, 0, 30, .07, 8, '#e8d8b0', 0, .022); K.decal(-34, 0, 30 + i * 2.6, 8, .07, '#e8d8b0', 0, .026); }
    for (const [x, z] of [[-38.6, 24], [-29.6, 36], [-24.6, -.4], [6, -1.6], [29.6, 8.6], [8, 27]]) { const y = art.ground(x, z); art.box(x, y + .7, z, .18, 1.6, .18, '#5a3a22', 'wood'); art.box(x, y + 1.6, z, .5, .5, .5, '#3a2a1a', 'metal'); art.glow(x, y + 1.6, z, .36, .36, .54, '#ffd27a'); }
    // the god's other hand, curled round a last offering in the quiet corner behind the skull
    for (let f = 0; f < 4; f++) { const x = 29 + f * 3.3, k = [[x, -.3, -30], [x + .4, 2.6, -34], [x + .5, 4.2, -38.6], [x + .3, 2.2, -41.6]]; for (let i = 0; i < 3; i++) long(k[i], k[i + 1], 1.1 - i * .18); }
    K.paintRing(34.6, 0, -37, 3.4, '#e8b84a', 24, .3, .18, true); art.sparkle(34.6, 1, -37, 3, ['#ffd27a', '#ffffff'], 3, .6);
    // the marrow nook's glow
    for (let i = 0; i < 9; i++) art.glow(33 + hash(i, 2) * 7, -5.4 + hash(2, i) * .5, -14.3 + (i % 2) * .1, .26, .5 + hash(i, 1) * .8, .26, '#ff9a5a');
    // old bones, pebbles and dry brush over the sand
    const calm = clearOf([[-12, 20, 8], [22, 16, 8], [14, -18, 8], [-14, -30, 6], [-34, 30, 5], [-30, -6, 5]], 3);
    scatter(art, 31, 640, [-40, -40, 40, 40], -.5, 17, calm, (x, z, y, i) => {
      const k = hash(i, 17);
      if (k < .2) { art.box(x, y + .1, z, .9 + k * 3, .18, .2, bn, 'bone', 0, i); art.box(x + Math.cos(i) * (.5 + k * 1.5), y + .12, z - Math.sin(i) * (.5 + k * 1.5), .34, .26, .34, bnD, 'bone', 0, i); }
      else if (k < .45) for (let j = 0; j < 4; j++) art.box(x + Math.sin(j * 2.2) * .16, y + .18, z + Math.cos(j * 2.2) * .16, .06, .4 + (j % 3) * .12, .06, j % 2 ? '#8a7a40' : '#a89050', 'leaf', 0, j, Math.sin(j) * .35);
      else art.box(x, y + .07, z, .2 + k * .3, .14, .2 + hash(i, 12) * .3, k > .8 ? '#f4d8a8' : '#8a5c3c', 'stone', 0, k * 9);
    });
    for (const [x, y, z, r] of [[-12, 1, 20, 8], [22, 9, 16, 8], [14, 17, -18, 8], [-30, 11, -6, 7]]) art.sparkle(x, y, z, r, ['#f0d8a8', '#ffffff'], 1, .2);
  };
  return map;
})();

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
  // the doorway to the kitchen as it was stands on its own little annex, so that its gate cannot be walked round
  P.deck(22, 16, -1.5, 4, 4, { skin: 'upside', hold: 'none' });
  P.br('B-annex', [22, 16, 4.4], [22, 16, .2], { skin: 'upside', sag: 0 });
  P.add({ k: 'door', a: [22, 16, -2.2], ayaw: 0, b: [-12, 24, -13.8], byaw: PI, color: '#c89aff', alt: { flag: 'then', b: [33, 24, -16], byaw: -PI / 2 } });   // B - C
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
  P.walks['B-C'] = { kind: 'door', a: [22, 16, -2.2], from: [22, 16, .6] };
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
    arriveName: 'The folding stair', homeHint: 'Walk under the folded stair', feel: 'wacky', style: 'walkways',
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
    gates: [{ id: 'g1', x: -1.8, y: 12, z: -7.9, w: 3, yaw: Math.atan2(-2.4, -3.8), needs: ['a', 'b'], any: true }, { id: 'g2', x: 6, y: 12, z: -8.8, w: 3, yaw: 0, needs: ['c'] }, { id: 'g3', x: -4, y: 34, z: -34.1, w: 3, yaw: Math.atan2(18, 7), needs: ['c'] },
      { id: 'g4', x: 22, y: 16, z: 2.3, w: 3, yaw: 0, needs: ['a', 'b'], any: true }, { id: 'g5', x: -7.6, y: 12, z: -4.9, w: 4.6, yaw: Math.atan2(5.8, 2.6), needs: ['a', 'b'], any: true } ],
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
    stub(0, 8, 36, 12, 8, lavD); stub(-26, 0, 14, 16, 14, lavD); stub(26, 16, 12, 14, 16, '#4a6a90'); stub(-18, 24, -20, 18, 14, '#8a4a38'); stub(12, 34, -30, 10, 10, '#a898c0'); stub(-34, 16, -24, 10, 10, '#a898c0'); stub(2, 12, -5.6, 5, 4, lavS); stub(-40, 0, 18, 5, 5, '#a86838'); stub(31, 24, -16, 6, 6, '#a86838'); stub(22, 16, -1.5, 4, 4, '#4a6a90');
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
