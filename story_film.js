// LIGHTS, CAMERA, GOBLIN!: you are the stunt team on a monster movie that premieres tonight and has not been shot.
// Each place is a scene to film, each scene goes wrong in a way the director keeps, and a real monster turns up
// thinking it is an audition. The format is at the top of tales.js. Pure data and block builders.

/* ---------- things ---------- */
const GOLD = '#ffd23d', RED = '#d8344a', BLACK = '#2a2434', CARD = '#c8a878';
const clapper = (b) => {
  b(0, .75, 0, .12, 1.5, .12, '#8a8a9a', 'metal'); b(0, 1.75, 0, 1.4, .9, .1, BLACK, 'wood');
  for (let i = 0; i < 3; i++) b(0, 1.92 - i * .24, .06, 1.1 - (i % 2) * .3, .07, .02, '#f4f4f8');
  b(0, 2.3, 0, 1.44, .2, .14, '#f4f4f8', 'wood', 0, 0, .12); for (let i = 0; i < 4; i++) b(-.54 + i * .36, 2.3 + (-.54 + i * .36) * .12, .08, .16, .2, .02, BLACK, 'plain', 0, 0, .8);
};
const spot = (b, g) => {
  for (const [x, z] of [[-.4, .2], [.4, .2], [0, -.4]]) b(x / 2, .8, z / 2, .08, 1.7, .08, BLACK, 'metal', -z * .5, 0, x * .5);
  b(0, 1.9, 0, .7, .7, .6, '#4a4658', 'metal'); g(0, 1.9, .32, .54, .54, .06, '#fff6c8'); for (const s of [-1, 1]) b(s * .45, 1.9, .34, .06, .7, .36, BLACK, 'metal', 0, s * .5);
};
const chair = (b) => {
  for (const x of [-.34, .34]) { b(x, .45, 0, .08, .9, .08, '#8a5a3a', 'wood', .45); b(x, .45, 0, .08, .9, .08, '#8a5a3a', 'wood', -.45); b(x, 1.2, -.24, .08, .7, .08, '#8a5a3a', 'wood'); }
  b(0, .84, 0, .8, .1, .56, RED, 'cloth'); b(0, 1.4, -.24, .8, .32, .06, RED, 'cloth'); b(0, 1.4, -.2, .4, .1, .02, GOLD);
};
// cardboard city: what a giant monster is for
const city = (b, g) => {
  for (const [x, h, w, z] of [[-2.2, 2.2, .8, 0], [-1.2, 3.2, .9, -.3], [-.2, 1.6, .7, .2], [.7, 2.8, .8, -.2], [1.7, 1.9, .9, .1], [2.7, 2.5, .7, -.3]]) {
    b(x, h / 2, z, w, h, .3, CARD, 'cloth'); for (let y = .4; y < h - .2; y += .5) for (const dx of [-.2, .2]) g(x + dx * w, y, z + .17, .14, .2, .02, '#ffd98a'); b(x, h / 3, z - .4, .06, h * .8, .06, '#8a5a3a', 'wood', .35);
  }
};
const dragonflat = (b, g) => {                                                  // a painted dragon on a stick
  b(0, 1, 0, .1, 2, .1, '#8a5a3a', 'wood'); b(0, 2.2, 0, 1.9, .9, .1, '#4aa85a', 'cloth'); b(1.1, 2.8, .02, .9, .7, .1, '#4aa85a', 'cloth'); b(1.7, 2.62, .02, .5, .3, .1, '#e8d8a0', 'cloth');
  g(1.2, 2.92, .1, .18, .18, .02, '#fff27a'); for (let i = 0; i < 4; i++) b(-.7 + i * .44, 2.76, 0, .26, .26, .08, GOLD, 'cloth', 0, 0, .785); b(-1.2, 2.3, 0, .8, .22, .08, '#4aa85a', 'cloth', 0, 0, -.5);
};
const reelcan = (b) => { for (let i = 0; i < 3; i++) { b(0, .1 + i * .2, 0, .9 - i * .06, .16, .9 - i * .06, '#c8ccd8', 'metal', 0, i * .5); b(0, .2 + i * .2, 0, .3, .03, .3, BLACK); } };
const suit = (b) => {                                                           // the monster suit, abandoned
  b(0, .18, 0, 1, .36, .8, '#5ac84a', 'scale'); b(.7, .14, .1, .5, .28, .5, '#5ac84a', 'scale', 0, .4); b(-.7, .2, .15, .6, .4, .55, '#5ac84a', 'scale'); b(-.7, .43, .15, .44, .07, .4, '#3a8a3a', 'scale');
  for (let i = 0; i < 4; i++) b(-.3 + i * .28, .42, -.1, .16, .2, .1, GOLD, 'cloth', 0, 0, .785); for (const s of [-.13, .13]) b(-.7 + s, .28, .44, .14, .14, .02, '#f4f4f8');
};
const poster = (hue, deco) => (b, g) => {
  b(0, 1.6, 0, 1.5, 2.1, .1, BLACK, 'wood'); b(0, 1.6, .06, 1.34, 1.94, .02, hue, 'cloth'); g(0, 2.36, .09, 1, .18, .02, GOLD); b(0, .9, .09, 1, .1, .02, '#f4f4f8'); deco(b, g); b(0, .3, 0, .1, .6, .1, '#8a5a3a', 'wood');
};
const POSTERS = [
  poster('#8a3a4a', (b, g) => { b(0, 1.5, .09, .9, .4, .02, '#4aa85a'); b(.3, 1.8, .09, .4, .34, .02, '#4aa85a'); g(.36, 1.86, .11, .1, .1, .02, '#fff27a'); }),
  poster('#c8508a', (b, g) => { g(-.18, 1.66, .09, .36, .36, .02, '#ff8ab8'); g(.18, 1.66, .09, .36, .36, .02, '#ff8ab8'); g(0, 1.46, .09, .42, .42, .02, '#ff8ab8', 'plain', 0, 0, .785); }),
  poster('#3a5a9a', (b) => { b(0, 1.5, .09, .5, .7, .02, '#c8ccd8'); b(0, 1.94, .09, .34, .3, .02, '#c8ccd8'); b(.34, 1.62, .1, .1, .8, .02, GOLD, 'metal', 0, 0, -.6); }),
  poster('#4a2a5a', (b, g) => { b(0, 1.45, .09, .8, .8, .02, '#3a2430'); g(-.18, 1.6, .11, .16, .14, .02, '#ff7a3a'); g(.18, 1.6, .11, .16, .14, .02, '#ff7a3a'); g(0, 1.25, .11, .4, .1, .02, '#ff7a3a'); })
];
const posterA = POSTERS[0];
const camera = (b, g) => {
  for (const [x, z] of [[-.45, .3], [.45, .3], [0, -.45]]) b(x / 2, .6, z / 2, .08, 1.3, .08, BLACK, 'metal', -z * .5, 0, x * .5);
  b(0, 1.4, 0, .6, .5, .8, '#4a4658', 'metal'); b(0, 1.4, .5, .3, .3, .24, BLACK, 'metal'); g(0, 1.4, .63, .16, .16, .02, '#8ae8ff'); for (const z of [-.24, .24]) b(0, 1.9, z, .12, .46, .46, '#c8ccd8', 'metal', .785);
};
// the big screen and what gets shown on it
const screen = (b, g) => {
  b(0, 3.4, -.1, 9.4, 5.4, .2, BLACK, 'wood'); g(0, 3.4, .02, 8.6, 4.6, .04, '#d8e0f4'); for (const s of [-1, 1]) { b(s * 5.4, 3.4, .2, 1.4, 6.4, .5, RED, 'cloth'); b(s * 4.6, 3.6, .3, .6, 5.8, .4, '#a8243a', 'cloth'); } b(0, 6.7, .2, 12, .9, .6, RED, 'cloth');
};
const picThumb = (b) => { b(0, 3.4, .1, 8.2, 4.2, .02, '#3a2430'); b(-.4, 3, .13, 5.2, 3.2, .02, '#e8a888'); b(1.8, 4.5, .13, 2, 1.4, .02, '#e8a888'); b(2.3, 5.1, .15, .9, .5, .02, '#f4d8c8'); };
const picStar = (b, g) => { g(0, 3.4, .11, 8.2, 4.2, .02, '#3a8ad8'); for (const [x, c] of [[-2.4, '#4fd45a'], [0, '#ff8ab8'], [2.4, '#ffd23d']]) { b(x, 2.6, .14, 1.3, 1.6, .02, c); b(x, 4, .14, 1.2, 1.1, .02, c); for (const s of [-.25, .25]) b(x + s, 4.1, .17, .24, .3, .02, '#1a0f0f'); b(x, 3.6, .17, .6, .22, .02, '#3a1a1a'); } };
const picBoom = (b, g) => { g(0, 3.4, .11, 8.2, 4.2, .02, '#ff8a2a'); for (let i = 0; i < 6; i++) g(0, 3.4, .13 + i * .004, 5.2 - i * .6, .5, .02, i % 2 ? '#ffd23d' : '#fff6c8', 'plain', 0, 0, i * .52); b(0, 3.4, .18, 2, 2, .02, '#3a2430', 'plain', 0, 0, .785); for (const s of [-.4, .4]) g(s, 3.6, .2, .4, .3, .02, '#ff7a3a'); };
const noleader = (b, g) => { b(0, .08, 0, 1.1, .16, 1.1, '#8a8a9a', 'metal'); g(0, .2, 0, .7, .04, .7, '#ff5a6a', 'plain', 0, .785); g(0, .21, 0, .14, .04, .7, '#ffffff', 'plain', 0, .785); g(0, .21, 0, .14, .04, .7, '#ffffff', 'plain', 0, -.785); };
const gotit = (b, g) => { reelcan(b); g(0, .9, 0, .5, .5, .12, GOLD, 'plain', 0, 0, .785); g(0, .9, 0, .5, .5, .12, GOLD); };

