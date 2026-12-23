// Trophy weapons for scenes 1-9 (CONTRACT3_LOOT.md sections 5 and 9). Pure data.
// A box is [color, w, h, d, x, y, z, glow]; grip at the origin, business end +z, +y up.
// `shot` is what flies, walks, circles or stands up as a wall; null draws the model at 0.6.

/* ---------- shots and models used twice ---------- */
const slipper = [['#5a7ae0', .28, .055, .6, 0, -.11, .28], ['#ffc8d8', .3, .13, .24, 0, -.03, .06], ['#ffc8d8', .34, .24, .3, 0, .03, .44],
  ['#ffc8d8', .09, .34, .09, -.12, .3, .36], ['#ffc8d8', .09, .34, .09, .12, .3, .36], ['#ffffff', .13, .11, .08, 0, -.01, .62], ['#5a7ae0', .36, .055, .05, 0, .09, .57]];
const lamb = [['#f4f0ff', .34, .28, .3, 0, 0, 0, 1], ['#f4f0ff', .24, .12, .22, 0, .18, -.02, 1], ['#6a78e8', .19, .19, .12, 0, 0, .2], ['#6a78e8', .42, .07, .08, 0, .1, .15],
  ['#6a78e8', .06, .14, .06, -.1, -.18, .09], ['#6a78e8', .06, .14, .06, .1, -.18, .09], ['#6a78e8', .06, .14, .06, -.1, -.18, -.09], ['#6a78e8', .06, .14, .06, .1, -.18, -.09]];
const snore = [['#8ad8ff', .34, .34, .34, 0, 0, 0, 1], ['#d8a8ff', .44, .2, .2, 0, 0, 0, 1], ['#d8a8ff', .2, .44, .2, 0, 0, 0, 1], ['#8ad8ff', .2, .2, .44, 0, 0, 0, 1], ['#ffffff', .46, .08, .08, 0, .11, .09, 1]];
const hound = [['#ff3a6a', .17, .17, .36, 0, 0, 0], ['#ff3a6a', .13, .2, .13, 0, .13, .16], ['#ff3a6a', .15, .15, .24, 0, .27, .23], ['#ff3a6a', .06, .2, .07, -.07, .42, .17], ['#ff3a6a', .06, .2, .07, .07, .42, .17],
  ['#ff3a6a', .08, .2, .08, -.09, -.17, .13], ['#ff3a6a', .08, .2, .08, .09, -.17, .13], ['#ff3a6a', .08, .2, .08, -.09, -.17, -.13], ['#ff3a6a', .08, .2, .08, .09, -.17, -.13],
  ['#ffe23a', .08, .2, .08, 0, .13, -.19, 1], ['#ffffff', .05, .05, .05, -.05, .3, .355, 1], ['#ffffff', .05, .05, .05, .05, .3, .355, 1]];
const cogwheel = [['#d89a3a', .13, .42, .26, 0, 0, 0], ['#d89a3a', .13, .26, .42, 0, 0, 0], ['#d89a3a', .12, .6, .12, 0, 0, 0], ['#d89a3a', .12, .12, .6, 0, 0, 0],
  ['#d89a3a', .12, .12, .12, 0, .19, .19], ['#d89a3a', .12, .12, .12, 0, -.19, .19], ['#d89a3a', .12, .12, .12, 0, .19, -.19], ['#d89a3a', .12, .12, .12, 0, -.19, -.19],
  ['#7a5220', .17, .2, .2, 0, 0, 0], ['#c8281e', .19, .09, .09, 0, 0, .02]];
const gasbag = [['#d8a83a', .34, .3, .3, 0, 0, 0], ['#d8ff7a', .42, .18, .18, 0, 0, 0, 1], ['#d8ff7a', .18, .42, .18, 0, 0, 0, 1], ['#d8ff7a', .18, .18, .42, 0, 0, 0, 1], ['#e07a5a', .36, .06, .32, 0, .08, 0]];
const note = [['#bff2ff', .14, .14, .2, 0, -.12, 0, 1], ['#bff2ff', .06, .34, .06, 0, .06, .08, 1], ['#bff2ff', .06, .08, .18, 0, .2, .17, 1]];
const shard = [['#3a3a48', .08, .08, .24, 0, 0, 0], ['#3a3a48', .08, .28, .06, 0, 0, .15], ['#ff3a6a', .07, .26, .26, 0, .02, .31], ['#ffb02e', .07, .19, .22, 0, -.01, .55],
  ['#ff3a6a', .07, .12, .16, 0, 0, .73], ['#ffb02e', .05, .05, .08, 0, 0, .84], ['#3a3a48', .09, .045, .52, 0, 0, .45]];
const grublet = [['#3ae08a', .24, .24, .24, 0, 0, 0, 1], ['#ff6a3a', .28, .08, .28, 0, 0, 0, 1], ['#ffd23d', .1, .12, .1, 0, .18, 0, 1]];
const ball = [['#c8d0e8', .38, .26, .26, 0, 0, 0], ['#5a68a0', .26, .38, .26, 0, 0, 0], ['#8a9ac8', .26, .26, .38, 0, 0, 0],
  ['#5affea', .4, .08, .08, 0, .08, -.06, 1], ['#ff5ad8', .4, .08, .08, 0, -.08, .06, 1], ['#ffe86a', .08, .4, .08, .07, 0, .02, 1]];
