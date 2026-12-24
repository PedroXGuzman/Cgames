// THE SHADOW HEIST: everybody's shadow has been stolen; case the Mint, lift the key, borrow a scent and break in.
// The format is at the top of tales.js. Pure data and block builders.

/* ---------- things ---------- */
const DARK = '#0c0818', EDGE = '#5a3a9a', PALE = '#f4ecd8', GOLD = '#ffd23d', WOOD = '#6a4228', IRON = '#3a3048';
// a goblin's shadow, stood up: what Vell pulls off the ground
const shade = (b, g) => {
  for (const s of [-1, 1]) { b(s * .16, .2, 0, .18, .4, .1, DARK); b(s * .4, .72, 0, .14, .46, .1, DARK, 'plain', 0, 0, s * .5); b(s * .42, 1.28, 0, .3, .16, .08, DARK, 'plain', 0, 0, s * .4); }
  b(0, .72, 0, .52, .66, .1, DARK); b(0, 1.28, 0, .58, .46, .1, DARK);
  g(0, 1.05, -.06, .66, .06, .04, EDGE); g(0, 1.53, -.06, .5, .05, .04, EDGE);
  for (const s of [-1, 1]) g(s * .13, 1.3, .06, .13, .11, .02, '#e8dcff');
};
// the same shadow lying where it belongs, stretched toward the viewer
const flat = (b, g) => {
  b(0, .02, .32, .3, .03, .62, DARK); b(0, .025, .95, .66, .03, .74, DARK); b(0, .03, 1.56, .72, .03, .5, DARK);
  for (const s of [-1, 1]) { b(s * .47, .022, 1.0, .46, .03, .16, DARK, 'plain', 0, s * .5); b(s * .46, .032, 1.62, .34, .03, .2, DARK, 'plain', 0, -s * .5); }
  g(0, .012, 1.92, .66, .02, .08, EDGE);
};
const glass = (b, g) => {
  b(0, .08, 0, 1.1, .16, 1.1, WOOD, 'wood'); b(0, 1.34, 0, 1.0, .14, 1.0, '#c8ccd8', 'metal'); b(0, 1.52, 0, .46, .22, .46, '#8a5a3a', 'wood');
  for (const x of [-.45, .45]) for (const z of [-.45, .45]) b(x, .72, z, .07, 1.14, .07, '#bfe8ff', 'metal');
  b(0, .5, .52, .4, .26, .02, PALE, 'cloth');
};
const darkjar = (b, g) => { glass(b, g); b(0, .7, 0, .58, .72, .5, DARK); b(0, 1.12, 0, .34, .2, .3, DARK); for (const s of [-1, 1]) g(s * .12, .86, .27, .12, .1, .02, '#e8dcff'); g(0, .2, 0, .8, .05, .8, EDGE); };
const emptyjar = (b, g) => { glass(b, g); g(0, .2, 0, .7, .04, .7, '#8ad8ff'); };
const barrel = (b, g) => { b(0, .5, 0, .9, 1, .9, '#7a5030', 'wood'); for (const y of [.18, .5, .82]) b(0, y, 0, .96, .08, .96, IRON, 'metal'); b(0, 1.02, 0, .7, .06, .7, '#3a2418', 'wood'); };
// a moth with a net of bulging jars: the thief's courier
const mothfly = (b, g) => {
  b(0, 0, 0, .5, .5, .9, '#7a62a8', 'fur'); b(0, .2, .5, .42, .36, .34, '#a48cd0', 'fur');
  for (const s of [-1, 1]) { g(s * .12, .26, .69, .12, .12, .02, '#ffcc55'); b(s * .16, .56, .5, .05, .34, .05, PALE, 'plain', 0, 0, -s * .4); b(s * .95, .18, -.05, 1.3, .08, 1.0, '#201848', 'fur', 0, 0, s * .3); b(s * 1.05, .26, -.05, .4, .05, .4, '#c8a0ff', 'plain', 0, 0, s * .3); }
  b(0, -.55, 0, .04, .7, .04, '#c8a870', 'cloth'); b(0, -1.05, 0, .66, .5, .66, '#3a2a5c', 'cloth'); g(0, -.8, 0, .74, .06, .74, EDGE);
};
const planboard = (b, g) => {
  for (const s of [-1, 1]) b(s * .72, .55, -.05, .1, 1.1, .1, WOOD, 'wood', 0, 0, -s * .1);
  b(0, 1.45, 0, 1.9, 1.25, .08, '#2a5ad0', 'cloth'); b(0, 2.1, 0, 2.0, .1, .14, WOOD, 'wood');
  for (const [x, y, w, h] of [[-.4, 1.75, .8, .04], [-.4, 1.2, .8, .04], [-.8, 1.48, .04, .58], [0, 1.48, .04, .58], [.45, 1.6, .04, .6], [.2, 1.3, .5, .04]]) g(x, y, .05, w, h, .01, '#d8ecff');
  g(.55, 1.2, .06, .3, .07, .01, '#ff4a5a', 'plain', 0, 0, .785); g(.55, 1.2, .06, .3, .07, .01, '#ff4a5a', 'plain', 0, 0, -.785);
  g(.55, 1.8, .06, .34, .34, .01, '#c87aff', 'plain', 0, 0, .785);
};
const bigkey = (b, g) => {
  g(0, .62, 0, .5, .14, .12, GOLD); g(0, .22, 0, .5, .14, .12, GOLD); for (const s of [-1, 1]) g(s * .22, .42, 0, .14, .4, .12, GOLD);
  g(0, -.2, 0, .14, .76, .12, GOLD); g(.18, -.36, 0, .24, .1, .12, GOLD); g(.16, -.54, 0, .2, .1, .12, GOLD);
};
const keyhook = (b, g) => { b(0, .7, 0, .14, 1.4, .14, WOOD, 'wood'); b(0, 1.5, 0, .8, .8, .12, '#8a5a34', 'wood'); b(0, 1.68, .09, .1, .1, .1, '#c8ccd8', 'metal'); b(0, 1.34, .08, .5, .2, .02, PALE, 'cloth'); };
const mask = (b, g) => {
  b(0, .5, 0, .12, 1, .12, WOOD, 'wood'); b(0, 1.2, 0, 1, .42, .12, '#d8404a', 'cloth'); for (const s of [-1, 1]) { b(s * .24, 1.2, .07, .26, .16, .02, DARK); b(s * .56, 1.46, 0, .12, .4, .08, GOLD, 'metal', 0, 0, -s * .6); }
  g(0, 1.46, .06, .14, .14, .02, GOLD, 'plain', 0, 0, .785);
};
const scent = (b, g) => {
  b(0, .36, 0, .7, .72, .5, '#c87aff', 'metal'); g(0, .34, .26, .42, .34, .02, '#ffc0f0'); b(0, .82, 0, .22, .2, .22, GOLD, 'metal'); b(0, 1.02, 0, .34, .22, .34, '#5a3a8a', 'cloth');
  for (const [x, y] of [[.4, 1.1], [.56, 1.36], [.34, 1.5]]) g(x, y, 0, .09, .09, .09, '#ffc0f0');
};
// a framed drawing: a moth, and a small shadow with big eyes holding its hand
const portrait = (b, g) => {
  b(0, .45, -.08, .1, .9, .1, WOOD, 'wood'); b(0, 1.3, 0, 1.7, 1.3, .1, GOLD, 'metal'); b(0, 1.3, .06, 1.46, 1.06, .02, PALE, 'cloth');
  b(-.3, 1.2, .08, .34, .5, .02, '#7a62a8', 'fur'); b(-.3, 1.58, .08, .3, .26, .02, '#a48cd0', 'fur'); for (const s of [-1, 1]) b(-.3 + s * .28, 1.34, .075, .26, .42, .02, '#2a2060', 'fur', 0, 0, s * .4);
  b(.34, 1.06, .08, .36, .32, .02, DARK); b(.34, 1.3, .08, .3, .24, .02, DARK); for (const s of [-1, 1]) g(.34 + s * .07, 1.32, .1, .08, .1, .01, '#ffffff');
  b(.02, 1.14, .085, .34, .05, .02, DARK, 'plain', 0, 0, -.15); g(0, 1.74, .09, .16, .16, .02, '#ff6a9a', 'plain', 0, 0, .785);
};
const parcel = (b, g) => {
  b(0, .5, 0, 1.3, 1, 1, '#c8986a', 'cloth'); b(0, .5, .02, .16, 1.04, 1.02, '#d8404a', 'cloth'); b(0, 1.02, 0, 1.34, .05, .18, '#d8404a', 'cloth');
  for (const s of [-1, 1]) { b(s * .16, 1.14, 0, .3, .16, .12, '#d8404a', 'cloth', 0, 0, s * .5); b(s * .42, .7, .51, .14, .14, .02, DARK); }
  b(-.34, .26, .51, .4, .24, .02, PALE, 'cloth');
};
const note = (b, g) => { b(0, .55, 0, .1, 1.1, .1, IRON, 'metal'); b(0, 1.35, 0, 1.2, .9, .08, PALE, 'cloth'); for (let i = 0; i < 4; i++) b(-.08, 1.62 - i * .17, .06, .86 - (i % 2) * .24, .06, .01, '#4a3a6a'); g(.36, 1.02, .07, .24, .24, .02, '#c87aff', 'plain', 0, 0, .785); };

