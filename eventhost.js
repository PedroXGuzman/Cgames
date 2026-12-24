// eventhost: runs one set piece inside a saga floor (setpieces_c is added here, the caller need not pass it).
// A set piece is either a one-off event from events_a-d,
// re-told so it belongs to its floor, or a new one from setpieces_a/b. The crawl engine calls:
//   const H = createEventHost(ctx, [createEventsA, createEventsB, createEventsC, createEventsD, createSetpiecesA, createSetpiecesB]);
//   H.has(floor) -> start(floor, seed) -> update(dt) each frame -> done() -> dispose()
// The host's H.state() goes in the packet and guests H.apply() it: [forced, ...mission numbers].
// ctx is CONTRACT2 6.1 (layers, party with face/swing/dodge, swings, push, pin, place, hold, hideMe).
// Every one-off event also fights back (see FIGHT): helpers come after the team in three stages. Knock-outs fill
// a "knocks" meter and a full meter costs ground (the mission's setback). H.state() is then
// [forced, knocks, setbacks, foe count, ...foe rows, ...mission numbers].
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

/* ---------- what fights back ----------
   The host moves the helpers; every device draws the same ones and judges only its own goblin. A swing sees one
   off, a roll goes through any blow. Every blow is shown first: a ring (or a lane) fills, then it lands. */