const keep = [['#d8ccb4', .54, .22, .62, 0, 0, 0], ['#564c6c', .58, .26, .09, 0, 0, -.35], ['#564c6c', .56, .24, .05, 0, 0, -.14], ['#564c6c', .56, .24, .05, 0, 0, .12],
  ['#564c6c', .58, .26, .07, 0, 0, .32], ['#d8ccb4', .18, .22, .18, -.18, 0, .43], ['#d8ccb4', .18, .22, .18, .18, 0, .43], ['#a84450', .09, .24, .17, 0, 0, -.01]];
const die = [['#f4ecd8', .42, .42, .42, 0, 0, 0], ['#e85a5a', .44, .08, .08, 0, .12, -.12, 1], ['#e85a5a', .44, .08, .08, 0, 0, 0, 1], ['#e85a5a', .44, .08, .08, 0, -.12, .12, 1],
  ['#e85a5a', .08, .44, .08, -.11, 0, .11, 1], ['#e85a5a', .08, .44, .08, .11, 0, -.11, 1], ['#e85a5a', .1, .1, .44, 0, 0, 0, 1]];
const jaws = [['#e0342e', .34, .09, .42, 0, -.2, .34], ['#e0342e', .34, .09, .34, 0, .2, .3], ['#a01c20', .28, .36, .08, 0, 0, .13],
  ['#fff8e8', .36, .15, .08, 0, -.09, .51], ['#fff8e8', .36, .15, .08, 0, -.09, .31], ['#fff8e8', .36, .15, .08, 0, .09, .42], ['#fff8e8', .36, .15, .08, 0, .09, .22],
  ['#e8b82a', .07, .3, .11, 0, 0, .05], ['#ffffff', .24, .11, .11, 0, .29, .36, 1]];
const abc = [['#e8403a', .38, .38, .38, 0, 0, .22], ['#fff3d0', .4, .3, .3, 0, 0, .22], ['#3a78d8', .42, .22, .055, 0, -.025, .14], ['#3a78d8', .42, .22, .055, 0, -.025, .3],
  ['#3a78d8', .42, .055, .22, 0, .085, .22], ['#3a78d8', .42, .05, .16, 0, -.02, .22], ['#3a78d8', .18, .18, .18, 0, .28, .22]];
const coil = [['#ff5a8a', .34, .34, .07, 0, 0, -.24], ['#8ad83a', .34, .34, .07, 0, .03, -.11], ['#4ab8ff', .34, .34, .07, 0, 0, .02],
  ['#ff5a8a', .34, .34, .07, 0, -.03, .15], ['#8ad83a', .34, .34, .07, 0, 0, .28], ['#4ab8ff', .07, .07, .52, 0, 0, .02]];
const topToy = [['#c8ccd8', .05, .13, .05, 0, -.34, 0], ['#d848c0', .11, .11, .11, 0, -.23, 0], ['#d848c0', .22, .11, .22, 0, -.12, 0], ['#d848c0', .34, .2, .34, 0, .03, 0],
  ['#ffe23a', .37, .06, .37, 0, .03, 0, 1], ['#2ab8a8', .25, .08, .25, 0, .17, 0], ['#c8ccd8', .055, .18, .055, 0, .29, 0], ['#ff3a4a', .13, .09, .13, 0, .41, 0, 1]];
const tome = [['#a82c40', .36, .4, .08, 0, 0, .04], ['#a82c40', .42, .06, .44, 0, .25, .28], ['#f4ecd8', .34, .08, .36, 0, .18, .25], ['#a82c40', .42, .06, .44, 0, -.25, .28], ['#f4ecd8', .34, .08, .36, 0, -.18, .25],
  ['#ffffff', .36, .13, .06, 0, .09, .42], ['#ffffff', .36, .13, .06, 0, -.09, .34], ['#ff3a6a', .12, .045, .36, 0, -.04, .55], ['#ff8a1f', .15, .08, .15, 0, .31, .32, 1]];
const card = [['#ffffff', .26, .045, .36, 0, 0, 0, 1], ['#c8285a', .27, .05, .045, 0, 0, .09], ['#3a5ab8', .27, .05, .04, 0, 0, -.02], ['#3a5ab8', .27, .05, .04, 0, 0, -.11]];