/* ---------- who ---------- */
const INK = '#1a0f1f';
const reel = {
  name: 'Madame Reel', vo: [520, 12, 'sawtooth'], ink: '#ffb0e0', size: 1.08,
  goblin: {
    skin: '#c4e06a', coat: '#4a2a6a',
    hat: [[0, .3, 0, .74, .12, .7, BLACK, 'cloth'], [.08, .4, -.02, .5, .1, .5, BLACK, 'cloth'], [.14, .49, 0, .08, .1, .08, BLACK], [-.16, .02, .315, .28, .22, .03, '#3a2434'], [.16, .02, .315, .28, .22, .03, '#3a2434'], [0, .04, .32, .08, .04, .02, GOLD]],
    body: [[0, .24, 0, .7, .16, .52, RED, 'cloth'], [-.2, -.08, .24, .14, .6, .04, RED, 'cloth'], [.38, -.04, .26, .22, .2, .26, GOLD, 'metal'], [.38, -.04, .46, .32, .3, .14, GOLD, 'metal']]
  }
};
const METAL = '#4a4658';
const lens = {
  name: 'Lens', vo: [900, 16, 'square'], ink: '#8ae8ff', size: .9, tall: .25,
  rig: {
    legs: [[0, -.14, 0, .08, .5, .08, BLACK, 'metal'], [0, -.37, .06, .18, .07, .24, BLACK, 'metal']],
    body: [[0, .04, -.02, .58, .46, .66, METAL, 'metal'], [0, .04, .38, .34, .34, .16, BLACK, 'metal'], [0, .04, .47, .2, .2, .03, '#8ae8ff', 'metal'], [.06, .09, .49, .06, .06, .02, '#ffffff'], [0, .3, 0, .18, .1, .2, BLACK, 'metal'], [-.3, .12, -.2, .03, .1, .1, RED]],
    head: [[0, 0, .08, .4, .28, .34, METAL, 'metal'], [0, -.18, .08, .1, .14, .1, BLACK, 'metal'], [0, .2, -.2, .1, .46, .46, '#c8ccd8', 'metal', .785], [0, .14, .14, .1, .3, .3, '#c8ccd8', 'metal', .3], [.06, .2, -.2, .02, .12, .12, BLACK]],
    eyes: [[-.09, 0, 0, .11, .12, .03, '#e8fbff'], [.09, 0, 0, .11, .12, .03, '#e8fbff'], [-.08, -.01, .02, .05, .07, .02, INK], [.08, -.01, .02, .05, .07, .02, INK]],
    armL: [[-.04, -.12, 0, .08, .34, .08, BLACK, 'metal'], [-.04, -.3, 0, .14, .1, .14, '#f4f0e8', 'cloth']], armR: [[.04, -.12, 0, .08, .34, .08, BLACK, 'metal'], [.04, -.3, 0, .14, .1, .14, '#f4f0e8', 'cloth']]
  }
};
const RUBBER = '#5ac84a';
const rex = {
  name: 'Rex Rumble', vo: [160, 8, 'square'], ink: '#9aff6a', size: 1.3, tall: .35,
  goblin: {
    skin: '#d8a878', coat: RUBBER,
    hat: [[0, .3, -.02, .7, .16, .64, RUBBER, 'scale'], [-.32, -.02, -.04, .08, .56, .58, RUBBER, 'scale'], [.32, -.02, -.04, .08, .56, .58, RUBBER, 'scale'], [0, .46, -.1, .14, .2, .14, GOLD, 'cloth', 0, 0, .785], [0, .36, .3, .6, .08, .06, '#f4f4f8'], [-.18, .42, .24, .12, .12, .03, '#fff27a'], [.18, .42, .24, .12, .12, .03, '#fff27a']],
    body: [[0, -.02, .19, .34, .36, .03, '#c8e08a', 'scale'], [0, .2, -.26, .18, .2, .16, GOLD, 'cloth'], [0, -.1, -.34, .28, .24, .34, RUBBER, 'scale'], [0, -.28, -.6, .18, .16, .32, RUBBER, 'scale']]
  }
};
const ROCK = '#3a2430', HOT = '#ff7a2a';
const magma = {
  name: 'Pyroklast', vo: [90, 6, 'sawtooth'], ink: '#ff9a4a', size: 2, tall: .6,
  rig: {
    legs: [[0, -.24, 0, .26, .34, .32, ROCK, 'stone']],
    body: [[0, .04, 0, .9, .66, .6, ROCK, 'stone'], [-.56, .24, 0, .34, .34, .44, ROCK, 'stone'], [.56, .24, 0, .34, .34, .44, ROCK, 'stone'], [0, -.28, 0, .6, .12, .46, HOT]],
    glow: [[0, .06, .31, .1, .5, .02, HOT], [-.16, .1, .31, .26, .08, .02, HOT], [.2, -.06, .31, .3, .08, .02, '#ffd23d']],
    head: [[0, .04, 0, .62, .52, .5, ROCK, 'stone'], [-.22, .4, 0, .14, .28, .14, ROCK, 'stone'], [.22, .4, 0, .14, .28, .14, ROCK, 'stone'], [-.22, .58, 0, .1, .1, .1, '#ffd23d'], [.22, .58, 0, .1, .1, .1, '#ffd23d'], [0, -.14, .255, .36, .08, .02, HOT]],
    eyes: [[-.15, .03, 0, .15, .12, .03, '#ffd23d'], [.15, .03, 0, .15, .12, .03, '#ffd23d'], [-.14, .02, .02, .06, .08, .02, '#7a1a10'], [.14, .02, .02, .06, .08, .02, '#7a1a10']],
    armL: [[-.34, -.14, 0, .26, .46, .3, ROCK, 'stone'], [-.34, -.44, .02, .34, .24, .36, HOT]], armR: [[.34, -.14, 0, .26, .46, .3, ROCK, 'stone'], [.34, -.44, .02, .34, .24, .36, HOT]]
  }
};

