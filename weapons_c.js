// Trophy weapons for scenes 19-27 (CONTRACT3_LOOT.md sections 5 and 9). Pure data.
// A box is [color, w, h, d, x, y, z, glow]; grip at the origin, business end +z, +y up.
// `shot` is what flies, walks, pounces or lies in wait; null draws the model at 0.6.

/* ---------- shots ---------- */
// the kite, laid flat so it reads from above while it spins
const kite = [['#ffd23d', .2, .07, .13, 0, 0, -.25], ['#ffd23d', .44, .07, .13, 0, 0, -.12], ['#e8483a', .68, .08, .13, 0, 0, .01], ['#e8483a', .44, .07, .13, 0, 0, .14], ['#e8483a', .2, .07, .13, 0, 0, .27],
  ['#fff4e0', .06, .11, .6, 0, 0, .01, 1], ['#fff4e0', .74, .11, .05, 0, 0, .01, 1], ['#3a8ae8', .17, .05, .07, 0, 0, -.42], ['#ffd23d', .13, .05, .06, 0, 0, -.55]];
const ringHook = [['#b8bcd0', .09, .09, .36, 0, .06, -.08], ['#b8bcd0', .09, .24, .09, 0, .14, .12], ['#b8bcd0', .09, .09, .24, 0, .26, .22], ['#b8bcd0', .09, .15, .09, 0, .17, .31],
  ['#ffd23d', .1, .07, .34, 0, .02, .14, 1], ['#ffd23d', .1, .07, .34, 0, -.25, .14, 1], ['#ffd23d', .1, .2, .07, 0, -.115, .005, 1], ['#ffd23d', .1, .2, .07, 0, -.115, .275, 1], ['#4ae8ff', .14, .1, .1, 0, -.25, .14, 1]];
// a broken ring, flat: the gap is at the front right
const haloRing = [['#ffd23d', .3, .09, .11, 0, 0, -.3, 1], ['#ffd23d', .14, .09, .14, -.2, 0, -.2, 1], ['#ffd23d', .14, .09, .14, .2, 0, -.2, 1], ['#ffd23d', .11, .09, .3, -.3, 0, 0, 1], ['#ffd23d', .11, .09, .3, .3, 0, 0, 1],
  ['#ffd23d', .14, .09, .14, -.2, 0, .2, 1], ['#ffd23d', .2, .09, .11, -.05, 0, .3, 1], ['#fff3b0', .07, .07, .1, .2, 0, .26, 1], ['#ffffff', .2, .05, .09, -.44, 0, -.04], ['#ffffff', .2, .05, .09, .44, 0, -.04]];
const relicBall = [['#c8a272', .38, .38, .38, 0, 0, 0], ['#c8a272', .46, .26, .26, 0, 0, 0], ['#c8a272', .26, .46, .26, 0, 0, 0], ['#fff4da', .24, .19, .1, 0, .04, .2], ['#4a3020', .2, .06, .04, 0, .06, .26],
  ['#fff4da', .08, .2, .08, .08, .28, -.08], ['#fff4da', .2, .08, .08, -.28, -.08, .04], ['#4a3020', .48, .06, .06, 0, -.12, -.1]];
const molten = [['#ff8a2a', .24, .24, .24, 0, 0, 0, 1], ['#ff8a2a', .32, .12, .14, 0, 0, 0, 1], ['#ffd84a', .14, .3, .12, 0, 0, 0, 1], ['#6e5a68', .12, .08, .12, .08, .13, -.07], ['#6e5a68', .08, .12, .1, -.13, -.07, .06], ['#ffd84a', .08, .08, .14, 0, -.03, -.2, 1]];
const nail = [['#c0c8dc', .07, .07, .34, 0, 0, 0], ['#f0f4ff', .18, .18, .05, 0, 0, -.19], ['#f0f4ff', .045, .045, .09, 0, 0, .21], ['#c0c8dc', .08, .08, .06, 0, 0, .14]];
const babyJelly = [['#e86ad8', .36, .14, .36, 0, .06, 0], ['#ff9ae8', .24, .1, .24, 0, .17, 0], ['#8affff', .4, .05, .4, 0, -.02, 0, 1], ['#ffffff', .09, .09, .04, -.08, .07, .19, 1], ['#ffffff', .09, .09, .04, .08, .07, .19, 1],
  ['#2a1040', .04, .06, .04, -.08, .065, .21], ['#2a1040', .04, .06, .04, .08, .065, .21], ['#8affff', .06, .2, .06, -.12, -.13, .1, 1], ['#8affff', .06, .16, .06, .12, -.11, .1, 1], ['#8affff', .06, .18, .06, -.1, -.12, -.12, 1], ['#8affff', .06, .2, .06, .11, -.13, -.11, 1]];
const puffBall = [['#e8b844', .3, .3, .36, 0, 0, 0], ['#e8b844', .36, .22, .26, 0, 0, 0], ['#fff4da', .05, .5, .05, 0, 0, -.06], ['#fff4da', .52, .05, .05, 0, 0, .06], ['#fff4da', .05, .05, .48, 0, .08, 0],
  ['#ffffff', .34, .09, .06, 0, .06, .17], ['#4a2a50', .4, .05, .04, 0, .06, .2], ['#4a2a50', .12, .05, .04, 0, -.07, .19]];
const popcorn = [['#fff6e4', .2, .2, .2, 0, 0, 0, 0], ['#ffd86a', .14, .14, .14, .11, .08, .05, 0], ['#fff6e4', .15, .15, .15, -.11, .06, -.05, 0], ['#ffd86a', .13, .13, .13, -.04, -.11, .08, 0], ['#fff6e4', .13, .13, .13, .06, -.02, -.13, 0]];
// claws point +z, which is down when it drops
const craneClaw = [['#c8ccd8', .05, .05, .22, 0, 0, -.27], ['#d848c0', .24, .24, .14, 0, 0, -.1], ['#ffd23d', .26, .07, .07, 0, 0, -.1, 1],
  ['#c8ccd8', .07, .16, .07, 0, .17, -.01], ['#c8ccd8', .07, .07, .22, 0, .23, .12], ['#ff5ac8', .08, .14, .07, 0, .15, .24, 1],
  ['#c8ccd8', .07, .16, .07, 0, -.17, -.01], ['#c8ccd8', .07, .07, .22, 0, -.23, .12], ['#ff5ac8', .08, .14, .07, 0, -.15, .24, 1],
  ['#c8ccd8', .16, .07, .07, .17, 0, -.01], ['#c8ccd8', .07, .07, .22, .23, 0, .12], ['#ff5ac8', .14, .08, .07, .15, 0, .24, 1],
  ['#c8ccd8', .16, .07, .07, -.17, 0, -.01], ['#c8ccd8', .07, .07, .22, -.23, 0, .12], ['#ff5ac8', .14, .08, .07, -.15, 0, .24, 1]];