export const WEAPONS_A = [
  /* ---------- the Sleeping Giant ---------- */
  { key: 't_sleeper_sig', creature: 'sleeper:sig', name: 'Bedbiter Jaw', line: 'Tuck them in. It does the rest.', rar: 2, act: 'combo', mods: ['sleep'],
    color: '#b8a8ff', verb: 'tucked in', sfx: [240, 90, .16, 'square'], shot: null,
    model: [['#7a4a2a', .09, .09, .34, 0, 0, .04], ['#e8b82a', .14, .14, .1, 0, 0, -.16], ['#7a4a2a', .36, .46, .1, 0, 0, .25],
      ['#ece8fa', .34, .09, .66, 0, -.19, .62], ['#6a5ad8', .36, .11, .66, 0, .19, .62], ['#ffffff', .4, .13, .18, 0, .23, .88],
      ['#fff3d0', .34, .14, .08, 0, .08, .9], ['#fff3d0', .3, .13, .08, 0, -.09, .84], ['#fff3d0', .28, .11, .07, 0, -.1, .62],
      ['#ff3a5a', .39, .07, .12, 0, .2, .52, 1], ['#ffe58a', .38, .13, .11, 0, .07, .25, 1]] },
  { key: 't_sleeper_sheep', creature: 'sleeper:sheep', name: 'Counting Staff', line: 'It counts for you. Do not listen.', rar: 0, act: 'bolt', mods: ['sleep'],
    color: '#d8d0ff', verb: 'counted out', sfx: [520, 300, .2, 'triangle'], shot: lamb,
    model: [['#a8743c', .08, .08, .68, 0, 0, .22], ['#f4f0ff', .32, .3, .26, 0, .02, .62], ['#f4f0ff', .22, .13, .2, 0, .23, .6], ['#6a78e8', .22, .26, .13, 0, -.04, .8],
      ['#6a78e8', .48, .13, .13, 0, .08, .62], ['#f4f0ff', .06, .07, .05, -.06, .02, .85], ['#f4f0ff', .06, .07, .05, .06, .02, .85]] },
  { key: 't_sleeper_walker', creature: 'sleeper:walker', name: 'Sleepwalker’s Slipper', line: 'It finds its own way back to bed.', rar: 0, act: 'boomer', mods: ['sleep'],
    color: '#ffc8d8', verb: 'slippered', sfx: [380, 620, .14, 'sine'], shot: slipper, model: slipper },
  { key: 't_sleeper_bubble', creature: 'sleeper:bubble', name: 'Snore Blower', line: 'Blow gently. Stand well back.', rar: 1, act: 'lob', mods: ['root', 'gust'],
    color: '#8ad8ff', verb: 'bubbled', sfx: [160, 420, .28, 'sine'], shot: snore,
    model: [['#8a6ae0', .09, .09, .46, 0, 0, .1], ['#d8a8ff', .1, .46, .08, 0, 0, .36], ['#d8a8ff', .1, .46, .08, 0, 0, .78], ['#d8a8ff', .1, .08, .36, 0, .2, .57], ['#d8a8ff', .1, .08, .36, 0, -.2, .57],
      ['#8ad8ff', .06, .3, .32, 0, 0, .57, 1], ['#ffffff', .08, .09, .07, 0, .07, .5], ['#8ad8ff', .18, .18, .18, 0, .26, .92, 1]] },

  /* ---------- the Birthday Siege ---------- */
  { key: 't_birthday_sig', creature: 'birthday:sig', name: 'Party Popper Mace', line: 'Nobody knows what is inside this one.', rar: 1, act: 'slam', mods: ['random'],
    color: '#ff4a8a', verb: 'popped', sfx: [200, 900, .12, 'sawtooth'], shot: null,
    model: [['#8a4ad8', .09, .09, .5, 0, 0, .12], ['#ff4a8a', .17, .17, .14, 0, 0, .42], ['#3ac8ff', .27, .27, .14, 0, 0, .56], ['#ff4a8a', .37, .37, .14, 0, 0, .7], ['#ffd23d', .44, .44, .07, 0, 0, .8, 1],
      ['#6ae04a', .1, .1, .09, .08, .17, .9], ['#ff4a8a', .09, .09, .08, -.1, -.11, .94], ['#3ac8ff', .08, .08, .08, -.03, .06, 1]] },
  { key: 't_birthday_candle', creature: 'birthday:candle', name: 'Trick Candle', line: 'Blow it out. Go on. Again.', rar: 0, act: 'swing', mods: ['burn', 'echo'],
    color: '#ffb02e', verb: 'relit', sfx: [700, 1100, .09, 'triangle'], shot: null,
    model: [['#ffb02e', .09, .09, .2, 0, 0, -.02], ['#ffb02e', .24, .24, .06, 0, 0, .1], ['#ff4a8a', .17, .17, .5, 0, 0, .38], ['#fff3d0', .19, .19, .08, 0, 0, .29], ['#fff3d0', .19, .19, .08, 0, 0, .5],
      ['#ffb02e', .15, .22, .15, 0, .03, .72], ['#fff3d0', .07, .11, .09, 0, .05, .83]] },
  { key: 't_birthday_blowout', creature: 'birthday:blowout', name: 'Blowout Horn', line: 'PAAARP.', rar: 0, act: 'cone', mods: ['gust'],
    color: '#8ad83a', verb: 'tooted', sfx: [310, 290, .25, 'sawtooth'], shot: null,
    model: [['#ff8a2a', .09, .09, .14, 0, 0, -.01], ['#28b8e8', .14, .14, .36, 0, 0, .23], ['#ff8a2a', .24, .24, .07, 0, 0, .43], ['#8ad83a', .15, .09, .3, 0, 0, .58],
      ['#8ad83a', .15, .24, .09, 0, .09, .74], ['#8ad83a', .15, .09, .16, 0, .21, .67], ['#ff8a2a', .17, .11, .07, 0, .14, .6]] },
  { key: 't_birthday_balloon', creature: 'birthday:balloon', name: 'Balloon-Animal Leash', line: 'He is a very good boy. Do not pop.', rar: 1, act: 'pet', mods: ['taunt'],
    color: '#ff3a6a', verb: 'squeaked at', sfx: [900, 1500, .1, 'sine'], shot: hound,
    model: [['#3ad0c0', .09, .14, .2, 0, 0, .06], ['#ffb02e', .045, .045, .4, 0, .04, .35], ['#ff3a6a', .16, .17, .34, 0, .12, .7], ['#ff3a6a', .13, .2, .13, 0, .26, .84], ['#ff3a6a', .15, .15, .24, 0, .39, .91],
      ['#ff3a6a', .17, .19, .07, 0, .54, .85], ['#ff3a6a', .17, .17, .08, 0, -.05, .59], ['#ff3a6a', .17, .17, .08, 0, -.05, .82], ['#ffe23a', .08, .2, .08, 0, .26, .55, 1]] },

  /* ---------- the Clockwork Heart ---------- */
  { key: 't_clock_sig', creature: 'clock:sig', name: 'Cuckoo Stilt', line: 'Every third poke, the bird comes out.', rar: 3, act: 'thrust', mods: ['echo', 'third'],
    color: '#ffd23d', verb: 'cuckooed', sfx: [880, 660, .18, 'triangle'], shot: null,
    model: [['#d8a84a', .09, .09, .7, 0, 0, .15], ['#8a5228', .15, .15, .09, 0, 0, -.22], ['#8a5228', .28, .3, .24, 0, 0, .62], ['#8a2e3a', .38, .09, .3, 0, .18, .62], ['#8a2e3a', .2, .09, .3, 0, .27, .62],
      ['#fff3d0', .31, .2, .18, 0, -.01, .62, 1], ['#2a1c18', .33, .11, .045, 0, .03, .62], ['#2a1c18', .33, .045, .09, 0, -.02, .65], ['#d8dce8', .08, .08, .07, 0, 0, .77], ['#d8dce8', .12, .12, .045, 0, 0, .83],
      ['#ffd23d', .17, .16, .18, 0, .01, .94, 1], ['#ff6a1f', .07, .07, .18, 0, 0, 1.11], ['#d8a84a', .045, .3, .045, 0, -.28, .56], ['#8a2e3a', .12, .16, .12, 0, -.47, .56]] },
  { key: 't_clock_cog', creature: 'clock:cog', name: 'Runaway Cog', line: 'Let go. It knows where it is going.', rar: 0, act: 'roll', mods: ['knock'],
    color: '#d89a3a', verb: 'run over', sfx: [130, 260, .2, 'square'], shot: cogwheel,
    model: [['#7a5220', .09, .09, .34, 0, 0, .1], ['#d89a3a', .12, .46, .3, 0, 0, .5], ['#d89a3a', .12, .3, .46, 0, 0, .5], ['#d89a3a', .11, .64, .13, 0, 0, .5], ['#d89a3a', .11, .13, .64, 0, 0, .5],
      ['#7a5220', .16, .21, .21, 0, 0, .5], ['#c8281e', .18, .09, .09, 0, 0, .52]] },
  { key: 't_clock_metronome', creature: 'clock:metronome', name: 'Metronome Needle', line: 'Keep the beat and it keeps getting faster.', rar: 1, act: 'flurry', mods: ['grow'],
    color: '#fff2d0', verb: 'ticked off', sfx: [1400, 900, .05, 'square'], shot: null,
    model: [['#d8a84a', .08, .08, .2, 0, 0, -.03], ['#d8a84a', .12, .12, .06, 0, 0, -.14], ['#8a4a28', .3, .28, .07, 0, 0, .09], ['#8a4a28', .21, .2, .07, 0, 0, .16], ['#8a4a28', .13, .12, .07, 0, 0, .23],
      ['#d8dce8', .045, .08, .72, 0, 0, .6], ['#ffd23d', .13, .22, .11, 0, 0, .68, 1], ['#d8dce8', .045, .045, .08, 0, 0, .98]] },

  /* ---------- Belly of the Leviathan ---------- */
  { key: 't_leviathan_sig', creature: 'leviathan:sig', name: 'Lamprey Whip', line: 'It holds on so you do not have to.', rar: 1, act: 'whip', mods: ['leech'],
    color: '#f4a890', verb: 'latched', sfx: [620, 110, .14, 'sawtooth'], shot: null,
    model: [['#3a1030', .09, .09, .24, 0, 0, 0], ['#f4a890', .12, .12, .2, 0, .02, .2], ['#3a1030', .11, .12, .1, 0, .08, .33], ['#f4a890', .11, .11, .2, 0, .12, .46], ['#3a1030', .11, .14, .12, 0, .06, .6],
      ['#f4a890', .22, .22, .2, 0, 0, .74], ['#fff6dc', .3, .3, .06, 0, 0, .87], ['#3a1030', .17, .17, .08, 0, 0, .9], ['#c8ff7a', .24, .07, .07, 0, .09, .76, 1]] },
  { key: 't_leviathan_whitecell', creature: 'leviathan:whitecell', name: 'Germ Warden Baton', line: 'You have been identified as an infection.', rar: 0, act: 'nova', mods: ['weaken'],
    color: '#c8a8ff', verb: 'disinfected', sfx: [260, 520, .22, 'square'], shot: null,
    model: [['#4a3a90', .09, .09, .24, 0, 0, 0], ['#4a3a90', .1, .1, .32, 0, 0, .28], ['#7a5ae0', .28, .28, .28, 0, 0, .6], ['#f4ecff', .58, .07, .08, 0, 0, .6],
      ['#f4ecff', .08, .58, .08, 0, 0, .6], ['#f4ecff', .08, .08, .48, 0, 0, .62], ['#f4ecff', .34, .34, .07, 0, 0, .6]] },
  { key: 't_leviathan_bladder', creature: 'leviathan:bladder', name: 'Burp Bladder', line: 'Squeeze. Apologise to no one.', rar: 1, act: 'lob', mods: ['venom', 'gust'],
    color: '#d8ff7a', verb: 'burped at', sfx: [110, 60, .3, 'sawtooth'], shot: gasbag,
    model: [['#e07a5a', .09, .09, .18, 0, 0, 0], ['#d8a83a', .4, .34, .32, 0, 0, .3], ['#d8a83a', .3, .46, .22, 0, 0, .3], ['#e07a5a', .42, .05, .24, 0, .07, .3], ['#8ab83a', .16, .16, .12, 0, .02, .5],
      ['#e07a5a', .25, .25, .07, 0, .02, .59], ['#d8ff7a', .15, .15, .14, 0, .1, .72, 1], ['#d8ff7a', .09, .09, .09, 0, .25, .82, 1]] },
  { key: 't_leviathan_dinghy', creature: 'leviathan:dinghy', name: 'Dinghy Oar', line: 'The rowboat wants it back. Teeth first.', rar: 0, act: 'cleave', mods: ['knock'],
    color: '#7ad8d0', verb: 'paddled', sfx: [190, 80, .18, 'triangle'], shot: null,
    model: [['#a8743c', .08, .08, .6, 0, 0, .14], ['#a8743c', .08, .22, .07, 0, 0, -.15], ['#3a8a9a', .12, .38, .38, 0, 0, .62], ['#fff3d0', .13, .4, .06, 0, 0, .56],
      ['#fff3d0', .06, .09, .08, 0, .22, .74], ['#fff3d0', .06, .09, .08, 0, -.22, .74]] },

  /* ---------- the Drowned Cathedral ---------- */
  { key: 't_cathedral_sig', creature: 'cathedral:sig', name: 'Bellback Clapper', line: 'For whom? For whoever is in front.', rar: 2, act: 'slam', mods: ['stun', 'third'],
    color: '#7affe8', verb: 'tolled', sfx: [330, 320, .45, 'sine'], shot: null,
    model: [['#e05a3a', .09, .09, .42, 0, 0, .08], ['#e05a3a', .36, .09, .09, 0, 0, .3], ['#d8902a', .18, .18, .1, 0, 0, .38], ['#d8902a', .32, .32, .28, 0, 0, .56], ['#d8902a', .46, .46, .09, 0, 0, .73],
      ['#7affe8', .34, .34, .055, 0, 0, .55, 1], ['#bff2ff', .17, .17, .15, 0, 0, .84, 1], ['#e05a3a', .09, .14, .17, -.2, .03, .39], ['#e05a3a', .09, .14, .17, .2, .03, .39], ['#6ab0a0', .11, .09, .11, 0, .2, .5]] },
  { key: 't_cathedral_organ', creature: 'cathedral:organ', name: 'Organ Pipes', line: 'Three notes. All of them rude.', rar: 1, act: 'burst', mods: ['gust'],
    color: '#bff2ff', verb: 'played out', sfx: [440, 440, .2, 'square'], shot: note,
    model: [['#7a4a2a', .09, .2, .09, 0, -.1, 0], ['#7a4a2a', .34, .14, .26, 0, 0, .14], ['#d8a84a', .1, .1, .66, 0, .14, .42], ['#d8a84a', .09, .09, .52, -.12, .08, .35], ['#d8a84a', .09, .09, .4, .12, .08, .29],
      ['#bff2ff', .13, .13, .05, 0, .14, .77, 1], ['#bff2ff', .11, .11, .045, -.12, .08, .63, 1], ['#bff2ff', .11, .11, .045, .12, .08, .51, 1], ['#c8489a', .08, .08, .24, 0, -.1, .22]] },
  { key: 't_cathedral_ray', creature: 'cathedral:ray', name: 'Stained-Glass Shard', line: 'Saint somebody. Mostly the sharp part.', rar: 0, act: 'lance', mods: ['bleed'],
    color: '#ff5a8a', verb: 'shattered', sfx: [1800, 700, .1, 'triangle'], shot: shard, model: shard },

  /* ---------- the Mushroom Rave ---------- */
  { key: 't_rave_sig', creature: 'rave:sig', name: 'Breakshroom Spinner', line: 'They cannot help dancing with you.', rar: 1, act: 'spin', mods: ['charm'],
    color: '#ff5ad8', verb: 'out-danced', sfx: [500, 1000, .16, 'square'], shot: null,
    model: [['#2a1c48', .09, .09, .2, 0, 0, -.02], ['#fff0d8', .14, .14, .36, 0, 0, .26], ['#fff0d8', .42, .42, .05, 0, 0, .44], ['#ff3ac0', .56, .56, .11, 0, 0, .52], ['#ff3ac0', .4, .4, .1, 0, 0, .62],
      ['#ff3ac0', .22, .22, .08, 0, 0, .7], ['#28d8d0', .12, .11, .13, .1, .2, .63, 1], ['#28d8d0', .13, .12, .11, -.17, -.11, .64, 1], ['#28d8d0', .11, .12, .1, .08, -.06, .73, 1]] },
  { key: 't_rave_bass', creature: 'rave:bass', name: 'Boombox', line: 'Wait for the drop.', rar: 2, act: 'nova', mods: ['knock', 'echo'],
    color: '#5affea', verb: 'dropped the bass on', sfx: [90, 40, .35, 'square'], shot: null,
    model: [['#d8dce8', .07, .07, .32, 0, 0, .1], ['#d8dce8', .06, .09, .06, 0, -.05, -.03], ['#d8dce8', .06, .09, .06, 0, -.05, .23], ['#8a3ae0', .2, .34, .7, 0, -.24, .14],
      ['#ff5ad8', .23, .22, .22, 0, -.26, -.05, 1], ['#5affea', .23, .22, .22, 0, -.26, .33, 1], ['#2a2438', .25, .09, .09, 0, -.26, -.05], ['#2a2438', .25, .09, .09, 0, -.26, .33],
      ['#5affea', .22, .07, .1, 0, -.14, .14, 1], ['#d8dce8', .045, .36, .045, 0, .09, .44]] },
  { key: 't_rave_conga', creature: 'rave:conga', name: 'Conga Line', line: 'One, two, three, KICK.', rar: 0, act: 'pellets', mods: ['grow'],
    color: '#3ae08a', verb: 'conga’d', sfx: [350, 700, .11, 'square'], shot: grublet,
    model: [['#3ae08a', .15, .15, .18, 0, 0, .02], ['#ff6a3a', .19, .19, .18, 0, .04, .2], ['#3ae08a', .23, .23, .18, 0, 0, .38], ['#ff6a3a', .28, .28, .23, 0, .05, .58],
      ['#ffd23d', .14, .12, .12, 0, .25, .58], ['#ffd23d', .07, .11, .06, 0, .36, .58], ['#ffd23d', .2, .07, .06, 0, -.02, .7]] },
  { key: 't_rave_mirror', creature: 'rave:mirror', name: 'Mirrorball Flail', line: 'Every facet has a different idea.', rar: 1, act: 'flail', mods: ['random'],
    color: '#c8d0e8', verb: 'dazzled', sfx: [1200, 1800, .12, 'sine'], shot: ball,
    model: [['#4a4466', .09, .09, .3, 0, 0, 0], ['#4a4466', .13, .13, .06, 0, 0, -.17], ['#c8ccd8', .045, .1, .1, 0, 0, .19], ['#c8ccd8', .1, .045, .1, 0, 0, .27],
      ['#c8d0e8', .38, .26, .26, 0, 0, .5], ['#5a68a0', .26, .38, .26, 0, 0, .5], ['#8a9ac8', .26, .26, .38, 0, 0, .5], ['#5affea', .4, .08, .08, 0, .08, .44, 1], ['#5affea', .08, .4, .08, .07, 0, .52, 1]] },

  /* ---------- the Mad King's Board ---------- */
  { key: 't_chess_sig', creature: 'chess:sig', name: 'Knight’s L-Blade', line: 'Two forward, one sideways, all of it sharp.', rar: 3, act: 'dash', mods: ['back', 'third'],
    color: '#ff6a4a', verb: 'forked', sfx: [800, 160, .16, 'sawtooth'], shot: null,
    model: [['#4a4260', .09, .09, .24, 0, 0, -.01], ['#e8b82a', .34, .1, .07, 0, 0, .14], ['#fff4da', .07, .2, .82, 0, 0, .58], ['#ff4a2a', .09, .055, .74, 0, 0, .54, 1],
      ['#fff4da', .07, .44, .22, 0, .3, .88], ['#ff4a2a', .09, .38, .055, 0, .24, .88, 1], ['#fff4da', .06, .13, .11, 0, .57, .93],
      ['#fff4da', .14, .2, .14, 0, .03, -.19], ['#fff4da', .11, .1, .1, 0, -.02, -.3], ['#ff4a2a', .16, .055, .055, 0, .07, -.21, 1], ['#4a4260', .12, .1, .055, 0, .17, -.15], ['#c8485a', .055, .22, .06, 0, .06, -.095]] },
  { key: 't_chess_pawn', creature: 'chess:pawn', name: 'Promotion Pike', line: 'Push far enough and get a crown.', rar: 1, act: 'thrust', mods: ['grow'],
    color: '#ffd23d', verb: 'promoted', sfx: [520, 780, .1, 'triangle'], shot: null,
    model: [['#8a5a2b', .075, .075, .74, 0, 0, .15], ['#ece4d0', .18, .18, .07, 0, 0, .51], ['#ece4d0', .23, .23, .16, 0, 0, .61], ['#ffd23d', .29, .29, .07, 0, 0, .72],
      ['#ffd23d', .08, .08, .13, 0, .13, .8], ['#ffd23d', .08, .08, .13, 0, -.13, .8], ['#eef4ff', .09, .09, .2, 0, 0, .85, 1], ['#c8485a', .045, .17, .22, 0, -.12, .36]] },
  { key: 't_chess_rook', creature: 'chess:rook', name: 'Keep Masonry', line: 'Some assembly. Instantly.', rar: 0, act: 'wall', mods: ['knock'],
    color: '#d8ccb4', verb: 'walled off', sfx: [100, 55, .26, 'triangle'], shot: keep,
    model: [['#564c6c', .09, .09, .32, 0, 0, .02], ['#564c6c', .34, .34, .07, 0, 0, .2], ['#d8ccb4', .3, .3, .36, 0, 0, .39], ['#564c6c', .37, .37, .08, 0, 0, .59],
      ['#d8ccb4', .37, .11, .13, 0, .13, .69], ['#d8ccb4', .37, .11, .13, 0, -.13, .69], ['#a84450', .32, .1, .11, 0, 0, .39]] },
  { key: 't_chess_bishop', creature: 'chess:bishop', name: 'Sidelong Crozier', line: 'Never looks where it is pointing.', rar: 0, act: 'beam', mods: ['back'],
    color: '#d8a8c8', verb: 'excommunicated', sfx: [990, 330, .22, 'sine'], shot: null,
    model: [['#4c4468', .075, .075, .66, 0, 0, .14], ['#9a3a58', .15, .15, .08, 0, 0, .49], ['#e4dcc8', .08, .32, .09, 0, .13, .56], ['#e4dcc8', .08, .09, .26, 0, .29, .66],
      ['#e4dcc8', .08, .2, .08, 0, .19, .755], ['#e4dcc8', .08, .07, .11, 0, .11, .69], ['#9a3a58', .12, .09, .09, 0, .17, .66]] },
  { key: 't_chess_die', creature: 'chess:die', name: 'Loaded Cube', line: 'Comes up six suspiciously often.', rar: 1, act: 'lob', mods: ['random', 'bounce'],
    color: '#ff7a6a', verb: 'snake-eyed', sfx: [600, 240, .07, 'square'], shot: die,
    model: [['#f4ecd8', .34, .34, .34, 0, 0, .22], ['#e85a5a', .36, .07, .07, 0, .09, .13, 1], ['#e85a5a', .36, .07, .07, 0, 0, .22, 1], ['#e85a5a', .36, .07, .07, 0, -.09, .31, 1],
      ['#e85a5a', .07, .36, .07, .08, 0, .3, 1], ['#e85a5a', .09, .09, .36, 0, 0, .22, 1], ['#c8485a', .11, .09, .18, -.09, -.21, .25], ['#c8485a', .11, .09, .18, .09, -.21, .25]] },

  /* ---------- the Toybox ---------- */
  { key: 't_toybox_sig', creature: 'toybox:sig', name: 'Chatterjaws', line: 'Wind it, point it, run the other way.', rar: 1, act: 'seek', mods: ['bleed'],
    color: '#ff5a4a', verb: 'chomped', sfx: [240, 480, .06, 'square'], shot: jaws, model: jaws },
  { key: 't_toybox_blocks', creature: 'toybox:blocks', name: 'Alphabet Block', line: 'A is for Ow.', rar: 0, act: 'bolt', mods: ['stun'],
    color: '#5a98f8', verb: 'spelled out', sfx: [280, 140, .09, 'triangle'], shot: abc, model: abc },
  { key: 't_toybox_spring', creature: 'toybox:spring', name: 'Stair Spring', line: 'Boing. Boing. Boing. Ow.', rar: 0, act: 'ricochet', mods: ['launch'],
    color: '#ff5a8a', verb: 'sprung', sfx: [150, 900, .24, 'sine'], shot: coil,
    model: [['#4ab8ff', .09, .09, .2, 0, 0, -.01], ['#4ab8ff', .06, .06, .56, 0, 0, .37], ['#ff5a8a', .3, .3, .07, 0, 0, .14], ['#8ad83a', .3, .3, .07, 0, .03, .27], ['#4ab8ff', .3, .3, .07, 0, 0, .4],
      ['#ff5a8a', .3, .3, .07, 0, -.03, .53], ['#8ad83a', .3, .3, .07, 0, 0, .66]] },
  { key: 't_toybox_chimp', creature: 'toybox:chimp', name: 'Little Cymbals', line: 'He only knows one song. CLANG.', rar: 1, act: 'nova', mods: ['stun'],
    color: '#ffd23d', verb: 'clanged', sfx: [1600, 1300, .3, 'square'], shot: null,
    model: [['#8a5a3a', .12, .12, .18, 0, 0, .03], ['#ffd23d', .055, .46, .3, -.1, -.03, .3], ['#ffd23d', .055, .3, .46, -.1, -.03, .3], ['#e8403a', .09, .12, .12, -.1, -.03, .3],
      ['#ffe880', .055, .4, .26, .1, .12, .56], ['#ffe880', .055, .26, .4, .1, .12, .56], ['#e8403a', .09, .11, .11, .1, .12, .56], ['#e8403a', .24, .06, .2, 0, 0, .16], ['#fffbe0', .06, .09, .09, .1, .3, .72, 1]] },
  { key: 't_toybox_top', creature: 'toybox:top', name: 'Humming Top', line: 'Hmmmmmmmm.', rar: 1, act: 'orbit', mods: ['knock'],
    color: '#ff7ad8', verb: 'spun out', sfx: [220, 260, .4, 'sawtooth'], shot: topToy,
    model: [['#c8ccd8', .055, .055, .2, 0, 0, .04], ['#c8ccd8', .05, .13, .05, 0, -.34, .28], ['#d848c0', .11, .11, .11, 0, -.23, .28], ['#d848c0', .22, .11, .22, 0, -.12, .28], ['#d848c0', .34, .2, .34, 0, .03, .28],
      ['#ffe23a', .37, .06, .37, 0, .03, .28, 1], ['#2ab8a8', .25, .08, .25, 0, .17, .28], ['#c8ccd8', .055, .18, .055, 0, .29, .28], ['#ff3a4a', .13, .09, .13, 0, .41, .28]] },

  /* ---------- the Library That Bites ---------- */
  { key: 't_library_sig', creature: 'library:sig', name: 'Snaptome', line: 'A real page-turner. Mind your fingers.', rar: 1, act: 'hook', mods: ['mark'],
    color: '#ff5a6a', verb: 'bookmarked', sfx: [420, 90, .1, 'square'], shot: tome, model: tome },
  { key: 't_library_ink', creature: 'library:ink', name: 'Ink Pot', line: 'Permanent. And very cold.', rar: 0, act: 'pool', mods: ['chill'],
    color: '#7a6aff', verb: 'blotted', sfx: [340, 70, .22, 'sine'], shot: null,
    model: [['#4a3ac8', .32, .27, .32, 0, -.02, .22], ['#4a3ac8', .22, .08, .22, 0, .14, .22], ['#fff4d8', .15, .055, .15, 0, .2, .22], ['#fff4d8', .34, .11, .18, 0, -.03, .22],
      ['#fff4d8', .05, .34, .05, 0, .39, .2], ['#fff4d8', .08, .34, .2, 0, .55, .13], ['#2a2060', .08, .17, .08, 0, .08, .39]] },
  { key: 't_library_stamp', creature: 'library:stamp', name: 'Overdue Stamp', line: 'OVERDUE. OVERDUE. OVERDUE.', rar: 0, act: 'slam', mods: ['mark'],
    color: '#ff4a4a', verb: 'stamped overdue', sfx: [120, 45, .14, 'square'], shot: null,
    model: [['#8a4a24', .2, .2, .13, 0, 0, -.09], ['#d8a84a', .09, .09, .42, 0, 0, .16], ['#d8a84a', .18, .18, .06, 0, 0, .36], ['#8a4a24', .48, .34, .2, 0, 0, .49],
      ['#e0303a', .52, .38, .075, 0, 0, .625], ['#e0303a', .3, .05, .13, 0, .19, .49]] },
  { key: 't_library_catalogue', creature: 'library:catalogue', name: 'Index Card Fan', line: 'Filed under P, for paper cut.', rar: 1, act: 'pellets', mods: ['bleed'],
    color: '#fff2c8', verb: 'filed away', sfx: [1100, 400, .06, 'sawtooth'], shot: card,
    model: [['#9a6a38', .16, .13, .2, 0, 0, 0], ['#d8a84a', .18, .06, .08, 0, -.07, .02], ['#ffffff', .09, .14, .44, 0, 0, .31], ['#fff2a8', .09, .14, .36, .08, .15, .29], ['#ffc8d8', .09, .14, .24, .16, .3, .22],
      ['#ffc8d8', .09, .14, .36, -.08, -.15, .29], ['#fff2a8', .09, .14, .24, -.16, -.3, .22], ['#c8285a', .1, .1, .06, 0, 0, .54], ['#4aff8a', .2, .06, .08, 0, .09, .03, 1]] }
];