/* ---------- the studio and the picture house ---------- */
function studio(b, g) {
  b(0, -.45, -3, 40, .9, 30, '#4a3c48', 'wood');
  b(0, 4.6, -12, 26, 9.6, .5, '#5a8ad8', 'cloth');                                        // a painted sky, on canvas
  for (const [x, y, w] of [[-7, 6.6, 3], [-5.6, 7.2, 2], [4, 7.6, 3.4], [8, 6, 2.4]]) b(x, y, -11.7, w, .7, .08, '#f4f8ff', 'cloth');
  for (const [x, w, h] of [[-9, 6, 2.6], [-2, 8, 1.8], [8, 7, 3.2]]) b(x, h / 2, -11.6, w, h, .1, '#4a7a5a', 'cloth');
  for (const x of [-13, 13]) b(x, 5, -11, .4, 10, .4, '#8a5a3a', 'wood'); b(0, 9.8, -11, 26.4, .4, .4, '#8a5a3a', 'wood');
  for (let i = -4; i <= 4; i += 2) g(i * 1.4, 9.3, -10.7, .7, .6, .6, '#fff6c8');
}
function picturehouse(b, g) {
  b(0, -.45, -3, 40, .9, 30, '#3a1c30', 'cloth'); b(0, .03, 1, 2.6, .04, 18, RED, 'cloth');
  b(0, 4.5, -12, 30, 10, .5, '#2a1430', 'cloth');
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { b(s * 8.6, .5, -5 + i * 2.4, 3.4, 1, .9, '#8a243a', 'cloth'); b(s * 8.6, 1.3, -5.4 + i * 2.4, 3.4, .8, .24, '#8a243a', 'cloth'); } for (let i = 0; i < 6; i++) g(s * 11, 3.4, -9 + i * 2.6, .3, .5, .3, '#ffd98a'); }
  for (let i = -7; i <= 7; i++) g(i * .8, 7.5, -11.6, .24, .24, .1, i % 2 ? GOLD : '#ff8ab8');
}

