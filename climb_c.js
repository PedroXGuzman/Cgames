// Elevation maps, set C: the Thorn Citadel and Moth Mint (shadow), then six maps of boards and toys (parlour).
// Pure data plus art functions: no imports, no THREE, no DOM. Map format: layers.js.
const { sin, cos, tan, atan2, hypot, sqrt, abs, max, min, ceil, round, sign, PI } = Math;
const TAU = PI * 2, MINT = '#9affd8';

/* ---------- pieces ---------- */
const deck = (x, y, z, w, d, o) => ({ k: 'deck', x, y, z, w, d, ...o });
const disc = (x, y, z, r, o) => ({ k: 'disc', x, y, z, r, ...o });
const ramp = (a, b, w, o) => ({ k: 'ramp', a, b, w, ...o });
const path = (pts, w, o) => ({ k: 'path', pts, w, ...o });
const helix = (x, z, r, w, y0, y1, a0, sweep, o) => ({ k: 'helix', x, z, r, w, y0, y1, a0, sweep, ...o });
const block = (x, z, w, d, y0, y1, o) => ({ k: 'block', x, z, w, d, y0, y1, top: true, ...o });
const column = (x, z, r, y0, y1, o) => ({ k: 'column', x, z, r, y0, y1, ...o });
// a radial deck: centre at radius r from (cx,cz) toward angle a, its length d pointing outwards
const spoke = (cx, cz, a, r, y, w, d, o) => deck(cx + sin(a) * r, y, cz + cos(a) * r, w, d, { yaw: a, ...o });
// the point on a spiral after turning f radians from its start
const onHelix = (h, f) => {
  const a = h.a0 + f * sign(h.sweep), flat = h.flat ?? .25, u = max(0, min(1, (f - flat) / (abs(h.sweep) - 2 * flat)));
  return [h.x + sin(a) * h.r, h.y0 + (h.y1 - h.y0) * u, h.z + cos(a) * h.r];
};
const spiralLine = (h, step = 3.2, from = 0, to = abs(h.sweep)) => {
  const n = max(1, ceil((to - from) * h.r / step));
  return Array.from({ length: n + 1 }, (_, i) => onHelix(h, from + (to - from) * i / n));
};
// camera hints along a spiral or a slope, so the view turns with you
const spiralZones = (h, o) => spiralLine(h, 5).map(([x, y, z]) => ({ x, y, z, r: 4, h: 1.6, yaw: 'path', pitch: .8, dist: 7.4, ...o }));
const slopeZones = (a, b, o) => {
  const L = hypot(b[0] - a[0], b[2] - a[2]), n = max(1, ceil(L / 5));
  return Array.from({ length: n + 1 }, (_, i) => ({ x: a[0] + (b[0] - a[0]) * i / n, y: a[1] + (b[1] - a[1]) * i / n, z: a[2] + (b[2] - a[2]) * i / n, r: 3.5, h: 1.8, yaw: 'path', ...o }));
};
const vista = (x, y, z, r = 7, o) => ({ x, y, z, r, h: 2, yaw: null, pitch: .74, dist: 8.2, ...o });

/* ---------- drawing helpers: `put` has the call shape of a.box ---------- */
const lamp = a => (x, y, z, w, h, d, c, k, rx = 0, ry = 0, rz = 0) => a.glow(x, y, z, w, h, d, c, rx, ry, rz);
// a solid n-sided drum, from crossed boxes (their tops are staggered so nothing flickers)
function drum(put, x, y0, y1, z, r, c, k = 'plain', n = 8, turn = 0) {
  const s = 2 * r * tan(PI / n);
  for (let i = 0; i < n / 2; i++) put(x, (y0 + y1) / 2 - i * .004, z, s, y1 - y0, r * 2, c, k, 0, turn + i * TAU / n, 0);
}
// a flat ring of n segments
function hoop(put, x, y, z, r, h, t, c, k = 'plain', n = 16, turn = 0, skip) {
  const s = 2 * r * tan(PI / n) + .03;
  for (let i = 0; i < n; i++) {
    const a = turn + i * TAU / n;
    if (!skip?.(a)) put(x + sin(a) * r, y + (i & 1) * .006, z + cos(a) * r, s, h, t, c, k, 0, a, 0);
  }
}
// a standing ring, facing the direction yaw
function wheel(put, x, y, z, r, t, d, c, k = 'plain', n = 16, yaw = 0, turn = 0) {
  const s = 2 * r * tan(PI / n) + .04;
  for (let i = 0; i < n; i++) {
    const a = turn + i * TAU / n, u = cos(a) * r, v = (i & 1) * .006;
    put(x + cos(yaw) * u + sin(yaw) * v, y + sin(a) * r, z - sin(yaw) * u + cos(yaw) * v, s, t, d, c, k, 0, yaw, a + PI / 2);
  }
}
function ball(put, x, y, z, r, col, k = 'plain', L = 6, n = 8, turn = 0) {
  for (let j = 0; j < L; j++) {
    const y0 = y - r + 2 * r * j / L, y1 = y0 + 2 * r / L, m = (y0 + y1) / 2 - y;
    drum(put, x, y0, y1, z, sqrt(max(0, r * r - m * m)) * .97 + r * .06, typeof col === 'function' ? col(j) : col, k, n, turn + j * .13);
  }
}
// a square bar from p to q
function beam(put, p, q, t, c, k = 'plain', tall = t) {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], flat = hypot(dx, dz);
  put((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, t, tall, hypot(flat, dy) + t * .3, c, k, -atan2(dy, flat), atan2(dx, dz), 0);
}
function chain(put, p, q, c, link = .7, t = .14) {
  const L = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = max(1, round(L / link)), yaw = atan2(q[0] - p[0], q[2] - p[2]), tip = -atan2(q[1] - p[1], hypot(q[0] - p[0], q[2] - p[2]));
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n;
    put(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u, i & 1 ? t : t * 2.6, i & 1 ? t * 2.6 : t, L / n * 1.2, c, 'metal', tip, yaw, 0);
  }
}
// points along a sagging string
const sag = (p, q, dip, n) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - sin(u * PI) * dip, p[2] + (q[2] - p[2]) * u]; });

// The wayfire: mint motes hovering beside the way, and a little of their dust over it.
function wayfire(a, lines, rate = 24) {
  const spots = [];
  for (const { pts, off = 2.9, every = 5.5, side = 1, corners = false } of lines) {
    const bends = corners ? pts.slice(1, -1) : [];         // keep clear of the round landings at corners
    let walked = every * .5, flip = side;
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dz = q[2] - p[2], L = hypot(dx, dz);
      if (L < .01) continue;
      for (; walked < L; walked += every) {
        const u = walked / L;
        const s = { x: p[0] + dx * u, y: p[1] + (q[1] - p[1]) * u, z: p[2] + dz * u, ox: dz / L * off * flip, oz: -dx / L * off * flip };
        if (bends.some(c => hypot(s.x + s.ox - c[0], s.z + s.oz - c[2]) < off + 1)) s.ox = s.oz = 0;
        spots.push(s);
        if (side === 0) flip = -flip;
      }
      walked -= L;
    }
  }
  const each = min(1.1, rate / max(1, spots.length));
  for (const s of spots) {
    if (s.ox || s.oz) {
      a.glow(s.x + s.ox, s.y + .12, s.z + s.oz, .2, .2, .2, MINT, .785, .785, 0);
      a.glow(s.x + s.ox, s.y - .14, s.z + s.oz, .07, .14, .07, MINT);
    }
    a.sparkle(s.x, s.y + 1, s.z, .35, [MINT, '#e4fff4'], each, .25);
  }
}

/* ================= props: what carries the goblins in and out (local coords, origin at their feet) ================= */
// the pneumatic tube capsule: brass end rings and ribs, open to the front and to the sky
function tubeCapsule(b, l) {
  drum(b.box, 0, -.12, .03, 0, 1.75, '#7a5a2a', 'metal', 12);
  drum(b.box, 0, .02, .05, 0, 1.45, '#8a2a44', 'cloth', 12);
  for (const z of [-1.55, 1.55]) {
    for (let i = 0; i <= 8; i++) { const a = -.15 + i / 8 * (PI + .3), x = cos(a) * 1.85, y = sin(a) * 1.85; if (abs(x) > .9 || z < 0) b.box(x, y, z, .78, .26, .3, '#d8a84a', 'metal', 0, 0, a + PI / 2); }
  }
  for (const s of [-1, 1]) {
    for (const y of [.25, .85]) b.box(s * 1.86, y, 0, .14, .14, 3.1, '#c8963a', 'metal');
    b.box(s * 1.8, .55, 0, .06, .46, 2.9, '#4a3a5a', 'metal');
    for (const z of [-.8, .2, 1.1]) l.box(s * 1.84, .55, z, .06, .24, .34, '#ffd86a');
  }
  l.box(0, 1.9, -1.55, .34, .34, .2, '#ffd86a', 'plain', 0, 0, .785);
}
// the dumbwaiter: a panelled box floor, two tall posts, a pulley beam and ropes
function dumbwaiter(b, l) {
  b.box(0, -.1, 0, 3.2, .24, 2.8, '#6a4228', 'wood');
  for (let i = 0; i < 5; i++) b.box(-1.2 + i * .6, .03, 0, .56, .02, 2.6, i % 2 ? '#8a5a34' : '#7a4e2c', 'wood');
  for (const s of [-1, 1]) {
    b.box(s * 1.7, 1.45, -.4, .2, 3.1, .2, '#4a2c1c', 'wood'); b.box(s * 1.7, .35, .4, .16, .7, 1.5, '#5a3822', 'wood'); b.box(s * 1.7, .76, .4, .24, .1, 1.62, '#d8a84a', 'metal');
    for (let y = 1.1; y < 6.6; y += .42) b.box(s * 1.28, y + 2, -.4, .08, .44, .08, '#c8a878', 'cloth', 0, y * 2, 0);
    l.box(s * 1.7, 2.6, -.24, .26, .34, .1, '#ffcf7a');
  }
  b.box(0, 3.05, -.4, 3.7, .24, .28, '#4a2c1c', 'wood'); b.box(0, .9, -1.32, 3.2, 1.8, .12, '#5a3822', 'wood');
  for (let i = 0; i < 5; i++) b.box(-1.2 + i * .6, .9, -1.24, .1, 1.7, .04, '#8a5a34', 'wood');
  b.box(0, 1.84, -1.3, 3.34, .14, .2, '#d8a84a', 'metal');
  wheel(b.box, 0, 3.55, -.4, .38, .14, .18, '#d8a84a', 'metal', 10);
}
// the trapdoor chute: a brass-lipped hatch with both doors swung up at the sides
function hatchChute(b, l) {
  drum(b.box, 0, -.1, .035, 0, 1.6, '#c8963a', 'metal', 12);
  drum(b.box, 0, .02, .05, 0, 1.35, '#24121c', 'plain', 12);
  drum(b.box, 0, .045, .06, 0, .8, '#10060c', 'plain', 12);
  for (const s of [-1, 1]) {
    b.box(s * 1.95, .8, 0, .2, 1.6, 2.1, '#8a5232', 'wood', 0, 0, -s * .3);
    for (const z of [-.7, 0, .7]) b.box(s * 1.86, .8, z, .1, 1.5, .1, '#d8a84a', 'metal', 0, 0, -s * .3);
    b.box(s * 1.64, .16, 0, .3, .2, 2.2, '#4a4458', 'metal');
    l.box(s * 2.18, 1.62, .8, .22, .22, .22, '#ffd86a', 'plain', .785, .785, 0);
  }
}
// the hollow marble: a swirled glass bowl of rings, open at the front
function hollowMarble(b, l) {
  drum(b.box, 0, -.14, .04, 0, 1.55, '#3a7ae0', 'metal', 12);
  drum(b.box, 0, .03, .055, 0, 1.05, '#8ae8ff', 'plain', 12);
  for (const [r, y, c] of [[1.78, .12, '#e84ab0'], [1.92, .5, '#ffe04a']]) hoop(b.box, 0, y, 0, r, .26, .22, c, 'metal', 18, 0, a => cos(a) > .7);
  for (const s of [-1, 1]) for (let i = 1; i < 8; i++) { const a = i / 8 * PI / 2; b.box(s * cos(a) * 1.95, .5 + sin(a) * 1.9, -.35 - sin(a) * .5, .24, .34, .24, i % 2 ? '#5ad8ff' : '#e84ab0', 'metal', 0, 0, s * a); }
  wheel(l.box, 0, 2.5, -1.1, .55, .12, .12, '#ffffff', 'plain', 12);
  l.box(-.9, 1.95, -1.05, .22, .5, .08, '#ffffff', 'plain', 0, 0, .7);
}
// the paper glider: a vast folded dart, nose to the north
function paperGlider(b, l) {
  for (let i = 0; i < 9; i++) {
    const z = 1.9 - i * .48, half = 2.9 - i * .32;
    for (const s of [-1, 1]) b.box(s * half / 2, .03 + i * .0015 + half * .02, z, half, .05, .5, i % 2 ? '#ffffff' : '#ffe8c0', 'plain', 0, 0, s * .06);
    if (half > .7) for (const s of [-1, 1]) b.box(s * (half + .02), .16 + half * .12, z, .14, .3 + half * .16, .5, '#f0384a', 'plain');
  }
  b.box(0, .07, -.3, .14, .04, 4.6, '#d8c8b0', 'plain');
  b.box(0, .75, 2.05, .12, 1.5, .8, '#f0384a', 'plain', -.3, 0, 0);
  for (const s of [-1, 1]) { l.box(s * 2.9, .85, 1.9, .28, .28, .28, '#ffd86a', 'plain', .785, .785, 0); l.box(s * 1.2, .12, .4, .9, .03, .12, '#ffd86a'); }
  l.box(0, .11, -2.55, .26, .08, .26, '#ffe8a0', 'plain', 0, .785, 0);
}
// the dice cup: a tall stitched leather cup, open toward the players
function diceCup(b, l) {
  drum(b.box, 0, -.14, .04, 0, 1.7, '#5a2a1c', 'cloth', 12);
  drum(b.box, 0, .03, .055, 0, 1.45, '#8a1a3a', 'cloth', 12);
  for (const [y0, y1, r] of [[0, 1, 1.85], [1, 2.1, 2.02], [2.1, 2.35, 2.2]]) hoop(b.box, 0, (y0 + y1) / 2, 0, r, y1 - y0, .22, y1 > 2.2 ? '#e8b83a' : y0 ? '#8a4a2a' : '#7a3e24', y1 > 2.2 ? 'metal' : 'cloth', 16, PI / 16, a => cos(a) > .25);
  for (let i = 0; i < 16; i++) { const a = (i + .5) * TAU / 16; if (cos(a) <= .25) l.box(sin(a) * 2.14, 1.55, cos(a) * 2.14, .1, .1, .1, '#ffe8a0', 'plain', 0, a, .785); }
}
// the comet sling: two brass horns, an elastic band behind and a star seat
function cometSling(b, l) {
  drum(b.box, 0, -.12, .04, 0, 1.6, '#2a3060', 'metal', 12);
  for (let i = 0; i < 4; i++) l.box(0, .05 + i * .001, 0, 2.3 - i * .2, .015, .18, '#ffd86a', 'plain', 0, i * PI / 4, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) b.box(s * (1.9 + sin(i * .55) * .35), .22 + i * .44, 0, .38 - i * .03, .5, .38 - i * .03, i % 2 ? '#c8963a' : '#e8b84a', 'metal', 0, i * .3, -s * cos(i * .55) * .2);
    l.box(s * 1.93, 2.95, 0, .34, .34, .34, '#bfe8ff', 'plain', .785, .785, 0);
    beam(b.box, [s * 1.95, 2.55, 0], [s * .3, .7, 1.75], .14, '#e86a9a', 'cloth');
  }
  b.box(0, .66, 1.8, .9, .5, .18, '#4a2a5a', 'cloth'); l.box(0, .66, 1.91, .3, .3, .06, '#ffd86a', 'plain', 0, 0, .785);
}

// the magistrate's door: a tall brass frame standing open on the light
function magistrateDoor(b, l) {
  for (const s of [-1, 1]) {
    b.box(s * 2.05, 2.4, -1.7, .6, 4.8, .7, '#2a3c40', 'metal'); b.box(s * 2.05, .25, -1.7, .9, .5, 1, '#d8a838', 'metal'); b.box(s * 2.05, 4.9, -1.7, .9, .4, 1, '#d8a838', 'metal');
    b.box(s * 2.7, 2.2, -1.1, .2, 4.2, 1.5, '#6a4a24', 'wood', 0, s * .7, 0); b.box(s * 2.72, 2.2, -1.06, .14, 3.2, 1.0, '#8a6430', 'wood', 0, s * .7, 0);
    l.box(s * 2.05, 5.35, -1.7, .34, .46, .34, '#ffe08a', 'plain', 0, .785, 0);
  }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * PI; b.box(cos(a) * 2.05, 5.05 + sin(a) * 1.5, -1.7, .95, .5, .64, i === 4 ? '#f0c85a' : '#d8a838', 'metal', 0, 0, a + PI / 2); }
  l.box(0, 2.4, -1.95, 3.5, 4.8, .1, '#fff0c0'); l.box(0, 2.3, -1.88, 2.4, 4.2, .08, '#ffffff'); l.box(0, 5.4, -1.9, 2.2, 1.1, .1, '#fff0c0');
}
// the last square of the unfinished game: gold, with four crowned corner posts
function lastSquare(b, l) {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) b.box(-1.35 + i * .9, -.02 + ((i + j) % 2) * .004, -1.35 + j * .9, .9, .1, .9, (i + j) % 2 ? '#f0c85a' : '#fff0d0', 'metal');
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.box(x * 1.95, 1.3, z * 1.95, .34, 2.6, .34, z < 0 ? '#3a62c8' : '#c8303c', 'wood'); b.box(x * 1.95, 2.72, z * 1.95, .56, .24, .56, '#f0c85a', 'metal');
    l.box(x * 1.95, 3.12, z * 1.95, .42, .42, .42, '#ffe8a0', 'plain', .785, .785, 0);
  }
  for (const x of [-1, 1]) b.box(x * 1.95, 2.55, 0, .12, .12, 3.9, '#f0c85a', 'metal');
}

export const MAPS = {};

