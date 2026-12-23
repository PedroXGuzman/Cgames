// Elevation maps: the six sky chapters and the first two river chapters. Pure data and functions: no imports.
// Art is scenery only and always stays off the walking space; wayfire mint marks the way and nothing else.
const PI = Math.PI, TAU = PI * 2;
const WAY = '#9affd8';

/* ---------- pieces ---------- */
const deck = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const disc = (x, y, z, r, o) => ({ k: 'disc', x, y, z, r, ...o });
const ramp = (a, b, w, o) => ({ k: 'ramp', a, b, w, ...o });
const path = (pts, w, o) => ({ k: 'path', pts, w, ...o });
const helix = (x, z, r, w, y0, y1, a0, sweep, o) => ({ k: 'helix', x, z, r, w, y0, y1, a0, sweep, ...o });
const terrace = (id, p) => ({ id, x: p.x, y: p.y, z: p.z, w: p.w, d: p.d });

/* ---------- the wayfire trail ---------- */
// points with their heights along the middle of a route piece
function centre(p) {
  const out = [], seg = (a, b, fa, fb) => {
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    for (let s = 0; s < L; s += .5) { const u = s / L, k = Math.max(0, Math.min(1, (s - fa) / Math.max(.001, L - fa - fb))); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * u]); }
  };
  if (p.k === 'ramp') seg(p.a, p.b, p.flatA ?? 0, p.flatB ?? 0);
  else if (p.k === 'path') for (let i = 0; i + 1 < p.pts.length; i++) seg(p.pts[i], p.pts[i + 1], i > 0 ? .7 * p.w : 0, i + 2 < p.pts.length ? .7 * p.w : 0);
  else if (p.k === 'helix') {
    const total = Math.abs(p.sweep), dir = Math.sign(p.sweep), flat = p.flat ?? .25;
    for (let f = 0; f < total; f += .5 / p.r) { const u = Math.max(0, Math.min(1, (f - flat) / (total - 2 * flat))), t = p.a0 + f * dir; out.push([p.x + Math.sin(t) * p.r, p.y0 + (p.y1 - p.y0) * u, p.z + Math.cos(t) * p.r]); }
  }
  return out;
}
// motes float just over head height along every piece marked way:true
function wayfire(a, pieces, every = 6.5) {
  let d = every * .5, n = 0;
  for (const p of pieces) {
    if (!p.way) continue;
    let last = null;
    for (const q of centre(p)) {
      if (last) d += Math.hypot(q[0] - last[0], q[2] - last[2]);
      last = q;
      if (d < every) continue;
      d = 0;
      a.glow(q[0], q[1] + 3.45, q[2], .2, .2, .2, WAY, .62, .78, 0);
      a.glow(q[0], q[1] + 3.45, q[2], .34, .06, .06, WAY, 0, n * .9, 0);
      if (n++ % 3 === 0) a.sparkle(q[0], q[1] + .5, q[2], .8, [WAY, '#d8fff0'], .4, .7);
    }
  }
}

/* ---------- scenery helpers ---------- */
// a twelve-sided drum (tops staggered a hair so they never flicker)
function drum(a, x, z, y0, y1, r, c, kind = 'stone', turn = 0) {
  const side = 2 * r * Math.tan(PI / 12);
  for (let k = 0; k < 6; k++) a.box(x, (y0 + y1) / 2 - k * .003, z, side, y1 - y0, r * 2, c, kind, 0, turn + k * PI / 6, 0);
}
// a rock body under a platform, in bands of colour, running down into the abyss
function mass(a, x, z, w, d, top, bottom, tones, o = {}) {
  let y = top, i = 0;
  while (y > bottom) {
    const h = i ? a.rr(2.6, 4.4) : (o.lip ?? 1.1), k = Math.min(i * (o.taper ?? .4), Math.min(w, d) * .3);
    const jx = i ? a.rr(-.25, .25) : 0, jz = i ? a.rr(-.25, .25) : 0, bw = w - k * 2 - (i ? 0 : .4), bd = d - k * 2 - (i ? 0 : .4);
    a.box(x + jx, y - h / 2, z + jz, bw, h + .06, bd, tones[i % tones.length], o.kind ?? 'stone');
    if (i && o.knobs !== false) for (let j = 0; j < 3; j++) {
      const s = a.rr(.9, 2), side = a.R() < .5, e = a.R() < .5 ? -1 : 1;
      a.box(x + jx + (side ? e * (bw / 2 - s * .2) : a.rr(-.4, .4) * bw), y - h * a.rr(.35, .65), z + jz + (side ? a.rr(-.4, .4) * bd : e * (bd / 2 - s * .2)), s, s * a.rr(.6, 1.2), s, tones[(i + 1) % tones.length], o.kind ?? 'stone', 0, a.rr(0, 1.5), 0);
    }
    y -= h; i++;
  }
}
// a round rock body, narrowing as it drops
function pillar(a, x, z, r, top, bottom, tones, o = {}) {
  let y = top, i = 0;
  while (y > bottom) {
    const h = i ? a.rr(3, 5) : (o.lip ?? 1), rr = Math.max(r * .45, r - i * (o.taper ?? .35));
    drum(a, x, z, y - h - .05, y, i ? rr * a.rr(.94, 1.03) : r - .15, tones[i % tones.length], o.kind ?? 'stone', i * .26);
    y -= h; i++;
  }
}
// a lumpy cloud: shaded belly, bright crown (unlit so it stays soft under any sun)
function cloud(a, x, y, z, s, c1, c2) {
  for (let k = 0; k < 5; k++) {
    const r = s * (k ? a.rr(.45, .72) : 1), dx = k ? (k < 3 ? -1 : 1) * a.rr(.6, 1.2) * s : 0, dz = k ? (k % 2 ? -1 : 1) * a.rr(.2, .6) * s : 0, t = a.rr(-.3, .3);
    a.glow(x + dx, y - k * .04, z + dz, r * 1.7, r * .5, r * 1.5, c1, 0, t, 0);
    a.glow(x + dx, y + r * .34 - k * .02, z + dz, r * 1.3, r * .3, r * 1.15, c2, 0, t + .7, 0);
  }
}
// flush paving rings on a floor (decoration that is part of the ground)
function inlay(a, x, y, z, r, color, n = 28, w = .22, h = .016) {
  for (let i = 0; i < n; i++) { const t = i / n * TAU; a.box(x + Math.sin(t) * r, y + .004 + (i % 2) * .002, z + Math.cos(t) * r, TAU * r / n * .94, h, w, color, 'plain', 0, t, 0); }
}
// a chain or rope of blocks from a to b, sagging by `sag`
function rope(a, p, q, c, t = .14, sag = 0, step = .9, kind = 'cloth') {
  const n = Math.max(2, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / step));
  const at = u => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - Math.sin(u * PI) * sag, p[2] + (q[2] - p[2]) * u];
  for (let i = 0; i < n; i++) {
    const m = at(i / n), k = at((i + 1) / n), dx = k[0] - m[0], dy = k[1] - m[1], dz = k[2] - m[2], l = Math.hypot(dx, dy, dz);
    a.box((m[0] + k[0]) / 2, (m[1] + k[1]) / 2, (m[2] + k[2]) / 2, t, t, l + t * .6, c, kind, -Math.asin(dy / l), Math.atan2(dx, dz), 0);
  }
}

/* ---------- the rides: each is what one map leaves on and the next arrives on ---------- */
// (origin at the goblins' feet; the top of anything underfoot stays at floor height)
function beanSprout(b, l) {
  for (let i = 0; i < 26; i++) { const t = i * .7, r = .5 + i * .012; b.box(Math.sin(t) * r * .5, -.5 - i * .46, Math.cos(t) * r * .5, .62 - i * .008, .62, .62 - i * .008, i % 2 ? '#4a9a3a' : '#5ab846', 'bark', 0, t, 0); }
  const leaf = (x, z, yaw, s, tilt, y) => { b.box(x, y, z, .9 * s, .09, 1.7 * s, '#6ac84a', 'leaf', tilt, yaw, 0); b.box(x, y + .012, z, 1.6 * s, .08, .9 * s, '#58b040', 'leaf', tilt, yaw, 0); b.box(x, y + .06, z, .1, .03, 1.7 * s, '#c8f08a', 'plain', tilt, yaw, 0); };
  leaf(0, 0, 0, 1.35, 0, .01); leaf(0, 0, PI / 2, 1.1, 0, -.02);
  for (let i = 0; i < 8; i++) b.box(-.1 + Math.sin(i * .8) * .25, .3 + i * .4, -1.35 - Math.cos(i * .8) * .2, .3, .5, .3, i % 2 ? '#4a9a3a' : '#5ab846', 'bark', 0, i, 0);
  leaf(-.95, -1.35, .9, .8, -.3, 1.9); leaf(.9, -1.4, -.9, .9, -.35, 2.7); leaf(-.5, -1.5, .4, .55, -.6, 3.5);
  b.box(.15, 3.6, -1.35, .55, .75, .55, '#8ad85a', 'leaf', .3, .7, .2); b.box(.22, 4.1, -1.32, .26, .36, .26, '#e8ffb0', 'leaf', .3, .7, .2);
  l.box(.24, 4.36, -1.32, .14, .14, .14, '#fff2a8', 'plain', .7, .7, 0);
}
function giantLeaf(b, l) {
  const rows = [[-1.9, 1], [-1.3, 2.5], [-.6, 3.5], [.15, 3.7], [.9, 3], [1.55, 1.9], [2.1, .8]];
  rows.forEach(([z, w], i) => b.box(0, -.07 - (i % 2) * .008, z, w, .15, .72, i % 2 ? '#62c044' : '#56ae3c', 'leaf'));
  b.box(0, .018, .1, .16, .03, 4.2, '#d8f890', 'plain');
  for (let i = -2; i < 3; i++) for (const e of [-1, 1]) b.box(e * .75, .012, i * .7 + .1, 1.4 - Math.abs(i) * .2, .022, .09, '#b8e86a', 'plain', 0, -e * .5, 0);
  for (let i = 0; i < 7; i++) b.box(0, .1 + i * .3, -2.3 - Math.sin(i * .45) * .5, .28, .36, .28, '#3a8a30', 'bark', -.35, 0, 0);
  for (const e of [-1, 1]) { b.box(e * 1.95, .12, .1, .25, .12, 1.7, '#7ad052', 'leaf', 0, 0, e * .5); l.box(e * 1.75, .3, 1.1, .16, .2, .16, '#e8f8ff'); }
  for (let i = 0; i < 12; i++) b.box(Math.sin(i) * .12, -.45 - i * .42, -1.2 - i * .06, .26, .46, .26, '#3a8a30', 'bark', 0, i, 0);
}
function kite(b, l) {
  const rows = [[-2.3, .5], [-1.7, 1.7], [-1.05, 2.9], [-.4, 4.1], [.25, 3.3], [.9, 2.3], [1.5, 1.4], [2.05, .6]];
  rows.forEach(([z, w], i) => { b.box(-w / 4, -.05 - (i % 2) * .006, z, w / 2, .08, .66, z < 0 ? '#e8485a' : '#3fb6c9', 'cloth'); b.box(w / 4, -.05 - (i % 2) * .006, z, w / 2, .08, .66, z < 0 ? '#ffc84a' : '#f4ecd8', 'cloth'); });
  b.box(0, .012, -.1, .12, .03, 4.6, '#7a4a2a', 'wood'); b.box(0, .02, -.4, 4.1, .03, .12, '#7a4a2a', 'wood');
  for (const e of [-1, 1]) { b.box(e * 2.1, .06, -.4, .24, .24, .24, '#8a5a34', 'wood'); for (let i = 0; i < 4; i++) b.box(e * (2.1 - i * .03), .3 + i * .32, -.4 - i * .28, .06, .06, .42, '#e8dcb0', 'cloth', -.85, 0, 0); }
  for (let i = 1; i < 11; i++) { b.box(Math.sin(i * .9) * .35, -.1 - i * .05, 2.3 + i * .42, .06, .06, .46, '#e8dcb0', 'cloth'); if (i % 2 === 0) { const c = ['#e8485a', '#ffc84a', '#3fb6c9'][i % 3]; for (const e of [-1, 1]) b.box(Math.sin(i * .9) * .35 + e * .2, -.1 - i * .05, 2.3 + i * .42, .34, .07, .22, c, 'cloth', 0, e * .5, 0); } }
  l.box(0, .08, -2.55, .2, .2, .2, '#fff2a8', 'plain', 0, .78, 0);
}
function piston(b, l) {
  for (let i = 0; i < 20; i++) { const t = i / 20 * TAU; b.box(Math.sin(t) * 1.75, -.08 - (i % 2) * .005, Math.cos(t) * 1.75, .58, .2, .34, '#c9913f', 'metal', 0, t, 0); }
  for (let k = 0; k < 4; k++) b.box(0, -.07 - k * .006, 0, 3.4 - k * .02, .13, 1.45, '#e0b058', 'metal', 0, k * PI / 4, 0);
  b.box(0, .008, 0, 1.1, .02, 1.1, '#8a6a30', 'metal', 0, PI / 4, 0); l.box(0, .024, 0, .45, .02, .45, '#8ae8ff', 'plain', 0, PI / 4, 0);
  for (let i = 0; i < 7; i++) { b.box(0, -.35 - i * .42, 0, 1.9, .14, 1.9, i % 2 ? '#9aa0b8' : '#c8ccd8', 'metal', 0, i * .4, 0); }
  b.box(0, -3.6, 0, .7, 1.4, .7, '#5a4a38', 'metal');
  for (const e of [-1, 1]) { b.box(e * 2.05, .9, -.6, .24, 1.9, .24, '#8a6a30', 'metal'); b.box(e * 2.05, 1.95, -.6, .42, .28, .42, '#e0b058', 'metal', 0, .78, 0); l.box(e * 2.05, 2.25, -.6, .2, .2, .2, '#8ae8ff', 'plain', .6, .78, 0); }
  b.box(0, .7, -1.95, .3, 1.5, .3, '#8a6a30', 'metal'); b.box(0, 1.5, -1.95, 1.3, .7, .7, '#6a6e80', 'metal'); b.box(.75, 1.5, -1.95, .2, .82, .82, '#c9913f', 'metal'); b.box(-.75, 1.5, -1.95, .2, .82, .82, '#c9913f', 'metal');
}
function bellRope(b, l) {
  for (let i = 0; i < 26; i++) b.box(Math.sin(i * 1.9) * .05, .35 + i * .46, -.95, .26, .5, .26, i % 2 ? '#c8a060' : '#b08848', 'cloth', 0, i * .8, 0);
  for (let k = 0; k < 4; k++) b.box((k - 1.5) * .12, -.02 + .08, -.95 + (k % 2) * .1, .12, .42, .12, '#d8b878', 'cloth', (k % 2 ? .3 : -.3), 0, (k - 1.5) * .25);
  b.box(0, .55, -.95, .5, .42, .5, '#a83a48', 'cloth'); b.box(0, .8, -.95, .42, .14, .42, '#ffd66a', 'metal', 0, .78, 0); b.box(0, 3.4, -.95, .42, .34, .42, '#a83a48', 'cloth');
  const y = 12.4;
  b.box(0, y + 1.5, -.95, .5, .4, .5, '#8a6a30', 'metal'); b.box(0, y + 1.05, -.95, 1.3, .7, 1.3, '#d8a83a', 'metal'); b.box(0, y + .45, -.95, 1.7, .7, 1.7, '#e0b048', 'metal'); b.box(0, y, -.95, 2.3, .34, 2.3, '#c89830', 'metal'); b.box(0, y - .2, -.95, 1.9, .1, 1.9, '#5a4020', 'metal');
  l.box(0, y - .34, -.95, .3, .3, .3, '#fff2a8'); b.box(0, y + 1.95, -.95, 3.4, .42, .42, '#7a4a2a', 'wood');
  b.box(0, -.05, 0, 2, .08, 2, '#8a3a4a', 'cloth', 0, PI / 4, 0); b.box(0, -.035, 0, 1.3, .08, 1.3, '#d8a83a', 'cloth', 0, PI / 4, 0);
}
function eggRaft(b, l) {
  for (let i = -3; i <= 3; i++) { b.box(i * .58, -.2 - (Math.abs(i) % 2) * .03, 0, .56, .42, 4.6 - Math.abs(i) * .22, i % 2 ? '#a8743e' : '#94622f', 'bark'); for (const e of [-1, 1]) b.box(i * .58, -.2, e * (2.32 - Math.abs(i) * .11), .4, .32, .06, '#e8c890', 'wood'); }
  for (const z of [-1.55, 1.55]) b.box(0, .012, z, 4.3, .05, .24, '#d8c088', 'cloth');
  // the nest and the spirit egg at the stern
  for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; b.box(.0 + Math.sin(t) * .68, .14, -1.5 + Math.cos(t) * .56, .44, .2, .22, i % 2 ? '#c8a050' : '#a87c38', 'bark', 0, t, .15); }
  [[.32, .72], [.62, .9], [.94, .82], [1.22, .56], [1.42, .28]].forEach(([y, w], i) => l.box(0, y, -1.5, w, .34, w, i % 2 ? '#bff8ff' : '#e8ffff', 'plain', 0, i * .4, 0));
  for (const [x, y, z] of [[.46, .7, -1.2], [-.44, .95, -1.35], [.2, 1.2, -1.2]]) l.box(x, y, z, .14, .14, .14, '#ffc85a', 'plain', .6, .7, 0);
  // mast, a patched sail and a lantern
  b.box(1.75, 1.45, -1.2, .18, 3, .18, '#6a4424', 'wood'); b.box(1.75, 2.75, -1.2, .12, .12, 1.9, '#6a4424', 'wood'); b.box(1.77, 1.9, -1.2, .07, 1.55, 1.7, '#f0e4c4', 'cloth'); b.box(1.8, 1.6, -.9, .05, .55, .6, '#d8603a', 'cloth'); b.box(1.8, 2.3, -1.6, .05, .4, .45, '#3a9a8a', 'cloth');
  b.box(-1.75, .65, 1.6, .14, 1.3, .14, '#6a4424', 'wood'); b.box(-1.75, 1.34, 1.6, .42, .1, .42, '#4a3018', 'wood'); l.box(-1.75, 1.55, 1.6, .28, .3, .28, '#ffc85a'); b.box(-1.75, 1.76, 1.6, .46, .1, .46, '#4a3018', 'wood', 0, .78, 0);
}

