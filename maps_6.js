// Packet 6 of the story map catalog: shrine, river_falls, shadow_citadel, clock, eyes, mammoth.
// Each map is data for layers.js plus art(a). `walks` and `tour` are only for the headless walk test.
import { surfacesAt } from './layers.js';

const TAU = Math.PI * 2, PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

/* ================= building the floors ================= */
// every link also records the line a goblin walks along it
function plan() {
  const pieces = [], walks = {};
  const add = p => { pieces.push(p); return p; };
  const P = {
    pieces, walks, add,
    deck: (x, y, z, w, d, o = {}) => add({ k: 'deck', x, y, z, w, d, ...o }),
    disc: (x, y, z, r, o = {}) => add({ k: 'disc', x, y, z, r, ...o }),
    room: (x, y, z, w, d, o = {}) => add({ k: 'room', x, y, z, w, d, ...o }),
    st(name, pts, o = {}) { walks[name] = { pts }; return add({ k: 'stairs', pts, w: 3, ...o }); },
    br(name, a, b, o = {}) { walks[name] = { pts: [a, b] }; return add({ k: 'bridge', a, b, w: 3, sag: 0, ...o }); },
    pa(name, pts, o = {}) { walks[name] = { pts }; return add({ k: 'path', pts, w: 3, ...o }); },
    sp(name, o) {                                        // a spiral round (x, z)
      const s = { k: 'helix', w: 3, a0: 0, flat: .25, ...o }, dir = Math.sign(s.sweep);
      // run a little past both ends, flat, so the whole width of the first and last steps rests on the floors they join
      const lead = .35; s.a0 -= dir * lead; s.sweep += dir * lead * 2; s.flat += lead;
      const total = Math.abs(s.sweep), n = Math.ceil(total * s.r / 1.4);
      walks[name] = { pts: Array.from({ length: n + 1 }, (_, i) => {
        const f = lead + (total - lead * 2) * i / n, a = s.a0 + f * dir, y = s.y0 + (s.y1 - s.y0) * clamp((f - s.flat) / Math.max(.001, total - 2 * s.flat), 0, 1);
        return [s.x + Math.sin(a) * s.r, y, s.z + Math.cos(a) * s.r];
      }) };
      return add(s);
    },
    lad(name, o) { walks[name] = { kind: 'ladder', ...o }; return add({ k: 'ladder', ...o }); },
    zip(name, a, b, o = {}) { walks[name] = { kind: 'zip', a, b }; return add({ k: 'zip', a, b, ...o }); },
    lift(name, o) { walks[name] = { kind: 'lift', ...o }; return add({ k: 'lift', mode: 'call', speed: 4, ...o }); },
    mov(name, o, from, to) { walks[name] = { kind: 'mov', piece: o, from, to }; return add(o); },
    // shaped arenas: stepped corners, or a toothed wheel (no teeth where a way leaves: `skip` in degrees)
    chamfer(x, y, z, w, d, c, o = {}) { const { hold, ...q } = o; P.deck(x, y, z, w, d - 2 * c, q); P.deck(x, y, z, w - c, d - c, q); P.deck(x, y, z, w - 2 * c, d, o); },
    gear(x, y, z, r, n, skip, o = {}) {
      const { hold, ...q } = o;
      P.disc(x, y, z, r, o);
      for (let i = 0; i < n; i++) { const an = i / n * TAU; if (skip.every(g => Math.abs(Math.atan2(Math.sin(an - g * PI / 180), Math.cos(an - g * PI / 180))) > .42)) P.deck(x + Math.sin(an) * (r + .3), y, z + Math.cos(an) * (r + .3), 2, 1.8, { ...q, yaw: an, hold: 'none' }); }
    },
    // archways spanning a walk at these fractions of its length (tunnels of gates on the long ways)
    arches(name, us, o = {}) {
      const L_ = walks[name].pts, seg = L_.slice(1).map((q, i) => Math.hypot(q[0] - L_[i][0], q[2] - L_[i][2])), total = seg.reduce((p, q) => p + q, 0), got = [];
      for (const u of us) {
        let d = total * u, i = 0;
        while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
        const A = L_[i], B = L_[i + 1], f = d / seg[i];
        // a stair is flat for a stride at each corner, so take the height a little way in
        const g = clamp((d - 1) / Math.max(.1, seg[i] - 2), 0, 1);
        const p = { k: 'arch', x: A[0] + (B[0] - A[0]) * f, y: A[1] + (B[1] - A[1]) * g - .1, z: A[2] + (B[2] - A[2]) * f, yaw: Math.atan2(B[0] - A[0], B[2] - A[2]), w: 3.4, h: 5.4, t: .5, ...o };
        add(p); got.push(p);
      }
      return got;
    },
    // a solid thing standing on a floor: what you bump into (the art draws it)
    bump(x, y, z, w, h, d) { return add({ k: 'block', x, z, y0: y, y1: y + h, w, d, hide: true }); }
  };
  return P;
}
const site = (x, y, z, w, d) => ({ x, y, z, w, d });
function marksOf(sites, gateIn, gateOut) {
  const m = { gate_in: gateIn, gate_out: gateOut };
  for (const [k, q] of Object.entries(sites)) m['q_' + k] = [q.x, q.y, q.z];
  return m;
}
const terracesOf = sites => ['a', 'b', 'c'].map((k, i) => ({ id: 't' + (i + 1), x: sites[k].x, y: sites[k].y, z: sites[k].z, w: sites[k].w, d: sites[k].d }));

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
    spark(x, y, z, c, ry = 0, s = .12) { a.glow(x, y + .02, z, s, .02, s, c, 0, ry, 0); },
    // inlaid rings, spokes and scattered litter: flat, so they may lie on the calm middle of a site
    hoop(x, y, z, r, c, wide = .28, gap = 0, lift = .022) { const n = Math.max(10, Math.round(r * 4.2)), len = TAU * r / n * (gap ? .55 : 1.04); for (let i = 0; i < n; i++) { const an = i / n * TAU; K.decal(x + Math.sin(an) * r, y, z + Math.cos(an) * r, len, wide, c, an, lift + (i % 2) * .002); } },
    spokes(x, y, z, r0, r1, n, c, wide = .22, turn = 0) { for (let i = 0; i < n; i++) { const an = turn + i / n * TAU, r = (r0 + r1) / 2; K.decal(x + Math.sin(an) * r, y, z + Math.cos(an) * r, wide, r1 - r0, c, an, .028); } },
    litter(x, y, z, w, d, cols, n, size = .3, seed = 1) { for (let i = 0; i < n; i++) { const k = hash(seed, i), q = size * (.5 + hash(i, seed, 2)); K.decal(x + (hash(i, seed) - .5) * w, y, z + (hash(seed, i, 5) - .5) * d, q, q * (.4 + k * .6), cols[i % cols.length], k * 6, .012 + (i % 5) * .002); } },
    // the rock (ice, earth) under a floor: rings of blocks with a core, narrowing as it goes down
    crag(x, z, w, d, top, bot, cols, kind = 'stone', o = {}) {
      const step = o.step ?? 3, taper = o.taper ?? .22, H = top - bot;
      for (let y = top, n = 0; y > bot; y -= step, n++) {
        const k = 1 - taper * (top - y) / H, hw = w / 2 * k, hd = d / 2 * k, hh = Math.min(step, y - bot) + .06, cy = y - hh / 2 + .03;
        const per = Math.max(4, Math.round((hw + hd) * 4 / 4.3));
        for (let i = 0; i < per; i++) {
          const u = (i + (n % 2) * .5) / per * 4, side = u | 0, f = u - side - .5, r = hash(x + i, y, z);
          const px = x + (side === 0 ? f * 2 * hw : side === 2 ? -f * 2 * hw : side === 1 ? hw - 1 : -hw + 1);
          const pz = z + (side === 1 ? f * 2 * hd : side === 3 ? -f * 2 * hd : side === 0 ? -hd + 1 : hd - 1);
          K.box(px, cy - r * .2, pz, 2.2 + r * 1.3, hh, 2.2 + hash(r, i) * 1.3, cols[(i + n) % cols.length], kind, (r - .5) * .5);
        }
        if (hw > 2.4 && hd > 2.4) K.box(x, cy, z, hw * 2 - 2.6, hh - .1, hd * 2 - 2.6, cols[n % cols.length], kind);
      }
    },
    post(x, z, y0, y1, w, c, kind = 'stone') { for (let y = y0; y < y1; y += 3) { const h = Math.min(3, y1 - y); K.box(x, y + h / 2, z, w, h + .04, w, c, kind); } },
    // the thing a spiral winds round, so a climb is never a loop round empty air
    core(x, z, r, y0, y1, cols, kind, band, glowC) {
      for (let y = y0, n = 0; y < y1; y += 2.4, n++) { const h = Math.min(2.4, y1 - y) + .04, w = r * (n % 2 ? 1.55 : 1.75); K.box(x, y + h / 2, z, w, h, w, cols[n % cols.length], kind); K.box(x, y + h / 2, z, w * .98, h - .03, w * .98, cols[(n + 1) % cols.length], kind, PI / 4); if (n % 3 === 1) { K.box(x, y + h, z, w * 1.22, .34, w * 1.22, band, 'metal', PI / 8); if (glowC) for (let i = 0; i < 4; i++) { const an = i * PI / 2 + n; K.glow(x + Math.sin(an) * w * .62, y + h - .6, z + Math.cos(an) * w * .62, .3, .6, .3, glowC, an); } } }
    },
    // a round keep, gear drum or tower standing under a round floor
    drum(x, z, r, top, bot, cols, kind) {
      for (let y = top, n = 0; y > bot; y -= 3.4, n++) { const h = Math.min(3.4, y - bot) + .05, m = 14; for (let i = 0; i < m; i++) { const an = (i + (n % 2) * .5) / m * TAU; K.box(x + Math.sin(an) * (r - .7), y - h / 2 + .02, z + Math.cos(an) * (r - .7), r * .48, h, 1.3, cols[(i + n) % cols.length], kind, an); } }
    },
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
   6  The Lantern Moon Shrine: a night temple on a hill round a moon pond
   ================================================================================================ */