/* ================= 1. the Thorn Citadel: moat, barbican, wall over the court, keep, roofs ================= */
{
  const FLOOR = -10, H = { x: 31, z: -8, r: 5.2 };
  const tower = helix(H.x, H.z, H.r, 4.4, 5, 10.5, -PI / 2, PI * 1.5, { skin: 'wall', look: 'stairs' });
  const thorn = { style: 'thorn', flag: '#d8366a' };
  const wallWalk = [[31, 10.5, -13.2], [-10, 10.5, -13.2]];
  const westStair = [[-10, 10.5, -13.2], [-20, 10.5, -13.2], [-20, 15, -30], [-7, 15, -30]];
  const gateStair = [[-3, 0, 0], [-18, 0, 1], [-18, 5, -17], [0, 5, -11]];

  // a tall pointed window with a warm heart, on a face that looks south
  const lancet = (a, x, y, z, w, h, c) => {
    a.box(x, y, z, w + .34, h + .2, .16, '#8a748e', 'stone');
    a.glow(x, y, z + .1, w, h, .04, c); a.glow(x, y + h / 2 + w * .18, z + .09, w * .72, w * .72, .04, c, 0, 0, .785);
    a.box(x, y + h / 2 + w * .5, z + .05, w * .9, w * .9, .12, '#8a748e', 'stone', 0, 0, .785);
    a.box(x, y, z + .14, .08, h, .04, '#2a1c30'); a.box(x, y, z + .14, w, .08, .04, '#2a1c30');
    a.box(x, y - h / 2 - .18, z + .14, w + .6, .18, .36, '#c8a8d8', 'stone');
  };
  // a thorn creeper with roses, clambering up a south face
  const creeper = (a, x, y0, y1, z, lean = 1) => {
    let px = x, i = 0;
    for (let y = y0; y < y1; y += .8, i++) {
      const nx = x + sin(i * 1.3) * .7 * lean;
      beam(a.box, [px, y, z], [nx, y + .85, z + (i % 2) * .05], .16, '#2c4a30', 'bark');
      if (i % 2) a.box(nx + .3, y + .7, z + .12, .34, .3, .16, i % 4 === 1 ? '#3a6a3c' : '#2e5a34', 'leaf', 0, 0, .6);
      if (i % 3 === 2) { a.box(px - .28, y + .3, z + .16, .42, .42, .2, '#c8245a', 'cloth', 0, 0, .785); a.glow(px - .28, y + .3, z + .28, .16, .16, .04, '#ff7aa8'); }
      px = nx;
    }
  };
  // a candelabrum as tall as a house, standing in the moat
  const candelabrum = (a, x, z, top, fire) => {
    drum(a.box, x, FLOOR, FLOOR + 1.2, z, 1.6, '#6a5030', 'metal', 8); drum(a.box, x, FLOOR + 1.2, top - 2.2, z, .36, '#c8963a', 'metal', 8);
    for (let y = FLOOR + 3; y < top - 3; y += 3.2) drum(a.box, x, y, y + .34, z, .62, '#e8b84a', 'metal', 8);
    for (const s of [-1, 0, 1]) {
      const cx = x + s * 1.5, cy = top - (s ? .8 : 0);
      if (s) beam(a.box, [x, top - 3.2, z], [cx, cy - 1.7, z], .26, '#c8963a', 'metal');
      beam(a.box, [cx, cy - 1.8, z], [cx, cy - 1, z], .24, '#c8963a', 'metal'); drum(a.box, cx, cy - 1.1, cy - .86, z, .52, '#e8b84a', 'metal', 8);
      drum(a.box, cx, cy - .9, cy + .3, z, .26, '#f4ead8', 'plain', 8); a.box(cx + .24, cy - .1, z, .1, .5, .1, '#f4ead8');
      a.glow(cx, cy + .6, z, .24, .46, .24, '#ffb347', 0, .785, 0); a.glow(cx, cy + .66, z + .13, .12, .22, .04, '#fff6c8');
      if (fire && !s) a.fire(cx, cy + .45, z, ['#ffb347', '#ff6a5a'], .8);
    }
  };

  MAPS.shadow_citadel = {
    name: 'The Thorn Citadel', line: 'A wedding in the keep. Your shadows are not on the guest list.',
    theme: { sky: ['#140826', '#a8486e'], fog: [42, 135], sun: '#ffd6ea', light: [.74, .66, .86], air: ['#ffd0e8', '#ffffff'], abyss: { type: 'water', colors: ['#0e0a22', '#1c1032', '#54285e'] } },
    floorY: FLOOR,
    palette: { top: '#76688a', side: '#4c4060', under: '#2c2438', trim: '#c4a4d4', pattern: 'stone' },
    skins: {
      aisle: { top: '#8c2a4c', side: '#4a3550', under: '#2a2034', trim: '#ffd27a', pattern: 'cloth' },
      wall: { top: '#8a7a9c', side: '#564668', under: '#30283e', trim: '#d4b8e2', pattern: 'stone' },
      hall: { top: '#806890', side: '#4a3c5e', under: '#282034', trim: '#d8b4e4', pattern: 'brick' },
      marble: { top: '#b4a2bc', side: '#6a5678', under: '#3a2e48', trim: '#ffd27a', pattern: 'stone' }
    },
    pieces: [
      deck(0, 0, 41, 8, 7, { skin: 'aisle', hold: 'pillar' }),
      deck(0, 0, 33.5, 5, 8, { hide: true }),                                          // under the drawbridge art
      deck(0, 0, 19.75, 22, 19.5, { skin: 'marble' }),                                  // t1, the barbican court
      deck(0, 0, 7, 4.2, 6.4, { skin: 'aisle' }),                                       // under the gatehouse
      deck(0, 0, 0, 9, 8, { skin: 'wall' }),
      path(gateStair, 5, { skin: 'aisle', look: 'stairs' }),
      deck(10, 5, -8, 22, 20, { skin: 'marble', hold: 'pillar' }),                      // t2, the inner court
      deck(23.5, 5, -8, 5.4, 6.6, { skin: 'aisle' }),
      tower,
      ramp(wallWalk[0], wallWalk[1], 4.4, { skin: 'wall', look: 'bridge', hold: 'none' }),
      path(westStair, 4.5, { skin: 'aisle', look: 'stairs' }),
      block(4, -30, 22, 20, FLOOR, 15, { skin: 'hall' }),                               // t3, the roof of the great hall
      ramp([15, 15, -31], [23.5, 18, -31], 5.5, { skin: 'aisle', look: 'stairs' }),
      deck(31, 18, -31, 15, 15, { skin: 'wall', hold: 'pillar', thick: .8 }),           // the dumbwaiter roof
      // secrets: the moat landing, and a thorn-ringed lookout across a spring leaf
      ramp([-11, 0, 23], [-21, -4, 23], 4, { skin: 'aisle', look: 'stairs' }),
      deck(-23.5, -4, 23.5, 6, 7, { skin: 'wall', hold: 'pillar' }),
      deck(-25, 10.5, -13.2, 5, 4.4, { skin: 'wall' }),
      { k: 'pad', x: -26, y: 10.5, z: -13.2, to: [-32.5, 12, -3], h: 3, kind: 'leaf' },
      disc(-33, 12, -2, 3.6, { skin: 'aisle', hold: 'pillar' }),
      { k: 'pad', x: -33, y: 12, z: .4, to: [-23.5, 10.5, -13.2], h: 3, kind: 'leaf' }
    ],
    castles: [
      { part: 'drawbridge', x: 0, y: 0, z: 33.5, len: 8, w: 5, posts: false, ...thorn },
      { part: 'gatehouse', x: 0, y: 0, z: 7, h: 9, ...thorn },
      { part: 'keep', x: 4, y: FLOOR, z: -46.5, w: 16, d: 11, h: 31, top: 'spire', ...thorn },
      { part: 'tower', x: H.x, y: FLOOR, z: H.z, r: 2.4, h: 25, ...thorn },
      { part: 'tower', x: -14.6, y: FLOOR, z: 33, r: 2.6, h: 16, ...thorn },
      { part: 'tower', x: 14.6, y: FLOOR, z: 33, r: 2.6, h: 16, ...thorn },
      { part: 'tower', x: -14.6, y: FLOOR, z: 9, r: 2.6, h: 19, ...thorn }
    ],
    start: [0, 0, 41.5], exit: [31, 18, -31],
    checkpoints: [[0, 0, 20], [0, 0, 0], [10, 5, -8], [-20, 10.5, -13.2], [4, 15, -30], [31, 18, -31]],
    terraces: [{ id: 't1', x: 0, y: 0, z: 19.75, w: 20, d: 18.5 }, { id: 't2', x: 10, y: 5, z: -8, w: 20, d: 18 }, { id: 't3', x: 4, y: 15, z: -30, w: 20, d: 18 }],
    gates: [{ id: 'g1', x: 0, y: 0, z: 7, w: 4, yaw: 0, after: 't1' }, { id: 'g2', x: 23, y: 5, z: -8, w: 5, yaw: PI / 2, after: 't2' }],
    secrets: [[-24, -4, 25], [-35, 12, -1.5]],
    zones: [
      vista(0, 0, 37, 6, { pitch: .66, dist: 8.6 }), vista(0, 0, 0, 4), ...spiralZones(tower), ...slopeZones([-18, 0, 1], [-18, 5, -17]), ...slopeZones([-20, 10.5, -14], [-20, 15, -30]),
      vista(12, 10.5, -13.2, 9, { h: 1, pitch: .86 }), vista(10, 5, -6, 8, { h: 1, pitch: .66, dist: 9.4 }), vista(4, 15, -29, 9, { pitch: .66, dist: 9 })
    ],
    marks: { crossing: [6, 10.5, -13.2], roseWindow: [4, 8, -20] },
    cast: 'wedding',
    hazard: ['rings', { color: '#ff8ac8', name: 'THE ORGAN' }],
    arrive: { style: 'zip', name: 'The pneumatic tube', prop: tubeCapsule },
    leave: { style: 'drop', name: 'The dumbwaiter', hint: 'Ride the dumbwaiter down', prop: dumbwaiter },
    art(a) {
      // footings: the courts stand on stone that runs down into the moat
      for (const [x, z, w, d, top] of [[0, 19.75, 21, 18.6, -.66], [0, 7, 12.6, 6.6, -.05], [0, 0, 8.4, 7.4, -.66], [13.4, -8, 14.8, 19, 4.34]]) {
        a.box(x, (FLOOR - 1 + top) / 2, z, w, top - FLOOR + 1, d, '#332a44', 'brick');
        a.box(x, FLOOR + .9, z, w + .6, 1.8, d + .6, '#261e34', 'stone');
        a.box(x, top - .5, z, w + .36, .36, d + .36, '#8a748e', 'stone');
        a.box(x, FLOOR + 4.6, z, w + .22, .26, d + .22, '#4e4064', 'stone');
      }
      // lit windows just over the waterline, and the light they lay on the water
      for (const x of [-8, -4, 4, 8]) { lancet(a, x, -5, 29.14, .8, 2, '#ffb05a'); a.glow(x, FLOOR + .06, 31.6, .5, .04, 3.6, '#8a3a5a'); a.glow(x + .2, FLOOR + .08, 30.6, .34, .04, 1.4, '#e8885a'); }
      for (const x of [8.5, 13.4, 18]) { lancet(a, x, -1, 1.6, .8, 2.2, '#ffb05a'); a.glow(x, FLOOR + .06, 4, .46, .04, 3.6, '#8a3a5a'); }
      for (const x of [-9.3, 9.3]) creeper(a, x, -8, -1.4, 29.2);
      creeper(a, 19, -8, 3.6, 1.62);
      // the great face of the hall: a rose window between two ranks of organ pipes
      const fz = -19.9;
      a.box(4, 8.2, fz - .02, 9.4, 9.4, .2, '#5a4a70', 'brick'); a.box(4, 8.2, fz, 6.6, 6.6, .24, '#5a4a70', 'brick', 0, 0, .785);
      wheel(a.box, 4, 8.2, fz + .24, 4.05, .62, .5, '#c4a4d4', 'stone', 28);
      wheel(a.box, 4, 8.2, fz + .26, 3.45, .28, .36, '#e8c870', 'metal', 24);
      for (let i = 0; i < 12; i++) {
        const t = i / 12 * TAU, c = ['#ff4a8a', '#ffb347', '#b06aff', '#ffd86a'][i % 4];
        a.glow(4 + cos(t) * 2.35, 8.2 + sin(t) * 2.35, fz + .18, 1.9, 1.02 - (i % 2) * .1, .06 + i * .002, c, 0, 0, t);
        a.glow(4 + cos(t + .26) * 3.1, 8.2 + sin(t + .26) * 3.1, fz + .2, .42, .42, .06, '#ffe8a0', 0, 0, .785);
        a.box(4 + cos(t + .26) * 1.75, 8.2 + sin(t + .26) * 1.75, fz + .28, 3.2, .13, .14, '#3a2a48', 'metal', 0, 0, t + .26);
      }
      wheel(a.box, 4, 8.2, fz + .34, 1.15, .24, .2, '#e8c870', 'metal', 16);
      a.glow(4, 8.2, fz + .3, 1.5, 1.5, .1, '#fff0c0', 0, 0, .785); a.glow(4, 8.2, fz + .33, 1.5, 1.5, .1, '#ffd0a0');
      a.box(4, 3.55, fz + .4, 8.8, .5, .9, '#c4a4d4', 'stone');
      for (const s of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const x = 4 + s * (5.25 + i * .92), h = 9.6 - i * .9 + (i % 2) * .5, c = i % 2 ? '#c8963a' : '#e0b050';
          drum(a.box, x, 2.6, 2.6 + h, fz + .5, .34, c, 'metal', 8);
          drum(a.box, x, 2.6 + h, 2.95 + h, fz + .5, .42, '#f0cc78', 'metal', 8);
          a.glow(x, 3.7, fz + .87, .22, .5, .06, '#2a1420'); drum(a.box, x, 1.6, 2.6, fz + .5, .18, '#8a6428', 'metal', 6);
        }
        a.box(4 + s * 7.6, 2.1, fz + .5, 6, .7, 1, '#4a2a3a', 'wood'); a.box(4 + s * 7.6, 2.52, fz + .55, 6.2, .18, 1.14, '#d8b060', 'metal');
        creeper(a, 4 + s * 10.4, -9, 13.6, fz + .12, s);
        lancet(a, 4 + s * 3.2, -3.4, fz + .06, 1, 3, '#ffc46a'); lancet(a, 4 + s * 8, -3.4, fz + .06, 1, 3, '#ff8a8a');
        // wedding banners dropping from the hall roof
        a.box(4 + s * 4.55, 13.7, fz + .34, 1.7, .16, .16, '#e8b84a', 'metal');
        a.box(4 + s * 4.55, 12.4, fz + .3, 1.3, 2.5, .08, '#b42c5c', 'cloth'); a.box(4 + s * 4.55, 10.95, fz + .3, .9, .9, .07, '#b42c5c', 'cloth', 0, 0, .785);
        a.glow(4 + s * 4.55, 12.5, fz + .36, .5, .5, .03, '#f4e0f0', 0, 0, .785);
      }
      for (let i = 0; i < 5; i++) a.glow(4 + (i - 2) * 1.5, FLOOR + .07 + i * .002, -16.6 + (i % 2), .5, .04, 5 - abs(i - 2), ['#8a3a6a', '#c88a5a'][i % 2]);
      // the keep wall that looms over the roof: tall lit lancets and two great banners
      for (const x of [-1.6, 4, 9.6]) lancet(a, x, x === 4 ? 17.6 : 17, -40.86, x === 4 ? 1.7 : 1.1, x === 4 ? 3.6 : 2.6, x === 4 ? '#ff9ac0' : '#ffc46a');
      for (const s of [-1, 1]) {
        a.box(4 + s * 2.8, 19.9, -40.8, 1.6, .18, .18, '#e8b84a', 'metal'); a.box(4 + s * 2.8, 18.2, -40.82, 1.2, 3.2, .08, '#b42c5c', 'cloth');
        a.box(4 + s * 2.8, 16.3, -40.82, .85, .85, .07, '#b42c5c', 'cloth', 0, 0, .785); a.glow(4 + s * 2.8, 18.4, -40.76, .46, .46, .03, '#f4e0f0', 0, 0, .785);
      }
      // buttresses under the court, and garlands of ivory lanterns between the towers
      for (const s of [-1, 1]) for (const z of [13, 18]) { a.box(s * 11, -5, z, 1.4, 10, 1.8, '#3c3250', 'brick'); a.box(s * 11, -.2, z, 1.7, .4, 2.1, '#8a748e', 'stone'); }
      for (const [p, q, dip] of [[[-14.6, 8.4, 33], [-14.6, 9.6, 9], 3.4], [[14.6, 8.4, 33], [28, 4, 40], 2], [[-14.6, 9.6, 9], [-36, 8.4, -30], 3.6]]) {
        const pts = sag(p, q, dip, 16);
        pts.forEach((c, i) => {
          if (i) beam(a.box, pts[i - 1], c, .07, '#6a4a6a', 'cloth');
          if (i % 2) { a.box(c[0], c[1] - .12, c[2], .2, .1, .2, '#e8b84a', 'metal'); a.glow(c[0], c[1] - .42, c[2], .34, .46, .34, i % 4 === 1 ? '#fff0d0' : '#ffb0c8'); }
        });
      }
      candelabrum(a, -28, 8, 3, true); candelabrum(a, 24, 26, 2, true); candelabrum(a, -36, -30, 8, false); candelabrum(a, 22, 40, -2, false); candelabrum(a, -30, 38, -1, false);
      // the wedding bell, swinging in a thorn arch behind the dumbwaiter
      for (const s of [-1, 1]) {
        a.box(31 + s * 5.4, 11, -41.5, 1.2, 40, 1.2, '#3a2c4c', 'stone');
        for (let y = -6; y < 30; y += 6) a.box(31 + s * 5.4, y, -41.5, 1.6, .5, 1.6, '#8a748e', 'stone');
        a.box(31 + s * 2.9, 30.9, -41.5, 6.2, .7, .9, '#3a2c4c', 'stone', 0, 0, -s * .4); a.box(31 + s * 5.4, 32.1, -41.5, .7, 1.4, .7, '#8a2442', 'roof', 0, .785, 0);
      }
      a.box(31, 29.4, -41.5, 11, .6, .8, '#4a2e30', 'wood');
      const bell = a.group(31, 29, -41.5, (b, l) => {
        b.box(0, -.4, 0, .5, .8, .5, '#8a6428', 'metal');
        for (const [y, r, c] of [[-1.3, 1.15, '#e0b050'], [-2.2, 1.45, '#e8bc58'], [-3.1, 1.6, '#e0b050'], [-3.8, 2.05, '#f0cc78']]) drum(b.box, 0, y - .5, y + .42, 0, r, c, 'metal', 10);
        drum(b.box, 0, -4.9, -4.3, 0, .34, '#6a4a20', 'metal', 6); l.box(0, -3.8, 2.08, 1.1, .34, .06, '#ffe8a0');
      });
      a.anim((dt, t) => { bell.rotation.z = sin(t * 1.4) * .22; });
      // two flights of ivory lanterns, drifting
      const flights = [[-27, 6, -2], [20, 9, 22]].map(([x, y, z], k) => a.group(x, y, z, (b, l) => {
        for (let i = 0; i < 6; i++) { const px = sin(i * 2.4 + k) * 4.2, py = cos(i * 1.7) * 2.2 + (i % 3), pz = cos(i * 2.4 + k) * 4.2; l.box(px, py, pz, .5, .66, .5, i % 2 ? '#ffe8c0' : '#ffc0d8'); b.box(px, py + .4, pz, .62, .12, .62, '#c8963a', 'metal'); b.box(px, py - .4, pz, .36, .12, .36, '#c8963a', 'metal'); }
      }));
      a.anim((dt, t) => flights.forEach((g, i) => { g.position.y = [6, 9][i] + sin(t * .5 + i * 2) * .9; g.rotation.y = t * .05 * (i ? -1 : 1); }));
      wayfire(a, [
        { pts: [[0, 0, 37.5], [0, 0, 29.6]], off: 2.95, every: 3, side: 0 },
        { pts: [gateStair[1], gateStair[2], [-3, 5, -12]], off: 3, every: 5.5, corners: true },
        { pts: [[21, 5, -8], [26, 5, -8]], off: 0, every: 2.5 },
        { pts: spiralLine(tower, 2), off: 2.75, every: 4.5 },
        { pts: wallWalk, off: 2.65, every: 6, side: -1 },
        { pts: westStair, off: 2.75, every: 5.5, corners: true },
        { pts: [[15, 15, -31], [23.5, 18, -31]], off: 3.2, every: 3, side: 0 }
      ]);
      a.sparkle(4, 8, -19, 3, ['#ffd0e8', '#ffe8a0'], 2, .2);
    }
  };
}

