// eventhost: runs one set piece inside a saga floor (setpieces_c is added here, the caller need not pass it).
// A set piece is either a one-off event from events_a-d,
// re-told so it belongs to its floor, or a new one from setpieces_a/b. The crawl engine calls:
//   const H = createEventHost(ctx, [createEventsA, createEventsB, createEventsC, createEventsD, createSetpiecesA, createSetpiecesB]);
//   H.has(floor) -> start(floor, seed) -> update(dt) each frame -> done() -> dispose()
// The host's H.state() goes in the packet and guests H.apply() it: [forced, ...mission numbers].
// ctx is CONTRACT2 6.1 (layers, party with face/swing/dodge, swings, push, pin, place, hold, hideMe).
import { pieceKit } from './setpieces_a.js';
import { createSetpiecesC } from './setpieces_c.js';

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const hex = v => '#' + v.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
// colour shifts for re-skins: keep the shade, change the hue
const shift = (test, to) => c => { if (typeof c !== 'string' || c.length !== 7) return c; const v = rgb(c); if (!test(v)) return c; const l = (v[0] * .3 + v[1] * .55 + v[2] * .15) / 170; return hex(rgb(to).map(x => x * Math.min(1.45, l))); };
const lcg = seed => { let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };

/* ---------- little scenery helpers for the re-skins. b lit, l glowing ---------- */
const bulbs = (b, l, x0, x1, y, z, colors, n = 14) => { for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + (x1 - x0) * u, sag = Math.sin(u * Math.PI) * 1.2; b.box(x, y - sag + .2, z, (x1 - x0) / n, .06, .06, '#3a2a3a'); l.box(x, y - sag, z, .34, .34, .34, colors[i % colors.length], 'plain', .7, .7, 0); } };
const lantern = (b, l, x, y, z, s, c) => { b.box(x, y + s * .75, z, s * .9, s * .2, s * .9, '#4a2a22', 'wood'); l.box(x, y, z, s, s * 1.2, s, c); l.box(x, y, z, s * 1.08, s * .2, s * 1.08, '#fff2c0'); b.box(x, y - s * .75, z, s * .7, s * .2, s * .7, '#4a2a22', 'wood'); b.box(x, y - s * 1.2, z, s * .1, s * .6, s * .1, '#d84a3a', 'cloth'); };
const chairAt = (b, x, y, z, c = '#c8502a') => { b.box(x, y + .5, z, .9, .14, .9, c, 'wood'); b.box(x, y + 1.1, z - .4, .9, 1.1, .14, c, 'wood'); for (const e of [-1, 1]) for (const f of [-1, 1]) b.box(x + e * .35, y + .22, z + f * .35, .14, .5, .14, '#6a2a14', 'wood'); };

/* ---------- the thirty-five floors ----------
   id: set piece. title/how: shown as it starts. speaker/go: the resident's one line.
   who: original speakers to rename. swap: words. hud: [regex, text]. theme/palette/tint: looks.
   mute: how many of the event's own opening lines to drop. demo: the showing-how goblin, from the start.
   props(b, l): extra scenery around the start (metres from it), prop(t, group): animate it. */
