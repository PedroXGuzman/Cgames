// THE SLEIGH THAT NEVER CAME: the midwinter supper is laid and the sleigh bringing it is missing. Its trail runs
// over a mail line, a frozen war and a wall of ice to the Frost Wyrm, who knows that when the sleigh bells ring
// the days start getting longer, and winter's time is up. The format is at the top of tales.js. Pure data and
// block builders.

/* ---------- things ---------- */
const SNOW = '#e8f0ff', WOOD = '#8a5a3a', GOLD = '#ffd23d', RED = '#c8304a';
// a sleigh bell on a little post: what each place gives back
const bell = (b, g) => {
  b(0, .08, 0, .6, .16, .6, SNOW, 'snow'); b(0, .45, 0, .1, .7, .1, WOOD, 'wood');
  g(0, .95, 0, .5, .44, .5, GOLD); g(0, 1.22, 0, .3, .14, .3, GOLD); g(0, .7, 0, .62, .08, .62, '#ffb02a'); b(0, .84, .26, .3, .06, .02, '#5a3a10'); b(0, 1.36, 0, .16, .12, .06, RED, 'cloth');
};
const onebell = (b, g) => { g(0, .24, 0, .4, .36, .4, GOLD); g(0, .46, 0, .22, .1, .22, GOLD); g(0, .05, 0, .5, .07, .5, '#ffb02a'); b(0, .18, .21, .24, .05, .02, '#5a3a10'); b(.3, .07, .1, .5, .06, .12, RED, 'cloth', 0, .5); };
const sleigh = (b, g) => {
  for (const z of [-.62, .62]) { b(0, .08, z, 2.9, .12, .12, GOLD, 'metal'); b(1.5, .24, z, .12, .36, .12, GOLD, 'metal', 0, 0, -.5); b(1.66, .46, z, .24, .1, .12, GOLD, 'metal'); for (const x of [-.8, .7]) b(x, .26, z, .1, .3, .1, WOOD, 'wood'); }
  b(0, .46, 0, 2.3, .14, 1.3, WOOD, 'wood'); for (const z of [-.6, .6]) b(-.1, .82, z, 2.2, .62, .1, RED, 'wood'); b(-1.16, 1.02, 0, .14, 1.02, 1.3, RED, 'wood'); b(1.04, .72, 0, .12, .42, 1.3, RED, 'wood');
  for (const z of [-.66, .66]) b(-.1, 1.14, z, 2.2, .06, .02, GOLD, 'metal');
  for (const [x, y, z, s, c] of [[-.6, .9, -.15, .66, '#c8a878'], [-.05, .84, .2, .54, '#a87a4a'], [-.55, 1.42, .1, .46, '#c8a878']]) { b(x, y, z, s, s, s, c, 'cloth'); b(x, y + s / 2 + .06, z, s * .4, .12, s * .4, WOOD, 'cloth'); }
  b(.55, .82, 0, .62, .52, .62, '#3a3444', 'metal'); b(.55, 1.1, 0, .72, .1, .72, '#4a4456', 'metal'); g(.55, 1.17, 0, .5, .04, .5, '#ffb347');
  b(1.04, 1.2, .5, .06, .6, .06, '#3a3444', 'metal'); g(1.04, 1.58, .5, .24, .28, .24, '#ffd98a');
};
const harness = (b, g) => { b(0, .08, 0, 1.3, .08, .14, RED, 'cloth', 0, .4); b(-.5, .08, .28, .7, .07, .1, RED, 'cloth', 0, -.5); b(.62, .1, -.2, .18, .1, .18, '#5a3a20', 'cloth'); g(.2, .18, .14, .18, .16, .18, GOLD); };
const tracks = (b) => { for (const z of [-.6, .6]) for (let i = 0; i < 16; i++) b(-6 + i * .75, .03, z + Math.sin(i * .35) * .3, .7, .04, .16, '#9ab0d8', 'snow'); };
const pot = (b, g) => {
  b(0, .5, 0, 1.3, .9, 1.3, '#3a3444', 'metal'); b(0, .98, 0, 1.5, .14, 1.5, '#4a4456', 'metal'); g(0, 1.02, 0, 1.1, .1, 1.1, '#ffa83a'); for (const s of [-.78, .78]) b(s, .66, 0, .16, .24, .36, '#8a8498', 'metal');
  for (const [x, z] of [[-.3, .2], [.25, -.15]]) g(x, 1.12, z, .24, .18, .24, '#ffd27a');
};
const icepot = (b, g) => {
  pot(b, g); for (const a of [0, 1.571]) b(0, .5, 0, a ? 1.34 : .18, .92, a ? .18 : 1.34, RED, 'cloth');
  // ice round its feet and up the corners, so the pot shows from every side
  b(0, .14, 0, 2.2, .28, 2.2, '#c8e8ff', 'snow');
  for (const [x, z, h] of [[-.82, -.82, 2.1], [.82, -.82, 1.5], [-.82, .82, 1], [.82, .82, 1.7]]) { b(x, h / 2, z, .5, h, .5, '#a8d8f8', 'snow', 0, .6 + x); b(x * 1.1, h + .1, z * 1.1, .26, .4, .26, '#e8f6ff', 'snow', 0, x + z); }
};
const feather = (b, g) => { g(0, .06, 0, 1, .03, .28, '#e8fbff', 'plain', 0, .5); g(.3, .07, -.17, .6, .02, .18, '#bfe8ff', 'plain', 0, .9); b(-.05, .09, .02, 1.1, .02, .04, '#7ab8ee', 'plain', 0, .5); };
const fir = (b, g, x, y, z, s = 1, lit = false) => {
  b(x, y + .3 * s, z, .3 * s, .6 * s, .3 * s, '#5a3a28', 'wood');
  for (let i = 0; i < 4; i++) { const w = (2 - i * .42) * s, at = y + (.8 + i * .6) * s; b(x, at, z, w, .56 * s, w, i % 2 ? '#2a6a4a' : '#24583e', 'leaf'); b(x, at + .3 * s, z, w * .8, .08 * s, w * .8, SNOW, 'snow'); if (lit) for (const [dx, dz] of [[-.4, .5], [.35, .5], [.5, -.2]]) g(x + dx * w, at - .12 * s, z + dz * w, .12 * s, .12 * s, .12 * s, ['#ff5a6a', GOLD, '#5ad8ff', '#8aff7a'][(i + Math.round(dx * 9) + 9) % 4]); }
  g(x, y + 3.35 * s, z, .34 * s, .34 * s, .14 * s, lit ? GOLD : '#6a6a8a', 'plain', 0, 0, .785);
};
const tree = (b, g) => fir(b, g, 0, 0, 0, 1.2, true);
const feast = (b, g) => {
  b(0, .82, 0, 3.6, .14, 1.3, WOOD, 'wood'); for (const x of [-1.6, 1.6]) b(x, .4, 0, .18, .8, 1, '#6a4228', 'wood'); b(0, .9, 0, 3.4, .03, .6, RED, 'cloth');
  for (const x of [-1.3, -.45, .45, 1.3]) { b(x, .95, .34, .44, .06, .44, '#f4f4f8'); b(x, .95, -.34, .44, .06, .44, '#f4f4f8'); }
  for (const x of [-.9, .9]) { b(x, 1.08, 0, .1, .34, .1, '#f4ecd8'); g(x, 1.34, 0, .1, .18, .1, '#ffb347'); }
};
const nothing = (b) => { b(0, .08, 0, 1.1, .12, 1.1, '#8a98b8', 'metal'); b(0, .18, 0, .7, .08, .7, '#c8d0e8', 'metal'); };
const coal = (b, g) => { b(0, .1, 0, .9, .2, .9, '#5a5468', 'stone'); g(0, .34, 0, .5, .3, .5, '#ff7a3a'); g(0, .6, 0, .24, .3, .24, GOLD, 'plain', 0, .785); };
const snowman = (b, g) => { b(0, .45, 0, 1, .9, 1, SNOW, 'snow'); b(0, 1.2, 0, .74, .66, .74, SNOW, 'snow'); b(0, 1.72, 0, .5, .46, .5, SNOW, 'snow'); b(0, 2.02, 0, .62, .07, .62, '#2a2440', 'cloth'); b(0, 2.2, 0, .38, .34, .38, '#2a2440', 'cloth'); b(0, 1.5, 0, .7, .14, .7, RED, 'cloth'); for (const s of [-.11, .11]) b(s, 1.8, .26, .08, .08, .02, '#1a0f0f'); b(0, 1.7, .36, .1, .1, .26, '#ff8a2a'); for (const y of [1.3, 1.08]) b(0, y, .38, .1, .1, .03, '#1a0f0f'); };