/* ================= 2. the Moth Mint: rings that step down round a hanging jar of light ================= */
{
  const FLOOR = -13;
  const outer = helix(0, 0, 27, 4.5, 12, 6, 1.3, 2.91, { skin: 'ring', hold: 'pillar' });
  const inner = helix(0, 0, 17, 4.5, 6, -4, -1.87, PI + 1.87, { skin: 'coin', look: 'stairs', hold: 'pillar' });
  const gate2 = onHelix(inner, -PI / 2 + 1.87);
  const toRing = [[16, 12, 26], [25, 12, 23], onHelix(outer, 0)];

  // a stack of giant coins rising out of the dark
  const coins = (a, x, z, top, r) => {
    let i = 0;
    for (let y = FLOOR - 1; y < top - .5; y += 1.15, i++) {
      const ox = sin(i * 2.3) * .22, oz = cos(i * 1.7) * .22;
      drum(a.box, x + ox, y, y + .95, z + oz, r, i % 3 === 0 ? '#b8862a' : i % 3 === 1 ? '#d8a838' : '#c89630', 'metal', 8, i * .3);
      drum(a.box, x + ox, y + .95, y + 1.15, z + oz, r * .9, '#6a4a18', 'metal', 8, i * .3);
    }
    const y = FLOOR - 1 + i * 1.15;
    drum(a.box, x, y, y + .34, z, r * 1.02, '#e8c050', 'metal', 8); wheel(a.box, x, y + .4, z, r * .1, .1, .1, '#fff0b0', 'metal', 6);
    hoop(lamp(a), x, y + .38, z, r * .66, .06, .16, '#ffd86a', 'plain', 12);
    a.box(x, y + .4, z, r * .5, .1, r * .5, '#f4d060', 'metal', 0, .785);
  };
  // a corked jar of bottled light on a ledger pillar, with a shadow curled inside
  const shadowJar = (a, x, z, y, s) => {
    drum(a.box, x, FLOOR - 1, y - .5, z, .62 * s, '#22383a', 'stone', 8);
    drum(a.box, x, y - .5, y, z, 1.15 * s, '#b8862a', 'metal', 8);
    a.glow(x, y + s * .9, z, s * 1.35, s * 1.7, s * 1.35, '#3a6a9a'); a.glow(x, y + s * .9, z, s * 1.45, s * .9, s * .9, '#8ad8ff'); a.glow(x, y + s * .9, z, s * .9, s * .9, s * 1.45, '#8ad8ff');
    a.box(x, y + s * .75, z + s * .74, s * .55, s * .72, .05, '#061012'); a.box(x, y + s * 1.25, z + s * .74, s * .42, s * .34, .05, '#061012', 'plain', 0, 0, .785);
    for (const e of [-1, 1]) { a.glow(x + e * s * .12, y + s * 1.24, z + s * .78, s * .08, s * .1, .03, '#fff2a8'); for (const f of [-1, 1]) a.box(x + e * s * .72, y + s * .9, z + f * s * .72, .14, s * 1.9, .14, '#c89630', 'metal'); }
    drum(a.box, x, y + s * 1.8, y + s * 2.1, z, s * .95, '#c89630', 'metal', 8); drum(a.box, x, y + s * 2.1, y + s * 2.6, z, s * .55, '#8a5a34', 'wood', 8);
  };
  // the watchers: a dark trunk with one great pair of eyes
  const trunk = (a, x, z, top, r) => {
    for (let y = FLOOR - 1, i = 0; y < top; y += 3.2, i++) drum(a.far, x + sin(i * 1.9) * .3, y, min(top, y + 3.3), z + cos(i * 2.3) * .3, r * (1 - i * .05), i % 2 ? '#1c1424' : '#261a2e', 'bark', 8, i * .4);
    for (const s of [-1, 1]) { beam(a.far, [x, top - 1, z], [x + s * r * 2.2, top + 1.6, z + .5], r * .42, '#1c1424', 'bark'); a.far(x + s * r * 2.3, top + 2.3, z + .5, r * 2, r * 1.1, r * 1.8, '#16342c', 'leaf', .3, s * .4, 0); }
    a.far(x, top + .8, z, r * 2.8, r * 1.6, r * 2.4, '#1c4034', 'leaf', 0, .785, 0);
  };

  MAPS.shadow_mint = {
    name: 'The Moth Mint', line: 'Where every shadow is counted, stamped and jarred.',
    theme: { sky: ['#03060e', '#1e4446'], fog: [46, 140], sun: '#d8fff0', light: [.62, .8, .82], air: ['#bfe8ff', '#ffe86a'], abyss: { type: 'dark', colors: ['#040a0e', '#0e2a2c', '#ffd66a'] } },
    floorY: FLOOR,
    palette: { top: '#3c6a62', side: '#254442', under: '#142a28', trim: '#e0b44a', pattern: 'stone' },
    skins: {
      ring: { top: '#3e6860', side: '#27463f', under: '#152a28', trim: '#d8aa40', pattern: 'stone' },
      coin: { top: '#8a7434', side: '#54441e', under: '#2c2410', trim: '#ffe08a', pattern: 'metal' },
      felt: { top: '#2e6a58', side: '#3a3a44', under: '#1c2428', trim: '#e8bc50', pattern: 'cloth' },
      vault: { top: '#57636e', side: '#333c48', under: '#1a2028', trim: '#ffd66a', pattern: 'metal' }
    },
    pieces: [
      deck(0, 12, 42.5, 7, 5, { skin: 'felt', hold: 'pillar' }),
      deck(0, 12, 31, 22, 18, { skin: 'felt', hold: 'pillar' }),                        // t1, the counting house
      deck(14, 12, 26, 6.6, 6.6, { skin: 'ring' }),
      path(toRing, 4.5, { skin: 'ring', hold: 'pillar' }),
      outer,
      deck(-30, 6, -4, 20, 18, { skin: 'felt', hold: 'pillar' }),                       // t2, the stamping room
      deck(-17, 6, -5, 6.8, 5, { skin: 'coin' }),
      inner,
      deck(-1, -4, -13, 8, 7, { skin: 'vault' }),
      deck(0, -4, 0, 19, 20, { skin: 'vault', hold: 'pillar' }),                        // t3, the vault floor
      ramp([-1, -4, -15], [-1, -4, -28], 5, { skin: 'coin', look: 'bridge', hold: 'pillar' }),
      deck(0, -4, -35, 16, 15, { skin: 'vault', hold: 'pillar' }),
      // secrets: the petty-cash perch, and the drawer under the vault door
      ramp([-11, 12, 32], [-24, 8, 32], 4, { skin: 'coin', look: 'stairs' }),
      deck(-26.5, 8, 32, 6, 6, { skin: 'felt', hold: 'pillar' }),
      ramp([8, -4, -36], [18, -8, -36], 4, { skin: 'coin', look: 'stairs' }),
      deck(21, -8, -36, 6, 6, { skin: 'ring', hold: 'pillar' })
    ],
    start: [0, 12, 42.5], exit: [0, -4, -35],
    checkpoints: [[0, 12, 31], onHelix(outer, PI - 1.3), [-30, 6, -4], onHelix(inner, 2.4), [0, -4, 0], [0, -4, -35]],
    terraces: [{ id: 't1', x: 0, y: 12, z: 31, w: 20, d: 18 }, { id: 't2', x: -30, y: 6, z: -4, w: 18, d: 18 }, { id: 't3', x: 0, y: -4, z: 0, w: 18, d: 18 }],
    gates: [{ id: 'g1', x: 14, y: 12, z: 26, w: 5, yaw: PI / 2, after: 't1' }, { id: 'g2', x: gate2[0], y: gate2[1], z: gate2[2], w: 5.2, yaw: 0, after: 't2' }],
    secrets: [[-27, 8, 32], [22, -8, -36]],
    zones: [vista(0, 12, 33, 9, { pitch: .72, dist: 8.6 }), ...spiralZones(outer), ...spiralZones(inner, { pitch: .76, dist: 8 }), vista(0, -4, -20, 5)],
    marks: { jar: [0, 9, 0], press: [33, 2, -30] },
    cast: 'eyes',
    hazard: ['gaze', { color: '#ff3a5a', name: 'THEY SEE YOU' }],
    arrive: { style: 'drop', name: 'The dumbwaiter', prop: dumbwaiter },
    leave: { style: 'walk', name: 'The magistrate\u2019s door', hint: 'Walk into the light', prop: magistrateDoor },
    art(a) {
      // the great jar of bottled light, chained high over the vault
      const BR = '#d8a838', DK = '#8a661c';
      for (const [y, r, t] of [[5, 3.2, .5], [6.4, 4.7, .34], [13.2, 4.7, .34], [14.8, 3.6, .5]]) hoop(a.box, 0, y, 0, r, t, .46, BR, 'metal', 20);
      drum(a.box, 0, 4.4, 4.9, 0, 2.3, DK, 'metal', 10); a.glow(0, 4.34, 0, 1.6, .1, 1.6, '#d8f4ff', 0, .785, 0);
      for (let i = 0; i < 8; i++) {
        const t = (i + .5) / 8 * TAU, p = r => [sin(t) * r, 0, cos(t) * r], at = (r, y) => { const q = p(r); q[1] = y; return q; };
        beam(a.box, at(2.2, 4.6), at(4.75, 6.5), .26, BR, 'metal'); beam(a.box, at(4.75, 6.5), at(4.75, 13.2), .2, BR, 'metal'); beam(a.box, at(4.75, 13.2), at(3, 15.6), .26, BR, 'metal');
        a.glow(sin(t) * 4.95, 9.8, cos(t) * 4.95, .2, .5, .2, '#ffe08a', 0, t, .785);
      }
      drum(a.box, 0, 15.2, 16.4, 0, 3.3, DK, 'metal', 12); drum(a.box, 0, 16.4, 17, 0, 2.5, BR, 'metal', 12); drum(a.box, 0, 17, 18.2, 0, 1.2, '#8a5a34', 'wood', 8);
      for (let i = 0; i < 4; i++) { const t = i / 4 * TAU + .785; chain(a.box, [sin(t) * 3, 16.2, cos(t) * 3], [sin(t) * 9, 34, cos(t) * 9], '#8a7434', .9, .18); a.box(sin(t) * 9.2, 34.6, cos(t) * 9.2, 1.6, 1, 1.6, '#3a2c10', 'metal', 0, t, 0); }
      const core = a.group(0, 9.8, 0, (b, l) => {
        l.box(0, 0, 0, 2.6, 3.4, 2.6, '#d8f4ff', 'plain', 0, .785, 0); l.box(0, 0, 0, 3.3, 2.2, 1.6, '#8ae8ff'); l.box(0, 0, 0, 1.6, 2.2, 3.3, '#8ae8ff'); l.box(0, 0, 0, 1.9, 4.6, 1.9, '#fff6c8');
        for (let i = 0; i < 24; i++) { const t = i * .9, y = -3.6 + i * .31, r = 2.2 + sin(i * .7) * 1.1; l.box(sin(t) * r, y, cos(t) * r, .34, .34, .34, i % 3 ? '#8ac8ff' : '#ffe08a', 'plain', .785, t, .785); }
      });
      // moths made of shadow circling the light
      const moths = a.group(0, 10, 0, (b, l) => {
        for (let i = 0; i < 7; i++) {
          const t = i / 7 * TAU, r = 6.4 + (i % 3), y = sin(i * 2.2) * 3.4, x = sin(t) * r, z = cos(t) * r;
          b.box(x, y, z, .24, .24, .8, '#1a0e24', 'fur', 0, t + PI / 2, 0);
          for (const s of [-1, 1]) b.box(x + sin(t) * s * .55, y + .14, z + cos(t) * s * .55, .9, .08, .7, '#3a2250', 'cloth', 0, t + PI / 2, s * .35);
          l.box(x + cos(t) * .42, y + .06, z - sin(t) * .42, .14, .14, .14, '#ff5a8a');
        }
      });
      a.anim((dt, t) => { core.rotation.y = t * .5; const s = 1 + sin(t * 1.8) * .07; core.scale.set(s, 1, s); moths.rotation.y = -t * .22; moths.position.y = 10 + sin(t * .9) * .7; });
      a.sparkle(0, 9, 0, 4.5, ['#d8f4ff', '#ffe08a'], 5, -.1);
      // a coin medallion under the vault, seen from the rings
      drum(a.box, 0, FLOOR - 1, -5.6, 0, 3.4, '#1e3436', 'stone', 8); drum(a.box, 0, -5.6, -4.7, 0, 6, '#8a661c', 'metal', 12);
      // coin stacks ringing the mint
      for (const [ang, r, top, w] of [[-.55, 41, 2, 2.6], [-.95, 36, -2, 2.1], [-1.35, 42.5, 8, 2.4], [-1.95, 43, 5, 2.2], [-2.45, 37, 9, 3], [-2.72, 42, 3, 2], [.55, 37, -1, 2.4], [.95, 41, 4, 2.9], [1.55, 36.5, -3, 2], [1.95, 40, 2, 2.6], [2.35, 35.5, 6, 2.4], [.2, 52, -4, 2.6]]) coins(a, sin(ang) * r, cos(ang) * r, top, w);
      // shadow jars between the rings
      for (const [ang, r, y, s] of [[.45, 22.3, 2, 1.1], [1.5, 22.3, -4, 1], [2.45, 22.3, 1, 1.25], [-2.5, 22.3, -2, 1.15], [-.45, 22.3, 4, .95], [3.55, 22.6, 0, .9], [2.0, 32, 4, 1.4], [-1.1, 32.5, 1, 1.5]]) shadowJar(a, sin(ang) * r, cos(ang) * r, y, s);
      // the watching trees
      const eyes = [[-37, -30, 9, 1.5], [37, -12, 8, 1.3], [-20, -44, 4, 1.6], [42, 20, 12, 1.4], [-41, 24, 10, 1.3], [20, -46, 7, 1.5]];
      for (const [x, z, top, r] of eyes) trunk(a, x, z, top, r);
      const blink = [0, 1, 2].map(k => {
        const g = a.group(0, 0, 0, (b, l) => {
          for (let i = k; i < eyes.length; i += 3) {
            const [x, z, top, r] = eyes[i], face = atan2(-x, -z), y = top - 3;
            const fx = x + sin(face) * r * 1.25, fz = z + cos(face) * r * 1.25, sx = cos(face), sz = -sin(face);
            for (const s of [-1, 1]) {
              l.box(fx + sx * s * 1.05, y, fz + sz * s * 1.05, 1.3, .78, .2, '#e8ffd0', 'plain', 0, face, 0); l.box(fx + sx * s * 1.05, y, fz + sz * s * 1.05, .84, 1.06, .18, '#ffe86a', 'plain', 0, face, 0);
              l.box(fx + sx * s * 1.05 + sin(face) * .14, y, fz + sz * s * 1.05 + cos(face) * .14, .22, .86, .06, '#12040a', 'plain', 0, face, 0);
              b.box(fx + sx * s * 1.05 + sin(face) * .1, y + .74, fz + sz * s * 1.05 + cos(face) * .1, 1.7, .34, .34, '#2c1a2c', 'bark', 0, face, -s * .22);
            }
          }
        });
        return g;
      });
      a.anim((dt, t) => blink.forEach((g, k) => { g.visible = (t + k * 1.9) % 6.2 > .28; }));
      // the mint press, stamping away in the north-east
      const px = 33, pz = -30;
      drum(a.box, px, FLOOR - 1, -3.4, pz, 4.4, '#2a3c40', 'metal', 12); drum(a.box, px, -3.4, -2.4, pz, 3.4, '#4a5a60', 'metal', 12);
      drum(a.box, px, -2.4, -2, pz, 2.5, '#e8c050', 'metal', 12);
      for (const s of [-1, 1]) { a.box(px + s * 4.2, 2, pz, 1.1, 14, 1.4, '#3a4a52', 'metal'); for (const y of [-1, 3, 7]) a.box(px + s * 4.2, y, pz, 1.4, .5, 1.7, '#c89630', 'metal'); }
      a.box(px, 9.4, pz, 10, 1.6, 2, '#3a4a52', 'metal'); a.box(px, 10.4, pz, 10.4, .4, 2.3, '#d8a838', 'metal');
      a.glow(px, 9.4, pz + 1.04, 1.4, .9, .08, '#ff5a6a'); drum(a.box, px, 10.6, 12.4, pz, 1.1, '#5a6a72', 'metal', 8);
      const ram = a.group(px, 5, pz, (b, l) => {
        drum(b.box, 0, 0, 4.6, 0, .75, '#8a98a0', 'metal', 8); drum(b.box, 0, -1.4, .2, 0, 2.6, '#c89630', 'metal', 12); drum(b.box, 0, -1.9, -1.4, 0, 2.2, '#8a661c', 'metal', 12);
        hoop(l.box, 0, -.5, 0, 2.66, .22, .1, '#ffe08a', 'plain', 16);
      });
      a.anim((dt, t) => { const u = (t % 2.6) / 2.6; ram.position.y = u < .62 ? 1 + u / .62 * 4.6 : u < .72 ? 5.6 - (u - .62) / .1 * 6.1 : -.5 + max(0, u - .86) / .14 * 1.5; });
      // mint drawers stepping down under the counting house, windows lit
      for (const [x, y, z, w] of [[-7, 9, 39.2, 6], [3, 6.4, 39.2, 8], [-2, 3.8, 39.2, 7]]) { a.box(x, y, z, w, 2.1, .5, '#4a3418', 'wood'); a.box(x, y + 1.1, z + .12, w + .3, .2, .7, '#d8a838', 'metal'); for (let i = 0; i < w - 1; i += 1.7) { a.glow(x - w / 2 + 1 + i, y, z + .3, .7, .5, .04, '#ffd86a'); a.box(x - w / 2 + 1 + i, y - .55, z + .32, .5, .14, .1, '#d8a838', 'metal'); } }
      for (const [x, z] of [[-7, 39], [3, 39], [-2, 39]]) a.box(x, (FLOOR + 11.4) / 2, z - .5, 1.3, 11.4 - FLOOR, .9, '#22383a', 'stone');
      wayfire(a, [
        { pts: [[0, 12, 42], [0, 12, 40]], off: 4, every: 2, side: 0 },
        { pts: [[11.4, 12, 26], [17, 12, 26]], off: 0, every: 3 },
        { pts: toRing, off: 2.75, every: 5.5, corners: true },
        { pts: spiralLine(outer, 2.4), off: 2.75, every: 6 },
        { pts: spiralLine(inner, 2), off: 2.75, every: 5.5 },
        { pts: [[-1, -4, -13], [-1, -4, -27]], off: 2.95, every: 3, side: 0 }
      ]);
    }
  };
}

