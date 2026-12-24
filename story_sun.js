// THE NIGHT THAT WON'T END: somebody took the sun; climb the sky maps and get it back. The format is at the top of
// tales.js. Pure data and block builders.

/* ---------- things ---------- */
const sun = (b, g) => {
  g(0, 0, 0, 1.5, 1.5, 1.5, '#ffd23d'); g(0, 0, 0, 1.7, 1.1, 1.1, '#ffb02a', 'plain', .785); g(0, 0, 0, 1.1, 1.1, 1.7, '#ffb02a', 'plain', 0, 0, .785);
  for (let i = 0; i < 8; i++) { const a = i * .785; g(Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0, .6, .18, .18, '#ffe680', 'plain', 0, 0, a); }
  for (const s of [-1, 1]) g(s * .3, .15, .77, .18, .22, .06, '#7a3a10'); g(0, -.3, .77, .6, .12, .06, '#7a3a10');
};
const shard = (b, g) => { b(0, .15, 0, .5, .3, .5, '#8a8098', 'stone'); g(0, .75, 0, .42, .62, .42, '#ffd23d', 'plain', 0, .785); g(0, 1.14, 0, .22, .22, .22, '#fff2a8', 'plain', 0, .785); };
// the cloud that did it, with its rope and hook
const hook = (b, g) => {
  for (const [x, y, w] of [[0, 3.6, 2.4], [-1.3, 3.4, 1.4], [1.3, 3.4, 1.5], [.2, 4.3, 1.4]]) b(x, y, 0, w, w * .55, 1.2, '#8a86b8', 'fur');
  for (const s of [-1, 1]) g(s * .45, 3.65, .63, .3, .16, .04, '#fff2a8');
  b(0, 2.1, 0, .1, 2.4, .1, '#c8a870', 'cloth'); b(0, .95, 0, .5, .14, .14, '#c8ccd8', 'metal'); b(.24, .72, 0, .14, .5, .14, '#c8ccd8', 'metal'); b(.08, .5, 0, .4, .14, .14, '#c8ccd8', 'metal');
};
const cage = (b, g) => {
  b(0, .1, 0, 1.7, .2, 1.7, '#6a4228', 'wood'); b(0, 2, 0, 1.5, .18, 1.5, '#c8ccd8', 'metal'); b(0, 2.2, 0, .7, .24, .7, '#8a5a3a', 'wood');
  for (const x of [-.72, .72]) for (const z of [-.72, .72]) b(x, 1.05, z, .08, 1.8, .08, '#bfe8ff', 'metal');
};
const jar = (b, g) => {
  cage(b, g);
  g(0, 1.05, 0, .8, .8, .8, '#ffd23d', 'plain', 0, .785); g(0, 1.05, 0, .95, .5, .5, '#ffb02a', 'plain', .785);
};
const flower = up => (b, g) => {
  b(0, .08, 0, .9, .16, .9, '#6a4228', 'sand'); b(0, up ? .8 : .55, 0, .16, up ? 1.4 : 1, .16, '#4a8a3a', 'leaf'); b(.24, .5, 0, .34, .08, .2, '#4a8a3a', 'leaf', 0, 0, up ? .5 : -.5);
  const y = up ? 1.66 : 1.02, z = up ? .05 : .36, tip = up ? -.1 : .9;
  for (let i = 0; i < 8; i++) { const a = i * .785; (up ? g : b)(Math.cos(a) * .42, y + Math.sin(a) * .42, z, .3, .2, .08, up ? '#ffd23d' : '#a89048', 'plain', 0, 0, a); }
  b(0, y, z, .5, .5, .16, '#5a3a20', 'bark', tip * .3);
};
const notice = (b, g) => {
  b(0, .7, 0, .16, 1.4, .16, '#6a4228', 'wood'); b(0, 1.6, 0, 1.5, 1.1, .1, '#f4ecd8', 'cloth');
  for (let i = 0; i < 4; i++) b(-.1, 1.95 - i * .2, .07, 1 - (i % 2) * .3, .07, .02, '#5a4a6a'); g(.45, 1.24, .08, .32, .32, .03, '#ff4a5a', 'plain', 0, 0, .785);
};

