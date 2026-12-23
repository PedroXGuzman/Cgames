// Thirty-five strange floors: three open arenas going north, walled in each place's own way, under one huge sight.
import { SCENES } from './scenes.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = v => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const toHex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => { const q = hex(b); return toHex(hex(a).map((v, i) => v + (q[i] - v) * k)); };
const shade = (c, f) => toHex(hex(c).map(v => v * f));

/* ---------- the floors themselves ---------- */
const HALF = 13, STEP = 1.2, HERO_Z = -68;          // arena half width in cells, climb per arena, where the sight stands
const BANDS = [[40, 56], [22, 37], [5, 19]];
const MOTIF_ROWS = [[43, 53], [25, 34], [8, 16]], NOOK_ROWS = [48, 29, 12];
const SEA = { lighthouse: '#16426a' };
const DROP = 3.4;                                           // every sight stands in the low ground past the north wall, which buys height on screen
const SIGHT = {                                             // per floor: [size, how much further it settles into its terrace]
  sleeper: [.62, .3], birthday: [.62, 0], clock: [.52, .5], leviathan: [.54, .5], cathedral: [.43, .5], rave: [.57, 1.5], chess: [.55, 0],
  toybox: [.56, 1.5], library: [.75, 0], lighthouse: [.62, 8], moon: [.52, 1], blades: [.55, 9], titanwalk: [.5, 6], choco: [.55, 0],
  charge: [.43, .5], hoard: [.56, 1], hourglass: [.49, .3], eyes: [.43, 1.5], kites: [.45, 1], boneyard: [.6, 1], anvil: [.52, 0],
  jelly: [.54, 3], carnival: [.43, 1], origami: [.66, 4.5], kitchen: [.56, 0], mirror: [.5, .5], hive: [.53, .5], railway: [.46, 4],
  wedding: [.49, 0], shrine: [.45, 1.5], pinball: [.52, 2], mammoth: [.58, 1.5], stairs: [.43, 1], seed: [.46, 1.5], volcano: [.52, 0]
};

function realmOf(S) {
  return {
    name: S.name, key: S.key, gen: 'realm', open: true, dress: null, scene: S,
    theme: {
      sky: S.sky[1], brick: hex(S.tones[0]), floor: S.ground, pattern: S.pattern,
      flame: [S.air[0], S.air[1] ?? '#ffffff'], light: S.dark ? [.5, .6, .9] : [.7, .6, .35],
      base: S.dark ? [.88, .88, .97] : S.ground[0] + S.ground[1] + S.ground[2] > 600 ? [.86, .86, .88] : [.96, .94, .93],     // pale floors are held back so they do not glare
      air: S.air, water: S.sea ? hex(SEA[S.key] ?? '#2a6a9a').map(v => v / 255) : [.3, .6, .95],
      wallH: .9, noTorch: true, leaf: true, noOuter: S.edge === 'void' || !!S.sea
    }
  };
}

/* ---------- how each kind of boundary is built ----------
   e: drawing tools. c: one rim cell, facing the floor (c.role 'side'|'north'|'mid'|'south', c.n index along the wall).
   e.box(c, along, inward, up, widthAlong, height, depth, colour, pattern, roll, tip) draws relative to the wall. */