/* ================= sky 1: the dry well farm ================= */
const farm = (() => {
  const start = deck(10, 12, 39, 9, 9, { skin: 'stone' });
  const t1 = deck(10, 12, 26, 20, 18, { skin: 'straw' });
  const t2 = deck(-20, -8, 2, 19, 19, { skin: 'well' });
  const t3 = deck(8, 6, -35, 20, 18, { skin: 'straw' });
  const plaza = deck(35, 10, -33, 15, 15, { skin: 'stone' });
  const pieces = [
    start, t1,
    path([[0, 12, 23], [-4, 12, 23], [-4, 12, 2]], 5, { skin: 'stone', look: 'bridge', way: true }),
    helix(-20, 2, 16, 5, 12, -8, PI / 2, PI * 1.5, { skin: 'stone', way: true }),
    ramp([-20, -8, 18], [-20, -8, 11.5], 4.6, { skin: 'well', way: true }),
    t2,
    path([[-10.5, -8, -2], [-1, -8, -2], [-1, -8, -14]], 5, { skin: 'well', way: true }),
    helix(8, -14, 9, 5, -8, 6, -PI / 2, -PI * 2.5, { skin: 'stone', look: 'stairs', way: true }),
    ramp([8, 6, -23], [8, 6, -26.2], 4.6, { skin: 'stone' }),
    t3,
    ramp([17.9, 6, -33], [27.6, 10, -33], 5, { skin: 'wood', look: 'plank', way: true }),
    plaza,
    // the orchard islet and the well keeper's ledge
    path([[19.8, 12, 30], [23, 12, 30], [28, 12, 33], [33, 12, 38]], 3.6, { skin: 'wood', look: 'plank' }),
    disc(34, 12, 39, 4.2, { skin: 'grass' }),
    path([[-29.3, -8, -5], [-32.5, -8, -5], [-37.8, -8, -12.6]], 3.4, { skin: 'wood', look: 'plank' }),
    disc(-39, -8, -14, 4, { skin: 'well' })
  ];
  const strata = ['#c8844c', '#a85c3a', '#d8a266', '#8a4634', '#b87044', '#6e3830'];
  return {
    name: 'The Dry Well Farm', line: 'No rain since the landlord took it back. Follow the well down.',
    theme: { sky: ['#2f6cc0', '#ffd49c'], fog: [42, 125], sun: '#fff0c0', light: [.95, .84, .68], air: ['#ffe0a8', '#fff4d8'], abyss: { type: 'cloud', colors: ['#cf8e6c', '#f0c498', '#ffecd0'] } },
    floorY: -18,
    palette: { top: '#d09a5a', side: '#b06a40', under: '#77402f', trim: '#f4dea8', pattern: 'sand' },
    skins: {
      straw: { top: '#ecc86c', side: '#b47840', under: '#7a4a30', trim: '#fbe8a8', pattern: 'sand' },
      stone: { top: '#e0c094', side: '#a4724e', under: '#6e4634', trim: '#f6e2bc', pattern: 'stone' },
      well: { top: '#cc8a5c', side: '#8a4a34', under: '#5a3028', trim: '#e0b080', pattern: 'crack' },
      wood: { top: '#b4813f', side: '#8a5a2e', under: '#5c3a20', trim: '#e8c478', pattern: 'wood' },
      grass: { top: '#a8b453', side: '#a4683c', under: '#6e4030', trim: '#e8dc8a', pattern: 'leaf' }
    },
    pieces, castles: [],
    start: [10, 12, 40], exit: [35, 10, -33],
    checkpoints: [[10, 12, 39], [10, 12, 26], [-20, -8, 2], [8, 6, -35]],
    zones: [
      { x: 10, y: 12, z: 39, r: 5, yaw: null, pitch: .56, dist: 8 },
      { x: 10, y: 12, z: 20, r: 7, yaw: null, pitch: .62, dist: 7.6 },
      { x: -20, y: 3, z: 2, r: 19.5, h: 8.5, yaw: 'path', pitch: .86, dist: 7.4 },
      { x: 8, y: -1, z: -14, r: 12, h: 8, yaw: 'path', pitch: .82, dist: 7.2 }
    ],
    marks: { centre: [8, 14, -14], well: [-20, -8, 2] },
    terraces: [terrace('t1', t1), terrace('t2', t2), terrace('t3', t3)],
    gates: [{ id: 'g1', x: -4, y: 12, z: 13, w: 5, yaw: 0, after: 't1' }, { id: 'g2', x: -5.6, y: -8, z: -2, w: 5, yaw: PI / 2, after: 't2' }],
    secrets: [[34, 12, 39], [-39, -8, -14]],
    cast: 'seed',
    hazard: ['gust', { name: 'DUST DEVIL', color: '#e8c088' }],
    arrive: { style: 'walk', name: '', prop() {} },
    leave: { style: 'rise', name: 'The bean sprout', hint: 'Step onto the sprout', prop: beanSprout },
    art(a) {
      wayfire(a, pieces);
      // the island bodies under the farm
      mass(a, 10, 26, 20, 18, 11.38, -20, strata);
      mass(a, 10, 39.4, 9, 7.6, 11.36, -20, strata, { knobs: false });
      mass(a, 8, -35, 20, 18, 5.38, -20, strata);
      mass(a, 35, -33, 15, 15, 9.38, -20, strata);
      pillar(a, 34, 39, 4.2, 11.38, -20, strata);
      pillar(a, -39, -14, 4, -8.64, -20, strata);
      // the causeway on arches
      for (const z of [20, 14, 8]) {
        a.box(-4, -4, z, 3.2, 28, 2.2, '#a4724e', 'brick'); a.box(-4, 10.4, z, 3.8, .7, 3, '#d2ae82', 'stone');
        for (const e of [-1, 1]) a.box(-4, 10.9, z + e * 1.7, 3, .9, 1.6, '#b88a60', 'stone', e * .5, 0, 0);
        a.box(-4, -16, z, 4.4, 3, 3.4, '#6e4634', 'stone');
      }
      // the great well wall: a terraced drum that follows the spiral down
      for (let i = 0; i < 48; i++) {
        const t = (i + .5) / 48 * TAU, up = t > PI / 2 - .07;
        const u = Math.max(0, Math.min(1, (t + .07 - PI / 2 - .25) / (PI * 1.5 - .5)));
        let top = up ? 12 - 20 * u - .72 : -8.75;
        if (t < .2 || t > TAU - .2) top = -8.75;
        const x = -20 + Math.sin(t) * 17.7, z = 2 + Math.cos(t) * 17.7, w = TAU * 17.7 / 48 + .12;
        const door = (x > -8 && z > -6.4 && z < 2.4) || (x < -29 && z < -3.6 && z > -13.6);   // two ways out run through the wall
        // courses of the same height all the way round, so the layers read as one well
        for (let y = -20, k = 0; y < top; y += 3.2, k++) {
          let lo = y, hi = Math.min(y + 3.2, top);
          if (door && hi > -8.75) { if (lo < -8.75) hi = -8.75; else lo = Math.max(lo, -4.6); }
          if (hi - lo < .05) continue;
          a.box(x, (lo + hi) / 2, z, w, hi - lo, 2.3 + (k % 2) * .22, strata[k % strata.length], 'brick', 0, t, 0);
          if (hi < top && !(door && hi > -9 && hi < -3)) a.box(-20 + Math.sin(t) * 16.5, hi, 2 + Math.cos(t) * 16.5, w * .96, .22, .5, '#e8bc84', 'stone', 0, t, 0);
        }
        if (door && top > -4) a.box(x, -4.5, z, w, .5, 3, '#f0cc96', 'stone', 0, t, 0);
        // dark drain niches, evenly spaced
        if (!door && i % 6 === 2 && top > -4) { const ix = -20 + Math.sin(t) * 16.42, iz = 2 + Math.cos(t) * 16.42, y = -6.2; a.box(ix, y, iz, 1.3, 1.7, .2, '#3a1c18', 'plain', 0, t, 0); a.box(ix, y + 1, iz, 1.7, .34, .42, '#e8bc84', 'stone', 0, t, 0); a.box(ix, y - 1, iz, 1.7, .26, .5, '#e8bc84', 'stone', 0, t, 0); }
      }
      pillar(a, -20, 2, 12.6, -8.64, -20, ['#8a4634', '#6e3830', '#a85c3a'], { taper: .2 });
      // the floor of the well: a dry drain set into the cracked clay
      inlay(a, -20, -8, 2, 6.2, '#d8a070', 40, .36); inlay(a, -20, -8, 2, 3.4, '#6e3830', 30, .5); inlay(a, -20, -8, 2, 2.3, '#d8a070', 24, .2);
      for (let i = -2; i <= 2; i++) a.box(-20 + i * .72, -7.99, 2, .28, .016, 3.9 - Math.abs(i) * .7, '#3a201c', 'metal');
      // the winch beam over the well, with its long-empty bucket
      for (const e of [-1, 1]) { a.box(-20 + e * 19.6, -1, 2, 1.1, 46, 1.1, '#6e4426', 'bark'); a.box(-20 + e * 19.6, 18.3, 2, 1.7, .5, 1.7, '#a87440', 'wood'); }
      a.box(-20, 22.6, 2, 40.6, .85, .85, '#8a5a30', 'bark');
      for (const e of [-1, 1]) { a.box(-20 + e * 19.6, 20.4, 2, .9, 5, .9, '#6e4426', 'bark'); a.box(-20 + e * 21.3, 20.9, 2, .5, 4.2, .5, '#6e4426', 'bark', 0, 0, -e * .75); }
      a.box(-20, 22.6, 2, 2, 1.9, 1.1, '#4a4650', 'metal'); a.box(-20, 22.6, 2, 1.1, 1.1, 1.4, '#c9913f', 'metal', 0, 0, .78);
      const pail = a.group(-20, 22.4, 2, b => {
        for (let i = 0; i < 24; i++) b.box(0, -.4 - i * .62, 0, .16, .7, .16, '#c8a878', 'cloth', 0, i, 0);
        b.box(0, -15.4, 0, 3.6, .18, .18, '#5a5460', 'metal');
        for (const e of [-1, 1]) b.box(e * 1.75, -16.3, 0, .16, 1.9, .16, '#5a5460', 'metal');
        for (let i = 0; i < 12; i++) { const t = i / 12 * TAU; b.box(Math.sin(t) * 1.6, -18, Math.cos(t) * 1.6, .86, 2.5, .2, i % 2 ? '#a8743e' : '#8a5a30', 'wood', 0, t, 0); for (const y of [-17.1, -18.9]) b.box(Math.sin(t) * 1.72, y, Math.cos(t) * 1.72, .93, .22, .14, '#5a5460', 'metal', 0, t, 0); }
        b.box(0, -19.2, 0, 2.6, .2, 2.6, '#5a3820', 'wood'); b.box(0, -19.19, 0, 2.6, .2, 2.6, '#5a3820', 'wood', 0, .78, 0);
      });
      a.anim((dt, t) => { pail.rotation.z = Math.sin(t * .7) * .035; pail.rotation.x = Math.sin(t * .53) * .025; });
      // the windmill, rising from the clouds in the middle of the climb
      drum(a, 8, -14, -20, -9, 5.9, '#7a4a38', 'brick'); drum(a, 8, -14, -9, -8.4, 6.25, '#d2ae82');
      drum(a, 8, -14, -8.4, 1, 5.5, '#b89070', 'brick', .13); drum(a, 8, -14, 1, 1.6, 5.85, '#e8cc9c');
      drum(a, 8, -14, 1.6, 9, 4.9, '#f4e4c4', 'plain'); drum(a, 8, -14, 9, 9.6, 5.25, '#8a5a30', 'wood');
      drum(a, 8, -14, 9.6, 16.2, 4.35, '#fbeed2', 'plain', .13); drum(a, 8, -14, 16.2, 16.9, 5.1, '#6e4426', 'wood');
      [[4.9, 16.9, '#c8503c'], [4.2, 18.2, '#b04434'], [3.3, 19.5, '#c8503c'], [2.3, 20.8, '#b04434'], [1.3, 22.1, '#c8503c']].forEach(([r, y, c], i) => drum(a, 8, -14, y, y + 1.36, r, c, 'roof', i * .13));
      a.box(8, 24.3, -14, .3, 1.8, .3, '#6e4426', 'wood'); a.box(8, 25.3, -14, 1.7, .16, .16, '#3aa890', 'metal'); a.box(8.9, 25.3, -14, .5, .6, .12, '#3aa890', 'metal', 0, 0, .78);
      for (let k = 0; k < 6; k++) {                      // timbers and lamp-lit windows
        const t = k / 6 * TAU + PI / 6, s = Math.sin(t), c = Math.cos(t);
        a.box(8 + s * 4.92, 5.3, -14 + c * 4.92, .3, 7.4, .24, '#8a5a30', 'wood', 0, t, 0);
        a.box(8 + s * 4.38, 12.9, -14 + c * 4.38, .3, 6.6, .22, '#8a5a30', 'wood', 0, t, 0);
        for (const [y, r] of [[-3.5, 5.55], [4.8, 4.98], [12.6, 4.42]]) {
          const q = t + PI / 6, qs = Math.sin(q), qc = Math.cos(q);
          a.box(8 + qs * r, y, -14 + qc * r, 1.3, 1.7, .2, '#6e4426', 'wood', 0, q, 0); a.glow(8 + qs * (r + .11), y, -14 + qc * (r + .11), .9, 1.3, .04, k % 2 ? '#ffd27a' : '#ffb84a', 0, q, 0);
          a.box(8 + qs * (r + .15), y, -14 + qc * (r + .15), .12, 1.3, .05, '#6e4426', 'wood', 0, q, 0); a.box(8 + qs * (r + .2), y - .96, -14 + qc * (r + .2), 1.6, .2, .44, '#e8cc9c', 'stone', 0, q, 0);
        }
      }
      // the sails
      a.box(8, 14.8, -9.2, 1, 1, 2.6, '#6e4426', 'wood');
      const sails = a.group(8, 14.8, -8.35, (b, l) => {
        b.box(0, 0, .1, 2, 2, .7, '#8a5a30', 'wood', 0, 0, .78); b.box(0, 0, .5, 1, 1, .4, '#c9913f', 'metal'); l.box(0, 0, .74, .34, .34, .08, '#fff2a8');
        for (let k = 0; k < 4; k++) {
          const t = k * PI / 2 + .3, c = Math.cos(t), s = Math.sin(t), at = (d, side) => [c * d - s * side, s * d + c * side];
          const put = (d, side, z, w, h, dp, col, kind) => { const p = at(d, side); b.box(p[0], p[1], z, w, h, dp, col, kind, 0, 0, t); };
          put(4.6, 0, .12, 9.2, .34, .26, '#6e4426', 'wood');
          for (let i = 0; i < 6; i++) put(2.4 + i * 1.2, .9, .05, .16, 1.85, .1, '#a87440', 'wood');
          put(5.4, 1.8, .05, 6.4, .18, .12, '#a87440', 'wood');
          for (let i = 0; i < 5; i++) put(3 + i * 1.2, .95, -.04, 1.04, 1.52, .06, i === 4 && k % 2 ? '#d86a48' : i % 2 ? '#f8ecd0' : '#e8d4ac', 'cloth');
        }
      });
      a.anim(dt => { sails.rotation.z -= dt * .32; });
      // terraced fields stepping down beside the farm yard
      const field = (x, z, w, d, y, crop, soil) => {
        mass(a, x, z, w, d, y, -20, ['#b06a40', '#8a4634', '#c8844c'], { knobs: false, lip: .7 });
        for (let fx = -w / 2 + .7; fx < w / 2 - .4; fx += 1.25) { a.box(x + fx, y + .06, z, .5, .12, d - 1.1, soil, 'sand'); if (crop) for (let fz = -d / 2 + 1; fz < d / 2 - .8; fz += 1.15) a.box(x + fx, y + .42, z + fz + a.rr(-.15, .15), .28, a.rr(.5, .72), .28, crop, 'leaf', 0, a.R(), 0); }
      };
      field(27.5, 19, 11, 12, 8, '#e8c450', '#7a4430'); field(38, 24, 9, 11, 4.5, '#8ab848', '#8a4c34'); field(29, 4.5, 12, 11, 2, null, '#6e3830');
      field(26, -12, 10, 12, -3, '#e8c450', '#7a4430'); field(39, -10, 9, 12, .5, '#8ab848', '#8a4c34');
      // the barn on its own shelf
      mass(a, 37.5, 6, 10, 10, 6.4, -20, strata, { lip: .8 });
      a.box(37.5, 8.9, 6, 7, 5, 6, '#b8483a', 'wood'); a.box(37.5, 6.7, 6, 7.3, .6, 6.3, '#d2ae82', 'stone');
      for (const e of [-1, 1]) { a.box(37.5 + e * 1.9, 12.3, 6, 4.6, .45, 7, '#7a3a34', 'roof', 0, 0, -e * .62); a.box(37.5 + e * 3.55, 8.9, 9.06, .34, 5, .12, '#f4e4c4', 'wood'); }
      a.box(37.5, 11.8, 6, 3.4, 1.4, 5.9, '#b8483a', 'wood'); a.box(37.5, 13.55, 6, .8, .34, 7.2, '#5a2a28', 'wood');
      a.box(37.5, 8.1, 9.05, 2.6, 3.4, .14, '#5a2a28', 'wood'); for (const e of [-1, 1]) a.box(37.5, 8.1, 9.16, .2, 4, .06, '#f4e4c4', 'wood', 0, 0, e * .65);
      a.box(37.5, 11.6, 9.02, 1.2, 1.1, .14, '#f4e4c4', 'wood'); a.glow(37.5, 11.6, 9.11, .8, .7, .04, '#ffc85a');
      // a scarecrow keeping watch over the top field
      a.box(27.5, 10, 18, .24, 4, .24, '#6e4426', 'bark'); a.box(27.5, 10.9, 18, 2.4, .2, .2, '#6e4426', 'bark');
      a.box(27.5, 10.7, 18, .9, 1.2, .5, '#4a78a8', 'cloth'); a.box(27.5, 11.75, 18, .76, .7, .7, '#e8c878', 'cloth'); a.box(27.5, 12.2, 18, 1.4, .14, 1.4, '#a8743e', 'wood'); a.box(27.5, 12.45, 18, .7, .42, .7, '#a8743e', 'wood');
      for (const e of [-1, 1]) { a.box(27.5 + e * 1.2, 10.75, 18, .3, .5, .3, '#e8c450', 'leaf'); a.box(27.5 + e * .18, 11.8, 18.36, .12, .12, .04, '#3a201c', 'plain'); }
      // the orchard: two round trees and a ripe crate, just off the islet
      for (const [x, z] of [[41.5, 43], [29, 43.5]]) {
        pillar(a, x, z, 1.9, 11, -20, strata, { taper: .15 });
        a.box(x, 12.5, z, .6, 3, .6, '#6e4426', 'bark'); cloud(a, x, 14.6, z, 1.4, '#7aa838', '#9ac048');
        for (const [u, v] of [[-.9, .8], [.8, 1], [0, -1.1], [1.2, -.2]]) a.glow(x + u, 14.2 + a.rr(-.3, .5), z + v, .24, .24, .24, '#ff7a4a');
      }
      a.sparkle(34, 13, 39, 2.5, ['#fff2a8', '#ffffff'], .5, .5);
      // old threshing circles worn into the yard floors
      for (const [x, y, z] of [[10, 12, 26], [8, 6, -35]]) { inlay(a, x, y, z, 7.2, '#c89448', 34, .34); inlay(a, x, y, z, 6.4, '#fbe29a', 30, .16); inlay(a, x, y, z, 2, '#c89448', 12, .3); for (let k = 0; k < 5; k++) a.box(x + Math.sin(k * TAU / 5) * 4, y + .004, z + Math.cos(k * TAU / 5) * 4, .2, .014, 3.6, '#c89448', 'plain', 0, k * TAU / 5, 0); }
      // the exit plaza: a planting ring and lantern posts behind
      inlay(a, 35, 10, -33, 4.4, '#8a5a30', 32, .5); inlay(a, 35, 10, -33, 3.2, '#8ab848', 24, .3);
      for (const x of [28.2, 41.8]) { a.box(x, 11.5, -41.1, .5, 3, .5, '#6e4426', 'bark'); a.glow(x, 13.3, -41.1, .6, .6, .6, '#c8ff8a', 0, .78, 0); a.box(x, 13.75, -41.1, .9, .2, .9, '#6e4426', 'wood'); }
      // other farms adrift, far to the north
      for (const [x, y, z, s] of [[-34, 2, -72, 1.2], [12, -6, -88, 1.6], [52, 6, -66, 1], [-60, -2, -30, 1.1]]) {
        a.far(x, y, z, 12 * s, 2, 9 * s, '#d8a860', 'sand'); a.far(x, y - 4 * s, z, 9 * s, 6 * s, 7 * s, '#a85c3a', 'stone'); a.far(x, y - 9 * s, z, 5 * s, 6 * s, 4 * s, '#8a4634', 'stone');
        a.far(x + 2 * s, y + 4 * s, z, 2.4 * s, 7 * s, 2.4 * s, '#f4e4c4'); a.far(x + 2 * s, y + 8.4 * s, z, 3 * s, 1.8 * s, 3 * s, '#c8503c', 'roof');
        for (const r of [.5, .5 + PI / 2]) a.far(x + 2 * s, y + 6.4 * s, z + 1.7 * s, 10 * s, .7 * s, .2, '#f8ecd0', 'cloth', 0, 0, r);
        a.far(x - 3 * s, y + 2 * s, z - s, 3 * s, 2.4 * s, 3 * s, '#b8483a', 'wood');
      }
      for (const [x, y, z, s] of [[-44, -6, 30, 3.2], [46, -10, -44, 4], [20, -12, 46, 3], [-6, -13, -44, 3.4]]) cloud(a, x, y, z, s, '#f4cfa8', '#ffe8cc');
    }
  };
})();