const R = (id, title, how, speaker, color, go, more = {}) => ({ id, title, how, speaker, color, go, mute: 0, ...more });
export const SET_PIECES = {
  /* Act I */
  birthday: R('teacup_slide', 'CATCH THAT WISH', 'Lean into the bends. ROLL the tea rivers', 'Sprinkles Mugg', '#ff8ab8', 'There goes the wish candle! Down the cake, quick!', {
    mute: 2, who: { Nib: 'Nib' }, demo: { act: 'roll', label: 'ROLL TOGETHER', off: [-1.8, 1], to: [-1.8, -1.5] },
    swap: { 'TEA TIME!': 'GOT THE WISH!', 'Not a single chip in the china': 'The candle is saved', 'CRASH LANDING!': 'IT GOT AWAY!' },
    props(b, l) { b.box(0, 1.2, -11, .9, 2, .9, '#ff5a9a', 'cloth'); b.box(0, 1.2, -11, .95, .3, .95, '#ffffff'); l.box(0, 2.8, -11, .6, 1.1, .6, '#ffb02a', 'plain', 0, .7, 0); l.box(0, 3, -11, .3, .6, .3, '#fff6c8'); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; l.box(Math.cos(a) * 1.4, 2.8 + Math.sin(a) * 1.4, -11, .18, .18, .18, '#ffd23a'); } },
    prop(t, g) { g.position.y = Math.sin(t * 5) * .5; g.position.x = Math.sin(t * 1.3) * 2.5; }
  }),
  kitchen: R('cheese_chase', 'WAKE THE STOVE', 'RUN from the cheese! BONK barrels back at it', 'Chef Crumb', '#ffb347', 'Loose cheese! Lead it down into my stove!', {
    mute: 1, params: { stove: true }, who: { 'Dairy Farmer Mo': 'Chef Crumb' }, demo: { act: 'bonk', label: 'BONK THE BARRELS', off: [-1.5, -1] },
    hud: [[/^Get to the bottom/, 'Lead it to the stove'], [/pot/g, 'stove'], [/^Splash!/, 'WHOOMPH!']],
    swap: { 'Best fondue of my life. Dinner is served!': 'WHOOMPH! My stove is awake!', 'It stuck at the rim! Whack it till it tips into the stove!': 'It stuck at the rim! BONK it in!', 'SPLOOSH!': 'WHOOMPH!', 'INTO THE FONDUE!': 'INTO THE STOVE!', fondue: 'fire', pot: 'stove' }
  }),
  sleeper: R('snore_vault', 'SOUR DREAMS', 'Pop the bad dreams. ROLL over copper tiles', 'Dozy Dilly', '#c8a8ff', 'Copper squeaks! Roll over it, or step when he snores.', {
    mute: 1, who: { Nib: 'Nib', 'Bursar Grumwold': 'The Giant' }, demo: { act: 'roll', label: 'ROLL THE COPPER', off: [-2, -1], to: [-2, -4] },
    swap: { 'He never knew.': 'SWEET DREAMS!', Idols: 'Bad dreams', idols: 'bad dreams', IDOLS: 'BAD DREAMS', Grumwold: 'the giant' },
    tint: shift(v => v[0] === 255 && v[1] >= 200 && v[1] <= 225 && v[2] < 100, '#b06aff'),
    hud: [[/^Idols/, 'Bad dreams']]
  }),
  choco: R('drain_race', 'THE BIG TAP', 'Beat the chocolate up. Pull the plug on top', 'Foreman Fudge', '#d8904a', 'Climb! Pull the plug at the top!', {
    mute: 1, params: { choco: true }, who: { 'Drip the Plumber': 'Foreman Fudge' }, demo: { act: 'bonk', label: 'BONK THE RED WHEELS', off: [2, -1] },
    hud: [[/^Whack the grate valve/, 'BONK the red wheel'], [/^Board the soap, whack its tap/, 'Hop on the marshmallow, BONK its tap'], [/^Ride the soap up!/, 'Ride the marshmallow up!'], [/^Heave the plug/, 'BONK the big plug']],
    swap: { water: 'chocolate', Water: 'Chocolate', bath: 'chocolate', soap: 'marshmallow', Soap: 'Marshmallow', SOAP: 'MARSHMALLOW', 'PLUG PULLED!': 'TAP OFF!' },
    tint: shift(v => v[2] - v[0] > 50 && v[0] < 110, '#7a4420'),
    theme: { sky: ['#3a1c10', '#e8b878'], abyss: { type: 'water', colors: ['#4a2410', '#6a3818', '#d8a060'] }, air: ['#fff0d8', '#d8a060'] }
  }),
  toybox: R('marble_roll', 'MARBLE RACE HOME', 'Walk to one side of the marble to roll it', 'Buttons', '#8ad8ff', 'Marble race! All the way to the toy chest!', {
    mute: 2, demo: { act: 'walk', label: 'WALK TO STEER', off: [0, 0], to: [1.8, 0] },
    swap: { 'The marble is returned, barely scratched': 'Home in the toy chest' }
  }),
  shrine: R('balloon_basket', 'HOOK THE MOON', 'BONK the burner to rise. Red vent sinks', 'Grandpa Lum', '#ffd9a0', 'Up through the lanterns! Burner up, vent down.', {
    mute: 2, demo: { act: 'bonk', label: 'BONK TO RISE', off: [1.6, -1] },
    swap: { 'CHAMPIONS!': 'THE MOON IS COMING HOME', 'First balloon home, by a nose': 'Gently now. Tow her in', 'hoops!': 'lantern rings!', HOOP: 'RING', Hoops: 'Lantern rings', Balloon: 'Sky lantern' },
    theme: { sky: ['#06081e', '#2a2a68'], sun: '#c8d0ff', light: [.66, .66, .92], abyss: { type: 'stars', colors: ['#06081e', '#1a1a48', '#c8c8ff'] }, air: ['#fff2a8'] },
    props(b, l) { l.box(-9, 1, -24, 5, 5, 1, '#fff6d8'); l.box(-9, 1, -24.1, 6.4, 3, 1, '#fff2c8'); l.box(-9, 1, -24.2, 3, 6.4, 1, '#fff2c8'); for (let i = 0; i < 7; i++) lantern(b, l, -16 + i * 5.4, 3 + (i % 3) * 2.4, -20 - (i % 2) * 6, 1, ['#ff8a4a', '#ff5a6a', '#ffb347'][i % 3]); },
    prop(t, g, S) { const k = S && S[0] === 2 ? 1 : 0; g.children[0] && (g.position.y = Math.sin(t * .6) * .4); g.position.z = Math.min(16, (g.position.z || 0) + k * .15); }
  }),
  rave: R('frog_choir', 'BRING BACK THE BASS', 'Stand on a pad. BONK as the ring closes', 'MC Toadstool', '#ff7ae8', 'On a pad! Hit it when the ring closes!', {
    mute: 1, who: { 'Maestro Gulp': 'MC Toadstool' }, demo: { act: 'bonk', label: 'HIT ON THE BEAT', off: [1.6, -.5] },
    swap: { Ribbit: 'Unh', 'voices': 'layers', choir: 'band', Sing: 'Hit', darling: 'fam', lilies: 'pads', 'Exquisite. I wept. The pond is mostly my tears now.': 'THAT is the DROP! The bass is BACK!' },
    theme: { sky: ['#14042e', '#5a1a8a'], sun: '#c8a8ff', light: [.72, .6, .92], air: ['#ff7ae8', '#5affd8'] },
    props(b, l) { for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = s * (13 + (i % 3) * 2), z = -16 + i * 2.4, h = 2 + (i % 4); b.box(x, h / 2 - 2, z, .7, h + 2, .7, '#e8d8f0', 'bone'); b.box(x, h, z, 3, 1, 3, '#8a3ac8', 'cloth'); l.box(x, h + .6, z, 1.6, .3, 1.6, ['#ff5ae8', '#5affd8', '#ffe23a'][i % 3]); l.box(x, h - .55, z, 2.4, .12, 2.4, '#c8a8ff'); } },
    prop(t, g) { g.position.y = Math.abs(Math.sin(t * 4)) * .35; }
  }),
  hive: R('royal_cradle', 'THE RUNAWAY CRADLE', 'Stay with the cradle. BONK the paws', 'Buzz Bellamy', '#ffd23d', 'The cradle\'s rolling! Bonk any paw that grabs!'),
  carnival: R('ogre_volley', 'BEAT THE STRONGMAN', 'BONK the ball back where it will land', 'Barker Bixby', '#ff6a8a', 'Bonk the ball over! First to five!', {
    mute: 1, who: { Mudge: 'Mudge' }, demo: { act: 'bonk', label: 'BONK IT BACK', off: [-2.5, -1] },
    swap: { 'Mudge Cup': 'Strongman Prize', 'Fine. Keep the ball. Mudge has a bigger one at home.': 'Fine. Take the switch. Mudge wants supper.' },
    theme: { sky: ['#0c0a2a', '#5a2a6a'], sun: '#ffd8a0', light: [.82, .7, .86], air: ['#ffd23d', '#ff5ab0'] },
    props(b, l) {                                                // bunting over the net, a stopped carousel and the switch post
      bulbs(b, l, -13, 13, 5.6, -13, ['#ff5a6a', '#ffd23d', '#5ad8ff', '#8aff7a'], 26); bulbs(b, l, -13, 13, 7.4, -20, ['#ff5ab0', '#ffffff'], 22);
      for (const s of [-1, 1]) { const x = s * 13.5; b.box(x, 1.6, -18, 5.4, .5, 5.4, '#8a5a3a', 'wood'); for (let i = 0; i < 8; i++) { const an = i / 8 * 6.283; b.box(x + Math.cos(an) * 2.3, 3.2, -18 + Math.sin(an) * 2.3, .18, 2.8, .18, '#e8c060', 'metal'); l.box(x + Math.cos(an) * 2.7, 4.75, -18 + Math.sin(an) * 2.7, .3, .3, .3, i % 2 ? '#ffd23d' : '#ff5ab0'); if (i % 2) b.box(x + Math.cos(an) * 2.3, 2.6, -18 + Math.sin(an) * 2.3, 1, .8, .6, ['#f4f0e8', '#d8a060', '#ff8ab8', '#8ab8ff'][i >> 1], 'fur'); } b.box(x, 4.8, -18, 6, .6, 6, '#d8483a', 'roof'); b.box(x, 5.5, -18, 3.6, .8, 3.6, '#fff2d8', 'roof'); b.box(x, 6.3, -18, 1.4, .8, 1.4, '#d8483a', 'roof'); }
    }
  }),
  /* Act III */
  leviathan: R('pelican_gulp', 'MAKE HER SNEEZE', 'Ride her breaths up. BONK the dangly bit', 'Captain Gulp', '#ff9a8a', 'Ride her breaths up and tickle the dangly bit!', {
    mute: 1, who: { 'Skipper Barnacle': 'Captain Gulp' }, demo: { act: 'roll', label: 'HOP THE RAFTS', off: [-1.5, 0], to: [-1.5, -3] },
    hud: [[/^Tickles (\d+\/\d+)/, 'Climb up, BONK the dangly bit $1']],
    swap: { Gulped: 'Swallowed', 'the uvula': 'the dangly bit', pelican: 'leviathan' },
    props(b, l) { b.box(-6, .6, -4, 3, .3, 3, '#c8c8d8', 'metal'); b.box(-6, .9, -4, .7, .5, .7, '#54586a', 'metal'); l.box(-6, 1.25, -4, .3, .2, .3, '#ffd66a'); },
    prop(t, g) { g.position.y = Math.sin(t * 1.7) * .4 - .3; }
  }),
  cathedral: R('bell_swing', 'RING THE DEEP', 'ROLL at the top of each swing', 'Sister Bubbles', '#8ae8e0', 'Roll at the top of each swing. Bigger!'),
  clock: R('minute_chase', 'THE LOOSE MINUTE', 'Chase it up the gears and BONK it', 'Tocky Sprocket', '#ffd66a', 'There goes the loose minute! Catch it!'),
  chess: R('living_board', 'CHECKMATE THE MAD KING', 'When the count ends, be BESIDE his piece. Never on red!', 'Sir Pawnsworth', '#ffd66a', 'Get beside one of his men and it topples!', {
    mute: 1, who: { 'The Marchioness': 'The Mad King' }, demo: { act: 'walk', label: 'PICK A SAFE SQUARE', off: [0, 0], to: [2.4, -2.4] },
    hud: [[/^(\d+s) · her pieces left: (\d+)/, '$1 · get beside a piece - $2 left']],
    swap: { MARCHIONESS: 'MAD KING', Marchioness: 'Mad King', Porcelain: 'Marble', 'her pieces left': 'his pieces left', 'My board, my rules. Little green pieces do as they are told.': 'My board! I CHEAT on my own board!', 'Cheating! Teamwork is cheating! ...Play again on Sunday?': 'Teamwork is cheating! ...Is there room at supper?' }
  }),
  library: R('giant_hide_seek', 'QUIET, PLEASE', 'When his eyes open: STOP beside the wooden goblins', 'Professor Inkwell', '#e8b878', 'When he looks, hide among the wooden goblins!', {
    mute: 1, who: { 'Giant Ambrose': 'Head Librarian' }, demo: { act: 'walk', label: 'HIDE WITH THEM', off: [0, 0], to: [2, -2] },
    swap: { 'FREEZE by a token!': 'STOP by the wooden goblins!', tokens: 'wooden goblins', 'a cheese': 'a cookbook', 'cheese door': 'cookery shelf', 'Back to the box with you.': 'SHHH! Back to the shelf.', Giant: 'Librarian' },
    hud: [[/^FREEZE by the tokens!/, 'STOP by the wooden goblins!']]
  }),
  lighthouse: R('tower_fall', 'UP THE TIPPING LIGHT', 'Climb! ROLL the gaps', 'Keeper Barnacle', '#ffd66a', 'She\'s tipping! Up the stairs! UP!'),
  moon: R('reverse_chase', 'CRUMB THIEVES', 'You are huge. Run at them: shoo them into the basket', 'Comet Carla', '#c8d8ff', 'You\'re giants up here! Shoo them in the basket!', {
    mute: 1, params: { moon: true }, who: { 'Mayor Pip': 'Comet Carla' }, demo: { act: 'walk', label: 'RUN AT THEM', off: [0, 0], to: [0, -3] },
    swap: { 'THE POT IS SAVED!': 'THE MOON CHEESE IS SAVED!', 'THEIR COUSINS!': 'BIGGER ONES!', 'Their cousins! Out of the mouse holes! Once more, big ones!': 'More out of the craters! Once more, big ones!', 'One slipped through a mouse hole and out the other side!': 'One slipped down a crater and popped up again!', 'We corked their mouse holes.': 'We corked their craters.', Cousins: 'Big thieves', 'stew pot': 'moon cheese', 'mouse hole': 'crater', pot: 'cheese' }
  }),
  blades: R('domino_dash', 'THE FALLING SWORDS', 'Run the blades. ROLL the notches', 'Squire Nettle', '#ffd66a', 'The great swords are falling! Run along them!'),
  titanwalk: R('snail_taxi', 'IT WAS A SNAIL', 'BONK the lettuce rod: the snail follows it', 'Yodel Yanni', '#a8e85a', 'It\'s a SNAIL! Swing the lettuce!', {
    mute: 2, demo: { act: 'bonk', label: 'BONK THE ROD TO TURN', off: [-1.3, -2.4] },
    hud: [[/^Rod: (.*) - (\d+)%/, 'BONK the rod to steer: lettuce $1 - $2%']],
    swap: { TAXI: 'MOUNTAIN', 'CABBAGE CENTRAL!': 'IT TURNED!', 'The driver accepts her tip': 'Heading your way', salt: 'the edge', SALT: 'THE BITE' },
    theme: { sky: ['#4a8ad8', '#d8f0e0'], abyss: { type: 'cloud', colors: ['#b8c8d8', '#e0ecf0', '#ffffff'] } },
    props(b, l) { for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, x = s * (30 + (i % 3) * 5), z = -46 + i * 7, h = 10 + (i % 4) * 4; for (let k = 0; k < 4; k++) b.box(x, -10 + k * h / 4, z, 12 - k * 3, h / 4, 12 - k * 3, k === 3 ? '#f4f8ff' : '#6a8a6a', k === 3 ? 'snow' : 'stone'); } }
  }),
  charge: R('troll_curling', 'WAR ON ICE', 'Bonk your stone on the beat. Then sweep', 'Sergeant Shiver', '#8ad8ff', 'Stones to the rings! Bonk, then sweep!', {
    mute: 1, who: { Grunkle: 'Grunkle' }, demo: { act: 'bonk', label: 'BONK YOUR STONE', off: [1.5, -1] },
    swap: { 'Glacier Rink': 'War Rink', 'on home ice': 'for the General', 'Take the stone. No. Leave the stone.': 'War over. Grunkle wants a bench at supper.' },
    props(b, l) { for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const x = s * 9.5, z = -20 + i * 2.6, c = s < 0 ? '#d8483a' : '#3a6ad8'; b.box(x, -.9, z - 6, .7, 1, .5, c, 'cloth'); b.box(x, -.1, z - 6, .6, .6, .6, '#8ac878'); b.box(x + s * .5, .2, z - 6, .12, 2.2, .12, '#c8c8d8', 'metal'); b.box(x, -.5, z - 6, 1.3, 2.4, 1.3, '#a8d8f8', 'snow', 0, i, 0, ); } }
  }),
  hoard: R('mine_run', 'THE MINE RUN', 'BONK the levers. ROLL under beams', 'Nervous Nigel', '#ffd66a', 'Go go go! Fling coins back and she stops!'),
  hourglass: R('worm_tug', 'CORK THE GLASS', 'Heave on GOLD. Never on purple', 'Madame Sundial', '#ffb347', 'Grab the rope! Pull on gold, not purple!', {
    mute: 1, demo: { act: 'bonk', label: 'HEAVE ON GOLD', off: [1.5, -1] },
    swap: { 'Keep your rope. I was only holding it for a friend.': 'I was only THIRSTY. Is there soup?', 'on the other end of your rope': 'drinking the sand' },
    theme: { sky: ['#4a1a4a', '#ffb060'], sun: '#ffc070', light: [1, .8, .62], air: ['#ffd8a0'] },
    tint: shift(v => v[1] > v[0] + 20 && v[1] > v[2] + 20, '#d8a860')
  }),
  eyes: R('house_chase', 'THE THING THAT WATCHES', 'BONK its ankles. Board by the door', 'Old Owlbert', '#ffd23a', 'It\'s a HOUSE! Smack its ankles till it sits!', {
    mute: 1, who: { 'Granny Brindle': 'Old Owlbert' }, demo: { act: 'bonk', label: 'BONK ITS ANKLES', off: [1.5, -1.5] },
    swap: { 'Catch That Cottage': 'The Thing That Watches', cottage: 'house' },
    theme: { sky: ['#050a18', '#1a2a4a'], sun: '#a8c0ff', light: [.56, .62, .84], air: ['#ffe23a'] },
    props(b, l) { for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, x = s * (20 + (i * 7) % 13), z = -40 + (i * 11) % 70, y = 2 + (i * 5) % 8; for (const e of [-.45, .45]) { l.box(x + e, y, z, .5, .34, .2, '#ffe23a'); l.box(x + e, y, z + .12, .14, .34, .02, '#201008'); } } },
    prop(t, g) { g.visible = Math.sin(t * .9) > -.9; }
  }),
  boneyard: R('god_fists', 'THE OLD GOD WAKES', 'BONK left or right to punch. ROLL to chomp!', 'Digger Mags', '#ffd9a0', 'Climb on his head! Punch those carts!'),
  jelly: R('jelly_bounce', 'LIGHT THE MOTHER BELL', 'Stand in the middle. ROLL in the air', 'Diver Blub', '#3ae8ff', 'Bounce! Every new jelly sends her a spark!'),
  railway: R('roof_run', 'THE RUNAWAY TRAIN', 'Run to the engine. ROLL under arches', 'Porter Hollis', '#6ae8c8', 'Along the roofs! Duck! Then hit the brake!'),
  /* Act IV */
  kites: R('kite_surf', 'CALL THE WIND', 'FLY to the black knot and BONK it!', 'Brother Noodle', '#8ad8ff', 'Black knots are holding the wind! Fly in!'),
  anvil: R('great_ladle', 'THE GIANT LADLE', 'BONK it while it GLOWS. Dodge the hammers', 'Smitty Soot', '#ffb347', 'Hit it when it glows, between the hammers!'),
  origami: R('folding_valley', 'THE FOLDING VALLEY', 'BONK the creases. ROLL the folds', 'Auntie Crease', '#e8584a', 'Run! Hit the creases to open the way!'),
  mirror: R('reflection_race', 'RACE YOURSELF', 'It copies you! Run over the PINK RINGS', 'Glimmer', '#ff9ae8', 'Race yourself! It copies you. Use that!'),
  wedding: R('trench_coat', 'THE GROOM\'S UNCLE', 'Stand where you want to walk. Grab cake', 'Best Man Boney', '#f4f0e8', 'Walk in like a gentleman. Bow when they bow!', {
    mute: 1, who: { Nib: 'Nib' }, demo: { act: 'walk', label: 'STAND TO STEER', off: [0, 0], to: [0, -1.6] },
    swap: { Snacks: 'Cake towers', snacks: 'cake', gentleman: 'uncle', 'THAT IS NOT ONE MAN!': 'THAT IS NOT THE UNCLE!', 'What a uncle!': 'What an uncle!', 'What a gentleman!': 'What an uncle!', 'One Very Tall Gentleman': 'The Groom\'s Uncle', 'FULL POCKETS! OUT THE BIG DOORS!': 'CAKE EATEN! OUT THE BIG DOORS!' },
    hud: [[/^Snacks/, 'Cake towers']]
  }),
  pinball: R('goblin_pinball', 'LIGHT THE SIGN', 'Bonk the flippers. Hit each gem twice', 'Flip Malone', '#4af0ff', 'Flippers! Hit every gem twice!', {
    mute: 1, who: { 'Barker Bolt': 'Flip Malone' }, demo: { act: 'bonk', label: 'BONK TO FLIP', off: [-1.5, -1] },
    build(add) {                                                 // a backboard spelling SUPPER, one letter for every two lights
      const F = { S: ['111', '100', '111', '001', '111'], U: ['101', '101', '101', '101', '111'], P: ['111', '101', '111', '100', '100'], E: ['111', '100', '111', '100', '111'], R: ['110', '101', '110', '101', '101'] };
      add((b) => b.box(0, 3.4, -21.3, 17.4, 3.6, .3, '#2a1a4a', 'metal'));
      return [...'SUPPER'].map((ch, i) => {
        const draw = (l, c) => F[ch].forEach((row, y) => [...row].forEach((v, x) => v === '1' && l.box(-7 + i * 2.8 + (x - 1) * .6, 4.6 - y * .6, -21, .52, .52, .2, c)));
        add((b) => draw(b, '#4a3a6a'));
        return add((b, l) => draw(l, ['#ff5ab0', '#ffd23d', '#4af0ff'][i % 3]), .06);
      });
    },
    prop(t, g, st, mission, letters) { const n = +(/(\d+)\/12/.exec(mission.hud())?.[1] ?? (st[0] === 2 ? 12 : 0)); letters.forEach((q, i) => q.visible = n >= (i + 1) * 2); },
    swap: { 'win absolutely nothing priceless': 'light up the word SUPPER', 'JACKPOT! Nobody has ever... I shall need a bigger hat.': 'SUPPER HERE! You can see it from the moon!', Lights: 'Sign', gems: 'letters', 'JACKPOT! ALL SIX GEMS!': 'SUPPER HERE!' }
  }),
  mammoth: R('trunk_sling', 'THE TRUNK SLING', 'The ring shows where you land. BONK to fly!', 'Frosty Bertha', '#8ad8ff', 'The table froze fast! Muffin will fling you!'),
  stairs: R('that_night', 'THE TURNING STAIR', 'Climb. Reach a landing before the bell', 'Yesterday Yorick', '#c8b8ff', 'The stairs turn at the bell. Stay on the landings.'),
  seed: R('root_skip', 'SKIPPING ROOTS', 'ROLL when the root reaches you', 'Little Sprout', '#b8e870', 'Skipping roots! Roll when they come round!'),
  volcano: R('chair_chase', 'CHAIRS ON THE RUN', 'BONK the bellows to catch up. Then their chairs!', 'Ash Gertie', '#ffb347', 'Waiters on the run! Knock the chairs free!')
};
const FAIL_AT = { a: 1, b: 2, c: 2, d: 2 };