const EDGES = {
  cliff: {
    rim(e, c) {
      const key = e.S.key, side = c.role === 'side';
      const h = e.S.sea ? e.H(c, 1.25, .9, 1.3, .5) + (side ? Math.sin(c.u * .31) * .45 : 0) : e.H(c, 3.2, 1.3, 1.8, .65) + (side ? Math.sin(c.u * .31) * .7 : 0);
      const base = e.S.sea ? -3.4 : -1.2, layers = Math.max(1, Math.round(h / 1.05));
      for (let s = 0; s < layers; s++) {
        const y0 = s ? s * h / layers : base, y1 = (s + 1) * h / layers;
        e.box(c, 0, Math.sin(c.u * .55 + s * 2.4) * .14 - s * .07 - .08, (y0 + y1) / 2, 1.56, y1 - y0 + .04, 1.5, e.T[(s + 2) % 3], key === 'hourglass' ? 'sand' : 'stone');
      }
      e.box(c, 0, -.1, h + .12, 1.62, .28, 1.66, e.CAP, e.capKind);
      if (side && c.n % 5 === 0) { e.box(c, 0, .35, h / 2 - .1, 1.05, h + 1.2, .9, e.T[2], 'stone'); e.box(c, 0, .35, h + .65, 1.3, .3, 1.15, e.CAP, e.capKind); }
      if (e.S.sea) e.lamp(c, 0, .72, -1.17, 1.5, .08, .12, '#c8ecff');
      if (key === 'sleeper') { e.box(c, 0, -.1, h + .42, 1.25, .36, 1.2, c.n % 2 ? '#b8e4c8' : '#e8c8e8', 'cloth'); if (side && c.n % 6 === 3) e.lamp(c, 0, .72, h * .55, .5, .5, .06, '#ffe8f4', .785); }
      else if (key === 'blades' && c.n % 4 === 2) { const up = h + .9; e.box(c, 0, -.2, up, .3, 1.5, .16, '#9a98ac', 'crack', .2); e.box(c, -.15, -.2, up + .8, 1.1, .18, .3, '#c8a85a', 'metal', .2); e.box(c, -.25, -.2, up + 1.25, .16, .7, .16, '#4a2a2a', 'cloth', .2); }
      else if (key === 'boneyard' && side && c.n % 4 === 1) { for (let q = 0; q < 3; q++) e.box(c, -.5 + q * .5, .72, h * .45 + (q === 1 ? .3 : 0), .26, h * .8, .22, '#d8d0bc', 'bone', (q - 1) * .25); }
      else if (key === 'volcano') { if (c.n % 3 === 0) { let a = 0; for (let y = h; y > 0; y -= .6) { a += (hash(c.n, y * 7) - .5) * .4; e.lamp(c, a, .74, y - .3, .18, .68, .08, y > h * .5 ? '#ffb02e' : '#ff5a1f'); } } e.lamp(c, 0, .72, .08, 1.5, .16, .12, '#ff6a1f'); }
      else if (key === 'titanwalk') { e.box(c, hash(c.n) - .5, -.1, h + .45, .5, .45, .5, c.n % 2 ? '#7ab84a' : '#8ac858', 'leaf', 0, .2); if (side && c.n % 6 === 3) { e.box(c, 0, .78, h * .5, .12, h, .08, '#c8a878', 'cloth'); e.box(c, 0, .8, h * .6, .5, .2, .1, '#8a5a2a', 'wood'); } }
      else if (key === 'hourglass' && side && c.n % 5 === 2) { e.box(c, 0, .7, h * .52, 1.1, h * .7, .14, '#e8c088', 'rune'); e.lamp(c, 0, .8, h * .52, .3, .3, .05, '#8ae8ff', .785); }
      else if (key === 'moon') e.box(c, Math.sin(c.n * 2.1) * .3, -.2, h + .36, .8, .34, .8, e.T[c.n % 3], 'stone', 0, .2);
      else if (key === 'railway') { e.box(c, 0, .05, h + .34, 1.6, .12, .16, '#8a92a0', 'metal'); e.box(c, 0, -.55, h + .34, 1.6, .12, .16, '#8a92a0', 'metal'); if (side && c.n % 6 === 0) { e.box(c, 0, .5, h + 1.4, .14, 2.2, .14, '#1c2430', 'metal'); e.lamp(c, 0, .5, h + 2.6, .34, .42, .34, '#8affd8'); } }
      else if (key === 'lighthouse' && c.n % 3 === 1) e.box(c, 0, .3, -.7, 1.1, 1.3, 1.3, e.T[1], 'crack', .3, .15);
    },
    back(e, c) {
      const key = e.S.key, h = e.rr(5.5, 9), w = e.rr(3.6, 5);
      if (e.S.sea) {                                             // lone sea stacks, with open water between
        if (c.n % 3) return;
        const x = c.x - c.ix * 5;
        for (let s = 0; s < 4; s++) e.B(x + e.rr(-.3, .3), -2 + s * h * .14, c.z + e.rr(-.3, .3), w - s * .8, h * .14 + .2, w - s * .8, e.T[(s + 1) % 3], 'stone', e.rr(0, 1.5));
        e.B(x, -2 + h * .5, c.z, 1.6, .3, 1.6, e.CAP, e.capKind); e.G(x, -1.15, c.z, w + .9, .06, w + .9, '#9ac8e8', .4);
        return;
      }
      if (key === 'blades' && c.n % 2 === 0) {                   // swords taller than towers
        const lean = e.rr(-.18, .18), x = c.x, z = c.z;
        e.B(x, c.y + h * .7, z, 1.9, h * 1.5, .45, '#8a889c', 'crack', 0, 0, lean); e.G(x, c.y + h * .7, z + .26, .22, h * 1.3, .05, '#8ac8ff', 0, 0, lean);
        const top = c.y + h * 1.45; e.B(x - Math.sin(lean) * h * .78, top, z, 4.6, .8, 1, '#c8a85a', 'metal', 0, 0, lean); e.B(x - Math.sin(lean) * h * .95, top + 1.5, z, .7, 2.6, .7, '#4a2a2a', 'cloth', 0, 0, lean);
        e.B(x - Math.sin(lean) * h * 1.08, top + 3, z, 1.1, .9, 1.1, '#c8a85a', 'metal', .78, 0, lean); return;
      }
      if (key === 'sleeper') { for (let q = 0; q < 3; q++) e.B(c.x, c.y + q * h / 4 + h / 8 - 1, c.z, w * (1.1 - q * .24), h / 4 + .5, w * (1.1 - q * .24), ['#8a70b0', '#a888c8', '#d8b8e0'][q], 'cloth', q * .5); if (c.n % 2) e.bob(c.x, c.y + h + 1.5, c.z, c.n, (b, l) => { l.box(0, 0, 0, 1.6, 1.1, 1.1, '#ffd8f0'); l.box(0, 0, 0, 1.1, 1.6, 1.1, '#ffd8f0'); l.box(.35, .45, .6, .4, .4, .2, '#ffffff'); }); return; }
      for (let s = 0; s < 3; s++) e.B(c.x + e.rr(-.3, .3), c.y - 1 + s * h / 3 + h / 6, c.z + e.rr(-.3, .3), w - s * .7, h / 3 + .1, w - s * .7, e.T[(s + 1) % 3], key === 'hourglass' ? 'sand' : 'stone', e.rr(-.12, .12));
      const top = c.y + h - 1;
      e.B(c.x, top + .2, c.z, w - 1.2, .45, w - 1.2, e.CAP, e.capKind);
      if (key === 'titanwalk') for (let q = 0; q < 2; q++) { const x = c.x + e.rr(-1, 1), z = c.z + e.rr(-1, 1); e.B(x, top + .9, z, .35, 1.3, .35, '#6a4828', 'bark'); for (let t = 0; t < 3; t++) e.B(x, top + 1.7 + t * .65, z, 1.9 - t * .5, .7, 1.9 - t * .5, t % 2 ? '#3a8a44' : '#4aa04c', 'leaf', t * .5); }
      if (key === 'volcano') { for (let t = 0; t < 4; t++) e.B(c.x, top + .8 + t * 1.1, c.z, 1.8 - t * .42, 1.2, 1.8 - t * .42, '#1c1014', 'crack', t * .3); e.G(c.x, top - h * .35, c.z + w / 2 + .05, .3, h * .6, .1, '#ff6a1f', 0, 0, .12); e.fire(c.x, top + 4.6, c.z, ['#ff5a1f', '#ffb02e'], 1.6); }
      if (key === 'boneyard' && c.n % 2) for (let t = 0; t < 4; t++) e.B(c.x + t * t * .12 * (c.ix || 1), top + .8 + t * 1.2, c.z, 1.3 - t * .28, 1.4, 1.3 - t * .28, '#e0d8c4', 'bone', 0, 0, -t * .16 * (c.ix || 1));
      if (key === 'hourglass') { e.B(c.x, top + 1.2, c.z, w * .35, 2, w * .35, e.T[1], 'sand'); e.B(c.x, top + 2.5, c.z, w * .62, 1, w * .62, e.CAP, 'sand', .4); }
      if (key === 'moon') { for (let q = 0; q < 8; q++) { const a = q / 8 * TAU; e.B(c.x + Math.cos(a) * w * .42, top + .5, c.z + Math.sin(a) * w * .42, 1.1, .8, 1.1, e.T[q % 3], 'stone', a); } }
      if (key === 'railway' && c.n % 2) { e.B(c.x, top + 2, c.z, .3, 3.6, .3, '#1c2430', 'metal'); e.G(c.x, top + 4, c.z, .5, .5, .5, '#8affd8'); }
    },
    far(e, x, z, a, k) {
      const h = e.rr(5, 13), w = e.rr(7, 12);
      e.F(x, h / 2 - 2, z, w, h, w * .8, e.T[k % 3], 'stone', a); e.F(x, h - 2 + .4, z, w * 1.05, .9, w * .85, e.CAP, e.capKind, a);
      if (k % 2) e.F(x, h + 1, z, w * .55, e.rr(2, 5), w * .5, e.T[(k + 1) % 3], 'stone', a + .5);
    },
    top(e, x, y, z) { e.B(x, y + .3, z, 3.3, .6, 3.5, e.CAP, e.capKind); e.B(x, y + 1.2, z, 2.1, 1.3, 2.2, e.T[1], 'stone', .2); e.B(x, y + 2.3, z, 1.2, 1, 1.3, e.T[0], 'stone', -.3); e.G(x, y + 3.2, z, .5, .8, .5, e.A[0], .785); },
    bars: 'iron'
  },

  forest: {
    rim(e, c) {
      const dark = e.S.key === 'eyes', h = e.H(c, 2.1, 1.1, 1.4, .55), greens = dark ? ['#143428', '#1c4432', '#102a22'] : ['#3a8a34', '#4aa03c', '#2e702c'];
      e.box(c, 0, -.15, h * .3 - .5, 1.6, h * .6 + 1, 1.3, e.T[c.n % 3], 'bark');
      e.box(c, 0, -.05, h * .66, 1.7, h * .62, 1.55, greens[c.n % 3], 'leaf', 0, .08);
      e.box(c, Math.sin(c.n * 1.7) * .3, -.3, h * .95, 1.15, h * .42, 1.1, greens[(c.n + 1) % 3], 'leaf', .15);
      if (c.role === 'side' && c.n % 4 === 0) {                  // a trunk rising out of the hedge
        e.box(c, 0, -.3, h + 1.6, .75, 4.4, .75, e.T[0], 'bark'); e.box(c, 0, .35, .35, .4, .8, .9, e.T[0], 'bark', 0, -.5);
        e.box(c, .3, -.3, h + 4, 2.6, 1.2, 2.3, greens[1], 'leaf', .1); e.box(c, -.2, -.3, h + 4.9, 1.7, .9, 1.6, greens[0], 'leaf');
      }
      if (dark && c.n % 5 === 2 && c.role !== 'south') { const y = h * .72; for (const s of [-.22, .22]) e.lamp(c, s, .74, y, .24, .14, .06, '#ffe86a'); if (c.n % 2) for (const s of [-.22, .22]) e.lamp(c, s, .78, y, .07, .13, .04, '#ff3a5a'); }
      if (!dark && c.n % 4 === 1) { const col = ['#ff8ac0', '#fff2a8', '#bfe8ff'][c.n % 3]; e.box(c, .2, .72, h * .75, .34, .34, .14, col, 'cloth', .785); e.lamp(c, .2, .82, h * .75, .12, .12, .05, '#ffe86a'); e.box(c, -.45, .7, h * .5, .24, .24, .14, col, 'cloth', .785); }
    },
    back(e, c) {
      const dark = e.S.key === 'eyes', h = e.rr(9, 13), greens = dark ? ['#122e24', '#1a3c2e', '#0e241e'] : ['#2e7a30', '#43983a', '#5cb048'];
      e.B(c.x, c.y + h / 2 - 1.5, c.z, 1.7, h, 1.7, e.T[c.n % 3], 'bark', .2); e.B(c.x, c.y + h / 2 - 1.5, c.z, 1.45, h, 1.45, e.T[(c.n + 1) % 3], 'bark', 1);
      for (let q = 0; q < 4; q++) { const a = q * 1.57 + .4; e.B(c.x + Math.sin(a) * 1.1, c.y + .1, c.z + Math.cos(a) * 1.1, .6, 1.1, 1.5, e.T[0], 'bark', a, .35); }
      e.B(c.x, c.y + h - 1, c.z, 5.6, 2.2, 5.2, greens[0], 'leaf', e.rr(0, 1.5)); e.B(c.x + e.rr(-1, 1), c.y + h + .6, c.z + e.rr(-1, 1), 3.8, 1.8, 3.8, greens[1], 'leaf', e.rr(0, 1.5)); e.B(c.x, c.y + h + 2, c.z, 2.2, 1.3, 2.2, greens[2], 'leaf', e.rr(0, 1.5));
      if (dark && c.n % 2) { const x = c.x + (c.ix || 0) * 1.1; for (const s of [-.35, .35]) e.G(x + s, c.y + h * .45, c.z + .95, .4, .26, .06, '#fff0c0'); for (const s of [-.35, .35]) e.G(x + s, c.y + h * .45, c.z + 1, .12, .22, .05, '#ff3a5a'); }
      if (!dark) e.G(c.x + e.rr(-2, 2), c.y + h - 2.4, c.z + e.rr(-2, 2), .35, .45, .35, '#ffe88a');
    },
    far(e, x, z, a, k) {
      const h = e.rr(10, 18), dark = e.S.key === 'eyes';
      e.F(x, h / 2 - 2, z, 2.6, h, 2.6, e.T[k % 3], 'bark', a);
      for (let q = 0; q < 3; q++) e.F(x + e.rr(-2, 2), h - 3 + q * 2, z + e.rr(-2, 2), 10 - q * 2.6, 3, 10 - q * 2.6, dark ? ['#0e2620', '#143428', '#0a1c18'][q] : ['#2a6a30', '#3a8838', '#4a9c40'][q], 'leaf', a + q);
    },
    top(e, x, y, z) { for (let q = 0; q < 3; q++) e.B(x, y + .7 + q * 1.1, z, 4 - q * 1.1, 1.3, 4 - q * 1.1, e.S.key === 'eyes' ? ['#143428', '#1c4432', '#102a22'][q] : ['#2e702c', '#3a8a34', '#4aa03c'][q], 'leaf', q * .5); e.G(x, y - .6, z + 1.7, .5, .7, .3, e.A[0]); },
    bars: 'thorns'
  },

  rampart: {
    rim(e, c) {
      const key = e.S.key, side = c.role === 'side', h = e.H(c, 3.4, 1.25, 1.7, .6), pil = side && c.n % 4 === 0;
      const wall = key === 'chess' ? (c.n % 2 ? '#d8d0c0' : '#4a4450') : e.T[0], trim = key === 'kites' ? '#c8a85a' : e.CAP;
      e.box(c, 0, -.15, h / 2 - .6, 1.52, h + 1.2, 1.2, wall, key === 'kitchen' ? 'stone' : 'brick');
      e.box(c, 0, .5, .22, 1.52, .45, .28, e.T[1], 'stone');
      if (key === 'kites') { e.box(c, 0, -.1, h + .12, 1.54, .24, 1.7, '#2a2c3c', 'roof'); e.box(c, 0, -.2, h + .36, 1.54, .26, 1.05, '#3a3c50', 'roof'); e.box(c, 0, -.25, h + .6, 1.54, .16, .4, '#c8a85a', 'metal'); }
      else {
        e.box(c, 0, -.1, h + .12, 1.54, .26, 1.45, trim, 'stone');
        if (c.n % 2 === 0 && c.role !== 'south') e.box(c, 0, -.2, h + .55, .85, .62, 1.05, wall, 'brick');
      }
      if (pil) {
        e.box(c, 0, .5, h / 2 - .1, .95, h + .6, .55, e.T[2], 'stone'); e.box(c, 0, .35, h + .55, 1.2, .35, 1.05, trim, 'stone');
        if (key === 'chess') { e.box(c, 0, .35, h + 1, .6, .55, .6, c.n % 8 ? '#e8e0d0' : '#2a2430', 'stone'); e.box(c, 0, .35, h + 1.55, .75, .6, .75, c.n % 8 ? '#e8e0d0' : '#2a2430', 'stone', .785); }
        else if (key === 'wedding') { e.box(c, 0, .5, h + .95, .12, .5, .12, '#c8a85a', 'metal'); e.box(c, 0, .5, h + 1.2, .9, .1, .12, '#c8a85a', 'metal'); for (const s of [-.4, 0, .4]) { e.box(c, s, .5, h + 1.42, .12, .36, .12, '#f4ecd8'); e.lamp(c, s, .5, h + 1.74, .14, .22, .14, '#ffb0e0'); } e.fire(c, 0, .5, h + 1.8, ['#ff8ac8', '#ffd27a'], .5); }
        else if (key === 'cathedral') { for (let t = 0; t < 3; t++) e.box(c, 0, .35, h + .95 + t * .45, .8 - t * .24, .5, .8 - t * .24, '#2a4a58', 'roof'); }
        else { e.box(c, 0, .5, h + 1, .3, .45, .3, '#3a3040', 'metal'); e.lamp(c, 0, .5, h + 1.4, .34, .38, .34, '#ffd27a'); }
      }
      const bay = side && c.n % 4 === 2;
      if (key === 'cathedral' && bay) { const col = ['#ff5a8a', '#ffd23d', '#5ad8ff', '#8aff8a', '#b88aff'][(c.n >> 2) % 5]; e.lamp(c, 0, .47, h * .5, .7, h * .55, .06, col); e.lamp(c, 0, .47, h * .8, .5, .5, .06, col, .785); e.box(c, 0, .52, h * .5, .1, h * .62, .08, '#1a2a30', 'metal'); e.box(c, 0, .52, h * .52, .74, .1, .08, '#1a2a30', 'metal'); }
      else if (key === 'kites') { if (side && c.n % 2) { e.lamp(c, 0, .47, h * .55, .6, .9, .05, '#ffd27a'); e.box(c, 0, .5, h * .55, .08, .95, .06, '#5a1c18', 'wood'); e.box(c, 0, .5, h * .55, .66, .08, .06, '#5a1c18', 'wood'); } if (side) e.box(c, 0, .5, h - .28 - Math.abs(Math.sin(c.u * .8)) * .2, .42, .46, .05, ['#ff5a5a', '#ffd23d', '#5ad8ff', '#8aff8a', '#ffffff'][c.n % 5], 'cloth', Math.sin(c.n) * .2); }
      else if (key === 'kitchen') { e.box(c, 0, .47, h * .7, 1.5, .3, .06, c.n % 2 ? '#c8603a' : '#fff4e0', 'plain'); if (bay) { e.box(c, 0, .65, h * .42, 1.5, .16, .5, '#8a5a3a', 'wood'); for (const s of [-.45, .4]) { const col = ['#d8403a', '#5a9a3a', '#e8b82a', '#8a5ab8'][(c.n + (s > 0)) % 4]; e.box(c, s, .7, h * .42 + .38, .4, .55, .34, col, 'metal'); e.box(c, s, .7, h * .42 + .72, .46, .14, .4, '#c8ccd8', 'metal'); } } }
      else if (key === 'wedding' && !pil && c.role !== 'south') { e.box(c, 0, .5, h - .15 - Math.abs(Math.sin(c.u * .52)) * .45, 1.4, .26, .2, '#2a5a3a', 'leaf', Math.cos(c.u * .52) * .25); e.box(c, .2, .62, h - .15 - Math.abs(Math.sin(c.u * .52)) * .45, .28, .28, .14, c.n % 2 ? '#c84a7a' : '#f4ecd8', 'cloth', .785); }
      else if (bay) { const col = key === 'chess' ? '#8a1c2c' : e.A[0]; e.box(c, 0, .5, h * .52, .9, h * .62, .07, col, 'cloth'); e.box(c, 0, .55, h * .58, .36, .36, .06, '#c8a85a', 'metal', .785); e.box(c, 0, .55, h * .85, 1.1, .12, .1, '#c8a85a', 'metal'); }
    },
    back(e, c) {
      const key = e.S.key, h = e.rr(7, 10);
      if (key === 'kitchen') {                                   // shelves of enormous jars
        const col = ['#c8603a', '#5a8a9a', '#e8d8c0', '#7a9a4a'][c.n % 4];
        e.B(c.x, c.y + 1, c.z, 4, 4, 4, '#8a5a3a', 'wood'); e.B(c.x, c.y + 3.2, c.z, 4.5, .5, 4.5, '#a87a4a', 'wood');
        e.B(c.x, c.y + 3.5 + h * .25, c.z, 3, h * .5, 3, col, 'metal'); e.B(c.x, c.y + 3.5 + h * .25, c.z, 2.7, h * .5 - .1, 2.7, col, 'metal', .785); e.B(c.x, c.y + 3.7 + h * .5, c.z, 3.3, .6, 3.3, '#c8ccd8', 'metal'); e.B(c.x, c.y + 3.5 + h * .25, c.z + 1.55, 1.8, 1.4, .1, '#fff6e0', 'cloth'); return;
      }
      if (key === 'chess') {
        const col = c.ix > 0 ? '#2a2430' : '#e8e0d0';
        for (const [w, y, t] of [[3.8, .6, 1.2], [3, 1.6, .8], [2.2, h * .5, h * .72], [3, h * .9, .7]]) { e.B(c.x, c.y + y, c.z, w, t, w, col, 'stone'); e.B(c.x, c.y + y, c.z, w * .9, t - .05, w * .9, col, 'stone', .785); }
        if (c.n % 2) for (let q = 0; q < 4; q++) e.B(c.x + [-1, 1, -1, 1][q], c.y + h * .9 + .8, c.z + [-1, -1, 1, 1][q], .8, 1, .8, col, 'brick');
        else { e.B(c.x, c.y + h, c.z, 1.9, 1.8, 1.9, col, 'stone'); e.B(c.x, c.y + h + 1.6, c.z, .5, 1.6, .5, '#c8a85a', 'metal'); e.B(c.x, c.y + h + 1.9, c.z, 1.4, .45, .45, '#c8a85a', 'metal'); }
        return;
      }
      if (key === 'kites') {
        let y = c.y - 1;
        for (let t = 0; t < 3; t++) { const w = 4.4 - t; e.B(c.x, y + 1.6, c.z, w * .66, 2.6, w * .66, '#c84a3a', 'wood'); e.G(c.x, y + 1.6, c.z + w * .33 + .05, w * .2, 1, .06, '#ffd27a'); e.B(c.x, y + 3.1, c.z, w, .4, w, '#2a2c3c', 'roof'); e.B(c.x, y + 3.45, c.z, w * .72, .3, w * .72, '#3a3c50', 'roof'); y += 3.2; }
        e.B(c.x, y + 1.1, c.z, .25, 1.8, .25, '#c8a85a', 'metal'); return;
      }
      e.B(c.x, c.y + h / 2 - 1, c.z, 3.4, h, 3.4, e.T[c.n % 3], 'brick'); e.B(c.x, c.y + h - .9, c.z, 4, .5, 4, e.CAP, 'stone');
      const roof = key === 'cathedral' ? '#2a4a58' : key === 'wedding' ? '#2a1c34' : '#6a3440';
      for (let t = 0; t < 5; t++) e.B(c.x, c.y + h - .3 + t * .8, c.z, 3.4 - t * .66, .9, 3.4 - t * .66, roof, 'roof');
      const lit = key === 'wedding' ? '#ff8ac8' : key === 'cathedral' ? '#5ad8ff' : '#ffd27a';
      e.G(c.x, c.y + h * .68, c.z + 1.73, .6, 1.5, .06, lit); e.G(c.x - (c.ix || 0) * -1.73, c.y + h * .68, c.z, .06, 1.5, .6, lit);
    },
    far(e, x, z, a, k) {
      const h = e.rr(8, 17);
      e.F(x, h / 2 - 2, z, 7, h, 7, e.T[k % 3], 'brick', a); e.F(x, h - 1.8, z, 8, .8, 8, e.CAP, 'stone', a);
      for (let t = 0; t < 4; t++) e.F(x, h - .8 + t * 1.6, z, 6.4 - t * 1.6, 1.7, 6.4 - t * 1.6, e.S.key === 'cathedral' ? '#2a4a58' : e.S.key === 'kitchen' ? '#a85a3a' : '#4a2a3c', 'roof', a);
    },
    top(e, x, y, z) {
      const roof = e.S.key === 'kites' ? '#2a2c3c' : e.S.key === 'cathedral' ? '#2a4a58' : e.S.key === 'kitchen' ? '#a85a3a' : e.S.key === 'chess' ? '#3a3440' : '#4a2a4a';
      e.B(x, y + .2, z, 3.4, .5, 3.6, e.CAP, 'stone');
      for (let t = 0; t < 4; t++) e.B(x, y + .7 + t * .6, z, 2.8 - t * .65, .65, 3 - t * .7, roof, 'roof');
      e.B(x, y + 3.4, z, .14, 1.2, .14, '#c8a85a', 'metal'); e.G(x, y + 4.1, z, .4, .4, .4, e.A[0], .785, .785);
    },
    bars: 'iron'
  },

  ribs: {
    rim(e, c) {
      const h = e.H(c, 2.6, 1.2, 1.6, .65), flesh = ['#8a2c48', '#a03a58', '#7a2440'];
      e.box(c, 0, -.2, h * .3 - .5, 1.65, h * .6 + 1, 1.4, flesh[c.n % 3], 'scale');
      e.box(c, Math.sin(c.n * 2.3) * .25, -.05, h * .62, 1.4 + (c.n % 2) * .3, h * .55, 1.25, flesh[(c.n + 1) % 3], 'scale', .12, .1);
      e.box(c, 0, -.35, h * .95, 1.1, h * .35, 1, flesh[(c.n + 2) % 3], 'scale', -.15);
      if (c.n % 4 === 1) { e.lamp(c, 0, .62, h * .55, .4, .4, .16, '#c8ff7a', .785); e.box(c, 0, .55, h * .55, .66, .66, .14, '#c86080', 'scale', .785); }
      if (c.role === 'side' && c.n % 3 === 0) {                  // a rib arching up and over
        for (let q = 0; q < 8; q++) { const u = q / 7; e.box(c, 0, -.5 + Math.pow(u, 2.2) * 3.4, .6 + Math.sin(u * 1.45) * 6.4, .75 - u * .42, 1.3 - u * .35, .72 - u * .38, q % 3 ? '#e8dcc0' : '#d8c8a8', 'bone', 0, u * u * 1.25); }
        e.box(c, 0, -.3, .6, 1.2, 1, 1.2, '#d8c8a8', 'bone', .4);
      }
    },
    back(e, c) {
      const h = e.rr(5, 8);
      for (let q = 0; q < 3; q++) e.B(c.x + e.rr(-.4, .4), c.y - 1 + q * h / 3 + h / 6, c.z + e.rr(-.4, .4), 5 - q * .9, h / 3 + .5, 4.6 - q * .9, ['#6a1c36', '#7a2440', '#8a2c48'][q], 'scale', e.rr(0, 1.5), e.rr(-.1, .1), e.rr(-.1, .1));
      if (c.n % 2) { for (let q = 0; q < 3; q++) e.B(c.x, c.y + h - .6 + q * 1.3, c.z, 2.2 - q * .4, .9, 2.2 - q * .4, '#d8c8a8', 'bone', q * .5); }
      else { e.B(c.x, c.y + h + .6, c.z, .8, 3.4, .8, '#5a3a8a', 'scale', 0, 0, .35); e.G(c.x + (c.ix || 0) * 2.2, c.y + h * .5, c.z, .5, .9, .9, '#ff8a9a', 0, 0, .785); }
    },
    far(e, x, z, a, k) {
      const inx = -Math.sign(x) || 0;
      for (let q = 0; q < 6; q++) { const u = q / 5; e.F(x + inx * u * u * 9, -2 + Math.sin(u * 1.5) * 20, z, 2.6 - u * 1.4, 5, 2.4 - u * 1.2, '#c8b498', 'bone', 0, 0, -inx * u * u * 1.1); }
      e.F(x, 1, z, 10, e.rr(6, 10), 9, ['#5a1630', '#6a1c36', '#4a1028'][k % 3], 'scale', a);
    },
    top(e, x, y, z, s) { for (let q = 0; q < 5; q++) { const u = q / 4; e.B(x - s * u * u * 2.6, y + Math.sin(u * 1.5) * 3.2, z, 1.5 - u * .9, 1.2, 1.5 - u * .9, '#e8dcc0', 'bone', 0, 0, s * u * 1.2); } e.G(x, y + .5, z + 1.7, .8, .8, .2, '#c8ff7a', 0, 0, .785); },
    bars: 'teeth'
  },

  shelves: {
    rim(e, c) {
      const h = e.H(c, 4.6, 1.5, 1.8, .7), rows = Math.max(1, Math.round(h / 1.12)), rh = h / rows, book = ['#8a2c34', '#2c4a7a', '#3a6a44', '#a8742a', '#6a3a7a', '#c8b090', '#7a2c3a'];
      e.box(c, 0, -.45, h / 2 - .5, 1.52, h + 1, .6, e.T[2], 'wood');
      e.box(c, -.73, .1, h / 2, .14, h, .9, e.T[0], 'wood');
      for (let s = 0; s < rows; s++) {
        e.box(c, 0, .1, s * rh + .06, 1.52, .14, .95, e.T[1], 'wood');
        let a = -.58;
        for (let q = 0; a < .62; q++) {
          const w = .2 + hash(c.n * 3 + q, s) * .16, bh = rh * (.6 + hash(q, c.n + s * 5) * .3);
          e.box(c, a + w / 2, .12, s * rh + .13 + bh / 2, w - .03, bh, .62, book[(hash(c.n + q * 7, s * 11) * 7) | 0], 'cloth', hash(q + s, c.n) > .9 ? .22 : 0);
          a += w;
        }
      }
      e.box(c, 0, .05, h + .14, 1.56, .28, 1.2, e.T[0], 'wood'); e.box(c, 0, .62, h + .14, 1.56, .1, .1, e.CAP, 'metal');
      if (c.role === 'side' && c.n % 5 === 0) { e.box(c, 0, .2, h + .5, .12, .45, .12, '#f4ecd8'); e.lamp(c, 0, .2, h + .84, .16, .26, .16, '#ffd27a'); e.fire(c, 0, .2, h + .9, ['#ff8a2a', '#ffd27a'], .5); }
      if (c.role === 'side' && c.n % 7 === 3) { for (const s of [-.34, .34]) e.box(c, s, .9, h * .5, .1, h + .3, .1, '#a8743c', 'wood', 0, -.1); for (let y = .4; y < h; y += .55) e.box(c, 0, .9 - (y / h - .5) * .46, y, .7, .08, .08, '#a8743c', 'wood'); }
    },
    back(e, c) {
      const h = e.rr(8, 12), book = ['#6a2430', '#24406a', '#2e5a3a', '#8a5e24', '#52306a'];
      e.B(c.x, c.y + h / 2 - 1, c.z, 3.8, h, 3.8, e.T[2], 'wood'); e.B(c.x, c.y + h - .9, c.z, 4.3, .5, 4.3, e.T[0], 'wood');
      for (let s = 0; s < h / 1.6 - 1; s++) for (let q = 0; q < 4; q++) { const y = c.y + .6 + s * 1.6, col = book[(hash(c.n + s, q) * 5) | 0]; e.B(c.x + (c.ix || 0) * 1.93, y, c.z - 1.3 + q * .86, .12, 1.1 + hash(q, s) * .25, .72, col, 'cloth'); e.B(c.x - 1.3 + q * .86, y, c.z + 1.93, .72, 1.1 + hash(s, q) * .25, .12, col, 'cloth'); }
      if (c.n % 2) e.bob(c.x + (c.ix || 0) * 3, c.y + h - 2, c.z + 2.4, c.n, (b) => { b.box(-.6, 0, 0, 1.3, .12, 1.6, '#f4ecd8', 'cloth', 0, 0, .35); b.box(.6, 0, 0, 1.3, .12, 1.6, '#f4ecd8', 'cloth', 0, 0, -.35); b.box(0, -.28, 0, .3, .2, 1.7, '#7a2c3a', 'cloth'); });
    },
    far(e, x, z, a, k) { const h = e.rr(10, 20); e.F(x, h / 2 - 2, z, 9, h, 4, e.T[k % 3], 'wood', a); for (let s = 2; s < h - 3; s += 3) e.F(x - Math.sin(a) * 2.1, s, z - Math.cos(a) * 2.1, 8.2, 2, .3, ['#6a2430', '#24406a', '#2e5a3a', '#8a5e24'][(k + s) % 4], 'cloth', a); },
    top(e, x, y, z) { for (let q = 0; q < 4; q++) e.B(x, y + .3 + q * .52, z, 3.2 - q * .3, .48, 3.2 - q * .4, ['#8a2c34', '#2c4a7a', '#3a6a44', '#a8742a'][q], 'cloth', q * .28 - .4); e.B(x, y + 2.7, z, .5, .7, .5, '#f4ecd8'); e.G(x, y + 3.35, z, .34, .55, .34, '#ffd27a', .785); e.fire(x, y + 3.5, z, ['#ff8a2a', '#ffd27a'], 1); },
    bars: 'book'
  },

  blocks: {
    rim(e, c) {
      const h = e.H(c, 2.9, 1.3, 1.45, .7), one = 1.45, stack = c.role === 'side' ? 2 + ((c.n % 5) < 2 ? 1 : 0) : 1, size = c.role === 'side' ? one : h;
      e.box(c, 0, -.3, -.5, 1.55, 1.02, 1.6, '#3aa85a', 'wood');
      for (let s = 0; s < stack; s++) {
        const col = e.T[(c.n + s * 2) % 3], y = s * one + size / 2, turn = (hash(c.n, s) - .5) * .22;
        e.box(c, 0, -.1 - (s % 2) * .12, y, 1.4, size, 1.35, col, 'wood', 0, 0, turn);
        if (c.role !== 'south' && (c.n + s) % 2 === 0) { e.box(c, 0, .6 - (s % 2) * .12, y, .85, Math.min(.85, size * .7), .06, '#fff6e0', 'rune', 0, 0, turn); }
        else if (c.role !== 'south') e.box(c, 0, .6 - (s % 2) * .12, y, .55, Math.min(.55, size * .5), .06, e.T[(c.n + s) % 3], 'plain', .785, 0, turn);
      }
      if (c.role === 'side' && c.n % 4 === 1) { const top = stack * one; if (c.n % 8 === 1) { e.box(c, 0, -.1, top + .4, .9, .8, .9, '#e8b82a', 'wood'); e.box(c, 0, -.1, top + 1, .6, .4, .6, '#e8b82a', 'wood', .785); } else { e.box(c, 0, -.1, top + .55, 1, 1, 1, '#d8483a', 'plain'); e.box(c, 0, -.1, top + .55, 1.2, .7, .7, '#d8483a', 'plain'); e.box(c, 0, -.1, top + .55, .7, 1.2, .7, '#d8483a', 'plain'); } }
    },
    back(e, c) {
      if (c.n % 2) {                                             // a box of giant crayons
        for (let q = 0; q < 3; q++) { const col = ['#d8483a', '#3a78d8', '#e8b82a', '#3aa85a', '#8a5ab8'][(c.n + q) % 5], x = c.x + (q - 1) * .5, z = c.z + (q - 1) * 1.5, h = e.rr(7, 11); e.B(x, c.y + h / 2 - 1, z, 1.3, h, 1.3, col, 'cloth'); e.B(x, c.y + h * .7 - 1, z, 1.38, .7, 1.38, '#1a1420', 'plain'); for (let t = 0; t < 3; t++) e.B(x, c.y + h - .8 + t * .45, z, 1.1 - t * .36, .5, 1.1 - t * .36, col, 'plain'); }
        return;
      }
      let y = c.y - 1;
      for (let s = 0; s < 3; s++) { const w = 3.8 - s * .6, col = e.T[(c.n / 2 + s) % 3 | 0], a = e.rr(-.35, .35); e.B(c.x, y + w / 2, c.z, w, w, w, col, 'wood', a); e.B(c.x + Math.sin(a) * (w / 2 + .03), y + w / 2, c.z + Math.cos(a) * (w / 2 + .03), w * .55, w * .55, .08, '#fff6e0', 'rune', a); y += w; }
    },
    far(e, x, z, a, k) { let y = -2; for (let s = 0; s < 2 + k % 3; s++) { const w = 7 - s * 1.2; e.F(x, y + w / 2, z, w, w, w, e.T[(k + s) % 3], 'wood', a + s * .4); y += w; } },
    top(e, x, y, z, s) { e.B(x, y + 1.2, z, 2.4, 2.4, 2.4, s > 0 ? '#e8b82a' : '#3a78d8', 'wood', .5); e.B(x, y + 1.2, z + 1.3, 1.3, 1.3, .1, '#fff6e0', 'rune', 0); for (let t = 0; t < 3; t++) e.B(x, y + 2.8 + t * .5, z, 1.8 - t * .55, .55, 1.8 - t * .55, '#d8483a', 'wood'); },
    bars: 'blocks'
  },

  crystal: {
    rim(e, c) {
      const mirror = e.S.key === 'mirror', h = e.H(c, 1.9, .9, 1.2, .5) + Math.sin(c.u * .7) * .25;
      e.box(c, 0, -.15, h / 2 - .6, 1.6, h + 1.2, 1.4, e.T[c.n % 3], 'crack');
      e.box(c, 0, -.2, h + .1, 1.62, .22, 1.3, mirror ? '#8a92d8' : e.T[(c.n + 1) % 3], 'stone');
      const hues = mirror ? ['#a8c8ff', '#e0e8ff', '#b8a8ff'] : ['#3affea', '#ff5ad8', '#b88aff'];
      if (c.n % 2 === 0) {
        const hue = hues[(c.n >> 1) % 3], size = e.H(c, 1.9, .9, 1.1, .45) * (.7 + hash(c.n, 3) * .7);
        e.lamp(c, 0, -.15, h + size / 2, size * .26, size, size * .26, hue, (hash(c.n) - .5) * .5); e.lamp(c, 0, -.15, h + size * 1.05, size * .16, size * .2, size * .16, '#ffffff', .785);
        for (const s of [-1, 1]) e.lamp(c, s * .4, .1, h + size * .27, size * .16, size * .6, size * .16, hue, -s * .55);
      }
      if (c.n % 3 === 1) e.lamp(c, 0, .57, h * .5, .14, h * .7, .06, hues[c.n % 3], .5);
      if (!mirror && c.role === 'side' && c.n % 6 === 3) {       // a speaker stack
        e.box(c, 0, .35, h + 1.1, 1.3, 1.9, .9, '#1c1030', 'metal'); e.lamp(c, 0, .82, h + .75, .7, .7, .06, '#ff5ad8', .785); e.box(c, 0, .86, h + .75, .34, .34, .06, '#14081c', 'metal', .785); e.lamp(c, 0, .82, h + 1.6, .36, .36, .06, '#5affea', .785);
      }
    },
    back(e, c) {
      const mirror = e.S.key === 'mirror', h = e.rr(6, 11), hues = mirror ? ['#8aa8e8', '#c8d0ff', '#9a8ae8'] : ['#2ac8c8', '#c83ab8', '#7a5ae8'];
      e.B(c.x, c.y, c.z, 4.6, 3, 4.6, e.T[c.n % 3], 'crack', e.rr(0, 1.5));
      for (let q = 0; q < 3; q++) { const x = c.x + [0, 1.5, -1.3][q], z = c.z + [0, .9, 1.2][q], t = h * [1, .55, .4][q], lean = [0, -.3, .35][q] + e.rr(-.1, .1), hue = hues[(c.n + q) % 3]; e.G(x, c.y + 1 + t / 2, z, t * .17, t, t * .17, hue, .78, 0, lean); e.G(x - Math.sin(lean) * t * .53, c.y + 1 + t * 1.03, z, t * .1, t * .14, t * .1, '#ffffff', .78, 0, lean); }
    },
    far(e, x, z, a, k) { const h = e.rr(8, 22), hues = e.S.key === 'mirror' ? ['#5a5a9a', '#6a6ab0'] : ['#4a2a7a', '#2a4a7a']; e.F(x, 0, z, 9, 6, 9, e.T[k % 3], 'crack', a); e.F(x, h / 2, z, h * .18, h, h * .18, hues[k % 2], 'plain', a + .78, 0, (k % 3 - 1) * .2); if (k % 3 === 0) e.FG(x - Math.sin((k % 3 - 1) * .2) * h * .5, h, z, h * .09, h * .12, h * .09, e.A[k % e.A.length], a + .78); },
    top(e, x, y, z) { for (let q = 0; q < 3; q++) { const t = [3.4, 2.1, 1.7][q], px = x + [0, .9, -.9][q], lean = [0, -.35, .35][q]; e.G(px, y + t / 2, z, t * .24, t, t * .24, e.A[q % e.A.length], .78, 0, lean); e.G(px - Math.sin(lean) * t * .52, y + t * 1.03, z, t * .13, t * .15, t * .13, '#ffffff', .78, 0, lean); } },
    bars: 'lattice'
  },

  candy: {
    rim(e, c) {
      const key = e.S.key, side = c.role === 'side', h = e.H(c, 2.9, 1.2, 1.55, .6), post = side && c.n % 4 === 0;
      if (key === 'carnival') {                                  // striped canvas with a string of bulbs
        const col = c.n % 2 ? '#a8243a' : '#f0e8d8';
        e.box(c, 0, -.2, h / 2 - .5, 1.52, h + 1, .9, col, 'cloth'); e.box(c, 0, .32, h - .1, 1.1, .5, .1, c.n % 2 ? '#f0e8d8' : '#2a3a8a', 'cloth', .785);
        e.box(c, 0, -.2, h + .18, 1.54, .26, 1.1, '#2a3a8a', 'cloth');
        for (const s of [-.4, .35]) e.lamp(c, s, .36, h + .2 - Math.abs(Math.sin((c.u + s) * .9)) * .16, .17, .2, .14, ['#ff5a5a', '#ffd23d', '#5ad8ff', '#8aff8a'][(c.n * 2 + (s > 0)) % 4]);
        if (post) { e.box(c, 0, .3, h + .9, .18, 2.4, .18, '#c8a85a', 'metal'); e.lamp(c, 0, .3, h + 2.25, .36, .36, .36, '#ffd23d', .785); e.box(c, .42, .3, h + 1.75, .66, .4, .05, c.n % 8 ? '#a8243a' : '#2a3a8a', 'cloth'); }
        return;
      }
      const sponge = key === 'choco' ? ['#5a3018', '#6a3a22', '#4a2612'] : ['#c87a4a', '#f0c890', '#ff8ab0'], frost = key === 'choco' ? '#fff0e0' : '#fff6f8';
      const layers = Math.max(1, Math.round(h / .95));
      for (let s = 0; s < layers; s++) {
        const y0 = s ? s * h / layers : -1, y1 = (s + 1) * h / layers;
        e.box(c, 0, -.18, (y0 + y1) / 2, 1.53, y1 - y0, 1.25, sponge[s % 3], key === 'choco' ? 'plain' : 'fur');
        if (key === 'choco') for (const q of [-.37, .37]) e.box(c, q, .48, (Math.max(0, y0) + y1) / 2, .6, y1 - Math.max(0, y0) - .2, .1, '#7a4428', 'plain');
        else if (s < layers - 1) e.box(c, 0, .48, y1, 1.53, .16, .1, frost, 'snow');
      }
      e.box(c, 0, -.14, h + .14, 1.56, .34, 1.4, frost, 'snow');
      for (let q = 0; q < 3; q++) { const d = .2 + hash(c.n, q) * .65; e.box(c, -.5 + q * .5, .55, h - d / 2 + .1, .3, d, .14, frost, 'snow'); }
      if (c.n % 2 === 0 && c.role !== 'south') { const col = ['#ff3a6a', '#5ad8ff', '#ffd23d', '#8aff8a', '#b88aff'][(c.n >> 1) % 5]; e.box(c, 0, -.1, h + .5, .55, .42, .55, col, 'scale'); e.box(c, 0, -.1, h + .77, .34, .18, .34, col, 'scale'); }
      if (post) { for (let q = 0; q < 8; q++) e.box(c, 0, .55, q * .52 + .2, .46, .54, .46, q % 2 ? '#ffffff' : '#e8304a', 'plain'); for (let q = 0; q < 3; q++) e.box(c, q * .3, .55, 4.4 + Math.sin(q * 1.2) * .28, .42, .46, .44, q % 2 ? '#e8304a' : '#ffffff', 'plain', -q * .55); }
    },
    back(e, c) {
      const key = e.S.key, h = e.rr(6, 9);
      if (key === 'carnival') { const col = c.n % 2 ? '#a8243a' : '#2a3a8a'; e.B(c.x, c.y + 1.5, c.z, 4, 5, 4, '#f0e8d8', 'cloth'); for (let t = 0; t < 5; t++) e.B(c.x, c.y + 4.3 + t * .8, c.z, 4.8 - t * 1, .85, 4.8 - t * 1, t % 2 ? '#f0e8d8' : col, 'cloth', t * .15); e.B(c.x, c.y + 9, c.z, .16, 1.8, .16, '#c8a85a', 'metal'); e.B(c.x + .6, c.y + 9.5, c.z, 1, .6, .08, '#ffd23d', 'cloth'); for (let q = -2; q <= 2; q++) e.G(c.x + q * .9, c.y + 3.9 - (q % 2 ? .3 : 0), c.z + 2.15, .26, .3, .1, ['#ff5a5a', '#ffd23d', '#5ad8ff'][(q + 2) % 3]); return; }
      if (key === 'birthday' && c.n % 2 === 0) {                 // a cupcake as big as a house
        for (let q = 0; q < 8; q++) { const a = q / 8 * TAU; e.B(c.x + Math.cos(a) * 1.6, c.y + 1.4, c.z + Math.sin(a) * 1.6, 1.3, 4, .5, q % 2 ? '#5ad8ff' : '#3aa8c8', 'cloth', -a + 1.57); }
        for (let t = 0; t < 4; t++) e.B(c.x, c.y + 3.8 + t * .85, c.z, 4.4 - t * 1, .95, 4.4 - t * 1, t % 2 ? '#fff6f8' : '#ff8ab8', 'snow', t * .4);
        e.B(c.x, c.y + 7.5, c.z, 1, .9, 1, '#e8304a', 'scale'); e.B(c.x, c.y + 8.2, c.z, .14, .7, .14, '#3a8a3a', 'leaf', 0, 0, .3); return;
      }
      const col = ['#ff5a8a', '#5ad8ff', '#ffd23d', '#8aff8a'][c.n % 4];
      e.B(c.x, c.y + h / 2 - 1, c.z, .7, h, .7, '#fff6f0', 'plain');
      const face = c.ix ? 1.571 * c.ix : 0;
      for (let q = 0; q < 26; q++) { const a = q * .62, r = .2 + q * .105; e.B(c.x + Math.cos(a) * r * Math.cos(face), c.y + h + Math.sin(a) * r, c.z - Math.cos(a) * r * Math.sin(face), 1, 1, .85 - q * .01, q % 2 ? col : '#fff6f0', 'cloth', face, 0, a); }
    },
    far(e, x, z, a, k) {
      const h = e.rr(8, 16), col = ['#ff8ab0', '#7ad8e8', '#ffd86a'][k % 3];
      if (e.S.key === 'carnival') { e.F(x, 1, z, 9, 7, 9, '#4a2a4a', 'cloth', a); for (let t = 0; t < 4; t++) e.F(x, 5 + t * 1.6, z, 10 - t * 2.4, 1.7, 10 - t * 2.4, t % 2 ? '#c8b8c8' : '#7a1c34', 'cloth', a); if (k % 2) e.FG(x, 12, z, .9, .9, .9, '#ffd23d', a); return; }
      e.F(x, h / 2 - 2, z, 1.4, h, 1.4, '#fff0e8', 'plain', a);
      for (let q = 0; q < 3; q++) e.F(x, h - 1, z, 7 - q * 2.2, 7 - q * 2.2, 1.4 + q * .4, q % 2 ? '#fff6f0' : col, 'cloth', a, 0, q * .39);
    },
    top(e, x, y, z, s) { e.B(x, y + .3, z, 3.3, .6, 3.4, '#fff6f0', 'snow'); for (let t = 0; t < 4; t++) e.B(x, y + 1 + t * .75, z, 2.8 - t * .6, .8, 2.8 - t * .6, t % 2 ? '#fff6f0' : e.T[s > 0 ? 1 : 2], e.S.key === 'carnival' ? 'cloth' : 'snow', t * .4); e.B(x, y + 4.3, z, .7, .7, .7, '#e8304a', 'scale', .5); e.G(x, y + 4.9, z, .26, .4, .26, '#ffd27a'); },
    bars: 'candy'
  },

  gears: {
    rim(e, c) {
      const key = e.S.key, side = c.role === 'side', h = e.H(c, 3.1, 1.2, 1.6, .65), pipe = key === 'anvil' ? '#8a4a2a' : key === 'pinball' ? '#c8ccd8' : '#b87a3a';
      e.box(c, 0, -.2, h / 2 - .6, 1.52, h + 1.2, 1.1, e.T[c.n % 2], 'metal');
      e.box(c, -.74, .38, h / 2, .16, h, .12, e.T[2], 'metal');
      for (let y = .3; y < h; y += .9) e.box(c, -.74, .47, y, .1, .1, .06, '#e8d8a8', 'metal');
      e.box(c, 0, -.15, h + .12, 1.54, .26, 1.3, pipe, 'metal');
      e.box(c, 0, .52, h * .66, 1.54, .26, .26, pipe, 'metal'); if (c.n % 3 === 0) e.box(c, 0, .52, h * .66, .2, .42, .42, '#e8d8a8', 'metal');
      if (key === 'pinball') {
        e.lamp(c, 0, .4, h + .34, 1.54, .12, .14, c.n % 2 ? '#ff3ad8' : '#3affea'); e.lamp(c, 0, .42, .34, 1.54, .1, .08, '#ffe83a');
        if (side && c.n % 4 === 2) { for (const roll of [0, .785]) e.lamp(c, 0, .44, h * .36, .66, .66, .06, c.n % 8 === 2 ? '#ffe83a' : '#ff3ad8', roll); e.lamp(c, 0, .5, h * .36, .3, .3, .05, '#ffffff', .785); }
      } else if (side && c.n % 4 === 2) {
        const r = key === 'anvil' ? 0 : .82;
        if (r) { for (let q = 0; q < 8; q++) { const roll = q * .785; e.box(c, Math.sin(roll) * r, .44, h * .42 + Math.cos(roll) * r, .34, .34, .2, '#c8a060', 'metal', -roll); } for (let q = 0; q < 4; q++) e.box(c, 0, .44, h * .42, .3, r * 1.8, .14, '#a8844a', 'metal', q * .785); e.box(c, 0, .55, h * .42, .42, .42, .2, '#4a3426', 'metal', .785); }
        else { e.lamp(c, 0, .38, h * .34, 1.1, .9, .06, '#ff8a2a'); for (const s of [-.36, 0, .36]) e.box(c, s, .45, h * .34, .12, 1, .1, '#2a2430', 'metal'); }
      }
      if (side && c.n % 6 === 0) { e.box(c, 0, -.2, h + 1, .6, 1.6, .6, e.T[2], 'metal'); e.box(c, 0, -.2, h + 1.85, .8, .2, .8, pipe, 'metal'); if (key !== 'pinball') e.smoke(c, 0, -.2, h + 2.1, key === 'anvil' ? ['#3a3038', '#5a4a50'] : ['#d8d0d8', '#a8a0ac'], 1.6); else e.lamp(c, 0, -.2, h + 2.15, .42, .42, .42, '#3affea', .785); }
    },
    back(e, c) {
      const key = e.S.key, h = e.rr(6, 10);
      if (key === 'pinball') {                                   // bumpers the size of silos
        const col = ['#ff3ad8', '#3affea', '#ffe83a'][c.n % 3];
        for (let q = 0; q < 3; q++) { e.B(c.x, c.y + 1.2 + q * h / 3, c.z, 3 - q * .5, h / 3 - .5, 3 - q * .5, '#2a2a6a', 'metal', .785); e.G(c.x, c.y + 1.2 + q * h / 3 + h / 6 - .1, c.z, 3.7 - q * .5, .35, 3.7 - q * .5, col, .785); }
        e.G(c.x, c.y + h + 1.4, c.z, 1, 1, 1, '#ffffff', .785, .785); return;
      }
      if (c.n % 2) {                                             // chimneys
        e.B(c.x, c.y + h / 2 - 1, c.z, 2.6, h, 2.6, e.T[0], key === 'anvil' ? 'brick' : 'metal'); for (let y = 1; y < h - 1; y += 2.4) e.B(c.x, c.y + y, c.z, 2.9, .34, 2.9, e.T[2], 'metal'); e.B(c.x, c.y + h - .8, c.z, 3.2, .7, 3.2, key === 'anvil' ? '#8a4a2a' : '#c8a060', 'metal');
        if (key === 'anvil') { e.G(c.x, c.y + h - .38, c.z, 2.2, .14, 2.2, '#ff8a2a'); e.fire(c.x, c.y + h, c.z, ['#ff5a1f', '#ffb02e'], 1.8); }
        e.smoke(c.x, c.y + h + .6, c.z, key === 'anvil' ? ['#3a3038', '#5a4a50'] : ['#d8d0d8', '#b8b0bc'], 2); return;
      }
      e.B(c.x, c.y + h / 2 - 1.4, c.z, 2, h - .8, 2, e.T[1], 'metal');
      e.wheel(c.x + (c.ix || 0) * 1.2, c.y + h - .6, c.z, c.ix, 3, key === 'anvil' ? '#6a5060' : c.n % 4 ? '#a8844a' : '#8a6a3a', c.n % 4 ? .35 : -.45);
    },
    far(e, x, z, a, k) {
      const h = e.rr(8, 18);
      e.F(x, h / 2 - 2, z, 5, h, 5, e.T[k % 3], 'metal', a); e.F(x, h - 1.6, z, 6, 1, 6, e.T[(k + 1) % 3], 'metal', a);
      if (e.S.key === 'pinball') e.FG(x, h - .7, z, 6.4, .5, 6.4, e.A[k % e.A.length], a);
      else if (k % 2) for (let q = 0; q < 12; q++) { const t = q / 12 * TAU; e.F(x + Math.cos(a) * Math.cos(t) * 5, h + 2 + Math.sin(t) * 5, z - Math.sin(a) * Math.cos(t) * 5, 2, 2, 1.4, e.T[0], 'metal', a, 0, t); }
    },
    top(e, x, y, z, s) { e.B(x, y + .5, z, 2.8, 1, 3, e.T[2], 'metal'); e.wheel(x, y + 2.5, z + .3, 0, 1.7, e.S.key === 'pinball' ? '#3ab8c8' : '#c8a060', s * .9); e.G(x, y + 4.6, z, .5, .5, .5, e.A[0], .785, .785); },
    bars: 'cog'
  },

  coral: {
    rim(e, c) {
      const h = e.H(c, 1.8, .85, 1.1, .5) + Math.sin(c.u * .8) * .2;
      e.box(c, 0, -.2, h / 2 - .6, 1.62, h + 1.2, 1.4, e.T[c.n % 3], 'stone', 0, .06);
      e.box(c, Math.sin(c.n) * .3, -.3, h + .15, 1.1, .4, 1, e.T[(c.n + 1) % 3], 'crack', .1);
      const col = ['#ff6a9a', '#ff9a4a', '#8a6aff', '#3ad8c8'][c.n % 4], tall = e.H(c, 1.7, .8, 1, .45) * (.7 + hash(c.n, 2) * .7);
      if (c.n % 2 === 0) {                                       // branching coral
        e.box(c, 0, -.2, h + tall * .5, .34, tall, .34, col, 'scale');
        for (const s of [-1, 1]) { e.box(c, s * .33, -.15, h + tall * .45, .66, .24, .26, col, 'scale', s * .4); e.box(c, s * .6, -.15, h + tall * .45 + .4, .24, .75, .24, col, 'scale'); e.lamp(c, s * .6, -.15, h + tall * .45 + .83, .22, .16, .22, '#ffd8ec'); }
        e.lamp(c, 0, -.2, h + tall + .08, .3, .2, .3, '#ffd8ec');
      } else for (let q = -1; q <= 1; q++) { e.box(c, q * .36, .25, h + .42, .18, .55, .18, col, 'scale', -q * .35); e.lamp(c, q * .46, .25, h + .76, .18, .18, .18, '#8affff'); }
    },
    back(e, c) {
      const h = e.rr(7, 11);
      for (let q = 0; q < 3; q++) { const x = c.x + e.rr(-1.6, 1.6), z = c.z + e.rr(-1.6, 1.6), t = h * e.rr(.6, 1); e.sway(x, c.y - .5, z, c.n + q, b => { for (let s = 0; s < t / 1.1; s++) { b.box(Math.sin(s * .8) * .3, s * 1.1 + .5, 0, .45, 1.2, .45, '#2a8a5a', 'leaf'); b.box(Math.sin(s * .8) * .3 + (s % 2 ? .6 : -.6), s * 1.1 + .7, 0, 1, .34, .6, '#3aaa6a', 'leaf', 0, 0, s % 2 ? .4 : -.4); } }); }
      const col = c.n % 2 ? '#c84a8a' : '#6a4ab8';
      e.B(c.x, c.y + .6, c.z, 4.4, 2.6, 4, col, 'scale', e.rr(0, 1.5)); e.B(c.x, c.y + 2.2, c.z, 3, 1.2, 2.8, col, 'crack', e.rr(0, 1.5)); e.G(c.x, c.y + 3, c.z, .5, .5, .5, e.A[c.n % e.A.length], .785, .785);
    },
    far(e, x, z, a, k) { const h = e.rr(8, 18); e.F(x, 0, z, 10, 8, 9, e.T[k % 3], 'stone', a); for (let q = 0; q < 2; q++) e.F(x + e.rr(-3, 3), h / 2, z + e.rr(-3, 3), 1.1, h, 1.1, '#1c5a50', 'leaf', a, 0, (q - .5) * .2); if (k % 3 === 0) e.FG(x, 5.6, z, 1.2, 1.2, 1.2, e.A[k % e.A.length], a); },
    top(e, x, y, z) { e.B(x, y + .4, z, 3, .9, 3, '#245a74', 'stone'); for (let q = 0; q < 5; q++) { const a = q * 1.256, col = q % 2 ? '#ff6a9a' : '#ff9a4a'; e.B(x + Math.cos(a) * .7, y + 1.9, z + Math.sin(a) * .7, .42, 2.2, .42, col, 'scale', 0, Math.sin(a) * .35, -Math.cos(a) * .35); e.G(x + Math.cos(a) * 1.1, y + 3.1, z + Math.sin(a) * 1.1, .34, .34, .34, '#ffd8ec', .785); } e.G(x, y + 1.6, z, .9, .9, .9, '#8affff', .785, .785); },
    bars: 'lattice'
  },

  bamboo: {
    rim(e, c) {
      const side = c.role === 'side', h = e.H(c, 4.2, 1.4, 1.9, .6);
      e.box(c, 0, .28, .16, 1.54, .56, .7, c.n % 2 ? '#8a8a92' : '#7a7a84', 'stone');
      e.box(c, 0, -.35, -.4, 1.56, .95, 1.1, '#2a5a3a', 'leaf');
      for (let q = 0; q < 3; q++) {
        const a = -.5 + q * .5 + (hash(c.n, q) - .5) * .2, n = -.2 - hash(q, c.n) * .55, t = h * (.7 + hash(c.n + q, 5) * .5), col = e.T[(c.n + q) % 3];
        e.box(c, a, n, t / 2, .26, t, .26, col, 'wood');
        for (let y = 1; y < t; y += 1.25) e.box(c, a, n, y + hash(q, 2) * .3, .34, .1, .34, '#8ab860', 'wood');
        if (side && (c.n + q) % 2 === 0) for (const s of [-1, 1]) e.box(c, a + s * .42, n + .1, t - .2 - (s > 0 ? .4 : 0), .85, .09, .34, s > 0 ? e.CAP : '#4a9a48', 'leaf', s * .45);
      }
      if (side && c.n % 5 === 2) { e.box(c, 0, .5, 2.55, 1.2, .1, .1, '#3a2a1a', 'wood'); e.lamp(c, 0, .55, 2.12, .5, .62, .5, c.n % 2 ? '#ffd27a' : '#ff9a6a'); e.box(c, 0, .55, 2.48, .34, .12, .34, '#2a1c14', 'wood'); e.box(c, 0, .55, 1.76, .34, .12, .34, '#2a1c14', 'wood'); }
    },
    back(e, c) {
      for (let q = 0; q < 6; q++) { const x = c.x + e.rr(-2, 2), z = c.z + e.rr(-2, 2), h = e.rr(7, 12), col = e.T[q % 3]; e.B(x, c.y + h / 2 - 1, z, .42, h, .42, col, 'wood'); for (let y = 1.5; y < h - 1; y += 2) e.B(x, c.y + y, z, .54, .16, .54, '#8ab860', 'wood'); for (let t = 0; t < 2; t++) e.B(x + e.rr(-.7, .7), c.y + h - 1.4 - t, z + e.rr(-.7, .7), 1.7, .14, .65, t ? e.CAP : '#4a9a48', 'leaf', e.rr(0, 3), 0, e.rr(-.5, .5)); }
    },
    far(e, x, z, a, k) { for (let q = 0; q < 6; q++) { const h = e.rr(9, 20), px = x + e.rr(-4, 4), pz = z + e.rr(-4, 4); e.F(px, h / 2 - 2, pz, .8, h, .8, e.T[q % 3], 'wood'); e.F(px, h - 3, pz, 3.6, 1.2, 2.4, '#3a7a48', 'leaf', q + a, 0, .3); } e.F(x, 0, z, 9, 5, 9, '#2a4a3a', 'leaf', a); },
    top(e, x, y, z) { e.B(x, y + .5, z, 4, .5, 3.6, '#2a2c3c', 'roof'); e.B(x, y + 1, z, 2.8, .5, 2.6, '#3a3c50', 'roof'); e.B(x, y + 1.5, z, 1.2, .5, 1.2, '#2a2c3c', 'roof', .785); for (const s of [-1, 1]) e.B(x + s * 1.9, y + .75, z, .7, .3, 3.6, '#2a2c3c', 'roof', 0, 0, s * .45); e.G(x, y - .7, z + 1.8, .7, .9, .4, '#ffd27a'); },
    bars: 'bamboo'
  },

  paper: {
    rim(e, c) {
      const h = e.H(c, 2.8, 1.15, 1.45, .6), accent = [e.T[1], e.T[2], '#e8b82a'][(c.n >> 2) % 3];
      for (const s of [-1, 1]) {                                 // accordion folds
        const tall = h + (c.n % 2 ? .35 : 0), col = s > 0 ? e.T[0] : c.n % 4 === 2 ? accent : '#e4d8c0';
        e.box(c, s * .36, -.1, tall / 2 - .5, .86, tall + 1, .16, col, 'cloth', 0, 0, s * .55);
        e.box(c, s * .36, -.08, tall + .02, .62, .62, .14, c.n % 4 === 0 ? accent : col, 'cloth', .785, 0, s * .55);
      }
      e.box(c, 0, .33, .12, 1.5, .24, .14, accent, 'cloth');
      if (c.role === 'side' && c.n % 4 === 1) { for (let q = 0; q < 4; q++) { const roll = q * 1.571; e.box(c, Math.sin(roll) * .36 + Math.cos(roll) * .14, .34, h * .55 + Math.cos(roll) * .36 - Math.sin(roll) * .14, .3, .7, .06, q % 2 ? '#ffffff' : accent, 'cloth', -roll); } e.box(c, 0, .42, h * .55, .16, .16, .08, '#c8a85a', 'metal'); }
    },
    back(e, c) {
      const h = e.rr(5, 9), col = [e.T[0], e.T[1], e.T[2], '#f0d8a0'][c.n % 4];
      for (let s = 0; s < 6; s++) { const w = 5.4 * (1 - s / 6.4); e.B(c.x, c.y - .5 + s * h / 6 + h / 12, c.z, w, h / 6 + .04, w, s > 3 ? '#fffaf0' : s % 2 ? mix(col, '#ffffff', .25) : col, 'cloth', .785); }
      if (c.n % 2) e.bob(c.x + (c.ix || 0) * 2, c.y + h + 2, c.z, c.n, b => { b.box(0, 0, 0, .7, .5, 1.6, '#f4ecd8', 'cloth'); b.box(0, .5, 1, .24, .9, .24, '#f4ecd8', 'cloth', .5); b.box(0, .5, -1, .24, .9, .24, '#f4ecd8', 'cloth', -.5); for (const s of [-1, 1]) { b.box(s * 1, .15, 0, 1.6, .08, 1.2, col === e.T[0] ? e.T[1] : col, 'cloth', 0, 0, s * .35); b.box(s * 2, .5, -.2, .8, .08, .7, '#fffaf0', 'cloth', 0, 0, s * .5); } });
    },
    far(e, x, z, a, k) { const h = e.rr(8, 17), col = ['#f0d8b0', '#e89a8a', '#a8c8d8'][k % 3]; for (let s = 0; s < 5; s++) { const w = 13 * (1 - s / 5.4); e.F(x, -2 + s * h / 5 + h / 10, z, w, h / 5 + .1, w * .6, s > 3 ? '#fffaf0' : col, 'cloth', a); } },
    top(e, x, y, z, s) { const col = s > 0 ? e.T[1] : e.T[2]; for (let q = 0; q < 5; q++) { const w = 3.2 - q * .62; e.B(x, y + .25 + q * .55, z, w, .58, w, q % 2 ? '#f4ecd8' : col, 'cloth', .785); } e.B(x, y + 3.2, z, .9, .9, .12, '#e8b82a', 'cloth', 0, 0, .785); },
    bars: 'screen'
  },

  hex: {
    rim(e, c) {
      const h = e.H(c, 3.2, 1.3, 1.6, .65), rows = Math.max(1, Math.round(h / .95));
      e.box(c, 0, -.45, h / 2 - .6, 1.52, h + 1.2, .9, e.T[2], 'scale');
      for (let s = 0; s < rows; s++) {
        const a = s % 2 ? .38 : -.38, y = s * .95 + .5, full = hash(c.n, s + 9) > .72;
        for (let q = 0; q < 3; q++) e.box(c, a, .02, y, 1.04, .6, .8, e.T[(s + c.n) % 2], 'scale', q * 1.047);
        for (let q = 0; q < 3; q++) e[full ? 'lamp' : 'box'](c, a, .45, y, .6, .35, .08, full ? '#ffc21f' : '#6a3c00', full ? q * 1.047 : 'plain', full ? 0 : q * 1.047);
      }
      e.box(c, 0, -.2, rows * .95 + .15, 1.56, .3, 1.3, e.CAP, 'scale');
      if (c.n % 4 === 1) { const t = .5 + hash(c.n) * .9; e.lamp(c, 0, .56, rows * .95 - t / 2 + .2, .22, t, .12, '#ffb000'); e.lamp(c, 0, .58, rows * .95 - t + .12, .34, .3, .2, '#ffc83d', .785); }
    },
    back(e, c) {
      const h = e.rr(7, 11), face = c.ix ? 1.571 : 0, out = c.ix || 0;
      e.B(c.x, c.y + h / 2 - 1, c.z, 3, h, 3, e.T[2], 'scale', .3);
      for (let s = 0; s < h / 2.1 - 1; s++) for (let q = -1; q <= 1; q += 2) {
        const y = c.y + .8 + s * 2.1 + (q > 0 ? 1.05 : 0);
        for (let t = 0; t < 3; t++) e.B(c.x + out * 1.7, y, c.z + q * 1.05, 2.3, 1.3, 1, e.T[(s + q + 1) % 2], 'scale', face, 0, t * 1.047);
        e.G(c.x + out * 2.25, y, c.z + q * 1.05, .14, .9, .9, hash(c.n + s, q) > .6 ? '#ffb000' : '#5a2e00', 0, .785);
      }
      e.drip(c.x + out * 2.3, c.y + h - 2, c.z, '#ffb000');
    },
    far(e, x, z, a, k) { const h = e.rr(9, 19); for (let q = 0; q < 3; q++) e.F(x, h / 2 - 2, z, 8, h, 4.5, e.T[k % 3], 'scale', a + q * 1.047); e.F(x, h - 1.6, z, 7, 1.4, 7, e.CAP, 'scale', a); },
    top(e, x, y, z) { for (let q = 0; q < 3; q++) e.B(x, y + 1.3, z, 3.2, 1.8, 2.6, e.T[1], 'scale', 0, 0, q * 1.047); e.G(x, y + 1.3, z + 1.35, 1, 1, .12, '#ffb000', 0, 0, .785); for (let t = -1; t <= 1; t++) e.B(x + t * .8, y + 2.9 - Math.abs(t) * .2, z, .55, .9 - Math.abs(t) * .3, .55, '#ffd84a', 'metal', .785); },
    bars: 'wax'
  },

  ice: {
    rim(e, c) {
      const side = c.role === 'side', h = e.H(c, 2.6, 1.15, 1.5, .6) + Math.sin(c.u * .5) * .3;
      e.box(c, 0, -.15, h / 2 - .6, 1.56, h + 1.2, 1.35, mix(e.T[c.n % 3], '#2a90ff', .38), c.n % 4 === 1 ? 'crack' : 'snow', 0, 0, (hash(c.n) - .5) * .08);
      e.box(c, hash(c.n, 8) - .5, .54, h * .5, .12, h * .7, .06, '#e8faff', 'plain', .35);
      e.box(c, 0, -.2, h + .13, 1.64, .3, 1.55, '#ffffff', 'snow');
      e.box(c, 0, .55, .14, 1.56, .34, .34, '#f0f8ff', 'snow');
      if (c.n % 2 === 0 && c.role !== 'south') { const t = e.H(c, 1.9, .7, .9, .4) * (.5 + hash(c.n, 4)); e.box(c, hash(c.n, 1) * .5 - .25, -.35, h + t * .45, .62, t, .62, '#a8e0ff', 'snow', (hash(c.n, 2) - .5) * .4); e.lamp(c, hash(c.n, 1) * .5 - .25, -.35, h + t * .96, .26, .26, .26, '#f4fcff', .785); }
      for (let q = 0; q < 3; q++) if (hash(c.n, q + 7) > .45) { const t = .25 + hash(q, c.n) * .75; e.box(c, -.5 + q * .5, .56, h - t / 2, .16, t, .16, '#e8faff', 'snow'); }
      if (side && c.n % 5 === 2) e.lamp(c, 0, .54, h * .45, .5, .5, .05, '#8ae8ff', .785);
    },
    back(e, c) {
      const h = e.rr(6, 11);
      for (let q = 0; q < 3; q++) { const t = h * [1, .65, .45][q], x = c.x + [0, 1.6, -1.5][q], z = c.z + [0, 1, 1.2][q]; for (let s = 0; s < 4; s++) e.B(x, c.y - 1 + s * t / 4 + t / 8, z, 3 - s * .65, t / 4 + .1, 3 - s * .65, s === 3 ? '#ffffff' : mix(e.T[(q + s) % 3], '#2a90ff', .34), 'snow', q * .5 + s * .2); }
      e.B(c.x, c.y, c.z, 5.6, 2, 5.6, '#e8f4ff', 'snow', .3);
    },
    far(e, x, z, a, k) { const h = e.rr(9, 19); for (let s = 0; s < 4; s++) e.F(x, -2 + s * h / 4 + h / 8, z, 12 - s * 2.7, h / 4 + .1, 10 - s * 2.2, s === 3 ? '#ffffff' : mix(e.T[k % 3], '#2a90ff', .3), 'snow', a + s * .2); },
    top(e, x, y, z) { e.B(x, y + .3, z, 3.3, .6, 3.4, '#ffffff', 'snow'); for (let q = 0; q < 3; q++) { const t = [3.2, 2, 1.7][q], px = x + [0, 1, -1][q]; e.B(px, y + .4 + t / 2, z, .9, t, .9, '#cfeeff', 'crack', .5, 0, [0, -.3, .3][q]); e.G(px - Math.sin([0, -.3, .3][q]) * t * .5, y + .5 + t, z, .4, .4, .4, '#f4fcff', .785, .785); } },
    bars: 'icewall'
  },

  gold: {
    rim(e, c) {
      const side = c.role === 'side', h = e.H(c, 2, 1, 1.35, .55);
      e.box(c, 0, -.2, h / 2 - .6, 1.53, h + 1.2, 1.2, e.T[1], 'brick');
      e.box(c, 0, -.1, h + .1, 1.56, .22, 1.45, '#ffd84a', 'metal');
      for (let s = 0; s < 3; s++) e.box(c, Math.sin(c.n * 2.7) * .3, -.3, h + .28 + s * .2, 1.4 - s * .42, .24, 1.2 - s * .36, e.T[(s + c.n) % 3], 'sand', (hash(c.n, s) - .5) * .5);
      for (let q = 0; q < 3; q++) e.box(c, hash(c.n, q) * 1.2 - .6, .15 + hash(q, c.n) * .3, h + .28, .32, .08, .32, '#fff0a0', 'metal', (hash(q, q + c.n) - .5) * .7);
      if (c.n % 3 === 0) e.lamp(c, hash(c.n) - .5, -.25, h + .95, .3, .34, .3, ['#ff3a6a', '#3ad8ff', '#8aff8a', '#b88aff'][(c.n / 3) % 4], .785);
      if (side && c.n % 5 === 1) { e.box(c, 0, .35, h / 2 + .6, .8, h + 1.6, .6, '#c8a060', 'brick'); e.box(c, 0, .35, h + 1.55, 1.1, .3, .95, '#ffd84a', 'metal'); e.box(c, 0, .35, h + 1.9, .5, .4, .5, '#8a5a1a', 'metal'); e.fire(c, 0, .35, h + 2.2, ['#ff8a1f', '#ffd23d'], .9); }
      if (c.n % 4 === 2 && c.role !== 'south') { e.box(c, 0, .5, h * .5, .7, .7, .1, '#ffd84a', 'metal', .785); e.lamp(c, 0, .57, h * .5, .24, .24, .05, '#ff3a6a', .785); }
    },
    back(e, c) {
      const h = e.rr(4, 7);
      for (let s = 0; s < 5; s++) e.B(c.x, c.y - .5 + s * h / 5, c.z, 6 - s * 1.1, h / 5 + .25, 6 - s * 1.1, e.T[(s + c.n) % 3], 'sand', s * .35 + c.n);
      const top = c.y + h - .6;
      if (c.n % 2) { e.B(c.x, top + .5, c.z, .7, 1.4, .7, '#ffd84a', 'metal'); e.B(c.x, top + 1.7, c.z, 2.2, 1.3, 2.2, '#ffd84a', 'metal'); e.B(c.x, top + 2.45, c.z, 2.6, .3, 2.6, '#c8902a', 'metal'); e.G(c.x, top + 2.9, c.z, .9, .9, .9, '#ff3a6a', .785, .785); }
      else { e.B(c.x, top + .5, c.z, 2.4, 1.4, 1.6, '#8a5a2a', 'wood', .4); e.B(c.x, top + 1.4, c.z - .5, 2.4, .5, 1.4, '#a87a3a', 'wood', .4, -.6); e.G(c.x, top + 1.25, c.z, 2, .14, 1.2, '#fff0a0', .4); for (const s of [-1, 1]) e.B(c.x + s * 1.2 * Math.cos(.4), top + .5, c.z - s * 1.2 * Math.sin(.4), .2, 1.5, 1.7, '#ffd84a', 'metal', .4); }
    },
    far(e, x, z, a, k) { const h = e.rr(5, 13); for (let s = 0; s < 4; s++) e.F(x, -2 + s * h / 4 + h / 8, z, 14 - s * 3, h / 4 + .2, 12 - s * 2.6, ['#a8781a', '#c88a1a', '#d8a02a', '#e8b83a'][s], 'sand', a + s * .2); if (k % 3 === 0) e.FG(x, h - .8, z, 1.3, 1.3, 1.3, '#fff0a0', a); },
    top(e, x, y, z, s) { e.B(x, y + .3, z, 3.3, .6, 3.4, '#ffd84a', 'metal'); for (let t = 0; t < 3; t++) e.B(x, y + 1 + t * .7, z, 2.6 - t * .7, .75, 2.6 - t * .7, '#e8b83a', 'metal', t * .5); e.G(x, y + 3.6, z, .9, 1.2, .9, s > 0 ? '#ff3a6a' : '#3ad8ff', .785, .2); },
    bars: 'iron'
  },

  void: {
    rim(e, c) {
      const t = 1.4 + hash(c.n, c.i) * 2.6;
      e.box(c, 0, -.1, -.55, 1.55, 1.3, 1.45, e.T[c.n % 3], 'brick');
      e.box(c, 0, -.2, -1.2 - t / 2, 1.1, t, 1, e.T[2], 'brick');
      e.box(c, 0, -.2, -1.3 - t, .55, .6, .5, e.T[2], 'brick', .785);
      e.box(c, 0, -.05, .16, 1.55, .14, 1.35, '#e8d8ff', 'stone');
      if (c.n % 3 === 0) { const h = e.H(c, 1.5, .8, 1, .4); e.box(c, 0, -.15, h / 2 + .2, .24, h, .24, '#e8d8ff', 'stone'); e.lamp(c, 0, -.15, h + .5, .32, .36, .32, c.n % 2 ? '#ffb0e0' : '#c8d8ff', .785); }
      else if (c.role !== 'south') e.box(c, 0, -.15, .62, 1.5, .1, .1, '#c8b0f0', 'stone');
    },
    back(e, c) {
      const y = c.y + e.rr(-5, 5);
      e.bob(c.x + (c.ix ? -c.ix * e.rr(2, 6) : 0), y, c.z, c.n, (b, l) => {
        b.box(0, 0, 0, 3.6, .7, 3.6, '#d8c8f0', 'brick'); b.box(0, -.9, 0, 2.6, 1.2, 2.6, '#8a70c0', 'brick', 0, .4); b.box(0, -2, 0, 1.2, 1.2, 1.2, '#8a70c0', 'brick', 0, .8);
        if (c.n % 3 === 0) for (let q = 0; q < 6; q++) b.box(-1.4 + q * .7, .5 + q * .55, 0, .75, .4, 1.6, '#e8d8ff', 'brick');
        else if (c.n % 3 === 1) { for (const s of [-.8, .8]) b.box(s, 1.9, 0, .4, 3.2, .4, '#ffd27a', 'wood'); b.box(0, 3.6, 0, 2.2, .4, .5, '#ffd27a', 'wood'); l.box(0, 1.9, 0, 1.2, 3, .1, '#fff0d8'); }
        else { b.box(0, 1.4, 0, 1.6, 1.6, 1.6, '#b8a0e0', 'brick', 0, .7, .7); l.box(0, 1.4, .9, .4, .4, .1, '#ffb0e0'); }
      });
    },
    far(e, x, z, a, k) { const y = e.rr(-14, 22), w = e.rr(4, 9); e.F(x, y, z, w, 1.2, w, '#c8b0e8', 'brick', a); e.F(x, y - 2, z, w * .65, 3, w * .65, '#7a60b0', 'brick', a); e.F(x, y - 4.6, z, w * .3, 2.6, w * .3, '#5a4090', 'brick', a); if (k % 3 === 0) e.FG(x, y + 2.4, z, 1.4, 2.6, .2, '#fff0d8', a); },
    top(e, x, y, z) { for (let q = 0; q < 4; q++) e.B(x, y + .3 + q * .55, z, 2.8 - q * .55, .5, 2.8 - q * .55, q % 2 ? '#b8a0e0' : '#e8d8ff', 'brick', q * .4); e.bob(x, y + 3.6, z, x, (b, l) => l.box(0, 0, 0, .9, .9, .9, '#ffb0e0', 'plain', .785, 0, .785)); },
    bars: 'veil'
  }
};