// a big flat leaf made of strips, lying at height y (its top), pointing along yaw
function leafShape(a, cx, y, cz, len, wid, yaw, c1, c2, vein, n = 9) {
  const c = Math.cos(yaw), s = Math.sin(yaw), step = len / n;
  for (let i = 0; i < n; i++) {
    const d = -len / 2 + (i + .5) * step, w = wid * Math.pow(Math.sin(PI * (i + .7) / (n + .6)), .7);
    a.box(cx + s * d, y - .2 - (i % 2) * .02, cz + c * d, w, .4, step + .06, i % 2 ? c1 : c2, 'leaf', 0, yaw, 0);
  }
  a.box(cx, y + .002, cz, .24, .03, len * .94, vein, 'plain', 0, yaw, 0);
  for (let i = -2; i <= 2; i++) for (const e of [-1, 1]) { const d = i * len * .17; a.box(cx + s * d + c * e * wid * .18, y - .002, cz + c * d - s * e * wid * .18, .1, .024, wid * .36, vein, 'plain', 0, yaw + e * 1.0, 0); }
}

/* ================= sky 2: the colossal beanstalk ================= */
const stalk = (() => {
  const start = disc(0, -8, 37, 5.2, { skin: 'leaf' });
  const t1 = deck(24, -6, 22, 19, 19, { skin: 'leaf' });
  const t2 = deck(-28, 14, -2, 19, 19, { skin: 'leaf' });
  const t3 = deck(10, 28, -32, 19, 19, { skin: 'leaf' });
  const plaza = deck(34, 31, -30, 15, 15, { skin: 'young' });
  const pieces = [
    start,
    ramp([1.6, -8, 37.3], [16.8, -6, 27.2], 5, { skin: 'vine', look: 'stone', way: true, flatA: 5.6, flatB: 4.5 }),
    t1,
    path([[14.7, -6, 15], [12, -6, 15], [12, -6, -2]], 5, { skin: 'vine', look: 'rope', way: true }),
    helix(0, -2, 12, 5, -6, 14, PI / 2, PI * 3, { skin: 'vine', look: 'branch', way: true }),
    ramp([-12, 14, -2], [-18.7, 14, -2], 5, { skin: 'vine' }),
    t2,
    path([[-29, 14, -11.3], [-29, 14, -19], [-31, 19, -36], [-10, 25, -39], [.7, 28, -39]], 5, { skin: 'vine', look: 'rope', way: true }),
    t3,
    ramp([19.3, 28, -31], [26.7, 31, -31], 5, { skin: 'young', look: 'stairs', way: true }),
    plaza,
    // the ladybird leaf and the night-bloom
    path([[33.4, -6, 17], [36, -6, 17], [39, -6, 11], [39, -6, 1]], 3.6, { skin: 'vine', look: 'branch' }),
    disc(39, -6, -2.5, 4.6, { skin: 'young' }),
    path([[-32.5, 19, -35.5], [-39.5, 19, -30], [-40.5, 19, -25]], 3.4, { skin: 'vine', look: 'rope' }),
    disc(-40.5, 19, -23, 3.8, { skin: 'bloom' })
  ];
  const greens = ['#1f5a36', '#2a7038', '#3a8a3a', '#4aa03c', '#62b640', '#7ecb46'];
  const tint = y => greens[Math.max(0, Math.min(5, Math.floor((y + 18) / 12.5)))];
  return {
    name: 'The Colossal Beanstalk', line: 'One seed, one bad night, one very tall problem. Start climbing.',
    theme: { sky: ['#1c7ec4', '#d4f4c4'], fog: [44, 130], sun: '#fff6c0', light: [.8, .94, .72], air: ['#d8ff8a', '#ffffff'], abyss: { type: 'cloud', colors: ['#8fc4ae', '#cbead0', '#f6fff0'] } },
    floorY: -18,
    palette: { top: '#6db446', side: '#3f7c34', under: '#27552a', trim: '#cdf28c', pattern: 'leaf' },
    skins: {
      leaf: { top: '#70b848', side: '#41803a', under: '#27552a', trim: '#d4f490', pattern: 'leaf' },
      young: { top: '#a6d456', side: '#5e9838', under: '#3a6a2a', trim: '#f4ffb0', pattern: 'leaf' },
      vine: { top: '#c4a862', side: '#6e7a30', under: '#3e5424', trim: '#e4f49c', pattern: 'wood' },
      bloom: { top: '#e886ac', side: '#a84a7a', under: '#6a2a52', trim: '#ffd0e4', pattern: 'leaf' }
    },
    pieces, castles: [],
    start: [0, -8, 37], exit: [34, 31, -30],
    checkpoints: [[0, -8, 37], [24, -6, 22], [-28, 14, -2], [-31, 19, -36], [10, 28, -32]],
    zones: [
      { x: 0, y: -8, z: 37, r: 5, yaw: null, pitch: .56, dist: 8 },
      { x: 20, y: -6, z: 17, r: 6, yaw: null, pitch: .56, dist: 8.4 },
      { x: 0, y: 4, z: -2, r: 15.2, h: 11.5, yaw: 'path', pitch: .8, dist: 7.6 }
    ],
    marks: { centre: [0, 20, -2] },
    terraces: [terrace('t1', t1), terrace('t2', t2), terrace('t3', t3)],
    gates: [{ id: 'g1', x: 12, y: -6, z: 7, w: 5, yaw: 0, after: 't1' }, { id: 'g2', x: -29, y: 14, z: -15, w: 5, yaw: 0, after: 't2' }],
    secrets: [[39, -6, -3], [-40.5, 19, -23]],
    cast: 'seed',
    hazard: ['rain', { color: '#c8ff6a', name: 'BEAN PODS', fx: 'rock' }],
    arrive: { style: 'rise', name: 'The bean sprout', prop: beanSprout },
    leave: { style: 'rise', name: 'The giant leaf', hint: 'Stand on the giant leaf', prop: giantLeaf },
    art(a) {
      wayfire(a, pieces);
      // the stalk: a core and four fat vines twisting up into the sky
      for (let y = -20; y < 56; y += 4) drum(a, 0, -2, y, y + 4.05, 3.6 - Math.max(0, y - 30) * .06, tint(y), 'bark', y * .11);
      for (let k = 0; k < 4; k++) for (let i = 0, y = -20; y < 55; y += 1.25, i++) {
        const t = k * PI / 2 + y * .16, thin = Math.max(.45, 1 - Math.max(0, y - 26) * .02), R = 4.9 * thin + .2;
        a.box(Math.sin(t) * R, y, -2 + Math.cos(t) * R, 2.3 * thin, 1.62, 2.3 * thin, tint(y + (k % 2) * 7), 'bark', .0, t, (k % 2 ? 1 : -1) * .12);
        if (i % 3 === 0) a.box(Math.sin(t) * (R + 1.2 * thin), y, -2 + Math.cos(t) * (R + 1.2 * thin), .3, 1.3, .14, '#a8d860', 'bark', 0, t, .2);
      }
      // roots clawing into the cloud
      for (let k = 0; k < 7; k++) { const t = k / 7 * TAU + .3; for (let i = 0; i < 5; i++) a.box(Math.sin(t) * (5.6 + i * 1.05), -13.5 - i * 1.3, -2 + Math.cos(t) * (5.6 + i * 1.05), 2.6 - i * .3, 2.2, 2.4, i % 2 ? '#2a5a34' : '#1f4a30', 'bark', .35, t, 0); }
      // leaves, curls and pods along the stalk (kept inside the spiral until they are far overhead)
      for (let i = 0; i < 17; i++) {
        const y = -10 + i * 3.7, t = i * 2.4, high = y > 34, len = high ? 9 + (i % 3) * 2 : 3.4;
        const d = high ? 4 + len / 2 : 7.2, lx = Math.sin(t) * d, lz = -2 + Math.cos(t) * d;
        leafShape(a, lx, y, lz, len, high ? len * .62 : 2.4, t, tint(y), tint(y + 12), '#d8f89a', high ? 9 : 5);
        rope(a, [Math.sin(t) * 4, y - 1.4, -2 + Math.cos(t) * 4], [lx, y - .4, lz], '#4a7a30', .5, -.4, 1, 'bark');
        if (i % 2 === 0) {                                  // a hanging pod of glowing beans
          const q = t + 1.9, px = Math.sin(q) * 7.4, pz = -2 + Math.cos(q) * 7.4;
          a.box(px, y + .5, pz, .14, 1.2, .14, '#3a6a2a', 'bark'); a.box(px, y - .9, pz, .8, 1.9, .55, '#8ac83c', 'leaf', 0, q, .12);
          for (let j = 0; j < 3; j++) a.glow(px + Math.sin(q) * .3, y - .35 - j * .55, pz + Math.cos(q) * .3, .24, .34, .1, '#e8ff9a', 0, q, .12);
        }
        if (i % 3 === 1) { const q = t + 3.6; for (let j = 0; j < 8; j++) { const rr = 1.1 - j * .11; a.box(Math.sin(q) * (6 + j * .28), y + Math.cos(j * .9) * rr, -2 + Math.cos(q) * (6 + j * .28) + Math.sin(j * .9) * rr * .4, .28, .6, .28, '#a8d860', 'bark', j * .9, q, 0); } }
      }
      // the crown: enormous blossoms and leaves lost in the sky
      for (const [t, y, c] of [[.4, 50, '#ff6aa8'], [2.6, 54, '#ffb0d0'], [4.5, 47, '#ff8ac0']]) {
        const x = Math.sin(t) * 7, z = -2 + Math.cos(t) * 7;
        for (let k = 0; k < 6; k++) a.box(x + Math.sin(k * 1.047) * 2.1, y, z + Math.cos(k * 1.047) * 2.1, 1.9, .5, 2.8, k % 2 ? c : '#ffd0e4', 'cloth', -.3, k * 1.047, 0);
        a.glow(x, y + .45, z, 1.5, .7, 1.5, '#ffe27a', 0, .78, 0);
      }
      // the leaf platforms: each one a huge leaf held out on its own branch
      const held = (cx, y, cz, len, wid, yaw, root) => {
        leafShape(a, cx, y - .62, cz, len, wid, yaw, '#4a9a38', '#3c8a34', '#a8e060', 13);
        leafShape(a, cx, y - 1.06, cz, len * .72, wid * .7, yaw, '#2f7030', '#28642c', '#4a9a38', 9);
        rope(a, root, [cx, y - 1.9, cz], '#356a2c', 1.5, -2.2, 1.3, 'bark');
      };
      held(25, -6, 21, 27, 25, .8, [3, -15, 3]);
      held(-28, 14, -2, 28, 27, -1.57, [-4, 4, -2]);
      held(12, 28, -32.5, 25, 22, 2.8, [2, 17, -6]);
      held(36, 31, -30, 19, 17, 1.9, [4, 22, -5]);
      held(39, -6, -2.5, 12, 11, 1.4, [30, -13, 8]);
      held(0, -8, 37, 14, 12, .1, [0, -15, 4]);
      for (let k = 0; k < 7; k++) { const t = k / 7 * TAU; a.box(-40.5 + Math.sin(t) * 3.4, 18.1, -23 + Math.cos(t) * 3.4, 2.6, .5, 3.6, k % 2 ? '#ff6aa8' : '#ff9ac4', 'cloth', .25, t, 0); }
      rope(a, [-40.5, 18, -23], [-14, 6, -8], '#356a2c', .9, 3, 1.2, 'bark');
      // hanging vines under the high rope walk
      for (const [x, y, z] of [[-30, 14, -20], [-31, 19, -36], [-20, 22, -38], [-10, 25, -40]]) { rope(a, [x, y - 1, z], [x + 3, -19, z + 2], '#3a6a30', .55, 0, 1.6, 'bark'); leafShape(a, x + 1.2, y - 8, z + 1, 5, 3.4, x, '#3c8a34', '#4a9a38', '#a8e060', 5); }
      // the ladybird
      a.box(44.6, -5.4, -7.5, 2.2, 1, 2.6, '#e8402a', 'plain', 0, -.5, 0); a.box(44.6, -4.8, -7.5, 1.6, .4, 2, '#f8583a', 'plain', 0, -.5, 0);
      a.box(43.9, -5.5, -6.2, 1.2, .8, .7, '#1a1420', 'plain', 0, -.5, 0); for (const [u, v] of [[-.45, -.4], [.45, .1], [-.3, .6]]) a.box(44.6 + u, -4.55, -7.5 + v, .34, .08, .34, '#1a1420');
      // flush veins across the fighting leaves
      for (const [x, y, z, yaw] of [[24, -6, 22, .8], [-28, 14, -2, -1.57], [10, 28, -32, 2.8]]) {
        a.box(x, y + .002, z, .3, .014, 17, '#aee070', 'plain', 0, yaw, 0);
        for (let i = -2; i <= 2; i++) for (const e of [-1, 1]) a.box(x + Math.sin(yaw) * i * 3 + Math.cos(yaw) * e * 2.6, y - .001, z + Math.cos(yaw) * i * 3 - Math.sin(yaw) * e * 2.6, .14, .014, 5.6, '#8acc52', 'plain', 0, yaw + e * .95, 0);
      }
      // other stalks far off in the haze
      for (const [x, z, h, s] of [[-62, -58, 40, 1.4], [48, -76, 56, 1.8], [-10, -92, 30, 1.2], [70, -20, 34, 1]]) {
        for (let y = -20; y < h; y += 5) a.far(x + Math.sin(y * .2) * 2 * s, y, z, 3 * s, 5.2, 3 * s, '#5a9a68', 'bark', 0, y * .1, 0);
        for (let i = 0; i < 6; i++) { const t = i * 2.2, y = -4 + i * h / 6.5; a.far(x + Math.sin(t) * 5 * s, y, z + Math.cos(t) * 5 * s, 6 * s, .8, 8 * s, i % 2 ? '#6ab070' : '#7cc47c', 'leaf', 0, t, .15); }
      }
      for (const [x, y, z, s] of [[-34, -13, 26, 3.6], [44, -11, 40, 3], [26, -14, -26, 4], [-44, -9, -44, 3.4], [-14, -15, 44, 3]]) cloud(a, x, y, z, s, '#c8e8d0', '#f4fff0');
      a.sparkle(-40.5, 21, -23, 2, ['#ffd0e4', '#fff2a8'], .8, .3); a.sparkle(0, 30, -2, 10, ['#e8ff9a', '#ffffff'], 1.5, -.3);
    }
  };
})();

// rainbow bands laid flush along the straight parts of a ribbon path
const BOW = ['#f27c94', '#f8ae70', '#fbdf7e', '#90dc88', '#7cbcf4', '#ae98f0'];
function bands(a, p) {
  const q = .7 * p.w, sw = (p.w - .7) / 6;
  for (let i = 0; i + 1 < p.pts.length; i++) {
    const A = p.pts[i], B = p.pts[i + 1], L = Math.hypot(B[0] - A[0], B[2] - A[2]), ux = (B[0] - A[0]) / L, uz = (B[2] - A[2]) / L, yaw = Math.atan2(ux, uz);
    const fa = i > 0 ? q : 0, fb = i + 2 < p.pts.length ? q : 0, dy = B[1] - A[1];
    const len = L - fa - fb, mid = fa + len / 2, slope = len > 0 ? Math.atan2(dy, len) : 0;
    if (len <= .1) continue;
    for (let k = 0; k < 6; k++) {
      const v = (k - 2.5) * sw;
      a.glow(A[0] + ux * mid + uz * v, A[1] + dy / 2 - .002 - (k % 2) * .002, A[2] + uz * mid - ux * v, sw * .96, .012, Math.hypot(len, dy), BOW[k], -slope, yaw, 0);
    }
  }
}