/* ---------- places ---------- */
function house(b, g, x, z, c, lit, h = 2.6) {
  b(x, h / 2, z, 3, h, 2, c, 'brick'); for (let i = 0; i < 3; i++) b(x, h + .2 + i * .34, z, 3.4 - i, .34, 2.3, '#3a2a5c', 'roof');
  for (const s of [-1, 1]) (lit ? g : b)(x + s * .7, h * .6, z + 1.03, .46, .5, .05, lit ? '#ffc860' : '#1c1834');
  b(x, .62, z + 1.03, .56, 1.24, .06, '#3a2418', 'wood');
}
function lamp(b, g, x, z) { b(x, 1.3, z, .16, 2.6, .16, IRON, 'metal'); g(x, 2.75, z, .4, .42, .4, '#ffd27a'); b(x, 3.02, z, .56, .1, .56, IRON, 'metal'); g(x, .03, z, 1.5, .02, 1.5, '#8a7048'); }
function moonAt(b, g, x, y, z) { g(x, y, z, 3.4, 3.4, .3, '#e8e8ff', 'plain', 0, 0, .785); g(x, y, z, 3.4, 3.4, .3, '#e8e8ff'); b(x + .8, y + .5, z + .2, .8, .8, .1, '#b8b8d8', 'stone'); }
function square(b, g) {
  house(b, g, -7, -8, '#6a4a6a', true); house(b, g, 7, -8.5, '#4a5a7a', true, 3.4); house(b, g, -1.5, -12, '#7a5a5a', false, 3); house(b, g, 3.6, -12.5, '#5a4a7a', true, 2.2);
  lamp(b, g, -3.6, -2.2); lamp(b, g, 3.6, -2.2);
  for (let i = 0; i < 80; i++) b(Math.sin(i * 7.3) * 9, .012 + (i % 3) * .004, Math.cos(i * 3.1) * 7 - 1, .8, .03, .6, i % 2 ? '#8c84a6' : '#564e70', 'stone');
  moonAt(b, g, -8, 11, -24);
}
// Vell's study: shelves of jars, one lamp, one very quiet moth
function study(b, g) {
  b(0, 3.5, -5.5, 16, 7, .5, '#2a1e40', 'brick');
  for (let row = 0; row < 3; row++) {
    b(0, 1.2 + row * 1.5, -5, 13, .16, .7, WOOD, 'wood');
    for (let i = 0; i < 11; i++) { const x = -5.5 + i * 1.1, y = 1.56 + row * 1.5; b(x, y, -5, .46, .56, .4, DARK); b(x, y + .36, -5, .54, .1, .48, '#c8ccd8', 'metal'); if ((i + row) % 3) for (const s of [-1, 1]) g(x + s * .09, y + .06, -4.78, .08, .07, .02, '#e8dcff'); }
  }
  lamp(b, g, -4, -2); b(3.6, .5, -2.4, 2, 1, 1, '#5e3028', 'wood'); b(3.2, 1.08, -2.4, .5, .12, .4, PALE, 'cloth'); b(4.1, 1.16, -2.4, .24, .28, .24, '#c87aff', 'metal');
  b(0, .02, -.5, 5.4, .03, 4, '#5a2a5a', 'cloth');
}