const shrine = (() => {
  const P = plan();
  const stone = { skin: 'temple' }, wood = { skin: 'walk' }, red = { skin: 'lacquer' };
  P.deck(0, 0, 36, 10, 8, { skin: 'temple', hold: 'pillar' });                          // S  torii steps
  P.chamfer(-20, 4, 14, 16, 14, 2, { ...stone, hold: 'pillar' });                        // A  bell yard, stepped corners
  P.deck(-33.6, 6, 12, 5, 8, { ...red, hold: 'pillar' });                                 //    and the bell dais above it
  P.st('A-bell', [[-27.6, 4, 10.5], [-31.3, 6, 10.5]], { ...stone, w: 2.6, under: 'solid' });
  P.deck(22, 4, 10, 16, 16, { skin: 'gravel', hold: 'pillar' });                        // B  mirror garden
  P.disc(-4, 12, -16, 9.3, { ...stone, hold: 'none' });                                  // C  the round moon terrace
  P.disc(-4, 24, -33, 4.5, { ...red, hold: 'none' });                                   // T  pagoda top
  P.room(32, -2, -18, 9, 9, { skin: 'cave', roof: 'cave', h: 4, doors: [{ side: 's', w: 3 }, { side: 'w', w: 3 }, { side: 'n', w: 2.4, h: 2.6 }] });   // H grotto
  P.disc(2, 0, 10, 5.2, { skin: 'mossy', hold: 'pillar' });                             // P  moon-pond isle
  P.deck(-32, 12, -18, 10, 10, { ...wood, hold: 'pillar' });                            // X  writing pavilion

  P.st('S-A', [[-5, 0, 36], [-20, 0, 36], [-20, 4, 21]], { ...stone, under: 'solid' });
  P.st('S-B', [[5, 0, 36], [22, 0, 36], [22, 4, 18]], { ...stone, under: 'solid' });
  P.br('A-P', [-12, 4, 10], [-3, 0, 10], { ...red, sag: .1 });
  P.st('P-B', [[6.2, 0, 13], [10, 0, 13], [10, 4, 2.5], [14, 4, 2.5]], wood);
  P.st('A-C', [[-18, 4, 7], [-18, 12, -12], [-12, 12, -12]], { ...stone, under: 'open' });
  P.st('B-C', [[20, 4, 2], [20, 12, -14], [4, 12, -14]], wood);
  // P-C: a causeway to the foot of the cliff, and a ladder the moon lantern lets down
  P.br('P-foot', [2, 0, 5], [2, 0, -3.5], { ...wood, sag: -.2, w: 3 });
  P.deck(2, 0, -5.4, 4, 3.8, { skin: 'mossy', hold: 'pillar' });
  P.deck(2, 12, -9.1, 3, 2.2, { ...stone, hold: 'none' });
  P.lad('P-C', { x: 2, z: -7.6, y0: 0, y1: 12, yaw: 0, style: 'rope', when: { flag: 'moonlamp' } });
  P.sp('C-T', { x: -4, z: -33, r: 7.75, y0: 12, y1: 24, sweep: 3 * PI, ...red, look: 'stairs' });
  P.deck(-4, 24, -38.4, 3, 2.4, { ...red, hold: 'none' });
  P.zip('T-X', [-7.6, 24, -33], [-29, 12, -20], { shortcut: true });
  P.pa('C-X', [[-10.8, 12, -19.5], [-14, 12, -19.5], [-18.5, 12, -23.5], [-24, 12, -18], [-27, 12, -18]], { ...red, hold: 'pillar' });
  P.st('X-A', [[-29.5, 12, -13], [-29.5, 4, 4], [-26.6, 4, 8.8]], { ...wood, shortcut: true, when: { flag: 'drawer', on: true } });
  P.st('B-H', [[30, 4, 6], [34, 4, 6], [34, -2, -13.5]], { ...stone, under: 'open' });
  P.pa('H-S', [[27.5, -2, -18], [23.5, -2, -13], [25.5, -2, 6], [16.5, -2, 22], [9, 0, 30], [4.9, 0, 33.5]], { ...wood, hold: 'pillar', shortcut: true });
  // secrets: the moon-view ledge behind the pagoda, the crow ledge over the pond, the frog cellar
  P.br('C-moon', [4, 12, -20], [13, 12, -29], { ...wood, w: 2.6, sag: .2 });
  P.disc(14.5, 12, -31, 2.8, { skin: 'mossy', hold: 'pillar' });
  P.st('A-crow', [[-28, 4, 18], [-33, 4, 18], [-33, 7, 27]], { ...wood, w: 2.6 });
  P.deck(-33, 7, 29.6, 5, 5.2, { skin: 'mossy', hold: 'pillar' });
  P.st('H-frog', [[32, -2, -22.5], [32, -2, -26], [32, -4, -33]], { ...stone, w: 2.4, under: 'open' });
  P.deck(32, -4, -35.6, 6, 5.2, { skin: 'mossy', hold: 'pillar' });

  const wallB = (a, b, at, w = 3) => P.add({ k: 'wall', a, b, h: 3.6, t: .5, skin: 'lacquer', doors: at === null ? [] : [{ at, w, h: 3 }] });
  wallB([23, 4, 2.4], [30, 4, 2.4], 3.5); wallB([14.3, 4, 5.4], [14.3, 4, 17.7], 5.8, 3.6); wallB([14.3, 4, 17.7], [19, 4, 17.7], null); wallB([25, 4, 17.7], [29.8, 4, 17.7], 2.4, 2); wallB([29.8, 4, 8.4], [29.8, 4, 17.7], 4.6, 2.6);
  // lantern pillars round the moon terrace
  const pillars = [0, -28, -90, -150, 150].map(d => [-4 + Math.sin(d * PI / 180) * 8.45, -16 + Math.cos(d * PI / 180) * 8.45]);
  for (const [x, z] of pillars) P.bump(x, 12, z, .8, 3, .8);
  // tunnels of torii gates on the long ways
  const torii = [...P.arches('S-A', [.52, .63, .74], { style: 'wood' }), ...P.arches('S-B', [.52, .63, .74], { style: 'wood' }), ...P.arches('H-S', [.2, .28, .36, .44, .52], { style: 'wood', h: 3.5 }), ...P.arches('B-H', [.62, .76], { style: 'wood' }), ...P.arches('C-X', [.5], { style: 'wood' })];

  const sites = {
    a: site(-20, 4, 14, 16, 14), b: site(22, 4, 10, 16, 16), c: site(-4, 12, -16, 16, 16), top: site(-4, 24, -33, 6, 6),
    lm: site(-4, 12, -23, 3, 2), hide: site(32, -2, -18, 6, 6), npc: site(3.2, 0, 33.6, 2, 2), s0: site(-11.5, 4, 10, 1, 1), s1: site(-2.8, 0, 10, 1, 1)
  };
  sites.s0.y = 3.6; sites.s1.y = 0;
  const map = {
    id: 'shrine', name: 'The Lantern Moon Shrine', line: 'Ask the moon to supper. Ask nicely.', cast: 'shrine', hazard: null,
    theme: { sky: ['#030718', '#31528c'], fog: [46, 150], sun: '#cdd8ff', light: [.66, .72, 1], air: ['#ffb0c8', '#ffd27a'], abyss: { type: 'dark', colors: ['#060c22', '#0e1a3a', '#8ab0ff'] } },
    floorY: -12,
    palette: { top: '#8c96ac', side: '#4c5470', under: '#2c3252', trim: '#d8d0c8', pattern: 'stone' },
    skins: {
      temple: { top: '#8c96ac', side: '#4c5470', under: '#2c3252', trim: '#c8cce0', pattern: 'stone' },
      walk: { top: '#9a6a48', side: '#5c3a30', under: '#3a2430', trim: '#e8b878', pattern: 'wood' },
      lacquer: { top: '#a43a30', side: '#6a2430', under: '#3a1420', trim: '#ffd27a', pattern: 'wood', roof: '#2a3450' },
      gravel: { top: '#c8c4b4', side: '#5c5c6c', under: '#34364c', trim: '#e8e4d8', pattern: 'sand' },
      mossy: { top: '#5a8a62', side: '#3c5a50', under: '#243a3c', trim: '#a8d89a', pattern: 'leaf' },
      cave: { top: '#5c6478', side: '#3a3e58', under: '#262a40', trim: '#8ab0c8', pattern: 'stone', wall: '#4a5070' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [-12.5, 4, 10], 'A-P', [2, 0, 10], 'P-B', '@b', [20, 4, 2.6], 'B-C', '@c', [-4, 12, -23], 'C-T', [-4, 24, -37], '@top', 'T-X', [-28, 12, -19.5], '~C-X', [-9, 12, -15.5], '~A-C', '~S-A'],
    start: [0, 0, 36], exit: [-32, 12, -18],
    flags: ['moonlamp', 'drawer', 'lamp1', 'lamp2', 'lamp3'],
    switches: [
      { flag: 'moonlamp', k: 'brazier', at: [4.6, 0, 7.4], mode: 'once' },
      { flag: 'drawer', k: 'lever', at: [-35.6, 12, -14.6], mode: 'once' },
      { flag: 'lamp1', k: 'brazier', at: [-25.6, 4, 9], mode: 'timed', secs: 25 },
      { flag: 'lamp2', k: 'brazier', at: [28.6, 4, 16], mode: 'timed', secs: 25 },
      { flag: 'lamp3', k: 'brazier', at: [-10.4, 12, -10], mode: 'timed', secs: 25 }
    ],
    volumes: [{ k: 'dark', x: 0, y: -10, z: 0, w: 90, h: 56, d: 90, ambient: .55 }],
    lights: [
      { at: [6.4, 1.1, 38.6], r: 12 }, { at: [-6.4, 1.1, 38.6], r: 12 }, { at: [-28.8, 5.1, 21.8], r: 12 }, { at: [-11.3, 5.1, 6.3], r: 12 }, { at: [31, 5.1, 19], r: 12 }, { at: [13.2, 5.1, 19], r: 12 }, { at: [-4.4, 1.1, 14.6], r: 11 },
      { at: [-13, 13.1, -7], r: 12 }, { at: [5, 13.1, -7], r: 12 }, { at: [-4, 27.4, -33], r: 13 }, { at: [-37.8, 13.1, -12.2], r: 11 }, { at: [-26.2, 13.1, -23.8], r: 11 }, { at: [37.3, -.9, -12.8], r: 10 }, { at: [14, 15, -31], r: 6 },
      { at: [-23, 6, 11], r: 13, flag: 'lamp1' }, { at: [25, 6, 12], r: 13, flag: 'lamp2' }, { at: [-8, 14, -13], r: 14, flag: 'lamp3' }, { at: [2, 2, 4], r: 14, flag: 'moonlamp' },
      { at: [0, .9, 39], r: 7, carry: true }
    ],
    checkpoints: [[0, 0, 36], [-20, 4, 14], [22, 4, 10], [2, 0, 10], [-4, 12, -16], [-4, 24, -33], [-32, 12, -18]],
    sites, graph: 'a+b > c > top', gates: [{ id: 'g1', x: -4, y: 12, z: -25.4, w: 3, yaw: 0, needs: ['c'] }, { id: 'g2', x: 20, y: 8.41, z: -6, w: 3, yaw: 0, needs: ['a', 'b'] }],
    marks: marksOf(sites, [0, 0, 39.4], [-35.4, 12, -20.5]),
    portals: { in: { x: 0, y: 0, z: 39.4, yaw: PI }, out: { x: -35.4, y: 12, z: -20.5, yaw: PI / 2 } },
    terraces: terracesOf(sites),
    zones: [
      { x: 0, y: 0, z: 35, r: 5.5, yaw: null, pitch: .2, dist: 10.5 },
      { x: 2, y: 0, z: 10, r: 5, yaw: null, pitch: .56, dist: 9 },
      { x: -4, y: 12, z: -20, r: 5, yaw: null, pitch: .5, dist: 9 }
    ],
    secrets: [[14.5, 12, -31], [-33, 7, 30], [32, -4, -36]],
    chests: [[34.6, -2, -20.6], [-1.6, 24, -34.5], [-1.8, 0, 12.8], [-35, 12, -21.6]],
    props: ['stone frog', 'paper lantern string', 'bamboo clump', 'raked gravel spiral', 'koi under glass', 'five-roof pagoda'],
    mechanic: { id: 'dark_lanterns', family: 'darkness' },
    find: { id: 'frog_chimes', name: 'The Frog Chimes', at: [32, -4, -35], r: 2, v: 'HIT', p: { order: true, targets: [{ x: 29.8, y: -4, z: -33.9 }, { x: 29.8, y: -4, z: -37.4 }, { x: 34.2, y: -4, z: -37.4 }, { x: 34.2, y: -4, z: -33.9 }] } },
    arrive: { style: 'walk', name: '', prop() {} },
    leave: { style: 'walk', name: 'The home gate', hint: 'Walk under the paper lanterns', prop() {} }
  };
  map.art = a => {
    const K = painter(map, a), rock = ['#3c4464', '#333a58', '#465070'], earth = ['#2e3a4c', '#38465a', '#26324a'];
    const bamboo = ['#3a7a4a', '#2a6a3a', '#4a8a54'], red = '#b83a2e', dk = '#1c1018', warm = '#ffd27a';
    // the hill the temple stands on
    K.crag(-20, 14, 15, 13, 3.3, -12, rock); K.crag(22, 10, 15, 15, 3.3, -12, rock);
    K.crag(-4, -16, 15.4, 15.4, 11.3, -12, rock, 'stone', { taper: .05 }); K.crag(-32, -18, 9, 9, 11.3, -12, rock);
    K.crag(-14, -26, 12, 14, 8, -12, earth, 'stone', { taper: -.25 }); K.crag(12, -24, 10, 12, 6, -12, earth, 'stone', { taper: -.3 });
    K.crag(0, 36, 9, 7, -.7, -12, earth); K.crag(32, -18, 11, 11, -2.7, -12, earth, 'stone', { taper: -.3 });
    // slim crags with pines standing out of the dark
    for (let i = 0; i < 26; i++) {
      const x = -44 + hash(i, 3) * 88, z = -40 + hash(i, 7) * 80, h = 6 + hash(i, 1) * 9;
      if (Math.abs(x) < 28 && z > -28 && z < 28) continue;
      for (let k = 0; k < 3; k++) K.box(x, -12 + h * (k + .5) / 3, z, 3.6 - k * .9, h / 3 + .06, 3.4 - k * .85, earth[(i + k) % 3], 'stone', k * .5 + i);
      for (let k = 0; k < 3; k++) K.box(x, -11.6 + h + k * .8, z, 2.8 - k * .8, .6, 2.8 - k * .8, k % 2 ? '#24503c' : '#1c4434', 'leaf', k * .7);
    }

    /* the five-roof pagoda, the thing you see first */
    const px = -4, pz = -33;
    for (let y = -12; y < 23.3; y += 2.5) { const h = Math.min(2.5, 23.3 - y); K.box(px, y + h / 2, pz, 6, h, 6, y % 5 ? '#8a3a34' : '#9a4438', 'wood'); K.box(px, y + h / 2, pz, 6, h - .02, 6, '#7a3030', 'wood', PI / 4); }
    for (let y = 0; y < 23; y += 4) for (const [dx, dz] of [[0, 3.1], [3.1, 0], [-3.1, 0]]) { K.glow(px + dx, y + 1, pz + dz, dx ? .12 : 2.2, 2, dz ? .12 : 2.2, warm); K.box(px + dx * 1.3, y + 2.6, pz + dz * 1.3, dx ? 1.4 : 4.6, .3, dz ? 1.4 : 4.6, '#38466c', 'roof'); }
    const roof = (y, r) => {
      for (const yaw of [0, PI / 4]) { K.box(px, y, pz, r * 1.62, .34, r * 1.62, '#2c3858', 'roof', yaw); K.box(px, y + .36, pz, r * 1.24, .4, r * 1.24, '#38466c', 'roof', yaw); }
      for (let i = 0; i < 8; i++) { const an = i * PI / 4; K.box(px + Math.sin(an) * r * .98, y + .3, pz + Math.cos(an) * r * .98, .5, .5, .5, '#c8a85a', 'metal', an); K.glow(px + Math.sin(an) * r, y - .5, pz + Math.cos(an) * r, .34, .55, .34, i % 2 ? warm : '#ff8a6a', an); }
    };
    roof(7, 5.6); roof(15, 5.4); roof(29.2, 6.6); roof(32.6, 5); roof(35.6, 3.4);
    for (let i = 0; i < 4; i++) { const an = PI / 4 + i * PI / 2; K.post(px + Math.sin(an) * 5.2, pz + Math.cos(an) * 5.2, 23.4, 29.2, .42, red, 'wood'); }
    for (let y = 36; y < 41; y += .9) K.glow(px, y, pz, .5 - (y - 36) * .06, .5, .5 - (y - 36) * .06, warm);

    /* the low huge moon behind it */
    const mx = -4, my = 27, mz = -60, R = 13;
    for (let i = -6; i <= 6; i++) { const w = 2 * Math.sqrt(Math.max(1, R * R - (i * 2) * (i * 2))); a.glow(mx, my + i * 2, mz - (Math.abs(i) % 2) * .2, w, 2.04, 2, i > 3 ? '#fffaea' : '#fff0cc'); }
    for (const [dx, dy, s] of [[-5, 4, 3.4], [4, -2, 2.6], [1, 6, 1.8], [-2, -6, 2.2], [6, 4, 1.5]]) a.glow(mx + dx, my + dy, mz + 1.2, s, s * .8, .3, '#e8d4a8');
    for (let i = 0; i < 9; i++) { const x = -52 + i * 13, h = 9 + hash(i, 4) * 15, z = -66 - (i % 2) * 6; for (let k = 0; k < 5; k++) a.far(x + (hash(i, k) - .5) * 2, -12 + h * (k + .5) / 5, z + k * .1, 17 - k * 3.6, h / 5 + .1, 3, k === 4 ? '#3a5488' : k % 2 ? '#16264c' : '#1a2c54', 'stone'); }

    // moon gate posts and stone lamps, standing just off the walks
    const lamp = (x, y, z) => { K.post(x, z, y - 9, y + .4, .7, '#6a7088'); K.box(x, y + .6, z, 1.1, .3, 1.1, '#8a90a8', 'stone'); K.glow(x, y + 1.1, z, .7, .7, .7, warm); K.box(x, y + 1.6, z, 1.3, .24, 1.3, '#6a7088', 'stone'); K.box(x, y + 1.85, z, .6, .3, .6, '#6a7088', 'stone'); };
    for (const [x, y, z] of [[6.4, 0, 38.6], [-6.4, 0, 38.6], [-28.8, 4, 21.8], [-11.3, 4, 6.3], [31, 4, 19], [13.2, 4, 19], [-13, 12, -7], [5, 12, -7], [-37.8, 12, -12.2], [-26.2, 12, -23.8], [37.3, -2, -12.8], [-4.4, 0, 14.6]]) { lamp(x, y, z); a.fire && K.clear(x, y + 1.1, z, .5, .5, .5) && a.sparkle(x, y + 1.3, z, .3, [warm, '#fff0c8'], 1.2, .4); }
    // paper lantern strings
    const strung = (p, q, n) => K.string(p, q, n, 1.1, (x, y, z, i) => { K.glow(x, y, z, .46, .6, .46, ['#ff8a6a', warm, '#ffb0c8'][i % 3]); K.box(x, y + .42, z, .2, .2, .2, dk); K.box(x, y - .42, z, .2, .2, .2, dk); K.box(x, y + .62, z, .9, .05, .06, dk); });
    strung([-28, 9, 21], [-12, 9, 21], 9); strung([14, 9, 18], [30, 9, 18], 9); strung([-12, 17, -8.6], [4, 17, -8.6], 9); strung([-12, 9, 7.4], [-3, 5, 7.4], 5); strung([-27, 17, -22], [-12, 17, -22], 8);
    // bamboo clumps at the rims
    const clump = (x, z, y0, y1, n, seed) => { for (let i = 0; i < n; i++) { const bx = x + (hash(seed, i) - .5) * 3, bz = z + (hash(i, seed) - .5) * 3, top = y1 - hash(i, 2, seed) * 3; K.post(bx, bz, y0, top, .28, bamboo[i % 3], 'wood'); for (let y = y0 + 3.2; y < top; y += 3.2) K.box(bx, y, bz, .36, .12, .36, '#8ac070'); for (let q = 0; q < 3; q++) K.box(bx + (q - 1) * .4, top - .2 - q * .3, bz + .2, .9, .16, .34, bamboo[(i + q) % 3], 'leaf', q * 1.3, 0, .3); } };
    clump(-30.5, 6, -6, 10, 6, 1); clump(-31, 23, -8, 8.5, 7, 2); clump(34, 21, -8, 9, 7, 3); clump(10.5, 24, -10, 4, 6, 4); clump(-9, 28, -10, 4.5, 6, 5); clump(38.5, -4, -10, 3, 6, 6); clump(40, -25, -12, 4, 8, 7); clump(-41, -6, -8, 15, 9, 8); clump(9, -30, 0, 11, 5, 9); clump(-22, -30, 6, 18, 7, 10);
    // floors: a moon inlaid in the bell yard, rings round the gong, petals everywhere
    K.hoop(-20, 4, 14, 5.2, '#d8d4c0', .34); K.hoop(-20, 4, 14, 3.9, '#6a7496', .5); K.spokes(-20, 4, 14, 4.2, 5, 16, '#6a7496', .3);
    for (let dz = -2.7; dz <= 2.7; dz += .4) {
      const w = Math.sqrt(Math.max(0, 7.8 - dz * dz)), cut = Math.sqrt(Math.max(0, 5.6 - (dz + .3) * (dz + .3))), l = -w, rr = cut ? Math.min(w, 1.2 - cut) : w;
      if (rr - l > .2) K.decal(-20 + (l + rr) / 2, 4, 14 + dz, rr - l, .41, '#f4ecd0', 0, .034);
      if (cut && w > 1.2 + cut + .2) K.decal(-20 + (1.2 + cut + w) / 2, 4, 14 + dz, w - 1.2 - cut, .41, '#f4ecd0', 0, .034);
    }
    K.hoop(-4, 12, -16, 5.6, '#b8903a', .26); K.hoop(-4, 12, -16, 4.1, '#d8d0c0', .16, 1); K.hoop(-4, 12, -16, 2.4, '#b8903a', .26); K.spokes(-4, 12, -16, 2.6, 5.4, 8, '#8a6a3a', .2, PI / 8);
    K.litter(0, 0, 36, 9, 7, ['#ffb0c8', '#ffd0dc'], 26, .24, 3); K.litter(-20, 4, 14, 15, 13, ['#ffb0c8', '#ffd0dc', '#e890b0'], 24, .26, 4); K.litter(-4, 12, -16, 15, 15, ['#ffb0c8', '#ffd0dc'], 18, .26, 5); K.litter(2, 0, 10, 6, 6, ['#8ad89a', '#ffd0dc'], 30, .26, 6);
    // the pond: stone rim, lily pads, the moon's reflection and koi under the glass-still water
    for (let i = 0; i < 22; i++) { const an = i / 22 * TAU, x = 2 + Math.sin(an) * (8 + hash(i) * 3), z = 10 + Math.cos(an) * (8 + hash(i, 1) * 2.4); K.box(x, -1.05, z, .8 + hash(i, 2) * .7, .05, .8, i % 3 ? '#3a8a5a' : '#2a7048', 'leaf', hash(i, 5) * 3); if (i % 7 === 0) K.glow(x + .2, -.9, z, .3, .24, .3, '#ffb0d8', .7); }
    for (let i = -3; i <= 3; i++) K.glow(2 + i * .1, -1.02 + Math.abs(i) * .001, 2.2 + i * .55, 3.4 - Math.abs(i) * .7, .02, .4, '#fff0cc');
    for (let k = 0; k < 5; k++) {
      const g = a.group(2, -1.4, 10, (b, l) => { const c = ['#ff8a3a', '#fff4e8', '#ff5a3a', '#ffd23a', '#fff4e8'][k]; l.box(0, 0, 0, .34, .18, .95, c); l.box(0, 0, -.62, .5, .08, .3, c); l.box(.04, .1, .2, .18, .04, .26, '#d83a2a'); });
      a.anim((dt, t) => { const an = t * (.25 + k * .03) * (k % 2 ? 1 : -1) + k * 1.3, r = 6.4 + k * .7; g.position.set(2 + Math.sin(an) * r, -1.25, 10 + Math.cos(an) * r); g.rotation.y = an + (k % 2 ? PI / 2 : -PI / 2); });
    }
    // bell yard: the great bronze bell hangs over the west rim
    for (const z of [7.3, 16.7]) K.post(-34, z, -4, 14.4, .8, red, 'wood');
    K.box(-34, 14.6, 12, 1, .7, 11.4, dk, 'wood'); K.box(-34, 15.2, 12, 1.6, .5, 13, red, 'wood'); K.box(-34, 13.9, 12, .5, .8, .5, '#8a6a2a', 'metal');
    for (let i = 0; i < 4; i++) K.box(-34, 13.2 - i * .75, 12, 1.7 + i * .34, .78, 1.7 + i * .34, i % 2 ? '#b8903a' : '#a87c30', 'metal');
    K.hoop(-33.6, 6, 12, 1.8, '#ffd27a', .24);
    // the torii in vermilion, and the moon terrace's lanterns
    for (const g of torii) {
      const c = Math.cos(g.yaw), n = Math.sin(g.yaw);
      for (const e of [-1, 1]) a.box(g.x + c * e * 2.1, g.y + g.h / 2, g.z - n * e * 2.1, .92, g.h, .62, red, 'wood', 0, g.yaw, 0);
      a.box(g.x, g.y + g.h + .95, g.z, 6.6, .46, .72, red, 'wood', 0, g.yaw, 0); a.box(g.x, g.y + g.h + 1.32, g.z, 7, .28, .86, dk, 'wood', 0, g.yaw, 0);
      for (const e of [-1, 1]) a.glow(g.x + c * e * 1.2, g.y + g.h - .35, g.z - n * e * 1.2, .4, .55, .4, warm, 0, g.yaw, 0);
    }
    for (const [x, z] of pillars) { a.box(x, 13.1, z, .7, 2.2, .7, '#6a7088', 'stone'); a.glow(x, 14.55, z, .62, .7, .62, warm); a.box(x, 15.05, z, 1.1, .26, 1.1, '#3a4264', 'roof'); }
    // the long mirrors standing against the garden walls
    for (const z of [7.2, 9, 14.6, 16.2]) { a.box(14.62, 5.7, z, .1, 2.6, 1, '#d8b45a', 'metal'); a.glow(14.69, 5.7, z, .06, 2.3, .74, '#cfe8ff'); }
    for (const x of [24, 29]) { a.box(x, 5.7, 2.7, 1, 2.6, .1, '#d8b45a', 'metal'); a.glow(x, 5.7, 2.77, .74, 2.3, .06, '#cfe8ff'); }
    // the raked gravel spiral and the frogs round it
    for (let i = 0; i < 90; i++) { const t = i * .27, r = .8 + i * .07; K.decal(22 + Math.sin(t) * r, 4, 10 + Math.cos(t) * r, .7, .16, i % 2 ? '#9a9688' : '#a8a498', t + PI / 2, .018); }
    const frog = (x, y, z, yaw) => { K.post(x, z, y - 6, y - .1, 1.1, '#4c5470'); const g = '#6a9a78'; K.box(x, y + .3, z, .9, .6, .8, g, 'stone', yaw); K.box(x, y + .72, z, .7, .34, .5, g, 'stone', yaw); for (const s of [-1, 1]) { K.glow(x + Math.cos(yaw) * s * .24, y + .98, z - Math.sin(yaw) * s * .24, .18, .18, .18, '#ffe86a', yaw); K.box(x + Math.cos(yaw) * s * .5, y + .12, z - Math.sin(yaw) * s * .5, .34, .24, .7, g, 'stone', yaw); } };
    frog(31, 4, 3, -1.57); frog(31, 4, 13, -1.57); frog(-5.4, 0, 30.9, .4); frog(35.6, -4, -35.6, -1.57); frog(28.3, -4, -35.6, 1.57);
    // gong frame over the north-east of the gong terrace
    for (const x of [6, 9.6]) K.post(x, -13 + (x > 8 ? -3 : 0), 0, 17.5, .6, red, 'wood');
    K.box(7.8, 17.6, -14.5, 5.4, .5, .6, dk, 'wood', .7);
    for (const [w, c] of [[3.2, '#c8a040'], [2.2, '#e0b850'], [1, '#c8a040']]) { K.box(7.8, 15, -14.5, w, w * .7, .3 + (3.2 - w) * .06, c, 'metal', .7); K.box(7.8, 15, -14.5, w * .7, w, .28 + (3.2 - w) * .06, c, 'metal', .7); }
    // the writing pavilion: four posts and a sweeping roof high over it
    for (const [dx, dz] of [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]]) K.post(-32 + dx, -18 + dz, -2, 18.4, .5, red, 'wood');
    K.box(-32, 18.7, -18, 12.6, .4, 12.6, '#2c3858', 'roof'); K.box(-32, 19.3, -18, 9, .8, 9, '#38466c', 'roof'); K.box(-32, 20.1, -18, 5, .8, 5, '#2c3858', 'roof'); K.glow(-32, 18, -18, .8, .9, .8, warm);
    // grotto: glowing crystals and moss
    for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, x = 32 + side * (5 + hash(i) * 1.6), z = -23 + hash(i, 1) * 10; K.glow(x, -1.6 + hash(i, 2) * 3, z, .3, .7 + hash(i, 3), .3, i % 3 ? '#8ae8ff' : '#b8a0ff', hash(i, 4)); }
    // fireflies and petals
    for (const [x, y, z] of [[2, 2, 10], [-20, 6, 14], [22, 6, 10], [-4, 15, -16], [-4, 28, -33], [32, -2, -35]]) a.sparkle(x, y, z, 6, ['#ffb0c8', '#ffd27a', '#c8ffb0'], 1.6, .2);
  };
  return map;
})();

/* ================================================================================================
   16  The Great Falls: climb inside and behind a frozen three-drop waterfall
   ================================================================================================ */