/* ================= sky 3: the cloud pastures ================= */
const pastures = (() => {
  const start = deck(-23.4, -2, 40.4, 9, 8, { skin: 'pearl', look: 'cloud', hold: 'cloud' });
  const t1 = deck(-20, 0, 22, 19, 19, { skin: 'pearl', look: 'cloud', hold: 'cloud' });
  const t2 = deck(26, 10, 2, 19, 19, { skin: 'peach', look: 'cloud', hold: 'cloud' });
  const t3 = deck(-6, 22, -30, 19, 19, { skin: 'gold', look: 'cloud', hold: 'cloud' });
  const plaza = deck(22, 25, -32, 15, 15, { skin: 'gold', look: 'cloud', hold: 'cloud' });
  const bowA = path([[-10.6, 0, 22], [16, 10, 22], [24, 10, 19], [24, 10, 11.3]], 6, { skin: 'bow', way: true });
  const bowB = path([[16.6, 10, 7], [9, 11, 7], [7, 16, 31], [-4, 16, 28], [-6, 21, -2], [-6, 22, -20.7]], 5, { skin: 'bow', way: true });
  const pieces = [
    start,
    path([[-23, -2, 36.4], [-23, 0, 31.4]], 5, { skin: 'pearl', look: 'cloud' }),
    t1, bowA, t2, bowB, t3,
    ramp([3.3, 22, -32], [14.7, 25, -32], 5, { skin: 'gold', look: 'cloud', way: true }),
    plaza,
    // the milk-pail shelf and the dream hollow behind the cow
    path([[-29.4, 0, 17], [-32.6, 0, 17], [-37.3, 1.5, 10.2], [-39, 1.5, 8]], 3.6, { skin: 'pearl', look: 'cloud' }),
    disc(-39.8, 1.5, 6.8, 4.2, { skin: 'pearl', look: 'cloud', hold: 'cloud' }),
    path([[24, 10, -7.3], [24, 6, -18], [14, 1.2, -29], [11.5, 1.2, -31]], 3.6, { skin: 'peach', look: 'cloud' }),
    disc(10, 1.2, -32, 4.6, { skin: 'pearl', look: 'cloud', hold: 'cloud' })
  ];
  const fleece = [['#b9aade', '#c6b8e6', '#b0a0d8'], ['#d8cef2', '#e2daf8', '#cfc4ee'], ['#f4f0ff', '#fffaff', '#ece6fc']];
  return {
    name: 'The Cloud Pastures', line: 'Do not wake the cow. The rainbow goes right over her.',
    theme: { sky: ['#4a55c4', '#ffc4cc'], fog: [42, 125], sun: '#fff0d8', light: [.92, .82, .96], air: ['#ffffff', '#ffd0e8'], abyss: { type: 'cloud', colors: ['#8a78c4', '#d8a4d0', '#ffdce8'] } },
    floorY: -14,
    palette: { top: '#e4def4', side: '#b4a4dc', under: '#8a78bc', trim: '#ffffff', pattern: 'snow' },
    skins: {
      pearl: { top: '#fcf8ff', side: '#b0a0da', under: '#8a78bc', trim: '#ffffff', pattern: 'snow' },
      peach: { top: '#ffe6d8', side: '#d89ab4', under: '#a8749c', trim: '#fff4ec', pattern: 'snow' },
      gold: { top: '#ffe4ae', side: '#e0a488', under: '#a87488', trim: '#fffadc', pattern: 'snow' },
      bow: { top: '#f4eeff', side: '#a894e0', under: '#7a68b8', trim: '#ffffff', pattern: 'plain' }
    },
    pieces, castles: [],
    start: [-24, -2, 40], exit: [22, 25, -32],
    checkpoints: [[-24, -2, 39], [-20, 0, 22], [26, 10, 2], [7, 16, 31], [-6, 22, -30]],
    zones: [
      { x: -24, y: -2, z: 39, r: 5, yaw: null, pitch: .56, dist: 8 },
      { x: -16, y: 0, z: 17, r: 7, yaw: null, pitch: .6, dist: 8.4 },
      { x: -2, y: 20, z: -2, r: 17, h: 4, yaw: null, pitch: .98, dist: 8.6 }
    ],
    marks: { cow: [2, 8, -4] },
    terraces: [terrace('t1', t1), terrace('t2', t2), terrace('t3', t3)],
    gates: [{ id: 'g1', x: -10.3, y: 0, z: 22, w: 6, yaw: PI / 2, after: 't1' }, { id: 'g2', x: 16.2, y: 10, z: 7, w: 5, yaw: PI / 2, after: 't2' }],
    secrets: [[-39.8, 1.5, 6.8], [10, 1.2, -32]],
    cast: 'sleeper',
    hazard: ['gust', { name: 'SNORE', color: '#ffd0e8' }],
    arrive: { style: 'rise', name: 'The giant leaf', prop: giantLeaf },
    leave: { style: 'sail', name: 'The kite', hint: 'Climb onto the kite', prop: kite },
    art(a) {
      wayfire(a, pieces);
      bands(a, bowA); bands(a, bowB);
      // where the rainbows come down to rest
      for (const [x, y, z] of [[16, 10, 22], [7, 16, 31], [-4, 16, 28], [-6, 21, -2], [9, 11, 7]]) cloud(a, x, y - 2.6, z, 2.2, '#c4b0e8', '#f0e8ff');
      // soft rings pressed into the cloud floors
      for (const [x, y, z, c, d] of [[-20, 0, 22, '#e8b8e0', '#b8c4f8'], [26, 10, 2, '#f8a8b8', '#ffd8a0'], [-6, 22, -30, '#f0b878', '#fff0b0']]) { inlay(a, x, y, z, 7.4, c, 36, .34); inlay(a, x, y, z, 6.6, d, 32, .2); inlay(a, x, y, z, 1.6, c, 12, .34); }
      // the sleeping cloud-cow: a vast body that breathes
      const breathe = a.group(3, -6, -5, (b, l) => {
        const lump = (x, y, z, w, h, d, i) => { const k = y < 5 ? 0 : y < 9.5 ? 1 : 2; l.box(x, y, z, w, h, d, fleece[k][i % 3]); };
        lump(0, 6.2, 0, 19, 10, 11, 0); lump(0, 6, 0, 21, 7.6, 9, 1); lump(0, 5.8, 0, 17, 8, 13.2, 2); lump(-1, 11.6, 0, 14, 1.6, 8, 0); lump(-2, 12.6, -.4, 8, 1, 5.6, 1);
        for (let i = 0; i < 30; i++) { const t = i * 2.4, v = (i % 5) / 5; lump(Math.cos(t) * (9.4 - v * 3), 4 + v * 8, Math.sin(t) * (5.8 - v * 1.6), 3.4, 2.4, 3, i); }
        for (const [x, y, z, w, h, d] of [[-5, 9.2, 5.7, 5.4, 3.6, 1.6], [3.5, 6.4, 6.3, 4.2, 3.4, 1], [6.5, 11.4, 1.5, 4.6, 1.3, 4], [-4, 12.4, -2.6, 3.6, .9, 3], [8.9, 7.6, -2, 1.6, 4, 4.6]]) b.box(x, y, z, w, h, d, '#8a6ab8', 'fur', 0, .3, 0);
        for (let i = 0; i < 9; i++) b.box(10.6 + i * .55, 7 - i * .55 + Math.sin(i * .8) * .5, -.4 + i * .25, 1, 1, 1, i % 2 ? '#e2dcf8' : '#cfc4ee', 'snow', 0, i * .4, 0);
        b.box(15.8, 2.4, 2, 2.4, 2.4, 2.4, '#8a6ab8', 'fur', 0, .5, 0);
        for (const [x, z] of [[-7, 5.6], [5, 6.2]]) { b.box(x, 1.6, z, 3.4, 2.4, 3.8, '#e2dcf8', 'snow', 0, .2, 0); b.box(x - .4, 1.1, z + 2.4, 2.4, 1.5, 1.4, '#6a5890', 'stone', 0, .2, 0); }
      });
      a.anim((dt, t) => { const k = Math.sin(t * .8); breathe.scale.set(1 + k * .008, 1 + k * .025, 1 + k * .012); });
      // her great head, chin on a pillow, facing the way in
      const hx = -9, hz = 3.5;
      a.glow(hx, .6, hz, 8, 7, 7, '#e8e2fa', 0, -.35, 0); a.glow(hx - .2, 4.4, hz - .2, 6.4, 1.2, 5.6, '#fbf8ff', 0, -.35, 0);
      const f = (u, y, n, w, h, d, c, k = 'plain', rz = 0) => a.box(hx + u * .94 - n * .343, y, hz + u * .343 + n * .94, w, h, d, c, k, 0, -.35, rz);
      f(0, -1.6, 4.1, 6.4, 3.4, 2, '#f4a8c0', 'snow'); for (const e of [-1, 1]) { f(e * 1.4, -1.2, 5.15, 1, .8, .14, '#8a4a70'); f(e * 2.1, 2.3, 3.58, 1.7, .22, .14, '#4a3a70'); for (let k = -1; k <= 1; k++) f(e * 2.1 + k * .6, 1.95, 3.56, .16, .5, .12, '#4a3a70', 'plain', k * .3); f(e * 2.9, .7, 3.52, 1, .5, .1, '#ffb0c8'); }
      f(0, -2.7, 5.14, 2.4, .2, .14, '#8a4a70'); f(-1.3, 3.4, 3.56, 2.2, 1.5, .1, '#8a6ab8', 'fur', .3);
      for (const e of [-1, 1]) { f(e * 5, 2.4, .6, 2.8, 1.3, 1.6, '#cfc4ee', 'snow', e * -.45); f(e * 5.1, 2.3, 1.45, 1.9, .7, .14, '#f4a8c0', 'snow', e * -.45); f(e * 2.6, 5.4, -.4, 1.1, 1.8, 1.1, '#ffd87a', 'bone', e * -.35); f(e * 3.3, 6.8, -.4, .8, 1.4, .8, '#ffc04a', 'bone', e * -.8); }
      f(0, -4.1, 3.3, 1.7, 1.6, 1.2, '#d89a3a', 'metal'); f(0, -5.1, 3.3, 2.2, .5, 1.5, '#ffc04a', 'metal'); f(0, -3.1, 3.3, 3.6, .4, .8, '#e8485a', 'cloth');
      // her bed of cloud
      for (let i = 0; i < 26; i++) { const t = i / 26 * TAU; cloud(a, 1 + Math.cos(t) * (14.5 + (i % 3)), -6.6 + (i % 4) * .3, -4 + Math.sin(t) * (10 + (i % 2) * 1.6), 2.7, '#b49cdc', '#e8defc'); }
      for (let x = -10; x <= 12; x += 7) for (let z = -9; z <= 2; z += 5.5) cloud(a, x, -7.6, z, 3.8, '#a890d4', '#d8ccf4');
      // dreams floating up
      const zs = [0, 1, 2].map(() => a.group(-10, 6, 6, (b, l) => { l.box(0, .7, 0, 1.5, .28, .28, '#fff0f8'); l.box(0, -.7, 0, 1.5, .28, .28, '#fff0f8'); l.box(0, 0, 0, 1.9, .28, .26, '#ffd0e8', 'plain', 0, 0, .75); }));
      a.anim((dt, t) => zs.forEach((z, i) => { const u = (t * .16 + i / 3) % 1; z.position.set(-10 - u * 7, 6 + u * 9, 6 + u * 2); z.scale.setScalar(.35 + Math.sin(u * PI) * .8); z.rotation.z = Math.sin(t + i * 2) * .2; }));
      // a milk pail on the far shelf's edge, and little cloud sheep grazing on distant shelves
      cloud(a, -43.5, -2, 2, 2.6, '#b49cdc', '#e8defc'); a.box(-45.2, 1.7, 3.2, 1.6, 2, 1.6, '#c8d0e8', 'metal', 0, .5, 0); a.box(-45.2, 2.8, 3.2, 1.9, .24, 1.9, '#8a94b8', 'metal', 0, .5, 0); a.glow(-45.2, 3, 3.2, 1.3, .2, 1.3, '#ffffff', 0, .5, 0);
      for (const [x, y, z, s, face] of [[-38, 6, -26, 1, 1], [-30, 14, -46, 1.3, -1], [44, 2, -22, 1, -1], [40, 17, -44, 1.2, 1]]) {
        cloud(a, x, y - 1.4 * s, z, 3 * s, '#b49cdc', '#ecdcf8');
        a.glow(x, y + 1.3 * s, z, 2.8 * s, 2 * s, 2 * s, '#efeaff'); a.glow(x, y + 2.35 * s, z, 2 * s, .6 * s, 1.5 * s, '#fffaff');
        a.box(x + face * 1.7 * s, y + 1.7 * s, z, 1.1 * s, 1.2 * s, 1.1 * s, '#6a5890', 'fur'); for (const e of [-1, 1]) { a.glow(x + face * 2.28 * s, y + 1.9 * s, z + e * .25 * s, .06, .16 * s, .2 * s, '#ffffff'); a.box(x + e * .8 * s, y + .1 * s, z, .34 * s, .9 * s, .34 * s, '#6a5890', 'fur'); }
      }
      // tall cloud towers framing the far side
      for (const [x, z, h, c] of [[-58, -60, 26, '#d8c4f0'], [-24, -82, 34, '#f0ccd8'], [30, -78, 24, '#ffd8c4'], [62, -44, 30, '#e8c8ec'], [-66, -12, 20, '#c8b8ec'], [66, 16, 18, '#f4ccd8']]) {
        for (let k = 0; k < 5; k++) { const w = 16 - k * 2.4; a.glow(x + (k % 2) * 2, -14 + k * h / 5 + h / 10, z, w, h / 5 + .4, w * .8, k % 2 ? c : '#f8ecfc', 0, k * .5, 0); a.glow(x - (k % 2) * 3, -14 + k * h / 5 + h / 5, z + 1, w * .6, h / 6, w * .9, k % 2 ? '#ffffff' : c, 0, k * 1.1, 0); }
      }
      a.sparkle(0, 14, -4, 14, ['#fff2a8', '#ffffff', '#ffd0e8'], 2.4, .15); a.sparkle(10, 4, -32, 3, ['#ffd0e8', '#b8a0ff'], 1, .4);
    }
  };
})();

// a toothed wheel flat in the local y-z plane (its axle points along x)
function cog(b, r, teeth, c1, c2, thick = 1) {
  for (let i = 0; i < teeth; i++) {
    const t = i / teeth * TAU;
    b.box(0, Math.sin(t) * r, Math.cos(t) * r, thick, r * .24, r * TAU / teeth * .55, c1, 'metal', -t, 0, 0);
    b.box(.02 * (i % 2), Math.sin(t) * r * .84, Math.cos(t) * r * .84, thick * .8, r * .2, r * TAU / teeth + .08, c2, 'metal', -t - PI / 2, 0, 0);
  }
  for (let k = 0; k < 4; k++) b.box(.03 * k, 0, 0, thick * .5, r * 1.6, r * .16, c1, 'metal', k * PI / 4, 0, 0);
  b.box(0, 0, 0, thick * 1.3, r * .42, r * .42, c2, 'metal', PI / 4, 0, 0);
}