/* ---------- who ---------- */
const sable = {
  name: 'Sable', vo: [300, 9, 'triangle'], ink: '#b8ff5a', size: .98, tall: .2,
  rig: {
    legs: [[0, -.2, 0, .17, .36, .19, '#4c4468', 'fur'], [0, -.37, .06, .21, .08, .28, '#e8e0f0', 'fur']],
    body: [[0, 0, 0, .56, .56, .42, '#4c4468', 'fur'], [0, -.04, .22, .28, .34, .03, '#726a8c', 'fur'], [0, .3, 0, .62, .15, .52, '#d8404a', 'cloth'], [.2, .08, .26, .13, .36, .05, '#d8404a', 'cloth', 0, 0, .22], [0, -.22, 0, .6, .09, .46, '#c8a040', 'metal'], [0, -.14, -.34, .13, .13, .34, '#4c4468', 'fur', .5], [0, .16, -.52, .12, .5, .12, '#4c4468', 'fur'], [0, .46, -.52, .14, .14, .14, '#e8e0f0', 'fur']],
    head: [[0, .02, 0, .6, .48, .5, '#4c4468', 'fur'], [-.2, .34, 0, .18, .22, .12, '#4c4468', 'fur', 0, 0, .25], [.2, .34, 0, .18, .22, .12, '#4c4468', 'fur', 0, 0, -.25], [-.19, .33, .06, .08, .12, .02, '#d87a9a', 'cloth', 0, 0, .25], [.19, .33, .06, .08, .12, .02, '#d87a9a', 'cloth', 0, 0, -.25], [0, -.13, .26, .28, .15, .07, '#8c84a6', 'fur'], [0, -.07, .31, .09, .06, .03, '#e87a9a'], [-.27, -.11, .28, .24, .016, .02, '#e8e0f0'], [.27, -.11, .28, .24, .016, .02, '#e8e0f0']],
    eyes: [[-.13, .04, -.005, .15, .11, .03, '#b8ff5a'], [.13, .04, -.005, .15, .11, .03, '#b8ff5a'], [-.13, .04, .015, .04, .1, .02, '#101008'], [.13, .04, .015, .04, .1, .02, '#101008']],
    armL: [[0, -.18, 0, .16, .42, .17, '#4c4468', 'fur'], [0, -.42, .02, .18, .13, .2, '#e8e0f0', 'fur']],
    armR: [[0, -.18, 0, .16, .42, .17, '#4c4468', 'fur'], [0, -.42, .02, .18, .13, .2, '#e8e0f0', 'fur']]
  }
};
const blot = {
  name: 'Blot', vo: [820, 14, 'sine'], ink: '#d0b0ff', size: .84, tall: 0,
  rig: {
    body: [[0, -.2, 0, .66, .4, .56, '#342466', 'fur'], [0, .06, 0, .5, .22, .46, '#342466', 'fur'], [-.28, -.42, .08, .15, .16, .15, '#3e2c74'], [.26, -.46, -.08, .18, .12, .2, '#3e2c74'], [0, -.5, .06, .12, .1, .12, '#3e2c74'], [0, .15, .25, .32, .1, .05, '#d8404a', 'cloth'], [.1, .03, .27, .1, .16, .03, '#d8404a', 'cloth', 0, 0, .3]],
    head: [[0, -.04, 0, .58, .48, .48, '#342466', 'fur'], [-.04, .28, 0, .2, .22, .18, '#3e2c74', 'plain', 0, 0, .35], [.08, .44, 0, .1, .14, .1, '#503a8c', 'plain', 0, 0, -.45]],
    eyes: [[-.13, .02, -.005, .18, .21, .03, '#ffffff'], [.13, .02, -.005, .18, .21, .03, '#ffffff'], [-.11, .0, .015, .07, .1, .02, '#140e26'], [.11, .0, .015, .07, .1, .02, '#140e26']],
    armL: [[-.02, -.14, 0, .13, .3, .15, '#3e2c74', 'fur']], armR: [[.02, -.14, 0, .13, .3, .15, '#3e2c74', 'fur']]
  }
};
// the magistrate as he looks before court: a moth in a wig, his wings for arms
const wing = s => [[s * .42, -.02, -.22, .76, .84, .08, '#2a2060', 'fur', 0, 0, s * .3], [s * .52, .12, -.17, .26, .26, .03, '#c8a0ff', 'plain', 0, 0, .785], [s * .5, .12, -.15, .1, .1, .02, '#ffcc55'], [s * .34, -.46, -.22, .5, .34, .07, '#4a3884', 'fur', 0, 0, s * .5]];
const vell = {
  name: 'Magistrate Vell', vo: [150, 8, 'square'], ink: '#c8a0ff', size: 1.4, tall: .6,
  rig: {
    legs: [[0, -.2, 0, .12, .36, .12, '#3a2a5c'], [0, -.36, .06, .2, .07, .26, '#3a2a5c']],
    body: [[0, -.02, 0, .76, .72, .56, '#a02c50', 'cloth'], [0, .36, .04, .94, .22, .68, '#f0e0b8', 'fur'], [0, .14, .34, .36, .06, .03, '#ffc83d', 'metal'], [0, .02, .31, .16, .16, .03, '#ffc83d', 'metal'], [0, -.18, -.36, .5, .4, .4, '#7a62a8', 'fur']],
    head: [[0, .1, 0, .68, .56, .54, '#a48cd0', 'fur'], [0, .44, -.04, .8, .18, .64, '#eee8f6', 'cloth'], [-.4, .12, -.04, .18, .5, .4, '#eee8f6', 'cloth'], [.4, .12, -.04, .18, .5, .4, '#eee8f6', 'cloth'], [-.22, .72, 0, .06, .46, .06, '#c4bcd8', 'plain', 0, 0, .4], [.22, .72, 0, .06, .46, .06, '#c4bcd8', 'plain', 0, 0, -.4], [-.34, .96, 0, .14, .14, .14, '#f0e0b8', 'fur'], [.34, .96, 0, .14, .14, .14, '#f0e0b8', 'fur'], [.17, -.04, .29, .2, .03, .02, '#ffc83d', 'metal']],
    eyes: [[-.17, .08, .012, .2, .2, .03, '#ffcc55'], [.17, .08, .012, .2, .2, .03, '#ffcc55'], [-.16, .07, .032, .08, .1, .02, '#201008'], [.16, .07, .032, .08, .1, .02, '#201008']],
    armL: wing(-1), armR: wing(1)
  }
};