/* ---------- the valley at night ---------- */
function house(b, g, x, z, c, lit) {
  b(x, 1.1, z, 2.6, 2.2, 2, c, 'brick'); for (let i = 0; i < 3; i++) b(x, 2.4 + i * .36, z, 3 - i * .9, .36, 2.3, '#7a3a5a', 'roof');
  for (const s of [-1, 1]) (lit ? g : b)(x + s * .7, 1.3, z + 1.03, .45, .45, .05, lit ? '#ffc860' : '#2a2440');
  b(x, .65, z + 1.03, .55, 1.3, .06, '#4a2e22', 'wood');
}
function lamp(b, g, x, z) { b(x, 1.2, z, .16, 2.4, .16, '#3a3048', 'metal'); g(x, 2.55, z, .36, .36, .36, '#ffc860'); b(x, 2.8, z, .52, .1, .52, '#3a3048', 'metal'); }
function valley(b, g) {
  house(b, g, -7.5, -7, '#8a6a7a', true); house(b, g, 7.8, -8, '#6a6a8a', true); house(b, g, 0, -13, '#8a7a5a', false);
  lamp(b, g, -4.6, -3); lamp(b, g, 4.6, -3);
  for (const [x, z, w, h] of [[-16, -22, 13, 6], [-2, -26, 18, 9], [15, -23, 14, 7]]) { b(x, h / 4, z, w, h / 2, 5, '#2e3a5a', 'leaf'); b(x, h * .68, z, w * .6, h * .4, 4, '#2a3454', 'leaf'); }
  for (let i = 0; i < 40; i++) b(Math.sin(i * 7.3) * 12, .06, Math.cos(i * 3.1) * 9 - 2, .5, .12, .5, i % 2 ? '#5a8a5a' : '#4a7a52', 'leaf');
}

/* ---------- who ---------- */
const rooster = {
  name: 'Reg', vo: [760, 13, 'square'], ink: '#ff8a5a', size: .82, tall: .2,
  rig: {
    legs: [[0, -.2, 0, .09, .34, .09, '#ff9a2a'], [0, -.36, .08, .24, .07, .3, '#ff9a2a']],
    body: [[0, .02, -.04, .66, .56, .6, '#f4f0e4', 'fur'], [0, .22, -.42, .14, .5, .2, '#2a8a6a', 'fur', -.5], [.16, .14, -.42, .12, .4, .18, '#d85a3a', 'fur', -.8], [-.16, .1, -.42, .12, .36, .18, '#3a5ad0', 'fur', -1]],
    head: [[0, -.04, 0, .42, .5, .4, '#f4f0e4', 'fur'], [0, .28, .02, .1, .18, .26, '#e83a3a'], [0, .4, -.04, .1, .12, .12, '#e83a3a'], [0, -.04, .29, .2, .11, .22, '#ffb02a'], [0, -.19, .22, .1, .2, .08, '#e83a3a']],
    eyes: [[-.11, .04, -.06, .11, .13, .03, '#fff6c8'], [.11, .04, -.06, .11, .13, .03, '#fff6c8'], [-.1, .03, -.04, .05, .07, .02, '#1a0f0f'], [.1, .03, -.04, .05, .07, .02, '#1a0f0f']],
    armL: [[-.02, -.16, -.04, .14, .4, .46, '#e0d8c8', 'fur']], armR: [[.02, -.16, -.04, .14, .4, .46, '#e0d8c8', 'fur']]
  }
};
const baron = {
  name: 'Baron Brumble', vo: [130, 7, 'square'], ink: '#c8a0ff', size: 1.45, tall: .7,
  rig: {
    body: [[0, .1, 0, 1.2, .8, .8, '#d8e0f4', 'fur'], [-.62, 0, 0, .6, .6, .6, '#d8e0f4', 'fur'], [.64, .02, 0, .62, .64, .6, '#d8e0f4', 'fur'], [0, .06, .42, .5, .56, .05, '#5a3a8a', 'cloth'], [0, .28, .46, .14, .14, .03, '#ffd23d', 'metal']],
    head: [[0, .08, 0, .8, .62, .62, '#e8ecfa', 'fur'], [0, .42, 0, .86, .08, .7, '#2a1c4a', 'cloth'], [0, .72, 0, .52, .54, .46, '#2a1c4a', 'cloth'], [0, .52, .24, .54, .1, .03, '#ffd23d', 'metal'], [0, -.04, .34, .52, .14, .08, '#8a86b8', 'fur']],
    eyes: [[-.18, .1, .07, .17, .1, .03, '#fff2a8'], [.18, .1, .07, .17, .1, .03, '#fff2a8'], [-.16, .09, .09, .07, .07, .02, '#2a1440'], [.16, .09, .09, .07, .07, .02, '#2a1440']],
    armL: [[-.3, -.14, 0, .26, .4, .28, '#d8e0f4', 'fur']], armR: [[.3, -.14, 0, .26, .4, .28, '#d8e0f4', 'fur']]
  }
};

