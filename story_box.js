// TRAPPED IN THE BOX: Gran's old board game pulls the players in, and only finishing it lets them out. A painted
// playing piece has been stuck inside since the last game; he is the one who tore out the page with the way out.
// The format is at the top of tales.js. Pure data and block builders.

/* ---------- things ---------- */
const PAINT = ['#e84a5a', '#ffd23d', '#4a9ae8', '#5ac86a'];
// a die centred on (x, y, z), pips on the four faces that can be seen
function cube(b, x, y, z, s, c = '#f4f0e4', pip = '#2a1a3a') {
  b(x, y, z, s, s, s, c);
  const d = s * .26, p = s * .14, f = s / 2 + .01;
  for (const [i, j] of [[-1, 1], [0, 0], [1, -1]]) b(x + i * d, y + j * d, z + f, p, p, .02, pip);                 // three in front
  for (const [i, j] of [[-1, -1], [1, 1]]) b(x + i * d, y + f, z + j * d, p, .02, p, pip);                          // two on top
  for (const side of [-1, 1]) for (const [i, j] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) b(x + side * f, y + j * d, z + i * d, .02, p, p, pip);
}
const table = (b) => {
  b(0, .86, 0, 2.9, .14, 1.9, '#8a5a3a', 'wood');
  for (const x of [-1.25, 1.25]) for (const z of [-.75, .75]) b(x, .4, z, .18, .8, .18, '#6a4228', 'wood');
};
// the game itself, open on top of the table
const boardbox = (b, g) => {
  b(0, 1.04, 0, 2.2, .24, 1.5, '#5a2a6a', 'wood');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) b(-.91 + i * .26, 1.17, -.52 + j * .26, .25, .03, .25, (i + j) % 2 ? '#f4ecd8' : PAINT[(i + j * 3) % 4]);
  g(.91, 1.2, -.52, .2, .03, .2, '#ffd23d');
  for (const [x, z, c] of [[-.6, .25, '#e84a5a'], [-.3, .42, '#4a9ae8']]) { b(x, 1.28, z, .12, .2, .1, c, 'wood'); b(x, 1.43, z, .12, .11, .11, c, 'wood'); }
};
const lid = (b, g) => {
  b(0, 0, 0, 2.34, .16, 1.62, '#c8346a', 'wood'); b(0, .1, 0, 2, .05, 1.3, '#2a1440');
  g(0, .14, 0, .5, .03, .5, '#ffd23d', 'plain', 0, .785); g(0, .14, 0, .5, .03, .5, '#ffd23d');
  for (const x of [-.75, .75]) g(x, .14, 0, .2, .03, .2, '#8ae8ff', 'plain', 0, .785);
};
const lamp = (b, g) => { b(0, 1.2, 0, .12, 2.4, .12, '#3a3048', 'metal'); g(0, 2.6, 0, .9, .6, .9, '#ffd98a'); b(0, 2.98, 0, .6, .2, .6, '#c8346a', 'cloth'); };
const die = (b) => cube(b, 0, .2, 0, .4);
const bigdie = (b) => cube(b, 0, 1.2, 0, 2.4);
// the inside of the box: a floor of squares, far bigger than the room was
const squares = (b, g) => {
  for (let i = -9; i <= 9; i++) for (let j = -6; j <= 5; j++) b(i * 1.5, .03, j * 1.5, 1.48, .06, 1.48, (i + j) & 1 ? '#f4ecd8' : PAINT[((i * 3 + j) % 4 + 4) % 4], 'cloth');
  // the walls of the box, which shut the attic away
  b(0, 5.5, -8.8, 30, 11, .4, '#4a2058', 'wood'); b(0, 11.2, -8.8, 30, .5, .8, '#c8346a', 'wood');
  for (const s of [-1, 1]) { b(s * 13.4, 5.5, -2, .5, 11, 14, '#5a2a6a', 'wood'); b(s * 13.4, 11.2, -2, .9, .5, 14, '#c8346a', 'wood'); }
  for (let i = -5; i <= 5; i++) g(i * 2.2, 6.6 + (i & 1) * .9, -8.55, .46, .46, .08, i % 2 ? '#8ae8ff' : '#ffd23d', 'plain', 0, 0, .785);
};
const ladder = (b) => {
  for (const s of [-.75, .75]) b(s, 4.5, 0, .24, 9, .24, '#c88a4a', 'wood');
  for (let i = 0; i < 13; i++) b(0, .5 + i * .66, 0, 1.6, .14, .18, '#e8b06a', 'wood');
};
const snake = (b, g) => {
  let x = 0;
  for (let i = 0; i < 12; i++) { x = Math.sin(i * .9) * .8; b(x, .5 + i * .55, 0, .7, .6, .5, i % 2 ? '#5ac86a' : '#3a9a5a', 'scale'); }
  b(x, 7.3, .1, 1.1, .8, .8, '#5ac86a', 'scale'); for (const s of [-.28, .28]) g(x + s, 7.45, .52, .2, .24, .04, '#fff27a'); b(x, 7, .66, .12, .06, .42, '#e84a5a');
};
const dicetower = (b) => { cube(b, 0, .9, 0, 1.8, '#f4f0e4'); cube(b, .25, 2.45, 0, 1.3, '#e8c8ff'); cube(b, -.1, 3.6, 0, 1, '#ffd8a0'); cube(b, .1, 4.45, 0, .7, '#c8e8ff'); };
const house = (b) => {                                                          // a house of cards
  const card = (x, y, rz) => { b(x, y, 0, .08, 1.5, 1.1, '#f4f4f4', 'plain', 0, 0, rz); b(x, y, .57, .09, .4, .02, '#e84a5a', 'plain', 0, 0, rz); };
  for (const x of [-1.2, 0, 1.2]) { card(x - .32, .7, -.42); card(x + .32, .7, .42); }
  b(-.6, 1.45, 0, 1.3, .07, 1.1, '#f4f4f4'); b(.6, 1.45, 0, 1.3, .07, 1.1, '#f4f4f4'); card(-.32, 2.2, -.42); card(.32, 2.2, .42);
};
// a scrap torn off page nine
const scrap = (b, g) => {
  g(0, 0, 0, .8, 1, .04, '#fff2c8');
  for (let i = 0; i < 4; i++) b(-.05, .3 - i * .18, .04, .56 - (i % 2) * .16, .06, .02, '#5a3a4a');
  for (const [x, y] of [[-.34, -.5], [-.12, -.56], [.14, -.49], [.33, -.55]]) g(x, y, 0, .16, .12, .04, '#fff2c8', 'plain', 0, 0, .6);
};
const mytoken = (b) => { b(0, .06, 0, .8, .12, .8, '#2a1c3a'); b(0, .42, 0, .5, .6, .36, '#8aff6a', 'wood'); b(0, .92, 0, .42, .4, .4, '#8aff6a', 'wood'); };
const goal = (b, g) => {
  b(0, .08, 0, 2.6, .16, 2.6, '#ffd23d', 'metal'); g(0, .18, 0, 1.6, .04, 1.6, '#fff2a8', 'plain', 0, .785); g(0, .18, 0, 1.6, .04, 1.6, '#fff2a8');
  for (const x of [-1.4, 1.4]) { b(x, 1.5, -1.2, .16, 3, .16, '#f4ecd8', 'wood'); g(x + .38, 2.7, -1.2, .6, .4, .05, '#ff5a8a'); }
};
const stuck = (b) => { b(0, .1, 0, 1, .2, 1, '#e84a5a', 'cloth'); b(0, .24, .22, .5, .08, .12, '#f4ecd8'); b(-.2, .24, -.12, .12, .08, .5, '#3a9a5a', 'scale', 0, .5); b(.12, .24, -.2, .12, .08, .4, '#3a9a5a', 'scale', 0, -.6); };
const five = (b, g) => { b(0, .1, 0, 1, .2, 1, '#ffd23d', 'metal'); b(0, .9, 0, .12, 1.5, .12, '#f4ecd8', 'wood'); g(.36, 1.4, 0, .62, .46, .05, '#8aff6a'); };

