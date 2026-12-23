// Castle kit: towers, walls, gatehouses, keeps, bridges and a distant showcase castle, in five styles.
// castlePieces() is pure collision and walk data; createCastles() draws the matching art with kit blocks.
// A part's opts: {x,y,z (ground centre), yaw (multiple of PI/2), style, flag, ...}. Local +z is the "front".

export const CASTLE_STYLES = {
  stone: { tones: ['#6f6a76', '#8e8894', '#aba5ae'], trim: '#c6bfc2', dark: '#3b3643', roof: ['#3f62a0', '#34528a'], soffit: '#4a3426', floor: ['#9d98a4', '#928d99'],
    lift: 1.14, brick: 'brick', wood: '#72502f', iron: '#474752', metal: '#e8b84a', warm: ['#ffbe4f', '#ffe39a'], flag: '#d9453d', base: ['#5f8038', '#77994a'] },
  cloud: { tones: ['#b7b3da', '#d8d4ec', '#f3eff8'], trim: '#ffffff', dark: '#6a5f96', roof: ['#e7788e', '#d2637f'], soffit: '#8a6f9a', floor: ['#e8e4f4', '#dcd7ee'],
    lift: 1.34, brick: 'brick', wood: '#a8784e', iron: '#8a86ae', metal: '#ffcc55', warm: ['#ffc56a', '#fff0b8'], flag: '#3fb6c9', base: ['#d8d5f2', '#bfbbe6'] },
  cliff: { tones: ['#8c4f37', '#ae6c45', '#cb9060'], trim: '#e6bd88', dark: '#4e2a22', roof: ['#3d8a72', '#31745f'], soffit: '#5a3422', floor: ['#bd8f68', '#b08460'],
    lift: 1.14, brick: 'stone', wood: '#6a4428', iron: '#4e4648', metal: '#e3b25a', warm: ['#ffb347', '#ffdf8e'], flag: '#f0a830', base: ['#9c6446', '#7e4c36'] },
  thorn: { tones: ['#342b41', '#4a3d57', '#625170'], trim: '#86708f', dark: '#1d1826', roof: ['#8a2442', '#6e1c38'], soffit: '#2a1a24', floor: ['#564a63', '#4e435b'],
    lift: 1.16, brick: 'brick', wood: '#4a2e30', iron: '#2c2836', metal: '#c9913f', warm: ['#ff8a3c', '#ffc46a'], flag: '#b42c5c', base: ['#4a7a3c', '#e8486a'] },
  sunken: { tones: ['#2e5a62', '#447a78', '#649c8e'], trim: '#a4cbb4', dark: '#173640', roof: ['#d0685c', '#b4544e'], soffit: '#24424a', floor: ['#739f94', '#699489'],
    lift: 1.2, brick: 'stone', wood: '#4e5a44', iron: '#35505a', metal: '#dcc06a', warm: ['#ffd36a', '#fff2b0'], flag: '#ff8a70', base: ['#3f9a52', '#ec7682', '#d4ddc8'] }
};

const DEFAULTS = {
  tower: { r: 3, h: 12, roof: 'cone', walk: false }, wall: { len: 12, h: 5, walk: true }, gatehouse: { h: 9 },
  keep: { w: 14, d: 12, h: 16, top: 'spire' }, drawbridge: { len: 8, w: 5, posts: true }, bridge: { len: 12, w: 4, depth: 7 }, hero: { s: 1, base: 12 }
};
const settle = (part, o) => {
  const s = { x: 0, y: 0, z: 0, yaw: 0, style: 'stone', ...DEFAULTS[part] };
  for (const k in o) if (o[k] !== undefined) s[k] = o[k];
  if (part === 'gatehouse') s.h = Math.max(7, s.h);
  return s;
};
const tidy = v => Math.round(v * 1e5) / 1e5;

// Pure: the walkable and solid pieces of a part, in layers.js format. All hidden: the castle art covers them.
export function castlePieces(part, opts = {}) {
  if (!DEFAULTS[part] || part === 'hero') return [];
  const o = settle(part, opts), c = Math.cos(o.yaw), s = Math.sin(o.yaw);
  const at = (lx, lz) => ({ x: tidy(o.x + lx * c + lz * s), z: tidy(o.z - lx * s + lz * c) });
  const block = (lx, w, d, y0, y1, top) => ({ k: 'block', ...at(lx, 0), w, d, y0: tidy(y0), y1: tidy(y1), yaw: o.yaw, top: !!top, hide: true });
  const deck = (y, w, d) => ({ k: 'deck', ...at(0, 0), y: tidy(y), w, d, yaw: o.yaw, thick: .6, hide: true });
  if (part === 'tower') return [{ k: 'column', ...at(0, 0), r: o.r, y0: o.y, y1: o.y + o.h, top: !!(o.walk && o.roof === 'crenel'), hide: true }];
  if (part === 'wall') return [block(0, o.len, 3, o.y, o.y + o.h, o.walk)];
  if (part === 'gatehouse') return [block(-4, 4, 6, o.y, o.y + o.h), block(4, 4, 6, o.y, o.y + o.h), block(0, 4, 6, o.y + 5, o.y + o.h), deck(o.y + o.h, 12, 6)];
  if (part === 'keep') return [block(0, o.w, o.d, o.y, o.y + o.h, o.top === 'walk')];
  return [deck(o.y, o.w, o.len)];                                  // drawbridge and bridge: len runs along local z
}