export function createEventHost(ctx, factories) {
  const makers = Object.values(factories ?? {}).filter(f => typeof f === 'function');
  if (!makers.includes(createSetpiecesC)) makers.push(createSetpiecesC);
  const found = new Map();                                       // set piece id -> its factory
  for (const f of makers) { let defs = {}; try { defs = f(ctx); } catch (e) { console.warn('set pieces', e); } for (const id of Object.keys(defs)) found.set(id, f); }
  const K = pieceKit(ctx), { THREE, kit } = ctx;
  let cur = null;

  // the context an event sees: its words and colours pass through the floor's re-skin
  function wrapped(row, C) {
    const own = row.speaker;
    const words = s => {
      if (typeof s !== 'string' || !row.swap) return s;
      if (row.swap[s]) return row.swap[s];
      for (const [a, b] of Object.entries(row.swap)) s = s.split(a).join(b);
      return s;
    };
    const tint = row.tint ?? (c => c);
    const isPiece = !row.swap && !row.demo;                      // new set pieces speak for themselves
    const builder = d => { const b = kit.builder(d), box = b.box; b.box = function (x, y, z, w, h, dd, c, ...rest) { box.call(this, x, y, z, w, h, dd, tint(c), ...rest); return this; }; return b; };
    const w = Object.create(ctx);
    Object.assign(w, {
      kit: row.tint ? { ...kit, builder } : kit,
      say: (who, text, color) => { if (C.mute > 0 && !isPiece) { C.mute--; return; } ctx.say(row.who?.[who] ?? who, words(text), color); },
      banner: (title, sub, color) => { if (!C.opened) { C.opened = true; ctx.banner(row.title, row.how, row.color); } else ctx.banner(words(title), words(sub), color); },
      callout: t => ctx.callout(words(t)), toast: t => ctx.toast(words(t)),
      floatText: (x, y, z, t, c) => ctx.floatText(x, y, z, words(t), c)
    });
    return { w, words, tint, own };
  }

  function reskin(map, row, tint) {
    const out = { ...map };
    if (row.theme) out.theme = { ...map.theme, ...row.theme };
    if (row.tint) {
      const paint = o => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'pattern' ? v : tint(v)]));
      out.palette = paint(map.palette);
      if (map.skins) out.skins = Object.fromEntries(Object.entries(map.skins).map(([k, v]) => [k, paint(v)]));
      const art = map.art;
      if (art) out.art = a => {
        const t = Object.create(a);
        for (const name of ['box', 'glow', 'far']) t[name] = (x, y, z, w, h, d, c, ...rest) => { a[name](x, y, z, w, h, d, tint(c), ...rest); return t; };
        t.group = (x, y, z, fn) => a.group(x, y, z, (b, l) => { const wrap = q => q && { box: (bx, by, bz, bw, bh, bd, c, ...r) => { q.box(bx, by, bz, bw, bh, bd, tint(c), ...r); return q; } }; fn(wrap(b), wrap(l)); });
        art(t);
      };
    }
    return out;
  }

  const H = {
    has: floorId => !!SET_PIECES[floorId] && found.has(SET_PIECES[floorId].id),
    get active() { return !!cur; },
    get id() { return cur?.floor ?? null; },
    get row() { return cur?.row ?? null; },
    get mission() { return cur?.mission ?? null; },          // testers
    start(floorId, seed = 1) {
      H.dispose();
      if (!H.has(floorId)) return false;
      const row = SET_PIECES[floorId], C = { floor: floorId, row, mute: row.mute, opened: false, t: 0, forced: 0, said: false, demoSaid: false };
      const { w, words, tint } = wrapped(row, C);
      const def = found.get(row.id)(w)[row.id], params = row.params ?? {};
      const map = reskin(def.stage(params, lcg(seed)), row, tint);
      ctx.layers.load(map, lcg(seed + 1));
      const s = map.start ?? [0, 0, 0], me = ctx.me;
      if (me) {
        const k = [...String(ctx.party()[0]?.peer ?? '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
        ctx.place(s[0] + (k - 1.5) * .8, s[1], s[2], Math.PI);
      }
      C.mission = def.make(params, map, lcg(seed));
      C.mission.setup();
      C.words = words; C.map = map;
      C.extra = new THREE.Group();
      C.extra.position.set(s[0], s[1], s[2]);
      if (row.props) {
        const g = new THREE.Group(), b = kit.builder(1.2), l = kit.builder(1.2);
        row.props(b, l);
        b.mesh(g, kit.MATS.world); l.mesh(g, kit.MATS.worldGlow);
        C.props = g; C.extra.add(g);
      }
      if (row.build) {
        const add = (fn, forward = 0) => { const g = new THREE.Group(), b = kit.builder(1.2), l = kit.builder(1.2); fn(b, l); b.mesh(g, kit.MATS.body); l.mesh(g, kit.MATS.glow); g.position.z = forward; C.extra.add(g); return g; };
        C.parts = row.build(add);
      }
      if (row.demo) {
        const [ox, oz] = row.demo.off, [tx, tz] = row.demo.to ?? row.demo.off;
        C.demo = K.demo(C.extra, { from: [ox, 0, oz], to: [tx, 0, tz], act: row.demo.act, label: '' });
        C.label = [s[0] + ox, s[1] + 2.7, s[2] + oz];
      }
      ctx.stage.add(C.extra);
      cur = C;
      return true;
    },
    update(dt) {
      if (!cur) return;
      const C = cur;
      C.t += dt;
      C.mission.update(dt);
      const st = C.mission.state();
      if (!C.said && C.t > .2) { C.said = true; ctx.say(C.row.speaker, C.row.go, C.row.color); }
      if (C.demo) {
        const on = st[0] === 0 || C.t < 5.5;
        C.demo(C.t, on);
        if (on && !C.demoSaid && C.t > .5) { C.demoSaid = true; ctx.floatText(...C.label, C.row.demo.label, '#8affd0'); }
      }
      C.row.prop?.(C.t, C.props, st, C.mission, C.parts);
      const told = st[0] === 0 ? '' : String(C.mission.hud());                    // when the goal line last moved on
      if (told !== C.told) { C.told = told; C.movedAt = C.t; }
    },
    state: () => cur ? [cur.forced, ...cur.mission.state()] : [],
    apply(a) { if (!cur || !Array.isArray(a) || !a.length) return; cur.forced = a[0] ? 1 : 0; cur.mission.apply(a.slice(1)); },
    done: () => !!cur && (!!cur.forced || cur.mission.done()),
    hud() {
      if (!cur) return '';
      const st = cur.mission.state();
      if (st[0] === 0) return cur.row.how;
      let t = String(cur.mission.hud());
      for (const [re, to] of cur.row.hud ?? []) t = t.replace(re, to);
      return cur.words(t);
    },
    target: () => cur?.mission.target() ?? null,
    camera: () => cur?.mission.camera?.() ?? null,
    // failed tries so far: "Gran helps" is offered after three, or when nothing has moved for a while, so the story never blocks
    get fails() {
      if (!cur) return 0;
      const st = cur.mission.state(), id = cur.row.id, fam = makers.indexOf(found.get(id)), name = found.get(id).name;
      const at = /createEventsA|createSetpieces/.test(name) ? FAIL_AT.a : FAIL_AT.b;
      return fam < 0 ? 0 : st[at] | 0;
    },
    get stuck() { return !!cur && (H.fails >= 3 || cur.t > 210 || cur.t > 90 && cur.t - (cur.movedAt ?? 0) > 70); },
    finishNow() { if (cur && ctx.isHost()) cur.forced = 1; },
    dispose() {
      if (!cur) return;
      try { cur.mission.dispose(); } catch (e) { console.warn('set piece dispose', e); }
      ctx.stage.remove(cur.extra); cur.extra.traverse(o => o.geometry?.dispose());
      ctx.layers.clear();
      ctx.pin?.(null); ctx.hideMe?.(false);
      cur = null;
    }
  };
  return H;
}