/* ---------- camp: a loft on the rooftops, filling up with the things the plan needs ---------- */
const SKIES = [['#070718', '#342466'], ['#0c0a26', '#34225c'], ['#121034', '#46286a'], ['#181440', '#5a2e72'], ['#221a50', '#7a3a74'], ['#5a8ae0', '#ffcfa0']];
const camp = {
  sky: n => SKIES[Math.min(n, SKIES.length - 1)],
  stars: n => n < 5,
  light: n => ({ hemi: ['#d0c8ff', '#4a3a58', 2.6], sun: [n > 4 ? '#ffd8a0' : '#c8d0ff', n > 4 ? 1.6 : 1.4] }),
  ground: '#4c4462',
  build(b, g, n) {
    for (let i = 0; i < 90; i++) b(-9 + (i % 10) * 2, .012, -8 + Math.floor(i / 10) * 1.7, 1.9, .02, .14, i % 3 ? '#3a3450' : '#5a5072', 'wood');
    house(b, g, -12, -13, '#5a4a6a', true, 2.4); house(b, g, -5, -15, '#4a4a70', n > 1, 3.6); house(b, g, 2, -14, '#6a4a5a', true, 2); house(b, g, 9, -15, '#4a5070', n > 3, 4.2); house(b, g, 15, -13, '#5a4a6a', true, 2.6);
    for (const [x, z] of [[-4.6, -4.8], [4.6, -4.8], [-8.5, 1.5], [8.5, 1.5]]) lamp(b, g, x, z);
    for (let i = 0; i < 17; i++) { const x = -8 + i; g(x, 3.5 - Math.sin(i / 16 * Math.PI) * .6, -9.2, .18, .22, .18, ['#ffd27a', '#c87aff', '#8ad8ff'][i % 3]); }
    for (const [x, z, s] of [[5.8, -7.5, 1.2], [6.9, -7, .8], [-6.3, -7.6, 1]]) b(x, s / 2, z, s, s, s, '#7a5030', 'wood');
    moonAt(b, g, n > 4 ? -30 : -9, 12, -26);
    if (n > 4) g(10, 8, -24, 4, 4, .4, '#ffe680', 'plain', 0, 0, .785);
    // the planning table: each step leaves what it fetched
    b(-3.4, .72, -3.4, 2.2, .14, 1.3, '#8a5a34', 'wood'); for (const x of [-4.3, -2.5]) for (const z of [-3.9, -2.9]) b(x, .34, z, .12, .68, .12, WOOD, 'wood');
    if (n > 0) { b(-3.6, .81, -3.4, 1.2, .03, .9, '#2a5ad0', 'cloth'); g(-3.8, .83, -3.4, .5, .01, .05, '#d8ecff'); g(-3.3, .83, -3.2, .05, .01, .4, '#d8ecff'); g(-3.2, .84, -3.6, .18, .01, .18, '#c87aff'); }
    if (n > 1) { g(-2.7, .85, -3.1, .46, .08, .12, GOLD); g(-2.5, .85, -3.1, .16, .08, .28, GOLD); }
    if (n > 2) { b(-4.2, 1.02, -3.7, .3, .42, .26, '#c87aff', 'metal'); b(-4.2, 1.3, -3.7, .16, .14, .16, GOLD, 'metal'); }
    if (n > 3) { b(-2.6, 1.1, -3.7, .7, .6, .6, '#c8986a', 'cloth'); b(-2.6, 1.1, -3.39, .1, .6, .02, '#d8404a', 'cloth'); }
  },
  hello: { sable: 'Soft paws. Sharp ears. Your ride is that way.', wick: 'I drew you a second map. It is mostly pigeons.', inkwell: 'Your books are overdue. I shall overlook it.', nix: 'Darling, that mask was MADE for you.', smudge: 'Three hundred years on one coat. Now I stroll.' }
};