/* ================= sky 4: the weather works ================= */
const works = (() => {
  const start = deck(0, 0, 39.5, 8, 9, { skin: 'steel' });
  const t1 = deck(0, 0, 28, 22, 18, { skin: 'plate' });
  const t2 = deck(-28, 10, 0, 19, 19, { skin: 'copper' });
  const t3 = deck(28, 20, 0, 19, 19, { skin: 'brass' });
  const plaza = deck(28, 24, -30, 15, 15, { skin: 'brass' });
  const pieces = [
    start, t1,
    ramp([0, 0, 19.2], [0, 0, 15], 5, { skin: 'steel', way: true }),
    helix(0, 0, 15, 5, 0, 10, 0, PI * 1.25, { skin: 'steel', look: 'bridge', way: true }),
    path([[-10.6, 10, -10.6], [-15, 10, -5.8], [-18.7, 10, -5.8]], 5, { skin: 'copper', way: true }),
    t2,
    path([[-18.7, 10, 5.8], [-15, 10, 5.8], [-10.6, 10, 10.6]], 5, { skin: 'copper', way: true }),
    helix(0, 0, 15, 5, 10, 20, PI * 1.75, PI * .75, { skin: 'brass', look: 'stairs', way: true }),
    ramp([15, 20, 0], [18.7, 20, 0], 5, { skin: 'brass', way: true }),
    t3,
    path([[28, 20, -9.3], [28, 24, -22.7]], 5, { skin: 'brass', look: 'stairs', way: true }),
    plaza,
    // the gauge gallery and the boiler cellar
    path([[0, 8.4, -17.45], [0, 8.4, -27]], 3.4, { skin: 'steel', look: 'bridge' }),
    disc(0, 8.4, -30.5, 4.4, { skin: 'copper' }),
    ramp([-10.8, 0, 31], [-27.5, -8, 31], 4, { skin: 'steel', look: 'stairs' }),
    deck(-31.2, -8, 31, 8, 9, { skin: 'plate' })
  ];
  const brass = ['#d8a24a', '#b9802f', '#e8ba62'], copper = ['#b86a48', '#98503a', '#cc8058'];
  return {
    name: 'The Weather Works', line: 'The rain is in there somewhere. So is a great deal of plumbing.',
    theme: { sky: ['#232c62', '#f4ae74'], fog: [42, 125], sun: '#ffd890', light: [.86, .74, .62], air: ['#ffe0a0', '#a8f0ff'], abyss: { type: 'cloud', colors: ['#3c3c66', '#7a6488', '#d4a4a0'] } },
    floorY: -16,
    palette: { top: '#7a98a0', side: '#4a5a6a', under: '#323c4c', trim: '#f0c464', pattern: 'metal' },
    skins: {
      steel: { top: '#84a4ac', side: '#4c5e70', under: '#32404e', trim: '#e8bc60', pattern: 'metal' },
      plate: { top: '#90acac', side: '#54687a', under: '#384656', trim: '#f0c868', pattern: 'metal' },
      copper: { top: '#c88a66', side: '#8a5040', under: '#5a342e', trim: '#8ee0d0', pattern: 'metal' },
      brass: { top: '#dcb060', side: '#96682c', under: '#60401e', trim: '#fff0b0', pattern: 'metal' }
    },
    pieces, castles: [],
    start: [0, 0, 41], exit: [28, 24, -30],
    checkpoints: [[0, 0, 40], [0, 0, 28], [-28, 10, 0], [-10.6, 10, 10.6], [28, 20, 0]],
    zones: [
      { x: 0, y: 0, z: 38, r: 6, yaw: null, pitch: .55, dist: 8 },
      { x: 0, y: 0, z: 24, r: 6, yaw: null, pitch: .44, dist: 9 },
      { x: 0, y: 4.5, z: 0, r: 17.8, h: 4.9, yaw: 'path', pitch: .8, dist: 7.6 },
      { x: 0, y: 15.5, z: 0, r: 17.8, h: 4.9, yaw: 'path', pitch: .82, dist: 7.6 }
    ],
    marks: { machine: [0, 14, 0] },
    terraces: [terrace('t1', t1), terrace('t2', t2), terrace('t3', t3)],
    gates: [{ id: 'g1', x: 0, y: 0, z: 18.1, w: 5, yaw: 0, after: 't1' }, { id: 'g2', x: -17.4, y: 10, z: 5.8, w: 5, yaw: PI / 2, after: 't2' }],
    secrets: [[0, 8.4, -30.5], [-31.2, -8, 31]],
    cast: 'clock',
    hazard: ['sweep', { color: '#ffd27a', name: 'THE HOUR HAND', look: 'hand' }],
    arrive: { style: 'sail', name: 'The kite', prop: kite },
    leave: { style: 'launch', name: 'The hammer piston', hint: 'Stand on the piston', prop: piston },
    art(a) {
      wayfire(a, pieces);
      // the engine stack under the boiler
      for (let y = -18, i = 0; y < 2; y += 4, i++) { drum(a, 0, 0, y, y + 4.05, 6.4 + (i % 2) * .5, i % 2 ? '#3e4a5e' : '#4a586c', 'metal', i * .13); drum(a, 0, 0, y + 3.5, y + 4.3, 7.4, brass[i % 3], 'metal'); }
      // the brass boiler: a great riveted globe
      const girth = [[2, 6.4], [3.5, 8.4], [5.5, 9.8], [8, 10.6], [11, 10.9], [14, 10.6], [16.5, 9.8], [18.5, 8.4], [20, 6.6], [21.2, 4.4]];
      for (let i = 0; i + 1 < girth.length; i++) drum(a, 0, 0, girth[i][0], girth[i + 1][0] + .03, (girth[i][1] + girth[i + 1][1]) / 2, (i % 3 === 1 ? copper : brass)[i % 3], 'metal', (i % 2) * .26);
      for (const [y, r] of [[5.5, 10.05], [11, 11.05], [16.5, 10.05]]) { drum(a, 0, 0, y - .22, y + .22, r, '#6a4a24', 'metal'); for (let k = 0; k < 24; k++) { const t = k / 24 * TAU; a.box(Math.sin(t) * (r + .12), y, Math.cos(t) * (r + .12), .24, .24, .18, '#ffe49a', 'metal', 0, t, 0); } }
      // round port windows, lit from inside
      for (let k = 0; k < 8; k++) {
        const t = k * PI / 4 + PI / 8;
        for (const [y, r, s] of [[8, 10.75, 1.5], [14, 10.75, 1.2]]) {
          const x = Math.sin(t) * r, z = Math.cos(t) * r;
          a.box(x, y, z, s + .5, s + .5, .3, '#6a4a24', 'metal', 0, t, 0); a.box(x, y, z, s + .5, s + .5, .26, '#6a4a24', 'metal', 0, t, PI / 4);
          a.glow(Math.sin(t) * (r + .17), y, Math.cos(t) * (r + .17), s, s, .05, k % 2 ? '#8ae8ff' : '#c8f4ff', 0, t, 0); a.box(Math.sin(t) * (r + .2), y, Math.cos(t) * (r + .2), .1, s, .04, '#6a4a24', 'metal', 0, t, 0); a.box(Math.sin(t) * (r + .2), y, Math.cos(t) * (r + .2), s, .1, .04, '#6a4a24', 'metal', 0, t, 0);
        }
      }
      // the great barometer, facing the way in
      for (let k = 0; k < 6; k++) a.box(0, 11, 11.15 - k * .004, 2.3, 8.6, .5, '#8a5a28', 'metal', 0, 0, k * PI / 6);
      for (let k = 0; k < 6; k++) a.box(0, 11, 11.34 - k * .003, 1.95, 7.4, .3, '#fff0cc', 'plain', 0, 0, k * PI / 6);
      for (let i = 0; i < 13; i++) { const t = -2.2 + i * .367, c = i < 4 ? '#3a8ac8' : i > 8 ? '#d8603a' : '#6a5a4a'; a.box(Math.sin(t) * 3.1, 11 + Math.cos(t) * 3.1, 11.53, .18, i % 3 ? .5 : .85, .06, c, 'plain', 0, 0, -t); }
      const needle = a.group(0, 11, 11.66, (b, l) => { b.box(0, 1.2, 0, .24, 3.1, .08, '#c8302a', 'metal'); b.box(0, -.6, 0, .5, .9, .08, '#c8302a', 'metal'); b.box(0, 0, .06, .8, .8, .12, '#d8a24a', 'metal', 0, 0, PI / 4); l.box(0, 2.75, 0, .42, .42, .06, '#ff7a4a', 'plain', 0, 0, PI / 4); });
      a.anim((dt, t) => { needle.rotation.z = -1.5 + Math.sin(t * .35) * .5 + Math.sin(t * 7) * .03; });
      // two great cogs turning on the flanks
      for (const e of [-1, 1]) {
        a.box(e * 10.5, 9, -.6, 1.2, 1.4, 1.4, '#6a4a24', 'metal');
        const wheel = a.group(e * 11.15, 9, -.6, b => cog(b, 3.1, 13, '#98a4b4', '#c8a050', .6));
        const pinion = a.group(e * 10.9, 4.6, 2.2, b => cog(b, 1.8, 9, '#c8805a', '#e8ba62', .55));
        a.anim(dt => { wheel.rotation.x += dt * .35 * e; pinion.rotation.x -= dt * .55 * e; });
      }
      // smokestacks, cloud horns, the spinning cups and the lightning rod
      for (const [x, z, h] of [[-4, -3, 8], [4.5, -2, 6], [0, -5.5, 10]]) { a.box(x, 20 + h / 2, z, 1.7, h, 1.7, '#3e4a5e', 'metal'); a.box(x, 20 + h / 2, z, 1.64, h - .1, 1.64, '#4a586c', 'metal', 0, PI / 4, 0); for (const y of [20 + h * .45, 20 + h]) a.box(x, y, z, 2.2, .45, 2.2, '#d8a24a', 'metal', 0, PI / 8, 0); a.smoke(x, 20.6 + h, z, ['#fff4e8', '#e8d8e8', '#c8f4ff'], 2); }
      for (let k = 0; k < 4; k++) { const t = k * PI / 2 + PI / 4, s = Math.sin(t), c = Math.cos(t); for (let i = 0; i < 3; i++) a.box(s * (8.9 + i * .9), 17.6 + i * .25, c * (8.9 + i * .9), 1 + i * .75, 1 + i * .75, 1, brass[i], 'metal', 0, t, 0); a.glow(s * 11.3, 18.1, c * 11.3, 1.7, 1.7, .1, '#2a3050', 0, t, 0); a.smoke(s * 11.7, 18.3, c * 11.7, ['#ffffff', '#dff4ff'], 1.2); }
      a.box(0, 26.5, 0, .7, 10.6, .7, '#8a6a30', 'metal'); a.box(0, 31.8, 0, 1.6, .3, 1.6, '#d8a24a', 'metal', 0, PI / 4, 0); a.box(0, 34.5, 0, .2, 5, .2, '#c8ccd8', 'metal'); a.glow(0, 37.2, 0, .8, .8, .8, '#8ae8ff', PI / 4, PI / 4, 0);
      const cups = a.group(0, 29.6, 0, (b, l) => { for (let k = 0; k < 3; k++) { const t = k * TAU / 3, x = Math.sin(t) * 3.4, z = Math.cos(t) * 3.4; b.box(x / 2, 0, z / 2, .24, .24, 3.4, '#c8ccd8', 'metal', 0, t, 0); b.box(x, 0, z, 1.5, 1.1, 1.1, '#c8805a', 'metal', 0, t, 0); l.box(x + Math.cos(t) * .77, 0, z - Math.sin(t) * .77, .06, .8, .8, '#2a3050', 'plain', 0, t, 0); } });
      a.anim(dt => { cups.rotation.y += dt * 1.9; });
      // feed pipes running from the engine out to each tier
      const pipe = (p, q, t) => { rope(a, p, q, '#b86a48', t, 0, 2.2, 'metal'); for (const u of [.3, .7]) a.box(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u, t * 1.5, t * 1.5, t * 1.5, '#e8ba62', 'metal', 0, .78, 0); };
      pipe([0, -9, 6], [0, -9, 27], 1.5); pipe([-6, -7, 0], [-27, -7, 0], 1.5); pipe([6, -5, 0], [27, -5, 0], 1.5); pipe([4, -11, -5], [27, -11, -29], 1.3); pipe([-5, -12.5, 5], [-30, -12.5, 30], 1.3);
      // girder pylons holding the decks over the storm
      const pylon = (x, z, w, top) => {
        for (const e of [-1, 1]) for (const f of [-1, 1]) a.box(x + e * w / 2, (top - 18) / 2, z + f * w / 2, .8, top + 18, .8, '#3e4a5e', 'metal');
        for (let y = top - 1; y > -16; y -= 4) { for (const e of [-1, 1]) { a.box(x, y, z + e * w / 2, w + .8, .5, .5, '#b9802f', 'metal'); a.box(x + e * w / 2, y, z, .5, .5, w + .8, '#b9802f', 'metal'); a.box(x, y - 2, z + e * (w / 2 + .05), Math.hypot(w, 4), .28, .28, '#4a586c', 'metal', 0, 0, Math.atan2(4, w) * (e)); a.box(x + e * (w / 2 + .05), y - 2, z, .28, .28, Math.hypot(w, 4), '#4a586c', 'metal', Math.atan2(4, w) * e, 0, 0); } }
        a.box(x, top - .3, z, w + 2.4, .6, w + 2.4, '#323c4c', 'metal');
      };
      pylon(0, 28, 9, -.65); pylon(-28, 0, 9, 9.35); pylon(28, 0, 9, 19.35); pylon(28, -30, 8, 23.35); pylon(0, 39.5, 4, -.65); pylon(-31.2, 31, 4.5, -8.65); pylon(0, -30.5, 3.4, 7.75);
      // floor plating: a compass of rivets on each work floor
      for (const [x, y, z, c] of [[0, 0, 28, '#f0c464'], [-28, 10, 0, '#8ee0d0'], [28, 20, 0, '#fff0b0']]) {
        inlay(a, x, y, z, 6.8, c, 32, .24); inlay(a, x, y, z, 3, c, 18, .18);
        for (let k = 0; k < 4; k++) a.box(x + Math.sin(k * PI / 2) * 4.9, y + .004, z + Math.cos(k * PI / 2) * 4.9, .2, .016, 3.4, c, 'metal', 0, k * PI / 2, 0);
      }
      // signal lamps at the corners of the launch deck
      for (const e of [-1, 1]) { a.box(28 + e * 7.9, 25.2, -37.9, .4, 2.6, .4, '#8a6a30', 'metal'); a.glow(28 + e * 7.9, 26.8, -37.9, .7, .7, .7, '#8ae8ff', 0, PI / 4, 0); }
      // storm heads below, flickering
      for (const [x, y, z, s2] of [[-34, -13, -30, 4.4], [30, -12, 34, 3.6], [42, -14, -6, 4], [-42, -11, 12, 3.4], [6, -14, -42, 4.6]]) cloud(a, x, y, z, s2, '#5a5480', '#9a86a8');
      const bolts = [[-30, -12, -26], [33, -11, 30], [6, -13, -38]].map(([x, y, z]) => a.group(x, y, z, (b, l) => { [[0, 0, .5], [.5, -1.2, -.6], [-.1, -2.3, .5]].forEach(([u, v, r]) => l.box(u, v, 0, .3, 1.6, .3, '#d8f8ff', 'plain', 0, 0, r)); }));
      a.anim((dt, t) => bolts.forEach((g, i) => { g.visible = Math.sin(t * 1.7 + i * 2.4) > .93 || Math.sin(t * 2.9 + i) > .97; }));
      a.sparkle(0, 37, 0, 1.5, ['#8ae8ff', '#ffffff'], 2, -.6);
    }
  };
})();

// the cloud bed a building stands on: tiers of soft blocks tapering down into the sea of cloud
function cloudbed(a, x, z, w, d, top, bottom) {
  const tones = ['#d8cef4', '#c4b6e8', '#b0a0da'];
  let y = top;
  for (let i = 0; i < 3 && y > bottom; i++) {
    const h = (top - bottom) * [.22, .36, .42][i], k = i * Math.min(w, d) * .13;
    a.glow(x, y - h / 2, z, w - k * 2 - .5, h + .04, d - k * 2 - .5, tones[i], 0, 0, 0);
    const n = Math.round((w + d) / 7);
    for (let j = 0; j < n; j++) {
      const s = a.rr(2, 3.6), side = j % 2, e = (j >> 1) % 2 ? 1 : -1, u = (j + .5) / n - .5;
      a.glow(x + (side ? e * (w / 2 - k - s * .25) : u * (w - k * 2)), y - a.rr(.5, .9) * h, z + (side ? u * (d - k * 2) : e * (d / 2 - k - s * .25)), s, s * .8, s, tones[i] , 0, a.rr(0, 1.5), 0);
    }
    y -= h;
  }
}

/* ================= sky 5: the cloud castle ================= */
const castle = (() => {
  const start = deck(0, 0, 39.5, 8, 10, { skin: 'court' });
  const t1 = deck(0, 0, 26, 22, 18, { skin: 'meadow' });
  const t2 = deck(0, 0, -8.5, 22, 23, { skin: 'court' });
  const t3 = { x: 0, y: 19, z: -31, w: 20, d: 20 };            // the roof of the keep
  const plaza = deck(27, 23, -31, 15, 15, { skin: 'gilt' });
  const pieces = [
    start, t1,
    deck(0, 0, 5.95, 4, 6.1, { skin: 'court' }),             // the floor of the gate passage
    t2,
    path([[10.8, 0, -17.9], [17, 0, -17.9], [17, 9, 6.2], [5.9, 9, 6.2]], 4.2, { skin: 'timber', look: 'plank', way: true }),
    path([[-5.9, 9, 6], [-16.3, 9, 6]], 4.5, { skin: 'timber', look: 'plank', way: true }),
    helix(-23, 6, 6.8, 4.5, 9, 19, PI / 2, PI * 2.5, { skin: 'court', look: 'stairs', way: true }),
    path([[-23, 19, -.8], [-23, 19, -31], [-10.9, 19, -31]], 5, { skin: 'court', look: 'bridge', way: true, hold: 'pillar' }),
    ramp([10.9, 19, -31], [19.6, 23, -31], 5, { skin: 'gilt', look: 'stairs', way: true }),
    plaza,
    // the fallen star's garden and the watch ledge
    path([[-10.9, 0, 32], [-16.5, 0, 32], [-23.7, -2, 32]], 3.6, { skin: 'timber', look: 'plank' }),
    deck(-28, -2, 33, 9, 10, { skin: 'meadow', look: 'cloud', hold: 'cloud' }),
    path([[-31.8, 12.9, 6], [-37.5, 12.9, 6]], 3.4, { skin: 'timber', look: 'plank', hold: 'pillar' }),
    disc(-39.5, 12.9, 6, 4, { skin: 'court', hold: 'pillar' })
  ];
  const C = 'cloud';
  return {
    name: 'The Cloud Castle', line: 'The landlord’s own front door. It is rude to knock.',
    theme: { sky: ['#3656c8', '#ffd2bc'], fog: [44, 130], sun: '#fff4dc', light: [.94, .88, .96], air: ['#ffffff', '#ffe0c8'], abyss: { type: 'cloud', colors: ['#8c92d8', '#c8bce8', '#fff0f0'] } },
    floorY: -16,
    palette: { top: '#dcd6ee', side: '#b6b0da', under: '#8a84b8', trim: '#ffffff', pattern: 'stone' },
    skins: {
      court: { top: '#e4def0', side: '#b8b2dc', under: '#8a84b8', trim: '#ffffff', pattern: 'stone' },
      meadow: { top: '#f4f0ff', side: '#c4b8e8', under: '#9a8cc8', trim: '#ffffff', pattern: 'snow' },
      timber: { top: '#cc9668', side: '#96684a', under: '#684632', trim: '#f4d098', pattern: 'wood' },
      gilt: { top: '#f8d896', side: '#d0a070', under: '#9a7060', trim: '#fff6d0', pattern: 'stone' }
    },
    pieces,
    castles: [
      { part: 'drawbridge', x: 0, y: 0, z: 13, yaw: 0, len: 8, w: 5, style: C, posts: false },
      { part: 'gatehouse', x: 0, y: 0, z: 6, yaw: 0, h: 9, style: C, openings: [{ x: 0, w: 4.6, side: 'left' }, { x: 0, w: 4.6, side: 'right' }] },
      { part: 'wall', x: 11.5, y: 0, z: 6, yaw: 0, len: 11, h: 9, style: C, openings: [{ x: 0, w: 11, side: 1 }, { x: 0, w: 11, side: -1 }] },
      { part: 'wall', x: -10.2, y: 0, z: 6, yaw: 0, len: 8, h: 9, style: C, openings: [{ x: 0, w: 8, side: 1 }, { x: 0, w: 8, side: -1 }] },
      { part: 'keep', x: 0, y: 0, z: -31, yaw: 0, w: 22, d: 22, h: 19, top: 'walk', style: C },
      { part: 'tower', x: -23, y: 0, z: 6, r: 4, h: 25.5, roof: 'cone', style: C },
      { part: 'tower', x: 25, y: 0, z: 6, r: 4, h: 15, roof: 'dome', style: C },
      { part: 'tower', x: -14.6, y: 0, z: -21, r: 2.8, h: 12, roof: 'cone', style: C },
      { part: 'wall', x: -12.75, y: 0, z: -9, yaw: PI / 2, len: 16, h: 4.5, walk: false, style: C },
      { part: 'wall', x: 12.75, y: 0, z: -6, yaw: -PI / 2, len: 14, h: 4.5, walk: false, style: C }
    ],
    start: [0, 0, 41], exit: [27, 23, -31],
    checkpoints: [[0, 0, 40], [0, 0, 26], [0, 0, -8], [-14, 9, 6], [0, 19, -31]],
    zones: [
      { x: 0, y: 0, z: 39, r: 6, yaw: null, pitch: .5, dist: 8.6 },
      { x: 0, y: 0, z: 21, r: 6, yaw: null, pitch: .46, dist: 9 },
      { x: 0, y: 0, z: 5, r: 5, h: 2, yaw: null, pitch: .62, dist: 6 },
      { x: -23, y: 14, z: 6, r: 9.4, h: 5.2, yaw: 'path', pitch: .86, dist: 7.6 }
    ],
    marks: { keep: [0, 19, -31] },
    terraces: [terrace('t1', t1), terrace('t2', t2), terrace('t3', t3)],
    gates: [{ id: 'g1', x: 0, y: 0, z: 6, w: 4, yaw: 0, after: 't1' }, { id: 'g2', x: 13.4, y: 0, z: -17.9, w: 4.2, yaw: PI / 2, after: 't2' }],
    secrets: [[-28, -2, 33], [-39.5, 12.9, 6]],
    cast: 'charge',
    hazard: ['rain', { color: '#bfe8ff', name: 'HAILSTONES', fx: 'ice' }],
    arrive: { style: 'launch', name: 'The hammer piston', prop: piston },
    leave: { style: 'rise', name: 'The bell rope', hint: 'Pull the bell rope', prop: bellRope },
    art(a) {
      wayfire(a, pieces);
      cloudbed(a, 0, 26, 24, 20, -.64, -17); cloudbed(a, 0, 39.5, 10, 11, -.66, -17); cloudbed(a, 0, -8.5, 30, 25, -.7, -17);
      cloudbed(a, 0, -31, 25, 25, -.05, -17); cloudbed(a, 0, 6, 16, 9, -.68, -17); cloudbed(a, 17, -6, 7, 28, -.72, -17);
      for (const [x, z, r] of [[-23, 6, 11], [25, 6, 11], [-14.6, -21, 8]]) cloudbed(a, x, z, r, r, -.06, -17);
      cloudbed(a, 11.5, 6, 12, 6, -.08, -17); cloudbed(a, -10.2, 6, 9, 6, -.1, -17);
      // the moat of sky under the drawbridge is left open; puffs drift in it
      for (const [x, y, z, s] of [[-9, -9, 13, 2], [9, -11, 14, 2.6], [1, -13, 12, 3]]) cloud(a, x, y, z, s, '#b4a8e4', '#f0e8ff');
      // a pale star lies where it fell, in the back of its garden
      for (let k = 0; k < 5; k++) { const t = k * TAU / 5; a.glow(-30 + Math.sin(t) * .9, -.5 + Math.cos(t) * .9, 39.2, .5, 1.5, .3, '#fff2a0', 0, 0, -t); }
      a.glow(-30, -.5, 39.25, 1.2, 1.2, .34, '#fffbe0', 0, 0, PI / 4); a.sparkle(-28, 0, 36, 2.5, ['#fff2a0', '#ffffff'], 1.2, .5);
      a.box(-30, -1.7, 39.4, 2.4, .6, 1, '#c4b8e8', 'snow');
      // a brass spyglass on the watch ledge, aimed at the storm
      a.box(-43.8, 13.4, 3.6, .3, 2.2, .3, '#8a6a30', 'metal'); a.box(-44.1, 14.7, 3.2, .5, .5, 1.9, '#d8a83a', 'metal', .3, .7, 0); a.box(-44.75, 15, 2.45, .66, .66, .34, '#8a6a30', 'metal', .3, .7, 0);
      // the carpet rolled out to the door, and banners of cloud-light over the court
      a.box(0, .004, -16, 3, .014, 7.6, '#c8506a', 'cloth'); for (const e of [-1, 1]) a.box(e * 1.66, .006, -16, .24, .016, 7.6, '#ffd66a', 'cloth');
      inlay(a, 0, 0, -8, 6.4, '#a89cd8', 36, .34); inlay(a, 0, 0, -8, 5.6, '#ffd66a', 32, .12); inlay(a, 0, 0, 26, 6.6, '#c8b8f0', 36, .3);
      for (let k = 0; k < 8; k++) a.box(Math.sin(k * PI / 4) * 3, .005, -8 + Math.cos(k * PI / 4) * 3, .3, .014, 4.4 - (k % 2) * 1.8, '#a89cd8', 'plain', 0, k * PI / 4, 0);
      // the landlord's seal set into the keep roof: a sun over a locked drop
      inlay(a, 0, 19, -31, 7.6, '#a89cd8', 40, .36); inlay(a, 0, 19, -31, 6.6, '#ffd66a', 36, .14);
      for (let k = 0; k < 12; k++) a.box(Math.sin(k * PI / 6) * 5.4, 19.004, -31 + Math.cos(k * PI / 6) * 5.4, .34, .014, 1.6 - (k % 2) * .7, '#ffd66a', 'plain', 0, k * PI / 6, 0);
      for (const [dz, w] of [[-2.2, .5], [-1.4, 1.2], [-.6, 2], [.2, 2.8], [1, 2.8], [1.8, 2.2], [2.5, 1.2]]) a.box(0, 19.004, -31 + dz, w, .016, .82, '#7a94d8');
      a.box(0, 19.012, -30.3, .5, .016, .5, '#ffd66a', 'plain', 0, PI / 4, 0); a.box(0, 19.012, -29.7, .24, .016, .9, '#ffd66a');
      // a gilded frame for the bell on the launch roof
      pillar(a, 27, -31, 8.2, 22.34, -16, ['#e4def0', '#c4bce4', '#a8a0d0'], { taper: .9 });
      for (const e of [-1, 1]) { a.box(27 + e * 2.6, 29.4, -38.9, .6, 13, .6, '#d8a83a', 'metal'); a.glow(27 + e * 2.6, 36.3, -38.9, .8, .8, .8, '#fff2a8', 0, PI / 4, 0); }
      a.box(27, 35.4, -38.9, 5.8, .5, .5, '#d8a83a', 'metal');
      // great clouds all round, and one far keep among them
      for (const [x, y, z, s] of [[-40, -12, -34, 5], [40, -13, 30, 5], [-38, -13, 34, 4], [44, -10, -8, 4], [12, -14, -46, 5], [-12, -14, 46, 4]]) cloud(a, x, y, z, s, '#b4a8e4', '#f4ecff');
      for (const [x, y, z, s] of [[-50, 6, -76, 1.2], [46, 14, -72, 1]]) {
        a.glow(x, y - 4, z, 24 * s, 4, 12 * s, '#d8cef4'); a.glow(x, y - 8, z, 14 * s, 4, 8 * s, '#c4b6e8');
        for (const [u, h, w] of [[-8, 12, 4], [-2, 20, 5], [5, 15, 4.5], [10, 9, 3.4]]) { a.glow(x + u * s, y + h * s / 2 - 2, z, w * s, h * s, w * s, '#ece6fa'); for (let i = 0; i < 4; i++) a.glow(x + u * s, y + h * s - 2 + i * 1.1 * s, z, (w + 1 - i * 1.4) * s, 1.2 * s, (w + 1 - i * 1.4) * s, i % 2 ? '#d86a88' : '#e8849c'); a.glow(x + u * s, y + h * s * .6 - 2, z + w * s / 2 + .1, .7 * s, 1.3 * s, .1, '#ffd27a'); }
      }
    }
  };
})();