/* ---------- who ---------- */
const INK = '#1a0f1f';
const eyes = (x = .12) => [[-x, 0, 0, .11, .13, .03, '#fff6e8'], [x, 0, 0, .11, .13, .03, '#fff6e8'], [-x + .01, -.01, .02, .06, .08, .02, INK], [x - .01, -.01, .02, .06, .08, .02, INK]];
const holly = {
  name: 'Holly', vo: [380, 9, 'triangle'], ink: '#ff8a8a', size: 1.04,
  goblin: {
    skin: '#8ad06a', coat: '#2a6a4a',
    hat: [[0, .3, 0, .68, .14, .6, '#e8e4f0', 'fur'], [0, .44, -.04, .44, .2, .4, '#8a5a3a', 'fur'], [.18, .42, .3, .2, .08, .06, '#3a9a4a', 'leaf', 0, 0, .5], [.34, .4, .3, .2, .08, .06, '#3a9a4a', 'leaf', 0, 0, -.5], [.26, .39, .33, .1, .1, .06, RED]],
    body: [[0, -.1, .2, .4, .44, .03, '#f4ecd8', 'cloth'], [0, .25, 0, .66, .14, .5, RED, 'cloth'], [.16, .02, .24, .14, .4, .04, RED, 'cloth']]
  }
};
const bramble = {
  name: 'Old Bramble', vo: [170, 7, 'square'], ink: '#ffd98a', size: 1.12,
  goblin: {
    skin: '#a8c870', coat: '#8a2a3a',
    hat: [[0, .3, 0, .7, .14, .62, '#e8e4f0', 'fur'], [0, .46, 0, .52, .22, .48, RED, 'cloth'], [.18, .62, 0, .28, .18, .28, RED, 'cloth', 0, 0, -.4], [.36, .66, 0, .16, .16, .16, '#f4f4f8', 'fur'], [0, -.24, .28, .54, .3, .14, '#f4f4f8', 'fur'], [0, -.44, .26, .34, .2, .12, '#f4f4f8', 'fur']],
    body: [[0, -.16, 0, .66, .1, .46, '#2a1a14'], [0, -.16, .24, .16, .14, .03, GOLD, 'metal']]
  }
};
const FUR = '#a8744a', PALE = '#f4ecd8', HOOF = '#3a2a1a';
const clove = {
  name: 'Clove', vo: [700, 11, 'triangle'], ink: '#ffb080', size: .92, tall: .25,
  rig: {
    legs: [[0, -.16, .18, .12, .36, .12, FUR, 'fur'], [0, -.16, -.24, .12, .36, .12, FUR, 'fur'], [0, -.37, .18, .14, .08, .15, HOOF], [0, -.37, -.24, .14, .08, .15, HOOF]],
    body: [[0, -.02, -.04, .52, .42, .72, FUR, 'fur'], [0, -.06, .33, .34, .28, .03, PALE, 'fur'], [0, .16, -.44, .16, .18, .1, PALE, 'fur'], [0, .2, .2, .42, .1, .3, RED, 'cloth'], [0, .12, .38, .13, .13, .06, GOLD, 'metal']],
    head: [[0, -.3, -.02, .24, .32, .24, FUR, 'fur'], [0, 0, .02, .46, .4, .44, FUR, 'fur'], [0, -.11, .31, .28, .2, .18, PALE, 'fur'], [0, -.05, .41, .12, .09, .03, '#5a2a2a'], [-.29, .13, -.02, .16, .2, .08, FUR, 'fur', 0, 0, .5], [.29, .13, -.02, .16, .2, .08, FUR, 'fur', 0, 0, -.5], [-.13, .28, -.02, .07, .2, .07, '#e8d8b0', 'bone'], [.13, .28, -.02, .07, .2, .07, '#e8d8b0', 'bone'], [-.19, .36, -.02, .14, .06, .06, '#e8d8b0', 'bone'], [.19, .36, -.02, .14, .06, .06, '#e8d8b0', 'bone']],
    eyes: [[-.13, .01, 0, .1, .13, .03, INK], [.13, .01, 0, .1, .13, .03, INK], [-.11, .05, .02, .03, .04, .02, '#ffffff'], [.15, .05, .02, .03, .04, .02, '#ffffff']]
  }
};
const ICE = '#9fd0f4', DEEP = '#6aa8e0', WHITE = '#f4fbff';
const wyrm = {
  name: 'The Winter Wyrm', vo: [110, 6, 'sine'], ink: '#a8e0ff', size: 2.1, tall: .5,
  rig: {
    legs: [[0, -.26, .04, .24, .3, .34, DEEP, 'scale'], [0, -.37, .18, .26, .08, .1, WHITE]],
    body: [[0, 0, -.1, .86, .62, .9, ICE, 'scale'], [0, -.06, .37, .56, .46, .04, WHITE, 'snow'], [0, -.2, -.72, .5, .36, .5, ICE, 'scale'], [0, -.36, -1.12, .34, .24, .44, DEEP, 'scale'], [0, -.42, -1.46, .2, .14, .34, ICE, 'scale'], [0, .4, -.04, .14, .22, .16, WHITE, 'snow'], [0, .38, -.34, .12, .2, .16, WHITE, 'snow'], [0, .16, -.7, .1, .18, .14, WHITE, 'snow']],
    head: [[0, .04, .02, .66, .52, .5, ICE, 'scale'], [0, -.1, .38, .44, .26, .28, DEEP, 'scale'], [-.12, -.01, .53, .08, .08, .03, INK], [.12, -.01, .53, .08, .08, .03, INK], [-.25, .42, -.12, .11, .36, .11, WHITE, 'snow', -.4, 0, .25], [.25, .42, -.12, .11, .36, .11, WHITE, 'snow', -.4, 0, -.25], [-.4, .08, -.1, .16, .24, .06, DEEP, 'scale'], [.4, .08, -.1, .16, .24, .06, DEEP, 'scale']],
    eyes: [[-.15, .06, 0, .15, .12, .03, '#e8fbff'], [.15, .06, 0, .15, .12, .03, '#e8fbff'], [-.13, .05, .02, .07, .09, .02, '#2a5ad8'], [.13, .05, .02, .07, .09, .02, '#2a5ad8']],
    armL: [[-.42, .06, -.12, .72, .07, .56, DEEP, 'scale'], [-.72, -.12, -.12, .24, .34, .44, WHITE, 'snow']], armR: [[.42, .06, -.12, .72, .07, .56, DEEP, 'scale'], [.72, -.12, -.12, .24, .34, .44, WHITE, 'snow']]
  }
};

