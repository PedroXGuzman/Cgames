// Trophy weapons for the base_b and base_c creatures (CONTRACT3_LOOT.md sections 5 and 9). Pure data.
// A box is [color, w, h, d, x, y, z, glow]; grip at the origin, business end +z, +y up.
// `shot` is what flies, falls, waits or stands guard; null draws the model at 0.6.

/* ---------- shots ---------- */
// flat on its side so the knobs read from above while it spins
const fetchBone = [['#efe6cc', .1, .09, .5, 0, 0, 0], ['#efe6cc', .15, .11, .13, -.09, 0, .29], ['#efe6cc', .15, .11, .13, .09, 0, .29], ['#efe6cc', .15, .11, .13, -.09, 0, -.29], ['#efe6cc', .15, .11, .13, .09, 0, -.29], ['#d8344a', .13, .12, .09, 0, 0, -.08]];
// squats on its post and faces the foe
const perched = [['#aaa6c0', .3, .26, .28, 0, 0, 0], ['#8a86a2', .36, .12, .34, 0, -.17, .02], ['#aaa6c0', .24, .2, .22, 0, .2, .1], ['#efe6cc', .05, .14, .05, -.09, .35, .08], ['#efe6cc', .05, .14, .05, .09, .35, .08],
  ['#c8a878', .26, .28, .06, -.27, .14, -.08], ['#c8a878', .26, .28, .06, .27, .14, -.08], ['#ffb02e', .07, .06, .04, -.06, .22, .22, 1], ['#ffb02e', .07, .06, .04, .06, .22, .22, 1], ['#efe6cc', .12, .05, .04, 0, .12, .22]];
const impFork = [['#8a2a34', .08, .08, .4, 0, 0, -.1], ['#e8443a', .34, .07, .07, 0, 0, .12], ['#e8443a', .07, .07, .22, -.14, 0, .24], ['#e8443a', .07, .07, .28, 0, 0, .27], ['#e8443a', .07, .07, .22, .14, 0, .24],
  ['#ffb02a', .12, .1, .1, 0, 0, .42, 1], ['#ffd86a', .14, .12, .12, 0, 0, -.34, 1]];
const biteBox = [['#a4622c', .44, .2, .36, 0, -.12, 0], ['#7a8098', .47, .06, .39, 0, -.05, 0], ['#a4622c', .44, .12, .34, 0, .18, -.05], ['#7a8098', .09, .14, .37, 0, .18, -.04], ['#fff4dc', .38, .07, .05, 0, .03, .16], ['#fff4dc', .38, .07, .05, 0, .11, .11],
  ['#f06a9a', .18, .05, .28, 0, .01, .22], ['#ffe23d', .09, .08, .04, -.11, .2, .13, 1], ['#ffe23d', .09, .08, .04, .11, .2, .13, 1]];
const hatPin = [['#e0e6f4', .05, .05, .52, 0, 0, .04], ['#ff4a9a', .17, .17, .14, 0, 0, -.28, 1], ['#5ae8ff', .07, .07, .08, 0, 0, .33, 1], ['#e8d4b0', .14, .05, .05, 0, 0, -.14]];
const spear = [['#d8e0f0', .06, .06, .7, 0, 0, 0], ['#d8e0f0', .26, .05, .08, 0, 0, .24], ['#d8e0f0', .16, .05, .08, 0, 0, .32], ['#4affd8', .08, .08, .12, 0, 0, .4, 1], ['#c8a878', .05, .05, .22, .06, 0, -.42], ['#c8a878', .05, .05, .2, -.04, 0, -.56]];
const ownHead = [['#e8d8c8', .36, .34, .34, 0, 0, 0], ['#8a5830', .4, .1, .38, 0, .2, -.02], ['#8a5830', .4, .3, .1, 0, .02, -.2], ['#4aff6a', .1, .08, .04, -.09, .03, .18, 1], ['#4aff6a', .1, .08, .04, .09, .03, .18, 1],
  ['#3a2430', .16, .05, .04, 0, -.1, .18], ['#4aff6a', .2, .1, .2, 0, -.22, 0, 1], ['#8a5830', .1, .1, .2, 0, .14, -.33]];
// dropped point first, so the flame trails behind at -z
const waxDrop = [['#f4e2bc', .18, .18, .22, 0, 0, 0], ['#f4e2bc', .11, .11, .12, 0, 0, .16], ['#f4e2bc', .06, .06, .1, 0, 0, .26], ['#ff9a2a', .12, .12, .14, 0, 0, -.18, 1], ['#ffe06a', .07, .07, .12, 0, 0, -.3, 1]];
const paperLantern = [['#2a2030', .24, .24, .07, 0, 0, -.17], ['#f0402a', .36, .36, .28, 0, 0, 0], ['#f0402a', .44, .44, .14, 0, 0, 0], ['#2a2030', .24, .24, .07, 0, 0, .17], ['#ffd86a', .46, .09, .09, 0, .08, 0, 1], ['#ffd86a', .09, .46, .09, .09, 0, .01, 1], ['#f06a9a', .1, .24, .05, 0, -.3, .06]];
// stands upright: two faces and a crest
const totemPost = [['#8a5a34', .34, .26, .28, 0, -.2, 0], ['#d8b078', .28, .24, .26, 0, .06, 0], ['#8a48c8', .34, .09, .3, 0, .22, 0], ['#e8b83a', .08, .24, .07, -.1, .37, 0], ['#e8b83a', .08, .3, .07, 0, .4, 0], ['#e8b83a', .08, .24, .07, .1, .37, 0],
  ['#c86aff', .08, .07, .04, -.08, .09, .14, 1], ['#c86aff', .08, .07, .04, .08, .09, .14, 1], ['#c86aff', .2, .05, .04, 0, -.16, .15, 1], ['#fff4dc', .18, .06, .05, 0, -.27, .15], ['#e8b83a', .62, .09, .08, 0, .08, -.06]];