/* ---------- shared parlour scenery ---------- */
// a great die: cube with pips on every face
function die(put, pip, x, y, z, s, body, dot, turn = 0) {
  put(x, y, z, s, s, s, body, 'plain', 0, turn, 0); put(x, y, z, s * 1.04, s * .86, s * .86, body, 'plain', 0, turn, 0); put(x, y, z, s * .86, s * .86, s * 1.04, body, 'plain', 0, turn, 0); put(x, y, z, s * .86, s * 1.04, s * .86, body, 'plain', 0, turn, 0);
  const c = cos(turn), n = sin(turn), at = (lx, ly, lz) => [x + lx * c + lz * n, y + ly, z - lx * n + lz * c], h = s * .53, k = s * .26, d = s * .16;
  const faces = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]];
  for (const [f, list] of faces.entries()) for (const [u, v] of list) {
    const [px, py, pz] = f === 0 ? at(u * k, v * k, h) : f === 1 ? at(h, v * k, u * k) : f === 2 ? at(u * k, h, v * k) : f === 3 ? at(-h, v * k, u * k) : at(u * k, v * k, -h);
    put(px, py, pz, f === 1 || f === 3 ? d * .3 : d, f === 2 ? d * .3 : d, f === 0 || f === 4 ? d * .3 : d, dot, 'plain', 0, turn, 0);
  }
}
// a lit pennant on a pole
function pennant(a, x, y, z, h, cloth, dir = 1) {
  a.box(x, y + h / 2, z, .22, h, .22, '#8a6a3a', 'wood'); a.box(x, y + h + .14, z, .4, .4, .4, '#f0c85a', 'metal', .785, .785, 0);
  for (let i = 0; i < 4; i++) a.box(x + dir * (.45 + i * .5), y + h - .55 - i * .04, z, .52, .9 - i * .17, .08, i % 2 ? '#fff0d8' : cloth, 'cloth');
}

/* ================= 3. Mount Ladders: ladders up, serpents round ================= */
{
  const FLOOR = -11;
  const up1 = [[-16, 0, 20], [-27, 0, 22], [-27, 9, -4], [-9, 9, -4]], up2 = [[18, 9, 0], [29, 9, 2], [29, 18, -25], [14, 18, -27]];
  const across = [[-9, 9, 5], [-16, 9, 14], [-37, 9, 14]];

  // the two long sides of a giant ladder, beside the planks
  const rails = (a, p, q, off, trim = 3.6) => {
    const L = hypot(q[0] - p[0], q[2] - p[2]), ux = (q[0] - p[0]) / L, uz = (q[2] - p[2]) / L, rise = (q[1] - p[1]) / (L - 6.44);
    const yAt = s => p[1] + rise * max(0, min(L - 6.44, s - 3.22));
    for (const e of [-1, 1]) {
      const at = (s, dy) => [p[0] + ux * s + uz * off * e, yAt(s) + dy, p[2] + uz * s - ux * off * e];
      beam(a.box, at(trim, -.1), at(L - trim, -.1), .5, '#b87a3a', 'wood', .62); beam(a.box, at(trim, .26), at(L - trim, .26), .56, '#e8b86a', 'wood', .1);
      for (let s = trim + .6; s < L - trim; s += 3.4) { const [x, y, z] = at(s, 0); a.box(x, y + .55, z, .34, 1, .34, '#8a5228', 'wood'); a.box(x, y + 1.16, z, .48, .28, .48, '#f0c85a', 'metal', 0, .785, 0); }
      for (let s = trim + 2; s < L - trim; s += 6.8) { const [x, y, z] = at(s, 0); a.box(x, (y - .4 + FLOOR) / 2, z, .46, y - .4 - FLOOR, .46, '#6a4020', 'wood'); }
    }
  };
  // a serpent's body laid through the points, thick in the middle
  const serpent = (a, pts, thick) => {
    const P = i => pts[max(0, min(pts.length - 1, i))];
    const spline = (i, t) => [0, 1, 2].map(k => {
      const a0 = P(i - 1)[k], a1 = P(i)[k], a2 = P(i + 1)[k], a3 = P(i + 2)[k];
      return .5 * (2 * a1 + (a2 - a0) * t + (2 * a0 - 5 * a1 + 4 * a2 - a3) * t * t + (3 * a1 - a0 - 3 * a2 + a3) * t * t * t);
    });
    const line = [];
    for (let i = 0; i < pts.length - 1; i++) { const n = max(2, round(hypot(P(i + 1)[0] - P(i)[0], P(i + 1)[1] - P(i)[1], P(i + 1)[2] - P(i)[2]) / 1.25)); for (let k = 0; k < n; k++) line.push(spline(i, k / n)); }
    line.push(P(pts.length - 1));
    line.forEach((p, i) => {
      if (!i) return;
      const q = line[i - 1], u = i / line.length, r = thick * min(1, .35 + u * 2.6);
      beam(a.box, q, p, r * 1.7 + (i % 2) * .05, i % 6 < 2 ? '#2e7a3a' : '#3c9a46', 'scale', r * 1.45);
      beam(a.box, [q[0], q[1] - r * .62, q[2]], [p[0], p[1] - r * .62, p[2]], r * 1.25, '#f0d878', 'scale', r * .5);
      if (i % 3 === 0) { a.box(p[0], p[1] + r * .74, p[2], r * .8, r * .14, r * .8, '#f0c838', 'scale', 0, .785, 0); a.box(p[0], p[1] + r * .83, p[2], r * .38, r * .1, r * .38, '#c8342a', 'scale', 0, .785, 0); }
    });
  };
  // giant chess statues standing in the clouds
  const chessman = (a, x, z, top, kind, c, t) => {
    const h = top - FLOOR;
    drum(a.box, x, FLOOR - 1, FLOOR + 2, z, 3, c, 'stone', 8); drum(a.box, x, FLOOR + 2, FLOOR + 3, z, 2.3, t, 'metal', 8);
    drum(a.box, x, FLOOR + 3, FLOOR + h * .55, z, 1.55, c, 'stone', 8); drum(a.box, x, FLOOR + h * .55, top - 3.6, z, 1.15, c, 'stone', 8);
    drum(a.box, x, top - 3.6, top - 2.9, z, 2, t, 'metal', 8);
    if (kind === 'pawn') ball(a.box, x, top - 1.1, z, 1.8, c, 'stone', 5);
    else if (kind === 'rook') { drum(a.box, x, top - 2.9, top - .6, z, 1.7, c, 'stone', 8); for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; a.box(x + sin(an) * 1.45, top - .1, z + cos(an) * 1.45, .8, 1.1, .6, c, 'stone', 0, an, 0); } }
    else if (kind === 'king') { drum(a.box, x, top - 2.9, top - .4, z, 1.5, c, 'stone', 8); drum(a.box, x, top - .4, top + .2, z, 1.9, t, 'metal', 8); a.box(x, top + 1.5, z, .5, 2.6, .5, t, 'metal'); a.box(x, top + 1.8, z, 1.7, .5, .5, t, 'metal'); }
    else { const f = atan2(-x, -z), sx = sin(f), sz = cos(f); a.box(x, top - 1.3, z, 1.7, 3.2, 2, c, 'stone', -.2, f, 0); a.box(x + sx * 1.3, top + .2, z + sz * 1.3, 1.5, 1.4, 2.6, c, 'stone', .35, f, 0); for (const s of [-1, 1]) { a.box(x + cos(f) * s * .55, top + 1.5, z - sin(f) * s * .55, .34, 1, .34, c, 'stone', -.2, f, 0); a.glow(x + sx * 1.5 + cos(f) * s * .82, top + .5, z + sz * 1.5 - sin(f) * s * .82, .24, .24, .24, '#ffd86a', 0, f, 0); } a.box(x - sx * .9, top - .6, z - sz * .9, .5, 3.4, .8, t, 'cloth', -.25, f, 0); }
  };
  // the chequered skirting round one block of the mountain
  const skirting = (a, x, z, w, d, top, skip = () => false) => {
    for (let row = 0; row < 2; row++) {
      const y = top - .95 - row * .8;
      for (let i = 0; i * 1.6 < w; i++) for (const s of [-1, 1]) if ((i + row) % 2 === 0 && !skip(x - w / 2 + .8 + i * 1.6, y, z + s * d / 2)) a.box(x - w / 2 + .8 + i * 1.6, y, z + s * (d / 2 + .06), 1.6, .8, .1, row ? '#c8a878' : '#f4e4c0', 'plain');
      for (let i = 0; i * 1.6 < d; i++) for (const s of [-1, 1]) if ((i + row) % 2 === 0 && !skip(x + s * w / 2, y, z - d / 2 + .8 + i * 1.6)) a.box(x + s * (w / 2 + .06), y, z - d / 2 + .8 + i * 1.6, .1, .8, 1.6, row ? '#c8a878' : '#f4e4c0', 'plain');
    }
    a.box(x, top - 2.75, z + d / 2 + .1, w + .2, .3, .18, '#f0c85a', 'metal');
    for (let i = 1; i < w / 5; i++) { const wx = x - w / 2 + i * w / ceil(w / 5); a.box(wx, top - 5.4, z + d / 2 + .1, 1.4, 2.4, .1, '#f0c85a', 'metal'); a.glow(wx, top - 5.4, z + d / 2 + .17, 1, 2, .05, '#ffcf7a'); a.box(wx, top - 5.4, z + d / 2 + .22, .1, 2, .04, '#5a3018'); }
  };

  MAPS.game_ladders = {
    name: 'Mount Ladders', line: 'Up the ladders. Do not ask what the snakes are for.',
    theme: { sky: ['#2a1c68', '#f4a872'], fog: [48, 150], sun: '#fff0c8', light: [.95, .86, .74], air: ['#fff0c8', '#ffd27a'], abyss: { type: 'cloud', colors: ['#7a4a86', '#c87a8a', '#ffd0a8'] } },
    floorY: FLOOR,
    palette: { top: '#d8c098', side: '#7a4c2c', under: '#4a2c1a', trim: '#f0c85a', pattern: 'wood' },
    skins: {
      low: { top: '#4a8a62', side: '#6a3e24', under: '#3c2414', trim: '#f0c85a', pattern: 'cloth' },
      mid: { top: '#c8605a', side: '#784428', under: '#442818', trim: '#ffe0a0', pattern: 'cloth' },
      high: { top: '#5a7ac8', side: '#845030', under: '#4c2e1c', trim: '#fff0c0', pattern: 'cloth' },
      ladder: { top: '#7a4422', side: '#8a5228', under: '#54301a', trim: '#ffd47a', pattern: 'wood' },
      ivory: { top: '#f0e4c8', side: '#a8845a', under: '#6a4c30', trim: '#f0c85a', pattern: 'stone' }
    },
    pieces: [
      deck(0, 0, 40.5, 8, 7, { skin: 'ivory', hold: 'pillar' }),
      block(0, 27, 24, 20, FLOOR, 0, { skin: 'low' }),                                  // t1
      deck(-14.5, 0, 20, 5.6, 6.6, { skin: 'ivory' }),
      path(up1, 4.6, { skin: 'ladder', look: 'stairs' }),
      block(2, -2, 24, 20, FLOOR, 9, { skin: 'mid' }),                                  // t2
      deck(16.5, 9, 0, 5.6, 6.6, { skin: 'ivory' }),
      path(up2, 4.6, { skin: 'ladder', look: 'stairs' }),
      block(4, -28, 24, 20, FLOOR, 18, { skin: 'high' }),                               // t3
      ramp([-8, 18, -30], [-14.5, 20, -30], 5, { skin: 'ivory', look: 'stairs' }),
      deck(-22, 20, -30, 15, 15, { skin: 'ivory', hold: 'pillar', thick: .8 }),
      // secrets: the rope bridge over the first ladder, and the spring off the second landing
      path(across, 4, { skin: 'ladder', look: 'rope' }),
      deck(-39, 9, 14, 6, 6, { skin: 'mid', hold: 'pillar' }),
      deck(34, 9, 4, 5, 4.6, { skin: 'ivory' }),
      { k: 'pad', x: 34.6, y: 9, z: 4, to: [39, 13, -12], h: 3, kind: 'spring' },
      disc(39, 13, -12, 3.5, { skin: 'high', hold: 'pillar' }),
      { k: 'pad', x: 39, y: 13, z: -14.4, to: [30, 9, 2], h: 3, kind: 'spring' }
    ],
    start: [0, 0, 41], exit: [-22, 20, -30],
    checkpoints: [[0, 0, 27], [-27, 0, 22], [2, 9, -2], [29, 9, 2], [4, 18, -28], [-22, 20, -30]],
    terraces: [{ id: 't1', x: 0, y: 0, z: 27, w: 20, d: 18 }, { id: 't2', x: 2, y: 9, z: -2, w: 20, d: 18 }, { id: 't3', x: 4, y: 18, z: -28, w: 20, d: 18 }],
    gates: [{ id: 'g1', x: -14.5, y: 0, z: 20, w: 5, yaw: PI / 2, after: 't1' }, { id: 'g2', x: 16.5, y: 9, z: 0, w: 5, yaw: PI / 2, after: 't2' }],
    secrets: [[-40, 9, 14], [39.5, 13, -12.5]],
    zones: [vista(0, 0, 30, 8, { pitch: .68, dist: 9 }), ...slopeZones([-27, 0, 21], [-27, 9, -3]), ...slopeZones([29, 9, 1], [29, 18, -24]), vista(2, 9, 0, 8, { pitch: .7, dist: 8.8 }), vista(4, 18, -28, 9, { pitch: .7, dist: 8.8 })],
    marks: { serpent: [-13, 24, -42] },
    cast: 'chess',
    hazard: ['stomp', { color: '#c8a85a', name: 'CHECK', look: 'pawn' }],
    arrive: { style: 'walk', name: 'Through the lid' },
    leave: { style: 'drop', name: 'The trapdoor chute', hint: 'Jump down the chute', prop: hatchChute },
    art(a) {
      skirting(a, 0, 27, 24, 20, 0);
      skirting(a, 2, -2, 24, 20, 9, (x, y, z) => x < -9 && z > 12);
      skirting(a, 4, -28, 24, 20, 18);
      for (const [p, q] of [[up1[1], up1[2]], [up2[1], up2[2]]]) rails(a, p, q, 2.7);
      // the Great Serpent, wound through the mountain, rearing behind the last step
      serpent(a, [[-18, -12, 19], [-12, -4, 14], [-6, -1, 10], [3, 3, 9.8], [11, 1, 10], [16, 3, 5], [16.2, 4, -5], [15, 6, -13], [8, 9, -16.2], [-1, 13, -16.4], [-8, 12, -17], [-10.5, 13, -24], [-10.5, 14.5, -35], [-9, 17, -41], [-12, 22, -43], [-13.5, 25, -42]], 1.75);
      const hx = -13.5, hy = 25.6, hz = -41;
      a.box(hx, hy, hz, 4.2, 2.6, 3.6, '#3c9a46', 'scale', .18); a.box(hx, hy - .5, hz + 2.4, 3.2, 1.4, 2.4, '#3c9a46', 'scale', .18); a.box(hx, hy - 1.5, hz + 1.8, 2.8, .6, 3, '#f0d878', 'scale', .3);
      a.box(hx, hy + 1.45, hz - .2, 2.2, .5, 2.4, '#2e7a3a', 'scale', .18);
      for (const s of [-1, 1]) {
        a.glow(hx + s * 1.5, hy + .65, hz + 1.55, 1, .9, .7, '#ffe23d', .18); a.glow(hx + s * 1.5, hy + .65, hz + 1.93, .24, .8, .06, '#1a0804', .18);
        a.box(hx + s * 1.5, hy + 1.35, hz + 1.4, 1.3, .36, 1, '#2e7a3a', 'scale', .18, 0, -s * .25); a.box(hx + s * 1.2, hy - 1.55, hz + 3.1, .3, 1.1, .3, '#fff4d8', 'bone'); a.glow(hx + s * .6, hy - .05, hz + 3.66, .3, .24, .06, '#2a1408');
        a.box(hx + s * 1.5, hy + 2.2, hz - 1.2, .5, 1.7, .5, '#f0c85a', 'metal', -.5, 0, -s * .35);
      }
      const tongue = a.group(hx, hy - 1.05, hz + 3.4, (b, l) => { b.box(0, 0, .9, .4, .14, 1.9, '#e0345a', 'cloth'); for (const s of [-1, 1]) b.box(s * .34, 0, 2.15, .2, .12, .9, '#e0345a', 'cloth', 0, s * .5, 0); });
      a.anim((dt, t) => { const u = max(0, sin(t * 2.1)); tongue.scale.z = .25 + u * u; tongue.rotation.y = sin(t * 9) * .12 * u; });
      // chessmen keeping watch out in the clouds
      chessman(a, -38, 34, 4, 'pawn', '#f0e8d8', '#f0c85a'); chessman(a, 30, 36, 2, 'knight', '#3a3048', '#c8342a'); chessman(a, 40, 16, 10, 'rook', '#f0e8d8', '#5a7ac8');
      chessman(a, -40, -12, 10, 'knight', '#f0e8d8', '#c8342a'); chessman(a, 30, -40, 22, 'king', '#3a3048', '#f0c85a'); chessman(a, -38, -44, 14, 'pawn', '#3a3048', '#f0c85a'); chessman(a, 42, -28, 6, 'pawn', '#f0e8d8', '#f0c85a');
      // dice as big as cottages, bedded in the clouds
      for (const [x, y, z, s, t] of [[-24, -8.6, 42, 5.4, .5], [21, -9, 27, 5, -.3], [-41, -9, 2, 4.4, .9], [39, -8.8, 40, 5.8, .2]]) die(a.box, null, x, y, z, s, '#fdf6e8', '#c8342a', t);
      for (const [x, y, z, dir, c] of [[-12.7, 0, 37.7, -1, '#c8342a'], [12.7, 0, 37.7, 1, '#5a7ac8'], [-10.7, 9, -12.7, -1, '#f0c85a'], [16.7, 18, -38.7, 1, '#c8342a'], [-8.7, 18, -38.7, -1, '#5a7ac8']]) pennant(a, x, y - .4, z, 4, c, dir);
      wayfire(a, [
        { pts: [[0, 0, 38], [0, 0, 36]], off: 4, every: 2, side: 0 },
        { pts: up1, off: 2.9, every: 5.5, side: 0, corners: true },
        { pts: up2, off: 2.9, every: 5.5, side: 0, corners: true },
        { pts: [[-9, 18, -30], [-14, 19.8, -30]], off: 2.9, every: 3, side: 0 }
      ]);
    }
  };
}