const falls = (() => {
  const P = plan();
  const snow = { skin: 'snow' }, ice = { skin: 'ice' }, log = { skin: 'timber' };
  P.deck(30, 0, 34, 12, 10, { ...snow, hold: 'pillar' });                                // S  snow camp
  P.chamfer(4, 0, 26, 16, 14, 2.4, { ...snow, hold: 'pillar' });                         // A  plunge pool shore
  P.disc(8, 0, 19.4, 3.4, { ...snow, hold: 'none' });
  P.room(-24, 10, 8, 14, 18, { skin: 'ice', roof: 'cave', h: 4, doors: [{ side: 's', at: -3, w: 3 }, { side: 'e', at: -5, w: 3 }, { side: 'w', at: -3, w: 3 }, { side: 'n', at: -1, w: 3 }] });   // B  ice cave
  P.deck(8, 20, -10, 14, 14, { skin: 'jade' });                                          // C  the scalloped middle lip
  P.disc(1.6, 20, -10, 3.2, { skin: 'jade', hold: 'none' }); P.disc(15, 20, -9, 4.8, { skin: 'jade', hold: 'none' }); P.disc(8, 20, -3.4, 3.8, { skin: 'jade', hold: 'none' });
  P.disc(-13, 30, -30, 4.8, { ...ice, hold: 'none' });                                   // T  falls head
  P.room(-34, 2, -20, 8, 8, { skin: 'wool', roof: 'gable', h: 4, doors: [{ side: 's', w: 3 }, { side: 'e', w: 3 }] });   // H  wool nook
  P.deck(30, 14, -18, 14, 14, { skin: 'jade', hold: 'pillar' });                         // D  chime grotto
  P.deck(32, 6, 4, 10, 10, { ...log, hold: 'pillar' });                                  // X  rapids jetty

  P.pa('S-A', [[24, 0, 31], [18, 0, 27], [12, 0, 28]], { ...snow, w: 3.4 });
  P.br('S-X', [33, 0, 29], [33, 6, 9], { ...log, sag: .1 });
  P.pa('A-X', [[12, 0, 22], [22, 2, 20], [27, 6, 8]], { ...log, look: 'bridge', hold: 'pillar' });
  P.st('A-B', [[-4, 0, 23], [-13, 3.5, 30], [-21, 6, 27], [-27, 8.5, 21.5], [-27, 10, 17]], { ...ice, under: 'solid', surf: 'ice' });
  P.st('B-C', [[-17, 10, 3], [-7, 14.5, 3], [-7, 18, -10], [-1, 20, -10]], { ...ice, under: 'open' });
  P.st('X-D', [[28, 6, -1], [18, 10.5, -1], [18, 14, -15], [23, 14, -15]], log);
  P.st('D-C', [[23, 14, -21.5], [11, 20, -21.5], [11, 20, -17]], { ...ice, w: 2.6, surf: 'ice' });
  P.sp('C-T', { x: 0, z: -25.6, r: 7.6, y0: 20, y1: 30, sweep: 3 * PI / 2, ...ice, look: 'stairs' });
  P.pa('helix-T', [[-7.4, 30, -25.8], [-10.6, 30, -28]], { ...ice, w: 3 });
  P.st('D-T', [[30, 14, -25], [31, 21, -39], [19, 25, -43.5], [6, 28.6, -37], [-4, 30, -37], [-9.4, 30, -33]], { ...snow, under: 'open' });
  P.zip('T-B', [-16.4, 30, -30], [-33.2, 10, 3], { shortcut: true });
  P.deck(-35, 10, 5, 8, 8, { ...snow, hold: 'pillar' });                                 // the slide's landing
  P.zip('C-A', [1.25, 20, -3.4], [1, 0, 23], { shortcut: true });
  P.zip('C-S', [14.75, 20, -3.4], [27, 0, 31], { shortcut: true });
  P.st('B-H', [[-25, 10, -1], [-25, 5.5, -11.5], [-34, 2, -11.5], [-34, 2, -16]], { ...snow, under: 'open' });
  P.lift('H-T', { x: -28.2, y: 2, z: -20, w: 3.6, d: 3.6, to: [8.6, 28, -10], mode: 'rider', speed: 5, skin: 'timber', look: 'plank' });
  // secrets: the alcove behind the lower curtain, the frozen-fish shelf, the raven's ledge
  P.pa('alcove-path', [[18, 10.5, -1], [12, 11, -8], [8, 11, -8]], { ...ice, w: 3 });
  P.deck(5.4, 11, -10, 5.6, 6, { ...ice, hold: 'pillar' });
  P.st('pool-ledge', [[0, 0, 19], [0, -1, 14], [-12.5, -2.5, 11.6]], { ...ice, w: 2.6, under: 'open' });
  P.deck(-15, -2.5, 11.6, 5, 5, { ...ice, hold: 'pillar' });
  P.br('under-D', [32, 6, -1], [31, 6, -13], { ...log, w: 2.6, sag: .1 });
  P.disc(31, 6, -15.4, 3, { ...snow, hold: 'pillar' });

  // standing ice on the shore and the lip, and arches of it over the long ledges
  const spikes = [[-3.3, 0, 30.2, .9], [11.3, 0, 30.6, .8], [10.6, 0, 18.4, .7], [-.4, 20, -15.6, .8], [18.6, 20, -9, .9], [8, 20, -.7, .7]];
  for (const [x, y, z, r] of spikes) P.bump(x, y, z, r * 1.5, 3, r * 1.5);
  const iceArch = [...P.arches('D-T', [.2, .34, .62, .72], { style: 'crystal' }), ...P.arches('S-X', [.4, .56], { style: 'wood' }), ...P.arches('X-D', [.5], { style: 'crystal' })];

  const sites = {
    a: site(4, 0, 26, 16, 14), b: site(-24, 10, 8, 14, 18), c: site(8, 20, -10, 18, 14), top: site(-12, 30, -30, 6, 6),
    lm: site(0, 0, 21, 3, 2), hide: site(-34, 2, -20, 5, 5), npc: site(26.5, 0, 33, 2, 2), s0: site(-3.5, 0, 23, 1, 1), s1: site(-27, 10, 17.5, 1, 1)
  };
  const map = {
    id: 'river_falls', name: 'The Great Falls', line: 'Climb the frozen song. Keep the egg warm.', cast: 'mammoth', hazard: null,
    theme: { sky: ['#14407c', '#cdeee8'], fog: [50, 150], sun: '#fff4e0', light: [.76, .88, 1], air: ['#ffffff', '#c8fff0'], abyss: { type: 'water', colors: ['#14505c', '#247a80', '#a8ecdc'] } },
    floorY: -14,
    palette: { top: '#e4ecfa', side: '#64749c', under: '#424e78', trim: '#ffffff', pattern: 'snow' },
    skins: {
      snow: { top: '#eaf2fc', side: '#6c7ca6', under: '#465478', trim: '#ffffff', pattern: 'snow' },
      ice: { top: '#aadcf4', side: '#4c8cc0', under: '#2c5c94', trim: '#e8ffff', pattern: 'stone', wall: '#6cacd8' },
      jade: { top: '#9cd4bc', side: '#3c7874', under: '#265056', trim: '#e0fff0', pattern: 'stone' },
      timber: { top: '#b88c60', side: '#7a5238', under: '#523826', trim: '#f0d0a0', pattern: 'wood' },
      wool: { top: '#c8a880', side: '#6a5448', under: '#48382e', trim: '#f4e4c8', pattern: 'wood', wall: '#8a6c58', roof: '#e8f0f8' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [-4, 0, 23], 'A-B', [-27, 10, 14], '@b', [-20, 10, 3], 'B-C', '@c', [1, 20, -15], 'C-T', 'helix-T', '@top', [-9.4, 30, -32], '~D-T', '~X-D', '@X', '~S-X'],
    start: [30, 0, 33], exit: [32, 6, 4],
    volumes: [{ k: 'water', id: 'pool', x: 1, z: 8, w: 30, d: 20, bed: -8, levels: [-4], deep: 'reset', kind: 'water' }],
    checkpoints: [[30, 0, 33], [4, 0, 26], [-24, 10, 10], [8, 20, -10], [-12, 30, -30], [30, 14, -18], [32, 6, 4]],
    sites, graph: 'b|a > c > top', gates: [{ id: 'g1', x: 30.5, y: 17.6, z: -32, w: 3, yaw: 0, needs: ['c'] }],
    marks: marksOf(sites, [30, 0, 37.6], [35.4, 6, 4]),
    portals: { in: { x: 30, y: 0, z: 37.6, yaw: PI }, out: { x: 35.4, y: 6, z: 4, yaw: -PI / 2 } },
    terraces: terracesOf(sites),
    zones: [
      { x: 30, y: 0, z: 33, r: 6, yaw: .75, pitch: .28, dist: 10.5 },
      { x: 4, y: 0, z: 23, r: 8, yaw: null, pitch: .48, dist: 9.6 },
      { x: -18, y: 4.5, z: 27, r: 5, yaw: null, pitch: .6, dist: 8.6 }
    ],
    secrets: [[4.6, 11, -11.6], [-15, -2.5, 11], [31, 6, -16.6]],
    chests: [[-36, 2, -22.4], [-37.6, 10, 7.6], [35.4, 14, -12.4], [-8.8, 30, -28]],
    props: ['icicle chime', 'wool tuft', 'supply sled', 'frozen fish block', 'reed raft'],
    mechanic: { id: 'ice', family: 'ice' },
    find: { id: 'frozen_fish', name: 'The Fish That Looks', at: [-15, -2.5, 12], r: 2, v: 'HIT', p: { targets: [{ x: -16.6, y: -2.5, z: 11 }], n: 1, times: 3 } },
    arrive: { style: 'walk', name: '', prop() {} },
    leave: { style: 'sail', name: 'The egg raft', hint: 'Board the reed raft', prop(b, l) { for (let i = -2; i <= 2; i++) b.box(i * .62, .12, 0, .58, .26, 3.4, i % 2 ? '#c8a868' : '#b89050', 'wood'); for (const z of [-1.2, 1.2]) b.box(0, .3, z, 3.3, .14, .22, '#6a4a2a', 'wood'); b.box(0, 1.3, 1.3, .14, 2.2, .14, '#6a4a2a', 'wood'); l.box(0, 2.4, 1.3, .4, .5, .4, '#ffd27a'); } }
  };
  map.art = a => {
    const K = painter(map, a);
    const rock = ['#54648c', '#465578', '#62749c'], jade = ['#3c6c70', '#30585e', '#4a8084'], blue = ['#7cc8ec', '#6ab4e0', '#98dcf4', '#8ad0ee'];
    // snow drifts, tracks and frost rings on the floors
    K.litter(4, 0, 26, 15, 13, ['#ffffff', '#d4e4f8', '#c4d8f0'], 40, .8, 11); K.litter(30, 0, 34, 11, 9, ['#ffffff', '#d4e4f8'], 30, .5, 12);
    for (let i = 0; i < 16; i++) { const u = i / 16; for (const e of [-.22, .22]) K.decal(22 + e - u * 18, 0, 31 - u * 5 + Math.sin(u * 7) + e * 2 + (e > 0 ? .3 : 0), .26, .34, '#9cb4d8', .9, .036); }
    K.hoop(8, 20, -10, 5.4, '#e8fff8', .2, 1); K.hoop(8, 20, -10, 3.6, '#5ca898', .5); K.hoop(8, 20, -10, 1.8, '#e8fff8', .2); K.spokes(8, 20, -10, 1.9, 3.4, 6, '#c8f4e8', .18); K.litter(8, 20, -10, 17, 13, ['#c8f0e4', '#e8fff8', '#6cb4a4'], 34, .4, 13);
    for (let i = 0; i < 9; i++) { const x = -28 + hash(i, 21) * 8, z = 2 + hash(i, 22) * 12; for (let k = 0; k < 3; k++) K.decal(x, 10, z, .08, 1.2 + hash(i, k) * 1.4, '#d8f8ff', k * 2.1 + i, .02 + k * .002); }
    K.hoop(-24, 10, 8, 4.6, '#c8ecff', .24, 1); K.litter(-24, 10, 8, 12, 16, ['#dcf4ff', '#78b4dc'], 40, .4, 14);
    // banks under the shelves
    K.crag(30, 34, 11, 9, -.7, -14, rock); K.crag(4, 26, 15, 13, -.7, -14, rock); K.crag(32, 4, 8, 8, 5.3, -14, jade); K.crag(30, -18, 13, 13, 13.3, -14, jade);
    K.crag(-35, 5, 7, 7, 9.3, -14, rock); K.crag(-24, 8, 14, 17, 9.3, -14, rock, 'stone', { taper: .12 });
    K.crag(8, -10, 17, 13, 19.3, -5, jade, 'stone', { taper: .3 }); K.crag(-34, -20, 9, 9, 1.3, -14, rock);

    /* the cascade, frozen mid-pour and lit from inside */
    const curtain = (x0, x1, z, top, bot, seed) => {
      const n = Math.max(3, Math.round((x1 - x0) / 1.15));
      for (let i = 0; i < n; i++) {
        const x = x0 + (x1 - x0) * (i + .5) / n, r = hash(seed, i), w = (x1 - x0) / n + .12;
        const b = bot + r * 1.4, zz = z + (i % 3) * .34 + r * .3;
        for (let y = top; y > b; y -= 4.2) { const h = Math.min(4.2, y - b); K.glow(x, y - h / 2, zz + (top - y) * .045, w, h + .05, .55, blue[(i + Math.round((top - y) / 4.2)) % 4]); }
        K.glow(x, top + .02, zz - .6, w, .34, 1.5, '#e8ffff');
        if (i % 2) K.glow(x, b - .5, zz + (top - b) * .045, w * .4, 1.2, .3, '#c8f4ff');
        if (i % 3 === 0) K.glow(x, (top + b) / 2, zz + (top - b) * .03 + .36, .14, (top - b) * .55, .1, '#ffffff');
      }
      for (let i = 0; i < n * .8; i++) { const x = x0 + hash(i, seed) * (x1 - x0), rr = .8 + hash(seed, i, 1) * 1.6; K.box(x, bot + rr * .2, z + (top - bot) * .045 + hash(i) * 1.6, rr, rr * .7, rr, i % 2 ? '#f4ffff' : '#c8ecfc', 'snow', i); }
    };
    // top drop: behind the falls head; middle drop: from the lip; bottom drop: into the pool
    curtain(-27, -15.6, -38, 29.6, 15, 1); curtain(-20, -2, -39.4, 33, 19, 2);
    curtain(-15, -2.4, -18.6, 19.6, 6, 3); curtain(-1.6, 17.6, -2.2, 18.6, -4, 4); curtain(-16.6, -2.6, -4.5, 9, -4, 5);
    // the cliff the falls pour over
    for (const [x, z, w, d, top] of [[-24, -42, 8, 6, 30], [-13, -43.5, 16, 4, 33], [-1, -43, 9, 5, 27], [-25, -30, 7, 14, 17], [-12, -22, 10, 4, 18], [-12, -10, 7, 10, 7], [-30, -36, 9, 9, 22], [40, -6, 6, 8, 2], [42, -18, 6, 12, 8], [-42, 16, 6, 16, 12], [-41, -6, 7, 18, 8]]) {
      K.crag(x, z, w, d, top, -14, rock, 'stone', { taper: .06, step: 4.6 }); K.box(x, top + .3, z, w - .6, .6, d - .6, '#eef6ff', 'snow');
    }
    // frozen foam on the pool
    for (let i = 0; i < 44; i++) { const x = -13 + hash(i, 1) * 28, z = -1 + hash(i, 2) * 18, s = .7 + hash(i, 3) * 1.8; K.box(x, -3.9, z, s, .3 + hash(i, 4) * .3, s, i % 3 ? '#d8f4fc' : '#a8e0f0', 'snow', i); }
    // icicle fringes under the lips
    K.icicles(8, 19.3, -3.1, 16, 0, 14); K.icicles(30, 13.3, -11.1, 12, 0, 8); K.icicles(-24, 9.3, 17.1, 12, 0, 10); K.icicles(-12, 29.2, -24.6, 8, 0, 7); K.icicles(-17.1, 9.3, 9, 14, PI / 2, 8);
    // icicle chimes in the grotto, on a log beam along the east rim
    for (const z of [-24, -12]) K.post(37.7, z, 10, 19, .5, '#7a5238', 'wood');
    K.box(37.7, 19.1, -18, .4, .4, 12.6, '#7a5238', 'wood');
    for (let i = 0; i < 8; i++) { const h = 1.2 + i * .18; K.glow(37.7, 18.9 - h / 2, -23 + i * 1.4, .3, h, .3, blue[i % 4]); }
    // camp: tents, a fire, the sled and wool tufts
    const tent = (x, y, z, c) => { for (let i = 0; i < 4; i++) K.box(x, y + .4 + i * .6, z, 3 - i * .7, .62, 2.6, i % 2 ? c : '#e8d8b8', 'cloth'); K.box(x, y + 2.8, z, .2, .8, .2, '#5a3a2a', 'wood'); };
    tent(37.8, -.2, 31, '#a85848'); tent(37.8, -.2, 36.4, '#487890'); K.crag(37.8, 33.7, 4, 9, -.3, -14, rock);
    const sled = (x, y, z) => { for (const s of [-1, 1]) K.box(x + s * .7, y + .1, z, .18, .2, 2.8, '#7a4a2a', 'wood'); K.box(x, y + .42, z + .2, 1.6, .2, 2, '#b07848', 'wood'); K.box(x, y + .9, z + .3, 1.2, .8, 1.2, '#c83a4a', 'cloth'); K.box(x, y + .65, z - 1.4, 1.6, .16, .2, '#7a4a2a', 'wood'); };
    sled(21.6, -.1, 36); K.crag(21.6, 36, 3, 4, -.3, -14, rock);
    for (const [x, y, z] of [[-30, 9.8, 26], [-36.6, 9.8, 10], [-36.8, 1.8, -13], [-19.5, 4.6, 33], [37.4, 13.8, -10], [-6, 9.9, -2]]) { K.ball(x, y + .2, z, .42, '#f4e8d0', 'fur'); K.ball(x + .5, y + .1, z + .3, .28, '#d8b890', 'fur'); }
    // frozen fish in clear blocks round the shore
    const fish = (x, y, z, yaw) => { K.glow(x, y + .5, z, 1.3, 1, .16, '#b8ecff', yaw); K.glow(x, y + 1.02, z, 1.36, .08, .3, '#ffffff', yaw); K.box(x, y + .5, z, .7, .34, .24, '#e86a4a', 'scale', yaw); K.box(x - Math.cos(yaw) * .45, y + .5, z + Math.sin(yaw) * .45, .2, .5, .14, '#c8483a', 'scale', yaw); };
    fish(-17.9, -2.5, 9.6, .5); fish(-12, -2.5, 8.6, -.4); fish(13.4, -.1, 34.2, 1.2); fish(-6.4, -.1, 34, .2); fish(1, 11, -13.8, 0);
    // the reed raft's mooring and the reeds
    for (let i = 0; i < 28; i++) { const x = 38 + hash(i) * 5, z = -2 + hash(i, 1) * 14; K.box(x, -1 + hash(i, 2) * 3, z, .14, 5 + hash(i, 3) * 3, .14, i % 2 ? '#8ab07a' : '#6a905c', 'leaf', i); }
    // inside the ice cave: blue crystals along the walls and a glow
    for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, x = -24 + side * 7.4, z = 0 + hash(i, 1) * 16; K.glow(x, 10.6 + hash(i, 2) * 2.4, z, .24, .5 + hash(i, 3) * 1.2, .24, i % 3 ? '#a8f0ff' : '#d8c8ff', hash(i, 4)); }
    // pines on the banks
    const pine = (x, y, z, s) => { K.post(x, z, y - 8 * s, y + 1.4 * s, .5 * s, '#5a3a28', 'bark'); for (let i = 0; i < 4; i++) { const w = (3 - i * .65) * s; K.box(x, y + (1.6 + i * .9) * s, z, w, .7 * s, w, '#2c5c58', 'leaf', i * .5); K.box(x, y + (1.98 + i * .9) * s, z, w * .75, .14, w * .75, '#f4faff', 'snow', i * .5); } };
    for (const [x, y, z, s] of [[40, 2, -6, 1.2], [40, 2, 40, 1], [21, -3, 42, 1.3], [-42, 12, 12, 1.2], [-41, 8, -8, 1], [-25, 30, -42, 1.1], [-1, 27, -43, 1], [42, 8, -14, 1], [-7, -2, 40, 1.2], [13, -3, 38, .9]]) pine(x, y, z, s);
    for (const [x, y, z] of [[1, 1, 3], [8, 22, -4], [-12, 32, -36], [-24, 13, 8], [30, 16, -18]]) a.sparkle(x, y, z, 8, ['#ffffff', '#c8fff8'], 2, .3);
    // ice spikes, icicles hung on every arch, and the frozen spout the top stair winds round
    for (const [x, y, z, r] of spikes) for (let i = 0; i < 4; i++) a.glow(x + (i % 2) * .12, y + .5 + i * .85, z, r * (1.5 - i * .32), .9, r * (1.5 - i * .32), blue[(i + (x | 0) + 40) % 4], 0, i * .6, 0);
    for (const g of iceArch) K.icicles(g.x, g.y + g.h + .8, g.z, 4, g.yaw, 5);
    for (let y = -6, n = 0; y < 33; y += 2.6, n++) { const w = 4.6 - n * .12; K.glow(0, y + 1.3, -25.6, w, 2.66, w, blue[n % 4], n * .5); K.box(0, y + 2.55, -25.6, w + .7, .3, w + .7, '#f4ffff', 'snow', n * .5 + .4); }
    // the north wind's snow banks far off
    for (let i = 0; i < 22; i++) { const x = -52 + i * 5, h = 14 + hash(i, 6) * 20; a.far(x, -14 + h / 2, -58 - hash(i) * 6, 7, h, 4, '#7c98c0', 'stone'); a.far(x, -13.6 + h, -58 - hash(i) * 6, 7.2, 1, 4.2, '#e8f4ff', 'snow'); }
  };
  return map;
})();

/* ================================================================================================
   26  The Thorn Citadel: a wedding in a keep, round its walls, through its thorns, over its roofs
   ================================================================================================ */