const KINDS = ['peck', 'ram', 'eye', 'grab', 'rock', 'stomp'];
//        speed  start: how near before it winds up  wind: the warning  r: blow size  dmg  knock  rest  hits to see off
const FOE = {
  peck: { speed: 3.4, start: 1.7, wind: .65, r: 1.3, dmg: 11, knock: 10, rest: 1.4, hp: 1 },
  ram: { speed: 2.6, start: 7, wind: .9, r: 1.35, dmg: 15, knock: 19, rest: 2, hp: 1, charge: 13, len: 10 },
  eye: { speed: 2.4, start: 6.5, wind: 1.05, r: 1.45, dmg: 14, knock: 6, rest: 2.3, hp: 1 },
  grab: { speed: 3, start: 1.5, wind: .5, r: 1.15, dmg: 7, knock: 0, rest: 1.2, hp: 2 },
  rock: { speed: 0, start: 99, wind: 1.15, r: 1.55, dmg: 16, knock: 10, rest: 0, hp: 9 },
  stomp: { speed: 0, start: 99, wind: 1, r: 4.2, dmg: 18, knock: 17, rest: 0, hp: 9 }
};
const bitCount = m => { let n = 0; for (m = Math.max(0, m | 0); m; m >>>= 1) n += m & 1; return n; };
const hashPeer = p => { let h = 7; for (const c of String(p)) h = (h * 31 + c.charCodeAt(0)) % 99991; return h + 1; };
const lastOf = S => S[S.length - 1] > 0;
const liveA = S => S[0] === 1 && !lastOf(S);                 // events_a: the last number is the finale clock
const liveC = (S, ctx) => S[0] === 1 && !S[3] && ctx.time() >= S[1];
const liveD = S => S[0] === 1;                                // events_d and events_b
// prog: how far along (0..1) sets the stage. waves: who turns up in each third. skin: [shape, body, trim, shout]
const F = (live, prog, o) => ({ live, prog, every: [6.5, 5, 3.8], cap: [1, 2, 3], warm: 7, cry: [], ...o });
const FIGHT = {
  birthday: F(liveA, S => S[2] / 560, { every: [7, 5.5, 4.5], cap: [1, 2, 2], waves: [['peck'], ['peck', 'ram'], ['peck', 'ram', 'eye']],
    skin: { peck: ['beast', '#f4f0ff', '#ff8ab8', 'NIP!'], ram: ['beast', '#e8b84a', '#c8383a', 'BOWLED!'], eye: ['eye', '#ffffff', '#ff5a9a', 'ZAP!'] },
    cry: [null, 'Sugar mice aboard! Bonk them before they shove you off!', 'The wish is fighting back! Eyes in the icing!'] }),
  kitchen: F(liveC, S => S[4] / 195, { every: [6, 4.5, 3.6], cap: [1, 2, 3], waves: [['peck'], ['peck', 'ram'], ['ram', 'peck', 'grab']],
    skin: { peck: ['beast', '#b8b0b8', '#ff9ab0', 'SQUEAK!'], ram: ['beast', '#ffd23d', '#c8342a', 'BOWLED!'], grab: ['hand', '#ffd85a', '#c88a1a', 'STUCK!'] },
    cry: [null, 'Cheese mice! And little cheeses bowling at your ankles!', 'Melted cheese is grabbing feet! Bonk yourself free!'] }),
  sleeper: F(liveD, S => bitCount(S[4]) / Math.max(1, S[6]), { every: [8, 6.5, 5], cap: [1, 2, 2], warm: 9, waves: [['eye'], ['eye', 'grab'], ['eye', 'grab', 'eye']],
    skin: { eye: ['eye', '#d8c8ff', '#7a3aff', 'BAD DREAM!'], grab: ['hand', '#6a4aa8', '#c8a8ff', 'GOT YOU!'] },
    cry: [null, 'His bad dreams are getting out! Pop them!', 'Nightmare hands! Do not let them hold you!'] }),
  choco: F(liveC, (S, ctx) => Math.max(...ctx.party().map(p => p.y)) / 22, { every: [7, 5.5, 4.5], cap: [1, 2, 2], warm: 9, waves: [['peck'], ['peck', 'ram'], ['ram', 'grab', 'peck']],
    skin: { peck: ['beast', '#fff6f4', '#ff8ab8', 'BOINK!'], ram: ['beast', '#c87a3a', '#fff0d8', 'BOWLED!'], grab: ['hand', '#7a4420', '#c8905a', 'STUCK!'] },
    cry: [null, 'Marshmallow bouncers! They will knock you right back in!', 'Fudge hands! Bonk loose and keep climbing!'] }),
  toybox: F(liveA, S => S[6] / 10, { every: [9, 7, 5.5], cap: [1, 1, 2], warm: 10, waves: [['peck'], ['peck', 'eye'], ['peck', 'eye']],
    skin: { peck: ['beast', '#c8ccd8', '#ff5a4a', 'CLANK!'], eye: ['eye', '#ffffff', '#3a8ae0', 'ZAP!'] },
    cry: [null, 'Wind-up mice on the marble! Mind your steering!', 'The toys do not want to go to bed!'] }),
  shrine: F(liveA, S => S[6] / 9, { every: [7, 5.5, 4.2], cap: [1, 2, 3], waves: [['peck'], ['peck', 'eye'], ['peck', 'eye', 'ram']],
    skin: { peck: ['bird', '#2a2038', '#ffb02a', 'PECK!'], eye: ['eye', '#fff2c0', '#c83a4a', 'ZAP!'], ram: ['bird', '#54486a', '#ff8a2a', 'SWOOPED!'] },
    cry: [null, 'Moon crows! And something is watching from the dark!', 'The whole flock! Keep that burner going!'] }),
  rave: F(liveD, S => S[4] / 3, { every: [9, 7.5, 6], cap: [1, 1, 2], warm: 12, waves: [['eye'], ['eye', 'peck'], ['eye', 'peck', 'rock']],
    skin: { peck: ['bird', '#8ac8e8', '#ffd23d', 'PECK!'], eye: ['eye', '#c8ff8a', '#2a7a3a', 'BUZZ!'], rock: ['rock', '#5a4230', '#8aff7a', 'SPLAT!'] },
    cry: [null, 'Hecklers! Herons and bugs, mid-song!', 'They are throwing mud now! Sing and dodge!'] }),
  carnival: F(liveD, S => Math.max(S[4], S[5]) / 5, { every: [8, 6, 4.8], cap: [1, 2, 2], waves: [['peck'], ['peck', 'rock'], ['ram', 'rock', 'peck']],
    skin: { peck: ['beast', '#6a8a3a', '#d8483a', 'BOP!'], ram: ['beast', '#8fae5a', '#ffd23d', 'CHARGED!'], rock: ['rock', '#8a7a6a', '#ff5a4a', 'BONK!'] },
    cry: [null, 'Mudge is throwing things! Mudge is allowed!', 'Mudge sets his pets on you! Eyes on the ball!'] }),
  leviathan: F(liveC, S => S[4] / Math.max(1, S[5]), { every: [6.5, 5, 4], cap: [1, 2, 3], warm: 8, waves: [['peck'], ['peck', 'grab'], ['peck', 'grab', 'ram']],
    stomp: { at: () => [-1, -24], every: [7.5, 6, 4.5], near: 6 },
    skin: { peck: ['bird', '#ffa03a', '#e8702a', 'CHOMP!'], grab: ['hand', '#e06a80', '#ffb0b8', 'SLURPED!'], ram: ['beast', '#5ab0d8', '#f4f0e0', 'RAMMED!'], stomp: ['rock', '#e06a80', '#ffb0b8', 'HICCUP!'] },
    cry: [null, 'Her insides are grabbing! Bonk loose!', 'Everything she ever swallowed wants you gone!'] }),
  moon: F(liveC, S => S[22] ? .7 : bitCount(S[4]) / Math.max(1, S[5] || 3) * .66, { every: [6.5, 5, 4], cap: [1, 2, 3], waves: [['peck'], ['peck', 'rock'], ['peck', 'grab', 'rock']],
    skin: { peck: ['beast', '#8ac85a', '#c83a4a', 'BITE!'], grab: ['hand', '#8ac85a', '#3a6ac8', 'TRIPPED!'], rock: ['rock', '#ffd23d', '#c89a20', 'BONK!'] },
    cry: [null, 'The little ones are throwing cheese!', 'The whole town of them! Do not let them trip you!'] }),
  titanwalk: F(liveA, S => S[2] / 262, { every: [6.5, 5, 4], cap: [1, 2, 3], waves: [['peck'], ['peck', 'grab'], ['peck', 'grab', 'eye']],
    skin: { peck: ['beast', '#c8383a', '#201018', 'PINCH!'], grab: ['hand', '#4a9a3c', '#b8e048', 'TANGLED!'], eye: ['eye', '#f4f8ff', '#5aa044', 'ZAP!'] },
    cry: [null, 'Vines are climbing aboard! Bonk loose!', 'The garden is angry! Everything at once!'] }),
  charge: F(liveD, S => (S[4] + S[6]) / 4, { every: [8, 6, 4.8], cap: [1, 2, 2], warm: 9, waves: [['peck'], ['peck', 'rock'], ['rock', 'ram', 'peck']],
    skin: { peck: ['beast', '#f2fbff', '#d8404a', 'CHILLY!'], ram: ['beast', '#8ad8ff', '#2a62b4', 'BOWLED!'], rock: ['rock', '#eaf8ff', '#4ac8ff', 'SNOWBALL!'] },
    cry: [null, 'Grunkle throws snowballs! Sergeant says that is cheating!', 'Snow goats on the ice! Sweep and dodge!'] }),
  hourglass: F(liveD, S => (S[5] * 8 + Math.max(0, S[4])) / 24, { every: [8, 6.5, 5], cap: [1, 1, 2], warm: 9, waves: [['rock'], ['grab', 'rock'], ['grab', 'rock', 'peck']],
    skin: { peck: ['beast', '#d8688a', '#7a2a48', 'NIP!'], grab: ['hand', '#d8688a', '#f0a0b0', 'DRAGGED!'], rock: ['rock', '#a8663e', '#ffb060', 'CRUNCH!'] },
    cry: [null, 'Baby worms are pulling you off the rope! Bonk loose!', 'The whole nest is up! Hold that beat!'] }),
  chess: F(liveD, S => S[17] / 6, { every: [7.5, 6, 4.8], cap: [1, 2, 2], warm: 9, waves: [['peck'], ['peck', 'eye'], ['peck', 'eye', 'ram']],
    skin: { peck: ['beast', '#f2ecf6', '#ffd98a', 'CHINK!'], eye: ['eye', '#f2ecf6', '#c85aff', 'ZAP!'], ram: ['beast', '#6e4a80', '#ffd98a', 'CHARGED!'] },
    cry: [null, 'The King cheats: his eyes are loose on the board!', 'He sends the cavalry! Watch your square AND them!'] }),
  library: F(S => S[0] === 1 && S[4] === 0, S => S[6] / Math.max(1, S[11]), { every: [4.5, 3.6, 3], cap: [1, 2, 3], warm: 5, waves: [['peck'], ['peck', 'grab'], ['peck', 'grab', 'ram']],
    skin: { peck: ['bird', '#c83858', '#f4e8cc', 'FLAP!'], grab: ['hand', '#3a8a8a', '#e8d8c0', 'BOOKMARKED!'], ram: ['beast', '#5e3a20', '#ffd98a', 'THUMP!'] },
    cry: [null, 'Biting books! See them off before he looks!', 'The shelves are emptying! Quick, then FREEZE!'] }),
  eyes: F(liveC, S => S[10] / Math.max(1, S[15]), { every: [5.5, 4.2, 3.2], cap: [2, 3, 4], warm: 5, waves: [['peck'], ['peck', 'eye'], ['peck', 'eye', 'grab', 'ram']],
    stomp: { at: S => [S[4], S[5]], every: [9, 6, 4.5], near: 6 },
    skin: { peck: ['bird', '#f4f2ea', '#e8343a', 'PECK!'], eye: ['eye', '#ffe23a', '#e8343a', 'THE EYES!'], grab: ['hand', '#f0c23a', '#d89a2a', 'CLAWED!'], ram: ['bird', '#dcae46', '#5a2a18', 'ROOSTERED!'], stomp: ['rock', '#f0c23a', '#d89a44', 'STOMP!'] },
    cry: [null, 'It is calling its EYES! Trip it and watch your back!', 'Claws and roosters! The whole yard wants you!'] }),
  wedding: F(liveD, S => bitCount(S[6]) / Math.max(1, S[11]), { every: [8, 6.5, 5], cap: [1, 1, 2], warm: 9, waves: [['peck'], ['peck', 'rock'], ['peck', 'rock', 'grab']],
    skin: { peck: ['beast', '#e8943a', '#f4f0e8', 'HISS!'], rock: ['rock', '#f4d8b0', '#ff8ab0', 'PIE!'], grab: ['hand', '#f4f4f8', '#242030', 'NABBED!'] },
    cry: [null, 'Cream pies incoming! Do not let the coat slip!', 'The waiters have noticed something! Hold together!'] }),
  pinball: F(liveD, S => [0, 2, 4, 6, 8, 10].reduce((n, i) => n + (S[11] >> i & 3), 0) / 12, { every: [7.5, 6, 4.8], cap: [1, 1, 2], waves: [['peck'], ['peck', 'rock'], ['ram', 'rock', 'peck']],
    skin: { peck: ['beast', '#c87aff', '#4af0ff', 'ZAPPED!'], ram: ['beast', '#ff6ad0', '#ffd23d', 'TILT!'], rock: ['rock', '#4a3470', '#ff6ad0', 'BOOM!'] },
    cry: [null, 'Gremlins in the machine! Keep them off the pads!', 'TILT! The whole arcade is after you!'] })
};
const RING = { peck: '#ffb02a', ram: '#ff5a3a', eye: '#ff3ad8', grab: '#b06aff', rock: '#ff4a4a', stomp: '#ffd23d' };