/* ================= 4. the Marble Run: down two gutters past marbles as big as houses ================= */
{
  const FLOOR = -13;
  const run1 = helix(8, 22, 12, 4.8, 18, 10, -PI / 2, PI * 2.5, { skin: 'gutter' });
  const run2 = helix(18, -8, 11, 4.8, 10, 0, 0, -PI * 2.5, { skin: 'gutter2' });
  const into = [[30, 10, 11], [28, 10, 3], [18, 10, 3]], out = [[7, 0, -8], [7, 0, -20], [-4, 0, -23]];
  const lift = { to: [0, 6, 0], period: 10, hold: 2.6 };

  // a house-sized marble: a glass ball banded with two swirls
  const marble = (put, r, cols) => {
    const N = 11;
    for (let j = 0; j < N; j++) {
      const y0 = -r + 2 * r * j / N, y1 = y0 + 2 * r / N, m = (y0 + y1) / 2, rr = sqrt(max(0, r * r - m * m)) * .97 + r * .05;
      drum(put, 0, y0, y1, 0, rr, cols[m > r * .55 ? 1 : 0], 'plain', 16, j * .06);
      // two ribbons of colour winding up through the glass, and a glint
      for (const [off, w, c] of [[0, .62, cols[2]], [PI, .62, cols[1]], [.42, .2, '#ffffff']]) { const t = off + j * .36; put(sin(t) * rr * .965, m, cos(t) * rr * .965, rr * w, 2 * r / N * 1.02, rr * .12, c, 'plain', 0, t, 0); }
    }
  };
  // a bumper: a fat post with a glowing collar and a domed cap
  const bumper = (a, x, z, top, r, c) => {
    drum(a.box, x, FLOOR - 1, top - 2, z, r * .4, '#2a2460', 'metal', 8);
    drum(a.box, x, top - 2, top - 1.2, z, r, '#c8ccea', 'metal', 12); hoop(lamp(a), x, top - .95, z, r * 1.04, .46, .2, c, 'plain', 16);
    drum(a.box, x, top - 1.2, top - .6, z, r * .86, '#3a2a7a', 'metal', 12); drum(a.box, x, top - .6, top, z, r * 1.14, c, 'plain', 12); drum(a.box, x, top, top + .5, z, r * .7, '#ffffff', 'plain', 12);
  };

  MAPS.game_marbles = {
    name: 'The Marble Run', line: 'Down the gutters. The marbles have right of way.',
    theme: { sky: ['#0a0224', '#4a1c92'], fog: [46, 145], sun: '#d8c8ff', light: [.72, .72, .96], air: ['#ff3ad8', '#3affea', '#ffe83a'], abyss: { type: 'stars', colors: ['#0a0428', '#3a1270', '#8ad8ff'] } },
    floorY: FLOOR,
    palette: { top: '#4a46a0', side: '#2c2870', under: '#181446', trim: '#3affea', pattern: 'metal' },
    skins: {
      gutter: { top: '#8a5ac8', side: '#4a2a86', under: '#28184c', trim: '#ffe83a', pattern: 'metal' },
      gutter2: { top: '#3a8ac0', side: '#245488', under: '#142e50', trim: '#ff6ae0', pattern: 'metal' },
      floor1: { top: '#54489c', side: '#30286c', under: '#1a1442', trim: '#ffe83a', pattern: 'metal' },
      floor2: { top: '#7a3c8c', side: '#48225c', under: '#281234', trim: '#3affea', pattern: 'metal' },
      floor3: { top: '#2c6c8c', side: '#1a425c', under: '#0e2434', trim: '#ff6ae0', pattern: 'metal' }
    },
    pieces: [
      deck(-22, 18, 39.5, 8, 7, { skin: 'floor1', hold: 'pillar' }),
      deck(-22, 18, 26, 20, 20, { skin: 'floor1', hold: 'pillar' }),                    // t1
      deck(-10, 18, 21, 6, 6.6, { skin: 'gutter' }), deck(-5, 18, 21, 6, 6.6, { skin: 'gutter' }),
      run1,
      ramp([8, 10, 34], [20, 10, 34], 4.8, { skin: 'gutter', look: 'bridge' }),
      deck(30, 10, 26, 22, 20, { skin: 'floor2', hold: 'pillar' }),                     // t2
      deck(30, 10, 13, 6.6, 6.4, { skin: 'gutter2' }),
      path(into, 4.6, { skin: 'gutter2' }),
      run2,
      path(out, 4.8, { skin: 'gutter2' }),
      deck(-14, 0, -24, 22, 22, { skin: 'floor3', hold: 'pillar' }),                    // t3
      deck(-34, 0, -24, 18, 16, { skin: 'floor1', hold: 'pillar', thick: .8 }),
      // secrets: the flipper lift to the high score, and the drain under the last floor
      disc(-22, 18, 13.5, 2.5, { skin: 'floor2', move: lift }),
      deck(-22, 24, 8, 6, 6, { skin: 'floor2', hold: 'pillar' }),
      ramp([-14, 0, -13], [-14, -6, 0], 4, { skin: 'gutter', look: 'stairs' }),
      deck(-14, -6, 3, 6, 6, { skin: 'floor2', hold: 'pillar' })
    ],
    start: [-22, 18, 40], exit: [-34, 0, -24],
    checkpoints: [[-22, 18, 26], onHelix(run1, 4), [30, 10, 26], onHelix(run2, 3.9), [-14, 0, -24], [-34, 0, -24]],
    terraces: [{ id: 't1', x: -22, y: 18, z: 26, w: 19, d: 19 }, { id: 't2', x: 30, y: 10, z: 26, w: 20, d: 18 }, { id: 't3', x: -14, y: 0, z: -24, w: 20, d: 20 }],
    gates: [{ id: 'g1', x: -10, y: 18, z: 21, w: 5, yaw: PI / 2, after: 't1' }, { id: 'g2', x: 30, y: 10, z: 13, w: 5, yaw: 0, after: 't2' }],
    secrets: [[-22, 24, 7], [-14, -6, 4]],
    zones: [vista(-20, 18, 26, 9, { pitch: .72, dist: 8.8 }), ...spiralZones(run1), ...spiralZones(run2), vista(30, 10, 28, 8), vista(-14, 0, -22, 8, { pitch: .72, dist: 8.6 })],
    marks: { marble: [8, 6, 22], marble2: [18, -2, -8] },
    cast: 'pinball',
    hazard: ['sweep', { color: '#3affea', name: 'MARBLE', look: 'ball' }],
    arrive: { style: 'drop', name: 'The trapdoor chute', prop: hatchChute },
    leave: { style: 'slide', name: 'The hollow marble', hint: 'Climb into the glass', prop: hollowMarble },
    art(a) {
      // two marbles as big as houses, turning in their funnels
      const funnel = (x, z, top, r, c) => {
        for (const [dy, k, h] of [[0, 1, .7], [-1.6, .72, .6], [-3.2, .5, .55]]) { hoop(a.box, x, top + dy, z, r * k, h, .8, '#c8ccea', 'metal', 20); hoop(lamp(a), x, top + dy + h / 2 + .06, z, r * k + .2, .12, .16, c, 'plain', 20); }
        for (let i = 0; i < 6; i++) { const t = i / 6 * TAU; beam(a.box, [x + sin(t) * r, top, z + cos(t) * r], [x + sin(t) * r * .42, top - 4, z + cos(t) * r * .42], .46, '#5a54a8', 'metal'); }
        drum(a.box, x, FLOOR - 1, top - 3.4, z, r * .28, '#2a2460', 'metal', 8);
      };
      funnel(8, 22, 1.6, 7.4, '#ff6ae0'); funnel(18, -8, -5.6, 6.4, '#3affea');
      const big = a.group(8, 6.2, 22, b => marble(b.box, 6.2, ['#2a6ae8', '#46b8ff', '#ff5ad8']));
      const second = a.group(18, -1.8, -8, b => marble(b.box, 5, ['#e8502a', '#ffb02a', '#fff05a']));
      // small fry rolling round the outside of each gutter
      const roll = (x, y, z, r, cols) => {
        hoop(a.box, x, y - 1.5, z, r - .9, .3, .3, '#8a86c8', 'metal', 36); hoop(a.box, x, y - 1.5, z, r + .9, .3, .3, '#8a86c8', 'metal', 36);
        for (let i = 0; i < 8; i++) { const t = (i + .5) / 8 * TAU; beam(a.box, [x + sin(t) * r, FLOOR - 1, z + cos(t) * r], [x + sin(t) * r, y - 1.8, z + cos(t) * r], .34, '#2a2460', 'metal'); a.box(x + sin(t) * r, y - 1.7, z + cos(t) * r, .4, .2, 2.2, '#8a86c8', 'metal', 0, t, 0); }
        return a.group(x, y, z, b => cols.forEach((c, i) => { const t = i / cols.length * TAU; ball(b.box, sin(t) * r, -.2, cos(t) * r, 1.25, j => j === 2 ? '#ffffff' : c, 'plain', 4, 8); }));
      };
      const ringA = roll(8, 5, 22, 16.6, ['#3affea', '#ffe83a', '#ff6a3a']);
      const ringB = roll(18, -4, -8, 15.6, ['#ff3ad8', '#8aff5a']);
      a.anim((dt, t) => { big.rotation.y = t * .34; second.rotation.y = -t * .42; ringA.rotation.y = -t * .5; ringB.rotation.y = t * .42; });
      // bumpers standing up from the starry dark
      for (const [x, z, top, r, c] of [[-40, 6, 8, 3, '#ff3ad8'], [-30, -5, 2, 2.4, '#ffe83a'], [-41, 32, 12, 2.6, '#3affea'], [42, -26, 4, 3.2, '#ffe83a'], [38, 6, -1, 2.2, '#3affea'], [-3, -42, 6, 3, '#ff3ad8'], [20, -40, -2, 2.6, '#8aff5a'], [-6, 1, -3, 2.2, '#8aff5a']]) bumper(a, x, z, top, r, c);
      // flippers as long as ships, waiting at the drain
      for (const [s, c] of [[-1, '#ff3ad8'], [1, '#3affea']]) {
        const bx = -2 + s * 16, bz = 42;
        for (let i = 0; i < 9; i++) a.far(bx - s * i * 1.35, -6 - i * .12, bz - i * .28, 1.45, 1.8 - i * .1, 3.2 - i * .22, i % 2 ? '#f0f0ff' : '#c8ccea', 'metal', 0, s * .2, 0);
        a.glow(bx - s * 5, -4.9, bz - 1.1, 9, .14, .5, c, 0, s * .2, 0); drum(a.far, bx, -8, -4.4, bz, 2, c, 'metal', 12);
      }
      // the scoreboard of heaven beyond the last floor
      for (const [x, y, r, c] of [[-20, 8, 6, '#ffe83a'], [-34, 3, 3.4, '#ff3ad8'], [-7, 3, 3.4, '#3affea']]) {
        wheel(lamp(a), x, y, -44, r, .7, .5, c, 'plain', 24); wheel(a.box, x, y, -44.3, r + .7, .6, .6, '#c8ccea', 'metal', 24); wheel(lamp(a), x, y, -43.8, r * .5, .5, .4, '#ffffff', 'plain', 16);
        a.glow(x, y, -44, r * .42, r * .42, .4, c, 0, 0, .785); a.box(x, (y - r + FLOOR) / 2, -44.4, 1, y - r - FLOOR, .8, '#2a2460', 'metal');
      }
      // a chasing row of lamps under the lip of each floor
      for (const [x, y, z, w, d] of [[-22, 18, 26, 20, 20], [30, 10, 26, 22, 20], [-14, 0, -24, 22, 22]]) {
        for (let i = 0; i <= 12; i++) { const c = i % 2 ? '#ffe83a' : '#ff6ae0'; a.glow(x - w / 2 + i * w / 12, y - 1.15, z + d / 2 + .06, .5, .5, .12, c, 0, 0, .785); }
        a.box(x, y - 1.15, z + d / 2 - .06, w - .2, .8, .16, '#1c1850', 'metal'); a.box(x, y - 2.5, z + d / 2 - 2, w - 4, 1.8, 3, '#2a2470', 'metal'); a.box(x, y - 4, z + d / 2 - 4, w - 9, 1.4, 3, '#201c5a', 'metal');
      }
      wayfire(a, [
        { pts: [[-22, 18, 39], [-22, 18, 36.5]], off: 4, every: 2, side: 0 },
        { pts: [[-13, 18, 21], [-4, 18, 21]], off: 0, every: 3 },
        { pts: spiralLine(run1, 2), off: 2.9, every: 6.5 },
        { pts: [[10, 10, 34], [19, 10, 34]], off: 2.95, every: 3.5, side: 0 },
        { pts: into, off: 2.85, every: 5.5, corners: true },
        { pts: spiralLine(run2, 2), off: 2.9, every: 6.5 },
        { pts: out, off: 2.95, every: 5.5, corners: true }
      ]);
    }
  };
}