const citadel = (() => {
  const P = plan();
  const court = { skin: 'court' }, wall = { skin: 'wall' }, aisle = { skin: 'aisle' }, roof = { skin: 'slate' };
  P.deck(0, 0, 36, 12, 8, { ...aisle, hold: 'pillar' });                                  // S  thorn arch
  P.chamfer(0, 4, 14, 18, 14, 2, { ...court, hold: 'pillar' });                           // A  bridal court
  P.disc(-28, 12, -6, 8.6, { ...wall, hold: 'none' });                                      // B  groom's round tower
  P.disc(28, 12, -8, 8.6, { ...wall, hold: 'none' });                                       // C  the round bell tower
  P.deck(0, 22, -14, 12, 10, { ...roof, hold: 'none' });                                  // T  keep roof
  P.room(-30, -4, 26, 9, 9, { skin: 'den', roof: 'none', h: 4, doors: [{ side: 'n', w: 3, at: -2 }, { side: 'e', w: 3 }] });   // H thorn den
  P.deck(0, 8, -36, 16, 10, { ...aisle, hold: 'pillar' });                                // N  chapel
  P.deck(32, 8, 28, 10, 10, { ...court, hold: 'pillar' });                                // X  garden gate

  P.br('S-A', [0, 0, 32], [0, 4, 21], { ...aisle, w: 4, sag: 0 });
  P.st('A-B', [[-9, 4, 14], [-24, 9, 14], [-24, 12, .9]], { ...wall, under: 'open' });
  P.st('A-C', [[9, 4, 9], [17, 4, 9], [17, 12, -10], [21, 12, -10]], { ...aisle, under: 'open' });
  P.st('B-N', [[-28, 12, -14], [-28, 8, -36], [-18, 8, -40], [-8, 8, -38]], { ...wall, under: 'open' });
  P.st('C-N', [[30, 12, -16], [30, 10, -27], [19, 8, -33], [8, 8, -33]], { ...aisle, under: 'open' });
  P.sp('N-T', { x: 0, z: -24, flat: .6, r: 6.2, y0: 8, y1: 22, a0: PI, sweep: 3 * PI, ...wall, look: 'stairs' });
  P.st('B-T', [[-21, 12, -1], [-12.5, 16, -1], [-12.5, 22, -15], [-6, 22, -15]], { ...roof, under: 'open' });
  P.st('C-T', [[21, 12, -3], [10, 17.4, -3], [10, 22, -14], [6, 22, -14]], { ...roof, under: 'open' });
  P.st('A-H', [[-9, 4, 18], [-23.5, -3, 18], [-23.5, -4, 26], [-25.5, -4, 26]], { skin: 'den', under: 'open' });
  P.deck(-32, -4, 12.2, 4, 18.6, { skin: 'den', hold: 'pillar' });                        // the gully to the ladder
  P.deck(-32, 12, .9, 3, 2.6, { ...wall, hold: 'none' });                                   // the ladder's landing
  P.lad('H-B', { x: -32, z: 2.5, y0: -4, y1: 12, yaw: 0, style: 'vine' });
  P.st('C-X', [[31.6, 12, -.4], [37.5, 10, 12], [32, 8, 23]], { ...court, under: 'open' });
  P.st('X-S', [[27, 8, 28], [18, 6, 36], [6, 0, 36]], { ...court, under: 'open' });
  P.zip('T-A', [-3, 22, -10], [-5, 4, 9.4], { shortcut: true });
  // secrets: a lookout past the wall, night-bloom pads under the moon bell, the groom's hiding shelf
  P.br('wall-peek', [-35, 12, -10], [-41, 12, -22], { ...wall, w: 2.6, sag: .2 });
  P.disc(-41.4, 12, -24.4, 2.8, { ...wall, hold: 'pillar' });
  [[36.5, 12, -14], [39.6, 12.4, -18], [39.6, 12.8, -22.4]].forEach(([x, y, z]) => P.disc(x, y, z, 1.6, { skin: 'bloom', hold: 'none', open: true, when: { flag: 'moon', on: true, secs: .8 } }));
  P.disc(38, 13, -27.5, 3, { skin: 'bloom', hold: 'pillar', open: true });
  P.br('chapel-loft', [6, 8, -41], [17, 9, -42], { ...aisle, w: 2.4, sag: .1 });
  P.deck(19.4, 9, -42, 5, 4.6, { ...aisle, hold: 'pillar' });
  // thorn walls creep shut and wither open; the moon bell withers them all for a while
  const thorns = [[-17, 6.7, 14, .9, 3.4, 0], [13, 4, 9, .9, 3.4, 4], [30, 9.05, -29, 3.6, .9, 2], [-16, 8, -36, .9, 3.4, 6], [37.2, 10, 12, 3.4, .9, 1]];
  for (const [x, y, z, w, d, phase] of thorns) P.add({ k: 'block', x, z, y0: y - .2, y1: y + 2.4, w, d, hide: false, skin: 'thorn', cycle: { open: 7, shut: 3.5, phase }, when: { flag: 'moon', not: true, on: true, secs: .6 } });

  // candle columns in the court corners, and gatehouse arches on the wall walks
  const candles = [[-6.9, 7.9], [6.9, 20.1], [-6.9, 20.1]];
  for (const [x, z] of candles) P.bump(x, 4, z, .7, 2.6, .7);
  const porch = [...P.arches('B-N', [.3, .44, .86]), ...P.arches('C-N', [.34, .9]), ...P.arches('X-S', [.32, .5]), ...P.arches('A-B', [.7])];

  const sites = {
    a: site(0, 4, 14, 18, 14), b: site(-28, 12, -6, 14, 16), c: site(28, 12, -8, 14, 16), top: site(0, 22, -14, 10, 8),
    lm: site(0, 8, -34, 3, 3), hide: site(-30, -4, 26, 6, 6), npc: site(3.8, 0, 34, 2, 2), s0: site(0, 0, 32.3, 1, 1), s1: site(0, 4, 20.6, 1, 1)
  };
  sites.s0.y = .1; sites.s1.y = 3.9;
  const map = {
    id: 'shadow_citadel', name: 'The Thorn Citadel', line: 'Two families. One table. Mind the thorns.', cast: 'wedding', hazard: null,
    theme: { sky: ['#140826', '#b0506e'], fog: [44, 140], sun: '#ffd6ea', light: [.8, .72, .9], air: ['#ffd0e8', '#ffffff'], abyss: { type: 'water', colors: ['#0e0a22', '#1c1032', '#54285e'] } },
    floorY: -12,
    palette: { top: '#8a7a9e', side: '#524264', under: '#2e2440', trim: '#d4b8e2', pattern: 'stone' },
    skins: {
      court: { top: '#b8a4c0', side: '#645076', under: '#382c4a', trim: '#ffd27a', pattern: 'stone' },
      wall: { top: '#8e809e', side: '#564668', under: '#30283e', trim: '#d4b8e2', pattern: 'brick' },
      aisle: { top: '#9c2c52', side: '#4c3654', under: '#2a1e34', trim: '#ffd27a', pattern: 'cloth' },
      slate: { top: '#64648c', side: '#46406a', under: '#282444', trim: '#ffd27a', pattern: 'roof' },
      den: { top: '#4c5a40', side: '#342e30', under: '#201c22', trim: '#8a7450', pattern: 'leaf', wall: '#3a2a34' },
      bloom: { top: '#e8b8ff', side: '#7a4ca0', under: '#4a2c6a', trim: '#ffffff', pattern: 'leaf' },
      thorn: { top: '#3a1c34', side: '#2a1426', under: '#1a0c18', trim: '#c83a6a', pattern: 'bark' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [9, 4, 9], 'A-C', '@c', [30, 12, -14], 'C-N', '@N', [0, 8, -31], 'N-T', '@top', [-6, 22, -15], '~B-T', '@b', [-24, 12, .9], '~A-B', '@a', [9, 4, 9], 'A-C', [33, 12, -2], 'C-X', '@X'],
    start: [0, 0, 36], exit: [32, 8, 28],
    flags: ['moon'],
    switches: [{ flag: 'moon', k: 'bell', at: [33.6, 12, -12.6], mode: 'timed', secs: 20 }],
    checkpoints: [[0, 0, 36], [0, 4, 14], [-28, 12, -6], [28, 12, -8], [0, 22, -14], [0, 8, -36], [32, 8, 28]],
    sites, graph: 'a|b > c > top', gates: [{ id: 'g1', x: 0, y: 8, z: -31.4, w: 3, yaw: PI / 2, needs: ['c'] }, { id: 'g2', x: -12.5, y: 19, z: -8, w: 3, yaw: 0, needs: ['c'] }],
    marks: marksOf(sites, [0, 0, 39.4], [35.6, 8, 28]),
    portals: { in: { x: 0, y: 0, z: 39.4, yaw: PI }, out: { x: 35.6, y: 8, z: 28, yaw: -PI / 2 } },
    terraces: terracesOf(sites),
    zones: [
      { x: 0, y: 0, z: 35, r: 5.5, yaw: null, pitch: .24, dist: 11 },
      { x: 0, y: 4, z: 16, r: 7, yaw: null, pitch: .56, dist: 9.4 },
      { x: 0, y: 8, z: -37, r: 6, yaw: null, pitch: .52, dist: 8.6 }
    ],
    secrets: [[-41.4, 12, -25], [38, 13, -28], [20, 9, -42]],
    chests: [[-33.4, -4, 29.2], [-33.4, 12, -1], [32.6, 12, -2.6], [6.4, 8, -39.6]],
    props: ['long bench', 'place card', 'wedding shears', 'moon bell', 'night-bloom pad', 'wedding cake table'],
    mechanic: { id: 'thorn_growth', family: 'growth' },
    find: { id: 'biting_rose', name: 'The Rose That Bites', at: [19.4, 9, -42], r: 2, v: 'POSE', p: { at: { x: 19.4, y: 9, z: -42 }, seq: [1, 4, 0] } },
    arrive: { style: 'walk', name: '', prop() {} },
    leave: { style: 'walk', name: 'The garden gate', hint: 'Step through the roses', prop() {} }
  };
  map.art = a => {
    const K = painter(map, a);
    const stone = ['#4c3c60', '#423454', '#58466c'], keep = ['#6a5880', '#5c4c74', '#74628a'], vine = ['#2c1a30', '#3a2038', '#241428'], rose = ['#e83a6a', '#c8285a', '#ff6a8a'], gold = '#ffd27a';
    K.crag(0, 36, 11, 7, -.7, -12, stone); K.crag(0, 14, 15, 13, 3.3, -12, stone, 'brick', { taper: .04 }); K.drum(-28, -6, 8.7, 11.3, -12, stone, 'brick'); K.drum(28, -8, 8.7, 11.3, -12, stone, 'brick');
    K.crag(0, -36, 15, 9, 7.3, -12, stone, 'brick', { taper: .05 }); K.crag(32, 28, 9, 9, 7.3, -12, stone, 'brick'); K.crag(-30, 26, 11, 11, -4.7, -12, vine, 'bark', { taper: -.2 });
    // the court: a carpet of petals and a love knot; a crest on one battlement and a compass on the other
    K.hoop(-2.4, 4, 14, 3.2, '#c8385e', .42); K.hoop(2.4, 4, 14, 3.2, '#e8b850', .42, 0, .03); K.litter(0, 4, 14, 16, 12, ['#ff8ab0', '#ffd0dc', '#e83a6a', '#ffffff'], 46, .26, 31);
    K.hoop(-28, 12, -6, 5.4, '#d8c0e8', .24); K.hoop(-28, 12, -6, 4.3, '#8a2c58', .7); for (const [dx, dz, w, d] of [[0, 0, 1, 5.4], [0, -1, 4, 1], [-1.6, 1.6, 1, 1.6], [1.6, 1.6, 1, 1.6]]) K.decal(-28 + dx, 12, -6 + dz, w, d, '#ffd27a', 0, .03 + w * .001);
    K.hoop(28, 12, -8, 5.6, '#ffd27a', .22); K.spokes(28, 12, -8, 1, 5.2, 4, '#e8d8ff', .7); K.spokes(28, 12, -8, 1, 3.8, 4, '#8a2c58', .5, PI / 4); K.hoop(28, 12, -8, 1.1, '#ffd27a', .4);
    K.litter(0, 8, -36, 15, 9, ['#ffd0dc', '#ffffff'], 40, .2, 32); K.litter(32, 8, 28, 9, 9, ['#e83a6a', '#8ab070'], 40, .24, 33);
    // battlement teeth just outside the walks
    const teeth = (x0, z0, x1, z1, y) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; K.box(x, y - .2, z, 1.1, 1.6, 1.1, keep[i % 3], 'brick'); K.box(x, y + .72, z, 1.3, .24, 1.3, '#d4b8e2', 'stone'); } };
    teeth(-35.8, -14, -35.8, 2, 12); teeth(35.8, -16, 35.8, 0, 12); teeth(-34, -14.8, -30, -14.8, 12); teeth(22, -16.8, 27.6, -16.8, 12); teeth(-9.8, 7.4, -9.8, 11.6, 4); teeth(9.8, 12, 9.8, 21, 4); teeth(-8.8, -42, 8.8, -42, 8);

    // the outer curtain wall right round the keep, a tower at each corner; the ways pass through its breaches
    const ring = [[-38, 31], [-41, -12], [-34, -40], [-12, -45.5], [14, -45.5], [38, -34], [43.5, -8], [42, 34], [20, 43], [-20, 43], [-38, 31]];
    for (let k = 0; k + 1 < ring.length; k++) {
      const [x0, z0] = ring[k], [x1, z1] = ring[k + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 2), an = Math.atan2(x1 - x0, z1 - z0);
      const high = z0 > 25 && z1 > 25 ? -2 : 8;                              // low in front, so it never walls off the camera
      for (let i = 0; i < n; i++) {
        const u = (i + .5) / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u;
        for (let y = -12; y < high; y += 4) { const h = Math.min(4, high - y); K.box(x, y + h / 2, z, 1.6, h + .05, len / n + .08, stone[(i + (y + 12) / 4) % 3 | 0], 'brick', an); }
        if (i % 2) K.box(x, high + .5, z, 1.9, 1, len / n * .7, '#8e809e', 'brick', an);
        if (i % 6 === 3) K.glow(x + Math.cos(an) * .85 * (x > 0 ? -1 : 1), high - 3, z - Math.sin(an) * .85 * (x > 0 ? -1 : 1), .2, 1.2, .5, gold, an);
      }
    }
    for (const [x, z, top] of [[-39, -38, 20], [39, -38, 20], [-39.5, 33, 6], [43, 36, 6]]) {
      K.drum(x, z, 3.6, top, -12, keep, 'brick'); K.box(x, top + .3, z, 6.6, .6, 6.6, '#d4b8e2', 'stone', PI / 4);
      for (let i = 0; i < 5; i++) K.box(x, top + 1.1 + i * 1.1, z, 6 - i * 1.15, 1.14, 6 - i * 1.15, i % 2 ? '#8a2c58' : '#a8386a', 'roof', i % 2 ? PI / 4 : 0);
      K.glow(x, top + 7, z, .3, 1.2, .3, gold);
    }
    // merlons round the two tower tops
    for (const [cx, cz] of [[-28, -6], [28, -8]]) for (let i = 0; i < 26; i++) { const an = i / 26 * TAU; K.box(cx + Math.sin(an) * 9.5, 12.1, cz + Math.cos(an) * 9.5, 1.3, 1.9, .8, keep[i % 3], 'brick', an); }
    for (const [x, z] of candles) { a.box(x, 5.2, z, .6, 2.4, .6, '#f4ecd8', 'bone'); a.box(x, 4.15, z, 1, .3, 1, gold, 'metal'); a.glow(x, 6.7, z, .3, .6, .3, gold); }
    // roses climbing every gatehouse
    for (const g of porch) { const c = Math.cos(g.yaw), n = Math.sin(g.yaw); for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1; K.ball(g.x + c * u * 2.5, g.y + g.h + 1.2 - u * u * .5, g.z - n * u * 2.5, .4, i % 2 ? rose[i % 3] : vine[i % 3], 'leaf'); } }
    // the chapel spire the north stair winds round
    K.core(0, -24, 1.6, -12, 24, keep, 'brick', '#d4b8e2', gold);
    for (let i = 0; i < 6; i++) K.box(0, 24.5 + i * .9, -24, 3.2 - i * .5, .94, 3.2 - i * .5, i % 2 ? '#8a2c58' : '#a8386a', 'roof', i % 2 ? PI / 4 : 0);

    /* the lit keep with bunting, strangled in thorn */
    for (let y = -12; y < 21.2; y += 3) { const h = Math.min(3, 21.2 - y); K.box(0, y + h / 2, -13.4, 9.6, h + .04, 7.4, keep[(y + 12) / 3 % 3 | 0], 'brick'); }
    for (const sx of [-1, 1]) {
      for (let y = -12; y < 27; y += 3) { K.box(sx * 6.2, y + 1.5, -19.8, 3.2, 3.05, 3.2, keep[(y + 12) % 2 ? 0 : 1], 'brick'); K.box(sx * 6.2, y + 1.5, -19.8, 3.2, 3, 3.2, keep[2], 'brick', PI / 4); }
      for (let i = 0; i < 6; i++) K.box(sx * 6.2, 27.4 + i * .9, -19.8, 4 - i * .66, .94, 4 - i * .66, i % 2 ? '#8a2c58' : '#a8386a', 'roof', i % 2 ? PI / 4 : 0);
      K.glow(sx * 6.2, 33.2, -19.8, .34, 1, .34, gold); K.box(sx * 6.2 + .7, 33.2, -19.8, 1.2, .6, .06, sx > 0 ? '#f4ecd8' : '#c83a5a', 'cloth');
      for (let y = 3; y < 26; y += 5) K.glow(sx * 6.2, y, -17.9, .8, 1.6, .2, y % 2 ? gold : '#ffb080');
    }
    for (let y = 0; y < 20; y += 4) for (const x of [-3, 0, 3]) { K.glow(x, y + 1.4, -9.62, 1.1, 1.9, .16, (x + y) % 3 ? gold : '#ff9a70'); K.box(x, y + 2.5, -9.6, 1.5, .34, .4, '#d4b8e2', 'stone'); }
    // the heart window
    for (const [dx, dy, w, h] of [[-.6, .5, 1.2, 1], [.6, .5, 1.2, 1], [0, -.1, 2.4, 1], [0, -1, 1.4, .9], [0, -1.7, .5, .6]]) a.glow(dx, 18.4 + dy, -9.55, w, h, .2, '#ff5a8a');
    const bunting = (p, q, n, sag) => K.string(p, q, n, sag, (x, y, z, i) => { K.box(x, y - .34, z, .42, .56, .08, ['#f4ecd8', '#c83a5a', '#ffd23d', '#8ac8ff'][i % 4], 'cloth'); K.box(x, y, z, .95, .05, .05, '#4a3040'); });
    bunting([-6.2, 26, -18], [6.2, 26, -18], 12, 1.6); bunting([-6.2, 21, -18], [-28, 18, -6], 20, 2.4); bunting([6.2, 21, -18], [28, 19, -8], 20, 2.4); bunting([-9, 9, 6.8], [9, 9, 6.8], 16, .9); bunting([-9, 9.4, 21.4], [9, 9.4, 21.4], 16, .9);
    // thorn vines coiling the keep and the outer walls
    const coil = (cx, cz, r, y0, y1, turns, seed) => { const n = Math.round(turns * r * 4.4); for (let i = 0; i < n; i++) { const u = i / n, an = seed + u * turns * TAU, x = cx + Math.sin(an) * r, y = y0 + (y1 - y0) * u, z = cz + Math.cos(an) * r; K.box(x, y, z, .75, .75, .75, vine[i % 3], 'bark', an, .5, .5); if (i % 3 === 0) K.box(x + Math.sin(an) * .6, y + .3, z + Math.cos(an) * .6, .18, .8, .18, '#6a3858', 'bone', an, .7, .7); if (i % 11 === 4) K.ball(x + Math.sin(an) * .5, y + .2, z + Math.cos(an) * .5, .45, rose[i % 3], 'leaf'); } };
    coil(0, -13.6, 5.4, -10, 20, 2.6, 0); coil(-6.2, -19.8, 2.3, -6, 25, 3, 1); coil(6.2, -19.8, 2.3, -6, 25, 3, 4);
    coil(-28, -6, 9.8, -8, 9.6, 1.4, 2); coil(28, -8, 9.8, -8, 9.6, 1.4, 5); coil(0, 14, 11.2, -10, 1.6, 1.2, 3);
    // thorn thicket in the moat
    for (let i = 0; i < 24; i++) {
      const x = -42 + hash(i, 1) * 84, z = -40 + hash(i, 2) * 80;
      for (let k = 0; k < 7; k++) { const an = k / 7 * PI; K.box(x + Math.cos(an + i) * 2.4 * Math.cos(i), -11.4 + Math.sin(an) * (2 + hash(i, 3) * 3), z + Math.cos(an + i) * 2.4 * Math.sin(i), 1, 1, 1, vine[(i + k) % 3], 'bark', i + k, .4, an); }
      if (i % 3 === 0) K.ball(x, -10.4 + hash(i, 3) * 3, z, .6, rose[i % 3], 'leaf');
    }
    // bridal court: long benches and place cards beyond the calm middle, on ledges at its rim
    const bench = (x, y, z, yaw) => { K.box(x, y + .45, z, 3.4, .18, .8, '#8a5a3a', 'wood', yaw); K.box(x, y + .9, z, 3.4, .5, .16, '#a8704a', 'wood', yaw); for (const s of [-1.4, 1.4]) K.box(x + Math.cos(yaw) * s, y + .2, z - Math.sin(yaw) * s, .2, .4, .7, '#5a3a2a', 'wood', yaw); };
    for (const [x, z] of [[-10.9, 8.8], [10.9, 14], [10.9, 18.4]]) { K.box(x, 3.7, z, 2, .4, 4, '#645076', 'stone'); bench(x, 3.9, z, PI / 2); }
    // the chapel: pointed windows standing behind it and candles
    for (let x = -7; x <= 7; x += 3.5) { K.post(x, -43.2, -2, 15.6, .8, keep[0], 'brick'); K.glow(x + 1.75, 12.4, -43.4, 1.7, 3.6, .14, ['#ff6a9a', '#6ac8ff', gold, '#b080ff', '#6affb0'][((x + 7) / 3.5) % 5 | 0]); K.box(x + 1.75, 14.6, -43.4, 2.8, .7, .6, '#d4b8e2', 'stone'); K.box(x + 1.75, 10.2, -43.4, 2.8, .5, .6, '#d4b8e2', 'stone'); }
    K.box(0, 16, -43.2, 16, .8, 1, keep[1], 'brick'); for (let i = 0; i < 5; i++) K.box(0, 16.8 + i * .7, -43.2, 9 - i * 2, .72, .8, keep[i % 3], 'brick');
    for (const x of [-8.7, 8.7]) for (const z of [-33, -39]) { K.post(x, z, 4, 10, .3, '#f4ecd8', 'bone'); K.glow(x, 10.3, z, .24, .5, .24, gold); }
    // the bell tower above the moon bell
    for (const z of [-16.6, .6]) K.post(35.9, z, 6, 19, .9, keep[1], 'brick');
    for (let i = 0; i < 5; i++) K.box(37.2, 19 + i * .8, -8, 3.6 - i * .6, .84, 19 - i * 2.6, i % 2 ? '#8a2c58' : '#a8386a', 'roof');
    K.glow(37.6, 17, -8, .2, 3, 3, '#e8d8ff'); K.glow(37.55, 17, -8, .2, 2.1, 3.9, '#e8d8ff');
    // the wedding cake table beside the garden gate
    K.crag(40.4, 24, 3.6, 3.6, 7.6, -12, stone, 'brick'); [[3, 1, '#f4ecd8'], [2.2, .9, '#ffd8e8'], [1.4, .8, '#f4ecd8']].reduce((y, [w, h, c]) => { K.box(40.4, y + h / 2, 24, w, h, w, c, 'cloth'); K.box(40.4, y + h, 24, w + .16, .14, w + .16, '#e83a6a'); return y + h; }, 7.6);
    // a pointed thorn arch over the drawbridge
    for (let i = 0; i <= 22; i++) { const an = i / 22 * PI, x = -Math.cos(an) * 4.4, y = 3 + Math.pow(Math.sin(an), .75) * 7.6, z = 21.6; K.box(x, y, z, 1.1, 1.1, 1, vine[i % 3], 'bark', 0, 0, an); if (i % 3 === 1) K.ball(x, y + .3, z + .7, .5, rose[i % 3], 'leaf'); }
    // the thorn den: a roof of woven thorns out of reach
    for (let i = 0; i < 16; i++) K.box(-30 + (hash(i) - .5) * 8, .8 + hash(i, 1) * .8, 26 + (hash(i, 2) - .5) * 8, 4, .18, .22, vine[i % 3], 'bark', i * 1.7);
    for (const [x, y, z] of [[0, 7, 14], [-28, 15, -6], [28, 15, -8], [0, 12, -36], [32, 11, 28], [0, 24, -14]]) a.sparkle(x, y, z, 7, ['#ffd0e8', '#ff6a8a', '#ffffff'], 1.4, -.2);
    // the far town, its walls and lit windows
    for (let i = 0; i < 13; i++) {
      const x = -54 + i * 9, h = 10 + hash(i, 8) * 16, w = 5 + hash(i, 9) * 3, z = -62 - (i % 2) * 7;
      a.far(x, -12 + h / 2, z, w, h, 3, i % 2 ? '#3c1e4c' : '#4a2858', 'brick');
      for (let k = 0; k < 4; k++) a.far(x, -12 + h + .5 + k * .8, z, w * (.9 - k * .24), .85, 3.2, '#6a2a58', 'roof');
      for (let k = 0; k < 2; k++) a.glow(x + (hash(i, k) - .5) * (w - 2), -12 + h - 3 - k * 3.4, z + 1.6, .8, 1.3, .1, '#ffc87a');
      a.far(x + 4.5, -12 + h * .25, z + 1, 4.4, h * .5, 2, '#32183e', 'brick');
    }
  };
  return map;
})();