/* ---------- who ---------- */
const INK = '#1a0f1f';
const eyes = (x = .12, y = 0, z = 0) => [[-x, y, z, .11, .13, .03, '#fff6e8'], [x, y, z, .11, .13, .03, '#fff6e8'], [-x + .01, y - .01, z + .02, .06, .08, .02, INK], [x - .01, y - .01, z + .02, .06, .08, .02, INK]];
const RED = '#d8543a', DARK = '#a83a2a', BARE = '#c8a878';
const peg = {
  name: 'Peg', vo: [240, 8, 'triangle'], ink: '#ff9a7a', size: 1.05, tall: .2,
  rig: {
    legs: [[0, -.26, 0, .2, .3, .24, DARK, 'wood']],
    body: [[0, -.02, 0, .62, .5, .42, RED, 'wood'], [0, -.25, 0, .72, .12, .5, DARK, 'wood'], [0, .25, 0, .4, .1, .36, DARK, 'wood'], [.17, .04, .215, .18, .15, .01, BARE, 'wood'], [-.2, -.14, .215, .1, .08, .01, BARE, 'wood']],
    head: [[0, 0, 0, .54, .46, .48, RED, 'wood'], [0, .27, 0, .38, .1, .34, RED, 'wood'], [-.17, .15, .245, .15, .1, .01, BARE, 'wood'], [0, -.2, 0, .3, .1, .3, DARK, 'wood']],
    eyes: eyes(),
    armL: [[-.04, -.12, 0, .2, .36, .24, RED, 'wood']], armR: [[.04, -.12, 0, .2, .36, .24, RED, 'wood']]
  }
};
const IVORY = '#f4f0e4';
const dot = {
  name: 'Dot', vo: [820, 14, 'square'], ink: '#fff6a0', size: .82, tall: .2,
  rig: {
    legs: [[0, -.08, 0, .11, .62, .11, '#e8b030'], [0, -.36, .07, .22, .08, .28, '#e8b030']],
    head: [[0, -.1, 0, .8, .8, .8, IVORY], [0, -.32, .41, .24, .07, .02, '#c8304a'], [-.2, .31, -.18, .13, .02, .13, INK], [.2, .31, .18, .13, .02, .13, INK], [-.41, .06, .16, .02, .13, .13, INK], [-.41, -.26, -.16, .02, .13, .13, INK], [.41, -.1, 0, .02, .13, .13, INK]],
    eyes: eyes(.18, 0, .15),
    armL: [[-.14, -.16, 0, .12, .34, .12, IVORY], [-.14, -.36, 0, .17, .14, .17, IVORY]], armR: [[.14, -.16, 0, .12, .34, .12, IVORY], [.14, -.36, 0, .17, .14, .17, IVORY]]
  }
};
const tallyho = {
  name: 'Madam Tallyho', vo: [430, 10, 'sawtooth'], ink: '#ff8ad0', size: 1.6, tall: .75,
  rig: {
    body: [[0, -.3, 0, 1.06, .5, .8, '#5a2070', 'cloth'], [0, -.52, 0, 1.22, .12, .92, '#ffd23d', 'metal'], [0, .1, 0, .64, .46, .46, '#8a3aa8', 'cloth'], [0, .1, .24, .14, .42, .02, '#ffd23d', 'metal'], [0, .36, -.14, .8, .24, .14, '#c8346a', 'cloth']],
    head: [[0, 0, 0, .56, .5, .48, '#e8c0e0'], [0, .29, -.05, .66, .18, .6, '#2a1040', 'fur'], [0, .42, 0, .84, .07, .76, '#c8346a', 'cloth'], [0, .68, 0, .48, .48, .44, '#c8346a', 'cloth'], [0, .5, .235, .5, .1, .02, '#ffd23d', 'metal'], [.14, .05, .245, .21, .21, .01, '#ffd23d', 'metal'], [0, -.13, .245, .22, .07, .02, '#c8145a']],
    eyes: [[-.13, 0, 0, .11, .09, .03, '#fff2a8'], [.14, 0, 0, .11, .09, .03, '#fff2a8'], [-.12, 0, .02, .05, .07, .02, INK], [.13, 0, .02, .05, .07, .02, INK]],
    armL: [[-.1, -.08, 0, .2, .3, .22, '#8a3aa8', 'cloth'], [-.1, -.34, 0, .15, .28, .17, '#f4f0e8', 'cloth']], armR: [[.1, -.08, 0, .2, .3, .22, '#8a3aa8', 'cloth'], [.1, -.34, 0, .15, .28, .17, '#f4f0e8', 'cloth']]
  }
};