/* ---------- the village ---------- */
function inn(b, g, x, z) {
  b(x, 1.6, z, 6, 3.2, 3, '#8a5a4a', 'brick');
  for (let i = 0; i < 4; i++) { b(x, 3.4 + i * .44, z, 6.6 - i * 1.5, .44, 3.4, '#6a3a4a', 'roof'); b(x, 3.64 + i * .44, z, 6.2 - i * 1.5, .1, 3.45, SNOW, 'snow'); }
  for (const s of [-1.9, 1.9]) { g(x + s, 1.7, z + 1.53, .9, .9, .05, '#ffc860'); b(x + s, 1.7, z + 1.57, .08, .9, .03, '#4a2e22'); b(x + s, 1.7, z + 1.57, .9, .08, .03, '#4a2e22'); }
  b(x, .9, z + 1.53, 1, 1.8, .06, '#4a2e22', 'wood'); g(x, 2.15, z + 1.56, .3, .3, .05, '#3a9a4a'); g(x, 2.15, z + 1.6, .14, .14, .04, RED);
  b(x + 2.1, 4.6, z - .4, .7, 1.6, .7, '#5a3a3a', 'brick'); for (let i = 0; i < 3; i++) b(x + 2.1 + i * .18, 5.7 + i * .5, z - .4, .5 - i * .08, .34, .5 - i * .08, '#a8a8c8', 'fur');
}
function lamp(b, g, x, z) { b(x, 1.2, z, .16, 2.4, .16, '#3a3048', 'metal'); g(x, 2.55, z, .36, .36, .36, '#ffc860'); b(x, 2.8, z, .52, .12, .52, SNOW, 'snow'); }
function hills(b) { for (const [x, z, w, h] of [[-20, -28, 16, 7], [-2, -34, 22, 11], [19, -28, 16, 8]]) { b(x, h / 4, z, w, h / 2, 5, '#5a6a9a', 'stone'); b(x, h * .68, z, w * .6, h * .4, 4, '#6a7aac', 'stone'); b(x, h * .9, z, w * .6, .5, 4.2, SNOW, 'snow'); } }
function flakes(g, n = 90) { for (let i = 0; i < n; i++) g(Math.sin(i * 12.9) * 14, .6 + (i * 37 % 71) / 10, Math.cos(i * 7.7) * 10 - 3, .06, .06, .06, '#ffffff'); }
function village(b, g) {
  inn(b, g, -5.6, -10); fir(b, g, 7, 0, -9, 1.5, true); fir(b, g, 11, 0, -6, 1); fir(b, g, -11, 0, -7, 1.1);
  lamp(b, g, -4.6, -2.5); lamp(b, g, 4.8, -2.5); hills(b); flakes(g);
  for (let i = 0; i < 24; i++) b(Math.sin(i * 7.3) * 13, .05, Math.cos(i * 3.1) * 9 - 2, .9, .1, .9, '#d8e4fa', 'snow');
}
// the top of the mountain, where the Wyrm sleeps
function peak(b, g) {
  hills(b); flakes(g, 70);
  for (const [x, z, h] of [[-8, -9, 5], [-5.6, -10, 3], [8.4, -8.5, 4.4], [6, -11, 6]]) { b(x, h / 2, z, 1.8, h, 1.8, '#a8d8f8', 'snow', 0, x); b(x, h + .4, z, 1, .8, 1, '#c8e8ff', 'snow', 0, x + .7); }
}