/* ================================================================================================
   36  The Clockwork Heart: gear floors inside a clock, a pendulum well and a face room
   ================================================================================================ */
const clockwork = (() => {
  const P = plan();
  const brass = { skin: 'brass' }, copper = { skin: 'copper' }, oak = { skin: 'oak' }, iron = { skin: 'iron' };
  P.deck(-34, 4, 30, 10, 10, { ...oak, hold: 'pillar' });                                 // S  winding door
  P.gear(-16, 0, 14, 8.5, 14, [-30, 57, -97, -52, 135], { ...brass, hold: 'pillar' });    // A  the mainspring wheel
  P.chamfer(22, 10, 20, 14, 14, 2, { ...copper, hold: 'pillar' });                        // B  escapement loft, with its two pallet claws
  P.deck(28, 10, 28, 3.6, 5, { ...copper, hold: 'none' }); P.deck(16, 10, 28, 3.6, 5, { ...copper, hold: 'none' });
  P.disc(10, 18, -12, 9.3, { skin: 'face', hold: 'pillar' });                             // C  the face room floor is a dial
  P.room(-16, 28, -28, 10, 10, { skin: 'oak', roof: 'gable', h: 4, doors: [{ side: 's', w: 3 }, { side: 'w', w: 3, at: 2 }, { side: 'e', w: 3 }] });   // T cuckoo house
  P.room(30, -2, -28, 9, 9, { skin: 'iron', roof: 'none', h: 4, doors: [{ side: 's', w: 3 }, { side: 'w', w: 3 }] });   // H pendulum pit
  P.chamfer(-28, 10, -8, 14, 12, 2, { ...iron, hold: 'pillar' });                         // G  gear gallery
  P.deck(30, 26, 2, 10, 10, { ...copper, hold: 'none' });                                 // X  bell cote

  P.st('S-A', [[-29, 4, 30], [-20, 0, 30], [-20, 0, 21]], { ...oak, under: 'open' });
  P.st('S-G', [[-31, 4, 25], [-28, 7, 12], [-28, 10, -2]], { ...iron, under: 'open' });
  P.st('A-B', [[-9.2, 0, 18.4], [4, 5, 17], [10, 8, 25], [15, 10, 22]], { ...brass, under: 'open' });
  P.st('A-G', [[-24, 0, 13], [-38.5, 6, 9], [-38.5, 10, 0], [-34.4, 10, -5.6]], { ...iron, w: 2.8, under: 'open' });
  P.mov('G-C', { k: 'deck', x: -18.5, y: 10, z: -8, w: 5, d: 5, skin: 'brass', route: { pts: [[-18.5, 10, -8], [-.8, 18, -8]], period: 16, stops: 2.5, loop: false }, freeze: 'escape' }, [-21.8, 10, -8], [2.8, 18, -8]);
  P.st('B-C', [[20, 10, 13], [20, 14, 2], [10, 18, 2], [10, 18, -4]], { ...copper, under: 'open' });
  P.sp('G-T', { x: -27, z: -21.4, r: 6.7, y0: 10, y1: 28, sweep: -(PI * 2 + PI * 239 / 180), ...iron, look: 'stairs' });
  P.st('helix-T', [[-21.3, 28, -24.8], [-19.6, 28, -26]], { ...iron, w: 3 });
  P.st('C-T', [[1, 18, -12], [-10.5, 23, -12], [-16, 28, -23]], { ...brass, under: 'open' });
  P.sp('C-X', { x: 25.3, z: -9.6, flat: .5, r: 6, y0: 18, y1: 26, a0: -PI / 2, sweep: -3 * PI / 2, ...copper, look: 'stairs' });
  P.pa('X-T', [[26, 26, 6.2], [12, 26.4, 4], [2.5, 27, -9], [-3, 27.6, -28], [-11, 28, -28]], { ...oak });
  P.sp('B-H', { x: 36.5, z: 20, r: 6, y0: 10, y1: -2, a0: -PI / 2, sweep: 7 * PI / 2, ...copper, look: 'stairs' });
  P.pa('pit-walk', [[36.5, -2, 14], [40, -2, -10], [33, -2, -23.5]], iron);
  P.lift('H-C', { x: 23.6, y: -2, z: -28, w: 3.8, d: 3.8, to: [-7.6, 20, 8], mode: 'rider', speed: 5, skin: 'brass', look: 'plank' });
  P.zip('T-S', [-19.6, 28, -31.6], [-34, 4, 27], { shortcut: true });
  P.zip('X-S', [27, 26, -1], [-31, 4, 32], { shortcut: true });
  P.pa('A-H', [[-10.6, 0, 8.6], [-2, -2, -8], [14, -2, -20], [27, -2, -19.5], [30, -2, -23.5]], iron);
  // the works' own gears: they tick round and carry whoever stands on them; the escapement stops them
  const tick = (dir, phase) => ({ spin: { period: 24, notches: 12, hold: 1.4, dir, phase }, freeze: 'escape' });
  P.disc(4, 5, 13.6, 3.2, { skin: 'gear', hold: 'none', ...tick(1, 0) });
  P.disc(2.5, 27, -9, 3.4, { skin: 'gear', hold: 'none', ...tick(-1, 1) });
  P.disc(23.7, 14, 2, 2.2, { skin: 'gear', hold: 'none', ...tick(1, .5) });
  // secrets: the slow gear's hatch, the loose tooth shelf, the oil-can nook
  P.br('slow', [-22.4, 0, 19.2], [-31, -1, 20], { ...oak, w: 2.6 });
  P.disc(-33.8, -1, 20, 3, { skin: 'gear', hold: 'pillar', spin: { period: 48, notches: 12, hold: 3.2 }, freeze: 'escape' });
  P.br('tooth', [29, 10, 26], [39, 11.5, 36], { ...oak, w: 2.6, sag: .3 });
  P.deck(40.6, 11.5, 38, 5, 5, { ...copper, hold: 'pillar' });
  P.br('oil', [-35, 10, -12], [-43, 11, -4], { ...oak, w: 2.4, sag: .2 });
  P.disc(-42.6, 11, -1.8, 2.4, { ...brass, hold: 'pillar' });

  // brass cogs framing the long ways: you walk through them
  const rings = [...P.arches('A-H', [.34, .48, .62], { style: 'wood' }), ...P.arches('pit-walk', [.3, .55], { style: 'wood' }), ...P.arches('X-T', [.24], { style: 'wood' }), ...P.arches('S-G', [.6], { style: 'wood' })];

  const sites = {
    a: site(-16, 0, 14, 16, 14), b: site(22, 10, 20, 14, 14), c: site(10, 18, -12, 18, 16), top: site(-16, 28, -28, 7, 7),
    lm: site(10, 18, -18.6, 4, 2), hide: site(30, -2, -28, 5, 5), npc: site(-31, 4, 27.6, 2, 2), s0: site(-22.4, 10, -8, 1, 1), s1: site(2.4, 18, -8, 1, 1)
  };
  const map = {
    id: 'clock', name: 'The Clockwork Heart', line: 'Give it back its tooth, and its minute.', cast: 'clock', hazard: null,
    theme: { sky: ['#1a1022', '#9a7048'], fog: [48, 150], sun: '#ffd8a0', light: [1, .86, .68], air: ['#ffd27a', '#c8a060'], abyss: { type: 'dark', colors: ['#140c14', '#2a1a18', '#ffb040'] } },
    floorY: -16,
    palette: { top: '#b89256', side: '#76522e', under: '#46301e', trim: '#f0d488', pattern: 'metal' },
    skins: {
      brass: { top: '#c29c5c', side: '#80602e', under: '#4a361c', trim: '#f8e098', pattern: 'metal' },
      copper: { top: '#b87450', side: '#7a4434', under: '#48281e', trim: '#8ad8c0', pattern: 'metal' },
      oak: { top: '#94603c', side: '#5e3a28', under: '#38221a', trim: '#e8b870', pattern: 'wood', wall: '#8a5434', roof: '#a8383a' },
      iron: { top: '#767486', side: '#48465a', under: '#2c2a3a', trim: '#c8a060', pattern: 'metal', wall: '#565468' },
      face: { top: '#e8dcc0', side: '#80602e', under: '#4a361c', trim: '#f8e098', pattern: 'cloth' },
      gear: { top: '#d8b060', side: '#8a6428', under: '#503a18', trim: '#fff0b0', pattern: 'metal' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [-9.2, 0, 18.4], 'A-B', '@b', [20, 10, 15], 'B-C', '@c', [1, 18, -12], 'C-T', '@top', [-12, 28, -28], '~X-T', '@X', [25, 26, -1], '~C-X', [10, 18, -12], 'G-C:back', [-30, 10, -8], '~S-G'],
    start: [-34, 4, 30], exit: [30, 26, 2],
    flags: ['escape'],
    switches: [{ flag: 'escape', k: 'lever', at: [16.4, 18, -6.6], mode: 'toggle' }],
    checkpoints: [[-34, 4, 30], [-16, 0, 14], [22, 10, 20], [10, 18, -12], [-16, 28, -28], [-28, 10, -8], [30, -2, -28], [30, 26, 2]],
    sites, graph: 'a+b > c > top', gates: [{ id: 'g1', x: -6, y: 21, z: -12, w: 3, yaw: PI / 2, needs: ['c'] }],
    marks: marksOf(sites, [-34, 4, 34], [33.6, 26, 2]),
    portals: { in: { x: -34, y: 4, z: 34, yaw: PI }, out: { x: 33.6, y: 26, z: 2, yaw: -PI / 2 } },
    terraces: terracesOf(sites),
    zones: [
      { x: -34, y: 4, z: 29, r: 5.5, yaw: -.7, pitch: .42, dist: 10 },
      { x: -16, y: 0, z: 14, r: 7, yaw: null, pitch: .6, dist: 9.6 },
      { x: 10, y: 18, z: -15, r: 7, yaw: null, pitch: .46, dist: 10 }
    ],
    secrets: [[-34, -1, 20], [41, 11.5, 39], [-42.8, 11, -1.4]],
    chests: [[33, -2, -30.6], [-33, 10, -12.6], [33.6, 26, -1.8], [-19.4, 28, -24.6]],
    props: ['spring trampoline', 'brass chime bells', 'cuckoo trellis', 'oil can', 'loose gear tooth'],
    mechanic: { id: 'tick_gears', family: 'step' },
    find: { id: 'late_tick', name: 'The Late Tick', at: [-33.8, -1, 20], r: 2, v: 'HOLD', p: { pads: [{ x: -33.8, y: -1, z: 20 }] } },
    arrive: { style: 'walk', name: '', prop() {} },
    leave: { style: 'rise', name: 'The great bell', hint: 'Ring yourself home', prop() {} }
  };
  map.art = a => {
    const K = painter(map, a);
    const br = ['#8a6a34', '#76582a', '#a07e40'], cu = ['#8a4c38', '#743c2e'], dk = '#2c1e18', gold = '#ffd27a', ivory = '#f0e4c4';
    // the works under the floors
    for (const [x, z, w, d, top] of [[-16, 14, 9, 8, -.7], [22, 20, 8, 8, 9.3], [10, -12, 10, 9, 17.3], [-28, -8, 8, 7, 9.3], [-34, 30, 7, 7, 3.3], [30, -28, 10, 10, -2.7]]) {
      K.crag(x, z, w, d, top, -16, x > 0 ? cu : br, 'metal', { taper: .1, step: 4 });
      for (let y = top - 1.6; y > -15; y -= 4) K.box(x, y, z, w + .8, .4, d + .8, gold, 'metal');
    }
    // each archway is a great cog you step through
    for (const g of rings) { const c = Math.cos(g.yaw), n = Math.sin(g.yaw); for (let i = -1; i <= 15; i++) { const an = i / 14 * PI, u = -Math.cos(an) * 4.4, y = g.y + 2.4 + Math.sin(an) * 5; K.box(g.x + c * u, y, g.z - n * u, 1, 1, .6, i % 2 ? '#c8a060' : '#8a6a34', 'metal', g.yaw, 0, an); } K.glow(g.x, g.y + 7.9, g.z, .5, .5, .5, gold); }
    // the shafts the three spirals wind round: a mainspring, a bell post, a weight well
    K.post(36.5, 20, -16, 17, .7, br[1], 'metal');
    for (let i = 0; i < 190; i++) { const an = i * .62, y = -14 + i * .155; K.box(36.5 + Math.sin(an) * 2, y, 20 + Math.cos(an) * 2, 1.35, .3, .36, i % 16 < 8 ? '#d8b460' : '#c8ccd8', 'metal', an); }
    K.glow(36.5, 17.8, 20, 1, 1.2, 1, gold);
    K.post(25.3, -9.6, -16, 30, .6, br[0], 'metal');
    for (let y = -6, i = 0; y < 28; y += 4.2, i++) { const an = i * 1.9, x = 25.3 + Math.sin(an) * 1.5, z = -9.6 + Math.cos(an) * 1.5; K.box((x + 25.3) / 2, y + 1.1, (z - 9.6) / 2, .24, .24, 1.6, br[2], 'metal', an); K.box(x, y + .4, z, .8, 1, .8, '#e8b83a', 'metal', an); K.box(x, y - .2, z, 1.25, .3, 1.25, '#d8a828', 'metal', an); K.glow(x, y - .5, z, .24, .3, .24, gold); }
    for (const [dx, dz, low] of [[1.4, 0, 8], [-1.4, .6, 20], [0, -1.5, -2]]) { for (let y = low; y < 34; y += .55) K.box(-27 + dx, y, -21.4 + dz, (y * 2 | 0) % 2 ? .14 : .36, .56, (y * 2 | 0) % 2 ? .36 : .14, '#8a8498', 'metal'); K.box(-27 + dx, low - 1.2, -21.4 + dz, 1.2, 2.4, 1.2, '#c8a060', 'metal', .5); K.glow(-27 + dx, low - 2.6, -21.4 + dz, .5, .3, .5, gold); }
    // gears turning below and behind: solid wheels with teeth
    const wheel = (x, y, z, r, c, speed, flat) => {
      const g = a.group(x, y, z, (b, l) => {
        const n = Math.max(10, Math.round(r * 3.4));
        for (let i = 0; i < n; i++) { const an = i / n * TAU, cs = Math.cos(an), sn = Math.sin(an);
          if (flat) { b.box(cs * r * .86, 0, sn * r * .86, r * .34, .7, r * .34, c, 'metal', 0, -an, 0); if (i % 2) b.box(cs * r * 1.12, 0, sn * r * 1.12, r * .2, .6, r * .14, c, 'metal', 0, -an, 0); }
          else { b.box(cs * r * .86, sn * r * .86, 0, r * .34, r * .34, .7, c, 'metal', 0, 0, an); if (i % 2) b.box(cs * r * 1.12, sn * r * 1.12, 0, r * .2, r * .14, .6, c, 'metal', 0, 0, an); }
        }
        for (let i = 0; i < 3; i++) { const an = i / 3 * PI; if (flat) b.box(0, .02 * i, 0, r * 1.7, .4, r * .13, c, 'metal', 0, -an, 0); else b.box(0, 0, .02 * i, r * 1.7, r * .13, .4, c, 'metal', 0, 0, an); }
        l.box(0, flat ? .4 : 0, flat ? 0 : .4, r * .22, flat ? .2 : r * .22, flat ? r * .22 : .2, gold);
      });
      a.anim((dt, t) => { const q = t * speed, s = Math.floor(q) + Math.min(1, (q % 1) * 3); if (flat) g.rotation.y = s * .26; else g.rotation.z = s * .26; });
    };
    wheel(-2, -6, 16, 7, '#8a6a34', .5, true); wheel(10, -9, 8, 6, '#8a4c38', -.5, true); wheel(-20, -5, -20, 8, '#76582a', .5, true); wheel(16, -7, -34, 6.5, '#a07e40', -.5, true);
    wheel(-26, 2, 2, 5, '#a07e40', .5, false); wheel(34, 5, -2, 5.5, '#76582a', -.5, false); wheel(-2, 4, -30, 6, '#8a4c38', .5, false); wheel(-44, 18, -16, 7, '#8a6a34', -.5, false);
    wheel(6, 6, 33, 5.5, '#76582a', .5, false); wheel(-44, 2, 22, 6, '#8a4c38', -.5, false);

    // inlays: the mainspring coil, the escapement wheel and the great cog on the gallery
    for (let i = 0; i < 120; i++) { const t = i * .2, rr = 1 + i * .044; K.decal(-16 + Math.sin(t) * rr, 0, 14 + Math.cos(t) * rr, rr * .21 + .1, .22, i % 2 ? '#e8c878' : '#f8e098', t, .024); }
    K.hoop(22, 10, 20, 5.2, '#e8a878', .5); K.hoop(22, 10, 20, 2, '#8ad8c0', .34); K.spokes(22, 10, 20, 2, 5, 6, '#e8a878', .5); K.spokes(22, 10, 20, 5.4, 6, 24, '#8ad8c0', .5);
    K.hoop(10, 18, -12, 7.4, '#8a6428', .22); K.hoop(10, 18, -12, 1.2, '#8a6428', .4);
    K.hoop(-28, 10, -8, 3.8, '#c8a060', .6); K.spokes(-28, 10, -8, 4, 5, 14, '#c8a060', .7); K.hoop(-28, 10, -8, 1.3, '#c8a060', .5); K.spokes(-28, 10, -8, 1.3, 3.6, 5, '#c8a060', .4);
    /* the giant translucent clock face with sweeping hands */
    const fx = 8, fy = 29, fz = -40, R = 14;
    for (let i = 0; i < 56; i++) { const an = i / 56 * TAU; K.box(fx + Math.cos(an) * R, fy + Math.sin(an) * R, fz, 1.9, 1.9, 1.4, br[i % 3], 'metal', 0, 0, an); if (i % 2) K.box(fx + Math.cos(an) * (R + 1.4), fy + Math.sin(an) * (R + 1.4), fz - .2, 1.2, 1, 1, gold, 'metal', 0, 0, an); }
    for (let i = -6; i <= 6; i++) { const w = 2 * Math.sqrt(Math.max(1, (R - 1) * (R - 1) - i * i * 4.6)); a.glow(fx, fy + i * 2.15, fz - 1.4, w, 2.19, .3, i % 2 ? '#d8c8a0' : '#e4d6b0'); }
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, big = i % 3 === 0; a.box(fx + Math.sin(an) * 11, fy + Math.cos(an) * 11, fz - .8, big ? .9 : .5, big ? 2.4 : 1.4, .4, dk, 'metal', 0, 0, -an); }
    for (const [len, w, speed, z] of [[11, .5, .42, .3], [7.5, .8, .035, -.1]]) {
      const g = a.group(fx, fy, fz + z, (b, l) => { b.box(0, len / 2 - .6, 0, w, len, .3, dk, 'metal'); b.box(0, len - .4, 0, w * 2.4, w * 2.4, .3, dk, 'metal', 0, 0, .785); l.box(0, 0, .2, 1.1, 1.1, .2, gold, 'plain', 0, 0, .785); });
      a.anim((dt, t) => { g.rotation.z = -(Math.floor(t) + Math.min(1, (t % 1) * 5)) * speed * (len > 9 ? .25 : 1); });
    }
    K.post(fx - R, fz, -16, fy, 2.2, br[1], 'metal'); K.post(fx + R, fz, -16, fy, 2.2, br[1], 'metal');
    // the pendulum, swinging in its well
    const pend = a.group(36, 25, -30, (b, l) => { b.box(0, -10, 0, .4, 20, .4, '#c8a060', 'metal'); for (const [w, h] of [[4.4, 2.8], [2.8, 4.4], [3.8, 3.8]]) b.box(0, -21, 0, w, h, .8, '#d8b460', 'metal'); l.box(0, -21, .5, 1.4, 1.4, .1, gold, 'plain', 0, 0, .785); });
    a.anim((dt, t) => { pend.rotation.z = Math.sin(t * PI / 2) * .14; });
    K.post(40.4, -30, -16, 26, 1.4, br[0], 'metal'); K.box(38.4, 25.6, -30, 5.4, .8, 1.2, br[2], 'metal');
    // bell cote: posts, a cap and brass bells
    for (const [dx, dz] of [[-5.5, -5.5], [5.5, -5.5], [5.5, 5.5], [-5.5, 5.5]]) K.post(30 + dx, 2 + dz, 20, 32, .5, br[2], 'metal');
    K.box(30, 32.2, 2, 12.4, .5, 12.4, '#a8383a', 'roof'); K.box(30, 33, 2, 8, 1.1, 8, '#8a2c30', 'roof'); K.box(30, 34.2, 2, 4, 1.3, 4, '#a8383a', 'roof'); K.glow(30, 35.4, 2, .6, 1.2, .6, gold);
    for (const z of [-1, 2, 5]) { K.box(35.5, 30.6, z, .2, 1.6, .2, dk); K.box(35.5, 29.6, z, 1, .8, 1, '#e8b83a', 'metal'); K.box(35.5, 29.1, z, 1.3, .3, 1.3, '#d8a828', 'metal'); }
    for (let y = 8; y < 25; y += 4) K.box(30, y, 2, 2.4, .5, 2.4, gold, 'metal'); K.post(30, 2, -16, 25.3, 1.8, br[1], 'metal');
    // springs, oil cans and loose teeth on their own stands
    const stand = (x, y, z) => K.post(x, z, y - 9, y - .1, .9, br[1], 'metal');
    const spring = (x, y, z) => { stand(x, y, z); for (let i = 0; i < 6; i++) K.box(x, y + .15 + i * .24, z, 1.3, .1, 1.3, i % 2 ? '#c8ccd8' : '#9aa0b0', 'metal', i * .5); K.box(x, y + 1.7, z, 1.5, .24, 1.5, '#d8483a', 'cloth'); };
    spring(-25.6, -.2, 6.2); spring(31, 9.8, 26.4); spring(-36.4, 9.8, -1.2);
    const oilcan = (x, y, z, c) => { stand(x, y, z); K.box(x, y + .6, z, 1.3, 1.2, 1.3, c, 'metal'); K.box(x, y + 1.35, z, .7, .3, .7, c, 'metal'); K.box(x + .9, y + 1.5, z, 1.4, .18, .18, '#c8ccd8', 'metal', 0, 0, .45); K.box(x - .85, y + .7, z, .2, .9, .4, dk, 'metal'); };
    oilcan(-37, 9.8, -15, '#4a8a7a'); oilcan(-45, 10.6, -4, '#d8483a'); oilcan(31.6, 9.8, 12, '#4a6aa8');
    for (const [x, y, z, s] of [[-6.4, -.1, 22.6, 1.4], [20.5, 17.9, -21.4, 1], [13.4, 9.6, 28.4, 1.1], [-38.6, 3.6, 36, 1.3]]) { stand(x, y, z); K.box(x, y + .4 * s, z, 1.6 * s, .8 * s, 1.1 * s, '#d8b460', 'metal', .7); K.box(x, y + 1 * s, z, .9 * s, .6 * s, 1 * s, '#e8c878', 'metal', .7); }
    // the cuckoo's trellis outside its house
    for (const x of [-21.8, -10.2]) K.post(x, -34, 20, 34, .4, '#5e3a28', 'wood');
    for (let y = 30; y < 35; y += 1.3) K.box(-16, y, -34, 11.6, .2, .3, '#8a5434', 'wood');
    K.ball(-16, 35.6, -34, 1.1, '#ffd23d', 'fur'); K.box(-16, 35.3, -32.9, .5, .4, .9, '#ff7a3a'); for (const s of [-1, 1]) K.glow(-16 + s * .45, 36.1, -33, .24, .24, .2, '#1a1010');
    // inside the face room: numerals painted on the floor and a rail of candles of light
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; K.decal(10 + Math.sin(an) * 6.6, 18, -12 + Math.cos(an) * 6.6, .34, 1.3, '#5a4020', an, .02); }
    for (const x of [1.4, 5.7, 14.3, 18.6]) { K.post(x, -20.9, 8, 23, .5, br[2], 'metal'); K.glow(x, 23.3, -20.9, .7, .7, .7, gold); }
    K.box(10, 22.4, -21, 17.6, .3, .3, br[0], 'metal');
    // chains and hanging weights
    for (const [x, z, y0] of [[-6, -4, 6], [14, 30, 2], [-10, 26, 8], [40, 6, 6]]) { for (let y = y0; y < 44; y += .5) K.box(x, y, z, (y * 2 | 0) % 2 ? .12 : .34, .52, (y * 2 | 0) % 2 ? .34 : .12, '#5a5468', 'metal'); K.box(x, y0 - 1.4, z, 1.8, 2.8, 1.8, '#c8a060', 'metal', .5); }
    for (const [x, y, z] of [[-16, 4, 14], [10, 22, -12], [22, 13, 20], [-28, 13, -8], [30, 29, 2]]) a.sparkle(x, y, z, 6, ['#ffd27a', '#fff0c8'], 1.3, .25);
  };
  return map;
})();