export function createCastles(THREE, kit) {
  const PI = Math.PI, TAU = PI * 2;
  const tone = new THREE.Color(), mix = new THREE.Color();
  const shade = (hex, f) => '#' + mix.set(hex).multiplyScalar(f).getHexString();

  /* ---------- one part being built: lit blocks, glowing blocks, waving cloth ---------- */
  // lit blocks are lifted past their hex so pale stone stays pale under the game's soft light
  const bright = (B, k) => ({
    box(x, y, z, w, h, d, c, ...rest) { B.box(x, y, z, w, h, d, tone.set(c).multiplyScalar(k), ...rest); return this; },
    mesh: (parent, mat) => B.mesh(parent, mat), get size() { return B.size; }
  });
  function maker(part, o) {
    const S = CASTLE_STYLES[o.style] ?? CASTLE_STYLES.stone;
    let seed = 1 + (Math.abs(Math.round(o.x * 73 + o.z * 179 + o.y * 37 + o.yaw * 11 + (o.seed ?? 0) * 997 + part.length * 131)) % 2147483000);
    const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    R(); R(); R();
    const m = { part, o, S, style: CASTLE_STYLES[o.style] ? o.style : 'stone', flag: o.flag ?? S.flag, roof: o.roofColor ? [o.roofColor, shade(o.roofColor, .84)] : S.roof,
      b: bright(kit.builder(.7), S.lift), l: kit.builder(1), c: bright(kit.builder(1), S.lift), waves: [], extra: [] };
    m.R = R; m.rr = (a, b) => a + R() * (b - a); m.pick = list => list[R() * list.length | 0];
    m.box = (...a) => m.b.box(...a); m.glow = (...a) => m.l.box(...a);
    return m;
  }
  // a flat face to draw on: u runs along it, n points out of it, rz tilts within it
  function face(m, ox, oz, ry) {
    const s = Math.sin(ry), c = Math.cos(ry);
    const put = B => (u, y, n, w, h, d, col, kind = 'plain', rz = 0, rx = 0, sh = 0) => B.box(ox + u * c + n * s, y, oz - u * s + n * c, w, h, d, col, kind, rx, ry, rz, sh);
    const f = put(m.b); f.glow = put(m.l); f.cloth = put(m.c); f.ry = ry;
    f.at = (u, n) => [ox + u * c + n * s, oz - u * s + n * c];
    return f;
  }
  const sides = (m, cx, cz, w, d) => [
    { f: face(m, cx, cz + d / 2, 0), len: w }, { f: face(m, cx, cz - d / 2, PI), len: w },
    { f: face(m, cx + w / 2, cz, PI / 2), len: d }, { f: face(m, cx - w / 2, cz, -PI / 2), len: d }];

  // a ring of N flat segments whose outer faces sit at radius ap
  function ring(m, cx, cz, y0, y1, ap, t, col, kind = 'stone', N = 12, tilt = 0, sh = 0, turn = 0, first = 0) {
    t = Math.min(t, ap);
    const side = 2 * ap * Math.tan(PI / N);
    for (let k = first; k < N; k++) {
      const a = turn + k / N * TAU, lift = (k & 1) * .006;
      m.box(cx + Math.sin(a) * (ap - t / 2), (y0 + y1) / 2 + lift, cz + Math.cos(a) * (ap - t / 2), side, y1 - y0, t, col, kind, tilt, a, 0, sh);
    }
  }
  // a solid N-sided disc (N even) with its top at `top`
  function disc(m, cx, cz, top, thick, ap, col, kind = 'stone', N = 12, turn = 0) {
    const side = 2 * ap * Math.tan(PI / N);
    for (let k = 0; k < N / 2; k++) m.box(cx, top - thick / 2 - k * .003, cz, side, thick, ap * 2, col, kind, 0, turn + k / N * TAU);
  }

  /* ---------- details ---------- */
  // an arched window: dark reveal, warm panes, mullions, jambs, sill and a pointed head
  function window_(m, f, u, y, w, h, n = 0, slim = false) {
    const S = m.S;
    f(u, y, n + .02, w + .14, h + .14, .05, S.dark);
    if (slim) f.glow(u, y, n + .05, w, h, .03, S.warm[0]);
    else {
      f.glow(u, y - h * .25, n + .05, w, h * .5, .03, S.warm[0]); f.glow(u, y + h * .25, n + .05, w, h * .5, .03, S.warm[1]);
      f(u, y, n + .08, .08, h, .04, S.dark); f(u, y + h * .06, n + .08, w, .08, .04, S.dark);
    }
    for (const s of [-1, 1]) f(u + s * (w / 2 + .1), y, n + .09, .16, h + .05, .2, S.trim, 'stone');
    f(u, y - h / 2 - .11, n + .14, w + .5, .16, .3, S.trim, 'stone');
    for (const s of [-1, 1]) f(u + s * w * .25, y + h / 2 + .15, n + .1, w * .68, .18, .22 + s * .006, S.trim, 'stone', -s * .5);
  }
  // an arrow slit with a thin glow inside a stone surround
  function slit(m, f, u, y, h = 1.1, n = 0) {
    const S = m.S;
    f(u, y, n + .02, .34, h + .1, .05, S.dark);
    f.glow(u, y, n + .05, .12, h * .84, .03, S.warm[0]); f.glow(u, y + h * .12, n + .055, .34, .12, .03, S.warm[0]);
    for (const s of [-1, 1]) f(u + s * .25, y, n + .06, .16, h + .1, .16, S.trim, 'stone');
    f(u, y - h / 2 - .1, n + .09, .74, .14, .22, S.trim, 'stone'); f(u, y + h / 2 + .1, n + .08, .7, .16, .2, S.trim, 'stone');
  }
  // an arched plank door with iron bands
  function door(m, f, u, w, h, n = 0) {
    const S = m.S, sp = h - w * .42;
    f(u, sp / 2, n + .05, w, sp, .1, S.wood, 'wood');
    f(u, sp + w * .1, n + .048, w * .84, w * .24, .1, S.wood, 'wood'); f(u, sp + w * .28, n + .046, w * .52, w * .18, .1, S.wood, 'wood');
    f(u, h / 2 - .1, n + .11, .08, h - .25, .04, S.dark);
    for (const y of [.55, sp - .25]) f(u, y, n + .12, w * .94, .12, .05, S.iron, 'metal');
    for (const s of [-1, 1]) f(u + s * (w / 2 + .14), sp / 2, n + .14, .3, sp, .3, S.trim, 'stone');
    f(u + .2, sp * .55, n + .15, .14, .14, .08, S.metal, 'metal');
    for (let i = 0; i <= 4; i++) { const a = i / 4 * PI; f(u - Math.cos(a) * (w / 2 + .12), sp + Math.sin(a) * (w * .46), n + .15, w * .5, .28, .32 + (i & 1) * .03, i === 2 ? S.metal : S.trim, 'stone', PI / 2 - a); }
  }
  // brackets and a ledge just under a walk or roof edge
  function corbels(m, f, len, top, col, gap = .95, single = false) {
    const S = m.S, count = Math.max(2, Math.round(len / gap)), step = len / count;
    f(0, top - .11, .15, len + .02, .2, .32, col, 'stone');
    for (let i = 0; i < count; i++) {
      const u = -len / 2 + (i + .5) * step;
      if (single) { f(u, top - .42, .11, .36, .44, .24, S.trim, 'stone'); continue; }
      f(u, top - .36, .13, .3, .3, .28, S.trim, 'stone'); f(u, top - .62, .06, .3, .24, .14, shade(S.trim, .82), 'stone');
    }
  }
  // curb plus merlons with real gaps, kept inside the last .3 of a walk
  function merlons(m, f, len, top, gaps = [], col = m.S.tones[2], pitch = 1.3) {
    const S = m.S, open = u => gaps.some(([a, b]) => u > a && u < b);
    let from = -len / 2;
    for (const [a, b] of [...gaps, [len / 2, len / 2]].sort((p, q) => p[0] - q[0])) {
      const to = Math.min(a, len / 2);
      if (to - from > .05) f((from + to) / 2, top + .15, -.135, to - from, .3, .29, col, 'stone');
      from = Math.max(from, b);
    }
    const count = Math.max(2, Math.round((len + .55) / pitch)), w = Math.min(pitch * .57, len / count * .62), step = (len - w) / Math.max(1, count - 1);
    for (let i = 0; i < count; i++) {
      const u = -len / 2 + w / 2 + i * step;
      if (open(u - w / 2) || open(u + w / 2)) continue;
      f(u, top + .56, -.14, w - .04, .52, .27, col, 'stone'); f(u, top + .86, -.14, w + .02, .1, .3, S.trim, 'stone');
    }
  }
  // paving tiles whose tops are exactly at y
  function paving(m, cx, cz, w, d, y, thick = .2) {
    const nx = Math.max(1, Math.round(w / 1.5)), nz = Math.max(1, Math.round(d / 1.5));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++)
      m.box(cx - w / 2 + (i + .5) * w / nx, y - thick / 2, cz - d / 2 + (j + .5) * d / nz, w / nx, thick, d / nz, m.S.floor[(i + j) & 1], 'stone');
  }
  // single stones standing a little proud, lighter and darker than their band; `keep` lists [u0,u1,y0,y1] to avoid
  function proud(m, f, len, y0, y1, col, count, keep = [], n = 0) {
    const used = keep.slice();
    for (let i = 0, made = 0; i < count * 3 && made < count; i++) {
      const w = m.rr(.42, .86), h = m.rr(.24, .34), u = m.rr(-len / 2 + w / 2 + .05, len / 2 - w / 2 - .05), y = m.rr(y0 + h / 2, y1 - h / 2);
      if (len < w + .1 || used.some(([a, b, c, d]) => u + w / 2 > a && u - w / 2 < b && y + h / 2 > c && y - h / 2 < d)) continue;
      used.push([u - w / 2, u + w / 2, y - h / 2, y + h / 2]); made++;
      f(u, y, n + .03, w, h, .07 + m.R() * .02, shade(col, m.R() < .5 ? .84 : 1.13), 'stone');
    }
  }
  // alternating long and short corner stones up a square corner
  function quoins(m, x, z, sx, sz, y0, y1, step = .66) {
    const count = Math.max(1, Math.floor((y1 - y0) / step));
    for (let i = 0; i < count; i++) {
      const lx = i & 1 ? .46 : .84, lz = i & 1 ? .84 : .46;
      m.box(x - sx * (lx / 2 - .07), y0 + (i + .5) * step, z - sz * (lz / 2 - .07), lx, step * .82, lz, i & 1 ? m.S.trim : shade(m.S.trim, .9), 'stone');
    }
  }
  // two shallow steps of a battered base around a square block
  function plinth(m, cx, cz, w, d, out = .28) {
    const S = m.S, dark = shade(S.tones[0], .82);
    m.box(cx, .24, cz, w + out * 2, .48, d + out * 2, dark, 'stone', 0, 0, 0, .15);
    m.box(cx, .7, cz, w + out, .46, d + out, S.tones[0], 'stone');
  }
  // what grows, piles or clings around the foot of a face
  function footing(m, f, len, n, count) {
    const S = m.S, B = S.base;
    for (let i = 0; i < count; i++) {
      const u = m.rr(-len / 2 + .25, len / 2 - .25), deep = m.R() * .03;
      if (m.style === 'cloud') {
        f(u, .16, n + .03, m.rr(.55, .9), m.rr(.28, .4), .36 + deep, B[0], 'snow'); f(u + m.rr(-.3, .3), .4, n - .02 + deep, m.rr(.3, .5), m.rr(.2, .3), .28, B[1], 'snow');
      } else if (m.style === 'cliff') {
        f(u, m.rr(.1, .24), n + .04, m.rr(.4, .8), m.rr(.3, .6), .34 + deep, m.pick(B), 'stone', m.rr(-.3, .3));
      } else if (m.style === 'thorn') {
        let x = u, y = .1;
        for (let k = 0; k < 3 + (m.R() * 4 | 0); k++) {
          const lean = m.rr(-.8, .8), x2 = Math.max(-len / 2 + .15, Math.min(len / 2 - .15, x - Math.sin(lean) * .55)), y2 = y + Math.cos(lean) * .55;
          f((x + x2) / 2, (y + y2) / 2, n + .02 + k * .002, .13, .66, .12, B[0], 'bark', lean);
          f((x + x2) / 2 + (k & 1 ? .14 : -.14), (y + y2) / 2, n + .06, .1, .1, .1, B[1], 'plain', .8);
          x = x2; y = y2;
        }
        f(x, y + .05, n + .1, .22, .22, .12, B[1], 'leaf', .8);
      } else if (m.style === 'sunken') {
        f(u, m.rr(.05, .3), n + .02, m.rr(.3, .6), m.rr(.2, .4), .24 + deep, B[0], 'leaf');
        if (m.R() < .6) { f(u + .3, .3, n + .06, .16, .6, .16, B[1], 'bone', m.rr(-.3, .3)); f(u + .44, .46, n + .06, .28, .13, .13, B[1], 'bone', .5); }
        f(u - .3, m.rr(.8, 1.8), n - .02 + deep, .2, .2, .12, B[2], 'bone', .8);
      } else {
        f(u, .1 + deep, n + .02, m.rr(.45, 1.05), m.rr(.14, .28), .2 + deep, B[0], 'leaf');
        f(u + m.rr(-.3, .3), m.rr(.3, .95), n - .08 + deep, m.rr(.18, .42), m.rr(.12, .3), .1, B[1], 'leaf');
      }
    }
  }

  /* ---------- cloth that moves: pole flags, hanging banners, weed ---------- */
  function wave(m, start, kind, anchor, dir, len) {
    if (m.c.size > start) m.waves.push({ from: start * 36, to: m.c.size * 36, kind, anchor, dir, len, phase: m.R() * TAU });
  }
  function flag(m, x, y, z, len = 1.5, hgt = .85, wind = 0) {
    const S = m.S, start = m.c.size, c = Math.cos(wind), s = -Math.sin(wind), N = 4, w = len / N;
    m.box(x, y + .2, z, .11, hgt + 1.1, .11, S.wood, 'wood'); m.box(x, y + hgt / 2 + .82, z, .22, .22, .22, S.metal, 'metal', 0, .785);
    const top = y + hgt / 2 + .68;
    for (let i = 0; i < N; i++) {
      const d = (i + .5) * w, h = hgt * (1 - i * .09), px = x + c * d, pz = z + s * d;
      if (i < N - 1) m.c.box(px, top - hgt / 2, pz, w + .01, h, .07, i & 1 ? shade(m.flag, .86) : m.flag, 'cloth', 0, wind);
      else for (const k of [-1, 1]) m.c.box(px, top - hgt / 2 + k * h * .31, pz, w, h * .34, .07, m.flag, 'cloth', 0, wind);
      if (i === 1) m.c.box(px, top - hgt / 2, pz, w * .8, w * .8, .11, S.metal, 'cloth', 0, wind, .785);
    }
    m.c.box(x + c * len * .4, top + .01, z + s * len * .4, len * .8, .08, .09, S.metal, 'cloth', 0, wind);
    wave(m, start, 'flag', [x, top - hgt / 2, z], [c, s], len);
  }
  function banner(m, f, u, top, n, w, h) {
    const S = m.S, start = m.c.size, v = n + .15;
    f(u, top + .06, v, w + .3, .12, .12, S.wood, 'wood');
    for (const s of [-1, 1]) f(u + s * (w / 2 + .18), top + .06, v, .16, .2, .2, S.metal, 'metal');
    const body = h - w * .5;
    for (let i = 0; i < 3; i++) f.cloth(u, top - (i + .5) * body / 3, v, w, body / 3 + .004, .06, m.flag, 'cloth');
    for (const s of [-1, 1]) {
      f.cloth(u + s * w * .36, top - body / 2, v + .012, w * .1, body - .1, .06, S.metal, 'cloth');
      f.cloth(u + s * w * .26, top - body - w * .2, v, w * .46, w * .44, .058, m.flag, 'cloth');
      f.cloth(u + s * w * .26, top - body - w * .43, v + .004, w * .24, w * .24, .056, m.flag, 'cloth', .785);
    }
    f.cloth(u, top - body * .45, v + .02, w * .36, w * .36, .06, S.metal, 'cloth', .785);
    f.cloth(u, top - body * .45, v + .035, w * .15, w * .15, .06, S.dark, 'cloth', .785);
    for (const s of [-1, 1]) f.cloth(u + s * w * .2, top - body * .45 + w * .22, v + .024, w * .16, w * .1, .05, S.metal, 'cloth', s * .6);
    const [x, z] = f.at(u, v);
    wave(m, start, 'banner', [x, top, z], [Math.sin(f.ry), Math.cos(f.ry)], h);
  }
  function weed(m, f, u, top, n, h) {
    const start = m.c.size;
    for (let i = 0; i * .34 < h; i++) f.cloth(u + Math.sin(i * 1.9) * .07, top - i * .34 - .17, n + .12, .18 - i * .006, .38, .06, i % 3 === 2 ? shade(m.S.base[0], 1.3) : m.S.base[0], 'leaf', Math.sin(i * 2.3) * .3);
    const [x, z] = f.at(u, n + .12);
    wave(m, start, 'weed', [x, top, z], [Math.sin(f.ry), Math.cos(f.ry)], h);
  }

  /* ---------- roofs ---------- */
  // stepped, overhanging rings of shingles with a soffit underneath; returns the tip height
  function cone(m, cx, cz, y0, R0, H, rings = 8, N = 12, finial = true) {
    const S = m.S, dh = H / rings;
    disc(m, cx, cz, y0 + .1, .16, R0 - .1, S.soffit, 'wood', N === 12 ? 12 : 8);
    for (let i = 0; i < rings; i++) {
      const r = R0 * Math.pow(1 - i / rings, .94) + .06, next = R0 * Math.pow(1 - (i + 1) / rings, .94) + .06, col = m.roof[i & 1], y = y0 + i * dh;
      if (r < R0 * .2 || r < .5) m.box(cx, y + dh * .6, cz, r * 1.8, dh * 1.25, r * 1.8, col, 'roof', 0, (i & 1) * .785);
      else ring(m, cx, cz, y - .02, y + dh * 1.22, r, r - next + .3, col, 'roof', r > 1.9 ? N : Math.min(N, 8), -Math.atan((r - next) / dh) * .42);
    }
    const tip = y0 + H;
    if (finial) {
      m.box(cx, tip + .18, cz, .42, .2, .42, S.metal, 'metal', 0, .785); m.box(cx, tip + .5, cz, .16, .6, .16, S.metal, 'metal');
      m.box(cx, tip + .86, cz, .32, .32, .32, S.metal, 'metal', .785, .785); m.box(cx, tip + 1.22, cz, .09, .45, .09, S.metal, 'metal');
    }
    return tip + 1.45;
  }
  function dome(m, cx, cz, y0, R0, N = 12) {
    const S = m.S, shape = [1, 1.1, 1.12, 1.03, .88, .68, .46, .24], dh = R0 * .2;
    disc(m, cx, cz, y0 + .1, .16, R0 - .08, S.soffit, 'wood', N);
    ring(m, cx, cz, y0, y0 + .28, R0 + .14, .5, S.metal, 'metal', N);
    shape.forEach((k, i) => {
      const r = R0 * k, y = y0 + .2 + i * dh, next = R0 * (shape[i + 1] ?? 0);
      if (i >= 7) m.box(cx, y + dh / 2, cz, r * 2, dh * 1.1, r * 2, m.roof[i & 1], 'roof', 0, .785);
      else ring(m, cx, cz, y, y + dh * 1.12, r, Math.max(.4, r - next + .35), m.roof[i & 1], 'scale', r > 1.3 ? N : 8);
    });
    const t = y0 + .2 + 8 * dh;
    m.box(cx, t + .2, cz, .62, .4, .62, S.metal, 'metal'); m.glow(cx, t + .55, cz, .3, .34, .3, S.warm[1]);
    m.box(cx, t + 1.05, cz, .12, 1.1, .12, S.metal, 'metal');
    return t + 1.6;
  }
  // a small corbelled turret hung on a corner, with a pointed cap
  function bartizan(m, x, z, y0, y1, r, roofH, withFlag, turn = 0) {
    const S = m.S, N = 6;
    disc(m, x, z, y0, .34, r * .82, S.trim, 'stone', 6, turn); disc(m, x, z, y0 - .32, .34, r * .5, S.tones[1], 'stone', 6, turn);
    ring(m, x, z, y0, y1, r, Math.min(r, .5), S.tones[2], S.brick, N, 0, 0, turn);
    ring(m, x, z, y0 - .02, y0 + .24, r + .12, .4, S.trim, 'stone', N, 0, 0, turn);
    ring(m, x, z, y1 - .22, y1, r + .14, .42, S.trim, 'stone', N, 0, 0, turn);
    const f = face(m, x, z, turn), sy = (y0 + y1) / 2 + .05, sh = Math.min(1, (y1 - y0) * .4);
    f(0, sy, r + .02, .34, sh + .14, .05, S.dark); f.glow(0, sy, r + .05, .14, sh, .03, S.warm[0]); f(0, sy - sh / 2 - .14, r + .1, .6, .13, .24, S.trim, 'stone');
    const tip = cone(m, x, z, y1, r + .34, roofH, 6, N, !withFlag);
    if (withFlag) flag(m, x, tip - .5, z, 1.2, .66);
  }

  /* ---------- tower ---------- */
  function tower(m) {
    const { r, h, roof } = m.o, S = m.S, side = 2 * r * Math.tan(PI / 12);
    const n = r < 2.2 ? 8 : 12, sideN = 2 * r * Math.tan(PI / n);
    // battered base
    ring(m, 0, 0, 0, .55, r + .46, .8, shade(S.tones[0], .78), 'stone', n, 0, .15, 0, 1);
    ring(m, 0, 0, .55, 1.05, r + .26, .6, shade(S.tones[0], .9), 'stone', n, 0, 0, 0, 1);
    // shaft: three tones, darkest low
    const head = h - Math.min(1.7, h * .2), bands = [1.05, head * .36, head * .68, head];
    for (let i = 0; i < 3; i++) ring(m, 0, 0, bands[i] - (i ? 0 : .02), bands[i + 1], r, .6, S.tones[i], S.brick, n, 0, .06);
    ring(m, 0, 0, bands[1] - .12, bands[1] + .12, r + .14, .4, S.trim, 'stone', n);
    // corbelled, jettied head
    for (let k = 0; k < n; k++) face(m, 0, 0, (k + .5) / n * TAU)(0, head - .26, r / Math.cos(PI / n) + .1, .34, .52, .36, S.trim, 'stone', 0, .25);
    ring(m, 0, 0, head, head + .26, r + .52, .8, S.trim, 'stone', n);
    ring(m, 0, 0, head + .26, h, r + .36, .8, S.tones[2], S.brick, n);
    // windows: a door at the front, two ranks up the shaft, small lights under the roof
    const faces = [0, 1, 2, 3].map(q => face(m, 0, 0, q * PI / 2));
    faces[0](0, .53, r - .2, sideN, 1.06, .5, shade(S.tones[0], .9), 'stone');          // fills the gap left in the base
    faces[0](0, .06, r + .3, sideN * .9, .12, .6, S.trim, 'stone');
    door(m, faces[0], 0, Math.min(1.3, sideN * .8), 2.3, r + .04);
    const wh = Math.min(1.15, h * .1), ww = Math.min(.62, sideN * .4);
    const low = (bands[1] + bands[2]) / 2, high = (bands[2] + head) / 2 - .1;
    faces.forEach((f, q) => {
      if (q % 2 === 0) window_(m, f, 0, low, ww, wh, r);
      else slit(m, f, 0, low, wh, r);
      if (h >= 9 && q % 2) window_(m, f, 0, high, ww, wh, r, true);
      else if (h >= 9) slit(m, f, 0, high, wh * .9, r);
      // little lights under the roof
      const ly = (head + h) / 2 + .1, lh = Math.min(.6, (h - head) * .38);
      f.glow(0, ly, r + .38, ww * .6, lh, .05, S.warm[0]); f(0, ly - lh / 2 - .08, r + .42, ww, .12, .18, S.trim, 'stone'); f(0, ly + lh / 2 + .08, r + .4, ww * .86, .14, .14, S.trim, 'stone');
    });
    // the roof
    if (roof === 'dome') { const t = dome(m, 0, 0, h, r + .55, n); flag(m, 0, t - .5, 0); }
    else if (roof === 'crenel') {
      if (n === 12) disc(m, 0, 0, h, .24, r + .1, S.floor[0], 'stone', 12); else disc(m, 0, 0, h, .24, r + .1, S.floor[0], 'stone', 8);
      ring(m, 0, 0, h, h + .3, r + .5, .3, S.trim, 'stone', n);
      const gap = 2 * (r + .5) * Math.tan(PI / n);
      for (let k = 0; k < n; k++) {
        const f = face(m, 0, 0, k / n * TAU);
        f(0, h + .57, r + .36, gap * .58, .54, .27, S.tones[2], 'stone'); f(0, h + .89, r + .36, gap * .66, .11, .34, S.trim, 'stone');
      }
      if (!m.o.walk) { cone(m, 0, 0, h + 1.5, r * .5, r * .9, 6, 8, false); ring(m, 0, 0, h - .1, h + 1.5, r * .4, .4, S.tones[1], S.brick, 8); flag(m, 0, h + 1.5 + r * .9, 0); }
    } else {
      const H = Math.max(2.4, Math.min(r * 2.25, h * .8)), tip = cone(m, 0, 0, h, r + .95, H, 8, n, false);
      // two dormer lights set into the shingles
      for (const a of [0, PI]) {
        const f = face(m, 0, 0, a), d = (r + .95) * .8, y = h + H * .24;
        f(0, y, d, .96, .9, 1.1, S.tones[2], 'stone'); f.glow(0, y - .02, d + .56, .44, .52, .03, S.warm[0]); f(0, y - .02, d + .59, .07, .52, .03, S.dark);
        for (const s of [-1, 1]) f(s * .33, y + .6, d + .06, .86, .18, 1.28 + s * .006, S.trim, 'stone', -s * .72);
      }
      m.box(0, tip - 1.05, 0, .34, .34, .34, S.metal, 'metal', .785, .785);
      flag(m, 0, tip - .7, 0, Math.min(1.8, .6 + r * .4), Math.min(1, .4 + r * .18));
    }
    // dressing, then loose stones fill whatever the 350 block allowance leaves
    for (let k = 1; k < n; k += m.style === 'thorn' ? 3 : 2) footing(m, face(m, 0, 0, k / n * TAU), sideN, r + (m.style === 'thorn' ? .2 : .3), 1);
    if (m.style !== 'thorn') for (const k of [2, n - 2]) footing(m, face(m, 0, 0, k / n * TAU), sideN, r + .3, 1);
    if (m.style === 'sunken') for (let k = 1; k < n; k += 4) weed(m, face(m, 0, 0, k / n * TAU), 0, head - .2, r + .42, m.rr(.7, 1.3));
    const spare = 346 - m.b.size - m.l.size - m.c.size;
    for (let i = 0; i < Math.min(spare, 34); i++) {
      const k = i * 5 % n, band = i % 3, f = face(m, 0, 0, k / n * TAU);
      // keep clear of the windows in the middle of the four cardinal faces
      const u = (k % (n / 4) === 0 ? (m.R() < .5 ? -1 : 1) * sideN * .5 : m.rr(-.3, .3) * sideN);
      f(u, m.rr(bands[band] + .3, bands[band + 1] - .3), r + .02, Math.min(.62, sideN * .34), m.rr(.22, .32), .07 + m.R() * .02, shade(S.tones[band], m.R() < .5 ? .83 : 1.15), 'stone');
    }
  }

  /* ---------- curtain wall ---------- */
  function wall(m) {
    const { len, h, walk } = m.o, S = m.S, top = h - .2;
    const cuts = [0, h * .34, h * .66, top];
    for (let i = 0; i < 3; i++) m.box(0, (cuts[i] + cuts[i + 1]) / 2, 0, len, cuts[i + 1] - cuts[i], 3, S.tones[i], S.brick, 0, 0, 0, .06);
    paving(m, 0, 0, len, 3, h);
    const dark = shade(S.tones[0], .82);
    m.box(0, .24, 0, len + .1, .48, 3.56, dark, 'stone', 0, 0, 0, .15); m.box(0, .7, 0, len + .06, .46, 3.3, S.tones[0], 'stone');
    m.box(0, h * .66, 0, len + .04, .2, 3.26, S.trim, 'stone');
    const bays = Math.max(1, Math.round(len / 4)), bay = len / bays;
    for (const [s, ry] of [[1, 0], [-1, PI]]) {
      const f = face(m, 0, s * 1.5, ry), keep = [];
      corbels(m, f, len, top, S.tones[2]);
      // buttresses between the bays
      for (let i = 1; i < bays; i++) {
        const u = -len / 2 + i * bay;
        f(u, h * .24, .21, .86, h * .48, .42, S.tones[0], S.brick); f(u, h * .48 + .08, .2, .94, .16, .5, S.trim, 'stone');
        f(u, h * .62, .12, .7, h * .26, .26, S.tones[1], S.brick); f(u, h * .76, .1, .76, .34, .24, S.trim, 'stone', 0, .6);
        keep.push([u - .5, u + .5, 0, h]);
      }
      for (let i = 0; i < bays; i++) {
        const u = -len / 2 + (i + .5) * bay, hang = s > 0 && h >= 4 && (bays < 3 ? i === 0 : i % 2 === 1);
        if (hang) { banner(m, f, u, h - .98, .06, Math.min(1.25, bay * .34), Math.min(2.5, h * .52)); keep.push([u - .95, u + .95, h * .3, h]); }
        else { if (h >= 4 && bay > 2.6 && s > 0) window_(m, f, u, h * .46, .6, .9); else slit(m, f, u, h * .46, Math.min(1.1, h * .24)); keep.push([u - .6, u + .6, h * .26, h * .66]); }
      }
      proud(m, f, len, .95, h * .34, S.tones[0], Math.round(len * .55), keep);
      proud(m, f, len, h * .36, h * .62, S.tones[1], Math.round(len * .45), keep);
      proud(m, f, len, h * .69, top - .72, S.tones[2], Math.round(len * .25), keep);
      footing(m, f, len, m.style === 'thorn' ? .02 : .34, Math.round(len * (m.style === 'thorn' ? .2 : .42)));
      if (m.style === 'sunken') for (let i = 0; i < len / 3; i++) weed(m, f, m.rr(-len / 2 + .4, len / 2 - .4), h * .66, .12, m.rr(.9, h * .5));
      // openings: [{x, w, side}] leaves a gap in the parapet where a ramp joins
      const gaps = (m.o.openings ?? []).filter(g => !g.side || g.side === s).map(g => [s * g.x - (g.w ?? 3) / 2, s * g.x + (g.w ?? 3) / 2]);
      merlons(m, f, len, h, gaps);
    }
    for (const [s, ry] of [[1, PI / 2], [-1, -PI / 2]]) slit(m, face(m, s * len / 2, 0, ry), 0, h * .46, Math.min(1.1, h * .24));
  }

  /* ---------- gatehouse ---------- */
  const archY = u => 2.9 + 1.85 * Math.sqrt(Math.max(0, 1 - (u / 2) ** 2));
  function gatehouse(m) {
    const h = m.o.h, S = m.S, top = h - .2;
    for (const s of [-1, 1]) {
      const cuts = [0, h * .34, h * .66, top];
      for (let i = 0; i < 3; i++) m.box(s * 4, (cuts[i] + cuts[i + 1]) / 2, 0, 4, cuts[i + 1] - cuts[i], 6, S.tones[i], S.brick, 0, 0, 0, .06);
      const dark = shade(S.tones[0], .82);
      m.box(s * 4.08, .24, 0, 4.4, .48, 6.56, dark, 'stone', 0, 0, 0, .15); m.box(s * 4.03, .7, 0, 4.2, .46, 6.3, S.tones[0], 'stone');
      for (const sz of [-1, 1]) { quoins(m, s * 6, sz * 3, s, sz, .93, h - .9); quoins(m, s * 2, sz * 3, -s, sz, .93, 2.9); }
    }
    // the mass over the passage, its plank ceiling and the string course
    m.box(0, (5 + top) / 2, 0, 4, top - 5, 6, h * .66 > 5 ? S.tones[2] : S.tones[1], S.brick);
    for (let i = 0; i < 5; i++) m.box(0, 4.93, -2 + i, 4.02, .16, .3, S.wood, 'wood');
    paving(m, 0, 0, 12, 6, h);
    // arches of angled stones front, back and mid passage, with solid spandrels above them
    for (const [z, ry, out] of [[3, 0, .16], [-3, PI, .16], [0, 0, 0]]) {
      const f = face(m, 0, z, ry), N = 11;
      for (let i = 0; i < N; i++) {
        const a = (i + .5) / N * PI, u = -Math.cos(a) * 2.16, y = 2.9 + Math.sin(a) * 2.01, tilt = Math.atan2(2.01 * Math.cos(a), 2.16 * Math.sin(a));
        f(u, y, out - .12, .6, .46, .5 + (i & 1) * .08, i === 5 ? S.metal : i & 1 ? S.trim : shade(S.trim, .86), 'stone', tilt);
      }
      for (let i = 0; i < 10; i++) {
        const u = -1.8 + i * .4, y = archY(u) - .02;
        if (y < 5) f(u, (y + 5) / 2, -.22, .4, 5 - y, .4, S.tones[1], 'stone');
      }
      if (out) for (const s of [-1, 1]) f(s * 2.24, 2.74, .1, .66, .3, .34, S.trim, 'stone');
    }
    // the portcullis hangs raised; open(0) lets it down
    const bars = bright(kit.builder(1), S.lift), tall = Math.min(4.6, h - 4.2);
    for (let i = 0; i < 7; i++) {
      const u = -1.8 + i * .6;
      bars.box(u, tall / 2 + .2, 2.3, .13, tall - .2, .13, S.iron, 'metal'); bars.box(u, .17, 2.3, .17, .17, .1, S.iron, 'metal', 0, 0, .785);
    }
    for (let y = .5; y < tall; y += .72) bars.box(0, y, 2.3, 3.86, .12, .1, S.iron, 'metal');
    m.extra.push({ builder: bars, set: (mesh, f) => { mesh.position.y = 3.75 * f; } });
    for (const [z, ry] of [[3, 0], [-3, PI]]) {
      const f = face(m, 0, z, ry), front = !ry;
      corbels(m, f, 12, top, S.tones[2]);
      for (const s of [-1, 1]) {
        // lanterns either side of the gate
        f(s * 2.55, 2.95, .3, .1, .1, .6, S.iron, 'metal'); f(s * 2.55, 2.86, .5, .46, .1, .46, S.iron, 'metal');
        f.glow(s * 2.55, 2.55, .5, .28, .46, .28, S.warm[0]); f(s * 2.55, 2.27, .5, .36, .1, .36, S.iron, 'metal');
        window_(m, f, s * 4, h * .72, .72, 1.1);
        if (front) banner(m, f, s * 4, Math.min(h * .56, h - 3.3), .04, 1.3, 2.9);
        else slit(m, f, s * 4, h * .36, 1.2);
        const u = s * 4;
        const keep = [[u - 1, u + 1, 1.4, h - 1], [s * 2.55 - .4, s * 2.55 + .4, 2, 3.2]].map(k => [k[0] - u, k[1] - u, k[2], k[3]]);
        const fs = face(m, f.at(u, 0)[0], z, ry);
        proud(m, fs, 3.3, .95, h * .34, S.tones[0], 6, keep); proud(m, fs, 3.3, h * .34, h * .66, S.tones[1], 6, keep); proud(m, fs, 3.3, h * .66, h - 1, S.tones[2], 4, keep);
        footing(m, fs, 3.6, m.style === 'thorn' ? .02 : .32, m.style === 'thorn' ? 1 : 2);
      }
      // a crest over the arch
      if (h >= 7.6) {
        f(0, h - 1.7, .1, 1.5, 1.4, .16, S.trim, 'stone'); f(0, h - 1.68, .2, 1.1, 1.05, .08, m.flag, 'cloth'); f(0, h - 2.34, .11, 1, 1, .12, S.trim, 'stone', .785);
        f(0, h - 1.68, .26, .5, .5, .08, S.metal, 'metal', .785); f(0, h - 1.68, .3, .2, .2, .06, S.dark, 'plain', .785);
        for (const s of [-1, 1]) f(s * .34, h - 1.33, .26, .34, .14, .07, S.metal, 'metal', s * .6);
      }
      const gaps = (m.o.openings ?? []).filter(g => g.side === (front ? 'front' : 'back')).map(g => [(front ? 1 : -1) * g.x - (g.w ?? 3) / 2, (front ? 1 : -1) * g.x + (g.w ?? 3) / 2]);
      merlons(m, f, 12, h, gaps);
    }
    for (const s of [-1, 1]) {
      const f = face(m, s * 6, 0, s * PI / 2);
      corbels(m, f, 6, top, S.tones[2]);
      slit(m, f, 0, h * .36, 1.2); window_(m, f, 0, h * .72, .66, 1);
      proud(m, f, 5, .95, h * .5, S.tones[0], 7, [[-.7, .7, h * .2, h * .52]]); footing(m, f, 5.4, m.style === 'thorn' ? .02 : .32, m.style === 'thorn' ? 1 : 3);
      const gaps = (m.o.openings ?? []).filter(g => g.side === (s > 0 ? 'right' : 'left')).map(g => [-s * (g.x ?? 0) - (g.w ?? 3) / 2, -s * (g.x ?? 0) + (g.w ?? 3) / 2]);
      merlons(m, f, 5.4, h, gaps);
    }
    // corner turrets, hung clear of the walk
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bartizan(m, sx * 6.5, sz * 3.5, h - 2.3, h + 2.65 + (sz < 0 ? .6 : 0), .95, sz < 0 ? 3.3 : 2.7, sz > 0, Math.atan2(sx, sz));
  }

  /* ---------- keep ---------- */
  function keep(m) {
    const { w, d, h } = m.o, S = m.S, walk = m.o.top === 'walk', top = walk ? h - .2 : h;
    const cuts = [0, h * .34, h * .67, top];
    for (let i = 0; i < 3; i++) m.box(0, (cuts[i] + cuts[i + 1]) / 2, 0, w, cuts[i + 1] - cuts[i], d, S.tones[i], S.brick, 0, 0, 0, .06);
    plinth(m, 0, 0, w, d, .34);
    for (const y of [h * .34, h * .67]) m.box(0, y, 0, w + .3, .24, d + .3, S.trim, 'stone');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) quoins(m, sx * w / 2, sz * d / 2, sx, sz, .93, h - 1, 1.15);
    const rows = [h * .2, h * .5, h * .81];
    sides(m, 0, 0, w, d).forEach(({ f, len }, q) => {
      const cols = len >= 13 ? 3 : len >= 8 ? 2 : 1, gap = len / (cols + (cols === 3 ? .4 : .6)), clear = [];
      corbels(m, f, len, walk ? top : h - .05, S.tones[2], 1.45, true);
      for (let j = 0; j < rows.length; j++) for (let i = 0; i < cols; i++) {
        const u = (i - (cols - 1) / 2) * gap, y = rows[j];
        if (j === 0 && Math.abs(u) < 2.4) continue;
        if (j === 0) slit(m, f, u, y, 1.3);
        else window_(m, f, u, y, j === 1 ? .85 : .7, j === 1 ? 1.5 : 1.15, 0, q !== 0);
        clear.push([u - .85, u + .85, y - 1.1, y + 1.4]);
      }
      if (q === 0) {
        // great door with two braziers, and banners either side
        const dh = Math.min(4, h * .3); door(m, f, 0, Math.min(2.6, len * .22), dh, .04);
        clear.push([-2.1, 2.1, 0, dh + 1]);
        for (const s of [-1, 1]) {
          f(s * 2.1, 1.5, .34, .14, 1.4, .14, S.iron, 'metal'); f(s * 2.1, 2.24, .34, .5, .16, .5, S.iron, 'metal'); f.glow(s * 2.1, 2.48, .34, .3, .36, .3, S.warm[0]); f.glow(s * 2.1, 2.74, .34, .16, .24, .16, S.warm[1]);
          if (len >= 10) { banner(m, f, s * gap * .5, h * .7, .12, 1.3, h * .28); clear.push([s * gap * .5 - .9, s * gap * .5 + .9, h * .38, h * .72]); }
        }
      }
      proud(m, f, len - 1.8, .95, h * .33, S.tones[0], Math.round(len * .28), clear); proud(m, f, len - 1.8, h * .36, h * .65, S.tones[1], Math.round(len * .18), clear);
      footing(m, f, len - .4, m.style === 'thorn' ? .02 : .38, Math.round(len * (m.style === 'thorn' ? .1 : m.style === 'sunken' ? .12 : .24)));
      if (m.style === 'sunken') weed(m, f, m.rr(-len / 2 + .6, len / 2 - .6), h * .34, .16, m.rr(1, 2.6));
      if (walk) merlons(m, f, len, h);
      else merlons(m, f, len, h, [], S.tones[2], 2.5);
    });
    if (walk) {
      paving(m, 0, 0, w, d, h);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) bartizan(m, sx * (w / 2 + .55), sz * (d / 2 + .55), h - 2.6, h + 2.7, 1.05, 3.2, true, Math.atan2(sx, sz));
      return;
    }
    // above the crenel cornice: a steep hipped roof with gables and a great tower through it
    const rise = Math.min(6, Math.min(w, d) * .48), steps = 9;
    for (let i = 0; i < steps; i++) {
      const k = i / steps;
      m.box(0, h + (i + .5) * rise / steps, 0, (w - 1) * (1 - k * .66), rise / steps * 1.06, (d - 1) * (1 - k * .92), m.roof[i & 1], 'roof');
    }
    m.box(0, h + rise + .1, 0, (w - 1) * .36, .22, .34, S.metal, 'metal');
    for (const s of [-1, 1]) {
      const f = face(m, 0, s * (d / 2 - .55), s > 0 ? 0 : PI);
      f(0, h + 1.1, -.5, 2.6, 2.2, 1.1, S.tones[2], S.brick); window_(m, f, 0, h + 1.2, .8, 1.1, .05);
      for (const k of [-1, 1]) f(k * .78, h + 2.72, -.5, 2.05, .3, 1.55 + k * .01, m.roof[1], 'roof', -k * .72);
      f(0, h + 2.42, 0, .9, .5, .16, S.tones[2], 'stone'); f(0, h + 3.5, -.2, .26, .5, .26, S.metal, 'metal', .785);
    }
    const tr = Math.min(w, d) * .2, th = h + rise + 3.2;
    ring(m, 0, 0, h + rise * .3, th, tr, .7, S.tones[2], S.brick, 8);
    for (const y of [h + rise + .5, th - .25]) ring(m, 0, 0, y - .15, y + .15, tr + .22, .6, S.trim, 'stone', 8);
    for (let q = 0; q < 4; q++) window_(m, face(m, 0, 0, q * PI / 2), 0, h + rise + 1.7, tr * .36, 1.1, tr, true);
    const tip = cone(m, 0, 0, th, tr + .8, tr * 2.9, 9, 8, false);
    flag(m, 0, tip - .7, 0, 2, 1.1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bartizan(m, sx * (w / 2 + .1), sz * (d / 2 + .1), h - 2.6, h + (sz < 0 ? 3.4 : 2.2), 1.2, 3.8, true, Math.atan2(sx, sz));
  }

  /* ---------- drawbridge ---------- */
  function drawbridge(m) {
    const { len, w } = m.o, S = m.S, planks = Math.max(4, Math.round(len / .55)), pd = len / planks;
    for (let i = 0; i < planks; i++) m.box(0, -.14, -len / 2 + (i + .5) * pd, w, .28, pd, shade(S.wood, i % 3 === 0 ? 1.18 : i % 3 === 1 ? 1 : .88), 'wood');
    // beams and boards underneath, iron-bound edges
    for (const x of [-w / 2 + .35, 0, w / 2 - .35]) m.box(x, -.44, 0, .4, .32, len - .06, shade(S.wood, .7), 'wood');
    for (let i = 0; i < 4; i++) m.box(0, -.44, -len / 2 + .3 + i * (len - .6) / 3, w - .1, .3, .34, S.iron, 'metal');
    for (const s of [-1, 1]) {
      m.box(s * (w / 2 - .09), .015, 0, .18, .05, len, S.iron, 'metal'); m.box(s * (w / 2 + .03), -.22, 0, .1, .42, len + .02, S.iron, 'metal');
      for (let i = 0; i < 6; i++) m.box(s * (w / 2 - .09), .06, -len / 2 + .4 + i * (len - .8) / 5, .12, .06, .12, S.metal, 'metal');
    }
    const top = 4.5, za = -len / 2 + .25;
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + .42);
      if (m.o.posts) {
        m.box(x, -1.4, za, .8, 3, .9, shade(S.tones[0], .9), S.brick, 0, 0, 0, .25); m.box(x, 2.3, za, .66, 4.5, .74, S.tones[1], S.brick);
        for (const y of [.14, 2.5]) m.box(x, y, za, .84, .2, .92, S.trim, 'stone');
        m.box(x, top + .28, za, .9, .26, .98, S.trim, 'stone');
        m.glow(x, top + .62, za, .3, .4, .3, S.warm[0]); m.box(x, top + .9, za, .5, .16, .5, S.iron, 'metal'); m.box(x, top + 1.08, za, .18, .22, .18, S.metal, 'metal', 0, .785);
      }
      // ring bolts and pulley
      m.box(s * (w / 2 - .1), .14, len / 2 - .4, .22, .26, .22, S.iron, 'metal'); m.box(s * (w / 2 - .02), top, za + .2, .16, .46, .46, S.iron, 'metal', .785);
    }
    // two chains of alternating links; open() tautens them
    const links = bright(kit.builder(1), S.lift), list = [], a = [len / 2 - .4, .3], b = [za + .22, top - .02], dist = Math.hypot(b[0] - a[0], b[1] - a[1]), count = Math.round(dist / .27), ang = Math.atan2(b[1] - a[1], a[0] - b[0]);
    for (const s of [-1, 1]) for (let i = 0; i <= count; i++) {
      const k = i / count, x = s * (w / 2 - .06), y = a[1] + (b[1] - a[1]) * k, z = a[0] + (b[0] - a[0]) * k;
      links.box(x, y, z, i & 1 ? .07 : .2, i & 1 ? .18 : .07, .33, i & 1 ? shade(S.iron, 1.5) : shade(S.iron, 1.2), 'metal', ang);
      list.push(k);
    }
    m.extra.push({ builder: links, set: (mesh, f) => {
      const p = mesh.geometry.attributes.position, base = mesh.userData.base ??= p.array.slice();
      for (let i = 0; i < list.length; i++) {
        const sag = Math.sin(list[i] * PI) * (1 - f) * 1.3;
        for (let v = i * 36; v < i * 36 + 36; v++) p.array[v * 3 + 1] = base[v * 3 + 1] - sag;
      }
      p.needsUpdate = true;
    } });
  }

  /* ---------- arched stone bridge ---------- */
  function bridge(m) {
    const { len, w } = m.o, S = m.S, depth = Math.max(2.4, m.o.depth), end = Math.min(1.5, len * .16), half = len / 2 - end;
    m.box(0, -.37, 0, w, .34, len, S.tones[2], S.brick);
    paving(m, 0, 0, w, len, 0);
    m.box(0, -.5, 0, w + .3, .16, len + .02, S.trim, 'stone');
    // the vault and the solid spandrels between it and the deck
    const rise = Math.min(depth - 1.2, half * .75), spring = -.95 - rise, N = 15, curve = z => spring + rise * Math.sqrt(Math.max(0, 1 - (z / half) ** 2));
    for (let i = 0; i < N; i++) {
      const a = i / N * PI, b = (i + 1) / N * PI, z0 = -Math.cos(a) * half, z1 = -Math.cos(b) * half, y0 = spring + Math.sin(a) * rise, y1 = spring + Math.sin(b) * rise;
      const L = Math.hypot(z1 - z0, y1 - y0);
      m.box(0, (y0 + y1) / 2 + .12, (z0 + z1) / 2, w + (i & 1 ? .16 : .24), .46, L + .1, i === 7 ? S.metal : i & 1 ? S.trim : shade(S.trim, .84), 'stone', -Math.atan2(y1 - y0, z1 - z0));
      const lo = Math.min(y0, y1) + .14;
      if (-.56 - lo > .05) m.box(0, (lo - .54) / 2, (z0 + z1) / 2, w - .04, -.54 - lo, Math.abs(z1 - z0) + .01, S.tones[1], S.brick);
    }
    // piers running down, with pointed cutwaters
    for (const s of [-1, 1]) {
      const z = s * (len / 2 - end / 2);
      m.box(0, (-.55 - depth) / 2, z, w, depth - .55, end, S.tones[0], S.brick, 0, 0, 0, .35);
      for (const x of [-1, 1]) {
        m.box(x * w / 2, (-1.6 - depth) / 2, z, end * .72, depth - 1.6, end * .72, S.tones[1], 'stone', 0, .785, 0, .35);
        m.box(x * w / 2, -1.45, z, end * .85, .3, end * .85, S.trim, 'stone', 0, .785);
      }
      if (m.style !== 'thorn') footingBelow(m, z - s * end / 2, w, depth);
    }
    // parapet with gaps, lamp posts at the corners, a keystone crest on each side
    for (const s of [-1, 1]) {
      const f = face(m, s * w / 2, 0, s * PI / 2), count = Math.max(3, Math.round(len / 1.05)), step = (len - .5) / count;
      for (let i = 0; i <= count; i++) {
        const u = -len / 2 + .25 + i * step, lamp = i === 0 || i === count;
        if (lamp) {
          f(u, .62, -.13, .36, 1.24, .28, S.tones[2], 'stone'); f(u, 1.3, -.13, .42, .14, .3, S.trim, 'stone');
          f.glow(u, 1.58, -.13, .24, .36, .22, S.warm[0]); f(u, 1.84, -.13, .38, .14, .3, m.roof[0], 'roof'); f(u, 1.99, -.13, .14, .18, .14, S.metal, 'metal');
        } else f(u, .28, -.14, .26, .56, .24, S.tones[2], 'stone');
      }
      f(0, .65, -.14, len - .7, .18, .27, S.trim, 'stone');
      f(0, -.62, .12, .55, .6, .14, S.metal, 'metal', .785);
      proud(m, f, len - 1.6, -1.2, -.56, S.tones[1], 5, [[-.6, .6, -2, 0]]);
      // little shields in the house colour on the spandrels
      if (len >= 8) for (const k of [-1, 1]) {
        const u = k * half * .76;
        f(u, -1.12, .06, .72, .62, .12, S.trim, 'stone'); f(u, -1.45, .055, .5, .5, .1, S.trim, 'stone', .785);
        f(u, -1.12, .13, .5, .46, .05, m.flag, 'cloth'); f(u, -1.36, .125, .34, .34, .05, m.flag, 'cloth', .785); f(u, -1.16, .17, .2, .2, .04, S.metal, 'metal', .785);
      }
    }
  }
  // growth clinging to the pier face under the arch
  function footingBelow(m, z, w, depth) {
    const B = m.S.base;
    for (let i = 0; i < 5; i++) {
      const x = m.rr(-w / 2 + .5, w / 2 - .5), y = -m.rr(depth * .6, depth - .3);
      m.box(x, y, z, m.rr(.4, .9), m.rr(.25, .6), .18 + i * .02, B[i % B.length], m.style === 'cloud' ? 'snow' : 'leaf');
    }
  }

  /* ---------- the distant showcase castle: about 40 wide and 50 tall at s = 1 ---------- */
  function hero(m) {
    const S = m.S, down = Math.max(3, m.o.base), rock = m.style === 'cloud' ? [S.base[1], S.base[0], S.base[0]] : [shade(S.tones[0], .72), shade(S.tones[0], .88), S.tones[0]];
    // the mount it stands on, narrowing down into the abyss
    const layers = 5;
    for (let j = 0; j < layers; j++) {
      const k = j / layers, y1 = -.4 - down * k, y0 = -.4 - down * (j + 1) / layers, W = 40 * (1 - k * .55), D = 28 * (1 - k * .55);
      m.box(0, (y0 + y1) / 2, 0, W - 2, y1 - y0 + .1, D - 2, rock[j % rock.length], m.style === 'cloud' ? 'snow' : 'stone', 0, 0, 0, .3);
      for (let i = 0; i < 14; i++) {
        const t = i / 14 * TAU + j * .7, x = Math.max(-1, Math.min(1, Math.sin(t) * 1.4)) * (W / 2 - 1.4), z = Math.max(-1, Math.min(1, Math.cos(t) * 1.4)) * (D / 2 - 1.4), g = m.rr(2.8, 5);
        m.box(x, (y0 + y1) / 2 + m.rr(-.8, .8), z, g, (y1 - y0) * m.rr(.8, 1.2), g, rock[(i + j) % rock.length], m.style === 'cloud' ? 'snow' : 'stone', 0, m.rr(0, 1.5));
      }
    }
    m.box(0, -.3, 0, 38, .6, 26, m.style === 'cloud' ? S.base[0] : S.floor[1], m.style === 'cloud' ? 'snow' : 'stone');

    // a lit window: surround, pane, sill
    const light = (f, u, y, w = .8, h = 1.5, n = 0) => {
      f(u, y + .08, n + .05, w + .4, h + .34, .12, S.trim, 'stone'); f.glow(u, y, n + .13, w, h, .06, m.R() < .75 ? S.warm[0] : S.warm[1]);
      f(u, y + h / 2 + .34, n + .05, (w + .4) * .7, (w + .4) * .7, .1, S.trim, 'stone', .785); f(u, y, n + .18, .14, h, .06, S.dark);
    };
    // a round tower with a jettied head and a steep roof; tip is the flag pole's foot
    const spire = (x, z, y0, y1, r, roofH, fl = true, lights = 2, N = 8) => {
      ring(m, x, z, y0, y0 + 1.1, r + .5, 1, rock[2], 'stone', N);
      const mid = y0 + (y1 - y0) * .5;
      ring(m, x, z, y0 + 1, mid, r, .9, S.tones[0], S.brick, N); ring(m, x, z, mid, y1 - 1.6, r, .9, S.tones[1], S.brick, N);
      ring(m, x, z, mid - .2, mid + .2, r + .2, .7, S.trim, 'stone', N);
      ring(m, x, z, y1 - 2, y1 - 1.5, r + .3, .8, S.trim, 'stone', N); ring(m, x, z, y1 - 1.6, y1, r + .55, 1.1, S.tones[2], S.brick, N);
      for (let i = 0; i < lights; i++) for (let q = 0; q < (N === 8 ? 3 : 4); q++) {
        const a = q === 0 ? 0 : q === 1 ? PI / 2 : q === 2 ? -PI / 2 : PI, f = face(m, x, z, a);
        light(f, 0, y0 + (y1 - y0) * (.3 + .36 * i / Math.max(1, lights - 1)), r * .28, r * .6, r);
      }
      for (const q of [0, 1, -1]) light(face(m, x, z, q * PI / 2), 0, y1 - .85, r * .2, .6, r + .52);
      const tip = cone(m, x, z, y1, r + 1.15, roofH, 7, N, !fl);
      if (fl) flag(m, x, tip - .6, z, 2.6, 1.4);
    };
    // a straight stretch of crenellated wall between two points (axis aligned)
    const curtain = (x0, z0, x1, z1, H, thick = 2) => {
      const alongX = z0 === z1, L = Math.abs(alongX ? x1 - x0 : z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const size = (a, b) => alongX ? [a, b] : [b, a];
      for (const [y0, y1, col, t] of [[0, H * .4, S.tones[0], thick + .4], [H * .4, H - .6, S.tones[1], thick], [H - .6, H, S.trim, thick + .5]]) {
        const [w, d] = size(L, t); m.box(cx, (y0 + y1) / 2, cz, w, y1 - y0, d, col, y1 < H ? S.brick : 'stone', 0, 0, 0, .1);
      }
      const n = Math.max(1, Math.round(L / 2));
      const s = alongX ? (cz > 0 ? 1 : -1) : (cx > 0 ? 1 : -1);
      for (let i = 0; i < n; i++) {
        const u = -L / 2 + (i + .5) * L / n;
        m.box(cx + (alongX ? u : s * (thick / 2 + .02)), H + .5, cz + (alongX ? s * (thick / 2 + .02) : u), ...[size(L / n * .55, .5)[0], 1, size(L / n * .55, .5)[1]], S.tones[2], 'stone');
      }
    };
    // curtain walls, four corner towers
    curtain(-16, 11, -4, 11, 8); curtain(4, 11, 16, 11, 8); curtain(-16, -11, 16, -11, 9); curtain(-17, -10, -17, 10, 8.5); curtain(17, -10, 17, 10, 8.5);
    for (const s of [-1, 1]) for (const u of [8, 13]) { const f = face(m, s * u, 12, 0); light(f, 0, 4.4, .6, 1.2); banner(m, face(m, s * 10.5, 12, 0), 0, 6.8, .1, 1.8, 4.4); if (u === 8) break; }
    spire(-16.4, 10.4, 0, 14, 2.7, 8); spire(16.4, 10.4, 0, 17, 2.9, 9); spire(-16, -10, 0, 23, 3, 10, true, 3); spire(16, -10, 0, 19, 2.6, 8.5);
    // the great gate
    for (const s of [-1, 1]) spire(s * 4.6, 11.4, 0, 11.5, 2, 6.2, true, 1);
    m.box(0, 8.4, 11, 6, 3.6, 2.8, S.tones[2], S.brick); m.box(0, 10.4, 11, 6.6, .5, 3.4, S.trim, 'stone');
    for (let i = 0; i < 4; i++) m.box(-2.25 + i * 1.5, 11.1, 12.4, .85, .9, .5, S.tones[2], 'stone');
    {
      const f = face(m, 0, 12, 0);
      m.box(0, 3.3, 10.2, 5.4, 6.6, .6, S.dark, 'plain'); f.glow(0, 2.5, -1.45, 3.4, 5, .1, S.warm[0]); f.glow(0, 1.6, -1.38, 2, 3.2, .1, S.warm[1]);
      for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * PI; f(-Math.cos(a) * 2.6, 4.4 + Math.sin(a) * 2.3, .25, 1.05, .8, .9 + (i & 1) * .1, i === 4 ? S.metal : S.trim, 'stone', PI / 2 - a); }
      for (const s of [-1, 1]) f(s * 2.6, 2.2, .25, .9, 4.4, 1, S.trim, 'stone');
      for (let i = 0; i < 6; i++) f(-1.75 + i * .7, 5.6, -.2, .16, 2.4, .16, S.iron, 'metal'); f(0, 5.3, -.2, 4.2, .16, .14, S.iron, 'metal');
      light(f, -1.6, 8.5, .7, 1.3, -.05); light(f, 1.6, 8.5, .7, 1.3, -.05);
      m.box(0, .05, 13.4, 5, .5, 3, S.wood, 'wood');
    }
    // the upper ward
    m.box(0, 7, -2.5, 22, 14, 13, S.tones[1], S.brick, 0, 0, 0, .25);
    m.box(0, 9.4, -2.5, 22.5, .5, 13.5, S.trim, 'stone'); m.box(0, 14, -2.5, 22.8, .6, 13.8, S.trim, 'stone');
    for (const { f, len } of sides(m, 0, -2.5, 22, 13)) {
      for (let i = 0; i < Math.floor(len / 2); i++) f(-len / 2 + 1 + i * 2 + (len % 2) / 2, 14.75, 0, 1.1, .95, .5, S.tones[2], 'stone');
      const n = Math.floor(len / 4.4);
      for (let i = 0; i < n; i++) light(f, (i - (n - 1) / 2) * 4.4, 11.6, .8, 1.6);
      for (const s of [-1, 1]) { f(s * (len / 2 - .6), 6.8, .25, 1.3, 13.6, .5, S.tones[0], S.brick); f(s * (len / 2 - .6), 13.6, .3, 1.5, .5, .7, S.trim, 'stone'); }
    }
    for (const s of [-1, 1]) spire(s * 11, 4, 0, 20, 1.9, 7, true, 2);
    // the keep, its turrets and the great spire: the highest point
    m.box(-1.5, 21.8, -4, 12, 15.6, 9, S.tones[2], S.brick, 0, 0, 0, .12);
    for (const y of [20, 25, 29.6]) m.box(-1.5, y, -4, 12.6, .45, 9.6, S.trim, 'stone');
    for (const { f, len } of sides(m, -1.5, -4, 12, 9)) {
      const n = len > 10 ? 3 : 2;
      for (const y of [17.4, 22.4, 27]) for (let i = 0; i < n; i++) light(f, (i - (n - 1) / 2) * 3.1, y, .85, 1.7);
      for (let i = 0; i < Math.floor(len / 1.9); i++) f(-len / 2 + .95 + i * 1.9, 30.4, 0, 1, 1, .45, S.tones[2], 'stone');
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bartizan(m, -1.5 + sx * 6, -4 + sz * 4.5, 24, 32.5 + (sz < 0 ? 2.5 : 0) + (sx < 0 ? 1 : 0), 1.5, 5.4, sz < 0 || sx > 0, Math.atan2(sx, sz));
    for (let i = 0; i < 5; i++) m.box(-1.5, 30 + i * .75, -4, 11 - i * 1.7, .8, 8 - i * 1.1, m.roof[i & 1], 'roof');
    ring(m, -1.5, -4, 30, 38.6, 3.02, 1.2, S.tones[2], S.brick, 8);
    for (const y of [34.4, 38.4]) ring(m, -1.5, -4, y - .3, y + .3, 3.3, 1, S.trim, 'stone', 8);
    for (let q = 0; q < 4; q++) light(face(m, -1.5, -4, q * PI / 2), 0, 36.2, 1, 2.2, 2.9);
    flag(m, -1.5, cone(m, -1.5, -4, 38.6, 4.1, 11, 11, 8, false) - .7, -4, 3.6, 1.9);
    // the high side spire and the flying bridge to it
    spire(10.5, -6, 14, 34, 2.1, 9, true, 2);
    m.box(6.4, 25.4, -5.4, 4, .7, 1.8, S.tones[1], S.brick);
    for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * PI; m.box(6.45 - Math.cos(a) * 2, 23.4 + Math.sin(a) * 1.5, -5.4, 1, .6, 1.5 + (i & 1) * .08, S.trim, 'stone', 0, 0, Math.atan2(1.5 * Math.cos(a), 2 * Math.sin(a))); }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) m.box(5 + i * .95, 26.15, -5.4 + s * .75, .45, .8, .25, S.tones[2], 'stone');
    // banners on the ward and keep fronts
    for (const u of [-6, 6]) banner(m, face(m, u, 4, 0), 0, 12.6, .1, 2, 5.6);
    banner(m, face(m, -1.5, .5, 0), 0, 24.4, .1, 2.2, 4.6);
    // what clings to it
    if (m.style === 'thorn') for (let i = 0; i < 9; i++) {
      let x = -18 + i * 4.4, y = -3;
      for (let k = 0; k < 6; k++) { const lean = m.rr(-.9, .9), x2 = x - Math.sin(lean) * 1.5, y2 = y + Math.cos(lean) * 1.5; m.box((x + x2) / 2, (y + y2) / 2, 12.9 + k * .02, .4, 1.8, .4, S.base[0], 'bark', 0, 0, lean); m.box((x + x2) / 2 + (k & 1 ? .4 : -.4), (y + y2) / 2, 13, .28, .28, .28, S.base[1], 'plain', 0, 0, .8); x = x2; y = y2; }
    } else {
      const cloud = m.style === 'cloud', kind = cloud ? 'snow' : 'leaf', tuft = (x, z, i) => {
        m.box(x, m.rr(-.6, .5) + i % 3 * .01, z, m.rr(1.8, 3.4), m.rr(1, cloud ? 2.4 : 1.6), m.rr(1.6, 2.4), S.base[i % 2], kind);
        if (cloud) m.box(x, m.rr(-2.5, -1), z * 1.02, m.rr(3, 4.6), m.rr(1.6, 2.6), m.rr(2.4, 3), S.base[1 - i % 2], kind);
      };
      for (let i = 0; i < 14; i++) tuft(-18 + i * 2.75 + m.rr(-.6, .6), 13 + m.rr(-.2, .4), i);
      for (let i = 0; i < 7; i++) tuft(-18 + i * 6 + m.rr(-1, 1), -12.8, i);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) tuft(s * 18.8, -9 + i * 4.6 + m.rr(-1, 1), i);
    }
  }

  const PARTS = { tower, wall, gatehouse, keep, drawbridge, bridge, hero };

  function build(part, opts = {}) {
    const o = settle(part, opts), group = new THREE.Group();
    group.name = 'castle:' + part;
    group.position.set(o.x, o.y, o.z); group.rotation.y = o.yaw;
    if (!PARTS[part]) return { group, update() {}, open() {}, dispose() { group.removeFromParent(); }, blocks: 0 };
    const m = maker(part, o);
    PARTS[part](m);
    // the showcase is backdrop, so it never dissolves
    const solid = part === 'hero' ? kit.MATS.body : kit.MATS.world, lamp = part === 'hero' ? kit.MATS.glow : kit.MATS.worldGlow;
    if (part === 'hero') group.scale.setScalar(o.s);
    m.b.mesh(group, solid); m.l.mesh(group, lamp);
    const cloth = m.c.mesh(group, solid);
    const home = cloth && cloth.geometry.attributes.position.array.slice();
    if (cloth) cloth.geometry.boundingSphere.radius += 1;
    const moving = m.extra.map(e => ({ set: e.set, mesh: e.builder.mesh(group, solid) })).filter(e => e.mesh);
    let clock = 0;
    function sway(t) {
      const p = cloth.geometry.attributes.position, A = p.array;
      for (const { from, to, kind, anchor, dir, len, phase } of m.waves) for (let v = from; v < to; v++) {
        const i = v * 3, x = home[i], y = home[i + 1], z = home[i + 2];
        if (kind === 'flag') {
          const d = Math.max(0, (x - anchor[0]) * dir[0] + (z - anchor[2]) * dir[1]), k = d / len, off = Math.sin(t * 6 - d * 3.4 + phase) * .2 * k;
          A[i] = x - dir[1] * off; A[i + 1] = y - .1 * k * k + Math.sin(t * 3.1 - d * 2 + phase) * .06 * k; A[i + 2] = z + dir[0] * off;
        } else {
          const k = Math.max(0, anchor[1] - y) / len, off = (kind === 'weed' ? .2 : .07) * k * (1 + Math.sin(t * (kind === 'weed' ? 1.3 : 1.9) - k * 3 + phase));
          A[i] = x + dir[0] * off; A[i + 2] = z + dir[1] * off;
          if (kind === 'weed') { const side = Math.sin(t * 1.1 - k * 4 + phase) * .18 * k; A[i] += dir[1] * side; A[i + 2] -= dir[0] * side; }
        }
      }
      p.needsUpdate = true;
    }
    const open = f => { const k = Math.max(0, Math.min(1, +f || 0)); for (const e of moving) e.set(e.mesh, k); };
    open(1);
    return {
      group, open,
      update(dt, t) { clock = Number.isFinite(t) ? t : clock + (dt || 0); if (cloth && m.waves.length) sway(clock); },
      dispose() { group.traverse(x => x.geometry?.dispose()); group.removeFromParent(); },
      blocks: m.b.size + m.l.size + m.c.size + m.extra.reduce((n, e) => n + e.builder.size, 0)
    };
  }
  return { build };
}