/* ================= sky 6: the spire above the storm ================= */
const spire = (() => {
  const start = deck(0, 0, 40, 8, 9, { skin: 'slate' });
  const t1 = deck(0, 0, 27, 22, 18, { skin: 'tiles' });
  const t2 = deck(28, 12, -4, 19, 19, { skin: 'tiles' });
  const t3 = deck(2, 22, -33, 20, 18, { skin: 'ledger' });
  const plaza = deck(-28, 26, -33, 15, 15, { skin: 'gilt' });
  const pieces = [
    start, t1,
    ramp([0, 0, 18.2], [0, 0, 9], 5, { skin: 'slate', way: true }),
    helix(0, -4, 13, 4.5, 0, 12, 0, PI * 2.5, { skin: 'slate', look: 'stairs', way: true }),
    ramp([13, 12, -4], [18.7, 12, -4], 4.5, { skin: 'slate', way: true }),
    t2,
    path([[29, 12, -13.4], [29, 12, -20], [31, 18, -41], [15.6, 22, -36], [11.8, 22, -36]], 5, { skin: 'slate', look: 'bridge', way: true, hold: 'pillar' }),
    t3,
    ramp([-7.9, 22, -33], [-20.7, 26, -33], 5, { skin: 'gilt', look: 'stairs', way: true }),
    plaza,
    // the weathervane perch and the gargoyle's balcony
    path([[-10.8, 0, 27], [-19, 0, 27], [-26, 1.8, 21.6], [-28.5, 1.8, 20]], 3.6, { skin: 'slate', look: 'bridge', hold: 'pillar' }),
    disc(-30, 1.8, 19, 4.4, { skin: 'ledger', hold: 'pillar' }),
    path([[0, 4.65, -19.1], [0, 4.65, -23], [-10, 4.65, -29]], 3.6, { skin: 'slate', look: 'bridge' }),
    disc(-13.2, 4.65, -31, 4.5, { skin: 'ledger', hold: 'pillar' })
  ];
  const stone = ['#4a4480', '#564c8a', '#413c72'], red = ['#8a2c3a', '#a03844', '#74243a'];
  return {
    name: 'The Spire Above the Storm', line: 'Every overdue drop is locked in the vault. Knock politely.',
    theme: { sky: ['#151a48', '#d87a70'], fog: [42, 125], sun: '#ffd0a0', light: [.66, .58, .82], air: ['#c8d8ff', '#ffd27a'], abyss: { type: 'cloud', colors: ['#211f44', '#43386a', '#8a6c9a'] } },
    floorY: -16,
    palette: { top: '#7a7ab4', side: '#8a3844', under: '#4c2038', trim: '#ffd060', pattern: 'stone' },
    skins: {
      slate: { top: '#8484bc', side: '#545090', under: '#322e60', trim: '#f4c458', pattern: 'stone' },
      tiles: { top: '#9a8ab8', side: '#8a3440', under: '#4c2038', trim: '#ffd060', pattern: 'brick' },
      ledger: { top: '#c8a8a0', side: '#8a3440', under: '#4c2038', trim: '#ffd060', pattern: 'stone' },
      gilt: { top: '#e8c070', side: '#9a6a34', under: '#5c3a24', trim: '#fff0b0', pattern: 'stone' }
    },
    pieces, castles: [],
    start: [0, 0, 41], exit: [-28, 26, -33],
    checkpoints: [[0, 0, 40], [0, 0, 27], [28, 12, -4], [31, 18, -40], [2, 22, -33]],
    zones: [
      { x: 0, y: 0, z: 38, r: 6, yaw: null, pitch: .5, dist: 8.6 },
      { x: 0, y: 0, z: 24, r: 6, yaw: null, pitch: .46, dist: 9 },
      { x: 0, y: 6, z: -4, r: 15.6, h: 5.5, yaw: 'path', pitch: .82, dist: 7.6 }
    ],
    marks: { spire: [0, 30, -4], vault: [-28, 30, -44] },
    terraces: [terrace('t1', t1), terrace('t2', t2), terrace('t3', t3)],
    gates: [{ id: 'g1', x: 0, y: 0, z: 15.2, w: 5, yaw: 0, after: 't1' }, { id: 'g2', x: 29, y: 12, z: -16.4, w: 5, yaw: 0, after: 't2' }],
    secrets: [[-30, 1.8, 19], [-13.2, 4.65, -31]],
    cast: 'kites',
    hazard: ['rain', { color: '#8ac8ff', name: 'LIGHTNING', fx: 'zap' }],
    arrive: { style: 'rise', name: 'The bell rope', prop: bellRope },
    leave: { style: 'walk', name: 'The sky vault', hint: 'Walk up to the vault', prop() {} },
    art(a) {
      wayfire(a, pieces);
      // the spire itself
      for (let y = -18, i = 0; y < 34; y += 4, i++) {
        const r = 8.6 - i * .14;
        drum(a, 0, -4, y, y + 4.05, r, stone[i % 3], 'brick', (i % 2) * .13);
        drum(a, 0, -4, y + 3.55, y + 4.15, r + .5, i % 3 === 2 ? '#f4c458' : '#8a7ab8', 'stone', (i % 2) * .13);
        if (y > -8) for (let k = 0; k < 8; k++) {           // lamp-lit arched windows
          const t = k * PI / 4 + (i % 2) * PI / 8, s = Math.sin(t), c = Math.cos(t), q = r + .04;
          a.box(s * q, y + 1.8, -4 + c * q, 1.1, 2, .24, '#2a2448', 'stone', 0, t, 0); a.glow(s * (q + .14), y + 1.7, -4 + c * (q + .14), .7, 1.5, .04, k % 3 ? '#ffc86a' : '#ffe6a0', 0, t, 0);
          a.box(s * (q + .18), y + 1.7, -4 + c * (q + .18), .1, 1.5, .05, '#2a2448', 'stone', 0, t, 0); a.box(s * (q + .15), y + 2.75, -4 + c * (q + .15), .9, .9, .2, '#8a7ab8', 'stone', 0, t, PI / 4);
        }
      }
      for (const [y, r, h, c] of [[34, 7.8, 1, '#f4c458'], [35, 6.4, 5, '#564c8a'], [40, 7, .8, '#f4c458'], [40.8, 5.2, 4, '#4a4480'], [44.8, 6, .7, '#f4c458']]) drum(a, 0, -4, y, y + h + .02, r, c, 'stone', y * .1);
      for (let i = 0; i < 9; i++) drum(a, 0, -4, 45.5 + i * 1.15, 46.7 + i * 1.15, 4.8 - i * .5, i % 2 ? '#a83a48' : '#8a2c3a', 'roof', i * .26);
      a.box(0, 58, -4, .5, 5, .5, '#f4c458', 'metal'); a.glow(0, 61, -4, 1.3, 1.3, 1.3, '#ffe27a', PI / 4, PI / 4, 0);
      for (let k = 0; k < 4; k++) { const t = k * PI / 2 + PI / 4, x = Math.sin(t) * 8, z = -4 + Math.cos(t) * 8; a.box(x, 33, z, 1.6, 6, 1.6, '#564c8a', 'brick', 0, t, 0); for (let i = 0; i < 4; i++) a.box(x, 36.4 + i * .8, z, 2.2 - i * .55, .84, 2.2 - i * .55, i % 2 ? '#a83a48' : '#8a2c3a', 'roof', 0, t, 0); a.glow(x, 40, z, .5, .5, .5, '#ffe27a', .6, .78, 0); }
      // the landlord's seal, watching the way in
      for (let k = 0; k < 6; k++) a.box(0, 26, 3.9 + k * .004, 1.4, 5.2, .36, '#f4c458', 'metal', 0, 0, k * PI / 6);
      for (let k = 0; k < 6; k++) a.box(0, 26, 4.14 + k * .004, 1.1, 4.1, .24, '#4a4480', 'metal', 0, 0, k * PI / 6);
      a.glow(0, 25.7, 4.34, 1.3, 1.3, .08, '#8ac8ff', 0, 0, PI / 4); a.glow(0, 26.55, 4.33, .7, .7, .08, '#8ac8ff', 0, 0, PI / 4);
      // gold seals set into the roof floors
      for (const [x, y, z] of [[0, 0, 27], [2, 22, -33]]) { inlay(a, x, y, z, 6.8, '#f4c458', 30, .24); inlay(a, x, y, z, 1.8, '#f4c458', 12, .24); for (let k = 0; k < 4; k++) a.box(x + Math.sin(k * PI / 2) * 4.3, y + .004, z + Math.cos(k * PI / 2) * 4.3, 1.1, .014, 1.1, '#f4c458', 'plain', 0, k * PI / 2 + PI / 4, 0); }
      // tiled roofs and red halls under every terrace
      const hall = (x, z, w, d, top) => {
        a.box(x, top - .45, z, w + 1.4, .34, d + 1.4, '#f4c458', 'metal');
        for (let i = 0; i < 4; i++) a.box(x, top - .84 - i * .5, z, w + .8 + i * 1.1, .52, d + .8 + i * 1.1, i % 2 ? '#3a3468' : '#48407a', 'roof');
        for (const e of [-1, 1]) for (const f of [-1, 1]) { a.box(x + e * (w / 2 + 2.3), top - 2.1, z + f * (d / 2 + 2.3), .8, .5, .8, '#f4c458', 'metal', 0, .78, 0); a.glow(x + e * (w / 2 + 2.3), top - 2.9, z + f * (d / 2 + 2.3), .55, .8, .55, '#ff9a5a'); }
        a.box(x, (top - 2.8 - 20) / 2, z, w - 2.2, top - 2.8 + 20, d - 2.2, red[0], 'brick');
        for (let y = top - 4.4; y > -15; y -= 4.6) {
          a.box(x, y - 1.7, z, w - 1.4, .5, d - 1.4, '#f4c458', 'wood');
          for (let u = -w / 2 + 3; u <= w / 2 - 3 + .01; u += 3.6) { a.glow(x + u, y, z + d / 2 - 1.04, 1.1, 1.6, .06, '#ffb85a'); a.box(x + u, y, z + d / 2 - 1.01, .12, 1.6, .05, red[2], 'wood'); }
          for (const e of [-1, 1]) for (let u = -d / 2 + 3; u <= d / 2 - 3 + .01; u += 3.6) a.glow(x + e * (w / 2 - 1.04), y, z + u, .06, 1.6, 1.1, '#ffb85a');
        }
      };
      hall(0, 27, 20, 16, -.2); hall(28, -4, 17, 17, 11.8); hall(5, -33.5, 14, 14, 21.8);
      for (const [x, z, r, top] of [[0, 40, 3.4, -.64], [-28, -33, 7, 25.36], [-30, 19, 3.8, 1.16], [-13.2, -31, 3.8, 4.01]]) { pillar(a, x, z, r, top, -20, red, { taper: .12 }); drum(a, x, z, top - 1.5, top - .9, r + .7, '#48407a', 'roof'); }
      // a gargoyle crouched past the balcony rail
      const gx = -18.6, gz = -33.6; a.box(gx, 4.4, gz, 1.8, 1.6, 1.8, '#6a6490', 'stone', 0, .9, 0); a.box(gx + .4, 5.7, gz + .3, 1.2, 1.1, 1.2, '#7a74a0', 'stone', 0, .9, 0);
      for (const e of [-1, 1]) { a.box(gx + e * .62 - .2, 6.5, gz - e * .5, .26, .6, .26, '#5a5480', 'stone', 0, .9, -e * .3); a.box(gx - .7 + e * 1.1, 5.6, gz - .5 - e * .9, .22, 2, 1.5, '#4a4470', 'stone', 0, .9, e * .4); }
      a.glow(gx + .9, 5.9, gz + .65, .2, .2, .2, '#ffd060', 0, .9, 0); a.glow(gx + .55, 5.9, gz + .95, .2, .2, .2, '#ffd060', 0, .9, 0);
      a.box(gx, 1.5, gz, 1, 4.4, 1, '#564c8a', 'brick', 0, .9, 0);
      // the vault of the sky bank behind the last platform
      a.box(-28, 34, -45.4, 17, 22, 3.6, '#564c8a', 'brick');
      for (const e of [-1, 1]) { a.box(-28 + e * 9.4, 32, -45, 2.8, 26, 4.2, '#4a4480', 'brick'); for (const y of [27, 36, 45]) a.box(-28 + e * 9.4, y, -45, 3.4, .7, 4.8, '#f4c458', 'metal'); for (let i = 0; i < 4; i++) a.box(-28 + e * 9.4, 45.8 + i * .9, -45, 3.2 - i * .8, .94, 3.2 - i * .8, i % 2 ? '#a83a48' : '#8a2c3a', 'roof'); }
      a.box(-28, 45.6, -45.2, 19, 1.4, 4.4, '#f4c458', 'metal'); for (let i = 0; i < 4; i++) a.box(-28, 46.8 + i * 1.05, -45.2, 15 - i * 3.6, 1.1, 3.6 - i * .4, i % 2 ? '#a83a48' : '#8a2c3a', 'roof');
      for (let k = 0; k < 6; k++) a.box(-28, 32, -43.4 + k * .006, 4.4, 10.8, .7, '#f4c458', 'metal', 0, 0, k * PI / 6);
      for (let k = 0; k < 6; k++) a.box(-28, 32, -43.0 + k * .006, 3.9, 9.4, .5, '#8a8ab0', 'metal', 0, 0, k * PI / 6);
      for (let k = 0; k < 12; k++) { const t = k * PI / 6; a.box(-28 + Math.sin(t) * 3.9, 32 + Math.cos(t) * 3.9, -42.66, .55, .55, .3, '#f4c458', 'metal', 0, 0, -t); }
      const wheel = a.group(-28, 32, -42.4, (b, l) => { for (let k = 0; k < 3; k++) { b.box(0, 0, k * .01, .5, 6, .36, '#f4c458', 'metal', 0, 0, k * PI / 3); for (const e of [-1, 1]) b.box(Math.sin(-k * PI / 3) * 3 * e, Math.cos(-k * PI / 3) * 3 * e, .2, .9, .9, .6, '#ffd860', 'metal', 0, 0, k * PI / 3); } b.box(0, 0, .2, 1.6, 1.6, .6, '#a8782a', 'metal', 0, 0, PI / 4); l.box(0, 0, .52, .6, .6, .08, '#8ac8ff', 'plain', 0, 0, PI / 4); });
      a.anim((dt, t) => { wheel.rotation.z = Math.sin(t * .4) * 1.2; });
      for (const x of [-34.5, -21.5]) { a.glow(x, 28.4, -41.2, .7, 1.2, .7, '#ffb85a'); a.box(x, 27, -41.2, .4, 2, .4, '#8a6a30', 'metal'); a.box(x, 29.2, -41.2, 1, .3, 1, '#f4c458', 'metal'); }
      // prayer flags strung high between the roofs
      const flags = (p, q, sag) => { rope(a, p, q, '#c8b8a0', .08, sag, 1.6); const n = Math.floor(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 1.7); for (let i = 1; i < n; i++) { const u = i / n; a.box(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - Math.sin(u * PI) * sag - .55, p[2] + (q[2] - p[2]) * u, .7, .9, .07, ['#ff6a5a', '#ffd23d', '#6ae0a0', '#6ab4ff', '#f4f0ff'][i % 5], 'cloth', 0, Math.atan2(q[0] - p[0], q[2] - p[2]) + PI / 2, 0); } };
      flags([-7.5, 24, -4], [-24, 10, 18], 3); flags([6, 34, -2], [38, 24, -14], 3); flags([-6, 36, -8], [-42, 38, -6], 3); flags([7, 22, 1], [20, 9, 30], 2.6);
      // great kites on long strings
      const kites = [[-30, 30, -10, '#ff6a5a'], [34, 34, 14, '#ffd23d'], [-16, 40, 20, '#6ae0c0']].map(([x, y, z, c]) => a.group(x, y, z, b => {
        for (let k = 0; k < 4; k++) { const w = [1, 2.4, 1.6, .7][k]; b.box(0, 1.5 - k * 1, 0, w, 1.02, .12, k % 2 ? c : '#fff0d8', 'cloth'); }
        b.box(0, 0, .09, .14, 4, .06, '#6a4424', 'wood'); b.box(0, .5, .1, 2.5, .14, .06, '#6a4424', 'wood');
        for (let k = 1; k < 9; k++) b.box(Math.sin(k) * .5, -1.9 - k * .55, 0, k % 2 ? .5 : .12, .3, .1, k % 2 ? c : '#e8dcb0', 'cloth', 0, 0, k);
      }));
      a.anim((dt, t) => kites.forEach((k, i) => { const x0 = [-30, 34, -16][i], y0 = [30, 34, 40][i], z0 = [-10, 14, 20][i]; k.position.set(x0 + Math.sin(t * .5 + i * 2) * 2.2, y0 + Math.sin(t * .8 + i) * 1.4, z0 + Math.cos(t * .4 + i) * 1.2); k.rotation.z = Math.sin(t * .9 + i * 3) * .3; }));
      // the storm: heavy heads below, lightning in their bellies
      for (const [x, y, z, s2] of [[-30, -13, -22, 5.4], [40, -12, 24, 5], [-40, -13, 36, 4.4], [18, -14, 38, 4], [-18, -14, 12, 5], [42, -13, -40, 5.2], [-44, -12, -2, 4.6]]) cloud(a, x, y, z, s2, '#2e2a54', '#5c4c80');
      const bolts = [[-24, -9, -18], [36, -8, 20], [-32, -9, 32], [38, -9, -34]].map(([x, y, z]) => a.group(x, y, z, (b, l) => { [[0, 0, .5], [.6, -1.6, -.6], [-.1, -3, .5], [.4, -4.3, -.5]].forEach(([u, v, r]) => l.box(u, v, 0, .34, 2, .34, '#e8f4ff', 'plain', 0, 0, r)); }));
      a.anim((dt, t) => bolts.forEach((g, i) => { g.visible = Math.sin(t * 1.3 + i * 1.9) > .94 || Math.sin(t * 2.3 + i * 4) > .975; }));
      for (const [x, y, z, s2] of [[-66, 10, -60, 7], [58, 18, -70, 8], [66, 2, 6, 6], [-64, -2, 26, 6]]) cloud(a, x, y, z, s2, '#4a3c70', '#7a5c8c');
      a.sparkle(0, 61, -4, 2, ['#ffe27a', '#ffffff'], 1.2, -.4); a.sparkle(-28, 27, -40, 4, ['#8ac8ff', '#c8f0ff'], 1.5, .8);
    }
  };
})();