// a feather, barbs to the sides, quill point down
const quill = [['#fff3b0', .05, .05, .72, 0, .01, .02, 1], ['#f8f0dc', .28, .045, .22, 0, 0, -.22], ['#f8f0dc', .2, .045, .18, 0, 0, -.02], ['#c8923a', .14, .045, .16, 0, 0, .15], ['#c8923a', .16, .045, .08, 0, 0, -.38], ['#d8e0f0', .07, .07, .12, 0, 0, .42]];
const fang = [['#2a9a8a', .2, .16, .2, 0, 0, -.04], ['#2a9a8a', .14, .07, .16, 0, .03, .13], ['#1c6a62', .12, .05, .14, 0, -.09, .11], ['#9aff3a', .09, .07, .12, 0, -.03, .16, 1], ['#ffe23d', .22, .05, .05, 0, .06, .02, 1], ['#9aff3a', .08, .08, .12, 0, 0, -.22, 1]];
const puffBomb = [['#d8343a', .4, .24, .4, 0, .05, 0], ['#d8343a', .28, .14, .28, 0, .2, 0], ['#f4ecd8', .18, .16, .18, 0, -.13, 0], ['#f4ecd8', .42, .08, .11, 0, .08, .05], ['#f4ecd8', .11, .08, .42, -.06, .1, 0], ['#f4ecd8', .11, .05, .11, .04, .28, .03]];
// bursts out of the sky maw first
const diveWorm = [['#c8884a', .12, .12, .2, 0, 0, -.42], ['#a86a3a', .2, .2, .2, 0, .03, -.24], ['#c8884a', .28, .28, .2, 0, 0, -.06], ['#a86a3a', .36, .36, .2, 0, 0, .12], ['#c8884a', .46, .46, .14, 0, 0, .28],
  ['#fff4dc', .08, .08, .18, -.17, .17, .42], ['#fff4dc', .08, .08, .18, .17, .17, .42], ['#fff4dc', .08, .08, .18, -.17, -.17, .42], ['#fff4dc', .08, .08, .18, .17, -.17, .42], ['#ff5a7a', .24, .24, .05, 0, 0, .37, 1]];
// eyeball looking up, so the pink iris reads from the camera
const peeper = [['#f0eaf4', .28, .24, .28, 0, 0, 0], ['#ff6ac8', .18, .05, .18, 0, .135, .02, 1], ['#24102a', .08, .05, .08, 0, .155, .02], ['#7a4a9a', .3, .1, .07, 0, .08, -.16], ['#7a4a9a', .07, .07, .18, 0, -.02, -.24]];
const stingBulb = [['#c8702c', .3, .28, .3, 0, 0, 0], ['#8a4420', .2, .2, .12, 0, -.02, -.19], ['#8a4420', .1, .1, .18, 0, -.03, .22], ['#8a4420', .07, .12, .07, 0, -.11, .28], ['#8ae83a', .09, .11, .09, 0, -.22, .28]];
const tongueTip = [['#f06a9a', .26, .2, .2, 0, 0, .08], ['#ff9ac0', .18, .08, .14, 0, .12, .08], ['#f06a9a', .1, .07, .3, 0, -.02, -.14], ['#ffd0e0', .09, .06, .05, 0, .02, .2, 1]];