/* ---------- camp: the backlot, with a poster up for each scene in the can ---------- */
const SKIES = [['#1a1040', '#c85a6a'], ['#241450', '#e8706a'], ['#2a1a5a', '#f8906a'], ['#22145a', '#c060a0'], ['#100a30', '#4a2a80'], ['#0a0824', '#3a2a70']];
const camp = {
  sky: n => SKIES[Math.min(n, SKIES.length - 1)],
  stars: n => n > 3,
  light: n => ({ hemi: ['#f0d0e8', '#5a3a48', 2.1], sun: ['#ffd0a0', 1.3 - n * .06] }),
  ground: '#6a5a68',
  build(b, g, n) {
    // the sound stage behind, with its name up in bulbs
    b(0, 3.2, -15, 20, 6.4, 1, '#a87a6a', 'brick'); b(0, 6.7, -15, 21, .6, 1.4, '#6a3a4a', 'roof'); b(0, 1.7, -14.4, 5, 3.4, .1, '#4a3040', 'wood');
    for (let i = -8; i <= 8; i++) g(i * .7, 5.2, -14.4, .24, .24, .1, (i + n) % 2 ? GOLD : '#ff5a8a');
    for (let i = 0; i < 9; i++) b(Math.sin(i * 1.3) * .2, .03, -5.4 + i * 1.15, 2.2, .06, 1.1, RED, 'cloth');
    // posters along the wall, one for every scene shot
    for (let i = 0; i < 4; i++) { const x = [-8, -5.4, 5.4, 8][i]; if (i < n) POSTERS[i]((...a) => b(a[0] + x, a[1], a[2] - 13, ...a.slice(3)), (...a) => g(a[0] + x, a[1], a[2] - 13, ...a.slice(3))); else b(x, 1.6, -13.4, 1.5, 2.1, .1, '#5a4450', 'wood'); }
    const at = (fn, x, z) => fn((bx, ...r) => b(bx + x, r[0], r[1] + z, ...r.slice(2)), (bx, ...r) => g(bx + x, r[0], r[1] + z, ...r.slice(2)));
    at(camera, -3.4, -3.8); at(chair, -8.6, -3.6); at(spot, 9.4, -3); at(spot, -11, -8); at(spot, 11, -9.5);
    for (let i = 0; i < n; i++) at(reelcan, 6.4 + i * .1, -4.6 - i * .9);
    b(12.6, 1.2, -1, 1.6, 2.4, 1.6, '#c8a878', 'wood'); b(12.6, 3, -1, 1.2, 1.2, 1.2, '#b89868', 'wood');
  },
  hello: { reel: 'Darlings! Faces! Energy! Premiere is TONIGHT.', host: 'Am I in it? Which side do you want? This one?' }
};