// a fir: stacked tiers over a short trunk, snow on top if snow is given
function fir(a, x, y, z, s, green, snow) {
  a.box(x, y + .5 * s, z, .5 * s, 1.1 * s, .5 * s, '#5c3c2a', 'bark');
  for (let i = 0; i < 4; i++) {
    const w = (2.6 - i * .56) * s, h = y + (1.3 + i * .85) * s;
    a.box(x, h, z, w, .7 * s, w, green[i % green.length], 'leaf', 0, i * .6, 0);
    if (snow) a.box(x, h + .4 * s, z, w * .72, .16 * s, w * .72, snow, 'snow', 0, i * .6 + .3, 0);
  }
  a.box(x, y + 4.6 * s, z, .42 * s, .7 * s, .42 * s, green[0], 'leaf', 0, .7, 0);
}
// a stone lantern on a post (stands beside a way, never on it)
function lamp(a, x, y, z, post, glow = '#ffb852') {
  a.box(x, y - 1.2, z, .34, 3.4, .34, post, 'wood'); a.box(x, y + .55, z, .66, .12, .66, post, 'wood');
  a.glow(x, y + .9, z, .44, .56, .44, glow); a.box(x, y + 1.28, z, .8, .18, .8, post, 'wood', 0, .78, 0);
}

/* ================= river 1: the great falls ================= */
const falls = (() => {
  const start = deck(-22, 21.6, 40.5, 8, 8, { skin: 'snow' });
  const t1 = deck(-22, 20, 24, 20, 18, { skin: 'snow' });
  const t2 = deck(24, 8, 0, 20, 20, { skin: 'moss' });
  const t3 = deck(-20, -6, -28, 20, 20, { skin: 'jade' });
  const plaza = deck(12, -6, -32, 15, 15, { skin: 'jade' });
  const pieces = [
    start,
    ramp([-22, 21.6, 36.6], [-22, 20, 32.8], 5, { skin: 'snow', look: 'stairs', way: true }),
    t1,
    path([[-12.2, 20, 22], [-7, 20, 22], [9, 17, 22], [30, 13, 28], [30, 8, 9.8]], 5, { skin: 'timber', look: 'bridge', way: true, hold: 'pillar' }),
    t2,
    path([[14.2, 8, -6], [9, 8, -6], [-12, 3, -7], [-34, 0, -4], [-34, -6, -24], [-29.8, -6, -24]], 5, { skin: 'timber', look: 'bridge', way: true, hold: 'pillar' }),
    t3,
    ramp([-10.2, -6, -32], [4.6, -6, -32], 5, { skin: 'timber', look: 'plank', way: true }),
    plaza,
    // an old river shrine hidden under the bridges, and the thawing beast's ledge
    path([[-10.2, -6, -22], [-6, -6, -22], [0, -6, -12], [0, -6, 1.6]], 3.6, { skin: 'jade', look: 'stone', hold: 'pillar' }),
    disc(0, -6, 4.8, 4.4, { skin: 'jade', hold: 'pillar' }),
    path([[-31.8, 20, 25], [-36, 20, 25], [-39.3, 21.5, 17.2], [-40, 21.5, 15]], 3.6, { skin: 'snow', look: 'plank' }),
    disc(-40, 21.5, 12.5, 4.2, { skin: 'snow' })
  ];
  const rock = ['#5c6c94', '#4a5880', '#6c7ea4'], mossy = ['#4a7a70', '#3c6462', '#5a8c78'], deep = ['#2c5458', '#244648', '#366466'];
  const tone = y => y > 13 ? rock : y > 2 ? mossy : deep;
  return {
    name: 'The Great Falls', line: 'Follow the water down. Keep the egg warm, it hates the spray.',
    theme: { sky: ['#1c4c8c', '#cdeee0'], fog: [44, 130], sun: '#fff4e0', light: [.74, .86, .98], air: ['#ffffff', '#c8fff0'], abyss: { type: 'water', colors: ['#1c5c64', '#2c8a80', '#b4f0dc'] } },
    floorY: -10,
    palette: { top: '#dfe8f8', side: '#64749c', under: '#46527a', trim: '#ffffff', pattern: 'snow' },
    skins: {
      snow: { top: '#e8f0fc', side: '#6c7ca6', under: '#4a5880', trim: '#ffffff', pattern: 'snow' },
      moss: { top: '#8cb470', side: '#4a7468', under: '#34544e', trim: '#dcecb0', pattern: 'leaf' },
      jade: { top: '#8cccb0', side: '#3c7268', under: '#285048', trim: '#e0fff0', pattern: 'stone' },
      timber: { top: '#b88c60', side: '#80583c', under: '#583c2a', trim: '#f0d0a0', pattern: 'wood' }
    },
    pieces, castles: [],
    start: [-22, 21.6, 41], exit: [12, -6, -32],
    checkpoints: [[-22, 21.6, 40], [-22, 20, 24], [24, 8, 0], [-12, 3, -7], [-20, -6, -28]],
    zones: [
      { x: -22, y: 21.6, z: 40, r: 6, yaw: null, pitch: .62, dist: 8.4 },
      { x: -14, y: 20, z: 22, r: 7, yaw: null, pitch: .72, dist: 8.4 },
      { x: 0, y: 18.5, z: 22, r: 12, yaw: null, pitch: .66, dist: 8.4 },
      { x: 24, y: 8, z: -4, r: 10, yaw: null, pitch: .66, dist: 8.4 },
      { x: 12, y: -6, z: -30, r: 9, yaw: null, pitch: .42, dist: 9 }
    ],
    marks: { shrine: [0, -6, 5], falls: [-20, 10, -55] },
    terraces: [terrace('t1', t1), terrace('t2', t2), terrace('t3', t3)],
    gates: [{ id: 'g1', x: -10, y: 20, z: 22, w: 5, yaw: PI / 2, after: 't1' }, { id: 'g2', x: 11.6, y: 8, z: -6, w: 5, yaw: PI / 2, after: 't2' }],
    secrets: [[0, -6, 4.8], [-40, 21.5, 12.5]],
    cast: 'mammoth',
    hazard: ['rain', { color: '#bfe8ff', name: 'ICICLES', fx: 'ice' }],
    arrive: { style: 'walk', name: '', prop() {} },
    leave: { style: 'sail', name: 'The egg raft', hint: 'Board the egg raft', prop: eggRaft },
    art(a) {
      wayfire(a, pieces);
      // the land under each shelf
      mass(a, -22, 24, 20, 18, 19.36, -12, rock, { taper: .25 }); mass(a, -22, 40.5, 8, 8, 20.96, -12, rock, { knobs: false });
      pillar(a, -40, 12.5, 4.2, 20.86, -12, rock, { taper: .1 });
      mass(a, 24, 0, 20, 20, 7.36, -12, mossy, { taper: .35 });
      mass(a, -20, -28, 20, 20, -6.64, -12, deep, { knobs: false });
      mass(a, 12, -32, 15, 15, -6.66, -12, deep, { knobs: false });
      // snow lies over the edges of the high shelves; icicles hang below it
      for (const [x, y, z, w, d] of [[-22, 19.36, 24, 20, 18], [-22, 20.96, 40.5, 8, 8]]) for (let i = 0; i < 40; i++) {
        const side = i % 4, u = a.rr(-.46, .46), ix = x + (side < 2 ? (side ? 1 : -1) * (w / 2 + .05) : u * w), iz = z + (side < 2 ? u * d : (side === 3 ? 1 : -1) * (d / 2 + .05)), h = a.rr(.5, 1.7);
        if (iz > 33.2 && iz < 36.4) continue;
        a.glow(ix, y - h / 2, iz, .2, h, .2, i % 3 ? '#cceeff' : '#ffffff'); a.box(ix, y - .08, iz, .7, .2, .7, '#f4f8ff', 'snow', 0, a.R(), 0);
      }
      // the great falls fill the north: four broad leaps of water down to the jade pool
      const tiers = [                                        // [back z, front z, top y, west x, east x]
        [-74, -64, 27, -30, -10], [-64, -55, 17, -34, -7], [-55, -49, 7, -38, -4], [-49, -46, -2.5, -41, -1]];
      const foam = [];
      tiers.forEach(([zb, zf, y, x0, x1], i) => {
        const low = i + 1 < tiers.length ? tiers[i + 1][2] : -10, w = x1 - x0, cx = (x0 + x1) / 2, zm = (zb + zf) / 2, d = zf - zb;
        a.box(cx, (y - .5 - 12) / 2, zm, w - .2, y + 11.5, d, tone(y)[i % 3], 'stone');
        for (let k = 0; k < 5; k++) for (const e of [-1, 1]) a.box(cx + e * (w / 2 + .6 + (k % 2) * .8), y - 2.4 - k * 3 + (k % 2), zf - 1.6 - (k % 3) * 1.2, 3.4, 3.6, 3.4, tone(y - k * 3)[(k + i) % 3], 'stone', 0, k * .8 + i, 0);
        a.glow(cx, y - .25, zm, w - 1.2, .5, d, '#3fb8c0');
        for (let k = 0; k < 9; k++) a.glow(x0 + 2 + k * (w - 4) / 8, y + .01 + (k % 2) * .004, zm + a.rr(-.25, .25) * d, .26, .02, a.rr(1.6, 4), k % 3 ? '#7ce0d8' : '#c8fff0');
        for (const e of [-1, 1]) { a.box(cx + e * (w / 2 - .2), y + .2, zm, 1.6, 1.3, d, y > 13 ? '#eef4ff' : y > 2 ? '#8cb470' : '#5a9c88', y > 13 ? 'snow' : 'leaf'); }
        const n = Math.floor((w - 1.6) / .95);
        for (let k = 0; k < n; k++) {
          const x = x0 + 1.2 + k * (w - 2.4) / (n - 1);
          a.glow(x, (y + low) / 2 - .1, zf + .2 + (k % 3) * .09, .98, y - low, .3, ['#9ae6ea', '#7cd6e0', '#c4f6f4', '#88dce4', '#a8ecee'][(k + i * 2) % 5]);
          if (k % 2 === 0) a.glow(x, low + .25, zf + 1 + (k % 4) * .2, 1.6, .7, 1.4, k % 4 ? '#ffffff' : '#dcfcff', 0, k, 0);
        }
        a.glow(cx, y - .02, zf + .12, w - 1.2, .5, .5, '#e8ffff');
        const g = a.group(cx, 0, zf + .42, (b, l) => { for (let k = 0; k < 16; k++) l.box(-w / 2 + 1.4 + (k * 5.3) % (w - 2.8), -((k * 2.9) % Math.max(1, y - low - 3)) * .4, (k % 2) * .03, .24, 1.3, .08, '#ffffff'); });
        foam.push([g, y, low]);
        a.sparkle(cx, low + 1, zf + 2, w * .3, ['#ffffff', '#c8fff8'], 2.4, 1);
      });
      a.anim((dt, t) => foam.forEach(([g, y, low], i) => { const span = Math.max(1, y - low - 3) * .6; g.position.y = y - 1 - ((t * 4 + i * 1.3) % span); }));
      // the split glacier the water pours from
      for (let i = 0; i < 11; i++) { const h = 5 + (i % 3) * 3.4 + (i === 5 ? -3 : 0); a.glow(-31 + i * 2.2, 27 + h / 2 - 1, -73 - (i % 2) * 2, 2.5, h, 2.6, ['#cfeaff', '#a8d4f4', '#eaf8ff'][i % 3], 0, i * .5, (i % 2 ? 1 : -1) * .08); }
      // cliffs that close the valley, open only where the river runs on
      for (const [x, z, r, h, k] of [[-47, -54, 6, 24, 0], [-48, -38, 5, 12, 1], [2.5, -52, 4.6, 16, 2], [3, -63, 6, 27, 0], [22, -54, 6.4, 21, 1], [34, -46, 5.6, 14, 2], [45, -34, 5, 9, 0], [20, -68, 7, 30, 2]]) {
        for (let y = -12, i = 0; y < h; y += 4.4, i++) drum(a, x, z, y, Math.min(h, y + 4.45), r * (1 - i * .06), tone(y + 2)[(i + k) % 3], 'stone', i * .4 + k);
        for (let j = 0; j < 3; j++) { const t = j * 2.1 + k * 1.3 + x, y = -6 + (j * 7.3 + k * 4) % (h + 4); a.box(x + Math.sin(t) * r * .86, y, z + Math.cos(t) * r * .86, 2.6, 2.2 + j, 2.4, tone(y)[(j + k) % 3], 'stone', 0, t, .12); }
        drum(a, x, z, h, h + .5, r * (1 - Math.floor((h + 12) / 4.4) * .06) + .3, h > 13 ? '#eef4ff' : '#8cb470', h > 13 ? 'snow' : 'leaf', k);
        fir(a, x - 1, h + .5, z, 1.1, ['#2c5c58', '#346c62'], h > 13 ? '#f4f8ff' : null); fir(a, x + 1.8, h + .5, z + 1.2, .75, ['#2e6c50', '#3a8460'], h > 13 ? '#f4f8ff' : null);
      }
      // the shrine: a small red gate and two lamps at the back of the hidden rock
      for (const e of [-1, 1]) { a.box(e * 2.2, -4.4, 9.9, .5, 4.4, .5, '#c8483c', 'wood'); a.box(e * 2.2, -9, 9.9, 1, 5, 1, deep[1], 'stone'); lamp(a, e * 3.9, -6, 9.2, '#3c5c50', '#9ef0ff'); a.box(e * 3.9, -9.4, 9.2, .9, 4.4, .9, deep[0], 'stone'); }
      a.box(0, -2.3, 9.9, 6, .42, .66, '#e0584a', 'wood'); a.box(0, -1.9, 9.9, 6.6, .26, .8, '#8a2c30', 'roof'); a.box(0, -3, 9.9, 4.8, .26, .4, '#c8483c', 'wood');
      a.box(0, -5.4, 10, 1.6, 1.2, 1, '#8aa0a0', 'stone'); a.glow(0, -4.55, 10, .5, .5, .5, '#fff2a8', 0, PI / 4, 0); a.box(0, -9, 10, 2.2, 6, 1.6, deep[2], 'stone');
      a.sparkle(0, -4, 8, 2.4, ['#9ef0ff', '#fff2a8'], .8, .4);
      // the thawing beast, half out of its ice
      a.box(-43, 17, -6, 4, 36, 22, '#8cc4f0', 'snow');
      for (let i = 0; i < 10; i++) a.box(-40.4 - (i % 3) * .5, 12 + (i * 3.7) % 22, -15 + (i * 7.3) % 18, 2.6, 3 + (i % 3), 3.4, ['#a8d8f8', '#c8ecff', '#7cb0e4'][i % 3], 'snow', 0, i, .15);
      a.box(-37.5, 14.4, -5, 8, 1.2, 12, '#eef4ff', 'snow'); for (const z of [-9, -1]) a.box(-39.6, 12, z, 3.4, 4.4, 2.6, '#7cb0e4', 'snow', 0, 0, .5);
      const fur = ['#7a5434', '#68452a', '#8a6440'];
      a.box(-39.6, 20.4, -6.4, 5.4, 6.4, 6, fur[0], 'fur'); a.box(-39.8, 24, -6.6, 4.4, 1.4, 4.6, fur[2], 'fur');
      a.box(-36, 21.4, -2.8, 4.4, 4.8, 4, fur[1], 'fur'); a.box(-36, 24, -3.2, 3, 1, 3, fur[2], 'fur');
      for (const [dx, dz] of [[-2.4, .9], [1.2, -1.2]]) a.box(-36 + dx, 16.6, -3 + dz, 1.9, 3.4, 1.9, fur[1], 'fur');
      for (const e of [-1, 1]) {
        a.box(-36 + e * 2.7, 22, -3.6, 1.2, 3.2, 2.4, fur[2], 'fur', 0, e * .5, 0);
        a.glow(-36 + e * 1.05, 22.2, -.76, .42, .3, .06, '#1c1420'); a.glow(-36 + e * 1.05 + .08, 22.28, -.72, .12, .12, .04, '#ffffff');
        [[1.3, 19.8, -.7, .75], [1.7, 18.6, .2, .66], [2.0, 17.9, 1.4, .56], [1.9, 18.1, 2.6, .46], [1.5, 19.1, 3.3, .34]].forEach(([u, y, z, w]) => a.box(-36 + e * u, y, z, w, w + .55, w + .75, '#f8ecd0', 'bone', y > 19 ? -.3 : .5, 0, 0));
      }
      [[20.2, -.5, 1.6], [18.9, -.1, 1.35], [17.7, .2, 1.15], [16.6, .6, .95], [15.9, 1.4, .75]].forEach(([y, z, w]) => a.box(-36, y, z, w, 1.45, w, fur[2], 'fur'));
      a.smoke(-36, 16.4, 2, ['#ffffff', '#dff4ff'], .8); a.drip(-41, 27, 2, '#c8f0ff'); a.drip(-40, 25, -12, '#c8f0ff');
      // firs: snowy above, green below
      for (const [x, y, z, s2] of [[-37, 19, 34, 1.3], [-35.5, 17.5, 40, 1], [-7, 17, 41, .9], [-10, 17.2, 34.5, .7]]) { mass(a, x, z, 3.4, 3.4, y, -12, rock, { knobs: false, taper: .1 }); fir(a, x, y, z, s2, ['#2c5c58', '#346c62'], '#f4f8ff'); }
      for (const [x, y, z, s2] of [[37.5, 4, -6, 1.4], [38, 6, 4, 1], [20, 2, -16, 1.2], [30, 0, -17, .9], [-41, -3, 14, 1.4], [-42, -6, -34, 1.2], [-36, -5, -38, .9], [24, -7, -40, 1], [39, 1, 16, 1.2]]) { pillar(a, x, z, 1.9 * s2, y, -12, y > 2 ? mossy : deep, { taper: .1 }); fir(a, x, y, z, s2, ['#2e6c50', '#3a8460', '#2a6048']); }
      // amber lamps beside the bridges and on the landing
      for (const [x, y, z] of [[-7, 20, 26.6], [8.6, 17, 17.2], [38.4, 13, 30], [33.4, 9, 11.5], [12, 8, -10.6], [-11.4, 3, -11.4], [-38.4, 0, -4], [-38.4, -6, -25]]) lamp(a, x, y, z, '#5c4030');
      for (const e of [-1, 1]) { lamp(a, 12 + e * 8.2, -6, -39.9, '#3c5c50', '#9ef0ff'); a.box(12 + e * 8.2, -9, -39.9, 1.2, 3, 1.2, deep[0], 'stone'); }
      // lily pads and drifting blossom on the jade lake
      for (const [x, z, r] of [[-5, -41, 1.6], [4, -43, 1], [26, -26, 1.8], [30, -38, 1.2], [-36, -34, 1.5], [6, -20, 1.1], [-36, 24, 1.4], [20, -44, 1.3]]) { drum(a, x, z, -10, -9.82, r, '#4aa870', 'leaf'); a.glow(x + .3, -9.68, z, .5, .24, .5, '#ffb8d8', 0, .78, 0); a.glow(x + .3, -9.5, z, .22, .2, .22, '#fff0a0'); }
      // stepping rings pressed into each shelf: frost, moss and jade
      inlay(a, -22, 20, 24, 6.4, '#b8d0f4', 30, .4); inlay(a, -22, 20, 24, 2.2, '#b8d0f4', 14, .3);
      for (let k = 0; k < 6; k++) a.box(-22 + Math.sin(k * PI / 3) * 4.3, 20.004, 24 + Math.cos(k * PI / 3) * 4.3, .24, .016, 3.4, '#c8dcf8', 'plain', 0, k * PI / 3, 0);
      for (let i = 0; i < 22; i++) { const t = i / 22 * TAU; a.box(24 + Math.sin(t) * 6.3, 8.004, Math.cos(t) * 6.3, 1.3, .016 + (i % 2) * .004, .9, i % 2 ? '#b4b8a0' : '#a0a68e', 'stone', 0, t + (i % 3) * .2, 0); }
      for (let i = 0; i < 10; i++) { const t = i / 10 * TAU; a.box(24 + Math.sin(t) * 2.4, 8.004, Math.cos(t) * 2.4, .9, .014, 1.3, '#b4b8a0', 'stone', 0, t, 0); }
      for (let k = 0; k < 8; k++) { const t = k * PI / 4; a.box(-20 + Math.sin(t) * 3.4, -5.996, -28 + Math.cos(t) * 3.4, 1.5, .014, 3, '#c8f0dc', 'plain', 0, t, 0); a.box(-20 + Math.sin(t) * 3.4, -5.99, -28 + Math.cos(t) * 3.4, .7, .012, 2, '#74b498', 'plain', 0, t, 0); }
      inlay(a, -20, -6, -28, 6.6, '#e0fff0', 36, .3); inlay(a, -20, -6, -28, 1.5, '#ffd8e8', 14, .5);
      // small islands of rock in the lake below the bridges
      for (const [x, y, z, r] of [[13, -1, 25, 2.8], [-9, -3, 14, 2.2], [6, -4, -14, 2.6], [-6, 6, 36, 2.4]]) { pillar(a, x, z, r, y, -12, tone(y), { taper: .1 }); drum(a, x, z, y - .1, y + .4, r, y > 2 ? '#8cb470' : '#5a9c88', 'leaf'); fir(a, x, y + .4, z, r * .42, ['#2e6c50', '#3a8460']); }
      // far peaks, pale with distance
      for (const [x, z, h, w] of [[-66, -96, 52, 34], [-18, -112, 66, 40], [40, -104, 54, 38], [80, -60, 40, 30], [88, 4, 32, 28], [-86, -30, 40, 30], [-84, 30, 30, 26]]) for (let k = 0; k < 8; k++) {
        const q = w * (1 - k * .118), top = k > 5, c = top ? (k > 6 ? '#ffffff' : '#e4f4f8') : ['#6c98ac', '#76a2b4', '#80acbc', '#8cb6c4', '#98c0cc', '#a6ccd4'][k];
        for (const t of [0, PI / 4]) a.glow(x + Math.sin(k * 2 + w) * 2, -10 + h * (k + .5) / 8 - t * .2, z, q * .8, h / 8 + .3, q * .8, c, 0, t + k * .2, 0);
      }
    }
  };
})();