export function createWorld(THREE, scene, kit, { emit, fx, toWorld }) {
  const REALMS = SCENES.map(realmOf);
  let root = null, T = 0, ground = () => 0, L = null, S = null;
  const animated = [], emitters = [], gates = [], beacons = [], sockets = [];
  let vaultLid = null, vaultAt = null, exitLight = null, camp = null;
  let loom = null, inSight = false, zooming = false;          // the sight swells while you are far from it (see loomOver)
  const shared = new Set(Object.values(kit.MATS));
  const additive = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const clone = (mat, o) => { const m = mat.clone(); m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey; Object.assign(m, o); return m; };
  const one = list => Array.isArray(list) ? list[Math.random() * list.length | 0] : list;
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- planning the ground ---------- */
  function plan(realm, R, N) {
    const scn = realm.scene, void_ = scn.edge === 'void';
    const g = Array.from({ length: N }, () => Array(N).fill(1));
    const key = (i, j) => i * N + j, inside = (i, j) => i > 1 && j > 1 && i < N - 2 && j < N - 2;
    const open = (i, j) => { if (inside(i, j)) g[i][j] = 0; };
    const mid = (N - 1) / 2, lean = (R() < .5 ? -1 : 1) * 2, first = R() < .5 ? -1 : 1;
    const centres = [mid, mid + lean, mid];
    centres.forEach((ci, k) => {
      const [j0, j1] = BANDS[k];
      for (let i = ci - HALF; i <= ci + HALF; i++) for (let j = j0; j <= j1; j++) if (Math.min(i - ci + HALF, ci + HALF - i) + Math.min(j - j0, j1 - j) >= 3) open(i, j);
    });
    // the two passes, each with a barrier across it
    const gateList = [0, 1].map(k => {
      const i = Math.round((centres[k] + centres[k + 1]) / 2), j = BANDS[k + 1][1] + 1, cells = [];
      for (let a = i - 2; a <= i + 2; a++) for (let b = j - 1; b <= j + 2; b++) { open(a, b); if (b === j || b === j + 1) cells.push([a, b]); }
      return { k, i, j, cells, x: toWorld(i), z: toWorld(j) + .75 };
    });
    // one side path off each arena, to a round clearing
    const nooks = [0, 1, 2].map(k => {
      const side = k === 1 ? -first : first, ci = centres[k], i = clamp(ci + side * 21, 6, N - 7), j = NOOK_ROWS[k];
      for (let a = Math.min(ci + side * 12, i); a <= Math.max(ci + side * 12, i); a++) for (let b = j - 1; b <= j + 1; b++) open(a, b);
      for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (a * a + b * b <= 19) open(i + a, j + b);
      return { k, i, j, side };
    });
    const start = [centres[0], 53], exit = [centres[2], 9];
    // alcoves in the side walls, mirrored, where the motifs stand
    const bay = new Set(), alcoves = [];
    centres.forEach((ci, k) => MOTIF_ROWS[k].forEach((j, m) => {
      for (const side of [-1, 1]) {
        for (let d = -3; d <= 4; d++) for (let b = j - 2; b <= j + 2; b++) { const a = ci + side * (HALF + d); if (inside(a, b) && g[a][b]) bay.add(key(a, b)); }
        alcoves.push({ k, i: ci + side * HALF, j, side, index: k * 2 + m });
      }
    }));
    // the goblins' stew cart, just off the start
    camp = null;
    const campCells = [];
    for (let a = start[0] - 8; a <= start[0] - 6; a++) for (let b = 48; b <= 49; b++) { g[a][b] = 1; campCells.push([a, b]); }
    const zb = gateList.map(q => q.z);
    const terrain = (x, z) => STEP * (smooth((zb[0] + 3 - z) / 6) + smooth((zb[1] + 3 - z) / 6));
    const walk = (i, j) => i >= 0 && j >= 0 && i < N && j < N && !g[i][j];
    const solidGround = (i, j) => walk(i, j) || bay.has(key(i, j));
    const nearGround = (i, j, d) => { for (let a = -d; a <= d; a++) for (let b = -d; b <= d; b++) if (solidGround(i + a, j + b)) return true; return false; };
    const land = { pits: new Set(), bridges: new Set(), props: new Map() };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (!g[i][j]) continue;
      const rim = bay.has(key(i, j)) || nearGround(i, j, 1);
      if (rim) land.props.set(key(i, j), .3);                   // kept low so the camera never dives to clear scenery
      else if (scn.sea) land.pits.add(key(i, j));
      else if (!void_) land.props.set(key(i, j), .3);
    }
    const gateZone = (i, j) => gateList.some(q => Math.abs(i - q.i) <= 4 && j >= q.j - 3 && j <= q.j + 4);
    const roomy = ([i, j]) => [-1, 0, 1].every(a => [-1, 0, 1].every(b => !g[i + a][j + b]));
    const areas = centres.map((ci, k) => {
      const [j0, j1] = BANDS[k], cj = Math.round((j0 + j1) / 2), cells = [];
      for (let i = ci - HALF; i <= ci + HALF; i++) for (let j = j0; j <= j1; j++) {
        if (g[i][j] || gateZone(i, j) || Math.hypot(i - start[0], j - start[1]) <= 7 || Math.hypot(i - exit[0], j - exit[1]) <= 4 || Math.hypot(i - start[0] + 7, j - 48.5) <= 3) continue;
        cells.push([i, j]);
      }
      for (let a = cells.length - 1; a > 0; a--) { const b = R() * (a + 1) | 0; [cells[a], cells[b]] = [cells[b], cells[a]]; }
      const clear = cells.filter(roomy), spaced = (count, gap, from = clear) => { const list = []; for (const p of from) { if (list.length >= count) break; if (list.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) >= gap)) list.push(p); } return list; };
      let points = spaced(3, 8);
      if (points.length < 3) points = spaced(3, 5);
      return { k, cells, points, slots: spaced(18, 3.2), middle: [ci, cj], box: { i0: ci - HALF, i1: ci + HALF, j0, j1 }, ci, cj };
    });
    const spots = areas.flatMap(a => a.cells.slice(8, 20));
    return { g, start, exit, hazards: [], spots, land, terrain, N, areas, gates: gateList, nooks, alcoves, bay, camp: campCells };
  }

  /* ---------- emitters (fire, smoke, sparks): only the ones in view spend particles ---------- */
  const emitter = (x, y, z, rate, life, fn) => emitters.push({ x, y, z, rate, life, fn, sight: inSight });
  // where a point of the sight is just now: it grows about its own footing
  const zoomed = (x, y, z) => loom ? [loom.ax + (x - loom.ax) * loom.k, loom.ay + (y - loom.ay) * loom.k + loom.lift, loom.az + (z - loom.az) * loom.k] : [x, y, z];
  const spark = (x, y, z, colors, o) => zooming ? emit(...zoomed(x, y, z), colors, o) : emit(x, y, z, colors, o);
  const fire = (x, y, z, colors, big = 1) => emitter(x, y, z, 9 * Math.min(2.5, .4 + big * .6), .6, () => spark(x + rand(-.14, .14) * big, y, z + rand(-.14, .14) * big, one(colors), { n: 1, speed: .2 * big, up: 1.3 + big * .25, g: -1.4, life: .5 + big * .05, size: .1 + .07 * Math.min(8, big) }));
  const smoke = (x, y, z, colors, rate = 2) => emitter(x, y, z, rate, 2.6, () => spark(x + rand(-.25, .25), y, z + rand(-.25, .25), one(colors), { n: 1, speed: .25, up: 1.1, g: -.5, life: 2.6, size: .22 + rate * .07 }));
  const sparkle = (x, y, z, spread, colors, rate, up = .4) => emitter(x, y, z, Math.min(30, rate), 1.3, () => spark(x + rand(-spread, spread), y + rand(-spread, spread) * .4, z + rand(-spread, spread) * .4, one(colors), { n: 1, speed: .2, up, g: 0, life: up < -3 ? .9 : 1.4, size: .11 + Math.min(.12, spread * .012) }));
  const drip = (x, y, z, color) => emitter(x, y, z, .9, .9, () => spark(x, y, z, color, { n: 1, speed: 0, up: 0, g: 9, life: .8, size: .2 }));
  const burst = (x, y, z, colors, count, speed = 5, up = 3) => emit(x, y, z, colors, { n: count, speed, up, life: 1, size: count > 1 ? .26 : .5 });

  function merge(list) {                                       // several block geometries into one draw call
    const geo = new THREE.BufferGeometry();
    for (const name of Object.keys(list[0].attributes)) {
      const data = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0));
      let at = 0;
      for (const g of list) { data.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
      geo.setAttribute(name, new THREE.BufferAttribute(data, list[0].attributes[name].itemSize));
    }
    for (const g of list) g.dispose();
    geo.computeBoundingSphere();
    return geo;
  }

  /* ---------- building ---------- */
  function build(layout, realm, R) {
    clear();
    S = realm.scene; L = layout; T = 0;
    root = new THREE.Group(); scene.add(root);
    ground = layout.terrain;
    const N = layout.N, { g: cells, land, bay, nooks, areas } = layout, key = (i, j) => i * N + j;
    const rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
    const walk = (i, j) => i >= 0 && j >= 0 && i < N && j < N && !cells[i][j];
    const floorish = (i, j) => walk(i, j) || bay.has(key(i, j));

    const chunks = Array.from({ length: 4 }, () => ({ lit: kit.builder(1), glow: kit.builder(1) }));
    const at = z => chunks[clamp(Math.floor((z + 45) / 22.5), 0, 3)];
    const far = kit.builder(.3), farGlow = kit.builder(.3);
    const B = (x, y, z, w, h, d, c, kind = 'plain', ry = 0, rx = 0, rz = 0) => at(z).lit.box(x, y, z, w, h, d, c, kind, rx, ry, rz);
    const G = (x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) => at(z).glow.box(x, y, z, w, h, d, c, 'plain', rx, ry, rz);

    /* the drawing context the scenes use */
    function context(layer) {
      const make = (lit, lamp) => ({
        box: (x, y, z, w, h, d, c, kind = 'plain', ry = 0, rx = 0, rz = 0) => lit(z).box(x, y, z, w, h, d, layer.tint ? layer.tint(c) : c, kind, rx, ry, rz),
        glow: (x, y, z, w, h, d, c, ry = 0, rx = 0, rz = 0) => lamp(z).box(x, y, z, w, h, d, c, 'plain', rx, ry, rz)
      });
      // a shrunken sight draws its particles where its blocks ended up
      const m = layer.map, k = m?.s ?? 1, P = (x, y, z) => m ? [x * k + m.x, y * k + m.y, z * k + m.z] : [x, y, z];
      const extra = {
        R, rr, pick,
        fire: (x, y, z, colors, big = 1) => fire(...P(x, y, z), colors, big * Math.max(.6, k)),
        smoke: (x, y, z, colors, rate) => smoke(...P(x, y, z), colors, rate),
        sparkle: (x, y, z, spread, colors, rate, up = .4) => sparkle(...P(x, y, z), spread * k, colors, rate, up * k),
        drip: (x, y, z, color) => drip(...P(x, y, z), color),
        burst: (x, y, z, colors, count, speed = 5, up = 3) => burst(...(m ? zoomed(...P(x, y, z)) : P(x, y, z)), colors, count, speed * k, up * k),
        anim: fn => animated.push(dt => fn(dt, T)),
        into: (b, l) => Object.assign(make(() => b, () => l), extra),
        part(x, y, z, fn) {
          const group = new THREE.Group(), lit = kit.builder(1), lamp = kit.builder(1);
          group.position.set(x, y, z); fn(lit, lamp);
          lit.mesh(group, layer.lit); lamp.mesh(group, layer.lamp);
          group.fade = opacity => { group.traverse(o => { if (o.isMesh) o.material = clone(o.material, { transparent: true, opacity, depthWrite: false }); }); return group; };
          (layer.parent ?? root).add(group);
          return group;
        }
      };
      return Object.assign(make(layer.litAt, layer.lampAt), extra);
    }

    /* ---------- the tools each boundary style draws with ---------- */
    const F = (x, y, z, w, h, d, c, kind = 'plain', ry = 0, rx = 0, rz = 0) => far.box(x, y, z, w, h, d, c, kind, rx, ry, rz);
    const FG = (x, y, z, w, h, d, c, ry = 0) => farGlow.box(x, y, z, w, h, d, c, 'plain', 0, ry, 0);
    const rimBox = (b, c, a, n, y, wa, h, wn, col, kind, roll, tip, turn) => {
      const side = c.ix !== 0, x = c.x + (side ? c.ix * n : a), z = c.z + (side ? a : c.iz * n);
      b(x, c.y + y, z, side ? wn : wa, h, side ? wa : wn, col, kind, turn, (side ? roll : 0) + (side ? 0 : c.iz * tip), (side ? 0 : roll) - (side ? c.ix * tip : 0));
    };
    const point = (c, a, n, y) => [c.x + (c.ix ? c.ix * n : a), c.y + y, c.z + (c.ix ? a : c.iz * n)];
    let afloat = 0;
    const baked = [];                                          // stopped pieces, already in world space
    const floating = (x, y, z, seed, fn, amp, spin) => {
      // every moving piece costs its own draw calls, so only one in three moves; the rest are baked into the scenery
      if (afloat++ % 3) {
        const bake = to => ({ box: (dx, dy, dz, ...rest) => to.box(x + dx, y + dy, z + dz, ...rest) });
        return fn(bake(at(z).lit), bake(at(z).glow));
      }
      const group = new THREE.Group(), lit = kit.builder(1), lamp = kit.builder(1);
      fn(lit, lamp); lit.mesh(group, kit.MATS.world); lamp.mesh(group, kit.MATS.worldGlow); group.position.set(x, y, z); root.add(group);
      animated.push(() => { if (spin) group.rotation.z = Math.sin(T * 1.1 + seed) * .05; else { group.position.y = y + Math.sin(T * .7 + seed * 1.7) * amp; group.rotation.y = Math.sin(T * .23 + seed) * .4; } });
      return group;
    };
    const e = {
      wheels: 0, S, T: S.tones.map(c => mix(shade(c, S.dark ? 1.55 : 1.22), '#ffffff', .04)), CAP: shade(S.cap, 1.08), A: S.air, rr, pick, B, G, F, FG,
      capKind: S.snow ? 'snow' : ['sleeper', 'titanwalk', 'lighthouse'].includes(S.key) || S.key === 'railway' ? 'leaf' : S.key === 'hourglass' ? 'sand' : 'stone',
      H: (c, side, north, mid_, south) => c.role === 'side' ? side : c.role === 'north' ? north : c.role === 'mid' ? mid_ : south,
      box: (c, a, n, y, wa, h, wn, col, kind = 'plain', roll = 0, tip = 0, turn = 0) => rimBox(B, c, a, n, y, wa, h, wn, col, kind, roll, tip, turn),
      lamp: (c, a, n, y, wa, h, wn, col, roll = 0, tip = 0) => rimBox((x, yy, z, w, hh, d, cc, kind, ry, rx, rz) => G(x, yy, z, w, hh, d, cc, ry, rx, rz), c, a, n, y, wa, h, wn, col, 'plain', typeof roll === 'number' ? roll : 0, tip, 0),
      fire: (c, ...q) => { if (typeof c === 'number') return fire(c, ...q); const [a, n, y, colors, big] = q; fire(...point(c, a, n, y), colors, big); },
      smoke: (c, ...q) => { if (typeof c === 'number') return smoke(c, ...q); const [a, n, y, colors, rate] = q; smoke(...point(c, a, n, y), colors, rate); },
      drip,
      bob: (x, y, z, seed, fn) => floating(x, y, z, seed, fn, .6, false),
      sway: (x, y, z, seed, fn) => floating(x, y, z, seed, fn, 0, true),
      wheel(x, y, z, ix, r, col, speed) {                        // a turning cog facing the floor
        const still = e.wheels++ % 2 > 0;                        // every other one is stopped and baked, to save draw calls
        const group = new THREE.Group(), lit = kit.builder(1);
        for (let q = 0; q < 12; q++) { const a = q / 12 * TAU; lit.box(Math.cos(a) * r, Math.sin(a) * r, 0, r * .3, r * .3, .6, col, 'metal', 0, 0, a); lit.box(Math.cos(a) * r * .74, Math.sin(a) * r * .74, 0, r * .3, r * .42, .5, col, 'metal', 0, 0, a + 1.571); }
        for (let q = 0; q < 4; q++) lit.box(0, 0, 0, r * 1.5, r * .15, .36, col, 'metal', 0, 0, q * .785);
        lit.box(0, 0, .2, r * .4, r * .4, .4, '#e8d8a8', 'metal', 0, 0, .785); lit.mesh(group, kit.MATS.world);
        group.position.set(x, y, z); group.rotation.order = 'YXZ'; group.rotation.y = (ix || 0) * 1.571; root.add(group);
        if (still) {                                             // moved into world space and merged with its neighbours
          group.updateMatrixWorld(true); root.remove(group);
          for (const m of group.children) baked.push(m.geometry.applyMatrix4(m.matrixWorld));
          return;
        }
        animated.push(() => group.rotation.z = T * speed);
      }
    };
    const style = EDGES[S.edge] ?? EDGES.cliff;

    /* ---------- walls, hugging every open cell ---------- */
    const gateTower = (i, j) => layout.gates.some(q => Math.abs(i - q.i) >= 3 && Math.abs(i - q.i) <= 4 && (j === q.j || j === q.j + 1));
    const campSet = new Set(layout.camp.map(([i, j]) => key(i, j)));
    const curb = mix(S.cap, '#ffffff', .18);
    for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
      if (!cells[i][j] || bay.has(key(i, j)) || campSet.has(key(i, j)) || gateTower(i, j)) continue;
      const south = floorish(i, j + 1), north = floorish(i, j - 1), east = floorish(i + 1, j), west = floorish(i - 1, j);
      const diag = [[1, 1], [-1, 1], [1, -1], [-1, -1]].filter(([a, b]) => floorish(i + a, j + b));
      if (!south && !north && !east && !west && !diag.length) continue;
      const x = toWorld(i), z = toWorld(j);
      let role, ix = 0, iz = 0;
      const behind = !south && floorish(i, j + 2), ahead = !north && floorish(i, j - 2);
      if (north && !south) { role = 'south'; iz = -1; }
      else if (east !== west) { role = 'side'; ix = east ? 1 : -1; }
      else if (south && (north || ahead)) { role = 'mid'; iz = 1; }
      else if (south) { role = behind ? 'mid' : 'north'; iz = 1; }
      else if (east) { role = 'side'; ix = 1; }
      else if (diag.some(([, b]) => b < 0) && !diag.some(([, b]) => b > 0)) { role = 'south'; iz = -1; }
      else { role = 'side'; ix = diag[0][0]; }
      const y = ground(x + ix * 1.5, z + iz * 1.5), u = ix ? z : x;
      const cell = { i, j, x, z, y, ix, iz, role, u, n: Math.abs(Math.round(u / 1.5 + 40)) };
      style.rim(e, cell);
      if (ix ? walk(i + ix, j) : walk(i, j + iz)) e.box(cell, 0, .7, .06, 1.52, .2, .2, cell.n % 2 ? curb : shade(curb, .86), 'stone');
    }
    barriers(B, layout, cells, gateTower, campSet, walk);
    // alcove floors: a low dais with a bright lip
    for (const k of bay) {
      const i = Math.floor(k / N), j = k % N, x = toWorld(i), z = toWorld(j), y = ground(x, z);
      B(x, y - .3, z, 1.52, 1.1, 1.52, shade(S.tones[1], (i + j) % 2 ? .9 : 1), S.edge === 'paper' ? 'cloth' : S.edge === 'gold' ? 'brick' : 'stone');
      for (const dx of [-1, 1]) if (walk(i + dx, j)) B(x + dx * .68, y + .2, z, .18, .14, 1.52, S.cap, 'stone');
    }

    /* ---------- bigger shapes behind the side walls ---------- */
    let count = 0;
    for (let j = 4; j <= N - 4; j += 3) for (const dir of [-1, 1]) {
      // walk out from the middle until well past the last open cell in these rows
      let edge = -1;
      for (let i = N - 3; i >= 2; i--) { const a = dir > 0 ? i : N - 1 - i; if ([-2, -1, 0, 1, 2].some(b => floorish(a, j + b))) { edge = a; break; } }
      if (edge < 0 || (dir > 0 ? edge < 30 : edge > 30)) continue;
      const i = edge + dir * 4, x = toWorld(i) + dir * rr(0, 1.5), z = toWorld(j) + rr(-.8, .8);
      if (i < -1 || i > N || (j >= 51 && Math.abs(i - 30) < 13)) continue;
      style.back(e, { i, j, x, z, y: ground(toWorld(edge), z), ix: -dir, iz: 0, role: 'side', u: z, n: count++ });
    }

    /* ---------- the world beyond the grid ---------- */
    for (let k = 0; k < 46; k++) {
      const a = k / 46 * TAU + rr(-.03, .03), d = rr(58, 74), x = Math.sin(a) * d, z = Math.cos(a) * d;
      if ((z < -36 && Math.abs(x) < 44) || (z > 44 && Math.abs(x) < 36)) continue;   // never in front of the sight
      style.far(e, x, z, a, k);
    }

    /* ---------- the sight to the north ---------- */
    // The gameplay camera looks down, so only about a dozen units above the ground show at that distance: the sight is
    // built at full size and then shrunk and settled (SIGHT) until the part you recognise it by sits inside that window.
    const sky = S.sky[1], flat = ground(0, -44), base = flat + .2 - DROP, hx = toWorld(layout.exit[0]);
    const [size, sink] = SIGHT[S.key] ?? [.5, 0];
    const heroLit = clone(kit.MATS.body, { fog: false }), heroLamp = clone(kit.MATS.glow, { fog: false });
    const hero = { lit: kit.builder(1), lamp: kit.builder(1) }, stand = kit.builder(1), sight = new THREE.Group();
    const map = { s: size, x: hx * (1 - size), y: base * (1 - size) - sink, z: HERO_Z * (1 - size) };
    sight.name = 'sight'; sight.scale.setScalar(size); sight.position.set(map.x, map.y, map.z); root.add(sight);
    const hazy = new Map(), tint = c => { let v = hazy.get(c); if (!v) hazy.set(c, v = mix(c, sky, S.dark ? .06 : .1)); return v; };
    inSight = true;
    S.hero(context({ litAt: () => hero.lit, lampAt: () => hero.lamp, lit: heroLit, lamp: heroLamp, tint, parent: sight, map }), hx, base, HERO_Z);
    inSight = false;
    // what it stands on
    if (S.sea) for (let s = 0; s < 3; s++) { const w = 34 + s * 8; stand.box(hx, base - 1.05 - s * 1.7, HERO_Z - 2 + s, w, 2.1, 18 + s * 3, tint(shade(S.tones[s], .9)), 'stone'); }          // a rock in the water
    else if (S.edge !== 'void') for (let s = 0; s < 2; s++) stand.box(hx, flat - .5 - DROP + s * .3, HERO_Z - 2, 66 - s * 9, 1.2, 28 - s * 3, tint(S.tones[s + 1]), 'stone');          // a low terrace; the ground runs on around it
    else for (let s = 0; s < 4; s++) stand.box(hx, base - 1 - s * 2.4, HERO_Z, 44 - s * 11, 2, 20 - s * 4.5, tint(['#d8c8f0', '#b8a0e0', '#8a70c0', '#5a4090'][s]), 'brick', 0, s * .2);
    if (S.edge !== 'void') for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {      // mirrored steps framing it, taller outward
      const x = hx + s * (24 + k * 6.5), h = 2 + DROP + k * 1.7, z = HERO_Z + 4 - k * 1.5;
      stand.box(x, base + h / 2 - 3, z, 6, h + 3, 7, tint(S.tones[k % 3]), 'stone'); stand.box(x, base + h - 2.6, z, 7, .8, 8, tint(S.cap), e.capKind);
      stand.box(x, base + h - 1.4, z, 2.4, 1.8, 2.4, tint(S.tones[(k + 1) % 3]), 'stone', 0, .785);
    }
    hero.lit.mesh(sight, heroLit); hero.lamp.mesh(sight, heroLamp); stand.mesh(root, heroLit);
    loom = { g: sight, s: size, ax: hx, ay: base - sink, az: HERO_Z, at: sight.position.clone(), top: null, sink, k: 1, lift: 0 };

    /* ---------- motifs in their alcoves ---------- */
    const motifK = context({ litAt: z => at(z).lit, lampAt: z => at(z).glow, lit: kit.MATS.world, lamp: kit.MATS.worldGlow });
    for (const a of layout.alcoves) {
      const x = toWorld(a.i) + a.side * 2.2, z = toWorld(a.j);
      S.motif(motifK, x, ground(x, z) + .25, z, a.side, a.index);
    }

    gatehouses(e, style, layout);
    sideClearings(e, layout);
    plaza(e, layout);
    stewCart(e, layout);
    if (S.sea) sea(rr);
    heavens(rr);

    for (const c of chunks) { c.lit.mesh(root, kit.MATS.world); c.glow.mesh(root, kit.MATS.worldGlow); }
    if (baked.length) root.add(new THREE.Mesh(merge(baked), kit.MATS.world));
    far.mesh(root, clone(kit.MATS.body)); farGlow.mesh(root, kit.MATS.glow);          // its own material: too far off to cast shadows
    scene.fog.near = S.dark ? 44 : 62; scene.fog.far = S.dark ? 165 : 215;
    ambient();
  }

  /* ---------- the sight looms: far off it stands taller than every wall and gatehouse, and settles back as you close in ---------- */
  function loomOver(me) {
    const q = loom, wide = typeof innerWidth === 'number' ? innerWidth / Math.max(1, innerHeight) : 2;
    q.top ??= new THREE.Box3().setFromObject(q.g).max.y;              // measured once its moving parts have taken their places
    const far = smooth(((me?.z ?? 40) + 20) / 46);                    // 1 by the start, 0 in the last arena
    const aim = wide < 1 ? 23 : clamp(22.5 + (wide - 1.44) * 5, 22.5, 25.5);          // how high its crown should reach: just under the header
    const big = clamp((aim - q.ay) / Math.max(1, q.top - q.ay), 1, 1.65), rise = clamp(aim - q.ay - (q.top - q.ay) * big, 0, q.sink + 4);
    q.k = 1 + (big - 1) * far; q.lift = rise * far;
    q.g.scale.setScalar(q.s * q.k);
    q.g.position.set(q.ax + (q.at.x - q.ax) * q.k, q.ay + (q.at.y - q.ay) * q.k + q.lift, q.az + (q.at.z - q.az) * q.k);
  }

  /* ---------- barriers: wherever a goblin is stopped, something stands there to stop it ---------- */
  // a solid wall (the gate set into it) between one area and the next, a railing everywhere else
  function barriers(B, layout, cells, gateTower, campSet, walk) {
    const N = layout.N, key = (i, j) => i * N + j, fenced = new Set();
    const gateCells = new Set(layout.gates.flatMap(q => q.cells.map(([i, j]) => key(i, j))));
    const between = j => layout.gates.some(q => Math.abs(j - q.j - .5) <= 2.5);
    for (let i = 1; i < N - 1; i++) for (let j = 1; j < N - 1; j++) {
      if (!cells[i][j] || gateCells.has(key(i, j)) || campSet.has(key(i, j)) || gateTower(i, j)) continue;
      if ([-1, 0, 1].some(a => [-1, 0, 1].some(b => walk(i + a, j + b)))) fenced.add(key(i, j));
    }
    const wall = S.tones[0], post = shade(S.tones[0], .72), rail = shade(S.cap, .9);
    for (const k of fenced) {
      const i = Math.floor(k / N), j = k % N, x = toWorld(i), z = toWorld(j), y = ground(x, z), big = between(j), tall = big ? 1.9 : 1.05;
      B(x, y + tall / 2 - .2, z, big ? .55 : .3, tall + .4, big ? .55 : .3, post, 'stone');
      B(x, y + tall + .08, z, big ? .72 : .44, .18, big ? .72 : .44, S.cap, 'stone');
      for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        if (!fenced.has(key(i + a, j + b)) || (a && b && (fenced.has(key(i + a, j)) || fenced.has(key(i, j + b))))) continue;
        const len = 1.5 * Math.hypot(a, b), turn = Math.atan2(-b, a), mx = x + a * .75, mz = z + b * .75, my = ground(mx, mz);
        if (big || between(j + b)) {
          B(mx, my + .6, mz, len, 1.6, .3, wall, 'brick', turn);
          B(mx, my + 1.5, mz, len, .2, .44, S.cap, 'stone', turn);
        } else for (const h of [.45, .88]) B(mx, my + h, mz, len, .15, .13, rail, 'wood', turn);
      }
    }
  }

  /* ---------- gatehouses and the barrier in each pass ---------- */
  // the drawing tools shrunk about one point, so a crowning piece stays squat
  function small(e, ox, oy, oz, k) {
    const P = (x, y, z) => [ox + (x - ox) * k, oy + (y - oy) * k, oz + (z - oz) * k];
    return { ...e,
      B: (x, y, z, w, h, d, ...rest) => e.B(...P(x, y, z), w * k, h * k, d * k, ...rest),
      G: (x, y, z, w, h, d, ...rest) => e.G(...P(x, y, z), w * k, h * k, d * k, ...rest),
      fire: (x, y, z, colors, big = 1) => e.fire(...P(x, y, z), colors, big * k),
      wheel: (x, y, z, ix, r, col, speed) => e.wheel(...P(x, y, z), ix, r * k, col, speed),
      bob: (x, y, z, seed, fn) => e.bob(...P(x, y, z), seed, (b, l) => { const tiny = to => ({ box: (dx, dy, dz, w, h, d, ...rest) => to.box(dx * k, dy * k, dz * k, w * k, h * k, d * k, ...rest) }); fn(tiny(b), tiny(l)); })
    };
  }
  function gatehouses(e, style, layout) {
    const { B, G } = e;
    layout.gates.forEach((gate, k) => {
      const gy = ground(gate.x, gate.z), low = ground(gate.x, gate.z + 4) - .2;
      const stone = S.edge === 'candy' ? '#f0d0b0' : S.tones[0], trim = S.edge === 'rampart' && S.key === 'kites' ? '#c8a85a' : S.cap;
      const kind = { gears: 'metal', forest: 'bark', ice: 'crack', shelves: 'wood', blocks: 'wood', ribs: 'scale', hex: 'scale', paper: 'cloth', bamboo: 'wood', candy: 'cloth', crystal: 'crack', coral: 'stone' }[S.edge] ?? 'brick';
      for (const s of [-1, 1]) {                    // kept low and slim: the sight stands right behind them
        const x = gate.x + s * 5.25;
        B(x, low + .3, gate.z, 2.9, 1.8, 3.3, shade(stone, .8), kind);
        B(x, low + 2.3, gate.z, 2.3, 3.2, 2.6, stone, kind);
        B(x, low + 1.45, gate.z, 2.5, .3, 2.8, trim, 'stone'); B(x, low + 4.05, gate.z, 2.7, .4, 3, trim, 'stone');
        G(x, low + 2.3, gate.z + 1.35, .5, .9, .08, e.A[0]); B(x, low + 2.95, gate.z + 1.35, .85, .22, .2, shade(stone, .7), 'stone'); B(x, low + 3.5, gate.z + 1.35, .7, .7, .12, trim, 'metal', 0, 0, .785);
        G(x - s * 1.3, gy + 2.5, gate.z + 1.55, .34, .5, .34, e.A[1] ?? '#ffd27a'); B(x - s * 1.3, gy + 2.1, gate.z + 1.5, .5, .3, .45, '#4a4456', 'metal'); fire(x - s * 1.3, gy + 2.8, gate.z + 1.55, [e.A[0], e.A[1] ?? '#ffffff'], .8);
        style.top(small(e, x, low + 4.25, gate.z, .62), x, low + 4.25, gate.z, s);
      }
      // no lintel: only a sagging string of lanterns, so the sight to the north stays in view
      // it hangs at camera height, so it dissolves completely (the scenery material would leave streaks of dots)
      const cord = kit.builder(1), lanterns = kit.builder(1), string = new THREE.Group();
      for (let q = -6; q <= 6; q++) { const x = gate.x + q * .65, y = low + 3.45 + q * q * .022; cord.box(x, y + .22, gate.z, .68, .07, .07, '#2a2430', 'wood', 0, 0, q * .045); if (q % 2 === 0) lanterns.box(x, y, gate.z, .22, .3, .22, e.A[Math.abs(q / 2) % e.A.length], 'plain'); }
      cord.mesh(string, kit.MATS.prop); lanterns.mesh(string, kit.MATS.propGlow); root.add(string);

      // the barrier itself
      const bars = new THREE.Group(), lit = kit.builder(1), lamp = kit.builder(1), lock = kit.builder(1), tall = .55;          // low enough to see the sight over, still far too high to hop
      barrier(style.bars, lit, lamp, e); padlock(lock);
      lit.mesh(bars, kit.MATS.world); lamp.mesh(bars, kit.MATS.worldGlow); bars.scale.y = tall;
      const badge = lock.mesh(bars, kit.MATS.glow); badge.position.set(0, 1.9 / tall, .75); badge.scale.y = 1 / tall;
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 4.8), additive('#ff3b5c', .14)); veil.position.set(0, 2.4, .5); bars.add(veil);
      bars.position.set(gate.x, gy - .1, gate.z); root.add(bars);
      // a gem on each tower: red while shut, green once open. It hangs about camera height, so it must dissolve like the tower
      const stoneMat = kit.seeThrough(new THREE.MeshBasicMaterial({ color: '#ff3b5c' }), 1.02, .6), gem = new THREE.OctahedronGeometry(.42);
      const seals = [-1, 1].map(s => { const m = new THREE.Mesh(gem, stoneMat); m.position.set(gate.x + s * 5.25, low + 3.5, gate.z + 1.65); root.add(m); return m; });
      gates[k] = { bars, veil, seals, open: false, k: 0, x: gate.x, y: gy, z: gate.z };
    });
  }
  function padlock(l) {
    for (let q = 0; q < 8; q++) { const a = q / 8 * TAU; l.box(Math.sin(a) * 1.2, Math.cos(a) * 1.2, 0, .26, .26, .08, '#ff5a6e', 'plain', 0, 0, -a); }
    l.box(0, -.15, 0, .8, .66, .1, '#ffd23d'); l.box(-.25, .34, 0, .14, .5, .08, '#ffd23d'); l.box(.25, .34, 0, .14, .5, .08, '#ffd23d'); l.box(0, .56, 0, .64, .14, .08, '#ffd23d'); l.box(0, -.2, .08, .16, .3, .04, '#4a2a10');
  }
  function barrier(kind, b, l, e) {
    const post = (x, h, w, c, pat) => b.box(x, h / 2, 0, w, h, w, c, pat);
    if (kind === 'thorns') { for (let q = -5; q <= 5; q++) { const x = q * .72; b.box(x, 2.1, (q % 2) * .2, .42, 4.6, .42, '#3a2a1c', 'bark', 0, 0, Math.sin(q * 2.3) * .28); for (let s = 0; s < 5; s++) b.box(x + Math.sin(q + s * 2) * .35, .5 + s * .9, .25, .7, .14, .14, '#5a7a3a', 'leaf', 0, 0, (s % 2 ? 1 : -1) * .6); } for (let s = 0; s < 3; s++) b.box(0, .9 + s * 1.5, .05, 7.6, .34, .34, '#2a3a1c', 'leaf', 0, 0, (s - 1) * .09); }
    else if (kind === 'teeth') { for (let q = -4; q <= 4; q++) { const x = q * .86, h = 2.6 + (q % 2 ? .7 : 0); for (let s = 0; s < 3; s++) { b.box(x, s * h / 3 + h / 6 - .1, 0, .8 - s * .2, h / 3 + .05, .7 - s * .16, '#e8dcc0', 'bone'); b.box(x + .4, 4.9 - s * h / 3.6 - h / 7.2, .1, .72 - s * .2, h / 3.6 + .05, .6 - s * .15, '#f4ecd8', 'bone'); } } b.box(0, 5, 0, 7.6, .7, 1, '#a84460', 'scale'); }
    else if (kind === 'book') { b.box(0, 2.3, -.2, 7.4, 4.6, .6, '#7a2c3a', 'cloth'); for (const s of [-1, 1]) { b.box(s * 1.85, 2.3, .14, 3.3, 4, .12, '#8a3444', 'cloth'); b.box(s * 3.45, 4.35, .2, .5, .5, .14, '#c8a85a', 'metal'); b.box(s * 3.45, .25, .2, .5, .5, .14, '#c8a85a', 'metal'); } b.box(0, 2.3, .2, .34, 4.6, .24, '#c8a85a', 'metal'); }
    else if (kind === 'blocks') { for (let y = 0; y < 3; y++) for (let q = -2; q <= 2; q++) { b.box(q * 1.5 + (y % 2) * .2, .75 + y * 1.5, 0, 1.42, 1.42, 1.1, S.tones[(q + y + 6) % 3], 'wood'); if ((q + y) % 2) b.box(q * 1.5 + (y % 2) * .2, .75 + y * 1.5, .58, .8, .8, .06, '#fff6e0', 'rune'); } }
    else if (kind === 'lattice') { for (let q = -5; q <= 5; q++) { l.box(q * .72, 2.3, -.1, .16, 6, .16, e.A[(q + 5) % e.A.length], 'plain', 0, 0, .55); l.box(q * .72, 2.3, .06, .16, 6, .16, e.A[(q + 6) % e.A.length], 'plain', 0, 0, -.55); } b.box(0, .2, 0, 7.6, .4, .8, S.tones[0], 'crack'); b.box(0, 4.7, 0, 7.6, .4, .8, S.tones[0], 'crack'); }
    else if (kind === 'candy') { for (let q = -5; q <= 5; q++) for (let s = 0; s < 8; s++) b.box(q * .7, .3 + s * .6, 0, .34, .62, .34, (s + q + 8) % 2 ? '#ffffff' : '#e8304a', 'plain'); for (const y of [1.4, 3.4]) b.box(0, y, .1, 7.6, .4, .3, '#7ad8e8', 'scale'); }
    else if (kind === 'cog') { b.box(0, 2.35, -.2, 7.5, 4.7, .3, S.tones[2], 'metal'); for (const [x, y, r] of [[-2.3, 3, 1.3], [2.3, 1.7, 1.4], [0, 2.4, 1.9]]) for (let q = 0; q < 10; q++) { const a = q / 10 * TAU; b.box(x + Math.cos(a) * r, y + Math.sin(a) * r, .05, r * .34, r * .34, .24, '#c8a060', 'metal', 0, 0, a); b.box(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, .02, r * .75, r * .2, .18, '#a8844a', 'metal', 0, 0, a); } }
    else if (kind === 'bamboo') { for (let q = -7; q <= 7; q++) { post(q * .5, 4.4 + (q % 2 ? .4 : 0), .36, S.tones[(q + 9) % 3], 'wood'); b.box(q * .5, 4.55 + (q % 2 ? .4 : 0), 0, .24, .3, .24, '#d8e8a8', 'wood', 0, 0, .785); } for (const y of [1.1, 3.4]) b.box(0, y, .24, 7.6, .28, .2, '#c8a878', 'cloth'); }
    else if (kind === 'screen') { for (let q = -3; q <= 2; q++) { const x = q * 1.25 + .62; b.box(x, 2.3, 0, 1.36, 4.6, .14, q % 2 ? '#f4ecd8' : '#e8c8a8', 'cloth', 0, q % 2 ? .4 : -.4); b.box(x, 4.65, 0, 1.36, .18, .24, '#8a3a2a', 'wood', 0, q % 2 ? .4 : -.4); b.box(x, .09, 0, 1.36, .18, .24, '#8a3a2a', 'wood', 0, q % 2 ? .4 : -.4); } }
    else if (kind === 'wax') { b.box(0, 2.3, -.15, 7.5, 4.6, .4, '#a87010', 'scale'); for (let y = 0; y < 4; y++) for (let q = -3; q <= 2; q++) { const x = q * 1.25 + (y % 2 ? .95 : .35); for (let s = 0; s < 3; s++) b.box(x, .65 + y * 1.1, .12, 1.3, .75, .2, (q + y) % 2 ? '#e0a82a' : '#c88a1a', 'scale', 0, 0, s * 1.047); } }
    else if (kind === 'icewall') { for (let q = -4; q <= 4; q++) { const h = 3.8 + Math.abs(Math.sin(q * 2.1)) * 1.4; b.box(q * .85, h / 2, (q % 2) * .18, .95, h, .8, S.tones[(q + 6) % 3], 'crack', 0, 0, Math.sin(q * 1.7) * .08); b.box(q * .85, h + .1, (q % 2) * .18, .55, .55, .55, '#f4fcff', 'snow', 0, 0, .785); } }
    else if (kind === 'veil') { for (let q = -5; q <= 5; q++) l.box(q * .7, 2.3 + Math.sin(q) * .3, 0, .1, 4.4, .1, q % 2 ? '#c8a0ff' : '#ffb0e0'); for (const y of [.15, 4.7]) b.box(0, y, 0, 7.6, .3, .7, '#e8d8ff', 'brick'); }
    else { for (let q = -5; q <= 5; q++) { b.box(q * .68, 2.3, 0, .22, 4.8, .22, '#4a4658', 'metal'); b.box(q * .68, 4.85, 0, .34, .34, .34, '#c8a85a', 'metal', 0, 0, .785); } for (const y of [.8, 2.6, 4.3]) b.box(0, y, 0, 7.5, .22, .3, '#3a3646', 'metal'); }
  }

  /* ---------- side paths: a shaft of light over each hidden clearing ---------- */
  function sideClearings(e, layout) {
    const { B, G } = e;
    layout.nooks.forEach(n => {
      const x = toWorld(n.i), z = toWorld(n.j), y = ground(x, z);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 30, 10, 1, true), additive('#ffe08a', .14)); beam.position.set(x, y + 15, z); root.add(beam);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, 30, 6, 1, true), additive('#ffffff', .24)); core.position.copy(beam.position); root.add(core);
      for (let q = 0; q < 16; q++) { const a = q / 16 * TAU; G(x + Math.sin(a) * 3, y + .035, z + Math.cos(a) * 3, .55, .03, .2, '#ffd86a', a); }
      const mx = toWorld(n.i - n.side * 7), my = ground(mx, z);                 // lamps either side of the path's mouth
      for (const s of [-1, 1]) { B(mx, my + .2, z + s * 2.9, .9, .5, .9, S.tones[1], 'stone'); B(mx, my + 1.5, z + s * 2.9, .45, 2.4, .45, S.tones[0], 'stone'); B(mx, my + 2.8, z + s * 2.9, .8, .22, .8, S.cap, 'stone'); G(mx, my + 3.2, z + s * 2.9, .42, .55, .42, '#ffe08a', .785); fire(mx, my + 3.4, z + s * 2.9, ['#ffe08a', '#ffffff'], .5); }
      beacons[n.k] = { beam, core, x, y, z, gone: false };
    });
  }

  /* ---------- the exit: an open plaza with a dais, and the shard vault beside it ---------- */
  function plaza(e, layout) {
    const { B, G } = e, x = toWorld(layout.exit[0]), z = toWorld(layout.exit[1]), y = ground(x, z);
    const pale = mix(S.cap, '#ffffff', .3), deep = mix(S.tones[2], S.cap, .3);
    const ring = (r, n, w, d, col, lift, glowing) => { for (let q = 0; q < n; q++) { const a = (q + .5) / n * TAU; if (glowing) G(x + Math.sin(a) * r, y + lift, z + Math.cos(a) * r, w, .03, d, col, a); else B(x + Math.sin(a) * r, y + lift, z + Math.cos(a) * r, w, .06, d, q % 2 ? col : shade(col, .84), 'stone', a); } };
    ring(4.5, 28, .98, .5, deep, .02); ring(3.6, 22, .98, .95, pale, .03); ring(2.75, 24, .4, .14, '#7ef9ff', .075, true); ring(2.1, 14, .88, .8, deep, .04);
    B(x, y + .05, z, 2.6, .05, 2.6, pale, 'rune'); B(x, y + .056, z, 2.6, .05, 2.6, pale, 'rune', .785);
    G(x, y + .1, z, 1, .02, 1, '#b8f8ff', .785); G(x, y + .11, z, .6, .02, .6, '#ffffff');
    for (let q = 0; q < 4; q++) { const a = q * 1.571 + .785; G(x + Math.sin(a) * 5.3, y + .06, z + Math.cos(a) * 5.3, .3, .03, 1.1, '#ffd86a', a); }
    for (const s of [-1, 1]) { const px = x + s * 6, pz = z - 4; B(px, y + .2, pz, .9, .42, .9, deep, 'stone'); B(px, y + .5, pz, .6, .22, .6, pale, 'stone'); G(px, y + .8, pz, .34, .4, .34, '#7ef9ff', .785); }
    // the vault: a round lid in the floor with three sockets for the hidden shards
    const vx = x + (x > 0 ? -8.5 : 8.5), vz = z + 2;
    const lid = new THREE.Group(), d = kit.builder(1), dg = kit.builder(1);
    for (let q = 0; q < 10; q++) { const a = q / 10 * TAU; d.box(Math.sin(a) * 1.15, .07, Math.cos(a) * 1.15, .75, .12, .4, '#8a849a', 'brick', 0, a); }
    d.box(0, .09, 0, 1.7, .14, 1.7, '#c8a85a', 'metal', 0, .785); d.box(0, .16, 0, 1.15, .1, 1.15, '#5a3a2a', 'wood'); dg.box(0, .23, 0, .32, .04, .32, '#8affea', 'plain', 0, .785);
    d.mesh(lid, kit.MATS.world); dg.mesh(lid, kit.MATS.worldGlow); lid.position.set(vx, y, vz); root.add(lid);
    for (let q = 0; q < 3; q++) {
      const a = (q - 1) * 1.15 + 3.142, px = vx + Math.sin(a) * 1.9, pz = vz + Math.cos(a) * 1.9;
      B(px, y + .25, pz, .42, .5, .42, '#6a6478', 'brick');
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.24), new THREE.MeshBasicMaterial({ color: '#3a3050' })); gem.position.set(px, y + .76, pz); root.add(gem); sockets[q] = gem;
    }
    vaultLid = lid; vaultAt = { x: vx, y, z: vz };
    // an optional beacon to stand over a plain portal (see lightExit)
    const light = new THREE.Group(); light.visible = false; light.position.set(x, y, z); root.add(light);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 60, 16, 1, true), additive('#7ef9ff', .17)); shaft.position.y = 33; light.add(shaft);          // starts overhead, so the portal stays crisp
    const core = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, 60, 8, 1, true), additive('#ffffff', .3)); core.position.y = 33; light.add(core);
    const halos = [0, 1, 2].map(k => { const m = new THREE.Mesh(new THREE.TorusGeometry(2.4 - k * .4, .13, 5, 24), additive(['#7ef9ff', '#b06bff', '#ffd23d'][k], .85)); m.rotation.x = 1.571; m.position.y = 4.6 + k * 1.5; light.add(m); return m; });
    const arrow = new THREE.Group(), ab = kit.builder(1); ab.box(0, .5, 0, .5, 1.1, .3, '#ffd23d'); for (const s of [-1, 1]) ab.box(s * .36, -.14, 0, .36, 1.1, .3, '#ffd23d', 'plain', 0, 0, -s * .72); ab.mesh(arrow, kit.MATS.glow); arrow.position.y = 4; light.add(arrow);
    exitLight = { g: light, halos, arrow, x, y, z, on: false, led: false, t: 0 };
  }

  /* ---------- the stew cart: the goblins' quest, parked by the start ---------- */
  function stewCart(e, layout) {
    const { B, G } = e, [ci, cj] = layout.camp[0], x = toWorld(ci + 1), z = toWorld(cj) + .75, y = ground(x, z);
    for (const s of [-1, 1]) for (const px of [-1.4, 1.4]) { B(x + px, y + .55, z + s * 1.15, 1, 1, .22, '#4a3426', 'wood'); B(x + px, y + .55, z + s * 1.15, 1, 1, .2, '#4a3426', 'wood', 0, 0, .785); B(x + px, y + .55, z + s * 1.29, .24, .24, .08, '#c8a85a', 'metal'); }
    B(x, y + .72, z, 3.9, .3, 2.2, '#8a5a2b', 'wood'); B(x + 2.45, y + .62, z, 1.3, .14, .16, '#6a4228', 'wood', 0, 0, -.18);
    // the pot
    B(x - .5, y + 1.55, z, 1.9, 1.35, 1.9, '#2c2a36', 'metal'); B(x - .5, y + 1.55, z, 1.6, 1.33, 1.6, '#2c2a36', 'metal', .785); B(x - .5, y + 2.28, z, 2.15, .2, 2.15, '#4a4658', 'metal'); G(x - .5, y + 2.36, z, 1.6, .08, 1.6, '#8aff6a');
    G(x - .8, y + 2.46, z + .2, .34, .2, .34, '#c8ffa8', .5); G(x - .1, y + 2.44, z - .3, .24, .16, .24, '#c8ffa8'); B(x - .05, y + 2.95, z + .1, .16, 1.5, .16, '#a8743c', 'wood', 0, 0, -.45); B(x - .2, y + 2.6, z + .7, .2, .6, .2, '#e8dcc0', 'bone', .4, 0, .5);
    emitter(x - .5, y + 2.6, z, 4, 1.8, () => emit(x - .5 + rand(-.5, .5), y + 2.5, z + rand(-.5, .5), one(['#c8ffa8', '#e8ffe0']), { n: 1, speed: .12, up: .9, g: -.3, life: 1.6, size: .12 }));
    // a patched awning, the goblin banner, sacks and a lantern
    for (const px of [-1.85, 1.75]) B(x + px, y + 2.2, z - .95, .16, 2.8, .16, '#6a4228', 'wood');
    for (let q = 0; q < 6; q++) B(x - 1.6 + q * .65, y + 3.62, z - .78, .66, .14, 1.05, q % 2 ? '#e8d8b8' : '#c8483a', 'cloth', 0, .22);
    B(x + 1.3, y + 1.35, z - .1, 1, 1, .9, '#c8b080', 'cloth', .3); B(x + 1.25, y + 1.98, z - .1, .5, .34, .46, '#c8b080', 'cloth', .3); B(x + 1.5, y + 1.15, z + .65, .6, .55, .6, '#d8703a', 'scale', .5);
    B(x + 2.1, y + 2.1, z - .9, .12, 2.6, .12, '#4a3426', 'wood'); B(x + 2.55, y + 3, z - .9, .95, .95, .08, '#2f7a3a', 'cloth');
    for (const s of [-1, 1]) { B(x + 2.55 + s * .42, y + 3.12, z - .85, .34, .14, .06, '#6ad85a', 'plain', 0, 0, s * .45); G(x + 2.55 + s * .16, y + 3.04, z - .84, .13, .1, .04, '#ffe86a'); }
    B(x + 2.55, y + 2.92, z - .85, .46, .42, .06, '#6ad85a'); B(x + 2.55, y + 2.78, z - .81, .26, .07, .03, '#1a2a14');
    G(x - 1.85, y + 3.25, z - .7, .3, .36, .3, '#ffd27a'); fire(x - .5, y + .15, z + 1.45, ['#ff8a2a', '#ffd23d'], .8);
    B(x - 1.7, y + .14, z + 1.55, .9, .26, .5, '#a85050', 'cloth', .4);
    camp = { x, y, z };
  }

  /* ---------- open water ---------- */
  function sea(rr) {
    const base = SEA[S.key] ?? '#2a6a9a';
    const water = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshBasicMaterial({ color: base })); water.rotation.x = -Math.PI / 2; water.position.y = -1.22; root.add(water);
    for (let g = 0; g < 3; g++) {
      const waves = kit.builder(.4), group = new THREE.Group();
      for (let k = 0; k < 150; k++) { const x = rr(-95, 95), z = rr(-120, 80); waves.box(x, -1.2, z, rr(1.2, 4.2), .06, .22, mix(base, '#bfe8ff', g === 0 ? .55 : .3), 'plain'); }
      waves.mesh(group, kit.MATS.glow); root.add(group);
      animated.push(() => { group.position.x = Math.sin(T * .35 + g * 2.1) * 2.2; group.position.y = Math.sin(T * 1.1 + g * 2.1) * .05; });
    }
  }

  /* ---------- sky, sun or moon, ranges and clouds ---------- */
  function heavens(rr) {
    const dome = new THREE.SphereGeometry(250, 24, 18), col = [], top = new THREE.Color(S.sky[0]), low = new THREE.Color(S.sky[1]), p = dome.attributes.position, c = new THREE.Color();
    for (let k = 0; k < p.count; k++) { c.copy(low).lerp(top, smooth((p.getY(k) - 8) / 100)); col.push(c.r, c.g, c.b); }
    dome.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    root.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
    const night = S.stars || S.dark;
    if (S.key !== 'moon' && S.key !== 'shrine') {
      const sun = night ? '#e8ecff' : '#fff0c0';
      for (const [rad, op] of night ? [[6, .9], [10, .2], [17, .08]] : [[9, .9], [15, .24], [28, .1]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(rad, 24), additive(sun, op)); m.material.fog = false; m.position.set(-105, night ? 46 : 36, -185); m.lookAt(0, 8, 0); root.add(m); }
    }
    const hills = kit.builder(.08), flat = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...o });
    if (S.edge !== 'void' && !S.sea) for (let k = 0; k < 48; k++) {
      const a = k / 48 * TAU + rr(-.05, .05), ring = k % 2, d = ring ? 178 : 146, x = Math.sin(a) * d, z = Math.cos(a) * d, north = Math.cos(a) < -.6 ? .55 : 1;
      const h = rr(12, 28) * (ring ? 1.4 : 1) * north, colr = mix(mix(S.tones[ring], S.sky[1], ring ? .72 : .55), S.sky[0], .06);
      for (let s = 0; s < 4; s++) { const w = (44 - s * 10) * (ring ? 1.2 : 1); hills.box(x, s * h / 4 + h / 8 - 5, z, w, h / 4 + .2, w * .6, colr, 'plain', 0, a); }
      if (S.snow || S.key === 'titanwalk') hills.box(x, h - 4.6, z, 14.4, 2, 8.6, mix('#f4f8ff', S.sky[1], .25), 'plain', 0, a);
    }
    hills.mesh(root, flat());
    if (!night && S.edge !== 'gears') {
      const clouds = new THREE.Group(), cb = kit.builder(.1), tone = mix('#ffffff', S.sky[1], .25);
      for (let k = 0; k < 14; k++) { const a = rr(0, TAU), d = rr(110, 190), y = rr(30, 62), x = Math.sin(a) * d, z = Math.cos(a) * d; for (let q = 0; q < 4; q++) cb.box(x + q * 6 - 9 + rr(-2, 2), y + rr(-1, 2), z + rr(-3, 3), rr(8, 15), rr(2, 4), rr(5, 9), tone); }
      cb.mesh(clouds, flat({ transparent: true, opacity: .55, depthWrite: false })); root.add(clouds); animated.push(dt => clouds.rotation.y += dt * .004);
    }
    if (night) {
      const stars = kit.builder(.1);
      for (let k = 0; k < 380; k++) { const a = rr(0, TAU), up = rr(.04, 1.4), d = 225; stars.box(Math.sin(a) * Math.cos(up) * d, Math.sin(up) * d, Math.cos(a) * Math.cos(up) * d, .75, .75, .75, k % 5 ? '#ffffff' : '#ffd8a8'); }
      stars.mesh(root, flat());
    }
  }

  /* ---------- what drifts through the air ---------- */
  function ambient() {
    const k = S.key, snow = S.snow;
    const mode = snow ? 'snow' : ['birthday', 'toybox', 'wedding', 'shrine', 'kites', 'origami', 'library', 'carnival'].includes(k) ? 'fall' : ['volcano', 'anvil', 'jelly', 'leviathan', 'eyes', 'seed', 'hive', 'hoard', 'charge'].includes(k) ? 'rise' : 'drift';
    const rate = mode === 'snow' ? 44 : mode === 'fall' ? 14 : 12;
    let due = 0;
    animated.push((dt, me) => {
      if (!me) return;
      due += dt * rate;
      for (; due >= 1; due--) {
        const x = me.x + rand(-16, 16), z = me.z + rand(-22, 4), y = (me.y ?? 0);
        if (mode === 'snow') emit(x, y + rand(3, 9), z, '#ffffff', { n: 1, speed: .9, up: -1.3, g: 0, life: 4.5, size: .09 });
        else if (mode === 'fall') emit(x, y + rand(3, 8), z, one(S.air), { n: 1, speed: .7, up: -.8, g: 0, life: 5, size: .11 });
        else if (mode === 'rise') emit(x, y + rand(0, 2), z, one(S.air), { n: 1, speed: .35, up: 1, g: -.1, life: 4, size: .09 });
        else emit(x, y + rand(.6, 6), z, one(S.air), { n: 1, speed: .5, up: .15, g: 0, life: 3.5, size: .08 });
      }
    });
  }

  /* ---------- things that happen as you progress ---------- */
  function chevrons(fromX, fromZ, toX, toZ, color) {          // arrows on the floor pointing the way on
    const len = Math.hypot(toX - fromX, toZ - fromZ), n = Math.max(2, Math.floor(len / 3.4)), a = Math.atan2(toX - fromX, toZ - fromZ);
    for (let q = 0; q < n; q++) {
      const u = (q + .5) / n, x = fromX + (toX - fromX) * u, z = fromZ + (toZ - fromZ) * u, group = new THREE.Group(), b = kit.builder(1);
      for (const s of [-1, 1]) b.box(s * .46, 0, 0, .3, .05, 1.35, color, 'plain', 0, -s * .75);
      b.mesh(group, kit.MATS.glow); group.position.set(x, ground(x, z) + .07, z); group.rotation.y = a; root.add(group);
      animated.push(() => { const p = Math.max(0, Math.sin(T * 5 - q * 1.1)); group.scale.setScalar(.75 + p * .5); });
    }
  }
  function openGate(k, instant) {
    if (k >= (L?.gates.length ?? 0)) return lightExit(instant);
    const v = gates[k];
    if (!v || v.open) return false;
    v.open = true; v.k = instant ? 1 : 0;
    v.seals[0].material.color.set('#6aff8a');
    if (instant) { v.bars.visible = false; return true; }
    fx.shock(v.x, v.y + 2.5, v.z, '#ffe08a', 5, .5); fx.sparks(v.x, v.y + 2.5, v.z, ['#ff8a96', '#ffe08a', '#ffffff'], 80, 10, 8, .9); fx.pillar(v.x, v.y, v.z, '#ffe08a', 2.4, 16, 1.2);
    const a = L.areas[k];
    chevrons(toWorld(a.middle[0]), toWorld(a.middle[1]), v.x, v.z + 2.6, '#8affb0');
    return true;
  }
  // call when the way out opens: floor chevrons lead to it. The themed exits bring their own beacon; pass sky = true
  // for a plain portal to add a sky-high beam, halos and a bobbing arrow as well.
  function lightExit(instant, sky) {
    if (!exitLight) return false;
    const x = exitLight;
    if (sky && !x.g.visible) { x.on = true; x.g.visible = true; x.t = instant ? 1 : 0; }
    if (x.led) return !!sky;
    x.led = true;
    const a = L.areas[2];
    chevrons(toWorld(a.middle[0]), toWorld(a.middle[1]) + 3, x.x, x.z + 5, '#7ef9ff');
    if (!instant) { fx.shock(x.x, x.y + 1, x.z, '#bff8ff', 7, .7); fx.sparks(x.x, x.y + 1, x.z, ['#7ef9ff', '#ffffff', '#ffd23d'], 60, 9, 8, .9); }
    return true;
  }
  const claim = k => { if (beacons[k]) beacons[k].gone = true; };
  const shards = n => sockets.forEach((s, q) => s.material.color.set(q < n ? '#8affea' : '#3a3050'));
  const vault = () => vaultAt;
  const vaultOpen = () => {
    if (!vaultLid || vaultLid.userData.open) return;
    vaultLid.userData.open = .001;
    fx.pillar(vaultAt.x, vaultAt.y, vaultAt.z, '#8affea', 1.8, 18, 1.6); fx.sparks(vaultAt.x, vaultAt.y + 1.5, vaultAt.z, ['#8affea', '#ffd23d'], 90, 9, 9, 1);
  };

  function update(dt, me, solidAt) {
    if (!root) return;
    T += dt;
    if (loom) loomOver(me);
    for (const f of animated) f(dt, me);
    // particles: only what is near enough to see, and never more than the budget
    const near = [];
    let load = 0;
    for (const q of emitters) { const dz = q.z - (me?.z ?? 0); if (dz > 12 || dz < -125 || Math.abs(q.x - (me?.x ?? 0)) > 48) continue; near.push(q); load += q.rate * q.life; }
    const thin = Math.min(1, 300 / (load || 1));
    for (const q of near) if (Math.random() < dt * q.rate * thin) { zooming = q.sight; q.fn(); zooming = false; }
    for (const v of gates) {
      if (!v) continue;
      for (const m of v.seals) m.rotation.y = T * 1.6;
      if (!v.open) { v.veil.material.opacity = .11 + Math.sin(T * 3) * .04; continue; }
      if (!v.bars.visible) continue;
      v.k = Math.min(1, v.k + dt * .55);
      v.bars.position.y = v.y - .1 - smooth(v.k) * 6; v.veil.material.opacity = .14 * (1 - v.k);
      if (v.k < 1 && Math.random() < dt * 40) emit(v.x + rand(-3.5, 3.5), v.y + .1, v.z + rand(-.4, .4), one(['#c8b8a0', '#8a7a6a']), { n: 1, speed: 1.6, up: 1.5, life: .8, size: .26 });
      if (v.k >= 1) v.bars.visible = false;
    }
    for (const b of beacons) {
      if (!b) continue;
      b.beam.visible = b.core.visible = !b.gone;
      if (b.gone) continue;
      b.beam.scale.x = b.beam.scale.z = 1 + Math.sin(T * 2.4 + b.x) * .18;
      if (Math.random() < dt * 8) emit(b.x + rand(-1, 1), b.y + rand(.2, 5), b.z + rand(-1, 1), one(['#ffe08a', '#ffffff']), { n: 1, speed: .2, up: 1, g: -.4, life: 1.2, size: .12 });
    }
    if (exitLight?.on) {
      const x = exitLight; x.t = Math.min(1, x.t + dt * .8);
      x.g.scale.set(1, smooth(x.t), 1);
      x.halos.forEach((h, k) => { h.rotation.z = T * (k % 2 ? -1.4 : 1); h.position.y = 4.6 + k * 1.5 + Math.sin(T * 2 + k) * .3; h.rotation.x = 1.571 + Math.sin(T * 1.3 + k) * .25; });
      x.arrow.position.y = 3.9 + Math.abs(Math.sin(T * 3)) * .9; x.arrow.rotation.y = T * 2;
      if (Math.random() < dt * 24) { const a = rand(0, TAU); emit(x.x + Math.sin(a) * 3, x.y + .1, x.z + Math.cos(a) * 3, one(['#7ef9ff', '#b06bff', '#ffffff']), { n: 1, speed: .2, up: 3, g: -1, life: 1.2, size: .14 }); }
    }
    if (vaultLid?.userData.open) { const u = vaultLid.userData; u.open = Math.min(1, u.open + dt * .6); vaultLid.position.y = vaultAt.y - u.open * .06; vaultLid.rotation.y = smooth(u.open) * 3.14; vaultLid.scale.setScalar(1 - smooth(u.open) * .45); }
  }

  function clear() {
    animated.length = emitters.length = gates.length = beacons.length = sockets.length = 0;
    vaultLid = vaultAt = exitLight = loom = null;
    if (!root) return;
    scene.remove(root);
    root.traverse(o => { o.geometry?.dispose(); if (o.material && !shared.has(o.material)) o.material.dispose(); });
    root = null;
  }

  // where this floor's sight stands (the recognisable part of it fits between y and y + height), for a camera that wants to look up at it
  const sight = () => L && { x: toWorld(L.exit[0]), y: L.terrain(0, -44) + .2 - DROP, z: HERO_Z, height: 16 };
  return { REALMS, plan, build, update, clear, openGate, lightExit, claim, shards, vault, vaultOpen, camp: () => camp, sight, STEP };
}