export const WEAPONS_F = [
  /* ---------- the restless dead and their keepers ---------- */
  { key: 't_bonehound', creature: 'bonehound', name: 'Fetching Bone', line: 'Throw it. Something brings it back.', rar: 0, act: 'boomer', mods: ['fear'],
    color: '#7ae4ff', verb: 'fetched', sfx: [330, 620, .12, 'square'], shot: fetchBone,
    model: [['#efe6cc', .09, .09, .58, 0, 0, .25], ['#efe6cc', .11, .17, .14, 0, .09, .57], ['#efe6cc', .11, .17, .14, 0, -.09, .57], ['#efe6cc', .1, .14, .1, 0, .07, -.07], ['#efe6cc', .1, .14, .1, 0, -.07, -.07],
      ['#d8344a', .12, .12, .09, 0, 0, .13], ['#b8ab8c', .1, .1, .06, 0, 0, .47]] },
  { key: 't_gargoyle', creature: 'gargoyle', name: 'Gargoyle Perch', line: 'Set it down. It hates being moved.', rar: 1, act: 'turret', mods: ['stun'],
    color: '#ffb02e', verb: 'petrified', sfx: [130, 70, .4, 'square'], shot: perched,
    model: [['#5a5670', .09, .09, .5, 0, 0, .14], ['#5a5670', .24, .08, .3, 0, -.02, .52], ['#9e9ab4', .2, .2, .18, 0, .17, .48], ['#9e9ab4', .2, .17, .2, 0, .35, .68], ['#efe6cc', .24, .15, .05, 0, .49, .63],
      ['#b07a50', .05, .36, .2, -.13, .37, .36], ['#b07a50', .05, .36, .2, .13, .37, .36], ['#ffb02e', .23, .07, .07, 0, .37, .74, 1], ['#9e9ab4', .18, .2, .07, 0, .12, .66]] },
  { key: 't_wraith', creature: 'wraith', name: 'Wraith Chain', line: 'The other end was somebody’s ankle.', rar: 3, act: 'whip', mods: ['root', 'mark'],
    color: '#4affd0', verb: 'shackled', sfx: [1400, 240, .28, 'sawtooth'], shot: null,
    model: [['#4a3c66', .1, .1, .26, 0, 0, -.02], ['#9a9eb4', .1, .22, .06, 0, 0, .13], ['#9a9eb4', .11, .05, .15, 0, 0, .22], ['#c8ccdc', .05, .12, .14, 0, -.03, .33], ['#9a9eb4', .11, .05, .15, 0, -.07, .44], ['#c8ccdc', .05, .12, .14, 0, -.07, .55],
      ['#9a9eb4', .11, .05, .15, 0, -.03, .66], ['#9a9eb4', .1, .34, .07, 0, 0, .76], ['#9a9eb4', .1, .07, .24, 0, .17, .87], ['#9a9eb4', .1, .07, .24, 0, -.17, .87], ['#4affd0', .14, .16, .16, 0, 0, .9, 1], ['#b07aff', .07, .07, .16, 0, 0, 1.07, 1],
      ['#b07aff', .06, .12, .06, 0, .28, .93, 1], ['#4a3c66', .05, .16, .09, 0, -.21, .5]] },
  { key: 't_banshee', creature: 'banshee', name: 'Banshee Wail', line: 'One long note. Nobody gets up after.', rar: 2, act: 'cone', mods: ['sleep', 'execute'],
    color: '#8af0e8', verb: 'keened over', sfx: [1250, 660, .6, 'sine'], shot: null,
    model: [['#58788a', .08, .08, .66, 0, 0, .22], ['#c4f0ea', .24, .2, .26, 0, .15, .72], ['#c4f0ea', .2, .08, .22, 0, -.14, .7], ['#1c2438', .17, .15, .18, 0, -.02, .68], ['#ffffff', .28, .09, .36, 0, .28, .64],
      ['#ffffff', .12, .08, .3, 0, .22, .4], ['#ffffff', .07, .26, .1, 0, .08, .54], ['#4affd8', .26, .06, .08, 0, .17, .79, 1], ['#a488ff', .05, .24, .05, 0, -.02, .96, 1], ['#a488ff', .05, .44, .05, 0, -.02, 1.1, 1]] },
  { key: 't_lich', creature: 'lich', name: 'Phylactery', line: 'Somebody’s entire soul. Handle roughly.', rar: 3, act: 'arc', mods: ['chill', 'boom'],
    color: '#3affb0', verb: 'soul-froze', sfx: [160, 1100, .3, 'triangle'], shot: null,
    model: [['#5a3c86', .08, .08, .74, 0, 0, .24], ['#e0b048', .14, .14, .07, 0, 0, .6], ['#e0b048', .24, .07, .3, 0, -.19, .83], ['#e0b048', .24, .07, .3, 0, .19, .83], ['#e0b048', .06, .36, .05, 0, 0, .69], ['#e0b048', .06, .36, .05, 0, 0, .98],
      ['#3affb0', .19, .28, .2, 0, 0, .835, 1], ['#d8fff0', .22, .12, .09, 0, .02, .835, 1], ['#efe6cc', .17, .15, .16, 0, .31, .82], ['#24102a', .19, .05, .05, 0, .31, .87], ['#4aa8ff', .06, .14, .06, 0, .47, .74, 1], ['#4aa8ff', .08, .08, .14, 0, 0, 1.13, 1],
      ['#4aa8ff', .06, .13, .06, 0, -.33, .9, 1], ['#e0b048', .12, .12, .08, 0, -.06, -.16]] },
  { key: 't_vampire', creature: 'vampire', name: 'Count’s Rapier', line: 'He bows first. Then he drinks.', rar: 2, act: 'thrust', mods: ['leech', 'crit'],
    color: '#ff2a4a', verb: 'drained', sfx: [1500, 2400, .09, 'triangle'], shot: null,
    model: [['#4a2668', .08, .08, .2, 0, 0, 0], ['#ff2a4a', .11, .11, .09, 0, 0, -.145, 1], ['#e0b048', .1, .34, .06, 0, 0, .13], ['#e0b048', .05, .05, .24, 0, -.17, .02], ['#8a1830', .05, .16, .12, 0, .2, .2], ['#8a1830', .05, .12, .09, 0, .3, .29],
      ['#8a1830', .05, .14, .12, 0, -.2, .2], ['#dce4f4', .05, .07, .84, 0, 0, .58], ['#ff2a4a', .07, .04, .52, 0, 0, .46, 1], ['#ff9ab0', .05, .05, .16, 0, 0, 1.07, 1]] },
  { key: 't_mummy', creature: 'mummy', name: 'Unwinding Wraps', line: 'Three thousand years of nap, unrolled.', rar: 1, act: 'whip', mods: ['sleep'],
    color: '#e8dcb8', verb: 'tucked in', sfx: [520, 130, .26, 'triangle'], shot: null,
    model: [['#e8dcb8', .2, .24, .2, 0, 0, 0], ['#2a58b8', .22, .07, .22, 0, 0, 0], ['#e8dcb8', .06, .09, .25, 0, .07, .2], ['#c4b088', .06, .09, .25, 0, -.05, .4], ['#e8dcb8', .06, .09, .25, 0, .08, .6], ['#c4b088', .06, .09, .25, 0, -.03, .8],
      ['#e8dcb8', .05, .26, .09, 0, -.16, .93], ['#3aff8a', .1, .09, .1, 0, .16, 0, 1], ['#e8b838', .23, .04, .14, 0, -.08, 0]] },
  { key: 't_scarecrow', creature: 'scarecrow', name: 'Crow Scythe', line: 'The crow was never scared of him.', rar: 1, act: 'cleave', mods: ['fear'],
    color: '#c888ff', verb: 'shooed', sfx: [960, 380, .22, 'sawtooth'], shot: null,
    model: [['#8a6238', .08, .08, .92, 0, 0, .28], ['#e8c858', .17, .17, .1, 0, 0, .64], ['#322c48', .14, .18, .2, 0, .08, .8], ['#e89a28', .06, .07, .12, 0, .08, .95], ['#ffd23d', .16, .05, .05, 0, .12, .85, 1],
      ['#c0c8dc', .05, .2, .15, 0, -.13, .82], ['#c0c8dc', .05, .2, .12, 0, -.29, .72], ['#c0c8dc', .05, .13, .09, 0, -.42, .62], ['#8a4a9a', .1, .22, .07, 0, -.13, .5]] },

  /* ---------- haunted things ---------- */
  { key: 't_mimic', creature: 'mimic', name: 'Mimic Tongue-Box', line: 'Leave it lying about. Somebody will.', rar: 1, act: 'mine', mods: ['coin', 'pull'],
    color: '#ffc83a', verb: 'swallowed', sfx: [240, 480, .07, 'square'], shot: biteBox,
    model: [['#7a8098', .08, .08, .32, 0, -.02, .02], ['#a4622c', .32, .18, .32, 0, -.11, .35], ['#a4622c', .32, .11, .32, 0, .24, .31], ['#7a8098', .34, .42, .06, 0, .06, .19], ['#fff4dc', .36, .09, .07, 0, .15, .44],
      ['#fff4dc', .36, .09, .07, 0, .15, .29], ['#fff4dc', .36, .09, .07, 0, .02, .37], ['#f06a9a', .15, .07, .34, 0, .01, .61], ['#ffe23d', .34, .06, .07, 0, .25, .39, 1]] },
  { key: 't_armor', creature: 'armor', name: 'Empty Gauntlets', line: 'Nobody inside. Still throws hands.', rar: 1, act: 'slam', mods: ['guard'], dual: true,
    color: '#3ac0ff', verb: 'clobbered', sfx: [640, 110, .2, 'square'], shot: null,
    model: [['#b8c0d4', .28, .3, .12, 0, 0, -.02], ['#e0b048', .31, .33, .045, 0, 0, .06], ['#3ac0ff', .17, .2, .08, 0, 0, .12, 1], ['#b8c0d4', .28, .27, .18, 0, 0, .24], ['#e0b048', .16, .05, .15, 0, .15, .23],
      ['#7e86a0', .29, .065, .18, 0, .1, .42], ['#8a92ac', .29, .065, .2, 0, 0, .43], ['#7e86a0', .29, .065, .16, 0, -.1, .41], ['#5e6478', .09, .08, .18, .17, -.11, .3]] },
  { key: 't_imp', creature: 'imp', name: 'Imp Trident', line: 'Three pokes. He insists on three.', rar: 0, act: 'burst', mods: ['burn'],
    color: '#ff7a2a', verb: 'jabbed', sfx: [820, 1700, .07, 'sawtooth'], shot: impFork,
    model: [['#8a2a34', .07, .07, .58, 0, 0, .16], ['#e8443a', .07, .42, .07, 0, 0, .47], ['#e8443a', .07, .07, .2, 0, .175, .6], ['#e8443a', .07, .07, .28, 0, 0, .64], ['#e8443a', .07, .07, .2, 0, -.175, .6],
      ['#efe2c0', .08, .13, .08, 0, 0, .8], ['#efe2c0', .07, .16, .07, 0, 0, -.125]] },
  { key: 't_djinn', creature: 'djinn', name: 'Wishing Lamp', line: 'Three wishes. It heard none of them.', rar: 3, act: 'vortex', mods: ['random', 'coin'],
    color: '#4ac8ff', verb: 'wished away', sfx: [200, 1300, .5, 'sine'], shot: null,
    model: [['#e8b83a', .07, .22, .06, 0, 0, -.04], ['#e8b83a', .07, .05, .16, 0, .09, .05], ['#e8b83a', .07, .05, .16, 0, -.09, .05], ['#e8b83a', .28, .2, .34, 0, 0, .28], ['#fff0a0', .34, .06, .28, 0, -.01, .28],
      ['#a8782c', .18, .08, .2, 0, -.14, .28], ['#a8782c', .2, .06, .2, 0, .12, .28], ['#4ac8ff', .1, .1, .1, 0, .19, .28, 1], ['#e8b83a', .12, .1, .2, 0, .03, .54], ['#e8b83a', .11, .13, .1, 0, .09, .66],
      ['#4ac8ff', .13, .14, .13, 0, .22, .72, 1], ['#8ae8ff', .18, .15, .17, 0, .37, .63, 1], ['#4ac8ff', .13, .12, .15, 0, .48, .5, 1], ['#ffd86a', .07, .07, .07, 0, .46, .82, 1]] },
  { key: 't_poppet', creature: 'poppet', name: 'Pin Poppet', line: 'Whoever it looks like, run.', rar: 2, act: 'seek', mods: ['mark', 'echo'],
    color: '#ff5aa0', verb: 'pinned', sfx: [1900, 950, .1, 'triangle'], shot: hatPin,
    model: [['#e0e6f4', .05, .05, .98, 0, 0, .41], ['#ff4a9a', .13, .13, .12, 0, 0, -.13, 1], ['#e8d4b0', .18, .22, .16, 0, 0, .46], ['#e8d4b0', .22, .2, .2, 0, .21, .46], ['#5ae8ff', .24, .07, .07, 0, .23, .51, 1],
      ['#e8d4b0', .34, .06, .07, 0, .04, .46], ['#d8508a', .16, .18, .12, 0, -.19, .46], ['#d8508a', .24, .07, .2, 0, .33, .43], ['#e0e6f4', .05, .16, .05, 0, .43, .38], ['#5ae8ff', .09, .09, .09, 0, .53, .38, 1], ['#ff4a9a', .2, .07, .06, 0, .02, .55, 1]] },

  /* ---------- the drowned, the headless, the candlelit ---------- */
  { key: 't_diver', creature: 'diver', name: 'Diving Harpoon', line: 'Reel them up. Slowly, for the bends.', rar: 1, act: 'lance', mods: ['pull'],
    color: '#4affd8', verb: 'reeled in', sfx: [150, 900, .14, 'square'], shot: spear,
    model: [['#6a4424', .09, .2, .1, 0, -.12, 0], ['#d0a444', .18, .18, .34, 0, .02, .14], ['#4affd8', .2, .09, .09, 0, .03, .12, 1], ['#a87c2c', .23, .23, .06, 0, .02, .33], ['#d8e0f0', .05, .05, .56, 0, .03, .62],
      ['#d8e0f0', .06, .22, .07, 0, .03, .83], ['#d8e0f0', .06, .08, .14, 0, .03, .95], ['#c8a878', .22, .17, .08, 0, -.1, .3], ['#8a90a8', .12, .12, .18, 0, .15, .06]] },
  { key: 't_dullahan', creature: 'dullahan', name: 'Own Head', line: 'He wants it back. It does not.', rar: 1, act: 'boomer', mods: ['crit'],
    color: '#4aff6a', verb: 'headbutted', sfx: [260, 190, .24, 'square'], shot: ownHead,
    model: [['#8a5830', .1, .1, .24, 0, .08, 0], ['#e8d8c8', .3, .32, .3, 0, 0, .3], ['#8a5830', .34, .1, .34, 0, .2, .28], ['#8a5830', .34, .3, .1, 0, .02, .13], ['#4aff6a', .33, .08, .07, 0, .04, .26, 1],
      ['#4aff6a', .33, .08, .07, 0, .04, .4, 1], ['#e8d8c8', .1, .1, .07, 0, -.03, .48], ['#3a2430', .32, .05, .18, 0, -.09, .34], ['#4aff6a', .09, .06, .09, 0, -.18, .27, 1]] },
  { key: 't_waxwick', creature: 'waxwick', name: 'Wax Candelabrum', line: 'Drips on everyone. Stand still, dear.', rar: 0, act: 'rain', mods: ['root'],
    color: '#ffc24a', verb: 'waxed', sfx: [430, 210, .45, 'triangle'], shot: waxDrop,
    model: [['#d0a444', .08, .08, .68, 0, 0, .24], ['#d0a444', .09, .54, .09, 0, 0, .46], ['#f4e2bc', .11, .11, .26, 0, .23, .62], ['#f4e2bc', .11, .11, .26, 0, -.23, .62],
      ['#ff8a1a', .08, .08, .13, 0, .23, .82], ['#ff8a1a', .09, .09, .17, 0, 0, .66], ['#ff8a1a', .08, .08, .13, 0, -.23, .82]] },
  { key: 't_lantern', creature: 'lantern', name: 'Paper Lantern Yo-yo', line: 'Walk the dog. Set fire to the dog.', rar: 0, act: 'flail', mods: ['burn'],
    color: '#ff6a2a', verb: 'singed', sfx: [590, 880, .15, 'sine'], shot: paperLantern,
    model: [['#2a2030', .07, .17, .09, 0, 0, 0], ['#ffd86a', .04, .04, .5, 0, 0, .28], ['#2a2030', .22, .22, .06, 0, 0, .55], ['#f0402a', .32, .32, .26, 0, 0, .69], ['#f0402a', .4, .4, .13, 0, 0, .69],
      ['#2a2030', .22, .22, .06, 0, 0, .83], ['#ffd86a', .42, .08, .09, 0, .08, .69]] },
  { key: 't_totem', creature: 'totem', name: 'Chatter Totem', line: 'It never stops. They have to stop it.', rar: 1, act: 'turret', mods: ['taunt'],
    color: '#c86aff', verb: 'talked at', sfx: [350, 700, .06, 'square'], shot: totemPost,
    model: [['#6a4428', .08, .08, .58, 0, 0, .18], ['#d8b078', .22, .24, .2, 0, 0, .54], ['#8a48c8', .24, .2, .18, 0, .01, .74], ['#c86aff', .26, .06, .05, 0, .05, .6, 1], ['#c86aff', .26, .05, .05, 0, .04, .77, 1],
      ['#e8b83a', .07, .24, .08, 0, .22, .77], ['#e8b83a', .07, .16, .08, 0, .18, .64], ['#fff4dc', .2, .07, .18, 0, -.17, .58], ['#e8b83a', .46, .08, .07, 0, .02, .72]] },

  /* ---------- beasts of scale and feather ---------- */
  { key: 't_drake', creature: 'drake', name: 'Drakeling Torch', line: 'He is small. His opinions are not.', rar: 2, act: 'stream', mods: ['burn', 'homing'],
    color: '#ff8a2a', verb: 'toasted', sfx: [90, 420, .3, 'sawtooth'], shot: null,
    model: [['#6a4424', .09, .09, .5, 0, 0, .13], ['#c8402a', .2, .2, .22, 0, .05, .49], ['#c8402a', .15, .09, .2, 0, .1, .68], ['#9a2c1c', .13, .06, .19, 0, -.08, .66], ['#f8eed4', .2, .06, .17, 0, .19, .38], ['#f8eed4', .13, .05, .12, 0, .25, .27],
      ['#e8804a', .34, .2, .05, 0, .07, .38], ['#ffe06a', .22, .05, .05, 0, .11, .55, 1], ['#ffe06a', .09, .09, .2, 0, .01, .81, 1], ['#ff8a2a', .16, .17, .12, 0, .02, .96, 1], ['#ff8a2a', .08, .1, .1, 0, .09, 1.07, 1]] },
  { key: 't_griffin', creature: 'griffin', name: 'Gryphon Quills', line: 'Plucked in flight. It noticed.', rar: 3, act: 'rain', mods: ['bleed'],
    color: '#ffd86a', verb: 'quilled', sfx: [1750, 520, .2, 'sine'], shot: quill,
    model: [['#6a4424', .1, .1, .22, 0, 0, 0], ['#ffd23d', .15, .15, .08, 0, 0, .15, 1], ['#c8923a', .05, .1, .24, 0, .11, .3], ['#f8f0dc', .05, .17, .3, 0, .22, .54], ['#c8923a', .05, .1, .22, 0, .33, .76], ['#fff3b0', .07, .045, .76, 0, 0, .55, 1],
      ['#f8f0dc', .05, .13, .48, 0, .02, .62], ['#c8923a', .05, .09, .2, 0, 0, .95], ['#c8923a', .05, .1, .24, 0, -.11, .3], ['#f8f0dc', .05, .17, .3, 0, -.22, .54], ['#c8923a', .05, .1, .22, 0, -.33, .76], ['#d8e0f0', .06, .06, .16, 0, 0, 1.12],
      ['#fff3b0', .05, .05, .14, 0, .39, .91, 1], ['#fff3b0', .05, .05, .14, 0, -.39, .91, 1]] },
  { key: 't_basilisk', creature: 'basilisk', name: 'Crown of the Stare', line: 'Do not look at the front. Please.', rar: 3, act: 'beam', mods: ['freeze', 'shatter'],
    color: '#ffe23d', verb: 'stared down', sfx: [2000, 2000, .25, 'square'], shot: null,
    model: [['#4a9a48', .09, .09, .66, 0, 0, .2], ['#2c6a34', .13, .13, .09, 0, 0, .06], ['#4a9a48', .16, .16, .1, 0, 0, .5], ['#e8b83a', .34, .34, .09, 0, 0, .61], ['#e8b83a', .07, .09, .24, 0, .2, .75], ['#e8b83a', .07, .09, .24, 0, -.2, .75],
      ['#e8b83a', .09, .07, .24, .2, 0, .75], ['#e8b83a', .09, .07, .24, -.2, 0, .75], ['#ffe23d', .26, .26, .2, 0, 0, .74, 1], ['#24102a', .28, .2, .05, 0, 0, .78], ['#9ae8ff', .07, .18, .07, 0, .36, .68, 1], ['#9ae8ff', .07, .13, .07, 0, .31, .56, 1],
      ['#9ae8ff', .07, .16, .07, 0, -.35, .7, 1], ['#4a9a48', .06, .2, .14, 0, -.14, .36]] },
  { key: 't_hydra', creature: 'hydra', name: 'Hydra Heads', line: 'Cut one off. Go on. See what happens.', rar: 3, act: 'burst', mods: ['split', 'venom'],
    color: '#9aff3a', verb: 'bit thrice', sfx: [480, 140, .16, 'sawtooth'], shot: fang,
    model: [['#1c6a62', .11, .11, .24, 0, 0, 0], ['#2a9a8a', .2, .26, .15, 0, 0, .17], ['#2a9a8a', .09, .09, .36, 0, 0, .4], ['#2a9a8a', .09, .26, .1, 0, .2, .27], ['#2a9a8a', .09, .26, .1, 0, -.2, .27], ['#2a9a8a', .17, .13, .22, 0, 0, .66],
      ['#2a9a8a', .17, .13, .26, 0, .33, .4], ['#2a9a8a', .17, .13, .26, 0, -.33, .4], ['#9aff3a', .11, .06, .1, 0, -.04, .8, 1], ['#9aff3a', .11, .06, .1, 0, .29, .56, 1], ['#9aff3a', .11, .06, .1, 0, -.37, .56, 1], ['#ffe23d', .19, .045, .05, 0, .03, .69, 1],
      ['#ffe23d', .19, .045, .05, 0, .36, .45, 1], ['#ffe23d', .19, .045, .05, 0, -.3, .45, 1]] },

  /* ---------- the green folk ---------- */
  { key: 't_treant', creature: 'treant', name: 'Treant Bough', line: 'Comes with a bird. The bird stays.', rar: 1, act: 'cleave', mods: ['root'],
    color: '#8ae85a', verb: 'planted', sfx: [200, 55, .26, 'triangle'], shot: null,
    model: [['#7a5a38', .12, .12, .68, 0, 0, .19], ['#7a5a38', .16, .16, .34, 0, .07, .66], ['#7a5a38', .07, .26, .07, 0, -.13, .48], ['#4ea03c', .28, .28, .24, 0, .2, .86], ['#78c850', .2, .2, .17, 0, -.01, .945],
      ['#4ea03c', .16, .14, .16, 0, -.28, .52], ['#3a9ae8', .1, .11, .15, 0, .39, .66], ['#ffc83a', .05, .05, .07, 0, .41, .77], ['#b8ff5a', .18, .06, .09, 0, .09, .58, 1]] },
  { key: 't_dryad', creature: 'dryad', name: 'Thorn Switch', line: 'Pretty at one end. Mind both.', rar: 0, act: 'whip', mods: ['bleed'],
    color: '#f88ac4', verb: 'lashed', sfx: [1150, 180, .11, 'sawtooth'], shot: null,
    model: [['#5a923a', .07, .07, .4, 0, 0, .08], ['#5a923a', .05, .05, .34, 0, .07, .43], ['#5a923a', .05, .05, .26, 0, .02, .71], ['#efe2c0', .045, .13, .06, 0, .1, .2], ['#efe2c0', .045, .13, .06, 0, -.02, .5],
      ['#f08ac0', .08, .18, .11, 0, .02, .82], ['#f08ac0', .18, .07, .09, 0, .02, .82]] },
  { key: 't_sporecap', creature: 'sporecap', name: 'Puffball Grenade', line: 'Hold your breath. Longer than that.', rar: 0, act: 'lob', mods: ['sleep'],
    color: '#f0b8d8', verb: 'spored', sfx: [120, 340, .18, 'sine'], shot: puffBomb,
    model: [['#f4ecd8', .1, .1, .42, 0, 0, .12], ['#f4ecd8', .3, .3, .05, 0, 0, .335], ['#d8343a', .46, .46, .1, 0, 0, .41], ['#d8343a', .36, .36, .1, 0, 0, .51], ['#d8343a', .2, .2, .08, 0, 0, .6],
      ['#f4ecd8', .39, .09, .09, 0, .07, .51], ['#f4ecd8', .09, .39, .09, .07, 0, .51]] },

  /* ---------- elementals ---------- */
  { key: 't_flamekin', creature: 'flamekin', name: 'Matchstick', line: 'Strike anywhere. Preferably on them.', rar: 0, act: 'stream', mods: ['feast'],
    color: '#ffa42a', verb: 'lit up', sfx: [2600, 500, .2, 'sawtooth'], shot: null,
    model: [['#dcae6c', .08, .08, .7, 0, 0, .21], ['#c8341c', .18, .18, .18, 0, 0, .63], ['#c8341c', .12, .12, .09, 0, 0, .765], ['#ffb02a', .14, .22, .12, 0, .16, .68], ['#ffb02a', .08, .15, .09, 0, .32, .62]] },
  { key: 't_tidekin', creature: 'tidekin', name: 'Tide Jar', line: 'A whole tide, badly corked.', rar: 0, act: 'wave', mods: ['pull'],
    color: '#3aa0f0', verb: 'washed out', sfx: [100, 380, .55, 'triangle'], shot: null,
    model: [['#c8925a', .09, .09, .18, 0, 0, 0], ['#c8925a', .36, .36, .24, 0, 0, .21], ['#c8925a', .15, .15, .12, 0, 0, .39], ['#c8925a', .28, .28, .06, 0, 0, .48], ['#2a86d8', .13, .15, .14, 0, 0, .58],
      ['#2a86d8', .14, .3, .12, 0, .14, .66], ['#e8f6ff', .18, .1, .2, 0, .31, .71]] },
  { key: 't_cragback', creature: 'cragback', name: 'Crag Knuckles', line: 'Two small mountains with a grudge.', rar: 1, act: 'slam', mods: ['shatter'], dual: true,
    color: '#6affe8', verb: 'crumbled', sfx: [75, 40, .3, 'square'], shot: null,
    model: [['#6a5038', .1, .1, .22, 0, 0, 0], ['#948e86', .3, .28, .28, 0, 0, .26], ['#bcb4a4', .22, .12, .14, 0, .11, .46], ['#bcb4a4', .24, .11, .16, 0, -.02, .48], ['#bcb4a4', .2, .1, .13, 0, -.14, .44],
      ['#6a9a4a', .32, .08, .2, 0, .16, .2], ['#6affe8', .08, .26, .08, 0, .31, .22, 1], ['#6affe8', .07, .17, .07, 0, .27, .35, 1], ['#6affe8', .32, .05, .1, 0, -.04, .28, 1]] },
  { key: 't_stormkin', creature: 'stormkin', name: 'Storm Rod', line: 'Third time it really means it.', rar: 2, act: 'arc', mods: ['stun', 'third'],
    color: '#ffe23d', verb: 'thunderstruck', sfx: [2400, 80, .22, 'square'], shot: null,
    model: [['#7a7e96', .08, .08, .72, 0, 0, .24], ['#3a4a96', .11, .11, .18, 0, 0, 0], ['#dce4f8', .3, .2, .26, 0, .02, .73], ['#dce4f8', .22, .18, .18, 0, .15, .68], ['#b4c2ea', .24, .13, .2, 0, -.05, .88],
      ['#ffe23d', .06, .2, .09, 0, -.19, .78, 1], ['#ffe23d', .06, .07, .2, 0, -.29, .84, 1], ['#ffe23d', .06, .19, .07, 0, -.4, .92, 1], ['#bfe8ff', .07, .07, .22, 0, .03, 1.09, 1], ['#bfe8ff', .06, .15, .06, 0, .33, .72, 1]] },
  { key: 't_rimeguard', creature: 'rimeguard', name: 'Rime Halberd', line: 'Freeze them, then knock politely.', rar: 2, act: 'cleave', mods: ['freeze', 'shatter'],
    color: '#a8e8ff', verb: 'iced', sfx: [1800, 300, .24, 'triangle'], shot: null,
    model: [['#4a6a9e', .08, .08, 1.02, 0, 0, .33], ['#2c3c6a', .11, .11, .2, 0, 0, 0], ['#e8f8ff', .17, .17, .09, 0, 0, .62], ['#7ac4f0', .07, .26, .2, 0, .17, .8], ['#7ac4f0', .06, .14, .32, 0, .33, .8], ['#c8f4ff', .05, .46, .07, 0, .25, .97, 1],
      ['#7ac4f0', .07, .2, .1, 0, -.15, .78], ['#ffffff', .07, .09, .28, 0, 0, 1.0, 1], ['#c8f4ff', .05, .17, .05, 0, -.13, .6, 1]] },

  /* ---------- crawlers, lurkers and odd stones ---------- */
  { key: 't_sandworm', creature: 'sandworm', name: 'Worm Call', line: 'Blow once. Lift your feet.', rar: 2, act: 'strike', mods: ['launch', 'trail'],
    color: '#ffb84a', verb: 'gulped up', sfx: [80, 160, .6, 'sawtooth'], shot: diveWorm,
    model: [['#fff4dc', .07, .07, .14, 0, 0, -.02], ['#c8884a', .13, .13, .2, 0, 0, .14], ['#a86a3a', .18, .18, .18, 0, .03, .32], ['#c8884a', .23, .23, .18, 0, .09, .48], ['#a86a3a', .3, .3, .16, 0, .17, .63],
      ['#fff4dc', .3, .07, .13, 0, .34, .75], ['#fff4dc', .3, .07, .13, 0, 0, .75], ['#ff5a7a', .2, .22, .07, 0, .17, .73, 1], ['#ffd86a', .08, .08, .08, 0, .22, .9, 1], ['#ffd86a', .06, .06, .06, 0, .08, 1.0, 1]] },
  { key: 't_gazer', creature: 'gazer', name: 'Gazer Orb', line: 'It circles. It watches. It tells.', rar: 1, act: 'orbit', mods: ['mark'],
    color: '#ff6ac8', verb: 'eyeballed', sfx: [660, 990, .3, 'sine'], shot: peeper,
    model: [['#7a4a9a', .09, .09, .24, 0, 0, .02], ['#7a4a9a', .2, .2, .07, 0, 0, .16], ['#f0eaf4', .3, .22, .28, 0, 0, .33], ['#f0eaf4', .24, .3, .22, 0, 0, .33], ['#7a4a9a', .33, .09, .3, 0, .18, .3],
      ['#ff6ac8', .33, .17, .17, 0, -.01, .35, 1], ['#24102a', .35, .08, .08, 0, -.01, .35], ['#7a4a9a', .05, .2, .05, 0, .31, .22], ['#ff6ac8', .11, .11, .11, 0, .44, .24, 1]] },
  { key: 't_scorpion', creature: 'scorpion', name: 'Stinger Flail', line: 'The tail is still a bit annoyed.', rar: 0, act: 'flail', mods: ['venom'],
    color: '#8ae83a', verb: 'stung', sfx: [950, 1300, .08, 'square'], shot: stingBulb,
    model: [['#8a4420', .09, .09, .22, 0, 0, 0], ['#c8702c', .12, .12, .13, 0, .01, .19], ['#c8702c', .13, .13, .13, 0, .1, .33], ['#c8702c', .14, .14, .13, 0, .2, .47], ['#c8702c', .22, .22, .22, 0, .17, .66],
      ['#8a4420', .08, .15, .09, 0, .03, .82], ['#8ae83a', .07, .1, .07, 0, -.1, .85]] },
  { key: 't_toad', creature: 'toad', name: 'Gulp Toad', line: 'Squeeze gently. Point away from face.', rar: 1, act: 'hook', mods: ['heal'],
    color: '#ff7ab0', verb: 'slurped', sfx: [190, 75, .15, 'sine'], shot: tongueTip,
    model: [['#3e6e2a', .36, .11, .14, 0, -.11, .03], ['#5ea23c', .32, .24, .32, 0, 0, .22], ['#5ea23c', .3, .16, .18, 0, .07, .44], ['#5ea23c', .3, .1, .11, 0, .2, .45], ['#ffe23d', .33, .06, .06, 0, .21, .48, 1],
      ['#e8e0b0', .28, .08, .26, 0, -.11, .26], ['#f06a9a', .1, .06, .34, 0, -.03, .66], ['#f06a9a', .15, .14, .12, 0, -.03, .86], ['#2c4a20', .31, .045, .13, 0, -.03, .47]] },
  { key: 't_moth', creature: 'moth', name: 'Dusk Moth Dust', line: 'A pinch of bedtime. Mind the sneeze.', rar: 0, act: 'wake', mods: ['sleep'],
    color: '#c8a0f8', verb: 'dusted', sfx: [1050, 1550, .35, 'sine'], shot: null,
    model: [['#e8c45a', .06, .06, .3, 0, 0, .05], ['#b890e8', .2, .2, .2, 0, 0, .29], ['#e8c45a', .15, .15, .06, 0, 0, .42], ['#b890e8', .05, .32, .26, 0, .25, .24], ['#b890e8', .05, .2, .18, 0, -.2, .22],
      ['#e8c45a', .07, .11, .11, 0, .29, .23], ['#efe4ff', .17, .17, .14, 0, .02, .54]] },
  { key: 't_lurker', creature: 'lurker', name: 'Lurker Rod', line: 'The puddle has arms. Stay dry.', rar: 1, act: 'pool', mods: ['pull'],
    color: '#e8708a', verb: 'dragged under', sfx: [260, 65, .42, 'sine'], shot: null,
    model: [['#8a3a5a', .08, .08, .6, 0, 0, .18], ['#c8506a', .26, .26, .24, 0, .02, .56], ['#e89ab0', .2, .1, .18, 0, .19, .53], ['#ffe23d', .28, .07, .07, 0, .06, .61, 1], ['#e89ab0', .07, .07, .26, 0, .08, .8],
      ['#e89ab0', .07, .18, .07, 0, .19, .9], ['#e89ab0', .07, .07, .28, 0, -.06, .83], ['#e89ab0', .07, .2, .07, 0, -.19, .66], ['#e89ab0', .07, .07, .2, 0, -.29, .76]] },
  { key: 't_lodestone', creature: 'lodestone', name: 'Lodestone', line: 'Everything wants to be its friend.', rar: 2, act: 'vortex', mods: ['knock', 'pep'],
    color: '#5ab8ff', verb: 'magnetised', sfx: [60, 520, .38, 'square'], shot: null,
    model: [['#8a8ea4', .09, .09, .42, 0, 0, .06], ['#d8303a', .16, .5, .15, 0, 0, .34], ['#d8303a', .16, .14, .34, 0, .18, .57], ['#d8303a', .16, .14, .34, 0, -.18, .57], ['#dce4f4', .17, .15, .15, 0, .18, .81], ['#dce4f4', .17, .15, .15, 0, -.18, .81],
      ['#5ab8ff', .05, .14, .05, 0, .05, .85, 1], ['#5ab8ff', .05, .13, .05, 0, -.06, .93, 1], ['#ff7a6a', .07, .07, .07, 0, .33, .9, 1], ['#ff7a6a', .06, .06, .06, 0, -.32, .97, 1], ['#7a7488', .11, .11, .11, 0, .01, 1.04]] },
  { key: 't_beetle', creature: 'beetle', name: 'Antler Charge', line: 'Head down. Legs going. No thoughts.', rar: 0, act: 'dash', mods: ['launch'],
    color: '#5ae0c0', verb: 'tossed', sfx: [210, 640, .13, 'square'], shot: null,
    model: [['#2a7a6a', .09, .09, .26, 0, 0, 0], ['#2a7a6a', .26, .32, .17, 0, 0, .2], ['#efe2c0', .08, .08, .4, 0, .14, .47], ['#efe2c0', .08, .2, .08, 0, .26, .52], ['#efe2c0', .08, .16, .08, 0, .21, .72],
      ['#efe2c0', .08, .08, .4, 0, -.14, .47], ['#efe2c0', .08, .17, .08, 0, -.06, .71]] }
];