/* ================= river 2: the red gorge ================= */
const gorge = (() => {
  const start = deck(0, -8, 40, 9, 8, { skin: 'wharf' });
  const t1 = deck(-22, -2, 23, 20, 18, { skin: 'ledge' });
  const t2 = deck(20, 8, 6, 20, 20, { skin: 'ledge' });
  const t3 = deck(-10, 18, -30, 20, 20, { skin: 'high' });
  const plaza = deck(-35.8, 22, -30, 14.4, 14.4, { skin: 'wharf' });
  const pieces = [
    start,
    path([[-4.55, -8, 40], [-21, -2, 40], [-21, -2, 31.8]], 5, { skin: 'wharf', look: 'bridge', way: true, hold: 'pillar' }),
    t1,
    path([[-12.2, -2, 19], [-5, -2, 19], [-5, 4.5, -1], [10.2, 8, -1]], 5, { skin: 'wharf', look: 'rope', way: true, hold: 'pillar' }),
    t2,
    path([[22, 8, -3.8], [22, 8, -8.6], [30, 8, -12], [30, 14, -31], [13, 18, -35], [3.6, 18, -31], [-.2, 18, -31]], 5, { skin: 'high', look: 'bridge', way: true, hold: 'pillar' }),
    t3,
    ramp([-19.8, 18, -30], [-28.8, 22, -30], 5, { skin: 'wharf', look: 'stairs', way: true }),
    plaza,
    // the river walk under the winch bridges, and the hermit's porch
    path([[3, -8, 39], [8, -8, 31], [8, -8, 14], [2, -8, 3]], 3.6, { skin: 'wharf', look: 'plank', hold: 'pillar' }),
    disc(0, -8, -.5, 4.6, { skin: 'ledge', hold: 'pillar' }),
    path([[29.8, 8, 9], [33, 8, 9], [40, 10.5, 16], [40, 10.5, 18.6]], 3.4, { skin: 'high', look: 'rope', hold: 'pillar' }),
    disc(40, 10.5, 20.6, 4.2, { skin: 'ledge', hold: 'pillar' })
  ];
  const red = ['#b85434', '#cc6c42', '#963c28', '#e08c58', '#a44830', '#7c3024'];
  return {
    name: 'The Red Gorge', line: 'The log gate is shut and the egg is getting chilly. Climb.',
    theme: { sky: ['#2560b0', '#ffd29a'], fog: [46, 135], sun: '#ffe6b0', light: [.96, .76, .62], air: ['#ffe0b0', '#ffffff'], abyss: { type: 'water', colors: ['#155866', '#22808c', '#b0f0e4'] } },
    floorY: -12,
    palette: { top: '#dc9866', side: '#b0502e', under: '#72291e', trim: '#ffe2a8', pattern: 'stone' },
    skins: {
      ledge: { top: '#e2a06c', side: '#b85434', under: '#7c3024', trim: '#ffe2a8', pattern: 'sand' },
      high: { top: '#f0c088', side: '#cc6c42', under: '#963c28', trim: '#fff0c4', pattern: 'stone' },
      wharf: { top: '#a87850', side: '#74492e', under: '#4c2e20', trim: '#e8c890', pattern: 'wood' }
    },
    pieces, castles: [],
    start: [0, -8, 41], exit: [-35.8, 22, -30],
    checkpoints: [[0, -8, 40], [-22, -2, 23], [20, 8, 6], [30, 14, -31], [-10, 18, -30]],
    zones: [
      { x: 0, y: -8, z: 39, r: 6, yaw: null, pitch: .48, dist: 8.6 },
      { x: -18, y: -2, z: 19, r: 7, yaw: null, pitch: .5, dist: 9 },
      { x: 18, y: 8, z: 2, r: 9, yaw: null, pitch: .62, dist: 8.4 },
      { x: 30, y: 12, z: -20, r: 9, h: 5, yaw: null, pitch: .7, dist: 8 }
    ],
    marks: { gate: [2, 6, -47] },
    terraces: [terrace('t1', t1), terrace('t2', t2), terrace('t3', t3)],
    gates: [{ id: 'g1', x: -10, y: -2, z: 19, w: 5, yaw: PI / 2, after: 't1' }, { id: 'g2', x: 22, y: 8, z: -4.6, w: 5, yaw: 0, after: 't2' }],
    secrets: [[0, -8, -.5], [40, 10.5, 20.6]],
    cast: 'titanwalk',
    hazard: ['stomp', { color: '#e8c08a', name: 'FOOTFALL', look: 'foot' }],
    arrive: { style: 'sail', name: 'The egg raft', prop: eggRaft },
    leave: { style: 'slide', name: 'The egg raft', hint: 'Ride the log flume', prop: eggRaft },
    art(a) {
      wayfire(a, pieces);
      // the ledges are the tops of great red buttes standing in the river
      mass(a, -22, 23, 20, 18, -2.64, -14, red, { taper: .15 });
      mass(a, 20, 6, 20, 20, 7.36, -14, red);
      mass(a, -10, -30, 20, 20, 17.36, -14, red);
      mass(a, -35.8, -30, 14.4, 14.4, 21.36, -14, red, { taper: .2 });
      mass(a, 0, 40, 9, 8, -8.64, -14, red, { knobs: false });
      pillar(a, 40, 20.6, 4.2, 9.86, -14, red, { taper: .08 });
      // river carvings on the ledges: a coiled current and the egg it carries
      for (const [x, y, z] of [[-22, -2, 23], [20, 8, 6], [-10, 18, -30]]) {
        for (let i = 0; i < 44; i++) { const t = i * .36, r = 1.3 + i * .14; a.box(x + Math.sin(t) * r, y + .004 + (i % 2) * .002, z + Math.cos(t) * r, r * .36 + .1, .014, .3, i % 2 ? '#a85434' : '#f8cc90', 'plain', 0, t, 0); }
        a.box(x, y + .006, z, 1, .014, 1.3, '#fff0d0'); a.box(x, y + .005, z, 1.3, .012, .8, '#fff0d0');
      }
      // the gorge walls: stepped strata, low by the way in and soaring to the north
      for (const e of [-1, 1]) for (let i = 0; i < 12; i++) {
        const z = 40 - i * 8, x = e * (51 + Math.sin(i * 2.3 + e) * 2.4), top = -6 + i * 3.1 + Math.sin(i * 1.7 + e * 2) * 3;
        for (let y = -14, k = 0; y < top; y += 5.2, k++) { const hi = Math.min(top, y + 5.2), inset = k * .55; a.box(x + e * inset, (y + hi) / 2, z, 9 - (k % 2) * .9, hi - y + .05, 8.6, red[(k + (i % 2)) % 6], 'stone', 0, (i % 3 - 1) * .06, 0); }
        a.box(x + e * 1.4, top + .25, z, 8.6, .5, 8.2, '#e8a870', 'sand');
        if (i % 3 === 1) fir(a, x - e * 1.6, top + .5, z + 1, 1.3, ['#2e6444', '#3c7c4c']);
        if (i % 4 === 2 && top > 0) { const wx = x - e * 4.7; a.glow(wx, (top - 12) / 2, z, .3, top + 12, 2.2, '#9ae8ec'); a.glow(wx - e * .12, (top - 12) / 2, z + .6, .24, top + 11, .6, '#d8ffff'); a.sparkle(wx - e, -10.5, z, 2, ['#ffffff', '#c8fff8'], 1.6, 1); }
      }
      // the great log gate across the river, with water forcing through
      for (let i = 0; i < 30; i++) {
        const x = -34 + i * 2.35, flume = x > -44 && x < -28, h = 22.5 + Math.sin(i * 1.9) * .7 + (i % 5 === 0 ? 2 : 0);
        if (flume) continue;
        a.box(x, (h - 14) / 2, -50 - (i % 2) * .25, 2.3, h + 14, 2.3, i % 2 ? '#8a5c34' : '#74492a', 'bark');
        a.box(x, h + .7, -50 - (i % 2) * .25, 1.5, 1.4, 1.5, '#c89860', 'wood', 0, PI / 4, 0);
      }
      for (const y of [-4, 7, 17, 21]) { a.box(1, y, -48.6, 70, y === 21 ? 1.6 : 1.2, .7, '#4a3a3c', 'metal'); for (let x = -32; x <= 34; x += 6) a.box(x, y, -48.1, .9, .9, .4, '#c8a060', 'metal', 0, 0, PI / 4); }
      for (const x of [-24, 30]) { for (let y = -14; y < 30; y += 6) a.box(x, y + 3, -50, 5.6, 6.05, 4.8, red[((y + 14) / 6 | 0) % 6], 'stone'); a.box(x, 34.6, -50, 6.8, 1.4, 6, '#e8a870', 'stone'); fir(a, x, 35.3, -50, 1.6, ['#2e6444', '#3c7c4c']); }
      for (const [x, y, w] of [[-12, 1, 3.6], [6, -3, 5], [18, 6, 2.6]]) { a.glow(x, (y - 12) / 2, -48.5, w, y + 12, .3, '#8ee4ea'); a.glow(x - w * .2, (y - 12) / 2, -48.3, w * .2, y + 12, .12, '#e8ffff'); a.glow(x, -11.6, -47, w + 2.4, .8, 3, '#e8ffff'); a.sparkle(x, -10.6, -46.6, w, ['#ffffff', '#c8fff8'], 2, 1.2); }
      // two great winch wheels that work the gate
      for (const [x, dir] of [[-4, 1], [13, -1]]) {
        a.box(x, 24, -47.6, 1.6, 1.6, 2, '#4a3a3c', 'metal'); rope(a, [x, 26, -47.4], [x + dir * 8, 8, -48], '#e8c890', .34, 0, 1.2);
        const wheel = a.group(x, 24, -46.4, (b, l) => {
          for (let k = 0; k < 16; k++) { const t = k * PI / 8; b.box(Math.cos(t) * 5.2, Math.sin(t) * 5.2, 0, .9, 2.14, .9, k % 2 ? '#a8743e' : '#8a5a30', 'wood', 0, 0, t); if (k % 2 === 0) b.box(Math.cos(t) * 6.3, Math.sin(t) * 6.3, .02, 1.3, .6, .6, '#c89860', 'wood', 0, 0, t); }
          for (let k = 0; k < 4; k++) b.box(0, 0, .03 * k, .7, 10.4, .5, '#74492a', 'wood', 0, 0, k * PI / 4);
          b.box(0, 0, .3, 2, 2, .8, '#4a3a3c', 'metal', 0, 0, PI / 4); l.box(0, 0, .75, .5, .5, .1, '#ffd27a', 'plain', 0, 0, PI / 4);
        });
        a.anim(dt => { wheel.rotation.z += dt * .16 * dir; });
      }
      // winches at the rope bridge ends, hung below the ledges
      for (const [x, y, z] of [[-12.4, -3.6, 13.4], [9.4, 6, -5.4]]) {
        a.box(x, y - 3.6, z, .7, 6, .7, '#5c3a24', 'wood');
        const drumw = a.group(x, y, z, b => { for (let k = 0; k < 4; k++) b.box(0, 0, k * .01, 2.2, 1.56 - k * .02, 1.56 - k * .02, '#e8c890', 'cloth', k * PI / 8, 0, 0); for (const e of [-1, 1]) { b.box(e * 1.25, 0, 0, .3, 2.6, .5, '#74492a', 'wood'); b.box(e * 1.26, 0, 0, .28, .5, 2.6, '#74492a', 'wood'); } });
        a.anim((dt, t) => { drumw.rotation.x = Math.sin(t * .5) * 1.4; });
      }
      // the log flume that takes the raft away
      for (let i = 0; i < 7; i++) {
        const z = -38.9 - i * 2.4, y = 21.2 - i * .65;
        a.box(-35.8, y, z, 5.6, .3, 2.5, i % 2 ? '#a8743e' : '#94622f', 'wood', -.26, 0, 0); a.glow(-35.8, y + .18, z, 4.4, .08, 2.45, i % 3 ? '#62ccd4' : '#a8f0f0', -.26, 0, 0);
        for (const e of [-1, 1]) a.box(-35.8 + e * 2.9, y + .5, z, .4, 1.1, 2.55, '#74492a', 'bark', -.26, 0, 0);
        if (i % 2) for (const e of [-1, 1]) a.box(-35.8 + e * 2.6, (y - 14) / 2 - .2, z, .5, y + 14, .5, '#5c3a24', 'wood');
      }
      for (const e of [-1, 1]) { lamp(a, -35.8 + e * 6.2, 22, -37.9, '#5c3a24'); a.box(-35.8 + e * 6.2, 18, -37.9, .8, 4.6, .8, '#5c3a24', 'wood'); }
      // the hermit's porch: a hut just off the far end of the deck
      pillar(a, 41.5, 27, 3, 10.4, -14, red, { taper: .08 });
      a.box(41.5, 12, 27, 3.6, 3, 3, '#a87850', 'wood'); for (const e of [-1, 1]) a.box(41.5 + e * 1.05, 14.3, 27, 2.6, .3, 3.8, '#3c7c4c', 'roof', 0, 0, -e * .6); a.glow(40.6, 11.8, 25.46, .8, 1, .06, '#ffc85a'); a.box(42.3, 11.5, 25.45, .9, 1.9, .08, '#4c2e20', 'wood'); a.smoke(42.5, 16, 27.5, ['#ffffff', '#ffe0c8'], 1);
      // pines rooted on the buttes' shoulders, below the walking floors
      for (const [x, y, z, k] of [[-34, -4, 30, 1], [-33, -6, 17, .8], [33.5, 2, -3, .9], [32, 4, 17, .7], [-23, 9, -43, 1], [2, 11, -42, .8], [13, -7, 42, 1], [-31, -8, 44, 1.2], [42, -6, -10, 1.3]]) { pillar(a, x, z, 1.8 * k, y, -14, red, { taper: .1 }); fir(a, x, y, z, k * 1.1, ['#2e6444', '#3c7c4c', '#4a8a50']); }
      // the walking mountain, far off and in no hurry
      const titan = a.group(24, -14, -92, (b, l) => {
        for (const [x, y, z, w, h, d, c] of [[0, 30, 0, 26, 15, 18, '#5c7480'], [-3, 40, -1, 18, 8, 14, '#688290'], [-6, 46, -2, 9, 6, 9, '#74909c'], [12, 33, 4, 11, 11, 10, '#6a8290'], [15, 27, 8, 7, 6, 6, '#607886']]) b.box(x, y, z, w, h, d, c, 'stone', 0, .2, 0);
        for (let i = 0; i < 12; i++) b.box(-9 + (i * 7) % 16, 40 + (i % 4) * 2.4 + (i < 6 ? 4 : 0), -4 + (i * 5) % 9, 2.6, 4.4, 2.6, i % 2 ? '#3c6a58' : '#4a7a60', 'leaf', 0, i, 0);
        for (const e of [-1, 1]) l.box(14 + e * 2.2, 29, 11.4, 1.3, .9, .2, '#ffe0a0', 'plain', 0, .2, 0);
      });
      const legs = [[-9, 7], [9, 7], [-9, -7], [9, -7]].map(([x, z], i) => a.group(24 + x, -14, -92 + z, b => { b.box(0, 14, 0, 6, 22, 6, i < 2 ? '#56707c' : '#4a626e', 'stone'); b.box(0, 2, .6, 8, 4.6, 8.4, i < 2 ? '#607a86' : '#52687a', 'stone'); }));
      a.anim((dt, t) => { const w = t * .55; titan.position.set(24 + Math.sin(t * .03) * 7, -14 + Math.abs(Math.sin(w)) * .9, -92); titan.rotation.z = Math.sin(w) * .02; legs.forEach((g, i) => { const k = w + (i === 0 || i === 3 ? 0 : PI); g.position.set(titan.position.x + (i % 2 ? 9 : -9), -14 + Math.max(0, Math.sin(k)) * 3, -92 + (i < 2 ? 7 : -7) + Math.cos(k) * 2.4); }); });
      for (const [x, z, h, w] of [[-70, -84, 40, 26], [-30, -108, 52, 34], [66, -100, 46, 30]]) for (let k = 0; k < 4; k++) a.glow(x, -12 + h * (k + .5) / 4, z, w * (1 - k * .16), h / 4 + .2, w * .7 * (1 - k * .16), ['#b86c58', '#cc8468', '#e09c78', '#f0b890'][k], 0, x * .1, 0);
    }
  };
})();

export const MAPS = { sky_farm: farm, sky_stalk: stalk, sky_pastures: pastures, sky_works: works, sky_castle: castle, sky_spire: spire, river_falls: falls, river_gorge: gorge };