/* ================= 5. the Card Citadel: storeys of leaning cards ================= */
{
  const FLOOR = -10;
  const lean1 = [[15, 0, 25], [29, 0, 25], [29, 8, 1], [8, 8, 1]], lean2 = [[-17, 8, 2], [-29, 8, 1], [-29, 16, -24], [-12, 16, -26]];
  const blink = phase => ({ on: 7, off: 2, phase });        // the next lights while this one is still on

  // the four suits, drawn flat from blocks: put is called with (u, v, width, height, turn) on the card face
  const SUITS = {
    heart: [[0, -.12, .62, .62, .785], [-.24, .14, .46, .46, .785], [.24, .14, .46, .46, .785]],
    diamond: [[0, 0, .62, .62, .785], [0, .34, .26, .26, .785], [0, -.34, .26, .26, .785]],
    spade: [[0, .14, .62, .62, .785], [-.24, -.1, .46, .46, .785], [.24, -.1, .46, .46, .785], [0, -.46, .18, .42, 0], [0, -.66, .5, .12, 0]],
    club: [[0, .3, .46, .46, 0], [-.3, -.08, .46, .46, 0], [.3, -.08, .46, .46, 0], [0, -.4, .18, .46, 0], [0, -.64, .5, .12, 0]]
  };
  // a playing card standing on its bottom edge at (x, y, z), tipped by rz and facing yaw
  const card = (put, x, y, z, rz, w, h, suit, yaw = 0, back = false) => {
    const c = cos(rz), s = sin(rz), cy = cos(yaw), sy = sin(yaw);
    const at = (u, v, n) => { const lx = u * c - v * s, ly = u * s + v * c; return [x + lx * cy + n * sy, y + ly, z - lx * sy + n * cy]; };
    const slab = (u, v, n, bw, bh, d, col, turn = 0) => { const [px, py, pz] = at(u, v, n); put(px, py, pz, bw, bh, d, col, 'plain', 0, yaw, rz + turn); };
    const red = suit === 'heart' || suit === 'diamond', ink = red ? '#d8283a' : '#241c3c';
    slab(0, h / 2, 0, w, h, .26, back ? '#c8343c' : '#fdf6ea');
    for (const k of [-1, 1]) { slab(k * (w / 2 - .14), h / 2, .02, .24, h + .02, .3, ink); slab(0, h / 2 + k * (h / 2 - .12), .025, w - .1, .22, .3, ink); }
    const size = min(w, h) * .55;
    for (const [i, [u, v, bw, bh, turn]] of SUITS[suit].entries()) slab(u * size, h / 2 + v * size, .14 + i * .004, bw * size, bh * size, .06, back ? '#fdf6ea' : ink, turn);
    for (const [k, l] of [[-1, 1], [1, -1]]) slab(k * (w / 2 - size * .3), h / 2 + l * (h / 2 - size * .34), .15, size * .2, size * .2, .06, back ? '#fdf6ea' : ink, .785);
  };
  // a folded paper crane
  const crane = (b, c) => {
    b.box(0, 0, 0, .7, .5, 1.8, c, 'plain', 0, 0, .785); b.box(0, .55, 1.25, .26, 1.3, .26, c, 'plain', .6); b.box(0, 1.15, 1.75, .24, .3, .75, c, 'plain', -.25); b.box(0, .5, -1.3, .2, 1.2, .2, '#fdf6ea', 'plain', -.7);
  };

  MAPS.game_cards = {
    name: 'The Card Citadel', line: 'Do not sneeze. Seriously.',
    theme: { sky: ['#34388c', '#ffc4a4'], fog: [48, 150], sun: '#fff4e0', light: [.96, .9, .86], air: ['#ffb0a0', '#ffffff'], abyss: { type: 'cloud', colors: ['#c0708a', '#eca0a0', '#ffe2cc'] } },
    floorY: FLOOR,
    palette: { top: '#f4ead8', side: '#c8b8a8', under: '#8a3a4a', trim: '#d8303a', pattern: 'plain' },
    skins: {
      face: { top: '#f8e0b8', side: '#d8c8b4', under: '#b8303c', trim: '#d8303a', pattern: 'plain' },
      noir: { top: '#c8c0f0', side: '#b8b0cc', under: '#2c2450', trim: '#332a5c', pattern: 'plain' },
      back: { top: '#c84a52', side: '#f0e4d0', under: '#f0e4d0', trim: '#ffe8b0', pattern: 'cloth' },
      lean: { top: '#f8e8d0', side: '#b8303c', under: '#8a2030', trim: '#c8303a', pattern: 'plain' },
      lean2: { top: '#e0e4f4', side: '#332a5c', under: '#221a44', trim: '#332a5c', pattern: 'plain' },
      plaza: { top: '#54488c', side: '#2c2450', under: '#1c1638', trim: '#ffd86a', pattern: 'cloth' }
    },
    pieces: [
      deck(0, 0, 41, 8, 7, { skin: 'back', hold: 'pillar' }),
      deck(0, 0, 28, 22, 20, { skin: 'face', hold: 'pillar' }),                         // t1
      deck(13.5, 0, 25, 5.6, 6.8, { skin: 'back' }),
      path(lean1, 5, { skin: 'lean' }),
      deck(-2, 8, 2, 22, 20, { skin: 'noir' }),                                         // t2
      deck(-15.5, 8, 2, 5.6, 6.8, { skin: 'back' }),
      path(lean2, 5, { skin: 'lean2' }),
      deck(0, 16, -28, 26, 20, { skin: 'face', hold: 'pillar' }),                       // t3
      ramp([13, 16, -30], [17.5, 18, -30], 5.5, { skin: 'back', look: 'stairs' }),
      deck(25, 18, -30, 15, 15, { skin: 'plaza', hold: 'pillar', thick: .8 }),
      // secrets: the cellar of the house of cards, and three tiles that will not stay put
      ramp([0, 0, 18], [0, -4, 6], 4, { skin: 'lean', look: 'stairs' }),
      deck(0, -4, 1, 10, 10, { skin: 'back', hold: 'pillar' }),
      deck(-29, 16, -29, 4, 4, { skin: 'back', open: true }),
      deck(-29, 16, -34.5, 3.4, 3.4, { skin: 'face', open: true, blink: blink(0) }),
      deck(-29, 16.6, -39.5, 3.4, 3.4, { skin: 'noir', open: true, blink: blink(7.3) }),
      deck(-34.5, 16.6, -39.5, 4, 4, { skin: 'back', open: true, hold: 'pillar' })
    ],
    start: [0, 0, 41.5], exit: [25, 18, -30],
    checkpoints: [[0, 0, 28], [29, 0, 25], [-2, 8, 2], [-29, 8, 1], [0, 16, -28], [25, 18, -30]],
    terraces: [{ id: 't1', x: 0, y: 0, z: 28, w: 20, d: 18.5 }, { id: 't2', x: -2, y: 8, z: 2, w: 20, d: 18 }, { id: 't3', x: 0, y: 16, z: -28, w: 20, d: 18 }],
    gates: [{ id: 'g1', x: 13.5, y: 0, z: 25, w: 5, yaw: PI / 2, after: 't1' }, { id: 'g2', x: -15.5, y: 8, z: 2, w: 5, yaw: PI / 2, after: 't2' }],
    secrets: [[0, -4, -2], [-35, 16.6, -39.5]],
    zones: [vista(0, 0, 30, 9, { pitch: .66, dist: 9.2 }), ...slopeZones([29, 0, 24], [29, 8, 2]), ...slopeZones([-29, 8, 0], [-29, 16, -23]), vista(-2, 8, 2, 8, { pitch: .68, dist: 9 }), vista(0, 16, -28, 9, { pitch: .72, dist: 8.6 })],
    marks: { house: [0, 6, -17] },
    cast: 'origami',
    hazard: ['gust', { name: 'GUST', color: '#ffffff' }],
    arrive: { style: 'slide', name: 'The hollow marble', prop: hollowMarble },
    leave: { style: 'sail', name: 'The paper glider', hint: 'Sit on the glider', prop: paperGlider },
    art(a) {
      // the house of cards that holds up the top floor, three storeys of it
      const suits = ['heart', 'spade', 'diamond', 'club'];
      let n = 0;
      for (const [y, h, count, z] of [[FLOOR - .5, 9.6, 4, -16.2], [.2, 8.2, 3, -16.6], [9.4, 6, 2, -17]]) {
        const span = 7.2;
        for (let i = 0; i < count; i++) {
          const cx = (i - (count - 1) / 2) * span;
          for (const s of [-1, 1]) card(a.box, cx + s * 2.9, y, z + (s > 0 ? .16 : 0), s * .4, 3.9, h * 1.04, suits[n++ % 4]);
        }
        for (let i = 0; i < count; i++) a.box((i - (count - 1) / 2) * span, y + h + .12 + (i % 2) * .03, z - .2, span + .5, .26, 2, i % 2 ? '#c8343c' : '#fdf6ea', 'plain');
      }
      // cards leaning beneath the other floors
      for (const [x, z, y, h] of [[-9, 36.6, FLOOR - .5, 9.4], [9, 36.6, FLOOR - .5, 9.4]]) for (const s of [-1, 1]) card(a.box, x + s * 2.3, y, z + s * .1, s * .3, 3.2, h, s > 0 ? 'heart' : 'spade');
      for (const [x, z] of [[-10.5, 9], [6.5, 9]]) for (const s of [-1, 1]) card(a.box, x + s * 2.4, FLOOR - .5, z + s * .12, s * .26, 3.4, 17.2, s > 0 ? 'club' : 'diamond');
      // the court cards, standing as tall as towers behind everything
      const court = (x, y, z, yaw, suit, c) => {
        card(a.far, x, y, z, 0, 11, 17, suit, yaw);
        const cy = cos(yaw), sy = sin(yaw), at = (u, v) => [x + u * cy + .42 * sy, y + v, z - u * sy + .42 * cy];
        const put = (u, v, w, h, col, turn = 0) => { const p = at(u, v); a.far(p[0], p[1], p[2], w, h, .2, col, 'plain', 0, yaw, turn); };
        put(0, 6.2, 5.6, 4.6, c); put(0, 9.6, 3, 2.8, '#f4c89a'); put(0, 8.4, 3.4, 1, '#8a6a4a'); for (const s of [-1, 1]) { put(s * .7, 9.9, .44, .44, '#241c3c'); put(s * 2.5, 5.4, 1.1, 3.6, c, s * .3); }
        put(0, 11.3, 3.8, .7, '#f0c030'); for (let i = -2; i <= 2; i++) put(i * .8, 12 + (i % 2 ? 0 : .3), .5, i % 2 ? .8 : 1.3, '#f0c030');
        put(0, 6.2, .7, 4.6, '#f0c030'); put(0, 7.9, 4.6, .5, '#fdf6ea');
      };
      court(-27, -3, -44, .25, 'spade', '#3a3a9a'); court(4, -4, -45, 0, 'heart', '#c8303c'); court(42.5, -2, -6, -1.15, 'diamond', '#c8702a'); court(-42.5, -4, 16, 1.15, 'club', '#2a7a5a');
      // fallen backs floating on the cloud sea
      for (const [x, z, t, s] of [[-30, 36, .6, 'heart'], [34, 38, -.8, 'spade'], [-22, -12, 2.2, 'club'], [20, -8, -2.4, 'diamond']]) {
        a.far(x, FLOOR + .7, z, 7, .3, 10, '#c8343c', 'cloth', 0, t, 0); a.far(x, FLOOR + .88, z, 6, .1, 9, '#fdf6ea', 'plain', 0, t, 0); a.far(x, FLOOR + .95, z, 4.6, .1, 7.4, '#c8343c', 'cloth', 0, t, 0); a.far(x, FLOOR + 1.02, z, 2.2, .1, 2.2, s.length > 5 ? '#ffe8b0' : '#fdf6ea', 'plain', 0, t + .785, 0);
      }
      // cranes on the wing
      const flock = [[-22, 6, 24, '#fdf6ea'], [20, 12, -8, '#e8606a'], [-12, 20, -12, '#8ab8e0'], [38, 5, 16, '#fdf6ea']].map(([x, y, z, c]) => {
        const body = a.group(x, y, z, b => crane(b, c));
        const wings = [-1, 1].map(s => { const w = a.group(x, y, z, b => { b.box(s * 1.2, 0, 0, 2.2, .08, 1.2, c); b.box(s * 2.5, .02, -.2, .9, .07, .6, '#f0e0d0'); }); return { w, s }; });
        return { body, wings, x, y, z };
      });
      a.anim((dt, t) => flock.forEach((f, i) => {
        const px = f.x + sin(t * .3 + i * 2) * 3, py = f.y + sin(t * .8 + i) * .8, yaw = .5 * cos(t * .3 + i * 2);
        f.body.position.set(px, py, f.z); f.body.rotation.y = yaw;
        for (const { w, s } of f.wings) { w.position.set(px, py, f.z); w.rotation.set(0, yaw, s * sin(t * 3.2 + i) * .45); }
      }));
      wayfire(a, [
        { pts: [[0, 0, 38.5], [0, 0, 37]], off: 4, every: 1.4, side: 0 },
        { pts: lean1, off: 3.1, every: 5.5, corners: true },
        { pts: lean2, off: 3.1, every: 5.5, corners: true },
        { pts: [[13, 16, -30], [18, 18, -30]], off: 3.2, every: 2.4, side: 0 }
      ]);
    }
  };
}

/* ================= 6. the Dice Tower: round the outside, in through the doors, up to the crown ================= */
{
  const FLOOR = -12, CZ = -6;
  const climbA = helix(0, CZ, 17, 4.5, 0, 10, -.15, 3.6, { skin: 'stair', look: 'stairs' });
  const climbB = helix(0, CZ, 17, 4.5, 10, 22, .9, 4.6, { skin: 'stair2', look: 'stairs' });
  const DOORS = [3.45, .9, 5.5];
  const near = (a, list, w) => list.some(d => abs(atan2(sin(a - d), cos(a - d))) < w);
  const at = (a, r, y) => [sin(a) * r, y, CZ + cos(a) * r];

  MAPS.game_dice = {
    name: 'The Dice Tower', line: 'Climb it before somebody rolls.',
    theme: { sky: ['#0c0426', '#7c2c80'], fog: [46, 145], sun: '#ffe0f0', light: [.82, .7, .9], air: ['#ffd27a', '#ff5ad8'], abyss: { type: 'dark', colors: ['#10061e', '#361048', '#ffb84a'] } },
    floorY: FLOOR,
    palette: { top: '#8a5a86', side: '#5a2c56', under: '#34163a', trim: '#ffd23d', pattern: 'stone' },
    skins: {
      booth: { top: '#a83250', side: '#6a1c3c', under: '#3c0e22', trim: '#ffd23d', pattern: 'wood' },
      stair: { top: '#c84a58', side: '#7a2440', under: '#461028', trim: '#ffe08a', pattern: 'cloth' },
      stair2: { top: '#8a58b8', side: '#4c2a78', under: '#2c1648', trim: '#ffe08a', pattern: 'cloth' },
      hall: { top: '#86c8c0', side: '#5a2c56', under: '#34163a', trim: '#ffd23d', pattern: 'wood' },
      crown: { top: '#d8b860', side: '#8a5a2a', under: '#54321a', trim: '#fff0b0', pattern: 'metal' }
    },
    pieces: [
      deck(0, 0, 42.5, 8, 5, { skin: 'booth', hold: 'pillar' }),
      deck(0, 0, 30, 22, 20, { skin: 'booth', hold: 'pillar' }),                        // t1
      deck(0, 0, 16.5, 6.6, 8, { skin: 'stair' }),
      deck(0, 0, 11.5, 7, 5, { skin: 'stair' }),
      climbA,
      disc(0, 10, CZ, 13.5, { skin: 'hall' }),                                          // t2, inside the tower
      spoke(0, CZ, 3.45, 15.5, 10, 5.5, 7, { skin: 'stair' }),
      spoke(0, CZ, .9, 15.5, 10, 6.6, 7, { skin: 'stair2' }),
      climbB,
      disc(0, 22, CZ, 13.5, { skin: 'crown' }),                                         // t3, the roof
      spoke(0, CZ, 5.5, 15, 22, 5.5, 7, { skin: 'stair2' }),
      ramp([0, 22, -19], [0, 24, -25.5], 5.5, { skin: 'crown', look: 'stairs' }),
      deck(0, 24, -33, 15, 15, { skin: 'crown', hold: 'pillar', thick: .8 }),
      // secrets: the ticket booth under the steps, and the spring to the loose die
      ramp([-11, 0, 30], [-23, -6, 30], 4, { skin: 'stair', look: 'stairs' }),
      deck(-26, -6, 30, 6, 6, { skin: 'hall', hold: 'pillar' }),
      deck(15.5, 22, -6, 6, 4.4, { skin: 'crown' }),
      { k: 'pad', x: 17, y: 22, z: -6, to: [27, 25, -8], h: 3, kind: 'spring' },
      deck(27, 25, -8, 5, 5, { skin: 'booth', hold: 'balloon' }),
      { k: 'pad', x: 28.6, y: 25, z: -9.6, to: [13, 22, -6], h: 3, kind: 'spring' }
    ],
    start: [0, 0, 42], exit: [0, 24, -33],
    checkpoints: [[0, 0, 30], [0, 0, 11], [0, 10, -6], onHelix(climbB, .15), [0, 22, -6], [0, 24, -33]],
    terraces: [{ id: 't1', x: 0, y: 0, z: 30, w: 20, d: 18.5 }, { id: 't2', x: 0, y: 10, z: CZ, w: 18, d: 18 }, { id: 't3', x: 0, y: 22, z: CZ, w: 18, d: 18 }],
    gates: [{ id: 'g1', x: 0, y: 0, z: 16.5, w: 5, yaw: 0, after: 't1' }, { id: 'g2', x: sin(.9) * 14.2, y: 10, z: CZ + cos(.9) * 14.2, w: 5, yaw: .9, after: 't2' }],
    secrets: [[-27, -6, 30], [25.5, 25, -6.5]],
    zones: [vista(0, 0, 32, 9, { pitch: .62, dist: 9.4 }), ...spiralZones(climbA, { dist: 8 }), ...spiralZones(climbB, { dist: 8 }), vista(0, 10, -4, 10, { pitch: .9, dist: 8.6 }), vista(0, 22, -6, 10, { pitch: .72, dist: 8.6 })],
    marks: { tower: [0, 10, CZ] },
    cast: 'carnival',
    hazard: ['rain', { color: '#ffd23d', name: 'LOOSE DICE' }],
    arrive: { style: 'sail', name: 'The paper glider', prop: paperGlider },
    leave: { style: 'launch', name: 'The dice cup', hint: 'Get in and get rolled', prop: diceCup },
    art(a) {
      // the trunk of the tower: striped drum, pilasters and lit windows down into the dark
      drum(a.box, 0, FLOOR - 1, 9.25, CZ, 12.6, '#5c1c44', 'brick', 16);
      for (let i = 0; i < 16; i++) {
        const t = (i + .5) / 16 * TAU, p = at(t, 12.85, 0);
        a.box(p[0], (FLOOR + 9.2) / 2, p[2], 1.1, 9.2 - FLOOR, .9, '#f0dcc0', 'stone', 0, t, 0);
        for (const y of [-6, 0, 6]) { const w = at(i / 16 * TAU, 12.74, y); a.box(w[0], y, w[2], 1.8, 2.9, .2, '#ffd23d', 'metal', 0, i / 16 * TAU, 0); const l = at(i / 16 * TAU, 12.88, y); a.glow(l[0], y, l[2], 1.3, 2.4, .08, (i + y / 6) % 3 === 0 ? '#ff8ad8' : '#ffcf7a', 0, i / 16 * TAU, 0); a.box(l[0], y, l[2], 1.34, .14, .14, '#5c1c44', 'metal', 0, i / 16 * TAU, 0); }
      }
      for (const y of [-9, 3, 8.6]) hoop(a.box, 0, y, CZ, 13.05, .6, .7, '#ffd23d', 'metal', 32);
      // the hall inside: low wall where you look over it, tall columns and arches to the roof
      for (let i = 0; i < 24; i++) {
        const t = i / 24 * TAU;
        if (!near(t, DOORS, .34)) {
          const p = at(t, 14.15, 0), tall = cos(t) < .1;
          a.box(p[0], tall ? 15.7 : 10.6, p[2], .75, tall ? 11.4 : 1.9, .6, i % 2 ? '#f0dcc0' : '#c8384c', 'stone', 0, t, 0);
          a.box(p[0], tall ? 10.3 : 11.7, p[2], 1.1, .4, .74, '#ffd23d', 'metal', 0, t, 0);
          if (tall) { a.box(p[0], 20.9, p[2], 1.3, .7, .66, '#ffd23d', 'metal', 0, t, 0); a.glow(p[0] * .975, 17, CZ + (p[2] - CZ) * .975, .36, .8, .2, '#ffcf7a', 0, t, 0); }
        }
        const m = (i + .5) / 24 * TAU;
        if (cos(m) < .1 && !near(m, DOORS, .3)) { const p = at(m, 14.15, 0); a.box(p[0], 20.3, p[2], 3.2, .6, .5, '#5c1c44', 'brick', 0, m, 0); a.box(p[0], 19.7, p[2], 1.2, .6, .46, '#5c1c44', 'brick', 0, m, 0); }
      }
      // the crown: merlons shaped like little dice round the roof's edge
      for (let i = 0; i < 26; i++) {
        const t = i / 26 * TAU;
        if (near(t, [5.5, PI, PI / 2], .34)) continue;
        const p = at(t, 13.95, 0), q = at(t, 14.36, 0);
        a.box(p[0], 20.8, p[2], 1.4, 1.5, .7, '#8a5a2a', 'metal', 0, t, 0);
        if (i % 2 === 0) die(a.box, null, p[0], 21.95, p[2], .7, '#fdf6e8', i % 4 ? '#c8243a' : '#241c3c', t);
        a.glow(q[0], 21, q[2], .3, .3, .14, i % 2 ? '#ff5ad8' : '#ffd23d', 0, t, .785);
      }
      // strings of carnival bulbs from the crown down to poles in the dark
      for (const t of [1.9, 2.55, 3.9, 4.55, -1.2]) {
        const p = at(t, 14, 31), q = at(t + .14, 36, 12), pts = sag(p, q, 1.4, 14);
        a.box(p[0], 26.2, p[2], .32, 10, .32, '#c8ccd8', 'metal'); a.box(p[0], 31.4, p[2], .7, .5, .7, '#ffd23d', 'metal', 0, .785, 0);
        pts.forEach((c, i) => { if (i) beam(a.box, pts[i - 1], c, .07, '#3a1a3a', 'cloth'); if (i > 3) a.glow(c[0], c[1] - .25, c[2], .34, .42, .34, ['#ff5a5a', '#ffd23d', '#5ad8ff'][i % 3]); });
        a.box(q[0], (q[1] + FLOOR) / 2, q[2], .7, q[1] - FLOOR + .6, .7, '#c8ccd8', 'metal'); a.box(q[0], q[1] + .6, q[2], 1.2, .6, 1.2, '#c8243a', 'roof', 0, .785, 0);
      }
      // striped tents far below
      for (const [x, z, r] of [[30, 34, 6], [-37, 10, 5], [36, -32, 5.5], [-14, -40, 4.6], [42, 6, 4]]) {
        drum(a.far, x, FLOOR - 1, FLOOR + 3, z, r, '#3a1844', 'cloth', 8);
        for (let j = 0; j < 4; j++) drum(a.far, x, FLOOR + 3 + j * 1.1, FLOOR + 4.1 + j * 1.1, z, r * (1.12 - j * .27), j % 2 ? '#f0e0d0' : '#c8243a', 'cloth', 8);
        a.glow(x, FLOOR + 7.8, z, .5, 1, .5, '#ffd23d'); a.glow(x, FLOOR + 1.4, z + r + .06, 1.8, 2.6, .12, '#ffcf7a');
      }
      // dice tumbling past, forever
      const falling = [[1.75, 33, 3.4, 0], [4.5, 27, 2.8, .37], [2.5, 29, 4.2, .63], [4.0, 24, 2.4, .85]].map(([t, r, s, phase], i) => {
        const p = at(t, r, 0), g = a.group(p[0], 0, p[2], b => die(b.box, null, 0, 0, 0, s, i % 2 ? '#c8243a' : '#fdf6e8', i % 2 ? '#fdf6e8' : '#241c3c'));
        return { g, phase };
      });
      a.anim((dt, t) => falling.forEach(({ g, phase }, i) => { const u = (t / (9 + i) + phase) % 1; g.position.y = 38 - u * 54; g.rotation.set(t * (1.1 + i * .2), t * .7, t * (.9 - i * .15)); }));
      // the big wheel, still turning
      const wx = -30, wy = 7, wz = -38;
      for (const s of [-1, 1]) beam(a.far, [wx + s * 6, FLOOR - 1, wz - 1], [wx, wy, wz - 1], .9, '#c8ccd8', 'metal');
      const big = a.group(wx, wy, wz, (b, l) => {
        wheel(b.box, 0, 0, 0, 11, .5, .6, '#f0e8d8', 'metal', 28);
        for (let i = 0; i < 8; i++) { const t = i / 8 * TAU; b.box(cos(t) * 5.5, sin(t) * 5.5, 0, 11, .26, .26, '#c8ccd8', 'metal', 0, 0, t); b.box(cos(t) * 11, sin(t) * 11, .5, 1.5, 1.3, 1, ['#c8243a', '#3a78d8', '#e8b82a', '#4aa85a'][i % 4], 'cloth', 0, 0, 0); }
        for (let i = 0; i < 28; i++) { const t = i / 28 * TAU; l.box(cos(t) * 11, sin(t) * 11, .4, .36, .36, .2, ['#ff5a5a', '#ffd23d', '#5ad8ff'][i % 3]); }
        l.box(0, 0, .2, 1.6, 1.6, .3, '#ffd23d', 'plain', 0, 0, .785);
      });
      a.anim((dt, t) => { big.rotation.z = t * .14; });
      // ticket-hall frontage under the first floor
      a.box(0, -3.4, 39.4, 20, 5.4, .5, '#5c1c44', 'brick');
      for (let i = 0; i < 9; i++) { a.box(-9.2 + i * 2.3, -1.2, 39.8, 2.3, .9, .9, i % 2 ? '#fdf0d8' : '#c8243a', 'cloth'); a.glow(-9.2 + i * 2.3, -.95, 40.3, .34, .34, .1, '#ffd23d'); }
      for (const x of [-7, -2.4, 2.4, 7]) { a.glow(x, -4.2, 39.7, 2.2, 2.8, .08, '#ffcf7a'); a.box(x, -4.2, 39.78, .14, 2.8, .05, '#5c1c44'); a.box(x, -2.66, 39.75, 2.6, .24, .14, '#ffd23d', 'metal'); }
      wayfire(a, [
        { pts: [[0, 0, 40], [0, 0, 39]], off: 4, every: 1.4, side: 0 },
        { pts: [[0, 0, 19], [0, 0, 12]], off: 2.9, every: 4, side: 0 },
        { pts: spiralLine(climbA, 2), off: 2.75, every: 6 },
        { pts: spiralLine(climbB, 2, .35, 4.3), off: 2.75, every: 6 },
        { pts: [[0, 22, -19], [0, 24, -25.5]], off: 3.2, every: 2.6, side: 0 }
      ]);
    }
  };
}