const plush = [['#b0784a', .24, .22, .2, 0, -.04, 0], ['#b0784a', .28, .22, .23, 0, .17, .01], ['#b0784a', .09, .18, .07, -.13, .36, 0], ['#8a5cb4', .09, .18, .07, .13, .36, 0], ['#f4dcb4', .13, .09, .07, 0, .13, .14],
  ['#2a1820', .05, .05, .04, -.07, .22, .13], ['#7dffb0', .06, .06, .04, .07, .22, .13, 1], ['#f4dcb4', .46, .08, .09, 0, .01, .02], ['#b0784a', .09, .12, .12, -.08, -.2, .04], ['#b0784a', .09, .12, .12, .08, -.2, .04], ['#e8384a', .3, .06, .24, 0, .065, 0], ['#fff6e4', .11, .11, .09, 0, -.08, -.13]];
const paperDart = [['#fffaf0', .48, .05, .12, 0, .04, -.18], ['#fffaf0', .32, .05, .12, 0, .04, -.07], ['#fffaf0', .18, .05, .12, 0, .04, .04], ['#fffaf0', .08, .05, .12, 0, .04, .15], ['#e85a4a', .05, .16, .34, 0, -.04, -.07], ['#e85a4a', .06, .06, .09, 0, .02, .23]];
const trapDown = [['#c89054', .46, .07, .58, 0, 0, 0], ['#8a5a2c', .42, .04, .54, 0, -.05, 0], ['#c8ccd8', .06, .2, .06, -.2, .12, -.02], ['#c8ccd8', .06, .2, .06, .2, .12, -.02], ['#c8ccd8', .46, .07, .07, 0, .23, -.02],
  ['#ffc82a', .18, .12, .16, 0, .09, .16], ['#fff4da', .06, .09, .06, -.12, .2, -.02], ['#fff4da', .06, .09, .06, .12, .2, -.02], ['#8a5a2c', .48, .05, .05, 0, .04, -.26]];
const toast = [['#eaaf5c', .3, .09, .28, 0, 0, -.02], ['#a8662c', .34, .1, .05, 0, 0, -.18], ['#a8662c', .05, .1, .28, -.17, 0, -.02], ['#a8662c', .05, .1, .28, .17, 0, -.02], ['#a8662c', .15, .1, .11, -.09, 0, .15], ['#a8662c', .15, .1, .11, .09, 0, .15],
  ['#ffd86a', .12, .11, .1, 0, 0, -.02]];
const stinger = [['#ffc82a', .2, .2, .14, 0, 0, -.2], ['#3a2410', .18, .18, .08, 0, 0, -.09], ['#ffc82a', .15, .15, .11, 0, 0, 0], ['#3a2410', .11, .11, .08, 0, 0, .09], ['#fff6c8', .06, .06, .2, 0, 0, .23, 1],
  ['#e4f4ff', .26, .045, .13, -.2, .08, -.14, 1], ['#e4f4ff', .26, .045, .13, .2, .08, -.14, 1]];