/* ================================================================================================
   46  The Forest of Watching Eyes: a floor of roots, a floor of branches, a hollow tree
   ================================================================================================ */
const forest = (() => {
  const P = plan();
  const root = { skin: 'root' }, branch = { skin: 'branch', look: 'branch' }, moss = { skin: 'moss' }, nest = { skin: 'nest' };
  P.deck(0, 0, 36, 10, 8, { ...moss, hold: 'pillar' });                                   // S  forest mouth
  P.deck(-22, 0, 14, 16, 14, { ...moss });                                  // A  root glade
  P.chamfer(20, 10, 18, 15, 15, 3, { ...nest });                                             // B  the east nest
  P.disc(-10, 18, -16, 9.3, { ...nest, hold: 'none' });                                   // C  the great nest
  // the forest floor: lumpy moss between the trunks, joining the mouth to the glade
  for (const [x, z, r] of [[-12, 30, 7.6], [-8, 20, 8.6], [-22, 30, 6]]) P.disc(x, 0, z, r, { ...moss, hold: 'none' });
  P.disc(14, 28, -30, 5.4, { ...nest, hold: 'none' });                                    // T  eyed crown
  P.room(-34, -5, -18, 9, 9, { skin: 'burrow', roof: 'cave', h: 4, doors: [{ side: 's', w: 3, at: -.5 }, { side: 'e', w: 3 }] });   // H burrow
  P.room(26, 6, -6, 12, 12, { skin: 'hollow', roof: 'none', h: 5, doors: [{ side: 'w', w: 3 }, { side: 's', w: 3 }, { side: 'n', w: 3, at: -3 }] });   // O hollow trunk
  P.deck(-40, 12, 22, 10, 10, { ...root });                                 // X  moss gate

  P.pa('S-A', [[-5, 0, 36], [-16, 0, 32], [-20, 0, 21]], { ...root });
  P.st('S-B', [[5, 0, 34], [13, 3, 28.6], [23, 6, 36], [23, 10, 25.1]], { ...root, under: 'open' });
  P.pa('A-O', [[-14, 0, 12], [-2, 0, 6], [8.6, 3, 6], [12, 5, -5], [20, 6, -6]], { ...root });
  P.st('O-B', [[26, 6, 0], [22, 10, 10.9]], { ...root, under: 'open' });
  P.sp('O-T', { x: 23, z: -19, r: 7, y0: 6, y1: 28, sweep: PI * 585 / 180, skin: 'hollow', look: 'stairs' });
  P.pa('helix-T', [[19.5, 28, -25.06], [15.2, 28, -28.2]], { skin: 'hollow', w: 3 });
  P.pa('B-C', [[13, 10, 18], [1, 13, 15.6], [-6, 15, 4], [-5, 18, -9]], { ...branch });
  P.sp('A-C', { x: -23, z: 1, r: 6, y0: 0, y1: 18, sweep: 3 * PI, flat: .5, ...branch });
  P.pa('helix-C', [[-23, 18, -5], [-21, 18, -7.6], [-17, 18, -10.6]], branch);
  P.st('C-T', [[-1.6, 18, -12], [9.5, 23, -17], [1, 26, -31], [8.9, 28, -31]], { ...branch, under: 'open' });
  P.st('A-H', [[-28, 0, 7], [-28, -2, -2], [-34.5, -5, -13.5]], { skin: 'burrow', under: 'open' });
  P.lift('H-C', { x: -27.6, y: -5, z: -18, w: 3.8, d: 3.8, to: [8.3, 23, -2.4], mode: 'rider', speed: 5, skin: 'nest', look: 'plank' });
  P.st('C-X', [[-15.4, 18, -23], [-27, 17, -18.5], [-32, 16.5, -10], [-36, 16, -18], [-43.4, 14, -5], [-43.6, 13, 5], [-43.4, 12, 17]], { ...branch, w: 2.8, under: 'open' });
  P.sp('X-A', { x: -35, z: 12, r: 5, y0: 12, y1: 0, sweep: -7 * PI / 2, ...root, look: 'stairs' });
  P.zip('T-S', [14, 28, -34.4], [2, 0, 35], { shortcut: true });
  // secrets: the winking eye's hollow, the Clearer's tray perch, the low root cellar
  P.br('wink', [27, 10, 18], [39, 11, 8], { ...branch, w: 2.4, sag: .4 });
  P.disc(40.4, 11, 6, 2.8, { ...nest });
  P.br('perch', [-6, 18, -23], [-10, 19, -38], { ...branch, w: 2.4, sag: .5 });
  P.disc(-10, 19, -40.6, 2.8, { ...nest });
  P.st('cellar', [[-16, 0, 7], [-11, -1, -4], [-8, -3, -12]], { skin: 'burrow', w: 2.6, under: 'open' });
  P.deck(-6.8, -3, -14.6, 6, 5.2, { skin: 'burrow' });

  // trunks to wander between on the floor; the first one is watching you as you arrive
  const wood_ = [[-7, 26.6, 3.6, 10], [-13.5, 31.5, 1.8, 12], [-2.4, 16.4, 1.4, 13], [-20.6, 30.5, 1.5, 11], [-9.5, 36.4, 1.1, 9], [-14.4, 23.6, 2.4, 14], [-9.8, 17.4, 2.2, 12], [-7.6, 22.8, 2.4, 8]];
  for (const [x, z, w, h] of wood_) P.bump(x, 0, z, w, h, w);
  // a fallen giant lies across the short way, so the floor is something you pick a path through
  P.add({ k: 'block', x: -12.4, z: 24.8, y0: -.2, y1: 1.7, w: 9.6, d: 1.3, yaw: PI / 4, hide: true });
  const roots_ = [...P.arches('S-B', [.14], { style: 'root' }), ...P.arches('C-X', [.3, .42, .66, .78], { style: 'root' }), ...P.arches('A-O', [.3, .72], { style: 'root' }), ...P.arches('cellar', [.55], { style: 'root' })];

  // the long limb past the moss gate: out to a lone nest where nothing but eyes keeps you company
  P.br('limb', [-40, 12, 26], [-41, 12, 42], { ...branch, w: 2.4, sag: .3 }); P.disc(-41, 12, 42, 3, { ...nest });
  const sites = {
    a: site(-22, 0, 14, 16, 14), b: site(20, 10, 18, 14, 14), c: site(-10, 18, -16, 18, 14), top: site(14, 28, -30, 6, 6),
    lm: site(-10, 18, -21.6, 4, 2), hide: site(-34, -5, -18, 5, 5), npc: site(-3.4, 0, 34, 2, 2), s0: site(-14.6, 0, 12, 1, 1), s1: site(19.4, 6, -6, 1, 1)
  };
  sites.s0.y = .1;
  const map = {
    id: 'eyes', name: 'The Forest of Watching Eyes', line: 'When they look, stop.', cast: 'eyes', hazard: null,
    theme: { sky: ['#03060c', '#1c4038'], fog: [38, 130], sun: '#c8ffe0', light: [.66, .9, .84], air: ['#8affb0', '#ffe86a'], abyss: { type: 'dark', colors: ['#04100e', '#0c2620', '#8affb0'] } },
    floorY: -14,
    palette: { top: '#5a3c50', side: '#3a2638', under: '#241826', trim: '#8a6a7a', pattern: 'bark' },
    skins: {
      moss: { top: '#3e8660', side: '#2c4440', under: '#1c2a2c', trim: '#8ad89a', pattern: 'leaf' },
      root: { top: '#6c4a5c', side: '#3e2a3c', under: '#261a28', trim: '#a8809a', pattern: 'bark' },
      branch: { top: '#7a5668', side: '#46304a', under: '#2c1e30', trim: '#b890a8', pattern: 'bark' },
      nest: { top: '#8a7a48', side: '#4e3a38', under: '#2e2228', trim: '#d8c878', pattern: 'leaf' },
      hollow: { top: '#a07858', side: '#5a3c34', under: '#362420', trim: '#e8c08a', pattern: 'wood', wall: '#4a3040' },
      burrow: { top: '#4a5c58', side: '#2c3238', under: '#1c2028', trim: '#7ac0a8', pattern: 'stone', wall: '#343c48' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [-14, 0, 12], 'A-O', '@O', 'O-B', '@b', [13, 10, 18], 'B-C', '@c', [-2, 18, -15], 'C-T', '@top', 'T-S', '@S', 'S-A', [-22, 0, 15], [-27, 0, 11], '~X-A', '@X'],
    start: [0, 0, 36], exit: [-40, 12, 22],
    volumes: [
      { k: 'watch', x: -1, y: 0, z: 6, w: 18, h: 6, d: 6, cycle: { open: 2.6, closed: 4.4 }, back: 4, cover: [[-2, 1, 6, 1.5], [9, 3, 6, 1.6]] },
      { k: 'watch', x: 4, y: 11, z: 9, w: 14, h: 7, d: 16, cycle: { open: 2.4, closed: 4.2, phase: 3 }, back: 4, cover: [[2, 13, 16, 1.7], [-6, 15, 4, 1.7]] }
    ],
    checkpoints: [[0, 0, 36], [-22, 0, 14], [20, 10, 18], [26, 6, -6], [-10, 18, -16], [14, 28, -30], [-34, -5, -18], [-40, 12, 22]],
    sites, graph: 'a+b > c > top', gates: [{ id: 'g1', x: 23, y: 6, z: -12.2, w: 3, yaw: PI / 2, needs: ['c'] }],
    marks: marksOf(sites, [0, 0, 39.4], [-43.6, 12, 24]),
    portals: { in: { x: 0, y: 0, z: 39.4, yaw: PI }, out: { x: -43.6, y: 12, z: 24, yaw: PI / 2 } },
    terraces: terracesOf(sites),
    zones: [
      { x: 0, y: 0, z: 35, r: 5.5, yaw: .34, pitch: .24, dist: 11 },
      { x: -10, y: 18, z: -18, r: 7, yaw: null, pitch: .5, dist: 9.6 },
      { x: -2, y: 16, z: 0, r: 8, yaw: null, pitch: .72, dist: 8.4 }
    ],
    secrets: [[41, 11, 5.4], [-10, 19, -41.4], [-6, -3, -15.6]],
    chests: [[-37, -5, -20.8], [12.6, 28, -33], [30, 6, -10], [-43, 12, 19]],
    props: ['eye knot', 'chime seed pod', 'glow lamp', 'moss blanket', 'dropped clearer tray'],
    mechanic: { id: 'gaze', family: 'sight' },
    find: { id: 'winking_eye', name: 'The Eye That Winks', at: [40.4, 11, 6], r: 2, v: 'POSE', p: { at: { x: 40.4, y: 11, z: 6 }, seq: [1] } },
    arrive: { style: 'walk', name: '', prop() {} },
    leave: { style: 'walk', name: 'The moss gate', hint: 'Walk between the trunks', prop() {} }
  };
  map.art = a => {
    const K = painter(map, a);
    const bark = ['#342438', '#2a1c2e', '#402c44'], leaf = ['#14362e', '#1c4438', '#102a28', '#245044'], mossC = ['#2a6a4a', '#347a54'];
    const trunk = (x, z, r, y0, y1) => { for (let y = y0; y < y1; y += 3) { const h = Math.min(3, y1 - y) + .05, w = r * (y < y0 + 3 ? 2.3 : 1.7); K.box(x, y + h / 2, z, w, h, w, bark[(y - y0) / 3 % 3 | 0], 'bark'); K.box(x, y + h / 2, z, w * .98, h - .04, w * .98, bark[1], 'bark', PI / 4); } };
    const clump = (x, y, z, s, i) => { K.box(x, y, z, 7 * s, 2.6 * s, 6 * s, leaf[i % 4], 'leaf', i); K.box(x + s, y + 1.8 * s, z - s, 4.4 * s, 2 * s, 4 * s, leaf[(i + 1) % 4], 'leaf', i * 2); K.box(x - 2 * s, y - 1.2 * s, z + s, 4 * s, 1.8 * s, 4 * s, leaf[(i + 2) % 4], 'leaf', i * 3); };
    // eyes in the dark beside every way, and seed lamps between them
    let seen = 0;
    for (const w of Object.values(map.walks)) {
      if (!w.pts) continue;
      for (let k = 0; k + 1 < w.pts.length; k++) {
        const A = w.pts[k], B = w.pts[k + 1], dx = B[0] - A[0], dz = B[2] - A[2], L_ = Math.hypot(dx, dz);
        for (let d = 2.5; d < L_; d += 6) {
          const i = seen++, side = i % 2 ? 1 : -1, off = 2.7 + hash(i, 3) * 1.6, u = d / L_;
          const x = A[0] + dx * u + dz / L_ * off * side, y = A[1] + (B[1] - A[1]) * u - .5 - hash(i, 5), z = A[2] + dz * u - dx / L_ * off * side;
          if (i % 3) { const yaw = Math.atan2(-dz * side, dx * side), c = ['#ffe86a', '#ff6a7a', '#8affd0'][i % 3 === 1 ? 0 : (i % 2) + 1]; K.box(x, y, z, 1.3, .9, .5, bark[i % 3], 'bark', yaw); for (const e of [-.32, .32]) K.glow(x + Math.cos(yaw) * e + Math.sin(yaw) * .3, y + .05, z - Math.sin(yaw) * e + Math.cos(yaw) * .3, .36, .24, .08, c, yaw); }
          else { K.post(x, z, y - 3, y + 1, .14, '#4a6a5a', 'leaf'); K.glow(x, y + 1.3, z, .46, .56, .46, '#8affb0'); }
        }
      }
    }
    // the trunks on the forest floor, each with its knot-eyes; the big one stares straight at the mouth
    const stare = (x, y, z, s, ph) => {
      const g = a.group(x, y, z, (b, l) => { b.box(0, 0, -.1, s * 2.5, s * 1.8, .24, '#8a6a7a', 'bark'); l.box(0, 0, .06, s * 2, s * 1.2, .12, '#fff4c8'); l.box(0, 0, .14, s * .95, s * 1.1, .08, '#ff3a5a'); l.box(0, 0, .2, s * .28, s, .06, '#14060a'); l.box(s * .5, s * .3, .24, s * .24, s * .24, .04, '#ffffff'); });
      a.anim((dt, t) => { g.scale.y = Math.sin(t * .8 + ph) > .94 ? .1 : 1; });
    };
    wood_.forEach(([x, z, w, h], i) => {
      for (let y = -14; y < h; y += 3) { const hh = Math.min(3, h - y) + .05, q = w * (y >= -2 && y < 1 ? 1.08 : .98); a.box(x, y + hh / 2, z, q, hh, q, bark[(y + 14) / 3 % 3 | 0], 'bark'); }
      for (let k = 0; k < 5; k++) { const an = k / 5 * TAU + i; K.box(x + Math.sin(an) * w * .9, -.4, z + Math.cos(an) * w * .9, .5, .9, w * 1.1, bark[2], 'bark', an); }
      clump(x, h + 1.2, z, .34 + w * .09, i);
      if (i) stare(x, 2.4 + (i % 3), z + w / 2 + .12, .32 + (i % 2) * .08, i * 1.9);
    });
    a.box(-12.4, .75, 24.8, 10, 1.6, 1.5, bark[0], 'bark', 0, PI / 4, 0); a.box(-12.4, .75, 24.8, 9.8, 1.2, 1.8, bark[2], 'bark', 0, PI / 4, 0);
    for (let i = -2; i <= 2; i++) a.box(-12.4 + i * 1.3, 1.6, 24.8 - i * 1.3, 1.1, .22, 1.3, mossC[(i + 2) % 2], 'leaf', 0, PI / 4, 0);
    stare(-7.95, 4.3, 28.56, .74, 0); stare(-6.05, 4.3, 28.56, .74, 0);
    a.box(-7, 1.9, 28.46, 2, .34, .2, '#14060a', 'bark');
    for (let i = 0; i < 9; i++) a.glow(-7 + (i - 4) * .22, 1.92 - (i % 2) * .12, 28.58, .16, .2, .06, '#ffe86a');
    for (const [x, z, r] of [[-12, 30, 7.6], [-8, 20, 8.6], [-22, 30, 6]]) { K.litter(x, 0, z, r * 1.5, r * 1.5, ['#8a5a3a', '#a87838', '#5a9a50', '#2a6a4a'], 30, .7, r); K.crag(x, z, r * 1.15, r * 1.15, -.7, -6, ['#2a1c2e', '#1c2a2c'], 'bark', { taper: .4 }); }
    for (const [x, z] of [[-16, 24.6], [-5, 27.6], [-18.4, 33], [-8.6, 15.4], [-23.6, 27], [-.6, 21.4], [-14, 35]]) { for (let i = 0; i < 3; i++) { const q = x + (i - 1) * .34, qz = z + (i % 2) * .3, h = .22 + (i % 2) * .16; a.box(q, h / 2, qz, .1, h, .1, '#d8d0c0', 'plain'); a.glow(q, h + .07, qz, .34, .15, .34, i % 2 ? '#6ae8c0' : '#c08aff'); } }
    // the woven rims of the two nests
    const oct = [[-4.6, -7.9], [4.6, -7.9], [7.9, -4.6], [7.9, 4.6], [4.6, 7.9], [-4.6, 7.9], [-7.9, 4.6], [-7.9, -4.6]];
    oct.forEach(([x0, z0], k) => { const [x1, z1] = oct[(k + 1) % 8], len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 1.5); for (let i = 0; i < n; i++) { const u = (i + .5) / n; K.box(20 + x0 + (x1 - x0) * u, 9.85 + (i % 3) * .2, 18 + z0 + (z1 - z0) * u, 2, .34, .4, ['#8a7a48', '#a89458', '#6a5638'][i % 3], 'wood', Math.atan2(-(z1 - z0), x1 - x0) + (i % 2 ? .4 : -.4)); } });
    for (const [cx, y, cz, r] of [[-10, 18, -16, 9.7]]) for (let i = 0; i < 44; i++) { const an = i / 44 * TAU; K.box(cx + Math.sin(an) * r, y - .15 + (i % 3) * .2, cz + Math.cos(an) * r, 2, .34, .4, ['#8a7a48', '#a89458', '#6a5638'][i % 3], 'wood', an + PI / 2 + (i % 2 ? .4 : -.4)); }
    // fallen leaves, moss patches and old carved eyes on the floors
    for (const [x, y, z, w, d, seed] of [[-22, 0, 14, 15, 13, 41], [20, 10, 18, 13, 13, 42], [-10, 18, -16, 17, 13, 43], [0, 0, 36, 9, 7, 44]]) { K.litter(x, y, z, w, d, ['#8a5a3a', '#a87838', '#5a7a40', '#6a4a50'], 26, .4, seed); K.litter(x, y, z, w * .9, d * .9, ['#2a6a4a', '#347a54'], 10, 1.2, seed + 9); }
    for (const [x, y, z, c] of [[-22, 0, 14, '#b8f0c0'], [20, 10, 18, '#ffe86a'], [-10, 18, -16, '#ff9a8a']]) {
      for (let i = -9; i <= 9; i++) { const u = i / 9, h = (1 - u * u) * 2.3; for (const e of [-1, 1]) K.decal(x + u * 5, y, z + e * h, .62, .24, c, -Math.atan(e * -2 * u * 2.3 / 5), .03); }
      K.hoop(x, y, z, 1.7, c, .3); K.decal(x, y, z, .5, 2.2, c, 0, .034);
    }
    // the great trunks the decks sit in
    for (const [x, z, r, top] of [[-22, 14, 3.4, -.8], [20, 18, 2.8, 9.2], [-10, -16, 3.6, 17.2], [-40, 22, 2, 11.2], [0, 36, 2, -.8], [-23, 1, 2.6, 17], [23, -19, 3.4, 27], [14, -34.4, 1.6, 27.2]]) trunk(x, z, r, -14, top);
    // roots sprawling below
    for (let i = 0; i < 26; i++) { const x = -42 + hash(i, 1) * 84, z = -40 + hash(i, 2) * 78; K.box(x, -12.6 + hash(i, 3) * 2, z, 6 + hash(i, 4) * 6, .9, 1, bark[i % 3], 'bark', hash(i, 5) * PI, 0, (hash(i, 6) - .5) * .4); if (i % 4 === 0) K.glow(x, -11.4, z, .3, .3, .3, i % 8 ? '#8affb0' : '#ffe86a'); }

    /* the great eyed tree, looking down from the north */
    const gx = -10, gz = -34;
    for (let y = -14; y < 34; y += 3) { const w = 9.4 - y * .08; K.box(gx, y + 1.5, gz, w, 3.05, w * .8, bark[(y + 14) / 3 % 3 | 0], 'bark'); K.box(gx, y + 1.5, gz, w * .86, 3, w * .9, bark[1], 'bark', PI / 4); }
    for (let i = 0; i < 9; i++) { const q = -1.5 + i * .375; for (let k = 1; k <= 6; k++) K.box(gx + Math.sin(q) * k * 2.2, 33 + Math.cos(q) * k * 1.3, gz - 1, 2.2 - k * .2, 2.2 - k * .2, 1.6, bark[i % 3], 'bark', 0, 0, -q); clump(gx + Math.sin(q) * 15, 33 + Math.cos(q) * 9, gz - 3, 1.3, i); }
    const eye = (x, y, z, s, yaw, ph) => {
      if (!K.clear(x, y, z, s * 2.4, s * 1.8, s * 2.4)) return;
      const g = a.group(x, y, z, (b, l) => { l.box(0, 0, 0, s * 2, s * 1.2, .3, '#fff0c0'); l.box(0, 0, .18, s * .9, s * 1.1, .1, '#ff3a5a'); l.box(0, 0, .25, s * .24, s, .08, '#14060a'); l.box(s * .5, s * .3, .3, s * .22, s * .22, .04, '#ffffff'); b.box(0, s * .78, .06, s * 2.4, s * .4, .5, '#402c44', 'bark'); b.box(0, -s * .78, .06, s * 2.4, s * .4, .5, '#402c44', 'bark'); });
      g.rotation.y = yaw;
      a.anim((dt, t) => { g.scale.y = Math.sin(t * .9 + ph) > .93 ? .08 : 1; });
    };
    eye(gx - 3, 26, gz + 5.6, 2.8, .08, 0); eye(gx + 3, 26, gz + 5.6, 2.8, -.08, 0); eye(gx, 12, gz + 6, 1.1, 0, 2);
    // eye knots on the lesser trunks
    eye(-22, 6.4 - 11, 19.4, 1, 0, 1); eye(20, 4, 22.2, .9, .2, 3); eye(-23, 9, 4.6, .9, 0, 4); eye(23, 16, -14.2, 1.1, 0, 5); eye(-39, 5, 27, .8, -.4, 2.4); eye(40.4, 14.6, 2.4, .8, -.3, 4.4); eye(14, 20, -31.4, .7, 0, 1.7);
    // standing trunks and canopy all round, with eyes in the dark
    for (let i = 0; i < 16; i++) { const x = i < 6 ? -52 + i * 3 : i < 11 ? 38 + (i - 6) * 3.4 : -36 + (i - 11) * 17, z = i < 6 ? -40 + i * 14 : i < 11 ? -40 + (i - 6) * 17 : -52, top = 16 + hash(i) * 16; trunk(x, z, 1.4 + hash(i, 2), -14, top); clump(x, top + 1, z, .9 + hash(i, 3) * .5, i); if (i % 2) eye(x + (x < 0 ? 1.6 : -1.6), top - 7, z + 1.8, .7, x < 0 ? .6 : -.6, i); }
    // the hollow tree: bark walls rising behind the spiral stair
    for (let i = 0; i < 26; i++) { const q = PI / 2 + i / 25 * PI, x = 23 + Math.sin(q) * 9.8, z = -19 + Math.cos(q) * 9.8, top = 24 + hash(i, 7) * 10; for (let y = -14; y < top; y += 8) K.box(x, y + 4, z, 1.6, 8.05, 1.2, bark[(i + (y + 14) / 8) % 3 | 0], 'bark', q); if (i % 6 === 2) K.glow(x - Math.sin(q) * .7, 12 + i * .5, z - Math.cos(q) * .7, .4, 1.1, .4, '#ffe86a'); }
    // glow lamps on stalks beside the walks
    const lamp = (x, y, z) => { K.post(x, z, y - 8, y + 1.2, .18, '#4a6a5a', 'leaf'); K.glow(x, y + 1.55, z, .6, .7, .6, '#ffe86a'); K.box(x, y + 2.05, z, .9, .24, .9, '#2a6a4a', 'leaf', .6); };
    for (const [x, y, z] of [[5.8, 0, 32], [-5.8, 0, 32], [-31, 0, 22], [-13, 0, 22], [28, 10, 26], [12, 10, 10.4], [-.4, 18, -23.6], [-19.8, 18, -23.6], [32.6, 6, .6], [-45, 12, 28], [-34.6, 12, 28]]) lamp(x, y, z);
    // chime seed pods hanging on long stems
    for (const [x, y, z] of [[29, 15, 12], [-3, 23, -26], [-33, 7, 22], [33, 13, 26], [-16, 23, -28]]) for (let i = 0; i < 3; i++) { K.box(x + i * .9, y + 1.6 - i * .4, z, .06, 3, .06, '#3a5a48'); K.ball(x + i * .9, y - i * .4, z, .34, ['#ffb05a', '#8ae8ff', '#c8a0ff'][i], 'plain', true); }
    // moss blankets draped under the decks and mushrooms
    for (const [x, y, z, w, d] of [[-22, -.7, 14, 16.4, 14.4], [20, 9.3, 18, 14.4, 14.4], [-10, 17.3, -16, 18.4, 14.4]]) for (let i = 0; i < 22; i++) { const side = i % 4, u = hash(i, x) - .5, px = x + (side < 2 ? (side ? 1 : -1) * w / 2 : u * w), pz = z + (side < 2 ? u * d : (side === 3 ? 1 : -1) * d / 2), h = .4 + hash(i, z) * 2; K.box(px, y - h / 2, pz, .6, h, .6, mossC[i % 2], 'leaf'); }
    for (let i = 0; i < 24; i++) { const x = -36 + hash(i, 9) * 66, z = -30 + hash(i, 10) * 66, y = -11.4; K.post(x, z, -14, y, .4, '#d8d0c0', 'plain'); K.glow(x, y + .2, z, 1.4, .4, 1.4, i % 2 ? '#6ae8c0' : '#c08aff'); }
    // the Clearer's dropped tray on its perch
    K.box(-10, 18.6, -44.6, 2.2, .14, 1.4, '#c8ccd8', 'metal', .3); K.box(-10.4, 18.9, -44.6, .5, .5, .5, '#f4f0e8', 'cloth'); K.box(-9.5, 18.8, -44.4, .7, .24, .5, '#e8b0c0', 'cloth', .5);
    for (const [x, y, z] of [[-22, 3, 14], [0, 3, 34], [20, 13, 18], [-10, 21, -16], [14, 31, -30], [2, 5, 6]]) a.sparkle(x, y, z, 7, ['#8affb0', '#ffe86a'], 1.8, .2);
  };
  return map;
})();