/* ================= 7. the Brass Orrery: up the axle and out along the planets' arms ================= */
{
  const FLOOR = -13, CZ = -4;
  const axle1 = helix(0, CZ, 10, 4.5, 0, 9, 0, 5, { skin: 'brass' });
  const axle2 = helix(0, CZ, 16, 4.5, 9, 18, -2.6, -8.38, { skin: 'silver' });
  const blink = phase => ({ on: 7, off: 2, phase });        // the next lights while this one is still on

  MAPS.game_orrery = {
    name: 'The Brass Orrery', line: 'Ride the clockwork heavens. Mind the comets.',
    theme: { sky: ['#02020e', '#22245a'], fog: [50, 160], sun: '#ffe8b0', light: [.8, .78, .9], air: ['#c8c6d8', '#ffe8a0'], abyss: { type: 'stars', colors: ['#05051a', '#1c1454', '#ffe8a0'] } },
    floorY: FLOOR,
    palette: { top: '#b8904a', side: '#7a5a28', under: '#463214', trim: '#ffe08a', pattern: 'metal' },
    skins: {
      brass: { top: '#b88e44', side: '#765624', under: '#443012', trim: '#ffe08a', pattern: 'metal' },
      silver: { top: '#98a0c0', side: '#5a6288', under: '#343a58', trim: '#eef2ff', pattern: 'metal' },
      mars: { top: '#a85a44', side: '#6a3228', under: '#3e1a16', trim: '#ffb884', pattern: 'sand' },
      jove: { top: '#3c6c8c', side: '#244460', under: '#14283a', trim: '#a8e0ff', pattern: 'stone' },
      moon: { top: '#aaa8bc', side: '#6c6a80', under: '#3e3c50', trim: '#f0eeff', pattern: 'stone' }
    },
    pieces: [
      column(0, CZ, 4.5, FLOOR, 24, { skin: 'brass', look: 'stone' }),
      deck(0, 0, 41, 8, 7, { skin: 'brass', hold: 'pillar' }),
      deck(0, 0, 28, 22, 20, { skin: 'moon', hold: 'pillar' }),                         // t1
      deck(0, 0, 11.75, 6.6, 13.5, { skin: 'brass' }),
      axle1,
      deck(-12, 9, -2, 8, 5, { skin: 'brass' }),
      disc(-28, 9, CZ, 13.5, { skin: 'mars' }),                                         // t2, the red planet
      ramp([-18, 9, -11], [-8.3, 9, -17.7], 6.6, { skin: 'silver' }),
      axle2,
      deck(16, 18, CZ, 7, 6, { skin: 'silver' }),
      disc(30, 18, CZ, 13.5, { skin: 'jove' }),                                         // t3, the great planet
      ramp([30, 18, -16], [30, 20, -23], 5.5, { skin: 'brass', look: 'stairs' }),
      deck(30, 20, -30, 15, 15, { skin: 'moon', hold: 'pillar', thick: .8 }),
      // secrets: the little moon below, and three stepping comets
      ramp([-28, 9, 8.5], [-30, 3, 22], 4, { skin: 'brass', look: 'stairs' }),
      disc(-30, 3, 26.6, 5, { skin: 'moon', hold: 'pillar' }),
      deck(30, 18, 10.5, 4, 3, { skin: 'jove', open: true }),
      deck(30, 18, 15.5, 4, 4, { skin: 'silver', open: true, blink: blink(0) }),
      deck(30, 18, 21, 4, 4, { skin: 'silver', open: true, blink: blink(7.3) }),
      disc(30, 18, 28, 3.4, { skin: 'moon', open: true, hold: 'pillar' })
    ],
    start: [0, 0, 41.5], exit: [30, 20, -30],
    checkpoints: [[0, 0, 28], [0, 0, 11], [-28, 9, CZ], onHelix(axle2, 3.9), [30, 18, CZ], [30, 20, -30]],
    terraces: [{ id: 't1', x: 0, y: 0, z: 28, w: 20, d: 18.5 }, { id: 't2', x: -28, y: 9, z: CZ, w: 18, d: 18 }, { id: 't3', x: 30, y: 18, z: CZ, w: 18, d: 18 }],
    gates: [{ id: 'g1', x: 0, y: 0, z: 14, w: 5, yaw: 0, after: 't1' }, { id: 'g2', x: -14, y: 9, z: -13.8, w: 5, yaw: 2.175, after: 't2' }],
    secrets: [[-30, 3, 28], [30, 18, 29]],
    zones: [vista(0, 0, 28, 10, { pitch: .68, dist: 9 }), ...spiralZones(axle1, { dist: 8 }), ...spiralZones(axle2, { dist: 8 }), vista(-28, 9, -2, 9, { pitch: .74, dist: 8.6 }), vista(30, 18, -2, 9, { pitch: .74, dist: 8.6 })],
    marks: { sun: [0, -4, CZ], crown: [0, 24, CZ] },
    cast: 'moon',
    hazard: ['rain', { color: '#ff9a4a', name: 'METEORS', fx: 'boom' }],
    arrive: { style: 'launch', name: 'The dice cup', prop: diceCup },
    leave: { style: 'zip', name: 'The comet sling', hint: 'Sit in the sling', prop: cometSling },
    art(a) {
      // the sun at the foot of the axle
      ball(lamp(a), 0, -5, CZ, 6.4, j => ['#e8561a', '#ff7a1f', '#ffa82a', '#ffd04a', '#ffe878', '#ffd04a', '#ffa82a'][j], 'plain', 7, 12);
      for (let i = 0; i < 9; i++) drum(lamp(a), sin(i * 2.4) * 4.4, -5 + cos(i * 1.7) * 2.6, -4.2 + cos(i * 1.7) * 2.6, CZ + cos(i * 2.4) * 4.4, 1.3, i % 2 ? '#ffe878' : '#ff6a1a', 'plain', 8);
      const corona = a.group(0, -5, CZ, (b, l) => { for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, r = i % 2 ? 8 : 8.6; l.box(sin(t) * r, 0, cos(t) * r, .5, .5, i % 2 ? 1.6 : 2.8, i % 2 ? '#ffd04a' : '#ff8a2a', 'plain', 0, t, 0); } hoop(b.box, 0, 0, 0, 7, .4, .5, '#e8b84a', 'metal', 32); });
      // gear wheels and collars up the axle
      const gear = (y, r, teeth, c) => a.group(0, y, CZ, (b, l) => {
        hoop(b.box, 0, 0, 0, r - .5, .6, .9, c, 'metal', 20);
        for (let i = 0; i < teeth; i++) { const t = i / teeth * TAU; b.box(sin(t) * r, .012, cos(t) * r, .7, .56, .8, c, 'metal', 0, t, 0); }
        hoop(l.box, 0, .36, 0, r - .55, .08, .2, '#ffe08a', 'plain', 20);
      });
      const gears = [gear(3.2, 6, 18, '#c8963a'), gear(13.5, 6.6, 20, '#a8b0d0'), gear(20.5, 6, 18, '#c8963a')];
      for (const y of [-11, 1.5, 7, 17, 23]) drum(a.box, 0, y, y + .8, CZ, 5.1, '#ffd27a', 'metal', 12);
      // the crown of the axle: an armillary of brass hoops round the morning star
      for (const [r, yaw] of [[4.6, 0], [4.1, PI / 3], [3.6, -PI / 3]]) wheel(a.box, 0, 29.5, CZ, r, .3, .3, '#e8b84a', 'metal', 24, yaw);
      drum(a.box, 0, 24, 25.2, CZ, 3, '#c8963a', 'metal', 10); ball(lamp(a), 0, 29.5, CZ, 1.6, '#fff6c8', 'plain', 5);
      // orbit rails, each with a little world riding it
      const orbit = (y, r, pr, c, band) => {
        hoop(a.box, 0, y, CZ, r, .22, .34, '#c8963a', 'metal', 44);
        return a.group(0, y, CZ, (b, l) => { ball(b.box, r, 0, 0, pr, j => j % 2 ? band : c, 'plain', 5); b.box(r - pr - .6, 0, 0, 1.3, .26, .26, '#e8b84a', 'metal'); wheel(l.box, r, 0, 0, pr * 1.5, .12, .12, '#fff0c0', 'plain', 14, .5); });
      };
      const worlds = [orbit(-4, 19.5, 1.7, '#3a8ae8', '#5ac86a'), orbit(-7.5, 27, 2.4, '#e86a4a', '#ffb884'), orbit(-9.5, 36, 3, '#c8a85a', '#f0e0b0')];
      for (let i = 0; i < 6; i++) { const t = i / 6 * TAU + .3; beam(a.far, [0, -11, CZ], [sin(t) * 36, -11, CZ + cos(t) * 36], .5, '#7a5a28', 'metal'); a.far(sin(t) * 36, -11.4, CZ + cos(t) * 36, 1.6, 1.6, 1.6, '#c8963a', 'metal', 0, t, 0); }
      // the planets the floors stand on
      const world = (x, z, top, r, cols) => {
        for (let j = 0; j < 7; j++) { const y1 = top - j * 1.7, k = 1 - (j / 7.4) ** 2; drum(a.box, x, y1 - 1.7, y1, z, r * k, cols[j % cols.length], 'stone', 16, j * .12); }
        drum(a.box, x, FLOOR - 1, top - 11.8, z, 1.2, '#c8963a', 'metal', 8);
      };
      world(-28, CZ, 8.36, 12.6, ['#a85a44', '#c87a54', '#8a4432', '#b86a4a']); world(30, CZ, 17.36, 11.1, ['#3c6c8c', '#6aa0c0', '#d8e0f0', '#4a80a8']);
      hoop(a.box, 30, 9.5, CZ, 14.6, .24, 1.9, '#e8d0a0', 'stone', 40); hoop(a.box, 30, 9.5, CZ, 17, .18, 1.1, '#a8844a', 'stone', 44);
      for (const [x, z, r] of [[-37, 4, 1], [-22, -15, 1.3]]) { ball(a.box, x, 3.4, z, r, '#c8c6d8', 'stone', 4); a.box(x, (FLOOR + 2.6) / 2, z, .24, 2.6 - FLOOR, .24, '#c8963a', 'metal'); }
      for (const [x, y, z] of [[-31, 8.36, CZ + 12.45], [-25, 6.66, CZ + 12.1]]) { a.box(x, y - .7, z, 2.6, .9, .3, '#6a3228', 'sand'); a.box(x, y - .7, z + .12, 1.5, .5, .2, '#4a201a', 'sand'); }
      ball(a.box, 0, -8, 30, 3.6, j => j % 2 ? '#8a889c' : '#b8b6cc', 'stone', 6); a.box(0, -2.6, 30, .5, 4, .5, '#c8963a', 'metal'); a.box(0, (FLOOR - 11.4) / 2, 30, .7, -11.4 - FLOOR + .4, .7, '#c8963a', 'metal');
      // trusses under the arms
      for (const [p, q] of [[[-18, 8.2, -11], [-8.3, 8.2, -17.7]], [[-16, 8.2, -2], [-8, 8.2, -2]]]) {
        for (let i = 0; i <= 4; i++) { const u = i / 4, x = p[0] + (q[0] - p[0]) * u, z = p[2] + (q[2] - p[2]) * u; beam(a.box, [x, p[1], z], [x, p[1] - 2 - sin(u * PI), z], .26, '#c8963a', 'metal'); if (i) { const v = (i - 1) / 4; beam(a.box, [p[0] + (q[0] - p[0]) * v, p[1] - 2 - sin(v * PI), p[2] + (q[2] - p[2]) * v], [x, p[1] - 2 - sin(u * PI), z], .3, '#e8b84a', 'metal'); } }
      }
      // a comet on its long round
      const comet = a.group(0, -8, CZ, (b, l) => { ball(l.box, 40, 0, 0, 1.3, '#eaf6ff', 'plain', 4); for (let i = 1; i < 12; i++) l.box(cos(i * .045) * 40, sin(i) * .25, sin(i * .045) * 40, 1.7 - i * .12, 1.5 - i * .11, 1.7 - i * .12, i % 2 ? '#8ac8ff' : '#c8e8ff', 'plain', 0, -i * .045, 0); });
      a.anim((dt, t) => {
        corona.rotation.y = t * .16; gears.forEach((g, i) => { g.rotation.y = (i % 2 ? -1 : 1) * t * .35; });
        worlds.forEach((g, i) => { g.rotation.y = t * (.2 - i * .05) + i * 2.4; }); comet.rotation.y = -t * .12;
      });
      wayfire(a, [
        { pts: [[0, 0, 38], [0, 0, 36.5]], off: 4, every: 1.6, side: 0 },
        { pts: [[0, 0, 18], [0, 0, 7]], off: 3, every: 4, side: 0 },
        { pts: spiralLine(axle1, 2), off: 2.75, every: 5.5 },
        { pts: [[-12, 9, -2], [-16, 9, -2]], off: 0, every: 2.5 },
        { pts: [[-17, 9, -11.6], [-9, 9, -17.2]], off: 3.65, every: 3.5, side: 0 },
        { pts: spiralLine(axle2, 2.4, 0, 7.8), off: 2.75, every: 8 },
        { pts: [[30, 18, -16], [30, 20, -23]], off: 3.2, every: 2.6, side: 0 }
      ]);
    }
  };
}