// the sun itself, small enough for a jar: a face that floats
const sunny = {
  name: 'The Sun', vo: [520, 8, 'sine'], ink: '#ffd23d', size: 1, tall: .1,
  rig: {
    glow: [[0, .46, 0, .78, .78, .44, '#ffd23d'], [0, .96, 0, .2, .2, .14, '#ffb02a', 'plain', 0, 0, .785], [0, -.04, 0, .2, .2, .14, '#ffb02a', 'plain', 0, 0, .785], [-.5, .46, 0, .2, .2, .14, '#ffb02a', 'plain', 0, 0, .785], [.5, .46, 0, .2, .2, .14, '#ffb02a', 'plain', 0, 0, .785], [-.37, .83, 0, .14, .14, .1, '#ffe680'], [.37, .83, 0, .14, .14, .1, '#ffe680'], [-.37, .09, 0, .14, .14, .1, '#ffe680'], [.37, .09, 0, .14, .14, .1, '#ffe680'], [-.14, .57, .23, .12, .17, .03, '#7a3a10'], [.14, .57, .23, .12, .17, .03, '#7a3a10'], [-.26, .42, .228, .12, .06, .02, '#ff8a4a'], [.26, .42, .228, .12, .06, .02, '#ff8a4a'], [0, .3, .23, .24, .06, .02, '#7a3a10']]
  }
};

/* ---------- the landlord's attic ---------- */
function attic(b, g) {
  b(0, 3.2, -4.6, 14, 6.4, .5, '#4a3050', 'wood'); for (const x of [-6, -2, 2, 6]) b(x, 3.2, -4.3, .4, 6.4, .3, '#3a2438', 'wood');
  b(0, 5.2, -3.2, 14, .4, .4, '#3a2438', 'wood');
  g(0, 3.4, -4.3, 2.4, 2, .04, '#101040'); for (const [x, y] of [[-.7, 3.9], [.5, 3.1], [.8, 4], [-.3, 2.8]]) g(x, y, -4.25, .09, .09, .02, '#fff6d0');
  b(0, 3.4, -4.22, .12, 2.1, .06, '#8a6a4a', 'wood'); b(0, 3.4, -4.22, 2.5, .12, .06, '#8a6a4a', 'wood');
  for (const [x, z, h] of [[-4.6, -2.8, 1.4], [-3.6, -3.4, .9], [4.4, -3, 1.8]]) { b(x, h / 2, z, 1.1, h, 1.1, '#7a5030', 'wood'); b(x, h + .06, z, .7, .12, .5, '#f4ecd8', 'cloth'); }
  for (const [x, z] of [[-3.2, -1], [3.4, -1.2]]) { b(x, .7, z, .12, 1.4, .12, '#3a3048', 'metal'); g(x, 1.55, z, .26, .36, .26, '#ffc860'); }
  b(0, .02, -.4, 5.6, .03, 3.8, '#3a1c5a', 'cloth');
}

/* ---------- camp: the sky warms with every piece brought home ---------- */
const SKIES = [['#08081e', '#241c48'], ['#120e38', '#4a2c66'], ['#22164e', '#7a3e6e'], ['#32226a', '#b8586a'], ['#46429a', '#f08c60'], ['#4a98ee', '#ffd8a8']];
const camp = {
  sky: n => SKIES[Math.min(n, SKIES.length - 1)],
  stars: n => n < 3,
  light: n => ({ hemi: ['#b8b8ff', '#4a3a58', 2.1 + n * .12], sun: [n > 3 ? '#ffd8a0' : '#b8c0ff', 1 + n * .14] }),
  ground: '#4a7a62',
  build(b, g, n) {
    house(b, g, 0, -10, '#8a6a7a', true);
    for (const [x, z] of [[-4.5, -4.5], [4.5, -4.5], [-8.5, 1.5], [8.5, 1.5]]) lamp(b, g, x, z);
    for (let i = 0; i < 9; i++) b(Math.sin(i * 1.3) * .35, .03, -5.4 + i * 1.15, 1.5, .06, .9, i % 2 ? '#a89078' : '#98826c', 'stone');
    for (const [x, z, w, h] of [[-22, -28, 16, 8], [0, -34, 24, 10], [22, -28, 16, 7]]) b(x, h / 2 - 1, z, w, h, 5, '#2e3a5a', 'leaf');
    // the great lantern: it holds the pieces of the sun found so far
    b(-3.4, .3, -3.4, 1.4, .6, 1.4, '#5a4a6a', 'stone'); b(-3.4, 2.2, -3.4, 1.3, .14, 1.3, '#3a3048', 'metal');
    for (const dx of [-.56, .56]) for (const dz of [-.56, .56]) b(-3.4 + dx, 1.4, -3.4 + dz, .1, 1.6, .1, '#3a3048', 'metal');
    for (let i = 0; i < Math.min(n, 4); i++) g(-3.4 + (i % 2 ? .24 : -.24), .9 + (i > 1 ? .55 : 0), -3.4, .36, .46, .36, i % 2 ? '#ffb02a' : '#ffd23d', 'plain', 0, .785);
    if (n > 4) g(-10, 11, -24, 5, 5, .4, '#ffe680', 'plain', 0, 0, .785);
  },
  hello: { tilly: 'Rides are ready. Boots on, lamps up.', posy: 'Good morning! Well. Nearly.', tendril: 'I am saving you a sunny leaf.', gail: 'Crane is oiled. Just saying.', prudence: 'I have filed you under Helpful.' }
};