/* ================================================================================================
   56  The Great Thaw: a glacier valley with a sleeping mammoth for a hill
   ================================================================================================ */
const thaw = (() => {
  const P = plan();
  const snow = { skin: 'snow' }, ice = { skin: 'ice' }, fur = { skin: 'fur' }, ivory = { skin: 'ivory' }, wood = { skin: 'log' };
  P.deck(0, 8, 2, 10, 10, { ...snow, hold: 'pillar' });                                   // S  fur camp
  P.disc(-22, 0, 8, 8.7, { ...ice, hold: 'pillar' }); P.disc(-29.6, 0, 10.6, 2.4, { ...ice, hold: 'none' }); P.disc(-13.8, 0, 6.4, 2.2, { ...ice, hold: 'none' });  P.chamfer(16, 8, 22, 16, 14, 2, { skin: 'ledge', hold: 'pillar' });                           // B  stone ledge
  P.deck(6, 16, -14, 18, 16, { ...fur, hold: 'none' });                                   // C  mammoth back
  P.disc(26, 26, -32, 4.8, { ...ivory, hold: 'none' });                                   // T  tusk tip
  P.room(-32, 4, -26, 9, 9, { skin: 'cave', roof: 'cave', h: 4, doors: [{ side: 's', w: 3 }, { side: 'n', w: 3 }, { side: 'e', w: 3, at: 1.6 }] });   // H first-table cave
  P.deck(-12, 12, -34, 12, 10, { ...wood, hold: 'pillar' });                              // G  fallen giant tree
  P.deck(34, 10, -2, 10, 10, { ...snow, hold: 'pillar' });                                // X  pass

  P.st('S-A', [[-5, 8, -1], [-10, 6.4, -1], [-10, 1.2, 12], [-14.8, 0, 11.6]], { ...snow, under: 'solid' });
  P.br('S-B', [1, 8, 7], [12, 8, 15], { ...wood, w: 2.8, sag: .1 });
  P.st('A-B', [[-18.6, 0, 15.2], [-18, 2, 25], [-6, 5, 27], [8, 8, 24]], { ...snow, under: 'open' });
  P.sp('A-C', { x: -20, z: -7.1, r: 6.6, y0: 0, y1: 16, sweep: 5 * PI / 2, ...ice, look: 'stairs', surf: 'ice' });
  P.br('helix-C', [-13.6, 16, -7.1], [-2, 16, -10.3], { ...ivory, w: 2.8, sag: 0 });
  P.st('B-C', [[20.6, 8, 15.6], [20, 12, 4], [10, 16, 0], [10, 16, -6]], { ...snow, under: 'open' });
  P.sp('C-T', { x: 22, z: -21, r: 7, y0: 16, y1: 26, a0: -PI / 2, sweep: 3 * PI / 2, flat: .7, ...ivory, look: 'stairs' });
  P.st('helix-T', [[22, 26, -28], [23.8, 26, -31]], ivory);
  P.pa('B-X', [[24, 8, 19], [34, 8, 13], [34, 10, 3]], { ...snow, w: 3.2, hold: 'pillar' });
  P.st('X-T', [[34, 10, -7], [41.5, 15, -16], [41.5, 22, -35], [32, 26, -32.9], [28.4, 26, -32.4]], { ...ice, under: 'open' });
  P.st('A-H', [[-29.2, 0, 4.6], [-37, 1, -2], [-32, 4, -21.5]], { ...snow, under: 'open' });
  P.st('H-G', [[-32, 4, -30.5], [-32, 6, -38], [-18, 12, -38]], { ...snow, under: 'open' });
  P.st('G-C', [[-8, 12, -29], [-8, 16, -19], [-3, 16, -19]], { ...wood, under: 'open' });
  P.lift('G-T', { x: -3.9, y: 12, z: -34, w: 4, d: 4, to: [23, 14, 2], mode: 'rider', speed: 5, skin: 'log', look: 'plank' });
  P.zip('T-S', [26, 26, -36], [3, 8, -1], { shortcut: true });
  P.zip('C-A', [-1, 16, -7.4], [-19, 0, 6], { shortcut: true });
  // walking under the mammoth: a snow path between its legs
  P.pa('under', [[5, 8, 2], [6, 8, -10], [12, 8, -20], [24, 8, -9], [29, 10, -5]], { ...snow, hold: 'pillar' });
  // floes that circle in the meltwater; fur rugs give grip on the ice
  P.disc(-33, 0, 20, 2.6, { ...ice, hold: 'none', surf: 'ice', orbit: { cx: -33, cz: 16.4, r: 3.4, period: 14 } });
  P.disc(-40, 0, 20, 2.8, { ...ice, hold: 'none' });
  P.br('floe', [-28.4, 0, 13], [-33, 0, 16.4], { ...wood, w: 2.4 });
  P.disc(-33, 0, 16.4, 2.2, { ...fur, hold: 'pillar', surf: 'grip' });
  P.br('far-floe', [-35, 0, 17], [-38.6, 0, 19], { ...wood, w: 2.4 });
  P.br('cub', [-18, 12, -32], [-28, 13, -19], { ...wood, w: 2.4, sag: .3, shortcut: false });
  P.disc(-29.4, 13, -17, 2.6, { ...snow, hold: 'pillar' });
  P.br('lookout', [20, 8, 29], [28, 10, 39], { ...wood, w: 2.4, sag: .3 });
  P.disc(29.6, 10, 41, 2.8, { ...snow, hold: 'pillar' });

  // shaggy hummocks on the back, standing stones on the ledge, ribs of old ivory over the long ways
  const humps = [[-1.6, -20.4], [13.6, -20.4], [-1.6, -8]];
  for (const [x, z] of humps) P.bump(x, 16, z, 2, 1.5, 2);
  const stones = [[9.2, 17.2], [9.2, 27], [23, 23.6], [13.6, 28.4]];
  for (const [x, z] of stones) P.bump(x, 8, z, .9, 2.8, .9);
  const ribs = [...P.arches('X-T', [.3, .4, .5, .6], { style: 'bone' }), ...P.arches('A-H', [.6, .76], { style: 'bone' }), ...P.arches('A-B', [.46], { style: 'bone' }), ...P.arches('H-G', [.62], { style: 'bone' })];

  const sites = {
    a: site(-22, 0, 8, 16, 16), b: site(16, 8, 22, 16, 14), c: site(6, 16, -14, 18, 16), top: site(26, 26, -32, 6, 6),
    lm: site(12, 8, -18.6, 2, 2), hide: site(-32, 4, -26, 5, 5), npc: site(-2.8, 8, .6, 2, 2), s0: site(1, 8, 7, 1, 1), s1: site(12, 8, 15, 1, 1)
  };
  const map = {
    id: 'mammoth', name: 'The Great Thaw', line: 'Wake it gently. It remembers that winter.', cast: 'mammoth', hazard: null,
    theme: { sky: ['#061a4a', '#86c0dc'], fog: [48, 150], sun: '#ffe8d0', light: [.76, .86, 1], air: ['#ffffff', '#c8e8ff'], abyss: { type: 'water', colors: ['#10385c', '#1c587c', '#a0e0f8'] } },
    floorY: -10,
    palette: { top: '#e8f2fc', side: '#6a86b4', under: '#465c8c', trim: '#ffffff', pattern: 'snow' },
    skins: {
      snow: { top: '#eaf3fd', side: '#7492bc', under: '#48608c', trim: '#ffffff', pattern: 'snow' },
      ice: { top: '#9cd4f2', side: '#4a86bc', under: '#2c5890', trim: '#e8ffff', pattern: 'stone' },
      ledge: { top: '#98a0b0', side: '#5c647c', under: '#3c4258', trim: '#e8f0fa', pattern: 'stone' },
      fur: { top: '#96684a', side: '#6c4432', under: '#482c22', trim: '#d8b088', pattern: 'fur' },
      ivory: { top: '#f4e8c8', side: '#c0a880', under: '#8c7658', trim: '#fffaf0', pattern: 'bone' },
      log: { top: '#a87850', side: '#6c462e', under: '#48301e', trim: '#e8c090', pattern: 'wood' },
      cave: { top: '#8ab8d8', side: '#3c6a98', under: '#284874', trim: '#d8f4ff', pattern: 'stone', wall: '#5c92c0' }
    },
    pieces: P.pieces, walks: P.walks,
    tour: ['S-A', '@a', [-18.6, 0, 15.2], 'A-B', '@b', [20.6, 8, 17], 'B-C', '@c', [15, 16, -20], 'C-T', 'helix-T', '@top', [28.4, 26, -32.4], '~X-T', '@X', [29, 10, -5], '~under', [-3, 8, 0], 'S-A', '@a', [-22, 0, 1], 'A-C', 'helix-C', '@c'],
    start: [0, 8, 3], exit: [34, 10, -2],
    volumes: [{ k: 'water', id: 'melt', x: -24, z: 8, w: 40, d: 40, bed: -8, levels: [-1.4], deep: 'reset', kind: 'water' }],
    checkpoints: [[0, 8, 2], [-22, 0, 8], [16, 8, 22], [6, 16, -14], [26, 26, -32], [34, 10, -2], [-12, 12, -34], [-32, 4, -26]],
    sites, graph: 'a|b > c > top', gates: [{ id: 'g1', x: 10, y: 16, z: -3.6, w: 3, yaw: 0, needs: ['a', 'b'], any: true }],
    marks: marksOf(sites, [0, 8, 6], [37.6, 10, -2]),
    portals: { in: { x: 0, y: 8, z: 6, yaw: PI }, out: { x: 37.6, y: 10, z: -2, yaw: -PI / 2 } },
    terraces: terracesOf(sites),
    zones: [
      { x: 0, y: 8, z: 2, r: 5.5, yaw: -.75, pitch: .24, dist: 11.5 },
      { x: -22, y: 0, z: 8, r: 8, yaw: null, pitch: .56, dist: 9.6 },
      { x: 6, y: 16, z: -14, r: 7, yaw: null, pitch: .6, dist: 9.6 }
    ],
    secrets: [[-29.4, 13, -16.4], [29.6, 10, 41.6], [-40.6, 0, 21]],
    chests: [[-35, 4, -28.6], [-7.6, 12, -37.8], [21.6, 8, 27.6], [37.6, 10, 1.6]],
    props: ['ice lens', 'warm stone', 'fur tent', 'frozen banquet setting', 'drag rope'],
    mechanic: { id: 'glacier_ice', family: 'ice' },
    find: { id: 'thin_winter_table', name: 'The Frozen Table', at: [-32, 4, -26], r: 2, v: 'HOLD', p: { pads: [{ x: -32, y: 4, z: -27.4 }] } },
    arrive: { style: 'walk', name: '', prop() {} },
    leave: { style: 'walk', name: 'The pass', hint: 'Walk through the tusks', prop() {} }
  };
  map.art = a => {
    const K = painter(map, a);
    const rock = ['#54719e', '#48628c', '#6482b0'], glac = ['#7ab8e4', '#64a0d4', '#94ccf0'], fur = ['#7a5038', '#683f2c', '#8a5e42'], deep = '#4c2c1e', tusk = '#fff0d0';
    K.crag(-22, 8, 15, 15, -.7, -10, glac); K.crag(16, 22, 15, 13, 7.3, -10, rock); K.crag(34, -2, 9, 9, 9.3, -10, rock); K.crag(-12, -34, 11, 9, 11.3, -10, rock); K.crag(-32, -26, 12, 12, 3.3, -10, glac, 'stone', { taper: -.15 }); K.crag(0, 2, 8, 8, 7.3, -10, rock);

    // tracks in the snow, cracks in the lake ice, woven rugs on the mammoth's back
    for (let k = 0; k < 7; k++) { const x = -27 + hash(k, 51) * 10, z = 3 + hash(k, 52) * 10; for (let i = 0; i < 4; i++) K.decal(x + Math.cos(i * 1.7 + k) * .8, 0, z + Math.sin(i * 1.7 + k) * .8, .09, 1.6 + hash(k, i) * 1.6, '#e8fbff', i * 1.7 + k + 1.57, .02 + i * .002); }
    K.hoop(-22, 0, 8, 5.6, '#e8fbff', .2, 1); K.litter(16, 8, 22, 15, 13, ['#f4faff', '#c8d8ec'], 60, .6, 53); K.litter(0, 8, 2, 9, 9, ['#c8d8ec', '#b8a890'], 30, .4, 54);
    K.decal(6, 16, -14, 8.6, 7, '#a83a48', 0, .016); K.decal(6, 16, -14, 7.4, 5.8, '#e8c070', 0, .022); K.decal(6, 16, -14, 6.4, 4.8, '#2c5a78', 0, .028);
    for (let i = -2; i <= 2; i++) K.decal(6 + i * 1.3, 16, -14, .8, .8, i % 2 ? '#e8c070' : '#a83a48', PI / 4, .036);
    for (let i = 0; i < 16; i++) for (const e of [-1, 1]) K.decal(6 + (i / 15 - .5) * 8.4, 16, -14 + e * 4, .16, .7, '#e8c070', 0, .02);
    /* the mammoth, frozen mid-stride: you walk on its back and between its legs */
    for (const [x, z, lean] of [[-1, -8.4, -.1], [-1.4, -19, .08], [13, -8.4, .1], [14.4, -17.4, -.12]]) {
      for (let y = -10, i = 0; y < 13; y += 2.3, i++) K.box(x + lean * (13 - y) * .25, y + 1.15, z, 3.4, 2.36, 3.6, fur[i % 3], 'fur');
      K.box(x + lean * 6, -9.4, z + .2, 4.2, 1.4, 4.4, deep, 'fur');
      for (let k = -1; k <= 1; k++) K.box(x + lean * 6 + k * 1.3, -9.6, z + 2.4, .9, .8, .5, tusk, 'bone');
    }
    // body and shaggy flanks under the deck
    for (let x = -2.6; x <= 14.6; x += 3.44) for (let z = -21; z <= -7; z += 3.5) for (const [y, h] of [[12, 2.6], [14.4, 2.3]]) K.box(x, y, z, 3.5, h, 3.55, fur[(x * 3 + z * 7 + y | 0) % 3 < 0 ? 0 : Math.abs((x * 3 + z * 7 + y | 0) % 3)], 'fur');
    for (let i = 0; i < 48; i++) { const side = i % 2, x = -4 + hash(i, 1) * 20, z = side ? -5.6 : -22.4; if (i < 34) K.box(x, 13 - hash(i, 2) * 2.4, z, .8, 1.6 + hash(i, 3) * 2, .5, fur[i % 3], 'fur'); else K.box(side ? -3.8 : 15.8, 13 - hash(i, 2) * 2.4, -22 + hash(i, 1) * 16, .5, 1.6 + hash(i, 3) * 2, .8, fur[i % 3], 'fur'); }
    // its head hangs out from the south side and looks at the camp
    for (const [x, y, z, w, h, d] of [[11.6, 12.4, -4.4, 6.6, 6, 3.6], [11.6, 15, -4.8, 4.6, 1.6, 3], [11.6, 10.4, -3, 3.4, 3, 2.2]]) K.box(x, y, z, w, h, d, fur[1], 'fur');
    for (const sx of [-1, 1]) {
      K.box(11.6 + sx * 4.3, 11.6, -5.2, 2.2, 7, 1, deep, 'fur', 0, 0, sx * .18); K.box(11.6 + sx * 4.3, 11.4, -4.65, 1.3, 4.6, .3, '#b87868', 'fur', 0, 0, sx * .18);
      a.glow(11.6 + sx * 1.7, 13.2, -2.55, 1, .7, .12, '#fff4dc'); a.glow(11.6 + sx * 1.6, 13.15, -2.47, .42, .52, .1, '#1a100c');
      K.box(11.6 + sx * 1.7, 14.1, -2.6, 1.9, .5, .6, deep, 'fur', 0, 0, sx * .22);
      for (let i = 0; i < 20; i++) { const u = i / 19, q = 1.6 - u * 1.1; K.box(11.6 + sx * (2.2 + Math.sin(u * 2.6) * 3), 10.6 - Math.sin(u * 2.5) * 6 + u * u * 3.6, -2.8 + u * 6.4, q, q + .15, q + .25, tusk, 'bone', 0, -.3, sx * u * 1.2); }
    }
    for (let i = 0; i < 11; i++) { const u = i / 10; K.box(11.6 + Math.sin(u * 2.4) * .5, 9.6 - u * 9 + u * u * 1.6, -2.4 + u * 3 - u * u, 2 - u * 1.1, 1.1, 1.9 - u * 1.1, fur[i % 3], 'fur'); }
    // the great tusk the spiral winds round, and its twin
    for (let i = 0; i < 16; i++) { const u = i / 15, q = 3.6 - u * 1.6; K.box(22 + Math.sin(u * 3) * .6, 11 + u * 13.6, -21 + Math.cos(u * 4) * .4, q, 1.3, q, tusk, 'bone', u * 2.2); }
    for (let i = 0; i < 14; i++) { const u = i / 13, q = 3.4 - u * .6; K.box(15.6 + u * 6.4, 8 + u * u * 3.6, -16 - u * 5, q, q, q, tusk, 'bone', u * .6 + .7, 0, u * .4); }
    // tail
    for (let i = 0; i < 7; i++) K.box(-4.6 - i * .5, 14 - i * 1.3, -14 + Math.sin(i) * .3, .9 - i * .08, 1.4, .9 - i * .08, fur[i % 3], 'fur', 0, 0, -.4);
    K.ball(-7.8, 5.4, -14, .8, deep, 'fur');

    // the hump and the great domed head stand above the back, so you see whose back you are on
    for (const [x, y, z, w, h, d] of [[11.6, 16.6, -3.9, 6, 3, 3], [11.6, 18.8, -4.2, 4, 1.8, 2.4], [11.6, 20, -4.4, 2, .9, 1.6]]) K.box(x, y, z, w, h, d, fur[2], 'fur');
    for (const sx of [-1, 1]) { K.box(11.6 + sx * 5.2, 16, -4.6, 2.8, 5, .9, fur[0], 'fur', 0, 0, sx * .5); for (let i = 0; i < 9; i++) { const u = i / 8, q = 1.2 - u * .7; K.box(11.6 + sx * (5 + u * 2.6 - u * u * 2.4), 7.4 + u * u * 12, 3.6 + u * 1.2 - u * u * 2.4, q, q + .5, q, tusk, 'bone', 0, -.3, -sx * u * .4); } }
    for (let i = 0; i < 9; i++) { const x = -1 + i * 1.6; K.box(x, 15.2 + Math.sin(i / 8 * PI) * 2.6 - 2.4, -23.6, 1.8, 4.6, 1.8, fur[i % 3], 'fur', i); }
    for (const [x, z] of humps) { a.box(x, 16.6, z, 2.3, 1.3, 2.3, fur[1], 'fur', 0, .4, 0); a.box(x, 17.5, z, 1.4, .8, 1.4, fur[2], 'fur', 0, .9, 0); }
    for (const [i, [x, z]] of stones.entries()) { a.box(x, 9.3, z, .9, 2.6, .8, '#5c647c', 'stone', 0, i * .7, .06); a.box(x, 10.8, z, 1.1, .4, 1, '#f4faff', 'snow', 0, i * .7, 0); a.glow(x, 9.6, z + .46, .2, .7, .06, '#8ae8ff'); }
    for (const g of ribs) K.icicles(g.x, g.y + g.h + .8, g.z, 4, g.yaw, 4);
    // the blue spire the floe stair winds round
    for (let y = -10, n = 0; y < 22; y += 2.6, n++) { const w = 4.4 - n * .22; K.glow(-20, y + 1.3, -7.1, w, 2.66, w, glac[n % 3], n * .7); K.box(-20, y + 2.6, -7.1, w + .5, .28, w + .5, '#f4faff', 'snow', n * .7 + .5); }

    // cliffs of the valley, blue ice on their faces
    for (const [x, z, w, d, top] of [[-44, -12, 6, 34, 16], [-44, 36, 6, 14, 10], [-24, -48, 20, 6, 22], [2, -48, 22, 6, 30], [46, -46, 8, 10, 34], [46, 14, 6, 30, 16], [-12, 44, 30, 6, 6], [45, 40, 8, 10, 12]]) {
      K.crag(x, z, w, d, top, -10, rock, 'stone', { taper: .1, step: 4.6 }); K.box(x, top + .4, z, w - .4, .8, d - .4, '#f4faff', 'snow');
      for (let i = 0; i < Math.max(w, d) / 3; i++) { const u = (i + .5) / (Math.max(w, d) / 3) - .5, h = 4 + hash(i, x) * (top + 4); if (w > d) K.glow(x + u * w, h / 2 - 8, z + (z < 0 ? d / 2 + .1 : -d / 2 - .1), 1.2, h, .4, glac[i % 3]); else K.glow(x + (x < 0 ? w / 2 + .1 : -w / 2 - .1), h / 2 - 8, z + u * d, .4, h, 1.2, glac[i % 3]); }
    }
    // the meltwater: broken floes
    for (let i = 0; i < 80; i++) { const x = -44 + hash(i, 1) * 40, z = -12 + hash(i, 2) * 40, s = 1 + hash(i, 3) * 2.6; K.box(x, -1.4, z, s, .34, s * .8, i % 3 ? '#e4f4fc' : '#a8d8f0', 'snow', hash(i, 4) * 3); }
    // tusk arches and icicle fringes
    const tuskArch = (x, y, z, yaw, r) => { for (const s of [-1, 1]) for (let i = 0; i <= 9; i++) { const u = i / 9, off = s * (r - u * u * r * .8), h = y - 1 + u * r * 1.8, w = 1.3 - u * .8; K.box(x + Math.cos(yaw) * off, h, z - Math.sin(yaw) * off, w, r * .24, w, tusk, 'bone', yaw, 0, s * u * .8); } };
    tuskArch(-32, 4, -20.6, 0, 3.4);
    K.icicles(6, 15.3, -5.4, 17, 0, 20); K.icicles(16, 7.3, 29.2, 14, 0, 18); K.icicles(-22, -.7, 16.2, 14, 0, 14); K.icicles(-32, 7.8, -21, 8, 0, 9);
    // fur camp: two tents, a fire, hung meat of carrots
    const tent = (x, y, z) => { K.post(x, z, y - 9, y - .1, 1.2, '#54719e'); for (let i = 0; i < 4; i++) K.box(x, y + .35 + i * .55, z, 2.8 - i * .65, .57, 2.8 - i * .65, i % 2 ? '#8a5e42' : '#a87a52', 'fur'); K.box(x, y + 2.6, z, .18, .7, .18, '#3a2418', 'wood'); K.glow(x, y + .45, z + 1.42, .7, .8, .08, '#ffb347'); };
    tent(7.6, 8, 5.6); tent(7.4, 8, -.6);
    // ice lenses on poles round the lake
    const lens = (x, y, z, yaw) => { K.post(x, z, y - 8, y + 1.4, .3, '#6c462e', 'wood'); for (const [w, h] of [[1.7, 1.1], [1.1, 1.7], [1.45, 1.45]]) K.glow(x, y + 2.2, z, w, h, .2, '#c8f4ff', yaw); K.glow(x, y + 2.2, z, .5, .5, .26, '#ffffff', yaw); };
    lens(-31.4, 0, -1, .5); lens(-12.6, 0, -1.4, -.5); lens(-31.4, 0, 8, 1.2);
    // warm stones and drag ropes
    for (const [x, y, z] of [[25.6, 8, 29.6], [27, 8, 27], [7, 8, 31], [-20, 12, -40.4], [-5, 12, -40], [-14, 0, -.4]]) { K.post(x, z, y - 7, y - .1, 1, '#5c647c'); K.ball(x, y + .4, z, .62, '#c8685a', 'stone'); K.glow(x, y + 1.05, z, .3, .1, .3, '#ffb347', .7); }
    for (const [p, q] of [[[-18.5, 14.4, -40], [-5.5, 14.4, -40]], [[-18, 13.6, -29], [-9.6, 14, -28.6]]]) K.string(p, q, 26, .9, (x, y, z) => K.box(x, y, z, .5, .14, .14, '#d8b888', 'cloth'));
    // the fallen giant tree
    for (let i = 0; i < 9; i++) K.box(-21 + i * 2.6, 11, -41.6, 2.66, 2.8 - i * .1, 2.8 - i * .1, i % 2 ? '#6c462e' : '#7a5236', 'bark', 0, i * .2);
    for (let i = 0; i < 5; i++) K.box(-22.6, 11 + Math.sin(i * 1.3) * 2.2, -41.6 + Math.cos(i * 1.3) * 2, 3.4, .7, .7, '#6c462e', 'bark', i * .4, i);
    // the frozen banquet place settings in the first-table cave
    for (const [x, z] of [[-35.2, -23.6], [-28.8, -28.6], [-35.2, -28.6]]) { K.post(x, z, -2, 3.8, .5, '#3c6a98'); K.glow(x, 7.2, z, .6, .8, .6, '#d8f4ff'); }
    for (let i = 0; i < 6; i++) { const x = -38 + i * 2.4; K.box(x, 4.8, -32, 2.3, .3, 1.6, '#c8e4f4', 'stone'); K.box(x, 5.05, -32, .9, .12, .9, '#e8c860', 'metal'); K.glow(x + .7, 5.35, -32, .22, .6, .22, '#d8f4ff'); }
    // pines and drifting snow
    const pine = (x, y, z, s) => { K.post(x, z, y - 8 * s, y + 1.2 * s, .5 * s, '#4c3224', 'bark'); for (let i = 0; i < 4; i++) { const w = (3 - i * .65) * s; K.box(x, y + (1.5 + i * .9) * s, z, w, .7 * s, w, '#24546a', 'leaf', i * .5); K.box(x, y + (1.9 + i * .9) * s, z, w * .75, .14, w * .75, '#f4faff', 'snow', i * .5); } };
    for (const [x, y, z, s] of [[-43, 17, -2, 1.3], [-43, 17, -22, 1], [45, 17, 8, 1.2], [45, 17, 22, 1.4], [-20, 7, 43, 1.1], [-3, 7, 43, 1.4], [-20, 23, -47, 1.2], [8, 31, -47, 1.3], [-36, -2, 34, 1.2], [14, -4, 36, 1], [40, -3, 30, 1.2]]) pine(x, y, z, s);
    for (const [x, y, z] of [[0, 11, 2], [-22, 3, 8], [16, 11, 22], [6, 19, -14], [26, 29, -30], [-32, 6, -26]]) a.sparkle(x, y, z, 9, ['#ffffff', '#c8e8ff'], 2.2, -.3);
    // far peaks
    for (let i = 0; i < 14; i++) { const x = -58 + i * 9, h = 16 + hash(i, 6) * 26; for (let k = 0; k < 4; k++) a.far(x, -10 + h * (k + .5) / 4, -66 - hash(i) * 4, 11 - k * 2.6, h / 4 + .1, 4, k === 3 ? '#e8f4ff' : '#6888b8', k === 3 ? 'snow' : 'stone'); }
  };
  return map;
})();

export const MAPS = { shrine, river_falls: falls, shadow_citadel: citadel, clock: clockwork, eyes: forest, mammoth: thaw };