export const WEAPONS_C = [
  /* ---------- the Kite Monastery ---------- */
  { key: 't_kites_sig', creature: 'kites:sig', name: 'Kite Line', line: 'Run with it. It likes that.', rar: 1, act: 'boomer', mods: ['moving'],
    color: '#ff6a4a', verb: 'flew into', sfx: [380, 900, .22, 'triangle'], shot: kite,
    model: [['#a8743c', .24, .09, .09, 0, 0, 0], ['#fff4e0', .04, .04, .44, 0, 0, .27], ['#ffd23d', .07, .2, .12, 0, 0, .52], ['#ffd23d', .07, .46, .12, 0, 0, .64], ['#e8483a', .07, .7, .12, 0, 0, .76],
      ['#e8483a', .07, .46, .12, 0, 0, .88], ['#e8483a', .07, .2, .12, 0, 0, 1], ['#fff4e0', .09, .05, .58, 0, 0, .76, 1], ['#3a8ae8', .05, .1, .15, 0, -.34, .59]] },
  { key: 't_kites_novice', creature: 'kites:novice', name: 'Bellhead Bonker', line: 'He is still in there. He is used to it.', rar: 0, act: 'leap', mods: ['gust'],
    color: '#ffe58a', verb: 'rang', sfx: [392, 370, .5, 'triangle'], shot: null,
    model: [['#8a5228', .09, .09, .48, 0, 0, .13], ['#ffd23d', .1, .1, .1, 0, 0, .39], ['#469a88', .26, .26, .11, 0, 0, .48], ['#469a88', .34, .34, .2, 0, 0, .62],
      ['#ffd23d', .52, .52, .09, 0, 0, .755], ['#ffd23d', .38, .38, .05, 0, 0, .6], ['#8a5228', .12, .12, .1, 0, 0, .83]] },
  { key: 't_kites_koi', creature: 'kites:koi', name: 'Windsock Koi', line: 'Snapped its string. Kept the temper.', rar: 1, act: 'stream', mods: ['gust'],
    color: '#e8f6ff', verb: 'blew away', sfx: [180, 520, .4, 'sine'], shot: null,
    model: [['#8a5228', .08, .08, .72, 0, -.04, .24], ['#ffd23d', .34, .36, .08, 0, .16, .95], ['#a01c40', .22, .22, .09, 0, .16, .97], ['#ff5a3a', .26, .3, .22, 0, .16, .81], ['#fff6e4', .21, .24, .18, 0, .16, .61],
      ['#ff5a3a', .15, .16, .17, 0, .16, .44], ['#ffc81a', .06, .34, .13, 0, .16, .3], ['#ffffff', .3, .11, .1, 0, .24, .83, 1], ['#24102a', .32, .05, .05, 0, .24, .85]] },
  { key: 't_kites_flagwyrm', creature: 'kites:flagwyrm', name: 'Prayer Flags', line: 'Five wishes on a string. None for them.', rar: 3, act: 'wake', mods: ['weaken', 'coop'],
    color: '#ffc81a', verb: 'prayed over', sfx: [900, 1500, .35, 'sawtooth'], shot: null,
    model: [['#8a5228', .08, .08, 1.02, 0, .05, .36], ['#2a7aff', .05, .26, .13, 0, -.12, .12], ['#fff6e0', .05, .22, .13, 0, -.1, .27], ['#ff3a3a', .05, .28, .13, 0, -.13, .42], ['#24c468', .05, .22, .13, 0, -.1, .57], ['#ffc81a', .05, .26, .13, 0, -.12, .72],
      ['#c8382a', .26, .24, .22, 0, .08, .96], ['#c8382a', .19, .11, .17, 0, .02, 1.12], ['#ffd23d', .3, .07, .12, 0, .22, 1.03], ['#fff3d0', .06, .24, .06, -.09, .34, .9], ['#fff3d0', .06, .1, .16, .09, .43, .82],
      ['#ffe86a', .29, .08, .08, 0, .12, 1.04, 1], ['#fff3b0', .11, .09, .1, 0, -.07, 1.11, 1]] },

  /* ---------- the Boneyard of Gods ---------- */
  { key: 't_boneyard_sig', creature: 'boneyard:sig', name: 'Ring Robber’s Hook', line: 'The god would like a word about the ring.', rar: 2, act: 'hook', mods: ['coin', 'execute'],
    color: '#ffd23d', verb: 'unearthed', sfx: [700, 180, .14, 'square'], shot: ringHook,
    model: [['#b8bcd0', .085, .085, .82, 0, 0, .3], ['#c04a4a', .12, .12, .22, 0, 0, -.02], ['#b8bcd0', .085, .26, .085, 0, .12, .72], ['#b8bcd0', .085, .085, .3, 0, .25, .84], ['#b8bcd0', .085, .17, .085, 0, .14, .97],
      ['#ffd23d', .11, .07, .36, 0, -.04, .64, 1], ['#ffd23d', .11, .07, .36, 0, -.34, .64, 1], ['#ffd23d', .11, .23, .07, 0, -.19, .495, 1], ['#ffd23d', .11, .23, .07, 0, -.19, .785, 1], ['#4ae8ff', .15, .11, .11, 0, -.34, .64, 1]] },
  { key: 't_boneyard_finger', creature: 'boneyard:finger', name: 'Accusing Finger', line: 'It knows what you did.', rar: 1, act: 'beam', mods: ['execute'],
    color: '#ffe08a', verb: 'accused', sfx: [220, 660, .3, 'square'], shot: null,
    model: [['#e4dcc8', .1, .1, .24, 0, 0, -.02], ['#fff6e0', .24, .24, .1, 0, 0, .14], ['#e8a880', .2, .3, .24, 0, -.02, .31], ['#c87c60', .24, .2, .13, 0, -.09, .4], ['#c87c60', .24, .09, .2, 0, .16, .3],
      ['#e8a880', .15, .15, .36, 0, .07, .6], ['#e8a880', .13, .13, .2, 0, .07, .87], ['#ff6a8a', .1, .05, .15, 0, .16, .89], ['#ffe58a', .07, .07, .08, 0, .07, 1.01, 1]] },
  { key: 't_boneyard_halo', creature: 'boneyard:halo', name: 'Fallen Halo', line: 'Fell off somebody important. Still hums.', rar: 2, act: 'boomer', mods: ['coop', 'pierce'],
    color: '#fff3b0', verb: 'sanctified', sfx: [800, 1600, .25, 'triangle'], shot: haloRing,
    model: [['#ffd23d', .1, .11, .34, 0, -.3, .34, 1], ['#ffd23d', .1, .14, .14, 0, -.21, .1, 1], ['#ffd23d', .1, .34, .11, 0, .02, .02, 1], ['#ffd23d', .1, .14, .14, 0, .25, .11, 1], ['#ffd23d', .1, .11, .26, 0, .34, .3, 1],
      ['#ffd23d', .1, .14, .14, 0, -.21, .58, 1], ['#ffd23d', .1, .26, .11, 0, -.02, .67, 1], ['#fff3b0', .07, .09, .09, 0, .29, .64, 1], ['#ffffff', .05, .09, .2, 0, .44, .1], ['#ffffff', .05, .08, .15, 0, .53, .02]] },
  { key: 't_boneyard_scarab', creature: 'boneyard:scarab', name: 'Relic Roller', line: 'A beetle spent its whole life on this.', rar: 0, act: 'roll', mods: ['coin'],
    color: '#e8d0a0', verb: 'rolled up', sfx: [90, 60, .35, 'sawtooth'], shot: relicBall,
    model: [['#6a4424', .09, .09, .34, 0, 0, .04], ['#c8a272', .34, .34, .34, 0, 0, .44], ['#c8a272', .22, .54, .22, 0, 0, .44], ['#c8a272', .22, .22, .54, 0, 0, .44], ['#fff4da', .46, .18, .24, 0, .03, .44],
      ['#6a4424', .48, .08, .07, 0, .05, .385], ['#6a4424', .48, .08, .07, 0, .05, .495]] },

  /* ---------- the Anvil of the World ---------- */
  { key: 't_anvil_sig', creature: 'anvil:sig', name: 'Anvilhead', line: 'He was born with it. You are borrowing.', rar: 2, act: 'leap', mods: ['knock', 'quake'],
    color: '#ff8a2a', verb: 'flattened', sfx: [1100, 90, .3, 'square'], shot: null,
    model: [['#8a5228', .1, .1, .66, 0, 0, .18], ['#ffd23d', .14, .14, .07, 0, 0, -.18], ['#8a86a8', .22, .18, .24, 0, 0, .66], ['#8a86a8', .3, .12, .46, 0, -.15, .66], ['#b4b0d0', .34, .17, .48, 0, .165, .64],
      ['#b4b0d0', .22, .12, .16, 0, .17, .96], ['#b4b0d0', .12, .07, .14, 0, .19, 1.1], ['#ff7a1a', .24, .045, .4, 0, .27, .64, 1], ['#ffd84a', .36, .06, .1, 0, .17, .74, 1], ['#ff7a1a', .24, .06, .14, 0, 0, .66, 1]] },
  { key: 't_anvil_crucible', creature: 'anvil:crucible', name: 'Crucible Scoop', line: 'Do not lick. Do not even think it.', rar: 1, act: 'lob', mods: ['burn', 'trail'],
    color: '#ff8a2a', verb: 'poured on', sfx: [70, 220, .3, 'sawtooth'], shot: molten,
    model: [['#8a86a0', .08, .08, .62, 0, 0, .18], ['#9a6438', .12, .12, .18, 0, 0, -.02], ['#7a5c70', .34, .24, .32, 0, -.02, .63], ['#7a5c70', .24, .09, .22, 0, -.18, .63], ['#b4a8c0', .38, .07, .36, 0, .12, .63],
      ['#ff8a2a', .28, .06, .26, 0, .17, .63, 1], ['#ff8a2a', .1, .2, .08, 0, .03, .83, 1], ['#b4a8c0', .12, .07, .1, 0, .12, .84]] },
  { key: 't_anvil_nailback', creature: 'anvil:nailback', name: 'Nail Spitter', line: 'Hedgehog. Forge. Bad combination.', rar: 0, act: 'pellets', mods: ['knock'],
    color: '#ffb060', verb: 'nailed', sfx: [2200, 700, .08, 'square'], shot: nail,
    model: [['#8a5a44', .09, .2, .1, 0, -.1, 0], ['#8a5a44', .24, .22, .46, 0, .05, .22], ['#e8b488', .17, .15, .2, 0, .02, .53], ['#d8e0f0', .06, .06, .2, 0, .02, .73],
      ['#d8e0f0', .055, .6, .055, 0, .06, .1], ['#d8e0f0', .62, .055, .055, 0, .08, .24], ['#d8e0f0', .055, .54, .055, 0, .06, .37]] },
  { key: 't_anvil_pogo', creature: 'anvil:pogo', name: 'Pogo Hammer', line: 'It only knows how to arrive from above.', rar: 1, act: 'leap', mods: ['launch'],
    color: '#ffc23a', verb: 'boinged', sfx: [150, 720, .2, 'square'], shot: null,
    model: [['#e8383e', .09, .09, .66, 0, 0, .2], ['#3a2c28', .08, .34, .08, 0, 0, -.1], ['#c8ccd8', .2, .2, .05, 0, 0, .46], ['#c8ccd8', .2, .2, .05, 0, 0, .56], ['#8aa0d8', .26, .48, .28, 0, 0, .75],
      ['#ffc23a', .3, .1, .32, 0, .27, .75], ['#ffc23a', .3, .1, .32, 0, -.27, .75], ['#ff8a2a', .22, .4, .06, 0, 0, .91, 1], ['#ffffff', .28, .09, .07, 0, .1, .82]] },

  /* ---------- the Jellyfish Deep ---------- */
  { key: 't_jelly_sig', creature: 'jelly:sig', name: 'Jelly Bell', line: 'Ring for a baby. It bites.', rar: 2, act: 'pet', mods: ['chill'],
    color: '#8affff', verb: 'brooded on', sfx: [660, 990, .25, 'sine'], shot: babyJelly,
    model: [['#8a6af0', .09, .09, .48, 0, 0, .12], ['#ffd23d', .14, .14, .07, 0, 0, .39], ['#e86ad8', .46, .16, .46, 0, .06, .65], ['#ff9ae8', .34, .13, .34, 0, .2, .65], ['#ffc8f4', .2, .08, .2, 0, .3, .65],
      ['#8affff', .5, .05, .07, 0, -.04, .86, 1], ['#8affff', .07, .3, .07, 0, -.2, .48, 1], ['#8affff', .07, .22, .07, 0, -.16, .64, 1], ['#8affff', .07, .34, .07, 0, -.22, .81, 1],
      ['#2a1040', .48, .08, .07, 0, .07, .74], ['#fff6a0', .1, .07, .1, 0, .37, .65, 1]] },
  { key: 't_jelly_eel', creature: 'jelly:eel', name: 'Volt Eel', line: 'Hold the tail end. Only the tail end.', rar: 2, act: 'whip', mods: ['chain'],
    color: '#fff36b', verb: 'electrocuted', sfx: [1500, 120, .18, 'sawtooth'], shot: null,
    model: [['#2a78b8', .08, .08, .24, 0, 0, 0], ['#3a9ad8', .12, .12, .2, 0, .07, .19], ['#3a9ad8', .15, .15, .2, 0, .14, .36], ['#3a9ad8', .17, .17, .2, 0, .05, .53], ['#3a9ad8', .19, .19, .2, 0, -.03, .69],
      ['#5ab8f0', .28, .24, .28, 0, .02, .91], ['#d8fff0', .22, .07, .24, 0, -.17, .92], ['#fff36b', .05, .18, .15, 0, .3, .36, 1], ['#fff36b', .05, .16, .15, 0, .19, .6, 1], ['#fff36b', .05, .14, .16, 0, .2, .86, 1],
      ['#ffffff', .31, .08, .08, 0, .07, .97, 1]] },
  { key: 't_jelly_puffer', creature: 'jelly:puffer', name: 'Touchy Puffer', line: 'Put it down gently. Then leave.', rar: 0, act: 'mine', mods: ['venom'],
    color: '#c8ff5a', verb: 'pricked', sfx: [300, 620, .12, 'sine'], shot: puffBall,
    model: [['#4a2a50', .08, .08, .34, 0, 0, .04], ['#e8b844', .28, .42, .28, 0, 0, .42], ['#e8b844', .42, .28, .28, 0, 0, .42], ['#e8b844', .28, .28, .44, 0, 0, .42], ['#fff4da', .05, .66, .05, 0, 0, .42],
      ['#fff4da', .62, .05, .05, 0, -.06, .42], ['#4a2a50', .46, .09, .09, 0, .07, .48]] },
  { key: 't_jelly_hermit', creature: 'jelly:hermit', name: 'Hermit Helmet', line: 'The last tenant left it very clean.', rar: 1, act: 'dash', mods: ['guard'],
    color: '#ffc87a', verb: 'rammed', sfx: [160, 340, .2, 'square'], shot: null,
    model: [['#e8704a', .1, .1, .24, 0, 0, .02], ['#8a6428', .36, .09, .42, 0, -.09, .36], ['#e8b84a', .34, .22, .34, 0, .05, .36], ['#e8b84a', .2, .1, .22, 0, .2, .34], ['#4a2028', .38, .06, .22, 0, .05, .47],
      ['#e8383e', .09, .2, .4, 0, .34, .24], ['#e8704a', .14, .13, .34, 0, -.02, .7], ['#e8704a', .12, .07, .28, 0, -.2, .66], ['#8affd8', .41, .06, .07, 0, .05, .5, 1]] },
  { key: 't_jelly_squid', creature: 'jelly:squid', name: 'Squirt Gun', line: 'Point the worried end at them.', rar: 0, act: 'stream', mods: ['weaken'],
    color: '#a860f0', verb: 'inked', sfx: [520, 90, .16, 'sawtooth'], shot: null,
    model: [['#a880f4', .09, .22, .11, 0, -.11, .02], ['#e86488', .24, .26, .34, 0, .08, .18], ['#e86488', .08, .4, .13, 0, .08, .04], ['#ffffff', .28, .13, .11, 0, .12, .3],
      ['#a880f4', .07, .07, .34, 0, .14, .5], ['#a880f4', .07, .07, .3, 0, .01, .48], ['#a880f4', .3, .06, .05, 0, .11, .32]] },

  /* ---------- the Midnight Carnival ---------- */
  { key: 't_carnival_sig', creature: 'carnival:sig', name: 'Ringmaster Stilts', line: 'Ladies, gentlemen, and whatever you are.', rar: 3, act: 'whip', mods: ['charm', 'crit'],
    color: '#ff9a2e', verb: 'upstaged', sfx: [1300, 260, .2, 'sawtooth'], shot: null,
    model: [['#e8283e', .09, .09, .24, 0, 0, -.02], ['#f4ecd8', .09, .09, .24, 0, 0, .22], ['#e8283e', .09, .09, .24, 0, 0, .46], ['#f4ecd8', .09, .09, .24, 0, 0, .7], ['#ffd23d', .16, .16, .07, 0, 0, .85],
      ['#ff7a1f', .11, .1, .42, 0, .23, 1.11, 1], ['#ff7a1f', .11, .1, .42, 0, -.23, 1.11, 1], ['#ff7a1f', .11, .36, .1, 0, 0, .9, 1], ['#ff7a1f', .11, .36, .1, 0, 0, 1.32, 1], ['#ffe86a', .1, .14, .14, 0, 0, 1.11, 1],
      ['#3a2858', .3, .07, .36, 0, .31, 1.11], ['#3a2858', .22, .22, .22, 0, .45, 1.11], ['#e8283e', .24, .06, .24, 0, .38, 1.11], ['#ffd23d', .1, .16, .1, 0, -.13, .85]] },
  { key: 't_carnival_floss', creature: 'carnival:floss', name: 'Candyfloss Stick', line: 'Sticky. Very, very sticky.', rar: 0, act: 'swing', mods: ['root'],
    color: '#ff7ac0', verb: 'gummed up', sfx: [460, 230, .14, 'sine'], shot: null,
    model: [['#fff2d0', .07, .07, .52, 0, 0, .13], ['#ff7ac0', .34, .36, .3, 0, 0, .55], ['#ff7ac0', .24, .46, .2, 0, .03, .52], ['#ffc0e0', .26, .22, .2, 0, .14, .68], ['#ffc0e0', .38, .18, .2, 0, -.07, .48], ['#ff7ac0', .18, .2, .14, 0, -.02, .78]] },
  { key: 't_carnival_popper', creature: 'carnival:popper', name: 'Popcorn Cannon', line: 'Butter side toward the enemy.', rar: 0, act: 'cluster', mods: ['launch'],
    color: '#fff2b0', verb: 'popped off', sfx: [240, 1100, .09, 'square'], shot: popcorn,
    model: [['#e8283e', .09, .22, .1, 0, -.11, .02], ['#e8283e', .24, .24, .44, 0, .07, .24], ['#fff6e4', .26, .26, .09, 0, .07, .14], ['#fff6e4', .26, .26, .09, 0, .07, .34], ['#e8283e', .34, .34, .1, 0, .07, .5],
      ['#ffd86a', .2, .2, .14, 0, .12, .6], ['#fff6e4', .14, .14, .12, 0, -.01, .63]] },
  { key: 't_carnival_striker', creature: 'carnival:striker', name: 'Try-Your-Strength Mallet', line: 'Stand still. Breathe. DING.', rar: 1, act: 'slam', mods: ['still', 'launch'],
    color: '#ffd23d', verb: 'rang the bell on', sfx: [180, 1760, .4, 'triangle'], shot: null,
    model: [['#c8985a', .09, .09, .7, 0, 0, .18], ['#e8383e', .12, .12, .18, 0, 0, -.06], ['#3a62d8', .28, .42, .28, 0, 0, .66], ['#e8383e', .34, .11, .34, 0, .265, .66], ['#e8383e', .34, .11, .34, 0, -.265, .66],
      ['#fff6e4', .3, .07, .3, 0, .1, .66], ['#fff6e4', .3, .07, .3, 0, -.1, .66], ['#ffd23d', .16, .18, .12, 0, 0, .86, 1]] },
  { key: 't_carnival_claw', creature: 'carnival:claw', name: 'Claw Crane', line: 'One coin. It never grabs. Today it does.', rar: 2, act: 'strike', mods: ['pull', 'stun'],
    color: '#ff5ac8', verb: 'grabbed', sfx: [330, 990, .3, 'square'], shot: craneClaw,
    model: [['#d848c0', .09, .09, .56, 0, 0, .13], ['#ffd23d', .15, .15, .07, 0, 0, .43], ['#d848c0', .2, .26, .2, 0, 0, .57], ['#c8ccd8', .07, .07, .34, 0, .2, .78], ['#c8ccd8', .07, .07, .34, 0, -.2, .78],
      ['#ff5ac8', .09, .1, .09, 0, .17, .98, 1], ['#ff5ac8', .09, .1, .09, 0, -.17, .98, 1], ['#c8ccd8', .07, .1, .08, 0, .14, .63], ['#c8ccd8', .07, .1, .08, 0, -.14, .63], ['#ffd23d', .23, .09, .09, 0, 0, .57, 1]] },
  { key: 't_carnival_prize', creature: 'carnival:prize', name: 'Unclaimed Prize', line: 'Somebody won him once. Be nice.', rar: 1, act: 'pet', mods: ['heal'],
    color: '#7dffb0', verb: 'hugged', sfx: [520, 1040, .18, 'sine'], shot: plush,
    model: [['#c8985a', .07, .07, .34, 0, -.02, .04], ['#b0784a', .24, .24, .22, 0, -.02, .34], ['#b0784a', .26, .26, .24, 0, .2, .46], ['#b0784a', .09, .13, .09, 0, .38, .39], ['#8a5cb4', .09, .11, .09, 0, .37, .53],
      ['#f4dcb4', .14, .11, .09, 0, .15, .62], ['#b0784a', .26, .09, .2, 0, -.16, .48], ['#e8384a', .28, .07, .26, 0, .08, .42], ['#7dffb0', .29, .07, .07, 0, .25, .55, 1]] },

  /* ---------- the Paper Kingdom ---------- */
  { key: 't_origami_sig', creature: 'origami:sig', name: 'Chomp Fold', line: 'Pick a colour. Too late.', rar: 1, act: 'combo', mods: ['bleed'],
    color: '#ffc814', verb: 'chomped down on', sfx: [900, 300, .07, 'sawtooth'], shot: null,
    model: [['#4a9ad8', .09, .09, .22, 0, 0, 0], ['#e85a4a', .28, .34, .14, 0, 0, .17], ['#e85a4a', .26, .14, .36, 0, .17, .4], ['#e85a4a', .14, .1, .2, 0, .24, .66], ['#4a9ad8', .26, .14, .36, 0, -.17, .4],
      ['#4a9ad8', .14, .1, .2, 0, -.24, .66], ['#ffc814', .2, .18, .2, 0, 0, .3, 1], ['#fffdf4', .29, .07, .07, 0, .07, .52], ['#fffdf4', .29, .07, .07, 0, -.07, .44]] },
  { key: 't_origami_snips', creature: 'origami:snips', name: 'Great Scissors', line: 'Never run with these. Charge instead.', rar: 0, act: 'swing', mods: ['execute'],
    color: '#e8f0ff', verb: 'snipped', sfx: [2600, 1500, .08, 'square'], shot: null,
    model: [['#e8483c', .09, .2, .2, 0, .15, .06], ['#e8483c', .09, .2, .2, 0, -.15, .06], ['#e8483c', .11, .1, .16, 0, 0, .23], ['#a0a8d0', .06, .1, .26, 0, .065, .42], ['#a0a8d0', .06, .1, .26, 0, -.065, .42],
      ['#ffffff', .055, .09, .32, 0, .15, .69], ['#ffffff', .055, .09, .32, 0, -.15, .69]] },
  { key: 't_origami_brush', creature: 'origami:brush', name: 'Ink Brush', line: 'One stroke. A whole river of it.', rar: 1, act: 'wave', mods: ['chill'],
    color: '#7a7aff', verb: 'painted over', sfx: [140, 420, .26, 'sine'], shot: null,
    model: [['#d8783c', .09, .09, .58, 0, 0, .14], ['#ffd23d', .12, .12, .07, 0, 0, -.18], ['#e8403a', .05, .2, .07, 0, -.14, -.16], ['#ffd23d', .16, .16, .11, 0, 0, .48], ['#fff2d0', .22, .22, .14, 0, 0, .6],
      ['#6a4ac8', .25, .25, .13, 0, 0, .73], ['#6a4ac8', .17, .17, .1, 0, -.01, .84], ['#6a4ac8', .08, .08, .1, 0, -.02, .93], ['#8ab8ff', .08, .1, .08, 0, -.19, .77, 1]] },
  { key: 't_origami_frog', creature: 'origami:frog', name: 'Snapfold Frog', line: 'Press the back. Stand well clear.', rar: 0, act: 'leap', mods: ['first'],
    color: '#7ae86a', verb: 'hopped on', sfx: [200, 600, .1, 'triangle'], shot: null,
    model: [['#fff6e4', .07, .07, .4, 0, -.06, .06], ['#3cb45a', .26, .14, .34, 0, .01, .42], ['#3cb45a', .34, .1, .2, 0, .02, .68], ['#fff6e4', .36, .15, .12, 0, .17, .64],
      ['#2a8a48', .58, .07, .22, 0, -.08, .34], ['#2a8a48', .09, .24, .09, 0, .06, .26], ['#2a8a48', .38, .06, .06, 0, .18, .71]] },
  { key: 't_origami_dart', creature: 'origami:dart', name: 'Paper Darts', line: 'Folded out of your unfinished homework.', rar: 0, act: 'burst', mods: ['first'],
    color: '#fffaf0', verb: 'papercut', sfx: [1700, 2400, .06, 'triangle'], shot: paperDart,
    model: [['#e85a4a', .06, .14, .26, 0, -.05, .06], ['#fffaf0', .07, .28, .2, 0, .08, .08], ['#fffaf0', .07, .2, .2, 0, .05, .28], ['#fffaf0', .07, .12, .2, 0, .02, .48], ['#e85a4a', .07, .06, .16, 0, 0, .65],
      ['#fffaf0', .46, .05, .2, 0, .1, .1], ['#fffaf0', .26, .05, .24, 0, .07, .32]] },

  /* ---------- the Giant's Kitchen ---------- */
  { key: 't_kitchen_sig', creature: 'kitchen:sig', name: 'Cleaver of the Rat', line: 'The chef says it is perfectly clean.', rar: 1, act: 'cleave', mods: ['bleed'],
    color: '#ff6a5a', verb: 'filleted', sfx: [640, 130, .14, 'sawtooth'], shot: null,
    model: [['#8a5228', .1, .1, .32, 0, 0, .02], ['#ff8fa8', .05, .22, .06, 0, -.11, -.16], ['#d8382a', .12, .14, .09, 0, 0, .2], ['#c8ccd8', .07, .4, .6, 0, .09, .54], ['#8290b0', .09, .07, .62, 0, .31, .54],
      ['#ff5a4a', .09, .06, .6, 0, -.13, .54, 1], ['#3a2c40', .09, .09, .09, 0, .2, .74]] },
  { key: 't_kitchen_trap', creature: 'kitchen:trap', name: 'Snap Trap', line: 'Free cheese. No catch. One catch.', rar: 0, act: 'mine', mods: ['root'],
    color: '#ffc82a', verb: 'snapped', sfx: [180, 1400, .05, 'square'], shot: trapDown,
    model: [['#c89054', .09, .09, .26, 0, 0, 0], ['#c89054', .08, .44, .56, 0, 0, .4], ['#c8ccd8', .11, .07, .5, 0, .19, .4], ['#c8ccd8', .11, .26, .07, 0, .06, .18], ['#c8ccd8', .11, .26, .07, 0, .06, .62],
      ['#ffc82a', .16, .17, .2, .09, -.08, .44], ['#c89054', .12, .06, .5, 0, -.02, .4]] },
  { key: 't_kitchen_toaster', creature: 'kitchen:toaster', name: 'Toast Launcher', line: 'Set to Extremely Well Done.', rar: 0, act: 'bolt', mods: ['burn'],
    color: '#f0a444', verb: 'toasted', sfx: [120, 880, .12, 'square'], shot: toast,
    model: [['#d8382a', .09, .22, .1, 0, -.16, .02], ['#c4ccdc', .3, .3, .48, 0, .04, .24], ['#c4ccdc', .34, .07, .52, 0, -.11, .24], ['#d8382a', .4, .08, .1, 0, .08, .08],
      ['#eaaf5c', .2, .2, .13, 0, .26, .13], ['#eaaf5c', .2, .2, .13, 0, .29, .34], ['#eaaf5c', .2, .18, .12, 0, .04, .53]] },
  { key: 't_kitchen_salt', creature: 'kitchen:salt', name: 'Salt Shaker', line: 'Makes anything brittle taste better.', rar: 0, act: 'cone', mods: ['shatter'],
    color: '#f4fbff', verb: 'seasoned', sfx: [3000, 1800, .1, 'triangle'], shot: null,
    model: [['#8a94b8', .09, .09, .2, 0, 0, -.02], ['#b8e8f8', .34, .34, .26, 0, 0, .23], ['#ffffff', .36, .36, .16, 0, 0, .44], ['#b8e8f8', .26, .26, .08, 0, 0, .56], ['#8a94b8', .3, .3, .12, 0, 0, .66],
      ['#8a94b8', .2, .2, .07, 0, 0, .75], ['#ffffff', .24, .05, .05, 0, .04, .79]] },
  { key: 't_kitchen_pepper', creature: 'kitchen:pepper', name: 'Colonel’s Pepper Mill', line: 'Say when. He will not listen.', rar: 1, act: 'cone', mods: ['stun'],
    color: '#c89a6a', verb: 'peppered', sfx: [95, 75, .22, 'square'], shot: null,
    model: [['#b86a30', .26, .26, .24, 0, 0, .08], ['#7a4420', .17, .17, .2, 0, 0, .3], ['#b86a30', .27, .27, .22, 0, 0, .51], ['#fff8ee', .32, .08, .08, 0, -.07, .6], ['#3a54c0', .3, .3, .15, 0, 0, .69],
      ['#ffd23d', .33, .33, .06, 0, 0, .79], ['#d8dcea', .06, .28, .06, 0, .21, .69], ['#e0283a', .12, .11, .11, 0, .37, .69], ['#ff9a3a', .1, .1, .07, 0, 0, .85, 1]] },

  /* ---------- the Hall of Mirrors ---------- */
  { key: 't_mirror_sig', creature: 'mirror:sig', name: 'Glass Goblin Shiv', line: 'You, but sharper.', rar: 2, act: 'flurry', mods: ['back', 'crit'],
    color: '#8ae8ff', verb: 'reflected on', sfx: [2400, 1100, .05, 'sawtooth'], shot: null,
    model: [['#6a48b0', .09, .09, .24, 0, 0, 0], ['#8aa8f0', .12, .12, .07, 0, 0, -.14], ['#8aa8f0', .12, .2, .09, 0, 0, .15], ['#8aa8f0', .08, .14, .1, 0, .17, .13], ['#8aa8f0', .08, .14, .1, 0, -.17, .13],
      ['#8aa8f0', .07, .24, .24, 0, .02, .3], ['#b8d0ff', .065, .19, .24, 0, -.03, .52], ['#d8ecff', .06, .11, .2, 0, .02, .73], ['#4ae8ff', .09, .05, .66, 0, 0, .5, 1], ['#4ae8ff', .06, .09, .13, 0, .18, .43, 1],
      ['#ff2a5a', .15, .08, .07, 0, .03, .15, 1]] },
  { key: 't_mirror_glass', creature: 'mirror:glass', name: 'Looking Glass', line: 'Says you look great. Then it fires.', rar: 3, act: 'beam', mods: ['reflect', 'split'],
    color: '#a8d8ff', verb: 'outshone', sfx: [1600, 2800, .24, 'sine'], shot: null,
    model: [['#e0b04c', .09, .09, .42, 0, 0, .06], ['#e0b04c', .14, .14, .08, 0, 0, -.18], ['#d86a80', .12, .12, .13, 0, 0, .02], ['#e0b04c', .12, .18, .1, 0, 0, .31], ['#e0b04c', .12, .46, .09, 0, 0, .39],
      ['#e0b04c', .12, .09, .42, 0, .29, .63], ['#e0b04c', .12, .09, .42, 0, -.29, .63], ['#e0b04c', .12, .46, .09, 0, 0, .87], ['#6aa8ff', .07, .49, .39, 0, 0, .63, 1], ['#ffffff', .09, .3, .06, 0, .06, .56, 1],
      ['#ff5a8a', .14, .11, .11, 0, .38, .63, 1], ['#ffffff', .05, .05, .42, 0, .3, 1, 1], ['#ffffff', .05, .36, .05, 0, .3, 1, 1], ['#e0b04c', .1, .1, .12, 0, -.38, .63]] },
  { key: 't_mirror_swan', creature: 'mirror:swan', name: 'Both-Ways Swan Neck', line: 'Neither end agrees which is the front.', rar: 1, act: 'spin', mods: ['dodge'],
    color: '#c8d8ff', verb: 'swanned past', sfx: [560, 280, .2, 'triangle'], shot: null,
    model: [['#ffd86a', .12, .12, .14, 0, 0, 0, 1], ['#f4f6ff', .1, .1, .34, 0, 0, .23], ['#f4f6ff', .11, .24, .11, 0, .09, .4], ['#f4f6ff', .14, .15, .2, 0, .25, .49], ['#ff9a2a', .08, .07, .15, 0, .23, .645],
      ['#7a5ac8', .1, .1, .2, 0, 0, -.16], ['#7a5ac8', .11, .24, .11, 0, -.09, -.23], ['#7a5ac8', .14, .15, .18, 0, -.25, -.3], ['#ffd23d', .08, .07, .1, 0, -.23, -.43]] },

  /* ---------- the Great Hive ---------- */
  { key: 't_hive_sig', creature: 'hive:sig', name: 'Lance Bee Sting', line: 'Royal Guard issue. Finds its own way.', rar: 2, act: 'lance', mods: ['venom', 'homing'],
    color: '#ffc82a', verb: 'stung', sfx: [200, 1400, .15, 'sawtooth'], shot: stinger,
    model: [['#8a4a20', .09, .09, .28, 0, 0, -.01], ['#ffd23d', .13, .34, .08, 0, 0, .17], ['#ffb000', .16, .17, .07, 0, 0, .18, 1], ['#ffc82a', .2, .2, .22, 0, 0, .33], ['#3a2410', .18, .18, .1, 0, 0, .49],
      ['#ffc82a', .15, .15, .2, 0, 0, .64], ['#3a2410', .12, .12, .1, 0, 0, .79], ['#ffc82a', .09, .09, .18, 0, 0, .93], ['#fff6c8', .05, .05, .2, 0, 0, 1.12, 1], ['#e4f4ff', .05, .22, .17, 0, .21, .3], ['#e4f4ff', .05, .14, .15, 0, -.17, .3]] },
  { key: 't_hive_bear', creature: 'hive:bear', name: 'Squeeze Bear Paws', line: 'Squeeze gently. Punch otherwise.', rar: 1, act: 'flurry', mods: ['root'],
    color: '#ffb000', verb: 'bear-hugged', sfx: [260, 150, .07, 'square'], shot: null,
    model: [['#f0303a', .24, .24, .12, 0, 0, .03], ['#e89a18', .26, .36, .28, 0, 0, .23], ['#e89a18', .2, .11, .16, 0, .13, .43], ['#e89a18', .2, .11, .16, 0, 0, .44], ['#e89a18', .2, .11, .16, 0, -.13, .43],
      ['#fff4e0', .08, .06, .11, 0, .15, .56], ['#fff4e0', .08, .06, .11, 0, .02, .57], ['#fff4e0', .08, .06, .11, 0, -.11, .56], ['#ffd85a', .29, .15, .13, 0, -.04, .22, 1]] },
  { key: 't_hive_dipper', creature: 'hive:dipper', name: 'Honey Dipper', line: 'Slows everything. Mostly Tuesdays.', rar: 0, act: 'swing', mods: ['chill'],
    color: '#ffb000', verb: 'drizzled', sfx: [350, 180, .2, 'sine'], shot: null,
    model: [['#e8bc6c', .08, .08, .56, 0, 0, .14], ['#e8bc6c', .26, .26, .09, 0, 0, .46], ['#8a5418', .17, .17, .06, 0, 0, .535], ['#e8bc6c', .32, .32, .09, 0, 0, .61], ['#8a5418', .17, .17, .06, 0, 0, .685],
      ['#e8bc6c', .24, .24, .09, 0, 0, .76], ['#ffb000', .1, .22, .12, 0, -.2, .61]] },
  { key: 't_hive_nurse', creature: 'hive:nurse', name: 'Royal Jelly Spoon', line: 'Open wide. Doctor’s orders.', rar: 1, act: 'combo', mods: ['coop'],
    color: '#fff6a0', verb: 'spoon-fed', sfx: [480, 720, .12, 'triangle'], shot: null,
    model: [['#c8854a', .085, .085, .6, 0, 0, .15], ['#f07800', .12, .12, .14, 0, 0, -.02], ['#c8854a', .12, .34, .36, 0, 0, .61], ['#c8854a', .11, .22, .09, 0, 0, .82], ['#fff6a0', .16, .24, .25, 0, 0, .61, 1],
      ['#fff6a0', .1, .11, .12, 0, .2, .65, 1], ['#ffffff', .2, .14, .2, 0, .12, .31], ['#f07800', .22, .05, .06, 0, .12, .31], ['#f07800', .22, .11, .04, 0, .12, .31]] }
];