export default {
  id: 'sun',
  title: 'The Night That Won\'t End',
  hook: 'Somebody took the sun. Climb the sky and get it back.',
  card: { colors: ['#141040', '#2e4a48', '#ffb02e'], art: [[6, 3, 1, 1, '#fff6d0'], [14, 6, 1, 1, '#fff6d0'], [41, 4, 1, 1, '#fff6d0'], [33, 2, 1, 1, '#fff6d0'], [20, 8, 9, 9, '#ffb02a'], [22, 10, 5, 5, '#ffd23d'], [19, 4, 11, 3, '#8a86b8'], [17, 5, 15, 2, '#8a86b8'], [24, 7, 1, 2, '#c8a870'], [5, 15, 7, 4, '#8a6a7a'], [37, 14, 7, 5, '#6a6a8a'], [7, 16, 2, 2, '#ffc860'], [40, 15, 2, 2, '#ffc860']] },
  count: 'sunbeams',
  campName: 'The Lamplit Valley',
  guide: 'tilly', sidekick: 'reg',
  cast: {
    tilly: {
      name: 'Tilly Wick', vo: [320, 9, 'triangle'], ink: '#8ae8ff', size: 1.02,
      goblin: { skin: '#9ad06a', coat: '#2a6a8a', hat: [[0, .31, 0, .68, .15, .6, '#4a3a5a', 'cloth'], [0, .46, 0, .3, .2, .3, '#3a3048', 'metal'], [0, .46, .17, .2, .14, .04, '#ffd23d'], [0, .62, 0, .4, .08, .4, '#3a3048', 'metal']], body: [[.34, -.04, .22, .18, .24, .18, '#ffc860'], [.34, .11, .22, .22, .05, .22, '#3a3048', 'metal']] }
    },
    reg: rooster,
    baron, sunny,
    posy: { resident: 'sky_farm' }, tendril: { resident: 'sky_stalk' }, gail: { resident: 'sky_works' }, prudence: { resident: 'sky_spire' }
  },
  props: { sun, shard, hook, jar, cage, notice, droop: flower(false), bloom: flower(true) },
  sets: {
    valley: { sky: ['#3a2a78', '#ff9a5a'], ground: '#3a5e4c', light: { hemi: ['#d8c0f0', '#4a3a50', 1.9], sun: ['#ffd8a8', 1.3] }, build: valley },
    attic: { sky: ['#0a0820', '#1c1640'], ground: '#4a3228', light: { hemi: ['#b8a8e8', '#3a2030', 1.8], sun: ['#ffd8a0', 1] }, build: attic }
  },
  camp,
  say: { 'Have your rain': 'Have your sun', 'No rent, no rain': 'No rent, no sun', 'No rain, no soup': 'No rent, no sun', 'I shall bring rain': 'I shall return the sun', 'Gran hauls you home. Have some stew and try again': 'Tilly hauls you home. Catch your breath and try again' },

  opening: {
    on: 'valley',
    actors: { tilly: [-1.3, 0], reg: [1.2, -.3], team: [-2.6, -.8] },
    things: { sun: { is: 'sun', at: [.5, 4.6, 5] }, hook: { is: 'hook', at: [.5, 11, 5] } },
    shots: [
      { dur: 3.4, card: { small: 'AN ADVENTURE', big: 'THE NIGHT THAT WON\'T END', sub: 'It began one ordinary evening' }, sfx: 'chime', cam: { pos: [0, 2.6, -9], look: [0, 3, 3], pos2: [0, 2.4, -8] } },
      {
        dur: 4.6, cam: { pos: [-1, 2, -11], look: [.5, 5.2, 5] },
        do: [[0, 'move', 'hook', [.5, 2.6, 5.4], 1.2], [1.3, 'sfx', 'clang'], [1.7, 'move', 'hook', [.5, 10.5, 5.4], 2.8], [1.7, 'move', 'sun', [.5, 12.5, 5], 2.8], [1.9, 'sky', ['#06061a', '#1c1640'], 2], [2.1, 'light', .9, 1.8], [2.1, 'sfx', 'boom'], [2.3, 'shake', .12, .8]]
      },
      { who: 'tilly', line: 'Did a cloud just TAKE the SUN?', dur: 3, do: [[0, 'hide', 'sun'], [0, 'hide', 'hook'], [0, 'mood', 'tilly', 'shock'], [0, 'mood', 'team', 'shock'], [0, 'pop', 'team', '!']] },
      { who: 'reg', line: 'No sunrise, no crowing. I am OUT OF WORK.', dur: 3.4, cam: { on: ['reg'], min: 3, yaw: -.4 }, do: [[0, 'mood', 'reg', 'sad'], [0, 'mood', 'tilly', 'idle'], [0, 'mood', 'team', 'idle'], [0, 'sfx', 'sad']] },
      { who: 'tilly', line: 'It went UP. So up we go. Lamps on!', dur: 3.4, cam: { on: ['tilly', 'reg', 'team'], yaw: .2 }, do: [[0, 'mood', 'tilly', 'point'], [1.2, 'mood', 'reg', 'cheer'], [1.2, 'mood', 'team', 'ready'], [1.2, 'sfx', 'fanfare']] }
    ]
  },

  chapters: [
    {
      id: 'farm', map: 'sky_farm', name: 'The Dark Farm', reason: 'Something bright fell near the dry well.', host: 'posy', beside: ['droop', 'bloom'], boss: false,
      arrive: {
        things: { flower: { is: 'droop', at: [2.1, .35] } },
        shots: [
          { dur: 2.8, card: { small: 'SUNBEAM ONE', big: 'THE DARK FARM', sub: 'Where the first piece fell' }, cam: 'wide', sfx: 'chime' },
          { who: 'host', line: 'My sunflowers have been asleep since Tuesday.', dur: 3.4, do: [[0, 'mood', 'host', 'sad'], [1, 'face', 'host', 'flower']] },
          { who: 'sidekick', line: 'BAWK! Something bright fell up there. I SAW it!', dur: 3.4, do: [[0, 'mood', 'sidekick', 'point'], [0, 'pop', 'sidekick', '!'], [.4, 'face', 'host', 'team']] },
          { who: 'host', line: 'Stuck in the windmill. Climb up and shake it out?', dur: 3.6, do: [[0, 'mood', 'host', 'point'], [0, 'mood', 'sidekick', 'idle'], [1.6, 'mood', 'team', 'ready']] }
        ]
      },
      payoff: {
        things: { flower: { is: 'droop', at: [2.1, .35] }, up: { is: 'bloom', at: [2.1, .35], hidden: true, scale: .2 }, shard: { is: 'shard', at: [.9, 1.5, .1], hidden: true, scale: .2 } },
        shots: [
          { who: 'host', line: 'A piece of SUN! Warm as a bun.', dur: 3.6, cam: 'wide', do: [[0, 'show', 'shard'], [0, 'grow', 'shard', 1, .5], [0, 'spin', 'shard', 2], [.6, 'hide', 'flower'], [.6, 'grow', 'up', 1.3, .7], [.6, 'sfx', 'mend'], [.6, 'burst', 'up', ['#ffd23d', '#fff6e0'], 50], [1, 'mood', 'host', 'cheer'], [1, 'mood', 'team', 'cheer']] },
          { who: 'sidekick', line: 'Cock-a-doo... doo... Hm. Only half.', dur: 3.2, do: [[0, 'mood', 'team', 'idle'], [0, 'mood', 'host', 'idle'], [0, 'mood', 'sidekick', 'think']] }
        ]
      },
      after: [
        { who: 'guide', line: 'One piece in the lantern. See the sky? Less cross.', dur: 3.8, do: [[0, 'mood', 'guide', 'point']] },
        { who: 'sidekick', line: 'And the rest of it?', dur: 2.8, do: [[0, 'mood', 'guide', 'idle'], [0, 'pop', 'sidekick', '?']] },
        { who: 'guide', line: 'Higher. There is a beanstalk that never sleeps.', dur: 3.6 }
      ]
    },
    {
      id: 'stalk', map: 'sky_stalk', name: 'The Beanstalk Bar', reason: 'Somebody up there is drinking sunshine.', host: 'tendril',
      arrive: [
        { dur: 2.8, card: { small: 'SUNBEAM TWO', big: 'THE BEANSTALK BAR', sub: 'Last orders, one sunbeam' }, cam: 'wide', sfx: 'chime' },
        { who: 'host', line: 'I grow toward the light. There is none. I flop.', dur: 3.6, do: [[0, 'mood', 'host', 'sad']] },
        { who: 'host', line: 'The Aphid Empress bottled a beam. With a straw in!', dur: 3.6, do: [[0, 'mood', 'host', 'point'], [1, 'mood', 'team', 'shock']] },
        { who: 'sidekick', line: 'That is NOT a drink! Up, up, up!', dur: 3, do: [[0, 'mood', 'sidekick', 'angry'], [0, 'mood', 'team', 'ready']] }
      ],
      intro: { actors: { sidekick: [.8, 0], team: [-1.2, -.4] }, shots: [{ who: 'sidekick', line: 'She is GLOWING. That is our glow!', dur: 3, do: [[0, 'mood', 'sidekick', 'point'], [0, 'mood', 'team', 'ready']] }] },
      payoff: [
        { who: 'host', line: 'Two pieces! I can feel my leaves again.', dur: 3.4, cam: 'wide', do: [[0, 'mood', 'host', 'cheer'], [0, 'mood', 'team', 'cheer'], [0, 'burst', 'host', ['#ffd23d', '#8aff6a'], 60], [0, 'sfx', 'mend']] },
        { who: 'host', line: 'Oh. This was nailed to my top leaf.', dur: 3.2, do: [[0, 'mood', 'host', 'think'], [0, 'mood', 'team', 'idle']] }
      ],
      after: {
        things: { notice: { is: 'notice', at: [-1.2, .6] } },
        actors: { guide: [.2, 0], sidekick: [1.7, -.3], team: [-2.6, -.6] },
        shots: [
          { who: 'guide', line: '"SUN: REPOSSESSED. Rent unpaid."', dur: 3.4, cam: { on: ['notice', 'guide'], yaw: .15 }, sfx: 'boom', do: [[0, 'face', 'guide', 'notice'], [0, 'mood', 'guide', 'think']] },
          { who: 'guide', line: '"Signed, B. Brumble. Landlord of the Sky."', dur: 3.4, do: [[0, 'mood', 'guide', 'shock']] },
          { who: 'sidekick', line: 'You cannot EVICT the SUN!', dur: 3, do: [[0, 'mood', 'sidekick', 'angry'], [0, 'mood', 'guide', 'idle'], [0, 'pop', 'team', '!']] },
          { who: 'guide', line: 'He used a crane. I know who builds cranes.', dur: 3.6, do: [[0, 'mood', 'sidekick', 'idle'], [0, 'mood', 'guide', 'point']] }
        ]
      }
    },
    {
      id: 'works', map: 'sky_works', name: 'The Weather Works', reason: 'The crane that hauled the sun lives here.', host: 'gail',
      arrive: [
        { dur: 2.8, card: { small: 'SUNBEAM THREE', big: 'THE WEATHER WORKS', sub: 'One large crane, recently borrowed' }, cam: 'wide', sfx: 'clang' },
        { who: 'host', line: 'Brumble borrowed my crane. "Routine inspection."', dur: 3.6, do: [[0, 'mood', 'host', 'angry']] },
        { who: 'host', line: 'Now a mantis is conducting the weather with the lever!', dur: 3.8, do: [[0, 'mood', 'host', 'point'], [1, 'mood', 'team', 'shock']] },
        { who: 'sidekick', line: 'Then we un-inspect it!', dur: 2.8, do: [[0, 'mood', 'sidekick', 'cheer'], [0, 'mood', 'team', 'ready']] }
      ],
      intro: { actors: { sidekick: [.8, 0], team: [-1.2, -.4] }, shots: [{ who: 'sidekick', line: 'Excuse me! That baton is a CRANE LEVER!', dur: 3, do: [[0, 'mood', 'sidekick', 'angry'], [0, 'mood', 'team', 'ready']] }] },
      payoff: [
        { who: 'host', line: 'My crane! And a sunbeam, in my lunch box.', dur: 3.6, cam: 'wide', do: [[0, 'mood', 'host', 'cheer'], [0, 'burst', 'host', ['#ffd23d', '#8ae8ff'], 60], [0, 'sfx', 'mend']] },
        { who: 'host', line: 'Funny thing. The sun never wriggled. Not once.', dur: 3.8, do: [[0, 'mood', 'host', 'think']] },
        { who: 'sidekick', line: 'If somebody grabbed ME, I would wriggle.', dur: 3.4, do: [[0, 'mood', 'host', 'idle'], [0, 'mood', 'sidekick', 'think']] },
        { who: 'host', line: 'Unless it wanted to go. Go and read that lease.', dur: 3.6, do: [[0, 'mood', 'host', 'point'], [1.5, 'pop', 'team', '?']] }
      ],
      after: {
        on: 'attic',
        actors: { baron: [1.3, 0], sunny: [-1.1, 0] },
        things: { glass: { is: 'cage', at: [-1.1, 0] } },
        shots: [
          { dur: 3, card: { small: 'MEANWHILE', big: 'THE LANDLORD\'S ATTIC', sub: 'Where it is still very late' }, cam: { pos: [0, 3, -9], look: [0, 1.8, 1], pos2: [0, 2.4, -7.6] } },
          { who: 'baron', line: 'Comfy? Rent is one sunbeam a day. In advance.', dur: 3.8, cam: { on: ['baron', 'glass'] }, do: [[0, 'face', 'baron', 'sunny'], [0, 'mood', 'baron', 'point']] },
          { who: 'sunny', line: 'Take your time. It is nice to be looked at.', dur: 3.6, cam: { on: ['sunny', 'glass'], min: 4 }, do: [[0, 'mood', 'baron', 'idle']] },
          { who: 'baron', line: 'Nice? You are REPOSSESSED. It is not nice!', dur: 3.4, cam: { on: ['baron', 'glass'] }, do: [[0, 'mood', 'baron', 'angry'], [0, 'shake', .08, .5]] },
          { who: 'sunny', line: 'You said hello. Nobody has in ages.', dur: 3.6, do: [[0, 'mood', 'baron', 'shock'], [1.6, 'mood', 'baron', 'think']] },
          { who: 'baron', line: '...I said PAY UP. Stop glowing at me.', dur: 3.6, cam: { on: ['baron'], min: 4.4 }, do: [[0, 'face', 'baron', 'viewer'], [0, 'mood', 'baron', 'sad'], [1.4, 'pop', 'baron', '?'], [1.6, 'sfx', 'chime']] }
        ]
      }
    },
    {
      id: 'spire', map: 'sky_spire', name: 'The Filing Spire', reason: 'Every lease in the sky is filed at the top.', host: 'prudence', boss: false,
      arrive: [
        { dur: 2.8, card: { small: 'SUNBEAM FOUR', big: 'THE FILING SPIRE', sub: 'S, for Sun' }, cam: 'wide', sfx: 'chime' },
        { who: 'host', line: 'Sun, comma, repossessed. Top drawer. Mind the stairs.', dur: 3.8, do: [[0, 'mood', 'host', 'point']] },
        { who: 'sidekick', line: 'All the way up THERE?', dur: 2.8, do: [[0, 'mood', 'sidekick', 'shock'], [1, 'mood', 'team', 'ready']] }
      ],
      payoff: {
        things: { lease: { is: 'notice', at: [1.9, .7] } },
        shots: [
          { who: 'host', line: 'Here is the form. The sun signed it ITSELF.', dur: 3.6, cam: { on: ['host'], min: 4.4, yaw: 0 }, do: [[0, 'mood', 'host', 'shock']] },
          { who: 'host', line: '"Reason: nobody says good morning any more."', dur: 3.8, do: [[0, 'mood', 'host', 'sad'], [0, 'mood', 'team', 'sad'], [0, 'sfx', 'sad']] },
          { who: 'sidekick', line: '...I used to. Every single day.', dur: 3.4, cam: { on: ['sidekick'], min: 3 }, do: [[0, 'mood', 'sidekick', 'sad']] }
        ]
      },
      after: [
        { who: 'guide', line: 'So we do not just fetch it. We ask it home.', dur: 3.6, do: [[0, 'mood', 'guide', 'talk']] },
        { who: 'sidekick', line: 'I will need my biggest voice.', dur: 3, do: [[0, 'mood', 'sidekick', 'think']] },
        { who: 'guide', line: 'Brumble still has it in a jar. Get it off him!', dur: 3.6, do: [[0, 'mood', 'guide', 'point'], [1, 'mood', 'sidekick', 'cheer'], [1, 'mood', 'team', 'ready']] }
      ]
    }
  ],

  finale: {
    boss: 'rd_sky', way: 'balloon', name: 'The Landlord\'s Attic', line: 'The sun is up there, in a jar.', cheer: 'THE SUN IS FREE!',
    intro: {
      actors: { baron: [.4, 1], sidekick: [-1.2, -.8], team: [-2.2, -1.6] },
      things: { jar: { is: 'jar', at: [2.2, .8] } },
      shots: [
        { who: 'baron', line: 'Visitors! At night. Which is always, now. Hah!', dur: 3.6, cam: { on: ['baron', 'jar'], pitch: .12 }, sfx: 'boom', do: [[0, 'mood', 'baron', 'cheer'], [0, 'spin', 'jar', .5]] },
        { who: 'sidekick', line: 'Give it back! It is not yours!', dur: 3, do: [[0, 'mood', 'sidekick', 'angry'], [0, 'mood', 'baron', 'idle'], [0, 'mood', 'team', 'ready']] },
        { who: 'baron', line: 'It moved in. It pays in warmth. SHOO!', dur: 3.4, do: [[0, 'mood', 'baron', 'angry'], [0, 'shake', .1, .8]] }
      ]
    }
  },

  ending: {
    on: 'valley',
    actors: { tilly: [-1.9, 0], reg: [.2, -.8], team: [-3.2, -.8], sunny: [1.4, .6] },
    things: { glass: { is: 'cage', at: [1.4, .6], hidden: true }, jar: { is: 'jar', at: [1.4, .6] }, sun: { is: 'sun', at: [1.4, 1.1, .6], hidden: true, scale: .35 } },
    shots: [
      { who: 'tilly', line: 'The lid is off. It will not come out.', dur: 3.4, cam: { on: ['jar', 'tilly', 'reg'] }, do: [[0, 'hide', 'sunny'], [0, 'sky', ['#06061a', '#1c1640'], 0], [0, 'light', 1, 0], [0, 'mood', 'tilly', 'sad']] },
      { who: 'reg', line: 'G... good... GOOD MORNING!', dur: 3.6, cam: { on: ['reg', 'jar'], min: 3.2 }, do: [[0, 'face', 'reg', 'jar'], [0, 'mood', 'reg', 'shiver'], [1.6, 'mood', 'reg', 'cheer']] },
      { who: 'team', line: 'GOOD MORNING!', dur: 3, cam: { on: ['team', 'tilly', 'reg', 'jar'] }, do: [[0, 'mood', 'team', 'cheer'], [0, 'mood', 'tilly', 'cheer'], [.6, 'hide', 'jar'], [.6, 'show', 'glass'], [.6, 'show', 'sunny'], [.6, 'sfx', 'mend']] },
      { who: 'sunny', line: 'Oh! Good morning to you, too.', dur: 3.4, cam: { on: ['sunny', 'glass', 'reg'] }, do: [[0, 'mood', 'team', 'idle'], [0, 'mood', 'tilly', 'idle'], [0, 'burst', 'sunny', ['#ffd23d', '#fff6e0'], 50]] },
      {
        dur: 4.4, cam: { pos: [-1, 2.2, -10], look: [1, 4, 4] },
        do: [[0, 'hide', 'sunny'], [0, 'show', 'sun'], [0, 'grow', 'sun', 1, .5], [0, 'move', 'sun', [1, 7.5, 7], 3], [0, 'grow', 'sun', 1.8, 3], [0, 'spin', 'sun', .4], [.4, 'sky', ['#4a98ee', '#ffd8a8'], 2.8], [.4, 'light', 2.4, 2.8], [1, 'sfx', 'fanfare'], [2.6, 'burst', [1, 4, 4], ['#ffd23d', '#ff8ab8', '#8ae8ff'], 120]]
      },
      { who: 'reg', line: 'COCK-A-DOODLE-DOOOO!', dur: 3.2, cam: { on: ['reg'], min: 3.2, yaw: .4 }, do: [[0, 'mood', 'reg', 'cheer'], [0, 'burst', 'reg', ['#ffd23d', '#ffffff'], 50]] },
      { dur: 4, card: { small: 'THE END', big: 'GOOD MORNING', sub: 'Say it again tomorrow' }, cam: { pos: [0, 3, -12], look: [0, 4, 5], pos2: [0, 3.4, -13] }, sfx: 'chime', do: [[0, 'mood', 'tilly', 'wave'], [0, 'mood', 'team', 'dance'], [0, 'mood', 'reg', 'dance']] }
    ]
  }
};