export default {
  id: 'shadow',
  title: 'The Shadow Heist',
  hook: 'Your shadow is gone. Plan the break-in and steal it back.',
  card: { colors: ['#160e34', '#3a3258', '#b88aff'], art: [[38, 2, 5, 5, '#e8e8ff'], [2, 13, 9, 6, '#4a3a6a'], [3, 11, 7, 2, '#2a2050'], [4, 15, 2, 2, '#ffc860'], [38, 14, 9, 5, '#4a3a6a'], [42, 16, 2, 2, '#ffc860'], [21, 7, 9, 2, '#c8ccd8'], [22, 9, 7, 10, '#6a8ab8'], [23, 11, 5, 7, '#0c0818'], [24, 13, 1, 1, '#ffffff'], [26, 13, 1, 1, '#ffffff'], [13, 12, 6, 7, '#0c0818'], [13, 10, 2, 2, '#0c0818'], [17, 10, 2, 2, '#0c0818'], [14, 13, 1, 1, '#b8ff5a'], [17, 13, 1, 1, '#b8ff5a'], [13, 15, 6, 1, '#d8404a'], [31, 3, 3, 2, '#7a62a8'], [28, 2, 3, 3, '#2a2060'], [34, 2, 3, 3, '#2a2060']] },
  count: 'heist steps',
  campName: 'The Rooftop Hideout',
  guide: 'sable', sidekick: 'blot',
  cast: {
    sable, blot, vell,
    wick: { resident: 'shadow_roofs' }, inkwell: { resident: 'library' }, nix: { resident: 'shadow_gala' }, smudge: { resident: 'shadow_mint' }
  },
  props: { shade, flat, darkjar, emptyjar, barrel, mothfly, planboard, bigkey, keyhook, mask, scent, portrait, parcel, note },
  sets: {
    square: { sky: ['#120e34', '#46307a'], ground: '#3a3450', stars: true, light: { hemi: ['#d8d0ff', '#4a3a58', 2.6], sun: ['#d8dcff', 1.5] }, build: square },
    study: { sky: ['#0a0616', '#201238'], ground: '#2a2038', light: { hemi: ['#b8a0e8', '#2a1a30', 1.9], sun: ['#ffd8a0', 1.1] }, build: study }
  },
  camp,
  say: {
    'What is filed cannot be eaten.': 'Filed things never run away.',
    'I will attend. I will sit in the dark bit.': 'Very well. Take them. ...Will the little one stay?'
  },

  opening: {
    on: 'square',
    actors: { wick: [1.1, 0], team: [-1.1, 0], sable: [6, -.4], blot: [2.4, -.9] },
    things: {
      mine: { is: 'flat', at: [-1.1, -.1] }, his: { is: 'flat', at: [1.1, -.1] },
      upA: { is: 'shade', at: [-1.1, -.7], hidden: true }, upB: { is: 'shade', at: [1.1, -.7], hidden: true },
      moth: { is: 'mothfly', at: [8, 6, 1], yaw: -.5 }, barrel: { is: 'barrel', at: [2.4, -.9] }
    },
    shots: [
      { dur: 3.4, card: { small: 'A HEIST', big: 'THE SHADOW HEIST', sub: 'It began under a street lamp' }, sfx: 'chime', cam: { pos: [0, 4.6, -10], look: [0, 1.2, 0], pos2: [0, 4, -9] }, do: [[0, 'hide', 'sable'], [0, 'hide', 'blot']] },
      { who: 'wick', line: 'Lovely night. My shadow is as long as a ladder.', dur: 3.4, cam: { pos: [0, 4, -7.4], look: [0, .6, -.5] }, do: [[0, 'mood', 'wick', 'point'], [0, 'mood', 'team', 'look']] },
      {
        dur: 4.6, cam: { pos: [0, 4.6, -10], look: [0, 2, 0] },
        do: [[0, 'move', 'moth', [0, 4.6, .4], 1.2], [0, 'sfx', 'whoosh'], [1.3, 'hide', 'mine'], [1.3, 'hide', 'his'], [1.3, 'show', 'upA'], [1.3, 'show', 'upB'], [1.3, 'mood', 'team', 'shock'], [1.3, 'mood', 'wick', 'shock'], [1.4, 'sfx', 'boom'],
          [1.6, 'move', 'upA', [-.2, 3.2, .2], 1.3], [1.6, 'move', 'upB', [.2, 3.2, .2], 1.3], [1.6, 'grow', 'upA', .15, 1.3], [1.6, 'grow', 'upB', .15, 1.3], [1.8, 'light', 1.3, .8], [2.9, 'hide', 'upA'], [2.9, 'hide', 'upB'], [3, 'move', 'moth', [-9, 7, 2], 1.4], [3, 'sfx', 'whoosh']]
      },
      { who: 'wick', line: 'THIEF! That moth has my SHADOW in a bag!', dur: 3.2, cam: { on: ['wick', 'team'] }, do: [[0, 'hide', 'moth'], [0, 'hide', 'mine'], [0, 'hide', 'his'], [0, 'mood', 'wick', 'angry'], [0, 'mood', 'team', 'shock'], [0, 'pop', 'team', '!']] },
      { who: 'sable', line: 'Yours too? Forty years of sneaking, gone in a night.', dur: 3.8, cam: { on: ['sable', 'wick'] }, do: [[0, 'show', 'sable'], [0, 'walk', 'sable', [0, -1.1], 1.4], [0, 'mood', 'wick', 'idle'], [0, 'mood', 'team', 'idle'], [1.5, 'face', 'sable', 'viewer'], [1.6, 'mood', 'sable', 'sad']] },
      { who: 'blot', line: 'Psst. I am a shadow. Nobody took me. Want one?', dur: 3.6, sfx: 'pop', cam: { on: ['blot', 'sable'], yaw: -.35 }, do: [[0, 'hide', 'barrel'], [0, 'show', 'blot'], [0, 'burst', 'blot', ['#5a3a9a', '#c87aff'], 40], [0, 'mood', 'blot', 'wave'], [.3, 'mood', 'sable', 'shock'], [.3, 'face', 'sable', 'blot'], [.3, 'face', 'wick', 'blot']] },
      { who: 'sable', line: 'Magistrate Vell has jarred every shadow in town.', dur: 3.6, cam: { on: ['sable', 'team', 'blot'] }, do: [[0, 'mood', 'blot', 'shiver'], [0, 'mood', 'sable', 'think'], [0, 'face', 'sable', 'viewer']] },
      { who: 'sable', line: 'So we break in and take them back. Crew?', dur: 3.4, do: [[0, 'mood', 'sable', 'point'], [1.2, 'mood', 'blot', 'cheer'], [1.2, 'mood', 'team', 'ready'], [1.2, 'mood', 'wick', 'cheer'], [1.2, 'sfx', 'fanfare']] }
    ]
  },

  chapters: [
    {
      id: 'roofs', map: 'shadow_roofs', name: 'Casing the Joint', reason: 'A plan of the Mint is stuck up on the roofs.', host: 'wick', beside: ['keyhook', 'planboard'], boss: false,
      arrive: [
        { dur: 2.8, card: { small: 'STEP ONE', big: 'CASING THE JOINT', sub: 'First, you need a map' }, cam: 'wide', sfx: 'chime' },
        { who: 'host', line: 'I watched that Mint forty nights. Drew every door.', dur: 3.6, do: [[0, 'mood', 'host', 'talk']] },
        { who: 'host', line: 'Then the wind took my drawing up to the violet window.', dur: 3.6, do: [[0, 'mood', 'host', 'point'], [1, 'mood', 'team', 'look']] },
        { who: 'sidekick', line: 'Easy! I do stairs very flat.', dur: 2.8, do: [[0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'team', 'ready']] }
      ],
      payoff: {
        things: { plan: { is: 'planboard', at: [1.9, .5], scale: .2, hidden: true } },
        shots: [
          { who: 'host', line: 'There she is! The Moth Mint, every door.', dur: 3.4, cam: 'wide', do: [[0, 'grow', 'plan', 1, .6], [0, 'sfx', 'mend'], [0, 'burst', 'plan', ['#8ad8ff', '#ffffff'], 40], [.6, 'mood', 'host', 'cheer'], [.6, 'mood', 'team', 'cheer']] },
          { who: 'sidekick', line: 'What is the big purple diamond?', dur: 2.8, cam: { on: ['plan', 'sidekick'] }, do: [[0, 'mood', 'team', 'idle'], [0, 'mood', 'host', 'idle'], [0, 'face', 'sidekick', 'plan'], [0, 'pop', 'sidekick', '?']] },
          { who: 'host', line: 'His court. Where every last jar ends up.', dur: 3.2, do: [[0, 'mood', 'host', 'think'], [0, 'mood', 'sidekick', 'shiver']] }
        ]
      },
      after: {
        actors: { guide: [-1.6, 0], sidekick: [1.6, -.3], team: [-2.8, -.8] },
        things: { plan: { is: 'planboard', at: [0, .7] } },
        shots: [
          { who: 'guide', line: 'Front door. Side door. And Vell\'s own court.', dur: 3.6, cam: { on: ['plan', 'guide', 'sidekick'] }, do: [[0, 'mood', 'guide', 'point']] },
          { who: 'sidekick', line: 'I vote front door. Big. Friendly.', dur: 3, do: [[0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'guide', 'idle']] },
          { who: 'guide', line: 'Watched. Side door. The night watchman has the key.', dur: 3.8, do: [[0, 'mood', 'sidekick', 'idle'], [0, 'mood', 'guide', 'think'], [0, 'sfx', 'clang']] },
          { who: 'sidekick', line: 'Is there a snack step in this plan?', dur: 3, do: [[0, 'mood', 'sidekick', 'think'], [0, 'mood', 'guide', 'idle']] },
          { who: 'guide', line: 'There is never a snack step. To the library!', dur: 3.2, do: [[0, 'mood', 'guide', 'angry'], [1.4, 'mood', 'guide', 'point'], [1.4, 'mood', 'team', 'ready']] }
        ]
      }
    },
    {
      id: 'key', map: 'library', name: 'The Watchman\'s Key', reason: 'The Mint\'s night watchman reads at the library.', host: 'inkwell', beside: ['keyhook', 'bigkey'], boss: false,
      piece: { title: 'LIFT THE KEY', how: 'When his eyes open: STOP beside the wooden goblins', go: 'Creep while he dozes. Freeze when he looks!' },
      say: { 'Into the Story': 'the open book', 'Head Librarian': 'Night Watchman', 'Back to the shelf.': 'Back in your jar!', 'a cookbook': 'a big key', 'HE SAW EVERYONE!': 'HE SAW THE WHOLE CREW!' },
      arrive: [
        { dur: 2.8, card: { small: 'STEP TWO', big: 'THE WATCHMAN\'S KEY', sub: 'Quiet, please' }, cam: 'wide', sfx: 'chime' },
        { who: 'host', line: 'Shh! The Mint\'s night watchman reads here.', dur: 3.2, do: [[0, 'mood', 'host', 'hush'], [0, 'mood', 'team', 'hush']] },
        { who: 'host', line: 'Very large. His key hangs by the cookery shelf.', dur: 3.6, do: [[0, 'mood', 'host', 'point']] },
        { who: 'sidekick', line: 'Holding still? I am a SHADOW. I invented it.', dur: 3.4, do: [[0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'host', 'idle'], [1.6, 'mood', 'team', 'ready']] }
      ],
      payoff: {
        things: { key: { is: 'bigkey', at: [.3, 1.8, -.7], scale: .2, hidden: true } },
        shots: [
          { who: 'sidekick', line: 'GOT IT! I mean... got it.', dur: 3, cam: 'wide', do: [[0, 'grow', 'key', 1, .6], [0, 'spin', 'key', 2], [0, 'sfx', 'mend'], [0, 'burst', 'key', ['#ffd23d', '#fff6e0'], 40], [0, 'mood', 'sidekick', 'cheer'], [.5, 'mood', 'team', 'cheer'], [1.4, 'mood', 'sidekick', 'hush']] },
          { who: 'host', line: 'He will never know. He lost count at sixteen.', dur: 3.4, do: [[0, 'mood', 'host', 'nod'], [0, 'mood', 'team', 'idle']] }
        ]
      },
      after: {
        on: 'study',
        actors: { vell: [0, 0] },
        things: { tall: { is: 'shade', at: [1.5, 0], scale: 1.6 }, tiny: { is: 'shade', at: [-1.6, 0], scale: .5, hidden: true }, jar: { is: 'darkjar', at: [2.4, .4] } },
        shots: [
          { dur: 3, card: { small: 'MEANWHILE', big: 'THE MAGISTRATE\'S STUDY', sub: 'Much too late at night' }, cam: { pos: [0, 3, -9], look: [0, 2, 1], pos2: [0, 2.6, -8] } },
          { who: 'vell', line: 'Stand beside me. You shall be MY shadow now.', dur: 3.8, cam: { on: ['vell', 'tall'] }, do: [[0, 'mood', 'vell', 'point'], [0, 'face', 'vell', 'tall']] },
          { who: 'vell', line: 'No. Much too tall. It keeps looking down on me.', dur: 3.8, cam: { on: ['vell', 'tall', 'jar'] }, do: [[0, 'mood', 'vell', 'think'], [1.6, 'move', 'tall', [2.4, .8, .4], 1], [1.6, 'grow', 'tall', .2, 1], [1.6, 'sfx', 'whoosh'], [2.7, 'hide', 'tall'], [2.7, 'sfx', 'clang']] },
          { who: 'vell', line: 'You? Far too small. You do not even flap.', dur: 3.6, cam: { on: ['vell', 'tiny'] }, do: [[0, 'show', 'tiny'], [0, 'sfx', 'pop'], [0, 'face', 'vell', 'tiny'], [0, 'mood', 'vell', 'angry'], [2, 'mood', 'vell', 'sad']] },
          { who: 'vell', line: 'A whole town of shadows. And not one is mine.', dur: 4, cam: { on: ['vell'], min: 4.6, pitch: .1 }, do: [[0, 'hide', 'tiny'], [0, 'face', 'vell', 'viewer'], [0, 'mood', 'vell', 'sad'], [0, 'light', 1.1, 2], [.5, 'sfx', 'sad']] }
        ]
      }
    },
    {
      id: 'gala', map: 'shadow_gala', name: 'The Masquerade', reason: 'The vault opens by smell. Tonight the scent is dancing.', host: 'nix', beside: ['mask', 'scent'],
      arrive: [
        { dur: 2.8, card: { small: 'STEP THREE', big: 'THE MASQUERADE', sub: 'Black tie. No shadows.' }, cam: 'wide', sfx: 'fanfare' },
        { who: 'host', line: 'Masks on, darlings. Nobody here has a shadow anyway.', dur: 3.8, do: [[0, 'mood', 'host', 'dance']] },
        { who: 'host', line: 'The vault only opens if you SMELL like Vell.', dur: 3.4, do: [[0, 'mood', 'host', 'think'], [0, 'mood', 'team', 'look']] },
        { who: 'host', line: 'His sniffer is a mole. He has a bottle of it.', dur: 3.4, do: [[0, 'mood', 'host', 'point'], [1, 'mood', 'team', 'shock']] },
        { who: 'sidekick', line: 'I will blend in. I am the colour black.', dur: 3.2, do: [[0, 'mood', 'sidekick', 'nod'], [0, 'mood', 'team', 'ready']] }
      ],
      intro: {
        actors: { sidekick: [.8, 0], team: [-1.2, -.4] },
        shots: [
          { who: 'sidekick', line: 'He is sniffing. Do I smell of anything?', dur: 3, do: [[0, 'mood', 'sidekick', 'shiver'], [0, 'mood', 'team', 'hush']] },
          { who: 'sidekick', line: 'Never mind! Get that bottle!', dur: 2.8, do: [[0, 'mood', 'sidekick', 'point'], [0, 'mood', 'team', 'ready']] }
        ]
      },
      payoff: {
        things: { bottle: { is: 'scent', at: [1.8, .4], scale: .2, hidden: true } },
        shots: [
          { who: 'host', line: 'The scent! One dab and the vault thinks you are him.', dur: 3.8, cam: 'wide', do: [[0, 'grow', 'bottle', 1.1, .6], [0, 'sfx', 'mend'], [0, 'burst', 'bottle', ['#ffc0f0', '#c87aff'], 50], [.6, 'mood', 'host', 'cheer'], [.6, 'mood', 'team', 'cheer']] },
          { who: 'sidekick', line: 'Sniff. That smell... why do I know that smell?', dur: 3.6, cam: { on: ['sidekick', 'bottle'] }, do: [[0, 'mood', 'host', 'idle'], [0, 'mood', 'team', 'idle'], [0, 'face', 'sidekick', 'bottle'], [0, 'mood', 'sidekick', 'think'], [0, 'pop', 'sidekick', '?']] }
        ]
      },
      after: {
        actors: { guide: [-1.5, 0], sidekick: [1.5, -.3], team: [-2.7, -.8] },
        things: { picture: { is: 'portrait', at: [0, .6] } },
        shots: [
          { who: 'guide', line: 'This was hidden in the bottom of the perfume box.', dur: 3.6, cam: { on: ['guide', 'picture'] }, do: [[0, 'face', 'guide', 'picture'], [0, 'mood', 'guide', 'point']] },
          { who: 'guide', line: '"Me and my shadow. Never apart." Signed, Vell.', dur: 3.8, cam: { on: ['picture'], min: 3.4, zoom: [1.15, .9] }, sfx: 'chime', do: [[0, 'mood', 'guide', 'think']] },
          { who: 'guide', line: '...That shadow has your eyes, Blot.', dur: 3.2, do: [[0, 'face', 'guide', 'sidekick'], [0, 'mood', 'guide', 'shock'], [0, 'pop', 'team', '!'], [0, 'sfx', 'boom']] },
          { who: 'sidekick', line: 'I ran away. He never once let me out to play.', dur: 4, cam: { on: ['sidekick'], min: 3.2 }, do: [[0, 'mood', 'guide', 'idle'], [0, 'mood', 'sidekick', 'sad'], [0, 'sfx', 'sad']] },
          { who: 'sidekick', line: 'Please do not file me. I want to help.', dur: 3.4, do: [[0, 'face', 'sidekick', 'team'], [0, 'mood', 'sidekick', 'shiver']] },
          { who: 'guide', line: 'Crew is crew. Nobody on my crew gets filed.', dur: 3.6, cam: { on: ['guide', 'sidekick', 'team'] }, do: [[0, 'face', 'guide', 'sidekick'], [0, 'mood', 'guide', 'nod'], [1.4, 'mood', 'sidekick', 'cheer'], [1.4, 'mood', 'team', 'cheer'], [1.4, 'pop', 'sidekick', 'heart']] }
        ]
      }
    },
    {
      id: 'mint', map: 'shadow_mint', name: 'The Job', reason: 'Plan, key, scent. Tonight we crack the Moth Mint.', host: 'smudge', beside: ['darkjar', 'emptyjar'], boss: false,
      arrive: [
        { dur: 2.8, card: { small: 'STEP FOUR', big: 'THE JOB', sub: 'Midnight. Nobody breathe.' }, cam: 'wide', sfx: 'chime' },
        { who: 'host', line: 'Halt! Oh. Magistrate. You smell lovely tonight.', dur: 3.6, do: [[0, 'mood', 'host', 'shock'], [1.4, 'mood', 'host', 'bow']] },
        { who: 'host', line: 'The jars are up top. I saw nothing. I never do.', dur: 3.6, do: [[0, 'mood', 'host', 'point']] },
        { who: 'sidekick', line: 'I know the way. I used to live here.', dur: 3.2, do: [[0, 'mood', 'sidekick', 'think'], [0, 'mood', 'host', 'idle'], [1.4, 'mood', 'team', 'ready']] }
      ],
      payoff: {
        things: { jarA: { is: 'emptyjar', at: [1.7, .5] }, jarB: { is: 'emptyjar', at: [2.6, 1.2] }, card: { is: 'note', at: [1.6, -.5], scale: .2, hidden: true } },
        shots: [
          { who: 'sidekick', line: 'Empty. Every single jar is EMPTY.', dur: 3.2, cam: 'wide', sfx: 'sad', do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'team', 'shock'], [0, 'mood', 'host', 'think']] },
          { who: 'host', line: '"Dear burglars. Come to court. Bring my shadow."', dur: 4, cam: { on: ['card', 'host'] }, do: [[0, 'grow', 'card', 1, .5], [0, 'sfx', 'boom'], [0, 'face', 'host', 'card'], [0, 'mood', 'team', 'idle'], [0, 'mood', 'sidekick', 'idle']] },
          { who: 'sidekick', line: 'He knew. This is my fault. He wants ME.', dur: 3.6, cam: { on: ['sidekick'], min: 3.2 }, do: [[0, 'mood', 'sidekick', 'sad']] }
        ]
      },
      after: {
        actors: { guide: [-1.5, 0], sidekick: [1.3, -.3], team: [-2.7, -.8] },
        things: { box: { is: 'parcel', at: [.1, .5], scale: .2, hidden: true } },
        shots: [
          { who: 'guide', line: 'Every great heist has a part where it goes wrong.', dur: 3.6, cam: { on: ['guide', 'sidekick', 'team'] }, do: [[0, 'mood', 'sidekick', 'sad'], [0, 'mood', 'guide', 'think']] },
          { who: 'guide', line: 'He wants a shadow delivered? Then we deliver.', dur: 3.6, do: [[0, 'mood', 'guide', 'point'], [1.2, 'grow', 'box', 1.1, .6], [1.2, 'sfx', 'pop']] },
          { who: 'sidekick', line: 'You are POSTING me to him?!', dur: 2.8, cam: { on: ['sidekick', 'box'] }, do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'guide', 'idle']] },
          { who: 'guide', line: 'All of us. In the parcel. He opens it, we pounce.', dur: 3.8, cam: { on: ['guide', 'box', 'team'] }, do: [[0, 'mood', 'guide', 'nod'], [0, 'mood', 'sidekick', 'think'], [2, 'mood', 'team', 'ready']] },
          { who: 'sidekick', line: '...Can the parcel have snacks?', dur: 2.8, do: [[0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'guide', 'idle']] }
        ]
      }
    }
  ],

  finale: {
    boss: 'rd_shadow', way: 'trapdoor', name: 'Vell\'s Night Court', line: 'Every shadow in town. Walk in as a parcel.', cheer: 'THE SHADOWS ARE FREE!',
    intro: {
      actors: { vell: [.6, 1], sidekick: [-1, -.7], team: [-2.2, -1.5] },
      things: { box: { is: 'parcel', at: [-1.1, -.7], scale: 1.2 }, jar: { is: 'darkjar', at: [2.7, 1.5] } },
      shots: [
        { who: 'vell', line: 'A parcel! For ME? Nobody ever sends me anything.', dur: 3.8, cam: { on: ['vell', 'box'], pitch: .14 }, do: [[0, 'hide', 'sidekick'], [0, 'hide', 'team'], [0, 'face', 'vell', 'box'], [0, 'mood', 'vell', 'cheer']] },
        { who: 'sidekick', line: 'SURPRISE!', dur: 2.6, cam: { on: ['sidekick', 'vell', 'team'] }, sfx: 'boom', do: [[0, 'hide', 'box'], [0, 'show', 'sidekick'], [0, 'show', 'team'], [0, 'burst', 'sidekick', ['#d8404a', '#c8986a', '#ffffff'], 80], [0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'mood', 'vell', 'shock'], [0, 'shake', .1, .5]] },
        { who: 'vell', line: 'My shadow. You... you came back to me?', dur: 3.6, cam: { on: ['vell', 'sidekick'] }, do: [[0, 'face', 'vell', 'sidekick'], [0, 'mood', 'vell', 'sad'], [0, 'mood', 'team', 'idle'], [0, 'mood', 'sidekick', 'idle']] },
        { who: 'sidekick', line: 'I came for THEM. All of them. Open the jars.', dur: 3.4, do: [[0, 'mood', 'sidekick', 'point']] },
        { who: 'vell', line: 'NEVER. Court is in SESSION. File every one!', dur: 3.6, cam: { on: ['vell', 'jar'], pitch: .08, zoom: [1.2, .85] }, sfx: 'boom', do: [[0, 'mood', 'vell', 'angry'], [0, 'mood', 'sidekick', 'shiver'], [0, 'mood', 'team', 'ready'], [0, 'shake', .16, 1.2], [.4, 'burst', 'vell', ['#201848', '#c8a0ff'], 90]] }
      ]
    }
  },

  ending: {
    on: 'square',
    actors: { sable: [-1.3, .2], team: [-2.4, -.6], vell: [1.6, .2], blot: [-.1, -.7] },
    things: {
      jar: { is: 'darkjar', at: [2.9, -.4] }, open: { is: 'emptyjar', at: [2.9, -.4], hidden: true },
      upA: { is: 'shade', at: [2.9, -.4], scale: .15, hidden: true }, upB: { is: 'shade', at: [2.9, -.4], scale: .15, hidden: true },
      mine: { is: 'flat', at: [-2.4, -.5], hidden: true }, hers: { is: 'flat', at: [-1.3, .3], hidden: true }
    },
    shots: [
      { who: 'vell', line: 'Take them. Every last jar. I have finished.', dur: 3.6, cam: { on: ['vell', 'jar', 'blot'] }, do: [[0, 'mood', 'vell', 'sad'], [0, 'face', 'vell', 'blot']] },
      {
        dur: 4, cam: { pos: [0, 4.4, -10], look: [0, 1.6, 0] },
        do: [[0, 'hide', 'jar'], [0, 'show', 'open'], [0, 'sfx', 'clang'], [.2, 'burst', [2.9, 1, -.4], ['#c87aff', '#ffffff', '#5a3a9a'], 90], [.3, 'show', 'upA'], [.3, 'show', 'upB'], [.3, 'sfx', 'whoosh'], [.3, 'move', 'upA', [-2.4, 2.6, -.6], 1.2], [.3, 'move', 'upB', [-1.3, 2.6, .2], 1.2], [.3, 'grow', 'upA', 1, 1.2], [.3, 'grow', 'upB', 1, 1.2],
          [1.7, 'move', 'upA', [-2.4, -.6], .7], [1.7, 'move', 'upB', [-1.3, .2], .7], [2.5, 'hide', 'upA'], [2.5, 'hide', 'upB'], [2.5, 'show', 'mine'], [2.5, 'show', 'hers'], [2.5, 'sfx', 'mend'], [2.6, 'mood', 'team', 'shock'], [2.6, 'mood', 'sable', 'shock']]
      },
      { who: 'sable', line: 'There you are, you beautiful grey thing.', dur: 3.2, cam: { pos: [-1.6, 3.6, -6.6], look: [-1.6, .5, -.4] }, do: [[0, 'mood', 'sable', 'cheer'], [0, 'mood', 'team', 'dance']] },
      { who: 'vell', line: 'Everybody has one again. Except me, of course.', dur: 3.6, cam: { on: ['vell'], min: 4.6 }, do: [[0, 'mood', 'vell', 'sad'], [0, 'mood', 'sable', 'idle'], [0, 'mood', 'team', 'idle']] },
      { who: 'blot', line: 'I will come home. IF we go dancing on Tuesdays.', dur: 3.8, cam: { on: ['blot', 'vell'] }, do: [[0, 'walk', 'blot', [.6, -.4], 1.2], [1.3, 'face', 'blot', 'vell'], [1.3, 'face', 'vell', 'blot'], [1.3, 'mood', 'blot', 'point']] },
      { who: 'vell', line: 'Tuesdays... AND Fridays?', dur: 3, do: [[0, 'mood', 'vell', 'think'], [0, 'mood', 'blot', 'idle'], [1.4, 'mood', 'vell', 'dance'], [1.4, 'mood', 'blot', 'dance'], [1.4, 'pop', 'blot', 'heart'], [1.4, 'sfx', 'chime']] },
      { who: 'sable', line: 'Best job I ever pulled. Gave every bit of it back.', dur: 3.8, cam: { on: ['sable', 'team', 'blot', 'vell'] }, do: [[0, 'mood', 'sable', 'nod'], [0, 'sky', ['#4a98ee', '#ffd8a8'], 2.6], [0, 'light', 2.5, 2.6], [1.4, 'sfx', 'fanfare'], [1.6, 'burst', [0, 3, 1], ['#ffd23d', '#c87aff', '#8ae8ff'], 110]] },
      { dur: 4.2, card: { small: 'THE END', big: 'NOTHING MISSING', sub: 'Go on. Check your feet.' }, cam: { pos: [0, 3.6, -11], look: [0, 1.2, 0], pos2: [0, 4.2, -12.5] }, sfx: 'chime', do: [[0, 'mood', 'sable', 'wave'], [0, 'mood', 'team', 'dance'], [0, 'mood', 'vell', 'dance'], [0, 'mood', 'blot', 'dance']] }
    ]
  }
};