/* ---------- camp: the inn yard, with a bell hung for each one brought home ---------- */
const SKIES = [['#0c1030', '#2a3a68'], ['#101440', '#3a4a80'], ['#14184a', '#4a5a98'], ['#1c2458', '#5a78b0'], ['#2a3a78', '#8aa8d8'], ['#6a9ae8', '#ffe0c8']];
const camp = {
  sky: n => SKIES[Math.min(n, SKIES.length - 1)],
  stars: n => n < 5,
  light: n => ({ hemi: ['#c8d8ff', '#5a5a80', 1.9 + n * .1], sun: [n > 4 ? '#ffd8a8' : '#d8e0ff', 1 + n * .08] }),
  ground: '#b8c8e8',
  build(b, g, n) {
    inn(b, g, 0, -11.5);
    fir(b, g, -10, 0, -11, 1.5, n > 0); fir(b, g, 11.5, 0, -12, 1.3, n > 2); fir(b, g, 13.5, 0, -3, 1); fir(b, g, -13.5, 0, 2, .9);
    for (const [x, z] of [[-4.5, -4.5], [4.5, -4.5], [-8.5, 1.5], [8.5, 1.5]]) lamp(b, g, x, z);
    for (let i = 0; i < 9; i++) b(Math.sin(i * 1.3) * .35, .03, -5.4 + i * 1.15, 1.5, .06, .9, i % 2 ? '#9098b0' : '#848ca8', 'stone');
    // the bell frame: four hooks
    for (const x of [-5.1, -1.9]) b(x, 1.3, -3.8, .16, 2.6, .16, WOOD, 'wood'); b(-3.5, 2.62, -3.8, 3.5, .16, .2, WOOD, 'wood'); b(-3.5, 2.76, -3.8, 3.5, .1, .26, SNOW, 'snow');
    for (let i = 0; i < 4; i++) { const x = -4.7 + i * .8; b(x, 2.3, -3.8, .04, .5, .04, RED, 'cloth'); if (i < n) { g(x, 1.92, -3.8, .42, .38, .42, GOLD); g(x, 1.68, -3.8, .52, .08, .52, '#ffb02a'); } }
    // the empty spot the sleigh should be standing in
    for (const s of [-1, 1]) b(6.5, .04, -9 + s * .7, 3.4, .05, .18, '#8a98b8', 'snow');
    if (n > 3) for (let i = 0; i < 18; i++) g(-22 + i * 2.6, 12 + Math.sin(i * .7) * 1.4, -34, 2.4, 1.2, .2, i % 2 ? '#5affb8' : '#8ae8ff');
    flakes(g, 60);
  },
  hello: { holly: 'Stew is waiting. So is everybody. Boots on.', host: 'Cold enough for you? Get by the lamp a minute.' }
};