export default {
  id: 'film',
  title: 'Lights, Camera, GOBLIN!',
  hook: 'You are the stunt team. The monster movie opens tonight.',
  card: { colors: ['#2a1040', '#6a2a3a', '#ffd23d'], art: [[3, 2, 2, 2, '#fff6c8'], [5, 4, 3, 3, '#8a7a50'], [43, 2, 2, 2, '#fff6c8'], [40, 4, 3, 3, '#8a7a50'], [15, 7, 18, 12, '#2a2434'], [15, 4, 18, 3, '#f4f4f8'], [17, 4, 3, 3, '#2a2434'], [23, 4, 3, 3, '#2a2434'], [29, 4, 3, 3, '#2a2434'], [18, 10, 12, 1, '#f4f4f8'], [18, 13, 8, 1, '#f4f4f8'], [18, 16, 11, 1, '#f4f4f8'], [36, 11, 7, 8, '#5ac84a'], [37, 13, 2, 2, '#fff27a'], [40, 13, 2, 2, '#fff27a'], [6, 13, 5, 6, '#c4e06a'], [5, 11, 7, 2, '#2a2434']] },
  count: 'scenes',
  campName: 'The Backlot',
  guide: 'reel', sidekick: 'lens',
  cast: {
    reel, lens, rex, magma,
    nigel: { resident: 'hoard' }, boney: { resident: 'wedding' }, plum: { resident: 'river_market' }, mags: { resident: 'boneyard' }
  },
  props: { clapper, spot, chair, city, dragonflat, reelcan, suit, posterA, camera, screen, picThumb, picStar, picBoom, noleader, gotit },
  sets: {
    studio: { sky: ['#2a1a50', '#c86a6a'], ground: null, light: { hemi: ['#f0d8f0', '#5a3a48', 2.1], sun: ['#ffe0c0', 1.3] }, build: studio },
    cinema: { sky: ['#0a0614', '#1c0c24'], ground: null, light: { hemi: ['#d0c0e8', '#4a2438', 1.9], sun: ['#ffd8b0', 1] }, build: picturehouse }
  },
  camp,
  // what the reused locations say, now that a film is being shot on them
  say: {
    'THE SUPPER DRUM': 'THE BIG DRUM', 'SHE GOT US!': 'CUT! AGAIN!', 'Over the chasm. She follows you to supper': 'What a take! PRINT IT!',
    'What an uncle!': 'What a STAR!', 'THAT IS NOT THE UNCLE!': 'THAT IS NOT A STAR!', 'The Groom\'s Uncle': 'The Leading Man', 'A perfectly ordinary uncle': 'A perfectly ordinary film star', 'uncle': 'star',
    'BONES SAVED!': 'THAT IS A WRAP!', 'ONE GOT THROUGH!': 'ONE MISSED!'
  },

  opening: {
    on: 'studio',
    actors: { reel: [-.3, .4], lens: [1.6, -.2], team: [-2.5, -.6], rex: [3.4, 1] },
    things: { board: { is: 'clapper', at: [-3.6, 2.5] }, city: { is: 'city', at: [3.6, 5.5] }, lamp: { is: 'spot', at: [-6, 2], yaw: .6 }, lamp2: { is: 'spot', at: [6.4, 1.4], yaw: -.6 }, chair: { is: 'chair', at: [-1.8, 1.8] }, dragon: { is: 'dragonflat', at: [-12, 3.6], scale: 1.2 }, can: { is: 'noleader', at: [.6, -.2] } },
    shots: [
      { dur: 3.6, card: { small: 'A MADAME REEL PICTURE', big: 'GOBLIN!', sub: 'Lights, camera... nothing filmed yet' }, sfx: 'fanfare', cam: { pos: [-3, 4, -13], look: [-1, 2.6, 4], pos2: [0, 3, -10] }, do: [[0, 'hide', 'lens'], [0, 'hide', 'rex']] },
      { who: 'reel', line: 'Stunt goblins! You\'re late. Or early. You\'ll do!', dur: 3.6, cam: { on: ['reel', 'team'] }, do: [[0, 'mood', 'reel', 'point'], [1, 'pop', 'team', '?']] },
      { who: 'reel', line: 'My monster movie opens TONIGHT. It is very good.', dur: 3.6, cam: { on: ['reel', 'city'] }, do: [[0, 'mood', 'reel', 'cheer'], [0, 'move', 'dragon', [3.4, 0, 3.6], 2.2], [0, 'sfx', 'whoosh'], [2.2, 'shake', .1, .5], [2.2, 'sfx', 'boom']] },
      { who: 'lens', line: '*click* Small note. We have not filmed any of it.', dur: 3.6, cam: { on: ['lens', 'reel'], min: 3.6 }, do: [[0, 'show', 'lens'], [0, 'burst', 'lens', ['#8ae8ff', '#ffffff'], 30], [0, 'sfx', 'pop'], [0, 'mood', 'reel', 'idle'], [0, 'mood', 'lens', 'think']] },
      { who: 'reel', line: 'Not one frame? Then we are running EXACTLY on time.', dur: 3.6, cam: { on: ['reel', 'lens', 'team'] }, do: [[0, 'mood', 'reel', 'shock'], [1.2, 'mood', 'reel', 'cheer'], [1.2, 'mood', 'team', 'shock']] },
      { who: 'rex', line: 'I play the monster. I have feelings about the suit.', dur: 3.6, cam: { on: ['rex', 'reel'], pitch: .12 }, do: [[0, 'show', 'rex'], [0, 'mood', 'rex', 'sad'], [0, 'mood', 'reel', 'idle'], [0, 'mood', 'team', 'idle'], [0, 'sfx', 'sad']] },
      { who: 'reel', line: 'Later, Rex. Places, everyone! SCENE ONE!', dur: 3.6, cam: { on: ['reel', 'team', 'board'] }, do: [[0, 'mood', 'reel', 'point'], [.6, 'sfx', 'clang'], [.6, 'burst', 'board', ['#ffd23d', '#ffffff'], 50], [.8, 'mood', 'team', 'ready'], [.8, 'mood', 'lens', 'ready']] }
    ]
  },

  chapters: [
    {
      id: 'chase', map: 'hoard', name: 'Scene 1: The Chase', reason: 'A real cart and a real dragon. Very cheap.', host: 'nigel', boss: false, beside: ['noleader', 'gotit'],
      piece: { title: 'SCENE 1: THE CHASE', how: 'BONK the levers. ROLL under beams', go: 'ACTION! Bonk the levers! Roll under the beams!' },
      arrive: {
        actors: { host: [.9, -2], guide: [2.2, -2.4], sidekick: [3.3, -2], team: [-.8, -2.6] },
        things: { board: { is: 'clapper', at: [4, -1.4] } },
        shots: [
          { dur: 2.8, card: { small: 'SCENE 1, TAKE 1', big: 'THE CHASE', sub: 'Our hero flees a dragon' }, cam: { on: ['guide', 'host', 'team', 'sidekick'], zoom: [.9, .84] }, sfx: 'clang' },
          { who: 'guide', line: 'Our hero flees a dragon. Our hero has quit.', dur: 3.4, cam: { on: ['guide', 'team'], zoom: [.88, .82], min: 3 }, do: [[0, 'mood', 'guide', 'sad']] },
          { who: 'guide', line: 'So YOU are the hero. All of you. At once.', dur: 3.4, cam: { on: ['guide', 'team'], zoom: [.88, .82], min: 3 }, do: [[0, 'mood', 'guide', 'point'], [1, 'mood', 'team', 'shock']] },
          { who: 'host', line: 'Mind my coins. She counts them. Very loudly.', dur: 3.4, cam: { on: ['host', 'team'], zoom: [.88, .82], min: 3 }, do: [[0, 'mood', 'host', 'shiver'], [0, 'mood', 'guide', 'idle'], [0, 'mood', 'team', 'idle']] },
          { who: 'sidekick', line: '*whirr* Rolling. I am always rolling. ACTION!', dur: 3.2, cam: { on: ['sidekick'], zoom: [.92, .86], min: 3.2 }, do: [[0, 'walk', 'sidekick', [1, -3.3], .4, 'cheer'], [0, 'mood', 'host', 'idle'], [1, 'mood', 'team', 'ready'], [1, 'burst', 'board', ['#ffd23d', '#ffffff'], 40]] }
        ]
      },
      payoff: {
        on: 'cinema',
        actors: { guide: [-.9, 0], sidekick: [1.1, -.5], nigel: [2.8, .4], team: [-2.6, -.6] },
        things: { screen: { is: 'screen', at: [0, 6] }, chase: { is: 'picStar', at: [0, 6] }, thumb: { is: 'picThumb', at: [0, 6], hidden: true } },
        shots: [
          { who: 'guide', line: 'THAT was terror! Real, sweaty, honest terror!', dur: 3.6, cam: { on: ['guide', 'team', 'nigel'], pitch: .1 }, do: [[0, 'mood', 'guide', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'guide', ['#ffd23d', '#ff8ab8'], 70], [0, 'sfx', 'fanfare']] },
          { who: 'sidekick', line: 'I had my thumb over it for some of that.', dur: 3.4, cam: { pos: [1, 2.4, -7.5], look: [0, 2.8, 6] }, do: [[0, 'hide', 'chase'], [0, 'show', 'thumb'], [0, 'mood', 'sidekick', 'sad'], [0, 'mood', 'guide', 'shock'], [0, 'mood', 'team', 'idle'], [0, 'sfx', 'sad']] },
          { who: 'guide', line: 'We keep it. A thumb is very artistic.', dur: 3.4, cam: { on: ['guide', 'sidekick'] }, do: [[0, 'mood', 'guide', 'think'], [0, 'mood', 'sidekick', 'idle']] }
        ]
      },
      after: {
        things: { suit: { is: 'suit', at: [1.6, .2], hidden: true } },
        actors: { guide: [-1.3, .2], sidekick: [3.2, -.4], team: [-3, -.5], rex: [.8, .8] },
        shots: [
          { who: 'rex', line: 'Madame. I have read the script. I am not wearing it.', dur: 3.8, cam: { on: ['rex', 'guide'] }, do: [[0, 'mood', 'rex', 'angry']] },
          { who: 'guide', line: 'Rex! Darling! You ARE the monster!', dur: 3, do: [[0, 'mood', 'guide', 'shock'], [0, 'mood', 'rex', 'idle']] },
          { who: 'rex', line: 'Not for one sandwich a day, I\'m not. Goodbye.', dur: 3.6, cam: { on: ['rex', 'suit', 'team'] }, do: [[0, 'mood', 'rex', 'sad'], [1, 'show', 'suit'], [1, 'sfx', 'pop'], [1.6, 'walk', 'rex', [11, 3], 2], [1.6, 'sfx', 'sad']] },
          { who: 'sidekick', line: 'We are making a monster movie with no monster.', dur: 3.4, do: [[0, 'hide', 'rex'], [0, 'mood', 'sidekick', 'think'], [0, 'mood', 'guide', 'think']] },
          { who: 'guide', line: 'Then we film the romance! Nobody quits a romance.', dur: 3.8, do: [[0, 'mood', 'guide', 'point'], [0, 'mood', 'sidekick', 'idle'], [1, 'mood', 'team', 'shock']] }
        ]
      }
    },
    {
      id: 'romance', map: 'wedding', name: 'Scene 2: The Leading Man', reason: 'We need one tall, handsome star. You are all short.', host: 'boney', boss: false, beside: ['noleader', 'gotit'],
      piece: { title: 'SCENE 2: THE LEADING MAN', how: 'Stand where you want to walk. Grab cake', go: 'Stack up! You are one tall film star! ACTION!' },
      arrive: [
        { dur: 2.8, card: { small: 'SCENE 2, TAKE 1', big: 'THE LEADING MAN', sub: 'Filmed at a real wedding, without asking' }, cam: 'wide', sfx: 'chime' },
        { who: 'guide', line: 'He is tall. Dashing. Three goblins in one coat.', dur: 3.4, do: [[0, 'mood', 'guide', 'point'], [1, 'pop', 'team', '?']] },
        { who: 'host', line: 'Walk in nicely and they won\'t notice one more guest.', dur: 3.6, do: [[0, 'mood', 'host', 'nod'], [0, 'mood', 'guide', 'idle']] },
        { who: 'sidekick', line: 'From here he\'s handsome. So I will stay HERE.', dur: 3.4, do: [[0, 'mood', 'sidekick', 'think'], [1.6, 'mood', 'team', 'ready']] }
      ],
      payoff: [
        { who: 'guide', line: 'The camera LOVES him! I am weeping!', dur: 3.2, cam: 'wide', do: [[0, 'mood', 'guide', 'sad'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'team', ['#ff8ab8', '#ffffff'], 70], [0, 'sfx', 'mend']] },
        { who: 'sidekick', line: 'The camera has some concerns. His knees giggled.', dur: 3.6, do: [[0, 'mood', 'sidekick', 'think'], [0, 'mood', 'team', 'idle']] },
        { who: 'host', line: 'Lovely couple. Was anyone going to pay for the cake?', dur: 3.6, do: [[0, 'mood', 'host', 'look'], [1.4, 'mood', 'guide', 'shiver']] }
      ],
      after: {
        things: { can: { is: 'reelcan', at: [1.1, .4] } },
        shots: [
          { who: 'guide', line: 'Two scenes! Now the duel. Our hero meets... someone.', dur: 3.8, cam: { on: ['guide', 'can'] }, do: [[0, 'mood', 'guide', 'think']] },
          { who: 'sidekick', line: 'A knight phoned. He says HE should be the monster.', dur: 3.6, do: [[0, 'mood', 'sidekick', 'point'], [0, 'pop', 'sidekick', '!'], [0, 'sfx', 'pop']] },
          { who: 'guide', line: 'Is he big? Is he loud? Is he FREE?', dur: 3.2, do: [[0, 'mood', 'guide', 'cheer'], [0, 'mood', 'sidekick', 'idle']] },
          { who: 'sidekick', line: 'Very, very, and he brought his own dessert.', dur: 3.4, do: [[0, 'mood', 'guide', 'point'], [1, 'mood', 'team', 'ready']] }
        ]
      }
    },
    {
      id: 'duel', map: 'river_market', name: 'Scene 3: The Audition', reason: 'A knight wants the monster part. Loudly.', host: 'plum', beside: ['noleader', 'gotit'],
      arrive: [
        { dur: 2.8, card: { small: 'SCENE 3, TAKE 1', big: 'THE AUDITION', sub: 'On location, up a tree' }, cam: 'wide', sfx: 'chime' },
        { who: 'host', line: 'Sir Bloat? Up top, on his pie barge. Rehearsing.', dur: 3.4, do: [[0, 'mood', 'host', 'point']] },
        { who: 'host', line: 'He has been rehearsing at my customers since noon.', dur: 3.4, do: [[0, 'mood', 'host', 'angry']] },
        { who: 'guide', line: 'Climb up and give him the duel of his life. On film!', dur: 3.8, do: [[0, 'mood', 'guide', 'cheer'], [0, 'mood', 'host', 'idle'], [1.4, 'mood', 'team', 'ready']] }
      ],
      intro: { actors: { guide: [-.4, .2], sidekick: [1, -.2], team: [-1.9, -.5] }, shots: [
        { who: 'guide', line: 'Big reactions, darlings! If it hurts, hurt LOUDLY.', dur: 3.4, do: [[0, 'mood', 'guide', 'point']] },
        { who: 'sidekick', line: '*whirr* Speed. Sound. PIE!', dur: 2.8, do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'guide', 'idle'], [.8, 'mood', 'team', 'ready']] }
      ] },
      payoff: [
        { who: 'guide', line: 'He exploded! In one take! I could kiss him!', dur: 3.4, cam: 'wide', do: [[0, 'mood', 'guide', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'guide', ['#ffd878', '#ff8a8a', '#ffffff'], 80], [0, 'sfx', 'boom']] },
        { who: 'host', line: 'I have pie on every lantern. I want a credit.', dur: 3.4, do: [[0, 'mood', 'host', 'angry'], [0, 'mood', 'team', 'idle']] },
        { who: 'sidekick', line: 'Lovely duel. Still no monster for the big finish.', dur: 3.6, do: [[0, 'mood', 'sidekick', 'think'], [0, 'mood', 'host', 'idle'], [0, 'mood', 'guide', 'think']] }
      ],
      after: {
        things: { city: { is: 'city', at: [1, 2.6], scale: .8 } },
        actors: { guide: [-1.6, .2], sidekick: [2.6, -.4], team: [-3, -.5] },
        shots: [
          { who: 'guide', line: 'The big finish: a GIANT tramples my cardboard city.', dur: 3.6, cam: { on: ['guide', 'city'] }, do: [[0, 'mood', 'guide', 'point']] },
          { who: 'sidekick', line: 'With what giant? Our giant went home.', dur: 3.2, do: [[0, 'mood', 'sidekick', 'sad']] },
          { who: 'guide', line: 'I have borrowed one. Old. Very quiet. Mostly bones.', dur: 3.8, do: [[0, 'mood', 'guide', 'nod'], [0, 'mood', 'sidekick', 'shock'], [1, 'mood', 'team', 'shock']] },
          { who: 'guide', line: 'You will be wearing him. Coats off!', dur: 3, do: [[0, 'mood', 'guide', 'point'], [.6, 'mood', 'team', 'ready'], [.6, 'sfx', 'fanfare']] }
        ]
      }
    },
    {
      id: 'smash', map: 'boneyard', name: 'Scene 4: Giant Smash', reason: 'The big finish. One giant, borrowed.', host: 'mags', boss: false, beside: ['noleader', 'gotit'],
      piece: { title: 'SCENE 4: GIANT SMASH', how: 'BONK left or right to punch. ROLL to chomp!', go: 'You are the giant! Smash those prop carts!' },
      arrive: {
        things: { city: { is: 'city', at: [2.6, 1.8], scale: .7 } },
        shots: [
          { dur: 2.8, card: { small: 'SCENE 4, TAKE 1', big: 'GIANT SMASH', sub: 'No refunds on borrowed gods' }, cam: 'wide', sfx: 'boom' },
          { who: 'host', line: 'He\'s asleep. Climb on his head and he\'ll do the rest.', dur: 3.6, do: [[0, 'mood', 'host', 'point']] },
          { who: 'guide', line: 'Smash like you mean it. Then smash like you don\'t.', dur: 3.6, do: [[0, 'mood', 'guide', 'cheer'], [0, 'mood', 'host', 'idle']] },
          { who: 'sidekick', line: 'My wide lens. Nobody blink.', dur: 2.8, do: [[0, 'mood', 'sidekick', 'ready'], [0, 'mood', 'guide', 'idle'], [1, 'mood', 'team', 'ready']] }
        ]
      },
      payoff: [
        { who: 'guide', line: 'CUT! Magnificent! We have a movie!', dur: 3.2, cam: 'wide', do: [[0, 'mood', 'guide', 'dance'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'guide', ['#ffd23d', '#8aff6a', '#ff8ab8'], 90], [0, 'sfx', 'fanfare']] },
        { who: 'host', line: 'Careful with the racket. There are volcanoes about.', dur: 3.6, do: [[0, 'mood', 'host', 'think'], [0, 'mood', 'guide', 'idle'], [0, 'mood', 'team', 'idle'], [1.6, 'shake', .14, 1], [1.6, 'sfx', 'boom']] },
        { who: 'sidekick', line: 'Did... did the ground just say "ahem"?', dur: 3.2, do: [[0, 'mood', 'sidekick', 'shock'], [0, 'pop', 'team', '!'], [0, 'shake', .1, .8]] }
      ],
      after: {
        things: { poster: { is: 'posterA', at: [1.4, 1] } },
        shots: [
          { who: 'guide', line: 'The premiere! Red carpet! Everyone we ever annoyed!', dur: 3.8, cam: { on: ['guide', 'poster'] }, sfx: 'fanfare', do: [[0, 'mood', 'guide', 'cheer']] },
          { who: 'sidekick', line: 'Something very big and very hot has bought a ticket.', dur: 3.8, do: [[0, 'mood', 'sidekick', 'shiver'], [0, 'mood', 'guide', 'idle'], [0, 'shake', .12, 1.2], [0, 'sfx', 'boom']] },
          { who: 'guide', line: 'Then he can sit at the back like everyone else.', dur: 3.6, do: [[0, 'mood', 'guide', 'think'], [1.4, 'mood', 'team', 'ready']] }
        ]
      }
    }
  ],

  finale: {
    boss: 'titan', way: 'cannon', name: 'The Premiere', line: 'A REAL monster has turned up.', cheer: 'AND... CUT!',
    // the fight speaks as this story's monster
    say: { 'Warm... somebody... keep it... warm...': 'Did you... get all that... on film?', 'The fire settles down': 'What a take!' },
    intro: {
      actors: { magma: [.6, 2.6], guide: [-1.2, -.4], sidekick: [-.2, -1.4], team: [-2.5, -1.4] },
      shots: [
        { who: 'magma', line: 'I HEARD THERE WAS A PART.', dur: 3.4, cam: { on: ['magma'], pitch: .06 }, sfx: 'boom', do: [[0, 'mood', 'magma', 'cheer'], [0, 'shake', .18, 1.2], [0, 'burst', 'magma', ['#ff7a2a', '#ffd23d'], 120]] },
        { who: 'guide', line: 'A real one. Oh, he is PERFECT. Lens, are we on?', dur: 3.6, do: [[0, 'mood', 'guide', 'cheer'], [0, 'mood', 'magma', 'idle']] },
        { who: 'sidekick', line: '*whirr* We are on. We are also slightly ON FIRE.', dur: 3.4, do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'guide', 'idle']] },
        { who: 'guide', line: 'Stunt goblins! Give me the best ending ever filmed!', dur: 3.6, do: [[0, 'mood', 'guide', 'point'], [0, 'mood', 'magma', 'angry'], [1, 'mood', 'team', 'ready'], [1, 'sfx', 'fanfare']] }
      ]
    }
  },

  ending: {
    on: 'cinema',
    actors: { reel: [-2.4, 0], lens: [-.6, -.8], team: [-4.4, -.6], magma: [3.4, .6], rex: [1.2, -.4], nigel: [-5.6, 2], boney: [5.6, 1.6], plum: [-4, 3], mags: [4.2, 3.2] },
    things: {
      screen: { is: 'screen', at: [0, 7] }, thumb: { is: 'picThumb', at: [0, 7], hidden: true }, stars: { is: 'picStar', at: [0, 7], hidden: true }, boom: { is: 'picBoom', at: [0, 7], hidden: true },
      lamp: { is: 'spot', at: [-7, -.5], yaw: .7 }, lamp2: { is: 'spot', at: [7, -.5], yaw: -.7 }
    },
    shots: [
      { dur: 3.4, card: { small: 'TONIGHT, ONE NIGHT ONLY', big: 'THE PREMIERE', sub: 'Please do not feed the volcano' }, cam: { pos: [0, 4.6, -12], look: [0, 3, 7], pos2: [0, 3.8, -9] }, sfx: 'fanfare', do: [[0, 'hide', 'rex']] },
      { who: 'reel', line: 'Silence, darlings. Art is about to happen.', dur: 3.2, cam: { on: ['reel', 'team', 'lens'] }, do: [[0, 'mood', 'reel', 'hush'], [0, 'light', 1.1, 1.5], [1.6, 'sfx', 'clang']] },
      { dur: 3.4, cam: { pos: [0, 3.6, -8], look: [0, 3.4, 7] }, card: { small: 'FROM SCENE ONE', big: 'THE THUMB', sub: 'Critics call it "very close up"' }, sfx: 'whoosh', do: [[0, 'show', 'thumb'], [0, 'mood', 'reel', 'idle'], [2, 'pop', 'nigel', '?']] },
      { dur: 3.4, cam: { pos: [-1, 3.4, -8], look: [0, 3.4, 7] }, card: { small: 'INTRODUCING', big: 'THE STUNT GOBLINS', sub: 'Doing all of their own screaming' }, sfx: 'chime', do: [[0, 'hide', 'thumb'], [0, 'show', 'stars'], [.3, 'mood', 'team', 'cheer'], [1, 'pop', 'boney', 'heart'], [1.3, 'pop', 'plum', 'heart']] },
      { dur: 3.4, cam: { pos: [1, 3.4, -8], look: [0, 3.4, 7] }, card: { small: 'AND AS HIMSELF', big: 'PYROKLAST', sub: 'A star is born, at 900 degrees' }, sfx: 'boom', do: [[0, 'hide', 'stars'], [0, 'show', 'boom'], [0, 'shake', .14, 1], [.6, 'mood', 'magma', 'cheer'], [.6, 'burst', 'magma', ['#ff7a2a', '#ffd23d'], 100]] },
      { who: 'magma', line: 'DID I GET THE PART?', dur: 3, cam: { on: ['magma', 'reel'], pitch: .08 }, do: [[0, 'face', 'magma', 'reel'], [0, 'mood', 'magma', 'look'], [0, 'pop', 'magma', '?'], [0, 'light', 2, 1]] },
      { who: 'reel', line: 'Darling. You ARE the sequel.', dur: 3.2, cam: { on: ['reel', 'magma'] }, do: [[0, 'face', 'reel', 'magma'], [0, 'mood', 'reel', 'cheer'], [1, 'mood', 'magma', 'dance'], [1, 'sfx', 'mend'], [1, 'burst', [0, 5, 4], ['#ffd23d', '#ff8ab8', '#8ae8ff'], 120]] },
      { who: 'rex', line: 'I cried. I will wear the suit in part two.', dur: 3.4, cam: { on: ['rex', 'reel'] }, do: [[0, 'show', 'rex'], [0, 'mood', 'rex', 'sad'], [0, 'mood', 'magma', 'idle'], [1.6, 'mood', 'rex', 'cheer'], [1.6, 'pop', 'rex', 'heart']] },
      { who: 'lens', line: 'Small note. I had the lens cap on. ...JOKING.', dur: 4, cam: { on: ['lens', 'reel', 'team'] }, do: [[0, 'mood', 'lens', 'think'], [.8, 'mood', 'reel', 'shock'], [.8, 'mood', 'team', 'shock'], [.8, 'sfx', 'sad'], [2.6, 'mood', 'lens', 'dance'], [2.6, 'mood', 'reel', 'angry'], [2.6, 'sfx', 'pop']] },
      { dur: 4.4, card: { small: 'THE END', big: 'THAT IS A WRAP', sub: 'No goblins were flattened. Much.' }, cam: { pos: [0, 4, -12], look: [0, 3.6, 6], pos2: [0, 4.6, -14] }, sfx: 'fanfare', do: [[0, 'mood', 'team', 'dance'], [0, 'mood', 'reel', 'bow'], [0, 'mood', 'lens', 'dance'], [0, 'mood', 'magma', 'wave'], [0, 'mood', 'rex', 'wave'], [.4, 'burst', [-4, 5, 3], ['#ffd23d', '#ff5a8a'], 90], [1.4, 'burst', [4, 5, 3], ['#8aff6a', '#8ae8ff'], 90], [2.4, 'burst', [0, 6, 4], ['#ffffff', '#ffd23d'], 90]] }
    ]
  }
};