function createFoes(ctx, root, floorId, row) {
  const cfg = FIGHT[floorId];
  if (!cfg) return null;
  const { kit } = ctx, list = [], views = new Map();
  let clock = 0, wait = cfg.warm, stompWait = 0, nextId = 1, stage = -1, turn = 0;
  const R = lcg(hashPeer(floorId) + 17);
  const spot = (x, z, y) => { const g = ctx.ground ? ctx.ground(x, z, y) : ctx.layers.footing(x, z, y); return g === null || g === undefined || Math.abs(g - y) > 1.1 ? null : g; };

  /* ---- shapes ---- */
  const make = fn => { const g = new ctx.THREE.Group(), b = kit.builder(1.6), l = kit.builder(1.6); fn(b, l); b.mesh(g, kit.MATS.body); l.mesh(g, kit.MATS.glow); return g; };
  function body(shape, c, d) {
    return make((b, l) => {
      if (shape === 'eye') {
        b.box(0, 0, 0, .9, .9, .9, c, 'plain', 0, .785, 0); b.box(0, 0, 0, 1.1, .66, .66, c); b.box(0, 0, 0, .66, 1.1, .66, c);
        l.box(0, 0, .56, .46, .46, .06, d); l.box(0, 0, .6, .2, .26, .04, '#201018'); l.box(-.1, .12, .63, .1, .1, .02, '#ffffff');
        for (const s of [-1, 1]) { b.box(s * .86, .22, -.1, .72, .1, .34, d, 'cloth', 0, 0, s * .45); b.box(s * 1.2, .5, -.1, .4, .08, .24, d, 'cloth', 0, 0, s * .8); }
      } else if (shape === 'hand') {
        b.box(0, .28, 0, .95, .34, .8, c); b.box(0, .08, -.45, .5, .2, .4, d);
        for (let i = -1; i <= 1; i++) { b.box(i * .34, .62, .3, .24, .7, .24, c, 'plain', .35); b.box(i * .34, 1.02, .55, .2, .34, .2, d, 'plain', .9); }
        b.box(-.56, .5, -.05, .22, .5, .22, c, 'plain', 0, 0, .7); l.box(-.2, .5, .42, .16, .16, .04, '#fff2a8'); l.box(.2, .5, .42, .16, .16, .04, '#fff2a8');
      } else if (shape === 'bird') {
        b.box(0, .55, -.05, .66, .6, .86, c, 'fur'); b.box(0, 1.05, .34, .46, .48, .46, c, 'fur'); b.box(0, .98, .68, .2, .14, .26, '#ff9a2a'); b.box(0, 1.38, .3, .12, .24, .34, d); b.box(0, .82, .58, .12, .18, .06, d);
        for (const s of [-1, 1]) { l.box(s * .17, 1.14, .57, .12, .14, .03, '#ff4a4a'); b.box(s * .42, .6, -.1, .14, .4, .6, d, 'fur', 0, 0, s * .25); b.box(s * .18, .14, 0, .1, .3, .1, '#ffb02a'); b.box(s * .18, .03, .14, .24, .07, .36, '#ffb02a'); }
        b.box(0, .9, -.56, .42, .5, .14, d, 'fur', -.6);
      } else if (shape === 'rock') {
        b.box(0, .36, 0, .72, .72, .72, c, 'stone', .5, .7, .3); b.box(0, .36, 0, .92, .46, .46, c, 'stone', .2, .2, .7); l.box(0, .36, 0, .2, .2, .96, d);
      } else {
        b.box(0, .48, -.04, .8, .56, .9, c, 'fur'); b.box(0, .86, .4, .62, .52, .5, c, 'fur'); b.box(0, .76, .7, .3, .2, .14, d);
        for (const s of [-1, 1]) { l.box(s * .17, .96, .66, .13, .15, .03, '#fff2c0'); b.box(s * .16, .95, .685, .06, .09, .02, '#201018'); b.box(s * .3, 1.24, .34, .2, .34, .14, d, 'fur', 0, 0, -s * .35); b.box(s * .28, .1, .24, .22, .2, .3, d); b.box(s * .28, .1, -.28, .22, .2, .3, d); l.box(s * .08, .64, .76, .07, .12, .03, '#ffffff'); }
        b.box(0, .62, -.62, .14, .14, .44, d, 'fur', .5);
      }
    });
  }
  function ringOf(color, r, n, w) { return make((b, l) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; l.box(Math.sin(a) * r, 0, Math.cos(a) * r, 6.283 * r / n * .72, .04, w, color, 'plain', 0, a, 0); } }); }
  const laneOf = color => make((b, l) => { for (const s of [-1, 1]) l.box(s * .7, 0, .5, .12, .04, 1, color); for (let i = 0; i < 4; i++) l.box(0, .005, .14 + i * .24, 1.2, .03, .05, color); });

  function view(f) {
    let v = views.get(f.id);
    if (v) return v;
    const kind = KINDS[f.k], skin = cfg.skin[kind] ?? cfg.skin.peck ?? Object.values(cfg.skin)[0];
    const g = new ctx.THREE.Group(), m = body(skin[0], skin[1], skin[2]), r = FOE[kind].r;
    if (kind === 'stomp') m.visible = false;
    const out = ringOf(RING[kind], r, 22, .16), fill = ringOf('#ffffff', r, 14, .1), lane = kind === 'ram' ? laneOf(RING.ram) : null;
    g.add(m); root.add(g, out, fill); if (lane) root.add(lane);
    v = { g, m, out, fill, lane, skin, x: f.x, y: f.y, z: f.z, blow: f.blow, ph: -1, t: 0, drain: 0 };
    views.set(f.id, v);
    return v;
  }
  function drop(id) {
    const v = views.get(id);
    if (!v) return;
    for (const o of [v.g, v.out, v.fill, v.lane]) if (o) { root.remove(o); o.traverse(q => q.geometry?.dispose()); }
    views.delete(id);
  }

  /* ---- the host's side ---- */
  const up = P => P.filter(p => p.alive !== false);
  function add(kind, x, y, z, more = {}) {
    const f = { k: KINDS.indexOf(kind), id: nextId++, x, y, z, ph: 0, t: 0, blow: 0, ax: x, az: z, hp: FOE[kind].hp, ...more };
    list.push(f);
    return f;
  }
  function spawn(kind, P) {
    const alive = up(P);
    if (!alive.length) return false;
    const q = alive[turn++ % alive.length];
    if (kind === 'rock') { const g = spot(q.x, q.z, q.y); if (g === null) return false; add('rock', q.x, g, q.z, { ph: 2 }); return true; }
    for (let i = 0; i < 24; i++) {
      const a = R() * 6.283, d = i < 14 ? 4.5 + R() * 2.5 : 2.6 + R() * 1.6, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d, g = spot(x, z, q.y);
      if (g === null || alive.some(p => Math.hypot(p.x - x, p.z - z) < 2.4)) continue;
      add(kind, x, g, z);
      return true;
    }
    return false;
  }
  function walk(f, tx, tz, v, dt) {
    const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, v * dt), nx = f.x + dx / d * s, nz = f.z + dz / d * s;
    for (const [x, z] of [[nx, nz], [nx, f.z], [f.x, nz]]) { const g = spot(x, z, f.y); if (g !== null) { f.x = x; f.z = z; f.y = g; return; } }
  }
  function host(dt, S, P, swings) {
    clock += dt;
    const n = Math.max(1, P.length), now = cfg.live(S, ctx);
    if (!now) {                                              // over: they scatter. In the library they only freeze
      if (floorId !== 'library') list.length = 0;
      return;
    }
    const prog = Math.max(0, Math.min(1, cfg.prog(S, ctx) || 0)), want = prog < .3 ? 0 : prog < .62 ? 1 : 2;
    if (want > stage) stage = want;                          // losing ground never calms them down
    wait -= dt;
    const cap = cfg.cap[stage] + (n > 2 ? 1 : 0);
    if (wait <= 0 && list.filter(f => KINDS[f.k] !== 'stomp').length < cap) {
      const wave = cfg.waves[stage];
      if (spawn(wave[(turn + nextId) % wave.length], P)) wait = cfg.every[stage] / (1 + (n - 1) * .18);
      else wait = .6;
    }
    if (cfg.stomp && stage >= 0) {
      stompWait -= dt;
      const [x, z] = cfg.stomp.at(S);
      const q = stompWait <= 0 && clock > cfg.warm && up(P).find(p => Math.hypot(p.x - x, p.z - z) < cfg.stomp.near);
      if (q) {
        const g = spot(x, z, q.y) ?? q.y;
        add('stomp', x, g, z, { ph: 2 });
        stompWait = cfg.stomp.every[stage];
      }
    }
    const alive = up(P);
    // every swing sees off what it can reach; a goblin that is held needs two, a friend's one is enough
    for (const w of swings) for (const f of list) {
      const kind = KINDS[f.k];
      if (kind === 'rock' || kind === 'stomp' || f.ph === 5) continue;
      if (Math.hypot(w.x - f.x, w.z - f.z) > 2.4 || Math.abs(w.y - f.y) > 2.6) continue;
      f.hp -= kind === 'grab' && f.ph === 4 && hashPeer(w.peer) !== f.holder ? 2 : 1;
      if (f.hp <= 0) { f.ph = 5; f.t = 0; }
    }
    for (const f of list) {
      const kind = KINDS[f.k], d = FOE[kind];
      f.t += dt;
      if (f.ph === 5) continue;
      let q = null, near = 1e9;
      for (const p of alive) { const e = Math.hypot(p.x - f.x, p.z - f.z) + Math.abs(p.y - f.y) * 2; if (e < near) { near = e; q = p; } }
      if (f.ph === 0) { if (f.t > .7) { f.ph = 1; f.t = 0; } }
      else if (f.ph === 1) {
        if (!q) continue;
        const rest = f.blow ? d.rest : 0;
        if (near > d.start * .8) walk(f, q.x, q.z, d.speed * (1 + stage * .1), dt);
        if (near < d.start && f.t > rest) {
          f.ph = 2; f.t = 0;
          if (kind === 'ram') { const dx = q.x - f.x, dz = q.z - f.z, m = Math.hypot(dx, dz) || 1; f.ax = f.x + dx / m * d.len; f.az = f.z + dz / m * d.len; }
          else { f.ax = q.x; f.az = q.z; }
        }
        if (f.t > 14 && near > 9) { f.ph = 5; f.t = 0; }      // left behind for good
      } else if (f.ph === 2) {
        if (f.t < d.wind) continue;
        f.blow++; f.t = 0; f.ph = 3;
        if (kind === 'peck' || kind === 'grab') { const g = spot(f.ax, f.az, f.y); if (g !== null) { f.x = f.ax; f.z = f.az; f.y = g; } }
        if (kind === 'grab') {
          const who = alive.find(p => Math.hypot(p.x - f.ax, p.z - f.az) < d.r && Math.abs(p.y - f.y) < 1.8);
          if (who && !list.some(o => o !== f && o.ph === 4 && o.holder === hashPeer(who.peer))) { f.ph = 4; f.holder = hashPeer(who.peer); f.x = who.x; f.z = who.z; f.ax = f.holder; f.az = 0; }
        }
      } else if (f.ph === 3) {
        if (kind === 'ram') {
          const dx = f.ax - f.x, dz = f.az - f.z, m = Math.hypot(dx, dz), s = d.charge * dt;
          if (m > s) { const nx = f.x + dx / m * s, nz = f.z + dz / m * s; f.x = nx; f.z = nz; f.y = spot(nx, nz, f.y) ?? f.y; }
          if (m <= s || f.t > 1) { if (spot(f.x, f.z, f.y) === null) { f.ph = 5; f.t = 0; } else { f.ph = 1; f.t = 0; } }
        } else if (f.t > .25) { if (kind === 'rock' || kind === 'stomp') { f.ph = 5; f.t = .2; } else { f.ph = 1; f.t = 0; } }
      } else if (f.ph === 4) {
        const who = alive.find(p => hashPeer(p.peer) === f.holder);
        if (!who) { f.ph = 5; f.t = 0; } else { f.x = who.x; f.z = who.z; f.y = who.y; }
      }
    }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].ph === 5 && list[i].t > .35) list.splice(i, 1);
  }

  /* ---- every device: draw them, and see whether one got you ---- */
  function draw(dt, S) {
    const me = ctx.me, P = ctx.party(), mine = P[0], isHost = ctx.isHost();
    const on = !!mine && me && !(me.dead > 0) && mine.alive !== false, key = mine ? hashPeer(mine.peer) : 0;
    const now = cfg.live(S, ctx), live = new Set();
    for (const f of list) {
      const kind = KINDS[f.k], d = FOE[kind], v = view(f);
      live.add(f.id);
      if (f.ph !== v.ph) { v.t = 0; if (f.ph === 0) ctx.emit?.(f.x, f.y + .6, f.z, [v.skin[1], '#ffffff'], { n: 18, speed: 3, up: 3 }); if (f.ph === 5 && kind !== 'rock' && kind !== 'stomp') { ctx.emit?.(v.x, v.y + .7, v.z, [v.skin[1], v.skin[2], '#ffffff'], { n: 24, speed: 5, up: 4 }); ctx.tone?.(700, 1100, .12, 'square', .07); } v.ph = f.ph; } else v.t += dt;
      const k = isHost ? 1 : Math.min(1, dt * 14);
      v.x += (f.x - v.x) * k; v.y += (f.y - v.y) * k; v.z += (f.z - v.z) * k;
      const wind = f.ph === 2 ? Math.min(1, v.t / d.wind) : 0;
      let y = v.y, tilt = 0, size = f.ph === 0 ? Math.min(1, v.t / .5) : f.ph === 5 ? Math.max(0, 1 - v.t * 4) : 1;
      if (kind === 'eye') y += 1.35 + Math.sin(clock * 3 + f.id) * .2;
      else if (kind === 'rock') { y += f.ph === 2 ? (1 - wind * wind) * 11 : 0; tilt = clock * 6; }
      else { y += f.ph === 1 ? Math.abs(Math.sin(clock * 9 + f.id)) * .22 : f.ph === 3 ? .4 : 0; tilt = -wind * .5 + (f.ph === 3 ? .4 : 0); }
      v.g.position.set(v.x, y, v.z);
      const face = f.ph === 2 || f.ph === 3 ? [f.ax, f.az] : mine ? [mine.x, mine.z] : [v.x, v.z + 1];
      if (Math.hypot(face[0] - v.x, face[1] - v.z) > .1) v.g.rotation.y = Math.atan2(face[0] - v.x, face[1] - v.z);
      v.m.rotation.x = tilt; v.g.scale.setScalar(size * (kind === 'rock' ? 1.1 : 1.15 + (f.ph === 4 ? Math.sin(clock * 14) * .08 : 0)));
      const warnOn = f.ph === 2 && kind !== 'ram' && now;
      v.out.visible = v.fill.visible = warnOn;
      if (warnOn) { const [wx, wz] = kind === 'rock' || kind === 'stomp' ? [f.x, f.z] : [f.ax, f.az]; v.out.position.set(wx, f.y + .08, wz); v.fill.position.set(wx, f.y + .09, wz); v.fill.scale.setScalar(Math.max(.05, wind)); }
      if (v.lane) { v.lane.visible = f.ph === 2 && now; if (v.lane.visible) { const dx = f.ax - f.x, dz = f.az - f.z; v.lane.position.set(f.x, f.y + .08, f.z); v.lane.rotation.y = Math.atan2(dx, dz); v.lane.scale.set(1 + Math.sin(clock * 20) * .08, 1, Math.hypot(dx, dz)); } }
      if (!on || !now) continue;
      const level = Math.abs(mine.y - f.y) < 1.9;
      if (kind === 'ram') {
        if (f.ph === 3 && v.hit !== f.blow && level && Math.hypot(mine.x - v.x, mine.z - v.z) < d.r) { v.hit = f.blow; hit(v, d, mine, f.ax - f.x, f.az - f.z); }
      } else if (f.blow !== v.blow) {
        v.blow = f.blow;
        const [wx, wz] = kind === 'rock' || kind === 'stomp' ? [f.x, f.z] : f.ph === 4 ? [f.x, f.z] : [f.ax, f.az];
        ctx.emit?.(wx, f.y + .3, wz, [RING[kind], '#ffffff'], { n: kind === 'stomp' ? 46 : 18, speed: kind === 'stomp' ? 8 : 4, up: 3 });
        if (kind === 'stomp' || kind === 'rock') { ctx.shake?.(kind === 'stomp' ? .45 : .2); ctx.tone?.(120, 45, .3, 'sawtooth', .14); if (kind === 'stomp') ctx.ring?.(wx, f.y + .1, wz, RING.stomp, d.r, .4); }
        if (f.ph !== 4 && level && Math.hypot(mine.x - wx, mine.z - wz) < d.r) hit(v, d, mine, mine.x - wx, mine.z - wz);
      }
      if (f.ph === 4 && f.ax === key) {
        ctx.hold?.(.18);
        if ((v.drain -= dt) <= 0) { v.drain = .9; hit(v, d, mine, 0, 0); ctx.floatText?.(mine.x, mine.y + 2.4, mine.z, 'BONK TO GET FREE!', '#ffffff'); }
      }
    }
    for (const id of [...views.keys()]) if (!live.has(id)) drop(id);
    if (!cfg.cry) return;
    const prog = cfg.live(S, ctx) ? Math.max(0, Math.min(1, cfg.prog(S, ctx) || 0)) : 0, at = prog < .3 ? 0 : prog < .62 ? 1 : 2;
    if (at > said) { said = at; if (cfg.cry[at]) { ctx.say?.(row.speaker, cfg.cry[at], row.color); ctx.tone?.(220, 90, .5, 'sawtooth', .12); } }
  }
  let said = 0;
  function hit(v, d, mine, dx, dz) {
    const m = Math.hypot(dx, dz) || 1;
    ctx.strike?.(d.dmg, dx / m, dz / m, d.knock);
    ctx.floatText?.(mine.x, mine.y + 2, mine.z, v.skin[3], '#ff6a5a');
  }

  const n10 = v => Math.round(v * 10);
  return {
    host, draw, list,
    state: () => list.flatMap(f => [f.k, f.id, n10(f.x), n10(f.y), n10(f.z), f.ph, f.blow, f.ph === 4 ? f.ax : n10(f.ax), n10(f.az)]),
    apply(a) {
      if (ctx.isHost()) return;
      const rows = [];
      for (let i = 0; i + 8 < a.length; i += 9) {
        const [k, id, x, y, z, ph, blow, ax, az] = a.slice(i, i + 9);
        if (!KINDS[k] || !a.slice(i, i + 9).every(Number.isFinite)) continue;
        const old = list.find(f => f.id === id);
        rows.push({ k, id, x: x / 10, y: y / 10, z: z / 10, ph, blow, ax: ph === 4 ? ax : ax / 10, az: az / 10, t: 0, hp: old?.hp ?? FOE[KINDS[k]].hp, holder: ph === 4 ? ax : old?.holder });
        nextId = Math.max(nextId, id + 1);
      }
      list.length = 0; list.push(...rows);
    },
    clear() { list.length = 0; wait = 3; stompWait = 4; for (const id of [...views.keys()]) drop(id); },
    dispose() { list.length = 0; for (const id of [...views.keys()]) drop(id); }
  };
}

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
      floatText: (x, y, z, t, c) => ctx.floatText(x, y, z, words(t), c),
      swings: () => C.swings.slice()                             // the mission and its helpers both hear every swing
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

  const knockMax = () => ctx.party().length < 2 ? 2 : 3;
  // the host counts goblins going down; a full count (or the whole team down at once) costs ground
  function keep(C, st) {
    const P = ctx.party(), host = ctx.isHost() && st[0] === 1;
    for (const p of P) {                                         // everyone tracks who is down, so a new host counts no one twice
      if (p.alive === false) { if (!C.down.has(p.peer)) { C.down.add(p.peer); if (host) C.knocks++; } }
      else C.down.delete(p.peer);
    }
    if (!host) return;
    const allDown = P.length > 1 && P.every(p => p.alive === false), wiped = allDown && !C.allDown;      // once per wipe
    C.allDown = allDown;
    if (C.knocks >= knockMax() || wiped) {
      C.knocks = 0;
      if (C.mission.setback && C.mission.setback() !== false) { C.setbacks++; C.foes.clear(); }
    }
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
      const row = SET_PIECES[floorId], C = { floor: floorId, row, mute: row.mute, opened: false, t: 0, forced: 0, said: false, demoSaid: false, swings: [], knocks: 0, setbacks: 0, down: new Set(), seenBack: 0, seenKnock: 0 };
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
      if (me) { me.hp = 100; me.dead = 0; }                      // a fresh goblin for a hard job
      C.foeRoot = new THREE.Group(); ctx.stage.add(C.foeRoot);
      C.foes = createFoes(w, C.foeRoot, floorId, row);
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
      C.swings = ctx.swings?.() ?? [];
      C.mission.update(dt);
      const st = C.mission.state();
      if (C.foes) {
        keep(C, st);
        if (ctx.isHost()) C.foes.host(dt, C.mission.state(), ctx.party(), C.swings);
        C.foes.draw(dt, C.mission.state());
        if (C.setbacks > C.seenBack) {                            // said and felt on every device
          C.seenBack = C.setbacks;
          if (ctx.me) ctx.me.hp = 100;
          ctx.callout?.('YOU LOSE GROUND!'); ctx.flash?.('#ff3b4f'); ctx.shake?.(.7); ctx.tone?.(400, 60, .8, 'sawtooth', .16);
        } else if (C.knocks > C.seenKnock) ctx.toast?.(`A goblin is down! ${knockMax() - C.knocks} more and you lose ground`);
        C.seenKnock = C.knocks;
      }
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
    state() {
      if (!cur) return [];
      const rows = cur.foes?.state() ?? [];
      return [cur.forced, cur.knocks, cur.setbacks, rows.length / 9, ...rows, ...cur.mission.state()];
    },
    apply(a) {
      if (!cur || !Array.isArray(a) || a.length < 4) return;
      const n = Math.max(0, a[3] | 0) * 9;
      cur.forced = a[0] ? 1 : 0; cur.knocks = a[1] | 0; cur.setbacks = a[2] | 0;
      cur.foes?.apply(a.slice(4, 4 + n));
      cur.mission.apply(a.slice(4 + n));
    },
    get setbacks() { return cur?.setbacks ?? 0; },
    get knocks() { return cur?.knocks ?? 0; },
    get foes() { return cur?.foes?.list ?? []; },             // testers
    done: () => !!cur && (!!cur.forced || cur.mission.done()),
    hud() {
      if (!cur) return '';
      const st = cur.mission.state();
      if (st[0] === 0) return cur.row.how;
      let t = String(cur.mission.hud());
      for (const [re, to] of cur.row.hud ?? []) t = t.replace(re, to);
      // the same hearts the other set pieces show: one goes each time a goblin is knocked out
      if (!cur.mission.setback) return cur.words(t);
      const all = knockMax(), left = Math.max(0, all - cur.knocks);
      return cur.words(t) + '  ' + '\u2665'.repeat(left) + '\u2661'.repeat(all - left);
    },
    target: () => cur?.mission.target() ?? null,
    camera: () => cur?.mission.camera?.() ?? null,
    // failed tries so far. "Gran helps" is a last resort and always a choice: many failures, or a very long go
    get fails() {
      if (!cur) return 0;
      const st = cur.mission.state(), id = cur.row.id, fam = makers.indexOf(found.get(id)), name = found.get(id).name;
      const at = /createEventsA|createSetpieces/.test(name) ? FAIL_AT.a : FAIL_AT.b;
      return fam < 0 ? 0 : st[at] | 0;
    },
    get stuck() { return !!cur && (cur.setbacks >= 4 || H.fails >= 10 || cur.t > 480 || cur.t > 200 && cur.t - (cur.movedAt ?? 0) > 150); },
    finishNow() { if (cur && ctx.isHost()) cur.forced = 1; },
    dispose() {
      if (!cur) return;
      try { cur.mission.dispose(); } catch (e) { console.warn('set piece dispose', e); }
      ctx.stage.remove(cur.extra); cur.extra.traverse(o => o.geometry?.dispose());
      cur.foes?.dispose(); ctx.stage.remove(cur.foeRoot);
      ctx.layers.clear();
      ctx.pin?.(null); ctx.hideMe?.(false);
      cur = null;
    }
  };
  return H;
}