/* ---------- Gran's attic, and what is under its floor ---------- */
function attic(b, g) {
  for (let i = -12; i <= 12; i++) b(i * 1.1, -.45, -3, 1.06, .9, 22, i % 2 ? '#7a5236' : '#6e4a30', 'wood');
  b(0, 3.4, -11, 30, 7.4, .6, '#4a3450', 'wood');
  // the window, and the rain behind it
  b(-5.6, 3.3, -10.6, 3.4, 2.9, .16, '#8a6a4a', 'wood'); g(-5.6, 3.3, -10.5, 2.9, 2.4, .08, '#3a5a8a'); b(-5.6, 3.3, -10.42, .14, 2.4, .08, '#8a6a4a', 'wood'); b(-5.6, 3.3, -10.42, 2.9, .14, .08, '#8a6a4a', 'wood');
  for (let i = 0; i < 16; i++) g(-6.9 + (i * 7 % 13) * .2, 2.2 + (i * 5 % 11) * .2, -10.4, .04, .22, .02, '#bfe0ff');
  for (const [x, y] of [[4.2, 0], [5.8, 0], [4.9, 1.4]]) b(x, y + .7, -9.6, 1.5, 1.4, 1.3, '#a8784a', 'wood');
  b(8.6, 2, -9.8, 2.4, 4, 1, '#5a3a2a', 'wood'); for (let i = 0; i < 12; i++) b(7.8 + (i % 4) * .52, .9 + Math.floor(i / 4) * 1.2, -9.2, .36, .7, .3, PAINT[(i * 3) % 4], 'cloth');
}
// the last square: the far end of the board, the lid of the box high overhead
function lastSquare(b, g) {
  for (let i = -9; i <= 9; i++) for (let j = -11; j <= 5; j++) b(i * 1.5, .03, j * 1.5, 1.48, .06, 1.48, (i + j) & 1 ? '#f4ecd8' : PAINT[((i * 3 + j) % 4 + 4) % 4], 'cloth');
  for (const s of [-1, 1]) { b(s * 14, 4, -6, 1.2, 8, 24, '#5a2a6a', 'wood'); b(s * 14, 8.2, -6, 1.6, .5, 24, '#c8346a', 'wood'); }
  b(0, 4, -17, 29, 8, 1, '#4a2058', 'wood'); for (let i = -5; i <= 5; i++) g(i * 2.4, 6.4, -16.4, .5, .5, .1, '#ffd23d', 'plain', 0, 0, .785);
  for (const [x, z] of [[-8, -8], [8.5, -9]]) cube(b, x, 1.1, z, 2.2);
}

/* ---------- camp: the inside of the lid ---------- */
const SKIES = [['#140a28', '#3a1c58'], ['#1e1040', '#5a2a6a'], ['#2a1a54', '#8a3a70'], ['#4a2a68', '#d86a6a'], ['#6a5aa8', '#ffc890'], ['#7ab8f0', '#ffe8c0']];
const camp = {
  sky: n => SKIES[Math.min(n, SKIES.length - 1)],
  stars: n => n < 3,
  light: n => ({ hemi: ['#d0c0ff', '#4a3458', 2.1 + n * .1], sun: ['#ffe0c0', 1.1 + n * .12] }),
  ground: null,
  build(b, g, n) {
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 8; j++) b(i * 1.6, -.5, j * 1.6, 1.58, 1, 1.58, (i + j) & 1 ? '#2a6a4a' : '#24583e', 'cloth');
    // the printed track the pieces walk
    for (let i = 0; i < 9; i++) b(i % 2 ? .3 : -.3, .03, -5.4 + i * 1.3, 1.1, .06, 1.1, PAINT[i % 4]);
    b(0, 2.2, -16, 36, 4.4, 1, '#5a2a6a', 'wood'); b(0, 4.6, -16, 37, .5, 1.6, '#c8346a', 'wood');
    for (const s of [-1, 1]) b(s * 18, 2.2, -4, 1, 4.4, 25, '#5a2a6a', 'wood');
    cube(b, -10.5, 1.2, -12.5, 2.4); cube(b, 12, .9, -5, 1.8, '#ffd8a0'); cube(b, 12.3, 2.3, -5, 1, '#c8e8ff');
    for (const x of [-4.5, 5.5]) { b(x, 1.2, -13, .1, 2.4, 1.6, '#f4f4f4', 'plain', 0, 1.2); b(x, 1.2, -13, .11, .7, .5, '#e84a5a', 'plain', 0, 1.2); }
    // page nine, pinned back together scrap by scrap
    b(-3.4, 1.7, -3.6, 1.9, 2.3, .14, '#8a5a3a', 'wood'); b(-3.4, .3, -3.6, .2, .6, .2, '#6a4228', 'wood');
    for (let i = 0; i < 4; i++) { const x = -3.83 + (i % 2) * .86, y = 2.22 - Math.floor(i / 2) * 1.02; if (i < n) { g(x, y, -3.5, .8, .96, .04, '#fff2c8'); for (let k = 0; k < 3; k++) b(x, y + .22 - k * .2, -3.47, .5, .06, .02, '#5a3a4a'); } else b(x, y, -3.51, .76, .92, .02, '#5a3a2a'); }
    for (let i = 0; i < 14; i++) g(-15 + i * 2.3, 4.05, -15.4, .24, .24, .1, i % 2 ? '#ffd23d' : '#8ae8ff');
  },
  hello: { peg: 'Your move. No hurry. I have had years.', host: 'I got off my square! Look at me, somewhere else!' }
};