/* ================= 8. the Parlour Table: coasters, saucers and a candlestick, under a mountain of a teapot ================= */
{
  const FLOOR = -9, CX = 18, CZ = -20;
  const stem = helix(CX, CZ, 17, 4.5, 7, 15, -PI / 2, -4, { skin: 'silver', look: 'stairs' });

  // blue-and-white porcelain: a turned body described as [height, radius] slices
  const turned = (put, x, z, base, slices, n = 16) => {
    let y = base;
    for (const [h, r, c, k = 'plain'] of slices) { drum(put, x, y, y + h, z, r, c, k, n); y += h; }
    return y;
  };

  MAPS.game_table = {
    name: 'The Parlour Table', line: 'Tea is served. So are you.',
    theme: { sky: ['#2a0c18', '#cc7048'], fog: [48, 150], sun: '#ffdca0', light: [.96, .82, .68], air: ['#ffe8c0', '#ffd27a'], abyss: { type: 'dark', colors: ['#1c0a08', '#3c1810', '#ffc86a'] } },
    floorY: FLOOR,
    palette: { top: '#4a7a52', side: '#6a3424', under: '#3e1c14', trim: '#e8bc60', pattern: 'cloth' },
    skins: {
      felt: { top: '#3c7c52', side: '#7a3c28', under: '#46201a', trim: '#f0c868', pattern: 'cloth' },
      china: { top: '#eef0f8', side: '#b8c4e0', under: '#6a7ab0', trim: '#3a62c8', pattern: 'plain' },
      silver: { top: '#c8ccdc', side: '#8a90a8', under: '#565c74', trim: '#ffffff', pattern: 'metal' },
      gold: { top: '#c89a44', side: '#8a6424', under: '#503a12', trim: '#ffe8a0', pattern: 'metal' },
      linen: { top: '#b8485a', side: '#e8dcc8', under: '#a89880', trim: '#fff0d8', pattern: 'cloth' },
      sugar: { top: '#fdfbf4', side: '#e4e0d4', under: '#c0bcb0', trim: '#ffffff', pattern: 'snow' }
    },
    pieces: [
      deck(0, 0, 41, 8, 7, { skin: 'linen', hold: 'pillar' }),
      block(0, 28, 22, 20, FLOOR, 0, { skin: 'felt' }),                                 // t1, the card mat on a stack of books
      deck(6, 0, 14.5, 6.6, 8, { skin: 'linen' }),
      ramp([3.2, 0, 14], [-10.6, 7, 5.24], 4.6, { skin: 'silver', flatA: 2 }),          // the teaspoon
      disc(-22, 7, -2, 13.5, { skin: 'china' }),                                        // t2, the saucer
      ramp([-12, 7, -10], [1, 7, -20], 6.6, { skin: 'silver' }),                        // the sugar tongs
      stem,
      spoke(CX, CZ, .71, 15, 15, 5.5, 7, { skin: 'gold' }),
      disc(CX, 15, CZ, 13.5, { skin: 'gold' }),                                         // t3, the candlestick's dish
      ramp([6, 15, -22], [-15, 17, -31], 5.5, { skin: 'linen', look: 'bridge' }),
      deck(-22, 17, -32, 15, 15, { skin: 'china', hold: 'pillar', thick: .8 }),
      // secrets: the coaster over the table's edge, and sugar lumps up to the bowl
      ramp([-11, 0, 30], [-23, -5, 30], 4, { skin: 'linen', look: 'stairs' }),
      deck(-26, -5, 30, 6, 6, { skin: 'felt', hold: 'pillar' }),
      deck(-32, 7, 10, 4, 4, { skin: 'sugar', open: true, hold: 'pillar' }),
      deck(-36, 7.7, 14.5, 3, 3, { skin: 'sugar', open: true, hold: 'pillar' }),
      deck(-36, 8.4, 19, 3, 3, { skin: 'sugar', open: true, hold: 'pillar' }),
      deck(-36, 9.1, 24, 5, 5, { skin: 'china', open: true, hold: 'pillar' })
    ],
    start: [0, 0, 41.5], exit: [-22, 17, -32],
    checkpoints: [[0, 0, 28], [6, 0, 14.5], [-22, 7, -2], [1, 7, -20], [CX, 15, CZ], [-22, 17, -32]],
    terraces: [{ id: 't1', x: 0, y: 0, z: 28, w: 20, d: 18.5 }, { id: 't2', x: -22, y: 7, z: -2, w: 18, d: 18 }, { id: 't3', x: CX, y: 15, z: CZ, w: 18, d: 18 }],
    gates: [{ id: 'g1', x: 6, y: 0, z: 17, w: 5, yaw: 0, after: 't1' }, { id: 'g2', x: -6, y: 7, z: -14.6, w: 5, yaw: 2.23, after: 't2' }],
    secrets: [[-27, -5, 30], [-36, 9.1, 25]],
    zones: [vista(0, 0, 28, 10, { pitch: .62, dist: 9.6 }), ...slopeZones([3.2, 0, 14], [-10.6, 7, 5.24], { yaw: null, pitch: .74, dist: 8.4 }), ...spiralZones(stem, { dist: 8 }), vista(-22, 7, -1, 9, { pitch: .72, dist: 8.8 }), vista(CX, 15, -18, 9, { pitch: .72, dist: 8.8 })],
    marks: { teapot: [20, 2, 8], candle: [CX, 7, CZ] },
    cast: 'toybox',
    hazard: ['sweep', { color: '#dfe6ff', name: 'CAKE KNIFE', look: 'knife' }],
    arrive: { style: 'zip', name: 'The comet sling', prop: cometSling },
    leave: { style: 'walk', name: 'The last square', hint: 'Step onto the last square', prop: lastSquare },
    art(a) {
      const T = FLOOR + .1;
      // the table itself: planks of mahogany, and a lace runner down the middle
      for (let i = 0; i < 11; i++) a.far(-40 + i * 8, FLOOR - .25, 0, 7.9, .5, 92, i % 2 ? '#5a2618' : '#66301e', 'wood');
      for (const s of [-1, 1]) { a.far(s * 45, FLOOR - .1, 0, 2.2, .9, 94, '#7a3a22', 'wood'); a.far(0, FLOOR - .1, s * 46, 92, .9, 2.2, '#7a3a22', 'wood'); }
      for (const [r, h, c] of [[15, .1, '#e8d8c0'], [12.6, .14, '#c8b098'], [10.4, .18, '#e8d8c0']]) hoop(a.far, 1, FLOOR + h / 2, 0, r, h, 1, c, 'cloth', 40);
      for (let i = 0; i < 40; i++) { const t = i / 40 * TAU; a.far(1 + sin(t) * 16.2, FLOOR + .05 + (i % 2) * .01, cos(t) * 16.2, 1.3, .08, 1.3, '#f4ecd8', 'cloth', 0, t + .785, 0); }
      // the stack of books under the card mat
      for (const [y0, y1, c, inset] of [[FLOOR, -6.6, '#3a5a8a', -.5], [-6.6, -4.6, '#8a2a3a', .1], [-4.6, -2.7, '#3c6a3c', -.3], [-2.7, -.9, '#8a6a2a', .2]]) {
        const w = 22 - inset * 2, d = 20 - inset * 2;
        for (const s of [-1, 1]) { a.box(0, (y0 + y1) / 2, 28 + s * (d / 2 + .12), w + .5, y1 - y0 - .14, .2, c, 'cloth'); a.box(s * (w / 2 + .12), (y0 + y1) / 2, 28, .2, y1 - y0 - .14, d, c, 'cloth'); }
        for (const x of [-6, 5]) a.box(x + inset * 3, (y0 + y1) / 2, 28 + d / 2 + .25, .5, y1 - y0 - .16, .1, '#f0c868', 'metal');
        a.box(0, y1 - .06, 28 + d / 2 + .16, w - 1, .16, .2, '#f4ecd8', 'plain');
      }
      // a card fan worked into the mat's apron
      for (let i = -2; i <= 2; i++) { a.box(i * 1.5, -5.6 + (2 - abs(i)) * .25, 38.75 + i * .02, 2, 3.2, .14, '#fdf6ea', 'plain', 0, 0, -i * .2); a.box(i * 1.5, -5.5 + (2 - abs(i)) * .25, 38.86 + i * .02, .7, .7, .06, i % 2 ? '#d8283a' : '#241c3c', 'plain', 0, 0, .785 - i * .2); }
      // the teacup under the saucer
      const china = '#eef0f8', blue = '#3a62c8';
      turned(a.box, -22, -2, FLOOR, [[1, 6, china], [.5, 6.6, blue], [2, 7.6, china], [1.2, 9, china], [.9, 9.5, blue], [2.6, 10.2, china], [1.4, 11, china], [.6, 11.6, blue], [4.2, 12.3, china], [1.1, 12.9, '#f0c868', 'metal']], 20);
      for (let i = 0; i < 20; i++) { const t = (i + .5) / 20 * TAU; a.box(-22 + sin(t) * 10.9, -2.1, -2 + cos(t) * 10.9, 1.5, 1.5, .34, blue, 'plain', 0, t, .785); a.box(-22 + sin(t) * 10.95, -2.1, -2 + cos(t) * 10.95, .66, .66, .38, china, 'plain', 0, t, .785); }
      wheel(a.box, -35.2, -1, -2, 4.2, 1.3, 1.6, china, 'plain', 20, 0);
      // the candlestick under the dish: turned brass with runs of wax
      turned(a.box, CX, CZ, FLOOR, [[.9, 9, '#c89a44', 'metal'], [.8, 7.4, '#8a6424', 'metal'], [1.2, 5.4, '#c89a44', 'metal'], [.6, 6.2, '#ffe8a0', 'metal'], [4, 3, '#c89a44', 'metal'], [1.2, 4.6, '#d8aa50', 'metal'], [.5, 5, '#ffe8a0', 'metal'], [7, 2.6, '#c89a44', 'metal'], [1.4, 4.4, '#d8aa50', 'metal'], [2.2, 3.2, '#8a6424', 'metal'], [1.2, 6, '#c89a44', 'metal'], [1.3, 9.4, '#d8aa50', 'metal'], [1.1, 12.6, '#c89a44', 'metal']], 16);
      for (let i = 0; i < 18; i++) { const t = i / 18 * TAU, l = 1.6 + (i * 7 % 5) * 1.1; a.box(CX + sin(t) * 12.9, 14.2 - l / 2, CZ + cos(t) * 12.9, .9 + (i % 3) * .3, l, .6, '#f8eed8', 'plain', 0, t, 0); a.box(CX + sin(t) * 13, 14.2 - l, CZ + cos(t) * 13, .7, .6, .7, '#f8eed8', 'plain', 0, t, 0); }
      // tall candles standing on the table round the dish
      const candle = (x, z, top) => {
        turned(a.box, x, z, FLOOR, [[.6, 2.6, '#c89a44', 'metal'], [.5, 1.8, '#8a6424', 'metal'], [3, .6, '#d8aa50', 'metal'], [.6, 1.6, '#c89a44', 'metal']], 10);
        drum(a.box, x, FLOOR + 4.7, top, z, .9, '#f8eed8', 'plain', 10); drum(a.box, x, top - .3, top + .2, z, 1.05, '#f8eed8', 'plain', 10);
        for (const [dx, l] of [[.9, 1.6], [-.86, 2.6], [.3, .9]]) a.box(x + dx, top - l / 2, z + (dx === .3 ? .94 : 0), .34, l, .34, '#f8eed8');
        a.glow(x, top + .9, z, .5, .9, .5, '#ffb347', 0, .785, 0); a.glow(x, top + .8, z + .28, .24, .44, .06, '#fff6c8'); a.fire(x, top + .6, z, ['#ffb347', '#ff7a3d'], 1.1);
      };
      candle(38, -38, 17); candle(40, 6, 9); candle(-40, -22, 12); candle(-14, 2, 1.6);
      // the teapot, mountain of the table
      const px = 20, pz = 8;
      const lid = turned(a.box, px, pz, FLOOR, [[.7, 4.4, '#f0c868', 'metal'], [.9, 5.4, china], [1.2, 6.6, china], [.7, 7.1, blue], [2.4, 7.4, china], [.5, 7.5, '#f0c868', 'metal'], [1.8, 6.9, china], [1.1, 5.9, china], [.7, 4.8, blue], [.6, 3.7, china], [.5, 4, '#f0c868', 'metal']], 20);
      turned(a.box, px, pz, lid, [[.8, 3.1, china], [.7, 2, blue], [.5, .8, '#f0c868', 'metal'], [1, 1.3, china]], 12);
      for (let i = 0; i < 20; i++) { const t = (i + .5) / 20 * TAU; a.box(px + sin(t) * 7.5, -4, pz + cos(t) * 7.5, 1.3, 1.3, .2, blue, 'plain', 0, t, .785); a.box(px + sin(t) * 7.56, -4, pz + cos(t) * 7.56, .56, .56, .22, china, 'plain', 0, t, .785); for (const s of [-1, 1]) a.box(px + sin(t + s * .07) * 7.5, -3 + (s > 0 ? .02 : 0), pz + cos(t + s * .07) * 7.5, .46, .24, .2, blue, 'plain', 0, t, s * .6); }
      const spout = [[px - 6, -5, pz], [px - 9.4, -3.6, pz], [px - 11, -.8, pz], [px - 12, 1.6, pz]];
      spout.forEach((p, i) => { if (i) beam(a.box, spout[i - 1], p, 3 - i * .5, china, 'plain'); });
      a.box(px - 12.2, 2, pz, 1.8, .6, 1.8, '#f0c868', 'metal', 0, 0, .35);
      wheel(a.box, px + 8.4, -2.6, pz, 3.5, 1.2, 1.4, china, 'plain', 18, 0);
      a.smoke(px - 12.4, 2.8, pz, ['#ffffff', '#f0e0e8'], 3);
      // toy soldiers on guard at the far edge
      for (const [x, z, c] of [[-42, 40, '#c8303c'], [42, 34, '#3a62c8']]) {
        for (const s of [-1, 1]) { a.box(x + s * .9, T + 2.4, z, 1.4, 4.8, 1.6, '#f4ecd8', 'wood'); a.box(x + s * .9, T + .5, z + .3, 1.6, 1, 2.2, '#241c24', 'wood'); a.box(x + s * 2.4, T + 7.6, z, .9, 4.6, 1.2, c, 'cloth'); a.box(x + s * 2.4, T + 5, z, 1, .8, 1.3, '#f4c89a'); a.box(x + s * .55, T + 11.9, z + 1.4, .5, .5, .12, '#241c24'); a.box(x + s * 1, T + 11.2, z + 1.38, .6, .36, .1, '#e86a6a'); }
        a.box(x, T + 7.4, z, 3.8, 5.4, 2.4, c, 'cloth'); a.box(x, T + 5.2, z + 1.24, 3.9, .7, .14, '#f0c868', 'metal'); for (let i = 0; i < 4; i++) a.box(x, T + 6.4 + i * .9, z + 1.25, .44, .44, .14, '#f0c868', 'metal', 0, 0, .785);
        a.box(x, T + 11.6, z, 2.8, 3, 2.6, '#f4c89a'); a.box(x, T + 14.6, z, 3, 3.2, 2.8, '#241c24', 'fur'); a.box(x, T + 13.3, z + 1.46, 1, 1, .12, '#f0c868', 'metal', 0, 0, .785); a.box(x, T + 16.6, z, .8, 1.2, .8, c, 'cloth');
      }
      // a jack-in-the-box by the bridge, nodding at whoever passes
      const jx = -38, jz = -41;
      a.box(jx, FLOOR + 6, jz, 6, 12, 6, '#c8303c', 'wood');
      for (const s of [-1, 1]) for (const t of [-1, 1]) a.box(jx + s * 3, FLOOR + 6, jz + t * 3, .5, 12.2, .5, '#f0c868', 'metal');
      a.box(jx, FLOOR + 6, jz + 3.08, 2.6, 2.6, .14, '#3a62c8', 'wood', 0, 0, .785); a.box(jx, FLOOR + 13, jz - 4, 6, 6, .4, '#3a62c8', 'wood', -.5, 0, 0);
      const jack = a.group(jx, FLOOR + 12, jz, (b, l) => {
        for (let i = 0; i < 6; i++) b.box(sin(i * 2) * .3, i * .7 + .3, 0, 2, .26, 2, '#c8ccd8', 'metal', 0, i * .5, 0);
        b.box(0, 6.6, 0, 4, 3.8, 3.4, '#fff0e0', 'cloth'); b.box(0, 4.6, 0, 4.6, .6, 4, '#f0c868', 'cloth', 0, .785, 0);
        for (const s of [-1, 1]) { l.box(s * .85, 7.1, 1.74, .7, .86, .12, '#1a1020'); l.box(s * .74, 7.34, 1.82, .22, .22, .06, '#ffffff'); b.box(s * 1.4, 6, 1.72, .8, .5, .12, '#ff6a8a', 'cloth'); b.box(s * 1.7, 9.2, 0, 1.6, 1.8, 1.4, '#3a9a5a', 'cloth', 0, 0, -s * .6); b.box(s * 2.5, 10.1, 0, .6, .6, .6, '#f0c868', 'metal', 0, 0, .785); }
        l.box(0, 6.2, 1.76, .5, .5, .2, '#ff5a3a', 'plain', 0, 0, .785); l.box(0, 5.4, 1.74, 1.8, .26, .1, '#c8243a');
      });
      a.anim((dt, t) => { jack.rotation.z = sin(t * 1.7) * .14; jack.rotation.x = sin(t * 2.3) * .06; jack.scale.y = 1 + sin(t * 3.4) * .06; });
      wayfire(a, [
        { pts: [[0, 0, 38.5], [0, 0, 37]], off: 4, every: 1.4, side: 0 },
        { pts: [[6, 0, 18], [6, 0, 14]], off: 2.9, every: 2.5, side: 0 },
        { pts: [[1.5, .1, 13], [-10.6, 7, 5.24]], off: 2.75, every: 4, side: 0 },
        { pts: [[-11, 7, -10.8], [0, 7, -19.2]], off: 3.65, every: 4, side: 0 },
        { pts: spiralLine(stem, 2), off: 2.75, every: 6 },
        { pts: [[4, 15.2, -22.9], [-14, 16.9, -30.6]], off: 3.05, every: 4.5, side: 0 }
      ]);
    }
  };
}