export default {
  id: 'sleigh',
  title: 'The Sleigh That Never Came',
  hook: 'Midwinter supper is waiting. The sleigh bringing it is missing.',
  card: { colors: ['#101848', '#c8d8f0', '#8ae8ff'], art: [[5, 3, 1, 1, '#ffffff'], [13, 7, 1, 1, '#ffffff'], [30, 4, 1, 1, '#ffffff'], [42, 8, 1, 1, '#ffffff'], [22, 2, 1, 1, '#ffffff'], [37, 2, 1, 1, '#ffffff'], [15, 11, 14, 5, '#c8304a'], [14, 9, 3, 7, '#c8304a'], [13, 17, 19, 1, '#ffd23d'], [31, 15, 1, 2, '#ffd23d'], [19, 8, 4, 3, '#c8a878'], [23, 9, 3, 2, '#a87a4a'], [27, 7, 2, 4, '#3a3444'], [36, 10, 4, 4, '#ffd23d'], [35, 14, 6, 1, '#ffb02a'], [3, 13, 5, 2, '#2a6a4a'], [4, 11, 3, 2, '#2a6a4a'], [5, 9, 1, 2, '#2a6a4a']] },
  count: 'sleigh bells',
  campName: 'The Snowed-In Inn',
  guide: 'holly', sidekick: 'clove',
  cast: {
    holly, clove, bramble, wyrm,
    hollis: { resident: 'railway' }, shiver: { resident: 'charge' }, bertha: { resident: 'mammoth' }, barnacle: { resident: 'lighthouse' }
  },
  props: { bell, onebell, sleigh, harness, tracks, pot, icepot, feather, tree, feast, nothing, coal, snowman },
  sets: {
    village: { sky: ['#141c50', '#6a78b8'], ground: '#c8d8f4', stars: true, light: { hemi: ['#d0d8ff', '#5a5a80', 2], sun: ['#e8e0ff', 1.1] }, build: village },
    peak: { sky: ['#06081c', '#2a4a80'], ground: '#b0c4ec', stars: true, light: { hemi: ['#b8d8ff', '#404870', 2], sun: ['#c8e0ff', 1.2] }, build: peak }
  },
  camp,
  // what the reused places say, in this story's words
  say: {
    'THE TABLE IS FREE!': 'THE POT IS FREE!', 'Muffin drags it home': 'Muffin hauls it out', 'The Frozen Table': 'The Frozen Pot',
    'Every boat can find your table': 'Now you can see the whole snowfield',
    'War over. Grunkle wants a bench at supper.': 'Grunkle LOST. Grunkle gives bell. Grunkle wants soup.',
    'One pot will never fill that belly. So we ask round.': 'He is still hungry. Good thing I packed bread.'
  },

  opening: {
    on: 'village',
    actors: { holly: [-.9, .2], team: [-2.6, -.6], clove: [8.5, .4], wyrm: [13, 8] },
    things: {
      feast: { is: 'feast', at: [1.4, 1.4] }, sleigh: { is: 'sleigh', at: [-14, 6, 7], scale: 1.1 }, bell: { is: 'onebell', at: [6.5, 4.5, 3], hidden: true, scale: .75 },
      harness: { is: 'harness', at: [2.1, -.2], hidden: true }
    },
    shots: [
      { dur: 3.6, card: { small: 'AN ADVENTURE', big: 'THE SLEIGH THAT NEVER CAME', sub: 'The longest night of the year' }, sfx: 'chime', cam: { pos: [-1, 4, -13], look: [-1, 3, 4], pos2: [-.6, 3, -10] }, do: [[0, 'hide', 'clove'], [0, 'hide', 'wyrm']] },
      { who: 'holly', line: 'Table laid. Candles lit. Now: the supper sleigh.', dur: 3.6, cam: { on: ['holly', 'team', 'feast'] }, do: [[0, 'mood', 'holly', 'point'], [1.4, 'mood', 'team', 'cheer']] },
      {
        dur: 4.6, cam: { pos: [0, 2.4, -11], look: [0, 5, 6] },
        do: [[0, 'mood', 'holly', 'idle'], [0, 'mood', 'team', 'look'], [0, 'sfx', 'chime'], [0, 'move', 'sleigh', [1.5, 6.6, 8], 1.9], [1, 'sfx', 'chime'], [2, 'shake', .12, .8], [2, 'sfx', 'boom'], [2, 'burst', [1.5, 7, 8], ['#e8fbff', '#8ac8ff', '#ffffff'], 150], [2.1, 'sky', ['#04061a', '#3a4a7a'], .8], [2.2, 'move', 'sleigh', [16, 12, 9], 1.3], [2.2, 'spin', 'sleigh', 4], [2.3, 'sfx', 'whoosh'], [2.6, 'show', 'bell'], [2.6, 'move', 'bell', [-1.7, .02, -.1], 1.3]]
      },
      { who: 'holly', line: 'One bell. Falling out of an empty sky.', dur: 3.4, cam: { on: ['holly', 'bell', 'team'] }, do: [[0, 'sfx', 'clang'], [0, 'face', 'holly', 'bell'], [0, 'face', 'team', 'bell'], [0, 'mood', 'holly', 'shock'], [0, 'mood', 'team', 'shock'], [0, 'pop', 'team', '!'], [0, 'hide', 'sleigh']] },
      { who: 'clove', line: 'Wait! WAIT for me! I\'m here! Sort of!', dur: 3.4, cam: { on: ['clove', 'team'], yaw: -.25 }, do: [[0, 'show', 'clove'], [0, 'walk', 'clove', [.6, .3], 1.6, 'shiver'], [0, 'sfx', 'hop'], [.4, 'mood', 'holly', 'idle'], [.4, 'mood', 'team', 'idle'], [1.6, 'show', 'harness']] },
      { who: 'clove', line: 'I\'m too small to pull it. So I was running behind.', dur: 3.6, cam: { on: ['clove', 'holly'], min: 4 }, do: [[0, 'face', 'holly', 'clove'], [0, 'mood', 'clove', 'sad']] },
      { who: 'clove', line: 'Something white came down and took ALL of it.', dur: 3.6, do: [[0, 'mood', 'clove', 'shock'], [0, 'sfx', 'sad'], [1.2, 'mood', 'team', 'sad']] },
      { who: 'holly', line: 'Supper is not cancelled. Supper is LATE. Coats!', dur: 3.8, cam: { on: ['holly', 'clove', 'team'], yaw: .2 }, do: [[0, 'mood', 'holly', 'angry'], [.2, 'mood', 'clove', 'cheer'], [1.2, 'mood', 'holly', 'point'], [1.2, 'mood', 'team', 'ready'], [1.2, 'sfx', 'fanfare']] }
    ]
  },

  chapters: [
    {
      id: 'rail', map: 'railway', name: 'The Night Mail', reason: 'The mail train saw the sleigh pass. It has no brakes.', host: 'hollis', boss: false,
      arrive: {
        things: { tracks: { is: 'tracks', at: [0, -1.6], scale: .6 } },
        shots: [
          { dur: 2.8, card: { small: 'THE FIRST STOP', big: 'THE NIGHT MAIL', sub: 'It does not currently stop' }, cam: 'wide', sfx: 'clang' },
          { who: 'host', line: 'Red sleigh? Flew past at midnight. Very jingly.', dur: 3.6, do: [[0, 'mood', 'host', 'think']] },
          { who: 'host', line: 'Or was it me going past? My brakes have frozen!', dur: 3.6, do: [[0, 'mood', 'host', 'shock'], [0, 'shake', .08, 1], [1, 'mood', 'team', 'shock']] },
          { who: 'sidekick', line: 'Stop the train FIRST. Questions after!', dur: 3, do: [[0, 'mood', 'sidekick', 'angry'], [0, 'mood', 'host', 'idle'], [1, 'mood', 'team', 'ready']] }
        ]
      },
      payoff: {
        things: { bell: { is: 'bell', at: [1.9, -.5], hidden: true, scale: .2 } },
        shots: [
          { who: 'host', line: 'Stopped! First time since the autumn timetable.', dur: 3.4, cam: 'wide', do: [[0, 'mood', 'host', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'sfx', 'mend']] },
          { who: 'host', line: 'Your sleigh went over the battlefield. Losing bits.', dur: 3.8, cam: { on: ['host', 'bell'] }, do: [[0, 'show', 'bell'], [0, 'grow', 'bell', 1, .6], [0, 'burst', 'bell', ['#ffd23d', '#ffffff'], 50], [0, 'sfx', 'chime'], [0, 'mood', 'host', 'point'], [0, 'mood', 'team', 'idle']] },
          { who: 'sidekick', line: 'That\'s Bramble\'s bell. He NEVER drops a bell.', dur: 3.4, do: [[0, 'mood', 'sidekick', 'sad'], [0, 'mood', 'host', 'idle'], [0, 'sfx', 'sad']] }
        ]
      },
      after: {
        things: { bell: { is: 'bell', at: [.4, .8] } },
        shots: [
          { who: 'guide', line: 'Listen to it. There is a little tune in there.', dur: 3.6, cam: { on: ['guide', 'bell'] }, sfx: 'chime', do: [[0, 'face', 'guide', 'bell'], [0, 'burst', 'bell', ['#fff6c8'], 30], [1.4, 'pop', 'guide', 'note']] },
          { who: 'sidekick', line: 'Four reindeer, four bells. None of them is mine.', dur: 3.6, do: [[0, 'mood', 'sidekick', 'sad'], [0, 'mood', 'team', 'sad']] },
          { who: 'guide', line: 'None of them is yours YET. Where is that war?', dur: 3.6, do: [[0, 'mood', 'guide', 'point'], [0, 'mood', 'sidekick', 'cheer'], [1, 'mood', 'team', 'ready']] }
        ]
      }
    },
    {
      id: 'ice', map: 'charge', name: 'War on Ice', reason: 'A troll found a sleigh bell. He gambles it.', host: 'shiver', boss: false,
      piece: { title: 'CURL FOR THE BELL', how: 'Bonk your stone on the beat. Then sweep', go: 'Stones to the rings! Bonk, then sweep!' },
      arrive: [
        { dur: 2.8, card: { small: 'THE SECOND BELL', big: 'WAR ON ICE', sub: 'Mostly a very long game of curling' }, cam: 'wide', sfx: 'chime' },
        { who: 'host', line: 'A bell landed in the middle of our war. Plonk.', dur: 3.4, do: [[0, 'mood', 'host', 'think']] },
        { who: 'host', line: 'Grunkle has it. He hands it over if he LOSES.', dur: 3.6, do: [[0, 'mood', 'host', 'point']] },
        { who: 'sidekick', line: 'Has he ever lost?', dur: 2.6, do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'host', 'idle']] },
        { who: 'host', line: 'Never. So today is a very big day for him.', dur: 3.4, do: [[0, 'mood', 'host', 'cheer'], [0, 'mood', 'sidekick', 'idle'], [1, 'mood', 'team', 'ready']] }
      ],
      payoff: {
        things: { bell: { is: 'bell', at: [1.9, -.5], hidden: true, scale: .2 } },
        shots: [
          { who: 'host', line: 'He LOST! Both armies stopped to look!', dur: 3.4, cam: 'wide', do: [[0, 'mood', 'host', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'host', ['#8ad8ff', '#ffffff', '#ffd23d'], 70], [0, 'sfx', 'fanfare']] },
          { who: 'host', line: 'Second bell. He pays up, with only a little crying.', dur: 3.6, cam: { on: ['host', 'bell'] }, do: [[0, 'show', 'bell'], [0, 'grow', 'bell', 1, .6], [0, 'sfx', 'chime'], [0, 'mood', 'team', 'idle']] },
          { who: 'host', line: 'He saw it go into the ice. Held by something HUGE.', dur: 3.8, do: [[0, 'mood', 'host', 'shiver'], [0, 'shake', .08, .8], [1, 'mood', 'team', 'shock']] }
        ]
      },
      after: [
        { who: 'sidekick', line: 'Something huge. With the whole sleigh.', dur: 3.2, do: [[0, 'mood', 'sidekick', 'shiver']] },
        { who: 'guide', line: 'Bramble would not let go of that sleigh. Not ever.', dur: 3.6, do: [[0, 'mood', 'guide', 'think']] },
        { who: 'sidekick', line: 'Then it\'s got Bramble too!', dur: 2.8, do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'team', 'shock']] },
        { who: 'guide', line: 'Then we hurry. The tracks stop at the big ice.', dur: 3.6, do: [[0, 'mood', 'guide', 'point'], [0, 'mood', 'sidekick', 'ready'], [0, 'mood', 'team', 'ready']] }
      ]
    },
    {
      id: 'thaw', map: 'mammoth', name: 'The Great Thaw', reason: 'The tracks end at a wall of ice.', host: 'bertha', boss: 'tn_gloop', beside: ['icepot', 'pot'],
      piece: { title: 'THROUGH THE ICE', how: 'The ring shows where you land. BONK to fly!', go: 'Something red is frozen in there! Muffin will fling you!' },
      arrive: {
        things: { frozen: { is: 'icepot', at: [1.9, -.3], scale: .9 } },
        shots: [
          { dur: 2.8, card: { small: 'THE THIRD BELL', big: 'THE GREAT THAW', sub: 'Something red is stuck in the ice' }, cam: 'wide', sfx: 'chime' },
          { who: 'host', line: 'There is a BIG pot frozen in my ice. With ribbons.', dur: 3.6, do: [[0, 'mood', 'host', 'point'], [0, 'face', 'host', 'frozen']] },
          { who: 'sidekick', line: 'That\'s the SUPPER! The whole stew!', dur: 3, cam: { on: ['sidekick', 'frozen'] }, do: [[0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'team', 'cheer']] },
          { who: 'host', line: 'It is still warm. Three days on. Is that normal?', dur: 3.6, do: [[0, 'mood', 'host', 'think'], [0, 'mood', 'sidekick', 'idle'], [0, 'mood', 'team', 'idle'], [1.4, 'shake', .1, .6], [1.4, 'sfx', 'boom']] }
        ]
      },
      intro: { actors: { guide: [-.3, .2], sidekick: [1, -.2], team: [-1.8, -.5] }, shots: [
        { who: 'guide', line: 'Three days on the boil. Oh no. It has woken UP.', dur: 3.6, sfx: 'boom', do: [[0, 'mood', 'guide', 'shock'], [0, 'shake', .12, .9]] },
        { who: 'sidekick', line: 'Supper is standing up and it\'s ANGRY!', dur: 3, do: [[0, 'mood', 'sidekick', 'shiver'], [1, 'mood', 'team', 'ready'], [1, 'mood', 'guide', 'point']] }
      ] },
      payoff: {
        on: 'peak',
        actors: { guide: [-.6, .2], sidekick: [1, -.6], bertha: [3.3, .6], team: [-2.4, -.6] },
        things: { pot: { is: 'pot', at: [1.9, .6] }, bell: { is: 'bell', at: [.3, -.5], hidden: true, scale: .2 }, feather: { is: 'feather', at: [1.5, -1.8], hidden: true, scale: 1.3 } },
        shots: [
          { who: 'bertha', line: 'Well. That was the liveliest soup I have met.', dur: 3.4, cam: { on: ['bertha', 'team', 'pot'] }, do: [[0, 'mood', 'bertha', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'pot', ['#ffa83a', '#ffd27a', '#ffffff'], 70], [0, 'sfx', 'mend']] },
          { who: 'guide', line: 'Back in its pot, and there is bell number three.', dur: 3.4, cam: { on: ['guide', 'bell', 'pot'] }, do: [[0, 'show', 'bell'], [0, 'grow', 'bell', 1, .6], [0, 'sfx', 'chime'], [0, 'mood', 'team', 'idle'], [0, 'mood', 'bertha', 'idle']] },
          { who: 'sidekick', line: 'There\'s a feather in it. Big. Colder than cold.', dur: 3.6, cam: { on: ['sidekick', 'feather'], pitch: .4 }, do: [[0, 'show', 'feather'], [0, 'mood', 'sidekick', 'shiver'], [0, 'sfx', 'sad']] }
        ]
      },
      after: {
        things: { pot: { is: 'pot', at: [1, 1], scale: .9 }, feather: { is: 'feather', at: [-.6, -.4], scale: 1.4 } },
        actors: { guide: [-1.6, .2], sidekick: [2.4, -.3], team: [-3, -.5] },
        shots: [
          { who: 'guide', line: 'Only one thing sheds frost like that. The Wyrm.', dur: 3.6, cam: { on: ['guide', 'feather'] }, sfx: 'boom', do: [[0, 'face', 'guide', 'feather'], [0, 'mood', 'guide', 'think']] },
          { who: 'sidekick', line: 'The WINTER Wyrm? The actual winter?', dur: 3.2, do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'team', 'shock']] },
          { who: 'guide', line: 'We need to know where she sleeps. Light the tower.', dur: 3.8, do: [[0, 'mood', 'guide', 'point'], [0, 'mood', 'sidekick', 'idle'], [1, 'mood', 'team', 'ready']] }
        ]
      }
    },
    {
      id: 'light', map: 'lighthouse', name: 'The Tipping Light', reason: 'From the top you can see the whole snowfield.', host: 'barnacle', boss: false, beside: ['nothing', 'coal'],
      arrive: [
        { dur: 2.8, card: { small: 'THE LAST BELL', big: 'THE TIPPING LIGHT', sub: 'Higher than the snow' }, cam: 'wide', sfx: 'chime' },
        { who: 'host', line: 'Lamp is out, tower is tipping. Standard winter.', dur: 3.4, do: [[0, 'mood', 'host', 'sad']] },
        { who: 'host', line: 'Get her lit and she shines clear to the mountain.', dur: 3.6, do: [[0, 'mood', 'host', 'point']] },
        { who: 'sidekick', line: 'And if Bramble\'s out there, he\'ll see it too!', dur: 3.2, do: [[0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'host', 'idle'], [1, 'mood', 'team', 'ready']] }
      ],
      payoff: {
        things: { bell: { is: 'bell', at: [2.7, -.2], hidden: true, scale: .2 } },
        shots: [
          { who: 'host', line: 'Look! On the peak. A red dot by a big white heap.', dur: 3.8, cam: 'wide', do: [[0, 'mood', 'host', 'point'], [0, 'sfx', 'fanfare'], [1, 'mood', 'team', 'look']] },
          { who: 'sidekick', line: 'BRAMBLE! I\'d know that hat anywhere!', dur: 3, do: [[0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'sidekick', ['#ff8a8a', '#ffffff'], 50]] },
          { who: 'host', line: 'And the last bell was up here in a gull\'s nest.', dur: 3.6, cam: { on: ['host', 'bell'] }, do: [[0, 'show', 'bell'], [0, 'grow', 'bell', 1, .6], [0, 'sfx', 'chime'], [0, 'mood', 'host', 'nod'], [0, 'mood', 'team', 'idle'], [0, 'mood', 'sidekick', 'idle']] }
        ]
      },
      after: {
        things: { tree: { is: 'tree', at: [1.6, 1.6], scale: .7 } },
        actors: { guide: [-.4, 0], sidekick: [2.8, -.4], team: [-2.6, -.6] },
        shots: [
          { who: 'guide', line: 'Now I see it. When those bells ring, days grow.', dur: 3.8, do: [[0, 'mood', 'guide', 'think']] },
          { who: 'guide', line: 'Longer days mean winter has to pack up and go.', dur: 3.6, do: [[0, 'mood', 'guide', 'sad']] },
          { who: 'sidekick', line: 'So she\'s sitting on the bells to STAY.', dur: 3.2, do: [[0, 'mood', 'sidekick', 'angry']] },
          { who: 'guide', line: 'Then she and I are going to have words. Scarves!', dur: 3.6, do: [[0, 'mood', 'guide', 'point'], [0, 'mood', 'sidekick', 'ready'], [.6, 'mood', 'team', 'ready'], [.6, 'sfx', 'fanfare']] }
        ]
      }
    }
  ],

  finale: {
    boss: 'wyrm', way: 'sled', name: 'The Wyrm\'s Nest', line: 'The Frost Wyrm is sitting on the sleigh.', cheer: 'RING THE BELLS!',
    // the fight speaks as this story's Wyrm
    say: { 'Skaldrith the Frost Wyrm': 'The Winter Wyrm', 'Skaldrith': 'The Winter Wyrm', 'Spring... I had forgotten... spring...': 'Cold... nobody ever saves me any...', 'The long winter breaks': 'The sleigh is free' },
    intro: {
      actors: { wyrm: [.6, 2.6], bramble: [2.6, 0], sidekick: [-.6, -1], team: [-2.4, -1.4] },
      things: { sleigh: { is: 'sleigh', at: [3.2, 1.8], scale: .9 } },
      shots: [
        { who: 'bramble', line: 'I told her supper is at eight. She SAT on me.', dur: 3.6, cam: { on: ['bramble', 'sleigh'] }, do: [[0, 'mood', 'bramble', 'angry']] },
        { who: 'wyrm', line: 'If the bells ring, I melt into a memory.', dur: 3.6, cam: { on: ['wyrm'], pitch: .08 }, sfx: 'boom', do: [[0, 'mood', 'bramble', 'idle'], [0, 'mood', 'wyrm', 'sad'], [0, 'shake', .1, .8]] },
        { who: 'sidekick', line: 'We want our supper. And you are ON it!', dur: 3, do: [[0, 'mood', 'sidekick', 'angry'], [.6, 'mood', 'team', 'ready']] },
        { who: 'wyrm', line: 'Then take it from the cold. If you CAN.', dur: 3.4, do: [[0, 'mood', 'wyrm', 'angry'], [0, 'burst', 'wyrm', ['#e8fbff', '#8ac8ff'], 120], [0, 'shake', .16, 1]] }
      ]
    }
  },

  ending: {
    on: 'village',
    actors: { holly: [-1.4, .2], team: [-3.1, -.6], clove: [.6, -.5], bramble: [-.2, 1], wyrm: [4.4, 2.4] },
    things: {
      sleigh: { is: 'sleigh', at: [-15, 7, 6] }, feast: { is: 'feast', at: [1.8, 1.8], hidden: true }, snowman: { is: 'snowman', at: [3, -.6], hidden: true, scale: .1 },
      bells: { is: 'bell', at: [1.6, -.8], hidden: true, scale: .2 }
    },
    shots: [
      { dur: 3.4, cam: { pos: [-1, 3.4, -12], look: [1, 2.6, 5] }, card: { small: 'JUST BEFORE DAWN', big: 'THE BELLS', sub: 'Three days late, and very welcome' }, sfx: 'chime', do: [[0, 'hide', 'bramble'], [0, 'mood', 'wyrm', 'sad'], [.4, 'move', 'sleigh', [-4.4, 0, 2.6], 2.6], [1, 'sfx', 'chime'], [2, 'sfx', 'chime']] },
      { who: 'bramble', line: 'Special delivery! Sorry. Got sat on.', dur: 3.2, cam: { on: ['bramble', 'sleigh', 'holly'] }, do: [[0, 'show', 'bramble'], [0, 'mood', 'bramble', 'wave'], [0, 'show', 'feast'], [.2, 'mood', 'holly', 'cheer'], [.2, 'mood', 'team', 'cheer'], [.2, 'sfx', 'fanfare']] },
      { who: 'wyrm', line: 'There. Ring them. Then nobody wants me.', dur: 3.6, cam: { on: ['wyrm'], pitch: .1 }, do: [[0, 'mood', 'holly', 'idle'], [0, 'mood', 'team', 'idle'], [0, 'mood', 'bramble', 'idle'], [0, 'sfx', 'sad']] },
      { who: 'guide', line: 'Nobody? Who do you think makes the snowmen?', dur: 3.6, cam: { on: ['guide', 'wyrm', 'snowman'] }, do: [[0, 'face', 'guide', 'wyrm'], [0, 'face', 'wyrm', 'guide'], [0, 'show', 'snowman'], [0, 'grow', 'snowman', 1, .8], [0, 'sfx', 'pop'], [0, 'mood', 'guide', 'point']] },
      { who: 'sidekick', line: 'Go when it gets light. Come back when it\'s dark.', dur: 3.8, cam: { on: ['sidekick', 'wyrm'] }, do: [[0, 'face', 'sidekick', 'wyrm'], [0, 'mood', 'sidekick', 'talk'], [0, 'mood', 'guide', 'idle']] },
      { who: 'wyrm', line: '...Same time next year? You would SAVE it for me?', dur: 3.8, do: [[0, 'mood', 'wyrm', 'look'], [0, 'pop', 'wyrm', '?'], [2.2, 'pop', 'wyrm', 'heart'], [2.2, 'mood', 'wyrm', 'cheer'], [2.2, 'burst', 'wyrm', ['#e8fbff', '#8ae8ff'], 90]] },
      { who: 'sidekick', line: 'Look! All four bells. And I\'m wearing one.', dur: 3.6, cam: { on: ['sidekick', 'bells', 'team'] }, do: [[0, 'show', 'bells'], [0, 'grow', 'bells', 1, .7], [0, 'mood', 'sidekick', 'dance'], [0, 'sfx', 'chime'], [.6, 'sfx', 'chime'], [1.2, 'sfx', 'mend']] },
      {
        dur: 5.4, card: { small: 'THE END', big: 'HAPPY MIDWINTER', sub: 'Tomorrow is a tiny bit longer' }, cam: { pos: [0, 3.6, -13], look: [0, 3.6, 5], pos2: [0, 4, -14.5] },
        do: [[0, 'sky', ['#5a8ae8', '#ffd0b0'], 3.6], [0, 'light', 2.4, 3.6], [0, 'sfx', 'fanfare'], [0, 'mood', 'team', 'dance'], [0, 'mood', 'guide', 'dance'], [0, 'mood', 'bramble', 'wave'], [0, 'mood', 'wyrm', 'wave'], [1, 'move', 'wyrm', [13, 8, 10], 4], [1.4, 'burst', [-3, 5, 3], ['#ffd23d', '#ff5a6a'], 90], [2.4, 'burst', [3, 6, 3], ['#8aff7a', '#5ad8ff'], 90]]
      }
    ]
  }
};