export default {
  id: 'box',
  title: 'Trapped in the Box',
  hook: 'Gran\'s old board game pulled you in. Finish it to get out.',
  card: { colors: ['#2a1440', '#2a6a4a', '#ff8ad0'], art: [[9, 3, 30, 3, '#c8346a'], [8, 6, 32, 1, '#8a1c4a'], [21, 2, 6, 1, '#ffd23d'], [11, 14, 26, 5, '#5a2a6a'], [12, 13, 4, 1, '#e84a5a'], [16, 13, 4, 1, '#f4ecd8'], [20, 13, 4, 1, '#4a9ae8'], [24, 13, 4, 1, '#f4ecd8'], [28, 13, 4, 1, '#5ac86a'], [32, 13, 4, 1, '#f4ecd8'], [22, 8, 4, 4, '#f4f0e4'], [23, 9, 1, 1, '#2a1a3a'], [24, 10, 1, 1, '#2a1a3a'], [16, 10, 2, 3, '#8aff6a'], [31, 10, 2, 3, '#ffd23d']] },
  count: 'squares',
  campName: 'The Box Lid',
  guide: 'peg', sidekick: 'dot',
  cast: {
    peg, dot, tallyho,
    pip: { resident: 'game_ladders' }, marbella: { resident: 'game_marbles' }, pawn: { resident: 'chess' }, dotty: { resident: 'game_dice' }
  },
  props: { lamp, table, boardbox, lid, die, bigdie, squares, ladder, snake, dicetower, house, scrap, mytoken, goal, stuck, five },
  sets: {
    attic: { sky: ['#14101c', '#2a1c30'], ground: null, light: { hemi: ['#c8b8e8', '#4a3040', 1.8], sun: ['#ffd8a8', 1.2] }, build: attic },
    last: { sky: ['#140a28', '#5a2a6a'], ground: null, stars: true, light: { hemi: ['#d0c0ff', '#4a3458', 2], sun: ['#ffe0c0', 1.2] }, build: lastSquare }
  },
  camp,
  // what the reused boards and bosses say, in this story's words
  say: {
    'THE SUPPER DRUM': 'THE BIG DRUM',
    'Is there room at supper?': 'Must I give the page back?',
    'I will come. Nobody ends anything without telling me.': 'Very well. But somebody tells me FIRST.'
  },

  opening: {
    on: 'attic',
    actors: { team: [-2.1, -.4], peg: [1.7, .4], dot: [2.9, -.3], tallyho: [.2, 4.6] },
    things: {
      lamp: { is: 'lamp', at: [-3.4, 2] }, table: { is: 'table', at: [0, 1.2] }, game: { is: 'boardbox', at: [0, 1.2] }, lid: { is: 'lid', at: [0, 1.39, 1.2] }, die: { is: 'die', at: [1, .93, .5] },
      floor: { is: 'squares', at: [0, 0], hidden: true }, ladder: { is: 'ladder', at: [-5.4, 5.5], hidden: true, scale: .05 },
      snake: { is: 'snake', at: [5.6, 5], hidden: true, scale: .05 }, tower: { is: 'dicetower', at: [-9, 7.5], hidden: true, scale: .05 }, house: { is: 'house', at: [8.6, 7], hidden: true, scale: .05 }
    },
    shots: [
      { dur: 3.6, card: { small: 'AN ADVENTURE', big: 'TRAPPED IN THE BOX', sub: 'It began one rainy Friday' }, sfx: 'chime', cam: { pos: [-2, 3.6, -9], look: [-1, 1.6, 2], pos2: [-.4, 3, -7] }, do: [[0, 'hide', 'peg'], [0, 'hide', 'dot'], [0, 'hide', 'tallyho']] },
      { who: 'team', line: 'Gran\'s old game! The box says DO NOT SHAKE.', dur: 3.4, cam: { on: ['team', 'game'], yaw: .25, pitch: .2 }, do: [[0, 'face', 'team', 'game'], [0, 'mood', 'team', 'look'], [1.8, 'pop', 'team', '?']] },
      {
        dur: 4, cam: { pos: [0, 3.6, -8], look: [0, 2.2, 1.2] },
        do: [[0, 'mood', 'team', 'dance'], [.3, 'shake', .1, 1.4], [.3, 'sfx', 'clang'], [1.2, 'move', 'lid', [2.6, 4.2, 1.6], 1], [1.2, 'spin', 'lid', 5], [1.3, 'sfx', 'boom'], [1.4, 'burst', [0, 1.6, 1.2], ['#ff8ad0', '#ffd23d', '#8ae8ff', '#8aff6a'], 140], [1.4, 'sky', ['#240a48', '#a83a90'], 1.2], [1.8, 'mood', 'team', 'shock'], [1.8, 'sfx', 'whoosh'], [2.4, 'move', 'team', [0, 3.6, 1.2], 1], [2.4, 'shake', .18, 1.2], [3.2, 'burst', [0, 2.6, 1.2], ['#ffffff', '#c8a8ff'], 90]]
      },
      {
        dur: 4.2, card: { small: 'DOWN, DOWN, DOWN', big: 'INSIDE', sub: 'The squares are bigger than you remember' }, cam: { pos: [0, 7.5, -12], look: [0, 1.4, 3], pos2: [0, 3.6, -10], look2: [0, 2, 3] },
        do: [[0, 'hide', 'lamp'], [0, 'hide', 'table'], [0, 'hide', 'game'], [0, 'hide', 'lid'], [0, 'hide', 'die'], [0, 'show', 'floor'], [0, 'move', 'team', [-1.6, 6, -.4], 0], [.1, 'move', 'team', [-1.6, 0, -.4], 1.1], [1.2, 'sfx', 'boom'], [1.2, 'shake', .16, .5], [1.2, 'mood', 'team', 'look'], [1.5, 'grow', 'ladder', 1, .8], [1.9, 'grow', 'snake', 1, .8], [2.3, 'grow', 'tower', 1.2, .8], [2.7, 'grow', 'house', 1.3, .8], [1.5, 'sfx', 'pop'], [2.3, 'sfx', 'pop']]
      },
      { who: 'peg', line: 'New pieces! Oh, how marvellous. Hello. Hello!', dur: 3.6, cam: { on: ['peg', 'team'], yaw: -.2 }, do: [[0, 'show', 'peg'], [0, 'mood', 'peg', 'wave'], [0, 'burst', 'peg', ['#ff9a7a', '#ffffff'], 40], [0, 'sfx', 'pop'], [0, 'face', 'team', 'peg']] },
      { who: 'dot', line: 'I\'m Dot! Roll to move. Roll to flee. Mainly roll.', dur: 3.6, cam: { on: ['dot', 'peg'], min: 3.4, yaw: .3 }, do: [[0, 'show', 'dot'], [0, 'mood', 'dot', 'cheer'], [0, 'burst', 'dot', ['#fff6a0', '#ffffff'], 40], [0, 'sfx', 'hop'], [0, 'mood', 'peg', 'idle'], [2.4, 'mood', 'dot', 'idle']] },
      { who: 'tallyho', line: 'Nobody leaves my box until the game is FINISHED.', dur: 4, cam: { on: ['tallyho', 'team'], pitch: .08, yaw: .12 }, sfx: 'boom', do: [[0, 'show', 'tallyho'], [0, 'burst', 'tallyho', ['#ff8ad0', '#c8a8ff'], 100], [0, 'shake', .14, .9], [0, 'sky', ['#12041e', '#6a1c60'], 1], [.3, 'mood', 'tallyho', 'point'], [.3, 'mood', 'team', 'shock'], [.3, 'mood', 'dot', 'shiver'], [.3, 'face', 'team', 'tallyho']] },
      { who: 'peg', line: 'Then we finish it. Square one is that way. Up.', dur: 3.8, cam: { on: ['peg', 'dot', 'team'] }, do: [[0, 'hide', 'tallyho'], [0, 'sky', ['#240a48', '#a83a90'], 1], [0, 'mood', 'peg', 'point'], [0, 'mood', 'dot', 'idle'], [1.6, 'mood', 'team', 'ready'], [1.6, 'sfx', 'fanfare']] }
    ]
  },

  chapters: [
    {
      id: 'ladders', map: 'game_ladders', name: 'Square One: The Ladders', reason: 'The first square. The way on is straight up.', host: 'pip', boss: false, beside: ['stuck', 'five'],
      arrive: {
        things: { snake: { is: 'snake', at: [2.6, 1.6], scale: .5 } },
        shots: [
          { dur: 2.8, card: { small: 'SQUARE ONE', big: 'THE LADDERS', sub: 'Nobody has got past square four' }, cam: 'wide', sfx: 'chime' },
          { who: 'host', line: 'I have been on square four since before Gran.', dur: 3.6, do: [[0, 'mood', 'host', 'sad']] },
          { who: 'host', line: 'Every time I climb, I meet HIM. Down I go.', dur: 3.6, cam: { on: ['host', 'snake'] }, do: [[0, 'face', 'host', 'snake'], [0, 'mood', 'host', 'point'], [0, 'mood', 'team', 'shock'], [0, 'sfx', 'whoosh']] },
          { who: 'sidekick', line: 'Four! I know that one. I have it on a side!', dur: 3.2, do: [[0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'host', 'idle'], [0, 'mood', 'team', 'idle']] },
          { who: 'guide', line: 'Up you go. Ladders are good. Snakes are rude.', dur: 3.4, do: [[0, 'mood', 'guide', 'point'], [0, 'mood', 'sidekick', 'idle'], [1.4, 'mood', 'team', 'ready']] }
        ]
      },
      payoff: {
        things: { scrap: { is: 'scrap', at: [1.35, 1.95, .2], hidden: true, scale: .2 } },
        shots: [
          { who: 'host', line: 'Square FIVE! You can see the whole box from here!', dur: 3.6, cam: 'wide', do: [[0, 'mood', 'host', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'host', ['#ffd23d', '#8aff6a', '#ff8ad0'], 70], [0, 'sfx', 'fanfare']] },
          { who: 'host', line: 'This was stuck under the top rung. It\'s torn.', dur: 3.4, cam: { on: ['scrap', 'host'] }, do: [[0, 'show', 'scrap'], [0, 'grow', 'scrap', 1, .5], [0, 'mood', 'host', 'think'], [0, 'mood', 'team', 'idle'], [0, 'sfx', 'pop']] },
          { who: 'guide', line: '"Page nine. TO LEAVE THE BOX..." and it stops.', dur: 3.8, do: [[0, 'mood', 'guide', 'think'], [1.6, 'pop', 'team', '?']] }
        ]
      },
      after: {
        actors: { guide: [-.4, 0], sidekick: [1.4, -.4], team: [-2.6, -.5], tallyho: [2.4, 2.6] },
        shots: [
          { who: 'sidekick', line: 'TO LEAVE THE BOX... what? What do we DO?', dur: 3.4, do: [[0, 'hide', 'tallyho'], [0, 'mood', 'sidekick', 'shock']] },
          { who: 'tallyho', line: 'Still playing, darlings? Marvellous. I love it.', dur: 3.6, cam: { on: ['tallyho', 'team'], pitch: .1 }, sfx: 'boom', do: [[0, 'show', 'tallyho'], [0, 'burst', 'tallyho', ['#ff8ad0', '#c8a8ff'], 80], [0, 'mood', 'tallyho', 'cheer'], [0, 'mood', 'team', 'shock'], [0, 'face', 'team', 'tallyho']] },
          { who: 'tallyho', line: 'Lose a turn, win a turn, round and round. Forever!', dur: 3.6, do: [[0, 'mood', 'tallyho', 'dance']] },
          { who: 'guide', line: 'We find the rest of that page. Marbles next.', dur: 3.6, do: [[0, 'hide', 'tallyho'], [0, 'mood', 'guide', 'point'], [0, 'mood', 'sidekick', 'idle'], [1.2, 'mood', 'team', 'ready']] }
        ]
      }
    },
    {
      id: 'marbles', map: 'game_marbles', name: 'The Marble Run', reason: 'A frog with a racket holds the next square.', host: 'marbella',
      arrive: [
        { dur: 2.8, card: { small: 'SQUARE TWO', big: 'THE MARBLE RUN', sub: 'Mind your ankles' }, cam: 'wide', sfx: 'clang' },
        { who: 'host', line: 'Nobody has had a turn since the game stopped.', dur: 3.4, do: [[0, 'mood', 'host', 'angry']] },
        { who: 'host', line: 'Lord Ricochet bats every marble straight back!', dur: 3.6, do: [[0, 'mood', 'host', 'point'], [1, 'mood', 'team', 'shock']] },
        { who: 'sidekick', line: 'Then we serve him. I mean REALLY serve him.', dur: 3.2, do: [[0, 'mood', 'sidekick', 'angry'], [0, 'mood', 'host', 'idle'], [1, 'mood', 'team', 'ready']] }
      ],
      intro: { actors: { sidekick: [.9, 0], guide: [-.4, .2], team: [-1.8, -.5] }, shots: [
        { who: 'guide', line: 'He plays for points. So take them off him.', dur: 3.2, do: [[0, 'mood', 'guide', 'point']] },
        { who: 'sidekick', line: 'That frog has a LANCE as well. Why a lance?', dur: 3.2, do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'guide', 'idle'], [1, 'mood', 'team', 'ready']] }
      ] },
      payoff: {
        things: { scrap: { is: 'scrap', at: [1.35, 1.95, .2], hidden: true, scale: .2 } },
        shots: [
          { who: 'host', line: 'A turn! A real turn! Look at me go!', dur: 3.2, cam: 'wide', do: [[0, 'mood', 'host', 'dance'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'host', ['#5ad8ff', '#ff5a8a', '#ffd23d'], 70], [0, 'sfx', 'mend']] },
          { who: 'host', line: 'Oh, and this fell out of his sock. Sorry.', dur: 3.4, cam: { on: ['scrap', 'host'] }, do: [[0, 'show', 'scrap'], [0, 'grow', 'scrap', 1, .5], [0, 'mood', 'host', 'think'], [0, 'mood', 'team', 'idle']] },
          { who: 'guide', line: '"...ONCE EVERY PIECE HAS HAD A TURN..."', dur: 3.6, do: [[0, 'mood', 'guide', 'think']] },
          { who: 'sidekick', line: 'Well, that\'s easy! We\'re all having one!', dur: 3.2, do: [[0, 'mood', 'sidekick', 'cheer'], [1.4, 'mood', 'guide', 'sad']] }
        ]
      },
      after: {
        things: { token: { is: 'mytoken', at: [1.2, 1.4] } },
        actors: { guide: [-1.2, .2], sidekick: [2.6, -.4], team: [-2.8, -.5], tallyho: [1.2, 3] },
        shots: [
          { who: 'tallyho', line: 'Two squares! You are cheating by being GOOD.', dur: 3.6, cam: { on: ['tallyho', 'token'] }, sfx: 'boom', do: [[0, 'mood', 'tallyho', 'angry'], [0, 'shake', .1, .7]] },
          { who: 'tallyho', line: 'So I am moving you back. Back! Back!', dur: 3.2, cam: { on: ['tallyho', 'token', 'team'] }, do: [[0, 'mood', 'tallyho', 'point'], [.3, 'move', 'token', [-1.6, 0, 1.4], .5], [.3, 'sfx', 'hop'], [1.1, 'move', 'token', [-3.8, 0, 1.4], .5], [1.1, 'sfx', 'hop'], [1.6, 'mood', 'team', 'angry']] },
          { who: 'sidekick', line: 'Is that ALLOWED? Tell me that isn\'t allowed!', dur: 3.2, do: [[0, 'hide', 'tallyho'], [0, 'mood', 'sidekick', 'angry']] },
          { who: 'guide', line: 'It is her box. So we beat her at the far end.', dur: 3.6, do: [[0, 'mood', 'sidekick', 'idle'], [0, 'mood', 'team', 'ready'], [0, 'mood', 'guide', 'point']] }
        ]
      }
    },
    {
      id: 'chess', map: 'chess', name: 'The Chess Corner', reason: 'A cheating king keeps a scrap under his crown.', host: 'pawn', beside: ['stuck', 'five'],
      piece: { title: 'CHECKMATE THE CHEAT', how: 'When the count ends, be BESIDE his piece. Never on red!', go: 'Get beside one of his men and it topples!' },
      arrive: [
        { dur: 2.8, card: { small: 'SQUARE THREE', big: 'THE CHESS CORNER', sub: 'Two games got mixed up in one box' }, cam: 'wide', sfx: 'chime' },
        { who: 'host', line: 'The King has a bit of paper under his crown.', dur: 3.4, do: [[0, 'mood', 'host', 'point']] },
        { who: 'host', line: 'He cheats. Out loud. He is proud of it.', dur: 3.2, do: [[0, 'mood', 'host', 'angry']] },
        { who: 'sidekick', line: 'Then we cheat back. Politely.', dur: 3, do: [[0, 'mood', 'sidekick', 'think'], [0, 'mood', 'host', 'idle'], [1, 'mood', 'team', 'ready']] }
      ],
      payoff: {
        actors: { host: [.7, .5], guide: [-.5, -1.2], sidekick: [1.5, -.2], team: [-1.8, -.3] },
        things: { scrap: { is: 'scrap', at: [1.35, 1.95, .2], hidden: true, scale: .2 } },
        shots: [
          { who: 'host', line: 'Checkmate! His crown popped clean off!', dur: 3.2, cam: 'wide', do: [[0, 'mood', 'host', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'host', ['#ffd23d', '#ffffff'], 70], [0, 'sfx', 'clang']] },
          { who: 'sidekick', line: 'Third bit! Read it, Peg. Read it!', dur: 3, cam: { on: ['scrap', 'sidekick'] }, do: [[0, 'show', 'scrap'], [0, 'grow', 'scrap', 1, .5], [0, 'mood', 'team', 'idle'], [0, 'mood', 'host', 'idle']] },
          { who: 'guide', line: '"...AND THEN THE LID IS PUT BACK ON."', dur: 3.8, cam: { on: ['guide'], min: 3.4, pitch: .3, yaw: -.2 }, do: [[0, 'mood', 'guide', 'sad'], [0, 'mood', 'sidekick', 'idle'], [0, 'sfx', 'sad']] }
        ]
      },
      after: {
        actors: { guide: [.4, .2], sidekick: [1.9, -.4], team: [-2, -.5] },
        shots: [
          { who: 'guide', line: 'I have to tell you something. I tore that page.', dur: 3.8, cam: { on: ['guide'], min: 3.6 }, do: [[0, 'mood', 'guide', 'sad']] },
          { who: 'sidekick', line: 'You WHAT?', dur: 2.6, cam: { on: ['sidekick', 'guide'] }, sfx: 'boom', do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'team', 'shock']] },
          { who: 'guide', line: 'When the lid goes on, I go back to being wood.', dur: 3.8, do: [[0, 'mood', 'sidekick', 'sad'], [0, 'mood', 'team', 'sad'], [0, 'sfx', 'sad']] },
          { who: 'sidekick', line: 'So you\'ve been awake in here since Gran was little.', dur: 3.8, do: [[0, 'mood', 'sidekick', 'think']] },
          { who: 'guide', line: 'Talking is nice. I had really missed talking.', dur: 3.4, cam: { on: ['guide', 'team'], yaw: .2 } },
          { who: 'guide', line: 'But you have homes to go to. Come. The dice.', dur: 3.8, do: [[0, 'mood', 'guide', 'point'], [0, 'mood', 'sidekick', 'idle'], [1.6, 'mood', 'team', 'ready']] }
        ]
      }
    },
    {
      id: 'dice', map: 'game_dice', name: 'The Dice Tower', reason: 'The last roll is made at the very top.', host: 'dotty',
      arrive: {
        things: { big: { is: 'bigdie', at: [3.2, 3], scale: .7 } },
        shots: [
          { dur: 2.8, card: { small: 'SQUARE FOUR', big: 'THE DICE TOWER', sub: 'Where the last roll is made' }, cam: 'wide', sfx: 'chime' },
          { who: 'host', line: 'The great die won\'t settle. So nothing gets decided.', dur: 3.6, do: [[0, 'mood', 'host', 'sad'], [0, 'spin', 'big', 3]] },
          { who: 'sidekick', line: 'GREAT UNCLE! He was always like this.', dur: 3.4, cam: { on: ['sidekick', 'big'] }, do: [[0, 'face', 'sidekick', 'big'], [0, 'mood', 'sidekick', 'wave']] },
          { who: 'host', line: 'And Dame Domino has built something on top.', dur: 3.4, do: [[0, 'mood', 'host', 'point'], [0, 'mood', 'sidekick', 'idle'], [1, 'mood', 'team', 'ready']] }
        ]
      },
      intro: { actors: { sidekick: [.9, 0], guide: [-.4, .2], team: [-1.8, -.5] }, shots: [
        { who: 'guide', line: 'She will knock the whole tower down to win.', dur: 3.2, do: [[0, 'mood', 'guide', 'point']] },
        { who: 'sidekick', line: 'Then we tip HER first!', dur: 2.8, do: [[0, 'mood', 'sidekick', 'angry'], [0, 'mood', 'guide', 'idle'], [.8, 'mood', 'team', 'ready']] }
      ] },
      payoff: {
        actors: { host: [-.3, .5], guide: [-.5, -1.2], sidekick: [1.5, -.4], team: [-1.8, -.3] },
        things: { big: { is: 'bigdie', at: [3.2, 3], scale: .7 }, scrap: { is: 'scrap', at: [1.35, 1.95, .2], hidden: true, scale: .2 } },
        shots: [
          { who: 'host', line: 'He\'s landing... he\'s landing... SIX!', dur: 3.6, cam: { on: ['big', 'host'] }, do: [[0, 'spin', 'big', 6], [1.4, 'spin', 'big', 0], [1.5, 'shake', .12, .5], [1.5, 'sfx', 'boom'], [1.5, 'burst', 'big', ['#ffd23d', '#ffffff'], 90], [1.6, 'mood', 'host', 'cheer'], [1.6, 'mood', 'team', 'cheer']] },
          { who: 'sidekick', line: 'He never decides anything. I\'m welling up.', dur: 3.4, do: [[0, 'mood', 'sidekick', 'sad'], [0, 'mood', 'team', 'idle'], [0, 'mood', 'host', 'idle']] },
          { who: 'guide', line: 'Six. Exactly enough to reach the last square.', dur: 3.6, cam: { on: ['guide'], min: 3.4, pitch: .3, yaw: -.2 }, do: [[0, 'show', 'scrap'], [0, 'grow', 'scrap', 1, .5], [0, 'mood', 'guide', 'think']] }
        ]
      },
      after: {
        actors: { guide: [-.6, 0], sidekick: [1.3, -.4], team: [-2.7, -.5], tallyho: [1.6, 3] },
        shots: [
          { who: 'tallyho', line: 'Fine. THE LAST SQUARE. You and me. In person.', dur: 3.8, cam: { on: ['tallyho', 'team'], pitch: .08 }, sfx: 'boom', do: [[0, 'sky', ['#12041e', '#6a1c60'], 1.2], [0, 'mood', 'tallyho', 'point'], [0, 'shake', .14, 1], [0, 'face', 'team', 'tallyho']] },
          { who: 'guide', line: 'She cannot bear a game ending. Neither could I.', dur: 3.8, do: [[0, 'hide', 'tallyho'], [0, 'mood', 'guide', 'sad']] },
          { who: 'sidekick', line: 'Peg. You don\'t have to come.', dur: 3, do: [[0, 'face', 'sidekick', 'guide'], [0, 'mood', 'sidekick', 'sad']] },
          { who: 'guide', line: 'Every piece has a turn. This one is mine.', dur: 3.6, do: [[0, 'mood', 'guide', 'ready'], [0, 'mood', 'sidekick', 'cheer'], [.6, 'mood', 'team', 'ready'], [.6, 'sfx', 'fanfare']] }
        ]
      }
    }
  ],

  finale: {
    boss: 'rd_parlour', way: 'spring', name: 'The Last Square', line: 'Madam Tallyho is sitting on it.', cheer: 'GAME OVER! YOU WIN!',
    say: { 'Nobody EVER asked me to play just for fun. Budge up!': 'Just for FUN? Nobody ever said. Deal me in!' },
    intro: {
      actors: { tallyho: [.4, 1.4], guide: [-1.1, -.6], sidekick: [-.2, -1.4], team: [-2.4, -1.4] },
      shots: [
        { who: 'tallyho', line: 'Welcome. We shall be playing this one FOREVER.', dur: 3.6, cam: { on: ['tallyho'], pitch: .08 }, sfx: 'boom', do: [[0, 'mood', 'tallyho', 'cheer'], [0, 'burst', 'tallyho', ['#ff8ad0', '#ffd23d'], 80]] },
        { who: 'sidekick', line: 'Forever?! I\'ll get so DIZZY!', dur: 3, do: [[0, 'mood', 'sidekick', 'shock'], [0, 'mood', 'tallyho', 'idle']] },
        { who: 'guide', line: 'Eight points, Madam. And then it ENDS.', dur: 3.4, do: [[0, 'mood', 'guide', 'point'], [0, 'mood', 'sidekick', 'idle'], [1, 'mood', 'team', 'ready']] },
        { who: 'tallyho', line: 'We shall SEE. Roll, my little tokens!', dur: 3.4, do: [[0, 'mood', 'tallyho', 'point'], [0, 'shake', .12, .9]] }
      ]
    }
  },

  ending: {
    on: 'last',
    actors: { tallyho: [3, 1.6], guide: [-.2, .2], sidekick: [1.2, -.6], team: [-2.5, -.6] },
    things: {
      goal: { is: 'goal', at: [-.6, 1.4] }, lid: { is: 'lid', at: [0, 9.5, 3], scale: 5, hidden: true },
      attic: { is: 'die', at: [-5, 0], hidden: true }
    },
    shots: [
      { dur: 3.4, card: { small: 'THE FINISH', big: 'THE LAST SQUARE', sub: 'Every piece has had a turn' }, cam: { pos: [0, 3.6, -11], look: [0, 2, 3], pos2: [0, 3, -9] }, sfx: 'fanfare', do: [[0, 'mood', 'team', 'cheer'], [0, 'burst', [0, 3, 2], ['#ffd23d', '#ff8ad0', '#8ae8ff', '#8aff6a'], 130]] },
      { who: 'tallyho', line: 'You won. So now the lid goes on. In the dark.', dur: 3.8, cam: { on: ['tallyho', 'guide'] }, do: [[0, 'mood', 'tallyho', 'sad'], [0, 'mood', 'team', 'idle'], [0, 'sfx', 'sad']] },
      { who: 'guide', line: 'It is all right. A game is meant to end.', dur: 3.6, cam: { on: ['guide', 'team'], min: 4 }, do: [[0, 'show', 'lid'], [0, 'mood', 'guide', 'wave'], [.2, 'move', 'lid', [0, 6, 2], 3], [0, 'light', 1, 2.5], [0, 'sky', ['#06030e', '#1c0c30'], 2.5], [1, 'mood', 'sidekick', 'sad'], [1, 'mood', 'team', 'sad']] },
      { who: 'team', line: 'WAIT! Who says we have to put the lid on?', dur: 3.6, cam: { on: ['team', 'guide', 'tallyho'] }, sfx: 'clang', do: [[0, 'mood', 'team', 'point'], [0, 'shake', .1, .5], [0, 'pop', 'sidekick', '!']] },
      { who: 'guide', line: '...The page says it. But I have the page.', dur: 3.6, cam: { on: ['guide'], min: 3.4 }, do: [[0, 'mood', 'guide', 'think'], [1.6, 'mood', 'guide', 'cheer'], [1.6, 'burst', 'guide', ['#fff2c8', '#ffffff'], 60], [1.6, 'sfx', 'whoosh']] },
      {
        dur: 4.6, cam: { pos: [0, 2.6, -11], look: [0, 4.6, 3] },
        do: [[0, 'move', 'lid', [9, 14, 4], 1.6], [0, 'spin', 'lid', 3], [.2, 'sfx', 'boom'], [.4, 'sky', ['#8ac8ff', '#fff0c8'], 2.2], [.4, 'light', 2.6, 2.2], [1.4, 'sfx', 'fanfare'], [1.6, 'mood', 'team', 'cheer'], [1.6, 'mood', 'sidekick', 'dance'], [1.6, 'mood', 'guide', 'dance'], [2, 'burst', [-3, 4, 2], ['#ffd23d', '#ff8ad0'], 90], [2.8, 'burst', [3, 5, 2], ['#8ae8ff', '#8aff6a'], 90]]
      },
      { who: 'tallyho', line: 'No lid? Then... there could be a NEXT game?', dur: 3.6, cam: { on: ['tallyho', 'sidekick'] }, do: [[0, 'mood', 'tallyho', 'look'], [0, 'pop', 'tallyho', '?'], [2, 'mood', 'tallyho', 'cheer']] },
      { who: 'guide', line: 'Every Friday. And nobody tears anything out.', dur: 3.6, cam: { on: ['guide', 'tallyho', 'team'] }, do: [[0, 'mood', 'guide', 'nod'], [1, 'pop', 'tallyho', 'heart']] },
      { dur: 4.4, card: { small: 'THE END', big: 'YOUR TURN NEXT', sub: 'Home in time for tea. Friday, bring Dot.' }, cam: { pos: [0, 3, -10], look: [0, 3, 3], pos2: [0, 3.6, -12] }, sfx: 'chime', do: [[0, 'mood', 'guide', 'wave'], [0, 'mood', 'tallyho', 'dance'], [0, 'mood', 'sidekick', 'wave'], [0, 'move', 'team', [-2.5, 7, -.6], 3.4], [.2, 'burst', 'team', ['#ffffff', '#ffd23d', '#8ae8ff'], 90], [.2, 'sfx', 'whoosh']] }
    ]
  }
};
